import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  HOUSE_ACHIEVEMENT_BADGE_TOKENS,
  HOUSE_BRAND,
  HOUSE_BRAND_RGB,
  HOUSE_EFFORT_BADGE_TOKENS,
  HOUSE_GEOMETRY,
  HOUSE_PRINT_TOKENS,
  HOUSE_STRANDS,
} from '../../config/houseStyleTheme';
import { HOUSE_STYLE_TOKENS as BRAND_TOKENS } from '../../data/brandStudioLinks';
import { HOUSE_STYLE_TOKENS as PRINT_TOKENS } from '../ipProtection';
import { HOUSE_COLORS } from '../houseStyleColors';
import { buildStandaloneHtml } from '../printHelper';
import { SCHOOL_ACHIEVEMENT_SCALE, SCHOOL_EFFORT_SCALE } from '../schoolGradingSystem';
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
    assert.deepEqual(HOUSE_BRAND_RGB.royalBlue, [30, 58, 138]);
    assert.deepEqual(HOUSE_BRAND_RGB.warmGold, [245, 158, 11]);

    assert.equal(BRAND_TOKENS.royalBlue, HOUSE_BRAND.royalBlue);
    assert.equal(BRAND_TOKENS.warmGold, HOUSE_BRAND.warmGold);
    assert.equal(PRINT_TOKENS.royalNavy, HOUSE_BRAND.royalBlue);
    assert.equal(PRINT_TOKENS.gold, HOUSE_BRAND.warmGold);
    assert.ok(HOUSE_PRINT_TOKENS.monoFamily.includes('IBM Plex Mono'));
    assert.ok(HOUSE_PRINT_TOKENS.fontFamilyRtl.includes('Noto Sans Arabic'));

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

  it('eliminates off-brand indigo/sky/purple/violet/fuchsia/pink/cyan/teal/rose utilities across UI, data, and utils', () => {
    const offBrandRe =
      /\b(bg|text|border|ring|from|via|to|fill|stroke|shadow)-(indigo|sky|purple|violet|fuchsia|pink|cyan|teal|rose)-/;
    const files = [
      ...collectFiles(path.join(ROOT, 'src/components')),
      ...collectFiles(path.join(ROOT, 'src/data')),
      ...collectFiles(path.join(ROOT, 'src/utils')),
    ];
    const offenders: string[] = [];
    for (const file of files) {
      if (offBrandRe.test(fs.readFileSync(file, 'utf8'))) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    assert.deepEqual(offenders, [], `Found off-brand utilities in: ${offenders.join(', ')}`);
  });

  it('keeps M/WD/P/C/D and Effort 1-5 grading badges strictly on the 4 canonical house strands', () => {
    for (const meta of SCHOOL_ACHIEVEMENT_SCALE) {
      assert.equal(meta.badgeClass, HOUSE_ACHIEVEMENT_BADGE_TOKENS[meta.code].badgeClass);
      assert.ok(!/\b(teal|rose|cyan|indigo|sky|purple)-/.test(meta.badgeClass));
    }
    for (const meta of SCHOOL_EFFORT_SCALE) {
      assert.equal(meta.badgeClass, HOUSE_EFFORT_BADGE_TOKENS[meta.code].badgeClass);
      assert.ok(!/\b(teal|rose|cyan|indigo|sky|purple)-/.test(meta.badgeClass));
    }
  });

  it('enforces unified min-h-14 headers, centralised PDF/print engines, and Arabic RTL print parity', () => {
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
    assert.ok(readSrc('src/utils/parentSuitePrintEngine.ts').includes('HOUSE_PRINT_TOKENS.monoFamily'));
    assert.ok(readSrc('src/utils/yearbookPdfEngine.ts').includes('<bdi dir="ltr">'));
    assert.ok(readSrc('src/components/teacher/PupilCodesDirectoryModal.tsx').includes('crown-bar'));

    // PDF engines must consume centralised HOUSE_BRAND_RGB / HOUSE_STRANDS with zero legacy Indigo (49, 46, 129)
    const adminPdfSrc = readSrc('src/utils/adminPdfExports.ts');
    assert.ok(adminPdfSrc.includes('HOUSE_BRAND_RGB'));
    assert.ok(!adminPdfSrc.includes('49, 46, 129'), 'adminPdfExports.ts must not contain legacy Indigo RGB');

    const certPdfSrc = readSrc('src/utils/houseStyleCertificatePdf.ts');
    assert.ok(certPdfSrc.includes('HOUSE_BRAND_RGB'));
    assert.ok(!certPdfSrc.includes('217, 138, 22'), 'houseStyleCertificatePdf.ts must not contain legacy marigold RGB');

    // Bilingual Arabic RTL standalone print output
    const rtlHtml = buildStandaloneHtml({
      title: 'تقرير التقدم في الحوسبة',
      bodyContent: '<p>محتوى عربي</p>',
      includeAppStyles: false,
      lang: 'ar',
      dir: 'rtl',
    });
    assert.ok(rtlHtml.includes('<html lang="ar" dir="rtl"'));
    assert.ok(rtlHtml.includes('Noto Sans Arabic'));
  });

  it('keeps curriculum & family mission copy free of legacy bird/falcon/owl references', () => {
    const legacyBirdCopyRe = /\b(peregrine falcon|desert falcon|barn owl|wildlife bird|falcon_raw|falcon_poster)\b/i;
    const files = [
      ...collectFiles(path.join(ROOT, 'src/data')),
      path.join(ROOT, 'src/utils/unitFamilyMissions.ts'),
      path.join(ROOT, 'src/utils/ks2ExcellenceEngine.ts'),
    ];
    const offenders: string[] = [];
    for (const file of files) {
      if (legacyBirdCopyRe.test(fs.readFileSync(file, 'utf8'))) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    assert.deepEqual(offenders, [], `Found legacy bird/falcon copy in: ${offenders.join(', ')}`);
  });
});
