import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Maximize2,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
  Star,
  Timer,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService } from '../../services/dataService';
import type {
  BugQuestion,
  Lesson,
  QuizQuestion,
  SequenceQuestion,
  Student,
  Unit,
} from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import {
  LUXURY_TIMER_PRESETS,
  type ClassroomTimerController,
} from './LuxuryClassroomTimer';
import { PrismSelect } from '../shared/PrismSelect';

interface LessonOralQuestion {
  id: string;
  category: string;
  prompt: string;
  keyPoint: string;
}

interface SessionPointEntry {
  awardId: string;
  studentCode: string;
  studentName: string;
  points: number;
}

interface ProjectorSpotlightSectionProps {
  selectedClass: string;
  activeUnit: Unit;
  activeLesson: Lesson;
  presentPupils: Student[];
  timer: ClassroomTimerController;
  onOpenFullscreenTimer: () => void;
}

function buildGeneralLessonQuestions(unit: Unit, lesson: Lesson): LessonOralQuestion[] {
  const items: LessonOralQuestion[] = [];
  const toolName = unit.softwareTool || 'our Computing tool';

  // 1. Big Idea oral check
  if (lesson.homePack?.bigIdea) {
    items.push({
      id: `${lesson.id}_big_idea`,
      category: 'Big Idea',
      prompt: `In your own words, what is the main idea of today’s lesson: “${lesson.title}”?`,
      keyPoint: lesson.homePack.bigIdea,
    });
  }

  // 2. Learning Objective checks (first 2 objectives)
  lesson.objectives.slice(0, 2).forEach((obj, idx) => {
    const cleanObj = obj.text.replace(/^I can\s+/i, '').replace(/\.$/, '');
    const matchingStep = lesson.homePack?.stepByStep?.[idx];
    items.push({
      id: `${lesson.id}_obj_${obj.id}`,
      category: `Objective ${idx + 1}`,
      prompt: `How can we ${cleanObj.charAt(0).toLowerCase()}${cleanObj.slice(1)}?`,
      keyPoint: matchingStep || obj.text,
    });
  });

  // 3. Key Vocabulary checks (up to 3 words from the unit word wall)
  const words = (unit.wordWall ?? []).slice(0, 3);
  words.forEach((word, idx) => {
    items.push({
      id: `${lesson.id}_vocab_${idx}`,
      category: 'Key Word',
      prompt: `What does the Computing keyword “${word.term}” mean, and where do we see it in today’s work?`,
      keyPoint: `${word.term}: ${word.definition}`,
    });
  });

  // 4. Worked Example / Practical tool question
  if (lesson.homePack?.workedExample) {
    const { title, walkthrough, takeaway } = lesson.homePack.workedExample;
    items.push({
      id: `${lesson.id}_practical`,
      category: 'Practical Step',
      prompt: `If a classmate is starting today’s task in ${toolName}, what key step should they remember?`,
      keyPoint: `${title}: ${takeaway || walkthrough}`,
    });
  }

  // 4b. Lesson Plenary Question (when available)
  if (lesson.teachingAids?.plenaryQuestion) {
    items.push({
      id: `${lesson.id}_plenary`,
      category: 'Plenary Discussion',
      prompt: lesson.teachingAids.plenaryQuestion,
      keyPoint: lesson.homePack?.bigIdea || lesson.learningObjective,
    });
  }

  // 5. Pull up to 2 thinking prompts directly from lesson game data
  if (Array.isArray(lesson.gameData) && lesson.gameData.length > 0) {
    if (lesson.gameType === 'quiz') {
      const quizItems = (lesson.gameData as QuizQuestion[]).slice(0, 2);
      quizItems.forEach((q, idx) => {
        const answer = q.options?.[q.correctIndex] ?? '';
        items.push({
          id: `${lesson.id}_quiz_${idx}`,
          category: 'Lesson Check',
          prompt: q.prompt,
          keyPoint: answer ? `${answer} — ${q.explanation}` : q.explanation,
        });
      });
    } else if (lesson.gameType === 'bug') {
      const bugItems = (lesson.gameData as BugQuestion[]).slice(0, 1);
      bugItems.forEach((b, idx) => {
        const bugLine = b.codeLines?.[b.bugLineIndex] ?? '';
        items.push({
          id: `${lesson.id}_bug_${idx}`,
          category: 'Spot the Bug',
          prompt: `${b.prompt} What should we check first when debugging?`,
          keyPoint: bugLine ? `Look at: “${bugLine}” — ${b.explanation}` : b.explanation,
        });
      });
    } else if (lesson.gameType === 'sequence') {
      const seqItems = (lesson.gameData as SequenceQuestion[]).slice(0, 1);
      seqItems.forEach((s, idx) => {
        items.push({
          id: `${lesson.id}_seq_${idx}`,
          category: 'Order of Steps',
          prompt: s.prompt,
          keyPoint: s.steps.length > 0 ? `Correct order: ${s.steps.join(' → ')}` : s.explanation,
        });
      });
    }
  }

  // 6. Stretch / Exceeding challenge discussion question
  if (lesson.exceedingChallenge?.prompt) {
    const ec = lesson.exceedingChallenge;
    const ecAnswer = ec.options?.[ec.correctIndex] ?? '';
    items.push({
      id: `${lesson.id}_stretch`,
      category: 'Stretch Question',
      prompt: ec.prompt,
      keyPoint: ecAnswer
        ? `${ecAnswer} — ${ec.explanation}`
        : ec.explanation || 'Encourage pupils to explain their reasoning step by step.',
    });
  }

  // Guaranteed fallback so there is always at least one question
  if (items.length === 0) {
    items.push({
      id: `${lesson.id}_fallback`,
      category: 'Lesson Check',
      prompt: `What is one important Computing skill you practised in “${lesson.title}” today?`,
      keyPoint: `Relate answers back to ${unit.title} and ${toolName}.`,
    });
  }

  return items;
}

