import { CheckCircle2, Radio, Trophy, XCircle, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLiveQuizArenaStream } from '../../hooks/useLiveClassroomStream';
import { apiClient } from '../../services/apiClient';
import type { Student } from '../../types/afl';

interface PupilLiveQuizArenaBannerProps {
  student: Student;
  enabled?: boolean;
}

const LETTERS = ['A', 'B', 'C', 'D'];
const BTN_STYLES = [
  'border-strand-systems bg-strand-systems-tint text-strand-systems-deep hover:bg-blue-100',
  'border-strand-programming bg-emerald-50 text-emerald-950 hover:bg-emerald-100',
  'border-strand-data bg-amber-50 text-amber-950 hover:bg-amber-100',
  'border-strand-media bg-strand-media-tint text-strand-media-deep hover:bg-red-100',
];

export function PupilLiveQuizArenaBanner({
  student,
  enabled = true,
}: PupilLiveQuizArenaBannerProps) {
  const arena = useLiveQuizArenaStream(enabled);
  const [selectedByQuestion, setSelectedByQuestion] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);

  const scopeMatches =
    Boolean(arena) &&
    (arena!.targetScope === 'ALL' ||
      arena!.targetScope === student.yearGroup ||
      arena!.targetScope === student.className);

  useEffect(() => {
    if (!arena) {
      setSelectedByQuestion({});
    }
  }, [arena?.arenaId]);

  if (!arena || !scopeMatches) return null;

  const qKey = `${arena.arenaId}::${arena.questionIndex}`;
  const chosenOption = selectedByQuestion[qKey];
  const alreadyRecorded =
    chosenOption !== undefined || arena.answeredStudentCodes.includes(student.code);

  const handleChoose = async (optionIndex: number) => {
    if (submitting || alreadyRecorded || arena.phase !== 'question') return;
    setSubmitting(true);
    setSelectedByQuestion((prev) => ({ ...prev, [qKey]: optionIndex }));
    try {
      await apiClient.submitLiveQuizAnswer({
        arenaId: arena.arenaId,
        questionIndex: arena.questionIndex,
        studentCode: student.code,
        studentName: student.displayName,
        className: student.className,
        optionIndex,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const myStanding = arena.leaderboard.findIndex((e) => e.studentCode === student.code);
  const myEntry = myStanding >= 0 ? arena.leaderboard[myStanding] : null;

  return (
    <section
      aria-live="polite"
      className="mb-4 rounded-2xl border-2 border-strand-systems bg-white p-4 sm:p-5 shadow-md no-print space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-strand-systems text-white">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <p className="font-mono text-xs font-extrabold text-strand-media flex items-center gap-1">
              <Radio className="h-3 w-3" />
              Live Class Quiz Arena · Q{arena.questionIndex + 1}/{arena.totalQuestions}
            </p>
            <h2 className="font-display text-sm sm:text-base font-black text-ink-primary">
              {arena.title}
            </h2>
          </div>
        </div>
        {myEntry && (
          <span className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-1 font-mono text-xs font-extrabold text-amber-950">
            Score: {myEntry.score} pts
          </span>
        )}
      </div>

      {arena.phase === 'lobby' && (
        <div className="rounded-xl border border-blue-200 bg-strand-systems-tint p-4 text-center text-sm font-bold text-strand-systems-deep">
          Get ready! Eyes on the board — {arena.hostName} is about to launch Question 1.
        </div>
      )}

      {(arena.phase === 'question' || arena.phase === 'reveal') && arena.currentQuestion && (
        <div className="space-y-3">
          <p className="font-display text-base font-extrabold text-ink-primary">
            {arena.currentQuestion.prompt}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {arena.currentQuestion.options.map((opt, idx) => {
              const isChosen = chosenOption === idx;
              const isCorrect =
                arena.phase === 'reveal' && arena.currentQuestion?.correctIndex === idx;
              const isWrongChoice =
                arena.phase === 'reveal' && isChosen && arena.currentQuestion?.correctIndex !== idx;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={alreadyRecorded || arena.phase !== 'question'}
                  onClick={() => void handleChoose(idx)}
                  className={`min-h-[48px] flex items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left text-xs sm:text-sm font-extrabold transition-all ${
                    isCorrect
                      ? 'border-emerald-600 bg-emerald-100 text-emerald-950'
                      : isWrongChoice
                        ? 'border-red-500 bg-red-100 text-strand-media-deep'
                        : isChosen
                          ? 'border-strand-systems-deep bg-strand-systems text-white'
                          : BTN_STYLES[idx % BTN_STYLES.length]
                  } disabled:opacity-90`}
                >
                  <span className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/80 font-mono text-xs font-black text-slate-900">
                      {LETTERS[idx]}
                    </span>
                    <span>{opt}</span>
                  </span>
                  {isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />}
                  {isWrongChoice && <XCircle className="h-4 w-4 text-strand-media-deep shrink-0" />}
                </button>
              );
            })}
          </div>

          {arena.phase === 'question' && alreadyRecorded && (
            <p className="text-xs font-bold text-emerald-800">
              Answer locked in! Waiting for {arena.hostName} to reveal the result…
            </p>
          )}
          {arena.phase === 'reveal' && arena.currentQuestion.explanation && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
              {arena.currentQuestion.explanation}
            </div>
          )}
        </div>
      )}

      {arena.phase === 'podium' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-6 w-6 text-amber-600 shrink-0" />
            <div>
              <p className="font-display text-sm font-black text-amber-950">
                Quiz Complete! Great Computing Brainpower!
              </p>
              <p className="text-xs font-semibold text-amber-900">
                {myEntry
                  ? `You finished #${myStanding + 1} with ${myEntry.score} points (${myEntry.correctCount} correct).`
                  : 'Well done for taking part in the whole-class arena!'}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
