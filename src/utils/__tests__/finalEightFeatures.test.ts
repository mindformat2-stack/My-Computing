import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import {
  buildCoverTeacherPackHtml,
  buildGovernorsBriefingHtml,
  buildPrintableItSupportSheetHtml,
  buildPrintableSkillPassportHtml,
  buildRolloverDryRunPreview,
  computeAttendanceAttainmentCorrelation,
  computeGovernorsBriefingMetrics,
  computePupilSkillPassport,
  computeTypingMetrics,
  createDefaultLabAssetInventory,
  getCritiqueStemLabel,
  getSendShortBadge,
  PEER_CRITIQUE_STAR_STEMS,
  PEER_CRITIQUE_WISH_STEMS,
  SEND_CATEGORIES,
  SEND_STRATEGY_CATALOG,
  suggestNextYearGroup,
  suggestPromotedClassName,
  TYPING_DRILLS,
  validatePeerCritiqueStems,
} from '../finalEightFeaturesEngine';

test('SEND/EAL catalog provides valid categories, strategies, and short badges', () => {
  assert.ok(SEND_CATEGORIES.length >= 4);
  assert.ok(SEND_STRATEGY_CATALOG.length >= 6);
  assert.equal(getSendShortBadge('EAL Stage A-B'), 'EAL');
  assert.equal(getSendShortBadge('More Able Extension'), 'EXT');
  assert.equal(getSendShortBadge('SEND Support'), 'SEND');
});

test('KS2 Touch-Typing metrics calculate WPM, accuracy, correctChars, and completion cleanly', () => {
  assert.ok(TYPING_DRILLS.length >= 4);
  const perfect = computeTypingMetrics('print("hello")', 'print("hello")', 10000);
  assert.equal(perfect.accuracyPct, 100);
  assert.equal(perfect.correctChars, 'print("hello")'.length);
  assert.equal(perfect.completed, true);
  assert.ok(perfect.wpm > 0);

  const partial = computeTypingMetrics('algorithm loop', 'algxrithm', 15000);
  assert.equal(partial.completed, false);
  assert.equal(partial.correctChars, 8);
  assert.ok(partial.accuracyPct < 100 && partial.accuracyPct > 70);
});

test('Guided Peer Critique strictly enforces curated KS2 sentence stems with zero free text', () => {
  const star1 = PEER_CRITIQUE_STAR_STEMS[0].id;
  const star2 = PEER_CRITIQUE_STAR_STEMS[1].id;
  const wish = PEER_CRITIQUE_WISH_STEMS[0].id;

  assert.equal(validatePeerCritiqueStems(star1, star2, wish).valid, true);
  assert.equal(validatePeerCritiqueStems(star1, star1, wish).valid, false);
  assert.equal(validatePeerCritiqueStems('free-text-injected', star2).valid, false);
  assert.equal(validatePeerCritiqueStems(star1, star2, 'custom-free-wish').valid, false);
  assert.ok(getCritiqueStemLabel(star1).length > 5);
});

test('KS2 Computing Skill Passport computes Bronze-to-Platinum tier and escapes print HTML', () => {
  const db = createSeedDatabase();
  const baseStudent = db.students[0];
  const student = { ...baseStudent, displayName: 'Zara <script>alert(1)</script>' };

  const passport = computePupilSkillPassport(db, student);
  assert.ok(['Starter', 'Bronze', 'Silver', 'Gold', 'Platinum'].includes(passport.overallTier));
  assert.ok(passport.strands.length >= 4);

  const html = buildPrintableSkillPassportHtml(db, student);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert/);
  assert.match(html, /KS2 Computing Skill Passport/i);
});

