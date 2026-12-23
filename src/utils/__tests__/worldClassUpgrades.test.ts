import assert from 'node:assert/strict';
import test from 'node:test';
import { KS2_TOOL_GUIDES } from '../../data/ks2ToolsLibrary';
import { createSeedDatabase } from '../../data/seedData';
import {
  PRIMM_TRACE_BY_UNIT,
  UNIT_PARSONS_BY_ID,
  getPrimmTraceForUnit,
  getUnitParsonsPuzzle,
} from '../../data/unitParsonsAndTraceBank';
import { buildCurriculumQuestionsForLesson } from '../magicalBirds';
import { runSafeguardingTextCheck } from '../safeguardingFilter';
import { buildFridayParentDigest } from '../teacherAdminExports';

const seedDb = createSeedDatabase();

test('Wave A — Bilingual EN & Arabic pastoral safeguarding flags tier2_dsl_urgent and redacts Qatar QID/email PII', () => {
  const enCheck = runSafeguardingTextCheck('Someone is bullying me and I feel unsafe at home');
  assert.equal(enCheck.flagged, true);
  assert.equal(enCheck.urgentDsl, true);
  assert.equal(enCheck.severity, 'tier2_dsl_urgent');

  const arCheck = runSafeguardingTextCheck('أحد يضربني وأنا خائف في المدرسة');
  assert.equal(arCheck.flagged, true);
  assert.equal(arCheck.urgentDsl, true);
  assert.equal(arCheck.severity, 'tier2_dsl_urgent');

  const piiCheck = runSafeguardingTextCheck('My QID is 29863412345 and email is child@example.com');
  assert.equal(piiCheck.flagged, true);
  assert.equal(piiCheck.severity, 'pii_redacted');
  assert.equal(piiCheck.safeText.includes('29863412345'), false);
  assert.equal(piiCheck.safeText.includes('child@example.com'), false);
  assert.equal(piiCheck.safeText.includes('[ID hidden for safety]'), true);
  assert.equal(piiCheck.safeText.includes('[email hidden for safety]'), true);

  const clean = runSafeguardingTextCheck('How does a REPEAT 4 loop draw a square in Logo?');
  assert.equal(clean.flagged, false);
  assert.equal(clean.urgentDsl, false);
  assert.equal(clean.severity, 'none');
});

test('Wave A — Zero broken j2e.com/data/ links and all KS2 Tools Library unitMatchIds resolve cleanly', () => {
  const validUnitIds = new Set(seedDb.units.map((u) => u.id));
  for (const tool of KS2_TOOL_GUIDES) {
    assert.equal(
      tool.primaryUrl.includes('j2e.com/data/'),
      false,
      `Stale 404 j2e.com/data/ primaryUrl found in tool ${tool.id}`
    );
    assert.equal(
      (tool.secondaryUrl ?? '').includes('j2e.com/data/'),
      false,
      `Stale 404 j2e.com/data/ secondaryUrl found in tool ${tool.id}`
    );
    for (const uid of tool.unitMatchIds ?? []) {
      assert.equal(
        validUnitIds.has(uid),
        true,
        `Unknown unitMatchId "${uid}" on tool ${tool.id}`
      );
    }
  }
});

test('Wave A — Quiz engine prevents Lesson 1 future-lesson spoilers and supports 1-card quickRescue', () => {
  const unit = seedDb.units[0];
  const unitLessons = seedDb.lessons
    .filter((l) => l.unitId === unit.id)
    .sort((a, b) => a.lessonNumber - b.lessonNumber);
  const lesson1 = unitLessons[0];
  const generated = buildCurriculumQuestionsForLesson(lesson1, unit, unitLessons);
  const futureSpoilers = generated.filter((q) => /Remember Lesson [2-6]\?/i.test(q.prompt));
  assert.equal(futureSpoilers.length, 0);

  const singleRescueLesson = {
    ...lesson1,
    homePack: {
      ...(lesson1.homePack ?? {
        bigIdea: 'Test big idea',
        stepByStep: [],
        workedExample: { title: 'Example', walkthrough: 'Step 1', takeaway: 'Key tip' },
        tryAtHome: { title: 'Try', instructions: 'Try', toolName: 'Scratch' },
      }),
      quickRescue: [
        {
          problem: 'My sprite moved off screen',
          fix: 'Use the Go To x:0 y:0 reset block at the start of the script',
        },
      ],
    },
  };
  const withSingleRescue = buildCurriculumQuestionsForLesson(
    singleRescueLesson,
    unit,
    unitLessons
  );
  assert.equal(
    withSingleRescue.some((q) => q.prompt.includes('My sprite moved off screen')),
    true
  );
});

test('Wave C — All 24 KS2 units have bespoke 4-step Parsons puzzles and 5 Y5-Y6 PRIMM Trace Tables exist', () => {
  assert.equal(seedDb.units.length, 24);
  for (const unit of seedDb.units) {
    assert.ok(UNIT_PARSONS_BY_ID[unit.id], `Missing Parsons puzzle for unit ${unit.id}`);
    const puzzle = getUnitParsonsPuzzle(unit, unit.yearGroup);
    assert.equal(puzzle.ordered.length, 4);
    assert.ok(puzzle.title.length > 4);
  }

  const traceIds = Object.keys(PRIMM_TRACE_BY_UNIT);
  assert.ok(traceIds.length >= 5);
  for (const id of traceIds) {
    const trace = getPrimmTraceForUnit(id);
    assert.ok(trace);
    assert.ok(trace.codeLines.length >= 3);
    assert.ok(trace.options.length >= 3);
  }
});

test('Wave C — Friday Parent Digest supports dynamic teacherName and Arabic RTL bilingual mode', () => {
  const unit = seedDb.units[0];
  const digest = buildFridayParentDigest({
    unit,
    classLabel: '3A',
    teacherName: 'Ms. Sarah Al-Mansoor',
    includeArabic: true,
  });
  assert.equal(digest.plainText.includes('Ms. Sarah Al-Mansoor'), true);
  assert.equal(digest.plainText.includes('ملخص الحوسبة الأسبوعي'), true);
  assert.equal(digest.richHtml.includes('dir="rtl"'), true);
  assert.equal(digest.richHtml.includes('Ms. Sarah Al-Mansoor'), true);
});
