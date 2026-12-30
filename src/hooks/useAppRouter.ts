import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { dataService } from '../services/dataService';
import type { StaffAccount, Student, TeacherRole } from '../types/afl';
import { sanitiseLoginCode } from '../utils/aflHelpers';
import {
  checkDeviceLockForCode,
  getOrCreateDeviceId,
  recordDeviceLock,
  setStoredPupilSessionToken,
} from '../utils/pupilSessionGuard';
import { resolveStudentFromFamilyCode } from '../utils/schoolIntelligenceEngine';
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
const DEFAULT_SESSION_WINDOW_MS = 10 * 60 * 1000;

interface PersistedSession {
  view: AppRoute;
  lastActiveAt: number;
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

function saveActiveSession(view: AppRoute): void {
  try {
    if (view.kind === 'login') {
      clearSavedSession();
      return;
    }
    const payload: PersistedSession = { view, lastActiveAt: Date.now() };
    const serialised = JSON.stringify(payload);
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, serialised);
    // Mirror short-lived (10-min TTL) pupil/parent sessions to localStorage so mobile browsers
    // (e.g. Samsung Internet / Android WebView) that recreate the tab on OS Dark Mode switch
    // never log the student out unexpectedly. Cleared immediately on Exit or 10-min expiry.
    if (view.kind === 'pupil' || view.kind === 'parent') {
      window.localStorage.setItem(LOCAL_SESSION_FALLBACK_KEY, serialised);
    } else {
      window.localStorage.removeItem(LOCAL_SESSION_FALLBACK_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function readPersistedSessionRaw(): string | null {
  try {
    const fromSession = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (fromSession) return fromSession;
  } catch {
    // Ignore storage errors
  }
  try {
    return window.localStorage.getItem(LOCAL_SESSION_FALLBACK_KEY);
  } catch {
    return null;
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

function normaliseTeacherRole(raw?: string): TeacherRole {
  if (
    raw === 'super_admin' ||
    raw === 'admin' ||
    raw === 'teacher' ||
    raw === 'cover' ||
    raw === 'slt'
  ) {
    return raw;
  }
  return 'admin';
}

function resolveInitialRoute(): {
  route: AppRoute;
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
      params.delete('code');
      const remainingSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', cleanUrl);

      const cleaned = sanitiseLoginCode(rawQrCode);
      if (cleaned) {
        return {
          route: { kind: 'login' },
          lockMessage: null,
          pendingQrCode: cleaned,
          pendingFamilyCode: null,
        };
      }
      clearSavedSession();
      return {
        route: { kind: 'login' },
        lockMessage:
          'That QR code did not match an active pupil account. Please ask your Computing teacher for your current card.',
        pendingQrCode: null,
        pendingFamilyCode: null,
      };
    }
  } catch {
    // Ignore URL parsing issues
  }

  // 1b. Check printed Family QR invite hash (#/parent/<CODE> or #/parent/FAM-<CODE>)
  try {
    const rawHash = window.location.hash || '';
    const parentMatch = /^#\/parent\/([^/?#]+)/i.exec(rawHash);
    if (parentMatch?.[1]) {
      const decoded = decodeURIComponent(parentMatch[1]);
      const cleanedFamily = sanitiseLoginCode(decoded);
      if (cleanedFamily) {
        return {
          route: { kind: 'login' },
          lockMessage: null,
          pendingQrCode: null,
          pendingFamilyCode: cleanedFamily,
        };
      }
    }
  } catch {
    // Ignore malformed hash encoding
  }

  // 2. Restore short-lived session on reload or mobile theme-switch tab recreate if within inactivity window
  try {
    const raw = readPersistedSessionRaw();
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedSession>;
      const snapshot = dataService.getSnapshot();
      const teacherWindowMs = (snapshot.settings.schedule.teacherAutoLockMinutes ?? 10) * 60 * 1000;
      const windowMs =
        parsed.view?.kind === 'teacher' ? teacherWindowMs : DEFAULT_SESSION_WINDOW_MS;
      const elapsed =
        typeof parsed.lastActiveAt === 'number' ? Date.now() - parsed.lastActiveAt : Infinity;

      if (elapsed >= 0 && elapsed < windowMs && parsed.view) {
        const saved = parsed.view;
        if (saved.kind === 'teacher') {
          if (saved.staffAccount) {
            const staffList = snapshot.settings.schedule.staffAccounts ?? [];
            const liveAccount = staffList.find(
              (s) =>
                s.id === saved.staffAccount?.id ||
                s.email.toLowerCase() === saved.staffAccount?.email.toLowerCase()
            );
            if (liveAccount && liveAccount.active === false) {
              clearSavedSession();
              return {
                route: { kind: 'login' },
                lockMessage: 'This staff account has been deactivated. Contact the Computing Admin.',
                pendingQrCode: null,
                pendingFamilyCode: null,
              };
            }
          }
          const role = normaliseTeacherRole(saved.role);
          const restored: AppRoute = {
            kind: 'teacher',
            role,
            staffAccount: saved.staffAccount,
          };
          saveActiveSession(restored);
          return {
            route: restored,
            lockMessage: null,
            pendingQrCode: null,
            pendingFamilyCode: null,
          };
        }
        if (saved.kind === 'pupil' && typeof saved.studentCode === 'string') {
          const activePupil = snapshot.students.find(
            (s) => s.code === saved.studentCode && s.active
          );
          if (activePupil) {
            const restored: AppRoute = {
              kind: 'pupil',
              studentCode: activePupil.code,
              returnToTeacher: Boolean(saved.returnToTeacher),
              returnTeacherRole: saved.returnTeacherRole ?? 'admin',
              returnStaffAccount: saved.returnStaffAccount,
            };
            saveActiveSession(restored);
            return {
              route: restored,
              lockMessage: null,
              pendingQrCode: null,
              pendingFamilyCode: null,
            };
          }
        }
        if (saved.kind === 'parent' && typeof saved.studentCode === 'string') {
          const activePupil = snapshot.students.find(
            (s) => s.code === saved.studentCode && s.active
          );
          if (activePupil) {
            const restored: AppRoute = { kind: 'parent', studentCode: activePupil.code };
            saveActiveSession(restored);
            return {
              route: restored,
              lockMessage: null,
              pendingQrCode: null,
              pendingFamilyCode: null,
            };
          }
        }
      }
      clearSavedSession();
    }
  } catch {
    clearSavedSession();
  }

  return {
    route: { kind: 'login' },
    lockMessage: null,
    pendingQrCode: null,
    pendingFamilyCode: null,
  };
}

/**
 * High-level application router & session controller.
 * Manages QR quick-login, F5 session restoration, URL hash reflection, and view transitions.
 */
export function useAppRouter() {
  const [initial] = useState(() => resolveInitialRoute());
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [authenticatedPupil, setAuthenticatedPupil] = useState<Student | null>(null);
  const [lockMessage, setLockMessage] = useState<string | null>(initial.lockMessage);

  // Verify any ?code= QR quick-login through local device-lock + server anti-sharing guard
  useEffect(() => {
    const qrCode = initial.pendingQrCode;
    if (!qrCode) return;
    let cancelled = false;
    void (async () => {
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

      const deviceId = getOrCreateDeviceId();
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
      saveActiveSession(qrRoute);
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
    saveActiveSession(route);
    syncUrlHash(route, route.kind === 'pupil' && Boolean(route.returnToTeacher));
    if (route.kind === 'login') return;

    let lastWrite = Date.now();
    const touchSession = () => {
      const now = Date.now();
      if (now - lastWrite >= 5000) {
        lastWrite = now;
        saveActiveSession(route);
      }
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, touchSession, { passive: true }));

    // Reconcile browser Back/Forward when returning from Teacher → Pupil Preview
    const handleHistoryChange = () => {
      const hash = window.location.hash || '';
      if (route.kind === 'pupil' && route.returnToTeacher && hash.startsWith('#/teacher/')) {
        setRoute({
          kind: 'teacher',
          role: route.returnTeacherRole ?? 'admin',
          staffAccount: route.returnStaffAccount,
        });
      }
    };
    window.addEventListener('popstate', handleHistoryChange);
    window.addEventListener('hashchange', handleHistoryChange);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, touchSession));
      window.removeEventListener('popstate', handleHistoryChange);
      window.removeEventListener('hashchange', handleHistoryChange);
    };
  }, [route]);

  const loginPupil = useCallback((student: Student) => {
    const nextRoute: AppRoute = { kind: 'pupil', studentCode: student.code };
    saveActiveSession(nextRoute);
    syncUrlHash(nextRoute, false);
    setAuthenticatedPupil(student);
    setLockMessage(null);
    setRoute(nextRoute);
  }, []);

  const loginParent = useCallback((student: Student) => {
    const nextRoute: AppRoute = { kind: 'parent', studentCode: student.code };
    saveActiveSession(nextRoute);
    syncUrlHash(nextRoute, false);
    setAuthenticatedPupil(student);
    setLockMessage(null);
    setRoute(nextRoute);
  }, []);

  const loginTeacher = useCallback((role: TeacherRole, staffAccount?: StaffAccount) => {
    const nextRoute: AppRoute = { kind: 'teacher', role, staffAccount };
    saveActiveSession(nextRoute);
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
      saveActiveSession(nextRoute);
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
      saveActiveSession(nextRoute);
      syncUrlHash(nextRoute, false);
      setAuthenticatedPupil(null);
      setLockMessage(null);
      setRoute(nextRoute);
    },
    []
  );

  const logout = useCallback((reason?: string) => {
    clearSavedSession();
    setStoredPupilSessionToken(null);
    setAuthenticatedPupil(null);
    void apiClient.logoutStaffSession().catch(() => null);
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
