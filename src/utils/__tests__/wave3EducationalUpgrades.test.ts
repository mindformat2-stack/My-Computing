import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import type { AfLDatabase, BugJournalEntry } from '../../types/afl';
import {
  getGlobalSpeechRate,
  isVerifiedGreen,
  setGlobalSpeechRate,
} from '../aflHelpers';
import {
  computeRosterSyncLeavers,
  parseStudentTransferCsv,
} from '../classroomGovernance';
import { computeCollaborativeClassGoal } from '../collaborativeClassGoalsEngine';
import {
  PEER_CRITIQUE_DEBUG_TIP_STEMS,
  validatePeerCritiqueStems,
} from '../finalEightFeaturesEngine';
import {
  auditLowerKs2LessonReadability,
  computeReadabilityMetrics,
} from '../readabilityAuditEngine';
import {
  evaluateQuizMasteryGate,
  getMaxAllowedStepIndex,
} from '../sequencedLearningEngine';
import {
  buildKs2SpiralProgressionMap,
  KS2_MODERATION_BENCHMARKS,
} from '../spiralProgressionEngine';
import {
  buildBilingualGlossaryMicroCards,
  buildInterleavedSpiralWarmUp,
} from '../spiralWarmUpEngine';

const SEED_DB = createSeedDatabase();
const ROOT = path.resolve(process.cwd());

