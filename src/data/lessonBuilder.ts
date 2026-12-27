import type {
  ExceedingChallenge,
  GameDataItem,
  GameType,
  Lesson,
  LessonResourceLink,
  VisualPreview,
} from '../types/afl';
import {
  CONCISE_CORRECT_OPTION_OVERRIDES,
  FULL_OPTION_SET_OVERRIDES,
} from './conciseOptionOverrides';
import {
  enrichExceedingChallenge,
  enrichLessonGameData,
  enrichTryAtHome,
  UNIT_DEFAULT_VISUAL_PREVIEWS,
  YEAR3_SIMPLIFIED_BIG_IDEAS,
} from './contentEnrichmentOverrides';

export interface LessonBlueprint {
  id: string;
  unitId: string;
  lessonNumber: number;
  title: string;
  learningObjective: string;
  objectives: [string, string, string];
  gameType: GameType;
  gameData: GameDataItem[];
  visualPreview?: VisualPreview;
  exceedingChallenge: ExceedingChallenge;
  quickTip: string;
  // Beginner-friendly Home Pack fields
  bigIdea: string;
  stepByStep: [string, string, string, string];
  workedExample: {
    title: string;
    walkthrough: string;
    takeaway: string;
  };
  tryAtHome: {
    title: string;
    instructions: string;
    toolName: string;
    toolUrl?: string;
  };
  rescueTips: Array<{ problem: string; fix: string }>;
  // Teacher Delivery Companion & Differentiated Aids fields
  liveDemoScript: string;
  misconceptions: Array<{ misconception: string; quickFix: string }>;
  plenaryQuestion: string;
  starterFocus: string;
  stretchPrompt: string;
  parentNote: string;
  defaultResources?: LessonResourceLink[];
}

/**
 * Builds a complete, first-time-learner-friendly Lesson object with a full Home Learning Pack
 * and 4 ready-made assignable Teaching Aid cards tailored specifically to this lesson.
 */
