import type {
  Assessment,
  AttainmentBand,
  BugQuestion,
  GameScore,
  ImportUnitBundle,
  Lesson,
  MatchPair,
  MisconceptionStatus,
  PlenaryInsights,
  QuizQuestion,
  RagRating,
  SequenceQuestion,
  SmartLabPairingPlan,
  Student,
  TeacherNote,
  TrendDirection,
  Unit,
  WordWallItem,
  YearGroup,
} from '../types/afl';
import { SAMPLE_STUDENT_CODES } from '../data/seedData';
import { magicSoundFx } from './magicSoundFx';

/**
 * Returns the school student list consistently across all teacher screens:
 * hides the 4 synthetic demo accounts (`S301`–`S601`) automatically whenever
 * real school students are loaded, unless `includeDemo: true` is passed.
 */
export function getVisibleSchoolStudents(
  students: Student[],
  opts: { includeInactive?: boolean; includeDemo?: boolean } = {}
): Student[] {
  const pool = opts.includeInactive ? students : students.filter((s) => s.active);
  if (opts.includeDemo) return pool;
  const hasReal = students.some((s) => s.active && !SAMPLE_STUDENT_CODES.has(s.code));
  if (!hasReal) return pool;
  return pool.filter((s) => !SAMPLE_STUDENT_CODES.has(s.code));
}

// Excludes ambiguous 0, O, 1, I, L
const SAFE_CODE_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function sanitiseLoginCode(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, '');
}

export function buildClassPrefix(className: string, yearGroup: YearGroup): string {
  const trimmed = className.trim().toUpperCase();
  const yearNum = yearGroup.replace(/\D/g, '') || '3';
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const first = words[0].replace(/[^2-9A-Z]/g, '').replace(/[0O1IL]/g, '') || yearNum;
    const secondChar = words[1].replace(/[0O1IL]/g, '').charAt(0) || 'X';
    return `${first.slice(0, 2)}${secondChar}`.slice(0, 2);
  }
  const clean = trimmed.replace(/[^2-9A-Z]/g, '').replace(/[0O1IL]/g, '');
  if (clean.length >= 2) return clean.slice(0, 2);
  return `${yearNum}C`;
}

