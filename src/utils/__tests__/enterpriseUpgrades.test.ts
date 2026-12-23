import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import { type ActionPlanItem, isAdminRole } from '../../types/afl';
import { shuffleQuestionOptions } from '../answerShuffle';
import {
  buildExamMarkSchemeHtml,
  buildExamPupilHtml,
  EXAM_QUESTION_TYPE_CATALOG,
  generateExamPaper,
  wrapAsWordDoc,
} from '../examGeneratorEngine';
import {
  applySchoolTemplateToHtml,
  buildSchoolTemplateFromLines,
} from '../examTemplateEngine';
import {
  buildPrintableActionPlanHtml,
  buildPrintableKpiReportHtml,
  buildWholeYearPupilCertificateHtml,
  computeLongitudinalKpiReport,
} from '../longitudinalAnalyticsEngine';
import {
  createDefaultBellSchedule,
  formatCountdownMmSs,
  getActiveLessonDurationMinutes,
  getLivePeriodStatus,
  isRamadanTimetableActive,
  isSchoolInSessionNow,
} from '../schoolTimetableEngine';
import { generateShortTermPlan } from '../shortTermPlanGenerator';
import {
  interpretTeacherAgentPrompt,
  runPlatformHealthSweep,
} from '../teacherAgentEngine';

test('Role hierarchy: isAdminRole grants super_admin and admin only', () => {
  assert.equal(isAdminRole('super_admin'), true);
  assert.equal(isAdminRole('admin'), true);
  assert.equal(isAdminRole('teacher'), false);
  assert.equal(isAdminRole('cover'), false);
  assert.equal(isAdminRole('slt'), false);
});

test('Answer shuffle preserves exact correct option text, varies indices, and avoids repeated positions', () => {
  const options = ['Algorithm', 'Variable', 'Loop', 'Debugger'];
  const originalCorrect = options[1]; // 'Variable'

  const seenIndices = new Set<number>();
  let avoidedCount = 0;

  for (let i = 0; i < 40; i++) {
    const res = shuffleQuestionOptions(options, 1, 2);
    assert.equal(res.options.length, 4);
    assert.equal(res.options[res.correctIndex], originalCorrect);
    assert.deepEqual([...res.options].sort(), [...options].sort());
    seenIndices.add(res.correctIndex);
    if (res.correctIndex !== 2) avoidedCount += 1;
  }

  assert.equal(avoidedCount, 40, 'avoidCorrectIndex should always move correct answer off avoided slot');
  assert.ok(seenIndices.size >= 2, 'Fisher-Yates shuffle should distribute correct answers across positions');
});

test('School timetable engine: Normal vs Ramadan mode, duration scaling, and live countdown status', () => {
  const normalSchedule = createDefaultBellSchedule();
  assert.equal(isRamadanTimetableActive(normalSchedule, new Date('2026-10-12T06:00:00Z')), false);
  const normalInfo = getActiveLessonDurationMinutes(normalSchedule, new Date('2026-10-12T06:00:00Z'));
  assert.equal(normalInfo.mode, 'normal');
  assert.ok(
    normalInfo.durationMinutes >= 45 && normalInfo.durationMinutes <= 60,
    `Expected normal lesson ~50m, got ${normalInfo.durationMinutes}`
  );

  const forcedRamadan = { ...normalSchedule, forceRamadanMode: true };
  assert.equal(isRamadanTimetableActive(forcedRamadan, new Date('2026-10-12T06:00:00Z')), true);
  const ramadanInfo = getActiveLessonDurationMinutes(forcedRamadan, new Date('2026-10-12T06:00:00Z'));
  assert.equal(ramadanInfo.mode, 'ramadan');
  assert.ok(
    ramadanInfo.durationMinutes < normalInfo.durationMinutes,
    `Ramadan duration (${ramadanInfo.durationMinutes}) should be shorter than Normal (${normalInfo.durationMinutes})`
  );

  // Sunday 2026-10-11 07:40 Qatar time = 04:40 UTC -> inside P1 (07:30-08:20)
  const live = getLivePeriodStatus(
    normalSchedule,
    {
      teacherId: 'super_admin_primary',
      showLiveTimer: true,
      slots: [{ day: 'Sun', periodId: 'p1', className: '4A', room: 'Computing Lab 1' }],
    },
    new Date('2026-10-11T04:40:00Z')
  );
  assert.equal(live.weekday, 'Sun');
  assert.equal(live.activePeriod?.id, 'p1');
  assert.equal(live.activeSlot?.className, '4A');
  assert.ok(live.remainingSec > 0);
  assert.equal(formatCountdownMmSs(125), '02:05');
});

