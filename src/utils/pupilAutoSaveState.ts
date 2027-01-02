export type PupilAutoSaveActionKind =
  | 'stage-change'
  | 'rag-rating'
  | 'quiz-answer'
  | 'hint-reveal'
  | 'stretch-complete'
  | 'simulation-save';

export interface PupilAutoSaveRecord {
  studentCode: string;
  lessonId: string;
  lastAction: PupilAutoSaveActionKind;
  stage: number;
  updatedAt: string;
  pendingCloudSync: boolean;
}

export interface PupilAutoSavePillDisplay {
  label: '☁️ Saved' | '📴 Saved Offline';
  tone: 'cloud' | 'offline';
  pendingCount: number;
  lastAction?: PupilAutoSaveActionKind;
}

type AutoSaveListener = (event: {
  record: PupilAutoSaveRecord;
  pill: PupilAutoSavePillDisplay;
}) => void;

const AUTOSAVE_PREFIX = 'mycomputing_pupil_autosave_v1::';
const OFFLINE_QUEUE_PREFIX = 'mycomputing_pupil_offline_queue_v1::';
const listeners = new Set<AutoSaveListener>();

export function buildPupilAutoSaveKey(studentCode: string, lessonId: string): string {
  return `${AUTOSAVE_PREFIX}${studentCode}::${lessonId}`;
}

export function buildPupilOfflineQueueKey(studentCode: string): string {
  return `${OFFLINE_QUEUE_PREFIX}${studentCode}`;
}

/**
 * Subscribes UI status pills to live action-level pupil auto-save updates.
 */
export function subscribePupilAutoSave(listener: AutoSaveListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Persists an action-level pupil checkpoint immediately to Storage (localStorage or test double),
 * queues a pending cloud sync entry whenever offline, and notifies active status pill subscribers.
 */
export function persistPupilAutoSaveAction(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  params: {
    studentCode: string;
    lessonId: string;
    action: PupilAutoSaveActionKind;
    stage: number;
    isOnline: boolean;
    nowIso?: string;
  }
): { record: PupilAutoSaveRecord; pill: PupilAutoSavePillDisplay } {
  const updatedAt = params.nowIso ?? new Date().toISOString();
  const record: PupilAutoSaveRecord = {
    studentCode: params.studentCode,
    lessonId: params.lessonId,
    lastAction: params.action,
    stage: params.stage,
    updatedAt,
    pendingCloudSync: !params.isOnline,
  };

  let pendingCount = params.isOnline ? 0 : 1;

  if (storage) {
    try {
      storage.setItem(
        buildPupilAutoSaveKey(params.studentCode, params.lessonId),
        JSON.stringify(record)
      );
      const qKey = buildPupilOfflineQueueKey(params.studentCode);
      const existingRaw = storage.getItem(qKey);
      const existingQueue: PupilAutoSaveRecord[] = existingRaw
        ? (JSON.parse(existingRaw) as PupilAutoSaveRecord[])
        : [];
      if (!params.isOnline) {
        const nextQueue = [
          ...existingQueue.filter(
            (q) => !(q.lessonId === params.lessonId && q.lastAction === params.action)
          ),
          record,
        ].slice(-30);
        storage.setItem(qKey, JSON.stringify(nextQueue));
        pendingCount = nextQueue.length;
      } else {
        pendingCount = existingQueue.length;
      }
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  const pill = resolvePupilAutoSavePill(params.isOnline, pendingCount, params.action);
  const payload = { record, pill };
  for (const fn of listeners) {
    try {
      fn(payload);
    } catch {
      // Isolate subscriber errors
    }
  }
  return payload;
}

/**
 * Convenience browser wrapper for recording any pupil action (RAG click, quiz, hint, stretch, simulation).
 */
export function recordPupilAutoSaveEvent(params: {
  studentCode: string;
  lessonId: string;
  action: PupilAutoSaveActionKind;
  stage: number;
}): { record: PupilAutoSaveRecord; pill: PupilAutoSavePillDisplay } {
  const storage = typeof window !== 'undefined' ? window.localStorage : null;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  return persistPupilAutoSaveAction(storage, {
    ...params,
    isOnline,
  });
}

/**
 * Reads the last saved action-level checkpoint for a pupil and lesson.
 */
export function readPupilAutoSaveRecord(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  studentCode: string,
  lessonId: string
): PupilAutoSaveRecord | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(buildPupilAutoSaveKey(studentCode, lessonId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PupilAutoSaveRecord>;
    if (typeof parsed.lessonId === 'string' && typeof parsed.stage === 'number') {
      return parsed as PupilAutoSaveRecord;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Flushes queued offline pupil checkpoints once connectivity returns, invoking an optional replay callback.
 * Only removes queued records that replay without throwing or returning false.
 */
export function flushPupilOfflineQueue(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null | undefined,
  studentCode: string,
  onReplayItem?: (item: PupilAutoSaveRecord) => boolean | void
): PupilAutoSaveRecord[] {
  if (!storage) return [];
  const qKey = buildPupilOfflineQueueKey(studentCode);
  try {
    const raw = storage.getItem(qKey);
    if (!raw) return [];
    const items = JSON.parse(raw) as PupilAutoSaveRecord[];
    if (!Array.isArray(items) || items.length === 0) {
      storage.removeItem(qKey);
      return [];
    }
    if (!onReplayItem) {
      storage.removeItem(qKey);
      return items;
    }
    const succeeded: PupilAutoSaveRecord[] = [];
    const failed: PupilAutoSaveRecord[] = [];
    for (const item of items) {
      try {
        const res = onReplayItem(item);
        if (res === false) {
          failed.push(item);
        } else {
          succeeded.push(item);
        }
      } catch {
        failed.push(item);
      }
    }
    if (failed.length === 0) {
      storage.removeItem(qKey);
    } else {
      storage.setItem(qKey, JSON.stringify(failed));
    }
    return succeeded;
  } catch {
    return [];
  }
}

export function resolvePupilAutoSavePill(
  isOnline: boolean,
  pendingCount = 0,
  lastAction?: PupilAutoSaveActionKind
): PupilAutoSavePillDisplay {
  if (!isOnline) {
    return {
      label: '📴 Saved Offline',
      tone: 'offline',
      pendingCount: Math.max(1, pendingCount),
      lastAction,
    };
  }
  return {
    label: '☁️ Saved',
    tone: 'cloud',
    pendingCount,
    lastAction,
  };
}
