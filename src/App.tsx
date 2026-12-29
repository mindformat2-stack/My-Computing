/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { lazy, Suspense } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { HouseStyleLoader } from './components/shared/HouseStyleLoader';
import { StageReveal } from './components/shared/MotionPrimitives';
import { SereneAuroraBackground } from './components/shared/SereneAuroraBackground';
import { useAppRouter } from './hooks/useAppRouter';
import { usePlatformSoundEffects } from './hooks/usePlatformSoundEffects';
import { useScrollToTop } from './hooks/useScrollToTop';
import { dataService, useAfLDatabase } from './services/dataService';
import { useActivePupil } from './services/domain';
import { useColorMode } from './utils/colorMode';

const PupilPortal = lazy(() =>
  import('./components/pupil/PupilPortal').then((m) => ({ default: m.PupilPortal }))
);
const ParentPortalView = lazy(() =>
  import('./components/parent/ParentPortalView').then((m) => ({ default: m.ParentPortalView }))
);
const TeacherCommandCentre = lazy(() =>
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
    lockMessage,
    loginPupil,
    loginParent,
    loginTeacher,
    previewPupilFromTeacher,
    returnToTeacher,
    logout,
  } = useAppRouter();

  const db = useAfLDatabase();
  void db.settings.schedule.uiLayoutSettings;
  const effectiveDesignTheme = dataService.getEffectiveDesignTheme(
    route.kind === 'teacher'
      ? 'teacher'
      : route.kind === 'parent'
        ? 'parent'
        : route.kind === 'pupil'
          ? 'student'
          : 'login'
  );

  const activePupil = useActivePupil(
    route.kind === 'pupil' || route.kind === 'parent' ? route.studentCode : null
  );

  const preferReducedMotion = Boolean(activePupil?.profile?.accessibility?.reducedMotion);
  const preferHighContrast = Boolean(activePupil?.profile?.accessibility?.highContrast);
  const { resolvedColorMode } = useColorMode();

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
          />
        </Suspense>
      );
    }

    if (route.kind === 'parent' && activePupil) {
      return (
        <Suspense fallback={LOADING_FALLBACK}>
          <ParentPortalView student={activePupil} onExit={() => logout()} />
        </Suspense>
      );
    }

    if (route.kind === 'pupil' && activePupil) {
      return (
        <Suspense fallback={LOADING_FALLBACK}>
          <PupilPortal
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
          />
        </Suspense>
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
          data-color-mode={resolvedColorMode}
          data-high-contrast={preferHighContrast ? 'true' : undefined}
          className="relative z-0 min-h-screen isolate"
        >
          <SereneAuroraBackground
            reducedMotion={preferReducedMotion}
            highContrast={preferHighContrast}
            hideGrid={effectiveDesignTheme === 'modern'}
            colorMode={resolvedColorMode}
          />
          <StageReveal stageKey={stageKey}>{renderView()}</StageReveal>
        </div>
      </ErrorBoundary>
    </MotionConfig>
  );
}
