import { FileCheck2, Printer, ShieldCheck, Users } from 'lucide-react';
import { useMemo } from 'react';
import type { AfLDatabase, Student, YearGroup } from '../../types/afl';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import { printStructuredDocument, type PrintBlock } from '../../utils/printDocument';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { resolvePupilTermAchievement } from '../../utils/schoolGradingSystem';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface BsoDeepDivePanelProps {
  db: AfLDatabase;
  yearFilter: YearGroup | 'All';
}

export interface BsoCohortStats {
  label: string;
  count: number;
  assessedCount: number;
  avgMark25: number;
  expectedOrAbovePct: number;
  greaterDepthPct: number;
  gradeBreakdown: string;
}

export function classifyStudentInclusionCohorts(
  db: AfLDatabase,
  student: Student
): { isSend: boolean; isEal: boolean; isGreaterDepth: boolean } {
  const passport = db.settings.schedule.sendPassports?.[student.code];
  const passportIsEal =
    passport?.category === 'EAL Stage A-B' || passport?.category === 'EAL Stage C-E';
  const passportIsExt = passport?.category === 'More Able Extension';
  const passportIsSend = Boolean(passport && !passportIsEal && !passportIsExt);

  return {
    isSend: Boolean(student.supportFlags?.send || passportIsSend),
    isEal: Boolean(student.supportFlags?.eal || passportIsEal),
    isGreaterDepth: Boolean(student.supportFlags?.greaterDepth || passportIsExt),
  };
}

export function computeBsoCohortStats(
  db: AfLDatabase,
  label: string,
  subset: Student[]
): BsoCohortStats {
  if (subset.length === 0) {
    return {
      label,
      count: 0,
      assessedCount: 0,
      avgMark25: 0,
      expectedOrAbovePct: 0,
      greaterDepthPct: 0,
      gradeBreakdown: '—',
    };
  }
  const term = db.settings.schedule.activeTerm;
  let totalMark = 0;
  let markCount = 0;
  let assessedCount = 0;
  let expectedPlus = 0;
  let gdCount = 0;
  const counts: Record<'M' | 'WD' | 'P' | 'C' | 'D', number> = {
    M: 0,
    WD: 0,
    P: 0,
    C: 0,
    D: 0,
  };

  for (const s of subset) {
    const resolved = resolvePupilTermAchievement({
      db,
      studentCode: s.code,
      term,
    });
    if (resolved.termMarkOutOf25 !== null) {
      totalMark += resolved.termMarkOutOf25;
      markCount += 1;
    }
    if (resolved.code !== 'Unassessed') {
      assessedCount += 1;
      counts[resolved.code] += 1;
      if (resolved.bsoBand === 'Expected' || resolved.bsoBand === 'Greater Depth') {
        expectedPlus += 1;
      }
      if (resolved.bsoBand === 'Greater Depth') {
        gdCount += 1;
      }
    }
  }

  const gradeBreakdown =
    assessedCount > 0
      ? (['M', 'WD', 'P', 'C', 'D'] as const)
          .filter((code) => counts[code] > 0)
          .map((code) => `${code}:${counts[code]}`)
          .join(' · ')
      : '—';

  return {
    label,
    count: subset.length,
    assessedCount,
    avgMark25: markCount > 0 ? Number((totalMark / markCount).toFixed(1)) : 0,
    expectedOrAbovePct: assessedCount > 0 ? Math.round((expectedPlus / assessedCount) * 100) : 0,
    greaterDepthPct: assessedCount > 0 ? Math.round((gdCount / assessedCount) * 100) : 0,
    gradeBreakdown,
  };
}

/**
 * BSO / Ofsted / Qatar QNSA Inspection Cohort Disaggregation Panel.
 * Disaggregates Computing attainment by All Pupils, SEND, EAL, and Greater Depth
 * merging both Student.supportFlags and SEND/EAL Provision Passports, with a
 * 1-click printable BSO & QNSA Deep-Dive Pack.
 */
