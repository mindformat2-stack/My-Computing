import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { apiClient } from '../services/apiClient';

const REPORTED_ERROR_KEYS = new Set<string>();
const MAX_REPORTED_ERRORS_PER_SESSION = 20;
let watchdogInstalled = false;
let watchdogCleanup: (() => void) | null = null;

export type WatchdogContextInput =
  | string
  | { role?: string | null }
  | null
  | undefined;

export type WatchdogContextGetter = () => WatchdogContextInput;

export interface PupilHintPayload {
  yearGroup?: string;
  unitTitle?: string;
  lessonObjective?: string;
  objective?: string;
  pupilQuestion?: string;
  question?: string;
  hintStep?: number;
  step?: number;
}

export interface PupilHintResult {
  ok: boolean;
  offline: boolean;
  step: 1 | 2 | 3;
  title: string;
  hint: string;
}

export interface ExecutedToolOutput {
  tool?: string;
  result?: unknown;
  [key: string]: unknown;
}

export interface SuperAgentCommandResult {
  ok: boolean;
  status: 'live' | 'empty' | 'error';
  reply: string;
  summary: string;
  executedTools: ExecutedToolOutput[];
  outputs: ExecutedToolOutput[];
}

interface ErrorLike {
  message?: unknown;
  stack?: unknown;
  filename?: unknown;
  lineno?: unknown;
}

/**
 * Strips potential pupil codes, family codes, long numeric admission IDs, and
 * email addresses so client error telemetry never logs pupil or staff PII.
 */
export function sanitiseTelemetryText(value: unknown, maxLength: number): string {
  const raw = String(value ?? '');
  return raw
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .replace(/\bFAM-[A-Z0-9_-]{3,24}\b/gi, '[redacted-code]')
    .replace(/\b[A-Z][A-Z0-9]{1,3}-\d{2,6}\b/g, '[redacted-code]')
    .replace(/\b[A-Z]\d{3,5}\b/g, '[redacted-code]')
    .replace(/\b\d{6,}\b/g, '[redacted-id]')
    .slice(0, maxLength);
}

function normaliseRole(rawRole: unknown): string {
  const candidate = String(rawRole ?? 'unknown').toLowerCase();
  if (candidate === 'super_admin') return 'admin';
  const allowed = new Set([
    'admin',
    'teacher',
    'slt',
    'cover',
    'pupil',
    'parent',
    'guest',
    'unknown',
  ]);
  return allowed.has(candidate) ? candidate : 'unknown';
}

function buildRoutePath(): string {
  if (typeof window === 'undefined') return '/';
  const rawHash = window.location.hash ? window.location.hash.split('?')[0] : '';
  const rawPath = window.location.pathname || '/';
  const combined = rawHash || rawPath;
  return sanitiseTelemetryText(
    combined.replace(/\/(pupil|parent)\/[^/]+/gi, '/$1/[redacted]'),
    200
  );
}

function getViewportLabel(): string {
  if (typeof window === 'undefined') return '0x0';
  return `${window.innerWidth}x${window.innerHeight}`.slice(0, 40);
}

