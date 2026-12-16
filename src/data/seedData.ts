import { getEffectiveTermContext, getScheduleKey, resolveTermSchedule } from './academicCalendar';
import {
  YEAR3_TERM1_LESSONS,
  YEAR3_TERM1_UNITS,
  YEAR4_TERM1_LESSONS,
  YEAR4_TERM1_UNITS,
} from './curriculumTerm1Y3Y4';
import {
  YEAR5_TERM1_LESSONS,
  YEAR5_TERM1_UNITS,
  YEAR6_TERM1_LESSONS,
  YEAR6_TERM1_UNITS,
} from './curriculumTerm1Y5Y6';
import { YEAR3_LESSONS, YEAR3_UNITS } from './curriculumY3';
import { YEAR4_LESSONS, YEAR4_UNITS } from './curriculumY4';
import { YEAR5_LESSONS, YEAR5_UNITS } from './curriculumY5';
import { YEAR6_LESSONS, YEAR6_UNITS } from './curriculumY6';
import { NIS_KS2_STUDENTS } from './nisStudents';
import type {
  AfLDatabase,
  ClassState,
  Lesson,
  ScheduleSettings,
  Student,
  TermId,
  Unit,
  YearGroup,
} from '../types/afl';

/**
 * Four clean sample student accounts (one per KS2 year group) for teacher preview & classroom walkthroughs.
 * Accessible strictly through the authenticated Teacher Panel.
 */
export const SAMPLE_KS2_STUDENTS: Student[] = [
  {
    code: 'S301',
    firstName: 'Nadia',
    lastName: 'Karim',
    displayName: 'Nadia Karim',
    className: '3B',
    yearGroup: 'Year 3',
    active: true,
  },
  {
    code: 'S401',
    firstName: 'Omar',
    lastName: 'Haddad',
    displayName: 'Omar Haddad',
    className: '4B',
    yearGroup: 'Year 4',
    active: true,
  },
  {
    code: 'S501',
    firstName: 'Maya',
    lastName: 'Lin',
    displayName: 'Maya Lin',
    className: '5B',
    yearGroup: 'Year 5',
    active: true,
  },
  {
    code: 'S601',
    firstName: 'Lucas',
    lastName: 'Silva',
    displayName: 'Lucas Silva',
    className: '6B',
    yearGroup: 'Year 6',
    active: true,
  },
];

export const SAMPLE_STUDENT_CODES = new Set(SAMPLE_KS2_STUDENTS.map((s) => s.code));

export const TERM1_SEED_UNITS: Unit[] = [
  ...YEAR3_TERM1_UNITS,
  ...YEAR4_TERM1_UNITS,
  ...YEAR5_TERM1_UNITS,
  ...YEAR6_TERM1_UNITS,
];

export const TERM1_SEED_LESSONS: Lesson[] = [
  ...YEAR3_TERM1_LESSONS,
  ...YEAR4_TERM1_LESSONS,
  ...YEAR5_TERM1_LESSONS,
  ...YEAR6_TERM1_LESSONS,
];

const SEED_UNITS: Unit[] = [
  ...YEAR3_TERM1_UNITS,
  ...YEAR3_UNITS,
  ...YEAR4_TERM1_UNITS,
  ...YEAR4_UNITS,
  ...YEAR5_TERM1_UNITS,
  ...YEAR5_UNITS,
  ...YEAR6_TERM1_UNITS,
  ...YEAR6_UNITS,
];

const SEED_LESSONS: Lesson[] = [
  ...YEAR3_TERM1_LESSONS,
  ...YEAR3_LESSONS,
  ...YEAR4_TERM1_LESSONS,
  ...YEAR4_LESSONS,
  ...YEAR5_TERM1_LESSONS,
  ...YEAR5_LESSONS,
  ...YEAR6_TERM1_LESSONS,
  ...YEAR6_LESSONS,
];

