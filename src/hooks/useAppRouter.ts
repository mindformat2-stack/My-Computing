import { useCallback, useEffect, useState } from 'react';
import { dataService } from '../services/dataService';
import type { StaffAccount, Student, TeacherRole } from '../types/afl';
import { sanitiseLoginCode } from '../utils/aflHelpers';

export type AppRoute =
  | { kind: 'login' }
  | {
      kind: 'pupil';
      studentCode: string;
      returnToTeacher?: boolean;
      returnTeacherRole?: TeacherRole;
      returnStaffAccount?: StaffAccount;
    }
  | { kind: 'teacher'; role: TeacherRole; staffAccount?: StaffAccount };

const SESSION_STORAGE_KEY = 'mycomputing_session_v1';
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
}

function saveActiveSession(view: AppRoute): void {
  try {
    if (view.kind === 'login') {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    const payload: PersistedSession = { view, lastActiveAt: Date.now() };
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

function syncUrlHash(route: AppRoute): void {
  try {
    const currentHash = window.location.hash;
    const prefix =
      route.kind === 'login'
        ? ''
        : route.kind === 'teacher'
          ? `#/teacher/${route.role}`
          : `#/pupil/${route.studentCode}`;
    if (
      prefix &&
      (currentHash === prefix || currentHash.startsWith(`${prefix}/`))
    ) {
      return;
    }
    if (currentHash !== prefix) {
      const cleanBase = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', `${cleanBase}${prefix}`);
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

function resolveInitialRoute(): { route: AppRoute; lockMessage: string | null } {
  // 1. Check QR quick-login query parameter (?code=<CODE>) and scrub immediately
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
        const matched = dataService.authenticatePupil(cleaned);
        if (matched) {
          const qrRoute: AppRoute = { kind: 'pupil', studentCode: matched.code };
          saveActiveSession(qrRoute);
          return { route: qrRoute, lockMessage: null };
        }
        clearSavedSession();
        return {
          route: { kind: 'login' },
          lockMessage:
            'That QR code did not match an active pupil account. Please ask your Computing teacher for your current card.',
        };
      }
    }
  } catch {
    // Ignore URL parsing issues
  }

  // 2. Restore short-lived session on F5 reload if still within inactivity window
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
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
          const role = normaliseTeacherRole(saved.role);
          const restored: AppRoute = {
            kind: 'teacher',
            role,
            staffAccount: saved.staffAccount,
          };
          saveActiveSession(restored);
          return { route: restored, lockMessage: null };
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
            return { route: restored, lockMessage: null };
          }
        }
      }
      clearSavedSession();
    }
  } catch {
    clearSavedSession();
  }

  return { route: { kind: 'login' }, lockMessage: null };
}

/**
 * High-level application router & session controller.
 * Manages QR quick-login, F5 session restoration, URL hash reflection, and view transitions.
 */
export function useAppRouter() {
  const [initial] = useState(() => resolveInitialRoute());
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [lockMessage, setLockMessage] = useState<string | null>(initial.lockMessage);

  useEffect(() => {
    saveActiveSession(route);
    syncUrlHash(route);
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
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, touchSession));
    };
  }, [route]);

  const loginPupil = useCallback((student: Student) => {
    setLockMessage(null);
    setRoute({ kind: 'pupil', studentCode: student.code });
  }, []);

  const loginTeacher = useCallback((role: TeacherRole, staffAccount?: StaffAccount) => {
    setLockMessage(null);
    setRoute({ kind: 'teacher', role, staffAccount });
  }, []);

  const previewPupilFromTeacher = useCallback(
    (student: Student, teacherRole: TeacherRole, staffAccount?: StaffAccount) => {
      setLockMessage(null);
      setRoute({
        kind: 'pupil',
        studentCode: student.code,
        returnToTeacher: true,
        returnTeacherRole: teacherRole,
        returnStaffAccount: staffAccount,
      });
    },
    []
  );

  const returnToTeacher = useCallback(
    (teacherRole: TeacherRole = 'admin', staffAccount?: StaffAccount) => {
      setLockMessage(null);
      setRoute({ kind: 'teacher', role: teacherRole, staffAccount });
    },
    []
  );

  const logout = useCallback((reason?: string) => {
    clearSavedSession();
    setLockMessage(reason ?? null);
    setRoute({ kind: 'login' });
  }, []);

  return {
    route,
    lockMessage,
    loginPupil,
    loginTeacher,
    previewPupilFromTeacher,
    returnToTeacher,
    logout,
  };
}
