import type {
  SchoolBellSchedule,
  SchoolWeekday,
  TeacherTimetable,
  TimetablePeriod,
  TimetableSlot,
} from '../types/afl';

export const SCHOOL_WEEKDAYS: SchoolWeekday[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

export const DEFAULT_NORMAL_PERIODS: TimetablePeriod[] = [
  { id: 'reg', label: 'Registration', kind: 'registration', startTime: '07:00', endTime: '07:15', order: 0 },
  { id: 'p1', label: 'Period 1', kind: 'lesson', startTime: '07:15', endTime: '08:05', order: 1 },
  { id: 'p2', label: 'Period 2', kind: 'lesson', startTime: '08:05', endTime: '08:55', order: 2 },
  { id: 'brk1', label: 'Morning Break', kind: 'break', startTime: '08:55', endTime: '09:20', order: 3 },
  { id: 'p3', label: 'Period 3', kind: 'lesson', startTime: '09:20', endTime: '10:10', order: 4 },
  { id: 'p4', label: 'Period 4', kind: 'lesson', startTime: '10:10', endTime: '11:00', order: 5 },
  { id: 'brk2', label: 'Lunch Break', kind: 'break', startTime: '11:00', endTime: '11:30', order: 6 },
  { id: 'p5', label: 'Period 5', kind: 'lesson', startTime: '11:30', endTime: '12:20', order: 7 },
  { id: 'p6', label: 'Period 6', kind: 'lesson', startTime: '12:20', endTime: '13:10', order: 8 },
  { id: 'p7', label: 'Period 7', kind: 'lesson', startTime: '13:10', endTime: '13:55', order: 9 },
];

export const DEFAULT_RAMADAN_PERIODS: TimetablePeriod[] = [
  { id: 'r_reg', label: 'Registration', kind: 'registration', startTime: '08:00', endTime: '08:10', order: 0 },
  { id: 'r_p1', label: 'Period 1 (Ramadan)', kind: 'lesson', startTime: '08:10', endTime: '08:45', order: 1 },
  { id: 'r_p2', label: 'Period 2 (Ramadan)', kind: 'lesson', startTime: '08:45', endTime: '09:20', order: 2 },
  { id: 'r_p3', label: 'Period 3 (Ramadan)', kind: 'lesson', startTime: '09:20', endTime: '09:55', order: 3 },
  { id: 'r_brk1', label: 'Ramadan Break', kind: 'break', startTime: '09:55', endTime: '10:15', order: 4 },
  { id: 'r_p4', label: 'Period 4 (Ramadan)', kind: 'lesson', startTime: '10:15', endTime: '10:50', order: 5 },
  { id: 'r_p5', label: 'Period 5 (Ramadan)', kind: 'lesson', startTime: '10:50', endTime: '11:25', order: 6 },
  { id: 'r_p6', label: 'Period 6 (Ramadan)', kind: 'lesson', startTime: '11:25', endTime: '12:00', order: 7 },
  { id: 'r_p7', label: 'Period 7 (Ramadan)', kind: 'lesson', startTime: '12:00', endTime: '12:35', order: 8 },
];

export function createDefaultBellSchedule(): SchoolBellSchedule {
  return {
    normalPeriods: DEFAULT_NORMAL_PERIODS,
    ramadanPeriods: DEFAULT_RAMADAN_PERIODS,
    forceRamadanMode: false,
    ramadanStartDate: '2027-02-07',
    ramadanEndDate: '2027-03-06',
    timezone: 'Asia/Qatar',
  };
}

export function getEffectiveBellSchedule(saved?: SchoolBellSchedule): SchoolBellSchedule {
  if (!saved) return createDefaultBellSchedule();
  return {
    ...createDefaultBellSchedule(),
    ...saved,
    normalPeriods:
      saved.normalPeriods && saved.normalPeriods.length > 0
        ? [...saved.normalPeriods].sort((a, b) => a.order - b.order)
        : DEFAULT_NORMAL_PERIODS,
    ramadanPeriods:
      saved.ramadanPeriods && saved.ramadanPeriods.length > 0
        ? [...saved.ramadanPeriods].sort((a, b) => a.order - b.order)
        : DEFAULT_RAMADAN_PERIODS,
  };
}

export function parseTimeToSeconds(hhmm: string): number {
  const [hStr, mStr] = hhmm.trim().split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(24 * 3600, h * 3600 + m * 60));
}