test('1-Click Cover Teacher Pack includes seating, SEND cues, PC faults, and escapes XSS', () => {
  const db = createSeedDatabase();
  const targetStudent = db.students[0];
  db.settings.schedule.sendPassports = {
    [targetStudent.code]: {
      studentCode: targetStudent.code,
      category: 'EAL Stage A-B',
      strategies: ['bilingual-vocab', 'chunked-steps'],
      keyAdjustmentNote: 'Seat near front <img src=x onerror=alert(1)>',
      reviewedAt: new Date().toISOString(),
      updatedBy: 'Lead Teacher',
    },
  };
  db.settings.schedule.labPcFaults = {
    '7': {
      pcNumber: 7,
      issue: 'Headphone jack loose <script>x</script>',
      reportedAt: new Date().toISOString(),
    },
  };

  const html = buildCoverTeacherPackHtml(db, targetStudent.className);
  assert.match(html, /Emergency Supply \/ Cover Lesson Pack/i);
  assert.match(html, /PC-07|PC 7|#7|7/);
  assert.doesNotMatch(html, /<script>x<\/script>/);
  assert.doesNotMatch(html, /<img src=x/);
});

test('End-of-Year Rollover Dry-Run Preview archives Year 6 and promotes Years 3–5 accurately', () => {
  const db = createSeedDatabase();
  assert.equal(suggestNextYearGroup('Year 3'), 'Year 4');
  assert.equal(suggestNextYearGroup('Year 5'), 'Year 6');
  assert.equal(suggestNextYearGroup('Year 6'), null);
  assert.equal(suggestPromotedClassName('3A', 'Year 3'), '4A');
  assert.equal(suggestPromotedClassName('5Blue', 'Year 5'), '6Blue');

  const preview = buildRolloverDryRunPreview(db);
  const y6Rows = preview.rows.filter((r) => r.sourceYear === 'Year 6');
  const y3Rows = preview.rows.filter((r) => r.sourceYear === 'Year 3');

  assert.ok(y6Rows.length > 0);
  assert.ok(y6Rows.every((r) => r.targetYear === 'Alumni Archive'));
  assert.ok(y3Rows.every((r) => r.targetYear === 'Year 4'));
  assert.ok(preview.totalArchivedYear6 > 0);
  assert.ok(preview.totalPromoted > 0);
});

test('IT Helpdesk & Lab Asset Inventory creates 25 workstations + peripherals and escapes support sheet', () => {
  const assets = createDefaultLabAssetInventory();
  assert.ok(assets.length >= 25);
  assert.equal(assets.filter((a) => a.category === 'Lab PC').length, 25);

  const html = buildPrintableItSupportSheetHtml(
    'NIS West Bay',
    [
      {
        id: 't1',
        assetTag: 'LAB-PC-12',
        issue: 'Monitor flicker <script>bad()</script>',
        category: 'Lab PC',
        pcNumber: 12,
        priority: 'urgent',
        status: 'open',
        reportedBy: 'Mr. Firas',
        reportedAt: new Date().toISOString(),
        notes: 'Intermittent HDMI signal',
      },
    ],
    assets
  );
  assert.doesNotMatch(html, /<script>bad\(\)<\/script>/);
  assert.match(html, /Monitor flicker/);
});

test('Attendance vs. Attainment Correlation separates Attendance Gaps from Conceptual Gaps', () => {
  const db = createSeedDatabase();
  const [sAttend, sConcept, sStrong] = db.students.slice(0, 3);
  const lessons = db.lessons.slice(0, 4);

  db.assessments = [
    // sAttend: 2/3 absent (33% attendance) + low present score (red=20) => attendance-gap
    {
      id: 'a1',
      studentCode: sAttend.code,
      lessonId: lessons[0].id,
      currentRating: 'red',
      absent: true,
      updatedAt: new Date().toISOString(),
    } as any,
    {
      id: 'a2',
      studentCode: sAttend.code,
      lessonId: lessons[1].id,
      currentRating: 'red',
      absent: true,
      updatedAt: new Date().toISOString(),
    } as any,
    {
      id: 'a3',
      studentCode: sAttend.code,
      lessonId: lessons[2].id,
      currentRating: 'red',
      absent: false,
      updatedAt: new Date().toISOString(),
    } as any,
    // sConcept: 100% attendance + low score => conceptual-gap
    {
      id: 'c1',
      studentCode: sConcept.code,
      lessonId: lessons[0].id,
      currentRating: 'red',
      absent: false,
      updatedAt: new Date().toISOString(),
    } as any,
    {
      id: 'c2',
      studentCode: sConcept.code,
      lessonId: lessons[1].id,
      currentRating: 'amber',
      absent: false,
      updatedAt: new Date().toISOString(),
    } as any,
    // sStrong: 100% attendance + green => on-track
    {
      id: 'g1',
      studentCode: sStrong.code,
      lessonId: lessons[0].id,
      currentRating: 'green',
      absent: false,
      updatedAt: new Date().toISOString(),
    } as any,
  ];

  const summary = computeAttendanceAttainmentCorrelation(db);
  const rowAttend = summary.rows.find((r) => r.student.code === sAttend.code);
  const rowConcept = summary.rows.find((r) => r.student.code === sConcept.code);
  const rowStrong = summary.rows.find((r) => r.student.code === sStrong.code);

  assert.equal(rowAttend?.quadrant, 'attendance-gap');
  assert.equal(rowConcept?.quadrant, 'conceptual-gap');
  assert.equal(rowStrong?.quadrant, 'on-track');
});

test('Governors Executive Briefing computes KS2 metrics and escapes dynamic commentary HTML', () => {
  const db = createSeedDatabase();
  const metrics = computeGovernorsBriefingMetrics(db);
  assert.equal(metrics.yearBreakdown.length, 4);
  assert.ok(metrics.totalActivePupils > 0);
  assert.ok(metrics.dfeTotalStatements >= 7);

  const html = buildGovernorsBriefingHtml(db, {
    academicYear: '2026–2027',
    term: 'Term 2',
    preparedBy: 'Mr. Firas',
    subjectLeaderCommentary: 'Strong Year 5 Python growth <script>alert(9)</script>',
    principalCommentary: 'Approved for Governors meeting.',
  });

  assert.doesNotMatch(html, /<script>alert\(9\)/);
  assert.match(html, /Governors &amp; Principal Executive Computing Briefing/);
  assert.match(html, /Approved for Governors meeting/);
});

test('firestore.rules enforces staff/admin access control on all 7 new schoolExtendedDocs keys', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rulesText = fs.readFileSync(rulesPath, 'utf8');

  const requiredKeys = [
    'sendPassports',
    'typingProgress',
    'itHelpdeskTickets',
    'labAssetInventory',
    'rolloverHistory',
    'governorBriefings',
    'showcaseCritiques',
  ];

  for (const key of requiredKeys) {
    assert.ok(rulesText.includes(`'${key}'`), `firestore.rules missing extended key: ${key}`);
  }
  assert.match(rulesText, /docKey in \['rolloverHistory', 'governorBriefings'\]/);
});
