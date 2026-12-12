import 'dotenv/config';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Modality } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { createApp, getLiveAiClient, parseGeminiError } from './server/app';
import { getMongoDb, isMongoConfigured } from './server/mongo';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = createApp();

  if (isMongoConfigured()) {
    getMongoDb()
      .then(() => console.log("Connected to MongoDB for Mamun's EduCare"))
      .catch((err) =>
        console.warn('MongoDB startup connection warning:', err instanceof Error ? err.message : err)
      );
  } else {
    console.warn('MONGODB_URI is not set. Running catalog in read-only starter preview until configured.');
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws/live-voice' && reqUrl.pathname !== '/ws/live-translate') {
      return;
    }

    liveWss.handleUpgrade(req, socket, head, async (ws: WebSocket) => {
      const liveAi = getLiveAiClient();
      if (!liveAi) {
        ws.send(JSON.stringify({ type: 'error', message: 'GEMINI_API_KEY is not configured on the server.' }));
        ws.close();
        return;
      }

      const mode = reqUrl.pathname === '/ws/live-translate' ? 'translate' : 'voice';
      const voiceName = reqUrl.searchParams.get('voice') || 'Zephyr';
      const targetLanguage = reqUrl.searchParams.get('targetLanguage') || 'en';
      const locale = reqUrl.searchParams.get('locale') || 'bn';

      type LiveSessionHandle = Awaited<ReturnType<typeof liveAi.live.connect>>;
      let session: LiveSessionHandle | null = null;
      let closed = false;

      const safeSend = (payload: unknown) => {
        if (!closed && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
        }
      };

      try {
        if (mode === 'translate') {
          session = await liveAi.live.connect({
            model: 'gemini-4-live-translate',
            config: {
              responseModalities: [Modality.AUDIO],
              translationConfig: {
                targetLanguageCode: targetLanguage,
                echoTargetLanguage: false,
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              ...(voiceName
                ? {
                    speechConfig: {
                      voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                    },
                  }
                : {}),
            },
            callbacks: {
              onopen: () => safeSend({ type: 'ready', mode: 'translate', targetLanguage }),
              onmessage: (message) => {
                const sc = message.serverContent;
                if (sc?.interrupted) safeSend({ type: 'interrupted' });
                if (sc?.inputTranscription?.text) {
                  safeSend({ type: 'input_transcript', text: sc.inputTranscription.text });
                }
                if (sc?.outputTranscription?.text) {
                  safeSend({ type: 'output_transcript', text: sc.outputTranscription.text });
                }
                for (const part of sc?.modelTurn?.parts || []) {
                  if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/')) {
                    safeSend({
                      type: 'audio',
                      data: part.inlineData.data,
                      mimeType: part.inlineData.mimeType,
                    });
                  }
                }
                if (sc?.turnComplete) safeSend({ type: 'turn_complete' });
              },
              onerror: (err) => {
                safeSend({ type: 'error', message: err?.message || 'Live translation error occurred.' });
              },
              onclose: () => safeSend({ type: 'closed' }),
            },
          });
        } else {
          const voiceInstruction = `You are Mamun's EduCare Voice Admission Tutor for Bangladeshi HSC Humanities students (DU Kha, CU B/D, RU A, JU, and GST). Keep answers warm, clear, natural for spoken conversation, and under 3-4 concise sentences per turn unless asked for more detail. Speak naturally in ${
            locale === 'bn' ? 'Bengali (বাংলা) unless the student speaks English' : 'English or Bengali matching the student'
          }.`;

          session = await liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName } },
              },
              systemInstruction: voiceInstruction,
            },
            callbacks: {
              onopen: () => safeSend({ type: 'ready', mode: 'voice', voiceName }),
              onmessage: (message) => {
                const sc = message.serverContent;
                if (sc?.interrupted) safeSend({ type: 'interrupted' });
                if (sc?.inputTranscription?.text) {
                  safeSend({ type: 'input_transcript', text: sc.inputTranscription.text });
                }
                if (sc?.outputTranscription?.text) {
                  safeSend({ type: 'output_transcript', text: sc.outputTranscription.text });
                }
                for (const part of sc?.modelTurn?.parts || []) {
                  if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/')) {
                    safeSend({
                      type: 'audio',
                      data: part.inlineData.data,
                      mimeType: part.inlineData.mimeType,
                    });
                  }
                }
                if (sc?.turnComplete) safeSend({ type: 'turn_complete' });
              },
              onerror: (err) => {
                safeSend({ type: 'error', message: err?.message || 'Live voice session error occurred.' });
              },
              onclose: () => safeSend({ type: 'closed' }),
            },
          });
        }
      } catch (err) {
        const parsed = parseGeminiError(err);
        safeSend({ type: 'error', message: parsed.message, requiresPaidKey: parsed.isPaidOrQuota });
        ws.close();
        return;
      }

      ws.on('message', (raw) => {
        if (!session || closed) return;
        try {
          const msg = JSON.parse(raw.toString()) as { type?: string; data?: string; text?: string };
          if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
            session.sendRealtimeInput({
              audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (mode === 'voice' && msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
            session.sendClientContent({
              turns: [{ role: 'user', parts: [{ text: msg.text.trim() }] }],
              turnComplete: true,
            });
          } else if (msg.type === 'audio_end') {
            session.sendRealtimeInput({ audioStreamEnd: true });
          }
        } catch {
          // Ignore malformed frames
        }
      });

      ws.on('close', () => {
        closed = true;
        try {
          session?.close();
        } catch {
          // Ignore cleanup errors
        }
      });
    });
  });

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Mamun's EduCare server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
