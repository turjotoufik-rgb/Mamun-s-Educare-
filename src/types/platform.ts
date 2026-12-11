export type Locale = 'bn' | 'en';
export type HscGroup = 'science' | 'humanities' | 'business';
export type AdminRoleType = 'super_admin' | 'content_admin';
export type AiModelChoice =
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';

export type AiSessionMode =
  | 'chat'
  | 'doc_analysis'
  | 'deep_research'
  | 'voice'
  | 'translate'
  | 'semantic_search';

export interface SavedAiSession {
  id: string;
  userId: string;
  mode: AiSessionMode;
  title: string;
  summary: string;
  model?: string;
  metadataJson?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CampusLocation {
  id: string;
  universityId: string;
  shortCode: string;
  nameEn: string;
  nameBn: string;
  cityEn: string;
  cityBn: string;
  address: string;
  lat: number;
  lng: number;
  unitsLabel: string;
  officialPortal: string;
  transitTipEn: string;
  transitTipBn: string;
}

export type RouteName =
  | 'home'
  | 'courses'
  | 'course-detail'
  | 'admission-hub'
  | 'ai-lab'
  | 'exams'
  | 'materials'
  | 'videos'
  | 'notices'
  | 'about'
  | 'contact'
  | 'dashboard'
  | 'admin';

export interface AdminRole {
  uid?: string;
  email: string;
  role: AdminRoleType;
  fullName?: string;
  addedByEmail?: string;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  phone?: string;
  hscGroup: HscGroup;
  hscYear: string;
  sscYear?: string;
  sscGpa?: number;
  hscGpa?: number;
  educationBoard?: string;
  targetUniversities?: string[];
  preferredUnits?: string[];
  academicInterests?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourseCategory {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  displayOrder: number;
  isActive: boolean;
}

export interface CourseFaq {
  question: string;
  answer: string;
}

export interface Course {
  id: string;
  categoryId: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  descriptionEn?: string;
  descriptionBn?: string;
  university: string;
  unit: string;
  eligibleGroups: HscGroup[];
  durationLabel?: string;
  startDate?: string;
  endDate?: string;
  originalPrice: number;
  discountedPrice: number;
  posterUrl?: string;
  thumbnailUrl?: string;
  curriculum?: string[];
  examSummary?: string;
  mentorshipInfo?: string;
  classSchedule?: string;
  instructorName?: string;
  enrolmentStatus: 'open' | 'closed' | 'upcoming';
  isVisible: boolean;
  isFeatured: boolean;
  courseNotice?: string;
  faqs?: CourseFaq[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Enrolment {
  id: string;
  userId: string;
  studentName?: string;
  studentEmail?: string;
  courseId: string;
  courseTitle?: string;
  status: 'pending' | 'active' | 'suspended' | 'cancelled';
  progressPercent: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Payment {
  id: string;
  userId: string;
  studentName?: string;
  studentEmail?: string;
  courseId: string;
  courseTitle?: string;
  enrolmentId: string;
  transactionId: string;
  method: 'bkash_manual' | 'nagad_manual' | 'sslcommerz' | 'aamarpay';
  amount: number;
  currency: string;
  senderPhone?: string;
  status: 'pending' | 'verified' | 'failed' | 'cancelled';
  adminNotes?: string;
  verifiedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface University {
  id: string;
  slug: string;
  shortCode: string;
  nameEn: string;
  nameBn: string;
  introEn?: string;
  introBn?: string;
  officialWebsiteUrl: string;
  isVisible: boolean;
  displayOrder: number;
}

export interface AdmissionUnit {
  id: string;
  universityId: string;
  universityName?: string;
  academicSession: string;
  unitNameEn: string;
  unitNameBn: string;
  eligibleGroups: HscGroup[];
  minSscGpa?: number;
  minHscGpa?: number;
  minTotalGpa?: number;
  subjectRequirements?: string;
  applicationProcedure?: string;
  applicationDeadline?: string;
  admitCardDate?: string;
  examDate?: string;
  examFormat?: string;
  marksDistribution?: string;
  syllabusSummary?: string;
  resultDate?: string;
  circularUrl: string;
  officialApplyUrl?: string;
  lastVerifiedDate: string;
  officialNotes?: string;
  guidanceNotes?: string;
  isVisible: boolean;
}

export interface AdmissionEvent {
  id: string;
  universityNameEn: string;
  universityNameBn: string;
  unitName: string;
  eventType: 'exam' | 'application_deadline' | 'admit_card' | 'result';
  eventIsoDhaka: string;
  targetGroup?: 'all' | HscGroup;
  officialSourceUrl?: string;
  isFeatured: boolean;
  isVisible: boolean;
  isCompleted: boolean;
}

export interface Examination {
  id: string;
  courseId: string;
  titleEn: string;
  titleBn: string;
  universityUnit: string;
  targetGroup: 'all' | HscGroup;
  examDate: string;
  startTime: string;
  durationMinutes: number;
  instructionsEn?: string;
  instructionsBn?: string;
  externalLink: string;
  resultLink?: string;
  resultPublishDate?: string;
  status: 'upcoming' | 'ongoing' | 'completed';
  isFree: boolean;
  isVisible: boolean;
}

export interface StudyMaterial {
  id: string;
  courseId: string;
  titleEn: string;
  titleBn: string;
  materialType: 'pdf' | 'notes' | 'guideline';
  targetGroup: 'all' | HscGroup;
  universityTag?: string;
  publicUrl?: string;
  isFree: boolean;
  isVisible: boolean;
  createdAt?: unknown;
}

export interface MaterialSecret {
  id: string;
  courseId: string;
  downloadUrl: string;
  notesSummary?: string;
}

export interface Notice {
  id: string;
  titleEn: string;
  titleBn: string;
  bodyEn: string;
  bodyBn: string;
  category: 'admission' | 'course' | 'exam' | 'general';
  targetGroup: 'all' | HscGroup;
  attachmentUrl?: string;
  isFeatured: boolean;
  isArchived: boolean;
  publishedAt?: unknown;
}

export interface YoutubeVideo {
  id: string;
  youtubeVideoId: string;
  title: string;
  description?: string;
  thumbnailUrl: string;
  publishedAt: string;
  universityTag?: string;
  subjectTag?: string;
  targetGroup: 'all' | HscGroup;
  isFeatured: boolean;
  isHidden: boolean;
  source: 'api_sync' | 'manual';
}

export interface PlatformNotification {
  id: string;
  userId: string;
  titleEn: string;
  titleBn: string;
  messageEn: string;
  messageBn: string;
  type: 'enrolment' | 'payment' | 'exam' | 'material' | 'admission';
  linkUrl?: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface AiKnowledgeDoc {
  id: string;
  title: string;
  category: 'admission' | 'course' | 'faq' | 'website_guide';
  sourceUrl?: string;
  content: string;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface SiteSetting {
  id: string;
  supportPhone?: string;
  whatsappNumber?: string;
  contactEmail?: string;
  facebookUrl?: string;
  bkashNumber?: string;
  nagadNumber?: string;
  paymentInstructionsEn?: string;
  paymentInstructionsBn?: string;
  heroHeadlineEn?: string;
  heroHeadlineBn?: string;
  heroSubheadlineEn?: string;
  heroSubheadlineBn?: string;
  instructorName: string;
  instructorBioEn?: string;
  instructorBioBn?: string;
  instructorPhotoUrl?: string;
  aiSystemGuidance?: string;
  aiDailyLimitPerUser: number;
  updatedAt?: unknown;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'new' | 'resolved';
  createdAt?: unknown;
}
