/**
 * True Fisher-Yates answer option shuffling with anti-streak distribution.
 * Eliminates repeated option order across quizzes, arcade games, Brain Boost,
 * PRIMM trace tables, live polls, plenary races, and generated exams.
 */

export interface ShuffledOptionsResult {
  options: string[];
  correctIndex: number;
  /** Maps shuffled display index -> original option index */
  indexMap: number[];
}

export function shuffleQuestionOptions(
  options: readonly string[],
  correctIndex: number,
  avoidCorrectIndex?: number
): ShuffledOptionsResult {
  if (!options || options.length <= 1) {
    return {
      options: [...(options ?? [])],
      correctIndex: Math.max(0, correctIndex),
      indexMap: options.map((_, i) => i),
    };
  }

  const runShuffle = (): ShuffledOptionsResult => {
    const entries = options.map((text, origIndex) => ({
      text,
      origIndex,
      isCorrect: origIndex === correctIndex,
    }));
    for (let i = entries.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [entries[i], entries[j]] = [entries[j], entries[i]];
    }
    const nextCorrect = Math.max(
      0,
      entries.findIndex((e) => e.isCorrect)
    );
    return {
      options: entries.map((e) => e.text),
      correctIndex: nextCorrect,
      indexMap: entries.map((e) => e.origIndex),
    };
  };

  let best = runShuffle();
  if (
    typeof avoidCorrectIndex === 'number' &&
    options.length >= 3 &&
    best.correctIndex === avoidCorrectIndex
  ) {
    // Try up to 4 retries to avoid repeating the previous question's exact answer slot
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const candidate = runShuffle();
      if (candidate.correctIndex !== avoidCorrectIndex) {
        best = candidate;
        break;
      }
    }
  }
  return best;
}
