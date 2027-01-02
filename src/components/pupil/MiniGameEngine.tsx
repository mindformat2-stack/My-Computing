import {
  ArrowDown,
  ArrowUp,
  Award,
  Bug,
  Check,
  CheckCircle2,
  Diamond,
  Flame,
  HelpCircle,
  Lightbulb,
  Link2,
  ListOrdered,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService } from '../../services/dataService';
import type {
  Assessment,
  BugQuestion,
  GameScore,
  Lesson,
  MatchPair,
  QuizQuestion,
  SequenceQuestion,
  Student,
  Unit,
} from '../../types/afl';
import {
  getConfidenceVsRealityFeedback,
  isBugQuestion,
  isMatchPair,
  isQuizQuestion,
  isSequenceQuestion,
} from '../../utils/aflHelpers';
import { recordPupilAutoSaveEvent } from '../../utils/pupilAutoSaveState';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import { dispatchCompanionCheer } from '../../utils/companionPrefs';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { ModalDialog } from '../shared/ModalDialog';
import { CelebrationBurst } from '../shared/MotionPrimitives';
import { announceToScreenReader } from '../shared/ScreenReaderAnnouncer';
import { SpeechButton } from '../shared/SpeechButton';
import { ComputingSprint } from './ComputingSprint';
import { VisualCodePreview } from './VisualCodePreview';

interface MiniGameEngineProps {
  student: Student;
  unit: Unit;
  unitLessons: Lesson[];
  lesson: Lesson;
  lessonAssessments: Assessment[];
  existingScore: GameScore | undefined;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Ensures jumbled Sequence Builder steps never start already solved!
 */
function shuffleDeranged(steps: string[]): string[] {
  if (steps.length <= 1) return [...steps];
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = shuffleArray(steps);
    if (candidate.some((val, idx) => val !== steps[idx])) {
      return candidate;
    }
  }
  return [...steps.slice(1), steps[0]];
}

/**
 * Shuffles multiple-choice options and remaps the correct answer index so
 * pupils cannot guess by fixed option position (e.g., always picking Option A).
 */
function shuffleOptionsWithAnswer(
  options: string[],
  correctIndex: number,
  avoidCorrectIndex?: number
): { options: string[]; correctIndex: number } {
  const shuf = shuffleQuestionOptions(options, correctIndex, avoidCorrectIndex);
  return { options: shuf.options, correctIndex: shuf.correctIndex };
}

type ArcadeSoundExtras = {
  playArcadeCombo?: (streak: number) => void;
  playArcadeVictory?: () => void;
};

function playArcadeComboCue(streak: number): void {
  const sfx = magicSoundFx as typeof magicSoundFx & ArcadeSoundExtras;
  if (typeof sfx.playArcadeCombo === 'function') {
    sfx.playArcadeCombo(streak);
  } else {
    magicSoundFx.playComboRise(streak);
  }
}

function playArcadeVictoryCue(): void {
  const sfx = magicSoundFx as typeof magicSoundFx & ArcadeSoundExtras;
  if (typeof sfx.playArcadeVictory === 'function') {
    sfx.playArcadeVictory();
  } else {
    magicSoundFx.playVictoryFanfare();
  }
}

interface FloatingXpItem {
  id: number;
  text: string;
}

