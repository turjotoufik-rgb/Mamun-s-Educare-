import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AuthModal, type AuthModalMode, type AuthUserSession } from '../components/AuthModal';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import {
  DEFAULT_BKASH_NUMBER,
  DEFAULT_NAGAD_NUMBER,
  DEFAULT_SUPPORT_PHONE,
  DEFAULT_WHATSAPP_NUMBER,
  INITIAL_ADMISSION_UNITS,
  INITIAL_AI_DOCS,
  INITIAL_CATEGORIES,
  INITIAL_COURSES,
  INITIAL_EVENTS,
  INITIAL_EXAMS,
  INITIAL_MATERIALS,
  INITIAL_NOTICES,
  INITIAL_SITE_SETTINGS,
  INITIAL_UNIVERSITIES,
  INITIAL_VIDEOS,
} from '../lib/seedData';
import type {
  AdminRoleType,
  AdmissionEvent,
  AdmissionUnit,
  AiKnowledgeDoc,
  Course,
  CourseCategory,
  Enrolment,
  Examination,
  Locale,
  Notice,
  Payment,
  PlatformNotification,
  RouteName,
  SiteSetting,
  StudyMaterial,
  University,
  UserProfile,
  YoutubeVideo,
} from '../types/platform';

interface CatalogPayload {
  usingStarterPreview?: boolean;
  mongoConfigured?: boolean;
  courses?: Course[];
  categories?: CourseCategory[];
  universities?: University[];
  admissionUnits?: AdmissionUnit[];
  admissionEvents?: AdmissionEvent[];
  examinations?: Examination[];
  studyMaterials?: StudyMaterial[];
  notices?: Notice[];
  youtubeVideos?: YoutubeVideo[];
  aiKnowledgeDocs?: AiKnowledgeDoc[];
  siteSettings?: SiteSetting;
}

interface StudentStatePayload {
  profile: UserProfile | null;
  enrolments: Enrolment[];
  payments: Payment[];
  notifications: PlatformNotification[];
}

