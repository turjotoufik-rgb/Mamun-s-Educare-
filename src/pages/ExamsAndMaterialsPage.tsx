import { useState } from 'react';
import { Calendar, Clock, ExternalLink, FileText, Lock, Search, Unlock } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiFetch } from '../lib/api';
import { safeExternalUrl } from '../lib/i18n';

export function ExamsAndMaterialsPage({ initialTab = 'exams' }: { initialTab?: 'exams' | 'materials' }) {
  const {
    locale,
    examinations,
    studyMaterials,
    enrolments,
    user,
    adminRole,
    navigate,
    courses,
    showToast,
  } = usePlatform();

  const [tab, setTab] = useState<'exams' | 'materials'>(initialTab);
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'enrolled'>('all');
  const [search, setSearch] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);

  const activeEnrolledCourseIds = new Set(
    enrolments.filter((e) => e.status === 'active').map((e) => e.courseId)
  );

  const q = search.trim().toLowerCase();

  const filteredExams = examinations
    .filter((ex) => ex.isVisible && (ex.targetGroup === 'all' || ex.targetGroup === 'humanities'))
    .filter((ex) => {
      if (accessFilter === 'free') return ex.isFree;
      if (accessFilter === 'enrolled') return !ex.isFree;
      return true;
    })
    .filter((ex) => {
      if (!q) return true;
      return (
        ex.titleEn.toLowerCase().includes(q) ||
        ex.titleBn.toLowerCase().includes(q) ||
        ex.universityUnit.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  const filteredMaterials = studyMaterials
    .filter((m) => m.isVisible && (m.targetGroup === 'all' || m.targetGroup === 'humanities'))
    .filter((m) => {
      if (accessFilter === 'free') return m.isFree;
      if (accessFilter === 'enrolled') return !m.isFree;
      return true;
    })
    .filter((m) => {
      if (!q) return true;
      return (
        m.titleEn.toLowerCase().includes(q) ||
        m.titleBn.toLowerCase().includes(q) ||
        (m.universityTag || '').toLowerCase().includes(q)
      );
    });

  const openMaterial = async (materialId: string, courseId: string, isFree: boolean, publicUrl?: string) => {
    const safePublic = safeExternalUrl(publicUrl);
    if (isFree && safePublic) {
      window.open(safePublic, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!user) {
      showToast(locale === 'bn' ? 'রিসোর্স দেখতে অনুগ্রহ করে লগইন করুন।' : 'Please sign in first.', 'error');
      return;
    }
    if (!adminRole && !activeEnrolledCourseIds.has(courseId)) {
      const targetCourse = courses.find((c) => c.id === courseId);
      showToast(
        locale === 'bn'
          ? 'এই PDF শুধুমাত্র ভর্তিকৃত শিক্ষার্থীদের জন্য উন্মুক্ত।'
          : 'This PDF unlocks after verified course enrolment.',
        'error'
      );
      if (targetCourse) navigate('course-detail', { courseSlug: targetCourse.slug });
      return;
    }

    setOpeningId(materialId);
    try {
      const data = await apiFetch<{ downloadUrl?: string }>(`/api/materials/${encodeURIComponent(materialId)}/secret`);
      const safeSecret = safeExternalUrl(data.downloadUrl);
      if (safeSecret) {
        window.open(safeSecret, '_blank', 'noopener,noreferrer');
      } else if (safePublic) {
        window.open(safePublic, '_blank', 'noopener,noreferrer');
      } else {
        showToast(locale === 'bn' ? 'ডাউনলোড লিংক এখনো যুক্ত করা হয়নি।' : 'Download URL not yet attached by Admin.', 'error');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : locale === 'bn' ? 'ফাইল অ্যাক্সেস করতে সমস্যা হয়েছে।' : 'Unable to access gated resource.', 'error');
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6 sm:space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            {locale === 'bn' ? 'অনলাইন মূল্যায়ন ও PDF' : 'Assessment & Resource Hub'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {locale === 'bn' ? 'পরীক্ষা, মডেল টেস্ট ও স্টাডি ম্যাটেরিয়ালস' : 'Examinations & Study Materials'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            {locale === 'bn'
              ? 'কেন্দ্রীয়ভাবে সকল পরীক্ষার লিংক, সময়সূচি, ফলাফল ও লেকচার PDF এখান থেকে পাবেন।'
              : 'Access centralized Google Form / quiz platform exam links, results, and course PDFs in one place.'}
          </p>
        </div>

        <div className="flex sm:inline-flex w-full sm:w-auto p-1 bg-slate-200/80 rounded-xl self-start shrink-0">
          <button
            onClick={() => setTab('exams')}
            className={`flex-1 sm:flex-none px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer text-center ${
              tab === 'exams' ? 'bg-navy-900 text-white shadow-xs' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            {locale === 'bn' ? 'পরীক্ষা ও প্র্যাকটিস' : 'Exams & Quizzes'}
          </button>
          <button
            onClick={() => setTab('materials')}
            className={`flex-1 sm:flex-none px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer text-center ${
              tab === 'materials' ? 'bg-navy-900 text-white shadow-xs' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            {locale === 'bn' ? 'স্টাডি ম্যাটেরিয়ালস (PDF)' : 'Study PDFs'}
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 justify-between">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === 'exams'
                ? locale === 'bn'
                  ? 'পরীক্ষা বা ইউনিটের নাম খুঁজুন...'
                  : 'Search exams by unit or title...'
                : locale === 'bn'
                ? 'PDF বা লেকচার শিট খুঁজুন...'
                : 'Search PDFs by topic or tag...'
            }
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(
            [
              { id: 'all', bn: 'সবগুলো', en: 'All' },
              { id: 'free', bn: 'ফ্রি অ্যাক্সেস', en: 'Free Access' },
              { id: 'enrolled', bn: 'ব্যাচ রিসোর্স', en: 'Batch Enrolled' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setAccessFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                accessFilter === f.id
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {locale === 'bn' ? f.bn : f.en}
            </button>
          ))}
        </div>
      </div>

      {tab === 'exams' ? (
        filteredExams.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
            {locale === 'bn' ? 'কোনো পরীক্ষা পাওয়া যায়নি।' : 'No matching examinations found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredExams.map((ex) => {
              const unlocked = ex.isFree || Boolean(adminRole) || activeEnrolledCourseIds.has(ex.courseId);
              return (
                <div key={ex.id} className="editorial-card rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">{ex.universityUnit}</span>
                      <span className="uppercase font-mono">{ex.status}</span>
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                      {locale === 'bn' ? ex.titleBn : ex.titleEn}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {locale === 'bn' ? ex.instructionsBn : ex.instructionsEn}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        {ex.examDate}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        {ex.startTime} ({ex.durationMinutes} min)
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    {unlocked && safeExternalUrl(ex.externalLink) ? (
                      <a
                        href={safeExternalUrl(ex.externalLink)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                      >
                        <span>{locale === 'bn' ? 'পরীক্ষায় অংশ নিন' : 'Open Exam Link'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <button
                        onClick={() => {
                          const c = courses.find((item) => item.id === ex.courseId);
                          if (c) navigate('course-detail', { courseSlug: c.slug });
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{locale === 'bn' ? 'ব্যাচে ভর্তি হয়ে পরীক্ষা দিন' : 'Enrol in Batch to Access'}</span>
                      </button>
                    )}

                    {safeExternalUrl(ex.resultLink) && (
                      <a
                        href={safeExternalUrl(ex.resultLink)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
                      >
                        <span>{locale === 'bn' ? 'ফলাফল দেখুন' : 'View Results'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredMaterials.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          {locale === 'bn' ? 'কোনো PDF ম্যাটেরিয়াল পাওয়া যায়নি।' : 'No matching study materials found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMaterials.map((mat) => {
            const unlocked = mat.isFree || Boolean(adminRole) || activeEnrolledCourseIds.has(mat.courseId);
            return (
              <div key={mat.id} className="editorial-card rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-blue-700 uppercase">{mat.materialType}</span>
                    <span>{mat.universityTag || 'Admission'}</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FileText className="w-5 h-5 text-navy-900 shrink-0 mt-0.5" />
                    <h3 className="text-base font-bold text-slate-900 break-words leading-snug">
                      {locale === 'bn' ? mat.titleBn : mat.titleEn}
                    </h3>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 inline-flex items-center gap-1">
                    {unlocked ? (
                      <Unlock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    {mat.isFree
                      ? locale === 'bn'
                        ? 'সবার জন্য ফ্রি'
                        : 'Free Access'
                      : unlocked
                      ? locale === 'bn'
                        ? 'আনলক করা হয়েছে'
                        : 'Unlocked'
                      : locale === 'bn'
                      ? 'কোর্স শিক্ষার্থীদের জন্য'
                      : 'Enrolled Only'}
                  </span>

                  <button
                    onClick={() => openMaterial(mat.id, mat.courseId, mat.isFree, mat.publicUrl)}
                    disabled={openingId === mat.id}
                    className="px-3.5 py-2 min-h-[36px] bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    {openingId === mat.id
                      ? '...'
                      : unlocked
                      ? locale === 'bn'
                        ? 'ওপেন করুন'
                        : 'Open PDF'
                      : locale === 'bn'
                      ? 'কোর্স দেখুন'
                      : 'View Course'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
