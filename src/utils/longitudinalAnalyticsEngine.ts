import type {
  ActionPlanItem,
  AfLDatabase,
  Student,
  TermId,
  YearGroup,
} from '../types/afl';
import { computePupilTermMarkOutOf25, getAttainmentBandFromMark25 } from './aflHelpers';
import { normaliseStrand } from './awardsAndLabHelpers';
import { escapePrintHtml } from './printHelper';

export interface KpiMetricCard {
  key: string;
  label: string;
  value: number;
  unitSuffix: '%' | '/25' | 'pts';
  benchmark: number;
  status: 'exceeding' | 'on-track' | 'focus';
  detail: string;
}

export interface StudentTrajectoryRow {
  student: Student;
  term1Mark: number | null;
  term2Mark: number | null;
  term3Mark: number | null;
  overallMark: number | null;
  progressDelta: number | null;
  quizAvgPct: number | null;
  greenPct: number;
  submissionsCount: number;
  trajectory: 'improving' | 'steady' | 'needs-support' | 'new';
}

export interface StrandMasteryRow {
  strand: string;
  greenPct: number;
  quizAvgPct: number;
  lessonsTracked: number;
}

export interface LongitudinalKpiReport {
  scope: 'unit' | 'term' | 'year';
  scopeLabel: string;
  yearFilter: YearGroup | 'All KS2';
  generatedAt: string;
  pupilCount: number;
  kpis: KpiMetricCard[];
  trajectories: StudentTrajectoryRow[];
  strands: StrandMasteryRow[];
}

