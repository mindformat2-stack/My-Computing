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
    summary: 'Review what we know and read today’s clear “I can…” goals.',
    reasoningFromPrevious: 'First, we understand our destination and wake up what we already know.',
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
    summary: 'Study the slides, key idea, and step-by-step worked guide.',
    reasoningFromPrevious: 'Now that you know today’s goals, explore how it works with clear examples.',
    leadsToNext: 'Put this idea into action inside the Practice Lab.',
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
    summary: 'Explore the simulator, build your task, and submit your work.',
    reasoningFromPrevious: 'Because you have seen the steps modelled, it is time to try and build it yourself.',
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
    summary: 'Rate how confident you feel on each learning goal.',
    reasoningFromPrevious: 'After hands-on practice, reflect honestly on what feels easy or still tricky.',
    leadsToNext: 'Prove your understanding in the Knowledge Check quiz.',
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
    summary: 'Complete your quiz check and pick one short reflection.',
    reasoningFromPrevious: 'You checked your confidence — now test your memory with real questions.',
    leadsToNext: 'Celebrate your completed pathway and read your feedback summary.',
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
    summary: 'Well done! Review your progress and read your thank-you note.',
    reasoningFromPrevious: 'You completed every stage in order — from setting your goals to proving your learning!',
    leadsToNext: 'Try a Computing game, revise key words, or view your achievements.',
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
    encouragement = `Outstanding focus, ${safeFirst}! You achieved ${pct}% on your knowledge check and worked carefully through every stage of "${safeLesson}".`;
  } else if (pct !== undefined && pct >= 60) {
    encouragement = `Brilliant effort, ${safeFirst}! You scored ${pct}% and completed every step of "${safeLesson}". Every try strengthens your Computing skills.`;
  } else if (pct !== undefined) {
    encouragement = `Great perseverance, ${safeFirst}! You finished all 6 steps of "${safeLesson}" and scored ${pct}%. Keep practising — mistakes help our brains grow stronger.`;
  } else {
    encouragement = `Well done, ${safeFirst}! You completed every learning screen in "${safeLesson}" with care and steady focus.`;
  }

  const contextNote = params.isHomeMode
    ? 'Working independently from home shows fantastic responsibility.'
    : 'Your teacher can now see your completed pathway in today’s lesson summary.';

  return {
    headline: `Congratulations, ${safeFirst}! You completed this lesson.`,
    encouragement: `${encouragement} ${contextNote}`,
    thankYou: `Thank you for your hard work and curiosity today — ${safeTeacher}`,
    reflectionQuote:
      '“Every great programmer, designer, and scientist learns one clear step at a time.”',
  };
}
