/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { BitBotBottomWalker } from './components/shared/BitBotBottomWalker';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { HouseStyleLoader } from './components/shared/HouseStyleLoader';
import { StageReveal } from './components/shared/MotionPrimitives';
import { ScreenReaderAnnouncer } from './components/shared/ScreenReaderAnnouncer';
import { UnitAmbientBackground } from './components/shared/UnitAmbientBackground';
import { useAppRouter } from './hooks/useAppRouter';
import { usePlatformSoundEffects } from './hooks/usePlatformSoundEffects';
import { useScrollToTop } from './hooks/useScrollToTop';
import { dataService, useAfLSelector } from './services/dataService';
import { useActivePupil } from './services/domain';
import { initOfflineSyncQueueAutoFlush } from './services/storage/offlineSyncQueue';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { installErrorWatchdog } from './utils/superAgentClient';

const loadPupilPortal = () =>
  import('./components/pupil/PupilPortal').then((m) => ({ default: m.PupilPortal }));
const PupilPortal = lazyWithRetry(loadPupilPortal);
const PupilHintDrawer = lazyWithRetry(() => import('./components/PupilHintDrawer'));
const TeacherSuperAgentDrawer = lazyWithRetry(
  () => import('./components/TeacherSuperAgentDrawer')
);

const ParentPortalView = lazyWithRetry(() =>
  import('./components/parent/ParentPortalView').then((m) => ({ default: m.ParentPortalView }))
);
const TeacherCommandCentre = lazyWithRetry(() =>
  import('./components/teacher/TeacherCommandCentre').then((m) => ({
    default: m.TeacherCommandCentre,
  }))
);

const LOADING_FALLBACK = (
  <HouseStyleLoader
    variant="fullscreen"
    badge="Newton International School West Bay"
    title="Opening MyComputing…"
    subtitle="Preparing your lessons, interactive simulators, and 3D learning pathway."
  />
);

