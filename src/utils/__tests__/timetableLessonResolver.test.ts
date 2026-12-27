import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import { createDefaultBellSchedule } from '../schoolTimetableEngine';
import { resolveLiveRoomTimetableState } from '../timetableLessonResolver';

test('Live Room Controls timetable resolver detects live period class, room, and current curriculum lesson', () => {
  const db = createSeedDatabase();
  db.settings.schedule.simulatedDate = '2026-09-07'; // Term 1 Week 2 (Mon)
  db.settings.schedule.schoolBellSchedule = createDefaultBellSchedule();
  db.settings.schedule.teacherTimetables = {
    'teacher-1': {
      teacherId: 'teacher-1',
      showLiveTimer: true,
      slots: [
        { day: 'Sun', periodId: 'p1', className: '3A', room: 'Computing Lab 1' },
        { day: 'Mon', periodId: 'p3', className: '5A', room: 'Computing Lab 2', note: 'Use micro:bit kits' },
        { day: 'Mon', periodId: 'p5', className: '6A', room: 'Computing Lab 1' },
      ],
    },
  };

  // Monday 2026-09-07 09:30 Qatar time (UTC+3 => 06:30 UTC) -> inside Period 3 (09:20–10:10)
  const monPeriod3 = new Date('2026-09-07T06:30:00Z');
  const state = resolveLiveRoomTimetableState({
    db,
    teacherId: 'teacher-1',
    isAdmin: false,
    assignedClasses: ['3A', '5A', '6A'],
    selectedClass: '',
    now: monPeriod3,
  });

  assert.equal(state.status, 'live');
  assert.equal(state.timetableSuggestedClass, '5A');
  assert.equal(state.liveClassSlot?.period.id, 'p3');
  assert.equal(state.liveClassSlot?.slot.className, '5A');
  assert.equal(state.liveClassSlot?.slot.room, 'Computing Lab 2');
  assert.equal(state.liveClassSlot?.slot.note, 'Use micro:bit kits');
  assert.equal(state.liveClassSlot?.remainingMin, 40);
  assert.ok(state.selectedClassLesson?.lesson, 'should resolve a current lesson for 5A');
  assert.equal(state.selectedClassLesson?.yearGroup, 'Year 5');
  assert.equal(state.nextClassSlot?.slot.className, '6A');
  assert.equal(state.nextClassSlot?.isToday, true);
});

test('Live Room Controls timetable resolver finds next class during break and across weekend', () => {
  const db = createSeedDatabase();
  db.settings.schedule.simulatedDate = '2026-09-07';
  db.settings.schedule.schoolBellSchedule = createDefaultBellSchedule();
  db.settings.schedule.teacherTimetables = {
    'teacher-1': {
      teacherId: 'teacher-1',
      showLiveTimer: true,
      slots: [
        { day: 'Sun', periodId: 'p1', className: '3A', room: 'Lab 1' },
        { day: 'Mon', periodId: 'p3', className: '4A', room: 'Lab 1' },
      ],
    },
  };

  // Monday 09:05 Qatar time (06:05 UTC) -> Morning Break (08:55–09:20)
  const monBreak = new Date('2026-09-07T06:05:00Z');
  const breakState = resolveLiveRoomTimetableState({
    db,
    teacherId: 'teacher-1',
    isAdmin: true,
    assignedClasses: [],
    selectedClass: '',
    now: monBreak,
  });
  assert.equal(breakState.status, 'break-or-free');
  assert.equal(breakState.timetableSuggestedClass, '4A');
  assert.equal(breakState.nextClassSlot?.day, 'Mon');
  assert.equal(breakState.nextClassSlot?.isToday, true);
  assert.equal(breakState.selectedClassLesson?.yearGroup, 'Year 4');

  // Friday 12:00 Qatar time (09:00 UTC) -> weekend wraps to Sunday Period 1 (3A)
  const friNoon = new Date('2026-09-11T09:00:00Z');
  const weekendState = resolveLiveRoomTimetableState({
    db,
    teacherId: 'teacher-1',
    isAdmin: true,
    assignedClasses: [],
    selectedClass: '',
    now: friNoon,
  });
  assert.equal(weekendState.status, 'next-day');
  assert.equal(weekendState.timetableSuggestedClass, '3A');
  assert.equal(weekendState.nextClassSlot?.day, 'Sun');
  assert.equal(weekendState.nextClassSlot?.isToday, false);
});

test('Live Room Controls timetable resolver honours Ramadan period mapping and forced class lesson overrides', () => {
  const db = createSeedDatabase();
  db.settings.schedule.simulatedDate = '2026-09-07';
  db.settings.schedule.schoolBellSchedule = {
    ...createDefaultBellSchedule(),
    forceRamadanMode: true,
  };
  db.settings.schedule.teacherTimetables = {
    'teacher-1': {
      teacherId: 'teacher-1',
      showLiveTimer: true,
      slots: [
        // Saved under Normal p1; Ramadan Period 1 is r_p1 (08:10–08:45)
        { day: 'Mon', periodId: 'p1', className: '6A', room: 'Lab 1' },
      ],
    },
  };

  const targetLesson = db.lessons.find((l) => l.unitId.startsWith('y6-') && l.lessonNumber === 4);
  assert.ok(targetLesson, 'expected a Year 6 Lesson 4 in seed data');
  db.settings.schedule.forcedLessonsByClass = {
    '6A': {
      unitId: targetLesson.unitId,
      lessonId: targetLesson.id,
      lockedToLesson: true,
      setAt: '2026-09-07T00:00:00Z',
    },
  };

  // Monday 08:20 Qatar time (05:20 UTC) -> inside Ramadan Period 1 (08:10–08:45)
  const ramadanP1 = new Date('2026-09-07T05:20:00Z');
  const state = resolveLiveRoomTimetableState({
    db,
    teacherId: 'teacher-1',
    isAdmin: false,
    assignedClasses: ['6A'],
    selectedClass: '6A',
    now: ramadanP1,
  });

  assert.equal(state.status, 'live');
  assert.equal(state.liveClassSlot?.slot.className, '6A');
  assert.equal(state.selectedClassLesson?.source, 'forced-class');
  assert.equal(state.selectedClassLesson?.lesson?.id, targetLesson.id);
});

test('Live Room Controls timetable resolver handles unconfigured timetable gracefully', () => {
  const db = createSeedDatabase();
  db.settings.schedule.teacherTimetables = {};

  const state = resolveLiveRoomTimetableState({
    db,
    teacherId: 'teacher-1',
    isAdmin: true,
    assignedClasses: [],
    selectedClass: '3A',
    now: new Date('2026-09-07T06:30:00Z'),
  });

  assert.equal(state.status, 'unconfigured');
  assert.equal(state.hasTimetableSlots, false);
  assert.equal(state.timetableSuggestedClass, null);
  assert.ok(state.selectedClassLesson?.lesson, 'still resolves calendar lesson for selected class');
});