async function reportSystemError(
  errorLike: unknown,
  getCurrentContext?: WatchdogContextGetter,
  options?: {
    source?: 'watchdog' | 'error-boundary' | 'manual';
    componentStack?: string;
  }
): Promise<void> {
  if (typeof window === 'undefined') return;
  if (REPORTED_ERROR_KEYS.size >= MAX_REPORTED_ERRORS_PER_SESSION) return;

  const errObj = (typeof errorLike === 'object' && errorLike !== null
    ? errorLike
    : null) as ErrorLike | null;

  const message = sanitiseTelemetryText(
    errObj?.message ?? errorLike ?? 'Unexpected runtime error',
    500
  ).trim();
  if (!message) return;

  const route = buildRoutePath();
  const dedupeKey = `${message}::${route}`;
  if (REPORTED_ERROR_KEYS.has(dedupeKey)) return;
  REPORTED_ERROR_KEYS.add(dedupeKey);

  const rawStackParts = [
    errObj?.stack
      ? String(errObj.stack)
      : errObj?.filename
        ? `${String(errObj.filename)}:${String(errObj.lineno ?? 0)}`
        : '',
    options?.componentStack ? `ComponentStack: ${options.componentStack}` : '',
  ].filter(Boolean);

  const stack = sanitiseTelemetryText(rawStackParts.join('\n'), 2000);
  const rawCtx = typeof getCurrentContext === 'function' ? getCurrentContext() : 'unknown';
  const rawRole = typeof rawCtx === 'string' ? rawCtx : rawCtx?.role;
  const role = normaliseRole(rawRole);
  const viewport = getViewportLabel();
  const source = options?.source ?? 'watchdog';

  // Relay to the server telemetry endpoint so pupil, parent, guest, and staff
  // runtime errors are captured safely without exposing direct Firestore writes.
  void apiClient
    .reportClientErrorTelemetry({
      message,
      stack,
      route,
      viewport,
      role,
      source,
    })
    .catch(() => {
      // Fail silently to avoid error loops
    });

  // Only write directly from the browser when a verified Firebase Auth staff
  // session is active so pupil/parent browsers never trigger Firestore permission errors.
  if (auth.currentUser?.emailVerified) {
    try {
      await addDoc(collection(db, 'system_errors'), {
        message,
        stack,
        route,
        viewport,
        role,
        status: 'open',
        createdAt: serverTimestamp(),
      });
    } catch {
      // Fail silently to avoid error loops
    }
  }
}

/**
 * Reports a caught client error (for example from React ErrorBoundary) through
 * the same PII-sanitised, deduplicated pipeline as the global watchdog.
 */
export function reportClientError(
  errorLike: unknown,
  options?: {
    role?: string | null;
    source?: 'watchdog' | 'error-boundary' | 'manual';
    componentStack?: string;
  }
): void {
  const ctxGetter: WatchdogContextGetter | undefined = options?.role
    ? () => options.role
    : undefined;
  void reportSystemError(errorLike, ctxGetter, {
    source: options?.source ?? 'manual',
    componentStack: options?.componentStack,
  });
}

/**
 * Installs a deduplicated, PII-sanitised runtime error watchdog conforming
 * to firestore.rules (/system_errors). Returns an unsubscribe cleanup function.
 */
export function installErrorWatchdog(getCurrentContext?: WatchdogContextGetter): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  if (watchdogInstalled && typeof watchdogCleanup === 'function') {
    return watchdogCleanup;
  }

  const handleWindowError = (event: ErrorEvent) => {
    void reportSystemError(event?.error ?? event, getCurrentContext, { source: 'watchdog' });
  };
  const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    void reportSystemError(event?.reason, getCurrentContext, { source: 'watchdog' });
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);
  watchdogInstalled = true;

  watchdogCleanup = () => {
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    watchdogInstalled = false;
    watchdogCleanup = null;
  };

  return watchdogCleanup;
}

function buildOfflinePupilHint(payload: {
  hintStep: 1 | 2 | 3;
  unitTitle: string;
  lessonObjective: string;
}): PupilHintResult {
  const step = payload.hintStep;
  const unitTitle = payload.unitTitle || 'this Computing unit';
  const objective = payload.lessonObjective || 'the lesson goal';

  if (step === 1) {
    return {
      ok: true,
      offline: true,
      step: 1,
      title: 'Step 1: Concept Clue (Offline Guide)',
      hint: `Think about the main idea in ${unitTitle}: "${objective}". Break the task into smaller parts and spot the input, the process, and the output before changing anything.`,
    };
  }
  if (step === 2) {
    return {
      ok: true,
      offline: true,
      step: 2,
      title: 'Step 2: Where to Look (Offline Guide)',
      hint: `Check your lesson slides, Word Wall key terms, and the instructions for ${unitTitle}. Look closely at the order of your blocks or menu options — does each instruction happen in the right sequence?`,
    };
  }
  return {
    ok: true,
    offline: true,
    step: 3,
    title: 'Step 3: Debug Check (Offline Guide)',
    hint: `Test one tiny part at a time, predict what should happen, then run it. If it behaves differently, check spelling, loops, or connections — and put your hand up if you would like your teacher to check with you.`,
  };
}

