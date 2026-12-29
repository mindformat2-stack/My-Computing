import { AlertTriangle, Award } from 'lucide-react';
import { useMemo } from 'react';
import type { AfLDatabase, SchoolAchievementCode, SchoolEffortCode, TermId, YearGroup } from '../../types/afl';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
  SCHOOL_ACHIEVEMENT_SCALE,
  SCHOOL_EFFORT_SCALE,
} from '../../utils/schoolGradingSystem';
import { AchievementGradeBadge, EffortGradeBadge } from '../shared/SchoolGradingKeyTable';

interface OfficialGradingSummaryStripProps {
  db: AfLDatabase;
  yearFilter: 'All KS2' | YearGroup;
  termFilter: TermId | 'All Terms';
  allowedClasses?: readonly string[];
  onSelectPupil?: (studentCode: string) => void;
}

export function OfficialGradingSummaryStrip({
  db,
  yearFilter,
  termFilter,
  allowedClasses,
  onSelectPupil,
}: OfficialGradingSummaryStripProps) {
  const stats = useMemo(() => {
    const classSet =
      allowedClasses && allowedClasses.length > 0 ? new Set(allowedClasses) : null;
    const students = getVisibleSchoolStudents(db.students).filter(
      (s) =>
        (yearFilter === 'All KS2' || s.yearGroup === yearFilter) &&
        (!classSet || classSet.has(s.className))
    );

    const achCounts: Record<SchoolAchievementCode | 'Unassessed', number> = {
      M: 0,
      WD: 0,
      P: 0,
      C: 0,
      D: 0,
      Unassessed: 0,
    };
    const effCounts: Record<SchoolEffortCode, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    const watchlist: Array<{
      code: string;
      name: string;
      className: string;
      achievement: SchoolAchievementCode | 'Unassessed';
      effort: SchoolEffortCode;
      effortLabel: string;
    }> = [];

    for (const s of students) {
      const ach = resolvePupilTermAchievement({ db, studentCode: s.code, term: termFilter });
      const eff = resolvePupilTermEffort({ db, studentCode: s.code, term: termFilter });
      achCounts[ach.code] += 1;
      effCounts[eff.code] += 1;
      if (eff.code >= 4) {
        watchlist.push({
          code: s.code,
          name: s.displayName,
          className: s.className,
          achievement: ach.code,
          effort: eff.code,
          effortLabel: eff.label,
        });
      }
    }

    watchlist.sort((a, b) => b.effort - a.effort || a.className.localeCompare(b.className));
    return { total: students.length, achCounts, effCounts, watchlist };
  }, [db, yearFilter, termFilter, allowedClasses]);

  if (stats.total === 0) return null;
  const pct = (n: number) => Math.round((n / stats.total) * 100);

  return (
    <section
      aria-label="Official School Grading and Effort Summary"
      className="rounded-2xl border border-blue-200/80 dark:border-blue-800/70 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-4 hs-keep-together"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-strand-systems" />
          <h3 className="text-sm font-extrabold text-ink-primary">
            Official School Grading (M / WD / P / C / D) &amp; Effort (1–5)
          </h3>
        </div>
        <span className="text-xs font-semibold text-ink-secondary tabular-nums">
          {stats.total} {stats.total === 1 ? 'pupil' : 'pupils'} · {termFilter} · {yearFilter}
        </span>
      </div>

      {/* Achievement Distribution */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {SCHOOL_ACHIEVEMENT_SCALE.map((g) => {
          const count = stats.achCounts[g.code];
          return (
            <div
              key={g.code}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800/70 p-2.5 text-center"
            >
              <div className="flex justify-center">
                <AchievementGradeBadge code={g.code} />
              </div>
              <p className="mt-1.5 font-display text-lg font-extrabold text-ink-primary tabular-nums">
                {count}
                <span className="ml-1 text-xs font-semibold text-ink-secondary">
                  ({pct(count)}%)
                </span>
              </p>
              <p className="text-xs text-ink-secondary truncate" title={g.officialDescriptor}>
                {g.shortLabel}
              </p>
            </div>
          );
        })}
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/40 p-2.5 text-center">
          <span className="inline-flex rounded-full bg-slate-200 dark:bg-slate-700 px-2 py-0.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
            —
          </span>
          <p className="mt-1.5 font-display text-lg font-extrabold text-ink-primary tabular-nums">
            {stats.achCounts.Unassessed}
            <span className="ml-1 text-xs font-semibold text-ink-secondary">
              ({pct(stats.achCounts.Unassessed)}%)
            </span>
          </p>
          <p className="text-xs text-ink-secondary">Unassessed</p>
        </div>
      </div>

      {/* Effort Distribution */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
        <span className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary mr-1">
          Effort (1–5):
        </span>
        {SCHOOL_EFFORT_SCALE.map((e) => {
          const count = stats.effCounts[e.code];
          return (
            <span
              key={e.code}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-ink-primary tabular-nums"
            >
              <EffortGradeBadge code={e.code} />
              <span>
                {count} ({pct(count)}%)
              </span>
            </span>
          );
        })}
      </div>

      {/* Effort 4-5 Intervention Watchlist */}
      {stats.watchlist.length > 0 && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-amber-900 dark:text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Effort 4–5 Intervention Watchlist ({stats.watchlist.length}{' '}
              {stats.watchlist.length === 1 ? 'pupil' : 'pupils'})
            </span>
            <span className="text-xs font-semibold opacity-80">
              Inconsistent or Rarely Satisfies
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {stats.watchlist.slice(0, 18).map((p) =>
              onSelectPupil ? (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => onSelectPupil(p.code)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                >
                  <span>{p.name}</span>
                  <span className="font-mono text-amber-800 dark:text-amber-300">
                    ({p.className} · E{p.effort})
                  </span>
                </button>
              ) : (
                <span
                  key={p.code}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-800 dark:text-slate-100"
                >
                  <span>{p.name}</span>
                  <span className="font-mono text-amber-800 dark:text-amber-300">
                    ({p.className} · E{p.effort})
                  </span>
                </span>
              )
            )}
            {stats.watchlist.length > 18 && (
              <span className="inline-flex items-center px-2 py-1 text-xs font-bold text-amber-900 dark:text-amber-200">
                +{stats.watchlist.length - 18} more
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
