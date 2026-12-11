import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Compass,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  Image as ImageIcon,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { usePlatform } from '../context/PlatformContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { createPcmPlayer, startMicCapture, type MicCaptureHandle, type PcmPlayerHandle } from '../lib/liveAudio';
import { MarkdownBlock } from '../components/MarkdownBlock';
import type { AiModelChoice, AiSessionMode, SavedAiSession } from '../types/platform';

type LabTab = 'chat' | 'voice' | 'translate' | 'docs' | 'search' | 'research';

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
  model?: string;
}

interface LiveTranscriptItem {
  id: string;
  speaker: 'you' | 'ai';
  text: string;
}

interface SemanticMatchItem {
  id: string;
  type: 'course' | 'unit' | 'material' | 'notice' | 'video';
  title: string;
  subtitle?: string;
  text: string;
  route?: string;
  extra?: string;
  scorePercent: number;
}

const TARGET_LANGUAGES = [
  { code: 'en', labelEn: 'English', labelBn: 'ইংরেজি (English)' },
  { code: 'bn', labelEn: 'Bengali', labelBn: 'বাংলা (Bengali)' },
  { code: 'ar', labelEn: 'Arabic', labelBn: 'আরবি (Arabic)' },
  { code: 'hi', labelEn: 'Hindi', labelBn: 'হিন্দি (Hindi)' },
  { code: 'es', labelEn: 'Spanish', labelBn: 'স্প্যানিশ (Spanish)' },
  { code: 'fr', labelEn: 'French', labelBn: 'ফরাসি (French)' },
  { code: 'de', labelEn: 'German', labelBn: 'জার্মান (German)' },
  { code: 'ja', labelEn: 'Japanese', labelBn: 'জাপানি (Japanese)' },
];

const MODEL_OPTIONS: Array<{ id: AiModelChoice; labelEn: string; labelBn: string; tierEn: string; tierBn: string }> = [
  {
    id: 'gemini-4-hydrogen',
    labelEn: 'Gemini 4 Hydrogen',
    labelBn: 'Gemini 4 Hydrogen',
    tierEn: 'Recommended · Free Tier',
    tierBn: 'প্রস্তাবিত · ফ্রি টিয়ার',
  },
  {
    id: 'gemini-3.1-flash-lite',
    labelEn: 'Gemini 3.1 Flash Lite',
    labelBn: 'Gemini 3.1 Flash Lite',
    tierEn: 'Ultra Fast · Free Tier',
    tierBn: 'দ্রুতগতি · ফ্রি টিয়ার',
  },
  {
    id: 'gemini-4-neon',
    labelEn: 'Gemini 4 Neon',
    labelBn: 'Gemini 4 Neon',
    tierEn: 'Interactive Coding & Logic · Paid Tier',
    tierBn: 'জটিল টাস্ক · পেইড টিয়ার',
  },
  {
    id: 'gemini-4-carbon',
    labelEn: 'Gemini 4 Carbon',
    labelBn: 'Gemini 4 Carbon',
    tierEn: 'Deep Reasoning · Paid Tier',
    tierBn: 'গভীর বিশ্লেষণ · পেইড টিয়ার',
  },
];

