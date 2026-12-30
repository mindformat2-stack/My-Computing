import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createServerApp } from '../../../server.ts';
import { SAMPLE_KS2_STUDENTS } from '../../data/seedData';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const DATA_SERVICE_PATH = path.resolve(process.cwd(), 'src/services/dataService.ts');

let server: http.Server;
let baseUrl = '';

function extractCookieHeader(resp: Response): string {
  const getSetCookie = (resp.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const rawList = typeof getSetCookie === 'function' ? getSetCookie.call(resp.headers) : [];
  if (rawList.length > 0) {
    return rawList.map((c) => c.split(';')[0]).join('; ');
  }
  const single = resp.headers.get('set-cookie');
  return single ? single.split(';')[0] : '';
}

async function loginStaff(role: 'admin' | 'cover' | 'slt', pin: string): Promise<{ status: number; cookie: string; body: Record<string, unknown> }> {
  const resp = await fetch(`${baseUrl}/api/auth/verify-pin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin, role }),
  });
  const body = (await resp.json()) as Record<string, unknown>;
  return { status: resp.status, cookie: extractCookieHeader(resp), body };
}

describe('Authenticated Teacher E2E & Firestore 5/5 Hardening Suite', () => {
  before(async () => {
    const { app } = await createServerApp({
      attachVite: false,
      skipInitialHydration: true,
    });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (!server) return;
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('enforces role-scoped staff login (admin, cover, slt) and blocks non-admins from admin-only endpoints', async () => {
    const adminPin = (process.env.TEACHER_PIN || '2361').trim();
    const coverPin = (process.env.COVER_PIN || '2468').trim();
    const sltPin = (process.env.SLT_PIN || '7890').trim();

    const admin = await loginStaff('admin', adminPin);
    assert.equal(admin.status, 200);
    assert.ok(admin.cookie.includes('mycomputing_staff_session='));

    const cover = await loginStaff('cover', coverPin);
    assert.equal(cover.status, 200);
    assert.ok(cover.cookie.includes('mycomputing_staff_session='));

    const slt = await loginStaff('slt', sltPin);
    assert.equal(slt.status, 200);
    assert.ok(slt.cookie.includes('mycomputing_staff_session='));

    // Unauthenticated request -> 401
    const unauthDel = await fetch(`${baseUrl}/api/staff/students/ZZZ999`, { method: 'DELETE' });
    assert.equal(unauthDel.status, 401);

    // Cover & SLT blocked from admin-only session revoke & student erasure -> 403
    for (const [label, cookie] of [
      ['cover', cover.cookie],
      ['slt', slt.cookie],
    ] as const) {
      const delResp = await fetch(`${baseUrl}/api/staff/students/ZZZ999`, {
        method: 'DELETE',
        headers: { Cookie: cookie },
      });
      assert.equal(delResp.status, 403, `${label} must be blocked from DELETE /api/staff/students/:code`);

      const revokeResp = await fetch(`${baseUrl}/api/staff/revoke-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ email: 'revoked.teacher@test.local' }),
      });
      assert.equal(revokeResp.status, 403, `${label} must be blocked from POST /api/staff/revoke-session`);

      const policyResp = await fetch(`${baseUrl}/api/staff/session-policy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({}),
      });
      assert.equal(policyResp.status, 403, `${label} must be blocked from POST /api/staff/session-policy`);
    }

    // Admin can revoke a staff key
    const adminRevoke = await fetch(`${baseUrl}/api/staff/revoke-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
      body: JSON.stringify({ email: 'revoked.teacher@test.local', uid: 'uid_revoked_01' }),
    });
    assert.equal(adminRevoke.status, 200);
    const revokeBody = (await adminRevoke.json()) as { ok?: boolean; revoked?: { email?: string; uid?: string } };
    assert.equal(revokeBody.ok, true);
    assert.equal(revokeBody.revoked?.email, 'revoked.teacher@test.local');
    assert.equal(revokeBody.revoked?.uid, 'uid_revoked_01');
  });

  it('completes authenticated Admin -> Pupil -> Admin erasure cascade round-trip', async () => {
    const adminPin = (process.env.TEACHER_PIN || '2361').trim();
    const admin = await loginStaff('admin', adminPin);
    assert.equal(admin.status, 200);

    const seedPupil = SAMPLE_KS2_STUDENTS.find((s) => s.active);
    assert.ok(seedPupil, 'Need at least one active seed pupil');
    const tempCode = 'E2E991';
    const tempPupil = { ...seedPupil, code: tempCode, displayName: 'E2E Test Pupil' };

    // Register temporary pupil via admin roster API
    const seedResp = await fetch(`${baseUrl}/api/staff/roster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
      body: JSON.stringify({ students: [tempPupil] }),
    });
    assert.equal(seedResp.status, 200);

    // Sign in temporary pupil, submit progress, message & concern
    const pupilLogin = await fetch(`${baseUrl}/api/pupil/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: tempCode, deviceId: 'e2e_teacher_suite_dev_01' }),
    });
    assert.equal(pupilLogin.status, 200);
    const pupilCookie = extractCookieHeader(pupilLogin);

    const progressResp = await fetch(`${baseUrl}/api/pupil/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pupilCookie },
      body: JSON.stringify({
        studentCode: tempCode,
        lessonId: 'y3_u2_l6',
        highestStep: 4,
        quizScore: 85,
        quizPassed: true,
      }),
    });
    assert.equal(progressResp.status, 200);

    const msgResp = await fetch(`${baseUrl}/api/pupil/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pupilCookie },
      body: JSON.stringify({
        studentCode: tempCode,
        lessonId: 'y3_u2_l6',
        text: 'Testing the tablet tripod visual aid.',
      }),
    });
    assert.equal(msgResp.status, 200);

    const concernResp = await fetch(`${baseUrl}/api/pupil/concern`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pupilCookie },
      body: JSON.stringify({
        studentCode: tempCode,
        studentName: tempPupil.displayName,
        className: tempPupil.className,
        categoryLabel: 'Need help',
      }),
    });
    assert.equal(concernResp.status, 200);

    // Admin permanently erases temporary pupil -> removes concerns & invalidates session
    const eraseResp = await fetch(`${baseUrl}/api/staff/students/${tempCode}`, {
      method: 'DELETE',
      headers: { Cookie: admin.cookie },
    });
    assert.equal(eraseResp.status, 200);

    const concernsAfter = await fetch(`${baseUrl}/api/teacher/concerns`, {
      headers: { Cookie: admin.cookie },
    });
    assert.equal(concernsAfter.status, 200);
    const concernsJson = (await concernsAfter.json()) as {
      concerns: Array<{ studentCode: string }>;
    };
    assert.equal(
      concernsJson.concerns.some((c) => c.studentCode === tempCode),
      false,
      'Erased pupil concerns must be removed'
    );
  });

  it('locks in hardened firestore.rules 5/5 invariants and matching dataService.ts fixes', () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    const dataSvc = fs.readFileSync(DATA_SERVICE_PATH, 'utf8');

    // Section 1: Access control & immutability
    assert.match(rules, /function isClassroomStaff\(schoolId\)/);
    assert.match(rules, /function isSafeListLimitMax\(maxLimit\)/);
    assert.match(rules, /request\.query\.limit != null && request\.query\.limit >= 1 && request\.query\.limit <= maxLimit/);
    assert.match(rules, /function isCreatedAtImmutable\(\)/);
    assert.match(
      rules,
      /match \/staffMembers\/\{staffId\}\s*\{\s*allow get:\s*if isVerifiedUser\(\)/
    );
    assert.match(rules, /existing\(\)\.role != 'super_admin' \|\| isSuperAdmin\(schoolId\)/);
    assert.match(rules, /\(!\('reviewedByDslAt' in incoming\(\)\) && !\('dslNote' in incoming\(\)\)\) \|\| isSchoolAdmin\(schoolId\)/);

    // Section 2: Runtime compatibility & schema parity
    for (const kind of ['logo', 'scratch', 'spreadsheet', 'network', 'html', 'microbit', 'database', 'media']) {
      assert.ok(rules.includes(`vp.kind == '${kind}'`), `Missing VisualPreview kind '${kind}'`);
    }
    assert.match(rules, /d\.rubricChecks is map/);
    assert.match(rules, /'speechRate'/);
    assert.match(rules, /'admissionNumber'/);
    assert.match(rules, /'upn'/);
    assert.match(rules, /function isValidSchoolBellSchedule\(bs\)/);
    assert.match(rules, /'requirePredictBeforeRun'/);
    assert.match(rules, /'platformActivityLog'/);
    assert.match(rules, /d\.questionPrompt\.size\(\) <= 320/);
    assert.match(rules, /canListScopedClassSubcollectionMax\(schoolId, 2000\)/);
    assert.match(rules, /canListScopedClassSubcollectionMax\(schoolId, 1000\)/);
    assert.match(rules, /isValidBehaviourRecord[\s\S]*?'term'/);
    assert.match(rules, /isSchoolStaff\(schoolId\) && incoming\(\)\.actorRole == staffRole\(schoolId\)/);

    // Section 3: Dedicated validators for collections 15-23 & nested schedule maps
    for (const fn of [
      'isValidStaffMember',
      'isValidExam',
      'isValidExamPracticalBrief',
      'isValidActionPlan',
      'isValidActionPlanEvaluation',
      'isValidDriveFile',
      'isValidSafeguardingAlert',
      'isValidPupilGamificationState',
      'isValidExtendedDocPayload',
      'isValidTeacherTimetable',
      'isValidWeeklyBossQuest',
      'isValidUploadedSchoolTemplate',
    ]) {
      assert.ok(rules.includes(`function ${fn}(`), `Missing validator ${fn}`);
    }

    // Matching dataService.ts fixes
    assert.match(
      dataSvc,
      /collection\(firestoreDb, path\),\s*where\('ownerUid', '==', uid\),\s*limit\(queryLimit\)/
    );
    assert.match(dataSvc, /const payload = this\.sanitiseStaffForFirestore\(staff\);/);
    assert.match(
      dataSvc,
      /this\.upsertDoc\('pupilSubmissions', sub\.id, \{ \.\.\.sub \}, \{ rubricChecks: sub\.rubricChecks \}\)/
    );
    assert.match(
      dataSvc,
      /this\.upsertDoc\('teacherTimetables', timetable\.teacherId, cleanPayload, cleanPayload\)/
    );
  });
});
