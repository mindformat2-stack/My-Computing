/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { lazy, Suspense } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { StageReveal } from './components/shared/MotionPrimitives';
import { SereneAuroraBackground } from './components/shared/SereneAuroraBackground';
import { TopicPlaceholderScene } from './components/shared/TopicPlaceholderScene';
import { useAppRouter } from './hooks/useAppRouter';
import { useScrollToTop } from './hooks/useScrollToTop';
import { useActivePupil } from './services/domain';

const PupilPortal = lazy(() =>
  import('./components/pupil/PupilPortal').then((m) => ({ default: m.PupilPortal }))
);
const TeacherCommandCentre = lazy(() =>
  import('./components/teacher/TeacherCommandCentre').then((m) => ({
    default: m.TeacherCommandCentre,
  }))
);

const LOADING_FALLBACK = (
  <div className="min-h-screen atelier-canvas flex items-center justify-center p-6">
    <div className="w-full max-w-lg">
      <TopicPlaceholderScene
        yearGroup="Year 5"
        variant="placeholder"
        badge="Newton International School West Bay"
        title="Loading MyComputing Workspace…"
        subtitle="Preparing your lessons, interactive simulators, and learning journey."
      />
    </div>
  </div>
);

export default function App() {
  const {
    route,
    lockMessage,
    loginPupil,
    loginTeacher,
    previewPupilFromTeacher,
    returnToTeacher,
    logout,
  } = useAppRouter();

  const activePupil = useActivePupil(route.kind === 'pupil' ? route.studentCode : null);

  const preferReducedMotion = Boolean(activePupil?.profile?.accessibility?.reducedMotion);
  const preferHighContrast = Boolean(activePupil?.profile?.accessibility?.highContrast);

  const stageKey = route.kind === 'pupil' ? `pupil-${route.studentCode}` : route.kind;

  useScrollToTop([stageKey]);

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
        onPupilLogin={loginPupil}
        onTeacherLogin={loginTeacher}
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
