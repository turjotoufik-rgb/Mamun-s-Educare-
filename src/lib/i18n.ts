import type { HscGroup, Locale } from '../types/platform';

export const GROUP_LABELS: Record<HscGroup, { bn: string; en: string }> = {
  science: { bn: 'বিজ্ঞান', en: 'Science' },
  humanities: { bn: 'মানবিক', en: 'Humanities' },
  business: { bn: 'ব্যবসায় শিক্ষা', en: 'Business Studies' },
};

export const UI_COPY = {
  bn: {
    brand: "Mamun's EduCare",
    navCourses: 'কোর্সসমূহ',
    navAdmission: 'ভর্তি তথ্য',
    navExams: 'পরীক্ষা ও রিসোর্স',
    navVideos: 'ইউটিউব ক্লাস',
    navAiLab: 'এআই স্টাডি ল্যাব',
    navNotices: 'নোটিশ',
    navDashboard: 'ড্যাশবোর্ড',
    navAdmin: 'অ্যাডমিন প্যানেল',
    signIn: 'লগইন / শুরু করুন',
    signOut: 'লগআউট',
    exploreCourses: 'কোর্সগুলো দেখুন',
    openAdmissionHub: 'ভর্তি তথ্য হাব',
    featuredCourses: 'সেরা ও আপনার উপযোগী কোর্স',
    recommendedForYou: 'আপনার বিভাগ অনুযায়ী বাছাইকৃত',
    allGroups: 'সকল বিভাগ',
    upcomingCountdowns: 'আসন্ন ভর্তি পরীক্ষার কাউন্টডাউন (ঢাকা সময়)',
    days: 'দিন',
    hours: 'ঘণ্টা',
    minutes: 'মিনিট',
    seconds: 'সেকেন্ড',
    latestVideos: 'সাম্প্রতিক ইউটিউব ক্লাস',
    watchOnYoutube: 'ইউটিউবে দেখুন',
    urgentNotices: 'গুরুত্বপূর্ণ ভর্তি নোটিশ',
    instructorSpotlight: 'পরিচালক ও মেন্টর পরিচিতি',
    studentOutcomes: 'শিক্ষার্থীদের সাফল্য ও অভিজ্ঞতা',
    askAiAssistant: 'এআই ভর্তি সহায়ক',
    enrolNow: 'এখনই ভর্তি হোন',
    viewDetails: 'বিস্তারিত দেখুন',
    verifiedInfoBadge: 'অফিশিয়াল তথ্য যাচাইকৃত',
    generalGuidanceBadge: 'সাধারণ প্রস্তুতি নির্দেশনা',
    lastVerified: 'সর্বশেষ যাচাই',
    noDataYet: 'কোনো তথ্য এখনো যুক্ত করা হয়নি।',
  },
  en: {
    brand: "Mamun's EduCare",
    navCourses: 'Courses',
    navAdmission: 'Admission Hub',
    navExams: 'Exams & PDFs',
    navVideos: 'YouTube Classes',
    navAiLab: 'AI Study Lab',
    navNotices: 'Notices',
    navDashboard: 'Student Portal',
    navAdmin: 'Admin Console',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    exploreCourses: 'Explore Courses',
    openAdmissionHub: 'Admission Hub',
    featuredCourses: 'Featured & Recommended Batches',
    recommendedForYou: 'Tailored to Your HSC Group',
    allGroups: 'All Groups',
    upcomingCountdowns: 'Upcoming Admission Countdowns (Asia/Dhaka)',
    days: 'Days',
    hours: 'Hours',
    minutes: 'Mins',
    seconds: 'Secs',
    latestVideos: 'Latest YouTube Lectures',
    watchOnYoutube: 'Watch on YouTube',
    urgentNotices: 'Admission Notices & Circulars',
    instructorSpotlight: 'Meet Your Instructor',
    studentOutcomes: 'Student Outcomes & Testimonials',
    askAiAssistant: 'AI Admission Assistant',
    enrolNow: 'Enrol Now',
    viewDetails: 'View Details',
    verifiedInfoBadge: 'Official Verified Record',
    generalGuidanceBadge: 'General Guidance',
    lastVerified: 'Last Verified',
    noDataYet: 'No records available yet.',
  },
} as const;

export function t(locale: Locale) {
  return UI_COPY[locale];
}

export function formatCurrencyBdt(amount: number): string {
  return `৳${Number(amount || 0).toLocaleString('en-US')}`;
}

export function formatDhakaDate(isoString?: string): string {
  if (!isoString) return 'TBA';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function getCountdownParts(targetIsoDhaka: string, nowMs: number) {
  const targetMs = new Date(targetIsoDhaka).getTime();
  if (Number.isNaN(targetMs) || targetMs <= nowMs) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const diff = Math.floor((targetMs - nowMs) / 1000);
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;
  return { expired: false, days, hours, minutes, seconds };
}

export function safeExternalUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed, 'https://placeholder.local');
    if (trimmed.startsWith('/')) return trimmed;
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

