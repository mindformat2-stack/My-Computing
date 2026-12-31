import { lookupArabicComputingTerm } from '../data/arabicComputingGlossary';
import type { BugJournalEntry, Lesson, Unit } from '../types/afl';
import { shuffleQuestionOptionsDeterministic } from './answerShuffle';

export type SpiralQuestionSource = 'bug-journal' | 'previous-unit' | 'current-hook';

export interface SpiralWarmUpQuestion {
  id: string;
  source: SpiralQuestionSource;
  badgeLabel: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  bugEntryId?: string;
}

export interface BilingualGlossaryMicroCard {
  term: string;
  definition: string;
  arabic: string;
}

function extractQuizFromLesson(lesson: Lesson): {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
} | null {
  for (const item of lesson.gameData) {
    if ('options' in item && Array.isArray(item.options) && item.options.length >= 2) {
      return {
        prompt: item.prompt,
        options: item.options,
        correctIndex: item.correctIndex,
        explanation: item.explanation,
      };
    }
  }
  if (lesson.exceedingChallenge?.options?.length >= 2) {
    return {
      prompt: lesson.exceedingChallenge.prompt,
      options: lesson.exceedingChallenge.options,
      correctIndex: lesson.exceedingChallenge.correctIndex,
      explanation: lesson.exceedingChallenge.explanation,
    };
  }
  return null;
}

/**
 * Builds a 3-question interleaved Weekly Spiral Warm-Up for Step 1:
 *   1) Bug Journal retrieval item (or prior-lesson recall fallback)
 *   2) Previous-unit spiral concept from the same year group
 *   3) Current-lesson hook question
 */
export function buildInterleavedSpiralWarmUp(params: {
  units: Unit[];
  lessons: Lesson[];
  bugJournalEntries?: BugJournalEntry[];
  studentCode: string;
  unit: Unit;
  lesson: Lesson;
}): SpiralWarmUpQuestion[] {
  const { units, lessons, bugJournalEntries = [], studentCode, unit, lesson } = params;
  const result: SpiralWarmUpQuestion[] = [];
  const usedPrompts = new Set<string>();

  // 1. Personal Bug Journal spaced-retrieval item
  const openBugs = bugJournalEntries.filter(
    (b) =>
      b.studentCode === studentCode &&
      !b.fixedAt &&
      Array.isArray(b.options) &&
      b.options.length >= 2
  );
  const topBug = openBugs[0];
  if (topBug) {
    result.push({
      id: `spiral-bug-${topBug.id}`,
      source: 'bug-journal',
      badgeLabel: 'Bug Journal Recall',
      prompt: topBug.questionPrompt,
      options: topBug.options,
      correctIndex: topBug.correctIndex,
      explanation: topBug.explanation,
      bugEntryId: topBug.id,
    });
    usedPrompts.add(topBug.questionPrompt);
  }

  // 2. Previous-unit spiral concept (same year group, different unit)
  const sameYearUnitIds = new Set(
    units
      .filter((u) => !u.isArchived && u.yearGroup === unit.yearGroup && u.id !== unit.id)
      .map((u) => u.id)
  );
  const previousUnitLessons = lessons.filter((l) => sameYearUnitIds.has(l.unitId));
  if (previousUnitLessons.length > 0) {
    const startIdx = (lesson.lessonNumber * 3 + unit.title.length) % previousUnitLessons.length;
    for (let offset = 0; offset < previousUnitLessons.length; offset += 1) {
      const candidate = previousUnitLessons[(startIdx + offset) % previousUnitLessons.length];
      const q = extractQuizFromLesson(candidate);
      if (q && !usedPrompts.has(q.prompt)) {
        result.push({
          id: `spiral-prev-${candidate.id}`,
          source: 'previous-unit',
          badgeLabel: 'Previous Unit Spiral',
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        });
        usedPrompts.add(q.prompt);
        break;
      }
    }
  }

  // Fallback for Slot 1 if pupil has no active Bug Journal entries yet
  if (result.length < 2) {
    const earlierInUnit = lessons.find(
      (l) => l.unitId === unit.id && l.lessonNumber < lesson.lessonNumber
    );
    const altCandidates = [earlierInUnit, ...previousUnitLessons].filter(
      (l): l is Lesson => Boolean(l)
    );
    for (const alt of altCandidates) {
      const q = extractQuizFromLesson(alt);
      if (q && !usedPrompts.has(q.prompt)) {
        result.unshift({
          id: `spiral-recall-${alt.id}`,
          source: 'bug-journal',
          badgeLabel: 'Spaced Recall Check',
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        });
        usedPrompts.add(q.prompt);
        break;
      }
    }
  }

  // 3. Current-lesson hook question
  const hook = extractQuizFromLesson(lesson);
  if (hook && !usedPrompts.has(hook.prompt)) {
    result.push({
      id: `spiral-hook-${lesson.id}`,
      source: 'current-hook',
      badgeLabel: 'Today’s Lesson Hook',
      prompt: hook.prompt,
      options: hook.options,
      correctIndex: hook.correctIndex,
      explanation: hook.explanation,
    });
  }

  return result.slice(0, 3);
}

/**
 * Returns audio-ready bilingual (English + Arabic) vocabulary micro-cards for Step 2 EAL support.
 */
export function buildBilingualGlossaryMicroCards(
  unit: Unit,
  maxCards = 4
): BilingualGlossaryMicroCard[] {
  return (unit.wordWall ?? []).slice(0, maxCards).map((entry) => {
    const match = lookupArabicComputingTerm(entry.term);
    return {
      term: entry.term,
      definition: entry.definition,
      arabic: match?.arabic ?? entry.term,
    };
  });
}
