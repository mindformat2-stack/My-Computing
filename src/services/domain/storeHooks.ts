import { dataService, useAfLSelector } from '../dataService';
import type {
  PupilGamificationState,
  ScheduleSettings,
  Student,
  TeacherProfile,
} from '../../types/afl';

/**
 * High-level domain selector hooks powered by React's useSyncExternalStore.
 * Components subscribe to narrow domain slices instead of the entire AfLDatabase tree.
 */

export function useStudents(): Student[] {
  return useAfLSelector((db) => db.students);
}

export function useActivePupil(studentCode: string | null): Student | null {
  return useAfLSelector((db) =>
    studentCode ? db.students.find((s) => s.code === studentCode && s.active) ?? null : null
  );
}

export function useScheduleSettings(): ScheduleSettings {
  return useAfLSelector((db) => db.settings.schedule);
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
  return useAfLSelector(
    (db) =>
      (db.settings.schedule.notifications ?? []).filter(
        (n) => n.audience === 'teacher' && !n.readByIds.includes('teacher')
      ).length
  );
}
