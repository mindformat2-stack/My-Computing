import type { AcademicCalendarWeek, Lesson, ScheduleSettings, TermId, YearGroup } from '../types/afl';

/**
 * Official Newton Group Academic Year 2026–2027 Calendar (Qatar Sun–Thu weeks)
 * Full 3-Term KS2 Computing Schedule (Units 1–6 across Terms 1, 2 & 3).
 *
 * Term 1 (Units 1 & 2 — 75 teaching days · 25-Mark Continuous Practical Assessment, No Written Exams): Sun 30 Aug 2026 – Thu 17 Dec 2026
 *   - Midterm Practical Assessments: Sun 18 Oct – Thu 22 Oct 2026 (Week 6)
 *   - Term 1 Midterm Break (Holiday — skipped): Sun 25 Oct – Thu 29 Oct 2026
 *   - Term 1 Practical Portfolio & Mark Moderation (/25): Thu 3 Dec – Sun 13 Dec 2026 (Weeks 11–12)
 *   - End of Term 1 Showcase: Thu 17 Dec 2026 (Qatar National Day: Fri 18 Dec 2026)
 *
 * Term 2 (Units 3 & 4 — 55 teaching days · 25-Mark Continuous Practical Assessment, No Written Exams): Mon 4 Jan 2027 – Tue 30 Mar 2027
 *   - Staff Return: Sun 3 Jan 2027
 *   - Mid-term Practical Checkpoint: Sun 31 Jan – Thu 4 Feb 2027 (Week 5)
 *   - Ramadan Begins: Sun 7 Feb 2027 · National Sports Day: Tue 9 Feb 2027 (Week 6)
 *   - Eid Al Fitr Break (Holiday — skipped): Sun 7 Mar – Thu 11 Mar 2027
 *   - Term 2 Practical Portfolio & Mark Moderation (/25): Mon 15 Mar – Tue 23 Mar 2027 (Weeks 10–11)
 *   - Western Holiday: Sun 28 Mar 2027 · End of Term 2: Tue 30 Mar 2027
 *
 * Term 3 (Units 5 & 6 — 55 teaching days · 25-Mark Continuous Practical Assessment, No Written Exams): Sun 4 Apr 2027 – Thu 24 Jun 2027
 *   - Mid-term Practical Checkpoint: Sun 2 May – Thu 6 May 2027 (Week 5)
 *   - Eid Al Adha Break (Holiday — skipped): Sun 16 May – Thu 20 May 2027
 *   - Term 3 Practical Showcase & Mark Moderation (/25): Tue 8 Jun – Wed 16 Jun 2027 (Weeks 9–10)
 *   - End of Term 3: Thu 24 Jun 2027
 */
