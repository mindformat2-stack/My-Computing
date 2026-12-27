import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import { Layers } from 'lucide-react';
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
import type { Unit, YearGroup } from '../../types/afl';

type MetricMode = 'percent' | 'count';
type SnapshotMode = 'current' | 'initial';

export type CanonicalComputingStrand =
  | 'Computing Systems & Networks'
  | 'Creating Media'
  | 'Programming'
  | 'Data & Information';

interface StrandDefinition {
  id: CanonicalComputingStrand;
  shortLabel: string;
  accentHex: string;
  surfaceTint: string;
  sublabel: string;
}

const COMPUTING_STRANDS: StrandDefinition[] = [
  {
    id: 'Computing Systems & Networks',
    shortLabel: 'Systems & Networks',
    accentHex: '#2554D4',
    surfaceTint: 'rgba(37, 84, 212, 0.06)',
    sublabel: 'Devices, networks & the internet',
  },
  {
    id: 'Creating Media',
    shortLabel: 'Creating Media',
    accentHex: '#E04E32',
    surfaceTint: 'rgba(224, 78, 50, 0.06)',
    sublabel: 'Audio, video, vector & web design',
  },
  {
    id: 'Programming',
    shortLabel: 'Programming',
    accentHex: '#0F8B6D',
    surfaceTint: 'rgba(15, 139, 109, 0.06)',
    sublabel: 'Programming A & B (Scratch, Logo, micro:bit)',
  },
  {
    id: 'Data & Information',
    shortLabel: 'Data & Information',
    accentHex: '#D98A16',
    surfaceTint: 'rgba(217, 138, 22, 0.06)',
    sublabel: 'Branching databases, logging & spreadsheets',
  },
];

function resolveCanonicalStrand(unit: Unit): CanonicalComputingStrand {
  const raw = (unit.strand ?? '').toLowerCase();
  if (raw.includes('system') || raw.includes('network')) {
    return 'Computing Systems & Networks';
  }
  if (raw.includes('media')) {
    return 'Creating Media';
  }
  if (raw.includes('program')) {
    return 'Programming';
  }
  if (raw.includes('data') || raw.includes('information')) {
    return 'Data & Information';
  }

  // Fallback inference from title for any custom teacher-created unit
  const title = unit.title.toLowerCase();
  if (title.includes('network') || title.includes('internet') || title.includes('system') || title.includes('digital')) {
    return 'Computing Systems & Networks';
  }
  if (title.includes('data') || title.includes('spreadsheet') || title.includes('database') || title.includes('logging')) {
    return 'Data & Information';
  }
  if (
    title.includes('scratch') ||
    title.includes('program') ||
    title.includes('coding') ||
    title.includes('algorithm') ||
    title.includes('repetition') ||
    title.includes('selection') ||
    title.includes('variable') ||
    title.includes('sensing')
  ) {
    return 'Programming';
  }
  return 'Creating Media';
}

