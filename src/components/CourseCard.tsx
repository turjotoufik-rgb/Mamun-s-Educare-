import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { usePlatform } from '../context/PlatformContext';
import { formatCurrencyBdt, GROUP_LABELS } from '../lib/i18n';
import type { Course } from '../types/platform';
import { UniversityCrest } from './UniversityCrest';

export function CourseCard({ course }: { course: Course }) {
  const { locale, navigate, enrolments } = usePlatform();
  const [imgError, setImgError] = useState(false);

  const enrolment = enrolments.find((e) => e.courseId === course.id);
  const title = locale === 'bn' ? course.titleBn : course.titleEn;
  const groupsText = course.eligibleGroups.map((g) => GROUP_LABELS[g]?.[locale] || g).join(' · ');
  const hasDiscount = course.discountedPrice < course.originalPrice;
  const discountPct = hasDiscount
    ? Math.round(((course.originalPrice - course.discountedPrice) / course.originalPrice) * 100)
    : 0;
  const isBundle = course.id === 'course_target_publician_bundle';

  return (
    <article
      onClick={() => navigate('course-detail', { courseSlug: course.slug })}
      className="editorial-card group rounded-xl overflow-hidden flex flex-col justify-between cursor-pointer hover:-translate-y-0.5"
    >
      <div>
        <div className="aspect-[4/3] w-full bg-navy-900 relative overflow-hidden">
          {course.thumbnailUrl && !imgError ? (
            <img
              src={course.thumbnailUrl}
              alt={title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 flex flex-col items-center justify-center p-6 text-center text-white gap-2.5">
              <UniversityCrest codeOrName={course.university} size="lg" />
              <span className="text-xs font-medium text-slate-200">{course.university}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/25 to-transparent" />
          <div className="absolute top-3 left-3 flex items-center gap-1">
            {isBundle ? (
              <div className="flex items-center gap-1.5">
                <UniversityCrest codeOrName="DU" size="sm" />
                <UniversityCrest codeOrName="RU" size="sm" />
                <UniversityCrest codeOrName="CU" size="sm" />
                <UniversityCrest codeOrName="JnU" size="sm" />
              </div>
            ) : (
              <UniversityCrest codeOrName={course.university} size="md" />
            )}
          </div>
          <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-200">
            <span className="font-semibold text-gold-400 truncate max-w-[65%]">{course.university}</span>
            <span className="font-mono text-[11px] text-slate-200 truncate">{course.unit}</span>
          </div>
        </div>

        <div className="p-5 space-y-2.5">
          <div className="text-xs font-medium text-slate-500 flex flex-wrap items-center gap-1.5">
            <span className="text-blue-700 font-semibold">{groupsText}</span>
            {course.durationLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{course.durationLabel}</span>
              </>
            )}
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug group-hover:text-blue-700 transition-colors">
            {title}
          </h3>

          <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
            {locale === 'bn' ? course.descriptionBn : course.descriptionEn}
          </p>
        </div>
      </div>

      <div className="px-5 pb-5 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-mono text-lg font-bold text-navy-900 tabular-nums">
            {formatCurrencyBdt(course.discountedPrice)}
          </span>
          {hasDiscount && (
            <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
              {formatCurrencyBdt(course.originalPrice)}
            </span>
          )}
          {hasDiscount && (
            <span className="text-xs font-semibold text-emerald-700 tabular-nums">
              {discountPct}% off
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
          {enrolment?.status === 'active'
            ? locale === 'bn'
              ? 'ভর্তি সম্পন্ন'
              : 'Enrolled'
            : enrolment?.status === 'pending'
            ? locale === 'bn'
              ? 'যাচাইধীন'
              : 'Pending'
            : locale === 'bn'
            ? 'বিস্তারিত'
            : 'View Batch'}
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </article>
  );
}
