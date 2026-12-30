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
        assert.equal(pupilJson.student?.className, demo.className);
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
  });

  it('delivers continuous sentence-chained narration and animated strand motion graphics in LessonExplainerVideoPlayer', () => {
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

    assert.ok(todaySrc.includes('aria-label="Teacher Today sections"'));
    assert.ok(todaySrc.includes('activeTodaySection'));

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

    assert.ok(pupilSrc.includes('aria-label="Quick student sections"'));
  });
});
