import { useId } from 'react';
import { SCHOOL_INFO } from './SchoolBrandMark';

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

const NEWTON_TREE_CORE_URL = '/assets/house-style/01-logos-and-lockups/newton-tree-core.png';

/**
 * Pure Official MyComputing Logic Prism Loading Icon.
 * Renders ONLY the 5-section website logo with zero extra rings, borders, dots, or bars.
 * Clockwise Prismatic Bloom & Glass Reflection animates the 4 outer strand petals
 * while keeping the central Newton Tree & Apple core calm and anchored.
 */
export function HouseStyleLoader({
  title = 'Loading MyComputing…',
  variant = 'section',
  reducedMotion = false,
  className = '',
}: HouseStyleLoaderProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isCompact = variant === 'compact';
  const isFullscreen = variant === 'fullscreen';
  const animate = !reducedMotion;

  const sizeClass = isCompact
    ? 'h-16 w-16 sm:h-20 sm:w-20'
    : isFullscreen
      ? 'h-32 w-32 sm:h-36 sm:w-36'
      : 'h-24 w-24 sm:h-28 sm:w-28';

  const coreClipId = `mc-core-${uid}`;
  const tlClipId = `mc-petal-tl-${uid}`;
  const trClipId = `mc-petal-tr-${uid}`;
  const brClipId = `mc-petal-br-${uid}`;
  const blClipId = `mc-petal-bl-${uid}`;
  const sheenGradId = `mc-sheen-${uid}`;

  const logoSvg = (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={`${title} — ${SCHOOL_INFO.platformName}`}
      className={`${sizeClass} overflow-visible select-none ${
        animate ? 'mc-prism-loader-svg' : ''
      } ${className}`}
    >
      <defs>
        <clipPath id={coreClipId}>
          <rect x="85" y="85" width="70" height="70" rx="17" />
        </clipPath>
        <clipPath id={tlClipId}>
          <path d="M32 50 C32 40.0589 40.0589 32 50 32 H104 C108.418 32 112 35.5817 112 40 V84 C112 99.464 99.464 112 84 112 H40 C35.5817 112 32 108.418 32 104 V50 Z" />
        </clipPath>
        <clipPath id={trClipId}>
          <path d="M128 40 C128 35.5817 131.582 32 136 32 H190 C199.941 32 208 40.0589 208 50 V104 C208 108.418 204.418 112 200 112 H156 C140.536 112 128 99.464 128 84 V40 Z" />
        </clipPath>
        <clipPath id={brClipId}>
          <path d="M128 156 C128 140.536 140.536 128 156 128 H200 C204.418 128 208 131.582 208 136 V190 C208 199.941 199.941 208 190 208 H136 C131.582 208 128 204.418 128 200 V156 Z" />
        </clipPath>
        <clipPath id={blClipId}>
          <path d="M32 136 C32 131.582 35.5817 128 40 128 H84 C99.464 128 112 140.536 112 156 V200 C112 204.418 108.418 208 104 208 H50 C40.0589 208 32 199.941 32 190 V136 Z" />
        </clipPath>
        <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Original 4 Brass Compass Pins */}
      <g stroke="#B8893A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M120 28 V68" />
        <path d="M120 172 V212" />
        <path d="M28 120 H68" />
        <path d="M172 120 H212" />
        <circle cx="120" cy="28" r="3.2" fill="#B8893A" />
        <circle cx="120" cy="212" r="3.2" fill="#B8893A" />
        <circle cx="28" cy="120" r="3.2" fill="#B8893A" />
        <circle cx="212" cy="120" r="3.2" fill="#B8893A" />
      </g>

      {/* Outer Section 1 (Top-Left Cobalt — Networks & Systems) */}
      <g className={animate ? 'mc-prism-petal mc-prism-petal-tl' : ''}>
        <path
          d="M32 50 C32 40.0589 40.0589 32 50 32 H104 C108.418 32 112 35.5817 112 40 V84 C112 99.464 99.464 112 84 112 H40 C35.5817 112 32 108.418 32 104 V50 Z"
          fill="#2554D4"
        />
        <path
          d="M54 73 L71 54 L88 63"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="54" cy="73" r="4.3" fill="#FFFFFF" />
        <circle cx="71" cy="54" r="4.3" fill="#FFFFFF" />
        <circle cx="88" cy="63" r="4.3" fill="#FFFFFF" />
        {animate && (
          <g clipPath={`url(#${tlClipId})`}>
            <rect
              className="mc-prism-sheen mc-prism-sheen-tl"
              x="18"
              y="10"
              width="34"
              height="128"
              fill={`url(#${sheenGradId})`}
            />
          </g>
        )}
      </g>

      {/* Outer Section 2 (Top-Right Vermilion — Creating Media) */}
      <g className={animate ? 'mc-prism-petal mc-prism-petal-tr' : ''}>
        <path
          d="M128 40 C128 35.5817 131.582 32 136 32 H190 C199.941 32 208 40.0589 208 50 V104 C208 108.418 204.418 112 200 112 H156 C140.536 112 128 99.464 128 84 V40 Z"
          fill="#E04E32"
        />
        <rect x="153" y="49" width="34" height="26" rx="5" stroke="#FFFFFF" strokeWidth="2.6" />
        <polygon points="166,56 177,62 166,68" fill="#FFFFFF" />
        {animate && (
          <g clipPath={`url(#${trClipId})`}>
            <rect
              className="mc-prism-sheen mc-prism-sheen-tr"
              x="114"
              y="10"
              width="34"
              height="128"
              fill={`url(#${sheenGradId})`}
            />
          </g>
        )}
      </g>

      {/* Outer Section 3 (Bottom-Right Marigold — Data & Information) */}
      <g className={animate ? 'mc-prism-petal mc-prism-petal-br' : ''}>
        <path
          d="M128 156 C128 140.536 140.536 128 156 128 H200 C204.418 128 208 131.582 208 136 V190 C208 199.941 199.941 208 190 208 H136 C131.582 208 128 204.418 128 200 V156 Z"
          fill="#D98A16"
        />
        <rect x="155" y="175" width="7" height="14" rx="2" fill="#FFFFFF" />
        <rect x="168" y="163" width="7" height="26" rx="2" fill="#FFFFFF" />
        <rect x="181" y="169" width="7" height="20" rx="2" fill="#FFFFFF" />
        {animate && (
          <g clipPath={`url(#${brClipId})`}>
            <rect
              className="mc-prism-sheen mc-prism-sheen-br"
              x="114"
              y="106"
              width="34"
              height="128"
              fill={`url(#${sheenGradId})`}
            />
          </g>
        )}
      </g>

      {/* Outer Section 4 (Bottom-Left Emerald — Programming & Code) */}
      <g className={animate ? 'mc-prism-petal mc-prism-petal-bl' : ''}>
        <path
          d="M32 136 C32 131.582 35.5817 128 40 128 H84 C99.464 128 112 140.536 112 156 V200 C112 204.418 108.418 208 104 208 H50 C40.0589 208 32 199.941 32 190 V136 Z"
          fill="#0F8B6D"
        />
        <path
          d="M60 165 L50 175 L60 185"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M80 165 L90 175 L80 185"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="70" cy="175" r="3.4" fill="#FFFFFF" />
        {animate && (
          <g clipPath={`url(#${blClipId})`}>
            <rect
              className="mc-prism-sheen mc-prism-sheen-bl"
              x="18"
              y="106"
              width="34"
              height="128"
              fill={`url(#${sheenGradId})`}
            />
          </g>
        )}
      </g>

      {/* Center 5th Section: Calm Anchored Newton Tree & Apple Core */}
      <g>
        <rect
          x="82"
          y="82"
          width="76"
          height="76"
          rx="20"
          fill="#FFFFFF"
          stroke="#111827"
          strokeWidth="3"
        />
        <g clipPath={`url(#${coreClipId})`}>
          <rect x="85" y="85" width="70" height="70" fill="#FFFFFF" />
          <image
            href={NEWTON_TREE_CORE_URL}
            x="88"
            y="89"
            width="64"
            height="65"
            preserveAspectRatio="xMidYMid meet"
          />
        </g>
      </g>
    </svg>
  );

  if (isFullscreen) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#F7F6F2] p-6">
        {logoSvg}
      </div>
    );
  }

  return (
    <div
      className={`w-full flex items-center justify-center ${
        isCompact ? 'py-4' : 'py-10 sm:py-14'
      }`}
    >
      {logoSvg}
    </div>
  );
}
