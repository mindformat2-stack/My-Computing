import { Award, Flame, Play, RotateCcw, Timer, Trophy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { isQuizQuestion } from '../../utils/aflHelpers';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface ComputingSprintProps {
  student: Student;
  unit: Unit;
  unitLessons: Lesson[];
}

interface SprintItem {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ComputingSprint({ student, unit, unitLessons }: ComputingSprintProps) {
  const sprintScores = useAfLSelector((d) => d.sprintScores);
  const [phase, setPhase] = useState<'idle' | 'running' | 'finished'>('idle');
  const [timeLeft, setTimeLeft] = useState(60);
  const [deck, setDeck] = useState<SprintItem[]>([]);
  const [cursor, setCursor] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestRunStreak, setBestRunStreak] = useState(0);
  const [flash, setFlash] = useState<'correct' | 'wrong' | null>(null);

  // Build quick-fire sprint pool from the unit's Word Wall + Shuffled Quiz questions
  const questionPool = useMemo<SprintItem[]>(() => {
    const items: SprintItem[] = [];
    let lastCorrectSlot: number | undefined;

    // 1. Word Wall vocabulary questions
    if (unit.wordWall.length >= 3) {
      unit.wordWall.forEach((entry, idx) => {
        const distractors = shuffle(
          unit.wordWall.filter((_, i) => i !== idx).map((w) => w.term)
        ).slice(0, 3);
        const shuf = shuffleQuestionOptions([entry.term, ...distractors], 0, lastCorrectSlot);
        lastCorrectSlot = shuf.correctIndex;
        items.push({
          id: `ww-${idx}`,
          prompt: `Which computing term means: “${entry.definition}”`,
          options: shuf.options,
          correctIndex: shuf.correctIndex,
        });
      });
    }

    // 2. Unit quiz questions (always shuffled to prevent Option-A bias)
    unitLessons.forEach((l) => {
      l.gameData.filter(isQuizQuestion).forEach((q) => {
        const shuf = shuffleQuestionOptions(q.options, q.correctIndex, lastCorrectSlot);
        lastCorrectSlot = shuf.correctIndex;
        items.push({
          id: `lq-${q.id}`,
          prompt: q.prompt,
          options: shuf.options,
          correctIndex: shuf.correctIndex,
        });
      });
    });

    return items;
  }, [unit.wordWall, unitLessons]);

  const personalBest = useMemo(
    () =>
      sprintScores.find((s) => s.studentCode === student.code && s.unitId === unit.id),
    [sprintScores, student.code, unit.id]
  );

  const classSprintWall = useMemo(
    () =>
      sprintScores
        .filter((s) => s.className === student.className && s.unitId === unit.id)
        .sort((a, b) => b.bestSprintScore - a.bestSprintScore)
        .slice(0, 5),
    [sprintScores, student.className, unit.id]
  );

  // Countdown tick while running
  useEffect(() => {
    if (phase !== 'running') return;
    if (timeLeft <= 0) {
      setPhase('finished');
      magicSoundFx.playVictoryFanfare();
      dataService.recordSprintScore({
        studentCode: student.code,
        displayName: student.displayName,
        className: student.className,
        unitId: unit.id,
        score,
        bestStreak: bestRunStreak,
      });
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, timeLeft, score, bestRunStreak, student, unit.id]);

  const startSprint = () => {
    if (questionPool.length === 0) return;
    setDeck(shuffle(questionPool));
    setCursor(0);
    setScore(0);
    setStreak(0);
    setBestRunStreak(0);
    setTimeLeft(60);
    setFlash(null);
    setPhase('running');
  };

  const handleAnswer = (optIdx: number) => {
    if (phase !== 'running' || deck.length === 0) return;
    const current = deck[cursor % deck.length];
    if (optIdx === current.correctIndex) {
      const nextStreak = streak + 1;
      setScore((s) => s + 1);
      setStreak(nextStreak);
      setBestRunStreak((b) => Math.max(b, nextStreak));
      setFlash('correct');
      magicSoundFx.playSpellMatch(nextStreak);
    } else {
      setStreak(0);
      setFlash('wrong');
      magicSoundFx.playGentleMiss();
    }
    window.setTimeout(() => {
      setFlash(null);
      if (cursor + 1 >= deck.length) {
        setDeck(shuffle(questionPool));
        setCursor(0);
      } else {
        setCursor((c) => c + 1);
      }
    }, 240);
  };

  if (questionPool.length === 0) return null;

  const activeItem = deck[cursor % Math.max(1, deck.length)];

  return (
    <div className="studio-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-300 shrink-0">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-strand-systems-deep">
              Step 3 · Optional Fluency Bonus (Does not change your lesson score)
            </div>
            <h3 className="font-display text-base font-bold text-slate-900">
              60-Second Computing Sprint — {unit.title}
            </h3>
          </div>
        </div>

        {personalBest && (
          <div className="flex items-center gap-3 rounded-xl bg-white border border-slate-200 px-3.5 py-1.5 text-xs tabular-nums">
            <span className="text-slate-500">
              Personal Best:{' '}
              <strong className="font-mono text-strand-systems-deep">{personalBest.bestSprintScore} pts</strong>
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500">
              Best Streak:{' '}
              <strong className="font-mono text-amber-700">{personalBest.bestStreak}</strong>
            </span>
          </div>
        )}
      </div>

      <div className="p-6">
        {phase === 'idle' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-sm leading-relaxed text-slate-600">
                Build speed and confidence with rapid-fire vocabulary and computing concept questions from this unit. Beat your own personal best in 60 seconds!
              </p>
              <button
                type="button"
                onClick={startSprint}
                className="studio-btn-primary"
              >
                <Play className="h-4 w-4" />
                Start 60-Second Sprint
              </button>
            </div>

            <div className="lg:col-span-5 studio-panel p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Trophy className="h-4 w-4 text-amber-500" />
                <span>{student.className} — Class Sprint Wall</span>
              </div>
              {classSprintWall.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Be the first in {student.className} to set a unit sprint benchmark!
                </p>
              ) : (
                <div className="space-y-1.5">
                  {classSprintWall.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs ${
                        entry.studentCode === student.code
                          ? 'bg-strand-systems-tint border border-blue-200 font-semibold text-strand-systems-deep'
                          : 'bg-white border border-slate-200/80 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-400">
                          #{idx + 1}
                        </span>
                        <span>{entry.displayName}</span>
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        {entry.bestSprintScore} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {phase === 'running' && activeItem && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900 px-4 py-3 text-white tabular-nums">
              <div className="flex items-center gap-2 font-mono text-lg font-bold">
                <Timer className={`h-5 w-5 ${timeLeft <= 10 ? 'text-red-400 animate-pulse' : 'text-amber-300'}`} />
                <span>{timeLeft}s</span>
              </div>
              <div className="flex items-center gap-5 text-xs">
                <span>
                  Score: <strong className="font-mono text-base text-emerald-300">{score}</strong>
                </span>
                <span>
                  Streak:{' '}
                  <strong className="font-mono text-base text-amber-300">
                    {streak}
                    {streak >= 6 ? ' · Supernova!' : streak >= 3 ? ' · Comet!' : ''}
                  </strong>
                </span>
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 transition-colors ${
                flash === 'correct'
                  ? 'border-emerald-400 bg-emerald-50'
                  : flash === 'wrong'
                    ? 'border-red-300 bg-strand-media-tint'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <p className="font-display text-base font-bold leading-snug text-slate-900">
                {activeItem.prompt}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {activeItem.options.map((opt, idx) => (
                <button
                  key={`${activeItem.id}-${idx}`}
                  type="button"
                  onClick={() => handleAnswer(idx)}
                  className="min-h-[48px] rounded-xl border-2 border-slate-400 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-left text-sm font-bold text-slate-900 dark:text-slate-100 shadow-xs hover:border-strand-systems-deep dark:hover:border-blue-400 hover:bg-strand-systems-tint dark:hover:bg-blue-950/60 active:scale-[0.98] transition-all"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === 'finished' && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/55 p-5">
            <div className="flex items-start gap-3">
              <Award className="h-6 w-6 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Time’s Up — You scored {score} in 60 seconds!
                </h4>
                <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-200">
                  Best streak this round: <strong className="font-mono">{bestRunStreak}</strong>.{' '}
                  {personalBest && score >= personalBest.bestSprintScore
                    ? 'New Personal Best recorded on the Class Sprint Wall!'
                    : 'Great fluency practice — try again whenever you want to beat your personal best.'}
                </p>
              </div>
            </div>
            <button type="button" onClick={startSprint} className="studio-btn-primary min-h-[44px]">
              <RotateCcw className="h-4 w-4" />
              Sprint Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