export function MiniGameEngine({
  student,
  unit,
  unitLessons,
  lesson,
  lessonAssessments,
  existingScore,
}: MiniGameEngineProps) {
  const [isPlaying, setIsPlaying] = useState(!existingScore);
  const [lastAttemptScore, setLastAttemptScore] = useState<number | null>(
    existingScore ? existingScore.bestScorePct : null
  );
  const [playNonce, setPlayNonce] = useState(0);
  const [consecutiveMisses, setConsecutiveMisses] = useState(0);
  const [comboStreak, setComboStreak] = useState(0);
  const [peakStreak, setPeakStreak] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [xpPopups, setXpPopups] = useState<FloatingXpItem[]>([]);
  const xpPopupIdRef = useRef(1);
  const [inlineScaffoldOpen, setInlineScaffoldOpen] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [scorePopupOpen, setScorePopupOpen] = useState(false);
  const [popupScore, setPopupScore] = useState(0);
  const [animatedScore, setAnimatedScore] = useState(0);
  const [burstKey, setBurstKey] = useState(0);

  const comboMultiplier = Math.min(5, Math.max(1, comboStreak));

  const pushXpPopup = (text: string) => {
    const id = xpPopupIdRef.current++;
    setXpPopups((prev) => [...prev.slice(-3), { id, text }]);
    window.setTimeout(() => {
      setXpPopups((prev) => prev.filter((item) => item.id !== id));
    }, 900);
  };

  const handlePositiveMove = () => {
    setConsecutiveMisses(0);
    setComboStreak((prev) => {
      const next = prev + 1;
      const mult = Math.min(5, Math.max(1, next));
      setPeakStreak((p) => Math.max(p, next));
      const xpGain = 20 * mult;
      setSessionXp((xp) => xp + xpGain);
      pushXpPopup(`+${xpGain} XP${mult > 1 ? ` · ×${mult}` : ''}`);
      playArcadeComboCue(mult);
      return next;
    });
  };

  const handleMissedMove = () => {
    setConsecutiveMisses((c) => c + 1);
    setComboStreak(0);
    magicSoundFx.playGentleMiss();
  };

  // Exceeding Boss Challenge state
  const [bossSelected, setBossSelected] = useState<number | null>(null);
  const [bossSubmitted, setBossSubmitted] = useState(false);

  // Memoise filtered datasets so child runners never receive unstable references
  const quizQuestions = useMemo(
    () => lesson.gameData.filter(isQuizQuestion),
    [lesson.gameData]
  );
  const matchPairs = useMemo(
    () => lesson.gameData.filter(isMatchPair),
    [lesson.gameData]
  );
  const bugQuestions = useMemo(
    () => lesson.gameData.filter(isBugQuestion),
    [lesson.gameData]
  );
  const sequenceQuestions = useMemo(
    () => lesson.gameData.filter(isSequenceQuestion),
    [lesson.gameData]
  );

  // Reset playing state when lesson changes
  useEffect(() => {
    setIsPlaying(!existingScore);
    setLastAttemptScore(existingScore ? existingScore.bestScorePct : null);
    setBossSelected(null);
    setBossSubmitted(false);
    setConsecutiveMisses(0);
    setComboStreak(0);
    setPeakStreak(0);
    setSessionXp(0);
    setXpPopups([]);
    setInlineScaffoldOpen(false);
    setLiveAnnouncement('');
    setScorePopupOpen(false);
    setPlayNonce((n) => n + 1);
  }, [lesson.id]);

  // Animate big percentage number inside the celebratory score popup modal
  useEffect(() => {
    if (!scorePopupOpen) return;
    const target = Math.max(0, Math.min(100, Math.round(popupScore)));
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedScore(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 680;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedScore(Math.round(target * eased));
      if (progress < 1) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    setAnimatedScore(0);
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [scorePopupOpen, popupScore]);

  const handleFinishGame = (scorePct: number) => {
    const cleanScore = Math.max(0, Math.min(100, Math.round(scorePct)));
    dataService.recordGameScore({
      studentCode: student.code,
      className: student.className,
      unitId: unit.id,
      term: unit.term,
      lessonId: lesson.id,
      scorePct: cleanScore,
    });
    recordPupilAutoSaveEvent({
      studentCode: student.code,
      lessonId: lesson.id,
      action: 'quiz-answer',
      stage: 5,
    });
    if (cleanScore >= 60) {
      dataService.recordGamifiedCorrectAnswer(student.code, {
        activityKey: cleanScore >= 80 ? `minigame_mastery_${lesson.id}` : `minigame_pass_${lesson.id}`,
        bonusCoins: cleanScore >= 80 ? 25 : 15,
        bonusGems: cleanScore >= 90 ? 2 : 0,
      });
      playArcadeVictoryCue();
      dispatchCompanionCheer({
        kind: cleanScore >= 80 ? 'green' : 'xp',
        message: cleanScore >= 80 ? `Brilliance! ${cleanScore}% Mastery!` : `Well done! ${cleanScore}% scored!`,
      });
    } else {
      magicSoundFx.playTryAgain();
    }
    setLastAttemptScore(cleanScore);
    setPopupScore(cleanScore);
    setBurstKey((k) => k + 1);
    setScorePopupOpen(true);
    setIsPlaying(false);
    setLiveAnnouncement(`Challenge complete. Score: ${cleanScore} percent.`);
  };

  const handleReplay = () => {
    setScorePopupOpen(false);
    setConsecutiveMisses(0);
    setComboStreak(0);
    setPeakStreak(0);
    setSessionXp(0);
    setXpPopups([]);
    setInlineScaffoldOpen(false);
    setLiveAnnouncement('Restarting challenge.');
    setPlayNonce((n) => n + 1);
    setIsPlaying(true);
  };

  const effectiveBestScore = existingScore?.bestScorePct ?? lastAttemptScore ?? 0;
  const hasRedRating = lessonAssessments.some((a) => a.currentRating === 'red');
  const showQuickTip = hasRedRating || (existingScore !== undefined && effectiveBestScore < 60);
  // Aligned with Verified Green (80%+) and Greater Depth rubric (80%+ with Exceeding Challenge)
  const bossUnlocked = existingScore !== undefined && existingScore.bestScorePct >= 80;
  const exceedingComplete = Boolean(existingScore?.exceedingComplete);

  // Shuffle Boss Challenge options once per lesson so the right answer is not locked to Option A
  const shuffledBoss = useMemo(
    () =>
      shuffleOptionsWithAnswer(
        lesson.exceedingChallenge.options,
        lesson.exceedingChallenge.correctIndex
      ),
    [lesson.id, lesson.exceedingChallenge]
  );

  const feedback =
    existingScore !== undefined
      ? getConfidenceVsRealityFeedback(lessonAssessments, lastAttemptScore ?? existingScore.bestScorePct)
      : null;

  const gameMeta = {
    quiz: {
      label: 'Lightning Quiz',
      icon: Zap,
      subtitle: 'Answer each question and read the instant explanation.',
    },
    match: {
      label: 'Match-Up Challenge',
      icon: Link2,
      subtitle: 'Select one item on the left, then click its matching pair on the right.',
    },
    bug: {
      label: 'Spot the Bug',
      icon: Bug,
      subtitle: 'Click the exact buggy line in the code, then explain why it fails.',
    },
    sequence: {
      label: 'Sequence Builder',
      icon: ListOrdered,
      subtitle: 'Arrange the computing steps into exact logical order, then run & trace.',
    },
  }[lesson.gameType];

  const GameIcon = gameMeta.icon;

  const handleBossSubmit = () => {
    if (bossSelected === null) return;
    setBossSubmitted(true);
    if (bossSelected === shuffledBoss.correctIndex) {
      dataService.completeExceedingChallenge(student.code, lesson.id);
      if (!exceedingComplete) {
        dataService.recordGamifiedCorrectAnswer(student.code, {
          activityKey: `boss_${lesson.id}`,
          bonusCoins: 20,
          bonusGems: 3,
        });
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Mini-game surface */}
      <div className="studio-card relative overflow-hidden rounded-2xl border-2 border-blue-900/35 dark:border-blue-900/70 bg-white/95 dark:bg-slate-900/95 p-5 sm:p-7 backdrop-blur-xl shadow-[0_14px_36px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_36px_rgba(2,6,23,0.55)]">
        {/* Floating XP / Combo Popups */}
        {xpPopups.length > 0 && (
          <div className="pointer-events-none absolute right-5 top-5 z-30 flex flex-col items-end gap-1.5" aria-hidden="true">
            {xpPopups.map((item) => (
              <span
                key={item.id}
                className="animate-bounce motion-reduce:animate-none rounded-full border border-amber-300 bg-amber-500 px-3 py-1 font-mono text-xs font-black text-slate-950 shadow-md"
              >
                {item.text}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 dark:border-slate-700/80 pb-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-900 text-white shadow-sm ring-2 ring-amber-500/40">
              <GameIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>Step 2 · Prove Your Green</span>
                <span aria-hidden="true">·</span>
                <span className="text-blue-900 dark:text-amber-300 font-semibold">{gameMeta.label}</span>
              </div>
              <h3 className="mt-0.5 font-display text-xl font-bold text-slate-900 dark:text-white">
                {lesson.title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{gameMeta.subtitle}</p>
            </div>
          </div>

          {/* Non-button Supreme Liquid Glass Telemetry Readouts */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-900/25 dark:border-blue-900/60 bg-slate-900 px-3.5 py-2 text-right text-xs text-slate-200 shadow-sm">
            <div className="pointer-events-none select-none flex items-center gap-1.5 rounded-lg bg-amber-500 px-2.5 py-1 text-slate-950">
              <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono font-black tabular-nums">×{comboMultiplier}</span>
            </div>
            <div className="pointer-events-none select-none">
              <div className="text-xs font-semibold text-slate-300">Session XP</div>
              <div className="font-mono text-sm font-extrabold text-emerald-300 tabular-nums">
                +{sessionXp}
              </div>
            </div>
            {existingScore && (
              <>
                <div className="h-7 w-px bg-white/15" aria-hidden="true" />
                <div className="pointer-events-none select-none">
                  <div className="text-xs font-semibold text-slate-300">First</div>
                  <div className="font-mono text-sm font-bold text-white tabular-nums">
                    {existingScore.firstScorePct}%
                  </div>
                </div>
                <div className="h-7 w-px bg-white/15" aria-hidden="true" />
                <div className="pointer-events-none select-none">
                  <div className="text-xs font-semibold text-slate-300">Best</div>
                  <div className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                    {existingScore.bestScorePct}%
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Visual Computing Preview Stage (Logo / Scratch / Spreadsheet / Network) */}
        {lesson.visualPreview && (
          <div className="mt-5">
            <VisualCodePreview preview={lesson.visualPreview} />
          </div>
        )}

        <div className="mt-6">
          <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {liveAnnouncement}
          </div>
          {isPlaying && consecutiveMisses >= 2 && (lesson.quickTip || lesson.homePack?.workedExample) && (
            <div className="mb-4 rounded-xl border border-amber-300 dark:border-amber-600/80 bg-amber-50/90 dark:bg-amber-950/55 px-4 py-3 text-xs text-amber-950 dark:text-amber-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <Lightbulb className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0" />
                  Tricky question? Open the Quick Tip &amp; Worked Example!
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setInlineScaffoldOpen((prev) => !prev);
                    setLiveAnnouncement(
                      inlineScaffoldOpen ? 'Quick tip hidden.' : `Quick tip: ${lesson.quickTip}`
                    );
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-400 dark:border-amber-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  {inlineScaffoldOpen ? 'Hide Quick Tip' : 'Show Quick Tip / Worked Example'}
                </button>
              </div>
              {inlineScaffoldOpen && (
                <div className="mt-2.5 space-y-1.5 border-t border-amber-200 dark:border-amber-700/60 pt-2.5 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
                  {lesson.quickTip && (
                    <p>
                      <strong>Quick Tip:</strong> {lesson.quickTip}
                    </p>
                  )}
                  {lesson.homePack?.workedExample && (
                    <div className="space-y-0.5">
                      <p>
                        <strong>Worked Example — {lesson.homePack.workedExample.title}:</strong>{' '}
                        {lesson.homePack.workedExample.walkthrough}
                      </p>
                      {lesson.homePack.workedExample.takeaway && (
                        <p className="font-semibold text-amber-900">
                          Key takeaway: {lesson.homePack.workedExample.takeaway}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {isPlaying ? (
            <>
              {lesson.gameType === 'quiz' && (
                <LightningQuizRunner
                  key={`quiz-${lesson.id}-${playNonce}`}
                  questions={quizQuestions}
                  onComplete={handleFinishGame}
                  onQuestionCorrect={() => {
                    handlePositiveMove();
                    setLiveAnnouncement('Correct answer! Well done.');
                  }}
                  onQuestionMissed={(missedQ) => {
                    handleMissedMove();
                    setLiveAnnouncement(`Not quite right. ${missedQ.explanation}`);
                    const mixed = shuffleOptionsWithAnswer(missedQ.options, missedQ.correctIndex);
                    dataService.recordBugJournalEntry({
                      studentCode: student.code,
                      unitId: unit.id,
                      lessonId: lesson.id,
                      lessonTitle: lesson.title,
                      questionPrompt: missedQ.prompt,
                      options: mixed.options,
                      correctIndex: mixed.correctIndex,
                      explanation: missedQ.explanation,
                    });
                  }}
                />
              )}
              {lesson.gameType === 'match' && (
                <MatchUpRunner
                  key={`match-${lesson.id}-${playNonce}`}
                  pairs={matchPairs}
                  onComplete={handleFinishGame}
                  onPairMatched={(pair) => {
                    handlePositiveMove();
                    setLiveAnnouncement(`Matched ${pair.left} correctly!`);
                  }}
                  onPairMissed={(missedPair, allPairs) => {
                    handleMissedMove();
                    setLiveAnnouncement(
                      `Not a match for ${missedPair.left}. Check its key words and try again.`
                    );
                    const distractors = allPairs
                      .filter((p) => p.id !== missedPair.id)
                      .map((p) => p.right)
                      .slice(0, 3);
                    if (distractors.length === 0) return;
                    const mixed = shuffleOptionsWithAnswer(
                      [missedPair.right, ...distractors],
                      0
                    );
                    dataService.recordBugJournalEntry({
                      studentCode: student.code,
                      unitId: unit.id,
                      lessonId: lesson.id,
                      lessonTitle: lesson.title,
                      questionPrompt: `Match check: What does "${missedPair.left}" mean?`,
                      options: mixed.options,
                      correctIndex: mixed.correctIndex,
                      explanation: `${missedPair.left} matches: ${missedPair.right}`,
                    });
                  }}
                />
              )}
              {lesson.gameType === 'bug' && (
                <SpotTheBugRunner
                  key={`bug-${lesson.id}-${playNonce}`}
                  questions={bugQuestions}
                  onComplete={handleFinishGame}
                  onBugSolved={() => {
                    handlePositiveMove();
                    setLiveAnnouncement('Bug spotted and explained correctly!');
                  }}
                  onBugMissed={(missedBug) => {
                    handleMissedMove();
                    setLiveAnnouncement(`Check the code carefully. ${missedBug.explanation}`);
                    const mixed = shuffleOptionsWithAnswer(
                      missedBug.reasonOptions,
                      missedBug.correctReasonIndex
                    );
                    dataService.recordBugJournalEntry({
                      studentCode: student.code,
                      unitId: unit.id,
                      lessonId: lesson.id,
                      lessonTitle: lesson.title,
                      questionPrompt: `Debug: ${missedBug.prompt}`,
                      options: mixed.options,
                      correctIndex: mixed.correctIndex,
                      explanation: missedBug.explanation,
                    });
                  }}
                />
              )}
              {lesson.gameType === 'sequence' && (
                <SequenceBuilderRunner
                  key={`seq-${lesson.id}-${playNonce}`}
                  questions={sequenceQuestions}
                  onComplete={handleFinishGame}
                  onSequenceSolved={() => {
                    handlePositiveMove();
                    setLiveAnnouncement('Perfect sequence! Well done.');
                  }}
                  onSequenceMissed={(missedSeq) => {
                    handleMissedMove();
                    setLiveAnnouncement(`Not in the right order yet. ${missedSeq.explanation}`);
                    if (missedSeq.steps.length < 2) return;
                    const stepChoices = missedSeq.steps.slice(0, 4);
                    const mixed = shuffleOptionsWithAnswer(stepChoices, 0);
                    dataService.recordBugJournalEntry({
                      studentCode: student.code,
                      unitId: unit.id,
                      lessonId: lesson.id,
                      lessonTitle: lesson.title,
                      questionPrompt: `Sequence check: Which step runs FIRST for "${missedSeq.prompt}"?`,
                      options: mixed.options,
                      correctIndex: mixed.correctIndex,
                      explanation: `Correct order: ${missedSeq.steps.join(' → ')}. ${missedSeq.explanation}`,
                    });
                  }}
                />
              )}
            </>
          ) : (
            <div className="space-y-5">
              {/* Confidence vs Reality Feedback Banner */}
              {feedback && (
                <div
                  className={`rounded-xl border p-5 ${
                    feedback.tone === 'emerald'
                      ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/55'
                      : feedback.tone === 'amber'
                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/55'
                        : feedback.tone === 'indigo'
                          ? 'border-blue-200 dark:border-blue-700 bg-strand-systems-tint/70 dark:bg-blue-950/55'
                          : 'border-red-300 dark:border-red-700 bg-strand-media-tint/80 dark:bg-red-950/55'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Award
                          className={`h-5 w-5 shrink-0 ${
                            feedback.tone === 'emerald'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : feedback.tone === 'amber'
                                ? 'text-amber-800 dark:text-amber-300'
                                : feedback.tone === 'indigo'
                                  ? 'text-strand-systems-deep dark:text-blue-300'
                                  : 'text-strand-media-deep dark:text-red-300'
                          }`}
                        />
                        <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                          {feedback.headline}
                        </h4>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{feedback.body}</p>
                    </div>

                    <button
                      type="button"
                      onClick={handleReplay}
                      className="studio-btn-secondary whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Replay to Beat Best
                    </button>
                  </div>

                  {existingScore && (
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/80 pt-3 text-xs text-slate-600 tabular-nums">
                      <span>
                        Latest Score:{' '}
                        <strong className="font-mono text-slate-900">
                          {lastAttemptScore ?? existingScore.bestScorePct}%
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        First Diagnostic Score (Locked):{' '}
                        <strong className="font-mono text-slate-900">
                          {existingScore.firstScorePct}%
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Attempts: <strong className="font-mono text-slate-900">{existingScore.attempts}</strong>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Adaptive Quick Tip Scaffold Card (score < 60% or any Red rating) */}
      {showQuickTip && (
        <div className="studio-card lesson-frame-marigold bg-strand-data/8 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/30 text-amber-900">
                <Lightbulb className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-display text-sm font-bold text-amber-950">
                  Quick Tip Scaffold
                </h4>
                <p className="mt-1 text-sm leading-relaxed text-amber-900">
                  {lesson.quickTip}
                </p>
              </div>
            </div>
            <SpeechButton text={`Quick Tip. ${lesson.quickTip}`} label="Read quick tip aloud" />
          </div>
        </div>
      )}

      {/* Adaptive Exceeding Boss Challenge (Royal Violet / Indigo Accent — unlocked at >= 85%) */}
      {bossUnlocked && (
        <div className="studio-card lesson-frame-cobalt overflow-hidden">
          <div className="exceeding-gradient px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-blue-200 backdrop-blur-xs">
                  <Diamond className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-blue-100">
                    <span>Unlocked at 80%+</span>
                    <span aria-hidden="true">·</span>
                    <span>Exceeding Boss Challenge</span>
                  </div>
                  <h4 className="font-display text-lg font-bold text-white">
                    {exceedingComplete
                      ? 'Diamond Badge Earned!'
                      : 'Prove Deeper Mastery for a Diamond Badge'}
                  </h4>
                </div>
              </div>
              <SpeechButton
                text={`Exceeding Boss Challenge. ${lesson.exceedingChallenge.prompt}`}
                label="Read Boss Challenge aloud"
              />
            </div>
          </div>

          <div className="p-6">
            {exceedingComplete ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-strand-systems-tint/70 p-4">
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-5 w-5 text-strand-systems-deep shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Outstanding computational thinking — Exceeding Diamond logged!
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                      {lesson.exceedingChallenge.explanation}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-base font-medium leading-relaxed text-slate-900 break-words [overflow-wrap:anywhere]">
                  {lesson.exceedingChallenge.prompt}
                </p>

                <div className="space-y-2.5">
                  {shuffledBoss.options.map((opt, idx) => {
                    const isSelected = bossSelected === idx;
                    const isCorrect = idx === shuffledBoss.correctIndex;
                    let style =
                      'border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-slate-50';
                    if (bossSubmitted && isCorrect && isSelected) {
                      style = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                    } else if (bossSubmitted && isSelected && !isCorrect) {
                      style = 'border-red-400 bg-strand-media-tint text-strand-media-deep';
                    } else if (isSelected) {
                      style = 'border-strand-systems-deep bg-strand-systems-tint/80 text-strand-systems-deep ring-2 ring-strand-systems/20';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={bossSubmitted && bossSelected === shuffledBoss.correctIndex}
                        onClick={() => {
                          setBossSelected(idx);
                          if (bossSubmitted) setBossSubmitted(false);
                        }}
                        className={`flex w-full min-w-0 items-start gap-3 rounded-xl border px-3.5 sm:px-4 py-3 text-left text-sm whitespace-normal transition-all duration-150 active:scale-[0.99] ${style}`}
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="min-w-0 flex-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {bossSubmitted && bossSelected !== shuffledBoss.correctIndex && (
                  <div className="rounded-xl border border-red-300 bg-strand-media-tint px-4 py-3 text-sm text-strand-media-deep break-words">
                    Not quite yet — think carefully about what each instruction actually does and try another option!
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={bossSelected === null}
                    onClick={handleBossSubmit}
                    className="inline-flex items-center gap-2 rounded-xl exceeding-gradient px-5 py-2.5 text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 transition-all"
                  >
                    <Sparkles className="h-4 w-4" />
                    Submit Boss Answer
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Optional Post-Diagnostic 60-Second Computing Sprint */}
      {existingScore && !isPlaying && (
        <ComputingSprint student={student} unit={unit} unitLessons={unitLessons} />
      )}

      {/* Celebratory End-of-Lesson Score Pop-up Modal */}
      {(() => {
        const starsEarned = popupScore >= 90 ? 3 : popupScore >= 70 ? 2 : popupScore >= 40 ? 1 : 0;
        const coinsEarned = popupScore >= 80 ? 25 : popupScore >= 60 ? 15 : 0;
        const gemsEarned = popupScore >= 90 ? 2 : 0;
        const tierLabel =
          popupScore >= 80
            ? 'Mastery Champion!'
            : popupScore >= 60
              ? 'Great Progress!'
              : 'Keep Practising!';
        const tierSub =
          popupScore >= 80
            ? 'Brilliant work — you unlocked the Greater Depth Boss Challenge!'
            : popupScore >= 60
              ? 'Solid Computing thinking! Replay anytime to push your score into Mastery (80%+).'
              : 'Good effort! Check the Quick Tip Scaffold and have another go to beat your score.';
        const accentRing =
          popupScore >= 80
            ? 'from-emerald-500 via-emerald-500 to-blue-600'
            : popupScore >= 60
              ? 'from-amber-400 via-orange-500 to-red-500'
              : 'from-blue-500 via-blue-500 to-blue-500';

        return (
          <ModalDialog
            open={scorePopupOpen}
            onClose={() => setScorePopupOpen(false)}
            title={tierLabel}
            subtitle={`${lesson.title} · ${gameMeta.label}`}
            maxWidthClass="max-w-md"
            bodyClassName="relative p-6 overflow-hidden"
            headerAccent={
              <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${accentRing} text-white shadow-sm`}>
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </span>
            }
          >
            {popupScore >= 60 && <CelebrationBurst triggerKey={burstKey} particleCount={28} />}
            <div className="relative z-10 flex flex-col items-center text-center space-y-5">
              {/* Glowing Score Ring */}
              <div className={`relative flex h-36 w-36 items-center justify-center rounded-full bg-gradient-to-br ${accentRing} p-2 shadow-lg`}>
                <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white dark:bg-slate-900">
                  <span className="font-display text-5xl font-black tracking-tight text-slate-950 dark:text-white tabular-nums">
                    {animatedScore}%
                  </span>
                  <span className="font-mono text-xs font-extrabold text-slate-500 dark:text-slate-300">
                    Your Score
                  </span>
                </div>
              </div>

              {/* 3 Star Rating */}
              <div className="flex items-center justify-center gap-2.5" aria-label={`${starsEarned} out of 3 stars`}>
                {[1, 2, 3].map((idx) => {
                  const earned = idx <= starsEarned;
                  return (
                    <span
                      key={idx}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 transition-transform ${
                        earned
                          ? 'scale-105 border-amber-500 bg-amber-400 text-slate-950 shadow-sm'
                          : 'border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800'
                      }`}
                    >
                      <Star
                        className="h-6 w-6"
                        fill={earned ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    </span>
                  );
                })}
              </div>

              <p className="text-sm sm:text-base font-medium leading-relaxed text-ink-primary max-w-sm">
                {tierSub}
              </p>

              {/* Rewards Summary Pills */}
              <div className="grid w-full grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-2.5">
                  <div className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300">Best</div>
                  <div className="font-display text-lg font-extrabold text-ink-primary tabular-nums">
                    {Math.max(existingScore?.bestScorePct ?? 0, popupScore)}%
                  </div>
                </div>
                <div className="rounded-xl border border-amber-500 bg-amber-500 px-2.5 py-2.5 text-slate-950">
                  <div className="font-mono text-xs font-bold text-slate-950">Peak Streak</div>
                  <div className="font-display text-lg font-black text-slate-950 tabular-nums">
                    ×{Math.min(5, Math.max(1, peakStreak))}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/60 px-2.5 py-2.5">
                  <div className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-300">Session XP</div>
                  <div className="font-display text-lg font-extrabold text-emerald-950 dark:text-emerald-100 tabular-nums">
                    +{sessionXp}
                  </div>
                </div>
                <div className="rounded-xl border border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-950/60 px-2.5 py-2.5">
                  <div className="font-mono text-xs font-bold text-blue-800 dark:text-blue-300">Coins / Gems</div>
                  <div className="font-display text-lg font-extrabold text-blue-950 dark:text-blue-100 tabular-nums">
                    +{coinsEarned}{gemsEarned > 0 ? ` · ${gemsEarned}◆` : ''}
                  </div>
                </div>
              </div>

              {/* Symmetric 48px Tactile Actions */}
              <div className="grid w-full grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleReplay}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-slate-300 border-b-4 border-b-slate-400 bg-white dark:border-slate-600 dark:border-b-slate-950 dark:bg-slate-800 px-4 text-sm font-extrabold text-slate-900 dark:text-white hover:border-blue-900 active:translate-y-[1px] active:border-b-2 transition-all"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Try Again</span>
                </button>
                <button
                  type="button"
                  data-autofocus
                  onClick={() => setScorePopupOpen(false)}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-blue-900 border-b-4 border-b-slate-900 bg-blue-900 px-4 text-sm font-extrabold text-white hover:bg-blue-800 active:translate-y-[1px] active:border-b-2 transition-all"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Continue</span>
                </button>
              </div>
            </div>
          </ModalDialog>
        );
      })()}
    </div>
  );
}

// ============================================================================
// PROGRESSIVE HINT TOGGLE (Non-punitive scaffold for KS2 pupils)
// ============================================================================
function ProgressiveHint({ hint }: { hint?: string }) {
  const [open, setOpen] = useState(false);
  if (!hint) return null;

  return (
    <div>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-600/80 bg-amber-50 dark:bg-amber-950/60 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/70 transition-colors"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          Need a Hint?
        </button>
      ) : (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 dark:border-amber-600/80 bg-amber-50/90 dark:bg-amber-950/60 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-100">
          <Lightbulb className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
          <span>
            <strong>Hint:</strong> {hint}
          </span>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MODE 1: LIGHTNING QUIZ
// ============================================================================
function LightningQuizRunner({
  questions,
  onComplete,
  onQuestionCorrect,
  onQuestionMissed,
}: {
  questions: QuizQuestion[];
  onComplete: (scorePct: number) => void;
  onQuestionCorrect?: () => void;
  onQuestionMissed?: (q: QuizQuestion) => void;
}) {
  // Shuffle each question's answer options with anti-streak distribution so correct choices vary across A–D
  const [shuffledQuestions] = useState<QuizQuestion[]>(() => {
    let lastCorrect: number | undefined;
    return questions.map((q) => {
      const mixed = shuffleOptionsWithAnswer(q.options, q.correctIndex, lastCorrect);
      lastCorrect = mixed.correctIndex;
      return { ...q, options: mixed.options, correctIndex: mixed.correctIndex };
    });
  });
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [autoAdvancePending, setAutoAdvancePending] = useState(false);

  const total = shuffledQuestions.length;
  const answeredCount = Object.keys(answers).length;
  const furthestReachable = Math.min(total - 1, answeredCount);
  const selected = answers[index] ?? null;
  const answered = selected !== null;

  // Automatically move to the next question ~1.8s after answering the current frontier question
  useEffect(() => {
    if (!autoAdvancePending) return;
    const timer = window.setTimeout(() => {
      setAutoAdvancePending(false);
      if (index + 1 >= total) {
        const right = shuffledQuestions.reduce(
          (acc, q, idx) => acc + (answers[idx] === q.correctIndex ? 1 : 0),
          0
        );
        onComplete(Math.round((right / Math.max(1, total)) * 100));
      } else {
        setIndex((i) => Math.min(total - 1, i + 1));
      }
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [autoAdvancePending, index, total, answers, shuffledQuestions, onComplete]);

  if (total === 0) {
    return (
      <div className="surface-elevated rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-strand-systems-tint dark:bg-blue-950/60 text-strand-systems dark:text-blue-300">
          <Sparkles className="h-5 w-5" />
        </div>
        <p className="font-display text-sm font-extrabold text-ink-primary">
          Quiz Questions Coming Soon
        </p>
        <p className="text-xs sm:text-sm text-ink-secondary">
          No quiz questions have been added to this lesson yet. Try exploring the worked example or another practice mode!
        </p>
      </div>
    );
  }

  const current = shuffledQuestions[index];
  const isCorrect = selected === current.correctIndex;
  const progressPct = Math.round((answeredCount / total) * 100);

  const handleChoose = (optIdx: number) => {
    if (answered) return;
    setAnswers((prev) => ({ ...prev, [index]: optIdx }));
    if (optIdx !== current.correctIndex) {
      announceToScreenReader(`Not quite right. ${current.explanation}`, 'polite');
      onQuestionMissed?.(current);
    } else {
      announceToScreenReader(`Correct answer! ${current.explanation}`, 'polite');
      onQuestionCorrect?.();
      setAutoAdvancePending(true);
    }
  };

  const handleGoPrev = () => {
    if (index <= 0) return;
    setAutoAdvancePending(false);
    setIndex((i) => i - 1);
  };

  const handleGoNext = () => {
    setAutoAdvancePending(false);
    if (index + 1 >= total) {
      if (answeredCount < total) return;
      const right = shuffledQuestions.reduce(
        (acc, q, idx) => acc + (answers[idx] === q.correctIndex ? 1 : 0),
        0
      );
      onComplete(Math.round((right / total) * 100));
    } else if (index < furthestReachable) {
      setIndex((i) => i + 1);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-600 tabular-nums">
          <span>
            Question {index + 1} of {total}
          </span>
          <span>
            {answeredCount}/{total} answered ({progressPct}%)
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-strand-systems transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Question Step Dots — Jump Back & Forward to Any Answered Question */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {shuffledQuestions.map((q, qIdx) => {
            const ans = answers[qIdx];
            const isAns = ans !== undefined;
            const isRight = isAns && ans === q.correctIndex;
            const canJump = qIdx <= furthestReachable;
            const isActive = qIdx === index;
            return (
              <button
                key={q.id}
                type="button"
                disabled={!canJump}
                onClick={() => {
                  setAutoAdvancePending(false);
                  setIndex(qIdx);
                }}
                aria-label={`Go to question ${qIdx + 1}`}
                className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border-2 px-2 font-mono text-xs font-extrabold transition-all ${
                  isActive
                    ? 'border-strand-systems bg-strand-systems text-white shadow-xs scale-105'
                    : isAns
                      ? isRight
                        ? 'border-strand-programming bg-emerald-50 text-strand-programming-deep hover:bg-emerald-100'
                        : 'border-strand-media bg-strand-media-tint text-strand-media-deep hover:bg-strand-media-tint'
                      : canJump
                        ? 'border-slate-300 bg-white text-slate-700 hover:border-strand-systems'
                        : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isAns ? (isRight ? '✓' : '✗') : qIdx + 1}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <h4 className="min-w-0 flex-1 font-display text-base font-bold leading-snug text-slate-900 sm:text-lg break-words [overflow-wrap:anywhere]">
          {current.prompt}
        </h4>
        <SpeechButton
          text={`${current.prompt}. ${current.options.map((o, i) => `Option ${String.fromCharCode(65 + i)}: ${o}`).join('. ')}`}
          label="Read question aloud"
        />
      </div>

      {!answered && <ProgressiveHint key={current.id} hint={current.hint} />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {current.options.map((option, optIdx) => {
          let cls =
            'border-slate-400 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-strand-systems dark:hover:border-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/60 hover:shadow-sm';
          if (answered) {
            if (optIdx === current.correctIndex) {
              cls = 'border-emerald-600 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/75 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500/25';
            } else if (optIdx === selected) {
              cls = 'border-red-500 dark:border-red-500 bg-strand-media-tint dark:bg-red-950/75 text-strand-media-deep dark:text-red-100 ring-2 ring-red-400/20';
            } else {
              cls = 'border-slate-300 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-800/60 text-slate-400 dark:text-slate-400';
            }
          }

          return (
            <button
              key={optIdx}
              type="button"
              disabled={answered}
              onClick={() => handleChoose(optIdx)}
              className={`flex w-full min-w-0 items-start gap-3 rounded-xl border-2 px-3.5 sm:px-4 py-3.5 text-left text-sm font-semibold whitespace-normal transition-all duration-150 active:scale-[0.99] ${cls}`}
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-current font-mono text-xs font-bold">
                {String.fromCharCode(65 + optIdx)}
              </span>
              <span className="min-w-0 flex-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                {option}
              </span>
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 p-4 ${
            isCorrect ? 'border-emerald-500 bg-emerald-50' : 'border-red-400 bg-strand-media-tint'
          }`}
        >
          <div className="flex min-w-0 items-start gap-3 max-w-2xl">
            {isCorrect ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            ) : (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-strand-media-deep" />
            )}
            <div className="min-w-0 flex-1 text-sm break-words [overflow-wrap:anywhere]">
              <p className={`font-extrabold ${isCorrect ? 'text-emerald-900' : 'text-strand-media-deep'}`}>
                {isCorrect ? 'Right answer! Well done!' : 'Not quite right — here is why:'}
              </p>
              <p className="mt-0.5 leading-relaxed text-slate-700">{current.explanation}</p>
              {autoAdvancePending && (
                <p className="mt-1.5 font-mono text-xs font-bold text-strand-systems">
                  {index + 1 >= total
                    ? 'Moving to your score automatically…'
                    : 'Moving to the next question automatically… (or tap Previous to review)'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Back & Forward Question Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3">
        <button
          type="button"
          disabled={index === 0}
          onClick={handleGoPrev}
          className="studio-btn-secondary text-xs px-4 py-2 disabled:opacity-40"
        >
          ← Previous Question
        </button>

        <div className="flex items-center gap-2">
          {index < furthestReachable ? (
            <button
              type="button"
              onClick={handleGoNext}
              className="studio-btn-primary text-xs px-4 py-2"
            >
              Next Question →
            </button>
          ) : answered && index + 1 >= total ? (
            <button
              type="button"
              onClick={handleGoNext}
              className="studio-btn-primary text-xs px-5 py-2"
            >
              See My Score →
            </button>
          ) : (
            <span className="text-xs font-semibold text-slate-400">
              Choose an answer above to continue
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODE 2: MATCH-UP CHALLENGE (Shuffled ONCE on mount, rock-solid stable order!)
// ============================================================================
function MatchUpRunner({
  pairs,
  onComplete,
  onPairMatched,
  onPairMissed,
}: {
  pairs: MatchPair[];
  onComplete: (scorePct: number) => void;
  onPairMatched?: (pair: MatchPair) => void;
  onPairMissed?: (pair: MatchPair, allPairs: MatchPair[]) => void;
}) {
  const [shuffledRight] = useState<MatchPair[]>(() => shuffleArray(pairs));
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(() => new Set());
  const [wrongFlash, setWrongFlash] = useState<{
    leftId: string;
    rightId: string;
    leftLabel: string;
    clue: string;
  } | null>(null);
  const [attempts, setAttempts] = useState(0);

  if (pairs.length === 0) {
    return (
      <div className="surface-elevated rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-strand-programming-tint dark:bg-emerald-950/60 text-strand-programming dark:text-emerald-300">
          <Sparkles className="h-5 w-5" />
        </div>
        <p className="font-display text-sm font-extrabold text-ink-primary">
          No Matching Pairs Yet
        </p>
        <p className="text-xs sm:text-sm text-ink-secondary">
          No matching pairs have been added to this lesson yet. Switch to Quick Check Quiz or Vocabulary Flashcards to practise!
        </p>
      </div>
    );
  }

  const handleRightClick = (rightPairId: string) => {
    if (!selectedLeftId || matchedIds.has(rightPairId)) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (selectedLeftId === rightPairId) {
      const matchedPair = pairs.find((p) => p.id === rightPairId);
      const nextMatched = new Set(matchedIds);
      nextMatched.add(rightPairId);
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setWrongFlash(null);
      if (matchedPair) {
        announceToScreenReader(`Matched ${matchedPair.left} correctly!`, 'polite');
        onPairMatched?.(matchedPair);
      }

      if (nextMatched.size === pairs.length) {
        const accuracy = Math.min(100, Math.round((pairs.length / nextAttempts) * 100));
        window.setTimeout(() => onComplete(accuracy), 350);
      }
    } else {
      const missedPair = pairs.find((p) => p.id === selectedLeftId);
      const wrongRightPair = pairs.find((p) => p.id === rightPairId);
      if (missedPair) {
        onPairMissed?.(missedPair, pairs);
      }
      const hintWords = (missedPair?.right ?? '')
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 3)
        .join(' ');
      const clue = missedPair
        ? `"${missedPair.left}" does not match "${wrongRightPair?.right?.slice(0, 48) ?? 'that meaning'}". Look for a meaning connected to "${hintWords || missedPair.left.slice(0, 12)}…"`
        : 'Check the wording carefully and try another pair!';
      announceToScreenReader(`Not a match. ${clue}`, 'polite');
      setWrongFlash({
        leftId: selectedLeftId,
        rightId: rightPairId,
        leftLabel: missedPair?.left ?? 'this term',
        clue,
      });
      window.setTimeout(() => {
        setWrongFlash(null);
      }, 3200);
    }
  };

  const currentAccuracy =
    attempts > 0 ? Math.min(100, Math.round((matchedIds.size / attempts) * 100)) : 100;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100/70 px-4 py-2.5 text-xs font-medium text-slate-600 tabular-nums">
        <span>
          Matched <strong className="font-mono text-slate-900">{matchedIds.size}</strong> of{' '}
          <strong className="font-mono text-slate-900">{pairs.length}</strong> pairs
        </span>
        <span>
          Accuracy: <strong className="font-mono text-strand-systems-deep">{currentAccuracy}%</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-500">1. Choose a block or term</div>
          {pairs.map((pair) => {
            const isMatched = matchedIds.has(pair.id);
            const isSelected = selectedLeftId === pair.id;
            const isWrong = wrongFlash?.leftId === pair.id;

            let cls =
              'border-slate-400 bg-slate-50 text-slate-900 hover:border-strand-systems-deep hover:bg-strand-systems-tint/70 hover:shadow-xs';
            if (isMatched) {
              cls = 'border-emerald-500 bg-emerald-50 text-emerald-900';
            } else if (isWrong) {
              cls = 'border-red-500 bg-strand-media-tint text-strand-media-deep';
            } else if (isSelected) {
              cls = 'border-strand-systems-deep bg-strand-systems-tint text-strand-systems-deep ring-2 ring-strand-systems-deep/20';
            }

            return (
              <div key={pair.id} className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  disabled={isMatched}
                  onClick={() => setSelectedLeftId(pair.id)}
                  className={`flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border-2 px-3.5 sm:px-4 py-3 text-left font-mono text-sm font-bold whitespace-normal transition-all duration-150 active:scale-[0.99] ${cls}`}
                >
                  <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{pair.left}</span>
                  {isMatched && <Check className="h-4 w-4 text-emerald-600 shrink-0" />}
                </button>
                <SpeechButton text={pair.left} label={`Read ${pair.left}`} />
              </div>
            );
          })}
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-500">2. Click its matching meaning</div>
          {shuffledRight.map((pair) => {
            const isMatched = matchedIds.has(pair.id);
            const isWrong = wrongFlash?.rightId === pair.id;

            let cls = selectedLeftId
              ? 'border-slate-400 bg-slate-50 text-slate-900 hover:border-strand-systems-deep hover:bg-strand-systems-tint/70 hover:shadow-xs'
              : 'border-slate-300 bg-slate-100 text-slate-600';
            if (isMatched) {
              cls = 'border-emerald-500 bg-emerald-50 text-emerald-900';
            } else if (isWrong) {
              cls = 'border-red-500 bg-strand-media-tint text-strand-media-deep';
            }

            return (
              <div key={pair.id} className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  disabled={isMatched || !selectedLeftId}
                  onClick={() => handleRightClick(pair.id)}
                  className={`flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border-2 px-3.5 sm:px-4 py-3 text-left text-sm font-medium whitespace-normal transition-all duration-150 active:scale-[0.99] ${cls}`}
                >
                  <span className="min-w-0 flex-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                    {pair.right}
                  </span>
                  {isMatched && <Check className="h-4 w-4 text-emerald-600 shrink-0" />}
                </button>
                <SpeechButton text={pair.right} label="Read definition" />
              </div>
            );
          })}
        </div>
      </div>

      {wrongFlash && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-strand-media-tint px-4 py-3 text-sm font-medium text-strand-media-deep"
        >
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5 text-strand-media-deep" />
          <div>
            <p className="font-bold">Not a match for {wrongFlash.leftLabel} — try another meaning!</p>
            <p className="mt-0.5 text-xs leading-relaxed opacity-90">{wrongFlash.clue}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MODE 3: SPOT THE BUG
// ============================================================================
function SpotTheBugRunner({
  questions,
  onComplete,
  onBugSolved,
  onBugMissed,
}: {
  questions: BugQuestion[];
  onComplete: (scorePct: number) => void;
  onBugSolved?: () => void;
  onBugMissed?: (missed: BugQuestion) => void;
}) {
  // Shuffle reason options with anti-streak distribution so the correct explanation is never predictably Option A
  const [shuffledBugs] = useState<BugQuestion[]>(() => {
    let lastCorrect: number | undefined;
    return questions.map((q) => {
      const mixed = shuffleOptionsWithAnswer(q.reasonOptions, q.correctReasonIndex, lastCorrect);
      lastCorrect = mixed.correctIndex;
      return {
        ...q,
        reasonOptions: mixed.options,
        correctReasonIndex: mixed.correctIndex,
      };
    });
  });
  const [index, setIndex] = useState(0);
  const [draftLine, setDraftLine] = useState<number | null>(null);
  const [draftReason, setDraftReason] = useState<number | null>(null);
  const [submissions, setSubmissions] = useState<
    Record<number, { line: number; reason: number; pts: number }>
  >({});
  const [autoAdvancePending, setAutoAdvancePending] = useState(false);

  const total = shuffledBugs.length;
  const submittedCount = Object.keys(submissions).length;
  const furthestReachable = Math.min(total - 1, submittedCount);

  useEffect(() => {
    if (!autoAdvancePending) return;
    const timer = window.setTimeout(() => {
      setAutoAdvancePending(false);
      if (index + 1 >= total) {
        const earned = Object.values(submissions).reduce((sum, s) => sum + s.pts, 0);
        onComplete(Math.round((earned / Math.max(1, total)) * 100));
      } else {
        setIndex((i) => Math.min(total - 1, i + 1));
        setDraftLine(null);
        setDraftReason(null);
      }
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [autoAdvancePending, index, total, submissions, onComplete]);

  if (total === 0) {
    return (
      <div className="surface-elevated rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-strand-data-tint dark:bg-amber-950/60 text-strand-data-deep dark:text-amber-300">
          <Sparkles className="h-5 w-5" />
        </div>
        <p className="font-display text-sm font-extrabold text-ink-primary">
          All Bugs Cleared
        </p>
        <p className="text-xs sm:text-sm text-ink-secondary">
          No debugging challenges have been added to this lesson yet. Try the interactive lab or quiz challenge!
        </p>
      </div>
    );
  }

  const current = shuffledBugs[index];
  const saved = submissions[index] ?? null;
  const submitted = saved !== null;
  const selectedLine = saved ? saved.line : draftLine;
  const selectedReason = saved ? saved.reason : draftReason;
  const progressPct = Math.round((submittedCount / total) * 100);

  const handleSubmitBug = () => {
    if (draftLine === null || draftReason === null || submitted) return;
    let pts = 0;
    if (draftLine === current.bugLineIndex) pts += 0.5;
    if (draftReason === current.correctReasonIndex) pts += 0.5;
    setSubmissions((prev) => ({
      ...prev,
      [index]: { line: draftLine, reason: draftReason, pts },
    }));
    if (pts < 1) {
      onBugMissed?.(current);
    } else {
      onBugSolved?.();
      setAutoAdvancePending(true);
    }
  };

  const handleGoPrev = () => {
    if (index <= 0) return;
    setAutoAdvancePending(false);
    setIndex((i) => i - 1);
  };

  const handleNext = () => {
    setAutoAdvancePending(false);
    if (index + 1 >= total) {
      if (submittedCount < total) return;
      const earned = Object.values(submissions).reduce((sum, s) => sum + s.pts, 0);
      onComplete(Math.round((earned / total) * 100));
    } else if (index < furthestReachable) {
      setIndex((i) => i + 1);
      setDraftLine(null);
      setDraftReason(null);
    }
  };

  const fullyCorrect =
    submitted &&
    selectedLine === current.bugLineIndex &&
    selectedReason === current.correctReasonIndex;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 tabular-nums">
          <span>
            Debug Challenge {index + 1} of {total}
          </span>
          <span>{progressPct}% complete</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-strand-systems transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <h4 className="min-w-0 flex-1 font-display text-base font-bold leading-snug text-slate-900 break-words [overflow-wrap:anywhere]">
          {current.prompt}
        </h4>
        <SpeechButton text={current.prompt} label="Read debugging prompt aloud" />
      </div>

      {!submitted && <ProgressiveHint key={current.id} hint={current.hint} />}

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 text-slate-100 shadow-sm">
        <div className="border-b border-slate-800 px-4 py-2.5 text-xs font-medium text-slate-400">
          Step 1 — Click the line containing the bug
        </div>
        <div className="divide-y divide-slate-800/80">
          {current.codeLines.map((line, lineIdx) => {
            const isPicked = selectedLine === lineIdx;
            const isActualBug = lineIdx === current.bugLineIndex;

            let rowCls = 'hover:bg-slate-800/80 text-slate-100';
            if (submitted) {
              if (isActualBug) {
                rowCls = 'bg-emerald-950/90 text-emerald-200';
              } else if (isPicked && !isActualBug) {
                rowCls = 'bg-[#4A1208]/90 text-red-200';
              }
            } else if (isPicked) {
              rowCls = 'bg-strand-systems text-white';
            }

            return (
              <button
                key={lineIdx}
                type="button"
                disabled={submitted}
                onClick={() => setDraftLine(lineIdx)}
                className={`flex w-full min-w-0 items-start gap-3 sm:gap-4 px-3 sm:px-4 py-3 text-left font-mono text-xs sm:text-sm tracking-wide whitespace-normal transition-colors ${rowCls}`}
              >
                <span className="w-6 shrink-0 text-right text-xs text-slate-400 tabular-nums pt-0.5">
                  {lineIdx + 1}
                </span>
                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                  {line}
                </span>
                {submitted && isActualBug && (
                  <span className="text-xs font-sans font-semibold text-emerald-300 shrink-0">
                    Buggy line
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Step 2 — Explain why this line causes the bug
        </div>
        {current.reasonOptions.map((reason, rIdx) => {
          const isPicked = selectedReason === rIdx;
          const isCorrect = rIdx === current.correctReasonIndex;

          let cls = 'border-slate-400 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-strand-systems dark:hover:border-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/60';
          if (submitted) {
            if (isCorrect) cls = 'border-emerald-600 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/75 text-emerald-950 dark:text-emerald-100';
            else if (isPicked) cls = 'border-red-500 dark:border-red-500 bg-strand-media-tint dark:bg-red-950/75 text-strand-media-deep dark:text-red-100';
            else cls = 'border-slate-300 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-800/60 text-slate-400 dark:text-slate-400';
          } else if (isPicked) {
            cls = 'border-strand-systems dark:border-blue-500 bg-blue-100 dark:bg-blue-950/80 text-blue-950 dark:text-blue-100 ring-2 ring-strand-systems/20';
          }

          return (
            <button
              key={rIdx}
              type="button"
              disabled={submitted}
              onClick={() => setDraftReason(rIdx)}
              className={`flex w-full min-w-0 items-start gap-3 rounded-xl border-2 px-3.5 sm:px-4 py-3 text-left text-sm font-medium whitespace-normal transition-all duration-150 active:scale-[0.99] ${cls}`}
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current font-mono text-xs font-bold">
                {String.fromCharCode(65 + rIdx)}
              </span>
              <span className="min-w-0 flex-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                {reason}
              </span>
            </button>
          );
        })}
      </div>

      {submitted && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 p-4 ${
            fullyCorrect ? 'border-emerald-500 bg-emerald-50' : 'border-amber-400 bg-amber-50'
          }`}
        >
          <div className="flex min-w-0 items-start gap-3 max-w-2xl">
            {fullyCorrect ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            ) : (
              <Bug className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
            )}
            <div className="min-w-0 flex-1 text-sm break-words [overflow-wrap:anywhere]">
              <p className="font-extrabold text-slate-900">
                {fullyCorrect
                  ? 'Right answer! You spotted both the line and the reason.'
                  : `Not quite — Line ${current.bugLineIndex + 1} was the faulty instruction.`}
              </p>
              <p className="mt-0.5 leading-relaxed text-slate-700">{current.explanation}</p>
              {autoAdvancePending && (
                <p className="mt-1.5 font-mono text-xs font-bold text-strand-systems">
                  Moving to the next question automatically…
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3">
        <button
          type="button"
          disabled={index === 0}
          onClick={handleGoPrev}
          className="studio-btn-secondary text-xs px-4 py-2 disabled:opacity-40"
        >
          ← Previous Bug
        </button>

        {!submitted ? (
          <button
            type="button"
            disabled={draftLine === null || draftReason === null}
            onClick={handleSubmitBug}
            className="studio-btn-primary text-xs px-5 py-2"
          >
            Check My Fix
          </button>
        ) : index < furthestReachable ? (
          <button type="button" onClick={handleNext} className="studio-btn-primary text-xs px-4 py-2">
            Next Bug →
          </button>
        ) : index + 1 >= total ? (
          <button type="button" onClick={handleNext} className="studio-btn-primary text-xs px-5 py-2">
            Finish &amp; See Score →
          </button>
        ) : null}
      </div>
    </div>
  );
}

// ============================================================================
// MODE 4: SEQUENCE BUILDER (Stable deranged shuffle + step-by-step execution trace)
// ============================================================================
function SequenceBuilderRunner({
  questions,
  onComplete,
  onSequenceSolved,
  onSequenceMissed,
}: {
  questions: SequenceQuestion[];
  onComplete: (scorePct: number) => void;
  onSequenceSolved?: () => void;
  onSequenceMissed?: (puzzle: SequenceQuestion) => void;
}) {
  const [index, setIndex] = useState(0);
  const [earnedRatio, setEarnedRatio] = useState(0);

  if (questions.length === 0) {
    return (
      <div className="surface-elevated rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-strand-systems-tint dark:bg-blue-950/60 text-strand-systems dark:text-blue-300">
          <Sparkles className="h-5 w-5" />
        </div>
        <p className="font-display text-sm font-extrabold text-ink-primary">
          No Sequence Puzzles Yet
        </p>
        <p className="text-xs sm:text-sm text-ink-secondary">
          No sequence puzzles have been added to this lesson yet. Try the quiz or practical lab activity!
        </p>
      </div>
    );
  }

  const current = questions[index];

  return (
    <SequenceSinglePuzzle
      key={current.id}
      puzzle={current}
      puzzleIndex={index}
      totalPuzzles={questions.length}
      onSequenceSolved={onSequenceSolved}
      onSequenceMissed={onSequenceMissed}
      onFinishPuzzle={(ratio) => {
        const nextTotal = earnedRatio + ratio;
        if (index + 1 >= questions.length) {
          onComplete(Math.round((nextTotal / questions.length) * 100));
        } else {
          setEarnedRatio(nextTotal);
          setIndex((i) => i + 1);
        }
      }}
    />
  );
}

function SequenceSinglePuzzle({
  puzzle,
  puzzleIndex,
  totalPuzzles,
  onSequenceSolved,
  onSequenceMissed,
  onFinishPuzzle,
}: {
  puzzle: SequenceQuestion;
  puzzleIndex: number;
  totalPuzzles: number;
  onSequenceSolved?: () => void;
  onSequenceMissed?: (puzzle: SequenceQuestion) => void;
  onFinishPuzzle: (accuracyRatio: number) => void;
}) {
  const [orderedSteps, setOrderedSteps] = useState<string[]>(() =>
    shuffleDeranged(puzzle.steps)
  );
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const moveStep = (fromIdx: number, toIdx: number) => {
    if (submitted || toIdx < 0 || toIdx >= orderedSteps.length) return;
    const next = [...orderedSteps];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setOrderedSteps(next);
    setSelectedIdx(null);
  };

  const handleCardClick = (idx: number) => {
    if (submitted) return;
    if (selectedIdx === null) {
      setSelectedIdx(idx);
    } else if (selectedIdx === idx) {
      setSelectedIdx(null);
    } else {
      // Swap clicked positions smoothly
      const next = [...orderedSteps];
      [next[selectedIdx], next[idx]] = [next[idx], next[selectedIdx]];
      setOrderedSteps(next);
      setSelectedIdx(null);
    }
  };

  const correctPositions = orderedSteps.filter((step, idx) => step === puzzle.steps[idx]).length;
  const accuracyRatio = puzzle.steps.length > 0 ? correctPositions / puzzle.steps.length : 1;
  const allCorrect = correctPositions === puzzle.steps.length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs font-medium text-slate-600 tabular-nums">
        <span>
          Sequence Challenge {puzzleIndex + 1} of {totalPuzzles}
        </span>
        <span>Use arrows or tap two steps to swap them</span>
      </div>

      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <h4 className="min-w-0 flex-1 font-display text-base font-bold leading-snug text-slate-900 break-words [overflow-wrap:anywhere]">
          {puzzle.prompt}
        </h4>
        <SpeechButton text={puzzle.prompt} label="Read sequence prompt aloud" />
      </div>

      {!submitted && <ProgressiveHint hint={puzzle.hint} />}

      <div className="space-y-2.5">
        {orderedSteps.map((stepText, idx) => {
          const isSelected = selectedIdx === idx;
          const isExactSpot = submitted && stepText === puzzle.steps[idx];
          const isWrongSpot = submitted && stepText !== puzzle.steps[idx];

          let cardCls =
            'border-slate-400 bg-slate-50 text-slate-900 hover:border-strand-systems-deep hover:bg-strand-systems-tint/60';
          if (isExactSpot) {
            cardCls = 'border-emerald-500 bg-emerald-50 text-emerald-950';
          } else if (isWrongSpot) {
            cardCls = 'border-red-400 bg-strand-media-tint text-strand-media-deep';
          } else if (isSelected) {
            cardCls = 'border-strand-systems-deep bg-strand-systems-tint text-strand-systems-deep ring-2 ring-strand-systems-deep/20';
          }

          return (
            <div
              key={`${stepText}-${idx}`}
              className={`flex min-w-0 items-center gap-2.5 sm:gap-3 rounded-xl border-2 px-3 sm:px-4 py-3 transition-all ${cardCls}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold text-white tabular-nums">
                {idx + 1}
              </span>

              <button
                type="button"
                disabled={submitted}
                onClick={() => handleCardClick(idx)}
                className="min-w-0 flex-1 text-left text-sm font-semibold leading-relaxed whitespace-normal break-words [overflow-wrap:anywhere]"
              >
                {stepText}
              </button>

              {!submitted ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveStep(idx, idx - 1)}
                    aria-label="Move step up"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-slate-400 bg-white text-slate-800 hover:border-strand-systems-deep hover:bg-strand-systems-tint hover:text-strand-systems-deep disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedSteps.length - 1}
                    onClick={() => moveStep(idx, idx + 1)}
                    aria-label="Move step down"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-slate-400 bg-white text-slate-800 hover:border-strand-systems-deep hover:bg-strand-systems-tint hover:text-strand-systems-deep disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <span className="shrink-0">
                  {isExactSpot ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                  ) : (
                    <XCircle className="h-5 w-5 text-strand-media" />
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {!submitted ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              if (allCorrect) {
                onSequenceSolved?.();
              } else {
                onSequenceMissed?.(puzzle);
              }
              setSubmitted(true);
            }}
            className="studio-btn-primary"
          >
            <Play className="h-4 w-4" />
            Run &amp; Check Sequence
          </button>
        </div>
      ) : (
        <div
          className={`space-y-3 rounded-xl border p-4 ${
            allCorrect ? 'border-emerald-300 bg-emerald-50' : 'border-amber-300 bg-amber-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <p className="text-sm font-bold text-slate-900">
                {allCorrect
                  ? 'Perfect sequence! Every step ran in the exact right order.'
                  : `${correctPositions} of ${puzzle.steps.length} steps landed in the exact right slot.`}
              </p>
              <p className="text-sm leading-relaxed text-slate-700">{puzzle.explanation}</p>
            </div>
            <button
              type="button"
              onClick={() => onFinishPuzzle(accuracyRatio)}
              className="studio-btn-primary whitespace-nowrap shrink-0"
            >
              {puzzleIndex + 1 >= totalPuzzles ? 'See My Score' : 'Next Sequence →'}
            </button>
          </div>

          {!allCorrect && (
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-900">Correct Execution Order:</div>
              {puzzle.steps.map((s, i) => (
                <div key={i} className="text-slate-700">
                  <strong className="font-mono text-strand-systems-deep">{i + 1}.</strong> {s}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
