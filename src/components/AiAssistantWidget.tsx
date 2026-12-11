import { useState, useRef, useEffect } from 'react';
import { Bot, Check, Copy, Send, X, ExternalLink, Sparkles, Maximize2 } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { MarkdownBlock } from './MarkdownBlock';
import type { AiModelChoice } from '../types/platform';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export function AiAssistantWidget() {
  const {
    locale,
    user,
    userProfile,
    getIdToken,
    courses,
    universities,
    admissionUnits,
    admissionEvents,
    examinations,
    notices,
    aiKnowledgeDocs,
    siteSettings,
    navigate,
  } = usePlatform();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [selectedModel, setSelectedModel] = useState<AiModelChoice>('gemini-4-hydrogen');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener('open-ai-assistant', handler);
    return () => window.removeEventListener('open-ai-assistant', handler);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  const buildRetrievedContext = (queryText: string) => {
    const q = queryText.toLowerCase();
    const userGroup = userProfile?.hscGroup;

    const matchedCourses = courses
      .filter((c) => c.isVisible)
      .sort((a, b) => {
        const aScore = (q.includes(a.university.toLowerCase()) ? 2 : 0) + (userGroup && a.eligibleGroups.includes(userGroup) ? 1 : 0);
        const bScore = (q.includes(b.university.toLowerCase()) ? 2 : 0) + (userGroup && b.eligibleGroups.includes(userGroup) ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 6)
      .map((c) => ({
        titleEn: c.titleEn,
        titleBn: c.titleBn,
        university: c.university,
        unit: c.unit,
        eligibleGroups: c.eligibleGroups,
        discountedPrice: c.discountedPrice,
        originalPrice: c.originalPrice,
        enrolmentStatus: c.enrolmentStatus,
        classSchedule: c.classSchedule,
      }));

    const matchedUnits = admissionUnits
      .filter((u) => u.isVisible)
      .slice(0, 8)
      .map((u) => ({
        universityName: u.universityName,
        academicSession: u.academicSession,
        unitNameEn: u.unitNameEn,
        unitNameBn: u.unitNameBn,
        eligibleGroups: u.eligibleGroups,
        minSscGpa: u.minSscGpa,
        minHscGpa: u.minHscGpa,
        minTotalGpa: u.minTotalGpa,
        examFormat: u.examFormat,
        marksDistribution: u.marksDistribution,
        circularUrl: u.circularUrl,
        lastVerifiedDate: u.lastVerifiedDate,
      }));

    const upcomingCountdowns = admissionEvents
      .filter((e) => e.isVisible && !e.isCompleted)
      .slice(0, 5);

    const upcomingExams = examinations
      .filter((e) => e.isVisible)
      .slice(0, 5)
      .map((e) => ({
        titleEn: e.titleEn,
        titleBn: e.titleBn,
        universityUnit: e.universityUnit,
        examDate: e.examDate,
        startTime: e.startTime,
        status: e.status,
      }));

    const activeNotices = notices
      .filter((n) => !n.isArchived)
      .slice(0, 4)
      .map((n) => ({
        titleEn: n.titleEn,
        titleBn: n.titleBn,
        category: n.category,
        attachmentUrl: n.attachmentUrl,
      }));

    const knowledge = aiKnowledgeDocs
      .filter((d) => d.isActive)
      .slice(0, 6)
      .map((d) => ({
        title: d.title,
        category: d.category,
        sourceUrl: d.sourceUrl,
        content: d.content,
      }));

    return {
      universities: universities.map((u) => ({
        shortCode: u.shortCode,
        nameEn: u.nameEn,
        nameBn: u.nameBn,
        officialWebsiteUrl: u.officialWebsiteUrl,
      })),
      admissionUnits: matchedUnits,
      courses: matchedCourses,
      upcomingCountdowns,
      upcomingExams,
      activeNotices,
      knowledgeDocs: knowledge,
      adminGuidance: siteSettings.aiSystemGuidance || '',
      contactEmail: siteSettings.contactEmail || '',
    };
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setErrorMsg(null);
    const nextHistory = [...messages, { role: 'user' as const, text }];
    setMessages(nextHistory);
    if (!textOverride) setInput('');
    setLoading(true);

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
          history: messages.slice(-10),
          locale,
          model: selectedModel,
          studentProfile: userProfile,
          retrievedContext: buildRetrievedContext(text),
          dailyLimit: siteSettings.aiDailyLimitPerUser || 25,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not reach AI Assistant.');
      } else {
        setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
      }
    } catch {
      setErrorMsg(
        locale === 'bn'
          ? 'নেটওয়ার্ক সমস্যার কারণে এআই সহায়কের উত্তর পাওয়া যায়নি।'
          : 'Network error while reaching AI Admission Assistant.'
      );
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts =
    locale === 'bn'
      ? [
          'আমার বিভাগের জন্য কোন কোর্সটি উপযুক্ত?',
          'চবি D ও রাবি A ইউনিটের যোগ্যতা কী?',
          'ভর্তি ফি পেমেন্ট করার নিয়ম কী?',
        ]
      : [
          'Which batch fits my HSC group?',
          'Explain CU D & RU A eligibility',
          'How do I enrol and pay?',
        ];

  return (
    <>
      {/* Floating compact trigger */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open AI Admission Assistant"
          className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 inline-flex items-center gap-2 px-3.5 sm:px-4 min-h-[44px] bg-navy-900 hover:bg-navy-800 text-white border border-gold-400/60 rounded-xl shadow-lg transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
        >
          <Bot className="w-5 h-5 text-gold-400 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
            {locale === 'bn' ? 'এআই সহায়ক' : 'AI Guide'}
          </span>
        </button>
      )}

      {/* Non-obstructive drawer */}
      {open && (
        <aside className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-4 sm:right-4 z-50 sm:w-[410px] h-[min(540px,82dvh)] max-h-[calc(100dvh-1.5rem)] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="bg-navy-900 text-white px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-600/30 border border-gold-400/50 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-gold-400" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">
                  {locale === 'bn' ? "Mamun's EduCare এআই সহায়ক" : "Mamun's EduCare AI Guide"}
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  {userProfile
                    ? `${userProfile.hscGroup.toUpperCase()} · HSC ${userProfile.hscYear}`
                    : locale === 'bn'
                    ? 'যাচাইকৃত ভর্তি তথ্যভিত্তিক সহায়তা'
                    : 'Grounded in verified circulars & courses'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('ai-lab');
                }}
                title={locale === 'bn' ? 'পূর্ণ এআই স্টাডি ল্যাব খুলুন' : 'Open Full AI Study Lab'}
                className="px-2 py-1 text-[11px] font-semibold bg-gold-400 hover:bg-gold-500 text-navy-950 rounded-lg inline-flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span>{locale === 'bn' ? 'ল্যাব' : 'AI Lab'}</span>
              </button>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close AI Assistant"
                className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-4 py-2 bg-navy-950 text-slate-200 flex items-center justify-between gap-2 text-[11px] border-b border-navy-800 shrink-0">
            <span>{locale === 'bn' ? 'মডেল:' : 'Model:'}</span>
            <select
              aria-label="Assistant model"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as AiModelChoice)}
              className="bg-navy-800 text-white border border-navy-700 rounded px-2 py-1 text-[11px] focus:outline-none"
            >
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite</option>
              <option value="gemini-4-neon">Gemini 4 Neon (Paid)</option>
              <option value="gemini-4-carbon">Gemini 4 Carbon (Paid)</option>
            </select>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-slate-50">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {locale === 'bn'
                    ? 'স্বাগতম! বিশ্ববিদ্যালয় ভর্তি যোগ্যতা, ইউনিট নির্বাচন, সিলেবাস, পরীক্ষার রুটিন বা উপযুক্ত কোর্স সম্পর্কে যেকোনো প্রশ্ন করুন। অফিশিয়াল তথ্য ও সাধারণ পরামর্শ আলাদাভাবে দেখানো হবে।'
                    : 'Welcome! Ask about university circular eligibility, unit selection, syllabus, exam dates, or course recommendations. Official circular facts are always distinguished from general study guidance.'}
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-500">
                    {locale === 'bn' ? 'দ্রুত প্রশ্ন করুন:' : 'Suggested questions:'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {quickPrompts.map((qp) => (
                      <button
                        key={qp}
                        onClick={() => sendMessage(qp)}
                        className="text-left text-xs px-3 py-1.5 bg-white border border-slate-200 hover:border-blue-500 hover:text-blue-700 rounded-lg transition-colors cursor-pointer"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm break-words leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white whitespace-pre-wrap'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {m.role === 'user' ? m.text : <MarkdownBlock content={m.text} />}
                  {m.role === 'model' && (
                    <div className="mt-2 pt-1.5 border-t border-slate-100 flex justify-end">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(m.text);
                            setCopiedIdx(idx);
                            setTimeout(() => setCopiedIdx(null), 1600);
                          } catch {
                            // Ignore clipboard unavailability
                          }
                        }}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-blue-700 cursor-pointer"
                      >
                        {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedIdx === idx ? (locale === 'bn' ? 'কপি হয়েছে' : 'Copied') : locale === 'bn' ? 'কপি' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-500">
                  {locale === 'bn' ? 'যাচাইকৃত তথ্য থেকে উত্তর খোঁজা হচ্ছে...' : 'Checking verified admission records...'}
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-xs">
                {errorMsg}
              </div>
            )}
          </div>

          <div className="p-3 bg-white border-t border-slate-200 space-y-2 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={locale === 'bn' ? 'আপনার ভর্তি সংক্রান্ত প্রশ্ন লিখুন...' : 'Ask an admission question...'}
                className="flex-1 min-w-0 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send question"
                className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>{locale === 'bn' ? 'অফিশিয়াল পোর্টাল সর্বদা চূড়ান্ত' : 'Always confirm final dates on official portals'}</span>
              <a
                href="https://admission.eis.du.ac.bd"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-blue-600 shrink-0"
              >
                DU Portal <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
