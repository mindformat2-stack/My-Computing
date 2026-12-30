import type { Lesson, QuizQuestion, Unit } from '../types/afl';
import { shuffleQuestionOptionsDeterministic } from './answerShuffle';

export interface PreBaselineQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  lessonTitle: string;
}

export interface LearningGainResult {
  prePct: number;
  postPct: number;
  deltaPct: number;
  band: 'strong-gain' | 'steady-gain' | 'maintained' | 'needs-review';
  label: string;
}

export interface SinglePointRubricCriterion {
  key: 'logic' | 'debugging' | 'craft';
  shortLabel: string;
  pupilPrompt: string;
  teacherDescriptor: string;
}

export interface TwoMinuteTeacherBrief {
  misconception: string;
  quickFix: string;
  exemplarGoodLooksLike: string;
  keyVocab: Array<{ term: string; meaning: string }>;
  unpluggedFallback: string;
}

export interface PrimmPredictPrompt {
  prompt: string;
  options: string[];
  correctIndex: number;
  helperHint: string;
}

/**
 * Deterministically picks up to 4 concept MCQs across a unit's lessons
 * for a calm 3-minute Pre-Unit Baseline diagnostic (before Lesson 1).
 */
export function buildUnitPreBaselineQuestions(
  unit: Unit,
  unitLessons: Lesson[]
): PreBaselineQuestion[] {
  const ordered = [...unitLessons].sort((a, b) => a.lessonNumber - b.lessonNumber);
  const picks: PreBaselineQuestion[] = [];

  for (const lesson of ordered) {
    if (picks.length >= 4) break;
    if (lesson.gameType === 'quiz') {
      const q = (lesson.gameData as QuizQuestion[]).find(
        (item) =>
          item &&
          typeof item.prompt === 'string' &&
          Array.isArray(item.options) &&
          item.options.length >= 3 &&
          typeof item.correctIndex === 'number'
      );
      if (q) {
        const sliced = q.options.slice(0, 4);
        const safeCorrect = q.correctIndex < sliced.length ? q.correctIndex : 0;
        const shuffled = shuffleQuestionOptionsDeterministic(
          sliced,
          safeCorrect,
          `pre-baseline:${unit.id}:${lesson.id}:${q.id}`
        );
        picks.push({
          id: `pre-${unit.id}-${lesson.id}-${q.id}`,
          prompt: q.prompt,
          options: shuffled.options,
          correctIndex: shuffled.correctIndex,
          lessonTitle: lesson.title,
        });
        continue;
      }
    }
    if (lesson.exceedingChallenge?.options?.length >= 3) {
      const sliced = lesson.exceedingChallenge.options.slice(0, 4);
      const safeCorrect =
        lesson.exceedingChallenge.correctIndex < sliced.length
          ? lesson.exceedingChallenge.correctIndex
          : 0;
      const shuffled = shuffleQuestionOptionsDeterministic(
        sliced,
        safeCorrect,
        `pre-baseline:${unit.id}:${lesson.id}:exc`
      );
      picks.push({
        id: `pre-${unit.id}-${lesson.id}-exc`,
        prompt: lesson.exceedingChallenge.prompt,
        options: shuffled.options,
        correctIndex: shuffled.correctIndex,
        lessonTitle: lesson.title,
      });
    }
  }

  return picks;
}

/**
 * Computes true value-added learning gain from Pre-Unit Baseline to Post-Unit check.
 */
export function computeUnitLearningGainDelta(
  preScorePct: number,
  postScorePct: number
): LearningGainResult {
  const prePct = Math.max(0, Math.min(100, Math.round(preScorePct)));
  const postPct = Math.max(0, Math.min(100, Math.round(postScorePct)));
  const deltaPct = postPct - prePct;

  if (deltaPct >= 25) {
    return { prePct, postPct, deltaPct, band: 'strong-gain', label: `Strong Gain (+${deltaPct}%)` };
  }
  if (deltaPct >= 8) {
    return { prePct, postPct, deltaPct, band: 'steady-gain', label: `Steady Gain (+${deltaPct}%)` };
  }
  if (deltaPct >= 0) {
    return {
      prePct,
      postPct,
      deltaPct,
      band: 'maintained',
      label: deltaPct === 0 ? 'Maintained (0%)' : `Slight Gain (+${deltaPct}%)`,
    };
  }
  return { prePct, postPct, deltaPct, band: 'needs-review', label: `Needs Review (${deltaPct}%)` };
}

