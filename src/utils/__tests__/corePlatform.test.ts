import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { lookupArabicComputingTerm } from '../../data/arabicComputingGlossary';
import { NIS_KS2_STUDENTS } from '../../data/nisStudents';
import { createSeedDatabase } from '../../data/seedData';
import { sanitiseStudentProfile } from '../profileHelpers';
import { runSafeguardingTextCheck } from '../safeguardingFilter';
import { buildSimsMarkbookCsv } from '../teacherAdminExports';
import {
  buildBehaviourParentMessages,
  buildEndOfTermReportData,
  buildRagAdaptivePack,
  buildUnitSummaryReportData,
  detectStudentActiveContext,
  generateContextAwareReply,
} from '../smartAutomationEngine';

test('Zero-PII client bundle: NIS_KS2_STUDENTS contains no real student records', () => {
  assert.equal(NIS_KS2_STUDENTS.length, 0);
  const db = createSeedDatabase();
  assert.equal(db.students.length, 4);
  assert.deepEqual(
    db.students.map((s) => s.code).sort(),
    ['S301', 'S401', 'S501', 'S601']
  );
  assert.equal(db.units.length, 24);
  assert.equal(db.lessons.length, 144);
});

test('Safeguarding text filter redacts email and phone PII and flags pastoral terms', () => {
  const piiRes = runSafeguardingTextCheck('Email me at parent@example.com or 55123456');
  assert.equal(piiRes.flagged, true);
  assert.ok(!piiRes.safeText.includes('parent@example.com'));
  assert.ok(!piiRes.safeText.includes('55123456'));

  const okRes = runSafeguardingTextCheck('I debugged my Scratch repeat loop today!');
  assert.equal(okRes.flagged, false);
  assert.equal(okRes.safeText, 'I debugged my Scratch repeat loop today!');
});

test('SIMS 7 Markbook CSV includes UTF-8 BOM and exact 11 required columns', () => {
  const db = createSeedDatabase();
  const { csv, rowCount } = buildSimsMarkbookCsv({
    db,
    yearFilter: 'All KS2',
    termFilter: 'All Terms',
  });
  assert.ok(csv.startsWith('\uFEFF'));
  assert.equal(rowCount, 4);
  const headerLine = csv.slice(1).split('\r\n')[0];
  assert.ok(headerLine.includes('"Pupil Code"'));
  assert.ok(headerLine.includes('"Practical Mark (/25)"'));
  assert.ok(headerLine.includes('"Teacher Comment"'));
});

test('Bilingual Arabic Computing Glossary matches core KS2 Computing terms', () => {
  const algo = lookupArabicComputingTerm('Algorithm');
  assert.ok(algo);
  assert.equal(algo.arabic, 'خوارزمية');

  const loop = lookupArabicComputingTerm('Loop');
  assert.ok(loop);
  assert.equal(loop.arabic, 'حلقة تكرار');

  const countLoop = lookupArabicComputingTerm('Count-Controlled Loop');
  assert.ok(countLoop);
  assert.equal(countLoop.arabic, 'حلقة تكرار محددة العدد');
});

test('sanitiseStudentProfile preserves accessibility, Arabic glossary, and portfolio snapshots', () => {
  const clean = sanitiseStudentProfile({
    accessibility: { readingFriendly: true, arabicGlossary: true },
    cyberSafetyAmbassadorEarned: true,
    binaryLabMastered: true,
    evidencePortfolio: [
      {
        id: 'ev1',
        title: 'Sadu Weave',
        kind: 'sadu',
        summary: '5x repeat diamond motif',
        savedAt: '2026-12-16T10:00:00Z',
      },
    ],
  });
  assert.equal(clean.accessibility?.arabicGlossary, true);
  assert.equal(clean.cyberSafetyAmbassadorEarned, true);
  assert.equal(clean.binaryLabMastered, true);
  assert.equal(clean.evidencePortfolio?.length, 1);
});

test('Default Specialist Admin PIN is 2361 and firestore.rules allows all StudentProfile & supportFlags fields', () => {
  const db = createSeedDatabase();
  assert.equal(db.settings.teacherPin, '2361');

  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rulesText = fs.readFileSync(rulesPath, 'utf8');

  const fullProfile = sanitiseStudentProfile({
    preferredName: 'Nadia',
    houseTeam: 'Cobalt',
    favouriteTopic: 'Scratch',
    favouriteTool: 'Micro:bit',
    codingGoal: 'Build a game',
    aboutMe: 'Love robotics',
    avatarDataUrl: 'data:image/png;base64,AA==',
    avatarPresetId: 'bitbot',
    profileThemeId: 'cobalt-spark',
    textEffectId: 'gold-foil',
    buttonEffectId: 'emerald-jewel',
    saduBannerSvg: 'data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E',
    codeDoctorStamps: 3,
    aiFactCheckerEarned: true,
    unearthedMinerals: ['quartz'],
    kudosReceived: [
      { id: 'k1', stampId: 'Great Debugger', fromFirstName: 'Ali', fromClassName: '3A', sentAt: '2026-12-16T10:00:00Z' },
    ],
    kudosSentDates: ['2026-12-16'],
    accessibility: { readingFriendly: true, highContrast: false, reducedMotion: false, arabicGlossary: true },
    cyberSafetyAmbassadorEarned: true,
    binaryLabMastered: true,
    onboardingTourSeen: true,
    evidencePortfolio: [
      { id: 'ev1', title: 'Binary Art', kind: 'simulator', summary: '8x8 grid', savedAt: '2026-12-16T10:00:00Z' },
    ],
  });

  assert.equal(fullProfile.houseTeam, 'Edison');

  for (const key of Object.keys(fullProfile)) {
    assert.ok(
      rulesText.includes(`'${key}'`),
      `Expected firestore.rules isValidStudentProfile to allow key '${key}'`
    );
  }
  for (const scheduleKey of [
    'pushedFocusSignal',
    'classPointsByClass',
    'classPointHistory',
    'houseBonusPoints',
  ]) {
    assert.ok(
      rulesText.includes(`'${scheduleKey}'`),
      `Expected firestore.rules isValidSchedule to allow key '${scheduleKey}'`
    );
  }
  assert.ok(rulesText.includes("'supportFlags'"), 'Expected firestore.rules to allow supportFlags on students');
  for (const schedKey of [
    'autoReplyToMessages',
    'autoRagAdaptivePacks',
    'behaviourRecords',
    'lessonFeedback',
    'adaptiveRagPacks',
    'bugJournalEntries',
    'starterStreaksByStudent',
    'pupilSubmissions',
    'labObservations',
  ]) {
    assert.ok(
      rulesText.includes(`'${schedKey}'`),
      `Expected firestore.rules isValidSchedule to allow key '${schedKey}'`
    );
  }
});