export function generateTypoProofCode(
  className: string,
  yearGroup: YearGroup,
  existingCodes: Set<string>
): string {
  const prefix = buildClassPrefix(className, yearGroup);
  for (let attempt = 0; attempt < 200; attempt++) {
    let suffix = '';
    for (let i = 0; i < 3; i++) {
      suffix += SAFE_CODE_CHARS[Math.floor(Math.random() * SAFE_CODE_CHARS.length)];
    }
    const candidate = `${prefix}-${suffix}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  let fallback = '';
  for (let i = 0; i < 4; i++) {
    fallback += SAFE_CODE_CHARS[Math.floor(Math.random() * SAFE_CODE_CHARS.length)];
  }
  return `${prefix}-${fallback}`;
}

export function getPreferredBritishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const isGb = (v: SpeechSynthesisVoice) =>
    v.lang.toLowerCase() === 'en-gb' || v.lang.toLowerCase().startsWith('en-gb');

  const neuralGb = voices.find(
    (v) => isGb(v) && /natural|neural|enhanced|premium|online/i.test(v.name)
  );
  if (neuralGb) return neuralGb;

  const exactGb = voices.find(
    (v) => isGb(v) && /google|libby|sonia|ryan|maisie|serena|kate|martha|arthur|daniel/i.test(v.name)
  );
  if (exactGb) return exactGb;

  const anyGb = voices.find((v) => isGb(v));
  if (anyGb) return anyGb;

  const neuralEn = voices.find(
    (v) => v.lang.toLowerCase().startsWith('en') && /natural|neural|enhanced|premium/i.test(v.name)
  );
  if (neuralEn) return neuralEn;

  const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return anyEn ?? null;
}

let globalSpeechRate = 0.96;

export function setGlobalSpeechRate(rate: number): void {
  if (Number.isFinite(rate) && rate >= 0.6 && rate <= 1.5) {
    globalSpeechRate = rate;
  }
}

export function getGlobalSpeechRate(): number {
  return globalSpeechRate;
}

export function speakBritishText(text: string, onEnd?: () => void): boolean {
  if (magicSoundFx.isMuted()) {
    onEnd?.();
    return false;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-GB';
    utterance.rate = globalSpeechRate;
    utterance.volume = magicSoundFx.getVolume();
    utterance.pitch = 1;
    const voice = getPreferredBritishVoice();
    if (voice) utterance.voice = voice;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function isVerifiedGreen(rating: RagRating | undefined, bestScorePct: number | undefined): boolean {
  return rating === 'green' && typeof bestScorePct === 'number' && bestScorePct >= 80;
}

export const TERM_MAX_MARK = 25;

export function getAttainmentBand(
  avgPct: number | null,
  exceedingCount = 0
): AttainmentBand {
  if (avgPct === null) return 'Unassessed';
  if (avgPct >= 85 || (avgPct >= 80 && exceedingCount > 0)) return 'Greater Depth';
  if (avgPct >= 60) return 'Expected';
  return 'Working Towards';
}

export function getAttainmentBandFromMark25(mark: number | null): AttainmentBand {
  if (mark === null) return 'Unassessed';
  if (mark >= 21) return 'Greater Depth';
  if (mark >= 15) return 'Expected';
  return 'Working Towards';
}

export function formatTermMark25(mark: number | null): string {
  if (mark === null) return '—';
  return Number.isInteger(mark) ? `${mark} / 25` : `${mark.toFixed(1)} / 25`;
}

/**
 * Computes a pupil's whole-term Computing mark out of 25 (100% practical & ongoing AfL — no written exams).
 * Uses teacher-entered direct mark override if present; otherwise derives an evidence-based mark out of 25
 * from ongoing practical moderation (up to 15 marks) and interactive lab checks (up to 10 marks).
 */
export function computePupilTermMarkOutOf25(params: {
  studentCode: string;
  term: string;
  units: Unit[];
  assessments: Assessment[];
  gameScores: GameScore[];
  teacherNotes: TeacherNote[];
  termMarkOverrides?: Record<string, number>;
}): {
  mark: number | null;
  isOverride: boolean;
  practicalComponent: number | null; // out of 15
  checksComponent: number | null; // out of 10
} {
  const { studentCode, term, units, assessments, gameScores, teacherNotes, termMarkOverrides } =
    params;

  if (term !== 'All Terms') {
    const overrideKey = `${studentCode}::${term}`;
    const overrideVal = termMarkOverrides?.[overrideKey];
    if (typeof overrideVal === 'number' && !Number.isNaN(overrideVal)) {
      const clamped = Math.max(0, Math.min(TERM_MAX_MARK, Math.round(overrideVal * 2) / 2));
      return {
        mark: clamped,
        isOverride: true,
        practicalComponent: Math.round(clamped * 0.6 * 2) / 2,
        checksComponent: Math.round((clamped - Math.round(clamped * 0.6 * 2) / 2) * 2) / 2,
      };
    }
  }

  const termUnits = units.filter(
    (u) => !u.isArchived && (term === 'All Terms' || u.term === term)
  );
  const termUnitIds = new Set(termUnits.map((u) => u.id));

  // Practical component (15 marks) from teacher practical moderation rubric + verified green evidence
  const notes = teacherNotes.filter(
    (n) => n.studentCode === studentCode && termUnitIds.has(n.unitId) && n.practicalLevel
  );
  const scores = gameScores.filter(
    (g) => g.studentCode === studentCode && termUnitIds.has(g.unitId)
  );
  const relevantAssessments = assessments.filter(
    (a) => a.studentCode === studentCode && termUnitIds.has(a.unitId) && !a.absent
  );

  if (notes.length === 0 && scores.length === 0 && relevantAssessments.length === 0) {
    return { mark: null, isOverride: false, practicalComponent: null, checksComponent: null };
  }

  const avgScorePct =
    scores.length > 0
      ? scores.reduce((sum, s) => sum + s.bestScorePct, 0) / scores.length
      : null;

  let practicalOutOf15: number;
  if (notes.length > 0) {
    const rubricPoints = notes.map((n) =>
      n.practicalLevel === 'mastery' ? 15 : n.practicalLevel === 'secure' ? 12 : 8.5
    );
    practicalOutOf15 =
      rubricPoints.reduce((a, b) => a + b, 0) / rubricPoints.length;
  } else if (avgScorePct !== null) {
    practicalOutOf15 = (avgScorePct / 100) * 15;
  } else {
    const greenRatio =
      relevantAssessments.filter((a) => a.currentRating === 'green').length /
      Math.max(1, relevantAssessments.length);
    const amberRatio =
      relevantAssessments.filter((a) => a.currentRating === 'amber').length /
      Math.max(1, relevantAssessments.length);
    // Unverified self-ratings alone cannot award full Mastery (cap at 12/15 practical)
    practicalOutOf15 = Math.min(12, Math.max(6, (greenRatio * 1 + amberRatio * 0.65) * 15));
  }

  let checksOutOf10: number;
  if (avgScorePct !== null) {
    const exceedingBonus = scores.some((s) => s.exceedingComplete) ? 0.5 : 0;
    checksOutOf10 = Math.min(10, (avgScorePct / 100) * 10 + exceedingBonus);
  } else {
    const rawChecks = (practicalOutOf15 / 15) * 10;
    checksOutOf10 = notes.length > 0 ? rawChecks : Math.min(8, rawChecks);
  }

  const roundedPractical = Math.round(practicalOutOf15 * 2) / 2;
  const roundedChecks = Math.round(checksOutOf10 * 2) / 2;
  const total = Math.max(0, Math.min(TERM_MAX_MARK, Math.round((roundedPractical + roundedChecks) * 2) / 2));

  return {
    mark: total,
    isOverride: false,
    practicalComponent: roundedPractical,
    checksComponent: roundedChecks,
  };
}

export function evaluateMisconception(
  lessonAssessments: Assessment[],
  score: GameScore | undefined
): MisconceptionStatus {
  if (!score || lessonAssessments.length === 0) {
    return { flagged: false, reason: null, label: '' };
  }
  if (lessonAssessments.some((a) => a.absent)) {
    return { flagged: false, reason: null, label: '' };
  }

  const greenCount = lessonAssessments.filter((a) => a.currentRating === 'green').length;
  const hasRed = lessonAssessments.some((a) => a.currentRating === 'red');
  const mostlyGreen = greenCount >= Math.ceil(lessonAssessments.length * 0.66);

  if (mostlyGreen && score.bestScorePct < 60) {
    return {
      flagged: true,
      reason: 'overconfident',
      label: `Rated Green (${greenCount}/${lessonAssessments.length}) but scored ${score.bestScorePct}%`,
    };
  }

  if (hasRed && score.bestScorePct >= 85) {
    return {
      flagged: true,
      reason: 'underconfident',
      label: `Rated Red despite scoring ${score.bestScorePct}% — reassure confidence`,
    };
  }

  return { flagged: false, reason: null, label: '' };
}

export function isLabMentor(lessonAssessments: Assessment[], score: GameScore | undefined): boolean {
  if (!score || !score.exceedingComplete || score.bestScorePct < 80) return false;
  if (lessonAssessments.length === 0 || lessonAssessments.some((a) => a.absent)) return false;
  return lessonAssessments.some((a) => a.currentRating === 'green' && a.verifiedGreen);
}

export function getConfidenceVsRealityFeedback(
  lessonAssessments: Assessment[],
  scorePct: number
): { tone: 'emerald' | 'amber' | 'rose' | 'indigo'; headline: string; body: string } {
  const greenCount = lessonAssessments.filter((a) => a.currentRating === 'green').length;
  const redCount = lessonAssessments.filter((a) => a.currentRating === 'red').length;
  const mostlyGreen = greenCount >= 2;

  if (mostlyGreen && scorePct >= 80) {
    return {
      tone: 'emerald',
      headline: `You rated Green and scored ${scorePct}% — Verified Mastery!`,
      body: 'Brilliant judgement: your confidence matches your computing skills. Your Green ratings now carry a Verified Gold Ring.',
    };
  }
  if (mostlyGreen && scorePct < 60) {
    return {
      tone: 'amber',
      headline: `You rated Green and scored ${scorePct}% — check the Quick Tip below and try again!`,
      body: 'A sneaky misconception caught you out. Read the Quick Tip scaffold, then replay the challenge to build Verified Green mastery.',
    };
  }
  if (mostlyGreen && scorePct >= 60 && scorePct < 80) {
    return {
      tone: 'amber',
      headline: `You rated Green and scored ${scorePct}% — nearly Verified!`,
      body: 'You are very close to 80%. Review any tricky explanations and have another go to earn your Verified Green Gold Ring.',
    };
  }
  if (redCount > 0 && scorePct >= 85) {
    return {
      tone: 'indigo',
      headline: `You rated Red, yet you scored ${scorePct}% — you know more than you think!`,
      body: 'Fantastic result! Consider updating your Red rating above to Amber or Green, and try the Exceeding Boss Challenge below.',
    };
  }
  if (scorePct >= 80) {
    return {
      tone: 'emerald',
      headline: `Strong score of ${scorePct}% — ready to level up to Green?`,
      body: 'Your mini-game score shows clear understanding. If you feel confident now, tap Green on your objectives above to earn a Verified Gold Ring.',
    };
  }
  return {
    tone: 'rose',
    headline: `Honest self-check — you scored ${scorePct}%.`,
    body: 'Well done for reflecting accurately. Use the Quick Tip below or raise a Silent Hand if you would like quiet help from your teacher.',
  };
}

export function isLessonAbsentForPupil(
  assessments: Assessment[],
  studentCode: string,
  lessonId: string
): boolean {
  return assessments.some(
    (a) => a.studentCode === studentCode && a.lessonId === lessonId && a.absent
  );
}

export function computePupilUnitMetrics(
  studentCode: string,
  unitId: string,
  lessons: Lesson[],
  assessments: Assessment[],
  gameScores: GameScore[]
): {
  unitLessons: Lesson[];
  unitAvgPct: number | null;
  exceedingCount: number;
  verifiedGreenCount: number;
  levelledUpCount: number;
  ragCounts: { red: number; amber: number; green: number; unrated: number };
  trend: TrendDirection;
  lessonScoreMap: Record<string, { score: GameScore | null; absent: boolean }>;
} {
  const unitLessons = lessons
    .filter((l) => l.unitId === unitId)
    .sort((a, b) => a.lessonNumber - b.lessonNumber);

  const lessonScoreMap: Record<string, { score: GameScore | null; absent: boolean }> = {};
  const validScores: number[] = [];
  let exceedingCount = 0;

  for (const lesson of unitLessons) {
    const absent = isLessonAbsentForPupil(assessments, studentCode, lesson.id);
    const score =
      gameScores.find((s) => s.studentCode === studentCode && s.lessonId === lesson.id) ?? null;
    lessonScoreMap[lesson.id] = { score, absent };
    if (!absent && score) {
      validScores.push(score.bestScorePct);
      if (score.exceedingComplete) exceedingCount += 1;
    }
  }

  const unitAvgPct =
    validScores.length > 0
      ? Math.round(validScores.reduce((acc, v) => acc + v, 0) / validScores.length)
      : null;

  let trend: TrendDirection = 'new';
  if (validScores.length >= 2) {
    const last = validScores[validScores.length - 1];
    const prev = validScores[validScores.length - 2];
    if (last - prev >= 8) trend = 'rising';
    else if (prev - last >= 8) trend = 'dipping';
    else trend = 'steady';
  } else if (validScores.length === 1) {
    trend = 'steady';
  }

  const unitAssessments = assessments.filter(
    (a) => a.studentCode === studentCode && a.unitId === unitId && !a.absent
  );
  const totalObjectiveSlots = unitLessons.reduce((sum, l) => sum + l.objectives.length, 0);
  const ragCounts = {
    red: unitAssessments.filter((a) => a.currentRating === 'red').length,
    amber: unitAssessments.filter((a) => a.currentRating === 'amber').length,
    green: unitAssessments.filter((a) => a.currentRating === 'green').length,
    unrated: Math.max(0, totalObjectiveSlots - unitAssessments.length),
  };

  const verifiedGreenCount = unitAssessments.filter((a) => a.verifiedGreen).length;
  const levelledUpCount = unitAssessments.filter(
    (a) => a.initialRating !== 'green' && a.currentRating === 'green'
  ).length;

  return {
    unitLessons,
    unitAvgPct,
    exceedingCount,
    verifiedGreenCount,
    levelledUpCount,
    ragCounts,
    trend,
    lessonScoreMap,
  };
}

export function computePupilTermAverage(
  studentCode: string,
  term: string,
  units: Unit[],
  assessments: Assessment[],
  gameScores: GameScore[]
): number | null {
  const termUnitIds = new Set(
    units.filter((u) => !u.isArchived && (term === 'All Terms' || u.term === term)).map((u) => u.id)
  );
  const relevantScores = gameScores.filter((s) => {
    if (s.studentCode !== studentCode) return false;
    if (!termUnitIds.has(s.unitId)) return false;
    return !isLessonAbsentForPupil(assessments, studentCode, s.lessonId);
  });

  if (relevantScores.length === 0) return null;
  return Math.round(
    relevantScores.reduce((acc, s) => acc + s.bestScorePct, 0) / relevantScores.length
  );
}

/**
 * Generates live Plenary Misconception Insights and a 2-minute whiteboard talking point
 * from the active class's live ratings, scores, and pupil exit reflections.
 */
export function buildPlenaryInsights(params: {
  classPupils: Student[];
  lesson: Lesson;
  assessments: Assessment[];
  gameScores: GameScore[];
}): PlenaryInsights {
  const { classPupils, lesson, assessments, gameScores } = params;
  const presentPupils = classPupils.filter(
    (p) => !isLessonAbsentForPupil(assessments, p.code, lesson.id)
  );

  let hardestObjective: PlenaryInsights['hardestObjective'] = null;
  let maxStruggleScore = -1;

  lesson.objectives.forEach((obj, idx) => {
    let redCount = 0;
    let amberCount = 0;
    let rated = 0;
    for (const p of presentPupils) {
      const rec = assessments.find(
        (a) => a.studentCode === p.code && a.objectiveId === obj.id && !a.absent
      );
      if (rec) {
        rated += 1;
        if (rec.currentRating === 'red') redCount += 1;
        if (rec.currentRating === 'amber') amberCount += 1;
      }
    }
    const struggleWeight = redCount * 2 + amberCount;
    const redAndAmberPct = rated > 0 ? Math.round(((redCount + amberCount) / rated) * 100) : 0;
    if (rated > 0 && struggleWeight > maxStruggleScore) {
      maxStruggleScore = struggleWeight;
      hardestObjective = {
        number: idx + 1,
        text: obj.text,
        redAndAmberPct,
        redCount,
        amberCount,
      };
    }
  });

  let overconfidentCount = 0;
  let underconfidentCount = 0;
  const firstScores: number[] = [];
  const bestScores: number[] = [];
  const reflections: PlenaryInsights['reflections'] = [];

  for (const p of presentPupils) {
    const pAssess = assessments.filter(
      (a) => a.studentCode === p.code && a.lessonId === lesson.id && !a.absent
    );
    const pScore = gameScores.find((s) => s.studentCode === p.code && s.lessonId === lesson.id);
    if (pScore) {
      firstScores.push(pScore.firstScorePct);
      bestScores.push(pScore.bestScorePct);
    }
    const mc = evaluateMisconception(pAssess, pScore);
    if (mc.reason === 'overconfident') overconfidentCount += 1;
    if (mc.reason === 'underconfident') underconfidentCount += 1;

    const ref = pAssess.find((a) => a.reflection.trim().length > 0)?.reflection.trim();
    if (ref) {
      reflections.push({ studentCode: p.code, displayName: p.displayName, text: ref });
    }
  }

  const averageFirstPct =
    firstScores.length > 0
      ? Math.round(firstScores.reduce((a, b) => a + b, 0) / firstScores.length)
      : null;
  const averageBestPct =
    bestScores.length > 0
      ? Math.round(bestScores.reduce((a, b) => a + b, 0) / bestScores.length)
      : null;

  let talkingPoint = `Revisit the Quick Tip together: “${lesson.quickTip}”`;
  if (overconfidentCount > 0 && hardestObjective) {
    talkingPoint = `Pause for 2 minutes on Objective ${(hardestObjective as { number: number }).number}: ${overconfidentCount} pupil${overconfidentCount === 1 ? ' felt' : 's felt'} Green but caught a misconception in the challenge. Model one live walkthrough using: “${lesson.quickTip}”`;
  } else if (hardestObjective && (hardestObjective as { redAndAmberPct: number }).redAndAmberPct >= 35) {
    talkingPoint = `Focus your 2-minute plenary on Objective ${(hardestObjective as { number: number }).number} (${(hardestObjective as { redAndAmberPct: number }).redAndAmberPct}% Red/Amber). Ask a Lab Mentor to explain their thinking aloud while you demonstrate the key step.`;
  } else if (averageBestPct !== null && averageBestPct >= 85) {
    talkingPoint = `Strong mastery across the lab (${averageBestPct}% class best average). Project the Exceeding Boss Challenge and invite two pupils to debate why the distractor answers fail.`;
  }

  return {
    hardestObjective,
    overconfidentCount,
    underconfidentCount,
    averageFirstPct,
    averageBestPct,
    reflections,
    talkingPoint,
  };
}

/**
 * Generates instant, balanced classroom pairings:
 * - Pairs verified Lab Mentors with peers who have Misconception Alerts or Amber/low scores.
 * - Places pupils with active Silent Hands or multiple Red ratings onto Mr. Mohammed Omar's Guided Table.
 */
export function buildSmartLabPairings(params: {
  classPupils: Student[];
  lesson: Lesson;
  assessments: Assessment[];
  gameScores: GameScore[];
}): SmartLabPairingPlan {
  const { classPupils, lesson, assessments, gameScores } = params;
  const mentors: Student[] = [];
  const needMentor: Array<{ student: Student; reason: string; priority: number }> = [];
  const guidedTable: Array<{ student: Student; reason: string }> = [];
  const independentStretch: Student[] = [];

  for (const pupil of classPupils) {
    const pAssess = assessments.filter(
      (a) => a.studentCode === pupil.code && a.lessonId === lesson.id
    );
    if (pAssess.some((a) => a.absent)) continue;

    const pScore = gameScores.find((s) => s.studentCode === pupil.code && s.lessonId === lesson.id);
    const hasSilentHand = pAssess.some((a) => a.needsHelp);
    const redCount = pAssess.filter((a) => a.currentRating === 'red').length;
    const mc = evaluateMisconception(pAssess, pScore);

    if (isLabMentor(pAssess, pScore)) {
      mentors.push(pupil);
    } else if (hasSilentHand || redCount >= 2 || (pScore && pScore.bestScorePct < 50 && redCount >= 1)) {
      guidedTable.push({
        student: pupil,
        reason: hasSilentHand
          ? 'Silent Hand raised — direct teacher check-in'
          : `${redCount} Red ratings — guided scaffold needed`,
      });
    } else if (mc.reason === 'overconfident') {
      needMentor.push({
        student: pupil,
        reason: `Misconception Alert (${pScore?.bestScorePct ?? 0}% after Green rating)`,
        priority: 1,
      });
    } else if (pScore && pScore.bestScorePct < 75) {
      needMentor.push({
        student: pupil,
        reason: `Consolidate lesson concept (${pScore.bestScorePct}% best score)`,
        priority: 2,
      });
    } else if (pAssess.some((a) => a.currentRating === 'amber' || a.currentRating === 'red')) {
      needMentor.push({
        student: pupil,
        reason: mc.reason === 'underconfident'
          ? `Boost confidence (${pScore?.bestScorePct ?? 0}% score despite Red rating)`
          : 'Working towards Verified Green',
        priority: 3,
      });
    } else {
      independentStretch.push(pupil);
    }
  }

  needMentor.sort((a, b) => a.priority - b.priority);

  const mentorPairs: SmartLabPairingPlan['mentorPairs'] = [];
  const remainingMentors = [...mentors];

  for (const target of needMentor) {
    const mentor = remainingMentors.shift();
    if (mentor) {
      mentorPairs.push({
        mentor,
        mentee: target.student,
        focusReason: target.reason,
      });
    } else {
      guidedTable.push({
        student: target.student,
        reason: target.reason,
      });
    }
  }

  // Unpaired mentors join independent stretch / Boss Challenge extension
  independentStretch.unshift(...remainingMentors);

  return { mentorPairs, guidedTable, independentStretch };
}

export function generateBritishReportComment(params: {
  student: Student;
  unit: Unit;
  unitAvgPct: number | null;
  termAvgPct: number | null;
  ragCounts: { red: number; amber: number; green: number; unrated: number };
  verifiedGreenCount: number;
  levelledUpCount: number;
  exceedingCount: number;
  teacherNote?: TeacherNote;
}): string {
  const {
    student,
    unit,
    unitAvgPct,
    termAvgPct,
    ragCounts,
    verifiedGreenCount,
    levelledUpCount,
    exceedingCount,
    teacherNote,
  } = params;

  const firstName = student.displayName.split(' ')[0];
  const avg = unitAvgPct ?? termAvgPct;

  let sentence1 = '';
  if (avg !== null && avg >= 85) {
    sentence1 = `${firstName} has demonstrated secure and confident understanding throughout ${unit.title}, achieving an impressive unit average of ${avg}% with ${verifiedGreenCount} Verified Green objective${verifiedGreenCount === 1 ? '' : 's'}.`;
  } else if (avg !== null && avg >= 65) {
    sentence1 = `${firstName} has made steady, encouraging progress across ${unit.title}, achieving a unit average of ${avg}% and showing growing accuracy in self-assessment.`;
  } else if (avg !== null) {
    sentence1 = `${firstName} has worked with determination during ${unit.title} (unit average ${avg}%), using classroom scaffolds and self-reflection to identify areas requiring further practice.`;
  } else {
    sentence1 = `${firstName} has engaged thoughtfully with ${unit.title} and is developing confidence in reflecting on each computing objective.`;
  }

  const secondParts: string[] = [];
  if (exceedingCount > 0) {
    secondParts.push(
      `they also completed ${exceedingCount} Exceeding Boss Challenge${exceedingCount === 1 ? '' : 's'}, demonstrating readiness to support peers as a Lab Mentor`
    );
  } else if (levelledUpCount > 0) {
    secondParts.push(
      `pleasingly, they levelled up ${levelledUpCount} earlier objective${levelledUpCount === 1 ? '' : 's'} to Green after revisiting key concepts`
    );
  } else if (ragCounts.red > 0) {
    secondParts.push(
      `next steps will focus on revisiting core vocabulary and debugging routines with guided support`
    );
  } else {
    secondParts.push(
      `to stretch their learning further next term, they should continue explaining why algorithms succeed or need debugging`
    );
  }

  let sentence2 = '';
  if (teacherNote && teacherNote.note.trim().length > 0) {
    const cleanNote = teacherNote.note.trim().replace(/\.$/, '');
    sentence2 = `In class observations, ${cleanNote.charAt(0).toLowerCase()}${cleanNote.slice(1)}; ${secondParts[0]}.`;
  } else {
    const cap = secondParts[0].charAt(0).toUpperCase() + secondParts[0].slice(1);
    sentence2 = `${cap}.`;
  }

  let practicalSentence = '';
  if (teacherNote?.practicalLevel === 'mastery') {
    practicalSentence =
      ' Practical work moderation (continuous lab assessment, no written exams): Mastery — built, tested, and debugged their digital artefact independently with Greater Depth precision.';
  } else if (teacherNote?.practicalLevel === 'secure') {
    practicalSentence =
      ' Practical work moderation (continuous lab assessment, no written exams): Secure — created and tested their digital artefact accurately against unit success criteria.';
  } else if (teacherNote?.practicalLevel === 'emerging') {
    practicalSentence =
      ' Practical work moderation (continuous lab assessment, no written exams): Emerging — developing practical build confidence with structured step-by-step scaffolding.';
  }

  return `${sentence1} ${sentence2}${practicalSentence}`;
}

export function formatPracticalRubricLabel(
  level?: 'emerging' | 'secure' | 'mastery' | null
): string {
  if (level === 'mastery') return 'Mastery';
  if (level === 'secure') return 'Secure';
  if (level === 'emerging') return 'Emerging';
  return 'Not Moderated';
}

export function getPupilFirstName(student: Pick<Student, 'firstName' | 'displayName'>): string {
  if (student.firstName && student.firstName.trim().length > 0) {
    return student.firstName.trim();
  }
  return student.displayName.trim().split(/\s+/)[0] || student.displayName;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const str = /^[=+\-@\t\r]/.test(raw.trimStart()) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(str) || str !== raw) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseRosterCsv(
  rawCsv: string
): {
  rows: Array<{
    firstName: string;
    lastName: string;
    lastInitial: string;
    className: string;
    yearGroup: YearGroup;
    customCode?: string;
    admissionNumber?: string;
    upn?: string;
  }>;
  errors: string[];
} {
  const cleanedRaw = rawCsv.replace(/^\uFEFF/, '');
  const lines = cleanedRaw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  const rows: Array<{
    firstName: string;
    lastName: string;
    lastInitial: string;
    className: string;
    yearGroup: YearGroup;
    customCode?: string;
    admissionNumber?: string;
    upn?: string;
  }> = [];
  const errors: string[] = [];
  const validYears: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

  lines.forEach((line, idx) => {
    const delimiter = line.includes('\t') ? '\t' : line.includes(';') && !line.includes(',') ? ';' : ',';
    const cols = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (idx === 0 && /first\s*name|pupil/i.test(cols[0]) && /class|form/i.test(cols[2] ?? '')) {
      return;
    }
    if (cols.length < 4) {
      errors.push(`Line ${idx + 1}: Expected at least 4 columns (FirstName, LastName, Class, YearGroup, optional Code, AdNo, UPN).`);
      return;
    }
    const [firstName, rawLast, className, rawYear, rawCode, rawAdNo, rawUpn] = cols;
    const cleanLast = rawLast.trim().replace(/\.$/, '');
    const cleanInitial = cleanLast.toUpperCase().slice(0, 1);
    const matchedYear = validYears.find(
      (y) => y.toLowerCase() === rawYear.toLowerCase() || y.replace(/\D/g, '') === rawYear.replace(/\D/g, '')
    );

    if (!firstName || !cleanLast || !className || !matchedYear) {
      errors.push(`Line ${idx + 1}: Check name, surname, class, or year group ("${rawYear}").`);
      return;
    }

    const cleanedCode = rawCode ? sanitiseLoginCode(rawCode) : '';
    const cleanedAdNo = rawAdNo ? rawAdNo.trim() : '';
    const cleanedUpn = rawUpn ? rawUpn.trim().toUpperCase() : '';

    rows.push({
      firstName: firstName.trim(),
      lastName: cleanLast,
      lastInitial: cleanInitial,
      className: className.trim(),
      yearGroup: matchedYear,
      ...(cleanedCode ? { customCode: cleanedCode } : {}),
      ...(cleanedAdNo ? { admissionNumber: cleanedAdNo } : {}),
      ...(cleanedUpn ? { upn: cleanedUpn } : {}),
    });
  });

  return { rows, errors };
}

export function parseResourceLinksCsv(
  rawCsv: string
): {
  rows: Array<{
    lessonId: string;
    title: string;
    url: string;
    kind: 'slides' | 'worksheet' | 'video' | 'interactive' | 'other';
    note?: string;
  }>;
  errors: string[];
} {
  const cleanedRaw = rawCsv.replace(/^\uFEFF/, '');
  const lines = cleanedRaw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  const rows: Array<{
    lessonId: string;
    title: string;
    url: string;
    kind: 'slides' | 'worksheet' | 'video' | 'interactive' | 'other';
    note?: string;
  }> = [];
  const errors: string[] = [];
  const validKinds = new Set(['slides', 'worksheet', 'video', 'interactive', 'other']);

  lines.forEach((line, idx) => {
    const delimiter = line.includes('\t') ? '\t' : line.includes(';') && !line.includes(',') ? ';' : ',';
    const cols = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (idx === 0 && /lesson/i.test(cols[0]) && /title/i.test(cols[1] ?? '')) {
      return;
    }
    if (cols.length < 3) {
      errors.push(`Line ${idx + 1}: Expected LessonID, Title, URL (optional Kind, Note).`);
      return;
    }
    const [lessonId, title, url, rawKind, note] = cols;
    const kindLower = (rawKind || 'other').toLowerCase();
    const kind = (validKinds.has(kindLower) ? kindLower : 'other') as
      | 'slides'
      | 'worksheet'
      | 'video'
      | 'interactive'
      | 'other';
    if (!lessonId || !title || !/^https?:\/\//i.test(url)) {
      errors.push(`Line ${idx + 1}: Requires valid LessonID, Title, and http(s) URL.`);
      return;
    }
    rows.push({
      lessonId,
      title,
      url,
      kind,
      ...(note ? { note } : {}),
    });
  });

  return { rows, errors };
}

export function validateUnitImportJson(raw: string): {
  valid: boolean;
  bundle?: ImportUnitBundle;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      valid: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse.'}`,
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Root value must be a JSON object containing "unit" and "lessons".' };
  }

  const obj = parsed as Record<string, unknown>;
  const unit = obj.unit as Record<string, unknown> | undefined;
  const lessons = obj.lessons as unknown[] | undefined;

  if (!unit || typeof unit !== 'object') {
    return { valid: false, error: 'Missing "unit" object.' };
  }
  if (typeof unit.title !== 'string' || !unit.title.trim()) {
    return { valid: false, error: 'unit.title must be a non-empty string.' };
  }
  const validYears: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
  if (typeof unit.yearGroup !== 'string' || !validYears.includes(unit.yearGroup as YearGroup)) {
    return { valid: false, error: 'unit.yearGroup must be one of: Year 3, Year 4, Year 5, Year 6.' };
  }
  if (typeof unit.term !== 'string' || !unit.term.trim()) {
    return { valid: false, error: 'unit.term must be a non-empty string (e.g. "Term 2").' };
  }
  if (!Array.isArray(unit.wordWall)) {
    return { valid: false, error: 'unit.wordWall must be an array of { term, definition }.' };
  }

  if (!Array.isArray(lessons) || lessons.length === 0) {
    return { valid: false, error: '"lessons" must be a non-empty array.' };
  }

  for (let i = 0; i < lessons.length; i++) {
    const l = lessons[i] as Record<string, unknown>;
    if (!l || typeof l !== 'object') {
      return { valid: false, error: `Lesson ${i + 1} is not a valid object.` };
    }
    if (typeof l.title !== 'string' || !l.title.trim()) {
      return { valid: false, error: `Lesson ${i + 1} is missing a title.` };
    }
    if (!Array.isArray(l.objectives) || l.objectives.length === 0) {
      return { valid: false, error: `Lesson ${i + 1} ("${l.title}") needs at least one objective.` };
    }
    if (
      l.gameType !== 'quiz' &&
      l.gameType !== 'match' &&
      l.gameType !== 'bug' &&
      l.gameType !== 'sequence'
    ) {
      return {
        valid: false,
        error: `Lesson ${i + 1} gameType must be "quiz", "match", "bug", or "sequence".`,
      };
    }
    if (!Array.isArray(l.gameData) || l.gameData.length === 0) {
      return { valid: false, error: `Lesson ${i + 1} needs non-empty gameData items.` };
    }
    const exc = l.exceedingChallenge as Record<string, unknown> | undefined;
    if (!exc || typeof exc.prompt !== 'string' || !Array.isArray(exc.options) || exc.options.length < 2) {
      return {
        valid: false,
        error: `Lesson ${i + 1} requires a valid exceedingChallenge with prompt and at least 2 options.`,
      };
    }
  }

  return { valid: true, bundle: parsed as ImportUnitBundle };
}

