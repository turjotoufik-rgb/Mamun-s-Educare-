import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  HelpCircle,
  Lock,
  MessageCircle,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UniversityCrest } from '../components/UniversityCrest';
import { apiFetch } from '../lib/api';
import {
  DEFAULT_BKASH_NUMBER,
  DEFAULT_FACEBOOK_URL,
  DEFAULT_NAGAD_NUMBER,
  DEFAULT_WHATSAPP_NUMBER,
} from '../lib/seedData';
import { formatCurrencyBdt, GROUP_LABELS, safeExternalUrl } from '../lib/i18n';

export function CourseDetailPage() {
  const {
    locale,
    selectedCourseSlug,
    navigate,
    courses,
    studyMaterials,
    examinations,
    user,
    userProfile,
    enrolments,
    siteSettings,
    mongoConfigured,
    openAuthModal,
    refreshStudentData,
    showToast,
  } = usePlatform();

  const course = courses.find((c) => c.slug === selectedCourseSlug) || courses[0];

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<'bkash_manual' | 'nagad_manual'>('bkash_manual');
  const [senderPhone, setSenderPhone] = useState('');
  const [trxId, setTrxId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<'bkash' | 'nagad' | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  if (!course) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-600">Course not found.</p>
        <button onClick={() => navigate('courses')} className="mt-4 px-4 py-2 bg-navy-900 text-white rounded-lg cursor-pointer">
          Back to Courses
        </button>
      </div>
    );
  }

  const enrolment = enrolments.find((e) => e.courseId === course.id);
  const isEnrolledActive = enrolment?.status === 'active';
  const isEnrolledPending = enrolment?.status === 'pending';

  const courseMaterials = studyMaterials.filter((m) => m.courseId === course.id && m.isVisible);
  const courseExams = examinations.filter((e) => e.courseId === course.id && e.isVisible);
  const title = locale === 'bn' ? course.titleBn : course.titleEn;
  const desc = locale === 'bn' ? course.descriptionBn : course.descriptionEn;
  const savings = Math.max(0, course.originalPrice - course.discountedPrice);

  const isEligibleByGroup = userProfile ? course.eligibleGroups.includes(userProfile.hscGroup) : true;
  const activeBkash =
    !siteSettings.bkashNumber || siteSettings.bkashNumber.includes('Admin')
      ? DEFAULT_BKASH_NUMBER
      : siteSettings.bkashNumber;
  const activeNagad =
    !siteSettings.nagadNumber || siteSettings.nagadNumber.includes('Admin')
      ? DEFAULT_NAGAD_NUMBER
      : siteSettings.nagadNumber;
  const activeWhatsapp = (siteSettings.whatsappNumber || DEFAULT_WHATSAPP_NUMBER).replace(/[^0-9]/g, '');
  const merchantNumber = payMethod === 'bkash_manual' ? activeBkash : activeNagad;

  const copyNumber = async (target: 'bkash' | 'nagad', value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget((prev) => (prev === target ? null : prev)), 1800);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const openManualCheckout = () => {
    if (!senderPhone && userProfile?.phone) {
      setSenderPhone(userProfile.phone);
    }
    setCheckoutOpen(true);
  };

  const handleManualCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }

    if (!mongoConfigured) {
      showToast(
        locale === 'bn'
          ? 'ডেটাবেজ এখনো সংযুক্ত হয়নি। অনুগ্রহ করে অ্যাডমিন সেটিংস যাচাই করুন অথবা WhatsApp (01861-265234)-এ যোগাযোগ করুন।'
          : 'Database is not connected yet. Set MONGODB_URI or send payment screenshot on WhatsApp (01861-265234).',
        'error'
      );
      return;
    }

    const cleanTrx = trxId.trim().toUpperCase();
    const cleanPhone = senderPhone.replace(/[\s-]/g, '').trim();
    if (cleanTrx.length < 5 || cleanPhone.length < 11) {
      showToast(
        locale === 'bn'
          ? 'সঠিক ১১ ডিজিটের প্রেরক মোবাইল নম্বর এবং ট্রানজেকশন আইডি (TrxID) লিখুন।'
          : 'Please enter a valid 11-digit sender mobile number and Transaction ID (TrxID).',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/enrolments/manual-payment', {
        method: 'POST',
        body: JSON.stringify({
          courseId: course.id,
          method: payMethod,
          senderPhone: cleanPhone,
          transactionId: cleanTrx,
        }),
      });
      await refreshStudentData();
      setCheckoutOpen(false);
      setTrxId('');
      showToast(
        locale === 'bn'
          ? 'পেমেন্ট তথ্য জমা হয়েছে! অ্যাডমিন যাচাইয়ের পর কোর্স আনলক হবে।'
          : 'Payment submitted! Your enrolment will activate once verified by Admin.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Payment submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
      {/* Header banner */}
      <div className="bg-navy-900 text-white py-8 sm:py-12 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6">
          <button
            onClick={() => navigate('courses')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-slate-300 hover:text-gold-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{locale === 'bn' ? 'সকল কোর্সে ফিরে যান' : 'Back to Courses'}</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            <div className="lg:col-span-8 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                {course.id === 'course_target_publician_bundle' ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['DU', 'CU', 'RU', 'JU', 'JnU', 'SUST', 'GST'].map((code) => (
                      <UniversityCrest key={code} codeOrName={code} size="sm" />
                    ))}
                  </div>
                ) : (
                  <UniversityCrest codeOrName={course.university} size="md" />
                )}
                <div className="flex flex-wrap items-center gap-2 text-xs text-gold-400 font-semibold">
                  <span>{course.university}</span>
                  <span aria-hidden="true">·</span>
                  <span>{course.unit}</span>
                  <span aria-hidden="true">·</span>
                  <span>{course.eligibleGroups.map((g) => GROUP_LABELS[g][locale]).join(', ')}</span>
                </div>
              </div>

              <h1 className="text-2xl sm:text-4xl font-bold leading-tight">{title}</h1>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-3xl">{desc}</p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs sm:text-sm text-slate-300">
                {course.durationLabel && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-gold-400 shrink-0" />
                    {course.durationLabel}
                  </span>
                )}
                {course.startDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-gold-400 shrink-0" />
                    {locale === 'bn' ? `শুরু: ${course.startDate}` : `Starts: ${course.startDate}`}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-gold-400 shrink-0" />
                  {course.instructorName || siteSettings.instructorName}
                </span>
              </div>
            </div>

            {/* Pricing & Enrol Card */}
            <div className="lg:col-span-4 bg-white text-slate-900 border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0 shadow-lg">
              {course.posterUrl && (
                <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-navy-900">
                  <img
                    src={course.posterUrl}
                    alt={title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-mono text-2xl sm:text-3xl font-bold text-navy-900 tabular-nums">
                    {formatCurrencyBdt(course.discountedPrice)}
                  </span>
                  {savings > 0 && (
                    <span className="font-mono text-sm text-slate-400 line-through tabular-nums">
                      {formatCurrencyBdt(course.originalPrice)}
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold text-blue-700 uppercase">
                  {course.enrolmentStatus}
                </span>
              </div>

              {savings > 0 && (
                <div className="text-xs font-semibold text-emerald-700 tabular-nums">
                  {locale === 'bn'
                    ? `সাশ্রয় ${formatCurrencyBdt(savings)} (ভর্তি চলছে)`
                    : `You save ${formatCurrencyBdt(savings)} on this batch`}
                </div>
              )}

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                <Users className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  {locale === 'bn'
                    ? 'Study Buddy Offer: বন্ধুদের সাথে ভর্তি হলে স্পেশাল ডিসকাউন্ট!'
                    : 'Study Buddy Offer: Special group discount when enrolling with friends!'}
                </span>
              </div>

              {userProfile && (
                <div
                  className={`p-3 rounded-lg text-xs border ${
                    isEligibleByGroup
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {isEligibleByGroup
                    ? locale === 'bn'
                      ? `আপনার বিভাগ (${GROUP_LABELS[userProfile.hscGroup].bn}) এই ব্যাচের জন্য উপযোগী।`
                      : `Matches your HSC group (${GROUP_LABELS[userProfile.hscGroup].en}).`
                    : locale === 'bn'
                    ? 'এই ব্যাচটি মূলত ভিন্ন বিভাগের জন্য, তবে আপনি চাইলে সিলেবাস দেখতে পারেন।'
                    : 'This batch targets other HSC groups; review official circular rules before enrolling.'}
                </div>
              )}

              {isEnrolledActive ? (
                <button
                  onClick={() => navigate('dashboard')}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{locale === 'bn' ? 'ড্যাশবোর্ড থেকে ক্লাস ও PDF দেখুন' : 'Access Course in Dashboard'}</span>
                </button>
              ) : isEnrolledPending ? (
                <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs font-medium text-center space-y-1.5">
                  <div>
                    {locale === 'bn'
                      ? 'আপনার ম্যানুয়াল পেমেন্ট যাচাইয়ের জন্য অপেক্ষমাণ রয়েছে।'
                      : 'Your manual payment is pending admin verification.'}
                  </div>
                  <div className="text-[11px] text-amber-800">
                    {locale === 'bn'
                      ? 'দ্রুত কনফার্ম করতে সেন্ড মানির স্ক্রিনশট WhatsApp (01861-265234)-এ পাঠান।'
                      : 'Send your Send Money screenshot on WhatsApp (01861-265234) for faster approval.'}
                  </div>
                </div>
              ) : (
                <>
                  {enrolment?.status === 'cancelled' && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs">
                      {locale === 'bn'
                        ? 'পূর্বের পেমেন্ট তথ্য যাচাই করা যায়নি। সঠিক TrxID দিয়ে আবার সাবমিট করুন।'
                        : 'Your previous payment could not be verified. Please submit a valid TrxID below.'}
                    </div>
                  )}
                  <button
                    onClick={() => {
                      if (!user) {
                        openAuthModal('login');
                      } else {
                        openManualCheckout();
                      }
                    }}
                    disabled={course.enrolmentStatus === 'closed'}
                    className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {course.enrolmentStatus === 'closed'
                        ? locale === 'bn'
                          ? 'ভর্তি বন্ধ আছে'
                          : 'Enrolment Closed'
                        : locale === 'bn'
                        ? 'ভর্তি হোন · ম্যানুয়াল পেমেন্ট (bKash / Nagad)'
                        : 'Enrol · Manual Payment (bKash / Nagad)'}
                    </span>
                  </button>
                </>
              )}

              {/* Direct Manual Payment Numbers Card */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <div className="font-bold text-slate-900">
                  {locale === 'bn'
                    ? 'ম্যানুয়াল পেমেন্ট নম্বর (Send Money)'
                    : 'Manual Payment Numbers (Send Money)'}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-2">
                    <span className="font-semibold text-pink-700">bKash</span>
                    <div className="inline-flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{activeBkash}</span>
                      <button
                        type="button"
                        onClick={() => copyNumber('bkash', activeBkash)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                      >
                        {copiedTarget === 'bkash' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedTarget === 'bkash' ? (locale === 'bn' ? 'কপি' : 'Copied') : locale === 'bn' ? 'কপি' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-2">
                    <span className="font-semibold text-orange-700">Nagad</span>
                    <div className="inline-flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{activeNagad}</span>
                      <button
                        type="button"
                        onClick={() => copyNumber('nagad', activeNagad)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                      >
                        {copiedTarget === 'nagad' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedTarget === 'nagad' ? (locale === 'bn' ? 'কপি' : 'Copied') : locale === 'bn' ? 'কপি' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {locale === 'bn'
                    ? '১) বিকাশ বা নগদে নির্ধারিত ফি সেন্ড মানি করে উপরে ক্লিক করে TrxID সাবমিট করুন অথবা ২) স্ক্রিনশট WhatsApp (01861-265234) / মেসেঞ্জারে পাঠান।'
                    : '1) Send Money via bKash or Nagad and submit TrxID above, or 2) send the screenshot via WhatsApp (01861-265234) or Messenger.'}
                </p>
              </div>

              {course.courseNotice && (
                <p className="text-xs text-slate-500 border-t border-slate-100 pt-3 leading-relaxed">
                  {course.courseNotice}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          {/* Curriculum */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-bold text-slate-900">
              {locale === 'bn' ? 'কোর্স কারিকুলাম ও পাঠ্যসূচি' : 'Course Curriculum'}
            </h2>
            <ul className="divide-y divide-slate-100">
              {(course.curriculum || []).map((item, idx) => (
                <li key={idx} className="flex items-start gap-3.5 text-sm text-slate-700 py-3 first:pt-1 last:pb-0">
                  <span className="font-mono text-xs font-bold text-blue-700 mt-0.5 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Schedule, Exams & Mentorship */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">
                {locale === 'bn' ? 'ক্লাস সময়সূচি' : 'Class Schedule'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">{course.classSchedule || 'Published inside dashboard'}</p>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">
                {locale === 'bn' ? 'পরীক্ষা ও মডেল টেস্ট' : 'Examinations & Quizzes'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">{course.examSummary || 'Weekly & full model tests'}</p>
            </div>
            <div className="md:col-span-2 space-y-1.5 pt-4 border-t border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {locale === 'bn' ? 'মেন্টরশিপ ও গাইডলাইন' : 'Mentorship Support'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">{course.mentorshipInfo || 'Direct mentorship support'}</p>
            </div>
          </div>

          {/* Course PDFs & Exams Preview */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
            <h2 className="text-xl font-bold text-slate-900">
              {locale === 'bn' ? 'রিসোর্স ও ব্যাচ পরীক্ষা' : 'Included PDFs & Exams'}
            </h2>
            <div className="space-y-2.5">
              {courseMaterials.map((mat) => (
                <div key={mat.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="flex items-center gap-2.5 text-sm font-medium text-slate-800 min-w-0">
                    <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                    <span className="break-words">{locale === 'bn' ? mat.titleBn : mat.titleEn}</span>
                  </div>
                  {mat.isFree || isEnrolledActive ? (
                    <button
                      onClick={() => navigate(isEnrolledActive ? 'dashboard' : 'materials')}
                      className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer shrink-0"
                    >
                      {locale === 'bn' ? 'অ্যাক্সেস করুন' : 'Open'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 shrink-0">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      {locale === 'bn' ? 'ভর্তির পর আনলক' : 'Enrol to unlock'}
                    </span>
                  )}
                </div>
              ))}
              {courseExams.map((ex) => (
                <div key={ex.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-sm font-medium text-slate-800 min-w-0 break-words">
                    {locale === 'bn' ? ex.titleBn : ex.titleEn} ({ex.examDate})
                  </div>
                  <span className="font-mono text-xs text-slate-500 uppercase shrink-0">{ex.status}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive FAQs Accordion */}
          {course.faqs && course.faqs.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-blue-700" />
                <span>{locale === 'bn' ? 'সচরাচর জিজ্ঞাসিত প্রশ্ন' : 'Frequently Asked Questions'}</span>
              </h2>
              <div className="divide-y divide-slate-100">
                {course.faqs.map((f, i) => {
                  const isOpen = openFaqIdx === i;
                  return (
                    <div key={i} className="py-3 first:pt-1 last:pb-1">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isOpen ? null : i)}
                        aria-expanded={isOpen}
                        className="w-full flex items-center justify-between gap-3 text-left text-sm font-bold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        <span>{f.question}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                            isOpen ? 'rotate-180 text-blue-700' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="text-sm text-slate-600 mt-2 leading-relaxed">{f.answer}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Manual Payment Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {locale === 'bn' ? 'ম্যানুয়াল পেমেন্ট ও ভর্তি ফর্ম' : 'Manual Payment & Enrolment'}
                </h2>
                <p className="text-xs text-slate-500">
                  {locale === 'bn'
                    ? 'বিকাশ বা নগদ সেন্ড মানি করে TrxID সাবমিট করুন'
                    : 'Send Money via bKash or Nagad and submit your TrxID'}
                </p>
              </div>
              <button
                onClick={() => setCheckoutOpen(false)}
                className="px-2.5 py-1.5 text-xs sm:text-sm text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
              >
                {locale === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-800 min-w-0 break-words">{title}</div>
              <div className="font-mono text-lg font-bold text-navy-900 tabular-nums shrink-0">
                {formatCurrencyBdt(course.discountedPrice)}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPayMethod('bkash_manual');
                  setCopiedTarget(null);
                }}
                className={`py-2.5 px-3 min-h-[42px] text-xs sm:text-sm font-semibold rounded-lg border cursor-pointer transition-colors ${
                  payMethod === 'bkash_manual'
                    ? 'bg-pink-50 border-pink-600 text-pink-800'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                bKash (Send Money)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayMethod('nagad_manual');
                  setCopiedTarget(null);
                }}
                className={`py-2.5 px-3 min-h-[42px] text-xs sm:text-sm font-semibold rounded-lg border cursor-pointer transition-colors ${
                  payMethod === 'nagad_manual'
                    ? 'bg-orange-50 border-orange-600 text-orange-800'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                Nagad (Send Money)
              </button>
            </div>

            <form onSubmit={handleManualCheckout} className="space-y-4">
              <div className="p-4 bg-navy-900 text-white rounded-xl space-y-3 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-300">
                    {payMethod === 'bkash_manual'
                      ? locale === 'bn'
                        ? '১) বিকাশ সেন্ড মানি নম্বর:'
                        : '1) bKash Send Money Number:'
                      : locale === 'bn'
                      ? '১) নগদ সেন্ড মানি নম্বর:'
                      : '1) Nagad Send Money Number:'}
                  </span>
                  <div className="inline-flex items-center gap-2">
                    <span className="font-mono font-bold text-gold-400 text-sm sm:text-base">{merchantNumber}</span>
                    <button
                      type="button"
                      onClick={() => copyNumber(payMethod === 'bkash_manual' ? 'bkash' : 'nagad', merchantNumber)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white rounded cursor-pointer"
                    >
                      {copiedTarget === (payMethod === 'bkash_manual' ? 'bkash' : 'nagad') ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>
                        {copiedTarget === (payMethod === 'bkash_manual' ? 'bkash' : 'nagad')
                          ? locale === 'bn'
                            ? 'কপি হয়েছে'
                            : 'Copied'
                          : locale === 'bn'
                          ? 'কপি'
                          : 'Copy'}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px] text-slate-300">
                  <div>
                    bKash (Send Money): <span className="font-mono font-semibold text-white">{activeBkash}</span>
                  </div>
                  <div>
                    Nagad (Send Money): <span className="font-mono font-semibold text-white">{activeNagad}</span>
                  </div>
                </div>

                <p className="text-slate-300 leading-relaxed text-xs">
                  {locale === 'bn'
                    ? siteSettings.paymentInstructionsBn
                    : siteSettings.paymentInstructionsEn}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={`https://wa.me/${activeWhatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {locale === 'bn'
                        ? 'WhatsApp-এ স্ক্রিনশট পাঠান (01861-265234)'
                        : 'Send Screenshot on WhatsApp'}
                    </span>
                  </a>
                  <a
                    href={safeExternalUrl(siteSettings.facebookUrl || DEFAULT_FACEBOOK_URL)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {locale === 'bn' ? "Mamun's EduCare মেসেঞ্জার" : "Mamun's EduCare Messenger"}
                    </span>
                  </a>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'bn' ? '২) যে নম্বর থেকে টাকা পাঠিয়েছেন (Sender Mobile)' : '2) Sender Mobile Number'}
                </label>
                <input
                  type="tel"
                  required
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'bn' ? '৩) ট্রানজেকশন আইডি (TrxID)' : '3) Transaction ID (TrxID)'}
                </label>
                <input
                  type="text"
                  required
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="e.g. BKA9X21K8M"
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
              >
                {submitting
                  ? locale === 'bn'
                    ? 'সাবমিট হচ্ছে...'
                    : 'Submitting...'
                  : locale === 'bn'
                  ? 'পেমেন্ট তথ্য সাবমিট করুন'
                  : 'Submit Manual Payment'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