/**
 * Strand-matched 3-criterion Single-Point Practical Rubric visible to pupils before submitting
 * and tickable in 1 click by teachers inside the Marking Gallery.
 */
export function getUnitSinglePointRubric(unit?: Unit | null): SinglePointRubricCriterion[] {
  const hay = `${unit?.strand ?? ''} ${unit?.title ?? ''} ${unit?.softwareTool ?? ''}`.toLowerCase();

  if (/program|cod|scratch|logo|algorithm|python|select|variabl|repetit|loop|event/.test(hay)) {
    return [
      {
        key: 'logic',
        shortLabel: 'Logic & Steps',
        pupilPrompt: 'My blocks or commands run in the right order.',
        teacherDescriptor: 'Clear sequence/logic using the target construct (events, loops, selection, or variables).',
      },
      {
        key: 'debugging',
        shortLabel: 'Testing & Fixing',
        pupilPrompt: 'I tested my program and fixed any bugs.',
        teacherDescriptor: 'Pupil ran tests, spotted unexpected behaviour, and refined code independently or with light hints.',
      },
      {
        key: 'craft',
        shortLabel: 'Digital Craft',
        pupilPrompt: 'My project is clear, labelled, and ready to share.',
        teacherDescriptor: 'Thoughtful layout, clear naming/sprites, and purposeful user experience.',
      },
    ];
  }

  if (/data|spread|branch|database|graph|sensor|logger|survey|chart/.test(hay)) {
    return [
      {
        key: 'logic',
        shortLabel: 'Data & Rules',
        pupilPrompt: 'My data, questions, or formulas are accurate.',
        teacherDescriptor: 'Correct structure, reliable headings, accurate formulas/fields, or valid branching questions.',
      },
      {
        key: 'debugging',
        shortLabel: 'Checking Errors',
        pupilPrompt: 'I checked my numbers and fixed mistakes.',
        teacherDescriptor: 'Spots outliers, formula errors, or broken yes/no branches and corrects them.',
      },
      {
        key: 'craft',
        shortLabel: 'Clear Display',
        pupilPrompt: 'My table or chart is easy for others to read.',
        teacherDescriptor: 'Clean formatting, units/labels included, and meaningful visual presentation.',
      },
    ];
  }

  if (/network|internet|web|system|safety|search|communicat|online/.test(hay)) {
    return [
      {
        key: 'logic',
        shortLabel: 'Key Concept',
        pupilPrompt: 'I explained how the system or rule works.',
        teacherDescriptor: 'Accurate use of network, search, or online-safety concepts in pupil response.',
      },
      {
        key: 'debugging',
        shortLabel: 'Safe Checking',
        pupilPrompt: 'I checked for risks, clues, or broken steps.',
        teacherDescriptor: 'Identifies unsafe links/misinformation or traces a broken connection step by step.',
      },
      {
        key: 'craft',
        shortLabel: 'Clear Message',
        pupilPrompt: 'My work is neat and easy to understand.',
        teacherDescriptor: 'Structured, respectful, audience-appropriate digital communication.',
      },
    ];
  }

  return [
    {
      key: 'logic',
      shortLabel: 'Planning & Steps',
      pupilPrompt: 'I planned my work to match today’s goal.',
      teacherDescriptor: 'Meets the lesson objective with purposeful tool choices and organised structure.',
    },
    {
      key: 'debugging',
      shortLabel: 'Review & Improve',
      pupilPrompt: 'I checked my work and made one improvement.',
      teacherDescriptor: 'Self-evaluates layout, clarity, or accuracy and refines at least one element.',
    },
    {
      key: 'craft',
      shortLabel: 'Digital Craft',
      pupilPrompt: 'My finished piece looks neat and well spaced.',
      teacherDescriptor: 'Balanced typography, colour contrast, alignment, and respectful digital authorship.',
    },
  ];
}

/**
 * Generates an embedded 2-Minute Subject Knowledge Brief for non-specialist & cover teachers
 * directly from existing lesson data, teaching aids, and word wall terms.
 */