test('Exam generator builds Theoretical, Practical, and Combined papers with pupil HTML, mark scheme & Word doc', () => {
  const db = createSeedDatabase();
  const y4Unit = db.units.find((u) => u.yearGroup === 'Year 4');
  assert.ok(y4Unit);

  for (const examType of ['theoretical', 'practical', 'combined'] as const) {
    const paper = generateExamPaper({
      db,
      yearGroup: 'Year 4',
      scope: 'unit',
      unitId: y4Unit.id,
      examType,
      tier: 'mixed',
      durationMinutes: 45,
      createdBy: 'Mr. Mohammed Omar',
    });

    assert.ok(paper.id.length > 4);
    assert.ok(paper.title.includes('Year 4'));
    if (examType !== 'practical') {
      assert.ok(paper.theoreticalQuestions.length >= 4, `Expected theoretical questions for ${examType}`);
    }
    if (examType !== 'theoretical') {
      assert.ok(paper.practicalBrief, `Expected practical brief for ${examType}`);
      const rubricTotal = paper.practicalBrief.rubric.reduce((acc, r) => acc + r.maxMarks, 0);
      assert.equal(rubricTotal, 25, 'Practical rubric should total 25 marks');
    }

    const pupilHtml = buildExamPupilHtml(paper);
    const markSchemeHtml = buildExamMarkSchemeHtml(paper);
    const wordDoc = wrapAsWordDoc(paper.title, pupilHtml);

    assert.ok(pupilHtml.includes('Newton International School West Bay'));
    assert.ok(markSchemeHtml.toLowerCase().includes('confidential'));
    assert.ok(wordDoc.includes('urn:schemas-microsoft-com:office:word'));
  }
});

test('Longitudinal KPI analytics, Action Plan HTML & Whole-Year Pupil Certificate compute cleanly', () => {
  const db = createSeedDatabase();
  const report = computeLongitudinalKpiReport({
    db,
    scope: 'year',
    yearFilter: 'All KS2',
  });

  assert.equal(report.kpis.length, 8, 'Should compute all 8 real-data department KPIs');
  assert.equal(report.trajectories.length, 4);
  assert.ok(report.strands.length >= 4);

  const kpiHtml = buildPrintableKpiReportHtml(report, 'Mr. Mohammed Omar');
  assert.ok(kpiHtml.includes('KPI'));

  const samplePlan: ActionPlanItem = {
    id: 'ap-1',
    title: 'Improve Year 4 Debugging Confidence',
    scope: 'term',
    yearGroup: 'Year 4',
    linkedKpiKey: 'green-rate',
    linkedKpiLabel: 'Verified Green Mastery',
    baselineKpiValue: 54,
    targetKpiValue: 80,
    unitSuffix: '%',
    ownerName: 'Mr. Mohammed Omar',
    successCriteria: '80% of Year 4 pupils reach Verified Green in Programming units.',
    resourcesRequired: 'PRIMM Trace cards and Scratch Visual Coding Guide',
    startDate: '2027-01-05',
    targetDate: '2027-03-15',
    status: 'in-progress',
    milestones: [
      { id: 'm1', title: 'Run PRIMM Trace starter for 3 weeks', dueDate: '2027-01-25', done: true, completedAt: '2027-01-20' },
      { id: 'm2', title: 'Re-check Unit 3 heatmap RAG', dueDate: '2027-02-20', done: false },
    ],
    evidenceLog: [
      { id: 'e1', date: '2027-01-21', author: 'Mr. Mohammed Omar', note: '4A Green rate rose by 14%' },
    ],
    createdAt: '2027-01-05T08:00:00Z',
    updatedAt: '2027-01-21T08:00:00Z',
  };

  const planHtml = buildPrintableActionPlanHtml([samplePlan], 'Mr. Mohammed Omar');
  assert.ok(planHtml.includes('Improve Year 4 Debugging Confidence'));

  const certHtml = buildWholeYearPupilCertificateHtml(
    report.trajectories[0],
    'Mr. Mohammed Omar'
  );
  assert.ok(certHtml.includes(report.trajectories[0].student.displayName));
});

