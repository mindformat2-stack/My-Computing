import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  Info,
  ShieldAlert,
  TrendingDown,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import {
  computeEarlyWarningRadar,
  type RadarCategory,
  type RadarSeverity,
} from '../../utils/schoolIntelligenceEngine';

interface EarlyWarningRadarPanelProps {
  selectedClass?: string;
  onOpenStudentProfile?: (studentCode: string) => void;
  onNavigateTab?: (tab: string) => void;
}

const SEVERITY_STYLE: Record<
  RadarSeverity,
  { card: string; badge: string; label: string; icon: typeof AlertOctagon }
> = {
  high: {
    card: 'border-red-200 bg-strand-media-tint/75',
    badge: 'bg-strand-media text-white',
    label: 'High Priority',
    icon: AlertOctagon,
  },
  medium: {
    card: 'border-amber-200 bg-amber-50/75',
    badge: 'bg-strand-data text-slate-950',
    label: 'Watchlist',
    icon: AlertTriangle,
  },
  info: {
    card: 'border-blue-200 bg-strand-systems-tint/70',
    badge: 'bg-strand-systems text-white',
    label: 'Heads-Up',
    icon: Info,
  },
};

const CATEGORY_META: Record<RadarCategory, { label: string; icon: typeof TrendingDown }> = {
  attainment: { label: 'Attainment', icon: TrendingDown },
  attendance: { label: 'Catch-Up', icon: UserCheck },
  homework: { label: 'Homework', icon: BookOpen },
  hardware: { label: 'Lab Hardware', icon: Cpu },
};

export function EarlyWarningRadarPanel({
  selectedClass,
  onOpenStudentProfile,
  onNavigateTab,
}: EarlyWarningRadarPanelProps) {
  const db = useAfLDatabase();
  const [scope, setScope] = useState<'class' | 'school'>(selectedClass ? 'class' : 'school');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RadarCategory>('all');

  const signals = useMemo(() => {
    const raw = computeEarlyWarningRadar(db, scope === 'class' ? selectedClass : undefined);
    if (categoryFilter === 'all') return raw;
    return raw.filter((s) => s.category === categoryFilter);
  }, [db, scope, selectedClass, categoryFilter]);

  const highCount = signals.filter((s) => s.severity === 'high').length;
  const medCount = signals.filter((s) => s.severity === 'medium').length;

  return (
    <section className="studio-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-media-deep">
            Proactive Intervention Radar · Live Diagnostics
          </p>
          <h3 className="font-display text-base font-extrabold text-ink-primary flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-strand-media" />
            Early-Warning &amp; Support Radar
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Automatically spots consecutive low quizzes, zero-green streaks, pending absentee catch-ups, overdue homework, and open lab PC faults.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {selectedClass && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setScope('class')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  scope === 'class' ? 'bg-white text-strand-systems-deep shadow-xs' : 'text-slate-600'
                }`}
              >
                Class {selectedClass}
              </button>
              <button
                type="button"
                onClick={() => setScope('school')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  scope === 'school' ? 'bg-white text-strand-systems-deep shadow-xs' : 'text-slate-600'
                }`}
              >
                Whole KS2
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'attainment', 'attendance', 'homework', 'hardware'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                categoryFilter === cat
                  ? 'border-strand-systems-deep bg-strand-systems text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat === 'all' ? 'All Signals' : CATEGORY_META[cat].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="rounded-md bg-strand-media-tint px-2 py-0.5 text-strand-media-deep border border-red-200">
            {highCount} High
          </span>
          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-900 border border-amber-200">
            {medCount} Watchlist
          </span>
        </div>
      </div>

      {signals.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-strand-programming" />
          <span>
            All clear! No early-warning flags detected for{' '}
            {scope === 'class' && selectedClass ? `Class ${selectedClass}` : 'KS2'}.
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {signals.slice(0, 12).map((sig) => {
            const sev = SEVERITY_STYLE[sig.severity];
            const SevIcon = sev.icon;
            const cat = CATEGORY_META[sig.category];
            const CatIcon = cat.icon;
            return (
              <div
                key={sig.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${sev.card}`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider ${sev.badge}`}
                    >
                      <SevIcon className="h-3 w-3" />
                      {sev.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white/80 px-2 py-0.5 text-xs font-bold text-slate-700 border border-slate-200">
                      <CatIcon className="h-3 w-3" />
                      {cat.label}
                    </span>
                  </div>
                  <div className="font-display text-xs font-extrabold text-ink-primary">
                    {sig.title}
                  </div>
                  <p className="text-xs text-slate-700 leading-snug">{sig.detail}</p>
                  <p className="text-xs font-semibold text-strand-systems-deep leading-snug">
                    Next step: {sig.recommendedAction}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  {sig.studentCode && onOpenStudentProfile && (
                    <button
                      type="button"
                      onClick={() => onOpenStudentProfile(sig.studentCode!)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-50"
                    >
                      Open Pupil Profile →
                    </button>
                  )}
                  {sig.category === 'hardware' && onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('controls')}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-extrabold text-slate-800 hover:bg-slate-50"
                    >
                      Open Lab Faults →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {signals.length > 12 && (
        <p className="text-xs font-semibold text-slate-500">
          Showing top 12 priority signals out of {signals.length} total. Use category filters above to drill down.
        </p>
      )}
    </section>
  );
}
