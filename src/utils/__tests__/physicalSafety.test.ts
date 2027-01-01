import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  PHYSICAL_SAFETY_TIPS,
  WELLNESS_BONUS_XP,
  WELLNESS_BREAK_SECONDS,
  WELLNESS_SESSION_INTERVAL_MS,
  WELLNESS_SNOOZE_MS,
  getSafetyTipByIndex,
  getSafetyTipForMascot,
  getScreenSmartBadgeTier,
  getWellnessStats,
} from '../physicalSafety';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('physicalSafety library covers all 4 KS2 categories and 5 non-bird mascots', () => {
  const categories = new Set(PHYSICAL_SAFETY_TIPS.map((t) => t.category));
  assert.ok(categories.has('eye-rule'));
  assert.ok(categories.has('posture'));
  assert.ok(categories.has('stretch'));
  assert.ok(categories.has('glare'));

  const mascots = new Set(PHYSICAL_SAFETY_TIPS.map((t) => t.mascotId));
  assert.deepEqual(
    [...mascots].sort(),
    ['bitbot', 'bytefox', 'pixelina', 'robot-inventor', 'sparkychip'].sort()
  );

  assert.equal(WELLNESS_SESSION_INTERVAL_MS, 20 * 60 * 1000);
  assert.equal(WELLNESS_SNOOZE_MS, 2 * 60 * 1000);
  assert.equal(WELLNESS_BREAK_SECONDS, 20);
  assert.equal(WELLNESS_BONUS_XP, 5);

  assert.equal(getSafetyTipByIndex(0).id, PHYSICAL_SAFETY_TIPS[0].id);
  assert.equal(getSafetyTipForMascot('bytefox').mascotName, 'ByteFox');
});

test('physicalSafety helpers handle SSR and Screen-Smart badge tiers cleanly', () => {
  const stats = getWellnessStats('TEST-001');
  assert.equal(stats.totalBreaksCompleted, 0);
  assert.equal(stats.streakDays, 0);
  assert.equal(stats.todayCount, 0);

  assert.equal(getScreenSmartBadgeTier(0).tier, 'Starter');
  assert.equal(getScreenSmartBadgeTier(3).tier, 'Eye-Care Pro');
  assert.equal(getScreenSmartBadgeTier(8).tier, 'Healthy Coder');
  assert.equal(getScreenSmartBadgeTier(15).tier, 'Wellness Legend');
});

test('zero-bird house style rule holds across all new physical safety files', () => {
  const forbidden = /\b(bird|owl|owlbert|parrot|falcon|feather|egg)\b/i;
  const files = [
    'src/utils/physicalSafety.ts',
    'src/components/shared/WellnessBreakCard.tsx',
    'src/components/shared/ScreenSmartPassportCard.tsx',
  ];
  for (const rel of files) {
    const content = readSrc(rel);
    assert.equal(forbidden.test(content), false, `Forbidden reference found in ${rel}`);
  }
});

test('all 4 display modes, mute guard, reduced motion, SSE sync, and A4 poster are wired', () => {
  const wellnessCard = readSrc('src/components/shared/WellnessBreakCard.tsx');
  assert.match(wellnessCard, /magicSoundFx\.isMuted\(\)/);
  assert.match(wellnessCard, /prefers-reduced-motion/);
  assert.match(wellnessCard, /Remind.*2\s*min/i);
  assert.match(wellnessCard, /eye_rule_window_real_/);
  assert.match(wellnessCard, /posture_90_real_/);
  assert.match(wellnessCard, /wrist_stretch_real_/);
  assert.match(wellnessCard, /screen_distance_glare_real_/);
  assert.doesNotMatch(wellnessCard, /viewBox="0 0 180 110"/);

  const passportCard = readSrc('src/components/shared/ScreenSmartPassportCard.tsx');
  assert.match(passportCard, /Screen-Smart Explorer/);
  assert.match(passportCard, /healthy_screen_habits_poster\.jpg/);
  assert.match(passportCard, /posture_90_real_/);
  assert.doesNotMatch(passportCard, /viewBox="0 0 260 155"/);

  const strip = readSrc('src/components/teacher/LiveLessonControlStrip.tsx');
  assert.match(strip, /Class Stretch \(20s\)/);
  assert.match(strip, /stretch-break/);

  const stream = readSrc('src/hooks/useLiveClassroomStream.ts');
  assert.match(stream, /stretch-break/);

  const server = readSrc('server.ts');
  assert.match(server, /stretch-break/);

  const pupil = readSrc('src/components/pupil/PupilPortal.tsx');
  assert.match(pupil, /<(?:ErgonomicsWellnessModal|WellnessBreakCard)/);
  assert.match(pupil, /onStartWellnessBreak=/);
  assert.match(pupil, /activePushedFocusSignal\?\.mode === 'stretch-break'/);

  const journey = readSrc('src/components/pupil/SequencedLessonJourney.tsx');
  assert.match(journey, /onStartWellnessBreak/);
  assert.doesNotMatch(journey, /props\.onStartWellnessBreak/);

  const skillPassport = readSrc('src/components/pupil/PupilSkillPassportCard.tsx');
  assert.match(skillPassport, /<ScreenSmartPassportCard/);

  const posterPath = path.join(ROOT, 'public/assets/posters/healthy_screen_habits_poster.jpg');
  assert.equal(fs.existsSync(posterPath), true);
  assert.ok(fs.statSync(posterPath).size > 50_000);
});
