/**
 * Client-side Anti-Code-Sharing & Single-Device Session Guard.
 * Prevents pupils from opening 2+ student codes on the same device or browser tabs
 * within the timetable-aware lock window (45 min Normal / 30 min Ramadan).
 * Always allows the SAME student code to re-enter seamlessly on their own device,
 * and allows Teachers to unlock a shared lab PC immediately with a PIN.
 */

const DEVICE_ID_KEY = 'mc_device_id_v1';
const DEVICE_LOCK_KEY = 'mc_device_lock_v1';
const SESSION_TOKEN_KEY = 'mc_pupil_session_token_v1';
const BROADCAST_CHANNEL_NAME = 'mycomputing_pupil_session';

export interface DeviceLockRecord {
  code: string;
  lockedUntil: number; // epoch ms
  lockMinutes: number;
  isRamadan: boolean;
  activeTabId: string | null;
  lastActiveAt: number; // epoch ms
}

export interface DeviceLockCheckResult {
  allowed: boolean;
  blockedReason?: 'device_locked' | 'other_tab_active';
  remainingMinutes?: number;
  isRamadan?: boolean;
  message?: string;
}

const TAB_ID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

function safeReadStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

function safeRemoveStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function getOrCreateDeviceId(): string {
  const existing = safeReadStorage(DEVICE_ID_KEY);
  if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
    return existing;
  }
  const fresh =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `dev_${crypto.randomUUID().replace(/-/g, '')}`
      : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  safeWriteStorage(DEVICE_ID_KEY, fresh);
  return fresh;
}

export function getStoredDeviceLock(): DeviceLockRecord | null {
  const raw = safeReadStorage(DEVICE_LOCK_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DeviceLockRecord>;
    if (!parsed || typeof parsed.code !== 'string' || typeof parsed.lockedUntil !== 'number') {
      return null;
    }
    return {
      code: parsed.code.trim().toUpperCase(),
      lockedUntil: parsed.lockedUntil,
      lockMinutes: typeof parsed.lockMinutes === 'number' ? parsed.lockMinutes : 45,
      isRamadan: Boolean(parsed.isRamadan),
      activeTabId: typeof parsed.activeTabId === 'string' ? parsed.activeTabId : null,
      lastActiveAt: typeof parsed.lastActiveAt === 'number' ? parsed.lastActiveAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function getStoredPupilSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const token = window.sessionStorage.getItem(SESSION_TOKEN_KEY);
    if (token) return token;
  } catch {
    // Ignore storage errors
  }
  safeRemoveStorage(SESSION_TOKEN_KEY);
  return null;
}

export function setStoredPupilSessionToken(token: string | null): void {
  if (typeof window !== 'undefined') {
    try {
      if (!token) window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
      else window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }
  // Never persist live pupil session tokens in localStorage across app close
  safeRemoveStorage(SESSION_TOKEN_KEY);
}

export function closeActivePupilSessionOnTab(code?: string): void {
  setStoredPupilSessionToken(null);
  const existing = getStoredDeviceLock();
  if (!existing) return;
  if (code && existing.code !== code.trim().toUpperCase()) return;
  const next: DeviceLockRecord = {
    ...existing,
    activeTabId: existing.activeTabId === TAB_ID ? null : existing.activeTabId,
    lastActiveAt: 0,
  };
  safeWriteStorage(DEVICE_LOCK_KEY, JSON.stringify(next));
}

function broadcastSessionEvent(payload: Record<string, unknown>): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    ch.postMessage({ ...payload, tabId: TAB_ID, ts: Date.now() });
    ch.close();
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }
}

/**
 * Pure check usable in unit tests (accepts optional lock override & current timestamp).
 */