export const ACADEMIC_CALENDAR_WEEKS: AcademicCalendarWeek[] = [
  // ======================== TERM 1 (UNITS 1 & 2 — 12 LESSONS ACROSS 75 TEACHING DAYS) ========================
  {
    id: 'T1-W01',
    term: 'Term 1',
    teachingWeekNumber: 1,
    label: 'Week 1',
    startDate: '2026-08-30',
    endDate: '2026-09-03',
    dateRangeLabel: 'Sun 30 Aug – Thu 3 Sep 2026',
    specialEvent: 'Start of Term 1 · Unit 1 Launch',
  },
  {
    id: 'T1-W02',
    term: 'Term 1',
    teachingWeekNumber: 2,
    label: 'Week 2',
    startDate: '2026-09-06',
    endDate: '2026-09-10',
    dateRangeLabel: 'Sun 6 – Thu 10 Sep 2026',
  },
  {
    id: 'T1-W03',
    term: 'Term 1',
    teachingWeekNumber: 3,
    label: 'Week 3',
    startDate: '2026-09-13',
    endDate: '2026-09-24',
    dateRangeLabel: 'Sun 13 – Thu 24 Sep 2026',
    teachingDays: 10,
    pacingGuidance:
      'Extended 2-week (10-day) Term 1 window. Use the extra session for guided practical consolidation, debugging practice, and EAL vocabulary retrieval.',
  },
  {
    id: 'T1-W04',
    term: 'Term 1',
    teachingWeekNumber: 4,
    label: 'Week 4',
    startDate: '2026-09-27',
    endDate: '2026-10-08',
    dateRangeLabel: 'Sun 27 Sep – Thu 8 Oct 2026',
    teachingDays: 10,
    pacingGuidance:
      'Extended 2-week (10-day) Term 1 window. Deepen practical artefact builds, verify RAG check-ins, and support absent-pupil catch-up before Unit 1 showcase.',
  },
  {
    id: 'T1-W05',
    term: 'Term 1',
    teachingWeekNumber: 5,
    label: 'Week 5',
    startDate: '2026-10-11',
    endDate: '2026-10-15',
    dateRangeLabel: 'Sun 11 – Thu 15 Oct 2026',
  },
  {
    id: 'T1-W06',
    term: 'Term 1',
    teachingWeekNumber: 6,
    label: 'Week 6',
    startDate: '2026-10-18',
    endDate: '2026-10-22',
    dateRangeLabel: 'Sun 18 – Thu 22 Oct 2026',
    specialEvent: 'Term 1 Mid-term Practical Assessments & Unit 1 Showcase (/25 Term Mark · No Written Exam)',
  },
  {
    id: 'T1-BREAK-HALF',
    term: 'Term 1',
    teachingWeekNumber: null,
    label: 'Term 1 Midterm Break',
    startDate: '2026-10-25',
    endDate: '2026-10-29',
    dateRangeLabel: 'Sun 25 – Thu 29 Oct 2026',
    isHoliday: true,
    specialEvent: 'School Holiday — Lessons pause automatically',
  },
  {
    id: 'T1-W07',
    term: 'Term 1',
    teachingWeekNumber: 7,
    label: 'Week 7',
    startDate: '2026-11-01',
    endDate: '2026-11-05',
    dateRangeLabel: 'Sun 1 – Thu 5 Nov 2026',
    specialEvent: 'Unit 2 Launch',
  },
  {
    id: 'T1-W08',
    term: 'Term 1',
    teachingWeekNumber: 8,
    label: 'Week 8',
    startDate: '2026-11-08',
    endDate: '2026-11-12',
    dateRangeLabel: 'Sun 8 – Thu 12 Nov 2026',
  },
  {
    id: 'T1-W09',
    term: 'Term 1',
    teachingWeekNumber: 9,
    label: 'Week 9',
    startDate: '2026-11-15',
    endDate: '2026-11-19',
    dateRangeLabel: 'Sun 15 – Thu 19 Nov 2026',
  },
  {
    id: 'T1-W10',
    term: 'Term 1',
    teachingWeekNumber: 10,
    label: 'Week 10',
    startDate: '2026-11-22',
    endDate: '2026-11-26',
    dateRangeLabel: 'Sun 22 – Thu 26 Nov 2026',
  },
  {
    id: 'T1-W11',
    term: 'Term 1',
    teachingWeekNumber: 11,
    label: 'Week 11',
    startDate: '2026-11-29',
    endDate: '2026-12-10',
    dateRangeLabel: 'Sun 29 Nov – Thu 10 Dec 2026',
    specialEvent: 'Term 1 Practical Moderation (3–13 Dec · /25 Term Mark · No Written Exam)',
    teachingDays: 10,
    pacingGuidance:
      'Extended 2-week (10-day) moderation window. Complete Unit 2 practical builds, moderate /25 continuous lab marks, and capture portfolio evidence.',
  },
  {
    id: 'T1-W12',
    term: 'Term 1',
    teachingWeekNumber: 12,
    label: 'Week 12',
    startDate: '2026-12-13',
    endDate: '2026-12-17',
    dateRangeLabel: 'Sun 13 – Thu 17 Dec 2026',
    specialEvent: 'End of Term 1 Showcase (Thu 17 Dec) · Qatar National Day (Fri 18 Dec)',
  },

  // ======================== TERM 2 (UNITS 3 & 4 — 12 TEACHING WEEKS) ========================
  {
    id: 'T2-W01',
    term: 'Term 2',
    teachingWeekNumber: 1,
    label: 'Week 1',
    startDate: '2027-01-04',
    endDate: '2027-01-07',
    dateRangeLabel: 'Mon 4 – Thu 7 Jan 2027',
    specialEvent: 'Start of Term 2 (Staff return Sun 3 Jan)',
  },
  {
    id: 'T2-W02',
    term: 'Term 2',
    teachingWeekNumber: 2,
    label: 'Week 2',
    startDate: '2027-01-10',
    endDate: '2027-01-14',
    dateRangeLabel: 'Sun 10 – Thu 14 Jan 2027',
  },
  {
    id: 'T2-W03',
    term: 'Term 2',
    teachingWeekNumber: 3,
    label: 'Week 3',
    startDate: '2027-01-17',
    endDate: '2027-01-21',
    dateRangeLabel: 'Sun 17 – Thu 21 Jan 2027',
  },
  {
    id: 'T2-W04',
    term: 'Term 2',
    teachingWeekNumber: 4,
    label: 'Week 4',
    startDate: '2027-01-24',
    endDate: '2027-01-28',
    dateRangeLabel: 'Sun 24 – Thu 28 Jan 2027',
  },
  {
    id: 'T2-W05',
    term: 'Term 2',
    teachingWeekNumber: 5,
    label: 'Week 5',
    startDate: '2027-01-31',
    endDate: '2027-02-04',
    dateRangeLabel: 'Sun 31 Jan – Thu 4 Feb 2027',
    specialEvent: 'Term 2 Mid-term Practical Checkpoint (Part of 25-Mark Term · No Written Exam)',
  },
  {
    id: 'T2-W06',
    term: 'Term 2',
    teachingWeekNumber: 6,
    label: 'Week 6',
    startDate: '2027-02-07',
    endDate: '2027-02-11',
    dateRangeLabel: 'Sun 7 – Thu 11 Feb 2027',
    specialEvent: 'Ramadan Begins (Sun 7 Feb) · Qatar National Sports Day (Tue 9 Feb) · Ramadan Timetable',
  },
  {
    id: 'T2-W07',
    term: 'Term 2',
    teachingWeekNumber: 7,
    label: 'Week 7',
    startDate: '2027-02-14',
    endDate: '2027-02-18',
    dateRangeLabel: 'Sun 14 – Thu 18 Feb 2027',
    specialEvent: 'Unit 4 Launch · Ramadan Timetable (35-min periods)',
  },
  {
    id: 'T2-W08',
    term: 'Term 2',
    teachingWeekNumber: 8,
    label: 'Week 8',
    startDate: '2027-02-21',
    endDate: '2027-02-25',
    dateRangeLabel: 'Sun 21 – Thu 25 Feb 2027',
  },
  {
    id: 'T2-W09',
    term: 'Term 2',
    teachingWeekNumber: 9,
    label: 'Week 9',
    startDate: '2027-02-28',
    endDate: '2027-03-04',
    dateRangeLabel: 'Sun 28 Feb – Thu 4 Mar 2027',
  },
  {
    id: 'T2-BREAK-EID',
    term: 'Term 2',
    teachingWeekNumber: null,
    label: 'Eid Al Fitr Break',
    startDate: '2027-03-07',
    endDate: '2027-03-11',
    dateRangeLabel: 'Sun 7 – Thu 11 Mar 2027',
    isHoliday: true,
    specialEvent: 'Eid Al Fitr School Holiday — Lessons pause automatically',
  },
  {
    id: 'T2-W10',
    term: 'Term 2',
    teachingWeekNumber: 10,
    label: 'Week 10',
    startDate: '2027-03-14',
    endDate: '2027-03-18',
    dateRangeLabel: 'Sun 14 – Thu 18 Mar 2027',
    specialEvent: 'Term 2 Practical Moderation begins (Mon 15 Mar · /25 Term Mark · No Written Exam)',
  },
  {
    id: 'T2-W11',
    term: 'Term 2',
    teachingWeekNumber: 11,
    label: 'Week 11',
    startDate: '2027-03-21',
    endDate: '2027-03-25',
    dateRangeLabel: 'Sun 21 – Thu 25 Mar 2027',
    specialEvent: 'Term 2 Practical Moderation concludes (Tue 23 Mar · /25 Term Mark)',
  },
  {
    id: 'T2-W12',
    term: 'Term 2',
    teachingWeekNumber: 12,
    label: 'Week 12',
    startDate: '2027-03-28',
    endDate: '2027-03-30',
    dateRangeLabel: 'Sun 28 – Tue 30 Mar 2027',
    specialEvent: 'Western Holiday (Sun 28 Mar) · End of Term 2 (Tue 30 Mar)',
    isCompressedWeek: true,
    teachingDays: 2,
    pacingGuidance:
      'Shortened 2-day week (Mon 29 – Tue 30 Mar). Combine Unit 4 Lesson 6 consolidation with Week 11 for classes timetabled on Sun/Wed/Thu.',
  },

  // ======================== TERM 3 (UNITS 5 & 6 — 12 TEACHING WEEKS) ========================
  {
    id: 'T3-W01',
    term: 'Term 3',
    teachingWeekNumber: 1,
    label: 'Week 1',
    startDate: '2027-04-04',
    endDate: '2027-04-08',
    dateRangeLabel: 'Sun 4 – Thu 8 Apr 2027',
    specialEvent: 'Start of Term 3 · Unit 5 Launch',
  },
  {
    id: 'T3-W02',
    term: 'Term 3',
    teachingWeekNumber: 2,
    label: 'Week 2',
    startDate: '2027-04-11',
    endDate: '2027-04-15',
    dateRangeLabel: 'Sun 11 – Thu 15 Apr 2027',
  },
  {
    id: 'T3-W03',
    term: 'Term 3',
    teachingWeekNumber: 3,
    label: 'Week 3',
    startDate: '2027-04-18',
    endDate: '2027-04-22',
    dateRangeLabel: 'Sun 18 – Thu 22 Apr 2027',
  },
  {
    id: 'T3-W04',
    term: 'Term 3',
    teachingWeekNumber: 4,
    label: 'Week 4',
    startDate: '2027-04-25',
    endDate: '2027-04-29',
    dateRangeLabel: 'Sun 25 – Thu 29 Apr 2027',
  },
  {
    id: 'T3-W05',
    term: 'Term 3',
    teachingWeekNumber: 5,
    label: 'Week 5',
    startDate: '2027-05-02',
    endDate: '2027-05-06',
    dateRangeLabel: 'Sun 2 – Thu 6 May 2027',
    specialEvent: 'Term 3 Mid-term Practical Checkpoint (Part of 25-Mark Term · No Written Exam)',
  },
  {
    id: 'T3-W06',
    term: 'Term 3',
    teachingWeekNumber: 6,
    label: 'Week 6',
    startDate: '2027-05-09',
    endDate: '2027-05-13',
    dateRangeLabel: 'Sun 9 – Thu 13 May 2027',
  },
  {
    id: 'T3-BREAK-ADHA',
    term: 'Term 3',
    teachingWeekNumber: null,
    label: 'Eid Al Adha Break',
    startDate: '2027-05-16',
    endDate: '2027-05-20',
    dateRangeLabel: 'Sun 16 – Thu 20 May 2027',
    isHoliday: true,
    specialEvent: 'Eid Al Adha School Holiday — Lessons pause automatically',
  },
  {
    id: 'T3-W07',
    term: 'Term 3',
    teachingWeekNumber: 7,
    label: 'Week 7',
    startDate: '2027-05-23',
    endDate: '2027-05-27',
    dateRangeLabel: 'Sun 23 – Thu 27 May 2027',
    specialEvent: 'Unit 6 Launch',
  },
  {
    id: 'T3-W08',
    term: 'Term 3',
    teachingWeekNumber: 8,
    label: 'Week 8',
    startDate: '2027-05-30',
    endDate: '2027-06-03',
    dateRangeLabel: 'Sun 30 May – Thu 3 Jun 2027',
  },
  {
    id: 'T3-W09',
    term: 'Term 3',
    teachingWeekNumber: 9,
    label: 'Week 9',
    startDate: '2027-06-06',
    endDate: '2027-06-10',
    dateRangeLabel: 'Sun 6 – Thu 10 Jun 2027',
    specialEvent: 'Term 3 Practical Project Moderation begins (Tue 8 Jun · /25 Term Mark · No Written Exam)',
  },
  {
    id: 'T3-W10',
    term: 'Term 3',
    teachingWeekNumber: 10,
    label: 'Week 10',
    startDate: '2027-06-13',
    endDate: '2027-06-17',
    dateRangeLabel: 'Sun 13 – Thu 17 Jun 2027',
    specialEvent: 'Term 3 Practical Project Moderation concludes (Wed 16 Jun · /25 Term Mark)',
  },
  {
    id: 'T3-W11',
    term: 'Term 3',
    teachingWeekNumber: 11,
    label: 'Week 11',
    startDate: '2027-06-20',
    endDate: '2027-06-22',
    dateRangeLabel: 'Sun 20 – Tue 22 Jun 2027',
    specialEvent: 'Project Build & Showcase Prep',
    isCompressedWeek: true,
    teachingDays: 3,
    pacingGuidance:
      'Compressed 3-day week (Sun–Tue). Pair Unit 6 Lesson 5 practical build with Lesson 6 AfL sign-off so classes meeting once weekly complete the full unit.',
  },
  {
    id: 'T3-W12',
    term: 'Term 3',
    teachingWeekNumber: 12,
    label: 'Week 12',
    startDate: '2027-06-23',
    endDate: '2027-06-24',
    dateRangeLabel: 'Wed 23 – Thu 24 Jun 2027',
    specialEvent: 'End of Term 3 Showcase (Thu 24 Jun)',
    isCompressedWeek: true,
    teachingDays: 2,
    pacingGuidance:
      'Compressed 2-day showcase week (Wed–Thu). Use for Unit 6 peer showcase, certificates, and Home Learning Pack quiz sign-off; Sun–Tue classes finish in Week 11.',
  },
];

