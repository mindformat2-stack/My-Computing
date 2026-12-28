import type { Ks2StrandMasteryReport } from './strandMasteryEngine';

export interface BsoExecutiveSummaryInput {
  schoolName: string;
  scopeLabel: string; // e.g. "All KS2 · All Terms"
  dateLabel: string;
  totalPupils: number;
  meanMark25: number | null;
  expectedPlusPct: number;
  greaterDepthPct: number;
  strandMastery: Ks2StrandMasteryReport;
  valueAddedAvgDeltaPct: number | null;
  valueAddedImprovedPct: number | null;
}

/**
 * Generates a concise, inspection-ready British-English BSO / Governor
 * Executive Summary paragraph grounded directly in live SLT attainment,
 * 4-strand curriculum mastery, and paired pre→post value-added progress.
 */
export function buildBsoGovernorExecutiveSummary(input: BsoExecutiveSummaryInput): string {
  const lines: string[] = [
    `${input.schoolName} — KS2 Computing Executive Summary (${input.scopeLabel}, ${input.dateLabel})`,
    '',
  ];

  const attainmentSentence =
    input.meanMark25 !== null
      ? `Across ${input.totalPupils} active KS2 pupils, continuous practical Computing attainment averages ${input.meanMark25.toFixed(1)}/25, with ${input.expectedPlusPct}% working at Expected Standard or above and ${input.greaterDepthPct}% achieving Greater Depth.`
      : `Across ${input.totalPupils} active KS2 pupils, baseline termly practical assessments are currently being collated across all four National Curriculum Computing strands.`;

  lines.push(attainmentSentence);

  if (input.strandMastery.hasEvidence) {
    const strongest = input.strandMastery.strongestStrand;
    const focus = input.strandMastery.focusStrand;
    const strandSentence =
      strongest && focus && strongest.strand !== focus.strand
        ? `Whole-school composite curriculum mastery stands at ${input.strandMastery.overallMasteryPct}%, led by ${strongest.strand} (${strongest.masteryIndexPct}%), with targeted half-termly reinforcement prioritised for ${focus.strand} (${focus.masteryIndexPct}%).`
        : `Whole-school composite curriculum mastery currently stands at ${input.strandMastery.overallMasteryPct}% across assessed Computing strands.`;
    lines.push(strandSentence);
  }

  if (input.valueAddedAvgDeltaPct !== null) {
    const sign = input.valueAddedAvgDeltaPct > 0 ? '+' : '';
    const improvedText =
      input.valueAddedImprovedPct !== null
        ? ` (${input.valueAddedImprovedPct}% of paired pupils improved)`
        : '';
    lines.push(
      `Paired Lesson 1 Baseline → End-of-Unit Mastery tracking evidences an average net progress gain of ${sign}${input.valueAddedAvgDeltaPct}%${improvedText}.`
    );
  }

  lines.push(
    'Curriculum delivery maintains full coverage of the 24-unit DfE/NCCE spiral framework (Years 3–6), supported by bilingual EAL scaffolding, SEND accessibility profiles, and weekly spaced-retrieval checks.'
  );

  return lines.join('\n');
}
