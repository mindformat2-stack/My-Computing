import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatedPlatformCharacter,
  type CharacterAction,
  type RigCharacterId,
} from './AnimatedPlatformCharacter';

export type FrostedSceneId = 'frost-signal' | 'bug-buster-dash' | 'portal-squad';

export const FROSTED_SCENE_LIST: readonly { id: FrostedSceneId; label: string }[] = [
  { id: 'frost-signal', label: 'Crystal Signal' },
  { id: 'bug-buster-dash', label: 'Rover Dash' },
  { id: 'portal-squad', label: 'Portal Squad' },
];

export interface FrostedSceneOverlayProps {
  active: boolean;
  scene?: FrostedSceneId;
  /** Accessible status announcement for screen readers */
  label?: string;
  /** Optional click handler (for example to close a manual preview) */
  onDismiss?: () => void;
  className?: string;
}

interface RigActorDef {
  key: string;
  character: RigCharacterId;
  glow: string;
  sizePct: number;
  baseX: number;
  baseY: number;
  phaseOffset: number;
  defaultFacing: 1 | -1;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  hue: string;
}

interface AmbientBokeh {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  twinkleOffset: number;
  kind: 'snow' | 'star' | 'bokeh';
  color: string;
}

interface RippleWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

// Frameless articulated platform characters (zero frames, zero stickers, zero pop-up messages, zero birds)
const SCENE_ACTORS: Record<FrostedSceneId, readonly RigActorDef[]> = {
  'frost-signal': [
    {
      key: 'bitbot',
      character: 'bitbot',
      glow: 'rgba(56, 189, 248, 0.58)',
      sizePct: 76,
      baseX: 0.2,
      baseY: 0.52,
      phaseOffset: 0.1,
      defaultFacing: 1,
    },
    {
      key: 'sparkychip',
      character: 'sparkychip',
      glow: 'rgba(250, 204, 21, 0.6)',
      sizePct: 74,
      baseX: 0.5,
      baseY: 0.5,
      phaseOffset: 1.2,
      defaultFacing: 1,
    },
    {
      key: 'bytefox',
      character: 'bytefox',
      glow: 'rgba(251, 146, 60, 0.58)',
      sizePct: 76,
      baseX: 0.8,
      baseY: 0.52,
      phaseOffset: 2.3,
      defaultFacing: -1,
    },
  ],
  'bug-buster-dash': [
    {
      key: 'bitbot',
      character: 'bitbot',
      glow: 'rgba(56, 189, 248, 0.58)',
      sizePct: 72,
      baseX: 0.17,
      baseY: 0.53,
      phaseOffset: 0.3,
      defaultFacing: 1,
    },
    {
      key: 'cyberrover',
      character: 'cyberrover',
      glow: 'rgba(37, 99, 235, 0.58)',
      sizePct: 80,
      baseX: 0.5,
      baseY: 0.55,
      phaseOffset: 0.8,
      defaultFacing: 1,
    },
    {
      key: 'sparkychip',
      character: 'sparkychip',
      glow: 'rgba(251, 191, 36, 0.6)',
      sizePct: 72,
      baseX: 0.82,
      baseY: 0.5,
      phaseOffset: 1.9,
      defaultFacing: -1,
    },
  ],
  'portal-squad': [
    {
      key: 'pixelina',
      character: 'pixelina',
      glow: 'rgba(167, 139, 250, 0.56)',
      sizePct: 74,
      baseX: 0.18,
      baseY: 0.54,
      phaseOffset: 0.2,
      defaultFacing: 1,
    },
    {
      key: 'datapanda',
      character: 'datapanda',
      glow: 'rgba(16, 185, 129, 0.54)',
      sizePct: 78,
      baseX: 0.4,
      baseY: 0.52,
      phaseOffset: 1.4,
      defaultFacing: 1,
    },
    {
      key: 'bytefox',
      character: 'bytefox',
      glow: 'rgba(251, 146, 60, 0.56)',
      sizePct: 74,
      baseX: 0.62,
      baseY: 0.54,
      phaseOffset: 2.5,
      defaultFacing: 1,
    },
  ],
};

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  color: string,
  alpha: number
) {
  const innerR = outerR * 0.28;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function quadBezierPoint(
  p0x: number,
  p0y: number,
  cx: number,
  cy: number,
  p1x: number,
  p1y: number,
  t: number
) {
  const inv = 1 - t;
  return {
    x: inv * inv * p0x + 2 * inv * t * cx + t * t * p1x,
    y: inv * inv * p0y + 2 * inv * t * cy + t * t * p1y,
  };
}

/**
 * Translucent frosted-glass showcase overlay starring frameless full-body
 * articulated platform characters that walk, turn, blink, smile, wave their
 * real arms, giggle, wink, dance, and stumble playfully right over the HiDPI
 * aurora, energy-arc, and sparkle canvas.
 */
export function FrostedSceneOverlay({
  active,
  scene = 'frost-signal',
  label = 'Thinking...',
  onDismiss,
  className = '',
}: FrostedSceneOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actorRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pointerRef = useRef({ x: 0, y: 0 });
  const sparksRef = useRef<SparkParticle[]>([]);
  const ripplesRef = useRef<RippleWave[]>([]);
  const [darkUi, setDarkUi] = useState(false);
  const [actorActions, setActorActions] = useState<Record<string, CharacterAction>>({});
  const [actorFacings, setActorFacings] = useState<Record<string, 1 | -1>>({});
  const lastFacingRef = useRef<Record<string, 1 | -1>>({});
  const lastActionRef = useRef<Record<string, CharacterAction>>({});

  const actors = useMemo(() => SCENE_ACTORS[scene] ?? SCENE_ACTORS['frost-signal'], [scene]);

  useEffect(() => {
    const initActions: Record<string, CharacterAction> = {};
    const initFacings: Record<string, 1 | -1> = {};
    for (const a of actors) {
      initActions[a.key] = 'walk';
      initFacings[a.key] = a.defaultFacing;
    }
    lastActionRef.current = initActions;
    lastFacingRef.current = initFacings;
    setActorActions(initActions);
    setActorFacings(initFacings);
  }, [actors]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const sync = () => setDarkUi(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(240, container.clientWidth);
    let height = Math.max(96, container.clientHeight);
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      width = Math.max(240, container.clientWidth);
      height = Math.max(96, container.clientHeight);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const paletteColors =
      scene === 'bug-buster-dash'
        ? ['#7dd3fc', '#fb7185', '#fef08a', '#ffffff']
        : scene === 'portal-squad'
          ? ['#6ee7b7', '#c4b5fd', '#fde68a', '#ffffff']
          : ['#7dd3fc', '#bae6fd', '#fde68a', '#ffffff'];

    const ambient: AmbientBokeh[] = Array.from({ length: 26 }, (_, i) => {
      const kind: AmbientBokeh['kind'] = i % 5 === 0 ? 'star' : i % 3 === 0 ? 'bokeh' : 'snow';
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (kind === 'snow' ? -10 : 6) + (Math.random() - 0.5) * 14,
        vy: kind === 'bokeh' ? -6 - Math.random() * 8 : 8 + Math.random() * 14,
        r: kind === 'bokeh' ? 6 + Math.random() * 10 : kind === 'star' ? 3.5 + Math.random() * 3.5 : 1.2 + Math.random() * 1.8,
        alpha: kind === 'bokeh' ? 0.16 + Math.random() * 0.14 : 0.45 + Math.random() * 0.45,
        twinkleOffset: Math.random() * Math.PI * 2,
        kind,
        color: paletteColors[i % paletteColors.length],
      };
    });

    sparksRef.current = [];
    ripplesRef.current = [];

    const spawnBurst = (x: number, y: number, color: string, count = 10) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 28 + Math.random() * 62;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 8,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          radius: 1.6 + Math.random() * 2.4,
          hue: color,
        });
      }
      ripplesRef.current.push({
        x,
        y,
        r: 8,
        maxR: 46 + Math.random() * 18,
        alpha: 0.72,
        color,
      });
    };

    const syncActorState = (key: string, nextAction: CharacterAction, nextFacing: 1 | -1) => {
      if (lastActionRef.current[key] !== nextAction) {
        lastActionRef.current[key] = nextAction;
        setActorActions((prev) => ({ ...prev, [key]: nextAction }));
      }
      if (lastFacingRef.current[key] !== nextFacing) {
        lastFacingRef.current[key] = nextFacing;
        setActorFacings((prev) => ({ ...prev, [key]: nextFacing }));
      }
    };

    const drawFrame = (elapsed: number, dt: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const parX = pointerRef.current.x * 8;
      const parY = pointerRef.current.y * 5;

      // 1. Soft diagonal aurora ribbon wash
      ctx.save();
      const waveShift = Math.sin(elapsed * 0.7) * 28;
      const auroraGrad = ctx.createLinearGradient(0, 0, width, height);
      if (scene === 'bug-buster-dash') {
        auroraGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
        auroraGrad.addColorStop(0.5, 'rgba(37, 99, 235, 0.14)');
        auroraGrad.addColorStop(1, 'rgba(251, 191, 36, 0.2)');
      } else if (scene === 'portal-squad') {
        auroraGrad.addColorStop(0, 'rgba(167, 139, 250, 0.2)');
        auroraGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.22)');
        auroraGrad.addColorStop(1, 'rgba(253, 224, 71, 0.18)');
      } else {
        auroraGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
        auroraGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.24)');
        auroraGrad.addColorStop(1, 'rgba(251, 191, 36, 0.18)');
      }
      ctx.fillStyle = auroraGrad;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.65 + waveShift * 0.25);
      ctx.bezierCurveTo(
        width * 0.3,
        height * 0.25 - waveShift * 0.35,
        width * 0.68,
        height * 0.9 + waveShift * 0.25,
        width,
        height * 0.38 - waveShift * 0.2
      );
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. Ambient snow, bokeh & twinkling 4-point sparkles
      for (const p of ambient) {
        if (!prefersReduced) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
          if (p.y < -20) p.y = height + 20;
          if (p.y > height + 20) p.y = -20;
        }
        const twinkle = 0.65 + Math.sin(elapsed * 2.8 + p.twinkleOffset) * 0.35;
        const ax = p.x + parX * (p.kind === 'bokeh' ? 0.35 : 0.7);
        const ay = p.y + parY * (p.kind === 'bokeh' ? 0.35 : 0.7);

        if (p.kind === 'star') {
          drawFourPointStar(ctx, ax, ay, p.r, p.color, p.alpha * twinkle);
        } else {
          ctx.save();
          ctx.globalAlpha = p.alpha * twinkle;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(ax, ay, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      const positions: Record<string, { x: number; y: number; glowPulse: number }> = {};

      if (scene === 'frost-signal') {
        const cycle = (elapsed * 0.34) % 1;
        const b = { x: width * 0.2 + parX * 0.45, y: height * 0.52 + parY * 0.3 };
        const s = { x: width * 0.5 + parX * 0.25, y: height * 0.5 + parY * 0.2 };
        const f = { x: width * 0.8 + parX * 0.45, y: height * 0.52 + parY * 0.3 };

        positions.bitbot = { ...b, glowPulse: cycle < 0.28 ? 1.1 : 0.65 };
        positions.sparkychip = { ...s, glowPulse: cycle >= 0.35 && cycle < 0.65 ? 1.15 : 0.65 };
        positions.bytefox = { ...f, glowPulse: cycle >= 0.7 ? 1.15 : 0.65 };

        if (!prefersReduced) {
          syncActorState('bitbot', cycle < 0.28 ? 'wave' : cycle > 0.78 ? 'giggle' : 'walk', 1);
          syncActorState('sparkychip', cycle >= 0.36 && cycle < 0.64 ? 'dance' : 'walk', 1);
          syncActorState('bytefox', cycle >= 0.72 ? 'giggle' : cycle >= 0.3 && cycle < 0.5 ? 'wink' : 'wave', -1);
        }

        // Curved holographic signal bridges
        const midY1 = Math.min(b.y, s.y) - 24;
        const midY2 = Math.min(s.y, f.y) - 24;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = darkUi ? 'rgba(125,211,252,0.45)' : 'rgba(14,165,233,0.42)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -elapsed * 28;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.quadraticCurveTo((b.x + s.x) * 0.5, midY1, s.x, s.y);
        ctx.quadraticCurveTo((s.x + f.x) * 0.5, midY2, f.x, f.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const isFirstHalf = cycle < 0.5;
        const t = isFirstHalf ? cycle * 2 : (cycle - 0.5) * 2;
        const pt = isFirstHalf
          ? quadBezierPoint(b.x, b.y, (b.x + s.x) * 0.5, midY1, s.x, s.y, t)
          : quadBezierPoint(s.x, s.y, (s.x + f.x) * 0.5, midY2, f.x, f.y, t);

        const pktColor = isFirstHalf ? '#38bdf8' : '#fbbf24';
        const cometGrad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 15);
        cometGrad.addColorStop(0, '#ffffff');
        cometGrad.addColorStop(0.35, pktColor);
        cometGrad.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = cometGrad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 15, 0, Math.PI * 2);
        ctx.fill();
        drawFourPointStar(ctx, pt.x, pt.y, 7, '#ffffff', 0.95);

        if (!prefersReduced && Math.abs(cycle - 0.49) < dt * 0.4) {
          spawnBurst(s.x, s.y, '#fbbf24', 9);
        }
        if (!prefersReduced && Math.abs(cycle - 0.97) < dt * 0.4) {
          spawnBurst(f.x, f.y, '#38bdf8', 11);
        }
        ctx.restore();
      } else if (scene === 'bug-buster-dash') {
        const dashWave = Math.sin(elapsed * 1.45);
        const roverDir: 1 | -1 = Math.cos(elapsed * 1.45) >= 0 ? 1 : -1;
        const cycle = (elapsed * 0.42) % 1;
        const laserT = cycle < 0.5 ? cycle / 0.5 : -1;

        const bitPos = { x: width * 0.17 + parX * 0.35, y: height * 0.53 + parY * 0.25 };
        const roverPos = {
          x: width * 0.5 + dashWave * (width * 0.11) + parX * 0.45,
          y: height * 0.55 + parY * 0.25,
        };
        const chipPos = { x: width * 0.82 + parX * 0.35, y: height * 0.5 + parY * 0.25 };

        positions.bitbot = { ...bitPos, glowPulse: cycle < 0.24 ? 1.1 : 0.65 };
        positions.cyberrover = { ...roverPos, glowPulse: 0.78 };
        positions.sparkychip = { ...chipPos, glowPulse: cycle >= 0.48 && cycle < 0.75 ? 1.15 : 0.65 };

        if (!prefersReduced) {
          syncActorState('bitbot', cycle < 0.28 ? 'wave' : cycle > 0.7 ? 'wink' : 'walk', 1);
          syncActorState('cyberrover', Math.abs(dashWave) > 0.88 ? 'wave' : 'walk', roverDir);
          syncActorState('sparkychip', cycle >= 0.48 && cycle < 0.74 ? 'oops' : cycle >= 0.74 ? 'giggle' : 'dance', -1);
        }

        // Ground speed track shimmer line
        ctx.save();
        const trackY = height * 0.86;
        ctx.strokeStyle = darkUi ? 'rgba(56,189,248,0.35)' : 'rgba(37,99,235,0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 12]);
        ctx.lineDashOffset = elapsed * 58;
        ctx.beginPath();
        ctx.moveTo(width * 0.08, trackY);
        ctx.lineTo(width * 0.92, trackY);
        ctx.stroke();
        ctx.setLineDash([]);

        if (laserT >= 0) {
          const arcMidY = Math.min(bitPos.y, chipPos.y) - 24;
          const pt = quadBezierPoint(bitPos.x + 18, bitPos.y, width * 0.5, arcMidY, chipPos.x - 16, chipPos.y, laserT);
          const tailPt = quadBezierPoint(bitPos.x + 18, bitPos.y, width * 0.5, arcMidY, chipPos.x - 16, chipPos.y, Math.max(0, laserT - 0.16));

          const beamGrad = ctx.createLinearGradient(tailPt.x, tailPt.y, pt.x, pt.y);
          beamGrad.addColorStop(0, 'rgba(56,189,248,0)');
          beamGrad.addColorStop(0.6, 'rgba(56,189,248,0.85)');
          beamGrad.addColorStop(1, '#ffffff');
          ctx.strokeStyle = beamGrad;
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tailPt.x, tailPt.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();

          drawFourPointStar(ctx, pt.x, pt.y, 7.5, '#e0f2fe', 0.95);
        }

        if (!prefersReduced && Math.abs(cycle - 0.49) < dt * 0.45) {
          spawnBurst(chipPos.x, chipPos.y, '#fbbf24', 10);
        }
        ctx.restore();
      } else {
        // portal-squad
        const cycle = (elapsed * 0.3) % 1;
        const pixPos = { x: width * 0.18 + Math.sin(elapsed * 1.1) * 10 + parX * 0.35, y: height * 0.54 + parY * 0.25 };
        const panPos = { x: width * 0.4 + Math.sin(elapsed * 0.9 + 1) * 10 + parX * 0.3, y: height * 0.52 + parY * 0.25 };
        const foxPos = { x: width * 0.62 + Math.sin(elapsed * 1.2 + 2) * 10 + parX * 0.35, y: height * 0.54 + parY * 0.25 };
        const portalX = width * 0.85 + parX * 0.2;
        const portalY = height * 0.51 + parY * 0.15;

        positions.pixelina = { ...pixPos, glowPulse: cycle < 0.34 ? 1.05 : 0.62 };
        positions.datapanda = { ...panPos, glowPulse: cycle >= 0.34 && cycle < 0.68 ? 1.05 : 0.62 };
        positions.bytefox = { ...foxPos, glowPulse: cycle >= 0.68 ? 1.05 : 0.62 };

        if (!prefersReduced) {
          syncActorState('pixelina', cycle < 0.34 ? 'wave' : cycle > 0.72 ? 'dance' : 'walk', Math.cos(elapsed * 1.1) >= 0 ? 1 : -1);
          syncActorState('datapanda', cycle >= 0.34 && cycle < 0.68 ? 'giggle' : 'walk', Math.cos(elapsed * 0.9 + 1) >= 0 ? 1 : -1);
          syncActorState('bytefox', cycle >= 0.68 ? 'wink' : cycle < 0.3 ? 'dance' : 'walk', Math.cos(elapsed * 1.2 + 2) >= 0 ? 1 : -1);
        }

        // Swirling glowing emerald-gold portal drawn natively on HiDPI canvas
        ctx.save();
        const pr = Math.max(20, Math.min(36, height * 0.32));
        const pGrad = ctx.createRadialGradient(portalX, portalY, 2, portalX, portalY, pr);
        pGrad.addColorStop(0, '#ecfdf5');
        pGrad.addColorStop(0.35, '#34d399');
        pGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.55)');
        pGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(portalX, portalY, pr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(portalX, portalY, pr * 0.78, elapsed * 2.1, elapsed * 2.1 + Math.PI * 0.85);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.beginPath();
        ctx.arc(portalX, portalY, pr * 0.6, -elapsed * 2.6, -elapsed * 2.6 + Math.PI * 0.9);
        ctx.stroke();

        // Luminous ribbon linking the squad toward the portal
        const trailGrad = ctx.createLinearGradient(pixPos.x, 0, portalX, 0);
        trailGrad.addColorStop(0, 'rgba(167, 139, 250, 0.45)');
        trailGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.58)');
        trailGrad.addColorStop(1, 'rgba(253, 224, 71, 0.8)');
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pixPos.x, pixPos.y + 8);
        ctx.quadraticCurveTo((pixPos.x + panPos.x) * 0.5, panPos.y - 12, panPos.x, panPos.y + 6);
        ctx.quadraticCurveTo((panPos.x + foxPos.x) * 0.5, foxPos.y + 16, foxPos.x, foxPos.y + 6);
        ctx.quadraticCurveTo((foxPos.x + portalX) * 0.5, portalY - 14, portalX, portalY);
        ctx.stroke();

        if (!prefersReduced && Math.abs(cycle - 0.52) < dt * 0.4) {
          spawnBurst(portalX, portalY, '#6ee7b7', 11);
        }
        ctx.restore();
      }

      // 3. Expanding luminous ripple waves
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rip = ripplesRef.current[i];
        rip.r += 76 * dt;
        rip.alpha -= 1.05 * dt;
        if (rip.alpha <= 0 || rip.r >= rip.maxR) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = rip.alpha;
        ctx.strokeStyle = rip.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Sparkling particles
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparksRef.current.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 45 * dt;
        const fade = 1 - sp.life / sp.maxLife;
        drawFourPointStar(ctx, sp.x, sp.y, sp.radius * (0.9 + fade * 0.8), sp.hue, fade);
      }

      // 5. Position frameless articulated character rigs cleanly over canvas
      for (const actor of actors) {
        const p = positions[actor.key];
        if (!p) continue;
        const sizePx = Math.max(58, Math.min(96, (height * actor.sizePct) / 100));
        const el = actorRefs.current[actor.key];
        if (el) {
          el.style.width = `${sizePx}px`;
          el.style.height = `${sizePx}px`;
          el.style.transform = `translate3d(${(p.x - sizePx * 0.5).toFixed(1)}px, ${(p.y - sizePx * 0.5).toFixed(1)}px, 0)`;
          el.style.filter = `drop-shadow(0 6px 12px rgba(15,23,42,0.14)) drop-shadow(0 0 ${Math.round(10 * p.glowPulse)}px ${actor.glow})`;
        }
      }
    };

    drawFrame(0.8, 0.016);
    if (prefersReduced) {
      return () => ro.disconnect();
    }

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
      prevTs = now;
      const elapsed = (now - startTs) / 1000;
      drawFrame(elapsed, dt);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [active, scene, actors, darkUi]);

  if (!active) return null;

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    pointerRef.current = {
      x: ((event.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((event.clientY - rect.top) / rect.height - 0.5) * 2,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
  };

  const handleClick = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      const cx = event.clientX - rect.left;
      const cy = event.clientY - rect.top;
      for (let i = 0; i < 12; i++) {
        const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
        const speed = 36 + Math.random() * 68;
        sparksRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 12,
          life: 0,
          maxLife: 0.5 + Math.random() * 0.4,
          radius: 2 + Math.random() * 2.5,
          hue: i % 2 === 0 ? '#fde047' : '#38bdf8',
        });
      }
      ripplesRef.current.push({
        x: cx,
        y: cy,
        r: 6,
        maxR: 62,
        alpha: 0.85,
        color: '#38bdf8',
      });
    }
    onDismiss?.();
  };

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      title={onDismiss ? 'Click to return to typing' : label}
      className={`absolute inset-0 z-20 overflow-hidden rounded-[inherit] border-[1.5px] border-blue-400/65 bg-gradient-to-br from-blue-100/72 via-white/48 to-strand-systems-tint/75 backdrop-blur-[7px] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-1.5px_0_rgba(37,84,212,0.35),0_12px_28px_rgba(37,84,212,0.16)] dark:border-blue-400/50 dark:from-blue-950/75 dark:via-slate-900/60 dark:to-blue-950/75 ${
        onDismiss ? 'cursor-pointer' : 'pointer-events-none'
      } ${className}`}
    >
      {/* Delicate etched crystal-frost branches in upper corners */}
      <svg
        viewBox="0 0 420 128"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-65"
      >
        <g stroke="#ffffff" strokeWidth="1.25" strokeLinecap="round" fill="none">
          <path d="M22 -4 L46 38 M32 10 L16 18 M38 22 L54 20 M30 8 L44 4" opacity="0.7" />
          <path d="M228 46 L342 -4" opacity="0.6" />
          <path d="M366 -4 L344 34 M356 8 L374 14 M350 20 L368 24 M354 10 L338 8" opacity="0.72" />
          <path d="M402 -2 L380 40 M392 10 L408 16 M386 22 L404 28" opacity="0.55" />
        </g>
      </svg>

      {/* Atmospheric HiDPI canvas: aurora, snow/stars, energy arcs, portal, ripples, sparks */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Frameless full-body articulated platform characters (zero frames, zero bubbles, zero stickers) */}
      <div className="pointer-events-none absolute inset-0">
        {actors.map((actor) => (
          <div
            key={`${scene}-${actor.key}`}
            ref={(el) => {
              actorRefs.current[actor.key] = el;
            }}
            aria-hidden="true"
            className="absolute top-0 left-0 will-change-transform flex items-center justify-center"
          >
            <AnimatedPlatformCharacter
              character={actor.character}
              action={actorActions[actor.key] ?? 'walk'}
              facing={actorFacings[actor.key] ?? actor.defaultFacing}
              size={84}
              phaseOffset={actor.phaseOffset}
              className="h-full w-full"
            />
          </div>
        ))}
      </div>

      {/* Subtle glassy top highlight sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/40 to-transparent"
      />

      <span className="sr-only">{label}</span>
    </div>
  );
}

export default FrostedSceneOverlay;
