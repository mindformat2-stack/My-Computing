import { ArrowRight, GitBranch, Layers } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Unit, YearGroup } from '../../types/afl';

interface VerticalProgressionSpineProps {
  units: Unit[];
  onSelectUnit?: (unitId: string) => void;
}

type StrandKey = 'networks' | 'media' | 'data' | 'programming';

const STRANDS: Array<{
  key: StrandKey;
  label: string;
  colorClass: string;
  badgeClass: string;
  progressionLine: string;
}> = [
  {
    key: 'networks',
    label: 'Computing Systems & Networks',
    colorClass: 'border-strand-systems/30 bg-strand-systems-tint/50',
    badgeClass: 'bg-strand-systems text-white',
    progressionLine: 'Devices & Switches (Y3) → Internet & Web (Y4) → Search & Systems (Y5) → Packets & Collaboration (Y6)',
  },
  {
    key: 'media',
    label: 'Creating Media',
    colorClass: 'border-strand-media/30 bg-strand-media-tint/50',
    badgeClass: 'bg-strand-media text-white',
    progressionLine: 'Animation & DTP (Y3) → Audio & Photo Editing (Y4) → Video & Vector Art (Y5) → HTML Webpages & 3D CAD (Y6)',
  },
  {
    key: 'data',
    label: 'Data & Information',
    colorClass: 'border-strand-data/30 bg-strand-data-tint/50',
    badgeClass: 'bg-strand-data text-slate-950',
    progressionLine: 'Branching Trees (Y3) → Sensor Data Logging (Y4) → Flat-File Databases (Y5) → Spreadsheet Modelling (Y6)',
  },
  {
    key: 'programming',
    label: 'Programming & Algorithms',
    colorClass: 'border-strand-programming/30 bg-strand-programming-tint/50',
    badgeClass: 'bg-strand-programming text-white',
    progressionLine: 'Sequence & Events (Y3) → Repetition in Logo/Games (Y4) → Physical & Selection (Y5) → Variables & Sensing (Y6)',
  },
];

const YEARS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

function classifyStrand(unit: Unit): StrandKey {
  const text = `${unit.id} ${unit.title} ${unit.strand ?? ''}`.toLowerCase();
  if (
    text.includes('network') ||
    text.includes('internet') ||
    text.includes('system') ||
    text.includes('communication')
  ) {
    return 'networks';
  }
  if (
    text.includes('branch') ||
    text.includes('data') ||
    text.includes('flatfile') ||
    text.includes('spreadsheet')
  ) {
    return 'data';
  }
  if (
    text.includes('scratch') ||
    text.includes('event') ||
    text.includes('logo') ||
    text.includes('repetition') ||
    text.includes('physical') ||
    text.includes('selection') ||
    text.includes('variable') ||
    text.includes('sensing') ||
    text.includes('programming')
  ) {
    return 'programming';
  }
  return 'media';
}

/**
 * Interactive Y3 → Y6 Vertical Spiral Progression Spine for Curriculum & BSO/Ofsted Deep Dives.
 * Highlights prior learning and next steps across all 4 NCCE Computing strands.
 */
export function VerticalProgressionSpine({ units, onSelectUnit }: VerticalProgressionSpineProps) {
  const [activeStrand, setActiveStrand] = useState<StrandKey | 'all'>('all');

  const activeUnits = useMemo(
    () => units.filter((u) => !u.isArchived),
    [units]
  );

  const visibleStrands = activeStrand === 'all'
    ? STRANDS
    : STRANDS.filter((s) => s.key === activeStrand);

  return (
    <section className="studio-card bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-strand-systems text-white">
            <GitBranch className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
              Y3 → Y6 Vertical Spiral Progression Spine (BSO / NCCE Map)
            </h2>
            <p className="text-xs text-ink-secondary">
              Inspect Intent → Implementation → Impact across all 4 Computing strands from Year 3 through Year 6.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter Computing strands">
          <button
            type="button"
            role="tab"
            aria-selected={activeStrand === 'all'}
            onClick={() => setActiveStrand('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors ${
              activeStrand === 'all'
                ? 'bg-ink-primary text-white'
                : 'border border-slate-200 bg-canvas text-slate-700 hover:bg-slate-100'
            }`}
          >
            All 4 Strands
          </button>
          {STRANDS.map((s) => (
            <button
              key={s.key}
              type="button"
              role="tab"
              aria-selected={activeStrand === s.key}
              onClick={() => setActiveStrand(s.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors ${
                activeStrand === s.key
                  ? s.badgeClass
                  : 'border border-slate-200 bg-canvas text-slate-700 hover:bg-slate-100'
              }`}
            >
              {s.label.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {visibleStrands.map((strand) => (
          <div key={strand.key} className={`rounded-2xl border-2 p-3.5 space-y-2.5 ${strand.colorClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold ${strand.badgeClass}`}>
                <Layers className="h-3.5 w-3.5" />
                {strand.label}
              </span>
              <span className="text-xs font-bold text-slate-700">
                {strand.progressionLine}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {YEARS.map((yr, yrIdx) => {
                const yrUnits = activeUnits.filter(
                  (u) => u.yearGroup === yr && classifyStrand(u) === strand.key
                );
                return (
                  <div
                    key={yr}
                    className="rounded-xl border border-slate-200/90 bg-white/95 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs font-mono font-extrabold text-slate-500">
                      <span>{yr}</span>
                      {yrIdx < YEARS.length - 1 && (
                        <ArrowRight className="h-3 w-3 text-slate-400 hidden lg:inline" />
                      )}
                    </div>
                    {yrUnits.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => onSelectUnit?.(u.id)}
                        className="w-full rounded-lg border border-slate-200 bg-canvas px-2.5 py-2 text-left hover:border-strand-systems hover:bg-blue-50/70 transition-colors"
                      >
                        <div className="text-xs font-extrabold text-ink-primary leading-snug">
                          {u.title}
                        </div>
                        <div className="mt-0.5 text-xs font-semibold text-ink-secondary">
                          {u.term} · {u.softwareTool}
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
