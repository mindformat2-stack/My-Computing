import { AnimatePresence, motion } from 'motion/react';
import { type MouseEvent, type ReactNode, useMemo, useRef } from 'react';

const SPRING_CURVE = [0.16, 1, 0.3, 1] as const;

/**
 * Smooth, fast (<220ms) GPU-composited panel reveal for tab and screen transitions.
 */
export function StageReveal({
  stageKey,
  children,
  className = '',
}: {
  stageKey: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={stageKey}
        initial={{ opacity: 0, y: 10, scale: 0.992 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.995 }}
        transition={{ duration: 0.2, ease: SPRING_CURVE }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Celebratory confetti & star particle burst (GPU-composited transform + opacity only).
 * Trigger by incrementing `triggerKey` (> 0).
 */
const BURST_COLORS = [
  '#2554D4', // Cobalt Signal — Systems & Networks
  '#E04E32', // Vermilion Spark — Creating Media
  '#0F8B6D', // Emerald Logic — Programming
  '#D98A16', // Marigold Data — Data & Information
];

export function CelebrationBurst({
  triggerKey,
  particleCount = 22,
}: {
  triggerKey: number;
  particleCount?: number;
}) {
  const particles = useMemo(() => {
    if (triggerKey <= 0) return [];
    return Array.from({ length: particleCount }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / particleCount + ((triggerKey * 0.37 + idx * 0.19) % 0.45);
      const distance = 58 + ((idx * 29 + triggerKey * 17) % 86);
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance - 18;
      const rotate = ((idx * 55 + triggerKey * 31) % 320) - 160;
      const size = 6 + ((idx + triggerKey) % 5);
      const isRound = idx % 3 === 0;
      return {
        id: `${triggerKey}-${idx}`,
        x,
        y,
        rotate,
        size,
        isRound,
        color: BURST_COLORS[(idx + triggerKey) % BURST_COLORS.length],
        delay: (idx % 5) * 0.02,
      };
    });
  }, [triggerKey, particleCount]);

  if (triggerKey <= 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden flex items-center justify-center"
    >
      <AnimatePresence>
        {particles.map((p) => (
          <motion.span
            key={p.id}
            initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
            animate={{
              opacity: [1, 1, 0],
              x: p.x,
              y: p.y,
              scale: [0.4, 1.15, 0.7],
              rotate: p.rotate,
            }}
            transition={{
              duration: 0.85,
              delay: p.delay,
              ease: [0.16, 1, 0.3, 1],
            }}
            style={{
              position: 'absolute',
              width: p.size,
              height: p.isRound ? p.size : p.size * 0.55,
              borderRadius: p.isRound ? '9999px' : '2px',
              backgroundColor: p.color,
            }}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

/**
 * Pointer-reactive spotlight card that tracks cursor glow smoothly without layout thrash.
 */
export function SpotlightCard({
  children,
  className = '',
  glowColor = 'rgba(37, 84, 212, 0.14)',
}: {
  children: ReactNode;
  className?: string;
  glowColor?: string;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    el.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
    el.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
    el.style.setProperty('--spot-opacity', '1');
  };

  const handleLeave = () => {
    cardRef.current?.style.setProperty('--spot-opacity', '0');
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: 'var(--spot-opacity, 0)',
          background: `radial-gradient(360px circle at var(--spot-x, 50%) var(--spot-y, 50%), ${glowColor}, transparent 70%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * Ambient soft aurora glow orbs for focal headers & showcase canvases (GPU-composited only).
 */
export function AmbientAuroraGlow({ variant = 'indigo' }: { variant?: 'indigo' | 'warm' | 'emerald' }) {
  const palette = {
    indigo: {
      a: 'bg-strand-systems/22',
      b: 'bg-strand-programming/18',
      c: 'bg-strand-data/16',
    },
    warm: {
      a: 'bg-strand-data/24',
      b: 'bg-strand-media/18',
      c: 'bg-strand-systems/14',
    },
    emerald: {
      a: 'bg-strand-programming/24',
      b: 'bg-strand-systems/18',
      c: 'bg-strand-data/15',
    },
  }[variant];

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className={`animate-aurora-slow absolute -top-16 -left-16 h-56 w-56 rounded-full blur-3xl ${palette.a}`}
      />
      <div
        className={`animate-aurora-reverse absolute -bottom-20 right-4 h-64 w-64 rounded-full blur-3xl ${palette.b}`}
      />
      <div
        className={`animate-aurora-slow absolute top-1/3 right-1/3 h-40 w-40 rounded-full blur-3xl ${palette.c}`}
      />
    </div>
  );
}
