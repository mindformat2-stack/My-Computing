import { AlertTriangle, BookOpenCheck, CalendarX2, CheckCircle2, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import type { YearGroup } from '../../types/afl';
import {
  computeAttendanceAttainmentCorrelation,
  type CorrelationQuadrant,
} from '../../utils/finalEightFeaturesEngine';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_OPTIONS: Array<YearGroup | 'All KS2'> = [
  'All KS2',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
];

const QUADRANT_META: Record<
  Exclude<CorrelationQuadrant, 'unassessed'>,
  {
    label: string;
    shortDesc: string;
    cardClass: string;
    badgeClass: string;
    icon: typeof CalendarX2;
  }
> = {
  'attendance-gap': {
    label: 'Attendance Gap',
    shortDesc: 'Attendance <85% & Attainment <65% — assign Catch-Up Pack',
    cardClass: 'border-amber-300 bg-amber-50/70 text-amber-950',
    badgeClass: 'border-amber-300 bg-amber-100 text-amber-950',
    icon: CalendarX2,
  },
  'conceptual-gap': {
    label: 'Conceptual Gap',
    shortDesc: 'Good attendance (≥85%) & Attainment <65% — Guided Table support',
    cardClass: 'border-rose-300 bg-rose-50/70 text-rose-950',
    badgeClass: 'border-rose-300 bg-rose-100 text-rose-950',
    icon: AlertTriangle,
  },
  'resilient-strong': {
    label: 'Resilient Strong',
    shortDesc: 'Missed lessons yet Attainment ≥65% — check strand vocab',
    cardClass: 'border-blue-300 bg-strand-systems-tint text-strand-systems-deep',
    badgeClass: 'border-blue-300 bg-[#E0EAFF] text-strand-systems-deep',
    icon: Sparkles,
  },
  'on-track': {
    label: 'On-Track Mastery',
    shortDesc: 'Strong attendance & Attainment ≥65% — offer stretch challenge',
    cardClass: 'border-emerald-300 bg-emerald-50/70 text-emerald-950',
    badgeClass: 'border-emerald-300 bg-emerald-100 text-emerald-950',
    icon: CheckCircle2,
  },
};

export function AttendanceCorrelationPanel() {
  const db = useAfLDatabase();
  const [yearFilter, setYearFilter] = useState<YearGroup | 'All KS2'>('All KS2');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [quadrantFilter, setQuadrantFilter] = useState<CorrelationQuadrant | 'ALL'>('ALL');

  const classOptions = useMemo(() => {
    const names = Array.from(
      new Set(
        db.students
          .filter((s) => s.active && (yearFilter === 'All KS2' || s.yearGroup === yearFilter))
          .map((s) => s.className)
      )
    ).sort();
    return names;
  }, [db.students, yearFilter]);

  const effectiveClass =
    classFilter !== 'ALL' && !classOptions.includes(classFilter) ? 'ALL' : classFilter;

  const summary = useMemo(
    () =>
      computeAttendanceAttainmentCorrelation(db, {
        yearGroup: yearFilter,
        className: effectiveClass,
      }),
    [db, yearFilter, effectiveClass]
  );

  const visibleRows = useMemo(() => {
    const priorityOrder: Record<CorrelationQuadrant, number> = {
      'conceptual-gap': 0,
      'attendance-gap': 1,
      'resilient-strong': 2,
      'on-track': 3,
      unassessed: 4,
    };
    return summary.rows
      .filter((r) => quadrantFilter === 'ALL' || r.quadrant === quadrantFilter)
      .slice()
      .sort((a, b) => {
        const diff = priorityOrder[a.quadrant] - priorityOrder[b.quadrant];
        if (diff !== 0) return diff;
        return (a.attainmentPct ?? 999) - (b.attainmentPct ?? 999);
      });
  }, [summary.rows, quadrantFilter]);

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
            Diagnostic Intervention Matrix · Attendance vs. Attainment
          </span>
          <h3 className="mt-0.5 font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <BookOpenCheck className="h-5 w-5 text-strand-systems" />
            Attendance vs. Attainment Correlation Tracker
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Separates pupils who fell behind due to missed Computing lessons (Attendance Gap) from
            pupils attending regularly who need conceptual reteaching (Conceptual Gap).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrismSelect
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value as YearGroup | 'All KS2');
              setClassFilter('ALL');
            }}
            aria-label="Filter correlation by year group"
            className="text-xs"
          >
            {YEAR_OPTIONS.map((yg) => (
              <option key={yg} value={yg}>
                {yg}
              </option>
            ))}
          </PrismSelect>

          <PrismSelect
            value={effectiveClass}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter correlation by class"
            className="text-xs"
          >
            <option value="ALL">All Classes</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                Class {c}
              </option>
            ))}
          </PrismSelect>
        </div>
      </div>

      {/* 4 Clickable Quadrant Filter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(
          ['attendance-gap', 'conceptual-gap', 'resilient-strong', 'on-track'] as const
        ).map((qKey) => {
          const meta = QUADRANT_META[qKey];
          const Icon = meta.icon;
          const active = quadrantFilter === qKey;
          return (
            <button
              key={qKey}
              type="button"
              onClick={() => setQuadrantFilter(active ? 'ALL' : qKey)}
              className={`rounded-xl border p-3.5 text-left transition-all ${meta.cardClass} ${
                active ? 'ring-2 ring-strand-systems ring-offset-1' : 'hover:opacity-95'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wide">
                  {meta.label}
                </span>
                <Icon className="h-4 w-4 shrink-0" />
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                {summary.counts[qKey]}
              </div>
              <p className="mt-0.5 text-xs font-medium opacity-90">{meta.shortDesc}</p>
            </button>
          );
        })}
      </div>

      {/* Cohort Averages + Active Filter Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-canvas px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-semibold text-slate-700">
          <span>
            Cohort Avg Attendance:{' '}
            <strong className="font-mono text-ink-primary">{summary.avgAttendancePct}%</strong>
          </span>
          <span>
            Cohort Avg Attainment:{' '}
            <strong className="font-mono text-ink-primary">{summary.avgAttainmentPct}%</strong>
          </span>
          <span>
            Unassessed: <strong className="font-mono">{summary.counts.unassessed}</strong>
          </span>
        </div>
        {quadrantFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => setQuadrantFilter('ALL')}
            className="text-xs font-bold text-strand-systems hover:underline"
          >
            Show all quadrants ({summary.rows.length})
          </button>
        )}
      </div>

      {/* Pupil Diagnostic Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-canvas text-xs font-extrabold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-3.5 py-2.5">Pupil</th>
              <th className="px-3.5 py-2.5">Class</th>
              <th className="px-3.5 py-2.5 text-right">Attendance</th>
              <th className="px-3.5 py-2.5 text-right">Attainment</th>
              <th className="px-3.5 py-2.5">Diagnostic Quadrant</th>
              <th className="px-3.5 py-2.5">Recommended Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-500">
                  No pupils match the selected filter.
                </td>
              </tr>
            ) : (
              visibleRows.slice(0, 60).map((row) => {
                const meta =
                  row.quadrant === 'unassessed' ? null : QUADRANT_META[row.quadrant];
                return (
                  <tr key={row.student.code} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5 font-bold text-ink-primary">
                      {row.student.displayName}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-xs text-slate-600">
                      {row.student.className}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                      <span
                        className={
                          row.attendancePct < 85
                            ? 'font-bold text-amber-800'
                            : 'text-slate-700'
                        }
                      >
                        {row.attendancePct}%
                      </span>
                      {row.absentLessons > 0 && (
                        <span className="ml-1 text-xs text-slate-500">
                          ({row.absentLessons} abs)
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-bold">
                      {row.attainmentPct === null ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span
                          className={
                            row.attainmentPct < 65 ? 'text-rose-700' : 'text-emerald-700'
                          }
                        >
                          {row.attainmentPct}%
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      {meta ? (
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-extrabold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                          Unassessed
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-xs text-slate-700">
                      {row.recommendedAction}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {visibleRows.length > 60 && (
        <p className="text-xs font-semibold text-slate-500">
          Showing top 60 priority pupils out of {visibleRows.length}. Filter by Year Group or Class
          to inspect a specific cohort.
        </p>
      )}
    </section>
  );
}
