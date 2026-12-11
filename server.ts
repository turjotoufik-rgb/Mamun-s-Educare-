import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Modality, ThinkingLevel } from '@google/genai';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminAuth = getAuth();

type AdminRoleType = 'super_admin' | 'content_admin';

interface AdminVerificationResult {
  authenticated: boolean;
  uid: string;
  email: string;
  emailVerified: boolean;
  isGmail: boolean;
  whitelisted: boolean;
  role: AdminRoleType | null;
  isDefaultOwner: boolean;
  source:
    | 'bootstrap_owner'
    | 'firestore_whitelist'
    | 'env_whitelist'
    | 'server_whitelist'
    | 'unverified'
    | 'non_gmail'
    | 'none';
}

interface ServerWhitelistEntry {
  email: string;
  role: AdminRoleType;
  fullName?: string;
  addedByEmail?: string;
  createdAt?: string;
  updatedAt: string;
}

interface AuthedRequest extends Request {
  authUser?: DecodedIdToken;
  rawIdToken?: string;
  adminVerification?: AdminVerificationResult;
}

const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'turjotoufik@gmail.com';
const GMAIL_ADDRESS_REGEX = /^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/;
const ADMIN_WHITELIST_FILE = path.join(__dirname, '.data', 'admin-whitelist.json');
const FIRESTORE_DB_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  firebaseConfig.projectId
)}/databases/${encodeURIComponent(FIRESTORE_DB_ID)}/documents`;

function normalizeEmail(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function isValidGmailAddress(email: string): boolean {
  return email.length >= 11 && email.length <= 200 && GMAIL_ADDRESS_REGEX.test(email);
}

function getEnvWhitelistEmails(): Set<string> {
  const raw = process.env.ADMIN_WHITELIST_EMAILS || '';
  const set = new Set<string>();
  for (const part of raw.split(',')) {
    const email = normalizeEmail(part);
    if (isValidGmailAddress(email) && email !== BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      set.add(email);
    }
  }
  return set;
}

const serverWhitelistMap = new Map<string, ServerWhitelistEntry>();
let whitelistHydrated = false;

async function ensureServerWhitelistLoaded(): Promise<void> {
  if (whitelistHydrated) return;
  whitelistHydrated = true;
  try {
    const raw = await fs.readFile(ADMIN_WHITELIST_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Partial<ServerWhitelistEntry>;
        const email = normalizeEmail(rec.email);
        const role: AdminRoleType = rec.role === 'super_admin' ? 'super_admin' : 'content_admin';
        if (isValidGmailAddress(email) && email !== BOOTSTRAP_SUPER_ADMIN_EMAIL) {
          serverWhitelistMap.set(email, {
            email,
            role,
            fullName: typeof rec.fullName === 'string' ? rec.fullName.trim().slice(0, 120) : '',
            addedByEmail: normalizeEmail(rec.addedByEmail) || BOOTSTRAP_SUPER_ADMIN_EMAIL,
            createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : undefined,
            updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
          });
        }
      }
    }
  } catch {
    // No persisted whitelist file yet; start cleanly
  }
}

async function persistServerWhitelist(): Promise<void> {
  try {
    await fs.mkdir(path.dirname(ADMIN_WHITELIST_FILE), { recursive: true });
    const entries = Array.from(serverWhitelistMap.values()).sort((a, b) => a.email.localeCompare(b.email));
    await fs.writeFile(ADMIN_WHITELIST_FILE, JSON.stringify(entries, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist server admin whitelist:', err);
  }
}

interface FirestoreDocumentJson {
  name?: string;
  fields?: Record<string, { stringValue?: string; timestampValue?: string }>;
}

function parseFirestoreAdminDoc(docJson: FirestoreDocumentJson): ServerWhitelistEntry | null {
  const fields = docJson.fields;
  if (!fields) return null;
  const email = normalizeEmail(fields.email?.stringValue);
  if (!isValidGmailAddress(email)) return null;
  const rawRole = fields.role?.stringValue;
  const role: AdminRoleType = rawRole === 'super_admin' ? 'super_admin' : 'content_admin';
  return {
    email,
    role,
    fullName: (fields.fullName?.stringValue || '').trim().slice(0, 120),
    addedByEmail: normalizeEmail(fields.addedByEmail?.stringValue) || BOOTSTRAP_SUPER_ADMIN_EMAIL,
    createdAt: fields.createdAt?.timestampValue,
    updatedAt: fields.createdAt?.timestampValue || new Date().toISOString(),
  };
}

async function fetchFirestoreAdminDoc(
  email: string,
  idToken: string
): Promise<{ status: 'found'; entry: ServerWhitelistEntry } | { status: 'not_found' } | { status: 'error' }> {
  try {
    const resp = await fetch(`${FIRESTORE_REST_BASE}/admins/${encodeURIComponent(email)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (resp.status === 404) {
      return { status: 'not_found' };
    }
    if (!resp.ok) {
      return { status: 'error' };
    }
    const docJson = (await resp.json()) as FirestoreDocumentJson;
    const entry = parseFirestoreAdminDoc(docJson);
    if (!entry || entry.email !== email) {
      return { status: 'not_found' };
    }
    return { status: 'found', entry };
  } catch {
    return { status: 'error' };
  }
}

