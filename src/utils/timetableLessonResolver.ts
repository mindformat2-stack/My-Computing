import { getEffectiveTermContext, resolveTermSchedule } from '../data/academicCalendar';
import type {
  AfLDatabase,
  Lesson,
  SchoolBellSchedule,
  SchoolWeekday,
  TeacherTimetable,
  TimetablePeriod,
  TimetableSlot,
  Unit,
  YearGroup,
} from '../types/afl';
import {
  getActivePeriods,
  getEffectiveBellSchedule,
  getLivePeriodStatus,
  getQatarClockParts,
  parseTimeToSeconds,
  SCHOOL_WEEKDAYS,
  type LivePeriodStatus,
} from './schoolTimetableEngine';

export interface ScheduledTimetableEntry {
  day: SchoolWeekday;
  isToday: boolean;
  period: TimetablePeriod;
  slot: TimetableSlot;
}

export interface ResolvedClassLessonInfo {
  className: string;
  yearGroup: YearGroup | null;
  term: string;
  weekLabel: string | null;
  dateRangeLabel: string | null;
  unit: Unit | null;
  lesson: Lesson | null;
  source: 'forced-class' | 'forced-year' | 'class-state' | 'calendar' | 'fallback';
}

export interface LiveRoomTimetableState {
  timetable: TeacherTimetable | undefined;
  hasTimetableSlots: boolean;
  livePeriod: LivePeriodStatus;
  status: 'live' | 'break-or-free' | 'upcoming-today' | 'next-day' | 'unconfigured';
  liveClassSlot: (ScheduledTimetableEntry & { remainingMin: number }) | null;
  nextClassSlot: ScheduledTimetableEntry | null;
  timetableSuggestedClass: string | null;
  selectedClassLesson: ResolvedClassLessonInfo | null;
  timetableClassLesson: ResolvedClassLessonInfo | null;
}

function inferYearGroupFromClassName(className: string): YearGroup | null {
  const trimmed = className.trim();
  if (trimmed.startsWith('3')) return 'Year 3';
  if (trimmed.startsWith('4')) return 'Year 4';
  if (trimmed.startsWith('5')) return 'Year 5';
  if (trimmed.startsWith('6')) return 'Year 6';
  return null;
}

/**
 * Resolves the active teacher's timetable. Falls back to a populated timetable
 * matching the teacher's assigned classes (or primary school timetable for admins)
 * when the teacher's own ID has not yet saved slots.
 */
export function getEffectiveTeacherTimetable(
  db: AfLDatabase,
  teacherId: string,
  isAdmin: boolean,
  assignedClasses: string[] = []
): TeacherTimetable | undefined {
  const all = db.settings.schedule.teacherTimetables ?? {};
  const direct = all[teacherId];
  if (direct && direct.slots.length > 0) return direct;

  const populated = Object.values(all).filter((tt) => tt && tt.slots.length > 0);
  if (populated.length === 0) return direct;

  if (assignedClasses.length > 0) {
    const classSet = new Set(assignedClasses);
    const matching = populated.find((tt) => tt.slots.some((s) => classSet.has(s.className)));
    if (matching) return matching;
  }

  if (isAdmin) {
    return populated[0];
  }

  return direct;
}

function findSlotForDayAndPeriod(
  schedule: SchoolBellSchedule,
  activePeriods: TimetablePeriod[],
  slots: TimetableSlot[],
  day: SchoolWeekday,
  period: TimetablePeriod
): TimetableSlot | null {
  const exact = slots.find((s) => s.day === day && s.periodId === period.id && Boolean(s.className));
  if (exact) return exact;
  if (period.kind !== 'lesson') return null;

  const activeLessons = activePeriods.filter((p) => p.kind === 'lesson');
  const lessonIdx = activeLessons.findIndex((p) => p.id === period.id);
  if (lessonIdx < 0) return null;

  const normalLessons = schedule.normalPeriods.filter((p) => p.kind === 'lesson');
  const ramadanLessons = schedule.ramadanPeriods.filter((p) => p.kind === 'lesson');
  const candidateIds = [normalLessons[lessonIdx]?.id, ramadanLessons[lessonIdx]?.id].filter(
    (id): id is string => Boolean(id)
  );

  for (const candId of candidateIds) {
    const match = slots.find((s) => s.day === day && s.periodId === candId && Boolean(s.className));
    if (match) return match;
  }

  return null;
}

/**
 * Finds the next scheduled teaching slot on the teacher's Sun–Thu timetable,
 * scanning remaining lesson periods today first and wrapping into upcoming school days.
 */
