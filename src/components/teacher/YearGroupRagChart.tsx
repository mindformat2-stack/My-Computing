import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import { BarChart3 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAfLDatabase } from '../../services/dataService';
import type { YearGroup } from '../../types/afl';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

type MetricMode = 'percent' | 'count';
type SnapshotMode = 'current' | 'initial';

interface YearGroupChartRow {
  yearGroup: YearGroup;
  pupilsTotal: number;
  pupilsRated: number;
  totalRatings: number;
  greenCount: number;
  amberCount: number;
  redCount: number;
  verifiedGreenCount: number;
  greenPct: number;
  amberPct: number;
  redPct: number;
}

interface YearGroupRagChartProps {
  /** Term filter such as 'All Terms', 'Term 1', 'Term 2', 'Term 3' */
  termFilter?: string;
  /** Optional selected year group highlight */
  highlightedYear?: 'All Years' | 'All KS2' | YearGroup;
  /** Optional callback when a teacher clicks a Year Group bar */
  onSelectYearGroup?: (yearGroup: YearGroup) => void;
  /** Compact variant for embedding inside the printable SLT A4 report */
  embeddedInReport?: boolean;
}

interface CustomTooltipPayloadItem {
  payload?: YearGroupChartRow;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  metricMode: MetricMode;
  snapshotMode: SnapshotMode;
}

function RagChartTooltip({ active, payload, metricMode, snapshotMode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }

  const row = payload[0].payload;

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-lg backdrop-blur-xs text-xs min-w-[220px]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
        <span className="font-display text-sm font-extrabold text-slate-900">
          {row.yearGroup}
        </span>
        <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
          {row.totalRatings} rating{row.totalRatings === 1 ? '' : 's'}
        </span>
      </div>

      <div className="mt-2.5 space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-strand-programming" aria-hidden="true" />
            Green (Got it!)
          </span>
          <span className="font-mono font-bold text-strand-programming-deep">
            {metricMode === 'percent'
              ? `${row.greenPct}% (${row.greenCount})`
              : `${row.greenCount} (${row.greenPct}%)`}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-strand-data" aria-hidden="true" />
            Amber (Getting there)
          </span>
          <span className="font-mono font-bold text-strand-data-deep">
            {metricMode === 'percent'
              ? `${row.amberPct}% (${row.amberCount})`
              : `${row.amberCount} (${row.amberPct}%)`}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-strand-media" aria-hidden="true" />
            Red (Need help)
          </span>
          <span className="font-mono font-bold text-strand-media-deep">
            {metricMode === 'percent'
              ? `${row.redPct}% (${row.redCount})`
              : `${row.redCount} (${row.redPct}%)`}
          </span>
        </div>
      </div>

      <div className="mt-2.5 border-t border-slate-100 pt-2 flex items-center justify-between gap-3 text-xs text-slate-500 tabular-nums">
        <span>
          {row.pupilsRated} / {row.pupilsTotal} pupils rated
        </span>
        {snapshotMode === 'current' && (
          <span className="font-semibold text-strand-data-deep">
            {row.verifiedGreenCount} Verified
          </span>
        )}
      </div>
    </div>
  );
}

