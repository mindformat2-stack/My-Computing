import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COMPANION_CHEER_EVENT,
  COMPANION_MOVE_UNLOCKS,
  DEFAULT_COMPANION_PREFS,
  companionPrefsStorageKey,
  getCompanionMoveMeta,
  getCompanionPrefs,
  getUnlockedCompanionMoves,
  isCompanionMoveUnlocked,
  saveCompanionPrefs,
} from '../companionPrefs';
import { magicSoundFx } from '../magicSoundFx';

function read(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

test('companionPrefs XP celebration unlocks progress strictly in order with zero bird references', () => {
  assert.equal(COMPANION_MOVE_UNLOCKS.length, 5);
  for (let i = 1; i < COMPANION_MOVE_UNLOCKS.length; i += 1) {
    assert.ok(
      COMPANION_MOVE_UNLOCKS[i].requiredXp > COMPANION_MOVE_UNLOCKS[i - 1].requiredXp,
      `XP threshold for ${COMPANION_MOVE_UNLOCKS[i].id} must exceed previous move`
    );
  }
  assert.equal(isCompanionMoveUnlocked('standard', 0), true);
  assert.equal(isCompanionMoveUnlocked('victory-hop', 49), false);
  assert.equal(isCompanionMoveUnlocked('victory-hop', 50), true);
  assert.equal(isCompanionMoveUnlocked('super-celebration', 349), false);
  assert.equal(isCompanionMoveUnlocked('super-celebration', 350), true);
  assert.equal(getUnlockedCompanionMoves(125).length, 3);
  assert.equal(getCompanionMoveMeta('rainbow-sparkle').requiredXp, 220);

  for (const move of COMPANION_MOVE_UNLOCKS) {
    assert.doesNotMatch(`${move.label} ${move.shortDesc}`, /\b(bird|falcon|owl|egg|feather|wing)\b/i);
  }
});

test('companionPrefs storage helpers return safe defaults in Node/SSR without throwing', () => {
  assert.equal(companionPrefsStorageKey(' y4-abc '), 'mycomputing_companion_prefs_v1_Y4-ABC');
  assert.deepEqual(getCompanionPrefs('Y4-ABC'), DEFAULT_COMPANION_PREFS);
  const saved = saveCompanionPrefs('Y4-ABC', {
    favouriteCharacterId: 'cyber-rover',
    celebrationMoveId: 'victory-hop',
  });
  assert.equal(saved.favouriteCharacterId, 'cyber-rover');
  assert.equal(saved.celebrationMoveId, 'victory-hop');
  assert.equal(COMPANION_CHEER_EVENT, 'mycomputing:companion-cheer');
});

test('magicSoundFx handles all 8 Signal Flow styles and companion cheer safely without AudioContext', () => {
  const styles = [
    'auto',
    'satellite',
    'pneumatic',
    'binary',
    'underground',
    'pcb',
    'wireless',
    'arc',
  ] as const;
  for (const style of styles) {
    assert.doesNotThrow(() => magicSoundFx.playSignalFlowSfx(style));
  }
  assert.doesNotThrow(() => magicSoundFx.playCompanionCheer());
});

test('PupilProfileView, PupilPortal, BitBotBottomWalker, and InteractiveVisualAidsDeck wire Waves 1-3 cleanly', () => {
  const profileSrc = read('src/components/pupil/PupilProfileView.tsx');
  const portalSrc = read('src/components/pupil/PupilPortal.tsx');
  const walkerSrc = read('src/components/shared/BitBotBottomWalker.tsx');
  const deckSrc = read('src/components/shared/InteractiveVisualAidsDeck.tsx');
  const simSrc = read('src/components/shared/VisualAid3DSimulator.tsx');
  const cssSrc = read('src/index.css');

  // Wave 1: Companion Picker, XP Unlocks & Live Cheers
  assert.match(profileSrc, /My Roaming Companion/);
  assert.match(profileSrc, /Auto Surprise/);
  assert.match(profileSrc, /Test Cheer/);
  assert.match(profileSrc, /COMPANION_MOVE_UNLOCKS/);
  assert.match(profileSrc, /<bdi dir="ltr">\{liveStudent\.code\}<\/bdi>/);
  assert.match(walkerSrc, /COMPANION_CHEER_EVENT/);
  assert.match(walkerSrc, /COMPANION_PREFS_CHANGED_EVENT/);
  assert.match(walkerSrc, /magicSoundFx\.playCompanionCheer/);
  assert.match(portalSrc, /dispatchCompanionCheer\(/);
  assert.match(portalSrc, /kind:\s*'xp'/);
  assert.match(portalSrc, /kind:\s*'green'/);

  // Wave 2: Signal Flow SFX & Fix the Broken Link Mystery Mission
  assert.match(simSrc, /magicSoundFx\.playSignalFlowSfx\(opt\.id\)/);
  assert.match(deckSrc, /Fix the Broken Link/);
  assert.match(deckSrc, /handleStartBrokenLinkMission/);
  assert.match(deckSrc, /simulateSystemFlow\(activeBoard, brokenState\)\.status !== 'healthy'/);
  assert.match(deckSrc, /kind:\s*'broken-link'/);

  // Wave 3: Single consolidated A4 print & reduced motion blocks + companion print hiding
  const printMatches = cssSrc.match(/@media print\s*\{/g) ?? [];
  const reducedMatches = cssSrc.match(/@media \(prefers-reduced-motion: reduce\)\s*\{/g) ?? [];
  assert.equal(printMatches.length, 1, 'Expected exactly one consolidated @media print block');
  assert.equal(reducedMatches.length, 1, 'Expected exactly one consolidated prefers-reduced-motion block');
  assert.match(cssSrc, /\.companion-rig-canvas/);
  assert.match(cssSrc, /\.print-card-avoid-break/);
});
