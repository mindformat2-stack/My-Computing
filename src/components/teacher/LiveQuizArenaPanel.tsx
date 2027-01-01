import {
  CheckCircle2,
  Eye,
  Play,
  Radio,
  SkipForward,
  Square,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLiveQuizArenaStream } from '../../hooks/useLiveClassroomStream';
import { apiClient } from '../../services/apiClient';
import { useAfLDatabase } from '../../services/dataService';
import type { LiveQuizArenaQuestion, LiveQuizArenaState, YearGroup } from '../../types/afl';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import { PrismSelect } from '../shared/PrismSelect';

interface LiveQuizArenaPanelProps {
  defaultYearGroup: YearGroup;
  defaultClassName: string;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const OPTION_COLORS = [
  'bg-strand-systems text-white',
  'bg-strand-programming text-white',
  'bg-strand-data text-slate-950',
  'bg-strand-media text-white',
];

const FALLBACK_KS2_QUESTIONS: LiveQuizArenaQuestion[] = [
  {
    id: 'fb-1',
    prompt: 'What is a precise step-by-step set of instructions for a computer called?',
    options: ['A monitor screen', 'A desktop folder', 'An algorithm', 'A USB keyboard'],
    correctIndex: 2,
    explanation: 'An algorithm is a clear sequence of steps used to solve a problem.',
  },
  {
    id: 'fb-2',
    prompt: 'Finding and fixing an error in your code is called…',
    options: ['Deleting', 'Debugging', 'Downloading', 'Printing'],
    correctIndex: 1,
    explanation: 'Programmers debug their programs to locate and correct mistakes.',
  },
  {
    id: 'fb-3',
    prompt: 'Which coding block helps you repeat an action 4 times without copying code?',
    options: ['A stage colour block', 'A hidden code note', 'A sprite costume tag', 'A repeat loop'],
    correctIndex: 3,
    explanation: 'Repetition (loops) makes programs shorter, cleaner, and easier to edit.',
  },
  {
    id: 'fb-4',
    prompt: 'What should you do if you see something online that makes you feel worried or unsafe?',
    options: [
      'Share your account password online',
      'Tell a trusted adult right away',
      'Reply privately to the stranger',
      'Hide the message and stay quiet',
    ],
    correctIndex: 1,
    explanation: 'Always tell a trusted adult or teacher immediately if anything online worries you.',
  },
];

export function LiveQuizArenaPanel({
  defaultYearGroup,
  defaultClassName,
}: LiveQuizArenaPanelProps) {
  const db = useAfLDatabase();
  const sseArena = useLiveQuizArenaStream(true);
  const [localArena, setLocalArena] = useState<LiveQuizArenaState | null>(null);
  const [selectedYear, setSelectedYear] = useState<YearGroup>(defaultYearGroup);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');
  const [targetScope, setTargetScope] = useState<string>(defaultClassName || defaultYearGroup);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const arena = sseArena ?? localArena;

  const unitsInYear = useMemo(
    () => db.units.filter((u) => !u.isArchived && u.yearGroup === selectedYear),
    [db.units, selectedYear]
  );

  const questionBank = useMemo<LiveQuizArenaQuestion[]>(() => {
    const unitIds = new Set(
      selectedUnitId === 'ALL' ? unitsInYear.map((u) => u.id) : [selectedUnitId]
    );
    const pulled: LiveQuizArenaQuestion[] = [];
    for (const lesson of db.lessons) {
      if (!unitIds.has(lesson.unitId)) continue;
      if (!Array.isArray(lesson.gameData)) continue;
      for (let i = 0; i < lesson.gameData.length; i += 1) {
        const q = lesson.gameData[i];
        if (
          q &&
          'prompt' in q &&
          'options' in q &&
          'correctIndex' in q &&
          Array.isArray(q.options) &&
          q.options.length >= 2
        ) {
          pulled.push({
            id: q.id || `${lesson.id}_q${i}`,
            prompt: q.prompt,
            options: q.options.slice(0, 4),
            correctIndex: q.correctIndex ?? 0,
            explanation: q.explanation,
          });
        }
      }
    }
    return pulled.length >= 3 ? pulled.slice(0, 10) : FALLBACK_KS2_QUESTIONS;
  }, [db.lessons, unitsInYear, selectedUnitId]);

  const sendAction = async (
    action: 'start' | 'launch-question' | 'reveal' | 'next' | 'podium' | 'end'
  ) => {
    setBusy(true);
    setStatusError(null);
    try {
      const unitTitle =
        selectedUnitId === 'ALL'
          ? `${selectedYear} KS2 Computing Live Quiz`
          : unitsInYear.find((u) => u.id === selectedUnitId)?.title || `${selectedYear} Live Quiz`;

      const shuffledLaunchQuestions =
        action === 'start'
          ? (() => {
              let lastCorrectIdx: number | undefined;
              return questionBank.map((q) => {
                const shuf = shuffleQuestionOptions(q.options, q.correctIndex, lastCorrectIdx);
                lastCorrectIdx = shuf.correctIndex;
                return {
                  ...q,
                  options: shuf.options,
                  correctIndex: shuf.correctIndex,
                };
              });
            })()
          : undefined;

      const res = await apiClient.controlLiveQuizArena({
        action,
        ...(action === 'start'
          ? {
              title: unitTitle,
              targetScope: targetScope || 'ALL',
              hostName: db.settings.teacherProfile?.displayName || 'Teacher',
              questions: shuffledLaunchQuestions,
            }
          : {}),
      });
      if (!res.ok) {
        setStatusError(res.error || 'Could not update Live Quiz Arena.');
      } else {
        setLocalArena(res.data?.arena ?? null);
      }
    } catch {
      setStatusError('Live Quiz Arena server could not be reached.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-media flex items-center gap-1">
            <Radio className="h-3.5 w-3.5" />
            Synced 25-PC Lab Arena · Projector Mode
          </p>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-ink-primary flex items-center gap-2">
            <Zap className="h-5 w-5 text-strand-systems" />
            Whole-Class Live Quiz Arena
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Project questions at the front of the lab while all 25 pupil PCs answer simultaneously in real time with instant misconception bar charts and a live podium.
          </p>
        </div>

        {arena && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendAction('end')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-800 hover:bg-rose-100"
          >
            <Square className="h-3.5 w-3.5" />
            End Arena
          </button>
        )}
      </div>

      {statusError && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-900">
          {statusError}
        </div>
      )}

      {!arena ? (
        <div className="rounded-2xl border border-slate-200 bg-canvas p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Year Group Bank
              </label>
              <PrismSelect
                value={selectedYear}
                onChange={(e) => {
                  const y = e.target.value as YearGroup;
                  setSelectedYear(y);
                  setSelectedUnitId('ALL');
                }}
                className="studio-input w-full py-1.5 text-xs font-bold"
              >
                {(['Year 3', 'Year 4', 'Year 5', 'Year 6'] as YearGroup[]).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </PrismSelect>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Unit Questions
              </label>
              <PrismSelect
                value={selectedUnitId}
                onChange={(e) => setSelectedUnitId(e.target.value)}
                className="studio-input w-full py-1.5 text-xs font-bold"
              >
                <option value="ALL">All {selectedYear} Units ({questionBank.length} Qs)</option>
                {unitsInYear.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </PrismSelect>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Target Lab Scope
              </label>
              <PrismSelect
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value)}
                className="studio-input w-full py-1.5 text-xs font-bold"
              >
                {defaultClassName && (
                  <option value={defaultClassName}>Class {defaultClassName} Only</option>
                )}
                <option value={selectedYear}>{selectedYear} Cohort</option>
                <option value="ALL">All Connected Lab PCs</option>
              </PrismSelect>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs font-semibold text-slate-600">
              Ready with <strong>{questionBank.length} curriculum questions</strong>. Opening the lobby immediately displays the Arena banner on pupil PCs.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendAction('start')}
              className="studio-btn-primary text-xs px-5 py-2.5"
            >
              <Play className="h-4 w-4" />
              Open Live Quiz Lobby
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border-2 border-strand-systems-deep bg-arcade-surface text-white p-5 sm:p-6 space-y-5">
          {/* Live Arena Projector Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
                LIVE ARENA · Scope: {arena.targetScope} · Phase: {arena.phase.toUpperCase()}
              </p>
              <h3 className="font-display text-xl font-black text-white">{arena.title}</h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 font-mono text-xs font-extrabold">
                <Users className="h-4 w-4 text-emerald-300" />
                {arena.answeredCount} Answered
              </span>
              <span className="rounded-xl bg-white/10 px-3 py-1.5 font-mono text-xs font-extrabold">
                Q {arena.questionIndex + 1} / {arena.totalQuestions}
              </span>
            </div>
          </div>

          {/* Phase Display */}
          {arena.phase === 'lobby' && (
            <div className="rounded-2xl bg-white/10 p-6 text-center space-y-3">
              <p className="font-display text-2xl font-black text-amber-300">
                Pupil PCs Are Joining Now!
              </p>
              <p className="text-sm text-blue-100 max-w-xl mx-auto">
                Ask pupils to keep their eyes on the projector screen and get ready to tap A, B, C, or D as soon as you launch Question 1.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendAction('launch-question')}
                className="inline-flex items-center gap-2 rounded-xl bg-strand-programming px-6 py-3 text-sm font-extrabold text-white hover:bg-emerald-600 shadow-lg"
              >
                <Play className="h-4 w-4" />
                Launch Question 1
              </button>
            </div>
          )}

          {(arena.phase === 'question' || arena.phase === 'reveal') && arena.currentQuestion && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white text-ink-primary p-5">
                <p className="font-display text-lg sm:text-2xl font-black leading-snug">
                  {arena.currentQuestion.prompt}
                </p>
                {arena.phase === 'reveal' && arena.currentQuestion.explanation && (
                  <p className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-900">
                    Why? {arena.currentQuestion.explanation}
                  </p>
                )}
              </div>

              {/* A/B/C/D Live Distribution Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {arena.currentQuestion.options.map((opt, idx) => {
                  const count = arena.optionCounts[idx] ?? 0;
                  const pct =
                    arena.answeredCount > 0 ? Math.round((count / arena.answeredCount) * 100) : 0;
                  const isCorrect =
                    arena.phase === 'reveal' && arena.currentQuestion?.correctIndex === idx;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border-2 p-3.5 transition-all ${
                        isCorrect
                          ? 'border-emerald-400 bg-emerald-500/25'
                          : 'border-white/15 bg-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-black ${
                              OPTION_COLORS[idx % OPTION_COLORS.length]
                            }`}
                          >
                            {OPTION_LETTERS[idx]}
                          </span>
                          <span className="text-sm font-extrabold text-white">{opt}</span>
                        </div>
                        {isCorrect && (
                          <CheckCircle2 className="h-5 w-5 text-emerald-300 shrink-0" />
                        )}
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-black/30 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            isCorrect ? 'bg-emerald-400' : 'bg-blue-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between font-mono text-xs text-blue-100">
                        <span>{count} pupil{count === 1 ? '' : 's'}</span>
                        <span>{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Host Phase Controls */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {arena.phase === 'question' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendAction('reveal')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
                  >
                    <Eye className="h-4 w-4" />
                    Reveal Answer &amp; Misconceptions
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendAction('next')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-strand-programming px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-600"
                  >
                    <SkipForward className="h-4 w-4" />
                    {arena.questionIndex + 1 < arena.totalQuestions
                      ? 'Next Question'
                      : 'Show Final Podium'}
                  </button>
                )}
              </div>
            </div>
          )}

          {arena.phase === 'podium' && (
            <div className="rounded-2xl bg-white/10 p-5 space-y-4">
              <div className="text-center">
                <Trophy className="mx-auto h-10 w-10 text-amber-300 mb-1" />
                <h4 className="font-display text-2xl font-black text-white">
                  Live Computing Quiz Podium!
                </h4>
              </div>
              {arena.leaderboard.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/25 bg-white/5 px-5 py-6 text-center space-y-1.5">
                  <p className="font-display text-sm font-extrabold text-white">
                    No responses recorded yet
                  </p>
                  <p className="text-xs text-blue-100/90">
                    Launch a live question round so pupils can submit answers from their desks and populate the podium.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {arena.leaderboard.slice(0, 6).map((entry, idx) => (
                    <div
                      key={entry.studentCode}
                      className={`rounded-xl border p-3 flex items-center justify-between ${
                        idx === 0
                          ? 'border-amber-300 bg-amber-400/20'
                          : 'border-white/15 bg-white/10'
                      }`}
                    >
                      <div>
                        <p className="font-display text-sm font-black text-white">
                          #{idx + 1} {entry.studentName}
                        </p>
                        <p className="text-xs text-blue-100">
                          {entry.className} · {entry.correctCount} correct
                        </p>
                      </div>
                      <span className="font-mono text-sm font-black text-amber-300">
                        {entry.score} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
