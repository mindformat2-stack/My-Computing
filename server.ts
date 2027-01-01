import 'dotenv/config';
import compression from 'compression';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { z } from 'zod';
import {
  LessonSlidesRequestSchema,
  SmartReplyRequestSchema,
  StudyCoachRequestSchema,
  TtsRequestSchema,
  VerifyPinRequestSchema,
  WordQuestRequestSchema,
} from './src/server/schemas.ts';
import { globalApiErrorHandler, installAsyncRouteProtection } from './server/asyncHandler.ts';
import { registerPupilSyncRoutes } from './server/pupilSyncRoutes.ts';
import { registerSuperAgentRoutes } from './server/superAgentRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.resolve(__dirname, 'dist');
const DIST_INDEX_PATH = path.join(DIST_DIR, 'index.html');
const RUNNING_VIA_TSX =
  process.execArgv.some((arg) => arg.includes('tsx')) ||
  process.argv.some((arg) => arg.includes('tsx'));
const IS_DEV = process.env.NODE_ENV === 'development' || RUNNING_VIA_TSX;
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (!IS_DEV && fs.existsSync(DIST_INDEX_PATH));

function resolvePort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const inlinePortArg = process.argv.find((arg) => arg.startsWith('--port='));
  if (inlinePortArg) {
    const cliPort = Number(inlinePortArg.slice('--port='.length));
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const envPort = Number(process.env.PORT);
  if (Number.isFinite(envPort) && envPort > 0) return envPort;
  return IS_PROD ? 8080 : 3000;
}

