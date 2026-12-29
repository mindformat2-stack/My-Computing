import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import { KS2_TOOL_GUIDES, getToolSafetyMeta } from '../../data/ks2ToolsLibrary';
import {
  MASTERY_QUIZ_PASS_PCT,
  MASTERY_MAX_RETRY_BEFORE_SEN_FALLBACK,
  evaluateQuizMasteryGate,
  getMaxAllowedStepIndex,
} from '../sequencedLearningEngine';
import { buildSpacedRetrievalStarter } from '../phase4ClassroomEngine';
import { computeUnitValueAddedDeltas } from '../valueAddedProgressEngine';
import type { BugQuestion, QuizQuestion } from '../../types/afl';

function walkTsxFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsxFiles(full, acc);
    } else if (entry.isFile() && full.endsWith('.tsx')) {
      acc.push(full);
    }
  }
  return acc;
}

test('Curriculum & Assessment Auditor: all 144 lessons have >= 3 check-in items', () => {
  const db = createSeedDatabase();
  assert.equal(db.lessons.length, 144);
  const thinLessons = db.lessons.filter((l) => !Array.isArray(l.gameData) || l.gameData.length < 3);
  assert.deepEqual(
    thinLessons.map((l) => `${l.id}:${l.gameData?.length ?? 0}`),
    [],
    'Every KS2 lesson must contain at least 3 check-in items'
  );
});

test('Curriculum & Assessment Auditor: raw correct answer positions are balanced across slots 0..3', () => {
  const db = createSeedDatabase();
  const counts = [0, 0, 0, 0];
  let total = 0;

  for (const lesson of db.lessons) {
    if (lesson.gameType === 'quiz') {
      for (const q of lesson.gameData as QuizQuestion[]) {
        if (q.options.length >= 4 && q.correctIndex >= 0 && q.correctIndex < 4) {
          counts[q.correctIndex] += 1;
          total += 1;
        }
      }
    } else if (lesson.gameType === 'bug') {
      for (const b of lesson.gameData as BugQuestion[]) {
        if (b.reasonOptions.length >= 4 && b.correctReasonIndex >= 0 && b.correctReasonIndex < 4) {
          counts[b.correctReasonIndex] += 1;
          total += 1;
        }
      }
    }
    if (
      lesson.exceedingChallenge &&
      lesson.exceedingChallenge.options.length >= 4 &&
      lesson.exceedingChallenge.correctIndex >= 0 &&
      lesson.exceedingChallenge.correctIndex < 4
    ) {
      counts[lesson.exceedingChallenge.correctIndex] += 1;
      total += 1;
    }
  }

  assert.ok(total > 300, `Expected >300 4-option items, got ${total}`);
  const slot0Share = counts[0] / total;
  assert.ok(
    slot0Share < 0.35,
    `Expected raw slot-0 bias to be eliminated (<35%), got ${(slot0Share * 100).toFixed(1)}% (${counts.join(', ')})`
  );
  for (let i = 0; i < 4; i += 1) {
    assert.ok(counts[i] > 0, `Expected slot ${i} to be populated across curriculum items`);
  }
});

test('Curriculum & Assessment Auditor: Upper KS2 (Years 5-6) lessons include Analyse/Debug/Evaluate verbs', () => {
  const db = createSeedDatabase();
  const upperUnitIds = new Set(
    db.units
      .filter((u) => u.yearGroup === 'Year 5' || u.yearGroup === 'Year 6')
      .map((u) => u.id)
  );
  const upperLessons = db.lessons.filter((l) => upperUnitIds.has(l.unitId));
  assert.equal(upperLessons.length, 72);

  const higherOrderRe = /\b(analy[sz]e|debug|evaluat|compar|justif|critiqu|optimis|refin|verif|diagnos|test)\w*/i;
  const matched = upperLessons.filter((l) =>
    l.objectives.some((o) => higherOrderRe.test(o.text))
  );
  assert.equal(
    matched.length,
    upperLessons.length,
    'Every Year 5 and Year 6 lesson must include at least one Analyse/Debug/Evaluate objective'
  );
});

