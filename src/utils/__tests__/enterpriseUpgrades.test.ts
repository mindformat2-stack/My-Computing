import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { NIS_KS2_STUDENTS } from '../../data/nisStudents';
import { createSeedDatabase } from '../../data/seedData';
import { dataService } from '../../services/dataService';
import {
  CATEGORY_SUBFOLDER,
  DEDICATED_GOOGLE_DRIVE_ROOT_FOLDER_ID,
  MAX_STUDENT_UPLOAD_BYTES,
  MAX_TEACHER_UPLOAD_BYTES,
  validateUploadFile,
} from '../../services/googleDriveService';
import type { ActionPlanItem, BugQuestion, PupilGamificationState, QuizQuestion } from '../../types/afl';
import { getVisibleSchoolStudents } from '../aflHelpers';
import {
  ALL_ARCADE_GAME_IDS,
  ARCADE_UNLOCK_THRESHOLDS,
  computeArcadePracticePoints,
  getOrderedArcadeGamesForTopic,
  getRelevantGamesForTopic,
} from '../gameTopicFilter';
import {
  buildLessonCompletionEncouragement,
  getMaxAllowedStepIndex,
  getStepReasoningBridge,
  SEQUENCED_LESSON_STEPS,
} from '../sequencedLearningEngine';
import {
  ANTI_CHEAT_LIMITS,
  clampSingleRewardDelta,
  computeGamificationIntegrityHash,
  evaluateRewardRateLimit,
  signGamificationState,
  verifyAndSanitiseGamificationState,
} from '../antiCheatGuard';
import {
  buildHouseStyleCertificateHtml,
  buildHouseStyleFooterHtml,
  buildHouseStyleHeaderHtml,
  IP_COPYRIGHT,
} from '../ipProtection';
import {
  buildPrimmPredictPrompt,
  buildTwoMinuteTeacherBrief,
  buildUnitPreBaselineQuestions,
  computeUnitLearningGainDelta,
  getUnitSinglePointRubric,
} from '../pedagogyUpgradesEngine';
import { getBilingualFamilyMission } from '../unitFamilyMissions';
import {
  buildPrintableActionPlanHtml,
  buildPrintableKpiReportHtml,
  computeLongitudinalKpiReport,
} from '../longitudinalAnalyticsEngine';
import { magicSoundFx } from '../magicSoundFx';
import { sanitiseStudentProfile } from '../profileHelpers';
import { evaluateDeviceLock } from '../pupilSessionGuard';
import { createDefaultBellSchedule, getEffectiveDeviceLockMinutes } from '../schoolTimetableEngine';

function makeGamificationState(
  overrides: Partial<PupilGamificationState> = {}
): PupilGamificationState {
  return {
    eggStage: 1,
    eggFragments: 0,
    coins: 50,
    gems: 2,
    streak: 1,
    totalCorrectAnswers: 5,
    hatchedBirds: [],
    equippedBirdId: null,
    gameHighScores: {
      treasureHunt: 100,
      skyDash: 0,
      bugBuster: 0,
      vaultHeist: 0,
      packetPost: 0,
      mazeRunner: 0,
      phishGuard: 0,
      binaryBlitz: 0,
    },
    recentRewards: [
      {
        id: 'rw_1',
        label: 'Lesson Completed',
        coins: 50,
        gems: 2,
        xp: 20,
        createdAt: '2026-12-23T10:00:00.000Z',
      },
    ],
    updatedAt: '2026-12-23T10:00:00.000Z',
    ...overrides,
  };
}

test('Anti-Cheat Guard signs, verifies, detects DevTools tampering, and rate-limits replay loops', () => {
  const signed = signGamificationState('S301', makeGamificationState());
  assert.ok(signed.integrityHash);
  const clean = verifyAndSanitiseGamificationState('S301', signed);
  assert.equal(clean.tampered, false);
  assert.equal(clean.state.coins, 50);
  assert.equal(clean.state.gems, 2);

  const hacked: PupilGamificationState = {
    ...signed,
    coins: 999_999,
    gems: 5000,
  };
  assert.notEqual(computeGamificationIntegrityHash('S301', hacked), signed.integrityHash);
  const result = verifyAndSanitiseGamificationState('S301', hacked);
  assert.equal(result.tampered, true);
  assert.ok(result.state.coins <= 50);
  assert.ok(result.state.gems <= 2);
  assert.equal(result.state.tamperResetCount, 1);

  const clamped = clampSingleRewardDelta(5000, 99, 9999);
  assert.equal(clamped.coins, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_COINS);
  assert.equal(clamped.gems, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_GEMS);
  assert.equal(clamped.xp, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_XP);

  const now = Date.now();
  const prev = makeGamificationState({
    dailyRewardDate: new Date(now).toISOString().slice(0, 10),
    dailyRewardCount: 1,
    lastRewardAtMs: now - 100,
  });
  const blocked = evaluateRewardRateLimit(prev, { isRepeatable: true, nowMs: now });
  assert.equal(blocked.allowed, false);

  const allowedLater = evaluateRewardRateLimit(prev, {
    isRepeatable: true,
    nowMs: now + 2000,
  });
  assert.equal(allowedLater.allowed, true);
});

test('Exclusive Intellectual Property & Unified House Style printouts credit Mohammed Omar solely', () => {
  assert.equal(IP_COPYRIGHT.ownerName, 'Mohammed Omar');
  assert.ok(IP_COPYRIGHT.shortNotice.includes('Mohammed Omar'));
  assert.ok(IP_COPYRIGHT.shortNotice.includes('All Rights Reserved'));

  const header = buildHouseStyleHeaderHtml({ title: 'Test Document', documentType: 'Official Form' });
  const footer = buildHouseStyleFooterHtml();
  assert.ok(header.includes('hs-doc-header'));
  assert.ok(header.includes('#2554D4'));
  assert.ok(footer.includes('hs-doc-footer'));
  assert.ok(footer.includes('Mohammed Omar'));
});

