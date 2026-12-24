import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  getPrimmTraceForUnit,
  getUnitParsonsPuzzle,
} from '../../data/unitParsonsAndTraceBank';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, QuizQuestion, Student, Unit } from '../../types/afl';
import { isQuizQuestion } from '../../utils/aflHelpers';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { HouseStyleIcon } from '../shared/SchoolBrandMark';

interface Props {
  student: Student;
  activeUnit: Unit;
  activeLesson: Lesson;
  restrictToCurrentLesson?: boolean;
}

export function SpacedRetrievalAndParsonsCard({
  student,
  activeUnit,
  activeLesson,
  restrictToCurrentLesson = false,
}: Props) {
  const db = useAfLDatabase();
  const liveTeacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;

  // 1. Spaced Retrieval Question ("Brain Boost") — strictly scoped to the active lesson/unit!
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
      const shuf = shuffleQuestionOptions(q.options, q.correctIndex);
      return {
        sourceLabel: `Teacher Challenge · ${q.bloomLevel}`,
        prompt: q.prompt,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: q.misconceptionTag
          ? `Key check (${q.bloomLevel}): watch out for "${q.misconceptionTag}".`
          : `Well done tackling ${liveTeacherName}'s ${q.bloomLevel} challenge!`,
      };
    }

    // Only flashback to earlier lessons in the SAME active unit when not strictly locked to one lesson
    if (!restrictToCurrentLesson) {
      const earlierLessons = db.lessons
        .filter((l) => l.unitId === activeUnit.id && l.lessonNumber < activeLesson.lessonNumber)
        .sort((a, b) => b.lessonNumber - a.lessonNumber);

      for (const l of earlierLessons) {
        const q = l.gameData.find(isQuizQuestion) as QuizQuestion | undefined;
        if (q) {
          const shuf = shuffleQuestionOptions(q.options, q.correctIndex);
          return {
            sourceLabel: `Unit Flashback · Lesson ${l.lessonNumber}: ${l.title}`,
            prompt: q.prompt,
            options: shuf.options,
            correctIndex: shuf.correctIndex,
            explanation: q.explanation,
          };
        }
      }
    }

    // For Lesson 1 or strict current-lesson mode, pull a quick check from the ACTIVE lesson itself
    const currentLessonQuiz = activeLesson.gameData.find(isQuizQuestion) as QuizQuestion | undefined;
    if (currentLessonQuiz) {
      const shuf = shuffleQuestionOptions(currentLessonQuiz.options, currentLessonQuiz.correctIndex);
      return {
        sourceLabel: `Lesson ${activeLesson.lessonNumber} Quick Check`,
        prompt: currentLessonQuiz.prompt,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: currentLessonQuiz.explanation,
      };
    }

    return null;
  }, [
    db.lessons,
    db.settings.schedule.customQuestionsByLesson,
    activeLesson,
    activeUnit,
    restrictToCurrentLesson,
    liveTeacherName,
  ]);

  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  // 2. Unit-Aligned Parsons Block Ordering challenge (24 unique KS2 unit puzzles!)
  const parsonsSpec = useMemo(
    () => getUnitParsonsPuzzle(activeUnit, student.yearGroup),
    [activeUnit, student.yearGroup]
  );
  const [orderIds, setOrderIds] = useState<string[]>(() =>
    parsonsSpec.scrambledOrder.map((idx) => parsonsSpec.ordered[idx].id)
  );
  const [parsonsResult, setParsonsResult] = useState<'idle' | 'correct' | 'try-again'>('idle');

  // 3. PRIMM Variable Trace Table challenge (Year 5 & Year 6 programming/data units)
  const rawTrace = useMemo(() => getPrimmTraceForUnit(activeUnit.id), [activeUnit.id]);
  const traceChallenge = useMemo(() => {
    if (!rawTrace) return null;
    const shuf = shuffleQuestionOptions(rawTrace.options, rawTrace.correctIndex);
    return {
      ...rawTrace,
      options: shuf.options,
      correctIndex: shuf.correctIndex,
    };
  }, [rawTrace, activeUnit.id, activeLesson.id]);
  const [selectedTrace, setSelectedTrace] = useState<number | null>(null);

  useEffect(() => {
    setSelectedChoice(null);
    setSelectedTrace(null);
  }, [activeLesson.id]);

  useEffect(() => {
    setOrderIds(parsonsSpec.scrambledOrder.map((idx) => parsonsSpec.ordered[idx].id));
    setParsonsResult('idle');
  }, [activeUnit.id, activeLesson.id, parsonsSpec]);

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= orderIds.length) return;
    magicSoundFx.playTap();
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
      magicSoundFx.playSuccess();
      dataService.awardActivityReward(student.code, {
        activityKey: `brain_boost_${activeLesson.id}`,
        label: `Brain Boost Retrieval (${activeLesson.title})`,
        coins: 10,
        gems: 0,
        xpBonus: 12,
      });
    } else {
      magicSoundFx.playGentleMiss();
    }
  };

  const handleChooseTrace = (idx: number) => {
    if (selectedTrace !== null || !traceChallenge) return;
    setSelectedTrace(idx);
    if (idx === traceChallenge.correctIndex) {
      magicSoundFx.playSuccess();
      dataService.awardActivityReward(student.code, {
        activityKey: `primm_trace_${activeUnit.id}_${activeLesson.id}`,
        label: `PRIMM Variable Trace (${activeUnit.title})`,
        coins: 15,
        gems: 0,
        xpBonus: 18,
      });
    } else {
      magicSoundFx.playGentleMiss();
    }
  };

  const checkParsonsOrder = () => {
    const expected = parsonsSpec.ordered.map((s) => s.id);
    const matches = orderIds.every((id, i) => id === expected[i]);
    setParsonsResult(matches ? 'correct' : 'try-again');
    if (matches) {
      magicSoundFx.playSuccess();
      dataService.awardActivityReward(student.code, {
        activityKey: `parsons_${activeUnit.id}_${activeLesson.id}`,
        label: `Unit Parsons Puzzle (${activeUnit.title})`,
        coins: 12,
        gems: 1,
        xpBonus: 15,
      });
    } else {
      magicSoundFx.playGentleMiss();
    }
  };

  const resetParsons = () => {
    setOrderIds(parsonsSpec.scrambledOrder.map((idx) => parsonsSpec.ordered[idx].id));
    setParsonsResult('idle');
  };

  return (
    <section className="space-y-4 no-print">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Brain Boost — Shuffled Spaced Retrieval Card */}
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
                let btnCls =
                  'border-slate-200 bg-[#F7F6F2] text-[#111827] hover:border-[#2554D4] hover:bg-[#EEF3FF]/60';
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
                    className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${btnCls}`}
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

        {/* Unit-Aligned Parsons Ordering / PRIMM Predict Card */}
        <div className="studio-card lesson-frame-emerald p-5 space-y-3 bg-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFBF6] border border-[#0F8B6D]/25 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#0B6650]">
              <HouseStyleIcon id="loop-selection" className="h-4 w-4" />
              Unit Parsons Puzzle · {student.yearGroup}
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
                    <span className="break-words leading-snug">{step.label}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveBlock(idx, -1)}
                      aria-label="Move block up"
                      className="rounded-lg bg-white/80 p-1.5 text-slate-800 hover:bg-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderIds.length - 1}
                      onClick={() => moveBlock(idx, 1)}
                      aria-label="Move block down"
                      className="rounded-lg bg-white/80 p-1.5 text-slate-800 hover:bg-white disabled:opacity-30"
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
              Check Sequence
            </button>
            {parsonsResult === 'correct' && (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Spot on! Your steps run in the exact right order.
              </span>
            )}
            {parsonsResult === 'try-again' && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
                Almost there — check which step must happen first!
              </span>
            )}
          </div>
        </div>
      </div>

      {/* PRIMM Variable Trace Table (Year 5 & Year 6 Programming / Data Units) */}
      {traceChallenge && (
        <div className="studio-card border-2 border-indigo-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-indigo-900">
              <Cpu className="h-3.5 w-3.5" />
              {traceChallenge.title}
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-500">
              Variables tracked: {traceChallenge.variables.join(', ')}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <pre className="rounded-xl bg-slate-900 p-3.5 font-mono text-xs text-emerald-300 overflow-x-auto leading-relaxed">
              {traceChallenge.codeLines.map((line, i) => `${i + 1} | ${line}`).join('\n')}
            </pre>
            <div className="space-y-2">
              <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                {traceChallenge.question}
              </p>
              <div className="space-y-1.5">
                {traceChallenge.options.map((opt, idx) => {
                  const isSel = selectedTrace === idx;
                  const isRight = idx === traceChallenge.correctIndex;
                  let cls = 'border-slate-200 bg-[#F7F6F2] text-slate-900 hover:border-indigo-500';
                  if (selectedTrace !== null) {
                    if (isRight) cls = 'border-[#0F8B6D] bg-[#ECFBF6] text-[#0B6650] font-bold';
                    else if (isSel) cls = 'border-[#E04E32] bg-[#FFF1EE] text-[#B2361F]';
                    else cls = 'border-slate-200 bg-white text-slate-400';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleChooseTrace(idx)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-mono transition-colors ${cls}`}
                    >
                      <span>{opt}</span>
                      {selectedTrace !== null && isRight && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F8B6D]" />
                      )}
                      {selectedTrace !== null && isSel && !isRight && (
                        <XCircle className="h-4 w-4 shrink-0 text-[#E04E32]" />
                      )}
                    </button>
                  );
                })}
              </div>
              {selectedTrace !== null && (
                <p className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-950">
                  {traceChallenge.explanation}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