interface PlatformContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  route: RouteName;
  selectedCourseSlug: string | null;
  selectedUniversitySlug: string | null;
  navigate: (next: RouteName, opts?: { courseSlug?: string; universitySlug?: string }) => void;

  user: AuthUserSession | null;
  authLoading: boolean;
  userProfile: UserProfile | null;
  adminRole: AdminRoleType | null;
  adminVerifiedServerSide: boolean;
  adminVerificationSource: string | null;
  verifyAdminSession: () => Promise<void>;
  openAuthModal: (mode?: AuthModalMode) => void;
  signInWithGoogle: () => void;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;

  courses: Course[];
  categories: CourseCategory[];
  universities: University[];
  admissionUnits: AdmissionUnit[];
  admissionEvents: AdmissionEvent[];
  examinations: Examination[];
  studyMaterials: StudyMaterial[];
  notices: Notice[];
  youtubeVideos: YoutubeVideo[];
  aiKnowledgeDocs: AiKnowledgeDoc[];
  siteSettings: SiteSetting;

  enrolments: Enrolment[];
  payments: Payment[];
  notifications: PlatformNotification[];

  usingStarterPreview: boolean;
  mongoConfigured: boolean;
  seeding: boolean;
  refreshCatalog: () => Promise<void>;
  refreshStudentData: () => Promise<void>;
  seedStarterCatalog: () => Promise<void>;
  saveUserProfile: (data: Partial<UserProfile> & { fullName: string; hscGroup: UserProfile['hscGroup']; hscYear: string }) => Promise<void>;
  toast: { message: string; type: 'success' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export class PlatformErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">Something went wrong</h2>
            <p className="text-sm text-slate-600">
              An unexpected data or permission error occurred. Please refresh the page or sign in again.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('bn');
  const [route, setRoute] = useState<RouteName>('home');
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string | null>(null);
  const [selectedUniversitySlug, setSelectedUniversitySlug] = useState<string | null>(null);

  const [user, setUser] = useState<AuthUserSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRoleType | null>(null);
  const [adminVerifiedServerSide, setAdminVerifiedServerSide] = useState(false);
  const [adminVerificationSource, setAdminVerificationSource] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');

  const [dbCourses, setDbCourses] = useState<Course[]>([]);
  const [dbCategories, setDbCategories] = useState<CourseCategory[]>([]);
  const [dbUniversities, setDbUniversities] = useState<University[]>([]);
  const [dbUnits, setDbUnits] = useState<AdmissionUnit[]>([]);
  const [dbEvents, setDbEvents] = useState<AdmissionEvent[]>([]);
  const [dbExams, setDbExams] = useState<Examination[]>([]);
  const [dbMaterials, setDbMaterials] = useState<StudyMaterial[]>([]);
  const [dbNotices, setDbNotices] = useState<Notice[]>([]);
  const [dbVideos, setDbVideos] = useState<YoutubeVideo[]>([]);
  const [liveFeedVideos, setLiveFeedVideos] = useState<YoutubeVideo[]>([]);
  const [dbAiDocs, setDbAiDocs] = useState<AiKnowledgeDoc[]>([]);
  const [dbSettings, setDbSettings] = useState<SiteSetting | null>(null);
  const [usingStarterPreview, setUsingStarterPreview] = useState(false);
  const [mongoConfigured, setMongoConfigured] = useState(true);

  const [enrolments, setEnrolments] = useState<Enrolment[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);

  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const navigate = useCallback(
    (next: RouteName, opts?: { courseSlug?: string; universitySlug?: string }) => {
      setRoute(next);
      if (opts?.courseSlug !== undefined) setSelectedCourseSlug(opts.courseSlug);
      if (opts?.universitySlug !== undefined) setSelectedUniversitySlug(opts.universitySlug);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const refreshCatalog = useCallback(async () => {
    try {
      const data = await apiFetch<CatalogPayload>('/api/catalog');
      setUsingStarterPreview(Boolean(data.usingStarterPreview));
      if (typeof data.mongoConfigured === 'boolean') {
        setMongoConfigured(data.mongoConfigured);
      }
      if (Array.isArray(data.courses)) setDbCourses(data.courses);
      if (Array.isArray(data.categories)) setDbCategories(data.categories);
      if (Array.isArray(data.universities)) setDbUniversities(data.universities);
      if (Array.isArray(data.admissionUnits)) setDbUnits(data.admissionUnits);
      if (Array.isArray(data.admissionEvents)) setDbEvents(data.admissionEvents);
      if (Array.isArray(data.examinations)) setDbExams(data.examinations);
      if (Array.isArray(data.studyMaterials)) setDbMaterials(data.studyMaterials);
      if (Array.isArray(data.notices)) setDbNotices(data.notices);
      if (Array.isArray(data.youtubeVideos)) setDbVideos(data.youtubeVideos);
      if (Array.isArray(data.aiKnowledgeDocs)) setDbAiDocs(data.aiKnowledgeDocs);
      if (data.siteSettings) setDbSettings(data.siteSettings);
    } catch {
      // Starter defaults remain visible in UI
    }
  }, []);

  const refreshStudentData = useCallback(async () => {
    try {
      const data = await apiFetch<StudentStatePayload>('/api/student/state');
      setUserProfile(data.profile || null);
      setEnrolments(Array.isArray(data.enrolments) ? data.enrolments : []);
      setPayments(Array.isArray(data.payments) ? data.payments : []);
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
    } catch {
      // Ignore if unauthenticated or DB offline
    }
  }, []);

  const verifyAdminSession = useCallback(async () => {
    try {
      const me = await apiFetch<{
        token?: string;
        user: AuthUserSession | null;
        profile: UserProfile | null;
        adminRole: AdminRoleType | null;
        adminVerifiedServerSide: boolean;
        adminVerificationSource: string | null;
      }>('/api/auth/me');

      if (me.token) setAuthToken(me.token);
      setUser(me.user);
      setUserProfile(me.profile || null);
      setAdminRole(me.adminRole || null);
      setAdminVerifiedServerSide(Boolean(me.adminVerifiedServerSide));
      setAdminVerificationSource(me.adminVerificationSource || null);
    } catch {
      setUser(null);
      setAdminRole(null);
      setAdminVerifiedServerSide(false);
    }
  }, []);

  // Restore cookie session & load catalog on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await verifyAdminSession();
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [verifyAdminSession]);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog, adminRole]);

  useEffect(() => {
    if (!user) {
      setUserProfile(null);
      setEnrolments([]);
      setPayments([]);
      setNotifications([]);
      return;
    }
    refreshStudentData();
  }, [user, refreshStudentData]);

  // Fetch live channel video feed from @Mamun-h8e1b
  useEffect(() => {
    let active = true;
    fetch('/api/youtube/videos')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.synced || !Array.isArray(data.videos)) return;
        const mapped: YoutubeVideo[] = data.videos
          .filter((v: { youtubeVideoId?: string; title?: string }) => v?.youtubeVideoId && v?.title)
          .map(
            (v: {
              youtubeVideoId: string;
              title: string;
              description?: string;
              thumbnailUrl?: string;
              publishedAt?: string;
              universityTag?: string;
            }) => ({
              id: `yt_${v.youtubeVideoId}`,
              youtubeVideoId: v.youtubeVideoId,
              title: v.title,
              description: v.description || '',
              thumbnailUrl: v.thumbnailUrl || `https://i.ytimg.com/vi/${v.youtubeVideoId}/hqdefault.jpg`,
              publishedAt: v.publishedAt || '',
              universityTag: v.universityTag || 'Admission',
              subjectTag: 'Lecture',
              targetGroup: 'all',
              isFeatured: true,
              isHidden: false,
              source: 'api_sync',
            })
          );
        setLiveFeedVideos(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const seedStarterCatalog = useCallback(async () => {
    if (!adminRole) return;
    setSeeding(true);
    try {
      await apiFetch('/api/admin/seed-catalog', { method: 'POST' });
      await refreshCatalog();
      showToast(
        locale === 'bn'
          ? 'প্রাথমিক কোর্স ও ভর্তি তথ্য সফলভাবে MongoDB ডেটাবেজে সংরক্ষিত হয়েছে!'
          : 'Starter catalog successfully saved to MongoDB!'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to initialize starter catalog.', 'error');
    } finally {
      setSeeding(false);
    }
  }, [adminRole, locale, refreshCatalog, showToast]);

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const signInWithGoogle = useCallback(() => {
    openAuthModal('login');
  }, [openAuthModal]);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local memory even if request fails
    }
    setAuthToken(null);
    setUser(null);
    setUserProfile(null);
    setAdminRole(null);
    setAdminVerifiedServerSide(false);
    setAdminVerificationSource(null);
    setEnrolments([]);
    setPayments([]);
    setNotifications([]);
    showToast(locale === 'bn' ? 'লগআউট সম্পন্ন হয়েছে।' : 'Signed out.');
    if (route === 'admin' || route === 'dashboard') {
      setRoute('home');
    }
  }, [locale, route, showToast]);

  const getIdToken = useCallback(async () => {
    return getAuthToken();
  }, []);

  const saveUserProfile = useCallback(
    async (data: Partial<UserProfile> & { fullName: string; hscGroup: UserProfile['hscGroup']; hscYear: string }) => {
      if (!user) throw new Error('Must be signed in');
      const res = await apiFetch<{ ok: boolean; profile: UserProfile }>('/api/student/profile', {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      if (res.profile) {
        setUserProfile(res.profile);
      }
      showToast(locale === 'bn' ? 'প্রোফাইল আপডেট হয়েছে!' : 'Academic profile saved!');
    },
    [user, locale, showToast]
  );

  const mergedYoutubeVideos = useMemo(() => {
    const validDbVideos = dbVideos.filter((v) => v.youtubeVideoId && v.youtubeVideoId !== 'CHANNEL_PREVIEW');
    const byVideoId = new Map<string, YoutubeVideo>();

    for (const v of validDbVideos) {
      byVideoId.set(v.youtubeVideoId, v);
    }

    const feedSource = liveFeedVideos.length > 0 ? liveFeedVideos : validDbVideos.length === 0 ? INITIAL_VIDEOS : [];
    for (const fv of feedSource) {
      if (!byVideoId.has(fv.youtubeVideoId)) {
        byVideoId.set(fv.youtubeVideoId, fv);
      }
    }

    return Array.from(byVideoId.values()).sort((a, b) =>
      (b.publishedAt || '').localeCompare(a.publishedAt || '')
    );
  }, [dbVideos, liveFeedVideos]);

  const value = useMemo<PlatformContextValue>(
    () => ({
      locale,
      setLocale,
      route,
      selectedCourseSlug,
      selectedUniversitySlug,
      navigate,
      user,
      authLoading,
      userProfile,
      adminRole,
      adminVerifiedServerSide,
      adminVerificationSource,
      verifyAdminSession,
      openAuthModal,
      signInWithGoogle,
      logout,
      getIdToken,
      courses: (dbCourses.length > 0 ? dbCourses : INITIAL_COURSES).filter(
        (c) => c.id !== 'course_science_gst_sust' && c.eligibleGroups.includes('humanities')
      ),
      categories: dbCategories.length > 0 ? dbCategories : INITIAL_CATEGORIES,
      universities: (() => {
        if (dbUniversities.length === 0) return INITIAL_UNIVERSITIES;
        const byId = new Map(dbUniversities.map((u) => [u.id, u]));
        for (const seedUni of INITIAL_UNIVERSITIES) {
          if (!byId.has(seedUni.id)) byId.set(seedUni.id, seedUni);
        }
        return Array.from(byId.values()).sort((a, b) => a.displayOrder - b.displayOrder);
      })(),
      admissionUnits: dbUnits.length > 0 ? dbUnits : INITIAL_ADMISSION_UNITS,
      admissionEvents: dbEvents.length > 0 ? dbEvents : INITIAL_EVENTS,
      examinations: dbExams.length > 0 ? dbExams : INITIAL_EXAMS,
      studyMaterials: dbMaterials.length > 0 ? dbMaterials : INITIAL_MATERIALS,
      notices: dbNotices.length > 0 ? dbNotices : INITIAL_NOTICES,
      youtubeVideos: mergedYoutubeVideos,
      aiKnowledgeDocs: dbAiDocs.length > 0 ? dbAiDocs : INITIAL_AI_DOCS,
      siteSettings: dbSettings
        ? {
            ...dbSettings,
            supportPhone:
              !dbSettings.supportPhone || dbSettings.supportPhone === 'Configure via Admin Settings'
                ? DEFAULT_SUPPORT_PHONE
                : dbSettings.supportPhone,
            whatsappNumber:
              !dbSettings.whatsappNumber || dbSettings.whatsappNumber.trim() === ''
                ? DEFAULT_WHATSAPP_NUMBER
                : dbSettings.whatsappNumber,
            bkashNumber:
              !dbSettings.bkashNumber || dbSettings.bkashNumber.includes('Admin')
                ? DEFAULT_BKASH_NUMBER
                : dbSettings.bkashNumber,
            nagadNumber:
              !dbSettings.nagadNumber || dbSettings.nagadNumber.includes('Admin')
                ? DEFAULT_NAGAD_NUMBER
                : dbSettings.nagadNumber,
            paymentInstructionsEn:
              !dbSettings.paymentInstructionsEn || dbSettings.paymentInstructionsEn.includes('Set active bKash')
                ? INITIAL_SITE_SETTINGS.paymentInstructionsEn
                : dbSettings.paymentInstructionsEn,
            paymentInstructionsBn:
              !dbSettings.paymentInstructionsBn ||
              dbSettings.paymentInstructionsBn.includes('বিকাশ বা নগদ নম্বরে নির্ধারিত কোর্স ফি')
                ? INITIAL_SITE_SETTINGS.paymentInstructionsBn
                : dbSettings.paymentInstructionsBn,
            heroHeadlineEn: dbSettings.heroHeadlineEn || INITIAL_SITE_SETTINGS.heroHeadlineEn,
            heroHeadlineBn: dbSettings.heroHeadlineBn || INITIAL_SITE_SETTINGS.heroHeadlineBn,
            heroSubheadlineEn: dbSettings.heroSubheadlineEn || INITIAL_SITE_SETTINGS.heroSubheadlineEn,
            heroSubheadlineBn: dbSettings.heroSubheadlineBn || INITIAL_SITE_SETTINGS.heroSubheadlineBn,
          }
        : INITIAL_SITE_SETTINGS,
      enrolments,
      payments,
      notifications,
      usingStarterPreview,
      mongoConfigured,
      seeding,
      refreshCatalog,
      refreshStudentData,
      seedStarterCatalog,
      saveUserProfile,
      toast,
      showToast,
    }),
    [
      locale,
      route,
      selectedCourseSlug,
      selectedUniversitySlug,
      navigate,
      user,
      authLoading,
      userProfile,
      adminRole,
      adminVerifiedServerSide,
      adminVerificationSource,
      verifyAdminSession,
      openAuthModal,
      signInWithGoogle,
      logout,
      getIdToken,
      dbCourses,
      dbCategories,
      dbUniversities,
      dbUnits,
      dbEvents,
      dbExams,
      dbMaterials,
      dbNotices,
      mergedYoutubeVideos,
      dbAiDocs,
      dbSettings,
      enrolments,
      payments,
      notifications,
      usingStarterPreview,
      mongoConfigured,
      seeding,
      refreshCatalog,
      refreshStudentData,
      seedStarterCatalog,
      saveUserProfile,
      toast,
      showToast,
    ]
  );

  return (
    <PlatformContext.Provider value={value}>
      {children}
      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        locale={locale}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(payload) => {
          setUser(payload.user);
          setUserProfile(payload.profile || null);
          setAdminRole(payload.adminRole || null);
          setAdminVerifiedServerSide(Boolean(payload.adminVerifiedServerSide));
          setAdminVerificationSource(payload.adminVerificationSource || null);
          refreshCatalog();
        }}
        showToast={showToast}
      />
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