export function YearGroupRagChart({
  termFilter = 'All Terms',
  highlightedYear,
  onSelectYearGroup,
  embeddedInReport = false,
}: YearGroupRagChartProps) {
  const db = useAfLDatabase();
  const [metricMode, setMetricMode] = useState<MetricMode>('percent');
  const [snapshotMode, setSnapshotMode] = useState<SnapshotMode>('current');

  const chartStats = useMemo(() => {
    const activeStudents = getVisibleSchoolStudents(db.students);
    const studentYearByCode = new Map<string, YearGroup>();
    const totalPupilsByYear: Record<YearGroup, number> = {
      'Year 3': 0,
      'Year 4': 0,
      'Year 5': 0,
      'Year 6': 0,
    };

    for (const s of activeStudents) {
      studentYearByCode.set(s.code, s.yearGroup);
      totalPupilsByYear[s.yearGroup] += 1;
    }

    const allowedUnitIds = new Set(
      db.units
        .filter((u) => !u.isArchived && (termFilter === 'All Terms' || u.term === termFilter))
        .map((u) => u.id)
    );

    const rows: YearGroupChartRow[] = YEAR_GROUPS.map((yg) => {
      const yearAssessments = db.assessments.filter((a) => {
        if (a.absent) return false;
        if (!allowedUnitIds.has(a.unitId)) return false;
        return studentYearByCode.get(a.studentCode) === yg;
      });

      const ratedPupils = new Set(yearAssessments.map((a) => a.studentCode));

      let greenCount = 0;
      let amberCount = 0;
      let redCount = 0;
      let verifiedGreenCount = 0;

      for (const a of yearAssessments) {
        const rating = snapshotMode === 'current' ? a.currentRating : a.initialRating;
        if (rating === 'green') greenCount += 1;
        else if (rating === 'amber') amberCount += 1;
        else if (rating === 'red') redCount += 1;
        if (a.verifiedGreen) verifiedGreenCount += 1;
      }

      const totalRatings = greenCount + amberCount + redCount;
      const greenPct = totalRatings > 0 ? Math.round((greenCount / totalRatings) * 100) : 0;
      const amberPct = totalRatings > 0 ? Math.round((amberCount / totalRatings) * 100) : 0;
      const redPct = totalRatings > 0 ? Math.max(0, 100 - greenPct - amberPct) : 0;

      return {
        yearGroup: yg,
        pupilsTotal: totalPupilsByYear[yg],
        pupilsRated: ratedPupils.size,
        totalRatings,
        greenCount,
        amberCount,
        redCount,
        verifiedGreenCount,
        greenPct,
        amberPct,
        redPct,
      };
    });

    const ks2Green = rows.reduce((sum, r) => sum + r.greenCount, 0);
    const ks2Amber = rows.reduce((sum, r) => sum + r.amberCount, 0);
    const ks2Red = rows.reduce((sum, r) => sum + r.redCount, 0);
    const ks2Verified = rows.reduce((sum, r) => sum + r.verifiedGreenCount, 0);
    const ks2Total = ks2Green + ks2Amber + ks2Red;

    return {
      rows,
      ks2Total,
      ks2Green,
      ks2Amber,
      ks2Red,
      ks2Verified,
      ks2GreenPct: ks2Total > 0 ? Math.round((ks2Green / ks2Total) * 100) : 0,
      ks2AmberPct: ks2Total > 0 ? Math.round((ks2Amber / ks2Total) * 100) : 0,
      ks2RedPct: ks2Total > 0 ? Math.round((ks2Red / ks2Total) * 100) : 0,
    };
  }, [db.students, db.units, db.assessments, termFilter, snapshotMode]);

  const wrapperClass = embeddedInReport
    ? 'rounded-2xl border border-slate-200 bg-slate-50/40 p-5 space-y-5'
    : 'studio-card p-6 space-y-5 no-print';

  return (
    <section className={wrapperClass} aria-label="RAG self-assessment distribution by year group">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-strand-systems">
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span>AfL Confidence Distribution · {termFilter}</span>
          </div>
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            RAG Self-Assessment Distribution Across Year Groups
          </h2>
          <p className="text-xs text-slate-500">
            Compares pupil confidence ratings (Green, Amber, Red) across Years 3–6, excluding absent records.
            {onSelectYearGroup && !embeddedInReport && ' Click any year bar to filter the roster below.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          {/* Current vs Initial RAG Toggle */}
          <div className="inline-flex gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setSnapshotMode('current')}
              className={`rounded-lg border px-2.5 py-1 font-bold transition-colors whitespace-nowrap ${
                snapshotMode === 'current'
                  ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems hover:bg-strand-systems-tint'
              }`}
            >
              Current RAG
            </button>
            <button
              type="button"
              onClick={() => setSnapshotMode('initial')}
              className={`rounded-lg border px-2.5 py-1 font-bold transition-colors whitespace-nowrap ${
                snapshotMode === 'initial'
                  ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems hover:bg-strand-systems-tint'
              }`}
            >
              Initial RAG
            </button>
          </div>

          {/* Percentage vs Raw Count Toggle */}
          <div className="inline-flex gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setMetricMode('percent')}
              className={`rounded-lg border px-2.5 py-1 font-bold transition-colors whitespace-nowrap ${
                metricMode === 'percent'
                  ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems hover:bg-strand-systems-tint'
              }`}
            >
              % Share
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('count')}
              className={`rounded-lg border px-2.5 py-1 font-bold transition-colors whitespace-nowrap ${
                metricMode === 'count'
                  ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems hover:bg-strand-systems-tint'
              }`}
            >
              Ratings Count
            </button>
          </div>
        </div>
      </div>

      {/* Whole-School Totals Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
        <div className="rounded-xl border border-strand-programming/35 bg-strand-programming-tint px-3.5 py-2.5">
          <div className="text-xs font-semibold text-strand-programming-deep">Green (Got it!)</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-xl font-extrabold text-strand-programming-deep">
              {chartStats.ks2GreenPct}%
            </span>
            <span className="font-mono text-xs text-strand-programming">{chartStats.ks2Green} ratings</span>
          </div>
        </div>
        <div className="rounded-xl border border-strand-data/35 bg-strand-data-tint px-3.5 py-2.5">
          <div className="text-xs font-semibold text-strand-data-deep">Amber (Getting there)</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-xl font-extrabold text-strand-data-deep">
              {chartStats.ks2AmberPct}%
            </span>
            <span className="font-mono text-xs text-strand-data-deep">{chartStats.ks2Amber} ratings</span>
          </div>
        </div>
        <div className="rounded-xl border border-strand-media/35 bg-strand-media-tint px-3.5 py-2.5">
          <div className="text-xs font-semibold text-strand-media-deep">Red (Need help)</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-xl font-extrabold text-strand-media-deep">
              {chartStats.ks2RedPct}%
            </span>
            <span className="font-mono text-xs text-strand-media">{chartStats.ks2Red} ratings</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
          <div className="text-xs font-semibold text-slate-600">Total Ratings Logged</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-xl font-extrabold text-slate-900">
              {chartStats.ks2Total}
            </span>
            <span className="font-mono text-xs text-strand-data-deep">
              {chartStats.ks2Verified} Verified
            </span>
          </div>
        </div>
      </div>

      {/* Recharts Stacked Bar Visualisation */}
      {chartStats.ks2Total === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center text-sm text-slate-500">
          No RAG self-assessment ratings recorded for <strong>{termFilter}</strong> yet. Ratings will appear here automatically as pupils complete their weekly check-ins.
        </div>
      ) : (
        <div className="w-full h-[290px] sm:h-[310px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartStats.rows}
              margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
              barCategoryGap="26%"
              onClick={(state) => {
                if (
                  onSelectYearGroup &&
                  state &&
                  typeof state.activeLabel === 'string' &&
                  YEAR_GROUPS.includes(state.activeLabel as YearGroup)
                ) {
                  onSelectYearGroup(state.activeLabel as YearGroup);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="yearGroup"
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
                tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                domain={metricMode === 'percent' ? [0, 100] : ['auto', 'auto']}
                tickFormatter={(val) => (metricMode === 'percent' ? `${val}%` : `${val}`)}
                tick={{ fill: '#64748b', fontSize: 11 }}
                width={42}
              />
              <Tooltip
                cursor={{ fill: 'rgba(37, 84, 212, 0.06)' }}
                content={
                  <RagChartTooltip metricMode={metricMode} snapshotMode={snapshotMode} />
                }
              />
              <Legend
                verticalAlign="top"
                align="right"
                height={32}
                iconType="circle"
                iconSize={9}
                wrapperStyle={{ fontSize: '12px', fontWeight: 600 }}
              />
              <Bar
                dataKey={metricMode === 'percent' ? 'greenPct' : 'greenCount'}
                name="Green (I've got it!)"
                stackId="rag"
                fill="#0F8B6D"
                maxBarSize={68}
                className={onSelectYearGroup ? 'cursor-pointer' : undefined}
              />
              <Bar
                dataKey={metricMode === 'percent' ? 'amberPct' : 'amberCount'}
                name="Amber (Getting there)"
                stackId="rag"
                fill="#D98A16"
                maxBarSize={68}
                className={onSelectYearGroup ? 'cursor-pointer' : undefined}
              />
              <Bar
                dataKey={metricMode === 'percent' ? 'redPct' : 'redCount'}
                name="Red (Need help)"
                stackId="rag"
                fill="#E04E32"
                radius={[6, 6, 0, 0]}
                maxBarSize={68}
                className={onSelectYearGroup ? 'cursor-pointer' : undefined}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Compact Per-Year Breakdown Footer Pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 border-t border-slate-100 pt-4 text-xs tabular-nums">
        {chartStats.rows.map((row) => {
          const isHighlighted = highlightedYear === row.yearGroup;
          return (
            <button
              key={row.yearGroup}
              type="button"
              disabled={!onSelectYearGroup}
              onClick={() => onSelectYearGroup?.(row.yearGroup)}
              className={`rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                isHighlighted
                  ? 'border-strand-systems bg-strand-systems-tint shadow-xs'
                  : 'border-slate-300 bg-slate-50 hover:border-strand-systems hover:bg-strand-systems-tint/60'
              } ${onSelectYearGroup ? 'cursor-pointer' : 'cursor-default'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-slate-900">{row.yearGroup}</span>
                <span className="font-mono text-xs text-slate-500">
                  {row.pupilsRated}/{row.pupilsTotal}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono text-xs font-semibold">
                <span className="text-strand-programming-deep">{row.greenPct}%G</span>
                <span className="text-strand-data-deep">{row.amberPct}%A</span>
                <span className="text-strand-media-deep">{row.redPct}%R</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
