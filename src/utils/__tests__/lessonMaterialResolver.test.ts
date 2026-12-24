import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getEffectiveTermContext,
  resolveTermSchedule,
} from '../../data/academicCalendar';
import { createSeedDatabase } from '../../data/seedData';
import { sortUnitsForTerm } from '../classroomGovernance';
import {
  getLessonScopedWordWall,
  resolveUnitSimulator,
  type UnitSimulatorId,
} from '../lessonMaterialResolver';

const EXPECTED_SIMULATOR_BY_UNIT: Record<string, UnitSimulatorId> = {
  'y3-u1-connecting': 'systems-ipo-network',
  'y3-u2-animation': 'media-stop-frame',
  'y3-u3-sequencing': 'prog-scratch-music',
  'y3-u4-branching': 'data-branching-tree',
  'y3-u5-dtp': 'media-desktop-publishing',
  'y3-u6-events': 'prog-events-maze',
  'y4-u1-internet': 'systems-internet-trust',
  'y4-u2-audio': 'media-audio-podcast',
  'y4-u3-logo': 'prog-logo-turtle',
  'y4-u4-datalogging': 'data-logger',
  'y4-u5-photo': 'media-photo-editor',
  'y4-u6-rep-games': 'prog-loop-game',
  'y5-u1-systems': 'systems-search-engine',
  'y5-u2-video': 'media-video-storyboard',
  'y5-u3-physical': 'prog-crumble-physical',
  'y5-u4-flatfile': 'data-flatfile-db',
  'y5-u5-vector': 'media-vector-canvas',
  'y5-u6-quizzes': 'prog-selection-quiz',
  'y6-u1-communication': 'systems-packet-reassembly',
  'y6-u2-webpage': 'media-webpage-html',
  'y6-u3-variables': 'prog-variables-game',
  'y6-u4-spreadsheets': 'data-spreadsheet-formula',
  'y6-u5-3dmodelling': 'media-3d-cad',
  'y6-u6-sensing': 'prog-microbit-sensing',
};

test('every seeded KS2 unit resolves to its exact expected simulator with zero cross-topic leakage', () => {
  const db = createSeedDatabase();
  assert.equal(db.units.length, 24);

  for (const unit of db.units) {
    const unitLessons = db.lessons.filter((l) => l.unitId === unit.id);
    assert.ok(unitLessons.length > 0, `Expected lessons for ${unit.id}`);
    const expected = EXPECTED_SIMULATOR_BY_UNIT[unit.id];
    assert.ok(expected, `Missing expected simulator mapping for ${unit.id}`);

    for (const lesson of unitLessons) {
      const resolved = resolveUnitSimulator(unit, lesson);
      assert.equal(
        resolved.simulatorId,
        expected,
        `Unit ${unit.id} lesson ${lesson.id} resolved to ${resolved.simulatorId} instead of ${expected}`
      );
    }
  }
});

test('getLessonScopedWordWall returns focused terms from the active unit for every lesson', () => {
  const db = createSeedDatabase();
  for (const unit of db.units) {
    const unitLessons = db.lessons.filter((l) => l.unitId === unit.id);
    for (const lesson of unitLessons) {
      const scoped = getLessonScopedWordWall(unit, lesson);
      assert.ok(scoped.length > 0, `Expected scoped vocabulary for ${lesson.id}`);
      for (const entry of scoped) {
        assert.ok(
          unit.wordWall.some((w) => w.term === entry.term),
          `Term "${entry.term}" must belong to unit ${unit.id}`
        );
      }
    }
  }
});

test('Official Newton Group 2026–2027 MTP/STP calendar maps Term 1 Week 1 to Unit 1 Lesson 1 with zero Jan 1–3 Term 2 lockout gap', () => {
  const db = createSeedDatabase();
  const baseSchedule = { ...db.settings.schedule, unlockMode: 'calendar-auto' as const, simulatedDate: null };

  // Start of Term 1: Sunday 30 August 2026 -> Year 3 Unit 1 Lesson 1 (Connecting Computers)
  const term1Start = getEffectiveTermContext({ ...baseSchedule, simulatedDate: '2026-08-30' });
  assert.equal(term1Start.currentTerm, 'Term 1');
  const y3Term1Units = sortUnitsForTerm(db.units, 'Year 3', 'Term 1');
  assert.equal(y3Term1Units[0]?.id, 'y3-u1-connecting');
  const t1Slots = resolveTermSchedule({
    yearGroup: 'Year 3',
    term: 'Term 1',
    lessons: db.lessons,
    unitIdsForTerm: y3Term1Units.map((u) => u.id),
    schedule: { ...baseSchedule, simulatedDate: '2026-08-30' },
  });
  const currentT1 = t1Slots.find((s) => s.status === 'current');
  assert.equal(currentT1?.week.id, 'T1-W01');
  assert.equal(currentT1?.lesson?.id, 'y3-u1-l1');
  assert.equal(currentT1?.lesson?.title, 'How Does a Digital Device Work?');

  // Winter Break (24 Dec 2026 & 2 Jan 2027 before Mon 4 Jan): stays in Term 1 with unlocked lessons (no locked Term 2 screen)
  assert.equal(getEffectiveTermContext({ ...baseSchedule, simulatedDate: '2026-12-24' }).currentTerm, 'Term 1');
  assert.equal(getEffectiveTermContext({ ...baseSchedule, simulatedDate: '2027-01-02' }).currentTerm, 'Term 1');

  // Start of Term 2: Monday 4 January 2027 -> Term 2 Week 1 immediately unlocked (Unit 3 · Sequencing Sounds L1)
  const term2Start = getEffectiveTermContext({ ...baseSchedule, simulatedDate: '2027-01-04' });
  assert.equal(term2Start.currentTerm, 'Term 2');
  const y3Term2Units = sortUnitsForTerm(db.units, 'Year 3', 'Term 2');
  assert.equal(y3Term2Units[0]?.id, 'y3-u3-sequencing');
  const t2Slots = resolveTermSchedule({
    yearGroup: 'Year 3',
    term: 'Term 2',
    lessons: db.lessons,
    unitIdsForTerm: y3Term2Units.map((u) => u.id),
    schedule: { ...baseSchedule, simulatedDate: '2027-01-04' },
  });
  const currentT2 = t2Slots.find((s) => s.status === 'current');
  assert.equal(currentT2?.week.id, 'T2-W01');
  assert.equal(currentT2?.lesson?.id, 'y3-u3-l1');
});
