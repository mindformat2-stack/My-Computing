import { ArrowDown, ArrowUp, CalendarRange, CheckCircle2, Layers } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getStrandColorHex } from '../../data/brandStudioLinks';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { TermId, Unit, YearGroup } from '../../types/afl';
import { sortUnitsForTerm } from '../../utils/classroomGovernance';
import { PrismSelect } from '../shared/PrismSelect';

const YEARS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export function UnitTermSequenceManager() {
  const db = useAfLDatabase();
  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice((prev) => (prev === msg ? null : prev)), 3000);
  };

  const unitsByTerm = useMemo(() => {
    const map: Record<TermId, Unit[]> = {
      'Term 1': sortUnitsForTerm(db.units, selectedYear, 'Term 1'),
      'Term 2': sortUnitsForTerm(db.units, selectedYear, 'Term 2'),
      'Term 3': sortUnitsForTerm(db.units, selectedYear, 'Term 3'),
    };
    return map;
  }, [db.units, selectedYear]);

  const lessonCountByUnit = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lesson of db.lessons) {
      counts.set(lesson.unitId, (counts.get(lesson.unitId) ?? 0) + 1);
    }
    return counts;
  }, [db.lessons]);

  const handleMoveTerm = (unit: Unit, nextTerm: TermId) => {
    if (unit.term === nextTerm) return;
    dataService.moveUnitToTerm(unit.id, nextTerm);
    flashNotice(`Moved “${unit.title}” to ${nextTerm} and refreshed weekly lesson order.`);
  };

  const handleReorder = (term: TermId, index: number, direction: -1 | 1) => {
    const list = unitsByTerm[term];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const nextIds = list.map((u) => u.id);
    const [moved] = nextIds.splice(index, 1);
    nextIds.splice(targetIdx, 0, moved);
    dataService.reorderUnitsInTerm(selectedYear, term, nextIds);
    flashNotice(`Updated ${selectedYear} ${term} unit teaching order.`);
  };

  return (
    <section className="studio-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems/10 text-strand-systems">
            <CalendarRange className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-extrabold text-slate-900">
              Term Unit Mapping &amp; Teaching Order
            </h2>
            <p className="text-xs text-slate-600">
              Choose which term each unit is taught in and reorder units within any term. Weekly lesson plans sync automatically without losing pupil data.
            </p>
          </div>
        </div>

        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full lg:w-auto lg:min-w-[380px] rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 p-1"
          role="tablist"
          aria-label="Select year group to organise units"
        >
          {YEARS.map((yg) => {
            const active = selectedYear === yg;
            return (
              <button
                key={yg}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedYear(yg)}
                className={`${
                  active ? 'studio-tab-active' : 'studio-tab-inactive'
                } min-h-[42px] w-full px-4 py-2 text-xs whitespace-nowrap`}
              >
                <span className="truncate">{yg}</span>
              </button>
            );
          })}
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50 px-5 py-2.5 text-xs font-bold text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-3">
        {TERMS.map((term) => {
          const list = unitsByTerm[term];
          return (
            <div
              key={term}
              className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-strand-systems" />
                  <h3 className="font-display text-sm font-extrabold text-slate-900">
                    {term}
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-slate-500">
                  {list.length} {list.length === 1 ? 'unit' : 'units'}
                </span>
              </div>

              {list.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 px-3 py-6 text-center text-xs font-medium text-slate-500">
                  No units assigned to {selectedYear} {term}. Move any unit here using its Term selector.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {list.map((unit, idx) => {
                    const strandHex = getStrandColorHex(unit.strand ?? '');
                    const lessonCount = lessonCountByUnit.get(unit.id) ?? 0;
                    return (
                      <div
                        key={unit.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                              <span
                                className="inline-block h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: strandHex }}
                                aria-hidden="true"
                              />
                              <span className="font-mono text-strand-systems-deep">#{idx + 1}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{lessonCount} lessons</span>
                            </div>
                            <p className="font-display text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                              {unit.title}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleReorder(term, idx, -1)}
                              aria-label={`Move ${unit.title} earlier in ${term}`}
                              title="Move unit up"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-strand-systems hover:text-strand-systems disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === list.length - 1}
                              onClick={() => handleReorder(term, idx, 1)}
                              aria-label={`Move ${unit.title} later in ${term}`}
                              title="Move unit down"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-strand-systems hover:text-strand-systems disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                          <label
                            htmlFor={`unit-term-${unit.id}`}
                            className="text-xs font-semibold text-slate-500"
                          >
                            Assigned Term:
                          </label>
                          <PrismSelect
                            id={`unit-term-${unit.id}`}
                            value={unit.term}
                            onChange={(e) => handleMoveTerm(unit, e.target.value as TermId)}
                            className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-800 focus:border-strand-systems focus:bg-white focus:outline-none"
                          >
                            {TERMS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </PrismSelect>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
