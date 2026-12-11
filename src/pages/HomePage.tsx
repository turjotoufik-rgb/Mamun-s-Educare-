import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  Facebook,
  FileText,
  GraduationCap,
  MessageCircle,
  Play,
  ShieldCheck,
  Youtube,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { CourseCard } from '../components/CourseCard';
import { CountdownStrip } from '../components/CountdownStrip';
import { PublicUniversityShowcase } from '../components/PublicUniversityShowcase';
import { UniversityCrest } from '../components/UniversityCrest';
import { DEFAULT_FACEBOOK_URL, GENERATED_IMAGES } from '../lib/seedData';
import { GROUP_LABELS, safeExternalUrl, t } from '../lib/i18n';
import { PUBLIC_UNIVERSITY_VISUALS } from '../lib/universityAssets';

export function HomePage() {
  const {
    locale,
    setLocale,
    navigate,
    user,
    userProfile,
    courses,
    notices,
    youtubeVideos,
    examinations,
    siteSettings,
  } = usePlatform();

  const copy = t(locale);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);

  const displayedCourses = courses
    .filter((c) => c.isVisible && c.eligibleGroups.includes('humanities'))
    .sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0))
    .slice(0, 6);

  const latestNotices = notices
    .filter((n) => !n.isArchived)
    .sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0))
    .slice(0, 3);

  const featuredVideos = youtubeVideos
    .filter((v) => !v.isHidden && v.youtubeVideoId && v.youtubeVideoId !== 'CHANNEL_PREVIEW')
    .slice(0, 6);
  const upcomingExams = examinations.filter((e) => e.isVisible && e.status !== 'completed').slice(0, 3);
  const whatsappClean = (siteSettings.whatsappNumber || '').replace(/[^0-9]/g, '');

  const commandLinks = [
    {
      index: '01',
      route: 'admission-hub' as const,
      title: locale === 'bn' ? 'জিপিএ যোগ্যতা ও সার্কুলার যাচাই' : 'Verify GPA Eligibility & Circulars',
      subtitle: locale === 'bn' ? 'অফিশিয়াল সূত্রসহ ইউনিটভিত্তিক তথ্য' : 'Official source links & last-verified dates',
      highlight: false,
    },
    {
      index: '02',
      route: 'exams' as const,
      title: locale === 'bn' ? 'মডেল টেস্ট ও ফ্রি প্র্যাকটিস' : 'Model Tests & Study PDFs',
      subtitle: locale === 'bn' ? 'কেন্দ্রীয় পরীক্ষার লিংক ও ফলাফল' : 'Centralized schedules & exam links',
      highlight: false,
    },
    {
      index: '03',
      route: 'ai-lab' as const,
      title: locale === 'bn' ? 'এআই স্টাডি ল্যাব (ভয়েস, ডক ও সার্চ)' : 'AI Study Lab (Voice, Docs & Search)',
      subtitle: locale === 'bn' ? 'লাইভ অনুবাদ, পিডিএফ বিশ্লেষণ ও ডিপ রিসার্চ' : 'Live tutor, translator, PDF analyzer & embeddings',
      highlight: true,
    },
    {
      index: '04',
      route: 'admission-hub' as const,
      title: locale === 'bn' ? 'ক্যাম্পাস ম্যাপ ও পরীক্ষার কেন্দ্র রুট' : 'Campus Map & Exam Center Routes',
      subtitle: locale === 'bn' ? 'ঢাবি, চবি, রাবি ও জাবি লোকেশন ও দূরত্ব' : 'Directions, travel times & nearby study hubs',
      highlight: false,
    },
  ];

  const proofMetrics = [
    {
      value: 'DU · CU · RU · JU · GST',
      label: locale === 'bn' ? 'মানবিক ও বিভাগ পরিবর্তন ইউনিট কভারেজ' : 'Public University Humanities Units',
    },
    {
      value: 'Asia/Dhaka',
      label: locale === 'bn' ? 'লাইভ ভর্তি পরীক্ষার সময়সূচি ও কাউন্টডাউন' : 'Live Circular & Exam Countdowns',
    },
    {
      value: '6 AI Modes',
      label: locale === 'bn' ? 'ভয়েস টিউটর, ডক বিশ্লেষণ ও ডিপ রিসার্চ' : 'Voice Tutor, Docs, Search & Research',
    },
    {
      value: '100% Tracked',
      label: locale === 'bn' ? 'শুধুমাত্র মানবিক শাখার জন্য বিশেষায়িত কারিকুলাম' : 'Dedicated Humanities Prep Ecosystem',
    },
  ];

  return (
    <div className="bg-[#F8FAFC]">
      {/* 1. Editorial Hero Section */}
      <section className="relative bg-navy-900 text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={GENERATED_IMAGES.heroCampus}
            alt="University campus at twilight"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-900/92 to-navy-900/80" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
          {/* Top utility bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-8 pb-4 border-b border-white/10">
            <div className="text-xs sm:text-sm font-medium text-gold-400 tracking-wide min-w-0">
              {user && userProfile ? (
                <span>
                  {locale === 'bn'
                    ? `স্বাগতম, ${userProfile.fullName} · মানবিক (HSC ${userProfile.hscYear})`
                    : `Welcome back, ${userProfile.fullName} · Humanities (HSC ${userProfile.hscYear})`}
                </span>
              ) : (
                <span>
                  {locale === 'bn'
                    ? 'মানবিক বিভাগ · ঢাবি খ · চবি B/D · রাবি A · জাবি · গুচ্ছ ভর্তি প্রস্তুতি'
                    : 'HUMANITIES TRACK · DU KHA · CU B/D · RU A · JU · GST'}
                </span>
              )}
            </div>

            <div className="inline-flex items-center p-1 bg-navy-950/80 border border-white/15 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setLocale('bn')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  locale === 'bn' ? 'bg-gold-400 text-navy-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  locale === 'en' ? 'bg-gold-400 text-navy-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5 sm:space-y-6 min-w-0">
              <h1 className="text-3xl sm:text-4xl lg:text-[3.1rem] font-extrabold tracking-tight leading-[1.14] text-white">
                {locale === 'bn' ? siteSettings.heroHeadlineBn : siteSettings.heroHeadlineEn}
              </h1>
              <p className="text-sm sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
                {locale === 'bn' ? siteSettings.heroSubheadlineBn : siteSettings.heroSubheadlineEn}
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-2">
                <button
                  onClick={() => navigate('courses')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[46px] bg-gold-400 hover:bg-amber-300 text-navy-950 font-bold text-sm sm:text-base rounded-xl transition-colors cursor-pointer"
                >
                  <span>{copy.exploreCourses}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <button
                  onClick={() => navigate('admission-hub')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[46px] bg-white/10 hover:bg-white/15 text-white border border-white/20 font-semibold text-sm sm:text-base rounded-xl transition-colors cursor-pointer"
                >
                  <span>{copy.openAdmissionHub}</span>
                </button>
              </div>

              {/* Bangladeshi Public University Crests */}
              <div className="pt-3 flex flex-wrap items-center gap-2.5">
                <span className="text-xs text-slate-300 font-medium mr-1">
                  {locale === 'bn' ? 'লক্ষ্য বিশ্ববিদ্যালয়:' : 'Target Campuses:'}
                </span>
                {PUBLIC_UNIVERSITY_VISUALS.slice(0, 7).map((uni) => (
                  <button
                    key={uni.code}
                    type="button"
                    onClick={() => navigate('course-detail', { courseSlug: uni.courseSlug })}
                    title={locale === 'bn' ? uni.nameBn : uni.nameEn}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-navy-950/60 hover:bg-navy-800 border border-white/10 text-xs font-mono font-semibold text-slate-200 hover:text-gold-400 transition-colors cursor-pointer"
                  >
                    <UniversityCrest codeOrName={uni.code} size="xs" />
                    <span>{uni.code}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Right Indexed Academic Command Deck */}
            <div className="lg:col-span-5 min-w-0">
              <div className="bg-navy-950/75 backdrop-blur-md border border-white/15 rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between text-xs font-semibold">
                  <span className="text-gold-400 uppercase tracking-wider">
                    {locale === 'bn' ? 'প্রস্তুতি কমান্ড ডেস্ক' : 'Quick Access Hub'}
                  </span>
                  <span className="font-mono text-slate-400">Asia/Dhaka</span>
                </div>
                <div className="divide-y divide-white/10">
                  {commandLinks.map((item) => (
                    <button
                      key={item.index}
                      onClick={() => navigate(item.route)}
                      className={`w-full text-left px-5 py-4 transition-colors flex items-center justify-between gap-4 cursor-pointer group ${
                        item.highlight ? 'bg-blue-600/15 hover:bg-blue-600/25' : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span className="font-mono text-xs font-bold text-gold-400 mt-0.5 shrink-0">
                          {item.index}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white group-hover:text-gold-400 transition-colors">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5 leading-snug">{item.subtitle}</div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-gold-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1.5 Platform Coverage & Proof Strip */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            {proofMetrics.map((m) => (
              <div key={m.value} className="py-4 sm:py-5 sm:px-5 first:sm:pl-0 last:sm:pr-0">
                <div className="font-mono text-sm font-bold text-navy-900 tabular-nums">{m.value}</div>
                <div className="text-xs text-slate-600 mt-0.5 leading-snug">{m.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 1.7 Public Universities of Bangladesh Showcase (Logos + Campus Photography) */}
      <PublicUniversityShowcase />

      {/* 2. Upcoming University Admission Countdowns */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-1">
              {locale === 'bn' ? 'লাইভ সময়সূচি' : 'Live Schedule'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">{copy.upcomingCountdowns}</h2>
            <p className="text-sm text-slate-600 mt-1">
              {locale === 'bn'
                ? 'সকল সময় বাংলাদেশ স্ট্যান্ডার্ড টাইম (Asia/Dhaka) অনুযায়ী প্রদর্শিত।'
                : 'All countdown timers run live in Bangladesh Standard Time (Asia/Dhaka).'}
            </p>
          </div>
          <button
            onClick={() => navigate('admission-hub')}
            className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto shrink-0"
          >
            <span>{locale === 'bn' ? 'সকল বিশ্ববিদ্যালয় তথ্য' : 'Full Admission Hub'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <CountdownStrip limit={3} />
      </section>

      {/* 3. Featured Humanities Courses */}
      <section className="bg-white border-y border-slate-200 py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-1">
                {locale === 'bn'
                  ? '২০২৬–২৭ মানবিক ভর্তি প্রস্তুতি ব্যাচ'
                  : 'Humanities Track · 2026–27 Session'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">{copy.featuredCourses}</h2>
            </div>

            <button
              onClick={() => navigate('courses')}
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 self-start lg:self-auto shrink-0 cursor-pointer"
            >
              <span>{locale === 'bn' ? 'সকল ব্যাচ দেখুন' : 'View All Batches'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Important Admission Notices & Upcoming Exams */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{copy.urgentNotices}</h2>
              <button
                onClick={() => navigate('notices')}
                className="text-xs sm:text-sm font-semibold text-blue-700 hover:underline cursor-pointer shrink-0"
              >
                {locale === 'bn' ? 'সব নোটিশ' : 'All Notices'}
              </button>
            </div>
            <div className="space-y-3.5">
              {latestNotices.map((n) => (
                <article key={n.id} className="editorial-card rounded-xl p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-blue-700 uppercase">{n.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {n.targetGroup === 'all' ? copy.allGroups : GROUP_LABELS[n.targetGroup][locale]}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {locale === 'bn' ? n.titleBn : n.titleEn}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {locale === 'bn' ? n.bodyBn : n.bodyEn}
                  </p>
                  {n.attachmentUrl && (
                    <a
                      href={n.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline pt-1"
                    >
                      <span>{locale === 'bn' ? 'অফিশিয়াল লিংক দেখুন' : 'Open Reference Link'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                {locale === 'bn' ? 'আসন্ন পরীক্ষা ও মডেল টেস্ট' : 'Upcoming Exams'}
              </h2>
              <button
                onClick={() => navigate('exams')}
                className="text-xs sm:text-sm font-semibold text-blue-700 hover:underline cursor-pointer shrink-0"
              >
                {locale === 'bn' ? 'সব পরীক্ষা' : 'Exam Portal'}
              </button>
            </div>
            <div className="space-y-3.5">
              {upcomingExams.map((ex) => (
                <div key={ex.id} className="editorial-card rounded-xl p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-violet-700">{ex.universityUnit}</span>
                    <span className="font-mono tabular-nums">{ex.examDate}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                    {locale === 'bn' ? ex.titleBn : ex.titleEn}
                  </h3>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-500">
                      {ex.startTime} · <span className="font-mono tabular-nums">{ex.durationMinutes} min</span>
                    </span>
                    <button
                      onClick={() => navigate('exams')}
                      className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      {ex.isFree
                        ? locale === 'bn'
                          ? 'ফ্রি অংশ নিন'
                          : 'Take Free Test'
                        : locale === 'bn'
                        ? 'বিস্তারিত'
                        : 'Open'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Latest YouTube Lectures (@Mamun-h8e1b) */}
      <section className="bg-navy-900 text-white py-12 sm:py-16 border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="font-mono text-xs font-semibold text-gold-400 mb-1">youtube.com/@Mamun-h8e1b</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">{copy.latestVideos}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <button
                onClick={() => navigate('videos')}
                className="text-sm font-semibold text-gold-400 hover:underline cursor-pointer"
              >
                {locale === 'bn' ? 'ভিডিও হাব দেখুন' : 'View Video Hub'}
              </button>
              <a
                href="https://www.youtube.com/@Mamun-h8e1b"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                <Youtube className="w-4 h-4 shrink-0" />
                <span>{copy.watchOnYoutube}</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredVideos.map((vid) => {
              const isPlaying = playingVideoId === vid.id;
              return (
                <article
                  key={vid.id}
                  className="bg-navy-800/90 border border-white/10 hover:border-gold-400/40 transition-colors rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-video w-full bg-navy-950 relative overflow-hidden">
                    {isPlaying ? (
                      <iframe
                        src={`https://www.youtube.com/embed/${vid.youtubeVideoId}?autoplay=1`}
                        title={vid.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPlayingVideoId(vid.id)}
                        aria-label={`Play ${vid.title}`}
                        className="w-full h-full relative block cursor-pointer group"
                      >
                        <img
                          src={`/api/youtube/thumb/${vid.youtubeVideoId}`}
                          alt={vid.title}
                          loading="eager"
                          decoding="sync"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (vid.thumbnailUrl && img.src !== vid.thumbnailUrl) {
                              img.src = vid.thumbnailUrl;
                            }
                          }}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/65 via-transparent to-transparent flex items-center justify-center">
                          <span className="w-12 h-12 rounded-full bg-gold-400 group-hover:bg-amber-300 text-navy-950 flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </div>
                      </button>
                    )}
                  </div>
                  <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {vid.universityTag || 'Admission'} · {vid.publishedAt}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white line-clamp-2 leading-snug">
                        {vid.title}
                      </h3>
                    </div>
                    <div className="flex items-center justify-between pt-2.5 border-t border-white/10 text-xs">
                      <button
                        onClick={() => setPlayingVideoId(vid.id)}
                        className="font-semibold text-gold-400 hover:underline cursor-pointer"
                      >
                        {locale === 'bn' ? 'এখানেই প্লে করুন' : 'Play Here'}
                      </button>
                      <a
                        href={`https://www.youtube.com/watch?v=${vid.youtubeVideoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                      >
                        <span>YouTube</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Instructor Spotlight & Learning Benefits + Student Outcomes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full bg-navy-900 rounded-2xl overflow-hidden border border-slate-200">
              <img
                src={
                  siteSettings.instructorPhotoUrl &&
                  siteSettings.instructorPhotoUrl !== GENERATED_IMAGES.instructorPortrait
                    ? siteSettings.instructorPhotoUrl
                    : '/assets/aistudio/image_11181a0b.png'
                }
                alt={siteSettings.instructorName}
                referrerPolicy="no-referrer"
                className="w-full h-full min-h-[260px] sm:min-h-[340px] max-h-[420px] lg:max-h-none object-cover object-top"
              />
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                {copy.instructorSpotlight}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">{siteSettings.instructorName}</h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {locale === 'bn' ? siteSettings.instructorBioBn : siteSettings.instructorBioEn}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t border-slate-100">
                {[
                  {
                    icon: GraduationCap,
                    title: locale === 'bn' ? 'মানবিক ও ইউনিটভিত্তিক প্রস্তুতি' : 'Humanities Unit Specialization',
                    desc: locale === 'bn' ? 'ঢাবি খ, চবি B/D, রাবি A, জাবি ও গুচ্ছের বিশেষ গাইডলাইন' : 'Dedicated paths for DU Kha, CU B/D, RU A, JU & GST',
                  },
                  {
                    icon: ShieldCheck,
                    title: locale === 'bn' ? 'যাচাইকৃত ভর্তি তথ্য' : 'Verified Circular Accuracy',
                    desc: locale === 'bn' ? 'অফিশিয়াল সূত্র ও সর্বশেষ যাচাই তারিখসহ' : 'Official university URLs and verified GPA rules',
                  },
                  {
                    icon: FileText,
                    title: locale === 'bn' ? 'লেকচার শিট ও মডেল টেস্ট' : 'Structured PDFs & Mock Exams',
                    desc: locale === 'bn' ? 'সাপ্তাহিক পরীক্ষা ও গোছানো স্টাডি ম্যাটেরিয়ালস' : 'Downloadable sheets & timed exam tracking',
                  },
                  {
                    icon: Bot,
                    title: locale === 'bn' ? '২৪/৭ এআই ভর্তি সহায়ক' : '24/7 AI Admission Assistant',
                    desc: locale === 'bn' ? 'আপনার প্রোফাইল অনুযায়ী তাৎক্ষণিক পরামর্শ' : 'Instant answers grounded in verified notices',
                  },
                ].map((feat) => (
                  <div key={feat.title} className="flex items-start gap-3">
                    <feat.icon className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-slate-900">{feat.title}</div>
                      <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">{feat.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3 sm:gap-4">
              <button
                onClick={() => navigate('about')}
                className="px-5 py-2.5 min-h-[42px] bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {locale === 'bn' ? 'আরও জানুন' : 'About Our Methodology'}
              </button>
              <button
                onClick={() => navigate('contact')}
                className="px-5 py-2.5 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {locale === 'bn' ? 'যোগাযোগ করুন' : 'Contact & Support'}
              </button>
            </div>
          </div>
        </div>

        {/* Attributable Student Outcomes */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2 border-b border-slate-200">
            <h2 className="text-2xl font-bold text-slate-900">{copy.studentOutcomes}</h2>
            <p className="text-xs text-slate-500">
              {locale === 'bn' ? 'ব্যাচ শিক্ষার্থীদের অভিজ্ঞতা ও প্রস্তুতির পরিবর্তন' : 'Verified student preparation journeys'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: 'Farhana Yasmin',
                meta: 'Humanities · CU B & D Unit Candidate',
                quoteBn:
                  'মানবিকের বাংলা, ইংরেজি ও সাধারণ জ্ঞানের প্রশ্নব্যাংক এলোমেলো লাগতো। এখানে ইউনিটভিত্তিক রুটিন আর সাপ্তাহিক মডেল টেস্ট আমার টাইম ম্যানেজমেন্ট পুরোপুরি বদলে দিয়েছে।',
                quoteEn:
                  'Before joining, CU question patterns felt overwhelming. The unit-specific weekly schedule and mock tests improved my accuracy and speed within 6 weeks.',
              },
              {
                name: 'Tanvir Ahmed',
                meta: 'Humanities · DU Kha & GST Prep',
                quoteBn:
                  'লিখিত ও MCQ প্রস্তুতি একসাথে কীভাবে সামলাবো তা নিয়ে দ্বিধায় ছিলাম। ভর্তি তথ্য হাব ও মেন্টরশিপ থেকে স্পষ্ট দিকনির্দেশনা পেয়েছি।',
                quoteEn:
                  'I was unsure how to balance DU written practice with MCQ drills. The verified Admission Hub and mentorship clarified every cutoff and syllabus.',
              },
              {
                name: 'Nusrat Jahan',
                meta: 'Humanities · RU A Unit Batch',
                quoteBn:
                  'নেগেটিভ মার্কিংয়ের কারণে আগে ভয় কাজ করতো। নিয়মিত ওএমআর প্র্যাকটিস ও সলিউশন ক্লাস আমার আত্মবিশ্বাস বহুগুণ বাড়িয়ে দিয়েছে।',
                quoteEn:
                  'Negative marking used to cost me marks in practice. Regular solution classes and disciplined MCQ drills helped me avoid risky guesses.',
              },
            ].map((item) => (
              <div key={item.name} className="editorial-card rounded-xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{item.meta}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    “{locale === 'bn' ? item.quoteBn : item.quoteEn}”
                  </p>
                </div>
                <div className="text-sm font-bold text-slate-900 pt-2 border-t border-slate-100">
                  — {item.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. AI & Contact Callout Strip */}
      <section className="bg-slate-100 border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl text-center lg:text-left">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              {locale === 'bn'
                ? 'কোন বিশ্ববিদ্যালয় বা ব্যাচ আপনার জন্য সেরা? এআই সহায়ককে জিজ্ঞাসা করুন'
                : 'Not sure which university unit or batch fits your background?'}
            </h2>
            <p className="text-sm text-slate-600">
              {locale === 'bn'
                ? 'আপনার HSC বিভাগ ও জিপিএ অনুযায়ী যাচাইকৃত তথ্য থেকে তাৎক্ষণিক পরামর্শ নিন অথবা সরাসরি আমাদের টিমের সাথে কথা বলুন।'
                : 'Get instant answers grounded in verified circulars, or reach our admission support team directly.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center lg:justify-end gap-3 shrink-0 w-full lg:w-auto">
            <button
              onClick={() => navigate('ai-lab')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 text-gold-400 shrink-0" />
              <span>{locale === 'bn' ? 'এআই স্টাডি ল্যাব' : 'Open AI Study Lab'}</span>
            </button>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('open-ai-assistant'))}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Bot className="w-4 h-4 text-blue-700 shrink-0" />
              <span>{copy.askAiAssistant}</span>
            </button>
            {whatsappClean ? (
              <a
                href={`https://wa.me/${whatsappClean}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
            ) : (
              <button
                onClick={() => navigate('contact')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                <span>{locale === 'bn' ? 'যোগাযোগ ফর্ম' : 'Contact Support'}</span>
              </button>
            )}
            <a
              href={safeExternalUrl(siteSettings.facebookUrl) || DEFAULT_FACEBOOK_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              <Facebook className="w-4 h-4 shrink-0" />
              <span>{locale === 'bn' ? 'ফেসবুক পেজ' : 'Facebook Page'}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