async function listFirestoreAdminDocs(superAdminIdToken: string): Promise<ServerWhitelistEntry[] | null> {
  try {
    const resp = await fetch(`${FIRESTORE_REST_BASE}/admins?pageSize=200`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${superAdminIdToken}`,
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { documents?: FirestoreDocumentJson[] };
    const entries: ServerWhitelistEntry[] = [];
    for (const docItem of data.documents || []) {
      const parsed = parseFirestoreAdminDoc(docItem);
      if (parsed && parsed.email !== BOOTSTRAP_SUPER_ADMIN_EMAIL) {
        entries.push(parsed);
      }
    }
    return entries;
  } catch {
    return null;
  }
}

async function upsertFirestoreAdminDoc(
  entry: ServerWhitelistEntry,
  superAdminIdToken: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const existingResp = await fetch(`${FIRESTORE_REST_BASE}/admins/${encodeURIComponent(entry.email)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${superAdminIdToken}` },
    });

    const resourceName = `projects/${firebaseConfig.projectId}/databases/${FIRESTORE_DB_ID}/documents/admins/${entry.email}`;
    const baseFields: Record<string, { stringValue?: string; timestampValue?: string }> = {
      email: { stringValue: entry.email },
      role: { stringValue: entry.role },
      addedByEmail: { stringValue: entry.addedByEmail || BOOTSTRAP_SUPER_ADMIN_EMAIL },
    };
    if (entry.fullName) {
      baseFields.fullName = { stringValue: entry.fullName };
    }

    if (existingResp.ok) {
      const existingJson = (await existingResp.json()) as FirestoreDocumentJson;
      const existingCreatedAt = existingJson.fields?.createdAt?.timestampValue || new Date().toISOString();
      baseFields.createdAt = { timestampValue: existingCreatedAt };

      const commitResp = await fetch(`${FIRESTORE_REST_BASE}:commit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${superAdminIdToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          writes: [
            {
              currentDocument: { exists: true },
              update: {
                name: resourceName,
                fields: baseFields,
              },
            },
          ],
        }),
      });
      if (!commitResp.ok) {
        const errText = await commitResp.text();
        return { ok: false, error: `Firestore update rejected (${commitResp.status}): ${errText.slice(0, 200)}` };
      }
      return { ok: true };
    }

    const commitResp = await fetch(`${FIRESTORE_REST_BASE}:commit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${superAdminIdToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        writes: [
          {
            currentDocument: { exists: false },
            update: {
              name: resourceName,
              fields: baseFields,
            },
            updateTransforms: [
              {
                fieldPath: 'createdAt',
                setToServerValue: 'REQUEST_TIME',
              },
            ],
          },
        ],
      }),
    });
    if (!commitResp.ok) {
      const errText = await commitResp.text();
      return { ok: false, error: `Firestore create rejected (${commitResp.status}): ${errText.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to sync Firestore whitelist.' };
  }
}

