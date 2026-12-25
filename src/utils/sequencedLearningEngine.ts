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
  title: string;
  pedagogyTag: string;
  summary: string;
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
    title: 'Starter & Learning Goals',
    pedagogyTag: 'Retrieval & Intent',
    summary: 'Review what we know and read today’s clear “I can…” goals.',
  },
  {
    index: 2,
    id: 'learn',
    shortLabel: 'Learn',
    title: 'Learn & Worked Examples',
    pedagogyTag: 'Guided Modelling',
    summary: 'Study the slides, key idea, and step-by-step worked guide.',
  },
  {
    index: 3,
    id: 'practice',
    shortLabel: 'Practice',
    title: 'Try & Create Lab',
    pedagogyTag: 'PRIMM Practical',
    summary: 'Explore the simulator, build your task, and submit your work.',
  },
  {
    index: 4,
    id: 'confidence',
    shortLabel: 'Self-Check',
    title: 'Confidence Check',
    pedagogyTag: 'AfL Self-Assessment',
    summary: 'Rate how confident you feel on each learning goal.',
  },
  {
    index: 5,
    id: 'quiz',
    shortLabel: 'Quiz',
    title: 'Knowledge Check & Reflect',
    pedagogyTag: 'Retrieval & Metacognition',
    summary: 'Complete your quiz check and pick one short reflection.',
  },
  {
    index: 6,
    id: 'complete',
    shortLabel: 'Done',
    title: 'Lesson Complete',
    pedagogyTag: 'Celebration & Next Steps',
    summary: 'Well done! Review your progress and read your thank-you note.',
  },
] as const;

export function getMaxAllowedStepIndex(params: {
  guidedStepPacing?: string;
  isHomeMode: boolean;
  completedSteps: number[];
  requireStepOrder: boolean;
}): number {
  const { guidedStepPacing, isHomeMode, completedSteps, requireStepOrder } = params;

  let teacherCap = 6;
  if (!isHomeMode && guidedStepPacing) {
    const match = /^step-([1-5])$/.exec(guidedStepPacing);
    if (match) {
      teacherCap = Number(match[1]);
    }
  }

  if (!requireStepOrder) {
    return teacherCap;
  }

  const maxCompleted = completedSteps.length > 0 ? Math.max(...completedSteps) : 0;
  const sequentialCap = Math.max(1, Math.min(6, maxCompleted + 1));
  return Math.min(teacherCap, sequentialCap);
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