export function computeLongitudinalKpiReport(params: {
  db: AfLDatabase;
  scope: 'unit' | 'term' | 'year';
  yearFilter: YearGroup | 'All KS2';
  termFilter?: TermId;
  unitId?: string;
  allowedClasses?: string[];
}): LongitudinalKpiReport {
  const { db, scope, yearFilter, termFilter = db.settings.schedule.activeTerm, unitId, allowedClasses } = params;

  const students = db.students.filter((s) => {
    if (!s.active) return false;
    if (yearFilter !== 'All KS2' && s.yearGroup !== yearFilter) return false;
    if (allowedClasses && allowedClasses.length > 0 && !allowedClasses.includes(s.className)) {
      return false;
    }
    return true;
  });

  const targetUnits = db.units.filter((u) => {
    if (u.isArchived) return false;
    if (yearFilter !== 'All KS2' && u.yearGroup !== yearFilter) return false;
    if (scope === 'unit' && unitId) return u.id === unitId;
    if (scope === 'term') return u.term === termFilter;
    return true;
  });
  const targetUnitIds = new Set(targetUnits.map((u) => u.id));
  const studentCodes = new Set(students.map((s) => s.code));

  const scopedAssessments = db.assessments.filter(
    (a) => !a.absent && studentCodes.has(a.studentCode) && targetUnitIds.has(a.unitId)
  );
  const scopedScores = db.gameScores.filter(
    (g) => studentCodes.has(g.studentCode) && targetUnitIds.has(g.unitId)
  );
  const scopedSubmissions = (db.settings.schedule.pupilSubmissions ?? []).filter(
    (sub) => studentCodes.has(sub.studentCode) && targetUnitIds.has(sub.unitId)
  );
  const scopedFeedback = (db.settings.schedule.lessonFeedback ?? []).filter((f) =>
    studentCodes.has(f.studentCode)
  );

  // Per-student longitudinal trajectories across Term 1, Term 2, Term 3 & Whole Year
  const trajectories: StudentTrajectoryRow[] = students.map((student) => {
    const t1 = computePupilTermMarkOutOf25({
      studentCode: student.code,
      term: 'Term 1',
      units: db.units,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    }).mark;
    const t2 = computePupilTermMarkOutOf25({
      studentCode: student.code,
      term: 'Term 2',
      units: db.units,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    }).mark;
    const t3 = computePupilTermMarkOutOf25({
      studentCode: student.code,
      term: 'Term 3',
      units: db.units,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    }).mark;

    const termForOverall = scope === 'term' ? termFilter : 'All Terms';
    const overallMark = computePupilTermMarkOutOf25({
      studentCode: student.code,
      term: termForOverall,
      units: scope === 'unit' ? targetUnits : db.units,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    }).mark;

    const termSeries = [t1, t2, t3].filter((m): m is number => m !== null);
    const progressDelta =
      termSeries.length >= 2
        ? Number((termSeries[termSeries.length - 1] - termSeries[0]).toFixed(1))
        : null;

    const pAssess = scopedAssessments.filter((a) => a.studentCode === student.code);
    const greenPct =
      pAssess.length > 0
        ? Math.round(
            (pAssess.filter((a) => a.currentRating === 'green').length / pAssess.length) * 100
          )
        : 0;
    const pScores = scopedScores.filter((g) => g.studentCode === student.code);
    const quizAvgPct =
      pScores.length > 0
        ? Math.round(pScores.reduce((s, g) => s + g.bestScorePct, 0) / pScores.length)
        : null;
    const submissionsCount = scopedSubmissions.filter(
      (sub) => sub.studentCode === student.code
    ).length;

    const trajectory: StudentTrajectoryRow['trajectory'] =
      overallMark === null
        ? 'new'
        : progressDelta !== null && progressDelta >= 1.5
          ? 'improving'
          : overallMark < 15 || (progressDelta !== null && progressDelta <= -1.5)
            ? 'needs-support'
            : 'steady';

    return {
      student,
      term1Mark: t1,
      term2Mark: t2,
      term3Mark: t3,
      overallMark,
      progressDelta,
      quizAvgPct,
      greenPct,
      submissionsCount,
      trajectory,
    };
  });

  const assessedRows = trajectories.filter((r) => r.overallMark !== null);
  const expectedPlusCount = assessedRows.filter((r) => {
    const band = getAttainmentBandFromMark25(r.overallMark);
    return band === 'Expected' || band === 'Greater Depth';
  }).length;
  const gdCount = assessedRows.filter(
    (r) => getAttainmentBandFromMark25(r.overallMark) === 'Greater Depth'
  ).length;
  const expectedPct =
    assessedRows.length > 0 ? Math.round((expectedPlusCount / assessedRows.length) * 100) : 0;
  const gdPct = assessedRows.length > 0 ? Math.round((gdCount / assessedRows.length) * 100) : 0;
  const avgMark25 =
    assessedRows.length > 0
      ? Number(
          (
            assessedRows.reduce((sum, r) => sum + (r.overallMark ?? 0), 0) / assessedRows.length
          ).toFixed(1)
        )
      : 0;

  const activePupilCodesWithData = new Set([
    ...scopedAssessments.map((a) => a.studentCode),
    ...scopedScores.map((g) => g.studentCode),
  ]);
  const engagementPct =
    students.length > 0 ? Math.round((activePupilCodesWithData.size / students.length) * 100) : 0;

  const quizMasteryPct =
    scopedScores.length > 0
      ? Math.round(
          scopedScores.reduce((sum, g) => sum + g.bestScorePct, 0) / scopedScores.length
        )
      : 0;

  const dirtCompleted = scopedFeedback.filter(
    (f) => Boolean(f.pupilImprovedAt || f.acknowledgedByPupilAt)
  ).length;
  const dirtRatePct =
    scopedFeedback.length > 0 ? Math.round((dirtCompleted / scopedFeedback.length) * 100) : 100;

  const pupilsWithSub = new Set(scopedSubmissions.map((s) => s.studentCode)).size;
  const portfolioPct =
    students.length > 0 ? Math.round((pupilsWithSub / students.length) * 100) : 0;

  const sendRows = assessedRows.filter((r) => r.student.supportFlags?.send);
  const sendExpectedPct =
    sendRows.length > 0
      ? Math.round(
          (sendRows.filter((r) => {
            const b = getAttainmentBandFromMark25(r.overallMark);
            return b === 'Expected' || b === 'Greater Depth';
          }).length /
            sendRows.length) *
            100
        )
      : expectedPct;

  const makeKpi = (
    key: string,
    label: string,
    value: number,
    unitSuffix: '%' | '/25' | 'pts',
    benchmark: number,
    detail: string
  ): KpiMetricCard => ({
    key,
    label,
    value,
    unitSuffix,
    benchmark,
    status: value >= benchmark ? 'exceeding' : value >= benchmark * 0.85 ? 'on-track' : 'focus',
    detail,
  });

  const kpis: KpiMetricCard[] = [
    makeKpi(
      'expected_plus',
      'Attainment: Expected or Above',
      expectedPct,
      '%',
      85,
      `${expectedPlusCount}/${assessedRows.length} assessed pupils at Expected or Greater Depth (≥15/25)`
    ),
    makeKpi(
      'greater_depth',
      'Greater Depth Mastery',
      gdPct,
      '%',
      25,
      `${gdCount}/${assessedRows.length} assessed pupils working at Greater Depth (≥21/25)`
    ),
    makeKpi(
      'avg_practical',
      'Mean Practical Score',
      avgMark25,
      '/25',
      18,
      'Continuous 25-mark practical lab rubric & AfL checks average'
    ),
    makeKpi(
      'quiz_mastery',
      'Quiz & Retrieval Accuracy',
      quizMasteryPct,
      '%',
      80,
      `Across ${scopedScores.length} recorded lesson check-ins`
    ),
    makeKpi(
      'engagement',
      'Active Lab Participation',
      engagementPct,
      '%',
      90,
      `${activePupilCodesWithData.size}/${students.length} pupils with live AfL or quiz evidence`
    ),
    makeKpi(
      'portfolio',
      'Practical Portfolio Evidence',
      portfolioPct,
      '%',
      75,
      `${pupilsWithSub}/${students.length} pupils submitted visual simulator/project snapshots`
    ),
    makeKpi(
      'dirt_rate',
      'Green-Pen Feedback Response',
      dirtRatePct,
      '%',
      80,
      `${dirtCompleted}/${scopedFeedback.length || 0} teacher WWW/EBI feedback notes acted on`
    ),
    makeKpi(
      'send_attainment',
      'SEND Cohort Expected+',
      sendExpectedPct,
      '%',
      75,
      sendRows.length > 0
        ? `${sendRows.length} SEND pupils tracked against school inclusion target`
        : 'No SEND flags recorded in current cohort filter'
    ),
  ];

  // 4-Strand Mastery Breakdown
  const strandBuckets = new Map<string, { green: number; total: number; scoreSum: number; scoreN: number; lessons: Set<string> }>();
  for (const unit of targetUnits) {
    const s = normaliseStrand(unit.strand);
    if (!strandBuckets.has(s)) {
      strandBuckets.set(s, { green: 0, total: 0, scoreSum: 0, scoreN: 0, lessons: new Set() });
    }
    const bucket = strandBuckets.get(s)!;
    for (const a of scopedAssessments) {
      if (a.unitId === unit.id) {
        bucket.total += 1;
        if (a.currentRating === 'green') bucket.green += 1;
        bucket.lessons.add(a.lessonId);
      }
    }
    for (const g of scopedScores) {
      if (g.unitId === unit.id) {
        bucket.scoreSum += g.bestScorePct;
        bucket.scoreN += 1;
        bucket.lessons.add(g.lessonId);
      }
    }
  }

  const strands: StrandMasteryRow[] = Array.from(strandBuckets.entries()).map(([strand, b]) => ({
    strand,
    greenPct: b.total > 0 ? Math.round((b.green / b.total) * 100) : 0,
    quizAvgPct: b.scoreN > 0 ? Math.round(b.scoreSum / b.scoreN) : 0,
    lessonsTracked: b.lessons.size,
  }));

  const scopeLabel =
    scope === 'unit'
      ? targetUnits[0]?.title ?? 'Selected Unit'
      : scope === 'term'
        ? `${termFilter} (Units in Term)`
        : 'Whole Academic Year (Terms 1–3)';

  return {
    scope,
    scopeLabel,
    yearFilter,
    generatedAt: new Date().toISOString(),
    pupilCount: students.length,
    kpis,
    trajectories,
    strands,
  };
}