export function isQuizQuestion(item: unknown): item is QuizQuestion {
  return Boolean(item && typeof item === 'object' && 'options' in item && 'correctIndex' in item);
}

export function isMatchPair(item: unknown): item is MatchPair {
  return Boolean(item && typeof item === 'object' && 'left' in item && 'right' in item);
}

export function isBugQuestion(item: unknown): item is BugQuestion {
  return Boolean(item && typeof item === 'object' && 'codeLines' in item && 'bugLineIndex' in item);
}

export function isSequenceQuestion(item: unknown): item is SequenceQuestion {
  return Boolean(item && typeof item === 'object' && 'steps' in item && Array.isArray((item as SequenceQuestion).steps));
}

export function getGameTypeLabel(gameType: Lesson['gameType']): string {
  switch (gameType) {
    case 'quiz':
      return 'Lightning Quiz';
    case 'match':
      return 'Match-Up Challenge';
    case 'bug':
      return 'Spot the Bug';
    case 'sequence':
      return 'Sequence Builder';
  }
}

const KEYWORD_STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'your',
  'into',
  'using',
  'make',
  'tool',
  'data',
  'code',
  'block',
]);

/**
 * Returns only the vocabulary items from a unit's wordWall that directly relate to
 * the current lesson (matching title, objectives, homePack, teachingAids, quickTip,
 * and lesson game items), falling back to a small deterministic lesson-number slice
 * when no literal term matches exist.
 */
