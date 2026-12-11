import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Compass, ExternalLink, Info, MapPin, ShieldCheck } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { CountdownStrip } from '../components/CountdownStrip';
import { CampusMapSection } from '../components/CampusMapSection';
import { UniversityCrest } from '../components/UniversityCrest';
import { GROUP_LABELS } from '../lib/i18n';
import { getUniversityVisual } from '../lib/universityAssets';
import type { HscGroup } from '../types/platform';

export function AdmissionHubPage() {
  const { locale, universities, admissionUnits, userProfile } = usePlatform();
  const [selectedUniId, setSelectedUniId] = useState<string>('all');
  const checkGroup: HscGroup = 'humanities';
  const [sscGpa, setSscGpa] = useState<string>(userProfile?.sscGpa ? String(userProfile.sscGpa) : '4.5');
  const [hscGpa, setHscGpa] = useState<string>(userProfile?.hscGpa ? String(userProfile.hscGpa) : '4.5');
  const [failedUniImgs, setFailedUniImgs] = useState<Record<string, boolean>>({});

  const filteredUnits = admissionUnits
    .filter((u) => u.isVisible)
    .filter((u) => (selectedUniId === 'all' ? true : u.universityId === selectedUniId));

  const sscNum = parseFloat(sscGpa) || 0;
  const hscNum = parseFloat(hscGpa) || 0;
  const totalGpa = Number((sscNum + hscNum).toFixed(2));

  const visibleUnits = admissionUnits.filter((u) => u.isVisible);
  const eligibleCount = visibleUnits.filter((unit) => {
    const groupOk = unit.eligibleGroups.includes(checkGroup);
    const minSscOk = unit.minSscGpa ? sscNum >= unit.minSscGpa : true;
    const minHscOk = unit.minHscGpa ? hscNum >= unit.minHscGpa : true;
    const minTotOk = unit.minTotalGpa ? totalGpa >= unit.minTotalGpa : true;
    return groupOk && minSscOk && minHscOk && minTotOk;
  }).length;

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {locale === 'bn'
                ? 'অফিশিয়াল বিশ্ববিদ্যালয় সার্কুলার ও যোগ্যতা হাব'
                : 'Verified University Admission Hub'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {locale === 'bn'
              ? 'বিশ্ববিদ্যালয় ভর্তি তথ্য, যোগ্যতা ও আসন্ন সময়সূচি'
              : 'University Admission Circulars, Eligibility & Countdowns'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            {locale === 'bn'
              ? 'প্রতিটি তথ্যের সাথে অফিশিয়াল ওয়েবসাইট সূত্র ও সর্বশেষ যাচাইয়ের তারিখ যুক্ত আছে। আবেদনের পূর্বে অবশ্যই বিশ্ববিদ্যালয়ের অফিশিয়াল সার্কুলার দেখে নিন।'
              : 'Every admission unit separates verified official circular facts from general guidance and displays its last-verified date and official portal link.'}
          </p>
        </div>

        {/* Section quick-jump navigation */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {[
            { id: 'hub-countdowns', bn: 'কাউন্টডাউন', en: 'Countdowns' },
            { id: 'hub-eligibility', bn: 'জিপিএ যাচাই', en: 'Eligibility' },
            { id: 'campus-map', bn: 'ক্যাম্পাস ম্যাপ', en: 'Campus Map', icon: Compass },
            { id: 'hub-units', bn: 'ইউনিট সার্কুলার', en: 'Unit Circulars' },
          ].map((nav) => (
            <button
              key={nav.id}
              type="button"
              onClick={() => scrollToSection(nav.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-blue-600 text-slate-700 hover:text-blue-700 rounded-lg transition-colors cursor-pointer"
            >
              {nav.icon && <nav.icon className="w-3.5 h-3.5 shrink-0" />}
              <span>{locale === 'bn' ? nav.bn : nav.en}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Live Asia/Dhaka Countdowns */}
      <section id="hub-countdowns" className="space-y-4 scroll-mt-20">
        <h2 className="text-xl font-bold text-slate-900">
          {locale === 'bn' ? 'আসন্ন ভর্তি ও পরীক্ষার কাউন্টডাউন' : 'Live Admission Countdowns (Asia/Dhaka)'}
        </h2>
        <CountdownStrip limit={6} />
      </section>

      {/* Quick GPA & Group Eligibility Checker */}
      <section id="hub-eligibility" className="bg-navy-900 text-white rounded-2xl p-5 sm:p-6 space-y-5 scroll-mt-20 border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <h2 className="text-lg sm:text-xl font-bold">
              {locale === 'bn' ? 'প্রাথমিক জিপিএ ও বিভাগ যোগ্যতা যাচাই' : 'Preliminary Eligibility Quick-Check'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {locale === 'bn'
                ? 'আপনার বিভাগ ও জিপিএ দিয়ে ডেটাবেজে সংরক্ষিত ইউনিট শর্তাবলি মিলিয়ে দেখুন।'
                : 'Compare your Humanities HSC group and GPA against stored unit thresholds below.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm shrink-0">
            <div className="font-mono text-gold-400 font-bold tabular-nums">
              {locale === 'bn' ? `মোট জিপিএ: ${totalGpa}` : `Total GPA: ${totalGpa}`}
            </div>
            <div className="font-mono text-emerald-300 font-semibold tabular-nums">
              {locale === 'bn'
                ? `${visibleUnits.length}টির মধ্যে ${eligibleCount}টিতে যোগ্য`
                : `Eligible: ${eligibleCount} / ${visibleUnits.length} units`}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">
              {locale === 'bn' ? 'HSC বিভাগ' : 'HSC Group'}
            </label>
            <div className="w-full px-3.5 py-2.5 text-sm bg-navy-800 border border-navy-700 rounded-lg text-gold-400 font-semibold">
              {GROUP_LABELS.humanities[locale]}
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">SSC GPA (out of 5.00)</label>
            <input
              type="number"
              step="0.01"
              min="1"
              max="5"
              value={sscGpa}
              onChange={(e) => setSscGpa(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-navy-800 border border-navy-700 rounded-lg text-white focus:outline-none focus:border-gold-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">HSC GPA (out of 5.00)</label>
            <input
              type="number"
              step="0.01"
              min="1"
              max="5"
              value={hscGpa}
              onChange={(e) => setHscGpa(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-navy-800 border border-navy-700 rounded-lg text-white focus:outline-none focus:border-gold-400"
            />
          </div>
        </div>
      </section>

      {/* University Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSelectedUniId('all')}
          className={`px-3.5 sm:px-4 py-2 min-h-[38px] text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer text-left ${
            selectedUniId === 'all'
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
          }`}
        >
          {locale === 'bn' ? 'সকল বিশ্ববিদ্যালয়' : 'All Universities'}
        </button>
        {universities.map((u) => (
          <button
            key={u.id}
            onClick={() => setSelectedUniId(u.id)}
            className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer text-left ${
              selectedUniId === u.id
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            <UniversityCrest codeOrName={u.shortCode} size="xs" />
            <span>
              {u.shortCode} · {locale === 'bn' ? u.nameBn : u.nameEn}
            </span>
          </button>
        ))}
      </div>

      {/* University Profiles Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {universities
          .filter((u) => (selectedUniId === 'all' ? true : u.id === selectedUniId))
          .map((u) => {
            const visual = getUniversityVisual(u.shortCode);
            return (
              <div key={u.id} className="editorial-card rounded-xl overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="aspect-[16/10] w-full bg-navy-900 relative overflow-hidden">
                    {!failedUniImgs[u.id] ? (
                      <img
                        src={visual.imageUrl}
                        alt={locale === 'bn' ? u.nameBn : u.nameEn}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() => setFailedUniImgs((prev) => ({ ...prev, [u.id]: true }))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 flex items-center justify-center">
                        <UniversityCrest codeOrName={u.shortCode} size="lg" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/30 to-transparent" />
                    <div className="absolute top-3 left-3">
                      <UniversityCrest codeOrName={u.shortCode} size="md" />
                    </div>
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-xs text-white">
                      <span className="font-semibold text-gold-400 truncate">
                        {locale === 'bn' ? visual.landmarkBn : visual.landmarkEn}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-200 shrink-0">
                        <MapPin className="w-3 h-3 text-gold-400 shrink-0" />
                        {locale === 'bn' ? visual.cityBn : visual.cityEn}
                      </span>
                    </div>
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">{u.shortCode}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {locale === 'bn' ? `স্থাপিত ${visual.founded}` : `Est. ${visual.founded}`}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {locale === 'bn' ? u.nameBn : u.nameEn}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {locale === 'bn' ? u.introBn : u.introEn}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-4 pt-2 border-t border-slate-100">
                  <a
                    href={u.officialWebsiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                  >
                    <span>{locale === 'bn' ? 'অফিশিয়াল পোর্টাল দেখুন' : 'Visit Official Portal'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
      </div>

      {/* Interactive University Campus & Exam Route Explorer */}
      <div id="campus-map" className="scroll-mt-20">
        <CampusMapSection locale={locale} />
      </div>

      {/* Unit Details Cards */}
      <div id="hub-units" className="space-y-6 scroll-mt-20">
        {filteredUnits.map((unit) => {
          const groupOk = unit.eligibleGroups.includes(checkGroup);
          const minSscOk = unit.minSscGpa ? sscNum >= unit.minSscGpa : true;
          const minHscOk = unit.minHscGpa ? hscNum >= unit.minHscGpa : true;
          const minTotOk = unit.minTotalGpa ? totalGpa >= unit.minTotalGpa : true;
          const passesThreshold = groupOk && minSscOk && minHscOk && minTotOk;

          return (
            <article key={unit.id} className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">{unit.universityName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{unit.academicSession}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {locale === 'bn' ? 'সর্বশেষ যাচাই:' : 'Last Verified:'} {unit.lastVerifiedDate}
                    </span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                    {locale === 'bn' ? unit.unitNameBn : unit.unitNameEn}
                  </h3>
                </div>

                <div
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 self-start md:self-auto shrink-0 ${
                    passesThreshold
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {passesThreshold ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {locale === 'bn' ? 'প্রাথমিক জিপিএ শর্ত পূরণ করে' : 'Meets Baseline Template GPA'}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        {locale === 'bn' ? 'শর্ত ও সার্কুলার যাচাই প্রয়োজন' : 'Check Official Circular Rules'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-xs text-slate-500 mb-1">
                    {locale === 'bn' ? 'ন্যূনতম জিপিএ (SSC / HSC / মোট)' : 'Minimum GPA (SSC / HSC / Total)'}
                  </div>
                  <div className="font-mono font-bold text-slate-900 tabular-nums">
                    {unit.minSscGpa ?? '—'} / {unit.minHscGpa ?? '—'} / {unit.minTotalGpa ?? '—'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                    {locale === 'bn' ? 'আপনার:' : 'Yours:'} {sscNum} / {hscNum} / {totalGpa}
                  </div>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-xs text-slate-500 mb-1">
                    {locale === 'bn' ? 'আবেদনের শেষ সময়' : 'Application Deadline'}
                  </div>
                  <div className="font-semibold text-slate-900">{unit.applicationDeadline || 'See circular'}</div>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-xs text-slate-500 mb-1">
                    {locale === 'bn' ? 'পরীক্ষার তারিখ' : 'Examination Date'}
                  </div>
                  <div className="font-semibold text-slate-900">{unit.examDate || 'See circular'}</div>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-xs text-slate-500 mb-1">
                    {locale === 'bn' ? 'আবেদনযোগ্য বিভাগ' : 'Eligible Groups'}
                  </div>
                  <div className="font-semibold text-slate-900">
                    {unit.eligibleGroups.map((g) => GROUP_LABELS[g][locale]).join(' · ')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-sm">
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-bold text-slate-700 mb-1">
                      {locale === 'bn' ? 'পরীক্ষা পদ্ধতি ও মানবণ্টন' : 'Exam Format & Marks Distribution'}
                    </div>
                    <p className="text-slate-600 leading-relaxed">{unit.examFormat}</p>
                    <p className="text-slate-600 mt-1 leading-relaxed">{unit.marksDistribution}</p>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-700 mb-1">
                      {locale === 'bn' ? 'সিলেবাস ও বিষয়ভিত্তিক শর্ত' : 'Syllabus & Subject Requirements'}
                    </div>
                    <p className="text-slate-600 leading-relaxed">{unit.syllabusSummary}</p>
                    <p className="text-slate-600 mt-1 leading-relaxed">{unit.subjectRequirements}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                      <ShieldCheck className="w-4 h-4" />
                      <span>{locale === 'bn' ? 'অফিশিয়াল সার্কুলার তথ্য' : 'Verified Official Record'}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-blue-900/90 leading-relaxed">{unit.officialNotes}</p>
                  </div>

                  {unit.guidanceNotes && (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <Info className="w-4 h-4 text-slate-600" />
                        <span>{locale === 'bn' ? 'সাধারণ প্রস্তুতি পরামর্শ' : 'General Preparation Guidance'}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{unit.guidanceNotes}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 sm:gap-4">
                <a
                  href={unit.circularUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] w-full sm:w-auto bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  <span>{locale === 'bn' ? 'অফিশিয়াল সার্কুলার পোর্টাল' : 'Official Circular Source'}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                {unit.officialApplyUrl && (
                  <a
                    href={unit.officialApplyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] w-full sm:w-auto bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
                  >
                    <span>{locale === 'bn' ? 'অফিশিয়াল আবেদন লিংক' : 'Official Application Link'}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
