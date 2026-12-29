import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import type { StaffAccount, Student, TeacherTimetable } from '../../types/afl';
import { buildUtf8Csv, escapeSafeCsvCell, splitArabicAwareName } from '../csvExportHelper';
import {
  buildOfficialGradingKeyHtml,
  getAchievementGradeFromMark25,
  getAchievementGradeFromPct,
  mapAchievementToBsoBand,
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
} from '../schoolGradingSystem';
import {
  buildSimsReportCommentsCsv,
  generateTermReportCommentForPupil,
  verifyParentPortalAccess,
} from '../schoolIntelligenceEngine';
import {
  buildMasterDutyCoverage,
  createDefaultBellSchedule,
  getBreakDutyDisplayForDay,
  getEffectiveWeatherBreakMode,
  getLivePeriodStatus,
  isBreakOutdoor,
} from '../schoolTimetableEngine';

describe('Timetable Weather Break Modes, 7 Outdoor Zones, After-School Duty & Club', () => {
  it('resolves all 3 weather break modes and today-only override accurately', () => {
    assert.equal(isBreakOutdoor('both-inside', 1), false);
    assert.equal(isBreakOutdoor('both-inside', 2), false);
    assert.equal(isBreakOutdoor('first-outside-second-inside', 1), true);
    assert.equal(isBreakOutdoor('first-outside-second-inside', 2), false);
    assert.equal(isBreakOutdoor('both-outside', 1), true);
    assert.equal(isBreakOutdoor('both-outside', 2), true);

    const schedule = {
      ...createDefaultBellSchedule(),
      weatherBreakMode: 'both-outside' as const,
      todayWeatherOverride: { dateIso: '2026-12-28', mode: 'both-inside' as const },
    };
    const sameDay = new Date('2026-12-28T06:00:00.000Z');
    const nextDay = new Date('2026-12-29T06:00:00.000Z');
    assert.deepEqual(getEffectiveWeatherBreakMode(schedule, sameDay), {
      mode: 'both-inside',
      isTodayOverride: true,
    });
    assert.deepEqual(getEffectiveWeatherBreakMode(schedule, nextDay), {
      mode: 'both-outside',
      isTodayOverride: false,
    });
  });

  it('switches cleanly between outdoor zones 1-7 and indoor areas without losing saved outdoor zones', () => {
    const timetable: TeacherTimetable = {
      teacherId: 't1',
      slots: [],
      showLiveTimer: true,
      breakDuties: {
        Sun: {
          break1Zone: 4,
          break2Zone: 7,
          break1IndoorArea: 'Main Hall',
          break2IndoorArea: 'Classroom',
        },
      },
    };
    const outsideSchedule = {
      ...createDefaultBellSchedule(),
      weatherBreakMode: 'first-outside-second-inside' as const,
      outdoorZoneLabels: { 4: 'Shaded Courtyard' },
    };

    const b1 = getBreakDutyDisplayForDay(outsideSchedule, timetable, 'Sun', 1);
    const b2 = getBreakDutyDisplayForDay(outsideSchedule, timetable, 'Sun', 2);
    assert.equal(b1.isOutdoor, true);
    assert.ok(b1.label.includes('Zone 4 · Shaded Courtyard'));
    assert.equal(b2.isOutdoor, false);
    assert.ok(b2.label.includes('Classroom'));
  });

  it('detects live After-School Gate Duty (13:30-13:45) and Weekly After-School Club (13:40-14:20)', () => {
    const schedule = createDefaultBellSchedule();
    const timetable: TeacherTimetable = {
      teacherId: 't1',
      slots: [],
      showLiveTimer: true,
      afterSchoolDuties: {
        Mon: { location: 'villa-1-gate' },
      },
      afterSchoolClub: {
        enabled: true,
        day: 'Tue',
        room: 'computer-lab',
        clubName: 'Robotics Club',
        startTime: '13:40',
        endTime: '14:20',
      },
    };

    // Monday 2026-12-28 13:35 Qatar time = 10:35 UTC
    const monGate = getLivePeriodStatus(schedule, timetable, new Date('2026-12-28T10:35:00.000Z'));
    assert.equal(monGate.phase, 'duty');
    assert.ok(monGate.activeDutyLabel?.includes('Villa 1 Gate'));

    // Tuesday 2026-12-29 14:00 Qatar time = 11:00 UTC
    const tueClub = getLivePeriodStatus(schedule, timetable, new Date('2026-12-29T11:00:00.000Z'));
    assert.equal(tueClub.phase, 'club');
    assert.ok(tueClub.activeDutyLabel?.includes('Robotics Club'));
    assert.ok(tueClub.activeDutyLabel?.includes('Computer Lab'));
  });

  it('detects double-booked outdoor zones in buildMasterDutyCoverage', () => {
    const schedule = { ...createDefaultBellSchedule(), weatherBreakMode: 'both-outside' as const };
    const staff: StaffAccount[] = [
      {
        id: 't1',
        email: 'a@school.qa',
        displayName: 'Teacher A',
        role: 'teacher',
        assignedClasses: ['4A'],
        assignedYearGroups: ['Year 4'],
        active: true,
        createdBy: 'Admin',
        createdAt: '2026-09-01T00:00:00Z',
      },
      {
        id: 't2',
        email: 'b@school.qa',
        displayName: 'Teacher B',
        role: 'teacher',
        assignedClasses: ['4B'],
        assignedYearGroups: ['Year 4'],
        active: true,
        createdBy: 'Admin',
        createdAt: '2026-09-01T00:00:00Z',
      },
    ];
    const timetables: Record<string, TeacherTimetable> = {
      t1: { teacherId: 't1', slots: [], showLiveTimer: true, breakDuties: { Sun: { break1Zone: 3 } } },
      t2: { teacherId: 't2', slots: [], showLiveTimer: true, breakDuties: { Sun: { break1Zone: 3 } } },
    };
    const cov = buildMasterDutyCoverage(schedule, timetables, staff);
    const sun = cov.find((d) => d.day === 'Sun')!;
    assert.equal(sun.doubleBookedAlerts.length, 1);
    assert.ok(sun.doubleBookedAlerts[0].includes('Zone 3'));
  });
});

