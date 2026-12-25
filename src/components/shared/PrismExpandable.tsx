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
    spineOpen: 'bg-gradient-to-b from-[#2554D4] via-[#60A5FA] to-[#2554D4] shadow-[0_0_12px_rgba(37,84,212,0.5)]',
    spineClosed: 'bg-[#2554D4]/30',
    orbOpen: 'border-[#2554D4]/50 bg-[#2554D4] text-white shadow-[0_0_14px_rgba(37,84,212,0.35)]',
    orbBarOpen: 'bg-white',
    borderOpen: 'border-[#2554D4]/40',
    glowOpen: 'shadow-[0_14px_38px_rgba(37,84,212,0.12)]',
  },
  emerald: {
    spineOpen: 'bg-gradient-to-b from-[#0F8B6D] via-[#34D399] to-[#0F8B6D] shadow-[0_0_12px_rgba(15,139,109,0.5)]',
    spineClosed: 'bg-[#0F8B6D]/30',
    orbOpen: 'border-[#0F8B6D]/50 bg-[#0F8B6D] text-white shadow-[0_0_14px_rgba(15,139,109,0.35)]',
    orbBarOpen: 'bg-white',
    borderOpen: 'border-[#0F8B6D]/40',
    glowOpen: 'shadow-[0_14px_38px_rgba(15,139,109,0.12)]',
  },
  marigold: {
    spineOpen: 'bg-gradient-to-b from-[#D98A16] via-[#FBBF24] to-[#D98A16] shadow-[0_0_12px_rgba(217,138,22,0.5)]',
    spineClosed: 'bg-[#D98A16]/30',
    orbOpen: 'border-[#D98A16]/50 bg-[#D98A16] text-white shadow-[0_0_14px_rgba(217,138,22,0.35)]',
    orbBarOpen: 'bg-white',
    borderOpen: 'border-[#D98A16]/40',
    glowOpen: 'shadow-[0_14px_38px_rgba(217,138,22,0.12)]',
  },
  vermilion: {
    spineOpen: 'bg-gradient-to-b from-[#E04E32] via-[#F07A62] to-[#E04E32] shadow-[0_0_12px_rgba(224,78,50,0.5)]',
    spineClosed: 'bg-[#E04E32]/30',
    orbOpen: 'border-[#E04E32]/50 bg-[#E04E32] text-white shadow-[0_0_14px_rgba(224,78,50,0.35)]',
    orbBarOpen: 'bg-white',
    borderOpen: 'border-[#E04E32]/40',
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
        open ? s.orbOpen : 'border-slate-300/80 bg-white/80 text-[#334155]'
      }`}
    >
      <span
        className={`absolute h-[2px] ${barLen} rounded-full transition-colors ${
          open ? s.orbBarOpen : 'bg-[#334155]'
        }`}
      />
      <motion.span
        initial={false}
        animate={{ rotate: open ? 90 : 0, scaleY: open ? 0 : 1, opacity: open ? 0 : 1 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`absolute h-[2px] ${barLen} rotate-90 rounded-full transition-colors ${
          open ? s.orbBarOpen : 'bg-[#334155]'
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
          : 'border-slate-200/80 bg-white/65 backdrop-blur-md hover:border-slate-300/90 hover:bg-white/80'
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
          className={`flex min-w-0 flex-1 items-center justify-between gap-3 pl-4 pr-3 py-3 text-left transition-colors ${headerClassName}`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && <span className="shrink-0">{icon}</span>}
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold text-[#111827] leading-snug break-words">
                {title}
              </div>
              {subtitle && (
                <div className="text-[11px] font-medium text-[#475467] leading-snug break-words">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {badge}
            <PrismExpandOrb open={isOpen} accent={accent} />
          </div>
        </button>

        {headerActions && <div className="pr-3 shrink-0">{headerActions}</div>}
      </div>

      <PrismCollapseBody
        open={isOpen}
        className={`relative z-10 border-t border-slate-200/65 pl-4 pr-4 py-3 ${bodyClassName}`}
      >
        {children}
      </PrismCollapseBody>
    </div>
  );
}
