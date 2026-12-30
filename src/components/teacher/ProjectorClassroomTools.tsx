import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Circle,
  Eye,
  Flag,
  Laptop,
  LogOut,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  Lesson,
  ProjectorExitPoll,
  QuizQuestion,
  SchoolHouseId,
  Student,
  Unit,
} from '../../types/afl';
import { getLessonKeyWords } from '../../utils/aflHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  normaliseSchoolHouse,
  SCHOOL_HOUSE_LIST,
  SCHOOL_HOUSES,
} from '../../utils/profileHelpers';

// ============================================================================
// 1. VISUAL NOISE / FOCUS MODE INDICATOR (PAIRS WITH NETSUPPORT LOCK/UNLOCK)
// ============================================================================
export type FocusModeId = 'none' | 'eyes-front' | 'quiet-coding' | 'save-logoff';

interface FocusPreset {
  id: FocusModeId;
  shortLabel: string;
  headline: string;
  subline: string;
  bannerClass: string;
  btnActiveClass: string;
}

const FOCUS_PRESETS: FocusPreset[] = [
  {
    id: 'eyes-front',
    shortLabel: 'Eyes Front',
    headline: 'TEACHER TALKING · EYES TO THE FRONT',
    subline: 'Hands off keyboards & mice — listen carefully to the demonstration.',
    bannerClass: 'border-strand-systems-deep bg-arcade-surface text-white',
    btnActiveClass: 'bg-strand-systems text-white border-strand-systems-deep',
  },
  {
    id: 'quiet-coding',
    shortLabel: 'Quiet Coding',
    headline: 'QUIET INDEPENDENT COMPUTING TIME',
    subline: 'Work calmly on your own PC. Use Silent Hand if you need help.',
    bannerClass: 'border-emerald-700 bg-emerald-800 text-white',
    btnActiveClass: 'bg-emerald-700 text-white border-emerald-800',
  },
  {
    id: 'save-logoff',
    shortLabel: 'Save & Log Off',
    headline: 'SAVE YOUR WORK, CLOSE APPS & LOG OFF',
    subline: 'Tuck chairs neatly under the desk and place headphones on the monitor.',
    bannerClass: 'border-strand-media-deep bg-strand-media-deep text-white',
    btnActiveClass: 'bg-strand-media-deep text-white border-strand-media-deep',
  },
];