test('Short Term Plan generator scales timings for Ramadan mode and injects extra resource links', () => {
  const db = createSeedDatabase();
  const unit = db.units.find((u) => u.yearGroup === 'Year 4')!;
  const lesson = db.lessons.find((l) => l.unitId === unit.id)!;

  db.settings.schedule.schoolExtraResourceLinks = [
    {
      id: 'ext-1',
      title: 'BBC Bitesize Computing Networks',
      url: 'https://www.bbc.co.uk/bitesize/topics/zs7s4wx',
      note: 'Visual explanation of school networks',
      scope: 'unit',
      yearGroup: 'Year 4',
      unitId: unit.id,
      category: 'interactive',
      visibleToPupils: true,
      createdBy: 'Mr. Mohammed Omar',
      createdAt: '2026-10-10T08:00:00Z',
    },
  ];

  const normalStp = generateShortTermPlan({ lesson, unit, db });
  assert.ok(
    normalStp.data.resources.includes('BBC Bitesize Computing Networks'),
    'STP should include teacher-added extra resource links'
  );

  db.settings.schedule.schoolBellSchedule = {
    ...createDefaultBellSchedule(),
    forceRamadanMode: true,
  };
  const ramadanStp = generateShortTermPlan({ lesson, unit, db });
  assert.ok(
    ramadanStp.data.starterActivity.includes('Ramadan') &&
      ramadanStp.data.mainActivity !== normalStp.data.mainActivity,
    'Ramadan mode should scale STP lesson timings'
  );
});

test('Firestore security rules include multi-teacher staffMembers, exams, actionPlans & driveFiles collections', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rulesText = fs.readFileSync(rulesPath, 'utf8');
  assert.ok(rulesText.includes('function isSchoolStaff(schoolId)'));
  assert.ok(rulesText.includes('function isSchoolAdmin(schoolId)'));
  assert.ok(rulesText.includes('match /staffMembers/{staffId}'));
  assert.ok(rulesText.includes('match /exams/{examId}'));
  assert.ok(rulesText.includes('match /actionPlans/{planId}'));
  assert.ok(rulesText.includes('match /driveFiles/{fileId}'));
});

