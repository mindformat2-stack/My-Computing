import type {
  AfLDatabase,
  SchoolAchievementCode,
  SchoolEffortCode,
  Student,
  TermId,
  YearGroup,
} from '../types/afl';
import { buildUtf8Csv, splitArabicAwareName } from './csvExportHelper';
import {
  getAchievementMeta,
  mapAchievementToBsoBand,
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
} from './schoolGradingSystem';

// ============================================================================
// 1. PARENT FAMILY ACCESS CODES (ZERO-FRICTION READ-ONLY FAMILY LINKING)
// ============================================================================

export function buildParentFamilyCode(studentCode: string): string {
  const clean = studentCode.trim().toUpperCase().replace(/^FAM-/, '');
  return `FAM-${clean}`;
}

export function resolveStudentFromFamilyCode(
  rawInput: string,
  students: readonly Student[]
): Student | null {
  const cleaned = rawInput
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/^FAM-?/, '');
  if (!cleaned) return null;
  return students.find((s) => s.active && s.code.toUpperCase() === cleaned) ?? null;
}

export function normaliseParentName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\bmuham+ad\b|\bmoham+ed\b|\bmoham+ad\b|\bmuham+ed\b/g, 'mohammed')
    .replace(/\byous+uf\b|\byous+ef\b|\byus+uf\b/g, 'youssef')
    .replace(/\bomer\b/g, 'omar')
    .replace(/\s+/g, ' ');
}

