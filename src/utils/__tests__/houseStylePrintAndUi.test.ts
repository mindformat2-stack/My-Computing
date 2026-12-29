import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  buildHouseStyleCertificateHtml,
  buildHouseStylePrintCss,
  IP_COPYRIGHT,
} from '../ipProtection';
import { buildStandaloneHtml, shouldForceWhitePdfExport } from '../printHelper';

test('buildHouseStylePrintCss includes NIS West Bay tokens, Royal Navy thead, zebra rows, and light-only paper rules', () => {
  const portraitCss = buildHouseStylePrintCss();
  assert.ok(portraitCss.includes('size: A4 portrait;'));
  assert.ok(portraitCss.includes('color-scheme: only light !important;'));
  assert.ok(portraitCss.includes('#1E3A8A'));
  assert.ok(portraitCss.includes('display: table-header-group;'));
  assert.ok(portraitCss.includes('tbody tr:nth-child(even) td'));
  assert.ok(portraitCss.includes('.hs-meta-strip'));
  assert.ok(portraitCss.includes('.hs-kpi-grid'));
  // Must NOT aggressively wipe backgrounds on all article/section elements
  assert.ok(!/article,\s*section,\s*main,\s*aside\s*\{[^}]*background-color:\s*#ffffff\s*!important/i.test(portraitCss));

  const landscapeCss = buildHouseStylePrintCss({ landscape: true });
  assert.ok(landscapeCss.includes('size: A4 landscape;'));
});

test('shouldForceWhitePdfExport only triggers on Samsung Internet Force Dark UA', () => {
  assert.equal(
    shouldForceWhitePdfExport(
      'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'
    ),
    true
  );
  assert.equal(
    shouldForceWhitePdfExport(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
    ),
    false
  );
  assert.equal(
    shouldForceWhitePdfExport(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0'
    ),
    false
  );
  assert.equal(
    shouldForceWhitePdfExport(
      'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
    ),
    false
  );
});

test('buildStandaloneHtml injects exactly one House-Style header & footer with Mohammed Omar IP', () => {
  const genericDoc = buildStandaloneHtml({
    title: 'Sample KS2 Sheet',
    subtitle: 'Year 4 · Computing',
    documentType: 'Computing Resource',
    bodyContent: '<div class="hs-meta-strip">Test</div><table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>',
    includeAppStyles: false,
    landscape: true,
    showWatermark: true,
  });

  const headerCount = (genericDoc.match(/class="hs-doc-header"/g) ?? []).length;
  const footerCount = (genericDoc.match(/class="hs-doc-footer"/g) ?? []).length;
  assert.equal(headerCount, 1, 'Expected exactly 1 hs-doc-header');
  assert.equal(footerCount, 1, 'Expected exactly 1 hs-doc-footer');
  assert.ok(genericDoc.includes(IP_COPYRIGHT.ownerName));
  assert.ok(genericDoc.includes('color-scheme: only light'));
  assert.ok(genericDoc.includes('size: A4 landscape;'));

  const certHtml = buildHouseStyleCertificateHtml({
    recipientName: 'Example Learner',
    className: '4B',
    yearGroup: 'Year 4',
    categoryLabel: 'Certificate of Achievement',
    awardTitle: 'Logic Prism Award',
    citation: 'Completed all tasks with excellence.',
    dateLabel: '27 December 2026',
    signedBy: 'Mohammed Omar',
  });
  const wrappedCert = buildStandaloneHtml({
    title: 'Certificate',
    bodyContent: certHtml,
    includeAppStyles: false,
    landscape: true,
  });
  assert.equal((wrappedCert.match(/hs-doc-header/g) ?? []).length, 1);
  assert.equal((wrappedCert.match(/hs-doc-footer/g) ?? []).length, 1);

  // omitDefaultHeader skips automatic outer header for multi-page passport sheets
  const multiPassport = buildStandaloneHtml({
    title: 'Passports',
    bodyContent: '<section><div class="passport-header hs-doc-header">P1</div></section>',
    includeAppStyles: false,
    omitDefaultHeader: true,
  });
  assert.equal((multiPassport.match(/hs-doc-header/g) ?? []).length, 1);
});

test('src/index.css defines 3-tier uniform button height tokens, native dark mode, and print override', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(css.includes('--studio-btn-h-sm: 36px;'));
  assert.ok(css.includes('--studio-btn-h-md: 40px;'));
  assert.ok(css.includes('--studio-btn-h-lg: 44px;'));
  assert.ok(css.includes("[data-color-mode='dark']"));
  assert.ok(css.includes('color-scheme: light dark;'));
  assert.ok(css.includes('.arcade-fibre-flow'));
  assert.ok(css.includes('.arcade-hover-bob'));
  assert.ok(css.includes('.arcade-slow-spin'));
});