export function BsoDeepDivePanel({ db, yearFilter }: BsoDeepDivePanelProps) {
  const activeStudents = useMemo(
    () =>
      getVisibleSchoolStudents(db.students).filter(
        (s) => yearFilter === 'All' || s.yearGroup === yearFilter
      ),
    [db.students, yearFilter]
  );

  const cohorts = useMemo<BsoCohortStats[]>(() => {
    const send = activeStudents.filter((s) => classifyStudentInclusionCohorts(db, s).isSend);
    const nonSend = activeStudents.filter((s) => !classifyStudentInclusionCohorts(db, s).isSend);
    const eal = activeStudents.filter((s) => classifyStudentInclusionCohorts(db, s).isEal);
    const gd = activeStudents.filter((s) => classifyStudentInclusionCohorts(db, s).isGreaterDepth);
    return [
      computeBsoCohortStats(db, 'All Active Pupils', activeStudents),
      computeBsoCohortStats(db, 'SEND Cohort', send),
      computeBsoCohortStats(db, 'Non-SEND Cohort', nonSend),
      computeBsoCohortStats(db, 'EAL / Bilingual Cohort', eal),
      computeBsoCohortStats(db, 'Greater Depth (G&T) Cohort', gd),
    ];
  }, [db, activeStudents]);

  const handlePrintDeepDivePack = () => {
    const teacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;
    const blocks: PrintBlock[] = [
      {
        kind: 'note',
        label: 'Curriculum Intent · BSO / Ofsted & Qatar QNSA (MoEHE) Alignment',
        text: `Newton International School West Bay delivers a 24-unit (144-lesson) KS2 spiral Computing curriculum spanning Computing Systems & Networks, Creating Media, Data & Information, Programming & Algorithms, and embedded Online Safety across Years 3–6. Mapped to BSO Part 1 (Quality of Education), Ofsted 3Is, and Qatar QNSA / MoEHE Digital Literacy & Inclusion Standards. Scope: ${yearFilter} (${db.settings.schedule.activeTerm}).`,
      },
      {
        kind: 'steps',
        items: cohorts.map(
          (c) =>
            `${c.label}: ${c.assessedCount}/${c.count} assessed · Avg Practical Mark ${c.avgMark25}/25 · ${c.expectedOrAbovePct}% Expected+ (C–M) · ${c.greaterDepthPct}% Greater Depth (WD–M) · Grades: ${c.gradeBreakdown}`
        ),
      },
      {
        kind: 'card',
        text: `Inclusion & Safeguarding Evidence: SEND/EAL Provision Passports synced with pupil overlays, Bilingual English + Arabic Computing Glossary (50 terms), Reading-Friendly / High-Contrast / Calm Focus accessibility controls, zero-PII client bundle, private teacher-only 1-to-1 messaging protected by bilingual EN/Arabic + QID safeguarding filters, and ${db.settings.schedule.safeguardingAlerts?.length ?? 0} logged safeguarding checks.`,
      },
      {
        kind: 'tip',
        label: 'Lead Computing Specialist Sign-Off',
        text: `${teacherName} — KS2 Computing Specialist, ${SCHOOL_INFO.schoolName}. Generated ${new Date().toLocaleDateString('en-GB')}.`,
      },
    ];

    printStructuredDocument({
      title: `BSO / Ofsted & Qatar QNSA Computing Deep-Dive Pack (${yearFilter})`,
      subtitle: `${SCHOOL_INFO.schoolName} · ${db.settings.schedule.activeTerm} · Disaggregated SEND / EAL / Greater Depth Impact`,
      blocks,
      strictPrintOnly: true,
    });
  };

  return (
    <section
      role="region"
      aria-label={`BSO, Ofsted and Qatar QNSA Inclusion Disaggregation for ${yearFilter}`}
      className="studio-card border-2 border-strand-systems/25 dark:border-blue-500/30 bg-white dark:bg-slate-900 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-strand-systems text-white"
          >
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-ink-primary dark:text-slate-100">
              BSO / Ofsted &amp; Qatar QNSA Inclusion Disaggregation ({yearFilter})
            </h2>
            <p className="text-xs text-ink-secondary dark:text-slate-300">
              Live {db.settings.schedule.activeTerm} attainment (M / WD / P / C / D) merging Pupil Profile flags and SEND / EAL Provision Passports. Percentages reflect assessed pupils only.
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label={`Print BSO and QNSA deep-dive pack for ${yearFilter}`}
          onClick={handlePrintDeepDivePack}
          className="studio-btn-primary text-xs px-3.5 py-2"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          Print BSO / QNSA Pack
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
        <span className="rounded-md border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-blue-900 dark:text-blue-200">
          BSO Part 1: Quality of Education
        </span>
        <span className="rounded-md border border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-emerald-900 dark:text-emerald-200">
          Qatar QNSA / MoEHE: Digital Literacy &amp; Inclusion
        </span>
        <span className="rounded-md border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-amber-900 dark:text-amber-200">
          Official Scale: M · WD · P · C · D
        </span>
      </div>

      <div className="overflow-x-auto" role="region" aria-label="Cohort attainment breakdown table">
        <table className="w-full text-left text-xs border-collapse">
          <caption className="sr-only">
            Disaggregated attainment summary for {yearFilter} across All, SEND, Non-SEND, EAL, and Greater Depth cohorts.
          </caption>
          <thead>
            <tr className="border-b-2 border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <th scope="col" className="py-2 pr-3 font-extrabold">Cohort Group</th>
              <th scope="col" className="py-2 px-3 font-extrabold">Assessed / Total</th>
              <th scope="col" className="py-2 px-3 font-extrabold">Avg Practical (/25)</th>
              <th scope="col" className="py-2 px-3 font-extrabold">Expected+ (C–M)</th>
              <th scope="col" className="py-2 px-3 font-extrabold">Greater Depth (WD–M)</th>
              <th scope="col" className="py-2 pl-3 font-extrabold">M / WD / P / C / D</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {cohorts.map((c) => (
              <tr key={c.label} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60">
                <th
                  scope="row"
                  className="py-2.5 pr-3 font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 text-left"
                >
                  <Users aria-hidden="true" className="h-3.5 w-3.5 text-strand-systems dark:text-blue-400 shrink-0" />
                  {c.label}
                </th>
                <td className="py-2.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                  {c.assessedCount} / {c.count}
                </td>
                <td className="py-2.5 px-3 font-mono font-bold text-strand-systems dark:text-blue-400">
                  {c.assessedCount > 0 ? `${c.avgMark25} / 25` : '—'}
                </td>
                <td className="py-2.5 px-3">
                  <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-700 px-2 py-0.5 font-mono font-extrabold text-emerald-800 dark:text-emerald-200">
                    {c.assessedCount > 0 ? `${c.expectedOrAbovePct}%` : '—'}
                  </span>
                </td>
                <td className="py-2.5 px-3">
                  <span className="rounded-md bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-700 px-2 py-0.5 font-mono font-extrabold text-amber-900 dark:text-amber-200">
                    {c.assessedCount > 0 ? `${c.greaterDepthPct}%` : '—'}
                  </span>
                </td>
                <td className="py-2.5 pl-3 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {c.gradeBreakdown}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
        <FileCheck2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        Automatically merges SEND / EAL Provision Passports and Pupil Profile flags for live BSO &amp; Qatar QNSA cohort gap analysis.
      </p>
    </section>
  );
}