export function getPeriodDurationMinutes(period: TimetablePeriod): number {
  const diff = parseTimeToSeconds(period.endTime) - parseTimeToSeconds(period.startTime);
  return Math.max(5, Math.round(diff / 60));
}

export function getQatarClockParts(date: Date = new Date()): {
  isoDate: string;
  weekday: SchoolWeekday | 'Fri' | 'Sat';
  secondsOfDay: number;
  hhmm: string;
} {
  // Qatar is permanently UTC+3 (no DST)
  const qatarMs = date.getTime() + 3 * 60 * 60 * 1000;
  const qDate = new Date(qatarMs);
  const dayIdx = qDate.getUTCDay(); // 0=Sun..6=Sat
  const dayNames: Array<SchoolWeekday | 'Fri' | 'Sat'> = [
    'Sun',
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
  ];
  const hours = qDate.getUTCHours();
  const minutes = qDate.getUTCMinutes();
  const seconds = qDate.getUTCSeconds();
  const isoDate = `${qDate.getUTCFullYear()}-${String(qDate.getUTCMonth() + 1).padStart(2, '0')}-${String(qDate.getUTCDate()).padStart(2, '0')}`;
  return {
    isoDate,
    weekday: dayNames[dayIdx],
    secondsOfDay: hours * 3600 + minutes * 60 + seconds,
    hhmm: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
  };
}

export function isRamadanTimetableActive(
  schedule: SchoolBellSchedule,
  nowDate: Date = new Date()
): boolean {
  if (schedule.forceRamadanMode) return true;
  if (schedule.ramadanStartDate && schedule.ramadanEndDate) {
    const { isoDate } = getQatarClockParts(nowDate);
    return isoDate >= schedule.ramadanStartDate && isoDate <= schedule.ramadanEndDate;
  }
  return false;
}

export function getActivePeriods(
  schedule: SchoolBellSchedule,
  nowDate: Date = new Date()
): { mode: 'normal' | 'ramadan'; periods: TimetablePeriod[] } {
  const ramadan = isRamadanTimetableActive(schedule, nowDate);
  return {
    mode: ramadan ? 'ramadan' : 'normal',
    periods: ramadan ? schedule.ramadanPeriods : schedule.normalPeriods,
  };
}

export type DeviceLockMode = 'auto' | '30' | '45' | '60' | 'until_unlock' | 'off';

/**
 * Returns the anti-code-sharing same-device lock duration (minutes).
 * When mode is 'auto' (default): Normal Timetable = 45 min, Ramadan Timetable = 30 min.
 */
export function getEffectiveDeviceLockMinutes(
  schedule?: SchoolBellSchedule,
  mode: DeviceLockMode = 'auto',
  nowDate: Date = new Date()
): { minutes: number; isRamadan: boolean } {
  const effective = getEffectiveBellSchedule(schedule);
  const isRamadan = isRamadanTimetableActive(effective, nowDate);
  if (mode === 'off') return { minutes: 0, isRamadan };
  if (mode === 'until_unlock') return { minutes: 1440, isRamadan };
  if (mode === '30') return { minutes: 30, isRamadan };
  if (mode === '45') return { minutes: 45, isRamadan };
  if (mode === '60') return { minutes: 60, isRamadan };
  return { minutes: isRamadan ? 30 : 45, isRamadan };
}

/**
 * Returns the standard lesson duration (minutes) for the active bell schedule
 * so Short-Term Plans automatically scale Normal (e.g. 50 min) vs Ramadan (35 min).
 */
export function getActiveLessonDurationMinutes(
  schedule?: SchoolBellSchedule,
  nowDate: Date = new Date()
): { durationMinutes: number; mode: 'normal' | 'ramadan' } {
  const effective = getEffectiveBellSchedule(schedule);
  const { mode, periods } = getActivePeriods(effective, nowDate);
  const lessons = periods.filter((p) => p.kind === 'lesson');
  if (lessons.length === 0) {
    return { durationMinutes: mode === 'ramadan' ? 35 : 50, mode };
  }
  const avg = Math.round(
    lessons.reduce((sum, p) => sum + getPeriodDurationMinutes(p), 0) / lessons.length
  );
  return { durationMinutes: avg, mode };
}

