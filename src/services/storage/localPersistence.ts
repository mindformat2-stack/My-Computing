import type { AfLDatabase } from '../../types/afl';
import {
  deleteIndexedDbSnapshot,
  isIndexedDbAvailable,
  readIndexedDbSnapshot,
  writeIndexedDbSnapshot,
} from './indexedDbMirror';

const OFFLINE_QUEUE_KEY = 'mycomputing_offline_queue_count_v1';
const LAST_WRITE_TS_KEY = 'mycomputing_local_write_ts_v1';

/**
 * Redacts plaintext teacher/cover/SLT/staff quick PINs before persisting to
 * shared browser storage (localStorage / IndexedDB).
 */
export function redactSecretsForLocalCache(
  snapshot: AfLDatabase,
  options?: { stripInlineMedia?: boolean }
): AfLDatabase {
  const sched = snapshot.settings?.schedule;
  if (!sched) return snapshot;
  const sanitisedStaff = Array.isArray(sched.staffAccounts)
    ? sched.staffAccounts.map((s) => {
        if (!s.quickPin) return s;
        const { quickPin: _qp, ...rest } = s;
        return { ...rest, hasQuickPin: true };
      })
    : sched.staffAccounts;
  const { coverPin: _cp, sltPin: _sp, ...cleanSched } = sched;
  const nextSubmissions =
    options?.stripInlineMedia && Array.isArray(cleanSched.pupilSubmissions)
      ? cleanSched.pupilSubmissions.map((sub) =>
          sub.snapshotDataUrl || sub.voiceNoteDataUrl
            ? { ...sub, snapshotDataUrl: undefined, voiceNoteDataUrl: undefined }
            : sub
        )
      : cleanSched.pupilSubmissions;
  const nextVoiceNotes =
    options?.stripInlineMedia && Array.isArray(cleanSched.voiceNotes)
      ? cleanSched.voiceNotes.map((vn) =>
          vn.audioDataUrl && vn.driveUrl ? { ...vn, audioDataUrl: '' } : vn
        )
      : cleanSched.voiceNotes;
  return {
    ...snapshot,
    settings: {
      ...snapshot.settings,
      teacherPin:
        snapshot.settings.teacherPin && snapshot.settings.teacherPin !== 'server-managed'
          ? 'server-managed'
          : snapshot.settings.teacherPin,
      schedule: {
        ...cleanSched,
        ...(nextSubmissions ? { pupilSubmissions: nextSubmissions } : {}),
        ...(nextVoiceNotes ? { voiceNotes: nextVoiceNotes } : {}),
        ...(sanitisedStaff ? { staffAccounts: sanitisedStaff } : {}),
      },
    },
  };
}

/**
 * Hybrid browser persistence adapter for AfLDatabase.
 * - Uses synchronous localStorage for instant first-paint boot with useSyncExternalStore.
 * - Mirrors every write asynchronously to IndexedDB (unlimited quota) so unpruned pupil
 *   snapshots and offline changes survive localStorage 5 MB quota pressure.
 * - Tracks pending offline mutations so OfflineStatusBanner can display accurate sync state.
 */
export class LocalPersistenceAdapter {
  private readonly storageKey: string;
  private readonly debounceMs: number;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  private unloadFlushWired = false;
  private latestSnapshot: AfLDatabase | null = null;
  private quotaWarning: string | null = null;
  private pendingOfflineCount = 0;
  private offlineListeners = new Set<() => void>();

  constructor(storageKey: string, debounceMs = 300) {
    this.storageKey = storageKey;
    this.debounceMs = debounceMs;
    if (typeof localStorage !== 'undefined') {
      try {
        const stored = Number(localStorage.getItem(OFFLINE_QUEUE_KEY) || '0');
        if (Number.isFinite(stored) && stored > 0) {
          this.pendingOfflineCount = Math.floor(stored);
        }
      } catch {
        // Ignore storage read errors
      }
    }
  }

