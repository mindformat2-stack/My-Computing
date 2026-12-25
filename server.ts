import 'dotenv/config';
import compression from 'compression';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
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
  if (IS_PROD) {
    const envPort = Number(process.env.PORT);
    if (Number.isFinite(envPort) && envPort > 0) return envPort;
  }
  return 3000;
}

const PORT = resolvePort();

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

const SESSION_SIGNING_SECRET =
  (process.env.SESSION_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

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
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return IS_PROD || req.secure || forwardedProto === 'https';
}

function buildStaffSessionCookie(req: Request, value: string, maxAgeSec: number): string {
  if (isHttpsRequest(req)) {
    // SameSite=None; Secure; Partitioned allows the HttpOnly session cookie inside embedded preview iframes
    return `mycomputing_staff_session=${value}; HttpOnly; SameSite=None; Secure; Partitioned; Path=/; Max-Age=${maxAgeSec}`;
  }
  return `mycomputing_staff_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}`;
}

function verifyStaffSessionCookie(
  req: Request
): { role: ServerStaffRole; uid?: string; email?: string } | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const match = cookieHeader
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('mycomputing_staff_session='));
  if (!match) return null;
  const token = match.slice('mycomputing_staff_session='.length);
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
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
    if (
      decoded.role === 'super_admin' ||
      decoded.role === 'admin' ||
      decoded.role === 'teacher' ||
      decoded.role === 'cover' ||
      decoded.role === 'slt'
    ) {
      return { role: decoded.role, uid: decoded.uid, email: decoded.email };
    }
    return null;
  } catch {
    return null;
  }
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

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(compression());
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), geolocation=(), microphone=(), usb=(), payment=()'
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
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; ')
      );
    }
    next();
  });

  const standardJsonParser = express.json({ limit: '250kb' });
  const staffRosterJsonParser = express.json({ limit: '2mb' });
  const driveUploadJsonParser = express.json({ limit: '12mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/drive/upload-school' || req.path === '/api/pupil/upload-work') {
      driveUploadJsonParser(req, res, next);
      return;
    }
    if (req.path === '/api/staff/roster') {
      staffRosterJsonParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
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

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    res.setHeader('Set-Cookie', buildStaffSessionCookie(req, '', 0));
    res.status(200).json({ ok: true });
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
    staffDirectory: Array<{
      id: string;
      email: string;
      displayName: string;
      role: ServerStaffRole;
      active: boolean;
      quickPinHash?: string;
    }>;
  } = {
    staffDirectory: [],
  };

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

  function verifyRolePin(enteredPin: string, role: 'admin' | 'cover' | 'slt'): boolean {
    if (role === 'admin' && runtimePins.adminHash) {
      return verifyStoredPinHash(enteredPin, runtimePins.adminHash);
    }
    if (role === 'cover' && runtimePins.coverHash) {
      return verifyStoredPinHash(enteredPin, runtimePins.coverHash);
    }
    if (role === 'slt' && runtimePins.sltHash) {
      return verifyStoredPinHash(enteredPin, runtimePins.sltHash);
    }
    const fallbackPins: Record<'admin' | 'cover' | 'slt', string> = {
      admin: (process.env.TEACHER_PIN || '2361').trim(),
      cover: (process.env.COVER_PIN || '2468').trim(),
      slt: (process.env.SLT_PIN || '7890').trim(),
    };
    return timingSafePinEqual(enteredPin.trim(), fallbackPins[role]);
  }

  let privateStateHydratePromise: Promise<void> | null = null;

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
      staffDirectory?: Array<{
        id?: string;
        email?: string;
        displayName?: string;
        role?: string;
        active?: boolean;
        quickPin?: string;
      }>;
    };
    const isPin = (v: unknown): v is string => typeof v === 'string' && /^[0-9]{4,8}$/.test(v.trim());
    if (isPin(body.adminPin)) runtimePins.adminHash = hashPinForStorage(body.adminPin);
    if (isPin(body.coverPin)) runtimePins.coverHash = hashPinForStorage(body.coverPin);
    if (isPin(body.sltPin)) runtimePins.sltHash = hashPinForStorage(body.sltPin);
    if (Array.isArray(body.staffDirectory)) {
      const prevByEmail = new Map(runtimePins.staffDirectory.map((s) => [s.email, s]));
      runtimePins.staffDirectory = body.staffDirectory
        .slice(0, 120)
        .filter((s) => s && typeof s.email === 'string' && s.email.trim().length > 0)
        .map((s) => {
          const email = cleanString(s.email, 120).toLowerCase();
          const prev = prevByEmail.get(email);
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
            ...(isPin(s.quickPin)
              ? { quickPinHash: hashPinForStorage(s.quickPin) }
              : prev?.quickPinHash
                ? { quickPinHash: prev.quickPinHash }
                : {}),
          };
        });
    }
    void persistAuthStateBestEffort();
    res.status(200).json({ ok: true });
  });

  app.post('/api/staff/session-policy', async (req: Request, res: Response) => {
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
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
    const { pin: enteredPin, role } = parsed;

    if (verifyRolePin(enteredPin, role)) {
      pinFailureBuckets.delete(ip);
      const grantedRole: ServerStaffRole = role === 'admin' ? 'super_admin' : role;
      const token = signStaffToken(grantedRole);
      res.setHeader('Set-Cookie', buildStaffSessionCookie(req, token, 28800));
      res.status(200).json({ ok: true, role: grantedRole });
      return;
    }

    // Also allow active synced Staff Quick PINs so colleagues receive a real server session cookie
    const matchedStaff = runtimePins.staffDirectory.find(
      (s) => s.active && s.quickPinHash && verifyStoredPinHash(enteredPin, s.quickPinHash)
    );
    if (matchedStaff) {
      pinFailureBuckets.delete(ip);
      const token = signStaffToken(matchedStaff.role, {
        uid: matchedStaff.id,
        email: matchedStaff.email,
      });
      res.setHeader('Set-Cookie', buildStaffSessionCookie(req, token, 28800));
      res.status(200).json({
        ok: true,
        role: matchedStaff.role,
        staffId: matchedStaff.id,
        email: matchedStaff.email,
      });
      return;
    }

    const nextFails = record.fails + 1;
    if (nextFails >= 5) {
      pinFailureBuckets.set(ip, { fails: 0, lockedUntil: now + 60_000 });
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
        res.status(403).json({ ok: false, error: 'Please verify your Google account email before signing in.' });
        return;
      }

      const cleanedEmail = user.email.trim().toLowerCase();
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

      // Resolve role strictly server-side from verified directory (never trust role from request body)
      const normalisedRole: ServerStaffRole =
        cleanedEmail === 'mind.format2@gmail.com'
          ? 'super_admin'
          : matchedDirectoryEntry
            ? matchedDirectoryEntry.role
            : 'teacher';

      const token = signStaffToken(normalisedRole, { uid: user.localId, email: user.email });
      res.setHeader('Set-Cookie', buildStaffSessionCookie(req, token, 28800));
      res.status(200).json({ ok: true, role: normalisedRole, uid: user.localId, email: user.email });
    } catch {
      res.status(502).json({ ok: false, error: 'Unable to verify Firebase session right now.' });
    }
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

  app.get('/api/staff/roster', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required to load the school roster.' });
      return;
    }
    const students = await getMergedServerRosterAsync();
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

  interface ServerPupilDeviceSession {
    deviceId: string;
    code: string;
    sessionToken: string;
    lockedUntil: number;
    lastSeenAt: number;
  }
  const pupilDeviceSessions = new Map<string, ServerPupilDeviceSession>();
  const pupilBlockedAttempts: Array<{ at: string; reason: string; codeHash: string }> = [];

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

  function isValidTeacherOrCoverPin(pin: string): boolean {
    const trimmed = pin.trim();
    if (!/^[0-9]{4,8}$/.test(trimmed)) return false;
    if (verifyRolePin(trimmed, 'admin') || verifyRolePin(trimmed, 'cover') || verifyRolePin(trimmed, 'slt')) {
      return true;
    }
    return runtimePins.staffDirectory.some(
      (s) => s.active && s.quickPinHash && verifyStoredPinHash(trimmed, s.quickPinHash)
    );
  }

  async function persistAuthStateBestEffort(): Promise<void> {
    try {
      const token = await getGcpFirestoreToken();
      if (!token) return;
      const statePayload = {
        adminHash: runtimePins.adminHash,
        coverHash: runtimePins.coverHash,
        sltHash: runtimePins.sltHash,
        staffDirectory: runtimePins.staffDirectory,
        sessionPolicy: runtimeSessionPolicy,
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

  async function ensureServerPrivateHydrated(): Promise<void> {
    if (privateStateHydratePromise) return privateStateHydratePromise;
    privateStateHydratePromise = (async () => {
      const token = await getGcpFirestoreToken();
      if (!token) return;
      const headers = {
        Authorization: `Bearer ${token}`,
        'x-goog-user-project': FIRESTORE_PROJECT_ID,
      };
      // 1. Hydrate PIN hashes, staff directory & anti-sharing policy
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
              staffDirectory?: typeof runtimePins.staffDirectory;
              sessionPolicy?: { enforceAntiSharing?: boolean; deviceLockMode?: DeviceLockMode };
            };
            if (!runtimePins.adminHash && typeof parsed.adminHash === 'string') {
              runtimePins.adminHash = parsed.adminHash;
            }
            if (!runtimePins.coverHash && typeof parsed.coverHash === 'string') {
              runtimePins.coverHash = parsed.coverHash;
            }
            if (!runtimePins.sltHash && typeof parsed.sltHash === 'string') {
              runtimePins.sltHash = parsed.sltHash;
            }
            if (runtimePins.staffDirectory.length === 0 && Array.isArray(parsed.staffDirectory)) {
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
          const now = Date.now();
          const sessionsRaw = docJson.fields?.sessionsJson?.stringValue;
          if (sessionsRaw) {
            const list = JSON.parse(sessionsRaw) as ServerPupilDeviceSession[];
            if (Array.isArray(list)) {
              for (const s of list) {
                if (
                  s &&
                  typeof s.deviceId === 'string' &&
                  typeof s.code === 'string' &&
                  typeof s.sessionToken === 'string' &&
                  typeof s.lockedUntil === 'number' &&
                  s.lockedUntil > now &&
                  !pupilDeviceSessions.has(s.deviceId)
                ) {
                  pupilDeviceSessions.set(s.deviceId, s);
                }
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
    })();
    return privateStateHydratePromise;
  }

  // Kick off background hydration on server boot
  void ensureServerPrivateHydrated();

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
    const matched = roster.find((s) => s.active && s.code === clean);
    if (!matched) {
      res.status(404).json({ ok: false, error: 'Student code not found.' });
      return;
    }

    const deviceId =
      typeof body.deviceId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(body.deviceId.trim())
        ? body.deviceId.trim()
        : '';
    // Strictly enforce server-side anti-sharing policy (never trust client-supplied override flags)
    const enforce = runtimeSessionPolicy.enforceAntiSharing;
    const lockMinutes = resolveServerLockMinutes(runtimeSessionPolicy.deviceLockMode);
    const now = Date.now();

    if (enforce && deviceId && lockMinutes > 0) {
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
      res.status(200).json({ ok: true, student: matched, sessionToken, lockedUntil });
      return;
    }

    res.status(200).json({ ok: true, student: matched });
  });

  app.post('/api/pupil/session/heartbeat', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    await ensureServerPrivateHydrated();
    const body = (req.body ?? {}) as { code?: unknown; deviceId?: unknown; sessionToken?: unknown };
    const cleanCode = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
    const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';
    if (!runtimeSessionPolicy.enforceAntiSharing) {
      res.status(200).json({ ok: true, valid: true });
      return;
    }
    if (!cleanCode || !deviceId) {
      res.status(200).json({ ok: true, valid: true });
      return;
    }
    const existing = pupilDeviceSessions.get(deviceId);
    if (!existing) {
      res.status(200).json({ ok: true, valid: false });
      return;
    }
    if (existing.code !== cleanCode || (sessionToken && existing.sessionToken !== sessionToken)) {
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
  }): Promise<{ ok: true; driveFileId: string; webViewLink: string } | { ok: false; status: number; error: string }> {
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
      return {
        ok: false,
        status: uploadResp.status,
        error: `Google Drive rejected the upload (${uploadResp.status}). Verify the folder is shared as Editor with the Cloud Run service account. ${errText.slice(0, 160)}`,
      };
    }
    const uploaded = (await uploadResp.json()) as { id: string; webViewLink?: string };
    return {
      ok: true,
      driveFileId: uploaded.id,
      webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    };
  }

  app.post('/api/drive/upload-school', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    const staff = verifyStaffSessionCookie(req);
    if (!staff) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required to save to School Google Drive.' });
      return;
    }
    const { folderId, subfolder, fileName, mimeType, content, encoding } = (req.body ?? {}) as {
      folderId?: string;
      subfolder?: string;
      fileName?: string;
      mimeType?: string;
      content?: string;
      encoding?: 'utf8' | 'base64';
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
    if (!fileName || typeof content !== 'string' || content.length > 11_000_000) {
      res.status(400).json({ ok: false, error: 'Invalid file payload or file exceeds 8 MB limit.' });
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
      const targetParentId = await ensureSchoolDriveSubfolder(accessToken, safeFolderId, subfolder);
      const fileBuffer =
        encoding === 'base64' ? Buffer.from(content, 'base64') : Buffer.from(content, 'utf8');
      const result = await uploadBufferToSchoolDrive({
        accessToken,
        parentFolderId: targetParentId,
        fileName,
        mimeType: mimeType || 'text/html; charset=utf-8',
        fileBuffer,
      });
      if (!result.ok) {
        res.status(502).json({ ok: false, error: result.error });
        return;
      }
      res.status(200).json({
        ok: true,
        driveFileId: result.driveFileId,
        webViewLink: result.webViewLink,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to upload to Central School Drive.',
      });
    }
  });

  app.post('/api/pupil/upload-work', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
    const { studentCode, className, lessonId, fileName, mimeType, contentBase64 } = (req.body ?? {}) as {
      studentCode?: string;
      className?: string;
      lessonId?: string;
      fileName?: string;
      mimeType?: string;
      contentBase64?: string;
    };

    const safeCode = (studentCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,24}$/.test(safeCode)) {
      res.status(400).json({ ok: false, error: 'Invalid student code.' });
      return;
    }
    const roster = await getMergedServerRosterAsync();
    const matchedStudent = roster.find((s) => s.active && s.code === safeCode);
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
          'This file type is not allowed. Please upload Scratch (.sb3), micro:bit (.hex), PDF, PNG, JPG, DOCX, PPTX, TXT, or CSV.',
      });
      return;
    }

    const accessToken = await getGcpAccessToken();
    if (!accessToken) {
      res.status(503).json({
        ok: false,
        localFallback: true,
        error:
          'Google Drive upload is only active on the live school server. Your note and file name can still be submitted now.',
      });
      return;
    }

    try {
      const safeFolderId = (
        process.env.SCHOOL_DRIVE_FOLDER_ID ||
        DEFAULT_SCHOOL_DRIVE_FOLDER_ID
      ).trim();
      const safeClass =
        (matchedStudent.className || className || 'Class').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'Class';
      const safeLesson = (lessonId || 'lesson').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'lesson';
      const driveName = sanitizeDriveFileName(`${safeClass}_${safeLesson}_${safeCode}_${safeFileName}`);
      const fileBuffer = Buffer.from(contentBase64, 'base64');
      const targetParentId = await ensureSchoolDriveSubfolder(
        accessToken,
        safeFolderId,
        STUDENT_WORK_SUBFOLDER
      );
      const result = await uploadBufferToSchoolDrive({
        accessToken,
        parentFolderId: targetParentId,
        fileName: driveName,
        mimeType: mimeType || 'application/octet-stream',
        fileBuffer,
      });
      if (!result.ok) {
        res.status(502).json({ ok: false, error: result.error });
        return;
      }
      res.status(200).json({
        ok: true,
        driveFileId: result.driveFileId,
        webViewLink: result.webViewLink,
        fileName: safeFileName,
        sizeBytes: fileBuffer.byteLength,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to upload student work to Google Drive.',
      });
    }
  });

  // =========================================================================
  // 1. AI INTERACTIVE LESSON PRESENTATION GENERATOR (6-slide KS2 Teaching Aid)
  // =========================================================================
  app.post('/api/ai/lesson-slides', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res)) return;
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
        contents: `Pupil First Name: ${studentName}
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

  // =========================================================================
  // STATIC / VITE MIDDLEWARE MOUNTING (bind port immediately for fast cold start)
  // =========================================================================
  type ViteMiddlewareHandle = {
    close: () => Promise<void>;
    middlewares: express.RequestHandler;
  };
  let viteInstance: ViteMiddlewareHandle | null = null;
  let viteReadyPromise: Promise<ViteMiddlewareHandle> | null = null;

  if (!IS_PROD) {
    viteReadyPromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            allowedHosts: true,
            hmr: process.env.DISABLE_HMR !== 'true',
            watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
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
  } else {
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
    app.get('*', (_req, res) => {
      if (fs.existsSync(DIST_INDEX_PATH)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(DIST_INDEX_PATH);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `MyComputing server (${IS_PROD ? 'production' : 'development'}) running on http://0.0.0.0:${PORT}`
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
    const forceExitMs = IS_PROD ? 5_000 : 1_500;
    setTimeout(() => process.exit(0), forceExitMs).unref();
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    const closeVite = viteInstance ? viteInstance.close().catch(() => {}) : Promise.resolve();
    server.close(() => {
      void closeVite.finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
