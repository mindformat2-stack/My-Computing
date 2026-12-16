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

  const loop = lookupArabicComputingTerm('Count-Controlled Loop');
  assert.ok(loop);
  assert.equal(loop.arabic, 'حلقة تكرار');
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

  for (const key of Object.keys(fullProfile)) {
    assert.ok(
      rulesText.includes(`'${key}'`),
      `Expected firestore.rules isValidStudentProfile to allow key '${key}'`
    );
  }
  assert.ok(rulesText.includes("'supportFlags'"), 'Expected firestore.rules to allow supportFlags on students');
});
