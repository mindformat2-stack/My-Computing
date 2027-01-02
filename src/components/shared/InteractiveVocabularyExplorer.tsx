import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Grid2X2,
  Hammer,
  Lightbulb,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import type { Lesson, Unit, WordWallItem } from '../../types/afl';
import { lookupArabicComputingTerm } from '../../data/arabicComputingGlossary';
import { getNcceUnitReference } from '../../data/ncceKs2CurriculumMap';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  AmbientAuroraGlow,
  CelebrationBurst,
} from './MotionPrimitives';
import { SpeechButton } from './SpeechButton';
import {
  getUnitFlipCardTheme,
  UnitFlipCardBackdrop,
} from './UnitFlipCardBackdrop';
import { MascotAvatar, type CharacterId } from '../characters';

type ExplorerMode = 'flip' | 'quiz' | 'spell' | 'grid';

function getVocabMascotId(strand?: string): CharacterId {
  const s = (strand ?? '').toLowerCase();
  if (s.includes('program') || s.includes('cod')) return 'novacoder';
  if (s.includes('media') || s.includes('creat')) return 'pixelina';
  if (s.includes('data') || s.includes('info')) return 'datapanda';
  return 'bitbot';
}

function isProgrammingVocabTerm(term: string): boolean {
  return /\b(algorithm|sequence|loop|repeat|selection|condition|variable|debug|bug|code|sprite|event|function|if|boolean|broadcast|operator|subroutine|procedure)\b/i.test(
    term
  );
}

