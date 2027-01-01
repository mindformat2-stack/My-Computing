import type { CSSProperties } from 'react';
import { useColorMode } from '../../utils/colorMode';

interface FloatingFacet {
  id: string;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftX: string;
  peakOpacity: number;
  color: string;
  borderColor: string;
  kind: 'facet' | 'sparkle' | 'orb';
}

const PRISM_FACETS: readonly FloatingFacet[] = [
  { id: 'f1', leftPct: 6, sizePx: 26, durationSec: 26, delaySec: -4, driftX: '28px', peakOpacity: 0.42, color: 'rgba(37,84,212,0.14)', borderColor: 'rgba(37,84,212,0.34)', kind: 'facet' },
  { id: 'f2', leftPct: 16, sizePx: 12, durationSec: 21, delaySec: -12, driftX: '-22px', peakOpacity: 0.56, color: 'rgba(217,138,22,0.72)', borderColor: 'transparent', kind: 'sparkle' },
  { id: 'f3', leftPct: 26, sizePx: 34, durationSec: 31, delaySec: -19, driftX: '34px', peakOpacity: 0.36, color: 'rgba(15,139,109,0.13)', borderColor: 'rgba(15,139,109,0.32)', kind: 'facet' },
  { id: 'f4', leftPct: 37, sizePx: 10, durationSec: 24, delaySec: -7, driftX: '-24px', peakOpacity: 0.5, color: 'rgba(37,84,212,0.45)', borderColor: 'transparent', kind: 'orb' },
  { id: 'f5', leftPct: 48, sizePx: 22, durationSec: 28, delaySec: -15, driftX: '26px', peakOpacity: 0.4, color: 'rgba(224,78,50,0.13)', borderColor: 'rgba(224,78,50,0.28)', kind: 'facet' },
  { id: 'f6', leftPct: 58, sizePx: 13, durationSec: 22, delaySec: -3, driftX: '-20px', peakOpacity: 0.55, color: 'rgba(217,138,22,0.72)', borderColor: 'transparent', kind: 'sparkle' },
  { id: 'f7', leftPct: 68, sizePx: 30, durationSec: 30, delaySec: -22, driftX: '30px', peakOpacity: 0.38, color: 'rgba(37,84,212,0.14)', borderColor: 'rgba(37,84,212,0.32)', kind: 'facet' },
  { id: 'f8', leftPct: 79, sizePx: 11, durationSec: 23, delaySec: -10, driftX: '-28px', peakOpacity: 0.52, color: 'rgba(15,139,109,0.52)', borderColor: 'transparent', kind: 'orb' },
  { id: 'f9', leftPct: 89, sizePx: 24, durationSec: 27, delaySec: -17, driftX: '20px', peakOpacity: 0.42, color: 'rgba(217,138,22,0.15)', borderColor: 'rgba(217,138,22,0.34)', kind: 'facet' },
  { id: 'f10', leftPct: 95, sizePx: 12, durationSec: 25, delaySec: -6, driftX: '-18px', peakOpacity: 0.48, color: 'rgba(224,78,50,0.55)', borderColor: 'transparent', kind: 'sparkle' },
];

interface SereneAuroraBackgroundProps {
  reducedMotion?: boolean;
  highContrast?: boolean;
  hideGrid?: boolean;
}

/**
 * Adaptive Daylight Atelier / Midnight Obsidian Glass ambient aurora backdrop.
 * GPU-composited and strictly non-interactive.
 */
