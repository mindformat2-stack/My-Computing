import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Egg,
  Gem,
  Gift,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Users,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService } from '../../services/dataService';
import type {
  AfLDatabase,
  BirdRarity,
  Lesson,
  MagicalBird,
  PupilGamificationState,
  Student,
  Unit,
} from '../../types/afl';
import { computeClassCooperativeProgress } from '../../utils/awardsAndLabHelpers';
import {
  getBirdPalette,
  RARITY_CONFIG,
} from '../../utils/magicalBirds';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { CelebrationBurst } from '../shared/MotionPrimitives';
import { CinematicHatchModal } from './CinematicHatchModal';
import {
  CinematicRewardModal,
  type CinematicRewardPayload,
} from './CinematicRewardModal';
import { MagicalEggWidget } from './MagicalEggWidget';
import { ProceduralBirdSvg } from './ProceduralBirdSvg';
import { RewardPathwayView } from './RewardPathwayView';
import { PrismSelect } from '../shared/PrismSelect';

type RewardsHubSubTab = 'pathway' | 'market' | 'aviary' | 'shop';

interface AviaryAndMarketViewProps {
  db: AfLDatabase;
  student: Student;
  activeLesson: Lesson | null;
  activeUnit: Unit | null;
  gamification: PupilGamificationState;
  onOpenGames: () => void;
  onGoToLesson: () => void;
  onGoToTrophies: () => void;
}

const MARKET_PERKS = [
  {
    id: 'boost_egg_crack',
    label: 'Warm Incubator Spark (+1 Egg Crack)',
    desc: 'Gently cracks your Magical Egg forward by 1 stage right away.',
    coinCost: 85,
    gemCost: 0,
    kind: 'egg-crack' as const,
    houseCard: 'house-card-yellow',
  },
  {
    id: 'frame_cobalt',
    label: 'Cobalt Royal Perch Frame',
    desc: 'Equips a gleaming Cobalt House-Style frame around your Companion Bird.',
    coinCost: 110,
    gemCost: 2,
    kind: 'perch-frame' as const,
    houseCard: 'house-card-blue',
  },
  {
    id: 'frame_emerald',
    label: 'Emerald Canopy Perch Frame',
    desc: 'Equips a vibrant Emerald House-Style frame around your Companion Bird.',
    coinCost: 110,
    gemCost: 2,
    kind: 'perch-frame' as const,
    houseCard: 'house-card-green',
  },
  {
    id: 'frame_vermilion',
    label: 'Vermilion Phoenix Perch Frame',
    desc: 'Equips a radiant Vermilion House-Style frame around your Companion Bird.',
    coinCost: 140,
    gemCost: 4,
    kind: 'perch-frame' as const,
    houseCard: 'house-card-red',
  },
  {
    id: 'seal_royal_gold',
    label: 'Royal Gold Certificate Seal',
    desc: 'Adds a gleaming golden halo seal onto every Pathway Certificate you print!',
    coinCost: 180,
    gemCost: 6,
    kind: 'certificate-seal' as const,
    houseCard: 'house-card-yellow',
  },
] as const;