interface StrandChartRow {
  strand: CanonicalComputingStrand;
  shortLabel: string;
  accentHex: string;
  surfaceTint: string;
  sublabel: string;
  unitCount: number;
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

interface StrandRagBreakdownChartProps {
  /** Term filter such as 'All Terms', 'Term 1', 'Term 2', 'Term 3' */
  termFilter?: string;
  /** Year group filter such as 'All Years', 'All KS2', or 'Year 3'..'Year 6' */
  yearFilter?: 'All Years' | 'All KS2' | YearGroup;
  /** Optional class filter such as 'All Classes' or '3B' */
  classFilter?: string;
  /** Compact variant for embedding inside printable SLT reports */
  embeddedInReport?: boolean;
}

interface CustomTooltipPayloadItem {
  payload?: StrandChartRow;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  metricMode: MetricMode;
  snapshotMode: SnapshotMode;
}

function StrandRagTooltip({ active, payload, metricMode, snapshotMode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }

  const row = payload[0].payload;

  return (
    <div className="min-w-[244px] rounded-xl border border-slate-200 bg-white/95 p-3.5 text-xs shadow-lg backdrop-blur-xs">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-xs"
              style={{ backgroundColor: row.accentHex }}
              aria-hidden="true"
            />
            <span className="font-display text-sm font-extrabold text-slate-900 leading-tight">
              {row.strand}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{row.sublabel}</p>
        </div>
        <span className="shrink-0 font-mono text-xs font-semibold text-slate-500 tabular-nums">
          {row.totalRatings} rating{row.totalRatings === 1 ? '' : 's'}
        </span>
      </div>

      {row.totalRatings === 0 ? (
        <p className="mt-2.5 text-xs text-slate-500">
          No ratings recorded for this strand in the selected filter.
        </p>
      ) : (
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
      )}

      <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-slate-100 pt-2 text-xs text-slate-500 tabular-nums">
        <span>
          {row.pupilsRated} pupil{row.pupilsRated === 1 ? '' : 's'} · {row.unitCount} unit
          {row.unitCount === 1 ? '' : 's'}
        </span>
        {snapshotMode === 'current' && row.totalRatings > 0 && (
          <span className="font-semibold text-strand-data-deep">{row.verifiedGreenCount} Verified</span>
        )}
      </div>
    </div>
  );
}

export function StrandRagBreakdownChart({
  termFilter = 'All Terms',
  yearFilter = 'All Years',
  classFilter = 'All Classes',
  embeddedInReport = false,
}: StrandRagBreakdownChartProps) {
  const db = useAfLDatabase();
  const [metricMode, setMetricMode] = useState<MetricMode>('percent');
  const [snapshotMode, setSnapshotMode] = useState<SnapshotMode>('current');
  const [scopeMode, setScopeMode] = useState<'filtered' | 'all'>('filtered');

  const normalizedClassFilter = classFilter && classFilter.trim() ? classFilter : 'All Classes';
  const hasNarrowFilter =
    termFilter !== 'All Terms' ||
    (yearFilter !== 'All Years' && yearFilter !== 'All KS2') ||
    normalizedClassFilter !== 'All Classes';

  const effectiveTerm = scopeMode === 'all' ? 'All Terms' : termFilter;
  const effectiveYear = scopeMode === 'all' ? 'All Years' : yearFilter;
  const effectiveClass = scopeMode === 'all' ? 'All Classes' : normalizedClassFilter;

  const scopeLabel = useMemo(() => {
    const parts: string[] = [];
    if (effectiveYear && effectiveYear !== 'All Years' && effectiveYear !== 'All KS2') {
      parts.push(effectiveYear);
    } else {
      parts.push('All KS2');
    }
    if (effectiveClass && effectiveClass !== 'All Classes') {
      parts.push(`Class ${effectiveClass}`);
    }
    parts.push(effectiveTerm);
    return parts.join(' · ');
  }, [effectiveYear, effectiveClass, effectiveTerm]);

  const strandStats = useMemo(() => {
    const allowedStudentCodes = new Set(
      getVisibleSchoolStudents(db.students)
        .filter((s) => {
          if (!s.active) return false;
          if (
            effectiveYear !== 'All Years' &&
            effectiveYear !== 'All KS2' &&
            s.yearGroup !== effectiveYear
          ) {
            return false;
          }
          if (effectiveClass !== 'All Classes' && s.className !== effectiveClass) {
            return false;
          }
          return true;
        })
        .map((s) => s.code)
    );

    const unitStrandById = new Map<string, CanonicalComputingStrand>();
    const unitCountByStrand: Record<CanonicalComputingStrand, number> = {
      'Computing Systems & Networks': 0,
      'Creating Media': 0,
      Programming: 0,
      'Data & Information': 0,
    };

    for (const unit of db.units) {
      if (unit.isArchived) continue;
      if (effectiveTerm !== 'All Terms' && unit.term !== effectiveTerm) continue;
      if (
        effectiveYear !== 'All Years' &&
        effectiveYear !== 'All KS2' &&
        unit.yearGroup !== effectiveYear
      ) {
        continue;
      }
      const canonical = resolveCanonicalStrand(unit);
      unitStrandById.set(unit.id, canonical);
      unitCountByStrand[canonical] += 1;
    }

    const buckets: Record<
      CanonicalComputingStrand,
      {
        greenCount: number;
        amberCount: number;
        redCount: number;
        verifiedGreenCount: number;
        pupils: Set<string>;
      }
    > = {
      'Computing Systems & Networks': {
        greenCount: 0,
        amberCount: 0,
        redCount: 0,
        verifiedGreenCount: 0,
        pupils: new Set(),
      },
      'Creating Media': {
        greenCount: 0,
        amberCount: 0,
        redCount: 0,
        verifiedGreenCount: 0,
        pupils: new Set(),
      },
      Programming: {
        greenCount: 0,
        amberCount: 0,
        redCount: 0,
        verifiedGreenCount: 0,
        pupils: new Set(),
      },
      'Data & Information': {
        greenCount: 0,
        amberCount: 0,
        redCount: 0,
        verifiedGreenCount: 0,
        pupils: new Set(),
      },
    };

    for (const a of db.assessments) {
      if (a.absent) continue;
      if (!allowedStudentCodes.has(a.studentCode)) continue;
      const strand = unitStrandById.get(a.unitId);
      if (!strand) continue;

      const bucket = buckets[strand];
      bucket.pupils.add(a.studentCode);

      const rating = snapshotMode === 'current' ? a.currentRating : a.initialRating;
      if (rating === 'green') bucket.greenCount += 1;
      else if (rating === 'amber') bucket.amberCount += 1;
      else if (rating === 'red') bucket.redCount += 1;
      if (a.verifiedGreen) bucket.verifiedGreenCount += 1;
    }

    const rows: StrandChartRow[] = COMPUTING_STRANDS.map((def) => {
      const b = buckets[def.id];
      const totalRatings = b.greenCount + b.amberCount + b.redCount;
      const greenPct = totalRatings > 0 ? Math.round((b.greenCount / totalRatings) * 100) : 0;
      const amberPct = totalRatings > 0 ? Math.round((b.amberCount / totalRatings) * 100) : 0;
      const redPct = totalRatings > 0 ? Math.max(0, 100 - greenPct - amberPct) : 0;

      return {
        strand: def.id,
        shortLabel: def.shortLabel,
        accentHex: def.accentHex,
        surfaceTint: def.surfaceTint,
        sublabel: def.sublabel,
        unitCount: unitCountByStrand[def.id],
        pupilsRated: b.pupils.size,
        totalRatings,
        greenCount: b.greenCount,
        amberCount: b.amberCount,
        redCount: b.redCount,
        verifiedGreenCount: b.verifiedGreenCount,
        greenPct,
        amberPct,
        redPct,
      };
    });

    const totalRatings = rows.reduce((sum, r) => sum + r.totalRatings, 0);
    const ratedStrands = rows.filter((r) => r.totalRatings > 0);
    const strongestStrand =
      ratedStrands.length > 0
        ? [...ratedStrands].sort((a, b) => b.greenPct - a.greenPct)[0]
        : null;
    const priorityStrand =
      ratedStrands.length > 0
        ? [...ratedStrands].sort((a, b) => b.redPct + b.amberPct - (a.redPct + a.amberPct))[0]
        : null;

    return {
      rows,
      totalRatings,
      strongestStrand,
      priorityStrand,
    };
  }, [
    db.students,
    db.units,
    db.assessments,
    effectiveTerm,
    effectiveYear,
    effectiveClass,
    snapshotMode,
  ]);

  const wrapperClass = embeddedInReport
    ? 'rounded-2xl border border-slate-200 bg-slate-50/40 p-5 space-y-5'
    : 'studio-card p-6 space-y-5 no-print';

  return (
    <section
      className={wrapperClass}
      aria-label="RAG self-assessment breakdown by Computing curriculum strand"
    >
      {/* Header & Interactive Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-strand-systems">
            <Layers className="h-4 w-4 shrink-0" />
            <span>National Curriculum Strand Insights · {scopeLabel}</span>
          </div>
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            Pupil RAG Self-Assessments by Computing Strand
          </h2>
          <p className="text-xs text-slate-500">
            Visualises confidence ratings across the four KS2 Computing strands, synced with your Year, Class, and Term filters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          {/* Current Filter vs Whole-KS2 Scope Toggle */}
          {hasNarrowFilter && (
            <div className="inline-flex gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1 text-xs">
              <button
                type="button"
                onClick={() => setScopeMode('filtered')}
                className={`rounded-lg border px-2.5 py-1 font-bold transition-colors whitespace-nowrap ${
                  scopeMode === 'filtered'
                    ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems hover:bg-strand-systems-tint'
                }`}
              >
                Current Filter
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('all')}
                className={`rounded-lg border px-2.5 py-1 font-bold transition-colors whitespace-nowrap ${
                  scopeMode === 'all'
                    ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems hover:bg-strand-systems-tint'
                }`}
              >
                All KS2
              </button>
            </div>
          )}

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

          {/* Percentage vs Count Toggle */}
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

      {/* Quick Editorial Insight Strip (only when data exists) */}
      {strandStats.totalRatings > 0 && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-slate-100 py-2.5 text-xs text-slate-600 tabular-nums">
          <span>
            <strong className="font-semibold text-slate-900">{strandStats.totalRatings}</strong>{' '}
            strand ratings analysed
          </span>
          {strandStats.strongestStrand && (
            <span>
              Highest confidence:{' '}
              <strong className="font-semibold text-emerald-700">
                {strandStats.strongestStrand.shortLabel} ({strandStats.strongestStrand.greenPct}% Green)
              </strong>
            </span>
          )}
          {strandStats.priorityStrand &&
            strandStats.priorityStrand.redPct + strandStats.priorityStrand.amberPct > 0 && (
              <span>
                Focus area:{' '}
                <strong className="font-semibold text-amber-800">
                  {strandStats.priorityStrand.shortLabel} (
                  {strandStats.priorityStrand.redPct + strandStats.priorityStrand.amberPct}% Amber/Red)
                </strong>
              </span>
            )}
        </div>
      )}

