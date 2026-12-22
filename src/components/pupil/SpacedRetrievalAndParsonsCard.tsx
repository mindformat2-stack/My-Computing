import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, QuizQuestion, Student, Unit } from '../../types/afl';
import { isQuizQuestion } from '../../utils/aflHelpers';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { HouseStyleIcon } from '../shared/SchoolBrandMark';

interface Props {
  student: Student;
  activeUnit: Unit;
  activeLesson: Lesson;
}

interface ParsonsStep {
  id: string;
  label: string;
  tone: string;
}

const PARSONS_BY_YEAR: Record<string, { title: string; predictPrompt: string; ordered: ParsonsStep[]; scrambledOrder: number[] }> = {
  'Year 3': {
    title: 'Sequence Puzzle — Scratch Sprite Greeting',
    predictPrompt: 'Arrange the blocks in the exact order so the sprite starts, moves forward, plays a note, and says hello.',
    ordered: [
      { id: 'y3-1', label: 'when [green flag] clicked', tone: 'bg-[#FFF8EB] border-[#D98A16] text-[#9A5D0A]' },
      { id: 'y3-2', label: 'move (20) steps', tone: 'bg-[#EEF3FF] border-[#2554D4] text-[#1A3DA0]' },
      { id: 'y3-3', label: 'play sound [Chime] until done', tone: 'bg-[#FFF1EE] border-[#E04E32] text-[#B2361F]' },
      { id: 'y3-4', label: 'say [Hello NIS West Bay!] for (2) secs', tone: 'bg-[#ECFBF6] border-[#0F8B6D] text-[#0B6650]' },
    ],
    scrambledOrder: [2, 0, 3, 1],
  },
  'Year 4': {
    title: 'Count-Controlled Loop — Drawing a Square in Logo',
    predictPrompt: 'Order the steps so the turtle clears the screen, drops the pen, repeats 4 sides, and finishes cleanly.',
    ordered: [
      { id: 'y4-1', label: 'CS  (Clear Screen & reset turtle home)', tone: 'bg-[#FFF8EB] border-[#D98A16] text-[#9A5D0A]' },
      { id: 'y4-2', label: 'PD  (Pen Down so lines appear)', tone: 'bg-[#EEF3FF] border-[#2554D4] text-[#1A3DA0]' },
      { id: 'y4-3', label: 'REPEAT 4 [ FD 100 RT 90 ]', tone: 'bg-[#ECFBF6] border-[#0F8B6D] text-[#0B6650]' },
      { id: 'y4-4', label: 'PU  (Pen Up after square completes)', tone: 'bg-[#FFF1EE] border-[#E04E32] text-[#B2361F]' },
    ],
    scrambledOrder: [1, 3, 0, 2],
  },
  'Year 5': {
    title: 'Selection Branch — Quiz Score Checker',
    predictPrompt: 'Arrange the PRIMM blocks so the quiz asks the question first, checks the condition, and awards points only when true.',
    ordered: [
      { id: 'y5-1', label: 'ask [What is the capital of Qatar?] and wait', tone: 'bg-blue-100 border-blue-400 text-blue-950' },
      { id: 'y5-2', label: 'if <(answer) = [Doha]> then', tone: 'bg-amber-100 border-amber-400 text-amber-950' },
      { id: 'y5-3', label: '  change [score] by (1) & say [Correct!]', tone: 'bg-emerald-100 border-emerald-400 text-emerald-950' },
      { id: 'y5-4', label: 'else  say [Good try — the capital is Doha!]', tone: 'bg-rose-100 border-rose-400 text-rose-950' },
    ],
    scrambledOrder: [2, 3, 0, 1],
  },
  'Year 6': {
    title: 'Variables & Initialisation — High-Score Game Setup',
    predictPrompt: 'Order the steps so variables initialise safely BEFORE the game loop starts, preventing leftover scores from earlier runs.',
    ordered: [
      { id: 'y6-1', label: 'when [green flag] clicked', tone: 'bg-amber-100 border-amber-400 text-amber-950' },
      { id: 'y6-2', label: 'set [score] to (0) & set [lives] to (3)', tone: 'bg-orange-100 border-orange-400 text-orange-950' },
      { id: 'y6-3', label: 'forever: if <touching [Gem]?> change [score] by (1)', tone: 'bg-emerald-100 border-emerald-400 text-emerald-950' },
      { id: 'y6-4', label: 'if <(lives) = (0)> broadcast [Game Over]', tone: 'bg-rose-100 border-rose-400 text-rose-950' },
    ],
    scrambledOrder: [3, 1, 2, 0],
  },
};