export function buildDefaultWeeklyLessonOrder(units: Unit[], lessons: Lesson[]): Record<string, string[]> {
  const years: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
  const terms: TermId[] = ['Term 1', 'Term 2', 'Term 3'];
  const map: Record<string, string[]> = {};

  for (const yg of years) {
    for (const term of terms) {
      const termUnits = units
        .filter((u) => u.yearGroup === yg && u.term === term)
        .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0));
      const orderedIds: string[] = [];
      for (const u of termUnits) {
        const uLessons = lessons
          .filter((l) => l.unitId === u.id)
          .sort((a, b) => a.lessonNumber - b.lessonNumber);
        orderedIds.push(...uLessons.map((l) => l.id));
      }
      map[getScheduleKey(yg, term)] = orderedIds;
    }
  }
  return map;
}

export function createDefaultScheduleSettings(): ScheduleSettings {
  const base: ScheduleSettings = {
    activeTerm: 'Term 1',
    unlockMode: 'calendar-auto',
    // Null uses the live local date and time automatically against the 2026–2027 academic calendar.
    simulatedDate: null,
    manualUnlockedWeekByTerm: {
      'Year 3::Term 1': 1,
      'Year 4::Term 1': 1,
      'Year 5::Term 1': 1,
      'Year 6::Term 1': 1,
      'Year 3::Term 2': 1,
      'Year 4::Term 2': 1,
      'Year 5::Term 2': 1,
      'Year 6::Term 2': 1,
      'Year 3::Term 3': 1,
      'Year 4::Term 3': 1,
      'Year 5::Term 3': 1,
      'Year 6::Term 3': 1,
    },
    weekOverrides: {},
    weeklyLessonOrder: buildDefaultWeeklyLessonOrder(SEED_UNITS, SEED_LESSONS),
  };

  const { currentTerm } = getEffectiveTermContext(base);
  return {
    ...base,
    activeTerm: currentTerm,
  };
}

export function buildInitialClassStates(
  students: Student[],
  units: Unit[],
  lessons: Lesson[],
  schedule: ScheduleSettings
): ClassState[] {
  const { currentTerm } = getEffectiveTermContext(schedule);
  const seen = new Map<string, YearGroup>();
  for (const s of students) {
    if (!seen.has(s.className)) {
      seen.set(s.className, s.yearGroup);
    }
  }

  const states: ClassState[] = [];
  for (const [className, yearGroup] of seen.entries()) {
    const termUnits = units
      .filter((u) => !u.isArchived && u.yearGroup === yearGroup && u.term === currentTerm)
      .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0));
    const slots = resolveTermSchedule({
      yearGroup,
      term: currentTerm,
      lessons,
      unitIdsForTerm: termUnits.map((u) => u.id),
      schedule,
    });
    const unlockedSlots = slots.filter(
      (slot) => (slot.status === 'current' || slot.status === 'unlocked') && slot.lesson
    );
    const currentSlot =
      slots.find((slot) => slot.status === 'current' && slot.lesson) ??
      unlockedSlots[unlockedSlots.length - 1] ??
      slots.find((slot) => slot.lesson) ??
      null;

    const activeLesson = currentSlot?.lesson ?? null;
    const activeUnitId = activeLesson?.unitId ?? termUnits[0]?.id ?? units[0]?.id ?? '';
    states.push({
      className,
      yearGroup,
      activeUnitId,
      activeLessonId: activeLesson?.id ?? '',
    });
  }

  return states.sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));
}

export function createSeedDatabase(): AfLDatabase {
  const schedule = createDefaultScheduleSettings();
  const allStudents: Student[] = [
    ...SAMPLE_KS2_STUDENTS.map((s) => ({ ...s })),
    ...NIS_KS2_STUDENTS.map((s) => ({ ...s })),
  ];
  const allUnits = SEED_UNITS.map((u) => ({ ...u, wordWall: [...u.wordWall] }));
  const allLessons = SEED_LESSONS.map((l) => ({ ...l }));
  const classStates = buildInitialClassStates(allStudents, allUnits, allLessons, schedule);

  // Start completely fresh: zero pre-populated badges, AfL choices, scores, notes, or assigned aids.
  return {
    students: allStudents,
    units: allUnits,
    lessons: allLessons,
    classStates,
    assessments: [],
    gameScores: [],
    sprintScores: [],
    teacherNotes: [],
    assignedAids: [],
    settings: {
      teacherPin: '1234',
      schedule: {
        ...schedule,
        teacherAwards: [],
      },
    },
  };
}
