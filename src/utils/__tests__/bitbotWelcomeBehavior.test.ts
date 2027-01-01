import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { importWithRetry, isDynamicImportError } from '../../utils/lazyWithRetry';
import {
  CHARACTER_MOVEMENT_PROFILES,
  COMPANION_MESSAGE_DISPLAY_MS,
  COMPANION_ROAM_DURATION_SECONDS,
  COMPANION_WELCOME_DURATION_SECONDS,
  PLATFORM_ROAMING_CHARACTERS,
  computeBitBotStageMetrics,
  computeCharacterMovementPose,
  computeGrappleSwingPose,
  computeJetpackFlightPose,
  nextBitBotAppearanceDelayMs,
  pickBitBotPraise,
  pickBitBotWelcomeMessages,
  pickRandomRoamingCharacter,
  pickWeightedSequenceForCharacter,
} from '../../components/shared/BitBotBottomWalker';

test('lazyWithRetry recovers from transient dynamic module fetch errors', async () => {
  assert.equal(
    isDynamicImportError(
      new TypeError('Failed to fetch dynamically imported module: https://example.test/PupilPortal.tsx')
    ),
    true
  );
  assert.equal(isDynamicImportError(new Error('Normal application error')), false);

  let attempts = 0;
  const result = await importWithRetry(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError(
          'Failed to fetch dynamically imported module: https://example.test/PupilPortal.tsx'
        );
      }
      return { default: 'ok' };
    },
    { retries: 2, delayMs: 1, allowReload: false }
  );
  assert.equal(attempts, 3);
  assert.deepEqual(result, { default: 'ok' });
});

test('BitBot responsiveness — scales cleanly with 1:1 ratio awareness for Mobile, Tablet, and PC', () => {
  const mobile = computeBitBotStageMetrics(375, 667);
  assert.equal(mobile.device, 'mobile');
  assert.ok(mobile.sizePx >= 64 && mobile.sizePx <= 82);
  assert.equal(mobile.bottomPx, 76);
  assert.ok(mobile.bubbleMaxW <= 244);

  const shortPhone = computeBitBotStageMetrics(360, 500);
  assert.equal(shortPhone.device, 'mobile');
  assert.ok(shortPhone.sizePx <= 68);

  const tablet = computeBitBotStageMetrics(768, 1024);
  assert.equal(tablet.device, 'tablet');
  assert.ok(tablet.sizePx >= 84 && tablet.sizePx <= 98);
  assert.equal(tablet.bottomPx, 78);

  const pc = computeBitBotStageMetrics(1440, 900);
  assert.equal(pc.device, 'pc');
  assert.ok(pc.sizePx >= 106 && pc.sizePx <= 126);
  assert.equal(pc.bottomPx, 14);
  assert.ok(pc.maxLiftPx > mobile.maxLiftPx);
});

test('Companion welcome & short non-repeating messages — personalises first-name greetings and keeps bubbles brief', () => {
  const [opener, closer] = pickBitBotWelcomeMessages('Amina Al-Mansoor');
  assert.ok(opener.includes('Amina'));
  assert.ok(closer.includes('Amina'));
  assert.match(opener + ' ' + closer, /(welcome|hello|hi)/i);
  assert.match(opener + ' ' + closer, /(enjoy|fun|joyful|exciting|brilliant)/i);
  assert.ok(opener.split(/\s+/).length <= 8, `Expected short opener, got: ${opener}`);
  assert.ok(closer.split(/\s+/).length <= 8, `Expected short closer, got: ${closer}`);

  const general = pickBitBotWelcomeMessages();
  assert.ok(general[0].length > 12 && general[1].length > 12);

  // Short praise messages do not repeat until the pool is exhausted
  const used = new Set<string>();
  const seen: string[] = [];
  let last = '';
  for (let i = 0; i < 10; i += 1) {
    const next = pickBitBotPraise('Zayd', last, used);
    assert.ok(next.includes('Zayd'));
    assert.ok(next.split(/\s+/).length <= 6, `Expected crisp short message, got: ${next}`);
    assert.ok(!seen.includes(next), `Message should not repeat before pool resets: ${next}`);
    seen.push(next);
    last = next;
  }

  // Readable auto-hide duration (neither flashed too quickly nor lingering too long)
  assert.ok(
    COMPANION_MESSAGE_DISPLAY_MS >= 3500 && COMPANION_MESSAGE_DISPLAY_MS <= 5000,
    `Expected readable bubble duration, got ${COMPANION_MESSAGE_DISPLAY_MS}ms`
  );

  for (let i = 0; i < 25; i += 1) {
    const delay = nextBitBotAppearanceDelayMs();
    assert.ok(delay >= 45_000 && delay <= 105_000);
  }
});

