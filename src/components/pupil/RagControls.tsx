import { Check, Clock, LogOut } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback } from 'react';
import { useInactivityTimer } from '../../hooks/useInactivityTimer';
import type { RagRating } from '../../types/afl';
import { stopSpeech } from '../../utils/aflHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';

const INACTIVITY_LIMIT_SECONDS = 15 * 60;

export function AutoLockCountdown({ onExpire }: { onExpire: () => void }) {
  const handleExpire = useCallback(() => {
    stopSpeech();
    onExpire();
  }, [onExpire]);

  const { formatted, isUrgent } = useInactivityTimer({
    durationSeconds: INACTIVITY_LIMIT_SECONDS,
    onExpire: handleExpire,
  });

  return (
    <div
      className={`flex items-center gap-1 sm:gap-1.5 font-mono text-xs tabular-nums ${
        isUrgent ? 'font-bold text-strand-media-deep dark:text-red-300' : 'text-ink-secondary'
      }`}
      title="Shared lab PC auto-signs out after 15 minutes of inactivity"
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden sm:inline">Lab Auto-Signout</span>
      <span>{formatted}</span>
    </div>
  );
}

export function SharedLabSafetyBanner({
  onExpire,
  onSignOutNow,
  hideCountdown = false,
}: {
  onExpire: () => void;
  onSignOutNow: () => void;
  hideCountdown?: boolean;
}) {
  const handleExpire = useCallback(() => {
    stopSpeech();
    onExpire();
  }, [onExpire]);

  const { secondsLeft, formatted, isUrgent, resetTimer } = useInactivityTimer({
    durationSeconds: INACTIVITY_LIMIT_SECONDS,
    onExpire: handleExpire,
  });

  if (!isUrgent) {
    return (
      <div className="surface-elevated mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs text-ink-secondary no-print">
        <div className="flex items-center gap-2 font-semibold">
          <Clock className="h-4 w-4 text-strand-systems shrink-0" />
          {hideCountdown ? (
            <span>Shared Lab Safety: Extra Time active (no visible timer)</span>
          ) : (
            <span>
              Shared Lab Safety: Auto-signout in{' '}
              <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono font-extrabold text-ink-primary tabular-nums">
                {formatted}
              </span>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            magicSoundFx.playButtonClick();
            onSignOutNow();
          }}
          className="tactile-btn-secondary px-3.5 text-xs font-extrabold whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    );
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="surface-elevated mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-500 bg-amber-50 dark:bg-amber-950/75 px-4 py-3 text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100 no-print"
    >
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0" />
        <span>
          Still working? This lab computer signs out automatically in{' '}
          <span className="font-mono font-black tabular-nums">{secondsLeft}s</span> ({formatted}).
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            magicSoundFx.playSpellMatch();
            resetTimer();
          }}
          className="tactile-btn-emerald px-4 text-xs sm:text-sm whitespace-nowrap"
        >
          I&apos;m Still Here
        </button>
        <button
          type="button"
          onClick={() => {
            magicSoundFx.playButtonClick();
            onSignOutNow();
          }}
          className="tactile-btn-secondary px-4 text-xs sm:text-sm whitespace-nowrap"
        >
          Sign Out Now
        </button>
      </div>
    </div>
  );
}

const RAG_SPARKLE_VECTORS = [
  { x: -24, y: -22, scale: 1, delay: 0, star: true },
  { x: 26, y: -20, scale: 0.92, delay: 0.03, star: false },
  { x: -30, y: 4, scale: 0.85, delay: 0.05, star: false },
  { x: 32, y: 6, scale: 1.05, delay: 0.02, star: true },
  { x: -18, y: 24, scale: 0.88, delay: 0.07, star: false },
  { x: 22, y: 22, scale: 0.95, delay: 0.04, star: true },
  { x: 0, y: -28, scale: 1.1, delay: 0.01, star: true },
  { x: 4, y: 28, scale: 0.8, delay: 0.08, star: false },
];

