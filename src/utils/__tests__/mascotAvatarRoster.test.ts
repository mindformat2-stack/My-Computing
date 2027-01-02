import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CHARACTER_IDS,
  CHARACTER_META,
  getWellnessCharacterId,
  resolveCharacterId,
  type CharacterId,
  type MascotMood,
} from '../../components/characters/characterMeta';
import { CHARACTER_SVG_COMPONENTS } from '../../components/characters/svgs';

const ROOT = process.cwd();

const EXPECTED_3D_CHARACTERS: CharacterId[] = [
  'bitbot',
  'bytefox',
  'datapanda',
  'pixelina',
  'novacoder',
  'sparkychip',
  'bug-buster-turret',
  'maze-rover',
  'sky-dash-hero',
];

const EXPECTED_SVG_CHARACTERS: CharacterId[] = [
  'gearbot',
  'astrohawk',
  'owlbert',
  'sketchfox',
  'ai-study-coach',
];

describe('14-Character Modular Roster, Bespoke Animated SVGs & Spotlight Stage', () => {
  it('registers all 14 canonical characters with the exact 9 3D-image vs 5 animated-SVG split', () => {
    assert.equal(CHARACTER_IDS.length, 14);
    assert.equal(Object.keys(CHARACTER_META).length, 14);

    const actual3d = CHARACTER_IDS.filter((id) => CHARACTER_META[id].assetMode === '3d-image');
    const actualSvg = CHARACTER_IDS.filter((id) => CHARACTER_META[id].assetMode === 'animated-svg');

    assert.deepEqual([...actual3d].sort(), [...EXPECTED_3D_CHARACTERS].sort());
    assert.deepEqual([...actualSvg].sort(), [...EXPECTED_SVG_CHARACTERS].sort());

    const registrySrc = fs.readFileSync(
      path.join(ROOT, 'src/components/characters/characterRegistry.ts'),
      'utf8'
    );

    for (const id of EXPECTED_3D_CHARACTERS) {
      const filename = CHARACTER_META[id].imageFilename;
      assert.ok(filename, `Expected imageFilename for 3D character ${id}`);
      const fullPath = path.join(ROOT, 'src/assets/images', filename);
      assert.equal(fs.existsSync(fullPath), true, `Missing 3D image file on disk: ${fullPath}`);
      assert.ok(
        registrySrc.includes(filename),
        `characterRegistry.ts must directly import ${filename}`
      );
    }

    assert.equal(
      CHARACTER_META['ai-study-coach'].publicEmblemPath,
      '/assets/extracted-characters/emblem-ai-study-coach.jpg'
    );
  });

  it('resolves all canonical IDs, legacy aliases, and wellness mascot safely', () => {
    for (const id of CHARACTER_IDS) {
      assert.equal(resolveCharacterId(id), id);
      assert.equal(resolveCharacterId(`  ${id.toUpperCase()}  `), id);
    }

    const aliasExpectations: Array<[string, CharacterId]> = [
      ['tech-bitbot', 'bitbot'],
      ['tech-bytefox', 'bytefox'],
      ['tech-datapanda', 'datapanda'],
      ['tech-pixelina', 'pixelina'],
      ['tech-novacoder', 'novacoder'],
      ['tech-novacode', 'novacoder'],
      ['tech-sparkychip', 'sparkychip'],
      ['robot-inventor', 'gearbot'],
      ['digital-artist', 'sketchfox'],
      ['bug-buster', 'bug-buster-turret'],
      ['bug-buster-turret-figure', 'bug-buster-turret'],
      ['maze-rover', 'maze-rover'],
      ['cyberrover', 'maze-rover'],
      ['cyber-rover', 'maze-rover'],
      ['sky-dash', 'sky-dash-hero'],
      ['space-explorer', 'sky-dash-hero'],
      ['study-coach', 'ai-study-coach'],
      ['young-coder', 'ai-study-coach'],
      ['owlbert', 'owlbert'],
      ['wellness-guide', 'owlbert'],
      ['astrohawk', 'astrohawk'],
    ];

    for (const [alias, expected] of aliasExpectations) {
      assert.equal(
        resolveCharacterId(alias),
        expected,
        `Alias "${alias}" should resolve to "${expected}"`
      );
    }

    assert.equal(resolveCharacterId(undefined), 'bitbot');
    assert.equal(resolveCharacterId(''), 'bitbot');
    assert.equal(resolveCharacterId('unknown-preset'), 'bitbot');
    assert.equal(getWellnessCharacterId(), 'owlbert');
  });

  it('exports all 14 bespoke animated SVG components and honours mood & reducedMotion', () => {
    assert.equal(Object.keys(CHARACTER_SVG_COMPONENTS).length, 14);
    const moods: MascotMood[] = ['idle', 'thinking', 'celebrate', 'wellness'];

    for (const id of CHARACTER_IDS) {
      const SvgComponent = CHARACTER_SVG_COMPONENTS[id];
      assert.equal(typeof SvgComponent, 'function', `Missing SVG component for ${id}`);

      for (const mood of moods) {
        const animatedHtml = renderToStaticMarkup(
          createElement(SvgComponent, { mood, reducedMotion: false })
        );
        assert.match(animatedHtml, /^<svg\b/, `${id} (${mood}) must render an <svg> root`);
        assert.match(animatedHtml, /viewBox="0 0 120 120"/, `${id} must use 120x120 viewBox`);
        assert.match(
          animatedHtml,
          /<animate(?:Transform)?\b/,
          `${id} (${mood}) should include SVG animation when reducedMotion is false`
        );
      }

      const staticHtml = renderToStaticMarkup(
        createElement(SvgComponent, { mood: 'celebrate', reducedMotion: true })
      );
      assert.doesNotMatch(
        staticHtml,
        /<animate(?:Transform)?\b/,
        `${id} must suppress SVG animation tags when reducedMotion is true`
      );
    }
  });

  it('contains zero legacy bird-trading, egg, hatch, or aviary strings in registry & spotlight files', () => {
    const bannedLegacyRe =
      /\b(birds?|hatch(?:ed|ing)?|eggs?|aviary|super rare|legendary|golden spark)\b/i;

    const filesToCheck = [
      'src/components/characters/characterMeta.ts',
      'src/components/characters/characterRegistry.ts',
      'src/components/characters/MascotAvatar.tsx',
      'src/components/shared/MascotSpotlightStage.tsx',
    ];

    for (const rel of filesToCheck) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.doesNotMatch(src, bannedLegacyRe, `${rel} must not contain legacy trading/egg copy`);
    }
  });

  it('MascotSpotlightStage delegates to MascotAvatar/resolveCharacterId and preserves rounded-full & resolveMascotPresetId', () => {
    const stageSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/shared/MascotSpotlightStage.tsx'),
      'utf8'
    );
    assert.match(stageSrc, /rounded-full/);
    assert.match(stageSrc, /export function resolveMascotPresetId/);
    assert.match(stageSrc, /resolveCharacterId/);
    assert.match(stageSrc, /<MascotAvatar/);
    assert.doesNotMatch(stageSrc, /'bug-buster':\s*'tech-bitbot'/);
    assert.doesNotMatch(stageSrc, /'maze-rover':\s*'robot-inventor'/);
  });
});
