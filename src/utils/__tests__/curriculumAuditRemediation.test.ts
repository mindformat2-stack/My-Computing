import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { ACADEMIC_CALENDAR_WEEKS } from '../../data/academicCalendar';
import { lookupArabicComputingTerm } from '../../data/arabicComputingGlossary';
import {
  getComputingToolForLesson,
  KS2_TOOL_BY_ID,
} from '../../data/ks2ToolsLibrary';
import { createSeedDatabase } from '../../data/seedData';
import type { BugQuestion, SequenceQuestion } from '../../types/afl';
import { shuffleQuestionOptionsDeterministic } from '../answerShuffle';
import { getOnlineSafetyThread } from '../awardsAndLabHelpers';
import {
  computeDfeCoverageMatrix,
  UNIT_DFE_STATUTORY_MAP,
} from '../interventionAndCoverageEngine';
import { buildUnitPreBaselineQuestions } from '../pedagogyUpgradesEngine';
import { runSafeguardingTextCheck } from '../safeguardingFilter';
import { createDefaultBellSchedule } from '../schoolTimetableEngine';

describe('Line-by-Line Curriculum Audit Remediation (2026–2027)', () => {
  const db = createSeedDatabase();

  it('WS1: Enforces 2026–2027 Newton Group calendar labels and 7-period Normal <-> Ramadan parity', () => {
    const tt = createDefaultBellSchedule();
    const normalTeaching = tt.normalPeriods.filter((p) => p.kind === 'lesson');
    const ramadanTeaching = tt.ramadanPeriods.filter((p) => p.kind === 'lesson');

    assert.equal(normalTeaching.length, 7, 'Normal timetable should have 7 teaching periods');
    assert.equal(ramadanTeaching.length, 7, 'Ramadan timetable should have 7 teaching periods');
    assert.equal(tt.ramadanStartDate, '2027-02-07');
    assert.equal(tt.ramadanEndDate, '2027-03-06');

    const extendedT1 = ACADEMIC_CALENDAR_WEEKS.filter(
      (w) => w.term === 'Term 1' && w.teachingDays === 10
    );
    assert.ok(extendedT1.length >= 3, 'Expected 2-week Term 1 extended blocks to carry teachingDays: 10');
    for (const w of extendedT1) {
      assert.ok(w.pacingGuidance && w.pacingGuidance.length > 15, `Missing pacingGuidance on ${w.id}`);
    }

    const calendarNotes = ACADEMIC_CALENDAR_WEEKS.map((w) => w.specialEvent ?? '').join(' | ');
    assert.match(calendarNotes, /Qatar National Sports Day/);
    assert.match(calendarNotes, /Eid Al Fitr/);
    assert.match(calendarNotes, /Eid Al Adha/);

    const excellenceSrc = fs.readFileSync(path.resolve('src/utils/ks2ExcellenceEngine.ts'), 'utf8');
    assert.doesNotMatch(excellenceSrc, /2025–2026|2025-2026/);
  });

  it('WS2: Zero duplicate sequence/bug check-in prompts across all 144 lessons and zero computer-code programme misuses', () => {
    const seenPrompts = new Map<string, string>();
    const duplicates: string[] = [];

    for (const lesson of db.lessons) {
      if (lesson.gameType === 'sequence') {
        for (const item of lesson.gameData as SequenceQuestion[]) {
          const key = `seq:${item.prompt.trim().toLowerCase()}`;
          if (seenPrompts.has(key)) {
            duplicates.push(`${lesson.id} duplicates ${seenPrompts.get(key)}: ${item.prompt}`);
          } else {
            seenPrompts.set(key, lesson.id);
          }
        }
      }
      if (lesson.gameType === 'bug') {
        for (const item of lesson.gameData as BugQuestion[]) {
          const key = `bug:${item.prompt.trim().toLowerCase()}`;
          if (seenPrompts.has(key)) {
            duplicates.push(`${lesson.id} duplicates ${seenPrompts.get(key)}: ${item.prompt}`);
          } else {
            seenPrompts.set(key, lesson.id);
          }
        }
      }
    }
    assert.deepEqual(duplicates, [], `Unexpected duplicate prompts found:\n${duplicates.join('\n')}`);

    // Verify zero computer-code "programme" / "programmes" misuses in curriculum text
    const badSpellingHits: string[] = [];
    const badProgrammeRe = /\bprogrammes?\b/i;
    for (const unit of db.units) {
      const unitBlob = [
        unit.title,
        ...unit.wordWall.map((w) => `${w.term} ${w.definition}`),
      ].join(' ');
      if (badProgrammeRe.test(unitBlob)) badSpellingHits.push(`unit:${unit.id}`);
    }
    for (const lesson of db.lessons) {
      const lessonBlob = JSON.stringify({
        title: lesson.title,
        learningObjective: lesson.learningObjective,
        objectives: lesson.objectives,
        gameData: lesson.gameData,
        exceedingChallenge: lesson.exceedingChallenge,
        quickTip: lesson.quickTip,
        homePack: lesson.homePack,
        teachingAids: lesson.teachingAids,
      });
      if (badProgrammeRe.test(lessonBlob)) badSpellingHits.push(`lesson:${lesson.id}`);
    }
    assert.deepEqual(badSpellingHits, [], `Found 'programme' spelling errors in: ${badSpellingHits.join(', ')}`);

    // Upper KS2 AI Literacy & synthetic media verification threads exist across Years 4-6
    assert.match(getOnlineSafetyThread('Creating Media', 'Year 4'), /AI-altered/i);
    assert.match(getOnlineSafetyThread('Computing Systems & Networks', 'Year 5'), /AI/i);
    assert.match(getOnlineSafetyThread('Computing Systems & Networks', 'Year 6'), /AI-generated/i);
  });

  it('WS3: Projector & Pre-Unit Baseline options shuffle cleanly and Exam Generator defaults to practical policy', () => {
    const slotCounts = new Map<number, number>();
    for (const lesson of db.lessons) {
      const shuffled = shuffleQuestionOptionsDeterministic(
        lesson.exceedingChallenge.options,
        lesson.exceedingChallenge.correctIndex,
        `projector-exceeding:${lesson.id}`
      );
      assert.equal(shuffled.options.length, lesson.exceedingChallenge.options.length);
      assert.equal(
        shuffled.options[shuffled.correctIndex],
        lesson.exceedingChallenge.options[lesson.exceedingChallenge.correctIndex]
      );
      slotCounts.set(shuffled.correctIndex, (slotCounts.get(shuffled.correctIndex) ?? 0) + 1);
    }
    // Must distribute across at least 3 distinct answer slots (never 100% Option A)
    assert.ok(slotCounts.size >= 3, `Expected >= 3 answer slots, got ${slotCounts.size}`);
    assert.ok((slotCounts.get(0) ?? 0) < db.lessons.length * 0.55);

    // Pre-Unit baseline also distributes answers across slots
    const preSlots = new Set<number>();
    for (const unit of db.units) {
      const unitLessons = db.lessons.filter((l) => l.unitId === unit.id);
      const picks = buildUnitPreBaselineQuestions(unit, unitLessons);
      for (const p of picks) preSlots.add(p.correctIndex);
    }
    assert.ok(preSlots.size >= 3, 'Pre-Unit baseline answers should span multiple option positions');

    const projectorSrc = fs.readFileSync(
      path.resolve('src/components/teacher/ProjectorLessonResourcesPanel.tsx'),
      'utf8'
    );
    assert.match(projectorSrc, /shuffleQuestionOptionsDeterministic/);

    const examTabSrc = fs.readFileSync(
      path.resolve('src/components/teacher/ExamGeneratorTab.tsx'),
      'utf8'
    );
    assert.match(examTabSrc, /useState<'theoretical' \| 'practical' \| 'combined'>\('practical'\)/);
  });

  it('WS4: DfE KS2 statutory matrix uses authoritative 24-unit mapping without coverage inflation', () => {
    assert.equal(Object.keys(UNIT_DFE_STATUTORY_MAP).length, 24);
    const matrix = computeDfeCoverageMatrix(db);
    assert.equal(matrix.length, 7);
    for (const row of matrix) {
      assert.equal(row.status, 'covered', `${row.statement.code} should be covered`);
    }

    const networksRow = matrix.find((r) => r.statement.code === 'DfE-KS2-4')!;
    const allNetworkUnits = Object.values(networksRow.byYear).flat();
    assert.equal(allNetworkUnits.length, 4, 'Exactly 4 KS2 Networking units (1 per year)');
    assert.ok(
      !allNetworkUnits.some((t) => /Animation|3D Modelling|Vector|Spreadsheet/i.test(t)),
      'Non-networking media/data units must not inflate DfE-KS2-4 Networks coverage'
    );

    const progFlowRow = matrix.find((r) => r.statement.code === 'DfE-KS2-2')!;
    const allProgFlowUnits = Object.values(progFlowRow.byYear).flat();
    assert.ok(
      !allProgFlowUnits.some((t) => /Animation|3D Modelling|Vector|Desktop Publishing/i.test(t)),
      'Non-programming media units must not inflate DfE-KS2-2 coverage'
    );
  });

  it('WS5: 100% of 192 Word Wall terms resolve accurately in Arabic and safeguarding exempts binary & dates', () => {
    const missing: string[] = [];
    for (const unit of db.units) {
      for (const word of unit.wordWall) {
        const hit = lookupArabicComputingTerm(word.term);
        if (!hit) {
          missing.push(`${unit.id}:${word.term}`);
        }
      }
    }
    assert.deepEqual(missing, [], `Missing Arabic glossary entries: ${missing.join(', ')}`);

    // Specific previously-broken terms now resolve with exact distinctions
    assert.equal(lookupArabicComputingTerm('Data')?.arabic, 'البيانات');
    assert.equal(lookupArabicComputingTerm('Wireframe')?.arabic, 'مخطط هيكلي للصفحة');
    assert.equal(lookupArabicComputingTerm('Network Switch')?.arabic, 'المبدّل الشبكي');
    assert.notEqual(
      lookupArabicComputingTerm('Count-Controlled Loop')?.arabic,
      lookupArabicComputingTerm('Infinite Loop')?.arabic
    );
    assert.notEqual(
      lookupArabicComputingTerm('Set Variable')?.arabic,
      lookupArabicComputingTerm('Change Variable')?.arabic
    );
    assert.notEqual(
      lookupArabicComputingTerm('Branching Database')?.arabic,
      lookupArabicComputingTerm('Flat-File Database')?.arabic
    );

    // Safeguarding filter exemptions & protections
    const binaryCheck = runSafeguardingTextCheck('Today I decoded 01001001 and 1010 1100 in binary!');
    assert.equal(binaryCheck.flagged, false, 'Binary numbers must not trigger phone PII redaction');
    assert.ok(binaryCheck.safeText.includes('01001001'));

    const dateCheck = runSafeguardingTextCheck('Our project starts on 2026-09-06 for 2026-2027.');
    assert.equal(dateCheck.flagged, false, 'ISO dates and academic years must not trigger phone PII redaction');
    assert.ok(dateCheck.safeText.includes('2026-09-06'));

    const qatarPhoneCheck = runSafeguardingTextCheck('Call my dad at +974 5512 3456 please');
    assert.equal(qatarPhoneCheck.flagged, true);
    assert.equal(qatarPhoneCheck.severity, 'pii_redacted');
    assert.ok(!qatarPhoneCheck.safeText.includes('5512'));

    const qidCheck = runSafeguardingTextCheck('My QID is 30912345678');
    assert.equal(qidCheck.flagged, true);
    assert.ok(qidCheck.safeText.includes('[ID hidden for safety]'));

    const gulfArabicCheck = runSafeguardingTextCheck('حد يضربني وخايف في البيت');
    assert.equal(gulfArabicCheck.urgentDsl, true);
    assert.equal(gulfArabicCheck.severity, 'tier2_dsl_urgent');
  });

  it('WS6: All 24 KS2 units map to a Tool Guide (including Scratch 3.0) with aligned reference URLs', () => {
    for (const unit of db.units) {
      const sampleLesson = db.lessons.find((l) => l.unitId === unit.id)!;
      const guide = getComputingToolForLesson(sampleLesson, unit);
      assert.ok(guide, `Unit ${unit.id} (${unit.title}) must resolve to a KS2 Tool Guide`);
    }

    assert.equal(KS2_TOOL_BY_ID['scratch-3'].unitMatchIds.length, 5);
    assert.match(KS2_TOOL_BY_ID['network-explorer'].secondaryUrl ?? '', /bbc\.co\.uk\/bitesize/);
    assert.match(KS2_TOOL_BY_ID['crumble-selection'].secondaryUrl ?? '', /redfernelectronics\.co\.uk\/crumble/);
  });
});