export function isWithinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      edits += 1;
      if (edits > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export function verifyParentPortalAccess(
  rawFamilyCode: string,
  rawChildName: string,
  students: readonly Student[]
): { ok: true; student: Student } | { ok: false; error: string } {
  const code = rawFamilyCode.trim().toUpperCase().replace(/\s+/g, '').replace(/^FAM(?=[A-Z0-9])/, 'FAM-');
  if (!code.startsWith('FAM-')) {
    return {
      ok: false,
      error:
        'Please enter your official Family Code starting with FAM- (from your parent letter), not the classroom desk code.',
    };
  }
  const childName = normaliseParentName(rawChildName);
  if (childName.length < 2) {
    return {
      ok: false,
      error: 'Please enter your child’s first name or surname to verify family access.',
    };
  }
  const matched = resolveStudentFromFamilyCode(code, students);
  if (!matched) {
    return {
      ok: false,
      error:
        'Family Code not recognised. Please check your parent letter (e.g. FAM-3B01).',
    };
  }
  const normDisplay = normaliseParentName(matched.displayName);
  const candidateTokens = Array.from(
    new Set(
      [
        matched.firstName ?? '',
        matched.lastName ?? '',
        matched.displayName,
        ...matched.displayName.split(/\s+/),
      ]
        .map(normaliseParentName)
        .filter((t) => t.length >= 2)
    )
  );
  const enteredParts = childName.split(' ').filter((t) => t.length >= 2);
  const matches =
    childName === normDisplay ||
    candidateTokens.some((tok) => tok === childName || isWithinOneEdit(tok, childName)) ||
    enteredParts.some((part) => candidateTokens.some((tok) => tok === part || isWithinOneEdit(tok, part)));
  if (!matches) {
    return {
      ok: false,
      error:
        'The name entered does not match that Family Code. Please check your child’s first name or surname.',
    };
  }
  return { ok: true, student: matched };
}

// ============================================================================
// 2. BULK TERMLY REPORT COMMENT GENERATOR (OFFICIAL SCHOOL GRADING + SIMS READY)
// ============================================================================

export type ReportCommentTone = 'warm-encouraging' | 'formal-british' | 'concise-sims';

export interface GeneratedPupilReportComment {
  studentCode: string;
  admissionNumber?: string;
  upn?: string;
  studentName: string;
  className: string;
  yearGroup: YearGroup;
  attainmentBand: 'Greater Depth' | 'Expected' | 'Working Towards' | 'Unassessed';
  achievementCode: SchoolAchievementCode;
  achievementLabel: string;
  achievementDescriptor: string;
  effortCode: SchoolEffortCode;
  effortLabel: string;
  greenPct: number;
  quizAvgPct: number | null;
  termMarkOutOf25: number | null;
  comment: string;
  targetNextStep: string;
}

export function generateTermReportCommentForPupil(
  db: AfLDatabase,
  student: Student,
  term: TermId,
  tone: ReportCommentTone = 'formal-british'
): GeneratedPupilReportComment {
  const firstName = student.firstName || student.displayName.split(' ')[0] || 'This pupil';
  const termUnits = db.units.filter((u) => u.yearGroup === student.yearGroup && u.term === term);
  const termUnitIds = new Set(termUnits.map((u) => u.id));
  const unitTitles = termUnits.map((u) => u.title).slice(0, 2);
  const unitSummary =
    unitTitles.length === 2
      ? `${unitTitles[0]} and ${unitTitles[1]}`
      : unitTitles[0] || `${student.yearGroup} Computing`;

  const assessments = db.assessments.filter(
    (a) => a.studentCode === student.code && !a.absent && termUnitIds.has(a.unitId) && a.currentRating
  );
  const greens = assessments.filter((a) => a.currentRating === 'green').length;
  const greenPct = assessments.length > 0 ? Math.round((greens / assessments.length) * 100) : 0;

  const termLessonIds = new Set(
    db.lessons.filter((l) => termUnitIds.has(l.unitId)).map((l) => l.id)
  );
  const scores = db.gameScores.filter(
    (g) => g.studentCode === student.code && termLessonIds.has(g.lessonId)
  );
  const quizAvgPct =
    scores.length > 0
      ? Math.round(scores.reduce((sum, s) => sum + s.bestScorePct, 0) / scores.length)
      : null;

  const resolvedAch = resolvePupilTermAchievement({ db, studentCode: student.code, term });
  const resolvedEff = resolvePupilTermEffort({ db, studentCode: student.code, term });
  const termMarkOutOf25 = resolvedAch.termMarkOutOf25;
  const achievementCode = resolvedAch.code;
  const achMeta = getAchievementMeta(achievementCode);
  const attainmentBand = mapAchievementToBsoBand(achievementCode);
  const effortCode = resolvedEff.code;
  const effortLabel = resolvedEff.label;

  const submissionsCount = (db.settings.schedule.pupilSubmissions ?? []).filter(
    (s) => s.studentCode === student.code && termUnitIds.has(s.unitId)
  ).length;

  const latestFeedback = (db.settings.schedule.lessonFeedback ?? []).find(
    (f) => f.studentCode === student.code && termUnitIds.has(f.unitId)
  );

  const strandLabels = termUnits.map((u) => (u.strand ?? '').toLowerCase());
  const hasProgramming = strandLabels.some((s) => s.includes('programming'));
  const hasData = strandLabels.some((s) => s.includes('data'));
  const hasMedia = strandLabels.some((s) => s.includes('media'));

  const strandFocus = hasProgramming
    ? 'designing, testing, and debugging structured programs'
    : hasData
      ? 'organising, querying, and analysing structured data sets'
      : hasMedia
        ? 'planning, editing, and evaluating digital media for a clear audience and purpose'
        : 'explaining how digital devices, computer systems, and networks connect safely';

  const gradeTargetByCode: Record<SchoolAchievementCode, string> = {
    M: `Continue extending mastery by justifying design choices, optimising solutions, and evaluating outcomes when ${strandFocus}.`,
    WD: `Build further depth by decomposing multi-step challenges independently and explaining reasoning using precise KS2 Computing vocabulary while ${strandFocus}.`,
    P: `Consolidate strong understanding by testing work systematically, reviewing success criteria carefully, and explaining key terms while ${strandFocus}.`,
    C: `Develop greater independence by checking each step against the lesson success criteria and using key vocabulary confidently when ${strandFocus}.`,
    D: `Use the step-by-step worked examples, visual clues, and unit Word Wall to practise core skills steadily when ${strandFocus}.`,
    Unassessed: `Continue engaging actively with lesson slides, vocabulary cards, and practical tasks when ${strandFocus}.`,
  };

  const targetNextStep = latestFeedback?.ebi || gradeTargetByCode[achievementCode];

  const evidenceClause =
    submissionsCount > 0
      ? ` ${firstName} submitted ${submissionsCount} practical Computing ${submissionsCount === 1 ? 'project' : 'projects'} to their digital portfolio.`
      : '';
  const quizClause =
    quizAvgPct !== null ? ` Retrieval check-ins averaged ${quizAvgPct}%.` : '';
  const effortClause = ` Effort is ${effortLabel} (${effortCode}).`;

  const cleanDescriptorSuffix = achMeta.officialDescriptor
    .replace(new RegExp(`^${achMeta.shortLabel}\\s*[-–—:]\\s*`, 'i'), '')
    .trim();

  const achPhrase =
    achievementCode !== 'Unassessed'
      ? achMeta.shortLabel === achMeta.officialDescriptor || !cleanDescriptorSuffix
        ? `${achMeta.shortLabel} (${achievementCode})`
        : `${achMeta.shortLabel} (${achievementCode} — ${cleanDescriptorSuffix})`
      : 'engaging well in weekly Computing lab sessions';

  let comment = '';
  if (tone === 'concise-sims') {
    comment = `In ${term} Computing (${unitSummary}), ${firstName} achieved ${achPhrase} (${greenPct}% Green objectives).${effortClause}${quizClause} Next step: ${targetNextStep}`;
  } else if (tone === 'warm-encouraging') {
    comment = `${firstName} has worked during ${term} Computing across ${unitSummary}, achieving ${achPhrase}.${effortClause}${evidenceClause}${quizClause} Moving forward, ${firstName} will benefit from this next step: ${targetNextStep}`;
  } else {
    comment = `Throughout ${term}, ${firstName} achieved ${achPhrase} in Key Stage 2 Computing across ${unitSummary} (${greenPct}% secure objectives).${effortClause}${evidenceClause}${quizClause} Target for next term: ${targetNextStep}`;
  }

  return {
    studentCode: student.code,
    ...(student.admissionNumber ? { admissionNumber: student.admissionNumber } : {}),
    ...(student.upn ? { upn: student.upn } : {}),
    studentName: student.displayName,
    className: student.className,
    yearGroup: student.yearGroup,
    attainmentBand,
    achievementCode,
    achievementLabel: achMeta.shortLabel,
    achievementDescriptor: achMeta.officialDescriptor,
    effortCode,
    effortLabel,
    greenPct,
    quizAvgPct,
    termMarkOutOf25,
    comment,
    targetNextStep,
  };
}

export function buildSimsReportCommentsCsv(rows: readonly GeneratedPupilReportComment[]): string {
  const header = [
    'AdNo',
    'UPN',
    'Surname',
    'Forename',
    'Student Code',
    'Student Name',
    'Class',
    'Year Group',
    'Achievement Grade',
    'Achievement Descriptor',
    'Effort Grade',
    'Effort Descriptor',
    'BSO Attainment Band',
    'Term Mark (/25)',
    'Green Objectives (%)',
    'Quiz Avg (%)',
    'Report Comment',
    'Next Step Target',
  ];
  return buildUtf8Csv(
    header,
    rows.map((r) => {
      const { forename, surname } = splitArabicAwareName({ displayName: r.studentName });
      return [
        r.admissionNumber ?? '',
        r.upn ?? '',
        surname,
        forename,
        r.studentCode,
        r.studentName,
        r.className,
        r.yearGroup,
        r.achievementCode,
        r.achievementDescriptor,
        r.effortCode,
        r.effortLabel,
        r.attainmentBand,
        r.termMarkOutOf25,
        r.greenPct,
        r.quizAvgPct,
        r.comment,
        r.targetNextStep,
      ];
    })
  );
}

// ============================================================================
// 3. PROACTIVE EARLY-WARNING & INTERVENTION RADAR
// ============================================================================

export type RadarSeverity = 'high' | 'medium' | 'info';
export type RadarCategory = 'attainment' | 'attendance' | 'homework' | 'hardware';

export interface EarlyWarningSignal {
  id: string;
  severity: RadarSeverity;
  category: RadarCategory;
  title: string;
  detail: string;
  className?: string;
  studentCode?: string;
  recommendedAction: string;
}

export function computeEarlyWarningRadar(
  db: AfLDatabase,
  filterClassName?: string
): EarlyWarningSignal[] {
  const alerts: EarlyWarningSignal[] = [];
  const activeStudents = db.students.filter(
    (s) => s.active && (!filterClassName || s.className === filterClassName)
  );

  for (const student of activeStudents) {
    // 1. Consecutive low quiz scores (<50% on 2+ lessons)
    const scores = db.gameScores
      .filter((g) => g.studentCode === student.code)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    if (scores.length >= 2 && scores[0].bestScorePct < 50 && scores[1].bestScorePct < 50) {
      alerts.push({
        id: `low-streak-${student.code}`,
        severity: 'high',
        category: 'attainment',
        title: `${student.displayName} (${student.className}) — 2 Low Quiz Scores in a Row`,
        detail: `Recent scores: ${scores[1].bestScorePct}% and ${scores[0].bestScorePct}%.`,
        className: student.className,
        studentCode: student.code,
        recommendedAction: 'Assign a Guided Support Help Pack and check in during the first 5 minutes.',
      });
    }

    // 2. Zero Green ratings across 3+ assessed objectives
    const studentAssessments = db.assessments.filter(
      (a) => a.studentCode === student.code && !a.absent && a.currentRating
    );
    const hasAnyGreen = studentAssessments.some((a) => a.currentRating === 'green');
    if (studentAssessments.length >= 3 && !hasAnyGreen) {
      alerts.push({
        id: `no-green-${student.code}`,
        severity: 'medium',
        category: 'attainment',
        title: `${student.displayName} (${student.className}) — Zero Green Objectives Yet`,
        detail: `${studentAssessments.length} objectives assessed, all currently Red or Amber.`,
        className: student.className,
        studentCode: student.code,
        recommendedAction: 'Pair with a Verified Green Lab Mentor and review key vocabulary.',
      });
    }

    // 3. Unresolved absentee catch-up lessons
    const completedSet = new Set(
      (db.settings.schedule.catchUpCompletions ?? [])
        .filter((c) => c.studentCode === student.code)
        .map((c) => c.lessonId)
    );
    const missedLessons = new Set(
      db.assessments
        .filter((a) => a.studentCode === student.code && a.absent && !completedSet.has(a.lessonId))
        .map((a) => a.lessonId)
    );
    if (missedLessons.size > 0) {
      alerts.push({
        id: `catchup-${student.code}`,
        severity: 'info',
        category: 'attendance',
        title: `${student.displayName} (${student.className}) — ${missedLessons.size} Pending Catch-Up ${missedLessons.size === 1 ? 'Lesson' : 'Lessons'}`,
        detail: 'Marked absent previously; automatic Catch-Up Mission is queued on their portal.',
        className: student.className,
        studentCode: student.code,
        recommendedAction: 'Verify the 5-minute Catch-Up Mission completes at the start of next lab.',
      });
    }
  }

  // 4. Overdue homework cluster per class
  const nowMs = Date.now();
  for (const hw of db.settings.schedule.homeworkAssignments ?? []) {
    if (filterClassName && hw.className !== filterClassName) continue;
    if (Date.parse(hw.dueAt) < nowMs) {
      const classPupils = db.students.filter((s) => s.active && s.className === hw.className);
      const missingCount = classPupils.filter((s) => !hw.submissions[s.code]).length;
      if (classPupils.length > 0 && missingCount >= Math.max(3, Math.ceil(classPupils.length * 0.3))) {
        alerts.push({
          id: `hw-overdue-${hw.id}`,
          severity: 'medium',
          category: 'homework',
          title: `Class ${hw.className} — ${missingCount} Missing "${hw.title}"`,
          detail: `Due ${new Date(hw.dueAt).toLocaleDateString()} · ${classPupils.length - missingCount}/${classPupils.length} submitted.`,
          className: hw.className,
          recommendedAction: 'Send a class notice reminder or allow 10 minutes of catch-up time.',
        });
      }
    }
  }

  // 5. Lab PC active hardware faults
  const activeFaults = Object.values(db.settings.schedule.labPcFaults ?? {}).filter(Boolean);
  if (activeFaults.length > 0) {
    alerts.push({
      id: `lab-faults-active`,
      severity: activeFaults.length >= 3 ? 'high' : 'medium',
      category: 'hardware',
      title: `Computer Lab — ${activeFaults.length} Active PC ${activeFaults.length === 1 ? 'Fault' : 'Faults'} Open`,
      detail: `Affected stations: ${activeFaults.map((f) => `PC #${f.pcNumber}`).join(', ')}.`,
      recommendedAction: 'Check Computer Lab fault log and re-seat affected pupils before the next lesson.',
    });
  }

  const order: Record<RadarSeverity, number> = { high: 0, medium: 1, info: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 30);
}

// ============================================================================
// 4. BASELINE -> END-OF-UNIT PROGRESS DELTA CALCULATOR
// ============================================================================

export interface UnitProgressDeltaRow {
  studentCode: string;
  studentName: string;
  className: string;
  unitId: string;
  baselinePct: number | null;
  endOfUnitPct: number | null;
  deltaPct: number | null;
  termMarkOutOf25: number | null;
}

export function computeBaselineToEndOfUnitDeltas(
  db: AfLDatabase,
  unitId: string,
  className?: string
): UnitProgressDeltaRow[] {
  const attempts = (db.settings.schedule.onlineExamAttempts ?? []).filter(
    (a) => a.unitId === unitId && (!className || a.className === className)
  );
  const byStudent = new Map<string, UnitProgressDeltaRow>();

  for (const att of attempts) {
    const existing = byStudent.get(att.studentCode) ?? {
      studentCode: att.studentCode,
      studentName: att.studentName,
      className: att.className,
      unitId,
      baselinePct: null,
      endOfUnitPct: null,
      deltaPct: null,
      termMarkOutOf25: null,
    };
    if (att.examKind === 'baseline') {
      existing.baselinePct =
        existing.baselinePct === null ? att.scorePct : Math.max(existing.baselinePct, att.scorePct);
    } else {
      existing.endOfUnitPct =
        existing.endOfUnitPct === null
          ? att.scorePct
          : Math.max(existing.endOfUnitPct, att.scorePct);
      existing.termMarkOutOf25 = Math.max(existing.termMarkOutOf25 ?? 0, att.termMarkOutOf25);
    }
    if (existing.baselinePct !== null && existing.endOfUnitPct !== null) {
      existing.deltaPct = existing.endOfUnitPct - existing.baselinePct;
    }
    byStudent.set(att.studentCode, existing);
  }

  return Array.from(byStudent.values()).sort((a, b) => a.studentName.localeCompare(b.studentName));
}