/**
 * Returns true if the current Qatar time falls inside active Sun–Thu school bell hours
 * (from first period start through last period end), using Normal or Ramadan timings.
 */
export function isSchoolInSessionNow(
  rawSchedule?: SchoolBellSchedule,
  nowDate: Date = new Date()
): {
  inSchoolHours: boolean;
  reason: 'school-hours' | 'weekend' | 'before-school' | 'after-school';
  schoolWindowLabel: string;
  qatarTimeLabel: string;
  mode: 'normal' | 'ramadan';
} {
  const schedule = getEffectiveBellSchedule(rawSchedule);
  const clock = getQatarClockParts(nowDate);
  const { mode, periods } = getActivePeriods(schedule, nowDate);
  const sorted = [...periods].sort(
    (a, b) => parseTimeToSeconds(a.startTime) - parseTimeToSeconds(b.startTime)
  );
  const firstStart = sorted[0]?.startTime ?? (mode === 'ramadan' ? '08:00' : '07:00');
  const lastEnd = sorted[sorted.length - 1]?.endTime ?? (mode === 'ramadan' ? '12:35' : '13:55');
  const windowLabel = `${firstStart}–${lastEnd} (${mode === 'ramadan' ? 'Ramadan' : 'Normal'})`;

  if (clock.weekday === 'Fri' || clock.weekday === 'Sat') {
    return {
      inSchoolHours: false,
      reason: 'weekend',
      schoolWindowLabel: windowLabel,
      qatarTimeLabel: `${clock.weekday} ${clock.hhmm}`,
      mode,
    };
  }

  const startSec = parseTimeToSeconds(firstStart);
  const endSec = parseTimeToSeconds(lastEnd);

  if (clock.secondsOfDay < startSec) {
    return {
      inSchoolHours: false,
      reason: 'before-school',
      schoolWindowLabel: windowLabel,
      qatarTimeLabel: `${clock.weekday} ${clock.hhmm}`,
      mode,
    };
  }
  if (clock.secondsOfDay > endSec) {
    return {
      inSchoolHours: false,
      reason: 'after-school',
      schoolWindowLabel: windowLabel,
      qatarTimeLabel: `${clock.weekday} ${clock.hhmm}`,
      mode,
    };
  }
  return {
    inSchoolHours: true,
    reason: 'school-hours',
    schoolWindowLabel: windowLabel,
    qatarTimeLabel: `${clock.weekday} ${clock.hhmm}`,
    mode,
  };
}

export interface LivePeriodStatus {
  mode: 'normal' | 'ramadan';
  weekday: SchoolWeekday | 'Fri' | 'Sat';
  qatarTimeLabel: string;
  activePeriod: TimetablePeriod | null;
  activeSlot: TimetableSlot | null;
  nextPeriod: TimetablePeriod | null;
  nextSlot: TimetableSlot | null;
  totalSec: number;
  elapsedSec: number;
  remainingSec: number;
  progressPct: number;
  phase: 'starter' | 'main' | 'plenary' | 'final-5' | 'break' | 'outside-hours';
}

