import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import type { StaffAccount, Student, TeacherTimetable } from '../../types/afl';
import { parseStudentTransferCsv } from '../classroomGovernance';
import { buildUtf8Csv, escapeSafeCsvCell, splitArabicAwareName } from '../csvExportHelper';
import {
  buildMasterDutyCoverage,
  createDefaultBellSchedule,
  getLivePeriodStatus,
} from '../schoolTimetableEngine';

const ROOT = process.cwd();
const readRepoFile = (relPath: string) => readFileSync(resolve(ROOT, relPath), 'utf8');

describe('Wave C — School Operations, Timetable Safeguarding, SIMS CSV & Print Parity', () => {
  it('separates safeguardingAlerts from doubleBookedAlerts and flags unstaffed gates / gate+club overlaps', () => {
    const schedule = createDefaultBellSchedule();
    const staff: StaffAccount[] = [
      {
        id: 't1',
        displayName: 'Mr Tariq',
        email: 'tariq@example.edu',
        role: 'teacher',
        active: true,
        assignedClasses: ['4A'],
        assignedYearGroups: ['Year 4'],
        createdBy: 'admin',
        createdAt: '2026-09-01T00:00:00Z',
      },
    ];
    const timetables: Record<string, TeacherTimetable> = {
      t1: {
        teacherId: 't1',
        showLiveTimer: true,
        slots: [],
        breakDuties: {
          Sun: { break1Zone: 1, break2Zone: 2 },
        },
        afterSchoolDuties: {
          Sun: { location: 'villa-1-gate' },
        },
        afterSchoolClub: {
          enabled: true,
          day: 'Sun',
          room: 'computer-lab',
          clubName: 'Coding Club',
          startTime: '13:40',
          endTime: '14:20',
        },
        updatedAt: '2026-09-01T00:00:00Z',
      },
    };

    const coverage = buildMasterDutyCoverage(
      schedule,
      timetables,
      staff,
      new Date('2026-12-27T06:00:00Z') // Sunday 09:00 Qatar
    );
    const sun = coverage.find((d) => d.day === 'Sun')!;
    assert.equal(sun.doubleBookedAlerts.length, 0, 'zone double-booking must remain 0');
    assert.ok(
      sun.safeguardingAlerts.some((a) => /villa 3/i.test(a)),
      'must flag unstaffed Villa 3 gate'
    );
    assert.ok(
      sun.safeguardingAlerts.some((a) => /overlap|club/i.test(a)),
      'must flag same-teacher gate + club overlap'
    );
  });

  it('prevents an active lesson countdown (P7) from being hijacked by an overlapping dismissal gate/club window', () => {
    const schedule = createDefaultBellSchedule();
    const lastLesson = [...schedule.normalPeriods].reverse().find((p) => p.kind === 'lesson')!;
    // Create a Sunday timestamp 5 minutes into the last normal lesson (Qatar is UTC+3)
    const [hh, mm] = lastLesson.startTime.split(':').map(Number);
    const totalUtcMin = hh * 60 + mm + 5 - 180;
    const utcH = Math.floor(totalUtcMin / 60);
    const utcM = totalUtcMin % 60;
    const sunDuringLastLesson = new Date(
      Date.UTC(2026, 11, 27, utcH, utcM, 0) // 2026-12-27 is Sunday
    );

    const tt: TeacherTimetable = {
      teacherId: 't1',
      showLiveTimer: true,
      slots: [
        {
          day: 'Sun',
          periodId: lastLesson.id,
          className: '5A',
          room: 'ICT Lab',
        },
      ],
      afterSchoolDuties: { Sun: { location: 'villa-1-gate' } },
      afterSchoolClub: {
        enabled: true,
        day: 'Sun',
        room: 'computer-lab',
        clubName: 'Robotics',
        startTime: lastLesson.startTime,
        endTime: '14:20',
      },
      updatedAt: '2026-09-01T00:00:00Z',
    };

    const status = getLivePeriodStatus(schedule, tt, sunDuringLastLesson);
    assert.equal(status.activePeriod?.id, lastLesson.id);
    assert.equal(status.activeSlot?.className, '5A');
  });

  it('keeps Ramadan dismissal gate duty active at 12:35–12:50 Qatar time even when clubs pause', () => {
    const schedule = {
      ...createDefaultBellSchedule(),
      forceRamadanMode: true,
    };
    const tt: TeacherTimetable = {
      teacherId: 't1',
      showLiveTimer: true,
      slots: [],
      afterSchoolDuties: { Sun: { location: 'villa-3-gate' } },
      updatedAt: '2026-09-01T00:00:00Z',
    };
    // 12:40 Qatar = 09:40 UTC on Sunday 2026-12-27
    const ramadanGateTime = new Date(Date.UTC(2026, 11, 27, 9, 40, 0));
    const status = getLivePeriodStatus(schedule, tt, ramadanGateTime);
    assert.equal(status.mode, 'ramadan');
    assert.ok(
      (status.activeDutyLabel ?? '').toLowerCase().includes('villa 3'),
      `expected Villa 3 Ramadan dismissal gate duty, got: ${status.activeDutyLabel}`
    );
  });

  it('splits compound Arabic forenames and Gulf sun-letter surnames accurately', () => {
    const base = {
      code: 'X1',
      className: '4A',
      yearGroup: 'Year 4' as const,
      active: true,
    };

    assert.deepEqual(
      splitArabicAwareName({ ...base, displayName: 'Abd Al-Rahman Al-Mansoor' }),
      { forename: 'Abd Al-Rahman', surname: 'Al-Mansoor' }
    );
    assert.deepEqual(
      splitArabicAwareName({ ...base, displayName: 'Noor As-Suwaidi' }),
      { forename: 'Noor', surname: 'As-Suwaidi' }
    );
    assert.deepEqual(
      splitArabicAwareName({ ...base, displayName: 'Omar Ash-Sharif' }),
      { forename: 'Omar', surname: 'Ash-Sharif' }
    );
    assert.deepEqual(
      splitArabicAwareName({ ...base, displayName: 'Tariq Al-Thani' }),
      { forename: 'Tariq', surname: 'Al-Thani' }
    );
  });

  it('parses RFC-4180 doubled quotes in SIMS transfer CSV and keeps code separate from AdNo/UPN', () => {
    const csv = [
      'Code,AdNo,UPN,Forename,Surname,Class,Year',
      '5B01,10452,Q8012026001,"Omar ""JJ""",Al-Kuwari,5B,Year 5',
    ].join('\r\n');

    const { rows, errors } = parseStudentTransferCsv(csv, []);
    assert.equal(errors.length, 0);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].code, '5B01');
    assert.ok(rows[0].firstName.includes('Omar "JJ"'));
  });

  it('neutralises spreadsheet formula injection and outputs single UTF-8 BOM + CRLF', () => {
    assert.equal(escapeSafeCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
    assert.equal(escapeSafeCsvCell('+1234'), `"'+1234"`);
    assert.equal(escapeSafeCsvCell('-20'), `"'-20"`);
    assert.equal(escapeSafeCsvCell('@SUM(A1:A2)'), `"'@SUM(A1:A2)"`);

    const built = buildUtf8Csv(['Name', 'Formula'], [['Ali', '=1+1']]);
    assert.ok(built.startsWith('\uFEFF'));
    assert.ok(!built.startsWith('\uFEFF\uFEFF'));
    assert.ok(built.includes('\r\n'));
  });

  it('enforces house-style print sanitisation, landscape STP CSS, and single BOM in Yearbook export', () => {
    const yearbook = readRepoFile('src/components/teacher/ReportCommentsAndYearbookPanel.tsx');
    const stp = readRepoFile('src/components/teacher/ShortTermPlanningSheet.tsx');
    const printHelper = readRepoFile('src/utils/printHelper.ts');

    assert.ok(
      !yearbook.includes('\\uFEFF\\uFEFF') && !yearbook.includes('`\\uFEFF${buildUtf8Csv'),
      'Yearbook export must not prepend a double UTF-8 BOM'
    );
    assert.ok(
      stp.includes('buildHouseStylePrintCss({ landscape: true })'),
      'ShortTermPlanningSheet Drive export must use landscape house-style CSS'
    );
    assert.ok(
      printHelper.includes('<script') && printHelper.includes('javascript:'),
      'printHelper must sanitise script tags and javascript: URLs'
    );
  });
});
