import { BookCheck, CheckCircle2, Printer, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import type { YearGroup } from '../../types/afl';
import {
  computeDfeCoverageMatrix,
  printDfeCoverageMatrixProof,
} from '../../utils/interventionAndCoverageEngine';

const KS2_YEARS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

export function DfeCoverageMatrixPanel() {
  const db = useAfLDatabase();
  const rows = useMemo(() => computeDfeCoverageMatrix(db), [db]);

  const fullCount = rows.filter((r) => r.status === 'covered').length;
  const partialCount = rows.filter((r) => r.status === 'partial').length;
  const totalMappedLessons = rows.reduce((sum, r) => sum + r.totalLessons, 0);

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
            DfE KS2 National Curriculum · Ofsted &amp; BSO Statutory Proof
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <BookCheck className="h-5 w-5 text-strand-programming" />
            DfE KS2 Computing Programme of Study Coverage Matrix
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Automatically audits all 7 statutory UK DfE KS2 Computing statements across your active Year 3–6 curriculum units and lessons.
          </p>
        </div>

        <button
          type="button"
          onClick={() => printDfeCoverageMatrixProof(db, rows)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-strand-systems/30 bg-strand-systems-tint px-3.5 py-2 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Ofsted / BSO Proof
        </button>
      </div>

      {/* Audit Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <p className="text-xs font-extrabold uppercase text-emerald-800">Full KS2 Coverage</p>
          <p className="font-mono text-xl font-black text-emerald-950 mt-0.5">
            {fullCount} / {rows.length}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
          <p className="text-xs font-extrabold uppercase text-amber-900">Partial Coverage</p>
          <p className="font-mono text-xl font-black text-amber-950 mt-0.5">{partialCount}</p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-strand-systems-tint p-3">
          <p className="text-xs font-extrabold uppercase text-strand-systems-deep">Mapped Lesson Touchpoints</p>
          <p className="font-mono text-xl font-black text-strand-systems-deep mt-0.5">{totalMappedLessons}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-canvas p-3">
          <p className="text-xs font-extrabold uppercase text-slate-600">Audit Status</p>
          <p className="text-sm font-extrabold text-emerald-800 mt-1 flex items-center gap-1">
            <ShieldCheck className="h-4 w-4 text-strand-programming" />
            {fullCount === rows.length ? '100% Statutory' : 'Active Audit'}
          </p>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-arcade-surface text-white text-xs font-extrabold uppercase tracking-wider">
            <tr>
              <th className="px-3 py-2.5 w-24">Statement</th>
              <th className="px-3 py-2.5 min-w-[230px]">DfE KS2 Statutory Expectation</th>
              {KS2_YEARS.map((y) => (
                <th key={y} className="px-3 py-2.5 min-w-[130px]">
                  {y}
                </th>
              ))}
              <th className="px-3 py-2.5 w-28">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {rows.map((row) => (
              <tr key={row.statement.code} className="align-top hover:bg-slate-50/70">
                <td className="px-3 py-3">
                  <div className="font-mono font-extrabold text-ink-primary">{row.statement.code}</div>
                  <span
                    className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-xs font-extrabold ${
                      row.statement.strand === 'CS'
                        ? 'bg-blue-100 text-strand-systems-deep'
                        : row.statement.strand === 'IT'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {row.statement.strand}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <p className="font-extrabold text-ink-primary">{row.statement.shortLabel}</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {row.statement.statutoryText}
                  </p>
                </td>
                {KS2_YEARS.map((y) => (
                  <td key={y} className="px-3 py-3">
                    {row.byYear[y].length === 0 ? (
                      <span className="text-slate-300 font-bold">—</span>
                    ) : (
                      <div className="space-y-1">
                        {row.byYear[y].map((u) => (
                          <div
                            key={u}
                            className="rounded-md border border-emerald-200 bg-emerald-50/70 px-2 py-1 text-xs font-bold text-emerald-950"
                          >
                            {u}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                ))}
                <td className="px-3 py-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-extrabold ${
                      row.status === 'covered'
                        ? 'bg-emerald-100 text-emerald-900'
                        : row.status === 'partial'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {row.status === 'covered' && <CheckCircle2 className="h-3 w-3" />}
                    {row.status === 'covered'
                      ? 'Full'
                      : row.status === 'partial'
                        ? 'Partial'
                        : 'Gap'}
                  </span>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    {row.totalUnits} units · {row.totalLessons} lessons
                  </p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
