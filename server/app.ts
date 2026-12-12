import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express, { Express, Request, Response } from 'express';
import multer from 'multer';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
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
} from '../src/lib/seedData';
import {
  AuthedRequest,
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  clearSessionCookie,
  hashPassword,
  isValidEmailAddress,
  isValidGmailAddress,
  normalizeEmail,
  optionalAuth,
  requireAdmin,
  requireSuperAdmin,
  requireVerifiedAuth,
  resolveAdminVerification,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from './auth';
import {
  getMongoDb,
  isMongoConfigured,
  isValidId,
  sanitizeString,
  seedDatabaseCatalog,
  stripMongoId,
  stripMongoIds,
} from './mongo';

// Module-scope GoogleGenAI singletons (refresh automatically if env key changes)
let standardAiClient: GoogleGenAI | null = null;
let standardAiKey = '';
export function getAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY || '';
  if (!key) return null;
  if (!standardAiClient || standardAiKey !== key) {
    standardAiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    standardAiKey = key;
  }
  return standardAiClient;
}

// Live API & voices.list require v1beta explicitly in @google/genai 3.x
let liveAiClient: GoogleGenAI | null = null;
let liveAiKey = '';
export function getLiveAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY || '';
  if (!key) return null;
  if (!liveAiClient || liveAiKey !== key) {
    liveAiClient = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    liveAiKey = key;
  }
  return liveAiClient;
}

export function parseGeminiError(error: unknown): { status: number; message: string; isPaidOrQuota: boolean } {
  const errObj = error as { status?: number; code?: number; message?: string };
  const rawMsg = errObj?.message || (error instanceof Error ? error.message : 'AI request failed.');
  const lower = rawMsg.toLowerCase();
  const status =
    typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
      ? errObj.status
      : lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')
      ? 429
      : lower.includes('403') || lower.includes('permission') || lower.includes('billing') || lower.includes('paid')
      ? 403
      : lower.includes('401') || lower.includes('api key')
      ? 401
      : 500;
  const isPaidOrQuota =
    status === 403 ||
    status === 429 ||
    lower.includes('billing') ||
    lower.includes('quota') ||
    lower.includes('paid');
  return { status, message: rawMsg, isPaidOrQuota };
}

const aiDailyUsage = new Map<string, number>();
const embedCorpusCache = new Map<string, number[]>();