export function findNextScheduledTimetableSlot(
  rawSchedule: SchoolBellSchedule | undefined,
  timetable: TeacherTimetable | undefined,
  nowDate: Date = new Date()
): ScheduledTimetableEntry | null {
  const slots = (timetable?.slots ?? []).filter((s) => Boolean(s.className));
  if (slots.length === 0) return null;

  const schedule = getEffectiveBellSchedule(rawSchedule);
  const { periods } = getActivePeriods(schedule, nowDate);
  const lessonPeriods = periods
    .filter((p) => p.kind === 'lesson')
    .sort((a, b) => parseTimeToSeconds(a.startTime) - parseTimeToSeconds(b.startTime));
  if (lessonPeriods.length === 0) return null;

  const clock = getQatarClockParts(nowDate);
  const todayIdx = SCHOOL_WEEKDAYS.indexOf(clock.weekday as SchoolWeekday);

  // 1. Check remaining lesson periods today (strictly starting after current time)
  if (todayIdx >= 0) {
    const todayDay = SCHOOL_WEEKDAYS[todayIdx];
    for (const p of lessonPeriods) {
      if (parseTimeToSeconds(p.startTime) > clock.secondsOfDay) {
        const slot = findSlotForDayAndPeriod(schedule, periods, slots, todayDay, p);
        if (slot) {
          return { day: todayDay, isToday: true, period: p, slot };
        }
      }
    }
  }

  // 2. Scan upcoming Sun–Thu days in order (Fri/Sat starts at Sun index 0)
  const startDayOffset = todayIdx >= 0 ? todayIdx + 1 : 0;
  for (let offset = 0; offset < SCHOOL_WEEKDAYS.length; offset += 1) {
    const day = SCHOOL_WEEKDAYS[(startDayOffset + offset) % SCHOOL_WEEKDAYS.length];
    for (const p of lessonPeriods) {
      const slot = findSlotForDayAndPeriod(schedule, periods, slots, day, p);
      if (slot) {
        return { day, isToday: false, period: p, slot };
      }
    }
  }

  return null;
}

/**
 * Resolves the exact current curriculum unit & lesson for a given class,
 * matching PupilPortal & academic calendar rules (forced overrides -> class active pointer -> calendar week).
 */
export function resolveClassCurrentLesson(
  db: AfLDatabase,
  className: string,
  nowDate: Date = new Date()
): ResolvedClassLessonInfo | null {
  if (!className) return null;

  const schedule = db.settings.schedule;
  const classState = db.classStates.find((c) => c.className === className) ?? null;
  const studentSample = db.students.find((s) => s.active && s.className === className) ?? null;
  const yearGroup: YearGroup | null =
    classState?.yearGroup ?? studentSample?.yearGroup ?? inferYearGroupFromClassName(className);

  const { currentTerm } = getEffectiveTermContext(schedule, nowDate);

  // Resolve academic calendar slots for this class's year group + term
  const termUnits = yearGroup
    ? db.units
        .filter((u) => !u.isArchived && u.yearGroup === yearGroup && u.term === currentTerm)
        .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0))
    : [];

  const resolvedSlots =
    yearGroup && termUnits.length > 0
      ? resolveTermSchedule({
          yearGroup,
          term: currentTerm,
          lessons: db.lessons,
          unitIdsForTerm: termUnits.map((u) => u.id),
          schedule,
          now: nowDate,
        })
      : [];

  const findWeekSlotForLesson = (lessonId: string) =>
    resolvedSlots.find((s) => s.lesson?.id === lessonId) ?? null;

  // 1. Forced class override
  const forcedClass = schedule.forcedLessonsByClass?.[className];
  if (forcedClass) {
    const lesson = db.lessons.find((l) => l.id === forcedClass.lessonId) ?? null;
    const unit =
      db.units.find((u) => u.id === (lesson?.unitId ?? forcedClass.unitId)) ?? null;
    if (lesson || unit) {
      const slot = lesson ? findWeekSlotForLesson(lesson.id) : null;
      return {
        className,
        yearGroup,
        term: unit?.term ?? currentTerm,
        weekLabel: slot?.week.label ?? null,
        dateRangeLabel: slot?.week.dateRangeLabel ?? null,
        unit,
        lesson,
        source: 'forced-class',
      };
    }
  }

  // 2. Forced year override
  const forcedYear = yearGroup ? schedule.forcedLessonsByYear?.[yearGroup] : undefined;
  if (forcedYear) {
    const lesson = db.lessons.find((l) => l.id === forcedYear.lessonId) ?? null;
    const unit =
      db.units.find((u) => u.id === (lesson?.unitId ?? forcedYear.unitId)) ?? null;
    if (lesson || unit) {
      const slot = lesson ? findWeekSlotForLesson(lesson.id) : null;
      return {
        className,
        yearGroup,
        term: unit?.term ?? currentTerm,
        weekLabel: slot?.week.label ?? null,
        dateRangeLabel: slot?.week.dateRangeLabel ?? null,
        unit,
        lesson,
        source: 'forced-year',
      };
    }
  }

  // 3. Class active lesson pointer (honoured when valid in current term / unlocked / manual mode, matching PupilPortal)
  const classActiveLesson = classState?.activeLessonId
    ? db.lessons.find((l) => l.id === classState.activeLessonId) ?? null
    : null;
  const classActiveUnit = classActiveLesson
    ? db.units.find((u) => u.id === classActiveLesson.unitId) ?? null
    : classState?.activeUnitId
      ? db.units.find((u) => u.id === classState.activeUnitId) ?? null
      : null;

  if (classActiveLesson && classActiveUnit && classActiveUnit.term === currentTerm) {
    const matchingSlot = findWeekSlotForLesson(classActiveLesson.id);
    if (
      matchingSlot &&
      (matchingSlot.status === 'current' ||
        matchingSlot.status === 'unlocked' ||
        schedule.unlockMode === 'manual')
    ) {
      return {
        className,
        yearGroup,
        term: currentTerm,
        weekLabel: matchingSlot.week.label,
        dateRangeLabel: matchingSlot.week.dateRangeLabel,
        unit: classActiveUnit,
        lesson: classActiveLesson,
        source: 'class-state',
      };
    }
  }

  // 4. Calendar current / latest unlocked slot
  const unlockedSlots = resolvedSlots.filter(
    (s) => (s.status === 'current' || s.status === 'unlocked') && s.lesson
  );
  const calendarSlot =
    resolvedSlots.find((s) => s.status === 'current' && s.lesson) ??
    unlockedSlots[unlockedSlots.length - 1] ??
    resolvedSlots.find((s) => s.lesson) ??
    null;

  if (calendarSlot?.lesson) {
    const unit = db.units.find((u) => u.id === calendarSlot.lesson!.unitId) ?? termUnits[0] ?? null;
    return {
      className,
      yearGroup,
      term: unit?.term ?? currentTerm,
      weekLabel: calendarSlot.week.label,
      dateRangeLabel: calendarSlot.week.dateRangeLabel,
      unit,
      lesson: calendarSlot.lesson,
      source: 'calendar',
    };
  }

  // 5. Fallback to classState or first unit/lesson for yearGroup
  const fallbackUnit =
    classActiveUnit ??
    termUnits[0] ??
    (yearGroup ? db.units.find((u) => !u.isArchived && u.yearGroup === yearGroup) ?? null : null);
  const fallbackLesson =
    classActiveLesson ??
    (fallbackUnit ? db.lessons.find((l) => l.unitId === fallbackUnit.id) ?? null : null);

  return {
    className,
    yearGroup,
    term: fallbackUnit?.term ?? currentTerm,
    weekLabel: null,
    dateRangeLabel: null,
    unit: fallbackUnit,
    lesson: fallbackLesson,
    source: 'fallback',
  };
}