test('GameTelemetryBar is strictly non-interactive with zero <button> elements', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/pupil/games/GameTelemetryBar.tsx'),
    'utf8'
  );
  assert.ok(src.includes('pointer-events-none'));
  assert.ok(src.includes('select-none'));
  assert.ok(src.includes('<dl'));
  // Ensure GameTelemetryBar component itself does not render buttons inside <dl>
  const telemetryBlock = src.slice(0, src.indexOf('export interface FloatingScorePopupItem'));
  assert.ok(!telemetryBlock.includes('<button'), 'GameTelemetryBar must not render <button> elements');
});

test('index.html allows native light dark color schemes and dark boot splash', () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(html.includes('<meta name="color-scheme" content="light dark" />'));
  assert.ok(html.includes('prefers-color-scheme: dark'));
});

test('build-application structural hygiene: .gcloudignore, blueprint sync, UI copy, and server port/host', () => {
  const gcloudignore = fs.readFileSync(path.resolve(process.cwd(), '.gcloudignore'), 'utf8');
  for (const required of [
    'roster.private.json',
    '.git/',
    '.env*',
    'coverage/',
    '*.map',
    '*.d.ts',
    '*.tsbuildinfo',
  ]) {
    assert.ok(gcloudignore.includes(required), `.gcloudignore must exclude ${required}`);
  }
  assert.ok(!/^node_modules\/?$/m.test(gcloudignore), '.gcloudignore must not ignore node_modules/');
  assert.ok(!/^dist\/?$/m.test(gcloudignore), '.gcloudignore must not ignore dist/');

  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const schoolsStart = rules.indexOf('match /schools/{schoolId}');
  assert.ok(schoolsStart !== -1, 'firestore.rules must declare match /schools/{schoolId}');
  const schoolsBlock = rules.slice(schoolsStart);
  const blueprint = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
  ) as { firestore: Record<string, unknown> };
  const blueprintKeys = Object.keys(blueprint.firestore);

  const subcollectionMatches = Array.from(
    schoolsBlock.matchAll(/^\s{6}match \/([a-zA-Z0-9]+)\/\{[^}]+\}/gm)
  ).map((m) => m[1]);
  assert.ok(subcollectionMatches.length >= 20, 'Expected at least 20 school subcollections in rules');
  for (const sub of subcollectionMatches) {
    const prefix = `/schools/{schoolId}/${sub}/`;
    assert.ok(
      blueprintKeys.some((k) => k.startsWith(prefix)),
      `firebase-blueprint.json is missing collection path starting with ${prefix}`
    );
  }

  const loginSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/auth/LoginScreen.tsx'),
    'utf8'
  );
  const staffSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/teacher/StaffAndGovernancePanel.tsx'),
    'utf8'
  );
  for (const [label, src] of [
    ['LoginScreen.tsx', loginSrc],
    ['StaffAndGovernancePanel.tsx', staffSrc],
  ] as const) {
    assert.ok(!src.includes('Firebase Console'), `${label} must not mention Firebase Console in UI`);
    assert.ok(
      !src.includes('Initial Firebase password'),
      `${label} must not mention Initial Firebase password in UI`
    );
  }

  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes('process.env.K_SERVICE'), 'server.ts must branch listen host on K_SERVICE');
  assert.ok(
    /function resolvePort[\s\S]{0,600}const envPort = Number\(process\.env\.PORT\);/.test(serverSrc) &&
      !/if \(IS_PROD\) \{\s*const envPort = Number\(process\.env\.PORT\);/.test(serverSrc),
    'server.ts must read process.env.PORT unconditionally'
  );
});

