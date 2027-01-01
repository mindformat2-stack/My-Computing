export type LessonJourneyStepId =
  | 'goals'
  | 'learn'
  | 'practice'
  | 'confidence'
  | 'quiz'
  | 'complete';

export interface SequencedLessonStepMeta {
  index: number; // 1..6
  id: LessonJourneyStepId;
  shortLabel: string;
  mobileLabel: string;
  title: string;
  pedagogyTag: string;
  accentHex: string;
  frameClass: string;
  summary: string;
  reasoningFromPrevious: string;
  leadsToNext: string;
}

/**
 * Six-stage academic KS2 Computing lesson sequence grounded in:
 * - Rosenshine's Principles of Instruction (small steps, models, guided practice, checks)
 * - Sweller's Cognitive Load Theory (one focused task screen at a time)
 * - PRIMM (Predict, Run, Investigate, Modify, Make)
 * - EEF Metacognition & Self-Regulated Learning
 */
export const SEQUENCED_LESSON_STEPS: readonly SequencedLessonStepMeta[] = [
  {
    index: 1,
    id: 'goals',
    shortLabel: 'Goals',
    mobileLabel: 'Goals',
    title: 'Starter & Learning Goals',
    pedagogyTag: 'Retrieval & Intent',
    accentHex: '#2554D4',
    frameClass: 'lesson-frame-cobalt',
    summary: 'Look back at what we already know and read today’s “I can…” goals.',
    reasoningFromPrevious: 'First, we check what we are learning today and warm up what we already know.',
    leadsToNext: 'Learn the key idea through slides and a clear checklist.',
  },
  {
    index: 2,
    id: 'learn',
    shortLabel: 'Learn',
    mobileLabel: 'Learn',
    title: 'Learn & Worked Examples',
    pedagogyTag: 'Guided Modelling',
    accentHex: '#0F8B6D',
    frameClass: 'lesson-frame-emerald',
    summary: 'Look through the slides, the main idea, and a step-by-step example.',
    reasoningFromPrevious: 'Now that you know today’s goals, see how it works with clear examples.',
    leadsToNext: 'Try this idea yourself inside the Practice Lab.',
  },
  {
    index: 3,
    id: 'practice',
    shortLabel: 'Practice',
    mobileLabel: 'Lab',
    title: 'Try & Create Lab',
    pedagogyTag: 'PRIMM Practical',
    accentHex: '#E04E32',
    frameClass: 'lesson-frame-vermilion',
    summary: 'Try the simulator, build your task, and hand in your work.',
    reasoningFromPrevious: 'Now that you have seen an example, it is your turn to build and test it.',
    leadsToNext: 'Pause and check how confident you feel about each goal.',
  },
  {
    index: 4,
    id: 'confidence',
    shortLabel: 'Self-Check',
    mobileLabel: 'Check',
    title: 'Confidence Check',
    pedagogyTag: 'AfL Self-Assessment',
    accentHex: '#D98A16',
    frameClass: 'lesson-frame-marigold',
    summary: 'Choose Red, Amber, or Green to show how confident you feel on each goal.',
    reasoningFromPrevious: 'After trying it yourself, pause and think honestly about what felt easy or tricky.',
    leadsToNext: 'Check what you remember in the short quiz.',
  },
  {
    index: 5,
    id: 'quiz',
    shortLabel: 'Quiz',
    mobileLabel: 'Quiz',
    title: 'Knowledge Check & Reflect',
    pedagogyTag: 'Retrieval & Metacognition',
    accentHex: '#2554D4',
    frameClass: 'lesson-frame-cobalt',
    summary: 'Answer the quiz questions and choose one short reflection.',
    reasoningFromPrevious: 'You have checked your confidence — now test what you remember with a few questions.',
    leadsToNext: 'See your finished lesson summary and note from your teacher.',
  },
  {
    index: 6,
    id: 'complete',
    shortLabel: 'Done',
    mobileLabel: 'Done',
    title: 'Lesson Complete',
    pedagogyTag: 'Celebration & Next Steps',
    accentHex: '#0F8B6D',
    frameClass: 'lesson-frame-emerald',
    summary: 'Well done! Look back at your work and read your note from your teacher.',
    reasoningFromPrevious: 'You worked through every step in order, from your goals right through to the quiz!',
    leadsToNext: 'Play a Computing game, revise key words, or view your badges.',
  },
] as const;

export interface StepReasoningBridge {
  current: SequencedLessonStepMeta;
  previous: SequencedLessonStepMeta | null;
  next: SequencedLessonStepMeta | null;
  whyNow: string;
  nextPreview: string;
}

export function getStepReasoningBridge(stepIndex: number): StepReasoningBridge {
  const safeIdx = Math.max(1, Math.min(6, Math.round(stepIndex)));
  const current = SEQUENCED_LESSON_STEPS[safeIdx - 1];
  const previous = safeIdx > 1 ? SEQUENCED_LESSON_STEPS[safeIdx - 2] : null;
  const next = safeIdx < 6 ? SEQUENCED_LESSON_STEPS[safeIdx] : null;
  return {
    current,
    previous,
    next,
    whyNow: current.reasoningFromPrevious,
    nextPreview: current.leadsToNext,
  };
}

export const MASTERY_QUIZ_PASS_PCT = 60;
export const MASTERY_MAX_RETRY_BEFORE_SEN_FALLBACK = 2;

export interface QuizMasteryGateResult {
  passedMastery: boolean;
  unlockedByTeacherCheckIn: boolean;
  canUnlockStep6: boolean;
  needsPowerUpReview: boolean;
  senFallbackEligible: boolean;
  passThresholdPct: number;
}

