import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createServerApp } from '../../../server.ts';
import { createSeedDatabase } from '../../data/seedData';
import type { StaffAccount, TeacherTimetable } from '../../types/afl';
import { buildLongTermPlanCsvTemplate } from '../planningEngine';
import {
  SCHOOL_ACHIEVEMENT_SCALE,
  getAchievementGradeFromMark25,
  getAchievementGradeFromPct,
  resolvePupilTermEffort,
} from '../schoolGradingSystem';
import { isWithinOneEdit, normaliseParentName } from '../schoolIntelligenceEngine';
import {
  buildMasterDutyCoverage,
  createDefaultBellSchedule,
  getLivePeriodStatus,
  resolveStaffTimetable,
} from '../schoolTimetableEngine';

function readRepoFile(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf8');
}

function extractCookieHeader(resp: Response): string {
  const getSetCookie = (resp.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const rawList = typeof getSetCookie === 'function' ? getSetCookie.call(resp.headers) : [];
  if (rawList.length > 0) {
    return rawList.map((c) => c.split(';')[0]).join('; ');
  }
  const single = resp.headers.get('set-cookie');
  return single ? single.split(';')[0] : '';
}

describe('Master Audit Wave 1: Parent Portal Hardening & API Security', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const { app } = await createServerApp({
      attachVite: false,
      skipInitialHydration: true,
    });
    server = http.createServer(app);
    await new Promise<void>((resolveListen) => {
      server.listen(0, '127.0.0.1', () => resolveListen());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (!server) return;
    await new Promise<void>((resolveClose) => {
      server.close(() => resolveClose());
    });
  });

  it('normalises Arabic/English phonetic variants and limits fuzzy matching to 1 edit for >=4 chars', () => {
    assert.equal(normaliseParentName('Muhammad Al Thani'), normaliseParentName('Mohammed Al Thani'));
    assert.equal(normaliseParentName('Yusuf'), normaliseParentName('Youssef'));
    assert.equal(isWithinOneEdit('amira', 'amirra'), true);
    assert.equal(isWithinOneEdit('amira', 'amri'), false);
    assert.equal(isWithinOneEdit('ali', 'ala'), false); // <4 chars must be exact
  });

  it('verifies demo pupil parent access with 1-edit typo match, rejects 3-char prefix bypass, issues HttpOnly parent cookie, and serves /api/parent/summary', async () => {
    const seed = createSeedDatabase();
    const demoStudent = seed.students.find((s) => s.code === 'S301') ?? seed.students[0];
    assert.ok(demoStudent, 'Seed database must contain a demo student');
    const firstWord = (demoStudent.firstName || demoStudent.displayName.split(/\s+/)[0]).trim();
    const oneEditTypo =
      firstWord.length >= 4 ? `${firstWord}${firstWord[firstWord.length - 1]}` : firstWord;

    // 1. Unauthenticated /api/parent/summary -> 401
    const unauthSummary = await fetch(`${baseUrl}/api/parent/summary`);
    assert.equal(unauthSummary.status, 401);

    // 2. Reject weak 3-char prefix bypass when first name is >= 5 chars (or mismatched short token)
    const shortPrefix = firstWord.length >= 5 ? firstWord.slice(0, 3) : 'Xyz';
    const prefixBypass = await fetch(`${baseUrl}/api/parent/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: `FAM-${demoStudent.code}`, childName: shortPrefix }),
    });
    assert.equal(prefixBypass.status, 403);

    // 3. Unknown student code returns identical 403 status (prevents code enumeration)
    const unknownCode = await fetch(`${baseUrl}/api/parent/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'FAM-ZZZZ99', childName: 'Nobody' }),
    });
    assert.equal(unknownCode.status, 403);

    // 4. Valid 1-edit typo match succeeds and sets mycomputing_parent_session cookie
    const validRes = await fetch(`${baseUrl}/api/parent/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: `FAM-${demoStudent.code}`, childName: oneEditTypo }),
    });
    assert.equal(validRes.status, 200);
    const parentCookie = extractCookieHeader(validRes);
    assert.ok(
      parentCookie.includes('mycomputing_parent_session='),
      'Verified parent must receive HttpOnly mycomputing_parent_session cookie'
    );

    // 5. Verified parent can fetch single-child live summary
    const summaryRes = await fetch(`${baseUrl}/api/parent/summary`, {
      headers: { Cookie: parentCookie },
    });
    assert.equal(summaryRes.status, 200);
    const summaryData = (await summaryRes.json()) as {
      ok?: boolean;
      student?: { code?: string; className?: string };
      summary?: { greens?: number };
    };
    assert.equal(summaryData.ok, true);
    assert.equal(summaryData.student?.code, demoStudent.code);
    assert.equal(typeof summaryData.summary?.greens, 'number');

    // 6. Lockout triggers 429 after 5 failed attempts on the same (IP, code)
    let lockedOutStatus = 0;
    for (let i = 0; i < 6; i += 1) {
      const failRes = await fetch(`${baseUrl}/api/parent/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'FAM-S401', childName: 'WrongChildName' }),
      });
      lockedOutStatus = failRes.status;
    }
    assert.equal(lockedOutStatus, 429, '6th failed parent verification must return 429 lockout');
  });

  it('returns clean JSON 404 for unknown /api routes', async () => {
    const res = await fetch(`${baseUrl}/api/unknown-audit-endpoint`);
    assert.equal(res.status, 404);
    const body = (await res.json()) as { ok?: boolean; error?: string };
    assert.equal(body.ok, false);
  });
});

