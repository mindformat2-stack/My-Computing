import { Compass, Layers, Printer, Sparkles, Target, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  computeInterventionGroups,
  printInterventionGroupingCard,
  type InterventionTierId,
} from '../../utils/interventionAndCoverageEngine';
import { PrismSelect } from '../shared/PrismSelect';

interface InterventionGroupBuilderPanelProps {
  initialClass?: string;
  onOpenStudentProfile?: (studentCode: string) => void;
}

const TIER_STYLES: Record<
  InterventionTierId,
  { border: string; headerBg: string; titleText: string; badge: string; icon: typeof Target }
> = {
  'guided-reteach': {
    border: 'border-rose-200',
    headerBg: 'bg-rose-50/90',
    titleText: 'text-rose-900',
    badge: 'bg-rose-100 text-rose-900',
    icon: Target,
  },
  'core-independent': {
    border: 'border-blue-200',
    headerBg: 'bg-strand-systems-tint',
    titleText: 'text-strand-systems-deep',
    badge: 'bg-blue-100 text-strand-systems-deep',
    icon: Compass,
  },
  'greater-depth-stretch': {
    border: 'border-emerald-200',
    headerBg: 'bg-emerald-50/90',
    titleText: 'text-emerald-900',
    badge: 'bg-emerald-100 text-emerald-900',
    icon: Sparkles,
  },
};

export function InterventionGroupBuilderPanel({
  initialClass,
  onOpenStudentProfile,
}: InterventionGroupBuilderPanelProps) {
  const db = useAfLDatabase();

  const classOptions = useMemo(() => {
    const set = new Set(getVisibleSchoolStudents(db.students).map((s) => s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.students]);

  const [selectedClass, setSelectedClass] = useState<string>(
    () => initialClass || classOptions[0] || ''
  );

  const activeClass =
    selectedClass && classOptions.includes(selectedClass)
      ? selectedClass
      : initialClass && classOptions.includes(initialClass)
        ? initialClass
        : classOptions[0] || '';

  const groups = useMemo(
    () => (activeClass ? computeInterventionGroups(db, activeClass) : []),
    [db, activeClass]
  );

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
            Live Adaptive Grouping · Differentiated Lab Tables
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <Layers className="h-5 w-5 text-strand-systems" />
            Auto-Grouped Intervention &amp; Lab Seating Tables
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Automatically splits your class into Guided Reteach, Core Independent, and Greater Depth Stretch tables from live RAG check-ins and quiz mastery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrismSelect
            aria-label="Select class for intervention groups"
            value={activeClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="studio-input py-1.5 text-xs font-bold"
          >
            {classOptions.map((c) => (
              <option key={c} value={c}>
                Class {c}
              </option>
            ))}
          </PrismSelect>

          <button
            type="button"
            disabled={!activeClass}
            onClick={() => printInterventionGroupingCard(activeClass, groups)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-strand-systems/30 bg-strand-systems-tint px-3 py-2 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100 disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Grouping Card
          </button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs font-semibold text-slate-500">
          Add active pupils to a class to generate live lab intervention tables.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {groups.map((group) => {
            const style = TIER_STYLES[group.tier];
            const Icon = style.icon;
            return (
              <div
                key={group.tier}
                className={`rounded-xl border ${style.border} bg-white overflow-hidden flex flex-col`}
              >
                <div className={`${style.headerBg} px-3.5 py-3 border-b ${style.border}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={`font-display text-sm font-extrabold flex items-center gap-1.5 ${style.titleText}`}>
                      <Icon className="h-4 w-4 shrink-0" />
                      {group.title}
                    </h4>
                    <span className={`rounded-md px-2 py-0.5 text-xs font-extrabold ${style.badge}`}>
                      {group.pupils.length}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-600 mt-0.5">{group.tableLabel}</p>
                </div>

                <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                  <p className="rounded-lg bg-canvas px-2.5 py-2 text-xs leading-relaxed text-slate-700">
                    <strong className="text-slate-900">Lab Focus:</strong> {group.suggestedTask}
                  </p>

                  {group.pupils.length === 0 ? (
                    <p className="text-xs italic text-slate-400 py-3 text-center">
                      No pupils currently in this table group.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {group.pupils.map((item) => (
                        <li
                          key={item.student.code}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            {onOpenStudentProfile ? (
                              <button
                                type="button"
                                onClick={() => onOpenStudentProfile(item.student.code)}
                                className="font-extrabold text-ink-primary hover:text-strand-systems truncate block text-left"
                              >
                                {item.student.displayName}
                              </button>
                            ) : (
                              <span className="font-extrabold text-ink-primary truncate block">
                                {item.student.displayName}
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-500">
                              {item.reason}
                            </span>
                          </div>
                          <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        </li>
                      ))}
                    </ul>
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
