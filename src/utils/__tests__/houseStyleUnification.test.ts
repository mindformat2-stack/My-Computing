import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { HOUSE_BRAND, HOUSE_GEOMETRY, HOUSE_STRANDS } from '../../config/houseStyleTheme';
import { HOUSE_STYLE_TOKENS as BRAND_TOKENS } from '../../data/brandStudioLinks';
import { HOUSE_STYLE_TOKENS as PRINT_TOKENS } from '../ipProtection';
import { HOUSE_COLORS } from '../houseStyleColors';
import { UNIT_STRAND_PALETTES } from '../unitPresentationTheme';
import { YEAR_GROUP_THEMES } from '../yearTheme';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function collectFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      collectFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Canonical House Style & Design System Unification', () => {
  it('anchors brand, print, strand, unit, and year modules to Royal Blue, Deep Navy, and Warm Gold', () => {
    assert.equal(HOUSE_BRAND.royalBlue, '#1E3A8A');
    assert.equal(HOUSE_BRAND.deepNavy, '#0F172A');
    assert.equal(HOUSE_BRAND.warmGold, '#F59E0B');

    assert.equal(BRAND_TOKENS.royalBlue, HOUSE_BRAND.royalBlue);
    assert.equal(BRAND_TOKENS.warmGold, HOUSE_BRAND.warmGold);
    assert.equal(PRINT_TOKENS.royalNavy, HOUSE_BRAND.royalBlue);
    assert.equal(PRINT_TOKENS.gold, HOUSE_BRAND.warmGold);

    assert.equal(HOUSE_COLORS.cobalt.deepHex, HOUSE_BRAND.royalBlue);
    assert.equal(HOUSE_COLORS.marigold.hex, HOUSE_BRAND.warmGold);

    assert.equal(UNIT_STRAND_PALETTES.systems.iconHex, HOUSE_STRANDS.systems.hex);
    assert.equal(UNIT_STRAND_PALETTES.media.iconHex, HOUSE_STRANDS.media.hex);
    assert.equal(UNIT_STRAND_PALETTES.programming.iconHex, HOUSE_STRANDS.programming.hex);
    assert.equal(UNIT_STRAND_PALETTES.data.iconHex, HOUSE_STRANDS.data.hex);
  });

  it('unifies Year 3-6 card radii and 48px tactile button sizing', () => {
    for (const yg of ['Year 3', 'Year 4', 'Year 5', 'Year 6'] as const) {
      assert.equal(YEAR_GROUP_THEMES[yg].cardRadiusClass, HOUSE_GEOMETRY.cardRadiusClass);
      assert.ok(YEAR_GROUP_THEMES[yg].buttonScaleClass.includes('min-h-[48px]'));
    }
  });

  it('eliminates off-brand indigo/sky/purple/violet/fuchsia/pink utilities from components and data', () => {
    const offBrandRe = /\b(bg|text|border|from|via|to)-(indigo|sky|purple|violet|fuchsia|pink)-/;
    const files = [
      ...collectFiles(path.join(ROOT, 'src/components')),
      ...collectFiles(path.join(ROOT, 'src/data')),
    ];
    const offenders: string[] = [];
    for (const file of files) {
      if (offBrandRe.test(fs.readFileSync(file, 'utf8'))) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    assert.deepEqual(offenders, [], `Found off-brand utilities in: ${offenders.join(', ')}`);
  });

  it('enforces unified min-h-14 headers and house print font stacks (Plus Jakarta Sans + Noto Sans Arabic + IBM Plex Mono)', () => {
    for (const portal of [
      'src/components/auth/LoginScreen.tsx',
      'src/components/pupil/PupilPortal.tsx',
      'src/components/teacher/TeacherCommandCentre.tsx',
      'src/components/parent/ParentPortalView.tsx',
    ]) {
      assert.ok(readSrc(portal).includes('studio-header min-h-14'), `${portal} missing unified min-h-14 header`);
    }

    assert.ok(!readSrc('src/utils/teacherAdminExports.ts').includes('Calibri'));
    assert.ok(readSrc('src/utils/teacherAdminExports.ts').includes('Noto Sans Arabic'));
    assert.ok(readSrc('src/utils/houseStyleReportFormatter.ts').includes('Noto Sans Arabic'));
    assert.ok(readSrc('src/utils/parentSuitePrintEngine.ts').includes('IBM Plex Mono'));
    assert.ok(readSrc('src/utils/yearbookPdfEngine.ts').includes('<bdi dir="ltr">'));
    assert.ok(readSrc('src/components/teacher/PupilCodesDirectoryModal.tsx').includes('crown-bar'));
  });
});