test('Dedicated Google Drive Archive maps root folder ID and all 8 official subfolders', () => {
  assert.equal(DEDICATED_GOOGLE_DRIVE_ROOT_FOLDER_ID, '1c8nEj25Mvg7fQNYR2Y-GAdgvV-_sdjqv');
  assert.ok(Object.keys(CATEGORY_SUBFOLDER).length >= 8);
  assert.ok(CATEGORY_SUBFOLDER['backup'].includes('07 - Full Website Backups'));
  assert.ok(CATEGORY_SUBFOLDER['certificate'].includes('05 - Student Achievement Gallery'));
  assert.ok(CATEGORY_SUBFOLDER['action-plan'].includes('04 - Subject Leader Action Plans'));
});

test('UK Ofsted / DfE / BSO Longitudinal KPIs & Subject Leader Action Plan generate research-backed House Style HTML', () => {
  const db = createSeedDatabase();
  const analytics = computeLongitudinalKpiReport({ db, scope: 'year', yearFilter: 'All KS2' });

  assert.equal(analytics.ncPillars.length, 3);
  assert.deepEqual(
    analytics.ncPillars.map((p) => p.pillar),
    ['Computer Science (CS)', 'Information Technology (IT)', 'Digital Literacy & E-Safety (DL)']
  );
  assert.equal(analytics.cohortEquity.length, 4);

  const kpiHtml = buildPrintableKpiReportHtml(analytics, 'Mr. Mohammed Omar');
  assert.ok(kpiHtml.includes('Ofsted'));
  assert.ok(kpiHtml.includes('Mohammed Omar'));
  assert.ok(kpiHtml.includes('Computer Science'));

  const samplePlan: ActionPlanItem = {
    id: 'ap_1',
    title: 'Strengthen KS2 Programming & Debugging Fluency',
    scope: 'term',
    yearGroup: 'All KS2',
    linkedKpiKey: 'programming_mastery',
    linkedKpiLabel: 'Programming Mastery (%)',
    baselineKpiValue: 68,
    targetKpiValue: 85,
    unitSuffix: '%',
    ownerName: 'Mr. Mohammed Omar',
    sdpPriority: 'SDP Priority 1 · Quality of Education',
    ofstedArea: 'Quality of Education (Implementation)',
    startingPointEvidence:
      'Term 1 work scrutiny showed Year 4 pupils needed scaffolded debugging checklists.',
    monitoringMethods: ['Lesson Observation', 'Work Scrutiny', 'Pupil Voice'],
    cpdAndBudget: '30-min KS2 staff CPD; QAR 0 (existing licences)',
    successCriteria: '85%+ pupils independently fix sequence & loop bugs in Scratch.',
    resourcesRequired: 'PRIMM trace cards & Scratch starters',
    startDate: '2026-01-10',
    targetDate: '2026-06-15',
    status: 'in-progress',
    milestones: [
      { id: 'ms_1', title: 'Model PRIMM trace tables weekly', dueDate: '2026-03-01', done: true },
      { id: 'ms_2', title: 'Run peer Code Doctor debugging clinic', dueDate: '2026-05-01', done: false },
    ],
    evidenceLog: [],
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-15T08:00:00.000Z',
  };
  const apHtml = buildPrintableActionPlanHtml([samplePlan], 'Mr. Mohammed Omar');
  assert.ok(apHtml.includes('Subject Leader Action Plan'));
  assert.ok(apHtml.includes('SDP Priority 1'));
  assert.ok(apHtml.includes('Mohammed Omar'));
});

test('SEND Accessibility preferences persist cleanly through sanitiseStudentProfile', () => {
  const clean = sanitiseStudentProfile({
    accessibility: {
      readingFriendly: true,
      highContrast: false,
      reducedMotion: true,
      arabicGlossary: true,
      calmFocusMode: true,
      readingOverlay: 'cream',
      readingRuler: true,
      extraTimeNoPressure: true,
    },
  });
  assert.equal(clean.accessibility?.readingOverlay, 'cream');
  assert.equal(clean.accessibility?.readingRuler, true);
  assert.equal(clean.accessibility?.extraTimeNoPressure, true);
  assert.equal(clean.accessibility?.calmFocusMode, true);
});

