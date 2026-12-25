import { FourStrandBar, LogicPrismLogo, SCHOOL_INFO } from './SchoolBrandMark';

export type HouseLoaderStrand = 'cobalt' | 'vermilion' | 'emerald' | 'marigold';

interface HouseStyleLoaderProps {
  title?: string;
  subtitle?: string;
  badge?: string;
  variant?: 'fullscreen' | 'section' | 'compact';
  strand?: HouseLoaderStrand;
  reducedMotion?: boolean;
  className?: string;
}

const STRAND_FRAME_CLASS: Record<HouseLoaderStrand, string> = {
  cobalt: 'house-placeholder-cobalt',
  vermilion: 'house-placeholder-vermilion',
  emerald: 'house-placeholder-emerald',
  marigold: 'house-placeholder-marigold',
};

const STRAND_BADGE_COLOR: Record<HouseLoaderStrand, string> = {
  cobalt: 'text-[#1E3A8A]',
  vermilion: 'text-[#9A3412]',
  emerald: 'text-[#065F46]',
  marigold: 'text-[#92400E]',
};

/**
 * Official MyComputing animated website-logo waiting loader.
 * Forces Daylight Atelier House Style (Bricolage Grotesque, Plus Jakarta Sans,
 * IBM Plex Mono, warm #F7F6F2 ground, 4-strand accent palette, thick strand frame).
 */
export function HouseStyleLoader({
  title = 'Loading MyComputing…',
  subtitle = 'Preparing your lessons, tools, and learning pathway.',
  badge = `${SCHOOL_INFO.platformName} · ${SCHOOL_INFO.tagline}`,
  variant = 'section',
  strand = 'cobalt',
  reducedMotion = false,
  className = '',
}: HouseStyleLoaderProps) {
  const isCompact = variant === 'compact';
  const isFullscreen = variant === 'fullscreen';
  const animate = !reducedMotion;

  const orbitSizeClass = isCompact ? 'h-20 w-20' : isFullscreen ? 'h-32 w-32 sm:h-36 sm:w-36' : 'h-28 w-28';
  const medallionInsetClass = isCompact ? 'inset-[5px]' : 'inset-[7px]';
  const logoSize = isCompact ? 'sm' : isFullscreen ? 'lg' : 'md';

  const content = (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`house-placeholder-frame ${
        isCompact ? 'liquid-glass' : 'liquid-glass-pro'
      } ${STRAND_FRAME_CLASS[strand]} relative w-full overflow-hidden text-center ${
        isCompact ? 'p-5 sm:p-6' : 'p-6 sm:p-10'
      } ${isFullscreen ? 'max-w-lg mx-auto' : ''} ${className}`}
    >
      {/* Top 4-strand house bar */}
      <div className="relative z-10 mb-4 flex justify-center">
        <FourStrandBar className={isCompact ? 'w-20' : 'w-32'} heightClass="h-[3.5px]" />
      </div>

      {/* Animated Website Logo Stage */}
      <div className="relative z-10 mx-auto flex items-center justify-center my-2 sm:my-3">
        {/* Soft house-tinted radial aura */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full blur-2xl opacity-55 ${
            isCompact ? 'h-24 w-24' : 'h-40 w-40'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(37,84,212,0.38) 0%, rgba(15,139,109,0.24) 48%, rgba(217,138,22,0.12) 75%, transparent 100%)',
          }}
        />

        <div className={`relative flex items-center justify-center ${orbitSizeClass}`}>
          {/* Outer rotating 4-colour house conic halo */}
          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full p-[3.5px] ${
              animate ? 'mc-loader-orbit' : ''
            }`}
            style={{
              background: animate
                ? undefined
                : 'conic-gradient(#2554D4, #E04E32, #0F8B6D, #D98A16, #2554D4)',
            }}
          >
            <div className="h-full w-full rounded-full bg-[#F7F6F2]" />
          </div>

          {/* Counter-rotating precision orbit with 4 house-colour beacons */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-2.5 rounded-full border border-dashed border-[#111827]/20 ${
              animate ? 'mc-loader-orbit-reverse' : ''
            }`}
          >
            <span className="absolute -top-1 left-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-[#2554D4] shadow-[0_0_8px_rgba(37,84,212,0.75)]" />
            <span className="absolute top-1/2 -right-1 -translate-y-1/2 h-2 w-2 rounded-full bg-[#E04E32] shadow-[0_0_8px_rgba(224,78,50,0.75)]" />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-[#0F8B6D] shadow-[0_0_8px_rgba(15,139,109,0.75)]" />
            <span className="absolute top-1/2 -left-1 -translate-y-1/2 h-2 w-2 rounded-full bg-[#D98A16] shadow-[0_0_8px_rgba(217,138,22,0.75)]" />
          </div>

          {/* Levitating Ceramic Logo Medallion + Specular Sheen Sweep */}
          <div
            className={`absolute ${medallionInsetClass} flex items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white ${
              animate ? 'mc-loader-medallion' : 'shadow-md'
            }`}
          >
            <LogicPrismLogo
              variant="emblem"
              size={logoSize}
              className="relative z-10 h-[76%] w-[76%] drop-shadow-xs"
            />
            {animate && (
              <span
                aria-hidden="true"
                className="mc-loader-sheen pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2"
              />
            )}
          </div>
        </div>
      </div>

      {/* House-Style Editorial Copy */}
      <div className="relative z-10 mt-5 space-y-1.5">
        <p
          className={`font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] ${STRAND_BADGE_COLOR[strand]}`}
        >
          {badge}
        </p>
        <h2
          className={`font-display font-extrabold tracking-tight text-[#111827] ${
            isCompact ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="mx-auto max-w-md font-sans text-xs sm:text-sm font-medium leading-relaxed text-[#475467]">
            {subtitle}
          </p>
        )}
      </div>

      {/* 4-Strand Animated Progress Wave */}
      <div aria-hidden="true" className="mt-5 flex items-center justify-center gap-1.5">
        {(['#2554D4', '#E04E32', '#0F8B6D', '#D98A16'] as const).map((color, idx) => (
          <span
            key={color}
            className={`h-3 w-3 rounded-full ${animate ? 'mc-loader-strand-dot' : ''}`}
            style={{
              backgroundColor: color,
              animationDelay: `${idx * 0.14}s`,
            }}
          />
        ))}
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="min-h-screen atelier-canvas bg-[#F7F6F2] flex items-center justify-center p-5 sm:p-8">
        {content}
      </div>
    );
  }

  return content;
}