async function deleteFirestoreAdminDoc(
  email: string,
  superAdminIdToken: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const resp = await fetch(`${FIRESTORE_REST_BASE}/admins/${encodeURIComponent(email)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${superAdminIdToken}`,
      },
    });
    if (!resp.ok && resp.status !== 404) {
      const errText = await resp.text();
      return { ok: false, error: `Firestore delete rejected (${resp.status}): ${errText.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete from Firestore whitelist.' };
  }
}

async function verifyAdminWithWhitelist(
  decoded: DecodedIdToken,
  rawIdToken: string
): Promise<AdminVerificationResult> {
  await ensureServerWhitelistLoaded();
  const email = normalizeEmail(decoded.email);
  const emailVerified = Boolean(decoded.email_verified);
  const isGmail = isValidGmailAddress(email);

  if (!email || !emailVerified) {
    return {
      authenticated: true,
      uid: decoded.uid,
      email,
      emailVerified: false,
      isGmail,
      whitelisted: false,
      role: null,
      isDefaultOwner: false,
      source: 'unverified',
    };
  }

  if (!isGmail) {
    return {
      authenticated: true,
      uid: decoded.uid,
      email,
      emailVerified: true,
      isGmail: false,
      whitelisted: false,
      role: null,
      isDefaultOwner: false,
      source: 'non_gmail',
    };
  }

  if (email === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
    return {
      authenticated: true,
      uid: decoded.uid,
      email,
      emailVerified: true,
      isGmail: true,
      whitelisted: true,
      role: 'super_admin',
      isDefaultOwner: true,
      source: 'bootstrap_owner',
    };
  }

  const fsResult = await fetchFirestoreAdminDoc(email, rawIdToken);
  if (fsResult.status === 'found') {
    serverWhitelistMap.set(email, fsResult.entry);
    await persistServerWhitelist();
    return {
      authenticated: true,
      uid: decoded.uid,
      email,
      emailVerified: true,
      isGmail: true,
      whitelisted: true,
      role: fsResult.entry.role,
      isDefaultOwner: false,
      source: 'firestore_whitelist',
    };
  }

  const envAllowlist = getEnvWhitelistEmails();
  if (fsResult.status === 'not_found') {
    if (serverWhitelistMap.has(email)) {
      serverWhitelistMap.delete(email);
      await persistServerWhitelist();
    }
    if (envAllowlist.has(email)) {
      return {
        authenticated: true,
        uid: decoded.uid,
        email,
        emailVerified: true,
        isGmail: true,
        whitelisted: true,
        role: 'content_admin',
        isDefaultOwner: false,
        source: 'env_whitelist',
      };
    }
    return {
      authenticated: true,
      uid: decoded.uid,
      email,
      emailVerified: true,
      isGmail: true,
      whitelisted: false,
      role: null,
      isDefaultOwner: false,
      source: 'none',
    };
  }

  // Fallback to server-side persisted whitelist / env allowlist if Firestore REST is temporarily unreachable
  const localEntry = serverWhitelistMap.get(email);
  if (localEntry) {
    return {
      authenticated: true,
      uid: decoded.uid,
      email,
      emailVerified: true,
      isGmail: true,
      whitelisted: true,
      role: localEntry.role,
      isDefaultOwner: false,
      source: 'server_whitelist',
    };
  }
  if (envAllowlist.has(email)) {
    return {
      authenticated: true,
      uid: decoded.uid,
      email,
      emailVerified: true,
      isGmail: true,
      whitelisted: true,
      role: 'content_admin',
      isDefaultOwner: false,
      source: 'env_whitelist',
    };
  }

  return {
    authenticated: true,
    uid: decoded.uid,
    email,
    emailVerified: true,
    isGmail: true,
    whitelisted: false,
    role: null,
    isDefaultOwner: false,
    source: 'none',
  };
}

function buildWhitelistView(): Array<ServerWhitelistEntry & { isDefaultOwner: boolean; source: string }> {
  const envAllowlist = getEnvWhitelistEmails();
  const combined = new Map<string, ServerWhitelistEntry & { isDefaultOwner: boolean; source: string }>();

  combined.set(BOOTSTRAP_SUPER_ADMIN_EMAIL, {
    email: BOOTSTRAP_SUPER_ADMIN_EMAIL,
    role: 'super_admin',
    fullName: 'Default Super Admin',
    addedByEmail: BOOTSTRAP_SUPER_ADMIN_EMAIL,
    updatedAt: new Date().toISOString(),
    isDefaultOwner: true,
    source: 'bootstrap_owner',
  });

  for (const envEmail of envAllowlist) {
    combined.set(envEmail, {
      email: envEmail,
      role: 'content_admin',
      fullName: '',
      addedByEmail: BOOTSTRAP_SUPER_ADMIN_EMAIL,
      updatedAt: new Date().toISOString(),
      isDefaultOwner: false,
      source: 'env_whitelist',
    });
  }

  for (const [email, entry] of serverWhitelistMap.entries()) {
    combined.set(email, {
      ...entry,
      isDefaultOwner: false,
      source: 'firestore_whitelist',
    });
  }

  return Array.from(combined.values()).sort((a, b) => {
    if (a.isDefaultOwner) return -1;
    if (b.isDefaultOwner) return 1;
    return a.email.localeCompare(b.email);
  });
}

// Module-scope GoogleGenAI singletons (refresh automatically if env key changes)
let standardAiClient: GoogleGenAI | null = null;
let standardAiKey = '';
function getAiClient(): GoogleGenAI | null {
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
function getLiveAiClient(): GoogleGenAI | null {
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

function parseGeminiError(error: unknown): { status: number; message: string; isPaidOrQuota: boolean } {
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

async function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) {
      try {
        req.authUser = await adminAuth.verifyIdToken(token);
        req.rawIdToken = token;
      } catch {
        // Proceed as unauthenticated guest for public AI/catalog endpoints
      }
    }
  }
  next();
}

async function requireVerifiedAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication Bearer token is required.' });
  }
  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication Bearer token is required.' });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email || !decoded.email_verified) {
      return res.status(403).json({
        error: 'A verified Google / Gmail email address is required.',
      });
    }
    req.authUser = decoded;
    req.rawIdToken = token;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  await requireVerifiedAuth(req, res, async () => {
    if (!req.authUser || !req.rawIdToken) return;
    const verification = await verifyAdminWithWhitelist(req.authUser, req.rawIdToken);
    req.adminVerification = verification;
    if (!verification.isGmail) {
      return res.status(403).json({
        error: 'Only verified Gmail addresses (@gmail.com) are permitted in the administrator whitelist.',
        verification,
      });
    }
    if (!verification.whitelisted || !verification.role) {
      return res.status(403).json({
        error: `Access denied: ${verification.email} is not on the administrator whitelist.`,
        verification,
      });
    }
    next();
  });
}

async function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  await requireAdmin(req, res, () => {
    if (req.adminVerification?.role !== 'super_admin') {
      return res.status(403).json({
        error: 'Super Admin privileges are required to manage the administrator whitelist.',
      });
    }
    next();
  });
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: "Mamun's EduCare API" });
  });

  // Server-Side Admin Authentication & Gmail Whitelist Verification
  const handleVerifyAdmin = async (req: AuthedRequest, res: Response) => {
    if (!req.authUser || !req.rawIdToken) {
      return res.status(401).json({ error: 'Valid Firebase ID token required.' });
    }
    const verification = await verifyAdminWithWhitelist(req.authUser, req.rawIdToken);
    return res.json(verification);
  };

  app.get('/api/auth/verify-admin', requireVerifiedAuth, handleVerifyAdmin);
  app.post('/api/auth/verify-admin', requireVerifiedAuth, handleVerifyAdmin);

  app.get('/api/admin/whitelist', requireSuperAdmin, async (req: AuthedRequest, res: Response) => {
    await ensureServerWhitelistLoaded();
    const firestoreEntries = req.rawIdToken ? await listFirestoreAdminDocs(req.rawIdToken) : null;
    if (firestoreEntries) {
      serverWhitelistMap.clear();
      for (const entry of firestoreEntries) {
        serverWhitelistMap.set(entry.email, entry);
      }
      await persistServerWhitelist();
    }
    return res.json({
      whitelist: buildWhitelistView(),
      syncedFromFirestore: firestoreEntries !== null,
    });
  });

  app.post('/api/admin/whitelist', requireSuperAdmin, async (req: AuthedRequest, res: Response) => {
    await ensureServerWhitelistLoaded();
    const email = normalizeEmail(req.body?.email);
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : '';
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

    const entry: ServerWhitelistEntry = {
      email,
      role: requestedRole,
      fullName,
      addedByEmail: normalizeEmail(req.authUser?.email) || BOOTSTRAP_SUPER_ADMIN_EMAIL,
      updatedAt: new Date().toISOString(),
    };

    const fsRes = await upsertFirestoreAdminDoc(entry, req.rawIdToken!);
    if (!fsRes.ok) {
      return res.status(502).json({
        error: fsRes.error || 'Failed to save administrator to Firestore whitelist.',
      });
    }

    serverWhitelistMap.set(email, entry);
    await persistServerWhitelist();

    return res.status(201).json({
      ok: true,
      entry,
      whitelist: buildWhitelistView(),
    });
  });

  app.delete('/api/admin/whitelist/:email', requireSuperAdmin, async (req: AuthedRequest, res: Response) => {
    await ensureServerWhitelistLoaded();
    const targetEmail = normalizeEmail(decodeURIComponent(String(req.params.email || '')));
    if (!isValidGmailAddress(targetEmail)) {
      return res.status(400).json({ error: 'Invalid Gmail address.' });
    }
    if (targetEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      return res.status(400).json({ error: 'The protected default Super Admin cannot be removed.' });
    }

    const fsRes = await deleteFirestoreAdminDoc(targetEmail, req.rawIdToken!);
    if (!fsRes.ok) {
      return res.status(502).json({
        error: fsRes.error || 'Failed to revoke administrator from Firestore whitelist.',
      });
    }

    serverWhitelistMap.delete(targetEmail);
    await persistServerWhitelist();

    return res.json({
      ok: true,
      removedEmail: targetEmail,
      whitelist: buildWhitelistView(),
    });
  });

  // 1. Multi-Turn Grounded AI Tutor & Admission Chat (with model routing)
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

  // 2. Document & File Analysis (PDF, DOCX, XLSX, PPTX via gemini-4-hydrogen)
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
        ALLOWED_DOC_MIMES.has(file.mimetype)
          ? file.mimetype
          : DOC_EXTENSION_MIME_MAP[ext];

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

  // 3. Multimodal Semantic Search & Match (gemini-embedding-2 + cosine similarity)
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
      if (queryText) {
        queryParts.push({ text: queryText });
      }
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

      // Compute or retrieve cached vectors for catalog items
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

      return res.json({
        model: 'gemini-embedding-2',
        results: ranked,
      });
    } catch (error: unknown) {
      console.error('Embedding search error:', error);
      const parsed = parseGeminiError(error);
      return res.status(parsed.status).json({ error: parsed.message, requiresPaidKey: parsed.isPaidOrQuota });
    }
  });

  // 4. Deep Research Agent (Interactions API: deep-research-preview-04-2026)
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

      return res.json({
        id: interaction.id,
        status: interaction.status,
      });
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

      const report =
        reportChunks.length > 0 ? reportChunks.join('\n\n') : interaction.output_text || '';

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

  // 5. Available Live Preset Voices (v1beta voices.list with curated fallback)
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
      if (!liveAi) {
        return res.json({ voices: fallbackVoices, source: 'preset' });
      }
      const listRes = await liveAi.voices.list({ type: ['prebuilt'], page_size: 20 });
      const fetched = (listRes.voices || [])
        .map((v) => {
          const rawName = v.id || v.display_name || '';
          const shortName = rawName.includes('/') ? rawName.split('/').pop() || rawName : rawName;
          if (!shortName) return null;
          return {
            name: shortName,
            label: v.display_name || shortName,
          };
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

  // Helper: decode basic XML entities from YouTube Atom feed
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

  let resolvedHandleCache: Record<string, string> = {
    'mamun-h8e1b': 'UCFv_KnXcsPuzcG449MaMD9w',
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
      // Fall through to cached channel ID if network lookup fails
    }
    return resolvedHandleCache[key] || null;
  }

  const thumbCache = new Map<string, { buf: Buffer; contentType: string; cachedAt: number }>();

  // Same-origin YouTube thumbnail proxy so feed previews always render immediately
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

  // YouTube Channel Live Feed Sync (Data API v3 when key exists, public RSS feed by default) for @Mamun-h8e1b
  app.get('/api/youtube/videos', optionalAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const apiKey = process.env.YOUTUBE_API_KEY;
      const handle = (process.env.YOUTUBE_CHANNEL_HANDLE || 'Mamun-h8e1b').replace(/^@/, '');

      let forceRefresh = req.query.refresh === '1';
      if (forceRefresh) {
        if (req.authUser && req.rawIdToken) {
          const v = await verifyAdminWithWhitelist(req.authUser, req.rawIdToken);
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

      // Public YouTube Channel Atom/RSS Feed (works automatically without API key)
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

      youtubeCache = {
        fetchedAt: Date.now(),
        channelTitle,
        videos,
      };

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

  // Payment Gateway Status & Adapter (SSLCOMMERZ / aamarPay ready)
  app.get('/api/payments/gateway-status', (_req, res) => {
    const sslcommerzConfigured = Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWD);
    const aamarpayConfigured = Boolean(process.env.AAMARPAY_STORE_ID && process.env.AAMARPAY_SIGNATURE_KEY);
    res.json({
      manualVerificationEnabled: true,
      sslcommerzConfigured,
      aamarpayConfigured,
      isSandbox: process.env.SSLCOMMERZ_IS_SANDBOX !== 'false',
    });
  });

  app.post('/api/payments/sslcommerz/init', optionalAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required to initiate gateway payment.' });
    }
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWD;
    if (!storeId || !storePasswd) {
      return res.status(503).json({
        configured: false,
        error: 'SSLCOMMERZ merchant credentials are not configured yet. Please use Manual bKash/Nagad verification.',
      });
    }

    const { amount, transactionId, courseTitle, customerName, customerEmail, customerPhone } = req.body ?? {};
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || typeof transactionId !== 'string' || !transactionId.trim()) {
      return res.status(400).json({ error: 'Valid positive payment amount and transactionId are required.' });
    }
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const isSandbox = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';
    const endpoint = isSandbox
      ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';

    try {
      const form = new URLSearchParams({
        store_id: storeId,
        store_passwd: storePasswd,
        total_amount: String(parsedAmount),
        currency: 'BDT',
        tran_id: transactionId.trim().slice(0, 64),
        success_url: `${appUrl}/dashboard?payment=success&tran_id=${encodeURIComponent(String(transactionId))}`,
        fail_url: `${appUrl}/dashboard?payment=failed&tran_id=${encodeURIComponent(String(transactionId))}`,
        cancel_url: `${appUrl}/dashboard?payment=cancelled&tran_id=${encodeURIComponent(String(transactionId))}`,
        ipn_url: `${appUrl}/api/payments/sslcommerz/ipn`,
        product_name: String(courseTitle || 'Admission Batch').slice(0, 100),
        product_category: 'Education',
        product_profile: 'non-physical-goods',
        cus_name: String(customerName || 'Student'),
        cus_email: String(customerEmail || req.authUser.email || 'student@mamunseducare.com'),
        cus_phone: String(customerPhone || '01700000000'),
        cus_add1: 'Bangladesh',
        cus_city: 'Dhaka',
        cus_country: 'Bangladesh',
        shipping_method: 'NO',
      });

      const gwRes = await fetch(endpoint, {
        method: 'POST',
        body: form,
      });
      const gwData = (await gwRes.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
      if (gwData.status === 'SUCCESS' && gwData.GatewayPageURL) {
        return res.json({ configured: true, gatewayPageUrl: gwData.GatewayPageURL });
      }
      return res.status(400).json({ configured: true, error: gwData.failedreason || 'Failed to create gateway session.' });
    } catch (err) {
      console.error('SSLCOMMERZ init error:', err);
      return res.status(500).json({ error: 'Unable to reach SSLCOMMERZ gateway.' });
    }
  });

  app.post('/api/payments/sslcommerz/validate', optionalAuth, async (req: AuthedRequest, res: Response) => {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWD;
    const { valId } = req.body ?? {};
    if (!storeId || !storePasswd || !valId) {
      return res.status(400).json({ valid: false, error: 'Missing gateway validation credentials or val_id.' });
    }

    const isSandbox = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';
    const base = isSandbox
      ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
      : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';

    try {
      const url = `${base}?val_id=${encodeURIComponent(String(valId))}&store_id=${encodeURIComponent(storeId)}&store_passwd=${encodeURIComponent(storePasswd)}&format=json`;
      const valRes = await fetch(url);
      const valData = (await valRes.json()) as { status?: string; tran_id?: string; amount?: string };
      const isValid = valData.status === 'VALID' || valData.status === 'VALIDATED';
      return res.json({ valid: isValid, status: valData.status, tranId: valData.tran_id, amount: valData.amount });
    } catch (err) {
      console.error('SSLCOMMERZ validation error:', err);
      return res.status(500).json({ valid: false, error: 'Gateway validation check failed.' });
    }
  });

  app.post('/api/payments/sslcommerz/ipn', (req: Request, res: Response) => {
    const { tran_id, val_id, status } = req.body ?? {};
    if (!tran_id || !val_id) {
      return res.status(400).json({ received: false });
    }
    return res.json({ received: true, tranId: tran_id, status: status || 'PENDING' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Create HTTP server & attach WebSocket bridges exclusively for /ws/live-voice and /ws/live-translate
  const httpServer = createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws/live-voice' && reqUrl.pathname !== '/ws/live-translate') {
      // Leave Vite HMR or unrelated upgrades untouched
      return;
    }

    liveWss.handleUpgrade(req, socket, head, async (ws: WebSocket) => {
      const liveAi = getLiveAiClient();
      if (!liveAi) {
        ws.send(JSON.stringify({ type: 'error', message: 'GEMINI_API_KEY is not configured on the server.' }));
        ws.close();
        return;
      }

      const mode = reqUrl.pathname === '/ws/live-translate' ? 'translate' : 'voice';
      const voiceName = reqUrl.searchParams.get('voice') || 'Zephyr';
      const targetLanguage = reqUrl.searchParams.get('targetLanguage') || 'en';
      const locale = reqUrl.searchParams.get('locale') || 'bn';

      type LiveSessionHandle = Awaited<ReturnType<typeof liveAi.live.connect>>;
      let session: LiveSessionHandle | null = null;
      let closed = false;

      const safeSend = (payload: unknown) => {
        if (!closed && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
        }
      };

      try {
        if (mode === 'translate') {
          // gemini-4-live-translate: NO tools, NO thinkingConfig, audio-only translation
          session = await liveAi.live.connect({
            model: 'gemini-4-live-translate',
            config: {
              responseModalities: [Modality.AUDIO],
              translationConfig: {
                targetLanguageCode: targetLanguage,
                echoTargetLanguage: false,
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              ...(voiceName
                ? {
                    speechConfig: {
                      voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                    },
                  }
                : {}),
            },
            callbacks: {
              onopen: () => safeSend({ type: 'ready', mode: 'translate', targetLanguage }),
              onmessage: (message) => {
                const sc = message.serverContent;
                if (sc?.interrupted) {
                  safeSend({ type: 'interrupted' });
                }
                if (sc?.inputTranscription?.text) {
                  safeSend({ type: 'input_transcript', text: sc.inputTranscription.text });
                }
                if (sc?.outputTranscription?.text) {
                  safeSend({ type: 'output_transcript', text: sc.outputTranscription.text });
                }
                for (const part of sc?.modelTurn?.parts || []) {
                  if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/')) {
                    safeSend({
                      type: 'audio',
                      data: part.inlineData.data,
                      mimeType: part.inlineData.mimeType,
                    });
                  }
                }
                if (sc?.turnComplete) {
                  safeSend({ type: 'turn_complete' });
                }
              },
              onerror: (err) => {
                safeSend({ type: 'error', message: err?.message || 'Live translation error occurred.' });
              },
              onclose: () => {
                safeSend({ type: 'closed' });
              },
            },
          });
        } else {
          // gemini-4-live: Conversational Voice Tutor
          const voiceInstruction = `You are Mamun's EduCare Voice Admission Tutor for Bangladeshi HSC Humanities students (DU Kha, CU B/D, RU A, JU, and GST). Keep answers warm, clear, natural for spoken conversation, and under 3-4 concise sentences per turn unless asked for more detail. Speak naturally in ${
            locale === 'bn' ? 'Bengali (বাংলা) unless the student speaks English' : 'English or Bengali matching the student'
          }.`;

          session = await liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName } },
              },
              systemInstruction: voiceInstruction,
            },
            callbacks: {
              onopen: () => safeSend({ type: 'ready', mode: 'voice', voiceName }),
              onmessage: (message) => {
                const sc = message.serverContent;
                if (sc?.interrupted) {
                  safeSend({ type: 'interrupted' });
                }
                if (sc?.inputTranscription?.text) {
                  safeSend({ type: 'input_transcript', text: sc.inputTranscription.text });
                }
                if (sc?.outputTranscription?.text) {
                  safeSend({ type: 'output_transcript', text: sc.outputTranscription.text });
                }
                for (const part of sc?.modelTurn?.parts || []) {
                  if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/')) {
                    safeSend({
                      type: 'audio',
                      data: part.inlineData.data,
                      mimeType: part.inlineData.mimeType,
                    });
                  }
                }
                if (sc?.turnComplete) {
                  safeSend({ type: 'turn_complete' });
                }
              },
              onerror: (err) => {
                safeSend({ type: 'error', message: err?.message || 'Live voice session error occurred.' });
              },
              onclose: () => {
                safeSend({ type: 'closed' });
              },
            },
          });
        }
      } catch (err) {
        const parsed = parseGeminiError(err);
        safeSend({ type: 'error', message: parsed.message, requiresPaidKey: parsed.isPaidOrQuota });
        ws.close();
        return;
      }

      ws.on('message', (raw) => {
        if (!session || closed) return;
        try {
          const msg = JSON.parse(raw.toString()) as { type?: string; data?: string; text?: string };
          if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
            session.sendRealtimeInput({
              audio: {
                data: msg.data,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          } else if (mode === 'voice' && msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
            session.sendClientContent({
              turns: [{ role: 'user', parts: [{ text: msg.text.trim() }] }],
              turnComplete: true,
            });
          } else if (msg.type === 'audio_end') {
            session.sendRealtimeInput({ audioStreamEnd: true });
          }
        } catch {
          // Ignore malformed control frames
        }
      });

      ws.on('close', () => {
        closed = true;
        try {
          session?.close();
        } catch {
          // Ignore cleanup errors
        }
      });
    });
  });

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Mamun's EduCare server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