test('firestore.rules isValidAccessibility permits SEND readingOverlay, readingRuler, and extraTimeNoPressure', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const match = rulesText.match(/function isValidAccessibility\(acc\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(match, 'isValidAccessibility function must exist in firestore.rules');
  const body = match[0];
  assert.ok(body.includes("'readingOverlay'"), 'readingOverlay must be allowed');
  assert.ok(body.includes("'readingRuler'"), 'readingRuler must be allowed');
  assert.ok(body.includes("'extraTimeNoPressure'"), 'extraTimeNoPressure must be allowed');
  assert.ok(body.includes("['none', 'cream', 'soft-blue', 'soft-mint']"));
});

test('recordGamifiedCorrectAnswer enforces activityKey deduplication, reward clamping, and rapid-replay cooldown', () => {
  const code = `TEST_AC_${Date.now()}`;

  const first = dataService.recordGamifiedCorrectAnswer(code, {
    activityKey: 'minigame_mastery_y3-u1-l1',
    bonusCoins: 5000,
    bonusGems: 99,
    crackEgg: true,
  });
  assert.equal(first.coinsAwarded, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_COINS);
  assert.equal(first.gemsAwarded, ANTI_CHEAT_LIMITS.MAX_SINGLE_REWARD_GEMS);
  assert.ok(first.nextState.claimedActivityKeys?.includes('minigame_mastery_y3-u1-l1'));

  // Replaying same activityKey must grant zero rewards
  const dup = dataService.recordGamifiedCorrectAnswer(code, {
    activityKey: 'minigame_mastery_y3-u1-l1',
    bonusCoins: 25,
    bonusGems: 2,
    crackEgg: true,
  });
  assert.equal(dup.coinsAwarded, 0);
  assert.equal(dup.gemsAwarded, 0);
  assert.equal(dup.eggCracked, false);

  // Rapid repeatable call immediately after must be blocked by cooldown
  const spam = dataService.recordGamifiedCorrectAnswer(code, {
    bonusCoins: 20,
    bonusGems: 1,
  });
  assert.equal(spam.coinsAwarded, 0);
  assert.equal(spam.gemsAwarded, 0);
});

test('getRelevantGamesForTopic returns only the 4 Computing games and at least 2 per KS2 unit', () => {
  const allowed = new Set(['bugbuster', 'maze-runner', 'phish-guard', 'binary-blitz']);
  const db = createSeedDatabase();
  const activeUnits = db.units.filter((u) => !u.isArchived);
  assert.ok(activeUnits.length >= 24, `Expected at least 24 active units, got ${activeUnits.length}`);

  for (const unit of activeUnits) {
    const games = getRelevantGamesForTopic(unit);
    assert.ok(games.length >= 2, `Unit "${unit.title}" must have at least 2 games`);
    for (const id of games) {
      assert.ok(allowed.has(id), `Unexpected game "${id}" for unit "${unit.title}"`);
    }
  }
});

test('validateUploadFile accepts safe school files and blocks dangerous or oversized files', () => {
  for (const name of ['project.sb3', 'code.hex', 'worksheet.pdf', 'screenshot.png']) {
    assert.equal(validateUploadFile({ name, size: 1024 }, 'student').valid, true, name);
    assert.equal(validateUploadFile({ name, size: 1024 }, 'teacher').valid, true, name);
  }
  for (const bad of ['virus.exe', 'page.html', 'script.js', 'vector.svg']) {
    assert.equal(validateUploadFile({ name: bad, size: 1024 }, 'student').valid, false, bad);
    assert.equal(validateUploadFile({ name: bad, size: 1024 }, 'teacher').valid, false, bad);
  }
  assert.equal(validateUploadFile({ name: 'empty.pdf', size: 0 }, 'student').valid, false);
  assert.equal(
    validateUploadFile({ name: 'huge.pdf', size: MAX_STUDENT_UPLOAD_BYTES + 1 }, 'student').valid,
    false
  );
  assert.equal(
    validateUploadFile({ name: 'huge.pdf', size: MAX_TEACHER_UPLOAD_BYTES + 1 }, 'teacher').valid,
    false
  );
});

test('firestore.rules isValidPupilSubmission permits the 5 optional Google Drive file fields', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const match = rulesText.match(/function isValidPupilSubmission\(d\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(match, 'isValidPupilSubmission function must exist in firestore.rules');
  const body = match[0];
  const sizeMatch = body.match(/d\.size\(\)\s*<=\s*(\d+)/);
  assert.ok(
    sizeMatch && Number(sizeMatch[1]) >= 23,
    'isValidPupilSubmission max size must allow at least 23 keys'
  );
  for (const key of ['fileName', 'fileMimeType', 'fileSizeBytes', 'fileDriveUrl', 'fileDriveId']) {
    assert.ok(body.includes(`'${key}'`), `isValidPupilSubmission must permit ${key}`);
  }
});

test('sequencedLearningEngine enforces 6 ordered steps, pacing caps in school mode, and personalised thank-you', () => {
  assert.equal(SEQUENCED_LESSON_STEPS.length, 6);
  assert.deepEqual(
    SEQUENCED_LESSON_STEPS.map((s) => s.index),
    [1, 2, 3, 4, 5, 6]
  );

  assert.equal(
    getMaxAllowedStepIndex({
      guidedStepPacing: 'step-2',
      isHomeMode: false,
      completedSteps: [1, 2, 3],
      requireStepOrder: false,
    }),
    2
  );
  assert.equal(
    getMaxAllowedStepIndex({
      guidedStepPacing: 'step-2',
      isHomeMode: true,
      completedSteps: [1, 2, 3, 4, 5],
      requireStepOrder: true,
    }),
    6
  );
  assert.equal(
    getMaxAllowedStepIndex({
      guidedStepPacing: 'self-paced',
      isHomeMode: false,
      completedSteps: [1],
      requireStepOrder: true,
    }),
    2
  );

  const msg = buildLessonCompletionEncouragement({
    firstName: 'Nadia',
    lessonTitle: 'Loops in Scratch',
    teacherName: 'Mr. Mohammed Omar',
    quizBestPct: 92,
    isHomeMode: false,
  });
  assert.ok(msg.headline.includes('Nadia'));
  assert.ok(msg.encouragement.includes('92%'));
  assert.ok(msg.thankYou.includes('Mr. Mohammed Omar'));
  assert.ok(msg.thankYou.toLowerCase().includes('thank you'));
});

test('Zero-PII client privacy: roster.private.json is gitignored and NIS_KS2_STUDENTS stays empty', () => {
  const gitignore = fs.readFileSync(path.resolve(process.cwd(), '.gitignore'), 'utf8');
  assert.ok(gitignore.split(/\r?\n/).includes('roster.private.json'));
  assert.equal(NIS_KS2_STUDENTS.length, 0);
});

test('server.ts protects /api/staff/roster with staff cookie and exposes single-pupil /api/pupil/verify-code', () => {
  const serverText = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(serverText.includes("app.get('/api/staff/roster'"));
  assert.ok(serverText.includes("app.post('/api/staff/roster'"));
  assert.ok(serverText.includes("app.post('/api/pupil/verify-code'"));
  const getMatch = serverText.match(/app\.get\('\/api\/staff\/roster'[\s\S]{0,400}/);
  assert.ok(getMatch && getMatch[0].includes('verifyStaffSessionCookie'), 'GET /api/staff/roster must verify staff session cookie');
  assert.ok(getMatch && getMatch[0].includes('401'), 'GET /api/staff/roster must return 401 when unauthenticated');
});

test('getVisibleSchoolStudents hides demo students when real students exist and falls back cleanly', () => {
  const demoStudents = createSeedDatabase().students.slice(0, 4);
  assert.equal(demoStudents.length, 4);

  // When only demo accounts exist, return them so fresh sandboxes stay usable
  const onlyDemo = getVisibleSchoolStudents(demoStudents);
  assert.equal(onlyDemo.length, 4);

  // When real school students exist, hide synthetic S301-S601 demo accounts by default
  const realStudent = {
    ...demoStudents[0],
    code: 'W99999',
    displayName: 'Test Pupil',
    className: '4A',
    yearGroup: 'Year 4' as const,
    active: true,
  };
  const mixed = [...demoStudents, realStudent];
  const visible = getVisibleSchoolStudents(mixed);
  assert.deepEqual(
    visible.map((s) => s.code),
    ['W99999']
  );

  // Explicitly requesting includeDemo includes both demo and real students
  const withDemo = getVisibleSchoolStudents(mixed, { includeDemo: true });
  assert.equal(withDemo.length, 5);
});

test('server.ts persists roster in Firestore serverPrivate/nisRoster with Cache-Control: no-store', () => {
  const serverText = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(
    serverText.includes('serverPrivate/nisRoster'),
    'server.ts must reference Firestore serverPrivate/nisRoster document'
  );
  assert.ok(
    /Cache-Control['"]?\s*,\s*['"]no-store/i.test(serverText),
    'server.ts must set Cache-Control: no-store on roster endpoints'
  );
});

test('Active UI components contain no legacy Aviary Birds, Bird Trading, or +15 Coins copy', () => {
  const filesToCheck = [
    'src/components/teacher/TeacherPupilProfileModal.tsx',
    'src/components/teacher/PupilActivityLogsPanel.tsx',
    'src/components/pupil/PupilAdaptiveFeedbackPanel.tsx',
  ];
  for (const rel of filesToCheck) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!content.includes('Aviary Birds'), `${rel} must not contain "Aviary Birds"`);
    assert.ok(!content.includes('Pause Bird Trading'), `${rel} must not contain "Pause Bird Trading"`);
    assert.ok(!content.includes('+15 Coins'), `${rel} must not contain "+15 Coins"`);
  }
});

test('Streamlined pupil components contain no Aviary trading, Growth Mindset Coins, +15 Coins, or classroom trading copy', () => {
  const filesToCheck = [
    'src/components/pupil/PupilPortal.tsx',
    'src/components/pupil/PupilLabStarterAndBugJournal.tsx',
    'src/components/pupil/HomeModePanel.tsx',
  ];
  for (const rel of filesToCheck) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!content.includes('Aviary trading'), `${rel} must not contain "Aviary trading"`);
    assert.ok(!content.includes('Growth Mindset Coins'), `${rel} must not contain "Growth Mindset Coins"`);
    assert.ok(!content.includes('+15 Coins'), `${rel} must not contain "+15 Coins"`);
    assert.ok(!content.includes('classroom trading'), `${rel} must not contain "classroom trading"`);
  }
});