export default function App() {
  const {
    route,
    authenticatedPupil,
    lockMessage,
    loginPupil,
    loginParent,
    loginTeacher,
    previewPupilFromTeacher,
    returnToTeacher,
    logout,
  } = useAppRouter();

  const currentRoleRef = useRef<string>('guest');
  currentRoleRef.current = route.kind === 'teacher' ? route.role : route.kind;

  const [showSuperAgentDrawer, setShowSuperAgentDrawer] = useState(false);
  const [pupilHintCtx, setPupilHintCtx] = useState<{
    yearGroup: string;
    unitTitle: string;
    unitStrand: string;
    objective: string;
    arabicSupport: boolean;
  } | null>(null);

  useEffect(() => {
    if (route.kind !== 'teacher') setShowSuperAgentDrawer(false);
    if (route.kind !== 'pupil') setPupilHintCtx(null);
  }, [route.kind]);

  useEffect(() => {
    initOfflineSyncQueueAutoFlush();
    const uninstallWatchdog = installErrorWatchdog(() => ({ role: currentRoleRef.current }));
    // Preload PupilPortal bundle in the background so student code login opens instantaneously
    void loadPupilPortal().catch(() => {});
    return () => {
      uninstallWatchdog();
    };
  }, []);

  const uiLayoutSettings = useAfLSelector((db) => db.settings.schedule.uiLayoutSettings);
  void uiLayoutSettings;
  const effectiveDesignTheme = dataService.getEffectiveDesignTheme(
    route.kind === 'teacher'
      ? 'teacher'
      : route.kind === 'parent'
        ? 'parent'
        : route.kind === 'pupil'
          ? 'student'
          : 'login'
  );

  const storePupil = useActivePupil(
    route.kind === 'pupil' || route.kind === 'parent' ? route.studentCode : null
  );
  const activePupil =
    storePupil ??
    ((route.kind === 'pupil' || route.kind === 'parent') &&
    authenticatedPupil &&
    authenticatedPupil.code.replace(/\s+/g, '').toUpperCase() ===
      route.studentCode.replace(/\s+/g, '').toUpperCase()
      ? authenticatedPupil
      : null);

  const preferReducedMotion = Boolean(activePupil?.profile?.accessibility?.reducedMotion);
  const preferHighContrast = Boolean(activePupil?.profile?.accessibility?.highContrast);

  const stageKey =
    route.kind === 'pupil'
      ? `pupil-${route.studentCode}`
      : route.kind === 'parent'
        ? `parent-${route.studentCode}`
        : route.kind;

  useScrollToTop([stageKey]);
  usePlatformSoundEffects();

  const renderView = () => {
    if (route.kind === 'teacher') {
      return (
        <Suspense fallback={LOADING_FALLBACK}>
          <TeacherCommandCentre
            role={route.role}
            staffAccount={route.staffAccount}
            onExit={logout}
            onPreviewPupil={(student) =>
              previewPupilFromTeacher(student, route.role, route.staffAccount)
            }
            onOpenSuperAgent={() => setShowSuperAgentDrawer(true)}
          />
          {showSuperAgentDrawer && (
            <TeacherSuperAgentDrawer
              isOpen={showSuperAgentDrawer}
              open={showSuperAgentDrawer}
              onClose={() => setShowSuperAgentDrawer(false)}
              isAdmin={route.role === 'super_admin' || route.role === 'admin'}
              teacherName={route.staffAccount?.displayName}
            />
          )}
        </Suspense>
      );
    }

    if (route.kind === 'parent' && activePupil) {
      return (
        <ErrorBoundary>
          <Suspense fallback={LOADING_FALLBACK}>
            <ParentPortalView key={activePupil.code} student={activePupil} onExit={() => logout()} />
          </Suspense>
        </ErrorBoundary>
      );
    }

    if (route.kind === 'pupil' && activePupil) {
      return (
        <ErrorBoundary>
          <Suspense fallback={LOADING_FALLBACK}>
            <PupilPortal
              key={activePupil.code}
              student={activePupil}
              isTeacherPreview={Boolean(route.returnToTeacher)}
              onReturnToTeacher={
                route.returnToTeacher
                  ? () =>
                      returnToTeacher(
                        route.returnTeacherRole ?? 'admin',
                        route.returnStaffAccount
                      )
                  : undefined
              }
              onLockLogout={logout}
              onOpenHintDrawer={(ctx) => setPupilHintCtx(ctx)}
            />
            {pupilHintCtx && (
              <PupilHintDrawer
                isOpen={Boolean(pupilHintCtx)}
                open={Boolean(pupilHintCtx)}
                onClose={() => setPupilHintCtx(null)}
                yearGroup={pupilHintCtx.yearGroup}
                unitTitle={pupilHintCtx.unitTitle}
                unitStrand={pupilHintCtx.unitStrand}
                objective={pupilHintCtx.objective}
                arabicSupport={pupilHintCtx.arabicSupport}
              />
            )}
          </Suspense>
        </ErrorBoundary>
      );
    }

    return (
      <LoginScreen
        lockMessage={lockMessage}
        designTheme={effectiveDesignTheme}
        onPupilLogin={loginPupil}
        onParentLogin={loginParent}
        onTeacherLogin={loginTeacher}
      />
    );
  };

  return (
    <MotionConfig reducedMotion={preferReducedMotion ? 'always' : 'user'}>
      <ErrorBoundary>
        <div
          data-design-theme={effectiveDesignTheme}
          data-high-contrast={preferHighContrast ? 'true' : undefined}
          className="relative z-0 min-h-screen isolate"
        >
          <ScreenReaderAnnouncer />
          <UnitAmbientBackground
            stageKey={stageKey}
            reducedMotion={preferReducedMotion}
            highContrast={preferHighContrast}
          />
          <BitBotBottomWalker
            enabled={route.kind === 'pupil' && Boolean(activePupil)}
            loginSessionKey={route.kind === 'pupil' && activePupil ? activePupil.code : undefined}
            studentName={
              activePupil?.profile?.preferredName?.trim() ||
              activePupil?.firstName?.trim() ||
              activePupil?.displayName?.trim().split(/\s+/)[0] ||
              undefined
            }
            reducedMotion={preferReducedMotion}
            highContrast={preferHighContrast}
          />
          <div className="relative z-10">
            <StageReveal stageKey={stageKey}>{renderView()}</StageReveal>
          </div>
        </div>
      </ErrorBoundary>
    </MotionConfig>
  );
}
