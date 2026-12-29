import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createSeedDatabase } from '../../data/seedData';
import type { AfLDatabase } from '../../types/afl';
import { computeKs2StrandMastery } from '../strandMasteryEngine';

const SEED_DB = createSeedDatabase();
const SEED_LESSONS = SEED_DB.lessons;
const SEED_UNITS = SEED_DB.units;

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

describe('Phase 2 Polish Wave — Bundle, Pedagogy, Tokens, A11y & SLT Radar Regression Guards', () => {
  it('1. vite.config.ts isolates vite/preload-helper into vendor-runtime and avoids forced charts/PDF buckets', () => {
    const viteCfg = readText('vite.config.ts');
    assert.ok(
      viteCfg.includes('vite/preload-helper') && viteCfg.includes("'vendor-runtime'"),
      'vite.config.ts must isolate vite/preload-helper into tiny vendor-runtime chunk'
    );
    assert.ok(
      viteCfg.includes("'vendor-react'"),
      'vite.config.ts must match React core into vendor-react'
    );
    assert.ok(
      !viteCfg.includes("'vendor-charts'") && !viteCfg.includes("'vendor-pdf'"),
      'vite.config.ts must let Rolldown naturally code-split lazy recharts/jspdf/html2canvas chunks'
    );
  });

  it('2. 100% of Upper KS2 (Year 5–6) lessons have Analyse/Debug/Evaluate cognitive depth in gameData check-in prompts', () => {
    const upperLessons = SEED_LESSONS.filter(
      (l) => l.unitId.startsWith('y5-') || l.unitId.startsWith('y6-')
    );
    assert.equal(upperLessons.length, 72);

    const higherOrderRe =
      /\b(analy[sz]e|debug|evaluat|critiqu|justif|compar|verif|diagnos|optimis|refin)\w*/i;
    const missing: string[] = [];

    for (const lesson of upperLessons) {
      const hasInGame = lesson.gameData.some((item) => {
        if ('prompt' in item && typeof item.prompt === 'string') {
          return higherOrderRe.test(item.prompt);
        }
        if ('right' in item && typeof item.right === 'string') {
          return higherOrderRe.test(item.left) || higherOrderRe.test(item.right);
        }
        return false;
      });
      if (!hasInGame) {
        missing.push(lesson.id);
      }
      assert.ok(
        higherOrderRe.test(lesson.exceedingChallenge.prompt),
        `${lesson.id} exceedingChallenge should include higher-order verb`
      );
    }

    assert.deepEqual(missing, []);
  });

  it('3. Raw 4-option correct answer slots across all lessons are evenly balanced (18%–32% per slot)', () => {
    const slotCounts = [0, 0, 0, 0];
    let total = 0;

    for (const lesson of SEED_LESSONS) {
      for (const item of lesson.gameData) {
        if ('options' in item && item.options.length === 4) {
          slotCounts[item.correctIndex] += 1;
          total += 1;
        }
        if ('reasonOptions' in item && item.reasonOptions.length === 4) {
          slotCounts[item.correctReasonIndex] += 1;
          total += 1;
        }
      }
      if (lesson.exceedingChallenge.options.length === 4) {
        slotCounts[lesson.exceedingChallenge.correctIndex] += 1;
        total += 1;
      }
    }

    assert.ok(total >= 350, `Expected >= 350 4-option items, got ${total}`);
    for (let slot = 0; slot < 4; slot += 1) {
      const pct = (slotCounts[slot] / total) * 100;
      assert.ok(
        pct >= 18 && pct <= 32,
        `Slot ${slot} raw share ${pct.toFixed(1)}% (${slotCounts[slot]}/${total}) must stay within 18%–32%`
      );
    }
  });

  it('4. MiniGameEngine feeds Match-Up and Sequence Builder misses into the Bug Journal alongside Quiz and Bug modes', () => {
    const src = readText('src/components/pupil/MiniGameEngine.tsx');
    assert.ok(src.includes('onPairMissed'));
    assert.ok(src.includes('onSequenceMissed'));
    const bugRecordCalls = (src.match(/dataService\.recordBugJournalEntry\(/g) ?? []).length;
    assert.ok(
      bugRecordCalls >= 4,
      `Expected >= 4 Bug Journal feed points (quiz, match, bug, sequence), found ${bugRecordCalls}`
    );
  });

  it('5. Legacy arbitrary brand/tint hex Tailwind utilities are migrated to semantic design tokens (< 160 remaining)', () => {
    const files = listTsxFiles(path.join(ROOT, 'src/components'));
    const hexUtilityRe =
      /(?:[a-z0-9-]+:)*(?:bg|text|border|ring|from|via|to|fill|stroke|accent|divide|outline|shadow)-\[#[0-9A-Fa-f]{3,8}(?:\/[0-9]+)?\]/g;
    let remaining = 0;
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(
        !content.includes('text-[#1E3A8A]'),
        `${path.relative(ROOT, file)} still contains legacy text-[#1E3A8A]`
      );
      assert.ok(
        !content.includes('bg-[#DCE6FF]'),
        `${path.relative(ROOT, file)} still contains legacy bg-[#DCE6FF]`
      );
      const hits = content.match(hexUtilityRe);
      if (hits) remaining += hits.length;
    }
    assert.ok(
      remaining < 160,
      `Expected < 160 arbitrary hex Tailwind utilities across src/components, got ${remaining}`
    );
  });

  it('6. WAI-ARIA tablist + arrow-key navigation wired on TeacherCommandCentre, PupilPortal, and PrismSegmentedTabs + 4-col mobile dock', () => {
    const teacherSrc = readText('src/components/teacher/TeacherCommandCentre.tsx');
    const pupilSrc = readText('src/components/pupil/PupilPortal.tsx');
    const segSrc = readText('src/components/shared/PrismSegmentedTabs.tsx');

    for (const [name, src] of [
      ['TeacherCommandCentre', teacherSrc],
      ['PupilPortal', pupilSrc],
      ['PrismSegmentedTabs', segSrc],
    ] as const) {
      assert.ok(src.includes('role="tablist"'), `${name} missing role="tablist"`);
      assert.ok(src.includes('role="tab"'), `${name} missing role="tab"`);
      assert.ok(src.includes('aria-selected='), `${name} missing aria-selected`);
      assert.ok(src.includes("e.key === 'ArrowRight'"), `${name} missing ArrowRight handler`);
      assert.ok(src.includes("e.key === 'ArrowLeft'"), `${name} missing ArrowLeft handler`);
    }

    assert.ok(
      pupilSrc.includes("primaryHubs.length === 4 ? 'grid-cols-4' : 'grid-cols-3'"),
      'PupilPortal mobile dock must adapt to 4 columns in Lower KS2 Focus Mode'
    );
  });

  it('7. TeacherTodayDashboard includes the dismissible 60-Second Quick-Guide card', () => {
    const src = readText('src/components/teacher/TeacherTodayDashboard.tsx');
    assert.ok(src.includes('Start Teaching in 60 Seconds'));
    assert.ok(src.includes('mycomputing_teacher_quickguide_v1_'));
    assert.ok(src.includes('Show 60-Second Quick Guide'));
  });

  it('8. SequencedLessonJourney includes Upper KS2 Worked-Example Fade and Step 3 Skill Pride reflection', () => {
    const src = readText('src/components/pupil/SequencedLessonJourney.tsx');
    assert.ok(src.includes('isUpperKs2FadeEligible'));
    assert.ok(src.includes('Challenge Mode: Try Without Worked Example First'));
    assert.ok(src.includes('Reveal Worked Example & Slides'));
    assert.ok(src.includes('Skill I’m proudest of today'));
  });

  it('9. computeKs2StrandMastery aggregates quiz & Green RAG rates across all 4 canonical strands and powers SltReportsTab Radar', () => {
    const y5Units = SEED_UNITS.filter((u) => u.yearGroup === 'Year 5');
    const y5Lessons = SEED_LESSONS.filter((l) => l.unitId.startsWith('y5-'));
    const sysUnit = y5Units.find((u) => (u.strand ?? '').toLowerCase().includes('system'))!;
    const progUnit = y5Units.find((u) => (u.strand ?? '').toLowerCase().includes('program'))!;
    const sysLesson = y5Lessons.find((l) => l.unitId === sysUnit.id)!;
    const progLesson = y5Lessons.find((l) => l.unitId === progUnit.id)!;

    const sampleDb = {
      students: [
        { code: 'Y5A01', displayName: 'Omar', className: '5A', yearGroup: 'Year 5', active: true },
        { code: 'Y5A02', displayName: 'Noor', className: '5A', yearGroup: 'Year 5', active: true },
      ],
      units: y5Units,
      lessons: y5Lessons,
      gameScores: [
        {
          id: 'gs-1',
          studentCode: 'Y5A01',
          unitId: sysUnit.id,
          lessonId: sysLesson.id,
          bestScorePct: 90,
          attempts: 1,
          exceedingComplete: true,
          updatedAt: '2026-10-01T08:00:00Z',
        },
        {
          id: 'gs-2',
          studentCode: 'Y5A02',
          unitId: progUnit.id,
          lessonId: progLesson.id,
          bestScorePct: 60,
          attempts: 2,
          exceedingComplete: false,
          updatedAt: '2026-10-01T08:00:00Z',
        },
      ],
      assessments: [
        {
          id: 'as-1',
          studentCode: 'Y5A01',
          className: '5A',
          unitId: sysUnit.id,
          lessonId: sysLesson.id,
          objectiveId: `${sysLesson.id}-o1`,
          initialRating: 'amber',
          currentRating: 'green',
          verifiedGreen: true,
          needsHelp: false,
          absent: false,
          reflection: '',
          updatedAt: '2026-10-01T08:00:00Z',
        },
        {
          id: 'as-2',
          studentCode: 'Y5A02',
          className: '5A',
          unitId: progUnit.id,
          lessonId: progLesson.id,
          objectiveId: `${progLesson.id}-o1`,
          initialRating: 'red',
          currentRating: 'amber',
          verifiedGreen: false,
          needsHelp: false,
          absent: false,
          reflection: '',
          updatedAt: '2026-10-01T08:00:00Z',
        },
      ],
    } as unknown as AfLDatabase;

    const report = computeKs2StrandMastery(sampleDb, { yearGroup: 'Year 5', term: 'All Terms' });
    assert.equal(report.strands.length, 4);
    assert.equal(report.hasEvidence, true);

    const systems = report.strands.find((s) => s.strand === 'Computing Systems & Networks');
    const prog = report.strands.find((s) => s.strand === 'Programming');
    assert.ok(systems && prog);
    assert.equal(systems.avgQuizPct, 90);
    assert.equal(systems.greenRatePct, 100);
    assert.equal(systems.masteryIndexPct, 95);
    assert.equal(prog.avgQuizPct, 60);
    assert.equal(prog.greenRatePct, 0);
    assert.equal(prog.masteryIndexPct, 30);
    assert.equal(report.strongestStrand?.strand, 'Computing Systems & Networks');
    assert.equal(report.focusStrand?.strand, 'Programming');

    const sltSrc = readText('src/components/teacher/SltReportsTab.tsx');
    assert.ok(sltSrc.includes('KS2 4-Strand Mastery Radar'));
    assert.ok(sltSrc.includes('computeKs2StrandMastery'));
  });
});
