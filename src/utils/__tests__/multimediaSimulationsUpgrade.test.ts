import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveFlagshipSimulationForLesson } from '../../components/shared/FlagshipRealWorldSimulations';
import {
  normaliseBritishComputingSpeech,
  splitIntoSpeechSentences,
} from '../britishSpeechNarration';
import {
  CONCEPT_WALKTHROUGH_CATALOG,
  CONCEPT_WALKTHROUGH_IDS,
  resolveConceptWalkthroughForLesson,
} from '../conceptWalkthroughCatalog';
import { magicSoundFx } from '../magicSoundFx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, '../../..');

describe('4-Squad Multimedia, Real-World Simulation & Content Revision Suite', () => {
  describe('Squad 1: British English Speech Normalisation & Safe Web Audio', () => {
    it('normalises computing notation and US spellings into natural British English', () => {
      const spoken = normaliseBritishComputingSpeech(
        'In KS2 Wi-Fi, send packet 1/3 at 50 Mbps. Use REPEAT 4× with if/else, turn 90°, mix RGB color at 22°C in your program!'
      );
      assert.match(spoken, /Key Stage 2/);
      assert.match(spoken, /Wi Fi/);
      assert.match(spoken, /1 of 3/);
      assert.match(spoken, /50 megabits per second/);
      assert.match(spoken, /repeat 4 times/);
      assert.match(spoken, /if or else/);
      assert.match(spoken, /90 degrees/);
      assert.match(spoken, /R G B/);
      assert.match(spoken, /colour/);
      assert.match(spoken, /22 degrees Celsius/);
      assert.match(spoken, /programme/);
    });

    it('splits narration prose cleanly into highlightable sentences', () => {
      const sentences = splitIntoSpeechSentences(
        'BitBot splits the file. Each packet routes safely! Does it reassemble?'
      );
      assert.equal(sentences.length, 3);
      assert.equal(sentences[0], 'BitBot splits the file.');
      assert.equal(sentences[2], 'Does it reassemble?');
    });

    it('executes all 5 new tactile simulation sound cues safely without AudioContext', () => {
      assert.doesNotThrow(() => magicSoundFx.playPacketPulse());
      assert.doesNotThrow(() => magicSoundFx.playLoopTick());
      assert.doesNotThrow(() => magicSoundFx.playShieldDeflect());
      assert.doesNotThrow(() => magicSoundFx.playPixelSnap());
      assert.doesNotThrow(() => magicSoundFx.playSensorChime());
    });
  });

  describe('Squad 2: 5-Domain 16:9 Animated Concept Walkthrough Catalog', () => {
    it('defines all 5 domains with 4 chapters, Arabic key terms, 3 progressive hints, and bird-free Google Flow prompts', () => {
      assert.equal(CONCEPT_WALKTHROUGH_IDS.length, 5);

      for (const id of CONCEPT_WALKTHROUGH_IDS) {
        const spec = CONCEPT_WALKTHROUGH_CATALOG[id];
        assert.ok(spec.chapters.length >= 4, `${id} should have >= 4 chapters`);
        assert.ok(spec.arabicKeyTerms.length >= 3, `${id} should have >= 3 Arabic key terms`);
        assert.equal(spec.progressiveHints.length, 3, `${id} should have 3 progressive hints`);
        assert.match(spec.googleFlowPrompt, /16:9/);
        assert.match(spec.googleFlowPrompt, /#1E3A8A/);
        assert.match(spec.googleFlowPrompt, /#F59E0B/);
        const combined = `${spec.title} ${spec.mascotName} ${spec.coMascotName} ${spec.googleFlowPrompt}`;
        assert.doesNotMatch(combined, /\b(owlbert|astrohawk|owl|hawk|bird|egg)\b/i);
      }
    });

    it('resolves the matching walkthrough across all 4 KS2 strands plus Online Safety', () => {
      assert.equal(
        resolveConceptWalkthroughForLesson({
          id: 'u1',
          title: 'Connecting Computers & Networks',
          strand: 'Computing Systems & Networks',
          yearGroup: 'Year 3',
        }).id,
        'networks-packets'
      );

      assert.equal(
        resolveConceptWalkthroughForLesson({
          id: 'u2',
          title: 'Repetition in Shapes',
          strand: 'Programming',
          yearGroup: 'Year 4',
        }).id,
        'coding-loops'
      );

      assert.equal(
        resolveConceptWalkthroughForLesson({
          id: 'u3',
          title: 'Data Logging & Classroom Sensors',
          strand: 'Data & Information',
          yearGroup: 'Year 4',
        }).id,
        'data-sensors'
      );

      assert.equal(
        resolveConceptWalkthroughForLesson({
          id: 'u4',
          title: 'Photo Editing & Digital Images',
          strand: 'Creating Media',
          yearGroup: 'Year 4',
        }).id,
        'media-pixels'
      );

      assert.equal(
        resolveConceptWalkthroughForLesson(
          {
            id: 'u5',
            title: 'The Internet',
            strand: 'Computing Systems & Networks',
            yearGroup: 'Year 4',
          },
          {
            title: 'Spotting Phishing & Staying Safe Online',
            lessonNumber: 5,
            objectives: [],
          }
        ).id,
        'safety-shield'
      );
    });
  });

  describe('Squad 3: Flagship Real-World Simulation Lab Resolver', () => {
    it('routes each KS2 strand and E-Safety topic to its matching flagship lab', () => {
      assert.equal(
        resolveFlagshipSimulationForLesson({
          id: 's1',
          title: 'Systems & Searching',
          strand: 'Computing Systems & Networks',
          yearGroup: 'Year 5',
        }),
        'packet-router'
      );

      assert.equal(
        resolveFlagshipSimulationForLesson({
          id: 's2',
          title: 'Variables in Games',
          strand: 'Programming',
          yearGroup: 'Year 6',
        }),
        'code-trace'
      );

      assert.equal(
        resolveFlagshipSimulationForLesson({
          id: 's3',
          title: 'Branching Databases',
          strand: 'Data & Information',
          yearGroup: 'Year 3',
        }),
        'sensor-branching'
      );

      assert.equal(
        resolveFlagshipSimulationForLesson({
          id: 's4',
          title: 'Vector & Bitmap Art',
          strand: 'Creating Media',
          yearGroup: 'Year 5',
        }),
        'pixel-phishing'
      );
    });
  });

  describe('Squad 4: House Style, Typography, Accessibility & Bird-Free Governance Gate', () => {
    const NEW_FILES = [
      'src/utils/britishSpeechNarration.ts',
      'src/utils/conceptWalkthroughCatalog.ts',
      'src/components/shared/AnimatedConceptWalkthrough.tsx',
      'src/components/shared/FlagshipRealWorldSimulations.tsx',
    ];

    it('contains zero sub-12px font classes, zero off-brand Tailwind hues, and zero bird references', () => {
      for (const relPath of NEW_FILES) {
        const src = readFileSync(resolve(REPO_ROOT, relPath), 'utf8');
        assert.doesNotMatch(
          src,
          /\btext-\[(?:9|10|11)px\]/,
          `${relPath} must not use sub-12px text classes`
        );
        assert.doesNotMatch(
          src,
          /\b(?:bg|text|border|from|via|to|ring|accent)-(?:indigo|sky|purple|violet|fuchsia|pink|cyan|teal|rose)-\d{2,3}\b/,
          `${relPath} must stay inside canonical House Style palette`
        );
        assert.doesNotMatch(
          src,
          /\b(owlbert|astrohawk|owl|hawk|bird|egg)\b/i,
          `${relPath} must be 100% bird-free`
        );
      }
    });

    it('implements prefers-reduced-motion, bilingual <bdi dir="ltr">, and instant Saved auto-save feedback', () => {
      const walkthroughSrc = readFileSync(
        resolve(REPO_ROOT, 'src/components/shared/AnimatedConceptWalkthrough.tsx'),
        'utf8'
      );
      const simSrc = readFileSync(
        resolve(REPO_ROOT, 'src/components/shared/FlagshipRealWorldSimulations.tsx'),
        'utf8'
      );
      assert.ok(walkthroughSrc.includes('prefers-reduced-motion: reduce'));
      assert.ok(walkthroughSrc.includes('<bdi dir="ltr"'));
      assert.ok(walkthroughSrc.includes('font-arabic'));
      assert.ok(simSrc.includes('Saved ✓'));
      assert.ok(simSrc.includes('min-h-[48px]'));
    });
  });
});
