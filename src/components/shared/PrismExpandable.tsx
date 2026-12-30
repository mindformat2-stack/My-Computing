import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useState } from 'react';
import { magicSoundFx } from '../../utils/magicSoundFx';

type ExpandAccent = 'cobalt' | 'emerald' | 'marigold' | 'vermilion';

const SPINE_STYLES: Record<
  ExpandAccent,
  {
    spineOpen: string;
    spineClosed: string;
    orbOpen: string;
    orbBarOpen: string;
    borderOpen: string;
    glowOpen: string;
  }
> = {
  cobalt: {
    spineOpen: 'bg-gradient-to-b from-strand-systems via-[#60A5FA] to-strand-systems shadow-[0_0_12px_rgba(37,84,212,0.5)]',
    spineClosed: 'bg-strand-systems/30',
    orbOpen: 'border-strand-systems/50 bg-strand-systems text-white shadow-[0_0_14px_rgba(37,84,212,0.35)]',
    orbBarOpen: 'bg-white',
    borderOpen: 'border-strand-systems/40',
    glowOpen: 'shadow-[0_14px_38px_rgba(37,84,212,0.12)]',
  },
  emerald: {
    spineOpen: 'bg-gradient-to-b from-strand-programming via-emerald-400 to-strand-programming shadow-[0_0_12px_rgba(15,139,109,0.5)]',
    spineClosed: 'bg-strand-programming/30',
    orbOpen: 'border-emerald-800/70 bg-emerald-800 text-white shadow-[0_0_14px_rgba(11,102,80,0.35)]',
    orbBarOpen: 'bg-white',
    borderOpen: 'border-strand-programming/40',
    glowOpen: 'shadow-[0_14px_38px_rgba(15,139,109,0.12)]',
  },
  marigold: {
    spineOpen: 'bg-gradient-to-b from-strand-data via-amber-400 to-strand-data shadow-[0_0_12px_rgba(217,138,22,0.5)]',
    spineClosed: 'bg-strand-data/30',
    orbOpen: 'border-amber-700 bg-strand-data text-slate-950 shadow-[0_0_14px_rgba(217,138,22,0.35)]',
    orbBarOpen: 'bg-slate-950',
    borderOpen: 'border-strand-data/40',
    glowOpen: 'shadow-[0_14px_38px_rgba(217,138,22,0.12)]',
  },
  vermilion: {
    spineOpen: 'bg-gradient-to-b from-strand-media via-orange-400 to-strand-media shadow-[0_0_12px_rgba(224,78,50,0.5)]',
    spineClosed: 'bg-strand-media/30',
    orbOpen: 'border-red-700/70 bg-red-700 text-white shadow-[0_0_14px_rgba(178,54,31,0.35)]',
    orbBarOpen: 'bg-white',
    borderOpen: 'border-strand-media/40',
    glowOpen: 'shadow-[0_14px_38px_rgba(224,78,50,0.12)]',
  },
};

/**
 * Kinetic Morphing + / − Orb for futuristic expand/collapse triggers.
 * Uses GPU-composited rotation & opacity so the + icon melts smoothly into −.
 */
export function PrismExpandOrb({
  open,
  accent = 'cobalt',
  size = 'md',
}: {
  open: boolean;
  accent?: ExpandAccent;
  size?: 'sm' | 'md';
}) {
  const s = SPINE_STYLES[accent];
  const dim = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const barLen = size === 'sm' ? 'w-3' : 'w-3.5';
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${dim} ${
        open
          ? s.orbOpen
          : 'border-slate-300/80 bg-white/80 text-slate-700 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100'
      }`}
    >
      <span
        className={`absolute h-[2px] ${barLen} rounded-full transition-colors ${
          open ? s.orbBarOpen : 'bg-slate-700 dark:bg-slate-100'
        }`}
      />
      <motion.span
        initial={false}
        animate={{ rotate: open ? 90 : 0, scaleY: open ? 0 : 1, opacity: open ? 0 : 1 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`absolute h-[2px] ${barLen} rotate-90 rounded-full transition-colors ${
          open ? s.orbBarOpen : 'bg-slate-700 dark:bg-slate-100'
        }`}
      />
    </span>
  );
}

/**
 * Smooth Spring-Physics Glass Shutter body wrapper for bespoke expandable cards.
 */
export function PrismCollapseBody({
  open,
  className = '',
  children,
}: {
  open: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="prism-collapse-body"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden"
        >
          <motion.div
            initial={{ y: -6 }}
            animate={{ y: 0 }}
            exit={{ y: -4 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={className}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface PrismExpandableProps {
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  icon?: ReactNode;
  accent?: ExpandAccent;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  headerActions?: ReactNode;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Futuristic "Spatial Prism Fold" collapsible/expandable card:
 * - Left-edge glowing strand light-spine
 * - Glass depth elevation (Tier-2 Glass -> Liquid Glass Pro when open)
 * - Kinetic morphing + / − orb
 * - Spring-physics glass shutter reveal
 * - Synced calm futuristic expand/collapse Web Audio cues
 */
export function PrismExpandable({
  title,
  subtitle,
  badge,
  icon,
  accent = 'cobalt',
  open,
  defaultOpen = false,
  onOpenChange,
  headerActions,
  className = '',
  headerClassName = '',
  bodyClassName = '',
  children,
}: PrismExpandableProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;
  const s = SPINE_STYLES[accent];

  const handleToggle = () => {
    const next = !isOpen;
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
    if (next) {
      magicSoundFx.playHoloExpand();
    } else {
      magicSoundFx.playHoloCollapse();
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border transition-all duration-250 ${
        isOpen
          ? `liquid-glass-pro ${s.borderOpen} ${s.glowOpen}`
          : 'border-slate-200/80 bg-white/65 backdrop-blur-md hover:border-slate-300/90 hover:bg-white/80 dark:border-slate-700/80 dark:bg-slate-900/80 dark:hover:border-slate-600 dark:hover:bg-slate-900/95'
      } ${className}`}
    >
      {/* Left-Edge Glowing Strand Light-Spine */}
      <span
        aria-hidden="true"
        className={`prism-expand-spine pointer-events-none absolute inset-y-2.5 left-0 w-1 rounded-r-full transition-all duration-300 ${
          isOpen ? s.spineOpen : s.spineClosed
        }`}
      />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <button
          type="button"
          data-custom-sfx="true"
          onClick={handleToggle}
          aria-expanded={isOpen}
          className={`flex min-w-0 flex-1 items-center justify-between gap-3 pl-4 pr-3.5 py-3.5 text-left transition-colors ${headerClassName}`}
        >
          <div className="flex min-w-0 flex-1 items-start sm:items-center gap-2.5">
            {icon && <span className="shrink-0 mt-0.5 sm:mt-0">{icon}</span>}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-display text-sm font-extrabold text-ink-primary leading-snug break-words">
                  {title}
                </span>
                {badge && <span className="sm:hidden shrink-0">{badge}</span>}
              </div>
              {subtitle && (
                <div className="text-xs font-medium text-ink-secondary leading-relaxed break-words line-clamp-2 sm:line-clamp-none">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {badge && <span className="hidden sm:inline-flex shrink-0">{badge}</span>}
            <PrismExpandOrb open={isOpen} accent={accent} />
          </div>
        </button>

        {headerActions && <div className="pr-3 shrink-0">{headerActions}</div>}
      </div>

      <PrismCollapseBody
        open={isOpen}
        className={`relative z-10 border-t border-slate-200/65 dark:border-slate-700/70 pl-4 pr-4 py-3 ${bodyClassName}`}
      >
        {children}
      </PrismCollapseBody>
    </div>
  );
}