test('Sequenced lesson flow removes duplicate Big Idea, fixes Step 4/5 labels, and consolidates Rewards tabs', () => {
  const packView = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/HomeLearningPackView.tsx'),
    'utf8'
  );
  assert.ok(packView.includes('openHelpDrawer'), 'HomeLearningPackView must use collapsible help drawers in Step 3');
  assert.ok(packView.includes('{!sequencedMode && ('), 'HomeLearningPackView must suppress legacy duplicate/nav blocks in sequencedMode');

  const portal = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/PupilPortal.tsx'),
    'utf8'
  );
  assert.ok(portal.includes('Step 4 — How confident do you feel?'));
  assert.ok(portal.includes('Step 5 — Lesson Knowledge Check'));
  assert.ok(!portal.includes('<PupilBadgeDock'), 'Floating PupilBadgeDock must be removed after unifying Rewards');
  assert.ok(!portal.includes('<PupilTrophyRoom'), 'Duplicate PupilTrophyRoom must be consolidated into AchievementGalleryView');
});

test('PupilLabStarterAndBugJournal supports opt-in starterOnly and HomeModePanel stays compact after E-Safety pledge', () => {
  const starter = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/PupilLabStarterAndBugJournal.tsx'),
    'utf8'
  );
  assert.ok(starter.includes('starterOnly'));
  const portal = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/PupilPortal.tsx'),
    'utf8'
  );
  assert.ok(portal.includes('starterOnly'), 'Step 1 must mount PupilLabStarterAndBugJournal with starterOnly');
  assert.ok(!portal.includes('externalPanel="starter"'), 'Step 1 must not auto-start the 60s countdown timer on mount');

  const homeMode = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/HomeModePanel.tsx'),
    'utf8'
  );
  assert.ok(homeMode.includes('if (!settings.requireESafetyPledge || pledgeConfirmed)'));
  assert.ok(homeMode.includes('E-Safety Confirmed'));
});

