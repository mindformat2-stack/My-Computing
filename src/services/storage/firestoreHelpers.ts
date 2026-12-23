import type { ScheduleSettings } from '../../types/afl';

/**
 * Pure Firestore document transformation & merge utilities.
 * Keeps data normalisation completely decoupled from UI and stateful services.
 */

export function toFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || 'item';
}

export function deepStripUndefinedValue(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => deepStripUndefinedValue(item));
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    // Preserve Date and Firestore FieldValue sentinels untouched
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = deepStripUndefinedValue(v);
    }
  }
  return out;
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return deepStripUndefinedValue(obj) as Record<string, unknown>;
}

/**
 * Strips high-volume Phase 3/4 collections from the root schools/{uid}.schedule
 * document because they are synced in dedicated subcollections under schools/{uid}/.
 */
export function sanitiseScheduleForCloudDoc(schedule: ScheduleSettings): Record<string, unknown> {
  const {
    pupilSubmissions: _ps,
    behaviourRecords: _br,
    lessonFeedback: _lf,
    labObservations: _lo,
    bugJournalEntries: _bj,
    safeguardingAlerts: _sg,
    mutePupilAudio: _ma,
    weeklyBossQuest: _wq,
    arcadeHouseClaimsByDay: _ac,
    staffAccounts: _sa,
    schoolBellSchedule: _sbs,
    teacherTimetables: _tt,
    academicCalendarOverrides: _aco,
    savedExams: _se,
    actionPlans: _ap,
    driveSavedFiles: _dsf,
    schoolDriveFolderId: _sdf,
    examLockdownClasses: _elc,
    classHandoverNotes: _chn,
    schoolExtraResourceLinks: _serl,
    schoolExamTemplate: _set,
    schoolMarkSchemeTemplate: _smst,
    homeModeSettings: _hms,
    pupilActivityLogs: _pal,
    agentActionLogs: _aal,
    ...lightweightSchedule
  } = schedule;
  return deepStripUndefinedValue(lightweightSchedule) as Record<string, unknown>;
}

/**
 * Non-destructive merge-by-key so cloud snapshot windows never wipe local offline records.
 */
export function mergeByKey<T>(
  localItems: readonly T[],
  cloudItems: readonly T[],
  getKey: (item: T) => string,
  maxItems?: number
): T[] {
  const merged = new Map<string, T>();
  for (const item of localItems) {
    const k = getKey(item);
    if (k) merged.set(k, item);
  }
  for (const item of cloudItems) {
    const k = getKey(item);
    if (k) merged.set(k, item);
  }
  const values = Array.from(merged.values());
  return typeof maxItems === 'number' ? values.slice(0, maxItems) : values;
}
