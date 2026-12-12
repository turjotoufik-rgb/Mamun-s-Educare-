import { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Bot,
  CalendarClock,
  Check,
  ClipboardList,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  LayoutDashboard,
  RefreshCw,
  Settings,
  Shield,
  Trash2,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiFetch } from '../lib/api';
import { formatCurrencyBdt, GROUP_LABELS } from '../lib/i18n';
import type {
  AdminRole,
  ContactMessage,
  Course,
  Enrolment,
  HscGroup,
  Payment,
  UserProfile,
} from '../types/platform';

type AdminTab =
  | 'overview'
  | 'courses'
  | 'payments'
  | 'students'
  | 'exams'
  | 'admission'
  | 'youtube'
  | 'notices'
  | 'materials'
  | 'ai_roles';

export function AdminDashboard() {
  const {
    user,
    adminRole,
    adminVerifiedServerSide,
    openAuthModal,
    logout,
    refreshCatalog,
    courses,
    categories,
    examinations,
    universities,
    admissionEvents,
    youtubeVideos,
    notices,
    aiKnowledgeDocs,
    siteSettings,
    seedStarterCatalog,
    seeding,
    navigate,
    showToast,
  } = usePlatform();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [adminEnrolments, setAdminEnrolments] = useState<Enrolment[]>([]);
  const [adminPayments, setAdminPayments] = useState<Payment[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentGroupFilter, setStudentGroupFilter] = useState<'all' | HscGroup>('all');
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [adminRoles, setAdminRoles] = useState<Array<AdminRole & { inviteCode?: string }>>([]);
  const [whitelistLoading, setWhitelistLoading] = useState(false);
  const [whitelistSaving, setWhitelistSaving] = useState(false);
  const [revokingEmail, setRevokingEmail] = useState<string | null>(null);
  const [whitelistError, setWhitelistError] = useState<string | null>(null);
  const [latestInviteNotice, setLatestInviteNotice] = useState<{ email: string; code: string } | null>(null);

  // Course form state
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [courseForm, setCourseForm] = useState({
    titleEn: '',
    titleBn: '',
    university: '',
    unit: '',
    categoryId: categories[0]?.id || 'cat_cu',
    originalPrice: '3000',
    discountedPrice: '1490',
    durationLabel: '4 Months',
    classSchedule: '',
    posterUrl: '',
    descriptionEn: '',
    descriptionBn: '',
    enrolmentStatus: 'open' as Course['enrolmentStatus'],
    eligibleGroups: ['humanities'] as HscGroup[],
    isFeatured: true,
    isVisible: true,
  });

  // Exam form state
  const [examForm, setExamForm] = useState({
    titleEn: '',
    titleBn: '',
    courseId: courses[0]?.id || 'course_cu_b_unit',
    universityUnit: '',
    targetGroup: 'all' as 'all' | HscGroup,
    examDate: '2026-12-15',
    startTime: '9:00 PM (Asia/Dhaka)',
    durationMinutes: '45',
    externalLink: '',
    resultLink: '',
    status: 'upcoming' as 'upcoming' | 'ongoing' | 'completed',
    isFree: false,
  });

  // Countdown Event form
  const [eventForm, setEventForm] = useState({
    universityNameEn: '',
    universityNameBn: '',
    unitName: '',
    eventType: 'exam' as 'exam' | 'application_deadline' | 'admit_card' | 'result',
    eventIsoDhaka: '2027-01-15T10:00:00+06:00',
    targetGroup: 'all' as 'all' | HscGroup,
    officialSourceUrl: '',
  });

  // Admission Unit form
  const [unitForm, setUnitForm] = useState({
    universityId: universities[0]?.id || 'uni_du',
    universityName: universities[0]?.nameEn || 'University of Dhaka (DU)',
    academicSession: '2026-2027',
    unitNameEn: '',
    unitNameBn: '',
    minSscGpa: '3.0',
    minHscGpa: '3.0',
    minTotalGpa: '7.5',
    examFormat: '',
    marksDistribution: '',
    circularUrl: 'https://admission.eis.du.ac.bd',
    lastVerifiedDate: new Date().toISOString().slice(0, 10),
  });

  // Notice form
  const [noticeForm, setNoticeForm] = useState({
    titleEn: '',
    titleBn: '',
    bodyEn: '',
    bodyBn: '',
    category: 'admission' as 'admission' | 'course' | 'exam' | 'general',
    targetGroup: 'all' as 'all' | HscGroup,
    attachmentUrl: '',
    isFeatured: true,
  });

  // Manual Video form
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoTitleInput, setVideoTitleInput] = useState('');
  const [videoUniTag, setVideoUniTag] = useState('CU · RU');
  const [videoGroup, setVideoGroup] = useState<'all' | HscGroup>('all');

  // Study Material form
  const [matForm, setMatForm] = useState({
    titleEn: '',
    titleBn: '',
    courseId: courses[0]?.id || 'course_cu_b_unit',
    materialType: 'pdf' as 'pdf' | 'notes' | 'guideline',
    targetGroup: 'all' as 'all' | HscGroup,
    universityTag: 'CU',
    downloadUrl: '',
    isFree: false,
  });

  // Site Settings form
  const [settingsForm, setSettingsForm] = useState({
    supportPhone: siteSettings.supportPhone || '',
    whatsappNumber: siteSettings.whatsappNumber || '',
    contactEmail: siteSettings.contactEmail || '',
    facebookUrl: siteSettings.facebookUrl || '',
    bkashNumber: siteSettings.bkashNumber || '',
    nagadNumber: siteSettings.nagadNumber || '',
    paymentInstructionsEn: siteSettings.paymentInstructionsEn || '',
    paymentInstructionsBn: siteSettings.paymentInstructionsBn || '',
    heroHeadlineEn: siteSettings.heroHeadlineEn || '',
    heroHeadlineBn: siteSettings.heroHeadlineBn || '',
    instructorName: siteSettings.instructorName || 'Mamun Sir',
    instructorBioEn: siteSettings.instructorBioEn || '',
    instructorBioBn: siteSettings.instructorBioBn || '',
    instructorPhotoUrl: siteSettings.instructorPhotoUrl || '',
    aiSystemGuidance: siteSettings.aiSystemGuidance || '',
    aiDailyLimitPerUser: String(siteSettings.aiDailyLimitPerUser || 25),
  });

  useEffect(() => {
    setSettingsForm({
      supportPhone: siteSettings.supportPhone || '',
      whatsappNumber: siteSettings.whatsappNumber || '',
      contactEmail: siteSettings.contactEmail || '',
      facebookUrl: siteSettings.facebookUrl || '',
      bkashNumber: siteSettings.bkashNumber || '',
      nagadNumber: siteSettings.nagadNumber || '',
      paymentInstructionsEn: siteSettings.paymentInstructionsEn || '',
      paymentInstructionsBn: siteSettings.paymentInstructionsBn || '',
      heroHeadlineEn: siteSettings.heroHeadlineEn || '',
      heroHeadlineBn: siteSettings.heroHeadlineBn || '',
      instructorName: siteSettings.instructorName || 'Mamun Sir',
      instructorBioEn: siteSettings.instructorBioEn || '',
      instructorBioBn: siteSettings.instructorBioBn || '',
      instructorPhotoUrl: siteSettings.instructorPhotoUrl || '',
      aiSystemGuidance: siteSettings.aiSystemGuidance || '',
      aiDailyLimitPerUser: String(siteSettings.aiDailyLimitPerUser || 25),
    });
  }, [siteSettings]);

  // AI Knowledge Doc form
  const [aiDocForm, setAiDocForm] = useState({
    title: '',
    category: 'admission' as 'admission' | 'course' | 'faq' | 'website_guide',
    sourceUrl: '',
    content: '',
  });

  // Super Admin Gmail role grant form
  const [roleForm, setRoleForm] = useState({
    email: '',
    fullName: '',
    role: 'content_admin' as 'content_admin' | 'super_admin',
  });

  const loadAdminDashboardData = async () => {
    if (!user || !adminRole) return;
    try {
      const data = await apiFetch<{
        students: UserProfile[];
        enrolments: Enrolment[];
        payments: Payment[];
        contactMessages: ContactMessage[];
        admins: Array<AdminRole & { inviteCode?: string }>;
      }>('/api/admin/dashboard-data');
      setStudents(Array.isArray(data.students) ? data.students : []);
      setAdminEnrolments(Array.isArray(data.enrolments) ? data.enrolments : []);
      setAdminPayments(Array.isArray(data.payments) ? data.payments : []);
      setContactMessages(Array.isArray(data.contactMessages) ? data.contactMessages : []);
      if (Array.isArray(data.admins)) {
        setAdminRoles(data.admins.filter((a) => a.email !== 'turjotoufik@gmail.com'));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin records.', 'error');
    }
  };

  const refreshServerWhitelist = async () => {
    if (adminRole !== 'super_admin') return;
    setWhitelistLoading(true);
    try {
      const data = await apiFetch<{
        whitelist?: Array<{
          email: string;
          role: 'super_admin' | 'content_admin';
          fullName?: string;
          addedByEmail?: string;
          inviteCode?: string;
          isDefaultOwner?: boolean;
        }>;
      }>('/api/admin/whitelist');
      if (Array.isArray(data.whitelist)) {
        const nonOwners = data.whitelist
          .filter((item) => !item.isDefaultOwner && item.email !== 'turjotoufik@gmail.com')
          .map((item) => ({
            email: item.email,
            role: item.role,
            fullName: item.fullName || '',
            addedByEmail: item.addedByEmail,
            inviteCode: item.inviteCode,
          }));
        setAdminRoles(nonOwners);
      }
    } catch {
      // Ignore transient whitelist refresh error
    } finally {
      setWhitelistLoading(false);
    }
  };

  useEffect(() => {
    if (!user || !adminRole) return;
    loadAdminDashboardData();
    if (adminRole === 'super_admin') {
      refreshServerWhitelist();
    }
  }, [user, adminRole]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <Shield className="w-12 h-12 text-blue-700 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900">Restricted Admin Console</h1>
        <p className="text-sm text-slate-600">
          Only the default Super Admin or Gmail addresses whitelisted by the Super Admin can access this area.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => openAuthModal('login')}
            className="px-6 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-xl cursor-pointer"
          >
            Sign In
          </button>
          <button
            onClick={() => openAuthModal('super_admin')}
            className="px-5 py-2.5 bg-gold-400 hover:bg-amber-300 text-navy-950 text-sm font-semibold rounded-xl cursor-pointer"
          >
            First-Time Owner Setup
          </button>
          <button onClick={() => navigate('home')} className="px-5 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-xl cursor-pointer">
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (!user.emailVerified || !adminRole) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <Shield className="w-12 h-12 text-red-600 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900">Access Denied</h1>
        <p className="text-sm text-slate-600">
          {!user.emailVerified
            ? `Your email (${user.email}) is not verified.`
            : `Your email (${user.email}) is not on the server administrator whitelist. Contact the Super Admin to authorize your Gmail address.`}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={async () => {
              await logout();
              openAuthModal('login');
            }}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold rounded-xl cursor-pointer"
          >
            Switch Account
          </button>
          <button onClick={() => navigate('home')} className="px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-xl cursor-pointer">
            Return to Homepage
          </button>
        </div>
      </div>
    );
  }

  const verifiedRevenue = adminPayments
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const pendingPayments = adminPayments.filter((p) => p.status === 'pending');

  const handleVerifyPayment = async (payment: Payment, approve: boolean) => {
    const confirmText = approve
      ? `Approve ${formatCurrencyBdt(payment.amount)} (${payment.transactionId}) and activate ${payment.studentEmail}'s enrolment?`
      : `Reject payment ${payment.transactionId}?`;
    if (!window.confirm(confirmText)) return;

    try {
      await apiFetch(`/api/admin/payments/${encodeURIComponent(payment.id)}/verify`, {
        method: 'POST',
        body: JSON.stringify({ approve }),
      });
      await loadAdminDashboardData();
      showToast(approve ? 'Payment verified and enrolment activated!' : 'Payment marked as failed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to verify payment.', 'error');
    }
  };

  const exportPaymentsCsv = () => {
    const rows = [
      ['PaymentID', 'Student', 'Email', 'Course', 'Method', 'TrxID', 'SenderPhone', 'AmountBDT', 'Status'],
      ...adminPayments.map((p) => [
        p.id,
        p.studentName || '',
        p.studentEmail || '',
        p.courseTitle || '',
        p.method,
        p.transactionId,
        p.senderPhone || '',
        String(p.amount),
        p.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mamuns-educare-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingCourseId || `course_${Date.now()}`;
    try {
      await apiFetch('/api/admin/courses', {
        method: 'POST',
        body: JSON.stringify({
          id,
          categoryId: courseForm.categoryId,
          titleEn: courseForm.titleEn.trim(),
          titleBn: courseForm.titleBn.trim() || courseForm.titleEn.trim(),
          descriptionEn: courseForm.descriptionEn.trim(),
          descriptionBn: courseForm.descriptionBn.trim() || courseForm.descriptionEn.trim(),
          university: courseForm.university.trim(),
          unit: courseForm.unit.trim(),
          durationLabel: courseForm.durationLabel.trim(),
          originalPrice: Number(courseForm.originalPrice) || 0,
          discountedPrice: Number(courseForm.discountedPrice) || 0,
          posterUrl: courseForm.posterUrl.trim(),
          classSchedule: courseForm.classSchedule.trim(),
          instructorName: siteSettings.instructorName,
          enrolmentStatus: courseForm.enrolmentStatus,
          isVisible: courseForm.isVisible,
          isFeatured: courseForm.isFeatured,
        }),
      });
      await refreshCatalog();
      setEditingCourseId(null);
      setCourseForm({
        titleEn: '',
        titleBn: '',
        university: '',
        unit: '',
        categoryId: categories[0]?.id || 'cat_cu',
        originalPrice: '3000',
        discountedPrice: '1490',
        durationLabel: '4 Months',
        classSchedule: '',
        posterUrl: '',
        descriptionEn: '',
        descriptionBn: '',
        enrolmentStatus: 'open',
        eligibleGroups: ['humanities'],
        isFeatured: true,
        isVisible: true,
      });
      showToast(editingCourseId ? 'Course updated!' : 'New course created!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save course.', 'error');
    }
  };

  const editCourse = (c: Course) => {
    setEditingCourseId(c.id);
    setCourseForm({
      titleEn: c.titleEn,
      titleBn: c.titleBn,
      university: c.university,
      unit: c.unit,
      categoryId: c.categoryId,
      originalPrice: String(c.originalPrice),
      discountedPrice: String(c.discountedPrice),
      durationLabel: c.durationLabel || '',
      classSchedule: c.classSchedule || '',
      posterUrl: c.posterUrl || '',
      descriptionEn: c.descriptionEn || '',
      descriptionBn: c.descriptionBn || '',
      enrolmentStatus: c.enrolmentStatus,
      eligibleGroups: c.eligibleGroups,
      isFeatured: c.isFeatured,
      isVisible: c.isVisible,
    });
  };

  const deleteItem = async (col: string, id: string, label: string) => {
    if (!window.confirm(`Delete "${label}"? This action cannot be undone.`)) return;
    const routeMap: Record<string, string> = {
      courses: 'courses',
      examinations: 'exams',
      admission_events: 'events',
      admission_units: 'units',
      notices: 'notices',
      youtube_videos: 'videos',
      study_materials: 'materials',
      ai_knowledge_docs: 'ai-docs',
    };
    const resource = routeMap[col];
    if (!resource) return;
    try {
      await apiFetch(`/api/admin/${resource}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await refreshCatalog();
      showToast('Deleted successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete item.', 'error');
    }
  };

  const addExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/exams', {
        method: 'POST',
        body: JSON.stringify({
          courseId: examForm.courseId,
          titleEn: examForm.titleEn.trim(),
          titleBn: examForm.titleBn.trim() || examForm.titleEn.trim(),
          universityUnit: examForm.universityUnit.trim(),
          targetGroup: examForm.targetGroup,
          examDate: examForm.examDate,
          startTime: examForm.startTime,
          durationMinutes: Number(examForm.durationMinutes) || 45,
          externalLink: examForm.externalLink.trim(),
          resultLink: examForm.resultLink.trim(),
          status: examForm.status,
          isFree: examForm.isFree,
        }),
      });
      await refreshCatalog();
      setExamForm({ ...examForm, titleEn: '', titleBn: '', externalLink: '', resultLink: '' });
      showToast('Examination published!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish examination.', 'error');
    }
  };

  const addCountdownEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/events', {
        method: 'POST',
        body: JSON.stringify({
          universityNameEn: eventForm.universityNameEn.trim(),
          universityNameBn: eventForm.universityNameBn.trim() || eventForm.universityNameEn.trim(),
          unitName: eventForm.unitName.trim(),
          eventType: eventForm.eventType,
          eventIsoDhaka: eventForm.eventIsoDhaka.trim(),
          targetGroup: eventForm.targetGroup,
          officialSourceUrl: eventForm.officialSourceUrl.trim(),
        }),
      });
      await refreshCatalog();
      setEventForm({ ...eventForm, universityNameEn: '', universityNameBn: '', unitName: '' });
      showToast('Countdown event added!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add countdown event.', 'error');
    }
  };

  const addAdmissionUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const uni = universities.find((u) => u.id === unitForm.universityId);
    try {
      await apiFetch('/api/admin/units', {
        method: 'POST',
        body: JSON.stringify({
          universityId: unitForm.universityId,
          universityName: uni ? `${uni.nameEn} (${uni.shortCode})` : unitForm.universityName,
          academicSession: unitForm.academicSession,
          unitNameEn: unitForm.unitNameEn.trim(),
          unitNameBn: unitForm.unitNameBn.trim() || unitForm.unitNameEn.trim(),
          minSscGpa: parseFloat(unitForm.minSscGpa) || 0,
          minHscGpa: parseFloat(unitForm.minHscGpa) || 0,
          minTotalGpa: parseFloat(unitForm.minTotalGpa) || 0,
          examFormat: unitForm.examFormat.trim(),
          marksDistribution: unitForm.marksDistribution.trim(),
          circularUrl: unitForm.circularUrl.trim(),
          lastVerifiedDate: unitForm.lastVerifiedDate,
        }),
      });
      await refreshCatalog();
      setUnitForm({ ...unitForm, unitNameEn: '', unitNameBn: '', examFormat: '', marksDistribution: '' });
      showToast('Admission unit saved!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save admission unit.', 'error');
    }
  };

  const addNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/notices', {
        method: 'POST',
        body: JSON.stringify({
          titleEn: noticeForm.titleEn.trim(),
          titleBn: noticeForm.titleBn.trim() || noticeForm.titleEn.trim(),
          bodyEn: noticeForm.bodyEn.trim(),
          bodyBn: noticeForm.bodyBn.trim() || noticeForm.bodyEn.trim(),
          category: noticeForm.category,
          targetGroup: noticeForm.targetGroup,
          attachmentUrl: noticeForm.attachmentUrl.trim(),
          isFeatured: noticeForm.isFeatured,
        }),
      });
      await refreshCatalog();
      setNoticeForm({ ...noticeForm, titleEn: '', titleBn: '', bodyEn: '', bodyBn: '', attachmentUrl: '' });
      showToast('Notice published!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish notice.', 'error');
    }
  };

  const addManualVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrlInput.trim()) return;
    try {
      await apiFetch('/api/admin/videos', {
        method: 'POST',
        body: JSON.stringify({
          youtubeVideoId: videoUrlInput.trim(),
          title: videoTitleInput.trim(),
          universityTag: videoUniTag.trim(),
          targetGroup: videoGroup,
        }),
      });
      await refreshCatalog();
      setVideoUrlInput('');
      setVideoTitleInput('');
      showToast('YouTube video added!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add video.', 'error');
    }
  };

  const addStudyMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/materials', {
        method: 'POST',
        body: JSON.stringify({
          courseId: matForm.courseId,
          titleEn: matForm.titleEn.trim(),
          titleBn: matForm.titleBn.trim() || matForm.titleEn.trim(),
          materialType: matForm.materialType,
          targetGroup: matForm.targetGroup,
          universityTag: matForm.universityTag.trim(),
          downloadUrl: matForm.downloadUrl.trim(),
          isFree: matForm.isFree,
        }),
      });
      await refreshCatalog();
      setMatForm({ ...matForm, titleEn: '', titleBn: '', downloadUrl: '' });
      showToast('Study material saved!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save study material.', 'error');
    }
  };

  const saveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          supportPhone: settingsForm.supportPhone.trim(),
          whatsappNumber: settingsForm.whatsappNumber.trim(),
          contactEmail: settingsForm.contactEmail.trim(),
          facebookUrl: settingsForm.facebookUrl.trim(),
          bkashNumber: settingsForm.bkashNumber.trim(),
          nagadNumber: settingsForm.nagadNumber.trim(),
          paymentInstructionsEn: settingsForm.paymentInstructionsEn.trim(),
          paymentInstructionsBn: settingsForm.paymentInstructionsBn.trim(),
          heroHeadlineEn: settingsForm.heroHeadlineEn.trim(),
          heroHeadlineBn: settingsForm.heroHeadlineBn.trim(),
          heroSubheadlineEn: siteSettings.heroSubheadlineEn || '',
          heroSubheadlineBn: siteSettings.heroSubheadlineBn || '',
          instructorName: settingsForm.instructorName.trim() || 'Mamun Sir',
          instructorBioEn: settingsForm.instructorBioEn.trim(),
          instructorBioBn: settingsForm.instructorBioBn.trim(),
          instructorPhotoUrl: settingsForm.instructorPhotoUrl.trim(),
          aiSystemGuidance: settingsForm.aiSystemGuidance.trim(),
          aiDailyLimitPerUser: Math.max(1, Number(settingsForm.aiDailyLimitPerUser) || 25),
        }),
      });
      await refreshCatalog();
      showToast('Platform settings saved!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save site settings.', 'error');
    }
  };

  const addAiKnowledgeDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/ai-docs', {
        method: 'POST',
        body: JSON.stringify({
          title: aiDocForm.title.trim(),
          category: aiDocForm.category,
          sourceUrl: aiDocForm.sourceUrl.trim(),
          content: aiDocForm.content.trim(),
        }),
      });
      await refreshCatalog();
      setAiDocForm({ title: '', category: 'admission', sourceUrl: '', content: '' });
      showToast('AI knowledge document saved!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save AI document.', 'error');
    }
  };

  const grantAdminRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminRole !== 'super_admin') return;
    setWhitelistError(null);
    setLatestInviteNotice(null);

    const normalizedEmail = roleForm.email.trim().toLowerCase();
    const gmailPattern = /^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/;
    if (!gmailPattern.test(normalizedEmail)) {
      const msg = 'Please enter a valid Gmail address ending with @gmail.com or @googlemail.com.';
      setWhitelistError(msg);
      showToast(msg, 'error');
      return;
    }
    if (normalizedEmail === 'turjotoufik@gmail.com') {
      const msg = 'turjotoufik@gmail.com is already the default Super Admin & Admin.';
      setWhitelistError(msg);
      showToast(msg, 'error');
      return;
    }

    setWhitelistSaving(true);
    try {
      const data = await apiFetch<{
        inviteCode?: string;
        userAlreadyRegistered?: boolean;
        whitelist?: Array<{
          email: string;
          role: 'super_admin' | 'content_admin';
          fullName?: string;
          addedByEmail?: string;
          inviteCode?: string;
          isDefaultOwner?: boolean;
        }>;
      }>('/api/admin/whitelist', {
        method: 'POST',
        body: JSON.stringify({
          email: normalizedEmail,
          fullName: roleForm.fullName.trim(),
          role: roleForm.role,
        }),
      });

      if (Array.isArray(data.whitelist)) {
        setAdminRoles(
          data.whitelist
            .filter((item) => !item.isDefaultOwner && item.email !== 'turjotoufik@gmail.com')
            .map((item) => ({
              email: item.email,
              role: item.role,
              fullName: item.fullName || '',
              addedByEmail: item.addedByEmail,
              inviteCode: item.inviteCode,
            }))
        );
      }

      if (data.inviteCode) {
        setLatestInviteNotice({ email: normalizedEmail, code: data.inviteCode });
      }

      setRoleForm({ email: '', fullName: '', role: 'content_admin' });
      showToast(`${normalizedEmail} added to the MongoDB admin whitelist!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to add administrator.';
      setWhitelistError(msg);
      showToast(msg, 'error');
    } finally {
      setWhitelistSaving(false);
    }
  };

  const revokeAdminRole = async (email: string) => {
    if (adminRole !== 'super_admin') return;
    if (email === 'turjotoufik@gmail.com') return;
    if (!window.confirm(`Revoke administrator access for "${email}" and remove from the whitelist?`)) return;

    setRevokingEmail(email);
    setWhitelistError(null);
    try {
      const data = await apiFetch<{
        whitelist?: Array<{
          email: string;
          role: 'super_admin' | 'content_admin';
          fullName?: string;
          addedByEmail?: string;
          inviteCode?: string;
          isDefaultOwner?: boolean;
        }>;
      }>(`/api/admin/whitelist/${encodeURIComponent(email)}`, {
        method: 'DELETE',
      });

      if (Array.isArray(data.whitelist)) {
        setAdminRoles(
          data.whitelist
            .filter((item) => !item.isDefaultOwner && item.email !== 'turjotoufik@gmail.com')
            .map((item) => ({
              email: item.email,
              role: item.role,
              fullName: item.fullName || '',
              addedByEmail: item.addedByEmail,
              inviteCode: item.inviteCode,
            }))
        );
      } else {
        setAdminRoles((prev) => prev.filter((item) => item.email !== email));
      }

      showToast(`Admin access revoked for ${email}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to revoke administrator.';
      setWhitelistError(msg);
      showToast(msg, 'error');
    } finally {
      setRevokingEmail(null);
    }
  };

  const navTabs: Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'courses', label: 'Courses & Pricing', icon: BookOpen },
    { key: 'payments', label: `Payments (${pendingPayments.length})`, icon: CreditCard },
    { key: 'students', label: 'Students', icon: Users },
    { key: 'exams', label: 'Examinations', icon: ClipboardList },
    { key: 'admission', label: 'Admission & Timers', icon: CalendarClock },
    { key: 'youtube', label: 'YouTube Hub', icon: Youtube },
    { key: 'notices', label: 'Notices', icon: Bell },
    { key: 'materials', label: 'Materials & Settings', icon: Settings },
    { key: 'ai_roles', label: 'AI & Gmail Admins', icon: Bot },
  ];

  const filteredStudents = students
    .filter((s) => (studentGroupFilter === 'all' ? true : s.hscGroup === studentGroupFilter))
    .filter((s) => {
      if (!studentSearch.trim()) return true;
      const q = studentSearch.toLowerCase();
      return s.fullName.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
    });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        {/* Sidebar */}
        <aside className="w-full lg:w-64 shrink-0 space-y-2">
          <div className="bg-navy-900 text-white rounded-xl p-4 mb-3 lg:mb-4 space-y-1">
            <div className="text-xs text-gold-400 font-semibold uppercase">
              {adminRole === 'super_admin' ? 'Super Admin & Admin' : 'Admin'}
            </div>
            <div className="text-sm font-bold truncate">{user.email}</div>
            {adminVerifiedServerSide && (
              <div className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-medium pt-0.5">
                <Check className="w-3 h-3 shrink-0" />
                <span>Server Whitelist Verified</span>
              </div>
            )}
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-2 lg:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
            {navTabs.map((item) => (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === item.key
                    ? 'bg-navy-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Panel */}
        <div className="flex-1 min-w-0 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Administrative Overview</h1>
                <div className="flex flex-wrap items-center gap-2.5">
                  {adminRole === 'super_admin' && (
                    <button
                      onClick={() => setTab('ai_roles')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                      <span>Manage Gmail Admins</span>
                    </button>
                  )}
                  <button
                    onClick={seedStarterCatalog}
                    disabled={seeding}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${seeding ? 'animate-spin' : ''}`} />
                    <span>{seeding ? 'Initializing...' : 'Reset / Sync Starter Catalog'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[
                  { label: 'Registered Students', value: String(students.length) },
                  { label: 'Published Courses', value: String(courses.length) },
                  { label: 'Active Enrolments', value: String(adminEnrolments.filter((e) => e.status === 'active').length) },
                  { label: 'Verified Revenue', value: formatCurrencyBdt(verifiedRevenue) },
                ].map((stat) => (
                  <div key={stat.label} className="editorial-card rounded-xl p-4 sm:p-5 min-w-0">
                    <div className="text-xs font-medium text-slate-500">{stat.label}</div>
                    <div className="font-mono text-lg sm:text-2xl font-bold text-navy-900 tabular-nums mt-1 truncate">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900">Pending Payment Approvals</h2>
                    <button onClick={() => setTab('payments')} className="text-xs font-semibold text-blue-700 cursor-pointer shrink-0">
                      Manage Queue
                    </button>
                  </div>
                  {pendingPayments.length === 0 ? (
                    <p className="text-xs text-slate-500">No pending manual payments right now.</p>
                  ) : (
                    pendingPayments.slice(0, 5).map((p) => (
                      <div key={p.id} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-3 bg-slate-50 rounded-lg text-xs">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 break-all sm:break-words">{p.studentEmail}</div>
                          <div className="text-slate-600 break-words">{p.courseTitle} · {p.transactionId}</div>
                        </div>
                        <span className="font-mono font-bold tabular-nums shrink-0">{formatCurrencyBdt(p.amount)}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 min-w-0">
                  <h2 className="text-base font-bold text-slate-900">Upcoming Exams</h2>
                  {examinations.slice(0, 5).map((ex) => (
                    <div key={ex.id} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-3 bg-slate-50 rounded-lg text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 break-words">{ex.titleEn}</div>
                        <div className="text-slate-600">{ex.universityUnit}</div>
                      </div>
                      <span className="font-mono text-slate-700 shrink-0">{ex.examDate}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'courses' && (
            <div className="space-y-6">
              <form onSubmit={saveCourse} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {editingCourseId ? 'Edit Course' : 'Create New Course'}
                  </h2>
                  {editingCourseId && (
                    <button
                      type="button"
                      onClick={() => setEditingCourseId(null)}
                      className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="Course Title (English)"
                    value={courseForm.titleEn}
                    onChange={(e) => setCourseForm({ ...courseForm, titleEn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="কোর্সের শিরোনাম (বাংলা)"
                    value={courseForm.titleBn}
                    onChange={(e) => setCourseForm({ ...courseForm, titleBn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    placeholder="University (e.g., Chittagong University)"
                    value={courseForm.university}
                    onChange={(e) => setCourseForm({ ...courseForm, university: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Unit (e.g., B & D Unit)"
                    value={courseForm.unit}
                    onChange={(e) => setCourseForm({ ...courseForm, unit: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Original Price (BDT)"
                    value={courseForm.originalPrice}
                    onChange={(e) => setCourseForm({ ...courseForm, originalPrice: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Discounted Price (BDT)"
                    value={courseForm.discountedPrice}
                    onChange={(e) => setCourseForm({ ...courseForm, discountedPrice: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Poster / Thumbnail Image URL"
                    value={courseForm.posterUrl}
                    onChange={(e) => setCourseForm({ ...courseForm, posterUrl: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Class Schedule (e.g., Sat/Mon/Wed 8 PM)"
                    value={courseForm.classSchedule}
                    onChange={(e) => setCourseForm({ ...courseForm, classSchedule: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <select
                    value={courseForm.categoryId}
                    onChange={(e) => setCourseForm({ ...courseForm, categoryId: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.nameEn}
                      </option>
                    ))}
                  </select>
                  <select
                    value={courseForm.enrolmentStatus}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, enrolmentStatus: e.target.value as Course['enrolmentStatus'] })
                    }
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="open">Enrolment Open</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
                  <span className="font-semibold text-slate-700">Academic Track:</span>
                  <span className="px-2.5 py-1 bg-navy-900 text-gold-400 font-semibold rounded-md">Humanities</span>
                  <label className="inline-flex items-center gap-1.5 sm:ml-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={courseForm.isVisible}
                      onChange={(e) => setCourseForm({ ...courseForm, isVisible: e.target.checked })}
                    />
                    <span>Visible on Site</span>
                  </label>
                </div>

                <textarea
                  rows={2}
                  placeholder="Course Description (English)"
                  value={courseForm.descriptionEn}
                  onChange={(e) => setCourseForm({ ...courseForm, descriptionEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <textarea
                  rows={2}
                  placeholder="কোর্সের বিবরণ (বাংলা)"
                  value={courseForm.descriptionBn}
                  onChange={(e) => setCourseForm({ ...courseForm, descriptionBn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />

                <button type="submit" className="w-full sm:w-auto px-5 py-2.5 min-h-[42px] bg-blue-600 text-white text-sm font-semibold rounded-lg cursor-pointer">
                  {editingCourseId ? 'Update Course' : 'Publish Course'}
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {courses.map((c) => (
                  <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">
                        {c.university} · {c.unit} · {c.isVisible ? 'Visible' : 'Hidden'}
                      </div>
                      <div className="text-sm font-bold text-slate-900 break-words">{c.titleEn}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-bold tabular-nums">
                        {formatCurrencyBdt(c.discountedPrice)}
                      </span>
                      <button
                        onClick={() => editCourse(c)}
                        className="px-3 py-1.5 min-h-[34px] bg-slate-100 hover:bg-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteItem('courses', c.id, c.titleEn)}
                        aria-label={`Delete ${c.titleEn}`}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'payments' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Payment Reconciliation Queue</h2>
                  <p className="text-xs text-slate-500">Verify manual bKash/Nagad TrxIDs to unlock student enrolments.</p>
                </div>
                <button
                  onClick={exportPaymentsCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-navy-900 text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>

              {/* Mobile card layout */}
              <div className="md:hidden divide-y divide-slate-100">
                {adminPayments.map((p) => (
                  <div key={p.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 break-words">{p.studentName}</div>
                        <div className="text-slate-500 break-all">{p.studentEmail}</div>
                      </div>
                      <span className="font-bold uppercase text-slate-700 shrink-0">{p.status}</span>
                    </div>
                    <div className="text-slate-800 font-medium break-words">{p.courseTitle}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                      <span>
                        {p.method === 'bkash_manual'
                          ? 'bKash (Send Money)'
                          : p.method === 'nagad_manual'
                          ? 'Nagad (Send Money)'
                          : p.method}{' '}
                        · <span className="font-mono">{p.senderPhone}</span>
                      </span>
                      <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                        {formatCurrencyBdt(p.amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="font-mono font-semibold text-slate-800">TrxID: {p.transactionId}</span>
                      {p.status === 'pending' && (
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleVerifyPayment(p, true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleVerifyPayment(p, false)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Tablet/Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm min-w-[700px]">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Course</th>
                      <th className="py-3 px-4">Method & Phone</th>
                      <th className="py-3 px-4">TrxID</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {adminPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{p.studentName}</div>
                          <div className="text-xs text-slate-500">{p.studentEmail}</div>
                        </td>
                        <td className="py-3 px-4">{p.courseTitle}</td>
                        <td className="py-3 px-4 text-xs">
                          <div className="font-medium text-slate-800">
                            {p.method === 'bkash_manual'
                              ? 'bKash (Send Money)'
                              : p.method === 'nagad_manual'
                              ? 'Nagad (Send Money)'
                              : p.method}
                          </div>
                          <div className="font-mono text-slate-500">{p.senderPhone}</div>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold">{p.transactionId}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                          {formatCurrencyBdt(p.amount)}
                        </td>
                        <td className="py-3 px-4 text-xs font-bold uppercase">{p.status}</td>
                        <td className="py-3 px-4 text-right">
                          {p.status === 'pending' && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => handleVerifyPayment(p, true)}
                                title="Approve Payment"
                                className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleVerifyPayment(p, false)}
                                title="Reject Payment"
                                className="p-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {adminPayments.length === 0 && (
                <div className="p-8 text-center text-xs sm:text-sm text-slate-500">
                  No manual payment submissions yet.
                </div>
              )}
            </div>
          )}

          {tab === 'students' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search students by name or email..."
                  className="w-full sm:flex-1 min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <select
                  value={studentGroupFilter}
                  onChange={(e) => setStudentGroupFilter(e.target.value as 'all' | HscGroup)}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg shrink-0"
                >
                  <option value="all">All Students</option>
                  <option value="humanities">Humanities</option>
                </select>
              </div>

              {/* Mobile card layout */}
              <div className="md:hidden bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {filteredStudents.map((st) => {
                  const stEnrols = adminEnrolments.filter((e) => e.userId === st.uid && e.status === 'active');
                  return (
                    <div key={st.uid} className="p-4 space-y-1.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm text-slate-900 break-words">{st.fullName}</div>
                        <span className="font-mono font-semibold text-blue-700 shrink-0">{stEnrols.length} active</span>
                      </div>
                      <div className="text-slate-500 break-all">{st.email} · {st.phone || '—'}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700 pt-1">
                        <span>{GROUP_LABELS[st.hscGroup]?.en} ({st.hscYear})</span>
                        <span className="font-mono tabular-nums">GPA: {st.sscGpa ?? '—'} / {st.hscGpa ?? '—'}</span>
                      </div>
                      {(st.targetUniversities || []).length > 0 && (
                        <div className="text-slate-500">Targets: {(st.targetUniversities || []).join(', ')}</div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Tablet/Desktop table */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm min-w-[640px]">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">HSC Group & Year</th>
                      <th className="py-3 px-4">SSC / HSC GPA</th>
                      <th className="py-3 px-4">Targets</th>
                      <th className="py-3 px-4">Enrolments</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((st) => {
                      const stEnrols = adminEnrolments.filter((e) => e.userId === st.uid && e.status === 'active');
                      return (
                        <tr key={st.uid}>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{st.fullName}</div>
                            <div className="text-xs text-slate-500">{st.email} · {st.phone || '—'}</div>
                          </td>
                          <td className="py-3 px-4">
                            {GROUP_LABELS[st.hscGroup]?.en} ({st.hscYear})
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums">
                            {st.sscGpa ?? '—'} / {st.hscGpa ?? '—'}
                          </td>
                          <td className="py-3 px-4 text-xs">{(st.targetUniversities || []).join(', ') || '—'}</td>
                          <td className="py-3 px-4 font-mono font-semibold">{stEnrols.length} active</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'exams' && (
            <div className="space-y-6">
              <form onSubmit={addExam} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Create Centralized Examination Link</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="Exam Title (English)"
                    value={examForm.titleEn}
                    onChange={(e) => setExamForm({ ...examForm, titleEn: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="পরীক্ষার শিরোনাম (বাংলা)"
                    value={examForm.titleBn}
                    onChange={(e) => setExamForm({ ...examForm, titleBn: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <select
                    value={examForm.courseId}
                    onChange={(e) => setExamForm({ ...examForm, courseId: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.titleEn}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="University / Unit (e.g., CU D Unit)"
                    value={examForm.universityUnit}
                    onChange={(e) => setExamForm({ ...examForm, universityUnit: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    type="date"
                    value={examForm.examDate}
                    onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Start Time (e.g., 9:00 PM)"
                    value={examForm.startTime}
                    onChange={(e) => setExamForm({ ...examForm, startTime: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Google Form / Quiz Link URL"
                    value={examForm.externalLink}
                    onChange={(e) => setExamForm({ ...examForm, externalLink: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Result Link URL (Optional)"
                    value={examForm.resultLink}
                    onChange={(e) => setExamForm({ ...examForm, resultLink: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.isFree}
                    onChange={(e) => setExamForm({ ...examForm, isFree: e.target.checked })}
                  />
                  <span>Free Public Practice Exam</span>
                </label>
                <div>
                  <button type="submit" className="px-5 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg cursor-pointer">
                    Save Examination
                  </button>
                </div>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {examinations.map((ex) => (
                  <div key={ex.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">{ex.universityUnit} · {ex.examDate} · {ex.status}</div>
                      <div className="text-sm font-bold text-slate-900 break-words">{ex.titleEn}</div>
                    </div>
                    <button
                      onClick={() => deleteItem('examinations', ex.id, ex.titleEn)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'admission' && (
            <div className="space-y-6">
              <form onSubmit={addCountdownEvent} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Add Asia/Dhaka Admission Countdown</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="University / Event Title (English)"
                    value={eventForm.universityNameEn}
                    onChange={(e) => setEventForm({ ...eventForm, universityNameEn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="বাংলা শিরোনাম"
                    value={eventForm.universityNameBn}
                    onChange={(e) => setEventForm({ ...eventForm, universityNameBn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Unit Name (e.g., B & D Unit)"
                    value={eventForm.unitName}
                    onChange={(e) => setEventForm({ ...eventForm, unitName: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    placeholder="ISO Timestamp (+06:00 Dhaka, e.g. 2027-01-15T10:00:00+06:00)"
                    value={eventForm.eventIsoDhaka}
                    onChange={(e) => setEventForm({ ...eventForm, eventIsoDhaka: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <button type="submit" className="w-full sm:w-auto px-5 py-2 min-h-[40px] bg-blue-600 text-white text-sm font-semibold rounded-lg cursor-pointer">
                  Add Countdown Event
                </button>
              </form>

              <form onSubmit={addAdmissionUnit} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Add Verified Admission Unit Circular</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <select
                    value={unitForm.universityId}
                    onChange={(e) => setUnitForm({ ...unitForm, universityId: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {universities.map((u) => (
                      <option key={u.id} value={u.id}>{u.nameEn}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Session (e.g., 2026-2027)"
                    value={unitForm.academicSession}
                    onChange={(e) => setUnitForm({ ...unitForm, academicSession: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Unit Name (English)"
                    value={unitForm.unitNameEn}
                    onChange={(e) => setUnitForm({ ...unitForm, unitNameEn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="ইউনিটের নাম (বাংলা)"
                    value={unitForm.unitNameBn}
                    onChange={(e) => setUnitForm({ ...unitForm, unitNameBn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Official Circular URL"
                    value={unitForm.circularUrl}
                    onChange={(e) => setUnitForm({ ...unitForm, circularUrl: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    type="date"
                    value={unitForm.lastVerifiedDate}
                    onChange={(e) => setUnitForm({ ...unitForm, lastVerifiedDate: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <button type="submit" className="w-full sm:w-auto px-5 py-2 min-h-[40px] bg-navy-900 text-white text-sm font-semibold rounded-lg cursor-pointer">
                  Save Admission Unit
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {admissionEvents.map((ev) => (
                  <div key={ev.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 break-words">{ev.eventIsoDhaka}</div>
                      <div className="text-sm font-bold text-slate-900 break-words">{ev.universityNameEn} — {ev.unitName}</div>
                    </div>
                    <button
                      onClick={() => deleteItem('admission_events', ev.id, ev.universityNameEn)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'youtube' && (
            <div className="space-y-6">
              <form onSubmit={addManualVideo} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Add YouTube Lecture Video (@Mamun-h8e1b)</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="YouTube Video URL or 11-char ID"
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Lecture Title"
                    value={videoTitleInput}
                    onChange={(e) => setVideoTitleInput(e.target.value)}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="University Tag (e.g., CU · RU)"
                    value={videoUniTag}
                    onChange={(e) => setVideoUniTag(e.target.value)}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <select
                    value={videoGroup}
                    onChange={(e) => setVideoGroup(e.target.value as 'all' | HscGroup)}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="all">All / General</option>
                    <option value="humanities">Humanities</option>
                  </select>
                </div>
                <button type="submit" className="w-full sm:w-auto px-5 py-2 min-h-[40px] bg-red-600 text-white text-sm font-semibold rounded-lg cursor-pointer">
                  Add Video to Hub
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {youtubeVideos.map((v) => (
                  <div key={v.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">{v.universityTag} · {v.publishedAt}</div>
                      <div className="text-sm font-bold text-slate-900 break-words">{v.title}</div>
                    </div>
                    <button
                      onClick={() => deleteItem('youtube_videos', v.id, v.title)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'notices' && (
            <div className="space-y-6">
              <form onSubmit={addNotice} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Publish New Notice</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="Notice Title (English)"
                    value={noticeForm.titleEn}
                    onChange={(e) => setNoticeForm({ ...noticeForm, titleEn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="নোটিশের শিরোনাম (বাংলা)"
                    value={noticeForm.titleBn}
                    onChange={(e) => setNoticeForm({ ...noticeForm, titleBn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <select
                    value={noticeForm.category}
                    onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value as 'admission' | 'course' | 'exam' | 'general' })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="admission">Admission</option>
                    <option value="course">Course</option>
                    <option value="exam">Exam</option>
                    <option value="general">General</option>
                  </select>
                  <input
                    placeholder="Attachment / Reference URL (Optional)"
                    value={noticeForm.attachmentUrl}
                    onChange={(e) => setNoticeForm({ ...noticeForm, attachmentUrl: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  placeholder="Notice Body (English)"
                  value={noticeForm.bodyEn}
                  onChange={(e) => setNoticeForm({ ...noticeForm, bodyEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <textarea
                  rows={2}
                  placeholder="নোটিশের বিস্তারিত (বাংলা)"
                  value={noticeForm.bodyBn}
                  onChange={(e) => setNoticeForm({ ...noticeForm, bodyBn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <button type="submit" className="w-full sm:w-auto px-5 py-2 min-h-[40px] bg-blue-600 text-white text-sm font-semibold rounded-lg cursor-pointer">
                  Publish Notice
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {notices.map((n) => (
                  <div key={n.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 uppercase">{n.category}</div>
                      <div className="text-sm font-bold text-slate-900 break-words">{n.titleEn}</div>
                    </div>
                    <button
                      onClick={() => deleteItem('notices', n.id, n.titleEn)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'materials' && (
            <div className="space-y-6">
              <form onSubmit={addStudyMaterial} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Upload / Link Study Material (PDF)</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="Material Title (English)"
                    value={matForm.titleEn}
                    onChange={(e) => setMatForm({ ...matForm, titleEn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="রিসোর্স শিরোনাম (বাংলা)"
                    value={matForm.titleBn}
                    onChange={(e) => setMatForm({ ...matForm, titleBn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <select
                    value={matForm.courseId}
                    onChange={(e) => setMatForm({ ...matForm, courseId: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.titleEn}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="PDF / Google Drive Link URL"
                    value={matForm.downloadUrl}
                    onChange={(e) => setMatForm({ ...matForm, downloadUrl: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={matForm.isFree}
                    onChange={(e) => setMatForm({ ...matForm, isFree: e.target.checked })}
                  />
                  <span>Free Public Resource (Unchecked = Enrolled Course Students Only)</span>
                </label>
                <div>
                  <button type="submit" className="w-full sm:w-auto px-5 py-2 min-h-[40px] bg-blue-600 text-white text-sm font-semibold rounded-lg cursor-pointer">
                    Save Study Material
                  </button>
                </div>
              </form>

              <form onSubmit={saveSiteSettings} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Contact, Payment Numbers & Brand Settings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    placeholder="Active Support Phone"
                    value={settingsForm.supportPhone}
                    onChange={(e) => setSettingsForm({ ...settingsForm, supportPhone: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="WhatsApp Number (with 880)"
                    value={settingsForm.whatsappNumber}
                    onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Facebook Page URL"
                    value={settingsForm.facebookUrl}
                    onChange={(e) => setSettingsForm({ ...settingsForm, facebookUrl: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Active bKash Number"
                    value={settingsForm.bkashNumber}
                    onChange={(e) => setSettingsForm({ ...settingsForm, bkashNumber: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Active Nagad Number"
                    value={settingsForm.nagadNumber}
                    onChange={(e) => setSettingsForm({ ...settingsForm, nagadNumber: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Instructor Name"
                    value={settingsForm.instructorName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, instructorName: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Instructor Photo URL"
                    value={settingsForm.instructorPhotoUrl}
                    onChange={(e) => setSettingsForm({ ...settingsForm, instructorPhotoUrl: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Hero Headline (English)"
                    value={settingsForm.heroHeadlineEn}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroHeadlineEn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="হিরো হেডলাইন (বাংলা)"
                    value={settingsForm.heroHeadlineBn}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroHeadlineBn: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <button type="submit" className="w-full sm:w-auto px-5 py-2.5 min-h-[42px] bg-navy-900 text-white text-sm font-semibold rounded-lg cursor-pointer">
                  Save Site Settings
                </button>
              </form>

              {contactMessages.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Contact Enquiries ({contactMessages.length})</h2>
                  {contactMessages.map((m) => (
                    <div key={m.id} className="p-3 bg-slate-50 rounded-lg text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="font-bold text-slate-900 break-words">
                          {m.subject} — {m.name} ({m.email})
                        </div>
                        <p className="text-slate-600 break-words">{m.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const nextStatus = m.status === 'resolved' ? 'new' : 'resolved';
                            await apiFetch(`/api/admin/contacts/${encodeURIComponent(m.id)}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: nextStatus }),
                            });
                            await loadAdminDashboardData();
                            showToast('Enquiry status updated.');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Failed to update enquiry.', 'error');
                          }
                        }}
                        className={`px-3 py-1.5 min-h-[32px] rounded-md font-semibold shrink-0 self-start cursor-pointer ${
                          m.status === 'resolved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        {m.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'ai_roles' && (
            <div className="space-y-6">
              <form onSubmit={addAiKnowledgeDoc} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Add Verified AI Knowledge Document</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="Document Title"
                    value={aiDocForm.title}
                    onChange={(e) => setAiDocForm({ ...aiDocForm, title: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    placeholder="Official Source URL (Optional)"
                    value={aiDocForm.sourceUrl}
                    onChange={(e) => setAiDocForm({ ...aiDocForm, sourceUrl: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder="Verified facts, circular rules, or FAQs for the AI Admission Assistant..."
                  value={aiDocForm.content}
                  onChange={(e) => setAiDocForm({ ...aiDocForm, content: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <button type="submit" className="w-full sm:w-auto px-5 py-2 min-h-[40px] bg-blue-600 text-white text-sm font-semibold rounded-lg cursor-pointer">
                  Save AI Knowledge Doc
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {aiKnowledgeDocs.map((d) => (
                  <div key={d.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 uppercase">{d.category}</div>
                      <div className="text-sm font-bold text-slate-900 break-words">{d.title}</div>
                    </div>
                    <button
                      onClick={() => deleteItem('ai_knowledge_docs', d.id, d.title)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {adminRole === 'super_admin' && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">Admin Access Control by Gmail (Super Admin Only)</h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        You (<span className="font-mono font-semibold text-slate-800 break-all">turjotoufik@gmail.com</span>) are the protected Super Admin. Enter any Google / Gmail address below to authorize it in the server whitelist and grant Admin access immediately upon Google sign-in.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={refreshServerWhitelist}
                      disabled={whitelistLoading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${whitelistLoading ? 'animate-spin' : ''}`} />
                      <span>Sync Whitelist</span>
                    </button>
                  </div>

                  {whitelistError && (
                    <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-lg">
                      {whitelistError}
                    </div>
                  )}

                  {latestInviteNotice && (
                    <div className="px-3.5 py-3 bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs rounded-lg space-y-1">
                      <div className="font-bold">Admin Invite Code Generated for {latestInviteNotice.email}</div>
                      <p>
                        Since this Gmail has not registered yet, share this one-time Invite Code for their registration:{' '}
                        <span className="font-mono font-bold px-2 py-0.5 bg-white border border-emerald-300 rounded">
                          {latestInviteNotice.code}
                        </span>
                      </p>
                    </div>
                  )}

                  <form onSubmit={grantAdminRole} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      required
                      type="email"
                      placeholder="Gmail address (e.g. instructor@gmail.com)"
                      value={roleForm.email}
                      onChange={(e) => {
                        setRoleForm({ ...roleForm, email: e.target.value });
                        if (whitelistError) setWhitelistError(null);
                      }}
                      className="sm:col-span-2 w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <select
                      value={roleForm.role}
                      onChange={(e) => setRoleForm({ ...roleForm, role: e.target.value as 'content_admin' | 'super_admin' })}
                      className="w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    >
                      <option value="content_admin">Admin (Instructor / Manager)</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                    <input
                      placeholder="Full Name (Optional)"
                      value={roleForm.fullName}
                      onChange={(e) => setRoleForm({ ...roleForm, fullName: e.target.value })}
                      className="sm:col-span-2 w-full min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <button
                      type="submit"
                      disabled={whitelistSaving}
                      className="w-full px-5 py-2.5 min-h-[42px] bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      {whitelistSaving ? 'Verifying & Adding...' : 'Add Gmail to Whitelist'}
                    </button>
                  </form>

                  <div className="pt-2 divide-y divide-slate-100">
                    <div className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="min-w-0 break-all sm:break-words">
                        <strong className="font-mono text-slate-900">turjotoufik@gmail.com</strong> — Default Super Admin & Admin
                      </span>
                      <span className="text-emerald-700 font-semibold shrink-0">Protected Owner</span>
                    </div>
                    {adminRoles.map((ar) => (
                      <div key={ar.email} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 break-all sm:break-words space-y-0.5">
                          <div>
                            <strong className="font-mono text-slate-900">{ar.email}</strong>
                            {ar.fullName ? ` (${ar.fullName})` : ''} —{' '}
                            <strong>{ar.role === 'super_admin' ? 'Super Admin' : 'Admin'}</strong>
                          </div>
                          {ar.addedByEmail && (
                            <div className="text-[11px] text-slate-500">Whitelisted by {ar.addedByEmail}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => revokeAdminRole(ar.email)}
                          disabled={revokingEmail === ar.email}
                          className="text-red-600 hover:underline disabled:opacity-50 cursor-pointer shrink-0 font-semibold"
                        >
                          {revokingEmail === ar.email ? 'Revoking...' : 'Revoke'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