const PORT = resolvePort();
const LISTEN_HOST =
  process.env.HOST?.trim() || (process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1');

// Shared module-scope Gemini clients (API key stays strictly server-side)
const getApiKey = (): string => (process.env.GEMINI_API_KEY || '').trim();

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;
let cachedKey = '';

function getAiClients(): { ai: GoogleGenAI; ttsAi: GoogleGenAI } {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error(
      'Gemini AI is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (!cachedAi || !cachedTtsAi || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    // speechMetadata and speechConfig require v1beta on @google/genai >= 3.x
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return { ai: cachedAi, ttsAi: cachedTtsAi };
}

// Per-IP sliding-window rate limiters sized for 25-PC school NAT
const rateBuckets = new Map<string, number[]>();
const ttsRateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 180;
const TTS_RATE_MAX_REQ = 35;

const ENV_SESSION_SECRET_SET = Boolean((process.env.SESSION_SECRET || '').trim());
let activeSessionSigningSecret =
  (process.env.SESSION_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

function getSessionSigningSecret(): string {
  return activeSessionSigningSecret;
}

type ServerStaffRole = 'super_admin' | 'admin' | 'teacher' | 'cover' | 'slt';

function signStaffToken(
  role: ServerStaffRole,
  meta?: { uid?: string; email?: string }
): string {
  const payload = Buffer.from(
    JSON.stringify({
      role,
      uid: meta?.uid,
      email: meta?.email,
      exp: Date.now() + 8 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function signPupilToken(code: string, deviceId?: string, isDemo?: boolean): string {
  const payload = Buffer.from(
    JSON.stringify({
      code,
      deviceId: deviceId || undefined,
      ...(isDemo ? { isDemo: true } : {}),
      exp: Date.now() + 8 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function signParentToken(code: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      code,
      scope: 'parent',
      exp: Date.now() + 4 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return IS_PROD || req.secure || forwardedProto === 'https';
}

function buildSessionCookieString(
  req: Request,
  name: string,
  value: string,
  maxAgeSec: number
): string {
  const maxAgeAttr = maxAgeSec <= 0 ? '; Max-Age=0' : '';
  if (isHttpsRequest(req)) {
    // SameSite=None; Secure; Partitioned allows the HttpOnly session cookie inside embedded preview iframes.
    // Session-scoped (no persistent Max-Age when active) so closing the app/browser closes the session.
    return `${name}=${value}; HttpOnly; SameSite=None; Secure; Partitioned; Path=/${maxAgeAttr}`;
  }
  return `${name}=${value}; HttpOnly; SameSite=Lax; Path=/${maxAgeAttr}`;
}

function buildStaffSessionCookie(req: Request, value: string, maxAgeSec: number): string {
  return buildSessionCookieString(req, 'mycomputing_staff_session', value, maxAgeSec);
}

function buildPupilSessionCookie(req: Request, value: string, maxAgeSec: number): string {
  return buildSessionCookieString(req, 'mycomputing_pupil_session', value, maxAgeSec);
}

function buildParentSessionCookie(req: Request, value: string, maxAgeSec: number): string {
  return buildSessionCookieString(req, 'mycomputing_parent_session', value, maxAgeSec);
}

function readCookieValue(req: Request, cookieName: string): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const prefix = `${cookieName}=`;
  const match = cookieHeader
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(prefix));
  if (!match) return null;
  return match.slice(prefix.length);
}

const revokedStaffKeys = new Set<string>();
let liveStaffDirectoryLookup:
  | ((email?: string, uid?: string) => { active: boolean; role: ServerStaffRole } | null)
  | null = null;

function verifyStaffSessionCookie(
  req: Request
): { role: ServerStaffRole; uid?: string; email?: string } | null {
  const token = readCookieValue(req, 'mycomputing_staff_session');
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payload)
    .digest('base64url');
  if (!timingSafePinEqual(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      uid?: string;
      email?: string;
      exp?: number;
    };
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    const emailKey = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
    const uidKey = typeof decoded.uid === 'string' ? decoded.uid.trim() : '';
    if ((emailKey && revokedStaffKeys.has(emailKey)) || (uidKey && revokedStaffKeys.has(uidKey))) {
      return null;
    }
    let resolvedRole = decoded.role;
    if (liveStaffDirectoryLookup && (emailKey || uidKey)) {
      const entry = liveStaffDirectoryLookup(emailKey || undefined, uidKey || undefined);
      if (entry) {
        if (!entry.active) return null;
        resolvedRole = entry.role;
      }
    }
    if (
      resolvedRole === 'super_admin' ||
      resolvedRole === 'admin' ||
      resolvedRole === 'teacher' ||
      resolvedRole === 'cover' ||
      resolvedRole === 'slt'
    ) {
      return { role: resolvedRole, uid: decoded.uid, email: decoded.email };
    }
    return null;
  } catch {
    return null;
  }
}

function verifyPupilSessionCookie(
  req: Request
): { code: string; deviceId?: string; isDemo?: boolean } | null {
  const token = readCookieValue(req, 'mycomputing_pupil_session');
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payload)
    .digest('base64url');
  if (!timingSafePinEqual(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      code?: string;
      deviceId?: string;
      isDemo?: boolean;
      exp?: number;
    };
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    if (typeof decoded.code === 'string' && /^[A-Z0-9_-]{3,24}$/.test(decoded.code)) {
      return {
        code: decoded.code,
        deviceId: decoded.deviceId,
        isDemo: decoded.isDemo === true,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function verifyParentSessionCookie(req: Request): { code: string } | null {
  const token = readCookieValue(req, 'mycomputing_parent_session');
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payload)
    .digest('base64url');
  if (!timingSafePinEqual(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      code?: string;
      scope?: string;
      exp?: number;
    };
    if (decoded.scope !== 'parent') return null;
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    if (typeof decoded.code === 'string' && /^[A-Z0-9_-]{3,24}$/.test(decoded.code)) {
      return { code: decoded.code };
    }
    return null;
  } catch {
    return null;
  }
}

function normaliseParentNameServer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\bmuham+ad\b|\bmoham+ed\b|\bmoham+ad\b|\bmuham+ed\b/g, 'mohammed')
    .replace(/\byous+uf\b|\byous+ef\b|\byus+uf\b/g, 'youssef')
    .replace(/\bomer\b/g, 'omar')
    .replace(/\s+/g, ' ');
}

function isWithinOneEditServer(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      edits += 1;
      if (edits > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function requireAuthenticatedAppSession(
  req: Request,
  res: Response,
  options?: { disallowDemoPupil?: boolean }
):
  | { kind: 'staff'; role: ServerStaffRole; email?: string }
  | { kind: 'pupil'; code: string; isDemo: boolean }
  | null {
  const staff = verifyStaffSessionCookie(req);
  if (staff) return { kind: 'staff', role: staff.role, email: staff.email };
  const pupil = verifyPupilSessionCookie(req);
  if (pupil) {
    if (options?.disallowDemoPupil && pupil.isDemo) {
      res.status(403).json({
        ok: false,
        error: 'Demo preview accounts are sandboxed and cannot access live school data or AI quotas.',
      });
      return null;
    }
    return { kind: 'pupil', code: pupil.code, isDemo: pupil.isDemo === true };
  }
  res.status(401).json({
    ok: false,
    error: 'Please sign in as a pupil or teacher to use this feature.',
  });
  return null;
}

function isTrustedSameOriginRequest(req: Request): boolean {
  const originHeader = req.headers.origin;
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (originHost === hostHeader) return true;
      if (!IS_PROD && (originHost.startsWith('localhost:') || originHost.startsWith('127.0.0.1:'))) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite === 'cross-site' && req.headers['x-requested-with'] !== 'XMLHttpRequest') {
    return false;
  }
  return true;
}

function timingSafePinEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPinForStorage(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin.trim(), salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyStoredPinHash(candidate: string, stored: string): boolean {
  const trimmed = candidate.trim();
  if (!stored) return false;
  if (stored.startsWith('scrypt:')) {
    const parts = stored.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const actualHex = crypto.scryptSync(trimmed, salt, 32).toString('hex');
    return timingSafePinEqual(actualHex, expectedHex);
  }
  return timingSafePinEqual(trimmed, stored);
}

function checkRateLimit(req: Request, res: Response, isTts = false): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = isTts ? ttsRateBuckets : rateBuckets;
  const maxReq = isTts ? TTS_RATE_MAX_REQ : RATE_MAX_REQ;
  const timestamps = (bucket.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= maxReq) {
    res.status(429).json({
      error: 'Too many AI requests right now. Please pause for a few seconds and try again.',
    });
    return false;
  }
  timestamps.push(now);
  bucket.set(ip, timestamps);
  return true;
}

function parseBody<T>(schema: z.ZodType<T>, req: Request, res: Response): T | null {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const firstMsg = result.error.issues[0]?.message || 'Invalid request payload.';
    res.status(400).json({ ok: false, error: firstMsg });
    return null;
  }
  return result.data;
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isTransientGeminiError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 503 || status === 500 || status === 504) return true;
  const lower = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('deadline_exceeded')
  );
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PRIMARY_TEXT_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_TEXT_MODEL = 'gemini-4-hydrogen';

// Bounded in-memory LRU cache shared across all pupils in a class so 30 pupils
// clicking the same lesson only consume 1 Free-Tier Gemini request instead of 30.
function makeLruCache<T>(maxEntries: number) {
  const store = new Map<string, T>();
  return {
    get(key: string): T | undefined {
      const value = store.get(key);
      if (value !== undefined) {
        store.delete(key);
        store.set(key, value);
      }
      return value;
    },
    set(key: string, value: T): void {
      if (store.has(key)) store.delete(key);
      store.set(key, value);
      if (store.size > maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) store.delete(oldestKey);
      }
    },
  };
}

const sharedSlidesCache = makeLruCache<unknown>(160);
const sharedQuestCache = makeLruCache<unknown>(60);
const sharedCoachCache = makeLruCache<unknown>(320);
const sharedTtsCache = makeLruCache<{ audioBase64: string; mimeType: string }>(80);

async function generateStructuredJson(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
): Promise<string> {
  const attempts: Array<{ model: string; useThinkingLow: boolean; waitMs: number }> = [
    { model: PRIMARY_TEXT_MODEL, useThinkingLow: false, waitMs: 0 },
    { model: FALLBACK_TEXT_MODEL, useThinkingLow: true, waitMs: 250 },
    { model: PRIMARY_TEXT_MODEL, useThinkingLow: false, waitMs: 900 },
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    if (attempt.waitMs > 0) await delay(attempt.waitMs);
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          ...(attempt.useThinkingLow
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });
      return (response.text ?? '{}').trim();
    } catch (err) {
      lastErr = err;
      if (!isTransientGeminiError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('not configured') || lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 503,
      message:
        'Gemini AI could not authenticate right now. Please verify the API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini AI is temporarily busy (rate limit reached). Please wait a moment and try again.',
    };
  }
  if (isTransientGeminiError(err)) {
    return {
      status: 503,
      message:
        'Gemini AI is experiencing a brief spike in demand right now. Please try again in a few seconds.',
    };
  }
  return {
    status: 500,
    message: 'Could not reach Gemini AI right now. Please try again in a moment.',
  };
}

export interface CreateServerAppOptions {
  attachVite?: boolean;
  skipInitialHydration?: boolean;
}

export async function createServerApp(options: CreateServerAppOptions = {}) {
  const attachVite = options.attachVite ?? !IS_PROD;
  const app = express();
  installAsyncRouteProtection(app);
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(compression());
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), geolocation=(), microphone=(self), usb=(), payment=()'
    );
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' https://apis.google.com https://*.firebaseio.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' data: blob: https:",
          "media-src 'self' data: blob:",
          "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com",
          "frame-src 'self' https://docs.google.com https://drive.google.com https://*.canva.com https://onedrive.live.com https://*.sharepoint.com https://scratch.mit.edu https://*.scratch.mit.edu https://makecode.microbit.org https://www.youtube-nocookie.com https://wordwall.net https://view.genially.com https://view.genial.ly https://phet.colorado.edu https://*.firebaseapp.com https://accounts.google.com",
          "frame-ancestors 'self' https://aistudio.google.com https://*.googleusercontent.com",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; ')
      );
    }
    next();
  });

  const standardJsonParser = express.json({ limit: '250kb' });
  const staffRosterJsonParser = express.json({ limit: '2mb' });
  const driveUploadJsonParser = express.json({ limit: '22mb' });
  app.use((req, res, next) => {
    if (
      req.path === '/api/drive/upload-school' ||
      req.path === '/api/pupil/upload-work' ||
      req.path === '/api/resources/upload'
    ) {
      driveUploadJsonParser(req, res, next);
      return;
    }
    if (req.path === '/api/staff/roster') {
      staffRosterJsonParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
  });

  // Enforce same-origin check on state-changing API requests to block cross-site request forgery
  app.use('/api', (req, res, next) => {
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
      if (!isTrustedSameOriginRequest(req)) {
        res.status(403).json({ ok: false, error: 'Cross-origin request blocked.' });
        return;
      }
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      ok: true,
      mode: IS_PROD ? 'production' : 'development',
      uptimeSec: Math.floor(process.uptime()),
      hasDist: fs.existsSync(DIST_INDEX_PATH),
      aiConfigured: Boolean(getApiKey()),
    });
  });

  let closeActivePupilSessionsForRequest:
    | ((req: Request, bodyDeviceId?: string) => void)
    | null = null;

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { deviceId?: unknown };
    const bodyDeviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
    closeActivePupilSessionsForRequest?.(req, bodyDeviceId || undefined);
    res.setHeader('Set-Cookie', [
      buildStaffSessionCookie(req, '', 0),
      buildPupilSessionCookie(req, '', 0),
      buildParentSessionCookie(req, '', 0),
    ]);
    res.status(200).json({ ok: true });
  });

  // =========================================================================
  // 0a. LIVE CLASSROOM SIGNALS (SERVER-SENT EVENTS FOR INSTANT LAB SYNC)
  // =========================================================================
  interface ClassroomSignalEventPayload {
    mode: 'eyes-front' | 'quiet-coding' | 'save-logoff' | 'wrap-up' | 'stretch-break' | 'clear';
    className?: string;
    pushedAt: string;
    expiresAt?: string;
    allowAtHome?: boolean;
  }

  const classroomSseClients = new Set<Response>();
  const staffSseClients = new Map<Response, Set<string> | null>();
  const dslAdminSseClients = new Set<Response>();
  let latestClassroomSignal: ClassroomSignalEventPayload | null = null;

  const broadcastSseEvent = (eventName: string, payload: unknown) => {
    const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of Array.from(classroomSseClients)) {
      try {
        client.write(serialized);
      } catch {
        classroomSseClients.delete(client);
        staffSseClients.delete(client);
        dslAdminSseClients.delete(client);
      }
    }
  };

  /**
   * Staff-only SSE broadcast (KCSIE class-scoped when targetClassName is provided
   * so private pupil signals/messages are never sent to pupils or unassigned staff).
   */
  const broadcastStaffSseEvent = (
    eventName: string,
    payload: unknown,
    targetClassName?: string
  ): number => {
    const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    const normClass = targetClassName?.trim().toUpperCase() || '';
    let delivered = 0;
    for (const [client, allowedClasses] of Array.from(staffSseClients.entries())) {
      // Fail closed for class-scoped staff if targetClassName is missing or outside their assigned classes
      if (allowedClasses && (!normClass || !allowedClasses.has(normClass))) {
        continue;
      }
      try {
        client.write(serialized);
        delivered += 1;
      } catch {
        staffSseClients.delete(client);
        classroomSseClients.delete(client);
        dslAdminSseClients.delete(client);
      }
    }
    return delivered;
  };

  /**
   * Strictly DSL/Admin-only SSE broadcast (KCSIE need-to-know isolation:
   * safeguarding concerns and DSL reviews are NEVER sent to general teachers, cover, or SLT).
   */
  const broadcastDslAdminSseEvent = (eventName: string, payload: unknown) => {
    const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of Array.from(dslAdminSseClients)) {
      try {
        client.write(serialized);
      } catch {
        dslAdminSseClients.delete(client);
        staffSseClients.delete(client);
        classroomSseClients.delete(client);
      }
    }
  };

  const broadcastSseClassroomSignal = (payload: ClassroomSignalEventPayload) => {
    broadcastSseEvent('classroom-signal', payload);
  };

  app.get('/api/classroom/events', (req: Request, res: Response) => {
    if (!requireAuthenticatedAppSession(req, res, { disallowDemoPupil: true })) return;
    const staffSession = verifyStaffSessionCookie(req);
    const isStaffClient = Boolean(staffSession);
    const isDslAdminClient =
      staffSession?.role === 'admin' || staffSession?.role === 'super_admin';
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    classroomSseClients.add(res);
    if (isStaffClient && staffSession) {
      staffSseClients.set(res, getStaffAllowedClasses(staffSession));
    }
    if (isDslAdminClient) {
      dslAdminSseClients.add(res);
    }
    res.write(': connected\n\n');

    // Replay latest active (non-expired) signal so freshly opened lab PCs sync immediately
    if (latestClassroomSignal && latestClassroomSignal.mode !== 'clear') {
      const expTs = latestClassroomSignal.expiresAt
        ? Date.parse(latestClassroomSignal.expiresAt)
        : NaN;
      if (!Number.isFinite(expTs) || expTs > Date.now()) {
        res.write(`event: classroom-signal\ndata: ${JSON.stringify(latestClassroomSignal)}\n\n`);
      }
    }

    // Replay active Live Quiz Arena so newly opened lab PCs join mid-session seamlessly
    if (activeQuizArena) {
      res.write(
        `event: live-quiz-arena\ndata: ${JSON.stringify(buildPublicQuizArenaSnapshot(activeQuizArena))}\n\n`
      );
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        classroomSseClients.delete(res);
        staffSseClients.delete(res);
        dslAdminSseClients.delete(res);
      }
    }, 25_000);
    heartbeat.unref();

    req.on('close', () => {
      clearInterval(heartbeat);
      classroomSseClients.delete(res);
      staffSseClients.delete(res);
      dslAdminSseClients.delete(res);
    });
  });

  app.post('/api/classroom/signal', (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff session required to broadcast classroom signals.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawMode = String(body.mode ?? '').trim();
    if (
      rawMode !== 'eyes-front' &&
      rawMode !== 'quiet-coding' &&
      rawMode !== 'save-logoff' &&
      rawMode !== 'wrap-up' &&
      rawMode !== 'stretch-break' &&
      rawMode !== 'clear'
    ) {
      res.status(400).json({ ok: false, error: 'Invalid classroom signal mode.' });
      return;
    }

    const className =
      typeof body.className === 'string' && body.className.trim()
        ? body.className.trim().slice(0, 24)
        : undefined;
    const expiresAt =
      typeof body.expiresAt === 'string' && body.expiresAt.trim()
        ? body.expiresAt.trim().slice(0, 40)
        : undefined;
    const pushedAt =
      typeof body.pushedAt === 'string' && body.pushedAt.trim()
        ? body.pushedAt.trim().slice(0, 40)
        : new Date().toISOString();

    const payload: ClassroomSignalEventPayload = {
      mode: rawMode,
      ...(className ? { className } : {}),
      pushedAt,
      ...(expiresAt ? { expiresAt } : {}),
      allowAtHome: Boolean(body.allowAtHome),
    };

    latestClassroomSignal = rawMode === 'clear' ? null : payload;
    broadcastSseClassroomSignal(payload);

    res.status(200).json({
      ok: true,
      deliveredTo: classroomSseClients.size,
      signal: payload,
    });
  });

  app.post('/api/classroom/silent-hand', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    const pupil = verifyPupilSessionCookie(req);
    if (!staff && !pupil) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    if (!staff && pupil?.isDemo) {
      res.status(200).json({ ok: true, sandbox: true, deliveredTo: 0 });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const bodyCode = String(body.studentCode ?? '').trim().slice(0, 32);
    const studentCode = pupil ? pupil.code : bodyCode;
    const studentName = String(body.studentName ?? studentCode).trim().slice(0, 80);
    const lessonId = String(body.lessonId ?? '').trim().slice(0, 64);
    if (!studentCode) {
      res.status(400).json({ ok: false, error: 'studentCode is required.' });
      return;
    }
    await ensureServerPrivateHydrated();
    const rosterMatch = (await getMergedServerRosterAsync()).find((s) => s.code === studentCode);
    const className = (rosterMatch?.className || (pupil ? '' : String(body.className ?? '')))
      .trim()
      .slice(0, 24);
    const payload = {
      studentCode,
      studentName: rosterMatch?.displayName || studentName,
      className,
      lessonId,
      needsHelp: Boolean(body.needsHelp),
      at: new Date().toISOString(),
    };
    const deliveredTo = broadcastStaffSseEvent('silent-hand', payload, className);
    res.status(200).json({ ok: true, deliveredTo });
  });

  app.post('/api/classroom/poll-vote', (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    const pupil = verifyPupilSessionCookie(req);
    if (!staff && !pupil) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    if (!staff && pupil?.isDemo) {
      res.status(200).json({ ok: true, sandbox: true, deliveredTo: 0 });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const bodyCode = String(body.studentCode ?? '').trim().slice(0, 32);
    const studentCode = pupil ? pupil.code : bodyCode;
    const optionIndex = Number(body.optionIndex);
    if (!studentCode || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 10) {
      res.status(400).json({ ok: false, error: 'Valid studentCode and optionIndex are required.' });
      return;
    }
    const payload = {
      studentCode,
      optionIndex,
      at: new Date().toISOString(),
    };
    broadcastSseEvent('exit-poll-vote', payload);
    res.status(200).json({ ok: true, deliveredTo: classroomSseClients.size });
  });

  // -------------------------------------------------------------------------
  // SYNCED WHOLE-CLASS LIVE QUIZ ARENA (SERVER-AUTHORITATIVE SSE STATE)
  // -------------------------------------------------------------------------
  interface ServerQuizArenaQuestion {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation?: string;
  }

  interface ServerQuizArenaParticipant {
    studentCode: string;
    studentName: string;
    className: string;
    score: number;
    correctCount: number;
  }

  interface ServerQuizArenaInternal {
    arenaId: string;
    title: string;
    targetScope: string;
    hostName: string;
    phase: 'lobby' | 'question' | 'reveal' | 'podium';
    questionIndex: number;
    questions: ServerQuizArenaQuestion[];
    questionStartedAtMs: number;
    answersByQuestion: Record<number, Record<string, number>>; // qIdx -> studentCode -> optionIndex
    participants: Map<string, ServerQuizArenaParticipant>;
    startedAt: string;
    updatedAt: string;
  }

  let activeQuizArena: ServerQuizArenaInternal | null = null;

  const buildPublicQuizArenaSnapshot = (arena: ServerQuizArenaInternal) => {
    const q = arena.questions[arena.questionIndex] ?? null;
    const answersForQ = arena.answersByQuestion[arena.questionIndex] ?? {};
    const optionCounts = q ? q.options.map(() => 0) : [];
    const answeredStudentCodes = Object.keys(answersForQ);
    for (const optIdx of Object.values(answersForQ)) {
      if (optIdx >= 0 && optIdx < optionCounts.length) {
        optionCounts[optIdx] += 1;
      }
    }
    const leaderboard = Array.from(arena.participants.values())
      .sort((a, b) => b.score - a.score || b.correctCount - a.correctCount || a.studentName.localeCompare(b.studentName))
      .slice(0, 8);

    const exposeAnswer = arena.phase === 'reveal' || arena.phase === 'podium';
    return {
      arenaId: arena.arenaId,
      title: arena.title,
      targetScope: arena.targetScope,
      hostName: arena.hostName,
      phase: arena.phase,
      questionIndex: arena.questionIndex,
      totalQuestions: arena.questions.length,
      currentQuestion: q
        ? {
            id: q.id,
            prompt: q.prompt,
            options: q.options,
            ...(exposeAnswer ? { correctIndex: q.correctIndex, explanation: q.explanation } : {}),
          }
        : null,
      optionCounts,
      answeredCount: answeredStudentCodes.length,
      answeredStudentCodes,
      leaderboard,
      startedAt: arena.startedAt,
      updatedAt: arena.updatedAt,
    };
  };

  app.post('/api/classroom/quiz-arena', (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff session required to host a Live Quiz Arena.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = String(body.action ?? '').trim();

    if (action === 'end') {
      activeQuizArena = null;
      broadcastSseEvent('live-quiz-arena', { ended: true });
      res.status(200).json({ ok: true, arena: null });
      return;
    }

    if (action === 'start') {
      const title = String(body.title ?? 'KS2 Live Computing Quiz').trim().slice(0, 120);
      const targetScope = String(body.targetScope ?? 'ALL').trim().slice(0, 32) || 'ALL';
      const hostName = String(body.hostName ?? 'Teacher').trim().slice(0, 60) || 'Teacher';
      const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
      const sanitizedQuestions: ServerQuizArenaQuestion[] = rawQuestions
        .slice(0, 20)
        .map((q, idx) => {
          const item = (q ?? {}) as Record<string, unknown>;
          const options = Array.isArray(item.options)
            ? item.options.slice(0, 4).map((o) => String(o ?? '').trim().slice(0, 160)).filter(Boolean)
            : [];
          const correctIndex = Number(item.correctIndex);
          return {
            id: String(item.id ?? `q_${idx}`).slice(0, 48),
            prompt: String(item.prompt ?? '').trim().slice(0, 280),
            options,
            correctIndex:
              Number.isInteger(correctIndex) && correctIndex >= 0 && correctIndex < options.length
                ? correctIndex
                : 0,
            explanation: item.explanation ? String(item.explanation).trim().slice(0, 260) : undefined,
          };
        })
        .filter((q) => q.prompt.length > 0 && q.options.length >= 2);

      if (sanitizedQuestions.length === 0) {
        res.status(400).json({ ok: false, error: 'At least one valid question is required to start the arena.' });
        return;
      }

      const nowIso = new Date().toISOString();
      activeQuizArena = {
        arenaId: `arena_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        targetScope,
        hostName,
        phase: 'lobby',
        questionIndex: 0,
        questions: sanitizedQuestions,
        questionStartedAtMs: Date.now(),
        answersByQuestion: {},
        participants: new Map(),
        startedAt: nowIso,
        updatedAt: nowIso,
      };
      const snapshot = buildPublicQuizArenaSnapshot(activeQuizArena);
      broadcastSseEvent('live-quiz-arena', snapshot);
      res.status(200).json({ ok: true, arena: snapshot });
      return;
    }

    if (!activeQuizArena) {
      res.status(404).json({ ok: false, error: 'No active Live Quiz Arena session.' });
      return;
    }

    if (action === 'launch-question') {
      activeQuizArena.phase = 'question';
      activeQuizArena.questionStartedAtMs = Date.now();
      activeQuizArena.updatedAt = new Date().toISOString();
    } else if (action === 'reveal') {
      activeQuizArena.phase = 'reveal';
      activeQuizArena.updatedAt = new Date().toISOString();
    } else if (action === 'next') {
      if (activeQuizArena.questionIndex + 1 < activeQuizArena.questions.length) {
        activeQuizArena.questionIndex += 1;
        activeQuizArena.phase = 'question';
        activeQuizArena.questionStartedAtMs = Date.now();
      } else {
        activeQuizArena.phase = 'podium';
      }
      activeQuizArena.updatedAt = new Date().toISOString();
    } else if (action === 'podium') {
      activeQuizArena.phase = 'podium';
      activeQuizArena.updatedAt = new Date().toISOString();
    } else {
      res.status(400).json({ ok: false, error: 'Unsupported Live Quiz Arena action.' });
      return;
    }

    const snapshot = buildPublicQuizArenaSnapshot(activeQuizArena);
    broadcastSseEvent('live-quiz-arena', snapshot);
    res.status(200).json({ ok: true, arena: snapshot });
  });

  app.post('/api/classroom/quiz-answer', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    const pupil = verifyPupilSessionCookie(req);
    if (!staff && !pupil) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    if (!staff && pupil?.isDemo) {
      res.status(200).json({ ok: true, sandbox: true });
      return;
    }
    if (!activeQuizArena) {
      res.status(404).json({ ok: false, error: 'No active Live Quiz Arena.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const arenaId = String(body.arenaId ?? '').trim();
    const questionIndex = Number(body.questionIndex);
    const bodyCode = String(body.studentCode ?? '').trim().slice(0, 32);
    const studentCode = pupil ? pupil.code : bodyCode;
    const optionIndex = Number(body.optionIndex);

    if (
      arenaId !== activeQuizArena.arenaId ||
      activeQuizArena.phase !== 'question' ||
      questionIndex !== activeQuizArena.questionIndex ||
      !studentCode
    ) {
      res.status(400).json({ ok: false, error: 'Question is not currently accepting answers.' });
      return;
    }

    const currentQ = activeQuizArena.questions[questionIndex];
    if (!currentQ || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= currentQ.options.length) {
      res.status(400).json({ ok: false, error: 'Invalid option selection.' });
      return;
    }

    if (!activeQuizArena.answersByQuestion[questionIndex]) {
      activeQuizArena.answersByQuestion[questionIndex] = {};
    }
    const existing = activeQuizArena.answersByQuestion[questionIndex][studentCode];
    if (existing !== undefined) {
      res.status(200).json({ ok: true, alreadyAnswered: true, arena: buildPublicQuizArenaSnapshot(activeQuizArena) });
      return;
    }

    await ensureServerPrivateHydrated();
    const roster = await getMergedServerRosterAsync();
    const matchedStudent = roster.find((s) => s.active && s.code === studentCode);
    if (!staff && !matchedStudent) {
      res.status(403).json({
        ok: false,
        error: 'Student code is not recognised on the active school roster.',
      });
      return;
    }
    const studentName =
      matchedStudent?.displayName ||
      (staff ? String(body.studentName ?? '').trim().slice(0, 80) : '') ||
      studentCode;
    const className =
      matchedStudent?.className || (staff ? String(body.className ?? '').trim().slice(0, 24) : '');

    activeQuizArena.answersByQuestion[questionIndex][studentCode] = optionIndex;

    const participant = activeQuizArena.participants.get(studentCode) ?? {
      studentCode,
      studentName,
      className,
      score: 0,
      correctCount: 0,
    };

    const isCorrect = optionIndex === currentQ.correctIndex;
    if (isCorrect) {
      const elapsedSec = Math.max(0, (Date.now() - activeQuizArena.questionStartedAtMs) / 1000);
      const speedBonus = Math.max(0, Math.round(50 - elapsedSec * 2));
      participant.score += 100 + speedBonus;
      participant.correctCount += 1;
    }
    activeQuizArena.participants.set(studentCode, participant);
    activeQuizArena.updatedAt = new Date().toISOString();

    const snapshot = buildPublicQuizArenaSnapshot(activeQuizArena);
    broadcastSseEvent('live-quiz-arena', snapshot);
    res.status(200).json({ ok: true, accepted: true, arena: snapshot });
  });

  // =========================================================================
  // 0. SERVER-SIDE TEACHER PIN VERIFICATION WITH 5-ATTEMPT LOCKOUT PROTECTION
  // =========================================================================
  const pinFailureBuckets = new Map<string, { fails: number; lockedUntil: number }>();

  // Periodically prune expired rate-limit and PIN-lockout buckets so memory stays bounded
  setInterval(() => {
    const now = Date.now();
    for (const bucket of [rateBuckets, ttsRateBuckets]) {
      for (const [ip, times] of bucket.entries()) {
        const fresh = times.filter((t) => now - t < RATE_WINDOW_MS);
        if (fresh.length === 0) bucket.delete(ip);
        else bucket.set(ip, fresh);
      }
    }
    for (const [ip, rec] of pinFailureBuckets.entries()) {
      if (rec.lockedUntil > 0 && rec.lockedUntil <= now) {
        pinFailureBuckets.delete(ip);
      }
    }
  }, 5 * 60_000).unref();

  // Runtime-synced school PIN hashes, staff registry & session policy
  // Persisted to Firestore serverPrivate/schoolAuthState so restarts never lose PINs or deactivated staff
  type DeviceLockMode = 'auto' | '30' | '45' | '60' | 'until_unlock' | 'off';

  const runtimePins: {
    adminHash?: string;
    coverHash?: string;
    sltHash?: string;
    primarySchoolUid?: string;
    staffDirectory: Array<{
      id: string;
      email: string;
      displayName: string;
      role: ServerStaffRole;
      active: boolean;
      assignedClasses?: string[];
      quickPinHash?: string;
    }>;
  } = {
    staffDirectory: [],
  };

  /**
   * KCSIE need-to-know class scoping for non-admin staff (teacher / cover).
   * Returns null for unrestricted access (super_admin, admin, slt, or unassigned staff),
   * or an uppercase Set of allowed class names when assignedClasses is configured.
   */
  function getStaffAllowedClasses(staff: {
    role: string;
    email?: string;
    uid?: string;
  }): Set<string> | null {
    if (staff.role === 'super_admin' || staff.role === 'admin' || staff.role === 'slt') {
      return null;
    }
    const emailNorm = staff.email?.trim().toLowerCase();
    const uidNorm = staff.uid?.trim();
    const entry = runtimePins.staffDirectory.find(
      (s) =>
        (emailNorm && s.email.toLowerCase() === emailNorm) ||
        (uidNorm && s.id === uidNorm)
    );
    if (!entry || !Array.isArray(entry.assignedClasses) || entry.assignedClasses.length === 0) {
      return null;
    }
    const normalized = entry.assignedClasses
      .map((c) => String(c ?? '').trim().toUpperCase())
      .filter(Boolean);
    return normalized.length > 0 ? new Set(normalized) : null;
  }

  const runtimeSessionPolicy: {
    enforceAntiSharing: boolean;
    deviceLockMode: DeviceLockMode;
  } = {
    enforceAntiSharing: true,
    deviceLockMode: 'auto',
  };

  function resolveServerLockMinutes(mode: DeviceLockMode): number {
    if (mode === 'off') return 0;
    if (mode === 'until_unlock') return 480;
    if (mode === '30') return 30;
    if (mode === '45') return 45;
    if (mode === '60') return 60;
    const nowIso = new Date().toISOString().slice(0, 10);
    if (nowIso >= '2027-02-08' && nowIso <= '2027-03-10') return 30;
    return 45;
  }

  function normalisePinDigits(raw: string): string {
    return raw
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/\s+/g, '')
      .trim();
  }

  const DEFAULT_SCHOOL_PINS: Record<'admin' | 'cover' | 'slt', string> = {
    admin: '2361',
    cover: '2468',
    slt: '7890',
  };

  function verifyRolePin(enteredPin: string, role: 'admin' | 'cover' | 'slt'): boolean {
    const normalisedPin = normalisePinDigits(enteredPin);
    if (!normalisedPin) return false;
    if (role === 'admin' && runtimePins.adminHash) {
      return verifyStoredPinHash(normalisedPin, runtimePins.adminHash);
    }
    if (role === 'cover' && runtimePins.coverHash) {
      return verifyStoredPinHash(normalisedPin, runtimePins.coverHash);
    }
    if (role === 'slt' && runtimePins.sltHash) {
      return verifyStoredPinHash(normalisedPin, runtimePins.sltHash);
    }
    const envHashes: Record<'admin' | 'cover' | 'slt', string> = {
      admin: (process.env.TEACHER_PIN_HASH || '').trim(),
      cover: (process.env.COVER_PIN_HASH || '').trim(),
      slt: (process.env.SLT_PIN_HASH || '').trim(),
    };
    if (envHashes[role]) {
      return verifyStoredPinHash(normalisedPin, envHashes[role]);
    }
    const configuredPins: Record<'admin' | 'cover' | 'slt', string> = {
      admin: (process.env.TEACHER_PIN || DEFAULT_SCHOOL_PINS.admin).trim(),
      cover: (process.env.COVER_PIN || DEFAULT_SCHOOL_PINS.cover).trim(),
      slt: (process.env.SLT_PIN || DEFAULT_SCHOOL_PINS.slt).trim(),
    };
    if (!configuredPins[role]) return false;
    return timingSafePinEqual(normalisedPin, configuredPins[role]);
  }

  liveStaffDirectoryLookup = (email?: string, uid?: string) => {
    const entry = runtimePins.staffDirectory.find(
      (s) =>
        (email && s.email.toLowerCase() === email.toLowerCase()) ||
        (uid && s.id === uid)
    );
    if (!entry) return null;
    return { active: entry.active !== false, role: entry.role };
  };

  const PRIVATE_STATE_TTL_MS = 45_000;
  let privateStateHydratePromise: Promise<void> | null = null;
  let lastPrivateHydrateAtMs = 0;

  app.post('/api/auth/sync-pins', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff || (staff.role !== 'super_admin' && staff.role !== 'admin')) {
      res.status(403).json({ ok: false, error: 'Admin sign-in required to update server PINs.' });
      return;
    }
    await ensureServerPrivateHydrated();
    const body = (req.body ?? {}) as {
      adminPin?: string;
      coverPin?: string;
      sltPin?: string;
      primarySchoolUid?: string;
      staffDirectory?: Array<{
        id?: string;
        email?: string;
        displayName?: string;
        role?: string;
        active?: boolean;
        assignedClasses?: unknown;
        quickPin?: string;
      }>;
    };
    const isPin = (v: unknown): v is string => typeof v === 'string' && /^[0-9]{4,8}$/.test(v.trim());
    if (isPin(body.adminPin)) runtimePins.adminHash = hashPinForStorage(body.adminPin);
    if (isPin(body.coverPin)) runtimePins.coverHash = hashPinForStorage(body.coverPin);
    if (isPin(body.sltPin)) runtimePins.sltHash = hashPinForStorage(body.sltPin);
    if (
      typeof body.primarySchoolUid === 'string' &&
      /^[a-zA-Z0-9_-]{4,128}$/.test(body.primarySchoolUid.trim())
    ) {
      runtimePins.primarySchoolUid = body.primarySchoolUid.trim();
    } else if (
      !runtimePins.primarySchoolUid &&
      staff.email?.toLowerCase() === 'mind.format2@gmail.com' &&
      staff.uid
    ) {
      runtimePins.primarySchoolUid = staff.uid;
    }
    if (Array.isArray(body.staffDirectory)) {
      const prevByEmail = new Map(runtimePins.staffDirectory.map((s) => [s.email, s]));
      runtimePins.staffDirectory = body.staffDirectory
        .slice(0, 120)
        .filter((s) => s && typeof s.email === 'string' && s.email.trim().length > 0)
        .map((s) => {
          const email = cleanString(s.email, 120).toLowerCase();
          const prev = prevByEmail.get(email);
          const cleanedClasses = Array.isArray(s.assignedClasses)
            ? Array.from(
                new Set(
                  s.assignedClasses
                    .map((c) => cleanString(c, 24))
                    .filter(Boolean)
                )
              ).slice(0, 40)
            : prev?.assignedClasses;
          return {
            id: cleanString(s.id, 80) || email,
            email,
            displayName: cleanString(s.displayName, 120),
            role:
              s.role === 'super_admin' ||
              s.role === 'admin' ||
              s.role === 'teacher' ||
              s.role === 'cover' ||
              s.role === 'slt'
                ? s.role
                : 'teacher',
            active: s.active !== false,
            ...(cleanedClasses ? { assignedClasses: cleanedClasses } : {}),
            ...(isPin(s.quickPin)
              ? { quickPinHash: hashPinForStorage(s.quickPin) }
              : prev?.quickPinHash
                ? { quickPinHash: prev.quickPinHash }
                : {}),
          };
        });
    }
    void persistAuthStateBestEffort();
    res.status(200).json({ ok: true, schoolWorkspaceId: runtimePins.primarySchoolUid || null });
  });

  app.post('/api/staff/revoke-session', (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'Admin sign-in required to revoke staff sessions.' });
      return;
    }
    const body = (req.body ?? {}) as { email?: unknown; uid?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const uid = typeof body.uid === 'string' ? body.uid.trim() : '';
    if (email) revokedStaffKeys.add(email);
    if (uid) revokedStaffKeys.add(uid);
    recordServerSecurityAuditEvent({
      eventType: 'staff-session-revoked',
      actorRole: staff.role,
      actorLabel: staff.email || staff.role,
      route: '/api/staff/revoke-session',
      outcome: 'revoked',
      detail: `Target ref: ${uid ? hashShortCode(uid) : email ? hashShortCode(email) : 'none'}`,
      ip: req.ip || req.socket.remoteAddress || 'unknown',
    });
    res.status(200).json({ ok: true, revoked: { email: email || null, uid: uid || null } });
  });

  app.post('/api/staff/session-policy', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'Admin sign-in required to update session policy.' });
      return;
    }
    await ensureServerPrivateHydrated();
    const body = (req.body ?? {}) as {
      enforceAntiSharing?: unknown;
      deviceLockMode?: unknown;
    };
    if (typeof body.enforceAntiSharing === 'boolean') {
      runtimeSessionPolicy.enforceAntiSharing = body.enforceAntiSharing;
    }
    if (
      body.deviceLockMode === 'auto' ||
      body.deviceLockMode === '30' ||
      body.deviceLockMode === '45' ||
      body.deviceLockMode === '60' ||
      body.deviceLockMode === 'until_unlock' ||
      body.deviceLockMode === 'off'
    ) {
      runtimeSessionPolicy.deviceLockMode = body.deviceLockMode;
    }
    void persistAuthStateBestEffort();
    res.status(200).json({
      ok: true,
      enforceAntiSharing: runtimeSessionPolicy.enforceAntiSharing,
      deviceLockMode: runtimeSessionPolicy.deviceLockMode,
    });
  });

  app.post('/api/auth/verify-pin', async (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = pinFailureBuckets.get(ip) ?? { fails: 0, lockedUntil: 0 };

    if (record.lockedUntil > now) {
      const waitSecs = Math.ceil((record.lockedUntil - now) / 1000);
      res.status(429).json({
        ok: false,
        locked: true,
        error: `Too many incorrect PIN attempts. Please wait ${waitSecs}s before trying again.`,
      });
      return;
    }

    const parsed = parseBody(VerifyPinRequestSchema, req, res);
    if (!parsed) return;
    await ensureServerPrivateHydrated();
    const enteredPin = normalisePinDigits(parsed.pin);
    const { role } = parsed;

    if (verifyRolePin(enteredPin, role)) {
      pinFailureBuckets.delete(ip);
      closeActivePupilSessionsForRequest?.(req);
      const grantedRole: ServerStaffRole = role === 'admin' ? 'super_admin' : role;
      const token = signStaffToken(grantedRole);
      res.setHeader('Set-Cookie', [
        buildStaffSessionCookie(req, token, 28800),
        buildPupilSessionCookie(req, '', 0),
        buildParentSessionCookie(req, '', 0),
      ]);
      res.status(200).json({
        ok: true,
        role: grantedRole,
        schoolWorkspaceId: runtimePins.primarySchoolUid || null,
      });
      return;
    }

    // Also allow active synced Staff Quick PINs so colleagues receive a real server session cookie
    const matchedStaff = runtimePins.staffDirectory.find(
      (s) => s.active && s.quickPinHash && verifyStoredPinHash(enteredPin, s.quickPinHash)
    );
    if (matchedStaff) {
      pinFailureBuckets.delete(ip);
      closeActivePupilSessionsForRequest?.(req);
      const token = signStaffToken(matchedStaff.role, {
        uid: matchedStaff.id,
        email: matchedStaff.email,
      });
      res.setHeader('Set-Cookie', [
        buildStaffSessionCookie(req, token, 28800),
        buildPupilSessionCookie(req, '', 0),
        buildParentSessionCookie(req, '', 0),
      ]);
      res.status(200).json({
        ok: true,
        role: matchedStaff.role,
        staffId: matchedStaff.id,
        email: matchedStaff.email,
        schoolWorkspaceId: runtimePins.primarySchoolUid || null,
      });
      return;
    }

    const nextFails = record.fails + 1;
    if (nextFails >= 5) {
      pinFailureBuckets.set(ip, { fails: 0, lockedUntil: now + 60_000 });
      recordServerSecurityAuditEvent({
        eventType: 'pin-lockout',
        actorRole: 'guest',
        actorLabel: role,
        route: '/api/auth/verify-pin',
        outcome: 'locked_429',
        detail: `5 failed staff PIN attempts for role=${role}; 60s cooldown enforced.`,
        ip,
      });
      res.status(429).json({
        ok: false,
        locked: true,
        error: '5 incorrect PIN attempts reached. Sign-in paused for 60 seconds.',
      });
      return;
    }

    pinFailureBuckets.set(ip, { fails: nextFails, lockedUntil: 0 });
    res.status(401).json({
      ok: false,
      remainingAttempts: 5 - nextFails,
      error: `Incorrect PIN (${5 - nextFails} attempts remaining before cooldown).`,
    });
  });

  // =========================================================================
  // 0B. MULTI-TEACHER FIREBASE AUTH SESSION EXCHANGE + CENTRAL SCHOOL DRIVE
  // =========================================================================
  async function getGcpMetadataValue(metaPath: string): Promise<string | null> {
    try {
      const resp = await fetch(`http://metadata.google.internal/computeMetadata/v1/${metaPath}`, {
        headers: { 'Metadata-Flavor': 'Google' },
        signal: AbortSignal.timeout(1800),
      });
      if (!resp.ok) return null;
      return (await resp.text()).trim();
    } catch {
      return null;
    }
  }

  async function getGcpAccessToken(): Promise<string | null> {
    const raw = await getGcpMetadataValue(
      'instance/service-accounts/default/token?scopes=https://www.googleapis.com/auth/drive.file,https://www.googleapis.com/auth/drive'
    );
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { access_token?: string };
      return parsed.access_token || null;
    } catch {
      return null;
    }
  }

  app.post('/api/auth/firebase-session', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    const { idToken } = (req.body ?? {}) as { idToken?: string };
    if (!idToken || typeof idToken !== 'string' || idToken.length < 32) {
      res.status(400).json({ ok: false, error: 'Missing Firebase authentication token.' });
      return;
    }

    let apiKey = (process.env.FIREBASE_WEB_API_KEY || '').trim();
    if (!apiKey) {
      try {
        const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
        if (fs.existsSync(cfgPath)) {
          const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
          apiKey = (cfg.apiKey || '').trim();
        }
      } catch {
        // Ignore config read error
      }
    }
    if (!apiKey) {
      res.status(503).json({ ok: false, error: 'Firebase verification is not configured on this server.' });
      return;
    }

    try {
      await ensureServerPrivateHydrated();
      const lookupResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!lookupResp.ok) {
        res.status(401).json({ ok: false, error: 'Invalid or expired Firebase sign-in session.' });
        return;
      }
      const lookupData = (await lookupResp.json()) as {
        users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
      };
      const user = lookupData.users?.[0];
      if (!user?.localId || !user?.email) {
        res.status(401).json({ ok: false, error: 'Could not verify teacher account.' });
        return;
      }
      if (user.emailVerified === false) {
        res.status(403).json({
          ok: false,
          needsVerification: true,
          error: 'Please verify your email address before signing in. Check your inbox for the verification link.',
        });
        return;
      }

      const cleanedEmail = user.email.trim().toLowerCase();
      const isPrimarySuperAdmin = cleanedEmail === 'mind.format2@gmail.com';
      const matchedDirectoryEntry = runtimePins.staffDirectory.find(
        (s) => s.email === cleanedEmail
      );
      if (matchedDirectoryEntry && !matchedDirectoryEntry.active) {
        res.status(403).json({
          ok: false,
          error: 'This teacher account has been deactivated by the school Admin.',
        });
        return;
      }

      // Strict allowlist: only the primary Super Admin or an active registered staff colleague may sign in
      if (!isPrimarySuperAdmin && !matchedDirectoryEntry) {
        res.status(403).json({
          ok: false,
          error:
            'This account is not authorised for this school workspace. Ask your Computing Lead to add your email in Settings → Staff & Governance.',
        });
        return;
      }

      if (isPrimarySuperAdmin && runtimePins.primarySchoolUid !== user.localId) {
        runtimePins.primarySchoolUid = user.localId;
        void persistAuthStateBestEffort();
      }

      const normalisedRole: ServerStaffRole = isPrimarySuperAdmin
        ? 'super_admin'
        : matchedDirectoryEntry!.role;
      const schoolWorkspaceId =
        runtimePins.primarySchoolUid || (isPrimarySuperAdmin ? user.localId : null);

      closeActivePupilSessionsForRequest?.(req);
      const token = signStaffToken(normalisedRole, { uid: user.localId, email: user.email });
      res.setHeader('Set-Cookie', [
        buildStaffSessionCookie(req, token, 28800),
        buildPupilSessionCookie(req, '', 0),
        buildParentSessionCookie(req, '', 0),
      ]);
      res.status(200).json({
        ok: true,
        role: normalisedRole,
        uid: user.localId,
        email: user.email,
        schoolWorkspaceId,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Unable to verify Firebase session right now.' });
    }
  });

  app.get('/api/staff/workspace', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    await ensureServerPrivateHydrated();
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
    res.status(200).json({
      ok: true,
      role: staff.role,
      email: staff.email || null,
      schoolWorkspaceId: runtimePins.primarySchoolUid || null,
    });
  });

  // =========================================================================
  // 0C. ZERO-PII PRIVATE SERVER ROSTER (FIRESTORE serverPrivate/nisRoster)
  //     100% denied to client SDKs by firestore.rules; read/written strictly
  //     by the Cloud Run service account so GitHub auto-deploys never wipe it.
  // =========================================================================
  interface ServerStudentRecord {
    code: string;
    firstName: string;
    lastName: string;
    displayName: string;
    className: string;
    yearGroup: 'Year 3' | 'Year 4' | 'Year 5' | 'Year 6';
    active: boolean;
  }

  let privateRosterFileCache: ServerStudentRecord[] | null = null;
  let firestoreRosterCache: ServerStudentRecord[] | null = null;
  let firestoreRosterLoadedAtMs = 0;
  const ROSTER_CACHE_TTL_MS = 5 * 60 * 1000;
  const runtimeRosterOverrides = new Map<string, ServerStudentRecord>();
  const VALID_SERVER_YEARS = new Set(['Year 3', 'Year 4', 'Year 5', 'Year 6']);

  let resolvedFirestoreProjectId = (process.env.GCP_PROJECT_ID || '').trim();
  let resolvedFirestoreDatabaseId = (process.env.FIRESTORE_DATABASE_ID || '').trim();
  if (!resolvedFirestoreProjectId || !resolvedFirestoreDatabaseId) {
    try {
      const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
          projectId?: string;
          firestoreDatabaseId?: string;
        };
        if (!resolvedFirestoreProjectId) resolvedFirestoreProjectId = (cfg.projectId || '').trim();
        if (!resolvedFirestoreDatabaseId) {
          resolvedFirestoreDatabaseId = (cfg.firestoreDatabaseId || '').trim();
        }
      }
    } catch {
      // Fall back to project defaults below
    }
  }
  const FIRESTORE_PROJECT_ID = resolvedFirestoreProjectId || 'peppy-physics-v7jcg';
  const FIRESTORE_DATABASE_ID =
    resolvedFirestoreDatabaseId || 'ai-studio-computecheckks2-d3c055ca-558a-4a4e-9a40-5a65774c2364';
  const FIRESTORE_ROSTER_DOC_URL = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/serverPrivate/nisRoster`;

  async function getGcpFirestoreToken(): Promise<string | null> {
    const raw = await getGcpMetadataValue(
      'instance/service-accounts/default/token?scopes=https://www.googleapis.com/auth/datastore'
    );
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { access_token?: string };
      return parsed.access_token || null;
    } catch {
      return null;
    }
  }

  function normaliseServerStudentList(rawList: unknown): ServerStudentRecord[] {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .filter(
        (s): s is ServerStudentRecord =>
          Boolean(s) &&
          typeof s.code === 'string' &&
          typeof s.displayName === 'string' &&
          typeof s.className === 'string' &&
          VALID_SERVER_YEARS.has(s.yearGroup)
      )
      .map((s) => ({
        code: s.code.trim().toUpperCase().slice(0, 24),
        firstName: String(s.firstName ?? '').trim().slice(0, 60),
        lastName: String(s.lastName ?? '').trim().slice(0, 60),
        displayName: String(s.displayName ?? '').trim().slice(0, 120),
        className: String(s.className ?? '').trim().slice(0, 24),
        yearGroup: s.yearGroup,
        active: s.active !== false,
      }));
  }

  // Built-in synthetic KS2 preview/demo accounts (zero PII, synthetic non-production classes)
  // so S301-S601 and FAM-S301..FAM-S601 stay strictly sandboxed from real NIS classes.
  const BUILTIN_DEMO_STUDENTS: ServerStudentRecord[] = [
    {
      code: 'S301',
      firstName: 'Nadia',
      lastName: 'Karim',
      displayName: 'Nadia Karim',
      className: 'DEMO-3',
      yearGroup: 'Year 3',
      active: true,
    },
    {
      code: 'S401',
      firstName: 'Omar',
      lastName: 'Haddad',
      displayName: 'Omar Haddad',
      className: 'DEMO-4',
      yearGroup: 'Year 4',
      active: true,
    },
    {
      code: 'S501',
      firstName: 'Maya',
      lastName: 'Lin',
      displayName: 'Maya Lin',
      className: 'DEMO-5',
      yearGroup: 'Year 5',
      active: true,
    },
    {
      code: 'S601',
      firstName: 'Lucas',
      lastName: 'Silva',
      displayName: 'Lucas Silva',
      className: 'DEMO-6',
      yearGroup: 'Year 6',
      active: true,
    },
  ];
  const BUILTIN_DEMO_CODE_SET = new Set(BUILTIN_DEMO_STUDENTS.map((s) => s.code));

  function findPupilInRosterOrDemo(
    roster: ServerStudentRecord[],
    cleanCode: string
  ): { student: ServerStudentRecord; isDemo: boolean } | undefined {
    const clean = cleanCode.trim().toUpperCase();
    // Always resolve built-in synthetic KS2 demo codes (S301-S601) canonically and sandboxed
    // so stale or accidentally edited roster rows can never disable S301 or mismatch S401's year group.
    const demoMatch = BUILTIN_DEMO_STUDENTS.find((s) => s.code === clean);
    if (demoMatch) {
      return { student: { ...demoMatch, active: true }, isDemo: true };
    }
    const rosterEntry = roster.find((s) => s.code.toUpperCase() === clean);
    if (rosterEntry) {
      return rosterEntry.active
        ? { student: rosterEntry, isDemo: false }
        : undefined;
    }
    return undefined;
  }

  function loadPrivateRosterBase(): ServerStudentRecord[] {
    if (privateRosterFileCache) return privateRosterFileCache;
    try {
      const rosterPath = path.join(process.cwd(), 'roster.private.json');
      if (!fs.existsSync(rosterPath)) {
        privateRosterFileCache = [];
        return privateRosterFileCache;
      }
      const parsed = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
      privateRosterFileCache = normaliseServerStudentList(parsed);
      return privateRosterFileCache;
    } catch {
      privateRosterFileCache = [];
      return privateRosterFileCache;
    }
  }

  async function fetchRosterFromFirestore(): Promise<ServerStudentRecord[] | null> {
    const token = await getGcpFirestoreToken();
    if (!token) return null;
    try {
      const resp = await fetch(FIRESTORE_ROSTER_DOC_URL, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
        },
        signal: AbortSignal.timeout(4000),
      });
      if (!resp.ok) return null;
      const docJson = (await resp.json()) as {
        fields?: { studentsJson?: { stringValue?: string } };
      };
      const rawStr = docJson.fields?.studentsJson?.stringValue;
      if (!rawStr) return null;
      const list = normaliseServerStudentList(JSON.parse(rawStr));
      firestoreRosterCache = list;
      firestoreRosterLoadedAtMs = Date.now();
      return list;
    } catch {
      return null;
    }
  }

  async function saveRosterToFirestore(students: ServerStudentRecord[]): Promise<boolean> {
    const token = await getGcpFirestoreToken();
    if (!token) return false;
    try {
      const resp = await fetch(FIRESTORE_ROSTER_DOC_URL, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            studentsJson: { stringValue: JSON.stringify(students) },
            count: { integerValue: String(students.length) },
            updatedAt: { stringValue: new Date().toISOString() },
          },
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (!resp.ok) return false;
      firestoreRosterCache = students;
      firestoreRosterLoadedAtMs = Date.now();
      return true;
    } catch {
      return false;
    }
  }

  async function getMergedServerRosterAsync(): Promise<ServerStudentRecord[]> {
    let base: ServerStudentRecord[] = [];
    const now = Date.now();
    if (firestoreRosterCache && now - firestoreRosterLoadedAtMs < ROSTER_CACHE_TTL_MS) {
      base = firestoreRosterCache;
    } else {
      const fromCloud = await fetchRosterFromFirestore();
      if (fromCloud && fromCloud.length > 0) {
        base = fromCloud;
      } else if (firestoreRosterCache && firestoreRosterCache.length > 0) {
        base = firestoreRosterCache;
      } else {
        base = loadPrivateRosterBase();
      }
    }
    const map = new Map<string, ServerStudentRecord>();
    for (const s of base) {
      map.set(s.code, s);
    }
    for (const [code, s] of runtimeRosterOverrides.entries()) {
      map.set(code, s);
    }
    return Array.from(map.values());
  }

  let eraseStudentFromSyncStores:
    | ((rawCode: string) => Promise<{ progressRemoved: number; messagesRemoved: number }>)
    | null = null;

  app.get('/api/staff/roster', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (
      !staff ||
      !['super_admin', 'admin', 'teacher', 'slt', 'cover'].includes(staff.role)
    ) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required to load the school roster.' });
      return;
    }
    await ensureServerPrivateHydrated();
    const allStudents = await getMergedServerRosterAsync();
    const allowedClasses = getStaffAllowedClasses(staff);
    const students = allowedClasses
      ? allStudents.filter((s) => allowedClasses.has(s.className.trim().toUpperCase()))
      : allStudents;
    res.status(200).json({ ok: true, students, count: students.length });
  });

  app.post('/api/staff/roster', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (!staff || (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher')) {
      res.status(403).json({ ok: false, error: 'Teacher or Admin sign-in required to update the roster.' });
      return;
    }
    await ensureServerPrivateHydrated();
    const allowedClasses = getStaffAllowedClasses(staff);
    const incoming = (req.body as { students?: unknown })?.students;
    if (!Array.isArray(incoming) || incoming.length > 2000) {
      res.status(400).json({ ok: false, error: 'Expected an array of up to 2000 students.' });
      return;
    }
    let updated = 0;
    for (const raw of incoming) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const code = typeof item.code === 'string' ? item.code.trim().toUpperCase().slice(0, 24) : '';
      const displayName =
        typeof item.displayName === 'string' ? item.displayName.trim().slice(0, 120) : '';
      const className =
        typeof item.className === 'string' ? item.className.trim().slice(0, 24) : '';
      const yearGroup = typeof item.yearGroup === 'string' ? item.yearGroup : '';
      if (!/^[A-Z0-9_-]{3,24}$/.test(code) || !displayName || !className || !VALID_SERVER_YEARS.has(yearGroup)) {
        continue;
      }
      if (allowedClasses && !allowedClasses.has(className.toUpperCase())) {
        continue;
      }
      runtimeRosterOverrides.set(code, {
        code,
        firstName: typeof item.firstName === 'string' ? item.firstName.trim().slice(0, 60) : displayName.split(' ')[0] || displayName,
        lastName: typeof item.lastName === 'string' ? item.lastName.trim().slice(0, 60) : '',
        displayName,
        className,
        yearGroup: yearGroup as ServerStudentRecord['yearGroup'],
        active: item.active !== false,
      });
      updated += 1;
    }
    const merged = await getMergedServerRosterAsync();
    if (updated > 0) {
      await saveRosterToFirestore(merged);
    }
    res.status(200).json({ ok: true, count: updated, totalCount: merged.length });
  });

  app.delete('/api/staff/students/:code', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'Admin sign-in required for permanent student erasure.' });
      return;
    }
    const code = String(req.params.code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,24}$/.test(code)) {
      res.status(400).json({ ok: false, error: 'Invalid student code.' });
      return;
    }
    await ensureServerPrivateHydrated();
    runtimeRosterOverrides.delete(code);
    for (const [devId, session] of pupilDeviceSessions.entries()) {
      if (session.code === code) pupilDeviceSessions.delete(devId);
    }
    for (let i = serverPupilConcerns.length - 1; i >= 0; i -= 1) {
      if (serverPupilConcerns[i].studentCode === code) serverPupilConcerns.splice(i, 1);
    }
    const syncErased = eraseStudentFromSyncStores
      ? await eraseStudentFromSyncStores(code)
      : { progressRemoved: 0, messagesRemoved: 0 };
    const merged = (await getMergedServerRosterAsync()).filter((s) => s.code !== code);
    await saveRosterToFirestore(merged);
    void persistPupilSessionsBestEffort();
    void persistPupilConcernsBestEffort();
    recordServerSecurityAuditEvent({
      eventType: 'pupil-erased',
      actorRole: staff.role,
      actorLabel: staff.email || staff.role,
      route: '/api/staff/students/:code',
      outcome: 'erased',
      detail: `PDPPL erasure ref=${hashShortCode(code)} (progress:${syncErased.progressRemoved}, messages:${syncErased.messagesRemoved})`,
      ip: req.ip || req.socket.remoteAddress || 'unknown',
    });
    res.status(200).json({
      ok: true,
      erasedCode: code,
      progressRemoved: syncErased.progressRemoved,
      messagesRemoved: syncErased.messagesRemoved,
    });
  });

  interface ServerPupilDeviceSession {
    deviceId: string;
    code: string;
    sessionToken: string;
    lockedUntil: number;
    lastSeenAt: number;
  }
  const pupilDeviceSessions = new Map<string, ServerPupilDeviceSession>();
  const pupilBlockedAttempts: Array<{ at: string; reason: string; codeHash: string }> = [];

  interface ServerSafeguardingConcern {
    id: string;
    studentCode: string;
    studentName: string;
    className: string;
    source: 'message' | 'reflection' | 'ai-coach' | 'submission' | 'bug-journal' | 'pupil-worry';
    severity: 'pii_redacted' | 'tier1_redirect' | 'tier2_dsl_urgent';
    reasons: string[];
    redactedExcerpt: string;
    createdAt: string;
    reviewedByDslAt?: string;
    dslNote?: string;
  }
  const serverPupilConcerns: ServerSafeguardingConcern[] = [];

  function upsertServerPupilConcern(record: ServerSafeguardingConcern): void {
    const idx = serverPupilConcerns.findIndex((c) => c.id === record.id);
    if (idx >= 0) {
      const prev = serverPupilConcerns[idx];
      serverPupilConcerns[idx] = {
        ...prev,
        ...record,
        ...(prev.reviewedByDslAt || record.reviewedByDslAt
          ? { reviewedByDslAt: prev.reviewedByDslAt || record.reviewedByDslAt }
          : {}),
        ...(record.dslNote || prev.dslNote ? { dslNote: record.dslNote || prev.dslNote } : {}),
      };
    } else {
      serverPupilConcerns.unshift(record);
    }
    serverPupilConcerns.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    if (serverPupilConcerns.length > 150) serverPupilConcerns.length = 150;
  }

  function hashShortCode(code: string): string {
    return crypto.createHash('sha256').update(`mc_sess_${code}`).digest('hex').slice(0, 10);
  }

  function recordBlockedAttempt(reason: string, code: string): void {
    pupilBlockedAttempts.unshift({
      at: new Date().toISOString(),
      reason,
      codeHash: hashShortCode(code),
    });
    if (pupilBlockedAttempts.length > 50) pupilBlockedAttempts.length = 50;
  }

  const FIRESTORE_AUTH_STATE_DOC_URL = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/serverPrivate/schoolAuthState`;
  const FIRESTORE_SESSIONS_DOC_URL = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/serverPrivate/pupilSessions`;
  const FIRESTORE_CONCERNS_DOC_URL = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/serverPrivate/pupilConcerns`;
  const FIRESTORE_SECURITY_AUDIT_DOC_URL = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/serverPrivate/securityAuditLog`;
  const FIRESTORE_SYSTEM_ERRORS_COLLECTION_URL = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/system_errors`;

  type ServerSecurityAuditEventType =
    | 'pin-lockout'
    | 'parent-lockout'
    | 'staff-session-revoked'
    | 'pupil-erased'
    | 'dsl-concern-reviewed'
    | 'client-error';

  interface ServerSecurityAuditEntry {
    id: string;
    timestamp: string;
    qatarDate: string;
    eventType: ServerSecurityAuditEventType;
    actorRole: string;
    actorLabel: string;
    route: string;
    outcome: string;
    ipHash: string;
    detail: string;
  }

  const serverSecurityAuditLog: ServerSecurityAuditEntry[] = [];

  function formatQatarIsoDateServer(date: Date = new Date()): string {
    const qatarMs = date.getTime() + 3 * 60 * 60 * 1000;
    return new Date(qatarMs).toISOString().slice(0, 10);
  }

  function sanitiseServerTelemetryText(value: unknown, maxLen: number): string {
    return String(value ?? '')
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
      .replace(/\bFAM-[A-Z0-9_-]{3,24}\b/gi, '[redacted-code]')
      .replace(/\b[A-Z][A-Z0-9]{1,3}-\d{2,6}\b/g, '[redacted-code]')
      .replace(/\b[A-Z]\d{3,5}\b/g, '[redacted-code]')
      .replace(/\b\d{6,}\b/g, '[redacted-id]')
      .slice(0, maxLen);
  }

  function recordServerSecurityAuditEvent(params: {
    eventType: ServerSecurityAuditEventType;
    actorRole: string;
    actorLabel: string;
    route: string;
    outcome: string;
    detail: string;
    ip?: string;
  }): ServerSecurityAuditEntry {
    const now = new Date();
    const entry: ServerSecurityAuditEntry = {
      id: `sec_${now.getTime()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: now.toISOString(),
      qatarDate: formatQatarIsoDateServer(now),
      eventType: params.eventType,
      actorRole: String(params.actorRole || 'unknown').slice(0, 32),
      actorLabel: sanitiseServerTelemetryText(params.actorLabel || 'system', 80),
      route: String(params.route || '/').slice(0, 160),
      outcome: String(params.outcome || 'recorded').slice(0, 48),
      ipHash: hashShortCode(params.ip || 'unknown'),
      detail: sanitiseServerTelemetryText(params.detail || '', 300),
    };
    serverSecurityAuditLog.unshift(entry);
    if (serverSecurityAuditLog.length > 200) serverSecurityAuditLog.length = 200;
    void persistSecurityAuditLogBestEffort();
    return entry;
  }

  async function persistSecurityAuditLogBestEffort(): Promise<void> {
    try {
      const token = await getGcpFirestoreToken();
      if (!token) return;
      await fetch(FIRESTORE_SECURITY_AUDIT_DOC_URL, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            updatedAt: { stringValue: new Date().toISOString() },
            eventsJson: { stringValue: JSON.stringify(serverSecurityAuditLog.slice(0, 200)) },
          },
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Non-fatal: in-memory security audit log remains active
    }
  }

  function isValidTeacherOrCoverPin(pin: string): boolean {
    const trimmed = normalisePinDigits(pin);
    if (!/^[0-9]{4,8}$/.test(trimmed)) return false;
    if (verifyRolePin(trimmed, 'admin') || verifyRolePin(trimmed, 'cover') || verifyRolePin(trimmed, 'slt')) {
      return true;
    }
    return runtimePins.staffDirectory.some(
      (s) => s.active && s.quickPinHash && verifyStoredPinHash(trimmed, s.quickPinHash)
    );
  }

  closeActivePupilSessionsForRequest = (req: Request, bodyDeviceId?: string) => {
    const pupilCookie = verifyPupilSessionCookie(req);
    const cookieDeviceId = pupilCookie?.deviceId?.trim();
    let changed = false;
    for (const [devId, session] of pupilDeviceSessions.entries()) {
      const matchesDevice =
        (bodyDeviceId && devId === bodyDeviceId) || (cookieDeviceId && devId === cookieDeviceId);
      const matchesCode = Boolean(pupilCookie?.code && session.code === pupilCookie.code);
      if (matchesDevice || matchesCode) {
        // Close the live session immediately while preserving anti-sharing device cooldown if active
        if (session.sessionToken || session.lastSeenAt > 0) {
          session.sessionToken = '';
          session.lastSeenAt = 0;
          changed = true;
        }
      }
    }
    if (changed) {
      void persistPupilSessionsBestEffort();
    }
  };

  async function persistAuthStateBestEffort(): Promise<void> {
    try {
      const token = await getGcpFirestoreToken();
      if (!token) return;
      const statePayload = {
        adminHash: runtimePins.adminHash,
        coverHash: runtimePins.coverHash,
        sltHash: runtimePins.sltHash,
        primarySchoolUid: runtimePins.primarySchoolUid,
        staffDirectory: runtimePins.staffDirectory,
        sessionPolicy: runtimeSessionPolicy,
        ...(!ENV_SESSION_SECRET_SET ? { sessionSigningSecret: activeSessionSigningSecret } : {}),
      };
      await fetch(FIRESTORE_AUTH_STATE_DOC_URL, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            updatedAt: { stringValue: new Date().toISOString() },
            authStateJson: { stringValue: JSON.stringify(statePayload) },
          },
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Non-fatal: in-memory state remains active
    }
  }

  async function persistPupilSessionsBestEffort(): Promise<void> {
    try {
      const token = await getGcpFirestoreToken();
      if (!token) return;
      const now = Date.now();
      const activeList = Array.from(pupilDeviceSessions.values())
        .filter((s) => s.lockedUntil > now)
        .slice(0, 500);
      await fetch(FIRESTORE_SESSIONS_DOC_URL, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            updatedAt: { stringValue: new Date().toISOString() },
            sessionsJson: { stringValue: JSON.stringify(activeList) },
            blockedJson: { stringValue: JSON.stringify(pupilBlockedAttempts.slice(0, 50)) },
          },
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Non-fatal: in-memory guard remains active
    }
  }

  async function persistPupilConcernsBestEffort(): Promise<void> {
    try {
      const token = await getGcpFirestoreToken();
      if (!token) return;
      await fetch(FIRESTORE_CONCERNS_DOC_URL, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            updatedAt: { stringValue: new Date().toISOString() },
            concernsJson: { stringValue: JSON.stringify(serverPupilConcerns.slice(0, 150)) },
          },
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Non-fatal: in-memory safeguarding queue remains active
    }
  }

  async function ensureServerPrivateHydrated(force = false): Promise<void> {
    const now = Date.now();
    if (!force && lastPrivateHydrateAtMs > 0 && now - lastPrivateHydrateAtMs < PRIVATE_STATE_TTL_MS) {
      return;
    }
    if (privateStateHydratePromise) return privateStateHydratePromise;
    privateStateHydratePromise = (async () => {
      try {
        const token = await getGcpFirestoreToken();
        if (!token) return;
        const headers = {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
        };
        let persistedSecretBack = false;
        // 1. Hydrate PIN hashes, staff directory, primarySchoolUid, signing secret & anti-sharing policy
        try {
          const resp = await fetch(FIRESTORE_AUTH_STATE_DOC_URL, {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(3500),
          });
          if (resp.ok) {
            const docJson = (await resp.json()) as {
              fields?: { authStateJson?: { stringValue?: string } };
            };
            const raw = docJson.fields?.authStateJson?.stringValue;
            if (raw) {
              const parsed = JSON.parse(raw) as {
                adminHash?: string;
                coverHash?: string;
                sltHash?: string;
                primarySchoolUid?: string;
                sessionSigningSecret?: string;
                staffDirectory?: typeof runtimePins.staffDirectory;
                sessionPolicy?: { enforceAntiSharing?: boolean; deviceLockMode?: DeviceLockMode };
              };
              if (typeof parsed.adminHash === 'string' && parsed.adminHash) {
                runtimePins.adminHash = parsed.adminHash;
              }
              if (typeof parsed.coverHash === 'string' && parsed.coverHash) {
                runtimePins.coverHash = parsed.coverHash;
              }
              if (typeof parsed.sltHash === 'string' && parsed.sltHash) {
                runtimePins.sltHash = parsed.sltHash;
              }
              if (
                typeof parsed.primarySchoolUid === 'string' &&
                /^[a-zA-Z0-9_-]{4,128}$/.test(parsed.primarySchoolUid)
              ) {
                runtimePins.primarySchoolUid = parsed.primarySchoolUid;
              }
              if (
                !ENV_SESSION_SECRET_SET &&
                typeof parsed.sessionSigningSecret === 'string' &&
                parsed.sessionSigningSecret.length >= 32
              ) {
                activeSessionSigningSecret = parsed.sessionSigningSecret;
                persistedSecretBack = true;
              }
              if (Array.isArray(parsed.staffDirectory)) {
                runtimePins.staffDirectory = parsed.staffDirectory.slice(0, 120);
              }
              if (parsed.sessionPolicy) {
                if (typeof parsed.sessionPolicy.enforceAntiSharing === 'boolean') {
                  runtimeSessionPolicy.enforceAntiSharing = parsed.sessionPolicy.enforceAntiSharing;
                }
                if (
                  parsed.sessionPolicy.deviceLockMode === 'auto' ||
                  parsed.sessionPolicy.deviceLockMode === '30' ||
                  parsed.sessionPolicy.deviceLockMode === '45' ||
                  parsed.sessionPolicy.deviceLockMode === '60' ||
                  parsed.sessionPolicy.deviceLockMode === 'until_unlock' ||
                  parsed.sessionPolicy.deviceLockMode === 'off'
                ) {
                  runtimeSessionPolicy.deviceLockMode = parsed.sessionPolicy.deviceLockMode;
                }
              }
            }
          }
          // If running on Cloud Run without SESSION_SECRET env var and none saved yet, persist our generated secret
          if (!ENV_SESSION_SECRET_SET && !persistedSecretBack && lastPrivateHydrateAtMs === 0) {
            void persistAuthStateBestEffort();
          }
        } catch {
          // Non-fatal on local dev
        }

        // 2. Hydrate active pupil device locks & recent blocked attempts
        try {
          const resp = await fetch(FIRESTORE_SESSIONS_DOC_URL, {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(3500),
          });
          if (resp.ok) {
            const docJson = (await resp.json()) as {
              fields?: {
                sessionsJson?: { stringValue?: string };
                blockedJson?: { stringValue?: string };
              };
            };
            const nowMs = Date.now();
            const sessionsRaw = docJson.fields?.sessionsJson?.stringValue;
            if (sessionsRaw) {
              const list = JSON.parse(sessionsRaw) as ServerPupilDeviceSession[];
              if (Array.isArray(list)) {
                const freshMap = new Map<string, ServerPupilDeviceSession>();
                for (const s of list) {
                  if (
                    s &&
                    typeof s.deviceId === 'string' &&
                    typeof s.code === 'string' &&
                    typeof s.sessionToken === 'string' &&
                    typeof s.lockedUntil === 'number' &&
                    s.lockedUntil > nowMs
                  ) {
                    const localExisting = pupilDeviceSessions.get(s.deviceId);
                    if (localExisting && localExisting.lastSeenAt > s.lastSeenAt) {
                      freshMap.set(s.deviceId, localExisting);
                    } else {
                      freshMap.set(s.deviceId, s);
                    }
                  }
                }
                pupilDeviceSessions.clear();
                for (const [k, v] of freshMap.entries()) {
                  pupilDeviceSessions.set(k, v);
                }
              }
            }
            const blockedRaw = docJson.fields?.blockedJson?.stringValue;
            if (blockedRaw && pupilBlockedAttempts.length === 0) {
              const list = JSON.parse(blockedRaw) as Array<{ at: string; reason: string; codeHash: string }>;
              if (Array.isArray(list)) {
                pupilBlockedAttempts.push(...list.slice(0, 50));
              }
            }
          }
        } catch {
          // Non-fatal on local dev
        }

        // 3. Hydrate durable student safeguarding concerns
        try {
          const resp = await fetch(FIRESTORE_CONCERNS_DOC_URL, {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(3500),
          });
          if (resp.ok) {
            const docJson = (await resp.json()) as {
              fields?: { concernsJson?: { stringValue?: string } };
            };
            const concernsRaw = docJson.fields?.concernsJson?.stringValue;
            if (concernsRaw) {
              const list = JSON.parse(concernsRaw) as ServerSafeguardingConcern[];
              if (Array.isArray(list)) {
                for (const item of list) {
                  if (item && typeof item.id === 'string' && typeof item.studentCode === 'string') {
                    upsertServerPupilConcern(item);
                  }
                }
              }
            }
          }
        } catch {
          // Non-fatal on local dev
        }
        // 4. Hydrate durable server security audit log
        try {
          const resp = await fetch(FIRESTORE_SECURITY_AUDIT_DOC_URL, {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(3500),
          });
          if (resp.ok) {
            const docJson = (await resp.json()) as {
              fields?: { eventsJson?: { stringValue?: string } };
            };
            const rawEvents = docJson.fields?.eventsJson?.stringValue;
            if (rawEvents) {
              const list = JSON.parse(rawEvents) as ServerSecurityAuditEntry[];
              if (Array.isArray(list)) {
                const seenIds = new Set(serverSecurityAuditLog.map((e) => e.id));
                for (const ev of list) {
                  if (ev && typeof ev.id === 'string' && !seenIds.has(ev.id)) {
                    serverSecurityAuditLog.push(ev);
                    seenIds.add(ev.id);
                  }
                }
                serverSecurityAuditLog.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
                if (serverSecurityAuditLog.length > 200) serverSecurityAuditLog.length = 200;
              }
            }
          }
        } catch {
          // Non-fatal on local dev
        }
        // 5. Hydrate cross-device pupil progress & direct messages
        await hydratePupilSyncFromFirestore(token);

        lastPrivateHydrateAtMs = Date.now();
      } finally {
        privateStateHydratePromise = null;
      }
    })();
    return privateStateHydratePromise;
  }

  // Register cross-device pupil progress & 1-to-1 message routes
  const pupilSyncHandles = registerPupilSyncRoutes(app, {
    verifyStaffSessionCookie,
    verifyPupilSessionCookie,
    hasActivePupilToken: (studentCode, token) =>
      Array.from(pupilDeviceSessions.values()).some(
        (s) => s.code === studentCode && timingSafePinEqual(s.sessionToken, token)
      ),
    getMergedServerRosterAsync,
    getStaffAllowedClasses,
    checkRateLimit,
    ensureServerPrivateHydrated,
    broadcastStaffSseEvent,
    getStaffSseCount: () => staffSseClients.size,
    getGcpFirestoreToken,
    firestoreProjectId: FIRESTORE_PROJECT_ID,
    firestoreDatabaseId: FIRESTORE_DATABASE_ID,
  });
  const hydratePupilSyncFromFirestore = pupilSyncHandles.hydrateFromFirestore;
  eraseStudentFromSyncStores = pupilSyncHandles.eraseStudentFromSyncStores;

  // Register 8-Team Super Agent & 3-step Pupil Hint Tutor routes
  app.use('/api/super-agent/command', async (req: Request, res: Response, next) => {
    await ensureServerPrivateHydrated();
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ error: 'Teacher authentication required for Super Agent.' });
      return;
    }
    next();
  });
  registerSuperAgentRoutes(app, {
    verifyStaffSessionCookie,
    requireAuthenticatedAppSession,
    ensureServerPrivateHydrated,
    checkRateLimit,
    getGcpFirestoreToken,
    firestoreProjectId: FIRESTORE_PROJECT_ID,
    firestoreDatabaseId: FIRESTORE_DATABASE_ID,
  });

  // Kick off background hydration on server boot (skipped in isolated unit/integration tests)
  if (!options.skipInitialHydration) {
    void ensureServerPrivateHydrated(true);
  }

  // =========================================================================
  // 2a. STUDENT SAFEGUARDING CONCERNS (GUARANTEED CROSS-DEVICE DELIVERY TO DSL)
  // =========================================================================
  const VALID_CONCERN_SOURCES = new Set<ServerSafeguardingConcern['source']>([
    'message',
    'reflection',
    'ai-coach',
    'submission',
    'bug-journal',
    'pupil-worry',
  ]);
  const VALID_CONCERN_SEVERITIES = new Set<ServerSafeguardingConcern['severity']>([
    'pii_redacted',
    'tier1_redirect',
    'tier2_dsl_urgent',
  ]);

  app.post('/api/pupil/concern', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    await ensureServerPrivateHydrated();

    const body = (req.body ?? {}) as Record<string, unknown>;
    const safeCode = String(body.studentCode ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,24}$/.test(safeCode)) {
      res.status(400).json({ ok: false, error: 'Valid student code is required.' });
      return;
    }

    const staff = verifyStaffSessionCookie(req);
    const pupilCookie = verifyPupilSessionCookie(req);
    const trimmedSessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';
    const hasActiveTokenMatch =
      Boolean(trimmedSessionToken) &&
      Array.from(pupilDeviceSessions.values()).some(
        (s) => s.code === safeCode && timingSafePinEqual(s.sessionToken, trimmedSessionToken)
      );
    const roster = await getMergedServerRosterAsync();
    const matchedStudent = roster.find((s) => s.active && s.code === safeCode);

    if (!staff && pupilCookie?.code !== safeCode && !hasActiveTokenMatch) {
      res.status(401).json({
        ok: false,
        error: 'Please sign in with your pupil code before sending a concern.',
      });
      return;
    }

    // Strict demo isolation: NEVER persist demo concerns to Firestore or broadcast to DSL admins
    if (!staff && (pupilCookie?.isDemo === true || BUILTIN_DEMO_CODE_SET.has(safeCode))) {
      res.status(200).json({ ok: true, sandbox: true, deliveredToTeachers: 0 });
      return;
    }

    // For real pupils, require a verified active roster record instead of untrusted body identity
    if (!staff && !matchedStudent) {
      res.status(403).json({
        ok: false,
        error: 'Student code is not recognised on the active school roster.',
      });
      return;
    }

    const rawId = typeof body.id === 'string' ? body.id.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const id = rawId.length >= 6 ? rawId.slice(0, 80) : `sg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const rawSource = String(body.source ?? 'pupil-worry').trim() as ServerSafeguardingConcern['source'];
    const source: ServerSafeguardingConcern['source'] = VALID_CONCERN_SOURCES.has(rawSource)
      ? rawSource
      : 'pupil-worry';
    const rawSeverity = String(body.severity ?? 'tier2_dsl_urgent').trim() as ServerSafeguardingConcern['severity'];
    const severity: ServerSafeguardingConcern['severity'] = VALID_CONCERN_SEVERITIES.has(rawSeverity)
      ? rawSeverity
      : 'tier2_dsl_urgent';

    const categoryLabel = String(body.categoryLabel ?? 'Digital safety concern').trim().slice(0, 120);
    const optionalNote = String(body.optionalNote ?? '').trim().slice(0, 320);
    const providedExcerpt = String(body.redactedExcerpt ?? '').trim().slice(0, 360);
    const redactedExcerpt =
      providedExcerpt ||
      (optionalNote
        ? `${categoryLabel} — Pupil note: "${optionalNote}"`
        : `${categoryLabel} (reported via Pupil Digital Worry button)`);

    const rawReasons = Array.isArray(body.reasons)
      ? body.reasons
          .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
          .map((r) => r.trim().slice(0, 120))
          .slice(0, 4)
      : ['Pupil-initiated Digital Worry report', categoryLabel];

    const record: ServerSafeguardingConcern = {
      id,
      studentCode: safeCode,
      studentName:
        matchedStudent?.displayName ||
        (staff ? String(body.studentName ?? safeCode).trim().slice(0, 80) : safeCode) ||
        safeCode,
      className:
        matchedStudent?.className ||
        (staff ? String(body.className ?? 'KS2').trim().slice(0, 20) : 'KS2') ||
        'KS2',
      source,
      severity,
      reasons: rawReasons.length > 0 ? rawReasons : ['Pupil-initiated Digital Worry report'],
      redactedExcerpt,
      createdAt:
        typeof body.createdAt === 'string' && body.createdAt.trim()
          ? body.createdAt.trim().slice(0, 40)
          : new Date().toISOString(),
    };

    upsertServerPupilConcern(record);
    void persistPupilConcernsBestEffort();
    broadcastDslAdminSseEvent('pupil-concern', record);

    res.status(200).json({
      ok: true,
      concern: record,
      deliveredToTeachers: dslAdminSseClients.size,
    });
  });

  app.get('/api/teacher/concerns', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff session required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'DSL / Admin session required to view safeguarding concerns.' });
      return;
    }
    await ensureServerPrivateHydrated();
    res.status(200).json({
      ok: true,
      concerns: serverPupilConcerns.slice(0, 150),
    });
  });

  app.post('/api/teacher/concerns/:id/review', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff session required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'DSL / Admin session required to review safeguarding concerns.' });
      return;
    }
    await ensureServerPrivateHydrated();
    const targetId = String(req.params.id ?? '').trim().slice(0, 80);
    if (!targetId) {
      res.status(400).json({ ok: false, error: 'Concern id is required.' });
      return;
    }
    const body = (req.body ?? {}) as { dslNote?: unknown };
    const cleanNote = typeof body.dslNote === 'string' ? body.dslNote.trim().slice(0, 240) : '';
    const reviewedAt = new Date().toISOString();
    const found = serverPupilConcerns.find((c) => c.id === targetId);
    if (found) {
      found.reviewedByDslAt = reviewedAt;
      if (cleanNote) found.dslNote = cleanNote;
      void persistPupilConcernsBestEffort();
      broadcastDslAdminSseEvent('pupil-concern-reviewed', {
        id: found.id,
        reviewedByDslAt: reviewedAt,
        ...(cleanNote ? { dslNote: cleanNote } : {}),
      });
      recordServerSecurityAuditEvent({
        eventType: 'dsl-concern-reviewed',
        actorRole: staff.role,
        actorLabel: staff.email || staff.role,
        route: '/api/teacher/concerns/:id/review',
        outcome: 'reviewed',
        detail: `Reviewed safeguarding concern ${found.id}${cleanNote ? ' (with DSL note)' : ''}.`,
        ip: req.ip || req.socket.remoteAddress || 'unknown',
      });
    }
    res.status(200).json({ ok: true, reviewedByDslAt: reviewedAt, found: Boolean(found) });
  });

  app.get('/api/admin/security-audit-log', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'Admin sign-in required to view security audit logs.' });
      return;
    }
    await ensureServerPrivateHydrated();
    res.status(200).json({
      ok: true,
      events: serverSecurityAuditLog.slice(0, 150),
    });
  });

  app.post('/api/telemetry/client-error', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    const body = (req.body ?? {}) as {
      message?: unknown;
      stack?: unknown;
      route?: unknown;
      viewport?: unknown;
      role?: unknown;
      source?: unknown;
    };
    const message = sanitiseServerTelemetryText(body.message, 500).trim();
    if (!message) {
      res.status(400).json({ ok: false, error: 'Error message is required.' });
      return;
    }
    const stack = sanitiseServerTelemetryText(body.stack, 1500);
    const route = sanitiseServerTelemetryText(
      String(body.route ?? '/').replace(/\/(pupil|parent)\/[^/]+/gi, '/$1/[redacted]'),
      200
    );
    const viewport = String(body.viewport ?? '0x0').replace(/[^0-9xX]/g, '').slice(0, 40) || '0x0';
    const rawRole = String(body.role ?? 'unknown').toLowerCase();
    const allowedRoles = new Set(['admin', 'teacher', 'slt', 'cover', 'pupil', 'parent', 'guest', 'unknown']);
    const role = allowedRoles.has(rawRole) ? rawRole : 'unknown';
    const source = String(body.source ?? 'watchdog').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'watchdog';

    recordServerSecurityAuditEvent({
      eventType: 'client-error',
      actorRole: role,
      actorLabel: source,
      route,
      outcome: 'captured',
      detail: `${message}${viewport !== '0x0' ? ` [${viewport}]` : ''}`,
      ip: req.ip || req.socket.remoteAddress || 'unknown',
    });

    // Best-effort write to Firestore /system_errors so pupil & parent errors reach Watchdog without opening client write rules
    void (async () => {
      try {
        const token = await getGcpFirestoreToken();
        if (!token) return;
        await fetch(FIRESTORE_SYSTEM_ERRORS_COLLECTION_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'x-goog-user-project': FIRESTORE_PROJECT_ID,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              message: { stringValue: message },
              stack: { stringValue: stack },
              route: { stringValue: route },
              viewport: { stringValue: viewport },
              role: { stringValue: role },
              status: { stringValue: 'open' },
              createdAt: { timestampValue: new Date().toISOString() },
            },
          }),
          signal: AbortSignal.timeout(3500),
        });
      } catch {
        // Non-fatal
      }
    })();

    res.status(202).json({ ok: true });
  });

  app.post('/api/pupil/verify-code', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    await ensureServerPrivateHydrated();
    const body = (req.body ?? {}) as {
      code?: unknown;
      deviceId?: unknown;
    };
    const clean = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9_-]{3,24}$/.test(clean)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid student code.' });
      return;
    }
    const roster = await getMergedServerRosterAsync();
    const found = findPupilInRosterOrDemo(roster, clean);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Student code not found.' });
      return;
    }

    const matched = found.student;
    const isDemoAccount = found.isDemo || BUILTIN_DEMO_CODE_SET.has(clean);
    const deviceId =
      typeof body.deviceId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(body.deviceId.trim())
        ? body.deviceId.trim()
        : '';
    // Strictly enforce server-side anti-sharing policy for real pupils (demo accounts S301-S601
    // remain freely switchable on teacher/evaluator devices without triggering lockouts).
    const enforce = !isDemoAccount && runtimeSessionPolicy.enforceAntiSharing;
    const lockMinutes = resolveServerLockMinutes(runtimeSessionPolicy.deviceLockMode);
    const now = Date.now();

    if (enforce && lockMinutes > 0) {
      if (!deviceId) {
        res.status(400).json({
          ok: false,
          blockedReason: 'device_id_required',
          error: 'A valid device identifier is required to sign in with anti-sharing enabled.',
        });
        return;
      }
      // 1. Check if this device is locked to a different student code
      const existingDevice = pupilDeviceSessions.get(deviceId);
      if (existingDevice && existingDevice.code !== clean && existingDevice.lockedUntil > now) {
        const remainingMinutes = Math.max(1, Math.ceil((existingDevice.lockedUntil - now) / 60_000));
        recordBlockedAttempt('device_locked', clean);
        void persistPupilSessionsBestEffort();
        res.status(409).json({
          ok: false,
          blockedReason: 'device_locked',
          remainingMinutes,
          error: `This device is locked to another student code for ${remainingMinutes} more minute${remainingMinutes === 1 ? '' : 's'}. Ask your teacher to unlock it.`,
        });
        return;
      }

      // 2. Check if this student code is actively open on a DIFFERENT device (last 2 min heartbeat)
      for (const s of pupilDeviceSessions.values()) {
        if (s.code === clean && s.deviceId !== deviceId && now - s.lastSeenAt < 120_000) {
          recordBlockedAttempt('code_active_elsewhere', clean);
          void persistPupilSessionsBestEffort();
          res.status(409).json({
            ok: false,
            blockedReason: 'code_active_elsewhere',
            error:
              'This student code is already active on another device. Code sharing is blocked — sign out on the first device or ask your teacher.',
          });
          return;
        }
      }

      const sessionToken = crypto.randomBytes(24).toString('hex');
      const lockedUntil = now + lockMinutes * 60_000;
      pupilDeviceSessions.set(deviceId, {
        deviceId,
        code: clean,
        sessionToken,
        lockedUntil,
        lastSeenAt: now,
      });
      void persistPupilSessionsBestEffort();
      res.setHeader('Set-Cookie', [
        buildPupilSessionCookie(req, signPupilToken(clean, deviceId, false), 28800),
        buildStaffSessionCookie(req, '', 0),
        buildParentSessionCookie(req, '', 0),
      ]);
      res.status(200).json({ ok: true, student: matched, sessionToken, lockedUntil });
      return;
    }

    res.setHeader('Set-Cookie', [
      buildPupilSessionCookie(req, signPupilToken(clean, deviceId || undefined, isDemoAccount), 28800),
      buildStaffSessionCookie(req, '', 0),
      buildParentSessionCookie(req, '', 0),
    ]);
    res.status(200).json({ ok: true, student: matched, ...(isDemoAccount ? { isDemo: true } : {}) });
  });

  const parentVerifyLockouts = new Map<string, { attempts: number; lockedUntil: number }>();
  const PARENT_VERIFY_MAX_ATTEMPTS = 5;
  const PARENT_VERIFY_LOCKOUT_MS = 10 * 60 * 1000;

  app.post('/api/parent/verify-code', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    await ensureServerPrivateHydrated();
    const body = (req.body ?? {}) as { code?: unknown; childName?: unknown };
    const raw = typeof body.code === 'string' ? body.code.replace(/\s+/g, '').toUpperCase() : '';
    if (!raw.startsWith('FAM-')) {
      res.status(400).json({ ok: false, error: 'Please enter a valid family code starting with FAM-.' });
      return;
    }
    const clean = raw.replace(/^FAM-?/, '');
    if (!/^[A-Z0-9_-]{3,24}$/.test(clean)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid family code starting with FAM-.' });
      return;
    }
    const providedName =
      typeof body.childName === 'string' ? normaliseParentNameServer(body.childName) : '';
    if (!providedName || providedName.length < 2) {
      res.status(400).json({
        ok: false,
        error: 'Please also enter your child’s first name to verify Family View access.',
      });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const lockoutKey = `${clientIp}::${clean}`;
    const nowMs = Date.now();
    // Prune expired lockout buckets opportunistically
    if (parentVerifyLockouts.size > 500) {
      for (const [k, entry] of parentVerifyLockouts.entries()) {
        if (entry.lockedUntil > 0 && entry.lockedUntil <= nowMs) {
          parentVerifyLockouts.delete(k);
        }
      }
    }
    const existingLock = parentVerifyLockouts.get(lockoutKey);
    if (existingLock && existingLock.lockedUntil > nowMs) {
      const waitMin = Math.max(1, Math.ceil((existingLock.lockedUntil - nowMs) / 60_000));
      res.status(429).json({
        ok: false,
        error: `Too many unsuccessful Family View attempts for this code. Please wait ${waitMin} minute${waitMin === 1 ? '' : 's'} and try again.`,
      });
      return;
    }

    const recordFailedAttempt = () => {
      const prev = parentVerifyLockouts.get(lockoutKey);
      const lockExpired = Boolean(prev && prev.lockedUntil > 0 && prev.lockedUntil <= nowMs);
      const nextAttempts = (lockExpired ? 0 : prev?.attempts ?? 0) + 1;
      const lockedUntil =
        nextAttempts >= PARENT_VERIFY_MAX_ATTEMPTS ? nowMs + PARENT_VERIFY_LOCKOUT_MS : 0;
      parentVerifyLockouts.set(lockoutKey, {
        attempts: nextAttempts,
        lockedUntil,
      });
      if (lockedUntil > 0) {
        recordServerSecurityAuditEvent({
          eventType: 'parent-lockout',
          actorRole: 'parent',
          actorLabel: `code:${hashShortCode(clean)}`,
          route: '/api/parent/verify-code',
          outcome: 'locked_429',
          detail: `5 failed Family View 2FA attempts; 10m lockout enforced for ref=${hashShortCode(clean)}.`,
          ip: clientIp,
        });
      }
    };

    const roster = await getMergedServerRosterAsync();
    const found = findPupilInRosterOrDemo(roster, clean);
    if (!found) {
      recordFailedAttempt();
      // Uniform 403 prevents pupil-code enumeration
      res.status(403).json({
        ok: false,
        error: 'Family code and child name did not match an active pupil.',
      });
      return;
    }
    const matched = found.student;
    const normDisplay = normaliseParentNameServer(matched.displayName || '');
    const normFirst = normaliseParentNameServer(
      (matched.firstName || matched.displayName.split(/\s+/)[0] || '').trim()
    );
    const firstWordEntered = providedName.split(' ').filter((t) => t.length >= 2)[0] || '';
    const matchesFirstName = (candidate: string): boolean =>
      Boolean(normFirst) &&
      (candidate === normFirst ||
        (normFirst.length >= 4 && candidate.length >= 4 && isWithinOneEditServer(normFirst, candidate)));
    const matchesName =
      providedName === normDisplay ||
      matchesFirstName(providedName) ||
      (providedName.includes(' ') &&
        firstWordEntered.length >= 2 &&
        matchesFirstName(firstWordEntered) &&
        normDisplay.includes(providedName.split(' ').slice(-1)[0]));
    if (!matchesName) {
      recordFailedAttempt();
      res.status(403).json({
        ok: false,
        error: 'Family code and child name did not match an active pupil.',
      });
      return;
    }

    parentVerifyLockouts.delete(lockoutKey);
    closeActivePupilSessionsForRequest?.(req);
    res.setHeader('Set-Cookie', [
      buildParentSessionCookie(req, signParentToken(clean), 4 * 60 * 60),
      buildStaffSessionCookie(req, '', 0),
      buildPupilSessionCookie(req, '', 0),
    ]);
    res.status(200).json({ ok: true, student: matched });
  });

  app.get('/api/parent/summary', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    await ensureServerPrivateHydrated();
    const parentSession = verifyParentSessionCookie(req);
    const staffSession = verifyStaffSessionCookie(req);
    let targetCode = parentSession?.code || '';
    if (!targetCode && staffSession) {
      const requested = String(req.query.studentCode || '')
        .trim()
        .toUpperCase()
        .replace(/^FAM-?/, '');
      if (/^[A-Z0-9_-]{3,24}$/.test(requested)) {
        targetCode = requested;
      }
    }
    if (!targetCode) {
      res.status(401).json({
        ok: false,
        error: 'Verified Family View session required.',
      });
      return;
    }
    const roster = await getMergedServerRosterAsync();
    const found = findPupilInRosterOrDemo(roster, targetCode);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Pupil summary not found.' });
      return;
    }
    const records = pupilSyncHandles.getProgressForStudent(targetCode);
    const rated = records.filter((r) => Boolean(r.rag));
    const greens = rated.filter((r) => r.rag === 'green').length;
    const totalTracked = rated.length;
    const greenPct = totalTracked > 0 ? Math.round((greens / totalTracked) * 100) : 0;
    const quizScores = records
      .map((r) => r.quizScore)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const quizPct =
      quizScores.length > 0
        ? Math.round(quizScores.reduce((acc, v) => acc + v, 0) / quizScores.length)
        : 0;
    const hasEvidence = totalTracked > 0 || quizScores.length > 0;
    const blendedPct =
      totalTracked > 0 && quizScores.length > 0
        ? Math.round(greenPct * 0.55 + quizPct * 0.45)
        : totalTracked > 0
          ? greenPct
          : quizPct;
    const achievementMeta: {
      code: 'M' | 'WD' | 'P' | 'C' | 'D' | 'Unassessed';
      label: string;
    } = !hasEvidence
      ? { code: 'Unassessed', label: 'Not yet assessed' }
      : blendedPct >= 90
        ? { code: 'M', label: 'Mastery Level' }
        : blendedPct >= 80
          ? { code: 'WD', label: 'Well-developed - above the required level' }
          : blendedPct >= 68
            ? {
                code: 'P',
                label: 'Proficient – demonstrating a good understanding of the required level',
              }
            : blendedPct >= 55
              ? { code: 'C', label: 'Capable - working at the required level' }
              : { code: 'D', label: 'Developing – working towards the required level' };
    const effortCode: 1 | 2 | 3 =
      records.length >= 4 && blendedPct >= 80
        ? 1
        : records.length >= 2 || blendedPct >= 60
          ? 2
          : 3;
    const teacherFeedback = pupilSyncHandles
      .getTeacherMessagesForStudent(targetCode)
      .map((m) => ({
        id: m.id,
        lessonId: m.lessonId,
        text: m.text,
        createdAt: m.createdAt,
      }));
    res.status(200).json({
      ok: true,
      student: {
        code: found.student.code,
        displayName: found.student.displayName,
        className: found.student.className,
        yearGroup: found.student.yearGroup,
      },
      summary: {
        greens,
        totalTracked,
        greenPct,
        quizPct,
        achievementCode: achievementMeta.code,
        achievementLabel: achievementMeta.label,
        effortCode,
        teacherFeedback,
        recentLessons: records.slice(0, 8).map((r) => ({
          lessonId: r.lessonId,
          highestStep: r.highestStep,
          rag: r.rag,
          quizScore: r.quizScore,
          updatedAt: r.updatedAt,
        })),
      },
    });
  });

  app.post('/api/pupil/session/heartbeat', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    await ensureServerPrivateHydrated();
    const body = (req.body ?? {}) as { code?: unknown; deviceId?: unknown; sessionToken?: unknown };
    const cleanCode = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
    const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';
    const lockMinutes = resolveServerLockMinutes(runtimeSessionPolicy.deviceLockMode);
    if (!runtimeSessionPolicy.enforceAntiSharing || lockMinutes === 0) {
      res.status(200).json({ ok: true, valid: true });
      return;
    }
    if (!cleanCode || !deviceId || !sessionToken) {
      res.status(200).json({ ok: true, valid: false });
      return;
    }
    const existing = pupilDeviceSessions.get(deviceId);
    if (!existing) {
      res.status(200).json({ ok: true, valid: false });
      return;
    }
    if (existing.code !== cleanCode || !timingSafePinEqual(existing.sessionToken, sessionToken)) {
      res.status(200).json({ ok: true, valid: false });
      return;
    }
    existing.lastSeenAt = Date.now();
    res.status(200).json({ ok: true, valid: true });
  });

  app.post('/api/pupil/session/unlock', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    await ensureServerPrivateHydrated();
    const body = (req.body ?? {}) as { deviceId?: unknown; code?: unknown; pin?: unknown };
    const staff = verifyStaffSessionCookie(req);

    if (!staff) {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const record = pinFailureBuckets.get(ip) ?? { fails: 0, lockedUntil: 0 };
      if (record.lockedUntil > now) {
        const waitSecs = Math.ceil((record.lockedUntil - now) / 1000);
        res.status(429).json({
          ok: false,
          locked: true,
          error: `Too many incorrect PIN attempts. Please wait ${waitSecs}s before trying again.`,
        });
        return;
      }

      const pinOk = typeof body.pin === 'string' && isValidTeacherOrCoverPin(body.pin);
      if (!pinOk) {
        const nextFails = record.fails + 1;
        if (nextFails >= 5) {
          pinFailureBuckets.set(ip, { fails: 0, lockedUntil: now + 60_000 });
          res.status(429).json({
            ok: false,
            locked: true,
            error: '5 incorrect PIN attempts reached. Device unlock paused for 60 seconds.',
          });
          return;
        }
        pinFailureBuckets.set(ip, { fails: nextFails, lockedUntil: 0 });
        res.status(401).json({
          ok: false,
          remainingAttempts: 5 - nextFails,
          error: `Incorrect Teacher PIN (${5 - nextFails} attempts remaining).`,
        });
        return;
      }
      pinFailureBuckets.delete(ip);
    }

    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
    const cleanCode = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (deviceId) pupilDeviceSessions.delete(deviceId);
    if (cleanCode) {
      for (const [key, sess] of pupilDeviceSessions.entries()) {
        if (sess.code === cleanCode) pupilDeviceSessions.delete(key);
      }
    }
    void persistPupilSessionsBestEffort();
    res.status(200).json({ ok: true });
  });

  app.get('/api/staff/sessions', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
    await ensureServerPrivateHydrated();
    const now = Date.now();
    const activeDevices = Array.from(pupilDeviceSessions.values()).filter((s) => s.lockedUntil > now).length;
    res.status(200).json({
      ok: true,
      activeDevices,
      blockedAttempts: pupilBlockedAttempts.slice(0, 30),
    });
  });

  app.post('/api/staff/sessions/reset', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
    await ensureServerPrivateHydrated();
    const body = (req.body ?? {}) as { code?: unknown; deviceId?: unknown; all?: unknown };
    let cleared = 0;
    if (body.all) {
      cleared = pupilDeviceSessions.size;
      pupilDeviceSessions.clear();
    } else if (typeof body.deviceId === 'string' && body.deviceId.trim()) {
      if (pupilDeviceSessions.delete(body.deviceId.trim())) cleared = 1;
    } else if (typeof body.code === 'string' && body.code.trim()) {
      const target = body.code.trim().toUpperCase();
      for (const [k, s] of pupilDeviceSessions.entries()) {
        if (s.code === target) {
          pupilDeviceSessions.delete(k);
          cleared++;
        }
      }
    }
    void persistPupilSessionsBestEffort();
    res.status(200).json({ ok: true, cleared });
  });

  app.get('/api/drive/school-status', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
    const serviceAccountEmail = await getGcpMetadataValue('instance/service-accounts/default/email');
    res.status(200).json({
      configured: Boolean(serviceAccountEmail),
      serviceAccountEmail,
      environment: IS_PROD ? 'cloud-run' : 'local',
    });
  });

  const DEFAULT_SCHOOL_DRIVE_FOLDER_ID = '1c8nEj25Mvg7fQNYR2Y-GAdgvV-_sdjqv';
  const STUDENT_WORK_SUBFOLDER = '09 - Student Submitted Work';
  const ALLOWED_PUPIL_UPLOAD_EXTS = new Set([
    '.sb3',
    '.hex',
    '.pdf',
    '.png',
    '.jpg',
    '.jpeg',
    '.docx',
    '.pptx',
    '.txt',
    '.csv',
    '.webm',
    '.m4a',
    '.mp4',
    '.ogg',
    '.wav',
    '.mp3',
  ]);

  function sanitizeDriveFileName(rawName: string): string {
    const cleaned = rawName
      .replace(/[/\\:*?"<>|\x00-\x1f]/g, '_')
      .replace(/\s+/g, ' ')
      .trim();
    return (cleaned || 'uploaded_file').slice(0, 140);
  }

  async function ensureSchoolDriveSubfolder(
    accessToken: string,
    rootFolderId: string,
    subfolder?: string
  ): Promise<string> {
    const safeSub = (subfolder || '').replace(/[^a-zA-Z0-9 _-]/g, '').trim();
    if (!safeSub) return rootFolderId;

    const q = encodeURIComponent(
      `name='${safeSub.replace(/'/g, "\\'")}' and '${rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`
    );
    const searchResp = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const searchJson = (await searchResp.json()) as { files?: Array<{ id: string }> };
    if (searchJson.files && searchJson.files[0]?.id) {
      return searchJson.files[0].id;
    }
    const createSubResp = await fetch(
      'https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: safeSub,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [rootFolderId],
        }),
      }
    );
    if (createSubResp.ok) {
      const subData = (await createSubResp.json()) as { id?: string };
      if (subData.id) return subData.id;
    }
    return rootFolderId;
  }

  async function uploadBufferToSchoolDrive(params: {
    accessToken: string;
    parentFolderId: string;
    fileName: string;
    mimeType: string;
    fileBuffer: Buffer;
  }): Promise<
    | { ok: true; driveFileId: string; webViewLink: string }
    | { ok: false; status: number; error: string; quotaExceeded?: boolean }
  > {
    const boundary = `mycomputing_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const metadata = JSON.stringify({
      name: sanitizeDriveFileName(params.fileName),
      parents: [params.parentFolderId],
    });
    const safeMime = (params.mimeType || 'application/octet-stream').replace(/[\r\n]/g, '').slice(0, 120);
    const headerPart = Buffer.from(
      [
        `--${boundary}`,
        'Content-Type: application/json; charset=UTF-8',
        '',
        metadata,
        `--${boundary}`,
        `Content-Type: ${safeMime}`,
        '',
        '',
      ].join('\r\n'),
      'utf8'
    );
    const footerPart = Buffer.from(`\r\n--${boundary}--`, 'utf8');
    const multipartBody = Buffer.concat([headerPart, params.fileBuffer, footerPart]);

    const uploadResp = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink&supportsAllDrives=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );
    if (!uploadResp.ok) {
      const errText = await uploadResp.text();
      const quotaExceeded =
        uploadResp.status === 403 &&
        /Service Accounts do not have storage quota|storageQuotaExceeded|shared drive/i.test(errText);
      return {
        ok: false,
        status: uploadResp.status,
        quotaExceeded,
        error: quotaExceeded
          ? 'Google Drive rejected the upload (403): Cloud Run service accounts have no personal Drive storage quota. Move the School Drive folder into a Google Workspace Shared Drive to store uploads directly in Drive.'
          : `Google Drive rejected the upload (${uploadResp.status}). Verify the folder is shared as Editor with the Cloud Run service account. ${errText.slice(0, 160)}`,
      };
    }
    const uploaded = (await uploadResp.json()) as { id: string; webViewLink?: string };
    return {
      ok: true,
      driveFileId: uploaded.id,
      webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    };
  }

  async function uploadViaGmailDriveBridge(params: {
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    yearGroup?: string;
    pupilCode?: string;
  }): Promise<{ fileId: string; webViewLink: string } | null> {
    const bridgeUrl = (process.env.DRIVE_BRIDGE_URL || '').trim();
    const bridgeSecret = process.env.DRIVE_BRIDGE_SECRET;
    if (!bridgeUrl || !bridgeSecret || !bridgeUrl.startsWith('https://')) return null;

    // Keep payload within Apps Script's ~20 MB JSON body threshold
    if (params.buffer.byteLength > 20 * 1024 * 1024) return null;

    const safeFileName = sanitizeDriveFileName(
      params.pupilCode ? `${params.pupilCode}_${params.fileName}` : params.fileName
    );

    try {
      const response = await fetch(bridgeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        redirect: 'follow',
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({
          secret: bridgeSecret,
          fileName: safeFileName,
          mimeType: params.mimeType || 'application/octet-stream',
          yearGroup: params.yearGroup || 'KS2_Submissions',
          base64Data: params.buffer.toString('base64'),
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        fileId?: string;
        webViewLink?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.ok || !data?.fileId) {
        console.warn('Drive bridge fallback triggered:', data?.error || response.status);
        return null;
      }

      return {
        fileId: data.fileId,
        webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.fileId}/view`,
      };
    } catch (err) {
      console.warn(
        'Drive bridge fallback triggered:',
        err instanceof Error ? err.message : 'network error'
      );
      return null;
    }
  }

  const FIRESTORE_DRIVE_META_BASE = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/serverPrivateDriveMeta`;
  const driveMetaCache = new Map<
    string,
    { visibleToPupils: boolean; fileName: string; mimeType: string; uploadedBy?: string }
  >();

  async function saveDriveFileMeta(
    driveFileId: string,
    meta: { visibleToPupils: boolean; fileName: string; mimeType: string; uploadedBy?: string }
  ): Promise<void> {
    driveMetaCache.set(driveFileId, meta);
    const token = await getGcpFirestoreToken();
    if (!token) return;
    try {
      await fetch(`${FIRESTORE_DRIVE_META_BASE}/${encodeURIComponent(driveFileId)}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            visibleToPupils: { booleanValue: Boolean(meta.visibleToPupils) },
            fileName: { stringValue: sanitizeDriveFileName(meta.fileName) },
            mimeType: { stringValue: meta.mimeType.slice(0, 120) },
            uploadedBy: { stringValue: (meta.uploadedBy || '').slice(0, 120) },
            updatedAt: { stringValue: new Date().toISOString() },
          },
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Non-fatal
    }
  }

  async function readDriveFileMeta(
    driveFileId: string
  ): Promise<{ visibleToPupils: boolean; fileName: string; mimeType: string } | null> {
    const cached = driveMetaCache.get(driveFileId);
    if (cached) return cached;
    const token = await getGcpFirestoreToken();
    if (!token) return null;
    try {
      const resp = await fetch(`${FIRESTORE_DRIVE_META_BASE}/${encodeURIComponent(driveFileId)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
        },
        signal: AbortSignal.timeout(3500),
      });
      if (!resp.ok) return null;
      const doc = (await resp.json()) as {
        fields?: {
          visibleToPupils?: { booleanValue?: boolean };
          fileName?: { stringValue?: string };
          mimeType?: { stringValue?: string };
        };
      };
      const meta = {
        visibleToPupils: Boolean(doc.fields?.visibleToPupils?.booleanValue),
        fileName: doc.fields?.fileName?.stringValue || 'resource',
        mimeType: doc.fields?.mimeType?.stringValue || 'application/octet-stream',
      };
      driveMetaCache.set(driveFileId, meta);
      return meta;
    } catch {
      return null;
    }
  }

  app.post('/api/drive/upload-school', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required to save to School Google Drive.' });
      return;
    }
    if (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher') {
      res.status(403).json({ ok: false, error: 'Teacher or Admin sign-in required to save to School Google Drive.' });
      return;
    }
    const { folderId, subfolder, fileName, mimeType, content, encoding, visibleToPupils } = (req.body ?? {}) as {
      folderId?: string;
      subfolder?: string;
      fileName?: string;
      mimeType?: string;
      content?: string;
      encoding?: 'utf8' | 'base64';
      visibleToPupils?: boolean;
    };
    const safeFolderId = (
      folderId ||
      process.env.SCHOOL_DRIVE_FOLDER_ID ||
      DEFAULT_SCHOOL_DRIVE_FOLDER_ID
    ).trim();
    if (!safeFolderId || !/^[a-zA-Z0-9_-]{8,120}$/.test(safeFolderId)) {
      res.status(400).json({
        ok: false,
        error: 'Central School Google Drive Folder ID is not configured yet (Settings → Staff & Governance).',
      });
      return;
    }
    if (!fileName || typeof content !== 'string' || content.length > 21_000_000) {
      res.status(400).json({ ok: false, error: 'Invalid file payload or file exceeds 15 MB limit.' });
      return;
    }

    const accessToken = await getGcpAccessToken();
    if (!accessToken) {
      res.status(503).json({
        ok: false,
        error:
          'Central School Drive service credentials are only active on Cloud Run. Use Personal Google Drive or local download in local preview.',
      });
      return;
    }

    try {
      const resolvedSubfolder =
        subfolder || (visibleToPupils === true ? '09 - Pupil Shared Resources' : '09 - Staff Resources');
      const targetParentId = await ensureSchoolDriveSubfolder(accessToken, safeFolderId, resolvedSubfolder);
      const fileBuffer =
        encoding === 'base64' ? Buffer.from(content, 'base64') : Buffer.from(content, 'utf8');
      const resolvedMime = mimeType || 'text/html; charset=utf-8';
      const result = await uploadBufferToSchoolDrive({
        accessToken,
        parentFolderId: targetParentId,
        fileName,
        mimeType: resolvedMime,
        fileBuffer,
      });
      if (!result.ok) {
        res.status(502).json({ ok: false, error: result.error });
        return;
      }
      await saveDriveFileMeta(result.driveFileId, {
        visibleToPupils: visibleToPupils === true,
        fileName: sanitizeDriveFileName(fileName),
        mimeType: resolvedMime,
        uploadedBy: staff.email || staff.role,
      });
      res.status(200).json({
        ok: true,
        driveFileId: result.driveFileId,
        webViewLink: result.webViewLink,
        proxyUrl: `/api/drive/proxy/${encodeURIComponent(result.driveFileId)}`,
        visibleToPupils: visibleToPupils === true,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to upload to Central School Drive.',
      });
    }
  });

  app.patch('/api/drive/proxy/:driveFileId/visibility', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff || (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher')) {
      res.status(401).json({ ok: false, error: 'Teacher or Admin sign-in required.' });
      return;
    }
    const driveFileId = String(req.params.driveFileId || '').trim();
    if (!/^[a-zA-Z0-9_-]{8,120}$/.test(driveFileId)) {
      res.status(400).json({ ok: false, error: 'Invalid Drive file identifier.' });
      return;
    }
    const visibleToPupils = (req.body as { visibleToPupils?: unknown })?.visibleToPupils === true;
    const existing = (await readDriveFileMeta(driveFileId)) || {
      visibleToPupils: false,
      fileName: 'resource',
      mimeType: 'application/octet-stream',
    };
    await saveDriveFileMeta(driveFileId, {
      ...existing,
      visibleToPupils,
      uploadedBy: staff.email || staff.role,
    });
    res.status(200).json({ ok: true, driveFileId, visibleToPupils });
  });

  app.get('/api/drive/proxy/:driveFileId', async (req: Request, res: Response) => {
    const driveFileId = String(req.params.driveFileId || '').trim();
    if (!/^[a-zA-Z0-9_-]{8,120}$/.test(driveFileId)) {
      res.status(400).json({ ok: false, error: 'Invalid Drive file identifier.' });
      return;
    }
    const meta = await readDriveFileMeta(driveFileId);
    const staff = verifyStaffSessionCookie(req);
    const pupil = verifyPupilSessionCookie(req);
    if (!staff && pupil?.isDemo) {
      res.status(403).json({ ok: false, error: 'Demo preview accounts cannot access school Drive files.' });
      return;
    }
    if (!meta || !meta.visibleToPupils) {
      if (!staff) {
        res.status(403).json({ ok: false, error: 'Staff sign-in required to access this Drive file.' });
        return;
      }
    } else if (!staff && !pupil) {
      res.status(401).json({ ok: false, error: 'Please sign in to view this school resource.' });
      return;
    }

    const accessToken = await getGcpAccessToken();
    if (!accessToken) {
      res.status(503).json({ ok: false, error: 'Drive proxy is only active on Cloud Run.' });
      return;
    }

    try {
      const driveResp = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media&supportsAllDrives=true`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(15_000),
        }
      );
      if (!driveResp.ok) {
        res.status(driveResp.status === 404 ? 404 : 502).json({
          ok: false,
          error: 'Could not retrieve file from School Google Drive.',
        });
        return;
      }
      const arrBuf = await driveResp.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      const safeName = sanitizeDriveFileName(meta?.fileName || 'resource');
      const dotIdx = safeName.lastIndexOf('.');
      const ext = dotIdx >= 0 ? safeName.slice(dotIdx).toLowerCase() : '';
      const forceDownload = FORCE_DOWNLOAD_EXTS.has(ext) || !SAFE_INLINE_PREVIEW_MIME[ext];
      const resolvedMime = FORCE_DOWNLOAD_EXTS.has(ext)
        ? 'application/octet-stream'
        : SAFE_INLINE_PREVIEW_MIME[ext] || meta?.mimeType || 'application/octet-stream';
      const safeDispositionName = safeName.replace(/["\\\r\n]/g, '_');

      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Content-Type', resolvedMime);
      res.setHeader(
        'Content-Disposition',
        `${forceDownload ? 'attachment' : 'inline'}; filename="${safeDispositionName}"`
      );
      res.status(200).send(buf);
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to stream file from School Google Drive.' });
    }
  });

  // =========================================================================
  // 0D. UNIVERSAL INTEGRATED RESOURCE FILE STORE (LTP / MTP / STP / RESOURCES)
  //     Secure staff-only uploads (up to 15 MB) with strict path confinement,
  //     durable Firestore chunk persistence across restarts, visibility checks,
  //     executable blocking, and sandboxed CSP headers on retrieval.
  // =========================================================================
  const RESOURCE_UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
  const MAX_TEACHER_RESOURCE_BYTES = 15 * 1024 * 1024;
  const FIRESTORE_RESOURCE_META_BASE = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/serverPrivateResourceMeta`;
  const FIRESTORE_RESOURCE_CHUNKS_BASE = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/serverPrivateResourceChunks`;
  const RESOURCE_CHUNK_BASE64_LEN = 600_000;
  const BLOCKED_UPLOAD_EXTS = new Set([
    '.exe',
    '.bat',
    '.cmd',
    '.sh',
    '.msi',
    '.dll',
    '.com',
    '.vbs',
    '.ps1',
    '.app',
    '.jar',
    '.scr',
    '.pif',
    '.reg',
    '.php',
    '.phtml',
    '.html',
    '.htm',
    '.js',
    '.mjs',
    '.cjs',
    '.svg',
  ]);
  const SAFE_INLINE_PREVIEW_MIME: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.ogg': 'audio/ogg',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.txt': 'text/plain; charset=utf-8',
    '.csv': 'text/csv; charset=utf-8',
    '.md': 'text/plain; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
  };
  const FORCE_DOWNLOAD_EXTS = new Set(['.html', '.htm', '.svg', '.xml', '.js', '.mjs', '.cjs']);
  const RESOURCE_FILE_ID_RE = /^res_[0-9]+_[a-f0-9]{8,16}\.[a-z0-9]{1,8}$/;

  interface StoredResourceMeta {
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    visibleToPupils: boolean;
    chunkCount?: number;
    uploadedBy?: string;
    uploadedAt?: string;
  }

  function resolveConfinedUploadPath(fileId: string): string | null {
    if (!RESOURCE_FILE_ID_RE.test(fileId)) return null;
    const candidate = path.resolve(RESOURCE_UPLOADS_DIR, fileId);
    if (!candidate.startsWith(RESOURCE_UPLOADS_DIR + path.sep)) return null;
    return candidate;
  }

  function resourceDocId(fileId: string): string {
    return fileId.replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  async function persistResourceToFirestore(
    fileId: string,
    meta: StoredResourceMeta,
    cleanBase64: string
  ): Promise<boolean> {
    const token = await getGcpFirestoreToken();
    if (!token) return false;
    const docKey = resourceDocId(fileId);
    const chunks: string[] = [];
    for (let offset = 0; offset < cleanBase64.length; offset += RESOURCE_CHUNK_BASE64_LEN) {
      chunks.push(cleanBase64.slice(offset, offset + RESOURCE_CHUNK_BASE64_LEN));
    }
    const headers = {
      Authorization: `Bearer ${token}`,
      'x-goog-user-project': FIRESTORE_PROJECT_ID,
      'Content-Type': 'application/json',
    };
    try {
      for (let i = 0; i < chunks.length; i += 4) {
        const batch = chunks.slice(i, i + 4);
        const results = await Promise.all(
          batch.map((chunkStr, idx) =>
            fetch(`${FIRESTORE_RESOURCE_CHUNKS_BASE}/${encodeURIComponent(`${docKey}__c_${i + idx}`)}`, {
              method: 'PATCH',
              headers,
              body: JSON.stringify({
                fields: {
                  fileId: { stringValue: fileId },
                  idx: { integerValue: String(i + idx) },
                  data: { stringValue: chunkStr },
                },
              }),
              signal: AbortSignal.timeout(8000),
            })
          )
        );
        if (results.some((r) => !r.ok)) return false;
      }

      const metaResp = await fetch(`${FIRESTORE_RESOURCE_META_BASE}/${encodeURIComponent(docKey)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          fields: {
            fileId: { stringValue: fileId },
            originalName: { stringValue: meta.originalName },
            mimeType: { stringValue: meta.mimeType },
            sizeBytes: { integerValue: String(meta.sizeBytes) },
            visibleToPupils: { booleanValue: Boolean(meta.visibleToPupils) },
            chunkCount: { integerValue: String(chunks.length) },
            uploadedBy: { stringValue: meta.uploadedBy || '' },
            uploadedAt: { stringValue: meta.uploadedAt || new Date().toISOString() },
          },
        }),
        signal: AbortSignal.timeout(5000),
      });
      return metaResp.ok;
    } catch {
      return false;
    }
  }

  async function readResourceMetaFromFirestore(fileId: string): Promise<StoredResourceMeta | null> {
    const token = await getGcpFirestoreToken();
    if (!token) return null;
    const docKey = resourceDocId(fileId);
    try {
      const resp = await fetch(`${FIRESTORE_RESOURCE_META_BASE}/${encodeURIComponent(docKey)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-goog-user-project': FIRESTORE_PROJECT_ID,
        },
        signal: AbortSignal.timeout(4000),
      });
      if (!resp.ok) return null;
      const doc = (await resp.json()) as {
        fields?: {
          originalName?: { stringValue?: string };
          mimeType?: { stringValue?: string };
          sizeBytes?: { integerValue?: string };
          visibleToPupils?: { booleanValue?: boolean };
          chunkCount?: { integerValue?: string };
          uploadedBy?: { stringValue?: string };
          uploadedAt?: { stringValue?: string };
        };
      };
      return {
        originalName: doc.fields?.originalName?.stringValue || fileId,
        mimeType: doc.fields?.mimeType?.stringValue || 'application/octet-stream',
        sizeBytes: Number(doc.fields?.sizeBytes?.integerValue || '0'),
        visibleToPupils: Boolean(doc.fields?.visibleToPupils?.booleanValue),
        chunkCount: Number(doc.fields?.chunkCount?.integerValue || '0'),
        uploadedBy: doc.fields?.uploadedBy?.stringValue,
        uploadedAt: doc.fields?.uploadedAt?.stringValue,
      };
    } catch {
      return null;
    }
  }

  async function hydrateResourceToDisk(
    fileId: string,
    targetPath: string,
    meta: StoredResourceMeta
  ): Promise<boolean> {
    const chunkCount = meta.chunkCount || 0;
    if (chunkCount <= 0 || chunkCount > 45) return false;
    const token = await getGcpFirestoreToken();
    if (!token) return false;
    const docKey = resourceDocId(fileId);
    const headers = {
      Authorization: `Bearer ${token}`,
      'x-goog-user-project': FIRESTORE_PROJECT_ID,
    };
    try {
      const parts: string[] = new Array(chunkCount);
      for (let i = 0; i < chunkCount; i += 4) {
        const indices = Array.from({ length: Math.min(4, chunkCount - i) }, (_, k) => i + k);
        const docs = await Promise.all(
          indices.map(async (idx) => {
            const r = await fetch(
              `${FIRESTORE_RESOURCE_CHUNKS_BASE}/${encodeURIComponent(`${docKey}__c_${idx}`)}`,
              { method: 'GET', headers, signal: AbortSignal.timeout(6000) }
            );
            if (!r.ok) return null;
            const json = (await r.json()) as { fields?: { data?: { stringValue?: string } } };
            return json.fields?.data?.stringValue ?? null;
          })
        );
        for (let k = 0; k < indices.length; k++) {
          if (typeof docs[k] !== 'string') return false;
          parts[indices[k]] = docs[k]!;
        }
      }
      const buffer = Buffer.from(parts.join(''), 'base64');
      fs.mkdirSync(RESOURCE_UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(targetPath, buffer);
      fs.writeFileSync(`${targetPath}.meta.json`, JSON.stringify(meta), 'utf8');
      return true;
    } catch {
      return false;
    }
  }

  async function deleteResourceFromFirestore(fileId: string, knownChunkCount?: number): Promise<void> {
    const token = await getGcpFirestoreToken();
    if (!token) return;
    const docKey = resourceDocId(fileId);
    const headers = {
      Authorization: `Bearer ${token}`,
      'x-goog-user-project': FIRESTORE_PROJECT_ID,
    };
    try {
      let chunkCount = knownChunkCount;
      if (chunkCount === undefined) {
        const remoteMeta = await readResourceMetaFromFirestore(fileId);
        chunkCount = remoteMeta?.chunkCount ?? 0;
      }
      await fetch(`${FIRESTORE_RESOURCE_META_BASE}/${encodeURIComponent(docKey)}`, {
        method: 'DELETE',
        headers,
        signal: AbortSignal.timeout(4000),
      }).catch(() => {});
      for (let i = 0; i < Math.min(chunkCount, 45); i += 4) {
        const indices = Array.from({ length: Math.min(4, chunkCount - i) }, (_, k) => i + k);
        await Promise.all(
          indices.map((idx) =>
            fetch(`${FIRESTORE_RESOURCE_CHUNKS_BASE}/${encodeURIComponent(`${docKey}__c_${idx}`)}`, {
              method: 'DELETE',
              headers,
              signal: AbortSignal.timeout(4000),
            }).catch(() => {})
          )
        );
      }
    } catch {
      // Non-fatal
    }
  }

  app.post('/api/resources/upload', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (!staff || (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher')) {
      res.status(401).json({ ok: false, error: 'Teacher or Admin sign-in required to upload resources.' });
      return;
    }
    const { fileName, mimeType, contentBase64, visibleToPupils } = (req.body ?? {}) as {
      fileName?: string;
      mimeType?: string;
      contentBase64?: string;
      visibleToPupils?: boolean;
    };
    if (!fileName || typeof fileName !== 'string' || typeof contentBase64 !== 'string' || contentBase64.length === 0) {
      res.status(400).json({ ok: false, error: 'Missing file name or file data.' });
      return;
    }
    if (contentBase64.length > 21_000_000) {
      res.status(400).json({ ok: false, error: 'File exceeds the 15 MB upload limit.' });
      return;
    }
    const safeOriginalName = sanitizeDriveFileName(fileName);
    const dotIdx = safeOriginalName.lastIndexOf('.');
    const ext = dotIdx >= 0 ? safeOriginalName.slice(dotIdx).toLowerCase() : '';
    if (!ext || !/^\.[a-z0-9]{1,8}$/.test(ext) || BLOCKED_UPLOAD_EXTS.has(ext)) {
      res.status(400).json({
        ok: false,
        error: `File extension "${ext || 'none'}" is not permitted for safety reasons.`,
      });
      return;
    }

    const fileBuffer = Buffer.from(contentBase64, 'base64');
    if (fileBuffer.byteLength === 0 || fileBuffer.byteLength > MAX_TEACHER_RESOURCE_BYTES) {
      res.status(400).json({ ok: false, error: 'File must be between 1 byte and 15 MB.' });
      return;
    }

    try {
      fs.mkdirSync(RESOURCE_UPLOADS_DIR, { recursive: true });
      const serverFileId = `res_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
      const targetPath = resolveConfinedUploadPath(serverFileId);
      if (!targetPath) {
        res.status(400).json({ ok: false, error: 'Invalid upload file identifier.' });
        return;
      }
      const metaPath = `${targetPath}.meta.json`;
      if (!metaPath.startsWith(RESOURCE_UPLOADS_DIR + path.sep)) {
        res.status(400).json({ ok: false, error: 'Invalid upload metadata path.' });
        return;
      }
      const safeMime = (mimeType || SAFE_INLINE_PREVIEW_MIME[ext] || 'application/octet-stream')
        .replace(/[\r\n]/g, '')
        .slice(0, 120);
      const cleanBase64 = fileBuffer.toString('base64');
      const chunkCount = Math.ceil(cleanBase64.length / RESOURCE_CHUNK_BASE64_LEN);
      const meta: StoredResourceMeta = {
        originalName: safeOriginalName,
        mimeType: safeMime,
        sizeBytes: fileBuffer.byteLength,
        visibleToPupils: visibleToPupils === true,
        chunkCount,
        uploadedBy: staff.email || staff.role,
        uploadedAt: new Date().toISOString(),
      };
      fs.writeFileSync(targetPath, fileBuffer);
      fs.writeFileSync(metaPath, JSON.stringify(meta), 'utf8');
      const durable = await persistResourceToFirestore(serverFileId, meta, cleanBase64);
      res.status(200).json({
        ok: true,
        serverFileId,
        url: `/api/resources/files/${encodeURIComponent(serverFileId)}`,
        fileName: safeOriginalName,
        mimeType: safeMime,
        sizeBytes: fileBuffer.byteLength,
        visibleToPupils: meta.visibleToPupils,
        durable,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Could not save uploaded resource file right now.' });
    }
  });

  app.patch('/api/resources/files/:fileId/visibility', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff || (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher')) {
      res.status(401).json({ ok: false, error: 'Teacher or Admin sign-in required.' });
      return;
    }
    const fileId = String(req.params.fileId || '');
    const targetPath = resolveConfinedUploadPath(fileId);
    if (!targetPath) {
      res.status(400).json({ ok: false, error: 'Invalid resource file identifier.' });
      return;
    }
    const visibleToPupils = (req.body as { visibleToPupils?: unknown })?.visibleToPupils === true;
    const metaPath = `${targetPath}.meta.json`;
    let meta: StoredResourceMeta | null = null;
    if (metaPath.startsWith(RESOURCE_UPLOADS_DIR + path.sep) && fs.existsSync(metaPath)) {
      try {
        meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as StoredResourceMeta;
      } catch {
        meta = null;
      }
    }
    if (!meta) {
      meta = await readResourceMetaFromFirestore(fileId);
    }
    if (!meta) {
      res.status(404).json({ ok: false, error: 'Uploaded resource file not found.' });
      return;
    }
    const updatedMeta: StoredResourceMeta = { ...meta, visibleToPupils };
    try {
      if (fs.existsSync(RESOURCE_UPLOADS_DIR)) {
        fs.writeFileSync(metaPath, JSON.stringify(updatedMeta), 'utf8');
      }
    } catch {
      // Local disk write best-effort
    }
    const token = await getGcpFirestoreToken();
    if (token) {
      const docKey = resourceDocId(fileId);
      await fetch(
        `${FIRESTORE_RESOURCE_META_BASE}/${encodeURIComponent(docKey)}?updateMask.fieldPaths=visibleToPupils`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'x-goog-user-project': FIRESTORE_PROJECT_ID,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              visibleToPupils: { booleanValue: visibleToPupils },
            },
          }),
          signal: AbortSignal.timeout(4000),
        }
      ).catch(() => {});
    }
    res.status(200).json({ ok: true, fileId, visibleToPupils });
  });

  app.get('/api/resources/files/:fileId', async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '');
    const targetPath = resolveConfinedUploadPath(fileId);
    if (!targetPath) {
      res.status(404).json({ ok: false, error: 'Uploaded resource file not found.' });
      return;
    }
    const metaPath = `${targetPath}.meta.json`;
    let meta: StoredResourceMeta | null = null;
    if (metaPath.startsWith(RESOURCE_UPLOADS_DIR + path.sep) && fs.existsSync(metaPath)) {
      try {
        meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as StoredResourceMeta;
      } catch {
        meta = null;
      }
    }
    if (!meta) {
      meta = await readResourceMetaFromFirestore(fileId);
    }

    // Enforce server-side visibility access control before touching file bytes
    const staff = verifyStaffSessionCookie(req);
    const pupil = verifyPupilSessionCookie(req);
    const isPupilOwner = Boolean(pupil && meta?.uploadedBy === `pupil:${pupil.code}`);
    if (!staff && !isPupilOwner) {
      if (pupil?.isDemo) {
        res.status(403).json({
          ok: false,
          error: 'Demo preview accounts cannot access uploaded school resources.',
        });
        return;
      }
      const isPupilVisible = meta?.visibleToPupils === true;
      if (!isPupilVisible) {
        res.status(403).json({
          ok: false,
          error: 'Staff sign-in required to view this private teacher resource.',
        });
        return;
      }
      if (!pupil) {
        res.status(401).json({
          ok: false,
          error: 'Please sign in as a pupil or teacher to view this resource.',
        });
        return;
      }
    }

    // Hydrate from Firestore chunk backup if ephemeral local container disk was recycled
    if (!fs.existsSync(targetPath)) {
      if (!meta || !(await hydrateResourceToDisk(fileId, targetPath, meta))) {
        res.status(404).json({ ok: false, error: 'Uploaded resource file not found.' });
        return;
      }
    }

    const dotIdx = fileId.lastIndexOf('.');
    const ext = dotIdx >= 0 ? fileId.slice(dotIdx).toLowerCase() : '';
    const originalName = meta?.originalName ? sanitizeDriveFileName(meta.originalName) : fileId;
    const storedMime = meta?.mimeType || 'application/octet-stream';

    const forceDownload = FORCE_DOWNLOAD_EXTS.has(ext) || !SAFE_INLINE_PREVIEW_MIME[ext];
    const resolvedMime = FORCE_DOWNLOAD_EXTS.has(ext)
      ? 'application/octet-stream'
      : SAFE_INLINE_PREVIEW_MIME[ext] || storedMime || 'application/octet-stream';
    const safeDispositionName = originalName.replace(/["\\\r\n]/g, '_');

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Content-Type', resolvedMime);
    res.setHeader(
      'Content-Disposition',
      `${forceDownload ? 'attachment' : 'inline'}; filename="${safeDispositionName}"`
    );
    res.sendFile(targetPath);
  });

  app.delete('/api/resources/files/:fileId', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff || (staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher')) {
      res.status(401).json({ ok: false, error: 'Teacher or Admin sign-in required to remove files.' });
      return;
    }
    const fileId = String(req.params.fileId || '');
    const targetPath = resolveConfinedUploadPath(fileId);
    if (!targetPath) {
      res.status(400).json({ ok: false, error: 'Invalid resource file identifier.' });
      return;
    }
    try {
      let chunkCount: number | undefined;
      const metaPath = `${targetPath}.meta.json`;
      if (metaPath.startsWith(RESOURCE_UPLOADS_DIR + path.sep) && fs.existsSync(metaPath)) {
        try {
          const localMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as StoredResourceMeta;
          chunkCount = localMeta.chunkCount;
        } catch {
          // ignore
        }
        fs.unlinkSync(metaPath);
      }
      if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
      await deleteResourceFromFirestore(fileId, chunkCount);
      res.status(200).json({ ok: true });
    } catch {
      res.status(500).json({ ok: false, error: 'Could not delete resource file.' });
    }
  });

  app.post('/api/pupil/upload-work', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    await ensureServerPrivateHydrated();
    const { studentCode, className, lessonId, fileName, mimeType, contentBase64, sessionToken } = (req.body ?? {}) as {
      studentCode?: string;
      className?: string;
      lessonId?: string;
      fileName?: string;
      mimeType?: string;
      contentBase64?: string;
      sessionToken?: string;
    };

    const safeCode = (studentCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,24}$/.test(safeCode)) {
      res.status(400).json({ ok: false, error: 'Invalid student code.' });
      return;
    }

    // Require an authenticated pupil session matching this student code (or a teacher in preview mode)
    const staff = verifyStaffSessionCookie(req);
    const pupilCookie = verifyPupilSessionCookie(req);
    const trimmedSessionToken = typeof sessionToken === 'string' ? sessionToken.trim() : '';
    const hasActiveTokenMatch =
      Boolean(trimmedSessionToken) &&
      Array.from(pupilDeviceSessions.values()).some(
        (s) => s.code === safeCode && timingSafePinEqual(s.sessionToken, trimmedSessionToken)
      );
    if (!staff && pupilCookie?.code !== safeCode && !hasActiveTokenMatch) {
      res.status(401).json({
        ok: false,
        error: 'Please sign in with your student code before submitting work.',
      });
      return;
    }

    const roster = await getMergedServerRosterAsync();
    const resolvedStudent = findPupilInRosterOrDemo(roster, safeCode);
    const matchedStudent = resolvedStudent?.student;
    const isDemoUpload = Boolean(resolvedStudent?.isDemo || (!staff && pupilCookie?.isDemo));
    if (!matchedStudent) {
      res.status(403).json({
        ok: false,
        error: 'Student code is not recognised on the active school roster.',
      });
      return;
    }
    if (!fileName || typeof contentBase64 !== 'string' || contentBase64.length === 0) {
      res.status(400).json({ ok: false, error: 'Missing file name or file data.' });
      return;
    }
    if (contentBase64.length > 7_000_000) {
      res.status(400).json({ ok: false, error: 'File is too large. Maximum student upload size is 5 MB.' });
      return;
    }

    const safeFileName = sanitizeDriveFileName(fileName);
    const dotIdx = safeFileName.lastIndexOf('.');
    const ext = dotIdx >= 0 ? safeFileName.slice(dotIdx).toLowerCase() : '';
    if (!ALLOWED_PUPIL_UPLOAD_EXTS.has(ext)) {
      res.status(400).json({
        ok: false,
        error:
          'This file type is not allowed. Please upload Scratch (.sb3), micro:bit (.hex), audio (.webm, .m4a, .mp3, .wav, .ogg), PDF, PNG, JPG, DOCX, PPTX, TXT, or CSV.',
      });
      return;
    }

    const fileBuffer = Buffer.from(contentBase64, 'base64');
    if (fileBuffer.byteLength === 0 || fileBuffer.byteLength > 5 * 1024 * 1024) {
      res.status(400).json({ ok: false, error: 'File must be between 1 byte and 5 MB.' });
      return;
    }

    const safeClass =
      (matchedStudent.className || className || 'Class').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'Class';
    const safeStudentDisplay =
      (matchedStudent.displayName || safeCode).replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 48) || safeCode;
    const studentFolderName = `${safeStudentDisplay} - ${safeCode}`;
    const folderPathLabel = isDemoUpload
      ? `${STUDENT_WORK_SUBFOLDER} / Demo Preview / Class ${safeClass} / ${studentFolderName}`
      : `${STUDENT_WORK_SUBFOLDER} / Class ${safeClass} / ${studentFolderName}`;
    const safeMime = (mimeType || SAFE_INLINE_PREVIEW_MIME[ext] || 'application/octet-stream')
      .replace(/[\r\n]/g, '')
      .slice(0, 120);

    const savePupilWorkToServerStorage = async () => {
      fs.mkdirSync(RESOURCE_UPLOADS_DIR, { recursive: true });
      const serverFileId = `res_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
      const targetPath = resolveConfinedUploadPath(serverFileId);
      if (!targetPath) {
        throw new Error('Invalid upload file identifier.');
      }
      const metaPath = `${targetPath}.meta.json`;
      if (!metaPath.startsWith(RESOURCE_UPLOADS_DIR + path.sep)) {
        throw new Error('Invalid upload metadata path.');
      }
      const cleanBase64 = fileBuffer.toString('base64');
      const chunkCount = Math.ceil(cleanBase64.length / RESOURCE_CHUNK_BASE64_LEN);
      const meta: StoredResourceMeta = {
        originalName: safeFileName,
        mimeType: safeMime,
        sizeBytes: fileBuffer.byteLength,
        visibleToPupils: false,
        chunkCount,
        uploadedBy: `pupil:${safeCode}`,
        uploadedAt: new Date().toISOString(),
      };
      fs.writeFileSync(targetPath, fileBuffer);
      fs.writeFileSync(metaPath, JSON.stringify(meta), 'utf8');
      await persistResourceToFirestore(serverFileId, meta, cleanBase64);
      return {
        ok: true as const,
        storageBackend: 'server' as const,
        driveFileId: serverFileId,
        webViewLink: `/api/resources/files/${encodeURIComponent(serverFileId)}`,
        studentFolderName: `${folderPathLabel} (School Storage)`,
        fileName: safeFileName,
        sizeBytes: fileBuffer.byteLength,
      };
    };

    const bridgeYearGroup = isDemoUpload
      ? `Demo_Preview_${matchedStudent.yearGroup || safeClass}`
      : matchedStudent.yearGroup || safeClass || 'KS2_Submissions';
    const bridged = await uploadViaGmailDriveBridge({
      fileName: safeFileName,
      mimeType: safeMime,
      buffer: fileBuffer,
      yearGroup: bridgeYearGroup,
      pupilCode: safeCode,
    });
    if (bridged) {
      res.status(200).json({
        ok: true,
        storageBackend: 'drive',
        driveFileId: bridged.fileId,
        webViewLink: bridged.webViewLink,
        studentFolderName: folderPathLabel,
        fileName: safeFileName,
        sizeBytes: fileBuffer.byteLength,
      });
      return;
    }

    const accessToken = await getGcpAccessToken();
    if (!accessToken) {
      try {
        const stored = await savePupilWorkToServerStorage();
        res.status(200).json(stored);
      } catch (err) {
        res.status(503).json({
          ok: false,
          localFallback: true,
          error:
            err instanceof Error
              ? err.message
              : 'Google Drive upload is only active on the live school server. Your note and file name can still be submitted now.',
        });
      }
      return;
    }

    try {
      const safeFolderId = (
        process.env.SCHOOL_DRIVE_FOLDER_ID ||
        DEFAULT_SCHOOL_DRIVE_FOLDER_ID
      ).trim();
      const safeLesson = (lessonId || 'lesson').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'lesson';
      const driveName = sanitizeDriveFileName(`${safeClass}_${safeLesson}_${safeCode}_${safeFileName}`);
      const workRootId = await ensureSchoolDriveSubfolder(
        accessToken,
        safeFolderId,
        STUDENT_WORK_SUBFOLDER
      );
      const classParentId = isDemoUpload
        ? await ensureSchoolDriveSubfolder(accessToken, workRootId, 'Demo Preview')
        : workRootId;
      const classFolderId = await ensureSchoolDriveSubfolder(
        accessToken,
        classParentId,
        `Class ${safeClass}`
      );
      const studentFolderId = await ensureSchoolDriveSubfolder(
        accessToken,
        classFolderId,
        studentFolderName
      );
      const result = await uploadBufferToSchoolDrive({
        accessToken,
        parentFolderId: studentFolderId,
        fileName: driveName,
        mimeType: safeMime,
        fileBuffer,
      });
      if (!result.ok) {
        if (result.quotaExceeded) {
          const stored = await savePupilWorkToServerStorage();
          res.status(200).json(stored);
          return;
        }
        res.status(502).json({ ok: false, error: result.error });
        return;
      }
      res.status(200).json({
        ok: true,
        storageBackend: 'drive',
        driveFileId: result.driveFileId,
        webViewLink: result.webViewLink,
        studentFolderName: folderPathLabel,
        fileName: safeFileName,
        sizeBytes: fileBuffer.byteLength,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/Service Accounts do not have storage quota|storageQuotaExceeded|shared drive/i.test(msg)) {
        try {
          const stored = await savePupilWorkToServerStorage();
          res.status(200).json(stored);
          return;
        } catch {
          // Fall through to error response
        }
      }
      res.status(502).json({
        ok: false,
        error: msg || 'Failed to upload student work to Google Drive.',
      });
    }
  });

  // =========================================================================
  // 1. AI INTERACTIVE LESSON PRESENTATION GENERATOR (6-slide KS2 Teaching Aid)
  // =========================================================================
  app.post('/api/ai/lesson-slides', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    if (!requireAuthenticatedAppSession(req, res, { disallowDemoPupil: true })) return;
    const input = parseBody(LessonSlidesRequestSchema, req, res);
    if (!input) return;
    const {
      yearGroup,
      unitTitle,
      lessonTitle,
      learningObjective,
      bigIdea,
      softwareTool,
      steps,
      wordWall,
      forceRefresh,
    } = input;

    const slideCacheKey = `${yearGroup}::${unitTitle}::${lessonTitle}`;
    if (!forceRefresh) {
      const cached = sharedSlidesCache.get(slideCacheKey);
      if (cached) {
        res.json(cached);
        return;
      }
    }

    try {
      const { ai } = getAiClients();
      const prompt = [
        `Create a vivid 6-slide interactive Key Stage 2 Computing classroom presentation for ${yearGroup} pupils (ages 7–11) in an international primary school.`,
        `Unit: ${unitTitle}`,
        `Lesson: ${lessonTitle}`,
        `Learning Objective: ${learningObjective}`,
        softwareTool ? `Software / Tool: ${softwareTool}` : '',
        bigIdea ? `Core Concept: ${bigIdea}` : '',
        steps.length > 0 ? `Key Steps: ${steps.join(' | ')}` : '',
        wordWall.length > 0 ? `Key Vocabulary: ${wordWall.join(' ; ')}` : '',
        '',
        'Write in warm, clear, conventional international English with universally relatable, culturally neutral everyday examples (do not reference specific nationalities, countries, or currencies, and never label pupils as beginners).',
        'Structure the 6 slides in this exact pedagogical flow:',
        'Slide 1 (theme: "hero"): Exciting hook & Big Question to spark curiosity.',
        'Slide 2 (theme: "concept"): The Core Concept explained with a relatable everyday analogy.',
        'Slide 3 (theme: "steps"): Clear visual step-by-step recipe pupils can follow.',
        'Slide 4 (theme: "example"): Concrete Worked Example showing how it looks in action.',
        'Slide 5 (theme: "detective"): Common Mistake Detective — spot a classic slip and how to fix it.',
        'Slide 6 (theme: "check"): Interactive Mini-Challenge slide with a 3-option check-in question + celebration explanation.',
        'Keep every slide scannable (max 3–4 crisp bullets, under 18 words each) and include a friendly 1–2 sentence speakerScript for read-aloud narration.',
      ]
        .filter(Boolean)
        .join('\n');

      const jsonText = await generateStructuredJson(ai, {
        contents: prompt,
        systemInstruction:
          'You are an experienced British Primary Computing Specialist designing crisp, inclusive, age-appropriate Key Stage 2 presentation decks aligned with the UK DfE National Curriculum for Computing, Ofsted Computing Research Review, and BSO inspection standards. Always use strict British English spelling (colour, organise, practise, programme, pupil, synchronise) and simple, clear sentences accessible to EAL learners.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            deckSubtitle: { type: Type.STRING },
            slides: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slideNumber: { type: Type.INTEGER },
                  theme: {
                    type: Type.STRING,
                    description: 'One of: hero, concept, steps, example, detective, check',
                  },
                  kicker: { type: Type.STRING },
                  headline: { type: Type.STRING },
                  leadText: { type: Type.STRING },
                  bullets: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  spotlightLabel: { type: Type.STRING },
                  spotlightText: { type: Type.STRING },
                  speakerScript: { type: Type.STRING },
                  checkQuestion: {
                    type: Type.OBJECT,
                    properties: {
                      prompt: { type: Type.STRING },
                      options: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                    },
                  },
                },
                required: [
                  'slideNumber',
                  'theme',
                  'kicker',
                  'headline',
                  'leadText',
                  'bullets',
                  'spotlightLabel',
                  'spotlightText',
                  'speakerScript',
                ],
              },
            },
          },
          required: ['deckSubtitle', 'slides'],
        },
      });

      const parsed = JSON.parse(jsonText);
      sharedSlidesCache.set(slideCacheKey, parsed);
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // =========================================================================
  // 2. AI MAGICAL WORD QUEST GENERATOR (Riddles, Memory Spells & Boss Round)
  // =========================================================================
  app.post('/api/ai/word-quest', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    if (!requireAuthenticatedAppSession(req, res, { disallowDemoPupil: true })) return;
    const input = parseBody(WordQuestRequestSchema, req, res);
    if (!input) return;
    const { yearGroup, unitTitle, wordWall: terms, forceRefresh: forceNewQuest } = input;
    type WordItem = { term: string; definition: string };

    const questCacheKey = `${yearGroup}::${unitTitle}::${terms.map((t) => t.term).join('|')}`;
    if (!forceNewQuest) {
      const cached = sharedQuestCache.get(questCacheKey);
      if (cached) {
        res.json(cached);
        return;
      }
    }

    try {
      const { ai } = getAiClients();
      const termList = terms.map((t: WordItem) => `- ${t.term}: ${t.definition}`).join('\n');

      const jsonText = await generateStructuredJson(ai, {
        contents: [
          `Create a magical, imaginative KS2 Computing Vocabulary Quest for ${yearGroup} pupils studying "${unitTitle}".`,
          'Use these exact vocabulary terms:',
          termList,
          '',
          'Write in playful, crystal-clear, culturally neutral English suitable for an international primary classroom.',
          'Generate:',
          '1. A whimsical questTitle and 1-sentence storyIntro inviting pupils to unlock the Computing Spellbook.',
          '2. 4 riddles (one per chosen term from the list above): each riddle gives a clear 2-line clue WITHOUT naming the term, provides 4 multiple-choice options (taken ONLY from the provided terms, with exact spelling), the correctIndex, a short 1-line memorySpell (memory hook), and a brief realWorldExample.',
          '3. 1 bossSpell challenge combining two terms from the list in a short classroom scenario with 3 choices, correctIndex, and explanation. All answer options must be similar in length (±3 words). Never make the correct option noticeably longer or include working/explanations inside the option text — put full explanations strictly in the explanation field, and vary correctIndex unpredictably.',
        ].join('\n'),
        systemInstruction:
          'You are a creative British primary Computing teacher crafting genuine, age-appropriate vocabulary riddles aligned with the UK DfE KS2 Computing National Curriculum for ages 7–11. Always use strict British English spelling and clear, easy English suitable for non-native English speakers.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questTitle: { type: Type.STRING },
            storyIntro: { type: Type.STRING },
            riddles: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  targetTerm: { type: Type.STRING },
                  riddleClue: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  memorySpell: { type: Type.STRING },
                  realWorldExample: { type: Type.STRING },
                },
                required: [
                  'targetTerm',
                  'riddleClue',
                  'options',
                  'correctIndex',
                  'memorySpell',
                  'realWorldExample',
                ],
              },
            },
            bossSpell: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                scenario: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
              },
              required: ['title', 'scenario', 'options', 'correctIndex', 'explanation'],
            },
          },
          required: ['questTitle', 'storyIntro', 'riddles', 'bossSpell'],
        },
      });

      const parsed = JSON.parse(jsonText);
      sharedQuestCache.set(questCacheKey, parsed);
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // =========================================================================
  // 3. AI KS2 COMPUTING STUDY COACH (Explain / Analogy / Practice / Mnemonic / Ask)
  // =========================================================================
  app.post('/api/ai/study-coach', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    if (!requireAuthenticatedAppSession(req, res, { disallowDemoPupil: true })) return;
    const input = parseBody(StudyCoachRequestSchema, req, res);
    if (!input) return;
    const {
      mode,
      yearGroup,
      unitTitle,
      lessonTitle,
      learningObjective,
      bigIdea,
      question: studentQuestion,
    } = input;

    const yearToneGuidance: Record<string, string> = {
      'Year 3':
        'Calibrate for Year 3 (ages 7–8): use short, clear sentences, playful hands-on analogies (building blocks, recipes, classroom games), and finish with one gentle guiding question.',
      'Year 4':
        'Calibrate for Year 4 (ages 8–9): use step-by-step clues, relatable everyday comparisons, and a curious "What do you predict will happen if…?" prompt.',
      'Year 5':
        'Calibrate for Year 5 (ages 9–10): guide with algorithmic and design hints, PRIMM-style prediction prompts, and ask the pupil to explain the "why" behind a step.',
      'Year 6':
        'Calibrate for Year 6 (ages 10–11): use precise KS2 Computing terminology, encourage debugging trade-offs and safety checks, and end with a self-verification question.',
    };
    const yearCalibration = yearToneGuidance[yearGroup] || yearToneGuidance['Year 4'];

    const modeInstructions: Record<string, string> = {
      explain:
        'Explain this lesson’s core idea clearly and concisely in 3 structured, age-appropriate steps, ending with 1 Socratic reflection question so the pupil checks their own understanding.',
      analogy:
        'Create a vivid, universally relatable everyday analogy (such as sports, cooking, building blocks, nature, or a school library) that makes this computing concept click instantly, and ask 1 connecting question.',
      practice:
        'Give a short encouraging warm-up hint AND create 1 brand-new interactive multiple-choice practice question (3 options) to test understanding of this lesson. All answer options must be similar in length (±3 words). Never make the correct option noticeably longer or include working/explanations inside the option text — put full explanations strictly in the explanation field, and vary correctIndex unpredictably.',
      mnemonic:
        'Invent a super catchy, memorable rhyme, acronym, or memory trick so the pupil never forgets the key concept in this lesson.',
      ask: `Coach the pupil using the Socratic method for their question about this KS2 Computing lesson: "${studentQuestion}". Give a helpful hint, a relatable analogy, and 1–2 guiding questions so the pupil works out the answer themselves. If they ask for a quiz answer or test solution, NEVER give away the direct answer—scaffold their thinking with clues instead.`,
    };

    const coachCacheable = mode === 'explain' || mode === 'analogy' || mode === 'mnemonic';
    const coachCacheKey = `${yearGroup}::${lessonTitle}::${mode}`;
    if (coachCacheable) {
      const cached = sharedCoachCache.get(coachCacheKey);
      if (cached) {
        res.json(cached);
        return;
      }
    }

    try {
      const { ai } = getAiClients();
      const jsonText = await generateStructuredJson(ai, {
        contents: [
          `Year Group: ${yearGroup} (Key Stage 2, ages 7–11)`,
          `Calibration: ${yearCalibration}`,
          `Unit: ${unitTitle}`,
          `Lesson: ${lessonTitle}`,
          `Learning Objective: ${learningObjective}`,
          bigIdea ? `Lesson Summary: ${bigIdea}` : '',
          `Task: ${modeInstructions[mode]}`,
          'Use warm, encouraging, culturally neutral English. Keep paragraphs short and child-safe. Never give away quiz answers directly; always scaffold with hints, analogies, and guiding questions.',
        ]
          .filter(Boolean)
          .join('\n'),
        systemInstruction:
          'You are Owlbert, a warm, Socratic Key Stage 2 Computing Study Coach at Newton International School West Bay following the UK DfE National Curriculum for Computing and BSO British educational standards. Tailor your tone and vocabulary to the pupil’s Year Group (Year 3, 4, 5, or 6) using strict British English spelling (colour, organise, practise, programme) and simple, clear English for EAL learners. Guide pupils with hints, KS2 analogies, and thought-provoking questions—NEVER give away direct quiz or assessment answers. Keep every reply strictly educational, accurate, safe for ages 7–11, concise, and encouraging.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            explanation: { type: Type.STRING },
            bulletPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            goldenTakeaway: { type: Type.STRING },
            practiceQuestion: {
              type: Type.OBJECT,
              properties: {
                prompt: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
              },
            },
          },
          required: ['headline', 'explanation', 'bulletPoints', 'goldenTakeaway'],
        },
      });

      const parsed = JSON.parse(jsonText);
      if (coachCacheable) {
        sharedCoachCache.set(coachCacheKey, parsed);
      }
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // =========================================================================
  // 4. GEMINI STUDIO VOICE NARRATION (gemini-3.8-flash-lite-tts, WAV output)
  // =========================================================================
  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, true)) return;
    if (!requireAuthenticatedAppSession(req, res, { disallowDemoPupil: true })) return;
    const input = parseBody(TtsRequestSchema, req, res);
    if (!input) return;
    const { text, voice: voiceName, style } = input;

    const ttsCacheKey = `${voiceName}::${style}::${text}`;
    const cachedTts = sharedTtsCache.get(ttsCacheKey);
    if (cachedTts) {
      res.json(cachedTts);
      return;
    }

    try {
      const { ttsAi } = getAiClients();
      let response;
      try {
        response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });
      } catch (firstErr) {
        if (!isTransientGeminiError(firstErr)) throw firstErr;
        await delay(500);
        response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });
      }

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: 'Voice model returned empty audio. Please try again.' });
        return;
      }

      const payload = {
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      };
      sharedTtsCache.set(ttsCacheKey, payload);
      res.json(payload);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // =========================================================================
  // 5. CONTEXT-AWARE LESSON SMART REPLY FOR TEACHER INBOX
  // =========================================================================
  app.post('/api/ai/smart-reply', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({
        error: 'Teacher session required for AI Smart Reply.',
      });
      return;
    }
    const input = parseBody(SmartReplyRequestSchema, req, res);
    if (!input) return;
    const {
      studentName,
      yearGroup,
      unitTitle,
      lessonTitle,
      ragSnapshot,
      pupilMessage,
      fallbackDraft,
    } = input;

    if (!getApiKey()) {
      res.json({
        reply:
          fallbackDraft ||
          'Thank you for your message! Let us review the Step-by-Step Guide together in class.',
        source: 'rule-engine',
      });
      return;
    }

    try {
      const { ai } = getAiClients();
      const rawJson = await generateStructuredJson(ai, {
        contents: `Pupil: KS2 Learner (name redacted for privacy)
Year Group: ${yearGroup}
Active Unit: ${unitTitle}
Active Lesson: ${lessonTitle}
Current RAG Status: ${ragSnapshot || 'unrated'}
Pupil Message: "${pupilMessage}"
Baseline Lesson Tip: "${fallbackDraft}"

Write a warm, concise (2-3 sentences max) Socratic teacher reply tailored to this exact ${yearGroup} Computing lesson. Encourage the pupil, address their question directly using age-appropriate vocabulary, NEVER give away direct quiz answers, and remind them Mr. Mohammed Omar is happy to check in during class.`,
        systemInstruction:
          'You are Mr. Mohammed Omar, KS2 Computing Specialist at Newton International School West Bay in Doha, Qatar. Output valid JSON with a single string field "reply". Keep replies warm, safe, positive, British English, and under 380 characters.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
          },
          required: ['reply'],
        },
      });
      const parsed = JSON.parse(rawJson) as { reply?: string };
      const reply = cleanString(parsed.reply, 400) || fallbackDraft;
      res.json({ reply, source: 'gemini' });
    } catch {
      res.json({
        reply:
          fallbackDraft ||
          `Great question, ${studentName}! Have a quick look at the Step-by-Step Guide for ${lessonTitle}, and we will test it together in the lab.`,
        source: 'rule-engine',
      });
    }
  });

  // JSON 404 for unknown API routes mounted BEFORE Vite/SPA middleware so dev and prod match
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'API endpoint not found.' });
  });

  // =========================================================================
  // STATIC / VITE MIDDLEWARE MOUNTING (bind port immediately for fast cold start)
  // =========================================================================
  type ViteMiddlewareHandle = {
    close: () => Promise<void>;
    middlewares: express.RequestHandler;
  };
  let viteInstance: ViteMiddlewareHandle | null = null;
  let viteReadyPromise: Promise<ViteMiddlewareHandle> | null = null;

  if (attachVite) {
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    viteReadyPromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            allowedHosts: true,
            hmr: hmrEnabled,
            ws: hmrEnabled ? undefined : false,
            watch: hmrEnabled ? undefined : null,
          },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteInstance = vite;
        return vite;
      });

    app.use((req, res, next) => {
      if (viteInstance) {
        viteInstance.middlewares(req, res, next);
        return;
      }
      if (!viteReadyPromise) {
        next();
        return;
      }
      viteReadyPromise
        .then((vite) => {
          if (vite) vite.middlewares(req, res, next);
          else next();
        })
        .catch((err) => next(err));
    });
  } else if (IS_PROD && fs.existsSync(DIST_INDEX_PATH)) {
    app.use(
      '/assets',
      express.static(path.join(DIST_DIR, 'assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(
      express.static(DIST_DIR, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(DIST_INDEX_PATH);
    });
  }

  // Global Express JSON error handler (catches malformed JSON, 413s, and unhandled async rejections)
  app.use(globalApiErrorHandler);

  return {
    app,
    getViteInstance: () => viteInstance,
    viteReadyPromise,
  };
}

async function startServer() {
  const { app, getViteInstance, viteReadyPromise } = await createServerApp();

  const server = http.createServer(app);
  let listenAttempts = 0;
  const maxListenAttempts = 10;

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && listenAttempts < maxListenAttempts) {
      listenAttempts += 1;
      console.warn(
        `Port ${PORT} still in use; retrying bind (${listenAttempts}/${maxListenAttempts})...`
      );
      setTimeout(() => {
        server.listen(PORT, LISTEN_HOST);
      }, 250);
      return;
    }
    console.error(`Server failed to bind port ${PORT}:`, err);
    process.exit(1);
  });

  server.listen(PORT, LISTEN_HOST, () => {
    console.log(
      `MyComputing server (${IS_PROD ? 'production' : 'development'}) running on http://localhost:${PORT}`
    );
  });

  if (viteReadyPromise) {
    viteReadyPromise.catch((err) => {
      console.error('Vite middleware failed to initialize:', err);
      process.exit(1);
    });
  }

  let shuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; shutting down cleanly...`);
    const forceExitMs = IS_PROD ? 5_000 : 500;
    setTimeout(() => process.exit(0), forceExitMs).unref();
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    server.close(() => {
      const vite = getViteInstance();
      if (!vite) {
        process.exit(0);
        return;
      }
      void vite
        .close()
        .catch(() => {})
        .finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

const isMainModule =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
