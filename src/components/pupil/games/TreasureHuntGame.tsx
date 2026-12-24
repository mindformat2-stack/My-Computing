import {
  ArrowLeft,
  Coins,
  Compass,
  Gem,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { AbilityTier, PupilGamificationState, Student } from '../../../types/afl';
import {
  GAME_WORLD_CROPS,
  TREASURE_CHEST_OPEN_ART,
  TREASURE_ISLAND_MAP_ART,
} from '../../../utils/aaaGameAssets';
import {
  ABILITY_TIER_META,
  pickNextUnseenQuestion,
  type QuickCurriculumQuestion,
} from '../../../utils/magicalBirds';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { CelebrationBurst } from '../../shared/MotionPrimitives';
import { CinematicVfxCanvas } from '../CinematicVfxCanvas';

type TileReward = 'coins' | 'gems' | 'fragment' | 'golden-chest';

interface IslandTile {
  index: number;
  label: string;
  reward: TileReward;
  dug: boolean;
}

const SPOT_LABELS = [
  'Palm Cove',
  'Shell Reef',
  'Sun Ridge',
  'Lagoon Bend',
  'Golden Dune',
  'Coral Arch',
  'Tide Rock',
  'Star Bay',
  'Emerald Peak',
];

function createBoard(): IslandTile[] {
  const rewards: TileReward[] = [
    'coins',
    'coins',
    'coins',
    'coins',
    'gems',
    'gems',
    'fragment',
    'fragment',
    'golden-chest',
  ];
  for (let i = rewards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rewards[i], rewards[j]] = [rewards[j], rewards[i]];
  }
  return rewards.map((reward, index) => ({
    index,
    label: SPOT_LABELS[index],
    reward,
    dug: false,
  }));
}

function getIslandStageInfo(islandLevel: number, dugCount: number): {
  label: string;
  zoneName: string;
  tier: AbilityTier;
  spotPoints: number;
  badgeClass: string;
} {
  // Progress smoothly from Easy -> Medium -> Hard -> Expert across spots and islands
  const effectiveStage = islandLevel === 1 ? (dugCount < 3 ? 1 : dugCount < 6 ? 2 : 3) : Math.min(4, islandLevel + 1);
  if (effectiveStage === 1) {
    return {
      label: `Island ${islandLevel} · Easy`,
      zoneName: 'Sunny Shore',
      tier: 'foundation',
      spotPoints: 35,
      badgeClass: 'border-emerald-300 bg-emerald-500/20 text-emerald-200',
    };
  }
  if (effectiveStage === 2) {
    return {
      label: `Island ${islandLevel} · Medium`,
      zoneName: 'Palm Jungle',
      tier: 'core',
      spotPoints: 50,
      badgeClass: 'border-amber-300 bg-amber-500/20 text-amber-200',
    };
  }
  if (effectiveStage === 3) {
    return {
      label: `Island ${islandLevel} · Hard`,
      zoneName: 'Crystal Cavern',
      tier: 'core',
      spotPoints: 70,
      badgeClass: 'border-sky-300 bg-sky-500/20 text-sky-200',
    };
  }
  return {
    label: `Island ${islandLevel} · Expert`,
    zoneName: 'Golden Temple',
    tier: 'stretch',
    spotPoints: 100,
    badgeClass: 'border-rose-400 bg-rose-500/25 text-rose-100',
  };
}

interface TreasureHuntGameProps {
  student: Student;
  gamification: PupilGamificationState;
  questions: QuickCurriculumQuestion[];
  mainTotalScore?: number;
  onBack: () => void;
}

