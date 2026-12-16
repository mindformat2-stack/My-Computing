import { type MouseEvent, useState } from 'react';
import type { MagicalBird } from '../../types/afl';
import {
  AAA_BIRD_ART_BY_RARITY,
  AAA_EGG_ART,
  PALETTE_3D_FILTER,
  RARITY_CINEMATIC,
} from '../../utils/aaaGameAssets';

interface ProceduralBirdSvgProps {
  bird: MagicalBird;
  size?: number;
  celebrate?: boolean;
  interactive3d?: boolean;
  className?: string;
}

/**
 * AAA 3D Magical Bird Showcase Renderer.
 * Displays studio-lit 3D game character renders with rarity aura rings,
 * species colorway grading, and subtle 3D perspective tilt on hover.
 */
export function ProceduralBirdSvg({
  bird,
  size = 128,
  celebrate = false,
  interactive3d = false,
  className = '',
}: ProceduralBirdSvgProps) {
  const [imgError, setImgError] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const artSrc = AAA_BIRD_ART_BY_RARITY[bird.rarity];
  const cinematic = RARITY_CINEMATIC[bird.rarity];
  const colorFilter = PALETTE_3D_FILTER[bird.paletteId] ?? 'none';

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!interactive3d) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 16,
      ry: (x - 0.5) * 16,
      gx: x * 100,
      gy: y * 100,
    });
  };

  const handleMouseLeave = () => {
    if (!interactive3d) return;
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        width: size,
        height: size,
        perspective: '900px',
      }}
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${
        celebrate ? 'animate-bird-hop' : ''
      } ${className}`}
    >
      {/* Animated Rarity Outer Energy Halo */}
      {(bird.rarity === 'legendary' || bird.rarity === 'super-rare' || bird.rarity === 'rare') && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-2 rounded-3xl blur-md ${
            bird.rarity === 'legendary' ? 'animate-legendary-aura opacity-90' : 'opacity-65'
          }`}
          style={{
            background: `radial-gradient(circle, ${cinematic.primaryHex}AA 0%, ${cinematic.secondaryHex}55 55%, transparent 78%)`,
          }}
        />
      )}

      {/* Metallic-Beveled 3D Showcase Frame */}
      <div
        style={{
          transform: interactive3d
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : undefined,
          transition: 'transform 160ms ease-out',
        }}
        className={`relative h-full w-full overflow-hidden rounded-2xl bg-slate-950 ${cinematic.frameRingClass}`}
      >
        {!imgError ? (
          <img
            src={artSrc}
            alt={`${bird.name} — ${cinematic.label} Magical Bird`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            style={{ filter: colorFilter }}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${cinematic.bannerGradient} p-2 text-center text-xs font-extrabold text-white`}
          >
            {bird.name}
          </div>
        )}

        {/* Dynamic Specular Light Sheen Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: interactive3d
              ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.28) 0%, transparent 55%)`
              : 'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, transparent 42%, rgba(0,0,0,0.25) 100%)',
          }}
        />

        {/* Subtle Legendary Celestial Ring Glint */}
        {bird.rarity === 'legendary' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-inset ring-amber-200/75"
          />
        )}
      </div>
    </div>
  );
}

interface MagicalEggSvgProps {
  stage: 0 | 1 | 2 | 3 | 4;
  wobbleNonce?: number;
  size?: number;
  className?: string;
}

/**
 * AAA 3D Crystalline Magical Egg Renderer.
 * Renders the studio-lit 3D rune egg with progressive luminous crack fissures
 * and intensifying core light across Stages 0 to 4.
 */
export function MagicalEggSvg({
  stage,
  wobbleNonce = 0,
  size = 152,
  className = '',
}: MagicalEggSvgProps) {
  const [imgError, setImgError] = useState(false);

  const stageGlow =
    stage === 4
      ? '0 0 46px rgba(250, 204, 21, 0.9), 0 0 18px rgba(56, 189, 248, 0.7)'
      : stage === 3
        ? '0 0 34px rgba(245, 158, 11, 0.72)'
        : stage === 2
          ? '0 0 26px rgba(56, 189, 248, 0.62)'
          : stage === 1
            ? '0 0 18px rgba(96, 165, 250, 0.45)'
            : '0 0 14px rgba(59, 130, 246, 0.35)';

  return (
    <div
      key={wobbleNonce}
      style={{ width: size, height: size }}
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${
        stage >= 3 ? 'animate-egg-intense' : wobbleNonce > 0 ? 'animate-egg-wobble' : 'animate-gentle-float'
      } ${className}`}
    >
      {/* Dynamic Stage Aura Behind 3D Egg */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-3 rounded-full blur-xl transition-opacity duration-300 ${
          stage >= 3 ? 'animate-legendary-aura opacity-95' : stage >= 1 ? 'opacity-70' : 'opacity-40'
        }`}
        style={{
          background:
            stage >= 3
              ? 'radial-gradient(circle, rgba(250,204,21,0.85) 0%, rgba(56,189,248,0.45) 55%, transparent 75%)'
              : 'radial-gradient(circle, rgba(56,189,248,0.6) 0%, rgba(37,84,212,0.35) 55%, transparent 75%)',
        }}
      />

      {/* Circular Beveled 3D Egg Portal */}
      <div
        style={{ boxShadow: stageGlow }}
        className={`relative h-full w-full overflow-hidden rounded-full border-[3px] bg-slate-950 transition-all duration-300 ${
          stage === 4
            ? 'border-amber-300'
            : stage >= 2
              ? 'border-sky-300'
              : 'border-indigo-400/75'
        }`}
      >
        {!imgError ? (
          <img
            src={AAA_EGG_ART}
            alt={`Magical Egg at Stage ${stage}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover transition-all duration-300 ${
              stage === 4
                ? 'scale-110 brightness-125 contrast-110'
                : stage === 3
                  ? 'scale-105 brightness-115'
                  : 'scale-105'
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-blue-900 to-slate-950 text-xs font-extrabold text-amber-300">
            Stage {stage} Egg
          </div>
        )}

        {/* Progressive Glowing Crack Fissures Overlay (Stages 1 -> 4) */}
        {stage >= 1 && (
          <svg
            viewBox="0 0 200 200"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <defs>
              <filter id="aaaCrackGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation={stage >= 3 ? '4' : '2.2'} result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Stage 1+: First glowing fissure */}
            <path
              d="M 102 44 L 92 70 L 112 88 L 96 108"
              fill="none"
              stroke={stage >= 2 ? '#FEF08A' : '#E0F2FE'}
              strokeWidth={stage >= 3 ? 5 : 3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#aaaCrackGlow)"
            />

            {/* Stage 2+: Branching electric-gold cracks */}
            {stage >= 2 && (
              <>
                <path
                  d="M 112 88 L 140 80 L 154 96"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#aaaCrackGlow)"
                />
                <path
                  d="M 96 108 L 72 122 L 58 114"
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#aaaCrackGlow)"
                />
              </>
            )}

            {/* Stage 3+: Deep shattering web + glowing inner core */}
            {stage >= 3 && (
              <>
                <path
                  d="M 96 108 L 114 136 L 94 162"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#aaaCrackGlow)"
                />
                <circle
                  cx="102"
                  cy="102"
                  r={stage === 4 ? 26 : 14}
                  fill={stage === 4 ? 'rgba(254, 240, 138, 0.72)' : 'rgba(250, 204, 21, 0.45)'}
                  filter="url(#aaaCrackGlow)"
                />
              </>
            )}
          </svg>
        )}

        {/* Glossy Glass Bevel Rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-inset ring-white/30"
        />
      </div>
    </div>
  );
}
