import { CheckCircle2, ClipboardCheck, Clock, Play, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { OnlineExamAttempt, OnlineExamConfig, Student } from '../../types/afl';
import { shuffleQuestionOptionsDeterministic } from '../../utils/answerShuffle';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { ModalDialog } from '../shared/ModalDialog';

interface PupilOnlineExamRunnerProps {
  student: Student;
  noTimers?: boolean;
}

export function PupilOnlineExamRunner({
  student,
  noTimers = false,
}: PupilOnlineExamRunnerProps) {
  const publishedOnlineExams = useAfLSelector((d) => d.settings.schedule.publishedOnlineExams);
  const onlineExamAttempts = useAfLSelector((d) => d.settings.schedule.onlineExamAttempts);
  const [activeExam, setActiveExam] = useState<OnlineExamConfig | null>(null);
  const [startedAt, setStartedAt] = useState<string>('');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [resultAttempt, setResultAttempt] = useState<OnlineExamAttempt | null>(null);

  const availableExams = useMemo(() => {
    const all = publishedOnlineExams ?? [];
    return all.filter(
      (ex) =>
        ex.active &&
        ex.yearGroup === student.yearGroup &&
        (!ex.className || ex.className === student.className)
    );
  }, [publishedOnlineExams, student.yearGroup, student.className]);

  const myAttemptsByExamId = useMemo(() => {
    const map = new Map<string, OnlineExamAttempt>();
    for (const att of onlineExamAttempts ?? []) {
      if (att.studentCode !== student.code) continue;
      if (!map.has(att.examId)) map.set(att.examId, att);
    }
    return map;
  }, [onlineExamAttempts, student.code]);

  const shuffledExamQuestions = useMemo(() => {
    if (!activeExam) return [];
    return activeExam.questions.map((q) => {
      const shuf = shuffleQuestionOptionsDeterministic(
        q.options,
        q.correctIndex,
        `online-exam:${student.code}:${activeExam.id}:${q.id}`
      );
      return {
        ...q,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        indexMap: shuf.indexMap,
      };
    });
  }, [activeExam, student.code]);

  const handleSubmitExam = () => {
    if (!activeExam || resultAttempt) return;
    // Remap displayed shuffled option index back to the exam's canonical option index
    const canonicalAnswers: Record<string, number> = {};
    for (const sq of shuffledExamQuestions) {
      const pickedDisplayedIdx = answers[sq.id];
      if (typeof pickedDisplayedIdx === 'number' && sq.indexMap[pickedDisplayedIdx] !== undefined) {
        canonicalAnswers[sq.id] = sq.indexMap[pickedDisplayedIdx];
      }
    }
    const attempt = dataService.recordOnlineExamAttempt({
      exam: activeExam,
      student,
      answers: canonicalAnswers,
      startedAt: startedAt || new Date().toISOString(),
    });
    magicSoundFx.playSaveSuccess();
    setResultAttempt(attempt);
  };

  useEffect(() => {
    if (!activeExam || resultAttempt || noTimers) return;
    if (secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeExam, resultAttempt, noTimers, secondsLeft]);

  // Auto-submit cleanly when countdown reaches zero
  useEffect(() => {
    if (activeExam && !resultAttempt && !noTimers && startedAt && secondsLeft === 0) {
      handleSubmitExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  if (availableExams.length === 0) return null;

  const startExam = (exam: OnlineExamConfig) => {
    setActiveExam(exam);
    setAnswers({});
    setResultAttempt(null);
    setStartedAt(new Date().toISOString());
    setSecondsLeft(Math.max(60, exam.timeLimitMinutes * 60));
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <>
      <section className="rounded-2xl border-2 border-strand-systems/30 bg-strand-systems-tint/70 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
          <ClipboardCheck className="h-4 w-4" />
          <span>Online Computing Check Assigned by Your Teacher</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {availableExams.map((ex) => {
            const done = myAttemptsByExamId.get(ex.id);
            return (
              <div
                key={ex.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold text-ink-primary truncate">
                    {ex.title}
                  </p>
                  <p className="text-xs font-semibold text-slate-500 tabular-nums">
                    {ex.questions.length} questions · {noTimers ? 'Extra Time (No Timer)' : `${ex.timeLimitMinutes} min`}
                  </p>
                </div>
                {done ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-800 tabular-nums">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {done.scorePct}% ({done.termMarkOutOf25}/25)
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => startExam(ex)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-strand-systems px-3.5 py-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Start</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <ModalDialog
        open={Boolean(activeExam)}
        onClose={() => setActiveExam(null)}
        title={activeExam?.title || 'Online Computing Check'}
        subtitle={
          resultAttempt
            ? 'Auto-graded and recorded straight to your teacher’s progress sheet.'
            : `${activeExam?.questions.length ?? 0} questions · Choose the best answer for each.`
        }
        maxWidthClass="max-w-2xl"
        closeOnBackdrop={Boolean(resultAttempt)}
      >
        {activeExam && resultAttempt ? (
          <div className="space-y-4 text-center py-2">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-strand-programming border border-emerald-200">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <p className="font-display text-2xl font-black text-ink-primary tabular-nums">
                {resultAttempt.score} / {resultAttempt.maxScore} ({resultAttempt.scorePct}%)
              </p>
              <p className="mt-1 text-sm font-semibold text-strand-programming-deep tabular-nums">
                Recorded Term Mark Equivalent: {resultAttempt.termMarkOutOf25} / 25
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveExam(null)}
              className="rounded-xl bg-strand-systems px-5 py-2.5 text-sm font-extrabold text-white hover:bg-strand-systems-deep"
            >
              Return to My Lesson
            </button>
          </div>
        ) : activeExam ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-canvas px-3.5 py-2 text-xs font-extrabold">
              <span className="text-slate-700 tabular-nums">
                Answered {Object.keys(answers).length} / {activeExam.questions.length}
              </span>
              {!noTimers && (
                <span className="inline-flex items-center gap-1 font-mono text-strand-systems-deep tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </span>
              )}
            </div>

            <div className="space-y-3.5 max-h-[55vh] overflow-y-auto pr-1">
              {shuffledExamQuestions.map((q, qIdx) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2"
                >
                  <p className="text-sm font-extrabold text-ink-primary">
                    <span className="font-mono text-strand-systems mr-1.5">Q{qIdx + 1}.</span>
                    {q.prompt}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = answers[q.id] === optIdx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
                            picked
                              ? 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep'
                              : 'border-slate-200 bg-canvas/70 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={handleSubmitExam}
                className="rounded-xl bg-strand-programming px-5 py-2.5 text-sm font-extrabold text-white hover:bg-strand-programming-deep"
              >
                Submit &amp; Auto-Grade
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </>
  );
}