export function buildBeginnerLesson(bp: LessonBlueprint): Lesson {
  const balancedGameData: GameDataItem[] = bp.gameData.map((item, idx) => {
    if ('options' in item && 'correctIndex' in item) {
      const fullSet = FULL_OPTION_SET_OVERRIDES[`${bp.id}:Q${idx}`];
      const baseOptions =
        fullSet && fullSet.length === item.options.length ? [...fullSet] : [...item.options];
      const override = fullSet ? undefined : CONCISE_CORRECT_OPTION_OVERRIDES[`${bp.id}:Q${idx}`];
      if (override && baseOptions[item.correctIndex] !== undefined) {
        baseOptions[item.correctIndex] = override;
      }
      if (fullSet || override) {
        return { ...item, options: baseOptions };
      }
    }
    if ('reasonOptions' in item && 'correctReasonIndex' in item) {
      const fullSet = FULL_OPTION_SET_OVERRIDES[`${bp.id}:B${idx}`];
      const baseReasons =
        fullSet && fullSet.length === item.reasonOptions.length
          ? [...fullSet]
          : [...item.reasonOptions];
      const override = fullSet ? undefined : CONCISE_CORRECT_OPTION_OVERRIDES[`${bp.id}:B${idx}`];
      if (override && baseReasons[item.correctReasonIndex] !== undefined) {
        baseReasons[item.correctReasonIndex] = override;
      }
      if (fullSet || override) {
        return { ...item, reasonOptions: baseReasons };
      }
    }
    return item;
  });

  const enrichedGameData = enrichLessonGameData(bp.id, bp.unitId, bp.gameType, balancedGameData);

  const exFullSet = FULL_OPTION_SET_OVERRIDES[`${bp.id}:E`];
  const exOverride = exFullSet ? undefined : CONCISE_CORRECT_OPTION_OVERRIDES[`${bp.id}:E`];
  const balancedExceeding: ExceedingChallenge =
    exFullSet && exFullSet.length === bp.exceedingChallenge.options.length
      ? {
          ...bp.exceedingChallenge,
          options: [...exFullSet],
        }
      : exOverride && bp.exceedingChallenge.options[bp.exceedingChallenge.correctIndex] !== undefined
        ? {
            ...bp.exceedingChallenge,
            options: bp.exceedingChallenge.options.map((opt, idx) =>
              idx === bp.exceedingChallenge.correctIndex ? exOverride : opt
            ),
          }
        : bp.exceedingChallenge;

  const finalExceeding = enrichExceedingChallenge(bp.unitId, balancedExceeding);
  const resolvedBigIdea = YEAR3_SIMPLIFIED_BIG_IDEAS[bp.id] ?? bp.bigIdea;
  const resolvedVisualPreview = bp.visualPreview ?? UNIT_DEFAULT_VISUAL_PREVIEWS[bp.unitId];
  const resolvedTryAtHome = enrichTryAtHome(bp.tryAtHome);

  return {
    id: bp.id,
    unitId: bp.unitId,
    lessonNumber: bp.lessonNumber,
    title: bp.title,
    learningObjective: bp.learningObjective,
    objectives: bp.objectives.map((text, idx) => ({
      id: `${bp.id}-o${idx + 1}`,
      text,
    })),
    gameType: bp.gameType,
    gameData: enrichedGameData,
    ...(resolvedVisualPreview ? { visualPreview: resolvedVisualPreview } : {}),
    exceedingChallenge: finalExceeding,
    quickTip: bp.quickTip,
    homePack: {
      bigIdea: resolvedBigIdea,
      stepByStep: bp.stepByStep,
      workedExample: bp.workedExample,
      tryAtHome: resolvedTryAtHome,
      quickRescue: bp.rescueTips,
      externalResources: bp.defaultResources ?? [],
    },
    teachingAids: {
      liveDemoScript: bp.liveDemoScript,
      commonMisconceptions: bp.misconceptions,
      plenaryQuestion: bp.plenaryQuestion,
      assignableCards: [
        {
          id: `${bp.id}-aid-starter`,
          category: 'starter-scaffold',
          title: `Guided Support Sheet: ${bp.title}`,
          targetAudience: 'Guided Support & Red RAG scaffolds',
          summary: bp.starterFocus,
          steps: [
            `Read the Big Idea slowly: ${bp.bigIdea}`,
            `Focus on Step 1 first: ${bp.stepByStep[0]}`,
            `Then try Step 2 carefully: ${bp.stepByStep[1]}`,
            `If anything goes wrong, check: ${bp.rescueTips[0]?.fix ?? bp.quickTip}`,
          ],
          printableTip: bp.quickTip,
        },
        {
          id: `${bp.id}-aid-visual`,
          category: 'visual-walkthrough',
          title: `Visual Walkthrough: ${bp.workedExample.title}`,
          targetAudience: 'Amber / Getting There consolidation',
          summary: bp.workedExample.walkthrough,
          steps: [
            `Step 1: ${bp.stepByStep[0]}`,
            `Step 2: ${bp.stepByStep[1]}`,
            `Step 3: ${bp.stepByStep[2]}`,
            `Step 4: ${bp.stepByStep[3]}`,
          ],
          printableTip: bp.workedExample.takeaway,
        },
        {
          id: `${bp.id}-aid-stretch`,
          category: 'stretch-challenge',
          title: `Greater Depth Extension: ${bp.title}`,
          targetAudience: 'Verified Green & Lab Mentors',
          summary: bp.stretchPrompt,
          steps: [
            'Complete your main lesson task cleanly and test it twice.',
            bp.stretchPrompt,
            `Prepare to explain this plenary question to a partner: "${bp.plenaryQuestion}"`,
          ],
          printableTip: 'True Computing mastery means explaining WHY your solution works, not just clicking it.',
        },
        {
          id: `${bp.id}-aid-parent`,
          category: 'parent-home-guide',
          title: `Home & Parent Guide: ${bp.title}`,
          targetAudience: 'Families supporting revision from home',
          summary: bp.parentNote,
          steps: [
            `Ask your child to explain in their own words: "${bp.learningObjective}"`,
            `Try the 5-minute home activity together (${bp.tryAtHome.toolName}): ${bp.tryAtHome.instructions}`,
            `Practise 3 key words from the Unit Word Wall using the built-in Read-Aloud speaker.`,
          ],
          printableTip: 'No special software purchase is required—every activity runs safely in a standard browser or on paper.',
        },
      ],
    },
  };
}
