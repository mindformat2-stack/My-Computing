import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createServerApp } from '../../../server.ts';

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

describe('Express Backend API Integration & Security Gates', () => {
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

  it('serves /api/health with 200 and structured JSON', async () => {
    const resp = await fetch(`${baseUrl}/api/health`);
    assert.equal(resp.status, 200);
    const data = (await resp.json()) as { ok?: boolean; mode?: string; uptimeSec?: number };
    assert.equal(data.ok, true);
    assert.equal(typeof data.uptimeSec, 'number');
  });

  it('returns clean JSON 404 for unknown API paths and JSON 400 for malformed JSON payloads', async () => {
    const missing = await fetch(`${baseUrl}/api/non-existent-route-check`);
    assert.equal(missing.status, 404);
    const missingJson = (await missing.json()) as { ok?: boolean; error?: string };
    assert.equal(missingJson.ok, false);

    const badJson = await fetch(`${baseUrl}/api/auth/verify-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"pin": "2361", broken',
    });
    assert.equal(badJson.status, 400);
    const badJsonData = (await badJson.json()) as { ok?: boolean; error?: string };
    assert.equal(badJsonData.ok, false);
    assert.match(badJsonData.error ?? '', /Invalid JSON/i);
  });

  it('rejects unauthenticated access to all teacher and pupil sync endpoints with 401', async () => {
    const protectedGets = [
      '/api/teacher/concerns',
      '/api/teacher/messages',
      '/api/teacher/pupil-progress',
      '/api/pupil/messages?studentCode=3A01',
    ];
    for (const urlPath of protectedGets) {
      const resp = await fetch(`${baseUrl}${urlPath}`);
      assert.equal(resp.status, 401, `Expected 401 for unauthenticated GET ${urlPath}`);
    }

    const protectedPosts: Array<[string, Record<string, unknown>]> = [
      ['/api/pupil/concern', { studentCode: '3A01', categoryLabel: 'Help' }],
      ['/api/pupil/progress', { studentCode: '3A01', lessonId: 'y3_u1_l1', highestStep: 3 }],
      ['/api/pupil/messages', { studentCode: '3A01', text: 'Hello teacher' }],
      ['/api/teacher/messages/reply', { studentCode: '3A01', text: 'Well done' }],
    ];
    for (const [urlPath, body] of protectedPosts) {
      const resp = await fetch(`${baseUrl}${urlPath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(resp.status, 401, `Expected 401 for unauthenticated POST ${urlPath}`);
    }
  });

  it('completes authenticated cross-device round trips for progress, 1-to-1 messages, and concerns with strict pupil isolation', async () => {
    const [pupilA, pupilB] = [
      {
        code: 'TEST3A01',
        firstName: 'Amina',
        lastName: 'Tester',
        displayName: 'Amina Tester',
        className: '3A',
        yearGroup: 'Year 3' as const,
        active: true,
      },
      {
        code: 'TEST4A02',
        firstName: 'Zaid',
        lastName: 'Tester',
        displayName: 'Zaid Tester',
        className: '4A',
        yearGroup: 'Year 4' as const,
        active: true,
      },
    ];
    assert.ok(pupilA && pupilB, 'Expected at least two active test roster students');

    // 1. Authenticate Staff (Admin PIN) & register test roster students
    const adminPin = (process.env.TEACHER_PIN || '2361').trim();
    const staffLoginResp = await fetch(`${baseUrl}/api/auth/verify-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: adminPin, role: 'admin' }),
    });
    assert.equal(staffLoginResp.status, 200);
    const staffCookie = extractCookieHeader(staffLoginResp);
    assert.ok(staffCookie.includes('mycomputing_staff_session='));

    const rosterSeedResp = await fetch(`${baseUrl}/api/staff/roster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({ students: [pupilA, pupilB] }),
    });
    assert.equal(rosterSeedResp.status, 200);

    // 2. Authenticate Pupil A
    const pupilLoginResp = await fetch(`${baseUrl}/api/pupil/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: pupilA.code,
        deviceId: 'test_device_pupil_a_001',
      }),
    });
    assert.equal(pupilLoginResp.status, 200);
    const pupilCookie = extractCookieHeader(pupilLoginResp);
    assert.ok(pupilCookie.includes('mycomputing_pupil_session='));

    // 3. Pupil A syncs lesson progress -> Teacher reads it
    const progressResp = await fetch(`${baseUrl}/api/pupil/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pupilCookie },
      body: JSON.stringify({
        studentCode: pupilA.code,
        lessonId: 'y3_t1_u1_l1',
        highestStep: 5,
        quizScore: 90,
        quizPassed: true,
      }),
    });
    assert.equal(progressResp.status, 200);

    const teacherProgressResp = await fetch(
      `${baseUrl}/api/teacher/pupil-progress?lessonId=y3_t1_u1_l1`,
      { headers: { Cookie: staffCookie } }
    );
    assert.equal(teacherProgressResp.status, 200);
    const teacherProgressJson = (await teacherProgressResp.json()) as {
      ok: boolean;
      records: Array<{ studentCode: string; highestStep: number; quizPassed?: boolean }>;
    };
    const syncedRec = teacherProgressJson.records.find((r) => r.studentCode === pupilA.code);
    assert.ok(syncedRec, 'Teacher should receive synced pupil progress record');
    assert.equal(syncedRec.highestStep, 5);
    assert.equal(syncedRec.quizPassed, true);

    // 4. Pupil A sends private message -> Teacher reads & replies -> Pupil A receives reply
    const sendMsgResp = await fetch(`${baseUrl}/api/pupil/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pupilCookie },
      body: JSON.stringify({
        studentCode: pupilA.code,
        lessonId: 'y3_t1_u1_l1',
        text: 'Can you check my Scratch loop please?',
      }),
    });
    assert.equal(sendMsgResp.status, 200);

    const teacherMsgsResp = await fetch(`${baseUrl}/api/teacher/messages`, {
      headers: { Cookie: staffCookie },
    });
    assert.equal(teacherMsgsResp.status, 200);
    const teacherMsgsJson = (await teacherMsgsResp.json()) as {
      messages: Array<{ studentCode: string; sender: string; text: string }>;
    };
    assert.ok(
      teacherMsgsJson.messages.some(
        (m) => m.studentCode === pupilA.code && m.text.includes('Scratch loop')
      )
    );

    const replyResp = await fetch(`${baseUrl}/api/teacher/messages/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({
        studentCode: pupilA.code,
        lessonId: 'y3_t1_u1_l1',
        text: 'Great work! Check your repeat count block.',
      }),
    });
    assert.equal(replyResp.status, 200);

    const pupilThreadResp = await fetch(
      `${baseUrl}/api/pupil/messages?studentCode=${encodeURIComponent(pupilA.code)}`,
      { headers: { Cookie: pupilCookie } }
    );
    assert.equal(pupilThreadResp.status, 200);
    const pupilThreadJson = (await pupilThreadResp.json()) as {
      messages: Array<{ sender: string; text: string }>;
    };
    assert.ok(
      pupilThreadJson.messages.some(
        (m) => m.sender === 'teacher' && m.text.includes('repeat count block')
      )
    );

    // 5. Horizontal access control: Pupil A cannot read Pupil B's messages
    const forbiddenPeerResp = await fetch(
      `${baseUrl}/api/pupil/messages?studentCode=${encodeURIComponent(pupilB.code)}`,
      { headers: { Cookie: pupilCookie } }
    );
    assert.equal(forbiddenPeerResp.status, 401);

    // 6. Pupil A raises safeguarding concern -> Teacher reads & marks reviewed
    const concernResp = await fetch(`${baseUrl}/api/pupil/concern`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pupilCookie },
      body: JSON.stringify({
        studentCode: pupilA.code,
        studentName: pupilA.displayName,
        className: pupilA.className,
        categoryLabel: 'Someone sent an unkind message',
        optionalNote: 'Need help from my teacher',
      }),
    });
    assert.equal(concernResp.status, 200);
    const concernData = (await concernResp.json()) as { concern: { id: string } };
    assert.ok(concernData.concern?.id);

    const teacherConcernsResp = await fetch(`${baseUrl}/api/teacher/concerns`, {
      headers: { Cookie: staffCookie },
    });
    assert.equal(teacherConcernsResp.status, 200);
    const teacherConcernsJson = (await teacherConcernsResp.json()) as {
      concerns: Array<{ id: string }>;
    };
    assert.ok(teacherConcernsJson.concerns.some((c) => c.id === concernData.concern.id));

    const reviewResp = await fetch(
      `${baseUrl}/api/teacher/concerns/${encodeURIComponent(concernData.concern.id)}/review`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
        body: JSON.stringify({ dslNote: 'Checked in with pupil safely' }),
      }
    );
    assert.equal(reviewResp.status, 200);
  });

  it('verifies default and Arabic-numeral Teacher/Admin PINs, uses session cookies, and closes all sessions on logout or re-login', async () => {
    const adminPin = (process.env.TEACHER_PIN || '2361').trim();
    const arabicPin = adminPin.replace(/[0-9]/g, (d) =>
      String.fromCharCode(0x0660 + Number(d))
    );

    // 1. Default PIN (and Arabic-Indic digit input) succeeds and clears pupil/parent cookies
    const pinResp = await fetch(`${baseUrl}/api/auth/verify-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: arabicPin, role: 'admin' }),
    });
    assert.equal(pinResp.status, 200);
    const getSetCookie = (pinResp.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const staffSetCookies =
      typeof getSetCookie === 'function'
        ? getSetCookie.call(pinResp.headers)
        : [pinResp.headers.get('set-cookie') || ''];
    const issuedStaffCookie = staffSetCookies.find((c) => c.startsWith('mycomputing_staff_session=')) || '';
    assert.ok(issuedStaffCookie.length > 0, 'Expected staff session cookie');
    assert.ok(!issuedStaffCookie.includes('Max-Age=28800'), 'Staff cookie must be session-scoped so closing the app closes it');
    assert.ok(
      staffSetCookies.some((c) => c.startsWith('mycomputing_pupil_session=') && c.includes('Max-Age=0')),
      'Teacher login must expire any prior pupil session cookie'
    );

    const staffCookiePair = issuedStaffCookie.split(';')[0];

    // 2. Seed a real pupil, sign in as pupil -> staff session cookie is expired
    const tempCode = 'SESS901';
    const rosterResp = await fetch(`${baseUrl}/api/staff/roster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookiePair },
      body: JSON.stringify({
        students: [
          {
            code: tempCode,
            firstName: 'Salma',
            lastName: 'Hassan',
            displayName: 'Salma Hassan',
            className: '4B',
            yearGroup: 'Year 4',
            active: true,
          },
        ],
      }),
    });
    assert.equal(rosterResp.status, 200);

    const devId = 'logout_close_test_dev_01';
    const pupilResp = await fetch(`${baseUrl}/api/pupil/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookiePair },
      body: JSON.stringify({ code: tempCode, deviceId: devId }),
    });
    assert.equal(pupilResp.status, 200);
    const pupilData = (await pupilResp.json()) as { ok: boolean; sessionToken?: string };
    assert.ok(pupilData.sessionToken);
    const pupilSetCookies =
      typeof getSetCookie === 'function'
        ? getSetCookie.call(pupilResp.headers)
        : [pupilResp.headers.get('set-cookie') || ''];
    assert.ok(
      pupilSetCookies.some((c) => c.startsWith('mycomputing_staff_session=') && c.includes('Max-Age=0')),
      'Pupil login must expire any prior staff session cookie'
    );
    const pupilCookiePair =
      (pupilSetCookies.find((c) => c.startsWith('mycomputing_pupil_session=')) || '').split(';')[0];

    // 3. Logout closes both cookies and server pupil session token
    const logoutResp = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pupilCookiePair },
      body: JSON.stringify({ deviceId: devId }),
    });
    assert.equal(logoutResp.status, 200);
    const logoutCookies =
      typeof getSetCookie === 'function'
        ? getSetCookie.call(logoutResp.headers)
        : [logoutResp.headers.get('set-cookie') || ''];
    assert.ok(
      logoutCookies.some((c) => c.startsWith('mycomputing_staff_session=') && c.includes('Max-Age=0')) &&
        logoutCookies.some((c) => c.startsWith('mycomputing_pupil_session=') && c.includes('Max-Age=0')) &&
        logoutCookies.some((c) => c.startsWith('mycomputing_parent_session=') && c.includes('Max-Age=0')),
      'Logout must clear all three role session cookies'
    );

    const hbAfterLogout = await fetch(`${baseUrl}/api/pupil/session/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: tempCode,
        deviceId: devId,
        sessionToken: pupilData.sessionToken,
      }),
    });
    assert.equal(hbAfterLogout.status, 200);
    const hbData = (await hbAfterLogout.json()) as { valid?: boolean };
    assert.equal(hbData.valid, false, 'Pupil session token must be invalid after logout/app close');
  });
});
