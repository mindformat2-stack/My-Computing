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
  ThumbsDown,
  ThumbsUp,
  Trophy,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService } from '../../services/dataService';
import type {
  Lesson,
  ProjectorExitPoll,
  QuizQuestion,
  Student,
  Unit,
} from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { PUPIL_HOUSE_OPTIONS } from '../../utils/profileHelpers';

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
    bannerClass: 'border-indigo-900 bg-indigo-950 text-white',
    btnActiveClass: 'bg-indigo-800 text-white border-indigo-900',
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
    bannerClass: 'border-rose-700 bg-rose-700 text-white',
    btnActiveClass: 'bg-rose-700 text-white border-rose-800',
  },
];

export function ProjectorFocusBanner() {
  const [mode, setMode] = useState<FocusModeId>('none');
  const activePreset = FOCUS_PRESETS.find((p) => p.id === mode) ?? null;

  const handleSelect = (nextMode: FocusModeId) => {
    setMode((prev) => (prev === nextMode ? 'none' : nextMode));
    magicSoundFx.playTap();
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 shadow-xs">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
          Classroom Focus Signal
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {FOCUS_PRESETS.map((preset) => {
            const active = mode === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelect(preset.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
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
          {mode !== 'none' && (
            <button
              type="button"
              onClick={() => setMode('none')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              title="Hide focus banner"
            >
              <X className="h-3.5 w-3.5" />
              Hide
            </button>
          )}
        </div>
      </div>

      {activePreset && (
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
          <button
            type="button"
            onClick={() => setMode('none')}
            className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25 transition-colors"
          >
            Clear Banner
          </button>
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

  const wordWall = activeUnit.wordWall ?? [];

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
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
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
                        ? 'border-indigo-700 bg-indigo-50/70 text-slate-950'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {done ? (
                      <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    ) : (
                      <Circle className={`h-6 w-6 ${isNext ? 'text-indigo-700' : 'text-slate-400'}`} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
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
      <section className="lg:col-span-5 rounded-2xl border-2 border-indigo-900 bg-indigo-50/40 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-indigo-800" />
            <h3 className="font-display text-lg font-extrabold text-slate-950">
              Key Words Spotlight
            </h3>
          </div>
          <div className="flex items-center gap-1">
            {([1, 2, 3] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setVocabCount(n)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  vocabCount === n
                    ? 'bg-indigo-800 text-white'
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
                className="ml-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-indigo-800"
              >
                Next Words
              </button>
            )}
          </div>
        </div>

        {visibleWords.length === 0 ? (
          <p className="text-sm text-slate-600">No vocabulary terms defined for this unit yet.</p>
        ) : (
          <div className="space-y-3">
            {visibleWords.map((item) => (
              <div
                key={item.term}
                className="rounded-xl border-2 border-indigo-200 bg-white px-5 py-4 shadow-xs"
              >
                <div className="font-display text-2xl font-extrabold text-indigo-950 tracking-tight">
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
    'bg-rose-600 text-white',
    'bg-indigo-700 text-white',
  ];

  return (
    <section className="rounded-2xl border-2 border-slate-900 bg-white p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-800 text-white shrink-0">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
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
                ? 'border-indigo-900 bg-indigo-800 text-white'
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
                ? 'border-indigo-900 bg-indigo-800 text-white'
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
            <input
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
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-800 text-xs font-extrabold text-white">
                    {['A', 'B', 'C', 'D'][idx]}
                  </span>
                  <input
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-indigo-200 bg-indigo-50/50 px-5 py-4">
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
                className="studio-btn-secondary text-xs px-3 py-1.5 text-rose-700"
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
                        <ThumbsDown className="h-4 w-4 text-rose-600" />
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
                        className="rounded-lg bg-slate-900 p-1 text-white hover:bg-indigo-800"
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
// 4. CLASSROOM CHALLENGE / HOUSE POINTS TALLY (FALCONS, ORYX, PEARLS, DUNES)
// ============================================================================
interface ProjectorHouseTallyPanelProps {
  selectedClass: string;
  classStudents: Student[];
  allStudents: Student[];
}

const HOUSE_STYLES: Record<
  string,
  { border: string; bg: string; badge: string; bar: string }
> = {
  Falcons: {
    border: 'border-indigo-300',
    bg: 'bg-indigo-50/60',
    badge: 'bg-indigo-800 text-white',
    bar: 'bg-indigo-700',
  },
  Oryx: {
    border: 'border-emerald-300',
    bg: 'bg-emerald-50/60',
    badge: 'bg-emerald-700 text-white',
    bar: 'bg-emerald-600',
  },
  Pearls: {
    border: 'border-sky-300',
    bg: 'bg-sky-50/60',
    badge: 'bg-sky-700 text-white',
    bar: 'bg-sky-600',
  },
  Dunes: {
    border: 'border-amber-300',
    bg: 'bg-amber-50/60',
    badge: 'bg-amber-500 text-slate-950',
    bar: 'bg-amber-500',
  },
};

export function ProjectorHouseTallyPanel({
  selectedClass,
  classStudents,
  allStudents,
}: ProjectorHouseTallyPanelProps) {
  const [scope, setScope] = useState<'class' | 'school'>('class');
  const [sessionBonus, setSessionBonus] = useState<Record<string, number>>({});

  const pool = scope === 'class' ? classStudents : allStudents;

  const standings = useMemo(() => {
    return PUPIL_HOUSE_OPTIONS.map((house) => {
      const members = pool.filter((s) => s.active && s.profile?.houseTeam === house);
      const savedPts = members.reduce((sum, s) => sum + (s.profile?.classroomPoints ?? 0), 0);
      const bonus = sessionBonus[house] ?? 0;
      return {
        house,
        memberCount: members.length,
        savedPts,
        bonus,
        total: savedPts + bonus,
      };
    }).sort((a, b) => b.total - a.total);
  }, [pool, sessionBonus]);

  const maxTotal = Math.max(1, ...standings.map((s) => s.total));

  const addHouseBonus = (house: string, pts: number) => {
    setSessionBonus((prev) => ({ ...prev, [house]: (prev[house] ?? 0) + pts }));
    magicSoundFx.playSpellMatch(2);
  };

  return (
    <section className="rounded-2xl border-2 border-slate-900 bg-white p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shrink-0">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              House Computing Challenge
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
                ? 'border-indigo-900 bg-indigo-800 text-white'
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
                ? 'border-indigo-900 bg-indigo-800 text-white'
                : 'border-slate-300 bg-slate-50 text-slate-700'
            }`}
          >
            All Years
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {standings.map((item, rankIdx) => {
          const style = HOUSE_STYLES[item.house] ?? HOUSE_STYLES.Falcons;
          const widthPct = Math.round((item.total / maxTotal) * 100);
          return (
            <div
              key={item.house}
              className={`rounded-2xl border-2 p-4 space-y-3 ${style.border} ${style.bg}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold ${style.badge}`}
                  >
                    #{rankIdx + 1}
                  </span>
                  <div>
                    <h4 className="font-display text-lg font-extrabold text-slate-950 flex items-center gap-1.5">
                      <Shield className="h-4 w-4 opacity-80" />
                      {item.house}
                    </h4>
                    <p className="text-[11px] font-semibold text-slate-600">
                      {item.memberCount} pupils assigned · {item.savedPts} profile pts
                    </p>
                  </div>
                </div>
                <div className="font-mono text-2xl font-extrabold text-slate-950 tabular-nums">
                  {item.total}
                </div>
              </div>

              <div className="h-3.5 w-full overflow-hidden rounded-full bg-white border border-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                  style={{ width: `${Math.max(item.total > 0 ? 6 : 0, widthPct)}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-bold text-slate-600">
                  Live House Bonus: +{item.bonus}
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 5].map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      onClick={() => addHouseBonus(item.house, pts)}
                      className="rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-xs font-extrabold text-slate-900 hover:bg-slate-900 hover:text-white transition-colors"
                    >
                      +{pts}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
