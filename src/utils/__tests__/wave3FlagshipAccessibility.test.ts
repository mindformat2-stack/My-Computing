import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  getEmptyWellnessStats,
  getScreenSmartBadgeTier,
  mergeWellnessStatsWithCloud,
} from '../physicalSafety';

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

describe('Wave 3 Accessibility & iPad Polish: Flagship Real-World Simulations', () => {
  it('implements ARIA roving tablist keyboard navigation, tabpanel semantics, and 2D pixel grid arrow keys', () => {
    const simSrc = readRepoFile('src/components/shared/FlagshipRealWorldSimulations.tsx');

    // Roving tablist + tabpanel semantics
    assert.match(simSrc, /aria-controls="flagship-sim-panel"/);
    assert.match(simSrc, /tabIndex=\{active \? 0 : -1\}/);
    assert.match(simSrc, /e\.key === 'ArrowRight'/);
    assert.match(simSrc, /e\.key === 'ArrowLeft'/);
    assert.match(simSrc, /e\.key === 'Home'/);
    assert.match(simSrc, /e\.key === 'End'/);
    assert.match(simSrc, /role="tabpanel"/);
    assert.match(simSrc, /focus-visible:ring-2/);

    // 2D pixel grid keyboard navigation
    assert.match(simSrc, /role="grid"/);
    assert.match(simSrc, /e\.key === 'ArrowDown'/);
    assert.match(simSrc, /e\.key === 'ArrowUp'/);
    assert.match(simSrc, /focusedPixelIdx/);
  });

  it('uses 768px iPad md:grid-cols-12 two-pane layouts across all 4 Flagship Simulations', () => {
    const simSrc = readRepoFile('src/components/shared/FlagshipRealWorldSimulations.tsx');

    assert.doesNotMatch(simSrc, /lg:grid-cols-12/);
    assert.doesNotMatch(simSrc, /lg:col-span-[57]/);
    const mdGrids = simSrc.match(/md:grid-cols-12/g) ?? [];
    assert.ok(mdGrids.length >= 5, `Expected at least 5 md:grid-cols-12 panels, found ${mdGrids.length}`);
  });
});

describe('Wave 3 Wellness Sync: Cross-Device & Cross-Tab Healthy Coder Badge', () => {
  it('merges cloud-synced Healthy Coder Bonus rewards with device-local wellness stats', () => {
    const now = new Date('2026-09-16T10:30:00.000Z');
    const emptyLocal = getEmptyWellnessStats();
    const cloudRewards = [
      { label: 'Healthy Coder Bonus', createdAt: '2026-09-14T09:00:00.000Z' },
      { label: 'Packet Dash Reward', createdAt: '2026-09-15T09:00:00.000Z' },
      { label: 'Healthy Coder Bonus', createdAt: '2026-09-15T10:00:00.000Z' },
      { label: 'Healthy Coder Bonus', createdAt: '2026-09-16T08:15:00.000Z' },
    ];

    const merged = mergeWellnessStatsWithCloud(emptyLocal, cloudRewards, now);
    assert.equal(merged.totalBreaksCompleted, 3);
    assert.equal(merged.todayCount, 1);
    assert.equal(merged.streakDays, 1);
    assert.equal(merged.lastCompletedDate, '2026-09-16');
    assert.equal(getScreenSmartBadgeTier(merged.totalBreaksCompleted).tier, 'Eye-Care Pro');

    // Local count ahead of cloud is never downgraded
    const higherLocal = {
      ...merged,
      totalBreaksCompleted: 9,
      streakDays: 4,
      todayCount: 2,
    };
    const mergedHigher = mergeWellnessStatsWithCloud(higherLocal, cloudRewards, now);
    assert.equal(mergedHigher.totalBreaksCompleted, 9);
    assert.equal(mergedHigher.streakDays, 4);
    assert.equal(mergedHigher.todayCount, 2);
    assert.equal(getScreenSmartBadgeTier(mergedHigher.totalBreaksCompleted).tier, 'Healthy Coder');
  });

  it('wires cloud wellness sync and cross-tab storage updates in ScreenSmartPassportCard & physicalSafety', () => {
    const safetySrc = readRepoFile('src/utils/physicalSafety.ts');
    const cardSrc = readRepoFile('src/components/shared/ScreenSmartPassportCard.tsx');

    assert.match(safetySrc, /window\.addEventListener\('storage'/);
    assert.match(cardSrc, /mergeWellnessStatsWithCloud/);
    assert.match(cardSrc, /useAfLSelector/);
    assert.doesNotMatch(cardSrc, /min-h-\[44px\]/);
    assert.match(cardSrc, /min-h-\[48px\]/);
  });
});

describe('Wave 3 Final Governance Gate: Flagship Modules Hygiene', () => {
  it('enforces >= 12px typography, canonical House Style palette, and zero bird/aviary copy across flagship modules', () => {
    const modules = [
      'src/components/shared/FlagshipRealWorldSimulations.tsx',
      'src/components/shared/AnimatedConceptWalkthrough.tsx',
      'src/components/shared/ScreenSmartPassportCard.tsx',
      'src/components/shared/PrivacyNoticeModal.tsx',
      'src/utils/pdpplConsent.ts',
      'src/utils/pupilAutoSaveState.ts',
    ];

    for (const rel of modules) {
      const src = readRepoFile(rel);
      assert.doesNotMatch(src, /\btext-\[(?:9|10|11)px\]/, `${rel} must not use sub-12px text`);
      assert.doesNotMatch(
        src,
        /\b(?:bg|text|border|from|to|via)-(?:indigo|sky|purple|violet|fuchsia|pink|cyan|teal|rose)-/,
        `${rel} must stay within canonical House Style hues`
      );
      assert.doesNotMatch(src, /\b(?:aviary|owlbert|falcon|eagle|parrot|nest|hatch)\b/i, `${rel} must not contain bird/aviary references`);
    }
  });
});