/**
 * Evaluates whether a pupil has achieved the 60% mastery threshold on the mandatory
 * Step 5 Knowledge Check, or unlocked Step 6 via the inclusive 2-attempt Teacher Check-In fallback.
 */
export function evaluateQuizMasteryGate(params: {
  quizBestPct?: number;
  quizAttempts?: number;
  teacherCheckInFlagged?: boolean;
  legacyCheckInDone?: boolean;
}): QuizMasteryGateResult {
  const { quizBestPct, quizAttempts = 0, teacherCheckInFlagged = false, legacyCheckInDone = false } =
    params;

  if (typeof quizBestPct === 'number') {
    const passedMastery = quizBestPct >= MASTERY_QUIZ_PASS_PCT;
    const unlockedByTeacherCheckIn = !passedMastery && Boolean(teacherCheckInFlagged);
    return {
      passedMastery,
      unlockedByTeacherCheckIn,
      canUnlockStep6: passedMastery || unlockedByTeacherCheckIn,
      needsPowerUpReview: !passedMastery,
      senFallbackEligible: !passedMastery && quizAttempts >= MASTERY_MAX_RETRY_BEFORE_SEN_FALLBACK,
      passThresholdPct: MASTERY_QUIZ_PASS_PCT,
    };
  }

  if (legacyCheckInDone) {
    return {
      passedMastery: true,
      unlockedByTeacherCheckIn: false,
      canUnlockStep6: true,
      needsPowerUpReview: false,
      senFallbackEligible: false,
      passThresholdPct: MASTERY_QUIZ_PASS_PCT,
    };
  }

  return {
    passedMastery: false,
    unlockedByTeacherCheckIn: false,
    canUnlockStep6: false,
    needsPowerUpReview: false,
    senFallbackEligible: false,
    passThresholdPct: MASTERY_QUIZ_PASS_PCT,
  };
}

export function getMaxAllowedStepIndex(params: {
  guidedStepPacing?: string;
  isHomeMode: boolean;
  completedSteps: number[];
  requireStepOrder: boolean;
  quizCompleted?: boolean;
  quizBestPct?: number;
  teacherCheckInFlagged?: boolean;
}): number {
  const {
    guidedStepPacing,
    isHomeMode,
    completedSteps,
    requireStepOrder,
    quizCompleted,
    quizBestPct,
    teacherCheckInFlagged,
  } = params;

  let teacherCap = 6;
  if (!isHomeMode && guidedStepPacing) {
    const match = /^step-([1-5])$/.exec(guidedStepPacing);
    if (match) {
      teacherCap = Number(match[1]);
    }
  }

  // End-of-lesson quiz (Step 5) is strictly mandatory before Step 6 (Lesson Complete) unlocks,
  // and requires >= 60% mastery (or inclusive Teacher Check-In unlock after 2 attempts) when a numeric score exists.
  const hasQuizDone =
    typeof quizBestPct === 'number'
      ? quizBestPct >= MASTERY_QUIZ_PASS_PCT || Boolean(teacherCheckInFlagged)
      : typeof quizCompleted === 'boolean'
        ? quizCompleted
        : completedSteps.includes(5);
  const quizGateCap = hasQuizDone ? 6 : 5;

  if (!requireStepOrder) {
    return Math.min(teacherCap, quizGateCap);
  }

  const maxCompleted = completedSteps.length > 0 ? Math.max(...completedSteps) : 0;
  const sequentialCap = Math.max(1, Math.min(6, maxCompleted + 1));
  return Math.min(teacherCap, sequentialCap, quizGateCap);
}

export interface LessonCompletionMessage {
  headline: string;
  encouragement: string;
  thankYou: string;
  reflectionQuote: string;
}

export function buildLessonCompletionEncouragement(params: {
  firstName: string;
  lessonTitle: string;
  teacherName: string;
  quizBestPct?: number;
  isHomeMode: boolean;
}): LessonCompletionMessage {
  const safeFirst = params.firstName.trim() || 'Student';
  const safeTeacher = params.teacherName.trim() || 'Your Teacher';
  const safeLesson = params.lessonTitle.trim() || 'today’s Computing lesson';
  const pct = typeof params.quizBestPct === 'number' ? Math.round(params.quizBestPct) : undefined;

  let encouragement: string;
  if (pct !== undefined && pct >= 85) {
    encouragement = `Really strong work, ${safeFirst}! You scored ${pct}% on your quiz and took care with every part of "${safeLesson}".`;
  } else if (pct !== undefined && pct >= 60) {
    encouragement = `Well done, ${safeFirst}! You scored ${pct}% and finished every step of "${safeLesson}". Each practice makes you more confident in Computing.`;
  } else if (pct !== undefined) {
    encouragement = `Good effort sticking with it, ${safeFirst}! You finished all 6 steps of "${safeLesson}" and scored ${pct}%. Keep practising — mistakes are how we learn.`;
  } else {
    encouragement = `Well done, ${safeFirst}! You worked carefully through every part of "${safeLesson}".`;
  }

  const contextNote = params.isHomeMode
    ? 'Working carefully from home shows great independence.'
    : 'Your teacher can now see your finished work in today’s class summary.';

  return {
    headline: `Well done, ${safeFirst}! You finished this lesson.`,
    encouragement: `${encouragement} ${contextNote}`,
    thankYou: `Thank you for your hard work today — ${safeTeacher}`,
    reflectionQuote:
      '“Every programmer and designer learns one clear step at a time.”',
  };
}