      {/* Recharts Horizontal Stacked Bar Chart */}
      {strandStats.totalRatings === 0 ? (
        <div className="house-placeholder-empty px-6 py-10 text-center text-sm font-medium text-ink-secondary space-y-3">
          <p>
            No RAG self-assessments recorded for <strong>{scopeLabel}</strong> yet.
          </p>
          {scopeMode === 'filtered' && hasNarrowFilter && (
            <button
              type="button"
              onClick={() => setScopeMode('all')}
              className="inline-flex items-center rounded-xl border border-strand-systems/40 bg-white px-3.5 py-1.5 text-xs font-bold text-strand-systems-deep hover:bg-strand-systems-tint transition-colors"
            >
              Show All KS2 · All Terms
            </button>
          )}
        </div>
      ) : (
        <div className="h-[275px] w-full sm:h-[295px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={strandStats.rows}
              layout="vertical"
              margin={{ top: 8, right: 20, left: 8, bottom: 4 }}
              barCategoryGap="24%"
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis
                type="number"
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
                domain={metricMode === 'percent' ? [0, 100] : ['auto', 'auto']}
                tickFormatter={(val) => (metricMode === 'percent' ? `${val}%` : `${val}`)}
                tick={{ fill: '#64748b', fontSize: 11 }}
              />
              <YAxis
                type="category"
                dataKey="shortLabel"
                axisLine={false}
                tickLine={false}
                width={136}
                tick={{ fill: '#1e293b', fontSize: 12, fontWeight: 700 }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(37, 84, 212, 0.05)' }}
                content={
                  <StrandRagTooltip metricMode={metricMode} snapshotMode={snapshotMode} />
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
                stackId="strandRag"
                fill="#0F8B6D"
                barSize={30}
              />
              <Bar
                dataKey={metricMode === 'percent' ? 'amberPct' : 'amberCount'}
                name="Amber (Getting there)"
                stackId="strandRag"
                fill="#D98A16"
                barSize={30}
              />
              <Bar
                dataKey={metricMode === 'percent' ? 'redPct' : 'redCount'}
                name="Red (Need help)"
                stackId="strandRag"
                fill="#E04E32"
                radius={[0, 6, 6, 0]}
                barSize={30}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* 4-Strand House-Style Summary Cards */}
      <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
        {strandStats.rows.map((row) => (
          <div
            key={row.strand}
            className="rounded-xl border border-slate-200 bg-white/90 px-3.5 py-3 shadow-2xs"
            style={{
              borderTopWidth: '3px',
              borderTopColor: row.accentHex,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display text-xs font-extrabold text-slate-900 leading-snug">
                  {row.shortLabel}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {row.unitCount} unit{row.unitCount === 1 ? '' : 's'}
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-semibold text-slate-500">
                {row.totalRatings} rated
              </span>
            </div>

            {row.totalRatings === 0 ? (
              <div className="mt-2.5 text-xs text-slate-400">
                Not yet assessed in {effectiveTerm}
              </div>
            ) : (
              <>
                {/* Crisp miniature proportional RAG bar */}
                <div
                  className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                  aria-hidden="true"
                >
                  {row.greenPct > 0 && (
                    <span
                      className="h-full bg-strand-programming"
                      style={{ width: `${row.greenPct}%` }}
                    />
                  )}
                  {row.amberPct > 0 && (
                    <span
                      className="h-full bg-strand-data"
                      style={{ width: `${row.amberPct}%` }}
                    />
                  )}
                  {row.redPct > 0 && (
                    <span className="h-full bg-strand-media" style={{ width: `${row.redPct}%` }} />
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 font-mono text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <span className="text-strand-programming-deep">{row.greenPct}%G</span>
                    <span className="text-strand-data-deep">{row.amberPct}%A</span>
                    <span className="text-strand-media-deep">{row.redPct}%R</span>
                  </div>
                  {snapshotMode === 'current' && row.verifiedGreenCount > 0 && (
                    <span className="text-xs font-bold text-strand-data-deep">
                      {row.verifiedGreenCount}✓
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