export function evaluateDeviceLock(params: {
  candidateCode: string;
  lock: DeviceLockRecord | null;
  enforceAntiSharing: boolean;
  lockMinutes: number;
  now?: number;
  currentTabId?: string;
}): DeviceLockCheckResult {
  const { candidateCode, lock, enforceAntiSharing, lockMinutes, now = Date.now(), currentTabId = TAB_ID } = params;
  if (!enforceAntiSharing || lockMinutes <= 0) {
    return { allowed: true };
  }
  const cleanCandidate = candidateCode.trim().toUpperCase();
  if (!lock) return { allowed: true };

  // Always let the exact same student code sign back in on their own device
  if (lock.code === cleanCandidate) {
    return { allowed: true };
  }

  // Block if another tab is actively running a different student code
  const otherTabRecentlyActive =
    Boolean(lock.activeTabId) &&
    lock.activeTabId !== currentTabId &&
    now - lock.lastActiveAt < 90_000;

  if (otherTabRecentlyActive) {
    const remainingMinutes = Math.max(1, Math.ceil((lock.lockedUntil - now) / 60_000));
    return {
      allowed: false,
      blockedReason: 'other_tab_active',
      remainingMinutes,
      isRamadan: lock.isRamadan,
      message:
        'Another student session is already open on this device. Code sharing is disabled — ask your teacher if you need to switch students.',
    };
  }

  // Block if cooldown lock window for the previous student code has not expired yet
  if (lock.lockedUntil > now) {
    const remainingMinutes = Math.max(1, Math.ceil((lock.lockedUntil - now) / 60_000));
    const modeLabel = lock.isRamadan ? 'Ramadan Timetable (30 min)' : `Lesson Lock (${lock.lockMinutes} min)`;
    return {
      allowed: false,
      blockedReason: 'device_locked',
      remainingMinutes,
      isRamadan: lock.isRamadan,
      message: `This device is reserved for one student during the ${modeLabel} window. Wait ${remainingMinutes} min or ask your teacher to unlock it.`,
    };
  }

  return { allowed: true };
}

export function checkDeviceLockForCode(
  candidateCode: string,
  enforceAntiSharing: boolean,
  lockMinutes: number
): DeviceLockCheckResult {
  return evaluateDeviceLock({
    candidateCode,
    lock: getStoredDeviceLock(),
    enforceAntiSharing,
    lockMinutes,
  });
}

export function recordDeviceLock(params: {
  code: string;
  lockMinutes: number;
  isRamadan: boolean;
  serverLockedUntil?: number;
}): DeviceLockRecord {
  const now = Date.now();
  const lockedUntil =
    typeof params.serverLockedUntil === 'number' && params.serverLockedUntil > now
      ? params.serverLockedUntil
      : now + Math.max(0, params.lockMinutes) * 60_000;
  const record: DeviceLockRecord = {
    code: params.code.trim().toUpperCase(),
    lockedUntil,
    lockMinutes: params.lockMinutes,
    isRamadan: params.isRamadan,
    activeTabId: TAB_ID,
    lastActiveAt: now,
  };
  safeWriteStorage(DEVICE_LOCK_KEY, JSON.stringify(record));
  broadcastSessionEvent({ type: 'session_started', code: record.code, lockedUntil });
  return record;
}

export function refreshActiveTabHeartbeat(code: string): void {
  const existing = getStoredDeviceLock();
  if (!existing || existing.code !== code.trim().toUpperCase()) return;
  const next: DeviceLockRecord = {
    ...existing,
    activeTabId: TAB_ID,
    lastActiveAt: Date.now(),
  };
  safeWriteStorage(DEVICE_LOCK_KEY, JSON.stringify(next));
}

export function releaseActiveTab(code: string): void {
  const existing = getStoredDeviceLock();
  if (!existing || existing.code !== code.trim().toUpperCase()) return;
  const next: DeviceLockRecord = {
    ...existing,
    activeTabId: existing.activeTabId === TAB_ID ? null : existing.activeTabId,
    lastActiveAt: Date.now(),
  };
  safeWriteStorage(DEVICE_LOCK_KEY, JSON.stringify(next));
}

/** Called only after verified Teacher/Admin PIN or authenticated staff action. */
export function clearDeviceLockByTeacher(): void {
  safeRemoveStorage(DEVICE_LOCK_KEY);
  safeRemoveStorage(SESSION_TOKEN_KEY);
  broadcastSessionEvent({ type: 'teacher_unlock' });
}

export function subscribeToMultiTabSessionGuard(
  activeCode: string,
  onConflict: () => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const clean = activeCode.trim().toUpperCase();

  const onStorage = (e: StorageEvent) => {
    if (e.key !== DEVICE_LOCK_KEY) return;
    if (!e.newValue) return;
    try {
      const next = JSON.parse(e.newValue) as DeviceLockRecord;
      if (next.code && next.code !== clean && next.activeTabId && next.activeTabId !== TAB_ID) {
        onConflict();
      }
    } catch {
      // Ignore malformed JSON
    }
  };

  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      ch.onmessage = (evt: MessageEvent<{ type?: string; code?: string; tabId?: string }>) => {
        if (evt.data?.type === 'session_started' && evt.data.code && evt.data.code !== clean && evt.data.tabId !== TAB_ID) {
          onConflict();
        }
      };
    } catch {
      ch = null;
    }
  }

  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
    ch?.close();
  };
}
