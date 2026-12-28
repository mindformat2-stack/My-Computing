import { CheckCircle2, Keyboard, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { Student, TypingTierId } from '../../types/afl';
import {
  computeTypingMetrics,
  TYPING_DRILLS,
  type TypingDrill,
} from '../../utils/finalEightFeaturesEngine';

const KEYBOARD_ROWS: string[][] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '(', ')'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', ':', '"'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
];

const HOME_ROW_KEYS = new Set(['a', 's', 'd', 'f', 'j', 'k', 'l', ';']);

function defaultTierForYear(yearGroup: Student['yearGroup']): TypingTierId {
  if (yearGroup === 'Year 3') return 'y3-homerow';
  if (yearGroup === 'Year 4') return 'y4-vocab';
  if (yearGroup === 'Year 5') return 'y5-sentences';
  return 'y6-python';
}

interface Ks2TypingLabTutorProps {
  student?: Student | null;
  yearGroup: Student['yearGroup'];
}

export function Ks2TypingLabTutor({ student, yearGroup }: Ks2TypingLabTutorProps) {
  const savedProgress = useAfLSelector((d) =>
    student ? d.settings.schedule.typingProgress?.[student.code] : undefined
  );

  const [selectedTier, setSelectedTier] = useState<TypingTierId>(() =>
    defaultTierForYear(yearGroup)
  );
  const tierDrills = useMemo(
    () => TYPING_DRILLS.filter((d) => d.tier === selectedTier),
    [selectedTier]
  );
  const [selectedDrillId, setSelectedDrillId] = useState<string>(
    () => TYPING_DRILLS.find((d) => d.tier === defaultTierForYear(yearGroup))?.id ?? TYPING_DRILLS[0].id
  );

  const activeDrill: TypingDrill = useMemo(
    () =>
      tierDrills.find((d) => d.id === selectedDrillId) ??
      tierDrills[0] ??
      TYPING_DRILLS[0],
    [tierDrills, selectedDrillId]
  );

  const [typed, setTyped] = useState('');
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [sessionSaved, setSessionSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const elapsedMs = startedAtMs ? Math.max(1000, nowMs - startedAtMs) : 0;
  const metrics = useMemo(
    () => computeTypingMetrics(activeDrill.text, typed, elapsedMs),
    [activeDrill.text, typed, elapsedMs]
  );

  const isFinished = typed.length >= activeDrill.text.length;

  useEffect(() => {
    if (!startedAtMs || isFinished) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 400);
    return () => window.clearInterval(id);
  }, [startedAtMs, isFinished]);

  useEffect(() => {
    if (!isFinished || sessionSaved || !student) return;
    const finalElapsed = startedAtMs ? Math.max(1000, Date.now() - startedAtMs) : 1000;
    const finalMetrics = computeTypingMetrics(activeDrill.text, typed, finalElapsed);
    if (finalMetrics.completed) {
      dataService.recordTypingSession({
        studentCode: student.code,
        drillId: activeDrill.id,
        tier: activeDrill.tier,
        wpm: finalMetrics.wpm,
        accuracyPct: finalMetrics.accuracyPct,
      });
      setSessionSaved(true);
    }
  }, [isFinished, sessionSaved, student, startedAtMs, activeDrill, typed]);

  const resetDrill = (nextDrillId?: string) => {
    if (nextDrillId) setSelectedDrillId(nextDrillId);
    setTyped('');
    setStartedAtMs(null);
    setSessionSaved(false);
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  const handleTierChange = (tier: TypingTierId) => {
    setSelectedTier(tier);
    const first = TYPING_DRILLS.find((d) => d.tier === tier);
    resetDrill(first?.id);
  };

  const nextExpectedChar =
    typed.length < activeDrill.text.length ? activeDrill.text[typed.length] : null;
  const nextKeyLower = nextExpectedChar ? nextExpectedChar.toLowerCase() : '';

  const tierTabs: Array<{ id: TypingTierId; label: string }> = [
    { id: 'y3-homerow', label: 'Y3 · Home Row' },
    { id: 'y4-vocab', label: 'Y4 · Computing Words' },
    { id: 'y5-sentences', label: 'Y5 · Digital Fluency' },
    { id: 'y6-python', label: 'Y6 · Python Symbols' },
  ];

  return (
    <section className="studio-card p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-strand-systems">
            <Keyboard className="h-4 w-4" />
            <span>KS2 Touch-Typing &amp; Keyboarding Lab</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-ink-primary">
            {activeDrill.title}
          </h2>
          <p className="text-xs text-ink-secondary">
            Focus keys: <span className="font-mono font-bold text-ink-primary">{activeDrill.focusKeys}</span> · Target: <span className="font-mono font-bold text-strand-programming">{activeDrill.targetWpm} WPM</span>
          </p>
        </div>

        {/* Tier Selector */}
        <div className="flex flex-wrap gap-1.5">
          {tierTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleTierChange(t.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                selectedTier === t.id
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : 'border-slate-200 bg-canvas text-slate-700 hover:bg-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Two-Zone Educational Sandbox Layout (65% Stage / 35% Control & Metrics Deck) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT ZONE: Interactive Typing Stage + Visual Keyboard */}
        <div className="lg:col-span-8 space-y-4">
          {/* Drill Selector Pills within Tier */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {tierDrills.map((d) => {
                const done = savedProgress?.completedDrillIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => resetDrill(d.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      activeDrill.id === d.id
                        ? 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                    <span>{d.title}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => resetDrill()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart Drill
            </button>
          </div>

          {/* Live Prompt Ribbon */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Focus typing drill input"
            onClick={() => inputRef.current?.focus()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.focus();
              }
            }}
            className="cursor-text rounded-2xl border-2 border-strand-systems/25 bg-slate-50 p-5 font-mono text-lg sm:text-xl leading-relaxed tracking-wide select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems"
          >
            {activeDrill.text.split('').map((ch, idx) => {
              let cls = 'text-slate-400';
              if (idx < typed.length) {
                cls =
                  typed[idx] === ch
                    ? 'text-strand-programming bg-emerald-50 rounded-xs'
                    : 'text-white bg-strand-media rounded-xs';
              } else if (idx === typed.length) {
                cls =
                  'text-ink-primary bg-strand-systems-tint border-b-2 border-strand-systems font-extrabold';
              }
              return (
                <span key={idx} className={cls}>
                  {ch}
                </span>
              );
            })}
          </div>

          {/* Accessible Typing Input */}
          <div className="space-y-1.5">
            <input
              ref={inputRef}
              type="text"
              value={typed}
              onChange={(e) => {
                const val = e.target.value;
                if (!startedAtMs && val.length > 0) {
                  setStartedAtMs(Date.now());
                  setNowMs(Date.now());
                }
                if (val.length <= activeDrill.text.length) {
                  setTyped(val);
                }
              }}
              aria-label="Type the drill text shown above"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Click here and start typing the line above..."
              className="h-11 w-full rounded-xl border-2 border-slate-200 bg-white px-4 font-mono text-sm font-semibold text-ink-primary focus:border-strand-systems focus:outline-none"
            />
          </div>

          {isFinished && (
            <div
              className={`rounded-xl border p-3.5 text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
                metrics.completed
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  {metrics.completed
                    ? `Drill complete! ${metrics.wpm} WPM at ${metrics.accuracyPct}% accuracy${sessionSaved ? ' — saved to your KS2 Skill Passport!' : '.'}`
                    : `Finished at ${metrics.accuracyPct}% accuracy — aim for 85%+ accuracy to record a personal best!`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => resetDrill()}
                className="rounded-lg bg-strand-systems px-3 py-1.5 text-xs font-extrabold text-white"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Visual QWERTY Finger-Zone Guide */}
          <div className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-slate-600 mb-1">
              <span>Visual Keyboard Guide (Blue = Next Key · Underlined = Home Row)</span>
              {nextExpectedChar && (
                <span className="font-extrabold text-strand-systems">
                  Next: {nextExpectedChar === ' ' ? 'SPACEBAR' : nextExpectedChar}
                </span>
              )}
            </div>
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex justify-center gap-1">
                {row.map((key) => {
                  const isNext = nextKeyLower === key;
                  const isHome = HOME_ROW_KEYS.has(key);
                  return (
                    <div
                      key={key}
                      className={`flex h-8 w-8 sm:w-9 items-center justify-center rounded-lg border font-mono text-xs font-bold uppercase transition-all ${
                        isNext
                          ? 'border-strand-systems-deep bg-strand-systems text-white scale-105 shadow-xs'
                          : isHome
                            ? 'border-emerald-300 bg-emerald-50/70 text-ink-primary underline decoration-emerald-600'
                            : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {key}
                    </div>
                  );
                })}
              </div>
            ))}
            <div className="flex justify-center pt-0.5">
              <div
                className={`flex h-8 w-52 items-center justify-center rounded-lg border font-mono text-xs font-bold uppercase ${
                  nextExpectedChar === ' '
                    ? 'border-strand-systems-deep bg-strand-systems text-white'
                    : 'border-slate-200 bg-white text-slate-500'
                }`}
              >
                SPACE
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT ZONE: Live Telemetry & Personal Bests Deck */}
        <div className="lg:col-span-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="font-mono text-xs font-bold uppercase text-slate-500">
                Live Speed
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-strand-systems tabular-nums">
                {metrics.wpm} <span className="text-xs font-bold text-slate-500">WPM</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="font-mono text-xs font-bold uppercase text-slate-500">
                Accuracy
              </div>
              <div
                className={`mt-1 font-mono text-2xl font-extrabold tabular-nums ${
                  metrics.accuracyPct >= 90
                    ? 'text-strand-programming'
                    : metrics.accuracyPct >= 75
                      ? 'text-amber-600'
                      : 'text-strand-media'
                }`}
              >
                {metrics.accuracyPct}%
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-ink-primary">
              <Trophy className="h-4 w-4 text-amber-600" />
              <span>My Personal Bests</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-slate-200 bg-white p-2">
                <div className="font-mono text-base font-extrabold text-ink-primary tabular-nums">
                  {savedProgress?.bestWpm ?? 0}
                </div>
                <div className="text-xs font-bold text-slate-500">Best WPM</div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-2">
                <div className="font-mono text-base font-extrabold text-strand-programming tabular-nums">
                  {savedProgress?.bestAccuracyPct ?? 0}%
                </div>
                <div className="text-xs font-bold text-slate-500">Best Acc</div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-2">
                <div className="font-mono text-base font-extrabold text-strand-systems tabular-nums">
                  {savedProgress?.completedDrillIds.length ?? 0}/{TYPING_DRILLS.length}
                </div>
                <div className="text-xs font-bold text-slate-500">Drills</div>
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Keep your index fingers resting gently on <strong>F</strong> and <strong>J</strong>. Accuracy first — speed grows naturally!
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
