import type { AdaptiveRagPack, PupilGamificationState, ScheduleSettings } from '../../types/afl';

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
 * Strips high-volume collections from the root schools/{uid}.schedule document
 * because they are synced in dedicated subcollections under schools/{uid}/.
 * Lightweight live classroom controls (mutePupilAudio, examLockdownClasses,
 * schoolBellSchedule, academicCalendarOverrides, weeklyBossQuest, schoolDriveFolderId,
 * classHandoverNotes, schoolExtraResourceLinks, templates) remain in root schedule
 * so they propagate immediately to every lab PC and teacher device.
 */
export function sanitiseScheduleForCloudDoc(schedule: ScheduleSettings): Record<string, unknown> {
  const {
    pupilSubmissions: _ps,
    behaviourRecords: _br,
    lessonFeedback: _lf,
    labObservations: _lo,
    bugJournalEntries: _bj,
    safeguardingAlerts: _sg,
    pupilGamification: _pg,
    staffAccounts: _sa,
    savedExams: _se,
    actionPlans: _ap,
    driveSavedFiles: _dsf,
    teacherTimetables: _tt,
    arcadeHouseClaimsByDay: _ac,
    pupilActivityLogs: _pal,
    agentActionLogs: _aal,
    homeworkAssignments: _hwa,
    publishedOnlineExams: _poe,
    onlineExamAttempts: _oea,
    parentReceipts: _pr,
    showcaseItems: _sci,
    longitudinalSnapshots: _lsn,
    recycleBin: _rb,
    catchUpCompletions: _cuc,
    parentNotices: _pn,
    esafetyPledges: _ep,
    qaRecords: _qar,
    voiceNotes: _vn,
    sendPassports: _spass,
    typingProgress: _tprog,
    itHelpdeskTickets: _itt,
    labAssetInventory: _lai,
    rolloverHistory: _roh,
    governorBriefings: _gbf,
    showcaseCritiques: _scr,
    ukcisRecords: _ukc,
    staffCpdLogs: _cpd,
    edtechGovernanceRegister: _edt,
    digitalLeaders: _dgl,
    bebrasProgress: _beb,
    crossCurricularMaps: _ccm,
    coverPin: _cp,
    sltPin: _sp,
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

/**
 * Tombstone-aware cloud reconciliation:
 * - Filters out items explicitly deleted locally (tombstonedKeys) so stale snapshots never resurrect them.
 * - When the cloud snapshot is complete (not capped by query limit), removes items that were previously
 *   observed in the cloud (previouslyKnownCloudKeys) if they are no longer present in the cloud snapshot,
 *   while preserving unsynced offline-only local items.
 */
export function reconcileCloudList<T>(params: {
  localItems: readonly T[];
  cloudItems: readonly T[];
  getKey: (item: T) => string;
  tombstonedKeys?: ReadonlySet<string>;
  previouslyKnownCloudKeys?: ReadonlySet<string>;
  snapshotComplete?: boolean;
  maxItems?: number;
}): T[] {
  const {
    localItems,
    cloudItems,
    getKey,
    tombstonedKeys,
    previouslyKnownCloudKeys,
    snapshotComplete = false,
    maxItems,
  } = params;

  const cloudKeysNow = new Set<string>();
  const merged = new Map<string, T>();

  for (const item of cloudItems) {
    const k = getKey(item);
    if (!k) continue;
    cloudKeysNow.add(k);
    if (tombstonedKeys?.has(k)) continue;
    merged.set(k, item);
  }

  for (const item of localItems) {
    const k = getKey(item);
    if (!k) continue;
    if (tombstonedKeys?.has(k)) continue;
    if (merged.has(k)) continue;
    // If the cloud snapshot returned the full collection and this item used to exist in cloud
    // but is now missing from cloud, another device deleted it — do not resurrect it.
    if (snapshotComplete && previouslyKnownCloudKeys?.has(k) && !cloudKeysNow.has(k)) {
      continue;
    }
    merged.set(k, item);
  }

  const values = Array.from(merged.values());
  return typeof maxItems === 'number' ? values.slice(0, maxItems) : values;
}

/**
 * Merges adaptive RAG packs by id, preserving the newest version and never losing
 * pupil completion flags or freshly created local packs when an older cloud snapshot arrives.
 */
export function mergeAdaptiveRagPacks(
  localPacks: readonly AdaptiveRagPack[] = [],
  cloudPacks: readonly AdaptiveRagPack[] = [],
  maxItems = 250
): AdaptiveRagPack[] {
  const byId = new Map<string, AdaptiveRagPack>();

  const upsert = (pack: AdaptiveRagPack) => {
    if (!pack || !pack.id) return;
    const prev = byId.get(pack.id);
    if (!prev) {
      byId.set(pack.id, pack);
      return;
    }
    const prevTime = Date.parse(prev.createdAt || '') || 0;
    const nextTime = Date.parse(pack.createdAt || '') || 0;
    const winner = nextTime >= prevTime ? pack : prev;
    const completedByPupil = Boolean(prev.completedByPupil || pack.completedByPupil);
    const completedAt = winner.completedAt ?? prev.completedAt ?? pack.completedAt;
    byId.set(pack.id, {
      ...winner,
      ...(completedByPupil ? { completedByPupil: true } : {}),
      ...(completedAt ? { completedAt } : {}),
    });
  };

  for (const p of cloudPacks) upsert(p);
  for (const p of localPacks) upsert(p);

  return Array.from(byId.values())
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, maxItems);
}

/**
 * Merges per-pupil gamification records by keeping the fresher updatedAt timestamp per student.
 */
export function mergePupilGamification(
  localMap: Record<string, PupilGamificationState> = {},
  cloudMap: Record<string, PupilGamificationState> = {}
): Record<string, PupilGamificationState> {
  const merged: Record<string, PupilGamificationState> = { ...cloudMap };
  for (const [code, localEntry] of Object.entries(localMap)) {
    const cloudEntry = merged[code];
    if (!cloudEntry) {
      merged[code] = localEntry;
      continue;
    }
    const localTime = Date.parse(localEntry.updatedAt || '') || 0;
    const cloudTime = Date.parse(cloudEntry.updatedAt || '') || 0;
    if (localTime >= cloudTime) {
      merged[code] = localEntry;
    }
  }
  return merged;
}

/**
 * Non-destructive merge of a cloud schools/{uid}.schedule snapshot onto the current local schedule.
 * Preserves subcollection-backed lists/maps, freshly generated adaptiveRagPacks,
 * and newer pupilGamification entries so stale snapshots or failed cloud writes never cause
 * cards (such as the Green RAG Greater Depth Stretch mission) to flash and vanish.
 */
export function mergeScheduleFromCloud(
  defaults: ScheduleSettings,
  localSchedule: ScheduleSettings,
  cloudSchedule: Partial<ScheduleSettings>
): ScheduleSettings {
  return {
    ...defaults,
    ...localSchedule,
    ...cloudSchedule,
    // Preserve subcollection-backed lists & operational maps if root cloud doc omits them
    pupilSubmissions: cloudSchedule.pupilSubmissions ?? localSchedule.pupilSubmissions ?? [],
    behaviourRecords: cloudSchedule.behaviourRecords ?? localSchedule.behaviourRecords ?? [],
    lessonFeedback: cloudSchedule.lessonFeedback ?? localSchedule.lessonFeedback ?? [],
    labObservations: cloudSchedule.labObservations ?? localSchedule.labObservations ?? [],
    bugJournalEntries: cloudSchedule.bugJournalEntries ?? localSchedule.bugJournalEntries ?? [],
    safeguardingAlerts: cloudSchedule.safeguardingAlerts ?? localSchedule.safeguardingAlerts ?? [],
    staffAccounts: cloudSchedule.staffAccounts ?? localSchedule.staffAccounts ?? [],
    savedExams: cloudSchedule.savedExams ?? localSchedule.savedExams ?? [],
    actionPlans: cloudSchedule.actionPlans ?? localSchedule.actionPlans ?? [],
    driveSavedFiles: cloudSchedule.driveSavedFiles ?? localSchedule.driveSavedFiles ?? [],
    teacherTimetables: cloudSchedule.teacherTimetables ?? localSchedule.teacherTimetables ?? {},
    arcadeHouseClaimsByDay:
      cloudSchedule.arcadeHouseClaimsByDay ?? localSchedule.arcadeHouseClaimsByDay ?? {},
    pupilActivityLogs: cloudSchedule.pupilActivityLogs ?? localSchedule.pupilActivityLogs ?? [],
    agentActionLogs: cloudSchedule.agentActionLogs ?? localSchedule.agentActionLogs ?? [],
    homeworkAssignments:
      cloudSchedule.homeworkAssignments ?? localSchedule.homeworkAssignments ?? [],
    publishedOnlineExams:
      cloudSchedule.publishedOnlineExams ?? localSchedule.publishedOnlineExams ?? [],
    onlineExamAttempts:
      cloudSchedule.onlineExamAttempts ?? localSchedule.onlineExamAttempts ?? [],
    parentReceipts: cloudSchedule.parentReceipts ?? localSchedule.parentReceipts ?? [],
    showcaseItems: cloudSchedule.showcaseItems ?? localSchedule.showcaseItems ?? [],
    longitudinalSnapshots:
      cloudSchedule.longitudinalSnapshots ?? localSchedule.longitudinalSnapshots ?? [],
    recycleBin: cloudSchedule.recycleBin ?? localSchedule.recycleBin ?? [],
    catchUpCompletions:
      cloudSchedule.catchUpCompletions ?? localSchedule.catchUpCompletions ?? [],
    parentNotices: cloudSchedule.parentNotices ?? localSchedule.parentNotices ?? [],
    esafetyPledges: cloudSchedule.esafetyPledges ?? localSchedule.esafetyPledges ?? [],
    qaRecords: cloudSchedule.qaRecords ?? localSchedule.qaRecords ?? [],
    voiceNotes: cloudSchedule.voiceNotes ?? localSchedule.voiceNotes ?? [],
    sendPassports: cloudSchedule.sendPassports ?? localSchedule.sendPassports ?? {},
    typingProgress: cloudSchedule.typingProgress ?? localSchedule.typingProgress ?? {},
    itHelpdeskTickets: cloudSchedule.itHelpdeskTickets ?? localSchedule.itHelpdeskTickets ?? [],
    labAssetInventory: cloudSchedule.labAssetInventory ?? localSchedule.labAssetInventory ?? [],
    rolloverHistory: cloudSchedule.rolloverHistory ?? localSchedule.rolloverHistory ?? [],
    governorBriefings: cloudSchedule.governorBriefings ?? localSchedule.governorBriefings ?? [],
    showcaseCritiques: cloudSchedule.showcaseCritiques ?? localSchedule.showcaseCritiques ?? [],
    ukcisRecords: cloudSchedule.ukcisRecords ?? localSchedule.ukcisRecords ?? [],
    staffCpdLogs: cloudSchedule.staffCpdLogs ?? localSchedule.staffCpdLogs ?? [],
    edtechGovernanceRegister:
      cloudSchedule.edtechGovernanceRegister ?? localSchedule.edtechGovernanceRegister ?? [],
    digitalLeaders: cloudSchedule.digitalLeaders ?? localSchedule.digitalLeaders ?? [],
    bebrasProgress: cloudSchedule.bebrasProgress ?? localSchedule.bebrasProgress ?? {},
    crossCurricularMaps:
      cloudSchedule.crossCurricularMaps ?? localSchedule.crossCurricularMaps ?? {},
    // Non-destructive merge for pupil-triggered schedule maps/lists
    adaptiveRagPacks: mergeAdaptiveRagPacks(
      localSchedule.adaptiveRagPacks ?? [],
      cloudSchedule.adaptiveRagPacks ?? []
    ),
    pupilGamification: mergePupilGamification(
      localSchedule.pupilGamification ?? {},
      cloudSchedule.pupilGamification ?? {}
    ),
  };
}

