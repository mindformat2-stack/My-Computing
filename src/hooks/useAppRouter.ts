import { useCallback, useEffect, useRef, useState } from 'react';
import { signOutTeacherGoogle } from '../firebase';
import { apiClient } from '../services/apiClient';
import { dataService } from '../services/dataService';
import type { StaffAccount, Student, TeacherRole } from '../types/afl';
import { sanitiseLoginCode } from '../utils/aflHelpers';
import {
  checkDeviceLockForCode,
  closeActivePupilSessionOnTab,
  getOrCreateDeviceId,
  recordDeviceLock,
  setStoredPupilSessionToken,
} from '../utils/pupilSessionGuard';
import { getEffectiveDeviceLockMinutes } from '../utils/schoolTimetableEngine';

export type AppRoute =
  | { kind: 'login' }
  | {
      kind: 'pupil';
      studentCode: string;
      returnToTeacher?: boolean;
      returnTeacherRole?: TeacherRole;
      returnStaffAccount?: StaffAccount;
    }
  | { kind: 'parent'; studentCode: string }
  | { kind: 'teacher'; role: TeacherRole; staffAccount?: StaffAccount };

const SESSION_STORAGE_KEY = 'mycomputing_session_v1';
const LOCAL_SESSION_FALLBACK_KEY = 'mycomputing_pupil_session_fallback_v1';
const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

interface SavedSessionPayload {
  view: AppRoute;
  pupilSnapshot?: Student | null;
  lastActiveAt: number;
}

function isValidSavedRoute(view: unknown): view is AppRoute {
  if (!view || typeof view !== 'object') return false;
  const candidate = view as Partial<AppRoute>;
  if (candidate.kind === 'pupil' || candidate.kind === 'parent') {
    return typeof candidate.studentCode === 'string' && candidate.studentCode.trim().length > 0;
  }
  if (candidate.kind === 'teacher') {
    return typeof candidate.role === 'string' && candidate.role.trim().length > 0;
  }
  return false;
}

function readSavedSession(): SavedSessionPayload | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSessionPayload>;
    if (!isValidSavedRoute(parsed?.view)) return null;
    const lastActiveAt = typeof parsed.lastActiveAt === 'number' ? parsed.lastActiveAt : 0;
    if (lastActiveAt <= 0 || Date.now() - lastActiveAt > SESSION_MAX_AGE_MS) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return {
      view: parsed.view,
      pupilSnapshot: parsed.pupilSnapshot ?? null,
      lastActiveAt,
    };
  } catch {
    return null;
  }
}

function clearSavedSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    window.localStorage.removeItem(LOCAL_SESSION_FALLBACK_KEY);
  } catch {
    // Ignore storage errors
  }
}

