import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { PupilGamificationState, StudentProfile } from '../../types/afl';
import {
  getLessonPresentationTheme,
  resolveUnitStrandKey,
  UNIT_STRAND_PALETTES,
} from '../unitPresentationTheme';
import {
  getUnseenProfileUnlocks,
  normaliseProfileThemeId,
  PROFILE_BUTTON_EFFECTS,
  PROFILE_TEXT_EFFECTS,
  PROFILE_THEMES,
  resolveEquippedProfileEffects,
} from '../profileUnlocks';

function makeGamification(overrides: Partial<PupilGamificationState> = {}): PupilGamificationState {
  return {
    studentId: 'test-pupil-1',
    coins: 50,
    gems: 5,
    xp: 120,
    level: 2,
    eggStage: 0,
    eggFragments: 0,
    eggProgress: 0,
    hatchedBirds: [],
    totalCorrectAnswers: 15,
    claimedPathwayIds: [],
    lessonStepsCompleted: {},
    ...overrides,
  } as PupilGamificationState;
}

describe('Unit-based House Style presentation themes with subtle lesson variations', () => {
  it('maps each computing strand directly to its exact House Style icon colour and glyph', () => {
    assert.equal(UNIT_STRAND_PALETTES.systems.iconHex, '#5B93F5');
    assert.equal(UNIT_STRAND_PALETTES.systems.iconGlyph, 'network');

    assert.equal(UNIT_STRAND_PALETTES.media.iconHex, '#F46B53');
    assert.equal(UNIT_STRAND_PALETTES.media.iconGlyph, 'play');

    assert.equal(UNIT_STRAND_PALETTES.programming.iconHex, '#45C4A0');
    assert.equal(UNIT_STRAND_PALETTES.programming.iconGlyph, 'code');

    assert.equal(UNIT_STRAND_PALETTES.data.iconHex, '#F5A623');
    assert.equal(UNIT_STRAND_PALETTES.data.iconGlyph, 'barchart');
  });

  it('resolves KS2 units cleanly to all 4 strands', () => {
    assert.equal(
      resolveUnitStrandKey({ strand: 'Computer Systems & Networks', title: 'Connecting Computers' }),
      'systems'
    );
    assert.equal(
      resolveUnitStrandKey({ strand: 'Creating Media', title: 'Stop-Frame Animation' }),
      'media'
    );
    assert.equal(
      resolveUnitStrandKey({ strand: 'Programming A', title: 'Sequencing Sounds' }),
      'programming'
    );
    assert.equal(
      resolveUnitStrandKey({ strand: 'Data & Information', title: 'Branching Databases' }),
      'data'
    );
  });

  it('keeps the exact primary unit colour across Lessons 1-6 while giving each lesson a subtle visual variation', () => {
    const unit = { strand: 'Programming B', title: 'Events & Actions in Programs' };
    const themes = [1, 2, 3, 4, 5, 6].map((lessonNumber) =>
      getLessonPresentationTheme(unit, { id: `y3-l${lessonNumber}`, lessonNumber })
    );

    for (const theme of themes) {
      assert.equal(theme.strand.key, 'programming');
      assert.equal(theme.strand.iconHex, '#45C4A0');
      assert.ok(theme.topRuleBackgroundCss.includes('#45C4A0'));
      assert.ok(theme.stageBackgroundCss.includes('#FFFFFF'));
    }

    const uniqueAngles = new Set(themes.map((t) => t.variation.gradientAngleDeg));
    assert.equal(uniqueAngles.size, 6);

    const uniqueWatermarks = new Set(
      themes.map(
        (t) =>
          `${t.variation.watermarkRotateDeg}:${t.variation.watermarkScale}:${t.variation.watermarkShiftX}:${t.variation.watermarkShiftY}`
      )
    );
    assert.equal(uniqueWatermarks.size, 6);
  });
});

describe('Zero bird references & Computing-aligned student profile themes', () => {
  it('provides clean Computing House-Style profile themes that switch cleanly without errors', () => {
    const names = PROFILE_THEMES.map((t) => t.name);
    for (const expectedName of [
      'Default House Style',
      'Networks Blue',
      'Media Coral',
      'Code Teal',
      'Data Amber',
    ]) {
      assert.ok(names.includes(expectedName), `Missing expected theme: ${expectedName}`);
    }

    const gam = makeGamification({ totalCorrectAnswers: 0 });
    for (const coreId of [
      'theme_classic',
      'theme_networks_blue',
      'theme_media_coral',
      'theme_code_teal',
      'theme_data_amber',
    ]) {
      const profile = { profileThemeId: coreId } as StudentProfile;
      const resolved = resolveEquippedProfileEffects(gam, profile);
      assert.equal(resolved.theme.id, coreId);
      assert.ok(resolved.theme.cssClass.length > 0);
    }

    const unseen = getUnseenProfileUnlocks(makeGamification({ totalCorrectAnswers: 0 }));
    const unseenIds = unseen.map((u) => u.id);
    assert.ok(!unseenIds.includes('theme_networks_blue'));
    assert.ok(!unseenIds.includes('theme_media_coral'));
  });

  it('migrates previously saved legacy theme IDs cleanly without broken labels or runtime errors', () => {
    assert.equal(normaliseProfileThemeId('theme_cobalt_spark'), 'theme_networks_blue');
    assert.equal(normaliseProfileThemeId('theme_vermilion_phoenix'), 'theme_media_coral');
    assert.equal(normaliseProfileThemeId('theme_emerald_canopy'), 'theme_code_teal');
    assert.equal(normaliseProfileThemeId('theme_marigold_royal'), 'theme_data_amber');
    assert.equal(normaliseProfileThemeId('theme_trader_aurora'), 'theme_four_strand_prism');
    assert.equal(normaliseProfileThemeId('theme_sovereign_prism'), 'theme_four_strand_prism');

    const resolved = resolveEquippedProfileEffects(
      makeGamification({ totalCorrectAnswers: 2 }),
      { profileThemeId: 'theme_vermilion_phoenix' } as StudentProfile
    );
    assert.equal(resolved.theme.id, 'theme_media_coral');
    assert.equal(resolved.theme.name, 'Media Coral');
  });

  it('contains zero user-facing bird, egg, hatch, aviary, or rarity tier strings in profile unlocks and active UI files', () => {
    const forbidden = /\b(birds?|hatch(?:ed|ing)?|eggs?|aviary|super rare|legendary|golden spark)\b/i;

    for (const perk of [...PROFILE_THEMES, ...PROFILE_TEXT_EFFECTS, ...PROFILE_BUTTON_EFFECTS]) {
      const combined = `${perk.name} ${perk.shortDesc} ${perk.detailedDesc} ${perk.unlockRuleLabel}`;
      assert.doesNotMatch(combined, forbidden, `Unexpected bird/rarity string in perk ${perk.id}`);
    }

    const root = process.cwd();
    const checkedFiles = [
      'src/components/pupil/PupilProfileView.tsx',
      'src/components/pupil/PupilHelpHubView.tsx',
      'src/components/teacher/TeacherSettingsModal.tsx',
      'src/utils/profileUnlocks.ts',
    ];

    for (const relPath of checkedFiles) {
      const source = fs.readFileSync(path.join(root, relPath), 'utf8');
      assert.doesNotMatch(source, forbidden, `Unexpected bird/rarity string in ${relPath}`);
    }
  });
});