/**
 * Resolves the full timetable + current lesson view model for Live Room Controls.
 */
export function resolveLiveRoomTimetableState(params: {
  db: AfLDatabase;
  teacherId: string;
  isAdmin: boolean;
  assignedClasses: string[];
  selectedClass: string;
  now?: Date;
}): LiveRoomTimetableState {
  const { db, teacherId, isAdmin, assignedClasses, selectedClass, now = new Date() } = params;
  const bellSchedule = db.settings.schedule.schoolBellSchedule;
  const timetable = getEffectiveTeacherTimetable(db, teacherId, isAdmin, assignedClasses);
  const hasTimetableSlots = Boolean(timetable?.slots?.some((s) => Boolean(s.className)));

  const livePeriod = getLivePeriodStatus(bellSchedule, timetable, now);
  const nextClassSlot = hasTimetableSlots
    ? findNextScheduledTimetableSlot(bellSchedule, timetable, now)
    : null;

  const isLiveTeaching =
    Boolean(livePeriod.activePeriod) &&
    livePeriod.activePeriod!.kind === 'lesson' &&
    Boolean(livePeriod.activeSlot?.className) &&
    SCHOOL_WEEKDAYS.includes(livePeriod.weekday as SchoolWeekday);

  const liveClassSlot: LiveRoomTimetableState['liveClassSlot'] = isLiveTeaching
    ? {
        day: livePeriod.weekday as SchoolWeekday,
        isToday: true,
        period: livePeriod.activePeriod!,
        slot: livePeriod.activeSlot!,
        remainingMin: Math.max(1, Math.ceil(livePeriod.remainingSec / 60)),
      }
    : null;

  let status: LiveRoomTimetableState['status'];
  if (!hasTimetableSlots) {
    status = 'unconfigured';
  } else if (liveClassSlot) {
    status = 'live';
  } else if (livePeriod.activePeriod) {
    status = 'break-or-free';
  } else if (nextClassSlot?.isToday) {
    status = 'upcoming-today';
  } else {
    status = 'next-day';
  }

  const timetableSuggestedClass =
    liveClassSlot?.slot.className ?? nextClassSlot?.slot.className ?? null;

  const effectiveSelected = selectedClass || timetableSuggestedClass || '';
  const selectedClassLesson = effectiveSelected
    ? resolveClassCurrentLesson(db, effectiveSelected, now)
    : null;
  const timetableClassLesson =
    timetableSuggestedClass && timetableSuggestedClass !== effectiveSelected
      ? resolveClassCurrentLesson(db, timetableSuggestedClass, now)
      : timetableSuggestedClass
        ? selectedClassLesson
        : null;

  return {
    timetable,
    hasTimetableSlots,
    livePeriod,
    status,
    liveClassSlot,
    nextClassSlot,
    timetableSuggestedClass,
    selectedClassLesson,
    timetableClassLesson,
  };
}
