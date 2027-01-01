import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { magicSoundFx } from '../../utils/magicSoundFx';

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  badge?: number | string;
}

type AccentTone = 'cobalt' | 'emerald' | 'marigold' | 'ink';

const ACTIVE_CAPSULE: Record<AccentTone, string> = {
  cobalt: 'bg-gradient-to-b from-blue-600 to-strand-systems text-white shadow-[0_6px_18px_rgba(37,84,212,0.28)]',
  emerald: 'bg-gradient-to-b from-emerald-700 to-emerald-800 text-white shadow-[0_6px_18px_rgba(11,102,80,0.3)]',
  marigold: 'bg-gradient-to-b from-amber-400 to-strand-data text-slate-950 shadow-[0_6px_18px_rgba(217,138,22,0.28)]',
  ink: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 shadow-[0_6px_16px_rgba(17,24,39,0.22)]',
};

interface PrismSegmentedTabsProps<T extends string> {
  items: ReadonlyArray<SegmentedTabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  ariaLabel: string;
  accent?: AccentTone;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  /** Stay full-width grid on mobile phones and shrink snugly inline from sm: upward (prevents overlap). */
  inlineFromSm?: boolean;
  className?: string;
}

/**
 * Floating Liquid Glass Segmented Navigation Track with smooth Framer Motion
 * `layoutId` spring-sliding active capsule and calm futuristic tab audio.
 */
export function PrismSegmentedTabs<T extends string>({
  items,
  activeId,
  onChange,
  layoutId,
  ariaLabel,
  accent = 'cobalt',
  size = 'md',
  fullWidth = false,
  inlineFromSm = false,
  className = '',
}: PrismSegmentedTabsProps<T>) {
  const heightCls =
    size === 'sm'
      ? 'min-h-[40px] px-3 py-2 text-xs'
      : 'min-h-[42px] px-3 sm:px-4 py-2 text-xs sm:text-[13px]';

  const equalGridCols = inlineFromSm
    ? `grid gap-1.5 w-full ${
        items.length === 2
          ? 'grid-cols-2'
          : items.length === 3
            ? 'grid-cols-3'
            : 'grid-cols-2'
      } sm:inline-flex sm:w-auto sm:gap-1`
    : fullWidth && items.length === 2
      ? 'grid grid-cols-2 gap-1.5 w-full'
      : fullWidth && items.length === 3
        ? 'grid grid-cols-1 sm:grid-cols-3 gap-1.5 w-full'
        : fullWidth && items.length === 4
          ? 'grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full'
          : fullWidth && items.length === 5
            ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 w-full'
            : fullWidth && items.length === 6
              ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 w-full'
              : fullWidth
                ? 'grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full'
                : 'inline-flex gap-1';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-custom-sfx="true"
      className={`prism-segmented-track ${equalGridCols} items-center rounded-2xl border border-white/85 dark:border-slate-700/80 bg-white/60 dark:bg-slate-900/70 p-1 backdrop-blur-xl shadow-[0_4px_16px_rgba(17,24,39,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] max-w-full ${
        fullWidth ? '' : 'overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
      } ${className}`}
    >
      {items.map((item, idx) => {
        const Icon = item.icon;
        const active = item.id === activeId;
        const spanLastOddOnMobile =
          fullWidth && items.length % 2 === 1 && items.length >= 5 && idx === items.length - 1
            ? 'col-span-2 sm:col-span-1'
            : '';
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => {
              let nextIdx = -1;
              if (e.key === 'ArrowRight') nextIdx = (idx + 1) % items.length;
              else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + items.length) % items.length;
              else if (e.key === 'Home') nextIdx = 0;
              else if (e.key === 'End') nextIdx = items.length - 1;
              if (nextIdx >= 0) {
                e.preventDefault();
                const nextItem = items[nextIdx];
                if (nextItem && nextItem.id !== activeId) {
                  magicSoundFx.playTabSwitch();
                  onChange(nextItem.id);
                }
                const parent = e.currentTarget.parentElement;
                const siblingTabs = parent?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                siblingTabs?.[nextIdx]?.focus();
              }
            }}
            onClick={() => {
              if (!active) {
                magicSoundFx.playTabSwitch();
                onChange(item.id);
              }
            }}
            className={`relative inline-flex min-w-0 items-center justify-center gap-2 rounded-xl font-extrabold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40 ${heightCls} ${
              inlineFromSm ? 'w-full sm:w-auto sm:flex-none' : fullWidth ? 'w-full' : 'shrink-0'
            } ${spanLastOddOnMobile} ${
              active
                ? accent === 'marigold'
                  ? 'text-slate-950'
                  : accent === 'ink'
                    ? 'text-white dark:text-slate-950'
                    : 'text-white'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className={`absolute inset-0 rounded-xl ${ACTIVE_CAPSULE[accent]}`}
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex min-w-0 items-center justify-center gap-1.5 sm:gap-2">
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">{item.label}</span>
              {item.badge !== undefined && Number(item.badge) !== 0 && (
                <span
                  className={`inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-xs font-black ${
                    active
                      ? accent === 'marigold'
                        ? 'bg-slate-950/15 text-slate-950'
                        : accent === 'ink'
                          ? 'bg-white/25 text-white dark:bg-slate-950/15 dark:text-slate-950'
                          : 'bg-white/25 text-white'
                      : 'bg-strand-systems/12 text-strand-systems'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
