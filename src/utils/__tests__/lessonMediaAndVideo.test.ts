import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { getLocalUnitBlueprintSvg } from '../../data/houseStyleAssets';
import {
  resolveLessonMediaBundle,
  UNIT_VISUAL_MANIFEST,
} from '../../data/lessonMediaCatalog';
import { createSeedDatabase } from '../../data/seedData';
import { isSafeImageUrl, parseSafeVideoSource } from '../videoEmbedHelper';

describe('Lesson Multimedia Visuals, Blueprints & Safe Video Infrastructure', () => {
  it('maps all 24 KS2 units (y3-u1..y6-u6) to existing non-empty unit illustrations and SVG blueprints', () => {
    const expectedKeys: string[] = [];
    for (const yr of [3, 4, 5, 6]) {
      for (const u of [1, 2, 3, 4, 5, 6]) {
        expectedKeys.push(`y${yr}-u${u}`);
      }
    }

    assert.equal(Object.keys(UNIT_VISUAL_MANIFEST).length, 24);
    for (const key of expectedKeys) {
      const meta = UNIT_VISUAL_MANIFEST[key];
      assert.ok(meta, `Missing UNIT_VISUAL_MANIFEST entry for ${key}`);
      assert.equal(meta.heroImage, `/assets/unit-visuals/${key}.jpg`);
      assert.ok(meta.alt.trim().length > 20, `Short alt text for ${key}`);
      assert.ok(meta.captionEn.trim().length > 15, `Missing captionEn for ${key}`);
      assert.ok(meta.captionAr.trim().length > 10, `Missing captionAr for ${key}`);

      const diskPath = resolve(process.cwd(), 'public', meta.heroImage.replace(/^\//, ''));
      assert.ok(existsSync(diskPath), `Missing image asset on disk: ${diskPath}`);
      assert.ok(statSync(diskPath).size > 20_000, `Image asset unexpectedly small: ${diskPath}`);
    }

    const db = createSeedDatabase();
    assert.equal(db.units.length, 24);
    for (const unit of db.units) {
      const bp = getLocalUnitBlueprintSvg(unit);
      assert.ok(bp, `Missing blueprint SVG mapping for unit ${unit.id}`);
      const bpDiskPath = resolve(process.cwd(), 'public', bp.replace(/^\//, ''));
      assert.ok(existsSync(bpDiskPath), `Missing blueprint SVG on disk: ${bpDiskPath}`);
    }
  });

  it('resolves complete 5-chapter (75s) explainer bundles and >= 2 pictures for all 144 lessons', () => {
    const db = createSeedDatabase();
    assert.equal(db.lessons.length, 144);
    const unitById = new Map(db.units.map((u) => [u.id, u]));

    for (const lesson of db.lessons) {
      const unit = unitById.get(lesson.unitId);
      assert.ok(unit, `Missing unit ${lesson.unitId} for lesson ${lesson.id}`);
      const bundle = resolveLessonMediaBundle(unit, lesson);
      assert.ok(bundle.heroAlt.trim().length > 15, `Missing heroAlt for ${lesson.id}`);
      assert.ok(bundle.captionEn.trim().length > 10, `Missing captionEn for ${lesson.id}`);
      assert.ok(bundle.captionAr.trim().length > 8, `Missing captionAr for ${lesson.id}`);
      assert.ok(
        bundle.pictures.length >= 2,
        `Expected >= 2 pictures for ${lesson.id}, got ${bundle.pictures.length}`
      );
      assert.equal(bundle.explainerChapters.length, 5, `Expected 5 chapters for ${lesson.id}`);
      assert.equal(bundle.totalExplainerSec, 75, `Expected 75s total explainer for ${lesson.id}`);
      for (const ch of bundle.explainerChapters) {
        assert.ok(ch.narrationText.trim().length > 10, `Empty narration in ${lesson.id}/${ch.id}`);
        assert.ok(ch.captionEn.trim().length > 5, `Empty captionEn in ${lesson.id}/${ch.id}`);
      }
    }
  });

  it('sanitises video URLs strictly to YouTube-NoCookie, Drive /preview, HTML5 video, and blocks unsafe schemes', () => {
    const ytWatch = parseSafeVideoSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(ytWatch?.kind, 'youtube');
    assert.equal(
      ytWatch?.embedUrl,
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1'
    );

    const ytShort = parseSafeVideoSource('https://youtu.be/abc123DEF45');
    assert.equal(ytShort?.kind, 'youtube');
    assert.equal(
      ytShort?.embedUrl,
      'https://www.youtube-nocookie.com/embed/abc123DEF45?rel=0&modestbranding=1'
    );

    const ytShorts = parseSafeVideoSource('https://www.youtube.com/shorts/xyz987UVW12');
    assert.equal(ytShorts?.kind, 'youtube');
    assert.equal(
      ytShorts?.embedUrl,
      'https://www.youtube-nocookie.com/embed/xyz987UVW12?rel=0&modestbranding=1'
    );

    const drive = parseSafeVideoSource('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing');
    assert.equal(drive?.kind, 'drive');
    assert.equal(drive?.embedUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview');

    const mp4 = parseSafeVideoSource('https://school.example.org/videos/loops-demo.mp4');
    assert.equal(mp4?.kind, 'html5-video');
    assert.equal(mp4?.src, 'https://school.example.org/videos/loops-demo.mp4');

    const apiVideo = parseSafeVideoSource('/api/resources/clip-123');
    assert.equal(apiVideo?.kind, 'html5-video');
    assert.equal(apiVideo?.src, '/api/resources/clip-123');

    const external = parseSafeVideoSource('https://www.bbc.co.uk/bitesize/topics/zs7s4wx');
    assert.equal(external?.kind, 'external');
    assert.equal(external?.embedUrl, null);

    // Unsafe schemes blocked
    assert.equal(parseSafeVideoSource('javascript:alert(1)'), null);
    assert.equal(parseSafeVideoSource('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(parseSafeVideoSource('vbscript:msgbox(1)'), null);
    assert.equal(parseSafeVideoSource(''), null);

    // Image URL safety
    assert.equal(isSafeImageUrl('/assets/unit-visuals/y3-u1.jpg'), true);
    assert.equal(isSafeImageUrl('https://school.example.org/diagram.png'), true);
    assert.equal(isSafeImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
    assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
    assert.equal(isSafeImageUrl('//evil.example.org/x.png'), false);
  });

  it('wires visual illustrations, Scratch screenshots, and inline video players across presentations, pupil, and teacher views', () => {
    const deckSrc = readFileSync(
      resolve(process.cwd(), 'src/components/shared/LessonPresentationDeck.tsx'),
      'utf8'
    );
    const journeySrc = readFileSync(
      resolve(process.cwd(), 'src/components/pupil/SequencedLessonJourney.tsx'),
      'utf8'
    );
    const packSrc = readFileSync(
      resolve(process.cwd(), 'src/components/pupil/HomeLearningPackView.tsx'),
      'utf8'
    );
    const projSrc = readFileSync(
      resolve(process.cwd(), 'src/components/teacher/ProjectorLessonResourcesPanel.tsx'),
      'utf8'
    );
    const stpSrc = readFileSync(
      resolve(process.cwd(), 'src/components/teacher/ShortTermPlanningSheet.tsx'),
      'utf8'
    );

    assert.ok(deckSrc.includes('mediaBundle.heroImage'));
    assert.ok(deckSrc.includes('Lesson Video'));
    assert.ok(deckSrc.includes('SafeLessonMediaStrip'));
    assert.ok(deckSrc.includes('LessonPictureLightbox'));

    assert.ok(journeySrc.includes('Watch 1-Min Lesson Video'));
    assert.ok(journeySrc.includes('LessonExplainerVideoPlayer'));
    assert.ok(journeySrc.includes('View Diagram'));

    assert.ok(packSrc.includes("sequencedMode === 'learn-steps'"));
    assert.ok(packSrc.includes('<SafeLessonMediaStrip'));
    assert.ok(packSrc.includes('useState(true)'));

    assert.ok(projSrc.includes('src={vis.imageUrl}'));
    assert.ok(projSrc.includes('Play 1-Min Starter Video'));
    assert.ok(projSrc.includes('Add Video / Picture'));

    assert.ok(stpSrc.includes('Visual Teaching Aids'));
    assert.ok(stpSrc.includes('Watch 1-Min Video'));
  });
});