describe('Master Audit Wave 2: Grading Parity, Rota Safeguarding, and CSV Standards', () => {
  it('aligns Grade C /25 boundary to 13.75 (55% exact parity)', () => {
    const gradeC = SCHOOL_ACHIEVEMENT_SCALE.find((b) => b.code === 'C');
    assert.equal(gradeC?.minMark25, 13.75);
    assert.equal(gradeC?.minPct, 55);
    assert.equal(getAchievementGradeFromMark25(13.75), 'C');
    assert.equal(getAchievementGradeFromMark25(13.74), 'D');
    assert.equal(getAchievementGradeFromPct(55), 'C');
    assert.equal(getAchievementGradeFromPct(54), 'D');
  });

  it('applies latestBehaviour recency safeguard in resolvePupilTermEffort', () => {
    const db = createSeedDatabase();
    const pupil = db.students[0];
    assert.ok(pupil, 'Seed db must have a student');

    // Newest-first: index 0 is the latest 'concern' record, followed by older exemplary records
    const records = [
      {
        id: 'bh-con-1',
        studentCode: pupil.code,
        studentName: pupil.displayName,
        className: pupil.className,
        yearGroup: pupil.yearGroup,
        level: 'concern' as const,
        category: 'Conduct',
        comment: 'Needs close lab supervision',
        recordedBy: 'Teacher',
        recordedAt: '2026-10-15T08:00:00.000Z',
        term: 'Term 1' as const,
      },
      {
        id: 'bh-pos-1',
        studentCode: pupil.code,
        studentName: pupil.displayName,
        className: pupil.className,
        yearGroup: pupil.yearGroup,
        level: 'exemplary' as const,
        category: 'Focus',
        comment: 'Great focus earlier in term',
        recordedBy: 'Teacher',
        recordedAt: '2026-09-10T08:00:00.000Z',
        term: 'Term 1' as const,
      },
      {
        id: 'bh-pos-2',
        studentCode: pupil.code,
        studentName: pupil.displayName,
        className: pupil.className,
        yearGroup: pupil.yearGroup,
        level: 'exemplary' as const,
        category: 'Teamwork',
        comment: 'Helped partner debug code',
        recordedBy: 'Teacher',
        recordedAt: '2026-09-08T08:00:00.000Z',
        term: 'Term 1' as const,
      },
    ];
    db.settings.schedule.behaviourRecords = records;

    const concernEffort = resolvePupilTermEffort({
      db,
      studentCode: pupil.code,
      term: 'Term 1',
    });
    assert.ok(
      concernEffort.code >= 4,
      `Expected concern latestBehaviour to cap effort to code 4 or 5, got ${concernEffort.code}`
    );

    // Replace latest record with a 'reminder'
    db.settings.schedule.behaviourRecords = [
      {
        ...records[0],
        level: 'reminder',
        comment: 'Gentle reminder',
      },
      ...records.slice(1),
    ];
    const reminderEffort = resolvePupilTermEffort({
      db,
      studentCode: pupil.code,
      term: 'Term 1',
    });
    assert.ok(
      reminderEffort.code >= 2,
      `Expected reminder latestBehaviour to prevent code 1 Excellent, got ${reminderEffort.code}`
    );
  });

  it('resolves staff timetables by staff.id or staff.uid fallback and flags indoor area double-booking & uncovered areas', () => {
    const staffA: StaffAccount = {
      id: 'staff-a',
      uid: 'uid-a',
      displayName: 'Ms. Nadia',
      email: 'nadia@school.edu',
      role: 'teacher',
      assignedClasses: ['3A'],
      assignedYearGroups: ['Year 3'],
      active: true,
      createdAt: '2026-09-01T00:00:00.000Z',
      createdBy: 'admin@school.edu',
    };
    const staffB: StaffAccount = {
      id: 'staff-b',
      uid: 'uid-b',
      displayName: 'Mr. Tariq',
      email: 'tariq@school.edu',
      role: 'teacher',
      assignedClasses: ['4A'],
      assignedYearGroups: ['Year 4'],
      active: true,
      createdAt: '2026-09-01T00:00:00.000Z',
      createdBy: 'admin@school.edu',
    };

    const timetables: Record<string, TeacherTimetable> = {
      // Keyed by uid instead of id to verify fallback resolution
      'uid-a': {
        teacherId: 'uid-a',
        slots: [],
        showLiveTimer: true,
        breakDuties: {
          Sun: { break1IndoorArea: 'Main Hall', break2IndoorArea: 'Main Hall' },
        },
      },
      'staff-b': {
        teacherId: 'staff-b',
        slots: [],
        showLiveTimer: true,
        breakDuties: {
          Sun: { break1IndoorArea: 'Main Hall' },
        },
      },
    };

    assert.equal(resolveStaffTimetable(timetables, staffA)?.teacherId, 'uid-a');
    assert.equal(resolveStaffTimetable(timetables, staffB)?.teacherId, 'staff-b');

    const schedule = {
      ...createDefaultBellSchedule(),
      weatherBreakMode: 'both-inside' as const,
      indoorBreakAreas: ['Main Hall', 'Library'],
    };

    const weekCoverage = buildMasterDutyCoverage(
      schedule,
      timetables,
      [staffA, staffB],
      new Date('2026-10-11T08:00:00.000Z')
    );
    const sun = weekCoverage.find((d) => d.day === 'Sun');
    assert.ok(sun, 'Sunday coverage entry must exist');

    assert.ok(
      sun.doubleBookedAlerts.some((a) => a.includes('Main Hall')),
      `Expected indoor area double-booking alert for Main Hall, got: ${JSON.stringify(sun.doubleBookedAlerts)}`
    );
    assert.ok(
      sun.safeguardingAlerts.some((a) => a.includes('Library')),
      `Expected uncovered configured indoor area alert for Library, got: ${JSON.stringify(sun.safeguardingAlerts)}`
    );
  });

  it('derives Ramadan after-school duty window dynamically from custom ramadanPeriods last period endTime', () => {
    const base = createDefaultBellSchedule();
    const customSchedule = {
      ...base,
      forceRamadanMode: true,
      ramadanPeriods: base.ramadanPeriods.map((p, idx, arr) =>
        idx === arr.length - 1 ? { ...p, endTime: '12:45' } : p
      ),
    };
    const timetable: TeacherTimetable = {
      teacherId: 't-ramadan',
      slots: [],
      showLiveTimer: true,
      afterSchoolDuties: {
        Mon: { location: 'villa-1-gate' },
      },
    };
    // 12:50 Qatar time (UTC+3) = 09:50 UTC on Monday 2026-10-12
    const status = getLivePeriodStatus(
      customSchedule,
      timetable,
      new Date('2026-10-12T09:50:00.000Z')
    );
    assert.equal(status.phase, 'duty');
    assert.equal(status.activePeriod?.startTime, '12:45');
    assert.equal(status.activePeriod?.endTime, '13:00');
  });

  it('exports Long-Term Plan CSV template with UTF-8 BOM and CRLF line endings', () => {
    const db = createSeedDatabase();
    const csv = buildLongTermPlanCsvTemplate(db);
    assert.ok(csv.startsWith('\uFEFF'), 'CSV template must start with UTF-8 BOM');
    assert.ok(csv.includes('\r\n'), 'CSV template must use CRLF line endings');
  });
});