export function getTermWeeks(term: TermId, includeHolidays = true): AcademicCalendarWeek[] {
  return ACADEMIC_CALENDAR_WEEKS.filter(
    (w) => w.term === term && (includeHolidays || !w.isHoliday)
  );
}

export function getTeachingWeeksForTerm(term: TermId): AcademicCalendarWeek[] {
  return ACADEMIC_CALENDAR_WEEKS.filter((w) => w.term === term && !w.isHoliday);
}

export function getScheduleKey(yearGroup: YearGroup, term: TermId): string {
  return `${yearGroup}::${term}`;
}

export function getWeekOverrideKey(yearGroup: YearGroup, weekId: string): string {
  return `${yearGroup}::${weekId}`;
}

/**
 * Formats a Date object as YYYY-MM-DD in the user's local timezone (avoids UTC day-shift bugs).
 */
export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats the current local date and time in a clear, conventional international format.
 */
export function formatLocalDateTimeLabel(date: Date = new Date()): string {
  return date.toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Returns the effective reference date string (YYYY-MM-DD) used for automatic academic calendar scheduling.
 * Uses local system date & time unless the teacher has explicitly set a preview date.
 * If today is before Term 1 starts (30 Aug 2026) and no simulated date is set, defaults cleanly to
 * Term 1 Week 1 ('2026-08-30').
 */
export function getEffectiveReferenceDate(
  schedule: ScheduleSettings,
  now: Date = new Date()
): {
  isoDate: string;
  isSimulated: boolean;
  isPreTermFloor: boolean;
  localTimeLabel: string;
} {
  const localTimeLabel = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (schedule.simulatedDate) {
    return {
      isoDate: schedule.simulatedDate,
      isSimulated: true,
      isPreTermFloor: false,
      localTimeLabel,
    };
  }
  const todayIso = getLocalIsoDate(now);
  if (todayIso < '2026-08-30') {
    return {
      isoDate: '2026-08-30',
      isSimulated: false,
      isPreTermFloor: true,
      localTimeLabel,
    };
  }
  return {
    isoDate: todayIso,
    isSimulated: false,
    isPreTermFloor: false,
    localTimeLabel,
  };
}

const TERM_ORDER: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

/**
 * Resolves the active current term and any completed earlier ("Past Learning") terms
 * strictly from the current date/time (or teacher override / manual mode).
 * Future terms are intentionally excluded from pupil views.
 */
export function getEffectiveTermContext(
  schedule: ScheduleSettings,
  now: Date = new Date()
): {
  currentTerm: TermId;
  pastTerms: TermId[];
  isoDate: string;
  isSimulated: boolean;
  localTimeLabel: string;
} {
  const ref = getEffectiveReferenceDate(schedule, now);

  let currentTerm: TermId;
  if (schedule.unlockMode === 'manual') {
    currentTerm = schedule.activeTerm;
  } else {
    if (ref.isoDate >= '2027-04-04') {
      currentTerm = 'Term 3';
    } else if (ref.isoDate >= '2027-01-04') {
      currentTerm = 'Term 2';
    } else {
      currentTerm = 'Term 1';
    }
  }

  const currentIdx = TERM_ORDER.indexOf(currentTerm);
  const pastTerms = TERM_ORDER.slice(0, Math.max(0, currentIdx));

  return {
    currentTerm,
    pastTerms,
    isoDate: ref.isoDate,
    isSimulated: ref.isSimulated,
    localTimeLabel: ref.localTimeLabel,
  };
}

export interface ResolvedWeekSlot {
  week: AcademicCalendarWeek;
  lesson: Lesson | null;
  status: 'current' | 'unlocked' | 'locked' | 'holiday';
  overrideApplied: 'unlocked' | 'locked' | null;
}

/**
 * Resolves the ordered list of teaching weeks (plus holiday markers) for a Year Group & Term,
 * applying both automatic 2026–2027 academic calendar date/time release and the teacher's custom lesson order & overrides.
 */
export function resolveTermSchedule(params: {
  yearGroup: YearGroup;
  term: TermId;
  lessons: Lesson[];
  unitIdsForTerm: string[];
  schedule: ScheduleSettings;
  now?: Date;
}): ResolvedWeekSlot[] {
  const { yearGroup, term, lessons, unitIdsForTerm, schedule, now } = params;
  const allWeeks = getTermWeeks(term, true);
  const key = getScheduleKey(yearGroup, term);
  const customOrder = schedule.weeklyLessonOrder[key];

  // Build ordered list of lessons for this Year Group + Term using teacher custom order when present
  const termLessonsPool = lessons.filter((l) => unitIdsForTerm.includes(l.unitId));
  const lessonById = new Map(termLessonsPool.map((l) => [l.id, l]));

  let orderedLessons: Lesson[] = [];
  if (customOrder && customOrder.length > 0) {
    const used = new Set<string>();
    for (const id of customOrder) {
      const found = lessonById.get(id);
      if (found) {
        orderedLessons.push(found);
        used.add(id);
      }
    }
    const remaining = termLessonsPool
      .filter((l) => !used.has(l.id))
      .sort((a, b) => {
        const uDiff = unitIdsForTerm.indexOf(a.unitId) - unitIdsForTerm.indexOf(b.unitId);
        if (uDiff !== 0) return uDiff;
        return a.lessonNumber - b.lessonNumber;
      });
    orderedLessons = [...orderedLessons, ...remaining];
  } else {
    orderedLessons = [...termLessonsPool].sort((a, b) => {
      const uDiff = unitIdsForTerm.indexOf(a.unitId) - unitIdsForTerm.indexOf(b.unitId);
      if (uDiff !== 0) return uDiff;
      return a.lessonNumber - b.lessonNumber;
    });
  }

  const { isoDate } = getEffectiveReferenceDate(schedule, now);
  const manualCap = schedule.manualUnlockedWeekByTerm[key] ?? 1;

  // Determine which teaching week is the "current" week
  let currentTeachingWeekId: string | null = null;
  const teachingWeeks = allWeeks.filter((w) => !w.isHoliday);

  if (schedule.unlockMode === 'calendar-auto') {
    for (const w of teachingWeeks) {
      if (isoDate >= w.startDate && isoDate <= w.endDate) {
        currentTeachingWeekId = w.id;
        break;
      }
    }
    // If date falls in a weekend/holiday between weeks, pick the latest started week
    if (!currentTeachingWeekId) {
      const started = teachingWeeks.filter((w) => isoDate >= w.startDate);
      if (started.length > 0) {
        currentTeachingWeekId = started[started.length - 1].id;
      }
    }
  } else {
    const targetWeek = teachingWeeks.find((w) => w.teachingWeekNumber === manualCap);
    currentTeachingWeekId = targetWeek?.id ?? teachingWeeks[0]?.id ?? null;
  }

  let lessonCursor = 0;
  return allWeeks.map((week) => {
    if (week.isHoliday) {
      return {
        week,
        lesson: null,
        status: 'holiday',
        overrideApplied: null,
      };
    }

    const lesson = orderedLessons[lessonCursor] ?? null;
    lessonCursor += 1;

    const overrideKey = getWeekOverrideKey(yearGroup, week.id);
    const override = schedule.weekOverrides[overrideKey] ?? null;

    let unlockedByRule = false;
    if (schedule.unlockMode === 'calendar-auto') {
      unlockedByRule = isoDate >= week.startDate;
    } else {
      unlockedByRule = (week.teachingWeekNumber ?? 99) <= manualCap;
    }

    const isUnlocked =
      override === 'unlocked' ? true : override === 'locked' ? false : unlockedByRule;

    let status: ResolvedWeekSlot['status'] = 'locked';
    if (isUnlocked) {
      status = week.id === currentTeachingWeekId ? 'current' : 'unlocked';
    }

    return {
      week,
      lesson,
      status,
      overrideApplied: override,
    };
  });
}

export function formatShortQatarDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
