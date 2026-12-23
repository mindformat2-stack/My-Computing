import type { AfLDatabase } from '../../types/afl';

/**
 * High-level browser persistence adapter for AfLDatabase.
 * Encapsulates debounced writes, beforeunload/pagehide synchronous flush,
 * and automatic QuotaExceededError pruning so domain logic stays storage-agnostic.
 */
export class LocalPersistenceAdapter {
  private readonly storageKey: string;
  private readonly debounceMs: number;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  private unloadFlushWired = false;
  private latestSnapshot: AfLDatabase | null = null;
  private quotaWarning: string | null = null;

  constructor(storageKey: string, debounceMs = 300) {
    this.storageKey = storageKey;
    this.debounceMs = debounceMs;
  }

  public getQuotaWarning(): string | null {
    return this.quotaWarning;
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
    if (typeof localStorage === 'undefined') return snapshot;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(snapshot));
      this.quotaWarning = null;
      return snapshot;
    } catch {
      return this.pruneAndRetry(snapshot);
    }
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
    try {
      const trimmedSubmissions = (snapshot.settings.schedule.pupilSubmissions ?? []).map(
        (sub, idx) => (idx >= 25 && sub.snapshotDataUrl ? { ...sub, snapshotDataUrl: undefined } : sub)
      );
      const trimmedLogs = (snapshot.settings.schedule.platformActivityLog ?? []).slice(0, 80);
      const pruned: AfLDatabase = {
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
      this.latestSnapshot = pruned;
      localStorage.setItem(this.storageKey, JSON.stringify(pruned));
      this.quotaWarning =
        'Local browser storage was nearly full — older work snapshots were pruned safely. Use Settings → Download JSON Backup regularly.';
      return pruned;
    } catch {
      this.quotaWarning =
        'Browser storage quota reached. Changes stay active in memory — please export a JSON backup or connect Cloud Sync.';
      return snapshot;
    }
  }
}
