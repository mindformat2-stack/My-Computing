import { Award, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import { PrismSelect } from '../shared/PrismSelect';

const ACADEMIC_YEAR = '2026-2027';

export function ESafetyCompliancePanel() {
  const db = useAfLDatabase();
  const [selectedClass, setSelectedClass] = useState<string>('ALL');

  const students = useMemo(
    () =>
      getVisibleSchoolStudents(db.students).sort(
        (a, b) =>
          a.className.localeCompare(b.className, undefined, { numeric: true }) ||
          a.displayName.localeCompare(b.displayName)
      ),
    [db.students]
  );

  const pledgeByCode = useMemo(() => {
    const map = new Map<string, { signedAt: string; quizScore: number; quizTotal: number }>();
    for (const p of db.settings.schedule.esafetyPledges ?? []) {
      if (p.academicYear === ACADEMIC_YEAR) {
        map.set(p.studentCode, {
          signedAt: p.signedAt,
          quizScore: p.quizScore,
          quizTotal: p.quizTotal,
        });
      }
    }
    return map;
  }, [db.settings.schedule.esafetyPledges]);

  const classOptions = useMemo(() => {
    const set = new Set(students.map((s) => s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [students]);

  const scopedStudents = useMemo(
    () => students.filter((s) => selectedClass === 'ALL' || s.className === selectedClass),
    [students, selectedClass]
  );

  const licensedCount = scopedStudents.filter((s) => pledgeByCode.has(s.code)).length;
  const pct = scopedStudents.length > 0 ? Math.round((licensedCount / scopedStudents.length) * 100) : 0;
  const unlicensed = scopedStudents.filter((s) => !pledgeByCode.has(s.code));

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
            Safeguarding &amp; Acceptable Use · {ACADEMIC_YEAR}
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-strand-programming" />
            KS2 E-Safety Pledge &amp; Computing Lab Licence Tracker
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Track which pupils have passed the annual 5-question KS2 E-Safety check and signed their digital Computing Lab Licence.
          </p>
        </div>

        <PrismSelect
          aria-label="Filter E-Safety compliance by class"
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="studio-input py-1.5 text-xs font-bold"
        >
          <option value="ALL">Whole School ({students.length} pupils)</option>
          {classOptions.map((c) => (
            <option key={c} value={c}>
              Class {c}
            </option>
          ))}
        </PrismSelect>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <p className="text-xs font-extrabold uppercase text-emerald-800">Licensed Pupils</p>
          <p className="font-mono text-2xl font-black text-emerald-950 mt-0.5">
            {licensedCount} / {scopedStudents.length}
          </p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-strand-systems-tint p-3.5">
          <p className="text-xs font-extrabold uppercase text-strand-systems-deep">Compliance Rate</p>
          <p className="font-mono text-2xl font-black text-strand-systems-deep mt-0.5">{pct}%</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
          <p className="text-xs font-extrabold uppercase text-amber-900">Pending Signatures</p>
          <p className="font-mono text-2xl font-black text-amber-950 mt-0.5">{unlicensed.length}</p>
        </div>
      </div>

      {unlicensed.length === 0 ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-extrabold text-emerald-900 flex items-center gap-2">
          <Award className="h-4 w-4 text-strand-programming" />
          100% of pupils in this view have earned their {ACADEMIC_YEAR} Computing Lab Licence!
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-2">
          <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-strand-data-deep" />
            Awaiting E-Safety Pledge ({unlicensed.length})
          </p>
          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
            {unlicensed.slice(0, 60).map((s) => (
              <span
                key={s.code}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-800"
              >
                {s.displayName}
                <span className="font-mono text-xs text-slate-500">({s.className})</span>
              </span>
            ))}
          </div>
          {licensedCount > 0 && (
            <p className="text-xs font-semibold text-emerald-800 flex items-center gap-1 pt-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {licensedCount} pupil{licensedCount === 1 ? '' : 's'} already licensed and verified.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
