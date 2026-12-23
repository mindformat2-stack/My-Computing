/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { StageReveal } from './components/shared/MotionPrimitives';
import { SereneAuroraBackground } from './components/shared/SereneAuroraBackground';
import { dataService, useAfLSelector } from './services/dataService';
import type { TeacherRole } from './types/afl';
import { sanitiseLoginCode } from './utils/aflHelpers';

const PupilPortal = lazy(() =>
  import('./components/pupil/PupilPortal').then((m) => ({ default: m.PupilPortal }))
);
const TeacherCommandCentre = lazy(() =>
  import('./components/teacher/TeacherCommandCentre').then((m) => ({
    default: m.TeacherCommandCentre,
  }))
);

type ActiveView =
  | { kind: 'login' }
  | { kind: 'pupil'; studentCode: string; returnToTeacher?: boolean; returnTeacherRole?: TeacherRole }
  | { kind: 'teacher'; role: TeacherRole };

const SESSION_STORAGE_KEY = 'mycomputing_session_v1';
const DEFAULT_SESSION_WINDOW_MS = 10 * 60 * 1000;

interface PersistedSession {
  view: ActiveView;
  lastActiveAt: number;
}

function clearSavedSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function saveActiveSession(view: ActiveView): void {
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

function loadInitialView(): { view: ActiveView; lockMessage: string | null } {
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
          const qrView: ActiveView = { kind: 'pupil', studentCode: matched.code };
          saveActiveSession(qrView);
          return { view: qrView, lockMessage: null };
        }
        clearSavedSession();
        return {
          view: { kind: 'login' },
          lockMessage:
            'That QR code did not match an active pupil account. Please ask Mr. Mohammed Omar for your current card.',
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
        const savedView = parsed.view;
        if (savedView.kind === 'teacher') {
          const role: TeacherRole =
            savedView.role === 'cover' || savedView.role === 'slt' ? savedView.role : 'admin';
          saveActiveSession({ kind: 'teacher', role });
          return { view: { kind: 'teacher', role }, lockMessage: null };
        }
        if (savedView.kind === 'pupil' && typeof savedView.studentCode === 'string') {
          const targetCode = savedView.studentCode;
          const activePupil = snapshot.students.find(
            (s) => s.code === targetCode && s.active
          );
          if (activePupil) {
            const restored: ActiveView = {
              kind: 'pupil',
              studentCode: activePupil.code,
              returnToTeacher: Boolean(savedView.returnToTeacher),
              returnTeacherRole: savedView.returnTeacherRole ?? 'admin',
            };
            saveActiveSession(restored);
            return { view: restored, lockMessage: null };
          }
        }
      }
      clearSavedSession();
    }
  } catch {
    clearSavedSession();
  }

  return { view: { kind: 'login' }, lockMessage: null };
}

export default function App() {
  const [initialState] = useState(() => loadInitialView());
  const [view, setView] = useState<ActiveView>(initialState.view);
  const [lockMessage, setLockMessage] = useState<string | null>(initialState.lockMessage);

  const activePupil = useAfLSelector((db) =>
    view.kind === 'pupil'
      ? db.students.find((s) => s.code === view.studentCode && s.active) ?? null
      : null
  );

  // Keep session timestamp fresh while active so F5 reload restores cleanly inside window
  useEffect(() => {
    saveActiveSession(view);
    if (view.kind === 'login') return;

    let lastWrite = Date.now();
    const touchSession = () => {
      const now = Date.now();
      if (now - lastWrite >= 5000) {
        lastWrite = now;
        saveActiveSession(view);
      }
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, touchSession, { passive: true }));
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, touchSession));
    };
  }, [view]);

  const preferReducedMotion = Boolean(activePupil?.profile?.accessibility?.reducedMotion);
  const preferHighContrast = Boolean(activePupil?.profile?.accessibility?.highContrast);

  const stageKey =
    view.kind === 'pupil' ? `pupil-${view.studentCode}` : view.kind;

  const loadingFallback = (
    <div className="min-h-screen atelier-canvas flex items-center justify-center p-6">
      <div className="studio-card px-6 py-4 text-center space-y-1">
        <div className="font-display text-base font-extrabold text-[#2554D4]">
          Loading MyComputing Workspace…
        </div>
        <p className="text-xs text-slate-500">Newton International School West Bay</p>
      </div>
    </div>
  );

  const renderView = () => {
    if (view.kind === 'teacher') {
      return (
        <Suspense fallback={loadingFallback}>
          <TeacherCommandCentre
            role={view.role}
            onExit={(reason?: string) => {
              clearSavedSession();
              setLockMessage(reason ?? null);
              setView({ kind: 'login' });
            }}
            onPreviewPupil={(student) => {
              setLockMessage(null);
              setView({
                kind: 'pupil',
                studentCode: student.code,
                returnToTeacher: true,
                returnTeacherRole: view.role,
              });
            }}
          />
        </Suspense>
      );
    }

    if (view.kind === 'pupil' && activePupil) {
      return (
        <Suspense fallback={loadingFallback}>
          <PupilPortal
            student={activePupil}
            isTeacherPreview={Boolean(view.returnToTeacher)}
            onReturnToTeacher={
              view.returnToTeacher
                ? () => {
                    setLockMessage(null);
                    setView({ kind: 'teacher', role: view.returnTeacherRole ?? 'admin' });
                  }
                : undefined
            }
            onLockLogout={(reason) => {
              clearSavedSession();
              setLockMessage(reason ?? null);
              setView({ kind: 'login' });
            }}
          />
        </Suspense>
      );
    }

    return (
      <LoginScreen
        lockMessage={lockMessage}
        onPupilLogin={(student) => {
          setLockMessage(null);
          setView({ kind: 'pupil', studentCode: student.code });
        }}
        onTeacherLogin={(role) => {
          setLockMessage(null);
          setView({ kind: 'teacher', role });
        }}
      />
    );
  };

  return (
    <MotionConfig reducedMotion={preferReducedMotion ? 'always' : 'user'}>
      <ErrorBoundary>
        <div
          data-high-contrast={preferHighContrast ? 'true' : undefined}
          className="relative z-0 min-h-screen isolate"
        >
          <SereneAuroraBackground
            reducedMotion={preferReducedMotion}
            highContrast={preferHighContrast}
          />
          <StageReveal stageKey={stageKey}>{renderView()}</StageReveal>
        </div>
      </ErrorBoundary>
    </MotionConfig>
  );
}