test('HouseStyleLoader uses pure 5-section animated website logo and is wired into all loading boundaries', () => {
  const loader = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/HouseStyleLoader.tsx'),
    'utf8'
  );
  assert.ok(loader.includes('mc-prism-petal'));
  assert.ok(loader.includes('mc-prism-sheen'));
  assert.ok(loader.includes('newton-tree-core.png'));
  assert.ok(!loader.includes('mc-loader-orbit'));
  assert.ok(!loader.includes('house-placeholder-frame'));

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('mc-boot-logo'));
  assert.ok(indexHtml.includes('newton-tree-core.png'));
  assert.ok(!indexHtml.includes('mc-boot-ring'));

  for (const rel of [
    'src/App.tsx',
    'src/components/pupil/PupilPortal.tsx',
    'src/components/teacher/TeacherCommandCentre.tsx',
    'src/components/teacher/UnifiedStudentsHubTab.tsx',
  ]) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(content.includes('<HouseStyleLoader'), `${rel} must use <HouseStyleLoader>`);
  }
});

test('All placeholders enforce Daylight Atelier House Style frames, warm ground, and exact strand accents', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(css.includes('.house-placeholder-frame'));
  assert.ok(css.includes('.pathway-3d-stage'));
  assert.ok(css.includes('.pathway-current-beacon'));
  for (const hex of ['#2554d4', '#e04e32', '#0f8b6d', '#d98a16', '#f7f6f2']) {
    assert.ok(css.toLowerCase().includes(hex), `index.css must include house token ${hex}`);
  }

  const placeholder = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/TopicPlaceholderScene.tsx'),
    'utf8'
  );
  assert.ok(placeholder.includes('house-placeholder-frame'));
  assert.ok(placeholder.includes('FourStrandBar'));
  assert.ok(placeholder.includes('LogicPrismLogo'));
});

test('getStepReasoningBridge connects all 6 steps logically and SequencedLessonJourney renders full-width 3D glowing pathway', () => {
  for (let step = 1; step <= 6; step += 1) {
    const bridge = getStepReasoningBridge(step);
    assert.equal(bridge.current.index, step);
    assert.ok(bridge.whyNow.length > 10, `Step ${step} must explain why it follows`);
    assert.ok(bridge.nextPreview.length > 10, `Step ${step} must preview what comes next`);
    assert.equal(bridge.previous?.index ?? null, step > 1 ? step - 1 : null);
    assert.equal(bridge.next?.index ?? null, step < 6 ? step + 1 : null);
  }

  const journey = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/SequencedLessonJourney.tsx'),
    'utf8'
  );
  assert.ok(journey.includes('pathway-3d-stage'));
  assert.ok(journey.includes('pathway-3d-deck'));
  assert.ok(journey.includes('pathway-current-beacon'));
  assert.ok(journey.includes('pathway-current-ring'));
  assert.ok(journey.includes('pathway-here-float'));
  assert.ok(journey.includes('grid grid-cols-6'));
  assert.ok(!journey.includes('overflow-x-auto'), '3D pathway must show 100% length inside window without horizontal scroll');
});

test('Liquid Glass and Liquid Glass Pro optical classes cover cards, inputs, and labels with a11y overrides', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(css.includes('.liquid-glass {'));
  assert.ok(css.includes('.liquid-glass-pro {'));
  assert.ok(css.includes('.glass-chip'));
  assert.ok(css.includes('.glass-label'));
  assert.ok(css.includes('input:not('));
  assert.ok(css.includes('textarea:not('));
  assert.ok(css.includes('.house-placeholder-empty {'));
  assert.ok(css.includes('backdrop-filter: blur('));
  assert.ok(css.includes('[data-high-contrast=\'true\'] .liquid-glass-pro'));
  assert.ok(css.includes('.liquid-glass-pro::after'));

  const placeholder = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/TopicPlaceholderScene.tsx'),
    'utf8'
  );
  assert.ok(placeholder.includes('liquid-glass-pro'));
  assert.ok(placeholder.includes('liquid-glass'));

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('mc-boot-logo'));
  assert.ok(indexHtml.includes('mc-b-petal'));
});

test('Self-diagnosis hygiene: PupilHelpHubView, SimulatorEvidenceBar, and all 6 games have zero stale Aviary/Coins/removed-game copy', () => {
  const helpHub = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/PupilHelpHubView.tsx'),
    'utf8'
  );
  assert.ok(!helpHub.includes('Egg &amp; Aviary'));
  assert.ok(!helpHub.includes('Royal Vault Heist'));
  assert.ok(!helpHub.includes('Bird Market'));
  assert.ok(helpHub.includes('All 6 Computing Arcade Games'));

  for (const rel of [
    'src/components/shared/SimulatorEvidenceBar.tsx',
    'src/components/pupil/games/BugBusterDefenseGame.tsx',
    'src/components/pupil/games/ExtraComputingGames.tsx',
    'src/components/pupil/games/PacketDashGame.tsx',
    'src/components/pupil/games/PixelForgeRacerGame.tsx',
  ]) {
    const text = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!text.includes('+15 Coins'), `${rel} must not contain "+15 Coins"`);
    assert.ok(!text.includes('Aviary account'), `${rel} must not contain "Aviary account"`);
  }

  const portal = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/PupilPortal.tsx'),
    'utf8'
  );
  assert.ok(!portal.includes('useOpenBugCount'), 'PupilPortal must not keep dead useOpenBugCount hook');
});