describe('Official School Grading (M/WD/P/C/D) & Effort (1-5) System', () => {
  it('maps percentages, marks out of 25, and BSO bands accurately', () => {
    assert.equal(getAchievementGradeFromPct(95), 'M');
    assert.equal(getAchievementGradeFromPct(84), 'WD');
    assert.equal(getAchievementGradeFromPct(72), 'P');
    assert.equal(getAchievementGradeFromPct(60), 'C');
    assert.equal(getAchievementGradeFromPct(42), 'D');
    assert.equal(getAchievementGradeFromPct(null), 'Unassessed');

    assert.equal(getAchievementGradeFromMark25(23), 'M');
    assert.equal(getAchievementGradeFromMark25(20.5), 'WD');
    assert.equal(getAchievementGradeFromMark25(17.5), 'P');
    assert.equal(getAchievementGradeFromMark25(15), 'C');
    assert.equal(getAchievementGradeFromMark25(11), 'D');

    assert.equal(mapAchievementToBsoBand('M'), 'Greater Depth');
    assert.equal(mapAchievementToBsoBand('WD'), 'Greater Depth');
    assert.equal(mapAchievementToBsoBand('P'), 'Expected');
    assert.equal(mapAchievementToBsoBand('C'), 'Expected');
    assert.equal(mapAchievementToBsoBand('D'), 'Working Towards');
  });

  it('honors teacher overrides and exports official Achievement & Effort columns to SIMS CSV', () => {
    const db = createSeedDatabase();
    const student = db.students[0];
    db.settings.schedule.termAchievementOverrides = {
      [`${student.code}::Term 1`]: 'WD',
    };
    db.settings.schedule.termEffortOverrides = {
      [`${student.code}::Term 1`]: 1,
    };

    const ach = resolvePupilTermAchievement({ db, studentCode: student.code, term: 'Term 1' });
    const eff = resolvePupilTermEffort({ db, studentCode: student.code, term: 'Term 1' });
    assert.equal(ach.code, 'WD');
    assert.equal(ach.isOverride, true);
    assert.equal(eff.code, 1);
    assert.equal(eff.label, 'Excellent');

    const row = generateTermReportCommentForPupil(db, student, 'Term 1', 'formal-british');
    assert.equal(row.achievementCode, 'WD');
    assert.equal(row.effortCode, 1);
    assert.ok(row.comment.includes('Well-developed'));
    assert.ok(row.comment.includes('Excellent (1)'));

    const csv = buildSimsReportCommentsCsv([row]);
    assert.ok(csv.includes('"Achievement Grade"'));
    assert.ok(csv.includes('"Effort Grade"'));
    assert.ok(csv.includes('"WD"'));
    assert.ok(csv.includes('"Excellent"'));
  });

  it('renders verbatim official school grading & effort key table HTML', () => {
    const html = buildOfficialGradingKeyHtml();
    assert.ok(html.includes('Academic Achievement and Development'));
    assert.ok(html.includes('Mastery Level'));
    assert.ok(html.includes('Well-developed - above the required level'));
    assert.ok(html.includes('Proficient – demonstrating a good understanding of the required level'));
    assert.ok(html.includes('Capable - working at the required level'));
    assert.ok(html.includes('Developing – working towards the required level'));
    assert.ok(html.includes('Cause for Concern'));
  });
});