export function SereneAuroraBackground({
  reducedMotion = false,
  highContrast = false,
  hideGrid = false,
}: SereneAuroraBackgroundProps) {
  const { isDark } = useColorMode();

  if (highContrast) {
    return (
      <div
        aria-hidden="true"
        className={`fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none no-print ${
          isDark ? 'bg-arcade-stage' : 'bg-white'
        }`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      data-aurora-reduced={reducedMotion ? 'true' : undefined}
      className="serene-aurora-bg fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none no-print"
    >
      {/* Adaptive Base Gradient (Daylight Atelier / Midnight Obsidian) */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? 'linear-gradient(145deg, #060B18 0%, #0A1328 38%, #090F1E 68%, #071A1D 100%)'
            : 'linear-gradient(145deg, #F7F6F2 0%, #EEF4FF 34%, #FFFFFF 64%, #F2FAF7 100%)',
        }}
      />

      {/* Layer 1: Living 4-Strand Chromatic Mesh Clouds */}
      <div
        className="serene-orb serene-orb-1 absolute -top-[20%] -left-[12%] h-[68vmax] w-[68vmax] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 42% 40%, rgba(56, 114, 255, 0.24) 0%, rgba(37, 84, 212, 0.1) 40%, rgba(37, 84, 212, 0) 70%)'
            : 'radial-gradient(circle at 42% 40%, rgba(37, 84, 212, 0.24) 0%, rgba(37, 84, 212, 0.1) 38%, rgba(37, 84, 212, 0) 70%)',
        }}
      />
      <div
        className="serene-orb serene-orb-2 absolute -top-[16%] -right-[14%] h-[64vmax] w-[64vmax] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 52% 46%, rgba(224, 78, 50, 0.16) 0%, rgba(217, 138, 22, 0.11) 40%, rgba(224, 78, 50, 0) 70%)'
            : 'radial-gradient(circle at 52% 46%, rgba(224, 78, 50, 0.18) 0%, rgba(217, 138, 22, 0.12) 38%, rgba(224, 78, 50, 0) 70%)',
        }}
      />
      <div
        className="serene-orb serene-orb-3 absolute -bottom-[24%] left-[10%] h-[62vmax] w-[62vmax] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 48% 52%, rgba(15, 139, 109, 0.22) 0%, rgba(37, 84, 212, 0.1) 42%, rgba(15, 139, 109, 0) 72%)'
            : 'radial-gradient(circle at 48% 52%, rgba(15, 139, 109, 0.2) 0%, rgba(37, 84, 212, 0.1) 42%, rgba(15, 139, 109, 0) 72%)',
        }}
      />
      <div
        className="serene-orb serene-orb-4 absolute -bottom-[20%] -right-[10%] h-[60vmax] w-[60vmax] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 50% 50%, rgba(217, 138, 22, 0.16) 0%, rgba(15, 139, 109, 0.1) 42%, rgba(217, 138, 22, 0) 70%)'
            : 'radial-gradient(circle at 50% 50%, rgba(217, 138, 22, 0.2) 0%, rgba(15, 139, 109, 0.1) 42%, rgba(217, 138, 22, 0) 70%)',
        }}
      />

      {/* Layer 2: Sweeping Translucent Prism Silk Light Ribbons */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className={`absolute inset-0 h-full w-full ${isDark ? 'opacity-45' : 'opacity-75'}`}
      >
        <defs>
          <linearGradient id="silkRibbonA" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2554D4" stopOpacity="0" />
            <stop offset="32%" stopColor="#2554D4" stopOpacity="0.16" />
            <stop offset="68%" stopColor="#0F8B6D" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0F8B6D" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="silkRibbonB" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E04E32" stopOpacity="0" />
            <stop offset="35%" stopColor="#E04E32" stopOpacity="0.12" />
            <stop offset="68%" stopColor="#D98A16" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#D98A16" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          className={reducedMotion ? '' : 'prism-silk-ribbon-a'}
          d="M-120,250 C240,90 540,420 920,210 C1210,50 1420,290 1600,190 L1600,460 C1340,560 1120,310 820,470 C480,650 180,350 -120,510 Z"
          fill="url(#silkRibbonA)"
        />
        <path
          className={reducedMotion ? '' : 'prism-silk-ribbon-b'}
          d="M-100,680 C220,490 520,810 890,590 C1180,410 1390,640 1580,520 L1580,780 C1290,890 1060,670 760,810 C420,960 160,720 -100,860 Z"
          fill="url(#silkRibbonB)"
        />
      </svg>

      {/* Layer 3: Subtle Holographic Circuit-Grid Texture (reduced-motion safe) */}
      {!hideGrid && (
        <div
          className={`absolute inset-0 ${isDark ? 'opacity-[0.55]' : 'opacity-[0.42]'}`}
          style={{
            backgroundImage: isDark
              ? 'linear-gradient(to right, rgba(30,58,138,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,58,138,0.22) 1px, transparent 1px), radial-gradient(circle at 21px 21px, rgba(245,158,11,0.24) 1px, transparent 1.6px)'
              : 'linear-gradient(to right, rgba(30,58,138,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,58,138,0.05) 1px, transparent 1px), radial-gradient(circle at 21px 21px, rgba(245,158,11,0.16) 1px, transparent 1.5px)',
            backgroundSize: '42px 42px',
            maskImage:
              'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.26) 75%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.26) 75%, transparent 100%)',
          }}
        />
      )}

      {/* Layer 4: Drifting Translucent Glass Prism Facets & Shimmer Motes */}
      {!reducedMotion && (
        <div className="serene-motes-layer absolute inset-0 overflow-hidden">
          {PRISM_FACETS.map((item) => (
            <span
              key={item.id}
              className={`serene-mote absolute bottom-[-48px] ${
                item.kind === 'facet' ? 'prism-facet-float' : ''
              }`}
              style={
                {
                  left: `${item.leftPct}%`,
                  width: `${item.sizePx}px`,
                  height: `${item.sizePx}px`,
                  animationDuration: `${item.durationSec}s`,
                  animationDelay: `${item.delaySec}s`,
                  '--mote-drift-x': item.driftX,
                  '--mote-peak-opacity': item.peakOpacity,
                } as CSSProperties
              }
            >
              {item.kind === 'facet' ? (
                <span
                  className="block h-full w-full rounded-[22%] rotate-45 backdrop-blur-[2px]"
                  style={{
                    background: `linear-gradient(135deg, rgba(255,255,255,0.58) 0%, ${item.color} 100%)`,
                    border: `1.5px solid ${item.borderColor}`,
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85), 0 6px 18px rgba(17,24,39,0.06)',
                  }}
                />
              ) : item.kind === 'sparkle' ? (
                <svg
                  viewBox="0 0 24 24"
                  className="h-full w-full"
                  style={{ filter: 'drop-shadow(0 0 6px rgba(217, 138, 22, 0.5))' }}
                >
                  <path
                    d="M12 1.5 L14.4 9.6 L22.5 12 L14.4 14.4 L12 22.5 L9.6 14.4 L1.5 12 L9.6 9.6 Z"
                    fill={item.color}
                  />
                </svg>
              ) : (
                <span
                  className="block h-full w-full rounded-full"
                  style={{
                    background: `radial-gradient(circle, ${item.color} 0%, transparent 72%)`,
                  }}
                />
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
