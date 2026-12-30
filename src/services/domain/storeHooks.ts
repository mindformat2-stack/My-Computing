import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { dataService, useAfLSelector } from '../dataService';
import type {
  AfLDatabase,
  Assessment,
  PupilGamificationState,
  PushedFocusSignal,
  ScheduleSettings,
  Student,
  TeacherPlatformControls,
  TeacherProfile,
} from '../../types/afl';

/**
 * Shallow equality check for arrays and plain objects so derived selectors
 * never trigger unnecessary re-renders or React useSyncExternalStore loops.
 */
function shallowEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!Object.is(a[i], b[i])) return false;
    }
    return true;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a as Record<string, unknown>);
  const keysB = Object.keys(b as Record<string, unknown>);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (
      !Object.prototype.hasOwnProperty.call(b, key) ||
      !Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])
    ) {
      return false;
    }
  }
  return true;
}

const subscribeAfLStore = (listener: () => void) => dataService.subscribe(listener);
const subscribeOfflineQueue = (listener: () => void) => dataService.subscribeOfflineQueue(listener);
const getOfflineQueueCount = () => dataService.getPendingOfflineCount();
const getServerZeroCount = () => 0;

/**
 * Memoized shallow-equality selector over AfLDatabase.
 * Safe for selectors returning filtered arrays or derived slices.
 */
export function useAfLShallowSelector<T>(selector: (db: AfLDatabase) => T): T {
  const lastRef = useRef<{ hasValue: boolean; value: T }>({
    hasValue: false,
    value: undefined as unknown as T,
  });

  const getSnapshot = () => {
    const next = selector(dataService.getSnapshot());
    if (lastRef.current.hasValue && shallowEqual(lastRef.current.value, next)) {
      return lastRef.current.value;
    }
    lastRef.current = { hasValue: true, value: next };
    return next;
  };

  return useSyncExternalStore(subscribeAfLStore, getSnapshot, getSnapshot);
}

/**
 * High-level domain selector hooks powered by React's useSyncExternalStore.
 * Components subscribe to narrow domain slices instead of the entire AfLDatabase tree.
 */

export function useStudents(): Student[] {
  return useAfLSelector((db) => db.students);
}

export function useClassStudents(className: string | null): Student[] {
  return useAfLShallowSelector((db) =>
    className
      ? db.students.filter((s) => s.active && s.className === className)
      : db.students.filter((s) => s.active)
  );
}

export function useActivePupil(studentCode: string | null): Student | null {
  const cleanTarget = studentCode ? studentCode.replace(/\s+/g, '').toUpperCase() : null;
  return useAfLSelector((db) =>
    cleanTarget
      ? db.students.find(
          (s) => s.code.replace(/\s+/g, '').toUpperCase() === cleanTarget && s.active
        ) ?? null
      : null
  );
}

export function useLessonAssessments(lessonId: string | null): Assessment[] {
  return useAfLShallowSelector((db) =>
    lessonId ? db.assessments.filter((a) => a.lessonId === lessonId) : []
  );
}

export function useScheduleSettings(): ScheduleSettings {
  return useAfLSelector((db) => db.settings.schedule);
}

export function useTeacherControls(): TeacherPlatformControls | undefined {
  return useAfLSelector((db) => db.settings.schedule.teacherControls);
}

export function usePushedFocusSignal(): PushedFocusSignal | null | undefined {
  return useAfLSelector((db) => db.settings.schedule.pushedFocusSignal);
}

export function useTeacherProfileSnapshot(): TeacherProfile | undefined {
  return useAfLSelector((db) => db.settings.teacherProfile);
}

export function useTeacherPin(): string {
  return useAfLSelector((db) => db.settings.teacherPin);
}

export function usePupilGamification(studentCode: string): PupilGamificationState {
  return useAfLSelector(() => dataService.getPupilGamification(studentCode));
}

export function useOpenBugCount(studentCode: string): number {
  return useAfLSelector(
    (db) =>
      (db.settings.schedule.bugJournalEntries ?? []).filter(
        (b) => b.studentCode === studentCode && !b.fixedAt
      ).length
  );
}

export function useUnreadTeacherInboxCount(): number {
  return useAfLSelector(
    (db) =>
      (db.settings.schedule.directMessages ?? []).filter(
        (m) => m.sender === 'student' && !m.readByTeacher
      ).length
  );
}

export function useUnreadTeacherNoticesCount(): number {
  return useAfLSelector((db) => {
    const dismissed = new Set(db.settings.schedule.dismissedNotificationIds ?? []);
    return (db.settings.schedule.notifications ?? []).filter(
      (n) =>
        n.audience === 'teacher' &&
        !dismissed.has(n.id) &&
        !n.readByIds.includes('teacher')
    ).length;
  });
}

export function useUnreviewedSafeguardingCount(): number {
  return useAfLSelector(
    (db) =>
      (db.settings.schedule.safeguardingAlerts ?? []).filter((a) => !a.reviewedByDslAt).length
  );
}

export function useUiLayoutSettings() {
  return useAfLSelector((db) => db.settings.schedule.uiLayoutSettings);
}

export function usePendingSubmissionsCount(): number {
  return useAfLSelector(
    (db) =>
      (db.settings.schedule.pupilSubmissions ?? []).filter(
        (s) => !s.verifiedByTeacher
      ).length
  );
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return online;
}

export function usePendingOfflineQueueCount(): number {
  return useSyncExternalStore(subscribeOfflineQueue, getOfflineQueueCount, getServerZeroCount);
}
