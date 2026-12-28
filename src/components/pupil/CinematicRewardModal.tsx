import {
  ArrowLeftRight,
  CheckCircle2,
  Coins,
  Crown,
  Gem,
  Gift,
  Palette,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MagicalBird } from '../../types/afl';
import { RARITY_CONFIG } from '../../utils/magicalBirds';
import { magicSoundFx } from '../../utils/magicSoundFx';
import type { ProfilePerkDefinition } from '../../utils/profileUnlocks';
import { CinematicVfxCanvas } from './CinematicVfxCanvas';
import { ProceduralBirdSvg } from './ProceduralBirdSvg';

export type CinematicRewardPayload =
  | {
      kind: 'chest';
      badgeLabel: string;
      title: string;
      subtitle: string;
      coins?: number;
      gems?: number;
      xp?: number;
      fragments?: number;
      accent?: 'gold' | 'emerald' | 'cobalt';
    }
  | {
      kind: 'trade';
      className: string;
      partnerName: string;
      gaveBird: MagicalBird;
      receivedBird: MagicalBird;
      bonusCoins: number;
      bonusGems: number;
      totalTrades: number;
    }
  | {
      kind: 'feature';
      perk: ProfilePerkDefinition;
      pupilDisplayName: string;
      moreCount?: number;
    };

interface CinematicRewardModalProps {
  payload: CinematicRewardPayload | null;
  onClose: () => void;
  onEquipFeature?: (perk: ProfilePerkDefinition) => void;
}