test('Whole-school exam & mark scheme templates wrap generated 8-type exams cleanly', () => {
  const db = createSeedDatabase();
  const y5Unit = db.units.find((u) => u.yearGroup === 'Year 5')!;
  assert.equal(EXAM_QUESTION_TYPE_CATALOG.length, 7, 'Should list all 7 theoretical question types (+ practical rubric)');

  const customExamTpl = buildSchoolTemplateFromLines({
    kind: 'exam-paper',
    fileName: 'NIS_Official_Exam_2027.docx',
    fileFormat: 'docx',
    lines: [
      'Newton International School West Bay — Official Whole-School Paper',
      'Key Stage 2 Computing Department',
      'Academic Year 2026-2027',
      'Read all instructions carefully before beginning.',
    ],
    uploadedBy: 'Mr. Mohammed Omar',
  });

  const paper = generateExamPaper({
    db,
    yearGroup: 'Year 5',
    scope: 'unit',
    unitId: y5Unit.id,
    examType: 'combined',
    tier: 'mixed',
    createdBy: 'Mr. Mohammed Omar',
  });

  const sections = new Set(paper.theoreticalQuestions.map((q) => q.section));
  assert.ok(sections.has('mcq'), 'Should include MCQ questions');
  assert.ok(sections.has('matching'), 'Should include Keyword Matching questions');
  assert.ok(sections.has('fill-blank'), 'Should include Fill-in-the-Blank questions');
  assert.ok(sections.has('short-answer'), 'Should include Short-Answer questions');
  assert.ok(sections.has('sequence'), 'Should include Algorithm Ordering questions');
  assert.ok(sections.has('scenario'), 'Should include E-Safety Scenario questions');

  const html = buildExamPupilHtml(paper, customExamTpl);
  assert.ok(html.includes('Official Whole-School Paper'));
  assert.ok(html.includes('NIS_Official_Exam_2027.docx'));

  const placeholderTpl = buildSchoolTemplateFromLines({
    kind: 'mark-scheme',
    fileName: 'School_MS.html',
    fileFormat: 'html',
    lines: ['School MS'],
    rawHtml: '<section><h1>{{TITLE}}</h1><div>{{MARK_SCHEME_TABLE}}</div></section>',
    uploadedBy: 'Admin',
  });
  const msHtml = applySchoolTemplateToHtml({
    template: placeholderTpl,
    kind: 'mark-scheme',
    title: 'Test Mark Scheme',
    subtitle: 'Staff',
    durationMinutes: 45,
    totalMarks: 40,
    bodyHtml: '<table><tr><td>Q1</td></tr></table>',
  });
  assert.ok(msHtml.includes('<h1>Test Mark Scheme</h1>'));
  assert.ok(msHtml.includes('<table><tr><td>Q1</td></tr></table>'));
});

test('Teacher Assistant & Maintenance Agents interpret tasks safely and run health sweeps', () => {
  const db = createSeedDatabase();
  const sweep = runPlatformHealthSweep(db);
  assert.ok(sweep.healthScore >= 45 && sweep.healthScore <= 100);
  assert.ok(sweep.summary.length > 10);

  const ramadanResp = interpretTeacherAgentPrompt('Switch Ramadan timetable on', db, 'Mr. Mohammed Omar');
  assert.equal(ramadanResp.proposedAction?.kind, 'toggle_ramadan_mode');
  assert.equal(ramadanResp.proposedAction?.payload.enabled, true);

  const examResp = interpretTeacherAgentPrompt('Generate a Year 6 Combined Exam', db, 'Mr. Mohammed Omar');
  assert.equal(examResp.proposedAction?.kind, 'generate_and_save_exam');
  assert.equal(examResp.proposedAction?.payload.yearGroup, 'Year 6');

  const digestResp = interpretTeacherAgentPrompt('Draft Friday parent digest', db, 'Mr. Mohammed Omar');
  assert.ok(digestResp.copyableOutput?.content.includes('Newton International School West Bay'));
});

test('After-school Home Mode detector switches cleanly based on Qatar bell hours & Fri-Sat weekend', () => {
  const schedule = createDefaultBellSchedule();
  // Sunday 09:00 Qatar time = 06:00 UTC -> IN school hours
  const inSchool = isSchoolInSessionNow(schedule, new Date('2026-10-11T06:00:00Z'));
  assert.equal(inSchool.inSchoolHours, true);
  assert.equal(inSchool.reason, 'school-hours');

  // Sunday 17:30 Qatar time = 14:30 UTC -> AFTER school -> Home Mode!
  const afterSchool = isSchoolInSessionNow(schedule, new Date('2026-10-11T14:30:00Z'));
  assert.equal(afterSchool.inSchoolHours, false);
  assert.equal(afterSchool.reason, 'after-school');

  // Friday 10:00 Qatar time = 07:00 UTC -> Qatar Weekend -> Home Mode!
  const weekend = isSchoolInSessionNow(schedule, new Date('2026-10-16T07:00:00Z'));
  assert.equal(weekend.inSchoolHours, false);
  assert.equal(weekend.reason, 'weekend');
});