export function getLessonKeyWords(unit: Unit, lesson: Lesson): WordWallItem[] {
  const wall = unit.wordWall ?? [];
  if (wall.length === 0) return [];

  const primaryCorpus = [
    lesson.title,
    lesson.learningObjective,
    ...lesson.objectives.map((o) => o.text),
    lesson.quickTip,
  ]
    .join(' ')
    .toLowerCase();

  const gameStrings: string[] = [];
  for (const item of lesson.gameData ?? []) {
    if (isQuizQuestion(item)) {
      gameStrings.push(item.prompt, item.explanation, ...(item.options ?? []));
    } else if (isMatchPair(item)) {
      gameStrings.push(item.left, item.right);
    } else if (isBugQuestion(item)) {
      gameStrings.push(item.prompt, item.explanation, ...(item.codeLines ?? []));
    } else if (isSequenceQuestion(item)) {
      gameStrings.push(item.prompt, item.explanation, ...(item.steps ?? []));
    }
  }

  const secondaryCorpus = [
    lesson.homePack?.bigIdea ?? '',
    ...(lesson.homePack?.stepByStep ?? []),
    lesson.homePack?.workedExample?.title ?? '',
    lesson.homePack?.workedExample?.walkthrough ?? '',
    lesson.homePack?.workedExample?.takeaway ?? '',
    lesson.homePack?.tryAtHome?.title ?? '',
    lesson.homePack?.tryAtHome?.instructions ?? '',
    lesson.teachingAids?.liveDemoScript ?? '',
    lesson.teachingAids?.plenaryQuestion ?? '',
    ...(lesson.teachingAids?.commonMisconceptions ?? []).map(
      (m) => `${m.misconception} ${m.quickFix}`
    ),
    lesson.exceedingChallenge?.prompt ?? '',
    lesson.exceedingChallenge?.explanation ?? '',
    ...gameStrings,
  ]
    .join(' ')
    .toLowerCase();

  const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const scored = wall.map((item, index) => {
    const cleanTerm = item.term.toLowerCase().replace(/\([^)]*\)/g, '').trim();
    const parts = cleanTerm
      .split(/[\s/\-–—]+/)
      .map((p) => p.replace(/[^a-z0-9]/g, ''))
      .filter((p) => p.length >= 3 && !KEYWORD_STOP_WORDS.has(p));

    let score = 0;

    if (cleanTerm.length >= 3) {
      const exactRe = new RegExp(`\\b${escapeRegex(cleanTerm)}s?\\b`, 'i');
      if (exactRe.test(primaryCorpus)) score += 10;
      if (exactRe.test(secondaryCorpus)) score += 6;
    }

    for (const token of parts) {
      const tokenRe = new RegExp(`\\b${escapeRegex(token)}[a-z]{0,3}\\b`, 'i');
      if (tokenRe.test(primaryCorpus)) score += 4;
      else if (tokenRe.test(secondaryCorpus)) score += 2;
    }

    return { item, index, score };
  });

  const matched = scored
    .filter((entry) => entry.score >= 4)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 5)
    .map((entry) => entry.item);

  if (matched.length >= 2) {
    return matched;
  }

  const weakMatched = scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 4)
    .map((entry) => entry.item);

  if (weakMatched.length > 0) {
    return weakMatched;
  }

  // Deterministic lesson-scoped slice (2-3 terms) if a custom lesson has no text overlap
  const sliceSize = Math.min(3, Math.max(2, Math.ceil(wall.length / 6)));
  const start = ((Math.max(1, lesson.lessonNumber) - 1) * sliceSize) % wall.length;
  const fallback: WordWallItem[] = [];
  for (let i = 0; i < Math.min(sliceSize, wall.length); i += 1) {
    fallback.push(wall[(start + i) % wall.length]);
  }
  return fallback;
}