export function AiLabPage() {
  const {
    locale,
    user,
    userProfile,
    getIdToken,
    navigate,
    showToast,
    signInWithGoogle,
    courses,
    universities,
    admissionUnits,
    admissionEvents,
    examinations,
    studyMaterials,
    notices,
    youtubeVideos,
    aiKnowledgeDocs,
    siteSettings,
  } = usePlatform();

  const [activeTab, setActiveTab] = useState<LabTab>('chat');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyText = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard unavailability
    }
  };

  // Saved sessions from Firestore (/users/{uid}/ai_sessions)
  const [savedSessions, setSavedSessions] = useState<SavedAiSession[]>([]);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setSavedSessions([]);
      return;
    }
    const q = query(collection(db, 'users', user.uid, 'ai_sessions'), orderBy('updatedAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => setSavedSessions(snap.docs.map((d) => d.data() as SavedAiSession)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/ai_sessions`)
    );
    return () => unsub();
  }, [user]);

  const saveToLibrary = async (mode: AiSessionMode, title: string, summary: string, model?: string) => {
    if (!user || !user.emailVerified) {
      showToast(
        locale === 'bn' ? 'নোট সংরক্ষণ করতে গুগল দিয়ে সাইন ইন করুন।' : 'Sign in with Google to save sessions to your library.',
        'error'
      );
      return;
    }
    const cleanTitle = title.trim().slice(0, 175) || 'AI Study Session';
    const cleanSummary = summary.trim().slice(0, 9900);
    if (!cleanSummary) return;

    const id = `ais_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'ai_sessions', id), {
        id,
        userId: user.uid,
        mode,
        title: cleanTitle,
        summary: cleanSummary,
        ...(model ? { model } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(locale === 'bn' ? 'স্টাডি লাইব্রেরিতে সংরক্ষিত হয়েছে!' : 'Saved to your Study Library!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/ai_sessions/${id}`);
    }
  };

  const deleteSavedSession = async (sessionId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'ai_sessions', sessionId));
      showToast(locale === 'bn' ? 'সেশন মুছে ফেলা হয়েছে।' : 'Session deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/ai_sessions/${sessionId}`);
    }
  };

  // --- 1. Multi-Turn Chat State ---
  const [chatModel, setChatModel] = useState<AiModelChoice>('gemini-4-hydrogen');
  const [rolePreset, setRolePreset] = useState<'admission_advisor' | 'humanities_tutor' | 'writing_evaluator' | 'mcq_coach'>('admission_advisor');
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<{ msg: string; paid?: boolean } | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatHistory, chatLoading]);

  const buildPlatformContext = () => ({
    universities: universities.map((u) => ({
      shortCode: u.shortCode,
      nameEn: u.nameEn,
      nameBn: u.nameBn,
      officialWebsiteUrl: u.officialWebsiteUrl,
    })),
    admissionUnits: admissionUnits.filter((u) => u.isVisible).slice(0, 10),
    courses: courses.filter((c) => c.isVisible).slice(0, 8).map((c) => ({
      titleEn: c.titleEn,
      titleBn: c.titleBn,
      university: c.university,
      unit: c.unit,
      discountedPrice: c.discountedPrice,
      enrolmentStatus: c.enrolmentStatus,
    })),
    upcomingCountdowns: admissionEvents.filter((e) => e.isVisible && !e.isCompleted).slice(0, 5),
    upcomingExams: examinations.filter((e) => e.isVisible).slice(0, 5),
    activeNotices: notices.filter((n) => !n.isArchived).slice(0, 4),
    knowledgeDocs: aiKnowledgeDocs.filter((d) => d.isActive).slice(0, 6),
    adminGuidance: siteSettings.aiSystemGuidance || '',
  });

  const handleSendChat = async (overrideText?: string) => {
    const text = (overrideText ?? chatInput).trim();
    if (!text || chatLoading) return;
    setChatError(null);
    const prev = chatHistory;
    setChatHistory([...prev, { role: 'user', text }]);
    if (!overrideText) setChatInput('');
    setChatLoading(true);

    try {
      const token = user ? await getIdToken() : null;
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: text,
          history: prev.slice(-12),
          locale,
          model: chatModel,
          rolePreset,
          studentProfile: userProfile,
          retrievedContext: buildPlatformContext(),
          dailyLimit: siteSettings.aiDailyLimitPerUser || 25,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError({ msg: data.error || 'Chat request failed.', paid: Boolean(data.requiresPaidKey) });
      } else {
        setChatHistory((curr) => [...curr, { role: 'model', text: data.reply, model: data.model }]);
      }
    } catch {
      setChatError({ msg: locale === 'bn' ? 'নেটওয়ার্ক ত্রুটির কারণে উত্তর পাওয়া যায়নি।' : 'Network error connecting to Gemini AI.' });
    } finally {
      setChatLoading(false);
    }
  };

  // --- 2 & 3. Live Voice & Live Translation Shared Audio/WS Controls ---
  const [voices, setVoices] = useState<Array<{ name: string; label: string }>>([
    { name: 'Zephyr', label: 'Zephyr' },
    { name: 'Puck', label: 'Puck' },
    { name: 'Kore', label: 'Kore' },
    { name: 'Charon', label: 'Charon' },
    { name: 'Fenrir', label: 'Fenrir' },
  ]);
  const [selectedVoice, setSelectedVoice] = useState('Zephyr');
  const [targetLang, setTargetLang] = useState('en');
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [liveModeActive, setLiveModeActive] = useState<'voice' | 'translate' | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveTranscripts, setLiveTranscripts] = useState<LiveTranscriptItem[]>([]);
  const [voiceQuickText, setVoiceQuickText] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const micRef = useRef<MicCaptureHandle | null>(null);
  const playerRef = useRef<PcmPlayerHandle | null>(null);

  useEffect(() => {
    fetch('/api/ai/live-voices')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.voices) && data.voices.length > 0) {
          setVoices(data.voices);
        }
      })
      .catch(() => {});
  }, []);

  const stopLiveSession = () => {
    try {
      micRef.current?.stop();
    } catch {
      // Ignore
    }
    micRef.current = null;
    try {
      playerRef.current?.close();
    } catch {
      // Ignore
    }
    playerRef.current = null;
    try {
      wsRef.current?.close();
    } catch {
      // Ignore
    }
    wsRef.current = null;
    setLiveStatus('idle');
    setLiveModeActive(null);
    setMicMuted(false);
  };

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, []);

  const appendLiveTranscript = (speaker: 'you' | 'ai', textChunk: string) => {
    if (!textChunk.trim()) return;
    setLiveTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker && last.text.length < 400) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text}${last.text.endsWith(' ') || textChunk.startsWith(' ') ? '' : ' '}${textChunk}` },
        ];
      }
      return [...prev, { id: `${Date.now()}_${Math.random()}`, speaker, text: textChunk.trim() }];
    });
  };

  const startLiveSession = async (mode: 'voice' | 'translate') => {
    stopLiveSession();
    setLiveError(null);
    setLiveTranscripts([]);
    setLiveStatus('connecting');
    setLiveModeActive(mode);

    try {
      const player = createPcmPlayer();
      playerRef.current = player;

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url =
        mode === 'translate'
          ? `${wsProto}//${window.location.host}/ws/live-translate?targetLanguage=${encodeURIComponent(targetLang)}&voice=${encodeURIComponent(selectedVoice)}`
          : `${wsProto}//${window.location.host}/ws/live-voice?voice=${encodeURIComponent(selectedVoice)}&locale=${encodeURIComponent(locale)}`;

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onmessage = async (event) => {
        try {
          const payload = JSON.parse(event.data as string) as {
            type?: string;
            data?: string;
            mimeType?: string;
            text?: string;
            message?: string;
          };

          if (payload.type === 'ready') {
            setLiveStatus('live');
            try {
              const mic = await startMicCapture((b64) => {
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ type: 'audio', data: b64 }));
                }
              });
              micRef.current = mic;
            } catch {
              setLiveError(
                locale === 'bn'
                  ? 'মাইক্রোফোন অ্যাক্সেস পাওয়া যায়নি। ব্রাউজার পারমিশন দিন।'
                  : 'Microphone permission denied. Please enable mic access to speak.'
              );
              stopLiveSession();
            }
          } else if (payload.type === 'audio' && payload.data) {
            player.enqueueBase64Pcm(payload.data, payload.mimeType);
          } else if (payload.type === 'interrupted') {
            player.interrupt();
          } else if (payload.type === 'input_transcript' && payload.text) {
            appendLiveTranscript('you', payload.text);
          } else if (payload.type === 'output_transcript' && payload.text) {
            appendLiveTranscript('ai', payload.text);
          } else if (payload.type === 'error') {
            setLiveError(payload.message || 'Live session error.');
            stopLiveSession();
          } else if (payload.type === 'closed') {
            stopLiveSession();
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        setLiveError(locale === 'bn' ? 'লাইভ সার্ভার সংযোগ বিচ্ছিন্ন হয়েছে।' : 'WebSocket connection error.');
        stopLiveSession();
      };
    } catch {
      setLiveError(locale === 'bn' ? 'লাইভ অডিও শুরু করা যায়নি।' : 'Failed to initialize audio session.');
      stopLiveSession();
    }
  };

  // --- 4. Document & Slides Analyzer State ---
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docMode, setDocMode] = useState<'summary' | 'structured_extract' | 'qa'>('summary');
  const [docQuestion, setDocQuestion] = useState('');
  const [docLoading, setDocLoading] = useState(false);
  const [docResult, setDocResult] = useState<string>('');
  const [docError, setDocError] = useState<string | null>(null);

  const handleAnalyzeDoc = async () => {
    if (!docFile || docLoading) return;
    if (docMode === 'qa' && !docQuestion.trim()) {
      setDocError(locale === 'bn' ? 'ডকুমেন্ট সম্পর্কে আপনার প্রশ্ন লিখুন।' : 'Please enter a question about your document.');
      return;
    }
    setDocLoading(true);
    setDocError(null);
    try {
      const formData = new FormData();
      formData.append('file', docFile);
      formData.append('mode', docMode);
      formData.append('question', docQuestion.trim());
      formData.append('locale', locale);

      const token = user ? await getIdToken() : null;
      const res = await fetch('/api/ai/analyze-doc', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setDocError(data.error || 'Document analysis failed.');
      } else {
        setDocResult(data.analysis || '');
      }
    } catch {
      setDocError(locale === 'bn' ? 'ফাইল বিশ্লেষণ করা যায়নি।' : 'Network error analyzing document.');
    } finally {
      setDocLoading(false);
    }
  };

  // --- 5. Multimodal Smart Search State (gemini-embedding-2) ---
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMediaFile, setSearchMediaFile] = useState<File | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<SemanticMatchItem[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  const searchCatalog = useMemo(() => {
    const items: Array<{
      id: string;
      type: SemanticMatchItem['type'];
      title: string;
      subtitle: string;
      text: string;
      route: string;
      extra?: string;
    }> = [];

    courses.filter((c) => c.isVisible).forEach((c) => {
      items.push({
        id: `course_${c.id}`,
        type: 'course',
        title: locale === 'bn' ? c.titleBn : c.titleEn,
        subtitle: `${c.university} · ${c.unit} · ৳${c.discountedPrice}`,
        text: `${c.titleEn} ${c.titleBn} ${c.university} ${c.unit} ${c.descriptionEn || ''} ${c.descriptionBn || ''}`,
        route: 'course-detail',
        extra: c.slug,
      });
    });

    admissionUnits.filter((u) => u.isVisible).forEach((u) => {
      items.push({
        id: `unit_${u.id}`,
        type: 'unit',
        title: `${u.universityName || ''} — ${locale === 'bn' ? u.unitNameBn : u.unitNameEn}`,
        subtitle: `${u.academicSession} · Min Total GPA ${u.minTotalGpa ?? 'See circular'}`,
        text: `${u.universityName} ${u.unitNameEn} ${u.unitNameBn} ${u.marksDistribution || ''} ${u.syllabusSummary || ''} ${u.officialNotes || ''}`,
        route: 'admission-hub',
      });
    });

    studyMaterials.filter((m) => m.isVisible).forEach((m) => {
      items.push({
        id: `mat_${m.id}`,
        type: 'material',
        title: locale === 'bn' ? m.titleBn : m.titleEn,
        subtitle: `${m.universityTag || 'Study PDF'} · ${m.isFree ? 'Free' : 'Batch Material'}`,
        text: `${m.titleEn} ${m.titleBn} ${m.universityTag || ''} ${m.materialType}`,
        route: 'materials',
      });
    });

    notices.filter((n) => !n.isArchived).forEach((n) => {
      items.push({
        id: `notice_${n.id}`,
        type: 'notice',
        title: locale === 'bn' ? n.titleBn : n.titleEn,
        subtitle: n.category.toUpperCase(),
        text: `${n.titleEn} ${n.titleBn} ${n.bodyEn} ${n.bodyBn}`,
        route: 'notices',
      });
    });

    youtubeVideos.filter((v) => !v.isHidden).slice(0, 12).forEach((v) => {
      items.push({
        id: `vid_${v.id}`,
        type: 'video',
        title: v.title,
        subtitle: `${v.universityTag || '@Mamun-h8e1b'} · ${v.publishedAt}`,
        text: `${v.title} ${v.description || ''} ${v.universityTag || ''}`,
        route: 'videos',
      });
    });

    return items;
  }, [courses, admissionUnits, studyMaterials, notices, youtubeVideos, locale]);

  const handleSmartSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!searchQuery.trim() && !searchMediaFile) || searchLoading) return;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const formData = new FormData();
      formData.append('query', searchQuery.trim());
      formData.append('itemsJson', JSON.stringify(searchCatalog));
      if (searchMediaFile) {
        formData.append('file', searchMediaFile);
      }

      const token = user ? await getIdToken() : null;
      const res = await fetch('/api/ai/embed-search', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setSearchError(data.error || 'Semantic search failed.');
      } else {
        setSearchResults(data.results || []);
      }
    } catch {
      setSearchError(locale === 'bn' ? 'স্মার্ট সার্চ সম্পন্ন করা যায়নি।' : 'Network error running semantic search.');
    } finally {
      setSearchLoading(false);
    }
  };

  // --- 6. Deep Research Agent State (deep-research-preview-04-2026) ---
  const [researchTopic, setResearchTopic] = useState('');
  const [researchFocus, setResearchFocus] = useState('admission');
  const [researchJobId, setResearchJobId] = useState<string | null>(null);
  const [researchStatus, setResearchStatus] = useState<string>('idle');
  const [researchThoughts, setResearchThoughts] = useState<string[]>([]);
  const [researchSearches, setResearchSearches] = useState<string[]>([]);
  const [researchReport, setResearchReport] = useState<string>('');
  const [researchError, setResearchError] = useState<{ msg: string; paid?: boolean } | null>(null);

  const handleStartResearch = async () => {
    if (!researchTopic.trim()) return;
    setResearchError(null);
    setResearchThoughts([]);
    setResearchSearches([]);
    setResearchReport('');
    setResearchStatus('starting');

    try {
      const token = user ? await getIdToken() : null;
      const res = await fetch('/api/ai/deep-research', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          topic: researchTopic.trim(),
          focusArea: researchFocus,
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResearchStatus('idle');
        setResearchError({ msg: data.error || 'Failed to start deep research.', paid: Boolean(data.requiresPaidKey) });
      } else {
        setResearchJobId(data.id);
        setResearchStatus(data.status || 'in_progress');
      }
    } catch {
      setResearchStatus('idle');
      setResearchError({ msg: locale === 'bn' ? 'গবেষণা শুরু করা যায়নি।' : 'Network error starting research.' });
    }
  };

  useEffect(() => {
    if (!researchJobId || (researchStatus !== 'in_progress' && researchStatus !== 'starting' && researchStatus !== 'requires_action')) {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const token = user ? await getIdToken() : null;
        const res = await fetch(`/api/ai/deep-research/${encodeURIComponent(researchJobId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const data = await res.json();
        if (!res.ok) {
          setResearchError({ msg: data.error || 'Polling error.', paid: Boolean(data.requiresPaidKey) });
          setResearchStatus('failed');
          return;
        }
        if (Array.isArray(data.thoughts)) setResearchThoughts(data.thoughts);
        if (Array.isArray(data.searches)) setResearchSearches(data.searches);
        if (data.report) setResearchReport(data.report);
        if (data.error) setResearchError({ msg: data.error });

        setResearchStatus(data.status);
        if (data.status === 'completed' || data.status === 'failed' || data.status === 'cancelled') {
          setResearchJobId(null);
        }
      } catch {
        // Keep polling on transient network blip
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [researchJobId, researchStatus, user, getIdToken]);

  const tabs: Array<{ id: LabTab; icon: React.ComponentType<{ className?: string }>; labelBn: string; labelEn: string }> = [
    { id: 'chat', icon: Bot, labelBn: 'এআই টিউটর চ্যাট', labelEn: 'AI Tutor Chat' },
    { id: 'voice', icon: Mic, labelBn: 'ভয়েস কনভারসেশন', labelEn: 'Voice Tutor' },
    { id: 'translate', icon: Languages, labelBn: 'লাইভ অনুবাদ', labelEn: 'Live Translate' },
    { id: 'docs', icon: FileSpreadsheet, labelBn: 'ডক ও স্লাইড বিশ্লেষণ', labelEn: 'Analyze Docs' },
    { id: 'search', icon: Search, labelBn: 'স্মার্ট সার্চ ও ম্যাচ', labelEn: 'Smart Search' },
    { id: 'research', icon: Globe, labelBn: 'ডিপ রিসার্চ', labelEn: 'Deep Research' },
  ];

  return (
    <div className="bg-slate-50 min-h-screen">
      {/* Studio Header */}
      <section className="bg-navy-900 text-white border-b border-navy-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-gold-400">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{locale === 'bn' ? "Mamun's EduCare এআই স্টাডি ল্যাব" : "Mamun's EduCare AI Study Lab"}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">
                {locale === 'bn'
                  ? 'মানবিক ভর্তি প্রস্তুতির পূর্ণাঙ্গ এআই কর্মশালা'
                  : 'Complete AI Study Workspace for Humanities Admission'}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                {locale === 'bn'
                  ? 'ভয়েস টিউটর, লাইভ অনুবাদ, পিডিএফ/স্লাইড বিশ্লেষণ, মাল্টিমোডাল স্মার্ট সার্চ ও গভীর গবেষণা—সবকিছু এক প্ল্যাটফর্মে।'
                  : 'Practice spoken concepts, translate live, analyze circulars/slides/spreadsheets, match resources via embeddings, and run deep research.'}
              </p>
            </div>

            {!user && (
              <button
                onClick={signInWithGoogle}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gold-400 hover:bg-gold-500 text-navy-950 text-xs font-bold rounded-xl shrink-0 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{locale === 'bn' ? 'নোট সেভ করতে লগইন করুন' : 'Sign In to Save Study Notes'}</span>
              </button>
            )}
          </div>

          {/* Clean Border-Bottom Segmented Navigation */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-2 border-t border-white/10">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'text-gold-400 border-gold-400 bg-white/5 rounded-t-lg'
                      : 'text-slate-300 border-transparent hover:text-white'
                  }`}
                >
                  <tab.icon className="w-4 h-4 shrink-0" />
                  <span>{locale === 'bn' ? tab.labelBn : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Active Workspace */}
        <div className="lg:col-span-8 min-w-0">
          {/* TAB 1: MULTI-TURN AI TUTOR CHAT */}
          {activeTab === 'chat' && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex flex-col h-[640px]">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Select Gemini model"
                    value={chatModel}
                    onChange={(e) => setChatModel(e.target.value as AiModelChoice)}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    {MODEL_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {locale === 'bn' ? `${m.labelBn} (${m.tierBn})` : `${m.labelEn} (${m.tierEn})`}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Tutor mode"
                    value={rolePreset}
                    onChange={(e) => setRolePreset(e.target.value as typeof rolePreset)}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    <option value="admission_advisor">
                      {locale === 'bn' ? 'ভর্তি তথ্য উপদেষ্টা' : 'Admission Advisor'}
                    </option>
                    <option value="humanities_tutor">
                      {locale === 'bn' ? 'মানবিক বিষয় টিউটর (বাংলা/ইংরেজি/GK)' : 'Humanities Subject Tutor'}
                    </option>
                    <option value="writing_evaluator">
                      {locale === 'bn' ? 'লিখিত ও রচনা মূল্যায়ন' : 'Written Exam Evaluator'}
                    </option>
                    <option value="mcq_coach">
                      {locale === 'bn' ? 'MCQ প্র্যাকটিস কোচ' : 'MCQ Practice Coach'}
                    </option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  {chatHistory.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          saveToLibrary(
                            'chat',
                            chatHistory[0]?.text || 'AI Tutor Conversation',
                            chatHistory.map((t) => `${t.role === 'user' ? 'Student' : 'AI'}: ${t.text}`).join('\n\n'),
                            chatModel
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{locale === 'bn' ? 'সেভ' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setChatHistory([]);
                          setChatError(null);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        {locale === 'bn' ? 'নতুন চ্যাট' : 'Clear'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/70">
                {chatHistory.length === 0 && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="text-sm font-bold text-slate-900">
                      {locale === 'bn' ? 'যেকোনো ভর্তি বা বিষয়ভিত্তিক প্রশ্ন করুন' : 'Multi-Turn Humanities Admission & Subject Chat'}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {locale === 'bn'
                        ? 'ফ্রি টিয়ার মডেল (Gemini 4 Hydrogen / 3.1 Flash Lite) দিয়ে তাৎক্ষণিক উত্তর পান অথবা গভীর যুক্তির জন্য Carbon/Neon নির্বাচন করুন।'
                        : 'Chat freely on Gemini 4 Hydrogen or 3.1 Flash Lite, or switch to Carbon/Neon for heavy reasoning (requires paid API key in Settings > Secrets).'}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {(locale === 'bn'
                        ? [
                            'ঢাবি খ ইউনিট লিখিত অংশের জন্য বাংলা ও ইংরেজি প্রস্তুতি রুটিন তৈরি করো',
                            'চবি D ও রাবি A ইউনিটের মানবণ্টন ও নেগেটিভ মার্কিং তুলনা করো',
                            'মানবিকের সাধারণ জ্ঞানের ওপর ৫টি কঠিন MCQ দাও',
                          ]
                        : [
                            'Build a 4-week study plan for DU Kha written & MCQ prep',
                            'Compare CU B/D and RU A eligibility & marks distribution',
                            'Give me 5 practice MCQs on Bangladesh Liberation War & Constitution',
                          ]
                      ).map((qp) => (
                        <button
                          key={qp}
                          type="button"
                          onClick={() => handleSendChat(qp)}
                          className="text-left text-xs px-3 py-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-400 rounded-lg transition-colors cursor-pointer"
                        >
                          {qp}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {chatHistory.map((turn, idx) => (
                  <div key={idx} className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                        turn.role === 'user'
                          ? 'bg-navy-900 text-white text-xs sm:text-sm whitespace-pre-wrap'
                          : 'bg-white border border-slate-200 text-slate-900 shadow-xs'
                      }`}
                    >
                      {turn.role === 'user' ? turn.text : <MarkdownBlock content={turn.text} />}
                      {turn.role === 'model' && (
                        <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                          <span>{turn.model || ''}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyText(turn.text, `chat_${idx}`)}
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-700 cursor-pointer"
                          >
                            {copiedKey === `chat_${idx}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedKey === `chat_${idx}` ? (locale === 'bn' ? 'কপি হয়েছে' : 'Copied') : locale === 'bn' ? 'কপি' : 'Copy'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-600 inline-flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                      <span>{locale === 'bn' ? 'চিন্তা করছি...' : 'Thinking...'}</span>
                    </div>
                  </div>
                )}

                {chatError && (
                  <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-xl p-3.5 text-xs space-y-1">
                    <div className="font-bold">{chatError.msg}</div>
                    {chatError.paid && (
                      <div className="text-amber-800">
                        {locale === 'bn'
                          ? 'এই মডেলটি ব্যবহারের জন্য Settings > Secrets-এ বিলিং-সক্রিয় GEMINI_API_KEY প্রয়োজন। বিনামূল্যে ব্যবহারের জন্য উপরের ড্রপডাউন থেকে Gemini 4 Hydrogen বেছে নিন।'
                          : 'This model requires a billing-enabled GEMINI_API_KEY in Settings > Secrets, or switch back to Gemini 4 Hydrogen for free-tier access.'}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="p-3.5 bg-white border-t border-slate-200 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={locale === 'bn' ? 'আপনার প্রশ্ন বা অনুশীলন নির্দেশনা লিখুন...' : 'Ask about DU Kha, essays, grammar, or admission rules...'}
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="px-4 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{locale === 'bn' ? 'পাঠান' : 'Send'}</span>
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: VOICE CONVERSATIONS (gemini-4-live) */}
          {activeTab === 'voice' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {locale === 'bn' ? 'লাইভ এআই ভয়েস টিউটর (Gemini Live)' : 'Real-Time Voice Tutor (Gemini 4 Live)'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {locale === 'bn'
                      ? 'মাইক্রোফোনে সরাসরি কথা বলে ভাইভা, ইংরেজি উচ্চারণ বা সাধারণ জ্ঞানের মৌখিক অনুশীলন করুন।'
                      : 'Speak naturally for oral viva practice, English speaking drills, and rapid Humanities Q&A with instant interruption.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    {locale === 'bn' ? 'ভয়েস:' : 'Voice:'}
                  </label>
                  <select
                    value={selectedVoice}
                    disabled={liveStatus !== 'idle'}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {voices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {liveStatus === 'idle' || liveModeActive !== 'voice' ? (
                  <button
                    type="button"
                    onClick={() => startLiveSession('voice')}
                    className="inline-flex items-center gap-2 px-5 py-3 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
                  >
                    <Mic className="w-4 h-4 text-gold-400" />
                    <span>{locale === 'bn' ? 'ভয়েস সেশন শুরু করুন' : 'Start Live Voice Session'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !micMuted;
                        setMicMuted(next);
                        micRef.current?.setMuted(next);
                      }}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border cursor-pointer ${
                        micMuted
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                          : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      }`}
                    >
                      {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 animate-pulse" />}
                      <span>
                        {micMuted
                          ? locale === 'bn'
                            ? 'মাইক মিউট'
                            : 'Mic Muted'
                          : locale === 'bn'
                          ? 'শুনছি (কথা বলুন)'
                          : 'Listening Live'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={stopLiveSession}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      <span>{locale === 'bn' ? 'সেশন শেষ করুন' : 'End Session'}</span>
                    </button>
                  </>
                )}

                {liveTranscripts.length > 0 && liveModeActive !== 'translate' && (
                  <button
                    type="button"
                    onClick={() =>
                      saveToLibrary(
                        'voice',
                        `Voice Tutor Session (${selectedVoice})`,
                        liveTranscripts.map((t) => `${t.speaker === 'you' ? 'Student' : 'Tutor'}: ${t.text}`).join('\n'),
                        'gemini-4-live'
                      )
                    }
                    className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{locale === 'bn' ? 'ট্রান্সক্রিপ্ট সেভ করুন' : 'Save Transcript'}</span>
                  </button>
                )}
              </div>

              {liveStatus === 'connecting' && liveModeActive === 'voice' && (
                <div className="text-xs text-blue-700 inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{locale === 'bn' ? 'Gemini Live-এর সাথে সংযুক্ত হচ্ছে...' : 'Connecting to Gemini Live audio stream...'}</span>
                </div>
              )}

              {liveError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs">
                  {liveError}
                </div>
              )}

              {liveStatus === 'live' && liveModeActive === 'voice' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!voiceQuickText.trim() || !wsRef.current) return;
                    wsRef.current.send(JSON.stringify({ type: 'text', text: voiceQuickText.trim() }));
                    appendLiveTranscript('you', voiceQuickText.trim());
                    setVoiceQuickText('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={voiceQuickText}
                    onChange={(e) => setVoiceQuickText(e.target.value)}
                    placeholder={locale === 'bn' ? 'চাইলে লিখেও প্রম্পট পাঠাতে পারেন...' : 'Optionally type a follow-up prompt...'}
                    className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  <button type="submit" className="px-3.5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer">
                    {locale === 'bn' ? 'পাঠান' : 'Send'}
                  </button>
                </form>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 min-h-[240px] max-h-[360px] overflow-y-auto space-y-3">
                {liveTranscripts.length === 0 ? (
                  <div className="text-xs text-slate-500 text-center py-12">
                    {locale === 'bn'
                      ? 'ভয়েস সেশন শুরু করলে এখানে কথোপকথনের লাইভ ট্রান্সক্রিপ্ট দেখা যাবে।'
                      : 'Start a live voice session to see real-time bilingual transcripts here.'}
                  </div>
                ) : (
                  liveTranscripts.map((item) => (
                    <div key={item.id} className="text-xs sm:text-sm">
                      <span className={`font-bold mr-2 ${item.speaker === 'you' ? 'text-blue-700' : 'text-navy-900'}`}>
                        {item.speaker === 'you' ? (locale === 'bn' ? 'আপনি:' : 'You:') : locale === 'bn' ? 'টিউটর:' : 'Tutor:'}
                      </span>
                      <span className="text-slate-800">{item.text}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: LIVE TRANSLATION (gemini-4-live-translate) */}
          {activeTab === 'translate' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {locale === 'bn' ? 'রিয়েল-টাইম লাইভ অনুবাদ (Gemini Live Translate)' : 'Real-Time Speech Translation'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {locale === 'bn'
                      ? 'যেকোনো ভাষায় কথা বলুন—সাথে সাথে নির্বাচিত লক্ষ্য ভাষায় অডিও ও টেক্সট অনুবাদ শুনুন।'
                      : 'Speak into your microphone for instant spoken & written translation into your target language.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    {locale === 'bn' ? 'লক্ষ্য ভাষা:' : 'Target Language:'}
                  </label>
                  <select
                    value={targetLang}
                    disabled={liveStatus !== 'idle'}
                    onChange={(e) => setTargetLang(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {TARGET_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {locale === 'bn' ? lang.labelBn : lang.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {liveStatus === 'idle' || liveModeActive !== 'translate' ? (
                  <button
                    type="button"
                    onClick={() => startLiveSession('translate')}
                    className="inline-flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{locale === 'bn' ? 'লাইভ অনুবাদ চালু করুন' : 'Start Live Translation'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !micMuted;
                        setMicMuted(next);
                        micRef.current?.setMuted(next);
                      }}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border cursor-pointer ${
                        micMuted
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                          : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      }`}
                    >
                      {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 animate-pulse" />}
                      <span>{micMuted ? 'Muted' : locale === 'bn' ? 'কথা বলুন...' : 'Translating Live...'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={stopLiveSession}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      <span>{locale === 'bn' ? 'বন্ধ করুন' : 'Stop'}</span>
                    </button>
                  </>
                )}

                {liveTranscripts.length > 0 && liveModeActive !== 'voice' && (
                  <button
                    type="button"
                    onClick={() =>
                      saveToLibrary(
                        'translate',
                        `Live Translation -> ${targetLang.toUpperCase()}`,
                        liveTranscripts.map((t) => `${t.speaker === 'you' ? 'Source' : 'Translated'}: ${t.text}`).join('\n'),
                        'gemini-4-live-translate'
                      )
                    }
                    className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{locale === 'bn' ? 'সেভ' : 'Save'}</span>
                  </button>
                )}
              </div>

              {liveStatus === 'connecting' && liveModeActive === 'translate' && (
                <div className="text-xs text-blue-700 inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{locale === 'bn' ? 'অনুবাদ স্ট্রিম সংযুক্ত হচ্ছে...' : 'Connecting live translator...'}</span>
                </div>
              )}

              {liveError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs">
                  {liveError}
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 min-h-[240px] max-h-[360px] overflow-y-auto space-y-3">
                {liveTranscripts.length === 0 ? (
                  <div className="text-xs text-slate-500 text-center py-12">
                    {locale === 'bn'
                      ? 'উৎস বক্তৃতা ও অনূদিত বাক্য এখানে লাইভ প্রদর্শিত হবে।'
                      : 'Your spoken input and live translations will appear here.'}
                  </div>
                ) : (
                  liveTranscripts.map((item) => (
                    <div key={item.id} className="text-xs sm:text-sm">
                      <span className={`font-bold mr-2 ${item.speaker === 'you' ? 'text-slate-600' : 'text-blue-700'}`}>
                        {item.speaker === 'you' ? (locale === 'bn' ? 'মূল:' : 'Source:') : locale === 'bn' ? 'অনুবাদ:' : 'Translated:'}
                      </span>
                      <span className="text-slate-900">{item.text}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: DOCUMENT & FILE ANALYZER */}
          {activeTab === 'docs' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
              <div className="space-y-1 border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-slate-900">
                  {locale === 'bn' ? 'সার্কুলার, PDF, Word, Excel ও Slide বিশ্লেষক' : 'Document, Spreadsheet & Slide Analyzer'}
                </h2>
                <p className="text-xs text-slate-600">
                  {locale === 'bn'
                    ? 'ভর্তি সার্কুলার, লেকচার শিট বা ক্লাস নোট (.pdf, .docx, .xlsx, .pptx) আপলোড করে সারাংশ, টেবিল বা প্রশ্নোত্তর পান।'
                    : 'Upload official admission circulars, notes, or slides (.pdf, .docx, .xlsx, .pptx) to summarize, extract tables, or ask questions.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  className={`flex flex-col items-center justify-center p-5 border-2 border-dashed rounded-xl text-center space-y-2 transition-colors ${
                    docFile ? 'border-blue-500 bg-blue-50/40' : 'border-slate-300 hover:border-blue-500 bg-slate-50'
                  }`}
                >
                  <label className="w-full flex flex-col items-center justify-center cursor-pointer space-y-2">
                    <Upload className={`w-6 h-6 ${docFile ? 'text-blue-700' : 'text-blue-600'}`} />
                    <span className="text-xs font-semibold text-slate-800 break-all">
                      {docFile
                        ? `${docFile.name} (${(docFile.size / 1024 / 1024).toFixed(2)} MB)`
                        : locale === 'bn'
                        ? 'ফাইল নির্বাচন করুন (.pdf, .docx, .xlsx, .pptx)'
                        : 'Choose .pdf, .docx, .xlsx, or .pptx file (max 20MB)'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.xlsx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setDocFile(f);
                        setDocError(null);
                      }}
                      className="hidden"
                    />
                  </label>
                  {docFile && (
                    <button
                      type="button"
                      onClick={() => setDocFile(null)}
                      className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      {locale === 'bn' ? 'ফাইল সরান' : 'Remove file'}
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-bold text-slate-800">
                    {locale === 'bn' ? 'বিশ্লেষণের ধরন' : 'Analysis Mode'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'summary', bn: 'মূল সারাংশ ও কুইজ', en: 'Summary & Study Quiz' },
                        { id: 'structured_extract', bn: 'তারিখ ও টেবিল এক্সট্র্যাক্ট', en: 'Extract Tables & Dates' },
                        { id: 'qa', bn: 'ডকুমেন্ট ভিত্তিক প্রশ্নোত্তর', en: 'Ask Q&A' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setDocMode(m.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          docMode === m.id
                            ? 'bg-navy-900 text-white border-navy-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {locale === 'bn' ? m.bn : m.en}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={docQuestion}
                    onChange={(e) => setDocQuestion(e.target.value)}
                    placeholder={
                      docMode === 'qa'
                        ? locale === 'bn'
                          ? 'ডকুমেন্টটি থেকে নির্দিষ্ট প্রশ্ন লিখুন...'
                          : 'Ask a specific question about this document...'
                        : locale === 'bn'
                        ? 'অতিরিক্ত নির্দেশনা (ঐচ্ছিক)'
                        : 'Optional focus prompt (e.g., focus on Kha unit GPA)...'
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />

                  <button
                    type="button"
                    disabled={!docFile || docLoading}
                    onClick={handleAnalyzeDoc}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {docLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                    <span>{docLoading ? (locale === 'bn' ? 'বিশ্লেষণ চলছে...' : 'Analyzing...') : locale === 'bn' ? 'বিশ্লেষণ করুন' : 'Analyze Document'}</span>
                  </button>
                </div>
              </div>

              {docError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs">{docError}</div>
              )}

              {docResult && (
                <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <span className="text-xs font-bold text-slate-800 truncate">{docFile?.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyText(docResult, 'doc_result')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 hover:border-blue-500 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        {copiedKey === 'doc_result' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'doc_result' ? (locale === 'bn' ? 'কপি হয়েছে' : 'Copied') : locale === 'bn' ? 'কপি' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveToLibrary('doc_analysis', docFile?.name || 'Document Analysis', docResult, 'gemini-4-hydrogen')}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{locale === 'bn' ? 'নোট সেভ' : 'Save Notes'}</span>
                      </button>
                    </div>
                  </div>
                  <MarkdownBlock content={docResult} />
                </div>
              )}
            </div>
          )}

          {/* TAB 5: SMART SEMANTIC SEARCH (gemini-embedding-2) */}
          {activeTab === 'search' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
              <div className="space-y-1 border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-slate-900">
                  {locale === 'bn' ? 'মাল্টিমোডাল স্মার্ট সার্চ ও ম্যাচ (Gemini Embedding 2)' : 'Multimodal Smart Search & Match'}
                </h2>
                <p className="text-xs text-slate-600">
                  {locale === 'bn'
                    ? 'টেক্সট, প্রশ্নের স্ক্রিনশট/ছবি বা অডিও ক্লিপ দিয়ে সবচেয়ে প্রাসঙ্গিক কোর্স, ভর্তি ইউনিট, PDF এবং ইউটিউব ক্লাস খুঁজে বের করুন।'
                    : 'Rank courses, admission units, study PDFs, notices, and YouTube classes using text, screenshot images, or audio clips.'}
                </p>
              </div>

              <form onSubmit={handleSmartSearch} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      locale === 'bn'
                        ? 'যেমন: ঢাবি খ ইউনিট লিখিত ইংরেজি প্রস্তুতি বা অর্থনীতি প্রশ্ন সমাধান...'
                        : 'e.g., Chittagong University D unit Economics MCQ or DU written prep...'
                    }
                    className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={searchLoading || (!searchQuery.trim() && !searchMediaFile)}
                    className="px-5 py-2.5 bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    {searchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4 text-gold-400" />}
                    <span>{locale === 'bn' ? 'ম্যাচ খুঁজুন' : 'Match Resources'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                    <span>
                      {searchMediaFile
                        ? searchMediaFile.name
                        : locale === 'bn'
                        ? 'ছবি বা অডিও যুক্ত করুন (ঐচ্ছিক)'
                        : 'Attach Question Image or Audio (Optional)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,audio/*"
                      onChange={(e) => setSearchMediaFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                  {searchMediaFile && (
                    <button
                      type="button"
                      onClick={() => setSearchMediaFile(null)}
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      {locale === 'bn' ? 'সরান' : 'Remove'}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-medium text-slate-500">
                    {locale === 'bn' ? 'উদাহরণ:' : 'Try:'}
                  </span>
                  {(locale === 'bn'
                    ? ['চবি D ইউনিট অর্থনীতি ক্লাস', 'ঢাবি খ ইউনিট লিখিত ও মানবণ্টন', 'রাবি A ইউনিট শর্টকাট']
                    : ['CU D Unit Economics', 'DU Kha Written & Marks', 'RU A Unit Humanities Batch']
                  ).map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setSearchQuery(sample)}
                      className="text-[11px] px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-400 text-slate-700 rounded-md cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </form>

              {searchError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs">{searchError}</div>
              )}

              {searchResults.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <div className="text-xs font-bold text-slate-700">
                    {locale === 'bn' ? 'সেরা ম্যাচসমূহ (Cosine Similarity Score)' : 'Top Ranked Matches (Cosine Similarity)'}
                  </div>
                  {searchResults.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="font-mono font-bold text-blue-700 uppercase">{item.type}</span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                            {item.scorePercent}% match
                          </span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 truncate">{item.title}</div>
                        {item.subtitle && <div className="text-xs text-slate-500 truncate">{item.subtitle}</div>}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (item.route === 'course-detail' && item.extra) {
                            navigate('course-detail', { courseSlug: item.extra });
                          } else if (item.route) {
                            navigate(item.route as Parameters<typeof navigate>[0]);
                          }
                        }}
                        className="px-3 py-1.5 bg-white border border-slate-300 hover:border-blue-600 text-slate-800 text-xs font-semibold rounded-lg shrink-0 cursor-pointer"
                      >
                        {locale === 'bn' ? 'খুলুন' : 'Open'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: DEEP RESEARCH AGENT (deep-research-preview-04-2026) */}
          {activeTab === 'research' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
              <div className="space-y-1 border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-slate-900">
                  {locale === 'bn' ? 'অটোনমাস ডিপ রিসার্চ এজেন্ট' : 'Autonomous Deep Research Agent'}
                </h2>
                <p className="text-xs text-slate-600">
                  {locale === 'bn'
                    ? 'একটি জটিল ভর্তি বা সিলেবাস বিষয় লিখুন—এজেন্টটি একাধিক ওয়েব সার্চ চালিয়ে বিস্তারিত ও উৎসযুক্ত প্রতিবেদন তৈরি করবে।'
                    : 'Enter a comprehensive admission or Humanities syllabus question. Runs multi-step web research with live reasoning updates (requires billing-enabled API key).'}
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'admission', bn: 'সার্কুলার ও আসন তুলনা', en: 'Circular & Seat Comparison' },
                    { id: 'syllabus', bn: 'সিলেবাস ও বিগত প্রশ্ন ট্রেন্ড', en: 'Syllabus & Past Paper Trends' },
                    { id: 'essay', bn: 'লিখিত ও বিশ্লেষণমূলক প্রস্তুতি', en: 'Written & Analytical Topics' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setResearchFocus(f.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        researchFocus === f.id
                          ? 'bg-navy-900 text-white border-navy-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {locale === 'bn' ? f.bn : f.en}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  value={researchTopic}
                  onChange={(e) => setResearchTopic(e.target.value)}
                  placeholder={
                    locale === 'bn'
                      ? 'উদাহরণ: ২০২৬-২৭ সেশনে ঢাকা বিশ্ববিদ্যালয় খ ইউনিট, চট্টগ্রাম বিশ্ববিদ্যালয় B/D এবং রাজশাহী বিশ্ববিদ্যালয় A ইউনিটের মানবিক শিক্ষার্থীদের জন্য নতুন প্রশ্ন কাঠামো ও লিখিত প্রস্তুতির কৌশল...'
                      : 'Example: Compare DU Kha, CU B/D, and RU A Unit 2026 humanities admission formats, marks weights, and high-yield GK topics...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
                />

                <button
                  type="button"
                  disabled={!researchTopic.trim() || researchStatus === 'in_progress' || researchStatus === 'starting'}
                  onClick={handleStartResearch}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer"
                >
                  {researchStatus === 'in_progress' || researchStatus === 'starting' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Compass className="w-4 h-4" />
                  )}
                  <span>
                    {researchStatus === 'in_progress' || researchStatus === 'starting'
                      ? locale === 'bn'
                        ? 'গবেষণা চলছে...'
                        : 'Research Running...'
                      : locale === 'bn'
                      ? 'ডিপ রিসার্চ শুরু করুন'
                      : 'Run Deep Research'}
                  </span>
                </button>
              </div>

              {researchError && (
                <div className="p-4 bg-amber-50 border border-amber-200 text-amber-950 rounded-xl text-xs space-y-1.5">
                  <div className="font-bold">{researchError.msg}</div>
                  {researchError.paid && (
                    <p className="text-amber-800">
                      {locale === 'bn'
                        ? 'deep-research-preview-04-2026 এজেন্ট চালানোর জন্য বিলিং-সক্রিয় GEMINI_API_KEY প্রয়োজন (AI Studio Settings > Secrets)। আপনি চাইলে AI Tutor Chat বা Analyze Docs ট্যাব সম্পূর্ণ বিনামূল্যে ব্যবহার করতে পারেন।'
                        : 'The Deep Research agent requires a billing-enabled GEMINI_API_KEY configured in Settings > Secrets. AI Tutor Chat (Gemini 4 Hydrogen), Analyze Docs, Voice Tutor, and Smart Search work on the free tier.'}
                    </p>
                  )}
                </div>
              )}

              {(researchThoughts.length > 0 || researchSearches.length > 0) && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                  {researchSearches.length > 0 && (
                    <div>
                      <div className="font-bold text-slate-700 mb-1">
                        {locale === 'bn' ? 'সার্চ কুয়েরিসমূহ:' : 'Searches Executed:'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {researchSearches.map((sq, idx) => (
                          <span key={idx} className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[11px] text-slate-700">
                            {sq}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {researchThoughts.length > 0 && (
                    <div>
                      <div className="font-bold text-slate-700 mb-1">
                        {locale === 'bn' ? 'গবেষণার ধাপ:' : 'Agent Progress:'}
                      </div>
                      <p className="text-slate-600 whitespace-pre-wrap">{researchThoughts[researchThoughts.length - 1]}</p>
                    </div>
                  )}
                </div>
              )}

              {researchReport && (
                <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <span className="text-xs font-bold text-slate-800">
                      {locale === 'bn' ? 'চূড়ান্ত গবেষণা প্রতিবেদন' : 'Deep Research Report'}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyText(researchReport, 'research_report')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 hover:border-blue-500 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        {copiedKey === 'research_report' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'research_report' ? (locale === 'bn' ? 'কপি হয়েছে' : 'Copied') : locale === 'bn' ? 'কপি' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveToLibrary('deep_research', researchTopic, researchReport, 'deep-research-preview-04-2026')}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{locale === 'bn' ? 'সেভ করুন' : 'Save Report'}</span>
                      </button>
                    </div>
                  </div>
                  <MarkdownBlock content={researchReport} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Saved Study Sessions & Quick Links */}
        <aside className="lg:col-span-4 space-y-6 min-w-0">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-700 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900">
                  {locale === 'bn' ? 'সংরক্ষিত স্টাডি লাইব্রেরি' : 'Saved AI Study Library'}
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-500">{savedSessions.length}</span>
            </div>

            {!user ? (
              <div className="text-xs text-slate-600 space-y-3">
                <p>
                  {locale === 'bn'
                    ? 'গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করলে আপনার এআই চ্যাট, ডকুমেন্ট নোট, অনুবাদ এবং রিসার্চ রিপোর্ট এখানে সংরক্ষিত থাকবে।'
                    : 'Sign in with Google to save and revisit your AI study notes, document summaries, and transcripts across sessions.'}
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="w-full py-2 bg-navy-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {locale === 'bn' ? 'গুগল সাইন ইন' : 'Sign In with Google'}
                </button>
              </div>
            ) : savedSessions.length === 0 ? (
              <p className="text-xs text-slate-500">
                {locale === 'bn'
                  ? 'এখনো কোনো নোট সংরক্ষিত নেই। যেকোনো ট্যাবে "Save" বাটনে ক্লিক করে সংরক্ষণ করুন।'
                  : 'No saved notes yet. Click "Save" in any tool tab to archive sessions to your account.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {savedSessions.map((sess) => {
                  const open = expandedSessionId === sess.id;
                  return (
                    <div key={sess.id} className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedSessionId(open ? null : sess.id)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="text-[10px] font-mono uppercase font-bold text-blue-700">{sess.mode}</div>
                          <div className="text-xs font-bold text-slate-900 truncate">{sess.title}</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSavedSession(sess.id)}
                          aria-label="Delete saved session"
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {open && (
                        <div className="pt-2 border-t border-slate-200 max-h-60 overflow-y-auto">
                          <MarkdownBlock content={sess.summary} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-navy-900 text-white rounded-2xl p-5 space-y-3">
            <div className="text-xs font-semibold text-gold-400">
              {locale === 'bn' ? 'ক্যাম্পাস ম্যাপ ও রুট প্ল্যানার' : 'Interactive Campus Map'}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {locale === 'bn'
                ? 'ঢাবি, চবি, রাবি ও জাবির পরীক্ষার কেন্দ্র ও যাতায়াত রুট দেখতে ভর্তি তথ্য হাবে যান।'
                : 'Explore university locations, travel durations, and nearby study landmarks on Google Maps.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('admission-hub')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-gold-400 hover:bg-gold-500 text-navy-950 text-xs font-bold rounded-lg cursor-pointer"
            >
              <span>{locale === 'bn' ? 'ক্যাম্পাস ম্যাপ খুলুন' : 'Open Campus Explorer'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
