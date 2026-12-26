import { AlertCircle, CheckCircle2, CloudUpload, RefreshCw, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { dataService, useCloudSyncStatus } from '../../services/dataService';
import { useOnlineStatus, usePendingOfflineQueueCount } from '../../services/domain';

/**
 * Calm, unobtrusive offline & low-bandwidth sync resilience banner.
 * Hidden during normal online operation; surfaces only when offline, when queued
 * edits are waiting to flush, when a cloud sync error needs retry, or briefly after manual sync.
 */
export function OfflineStatusBanner() {
  const isOnline = useOnlineStatus();
  const pendingCount = usePendingOfflineQueueCount();
  const cloudStatus = useCloudSyncStatus();
  const [manualSyncing, setManualSyncing] = useState(false);
  const [recentSyncNote, setRecentSyncNote] = useState<string | null>(null);

  const hasSyncError = Boolean(cloudStatus.error);
  const shouldShow =
    !isOnline || pendingCount > 0 || hasSyncError || manualSyncing || Boolean(recentSyncNote);

  if (!shouldShow) {
    return null;
  }

  const handleManualSync = async () => {
    if (!isOnline || manualSyncing) return;
    setManualSyncing(true);
    try {
      await dataService.synchroniseWebsiteNow('Manual Lab Sync');
      setRecentSyncNote('All queued lab updates are now synced.');
      window.setTimeout(() => setRecentSyncNote(null), 3500);
    } finally {
      setManualSyncing(false);
    }
  };

  const toneClass = !isOnline
    ? 'border-[#D98A16]/35 bg-[#FFFBEB] text-[#92400E]'
    : hasSyncError
      ? 'border-rose-300 bg-rose-50 text-rose-900'
      : recentSyncNote && pendingCount === 0
        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
        : 'border-[#2554D4]/25 bg-[#EEF4FF] text-[#1D44B2]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sticky top-0 z-[75] border-b px-4 py-2 text-xs sm:text-sm font-semibold ${toneClass}`}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2.5 text-center">
        {!isOnline ? (
          <>
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              Working offline — all marks and pupil evidence are safely stored in local IndexedDB
              {pendingCount > 0 ? (
                <span className="ml-1 font-mono tabular-nums">
                  ({pendingCount} {pendingCount === 1 ? 'update' : 'updates'} queued for sync)
                </span>
              ) : (
                ' and will sync automatically when school Wi-Fi returns.'
              )}
            </span>
          </>
        ) : hasSyncError ? (
          <>
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              Cloud sync paused — local changes are safely cached on this device
              {pendingCount > 0 && (
                <span className="ml-1 font-mono tabular-nums">({pendingCount} queued)</span>
              )}
              .
            </span>
          </>
        ) : recentSyncNote && pendingCount === 0 ? (
          <>
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{recentSyncNote}</span>
          </>
        ) : (
          <>
            <CloudUpload className="h-4 w-4 shrink-0" />
            <span>
              Back online —{' '}
              <span className="font-mono tabular-nums">{pendingCount}</span> queued{' '}
              {pendingCount === 1 ? 'change' : 'changes'} ready to sync.
            </span>
          </>
        )}

        {isOnline && (pendingCount > 0 || hasSyncError) && (
          <button
            type="button"
            onClick={handleManualSync}
            disabled={manualSyncing}
            className="inline-flex items-center gap-1 rounded-lg border border-current/25 bg-white/85 px-2.5 py-1 text-[11px] font-bold hover:bg-white disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${manualSyncing ? 'animate-spin' : ''}`} />
            {manualSyncing ? 'Syncing…' : 'Sync Now'}
          </button>
        )}
      </div>
    </div>
  );
}
