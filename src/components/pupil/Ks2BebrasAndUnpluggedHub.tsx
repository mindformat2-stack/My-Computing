import { CheckCircle2, Cpu, Layers, Printer, Puzzle, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import {
  BAREFOOT_UNPLUGGED_CARDS,
  BEBRAS_PUZZLES,
  buildUnpluggedCardsPrintHtml,
  type CtPillarId,
} from '../../utils/ks2ExcellenceEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface Ks2BebrasAndUnpluggedHubProps {
  student?: Student;
}

const PILLAR_LABELS: Array<{ id: 'all' | CtPillarId; label: string }> = [
  { id: 'all', label: 'All Pillars (12)' },
  { id: 'decomposition', label: 'Decomposition' },
  { id: 'pattern', label: 'Pattern Recognition' },
  { id: 'abstraction', label: 'Abstraction' },
  { id: 'algorithms', label: 'Algorithms' },
];

export function Ks2BebrasAndUnpluggedHub({ student }: Ks2BebrasAndUnpluggedHubProps) {
  const bebrasProgress = useAfLSelector((d) => d.settings.schedule.bebrasProgress);
  const savedSolved = useMemo(
    () => new Set(student ? bebrasProgress?.[student.code]?.solvedPuzzleIds ?? [] : []),
    [bebrasProgress, student]
  );

  const [mode, setMode] = useState<'bebras' | 'unplugged'>('bebras');
  const [pillarFilter, setPillarFilter] = useState<'all' | CtPillarId>('all');
  const [selectedPuzzleId, setSelectedPuzzleId] = useState<string>(BEBRAS_PUZZLES[0].id);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [localSolved, setLocalSolved] = useState<string[]>([]);

  const filteredPuzzles = useMemo(
    () =>
      pillarFilter === 'all'
        ? BEBRAS_PUZZLES
        : BEBRAS_PUZZLES.filter((p) => p.pillar === pillarFilter),
    [pillarFilter]
  );

  const rawActivePuzzle =
    filteredPuzzles.find((p) => p.id === selectedPuzzleId) ??
    filteredPuzzles[0] ??
    BEBRAS_PUZZLES[0];

  const activePuzzle = useMemo(() => {
    const shuf = shuffleQuestionOptions(rawActivePuzzle.options, rawActivePuzzle.correctIndex);
    return {
      ...rawActivePuzzle,
      options: shuf.options,
      correctIndex: shuf.correctIndex,
    };
  }, [rawActivePuzzle]);

  const isSolved = (id: string) => savedSolved.has(id) || localSolved.includes(id);
  const totalSolvedCount = BEBRAS_PUZZLES.filter((p) => isSolved(p.id)).length;

  const handleChooseOption = (idx: number) => {
    setPickedIndex(idx);
    const correct = idx === activePuzzle.correctIndex;
    if (correct && !localSolved.includes(activePuzzle.id)) {
      setLocalSolved((prev) => [...prev, activePuzzle.id]);
    }
    if (student) {
      dataService.recordPupilBebrasAttempt(student.code, activePuzzle.id, correct);
    }
  };

  const handlePrintUnplugged = () => {
    printHtmlDocument({
      title: 'KS2 Barefoot Unplugged Computing Activity Cards',
      subtitle: `${SCHOOL_INFO.schoolName} · Screen-Free Computational Thinking Pack (8 Cards)`,
      documentType: 'Unplugged Computing Cards',
      bodyHtml: buildUnpluggedCardsPrintHtml(),
      landscape: false,
    });
  };

  return (
    <div className="space-y-4">
      <div className="liquid-glass-card rounded-2xl p-4 sm:p-5">
        <div className="relative z-10 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60">
              <Puzzle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                Bebras Computational Thinking &amp; Unplugged Computing Hub
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Sharpen Decomposition, Pattern Recognition, Abstraction, and Algorithms with UK Bebras-style puzzles and printable screen-free Barefoot cards.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-emerald-200 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 text-xs font-extrabold text-emerald-900 dark:text-emerald-200 tabular-nums">
              Solved: {totalSolvedCount} / {BEBRAS_PUZZLES.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-700/70 pt-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode('bebras')}
              className={`min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border-b-4 px-4 text-xs font-extrabold active:border-b-0 active:translate-y-[3px] transition-all duration-150 ${
                mode === 'bebras'
                  ? 'border-slate-950 bg-slate-900 dark:bg-blue-700 dark:border-blue-900 text-white'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              Bebras Logic Puzzles (12)
            </button>
            <button
              type="button"
              onClick={() => setMode('unplugged')}
              className={`min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border-b-4 px-4 text-xs font-extrabold active:border-b-0 active:translate-y-[3px] transition-all duration-150 ${
                mode === 'unplugged'
                  ? 'border-slate-950 bg-slate-900 dark:bg-blue-700 dark:border-blue-900 text-white'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Barefoot Unplugged Cards (8)
            </button>
          </div>

          {mode === 'unplugged' && (
            <button
              type="button"
              onClick={handlePrintUnplugged}
              className="studio-btn-secondary min-h-[48px] px-4 text-xs border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
            >
              <Printer className="h-3.5 w-3.5" />
              Print A4 Unplugged Deck
            </button>
          )}
        </div>
        </div>
      </div>

      {mode === 'bebras' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left selector list */}
          <div className="liquid-glass-card lg:col-span-5 rounded-2xl p-4">
            <div className="relative z-10 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {PILLAR_LABELS.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    setPillarFilter(pl.id);
                    setPickedIndex(null);
                  }}
                  className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition ${
                    pillarFilter === pl.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {pl.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredPuzzles.map((p) => {
                const active = p.id === activePuzzle.id;
                const solved = isSolved(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPuzzleId(p.id);
                      setPickedIndex(null);
                    }}
                    className={`w-full min-h-[48px] text-left rounded-xl border p-3 transition flex items-center justify-between gap-2 ${
                      active
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/60'
                        : 'border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">{p.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        {p.pillar} · {p.tier}
                      </p>
                    </div>
                    {solved && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </button>
                );
              })}
            </div>
            </div>
          </div>

          {/* Right active challenge stage */}
          <div className="liquid-glass-card lg:col-span-7 rounded-2xl p-5">
            <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-blue-700 dark:text-blue-300">
                {activePuzzle.pillar} · {activePuzzle.tier}
              </span>
              {isSolved(activePuzzle.id) && (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Mastered
                </span>
              )}
            </div>

            <h3 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {activePuzzle.title}
            </h3>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">{activePuzzle.story}</p>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 px-4 py-3 font-mono text-xs sm:text-sm text-emerald-300 overflow-x-auto">
              {activePuzzle.visualClue}
            </div>

            <div className="space-y-2">
              {activePuzzle.options.map((opt, idx) => {
                const picked = pickedIndex === idx;
                const isRight = idx === activePuzzle.correctIndex;
                let cls =
                  'border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 hover:border-blue-300 hover:bg-blue-50/40 dark:hover:bg-slate-800';
                if (pickedIndex !== null) {
                  if (picked && isRight) {
                    cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                  } else if (picked && !isRight) {
                    cls = 'border-red-400 bg-red-50 dark:bg-red-950/60 text-red-950 dark:text-red-100';
                  } else if (isRight) {
                    cls = 'border-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleChooseOption(idx)}
                    className={`w-full min-h-[48px] text-left rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition flex items-center justify-between gap-3 ${cls}`}
                  >
                    <span>
                      <span className="font-mono text-slate-400 mr-2">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </span>
                    {picked && isRight && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {picked && !isRight && (
                      <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {pickedIndex !== null && (
              <div
                className={`rounded-xl border p-3.5 text-xs sm:text-sm leading-relaxed ${
                  pickedIndex === activePuzzle.correctIndex
                    ? 'border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100'
                    : 'border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100'
                }`}
              >
                <p className="font-extrabold">
                  {pickedIndex === activePuzzle.correctIndex
                    ? 'Spot on! Brilliant computational thinking.'
                    : 'Close! Let’s trace the logic together:'}
                </p>
                <p className="mt-1">{activePuzzle.explanation}</p>
              </div>
            )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {BAREFOOT_UNPLUGGED_CARDS.map((card) => (
            <article
              key={card.id}
              className="liquid-glass-card rounded-2xl p-4"
            >
              <div className="relative z-10 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="text-blue-700 dark:text-blue-300">{card.pillar}</span>
                  <span className="text-slate-500 dark:text-slate-300">
                    {card.yearGroup} · {card.duration}
                  </span>
                </div>
                <h3 className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                  {card.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  <strong>Materials:</strong> {card.materials}
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {card.steps.map((st) => (
                    <li key={st}>{st}</li>
                  ))}
                </ol>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