export function RagChoiceButton({
  rating,
  selected,
  verified,
  celebrateSeq,
  onClick,
}: {
  rating: RagRating;
  selected: boolean;
  verified: boolean;
  celebrateSeq?: number | null;
  onClick: () => void;
}) {
  const config = {
    red: {
      symbol: '?',
      title: 'I need help',
      badgeLabel: 'Red · Ask Teacher',
      idle: 'border-strand-media/55 border-b-strand-media bg-strand-media-tint text-ink-primary hover:border-strand-media hover:bg-red-100 dark:hover:bg-red-950/60',
      active:
        'border-strand-media-deep border-b-rose-950 bg-strand-media text-white ring-4 ring-strand-media/35 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 shadow-lg',
      circleIdle: 'bg-strand-media text-white shadow-xs',
      circleActive: 'bg-white/25 text-white',
      haloBorder: 'border-strand-media/80',
      sparklePrimary: '#E04E32',
      sparkleSecondary: '#D98A16',
      sheen: 'from-transparent via-white/35 to-transparent',
      subActive: 'text-white/90',
    },
    amber: {
      symbol: '~',
      title: "I'm getting there",
      badgeLabel: 'Amber · Practising',
      idle: 'border-strand-data/55 border-b-strand-data bg-strand-data-tint text-ink-primary hover:border-strand-data hover:bg-amber-100 dark:hover:bg-amber-950/60',
      active:
        'border-strand-data-deep border-b-amber-800 bg-strand-data text-slate-950 ring-4 ring-strand-data/40 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 shadow-lg',
      circleIdle: 'bg-strand-data text-slate-950 shadow-xs',
      circleActive: 'bg-slate-950/15 text-slate-950',
      haloBorder: 'border-strand-data/90',
      sparklePrimary: '#D98A16',
      sparkleSecondary: '#FEF3C7',
      sheen: 'from-transparent via-white/45 to-transparent',
      subActive: 'text-slate-900',
    },
    green: {
      symbol: '✓',
      title: "I've got it!",
      badgeLabel: 'Green · Mastered',
      idle: 'border-strand-programming/55 border-b-strand-programming bg-strand-programming-tint text-ink-primary hover:border-strand-programming hover:bg-emerald-100 dark:hover:bg-emerald-950/60',
      active:
        'border-strand-programming-deep border-b-emerald-950 bg-strand-programming text-white ring-4 ring-strand-programming/35 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 shadow-lg',
      circleIdle: 'bg-strand-programming text-white shadow-xs',
      circleActive: 'bg-white/25 text-white',
      haloBorder: 'border-strand-programming/90',
      sparklePrimary: '#D98A16',
      sparkleSecondary: '#0F8B6D',
      sheen: 'from-transparent via-amber-100/45 to-transparent',
      subActive: 'text-white/90',
    },
  }[rating];

  const isCelebrating = Boolean(celebrateSeq);

  return (
    <motion.button
      type="button"
      data-custom-sfx="true"
      onClick={() => {
        if (rating === 'green') magicSoundFx.playSpellMatch();
        else magicSoundFx.playTap();
        onClick();
      }}
      aria-pressed={selected}
      whileTap={{ scale: 0.975 }}
      animate={isCelebrating ? { scale: [1, 1.045, 0.992, 1] } : { scale: 1 }}
      transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
      className={`rag-tactile relative flex min-h-[64px] items-center gap-3.5 rounded-2xl border-2 border-b-4 active:border-b-0 active:translate-y-[3px] px-4 py-3 text-left text-sm sm:text-base font-extrabold transition-all duration-150 ${
        selected ? config.active : config.idle
      } ${selected && verified ? 'verified-gold-ring' : ''}`}
    >
      {isCelebrating && (
        <motion.span
          key={`halo-${celebrateSeq}`}
          aria-hidden="true"
          initial={{ opacity: 0.85, scale: 0.97 }}
          animate={{ opacity: 0, scale: 1.08 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className={`pointer-events-none absolute -inset-1 rounded-[14px] border-2 ${config.haloBorder}`}
        />
      )}

      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]"
      >
        {isCelebrating && (
          <motion.span
            key={`sheen-${celebrateSeq}`}
            initial={{ x: '-130%', opacity: 0 }}
            animate={{ x: '160%', opacity: [0, 0.75, 0] }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute inset-y-0 w-1/2 -skew-x-18 bg-gradient-to-r ${config.sheen}`}
          />
        )}
      </span>

      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
        {isCelebrating && (
          <span
            key={`burst-${celebrateSeq}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-visible"
          >
            {RAG_SPARKLE_VECTORS.map((particle, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0, rotate: 0 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  x: particle.x,
                  y: particle.y,
                  scale: [0, particle.scale, particle.scale * 0.7, 0],
                  rotate: particle.star ? [0, 90, 160] : [0, 45],
                }}
                transition={{
                  duration: rating === 'green' ? 0.68 : 0.56,
                  delay: particle.delay,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute left-1/2 top-1/2 -ml-1.5 -mt-1.5 flex h-3 w-3 items-center justify-center"
              >
                {particle.star ? (
                  <svg
                    viewBox="0 0 12 12"
                    className="h-3 w-3 drop-shadow-[0_1px_2px_rgba(15,23,42,0.18)]"
                    fill={idx % 2 === 0 ? config.sparklePrimary : config.sparkleSecondary}
                  >
                    <path d="M6 0.5L7.4 4.6L11.5 6L7.4 7.4L6 11.5L4.6 7.4L0.5 6L4.6 4.6Z" />
                  </svg>
                ) : (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor:
                        idx % 2 === 0 ? config.sparkleSecondary : config.sparklePrimary,
                    }}
                  />
                )}
              </motion.span>
            ))}
          </span>
        )}

        <motion.span
          key={isCelebrating ? `icon-${celebrateSeq}` : 'icon-idle'}
          aria-hidden="true"
          initial={isCelebrating ? { scale: 0.78, rotate: rating === 'green' ? -16 : -6 } : false}
          animate={
            isCelebrating
              ? { scale: [0.78, 1.24, 0.96, 1], rotate: rating === 'green' ? [-16, 10, 0] : [0, 0] }
              : { scale: 1, rotate: 0 }
          }
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className={`relative z-0 flex h-8 w-8 items-center justify-center rounded-full font-mono text-base font-bold shadow-xs ${
            selected ? config.circleActive : config.circleIdle
          }`}
        >
          {config.symbol}
        </motion.span>
      </span>

      <div className="relative z-0 min-w-0 flex-1">
        <div className="truncate leading-tight">{config.title}</div>
        <div
          className={`text-xs font-semibold ${
            selected ? config.subActive : 'text-ink-secondary'
          }`}
        >
          {config.badgeLabel}
        </div>
      </div>

      <AnimatePresence>
        {isCelebrating && (
          <motion.span
            key={`wink-${celebrateSeq}`}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.75 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden="true"
            className="relative z-0 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/22 text-white"
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export function RagStatusChip({
  rating,
  verified,
  celebrateSeq,
}: {
  rating: RagRating | null;
  verified: boolean;
  celebrateSeq?: number | null;
}) {
  if (!rating) {
    return <span className="text-xs text-slate-400">Not rated</span>;
  }

  const styles = {
    red: 'border-strand-media/45 bg-strand-media-tint text-strand-media-deep',
    amber: 'border-strand-data/45 bg-strand-data-tint text-strand-data-deep',
    green: 'border-strand-programming/45 bg-strand-programming-tint text-strand-programming-deep',
  }[rating];

  const symbol = rating === 'red' ? '?' : rating === 'amber' ? '~' : '✓';
  const label = rating === 'red' ? 'Red' : rating === 'amber' ? 'Amber' : 'Green';
  const isCelebrating = Boolean(celebrateSeq);

  return (
    <motion.span
      key={isCelebrating ? `chip-${celebrateSeq}` : 'chip-idle'}
      initial={isCelebrating ? { scale: 0.88 } : false}
      animate={isCelebrating ? { scale: [0.88, 1.12, 1] } : { scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold ${styles} ${
        verified ? 'verified-gold-ring' : ''
      }`}
    >
      {isCelebrating && (
        <motion.span
          aria-hidden="true"
          initial={{ opacity: 0.9, scale: 0.95 }}
          animate={{ opacity: 0, scale: 1.3 }}
          transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute -inset-1 rounded-xl border-2 border-strand-programming"
        />
      )}
      <span className="font-mono font-bold">{symbol}</span>
      <span>{label}</span>
    </motion.span>
  );
}
