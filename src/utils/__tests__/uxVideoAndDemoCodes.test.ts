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
    assert.ok(settingsSrc.includes('showCoverPin') && settingsSrc.includes('showSltPin'));
    assert.ok(settingsSrc.includes('sanitiseTeacherProfile'));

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
});
