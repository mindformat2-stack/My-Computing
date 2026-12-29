import type { AfLDatabase, YearGroup } from '../types/afl';
import { getVisibleSchoolStudents } from './aflHelpers';
import {
  normaliseCanonicalStrand,
  type CanonicalStrandKey,
} from './strandMasteryEngine';

export const SPIRAL_YEAR_GROUPS: readonly YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

const CANONICAL_KS2_STRANDS: readonly CanonicalStrandKey[] = [
  'Computing Systems & Networks',
  'Creating Media',
  'Data & Information',
  'Programming',
];

export interface SpiralProgressionCell {
  yearGroup: YearGroup;
  strand: CanonicalStrandKey;
  units: Array<{ id: string; title: string; term: string; topKeywords: string[] }>;
  avgQuizPct: number | null;
  assessedPupils: number;
}

export interface SpiralProgressionRow {
  strand: CanonicalStrandKey;
  shortLabel: string;
  spiralNarrative: string;
  cells: Record<YearGroup, SpiralProgressionCell>;
}

export interface ModerationBenchmark {
  strand: CanonicalStrandKey;
  workingTowards: string;
  expected: string;
  greaterDepth: string;
  evidenceExamples: string;
}

const STRAND_SPIRAL_NARRATIVE: Record<CanonicalStrandKey, { shortLabel: string; narrative: string }> = {
  'Computing Systems & Networks': {
    shortLabel: 'Systems & Networks',
    narrative: 'Input–Process–Output (Y3) → World Wide Web & Reliability (Y4) → Search Crawlers & Ranking (Y5) → IP Packets, DNS & Responsible Collaboration (Y6).',
  },
  'Creating Media': {
    shortLabel: 'Creating Media',
    narrative: 'Stop-Frame & DTP Layout (Y3) → Audio & Photo Editing (Y4) → Video & Vector Layers (Y5) → Responsive Web Design & 3D CAD Modelling (Y6).',
  },
  'Data & Information': {
    shortLabel: 'Data & Information',
    narrative: 'Branching Yes/No Trees (Y3) → Automated Data Logging Sensors (Y4) → Flat-File AND/OR Queries (Y5) → Dynamic Spreadsheet Formulas & Models (Y6).',
  },
  Programming: {
    shortLabel: 'Programming',
    narrative: 'Sequencing & Events (Y3) → Count-Controlled & Infinite Loops (Y4) → Selection (IF–THEN–ELSE) & Physical Control (Y5) → Variables & Accelerometer Sensing (Y6).',
  },
};

export const KS2_MODERATION_BENCHMARKS: readonly ModerationBenchmark[] = [
  {
    strand: 'Computing Systems & Networks',
    workingTowards:
      'Names everyday digital inputs/outputs and recalls basic online safety rules with adult prompts.',
    expected:
      'Explains how networks route packets/requests, evaluates website reliability using 2+ clues, and cites sources accurately.',
    greaterDepth:
      'Compares network protocols or search ranking models critically, diagnosing why misleading results appear and proposing concrete safeguards.',
    evidenceExamples:
      'Annotated network packet diagram, website reliability checklist, or recorded oral explanation of DNS/IP routing.',
  },
  {
    strand: 'Creating Media',
    workingTowards:
      'Combines text, shapes, or clips into a simple digital artefact using guided templates.',
    expected:
      'Plans for a named audience, edits layers/timing cleanly, and respects copyright/Creative Commons attribution independently.',
    greaterDepth:
      'Iteratively refines layout hierarchy, accessibility contrast, or 3D tolerances based on peer usability feedback and justifies design trade-offs.',
    evidenceExamples:
      'Layered vector badge, edited audio/video storyboard, responsive webpage layout, or millimetre-measured 3D CAD model.',
  },
  {
    strand: 'Data & Information',
    workingTowards:
      'Sorts a small dataset by one attribute and reads simple totals from a pre-built chart or table.',
    expected:
      'Constructs structured branching trees, sensor logs, AND/OR filters, or dynamic formulas (=SUM, =B2*C2) to answer enquiry questions.',
    greaterDepth:
      'Audits datasets for anomalies or formula errors, tests “what-if” models, and selects the most effective chart type to justify conclusions.',
    evidenceExamples:
      'Branching database export, sensor experiment graph, multi-field database query, or dynamically recalculating budget spreadsheet.',
  },
  {
    strand: 'Programming',
    workingTowards:
      'Assembles short sequential scripts and fixes obvious ordering mistakes when guided step-by-step.',
    expected:
      'Designs, writes, and debugs programs combining sequence, repetition, selection (IF–THEN–ELSE), and named variables cleanly.',
    greaterDepth:
      'Decomposes complex problems into modular procedures, removes redundant blocks through loops/thresholds, and verifies edge cases systematically.',
    evidenceExamples:
      'Commented Scratch/Logo/micro:bit script, Bug Journal fix log, or tested threshold pedometer simulation.',
  },
];

export function buildKs2SpiralProgressionMap(db: AfLDatabase): SpiralProgressionRow[] {
  const activeStudents = getVisibleSchoolStudents(db.students);
  const activeStudentSet = new Set(activeStudents.map((s) => s.code));
  const activeUnits = db.units.filter((u) => !u.isArchived);

  return CANONICAL_KS2_STRANDS.map((strand) => {
    const cells = {} as Record<YearGroup, SpiralProgressionCell>;

    for (const yearGroup of SPIRAL_YEAR_GROUPS) {
      const matchingUnits = activeUnits
        .filter(
          (u) => u.yearGroup === yearGroup && normaliseCanonicalStrand(u.strand) === strand
        )
        .sort((a, b) => a.term.localeCompare(b.term) || a.title.localeCompare(b.title));

      const unitIdSet = new Set(matchingUnits.map((u) => u.id));
      const scores = db.gameScores.filter(
        (g) => unitIdSet.has(g.unitId) && activeStudentSet.has(g.studentCode)
      );
      const assessedPupils = new Set(scores.map((s) => s.studentCode)).size;
      const avgQuizPct =
        scores.length > 0
          ? Math.round(scores.reduce((acc, s) => acc + s.bestScorePct, 0) / scores.length)
          : null;

      cells[yearGroup] = {
        yearGroup,
        strand,
        units: matchingUnits.map((u) => ({
          id: u.id,
          title: u.title,
          term: u.term,
          topKeywords: (u.wordWall ?? []).slice(0, 3).map((w) => w.term),
        })),
        avgQuizPct,
        assessedPupils,
      };
    }

    return {
      strand,
      shortLabel: STRAND_SPIRAL_NARRATIVE[strand].shortLabel,
      spiralNarrative: STRAND_SPIRAL_NARRATIVE[strand].narrative,
      cells,
    };
  });
}
