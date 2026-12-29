import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { auditMcqOptionLengthBalance } from '../answerShuffle';
import { magicSoundFx } from '../magicSoundFx';
import { isSafeImageUrl } from '../videoEmbedHelper';

const ROOT = process.cwd();
const readRepoFile = (relPath: string) => readFileSync(resolve(ROOT, relPath), 'utf8');

describe('Waves E & F — Multimedia, Universal Lab Mute, Psychometrics & Graphics Controls', () => {
  it('exposes strictlyShortestCorrect and strictlyShortestPct in auditMcqOptionLengthBalance', () => {
    const res = auditMcqOptionLengthBalance([
      {
        options: ['CPU', 'A very long distractor option one', 'A very long distractor option two'],
        correctIndex: 0,
      },
      {
        options: ['Longer option one', 'Longer option two', 'Exact same length'],
        correctIndex: 2,
      },
    ]);
    assert.equal(res.total, 2);
    assert.equal(res.strictlyShortestCorrect, 1);
    assert.equal(res.strictlyShortestPct, 50);
  });

  it('rejects data:image/svg+xml in isSafeImageUrl while allowing safe https and png data URLs', () => {
    assert.equal(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
    assert.equal(isSafeImageUrl('data:image/svg+xml,<svg></svg>'), false);
    assert.equal(isSafeImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
    assert.equal(isSafeImageUrl('https://example.org/diagram.png'), true);
    assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  });

  it('wires universal silent-lab mute and stopAllNarration stopper registry in magicSoundFx', () => {
    let stoppedCount = 0;
    const unregister = magicSoundFx.registerNarrationStopper(() => {
      stoppedCount += 1;
    });

    try {
      magicSoundFx.setTeacherSilentLab(false);
      magicSoundFx.setEnabled(true);
      magicSoundFx.setMuted(false);
      magicSoundFx.setVolume(0.7);
      assert.equal(magicSoundFx.isMuted(), false);
      assert.equal(magicSoundFx.isAudible(), true);

      magicSoundFx.setTeacherSilentLab(true);
      assert.equal(magicSoundFx.isMuted(), true);
      assert.equal(magicSoundFx.isAudible(), false);
      assert.ok(stoppedCount >= 1, 'activating silent lab must invoke registered narration stoppers');

      magicSoundFx.stopAllNarration();
      assert.ok(stoppedCount >= 2, 'stopAllNarration must invoke registered stoppers directly');
    } finally {
      unregister();
      magicSoundFx.setTeacherSilentLab(false);
    }
  });

  it('caps ttsAudioCache LRU at 10 entries in geminiClient.ts and registers narration stopper', () => {
    const src = readRepoFile('src/services/geminiClient.ts');
    assert.ok(src.includes('TTS_CACHE_MAX_ENTRIES = 10'));
    assert.ok(src.includes('magicSoundFx.registerNarrationStopper(stopAiStudioAudio)'));
    assert.ok(src.includes('if (magicSoundFx.isMuted())'));
  });

  it('hardens SafeLessonMediaStrip with lazy decoding, video poster, error fallbacks, and pupilOnly link guard', () => {
    const src = readRepoFile('src/components/shared/SafeLessonMediaStrip.tsx');
    assert.ok(src.includes('loading="lazy"'));
    assert.ok(src.includes('decoding="async"'));
    assert.ok(src.includes('poster={bundle.pictures[0]?.src}'));
    assert.ok(src.includes('stopImmediatePropagation()'));
    assert.ok(src.includes('!pupilOnly && activeAttachedVideo.source.safeHref'));
  });

  it('ensures PixelForge3DViewport disposes RoomEnvironment, honours reducedMotion, and pauses on visibilitychange', () => {
    const src = readRepoFile('src/components/pupil/games/PixelForge3DViewport.tsx');
    assert.ok(src.includes('roomEnv.dispose()'));
    assert.ok(src.includes("addEventListener('visibilitychange', handleVisibility)"));
    assert.ok(src.includes('reducedMotion'));
    assert.ok(src.includes('disposeGroup(scene)'));
    assert.ok(src.includes('keyLight.shadow.mapSize.set(1024, 1024)'));
  });

  it('ensures SVG hotspots in InteractiveVisualAidsDeck are keyboard-accessible buttons', () => {
    const src = readRepoFile('src/components/shared/InteractiveVisualAidsDeck.tsx');
    assert.ok(src.includes('role="button"'));
    assert.ok(src.includes('tabIndex={0}'));
    assert.ok(src.includes("e.key === 'Enter' || e.key === ' '"));
  });

  it('enforces Mastery scoring integrity in aflHelpers and removes dead it-helpdesk branch', () => {
    const aflSrc = readRepoFile('src/utils/aflHelpers.ts');
    const labSrc = readRepoFile('src/components/teacher/ClassroomLabMagicTab.tsx');
    assert.ok(!aflSrc.includes('14.5'), 'teacher-moderated mastery must no longer be capped at 14.5');
    assert.ok(aflSrc.includes('magicSoundFx.isMuted()'), 'speakBritishText must respect universal mute');
    assert.ok(!labSrc.includes('it-helpdesk'), 'dead it-helpdesk branch must be removed');
    assert.ok(!labSrc.includes('ItHelpdeskAndAssetsPanel'), 'unused helpdesk import must be removed');
  });
});
