import { useEffect, useState } from 'react';
import {
  getCharacterEntry,
  resolveCharacterId,
  type CharacterId,
  type MascotMood,
  type MascotSize,
} from './characterRegistry';

export interface MascotAvatarProps {
  characterId: CharacterId | string;
  size?: MascotSize;
  mood?: MascotMood;
  speechBubble?: string;
  speechTitle?: string;
  preferSvg?: boolean;
  reducedMotion?: boolean;
  showSpotlight?: boolean;
  className?: string;
  ariaLabel?: string;
}

const SIZE_MAP: Record<MascotSize, { stage: string; inner: string; halo: string; badge: string }> = {
  sm: {
    stage: 'h-12 w-12',
    inner: 'h-10 w-10',
    halo: 'inset-0',
    badge: 'h-4 w-4 text-xs',
  },
  md: {
    stage: 'h-[72px] w-[72px]',
    inner: 'h-[60px] w-[60px]',
    halo: '-inset-1',
    badge: 'h-5 w-5 text-xs',
  },
  lg: {
    stage: 'h-[104px] w-[104px]',
    inner: 'h-[88px] w-[88px]',
    halo: '-inset-1.5',
    badge: 'h-6 w-6 text-xs',
  },
  hero: {
    stage: 'h-[132px] w-[132px]',
    inner: 'h-[112px] w-[112px]',
    halo: '-inset-2',
    badge: 'h-7 w-7 text-sm',
  },
};

const MOOD_RING_CLASSES: Record<MascotMood, string> = {
  idle: 'ring-4 ring-amber-400/30 border-amber-400/45 dark:border-amber-300/40',
  thinking: 'ring-4 ring-blue-400/40 border-blue-500/55 dark:border-blue-300/45',
  celebrate: 'ring-4 ring-amber-400/55 border-amber-400/75 dark:border-amber-300/70',
  wellness: 'ring-4 ring-emerald-400/40 border-emerald-400/55 dark:border-emerald-300/45',
};

function usePrefersReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => setPrefersReduced(event.matches);
    setPrefersReduced(mediaQuery.matches);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  return prefersReduced;
}

/**
 * Unified 14-character avatar and spotlight stage component.
 * Renders dedicated 3D portraits with automatic onError fallback to bespoke
 * house-styled animated SVGs, and renders bespoke animated SVGs directly for
 * characters without dedicated 3D portrait files.
 */
export function MascotAvatar({
  characterId,
  size = 'md',
  mood = 'idle',
  speechBubble,
  speechTitle,
  preferSvg = false,
  reducedMotion,
  showSpotlight = true,
  className = '',
  ariaLabel,
}: MascotAvatarProps) {
  const systemReducedMotion = usePrefersReducedMotion();
  const effectiveReducedMotion = Boolean(reducedMotion || systemReducedMotion);
  const resolvedId = resolveCharacterId(characterId);
  const entry = getCharacterEntry(resolvedId);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedId, preferSvg]);

  const shouldRender3dImage =
    !preferSvg && entry.assetMode === '3d-image' && Boolean(entry.imageSrc) && !imgFailed;
  const sizing = SIZE_MAP[size];
  const SvgComponent = entry.SvgComponent;
  const label = ariaLabel?.trim() || `${entry.name} — ${entry.role}`;

  const motionWrapperClass = effectiveReducedMotion
    ? ''
    : mood === 'celebrate'
      ? 'animate-bounce'
      : mood === 'thinking' || mood === 'wellness'
        ? 'animate-pulse'
        : 'transition-transform duration-300 hover:scale-105';

  const stageElement = (
    <div
      className={
        showSpotlight
          ? `relative flex aspect-square shrink-0 items-center justify-center rounded-full border bg-white/10 backdrop-blur-md shadow-[0_12px_28px_-12px_rgba(30,58,138,0.45)] ${MOOD_RING_CLASSES[mood]} ${sizing.stage}`
          : `relative flex aspect-square shrink-0 items-center justify-center rounded-full ${sizing.stage}`
      }
      role="img"
      aria-label={label}
      data-character-id={entry.id}
      data-character-mode={shouldRender3dImage ? '3d-image' : 'animated-svg'}
      data-character-mood={mood}
    >
      {showSpotlight && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-full bg-gradient-to-tr ${entry.accentGradient} blur-md opacity-80 dark:opacity-90 ${sizing.halo}`}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-white/75 dark:border-white/15 bg-gradient-to-b from-white/50 via-transparent to-blue-950/15 dark:from-white/10 dark:to-amber-400/10"
          />
        </>
      )}

      <div
        className={`relative z-10 aspect-square shrink-0 overflow-hidden rounded-full border border-white/90 dark:border-amber-300/35 bg-slate-100 dark:bg-slate-950 shadow-inner ${sizing.inner} ${motionWrapperClass}`}
      >
        {shouldRender3dImage && entry.imageSrc ? (
          <img
            src={entry.imageSrc}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <span aria-hidden="true" className="block h-full w-full">
            <SvgComponent
              mood={mood}
              reducedMotion={effectiveReducedMotion}
              className="h-full w-full"
            />
          </span>
        )}
      </div>

      {showSpotlight && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1/2 h-1.5 w-8 -translate-x-1/2 rounded-full bg-amber-400/60 dark:bg-amber-300/50 blur-[2px]"
        />
      )}
    </div>
  );

  if (!speechBubble) {
    return <div className={`inline-flex shrink-0 items-center justify-center ${className}`}>{stageElement}</div>;
  }

  return (
    <div className={`flex flex-col sm:inline-flex sm:flex-row items-center gap-3 max-w-full ${className}`}>
      {stageElement}
      <div
        className="relative max-w-xs rounded-2xl border border-blue-900/15 dark:border-amber-400/30 bg-white/95 dark:bg-slate-900/95 px-3.5 py-2.5 text-start shadow-md backdrop-blur-md"
        role="note"
      >
        {speechTitle && (
          <p className="text-xs font-extrabold tracking-tight text-blue-900 dark:text-amber-300">
            {speechTitle}
          </p>
        )}
        <p className="text-xs sm:text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-100">
          {speechBubble}
        </p>
      </div>
    </div>
  );
}
