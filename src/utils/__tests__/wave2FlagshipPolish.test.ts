import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildStandaloneHtml,
  isolateLtrTokensInRtlHtml,
  wrapLtrBdi,
} from '../printHelper';
import {
  getAvailableQuickTools,
  TEACHER_QUICK_TOOL_MAP,
  togglePinnedQuickLink,
} from '../teacherQuickLinks';

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

describe('Wave 2 Polish: 48px Tactile Controls & Stage 2 Single-Viewport Craft', () => {
  it('upgrades all 39 simulator and concept walkthrough buttons to min-h-[48px] tactile controls', () => {
    const walkthroughSrc = readRepoFile('src/components/shared/AnimatedConceptWalkthrough.tsx');
    const simSrc = readRepoFile('src/components/shared/FlagshipRealWorldSimulations.tsx');

    assert.doesNotMatch(walkthroughSrc, /min-h-\[44px\]/);
    assert.doesNotMatch(simSrc, /min-h-\[44px\]/);
    assert.match(walkthroughSrc, /min-h-\[48px\]/);
    assert.match(walkthroughSrc, /active:translate-y-\[3px\]/);
    assert.match(simSrc, /min-h-\[48px\]/);
    assert.match(simSrc, /active:translate-y-\[3px\]/);
  });

  it('scrubs legacy Aviary user string and adds Stage 2 compact switch + harmonised 1-5 Stage Overview', () => {
    const dsSrc = readRepoFile('src/services/dataService.ts');
    const journeySrc = readRepoFile('src/components/pupil/SequencedLessonJourney.tsx');

    assert.doesNotMatch(dsSrc, /Please pick a bird from your Aviary first\./i);
    assert.match(dsSrc, /Please pick a companion reward from your collection first\./);
    assert.match(journeySrc, /const \[stage2MediaTab, setStage2MediaTab\] = useState<'film' \| 'slides'>\('film'\)/);
    assert.match(journeySrc, /16:9 Concept Film/);
    assert.match(journeySrc, /Lesson Slides &amp; Guide/);
    assert.match(journeySrc, /Stage \{st\.index\}\/5 · \{st\.title\}/);
  });
});

describe('Wave 2 Polish: Class Stretch (20s) Pinnable Teacher Quick Link', () => {
  it('registers Class Stretch (20s) under Teach Live for all teachers and supports pinning', () => {
    const def = TEACHER_QUICK_TOOL_MAP['class-stretch'];
    assert.ok(def, 'class-stretch tool must exist in TEACHER_QUICK_TOOL_MAP');
    assert.equal(def.hub, 'Teach Live');
    assert.equal(def.label, 'Class Stretch (20s)');

    const teacherTools = getAvailableQuickTools(false);
    assert.ok(teacherTools.some((t) => t.id === 'class-stretch'));

    const pinned = togglePinnedQuickLink(['spotlight-lock'], 'class-stretch', false);
    assert.equal(pinned.status, 'pinned');
    assert.ok(pinned.next.includes('class-stretch'));

    const cmdSrc = readRepoFile('src/components/teacher/TeacherCommandCentre.tsx');
    const barSrc = readRepoFile('src/components/teacher/TeacherQuickAccessBar.tsx');
    assert.match(cmdSrc, /case 'class-stretch':/);
    assert.match(cmdSrc, /mode: 'stretch-break'/);
    assert.match(barSrc, /case 'sparkles':/);
  });
});

describe('Wave 2 Polish: RTL Arabic A4 Printout <bdi dir="ltr"> Isolation', () => {
  it('escapes HTML safely in wrapLtrBdi and isolates bare LTR tokens in RTL HTML without double-wrapping', () => {
    assert.equal(wrapLtrBdi('FAM-S401 <ok>'), '<bdi dir="ltr">FAM-S401 &lt;ok&gt;</bdi>');

    const sample =
      '<p>رمز العائلة FAM-S401 · النتيجة 92% · 23/25 · التقدير M/WD/P/C/D · التاريخ 2026-09-14 · <bdi dir="ltr">S401</bdi></p><style>.a{width:100%}</style>';
    const isolated = isolateLtrTokensInRtlHtml(sample);

    assert.match(isolated, /<bdi dir="ltr">FAM-S401<\/bdi>/);
    assert.match(isolated, /<bdi dir="ltr">92%<\/bdi>/);
    assert.match(isolated, /<bdi dir="ltr">23\/25<\/bdi>/);
    assert.match(isolated, /<bdi dir="ltr">2026-09-14<\/bdi>/);
    // Existing <bdi> must NOT be double-wrapped
    assert.doesNotMatch(isolated, /<bdi dir="ltr"><bdi dir="ltr">/);
    // CSS inside <style> must remain untouched
    assert.match(isolated, /<style>\.a\{width:100%\}<\/style>/);
  });

  it('builds RTL Arabic standalone print documents with Noto Sans Arabic, bdi CSS, and automatic LTR token isolation', () => {
    const html = buildStandaloneHtml({
      title: 'تقرير التقدم',
      bodyContent: '<p>الطالب S502 حقق 88% بتاريخ 2026-09-15</p>',
      includeAppStyles: false,
      lang: 'ar',
    });

    assert.match(html, /<html lang="ar" dir="rtl"/);
    assert.match(html, /Noto Sans Arabic/);
    assert.match(html, /bdi\[dir="ltr"\]/);
    assert.match(html, /<bdi dir="ltr">S502<\/bdi>/);
    assert.match(html, /<bdi dir="ltr">88%<\/bdi>/);
    assert.match(html, /<bdi dir="ltr">2026-09-15<\/bdi>/);
  });
});