export function AviaryAndMarketView({
  db,
  student,
  activeLesson,
  activeUnit,
  gamification,
  onOpenGames,
  onGoToLesson,
  onGoToTrophies,
}: AviaryAndMarketViewProps) {
  const [subTab, setSubTab] = useState<RewardsHubSubTab>('pathway');
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [hatchedHero, setHatchedHero] = useState<MagicalBird | null>(null);
  const [cinematicReward, setCinematicReward] = useState<CinematicRewardPayload | null>(null);

  // Class-Only Market Stall & Swap state
  const [stallBirdId, setStallBirdId] = useState<string>('');
  const [wantedRarity, setWantedRarity] = useState<BirdRarity | 'any'>('any');
  const [stallNote, setStallNote] = useState('');
  const [tradeCodeInput, setTradeCodeInput] = useState('');
  const [swapOfferBirdId, setSwapOfferBirdId] = useState<string>('');
  const [confirmSellId, setConfirmSellId] = useState<string | null>(null);

  const controls = useMemo(
    () => dataService.getEffectiveControlsForClass(student.className),
    [db.settings.schedule.teacherControls, student.className]
  );
  const allowTrading = controls.allowBirdTrading;
  const allowMarketShop = controls.allowMarketShop;
  const allowMagicalEgg = controls.allowMagicalEgg;

  const effectiveStallBirdId = gamification.hatchedBirds.some((b) => b.id === stallBirdId)
    ? stallBirdId
    : gamification.hatchedBirds[0]?.id ?? '';
  const effectiveSwapOfferBirdId = gamification.hatchedBirds.some((b) => b.id === swapOfferBirdId)
    ? swapOfferBirdId
    : gamification.hatchedBirds[0]?.id ?? '';
  const scarcityStatus = useMemo(
    () =>
      dataService.getUnitBirdScarcityStatus(
        activeUnit?.id || 'ks2_unit',
        student.className,
        student.code
      ),
    [
      db.settings.schedule.unitBirdScarcity,
      db.gameScores,
      activeUnit?.id,
      student.className,
      student.code,
    ]
  );

  // STRICT CLASS-ONLY FILTERING: ONLY offers from student.className!
  const classOnlyOpenOffers = useMemo(() => {
    return (db.settings.schedule.birdTradeOffers ?? []).filter(
      (o) => o.status === 'open' && o.className === student.className
    );
  }, [db.settings.schedule.birdTradeOffers, student.className]);

  const myOpenOffers = useMemo(
    () => classOnlyOpenOffers.filter((o) => o.fromStudentCode === student.code),
    [classOnlyOpenOffers, student.code]
  );

  const classmateStalls = useMemo(
    () => classOnlyOpenOffers.filter((o) => o.fromStudentCode !== student.code),
    [classOnlyOpenOffers, student.code]
  );

  const cleanCode = tradeCodeInput.replace(/\D/g, '').slice(0, 4);
  const matchedClassmateOffer = useMemo(() => {
    if (cleanCode.length !== 4) return null;
    return (
      classmateStalls.find((o) => o.code === cleanCode) ?? null
    );
  }, [classmateStalls, cleanCode]);

  // Class-Only Cooperative Treasure Pot
  const classCoop = useMemo(
    () =>
      computeClassCooperativeProgress(
        db,
        student.className,
        gamification.claimedClassChests ?? []
      ),
    [db, student.className, gamification.claimedClassChests]
  );

  // Creative Collector Sets (House Colors & Rarity Spectrum)
  const collectorSets = useMemo(() => {
    const ownedBirds = gamification.hatchedBirds;
    const ownedHouseColors = new Set(ownedBirds.map((b) => getBirdPalette(b.paletteId).houseColor));
    const ownedRarities = new Set(ownedBirds.map((b) => b.rarity));
    const claimed = new Set(gamification.claimedSetBonusIds ?? []);

    return [
      {
        id: 'set_house_quartet',
        title: 'NIS 4-House Colour Quartet',
        desc: 'Hatch or trade in Class Market to hold Bell (Yellow), Wright (Green), Edison (Blue), and Curie (Red) birds!',
        progress: ownedHouseColors.size,
        target: 4,
        coins: 200,
        gems: 10,
        xp: 75,
        unlocked: ownedHouseColors.size >= 4,
        claimed: claimed.has('set_house_quartet'),
        chips: [
          { label: 'Bell (Yellow)', done: ownedHouseColors.has('yellow'), hex: '#EAB308' },
          { label: 'Wright (Green)', done: ownedHouseColors.has('green'), hex: '#009E49' },
          { label: 'Edison (Blue)', done: ownedHouseColors.has('blue'), hex: '#0057E7' },
          { label: 'Curie (Red)', done: ownedHouseColors.has('red'), hex: '#D61C24' },
        ],
      },
      {
        id: 'set_rarity_trio',
        title: 'Rare Feathers Trio',
        desc: 'Own Normal, Rare, and Super Rare (or Legendary) Magical Birds in your Aviary!',
        progress: ownedRarities.size,
        target: 3,
        coins: 240,
        gems: 15,
        xp: 90,
        unlocked: ownedRarities.size >= 3,
        claimed: claimed.has('set_rarity_trio'),
        chips: [
          { label: 'Normal', done: ownedRarities.has('normal'), hex: '#0F8B6D' },
          { label: 'Rare', done: ownedRarities.has('rare'), hex: '#2554D4' },
          {
            label: 'Super/Legend',
            done: ownedRarities.has('super-rare') || ownedRarities.has('legendary'),
            hex: '#D98A16',
          },
        ],
      },
    ];
  }, [gamification.hatchedBirds, gamification.claimedSetBonusIds]);

  const handleEquip = (bird: MagicalBird) => {
    dataService.equipCompanionBird(student.code, bird.id);
    magicSoundFx.playSpellMatch(2);
    setStatusMsg({ kind: 'ok', text: `${bird.name} is now your active Companion Bird!` });
  };

  const handleSell = (bird: MagicalBird) => {
    const res = dataService.sellBirdInMarket(student.code, bird.id);
    setConfirmSellId(null);
    if (res.ok) {
      magicSoundFx.playSpellMatch(3);
      setCelebrationKey((k) => k + 1);
      setStatusMsg({
        kind: 'ok',
        text: `Exchanged ${bird.name} for +${res.coinsEarned} Coins${
          res.gemsEarned > 0 ? ` and +${res.gemsEarned} Gems` : ''
        }!`,
      });
    } else if (res.error) {
      setStatusMsg({ kind: 'err', text: res.error });
    }
  };

  const handleBuyGoldenEgg = (currency: 'coins' | 'gems') => {
    const res = dataService.buyMysteryGoldenEgg(student.code, currency, activeUnit?.id);
    if (res.ok && res.bird) {
      setHatchedHero(res.bird);
      setCelebrationKey((k) => k + 1);
      setStatusMsg({
        kind: 'ok',
        text: `Mystery Golden Egg hatched ${res.bird.name} (${RARITY_CONFIG[res.bird.rarity].label})!`,
      });
    } else if (res.error) {
      magicSoundFx.playGentleMiss();
      setStatusMsg({ kind: 'err', text: res.error });
    }
  };

  const handleBuyPerk = (perk: (typeof MARKET_PERKS)[number]) => {
    const res = dataService.buyMarketPerk(student.code, {
      id: perk.id,
      label: perk.label,
      coinCost: perk.coinCost,
      gemCost: perk.gemCost,
      kind: perk.kind,
    });
    if (res.ok) {
      magicSoundFx.playVictoryFanfare();
      setCelebrationKey((k) => k + 1);
      setStatusMsg({ kind: 'ok', text: `Unlocked ${perk.label}!` });
    } else if (res.error) {
      magicSoundFx.playGentleMiss();
      setStatusMsg({ kind: 'err', text: res.error });
    }
  };

  const handleOpenClassStall = () => {
    const targetId = effectiveStallBirdId;
    if (!targetId) {
      setStatusMsg({ kind: 'err', text: 'Hatch a Magical Bird first to open a stall in your Class Market!' });
      return;
    }
    const res = dataService.createBirdTradeOffer(student, targetId, {
      wantedRarity,
      note: stallNote,
    });
    if (res.ok && res.offer) {
      magicSoundFx.playSpellMatch(2);
      setStallNote('');
      setStatusMsg({
        kind: 'ok',
        text: `Your Class ${student.className} Stall is live! Share code ${res.offer.code} or let classmates browse it directly.`,
      });
    } else if (res.error) {
      setStatusMsg({ kind: 'err', text: res.error });
    }
  };

  const handleAcceptStallTrade = (code: string) => {
    const offeredId = effectiveSwapOfferBirdId;
    const offeredBirdSnapshot = gamification.hatchedBirds.find((b) => b.id === offeredId) ?? null;
    const matchedOfferSnapshot = classOnlyOpenOffers.find((o) => o.code === code) ?? null;
    if (!offeredId || !offeredBirdSnapshot) {
      setStatusMsg({ kind: 'err', text: 'You need at least 1 Magical Bird in your Aviary to trade!' });
      return;
    }
    const res = dataService.acceptBirdTradeOffer(student, code, offeredId);
    if (res.ok && res.receivedBird) {
      setCelebrationKey((k) => k + 1);
      setTradeCodeInput('');
      setCinematicReward({
        kind: 'trade',
        className: student.className,
        partnerName: matchedOfferSnapshot?.fromStudentFirstName || 'Your Classmate',
        gaveBird: offeredBirdSnapshot,
        receivedBird: res.receivedBird,
        bonusCoins: 15,
        bonusGems: 1,
        totalTrades: (gamification.tradesCompleted ?? 0) + 1,
      });
      setStatusMsg({
        kind: 'ok',
        text: `Class ${student.className} Swap Complete! You received ${res.receivedBird.name} + 15 Bonus Coins & +1 Gem for fair trading!`,
      });
    } else if (res.error) {
      magicSoundFx.playGentleMiss();
      setStatusMsg({ kind: 'err', text: res.error });
    }
  };

  const handleClaimClassChest = (chest: (typeof classCoop.chests)[number]) => {
    const res = dataService.claimClassTreasureChest(student.code, {
      id: chest.id,
      title: chest.title,
      coins: chest.coins,
      gems: chest.gems,
      fragments: chest.fragments,
    });
    if (res.ok) {
      setCelebrationKey((k) => k + 1);
      setCinematicReward({
        kind: 'chest',
        badgeLabel: `Class ${student.className} Team Treasure`,
        title: `${chest.title} Opened!`,
        subtitle: `Amazing teamwork, Class ${student.className}! Your class earned this shared treasure chest together.`,
        coins: chest.coins,
        gems: chest.gems,
        fragments: chest.fragments,
        accent: 'gold',
      });
      setStatusMsg({
        kind: 'ok',
        text: `Opened ${chest.title}! +${chest.coins} Coins, +${chest.gems} Gems and +${chest.fragments} Egg Pieces!`,
      });
    }
  };

  const handleClaimSet = (setItem: (typeof collectorSets)[number]) => {
    const res = dataService.claimCollectorSetBonus(student.code, {
      id: setItem.id,
      title: setItem.title,
      coins: setItem.coins,
      gems: setItem.gems,
      xp: setItem.xp,
    });
    if (res.ok) {
      setCelebrationKey((k) => k + 1);
      setCinematicReward({
        kind: 'chest',
        badgeLabel: 'Collector Set Bonus',
        title: `${setItem.title} Complete!`,
        subtitle: 'You collected the full set of Magical Birds — enjoy your collector reward!',
        coins: setItem.coins,
        gems: setItem.gems,
        xp: setItem.xp,
        accent: 'emerald',
      });
      setStatusMsg({
        kind: 'ok',
        text: `Collector Set Complete: ${setItem.title}! +${setItem.coins} Coins, +${setItem.gems} Gems & +${setItem.xp} XP!`,
      });
    }
  };

  const ownedPerks = new Set(gamification.ownedMarketPerks ?? []);

  return (
    <div className="space-y-6 relative">
      <CelebrationBurst triggerKey={celebrationKey} />

      <CinematicHatchModal
        bird={hatchedHero}
        onClose={() => setHatchedHero(null)}
        onEquipCompanion={(birdId) => {
          dataService.equipCompanionBird(student.code, birdId);
          setHatchedHero(null);
        }}
      />

      <CinematicRewardModal
        payload={hatchedHero ? null : cinematicReward}
        onClose={() => setCinematicReward(null)}
      />

      {/* House-Style 4-Section Switcher */}
      <section className="house-card-yellow bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#111827]">
              Rewards Pathway, Aviary &amp; Class {student.className} Market
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#475467]">
              Track your certificates, hatch magical birds, and trade exclusively with Class {student.className} classmates!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold">
            <span className="inline-flex items-center gap-1 rounded-xl border-2 border-[#D98A16] bg-[#FEF3C7] px-3 py-1.5 text-[#92400E]">
              <Coins className="h-4 w-4 text-[#D98A16]" />
              {gamification.coins}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border-2 border-[#0F8B6D] bg-[#D1FAE5] px-3 py-1.5 text-[#065F46]">
              <Gem className="h-4 w-4 text-[#0F8B6D]" />
              {gamification.gems}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {(
            [
              {
                id: 'pathway' as const,
                label: 'Reward Pathway',
                icon: Award,
                activeCls: 'border-[#2554D4] bg-[#2554D4] text-white',
                idleCls: 'border-[#2554D4]/30 bg-[#F7F6F2] text-[#111827] hover:bg-blue-50',
              },
              {
                id: 'market' as const,
                label: `Class ${student.className} Market`,
                icon: Store,
                activeCls: 'border-[#0F8B6D] bg-[#0F8B6D] text-white',
                idleCls: 'border-[#0F8B6D]/30 bg-[#F7F6F2] text-[#111827] hover:bg-emerald-50',
              },
              {
                id: 'aviary' as const,
                label: `Egg & Aviary (${gamification.hatchedBirds.length})`,
                icon: Egg,
                activeCls: 'border-[#D98A16] bg-[#D98A16] text-white',
                idleCls: 'border-[#D98A16]/35 bg-[#F7F6F2] text-[#111827] hover:bg-amber-50',
              },
              {
                id: 'shop' as const,
                label: 'Shop & Sets',
                icon: ShoppingBag,
                activeCls: 'border-[#E04E32] bg-[#E04E32] text-white',
                idleCls: 'border-[#E04E32]/30 bg-[#F7F6F2] text-[#111827] hover:bg-rose-50',
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setStatusMsg(null);
                }}
                className={`tap-bouncy flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-xs sm:text-sm font-extrabold transition-all ${
                  active ? t.activeCls : t.idleCls
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.label}</span>
                {t.id === 'aviary' && gamification.eggStage === 4 && (
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>
            );
          })}
        </div>

        {statusMsg && (
          <div
            className={`rounded-xl border-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold ${
              statusMsg.kind === 'ok'
                ? 'border-[#0F8B6D] bg-[#0F8B6D]/10 text-[#065F46]'
                : 'border-[#E04E32] bg-[#E04E32]/10 text-[#991B1B]'
            }`}
          >
            {statusMsg.text}
          </div>
        )}
      </section>

      {/* ================= TAB 1: REWARD & CERTIFICATE PATHWAY ================= */}
      {subTab === 'pathway' && (
        <RewardPathwayView
          db={db}
          student={student}
          gamification={gamification}
          onGoToLesson={onGoToLesson}
          onGoToTrophies={onGoToTrophies}
        />
      )}

      {/* ================= TAB 2: CLASS-ONLY MARKET & CLASS TREASURE POT ================= */}
      {subTab === 'market' && (
        <div className="space-y-6">
          {/* Class-Only Cooperative Treasure Pot */}
          <section className="house-card-blue bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 rounded-lg bg-[#2554D4]/10 px-3 py-1 text-xs font-extrabold text-[#2554D4]">
                  <Users className="h-4 w-4" />
                  <span>Class {student.className} Only · Cooperative Treasure Pot</span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#111827]">
                  Team {student.className} Class Score: {classCoop.totalClassPoints} pts
                </h3>
                <p className="text-xs sm:text-sm font-medium text-[#475467]">
                  Only pupils in <strong>Class {student.className}</strong> ({classCoop.classmateCount} classmates) share this Market &amp; Treasure Pot. Every Check-In, Egg Hatch ({classCoop.totalClassBirds}), and Fair Class Trade ({classCoop.totalClassTrades}) unlocks bonus chests for everyone in {student.className}!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {classCoop.chests.map((chest) => {
                const pct = Math.min(
                  100,
                  Math.round((classCoop.totalClassPoints / chest.targetPoints) * 100)
                );
                return (
                  <div
                    key={chest.id}
                    className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 ${
                      chest.unlocked
                        ? 'border-[#0F8B6D] bg-[#0F8B6D]/8'
                        : 'border-[#111827]/12 bg-[#F7F6F2]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-[#111827]">
                          {chest.title}
                        </span>
                        <span className="font-mono text-[11px] font-extrabold text-[#2554D4]">
                          {pct}%
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-[#475467]">
                        Goal: {chest.targetPoints} Class {student.className} pts · +{chest.coins}c, +
                        {chest.gems}g, +{chest.fragments} Fragment{chest.fragments > 1 ? 's' : ''}
                      </p>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white border border-[#111827]/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#2554D4] to-[#0F8B6D]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {chest.unlocked && !chest.claimed ? (
                      <button
                        type="button"
                        onClick={() => handleClaimClassChest(chest)}
                        className="aaa-bevel-btn aaa-btn-gold w-full py-2 text-xs"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        <span>Open Class Chest!</span>
                      </button>
                    ) : chest.claimed ? (
                      <span className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0F8B6D]/15 py-1.5 text-xs font-extrabold text-[#065F46]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Opened!
                      </span>
                    ) : (
                      <span className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-[#64748B]">
                        <Lock className="h-3.5 w-3.5" />
                        {chest.targetPoints - classCoop.totalClassPoints} pts left
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Class Market Guard Banner if Teacher Paused Trading */}
          {!allowTrading ? (
            <section className="house-card-red bg-white p-6 text-center space-y-2">
              <Lock className="h-9 w-9 text-[#E04E32] mx-auto" />
              <h3 className="font-display text-lg font-extrabold text-[#111827]">
                Class {student.className} Market Paused During Lesson
              </h3>
              <p className="text-sm font-medium text-[#475467] max-w-md mx-auto">
                Your Computing teacher has paused Class Market trading while you focus on learning. Keep earning Coins &amp; Gems — trading reopens soon!
              </p>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:items-stretch">
              {/* Left: Live Class Stall Board (Class X Only!) */}
              <section className="lg:col-span-7 house-card-green bg-white p-5 space-y-4 flex flex-col justify-between">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F8B6D]">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Class {student.className} Bird Market · Classmates Only</span>
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#111827]">
                      Live Classmate Trade Stalls ({classmateStalls.length})
                    </h3>
                  </div>
                  <span className="rounded-xl bg-[#FEF3C7] border border-[#D98A16] px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#92400E]">
                    Fair Trade Bonus: +15c &amp; +1g Each!
                  </span>
                </div>

                {/* Pick which of YOUR birds you are offering to swap */}
                {gamification.hatchedBirds.length > 0 && (
                  <div className="rounded-2xl border-2 border-[#111827]/12 bg-[#F7F6F2] p-3.5 space-y-2">
                    <label className="block text-xs font-extrabold text-[#111827]">
                      1. Pick your bird to offer in a Class {student.className} swap:
                    </label>
                    <PrismSelect
                      value={effectiveSwapOfferBirdId}
                      onChange={(e) => setSwapOfferBirdId(e.target.value)}
                      className="w-full rounded-xl border-2 border-[#111827]/15 bg-white px-3 py-2 text-xs sm:text-sm font-bold text-[#111827]"
                    >
                      {gamification.hatchedBirds.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({RARITY_CONFIG[b.rarity].label} · {b.coinValue}c)
                        </option>
                      ))}
                    </PrismSelect>
                  </div>
                )}

                {classmateStalls.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-[#0F8B6D]/40 bg-[#F7F6F2] p-6 text-center space-y-2">
                    <Store className="h-8 w-8 text-[#0F8B6D] mx-auto" />
                    <p className="font-display text-base font-extrabold text-[#111827]">
                      No classmate stalls open in Class {student.className} right now!
                    </p>
                    <p className="text-xs font-medium text-[#475467]">
                      Be the first in Class {student.className} to open a bird stall on the right — classmates in {student.className} will see it instantly!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {classmateStalls.map((offer) => {
                      const rm = RARITY_CONFIG[offer.bird.rarity];
                      return (
                        <div
                          key={offer.code}
                          className="rounded-2xl border-2 border-[#0F8B6D]/35 bg-[#F7F6F2] p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <ProceduralBirdSvg bird={offer.bird} size={64} />
                            <div className="min-w-0">
                              <p className="text-[11px] font-extrabold text-[#0F8B6D]">
                                {offer.fromStudentFirstName} · Class {offer.className}
                              </p>
                              <p className="font-display text-sm font-extrabold text-[#111827] truncate">
                                {offer.bird.name}
                              </p>
                              <span
                                className={`inline-block mt-0.5 rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${rm.bgClass} ${rm.borderClass} ${rm.textClass}`}
                              >
                                {rm.label} · {offer.bird.coinValue}c
                              </span>
                            </div>
                          </div>

                          <div className="text-[11px] font-semibold text-[#475467] flex items-center justify-between gap-2">
                            <span>
                              Looking for:{' '}
                              <strong className="text-[#111827]">
                                {offer.wantedRarity && offer.wantedRarity !== 'any'
                                  ? RARITY_CONFIG[offer.wantedRarity].label
                                  : 'Any Bird'}
                              </strong>
                            </span>
                            <span className="font-mono font-bold text-[#2554D4]">
                              #{offer.code}
                            </span>
                          </div>
                          {offer.note && (
                            <p className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] italic text-[#475467]">
                              “{offer.note}”
                            </p>
                          )}

                          <button
                            type="button"
                            disabled={gamification.hatchedBirds.length === 0}
                            onClick={() => handleAcceptStallTrade(offer.code)}
                            className="aaa-bevel-btn aaa-btn-green w-full py-2 text-xs disabled:opacity-50"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            <span>Swap With {offer.fromStudentFirstName} (+15c Bonus)</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Optional Direct 4-Digit Code Entry (Class-Only Validated) */}
                <div className="rounded-2xl border-2 border-[#2554D4]/25 bg-white p-4 space-y-2.5">
                  <p className="text-xs font-extrabold text-[#2554D4]">
                    Have a Classmate’s 4-Digit Code? (Class {student.className} Only)
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={tradeCodeInput}
                      onChange={(e) => setTradeCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4-digit code"
                      className="w-36 rounded-xl border-2 border-[#111827]/15 bg-[#F7F6F2] px-3 py-2 font-mono text-sm font-extrabold tracking-widest text-[#111827]"
                    />
                    <button
                      type="button"
                      disabled={cleanCode.length !== 4 || gamification.hatchedBirds.length === 0}
                      onClick={() => handleAcceptStallTrade(cleanCode)}
                      className="tap-bouncy rounded-xl bg-[#2554D4] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-40"
                    >
                      Confirm Class Swap
                    </button>
                  </div>
                  {matchedClassmateOffer && (
                    <p className="text-xs font-bold text-[#0F8B6D]">
                      Matched {matchedClassmateOffer.fromStudentFirstName}’s{' '}
                      {matchedClassmateOffer.bird.name} ({matchedClassmateOffer.className})!
                    </p>
                  )}
                </div>
              </section>

              {/* Right: Open Your Own Class Stall */}
              <section className="lg:col-span-5 house-card-yellow bg-white p-5 space-y-4">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-[#111827]">
                    Open Your Stall in Class {student.className}
                  </h3>
                  <p className="text-xs font-medium text-[#475467]">
                    List a bird for your {student.className} classmates to browse and swap safely.
                  </p>
                </div>

                {gamification.hatchedBirds.length === 0 ? (
                  <div className="rounded-xl border-2 border-dashed border-[#D98A16]/40 bg-[#F7F6F2] p-4 text-center text-xs font-bold text-[#475467]">
                    Hatch your first Magical Bird in Egg &amp; Aviary to open a market stall!
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-extrabold text-[#111827] mb-1">
                        Bird to Put on Your Stall
                      </label>
                      <PrismSelect
                        value={effectiveStallBirdId}
                        onChange={(e) => setStallBirdId(e.target.value)}
                        className="w-full rounded-xl border-2 border-[#111827]/15 bg-[#F7F6F2] px-3 py-2 text-xs font-bold text-[#111827]"
                      >
                        {gamification.hatchedBirds.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({RARITY_CONFIG[b.rarity].label})
                          </option>
                        ))}
                      </PrismSelect>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-[#111827] mb-1">
                        Looking For (Optional)
                      </label>
                      <PrismSelect
                        value={wantedRarity}
                        onChange={(e) => setWantedRarity(e.target.value as BirdRarity | 'any')}
                        className="w-full rounded-xl border-2 border-[#111827]/15 bg-[#F7F6F2] px-3 py-2 text-xs font-bold text-[#111827]"
                      >
                        <option value="any">Any Magical Bird</option>
                        <option value="normal">Normal Bird</option>
                        <option value="rare">Rare Bird</option>
                        <option value="super-rare">Super Rare Bird</option>
                        <option value="legendary">Legendary Bird</option>
                      </PrismSelect>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-[#111827] mb-1">
                        Short Stall Note (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={55}
                        value={stallNote}
                        onChange={(e) => setStallNote(e.target.value)}
                        placeholder="e.g. Looking for a Green Emerald bird!"
                        className="w-full rounded-xl border-2 border-[#111827]/15 bg-[#F7F6F2] px-3 py-2 text-xs font-semibold text-[#111827]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenClassStall}
                      className="aaa-bevel-btn aaa-btn-gold w-full py-2.5 text-xs sm:text-sm"
                    >
                      <Tag className="h-4 w-4" />
                      <span>Publish Stall to Class {student.className}</span>
                    </button>
                  </div>
                )}

                {/* Student's Own Active Stalls */}
                {myOpenOffers.length > 0 && (
                  <div className="border-t border-[#111827]/10 pt-3 space-y-2">
                    <p className="text-xs font-extrabold text-[#111827]">Your Active Stalls:</p>
                    {myOpenOffers.map((o) => (
                      <div
                        key={o.code}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#D98A16]/40 bg-[#FEF3C7]/40 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-[#111827]">
                            {o.bird.name}
                          </p>
                          <p className="font-mono text-[11px] font-bold text-[#B4700C]">
                            Code: {o.code} · Class {o.className}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => dataService.cancelBirdTradeOffer(student.code, o.code)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#E04E32] border border-[#E04E32]/30"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Close
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: MAGICAL EGG CHAMBER & PERSONAL AVIARY ================= */}
      {subTab === 'aviary' && (
        <div className="space-y-6">
          {/* Full Magical Egg Hatching Chamber lives cleanly here instead of distracting from lessons! */}
          <MagicalEggWidget
            student={student}
            activeLesson={activeLesson}
            activeUnit={activeUnit}
            onOpenAviary={() => setSubTab('aviary')}
            onOpenGames={onOpenGames}
          />

          <section className="house-card-blue bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-extrabold text-[#111827]">
                  My Magical Aviary ({gamification.hatchedBirds.length}{' '}
                  {gamification.hatchedBirds.length === 1 ? 'Bird' : 'Birds'})
                </h3>
                <p className="text-xs font-medium text-[#475467]">
                  Equip a Companion Bird or exchange duplicates for Coins &amp; Gems.
                </p>
              </div>
              {gamification.equippedPerchFrame && (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#2554D4]/10 px-3 py-1 text-xs font-extrabold text-[#2554D4]">
                  <Crown className="h-4 w-4" />
                  Perch Frame Active
                </span>
              )}
            </div>

            {gamification.hatchedBirds.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[#2554D4]/30 bg-[#F7F6F2] p-8 text-center space-y-3">
                <Sparkles className="h-9 w-9 text-[#2554D4] mx-auto" />
                <p className="font-display text-lg font-extrabold text-[#111827]">
                  Your Aviary is waiting!
                </p>
                <p className="text-sm font-medium text-[#475467] max-w-md mx-auto">
                  Complete lesson steps, Check-Ins, and unlocked games to crack your Magical Egg and hatch your first companion bird.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {gamification.hatchedBirds.map((bird) => {
                  const isEquipped = gamification.equippedBirdId === bird.id;
                  const rm = RARITY_CONFIG[bird.rarity];
                  const palette = getBirdPalette(bird.paletteId);
                  return (
                    <div
                      key={bird.id}
                      className={`rounded-2xl border-[3px] p-4 flex flex-col justify-between gap-3 transition-all ${
                        isEquipped
                          ? 'border-[#2554D4] bg-blue-50/40 shadow-md'
                          : 'border-[#111827]/12 bg-[#F7F6F2]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <ProceduralBirdSvg bird={bird} size={84} interactive3d />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${rm.bgClass} ${rm.borderClass} ${rm.textClass}`}
                            >
                              {rm.label}
                            </span>
                            {bird.ecoFact && (
                              <span className="inline-block rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-900">
                                Qatar Sanctuary
                              </span>
                            )}
                          </div>
                          <h4 className="font-display text-base font-extrabold text-[#111827] truncate">
                            {bird.name}
                          </h4>
                          <p className="text-[11px] font-semibold text-[#475467] truncate">
                            {palette.label} · {bird.coinValue}c
                            {bird.gemValue > 0 ? ` + ${bird.gemValue}g` : ''}
                          </p>
                        </div>
                      </div>

                      {bird.ecoFact && (
                        <p className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] font-medium leading-relaxed text-emerald-950">
                          <strong className="font-extrabold text-emerald-900">Qatar Wildlife Fact: </strong>
                          {bird.ecoFact}
                        </p>
                      )}

                      <div className="flex items-center gap-2 pt-2 border-t border-[#111827]/10">
                        <button
                          type="button"
                          disabled={isEquipped}
                          onClick={() => handleEquip(bird)}
                          className={`tap-bouncy flex-1 rounded-xl py-2 text-xs font-extrabold ${
                            isEquipped
                              ? 'bg-[#0F8B6D]/15 text-[#065F46]'
                              : 'bg-[#2554D4] text-white'
                          }`}
                        >
                          {isEquipped ? 'Equipped Companion' : 'Equip Companion'}
                        </button>

                        {confirmSellId === bird.id ? (
                          <button
                            type="button"
                            onClick={() => handleSell(bird)}
                            className="tap-bouncy rounded-xl bg-[#E04E32] px-3 py-2 text-xs font-extrabold text-white"
                          >
                            Confirm +{bird.coinValue}c
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmSellId(bird.id)}
                            className="tap-bouncy rounded-xl border-2 border-[#D98A16]/40 bg-white px-3 py-2 text-xs font-extrabold text-[#B4700C]"
                          >
                            Exchange
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================= TAB 4: CREATIVE SHOP & COLLECTOR SETS ================= */}
      {subTab === 'shop' && (
        <div className="space-y-6">
          {/* Collector Set Bonuses (Motivates Class Market Trading!) */}
          <section className="house-card-green bg-white p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-xl font-extrabold text-[#111827]">
                House Collector Sets (Bonus Rewards!)
              </h3>
              <p className="text-xs sm:text-sm font-medium text-[#475467]">
                Hatch birds or swap with Class {student.className} classmates to complete these sets for huge bonus Coins, Gems, and XP!
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {collectorSets.map((setItem) => (
                <div
                  key={setItem.id}
                  className="rounded-2xl border-2 border-[#0F8B6D]/35 bg-[#F7F6F2] p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-base font-extrabold text-[#111827]">
                        {setItem.title}
                      </h4>
                      <span className="font-mono text-xs font-extrabold text-[#0F8B6D]">
                        {setItem.progress}/{setItem.target}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#475467]">{setItem.desc}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {setItem.chips.map((c) => (
                        <span
                          key={c.label}
                          style={{
                            borderColor: c.hex,
                            backgroundColor: c.done ? c.hex : '#FFFFFF',
                            color: c.done ? '#FFFFFF' : '#475467',
                          }}
                          className="rounded-lg border-2 px-2.5 py-0.5 text-[11px] font-extrabold"
                        >
                          {c.done ? '✓ ' : ''}
                          {c.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[#111827]/10 pt-3">
                    <span className="font-mono text-xs font-extrabold text-[#B4700C]">
                      +{setItem.coins}c · +{setItem.gems}g · +{setItem.xp} XP
                    </span>
                    {setItem.unlocked && !setItem.claimed ? (
                      <button
                        type="button"
                        onClick={() => handleClaimSet(setItem)}
                        className="aaa-bevel-btn aaa-btn-gold px-4 py-1.5 text-xs"
                      >
                        Claim Set Bonus!
                      </button>
                    ) : setItem.claimed ? (
                      <span className="text-xs font-extrabold text-[#0F8B6D]">Claimed ✓</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSubTab('market')}
                        className="text-xs font-extrabold text-[#2554D4] underline"
                      >
                        Trade in Class {student.className} →
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Mystery Golden Egg + Market Perks */}
          {!allowMarketShop ? (
            <section className="house-card-red bg-white p-6 text-center space-y-2">
              <Lock className="h-9 w-9 text-[#E04E32] mx-auto" />
              <h3 className="font-display text-lg font-extrabold text-[#111827]">
                Coin &amp; Gem Shop Paused for Now
              </h3>
              <p className="text-sm font-medium text-[#475467] max-w-md mx-auto">
                Your teacher has paused the shop for Class {student.className}. Keep saving your Coins and Gems for when it opens again!
              </p>
            </section>
          ) : (
          <section className="house-card-yellow bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-2xl border-[3px] border-[#D98A16] bg-gradient-to-r from-[#FEF3C7] via-white to-[#DBEAFE]/50 p-4 sm:p-5">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#D98A16] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                  {scarcityStatus.pupilSpark
                    ? '✨ GOLDEN SPARK ACTIVE!'
                    : 'SPECIAL GOLDEN EGG'}
                </span>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#111827]">
                  Mystery Golden Egg Hatch
                </h3>
                <p className="text-xs font-medium text-[#475467]">
                  {scarcityStatus.pupilSpark
                    ? `You hold a ${scarcityStatus.pupilSpark === 'legendary' ? 'Legendary' : 'Super Rare'} Golden Spark for this unit — open a Mystery Golden Egg for your best chance at a super special bird!`
                    : `Hatch a surprise Magical Bird straight away! Super Rare (${scarcityStatus.superRareRemaining} left) and Legendary (${scarcityStatus.legendaryRemaining} left) birds are super rare in Class ${student.className} this unit.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {allowMagicalEgg ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleBuyGoldenEgg('coins')}
                      className="aaa-bevel-btn aaa-btn-gold px-4 py-2.5 text-xs"
                    >
                      <Coins className="h-4 w-4" />
                      <span>Open (250 Coins)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBuyGoldenEgg('gems')}
                      className="aaa-bevel-btn aaa-btn-blue px-4 py-2.5 text-xs"
                    >
                      <Gem className="h-4 w-4" />
                      <span>Open (15 Gems)</span>
                    </button>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#E04E32]/40 bg-[#FEE2E2]/70 px-3 py-2 text-xs font-extrabold text-[#991B1B]">
                    <Lock className="h-3.5 w-3.5" />
                    Egg hatching paused by teacher
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {MARKET_PERKS.map((perk) => {
                const isOwned = perk.kind !== 'egg-crack' && ownedPerks.has(perk.id);
                const isEquipped = gamification.equippedPerchFrame === perk.id;
                return (
                  <div
                    key={perk.id}
                    className={`${perk.houseCard} bg-white p-4 flex flex-col justify-between gap-3`}
                  >
                    <div className="space-y-1">
                      <h4 className="font-display text-base font-extrabold text-[#111827]">
                        {perk.label}
                      </h4>
                      <p className="text-xs font-medium text-[#475467]">{perk.desc}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#111827]/10 pt-3">
                      <span className="font-mono text-xs font-extrabold text-[#111827]">
                        {perk.coinCost}c{perk.gemCost > 0 ? ` + ${perk.gemCost}g` : ''}
                      </span>

                      {isOwned ? (
                        perk.kind === 'perch-frame' ? (
                          <button
                            type="button"
                            onClick={() =>
                              dataService.equipPerchFrame(student.code, isEquipped ? null : perk.id)
                            }
                            className={`tap-bouncy rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                              isEquipped
                                ? 'bg-[#0F8B6D] text-white'
                                : 'bg-[#2554D4] text-white'
                            }`}
                          >
                            {isEquipped ? 'Equipped ✓' : 'Equip Frame'}
                          </button>
                        ) : (
                          <span className="text-xs font-extrabold text-[#0F8B6D]">Owned ✓</span>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleBuyPerk(perk)}
                          className="tap-bouncy rounded-xl bg-[#2554D4] px-3.5 py-1.5 text-xs font-extrabold text-white"
                        >
                          Unlock
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          )}
        </div>
      )}
    </div>
  );
}
