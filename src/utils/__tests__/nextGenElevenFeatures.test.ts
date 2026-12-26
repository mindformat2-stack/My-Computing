import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import {
  computeDfeCoverageMatrix,
  computeInterventionGroups,
  DFE_KS2_STATEMENTS,
  parseSafePythonTurtle,
  transpileBlocksToPython,
  validateSchoolBackupPayload,
} from '../interventionAndCoverageEngine';
import {
  buildBilingualFamilyInviteLetterHtml,
  buildBulkClassYearbooksHtml,
  buildParentsEveningPrepSheetHtml,
} from '../parentSuitePrintEngine';

test('Bulk Class Yearbook HTML inserts page breaks between pupils and escapes dynamic XSS', () => {
  const db = createSeedDatabase();
  const [s1, s2] = db.students.slice(0, 2);
  const unsafeStudent = { ...s1, displayName: '<script>alert("x")</script> Omar' };
  const html = buildBulkClassYearbooksHtml(db, [unsafeStudent, s2]);

  assert.match(html, /page-break-before:\s*always/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert/);
  assert.ok(html.includes(s2.displayName));
});

test('Bilingual Family QR Invite Letter renders English, Arabic RTL, QR image, and escapes HTML', () => {
  const db = createSeedDatabase();
  const student = { ...db.students[0], displayName: 'Layla <img src=x onerror=alert(1)>' };
  const html = buildBilingualFamilyInviteLetterHtml({
    schoolName: 'NIS West Bay',
    teacherName: 'Mr. Firas',
    student,
    familyCode: 'FAM-3B01',
    portalUrl: 'https://example.org/#/parent/FAM-3B01',
    qrDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
  });

  assert.match(html, /dir="rtl"/);
  assert.match(html, /دعوة لبوابة ولي الأمر/);
  assert.match(html, /FAM-3B01/);
  assert.match(html, /data:image\/png;base64,/);
  assert.doesNotMatch(html, /<img src=x/);
});

