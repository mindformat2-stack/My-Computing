import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

const REPORTED_ERROR_KEYS = new Set();
const MAX_REPORTED_ERRORS_PER_SESSION = 20;
let watchdogInstalled = false;
let watchdogCleanup = null;

/**
 * Strips potential pupil codes, long numeric admission IDs, and email addresses
 * so client error telemetry never logs pupil PII.
 */
function sanitiseTelemetryText(value, maxLength) {
  const raw = String(value ?? '');
  return raw
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .replace(/\b[A-Z]{2,4}-\d{3,6}\b/g, '[redacted-code]')
    .replace(/\b\d{6,}\b/g, '[redacted-id]')
    .slice(0, maxLength);
}

function normaliseRole(rawRole) {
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

function buildRoutePath() {
  if (typeof window === 'undefined') return '/';
  const rawHash = window.location.hash ? window.location.hash.split('?')[0] : '';
  const rawPath = window.location.pathname || '/';
  const combined = rawHash || rawPath;
  return sanitiseTelemetryText(
    combined.replace(/\/(pupil|parent)\/[^/]+/gi, '/$1/[redacted]'),
    200
  );
}

function getViewportLabel() {
  if (typeof window === 'undefined') return '0x0';
  return `${window.innerWidth}x${window.innerHeight}`.slice(0, 40);
}

async function reportSystemError(errorLike, getCurrentContext) {
  if (typeof window === 'undefined') return;
  if (REPORTED_ERROR_KEYS.size >= MAX_REPORTED_ERRORS_PER_SESSION) return;

  const message = sanitiseTelemetryText(
    errorLike?.message ?? errorLike ?? 'Unexpected runtime error',
    500
  ).trim();
  if (!message) return;

  const route = buildRoutePath();
  const dedupeKey = `${message}::${route}`;
  if (REPORTED_ERROR_KEYS.has(dedupeKey)) return;
  REPORTED_ERROR_KEYS.add(dedupeKey);

  const stack = sanitiseTelemetryText(
    errorLike?.stack ?? (errorLike?.filename ? `${errorLike.filename}:${errorLike.lineno ?? 0}` : ''),
    2000
  );
  const rawCtx = typeof getCurrentContext === 'function' ? getCurrentContext() : 'unknown';
  const rawRole = typeof rawCtx === 'string' ? rawCtx : rawCtx?.role;
  const role = normaliseRole(rawRole);

  try {
    await addDoc(collection(db, 'system_errors'), {
      message,
      stack,
      route,
      viewport: getViewportLabel(),
      role,
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Fail silently to avoid error loops
  }
}

/**
 * Installs a deduplicated, PII-sanitised runtime error watchdog conforming
 * to firestore.rules (/system_errors). Returns an unsubscribe cleanup function.
 */
export function installErrorWatchdog(getCurrentContext) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  if (watchdogInstalled && typeof watchdogCleanup === 'function') {
    return watchdogCleanup;
  }

  const handleWindowError = (event) => {
    void reportSystemError(event?.error ?? event, getCurrentContext);
  };
  const handleUnhandledRejection = (event) => {
    void reportSystemError(event?.reason, getCurrentContext);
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

function buildOfflinePupilHint(payload) {
  const step = Number(payload?.hintStep ?? 1);
  const unitTitle = String(payload?.unitTitle ?? 'this Computing unit');
  const objective = String(payload?.lessonObjective ?? 'the lesson goal');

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
export async function getPupilHint(payload) {
  const rawStep = Number(payload?.hintStep ?? payload?.step ?? 1);
  const safeStep = [1, 2, 3].includes(rawStep) ? rawStep : 1;
  const sanitisedPayload = {
    yearGroup: String(payload?.yearGroup ?? 'Year 4').slice(0, 20),
    unitTitle: String(payload?.unitTitle ?? '').slice(0, 120),
    lessonObjective: String(payload?.lessonObjective ?? payload?.objective ?? '').slice(0, 240),
    pupilQuestion: sanitiseTelemetryText(payload?.pupilQuestion ?? payload?.question ?? '', 400).trim(),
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
    const data = await resp.json().catch(() => ({}));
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
export async function commandSuperAgent(command) {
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
    const data = await resp.json().catch(() => ({}));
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
      ? data.executedTools
      : Array.isArray(data?.outputs)
        ? data.outputs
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
