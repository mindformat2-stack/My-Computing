/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { useState } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { PupilPortal } from './components/pupil/PupilPortal';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { StageReveal } from './components/shared/MotionPrimitives';
import { TeacherCommandCentre } from './components/teacher/TeacherCommandCentre';
import { useAfLDatabase } from './services/dataService';

type ActiveView =
  | { kind: 'login' }
  | { kind: 'pupil'; studentCode: string; returnToTeacher?: boolean }
  | { kind: 'teacher' };

export default function App() {
  const db = useAfLDatabase();
  const [view, setView] = useState<ActiveView>({ kind: 'login' });
  const [lockMessage, setLockMessage] = useState<string | null>(null);

  const stageKey =
    view.kind === 'pupil' ? `pupil-${view.studentCode}` : view.kind;

  const renderView = () => {
    if (view.kind === 'teacher') {
      return (
        <TeacherCommandCentre
          onExit={() => {
            setLockMessage(null);
            setView({ kind: 'login' });
          }}
          onPreviewPupil={(student) => {
            setLockMessage(null);
            setView({ kind: 'pupil', studentCode: student.code, returnToTeacher: true });
          }}
        />
      );
    }

    if (view.kind === 'pupil') {
      const liveStudent = db.students.find((s) => s.code === view.studentCode && s.active);
      if (liveStudent) {
        return (
          <PupilPortal
            student={liveStudent}
            isTeacherPreview={Boolean(view.returnToTeacher)}
            onReturnToTeacher={
              view.returnToTeacher
                ? () => {
                    setLockMessage(null);
                    setView({ kind: 'teacher' });
                  }
                : undefined
            }
            onLockLogout={(reason) => {
              setLockMessage(reason ?? null);
              setView({ kind: 'login' });
            }}
          />
        );
      }
    }

    return (
      <LoginScreen
        lockMessage={lockMessage}
        onPupilLogin={(student) => {
          setLockMessage(null);
          setView({ kind: 'pupil', studentCode: student.code });
        }}
        onTeacherLogin={() => {
          setLockMessage(null);
          setView({ kind: 'teacher' });
        }}
      />
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <StageReveal stageKey={stageKey}>{renderView()}</StageReveal>
      </ErrorBoundary>
    </MotionConfig>
  );
}