export function ProjectorFocusBanner({ selectedClass }: { selectedClass?: string }) {
  const db = useAfLDatabase();
  const [mode, setMode] = useState<FocusModeId>('none');
  const pushedSignal = db.settings.schedule.pushedFocusSignal ?? null;

  const isPushedForMode =
    mode !== 'none' &&
    pushedSignal?.mode === mode &&
    (!selectedClass || !pushedSignal.className || pushedSignal.className === selectedClass);

  const activePreset = FOCUS_PRESETS.find((p) => p.id === mode) ?? null;

  const handleSelect = (nextMode: FocusModeId) => {
    const toggled = mode === nextMode ? 'none' : nextMode;
    setMode(toggled);
    if (toggled === 'none' && pushedSignal) {
      dataService.clearFocusSignal();
    }
    magicSoundFx.playTap();
  };

  const handlePushToPupils = (targetMode: Exclude<FocusModeId, 'none'>) => {
    dataService.pushFocusSignal({
      mode: targetMode,
      ...(selectedClass ? { className: selectedClass } : {}),
      allowAtHome: false,
    });
    magicSoundFx.playTap();
  };

  const handleClearAll = () => {
    setMode('none');
    dataService.clearFocusSignal();
    magicSoundFx.playTap();
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
            Classroom Focus Signal
          </span>
          {pushedSignal && (
            <span className="text-xs font-semibold text-strand-systems-deep">
              · Live on {pushedSignal.className ? `Class ${pushedSignal.className}` : 'All Pupils'} screens
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {FOCUS_PRESETS.map((preset) => {
            const active = mode === preset.id;
            const pushedHere = pushedSignal?.mode === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelect(preset.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  active || pushedHere
                    ? preset.btnActiveClass
                    : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                {preset.id === 'eyes-front' && <Eye className="h-3.5 w-3.5" />}
                {preset.id === 'quiet-coding' && <Laptop className="h-3.5 w-3.5" />}
                {preset.id === 'save-logoff' && <LogOut className="h-3.5 w-3.5" />}
                {preset.shortLabel}
              </button>
            );
          })}
          {(mode !== 'none' || pushedSignal) && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              title="Hide focus banner and clear from pupil screens"
            >
              <X className="h-3.5 w-3.5" />
              Hide
            </button>
          )}
        </div>
      </div>

      {activePreset && activePreset.id !== 'none' && (
        <div
          className={`rounded-2xl border-2 px-6 py-4 shadow-sm flex flex-wrap items-center justify-between gap-3 ${activePreset.bannerClass}`}
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 shrink-0">
              {activePreset.id === 'eyes-front' && <VolumeX className="h-6 w-6 text-amber-300" />}
              {activePreset.id === 'quiet-coding' && <Laptop className="h-6 w-6 text-emerald-200" />}
              {activePreset.id === 'save-logoff' && <LogOut className="h-6 w-6 text-amber-200" />}
            </div>
            <div>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                {activePreset.headline}
              </h3>
              <p className="text-xs sm:text-sm text-white/90 font-medium mt-0.5">
                {activePreset.subline}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isPushedForMode ? (
              <button
                type="button"
                onClick={() => dataService.updateScheduleSettings({ pushedFocusSignal: null })}
                className="rounded-xl bg-emerald-500/25 border border-emerald-200/50 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500/35 transition-colors whitespace-nowrap"
              >
                Pushed to {selectedClass ? `Class ${selectedClass}` : 'Pupils'} · Stop Pushing
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handlePushToPupils(activePreset.id as Exclude<FocusModeId, 'none'>)}
                className="rounded-xl bg-white px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-100 transition-colors whitespace-nowrap"
              >
                Push to {selectedClass ? `Class ${selectedClass}` : 'Pupil Screens'}
              </button>
            )}
            <button
              type="button"
              onClick={handleClearAll}
              className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25 transition-colors whitespace-nowrap"
            >
              Clear Banner
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. STEP-BY-STEP TASK CHECKLIST & KEY VOCABULARY SPOTLIGHT
// ============================================================================
interface ProjectorStepsAndVocabPanelProps {
  activeUnit: Unit;
  activeLesson: Lesson;
}

export function ProjectorStepsAndVocabPanel({
  activeUnit,
  activeLesson,
}: ProjectorStepsAndVocabPanelProps) {
  const steps = useMemo(() => {
    const raw = activeLesson.homePack?.stepByStep ?? [];
    if (raw.length > 0) return raw.slice(0, 6);
    return activeLesson.objectives.map((o) => o.text);
  }, [activeLesson]);

  const wordWall = useMemo(
    () => getLessonKeyWords(activeUnit, activeLesson),
    [activeUnit, activeLesson]
  );

  const [completedIndices, setCompletedIndices] = useState<number[]>([]);
  const [vocabStart, setVocabStart] = useState(0);
  const [vocabCount, setVocabCount] = useState<1 | 2 | 3>(3);

  useEffect(() => {
    setCompletedIndices([]);
    setVocabStart(0);
  }, [activeLesson.id, activeUnit.id]);

  const toggleStep = (idx: number) => {
    setCompletedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
    magicSoundFx.playTap();
  };

  const visibleWords = useMemo(() => {
    if (wordWall.length === 0) return [];
    const count = Math.min(vocabCount, wordWall.length);
    const result = [];
    for (let i = 0; i < count; i += 1) {
      result.push(wordWall[(vocabStart + i) % wordWall.length]);
    }
    return result;
  }, [wordWall, vocabStart, vocabCount]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Step-by-Step Practical Task Checklist */}
      <section className="lg:col-span-7 rounded-2xl border-2 border-slate-900 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep">
              Practical Lesson Checklist
            </p>
            <h3 className="font-display text-lg font-extrabold text-slate-950">
              What To Do Next ({completedIndices.length}/{steps.length} done)
            </h3>
          </div>
          {completedIndices.length > 0 && (
            <button
              type="button"
              onClick={() => setCompletedIndices([])}
              className="studio-btn-secondary text-xs px-3 py-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Steps
            </button>
          )}
        </div>

        <ol className="space-y-2.5">
          {steps.map((step, idx) => {
            const done = completedIndices.includes(idx);
            const isNext = !done && completedIndices.length === idx;
            return (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() => toggleStep(idx)}
                  className={`w-full text-left flex items-start gap-3.5 rounded-xl border-2 px-4 py-3.5 transition-all ${
                    done
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                      : isNext
                        ? 'border-strand-systems-deep bg-strand-systems-tint/70 text-slate-950'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {done ? (
                      <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    ) : (
                      <Circle className={`h-6 w-6 ${isNext ? 'text-strand-systems-deep' : 'text-slate-400'}`} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Step {idx + 1} {isNext ? '· Current Step' : ''}
                    </span>
                    <p
                      className={`text-base font-bold leading-snug ${
                        done ? 'line-through opacity-75' : ''
                      }`}
                    >
                      {step}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Right: Key Vocabulary Spotlight (1-3 Huge Words) */}
      <section className="lg:col-span-5 rounded-2xl border-2 border-strand-systems-deep bg-strand-systems-tint/40 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-strand-systems-deep" />
              <h3 className="font-display text-lg font-extrabold text-slate-950">
                Key Words Spotlight
              </h3>
            </div>
            <p className="mt-0.5 text-xs font-semibold text-strand-systems-deep">
              Lesson {activeLesson.lessonNumber} only · {wordWall.length} key term
              {wordWall.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {([1, 2, 3] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setVocabCount(n)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  vocabCount === n
                    ? 'bg-strand-systems text-white'
                    : 'bg-white text-slate-700 border border-slate-300'
                }`}
              >
                {n}
              </button>
            ))}
            {wordWall.length > vocabCount && (
              <button
                type="button"
                onClick={() => setVocabStart((prev) => (prev + vocabCount) % wordWall.length)}
                className="ml-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-strand-systems"
              >
                Next Words
              </button>
            )}
          </div>
        </div>

        {visibleWords.length === 0 ? (
          <p className="text-sm text-slate-600">
            No key vocabulary terms defined for Lesson {activeLesson.lessonNumber} yet.
          </p>
        ) : (
          <div className="space-y-3">
            {visibleWords.map((item) => (
              <div
                key={item.term}
                className="rounded-xl border-2 border-blue-200 bg-white px-5 py-4 shadow-xs"
              >
                <div className="font-display text-2xl font-extrabold text-strand-systems-deep tracking-tight">
                  {item.term}
                </div>
                <p className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-700">
                  {item.definition}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ============================================================================
// 3. QUICK LESSON EXIT TICKET / LIVE ANONYMOUS POLL
// ============================================================================
interface ProjectorExitPollPanelProps {
  selectedClass: string;
  activeLesson: Lesson;
  activePoll: ProjectorExitPoll | null | undefined;
}

export function ProjectorExitPollPanel({
  selectedClass,
  activeLesson,
  activePoll,
}: ProjectorExitPollPanelProps) {
  const firstQuiz =
    activeLesson.gameType === 'quiz' && activeLesson.gameData.length > 0
      ? (activeLesson.gameData[0] as QuizQuestion)
      : null;

  const [pollMode, setPollMode] = useState<'thumbs' | 'abcd'>('thumbs');
  const [questionDraft, setQuestionDraft] = useState(
    `How confident do you feel with today’s lesson: ${activeLesson.title}?`
  );
  const [abcdOptions, setAbcdOptions] = useState<string[]>([
    firstQuiz?.options?.[0] || 'Option A',
    firstQuiz?.options?.[1] || 'Option B',
    firstQuiz?.options?.[2] || 'Option C',
    firstQuiz?.options?.[3] || 'Option D',
  ]);

  useEffect(() => {
    const q =
      activeLesson.gameType === 'quiz' && activeLesson.gameData.length > 0
        ? (activeLesson.gameData[0] as QuizQuestion)
        : null;
    if (pollMode === 'abcd' && q) {
      setQuestionDraft(q.prompt);
      setAbcdOptions([
        q.options[0] || 'Option A',
        q.options[1] || 'Option B',
        q.options[2] || 'Option C',
        q.options[3] || 'Option D',
      ]);
    } else if (pollMode === 'thumbs') {
      setQuestionDraft(`How confident do you feel with today’s lesson: ${activeLesson.title}?`);
    }
  }, [activeLesson, pollMode]);

  const isForThisClass = Boolean(activePoll && activePoll.className === selectedClass);

  const handleLaunchPoll = () => {
    const options =
      pollMode === 'thumbs'
        ? ['Thumbs Up — I got it!', 'Middle — Almost there', 'Thumbs Down — Need more practice']
        : abcdOptions.map((o, i) => `${['A', 'B', 'C', 'D'][i]}: ${o.trim() || `Choice ${i + 1}`}`);
    dataService.startExitPoll({
      className: selectedClass,
      lessonId: activeLesson.id,
      question: questionDraft.trim() || `Exit check for ${activeLesson.title}`,
      mode: pollMode,
      options,
    });
    magicSoundFx.playTap();
  };

  const pollStats = useMemo(() => {
    if (!activePoll || !isForThisClass) return null;
    const counts = activePoll.options.map((_, idx) => {
      const manual = activePoll.manualCounts[idx] ?? 0;
      const online = Object.values(activePoll.studentVotes).filter((v) => v === idx).length;
      return manual + online;
    });
    const total = counts.reduce((a, b) => a + b, 0);
    return { counts, total };
  }, [activePoll, isForThisClass]);

  const barColors = [
    'bg-emerald-600 text-white',
    'bg-amber-400 text-slate-950',
    'bg-strand-media text-white',
    'bg-strand-systems text-white',
  ];

  return (
    <section className="rounded-2xl border-2 border-slate-900 bg-white p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-strand-systems text-white shrink-0">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep">
              Anonymous Live Exit Ticket · Class {selectedClass}
            </p>
            <h3 className="font-display text-lg font-extrabold text-slate-950">
              Quick End-of-Lesson Class Poll
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPollMode('thumbs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border ${
              pollMode === 'thumbs'
                ? 'border-strand-systems-deep bg-strand-systems text-white'
                : 'border-slate-300 bg-slate-50 text-slate-700'
            }`}
          >
            <ThumbsUp className="h-3.5 w-3.5" />
            Thumbs Check
          </button>
          <button
            type="button"
            onClick={() => setPollMode('abcd')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border ${
              pollMode === 'abcd'
                ? 'border-strand-systems-deep bg-strand-systems text-white'
                : 'border-slate-300 bg-slate-50 text-slate-700'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            A / B / C / D
          </button>
        </div>
      </div>

      {/* Poll Setup or Active Live Poll */}
      {!isForThisClass || !activePoll ? (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Exit Question shown on Projector &amp; Pupil Portals
            </label>
            <input aria-label="Ask one quick exit question"
              type="text"
              value={questionDraft}
              onChange={(e) => setQuestionDraft(e.target.value)}
              maxLength={200}
              className="studio-input w-full text-sm font-semibold"
              placeholder="Ask one quick exit question..."
            />
          </div>

          {pollMode === 'abcd' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {abcdOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-strand-systems text-xs font-extrabold text-white">
                    {['A', 'B', 'C', 'D'][idx]}
                  </span>
                  <input aria-label="Answer option"
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...abcdOptions];
                      next[idx] = e.target.value;
                      setAbcdOptions(next);
                    }}
                    className="studio-input flex-1 text-xs"
                    maxLength={80}
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Pupils in {selectedClass} can vote anonymously from their screen, or you can tap hands-up counts directly on the board.
            </p>
            <button
              type="button"
              onClick={handleLaunchPoll}
              className="studio-btn-primary text-xs px-4 py-2"
            >
              Launch Live Poll
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-blue-200 bg-strand-systems-tint/50 px-5 py-4">
            <p className="font-display text-xl font-extrabold text-slate-950">
              {activePoll.question}
            </p>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  activePoll.isOpen
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-700 text-white'
                }`}
              >
                {activePoll.isOpen ? 'Poll Open' : 'Poll Closed'} · {pollStats?.total ?? 0} votes
              </span>
              {activePoll.isOpen && (
                <button
                  type="button"
                  onClick={() => dataService.closeExitPoll()}
                  className="studio-btn-secondary text-xs px-3 py-1.5"
                >
                  Close Poll
                </button>
              )}
              <button
                type="button"
                onClick={() => dataService.clearExitPoll()}
                className="studio-btn-secondary text-xs px-3 py-1.5 text-strand-media-deep"
              >
                New Poll
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {activePoll.options.map((label, idx) => {
              const count = pollStats?.counts[idx] ?? 0;
              const pct =
                pollStats && pollStats.total > 0
                  ? Math.round((count / pollStats.total) * 100)
                  : 0;
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-300 bg-white p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-base font-extrabold text-slate-950">
                      {activePoll.mode === 'thumbs' && idx === 0 && (
                        <ThumbsUp className="h-4 w-4 text-emerald-600" />
                      )}
                      {activePoll.mode === 'thumbs' && idx === 2 && (
                        <ThumbsDown className="h-4 w-4 text-strand-media" />
                      )}
                      {label}
                    </span>

                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-mono text-sm font-extrabold text-slate-900">
                        {count} ({pct}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => dataService.adjustExitPollManualCount(idx, -1)}
                        className="rounded-lg border border-slate-300 bg-slate-50 p-1 text-slate-700 hover:bg-slate-200"
                        title="Subtract 1 hands-up count"
                        aria-label={`Decrease count for ${label}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => dataService.adjustExitPollManualCount(idx, 1)}
                        className="rounded-lg bg-slate-900 p-1 text-white hover:bg-strand-systems"
                        title="Add 1 hands-up count"
                        aria-label={`Increase count for ${label}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="h-7 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    <div
                      className={`h-full flex items-center px-3 text-xs font-extrabold transition-all duration-300 ${
                        barColors[idx % barColors.length]
                      }`}
                      style={{ width: `${Math.max(pct > 0 ? 8 : 0, pct)}%` }}
                    >
                      {pct >= 12 ? `${pct}%` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

// ============================================================================
// 4. HOUSE POINTS TALLY (BELL · WRIGHT · EDISON · CURIE) & LIVE CLASS POINTS
// ============================================================================
interface ProjectorHouseTallyPanelProps {
  selectedClass: string;
  classStudents: Student[];
  allStudents: Student[];
}

const CLASS_POINT_PRESETS = [
  'Quiet Lab Entry',
  'Focused Coding',
  'Superb Teamwork',
  '100% Logged Off Neatly',
];

export function ProjectorHouseTallyPanel({
  selectedClass,
  classStudents,
  allStudents,
}: ProjectorHouseTallyPanelProps) {
  const db = useAfLDatabase();
  const [scope, setScope] = useState<'class' | 'school'>('class');
  const [classReason, setClassReason] = useState<string>(CLASS_POINT_PRESETS[0]);
  const [classAwardFlash, setClassAwardFlash] = useState<string | null>(null);

  const pool = scope === 'class' ? classStudents : allStudents;
  const savedHouseBonuses = db.settings.schedule.houseBonusPoints ?? {};
  const classPointsTotal = db.settings.schedule.classPointsByClass?.[selectedClass] ?? 0;
  const recentClassAwards = useMemo(
    () =>
      (db.settings.schedule.classPointHistory ?? [])
        .filter((a) => a.className === selectedClass)
        .slice(0, 3),
    [db.settings.schedule.classPointHistory, selectedClass]
  );

  const standings = useMemo(() => {
    return SCHOOL_HOUSE_LIST.map((meta) => {
      const members = pool.filter(
        (s) => s.active && normaliseSchoolHouse(s.profile?.houseTeam) === meta.id
      );
      const savedPts = members.reduce((sum, s) => sum + (s.profile?.classroomPoints ?? 0), 0);
      const bonus = savedHouseBonuses[meta.id] ?? 0;
      return {
        meta,
        memberCount: members.length,
        savedPts,
        bonus,
        total: savedPts + bonus,
      };
    }).sort((a, b) => b.total - a.total);
  }, [pool, savedHouseBonuses]);

  const maxTotal = Math.max(1, ...standings.map((s) => s.total));

  const addHouseBonus = (house: SchoolHouseId, pts: number) => {
    dataService.awardHouseBonusPoints({ house, points: pts });
    magicSoundFx.playSpellMatch(2);
  };

  const handleAwardClassPoints = (pts: number) => {
    if (!selectedClass) return;
    const res = dataService.awardClassPoints({
      className: selectedClass,
      points: pts,
      reason: classReason,
    });
    if (res) {
      magicSoundFx.playVictoryFanfare();
      setClassAwardFlash(`+${pts} Class ${pts === 1 ? 'Point' : 'Points'} for Class ${selectedClass}!`);
      window.setTimeout(() => setClassAwardFlash(null), 2600);
    }
  };

  return (
    <section className="rounded-2xl border-2 border-slate-900 bg-white p-5 sm:p-6 shadow-sm space-y-6">
      {/* Live Teacher Class Points Banner */}
      <div className="rounded-2xl border-2 border-strand-systems/30 bg-blue-50/50 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-strand-systems text-white shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-strand-systems">
                Teacher Class Points · Team Cup
              </p>
              <h3 className="font-display text-lg font-extrabold text-slate-950">
                Class {selectedClass} —{' '}
                <span className="font-mono text-strand-systems tabular-nums">
                  {classPointsTotal} Class {classPointsTotal === 1 ? 'Point' : 'Points'}
                </span>
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[1, 2, 5, 10].map((pts) => (
              <button
                key={pts}
                type="button"
                onClick={() => handleAwardClassPoints(pts)}
                className="inline-flex items-center gap-1 rounded-xl bg-strand-systems px-3 py-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep transition-colors shadow-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />+{pts} Class {pts === 1 ? 'Pt' : 'Pts'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600">Reason:</span>
          {CLASS_POINT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setClassReason(preset)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                classReason === preset
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {preset}
            </button>
          ))}
          {classAwardFlash && (
            <span className="ml-auto rounded-lg bg-[#009E49] px-3 py-1 text-xs font-extrabold text-white">
              {classAwardFlash}
            </span>
          )}
        </div>

        {recentClassAwards.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-blue-200/70 pt-2.5 text-xs text-slate-700">
            <span className="font-bold text-slate-500">Recent:</span>
            {recentClassAwards.map((aw) => (
              <span
                key={aw.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-0.5 font-semibold"
              >
                <span className="font-mono font-extrabold text-strand-systems">+{aw.points}</span>
                <span>{aw.reason}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 4 Official School Houses Tally: Bell (Yellow), Wright (Green), Edison (Blue), Curie (Red) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE600] text-[#0A1138] border border-yellow-400 shrink-0">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
              House Computing Challenge · Bell · Wright · Edison · Curie
            </p>
            <h3 className="font-display text-lg font-extrabold text-slate-950">
              House Points Tally ({scope === 'class' ? `Class ${selectedClass}` : 'All Years'})
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScope('class')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
              scope === 'class'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-slate-50 text-slate-700'
            }`}
          >
            Class {selectedClass}
          </button>
          <button
            type="button"
            onClick={() => setScope('school')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
              scope === 'school'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-slate-50 text-slate-700'
            }`}
          >
            All Years
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {standings.map((item, rankIdx) => {
          const meta = SCHOOL_HOUSES[item.meta.id];
          const widthPct = Math.round((item.total / maxTotal) * 100);
          return (
            <div
              key={meta.id}
              className={`rounded-2xl border-2 overflow-hidden bg-white shadow-xs ${meta.softCardCls}`}
            >
              {/* Authentic School House Colour Header Banner */}
              <div
                className={`flex items-center justify-between px-4 py-2.5 ${meta.bannerBgCls} ${meta.bannerTextCls}`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/15 font-mono text-xs font-extrabold">
                    #{rankIdx + 1}
                  </span>
                  <h4 className="font-display text-lg font-black uppercase tracking-wide flex items-center gap-1.5">
                    <Shield className="h-4 w-4" />
                    {meta.name}
                  </h4>
                  <span className="text-xs font-bold opacity-85">({meta.colourName})</span>
                </div>
                <div className="font-mono text-2xl font-black tabular-nums">{item.total}</div>
              </div>

              <div className="p-4 space-y-3 bg-white/85">
                <p className="text-xs font-semibold text-slate-600 tabular-nums">
                  {item.memberCount} pupils · {item.savedPts} pupil pts · +{item.bonus} house bonus
                </p>

                <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${meta.barCls}`}
                    style={{ width: `${Math.max(item.total > 0 ? 6 : 0, widthPct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-bold text-slate-600">
                    Teacher House Points:
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 5].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => addHouseBonus(meta.id, pts)}
                        className="rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-xs font-extrabold text-slate-900 hover:bg-slate-900 hover:text-white transition-colors"
                      >
                        +{pts}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