test('6-game Computing Arcade exposes all 6 unique games with [0, 0, 10, 25, 45, 70] progressive unlock', () => {
  assert.equal(ALL_ARCADE_GAME_IDS.length, 6);
  assert.deepEqual([...ARCADE_UNLOCK_THRESHOLDS], [0, 0, 10, 25, 45, 70]);

  const seed = createSeedDatabase();
  const unit = seed.units[0];
  const lesson = seed.lessons.find((l) => l.unitId === unit.id) ?? seed.lessons[0];
  const ordered = getOrderedArcadeGamesForTopic(unit, lesson);
  assert.equal(ordered.length, 6);
  assert.equal(new Set(ordered).size, 6);
  for (const id of ALL_ARCADE_GAME_IDS) {
    assert.ok(ordered.includes(id), `Expected arcade game ${id} to be ordered`);
  }

  const pts = computeArcadePracticePoints({
    totalCorrectAnswers: 5,
    lessonStepsCompleted: { a: { checkInDone: true } },
  });
  assert.equal(pts, 15);
  assert.ok(pts >= ARCADE_UNLOCK_THRESHOLDS[2], 'Slot 3 should unlock at 10+ practice pts');
  assert.ok(pts < ARCADE_UNLOCK_THRESHOLDS[3], 'Slot 4 should stay locked below 25 practice pts');
});

test('MCQ answer-length parity eliminates longest-answer bias across live curriculum questions', () => {
  const seed = createSeedDatabase();
  let total = 0;
  let strictLongest = 0;
  let shortest = 0;
  let maxGap = 0;

  const inspectQuestion = (options: string[], correctIndex: number) => {
    if (!options || options.length < 2 || correctIndex < 0 || correctIndex >= options.length) return;
    const lengths = options.map((opt) => String(opt ?? '').trim().length);
    const correctLen = lengths[correctIndex];
    const distractorLens = lengths.filter((_, idx) => idx !== correctIndex);
    const maxDistractor = Math.max(...distractorLens);
    const minAll = Math.min(...lengths);

    total += 1;
    if (correctLen > maxDistractor) strictLongest += 1;
    if (correctLen === minAll) shortest += 1;
    const gap = correctLen - maxDistractor;
    if (gap > maxGap) maxGap = gap;
  };

  for (const lesson of seed.lessons) {
    if (lesson.gameType === 'quiz') {
      for (const item of lesson.gameData as QuizQuestion[]) {
        inspectQuestion(item.options, item.correctIndex);
      }
    } else if (lesson.gameType === 'bug') {
      for (const item of lesson.gameData as BugQuestion[]) {
        inspectQuestion(item.reasonOptions, item.correctReasonIndex);
      }
    }
    if (lesson.exceedingChallenge?.options) {
      inspectQuestion(lesson.exceedingChallenge.options, lesson.exceedingChallenge.correctIndex);
    }
  }

  assert.ok(total >= 300, `Expected >= 300 live MCQs, got ${total}`);
  assert.ok(
    strictLongest / total <= 0.26,
    `strictLongest ratio ${(strictLongest / total).toFixed(3)} exceeded 0.26 (${strictLongest}/${total})`
  );
  assert.ok(
    shortest / total >= 0.20,
    `shortest ratio ${(shortest / total).toFixed(3)} dropped below 0.20 (${shortest}/${total})`
  );
  assert.ok(maxGap <= 6, `Max correct-minus-distractor length gap ${maxGap} exceeded 6 chars`);
});

test('Anti-code-sharing device lock enforces 45m Normal / 30m Ramadan windows and blocks second codes', () => {
  const normalSched = createDefaultBellSchedule();
  const normalRes = getEffectiveDeviceLockMinutes(
    normalSched,
    'auto',
    new Date('2026-10-15T09:00:00Z')
  );
  assert.deepEqual(normalRes, { minutes: 45, isRamadan: false });

  const ramadanRes = getEffectiveDeviceLockMinutes(
    { ...normalSched, forceRamadanMode: true },
    'auto',
    new Date('2026-10-15T09:00:00Z')
  );
  assert.deepEqual(ramadanRes, { minutes: 30, isRamadan: true });

  const now = 1_700_000_000_000;
  const activeLock = {
    code: 'STU001',
    lockedAt: now - 5 * 60_000,
    lockedUntil: now + 25 * 60_000,
    lockMinutes: 30,
    isRamadan: true,
    activeTabId: 'tab-A',
    lastActiveAt: now - 10_000,
  };

  // Same code is always allowed back on their device
  assert.equal(
    evaluateDeviceLock({
      candidateCode: 'stu001',
      lock: activeLock,
      enforceAntiSharing: true,
      lockMinutes: 30,
      now,
      currentTabId: 'tab-A',
    }).allowed,
    true
  );

  // Second code while another tab is active -> other_tab_active
  const otherTabBlock = evaluateDeviceLock({
    candidateCode: 'STU002',
    lock: activeLock,
    enforceAntiSharing: true,
    lockMinutes: 30,
    now,
    currentTabId: 'tab-B',
  });
  assert.equal(otherTabBlock.allowed, false);
  assert.equal(otherTabBlock.blockedReason, 'other_tab_active');

  // Second code after logout (no active tab) while cooldown remains -> device_locked
  const cooldownBlock = evaluateDeviceLock({
    candidateCode: 'STU002',
    lock: { ...activeLock, activeTabId: null, lastActiveAt: now - 120_000 },
    enforceAntiSharing: true,
    lockMinutes: 30,
    now,
    currentTabId: 'tab-B',
  });
  assert.equal(cooldownBlock.allowed, false);
  assert.equal(cooldownBlock.blockedReason, 'device_locked');

  // Expired cooldown -> allowed
  assert.equal(
    evaluateDeviceLock({
      candidateCode: 'STU002',
      lock: { ...activeLock, activeTabId: null, lastActiveAt: now - 2_000_000, lockedUntil: now - 1 },
      enforceAntiSharing: true,
      lockMinutes: 30,
      now,
      currentTabId: 'tab-B',
    }).allowed,
    true
  );

  // Disabled anti-sharing -> allowed
  assert.equal(
    evaluateDeviceLock({
      candidateCode: 'STU002',
      lock: activeLock,
      enforceAntiSharing: false,
      lockMinutes: 30,
      now,
      currentTabId: 'tab-B',
    }).allowed,
    true
  );
});