export function TreasureHuntGame({
  student,
  gamification,
  questions,
  mainTotalScore = 0,
  onBack,
}: TreasureHuntGameProps) {
  const [islandLevel, setIslandLevel] = useState(1);
  const [board, setBoard] = useState<IslandTile[]>(() => createBoard());
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<QuickCurriculumQuestion | null>(null);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [banner, setBanner] = useState<string>('');
  const [gameScore, setGameScore] = useState(0);
  const [sessionCoins, setSessionCoins] = useState(0);
  const [sessionGems, setSessionGems] = useState(0);
  const [sessionFragments, setSessionFragments] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [vfxBurst, setVfxBurst] = useState(0);
  const [showGoldenChestHero, setShowGoldenChestHero] = useState(false);

  const dugCount = board.filter((t) => t.dug).length;
  const isBoardComplete = dugCount === board.length;
  const stageInfo = getIslandStageInfo(islandLevel, dugCount);
  const bestScore = Math.max(gamification.gameHighScores.treasureHunt, gameScore);

  const handleTileTap = (tile: IslandTile) => {
    if (tile.dug || selectedTile !== null) return;
    const latestSeen = dataService.getPupilGamification(student.code).seenQuestionIds ?? [];
    const pickedQ = pickNextUnseenQuestion(questions, latestSeen, stageInfo.tier, activeQuestion?.id);
    setActiveQuestion(pickedQ.question);
    setSelectedTile(tile.index);
    setPickedOption(null);
    setShowHint(false);
    setBanner('');
  };

  const handleAnswer = (optIdx: number) => {
    if (pickedOption !== null || selectedTile === null || !activeQuestion) return;
    setPickedOption(optIdx);

    const isCorrect = optIdx === activeQuestion.correctIndex;
    const tile = board[selectedTile];

    if (isCorrect) {
      const ans = dataService.recordGamifiedCorrectAnswer(student.code, {
        bonusCoins: 10,
        crackEgg: true,
        questionId: activeQuestion.id,
        difficulty: activeQuestion.difficulty,
        label: `Treasure Hunt · ${tile.label}`,
      });
      let coinsDelta = ans.coinsAwarded;
      let gemsDelta = ans.gemsAwarded;
      let fragDelta = 0;
      let scoreDelta = stageInfo.spotPoints;

      if (tile.reward === 'coins') {
        coinsDelta += 25;
        setBanner(`Dig Success! +${scoreDelta} Score & +25 Treasure Coins at ${tile.label}! (+Egg Cracked)`);
      } else if (tile.reward === 'gems') {
        gemsDelta += 3;
        scoreDelta += 20;
        setBanner(`Sparkling Find! +${scoreDelta} Score & +3 Crystal Gems at ${tile.label}!`);
      } else if (tile.reward === 'fragment') {
        fragDelta += 1;
        scoreDelta += 25;
        setBanner(`Rare Relic! +${scoreDelta} Score & +1 Magical Egg Piece at ${tile.label}!`);
      } else {
        coinsDelta += 65;
        gemsDelta += 5;
        fragDelta += 1;
        scoreDelta += 60;
        setShowGoldenChestHero(true);
        setBanner(`GOLDEN TREASURE CHEST! +${scoreDelta} Score, +65 Coins, +5 Gems & +1 Egg Piece!`);
      }

      const nextScore = gameScore + scoreDelta;
      setGameScore(nextScore);

      dataService.recordMiniGameReward(
        student.code,
        'treasureHunt',
        nextScore,
        coinsDelta - ans.coinsAwarded,
        gemsDelta - ans.gemsAwarded,
        fragDelta
      );

      setSessionCoins((c) => c + coinsDelta);
      setSessionGems((g) => g + gemsDelta);
      setSessionFragments((f) => f + fragDelta);
      setBoard((prev) =>
        prev.map((t) => (t.index === selectedTile ? { ...t, dug: true } : t))
      );
      setConfettiKey((k) => k + 1);
      setVfxBurst((b) => b + 1);
      magicSoundFx.playVictoryFanfare();
    } else {
      dataService.recordGamifiedWrongAnswer(student.code, activeQuestion.id);
      magicSoundFx.playGentleMiss();
      setBanner('Not quite! Read the clue below, then pick another spot on the island.');
    }
  };

  const handleCloseModal = () => {
    setSelectedTile(null);
    setPickedOption(null);
  };

  const handleNewIsland = () => {
    setIslandLevel((lvl) => lvl + 1);
    setBoard(createBoard());
    setSelectedTile(null);
    setPickedOption(null);
    setBanner('');
    setShowGoldenChestHero(false);
  };

  return (
    <div className="space-y-5 relative">
      <CelebrationBurst triggerKey={confettiKey} />

      {/* Top Island HUD */}
      <section className="house-card-yellow relative overflow-hidden">
        <img
          src={GAME_WORLD_CROPS.treasureHunt.image}
          alt={GAME_WORLD_CROPS.treasureHunt.title}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/75 to-slate-950/65" />
        <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="aaa-bevel-btn aaa-btn-gold px-3.5 py-2 text-xs"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Game Hub</span>
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
                  Treasure Hunt · {stageInfo.zoneName}
                </h2>
                <span
                  className={`rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-extrabold ${stageInfo.badgeClass}`}
                >
                  {stageInfo.label}
                </span>
              </div>
              <p className="text-xs font-semibold text-amber-200">
                Dig spots across the island — questions start Easy and climb to Hard &amp; Expert for bigger treasure scores!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/70 bg-amber-950/80 px-3 py-1.5 text-amber-200">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              Score {gameScore} (Best {bestScore})
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-indigo-300/60 bg-indigo-950/80 px-3 py-1.5 text-indigo-100">
              <Star className="h-3.5 w-3.5 text-amber-300 fill-amber-300" />
              Total {mainTotalScore}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300/60 bg-slate-950/75 px-2.5 py-1.5 text-amber-200">
              <Coins className="h-3.5 w-3.5 text-amber-400" />+{sessionCoins}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-sky-300/60 bg-slate-950/75 px-2.5 py-1.5 text-sky-200">
              <Gem className="h-3.5 w-3.5 text-sky-400" />+{sessionGems}
            </span>
            <span className="rounded-xl border border-emerald-300/60 bg-slate-950/75 px-2.5 py-1.5 text-emerald-200">
              {dugCount}/9
            </span>
          </div>
        </div>
      </section>

      {/* Tropical Island Treasure Map Arena */}
      <section className="house-card-blue relative overflow-hidden rounded-3xl border-[3px] border-[#111827] shadow-2xl">
        <img
          src={TREASURE_ISLAND_MAP_ART}
          alt="Sunlit Tropical Treasure Island Map"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/25 to-slate-950/60" />

        <CinematicVfxCanvas
          mode={showGoldenChestHero ? 'hatch-burst' : 'ambient'}
          colors={['#FACC15', '#34D399', '#38BDF8', '#FFFFFF']}
          burstNonce={vfxBurst}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />

        <div className="relative z-20 p-5 sm:p-7 space-y-5">
          {banner && (
            <div className="rounded-2xl border-2 border-amber-300 bg-slate-950/85 px-4 py-3 text-center text-sm font-extrabold text-amber-200 backdrop-blur-md">
              {banner}
            </div>
          )}

          {showGoldenChestHero && (
            <div className="mx-auto max-w-md rounded-3xl border-[3px] border-amber-300 bg-slate-950/88 p-4 flex items-center gap-4 text-white shadow-2xl">
              <img
                src={TREASURE_CHEST_OPEN_ART}
                alt="Golden Treasure Chest"
                className="h-20 w-20 rounded-2xl object-cover border-2 border-amber-300"
              />
              <div>
                <p className="font-display text-base font-extrabold text-amber-300">
                  Golden Chest Unearthed!
                </p>
                <p className="text-xs text-slate-200">
                  +65 Coins, +5 Gems and +1 Egg Piece saved! ({sessionFragments} egg pieces found)
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-2xl mx-auto">
            {board.map((tile) => (
              <button
                key={tile.index}
                type="button"
                disabled={tile.dug}
                onClick={() => handleTileTap(tile)}
                className={`tap-bouncy group relative flex flex-col items-center justify-center rounded-3xl border-[3px] p-4 sm:p-5 min-h-[112px] transition-all backdrop-blur-xs ${
                  tile.dug
                    ? 'border-emerald-300/80 bg-slate-950/75 text-white'
                    : 'border-amber-300/80 bg-slate-950/60 text-white hover:border-amber-200 hover:bg-slate-900/80 hover:-translate-y-1 shadow-xl'
                }`}
              >
                {tile.dug ? (
                  tile.reward === 'golden-chest' ? (
                    <>
                      <img
                        src={TREASURE_CHEST_OPEN_ART}
                        alt="Golden Chest"
                        className="h-14 w-14 rounded-2xl object-cover border-2 border-amber-300"
                      />
                      <span className="mt-1.5 font-mono text-[11px] font-extrabold text-amber-300">
                        GOLDEN CHEST
                      </span>
                    </>
                  ) : tile.reward === 'gems' ? (
                    <>
                      <Gem className="h-9 w-9 text-sky-300 drop-shadow-[0_0_12px_rgba(56,189,248,0.9)]" />
                      <span className="mt-1.5 font-mono text-[11px] font-extrabold text-sky-200">
                        +3 GEMS
                      </span>
                    </>
                  ) : tile.reward === 'fragment' ? (
                    <>
                      <Sparkles className="h-9 w-9 text-fuchsia-300 drop-shadow-[0_0_12px_rgba(232,121,249,0.9)]" />
                      <span className="mt-1.5 font-mono text-[11px] font-extrabold text-fuchsia-200">
                        EGG PIECE
                      </span>
                    </>
                  ) : (
                    <>
                      <Coins className="h-9 w-9 text-amber-300 drop-shadow-[0_0_12px_rgba(250,204,21,0.9)]" />
                      <span className="mt-1.5 font-mono text-[11px] font-extrabold text-amber-200">
                        +25 COINS
                      </span>
                    </>
                  )
                ) : (
                  <>
                    {/* Custom Compass X-Marks-The-Spot Medallion */}
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-br from-[#D98A16] to-[#E04E32] shadow-[0_0_18px_rgba(217,138,22,0.75)] group-hover:scale-110 transition-transform">
                      <Compass className="h-6 w-6 text-white" />
                    </div>
                    <span className="mt-2 font-display text-xs sm:text-sm font-extrabold text-amber-100">
                      {tile.label}
                    </span>
                  </>
                )}
              </button>
            ))}
          </div>

          {isBoardComplete && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={handleNewIsland}
                className="aaa-bevel-btn aaa-btn-gold px-7 py-3 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Sail to Island {islandLevel + 1} (Harder + Bigger Score!)</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Island Dig Question Modal */}
      {selectedTile !== null && activeQuestion && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="house-card-yellow w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-extrabold text-[#B4700C]">
                  Digging at {board[selectedTile].label} · Island Question
                </span>
                <span
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${
                    ABILITY_TIER_META[activeQuestion.difficulty].badgeClass
                  }`}
                >
                  {ABILITY_TIER_META[activeQuestion.difficulty].shortLabel}
                </span>
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#111827] break-words [overflow-wrap:anywhere]">
                {activeQuestion.prompt}
              </h3>
              {activeQuestion.hint && pickedOption === null && (
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="text-left text-xs font-bold text-[#2554D4] underline whitespace-normal break-words"
                >
                  {showHint ? `Hint: ${activeQuestion.hint}` : 'Need a Compass Hint?'}
                </button>
              )}
            </div>

            <div className="space-y-2">
              {activeQuestion.options.map((opt, idx) => {
                const isPicked = pickedOption === idx;
                const isRight = idx === activeQuestion.correctIndex;
                let cls =
                  'border-2 border-[#111827]/15 bg-[#F7F6F2] text-[#111827] hover:border-[#2554D4] hover:bg-white';
                if (pickedOption !== null) {
                  if (isRight) cls = 'border-2 border-[#0F8B6D] bg-[#0F8B6D]/12 text-[#064E3B] font-bold';
                  else if (isPicked) cls = 'border-2 border-[#E04E32] bg-[#E04E32]/10 text-[#991B1B]';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={pickedOption !== null}
                    onClick={() => handleAnswer(idx)}
                    className={`tap-bouncy w-full min-w-0 text-left rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-normal break-words [overflow-wrap:anywhere] ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {pickedOption !== null && (
              <div className="space-y-3 rounded-xl border-2 border-[#0F8B6D]/40 bg-[#F7F6F2] p-3.5">
                <p className="text-sm font-extrabold text-[#111827] break-words">{banner}</p>
                <p className="text-xs font-medium text-[#475467] break-words [overflow-wrap:anywhere]">
                  {activeQuestion.explanation}
                </p>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="aaa-bevel-btn aaa-btn-green w-full py-2.5 text-sm"
                >
                  <span>Back to Island Map →</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
