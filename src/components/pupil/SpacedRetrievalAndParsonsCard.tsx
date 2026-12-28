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
import { dataService, useAfLSelector } from '../../services/dataService';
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
  const teacherProfile = useAfLSelector((s) => s.settings.teacherProfile);
  const customQuestionsByLesson = useAfLSelector(
    (s) => s.settings.schedule.customQuestionsByLesson
  );
  const bugJournalEntries = useAfLSelector((s) => s.settings.schedule.bugJournalEntries);
  const allLessons = useAfLSelector((s) => s.lessons);
  const liveTeacherName = sanitiseTeacherProfile(teacherProfile).displayName;

  // 1. Spaced Retrieval Question ("Brain Boost") — Bug Journal first, then teacher challenge, then earlier unit lesson
  const retrievalItem = useMemo<{
    sourceLabel: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    bugId?: string;
  } | null>(() => {
    // Priority 0: Pupil's own unresolved Bug Journal item in this unit/lesson
    const matchingBug = (bugJournalEntries ?? [])
      .filter((b) => {
        if (b.studentCode !== student.code || b.fixedAt) return false;
        if (restrictToCurrentLesson) return b.lessonId === activeLesson.id;
        return b.unitId === activeUnit.id;
      })
      .sort((a, b) => b.missedAt.localeCompare(a.missedAt))[0];

    if (matchingBug && matchingBug.options.length >= 2) {
      const shuf = shuffleQuestionOptions(matchingBug.options, matchingBug.correctIndex);
      return {
        sourceLabel: `Bug Journal Retrieval · ${matchingBug.lessonTitle}`,
        prompt: matchingBug.questionPrompt,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: matchingBug.explanation,
        bugId: matchingBug.id,
      };
    }

    const customList = (customQuestionsByLesson?.[activeLesson.id] ?? []).filter(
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
      const earlierLessons = allLessons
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
    allLessons,
    bugJournalEntries,
    customQuestionsByLesson,
    student.code,
    activeLesson,
    activeUnit,
    restrictToCurrentLesson,
    liveTeacherName,
  ]);

  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  // 2. Unit-Aligned Parsons Block Ordering challenge (24 unique KS2 unit puzzles + Y5-Y6 distractors)
  const parsonsSpec = useMemo(
    () => getUnitParsonsPuzzle(activeUnit, student.yearGroup),
    [activeUnit, student.yearGroup]
  );
  const allParsonsSteps = useMemo(
    () =>
      parsonsSpec.distractor
        ? [...parsonsSpec.ordered, parsonsSpec.distractor]
        : parsonsSpec.ordered,
    [parsonsSpec]
  );
  const buildInitialOrder = useMemo(
    () => () => {
      const base = parsonsSpec.scrambledOrder.map((idx) => parsonsSpec.ordered[idx].id);
      if (parsonsSpec.distractor) {
        // Insert distractor at index 2 so it never sits predictably first or last
        base.splice(2, 0, parsonsSpec.distractor.id);
      }
      return base;
    },
    [parsonsSpec]
  );

  const [orderIds, setOrderIds] = useState<string[]>(() => buildInitialOrder());
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [parsonsResult, setParsonsResult] = useState<'idle' | 'correct' | 'try-again'>('idle');
  const [parsonsHint, setParsonsHint] = useState<string | null>(null);

  // 3. PRIMM Predict / Variable Trace Table challenge (All 24 KS2 units!)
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
    setOrderIds(buildInitialOrder());
    setExcludedIds([]);
    setParsonsResult('idle');
    setParsonsHint(null);
  }, [activeUnit.id, activeLesson.id, buildInitialOrder]);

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
    setParsonsHint(null);
  };

  const toggleExcludeBlock = (id: string) => {
    magicSoundFx.playTap();
    setExcludedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setParsonsResult('idle');
    setParsonsHint(null);
  };

  const handleChooseRetrieval = (idx: number) => {
    if (selectedChoice !== null || !retrievalItem) return;
    setSelectedChoice(idx);
    if (idx === retrievalItem.correctIndex) {
      magicSoundFx.playSuccess();
      if (retrievalItem.bugId) {
        dataService.markBugJournalFixed(retrievalItem.bugId, student.code);
      }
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
    const activeIds = orderIds.filter((id) => !excludedIds.includes(id));
    const hasDistractor = Boolean(parsonsSpec.distractor);
    const distractorExcluded =
      !hasDistractor || excludedIds.includes(parsonsSpec.distractor!.id);
    const matches =
      distractorExcluded &&
      activeIds.length === expected.length &&
      activeIds.every((id, i) => id === expected[i]);

    setParsonsResult(matches ? 'correct' : 'try-again');
    if (matches) {
      setParsonsHint(null);
      magicSoundFx.playSuccess();
      dataService.awardActivityReward(student.code, {
        activityKey: `parsons_${activeUnit.id}_${activeLesson.id}`,
        label: `Unit Parsons Puzzle (${activeUnit.title})`,
        coins: 12,
        gems: 1,
        xpBonus: 15,
      });
    } else {
      if (hasDistractor && !distractorExcluded) {
        setParsonsHint('Spot the 1 buggy distractor block and click "Exclude" first!');
      } else if (hasDistractor && activeIds.length !== expected.length) {
        setParsonsHint(`Keep exactly ${expected.length} valid blocks and exclude only the 1 distractor.`);
      } else {
        setParsonsHint('Almost there — check which step must happen first!');
      }
      magicSoundFx.playGentleMiss();
    }
  };

  const resetParsons = () => {
    setOrderIds(buildInitialOrder());
    setExcludedIds([]);
    setParsonsResult('idle');
    setParsonsHint(null);
  };

  return (
    <section className="space-y-4 no-print">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Brain Boost — Shuffled Spaced Retrieval Card */}
        {retrievalItem && (
          <div className="studio-card lesson-frame-cobalt p-5 space-y-3 bg-white">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-systems-tint border border-strand-systems/25 px-2.5 py-0.5 text-xs font-black uppercase tracking-wider text-strand-systems-deep">
                <HouseStyleIcon id="revision-hub" className="h-4 w-4" />
                Brain Boost · Memory Retrieval
              </span>
              <span className="text-xs font-bold text-ink-secondary truncate">
                {retrievalItem.sourceLabel}
              </span>
            </div>
            <p className="text-sm font-extrabold text-ink-primary leading-snug">
              {retrievalItem.prompt}
            </p>
            <div className="space-y-1.5">
              {retrievalItem.options.map((opt, idx) => {
                const isSelected = selectedChoice === idx;
                const isCorrect = idx === retrievalItem.correctIndex;
                let btnCls =
                  'border-slate-200 bg-canvas text-ink-primary hover:border-strand-systems hover:bg-strand-systems-tint/60';
                if (selectedChoice !== null) {
                  if (isCorrect) {
                    btnCls = 'border-strand-programming bg-strand-programming-tint text-strand-programming-deep font-bold';
                  } else if (isSelected) {
                    btnCls = 'border-strand-media bg-strand-media-tint text-strand-media-deep';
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
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-strand-programming" />
                    )}
                    {selectedChoice !== null && isSelected && !isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0 text-strand-media" />
                    )}
                  </button>
                );
              })}
            </div>
            {selectedChoice !== null && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  selectedChoice === retrievalItem.correctIndex
                    ? 'border-strand-programming/40 bg-strand-programming-tint text-strand-programming-deep'
                    : 'border-strand-data/40 bg-strand-data-tint text-strand-data-deep'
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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-programming-tint border border-strand-programming/25 px-2.5 py-0.5 text-xs font-black uppercase tracking-wider text-strand-programming-deep">
              <HouseStyleIcon id="loop-selection" className="h-4 w-4" />
              Unit Parsons Puzzle · {student.yearGroup}
            </span>
            <button
              type="button"
              onClick={resetParsons}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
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
            {(() => {
              let activeRank = 0;
              return orderIds.map((id, idx) => {
                const step = allParsonsSteps.find((s) => s.id === id);
                if (!step) return null;
                const isExcluded = excludedIds.includes(id);
                if (!isExcluded) activeRank += 1;
                return (
                  <div
                    key={id}
                    className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-xs font-mono font-bold transition-colors ${
                      isExcluded
                        ? 'border-dashed border-slate-300 bg-slate-100/70 text-slate-400 line-through'
                        : step.tone
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/90 text-xs font-black text-slate-800 border border-slate-200">
                        {isExcluded ? '×' : activeRank}
                      </span>
                      <span className="break-words leading-snug">{step.label}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {parsonsSpec.distractor && (
                        <button
                          type="button"
                          onClick={() => toggleExcludeBlock(id)}
                          aria-label={isExcluded ? 'Restore block' : 'Exclude distractor block'}
                          className={`rounded-lg border px-2 py-1 text-xs font-sans font-bold transition-colors ${
                            isExcluded
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 no-underline'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700'
                          }`}
                        >
                          {isExcluded ? 'Keep' : 'Exclude'}
                        </button>
                      )}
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
              });
            })()}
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
                {parsonsSpec.distractor
                  ? 'Spot on! Buggy distractor excluded and all 4 steps in exact order.'
                  : 'Spot on! Your steps run in the exact right order.'}
              </span>
            )}
            {parsonsResult === 'try-again' && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
                {parsonsHint ?? 'Almost there — check which step must happen first!'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* PRIMM Variable Trace Table (Year 5 & Year 6 Programming / Data Units) */}
      {traceChallenge && (
        <div className="studio-card border-2 border-blue-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-systems-tint border border-blue-200 px-2.5 py-0.5 text-xs font-black uppercase tracking-wider text-strand-systems-deep">
              <Cpu className="h-3.5 w-3.5" />
              {traceChallenge.title}
            </span>
            <span className="font-mono text-xs font-bold text-slate-500">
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
                  let cls = 'border-slate-200 bg-canvas text-slate-900 hover:border-blue-500';
                  if (selectedTrace !== null) {
                    if (isRight) cls = 'border-strand-programming bg-strand-programming-tint text-strand-programming-deep font-bold';
                    else if (isSel) cls = 'border-strand-media bg-strand-media-tint text-strand-media-deep';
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
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-strand-programming" />
                      )}
                      {selectedTrace !== null && isSel && !isRight && (
                        <XCircle className="h-4 w-4 shrink-0 text-strand-media" />
                      )}
                    </button>
                  );
                })}
              </div>
              {selectedTrace !== null && (
                <p className="rounded-xl border border-blue-200 bg-strand-systems-tint/70 px-3 py-2 text-xs font-semibold text-strand-systems-deep">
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