export function getLivePeriodStatus(
  rawSchedule: SchoolBellSchedule | undefined,
  timetable: TeacherTimetable | undefined,
  nowDate: Date = new Date(),
  overridePeriodId?: string | null
): LivePeriodStatus {
  const schedule = getEffectiveBellSchedule(rawSchedule);
  const { mode, periods } = getActivePeriods(schedule, nowDate);
  const clock = getQatarClockParts(nowDate);
  const slots = timetable?.slots ?? [];
  const isSchoolDay = SCHOOL_WEEKDAYS.includes(clock.weekday as SchoolWeekday);

  const findSlot = (periodId: string): TimetableSlot | null => {
    if (!isSchoolDay) return null;
    // Match by exact periodId or by lesson ordinal fallback (so Normal p1 maps cleanly to Ramadan r_p1!)
    const exact = slots.find((s) => s.day === clock.weekday && s.periodId === periodId);
    if (exact) return exact;
    const targetPeriod = periods.find((p) => p.id === periodId);
    if (!targetPeriod || targetPeriod.kind !== 'lesson') return null;
    const lessonIdx = periods
      .filter((p) => p.kind === 'lesson')
      .findIndex((p) => p.id === periodId);
    const normalLessons = schedule.normalPeriods.filter((p) => p.kind === 'lesson');
    const mappedNormalId = normalLessons[lessonIdx]?.id;
    if (!mappedNormalId) return null;
    return slots.find((s) => s.day === clock.weekday && s.periodId === mappedNormalId) ?? null;
  };

  if (overridePeriodId) {
    const manualPeriod = periods.find((p) => p.id === overridePeriodId) ?? null;
    if (manualPeriod) {
      const totalSec = getPeriodDurationMinutes(manualPeriod) * 60;
      const startSec = parseTimeToSeconds(manualPeriod.startTime);
      const endSec = parseTimeToSeconds(manualPeriod.endTime);
      const inside = clock.secondsOfDay >= startSec && clock.secondsOfDay < endSec;
      const elapsedSec = inside ? clock.secondsOfDay - startSec : 0;
      const remainingSec = inside ? endSec - clock.secondsOfDay : totalSec;
      const progressPct = totalSec > 0 ? Math.min(100, Math.round((elapsedSec / totalSec) * 100)) : 0;
      return {
        mode,
        weekday: clock.weekday,
        qatarTimeLabel: clock.hhmm,
        activePeriod: manualPeriod,
        activeSlot: findSlot(manualPeriod.id),
        nextPeriod: null,
        nextSlot: null,
        totalSec,
        elapsedSec,
        remainingSec,
        progressPct,
        phase:
          manualPeriod.kind !== 'lesson'
            ? 'break'
            : remainingSec <= 300
              ? 'final-5'
              : progressPct < 15
                ? 'starter'
                : progressPct < 82
                  ? 'main'
                  : 'plenary',
      };
    }
  }

  let activePeriod: TimetablePeriod | null = null;
  let nextPeriod: TimetablePeriod | null = null;

  if (isSchoolDay) {
    for (let i = 0; i < periods.length; i += 1) {
      const p = periods[i];
      const startSec = parseTimeToSeconds(p.startTime);
      const endSec = parseTimeToSeconds(p.endTime);
      if (clock.secondsOfDay >= startSec && clock.secondsOfDay < endSec) {
        activePeriod = p;
        nextPeriod = periods[i + 1] ?? null;
        break;
      }
      if (clock.secondsOfDay < startSec && !nextPeriod) {
        nextPeriod = p;
      }
    }
  }

  if (!activePeriod) {
    const nextStart = nextPeriod ? parseTimeToSeconds(nextPeriod.startTime) : 0;
    const waitSec = nextPeriod ? Math.max(0, nextStart - clock.secondsOfDay) : 0;
    return {
      mode,
      weekday: clock.weekday,
      qatarTimeLabel: clock.hhmm,
      activePeriod: null,
      activeSlot: null,
      nextPeriod,
      nextSlot: nextPeriod ? findSlot(nextPeriod.id) : null,
      totalSec: waitSec,
      elapsedSec: 0,
      remainingSec: waitSec,
      progressPct: 0,
      phase: 'outside-hours',
    };
  }

  const startSec = parseTimeToSeconds(activePeriod.startTime);
  const endSec = parseTimeToSeconds(activePeriod.endTime);
  const totalSec = Math.max(60, endSec - startSec);
  const elapsedSec = Math.max(0, clock.secondsOfDay - startSec);
  const remainingSec = Math.max(0, endSec - clock.secondsOfDay);
  const progressPct = Math.min(100, Math.round((elapsedSec / totalSec) * 100));

  const phase: LivePeriodStatus['phase'] =
    activePeriod.kind !== 'lesson'
      ? 'break'
      : remainingSec <= 300
        ? 'final-5'
        : progressPct < 15
          ? 'starter'
          : progressPct < 82
            ? 'main'
            : 'plenary';

  return {
    mode,
    weekday: clock.weekday,
    qatarTimeLabel: clock.hhmm,
    activePeriod,
    activeSlot: findSlot(activePeriod.id),
    nextPeriod,
    nextSlot: nextPeriod ? findSlot(nextPeriod.id) : null,
    totalSec,
    elapsedSec,
    remainingSec,
    progressPct,
    phase,
  };
}

export function formatCountdownMmSs(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