const POINT_BUTTONS = [
  { pts: 1, label: '+1 pt', className: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  { pts: 2, label: '+2 pts', className: 'bg-strand-programming hover:bg-strand-programming-deep text-white' },
  { pts: 3, label: '+3 pts', className: 'bg-strand-systems hover:bg-strand-systems text-white' },
  { pts: 5, label: '+5 pts', className: 'bg-amber-500 hover:bg-amber-600 text-slate-950' },
] as const;

export function ProjectorSpotlightSection({
  selectedClass,
  activeUnit,
  activeLesson,
  presentPupils,
  timer,
  onOpenFullscreenTimer,
}: ProjectorSpotlightSectionProps) {
  const [fairDraw, setFairDraw] = useState(true);
  const [calledCodes, setCalledCodes] = useState<string[]>([]);
  const [spotlightCode, setSpotlightCode] = useState<string>('');
  const [isSpinning, setIsSpinning] = useState(false);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [revealAnswer, setRevealAnswer] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customDraft, setCustomDraft] = useState('');
  const [activeCustomQuestion, setActiveCustomQuestion] = useState<string | null>(null);

  const [lastAwardBanner, setLastAwardBanner] = useState<{
    awardId: string;
    studentCode: string;
    studentName: string;
    points: number;
    totalPoints: number;
  } | null>(null);
  const [sessionAwards, setSessionAwards] = useState<SessionPointEntry[]>([]);

  const spinIntervalRef = useRef<number | null>(null);
  const spinTimeoutRef = useRef<number | null>(null);
  const bannerTimeoutRef = useRef<number | null>(null);

  const questions = useMemo(
    () => buildGeneralLessonQuestions(activeUnit, activeLesson),
    [activeUnit, activeLesson]
  );

  // Reset pool & question index cleanly when class or lesson changes
  useEffect(() => {
    setCalledCodes([]);
    setSpotlightCode('');
    setQuestionIndex(0);
    setRevealAnswer(false);
    setActiveCustomQuestion(null);
    setShowCustomInput(false);
    setCustomDraft('');
    setSessionAwards([]);
    setLastAwardBanner(null);
  }, [selectedClass, activeLesson.id]);

  // Clean up any active timers on unmount
  useEffect(() => {
    return () => {
      if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current);
      if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current);
      if (bannerTimeoutRef.current) window.clearTimeout(bannerTimeoutRef.current);
    };
  }, []);

  // Ensure spotlightCode stays valid if attendance changes
  const spotlightStudent = useMemo(
    () => presentPupils.find((p) => p.code === spotlightCode) ?? null,
    [presentPupils, spotlightCode]
  );

  const remainingPool = useMemo(() => {
    if (!fairDraw) return presentPupils;
    const calledSet = new Set(calledCodes);
    const uncalled = presentPupils.filter((p) => !calledSet.has(p.code));
    return uncalled.length > 0 ? uncalled : presentPupils;
  }, [presentPupils, calledCodes, fairDraw]);

  const uncalledCount = useMemo(() => {
    const calledSet = new Set(calledCodes);
    return presentPupils.filter((p) => !calledSet.has(p.code)).length;
  }, [presentPupils, calledCodes]);

  const currentQuestion = questions[questionIndex % questions.length] ?? questions[0];

  const handlePickRandomStudent = () => {
    if (presentPupils.length === 0 || isSpinning) return;

    if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current);
    if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current);

    // Choose the final winner up front from remainingPool (avoiding immediate repeat when possible)
    let candidates = remainingPool;
    if (candidates.length > 1 && spotlightCode) {
      candidates = candidates.filter((p) => p.code !== spotlightCode);
    }
    const winner = candidates[Math.floor(Math.random() * candidates.length)] ?? presentPupils[0];

    setIsSpinning(true);
    setLastAwardBanner(null);

    let tick = 0;
    spinIntervalRef.current = window.setInterval(() => {
      const preview = presentPupils[Math.floor(Math.random() * presentPupils.length)];
      if (preview) setSpotlightCode(preview.code);
      if (tick % 2 === 0 && timer.soundEnabled) {
        magicSoundFx.playTap();
      }
      tick += 1;
    }, 75);

    spinTimeoutRef.current = window.setTimeout(() => {
      if (spinIntervalRef.current) {
        window.clearInterval(spinIntervalRef.current);
        spinIntervalRef.current = null;
      }
      setSpotlightCode(winner.code);
      setIsSpinning(false);
      if (fairDraw) {
        setCalledCodes((prev) => {
          const presentCodes = new Set(presentPupils.map((p) => p.code));
          const validPrev = prev.filter((c) => presentCodes.has(c));
          const hadRemaining = presentPupils.some((p) => !validPrev.includes(p.code));
          if (!hadRemaining) {
            return [winner.code];
          }
          return validPrev.includes(winner.code) ? validPrev : [...validPrev, winner.code];
        });
      }
      if (timer.soundEnabled) magicSoundFx.playSpellMatch(2);
    }, 560);
  };

  const handleManualSelect = (code: string) => {
    if (!code) return;
    setSpotlightCode(code);
    setLastAwardBanner(null);
  };

  const handleAwardPoints = (points: number) => {
    if (!spotlightStudent || isSpinning) return;
    const reasonText = activeCustomQuestion
      ? `Class Q&A: ${activeCustomQuestion.slice(0, 95)}`
      : `Class Q&A (${currentQuestion.category})`;

    const result = dataService.awardClassroomPoints({
      studentCode: spotlightStudent.code,
      points,
      reason: reasonText,
      lessonId: activeLesson.id,
      lessonTitle: `L${activeLesson.lessonNumber}: ${activeLesson.title}`,
    });

    if (!result) return;

    if (timer.soundEnabled) {
      if (points >= 3) magicSoundFx.playVictoryFanfare();
      else magicSoundFx.playSpellMatch(points);
    }

    const displayLabel = spotlightStudent.profile?.preferredName || spotlightStudent.displayName;
    setLastAwardBanner({
      awardId: result.award.id,
      studentCode: spotlightStudent.code,
      studentName: displayLabel,
      points,
      totalPoints: result.totalPoints,
    });
    setSessionAwards((prev) => [
      {
        awardId: result.award.id,
        studentCode: spotlightStudent.code,
        studentName: displayLabel,
        points,
      },
      ...prev,
    ]);

    if (bannerTimeoutRef.current) window.clearTimeout(bannerTimeoutRef.current);
    bannerTimeoutRef.current = window.setTimeout(() => {
      setLastAwardBanner(null);
    }, 6000);
  };

  const handleUndoLastAward = () => {
    if (!lastAwardBanner) return;
    dataService.undoClassroomPointAward(lastAwardBanner.studentCode, lastAwardBanner.awardId);
    setSessionAwards((prev) => prev.filter((e) => e.awardId !== lastAwardBanner.awardId));
    setLastAwardBanner(null);
  };

  const handleStepQuestion = (delta: number) => {
    setActiveCustomQuestion(null);
    setRevealAnswer(false);
    setQuestionIndex((prev) => (prev + delta + questions.length) % questions.length);
  };

  const handleRandomQuestion = () => {
    if (questions.length <= 1) return;
    setActiveCustomQuestion(null);
    setRevealAnswer(false);
    let nextIdx = Math.floor(Math.random() * questions.length);
    if (nextIdx === questionIndex) {
      nextIdx = (nextIdx + 1) % questions.length;
    }
    setQuestionIndex(nextIdx);
    if (timer.soundEnabled) magicSoundFx.playTap();
  };

  const handleApplyCustomQuestion = () => {
    const cleaned = customDraft.trim();
    if (!cleaned) return;
    setActiveCustomQuestion(cleaned);
    setRevealAnswer(false);
    setShowCustomInput(false);
    setCustomDraft('');
  };

  // Aggregate points awarded during this projector session per pupil for a compact tally
  const sessionTally = useMemo(() => {
    const map = new Map<string, { studentCode: string; studentName: string; points: number }>();
    for (const entry of sessionAwards) {
      const existing = map.get(entry.studentCode);
      if (existing) existing.points += entry.points;
      else map.set(entry.studentCode, { ...entry });
    }
    return Array.from(map.values()).sort((a, b) => b.points - a.points);
  }, [sessionAwards]);

  const timerEnded = timer.secondsLeft === 0 && !timer.isRunning;
  const timerUrgent = timer.isRunning && timer.secondsLeft > 0 && timer.secondsLeft <= 10;

  return (
    <section className="rounded-2xl border-2 border-strand-systems-deep bg-white shadow-sm overflow-hidden">
      {/* ======================== TOP BAR: PROJECTOR CLASSROOM TIMER (START & END TIMERS) ======================== */}
      <div className="bg-slate-950 text-white px-5 py-4 sm:px-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shrink-0">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Projector Classroom Timer &amp; Live Q&amp;A
              </p>
              <p className="text-xs text-slate-300 truncate max-w-[260px] sm:max-w-sm">
                {timerEnded ? 'Timer Ended — Ready for next round' : timer.customLabel}
              </p>
            </div>
          </div>

          {/* Big Tabular Clock + Start / Pause / End / Reset / Fullscreen */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <div
              className={`rounded-xl border px-4 py-1.5 font-mono text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight ${
                timerEnded
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : timerUrgent
                    ? 'border-red-400 bg-strand-media/20 text-red-200 animate-pulse'
                    : timer.isRunning
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-white'
              }`}
            >
              {timer.formattedClock}
            </div>

            <button
              type="button"
              onClick={timer.toggleRunning}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                timer.isRunning
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              }`}
            >
              {timer.isRunning ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start Timer
                </>
              )}
            </button>

            <button
              type="button"
              onClick={timer.endTimer}
              disabled={timerEnded}
              className="inline-flex items-center gap-1.5 rounded-xl bg-strand-media px-3.5 py-2 text-xs font-extrabold text-white hover:bg-strand-media disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              title="End the current timer immediately"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              End Timer
            </button>

            <button
              type="button"
              onClick={timer.reset}
              className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 transition-colors"
              title="Reset timer to full duration"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => timer.setSoundEnabled(!timer.soundEnabled)}
              className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 transition-colors"
              title={timer.soundEnabled ? 'Mute chimes' : 'Unmute chimes'}
              aria-label={timer.soundEnabled ? 'Mute chimes' : 'Unmute chimes'}
            >
              {timer.soundEnabled ? (
                <Volume2 className="h-4 w-4 text-amber-300" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenFullscreenTimer}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap"
              title="Open fullscreen whiteboard timer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Fullscreen
            </button>
          </div>
        </div>

        {/* Quick Preset Duration Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-400 mr-1">Quick Timer:</span>
          <button
            type="button"
            onClick={() => timer.setCustomSeconds(30, '30 Sec Quick Answer', true)}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
              timer.totalSeconds === 30
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            30s
          </button>
          {LUXURY_TIMER_PRESETS.map((preset) => {
            const isSelected = timer.totalSeconds === preset.minutes * 60;
            return (
              <button
                key={preset.minutes}
                type="button"
                onClick={() => timer.selectPreset(preset.minutes, true)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {preset.minutes}m
              </button>
            );
          })}
        </div>

        {/* Thin High-Contrast Progress Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              timerEnded
                ? 'bg-emerald-400'
                : timerUrgent
                  ? 'bg-strand-media'
                  : 'bg-gradient-to-r from-amber-400 via-emerald-400 to-blue-400'
            }`}
            style={{ width: `${Math.round(timer.progressRatio * 100)}%` }}
          />
        </div>
      </div>

      {/* ======================== MAIN STAGE: RANDOM STUDENT PICKER + LESSON Q&A ======================== */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* LEFT COLUMN: RANDOM STUDENT SPOTLIGHT & AWARD POINTS */}
        <div className="lg:col-span-6 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-strand-systems-deep" />
              <h3 className="font-display text-base font-extrabold text-slate-950">
                Random Student Spotlight
              </h3>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fairDraw}
                  onChange={(e) => setFairDraw(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-strand-systems-deep focus:ring-blue-500"
                />
                <span>No repeats</span>
              </label>
              {fairDraw && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 tabular-nums">
                  {uncalledCount}/{presentPupils.length} left
                </span>
              )}
              {calledCodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCalledCodes([])}
                  className="text-strand-systems-deep hover:underline font-semibold"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Primary Pick Random Student Action + Manual Dropdown */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePickRandomStudent}
              disabled={presentPupils.length === 0 || isSpinning}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-xl bg-strand-systems px-5 py-3 text-sm font-extrabold text-white shadow-xs hover:bg-strand-systems-deep disabled:opacity-50 transition-colors"
            >
              <Shuffle className={`h-4 w-4 ${isSpinning ? 'animate-spin' : ''}`} />
              {isSpinning ? 'Choosing Student...' : 'Pick Random Student'}
            </button>

            <PrismSelect
              aria-label="Choose a specific student"
              value={spotlightCode}
              onChange={(e) => handleManualSelect(e.target.value)}
              disabled={presentPupils.length === 0 || isSpinning}
              className="studio-input py-2.5 px-3 text-xs font-semibold max-w-[190px]"
            >
              <option value="">Choose student…</option>
              {presentPupils.map((pupil) => (
                <option key={pupil.code} value={pupil.code}>
                  {pupil.displayName}
                </option>
              ))}
            </PrismSelect>
          </div>

          {/* Spotlighted Student Card */}
          {presentPupils.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
              No present students found in {selectedClass}. Check attendance on the Live AfL Grid.
            </div>
          ) : spotlightStudent ? (
            <div
              className={`rounded-2xl border-2 p-5 transition-all ${
                isSpinning
                  ? 'border-amber-400 bg-amber-50/70'
                  : 'border-blue-200 bg-strand-systems-tint/50'
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <ProfileAvatar
                    name={spotlightStudent.profile?.preferredName || spotlightStudent.displayName}
                    avatarDataUrl={spotlightStudent.profile?.avatarDataUrl}
                    avatarPresetId={spotlightStudent.profile?.avatarPresetId}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep">
                      {isSpinning ? 'Selecting...' : `Selected · Class ${selectedClass}`}
                    </p>
                    <h4 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 truncate">
                      {spotlightStudent.displayName}
                    </h4>
                    {spotlightStudent.profile?.preferredName &&
                      spotlightStudent.profile.preferredName !== spotlightStudent.displayName && (
                        <p className="text-xs font-medium text-slate-600">
                          Known as {spotlightStudent.profile.preferredName}
                        </p>
                      )}
                  </div>
                </div>

                {/* Live Saved Profile Points Badge */}
                <div className="shrink-0 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-center tabular-nums">
                  <div className="inline-flex items-center gap-1 font-mono text-lg font-extrabold text-amber-800">
                    <Star className="h-4 w-4 fill-amber-500 text-amber-600" />
                    {spotlightStudent.profile?.classroomPoints ?? 0}
                  </div>
                  <div className="text-xs font-bold uppercase tracking-wide text-amber-900">
                    Profile Pts
                  </div>
                </div>
              </div>

              {/* Award Points Row (Saved directly to the student's profile) */}
              <div className="mt-4 pt-4 border-t border-blue-200/80 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    Award Points (saved to profile)
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {POINT_BUTTONS.map((btn) => (
                    <button
                      key={btn.pts}
                      type="button"
                      disabled={isSpinning}
                      onClick={() => handleAwardPoints(btn.pts)}
                      className={`rounded-xl py-2.5 text-xs sm:text-sm font-extrabold shadow-xs transition-transform active:scale-95 disabled:opacity-50 ${btn.className}`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-blue-200 bg-strand-systems-tint/30 p-6 text-center space-y-1.5">
              <p className="font-display text-base font-extrabold text-slate-900">
                Ready for Class Q&amp;A!
              </p>
              <p className="text-xs text-slate-600">
                Tap <strong>Pick Random Student</strong> to spotlight a pupil from {selectedClass}{' '}
                ({presentPupils.length} present) and award points straight to their profile.
              </p>
            </div>
          )}

          {/* Crisp Save Confirmation with Undo */}
          {lastAwardBanner && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-700 shrink-0" />+{lastAwardBanner.points}{' '}
                {lastAwardBanner.points === 1 ? 'point' : 'points'} saved to{' '}
                {lastAwardBanner.studentName}’s profile (Total: {lastAwardBanner.totalPoints} pts)
              </span>
              <button
                type="button"
                onClick={handleUndoLastAward}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-white px-2.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
              >
                <Undo2 className="h-3 w-3" />
                Undo
              </button>
            </div>
          )}

          {/* Compact Tally of Points Awarded in This Session */}
          {sessionTally.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Awarded This Lesson
              </p>
              <div className="flex flex-wrap gap-1.5">
                {sessionTally.slice(0, 8).map((entry) => (
                  <span
                    key={entry.studentCode}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 tabular-nums"
                  >
                    <span>{entry.studentName}</span>
                    <span className="text-amber-700">+{entry.points}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: GENERAL LESSON QUESTIONS DECK */}
        <div className="lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4 bg-slate-50/40">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-strand-systems-deep" />
                <h3 className="font-display text-base font-extrabold text-slate-950">
                  Lesson Question Prompt
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-strand-systems-tint px-2.5 py-1 text-xs font-extrabold text-strand-systems-deep">
                  {activeCustomQuestion ? 'Teacher Question' : currentQuestion.category}
                </span>
                {!activeCustomQuestion && (
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    {questionIndex + 1} / {questions.length}
                  </span>
                )}
              </div>
            </div>

            {/* Big Readable Whiteboard Question Card */}
            <div className="rounded-2xl border-2 border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
              <p className="font-display text-lg sm:text-xl font-extrabold leading-snug text-slate-950">
                {activeCustomQuestion ?? currentQuestion.prompt}
              </p>

              {/* Reveal Key Point / Answer Toggle (only for lesson bank questions) */}
              {!activeCustomQuestion && (
                <div>
                  <button
                    type="button"
                    onClick={() => setRevealAnswer((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors"
                  >
                    {revealAnswer ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-slate-600" />
                        Hide Key Point
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 text-strand-systems-deep" />
                        Reveal Key Point
                      </>
                    )}
                  </button>

                  {revealAnswer && (
                    <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold leading-relaxed text-emerald-950">
                      {currentQuestion.keyPoint}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Optional Custom Teacher Question Input */}
            {showCustomInput && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-white p-3">
                <input aria-label="Type your own question for the class"
                  type="text"
                  value={customDraft}
                  onChange={(e) => setCustomDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyCustomQuestion();
                    }
                  }}
                  placeholder="Type your own question for the class..."
                  className="studio-input flex-1 min-w-[180px] text-xs"
                  maxLength={200}
                />
                <button
                  type="button"
                  onClick={handleApplyCustomQuestion}
                  disabled={!customDraft.trim()}
                  className="studio-btn-primary text-xs px-3.5 py-2 disabled:opacity-40"
                >
                  Show on Board
                </button>
              </div>
            )}
          </div>

          {/* Question Navigation Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStepQuestion(-1)}
                className="studio-btn-secondary text-xs px-3 py-2"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={handleRandomQuestion}
                className="studio-btn-secondary text-xs px-3 py-2"
              >
                <Shuffle className="h-3.5 w-3.5 text-strand-systems-deep" />
                Random Question
              </button>
              <button
                type="button"
                onClick={() => handleStepQuestion(1)}
                className="studio-btn-secondary text-xs px-3 py-2"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCustomInput((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <PenLine className="h-3.5 w-3.5 text-strand-systems-deep" />
              {showCustomInput ? 'Close Custom' : 'Custom Question'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