test('Instructional Designer: Mastery Quiz Gate blocks Step 6 below 60%, unlocks >= 60%, and supports 2-attempt SEN check-in fallback', () => {
  assert.equal(MASTERY_QUIZ_PASS_PCT, 60);
  assert.equal(MASTERY_MAX_RETRY_BEFORE_SEN_FALLBACK, 2);

  const failAttempt1 = evaluateQuizMasteryGate({
    quizBestPct: 33,
    quizAttempts: 1,
    teacherCheckInFlagged: false,
  });
  assert.equal(failAttempt1.passedMastery, false);
  assert.equal(failAttempt1.canUnlockStep6, false);
  assert.equal(failAttempt1.needsPowerUpReview, true);
  assert.equal(failAttempt1.senFallbackEligible, false);

  const stepBlocked = getMaxAllowedStepIndex({
    isHomeMode: false,
    completedSteps: [1, 2, 3, 4, 5],
    requireStepOrder: true,
    quizCompleted: true,
    quizBestPct: 33,
    teacherCheckInFlagged: false,
  });
  assert.equal(stepBlocked, 5, 'Score < 60% must keep pupil on Step 5 for remediation before Step 6');

  const failAttempt2 = evaluateQuizMasteryGate({
    quizBestPct: 33,
    quizAttempts: 2,
    teacherCheckInFlagged: false,
  });
  assert.equal(failAttempt2.senFallbackEligible, true);

  const senUnlocked = getMaxAllowedStepIndex({
    isHomeMode: false,
    completedSteps: [1, 2, 3, 4, 5],
    requireStepOrder: true,
    quizCompleted: true,
    quizBestPct: 33,
    teacherCheckInFlagged: true,
  });
  assert.equal(senUnlocked, 6, 'Teacher Check-In SEN fallback must unlock Step 6');

  const passedMastery = getMaxAllowedStepIndex({
    isHomeMode: false,
    completedSteps: [1, 2, 3, 4, 5],
    requireStepOrder: true,
    quizCompleted: true,
    quizBestPct: 67,
  });
  assert.equal(passedMastery, 6, 'Score >= 60% must unlock Step 6');
});

test('Instructional Designer: Spaced Retrieval prioritizes unresolved pupil Bug Journal entries', () => {
  const db = createSeedDatabase();
  const student = db.students.find((s) => s.yearGroup === 'Year 4') ?? db.students[0];
  const targetUnit = db.units.find((u) => u.yearGroup === student.yearGroup && !u.isArchived)!;
  const targetLesson = db.lessons.find((l) => l.unitId === targetUnit.id)!;

  db.settings.schedule.bugJournalEntries = [
    {
      id: 'bug-test-1',
      studentCode: student.code,
      unitId: targetUnit.id,
      lessonId: targetLesson.id,
      lessonTitle: targetLesson.title,
      questionPrompt: 'Why did FD100 cause an error in Logo?',
      options: [
        'Logo needs a space between the command and the number: FD 100',
        'Logo only accepts numbers smaller than 10',
        'You must unplug the monitor before running Logo',
      ],
      correctIndex: 0,
      explanation: 'Always put a space between FD and the number of steps.',
      missedAt: new Date().toISOString(),
    },
  ];

  const retrieval = buildSpacedRetrievalStarter(db, student);
  assert.ok(retrieval.length >= 1, 'Expected at least 1 spaced retrieval item');
  assert.ok(
    retrieval[0].sourceLabel.startsWith('Bug Journal Recall'),
    `Expected Bug Journal Recall first, got ${retrieval[0].sourceLabel}`
  );
  assert.equal(retrieval[0].id, 'starter_bug_bug-test-1');
});

test('EdTech Specialist: 100% of external KS2 tools declare explicit accountPolicy, adStatus, and safetySummary', () => {
  assert.equal(KS2_TOOL_GUIDES.length, 18);
  for (const tool of KS2_TOOL_GUIDES) {
    const meta = getToolSafetyMeta(tool.id);
    assert.ok(meta, `Missing safety metadata for ${tool.id}`);
    assert.ok(
      ['no-login', 'school-managed', 'age-13-teacher-led'].includes(meta.accountPolicy),
      `Invalid accountPolicy for ${tool.id}`
    );
    assert.ok(
      ['ad-free', 'ad-supported-supervise'].includes(meta.adStatus),
      `Invalid adStatus for ${tool.id}`
    );
    assert.ok(meta.safetySummary.length >= 15, `Safety summary too short for ${tool.id}`);
  }
  assert.equal(getToolSafetyMeta('photopea-paintnet').adStatus, 'ad-supported-supervise');
  assert.equal(getToolSafetyMeta('tinkercad-3d').accountPolicy, 'age-13-teacher-led');
});

