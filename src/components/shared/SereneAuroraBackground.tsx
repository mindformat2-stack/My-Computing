import type { CSSProperties } from 'react';

interface FloatingMote {
  id: string;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftX: string;
  peakOpacity: number;
  kind: 'gold-bokeh' | 'blue-bokeh' | 'gold-sparkle';
}

const FLOATING_MOTES: readonly FloatingMote[] = [
  { id: 'm1', leftPct: 6, sizePx: 7, durationSec: 22, delaySec: -4, driftX: '18px', peakOpacity: 0.55, kind: 'gold-bokeh' },
  { id: 'm2', leftPct: 12, sizePx: 11, durationSec: 27, delaySec: -14, driftX: '-14px', peakOpacity: 0.42, kind: 'gold-sparkle' },
  { id: 'm3', leftPct: 18, sizePx: 6, durationSec: 24, delaySec: -9, driftX: '12px', peakOpacity: 0.48, kind: 'blue-bokeh' },
  { id: 'm4', leftPct: 24, sizePx: 9, durationSec: 30, delaySec: -21, driftX: '-20px', peakOpacity: 0.46, kind: 'gold-bokeh' },
  { id: 'm5', leftPct: 30, sizePx: 12, durationSec: 25, delaySec: -2, driftX: '16px', peakOpacity: 0.45, kind: 'gold-sparkle' },
  { id: 'm6', leftPct: 36, sizePx: 7, durationSec: 28, delaySec: -17, driftX: '-12px', peakOpacity: 0.4, kind: 'blue-bokeh' },
  { id: 'm7', leftPct: 42, sizePx: 8, durationSec: 21, delaySec: -7, driftX: '22px', peakOpacity: 0.5, kind: 'gold-bokeh' },
  { id: 'm8', leftPct: 48, sizePx: 6, durationSec: 26, delaySec: -19, driftX: '-16px', peakOpacity: 0.42, kind: 'blue-bokeh' },
  { id: 'm9', leftPct: 54, sizePx: 11, durationSec: 29, delaySec: -11, driftX: '14px', peakOpacity: 0.48, kind: 'gold-sparkle' },
  { id: 'm10', leftPct: 60, sizePx: 8, durationSec: 23, delaySec: -3, driftX: '-18px', peakOpacity: 0.46, kind: 'gold-bokeh' },
  { id: 'm11', leftPct: 66, sizePx: 6, durationSec: 31, delaySec: -24, driftX: '15px', peakOpacity: 0.44, kind: 'blue-bokeh' },
  { id: 'm12', leftPct: 72, sizePx: 10, durationSec: 24, delaySec: -13, driftX: '-15px', peakOpacity: 0.5, kind: 'gold-bokeh' },
  { id: 'm13', leftPct: 78, sizePx: 12, durationSec: 27, delaySec: -6, driftX: '19px', peakOpacity: 0.46, kind: 'gold-sparkle' },
  { id: 'm14', leftPct: 84, sizePx: 7, durationSec: 20, delaySec: -16, driftX: '-12px', peakOpacity: 0.44, kind: 'blue-bokeh' },
  { id: 'm15', leftPct: 89, sizePx: 9, durationSec: 28, delaySec: -10, driftX: '14px', peakOpacity: 0.5, kind: 'gold-bokeh' },
  { id: 'm16', leftPct: 94, sizePx: 11, durationSec: 26, delaySec: -20, driftX: '-17px', peakOpacity: 0.44, kind: 'gold-sparkle' },
  { id: 'm17', leftPct: 27, sizePx: 5, durationSec: 19, delaySec: -12, driftX: '10px', peakOpacity: 0.45, kind: 'blue-bokeh' },
  { id: 'm18', leftPct: 69, sizePx: 6, durationSec: 25, delaySec: -18, driftX: '-11px', peakOpacity: 0.52, kind: 'gold-bokeh' },
];

interface SereneAuroraBackgroundProps {
  reducedMotion?: boolean;
  highContrast?: boolean;
}