test('magicSoundFx supports enable/disable, volume clamping, +/- step, and Silent Lab override', () => {
  const prevEnabled = magicSoundFx.isEnabled();
  const prevVol = magicSoundFx.getVolume();
  const prevSilent = magicSoundFx.isTeacherSilentLab();
  const prevMuted = magicSoundFx.isUserMuted();
  try {
    magicSoundFx.setTeacherSilentLab(false);
    magicSoundFx.setVolume(0.5);
    magicSoundFx.setEnabled(false);
    assert.equal(magicSoundFx.isAudible(), false);

    magicSoundFx.setEnabled(true);
    assert.equal(magicSoundFx.isAudible(), true);

    assert.equal(magicSoundFx.setVolume(1.8), 1);
    assert.equal(magicSoundFx.setVolume(-0.5), 0);
    assert.equal(magicSoundFx.isAudible(), false);

    magicSoundFx.setVolume(0.5);
    assert.ok(Math.abs(magicSoundFx.volumeUp(0.1) - 0.6) < 0.001);
    assert.ok(Math.abs(magicSoundFx.volumeDown(0.1) - 0.5) < 0.001);

    magicSoundFx.setTeacherSilentLab(true);
    assert.equal(magicSoundFx.isAudible(), false);
  } finally {
    magicSoundFx.setTeacherSilentLab(prevSilent);
    magicSoundFx.setEnabled(prevEnabled);
    magicSoundFx.setVolume(prevVol);
    if (prevMuted && magicSoundFx.isAudible()) {
      magicSoundFx.toggleMuted();
    }
  }
});

test('House-Style certificate generator and printHelper enforce single header, fonts, crests, and IP copyright', () => {
  const certHtml = buildHouseStyleCertificateHtml({
    recipientName: 'Example Learner',
    className: '4B',
    yearGroup: 'Year 4',
    categoryLabel: 'Computing Excellence',
    awardTitle: 'Logic Prism Award',
    citation: 'Completed all debugging missions accurately.',
    dateLabel: '25 December 2026',
    signedBy: 'Mohammed Omar',
  });
  assert.ok(certHtml.includes('print-certificate-page'));
  assert.ok(certHtml.includes('hs-doc-header'));
  assert.ok(certHtml.includes('hs-doc-footer'));
  assert.ok(certHtml.includes('nis-west-bay-crest-transparent.png'));
  assert.ok(certHtml.includes('mycomputing-emblem-transparent-2048px.png'));
  assert.ok(certHtml.includes(IP_COPYRIGHT.shortNotice) || certHtml.includes('Mohammed Omar'));

  const printHelperSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/utils/printHelper.ts'),
    'utf8'
  );
  for (const font of [
    'Bricolage+Grotesque',
    'Plus+Jakarta+Sans',
    'IBM+Plex+Mono',
    'Cormorant+Garamond',
  ]) {
    assert.ok(printHelperSrc.includes(font), `printHelper.ts must load font ${font}`);
  }
  assert.ok(
    printHelperSrc.includes('hs-doc-header|nis-stp-page|print-certificate-page|print-report-page'),
    'printHelper.ts must skip duplicate header injection on pre-branded House-Style documents'
  );
});

test('magicSoundFx implements Futuristic & Calm master bus with zero raw sawtooth/square buzzes', () => {
  const sfxSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/utils/magicSoundFx.ts'),
    'utf8'
  );
  for (const token of [
    'createDynamicsCompressor',
    'createBiquadFilter',
    'createDelay',
    'playGlassBell',
    'playHoloSwell',
    'playAirPulse',
    'playHoloExpand',
    'playHoloCollapse',
  ]) {
    assert.ok(sfxSrc.includes(token), `magicSoundFx.ts must include ${token}`);
  }
  assert.ok(!sfxSrc.includes("'sawtooth'"), 'magicSoundFx.ts must not use raw sawtooth oscillators');
  assert.ok(!sfxSrc.includes("'square'"), 'magicSoundFx.ts must not use raw square oscillators');
});

test('AudioControlPill portals into fullscreenElement/body with viewport-clamped fixed positioning', () => {
  const pillSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/AudioControlPill.tsx'),
    'utf8'
  );
  assert.ok(pillSrc.includes('createPortal'));
  assert.ok(pillSrc.includes('document.fullscreenElement'));
  assert.ok(pillSrc.includes("position: 'fixed'"));
  assert.ok(pillSrc.includes('Close sound controls'));
  assert.ok(pillSrc.includes('Preview Calm Chime'));
  assert.ok(pillSrc.includes('playHoloExpand'));
  assert.ok(pillSrc.includes('playHoloCollapse'));
});

test('PrismSelect replaces all native <select> tags and PrismExpandable powers kinetic accordions', () => {
  const selectSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/PrismSelect.tsx'),
    'utf8'
  );
  assert.ok(selectSrc.includes('createPortal'));
  assert.ok(selectSrc.includes('AnimatePresence'));
  assert.ok(selectSrc.includes('role="listbox"'));
  assert.ok(selectSrc.includes('isMobile'));

  const expandSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/PrismExpandable.tsx'),
    'utf8'
  );
  assert.ok(expandSrc.includes('PrismExpandOrb'));
  assert.ok(expandSrc.includes('PrismCollapseBody'));
  assert.ok(expandSrc.includes('playHoloExpand'));
  assert.ok(expandSrc.includes('playHoloCollapse'));

  const walk = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.name.endsWith('.tsx')) out.push(full);
    }
    return out;
  };
  const offenders: string[] = [];
  for (const file of walk(path.resolve(process.cwd(), 'src/components'))) {
    if (file.endsWith('PrismSelect.tsx')) continue;
    const text = fs.readFileSync(file, 'utf8');
    if (/<select\b/.test(text)) offenders.push(path.relative(process.cwd(), file));
  }
  assert.deepEqual(offenders, [], `Found legacy raw <select> tags in: ${offenders.join(', ')}`);
});

