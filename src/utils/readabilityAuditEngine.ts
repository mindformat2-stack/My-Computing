import type { Lesson } from '../types/afl';

export interface ReadabilityMetrics {
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
}

export interface LowerKs2ReadabilityReport {
  lessonCount: number;
  promptCount: number;
  meanWordsPerSentence: number;
  meanFleschReadingEase: number;
  meanFleschKincaidGrade: number;
  overlyDensePrompts: Array<{ lessonId: string; words: number; preview: string }>;
}

export function countEnglishSyllables(rawWord: string): number {
  const word = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return 0;
  if (word.length <= 3) return 1;
  const trimmed = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function computeReadabilityMetrics(text: string): ReadabilityMetrics {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      avgWordsPerSentence: 0,
      fleschReadingEase: 100,
      fleschKincaidGrade: 0,
    };
  }

  const words = cleaned.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
  const sentenceParts = cleaned
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentenceParts.length);
  const totalSyllables = words.reduce((acc, w) => acc + countEnglishSyllables(w), 0);

  const avgWordsPerSentence = wordCount / sentenceCount;
  const syllablesPerWord = wordCount > 0 ? totalSyllables / wordCount : 1;

  const fleschReadingEase = Number(
    (206.835 - 1.015 * avgWordsPerSentence - 84.6 * syllablesPerWord).toFixed(1)
  );
  const fleschKincaidGrade = Number(
    Math.max(0, 0.39 * avgWordsPerSentence + 11.8 * syllablesPerWord - 15.59).toFixed(1)
  );

  return {
    wordCount,
    sentenceCount,
    avgWordsPerSentence: Number(avgWordsPerSentence.toFixed(1)),
    fleschReadingEase,
    fleschKincaidGrade,
  };
}

/**
 * Audits all Year 3 & Year 4 pupil-facing prompts to lock Lower KS2 readability
 * as new custom lessons or curriculum units are authored.
 */
export function auditLowerKs2LessonReadability(
  lessons: readonly Lesson[]
): LowerKs2ReadabilityReport {
  const lowerLessons = lessons.filter(
    (l) => l.unitId.startsWith('y3-') || l.unitId.startsWith('y4-')
  );

  let promptCount = 0;
  let sumWps = 0;
  let sumEase = 0;
  let sumGrade = 0;
  const overlyDensePrompts: Array<{ lessonId: string; words: number; preview: string }> = [];

  for (const lesson of lowerLessons) {
    const prompts: string[] = [lesson.learningObjective];
    for (const item of lesson.gameData) {
      if ('prompt' in item && typeof item.prompt === 'string') {
        prompts.push(item.prompt);
      }
    }

    for (const prompt of prompts) {
      const m = computeReadabilityMetrics(prompt);
      if (m.wordCount === 0) continue;
      promptCount += 1;
      sumWps += m.avgWordsPerSentence;
      sumEase += m.fleschReadingEase;
      sumGrade += m.fleschKincaidGrade;
      if (m.avgWordsPerSentence > 32) {
        overlyDensePrompts.push({
          lessonId: lesson.id,
          words: m.wordCount,
          preview: prompt.slice(0, 80),
        });
      }
    }
  }

  const denom = Math.max(1, promptCount);
  return {
    lessonCount: lowerLessons.length,
    promptCount,
    meanWordsPerSentence: Number((sumWps / denom).toFixed(1)),
    meanFleschReadingEase: Number((sumEase / denom).toFixed(1)),
    meanFleschKincaidGrade: Number((sumGrade / denom).toFixed(1)),
    overlyDensePrompts,
  };
}
