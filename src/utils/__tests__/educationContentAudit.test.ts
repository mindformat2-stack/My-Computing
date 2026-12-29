import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ARABIC_COMPUTING_GLOSSARY,
  lookupArabicComputingTerm,
} from '../../data/arabicComputingGlossary';
import { createSeedDatabase } from '../../data/seedData';
import {
  PRIMM_TRACE_BY_UNIT,
  UNIT_PARSONS_BY_ID,
} from '../../data/unitParsonsAndTraceBank';
import { generateExamPaper } from '../examGeneratorEngine';
import { TYPING_DRILLS } from '../finalEightFeaturesEngine';
import {
  KS2_FLAT_FILE_DATASETS,
  KS2_SPREADSHEET_PRESETS,
} from '../ks2ExcellenceEngine';
import { getBilingualFamilyMission } from '../unitFamilyMissions';

describe('Education Content Specialist 4-Phase Quality Verification', () => {
  const db = createSeedDatabase();

  it('Phase 1: Shuffles options in Bebras, ComputingSprint, and Bug Journal', () => {
    const bebrasSrc = fs.readFileSync(
      path.resolve('src/components/pupil/Ks2BebrasAndUnpluggedHub.tsx'),
      'utf8'
    );
    const sprintSrc = fs.readFileSync(
      path.resolve('src/components/pupil/ComputingSprint.tsx'),
      'utf8'
    );
    const journalSrc = fs.readFileSync(
      path.resolve('src/components/pupil/PupilLabStarterAndBugJournal.tsx'),
      'utf8'
    );
    assert.match(bebrasSrc, /shuffleQuestionOptions/);
    assert.match(sprintSrc, /shuffleQuestionOptions/);
    assert.match(journalSrc, /shuffleQuestionOptions/);
  });

  it('Phase 1 & 3: All 24 Parsons puzzles have uniform neutral styling, zero step-number leaks, and Y5-Y6 distractors', () => {
    const unitIds = db.units.map((u) => u.id);
    assert.equal(unitIds.length, 24);
    for (const unit of db.units) {
      const puzzle = UNIT_PARSONS_BY_ID[unit.id];
      assert.ok(puzzle, `Missing Parsons puzzle for ${unit.id}`);
      const tones = new Set(puzzle.ordered.map((s) => s.tone));
      assert.equal(tones.size, 1, `Parsons ${unit.id} must not leak order via distinct colours`);
      for (const step of puzzle.ordered) {
        assert.ok(
          !/^\d+\./.test(step.label.trim()),
          `Parsons ${unit.id} leaks step number in "${step.label}"`
        );
      }
      if (unit.yearGroup === 'Year 5' || unit.yearGroup === 'Year 6') {
        assert.ok(
          puzzle.distractor?.isDistractor,
          `Upper KS2 Parsons ${unit.id} must include a distractor block`
        );
      }
    }
  });

  it('Phase 2: 100% of all 192 Word Wall terms match Arabic glossary and 24 units have unique bilingual Family Missions', () => {
    assert.ok(ARABIC_COMPUTING_GLOSSARY.length >= 170);
    for (const unit of db.units) {
      for (const item of unit.wordWall) {
        const hit = lookupArabicComputingTerm(item.term);
        assert.ok(hit, `Missing Arabic glossary match for "${item.term}" in ${unit.id}`);
      }
      const mission = getBilingualFamilyMission(unit);
      for (const kw of mission.keywords) {
        assert.notEqual(
          kw.ar,
          'مصطلح حوسبي',
          `Generic Arabic placeholder leaked for "${kw.en}" in ${unit.id}`
        );
      }
    }
    const uniqueMissionTitles = new Set(
      db.units.map((u) => getBilingualFamilyMission(u).titleEn)
    );
    assert.equal(uniqueMissionTitles.size, 24, 'All 24 units should have distinct Family Missions');
  });

  it('Phase 3: All 24 units have PRIMM traces, Y6 U6 matches step counter, and Y3 Big Idea readability <= 14 wps', () => {
    for (const unit of db.units) {
      const trace = PRIMM_TRACE_BY_UNIT[unit.id];
      assert.ok(trace, `Missing PRIMM trace for ${unit.id}`);
      assert.equal(trace.options.length, 4);
    }
    assert.match(PRIMM_TRACE_BY_UNIT['y6-u6-sensing'].title, /Step Counter/i);

    const y3Lessons = db.lessons.filter((l) => l.id.startsWith('y3-'));
    assert.equal(y3Lessons.length, 36);
    const totalWords = y3Lessons.reduce(
      (sum, l) => sum + (l.homePack?.bigIdea ?? '').split(/\s+/).filter(Boolean).length,
      0
    );
    const totalSentences = y3Lessons.reduce(
      (sum, l) =>
        sum +
        (l.homePack?.bigIdea ?? '')
          .split(/[.!?]+/)
          .filter((s) => s.trim().length > 0).length,
      0
    );
    const avgWps = totalWords / totalSentences;
    assert.ok(avgWps <= 14, `Expected Year 3 avg words/sentence <= 14, got ${avgWps.toFixed(1)}`);
  });

  it('Phase 3 & 4: Every lesson has >=2 game items, 4-option Exceeding Challenge, and a Visual Preview', () => {
    assert.equal(db.lessons.length, 144);
    for (const l of db.lessons) {
      assert.ok(l.gameData.length >= 2, `Lesson ${l.id} has fewer than 2 game items`);
      assert.equal(
        l.exceedingChallenge.options.length,
        4,
        `Lesson ${l.id} Exceeding Challenge must have 4 options`
      );
      assert.ok(l.visualPreview, `Lesson ${l.id} is missing a visualPreview`);
    }
  });

  it('Phase 4: Term 1/2/3 exams generate distinct E-Safety scenarios; Typing, Datasets & Spreadsheets expanded', () => {
    const t1 = generateExamPaper({
      db,
      yearGroup: 'Year 5',
      scope: 'term',
      term: 'Term 1',
      examType: 'theoretical',
      tier: 'core',
      createdBy: 'Test',
    });
    const t2 = generateExamPaper({
      db,
      yearGroup: 'Year 5',
      scope: 'term',
      term: 'Term 2',
      examType: 'theoretical',
      tier: 'core',
      createdBy: 'Test',
    });
    const t3 = generateExamPaper({
      db,
      yearGroup: 'Year 5',
      scope: 'term',
      term: 'Term 3',
      examType: 'theoretical',
      tier: 'core',
      createdBy: 'Test',
    });
    const prompts = new Set([
      t1.theoreticalQuestions.find((q) => q.section === 'scenario')?.prompt,
      t2.theoreticalQuestions.find((q) => q.section === 'scenario')?.prompt,
      t3.theoreticalQuestions.find((q) => q.section === 'scenario')?.prompt,
    ]);
    assert.equal(prompts.size, 3, 'Term 1, Term 2, and Term 3 exams must have distinct E-Safety scenarios');

    assert.equal(TYPING_DRILLS.length, 16);
    assert.equal(KS2_FLAT_FILE_DATASETS.length, 4);
    assert.equal(KS2_SPREADSHEET_PRESETS.length, 4);
  });
});