/**
 * Calls Express route POST /api/super-agent/pupil-hint for a 3-step progressive hint.
 * Accepts both { step, objective, question } and { hintStep, lessonObjective, pupilQuestion }.
 * Falls back safely to a British English offline guide without revealing full answers.
 */
export async function getPupilHint(payload: PupilHintPayload): Promise<PupilHintResult> {
  const rawStep = Number(payload?.hintStep ?? payload?.step ?? 1);
  const safeStep: 1 | 2 | 3 = rawStep === 2 ? 2 : rawStep === 3 ? 3 : 1;
  const sanitisedPayload = {
    yearGroup: String(payload?.yearGroup ?? 'Year 4').slice(0, 20),
    unitTitle: String(payload?.unitTitle ?? '').slice(0, 120),
    lessonObjective: String(payload?.lessonObjective ?? payload?.objective ?? '').slice(0, 240),
    pupilQuestion: sanitiseTelemetryText(
      payload?.pupilQuestion ?? payload?.question ?? '',
      400
    ).trim(),
    hintStep: safeStep,
  };

  if (!sanitisedPayload.pupilQuestion) {
    return buildOfflinePupilHint(sanitisedPayload);
  }

  try {
    const resp = await fetch('/api/super-agent/pupil-hint', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sanitisedPayload),
    });
    if (!resp.ok) {
      return buildOfflinePupilHint(sanitisedPayload);
    }
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    const hintText = String(data?.hint ?? data?.message ?? data?.reply ?? '').trim();
    if (!hintText) {
      return buildOfflinePupilHint(sanitisedPayload);
    }
    return {
      ok: true,
      offline: false,
      step: safeStep,
      title:
        safeStep === 1
          ? 'Step 1: Concept Clue'
          : safeStep === 2
            ? 'Step 2: Where to Look'
            : 'Step 3: Debug Check',
      hint: hintText,
    };
  } catch {
    return buildOfflinePupilHint(sanitisedPayload);
  }
}

/**
 * Calls Express route POST /api/super-agent/command (protected by teacher session auth).
 */
export async function commandSuperAgent(command: string): Promise<SuperAgentCommandResult> {
  const trimmed = String(command ?? '').trim().slice(0, 1500);
  if (!trimmed) {
    const msg = 'Please enter a command or choose one of the 8-Team presets.';
    return {
      ok: false,
      status: 'empty',
      reply: msg,
      summary: msg,
      executedTools: [],
      outputs: [],
    };
  }

  try {
    const resp = await fetch('/api/super-agent/command', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: trimmed }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok) {
      const errMessage = String(
        data?.error ?? `Super Agent request failed (HTTP ${resp.status}).`
      );
      return {
        ok: false,
        status: 'error',
        reply: errMessage,
        summary: errMessage,
        executedTools: [],
        outputs: [],
      };
    }
    const reply = String(data?.reply ?? data?.summary ?? 'Command completed.');
    const executedTools = Array.isArray(data?.executedTools)
      ? (data.executedTools as ExecutedToolOutput[])
      : Array.isArray(data?.outputs)
        ? (data.outputs as ExecutedToolOutput[])
        : [];
    return {
      ok: true,
      status: 'live',
      reply,
      summary: reply,
      executedTools,
      outputs: executedTools,
    };
  } catch (err) {
    const errMessage =
      err instanceof Error && err.message
        ? `Unable to reach the Super Agent endpoint: ${err.message}`
        : 'Unable to reach the Super Agent endpoint. Please check your connection.';
    return {
      ok: false,
      status: 'error',
      reply: errMessage,
      summary: errMessage,
      executedTools: [],
      outputs: [],
    };
  }
}
