import type {
  ActionPlanItem,
  AfLDatabase,
  Student,
  TermId,
  YearGroup,
} from '../types/afl';
import { computePupilTermMarkOutOf25, getAttainmentBandFromMark25 } from './aflHelpers';
import { normaliseStrand } from './awardsAndLabHelpers';
import { buildHouseStyleFooterHtml, buildHouseStyleHeaderHtml } from './ipProtection';
import { escapePrintHtml } from './printHelper';

export interface KpiMetricCard {
  key: string;
  label: string;
  value: number;
  unitSuffix: '%' | '/25' | 'pts';
  benchmark: number;
  status: 'exceeding' | 'on-track' | 'focus';
  detail: string;
  ofstedLink?: string;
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

export interface CohortEquityRow {
  groupLabel: string;
  pupilCount: number;
  expectedPlusPct: number;
  greaterDepthPct: number;
  quizAvgPct: number;
  greenPct: number;
}

export interface NcPillarRow {
  pillar: 'Computer Science (CS)' | 'Information Technology (IT)' | 'Digital Literacy & E-Safety (DL)';
  unitsMapped: number;
  greenPct: number;
  quizAvgPct: number;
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
  cohortEquity: CohortEquityRow[];
  ncPillars: NcPillarRow[];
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

  // UK DfE / Ofsted Computing Research Review — 3-Pillar National Curriculum Mapping (CS, IT, DL)
  const mapUnitToPillar = (strand: string): NcPillarRow['pillar'] => {
    const s = strand.toLowerCase();
    if (s.includes('program') || s.includes('algorithm') || s.includes('physical')) {
      return 'Computer Science (CS)';
    }
    if (s.includes('system') || s.includes('network') || s.includes('safety')) {
      return 'Digital Literacy & E-Safety (DL)';
    }
    return 'Information Technology (IT)';
  };
  const pillarOrder: NcPillarRow['pillar'][] = [
    'Computer Science (CS)',
    'Information Technology (IT)',
    'Digital Literacy & E-Safety (DL)',
  ];
  const ncPillars: NcPillarRow[] = pillarOrder.map((pillar) => {
    const unitsInPillar = targetUnits.filter((u) => mapUnitToPillar(u.strand ?? '') === pillar);
    const ids = new Set(unitsInPillar.map((u) => u.id));
    const pAssess = scopedAssessments.filter((a) => ids.has(a.unitId));
    const pScores = scopedScores.filter((g) => ids.has(g.unitId));
    const green = pAssess.filter((a) => a.currentRating === 'green').length;
    return {
      pillar,
      unitsMapped: unitsInPillar.length,
      greenPct: pAssess.length > 0 ? Math.round((green / pAssess.length) * 100) : 0,
      quizAvgPct:
        pScores.length > 0
          ? Math.round(pScores.reduce((s, g) => s + g.bestScorePct, 0) / pScores.length)
          : 0,
    };
  });

  // BSO / Ofsted Disaggregated Cohort Equity Breakdown (All, EAL, SEND, Greater Depth Target)
  const summariseGroup = (groupLabel: string, rows: StudentTrajectoryRow[]): CohortEquityRow => {
    const assessed = rows.filter((r) => r.overallMark !== null);
    const expPlus = assessed.filter((r) => (r.overallMark ?? 0) >= 15).length;
    const gd = assessed.filter((r) => (r.overallMark ?? 0) >= 21).length;
    const withQuiz = rows.filter((r) => r.quizAvgPct !== null);
    return {
      groupLabel,
      pupilCount: rows.length,
      expectedPlusPct: assessed.length > 0 ? Math.round((expPlus / assessed.length) * 100) : 0,
      greaterDepthPct: assessed.length > 0 ? Math.round((gd / assessed.length) * 100) : 0,
      quizAvgPct:
        withQuiz.length > 0
          ? Math.round(withQuiz.reduce((s, r) => s + (r.quizAvgPct ?? 0), 0) / withQuiz.length)
          : 0,
      greenPct:
        rows.length > 0
          ? Math.round(rows.reduce((s, r) => s + r.greenPct, 0) / rows.length)
          : 0,
    };
  };

  const ealRows = trajectories.filter((t) => Boolean(t.student.supportFlags?.eal));
  const sendGroupRows = trajectories.filter((t) => Boolean(t.student.supportFlags?.send));
  const gdGroupRows = trajectories.filter((t) => Boolean(t.student.supportFlags?.greaterDepth));
  const cohortEquity: CohortEquityRow[] = [
    summariseGroup('All Pupils (Whole Cohort)', trajectories),
    summariseGroup('EAL Learners (English as an Additional Language)', ealRows),
    summariseGroup('SEND / Additional Learning Support', sendGroupRows),
    summariseGroup('Greater Depth / High Prior Attainers', gdGroupRows),
  ];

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
    cohortEquity,
    ncPillars,
  };
}

