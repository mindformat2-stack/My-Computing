import {
  Award,
  Check,
  CheckCircle2,
  Flame,
  Hammer,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Square,
  Star,
  Volume2,
  VolumeX,
  Wand2,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import magicalWordRealmBannerImg from '../../assets/images/magical_word_realm_banner_1796897209609.jpg';
import { dataService } from '../../services/dataService';
import {
  type AiWordQuestPack,
  generateAiWordQuest,
  playAiStudioVoice,
  stopAiStudioAudio,
} from '../../services/geminiClient';
import type { Lesson, Student, Unit, WordWallItem } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { AmbientAuroraGlow, CelebrationBurst } from '../shared/MotionPrimitives';
import { SpeechButton } from '../shared/SpeechButton';
import { ComputingSprint } from './ComputingSprint';

const MAGICAL_BANNER_IMG = magicalWordRealmBannerImg;

type MagicMode = 'match' | 'forge' | 'ai-quest' | 'sprint';

interface MagicalWordRealmProps {
  student: Student;
  unit: Unit;
  unitLessons: Lesson[];
}

function shuffleArr<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function MagicalWordRealm({
  student,
  unit,
  unitLessons,
}: MagicalWordRealmProps) {
  const [mode, setMode] = useState<MagicMode>('match');
  const [muted, setMuted] = useState(magicSoundFx.isMuted());
  const [bannerFailed, setBannerFailed] = useState(false);
  const [realmStars, setRealmStars] = useState(0);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    magicSoundFx.setMuted(next);
    if (!next) magicSoundFx.playTap();
  };

  useEffect(() => {
    stopAiStudioAudio();
  }, [unit.id, mode]);

  if (unit.wordWall.length < 2) {
    return (
      <div className="studio-card p-8 text-center">
        <Wand2 className="mx-auto h-8 w-8 text-indigo-400" />
        <p className="mt-2 text-sm font-medium text-slate-700">
          Add at least 2 vocabulary words to this unit to unlock the Magical Word Studio.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Enchanted Storybook Hero Header */}
      <section className="overflow-hidden rounded-2xl border-2 border-indigo-900 bg-slate-950 shadow-md relative">
        <div className="relative min-h-[165px] sm:min-h-[195px] flex flex-col justify-end p-5 sm:p-7">
          {!bannerFailed ? (
            <img
              src={MAGICAL_BANNER_IMG}
              alt="Enchanted Computing Word Academy library"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="absolute inset-0 h-full w-full object-cover opacity-85"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-slate-950/20" />
          <AmbientAuroraGlow variant="warm" />

          <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-300">
                <Wand2 className="h-3.5 w-3.5" />
                <span>Magical Word Realm</span>
                <span aria-hidden="true" className="text-amber-300/60">·</span>
                <span>{unit.yearGroup}</span>
                <span aria-hidden="true" className="text-amber-300/60">·</span>
                <span>{unit.wordWall.length} Computing Spells</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {unit.title} — Spellbook Arena
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Match computing terms, forge key vocabulary from jumbled letters, or tackle a fresh Word Riddle Quest!
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex items-center gap-2 rounded-xl border-2 border-amber-400/70 bg-slate-950/80 px-3.5 py-2 text-xs font-bold text-amber-300 tabular-nums backdrop-blur-xs">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span>{realmStars} Stars Earned</span>
              </div>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Turn sound effects on' : 'Mute sound effects'}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-white/30 bg-slate-900/80 px-3 py-2 text-xs font-bold text-white hover:border-amber-300 hover:bg-slate-800 transition-colors"
              >
                {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
                {muted ? 'Muted' : 'Sound On'}
              </button>
            </div>
          </div>
        </div>

        {/* 4 Magical Game Mode Selector Tabs */}
        <div className="border-t-2 border-indigo-900/80 bg-slate-900 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'match', label: '1. Spellcraft Match', icon: Sparkles },
                { id: 'forge', label: '2. Rune Letter Forge', icon: Hammer },
                { id: 'ai-quest', label: '3. Word Riddle Quest', icon: Wand2 },
                { id: 'sprint', label: '4. 60-Second Sprint', icon: Flame },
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
                  className={`inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-2 text-xs font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'border-amber-400 bg-amber-400 text-slate-950 shadow-sm'
                      : 'border-slate-700 bg-slate-800 text-slate-100 hover:border-indigo-400 hover:bg-slate-700'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Active Game Mode Stage with Smooth Spring Transition */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${mode}-${unit.id}`}
          initial={{ opacity: 0, y: 12, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.995 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        >
          {mode === 'match' && (
            <SpellcraftMatchArena
              words={unit.wordWall}
              onEarnStars={(s) => {
                setRealmStars((prev) => prev + s);
                dataService.awardActivityReward(student.code, {
                  activityKey: `wordrealm_match_${unit.id}_${new Date().toISOString().slice(0, 10)}`,
                  label: `Spellcraft Match (${unit.title})`,
                  coins: s * 5,
                  gems: s >= 3 ? 1 : 0,
                  xpBonus: s * 6,
                });
              }}
            />
          )}

          {mode === 'forge' && (
            <RuneLetterForgeArena
              words={unit.wordWall}
              onEarnStars={(s) => {
                setRealmStars((prev) => prev + s);
                dataService.awardActivityReward(student.code, {
                  activityKey: `wordrealm_forge_${unit.id}_${new Date().toISOString().slice(0, 10)}`,
                  label: `Rune Letter Forge (${unit.title})`,
                  coins: s * 5,
                  gems: 1,
                  xpBonus: s * 6,
                });
              }}
            />
          )}

          {mode === 'ai-quest' && (
            <AiRiddleWeaverArena
              unit={unit}
              onEarnStars={(s) => {
                setRealmStars((prev) => prev + s);
                dataService.awardActivityReward(student.code, {
                  activityKey: `wordrealm_aiquest_${unit.id}_${new Date().toISOString().slice(0, 10)}`,
                  label: `AI Riddle Weaver (${unit.title})`,
                  coins: s * 6,
                  gems: 1,
                  xpBonus: s * 7,
                });
              }}
            />
          )}

          {mode === 'sprint' && (
            <ComputingSprint student={student} unit={unit} unitLessons={unitLessons} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// MODE 1: SPELLCRAFT MATCH (Enchanted Pairs + Combo Multiplier + Star Burst)
// ============================================================================
function SpellcraftMatchArena({
  words,
  onEarnStars,
}: {
  words: WordWallItem[];
  onEarnStars: (stars: number) => void;
}) {
  const [roundNonce, setRoundNonce] = useState(0);
  const activeSet = useMemo(() => shuffleArr(words).slice(0, 6), [words, roundNonce]);
  const shuffledDefs = useMemo(() => shuffleArr(activeSet), [activeSet]);

  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [matchedTerms, setMatchedTerms] = useState<Set<string>>(() => new Set());
  const [wrongPair, setWrongPair] = useState<{ term: string; defTerm: string } | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [finished, setFinished] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  const handleRestart = () => {
    magicSoundFx.playTap();
    setRoundNonce((n) => n + 1);
    setSelectedTerm(null);
    setMatchedTerms(new Set());
    setWrongPair(null);
    setStreak(0);
    setBestStreak(0);
    setPoints(0);
    setAttempts(0);
    setFinished(false);
  };

  const handlePickMeaning = (targetItem: WordWallItem) => {
    if (!selectedTerm || matchedTerms.has(targetItem.term)) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (selectedTerm === targetItem.term) {
      const nextStreak = streak + 1;
      const multiplier = Math.min(4, nextStreak);
      const nextMatched = new Set(matchedTerms);
      nextMatched.add(targetItem.term);

      setMatchedTerms(nextMatched);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setPoints((p) => p + 100 * multiplier);
      setSelectedTerm(null);
      setWrongPair(null);
      setBurstKey((k) => k + 1);
      magicSoundFx.playSpellMatch(nextStreak);

      if (nextMatched.size === activeSet.length) {
        setFinished(true);
        const accuracy = Math.round((activeSet.length / nextAttempts) * 100);
        const earned = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;
        onEarnStars(earned);
        window.setTimeout(() => magicSoundFx.playVictoryFanfare(), 220);
      }
    } else {
      setStreak(0);
      setWrongPair({ term: selectedTerm, defTerm: targetItem.term });
      magicSoundFx.playGentleMiss();
      window.setTimeout(() => setWrongPair(null), 600);
    }
  };

  const progressPct = Math.round((matchedTerms.size / Math.max(1, activeSet.length)) * 100);

  return (
    <section className="relative overflow-hidden studio-card p-6 space-y-5 border-2 border-indigo-200">
      <CelebrationBurst triggerKey={burstKey} particleCount={finished ? 30 : 18} />
      {/* Compact Game HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-3 tabular-nums">
        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
          <span>
            Runes Sealed:{' '}
            <strong className="font-mono text-indigo-900">
              {matchedTerms.size} / {activeSet.length}
            </strong>
          </span>
          <span>
            Spell Points:{' '}
            <motion.strong
              key={`pts-${points}`}
              initial={{ scale: 1.25 }}
              animate={{ scale: 1 }}
              className="inline-block font-mono text-emerald-800"
            >
              {points}
            </motion.strong>
          </span>
          <span>
            Combo:{' '}
            <motion.strong
              key={`combo-${streak}`}
              initial={{ scale: 1.3 }}
              animate={{ scale: 1 }}
              className="inline-block font-mono text-amber-700"
            >
              {streak > 1 ? `x${Math.min(4, streak)} Streak!` : `${streak}`}
            </motion.strong>
          </span>
        </div>
        <button
          type="button"
          onClick={handleRestart}
          className="studio-btn-secondary text-xs px-3 py-1.5"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Deal
        </button>
      </div>

      {/* Crystal Charge Bar */}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
        <motion.div
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ type: 'spring', stiffness: 200, damping: 24 }}
          className="h-full rounded-full bg-gradient-to-r from-indigo-700 via-violet-600 to-amber-500 fancy-shimmer-bar"
        />
      </div>

      {finished ? (
        <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-6 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <Award className="h-7 w-7" />
          </div>
          <div>
            <h3 className="font-display text-xl font-extrabold text-emerald-950">
              Spellbook Sealed! {points} Spell Points
            </h3>
            <p className="mt-1 text-sm text-emerald-900">
              You matched all {activeSet.length} computing terms with a best streak of{' '}
              <strong className="font-mono">{bestStreak}</strong>!
            </p>
          </div>
          <button type="button" onClick={handleRestart} className="studio-btn-primary">
            <RotateCcw className="h-4 w-4" />
            Play Another Enchanted Round
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Left: Computing Term Runes */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-indigo-900">
              Step 1 — Tap a Computing Term Rune
            </p>
            {activeSet.map((item) => {
              const isMatched = matchedTerms.has(item.term);
              const isSelected = selectedTerm === item.term;
              const isWrong = wrongPair?.term === item.term;

              let cls =
                'border-indigo-300 bg-indigo-50/70 text-indigo-950 hover:border-indigo-700 hover:bg-indigo-100';
              if (isMatched) {
                cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 opacity-85';
              } else if (isWrong) {
                cls = 'border-rose-500 bg-rose-50 text-rose-900';
              } else if (isSelected) {
                cls =
                  'border-amber-500 bg-amber-100 text-slate-950 ring-2 ring-amber-400/50 scale-[1.01]';
              }

              return (
                <div key={item.term} className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      magicSoundFx.playTap();
                      setSelectedTerm(item.term);
                    }}
                    className={`flex min-h-[50px] flex-1 items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left font-display text-sm sm:text-base font-extrabold transition-all duration-150 ${cls}`}
                  >
                    <span>{item.term}</span>
                    {isMatched ? (
                      <Check className="h-4 w-4 text-emerald-700 shrink-0" />
                    ) : isSelected ? (
                      <Sparkles className="h-4 w-4 text-amber-700 shrink-0" />
                    ) : null}
                  </button>
                  <SpeechButton text={item.term} label={`Hear ${item.term}`} />
                </div>
              );
            })}
          </div>

          {/* Right: Meaning Scrolls */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-indigo-900">
              Step 2 — Tap its Matching Meaning Scroll
            </p>
            {shuffledDefs.map((item) => {
              const isMatched = matchedTerms.has(item.term);
              const isWrong = wrongPair?.defTerm === item.term;

              let cls = selectedTerm
                ? 'border-slate-400 bg-white text-slate-900 hover:border-indigo-800 hover:bg-indigo-50'
                : 'border-slate-300 bg-slate-50 text-slate-600';
              if (isMatched) {
                cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 opacity-85';
              } else if (isWrong) {
                cls = 'border-rose-500 bg-rose-50 text-rose-900 animate-gentle-shake';
              }

              return (
                <div key={`def-${item.term}`} className="flex items-center gap-2">
                  <motion.button
                    type="button"
                    disabled={isMatched || !selectedTerm}
                    whileHover={!isMatched && selectedTerm ? { x: 3 } : undefined}
                    whileTap={!isMatched && selectedTerm ? { scale: 0.98 } : undefined}
                    onClick={() => handlePickMeaning(item)}
                    className={`flex min-h-[50px] flex-1 items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-medium leading-snug transition-colors duration-150 ${cls}`}
                  >
                    <span>{item.definition}</span>
                    {isMatched && <Check className="h-4 w-4 text-emerald-700 shrink-0" />}
                  </motion.button>
                  <SpeechButton text={item.definition} label="Hear meaning" />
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
// MODE 2: RUNE LETTER FORGE (Tactile Letter Unscrambler + 4-Tier Magic Wand)
// ============================================================================
function RuneLetterForgeArena({
  words,
  onEarnStars,
}: {
  words: WordWallItem[];
  onEarnStars: (stars: number) => void;
}) {
  // Choose forgeable terms (alpha letters <= 16 chars so tiles stay crisp and fun)
  const forgePool = useMemo(() => {
    const clean = words.filter((w) => w.term.replace(/[^a-zA-Z]/g, '').length >= 3 && w.term.replace(/[^a-zA-Z]/g, '').length <= 16);
    return shuffleArr(clean.length > 0 ? clean : words).slice(0, 5);
  }, [words]);

  const [wordIdx, setWordIdx] = useState(0);
  const [hintTier, setHintTier] = useState(0);
  const [placedTileIds, setPlacedTileIds] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [wrongShake, setWrongShake] = useState(false);
  const [allDone, setAllDone] = useState(false);

  const currentItem = forgePool[Math.min(wordIdx, forgePool.length - 1)];
  const targetClean = useMemo(
    () => currentItem.term.toUpperCase().replace(/[^A-Z0-9]/g, ''),
    [currentItem.term]
  );

  const letterBank = useMemo(() => {
    const chars = targetClean.split('').map((ch, idx) => ({ id: idx, ch }));
    return shuffleArr(chars);
  }, [targetClean]);

  useEffect(() => {
    setPlacedTileIds([]);
    setHintTier(0);
    setSolved(false);
    setWrongShake(false);
  }, [wordIdx, currentItem.term]);

  const placedChars = placedTileIds
    .map((id) => letterBank.find((t) => t.id === id)?.ch ?? '')
    .join('');

  const handleTapBankTile = (tileId: number) => {
    if (solved || placedTileIds.includes(tileId)) return;
    magicSoundFx.playTap();
    const next = [...placedTileIds, tileId];
    setPlacedTileIds(next);

    if (next.length === targetClean.length) {
      const attempt = next
        .map((id) => letterBank.find((t) => t.id === id)?.ch ?? '')
        .join('');
      if (attempt === targetClean) {
        setSolved(true);
        magicSoundFx.playSpellMatch(wordIdx + 2);
      } else {
        setWrongShake(true);
        magicSoundFx.playGentleMiss();
        window.setTimeout(() => setWrongShake(false), 550);
      }
    }
  };

  const handleRemovePlaced = (posIdx: number) => {
    if (solved) return;
    magicSoundFx.playTap();
    setPlacedTileIds((prev) => prev.filter((_, i) => i !== posIdx));
  };

  const handleUseMagicWand = () => {
    if (solved) return;
    magicSoundFx.playHintShimmer();
    if (hintTier < 2) {
      setHintTier((t) => t + 1);
      return;
    }
    // Tier 3+: Auto-place the next exact letter cleanly!
    let matchingPrefixLen = 0;
    for (let i = 0; i < placedTileIds.length; i++) {
      const ch = letterBank.find((t) => t.id === placedTileIds[i])?.ch;
      if (ch === targetClean[i]) matchingPrefixLen++;
      else break;
    }
    const kept = placedTileIds.slice(0, matchingPrefixLen);
    const neededChar = targetClean[matchingPrefixLen];
    if (!neededChar) return;
    const availableTile = letterBank.find(
      (t) => t.ch === neededChar && !kept.includes(t.id)
    );
    if (!availableTile) return;
    const next = [...kept, availableTile.id];
    setPlacedTileIds(next);
    setHintTier(3);
    if (next.length === targetClean.length) {
      setSolved(true);
      magicSoundFx.playSpellMatch(wordIdx + 2);
    }
  };

  const handleNextWord = () => {
    if (wordIdx + 1 >= forgePool.length) {
      setAllDone(true);
      onEarnStars(3);
      magicSoundFx.playVictoryFanfare();
    } else {
      setWordIdx((i) => i + 1);
    }
  };

  if (allDone) {
    return (
      <section className="studio-card p-8 text-center space-y-4 border-2 border-emerald-400 bg-emerald-50/70">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
          <Hammer className="h-7 w-7" />
        </div>
        <h3 className="font-display text-xl font-extrabold text-emerald-950">
          Master Rune Forger!
        </h3>
        <p className="text-sm text-emerald-900 max-w-md mx-auto">
          You forged all {forgePool.length} secret computing words from their definitions and earned 3 Golden Stars!
        </p>
        <button
          type="button"
          onClick={() => {
            setWordIdx(0);
            setAllDone(false);
          }}
          className="studio-btn-primary"
        >
          <RotateCcw className="h-4 w-4" />
          Forge Again
        </button>
      </section>
    );
  }

  return (
    <section className="studio-card p-6 space-y-5 border-2 border-indigo-200">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-bold text-indigo-800">
            Rune Forge · Word {wordIdx + 1} of {forgePool.length}
          </div>
          <h3 className="font-display text-lg font-extrabold text-slate-900">
            Tap the glowing letter runes in order to forge the computing word!
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={solved}
            onClick={handleUseMagicWand}
            className="studio-btn-accent text-xs px-3.5 py-2"
          >
            <Wand2 className="h-3.5 w-3.5" />
            {hintTier === 0
              ? 'Magic Hint (1/3)'
              : hintTier === 1
                ? 'Reveal First & Last (2/3)'
                : 'Auto-Place Next Letter'}
          </button>
          <SpeechButton text={currentItem.definition} label="Hear definition clue" />
        </div>
      </div>

      {/* Clue Scroll */}
      <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 p-5">
        <div className="text-xs font-bold text-indigo-900">Clue from the Spellbook:</div>
        <p className="mt-1 font-display text-base sm:text-lg font-bold text-slate-900 leading-relaxed">
          “{currentItem.definition}”
        </p>
        {hintTier >= 1 && (
          <p className="mt-2 text-xs font-bold text-amber-900">
            Magic Hint: {targetClean.length} letters
            {hintTier >= 2
              ? ` · Starts with "${targetClean[0]}" and ends with "${targetClean[targetClean.length - 1]}"`
              : ''}
          </p>
        )}
      </div>

      {/* Answer Forge Slots */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
          <span>Your Forged Word (tap a placed letter to remove it):</span>
          {placedTileIds.length > 0 && !solved && (
            <button
              type="button"
              onClick={() => setPlacedTileIds([])}
              className="text-indigo-800 hover:underline"
            >
              Clear Slots
            </button>
          )}
        </div>
        <div
          className={`flex flex-wrap items-center gap-2 rounded-2xl border-2 p-4 min-h-[76px] transition-colors ${
            solved
              ? 'border-emerald-500 bg-emerald-50'
              : wrongShake
                ? 'border-rose-500 bg-rose-50 animate-gentle-shake'
                : 'border-slate-300 bg-slate-50'
          }`}
        >
          {targetClean.split('').map((_, slotIdx) => {
            const tileId = placedTileIds[slotIdx];
            const tile = tileId !== undefined ? letterBank.find((t) => t.id === tileId) : null;
            return tile ? (
              <button
                key={`slot-${slotIdx}`}
                type="button"
                disabled={solved}
                onClick={() => handleRemovePlaced(slotIdx)}
                className={`flex h-12 min-w-[46px] items-center justify-center rounded-xl border-2 px-3 font-mono text-lg font-extrabold shadow-xs transition-all ${
                  solved
                    ? 'border-emerald-700 bg-emerald-600 text-white'
                    : 'border-indigo-900 bg-indigo-800 text-white hover:bg-indigo-700'
                }`}
              >
                {tile.ch}
              </button>
            ) : (
              <div
                key={`empty-${slotIdx}`}
                className="flex h-12 min-w-[46px] items-center justify-center rounded-xl border-2 border-dashed border-slate-400 bg-white font-mono text-sm font-bold text-slate-400"
              >
                {slotIdx + 1}
              </div>
            );
          })}
        </div>
        {wrongShake && (
          <p className="text-xs font-bold text-rose-700">
            Almost! “{placedChars}” isn’t quite right — tap any letter to rearrange or wave the Magic Hint wand.
          </p>
        )}
      </div>

      {/* Jumbled Golden Rune Bank */}
      {!solved ? (
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-600">Available Golden Letter Runes:</div>
          <div className="flex flex-wrap items-center gap-2.5">
            {letterBank.map((tile) => {
              const used = placedTileIds.includes(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={used}
                  onClick={() => handleTapBankTile(tile.id)}
                  className={`flex h-12 min-w-[48px] items-center justify-center rounded-xl border-2 px-3 font-mono text-lg font-extrabold transition-all active:scale-95 ${
                    used
                      ? 'border-slate-200 bg-slate-100 text-slate-300 cursor-not-allowed'
                      : 'border-amber-500 bg-amber-50 text-amber-950 shadow-xs hover:border-amber-700 hover:bg-amber-200/80'
                  }`}
                >
                  {tile.ch}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-emerald-400 bg-emerald-50 p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-display text-base font-extrabold text-emerald-950">
                Forged: {currentItem.term}!
              </p>
              <p className="text-xs sm:text-sm text-emerald-900">{currentItem.definition}</p>
            </div>
          </div>
          <button type="button" onClick={handleNextWord} className="studio-btn-primary">
            {wordIdx + 1 >= forgePool.length ? 'Finish & Claim Stars' : 'Next Secret Word →'}
          </button>
        </div>
      )}
    </section>
  );
}

// ============================================================================
// MODE 3: AI RIDDLE WEAVER (Gemini AI Dynamic Magical Quest + AI Voice!)
// ============================================================================
function shuffleWordQuestOptions(options: string[], correctIndex: number): {
  options: string[];
  correctIndex: number;
} {
  if (!Array.isArray(options) || options.length <= 1) {
    return { options: Array.isArray(options) ? [...options] : [], correctIndex: 0 };
  }
  const indexed = options.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  const nextCorrect = indexed.findIndex((item) => item.isCorrect);
  return {
    options: indexed.map((item) => item.text),
    correctIndex: nextCorrect >= 0 ? nextCorrect : 0,
  };
}

function AiRiddleWeaverArena({
  unit,
  onEarnStars,
}: {
  unit: Unit;
  onEarnStars: (stars: number) => void;
}) {
  const [quest, setQuest] = useState<AiWordQuestPack | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [step, setStep] = useState<number>(0); // 0..riddles.length-1, then riddles.length = boss, then +1 = done
  const [picked, setPicked] = useState<number | null>(null);
  const [correctTotal, setCorrectTotal] = useState(0);

  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);

  const handleConjureQuest = async () => {
    setLoading(true);
    setError(null);
    stopAiStudioAudio();
    setVoicePlaying(false);
    try {
      const data = await generateAiWordQuest({
        yearGroup: unit.yearGroup,
        unitTitle: unit.title,
        wordWall: unit.wordWall,
      });
      if (!data.riddles || data.riddles.length === 0) {
        throw new Error('Could not load a new riddle quest right now. Please try again.');
      }
      const shuffledQuest: AiWordQuestPack = {
        ...data,
        riddles: data.riddles.map((r) => {
          const mixed = shuffleWordQuestOptions(r.options, r.correctIndex);
          return { ...r, options: mixed.options, correctIndex: mixed.correctIndex };
        }),
        bossSpell: (() => {
          const mixedBoss = shuffleWordQuestOptions(
            data.bossSpell.options,
            data.bossSpell.correctIndex
          );
          return {
            ...data.bossSpell,
            options: mixedBoss.options,
            correctIndex: mixedBoss.correctIndex,
          };
        })(),
      };
      setQuest(shuffledQuest);
      setStep(0);
      setPicked(null);
      setCorrectTotal(0);
      magicSoundFx.playSpellMatch(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load a new riddle quest right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSpeakText = async (text: string) => {
    if (voicePlaying) {
      stopAiStudioAudio();
      setVoicePlaying(false);
      return;
    }
    setVoiceLoading(true);
    try {
      await playAiStudioVoice({
        text,
        voice: 'Puck',
        style: 'Playful, whimsical storybook narrator reading a magical computing riddle clearly to primary pupils',
        onStart: () => {
          setVoiceLoading(false);
          setVoicePlaying(true);
        },
        onEnd: () => {
          setVoiceLoading(false);
          setVoicePlaying(false);
        },
      });
    } catch (err) {
      setVoiceLoading(false);
      setVoicePlaying(false);
      setError(err instanceof Error ? err.message : 'Voice playback unavailable right now.');
    }
  };

  if (!quest) {
    return (
      <section className="studio-card p-6 sm:p-8 text-center space-y-4 border-2 border-violet-300 bg-gradient-to-br from-violet-50/70 via-white to-indigo-50/70">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-800 text-amber-300 shadow-sm">
          <Wand2 className="h-7 w-7" />
        </div>
        <div className="space-y-1.5 max-w-xl mx-auto">
          <h3 className="font-display text-xl font-extrabold text-slate-900">
            Computing Riddle Quest — {unit.title}
          </h3>
          <p className="text-sm leading-relaxed text-slate-700">
            Create a fresh set of computing riddles, memory rhymes, real-world examples, and a Boss Challenge using your Word Wall for {unit.yearGroup}!
          </p>
        </div>

        {error && (
          <div className="mx-auto max-w-md rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleConjureQuest}
          className="studio-btn-primary px-6 py-3 text-sm"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Weaving Your Magical Quest…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Conjure Fresh AI Word Quest
            </>
          )}
        </button>
      </section>
    );
  }

  const totalRiddles = quest.riddles.length;
  const isBoss = step === totalRiddles;
  const isFinished = step > totalRiddles;
  const currentRiddle = !isBoss && !isFinished ? quest.riddles[step] : null;

  const handleChooseOption = (idx: number, correctIndex: number) => {
    if (picked !== null) return;
    setPicked(idx);
    if (idx === correctIndex) {
      setCorrectTotal((c) => c + 1);
      magicSoundFx.playSpellMatch(step + 2);
    } else {
      magicSoundFx.playGentleMiss();
    }
  };

  const handleAdvance = () => {
    stopAiStudioAudio();
    setVoicePlaying(false);
    setPicked(null);
    if (isBoss) {
      setStep(totalRiddles + 1);
      onEarnStars(correctTotal >= totalRiddles ? 3 : 2);
      magicSoundFx.playVictoryFanfare();
    } else {
      setStep((s) => s + 1);
    }
  };

  if (isFinished) {
    return (
      <section className="studio-card p-8 text-center space-y-4 border-2 border-violet-400 bg-violet-50/60">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-800 text-amber-300 shadow-sm">
          <Award className="h-7 w-7" />
        </div>
        <h3 className="font-display text-2xl font-extrabold text-slate-900">
          Quest Complete: {quest.questTitle}
        </h3>
        <p className="text-sm text-slate-700 max-w-md mx-auto">
          You conquered <strong className="font-mono">{correctTotal}</strong> out of{' '}
          <strong className="font-mono">{totalRiddles + 1}</strong> magical riddles &amp; the Boss Spell!
        </p>
        <button
          type="button"
          disabled={loading}
          onClick={handleConjureQuest}
          className="studio-btn-primary"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Conjure Another Brand-New Quest
        </button>
      </section>
    );
  }

  return (
    <section className="studio-card p-6 space-y-5 border-2 border-violet-300">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-bold text-violet-800">
            {isBoss ? 'Grand Boss Spell' : `Enchanted Riddle ${step + 1} of ${totalRiddles}`} · {quest.questTitle}
          </div>
          <p className="mt-0.5 text-xs text-slate-600">{quest.storyIntro}</p>
        </div>
        <button
          type="button"
          disabled={voiceLoading}
          onClick={() =>
            handleSpeakText(
              isBoss
                ? `${quest.bossSpell.title}. ${quest.bossSpell.scenario}`
                : currentRiddle?.riddleClue ?? ''
            )
          }
          className="studio-btn-accent text-xs px-3 py-1.5"
        >
          {voiceLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : voicePlaying ? (
            <Square className="h-3.5 w-3.5" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
          {voiceLoading ? 'Loading Voice…' : voicePlaying ? 'Stop Narrator' : 'Hear AI Narrator'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-950">
          {error}
        </div>
      )}

      {currentRiddle && (
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-violet-200 bg-violet-50/70 p-5">
            <p className="font-display text-lg font-extrabold text-slate-900 leading-relaxed">
              “{currentRiddle.riddleClue}”
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {currentRiddle.options.map((opt, idx) => {
              const answered = picked !== null;
              const isRight = idx === currentRiddle.correctIndex;
              const isChosen = picked === idx;

              let cls =
                'border-slate-400 bg-white text-slate-900 hover:border-violet-700 hover:bg-violet-50';
              if (answered) {
                if (isRight) cls = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                else if (isChosen) cls = 'border-rose-500 bg-rose-50 text-rose-950';
                else cls = 'border-slate-200 bg-slate-100 text-slate-400';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChooseOption(idx, currentRiddle.correctIndex)}
                  className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left font-display text-base font-bold transition-all ${cls}`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current font-mono text-xs font-extrabold">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 p-5 space-y-3">
              <div className="flex items-start gap-2.5">
                {picked === currentRiddle.correctIndex ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5 text-sm">
                  <p className="font-bold text-slate-900">
                    Secret Term: <span className="text-indigo-900">{currentRiddle.targetTerm}</span>
                  </p>
                  <p className="text-slate-800">
                    <strong className="text-violet-900">Memory Spell:</strong> {currentRiddle.memorySpell}
                  </p>
                  <p className="text-slate-700">
                    <strong className="text-slate-900">In Real Life:</strong> {currentRiddle.realWorldExample}
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={handleAdvance} className="studio-btn-primary text-xs">
                  {step + 1 >= totalRiddles ? 'Face the Grand Boss Spell →' : 'Next Riddle →'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {isBoss && (
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/80 p-5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
              <Lightbulb className="h-4 w-4 text-amber-600" />
              <span>{quest.bossSpell.title}</span>
            </div>
            <p className="font-display text-base sm:text-lg font-bold text-slate-900 leading-relaxed">
              {quest.bossSpell.scenario}
            </p>
          </div>

          <div className="space-y-2.5">
            {quest.bossSpell.options.map((opt, idx) => {
              const answered = picked !== null;
              const isRight = idx === quest.bossSpell.correctIndex;
              const isChosen = picked === idx;

              let cls =
                'border-slate-400 bg-white text-slate-900 hover:border-amber-600 hover:bg-amber-50';
              if (answered) {
                if (isRight) cls = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                else if (isChosen) cls = 'border-rose-500 bg-rose-50 text-rose-950';
                else cls = 'border-slate-200 bg-slate-100 text-slate-400';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChooseOption(idx, quest.bossSpell.correctIndex)}
                  className={`flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-bold transition-all ${cls}`}
                >
                  <span className="font-mono text-xs font-extrabold mt-0.5">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span className="leading-relaxed">{opt}</span>
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-emerald-400 bg-emerald-50 p-4">
              <p className="text-sm text-emerald-950 max-w-2xl leading-relaxed">
                <strong>Spell Explained: </strong>
                {quest.bossSpell.explanation}
              </p>
              <button type="button" onClick={handleAdvance} className="studio-btn-primary text-xs">
                Finish Quest &amp; Claim Stars
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
