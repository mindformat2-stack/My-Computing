import { Coins, Gem, Sparkles, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MagicalBird } from '../../types/afl';
import { AAA_EGG_ART, RARITY_CINEMATIC } from '../../utils/aaaGameAssets';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { CinematicVfxCanvas } from './CinematicVfxCanvas';
import { ProceduralBirdSvg } from './ProceduralBirdSvg';

interface CinematicHatchModalProps {
  bird: MagicalBird | null;
  onClose: () => void;
  onEquipCompanion: (birdId: string) => void;
}

type HatchPhase = 'charging' | 'flash' | 'reveal';

export function CinematicHatchModal({
  bird,
  onClose,
  onEquipCompanion,
}: CinematicHatchModalProps) {
  const [phase, setPhase] = useState<HatchPhase>('charging');
  const [burstNonce, setBurstNonce] = useState(0);

  useEffect(() => {
    if (!bird) return;
    setPhase('charging');
    setBurstNonce(0);

    // Phase 1: Escalating tension wobble + volumetric beams -> Phase 2: Supernova flash -> Phase 3: Hero 3D Bird Reveal
    magicSoundFx.playFlip();
    const t1 = window.setTimeout(() => {
      magicSoundFx.playFlip();
    }, 550);
    const t2 = window.setTimeout(() => {
      setPhase('flash');
      setBurstNonce((n) => n + 1);
      magicSoundFx.playFanfare();
    }, 1350);
    const t3 = window.setTimeout(() => {
      setPhase('reveal');
    }, 1820);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [bird?.id]);

  if (!bird) return null;

  const cinematic = RARITY_CINEMATIC[bird.rarity];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-950/92 p-4 backdrop-blur-xl ${
        phase === 'charging' ? 'cinematic-screen-shake' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Hatching ${bird.name}`}
    >
      {/* Full-Screen HTML5 Canvas Volumetric Beams, Orbital Particles & Shattering Shards */}
      <CinematicVfxCanvas
        mode={phase === 'charging' ? 'hatch-charge' : 'hatch-burst'}
        colors={cinematic.particleColors}
        burstNonce={burstNonce}
      />

      {/* Rotating Volumetric God-Ray Spotlight behind Reveal */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-50"
      >
        <div
          className="h-[720px] w-[720px] rounded-full god-rays-spin"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, ${cinematic.glowRgba} 24deg, transparent 54deg, transparent 120deg, ${cinematic.glowRgba} 144deg, transparent 174deg, transparent 240deg, ${cinematic.glowRgba} 264deg, transparent 294deg)`,
            filter: 'blur(18px)',
          }}
        />
      </div>

      {/* Blinding Supernova Shockwave Flash */}
      {phase === 'flash' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 shockwave-flash"
          style={{
            background: `radial-gradient(circle, #ffffff 0%, ${cinematic.primaryHex} 45%, transparent 80%)`,
          }}
        />
      )}

      {/* PHASE 1 & 2: Zooming & Shaking 3D Crystalline Egg */}
      {phase !== 'reveal' && (
        <div className="relative z-20 flex flex-col items-center text-center">
          <div className="relative h-64 w-64 sm:h-80 sm:w-80 rounded-full p-2 animate-egg-intense">
            <div
              className="absolute -inset-6 rounded-full opacity-90 blur-2xl"
              style={{
                background: `radial-gradient(circle, ${cinematic.primaryHex} 0%, ${cinematic.secondaryHex}88 55%, transparent 75%)`,
              }}
            />
            <div className="relative h-full w-full overflow-hidden rounded-full border-4 border-amber-300/90 shadow-[0_0_60px_rgba(250,204,21,0.85)]">
              <img
                src={AAA_EGG_ART}
                alt="Magical Egg hatching"
                referrerPolicy="no-referrer"
                className="h-full w-full scale-110 object-cover brightness-125 contrast-115"
              />
              {/* Blinding luminous crack overlay */}
              <svg
                viewBox="0 0 200 200"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <path
                  d="M 100 22 L 88 56 L 116 84 L 78 122 L 108 156 L 96 184"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: `drop-shadow(0 0 12px ${cinematic.primaryHex})` }}
                />
                <path
                  d="M 116 84 L 154 72 M 78 122 L 42 110 M 108 156 L 146 144"
                  fill="none"
                  stroke="#FEF08A"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  style={{ filter: `drop-shadow(0 0 10px ${cinematic.primaryHex})` }}
                />
              </svg>
            </div>
          </div>

          <p className="mt-6 font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            It&apos;s Hatching!
          </p>
          <p className="mt-1 text-sm font-semibold text-amber-200">
            Hold tight — your Magical Bird is emerging...
          </p>
        </div>
      )}

      {/* PHASE 3: Cinematic 3D Hero Bird Reveal */}
      {phase === 'reveal' && (
        <div
          className="relative z-30 w-full max-w-lg rounded-3xl border-[3px] bg-slate-950/90 p-6 sm:p-7 text-center shadow-2xl backdrop-blur-xl animate-hatch-hero"
          style={{
            borderColor: cinematic.primaryHex,
            boxShadow: `0 0 70px ${cinematic.glowRgba}, inset 0 1px 0 rgba(255,255,255,0.25)`,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reveal"
            className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Rarity Banner */}
          <div
            className={`mx-auto inline-flex items-center gap-2 rounded-xl bg-gradient-to-r ${cinematic.bannerGradient} px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{cinematic.label} Discovery · {cinematic.tagline}</span>
          </div>

          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold text-white">
            {bird.name}
          </h2>
          <p className="text-xs font-semibold text-slate-300">{bird.speciesTitle}</p>

          {/* 3D Spotlight Bird Showcase */}
          <div className="my-5 flex justify-center">
            <ProceduralBirdSvg bird={bird} size={230} celebrate interactive3d />
          </div>

          {bird.ecoFact && (
            <div className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-4 py-2.5 text-left text-xs text-emerald-100 leading-relaxed">
              <span className="font-extrabold text-emerald-300">Qatar Wildlife Sanctuary Fact: </span>
              {bird.ecoFact}
            </div>
          )}

          {/* Animated Economy Value Strip */}
          <div className="mx-auto flex max-w-xs items-center justify-center gap-5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-white tabular-nums">
            <div className="flex items-center gap-1.5">
              <Coins className="h-5 w-5 text-amber-400" />
              <span className="font-mono text-lg font-extrabold">{bird.coinValue}</span>
              <span className="text-xs text-slate-300">Coins</span>
            </div>
            {bird.gemValue > 0 && (
              <>
                <span className="text-white/25" aria-hidden="true">|</span>
                <div className="flex items-center gap-1.5">
                  <Gem className="h-5 w-5 text-blue-400" />
                  <span className="font-mono text-lg font-extrabold">+{bird.gemValue}</span>
                  <span className="text-xs text-slate-300">Gems</span>
                </div>
              </>
            )}
          </div>

          {/* Oversized 3D-Beveled Kid-Friendly Buttons (Max 2 clear actions) */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                onEquipCompanion(bird.id);
                onClose();
              }}
              className="aaa-bevel-btn aaa-btn-gold h-12 w-full px-4 text-sm font-extrabold"
            >
              <Star className="h-4 w-4 fill-current" />
              Equip Companion
            </button>
            <button
              type="button"
              onClick={onClose}
              className="aaa-bevel-btn aaa-btn-blue h-12 w-full px-4 text-sm font-extrabold"
            >
              Keep in Aviary
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