export function SpacedRetrievalAndParsonsCard({ student, activeUnit, activeLesson }: Props) {
  const db = useAfLDatabase();
  const liveTeacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;

  // 1. Spaced Retrieval Question ("Brain Boost") — prioritises teacher custom questions for this lesson,
  //    or pulls a flashback question from an earlier lesson in this unit / year group.
  const retrievalItem = useMemo<{
    sourceLabel: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  } | null>(() => {
    const customList = (db.settings.schedule.customQuestionsByLesson?.[activeLesson.id] ?? []).filter(
      (q) => q.active
    );
    if (customList.length > 0) {
      const q = customList[0];
      return {
        sourceLabel: `Teacher Challenge · ${q.bloomLevel}`,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.misconceptionTag
          ? `Key check (${q.bloomLevel}): watch out for "${q.misconceptionTag}".`
          : `Well done tackling ${liveTeacherName}'s ${q.bloomLevel} challenge!`,
      };
    }

    const earlierLessons = db.lessons
      .filter((l) => l.unitId === activeUnit.id && l.lessonNumber < activeLesson.lessonNumber)
      .sort((a, b) => b.lessonNumber - a.lessonNumber);

    for (const l of earlierLessons) {
      const q = l.gameData.find(isQuizQuestion) as QuizQuestion | undefined;
      if (q) {
        return {
          sourceLabel: `Flashback · Lesson ${l.lessonNumber}: ${l.title}`,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        };
      }
    }

    const otherYearUnits = db.units.filter(
      (u) => u.yearGroup === student.yearGroup && u.id !== activeUnit.id && !u.isArchived
    );
    for (const u of otherYearUnits) {
      const lesson = db.lessons.find((l) => l.unitId === u.id);
      const q = lesson?.gameData.find(isQuizQuestion) as QuizQuestion | undefined;
      if (q && lesson) {
        return {
          sourceLabel: `Spaced Retrieval · ${u.title}`,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        };
      }
    }
    return null;
  }, [db.lessons, db.units, db.settings.schedule.customQuestionsByLesson, activeLesson, activeUnit, student.yearGroup, liveTeacherName]);

  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  // 2. Parsons Block Ordering challenge
  const parsonsSpec = PARSONS_BY_YEAR[student.yearGroup] ?? PARSONS_BY_YEAR['Year 3'];
  const [orderIds, setOrderIds] = useState<string[]>(() =>
    parsonsSpec.scrambledOrder.map((idx) => parsonsSpec.ordered[idx].id)
  );
  const [parsonsResult, setParsonsResult] = useState<'idle' | 'correct' | 'try-again'>('idle');

  // Reset interactive state whenever the active lesson or year group changes
  useEffect(() => {
    setSelectedChoice(null);
  }, [activeLesson.id]);

  useEffect(() => {
    setOrderIds(parsonsSpec.scrambledOrder.map((idx) => parsonsSpec.ordered[idx].id));
    setParsonsResult('idle');
  }, [student.yearGroup, activeLesson.id, parsonsSpec]);

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= orderIds.length) return;
    setOrderIds((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setParsonsResult('idle');
  };

  const handleChooseRetrieval = (idx: number) => {
    if (selectedChoice !== null || !retrievalItem) return;
    setSelectedChoice(idx);
    if (idx === retrievalItem.correctIndex) {
      dataService.awardActivityReward(student.code, {
        activityKey: `brain_boost_${activeLesson.id}`,
        label: `Brain Boost Retrieval (${activeLesson.title})`,
        coins: 10,
        gems: 0,
        xpBonus: 12,
      });
    }
  };

  const checkParsonsOrder = () => {
    const expected = parsonsSpec.ordered.map((s) => s.id);
    const matches = orderIds.every((id, i) => id === expected[i]);
    setParsonsResult(matches ? 'correct' : 'try-again');
    if (matches) {
      dataService.awardActivityReward(student.code, {
        activityKey: `parsons_${student.yearGroup}_${activeLesson.id}`,
        label: `Parsons Code Puzzle (${student.yearGroup})`,
        coins: 12,
        gems: 1,
        xpBonus: 15,
      });
    }
  };

  const resetParsons = () => {
    setOrderIds(parsonsSpec.scrambledOrder.map((idx) => parsonsSpec.ordered[idx].id));
    setParsonsResult('idle');
  };

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 no-print">
      {/* Brain Boost — Spaced Retrieval Card */}
      {retrievalItem && (
        <div className="studio-card lesson-frame-cobalt p-5 space-y-3 bg-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FF] border border-[#2554D4]/25 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#1A3DA0]">
              <HouseStyleIcon id="revision-hub" className="h-4 w-4" />
              Brain Boost · Memory Retrieval
            </span>
            <span className="text-[11px] font-bold text-[#475467] truncate">
              {retrievalItem.sourceLabel}
            </span>
          </div>
          <p className="text-sm font-extrabold text-[#111827] leading-snug">
            {retrievalItem.prompt}
          </p>
          <div className="space-y-1.5">
            {retrievalItem.options.map((opt, idx) => {
              const isSelected = selectedChoice === idx;
              const isCorrect = idx === retrievalItem.correctIndex;
              let btnCls = 'border-slate-200 bg-[#F7F6F2] text-[#111827] hover:border-[#2554D4] hover:bg-[#EEF3FF]/60';
              if (selectedChoice !== null) {
                if (isCorrect) {
                  btnCls = 'border-[#0F8B6D] bg-[#ECFBF6] text-[#0B6650] font-bold';
                } else if (isSelected) {
                  btnCls = 'border-[#E04E32] bg-[#FFF1EE] text-[#B2361F]';
                } else {
                  btnCls = 'border-slate-200 bg-white text-slate-400';
                }
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleChooseRetrieval(idx)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${btnCls}`}
                >
                  <span>
                    <strong className="font-mono mr-1.5">{String.fromCharCode(65 + idx)}.</strong>
                    {opt}
                  </span>
                  {selectedChoice !== null && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F8B6D]" />
                  )}
                  {selectedChoice !== null && isSelected && !isCorrect && (
                    <XCircle className="h-4 w-4 shrink-0 text-[#E04E32]" />
                  )}
                </button>
              );
            })}
          </div>
          {selectedChoice !== null && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                selectedChoice === retrievalItem.correctIndex
                  ? 'border-[#0F8B6D]/40 bg-[#ECFBF6] text-[#0B6650]'
                  : 'border-[#D98A16]/40 bg-[#FFF8EB] text-[#9A5D0A]'
              }`}
            >
              <Sparkles className="inline h-3.5 w-3.5 mr-1" />
              {retrievalItem.explanation}
            </div>
          )}
        </div>
      )}

      {/* Parsons Code Ordering / PRIMM Predict Card */}
      <div className="studio-card lesson-frame-emerald p-5 space-y-3 bg-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFBF6] border border-[#0F8B6D]/25 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#0B6650]">
            <HouseStyleIcon id="loop-selection" className="h-4 w-4" />
            Parsons Code Puzzle · {student.yearGroup}
          </span>
          <button
            type="button"
            onClick={resetParsons}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
        <div>
          <p className="text-sm font-extrabold text-slate-900">{parsonsSpec.title}</p>
          <p className="text-xs text-slate-600 mt-0.5">{parsonsSpec.predictPrompt}</p>
        </div>

        <div className="space-y-1.5">
          {orderIds.map((id, idx) => {
            const step = parsonsSpec.ordered.find((s) => s.id === id);
            if (!step) return null;
            return (
              <div
                key={id}
                className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-xs font-mono font-bold ${step.tone}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/80 text-[10px] font-black text-slate-800">
                    {idx + 1}
                  </span>
                  <span className="truncate">{step.label}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveBlock(idx, -1)}
                    aria-label="Move block up"
                    className="rounded-lg bg-white/80 p-1 text-slate-800 hover:bg-white disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderIds.length - 1}
                    onClick={() => moveBlock(idx, 1)}
                    aria-label="Move block down"
                    className="rounded-lg bg-white/80 p-1 text-slate-800 hover:bg-white disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={checkParsonsOrder}
            className="studio-btn-primary text-xs px-3.5 py-1.5"
          >
            Check Code Order
          </button>
          {parsonsResult === 'correct' && (
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Spot on! Your algorithm runs in the right sequence.
            </span>
          )}
          {parsonsResult === 'try-again' && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
              Almost there — check which block must run first!
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
