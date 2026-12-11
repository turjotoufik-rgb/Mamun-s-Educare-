import { useEffect, useState } from 'react';
import { Calendar, ExternalLink } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { formatDhakaDate, getCountdownParts, GROUP_LABELS } from '../lib/i18n';
import type { AdmissionEvent } from '../types/platform';
import { UniversityCrest } from './UniversityCrest';

export function CountdownStrip({ limit = 3, onlyFeatured = false }: { limit?: number; onlyFeatured?: boolean }) {
  const { locale, admissionEvents, userProfile } = usePlatform();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const filtered = admissionEvents
    .filter((evt) => evt.isVisible && !evt.isCompleted)
    .filter((evt) => (onlyFeatured ? evt.isFeatured : true))
    .sort((a, b) => {
      const aMatch = userProfile?.hscGroup && a.targetGroup === userProfile.hscGroup ? 0 : 1;
      const bMatch = userProfile?.hscGroup && b.targetGroup === userProfile.hscGroup ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return new Date(a.eventIsoDhaka).getTime() - new Date(b.eventIsoDhaka).getTime();
    })
    .slice(0, limit);

  if (filtered.length === 0) {
    return null;
  }

  const typeLabel = (type: AdmissionEvent['eventType']) => {
    const map: Record<AdmissionEvent['eventType'], { bn: string; en: string }> = {
      exam: { bn: 'পরীক্ষা', en: 'Exam' },
      application_deadline: { bn: 'আবেদনের শেষ সময়', en: 'Application Deadline' },
      admit_card: { bn: 'প্রবেশপত্র', en: 'Admit Card' },
      result: { bn: 'ফলাফল', en: 'Result' },
    };
    return map[type][locale];
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {filtered.map((evt) => {
        const parts = getCountdownParts(evt.eventIsoDhaka, nowMs);
        const groupLabel =
          evt.targetGroup && evt.targetGroup !== 'all'
            ? GROUP_LABELS[evt.targetGroup][locale]
            : locale === 'bn'
            ? 'মানবিক ও সকল'
            : 'Humanities & Open';

        return (
          <div
            key={evt.id}
            className="editorial-card rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-3">
                <span className="font-semibold text-blue-700">{typeLabel(evt.eventType)}</span>
                <span aria-hidden="true">·</span>
                <span>{groupLabel}</span>
                <span className="sm:ml-auto inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  {formatDhakaDate(evt.eventIsoDhaka)}
                </span>
              </div>
              <div className="flex items-start gap-3">
                <UniversityCrest codeOrName={evt.universityNameEn} size="md" />
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {locale === 'bn' ? evt.universityNameBn : evt.universityNameEn}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{evt.unitName}</p>
                </div>
              </div>
            </div>

            {parts.expired ? (
              <div className="px-3 py-2.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 text-center">
                {locale === 'bn' ? 'নির্ধারিত সময় অতিক্রান্ত' : 'Scheduled window reached'}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { val: parts.days, label: locale === 'bn' ? 'দিন' : 'Days' },
                  { val: parts.hours, label: locale === 'bn' ? 'ঘণ্টা' : 'Hrs' },
                  { val: parts.minutes, label: locale === 'bn' ? 'মিনিট' : 'Min' },
                  { val: parts.seconds, label: locale === 'bn' ? 'সেকেন্ড' : 'Sec' },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="bg-navy-900 border border-navy-800 text-white rounded-lg py-2.5 px-1"
                  >
                    <div className="font-mono text-lg sm:text-xl font-bold tabular-nums text-gold-400">
                      {String(unit.val).padStart(2, '0')}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">{unit.label}</div>
                  </div>
                ))}
              </div>
            )}

            {evt.officialSourceUrl && (
              <a
                href={evt.officialSourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
              >
                <span>{locale === 'bn' ? 'অফিশিয়াল সূত্র দেখুন' : 'Official Source'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}
