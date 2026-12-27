import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildHouseStyleCertificateHtml,
  buildHouseStylePrintCss,
} from '../ipProtection';
import {
  buildStandaloneHtml,
  shouldForceWhitePdfExport,
} from '../printHelper';

const ROOT = path.resolve(process.cwd());

function readText(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function listTsxFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listTsxFiles(full, acc);
    else if (entry.name.endsWith('.tsx')) acc.push(full);
  }
  return acc;
}

describe('MyComputing 5-Pillar Polish, Native Dark Mode & Semantic Token Regression Guards', () => {
  it('Pillar 1: GameTelemetryBar uses semantic <dl> with pointer-events-none select-none and zero <button> wrappers', () => {
    const src = readText('src/components/pupil/games/GameTelemetryBar.tsx');
    const fnStart = src.indexOf('export function GameTelemetryBar');
    const fnEnd = src.indexOf('export interface ScorePopupItem');
    const barBody = src.slice(fnStart, fnEnd);
    assert.ok(barBody.includes('<dl'));
    assert.ok(barBody.includes('pointer-events-none'));
    assert.ok(barBody.includes('select-none'));
    assert.ok(!/<button\b/i.test(barBody), 'GameTelemetryBar must not contain <button> elements');
  });

  it('Pillar 1 & 2: Arcade games & GameHubView retire Coins/Gems labels and use full-viewport dark stage + SVG sprites', () => {
    const gameFiles = [
      'src/components/pupil/GameHubView.tsx',
      'src/components/pupil/games/GameChildWindow.tsx',
      'src/components/pupil/games/BugBusterDefenseGame.tsx',
      'src/components/pupil/games/PacketDashGame.tsx',
      'src/components/pupil/games/PixelForgeRacerGame.tsx',
      'src/components/pupil/games/ExtraComputingGames.tsx',
    ];
    for (const file of gameFiles) {
      const src = readText(file);
      assert.ok(
        !/\b(?:Coins|Gems)\b/.test(src),
        `${file} must not expose retired Coins/Gems labels`
      );
    }

    const childWin = readText('src/components/pupil/games/GameChildWindow.tsx');
    assert.ok(childWin.includes('#060B18'));
    assert.ok(childWin.includes('max-w-7xl'));
    assert.ok(childWin.includes('studio-btn-sm'));

    assert.ok(readText('src/components/pupil/games/BugBusterDefenseGame.tsx').includes('TurretSpriteSvg'));
    assert.ok(readText('src/components/pupil/games/PacketDashGame.tsx').includes('QuantumRouterCoreSvg'));
    assert.ok(readText('src/components/pupil/games/PixelForgeRacerGame.tsx').includes('CyberRoverSvg'));
  });

  it('Pillar 3: Defines canonical --studio-btn-h-sm/md/lg tokens and aligns all portal headers with ColorModeToggle', () => {
    const css = readText('src/index.css');
    assert.ok(css.includes('--studio-btn-h-sm: 36px'));
    assert.ok(css.includes('--studio-btn-h-md: 40px'));
    assert.ok(css.includes('--studio-btn-h-lg: 44px'));
    assert.ok(css.includes('.studio-btn-sm'));
    assert.ok(css.includes('.studio-btn-md'));
    assert.ok(css.includes('.studio-btn-lg'));
    assert.ok(css.includes('.studio-btn-row'));
    assert.ok(css.includes('.studio-btn-grid-equal'));

    for (const file of [
      'src/components/auth/LoginScreen.tsx',
      'src/components/pupil/PupilPortal.tsx',
      'src/components/parent/ParentPortalView.tsx',
      'src/components/teacher/TeacherCommandCentre.tsx',
    ]) {
      const src = readText(file);
      assert.ok(src.includes('ColorModeToggle'), `${file} should render ColorModeToggle`);
      assert.ok(src.includes('studio-btn-sm'), `${file} should use studio-btn-sm`);
    }

    const pupilSrc = readText('src/components/pupil/PupilPortal.tsx');
    assert.ok(pupilSrc.includes('emblemOnlyBelowSm'));
    assert.ok(pupilSrc.includes('<AudioControlPill compact />'));

    const parentSrc = readText('src/components/parent/ParentPortalView.tsx');
    assert.ok(parentSrc.includes('studio-btn-lg'));
    assert.ok(parentSrc.includes('Print Skill Passport'));
  });

  it('Pillar 4: buildHouseStylePrintCss enforces white paper, Royal Navy repeating thead, zebra rows & house-style primitives', () => {
    const css = buildHouseStylePrintCss();
    assert.ok(css.includes('color-scheme: only light'));
    assert.ok(css.includes('#FFFFFF'));
    assert.ok(css.includes('#1E3A8A'));
    assert.ok(css.includes('display: table-header-group'));
    assert.ok(css.includes('nth-child(even)'));
    assert.ok(css.includes('.hs-meta-strip'));
    assert.ok(css.includes('.hs-kpi-grid'));
    assert.ok(css.includes('.hs-callout-cobalt'));
    assert.ok(css.includes('.hs-sig-row'));
    assert.ok(css.includes('.hs-page-break'));
  });

  it('Pillar 4: shouldForceWhitePdfExport returns true strictly for Samsung Internet and false for Chrome, Safari, Edge, Firefox', () => {
    assert.equal(
      shouldForceWhitePdfExport(
        'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'
      ),
      true
    );
    assert.equal(
      shouldForceWhitePdfExport(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      ),
      false
    );
    assert.equal(
      shouldForceWhitePdfExport(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15'
      ),
      false
    );
    assert.equal(
      shouldForceWhitePdfExport(
        'Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0'
      ),
      false
    );
    assert.equal(
      shouldForceWhitePdfExport(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'
      ),
      false
    );
  });

  it('Pillar 4: buildHouseStyleCertificateHtml embeds hs-doc-header & hs-doc-footer inside print-certificate-page with zero duplication', () => {
    const certHtml = buildHouseStyleCertificateHtml({
      recipientName: 'Layla Al-Mansoor',
      className: '4B',
      yearGroup: 'Year 4',
      categoryLabel: 'Certificate of Achievement',
      awardTitle: 'Computing Star of the Week',
      citation: 'Outstanding debugging and teamwork in Scratch programming.',
      dateLabel: '27 December 2026',
      signedBy: 'Mr. Mohammed Omar',
    });
    assert.match(certHtml, /class="[^"]*print-certificate-page[^"]*hs-doc-header[^"]*"/);
    assert.match(certHtml, /class="[^"]*print-certificate-page[^"]*hs-doc-footer[^"]*"/);

    const standalone = buildStandaloneHtml({
      title: 'Certificate Test',
      bodyContent: certHtml,
      includeAppStyles: false,
      landscape: true,
    });
    const headerCount = (standalone.match(/hs-doc-header/g) ?? []).length;
    const footerCount = (standalone.match(/hs-doc-footer/g) ?? []).length;
    assert.equal(headerCount, 1);
    assert.equal(footerCount, 1);
  });

  it('Pillar 5 & Phase 1: Native dark mode, single consolidated reduced-motion & print blocks, dark SEND overlays, and zero deprecated --year-* tokens', () => {
    const html = readText('index.html');
    assert.ok(html.includes('<meta name="color-scheme" content="light dark"'));
    assert.ok(html.includes('Cormorant+Garamond'));
    assert.ok(html.includes('data-color-mode'));
    assert.ok(html.includes('bg-canvas'));
    assert.ok(html.includes('text-ink-primary'));

    const css = readText('src/index.css');
    const reducedMotionMatches = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)/g) ?? [];
    const printMatches = css.match(/@media\s+print\s*\{/g) ?? [];

    assert.equal(reducedMotionMatches.length, 1);
    assert.equal(printMatches.length, 1);

    assert.ok(!css.includes('--year-btn-min-h'));
    assert.ok(!css.includes('--year-accent'));
    assert.ok(!css.includes('--year-accent-soft'));

    assert.match(css, /--font-editorial:\s*['"]Cormorant Garamond['"]/);
    assert.ok(css.includes('.arcade-fibre-flow'));
    assert.ok(css.includes('.arcade-hover-bob'));
    assert.ok(css.includes('.arcade-slow-spin'));

    assert.ok(css.includes("[data-color-mode='dark'] [data-reading-overlay='cream']"));
    assert.ok(css.includes("[data-color-mode='dark'] [data-reading-overlay='soft-blue']"));
    assert.ok(css.includes("[data-color-mode='dark'] [data-reading-overlay='soft-mint']"));
    assert.ok(css.includes('.aaa-bevel-btn:focus-visible'));
    assert.ok(css.includes('.studio-input:disabled'));
    assert.ok(css.includes('.studio-btn-ghost:focus-visible'));
  });

  it('Phase 2: Zero unmigrated brand hex Tailwind utilities, zero unapproved sub-12px typography classes, and zero duplicate text-xs chains', () => {
    const hexRe =
      /(?<![A-Za-z0-9_-])(?:[a-z0-9-]+:)*(?:bg|text|border|ring|from|via|to|fill|stroke|accent|decoration|divide|outline|shadow)-\[#(?:F7F6F2|111827|475467|B8893A|2554D4|1A3DA0|EEF3FF|E04E32|B2361F|FFF1EE|0F8B6D|0B6650|ECFBF6|D98A16|9A5D0A|FFF8EB)\]/gi;
    const files = [...listTsxFiles(path.join(ROOT, 'src/components')), path.join(ROOT, 'index.html')];
    const hexOffenders: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const hits = content.match(hexRe);
      if (hits && hits.length > 0) {
        hexOffenders.push(`${path.relative(ROOT, file)}: ${hits.slice(0, 3).join(', ')}`);
      }
    }
    assert.deepEqual(hexOffenders, []);

    const sub12Re = /(?<![A-Za-z0-9_-])(?:[a-z0-9-]+:)*text-\[(?:8\.5|9\.5|10\.5|11|11\.5)px\]/g;
    const dupRe = /\btext-xs\s+(?:sm|md|lg|xl):text-xs\b/g;
    const tsxFiles = listTsxFiles(path.join(ROOT, 'src/components'));
    const sub12Offenders: string[] = [];
    const dupOffenders: string[] = [];

    for (const file of tsxFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const subHits = content.match(sub12Re);
      if (subHits && subHits.length > 0) {
        sub12Offenders.push(`${path.relative(ROOT, file)}: ${subHits.join(', ')}`);
      }
      const dupHits = content.match(dupRe);
      if (dupHits && dupHits.length > 0) {
        dupOffenders.push(`${path.relative(ROOT, file)}: ${dupHits.join(', ')}`);
      }
    }

    assert.deepEqual(sub12Offenders, []);
    assert.deepEqual(dupOffenders, []);

    const certSrc = readText('src/components/shared/PrintableCertificateCard.tsx');
    assert.ok(!certSrc.includes('text-[7px]'));
    assert.ok(certSrc.includes('text-[9px]'));
  });
});