  public getQuotaWarning(): string | null {
    return this.quotaWarning;
  }

  public getPendingOfflineCount(): number {
    return this.pendingOfflineCount;
  }

  public subscribeOfflineQueue(listener: () => void): () => void {
    this.offlineListeners.add(listener);
    return () => {
      this.offlineListeners.delete(listener);
    };
  }

  private setPendingOfflineCount(next: number): void {
    const clamped = Math.max(0, Math.floor(next));
    if (clamped === this.pendingOfflineCount) return;
    this.pendingOfflineCount = clamped;
    try {
      if (typeof localStorage !== 'undefined') {
        if (clamped === 0) localStorage.removeItem(OFFLINE_QUEUE_KEY);
        else localStorage.setItem(OFFLINE_QUEUE_KEY, String(clamped));
      }
    } catch {
      // Non-fatal
    }
    this.offlineListeners.forEach((fn) => fn());
  }

  public clearOfflineQueue(): void {
    this.setPendingOfflineCount(0);
  }

  public purgeBrowserCaches(): void {
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.latestSnapshot = null;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(this.storageKey);
        localStorage.removeItem(LAST_WRITE_TS_KEY);
      }
    } catch {
      // Non-fatal
    }
    if (typeof window !== 'undefined' && isIndexedDbAvailable()) {
      void deleteIndexedDbSnapshot(this.storageKey);
    }
  }

  public readRaw(): string | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      return localStorage.getItem(this.storageKey);
    } catch {
      return null;
    }
  }

  public writeImmediate(snapshot: AfLDatabase): AfLDatabase {
    this.latestSnapshot = snapshot;
    const safeForDisk = redactSecretsForLocalCache(snapshot);
    const compactForLocalStorage = redactSecretsForLocalCache(snapshot, { stripInlineMedia: true });

    // Mirror sanitised snapshot (with media blobs) asynchronously to IndexedDB when available
    if (typeof window !== 'undefined' && isIndexedDbAvailable()) {
      void writeIndexedDbSnapshot(this.storageKey, safeForDisk);
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setPendingOfflineCount(this.pendingOfflineCount + 1);
    }

    if (typeof localStorage === 'undefined') return snapshot;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(compactForLocalStorage));
      localStorage.setItem(LAST_WRITE_TS_KEY, String(Date.now()));
      this.quotaWarning = null;
      return snapshot;
    } catch {
      return this.pruneAndRetry(compactForLocalStorage);
    }
  }

  public hydrateFromIndexedDb(
    currentSnapshot: () => AfLDatabase,
    onHydrated: (snapshot: AfLDatabase) => void
  ): void {
    if (typeof window === 'undefined' || !isIndexedDbAvailable()) return;

    void readIndexedDbSnapshot<AfLDatabase>(this.storageKey).then((record) => {
      if (!record?.data || !Array.isArray(record.data.students)) return;

      let localTs = 0;
      try {
        localTs = Number(localStorage.getItem(LAST_WRITE_TS_KEY) || '0') || 0;
      } catch {
        localTs = 0;
      }

      const current = currentSnapshot();
      const countRichMedia = (db: AfLDatabase) =>
        (db.settings?.schedule?.pupilSubmissions ?? []).reduce(
          (acc, s) => acc + (s.snapshotDataUrl ? 1 : 0) + (s.voiceNoteDataUrl ? 1 : 0),
          0
        );
      const idbHasMoreMedia = countRichMedia(record.data) > countRichMedia(current);

      // Hydrate when IndexedDB is newer than localStorage, when localStorage was cleared/quota-empty,
      // or when IndexedDB holds unpruned snapshots/voice notes evicted from the 5 MB localStorage cache.
      if (
        localTs === 0 ||
        record.updatedAt > localTs + 1500 ||
        (idbHasMoreMedia && record.updatedAt >= localTs - 5000)
      ) {
        this.latestSnapshot = record.data;
        onHydrated(record.data);
      }
    });
  }

  public scheduleWrite(snapshot: AfLDatabase, onPruned?: (pruned: AfLDatabase) => void): void {
    this.latestSnapshot = snapshot;
    if (typeof localStorage === 'undefined') return;

    if (!this.unloadFlushWired && typeof window !== 'undefined') {
      this.unloadFlushWired = true;
      const flush = () => this.flush();
      window.addEventListener('beforeunload', flush);
      window.addEventListener('pagehide', flush);
    }

    // Immediate write in non-browser/test environments; trailing debounce in browser
    if (typeof window === 'undefined') {
      const saved = this.writeImmediate(snapshot);
      if (saved !== snapshot && onPruned) onPruned(saved);
      return;
    }

    if (this.pendingTimer !== null) {
      clearTimeout(this.pendingTimer);
    }
    this.pendingTimer = setTimeout(() => {
      this.pendingTimer = null;
      if (this.latestSnapshot) {
        const current = this.latestSnapshot;
        const saved = this.writeImmediate(current);
        if (saved !== current && onPruned) onPruned(saved);
      }
    }, this.debounceMs);
  }

  public flush(): void {
    if (this.pendingTimer !== null) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    if (this.latestSnapshot) {
      this.writeImmediate(this.latestSnapshot);
    }
  }

  private pruneAndRetry(snapshot: AfLDatabase): AfLDatabase {
    const buildPruned = (stripAllMedia: boolean): AfLDatabase => {
      const trimmedSubmissions = (snapshot.settings.schedule.pupilSubmissions ?? []).map(
        (sub, idx) => {
          if (!stripAllMedia && idx < 20) return sub;
          if (!sub.snapshotDataUrl && !sub.voiceNoteDataUrl) return sub;
          return {
            ...sub,
            snapshotDataUrl: undefined,
            voiceNoteDataUrl: undefined,
          };
        }
      );
      const trimmedLogs = (snapshot.settings.schedule.platformActivityLog ?? []).slice(
        0,
        stripAllMedia ? 40 : 80
      );
      return {
        ...snapshot,
        settings: {
          ...snapshot.settings,
          schedule: {
            ...snapshot.settings.schedule,
            pupilSubmissions: trimmedSubmissions,
            platformActivityLog: trimmedLogs,
          },
        },
      };
    };

    try {
      const pruned = buildPruned(false);
      localStorage.setItem(this.storageKey, JSON.stringify(pruned));
      localStorage.setItem(LAST_WRITE_TS_KEY, String(Date.now()));
      this.quotaWarning = isIndexedDbAvailable()
        ? 'Local quick-cache was compacted — full evidence snapshots and voice notes remain safely stored in IndexedDB.'
        : 'Local browser storage was nearly full — older work media was pruned safely. Use Settings → Download JSON Backup regularly.';
      // Keep full unpruned snapshot in memory/IndexedDB when IndexedDB is available
      return isIndexedDbAvailable() ? snapshot : pruned;
    } catch {
      try {
        const compact = buildPruned(true);
        localStorage.setItem(this.storageKey, JSON.stringify(compact));
        localStorage.setItem(LAST_WRITE_TS_KEY, String(Date.now()));
        this.quotaWarning = isIndexedDbAvailable()
          ? 'Quick-cache quota reached — full state with media is safely backed up in IndexedDB.'
          : 'Browser storage quota reached. Export a JSON backup or connect Cloud Sync.';
        return isIndexedDbAvailable() ? snapshot : compact;
      } catch {
        this.quotaWarning = isIndexedDbAvailable()
          ? 'Quick-cache quota reached — full state is safely backed up in IndexedDB.'
          : 'Browser storage quota reached. Changes stay active in memory — please export a JSON backup or connect Cloud Sync.';
        return snapshot;
      }
    }
  }
}
