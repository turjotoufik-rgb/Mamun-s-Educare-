import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleAuthProvider, handleFirestoreError, OperationType } from '../lib/firebase';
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
  INITIAL_MATERIAL_SECRETS,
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

const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'turjotoufik@gmail.com';
const GMAIL_REGEX = /^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/;

interface PlatformContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  route: RouteName;
  selectedCourseSlug: string | null;
  selectedUniversitySlug: string | null;
  navigate: (next: RouteName, opts?: { courseSlug?: string; universitySlug?: string }) => void;

  user: User | null;
  authLoading: boolean;
  userProfile: UserProfile | null;
  adminRole: AdminRoleType | null;
  adminVerifiedServerSide: boolean;
  adminVerificationSource: string | null;
  verifyAdminSession: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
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
  seeding: boolean;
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

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRoleType | null>(null);
  const [adminVerifiedServerSide, setAdminVerifiedServerSide] = useState(false);
  const [adminVerificationSource, setAdminVerificationSource] = useState<string | null>(null);
  const migratedLegacyRef = useRef(false);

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
  const [catalogLoaded, setCatalogLoaded] = useState(false);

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

  const verifyUserAdminStatus = useCallback(async (currentUser: User) => {
    const normalizedEmail = (currentUser.email || '').trim().toLowerCase();
    const isVerifiedGmail = Boolean(currentUser.emailVerified && GMAIL_REGEX.test(normalizedEmail));
    const isBootstrapOwner = normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL && currentUser.emailVerified;

    if (!isVerifiedGmail) {
      setAdminRole(null);
      setAdminVerifiedServerSide(false);
      setAdminVerificationSource(currentUser.emailVerified ? 'non_gmail' : 'unverified');
      return;
    }

    try {
      const idToken = await currentUser.getIdToken();
      const resp = await fetch('/api/auth/verify-admin', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          whitelisted?: boolean;
          role?: AdminRoleType | null;
          emailVerified?: boolean;
          isGmail?: boolean;
          source?: string;
        };
        setAdminVerifiedServerSide(true);
        setAdminVerificationSource(data.source || null);
        if (data.emailVerified && data.isGmail && data.whitelisted && data.role) {
          setAdminRole(data.role);
        } else {
          setAdminRole(null);
        }
        return;
      }
    } catch {
      // Fallback to direct Firestore check only if server verification endpoint is temporarily unreachable
    }

    setAdminVerifiedServerSide(false);
    try {
      if (isBootstrapOwner) {
        setAdminRole('super_admin');
        setAdminVerificationSource('bootstrap_owner');
      } else {
        const adminSnap = await getDoc(doc(db, 'admins', normalizedEmail));
        if (adminSnap.exists()) {
          const data = adminSnap.data();
          setAdminRole((data.role as AdminRoleType) || 'content_admin');
          setAdminVerificationSource('firestore_whitelist');
        } else {
          setAdminRole(null);
          setAdminVerificationSource('none');
        }
      }
    } catch {
      setAdminRole(isBootstrapOwner ? 'super_admin' : null);
      setAdminVerificationSource(isBootstrapOwner ? 'bootstrap_owner' : 'none');
    }
  }, []);

  const verifyAdminSession = useCallback(async () => {
    if (!auth.currentUser) return;
    await verifyUserAdminStatus(auth.currentUser);
  }, [verifyUserAdminStatus]);

  // Firebase Auth listener + Server-Side Token & Gmail Whitelist verification
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setAdminRole(null);
        setAdminVerifiedServerSide(false);
        setAdminVerificationSource(null);
        setUserProfile(null);
        setEnrolments([]);
        setPayments([]);
        setNotifications([]);
        setAuthLoading(false);
        return;
      }

      try {
        await verifyUserAdminStatus(currentUser);
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, [verifyUserAdminStatus]);

  // Subscribe to public/admin catalog collections
  useEffect(() => {
    const isAdm = Boolean(adminRole);

    const unsubCourses = onSnapshot(
      isAdm ? collection(db, 'courses') : query(collection(db, 'courses'), where('isVisible', '==', true)),
      (snap) => {
        setDbCourses(snap.docs.map((d) => d.data() as Course));
        setCatalogLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'courses')
    );

    const unsubCats = onSnapshot(
      isAdm
        ? collection(db, 'course_categories')
        : query(collection(db, 'course_categories'), where('isActive', '==', true)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CourseCategory);
        list.sort((a, b) => a.displayOrder - b.displayOrder);
        setDbCategories(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'course_categories')
    );

    const unsubUnis = onSnapshot(
      isAdm ? collection(db, 'universities') : query(collection(db, 'universities'), where('isVisible', '==', true)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as University);
        list.sort((a, b) => a.displayOrder - b.displayOrder);
        setDbUniversities(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'universities')
    );

    const unsubUnits = onSnapshot(
      isAdm ? collection(db, 'admission_units') : query(collection(db, 'admission_units'), where('isVisible', '==', true)),
      (snap) => setDbUnits(snap.docs.map((d) => d.data() as AdmissionUnit)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'admission_units')
    );

    const unsubEvents = onSnapshot(
      isAdm ? collection(db, 'admission_events') : query(collection(db, 'admission_events'), where('isVisible', '==', true)),
      (snap) => setDbEvents(snap.docs.map((d) => d.data() as AdmissionEvent)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'admission_events')
    );

    const unsubExams = onSnapshot(
      isAdm ? collection(db, 'examinations') : query(collection(db, 'examinations'), where('isVisible', '==', true)),
      (snap) => setDbExams(snap.docs.map((d) => d.data() as Examination)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'examinations')
    );

    const unsubMaterials = onSnapshot(
      isAdm ? collection(db, 'study_materials') : query(collection(db, 'study_materials'), where('isVisible', '==', true)),
      (snap) => setDbMaterials(snap.docs.map((d) => d.data() as StudyMaterial)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'study_materials')
    );

    const unsubNotices = onSnapshot(
      isAdm ? collection(db, 'notices') : query(collection(db, 'notices'), where('isArchived', '==', false)),
      (snap) => setDbNotices(snap.docs.map((d) => d.data() as Notice)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'notices')
    );

    const unsubVideos = onSnapshot(
      isAdm ? collection(db, 'youtube_videos') : query(collection(db, 'youtube_videos'), where('isHidden', '==', false)),
      (snap) => setDbVideos(snap.docs.map((d) => d.data() as YoutubeVideo)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'youtube_videos')
    );

    const unsubAiDocs = onSnapshot(
      isAdm ? collection(db, 'ai_knowledge_docs') : query(collection(db, 'ai_knowledge_docs'), where('isActive', '==', true)),
      (snap) => setDbAiDocs(snap.docs.map((d) => d.data() as AiKnowledgeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'ai_knowledge_docs')
    );

    const unsubSettings = onSnapshot(
      doc(db, 'site_settings', 'default'),
      (snap) => {
        if (snap.exists()) {
          setDbSettings(snap.data() as SiteSetting);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'site_settings/default')
    );

    return () => {
      unsubCourses();
      unsubCats();
      unsubUnis();
      unsubUnits();
      unsubEvents();
      unsubExams();
      unsubMaterials();
      unsubNotices();
      unsubVideos();
      unsubAiDocs();
      unsubSettings();
    };
  }, [adminRole]);

  // Fetch live channel video feed from @Mamun-h8e1b automatically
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
      .catch(() => {
        // Fallback videos from INITIAL_VIDEOS or Firestore remain available
      });
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to authenticated user profile, enrolments, payments, notifications
  useEffect(() => {
    if (!user || !user.emailVerified) return;

    const unsubProfile = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        } else {
          setUserProfile(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`)
    );

    const isAdm = Boolean(adminRole);

    const unsubEnrolments = onSnapshot(
      isAdm ? collection(db, 'enrolments') : query(collection(db, 'enrolments'), where('userId', '==', user.uid)),
      (snap) => setEnrolments(snap.docs.map((d) => d.data() as Enrolment)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'enrolments')
    );

    const unsubPayments = onSnapshot(
      isAdm ? collection(db, 'payments') : query(collection(db, 'payments'), where('userId', '==', user.uid)),
      (snap) => setPayments(snap.docs.map((d) => d.data() as Payment)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
    );

    const unsubNotifs = onSnapshot(
      isAdm
        ? collection(db, 'notifications')
        : query(collection(db, 'notifications'), where('userId', 'in', [user.uid, 'broadcast'])),
      (snap) => setNotifications(snap.docs.map((d) => d.data() as PlatformNotification)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubProfile();
      unsubEnrolments();
      unsubPayments();
      unsubNotifs();
    };
  }, [user, adminRole]);

  const seedStarterCatalog = useCallback(async () => {
    if (!adminRole) return;
    setSeeding(true);
    try {
      const [existingCoursesSnap, existingMaterialsSnap] = await Promise.all([
        getDocs(collection(db, 'courses')),
        getDocs(collection(db, 'study_materials')),
      ]);

      const existingCourseCreatedAt = new Map<string, unknown>();
      existingCoursesSnap.forEach((docSnap) => {
        const createdAt = docSnap.data()?.createdAt;
        if (createdAt) {
          existingCourseCreatedAt.set(docSnap.id, createdAt);
        }
      });

      const existingMaterialCreatedAt = new Map<string, unknown>();
      existingMaterialsSnap.forEach((docSnap) => {
        const createdAt = docSnap.data()?.createdAt;
        if (createdAt) {
          existingMaterialCreatedAt.set(docSnap.id, createdAt);
        }
      });

      const batch = writeBatch(db);
      const now = serverTimestamp();

      batch.set(doc(db, 'site_settings', 'default'), {
        ...INITIAL_SITE_SETTINGS,
        updatedAt: now,
      });

      for (const cat of INITIAL_CATEGORIES) {
        batch.set(doc(db, 'course_categories', cat.id), cat);
      }

      for (const course of INITIAL_COURSES) {
        const preservedCreatedAt = existingCourseCreatedAt.get(course.id);
        batch.set(doc(db, 'courses', course.id), {
          ...course,
          createdAt: preservedCreatedAt || now,
          updatedAt: now,
        });
      }

      for (const uni of INITIAL_UNIVERSITIES) {
        batch.set(doc(db, 'universities', uni.id), uni);
      }

      for (const unit of INITIAL_ADMISSION_UNITS) {
        batch.set(doc(db, 'admission_units', unit.id), unit);
      }

      for (const evt of INITIAL_EVENTS) {
        batch.set(doc(db, 'admission_events', evt.id), evt);
      }

      for (const exam of INITIAL_EXAMS) {
        batch.set(doc(db, 'examinations', exam.id), exam);
      }

      for (const mat of INITIAL_MATERIALS) {
        const preservedCreatedAt = existingMaterialCreatedAt.get(mat.id);
        batch.set(doc(db, 'study_materials', mat.id), {
          ...mat,
          createdAt: preservedCreatedAt || now,
        });
      }

      for (const sec of INITIAL_MATERIAL_SECRETS) {
        batch.set(doc(db, 'material_secrets', sec.id), sec);
      }

      for (const notice of INITIAL_NOTICES) {
        batch.set(doc(db, 'notices', notice.id), {
          ...notice,
          publishedAt: now,
        });
      }

      batch.delete(doc(db, 'courses', 'course_science_gst_sust'));
      batch.delete(doc(db, 'courses', 'course_combined_du_gst'));
      batch.delete(doc(db, 'course_categories', 'cat_humanities'));
      batch.delete(doc(db, 'course_categories', 'cat_combined'));
      batch.delete(doc(db, 'youtube_videos', 'vid_channel_intro'));
      for (const vid of INITIAL_VIDEOS) {
        batch.set(doc(db, 'youtube_videos', vid.id), vid);
      }

      for (const aiDoc of INITIAL_AI_DOCS) {
        batch.set(doc(db, 'ai_knowledge_docs', aiDoc.id), {
          ...aiDoc,
          updatedAt: now,
        });
      }

      await batch.commit();
      showToast(
        locale === 'bn'
          ? 'প্রাথমিক কোর্স ও ভর্তি তথ্য সফলভাবে ডেটাবেজে সংরক্ষিত হয়েছে!'
          : 'Starter catalog successfully saved to database!'
      );
    } catch (error) {
      showToast('Failed to initialize starter catalog.', 'error');
      handleFirestoreError(error, OperationType.WRITE, 'starter_catalog');
    } finally {
      setSeeding(false);
    }
  }, [adminRole, locale, showToast]);

  const hasLegacyStarterCatalog = useMemo(
    () =>
      dbCourses.length > 0 &&
      dbCourses.some((c) => c.id === 'course_combined_du_gst') &&
      !dbCourses.some((c) => c.id === 'course_target_publician_bundle'),
    [dbCourses]
  );

  // Auto-initialize or upgrade legacy starter catalog once when an Admin logs in
  useEffect(() => {
    if (
      catalogLoaded &&
      adminRole &&
      !seeding &&
      (dbCourses.length === 0 || (hasLegacyStarterCatalog && !migratedLegacyRef.current))
    ) {
      migratedLegacyRef.current = true;
      seedStarterCatalog();
    }
  }, [catalogLoaded, adminRole, dbCourses.length, hasLegacyStarterCatalog, seeding, seedStarterCatalog]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
      showToast(locale === 'bn' ? 'সফলভাবে লগইন সম্পন্ন হয়েছে।' : 'Signed in successfully.');
    } catch (err) {
      console.error('Sign in failed:', err);
      showToast(locale === 'bn' ? 'লগইন সম্পন্ন করা যায়নি।' : 'Sign in failed.', 'error');
    }
  }, [locale, showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast(locale === 'bn' ? 'লগআউট সম্পন্ন হয়েছে।' : 'Signed out.');
    if (route === 'admin' || route === 'dashboard') {
      setRoute('home');
    }
  }, [locale, route, showToast]);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const saveUserProfile = useCallback(
    async (data: Partial<UserProfile> & { fullName: string; hscGroup: UserProfile['hscGroup']; hscYear: string }) => {
      if (!user) throw new Error('Must be signed in');
      const ref = doc(db, 'users', user.uid);
      const existingSnap = await getDoc(ref);
      const now = serverTimestamp();

      const payload: Record<string, unknown> = {
        uid: user.uid,
        email: user.email || '',
        fullName: data.fullName.trim().slice(0, 120),
        hscGroup: data.hscGroup,
        hscYear: data.hscYear.trim().slice(0, 10),
        updatedAt: now,
        createdAt: existingSnap.exists() ? existingSnap.data().createdAt : now,
      };

      if (data.phone) payload.phone = data.phone.trim().slice(0, 30);
      if (data.sscYear) payload.sscYear = data.sscYear.trim().slice(0, 10);
      if (typeof data.sscGpa === 'number' && !Number.isNaN(data.sscGpa)) payload.sscGpa = data.sscGpa;
      if (typeof data.hscGpa === 'number' && !Number.isNaN(data.hscGpa)) payload.hscGpa = data.hscGpa;
      if (data.educationBoard) payload.educationBoard = data.educationBoard.trim().slice(0, 60);
      if (Array.isArray(data.targetUniversities)) payload.targetUniversities = data.targetUniversities.slice(0, 15);
      if (Array.isArray(data.preferredUnits)) payload.preferredUnits = data.preferredUnits.slice(0, 15);
      if (data.academicInterests) payload.academicInterests = data.academicInterests.trim().slice(0, 400);

      try {
        await setDoc(ref, payload);
        showToast(locale === 'bn' ? 'প্রোফাইল আপডেট হয়েছে!' : 'Academic profile saved!');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    },
    [user, locale, showToast]
  );

  const usingStarterPreview = catalogLoaded && dbCourses.length === 0;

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
      signInWithGoogle,
      logout,
      getIdToken,
      courses: (
        dbCourses.length > 0 && !hasLegacyStarterCatalog ? dbCourses : INITIAL_COURSES
      )
        .filter((c) => c.id !== 'course_science_gst_sust' && c.eligibleGroups.includes('humanities'))
        .map((c) => {
          const seedMatch = INITIAL_COURSES.find((sc) => sc.id === c.id);
          if (!seedMatch) return c;
          const usesOldAsset =
            !c.thumbnailUrl ||
            c.thumbnailUrl.includes('hero_academy_campus_') ||
            c.thumbnailUrl.includes('course_chittagong_unit_') ||
            c.thumbnailUrl.includes('course_rajshahi_unit_') ||
            c.thumbnailUrl.includes('campus_du_curzon_hall_') ||
            c.thumbnailUrl.includes('course_dhaka_combined_');
          return usesOldAsset
            ? {
                ...c,
                thumbnailUrl: seedMatch.thumbnailUrl,
                posterUrl: seedMatch.posterUrl,
              }
            : c;
        }),
      categories:
        dbCategories.length > 0 && !hasLegacyStarterCatalog ? dbCategories : INITIAL_CATEGORIES,
      universities: (() => {
        if (dbUniversities.length === 0) return INITIAL_UNIVERSITIES;
        const byId = new Map(dbUniversities.map((u) => [u.id, u]));
        for (const seedUni of INITIAL_UNIVERSITIES) {
          if (!byId.has(seedUni.id)) {
            byId.set(seedUni.id, seedUni);
          }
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
            heroHeadlineEn: hasLegacyStarterCatalog
              ? INITIAL_SITE_SETTINGS.heroHeadlineEn
              : dbSettings.heroHeadlineEn || INITIAL_SITE_SETTINGS.heroHeadlineEn,
            heroHeadlineBn: hasLegacyStarterCatalog
              ? INITIAL_SITE_SETTINGS.heroHeadlineBn
              : dbSettings.heroHeadlineBn || INITIAL_SITE_SETTINGS.heroHeadlineBn,
            heroSubheadlineEn: hasLegacyStarterCatalog
              ? INITIAL_SITE_SETTINGS.heroSubheadlineEn
              : dbSettings.heroSubheadlineEn || INITIAL_SITE_SETTINGS.heroSubheadlineEn,
            heroSubheadlineBn: hasLegacyStarterCatalog
              ? INITIAL_SITE_SETTINGS.heroSubheadlineBn
              : dbSettings.heroSubheadlineBn || INITIAL_SITE_SETTINGS.heroSubheadlineBn,
          }
        : INITIAL_SITE_SETTINGS,
      enrolments,
      payments,
      notifications,
      usingStarterPreview,
      seeding,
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
      signInWithGoogle,
      logout,
      getIdToken,
      dbCourses,
      hasLegacyStarterCatalog,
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
      seeding,
      seedStarterCatalog,
      saveUserProfile,
      toast,
      showToast,
    ]
  );

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