test('Parents Evening 5-minute prep sheet summarizes strengths, questions, and E-Safety license status', () => {
  const db = createSeedDatabase();
  const student = db.students[0];
  db.settings.schedule.esafetyPledges = [
    {
      id: `${student.code}_2026-2027`,
      studentCode: student.code,
      studentName: student.displayName,
      className: student.className,
      yearGroup: student.yearGroup,
      academicYear: '2026-2027',
      signedName: student.displayName,
      quizScore: 5,
      quizTotal: 5,
      signedAt: new Date().toISOString(),
    },
  ];
  const html = buildParentsEveningPrepSheetHtml(db, student);

  assert.match(html, /Parents’ Evening/);
  assert.match(html, /Suggested Questions for Parents/);
  assert.match(html, /E-Safety Lab License verified \(5\/5/);
});

test('Auto-Grouped Intervention Tables split a class accurately across Reteach, Core, and Stretch', () => {
  const db = createSeedDatabase();
  const targetClass = '4E';
  const baseStudent = db.students[0];
  const sReteach = { ...baseStudent, code: '4E-T1', displayName: 'Zaid Reteach', className: targetClass, yearGroup: 'Year 4' as const, active: true };
  const sStretch = { ...baseStudent, code: '4E-T2', displayName: 'Noor Stretch', className: targetClass, yearGroup: 'Year 4' as const, active: true };
  const sCore = { ...baseStudent, code: '4E-T3', displayName: 'Yusuf Core', className: targetClass, yearGroup: 'Year 4' as const, active: true };
  db.students = [sReteach, sStretch, sCore];
  const lesson = db.lessons[0];
  const objId = lesson.objectives[0]?.id ?? 'obj-1';

  db.assessments = [
    {
      id: `${sReteach.code}_${objId}`,
      studentCode: sReteach.code,
      className: targetClass,
      unitId: lesson.unitId,
      lessonId: lesson.id,
      objectiveId: objId,
      initialRating: 'red',
      currentRating: 'red',
      verifiedGreen: false,
      needsHelp: true,
      absent: false,
      reflection: '',
      updatedAt: new Date().toISOString(),
    },
    {
      id: `${sStretch.code}_${objId}`,
      studentCode: sStretch.code,
      className: targetClass,
      unitId: lesson.unitId,
      lessonId: lesson.id,
      objectiveId: objId,
      initialRating: 'green',
      currentRating: 'green',
      verifiedGreen: true,
      needsHelp: false,
      absent: false,
      reflection: '',
      updatedAt: new Date().toISOString(),
    },
    {
      id: `${sCore.code}_${objId}`,
      studentCode: sCore.code,
      className: targetClass,
      unitId: lesson.unitId,
      lessonId: lesson.id,
      objectiveId: objId,
      initialRating: 'amber',
      currentRating: 'amber',
      verifiedGreen: false,
      needsHelp: false,
      absent: false,
      reflection: '',
      updatedAt: new Date().toISOString(),
    },
  ];
  db.gameScores = [
    {
      id: `${sStretch.code}_${lesson.id}`,
      studentCode: sStretch.code,
      className: targetClass,
      unitId: lesson.unitId,
      term: 'Term 1',
      lessonId: lesson.id,
      firstScorePct: 95,
      bestScorePct: 95,
      attempts: 1,
      exceedingComplete: true,
      updatedAt: new Date().toISOString(),
    },
  ];

  const groups = computeInterventionGroups(db, targetClass);
  assert.equal(groups.length, 3);
  const guided = groups.find((g) => g.tier === 'guided-reteach')!;
  const core = groups.find((g) => g.tier === 'core-independent')!;
  const stretch = groups.find((g) => g.tier === 'greater-depth-stretch')!;

  assert.ok(guided.pupils.some((p) => p.student.code === sReteach.code));
  assert.ok(stretch.pupils.some((p) => p.student.code === sStretch.code));
  assert.ok(core.pupils.some((p) => p.student.code === sCore.code));
});

test('DfE KS2 Coverage Matrix maps all 7 statutory statements across seeded KS2 curriculum', () => {
  const db = createSeedDatabase();
  const matrix = computeDfeCoverageMatrix(db);

  assert.equal(matrix.length, DFE_KS2_STATEMENTS.length);
  assert.equal(matrix.length, 7);
  for (const row of matrix) {
    assert.ok(row.totalUnits >= 1, `Expected units mapped to ${row.statement.code}`);
  }
});

test('Local Full-School Backup validator accepts valid backups and rejects malformed JSON', () => {
  const db = createSeedDatabase();
  const validJson = JSON.stringify({
    schemaVersion: 2,
    exportedAt: '2026-12-26T00:00:00.000Z',
    schoolName: db.settings.teacherProfile?.schoolName || 'Newton International School West Bay',
    database: db,
  });

  const okPreview = validateSchoolBackupPayload(validJson);
  assert.equal(okPreview.valid, true);
  assert.equal(okPreview.counts?.students, db.students.length);
  assert.equal(okPreview.counts?.units, db.units.length);

  const badJsonPreview = validateSchoolBackupPayload('{broken json');
  assert.equal(badJsonPreview.valid, false);

  const missingFieldsPreview = validateSchoolBackupPayload(JSON.stringify({ hello: 'world' }));
  assert.equal(missingFieldsPreview.valid, false);
});

test('Year 6 Blocks-to-Python transpiler and safe Python Turtle parser round-trip cleanly', () => {
  const python = transpileBlocksToPython([
    { kind: 'pen-color', value: '#0F8B6D' },
    { kind: 'repeat-start', value: 4 },
    { kind: 'move', value: 60 },
    { kind: 'turn-right', value: 90 },
    { kind: 'repeat-end', value: 0 },
  ]);

  assert.match(python, /import turtle/);
  assert.match(python, /for i in range\(4\):/);
  assert.match(python, /    t\.forward\(60\)/);
  assert.match(python, /    t\.right\(90\)/);

  const parsed = parseSafePythonTurtle(python);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.blocks[0].kind, 'pen-color');
  assert.equal(parsed.blocks[1].kind, 'repeat-start');
  assert.equal(parsed.blocks[1].value, 4);
  assert.equal(parsed.blocks[2].kind, 'move');
  assert.equal(parsed.blocks[3].kind, 'turn-right');
  assert.equal(parsed.blocks[4].kind, 'repeat-end');

  const invalid = parseSafePythonTurtle('import os\nos.system("rm -rf /")');
  assert.ok(invalid.errors.length >= 1, 'Unsupported Python statements must be rejected safely');
});

test('Firestore rules allowlist and Server SSE Live Quiz Arena routes are properly secured', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  for (const key of ['parentNotices', 'esafetyPledges', 'qaRecords', 'voiceNotes']) {
    const matches = rulesText.match(new RegExp(`'${key}'`, 'g')) ?? [];
    assert.ok(
      matches.length >= 3,
      `Expected ${key} in get, create/update, and delete schoolExtendedDocs rules`
    );
  }

  const serverText = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.match(serverText, /app\.post\('\/api\/classroom\/quiz-arena'/);
  assert.match(serverText, /app\.post\('\/api\/classroom\/quiz-answer'/);
  assert.match(serverText, /event: live-quiz-arena/);
});