describe('Master Five-Team Enhancement Suite (Waves 1-4)', () => {
  it('enforces FAM- prefix and child name token matching in verifyParentPortalAccess', () => {
    const db = createSeedDatabase();
    const pupil = db.students[0];
    const firstName = pupil.firstName || pupil.displayName.split(' ')[0];

    // Bare desk code must be rejected
    const bareResult = verifyParentPortalAccess(pupil.code, firstName, db.students);
    assert.equal(bareResult.ok, false);
    if (!bareResult.ok) assert.ok(bareResult.error);

    // Wrong child name must be rejected
    const wrongName = verifyParentPortalAccess(`FAM-${pupil.code}`, 'ZZZZNONEXISTENT', db.students);
    assert.equal(wrongName.ok, false);
    if (!wrongName.ok) assert.ok(wrongName.error);

    // FAM- prefix + case-insensitive matching name token succeeds
    const valid = verifyParentPortalAccess(
      `fam-${pupil.code.toLowerCase()}`,
      firstName.toLowerCase(),
      db.students
    );
    assert.equal(valid.ok, true);
    if (valid.ok) assert.equal(valid.student.code, pupil.code);
  });

  it('produces UTF-8 BOM, CRLF, formula-safe CSV cells and preserves Arabic compound surnames', () => {
    assert.equal(escapeSafeCsvCell('=SUM(A1)'), `"'=SUM(A1)"`);
    assert.equal(escapeSafeCsvCell('+cmd'), `"'+cmd"`);
    assert.equal(escapeSafeCsvCell('-1'), `"'-1"`);
    assert.equal(escapeSafeCsvCell('@foo'), `"'@foo"`);

    const csv = buildUtf8Csv(['Name', 'Formula'], [['Tariq Al-Mansoor', '=1+1']]);
    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes('\r\n'));
    assert.ok(csv.includes(`"'=1+1"`));

    const makeStudent = (displayName: string): Student => ({
      code: 'W09991',
      displayName,
      className: '4A',
      yearGroup: 'Year 4',
      active: true,
    });
    assert.deepEqual(splitArabicAwareName(makeStudent('Tariq Al-Mansoor')), {
      forename: 'Tariq',
      surname: 'Al-Mansoor',
    });
    assert.deepEqual(splitArabicAwareName(makeStudent('Omar Bin Khalid')), {
      forename: 'Omar',
      surname: 'Bin Khalid',
    });
  });

  it('detects club room conflicts and suppresses Break 2 alerts in Ramadan mode', () => {
    const schedule = {
      ...createDefaultBellSchedule(),
      weatherBreakMode: 'both-outside' as const,
      forceRamadanMode: true,
    };
    const staff: StaffAccount[] = [
      {
        id: 't1',
        email: 'a@school.qa',
        displayName: 'Teacher A',
        role: 'teacher',
        assignedClasses: ['4A'],
        assignedYearGroups: ['Year 4'],
        active: true,
        createdBy: 'Admin',
        createdAt: '2026-09-01T00:00:00Z',
      },
      {
        id: 't2',
        email: 'b@school.qa',
        displayName: 'Teacher B',
        role: 'teacher',
        assignedClasses: ['4B'],
        assignedYearGroups: ['Year 4'],
        active: true,
        createdBy: 'Admin',
        createdAt: '2026-09-01T00:00:00Z',
      },
    ];
    const timetables: Record<string, TeacherTimetable> = {
      t1: {
        teacherId: 't1',
        slots: [],
        showLiveTimer: true,
        breakDuties: { Sun: { break2Zone: 2 } },
        afterSchoolClub: { enabled: true, day: 'Tue', room: 'computer-lab', clubName: 'Coding Club' },
      },
      t2: {
        teacherId: 't2',
        slots: [],
        showLiveTimer: true,
        breakDuties: { Sun: { break2Zone: 2 } },
        afterSchoolClub: { enabled: true, day: 'Tue', room: 'computer-lab', clubName: 'Robotics Club' },
      },
    };
    const cov = buildMasterDutyCoverage(schedule, timetables, staff);
    const sun = cov.find((d) => d.day === 'Sun')!;
    const tue = cov.find((d) => d.day === 'Tue')!;
    // Ramadan suppresses Break 2 uncovered and double-booked alerts
    assert.deepEqual(sun.uncoveredBreak2Zones, []);
    assert.equal(sun.doubleBookedAlerts.length, 0);
    // Club room conflict detected on Tuesday in Computer Lab
    assert.equal(tue.clubRoomConflicts.length, 1);
    assert.ok(tue.clubRoomConflicts[0].includes('Computer Lab'));
  });

  it('renders RTL Arabic grading key HTML with break-inside protection and Arabic descriptors', () => {
    const html = buildOfficialGradingKeyHtml({ lang: 'ar' });
    assert.ok(html.includes('dir="rtl"'));
    assert.ok(html.includes('التحصيل الأكاديمي والتطور'));
    assert.ok(html.includes('الجهد'));
    assert.ok(html.includes('break-inside:avoid'));
    assert.ok(html.includes('مستوى الإتقان'));
  });

  it('enforces staffMembers quickPin stripping, duty lock, and append-only governanceAuditLogs in firestore.rules', () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    assert.ok(rules.includes('allow list: if isSchoolAdmin(schoolId);'));
    assert.ok(rules.includes("!('quickPin' in incoming())"));
    assert.ok(rules.includes("lockDutyAllocationByAdmin"));
    assert.ok(rules.includes('match /governanceAuditLogs/{eventId}'));
    assert.ok(rules.includes('allow update, delete: if false;'));
  });
});