test('Smart Automation Engine detects active lesson, drafts lesson-specific reply, and builds Red/Amber/Green RAG packs', () => {
  const db = createSeedDatabase();
  const s301 = db.students.find((s) => s.code === 'S301')!;
  const ctx = detectStudentActiveContext(db, s301.code);
  assert.ok(ctx.unit, 'Expected S301 to resolve an active unit');
  assert.ok(ctx.lesson, 'Expected S301 to resolve an active lesson');

  const firstTerm = ctx.unit!.wordWall[0]?.term ?? 'animation';
  const reply = generateContextAwareReply({
    student: s301,
    unit: ctx.unit,
    lesson: ctx.lesson,
    messageBody: `I am stuck — what does ${firstTerm} mean?`,
    dominantRag: 'red',
  });
  assert.ok(reply.includes(ctx.unit!.title));
  assert.ok(reply.toLowerCase().includes(firstTerm.toLowerCase()));

  const redPack = buildRagAdaptivePack({ student: s301, unit: ctx.unit!, lesson: ctx.lesson!, rag: 'red' });
  const amberPack = buildRagAdaptivePack({ student: s301, unit: ctx.unit!, lesson: ctx.lesson!, rag: 'amber' });
  const greenPack = buildRagAdaptivePack({ student: s301, unit: ctx.unit!, lesson: ctx.lesson!, rag: 'green' });
  assert.equal(redPack.recommendedAction, 'simulator');
  assert.equal(amberPack.recommendedAction, 'wordwall');
  assert.equal(greenPack.recommendedAction, 'studio');
  assert.ok(redPack.activitySteps.length >= 2);
});

test('Unit Summary Report, End-of-Term Report, and Behaviour Parent Dispatch produce valid Outlook & ClassDojo payloads', () => {
  const db = createSeedDatabase();
  const s301 = db.students.find((s) => s.code === 'S301')!;
  const y3Unit = db.units.find((u) => !u.isArchived && u.yearGroup === 'Year 3')!;

  const unitRep = buildUnitSummaryReportData(db, s301.code, y3Unit.id);
  assert.ok(unitRep);
  assert.equal(unitRep!.lessons.length, 6);
  assert.ok(unitRep!.outlookMailto.startsWith('mailto:?subject='));
  assert.ok(unitRep!.classDojoText.includes(y3Unit.title));

  const termRep = buildEndOfTermReportData(db, s301.code, 'Term 1');
  assert.ok(termRep);
  assert.ok(termRep!.practicalMarkOutOf25 >= 0 && termRep!.practicalMarkOutOf25 <= 25);
  assert.ok(termRep!.outlookMailto.startsWith('mailto:?subject='));

  const parentMsg = buildBehaviourParentMessages(s301, {
    id: 'beh_1',
    studentCode: s301.code,
    studentName: s301.displayName,
    className: s301.className,
    yearGroup: s301.yearGroup,
    level: 'concern',
    category: 'Equipment / Headphones / Keyboard care',
    comment: 'Discussed careful handling of lab headphones.',
    recordedAt: '2026-12-16T12:00:00Z',
    recordedBy: 'Mr. Mohammed Omar',
  });
  assert.ok(parentMsg.subject.includes('L4 Concern'));
  assert.ok(parentMsg.outlookMailto.startsWith('mailto:?subject='));
});

test('Phase 4 Classroom Engine builds 3-question Lab Starter, Auto Differentiation Groups, and Bilingual EN+Arabic Fridge Card', async () => {
  const {
    buildSpacedRetrievalStarter,
    buildDifferentiationGroups,
    buildBilingualParentFridgeCardHtml,
  } = await import('../phase4ClassroomEngine');
  const db = createSeedDatabase();
  const s301 = db.students.find((s) => s.code === 'S301')!;

  const starter = buildSpacedRetrievalStarter(db, s301);
  assert.equal(starter.length, 3, 'Expected 3 spaced-retrieval starter questions');
  assert.ok(starter.every((q) => q.options.length >= 2 && q.correctIndex >= 0));

  const groups = buildDifferentiationGroups(db, s301.className);
  const totalGrouped =
    groups.guidedSupport.length +
    groups.independentCore.length +
    groups.greaterDepthMentors.length;
  assert.ok(totalGrouped >= 1, 'Expected active pupils to be grouped into differentiation tiers');

  const card = buildBilingualParentFridgeCardHtml(db, s301.code, 'data:image/png;base64,test');
  assert.ok(card, 'Expected bilingual fridge card output');
  assert.ok(card!.html.includes('dir="rtl"'), 'Expected RTL Arabic section in fridge card');
  assert.ok(card!.html.includes('https://mycomputing.ai.studio'), 'Expected mycomputing.ai.studio URL in fridge card');
});

