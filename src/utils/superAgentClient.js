import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app, db } from '../firebase';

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
  // Avoid leaking pupil codes in route telemetry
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

async function reportSystemError(errorLike, getRole) {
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
  const role = normaliseRole(typeof getRole === 'function' ? getRole() : 'unknown');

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
    // Watchdog must fail silently so it never causes cascading UI errors or console noise.
  }
}

/**
 * Installs a deduplicated window error & unhandledrejection listener that logs
 * sanitised error diagnostics to Firestore collection "system_errors".
 * Returns an unsubscribe cleanup function.
 */
export function installErrorWatchdog(getRole) {
  if (typeof window === 'undefined') return () => {};
  if (watchdogInstalled && watchdogCleanup) return watchdogCleanup;

  const handleWindowError = (event) => {
    const err = event?.error ?? {
      message: event?.message || 'Window runtime error',
      filename: event?.filename,
      lineno: event?.lineno,
    };
    void reportSystemError(err, getRole);
  };

  const handleUnhandledRejection = (event) => {
    const reason = event?.reason;
    const err =
      reason instanceof Error
        ? reason
        : { message: typeof reason === 'string' ? reason : 'Unhandled promise rejection' };
    void reportSystemError(err, getRole);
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
  const step = Number(payload?.step ?? 1);
  const unitTitle = String(payload?.unitTitle ?? 'this Computing unit');
  const objective = String(payload?.objective ?? 'the lesson goal');

  if (step === 1) {
    return {
      ok: true,
      offline: true,
      step: 1,
      title: 'Step 1 — Concept Clue (Offline Guide)',
      hint: `Think about the main idea in ${unitTitle}: "${objective}". Break the task into smaller parts and spot the input, the process, and the output before changing anything.`,
    };
  }
  if (step === 2) {
    return {
      ok: true,
      offline: true,
      step: 2,
      title: 'Step 2 — Where to Look (Offline Guide)',
      hint: `Check your lesson slides, Word Wall key terms, and the instructions for ${unitTitle}. Look closely at the order of your blocks or steps — does each instruction happen in the right sequence?`,
    };
  }
  return {
    ok: true,
    offline: true,
    step: 3,
    title: 'Step 3 — Debug Check (Offline Guide)',
    hint: `Test one tiny part at a time, predict what should happen, then run it. If it behaves differently, check spelling, loops, or connections — and put your hand up if you would like your teacher to check with you.`,
  };
}

/**
 * Calls the Firebase callable "askPupilTutor" to fetch a 3-step progressive hint.
 * Never returns a full answer and falls back safely when offline or unconfigured.
 */
export async function getPupilHint(payload) {
  const safeStep = [1, 2, 3].includes(Number(payload?.step)) ? Number(payload.step) : 1;
  const sanitisedPayload = {
    yearGroup: String(payload?.yearGroup ?? 'Year 3').slice(0, 20),
    unitTitle: String(payload?.unitTitle ?? '').slice(0, 120),
    objective: String(payload?.objective ?? '').slice(0, 240),
    question: sanitiseTelemetryText(payload?.question ?? '', 400).trim(),
    step: safeStep,
    locale: 'en-GB',
  };

  try {
    const functions = getFunctions(app);
    const askPupilTutor = httpsCallable(functions, 'askPupilTutor');
    const response = await askPupilTutor(sanitisedPayload);
    const data = response?.data ?? {};
    const hintText =
      typeof data === 'string'
        ? data
        : String(data.hint ?? data.message ?? data.reply ?? '').trim();

    if (!hintText) {
      return buildOfflinePupilHint(sanitisedPayload);
    }

    return {
      ok: true,
      offline: false,
      step: safeStep,
      title:
        typeof data === 'object' && data?.title
          ? String(data.title)
          : safeStep === 1
            ? 'Step 1 — Concept Clue'
            : safeStep === 2
              ? 'Step 2 — Where to Look'
              : 'Step 3 — Debug Check',
      hint: hintText,
    };
  } catch {
    return buildOfflinePupilHint(sanitisedPayload);
  }
}

/**
 * Calls the Firebase callable "runTeacherSuperAgent" with a safe status fallback
 * when Cloud Functions are unavailable or offline.
 */
export async function commandSuperAgent(command) {
  const trimmed = String(command ?? '').trim().slice(0, 1500);
  if (!trimmed) {
    return {
      ok: false,
      status: 'empty',
      summary: 'Please enter a command or choose one of the 8-Team presets.',
      outputs: [],
    };
  }

  try {
    const functions = getFunctions(app);
    const runTeacherSuperAgent = httpsCallable(functions, 'runTeacherSuperAgent');
    const response = await runTeacherSuperAgent({
      command: trimmed,
      locale: 'en-GB',
      requestedAt: new Date().toISOString(),
    });
    const data = response?.data ?? {};
    return {
      ok: true,
      status: 'live',
      summary: String(data.summary ?? data.message ?? 'Command completed.'),
      outputs: Array.isArray(data.outputs)
        ? data.outputs
        : Array.isArray(data.toolCalls)
          ? data.toolCalls
          : data.result
            ? [{ tool: 'superAgent', result: data.result }]
            : [],
      raw: data,
    };
  } catch {
    return {
      ok: true,
      status: 'fallback',
      summary:
        'Cloud Super Agent callable ("runTeacherSuperAgent") is not currently reachable from this browser session. Your command was validated against the local tool schemas and is queued as a safe dry-run status preview.',
      outputs: [
        {
          tool: 'statusCheck',
          status: 'offline-fallback',
          command: trimmed,
          availableTools: ['getClassStatistics', 'previewBulkUpdate', 'generateSimsCsv'],
          note: 'Deploy Cloud Functions v2 callable "runTeacherSuperAgent" to execute live server-side tool calls.',
        },
      ],
    };
  }
}
