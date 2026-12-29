import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { RecycleBinItemType } from '../../types/afl';

const TYPE_LABELS: Record<RecycleBinItemType, { label: string; cls: string }> = {
  lesson: { label: 'Lesson', cls: 'bg-blue-50 text-strand-systems-deep border-blue-200' },
  resource: { label: 'Resource', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
  homework: { label: 'Homework', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  showcase: { label: 'Showcase', cls: 'bg-purple-50 text-purple-900 border-purple-200' },
  student: { label: 'Student', cls: 'bg-slate-100 text-slate-800 border-slate-200' },
};

export function RecycleBinPanel() {
  const db = useAfLDatabase();
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmPurgeId, setConfirmPurgeId] = useState<string | null>(null);

  const items = useMemo(() => {
    const now = Date.now();
    return (db.settings.schedule.recycleBin ?? [])
      .filter((entry) => Date.parse(entry.expiresAt) > now)
      .sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt));
  }, [db.settings.schedule.recycleBin]);

  const handleRestore = (id: string, title: string) => {
    const ok = dataService.restoreFromRecycleBin(id);
    if (ok) {
      setNotice(`Restored "${title}" back into your active school workspace.`);
      window.setTimeout(() => setNotice(null), 3500);
    }
  };

  const handlePurge = (id: string, title: string) => {
    dataService.purgeRecycleBinItem(id);
    setConfirmPurgeId(null);
    setNotice(`Permanently removed "${title}" from the recovery bin.`);
    window.setTimeout(() => setNotice(null), 3500);
  };

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-media-deep">
            Safeguard Against Accidental Deletion · 30-Day Retention
          </p>
          <h3 className="font-display text-base font-extrabold text-ink-primary flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-strand-media" />
            30-Day Trash &amp; Undo Recovery Bin ({items.length})
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Deleted lessons, uploaded resources, homework assignments, and showcase items are held here safely for 30 days so you can restore them in one click.
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {notice}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-canvas p-6 text-center text-xs font-semibold text-slate-500">
          Your 30-day recovery bin is empty. Any deleted lessons, resources, or homework will appear here automatically.
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((entry) => {
            const meta = TYPE_LABELS[entry.itemType] ?? TYPE_LABELS.resource;
            const daysLeft = Math.max(
              1,
              Math.ceil((Date.parse(entry.expiresAt) - Date.now()) / (1000 * 60 * 60 * 24))
            );
            return (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-md border px-2 py-0.5 text-xs font-extrabold ${meta.cls}`}>
                      {meta.label}
                    </span>
                    <span className="font-display text-sm font-extrabold text-ink-primary truncate">
                      {entry.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {entry.subtitle && <span>{entry.subtitle} ·</span>}
                    <span>Deleted by {entry.deletedBy}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                      <Clock className="h-3 w-3" />
                      {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRestore(entry.id, entry.label)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </button>
                  {confirmPurgeId === entry.id ? (
                    <button
                      type="button"
                      onClick={() => handlePurge(entry.id, entry.label)}
                      className="inline-flex items-center gap-1 rounded-lg bg-strand-media px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-media-deep"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Confirm Permanent Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmPurgeId(entry.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-strand-media-tint px-2.5 py-1.5 text-xs font-bold text-strand-media-deep hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Forever
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