test('Curriculum & Assessment Auditor: Value-Added Progress Delta computes Pre -> Post gains accurately', () => {
  const db = createSeedDatabase();
  const student = db.students.find((s) => s.yearGroup === 'Year 5') ?? db.students[0];
  const unit = db.units.find((u) => u.yearGroup === student.yearGroup && !u.isArchived)!;
  const finalLesson = db.lessons
    .filter((l) => l.unitId === unit.id)
    .sort((a, b) => b.lessonNumber - a.lessonNumber)[0];

  db.settings.schedule.unitBaselines = {
    [`${student.code}::${unit.id}`]: {
      id: `base-${student.code}-${unit.id}`,
      studentCode: student.code,
      unitId: unit.id,
      preScorePct: 40,
      preCorrect: 2,
      preTotal: 5,
      completedAt: new Date().toISOString(),
    },
  };
  db.gameScores = [
    {
      id: 'gs-va-1',
      studentCode: student.code,
      className: student.className,
      term: unit.term,
      unitId: unit.id,
      lessonId: finalLesson.id,
      firstScorePct: 80,
      bestScorePct: 85,
      attempts: 1,
      exceedingComplete: false,
      updatedAt: new Date().toISOString(),
    },
  ];

  const report = computeUnitValueAddedDeltas(db, { yearGroup: student.yearGroup, term: 'All Terms' });
  assert.equal(report.matchedPairs, 1);
  assert.equal(report.avgPrePct, 40);
  assert.equal(report.avgPostPct, 85);
  assert.equal(report.avgDeltaPct, 45);
  assert.equal(report.improvedPct, 100);
  assert.equal(report.units[0].gainBand, 'strong-gain');
});

test('e-Learning QA & LXD: Zero sub-12px micro-typography in UI components (excluding circular print crest seal) + iframe fallback + 4 teacher pillars + Lower KS2 focus view', () => {
  const componentsRoot = path.resolve(process.cwd(), 'src/components');
  const tsxFiles = walkTsxFiles(componentsRoot);
  const sub12UiHits: string[] = [];

  for (const filePath of tsxFiles) {
    if (filePath.endsWith('PrintableCertificateCard.tsx')) continue;
    const src = fs.readFileSync(filePath, 'utf8');
    const matches = src.match(/text-\[(?:8|9|10|11)(?:\.\d+)?px\]/g);
    if (matches && matches.length > 0) {
      sub12UiHits.push(`${path.relative(process.cwd(), filePath)}: ${matches.join(', ')}`);
    }
  }
  assert.deepEqual(
    sub12UiHits,
    [],
    `Found sub-12px UI micro-typography outside PrintableCertificateCard: ${sub12UiHits.join('; ')}`
  );

  // Verify iframe timeout + fallback open-in-new-tab recovery in LessonPresentationDeck
  const deckSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/LessonPresentationDeck.tsx'),
    'utf8'
  );
  assert.ok(deckSrc.includes('embedTimedOut'), 'LessonPresentationDeck must track iframe timeout');
  assert.ok(deckSrc.includes('onLoad='), 'LessonPresentationDeck iframe must attach onLoad');
  assert.ok(
    deckSrc.includes('Open Presentation in New Tab'),
    'LessonPresentationDeck must render fallback Open Presentation in New Tab link'
  );

  // Verify 4 grouped teacher workflow pillars
  const teacherSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/teacher/TeacherCommandCentre.tsx'),
    'utf8'
  );
  assert.ok(teacherSrc.includes("id: 'ws-teach-today'"));
  assert.ok(teacherSrc.includes("id: 'ws-curriculum-planning'"));
  assert.ok(teacherSrc.includes("id: 'ws-assessment-evidence'"));
  assert.ok(teacherSrc.includes("id: 'ws-leadership-admin'"));

  // Verify Lower KS2 Focus Layout in PupilPortal
  const pupilSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/PupilPortal.tsx'),
    'utf8'
  );
  assert.ok(pupilSrc.includes('lowerKs2FocusMode'));
  assert.ok(pupilSrc.includes('Simple Focus View'));
  assert.ok(pupilSrc.includes('More Tools'));
});