function getTodayDhaka(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

const DOC_EXTENSION_MIME_MAP: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

const ALLOWED_DOC_MIMES = new Set(Object.values(DOC_EXTENSION_MIME_MAP));

const ALLOWED_CHAT_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-4-neon',
  'gemini-4-carbon',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

interface YoutubeCache {
  fetchedAt: number;
  channelTitle: string;
  videos: Array<{
    youtubeVideoId: string;
    title: string;
    description: string;
    thumbnailUrl: string;
    publishedAt: string;
    universityTag?: string;
  }>;
}

let youtubeCache: YoutubeCache | null = null;
const thumbCache = new Map<string, { buf: Buffer; contentType: string; cachedAt: number }>();

const resolvedHandleCache: Record<string, string> = {
  'mamun-h8e1b': 'UCFv_KnXcsPuzcG449MaMD9w',
};

const decodeXml = (str: string) =>
  str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");

const inferUniTag = (text: string): string => {
  const t = text.toLowerCase();
  const tags: string[] = [];
  if (/\bdu\b|dhaka university|ঢাবি|ঢাকা বিশ্ব/.test(t)) tags.push('DU');
  if (/\bcu\b|chittagong university|চবি|চট্টগ্রাম বিশ্ব/.test(t)) tags.push('CU');
  if (/\bru\b|rajshahi university|রাবি|রাজশাহী বিশ্ব/.test(t)) tags.push('RU');
  if (/\bju\b|jahangirnagar|জাবি/.test(t)) tags.push('JU');
  if (/\bgst\b|গুচ্ছ/.test(t)) tags.push('GST');
  return tags.length > 0 ? tags.join(' · ') : 'Admission';
};

async function resolveYoutubeChannelId(handle: string): Promise<string | null> {
  const key = handle.toLowerCase();
  try {
    const resp = await fetch(`https://www.youtube.com/@${encodeURIComponent(handle)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (resp.ok) {
      const html = await resp.text();
      const match =
        html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/) ||
        html.match(/"channelId":"(UC[a-zA-Z0-9_-]{22})"/) ||
        html.match(/channel\/(UC[a-zA-Z0-9_-]{22})/);
      if (match?.[1]) {
        resolvedHandleCache[key] = match[1];
        return match[1];
      }
    }
  } catch {
    // Fall through to cached channel ID
  }
  return resolvedHandleCache[key] || null;
}

function sanitizeUserDoc(doc: Record<string, unknown> | null) {
  if (!doc) return null;
  const clean = stripMongoId(doc);
  if (!clean) return null;
  delete (clean as { passwordHash?: unknown }).passwordHash;
  return clean;
}

function mongoMissingResponse(res: Response) {
  return res.status(503).json({
    error: 'MongoDB is not connected. Set MONGODB_URI in server environment variables / Secrets.',
    mongoConfigured: false,
  });
}

function sanitizeHttpUrl(raw: unknown): string {
  const str = sanitizeString(raw, 500);
  if (!str) return '';
  if (str.startsWith('/')) return str;
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Health Check
  app.get('/api/health', async (_req, res) => {
    const configured = isMongoConfigured();
    let dbConnected = false;
    if (configured) {
      try {
        const db = await getMongoDb();
        await db.command({ ping: 1 });
        dbConnected = true;
      } catch {
        dbConnected = false;
      }
    }
    res.json({
      ok: true,
      service: "Mamun's EduCare API",
      database: 'mongodb',
      mongoConfigured: configured,
      dbConnected,
    });
  });

  // --- Authentication Routes (MongoDB + scrypt + HMAC JWT/Cookie) ---

  app.get('/api/auth/admin-setup-status', async (_req, res) => {
    if (!isMongoConfigured()) {
      return res.json({
        mongoConfigured: false,
        superAdminClaimed: false,
        bootstrapPasscodeRequired: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()),
        ownerEmail: BOOTSTRAP_SUPER_ADMIN_EMAIL,
      });
    }
    try {
      const db = await getMongoDb();
      const owner = await db.collection('users').findOne(
        { email: BOOTSTRAP_SUPER_ADMIN_EMAIL },
        { projection: { uid: 1 } }
      );
      return res.json({
        mongoConfigured: true,
        superAdminClaimed: Boolean(owner),
        bootstrapPasscodeRequired: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()),
        ownerEmail: BOOTSTRAP_SUPER_ADMIN_EMAIL,
      });
    } catch (err) {
      return res.status(503).json({
        mongoConfigured: true,
        error: err instanceof Error ? err.message : 'Unable to query database.',
      });
    }
  });

  app.post('/api/auth/claim-super-admin', async (req: Request, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    try {
      const db = await getMongoDb();
      const email = normalizeEmail(req.body?.email || BOOTSTRAP_SUPER_ADMIN_EMAIL);
      if (email !== BOOTSTRAP_SUPER_ADMIN_EMAIL) {
        return res.status(403).json({
          error: `Only ${BOOTSTRAP_SUPER_ADMIN_EMAIL} can claim the protected Super Admin account.`,
        });
      }

      const existing = await db.collection('users').findOne({ email: BOOTSTRAP_SUPER_ADMIN_EMAIL });
      if (existing) {
        return res.status(409).json({
          error: 'Super Admin account is already claimed. Please sign in with your password.',
        });
      }

      const expectedPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
      if (expectedPasscode) {
        const providedPasscode = sanitizeString(req.body?.bootstrapPasscode, 128);
        const a = Buffer.from(providedPasscode);
        const b = Buffer.from(expectedPasscode);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          return res.status(403).json({ error: 'Invalid Admin Bootstrap Passcode.' });
        }
      }

      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      }

      const fullName = sanitizeString(req.body?.fullName, 120) || 'Mamun Sir (Super Admin)';
      const nowIso = new Date().toISOString();
      const uid = `owner_${crypto.randomBytes(8).toString('hex')}`;
      const passwordHash = await hashPassword(password);

      const userDoc = {
        uid,
        email: BOOTSTRAP_SUPER_ADMIN_EMAIL,
        displayName: fullName,
        fullName,
        emailVerified: true,
        hscGroup: 'humanities',
        hscYear: '2026',
        targetUniversities: ['DU', 'CU', 'RU', 'JU', 'GST'],
        preferredUnits: ['B Unit', 'D Unit'],
        passwordHash,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await db.collection('users').insertOne(userDoc);
      await seedDatabaseCatalog(db, false);

      const authUser = {
        uid,
        email: BOOTSTRAP_SUPER_ADMIN_EMAIL,
        displayName: fullName,
        emailVerified: true,
      };
      const token = signSessionToken(authUser);
      setSessionCookie(req, res, token);

      const verification = await resolveAdminVerification({
        ...authUser,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      });

      return res.status(201).json({
        token,
        user: authUser,
        profile: sanitizeUserDoc(userDoc),
        adminRole: verification.role,
        adminVerifiedServerSide: true,
        adminVerificationSource: verification.source,
      });
    } catch (err) {
      console.error('Claim super admin error:', err);
      return res.status(500).json({ error: 'Failed to initialize Super Admin account.' });
    }
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    try {
      const db = await getMongoDb();
      const email = normalizeEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const fullName = sanitizeString(req.body?.fullName, 120);
      const phone = sanitizeString(req.body?.phone, 30);
      const hscYear = sanitizeString(req.body?.hscYear, 10) || '2026';
      const inviteCode = sanitizeString(req.body?.inviteCode, 32).toUpperCase();

      if (!isValidEmailAddress(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (email === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
        return res.status(403).json({
          error: 'This owner email cannot use student registration. Use Super Admin Setup or Sign In.',
        });
      }
      if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      }
      if (fullName.length < 2) {
        return res.status(400).json({ error: 'Please enter your full name.' });
      }

      const existingUser = await db.collection('users').findOne({ email });
      if (existingUser) {
        return res.status(409).json({
          error: 'An account with this email already exists. Please sign in instead.',
        });
      }

      // Guard pre-whitelisted admin emails from unauthorized self-registration
      const adminEntry = await db.collection('admins').findOne({ email });
      if (adminEntry?.inviteCode) {
        if (!inviteCode || inviteCode !== String(adminEntry.inviteCode).toUpperCase()) {
          return res.status(403).json({
            error: 'This email is pre-authorized as an Admin. Enter the Admin Invite Code provided by the Super Admin.',
          });
        }
        await db.collection('admins').updateOne({ email }, { $unset: { inviteCode: '' }, $set: { claimedAt: new Date().toISOString() } });
      }

      const nowIso = new Date().toISOString();
      const uid = `stu_${crypto.randomBytes(10).toString('hex')}`;
      const passwordHash = await hashPassword(password);

      const userDoc = {
        uid,
        email,
        displayName: fullName,
        fullName,
        phone,
        emailVerified: true,
        hscGroup: 'humanities',
        hscYear,
        targetUniversities: ['DU', 'CU', 'RU'],
        preferredUnits: ['B Unit', 'D Unit'],
        passwordHash,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await db.collection('users').insertOne(userDoc);

      const authUser = {
        uid,
        email,
        displayName: fullName,
        emailVerified: true,
      };
      const token = signSessionToken(authUser);
      setSessionCookie(req, res, token);

      const verification = await resolveAdminVerification({
        ...authUser,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      });

      return res.status(201).json({
        token,
        user: authUser,
        profile: sanitizeUserDoc(userDoc),
        adminRole: verification.role,
        adminVerifiedServerSide: true,
        adminVerificationSource: verification.source,
      });
    } catch (err) {
      console.error('Register error:', err);
      return res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    try {
      const db = await getMongoDb();
      const email = normalizeEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!isValidEmailAddress(email) || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const userDoc = await db.collection('users').findOne({ email });
      if (!userDoc || typeof userDoc.passwordHash !== 'string') {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const ok = await verifyPassword(password, userDoc.passwordHash);
      if (!ok) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const authUser = {
        uid: String(userDoc.uid),
        email: String(userDoc.email),
        displayName: String(userDoc.fullName || userDoc.displayName || 'Student'),
        emailVerified: userDoc.emailVerified !== false,
      };
      const token = signSessionToken(authUser);
      setSessionCookie(req, res, token);

      const verification = await resolveAdminVerification({
        ...authUser,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      });

      return res.json({
        token,
        user: authUser,
        profile: sanitizeUserDoc(userDoc as Record<string, unknown>),
        adminRole: verification.role,
        adminVerifiedServerSide: true,
        adminVerificationSource: verification.source,
      });
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Sign in failed. Please try again.' });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  app.get('/api/auth/me', optionalAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authUser) {
      return res.json({
        user: null,
        profile: null,
        adminRole: null,
        adminVerifiedServerSide: false,
        adminVerificationSource: null,
      });
    }

    let profile: Record<string, unknown> | null = null;
    if (isMongoConfigured()) {
      try {
        const db = await getMongoDb();
        const doc = await db.collection('users').findOne({ uid: req.authUser.uid });
        profile = sanitizeUserDoc(doc as Record<string, unknown> | null);
      } catch {
        // Return session user even if profile lookup transiently fails
      }
    }

    const verification = await resolveAdminVerification(req.authUser);
    const freshToken = signSessionToken(req.authUser);

    return res.json({
      token: freshToken,
      user: {
        uid: req.authUser.uid,
        email: req.authUser.email,
        displayName: req.authUser.displayName,
        emailVerified: req.authUser.emailVerified,
      },
      profile,
      adminRole: verification.role,
      adminVerifiedServerSide: true,
      adminVerificationSource: verification.source,
    });
  });

  app.get('/api/auth/verify-admin', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    const verification = await resolveAdminVerification(req.authUser!);
    return res.json(verification);
  });

  app.post('/api/auth/verify-admin', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    const verification = await resolveAdminVerification(req.authUser!);
    return res.json(verification);
  });

  // --- Public Catalog & Contact ---

  app.get('/api/catalog', optionalAuth, async (req: AuthedRequest, res: Response) => {
    const verification = req.authUser ? await resolveAdminVerification(req.authUser) : null;
    const isAdmin = Boolean(verification?.whitelisted && verification.role);

    if (!isMongoConfigured()) {
      return res.json({
        usingStarterPreview: true,
        mongoConfigured: false,
        courses: INITIAL_COURSES,
        categories: INITIAL_CATEGORIES,
        universities: INITIAL_UNIVERSITIES,
        admissionUnits: INITIAL_ADMISSION_UNITS,
        admissionEvents: INITIAL_EVENTS,
        examinations: INITIAL_EXAMS,
        studyMaterials: INITIAL_MATERIALS,
        notices: INITIAL_NOTICES,
        youtubeVideos: INITIAL_VIDEOS,
        aiKnowledgeDocs: INITIAL_AI_DOCS,
        siteSettings: INITIAL_SITE_SETTINGS,
      });
    }

    try {
      const db = await getMongoDb();
      await seedDatabaseCatalog(db, false);

      const [
        courses,
        categories,
        universities,
        admissionUnits,
        admissionEvents,
        examinations,
        studyMaterials,
        notices,
        youtubeVideos,
        aiKnowledgeDocs,
        siteSettingsDoc,
      ] = await Promise.all([
        db.collection('courses').find(isAdmin ? {} : { isVisible: true }).toArray(),
        db.collection('course_categories').find(isAdmin ? {} : { isActive: true }).sort({ displayOrder: 1 }).toArray(),
        db.collection('universities').find(isAdmin ? {} : { isVisible: true }).sort({ displayOrder: 1 }).toArray(),
        db.collection('admission_units').find(isAdmin ? {} : { isVisible: true }).toArray(),
        db.collection('admission_events').find(isAdmin ? {} : { isVisible: true }).toArray(),
        db.collection('examinations').find(isAdmin ? {} : { isVisible: true }).toArray(),
        db.collection('study_materials').find(isAdmin ? {} : { isVisible: true }).toArray(),
        db.collection('notices').find(isAdmin ? {} : { isArchived: false }).toArray(),
        db.collection('youtube_videos').find(isAdmin ? {} : { isHidden: false }).toArray(),
        db.collection('ai_knowledge_docs').find(isAdmin ? {} : { isActive: true }).toArray(),
        db.collection('site_settings').findOne({ id: 'default' }),
      ]);

      return res.json({
        usingStarterPreview: false,
        mongoConfigured: true,
        courses: stripMongoIds(courses),
        categories: stripMongoIds(categories),
        universities: stripMongoIds(universities),
        admissionUnits: stripMongoIds(admissionUnits),
        admissionEvents: stripMongoIds(admissionEvents),
        examinations: stripMongoIds(examinations),
        studyMaterials: stripMongoIds(studyMaterials),
        notices: stripMongoIds(notices),
        youtubeVideos: stripMongoIds(youtubeVideos),
        aiKnowledgeDocs: stripMongoIds(aiKnowledgeDocs),
        siteSettings: stripMongoId(siteSettingsDoc as Record<string, unknown> | null) || INITIAL_SITE_SETTINGS,
      });
    } catch (err) {
      console.error('Catalog load error:', err);
      return res.json({
        usingStarterPreview: true,
        mongoConfigured: true,
        courses: INITIAL_COURSES,
        categories: INITIAL_CATEGORIES,
        universities: INITIAL_UNIVERSITIES,
        admissionUnits: INITIAL_ADMISSION_UNITS,
        admissionEvents: INITIAL_EVENTS,
        examinations: INITIAL_EXAMS,
        studyMaterials: INITIAL_MATERIALS,
        notices: INITIAL_NOTICES,
        youtubeVideos: INITIAL_VIDEOS,
        aiKnowledgeDocs: INITIAL_AI_DOCS,
        siteSettings: INITIAL_SITE_SETTINGS,
      });
    }
  });

  app.post('/api/contact', async (req: Request, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const name = sanitizeString(req.body?.name, 120);
    const email = normalizeEmail(req.body?.email);
    const phone = sanitizeString(req.body?.phone, 40);
    const subject = sanitizeString(req.body?.subject, 200);
    const message = sanitizeString(req.body?.message, 2000);

    if (!name || !isValidEmailAddress(email) || !subject || !message) {
      return res.status(400).json({ error: 'Name, valid email, subject, and message are required.' });
    }

    try {
      const db = await getMongoDb();
      const id = `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const record = {
        id,
        name,
        email,
        phone,
        subject,
        message,
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      await db.collection('contact_messages').insertOne(record);
      return res.status(201).json({ ok: true, id });
    } catch (err) {
      console.error('Contact save error:', err);
      return res.status(500).json({ error: 'Failed to submit contact enquiry.' });
    }
  });

  // --- Student Protected Endpoints ---

  app.get('/api/student/state', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    try {
      const db = await getMongoDb();
      const uid = req.authUser!.uid;
      const [profileDoc, enrolments, payments, notifications] = await Promise.all([
        db.collection('users').findOne({ uid }),
        db.collection('enrolments').find({ userId: uid }).sort({ updatedAt: -1 }).toArray(),
        db.collection('payments').find({ userId: uid }).sort({ createdAt: -1 }).toArray(),
        db
          .collection('notifications')
          .find({ userId: { $in: [uid, 'broadcast'] } })
          .sort({ createdAt: -1 })
          .limit(50)
          .toArray(),
      ]);

      return res.json({
        profile: sanitizeUserDoc(profileDoc as Record<string, unknown> | null),
        enrolments: stripMongoIds(enrolments),
        payments: stripMongoIds(payments),
        notifications: stripMongoIds(notifications),
      });
    } catch (err) {
      console.error('Student state error:', err);
      return res.status(500).json({ error: 'Failed to load student state.' });
    }
  });

  app.put('/api/student/profile', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    try {
      const db = await getMongoDb();
      const uid = req.authUser!.uid;
      const body = req.body ?? {};
      const fullName = sanitizeString(body.fullName, 120);
      const hscYear = sanitizeString(body.hscYear, 10) || '2026';

      if (!fullName) {
        return res.status(400).json({ error: 'Full name is required.' });
      }

      const updateFields: Record<string, unknown> = {
        fullName,
        displayName: fullName,
        hscGroup: 'humanities',
        hscYear,
        phone: sanitizeString(body.phone, 30),
        sscYear: sanitizeString(body.sscYear, 10),
        educationBoard: sanitizeString(body.educationBoard, 60),
        academicInterests: sanitizeString(body.academicInterests, 400),
        targetUniversities: Array.isArray(body.targetUniversities)
          ? body.targetUniversities.map((x: unknown) => sanitizeString(x, 40)).filter(Boolean).slice(0, 15)
          : [],
        preferredUnits: Array.isArray(body.preferredUnits)
          ? body.preferredUnits.map((x: unknown) => sanitizeString(x, 40)).filter(Boolean).slice(0, 15)
          : [],
        updatedAt: new Date().toISOString(),
      };

      const sscGpa = Number(body.sscGpa);
      if (Number.isFinite(sscGpa) && sscGpa >= 1 && sscGpa <= 5) {
        updateFields.sscGpa = sscGpa;
      }
      const hscGpa = Number(body.hscGpa);
      if (Number.isFinite(hscGpa) && hscGpa >= 1 && hscGpa <= 5) {
        updateFields.hscGpa = hscGpa;
      }

      await db.collection('users').updateOne({ uid }, { $set: updateFields });
      const updated = await db.collection('users').findOne({ uid });
      return res.json({ ok: true, profile: sanitizeUserDoc(updated as Record<string, unknown> | null) });
    } catch (err) {
      console.error('Profile save error:', err);
      return res.status(500).json({ error: 'Failed to update academic profile.' });
    }
  });

  app.post('/api/enrolments/manual-payment', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    try {
      const db = await getMongoDb();
      const uid = req.authUser!.uid;
      const courseId = sanitizeString(req.body?.courseId, 120);
      const method = req.body?.method === 'nagad_manual' ? 'nagad_manual' : req.body?.method === 'bkash_manual' ? 'bkash_manual' : null;
      const senderPhone = sanitizeString(req.body?.senderPhone, 25).replace(/[\s-]/g, '');
      const transactionId = sanitizeString(req.body?.transactionId, 64).toUpperCase();

      if (!isValidId(courseId) || !method) {
        return res.status(400).json({ error: 'Valid courseId and manual payment method are required.' });
      }
      if (!/^[0-9+]{11,16}$/.test(senderPhone)) {
        return res.status(400).json({ error: 'Please enter a valid 11-digit sender mobile number.' });
      }
      if (!/^[A-Z0-9_-]{5,64}$/.test(transactionId)) {
        return res.status(400).json({ error: 'Please enter a valid Transaction ID (TrxID).' });
      }

      const [courseDoc, userDoc, existingEnrolment] = await Promise.all([
        db.collection('courses').findOne({ id: courseId }),
        db.collection('users').findOne({ uid }),
        db.collection('enrolments').findOne({ id: `${uid}_${courseId}` }),
      ]);

      if (!courseDoc) {
        return res.status(404).json({ error: 'Selected course was not found in the catalog.' });
      }
      if (existingEnrolment?.status === 'active') {
        return res.status(409).json({ error: 'You already have an active enrolment in this batch.' });
      }

      const nowIso = new Date().toISOString();
      const enrolmentId = `${uid}_${courseId}`;
      const paymentId = `pay_${uid.slice(0, 8)}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      const studentName = sanitizeString(userDoc?.fullName || req.authUser!.displayName, 120) || 'Student';
      const studentEmail = req.authUser!.email;
      const courseTitle = sanitizeString(courseDoc.titleEn, 200) || 'Admission Batch';
      const amount = Number(courseDoc.discountedPrice) || 0;

      await db.collection('enrolments').updateOne(
        { id: enrolmentId },
        {
          $set: {
            id: enrolmentId,
            userId: uid,
            studentName,
            studentEmail,
            courseId,
            courseTitle,
            status: 'pending',
            progressPercent: Number(existingEnrolment?.progressPercent || 0),
            updatedAt: nowIso,
          },
          $setOnInsert: {
            createdAt: nowIso,
          },
        },
        { upsert: true }
      );

      const paymentDoc = {
        id: paymentId,
        userId: uid,
        studentName,
        studentEmail,
        courseId,
        courseTitle,
        enrolmentId,
        transactionId,
        method,
        amount,
        currency: 'BDT',
        senderPhone,
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await db.collection('payments').insertOne(paymentDoc);

      return res.status(201).json({ ok: true, enrolmentId, payment: stripMongoId(paymentDoc) });
    } catch (err) {
      console.error('Manual payment error:', err);
      return res.status(500).json({ error: 'Failed to submit manual payment.' });
    }
  });

  app.patch('/api/student/enrolments/:id/progress', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 160);
    const pct = Math.max(0, Math.min(100, Math.round(Number(req.body?.progressPercent) || 0)));
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid enrolment ID.' });

    try {
      const db = await getMongoDb();
      const result = await db.collection('enrolments').updateOne(
        { id, userId: req.authUser!.uid },
        { $set: { progressPercent: pct, updatedAt: new Date().toISOString() } }
      );
      if (result.matchedCount === 0) {
        return res.status(404).json({ error: 'Enrolment not found.' });
      }
      return res.json({ ok: true, progressPercent: pct });
    } catch (err) {
      console.error('Progress update error:', err);
      return res.status(500).json({ error: 'Failed to update progress.' });
    }
  });

  app.patch('/api/student/notifications/:id/read', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 160);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid notification ID.' });

    try {
      const db = await getMongoDb();
      await db.collection('notifications').updateOne(
        { id, userId: req.authUser!.uid },
        { $set: { isRead: true } }
      );
      return res.json({ ok: true });
    } catch (err) {
      console.error('Notification update error:', err);
      return res.status(500).json({ error: 'Failed to mark notification read.' });
    }
  });

  app.get('/api/materials/:id/secret', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const materialId = sanitizeString(req.params.id, 120);
    if (!isValidId(materialId)) return res.status(400).json({ error: 'Invalid material ID.' });

    try {
      const db = await getMongoDb();
      const mat = await db.collection('study_materials').findOne({ id: materialId });
      if (!mat) {
        return res.status(404).json({ error: 'Study material not found.' });
      }

      const verification = await resolveAdminVerification(req.authUser!);
      const isAdmin = Boolean(verification.whitelisted && verification.role);

      if (!mat.isFree && !isAdmin) {
        const activeEnrolment = await db.collection('enrolments').findOne({
          userId: req.authUser!.uid,
          courseId: String(mat.courseId),
          status: 'active',
        });
        if (!activeEnrolment) {
          return res.status(403).json({
            error: 'This study material unlocks after verified course enrolment.',
          });
        }
      }

      const secretDoc = await db.collection('material_secrets').findOne({ id: materialId });
      const downloadUrl = sanitizeHttpUrl(secretDoc?.downloadUrl || mat.publicUrl);
      if (!downloadUrl) {
        return res.status(404).json({ error: 'Download URL not yet attached by Admin.' });
      }
      return res.json({ downloadUrl });
    } catch (err) {
      console.error('Material secret error:', err);
      return res.status(500).json({ error: 'Unable to access study material.' });
    }
  });

  app.get('/api/ai/sessions', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return res.json({ sessions: [] });
    try {
      const db = await getMongoDb();
      const docs = await db
        .collection('ai_sessions')
        .find({ userId: req.authUser!.uid })
        .sort({ updatedAt: -1 })
        .limit(50)
        .toArray();
      return res.json({ sessions: stripMongoIds(docs) });
    } catch (err) {
      console.error('AI sessions list error:', err);
      return res.status(500).json({ error: 'Failed to load saved AI sessions.' });
    }
  });

  app.post('/api/ai/sessions', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const mode = sanitizeString(req.body?.mode, 40) || 'chat';
    const title = sanitizeString(req.body?.title, 180) || 'AI Study Session';
    const summary = sanitizeString(req.body?.summary, 10000);
    const model = sanitizeString(req.body?.model, 80);

    if (!summary) {
      return res.status(400).json({ error: 'Session summary is required.' });
    }

    try {
      const db = await getMongoDb();
      const id = `ais_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const nowIso = new Date().toISOString();
      const doc = {
        id,
        userId: req.authUser!.uid,
        mode,
        title,
        summary,
        ...(model ? { model } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await db.collection('ai_sessions').insertOne(doc);
      return res.status(201).json({ session: stripMongoId(doc) });
    } catch (err) {
      console.error('AI session save error:', err);
      return res.status(500).json({ error: 'Failed to save AI study session.' });
    }
  });

  app.delete('/api/ai/sessions/:id', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid session ID.' });

    try {
      const db = await getMongoDb();
      await db.collection('ai_sessions').deleteOne({ id, userId: req.authUser!.uid });
      return res.json({ ok: true });
    } catch (err) {
      console.error('AI session delete error:', err);
      return res.status(500).json({ error: 'Failed to delete session.' });
    }
  });

  // --- Admin Protected Endpoints ---

  app.get('/api/admin/dashboard-data', requireAdmin, async (_req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    try {
      const db = await getMongoDb();
      const [students, enrolments, payments, contactMessages, admins] = await Promise.all([
        db.collection('users').find({}, { projection: { passwordHash: 0, _id: 0 } }).sort({ createdAt: -1 }).toArray(),
        db.collection('enrolments').find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).toArray(),
        db.collection('payments').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
        db.collection('contact_messages').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
        db.collection('admins').find({}, { projection: { _id: 0 } }).toArray(),
      ]);
      return res.json({
        students,
        enrolments,
        payments,
        contactMessages,
        admins,
      });
    } catch (err) {
      console.error('Admin dashboard data error:', err);
      return res.status(500).json({ error: 'Failed to load admin records.' });
    }
  });

  app.post('/api/admin/seed-catalog', requireAdmin, async (_req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    try {
      const db = await getMongoDb();
      await seedDatabaseCatalog(db, true);
      return res.json({ ok: true });
    } catch (err) {
      console.error('Seed catalog error:', err);
      return res.status(500).json({ error: 'Failed to synchronize starter catalog.' });
    }
  });

  app.post('/api/admin/payments/:id/verify', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const paymentId = sanitizeString(req.params.id, 120);
    const approve = Boolean(req.body?.approve);
    if (!isValidId(paymentId)) return res.status(400).json({ error: 'Invalid payment ID.' });

    try {
      const db = await getMongoDb();
      const payment = await db.collection('payments').findOne({ id: paymentId });
      if (!payment) return res.status(404).json({ error: 'Payment record not found.' });

      const nowIso = new Date().toISOString();
      await db.collection('payments').updateOne(
        { id: paymentId },
        {
          $set: {
            status: approve ? 'verified' : 'failed',
            verifiedByUid: req.authUser!.uid,
            adminNotes: approve ? 'Verified by Admin' : 'Transaction could not be matched',
            updatedAt: nowIso,
          },
        }
      );

      if (payment.enrolmentId) {
        await db.collection('enrolments').updateOne(
          { id: String(payment.enrolmentId) },
          {
            $set: {
              status: approve ? 'active' : 'cancelled',
              updatedAt: nowIso,
            },
          }
        );
      }

      const notifId = `notif_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      const courseTitle = String(payment.courseTitle || 'Course');
      const trx = String(payment.transactionId || '');
      await db.collection('notifications').insertOne({
        id: notifId,
        userId: String(payment.userId),
        titleEn: approve ? 'Course Enrolment Activated' : 'Payment Verification Issue',
        titleBn: approve ? 'কোর্স ভর্তি সফলভাবে সক্রিয় হয়েছে' : 'পেমেন্ট যাচাই সম্পন্ন হয়নি',
        messageEn: approve
          ? `Your payment (${trx}) for ${courseTitle} has been verified.`
          : `Payment (${trx}) for ${courseTitle} could not be verified. Please contact support.`,
        messageBn: approve
          ? `${courseTitle} কোর্সের পেমেন্ট (${trx}) যাচাই সম্পন্ন হয়েছে। এখন সকল রিসোর্স আনলক আছে।`
          : `${courseTitle} কোর্সের পেমেন্ট (${trx}) যাচাই করা যায়নি। অনুগ্রহ করে সাপোর্টে যোগাযোগ করুন।`,
        type: 'payment',
        linkUrl: '/dashboard',
        isRead: false,
        createdAt: nowIso,
      });

      return res.json({ ok: true });
    } catch (err) {
      console.error('Verify payment error:', err);
      return res.status(500).json({ error: 'Failed to update payment verification.' });
    }
  });

  app.post('/api/admin/courses', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    const id = isValidId(b.id) ? b.id : `course_${Date.now()}`;
    const titleEn = sanitizeString(b.titleEn, 200);
    if (!titleEn) return res.status(400).json({ error: 'Course English title is required.' });

    try {
      const db = await getMongoDb();
      const existing = await db.collection('courses').findOne({ id });
      const nowIso = new Date().toISOString();
      const slug =
        sanitizeString(existing?.slug, 120) ||
        titleEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') ||
        id;
      const posterUrl = sanitizeHttpUrl(b.posterUrl) || sanitizeString(existing?.posterUrl, 500);

      const courseDoc = {
        id,
        categoryId: sanitizeString(b.categoryId, 80) || 'cat_cu',
        slug,
        titleEn,
        titleBn: sanitizeString(b.titleBn, 200) || titleEn,
        descriptionEn: sanitizeString(b.descriptionEn, 2500),
        descriptionBn: sanitizeString(b.descriptionBn, 2500) || sanitizeString(b.descriptionEn, 2500),
        university: sanitizeString(b.university, 200),
        unit: sanitizeString(b.unit, 120),
        eligibleGroups: ['humanities'],
        durationLabel: sanitizeString(b.durationLabel, 80),
        originalPrice: Math.max(0, Number(b.originalPrice) || 0),
        discountedPrice: Math.max(0, Number(b.discountedPrice) || 0),
        posterUrl,
        thumbnailUrl: posterUrl,
        classSchedule: sanitizeString(b.classSchedule, 200),
        instructorName: sanitizeString(b.instructorName, 120) || 'Mamun Sir',
        enrolmentStatus: ['open', 'upcoming', 'closed'].includes(b.enrolmentStatus) ? b.enrolmentStatus : 'open',
        isVisible: b.isVisible !== false,
        isFeatured: b.isFeatured !== false,
        curriculum: Array.isArray(existing?.curriculum)
          ? existing.curriculum
          : ['Full Admission Syllabus Coverage', 'Weekly Model Tests'],
        faqs: Array.isArray(existing?.faqs) ? existing.faqs : [],
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await db.collection('courses').updateOne({ id }, { $set: courseDoc }, { upsert: true });
      return res.json({ ok: true, course: courseDoc });
    } catch (err) {
      console.error('Save course error:', err);
      return res.status(500).json({ error: 'Failed to save course.' });
    }
  });

  app.delete('/api/admin/courses/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid course ID.' });
    const db = await getMongoDb();
    await db.collection('courses').deleteOne({ id });
    return res.json({ ok: true });
  });

  app.post('/api/admin/exams', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    const titleEn = sanitizeString(b.titleEn, 200);
    const externalLink = sanitizeHttpUrl(b.externalLink);
    if (!titleEn || !externalLink) {
      return res.status(400).json({ error: 'Exam title and valid HTTP/HTTPS link are required.' });
    }
    const id = isValidId(b.id) ? b.id : `exam_${Date.now()}`;
    const doc = {
      id,
      courseId: sanitizeString(b.courseId, 120),
      titleEn,
      titleBn: sanitizeString(b.titleBn, 200) || titleEn,
      universityUnit: sanitizeString(b.universityUnit, 120),
      targetGroup: b.targetGroup === 'humanities' ? 'humanities' : 'all',
      examDate: sanitizeString(b.examDate, 30),
      startTime: sanitizeString(b.startTime, 60),
      durationMinutes: Math.max(5, Number(b.durationMinutes) || 45),
      externalLink,
      resultLink: sanitizeHttpUrl(b.resultLink),
      status: ['upcoming', 'ongoing', 'completed'].includes(b.status) ? b.status : 'upcoming',
      isFree: Boolean(b.isFree),
      isVisible: true,
    };
    const db = await getMongoDb();
    await db.collection('examinations').updateOne({ id }, { $set: doc }, { upsert: true });
    return res.status(201).json({ ok: true, exam: doc });
  });

  app.delete('/api/admin/exams/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid exam ID.' });
    const db = await getMongoDb();
    await db.collection('examinations').deleteOne({ id });
    return res.json({ ok: true });
  });

  app.post('/api/admin/events', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    const universityNameEn = sanitizeString(b.universityNameEn, 160);
    const unitName = sanitizeString(b.unitName, 120);
    const eventIsoDhaka = sanitizeString(b.eventIsoDhaka, 60);
    if (!universityNameEn || !unitName || !eventIsoDhaka) {
      return res.status(400).json({ error: 'University name, unit, and ISO Dhaka timestamp are required.' });
    }
    const id = `evt_${Date.now()}`;
    const doc = {
      id,
      universityNameEn,
      universityNameBn: sanitizeString(b.universityNameBn, 160) || universityNameEn,
      unitName,
      eventType: ['exam', 'application_deadline', 'admit_card', 'result'].includes(b.eventType) ? b.eventType : 'exam',
      eventIsoDhaka,
      targetGroup: 'all',
      officialSourceUrl: sanitizeHttpUrl(b.officialSourceUrl),
      isFeatured: true,
      isVisible: true,
      isCompleted: false,
    };
    const db = await getMongoDb();
    await db.collection('admission_events').updateOne({ id }, { $set: doc }, { upsert: true });
    return res.status(201).json({ ok: true, event: doc });
  });

  app.delete('/api/admin/events/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid event ID.' });
    const db = await getMongoDb();
    await db.collection('admission_events').deleteOne({ id });
    return res.json({ ok: true });
  });

  app.post('/api/admin/units', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    const unitNameEn = sanitizeString(b.unitNameEn, 160);
    if (!unitNameEn) return res.status(400).json({ error: 'Unit name is required.' });
    const id = `unit_${Date.now()}`;
    const doc = {
      id,
      universityId: sanitizeString(b.universityId, 80),
      universityName: sanitizeString(b.universityName, 160),
      academicSession: sanitizeString(b.academicSession, 40),
      unitNameEn,
      unitNameBn: sanitizeString(b.unitNameBn, 160) || unitNameEn,
      eligibleGroups: ['humanities'],
      minSscGpa: parseFloat(b.minSscGpa) || 0,
      minHscGpa: parseFloat(b.minHscGpa) || 0,
      minTotalGpa: parseFloat(b.minTotalGpa) || 0,
      examFormat: sanitizeString(b.examFormat, 240),
      marksDistribution: sanitizeString(b.marksDistribution, 400),
      circularUrl: sanitizeHttpUrl(b.circularUrl),
      lastVerifiedDate: sanitizeString(b.lastVerifiedDate, 30),
      isVisible: true,
    };
    const db = await getMongoDb();
    await db.collection('admission_units').updateOne({ id }, { $set: doc }, { upsert: true });
    return res.status(201).json({ ok: true, unit: doc });
  });

  app.delete('/api/admin/units/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid unit ID.' });
    const db = await getMongoDb();
    await db.collection('admission_units').deleteOne({ id });
    return res.json({ ok: true });
  });

  app.post('/api/admin/notices', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    const titleEn = sanitizeString(b.titleEn, 200);
    const bodyEn = sanitizeString(b.bodyEn, 3000);
    if (!titleEn || !bodyEn) return res.status(400).json({ error: 'Notice title and body are required.' });
    const id = `notice_${Date.now()}`;
    const doc = {
      id,
      titleEn,
      titleBn: sanitizeString(b.titleBn, 200) || titleEn,
      bodyEn,
      bodyBn: sanitizeString(b.bodyBn, 3000) || bodyEn,
      category: ['admission', 'course', 'exam', 'general'].includes(b.category) ? b.category : 'admission',
      targetGroup: b.targetGroup === 'humanities' ? 'humanities' : 'all',
      attachmentUrl: sanitizeHttpUrl(b.attachmentUrl),
      isFeatured: b.isFeatured !== false,
      isArchived: false,
      publishedAt: new Date().toISOString(),
    };
    const db = await getMongoDb();
    await db.collection('notices').updateOne({ id }, { $set: doc }, { upsert: true });
    return res.status(201).json({ ok: true, notice: doc });
  });

  app.delete('/api/admin/notices/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid notice ID.' });
    const db = await getMongoDb();
    await db.collection('notices').deleteOne({ id });
    return res.json({ ok: true });
  });

  app.post('/api/admin/videos', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    let vidId = sanitizeString(b.youtubeVideoId, 200);
    const match = vidId.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    if (match) vidId = match[1];
    if (!/^[a-zA-Z0-9_-]{6,20}$/.test(vidId)) {
      return res.status(400).json({ error: 'Valid YouTube URL or video ID is required.' });
    }
    const title = sanitizeString(b.title, 220);
    if (!title) return res.status(400).json({ error: 'Video title is required.' });

    const id = `vid_${vidId}_${Date.now().toString().slice(-4)}`;
    const doc = {
      id,
      youtubeVideoId: vidId,
      title,
      description: sanitizeString(b.description, 1200),
      thumbnailUrl: `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg`,
      publishedAt: new Date().toISOString().slice(0, 10),
      universityTag: sanitizeString(b.universityTag, 60),
      subjectTag: 'Lecture',
      targetGroup: b.targetGroup === 'humanities' ? 'humanities' : 'all',
      isFeatured: true,
      isHidden: false,
      source: 'manual',
    };
    const db = await getMongoDb();
    await db.collection('youtube_videos').updateOne({ id }, { $set: doc }, { upsert: true });
    return res.status(201).json({ ok: true, video: doc });
  });

  app.post('/api/admin/videos/sync', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const rawVideos = Array.isArray(req.body?.videos) ? req.body.videos.slice(0, 30) : [];
    const db = await getMongoDb();
    let count = 0;
    for (const v of rawVideos) {
      const youtubeVideoId = sanitizeString(v?.youtubeVideoId, 25);
      const title = sanitizeString(v?.title, 220);
      if (!/^[a-zA-Z0-9_-]{6,20}$/.test(youtubeVideoId) || !title) continue;
      const id = `yt_${youtubeVideoId}`;
      await db.collection('youtube_videos').updateOne(
        { id },
        {
          $set: {
            id,
            youtubeVideoId,
            title,
            description: sanitizeString(v?.description, 1200),
            thumbnailUrl: sanitizeHttpUrl(v?.thumbnailUrl) || `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`,
            publishedAt: sanitizeString(v?.publishedAt, 30),
            universityTag: sanitizeString(v?.universityTag, 60) || 'Admission',
            subjectTag: 'Lecture',
            targetGroup: 'all',
            isFeatured: false,
            isHidden: false,
            source: 'api_sync',
          },
        },
        { upsert: true }
      );
      count++;
    }
    return res.json({ ok: true, count });
  });

  app.delete('/api/admin/videos/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid video ID.' });
    const db = await getMongoDb();
    await db.collection('youtube_videos').deleteOne({ id });
    return res.json({ ok: true });
  });

  app.post('/api/admin/materials', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    const titleEn = sanitizeString(b.titleEn, 200);
    const downloadUrl = sanitizeHttpUrl(b.downloadUrl);
    if (!titleEn || !downloadUrl) {
      return res.status(400).json({ error: 'Material title and valid HTTP/HTTPS URL are required.' });
    }
    const id = `mat_${Date.now()}`;
    const isFree = Boolean(b.isFree);
    const matDoc = {
      id,
      courseId: sanitizeString(b.courseId, 120),
      titleEn,
      titleBn: sanitizeString(b.titleBn, 200) || titleEn,
      materialType: ['pdf', 'notes', 'guideline'].includes(b.materialType) ? b.materialType : 'pdf',
      targetGroup: b.targetGroup === 'humanities' ? 'humanities' : 'all',
      universityTag: sanitizeString(b.universityTag, 60),
      publicUrl: isFree ? downloadUrl : '',
      isFree,
      isVisible: true,
      createdAt: new Date().toISOString(),
    };
    const db = await getMongoDb();
    await db.collection('study_materials').updateOne({ id }, { $set: matDoc }, { upsert: true });
    if (!isFree) {
      await db.collection('material_secrets').updateOne(
        { id },
        { $set: { id, courseId: matDoc.courseId, downloadUrl } },
        { upsert: true }
      );
    }
    return res.status(201).json({ ok: true, material: matDoc });
  });

  app.delete('/api/admin/materials/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid material ID.' });
    const db = await getMongoDb();
    await Promise.all([
      db.collection('study_materials').deleteOne({ id }),
      db.collection('material_secrets').deleteOne({ id }),
    ]);
    return res.json({ ok: true });
  });

  app.put('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    const db = await getMongoDb();
    const existing = await db.collection('site_settings').findOne({ id: 'default' });
    const doc = {
      id: 'default',
      supportPhone: sanitizeString(b.supportPhone, 40),
      whatsappNumber: sanitizeString(b.whatsappNumber, 40),
      contactEmail: sanitizeString(b.contactEmail, 160),
      facebookUrl: sanitizeHttpUrl(b.facebookUrl),
      bkashNumber: sanitizeString(b.bkashNumber, 40),
      nagadNumber: sanitizeString(b.nagadNumber, 40),
      paymentInstructionsEn: sanitizeString(b.paymentInstructionsEn, 1000),
      paymentInstructionsBn: sanitizeString(b.paymentInstructionsBn, 1000),
      heroHeadlineEn: sanitizeString(b.heroHeadlineEn, 240),
      heroHeadlineBn: sanitizeString(b.heroHeadlineBn, 240),
      heroSubheadlineEn: sanitizeString(b.heroSubheadlineEn ?? existing?.heroSubheadlineEn, 400),
      heroSubheadlineBn: sanitizeString(b.heroSubheadlineBn ?? existing?.heroSubheadlineBn, 400),
      instructorName: sanitizeString(b.instructorName, 120) || 'Mamun Sir',
      instructorBioEn: sanitizeString(b.instructorBioEn, 1000),
      instructorBioBn: sanitizeString(b.instructorBioBn, 1000),
      instructorPhotoUrl: sanitizeHttpUrl(b.instructorPhotoUrl),
      aiSystemGuidance: sanitizeString(b.aiSystemGuidance, 1500),
      aiDailyLimitPerUser: Math.max(1, Math.min(200, Number(b.aiDailyLimitPerUser) || 25)),
      updatedAt: new Date().toISOString(),
    };
    await db.collection('site_settings').updateOne({ id: 'default' }, { $set: doc }, { upsert: true });
    return res.json({ ok: true, siteSettings: doc });
  });

  app.post('/api/admin/ai-docs', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const b = req.body ?? {};
    const title = sanitizeString(b.title, 200);
    const content = sanitizeString(b.content, 6000);
    if (!title || !content) return res.status(400).json({ error: 'Title and content are required.' });
    const id = `aidoc_${Date.now()}`;
    const doc = {
      id,
      title,
      category: ['admission', 'course', 'faq', 'website_guide'].includes(b.category) ? b.category : 'admission',
      sourceUrl: sanitizeHttpUrl(b.sourceUrl),
      content,
      isActive: true,
      updatedAt: new Date().toISOString(),
    };
    const db = await getMongoDb();
    await db.collection('ai_knowledge_docs').updateOne({ id }, { $set: doc }, { upsert: true });
    return res.status(201).json({ ok: true, aiDoc: doc });
  });

  app.delete('/api/admin/ai-docs/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid AI document ID.' });
    const db = await getMongoDb();
    await db.collection('ai_knowledge_docs').deleteOne({ id });
    return res.json({ ok: true });
  });

  app.patch('/api/admin/contacts/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const id = sanitizeString(req.params.id, 120);
    const status = req.body?.status === 'resolved' ? 'resolved' : 'new';
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid contact message ID.' });
    const db = await getMongoDb();
    await db.collection('contact_messages').updateOne({ id }, { $set: { status } });
    return res.json({ ok: true });
  });

  // --- Super Admin Whitelist Management (MongoDB `admins` collection) ---

  async function buildMongoWhitelist(db: Awaited<ReturnType<typeof getMongoDb>>) {
    const docs = await db.collection('admins').find({}, { projection: { _id: 0 } }).toArray();
    const list: Array<Record<string, unknown>> = [
      {
        email: BOOTSTRAP_SUPER_ADMIN_EMAIL,
        role: 'super_admin',
        fullName: 'Owner (Default Super Admin)',
        isDefaultOwner: true,
        source: 'bootstrap_owner',
      },
    ];
    for (const d of docs) {
      if (d.email === BOOTSTRAP_SUPER_ADMIN_EMAIL) continue;
      list.push({
        email: d.email,
        role: d.role === 'super_admin' ? 'super_admin' : 'content_admin',
        fullName: d.fullName || '',
        addedByEmail: d.addedByEmail,
        inviteCode: d.inviteCode || undefined,
        isDefaultOwner: false,
        source: 'mongo_whitelist',
      });
    }
    return list;
  }

  app.get('/api/admin/whitelist', requireSuperAdmin, async (_req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const db = await getMongoDb();
    const whitelist = await buildMongoWhitelist(db);
    return res.json({ whitelist });
  });

  app.post('/api/admin/whitelist', requireSuperAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const email = normalizeEmail(req.body?.email);
    const fullName = sanitizeString(req.body?.fullName, 120);
    const requestedRole = req.body?.role === 'super_admin' ? 'super_admin' : 'content_admin';

    if (!isValidGmailAddress(email)) {
      return res.status(400).json({
        error: 'Please enter a valid Gmail address ending with @gmail.com or @googlemail.com.',
      });
    }
    if (email === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      return res.status(400).json({
        error: `${BOOTSTRAP_SUPER_ADMIN_EMAIL} is already the protected default Super Admin.`,
      });
    }

    const db = await getMongoDb();
    const existingUser = await db.collection('users').findOne({ email });
    const inviteCode = existingUser ? undefined : crypto.randomBytes(4).toString('hex').toUpperCase();

    const entry: Record<string, unknown> = {
      email,
      role: requestedRole,
      fullName,
      addedByEmail: normalizeEmail(req.authUser?.email) || BOOTSTRAP_SUPER_ADMIN_EMAIL,
      updatedAt: new Date().toISOString(),
    };
    if (inviteCode) {
      entry.inviteCode = inviteCode;
    }

    await db.collection('admins').updateOne(
      { email },
      {
        $set: entry,
        ...(existingUser ? { $unset: { inviteCode: '' } } : {}),
      },
      { upsert: true }
    );

    const whitelist = await buildMongoWhitelist(db);
    return res.status(201).json({
      ok: true,
      entry,
      inviteCode,
      userAlreadyRegistered: Boolean(existingUser),
      whitelist,
    });
  });

  app.delete('/api/admin/whitelist/:email', requireSuperAdmin, async (req: AuthedRequest, res: Response) => {
    if (!isMongoConfigured()) return mongoMissingResponse(res);
    const targetEmail = normalizeEmail(decodeURIComponent(String(req.params.email || '')));
    if (!isValidGmailAddress(targetEmail)) {
      return res.status(400).json({ error: 'Invalid Gmail address.' });
    }
    if (targetEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      return res.status(400).json({ error: 'The protected default Super Admin cannot be removed.' });
    }

    const db = await getMongoDb();
    await db.collection('admins').deleteOne({ email: targetEmail });
    const whitelist = await buildMongoWhitelist(db);
    return res.json({ ok: true, removedEmail: targetEmail, whitelist });
  });

  // --- Gemini AI Study Lab Endpoints ---

  app.post('/api/ai/chat', optionalAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'AI Admission Assistant is temporarily unavailable because GEMINI_API_KEY is not configured.',
        });
      }

      const {
        message,
        history = [],
        locale = 'bn',
        studentProfile = null,
        retrievedContext = {},
        dailyLimit = 25,
        model = 'gemini-4-hydrogen',
        rolePreset = 'admission_advisor',
      } = req.body ?? {};

      if (typeof message !== 'string' || !message.trim() || message.length > 2500) {
        return res.status(400).json({ error: 'Please provide a valid question under 2500 characters.' });
      }

      const selectedModel = typeof model === 'string' && ALLOWED_CHAT_MODELS.has(model) ? model : 'gemini-4-hydrogen';

      const userKey = `${getTodayDhaka()}:${req.authUser?.uid || req.ip || 'guest'}`;
      const usedCount = aiDailyUsage.get(userKey) ?? 0;
      const effectiveCap = Math.min(Math.max(Number(dailyLimit) || 25, 5), 100);
      if (usedCount >= effectiveCap) {
        return res.status(429).json({
          error:
            locale === 'bn'
              ? `আজকের এআই সহায়তার দৈনিক সীমা (${effectiveCap}টি প্রশ্ন) পূর্ণ হয়েছে। আগামীকাল আবার চেষ্টা করুন।`
              : `Daily AI assistant limit (${effectiveCap} questions) reached for today. Please try again tomorrow.`,
          usedCount,
          limit: effectiveCap,
        });
      }

      const roleAddendum: Record<string, string> = {
        admission_advisor:
          'Focus on DU Kha, CU B/D, RU A, JU, and GST humanities circular eligibility, deadlines, and course matching.',
        humanities_tutor:
          'Act as a Humanities subject mentor covering Bangla Literature & Grammar, English Comprehension & Grammar, and General Knowledge (Bangladesh & International Affairs). Break down concepts with clear examples.',
        writing_evaluator:
          'Evaluate written passages, essays, translations, or short-answer responses for DU Kha / CU / RU written sections. Provide constructive rubric feedback, grammar fixes, and an improved sample.',
        mcq_coach:
          'Generate targeted 3-5 MCQ drills with explanations when requested, or walk through elimination strategies for admission MCQs.',
      };

      const systemInstruction = `You are the official AI Admission Assistant for "Mamun's EduCare", a Bangladeshi public university Humanities admission preparation platform.

ACTIVE MODE: ${roleAddendum[String(rolePreset)] || roleAddendum.admission_advisor}

STRICT RELIABILITY & SAFETY RULES:
1. GROUNDING ONLY: Rely strictly on the VERIFIED PLATFORM CONTEXT provided below for dates, GPA thresholds, course fees, exam links, and official circulars.
2. NEVER FABRICATE: Never invent university admission dates, GPA requirements, unit rules, or exam formats. If verified information for a specific university/session is missing from the context, state clearly that it is not yet verified in the platform database and direct the student to check the university's official admission website.
3. DISTINGUISH FACTS VS GUIDANCE: Clearly separate "Verified Official Information" (include source URLs and last-verified dates from the context) from "General Preparation Guidance" (study plans, strategy, course suggestions).
4. ELIGIBILITY CAUTION: Never guarantee a student is eligible unless you verify their HSC group, HSC year, and GPA against the retrieved unit requirements. If GPA is missing, remind them what official threshold is required.
5. BOUNDARIES: Never claim to modify enrolments, payments, student profiles, or admin settings. Never disclose other students' information.
6. LANGUAGE: Reply in ${locale === 'bn' ? 'natural, clear Bengali (বাংলা)' : 'clear English'}, unless the user explicitly writes in the other language—then match the user's language naturally. Use clean Markdown headings/bullet lists for readability.`;

      const contextPayload = JSON.stringify({
        studentProfile: studentProfile
          ? {
              hscGroup: studentProfile.hscGroup,
              hscYear: studentProfile.hscYear,
              sscGpa: studentProfile.sscGpa,
              hscGpa: studentProfile.hscGpa,
              educationBoard: studentProfile.educationBoard,
              targetUniversities: studentProfile.targetUniversities,
              preferredUnits: studentProfile.preferredUnits,
            }
          : null,
        verifiedData: retrievedContext,
      });

      const conversationHistory = Array.isArray(history)
        ? history
            .slice(-14)
            .filter((item) => item && typeof item.text === 'string' && (item.role === 'user' || item.role === 'model'))
            .map((item) => ({
              role: item.role as 'user' | 'model',
              parts: [{ text: item.text.slice(0, 2000) }],
            }))
        : [];

      const config: {
        systemInstruction: string;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
      } = {
        systemInstruction,
      };

      if (selectedModel === 'gemini-4-carbon' || selectedModel === 'gemini-4-neon') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: [
          ...conversationHistory,
          {
            role: 'user',
            parts: [
              {
                text: `VERIFIED PLATFORM CONTEXT:\n${contextPayload}\n\nSTUDENT QUESTION:\n${message.trim()}`,
              },
            ],
          },
        ],
        config,
      });

      aiDailyUsage.set(userKey, usedCount + 1);

      return res.json({
        reply:
          response.text ||
          (locale === 'bn' ? 'দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা যায়নি।' : 'Sorry, could not generate a response right now.'),
        model: selectedModel,
        usage: {
          usedToday: usedCount + 1,
          dailyLimit: effectiveCap,
        },
      });
    } catch (error: unknown) {
      console.error('AI Assistant error:', error);
      const parsed = parseGeminiError(error);
      return res.status(parsed.status).json({
        error: parsed.message,
        requiresPaidKey: parsed.isPaidOrQuota,
      });
    }
  });

  app.post('/api/ai/analyze-doc', optionalAuth, upload.single('file'), async (req: AuthedRequest, res: Response) => {
    let tempPath: string | null = null;
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      }
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please attach a .pdf, .docx, .xlsx, or .pptx file.' });
      }

      const ext = path.extname(file.originalname || '').toLowerCase();
      const resolvedMime =
        ALLOWED_DOC_MIMES.has(file.mimetype) ? file.mimetype : DOC_EXTENSION_MIME_MAP[ext];

      if (!resolvedMime) {
        return res.status(400).json({
          error: 'Unsupported file format. Accepted formats: PDF (.pdf), Word (.docx), Excel (.xlsx), PowerPoint (.pptx).',
        });
      }

      const mode = String(req.body?.mode || 'summary');
      const question = String(req.body?.question || '').trim().slice(0, 1200);
      const locale = String(req.body?.locale || 'bn');

      const langNote =
        locale === 'bn'
          ? 'Respond primarily in clear Bengali (বাংলা), keeping exact technical terms, dates, URLs, and scores verbatim.'
          : 'Respond in clear English, keeping exact official terms, dates, URLs, and scores verbatim.';

      let taskPrompt = '';
      if (mode === 'structured_extract') {
        taskPrompt = `Extract all structured data from this document for a Bangladeshi Humanities admission student.
Format clearly in Markdown with:
1. Document Metadata / Scope
2. Key Dates, Deadlines & Cutoffs (in a Markdown table)
3. Eligibility Rules / Numerical Data / Formulae
4. Actionable Checklist
${question ? `\nAdditional focus requested: ${question}` : ''}
${langNote}`;
      } else if (mode === 'qa') {
        if (!question) {
          return res.status(400).json({ error: 'Please enter a question to ask about the uploaded document.' });
        }
        taskPrompt = `Answer the student's question strictly grounded in this uploaded document. Quote section headings, slide numbers, or row values when helpful. If the answer is not in the document, state that clearly.

QUESTION: ${question}
${langNote}`;
      } else {
        taskPrompt = `Summarize this study material / admission circular clearly for a Humanities admission student.
Include:
- Executive Overview (3-4 sentences)
- Key Points & Exam Takeaways (bullet list)
- Important Terms, Dates, or Data Points mentioned
- 3 Self-Check Study Questions based on the document
${question ? `\nAdditional note from student: ${question}` : ''}
${langNote}`;
      }

      let docPart:
        | { inlineData: { data: string; mimeType: string } }
        | { fileData: { fileUri: string; mimeType: string } };

      if (file.buffer.length <= 15 * 1024 * 1024) {
        docPart = {
          inlineData: {
            data: file.buffer.toString('base64'),
            mimeType: resolvedMime,
          },
        };
      } else {
        tempPath = path.join(os.tmpdir(), `educare_doc_${Date.now()}${ext || '.bin'}`);
        await fs.writeFile(tempPath, file.buffer);
        const uploaded = await ai.files.upload({
          file: tempPath,
          config: { mimeType: resolvedMime },
        });
        docPart = {
          fileData: {
            fileUri: uploaded.uri || '',
            mimeType: uploaded.mimeType || resolvedMime,
          },
        };
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [docPart, { text: taskPrompt }],
        config: {
          systemInstruction:
            "You are an academic document analyst for Mamun's EduCare. Be factual, well-structured, and strictly grounded in the uploaded file.",
        },
      });

      return res.json({
        analysis: response.text || '',
        fileName: file.originalname,
        mimeType: resolvedMime,
        mode,
      });
    } catch (error: unknown) {
      console.error('Document analysis error:', error);
      const parsed = parseGeminiError(error);
      return res.status(parsed.status).json({ error: parsed.message, requiresPaidKey: parsed.isPaidOrQuota });
    } finally {
      if (tempPath) {
        fs.unlink(tempPath).catch(() => {});
      }
    }
  });

  app.post('/api/ai/embed-search', optionalAuth, upload.single('file'), async (req: AuthedRequest, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      }

      const queryText = String(req.body?.query || '').trim().slice(0, 1000);
      const itemsRaw = String(req.body?.itemsJson || '[]');
      let items: Array<{
        id: string;
        type: string;
        title: string;
        subtitle?: string;
        text: string;
        route?: string;
        extra?: string;
      }> = [];

      try {
        const parsed = JSON.parse(itemsRaw);
        if (Array.isArray(parsed)) {
          items = parsed.slice(0, 60);
        }
      } catch {
        return res.status(400).json({ error: 'Invalid search catalog payload.' });
      }

      if (!queryText && !req.file) {
        return res.status(400).json({ error: 'Provide a search query or attach an image/audio clip.' });
      }

      const queryParts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
      if (queryText) queryParts.push({ text: queryText });
      if (req.file) {
        const mime = req.file.mimetype || 'image/png';
        if (!mime.startsWith('image/') && !mime.startsWith('audio/')) {
          return res.status(400).json({ error: 'Smart search attachment must be an image or audio clip.' });
        }
        queryParts.push({
          inlineData: {
            data: req.file.buffer.toString('base64'),
            mimeType: mime,
          },
        });
      }

      const queryEmbedRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: queryParts,
      });
      const queryVec = queryEmbedRes.embeddings?.[0]?.values;
      if (!queryVec || queryVec.length === 0) {
        return res.status(502).json({ error: 'Failed to compute embedding vector for query.' });
      }

      const uncached: Array<{ item: (typeof items)[number]; cacheKey: string }> = [];
      const itemVectors = new Map<string, number[]>();

      for (const item of items) {
        const contentStr = `${item.type}: ${item.title}. ${item.subtitle || ''}. ${item.text}`.slice(0, 1500);
        const hash = crypto.createHash('sha1').update(contentStr).digest('hex').slice(0, 12);
        const cacheKey = `${item.id}:${hash}`;
        const cachedVec = embedCorpusCache.get(cacheKey);
        if (cachedVec) {
          itemVectors.set(item.id, cachedVec);
        } else {
          uncached.push({ item: { ...item, text: contentStr }, cacheKey });
        }
      }

      if (uncached.length > 0) {
        const batchRes = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: uncached.map((u) => u.item.text),
        });
        const embeddings = batchRes.embeddings || [];
        uncached.forEach((u, idx) => {
          const values = embeddings[idx]?.values;
          if (values && values.length > 0) {
            if (embedCorpusCache.size > 500) {
              const oldest = embedCorpusCache.keys().next().value;
              if (oldest) embedCorpusCache.delete(oldest);
            }
            embedCorpusCache.set(u.cacheKey, values);
            itemVectors.set(u.item.id, values);
          }
        });
      }

      const ranked = items
        .map((item) => {
          const vec = itemVectors.get(item.id);
          const similarity = vec ? cosineSimilarity(queryVec, vec) : 0;
          return {
            ...item,
            similarity,
            scorePercent: Math.max(0, Math.min(100, Math.round(similarity * 100))),
          };
        })
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 10);

      return res.json({ model: 'gemini-embedding-2', results: ranked });
    } catch (error: unknown) {
      console.error('Embedding search error:', error);
      const parsed = parseGeminiError(error);
      return res.status(parsed.status).json({ error: parsed.message, requiresPaidKey: parsed.isPaidOrQuota });
    }
  });

  app.post('/api/ai/deep-research', optionalAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      }
      const { topic, focusArea = 'admission', locale = 'bn' } = req.body ?? {};
      if (typeof topic !== 'string' || !topic.trim() || topic.length > 1000) {
        return res.status(400).json({ error: 'Provide a valid research topic under 1000 characters.' });
      }

      const langInstruction =
        locale === 'bn'
          ? 'Write the final report in clear, well-structured Bengali (বাংলা) with cited sources and official links.'
          : 'Write the final report in clear, well-structured English with cited sources and official links.';

      const inputPrompt = `Conduct comprehensive, citation-backed research for a Bangladeshi HSC Humanities public university admission candidate on the following topic (${focusArea}):

"${topic.trim()}"

Include verified university circular references where applicable (DU Kha, CU B/D, RU A, JU, GST), clear comparison tables or structured takeaways, and cite official URLs. ${langInstruction}`;

      const interaction = await ai.interactions.create({
        agent: 'deep-research-preview-04-2026',
        input: inputPrompt,
        background: true,
        agent_config: {
          type: 'deep-research',
          thinking_summaries: 'auto',
        },
      });

      return res.json({ id: interaction.id, status: interaction.status });
    } catch (error: unknown) {
      console.error('Deep Research create error:', error);
      const parsed = parseGeminiError(error);
      return res.status(parsed.status).json({
        error: parsed.message,
        requiresPaidKey: parsed.isPaidOrQuota,
      });
    }
  });

  app.get('/api/ai/deep-research/:id', optionalAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      }
      const id = String(req.params.id || '').trim();
      if (!id) {
        return res.status(400).json({ error: 'Missing interaction ID.' });
      }

      const interaction = await ai.interactions.get(id);
      const thoughts: string[] = [];
      const searches: string[] = [];
      const reportChunks: string[] = [];

      for (const step of interaction.steps || []) {
        if (step.type === 'thought' && Array.isArray(step.summary)) {
          const text = step.summary
            .map((c) => ('text' in c && typeof c.text === 'string' ? c.text : ''))
            .filter(Boolean)
            .join('\n');
          if (text) thoughts.push(text);
        } else if (step.type === 'google_search_call') {
          const q = step.arguments?.queries;
          if (Array.isArray(q)) {
            searches.push(...q.filter((s): s is string => typeof s === 'string'));
          }
        } else if (step.type === 'model_output' && Array.isArray(step.content)) {
          const chunk = step.content
            .map((c) => ('text' in c && typeof c.text === 'string' ? c.text : ''))
            .filter(Boolean)
            .join('\n');
          if (chunk) reportChunks.push(chunk);
        }
      }

      const report = reportChunks.length > 0 ? reportChunks.join('\n\n') : interaction.output_text || '';
      const errors =
        Array.isArray(interaction.errors) && interaction.errors.length > 0
          ? interaction.errors.map((e) => e.message || String(e)).join('; ')
          : null;

      return res.json({
        id: interaction.id,
        status: interaction.status,
        thoughts: thoughts.slice(-6),
        searches: Array.from(new Set(searches)).slice(-12),
        report,
        error: errors,
      });
    } catch (error: unknown) {
      console.error('Deep Research poll error:', error);
      const parsed = parseGeminiError(error);
      return res.status(parsed.status).json({
        error: parsed.message,
        requiresPaidKey: parsed.isPaidOrQuota,
      });
    }
  });

  app.get('/api/ai/live-voices', async (_req: Request, res: Response) => {
    const fallbackVoices = [
      { name: 'Zephyr', label: 'Zephyr (Clear & Warm)' },
      { name: 'Puck', label: 'Puck (Upbeat & Crisp)' },
      { name: 'Kore', label: 'Kore (Balanced & Calm)' },
      { name: 'Charon', label: 'Charon (Deep & Steady)' },
      { name: 'Fenrir', label: 'Fenrir (Expressive)' },
      { name: 'Aoede', label: 'Aoede (Melodic)' },
    ];
    try {
      const liveAi = getLiveAiClient();
      if (!liveAi) return res.json({ voices: fallbackVoices, source: 'preset' });
      const listRes = await liveAi.voices.list({ type: ['prebuilt'], page_size: 20 });
      const fetched = (listRes.voices || [])
        .map((v) => {
          const rawName = v.id || v.display_name || '';
          const shortName = rawName.includes('/') ? rawName.split('/').pop() || rawName : rawName;
          if (!shortName) return null;
          return { name: shortName, label: v.display_name || shortName };
        })
        .filter((v): v is { name: string; label: string } => v !== null);

      return res.json({
        voices: fetched.length > 0 ? fetched : fallbackVoices,
        source: fetched.length > 0 ? 'api' : 'preset',
      });
    } catch {
      return res.json({ voices: fallbackVoices, source: 'preset' });
    }
  });

  // --- YouTube Channel Sync & Thumbnail Proxy ---

  app.get('/api/youtube/thumb/:videoId', async (req: Request, res: Response) => {
    try {
      const videoId = String(req.params.videoId || '').trim();
      if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return res.status(400).send('Invalid video ID');
      }

      const cached = thumbCache.get(videoId);
      if (cached && Date.now() - cached.cachedAt < 60 * 60 * 1000) {
        res.setHeader('Content-Type', cached.contentType);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        return res.send(cached.buf);
      }

      const candidates = [
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      ];

      for (const url of candidates) {
        const imgResp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (imgResp.ok) {
          const arrayBuf = await imgResp.arrayBuffer();
          const buf = Buffer.from(arrayBuf);
          const contentType = imgResp.headers.get('content-type') || 'image/jpeg';
          if (thumbCache.size > 100) {
            const oldestKey = thumbCache.keys().next().value;
            if (oldestKey) thumbCache.delete(oldestKey);
          }
          thumbCache.set(videoId, { buf, contentType, cachedAt: Date.now() });
          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          return res.send(buf);
        }
      }

      return res.status(404).send('Thumbnail not found');
    } catch {
      return res.status(502).send('Failed to load thumbnail');
    }
  });

  app.get('/api/youtube/videos', optionalAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const apiKey = process.env.YOUTUBE_API_KEY;
      const handle = (process.env.YOUTUBE_CHANNEL_HANDLE || 'Mamun-h8e1b').replace(/^@/, '');

      let forceRefresh = req.query.refresh === '1';
      if (forceRefresh) {
        if (req.authUser) {
          const v = await resolveAdminVerification(req.authUser);
          forceRefresh = v.whitelisted;
        } else {
          forceRefresh = false;
        }
      }
      if (!forceRefresh && youtubeCache && Date.now() - youtubeCache.fetchedAt < 15 * 60 * 1000) {
        return res.json({
          synced: true,
          cached: true,
          channelTitle: youtubeCache.channelTitle,
          videos: youtubeCache.videos,
        });
      }

      if (apiKey) {
        const channelResp = await fetch(
          `https://www.googleapis.com/youtube/v3/channels?part=contentDetails,snippet&forHandle=${encodeURIComponent(handle)}&key=${encodeURIComponent(apiKey)}`
        );
        if (channelResp.ok) {
          const channelData = (await channelResp.json()) as {
            items?: Array<{
              snippet?: { title?: string };
              contentDetails?: { relatedPlaylists?: { uploads?: string } };
            }>;
          };
          const channel = channelData.items?.[0];
          const uploadsId = channel?.contentDetails?.relatedPlaylists?.uploads;
          if (uploadsId) {
            const playlistResp = await fetch(
              `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=15&playlistId=${encodeURIComponent(uploadsId)}&key=${encodeURIComponent(apiKey)}`
            );
            if (playlistResp.ok) {
              const playlistData = (await playlistResp.json()) as {
                items?: Array<{
                  snippet?: {
                    title?: string;
                    description?: string;
                    publishedAt?: string;
                    resourceId?: { videoId?: string };
                    thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
                  };
                }>;
              };
              const videos = (playlistData.items || [])
                .map((item) => {
                  const s = item.snippet;
                  const videoId = s?.resourceId?.videoId;
                  if (!videoId || !s?.title) return null;
                  return {
                    youtubeVideoId: videoId,
                    title: s.title.slice(0, 220),
                    description: (s.description || '').slice(0, 1200),
                    thumbnailUrl:
                      s.thumbnails?.high?.url ||
                      s.thumbnails?.medium?.url ||
                      `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                    publishedAt: (s.publishedAt || new Date().toISOString()).slice(0, 10),
                    universityTag: inferUniTag(`${s.title} ${s.description || ''}`),
                  };
                })
                .filter((v): v is NonNullable<typeof v> => v !== null);

              youtubeCache = {
                fetchedAt: Date.now(),
                channelTitle: channel?.snippet?.title || "Mamun's EduCare",
                videos,
              };

              return res.json({
                synced: true,
                cached: false,
                source: 'api_sync',
                channelTitle: youtubeCache.channelTitle,
                videos,
              });
            }
          }
        }
      }

      const channelId = await resolveYoutubeChannelId(handle);
      if (!channelId) {
        return res.json({
          synced: false,
          reason: `Could not resolve YouTube channel for @${handle}`,
          fallbackChannelUrl: `https://www.youtube.com/@${handle}`,
          videos: [],
        });
      }

      const feedResp = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
        { headers: { 'User-Agent': 'Mozilla/5.0' } }
      );
      if (!feedResp.ok) {
        return res.status(502).json({
          synced: false,
          reason: `YouTube RSS feed returned ${feedResp.status}`,
          fallbackChannelUrl: `https://www.youtube.com/@${handle}`,
          videos: [],
        });
      }

      const xml = await feedResp.text();
      const channelTitleMatch = xml.match(/<feed[\s\S]*?<title>([\s\S]*?)<\/title>/);
      const channelTitle = channelTitleMatch ? decodeXml(channelTitleMatch[1].trim()) : "Mamun's Educare";

      const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
      const videos = entryMatches
        .map((entry) => {
          const videoId = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
          const rawTitle = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim();
          const published = entry.match(/<published>([^<]+)<\/published>/)?.[1]?.trim();
          const rawDesc = entry.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1]?.trim() || '';
          const thumbUrl =
            entry.match(/<media:thumbnail[^>]*url="([^"]+)"/)?.[1] ||
            (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '');

          if (!videoId || !rawTitle) return null;
          const title = decodeXml(rawTitle).slice(0, 220);
          const description = decodeXml(rawDesc).slice(0, 1200);

          return {
            youtubeVideoId: videoId,
            title,
            description,
            thumbnailUrl: thumbUrl,
            publishedAt: (published || new Date().toISOString()).slice(0, 10),
            universityTag: inferUniTag(`${title} ${description}`),
          };
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);

      youtubeCache = { fetchedAt: Date.now(), channelTitle, videos };

      return res.json({
        synced: true,
        cached: false,
        source: 'rss_feed',
        channelTitle,
        videos,
      });
    } catch (error) {
      console.error('YouTube sync error:', error);
      return res.status(500).json({ synced: false, error: 'Failed to synchronize YouTube videos.' });
    }
  });

  app.get('/api/payments/gateway-status', (_req, res) => {
    res.json({
      manualVerificationEnabled: true,
      methods: ['bkash_manual', 'nagad_manual'],
    });
  });

  return app;
}
