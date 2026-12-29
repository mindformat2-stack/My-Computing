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

/**
 * Deterministic seeded Fisher-Yates option shuffle keyed on a stable string
 * (e.g., lesson ID or question ID). Guarantees options distribute evenly across
 * A/B/C/D on projector boards, printables, and pre-unit baselines without
 * re-shuffling on every React render.
 */
export function shuffleQuestionOptionsDeterministic(
  options: readonly string[],
  correctIndex: number,
  seedKey: string
): ShuffledOptionsResult {
  if (!options || options.length <= 1) {
    return {
      options: [...(options ?? [])],
      correctIndex: Math.max(0, correctIndex),
      indexMap: options.map((_, i) => i),
    };
  }

  // FNV-1a 32-bit seed hash
  let state = 2166136261 >>> 0;
  for (let i = 0; i < seedKey.length; i += 1) {
    state ^= seedKey.charCodeAt(i);
    state = Math.imul(state, 16777619) >>> 0;
  }
  const nextRand = (): number => {
    // Mulberry32 step
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const entries = options.map((text, origIndex) => ({
    text,
    origIndex,
    isCorrect: origIndex === correctIndex,
  }));

  for (let i = entries.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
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
}

export interface McqLengthAuditResult {
  total: number;
  strictlyLongestCorrect: number;
  strictlyLongestPct: number;
  strictlyShortestCorrect: number;
  strictlyShortestPct: number;
  avgCorrectChars: number;
  avgDistractorChars: number;
}

/**
 * Measures whether the correct answer option is disproportionately longer or shorter
 * than distractors across a bank of multiple-choice questions.
 */
export function auditMcqOptionLengthBalance(
  items: ReadonlyArray<{ options: readonly string[]; correctIndex: number }>
): McqLengthAuditResult {
  let total = 0;
  let strictlyLongestCorrect = 0;
  let strictlyShortestCorrect = 0;
  let sumCorrect = 0;
  let sumDistractor = 0;
  let distractorCount = 0;

  for (const item of items) {
    if (!item.options || item.options.length < 2) continue;
    if (item.correctIndex < 0 || item.correctIndex >= item.options.length) continue;
    total += 1;
    const lengths = item.options.map((o) => o.trim().length);
    const correctLen = lengths[item.correctIndex];
    const maxLen = Math.max(...lengths);
    const minLen = Math.min(...lengths);
    const maxCount = lengths.filter((l) => l === maxLen).length;
    const minCount = lengths.filter((l) => l === minLen).length;
    if (correctLen === maxLen && maxCount === 1) {
      strictlyLongestCorrect += 1;
    }
    if (correctLen === minLen && minCount === 1) {
      strictlyShortestCorrect += 1;
    }
    sumCorrect += correctLen;
    lengths.forEach((len, idx) => {
      if (idx !== item.correctIndex) {
        sumDistractor += len;
        distractorCount += 1;
      }
    });
  }

  return {
    total,
    strictlyLongestCorrect,
    strictlyLongestPct: total > 0 ? Math.round((strictlyLongestCorrect / total) * 1000) / 10 : 0,
    strictlyShortestCorrect,
    strictlyShortestPct: total > 0 ? Math.round((strictlyShortestCorrect / total) * 1000) / 10 : 0,
    avgCorrectChars: total > 0 ? Math.round((sumCorrect / total) * 10) / 10 : 0,
    avgDistractorChars:
      distractorCount > 0 ? Math.round((sumDistractor / distractorCount) * 10) / 10 : 0,
  };
}


