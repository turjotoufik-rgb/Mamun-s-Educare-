import { useState } from 'react';
import { ArrowRight, ExternalLink, Landmark, MapPin } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  PUBLIC_UNIVERSITY_VISUALS,
  type PublicUniversityVisual,
} from '../lib/universityAssets';
import { UniversityCrest } from './UniversityCrest';

export function PublicUniversityShowcase() {
  const { locale, navigate } = usePlatform();
  const [selectedCode, setSelectedCode] = useState<string>('DU');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const active: PublicUniversityVisual =
    PUBLIC_UNIVERSITY_VISUALS.find((u) => u.code === selectedCode) ||
    PUBLIC_UNIVERSITY_VISUALS[0];

  const featuredStrip = PUBLIC_UNIVERSITY_VISUALS.slice(0, 6);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-blue-700">
            {locale === 'bn'
              ? 'লক্ষ্য পাবলিক বিশ্ববিদ্যালয়সমূহ · ক্যাম্পাস ও লোগো পরিচিতি'
              : 'Target Public Universities of Bangladesh'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {locale === 'bn'
              ? 'স্বপ্নের পাবলিক বিশ্ববিদ্যালয় ক্যাম্পাস ও ভর্তি প্রস্তুতি'
              : 'Explore Public University Campuses & Admission Tracks'}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('admission-hub')}
          className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
        >
          <span>
            {locale === 'bn' ? 'সকল বিশ্ববিদ্যালয় ও সার্কুলার' : 'All Universities & Circulars'}
          </span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>

      {/* Interactive University Crest Selector Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {PUBLIC_UNIVERSITY_VISUALS.map((uni) => {
          const isSelected = uni.code === active.code;
          return (
            <button
              key={uni.code}
              type="button"
              onClick={() => setSelectedCode(uni.code)}
              className={`inline-flex items-center gap-2 px-3 py-2 min-h-[42px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-navy-900 text-white border-navy-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <UniversityCrest codeOrName={uni.code} size="xs" />
              <span>{uni.code}</span>
            </button>
          );
        })}
      </div>

      {/* 2-Column Active Campus Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto lg:min-h-[360px] rounded-2xl overflow-hidden bg-navy-900 border border-slate-200">
          {!failedImages[active.code] ? (
            <img
              src={active.imageUrl}
              alt={locale === 'bn' ? `${active.nameBn} ক্যাম্পাস` : `${active.nameEn} campus`}
              referrerPolicy="no-referrer"
              onError={() => setFailedImages((prev) => ({ ...prev, [active.code]: true }))}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 flex flex-col items-center justify-center p-8 text-center text-white gap-3">
              <UniversityCrest codeOrName={active.code} size="lg" />
              <div className="text-lg font-bold">{locale === 'bn' ? active.nameBn : active.nameEn}</div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/25 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-6 sm:right-6 flex flex-wrap items-end justify-between gap-3 text-white">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-gold-400 font-semibold">
                <Landmark className="w-3.5 h-3.5 shrink-0" />
                <span>{locale === 'bn' ? active.landmarkBn : active.landmarkEn}</span>
              </div>
              <div className="text-lg sm:text-xl font-bold leading-snug">
                {locale === 'bn' ? active.nameBn : active.nameEn}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-slate-200 font-medium whitespace-nowrap">
              <MapPin className="w-3.5 h-3.5 text-gold-400 shrink-0" />
              {locale === 'bn' ? active.cityBn : active.cityEn}
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <UniversityCrest codeOrName={active.code} size="lg" />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 font-mono tabular-nums">
                  <span className="font-bold text-blue-700">{active.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {locale === 'bn' ? `স্থাপিত: ${active.founded}` : `Est. ${active.founded}`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{locale === 'bn' ? active.cityBn : active.cityEn}</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 leading-snug">
                  {locale === 'bn' ? active.nameBn : active.nameEn}
                </h3>
                <p className="text-xs text-slate-500">{active.nameEn}</p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5 text-sm text-slate-600 leading-relaxed">
              <p>
                {locale === 'bn'
                  ? `${active.nameBn}-এর মানবিক ও বিভাগ পরিবর্তন ইউনিটের পূর্ণাঙ্গ প্রস্তুতি নিতে আমাদের Target Publician Exam Batch-এ যুক্ত হতে পারেন—যেখানে থাকছে অধ্যায়ভিত্তিক প্রশ্নব্যাংক, বুস্টার সাজেশন PDF এবং ব্যাখ্যাসহ সলভ শীট।`
                  : `Prepare for ${active.nameEn} Humanities and Group Change admission tests with our Target Publician Exam Batch—featuring chapter-wise question banks, booster suggestion PDFs, and detailed solve sheets.`}
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-500">
                    {locale === 'bn' ? 'বান্ডেল অফার (১০ ভার্সিটি)' : 'All-in-One Bundle'}
                  </div>
                  <div className="font-mono text-base font-bold text-navy-900 tabular-nums mt-0.5">
                    ৳299 <span className="text-xs font-normal text-slate-400 line-through">৳750</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-500">
                    {locale === 'bn' ? 'আলাদা ব্যাচ (DU/RU/CU/JnU)' : 'Single Varsity Batch'}
                  </div>
                  <div className="font-mono text-base font-bold text-navy-900 tabular-nums mt-0.5">
                    ৳199 <span className="text-xs font-normal text-slate-400 line-through">৳500</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('course-detail', { courseSlug: active.courseSlug })}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] bg-navy-900 hover:bg-navy-800 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{locale === 'bn' ? 'লক্ষ্য ব্যাচ দেখুন' : 'View Target Batch'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            <a
              href={active.portalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
            >
              <span>{locale === 'bn' ? 'অফিশিয়াল পোর্টাল' : 'Official Portal'}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>
      </div>

      {/* 6-Campus Quick Thumbnail Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {featuredStrip.map((uni) => {
          const isSelected = uni.code === active.code;
          return (
            <button
              key={uni.code}
              type="button"
              onClick={() => setSelectedCode(uni.code)}
              className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer bg-white ${
                isSelected
                  ? 'border-blue-600 ring-2 ring-blue-600/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="aspect-[4/3] w-full bg-navy-900 relative overflow-hidden">
                {!failedImages[uni.code] ? (
                  <img
                    src={uni.imageUrl}
                    alt={uni.nameEn}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setFailedImages((prev) => ({ ...prev, [uni.code]: true }))}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-navy-900">
                    <UniversityCrest codeOrName={uni.code} size="md" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-transparent to-transparent" />
                <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center gap-2 text-white">
                  <UniversityCrest codeOrName={uni.code} size="sm" />
                  <span className="font-mono text-xs font-bold tracking-wide">{uni.code}</span>
                </div>
              </div>
              <div className="p-2.5 space-y-0.5">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {locale === 'bn' ? uni.nameBn : uni.nameEn}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {locale === 'bn' ? uni.cityBn : uni.cityEn}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