test('Option B design theme switcher defaults to modern and honours global + per-portal overrides', () => {
  dataService.resetDemoData();
  assert.equal(dataService.getEffectiveDesignTheme('student'), 'modern');
  assert.equal(dataService.getEffectiveDesignTheme('teacher'), 'modern');
  assert.equal(dataService.getEffectiveDesignTheme('login'), 'modern');
  assert.equal(dataService.getEffectiveDesignTheme('parent'), 'modern');

  dataService.saveUiLayoutSettings({ designTheme: 'classic' });
  assert.equal(dataService.getEffectiveDesignTheme('student'), 'classic');
  assert.equal(dataService.getEffectiveDesignTheme('teacher'), 'classic');

  dataService.saveUiLayoutSettings({
    studentDesignTheme: 'modern',
    teacherDesignTheme: 'classic',
  });
  assert.equal(dataService.getEffectiveDesignTheme('student'), 'modern');
  assert.equal(dataService.getEffectiveDesignTheme('teacher'), 'classic');
  assert.equal(dataService.getEffectiveDesignTheme('parent'), 'classic');

  dataService.resetDemoData();
  assert.equal(dataService.getEffectiveDesignTheme('student'), 'modern');
});

test('Option B pedagogyUpgradesEngine & bilingual unitFamilyMissions produce valid evidence-based outputs', () => {
  const db = createSeedDatabase();
  const unit = db.units.find((u) => (u.strand ?? '').toLowerCase().includes('program')) ?? db.units[0];
  const unitLessons = db.lessons.filter((l) => l.unitId === unit.id);
  const lesson = unitLessons[0];

  const baselineQs = buildUnitPreBaselineQuestions(unit, unitLessons);
  assert.ok(Array.isArray(baselineQs) && baselineQs.length <= 4);

  const gainStrong = computeUnitLearningGainDelta(40, 80);
  assert.equal(gainStrong.deltaPct, 40);
  assert.equal(gainStrong.band, 'strong-gain');
  const gainReview = computeUnitLearningGainDelta(75, 60);
  assert.equal(gainReview.band, 'needs-review');

  const rubric = getUnitSinglePointRubric(unit);
  assert.equal(rubric.length, 3);
  assert.deepEqual(
    rubric.map((r) => r.key),
    ['logic', 'debugging', 'craft']
  );

  const brief = buildTwoMinuteTeacherBrief(unit, lesson);
  assert.ok(brief.misconception.length > 10);
  assert.ok(brief.exemplarGoodLooksLike.length > 10);
  assert.ok(brief.unpluggedFallback.length > 10);

  const primm = buildPrimmPredictPrompt(unit, lesson);
  assert.ok(primm.prompt.length > 10);
  assert.ok(primm.options.length >= 3);

  const mission = getBilingualFamilyMission(unit, lesson);
  assert.ok(mission.titleEn.length > 3 && mission.titleAr.length > 3);
  assert.ok(mission.promptEn.length > 10 && mission.promptAr.length > 10);
});

test('Option B dataService saves pre-unit baseline checks, rubric toggles, and validates voice notes', () => {
  dataService.resetDemoData();
  const db = dataService.getSnapshot();
  const student = db.students.find((s) => s.active)!;
  const lesson = db.lessons[0];

  const savedBaseline = dataService.saveUnitBaselineCheck({
    studentCode: student.code,
    unitId: lesson.unitId,
    preCorrect: 3,
    preTotal: 4,
  });
  assert.equal(savedBaseline.preScorePct, 75);
  const fetched = dataService.getUnitBaselineCheck(student.code, lesson.unitId);
  assert.equal(fetched?.preCorrect, 3);
  assert.equal(fetched?.preTotal, 4);

  const sub = dataService.submitPupilWorkSnapshot({
    student,
    unitId: lesson.unitId,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    toolName: 'Test Lab',
    reflection: 'Explained my sequence clearly',
    voiceNoteDataUrl: 'data:audio/webm;base64,AAAA',
    voiceNoteDurationSec: 99,
  });
  assert.equal(sub.voiceNoteDataUrl, 'data:audio/webm;base64,AAAA');
  assert.equal(sub.voiceNoteDurationSec, 25);

  const updated = dataService.updateSubmissionRubric(sub.id, { logic: true, debugging: false });
  assert.equal(updated?.rubricChecks?.logic, true);
  assert.equal(updated?.rubricChecks?.debugging, false);

  // Reject non-audio data URLs
  const badAudio = dataService.submitPupilWorkSnapshot({
    student,
    unitId: lesson.unitId,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    toolName: 'Test Lab',
    reflection: 'Bad audio test',
    voiceNoteDataUrl: 'javascript:alert(1)',
    voiceNoteDurationSec: 5,
  });
  assert.equal(badAudio.voiceNoteDataUrl, undefined);

  dataService.resetDemoData();
});

test('Option B removes the 3 target legacy files while keeping ProceduralBirdSvg.tsx', () => {
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'src/components/pupil/CinematicHatchModal.tsx')), false);
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'src/components/pupil/MagicalEggWidget.tsx')), false);
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'src/components/pupil/MagicalWordRealm.tsx')), false);
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'src/components/pupil/ProceduralBirdSvg.tsx')), true);
});


