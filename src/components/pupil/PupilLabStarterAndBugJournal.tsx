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
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { BugJournalEntry, Lesson, Student } from '../../types/afl';
import {
  buildSpacedRetrievalStarter,
  type StarterWarmupQuestion,
} from '../../utils/phase4ClassroomEngine';

interface PupilLabStarterAndBugJournalProps {
  student: Student;
  activeLesson: Lesson;
}

export function PupilLabStarterAndBugJournal({
  student,
  activeLesson,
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

  // Open bugs for this pupil
  const allMyBugs = useMemo(
    () =>
      (db.settings.schedule.bugJournalEntries ?? []).filter(
        (b) => b.studentCode === student.code
      ),
    [db.settings.schedule.bugJournalEntries, student.code]
  );
  const openBugs = useMemo(() => allMyBugs.filter((b) => !b.fixedAt), [allMyBugs]);
  const fixedBugsCount = allMyBugs.length - openBugs.length;

  // Starter interactive state
  const [starterOpen, setStarterOpen] = useState(false);
  const [starterIdx, setStarterIdx] = useState(0);
  const [starterScore, setStarterScore] = useState(0);
  const [starterChosen, setStarterChosen] = useState<number | null>(null);
  const [starterSecondsLeft, setStarterSecondsLeft] = useState(60);
  const [starterFinished, setStarterFinished] = useState(false);

  // Bug journal interactive state
  const [journalOpen, setJournalOpen] = useState(false);
  const [bugAttempts, setBugAttempts] = useState<Record<string, number>>({});
  const [justFixedBanner, setJustFixedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!starterOpen || starterFinished) return;
    if (starterSecondsLeft <= 0) {
      setStarterFinished(true);
      dataService.recordStarterWarmupComplete(student.code, starterScore);
      return;
    }
    const timer = window.setInterval(() => {
      setStarterSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [starterOpen, starterFinished, starterSecondsLeft, student.code, starterScore]);

  const startWarmup = () => {
    setStarterIdx(0);
    setStarterScore(0);
    setStarterChosen(null);
    setStarterSecondsLeft(60);
    setStarterFinished(false);
    setStarterOpen(true);
    setJournalOpen(false);
  };

  const handleChooseStarterOption = (q: StarterWarmupQuestion, optIdx: number) => {
    if (starterChosen !== null) return;
    setStarterChosen(optIdx);
    const nextScore = optIdx === q.correctIndex ? starterScore + 1 : starterScore;
    if (optIdx === q.correctIndex) {
      setStarterScore(nextScore);
    }
    window.setTimeout(() => {
      if (starterIdx + 1 >= starterQuestions.length) {
        setStarterFinished(true);
        dataService.recordStarterWarmupComplete(student.code, nextScore);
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
        setJustFixedBanner('Bug squashed! +20 Growth Mindset Coins earned!');
        window.setTimeout(() => setJustFixedBanner(null), 4000);
      }
    }
  };

  const currentStarterQ = starterQuestions[starterIdx];

  return (
    <section
      aria-label="Lab Starter Warm-Up and Bug Journal"
      className="mb-4 space-y-2.5 no-print"
    >
      {/* Compact Twin Launch Pills — Keeps Above-the-Fold Calm & Focused */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {/* 1. 60-Second Lab Starter Pill */}
        <div
          className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-2xs transition-colors ${
            starterDoneToday
              ? 'border-[#0F8B6D]/35 bg-[#ECFBF6]'
              : 'border-[#2554D4]/30 bg-white'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                starterDoneToday
                  ? 'bg-[#0F8B6D] text-white'
                  : 'bg-[#EEF3FF] text-[#2554D4]'
              }`}
            >
              {starterDoneToday ? (
                <CheckCircle2 className="h-4.5 w-4.5" />
              ) : (
                <Zap className="h-4.5 w-4.5" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display text-xs sm:text-sm font-extrabold text-[#111827]">
                  60-Second Lab Starter
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-extrabold text-amber-900">
                  <Flame className="h-3 w-3 text-[#E04E32]" />
                  {currentStreak}d Streak
                </span>
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                {starterDoneToday
                  ? 'Today’s 3 recall questions complete (+15 Coins earned) ✓'
                  : `3 quick recall questions · +15 Coins & Streak (${activeLesson.title})`}
              </p>
            </div>
          </div>

          {starterQuestions.length > 0 && (
            <button
              type="button"
              onClick={() => (starterOpen ? setStarterOpen(false) : startWarmup())}
              className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                starterDoneToday
                  ? 'border border-[#0F8B6D]/40 bg-white text-[#0B6650] hover:bg-emerald-50'
                  : 'bg-[#2554D4] text-white hover:bg-[#1A3DA0]'
              }`}
            >
              <Play className="h-3 w-3" />
              {starterOpen ? 'Close' : starterDoneToday ? 'Practise Again' : 'Start 60s'}
            </button>
          )}
        </div>

        {/* 2. My Bug Journal Pill */}
        <div
          className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-2xs transition-colors ${
            openBugs.length > 0
              ? 'border-[#E04E32]/40 bg-[#FFF5F2]'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                openBugs.length > 0
                  ? 'bg-[#E04E32] text-white'
                  : 'bg-emerald-50 text-[#0F8B6D]'
              }`}
            >
              <Bug className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display text-xs sm:text-sm font-extrabold text-[#111827]">
                  My Bug Journal
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                    openBugs.length > 0
                      ? 'bg-[#E04E32]/15 text-[#9A2E1A]'
                      : 'bg-emerald-100 text-[#0B6650]'
                  }`}
                >
                  {openBugs.length > 0
                    ? `${openBugs.length} to Fix`
                    : fixedBugsCount > 0
                      ? `${fixedBugsCount} Fixed ✓`
                      : 'Clean Code!'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                {openBugs.length > 0
                  ? 'Fix missed quiz questions to earn +20 Growth Mindset Coins!'
                  : 'Missed Check-In questions appear here so you can fix them for +20 Coins.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setJournalOpen((v) => !v);
              setStarterOpen(false);
            }}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
              openBugs.length > 0
                ? 'bg-[#E04E32] text-white hover:bg-[#B83921]'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Wrench className="h-3 w-3" />
            {journalOpen ? 'Hide' : openBugs.length > 0 ? 'Fix Bugs' : 'Open'}
          </button>
        </div>
      </div>

      {/* Expanded 60-Second Lab Starter Runner */}
      {starterOpen && (
        <div className="rounded-2xl border-2 border-[#2554D4] bg-white p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#2554D4]">
                Spaced Retrieval Warm-Up · 3 Recall Questions
              </p>
              <h3 className="font-display text-base font-extrabold text-[#111827]">
                60-Second Lab Starter
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {!starterFinished && (
                <span
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 font-mono text-xs font-extrabold ${
                    starterSecondsLeft <= 15
                      ? 'bg-rose-100 text-rose-800 animate-pulse'
                      : 'bg-[#EEF3FF] text-[#1A3DA0]'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {starterSecondsLeft}s
                </span>
              )}
              <button
                type="button"
                onClick={() => setStarterOpen(false)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close Lab Starter"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {starterFinished ? (
            <div className="rounded-2xl border border-[#0F8B6D]/35 bg-[#ECFBF6] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B6650]">
                  <Sparkles className="h-4 w-4" />
                  Lab Starter Complete!
                </div>
                <p className="font-display text-lg font-extrabold text-[#111827]">
                  You scored {starterScore} / {starterQuestions.length} · Streak:{' '}
                  {db.settings.schedule.starterStreaksByStudent?.[student.code]?.streak ?? 1} day
                  {(db.settings.schedule.starterStreaksByStudent?.[student.code]?.streak ?? 1) === 1
                    ? ''
                    : 's'}
                  !
                </p>
                <p className="text-xs text-slate-700">
                  Your brain is warmed up and ready for today’s Computing mission. (+15 Coins &amp; +15 XP)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStarterOpen(false)}
                className="studio-btn-primary text-xs px-4 py-2"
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
              <p className="font-display text-sm sm:text-base font-extrabold text-[#111827]">
                {currentStarterQ.prompt}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {currentStarterQ.options.map((opt, idx) => {
                  const picked = starterChosen === idx;
                  const isCorrect = idx === currentStarterQ.correctIndex;
                  let cls =
                    'border-slate-200 bg-[#F7F6F2] text-slate-900 hover:border-[#2554D4] hover:bg-[#EEF3FF]';
                  if (starterChosen !== null) {
                    if (isCorrect) {
                      cls = 'border-[#0F8B6D] bg-[#ECFBF6] text-[#0B6650]';
                    } else if (picked) {
                      cls = 'border-[#E04E32] bg-rose-50 text-rose-900';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={starterChosen !== null}
                      onClick={() => handleChooseStarterOption(currentStarterQ, idx)}
                      className={`rounded-xl border-2 px-3.5 py-2.5 text-left text-xs sm:text-sm font-bold transition-all ${cls}`}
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
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <strong>Quick Tip:</strong> {currentStarterQ.explanation}
                </p>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Expanded My Bug Journal Fix-It Book */}
      {journalOpen && (
        <div className="rounded-2xl border-2 border-[#E04E32]/60 bg-white p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#E04E32]">
                Mistake-to-Mastery Fix-It Book
              </p>
              <h3 className="font-display text-base font-extrabold text-[#111827]">
                My Bug Journal ({openBugs.length} Open · {fixedBugsCount} Fixed)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setJournalOpen(false)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close Bug Journal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {justFixedBanner && (
            <div className="rounded-xl border border-[#0F8B6D] bg-[#ECFBF6] px-3.5 py-2 text-xs font-extrabold text-[#0B6650]">
              ✓ {justFixedBanner}
            </div>
          )}

          {openBugs.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center space-y-1">
              <p className="font-display text-sm font-extrabold text-emerald-950">
                Zero Unfixed Bugs — Clean Code Champion!
              </p>
              <p className="text-xs text-emerald-800">
                Whenever you miss a Check-In quiz question, it lands here automatically so you can learn from it and earn +20 Growth Mindset Coins when you fix it.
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
                    className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-extrabold text-slate-600 border border-slate-200">
                        {bug.lessonTitle}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#0F8B6D]">
                        Fix to earn +20 Coins
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-extrabold text-[#111827]">
                      {bug.questionPrompt}
                    </p>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {bug.options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleRetryBug(bug, idx)}
                          className={`rounded-lg border px-3 py-2 text-left text-xs font-bold transition-colors ${
                            lastTry === idx && idx !== bug.correctIndex
                              ? 'border-[#E04E32] bg-rose-50 text-rose-900'
                              : 'border-slate-300 bg-white text-slate-800 hover:border-[#2554D4] hover:bg-[#EEF3FF]'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}. {opt}
                        </button>
                      ))}
                    </div>
                    {wrongTry && (
                      <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] text-amber-950">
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