function readText(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Wave 3 Educational Enhancements — Spiral Progression, Interleaved Warm-Up, Accessibility, Class Goals, SIMS Sync & Readability', () => {
  it('1. KS2 Cross-Year Spiral Progression Map covers all 4 strands × 4 years (24 units) + Moderation Benchmarks wired in SltReportsTab', () => {
    const rows = buildKs2SpiralProgressionMap(SEED_DB);
    assert.equal(rows.length, 4);

    let mappedUnits = 0;
    for (const row of rows) {
      for (const yg of ['Year 3', 'Year 4', 'Year 5', 'Year 6'] as const) {
        assert.ok(row.cells[yg].units.length >= 1, `${row.strand} missing units in ${yg}`);
        mappedUnits += row.cells[yg].units.length;
      }
    }
    assert.equal(mappedUnits, 24);
    assert.equal(KS2_MODERATION_BENCHMARKS.length, 4);

    const sltSrc = readText('src/components/teacher/SltReportsTab.tsx');
    assert.ok(sltSrc.includes('KS2 Cross-Year Spiral Progression Map'));
    assert.ok(sltSrc.includes('KS2 Teacher Moderation Exemplar Benchmarks'));
  });

  it('2. Interleaved 3-Question Weekly Spiral Warm-Up pulls Bug Journal + Prior Unit + Today Hook & Step 2 renders Bilingual Audio Micro-Cards', () => {
    const y4Unit = SEED_DB.units.find((u) => u.yearGroup === 'Year 4')!;
    const y4Lesson = SEED_DB.lessons.find((l) => l.unitId === y4Unit.id)!;
    const mockBug: BugJournalEntry = {
      id: 'bug-1',
      studentCode: 'Y4A01',
      unitId: y4Unit.id,
      lessonId: y4Lesson.id,
      lessonTitle: y4Lesson.title,
      questionPrompt: 'Which command repeats steps cleanly without copy-pasting blocks?',
      options: ['A REPEAT loop', 'Deleting the sprite', 'Renaming the file', 'Turning off audio'],
      correctIndex: 0,
      explanation: 'A REPEAT loop runs the same steps cleanly without duplicate code.',
      missedAt: '2026-10-05T08:00:00Z',
    };

    const withBug = buildInterleavedSpiralWarmUp({
      units: SEED_DB.units,
      lessons: SEED_DB.lessons,
      bugJournalEntries: [mockBug],
      studentCode: 'Y4A01',
      unit: y4Unit,
      lesson: y4Lesson,
    });
    assert.equal(withBug.length, 3);
    assert.equal(withBug[0].source, 'bug-journal');
    assert.equal(withBug[1].source, 'previous-unit');
    assert.equal(withBug[2].source, 'current-hook');

    const withoutBug = buildInterleavedSpiralWarmUp({
      units: SEED_DB.units,
      lessons: SEED_DB.lessons,
      bugJournalEntries: [],
      studentCode: 'Y4A02',
      unit: y4Unit,
      lesson: y4Lesson,
    });
    assert.equal(withoutBug.length, 3);

    const microCards = buildBilingualGlossaryMicroCards(y4Unit, 4);
    assert.ok(microCards.length >= 2);
    assert.ok(microCards.every((c) => c.term.length > 0 && c.arabic.length > 0));

    const journeySrc = readText('src/components/pupil/SequencedLessonJourney.tsx');
    assert.ok(journeySrc.includes('Weekly Spiral Warm-Up'));
    assert.ok(journeySrc.includes('Audio-First Key Words'));
  });

  it('3. Pupil TTS Reading Speed preference updates global speech rate cleanly and is exposed in PupilPortal Accessibility panel', () => {
    setGlobalSpeechRate(0.8);
    assert.equal(getGlobalSpeechRate(), 0.8);
    setGlobalSpeechRate(1.15);
    assert.equal(getGlobalSpeechRate(), 1.15);
    setGlobalSpeechRate(99); // out of safe bounds ignored
    assert.equal(getGlobalSpeechRate(), 1.15);
    setGlobalSpeechRate(0.96); // restore default

    const pupilSrc = readText('src/components/pupil/PupilPortal.tsx');
    assert.ok(pupilSrc.includes('Voice Reading Speed (TTS)'));
    assert.ok(pupilSrc.includes('0.8× Slow'));
    assert.ok(pupilSrc.includes('1.15× Fast'));
  });

  it('4. Collaborative Class Computing Goals aggregate collective wins with zero individual leaderboards', () => {
    const sampleDb = {
      students: [
        { code: 'Y5A01', displayName: 'Omar', className: '5A', yearGroup: 'Year 5', active: true },
        { code: 'Y5A02', displayName: 'Lina', className: '5A', yearGroup: 'Year 5', active: true },
        { code: 'Y5B01', displayName: 'Zaid', className: '5B', yearGroup: 'Year 5', active: true },
      ],
      gameScores: [
        { studentCode: 'Y5A01', bestScorePct: 90 },
        { studentCode: 'Y5A02', bestScorePct: 80 },
        { studentCode: 'Y5B01', bestScorePct: 100 },
      ],
      settings: {
        schedule: {
          bugJournalEntries: [
            { id: 'b1', studentCode: 'Y5A01', fixedAt: '2026-10-05T08:00:00Z' },
            { id: 'b2', studentCode: 'Y5A02' }, // unfixed -> excluded
          ],
          pupilSubmissions: [{ id: 'w1', studentCode: 'Y5A02' }],
        },
      },
    } as unknown as AfLDatabase;

    const goal = computeCollaborativeClassGoal(sampleDb, '5A');
    assert.equal(goal.bugsDebugged, 1);
    assert.equal(goal.masteryChecksCompleted, 2);
    assert.equal(goal.projectsShared, 1);
    assert.equal(goal.collectiveTotal, 4);
    assert.equal(goal.nextMilestone, 25);
    assert.equal(goal.progressPct, 16);

    const pupilSrc = readText('src/components/pupil/PupilPortal.tsx');
    assert.ok(pupilSrc.includes('Collective Computing Goal'));
    assert.ok(pupilSrc.includes('No Individual Leaderboard'));
  });

  it('5. Two Stars & a Debug Tip provides technical Computing critique stems and is wired in PupilStarShowcaseWall', () => {
    assert.ok(PEER_CRITIQUE_DEBUG_TIP_STEMS.some((s) => s.id === 'wish-debug-edge-case'));
    assert.ok(PEER_CRITIQUE_DEBUG_TIP_STEMS.some((s) => s.id === 'wish-debug-naming'));
    assert.ok(PEER_CRITIQUE_DEBUG_TIP_STEMS.some((s) => s.id === 'wish-debug-condition'));

    const valid = validatePeerCritiqueStems(
      'star-clear-sequence',
      'star-smart-loop',
      'wish-debug-edge-case'
    );
    assert.equal(valid.valid, true);

    const wallSrc = readText('src/components/pupil/PupilStarShowcaseWall.tsx');
    assert.ok(wallSrc.includes('Two Stars &amp; a Debug Tip'));
  });

  it('6. MIS/SIMS CSV Roster Sync auto-maps SIMS columns and previews potential mid-term leavers safely', () => {
    const existing = [
      { code: 'Y4A01', firstName: 'Amina', lastName: 'Ali', displayName: 'Amina Ali', className: '4A', yearGroup: 'Year 4', active: true },
      { code: 'Y4A02', firstName: 'Tariq', lastName: 'Noor', displayName: 'Tariq Noor', className: '4A', yearGroup: 'Year 4', active: true },
      { code: 'Y5B01', firstName: 'Maya', lastName: 'Sami', displayName: 'Maya Sami', className: '5B', yearGroup: 'Year 5', active: true },
    ] as AfLDatabase['students'];

    const simsCsv = [
      'Admission Number,Forename,Surname,Reg Group,NC Year,House',
      'Y4A01,Amina,Ali,4A,4,Bell',
      ',Kareem,Zaki,4A,4,Edison',
    ].join('\n');

    const parsed = parseStudentTransferCsv(simsCsv, existing);
    assert.deepEqual(parsed.errors, []);
    assert.equal(parsed.rows.length, 2);
    assert.equal(parsed.rows[0].action, 'update');
    assert.equal(parsed.rows[1].action, 'add');
    assert.equal(parsed.rows[1].yearGroup, 'Year 4');

    const leavers = computeRosterSyncLeavers(parsed.rows, existing);
    assert.equal(leavers.length, 1);
    assert.equal(leavers[0].code, 'Y4A02'); // Missing from 4A; Y5B01 untouched because 5B wasn't in the CSV
  });

  it('7. Lower KS2 Readability Audit checks all 72 Year 3–4 lessons and keeps prompts age-accessible', () => {
    const sample = computeReadabilityMetrics('Click the green flag to run your loop.');
    assert.equal(sample.wordCount, 8);
    assert.ok(sample.fleschReadingEase >= 75);

    const report = auditLowerKs2LessonReadability(SEED_DB.lessons);
    assert.equal(report.lessonCount, 72);
    assert.ok(report.promptCount >= 200);
    assert.ok(
      report.meanWordsPerSentence <= 19,
      `Lower KS2 mean sentence length ${report.meanWordsPerSentence} exceeds 19 words`
    );
  });

  it('8. End-to-End Classroom Flow: pupil progresses Steps 1–5, mandatory quiz gates Step 6, and teacher verifies Green RAG', () => {
    // Before quiz completion, Step 6 stays locked even if Steps 1-5 were visited
    const beforeQuizCap = getMaxAllowedStepIndex({
      guidedStepPacing: undefined,
      isHomeMode: false,
      completedSteps: [1, 2, 3, 4],
      requireStepOrder: true,
      quizCompleted: false,
      quizBestPct: undefined,
      teacherCheckInFlagged: false,
    });
    assert.equal(beforeQuizCap, 5);

    // Passing quiz unlocks Step 6
    const gate = evaluateQuizMasteryGate({
      quizBestPct: 85,
      quizAttempts: 1,
      teacherCheckInFlagged: false,
      legacyCheckInDone: false,
    });
    assert.equal(gate.canUnlockStep6, true);

    const afterQuizCap = getMaxAllowedStepIndex({
      guidedStepPacing: undefined,
      isHomeMode: false,
      completedSteps: [1, 2, 3, 4, 5],
      requireStepOrder: true,
      quizCompleted: gate.canUnlockStep6,
      quizBestPct: 85,
      teacherCheckInFlagged: false,
    });
    assert.equal(afterQuizCap, 6);

    // Teacher RAG verification agrees with >= 80% score
    assert.equal(isVerifiedGreen('green', 85), true);
    assert.equal(isVerifiedGreen('green', 50), false);
    assert.equal(isVerifiedGreen('amber', 90), false);
  });
});