export function buildPrintableKpiReportHtml(report: LongitudinalKpiReport, teacherName: string): string {
  const kpiCards = report.kpis
    .map(
      (k) => `
      <div style="border:1px solid #CBD5E1;border-radius:8px;padding:10px;background:#F8FAFC;">
        <div style="font-size:11px;font-weight:700;color:#475569;">${escapePrintHtml(k.label)}</div>
        <div style="font-size:22px;font-weight:900;color:${k.status === 'exceeding' ? '#065F46' : k.status === 'on-track' ? '#1E3A8A' : '#B91C1C'};margin:4px 0;">
          ${k.value}${k.unitSuffix}
        </div>
        <div style="font-size:10px;color:#64748B;">Target: ${k.benchmark}${k.unitSuffix} · ${escapePrintHtml(k.detail)}</div>
      </div>
    `
    )
    .join('');

  const strandRows = report.strands
    .map(
      (s) => `
      <tr>
        <td style="padding:7px;border:1px solid #CBD5E1;font-weight:700;">${escapePrintHtml(s.strand)}</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;">${s.greenPct}%</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;">${s.quizAvgPct}%</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;">${s.lessonsTracked}</td>
      </tr>
    `
    )
    .join('');

  return `
    <div style="font-family:Inter,Arial,sans-serif;color:#111827;padding:14px;">
      <div style="border-bottom:3px solid #2554D4;padding-bottom:10px;margin-bottom:14px;">
        <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#2554D4;">
          Newton International School West Bay · Computing Department Official KPI Report
        </div>
        <h1 style="margin:4px 0 4px;font-size:20px;">${escapePrintHtml(report.scopeLabel)} — ${escapePrintHtml(report.yearFilter)}</h1>
        <p style="margin:0;font-size:12px;color:#475569;">
          Generated by ${escapePrintHtml(teacherName)} on ${new Date(report.generatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} · Cohort Size: ${report.pupilCount} pupils
        </p>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;">
        ${kpiCards}
      </div>

      <h2 style="font-size:14px;color:#1E3A8A;margin:12px 0 6px;">Computing Strand Performance Breakdown</h2>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#EEF3FF;">
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:left;">KS2 Computing Strand</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Green RAG Mastery</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Quiz Avg</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Lessons Evidenced</th>
          </tr>
        </thead>
        <tbody>${strandRows || '<tr><td colspan="4" style="padding:8px;text-align:center;">No strand data recorded yet.</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

export function buildPrintableActionPlanHtml(plans: ActionPlanItem[], teacherName: string): string {
  const rows = plans
    .map((p) => {
      const doneMs = p.milestones.filter((m) => m.done).length;
      const pct = p.milestones.length > 0 ? Math.round((doneMs / p.milestones.length) * 100) : 0;
      return `
        <div style="border:1px solid #CBD5E1;border-radius:10px;padding:12px;margin-bottom:12px;page-break-inside:avoid;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E2E8F0;padding-bottom:6px;margin-bottom:8px;">
            <div>
              <div style="font-size:14px;font-weight:800;color:#111827;">${escapePrintHtml(p.title)}</div>
              <div style="font-size:11px;color:#475569;">Scope: ${p.scope.toUpperCase()} · ${escapePrintHtml(p.yearGroup)} · Owner: ${escapePrintHtml(p.ownerName)} · Target Date: ${escapePrintHtml(p.targetDate)}</div>
            </div>
            <div style="font-size:11px;font-weight:800;padding:4px 8px;border-radius:6px;background:#EEF3FF;color:#1E3A8A;text-transform:uppercase;">
              ${escapePrintHtml(p.status)} (${pct}%)
            </div>
          </div>
          <p style="font-size:12px;margin:4px 0;"><strong>KPI Target:</strong> ${escapePrintHtml(p.linkedKpiLabel)} — Baseline ${p.baselineKpiValue}${p.unitSuffix} &rarr; Target ${p.targetKpiValue}${p.unitSuffix}</p>
          <p style="font-size:12px;margin:4px 0;"><strong>Success Criteria:</strong> ${escapePrintHtml(p.successCriteria)}</p>
          <p style="font-size:12px;margin:4px 0;"><strong>Resources:</strong> ${escapePrintHtml(p.resourcesRequired)}</p>
          ${
            p.milestones.length > 0
              ? `<div style="font-size:11px;margin-top:6px;"><strong>Execution Milestones:</strong><ul style="margin:4px 0 0;padding-left:18px;">${p.milestones
                  .map(
                    (m) =>
                      `<li>${m.done ? '✓' : '☐'} ${escapePrintHtml(m.title)} (Due: ${escapePrintHtml(m.dueDate)})</li>`
                  )
                  .join('')}</ul></div>`
              : ''
          }
          ${
            p.evaluation
              ? `<div style="margin-top:8px;padding:8px;border-radius:6px;background:#ECFBF6;border:1px solid #0F8B6D;font-size:11px;">
                  <strong>Evaluation (${escapePrintHtml(p.evaluation.impactRating)}):</strong> Final KPI ${p.evaluation.finalKpiValue}${p.unitSuffix} (Delta: ${(p.evaluation.finalKpiValue - p.baselineKpiValue).toFixed(1)}${p.unitSuffix}). ${escapePrintHtml(p.evaluation.reflection)}<br/>
                  <strong>Next Cycle:</strong> ${escapePrintHtml(p.evaluation.nextSteps)}
                 </div>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  return `
    <div style="font-family:Inter,Arial,sans-serif;color:#111827;padding:14px;">
      <div style="border-bottom:3px solid #0F8B6D;padding-bottom:10px;margin-bottom:14px;">
        <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#0B6650;">
          Newton International School West Bay · Computing Department Improvement Action Plan
        </div>
        <h1 style="margin:4px 0 4px;font-size:20px;">Develop &rarr; Execute &rarr; Evaluate Executive Report</h1>
        <p style="margin:0;font-size:12px;color:#475569;">Prepared by ${escapePrintHtml(teacherName)} · ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
      </div>
      ${rows || '<p>No action plans recorded yet.</p>'}
    </div>
  `;
}

/**
 * Extra #6: Whole-Year Printable Pupil Progress Journey Certificate
 */
export function buildWholeYearPupilCertificateHtml(
  row: StudentTrajectoryRow,
  teacherName: string
): string {
  const band = getAttainmentBandFromMark25(row.overallMark);
  return `
    <div style="font-family:Inter,Georgia,serif;color:#111827;padding:24px;border:6px double #2554D4;border-radius:16px;background:#FDFCF8;">
      <div style="text-align:center;border-bottom:2px solid #D98A16;padding-bottom:14px;margin-bottom:16px;">
        <div style="font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#2554D4;">
          Newton International School West Bay · Doha, Qatar
        </div>
        <h1 style="margin:8px 0 4px;font-size:26px;color:#111827;">Annual Computing Progress Certificate</h1>
        <p style="margin:0;font-size:13px;color:#475569;">Academic Year 2026–2027 · Key Stage 2 Computing</p>
      </div>

      <div style="text-align:center;margin:18px 0;">
        <p style="font-size:13px;color:#475569;margin:0;">This celebrates the whole-year progress and achievement of</p>
        <div style="font-size:28px;font-weight:900;color:#1E3A8A;margin:6px 0;">${escapePrintHtml(row.student.displayName)}</div>
        <div style="font-size:13px;font-weight:700;color:#0B6650;">${escapePrintHtml(row.student.yearGroup)} · Class ${escapePrintHtml(row.student.className)} · Band: ${escapePrintHtml(band)}</div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
        <thead>
          <tr style="background:#EEF3FF;">
            <th style="padding:8px;border:1px solid #CBD5E1;">Term 1 (/25)</th>
            <th style="padding:8px;border:1px solid #CBD5E1;">Term 2 (/25)</th>
            <th style="padding:8px;border:1px solid #CBD5E1;">Term 3 (/25)</th>
            <th style="padding:8px;border:1px solid #CBD5E1;">Year Average</th>
            <th style="padding:8px;border:1px solid #CBD5E1;">Quiz Mastery</th>
          </tr>
        </thead>
        <tbody>
          <tr style="text-align:center;font-weight:800;">
            <td style="padding:10px;border:1px solid #CBD5E1;">${row.term1Mark !== null ? `${row.term1Mark}/25` : '—'}</td>
            <td style="padding:10px;border:1px solid #CBD5E1;">${row.term2Mark !== null ? `${row.term2Mark}/25` : '—'}</td>
            <td style="padding:10px;border:1px solid #CBD5E1;">${row.term3Mark !== null ? `${row.term3Mark}/25` : '—'}</td>
            <td style="padding:10px;border:1px solid #CBD5E1;color:#1E3A8A;">${row.overallMark !== null ? `${row.overallMark}/25` : '—'}</td>
            <td style="padding:10px;border:1px solid #CBD5E1;color:#0B6650;">${row.quizAvgPct !== null ? `${row.quizAvgPct}%` : '—'}</td>
          </tr>
        </tbody>
      </table>

      <div style="display:flex;justify-content:space-between;margin-top:28px;padding-top:14px;border-top:1px solid #CBD5E1;font-size:12px;">
        <div>
          <strong>${escapePrintHtml(teacherName)}</strong><br/>
          KS2 Computing Specialist
        </div>
        <div style="text-align:right;">
          <strong>Date Issued:</strong> ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}
        </div>
      </div>
    </div>
  `;
}
