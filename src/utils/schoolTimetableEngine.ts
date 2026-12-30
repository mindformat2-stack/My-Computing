import type {
  AfterSchoolClubRoom,
  AfterSchoolDutyLocation,
  SchoolBellSchedule,
  SchoolWeekday,
  StaffAccount,
  TeacherTimetable,
  TimetablePeriod,
  TimetableSlot,
  WeatherBreakMode,
} from '../types/afl';

export const SCHOOL_WEEKDAYS: SchoolWeekday[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

export const OUTDOOR_ZONE_NUMBERS = [1, 2, 3, 4, 5, 6, 7] as const;

export const DEFAULT_INDOOR_DUTY_AREAS: string[] = [
  'Classroom',
  'Year 3–4 Corridor',
  'Year 5–6 Corridor',
  'Main Hall',
  'Computer Lab',
  'Science Lab',
  'Library',
];

export const WEATHER_BREAK_MODE_META: Record<
  WeatherBreakMode,
  {
    label: string;
    shortLabel: string;
    description: string;
    break1Outdoor: boolean;
    break2Outdoor: boolean;
  }
> = {
  'both-inside': {
    label: 'Both Breaks Inside',
    shortLabel: '2 Indoor Breaks',
    description: 'Hot / Dusty Weather — Both Break 1 and Break 2 are supervised indoors.',
    break1Outdoor: false,
    break2Outdoor: false,
  },
  'first-outside-second-inside': {
    label: '1st Outside · 2nd Inside',
    shortLabel: '1st Out · 2nd In',
    description: 'Warm Weather — Break 1 uses Outdoor Zones 1–7; Break 2 is supervised indoors.',
    break1Outdoor: true,
    break2Outdoor: false,
  },
  'both-outside': {
    label: 'Both Breaks Outside',
    shortLabel: '2 Outdoor Breaks',
    description: 'Pleasant Weather — Both Break 1 and Break 2 use Outdoor Zones 1–7.',
    break1Outdoor: true,
    break2Outdoor: true,
  },
};

export const AFTER_SCHOOL_DUTY_LOCATIONS: Array<{
  id: AfterSchoolDutyLocation;
  label: string;
}> = [
  { id: 'none', label: 'No Duty' },
  { id: 'villa-1-gate', label: 'Villa 1 Gate' },
  { id: 'villa-3-gate', label: 'Villa 3 Gate' },
];

export const AFTER_SCHOOL_CLUB_ROOMS: Array<{
  id: AfterSchoolClubRoom;
  label: string;
}> = [
  { id: 'computer-lab', label: 'Computer Lab' },
  { id: 'science-lab', label: 'Science Lab' },
];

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
    weatherBreakMode: 'both-outside',
    todayWeatherOverride: null,
    lockDutyAllocationByAdmin: false,
    outdoorZoneLabels: {},
    indoorDutyAreas: DEFAULT_INDOOR_DUTY_AREAS,
    afterSchoolDutyWindow: { startTime: '13:30', endTime: '13:45' },
    afterSchoolClubWindow: { startTime: '13:40', endTime: '14:20' },
    pauseAfterSchoolInRamadan: true,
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
    indoorDutyAreas:
      saved.indoorDutyAreas && saved.indoorDutyAreas.length > 0
        ? saved.indoorDutyAreas
        : DEFAULT_INDOOR_DUTY_AREAS,
    afterSchoolDutyWindow: saved.afterSchoolDutyWindow ?? { startTime: '13:30', endTime: '13:45' },
    afterSchoolClubWindow: saved.afterSchoolClubWindow ?? { startTime: '13:40', endTime: '14:20' },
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
  weatherMode: WeatherBreakMode;
  weekday: SchoolWeekday | 'Fri' | 'Sat';
  qatarTimeLabel: string;
  activePeriod: TimetablePeriod | null;
  activeSlot: TimetableSlot | null;
  activeDutyLabel?: string | null;
  nextPeriod: TimetablePeriod | null;
  nextSlot: TimetableSlot | null;
  totalSec: number;
  elapsedSec: number;
  remainingSec: number;
  progressPct: number;
  phase: 'starter' | 'main' | 'plenary' | 'final-5' | 'break' | 'duty' | 'club' | 'outside-hours';
}

