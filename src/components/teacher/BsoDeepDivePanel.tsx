import { FileCheck2, Printer, ShieldCheck, Users } from 'lucide-react';
import { useMemo } from 'react';
import type { AfLDatabase, Student, YearGroup } from '../../types/afl';
import {
  computePupilTermMarkOutOf25,
  getAttainmentBandFromMark25,
  getVisibleSchoolStudents,
} from '../../utils/aflHelpers';
import { printStructuredDocument, type PrintBlock } from '../../utils/printDocument';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface BsoDeepDivePanelProps {
  db: AfLDatabase;
  yearFilter: YearGroup | 'All';
}

interface CohortStats {
  label: string;
  count: number;
  avgMark25: number;
  expectedOrAbovePct: number;
  greaterDepthPct: number;
}

function computeCohortStats(
  db: AfLDatabase,
  label: string,
  subset: Student[]
): CohortStats {
  if (subset.length === 0) {
    return { label, count: 0, avgMark25: 0, expectedOrAbovePct: 0, greaterDepthPct: 0 };
  }
  const term = db.settings.schedule.activeTerm;
  let totalMark = 0;
  let assessedCount = 0;
  let expectedPlus = 0;
  let gdCount = 0;

  for (const s of subset) {
    const res = computePupilTermMarkOutOf25({
      studentCode: s.code,
      term,
      units: db.units,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    });
    if (res.mark !== null) {
      totalMark += res.mark;
      assessedCount += 1;
    }
    const band = getAttainmentBandFromMark25(res.mark);
    if (band === 'Expected' || band === 'Greater Depth') expectedPlus += 1;
    if (band === 'Greater Depth') gdCount += 1;
  }

  return {
    label,
    count: subset.length,
    avgMark25: assessedCount > 0 ? Number((totalMark / assessedCount).toFixed(1)) : 0,
    expectedOrAbovePct: Math.round((expectedPlus / subset.length) * 100),
    greaterDepthPct: Math.round((gdCount / subset.length) * 100),
  };
}

/**
 * BSO / Ofsted Inspection Cohort Disaggregation Panel.
 * Disaggregates Computing attainment by All Pupils, SEND, EAL, and Greater Depth
 * using Student.supportFlags, with a 1-click printable BSO Deep-Dive Pack.
 */
export function BsoDeepDivePanel({ db, yearFilter }: BsoDeepDivePanelProps) {
  const activeStudents = useMemo(
    () =>
      getVisibleSchoolStudents(db.students).filter(
        (s) => yearFilter === 'All' || s.yearGroup === yearFilter
      ),
    [db.students, yearFilter]
  );

  const cohorts = useMemo<CohortStats[]>(() => {
    const send = activeStudents.filter((s) => s.supportFlags?.send);
    const nonSend = activeStudents.filter((s) => !s.supportFlags?.send);
    const eal = activeStudents.filter((s) => s.supportFlags?.eal);
    const gd = activeStudents.filter((s) => s.supportFlags?.greaterDepth);
    return [
      computeCohortStats(db, 'All Active Pupils', activeStudents),
      computeCohortStats(db, 'SEND Cohort', send),
      computeCohortStats(db, 'Non-SEND Cohort', nonSend),
      computeCohortStats(db, 'EAL / Bilingual Cohort', eal),
      computeCohortStats(db, 'Greater Depth (G&T) Cohort', gd),
    ];
  }, [db, activeStudents]);

  const handlePrintDeepDivePack = () => {
    const teacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;
    const blocks: PrintBlock[] = [
      {
        kind: 'note',
        label: 'Curriculum Intent & NCCE Alignment',
        text: `Newton International School West Bay delivers a 24-unit (144-lesson) KS2 spiral Computing curriculum spanning Computing Systems & Networks, Creating Media, Data & Information, Programming & Algorithms, and embedded Online Safety across Years 3–6. Scope: ${yearFilter} (${db.settings.schedule.activeTerm}).`,
      },
      {
        kind: 'steps',
        items: cohorts.map(
          (c) =>
            `${c.label}: ${c.count} pupil${c.count === 1 ? '' : 's'} · Avg Practical Mark ${c.avgMark25}/25 · ${c.expectedOrAbovePct}% at Expected+ · ${c.greaterDepthPct}% Greater Depth (Exceeding)`
        ),
      },
      {
        kind: 'card',
        text: `Inclusion & Safeguarding Evidence: Bilingual English + Arabic Computing Glossary (50 terms), Reading-Friendly / High-Contrast / Calm Focus accessibility controls, zero-PII client bundle, private teacher-only 1-to-1 messaging protected by bilingual EN/Arabic + QID safeguarding filters, and ${db.settings.schedule.safeguardingAlerts?.length ?? 0} logged safeguarding checks.`,
      },
      {
        kind: 'tip',
        label: 'Lead Computing Specialist Sign-Off',
        text: `${teacherName} — KS2 Computing Specialist, ${SCHOOL_INFO.schoolName}. Generated ${new Date().toLocaleDateString('en-GB')}.`,
      },
    ];

    printStructuredDocument({
      title: `BSO / Ofsted Computing Deep-Dive Executive Pack (${yearFilter})`,
      subtitle: `${SCHOOL_INFO.schoolName} · ${db.settings.schedule.activeTerm} · Disaggregated SEND / EAL / Greater Depth Impact`,
      blocks,
      strictPrintOnly: true,
    });
  };

  return (
    <section className="studio-card border-2 border-strand-systems/25 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-strand-systems text-white">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
              BSO / Ofsted Inclusion &amp; Cohort Disaggregation ({yearFilter})
            </h2>
            <p className="text-xs text-ink-secondary">
              Live practical attainment broken down by SEND, EAL, and Greater Depth support flags from pupil profiles.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePrintDeepDivePack}
          className="studio-btn-primary text-xs px-3.5 py-2"
        >
          <Printer className="h-3.5 w-3.5" />
          Print BSO Deep-Dive Pack
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3 font-extrabold">Cohort Group</th>
              <th className="py-2 px-3 font-extrabold">Pupils</th>
              <th className="py-2 px-3 font-extrabold">Avg Practical (/25)</th>
              <th className="py-2 px-3 font-extrabold">Expected+ (%)</th>
              <th className="py-2 pl-3 font-extrabold">Greater Depth (%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cohorts.map((c) => (
              <tr key={c.label} className="hover:bg-slate-50/80">
                <td className="py-2.5 pr-3 font-bold text-slate-900 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-strand-systems shrink-0" />
                  {c.label}
                </td>
                <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{c.count}</td>
                <td className="py-2.5 px-3 font-mono font-bold text-strand-systems">
                  {c.count > 0 ? `${c.avgMark25} / 25` : '—'}
                </td>
                <td className="py-2.5 px-3">
                  <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono font-extrabold text-emerald-800">
                    {c.count > 0 ? `${c.expectedOrAbovePct}%` : '—'}
                  </span>
                </td>
                <td className="py-2.5 pl-3">
                  <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 font-mono font-extrabold text-amber-900">
                    {c.count > 0 ? `${c.greaterDepthPct}%` : '—'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-500 flex items-center gap-1.5">
        <FileCheck2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
        Tip: Tag pupils as SEND, EAL, or Greater Depth inside any Pupil Profile card to populate live cohort gap analysis automatically.
      </p>
    </section>
  );
}