export function buildTwoMinuteTeacherBrief(
  unit: Unit,
  lesson: Lesson
): TwoMinuteTeacherBrief {
  const firstMisconception = lesson.teachingAids?.commonMisconceptions?.[0];
  const vocab = (unit.wordWall ?? []).slice(0, 4).map((w) => ({
    term: w.term,
    meaning: w.definition,
  }));

  return {
    misconception:
      firstMisconception?.misconception ||
      `Pupils may rush into clicking inside ${unit.softwareTool || 'the tool'} without planning the first step aloud.`,
    quickFix:
      firstMisconception?.quickFix ||
      'Pause after 2 minutes, model one clean example on the board, and ask pupils to explain their next step to a talk partner.',
    exemplarGoodLooksLike:
      lesson.homePack?.workedExample?.takeaway ||
      lesson.objectives?.[0]?.text ||
      `Clear, tested work showing ${lesson.title}.`,
    keyVocab: vocab,
    unpluggedFallback:
      lesson.teachingAids?.plenaryQuestion
        ? `No-Tech Fallback: Use mini whiteboards or paper cards to act out today’s idea, then ask: “${lesson.teachingAids.plenaryQuestion}”`
        : 'No-Tech Fallback: Pair pupils with mini whiteboards to sketch or act out the steps before returning to screens.',
  };
}

/**
 * Builds a concise PRIMM "Predict Before Run" prompt for coding & programming simulators,
 * deterministically shuffling option order per lesson while tracking `correctIndex`.
 */
export function buildPrimmPredictPrompt(unit?: Unit | null, lesson?: Lesson | null): PrimmPredictPrompt {
  const title = (lesson?.title ?? unit?.title ?? '').toLowerCase();
  let raw: { prompt: string; options: string[]; helperHint: string };
  if (/music|sound|note/.test(title)) {
    raw = {
      prompt: 'Before you press Play / Green Flag — what will the sprite or sound blocks do first?',
      options: [
        'Run the blocks from top to bottom in order',
        'Play only the last block in the stack',
        'Play every block at a random time',
      ],
      helperHint: 'Programs follow your sequence one step at a time from top to bottom.',
    };
  } else if (/loop|repeat|pattern|polygon|logo|shape/.test(title)) {
    raw = {
      prompt: 'Before you click Run — why is there a Repeat loop in this program?',
      options: [
        'To repeat the same steps cleanly without copying blocks',
        'To delete steps that have a bug',
        'To slow the computer down so it stops',
      ],
      helperHint: 'Look at the number inside Repeat — that tells you how many times the steps run.',
    };
  } else if (/select|if|condition|quiz|branch/.test(title)) {
    raw = {
      prompt: 'Before you click Run — when will the blocks inside an IF block execute?',
      options: [
        'Only when the condition is True',
        'Always, even when the condition is False',
        'Only after you restart the computer',
      ],
      helperHint: 'Selection chooses a path based on checking whether a condition is true or false.',
    };
  } else if (/variable|score|timer|count/.test(title)) {
    raw = {
      prompt: 'Before you click Run — what happens to a variable when the program updates it?',
      options: [
        'Its stored value changes and replaces the old value',
        'It prints every answer from every lesson forever',
        'It locks the screen until the teacher resets it',
      ],
      helperHint: 'Think of a variable like a labelled box that holds one value at a time.',
    };
  } else {
    raw = {
      prompt: `Before you run "${lesson?.title ?? 'this simulation'}" — what do you predict will happen first?`,
      options: [
        'It will follow the instructions step by step in order',
        'It will skip straight to the final result without checking inputs',
        'Nothing will change until a bug is added',
      ],
      helperHint: 'Good coders predict first, run second, and compare what actually happened!',
    };
  }

  const seed = `primm-predict:${unit?.id ?? 'unit'}:${lesson?.id ?? lesson?.title ?? 'lesson'}:${raw.prompt}`;
  const shuffled = shuffleQuestionOptionsDeterministic(raw.options, 0, seed);
  return {
    prompt: raw.prompt,
    options: shuffled.options,
    correctIndex: shuffled.correctIndex,
    helperHint: raw.helperHint,
  };
}