export function buildPrintableKpiReportHtml(report: LongitudinalKpiReport, teacherName: string): string {
  const kpiCards = report.kpis
    .map(
      (k) => `
      <div style="border:1px solid #CBD5E1;border-radius:8px;padding:10px;background:#F8FAFC;page-break-inside:avoid;">
        <div style="font-size:10.5px;font-weight:800;color:#334155;">${escapePrintHtml(k.label)}</div>
        <div style="font-size:21px;font-weight:900;color:${k.status === 'exceeding' ? '#065F46' : k.status === 'on-track' ? '#1E3A8A' : '#B91C1C'};margin:4px 0;">
          ${k.value}${k.unitSuffix}
        </div>
        <div style="font-size:9.5px;color:#64748B;">BSO/Ofsted Benchmark: ${k.benchmark}${k.unitSuffix} · ${escapePrintHtml(k.detail)}</div>
      </div>
    `
    )
    .join('');

  const pillarRows = report.ncPillars
    .map(
      (p) => `
      <tr>
        <td style="padding:7px;border:1px solid #CBD5E1;font-weight:700;">${escapePrintHtml(p.pillar)}</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;">${p.unitsMapped}</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;font-weight:700;">${p.greenPct}%</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;font-weight:700;">${p.quizAvgPct}%</td>
      </tr>
    `
    )
    .join('');

  const equityRows = report.cohortEquity
    .map(
      (c) => `
      <tr>
        <td style="padding:7px;border:1px solid #CBD5E1;font-weight:700;">${escapePrintHtml(c.groupLabel)}</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;">${c.pupilCount}</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;font-weight:700;">${c.expectedPlusPct}%</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;">${c.greaterDepthPct}%</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;">${c.quizAvgPct}%</td>
        <td style="padding:7px;border:1px solid #CBD5E1;text-align:center;">${c.greenPct}%</td>
      </tr>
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
    <div style="font-family:Inter,Arial,sans-serif;color:#111827;">
      ${buildHouseStyleHeaderHtml({
        documentType: 'UK Ofsted / BSO Computing KPI Report',
        title: `${report.scopeLabel} — ${report.yearFilter}`,
        subtitle: `Prepared by ${teacherName} · Cohort Size: ${report.pupilCount} pupils · Aligned to DfE KS2 National Curriculum & BSO Standards`,
        metaRight: [`Scope: ${report.scope.toUpperCase()}`, `Cohort: ${report.pupilCount} pupils`],
      })}

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;">
        ${kpiCards}
      </div>

      <h2 style="font-size:13.5px;color:#1E3A8A;margin:14px 0 6px;">1. DfE National Curriculum 3-Pillar Balance (Ofsted Computing Research Review)</h2>
      <table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:14px;">
        <thead>
          <tr style="background:#EEF3FF;">
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:left;">National Curriculum Pillar</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Units Covered</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Green Mastery</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Quiz Accuracy</th>
          </tr>
        </thead>
        <tbody>${pillarRows}</tbody>
      </table>

      <h2 style="font-size:13.5px;color:#0B6650;margin:14px 0 6px;">2. Disaggregated Cohort Equity Analysis (BSO / Ofsted Inclusion Check)</h2>
      <table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:14px;">
        <thead>
          <tr style="background:#ECFBF6;">
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:left;">Pupil Group</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Pupils</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Expected+</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Greater Depth</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Quiz Avg</th>
            <th style="padding:7px;border:1px solid #CBD5E1;text-align:center;">Green RAG</th>
          </tr>
        </thead>
        <tbody>${equityRows}</tbody>
      </table>

      <h2 style="font-size:13.5px;color:#1E3A8A;margin:14px 0 6px;">3. Computing Strand Performance Breakdown</h2>
      <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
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
      ${buildHouseStyleFooterHtml('UK DfE / BSO Computing KPI Report')}
    </div>
  `;
}

export function buildPrintableActionPlanHtml(plans: ActionPlanItem[], teacherName: string): string {
  const rows = plans
    .map((p, idx) => {
      const doneMs = p.milestones.filter((m) => m.done).length;
      const pct = p.milestones.length > 0 ? Math.round((doneMs / p.milestones.length) * 100) : 0;
      return `
        <div style="border:1.5px solid #CBD5E1;border-radius:10px;padding:12px;margin-bottom:14px;page-break-inside:avoid;background:#FFFFFF;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #E2E8F0;padding-bottom:8px;margin-bottom:8px;gap:12px;">
            <div>
              <div style="font-size:10px;font-weight:800;color:#2554D4;text-transform:uppercase;">
                Priority ${idx + 1} · ${escapePrintHtml(p.ofstedArea || 'Quality of Education (Implementation)')}${p.sdpPriority ? ` · SDP Link: ${escapePrintHtml(p.sdpPriority)}` : ''}
              </div>
              <div style="font-size:15px;font-weight:900;color:#111827;margin-top:2px;">${escapePrintHtml(p.title)}</div>
              <div style="font-size:11px;color:#475569;">Scope: ${p.scope.toUpperCase()} · Cohort: ${escapePrintHtml(p.yearGroup)} · Lead: ${escapePrintHtml(p.ownerName)} · Timescale: ${escapePrintHtml(p.startDate)} → ${escapePrintHtml(p.targetDate)}</div>
            </div>
            <div style="font-size:11px;font-weight:800;padding:4px 10px;border-radius:6px;background:#EEF3FF;color:#1E3A8A;text-transform:uppercase;white-space:nowrap;">
              ${escapePrintHtml(p.status)} (${pct}%)
            </div>
          </div>

          <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:8px;">
            <thead>
              <tr style="background:#F8FAFC;">
                <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;width:24%;">Intent (Starting Point &amp; KPI)</th>
                <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;width:28%;">Implementation (Actions, CPD &amp; Resources)</th>
                <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;width:24%;">Monitoring &amp; Evidence</th>
                <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;width:24%;">Impact &amp; Success Criteria</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="border:1px solid #CBD5E1;padding:6px;vertical-align:top;">
                  <strong>KPI:</strong> ${escapePrintHtml(p.linkedKpiLabel)}<br/>
                  Baseline: <strong>${p.baselineKpiValue}${p.unitSuffix}</strong> &rarr; Target: <strong>${p.targetKpiValue}${p.unitSuffix}</strong><br/>
                  ${p.startingPointEvidence ? `<div style="margin-top:4px;"><strong>Audit Evidence:</strong> ${escapePrintHtml(p.startingPointEvidence)}</div>` : ''}
                </td>
                <td style="border:1px solid #CBD5E1;padding:6px;vertical-align:top;">
                  <strong>Resources:</strong> ${escapePrintHtml(p.resourcesRequired)}<br/>
                  ${p.cpdAndBudget ? `<div style="margin-top:4px;"><strong>CPD / Budget / Time:</strong> ${escapePrintHtml(p.cpdAndBudget)}</div>` : ''}
                  ${
                    p.milestones.length > 0
                      ? `<ul style="margin:5px 0 0;padding-left:15px;">${p.milestones
                          .map((m) => `<li>${m.done ? '✓' : '☐'} ${escapePrintHtml(m.title)} (${escapePrintHtml(m.dueDate)})</li>`)
                          .join('')}</ul>`
                      : ''
                  }
                </td>
                <td style="border:1px solid #CBD5E1;padding:6px;vertical-align:top;">
                  <strong>Methods:</strong> ${escapePrintHtml((p.monitoringMethods ?? ['AfL Data Review', 'Work Scrutiny', 'Pupil Voice']).join(', '))}<br/>
                  ${p.halfTermReview1 ? `<div style="margin-top:4px;"><strong>Mid-Cycle Review:</strong> ${escapePrintHtml(p.halfTermReview1)}</div>` : ''}
                  ${p.evidenceLog.length > 0 ? `<div style="margin-top:4px;"><strong>Evidence Logged:</strong> ${p.evidenceLog.length} note(s)</div>` : ''}
                </td>
                <td style="border:1px solid #CBD5E1;padding:6px;vertical-align:top;">
                  ${escapePrintHtml(p.successCriteria)}
                  ${
                    p.evaluation
                      ? `<div style="margin-top:6px;padding:6px;border-radius:5px;background:#ECFBF6;border:1px solid #0F8B6D;">
                          <strong>${escapePrintHtml(p.evaluation.impactRating)}</strong> (${p.evaluation.finalKpiValue}${p.unitSuffix}): ${escapePrintHtml(p.evaluation.reflection)}<br/>
                          <strong>Next Steps:</strong> ${escapePrintHtml(p.evaluation.nextSteps)}
                        </div>`
                      : ''
                  }
                </td>
              </tr>
            </tbody>
          </table>

          <div style="display:flex;justify-content:space-between;font-size:10px;color:#475569;padding-top:4px;">
            <span><strong>Subject Leader:</strong> ${escapePrintHtml(p.ownerName)}</span>
            <span><strong>SLT / Governor Sign-Off:</strong> ${escapePrintHtml(p.sltSignOff || '_______________________')}</span>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div style="font-family:Inter,Arial,sans-serif;color:#111827;">
      ${buildHouseStyleHeaderHtml({
        documentType: 'UK Ofsted / BSO Subject Leader Action Plan',
        title: 'Computing Department Improvement Plan (Intent · Implementation · Impact)',
        subtitle: `Prepared by ${teacherName} · Evidence-Based Subject Leadership Monitoring & Evaluation Form`,
        accentColor: '#0F8B6D',
        metaRight: [`Priorities: ${plans.length}`, 'Framework: Ofsted EIF & BSO'],
      })}
      ${rows || '<p>No action plans recorded yet.</p>'}
      ${buildHouseStyleFooterHtml('Subject Leader Action Plan · Ofsted/BSO Aligned')}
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