function saveActiveSession(view: AppRoute, pupilSnapshot?: Student | null): void {
  try {
    // Never mirror sessions into localStorage; tab-scoped sessionStorage survives refreshes
    // and dark/light theme changes, and automatically clears when the tab or browser closes.
    window.localStorage.removeItem(LOCAL_SESSION_FALLBACK_KEY);
    if (view.kind === 'login') {
      clearSavedSession();
      return;
    }
    const existing = readSavedSession();
    const resolvedPupil =
      view.kind === 'pupil' || view.kind === 'parent'
        ? pupilSnapshot ?? existing?.pupilSnapshot ?? null
        : null;
    const payload: SavedSessionPayload = {
      view,
      pupilSnapshot: resolvedPupil,
      lastActiveAt: Date.now(),
    };
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

function terminateAllActiveSessions(options?: { keepalive?: boolean }): void {
  clearSavedSession();
  closeActivePupilSessionOnTab();
  void signOutTeacherGoogle().catch(() => null);
  const deviceId = getOrCreateDeviceId();
  if (options?.keepalive) {
    apiClient.logoutAllSessionsKeepalive(deviceId);
  } else {
    void apiClient.logoutStaffSession(deviceId).catch(() => null);
  }
}

function syncUrlHash(route: AppRoute, push = false): void {
  try {
    const currentHash = window.location.hash;
    const prefix =
      route.kind === 'login'
        ? ''
        : route.kind === 'teacher'
          ? `#/teacher/${route.role}`
          : route.kind === 'parent'
            ? `#/parent/${route.studentCode}`
            : `#/pupil/${route.studentCode}`;
    if (
      prefix &&
      (currentHash === prefix || currentHash.startsWith(`${prefix}/`))
    ) {
      return;
    }
    if (currentHash !== prefix) {
      const cleanBase = `${window.location.pathname}${window.location.search}`;
      if (push) {
        window.history.pushState({ appRouteKind: route.kind }, '', `${cleanBase}${prefix}`);
      } else {
        window.history.replaceState({ appRouteKind: route.kind }, '', `${cleanBase}${prefix}`);
      }
    }
  } catch {
    // Ignore history API errors in restricted frames
  }
}

function resolveInitialRoute(): {
  route: AppRoute;
  restoredPupil: Student | null;
  lockMessage: string | null;
  pendingQrCode: string | null;
  pendingFamilyCode: string | null;
} {
  // 1. Check QR quick-login query parameter (?code=<CODE>) and scrub immediately.
  //    Defer actual sign-in to the effect so anti-sharing device locks & server verification always run.
  try {
    const params = new URLSearchParams(window.location.search);
    const rawQrCode = params.get('code');
    if (rawQrCode !== null) {
      clearSavedSession();
      closeActivePupilSessionOnTab();
      params.delete('code');
      const remainingSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', cleanUrl);

      const cleaned = sanitiseLoginCode(rawQrCode);
      if (cleaned) {
        return {
          route: { kind: 'login' },
          restoredPupil: null,
          lockMessage: null,
          pendingQrCode: cleaned,
          pendingFamilyCode: null,
        };
      }
      return {
        route: { kind: 'login' },
        restoredPupil: null,
        lockMessage:
          'That QR code did not match an active pupil account. Please ask your Computing teacher for your current card.',
        pendingQrCode: null,
        pendingFamilyCode: null,
      };
    }
  } catch {
    // Ignore URL parsing issues
  }

  // 2. Restore an active tab-scoped session across page refreshes and dark/light theme changes.
  const saved = readSavedSession();
  if (saved) {
    let restoredPupil = saved.pupilSnapshot ?? null;
    if ((saved.view.kind === 'pupil' || saved.view.kind === 'parent') && !restoredPupil) {
      restoredPupil = dataService.authenticatePupil(saved.view.studentCode) ?? null;
    }
    if (saved.view.kind === 'teacher' || restoredPupil) {
      return {
        route: saved.view,
        restoredPupil,
        lockMessage: null,
        pendingQrCode: null,
        pendingFamilyCode: null,
      };
    }
    clearSavedSession();
  }

  // 3. Check printed Family QR invite hash (#/parent/<CODE> or #/parent/FAM-<CODE>)
  try {
    const rawHash = window.location.hash || '';
    const parentMatch = /^#\/parent\/([^/?#]+)/i.exec(rawHash);
    if (parentMatch?.[1]) {
      const decoded = decodeURIComponent(parentMatch[1]);
      const cleanedFamily = sanitiseLoginCode(decoded);
      if (cleanedFamily) {
        return {
          route: { kind: 'login' },
          restoredPupil: null,
          lockMessage: null,
          pendingQrCode: null,
          pendingFamilyCode: cleanedFamily,
        };
      }
    }
  } catch {
    // Ignore malformed hash encoding
  }

  return {
    route: { kind: 'login' },
    restoredPupil: null,
    lockMessage: null,
    pendingQrCode: null,
    pendingFamilyCode: null,
  };
}

/**
 * High-level application router & session controller.
 * Preserves active sessions smoothly across page refreshes and appearance/theme changes
 * using tab-scoped sessionStorage, while closing sessions on explicit logout or tab close.
 */
export function useAppRouter() {
  const [initial] = useState(() => resolveInitialRoute());
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [authenticatedPupil, setAuthenticatedPupil] = useState<Student | null>(
    initial.restoredPupil
  );
  const [lockMessage, setLockMessage] = useState<string | null>(initial.lockMessage);
  const skipNextLoginResetRef = useRef<boolean>(
    Boolean(initial.pendingQrCode) || initial.route.kind === 'login'
  );

  // Verify any ?code= QR quick-login through local device-lock + server anti-sharing guard
  useEffect(() => {
    const qrCode = initial.pendingQrCode;
    if (!qrCode) return;
    let cancelled = false;
    void (async () => {
      const deviceId = getOrCreateDeviceId();
      await apiClient.logoutStaffSession(deviceId).catch(() => null);
      if (cancelled) return;

      const snap = dataService.getSnapshot();
      const globalControls = snap.settings.schedule.teacherControls;
      const enforceAntiSharing = globalControls?.preventCodeSharing !== false;
      const { minutes: lockMinutes, isRamadan } = getEffectiveDeviceLockMinutes(
        snap.settings.schedule.schoolBellSchedule,
        globalControls?.deviceLockMode ?? 'auto'
      );

      const localLock = checkDeviceLockForCode(qrCode, enforceAntiSharing, lockMinutes);
      if (!localLock.allowed) {
        if (!cancelled) {
          clearSavedSession();
          setLockMessage(
            localLock.message ||
              'Code sharing is disabled. This device is locked to another student for this lesson.'
          );
          setRoute({ kind: 'login' });
        }
        return;
      }

      const serverRes = await apiClient
        .verifyPupilCode({ code: qrCode, deviceId })
        .catch(() => null);
      if (cancelled) return;

      if (serverRes && !serverRes.ok && serverRes.status === 409) {
        clearSavedSession();
        setLockMessage(
          serverRes.data?.error ||
            serverRes.error ||
            'This device or student code is already in use. Ask your teacher to unlock it.'
        );
        setRoute({ kind: 'login' });
        return;
      }

      let matched = dataService.authenticatePupil(qrCode);
      if (serverRes?.ok && serverRes.data?.student) {
        matched = dataService.upsertAuthenticatedPupil(serverRes.data.student);
        if (serverRes.data.sessionToken) {
          setStoredPupilSessionToken(serverRes.data.sessionToken);
        }
      }
      if (!matched) {
        clearSavedSession();
        setLockMessage(
          'That QR code did not match an active pupil account. Please ask your Computing teacher for your current card.'
        );
        setRoute({ kind: 'login' });
        return;
      }

      if (enforceAntiSharing && lockMinutes > 0) {
        recordDeviceLock({
          code: matched.code,
          lockMinutes,
          isRamadan,
          serverLockedUntil: serverRes?.ok ? serverRes.data?.lockedUntil : undefined,
        });
      }
      const qrRoute: AppRoute = { kind: 'pupil', studentCode: matched.code };
      saveActiveSession(qrRoute, matched);
      setAuthenticatedPupil(matched);
      setLockMessage(null);
      setRoute(qrRoute);
    })();
    return () => {
      cancelled = true;
    };
  }, [initial.pendingQrCode]);

  // Never auto-authenticate #/parent/<CODE> without second-factor child-name verification
  useEffect(() => {
    const familyCode = initial.pendingFamilyCode;
    if (!familyCode) return;
    clearSavedSession();
    setLockMessage(
      `For your child’s privacy, please open the Family View tab and enter both your family code (${familyCode.toUpperCase()}) and your child’s first name.`
    );
    setRoute({ kind: 'login' });
  }, [initial.pendingFamilyCode]);

  useEffect(() => {
    saveActiveSession(route, authenticatedPupil);
    syncUrlHash(route, route.kind === 'pupil' && Boolean(route.returnToTeacher));

    // Whenever the user explicitly returns to the Login screen, ensure no prior client,
    // Firebase, or server session remains running.
    if (route.kind === 'login') {
      if (skipNextLoginResetRef.current) {
        skipNextLoginResetRef.current = false;
        return;
      }
      terminateAllActiveSessions({ keepalive: false });
      return;
    }

    // Flush unsaved local work cleanly on pagehide/beforeunload WITHOUT wiping sessionStorage
    // so page refreshes and browser dark/light mode reloads keep the signed-in account active.
    // Closing the tab/browser automatically clears tab-scoped sessionStorage.
    const handleAppClose = () => {
      dataService.flushPendingLocalSave();
      saveActiveSession(route, authenticatedPupil);
    };

    // Reconcile browser Back/Forward: returning to root/login closes the running session;
    // returning from Teacher -> Pupil Preview restores the Teacher route.
    const handleHistoryChange = () => {
      const hash = window.location.hash || '';
      if (!hash || hash === '#' || hash === '#/') {
        terminateAllActiveSessions({ keepalive: false });
        setAuthenticatedPupil(null);
        setLockMessage(null);
        setRoute({ kind: 'login' });
        return;
      }
      if (route.kind === 'pupil' && route.returnToTeacher && hash.startsWith('#/teacher/')) {
        setRoute({
          kind: 'teacher',
          role: route.returnTeacherRole ?? 'admin',
          staffAccount: route.returnStaffAccount,
        });
      }
    };

    window.addEventListener('pagehide', handleAppClose);
    window.addEventListener('beforeunload', handleAppClose);
    window.addEventListener('popstate', handleHistoryChange);
    window.addEventListener('hashchange', handleHistoryChange);

    return () => {
      window.removeEventListener('pagehide', handleAppClose);
      window.removeEventListener('beforeunload', handleAppClose);
      window.removeEventListener('popstate', handleHistoryChange);
      window.removeEventListener('hashchange', handleHistoryChange);
    };
  }, [route, authenticatedPupil]);

  const loginPupil = useCallback((student: Student) => {
    const nextRoute: AppRoute = { kind: 'pupil', studentCode: student.code };
    saveActiveSession(nextRoute, student);
    syncUrlHash(nextRoute, false);
    setAuthenticatedPupil(student);
    setLockMessage(null);
    setRoute(nextRoute);
  }, []);

  const loginParent = useCallback((student: Student) => {
    const nextRoute: AppRoute = { kind: 'parent', studentCode: student.code };
    saveActiveSession(nextRoute, student);
    syncUrlHash(nextRoute, false);
    setAuthenticatedPupil(student);
    setLockMessage(null);
    setRoute(nextRoute);
  }, []);

  const loginTeacher = useCallback((role: TeacherRole, staffAccount?: StaffAccount) => {
    const nextRoute: AppRoute = { kind: 'teacher', role, staffAccount };
    saveActiveSession(nextRoute, null);
    syncUrlHash(nextRoute, false);
    setAuthenticatedPupil(null);
    setLockMessage(null);
    setRoute(nextRoute);
  }, []);

  const previewPupilFromTeacher = useCallback(
    (student: Student, teacherRole: TeacherRole, staffAccount?: StaffAccount) => {
      const nextRoute: AppRoute = {
        kind: 'pupil',
        studentCode: student.code,
        returnToTeacher: true,
        returnTeacherRole: teacherRole,
        returnStaffAccount: staffAccount,
      };
      saveActiveSession(nextRoute, student);
      syncUrlHash(nextRoute, true);
      setAuthenticatedPupil(student);
      setLockMessage(null);
      setRoute(nextRoute);
    },
    []
  );

  const returnToTeacher = useCallback(
    (teacherRole: TeacherRole = 'admin', staffAccount?: StaffAccount) => {
      const nextRoute: AppRoute = { kind: 'teacher', role: teacherRole, staffAccount };
      saveActiveSession(nextRoute, null);
      syncUrlHash(nextRoute, false);
      setAuthenticatedPupil(null);
      setLockMessage(null);
      setRoute(nextRoute);
    },
    []
  );

  const logout = useCallback((reason?: string) => {
    terminateAllActiveSessions({ keepalive: false });
    setAuthenticatedPupil(null);
    try {
      window.sessionStorage.clear();
    } catch {
      // Non-fatal
    }
    setLockMessage(reason ?? null);
    setRoute({ kind: 'login' });
  }, []);

  return {
    route,
    authenticatedPupil,
    lockMessage,
    loginPupil,
    loginParent,
    loginTeacher,
    previewPupilFromTeacher,
    returnToTeacher,
    logout,
  };
}