describe('Master Audit Waves 1–4: Structural Security, A11y, RTL, Print & Media Guards', () => {
  it('enforces class-scoped Firestore rules, serverPrivatePupilProgress client deny, and CSP frame-ancestors', () => {
    const rules = readRepoFile('firestore.rules');
    assert.ok(rules.includes('function canReadExtendedDocKey(docKey)'));
    assert.ok(rules.includes('match /serverPrivatePupilProgress/{docId}'));
    assert.ok(rules.includes('canListScopedClassSubcollectionMax(schoolId, 2000)'));

    const serverSrc = readRepoFile('server.ts');
    assert.ok(serverSrc.includes("frame-ancestors 'self' https://aistudio.google.com"));
  });

  it('ships GDPR + retention + DPO privacy copy, RTL + print thead rules, and hardened media/audio players', () => {
    const privacy = readRepoFile('src/components/shared/PrivacyNoticeModal.tsx');
    assert.ok(privacy.includes('UK/EU GDPR'));
    assert.ok(privacy.includes('30 days'));

    const css = readRepoFile('src/index.css');
    assert.ok(css.includes("[dir='rtl']"));
    assert.ok(css.includes('display: table-header-group'));

    const voice = readRepoFile('src/components/shared/VoiceNoteRecorder.tsx');
    assert.ok(voice.includes('isTeacherSilentLab'));
    assert.ok(voice.includes('320 KB inline'));

    const fx = readRepoFile('src/utils/magicSoundFx.ts');
    assert.ok(fx.includes('prefers-reduced-motion: reduce'));
    assert.ok(fx.includes('oscMain.onended'));

    const video = readRepoFile('src/components/shared/LessonExplainerVideoPlayer.tsx');
    assert.ok(video.includes('videoLoadError'));
    assert.ok(video.includes('poster={chapters[0]?.imageSrc}'));

    const vfx = readRepoFile('src/components/pupil/CinematicVfxCanvas.tsx');
    assert.equal(vfx.includes('hatch-charge'), false);
    assert.equal(vfx.includes('hatch-burst'), false);
  });
});
