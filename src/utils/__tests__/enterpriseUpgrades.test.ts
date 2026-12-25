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
import type { ActionPlanItem, PupilGamificationState } from '../../types/afl';
import { getVisibleSchoolStudents } from '../aflHelpers';
import { getRelevantGamesForTopic } from '../gameTopicFilter';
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
  buildHouseStyleFooterHtml,
  buildHouseStyleHeaderHtml,
  IP_COPYRIGHT,
} from '../ipProtection';
import {
  buildPrintableActionPlanHtml,
  buildPrintableKpiReportHtml,
  computeLongitudinalKpiReport,
} from '../longitudinalAnalyticsEngine';
import { sanitiseStudentProfile } from '../profileHelpers';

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
  assert.ok(body.includes('d.size() <= 23'), 'isValidPupilSubmission max size must allow 23 keys');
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

test('HouseStyleLoader uses official animated website logo and is wired into all loading boundaries', () => {
  const loader = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/HouseStyleLoader.tsx'),
    'utf8'
  );
  assert.ok(loader.includes('LogicPrismLogo'));
  assert.ok(loader.includes('FourStrandBar'));
  assert.ok(loader.includes('mc-loader-orbit'));
  assert.ok(loader.includes('house-placeholder-frame'));

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('mycomputing-emblem-transparent-2048px.png'));
  assert.ok(indexHtml.includes('mc-boot-ring'));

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

test('Liquid Glass and Liquid Glass Pro optical classes are defined with a11y overrides and applied to placeholders', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(css.includes('.liquid-glass {'));
  assert.ok(css.includes('.liquid-glass-pro {'));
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

  const loader = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/shared/HouseStyleLoader.tsx'),
    'utf8'
  );
  assert.ok(loader.includes('liquid-glass-pro'));
  assert.ok(loader.includes('liquid-glass'));

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('backdrop-filter: blur('));
});

test('Self-diagnosis hygiene: PupilHelpHubView, SimulatorEvidenceBar, and games have zero stale Aviary/Coins/removed-game copy', () => {
  const helpHub = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/PupilHelpHubView.tsx'),
    'utf8'
  );
  assert.ok(!helpHub.includes('Egg &amp; Aviary'));
  assert.ok(!helpHub.includes('Royal Vault Heist'));
  assert.ok(!helpHub.includes('Bird Market'));
  assert.ok(helpHub.includes('4 Computing Games'));

  for (const rel of [
    'src/components/shared/SimulatorEvidenceBar.tsx',
    'src/components/pupil/games/BugBusterDefenseGame.tsx',
    'src/components/pupil/games/ExtraComputingGames.tsx',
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
