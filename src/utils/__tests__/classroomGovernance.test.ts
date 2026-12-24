import assert from 'node:assert/strict';
import test from 'node:test';
import type { HomeModeSettings, PushedFocusSignal, Student, Unit } from '../../types/afl';
import {
  buildDefaultClassPromotionRules,
  computeFocusSignalExpiry,
  isFocusSignalVisibleToPupil,
  parseStudentTransferCsv,
  resolveEffectiveOutOfHoursAccess,
  sortAllUnitsForYear,
  sortUnitsForTerm,
} from '../classroomGovernance';

test('Focus Signal suppresses Eyes on the Board at home unless allowAtHome is true and auto-clears at expiry', () => {
  const baseNow = new Date('2026-10-12T08:00:00.000Z');
  const activeSignal: PushedFocusSignal = {
    mode: 'eyes-front',
    pushedAt: '2026-10-12T07:55:00.000Z',
    expiresAt: '2026-10-12T08:30:00.000Z',
    allowAtHome: false,
  };

  assert.equal(
    isFocusSignalVisibleToPupil({
      signal: activeSignal,
      className: '4A',
      isHomeMode: false,
      inSchoolHours: true,
      nowDate: baseNow,
    }),
    true
  );

  // Suppressed at home / out of hours by default
  assert.equal(
    isFocusSignalVisibleToPupil({
      signal: activeSignal,
      className: '4A',
      isHomeMode: true,
      inSchoolHours: false,
      nowDate: baseNow,
    }),
    false
  );

  // Shown at home only if explicitly opted in
  assert.equal(
    isFocusSignalVisibleToPupil({
      signal: { ...activeSignal, allowAtHome: true },
      className: '4A',
      isHomeMode: true,
      inSchoolHours: false,
      nowDate: baseNow,
    }),
    true
  );

  // Auto-clears once lesson-end expiry passes
  assert.equal(
    isFocusSignalVisibleToPupil({
      signal: activeSignal,
      className: '4A',
      isHomeMode: false,
      inSchoolHours: true,
      nowDate: new Date('2026-10-12T08:35:00.000Z'),
    }),
    false
  );

  // Class scoping respected
  const scoped: PushedFocusSignal = { ...activeSignal, className: '5B' };
  assert.equal(
    isFocusSignalVisibleToPupil({
      signal: scoped,
      className: '4A',
      isHomeMode: false,
      inSchoolHours: true,
      nowDate: baseNow,
    }),
    false
  );
  assert.equal(
    isFocusSignalVisibleToPupil({
      signal: scoped,
      className: '5B',
      isHomeMode: false,
      inSchoolHours: true,
      nowDate: baseNow,
    }),
    true
  );

  const expIso = computeFocusSignalExpiry(undefined, baseNow, 40);
  assert.ok(new Date(expIso).getTime() > baseNow.getTime());
});

test('Out-of-hours access resolves global independent-only default and per-class Full Lesson Pack override', () => {
  const settings: HomeModeSettings = {
    autoAfterSchoolHours: true,
    forceHomeMode: false,
    requireESafetyPledge: true,
    pauseSocialTradingAtHome: true,
    showParentTipCard: true,
    outOfHoursMode: 'independent-only',
    classOutOfHoursOverrides: {
      '6A': 'full-lesson-pack',
      '4B': 'independent-only',
    },
  };

  const inSchool = resolveEffectiveOutOfHoursAccess({
    homeModeSettings: settings,
    className: '4A',
    inSchoolHours: true,
  });
  assert.equal(inSchool.isOutOfHours, false);
  assert.equal(inSchool.effectiveMode, 'school-live');
  assert.equal(inSchool.restrictToCurrentLesson, false);

  const afterSchoolDefault = resolveEffectiveOutOfHoursAccess({
    homeModeSettings: settings,
    className: '4A',
    inSchoolHours: false,
  });
  assert.equal(afterSchoolDefault.isOutOfHours, true);
  assert.equal(afterSchoolDefault.effectiveMode, 'independent-only');
  assert.equal(afterSchoolDefault.restrictToCurrentLesson, true);

  const afterSchoolOverride = resolveEffectiveOutOfHoursAccess({
    homeModeSettings: settings,
    className: '6A',
    inSchoolHours: false,
  });
  assert.equal(afterSchoolOverride.isOutOfHours, true);
  assert.equal(afterSchoolOverride.effectiveMode, 'full-lesson-pack');
  assert.equal(afterSchoolOverride.restrictToCurrentLesson, false);
  assert.equal(afterSchoolOverride.source, 'class-override');
});

test('Unit displayOrder sorting, bulk CSV transfer parsing, and whole-class promotion rules work deterministically', () => {
  const units: Unit[] = [
    {
      id: 'u1',
      yearGroup: 'Year 4',
      term: 'Term 1',
      unitNumber: 1,
      displayOrder: 2,
      title: 'Unit A',
      wordWall: [],
      isArchived: false,
    },
    {
      id: 'u2',
      yearGroup: 'Year 4',
      term: 'Term 1',
      unitNumber: 2,
      displayOrder: 1,
      title: 'Unit B',
      wordWall: [],
      isArchived: false,
    },
    {
      id: 'u3',
      yearGroup: 'Year 4',
      term: 'Term 2',
      unitNumber: 3,
      displayOrder: 1,
      title: 'Unit C',
      wordWall: [],
      isArchived: false,
    },
  ];

  assert.deepEqual(
    sortUnitsForTerm(units, 'Year 4', 'Term 1').map((u) => u.id),
    ['u2', 'u1']
  );
  assert.deepEqual(
    sortAllUnitsForYear(units, 'Year 4').map((u) => u.id),
    ['u2', 'u1', 'u3']
  );

  const existingStudents: Student[] = [
    {
      code: 'W01001',
      firstName: 'Amina',
      lastName: 'Ali',
      displayName: 'Amina Ali',
      className: '3A',
      yearGroup: 'Year 3',
      active: true,
    },
    {
      code: 'W02001',
      firstName: 'Omar',
      lastName: 'Hassan',
      displayName: 'Omar Hassan',
      className: '6B',
      yearGroup: 'Year 6',
      active: true,
    },
  ];

  const csv = [
    'code,firstName,lastName,className,yearGroup,houseTeam',
    'W01001,Amina,Ali,3B,Year 3,Bell',
    ',Lina,Noor,4A,Year 4,Curie',
  ].join('\n');

  const { rows, errors } = parseStudentTransferCsv(csv, existingStudents);
  assert.equal(errors.length, 0);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].action, 'transfer');
  assert.equal(rows[0].previousClassName, '3A');
  assert.equal(rows[0].className, '3B');
  assert.equal(rows[1].action, 'add');
  assert.equal(rows[1].houseTeam, 'Curie');

  const rules = buildDefaultClassPromotionRules(existingStudents);
  const r3 = rules.find((r) => r.sourceClassName === '3A');
  const r6 = rules.find((r) => r.sourceClassName === '6B');
  assert.equal(r3?.targetYearGroup, 'Year 4');
  assert.equal(r3?.targetClassName, '4A');
  assert.equal(r6?.targetYearGroup, 'Archive');
});
