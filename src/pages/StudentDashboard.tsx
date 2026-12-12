import { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Bot,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  GraduationCap,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiFetch } from '../lib/api';
import { CourseCard } from '../components/CourseCard';
import { CountdownStrip } from '../components/CountdownStrip';
import { formatCurrencyBdt, GROUP_LABELS, safeExternalUrl } from '../lib/i18n';
import type { HscGroup } from '../types/platform';

type StudentTab = 'overview' | 'exams' | 'notifications' | 'payments' | 'profile';

export function StudentDashboard() {
  const {
    locale,
    user,
    userProfile,
    adminRole,
    openAuthModal,
    logout,
    saveUserProfile,
    refreshStudentData,
    courses,
    enrolments,
    payments,
    examinations,
    studyMaterials,
    notifications,
    youtubeVideos,
    navigate,
    showToast,
  } = usePlatform();

  const [tab, setTab] = useState<StudentTab>('overview');
  const [fullName, setFullName] = useState(userProfile?.fullName || user?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [hscGroup, setHscGroup] = useState<HscGroup>(userProfile?.hscGroup || 'humanities');
  const [hscYear, setHscYear] = useState(userProfile?.hscYear || '2026');
  const [sscYear, setSscYear] = useState(userProfile?.sscYear || '2024');
  const [sscGpa, setSscGpa] = useState(userProfile?.sscGpa ? String(userProfile.sscGpa) : '');
  const [hscGpa, setHscGpa] = useState(userProfile?.hscGpa ? String(userProfile.hscGpa) : '');
  const [educationBoard, setEducationBoard] = useState(userProfile?.educationBoard || '');
  const [targetsText, setTargetsText] = useState((userProfile?.targetUniversities || ['DU', 'CU', 'RU']).join(', '));
  const [unitsText, setUnitsText] = useState((userProfile?.preferredUnits || ['B Unit', 'D Unit']).join(', '));
  const [interests, setInterests] = useState(userProfile?.academicInterests || '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.fullName || user?.displayName || '');
      setPhone(userProfile.phone || '');
      setHscGroup(userProfile.hscGroup || 'humanities');
      setHscYear(userProfile.hscYear || '2026');
      setSscYear(userProfile.sscYear || '2024');
      setSscGpa(userProfile.sscGpa ? String(userProfile.sscGpa) : '');
      setHscGpa(userProfile.hscGpa ? String(userProfile.hscGpa) : '');
      setEducationBoard(userProfile.educationBoard || '');
      setTargetsText((userProfile.targetUniversities || ['DU', 'CU', 'RU']).join(', '));
      setUnitsText((userProfile.preferredUnits || ['B Unit', 'D Unit']).join(', '));
      setInterests(userProfile.academicInterests || '');
    } else if (user) {
      setFullName((prev) => prev || user.displayName || '');
    }
  }, [userProfile, user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <GraduationCap className="w-12 h-12 text-blue-700 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900">
          {locale === 'bn' ? 'স্টুডেন্ট ড্যাশবোর্ডে প্রবেশ করতে লগইন করুন' : 'Sign In to Access Your Student Portal'}
        </h1>
        <p className="text-sm text-slate-600">
          {locale === 'bn'
            ? 'আপনার ভর্তি হওয়া কোর্স, মডেল টেস্ট লিংক, PDF রিসোর্স ও পেমেন্ট তথ্য দেখতে আপনার অ্যাকাউন্ট দিয়ে লগইন করুন।'
            : 'Sign in with your email and password to track enrolled courses, exam links, study PDFs, and personalized recommendations.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => openAuthModal('login')}
            className="px-6 py-3 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
          >
            {locale === 'bn' ? 'লগইন করুন' : 'Sign In'}
          </button>
          <button
            onClick={() => openAuthModal('register')}
            className="px-6 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-xl cursor-pointer"
          >
            {locale === 'bn' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'Create Account'}
          </button>
        </div>
      </div>
    );
  }

  const activeEnrolments = enrolments.filter((e) => e.status === 'active');
  const activeCourseIds = new Set(activeEnrolments.map((e) => e.courseId));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const recommendedCourses = courses
    .filter((c) => c.isVisible && !activeCourseIds.has(c.id))
    .filter((c) => (userProfile ? c.eligibleGroups.includes(userProfile.hscGroup) : true))
    .slice(0, 3);

  const recommendedVideos = youtubeVideos
    .filter((v) => !v.isHidden)
    .filter((v) => !userProfile || v.targetGroup === 'all' || v.targetGroup === userProfile.hscGroup)
    .slice(0, 3);

  const myExams = examinations.filter(
    (ex) => ex.isVisible && (ex.isFree || activeCourseIds.has(ex.courseId))
  );

  const myMaterials = studyMaterials.filter(
    (m) => m.isVisible && (m.isFree || activeCourseIds.has(m.courseId))
  );

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !hscYear.trim()) return;
    setSavingProfile(true);
    try {
      await saveUserProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        hscGroup,
        hscYear: hscYear.trim(),
        sscYear: sscYear.trim(),
        sscGpa: sscGpa ? parseFloat(sscGpa) : undefined,
        hscGpa: hscGpa ? parseFloat(hscGpa) : undefined,
        educationBoard: educationBoard.trim(),
        targetUniversities: targetsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        preferredUnits: unitsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        academicInterests: interests.trim(),
      });
      setTab('overview');
    } finally {
      setSavingProfile(false);
    }
  };

  const updateProgress = async (enrolmentId: string, progressPercent: number) => {
    try {
      await apiFetch(`/api/student/enrolments/${encodeURIComponent(enrolmentId)}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({ progressPercent }),
      });
      await refreshStudentData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update progress.', 'error');
    }
  };

  const markNotificationRead = async (notifId: string) => {
    try {
      await apiFetch(`/api/student/notifications/${encodeURIComponent(notifId)}/read`, {
        method: 'PATCH',
      });
      await refreshStudentData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update notification.', 'error');
    }
  };

  const openGatedPdf = async (materialId: string, isFree: boolean, publicUrl?: string) => {
    const safePublic = safeExternalUrl(publicUrl);
    if (isFree && safePublic) {
      window.open(safePublic, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const data = await apiFetch<{ downloadUrl?: string }>(`/api/materials/${encodeURIComponent(materialId)}/secret`);
      const safeSecret = safeExternalUrl(data.downloadUrl);
      if (safeSecret) {
        window.open(safeSecret, '_blank', 'noopener,noreferrer');
      } else {
        showToast('Download URL not yet attached.', 'error');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open course resource.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* Top Student Header */}
      <div className="bg-navy-900 text-white rounded-2xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="text-xs text-gold-400 font-semibold">
            {userProfile
              ? `${GROUP_LABELS[userProfile.hscGroup][locale]} · HSC ${userProfile.hscYear}`
              : locale === 'bn'
              ? 'প্রোফাইল সম্পূর্ণ করুন'
              : 'Complete Academic Profile'}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold break-words">{userProfile?.fullName || user.displayName || user.email}</h1>
          <p className="text-xs text-slate-300 break-all sm:break-words">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
          {user.emailVerified && adminRole && (
            <button
              onClick={() => navigate('admin')}
              className="px-4 py-2 min-h-[40px] bg-gold-400 hover:bg-gold-500 text-navy-950 text-xs font-bold rounded-lg cursor-pointer"
            >
              {locale === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Console'}
            </button>
          )}
          <button
            onClick={() => window.dispatchEvent(new CustomEvent('open-ai-assistant'))}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Bot className="w-4 h-4 shrink-0" />
            <span>{locale === 'bn' ? 'এআই সহায়ক' : 'AI Guide'}</span>
          </button>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-navy-800 hover:bg-navy-700 text-slate-200 text-xs font-medium rounded-lg border border-navy-700 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{locale === 'bn' ? 'লগআউট' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* Onboarding prompt if profile missing */}
      {!userProfile && tab !== 'profile' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-amber-950">
              {locale === 'bn'
                ? 'আপনার HSC বিভাগ ও তথ্য যুক্ত করে ব্যক্তিগতকৃত সাজেশন চালু করুন'
                : 'Set your HSC group and passing year to unlock personalized course & exam recommendations'}
            </h2>
            <p className="text-xs text-amber-800 mt-0.5">
              {locale === 'bn' ? 'এটি মাত্র ১ মিনিট সময় নেবে।' : 'Takes less than 1 minute.'}
            </p>
          </div>
          <button
            onClick={() => setTab('profile')}
            className="px-4 py-2 min-h-[40px] bg-navy-900 text-white text-xs font-semibold rounded-lg shrink-0 self-start sm:self-auto cursor-pointer"
          >
            {locale === 'bn' ? 'প্রোফাইল সেটআপ করুন' : 'Complete Profile'}
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-200 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        {[
          { key: 'overview', label: locale === 'bn' ? 'আমার কোর্স ও ড্যাশবোর্ড' : 'Overview & Courses', icon: BookOpen },
          { key: 'exams', label: locale === 'bn' ? 'পরীক্ষা ও PDF' : 'Exams & PDFs', icon: FileText },
          {
            key: 'notifications',
            label: `${locale === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
            icon: Bell,
          },
          { key: 'payments', label: locale === 'bn' ? 'পেমেন্ট হিস্ট্রি' : 'Payment History', icon: CreditCard },
          { key: 'profile', label: locale === 'bn' ? 'একাডেমিক প্রোফাইল' : 'Academic Profile', icon: UserIcon },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key as StudentTab)}
            className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.key
                ? 'bg-navy-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <item.icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="space-y-8 sm:space-y-10">
          {/* Student Overview Metrics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                label: locale === 'bn' ? 'সক্রিয় ব্যাচ' : 'Active Batches',
                value: String(activeEnrolments.length),
              },
              {
                label: locale === 'bn' ? 'গড় প্রস্তুতি অগ্রগতি' : 'Avg. Progress',
                value: `${
                  activeEnrolments.length > 0
                    ? Math.round(
                        activeEnrolments.reduce((acc, e) => acc + (e.progressPercent || 0), 0) / activeEnrolments.length
                      )
                    : 0
                }%`,
              },
              {
                label: locale === 'bn' ? 'পরীক্ষা ও PDF রিসোর্স' : 'Exams & PDFs',
                value: String(myExams.length + myMaterials.length),
              },
              {
                label: locale === 'bn' ? 'অপঠিত নোটিশ' : 'Unread Alerts',
                value: String(unreadCount),
              },
            ].map((stat) => (
              <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 min-w-0">
                <div className="text-xs font-medium text-slate-500">{stat.label}</div>
                <div className="font-mono text-xl sm:text-2xl font-bold text-navy-900 tabular-nums mt-1">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {/* Enrolled Courses */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {locale === 'bn' ? 'আমার এনরোল করা কোর্স' : 'My Enrolled Courses'}
              </h2>
              <button
                onClick={() => navigate('courses')}
                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer shrink-0"
              >
                {locale === 'bn' ? 'নতুন কোর্স দেখুন' : 'Browse More Courses'}
              </button>
            </div>

            {enrolments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  {locale === 'bn'
                    ? 'আপনি এখনো কোনো কোর্সে এনরোল করেননি।'
                    : 'You have not enrolled in any admission batch yet.'}
                </p>
                <button
                  onClick={() => navigate('courses')}
                  className="px-4 py-2 min-h-[40px] bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {locale === 'bn' ? 'কোর্স এক্সপ্লোর করুন' : 'Explore Batches'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {enrolments.map((enr) => {
                  const matchedCourse = courses.find((c) => c.id === enr.courseId);
                  return (
                    <div key={enr.id} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-blue-700">
                            {matchedCourse?.university || 'Course'}
                          </div>
                          <h3 className="text-base font-bold text-slate-900 mt-0.5 break-words">
                            {locale === 'bn' ? matchedCourse?.titleBn || enr.courseTitle : matchedCourse?.titleEn || enr.courseTitle}
                          </h3>
                        </div>
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-md shrink-0 ${
                            enr.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {enr.status}
                        </span>
                      </div>

                      {enr.status === 'active' ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs text-slate-600">
                            <span>{locale === 'bn' ? 'প্রস্তুতির অগ্রগতি' : 'Course Progress'}</span>
                            <span className="font-mono font-semibold tabular-nums">{enr.progressPercent}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={enr.progressPercent}
                            onChange={(e) => updateProgress(enr.id, Number(e.target.value))}
                            className="w-full accent-blue-600 cursor-pointer"
                          />
                          <div className="flex items-center justify-between pt-1">
                            <button
                              onClick={() => setTab('exams')}
                              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                            >
                              {locale === 'bn' ? 'পরীক্ষা ও PDF দেখুন' : 'Open Exams & PDFs'}
                            </button>
                            {matchedCourse && (
                              <button
                                onClick={() => navigate('course-detail', { courseSlug: matchedCourse.slug })}
                                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                              >
                                {locale === 'bn' ? 'কোর্স বিবরণ' : 'Syllabus'}
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-600">
                          {locale === 'bn'
                            ? 'আপনার পেমেন্ট অ্যাডমিন যাচাইয়ের অপেক্ষায় রয়েছে। যাচাই সম্পন্ন হলে রিসোর্স আনলক হবে।'
                            : 'Awaiting payment verification by Admin. Resources unlock once approved.'}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Countdowns */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">
              {locale === 'bn' ? 'আপনার আসন্ন কাউন্টডাউন' : 'Your Admission Countdowns'}
            </h2>
            <CountdownStrip limit={3} />
          </section>

          {/* Personalized Course Recommendations */}
          {recommendedCourses.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {locale === 'bn' ? 'আপনার জন্য প্রস্তাবিত ব্যাচ' : 'Recommended for Your HSC Group'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recommendedCourses.map((c) => (
                  <CourseCard key={c.id} course={c} />
                ))}
              </div>
            </section>
          )}

          {/* Recommended Videos */}
          {recommendedVideos.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                  {locale === 'bn' ? 'প্রস্তাবিত ইউটিউব ক্লাস' : 'Recommended YouTube Lectures'}
                </h2>
                <button onClick={() => navigate('videos')} className="text-xs font-semibold text-blue-700 cursor-pointer shrink-0">
                  {locale === 'bn' ? 'সব ভিডিও' : 'All Videos'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {recommendedVideos.map((v) => (
                  <div
                    key={v.id}
                    onClick={() => navigate('videos')}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 cursor-pointer hover:border-blue-400"
                  >
                    <div className="text-xs text-slate-500">{v.universityTag || 'Lecture'} · {v.publishedAt}</div>
                    <h3 className="text-sm font-bold text-slate-900 line-clamp-2">{v.title}</h3>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {locale === 'bn' ? 'আপনার পরীক্ষার সময়সূচি ও লিংক' : 'Your Exam Schedule & Links'}
            </h2>
            {myExams.map((ex) => (
              <div key={ex.id} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-blue-700">{ex.universityUnit}</span>
                  <span>{ex.examDate} · {ex.startTime}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {locale === 'bn' ? ex.titleBn : ex.titleEn}
                </h3>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
                  {safeExternalUrl(ex.externalLink) && (
                    <a
                      href={safeExternalUrl(ex.externalLink)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-blue-600 text-white text-xs font-semibold rounded-lg"
                    >
                      <span>{locale === 'bn' ? 'পরীক্ষার লিংক খুলুন' : 'Launch Exam'}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  )}
                  {safeExternalUrl(ex.resultLink) && (
                    <a
                      href={safeExternalUrl(ex.resultLink)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      {locale === 'bn' ? 'ফলাফল' : 'Results'}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {locale === 'bn' ? 'আনলক করা PDF ও নোটস' : 'Available Study PDFs'}
            </h2>
            {myMaterials.map((mat) => (
              <div key={mat.id} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">{mat.universityTag || 'Study Sheet'}</div>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5 break-words">
                    {locale === 'bn' ? mat.titleBn : mat.titleEn}
                  </h3>
                </div>
                <button
                  onClick={() => openGatedPdf(mat.id, mat.isFree, mat.publicUrl)}
                  className="px-3.5 py-2 min-h-[38px] bg-navy-900 text-white text-xs font-semibold rounded-lg shrink-0 cursor-pointer"
                >
                  {locale === 'bn' ? 'ডাউনলোড' : 'Open PDF'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            {locale === 'bn' ? 'ইন-প্ল্যাটফর্ম নোটিফিকেশন' : 'In-Platform Notifications'}
          </h2>
          {notifications.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              {locale === 'bn' ? 'কোনো নতুন নোটিফিকেশন নেই।' : 'No notifications yet.'}
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`bg-white border rounded-xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  n.isRead ? 'border-slate-200' : 'border-blue-400 bg-blue-50/40'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-semibold text-blue-700 uppercase">{n.type}</div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {locale === 'bn' ? n.titleBn : n.titleEn}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 break-words">
                    {locale === 'bn' ? n.messageBn : n.messageEn}
                  </p>
                </div>
                {!n.isRead && n.userId === user.uid && (
                  <button
                    onClick={() => markNotificationRead(n.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline shrink-0 self-start cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{locale === 'bn' ? 'পঠিত' : 'Mark Read'}</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">
              {locale === 'bn' ? 'পেমেন্ট হিস্ট্রি' : 'Payment History'}
            </h2>
          </div>
          {payments.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {locale === 'bn' ? 'কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।' : 'No payment records yet.'}
            </div>
          ) : (
            <>
              {/* Mobile card list */}
              <div className="sm:hidden divide-y divide-slate-100">
                {payments.map((p) => (
                  <div key={p.id} className="p-4 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm text-slate-900 min-w-0 break-words">{p.courseTitle}</div>
                      <span
                        className={`font-bold uppercase shrink-0 ${
                          p.status === 'verified'
                            ? 'text-emerald-700'
                            : p.status === 'pending'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                      <span>
                        {p.method === 'bkash_manual'
                          ? 'bKash (Send Money)'
                          : p.method === 'nagad_manual'
                          ? 'Nagad (Send Money)'
                          : p.method}{' '}
                        · <span className="font-mono">{p.transactionId}</span>
                      </span>
                      <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                        {formatCurrencyBdt(p.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tablet & Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Course</th>
                      <th className="py-3 px-4">Method</th>
                      <th className="py-3 px-4">TrxID</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-medium text-slate-900">{p.courseTitle}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {p.method === 'bkash_manual'
                            ? 'bKash (Send Money)'
                            : p.method === 'nagad_manual'
                            ? 'Nagad (Send Money)'
                            : p.method}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">{p.transactionId}</td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                          {formatCurrencyBdt(p.amount)}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold uppercase">
                          <span
                            className={
                              p.status === 'verified'
                                ? 'text-emerald-700'
                                : p.status === 'pending'
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }
                          >
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleProfileSave} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 max-w-3xl space-y-5">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            {locale === 'bn' ? 'একাডেমিক প্রোফাইল তথ্য' : 'Academic Profile'}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'bn' ? 'মোবাইল নম্বর' : 'Phone Number'}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'bn' ? 'HSC বিভাগ *' : 'HSC Group *'}
              </label>
              <select
                value={hscGroup === 'humanities' ? 'humanities' : 'humanities'}
                onChange={() => setHscGroup('humanities')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-blue-600"
              >
                <option value="humanities">{GROUP_LABELS.humanities[locale]}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'bn' ? 'HSC পাসের সাল *' : 'HSC Passing Year *'}
              </label>
              <input
                type="text"
                required
                value={hscYear}
                onChange={(e) => setHscYear(e.target.value)}
                placeholder="2026"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">SSC Year</label>
              <input
                type="text"
                value={sscYear}
                onChange={(e) => setSscYear(e.target.value)}
                placeholder="2024"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Education Board</label>
              <input
                type="text"
                value={educationBoard}
                onChange={(e) => setEducationBoard(e.target.value)}
                placeholder="Dhaka / Chattogram / Rajshahi..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">SSC GPA</label>
              <input
                type="number"
                step="0.01"
                min="1"
                max="5"
                value={sscGpa}
                onChange={(e) => setSscGpa(e.target.value)}
                placeholder="4.75"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">HSC GPA</label>
              <input
                type="number"
                step="0.01"
                min="1"
                max="5"
                value={hscGpa}
                onChange={(e) => setHscGpa(e.target.value)}
                placeholder="4.50"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'bn' ? 'টার্গেট বিশ্ববিদ্যালয় (কমা দিয়ে)' : 'Target Universities (comma-separated)'}
              </label>
              <input
                type="text"
                value={targetsText}
                onChange={(e) => setTargetsText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'bn' ? 'পছন্দের ইউনিট (কমা দিয়ে)' : 'Preferred Units'}
              </label>
              <input
                type="text"
                value={unitsText}
                onChange={(e) => setUnitsText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {locale === 'bn' ? 'একাডেমিক লক্ষ্য / আগ্রহ' : 'Academic Interests'}
            </label>
            <textarea
              rows={2}
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              placeholder="e.g., Law, Economics, English, Group-change prep"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
          >
            {savingProfile ? 'Saving...' : locale === 'bn' ? 'প্রোফাইল সংরক্ষণ করুন' : 'Save Academic Profile'}
          </button>
        </form>
      )}
    </div>
  );
}
