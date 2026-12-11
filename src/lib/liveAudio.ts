// Browser PCM16 audio capture (16kHz mono) & gapless 24kHz PCM playback for Gemini Live API

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToInt16(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
}

function downsampleTo16k(input: Float32Array, inputRate: number): Int16Array {
  if (inputRate === 16000) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const clamped = Math.max(-1, Math.min(1, input[i]));
      out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    return out;
  }
  const ratio = inputRate / 16000;
  const outputLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(outputLen);
  for (let i = 0; i < outputLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    const sample = count > 0 ? sum / count : input[start] || 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

export interface MicCaptureHandle {
  stop: () => void;
  setMuted: (muted: boolean) => void;
}

export async function startMicCapture(
  onPcmBase64: (base64: string) => void
): Promise<MicCaptureHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx({ sampleRate: 16000 });
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  const source = ctx.createMediaStreamSource(stream);
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  let muted = false;

  processor.onaudioprocess = (event) => {
    if (muted) return;
    const floatData = event.inputBuffer.getChannelData(0);
    const pcm16 = downsampleTo16k(floatData, ctx.sampleRate);
    onPcmBase64(int16ToBase64(pcm16));
  };

  source.connect(processor);
  processor.connect(ctx.destination);

  return {
    setMuted: (m: boolean) => {
      muted = m;
    },
    stop: () => {
      try {
        processor.disconnect();
        source.disconnect();
        stream.getTracks().forEach((t) => t.stop());
        if (ctx.state !== 'closed') {
          ctx.close().catch(() => {});
        }
      } catch {
        // Ignore teardown errors
      }
    },
  };
}

export interface PcmPlayerHandle {
  enqueueBase64Pcm: (base64: string, mimeType?: string) => void;
  interrupt: () => void;
  close: () => void;
}

export function createPcmPlayer(): PcmPlayerHandle {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx({ sampleRate: 24000 });
  const activeNodes = new Set<AudioBufferSourceNode>();
  let nextStartTime = 0;

  const parseRate = (mime?: string) => {
    const m = mime?.match(/rate=(\d+)/);
    return m ? Math.max(8000, Math.min(48000, Number(m[1]))) : 24000;
  };

  const enqueueBase64Pcm = (base64: string, mimeType?: string) => {
    if (ctx.state === 'closed') return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const rate = parseRate(mimeType);
    const pcm16 = base64ToInt16(base64);
    if (pcm16.length === 0) return;

    const float32 = new Float32Array(pcm16.length);
    for (let i = 0; i < pcm16.length; i++) {
      float32[i] = pcm16[i] / 32768;
    }

    const buffer = ctx.createBuffer(1, float32.length, rate);
    buffer.getChannelData(0).set(float32);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const startAt = Math.max(nextStartTime, ctx.currentTime + 0.02);
    src.start(startAt);
    nextStartTime = startAt + buffer.duration;

    activeNodes.add(src);
    src.onended = () => {
      activeNodes.delete(src);
    };
  };

  const interrupt = () => {
    activeNodes.forEach((node) => {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // Ignore stopped nodes
      }
    });
    activeNodes.clear();
    nextStartTime = 0;
  };

  const close = () => {
    interrupt();
    if (ctx.state !== 'closed') {
      ctx.close().catch(() => {});
    }
  };

  return { enqueueBase64Pcm, interrupt, close };
}