/**
 * Global "Serene Aurora & Golden Sparkles" ambient background for MyComputing.
 * Strictly light-themed in Royal Blue & Warm Luminous Gold, GPU-composited at 60fps,
 * non-interactive (-z-10, pointer-events-none), and respects reduced-motion & high-contrast.
 */
export function SereneAuroraBackground({
  reducedMotion = false,
  highContrast = false,
}: SereneAuroraBackgroundProps) {
  if (highContrast) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-white no-print"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      data-aurora-reduced={reducedMotion ? 'true' : undefined}
      className="serene-aurora-bg fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none no-print"
    >
      {/* Base Canvas: Bright, serene #F8FAFC blending subtly into pure #FFFFFF */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(155deg, #F8FAFC 0%, #FFFFFF 46%, #F8FAFC 100%)',
        }}
      />

      {/* Layer 1: Relaxing Ambient Flow — 4 ultra-soft Royal Blue, Gold & Sky Blue organic orbs */}
      <div
        className="serene-orb serene-orb-1 absolute -top-[18%] -left-[12%] h-[64vmax] w-[64vmax] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 42% 42%, rgba(29, 78, 216, 0.115) 0%, rgba(30, 58, 138, 0.055) 38%, rgba(29, 78, 216, 0) 70%)',
        }}
      />

      <div
        className="serene-orb serene-orb-2 absolute -top-[14%] -right-[14%] h-[60vmax] w-[60vmax] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 52% 46%, rgba(217, 119, 6, 0.095) 0%, rgba(245, 158, 11, 0.05) 36%, rgba(197, 155, 39, 0) 70%)',
        }}
      />

      <div
        className="serene-orb serene-orb-3 absolute -bottom-[22%] left-[12%] h-[58vmax] w-[58vmax] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 48% 52%, rgba(147, 197, 253, 0.11) 0%, rgba(29, 78, 216, 0.045) 42%, rgba(147, 197, 253, 0) 72%)',
        }}
      />

      <div
        className="serene-orb serene-orb-4 absolute -bottom-[18%] -right-[10%] h-[56vmax] w-[56vmax] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(197, 155, 39, 0.10) 0%, rgba(245, 158, 11, 0.045) 40%, rgba(217, 119, 6, 0) 70%)',
        }}
      />

      {/* Layer 2: Joyful Floating Motes — 18 delicate golden & royal-blue bokeh sparkles */}
      {!reducedMotion && (
        <div className="serene-motes-layer absolute inset-0 overflow-hidden">
          {FLOATING_MOTES.map((mote) => {
            const isGold = mote.kind === 'gold-bokeh' || mote.kind === 'gold-sparkle';
            return (
              <span
                key={mote.id}
                className="serene-mote absolute bottom-[-24px]"
                style={
                  {
                    left: `${mote.leftPct}%`,
                    width: `${mote.sizePx}px`,
                    height: `${mote.sizePx}px`,
                    animationDuration: `${mote.durationSec}s`,
                    animationDelay: `${mote.delaySec}s`,
                    '--mote-drift-x': mote.driftX,
                    '--mote-peak-opacity': mote.peakOpacity,
                  } as CSSProperties
                }
              >
                {mote.kind === 'gold-sparkle' ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-full w-full"
                    style={{
                      filter: 'drop-shadow(0 0 4px rgba(245, 158, 11, 0.45))',
                    }}
                  >
                    <path
                      d="M12 1.5 L14.4 9.6 L22.5 12 L14.4 14.4 L12 22.5 L9.6 14.4 L1.5 12 L9.6 9.6 Z"
                      fill="rgba(217, 119, 6, 0.72)"
                    />
                  </svg>
                ) : (
                  <span
                    className="block h-full w-full rounded-full"
                    style={{
                      background: isGold
                        ? 'radial-gradient(circle, rgba(245, 158, 11, 0.85) 0%, rgba(197, 155, 39, 0.35) 55%, rgba(245, 158, 11, 0) 100%)'
                        : 'radial-gradient(circle, rgba(29, 78, 216, 0.75) 0%, rgba(147, 197, 253, 0.4) 55%, rgba(147, 197, 253, 0) 100%)',
                    }}
                  />
                )}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
