import { Coins, Crown, Gem, Gift, Sparkles, Wand2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ProfilePerkDefinition } from '../../utils/profileUnlocks';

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
      kind: 'feature';
      perk: ProfilePerkDefinition;
      pupilDisplayName: string;
      moreCount?: number;
    };

interface CinematicRewardModalProps {
  payload: CinematicRewardPayload | null;
  onClose: () => void;
  onEquipFeature?: (perk: ProfilePerkDefinition) => void;
  onOpenProfile?: () => void;
  autoDismissMs?: number;
}

const DEFAULT_AUTO_DISMISS_MS = 6000;

export function CinematicRewardModal({
  payload,
  onClose,
  onEquipFeature,
  onOpenProfile,
  autoDismissMs = DEFAULT_AUTO_DISMISS_MS,
}: CinematicRewardModalProps) {
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!payload) {
      setVisible(false);
      return;
    }
    const frame = window.requestAnimationFrame(() => setVisible(true));
    return () => window.cancelAnimationFrame(frame);
  }, [payload]);

  useEffect(() => {
    if (!payload || paused || autoDismissMs <= 0) return;
    const timer = window.setTimeout(() => {
      onCloseRef.current();
    }, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [payload, paused, autoDismissMs]);

  if (!payload) return null;

  const isFeature = payload.kind === 'feature';
  const isChest = payload.kind === 'chest';
  const moreCount = isFeature ? (payload.moreCount ?? 0) : 0;
  const totalUnlocked = 1 + moreCount;

  const categoryLabel = isFeature
    ? payload.perk.category === 'theme'
      ? 'Profile Theme'
      : payload.perk.category === 'text'
        ? 'Animated Name'
        : 'Button Style'
    : '';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-3 top-3 z-50 flex justify-center sm:inset-x-auto sm:right-4 sm:top-4 sm:justify-end no-print"
    >
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className={`pointer-events-auto w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-[0_14px_34px_rgba(15,23,42,0.18)] backdrop-blur-md transition-all duration-200 ease-out ${
          visible ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
        }`}
      >
        {/* Slim 4-strand house-style accent rule */}
        <div className="grid h-1 w-full grid-cols-4" aria-hidden="true">
          <span className="bg-strand-systems" />
          <span className="bg-strand-media" />
          <span className="bg-strand-programming" />
          <span className="bg-strand-data" />
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isFeature
                  ? 'bg-strand-systems/12 text-strand-systems dark:bg-strand-systems/20'
                  : 'bg-strand-data/15 text-strand-data-deep dark:bg-strand-data/20 dark:text-amber-300'
              }`}
              aria-hidden="true"
            >
              {isFeature ? <Wand2 className="h-5 w-5" /> : <Gift className="h-5 w-5" />}
            </span>

            <div className="min-w-0 flex-1">
              {isFeature && (
                <>
                  <p className="text-xs font-semibold text-ink-secondary">
                    {totalUnlocked > 1 ? 'Profile styles unlocked' : `${categoryLabel} unlocked`}
                  </p>
                  <p className="mt-0.5 truncate font-display text-sm font-extrabold text-ink-primary">
                    {totalUnlocked > 1
                      ? `${totalUnlocked} new profile styles ready`
                      : payload.perk.name}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-ink-secondary">
                    {totalUnlocked > 1
                      ? `Includes ${payload.perk.name} — view anytime in My Profile.`
                      : `${payload.perk.unlockRuleLabel}`}
                  </p>
                </>
              )}

              {isChest && (
                <>
                  <p className="text-xs font-semibold text-ink-secondary">{payload.badgeLabel}</p>
                  <p className="mt-0.5 truncate font-display text-sm font-extrabold text-ink-primary">
                    {payload.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-ink-secondary">
                    {payload.subtitle}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold tabular-nums text-ink-primary">
                    {(payload.coins ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-strand-data-deep dark:text-amber-300">
                        <Coins className="h-3.5 w-3.5" />+{payload.coins} pts
                      </span>
                    )}
                    {(payload.gems ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-strand-programming-deep dark:text-emerald-300">
                        <Gem className="h-3.5 w-3.5" />+{payload.gems} gems
                      </span>
                    )}
                    {(payload.xp ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-strand-systems-deep dark:text-blue-300">
                        <Crown className="h-3.5 w-3.5" />+{payload.xp} XP
                      </span>
                    )}
                    {(payload.fragments ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-strand-media-deep dark:text-rose-300">
                        <Sparkles className="h-3.5 w-3.5" />+{payload.fragments} star
                        {(payload.fragments ?? 0) > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Dismiss notification"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {isFeature && (onEquipFeature || onOpenProfile) && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {totalUnlocked === 1 && onEquipFeature ? (
                <button
                  type="button"
                  onClick={() => onEquipFeature(payload.perk)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-strand-systems px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-strand-systems-deep"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Equip Now</span>
                </button>
              ) : onOpenProfile ? (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-strand-systems px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-strand-systems-deep"
                >
                  <Wand2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Open Profile</span>
                </button>
              ) : onEquipFeature ? (
                <button
                  type="button"
                  onClick={() => onEquipFeature(payload.perk)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-strand-systems px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-strand-systems-deep"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Equip</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
