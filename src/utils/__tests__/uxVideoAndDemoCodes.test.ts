import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { SAMPLE_KS2_STUDENTS } from '../../data/seedData';
import { createServerApp } from '../../../server';

describe('Mobile Heatmap Cards, S301-S601 Demo Auth, Continuous Video Audio & Interactive Section Hubs', () => {
  it('authenticates S301, S401, S501, S601 and FAM-S301..FAM-S601 reliably on the server even without seeded roster records and without device-lock conflicts', async () => {
    const { app } = await createServerApp({
      attachVite: false,
      skipInitialHydration: true,
    });
    const server = await new Promise<import('node:http').Server>((resolvePromise) => {
      const s = app.listen(0, '127.0.0.1', () => resolvePromise(s));
    });

    try {
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      const baseUrl = `http://127.0.0.1:${address.port}`;
      const sharedDeviceId = 'teacher_demo_test_device_01';

      // Sequentially verify ALL 4 KS2 demo codes on the SAME device without hitting 404 or 409 lockouts
      for (const demo of SAMPLE_KS2_STUDENTS) {
        const pupilResp = await fetch(`${baseUrl}/api/pupil/verify-code`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: demo.code, deviceId: sharedDeviceId }),
        });
        assert.equal(pupilResp.status, 200, `Expected 200 for demo code ${demo.code}`);
        const pupilJson = (await pupilResp.json()) as {
          ok: boolean;
          student?: { code: string; className: string; yearGroup: string };
        };
        assert.equal(pupilJson.ok, true);
        assert.equal(pupilJson.student?.code, demo.code);
        const expectedDemoClass = `DEMO-${demo.yearGroup.replace('Year ', '')}`;
        assert.equal(
          pupilJson.student?.className,
          expectedDemoClass,
          `Expected synthetic non-production class ${expectedDemoClass} for ${demo.code}`
        );
        const setCookie = pupilResp.headers.get('set-cookie') ?? '';
        assert.ok(
          setCookie.includes('mycomputing_pupil_session='),
          `Expected signed pupil session cookie for ${demo.code}`
        );

        // Verify matching Family View code + child first name 2FA
        const familyResp = await fetch(`${baseUrl}/api/parent/verify-code`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: `FAM-${demo.code}`,
            childName: demo.firstName,
          }),
        });
        assert.equal(familyResp.status, 200, `Expected 200 for FAM-${demo.code}`);
        const familyJson = (await familyResp.json()) as {
          ok: boolean;
          student?: { code: string };
        };
        assert.equal(familyJson.ok, true);
        assert.equal(familyJson.student?.code, demo.code);
      }
    } finally {
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    }
  });

  it('strictly sandboxes S301-S601 demo cookies from SSE events, AI quotas, Drive/resources, classroom broadcasts, and DSL concern persistence', async () => {
    const { app } = await createServerApp({
      attachVite: false,
      skipInitialHydration: true,
    });
    const server = await new Promise<import('node:http').Server>((resolvePromise) => {
      const s = app.listen(0, '127.0.0.1', () => resolvePromise(s));
    });

    try {
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      const baseUrl = `http://127.0.0.1:${address.port}`;

      // Authenticate as demo pupil S301 and capture HttpOnly cookie
      const loginResp = await fetch(`${baseUrl}/api/pupil/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'S301', deviceId: 'demo_sandbox_test_01' }),
      });
      assert.equal(loginResp.status, 200);
      const rawSetCookie = loginResp.headers.get('set-cookie') ?? '';
      const cookiePair = rawSetCookie.split(';')[0];
      assert.ok(cookiePair.startsWith('mycomputing_pupil_session='));

      // 1. Blocked (403) from /api/classroom/events SSE stream
      const sseResp = await fetch(`${baseUrl}/api/classroom/events`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(sseResp.status, 403, 'Demo cookie must be blocked from live SSE classroom events');

      // 2. Blocked (403) from all pupil-accessible /api/ai/* routes
      for (const aiPath of [
        '/api/ai/lesson-slides',
        '/api/ai/word-quest',
        '/api/ai/study-coach',
        '/api/ai/tts',
      ]) {
        const aiResp = await fetch(`${baseUrl}${aiPath}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
          body: JSON.stringify({}),
        });
        assert.equal(aiResp.status, 403, `Demo cookie must receive 403 on ${aiPath}`);
      }

      // 3. Blocked (403) from school Drive proxy & uploaded resource store
      const driveResp = await fetch(`${baseUrl}/api/drive/proxy/demoTestFile1234`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(driveResp.status, 403, 'Demo cookie must receive 403 on Drive proxy');

      const resResp = await fetch(`${baseUrl}/api/resources/files/res_123456789_abcdef12.pdf`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(resResp.status, 403, 'Demo cookie must receive 403 on resource files');

      // 4. Sandboxed ({ ok: true, sandbox: true }) on /api/pupil/concern without persisting to server concerns
      const concernResp = await fetch(`${baseUrl}/api/pupil/concern`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
        body: JSON.stringify({
          studentCode: 'S301',
          categoryLabel: 'Demo test concern',
          optionalNote: 'Should never persist or alert DSL',
        }),
      });
      assert.equal(concernResp.status, 200);
      const concernJson = (await concernResp.json()) as {
        ok: boolean;
        sandbox?: boolean;
        concern?: unknown;
        deliveredToTeachers?: number;
      };
      assert.equal(concernJson.ok, true);
      assert.equal(concernJson.sandbox, true);
      assert.equal(concernJson.concern, undefined);
      assert.equal(concernJson.deliveredToTeachers, 0);

      // 5. Sandboxed ({ ok: true, sandbox: true }) on silent-hand, poll-vote, and quiz-answer
      for (const route of [
        { path: '/api/classroom/silent-hand', body: { studentCode: 'S301', needsHelp: true } },
        { path: '/api/classroom/poll-vote', body: { studentCode: 'S301', optionIndex: 0 } },
        {
          path: '/api/classroom/quiz-answer',
          body: { arenaId: 'arena_1', questionIndex: 0, studentCode: 'S301', optionIndex: 0 },
        },
      ]) {
        const r = await fetch(`${baseUrl}${route.path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
          body: JSON.stringify(route.body),
        });
        assert.equal(r.status, 200, `Expected sandbox 200 on ${route.path}`);
        const json = (await r.json()) as { ok: boolean; sandbox?: boolean };
        assert.equal(json.ok, true);
        assert.equal(json.sandbox, true, `Expected sandbox: true on ${route.path}`);
      }
    } finally {
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    }
  });

  it('sandboxes S301 demo cookies on POST /api/pupil/progress, POST /api/pupil/messages, and GET /api/pupil/messages without persisting or broadcasting to live teachers', async () => {
    const { app } = await createServerApp({
      attachVite: false,
      skipInitialHydration: true,
    });
    const server = await new Promise<import('node:http').Server>((resolvePromise) => {
      const s = app.listen(0, '127.0.0.1', () => resolvePromise(s));
    });

    try {
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      const baseUrl = `http://127.0.0.1:${address.port}`;

      // 1. Authenticate as demo pupil S301 and capture HttpOnly cookie
      const loginResp = await fetch(`${baseUrl}/api/pupil/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'S301', deviceId: 'demo_sync_sandbox_test_01' }),
      });
      assert.equal(loginResp.status, 200);
      const rawSetCookie = loginResp.headers.get('set-cookie') ?? '';
      const demoCookie = rawSetCookie.split(';')[0];
      assert.ok(demoCookie.startsWith('mycomputing_pupil_session='));

      // 2. POST /api/pupil/progress returns sandbox 200 with 0 teacher deliveries
      const progressResp = await fetch(`${baseUrl}/api/pupil/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: demoCookie },
        body: JSON.stringify({
          studentCode: 'S301',
          studentName: 'Spoofed Name',
          className: '3A',
          lessonId: 'y3_u1_l1',
          highestStep: 4,
          rag: 'green',
          quizScore: 100,
          quizPassed: true,
        }),
      });
      assert.equal(progressResp.status, 200);
      const progressJson = (await progressResp.json()) as {
        ok: boolean;
        sandbox?: boolean;
        deliveredToTeachers?: number;
        progress?: unknown;
      };
      assert.equal(progressJson.ok, true);
      assert.equal(progressJson.sandbox, true);
      assert.equal(progressJson.deliveredToTeachers, 0);
      assert.equal(progressJson.progress, undefined);

      // 3. POST /api/pupil/messages returns sandbox 200 with 0 teacher deliveries
      const msgPostResp = await fetch(`${baseUrl}/api/pupil/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: demoCookie },
        body: JSON.stringify({
          studentCode: 'S301',
          studentName: 'Spoofed Name',
          className: '3A',
          text: 'Hello teacher from demo sandbox!',
        }),
      });
      assert.equal(msgPostResp.status, 200);
      const msgPostJson = (await msgPostResp.json()) as {
        ok: boolean;
        sandbox?: boolean;
        deliveredToTeachers?: number;
        message?: unknown;
      };
      assert.equal(msgPostJson.ok, true);
      assert.equal(msgPostJson.sandbox, true);
      assert.equal(msgPostJson.deliveredToTeachers, 0);
      assert.equal(msgPostJson.message, undefined);

      // 4. GET /api/pupil/messages returns empty sandbox array so demo sessions never share threads
      const msgGetResp = await fetch(`${baseUrl}/api/pupil/messages?studentCode=S301`, {
        headers: { Cookie: demoCookie },
      });
      assert.equal(msgGetResp.status, 200);
      const msgGetJson = (await msgGetResp.json()) as {
        ok: boolean;
        sandbox?: boolean;
        messages?: unknown[];
      };
      assert.equal(msgGetJson.ok, true);
      assert.equal(msgGetJson.sandbox, true);
      assert.deepEqual(msgGetJson.messages, []);

      // 5. Authenticate as Admin and verify ZERO S301 progress or messages were persisted
      const adminPin = (process.env.TEACHER_PIN || '2361').trim();
      const staffLoginResp = await fetch(`${baseUrl}/api/auth/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: adminPin, role: 'admin' }),
      });
      assert.equal(staffLoginResp.status, 200);
      const staffCookie = (staffLoginResp.headers.get('set-cookie') ?? '').split(';')[0];
      assert.ok(staffCookie.startsWith('mycomputing_staff_session='));

      const teacherProgressResp = await fetch(`${baseUrl}/api/teacher/pupil-progress`, {
        headers: { Cookie: staffCookie },
      });
      assert.equal(teacherProgressResp.status, 200);
      const teacherProgressJson = (await teacherProgressResp.json()) as {
        ok: boolean;
        records: Array<{ studentCode: string }>;
      };
      assert.equal(
        teacherProgressJson.records.some((r) => r.studentCode === 'S301'),
        false,
        'Demo S301 progress must never persist to live teacher progress store'
      );

      const teacherMsgResp = await fetch(`${baseUrl}/api/teacher/messages`, {
        headers: { Cookie: staffCookie },
      });
      assert.equal(teacherMsgResp.status, 200);
      const teacherMsgJson = (await teacherMsgResp.json()) as {
        ok: boolean;
        messages: Array<{ studentCode: string }>;
      };
      assert.equal(
        teacherMsgJson.messages.some((m) => m.studentCode === 'S301'),
        false,
        'Demo S301 direct messages must never persist to live teacher inbox'
      );
    } finally {
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    }
  });

  it('eliminates mobile dual-sticky blank rows in HeatmapTab with mobile cards and clickable Plenary Insights button', () => {
    const src = readFileSync(
      resolve(process.cwd(), 'src/components/teacher/HeatmapTab.tsx'),
      'utf8'
    );
    assert.ok(src.includes('md:hidden divide-y'), 'Expected dedicated mobile pupil card list');
    assert.ok(src.includes('hidden md:block overflow-x-auto'), 'Expected desktop-only table wrapper');
    assert.ok(src.includes("dark:bg-slate-900"), 'Expected dark-mode sticky cell background');
    assert.ok(src.includes("id: 'plenary' as const"), 'Expected clickable Plenary Insights section button');
    assert.ok(src.includes("teacherViewMode === 'plenary'"), 'Expected Plenary Insights gated behind section button');
    assert.ok(
      src.includes('Plenary Insights Waiting for Live Class Data'),
      'Expected empty-state fallback when plenaryInsights is absent'
    );
  });

  it('delivers continuous sentence-chained narration, StrictMode-safe clock, reducedMotion, and magicSoundFx mute sync in LessonExplainerVideoPlayer', () => {
    const src = readFileSync(
      resolve(process.cwd(), 'src/components/shared/LessonExplainerVideoPlayer.tsx'),
      'utf8'
    );
    assert.ok(src.includes('splitNarrationIntoSentences'), 'Expected short-sentence chaining for continuous speech');
    assert.ok(src.includes('getPreferredBritishVoice'), 'Expected British voice selection');
    assert.ok(src.includes('StrandKineticBackdrop'), 'Expected animated strand-specific SVG motion graphics');
    assert.ok(src.includes('playTransitionChime'), 'Expected Web Audio scene transition chime');
    assert.ok(src.includes('handleSceneInteract'), 'Expected interactive in-video engagement button');
    assert.ok(
      src.includes('interrupt: !speechFinished'),
      'Expected seamless scene-to-scene handoff without cancelling finished speech'
    );
    assert.ok(src.includes('magicSoundFx.subscribe'), 'Expected global magicSoundFx mute/volume subscription');
    assert.ok(!src.includes('void reducedMotion'), 'reducedMotion must be honoured rather than voided');
    assert.ok(
      src.includes('useReducedMotion') && src.includes('effectiveReducedMotion'),
      'Expected OS prefers-reduced-motion fallback combined with explicit reducedMotion prop'
    );
    assert.ok(src.includes('audioCtxRef.current.close()'), 'Expected AudioContext.close() cleanup on unmount');
    assert.ok(src.includes('chapterElapsedRef.current'), 'Expected ref-tracked elapsed time outside state updater');
    assert.ok(src.includes('lang="ar"'), 'Expected lang="ar" on Arabic captions');
    assert.ok(src.includes('role="status"'), 'Expected role="status" on sparkToast');
    assert.ok(src.includes('focus-visible:ring-2'), 'Expected keyboard focus ring on chapter scrubber tabs');
  });

  it('simplifies Teacher Today, Student Portal, and Settings into clickable interactive sections with updated 6-games & weather settings', () => {
    const todaySrc = readFileSync(
      resolve(process.cwd(), 'src/components/teacher/TeacherTodayDashboard.tsx'),
      'utf8'
    );
    const settingsSrc = readFileSync(
      resolve(process.cwd(), 'src/components/teacher/TeacherSettingsModal.tsx'),
      'utf8'
    );
    const controlsSrc = readFileSync(
      resolve(process.cwd(), 'src/components/teacher/TeacherControlsAndLogsTab.tsx'),
      'utf8'
    );
    const pupilSrc = readFileSync(
      resolve(process.cwd(), 'src/components/pupil/PupilPortal.tsx'),
      'utf8'
    );
    const audioPillSrc = readFileSync(
      resolve(process.cwd(), 'src/components/shared/AudioControlPill.tsx'),
      'utf8'
    );

    assert.ok(todaySrc.includes('aria-label="Teacher Today sections"'));
    assert.ok(todaySrc.includes('activeTodaySection'));
    assert.ok(todaySrc.includes('Misconception Radar Ready'));

    assert.ok(settingsSrc.includes('aria-label="Settings sections"'));
    assert.ok(settingsSrc.includes("id: 'demo-codes'"));
    assert.ok(settingsSrc.includes('Server-Managed') && settingsSrc.includes('server-managed'));
    assert.ok(!settingsSrc.includes("'2468'") && !settingsSrc.includes("'7890'"));
    assert.ok(settingsSrc.includes('sanitiseTeacherProfile'));
    assert.ok(
      settingsSrc.includes('aria-pressed={autoLockMinutes === mins}'),
      'Expected aria-pressed toggle semantics on auto-lock buttons'
    );

    const indexCss = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    assert.ok(
      indexCss.includes("[data-color-mode='dark'] .bg-strand-systems.text-white") &&
        indexCss.includes("[data-color-mode='dark'] .bg-strand-programming.text-white") &&
        indexCss.includes("[data-color-mode='dark'] .bg-strand-media.text-white"),
      'Expected global dark-mode deep-fill contrast overrides for solid strand buttons/badges'
    );

    assert.ok(
      controlsSrc.includes('all 6 Computing-focused games'),
      'Expected stale 4-games copy updated to 6 games'
    );
    assert.ok(
      controlsSrc.includes('saveBellSchedule') && controlsSrc.includes('todayWeatherOverride'),
      'Expected quick Today Break Weather Mode switcher in Control Panel'
    );
    assert.ok(
      !controlsSrc.includes('weatherBreakMode: opt.id'),
      'Today weather switcher must not overwrite permanent seasonal weatherBreakMode'
    );

    assert.ok(pupilSrc.includes('aria-label="Quick student sections"'));
    assert.ok(
      audioPillSrc.includes('<span dir="ltr">{`${volPct}%`}</span>'),
      'Expected dir="ltr" scoped strictly to numeric percentage in AudioControlPill'
    );
  });

  it('prevents real pupils from overwriting a teacher reply by spoofing message id on POST /api/pupil/messages', async () => {
    const { app } = await createServerApp({
      attachVite: false,
      skipInitialHydration: true,
    });
    const server = await new Promise<import('node:http').Server>((resolvePromise) => {
      const s = app.listen(0, '127.0.0.1', () => resolvePromise(s));
    });

    try {
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      const baseUrl = `http://127.0.0.1:${address.port}`;

      // 1. Authenticate admin & seed enrolled test pupil
      const adminPin = (process.env.TEACHER_PIN || '2361').trim();
      const staffLoginResp = await fetch(`${baseUrl}/api/auth/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: adminPin, role: 'admin' }),
      });
      assert.equal(staffLoginResp.status, 200);
      const staffCookie = (staffLoginResp.headers.get('set-cookie') ?? '').split(';')[0];

      const seedResp = await fetch(`${baseUrl}/api/staff/roster`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
        body: JSON.stringify({
          students: [
            {
              code: 'P2MSG01',
              firstName: 'Layla',
              lastName: 'Roster',
              displayName: 'Layla Roster',
              className: '4B',
              yearGroup: 'Year 4',
              active: true,
            },
          ],
        }),
      });
      assert.equal(seedResp.status, 200);

      // 2. Teacher posts a reply with a known message ID
      const teacherReplyId = 'teacher_reply_immutable_01';
      const replyResp = await fetch(`${baseUrl}/api/teacher/messages/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
        body: JSON.stringify({
          id: teacherReplyId,
          studentCode: 'P2MSG01',
          text: 'Great debugging work today, Layla!',
        }),
      });
      assert.equal(replyResp.status, 200);

      // 3. Pupil logs in and attempts to overwrite the teacher reply using the same ID
      const pupilLoginResp = await fetch(`${baseUrl}/api/pupil/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'P2MSG01', deviceId: 'p2_msg_device_01' }),
      });
      assert.equal(pupilLoginResp.status, 200);
      const pupilCookie = (pupilLoginResp.headers.get('set-cookie') ?? '').split(';')[0];

      const spoofResp = await fetch(`${baseUrl}/api/pupil/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: pupilCookie },
        body: JSON.stringify({
          id: teacherReplyId,
          studentCode: 'P2MSG01',
          text: 'Attempted overwrite of teacher reply',
        }),
      });
      assert.equal(spoofResp.status, 200);
      const spoofJson = (await spoofResp.json()) as {
        ok: boolean;
        message: { id: string; sender: string; text: string };
      };
      assert.equal(spoofJson.ok, true);
      assert.notEqual(
        spoofJson.message.id,
        teacherReplyId,
        'Pupil message must receive a distinct server-generated ID instead of colliding with teacher reply ID'
      );

      // 4. Verify teacher reply remains completely intact in thread
      const threadResp = await fetch(`${baseUrl}/api/pupil/messages?studentCode=P2MSG01`, {
        headers: { Cookie: staffCookie },
      });
      assert.equal(threadResp.status, 200);
      const threadJson = (await threadResp.json()) as {
        ok: boolean;
        messages: Array<{ id: string; sender: string; text: string }>;
      };
      const originalTeacherMsg = threadJson.messages.find((m) => m.id === teacherReplyId);
      assert.ok(originalTeacherMsg, 'Original teacher reply must still exist');
      assert.equal(originalTeacherMsg.sender, 'teacher');
      assert.equal(originalTeacherMsg.text, 'Great debugging work today, Layla!');
    } finally {
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    }
  });

  it('resolves Live Quiz Arena participant displayName and className strictly from the active server roster for real pupils', async () => {
    const { app } = await createServerApp({
      attachVite: false,
      skipInitialHydration: true,
    });
    const server = await new Promise<import('node:http').Server>((resolvePromise) => {
      const s = app.listen(0, '127.0.0.1', () => resolvePromise(s));
    });

    try {
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      const baseUrl = `http://127.0.0.1:${address.port}`;

      // 1. Authenticate admin, seed enrolled pupil, and launch Live Quiz Arena
      const adminPin = (process.env.TEACHER_PIN || '2361').trim();
      const staffLoginResp = await fetch(`${baseUrl}/api/auth/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: adminPin, role: 'admin' }),
      });
      assert.equal(staffLoginResp.status, 200);
      const staffCookie = (staffLoginResp.headers.get('set-cookie') ?? '').split(';')[0];

      const seedResp = await fetch(`${baseUrl}/api/staff/roster`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
        body: JSON.stringify({
          students: [
            {
              code: 'P2QUIZ01',
              firstName: 'Omar',
              lastName: 'Roster',
              displayName: 'Omar Roster',
              className: '5C',
              yearGroup: 'Year 5',
              active: true,
            },
          ],
        }),
      });
      assert.equal(seedResp.status, 200);

      const startResp = await fetch(`${baseUrl}/api/classroom/quiz-arena`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
        body: JSON.stringify({
          action: 'start',
          title: 'Year 5 Algorithms Quiz',
          targetScope: '5C',
          questions: [
            {
              id: 'q1',
              prompt: 'What is a sequence?',
              options: ['Ordered steps', 'Random noise'],
              correctIndex: 0,
            },
          ],
        }),
      });
      assert.equal(startResp.status, 200);
      const startJson = (await startResp.json()) as {
        ok: boolean;
        arena: { arenaId: string };
      };
      const arenaId = startJson.arena.arenaId;

      const launchResp = await fetch(`${baseUrl}/api/classroom/quiz-arena`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
        body: JSON.stringify({ action: 'launch-question' }),
      });
      assert.equal(launchResp.status, 200);

      // 2. Real pupil logs in and submits quiz answer with spoofed studentName & className
      const pupilLoginResp = await fetch(`${baseUrl}/api/pupil/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'P2QUIZ01', deviceId: 'p2_quiz_device_01' }),
      });
      assert.equal(pupilLoginResp.status, 200);
      const pupilCookie = (pupilLoginResp.headers.get('set-cookie') ?? '').split(';')[0];

      const ansResp = await fetch(`${baseUrl}/api/classroom/quiz-answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: pupilCookie },
        body: JSON.stringify({
          arenaId,
          questionIndex: 0,
          studentCode: 'P2QUIZ01',
          studentName: 'SPOOFED_LEADERBOARD_NAME',
          className: '6Z',
          optionIndex: 0,
        }),
      });
      assert.equal(ansResp.status, 200);
      const ansJson = (await ansResp.json()) as {
        ok: boolean;
        arena: {
          leaderboard: Array<{ studentCode: string; studentName: string; className: string }>;
        };
      };
      const entry = ansJson.arena.leaderboard.find((p) => p.studentCode === 'P2QUIZ01');
      assert.ok(entry, 'Expected participant entry on quiz arena leaderboard');
      assert.equal(entry.studentName, 'Omar Roster', 'Leaderboard must use active server roster displayName');
      assert.equal(entry.className, '5C', 'Leaderboard must use active server roster className');
    } finally {
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    }
  });

  it('syncs single-row toggleStudentActive to server roster, adds dark-mode deep strand overrides, and forwards pupil reducedMotion', () => {
    const dataServiceSrc = readFileSync(
      resolve(process.cwd(), 'src/services/dataService.ts'),
      'utf8'
    );
    const toggleIdx = dataServiceSrc.indexOf('public toggleStudentActive(');
    assert.ok(toggleIdx >= 0, 'Expected toggleStudentActive method in dataService.ts');
    const toggleSlice = dataServiceSrc.slice(toggleIdx, toggleIdx + 650);
    assert.ok(
      toggleSlice.includes('apiClient.saveStaffRoster([st])'),
      'toggleStudentActive must sync active state changes to serverPrivate/nisRoster'
    );

    const indexCss = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    for (const selector of [
      "[data-color-mode='dark'] .bg-strand-systems-deep.text-white",
      "[data-color-mode='dark'] .bg-strand-programming-deep.text-white",
      "[data-color-mode='dark'] .bg-strand-media-deep.text-white",
      "[data-color-mode='dark'] .bg-strand-data-deep.text-white",
      "[data-color-mode='dark'] .bg-strand-systems-deep.text-white:hover:not(:disabled)",
      "[data-color-mode='dark'] .bg-strand-programming-deep.text-white:hover:not(:disabled)",
      "[data-color-mode='dark'] .bg-strand-media-deep.text-white:hover:not(:disabled)",
      "[data-color-mode='dark'] .bg-strand-data-deep.text-white:hover:not(:disabled)",
    ]) {
      assert.ok(indexCss.includes(selector), `Expected dark-mode deep strand rule: ${selector}`);
    }

    const journeySrc = readFileSync(
      resolve(process.cwd(), 'src/components/pupil/SequencedLessonJourney.tsx'),
      'utf8'
    );
    assert.ok(
      journeySrc.includes('reducedMotion={Boolean(student.profile?.accessibility?.reducedMotion)}'),
      'Expected SequencedLessonJourney to forward pupil reducedMotion preference to LessonExplainerVideoPlayer'
    );

    const syncRoutesSrc = readFileSync(
      resolve(process.cwd(), 'server/pupilSyncRoutes.ts'),
      'utf8'
    );
    const markReadIdx = syncRoutesSrc.indexOf("'/api/teacher/messages/mark-read'");
    assert.ok(markReadIdx >= 0);
    const markReadSlice = syncRoutesSrc.slice(markReadIdx, markReadIdx + 500);
    assert.ok(
      markReadSlice.includes("staff.role !== 'super_admin' && staff.role !== 'admin' && staff.role !== 'teacher'"),
      'Expected teacher/admin role guard on POST /api/teacher/messages/mark-read'
    );
  });
});