export function CinematicRewardModal({
  payload,
  onClose,
  onEquipFeature,
}: CinematicRewardModalProps) {
  const [burstTick, setBurstTick] = useState(0);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!payload) {
      setRevealed(false);
      return;
    }
    setRevealed(false);
    magicSoundFx.playVictoryFanfare();
    const t1 = window.setTimeout(() => {
      setRevealed(true);
      setBurstTick((k) => k + 1);
    }, 160);
    const t2 = window.setTimeout(() => {
      setBurstTick((k) => k + 1);
    }, 680);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [payload]);

  if (!payload) return null;

  const isFeature = payload.kind === 'feature';
  const isTrade = payload.kind === 'trade';
  const isChest = payload.kind === 'chest';

  const burstColours =
    isFeature
      ? ['#2554D4', '#E04E32', '#0F8B6D', '#D98A16', '#FDE047', '#FFFFFF']
      : isTrade
        ? ['#0F8B6D', '#2554D4', '#FBBF24', '#34D399', '#FFFFFF']
        : ['#F59E0B', '#FDE047', '#2554D4', '#0F8B6D', '#FFFFFF'];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/82 p-3 sm:p-5 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Reward celebration"
      onClick={onClose}
    >
      {/* Fullscreen Supernova Particle Engine */}
      <CinematicVfxCanvas
        mode="hatch-burst"
        burstNonce={burstTick}
        colors={burstColours}
        className="fixed inset-0 z-10"
      />

      {/* Spinning Radial Light Beams behind card */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className="god-rays-spin h-[680px] w-[680px] rounded-full opacity-45"
          style={{
            background:
              isFeature
                ? 'conic-gradient(from 0deg, transparent 0deg, rgba(37,84,212,0.55) 20deg, transparent 45deg, rgba(217,138,22,0.55) 75deg, transparent 105deg, rgba(15,139,109,0.55) 145deg, transparent 180deg, rgba(224,78,50,0.5) 225deg, transparent 270deg, rgba(251,191,36,0.55) 315deg, transparent 360deg)'
                : 'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.55) 24deg, transparent 54deg, rgba(15,139,109,0.45) 95deg, transparent 135deg, rgba(37,84,212,0.5) 180deg, transparent 225deg, rgba(251,191,36,0.55) 275deg, transparent 360deg)',
          }}
        />
      </div>

      {/* Main Cinematic Showcase Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-20 w-full max-w-xl overflow-hidden rounded-3xl border-[3px] bg-white shadow-[0_28px_80px_rgba(0,0,0,0.65)] transition-all duration-300 ${
          revealed ? 'animate-hatch-hero opacity-100 scale-100' : 'opacity-0 scale-90'
        } ${
          isFeature
            ? 'border-strand-data'
            : isTrade
              ? 'border-strand-programming'
              : 'border-[#F59E0B]'
        }`}
      >
        {/* Four-House Crown Strip */}
        <div className="grid grid-cols-4 h-2.5 w-full" aria-hidden="true">
          <span className="bg-strand-systems" />
          <span className="bg-strand-media" />
          <span className="bg-strand-programming" />
          <span className="bg-strand-data" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close celebration popup"
          className="absolute right-3.5 top-5 z-30 flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>

        {/* ================= MODE 1: CLASS CHEST / REWARD REVEAL ================= */}
        {isChest && (
          <div className="p-6 sm:p-8 text-center space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-strand-data bg-strand-data-tint px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-strand-data-deep">
              <Sparkles className="h-3.5 w-3.5 text-strand-data-deep" />
              <span>{payload.badgeLabel}</span>
            </div>

            {/* Glowing Animated Chest Medallion */}
            <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
              <div className="animate-legendary-aura absolute inset-0 rounded-full bg-gradient-to-tr from-strand-data/45 via-[#FDE047]/60 to-strand-programming/40 blur-lg" />
              <div className="animate-bird-hop relative flex h-24 w-24 items-center justify-center rounded-3xl border-4 border-[#FDE047] bg-gradient-to-br from-[#F59E0B] via-strand-data to-strand-data-deep text-white shadow-xl">
                <Gift className="h-12 w-12 drop-shadow" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-black text-ink-primary">
                {payload.title}
              </h2>
              <p className="text-sm font-medium text-ink-secondary max-w-md mx-auto">
                {payload.subtitle}
              </p>
            </div>

            {/* Loot Breakdown Grid */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {(payload.coins ?? 0) > 0 && (
                <div className="flex items-center gap-2 rounded-2xl border-2 border-strand-data bg-strand-data-tint px-4 py-2.5 shadow-xs">
                  <Coins className="h-5 w-5 text-strand-data-deep" />
                  <span className="font-mono text-lg font-black text-strand-data-deep">
                    +{payload.coins} Coins
                  </span>
                </div>
              )}
              {(payload.gems ?? 0) > 0 && (
                <div className="flex items-center gap-2 rounded-2xl border-2 border-strand-programming bg-strand-programming-tint px-4 py-2.5 shadow-xs">
                  <Gem className="h-5 w-5 text-strand-programming" />
                  <span className="font-mono text-lg font-black text-strand-programming-deep">
                    +{payload.gems} Gems
                  </span>
                </div>
              )}
              {(payload.xp ?? 0) > 0 && (
                <div className="flex items-center gap-2 rounded-2xl border-2 border-strand-systems bg-[#DBEAFE] px-4 py-2.5 shadow-xs">
                  <Crown className="h-5 w-5 text-strand-systems" />
                  <span className="font-mono text-lg font-black text-strand-systems-deep">
                    +{payload.xp} XP
                  </span>
                </div>
              )}
              {(payload.fragments ?? 0) > 0 && (
                <div className="flex items-center gap-2 rounded-2xl border-2 border-strand-media bg-[#FEE2E2] px-4 py-2.5 shadow-xs">
                  <Sparkles className="h-5 w-5 text-strand-media" />
                  <span className="font-mono text-lg font-black text-strand-media-deep">
                    +{payload.fragments} Egg Piece{(payload.fragments ?? 0) > 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="aaa-bevel-btn aaa-btn-gold w-full sm:w-auto px-8 py-3 text-sm sm:text-base"
              >
                <CheckCircle2 className="h-5 w-5" />
                <span>Awesome! Collect Rewards</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= MODE 2: CLASS TRADE SUMMARY POPUP ================= */}
        {isTrade && (
          <div className="p-6 sm:p-7 space-y-5">
            <div className="text-center space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full border-2 border-strand-programming bg-strand-programming-tint px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Class {payload.className} Trade Complete!</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-ink-primary">
                Fair Swap Summary
              </h2>
              <p className="text-xs sm:text-sm font-medium text-ink-secondary">
                You swapped birds with <strong>{payload.partnerName}</strong> in Class {payload.className}.
              </p>
            </div>

            {/* Side-by-side Swap Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
              {/* You Gave */}
              <div className="rounded-2xl border-2 border-slate-200 bg-canvas p-3.5 text-center space-y-2">
                <span className="inline-block rounded-md bg-slate-200 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  You Sent
                </span>
                <div className="flex justify-center">
                  <ProceduralBirdSvg bird={payload.gaveBird} size={84} />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold text-ink-primary truncate">
                    {payload.gaveBird.name}
                  </p>
                  <p className="text-xs font-bold text-ink-secondary">
                    {RARITY_CONFIG[payload.gaveBird.rarity].label}
                  </p>
                </div>
              </div>

              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-strand-programming text-white shadow-md">
                <ArrowLeftRight className="h-5 w-5" />
              </div>

              {/* You Received */}
              <div className="rounded-2xl border-2 border-strand-programming bg-gradient-to-b from-emerald-50 to-white p-3.5 text-center space-y-2 shadow-sm">
                <span className="inline-block rounded-md bg-strand-programming px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-white">
                  You Received!
                </span>
                <div className="flex justify-center animate-bird-hop">
                  <ProceduralBirdSvg bird={payload.receivedBird} size={88} interactive3d />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold text-ink-primary truncate">
                    {payload.receivedBird.name}
                  </p>
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 text-xs font-extrabold ${
                      RARITY_CONFIG[payload.receivedBird.rarity].bgClass
                    } ${RARITY_CONFIG[payload.receivedBird.rarity].borderClass} ${
                      RARITY_CONFIG[payload.receivedBird.rarity].textClass
                    }`}
                  >
                    {RARITY_CONFIG[payload.receivedBird.rarity].label}
                  </span>
                </div>
              </div>
            </div>

            {/* Fair Trade Bonus Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-strand-data/50 bg-strand-data-tint/60 px-4 py-3 text-xs font-extrabold text-strand-data-deep">
              <span>Fair Trade Bonus Earned:</span>
              <div className="flex items-center gap-3 font-mono">
                <span className="inline-flex items-center gap-1">
                  <Coins className="h-4 w-4 text-strand-data-deep" />+{payload.bonusCoins} Coins
                </span>
                <span className="inline-flex items-center gap-1 text-strand-programming-deep">
                  <Gem className="h-4 w-4 text-strand-programming" />+{payload.bonusGems} Gem
                </span>
                <span className="text-strand-systems">
                  Total Swaps: {payload.totalTrades}
                </span>
              </div>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={onClose}
                className="aaa-bevel-btn aaa-btn-green w-full sm:w-auto px-8 py-3 text-sm"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Keep My New Bird!</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= MODE 3: CINEMATIC NEW PROFILE FEATURE UNLOCK ================= */}
        {isFeature && (
          <div className="p-6 sm:p-8 text-center space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-strand-systems bg-blue-50 px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-strand-systems">
              <Wand2 className="h-3.5 w-3.5" />
              <span>
                New Profile Feature Unlocked!
                {payload.moreCount && payload.moreCount > 0
                  ? ` (+${payload.moreCount} more ready)`
                  : ''}
              </span>
            </div>

            {/* Live Feature Visual Preview Stage */}
            <div className="relative mx-auto max-w-md overflow-hidden rounded-2xl border-2 border-strand-data/60 bg-canvas p-5 shadow-inner">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-ink-secondary border border-slate-200">
                <Palette className="h-3 w-3 text-strand-systems" />
                <span>
                  {payload.perk.category === 'theme'
                    ? 'House-Style Profile Theme'
                    : payload.perk.category === 'text'
                      ? 'Animated Name Effect'
                      : 'Fancy 3D Button Style'}
                </span>
              </div>

              {payload.perk.category === 'theme' && (
                <div className={`mt-2 overflow-hidden rounded-xl p-3 text-left ${payload.perk.cssClass}`}>
                  <div
                    className={`h-8 w-full rounded-lg bg-gradient-to-r ${
                      payload.perk.bannerClass || payload.perk.previewGradient
                    }`}
                  />
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div
                      className={`h-9 w-9 rounded-xl bg-strand-systems text-white flex items-center justify-center font-display text-xs font-black ${
                        payload.perk.avatarRingClass || ''
                      }`}
                    >
                      {payload.pupilDisplayName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-display text-sm font-black text-ink-primary">
                        {payload.pupilDisplayName}
                      </p>
                      <p className="text-xs font-bold text-ink-secondary">
                        {payload.perk.name} Style Active
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {payload.perk.category === 'text' && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-white px-4 py-4">
                  <p className={`font-display text-3xl font-black ${payload.perk.cssClass}`}>
                    {payload.pupilDisplayName}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-ink-secondary">
                    Live preview of your new animated name!
                  </p>
                </div>
              )}

              {payload.perk.category === 'button' && (
                <div className="mt-3 flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-4">
                  <span
                    className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold ${payload.perk.cssClass}`}
                  >
                    <Sparkles className="h-4 w-4" />
                    My Computing Profile
                  </span>
                  <p className="text-xs font-semibold text-ink-secondary">
                    Live preview of your upgraded profile button!
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-black text-ink-primary">
                {payload.perk.name}
              </h2>
              <p className="text-sm font-medium text-ink-secondary max-w-md mx-auto leading-relaxed">
                {payload.perk.detailedDesc}
              </p>
              <p className="text-xs font-bold text-strand-programming">
                Unlocked by: {payload.perk.unlockRuleLabel}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {onEquipFeature && (
                <button
                  type="button"
                  onClick={() => onEquipFeature(payload.perk)}
                  className="aaa-bevel-btn aaa-btn-blue px-6 py-3 text-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Equip Now on My Profile!</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="studio-btn-secondary px-5 py-3 text-sm"
              >
                Maybe Later
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