function StrandComputingEmblem({ strand }: { strand?: string }) {
  const s = (strand ?? '').toLowerCase();
  if (s.includes('program') || s.includes('cod')) {
    return (
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#0F8B6D" fillOpacity="0.16" stroke="#0F8B6D" strokeWidth="1.75" />
        <path d="M15 14L9 20L15 26M25 14L31 20L25 26M22 12L18 28" fill="none" stroke="#0F8B6D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (s.includes('media') || s.includes('creat')) {
    return (
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#E04E32" fillOpacity="0.16" stroke="#E04E32" strokeWidth="1.75" />
        <polygon points="16,13 28,20 16,27" fill="#E04E32" />
        <circle cx="12" cy="12" r="2.2" fill="#F59E0B" />
      </svg>
    );
  }
  if (s.includes('data') || s.includes('info')) {
    return (
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#F59E0B" fillOpacity="0.18" stroke="#D97706" strokeWidth="1.75" />
        <rect x="10" y="22" width="4.5" height="9" rx="1.5" fill="#1E3A8A" />
        <rect x="17.75" y="16" width="4.5" height="15" rx="1.5" fill="#D97706" />
        <rect x="25.5" y="11" width="4.5" height="20" rx="1.5" fill="#0F8B6D" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="10" fill="#2554D4" fillOpacity="0.16" stroke="#2554D4" strokeWidth="1.75" />
      <circle cx="20" cy="12" r="3.2" fill="#2554D4" />
      <circle cx="11.5" cy="26.5" r="3.2" fill="#1E3A8A" />
      <circle cx="28.5" cy="26.5" r="3.2" fill="#F59E0B" />
      <path d="M20 15.2L13 24M20 15.2L27 24M14.7 26.5H25.3" stroke="#2554D4" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ScratchPythonMicroBadge({ term }: { term: string }) {
  const lower = term.toLowerCase();
  const snippet = lower.includes('loop') || lower.includes('repeat')
    ? 'for i in range(4):'
    : lower.includes('selection') || lower.includes('condition') || lower.includes('if')
      ? 'if score >= 10:'
      : lower.includes('variable')
        ? 'score = score + 1'
        : lower.includes('debug') || lower.includes('bug')
          ? 'assert output == expected'
          : 'step_1() -> step_2()';
  return (
    <div className="mx-auto inline-flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-slate-900/92 px-3 py-1.5 text-xs shadow-xs">
      <span className="inline-flex items-center rounded-md bg-amber-400 px-1.5 py-0.5 font-mono text-xs font-extrabold text-slate-950">
        Scratch
      </span>
      <span className="inline-flex items-center rounded-md bg-emerald-600 px-1.5 py-0.5 font-mono text-xs font-extrabold text-white">
        Python
      </span>
      <bdi dir="ltr" className="font-mono text-xs font-bold text-amber-200">
        {snippet}
      </bdi>
    </div>
  );
}

interface InteractiveVocabularyExplorerProps {
  unit: Unit;
  lesson?: Lesson | null;
  initialWordIndex?: number;
  compact?: boolean;
  arabicGlossaryEnabled?: boolean;
}

const STORAGE_PREFIX = 'computecheck_vocab_mastery_v1_';

function loadMasteredTerms(unitId: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${unitId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveMasteredTerms(unitId: string, terms: string[]): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${unitId}`, JSON.stringify(terms));
  } catch {
    // Ignore storage quota errors
  }
}

function shuffleItems<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildContextPrompt(word: WordWallItem, unit: Unit): string {
  const lower = word.term.toLowerCase();
  const ncce = getNcceUnitReference(unit);
  const unitTag = ncce ? `Unit ${ncce.quickCode} (${unit.title})` : unit.title;
  if (lower.includes('algorithm') || lower.includes('sequence') || lower.includes('decompose')) {
    return `In ${unitTag}, break the task into small steps and check the exact order from top to bottom before pressing run.`;
  }
  if (lower.includes('loop') || lower.includes('repeat') || lower.includes('count')) {
    return `Spot repeating patterns in ${unitTag} and use a count-controlled or infinite loop to make your programme shorter and clearer.`;
  }
  if (lower.includes('selection') || lower.includes('condition') || lower.includes('if...')) {
    return `In ${unitTag}, check how a true/false condition directs the flow of your programme into different outcomes.`;
  }
  if (lower.includes('debug') || lower.includes('bug') || lower.includes('test')) {
    return `Test one small change at a time in ${unit.softwareTool ?? 'your Computing project'} and explain what changed.`;
  }
  if (lower.includes('variable') || lower.includes('formula') || lower.includes('spreadsheet') || lower.includes('cell') || lower.includes('sum')) {
    return `Give every value or cell a clear purpose in ${unitTag} so your programme or spreadsheet recalculates automatically.`;
  }
  if (lower.includes('database') || lower.includes('record') || lower.includes('field') || lower.includes('filter') || lower.includes('branching') || lower.includes('attribute')) {
    return `In ${unitTag}, use clear attributes, fields, and filters to organise data and answer real-world questions accurately.`;
  }
  if (lower.includes('sensor') || lower.includes('logger') || lower.includes('micro:bit') || lower.includes('crumble') || lower.includes('accelerometer') || lower.includes('compass')) {
    return `Trace how inputs from sensors or switches are processed by the controllable device to trigger clear outputs in ${unitTag}.`;
  }
  if (lower.includes('network') || lower.includes('packet') || lower.includes('router') || lower.includes('server') || lower.includes('dns') || lower.includes('protocol') || lower.includes('html') || lower.includes('hyperlink')) {
    return `Trace how digital information travels step by step across connected networks and check copyright, ownership, and safety rules.`;
  }
  if (lower.includes('vector') || lower.includes('layer') || lower.includes('3d') || lower.includes('workplane') || lower.includes('frame') || lower.includes('audio') || lower.includes('video') || lower.includes('crop') || lower.includes('clone')) {
    return `Plan your composition, layers, and layout carefully in ${unit.softwareTool ?? unitTag} so your media suits its audience and purpose.`;
  }
  return `Look for "${word.term}" while working in ${unit.softwareTool ?? unitTag} and try explaining it in your own words.`;
}

export function InteractiveVocabularyExplorer({
  unit,
  lesson = null,
  initialWordIndex = 0,
  compact = false,
  arabicGlossaryEnabled,
}: InteractiveVocabularyExplorerProps) {
  const words = unit.wordWall;
  const cardTheme = useMemo(() => getUnitFlipCardTheme(unit, lesson), [unit, lesson]);
  const [mode, setMode] = useState<ExplorerMode>('flip');
  const [selectedIdx, setSelectedIdx] = useState<number>(
    Math.min(initialWordIndex, Math.max(0, words.length - 1))
  );
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState<string[]>(() => loadMasteredTerms(unit.id));
  const [burstKey, setBurstKey] = useState(0);
  const [muted, setMuted] = useState(magicSoundFx.isMuted());
  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      setMuted(magicSoundFx.isMuted());
    });
  }, []);
  const [domArabicEnabled, setDomArabicEnabled] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? Boolean(document.querySelector('[data-arabic-glossary="true"]'))
      : false
  );

  useEffect(() => {
    if (typeof arabicGlossaryEnabled === 'boolean' || typeof document === 'undefined') return;
    const check = () =>
      setDomArabicEnabled(Boolean(document.querySelector('[data-arabic-glossary="true"]')));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['data-arabic-glossary'],
    });
    return () => observer.disconnect();
  }, [arabicGlossaryEnabled]);

  const arabicOn =
    typeof arabicGlossaryEnabled === 'boolean' ? arabicGlossaryEnabled : domArabicEnabled;

  // Sync on unit or lesson switch
  useEffect(() => {
    setSelectedIdx(Math.min(initialWordIndex, Math.max(0, words.length - 1)));
    setFlipped(false);
    setMastered(loadMasteredTerms(unit.id));
  }, [unit.id, initialWordIndex, words.length]);

  const activeWord = words[selectedIdx] ?? words[0];

  const markTermMastered = (term: string, triggerSound = true) => {
    setMastered((prev) => {
      if (prev.includes(term)) return prev;
      const next = [...prev, term];
      saveMasteredTerms(unit.id, next);
      if (triggerSound) {
        if (next.length === words.length) {
          magicSoundFx.playVictoryFanfare();
        } else {
          magicSoundFx.playSpellMatch(Math.min(5, next.length));
        }
      }
      setBurstKey((k) => k + 1);
      return next;
    });
  };

  const toggleTermMastered = (term: string) => {
    if (mastered.includes(term)) {
      const next = mastered.filter((t) => t !== term);
      setMastered(next);
      saveMasteredTerms(unit.id, next);
      magicSoundFx.playTap();
    } else {
      markTermMastered(term, true);
    }
  };

  const handleSelectIdx = (idx: number) => {
    magicSoundFx.playTap();
    setSelectedIdx(idx);
    setFlipped(false);
  };

  const handleShuffle = () => {
    if (words.length <= 1) return;
    magicSoundFx.playHintShimmer();
    let nextIdx = selectedIdx;
    for (let tries = 0; tries < 6 && nextIdx === selectedIdx; tries++) {
      nextIdx = Math.floor(Math.random() * words.length);
    }
    setSelectedIdx(nextIdx);
    setFlipped(false);
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    magicSoundFx.setMuted(next);
    if (!next) magicSoundFx.playTap();
  };

  if (!activeWord || words.length === 0) return null;

  const masteredCount = words.filter((w) => mastered.includes(w.term)).length;
  const masteryPct = Math.round((masteredCount / Math.max(1, words.length)) * 100);
  const allMastered = masteredCount === words.length && words.length > 0;
  const isCurrentMastered = mastered.includes(activeWord.term);

  return (
    <div className="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-4">
      {/* Fancy Interactive Vocabulary Explorer Header Stage */}
      <div className="relative overflow-hidden rounded-2xl border border-strand-systems-deep/20 fancy-glass-banner text-white shadow-sm">
        <AmbientAuroraGlow variant={allMastered ? 'emerald' : 'indigo'} />
        <CelebrationBurst triggerKey={burstKey} particleCount={24} />

        <div className="relative z-10 p-4 sm:p-5 space-y-4">
          {/* Top Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <MascotAvatar
                characterId={getVocabMascotId(unit.strand)}
                size="sm"
                mood={isCurrentMastered || allMastered ? 'celebrate' : 'idle'}
                ariaLabel="Vocabulary Coach Mascot"
              />
              <div>
                <h4 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white">
                  Interactive Vocabulary Explorer
                </h4>
                <p className="text-xs text-blue-100/90">
                  Flip 3D cards, test yourself in Lightning Quiz, or forge key Computing terms ·{' '}
                  <span className="font-mono font-bold text-amber-300 tabular-nums">
                    {masteredCount}/{words.length} mastered
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? 'Turn sound effects on' : 'Mute sound effects'}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20 whitespace-nowrap"
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-red-300" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                )}
                <span>{muted ? 'Muted' : 'SFX On'}</span>
              </button>
              <SpeechButton
                text={`${activeWord.term}. ${activeWord.definition}`}
                label={`Read definition of ${activeWord.term} aloud`}
              />
            </div>
          </div>

          {/* Animated Shimmering Mastery Charge Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-blue-100 tabular-nums">
              <span>
                {allMastered
                  ? 'All unit vocabulary mastered — brilliant work!'
                  : `Vocabulary Mastery Progress (${masteryPct}%)`}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                {masteredCount} {masteredCount === 1 ? 'Star' : 'Stars'}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15 border border-white/15">
              <motion.div
                initial={false}
                animate={{ width: `${masteryPct}%` }}
                transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-blue-400 fancy-shimmer-bar"
              />
            </div>
          </div>

          {/* 4 Interactive Mode Selector Tabs — Symmetrical 2x2 / 4x1 Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl bg-slate-950/35 p-1.5 border border-white/10">
            {(
              [
                { id: 'flip', label: '3D Flip Card', icon: RotateCw },
                { id: 'quiz', label: 'Lightning Quiz', icon: Zap },
                { id: 'spell', label: 'Spell Forge', icon: Hammer },
                { id: 'grid', label: `All ${words.length} Cards`, icon: Grid2X2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    magicSoundFx.playTap();
                    setMode(tab.id);
                  }}
                  className={`relative h-9 w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors whitespace-nowrap overflow-hidden ${
                    active ? 'text-slate-950' : 'text-blue-100 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`vocab-mode-pill-${unit.id}`}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                  <span className="relative z-10 truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Term Selector Grid — Equal Width & Height Symmetrical Boxes */}
      {(mode === 'flip' || mode === 'spell') && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {words.map((w, idx) => {
            const active = idx === selectedIdx;
            const isDone = mastered.includes(w.term);
            const hideInSpell = mode === 'spell' && !isDone;
            const displayLabel = hideInSpell ? `Word #${idx + 1}` : w.term;
            return (
              <motion.button
                key={w.term}
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleSelectIdx(idx)}
                title={hideInSpell ? `Mystery term #${idx + 1} — forge it to reveal!` : w.term}
                className={`relative h-10 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors whitespace-nowrap overflow-hidden ${
                  active
                    ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                    : isDone
                      ? 'border-strand-programming/45 bg-strand-programming/10 dark:bg-emerald-950/60 text-strand-programming-deep dark:text-emerald-200 hover:border-strand-programming'
                      : 'border-ink-primary/15 dark:border-slate-700 bg-white dark:bg-slate-800 text-ink-primary dark:text-slate-100 hover:border-strand-systems hover:bg-canvas dark:hover:bg-slate-700'
                }`}
              >
                {isDone && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? 'text-amber-300' : 'text-strand-programming'
                    }`}
                  />
                )}
                <span className="truncate">{displayLabel}</span>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Animated Mode Stage */}
      <AnimatePresence mode="wait" initial={false}>
        {mode === 'flip' && (
          <motion.div
            key={`flip-stage-${activeWord.term}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-3"
          >
            {/* Interactive 3D Flip Card (only active face mounted during 3D rotateY flip — zero overlap on any browser) */}
            <div className="perspective-1200">
              <div
                onClick={() => {
                  magicSoundFx.playTap();
                  setFlipped((f) => !f);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    magicSoundFx.playTap();
                    setFlipped((f) => !f);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-pressed={flipped}
                aria-label={`Flip vocabulary card for ${activeWord.term}`}
                className="w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems-deep rounded-2xl"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {!flipped ? (
                    <motion.div
                      key={`front-${activeWord.term}`}
                      initial={{ rotateY: -80, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      exit={{ rotateY: 80, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      className={`relative rounded-2xl border ${cardTheme.frontBorderClass} ${cardTheme.frontHoverBorderClass} ${cardTheme.frontSurfaceClass} p-5 sm:p-7 shadow-[0_14px_32px_-16px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_16px_34px_-16px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col justify-between gap-4 overflow-hidden transition-all ${
                        compact ? 'min-h-[215px]' : 'min-h-[245px]'
                      }`}
                    >
                      <UnitFlipCardBackdrop
                        unit={unit}
                        lesson={lesson}
                        side="front"
                        variant="hero"
                      />

                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-ink-secondary whitespace-nowrap">
                        <span className={`font-mono font-bold ${cardTheme.frontAccentTextClass} tabular-nums truncate`}>
                          Card {selectedIdx + 1}/{words.length} · {unit.yearGroup}
                        </span>
                        <span className={`inline-flex items-center gap-1 font-semibold ${cardTheme.frontAccentTextClass} shrink-0`}>
                          <RotateCw className="h-3.5 w-3.5" />
                          Tap to flip
                        </span>
                      </div>

                      <div className="relative z-10 my-auto py-2 text-center space-y-2.5 min-w-0">
                        <div className="flex items-center justify-center gap-2.5">
                          <StrandComputingEmblem strand={unit.strand} />
                          <div className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-ink-primary leading-snug break-words px-1">
                            <bdi dir="ltr">{activeWord.term}</bdi>
                          </div>
                        </div>
                        {isProgrammingVocabTerm(activeWord.term) && (
                          <ScratchPythonMicroBadge term={activeWord.term} />
                        )}
                        <p className="mx-auto max-w-md text-sm sm:text-base text-ink-secondary leading-relaxed">
                          Say what <strong className="text-ink-primary"><bdi dir="ltr">{activeWord.term}</bdi></strong> means in your own words, then tap to check.
                        </p>
                      </div>

                      <div className="relative z-10 flex items-center justify-between gap-2 border-t border-ink-primary/10 pt-3 text-xs whitespace-nowrap">
                        <span className="text-ink-secondary truncate min-w-0">
                          {isCurrentMastered
                            ? 'Star collected for this term!'
                            : lesson
                              ? `${unit.title} · L${lesson.lessonNumber}`
                              : unit.title}
                        </span>
                        <span className={`font-bold ${cardTheme.frontAccentTextClass} shrink-0`}>Reveal →</span>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`back-${activeWord.term}`}
                      initial={{ rotateY: 80, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      exit={{ rotateY: -80, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      className={`relative rounded-2xl border ${cardTheme.backBorderClass} ${cardTheme.backSurfaceClass} p-5 sm:p-7 shadow-[0_14px_32px_-16px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_16px_34px_-16px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col justify-between gap-4 overflow-hidden ${
                        compact ? 'min-h-[215px]' : 'min-h-[245px]'
                      }`}
                    >
                      <UnitFlipCardBackdrop
                        unit={unit}
                        lesson={lesson}
                        side="back"
                        variant="hero"
                      />

                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs whitespace-nowrap">
                        <span className={`font-display font-extrabold ${cardTheme.backAccentTextClass} truncate min-w-0`}>
                          <bdi dir="ltr">{activeWord.term}</bdi>
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-ink-secondary shrink-0">
                          <RotateCw className="h-3.5 w-3.5" />
                          Flip back
                        </span>
                      </div>

                      <div className="relative z-10 my-auto space-y-3 min-w-0">
                        <p className="font-display text-base sm:text-lg font-bold text-ink-primary leading-relaxed">
                          {activeWord.definition}
                        </p>
                        {(() => {
                          if (!arabicOn) return null;
                          const ar = lookupArabicComputingTerm(activeWord.term);
                          if (!ar) return null;
                          return (
                            <div
                              dir="rtl"
                              lang="ar"
                              className="font-arabic rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/95 dark:bg-amber-950/70 px-3.5 py-2 text-right"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-black text-amber-950 dark:text-amber-200">{ar.arabic}</span>
                                <bdi dir="ltr" className="text-xs font-mono font-bold text-amber-800 dark:text-amber-300">
                                  {ar.phonetic}
                                </bdi>
                              </div>
                              <p className="mt-0.5 text-xs font-medium text-amber-950/90 dark:text-amber-100/90">
                                {ar.simpleArabicDef}
                              </p>
                            </div>
                          );
                        })()}
                        <div className="rounded-xl border border-ink-primary/12 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-[2px] px-3.5 py-2.5 text-xs text-ink-secondary dark:text-slate-300 flex items-start gap-2">
                          <Lightbulb className="h-4 w-4 text-strand-data-deep dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <strong className="text-ink-primary dark:text-slate-100">Spot It in Action: </strong>
                            {buildContextPrompt(activeWord, unit)}
                          </div>
                        </div>
                      </div>

                      <div className={`relative z-10 flex items-center justify-between gap-2 border-t border-ink-primary/12 pt-2.5 text-xs ${cardTheme.backAccentTextClass} font-semibold whitespace-nowrap`}>
                        <span className="truncate min-w-0">Tap “I Know This!” to collect your star.</span>
                        <span className="font-mono shrink-0">{unit.yearGroup}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Tactile Action Controls Below 3D Card — Symmetrical Equal-Size Grid */}
            <div className="grid grid-cols-6 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() =>
                  handleSelectIdx((selectedIdx - 1 + words.length) % words.length)
                }
                className="studio-btn-secondary col-span-2 sm:col-span-1 min-h-[48px] w-full text-xs sm:text-sm px-2.5 whitespace-nowrap overflow-hidden border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" />
                <span className="truncate">Prev</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectIdx((selectedIdx + 1) % words.length)}
                className="studio-btn-secondary col-span-2 sm:col-span-1 min-h-[48px] w-full text-xs sm:text-sm px-2.5 whitespace-nowrap overflow-hidden border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
              >
                <span className="truncate">Next</span>
                <ChevronRight className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={handleShuffle}
                className="studio-btn-secondary col-span-2 sm:col-span-1 min-h-[48px] w-full text-xs sm:text-sm px-2.5 whitespace-nowrap overflow-hidden border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
              >
                <Shuffle className="h-4 w-4 shrink-0" />
                <span className="truncate">Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  magicSoundFx.playTap();
                  setFlipped((f) => !f);
                }}
                className="tactile-btn-primary min-h-[48px] col-span-3 sm:col-span-1 w-full px-3 text-xs sm:text-sm whitespace-nowrap overflow-hidden border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
              >
                <RotateCw className="h-4 w-4 shrink-0" />
                <span className="truncate">{flipped ? 'Show Term' : 'Flip Card'}</span>
              </button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => toggleTermMastered(activeWord.term)}
                className={`${
                  isCurrentMastered
                    ? 'tactile-btn-emerald'
                    : 'tactile-btn-gold border-strand-data-deep bg-strand-data text-slate-950'
                } min-h-[48px] col-span-3 sm:col-span-1 w-full px-3 text-xs sm:text-sm whitespace-nowrap overflow-hidden border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150`}
              >
                {isCurrentMastered ? (
                  <>
                    <Check className="h-4 w-4 shrink-0" />
                    <span className="truncate">Mastered!</span>
                  </>
                ) : (
                  <>
                    <Star className="h-4 w-4 shrink-0" />
                    <span className="truncate">I Know This!</span>
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        )}

        {mode === 'quiz' && (
          <motion.div
            key="quiz-stage"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <ExplorerLightningQuiz
              words={words}
              onMasterTerm={(term) => markTermMastered(term, false)}
            />
          </motion.div>
        )}

        {mode === 'spell' && (
          <motion.div
            key={`spell-stage-${activeWord.term}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <ExplorerMiniSpellForge
              word={activeWord}
              onSolved={() => markTermMastered(activeWord.term, true)}
              onNextWord={() => handleSelectIdx((selectedIdx + 1) % words.length)}
            />
          </motion.div>
        )}

        {mode === 'grid' && (
          <motion.div
            key="grid-stage"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <ExplorerAllCardsGrid
              unit={unit}
              lesson={lesson}
              words={words}
              mastered={mastered}
              onToggleMastered={toggleTermMastered}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================================================================
 * SUB-MODE 2: LIGHTNING QUIZ (Animated 4-Choice Streak Challenge)
 * ============================================================================ */
function ExplorerLightningQuiz({
  words,
  onMasterTerm,
}: {
  words: WordWallItem[];
  onMasterTerm: (term: string) => void;
}) {
  const [roundNonce, setRoundNonce] = useState(0);
  const questions = useMemo(() => shuffleItems(words), [words, roundNonce]);
  const [qIdx, setQIdx] = useState(0);
  const [pickedTerm, setPickedTerm] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [shakeWrong, setShakeWrong] = useState(false);

  const isDone = qIdx >= questions.length;
  const currentQ = !isDone ? questions[qIdx] : null;

  const options = useMemo(() => {
    if (!currentQ) return [];
    const distractors = shuffleItems(words.filter((w) => w.term !== currentQ.term)).slice(0, 3);
    return shuffleItems([currentQ, ...distractors]);
  }, [currentQ, words]);

  const handleRestart = () => {
    magicSoundFx.playTap();
    setRoundNonce((n) => n + 1);
    setQIdx(0);
    setPickedTerm(null);
    setStreak(0);
    setBestStreak(0);
    setScore(0);
    setCorrectCount(0);
    setShakeWrong(false);
  };

  const handlePick = (term: string) => {
    if (!currentQ || pickedTerm !== null) return;
    setPickedTerm(term);
    if (term === currentQ.term) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setScore((s) => s + 100 * Math.min(4, nextStreak));
      setCorrectCount((c) => c + 1);
      setBurstKey((k) => k + 1);
      magicSoundFx.playSpellMatch(nextStreak);
      onMasterTerm(currentQ.term);
    } else {
      setStreak(0);
      setShakeWrong(true);
      magicSoundFx.playGentleMiss();
      window.setTimeout(() => setShakeWrong(false), 450);
    }
  };

  const handleNext = () => {
    magicSoundFx.playTap();
    setPickedTerm(null);
    const next = qIdx + 1;
    setQIdx(next);
    if (next >= questions.length) {
      setBurstKey((k) => k + 1);
      magicSoundFx.playVictoryFanfare();
    }
  };

  if (isDone) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-emerald-300/80 dark:border-emerald-700/70 bg-gradient-to-br from-emerald-50 via-white to-amber-50/70 dark:from-emerald-950/60 dark:via-slate-900 dark:to-amber-950/40 p-6 text-center space-y-4 shadow-sm">
        <CelebrationBurst triggerKey={burstKey} particleCount={28} />
        <motion.div
          initial={{ scale: 0.6, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md"
        >
          <Award className="h-7 w-7" />
        </motion.div>
        <div>
          <h4 className="font-display text-lg font-extrabold text-emerald-950 dark:text-emerald-200">
            Lightning Quiz Complete! {score} Points
          </h4>
          <p className="mt-1 text-xs sm:text-sm text-emerald-900 dark:text-emerald-300">
            You nailed <strong className="font-mono">{correctCount}</strong> of{' '}
            <strong className="font-mono">{questions.length}</strong> terms with a top streak of{' '}
            <strong className="font-mono">{bestStreak}</strong>!
          </p>
        </div>
        <button type="button" onClick={handleRestart} className="studio-btn-primary text-xs">
          <RotateCcw className="h-3.5 w-3.5" />
          Play Another Round
        </button>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-blue-200/80 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 p-5 sm:p-6 space-y-4 shadow-sm ${
        shakeWrong ? 'animate-gentle-shake' : ''
      }`}
    >
      <CelebrationBurst triggerKey={burstKey} particleCount={18} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
        <span className="text-strand-systems-deep dark:text-blue-300">
          Question {qIdx + 1} of {questions.length}
        </span>
        <div className="flex items-center gap-3">
          <span className="text-emerald-800 dark:text-emerald-300 font-mono">{score} pts</span>
          <motion.span
            key={`streak-${streak}`}
            initial={{ scale: 1.3 }}
            animate={{ scale: 1 }}
            className={`inline-flex items-center gap-1 font-mono ${
              streak >= 2 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            {streak >= 2 ? `x${Math.min(4, streak)} Streak!` : `Streak ${streak}`}
          </motion.span>
        </div>
      </div>

      {currentQ && (
        <>
          <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-strand-systems-tint/70 dark:bg-slate-800 p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-strand-systems-deep dark:text-blue-300">Which Computing term matches this meaning?</p>
              <p className="mt-1 font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-relaxed">
                “{currentQ.definition}”
              </p>
            </div>
            <SpeechButton text={currentQ.definition} label="Hear clue" />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {options.map((opt, idx) => {
              const answered = pickedTerm !== null;
              const isRight = opt.term === currentQ.term;
              const isPicked = pickedTerm === opt.term;

              let style =
                'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-strand-systems hover:bg-strand-systems-tint dark:hover:bg-slate-700';
              if (answered) {
                if (isRight) {
                  style = 'border-emerald-600 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-200 dark:ring-emerald-800';
                } else if (isPicked) {
                  style = 'border-red-500 bg-strand-media-tint dark:bg-red-950/60 text-strand-media-deep dark:text-red-200';
                } else {
                  style = 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-500 opacity-70';
                }
              }

              return (
                <motion.button
                  key={opt.term}
                  type="button"
                  disabled={answered}
                  whileHover={!answered ? { y: -2 } : undefined}
                  whileTap={!answered ? { scale: 0.97 } : undefined}
                  onClick={() => handlePick(opt.term)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left font-display text-sm font-extrabold shadow-2xs transition-all ${style}`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-current font-mono text-xs">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt.term}</span>
                  </span>
                  {answered && isRight && <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                </motion.button>
              );
            })}
          </div>

          {pickedTerm !== null && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3"
            >
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {pickedTerm === currentQ.term ? (
                  <span className="text-emerald-800 dark:text-emerald-300">
                    Spot on! <strong>{currentQ.term}</strong> has been added to your mastered stars.
                  </span>
                ) : (
                  <span className="text-amber-900 dark:text-amber-300">
                    Good try! The matching term is <strong>{currentQ.term}</strong>.
                  </span>
                )}
              </p>
              <button type="button" onClick={handleNext} className="studio-btn-primary text-xs px-3.5 py-1.5">
                {qIdx + 1 >= questions.length ? 'See Results' : 'Next Term →'}
              </button>
            </motion.div>
          )}
        </>
      )}
    </div>
  );
}

/* ============================================================================
 * SUB-MODE 3: INLINE SPELL FORGE (Bouncy Spring Letter Tile Builder)
 * ============================================================================ */
function ExplorerMiniSpellForge({
  word,
  onSolved,
  onNextWord,
}: {
  word: WordWallItem;
  onSolved: () => void;
  onNextWord: () => void;
}) {
  const targetClean = useMemo(
    () => word.term.toUpperCase().replace(/[^A-Z0-9]/g, ''),
    [word.term]
  );

  const bank = useMemo(
    () => shuffleItems(targetClean.split('').map((ch, id) => ({ id, ch }))),
    [targetClean]
  );

  const [placed, setPlaced] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [wrongShake, setWrongShake] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    setPlaced([]);
    setSolved(false);
    setWrongShake(false);
  }, [word.term]);

  const handleTapLetter = (id: number) => {
    if (solved || placed.includes(id)) return;
    magicSoundFx.playTap();
    const next = [...placed, id];
    setPlaced(next);
    if (next.length === targetClean.length) {
      const built = next.map((tid) => bank.find((b) => b.id === tid)?.ch ?? '').join('');
      if (built === targetClean) {
        setSolved(true);
        setBurstKey((k) => k + 1);
        onSolved();
      } else {
        setWrongShake(true);
        magicSoundFx.playGentleMiss();
        window.setTimeout(() => setWrongShake(false), 460);
      }
    }
  };

  const handleHint = () => {
    if (solved) return;
    magicSoundFx.playHintShimmer();
    let matchLen = 0;
    for (let i = 0; i < placed.length; i++) {
      const ch = bank.find((b) => b.id === placed[i])?.ch;
      if (ch === targetClean[i]) matchLen++;
      else break;
    }
    const kept = placed.slice(0, matchLen);
    const needed = targetClean[matchLen];
    if (!needed) return;
    const found = bank.find((b) => b.ch === needed && !kept.includes(b.id));
    if (!found) return;
    const next = [...kept, found.id];
    setPlaced(next);
    if (next.length === targetClean.length) {
      setSolved(true);
      setBurstKey((k) => k + 1);
      onSolved();
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-blue-200/80 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 p-5 sm:p-6 space-y-4 shadow-sm ${
        wrongShake ? 'animate-gentle-shake' : ''
      }`}
    >
      <CelebrationBurst triggerKey={burstKey} particleCount={22} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-strand-systems-deep dark:text-blue-300">
            Spelling Puzzle · Unscramble the {targetClean.length} letters below to spell the Computing word for this meaning:
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">“{word.definition}”</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={solved}
            onClick={handleHint}
            className="studio-btn-accent text-xs px-3 py-1.5"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Place Hint Letter
          </button>
          {placed.length > 0 && !solved && (
            <button
              type="button"
              onClick={() => {
                magicSoundFx.playTap();
                setPlaced([]);
              }}
              className="studio-btn-secondary text-xs px-2.5 py-1.5"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Forged Answer Slots */}
      <div
        className={`flex flex-wrap items-center gap-1.5 rounded-xl border p-3.5 min-h-[64px] transition-colors ${
          solved
            ? 'border-emerald-400/80 bg-emerald-50/90 dark:bg-emerald-950/60'
            : wrongShake
              ? 'border-red-400 bg-strand-media-tint dark:bg-red-950/60'
              : 'border-slate-200/80 dark:border-white/10 bg-slate-50/85 dark:bg-slate-800/75'
        }`}
      >
        {targetClean.split('').map((_, idx) => {
          const tid = placed[idx];
          const tile = tid !== undefined ? bank.find((b) => b.id === tid) : null;
          return tile ? (
            <motion.button
              key={`placed-${idx}-${tile.id}`}
              type="button"
              disabled={solved}
              initial={{ scale: 0.7, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 450, damping: 22 }}
              onClick={() => {
                if (solved) return;
                magicSoundFx.playTap();
                setPlaced((p) => p.filter((_, i) => i !== idx));
              }}
              className={`flex h-10 min-w-[38px] items-center justify-center rounded-lg border-2 px-2 font-mono text-base font-extrabold shadow-xs ${
                solved
                  ? 'border-emerald-700 bg-emerald-600 text-white'
                  : 'border-strand-systems-deep bg-strand-systems text-white hover:bg-strand-systems'
              }`}
            >
              {tile.ch}
            </motion.button>
          ) : (
            <div
              key={`slot-${idx}`}
              className="flex h-10 min-w-[38px] items-center justify-center rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-xs font-bold text-slate-400 dark:text-slate-500"
            >
              {idx + 1}
            </div>
          );
        })}
      </div>

      {!solved ? (
        <div className="flex flex-wrap items-center gap-2">
          {bank.map((tile) => {
            const used = placed.includes(tile.id);
            return (
              <motion.button
                key={tile.id}
                type="button"
                disabled={used}
                whileHover={!used ? { y: -3, scale: 1.06 } : undefined}
                whileTap={!used ? { scale: 0.92 } : undefined}
                onClick={() => handleTapLetter(tile.id)}
                className={`flex h-11 min-w-[42px] items-center justify-center rounded-xl border-2 px-2.5 font-mono text-base font-extrabold transition-colors ${
                  used
                    ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed'
                    : 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 shadow-xs hover:border-amber-700 hover:bg-amber-200/70 dark:hover:bg-amber-900/60'
                }`}
              >
                {tile.ch}
              </motion.button>
            );
          })}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300/80 dark:border-emerald-700/70 bg-emerald-50/90 dark:bg-emerald-950/60 p-3.5"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-200">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              Brilliant! You forged <strong>{word.term}</strong> and earned a star!
            </span>
          </div>
          <button type="button" onClick={onNextWord} className="studio-btn-primary text-xs px-3.5 py-1.5">
            Next Term →
          </button>
        </motion.div>
      )}
    </div>
  );
}

/* ============================================================================
 * SUB-MODE 4: ALL TERMS INTERACTIVE 3D MINI FLIP-CARD GRID
 * ============================================================================ */
function ExplorerAllCardsGrid({
  unit,
  lesson = null,
  words,
  mastered,
  onToggleMastered,
}: {
  unit: Unit;
  lesson?: Lesson | null;
  words: WordWallItem[];
  mastered: string[];
  onToggleMastered: (term: string) => void;
}) {
  const [flippedSet, setFlippedSet] = useState<Record<string, boolean>>({});
  const cardTheme = useMemo(() => getUnitFlipCardTheme(unit, lesson), [unit, lesson]);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-stretch">
      {words.map((item, idx) => {
        const isFlipped = Boolean(flippedSet[item.term]);
        const isDone = mastered.includes(item.term);

        return (
          <motion.div
            key={item.term}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(idx * 0.04, 0.25), duration: 0.22 }}
            className="perspective-1200 h-full"
          >
            <div
              onClick={() => {
                magicSoundFx.playTap();
                setFlippedSet((prev) => ({ ...prev, [item.term]: !prev[item.term] }));
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  magicSoundFx.playTap();
                  setFlippedSet((prev) => ({ ...prev, [item.term]: !prev[item.term] }));
                }
              }}
              className="h-full w-full cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems"
            >
              <AnimatePresence mode="wait" initial={false}>
                {!isFlipped ? (
                  <motion.div
                    key={`mini-front-${item.term}`}
                    initial={{ rotateY: -80, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: 80, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className={`relative h-full min-h-[176px] rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-2.5 overflow-hidden transition-all shadow-[0_10px_26px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_14px_28px_-14px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] ${
                      isDone
                        ? 'border-strand-programming/45 bg-gradient-to-br from-white via-emerald-50/65 to-strand-programming-tint/70 dark:from-slate-900 dark:via-emerald-950/45 dark:to-emerald-950/75'
                        : `${cardTheme.frontBorderClass} ${cardTheme.frontHoverBorderClass} ${cardTheme.frontSurfaceClass}`
                    }`}
                  >
                    <UnitFlipCardBackdrop
                      unit={unit}
                      lesson={lesson}
                      side="front"
                      variant="grid"
                    />

                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-ink-secondary">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <div
                        role="presentation"
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <SpeechButton text={`${item.term}. ${item.definition}`} label={`Hear ${item.term}`} />
                        <button
                          type="button"
                          onClick={() => onToggleMastered(item.term)}
                          title={isDone ? 'Mastered' : 'Mark as mastered'}
                          aria-label={isDone ? `Unmark ${item.term} as mastered` : `Mark ${item.term} as mastered`}
                          className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg p-1.5 transition-colors ${
                            isDone
                              ? 'bg-strand-programming text-white'
                              : 'bg-white/85 dark:bg-slate-800/85 text-ink-secondary hover:bg-strand-data/20 hover:text-strand-data-deep'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isDone ? 'fill-white' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <p className="relative z-10 font-display text-sm sm:text-base font-extrabold text-ink-primary leading-snug break-words">
                      {item.term}
                    </p>

                    <div className={`relative z-10 flex items-center justify-between text-xs font-semibold ${isDone ? 'text-strand-programming-deep' : cardTheme.frontAccentTextClass} whitespace-nowrap`}>
                      <span>{isDone ? 'Star Earned' : 'Tap to flip'}</span>
                      <RotateCw className="h-3 w-3 shrink-0" />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`mini-back-${item.term}`}
                    initial={{ rotateY: 80, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: -80, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className={`relative h-full min-h-[176px] rounded-2xl border ${cardTheme.backBorderClass} ${cardTheme.backSurfaceClass} p-4 sm:p-5 flex flex-col justify-between gap-2.5 overflow-hidden shadow-[0_10px_26px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_14px_28px_-14px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)]`}
                  >
                    <UnitFlipCardBackdrop
                      unit={unit}
                      lesson={lesson}
                      side="back"
                      variant="grid"
                    />
                    <p className={`relative z-10 text-xs font-extrabold ${cardTheme.backAccentTextClass} truncate`}>
                      {item.term}
                    </p>
                    <p className="relative z-10 text-xs font-medium text-ink-primary leading-relaxed">
                      {item.definition}
                    </p>
                    <span className={`relative z-10 text-xs font-bold ${cardTheme.backAccentTextClass} whitespace-nowrap`}>
                      Tap to flip back
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
