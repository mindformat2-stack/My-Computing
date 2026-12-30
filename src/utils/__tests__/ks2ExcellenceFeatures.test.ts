import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BAREFOOT_UNPLUGGED_CARDS,
  BEBRAS_PUZZLES,
  buildParentCertificateHtml,
  buildUkcisInspectionHtml,
  computeUkcisSummary,
  detectTrainingBias,
  evaluateSpreadsheetCell,
  getParentSafeAdjustments,
  KS2_AI_MISSIONS,
  KS2_FLAT_FILE_DATASETS,
  KS2_SPREADSHEET_PRESETS,
  PUPIL_WORRY_OPTIONS,
  resolveUnitCrossCurricularMap,
  trainAndClassifyKs2Ai,
  UKCIS_STRANDS,
} from '../ks2ExcellenceEngine';

test('UKCIS Connected World covers all 8 statutory strands across Years 3–6', () => {
  assert.equal(UKCIS_STRANDS.length, 8);
  const summary = computeUkcisSummary([
    {
      id: 'Year 3::self-image',
      yearGroup: 'Year 3',
      strandId: 'self-image',
      status: 'evidenced',
      baselineConfidencePct: 50,
      endpointConfidencePct: 90,
      updatedBy: 'Lead',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'Year 6::privacy-security',
      yearGroup: 'Year 6',
      strandId: 'privacy-security',
      status: 'taught',
      baselineConfidencePct: 60,
      endpointConfidencePct: 80,
      updatedBy: 'Lead',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ]);
  assert.equal(summary.totalCells, 32);
  assert.equal(summary.taughtOrEvidenced, 2);
  assert.equal(summary.evidenced, 1);
  assert.equal(summary.avgConfidenceGain, 30);

  const html = buildUkcisInspectionHtml([
    {
      id: 'Year 3::self-image',
      yearGroup: 'Year 3',
      strandId: 'self-image',
      status: 'evidenced',
      linkedUnitTitle: '<script>alert(1)</script>Unit 1',
      updatedBy: 'Lead',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ]);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('Safe KS2 Spreadsheet Formula Evaluator computes SUM/AVERAGE/MIN/MAX/COUNT and rejects code injection', () => {
  const preset = KS2_SPREADSHEET_PRESETS[0];
  assert.equal(evaluateSpreadsheetCell('D2', preset.cells).numeric, 42); // 14 * 3
  assert.equal(evaluateSpreadsheetCell('D6', preset.cells).numeric, 196); // 42 + 40 + 50 + 64
  assert.equal(evaluateSpreadsheetCell('D7', preset.cells).numeric, 49); // average

  const customCells: Record<string, string> = {
    A1: '10',
    A2: '20',
    A3: '30',
    B1: '=MIN(A1:A3)',
    B2: '=MAX(A1:A3)',
    B3: '=COUNT(A1:A3)',
    C1: '=C2+1',
    C2: '=C1+1',
    D1: '=10/0',
    E1: '=process.exit(1)',
  };
  assert.equal(evaluateSpreadsheetCell('B1', customCells).numeric, 10);
  assert.equal(evaluateSpreadsheetCell('B2', customCells).numeric, 30);
  assert.equal(evaluateSpreadsheetCell('B3', customCells).numeric, 3);
  assert.equal(evaluateSpreadsheetCell('C1', customCells).display, '#CYCLE!');
  assert.equal(evaluateSpreadsheetCell('D1', customCells).display, '#DIV/0!');
  assert.equal(evaluateSpreadsheetCell('E1', customCells).display, '#ERROR!');
});

test('KS2 AI Trainer classifies starter test cases accurately and detects dataset bias', () => {
  const mission = KS2_AI_MISSIONS[0];
  const balanced = mission.labels.flatMap((l) =>
    l.starterExamples.map((text, idx) => ({ id: `${l.id}_${idx}`, labelId: l.id, text }))
  );
  assert.equal(detectTrainingBias(mission.labels, balanced), null);

  for (const tc of mission.testCases) {
    const res = trainAndClassifyKs2Ai(mission.labels, balanced, tc.prompt);
    assert.equal(res.predictedLabelId, tc.expectedLabelId);
  }

  const skewed = [
    ...balanced.filter((e) => e.labelId === 'paper'),
    { id: 'p4', labelId: 'paper', text: 'notebook paper card' },
    { id: 'p5', labelId: 'paper', text: 'magazine cardboard sheet' },
    { id: 'c1', labelId: 'compost', text: 'apple core' },
  ];
  const biasMsg = detectTrainingBias(mission.labels, skewed);
  assert.ok(biasMsg && biasMsg.includes('Data Bias'));
});

test('Bebras CT puzzle bank, Barefoot unplugged cards, flat-file datasets, and worry categories are well-formed', () => {
  assert.equal(BEBRAS_PUZZLES.length, 12);
  for (const p of BEBRAS_PUZZLES) {
    assert.ok(p.correctIndex >= 0 && p.correctIndex < p.options.length);
  }
  assert.equal(BAREFOOT_UNPLUGGED_CARDS.length, 8);
  assert.ok(KS2_FLAT_FILE_DATASETS.length >= 2);
  assert.ok(PUPIL_WORRY_OPTIONS.length >= 5);
});

test('Cross-curricular resolver & parent-safe SEND/certificate helpers escape HTML and never leak private notes', () => {
  const mapped = resolveUnitCrossCurricularMap(
    {
      id: 'u-1',
      yearGroup: 'Year 5',
      term: 'Term 1',
      title: 'Spreadsheets & Solar System Sensors',
      wordWall: [],
      isArchived: false,
    },
    undefined
  );
  assert.ok(mapped.subjects.includes('maths'));
  assert.ok(mapped.subjects.includes('science'));

  const adjustments = getParentSafeAdjustments(['dyslexia-overlay', 'bilingual-vocab']);
  assert.equal(adjustments.length, 2);
  assert.ok(adjustments[0].ar.length > 0);

  const certHtml = buildParentCertificateHtml({
    studentName: '<b>Amina</b>',
    className: '6A',
    yearGroup: 'Year 6',
    masteryPct: 92,
    greenCount: 18,
    typingBestWpm: 34,
    bebrasSolved: 10,
    esafetyLicensed: true,
  });
  assert.ok(!certHtml.includes('<b>Amina</b>'));
  assert.ok(certHtml.includes('&lt;b&gt;Amina&lt;/b&gt;'));
});

test('firestore.rules allows all 6 new schoolExtendedDocs keys consistently across get, write, and delete', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const expectedKeys = [
    'ukcisRecords',
    'staffCpdLogs',
    'edtechGovernanceRegister',
    'digitalLeaders',
    'bebrasProgress',
    'crossCurricularMaps',
  ];
  const blockStart = rulesText.indexOf('match /schoolExtendedDocs/{docKey}');
  const blockEnd = rulesText.indexOf('match /governanceAuditLogs/{eventId}');
  const extendedBlock = rulesText.slice(blockStart, blockEnd);
  for (const key of expectedKeys) {
    const matches = extendedBlock.match(new RegExp(`'${key}'`, 'g')) ?? [];
    assert.equal(
      matches.length,
      4,
      `Expected '${key}' in get, create, update, and delete allowlists in firestore.rules`
    );
  }
});