test('Multi-character cinematic roaming — includes all non-bird platform characters with slow movement and valid assets', () => {
  assert.ok(PLATFORM_ROAMING_CHARACTERS.length >= 12);

  for (const char of PLATFORM_ROAMING_CHARACTERS) {
    assert.doesNotMatch(
      `${char.id} ${char.name} ${char.portraitSrc} ${char.fullBodySrc || ''}`,
      /\b(bird|owl|hawk|falcon|parrot|feather|egg)\b/i
    );
    const assetPath = path.join(process.cwd(), 'public', char.portraitSrc.replace(/^\//, ''));
    assert.ok(fs.existsSync(assetPath), `Missing character portrait asset: ${assetPath}`);
    if (char.fullBodySrc) {
      const fullPath = path.join(process.cwd(), 'public', char.fullBodySrc.replace(/^\//, ''));
      assert.ok(fs.existsSync(fullPath), `Missing character full-body asset: ${fullPath}`);
    }
    assert.ok(
      CHARACTER_MOVEMENT_PROFILES[char.movementType],
      `Missing movement profile for ${char.id}: ${char.movementType}`
    );
  }

  // At least 9 non-BitBot characters already ship borderless transparent full-body cutouts
  const transparentCount = PLATFORM_ROAMING_CHARACTERS.filter(
    (char) => char.fullBodySrc && char.isTransparentFullBody
  ).length;
  assert.ok(transparentCount >= 9, `Expected >= 9 full-body transparent WebPs, got ${transparentCount}`);

  // Random selection avoids back-to-back repeats and spans multiple characters
  const pickedIds = new Set<string>();
  let prevId = PLATFORM_ROAMING_CHARACTERS[0].id;
  for (let i = 0; i < 30; i += 1) {
    const next = pickRandomRoamingCharacter(prevId);
    assert.notEqual(next.id, prevId);
    pickedIds.add(next.id);
    prevId = next.id;
  }
  assert.ok(pickedIds.size >= 5, `Expected varied random character selection, saw ${pickedIds.size}`);

  // Slow, calm roaming durations
  assert.ok(COMPANION_ROAM_DURATION_SECONDS.walk >= 15);
  assert.ok(COMPANION_ROAM_DURATION_SECONDS.grapple >= 14);
  assert.ok(COMPANION_ROAM_DURATION_SECONDS.jetpack >= 16);
  assert.ok(COMPANION_ROAM_DURATION_SECONDS.peek >= 8.5);
  assert.ok(COMPANION_WELCOME_DURATION_SECONDS >= 20);
});

test('BitBot Spider-Man swing & Jetpack top-edge flight curves move smoothly without leaving bounds', () => {
  const swingMid = computeGrappleSwingPose(0.5, 80, 900, 280, 1);
  assert.ok(Math.abs(swingMid.liftY - 280) < 1);
  assert.ok(swingMid.x > 450 && swingMid.x < 520);

  const jetStart = computeJetpackFlightPose(0, 900, 80, 560);
  const jetTop = computeJetpackFlightPose(0.5, 900, 80, 560);
  const jetEnd = computeJetpackFlightPose(1, 900, 80, 560);
  assert.equal(jetStart.liftY, 0);
  assert.ok(jetTop.liftY >= 550);
  assert.ok(Math.abs(jetEnd.liftY) < 1);
  assert.ok(Math.abs(jetEnd.x - 80) < 1);
});

test('Companion integration — App removes floating BitBot icon, gates multi-character walker on pupil login, and runs all 4 slow cinematic movements', () => {
  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const walkerSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/shared/BitBotBottomWalker.tsx'),
    'utf8'
  );

  // Floating BitBot icon must NOT be rendered in App.tsx
  assert.doesNotMatch(appSrc, /<BitBotPreviewModal/);

  assert.match(appSrc, /enabled=\{route\.kind === 'pupil' && Boolean\(activePupil\)\}/);
  assert.match(appSrc, /loginSessionKey=\{route\.kind === 'pupil' && activePupil \? activePupil\.code : undefined\}/);
  assert.match(walkerSrc, /bitBotSeqSrc\('peek'/);
  assert.match(walkerSrc, /bitBotSeqSrc\('walk'/);
  assert.match(walkerSrc, /bitBotSeqSrc\('jetpack'/);
  assert.doesNotMatch(walkerSrc, /companion-grapple-wire/);
  assert.match(walkerSrc, /BITBOT_SEQUENCES[\s\S]*\['walk',\s*'jetpack',\s*'peek'\]/);
  assert.match(walkerSrc, /companion-cinematic-aura/);
  assert.match(walkerSrc, /companion-glass-bubble/);
  assert.match(walkerSrc, /aspect-square/);
  assert.match(walkerSrc, /object-contain object-bottom/);
  assert.match(walkerSrc, /t >= 1\.5/);
  assert.doesNotMatch(walkerSrc, /text-\[\d+px\]/);
});

test('Character-type customised movement — grounded walkers glide strictly level (zero jumping) while legs/wheels animate', () => {
  // All grounded characters (bipedal walkers + tracked rover) must have ZERO vertical bob during walk
  const groundedTypes = ['robot', 'fox', 'panda', 'creative', 'chip', 'coder', 'rover'] as const;
  for (const type of groundedTypes) {
    const profile = CHARACTER_MOVEMENT_PROFILES[type];
    assert.equal(
      profile.walkBobPx,
      0,
      `Expected zero jumping (walkBobPx === 0) for grounded type ${type}, got ${profile.walkBobPx}`
    );
    const pose = computeCharacterMovementPose(type, 'walk', 0.25, 80, 900, 1, 240, 480);
    assert.equal(
      pose.bobY,
      0,
      `Expected zero vertical bounce (bobY === 0) during walk for ${type}, got ${pose.bobY}`
    );
    assert.equal(
      pose.liftY,
      0,
      `Expected floor-locked liftY === 0 during walk for ${type}, got ${pose.liftY}`
    );
  }

  // Hoverboard flyer & space characters keep gentle low-gravity/hover clearance without bouncy hops
  for (const [type, profile] of Object.entries(CHARACTER_MOVEMENT_PROFILES)) {
    assert.ok(
      profile.walkBobPx <= 1.2,
      `Expected calm natural walkBobPx <= 1.2px for ${type}, got ${profile.walkBobPx}`
    );
  }

  // Hoverboard flyer & space characters glide higher than panda during jetpack cruise
  const spaceJet = computeCharacterMovementPose('space', 'jetpack', 0.5, 80, 900, 1, 240, 480);
  const flyerJet = computeCharacterMovementPose('flyer', 'jetpack', 0.5, 80, 900, 1, 240, 480);
  const pandaJet = computeCharacterMovementPose('panda', 'jetpack', 0.5, 80, 900, 1, 240, 480);
  assert.ok(spaceJet.liftY > pandaJet.liftY);
  assert.ok(flyerJet.liftY > pandaJet.liftY);

  // Hoverboard flyer keeps slight hover clearance off the floor during walk
  const flyerWalk = computeCharacterMovementPose('flyer', 'walk', 0.5, 80, 900, 1, 240, 480);
  assert.ok(flyerWalk.liftY >= 8);

  // Weighted sequence picker never repeats the previous sequence
  const rover = PLATFORM_ROAMING_CHARACTERS.find((c) => c.id === 'cyber-rover')!;
  const nextSeq = pickWeightedSequenceForCharacter(rover, 'walk', 0.1);
  assert.notEqual(nextSeq, 'walk');
});

test('60-FPS articulated companion rig — natural alternating bipedal leg walking, 7-wheel rover treads, and creative 3D signal modes', async () => {
  const {
    CHARACTER_SIGNATURE_MOVES,
    COMPANION_RIG_FPS,
    computeBipedalWalkLegPose,
    computeGroundedRoverKinematics,
    quantiseTo60FpsFrame,
  } = await import('../../utils/companionRigEngine');

  assert.equal(COMPANION_RIG_FPS, 60);
  const f1 = quantiseTo60FpsFrame(1 / 60 + 0.002);
  assert.equal(f1.frameIndex, 1);

  // Every non-BitBot companion must have its own dedicated articulated rig & 4 custom move names
  const expectedBipedalIds = [
    'bytefox',
    'datapanda',
    'pixelina',
    'sparkychip',
    'novacoder',
    'space-explorer',
    'digital-artist',
    'robot-inventor',
    'young-coder',
  ];
  for (const char of PLATFORM_ROAMING_CHARACTERS) {
    if (char.usesSpriteFrames) continue;
    const meta = CHARACTER_SIGNATURE_MOVES[char.id];
    assert.ok(meta, `Missing articulated rig metadata for ${char.id}`);
    assert.ok(meta.moveNames.walk.length >= 6);
    assert.ok(meta.moveNames.grapple.length >= 6);
    assert.ok(meta.moveNames.jetpack.length >= 6);
    assert.ok(meta.moveNames.peek.length >= 6);
    if (expectedBipedalIds.includes(char.id)) {
      assert.ok(meta.rig.legRig, `Expected bipedal legRig for ${char.id}`);
      assert.ok(meta.rig.legRig.hipY > 0.5 && meta.rig.legRig.hipY < 0.92);
      assert.ok(meta.rig.legRig.left.maxX <= meta.rig.legRig.right.minX + 0.02);
      assert.ok(meta.rig.legRig.maxSwingRad >= 0.25 && meta.rig.legRig.maxSwingRad <= 0.45);
    }
  }

  // Bipedal walk leg kinematics produce opposing 180°-alternating legs with knee-bend lift ONLY on swinging leg
  const midStride = computeBipedalWalkLegPose(Math.PI / 2, 0.36, 0.16, 1, 'walk');
  assert.ok(
    midStride.left.rotateRad * midStride.right.rotateRad < 0,
    `Expected opposite left/right leg angles at mid-stride, got L=${midStride.left.rotateRad} R=${midStride.right.rotateRad}`
  );
  // At phase = 0 (swing velocity peak for left leg), left swings forward with knee lift while right stays planted
  const leftSwingMid = computeBipedalWalkLegPose(0, 0.36, 0.16, 1, 'walk');
  assert.ok(leftSwingMid.left.kneeLiftNorm > 0.05, 'Swinging left leg must bend knee slightly');
  assert.equal(leftSwingMid.right.kneeLiftNorm, 0, 'Planted stance leg must stay flat on ground');
  // Standing still ('peek' or motionBlend === 0) returns both legs calmly to neutral 0°
  const standing = computeBipedalWalkLegPose(Math.PI / 2, 0.36, 0.16, 1, 'peek');
  assert.equal(standing.left.rotateRad, 0);
  assert.equal(standing.right.rotateRad, 0);

  // Cyber Rover must define all 7 rotating wheels + treads and stay strictly flat on ground during walk
  const roverMeta = CHARACTER_SIGNATURE_MOVES['cyber-rover'];
  assert.equal(roverMeta.hasRotatingTreads, true);
  assert.ok((roverMeta.rig.wheels?.length ?? 0) >= 7, 'Expected all 7 visible rover wheels rigged');
  const roverWalk = computeGroundedRoverKinematics('walk', 0.5, 100, 900, 1, 2.5);
  assert.equal(roverWalk.liftY, 0);
  assert.equal(roverWalk.bobY, 0);

  for (const slot of ['peek', 'walk', 'grapple', 'jetpack'] as const) {
    const pose = computeGroundedRoverKinematics(slot, 0.5, 100, 900, 1, 2.5);
    assert.equal(pose.liftY, 0, `Expected Cyber Rover liftY === 0 during ${slot}, got ${pose.liftY}`);
    assert.ok(pose.bobY <= 0.8, `Expected subtle suspension bob for Cyber Rover during ${slot}, got ${pose.bobY}`);
  }

  // VisualAid3DSimulator exposes creative connection modes: 0 & 1, Underground, Circuit, Wireless, Arc
  const simSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/shared/VisualAid3DSimulator.tsx'),
    'utf8'
  );
  assert.match(simSrc, /id:\s*'satellite'/);
  assert.match(simSrc, /id:\s*'pneumatic'/);
  assert.match(simSrc, /id:\s*'binary'/);
  assert.match(simSrc, /id:\s*'underground'/);
  assert.match(simSrc, /id:\s*'pcb'/);
  assert.match(simSrc, /id:\s*'wireless'/);
  assert.match(simSrc, /id:\s*'arc'/);
  assert.match(simSrc, /createBinaryGlyphTexture/);
  assert.match(simSrc, /createRelaySatelliteRig/);
  assert.match(simSrc, /createCourierCapsuleMesh/);
});

test('Mobile layout guards — Concept Film HUD never overlaps 16:9 stage and wellness banner stacks cleanly on mobile', () => {
  const walkthroughSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/shared/AnimatedConceptWalkthrough.tsx'),
    'utf8'
  );
  const journeySrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/pupil/SequencedLessonJourney.tsx'),
    'utf8'
  );

  // Concept Film stage renders 16:9 SVG completely unobstructed (zero absolute HUD overlays)
  assert.doesNotMatch(walkthroughSrc, /absolute left-3 top-3/);
  assert.doesNotMatch(walkthroughSrc, /absolute right-3 top-3/);
  assert.doesNotMatch(walkthroughSrc, /absolute inset-x-3 bottom-3/);
  assert.match(walkthroughSrc, /grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-5/);

  // Stage 3 wellness tip stacks vertically below lg so text is never crushed on mobile
  assert.match(
    journeySrc,
    /aria-label="Healthy screen habit tip"\s+className="no-print flex flex-col lg:flex-row/
  );
});

