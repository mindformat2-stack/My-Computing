import { CheckCircle2, Clock, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { Lesson, Student } from '../../types/afl';

interface PupilCatchUpBannerProps {
  student: Student;
}

export function PupilCatchUpBanner({ student }: PupilCatchUpBannerProps) {
  const catchUpCompletions = useAfLSelector((d) => d.settings.schedule.catchUpCompletions);
  const assessments = useAfLSelector((d) => d.assessments);
  const lessons = useAfLSelector((d) => d.lessons);
  const [activeMissionLesson, setActiveMissionLesson] = useState<Lesson | null>(null);
  const [stepChecked, setStepChecked] = useState<[boolean, boolean]>([false, false]);
  const [doneNotice, setDoneNotice] = useState<string | null>(null);

  const missedLessons = useMemo(() => {
    const completedSet = new Set(
      (catchUpCompletions ?? [])
        .filter((c) => c.studentCode === student.code)
        .map((c) => c.lessonId)
    );
    const absentLessonIds = new Set(
      assessments
        .filter((a) => a.studentCode === student.code && a.absent && !completedSet.has(a.lessonId))
        .map((a) => a.lessonId)
    );
    return lessons
      .filter((l) => absentLessonIds.has(l.id))
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [assessments, lessons, catchUpCompletions, student.code]);

  if (missedLessons.length === 0 && !doneNotice) return null;

  const handleCompleteMission = (lesson: Lesson) => {
    dataService.markCatchUpCompleted(student.code, lesson.id);
    setActiveMissionLesson(null);
    setStepChecked([false, false]);
    setDoneNotice(`Well done! You completed your 5-minute catch-up for Lesson ${lesson.lessonNumber}: ${lesson.title}.`);
    window.setTimeout(() => setDoneNotice(null), 4500);
  };

  return (
    <section className="space-y-3 no-print">
      {doneNotice && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-3 text-xs font-bold text-emerald-900 dark:text-emerald-100 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{doneNotice}</span>
        </div>
      )}

      {missedLessons.length > 0 && (
        <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-600/70 bg-amber-50/90 dark:bg-amber-950/45 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-strand-data text-slate-950">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  Welcome Back! · 5-Minute Catch-Up Mission
                </p>
                <h2 className="font-display text-sm sm:text-base font-extrabold text-ink-primary dark:text-slate-100">
                  You missed {missedLessons.length}{' '}
                  {missedLessons.length === 1 ? 'Computing lesson' : 'Computing lessons'} — catch up fast!
                </h2>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {missedLessons.slice(0, 4).map((lesson) => (
              <div
                key={lesson.id}
                className="rounded-xl border border-amber-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-ink-primary dark:text-slate-100 truncate">
                    Lesson {lesson.lessonNumber}: {lesson.title}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    {lesson.quickTip || lesson.learningObjective || 'Quick summary & 2-step check'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveMissionLesson(lesson);
                    setStepChecked([false, false]);
                  }}
                  className="shrink-0 min-h-[44px] rounded-lg bg-strand-data px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
                >
                  Start 5-Min Mission
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick 5-Minute Catch-Up Modal */}
      {activeMissionLesson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="5-Minute Catch-Up Mission"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 bg-amber-50 dark:bg-amber-950/50 px-5 py-4">
              <div>
                <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  5-Minute Catch-Up Mission
                </p>
                <h3 className="font-display text-base font-extrabold text-ink-primary dark:text-slate-100">
                  Lesson {activeMissionLesson.lessonNumber}: {activeMissionLesson.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveMissionLesson(null)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 dark:text-slate-300 hover:bg-amber-100 dark:hover:bg-slate-800"
                aria-label="Close catch-up mission"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="rounded-xl border border-blue-200 dark:border-blue-700/70 bg-strand-systems-tint/70 dark:bg-blue-950/45 p-3.5 space-y-1.5">
                <div className="font-extrabold text-strand-systems-deep dark:text-blue-300">What the class learned:</div>
                <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                  {activeMissionLesson.homePack?.bigIdea ||
                    activeMissionLesson.learningObjective ||
                    activeMissionLesson.quickTip ||
                    'Review the main objective and key steps from this lesson.'}
                </p>
                {activeMissionLesson.homePack?.stepByStep && activeMissionLesson.homePack.stepByStep.length > 0 && (
                  <ul className="list-disc pl-4 space-y-1 text-xs text-strand-systems-deep dark:text-blue-200 pt-1">
                    {activeMissionLesson.homePack.stepByStep.slice(0, 3).map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <input
                    type="checkbox"
                    checked={stepChecked[0]}
                    onChange={(e) => setStepChecked([e.target.checked, stepChecked[1]])}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-strand-programming"
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Step 1: I have read the lesson summary and key Computing words above.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <input
                    type="checkbox"
                    checked={stepChecked[1]}
                    onChange={(e) => setStepChecked([stepChecked[0], e.target.checked])}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-strand-programming"
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Step 2: I am ready to join today&apos;s lab task (or ask my teacher if I need a quick hint).
                  </span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-5 py-3">
              <button
                type="button"
                onClick={() => setActiveMissionLesson(null)}
                className="studio-btn-secondary text-xs px-3.5 py-2"
              >
                Later
              </button>
              <button
                type="button"
                disabled={!stepChecked[0] || !stepChecked[1]}
                onClick={() => handleCompleteMission(activeMissionLesson)}
                className="studio-btn-primary text-xs px-4 py-2 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Complete Catch-Up
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