test('theme remediation: single reduced-motion & print blocks, dark SEND overlays, component states, and editorial font', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

  const reducedMotionMatches = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)/g) ?? [];
  assert.equal(reducedMotionMatches.length, 1, 'Expected exactly 1 consolidated prefers-reduced-motion block');

  const printMatches = css.match(/@media\s+print\s*\{/g) ?? [];
  assert.equal(printMatches.length, 1, 'Expected exactly 1 consolidated @media print block');

  const rmStart = css.indexOf('@media (prefers-reduced-motion: reduce)');
  const rmSlice = css.slice(rmStart, rmStart + 2500);
  for (const cls of ['.arcade-fibre-flow', '.arcade-hover-bob', '.arcade-slow-spin']) {
    assert.ok(rmSlice.includes(cls), `prefers-reduced-motion block must stop ${cls}`);
  }

  for (const overlay of ['cream', 'soft-blue', 'soft-mint']) {
    assert.ok(
      css.includes(`[data-color-mode='dark'] [data-reading-overlay='${overlay}']`),
      `Dark mode must define calibrated ${overlay} SEND reading overlay`
    );
  }

  for (const token of [
    '.studio-btn-ghost:focus-visible',
    '.studio-btn-ghost:disabled',
    '.aaa-bevel-btn:focus-visible',
    ".studio-input[aria-invalid='true']",
    '--tw-ring-offset-color: #090f1e',
  ]) {
    assert.ok(css.includes(token), `src/index.css must include ${token}`);
  }

  for (const dead of ['--year-btn-min-h', '--year-accent', '--year-accent-soft']) {
    assert.ok(!css.includes(dead), `Dead token ${dead} should be removed from src/index.css`);
  }

  assert.ok(html.includes('Cormorant+Garamond'), 'index.html must load Cormorant Garamond');
  assert.ok(
    css.includes('--font-editorial: "Cormorant Garamond"'),
    'src/index.css --font-editorial must use Cormorant Garamond'
  );
});

test('phase 2 theme tokens: semantic @theme palette, dark-mode semantic parity, and >=12px UI typography floor', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  for (const token of [
    '--color-canvas:',
    '--color-surface:',
    '--color-ink-primary:',
    '--color-ink-secondary:',
    '--color-strand-systems:',
    '--color-strand-systems-deep:',
    '--color-strand-systems-tint:',
    '--color-strand-media:',
    '--color-strand-media-deep:',
    '--color-strand-media-tint:',
    '--color-strand-programming:',
    '--color-strand-programming-deep:',
    '--color-strand-programming-tint:',
    '--color-strand-data:',
    '--color-strand-data-deep:',
    '--color-strand-data-tint:',
    '--color-brass:',
  ]) {
    assert.ok(css.includes(token), `src/index.css @theme must declare ${token}`);
  }

  for (const darkSelector of [
    '.bg-canvas',
    '.text-ink-primary',
    '.text-ink-secondary',
    '.text-strand-systems',
    '.bg-strand-systems-tint',
    '.bg-strand-programming-tint',
    '.bg-strand-data-tint',
    '.bg-strand-media-tint',
  ]) {
    assert.ok(
      css.includes(`[data-color-mode='dark'] ${darkSelector}`),
      `Dark mode must map semantic utility ${darkSelector}`
    );
  }

  const walk = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (full.endsWith('.tsx')) out.push(full);
    }
    return out;
  };

  const componentFiles = walk(path.resolve(process.cwd(), 'src/components'));
  const bannedFontRe = /(?:^|[\s"'`:])text-\[(?:8\.5|9\.5|10|10\.5|11|11\.5)px\](?=[\s"'`}])/;
  const bannedHexUtilRe =
    /(?:^|[\s"'`:])(?:bg|text|border|ring)-\[#(?:f7f6f2|111827|475467|2554d4|1a3da0|eef3ff|e04e32|b2361f|fff1ee|0f8b6d|0b6650|ecfbf6|d98a16|9a5d0a|fff8eb|b8893a)\](?=\/[0-9]+|[\s"'`}])/i;

  const fontViolations: string[] = [];
  const hexViolations: string[] = [];
  for (const file of componentFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(process.cwd(), file);
    if (bannedFontRe.test(src)) fontViolations.push(rel);
    if (bannedHexUtilRe.test(src)) hexViolations.push(rel);
  }

  assert.deepEqual(fontViolations, [], `Sub-12px font classes remain in: ${fontViolations.join(', ')}`);
  assert.deepEqual(hexViolations, [], `Hardcoded brand hex utilities remain in: ${hexViolations.join(', ')}`);
});