export function getEffectiveWeatherBreakMode(
  rawSchedule: SchoolBellSchedule | undefined,
  nowDate: Date = new Date()
): { mode: WeatherBreakMode; isTodayOverride: boolean } {
  const schedule = getEffectiveBellSchedule(rawSchedule);
  const { isoDate } = getQatarClockParts(nowDate);
  if (schedule.todayWeatherOverride && schedule.todayWeatherOverride.dateIso === isoDate) {
    return { mode: schedule.todayWeatherOverride.mode, isTodayOverride: true };
  }
  return { mode: schedule.weatherBreakMode ?? 'both-outside', isTodayOverride: false };
}

export function isBreakOutdoor(mode: WeatherBreakMode, breakNumber: 1 | 2): boolean {
  const meta = WEATHER_BREAK_MODE_META[mode] ?? WEATHER_BREAK_MODE_META['both-outside'];
  return breakNumber === 1 ? meta.break1Outdoor : meta.break2Outdoor;
}

export function getOutdoorZoneLabel(
  rawSchedule: SchoolBellSchedule | undefined,
  zoneNumber: number
): string {
  const custom = rawSchedule?.outdoorZoneLabels?.[zoneNumber]?.trim();
  return custom ? `Zone ${zoneNumber} · ${custom}` : `Zone ${zoneNumber}`;
}

export function getAfterSchoolDutyLabel(location?: AfterSchoolDutyLocation): string {
  if (location === 'villa-1-gate') return 'Villa 1 Gate';
  if (location === 'villa-3-gate') return 'Villa 3 Gate';
  return 'No Duty';
}

export function getAfterSchoolClubRoomLabel(room?: AfterSchoolClubRoom): string {
  if (room === 'science-lab') return 'Science Lab';
  return 'Computer Lab';
}

export function getBreakDutyDisplayForDay(
  rawSchedule: SchoolBellSchedule | undefined,
  timetable: TeacherTimetable | undefined,
  day: SchoolWeekday,
  breakNumber: 1 | 2,
  nowDate: Date = new Date()
): {
  isOutdoor: boolean;
  assigned: boolean;
  label: string;
  shortLabel: string;
} {
  const schedule = getEffectiveBellSchedule(rawSchedule);
  const { mode } = getEffectiveWeatherBreakMode(schedule, nowDate);
  const outdoor = isBreakOutdoor(mode, breakNumber);
  const duty = timetable?.breakDuties?.[day];

  if (outdoor) {
    const zone = breakNumber === 1 ? duty?.break1Zone : duty?.break2Zone;
    if (typeof zone === 'number' && zone >= 1 && zone <= 7) {
      return {
        isOutdoor: true,
        assigned: true,
        label: `${getOutdoorZoneLabel(schedule, zone)} (Outdoor)`,
        shortLabel: `Zone ${zone}`,
      };
    }
    return { isOutdoor: true, assigned: false, label: 'No Outdoor Duty', shortLabel: 'No Duty' };
  }

  const indoorArea = (breakNumber === 1 ? duty?.break1IndoorArea : duty?.break2IndoorArea)?.trim();
  if (indoorArea && indoorArea.toLowerCase() !== 'no duty') {
    return {
      isOutdoor: false,
      assigned: true,
      label: `${indoorArea} (Indoor)`,
      shortLabel: indoorArea,
    };
  }
  return { isOutdoor: false, assigned: false, label: 'Indoor Break (No Duty)', shortLabel: 'Indoor' };
}

export interface MasterDutyDayCoverage {
  day: SchoolWeekday;
  break1ByZone: Record<number, StaffAccount[]>;
  break2ByZone: Record<number, StaffAccount[]>;
  break1Indoor: Array<{ staff: StaffAccount; area: string }>;
  break2Indoor: Array<{ staff: StaffAccount; area: string }>;
  villa1Gate: StaffAccount[];
  villa3Gate: StaffAccount[];
  clubs: Array<{ staff: StaffAccount; room: AfterSchoolClubRoom; clubName: string; window: string }>;
  uncoveredBreak1Zones: number[];
  uncoveredBreak2Zones: number[];
  doubleBookedAlerts: string[];
  clubRoomConflicts: string[];
  safeguardingAlerts: string[];
}

