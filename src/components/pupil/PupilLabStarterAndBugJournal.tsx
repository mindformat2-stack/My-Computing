import {
  Bug,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  Sparkles,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { BugJournalEntry, Lesson, Student } from '../../types/afl';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import {
  buildSpacedRetrievalStarter,
  type StarterWarmupQuestion,
} from '../../utils/phase4ClassroomEngine';

interface PupilLabStarterAndBugJournalProps {
  student: Student;
  activeLesson: Lesson;
  /** Controlled open panel mode when launched from the compact Mission Bar */
  externalPanel?: 'starter' | 'bugs' | null;
  onExternalPanelChange?: (next: 'starter' | 'bugs' | null) => void;
  /** When true, render only the calm opt-in 60s Warm-Up card (no Bug Journal card beside it) */
  starterOnly?: boolean;
}

export function PupilLabStarterAndBugJournal({
  student,
  activeLesson,
  externalPanel,
  onExternalPanelChange,
  starterOnly = false,
}: PupilLabStarterAndBugJournalProps) {
  const db = useAfLDatabase();
  const today = new Date().toISOString().slice(0, 10);

  const starterRecord = db.settings.schedule.starterStreaksByStudent?.[student.code];
  const starterDoneToday = starterRecord?.lastDate === today;
  const currentStreak = starterRecord?.streak ?? 0;

  const starterQuestions = useMemo(
    () => buildSpacedRetrievalStarter(db, student),
    [db, student]
  );

  const allMyBugs = useMemo(
    () =>
      (db.settings.schedule.bugJournalEntries ?? []).filter(
        (b) => b.studentCode === student.code
      ),
    [db.settings.schedule.bugJournalEntries, student.code]
  );
  const openBugs = useMemo(() => {
    let lastCorrect: number | undefined;
    return allMyBugs
      .filter((b) => !b.fixedAt)
      .map((b) => {
        const shuf = shuffleQuestionOptions(b.options, b.correctIndex, lastCorrect);
        lastCorrect = shuf.correctIndex;
        return {
          ...b,
          options: shuf.options,
          correctIndex: shuf.correctIndex,
        };
      });
  }, [allMyBugs]);
  const fixedBugsCount = allMyBugs.length - openBugs.length;

  const [internalPanel, setInternalPanel] = useState<'starter' | 'bugs' | null>(null);
  const controlled = externalPanel !== undefined;
  const activePanel = controlled ? externalPanel : internalPanel;
  const setActivePanel = (next: 'starter' | 'bugs' | null) => {
    if (controlled) {
      onExternalPanelChange?.(next);
    } else {
      setInternalPanel(next);
    }
  };

  const starterOpen = activePanel === 'starter';
  const journalOpen = activePanel === 'bugs';

  // Starter interactive state
  const [starterIdx, setStarterIdx] = useState(0);
  const [starterScore, setStarterScore] = useState(0);
  const [starterChosen, setStarterChosen] = useState<number | null>(null);
  const [starterSecondsLeft, setStarterSecondsLeft] = useState(60);
  const [starterFinished, setStarterFinished] = useState(false);

  // Refs prevent interval teardown every second and clean up timeouts safely on close
  const starterScoreRef = useRef(0);
  const advanceTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const starterCompletedRef = useRef(false);

  // Bug journal interactive state
  const [bugAttempts, setBugAttempts] = useState<Record<string, number>>({});
  const [justFixedBanner, setJustFixedBanner] = useState<string | null>(null);

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearAdvanceTimer();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Reset warmup whenever opened fresh
  useEffect(() => {
    if (starterOpen) {
      clearAdvanceTimer();
      starterCompletedRef.current = false;
      setStarterIdx(0);
      setStarterScore(0);
      starterScoreRef.current = 0;
      setStarterChosen(null);
      setStarterSecondsLeft(60);
      setStarterFinished(false);
    } else {
      clearAdvanceTimer();
    }
  }, [starterOpen]);

  // Stable 1-second interval (pure state decrement only)
  useEffect(() => {
    if (!starterOpen || starterFinished) return;
    const timer = window.setInterval(() => {
      setStarterSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [starterOpen, starterFinished]);

  // Trigger warmup completion cleanly once outside the setState updater when timer hits 0
  useEffect(() => {
    if (!starterOpen || starterFinished || starterSecondsLeft > 0) return;
    if (starterCompletedRef.current) return;
    starterCompletedRef.current = true;
    clearAdvanceTimer();
    setStarterFinished(true);
    dataService.recordStarterWarmupComplete(student.code, starterScoreRef.current);
  }, [starterOpen, starterFinished, starterSecondsLeft, student.code]);

  // Escape key closes open drawer
  useEffect(() => {
    if (!activePanel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePanel]);

  const handleChooseStarterOption = (q: StarterWarmupQuestion, optIdx: number) => {
    if (starterChosen !== null || starterFinished) return;
    setStarterChosen(optIdx);
    const nextScore =
      optIdx === q.correctIndex ? starterScoreRef.current + 1 : starterScoreRef.current;
    starterScoreRef.current = nextScore;
    setStarterScore(nextScore);

    clearAdvanceTimer();
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      if (starterIdx + 1 >= starterQuestions.length) {
        if (!starterCompletedRef.current) {
          starterCompletedRef.current = true;
          setStarterFinished(true);
          dataService.recordStarterWarmupComplete(student.code, nextScore);
        }
      } else {
        setStarterIdx((i) => i + 1);
        setStarterChosen(null);
      }
    }, 950);
  };

  const handleRetryBug = (bug: BugJournalEntry, optIdx: number) => {
    setBugAttempts((prev) => ({ ...prev, [bug.id]: optIdx }));
    if (optIdx === bug.correctIndex) {
      const ok = dataService.markBugJournalFixed(bug.id, student.code);
      if (ok) {
        setJustFixedBanner('Bug squashed! +20 Computing Points earned!');
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setJustFixedBanner(null), 4000);
      }
    }
  };

  const currentStarterQ = starterQuestions[starterIdx];

  return (
    <section
      aria-label="Lab Starter Warm-Up and Bug Journal"
      className="space-y-2.5 no-print"
    >
      {/* Only show standalone launch pills when NOT controlled by compact Mission Bar */}
      {!controlled && (
        <div className={starterOnly ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
          <div
            className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-2xs ${
              starterDoneToday
                ? 'border-strand-programming/35 bg-strand-programming-tint'
                : 'border-strand-systems/30 bg-white'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  starterDoneToday
                    ? 'bg-strand-programming text-white'
                    : 'bg-strand-systems-tint text-strand-systems'
                }`}
              >
                {starterDoneToday ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-display text-xs sm:text-sm font-extrabold text-ink-primary">
                    {starterOnly ? 'Quick 60-Second Warm-Up (Optional)' : '60-Second Lab Starter'}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 font-mono text-xs font-extrabold text-amber-900">
                    <Flame className="h-3 w-3 text-strand-media" />
                    {currentStreak}d
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {starterDoneToday
                    ? 'Done today (+15 Points) ✓'
                    : `3 quick recall questions — tap Start when ready`}
                </p>
              </div>
            </div>
            {starterQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => setActivePanel(starterOpen ? null : 'starter')}
                className={`shrink-0 inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  starterDoneToday
                    ? 'border border-strand-programming/40 bg-white text-strand-programming-deep hover:bg-emerald-50'
                    : 'bg-strand-systems text-white hover:bg-strand-systems-deep'
                }`}
              >
                <Play className="h-3 w-3" />
                {starterOpen ? 'Close' : starterDoneToday ? 'Replay' : 'Start Warm-Up'}
              </button>
            )}
          </div>

          {!starterOnly && (
          <div
            className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 shadow-2xs ${
              openBugs.length > 0
                ? 'border-strand-media/40 bg-strand-media-tint'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  openBugs.length > 0
                    ? 'bg-strand-media text-white'
                    : 'bg-emerald-50 text-strand-programming'
                }`}
              >
                <Bug className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-display text-xs sm:text-sm font-extrabold text-ink-primary">
                    My Bug Journal
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-xs font-extrabold ${
                      openBugs.length > 0
                        ? 'bg-strand-media/15 text-strand-media-deep'
                        : 'bg-emerald-100 text-strand-programming-deep'
                    }`}
                  >
                    {openBugs.length > 0
                      ? `${openBugs.length} to Fix`
                      : fixedBugsCount > 0
                        ? `${fixedBugsCount} Fixed ✓`
                        : 'Clean Code!'}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {openBugs.length > 0
                    ? 'Fix missed questions for +20 Points!'
                    : 'Missed quiz questions appear here.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel(journalOpen ? null : 'bugs')}
              className={`shrink-0 inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
                openBugs.length > 0
                  ? 'bg-strand-media text-white hover:bg-strand-media-deep'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Wrench className="h-3 w-3" />
              {journalOpen ? 'Hide' : openBugs.length > 0 ? 'Fix Bugs' : 'Open'}
            </button>
          </div>
          )}
        </div>
      )}

      {/* Expanded 60-Second Lab Starter Runner */}
      {starterOpen && (
        <div
          role="region"
          aria-label="60-Second Lab Starter"
          className="rounded-2xl border-2 border-strand-systems bg-white p-4 sm:p-5 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-strand-systems">
                Spaced Retrieval Warm-Up · 3 Recall Questions
              </p>
              <h3 className="font-display text-base font-extrabold text-ink-primary">
                60-Second Lab Starter
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {!starterFinished && (
                <span
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 font-mono text-xs font-extrabold ${
                    starterSecondsLeft <= 15
                      ? 'bg-strand-media-tint text-strand-media-deep animate-pulse'
                      : 'bg-strand-systems-tint text-strand-systems-deep'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {starterSecondsLeft}s
                </span>
              )}
              <button
                type="button"
                onClick={() => setActivePanel(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
                aria-label="Close Lab Starter"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {starterFinished ? (
            <div className="rounded-2xl border border-strand-programming/35 bg-strand-programming-tint p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-strand-programming-deep">
                  <Sparkles className="h-4 w-4" />
                  Lab Starter Complete!
                </div>
                <p className="font-display text-lg font-extrabold text-ink-primary">
                  You scored {starterScore} / {starterQuestions.length} · Streak:{' '}
                  {db.settings.schedule.starterStreaksByStudent?.[student.code]?.streak ?? 1} day
                  {(db.settings.schedule.starterStreaksByStudent?.[student.code]?.streak ?? 1) === 1
                    ? ''
                    : 's'}
                  !
                </p>
                <p className="text-xs text-slate-700">
                  Your brain is warmed up and ready for today’s Computing mission. (+15 Computing Points)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel(null)}
                className="studio-btn-primary min-h-[44px] text-xs px-4"
              >
                Back to My Lesson
              </button>
            </div>
          ) : currentStarterQ ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>
                  Question {starterIdx + 1} of {starterQuestions.length}
                </span>
                <span className="truncate max-w-[260px]">{currentStarterQ.sourceLabel}</span>
              </div>
              <p className="font-display text-sm sm:text-base font-extrabold text-ink-primary break-words [overflow-wrap:anywhere]">
                {currentStarterQ.prompt}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {currentStarterQ.options.map((opt, idx) => {
                  const picked = starterChosen === idx;
                  const isCorrect = idx === currentStarterQ.correctIndex;
                  let cls =
                    'border-slate-200 bg-canvas text-slate-900 hover:border-strand-systems hover:bg-strand-systems-tint';
                  if (starterChosen !== null) {
                    if (isCorrect) {
                      cls = 'border-strand-programming bg-strand-programming-tint text-strand-programming-deep';
                    } else if (picked) {
                      cls = 'border-strand-media bg-strand-media-tint text-strand-media-deep';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={starterChosen !== null}
                      onClick={() => handleChooseStarterOption(currentStarterQ, idx)}
                      className={`min-h-[44px] w-full min-w-0 rounded-xl border-2 px-3.5 py-2.5 text-left text-xs sm:text-sm font-bold whitespace-normal break-words [overflow-wrap:anywhere] transition-all ${cls}`}
                    >
                      <span className="mr-2 font-mono text-xs opacity-70">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>
              {starterChosen !== null && (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700 break-words [overflow-wrap:anywhere]">
                  <strong>Quick Tip:</strong> {currentStarterQ.explanation}
                </p>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Expanded My Bug Journal Fix-It Book */}
      {journalOpen && (
        <div
          role="region"
          aria-label="My Bug Journal"
          className="rounded-2xl border-2 border-strand-media/60 bg-white p-4 sm:p-5 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wider text-strand-media">
                Fix-It Notebook
              </p>
              <h3 className="font-display text-base font-extrabold text-ink-primary">
                My Bug Journal ({openBugs.length} Open · {fixedBugsCount} Fixed)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel(null)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
              aria-label="Close Bug Journal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {justFixedBanner && (
            <div className="rounded-xl border border-strand-programming bg-strand-programming-tint px-3.5 py-2 text-xs font-extrabold text-strand-programming-deep">
              ✓ {justFixedBanner}
            </div>
          )}

          {openBugs.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center space-y-1">
              <p className="font-display text-sm font-extrabold text-emerald-950">
                Zero Unfixed Bugs — Clean Code Champion!
              </p>
              <p className="text-xs text-emerald-800">
                Whenever you miss a Check-In quiz question, it lands here automatically so you can fix it and earn +20 Computing Points.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {openBugs.slice(0, 6).map((bug) => {
                const lastTry = bugAttempts[bug.id];
                const wrongTry = lastTry !== undefined && lastTry !== bug.correctIndex;
                return (
                  <div
                    key={bug.id}
                    className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-white px-2 py-0.5 text-xs font-extrabold text-slate-600 border border-slate-200">
                        {bug.lessonTitle}
                      </span>
                      <span className="text-xs font-extrabold text-strand-programming">
                        Fix to earn +20 Points
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-extrabold text-ink-primary break-words [overflow-wrap:anywhere]">
                      {bug.questionPrompt}
                    </p>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {bug.options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleRetryBug(bug, idx)}
                          className={`min-h-[44px] w-full min-w-0 rounded-lg border px-3 py-2 text-left text-xs font-bold whitespace-normal break-words [overflow-wrap:anywhere] transition-colors ${
                            lastTry === idx && idx !== bug.correctIndex
                              ? 'border-strand-media bg-strand-media-tint text-strand-media-deep'
                              : 'border-slate-300 bg-white text-slate-800 hover:border-strand-systems hover:bg-strand-systems-tint'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}. {opt}
                        </button>
                      ))}
                    </div>
                    {wrongTry && (
                      <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-950 break-words [overflow-wrap:anywhere]">
                        <strong>Hint:</strong> {bug.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
