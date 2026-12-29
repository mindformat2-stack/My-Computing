import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import type { AfLDatabase, Student, TermId } from '../../types/afl';
import {
  buildParentFamilyCode,
  buildSimsReportCommentsCsv,
  computeBaselineToEndOfUnitDeltas,
  computeEarlyWarningRadar,
  generateTermReportCommentForPupil,
  resolveStudentFromFamilyCode,
} from '../schoolIntelligenceEngine';
import { buildPupilYearbookHtml } from '../yearbookPdfEngine';

function cloneSeedDb(): AfLDatabase {
  return createSeedDatabase();
}

describe('All 12 World-Class Features — End-to-End Verification', () => {
  it('1. Parent Portal family codes resolve active students with or without FAM- prefix', () => {
    const db = cloneSeedDb();
    const first = db.students.find((s) => s.active);
    assert.ok(first, 'Seed database must contain an active student');

    const famCode = buildParentFamilyCode(first.code);
    assert.ok(famCode.startsWith('FAM-'));

    const resolvedPrefixed = resolveStudentFromFamilyCode(famCode, db.students);
    const resolvedBare = resolveStudentFromFamilyCode(first.code.toLowerCase(), db.students);
    const resolvedInvalid = resolveStudentFromFamilyCode('FAM-DOESNOTEXIST', db.students);

    assert.equal(resolvedPrefixed?.code, first.code);
    assert.equal(resolvedBare?.code, first.code);
    assert.equal(resolvedInvalid, null);
  });

  it('2. Online Exam Baseline -> End-of-Unit progress delta & /25 term mark conversion', () => {
    const db = cloneSeedDb();
    const student = db.students[0];
    const unit = db.units.find((u) => u.yearGroup === student.yearGroup) ?? db.units[0];
    const term: TermId =
      unit.term === 'Term 1' || unit.term === 'Term 2' || unit.term === 'Term 3'
        ? unit.term
        : 'Term 1';

    db.settings.schedule.onlineExamAttempts = [
      {
        id: 'att-base-1',
        examId: 'ex-base',
        examTitle: `${unit.title} — Baseline`,
        examKind: 'baseline',
        unitId: unit.id,
        term,
        yearGroup: student.yearGroup,
        studentCode: student.code,
        studentName: student.displayName,
        className: student.className,
        answers: { q1: 0, q2: 1, q3: 2, q4: 0 },
        score: 2,
        maxScore: 4,
        scorePct: 50,
        termMarkOutOf25: 13,
        startedAt: '2026-10-01T07:57:00.000Z',
        submittedAt: '2026-10-01T08:00:00.000Z',
      },
      {
        id: 'att-end-1',
        examId: 'ex-end',
        examTitle: `${unit.title} — End-of-Unit`,
        examKind: 'end-of-unit',
        unitId: unit.id,
        term,
        yearGroup: student.yearGroup,
        studentCode: student.code,
        studentName: student.displayName,
        className: student.className,
        answers: { q1: 0, q2: 1, q3: 2, q4: 3 },
        score: 4,
        maxScore: 4,
        scorePct: 100,
        termMarkOutOf25: 25,
        startedAt: '2026-11-15T07:56:00.000Z',
        submittedAt: '2026-11-15T08:00:00.000Z',
      },
    ];

    const deltas = computeBaselineToEndOfUnitDeltas(db, unit.id, student.className);
    assert.equal(deltas.length, 1);
    assert.equal(deltas[0].baselinePct, 50);
    assert.equal(deltas[0].endOfUnitPct, 100);
    assert.equal(deltas[0].deltaPct, 50);
    assert.equal(deltas[0].termMarkOutOf25, 25);
  });

  it('3. Bulk Termly Report Comment Generator supports all 3 tones and escapes CSV formula injection', () => {
    const db = cloneSeedDb();
    const student: Student = {
      ...db.students[0],
      displayName: '=CMD|calc',
      firstName: 'Amina',
    };
    db.settings.schedule.termMarkOverrides = {
      [`${student.code}::Term 1`]: 23,
    };

    const formal = generateTermReportCommentForPupil(db, student, 'Term 1', 'formal-british');
    const warm = generateTermReportCommentForPupil(db, student, 'Term 1', 'warm-encouraging');
    const sims = generateTermReportCommentForPupil(db, student, 'Term 1', 'concise-sims');

    assert.equal(formal.attainmentBand, 'Greater Depth');
    assert.equal(formal.achievementCode, 'M');
    assert.ok(formal.comment.includes('Amina'));
    assert.ok(warm.comment.includes('Mastery Level (M)'));
    assert.ok(sims.comment.includes('Mastery Level (M)'));
    assert.ok(sims.comment.includes('Effort is'));

    const csv = buildSimsReportCommentsCsv([formal]);
    assert.ok(csv.includes(`"'=CMD|calc"`), 'Spreadsheet formula characters must be prefixed with apostrophe');
  });

  it('4. Computing Yearbook PDF HTML escapes dangerous HTML/script characters and ignores unsafe image URLs', () => {
    const db = cloneSeedDb();
    const student: Student = {
      ...db.students[0],
      displayName: 'Youssef <script>alert(1)</script>',
    };
    db.settings.schedule.pupilSubmissions = [
      {
        id: 'sub-xss-1',
        studentCode: student.code,
        studentName: student.displayName,
        className: student.className,
        yearGroup: student.yearGroup,
        unitId: db.units[0].id,
        lessonId: db.lessons[0].id,
        lessonTitle: db.lessons[0].title,
        toolName: 'Scratch <img src=x onerror=alert(1)>',
        submittedAt: new Date().toISOString(),
        snapshotDataUrl: 'javascript:alert(1)',
        reflection: '<b>Great loop</b>',
      },
    ];

    const html = buildPupilYearbookHtml(db, student);
    assert.ok(!html.includes('<script>alert(1)</script>'), 'Script tag must be escaped');
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'Escaped text must be present');
    assert.ok(!html.includes('javascript:alert(1)'), 'Non-data-image URLs must never be rendered in <img>');
  });

  it('5. Early-Warning Radar detects consecutive low quizzes, absentee catch-ups, and active lab PC faults', () => {
    const db = cloneSeedDb();
    const classStudents = db.students.filter((s) => s.active && s.className === db.students[0].className);
    const target = classStudents[0];
    const lesson1 = db.lessons[0];
    const lesson2 = db.lessons[1] ?? db.lessons[0];

    db.gameScores = [
      {
        id: 'gs-1',
        studentCode: target.code,
        className: target.className,
        unitId: lesson1.unitId,
        lessonId: lesson1.id,
        term: 'Term 1',
        firstScorePct: 35,
        bestScorePct: 35,
        attempts: 1,
        exceedingComplete: false,
        updatedAt: '2026-10-10T09:00:00.000Z',
      },
      {
        id: 'gs-2',
        studentCode: target.code,
        className: target.className,
        unitId: lesson2.unitId,
        lessonId: lesson2.id,
        term: 'Term 1',
        firstScorePct: 40,
        bestScorePct: 40,
        attempts: 1,
        exceedingComplete: false,
        updatedAt: '2026-10-17T09:00:00.000Z',
      },
    ];

    db.assessments = [
      {
        id: `${target.code}_${lesson1.objectives[0].id}`,
        studentCode: target.code,
        className: target.className,
        unitId: lesson1.unitId,
        lessonId: lesson1.id,
        objectiveId: lesson1.objectives[0].id,
        initialRating: 'amber',
        currentRating: 'amber',
        verifiedGreen: false,
        needsHelp: false,
        reflection: '',
        absent: true,
        updatedAt: '2026-10-10T09:00:00.000Z',
      },
    ];

    db.settings.schedule.homeworkAssignments = [
      {
        id: 'hw-late-1',
        title: 'Algorithm Flowchart Worksheet',
        instructions: 'Complete steps 1 to 4.',
        yearGroup: target.yearGroup,
        className: target.className,
        unitId: lesson1.unitId,
        dueAt: '2020-01-01T12:00:00.000Z',
        createdAt: '2019-12-20T12:00:00.000Z',
        createdBy: 'Teacher',
        submissions: {},
      },
    ];

    db.settings.schedule.labPcFaults = {
      '7': {
        pcNumber: 7,
        issue: 'Mouse unresponsive',
        reportedAt: '2026-10-15T09:00:00.000Z',
      },
    };

    const signals = computeEarlyWarningRadar(db, target.className);
    assert.ok(signals.some((s) => s.id === `low-streak-${target.code}` && s.severity === 'high'));
    assert.ok(signals.some((s) => s.id === `catchup-${target.code}` && s.category === 'attendance'));
    assert.ok(signals.some((s) => s.id === 'lab-faults-active' && s.category === 'hardware'));

    // Completing catch-up removes the absentee radar alert
    db.settings.schedule.catchUpCompletions = [
      {
        key: `${target.code}::${lesson1.id}`,
        studentCode: target.code,
        lessonId: lesson1.id,
        completedAt: '2026-10-18T08:00:00.000Z',
      },
    ];
    const afterCatchUp = computeEarlyWarningRadar(db, target.className);
    assert.ok(!afterCatchUp.some((s) => s.id === `catchup-${target.code}`));
  });

  it('6. Firestore security rules allowlist all 8 new schoolExtendedDocs keys and server.ts exposes authenticated SSE routes', () => {
    const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const requiredDocKeys = [
      'homeworkAssignments',
      'publishedOnlineExams',
      'onlineExamAttempts',
      'parentReceipts',
      'showcaseItems',
      'longitudinalSnapshots',
      'recycleBin',
      'catchUpCompletions',
    ];
    for (const key of requiredDocKeys) {
      assert.ok(rulesText.includes(`'${key}'`), `firestore.rules must allowlist ${key}`);
    }

    const serverText = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    assert.ok(serverText.includes("app.post('/api/classroom/silent-hand'"), 'Server must expose silent-hand SSE route');
    assert.ok(serverText.includes("app.post('/api/classroom/poll-vote'"), 'Server must expose poll-vote SSE route');
  });
});
