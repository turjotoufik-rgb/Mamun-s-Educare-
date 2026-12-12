import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getMongoDb, isMongoConfigured } from './mongo';

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'turjotoufik@gmail.com';
const GMAIL_REGEX = /^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SESSION_COOKIE_NAME = 'educare_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

const g = globalThis as unknown as { __educareSessionSecret?: string };
function getSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (!g.__educareSessionSecret) {
    g.__educareSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return g.__educareSessionSecret;
}

export type AdminRoleType = 'super_admin' | 'content_admin';

export interface AuthSessionPayload {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  iat: number;
  exp: number;
}

export interface AdminVerificationResult {
  uid: string;
  email: string;
  emailVerified: boolean;
  isGmail: boolean;
  whitelisted: boolean;
  role: AdminRoleType | null;
  source: 'bootstrap_owner' | 'env_whitelist' | 'mongo_whitelist' | 'non_gmail' | 'unverified' | 'none';
}

export interface AuthedRequest extends Request {
  authUser?: AuthSessionPayload;
  authTransport?: 'bearer' | 'cookie';
  adminVerification?: AdminVerificationResult;
}

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidEmailAddress(email: string): boolean {
  return email.length > 3 && email.length <= 254 && EMAIL_REGEX.test(email);
}

export function isValidGmailAddress(email: string): boolean {
  return GMAIL_REGEX.test(email) && email.length <= 254;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, buf) => {
      if (err) reject(err);
      else resolve(buf);
    });
  });
  return `scrypt:${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (typeof storedHash !== 'string' || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;

  const expected = Buffer.from(hexHash, 'hex');
  const actual = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, expected.length, (err, buf) => {
      if (err) reject(err);
      else resolve(buf);
    });
  });

  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signSessionToken(user: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: AuthSessionPayload = {
    uid: user.uid,
    email: normalizeEmail(user.email),
    displayName: user.displayName,
    emailVerified: user.emailVerified,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): AuthSessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const data = `${headerB64}.${payloadB64}`;
    const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest();
    const providedSig = Buffer.from(sigB64, 'base64url');
    if (providedSig.length !== expectedSig.length || !crypto.timingSafeEqual(providedSig, expectedSig)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(payloadB64)) as Partial<AuthSessionPayload>;
    if (!decoded.uid || !decoded.email || typeof decoded.exp !== 'number') return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      uid: String(decoded.uid),
      email: normalizeEmail(decoded.email),
      displayName: String(decoded.displayName || ''),
      emailVerified: Boolean(decoded.emailVerified),
      iat: Number(decoded.iat || 0),
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || proto.includes('https');
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function getEnvAdminEmails(): string[] {
  const raw = process.env.ADMIN_WHITELIST_EMAILS || '';
  return raw
    .split(',')
    .map((e) => normalizeEmail(e))
    .filter((e) => isValidGmailAddress(e));
}

export async function resolveAdminVerification(user: AuthSessionPayload): Promise<AdminVerificationResult> {
  const email = normalizeEmail(user.email);
  const isGmail = isValidGmailAddress(email);

  if (!user.emailVerified) {
    return {
      uid: user.uid,
      email,
      emailVerified: false,
      isGmail,
      whitelisted: false,
      role: null,
      source: 'unverified',
    };
  }

  if (!isGmail) {
    return {
      uid: user.uid,
      email,
      emailVerified: true,
      isGmail: false,
      whitelisted: false,
      role: null,
      source: 'non_gmail',
    };
  }

  if (email === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
    return {
      uid: user.uid,
      email,
      emailVerified: true,
      isGmail: true,
      whitelisted: true,
      role: 'super_admin',
      source: 'bootstrap_owner',
    };
  }

  if (getEnvAdminEmails().includes(email)) {
    return {
      uid: user.uid,
      email,
      emailVerified: true,
      isGmail: true,
      whitelisted: true,
      role: 'super_admin',
      source: 'env_whitelist',
    };
  }

  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      const adminDoc = await db.collection('admins').findOne({ email });
      if (adminDoc) {
        return {
          uid: user.uid,
          email,
          emailVerified: true,
          isGmail: true,
          whitelisted: true,
          role: adminDoc.role === 'super_admin' ? 'super_admin' : 'content_admin',
          source: 'mongo_whitelist',
        };
      }
    } catch {
      // Ignore transient lookup error
    }
  }

  return {
    uid: user.uid,
    email,
    emailVerified: true,
    isGmail: true,
    whitelisted: false,
    role: null,
    source: 'none',
  };
}

function extractToken(req: Request): { token: string; transport: 'bearer' | 'cookie' } | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) return { token, transport: 'bearer' };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, transport: 'cookie' };
  }
  return null;
}

function verifyCsrfIfCookieMutation(req: Request, transport: 'bearer' | 'cookie'): boolean {
  if (transport === 'bearer') return true;
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;

  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      return new URL(origin).host === String(host);
    } catch {
      return false;
    }
  }
  return false;
}

export async function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const found = extractToken(req);
  if (found) {
    const decoded = verifySessionToken(found.token);
    if (decoded && verifyCsrfIfCookieMutation(req, found.transport)) {
      req.authUser = decoded;
      req.authTransport = found.transport;
    }
  }
  next();
}

export async function requireVerifiedAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const found = extractToken(req);
  if (!found) {
    return res.status(401).json({ error: 'Authentication is required. Please sign in.' });
  }
  if (!verifyCsrfIfCookieMutation(req, found.transport)) {
    return res.status(403).json({ error: 'CSRF validation failed.' });
  }
  const decoded = verifySessionToken(found.token);
  if (!decoded) {
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
  req.authUser = decoded;
  req.authTransport = found.transport;
  next();
}

export async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  await requireVerifiedAuth(req, res, async () => {
    if (!req.authUser) return;
    const verification = await resolveAdminVerification(req.authUser);
    req.adminVerification = verification;
    if (!verification.isGmail) {
      return res.status(403).json({
        error: 'Only Gmail addresses (@gmail.com) are permitted in the administrator whitelist.',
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

export async function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  await requireAdmin(req, res, () => {
    if (req.adminVerification?.role !== 'super_admin') {
      return res.status(403).json({
        error: 'Super Admin privileges are required to manage the administrator whitelist.',
      });
    }
    next();
  });
}