export function resolveStaffTimetable(
  allTimetables: Record<string, TeacherTimetable> | undefined,
  staff: Pick<StaffAccount, 'id' | 'uid'>
): TeacherTimetable | undefined {
  if (!allTimetables) return undefined;
  return allTimetables[staff.id] ?? (staff.uid ? allTimetables[staff.uid] : undefined);
}

function addMinutesToTimeStr(timeStr: string, deltaMinutes: number): string {
  const parts = timeStr.split(':');
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return timeStr;
  const total = Math.max(0, Math.min(23 * 60 + 59, h * 60 + m + deltaMinutes));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function buildMasterDutyCoverage(
  rawSchedule: SchoolBellSchedule | undefined,
  allTimetables: Record<string, TeacherTimetable> | undefined,
  staffAccounts: readonly StaffAccount[],
  nowDate: Date = new Date()
): MasterDutyDayCoverage[] {
  const schedule = getEffectiveBellSchedule(rawSchedule);
  const { mode } = getEffectiveWeatherBreakMode(schedule, nowDate);
  const ramadanActive = isRamadanTimetableActive(schedule, nowDate);
  const b1Out = isBreakOutdoor(mode, 1);
  const b2Out = !ramadanActive && isBreakOutdoor(mode, 2);
  const activeStaff = staffAccounts.filter((s) => s.active);

  return SCHOOL_WEEKDAYS.map((day) => {
    const break1ByZone: Record<number, StaffAccount[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
    const break2ByZone: Record<number, StaffAccount[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
    const break1Indoor: Array<{ staff: StaffAccount; area: string }> = [];
    const break2Indoor: Array<{ staff: StaffAccount; area: string }> = [];
    const villa1Gate: StaffAccount[] = [];
    const villa3Gate: StaffAccount[] = [];
    const clubs: Array<{ staff: StaffAccount; room: AfterSchoolClubRoom; clubName: string; window: string }> = [];

    for (const staff of activeStaff) {
      const tt = resolveStaffTimetable(allTimetables, staff);
      const dayBreak = tt?.breakDuties?.[day];
      if (dayBreak?.break1Zone && dayBreak.break1Zone >= 1 && dayBreak.break1Zone <= 7) {
        break1ByZone[dayBreak.break1Zone].push(staff);
      }
      if (!ramadanActive && dayBreak?.break2Zone && dayBreak.break2Zone >= 1 && dayBreak.break2Zone <= 7) {
        break2ByZone[dayBreak.break2Zone].push(staff);
      }
      if (dayBreak?.break1IndoorArea && dayBreak.break1IndoorArea.toLowerCase() !== 'no duty') {
        break1Indoor.push({ staff, area: dayBreak.break1IndoorArea });
      }
      if (!ramadanActive && dayBreak?.break2IndoorArea && dayBreak.break2IndoorArea.toLowerCase() !== 'no duty') {
        break2Indoor.push({ staff, area: dayBreak.break2IndoorArea });
      }

      const gate = tt?.afterSchoolDuties?.[day]?.location;
      if (gate === 'villa-1-gate') villa1Gate.push(staff);
      if (gate === 'villa-3-gate') villa3Gate.push(staff);

      if (tt?.afterSchoolClub?.enabled && tt.afterSchoolClub.day === day) {
        const start = tt.afterSchoolClub.startTime || schedule.afterSchoolClubWindow?.startTime || '13:40';
        const end = tt.afterSchoolClub.endTime || schedule.afterSchoolClubWindow?.endTime || '14:20';
        clubs.push({
          staff,
          room: tt.afterSchoolClub.room,
          clubName: tt.afterSchoolClub.clubName?.trim() || 'After-School Club',
          window: `${start}–${end}`,
        });
      }
    }

    const uncoveredBreak1Zones = b1Out
      ? OUTDOOR_ZONE_NUMBERS.filter((z) => break1ByZone[z].length === 0)
      : [];
    const uncoveredBreak2Zones = b2Out
      ? OUTDOOR_ZONE_NUMBERS.filter((z) => break2ByZone[z].length === 0)
      : [];

    const doubleBookedAlerts: string[] = [];
    if (b1Out) {
      for (const z of OUTDOOR_ZONE_NUMBERS) {
        if (break1ByZone[z].length > 1) {
          doubleBookedAlerts.push(
            `${day} ${ramadanActive ? 'Ramadan Break' : 'Break 1'} Zone ${z}: ${break1ByZone[z].map((s) => s.displayName).join(' & ')}`
          );
        }
      }
    }
    if (b2Out) {
      for (const z of OUTDOOR_ZONE_NUMBERS) {
        if (break2ByZone[z].length > 1) {
          doubleBookedAlerts.push(
            `${day} Break 2 Zone ${z}: ${break2ByZone[z].map((s) => s.displayName).join(' & ')}`
          );
        }
      }
    }

    if (!b1Out) {
      const indoorB1Map = new Map<string, StaffAccount[]>();
      for (const entry of break1Indoor) {
        const key = entry.area.trim();
        if (!key) continue;
        const list = indoorB1Map.get(key) ?? [];
        list.push(entry.staff);
        indoorB1Map.set(key, list);
      }
      for (const [area, staffList] of indoorB1Map.entries()) {
        if (staffList.length > 1) {
          doubleBookedAlerts.push(
            `${day} ${ramadanActive ? 'Ramadan Indoor Break' : 'Indoor Break 1'} (${area}): ${staffList.map((s) => s.displayName).join(' & ')}`
          );
        }
      }
    }
    if (!ramadanActive && !b2Out) {
      const indoorB2Map = new Map<string, StaffAccount[]>();
      for (const entry of break2Indoor) {
        const key = entry.area.trim();
        if (!key) continue;
        const list = indoorB2Map.get(key) ?? [];
        list.push(entry.staff);
        indoorB2Map.set(key, list);
      }
      for (const [area, staffList] of indoorB2Map.entries()) {
        if (staffList.length > 1) {
          doubleBookedAlerts.push(
            `${day} Indoor Break 2 (${area}): ${staffList.map((s) => s.displayName).join(' & ')}`
          );
        }
      }
    }

    const clubsByRoom = new Map<string, string[]>();
    for (const c of clubs) {
      const key = c.room;
      const list = clubsByRoom.get(key) ?? [];
      list.push(`${c.staff.displayName} (${c.clubName})`);
      clubsByRoom.set(key, list);
    }
    const clubRoomConflicts: string[] = [];
    for (const [room, entries] of clubsByRoom.entries()) {
      if (entries.length > 1) {
        const roomLabel = room === 'computer-lab' ? 'Computer Lab' : room === 'science-lab' ? 'Science Lab' : room;
        clubRoomConflicts.push(`${day} ${roomLabel}: ${entries.join(' & ')}`);
      }
    }

    // Safeguarding alerts: unstaffed gates, indoor break gaps, uncovered indoor areas, and same-teacher gate + club overlap
    const safeguardingAlerts: string[] = [];
    const configuredIndoorAreas = (schedule.indoorDutyAreas ?? [])
      .map((a) => a.trim())
      .filter((a) => a.length > 0 && a.toLowerCase() !== 'no duty');
    if (villa1Gate.length === 0) {
      safeguardingAlerts.push(`${day} Safeguarding: Villa 1 Gate unstaffed at dismissal`);
    }
    if (villa3Gate.length === 0) {
      safeguardingAlerts.push(`${day} Safeguarding: Villa 3 Gate unstaffed at dismissal`);
    }
    if (!b1Out && break1Indoor.length === 0) {
      safeguardingAlerts.push(`${day} Safeguarding: Indoor Break 1 has no assigned supervision`);
    } else if (!b1Out && configuredIndoorAreas.length > 0) {
      const coveredB1 = new Set(break1Indoor.map((e) => e.area.trim().toLowerCase()));
      const uncoveredB1 = configuredIndoorAreas.filter((a) => !coveredB1.has(a.toLowerCase()));
      if (uncoveredB1.length > 0) {
        safeguardingAlerts.push(
          `${day} Safeguarding: Indoor Break 1 uncovered area${uncoveredB1.length > 1 ? 's' : ''}: ${uncoveredB1.join(', ')}`
        );
      }
    }
    if (!ramadanActive && !b2Out && break2Indoor.length === 0) {
      safeguardingAlerts.push(`${day} Safeguarding: Indoor Break 2 has no assigned supervision`);
    } else if (!ramadanActive && !b2Out && configuredIndoorAreas.length > 0) {
      const coveredB2 = new Set(break2Indoor.map((e) => e.area.trim().toLowerCase()));
      const uncoveredB2 = configuredIndoorAreas.filter((a) => !coveredB2.has(a.toLowerCase()));
      if (uncoveredB2.length > 0) {
        safeguardingAlerts.push(
          `${day} Safeguarding: Indoor Break 2 uncovered area${uncoveredB2.length > 1 ? 's' : ''}: ${uncoveredB2.join(', ')}`
        );
      }
    }
    const gateTeacherIds = new Set([...villa1Gate, ...villa3Gate].map((s) => s.id));
    for (const c of clubs) {
      if (gateTeacherIds.has(c.staff.id)) {
        safeguardingAlerts.push(
          `${day} Overlap: ${c.staff.displayName} is assigned both Dismissal Gate Duty and ${c.clubName}`
        );
      }
    }

    return {
      day,
      break1ByZone,
      break2ByZone,
      break1Indoor,
      break2Indoor,
      villa1Gate,
      villa3Gate,
      clubs,
      uncoveredBreak1Zones,
      uncoveredBreak2Zones,
      doubleBookedAlerts,
      clubRoomConflicts,
      safeguardingAlerts,
    };
  });
}

export function getLivePeriodStatus(
  rawSchedule: SchoolBellSchedule | undefined,
  timetable: TeacherTimetable | undefined,
  nowDate: Date = new Date(),
  overridePeriodId?: string | null
): LivePeriodStatus {
  const schedule = getEffectiveBellSchedule(rawSchedule);
  const { mode, periods } = getActivePeriods(schedule, nowDate);
  const { mode: weatherMode } = getEffectiveWeatherBreakMode(schedule, nowDate);
  const clock = getQatarClockParts(nowDate);
  const slots = timetable?.slots ?? [];
  const isSchoolDay = SCHOOL_WEEKDAYS.includes(clock.weekday as SchoolWeekday);
  const todayWeekday = isSchoolDay ? (clock.weekday as SchoolWeekday) : null;

  const findSlot = (periodId: string): TimetableSlot | null => {
    if (!isSchoolDay) return null;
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

  const resolveBreakDutyLabel = (period: TimetablePeriod): string | null => {
    if (!todayWeekday || period.kind !== 'break') return null;
    const breakPeriods = periods.filter((p) => p.kind === 'break');
    const breakIdx = breakPeriods.findIndex((p) => p.id === period.id);
    const breakNumber: 1 | 2 = breakIdx === 1 ? 2 : 1;
    const info = getBreakDutyDisplayForDay(schedule, timetable, todayWeekday, breakNumber, nowDate);
    return info.assigned ? `${period.label} · ${info.label}` : `${period.label} · ${info.shortLabel}`;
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
        weatherMode,
        weekday: clock.weekday,
        qatarTimeLabel: clock.hhmm,
        activePeriod: manualPeriod,
        activeSlot: findSlot(manualPeriod.id),
        activeDutyLabel: resolveBreakDutyLabel(manualPeriod),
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

  // Check After-School Duty and Weekly After-School Club.
  // Never hijack an active scheduled lesson countdown (e.g. Period 7) if the teacher is teaching a class right now.
  const teachingLessonNow = Boolean(activePeriod && activePeriod.kind === 'lesson' && findSlot(activePeriod.id));
  const clubsAllowed = !(mode === 'ramadan' && schedule.pauseAfterSchoolInRamadan !== false);
  if (todayWeekday && !teachingLessonNow) {
    const dutyLoc = timetable?.afterSchoolDuties?.[todayWeekday]?.location;
    const lastRamadanEnd =
      schedule.ramadanPeriods.length > 0
        ? schedule.ramadanPeriods[schedule.ramadanPeriods.length - 1].endTime
        : '12:35';
    const dutyWin =
      mode === 'ramadan'
        ? { startTime: lastRamadanEnd, endTime: addMinutesToTimeStr(lastRamadanEnd, 15) }
        : (schedule.afterSchoolDutyWindow ?? { startTime: '13:30', endTime: '13:45' });
    const dutyStart = parseTimeToSeconds(dutyWin.startTime);
    const dutyEnd = parseTimeToSeconds(dutyWin.endTime);

    const club = timetable?.afterSchoolClub;
    const hasClubToday = clubsAllowed && Boolean(club?.enabled && club.day === todayWeekday);
    const clubStartStr = club?.startTime || schedule.afterSchoolClubWindow?.startTime || '13:40';
    const clubEndStr = club?.endTime || schedule.afterSchoolClubWindow?.endTime || '14:20';
    const clubStart = parseTimeToSeconds(clubStartStr);
    const clubEnd = parseTimeToSeconds(clubEndStr);

    if (hasClubToday && clock.secondsOfDay >= clubStart && clock.secondsOfDay < clubEnd) {
      const totalSec = Math.max(60, clubEnd - clubStart);
      const elapsedSec = Math.max(0, clock.secondsOfDay - clubStart);
      const remainingSec = Math.max(0, clubEnd - clock.secondsOfDay);
      const clubLabel = `${club?.clubName?.trim() || 'After-School Club'} · ${getAfterSchoolClubRoomLabel(club?.room)}`;
      return {
        mode,
        weatherMode,
        weekday: clock.weekday,
        qatarTimeLabel: clock.hhmm,
        activePeriod: {
          id: 'after_school_club',
          label: 'After-School Club',
          kind: 'break',
          startTime: clubStartStr,
          endTime: clubEndStr,
          order: 99,
        },
        activeSlot: null,
        activeDutyLabel: clubLabel,
        nextPeriod: null,
        nextSlot: null,
        totalSec,
        elapsedSec,
        remainingSec,
        progressPct: Math.min(100, Math.round((elapsedSec / totalSec) * 100)),
        phase: 'club',
      };
    }

    if (
      dutyLoc &&
      dutyLoc !== 'none' &&
      clock.secondsOfDay >= dutyStart &&
      clock.secondsOfDay < dutyEnd
    ) {
      const totalSec = Math.max(60, dutyEnd - dutyStart);
      const elapsedSec = Math.max(0, clock.secondsOfDay - dutyStart);
      const remainingSec = Math.max(0, dutyEnd - clock.secondsOfDay);
      return {
        mode,
        weatherMode,
        weekday: clock.weekday,
        qatarTimeLabel: clock.hhmm,
        activePeriod: {
          id: 'after_school_duty',
          label: 'After-School Duty',
          kind: 'break',
          startTime: dutyWin.startTime,
          endTime: dutyWin.endTime,
          order: 98,
        },
        activeSlot: null,
        activeDutyLabel: `After-School Duty · ${getAfterSchoolDutyLabel(dutyLoc)}`,
        nextPeriod: null,
        nextSlot: null,
        totalSec,
        elapsedSec,
        remainingSec,
        progressPct: Math.min(100, Math.round((elapsedSec / totalSec) * 100)),
        phase: 'duty',
      };
    }
  }

  if (!activePeriod) {
    const nextStart = nextPeriod ? parseTimeToSeconds(nextPeriod.startTime) : 0;
    const waitSec = nextPeriod ? Math.max(0, nextStart - clock.secondsOfDay) : 0;
    return {
      mode,
      weatherMode,
      weekday: clock.weekday,
      qatarTimeLabel: clock.hhmm,
      activePeriod: null,
      activeSlot: null,
      activeDutyLabel: null,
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
  const dutyLabel = resolveBreakDutyLabel(activePeriod);

  const phase: LivePeriodStatus['phase'] =
    activePeriod.kind !== 'lesson'
      ? dutyLabel && !dutyLabel.includes('No Duty') && !dutyLabel.endsWith('Indoor')
        ? 'duty'
        : 'break'
      : remainingSec <= 300
        ? 'final-5'
        : progressPct < 15
          ? 'starter'
          : progressPct < 82
            ? 'main'
            : 'plenary';

  return {
    mode,
    weatherMode,
    weekday: clock.weekday,
    qatarTimeLabel: clock.hhmm,
    activePeriod,
    activeSlot: findSlot(activePeriod.id),
    activeDutyLabel: dutyLabel,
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
