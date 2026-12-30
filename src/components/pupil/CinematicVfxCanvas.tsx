import { useEffect, useRef } from 'react';

export type VfxMode = 'ambient' | 'crack' | 'power-charge' | 'celebration-burst';

interface CinematicVfxCanvasProps {
  mode: VfxMode;
  colors: string[];
  burstNonce?: number;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  kind: 'spark' | 'mote' | 'shard' | 'ring';
  angle: number;
  spin: number;
}

export function CinematicVfxCanvas({
  mode,
  colors,
  burstNonce = 0,
  className = '',
}: CinematicVfxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const modeRef = useRef<VfxMode>(mode);
  const colorsRef = useRef<string[]>(colors);

  useEffect(() => {
    modeRef.current = mode;
    colorsRef.current = colors.length > 0 ? colors : ['#2554D4', '#E04E32', '#0F8B6D', '#D98A16'];
  }, [mode, colors]);

  // Trigger burst whenever burstNonce increments or mode switches to celebration-burst
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const palette = colorsRef.current;

    if (mode === 'crack' || burstNonce > 0) {
      const count = mode === 'celebration-burst' ? 110 : 38;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = mode === 'celebration-burst' ? 3.5 + Math.random() * 11 : 2 + Math.random() * 6;
        const isShard = mode === 'celebration-burst' && i % 4 === 0;
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 24,
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isShard ? 1.5 : 0),
          size: isShard ? 6 + Math.random() * 9 : 2.5 + Math.random() * 4.5,
          alpha: 1,
          decay: isShard ? 0.011 : 0.018 + Math.random() * 0.015,
          color: isShard ? '#E0E7FF' : palette[i % palette.length],
          kind: isShard ? 'shard' : 'spark',
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.22,
        });
      }

      if (mode === 'celebration-burst') {
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: 0,
          vy: 0,
          size: 24,
          alpha: 0.95,
          decay: 0.028,
          color: palette[0] ?? '#FACC15',
          kind: 'ring',
          angle: 0,
          spin: 0,
        });
      }
    }
  }, [burstNonce, mode]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;
    let canvasW = 0;
    let canvasH = 0;
    let lastTs = performance.now();
    let pausedByHidden = false;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvasW = rect.width;
      canvasH = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const frame = (now: number) => {
      if (pausedByHidden) return;
      tick++;
      const dtScale = Math.min(3, Math.max(0.25, ((now - lastTs) / 1000) * 60));
      lastTs = now;

      const w = canvasW;
      const h = canvasH;
      const cx = w / 2;
      const cy = h / 2;
      const activeMode = modeRef.current;
      const palette = colorsRef.current;

      ctx.clearRect(0, 0, w, h);

      // Spawn continuous ambient or charging particles
      if (activeMode === 'ambient' && tick % 4 === 0 && particlesRef.current.length < 34) {
        particlesRef.current.push({
          x: Math.random() * w,
          y: h * (0.4 + Math.random() * 0.6),
          vx: (Math.random() - 0.5) * 0.45,
          vy: -0.45 - Math.random() * 0.85,
          size: 1.8 + Math.random() * 3,
          alpha: 0.85,
          decay: 0.009 + Math.random() * 0.008,
          color: palette[Math.floor(Math.random() * palette.length)],
          kind: 'mote',
          angle: 0,
          spin: 0,
        });
      } else if (activeMode === 'power-charge') {
        // Volumetric golden/strand light beams spinning from center
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tick * 0.018);
        const rays = 12;
        for (let r = 0; r < rays; r++) {
          ctx.rotate((Math.PI * 2) / rays);
          const grad = ctx.createLinearGradient(0, 0, Math.max(w, h) * 0.65, 0);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
          grad.addColorStop(0.35, `${palette[r % palette.length]}55`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, -4);
          ctx.lineTo(Math.max(w, h) * 0.65, -28);
          ctx.lineTo(Math.max(w, h) * 0.65, 28);
          ctx.lineTo(0, 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Swirling inward orbital sparks
        if (tick % 2 === 0 && particlesRef.current.length < 95) {
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.min(w, h) * (0.32 + Math.random() * 0.25);
          particlesRef.current.push({
            x: cx + Math.cos(angle) * dist,
            y: cy + Math.sin(angle) * dist,
            vx: -Math.cos(angle) * 3.8 + Math.sin(angle) * 2.2,
            vy: -Math.sin(angle) * 3.8 - Math.cos(angle) * 2.2,
            size: 2.5 + Math.random() * 4,
            alpha: 1,
            decay: 0.022,
            color: palette[Math.floor(Math.random() * palette.length)],
            kind: 'spark',
            angle: 0,
            spin: 0,
          });
        }
      } else if (activeMode === 'celebration-burst' && tick % 3 === 0 && particlesRef.current.length < 75) {
        // Celebratory floating stardust around milestone reveal
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * w * 0.7,
          y: cy + (Math.random() - 0.5) * h * 0.6,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -0.6 - Math.random() * 1.1,
          size: 2 + Math.random() * 3.5,
          alpha: 0.95,
          decay: 0.012,
          color: palette[Math.floor(Math.random() * palette.length)],
          kind: 'mote',
          angle: 0,
          spin: 0,
        });
      }

      // Render & update all active particles (no shadowBlur for smooth 60fps on school PCs)
      const next: Particle[] = [];
      for (const p of particlesRef.current) {
        p.alpha -= p.decay * dtScale;
        if (p.alpha <= 0.02) continue;

        if (p.kind === 'ring') {
          p.size += 16 * dtScale;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 6 * p.alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          next.push(p);
          continue;
        }

        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        if (p.kind === 'shard') {
          p.vy += 0.14 * dtScale; // gentle slow-mo gravity
          p.vx *= Math.pow(0.985, dtScale);
          p.angle += p.spin * dtScale;
        } else if (p.kind === 'spark') {
          const drag = Math.pow(0.96, dtScale);
          p.vx *= drag;
          p.vy *= drag;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.translate(p.x, p.y);
        if (p.kind === 'shard') {
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.7, 0);
          ctx.lineTo(0, p.size * 0.85);
          ctx.lineTo(-p.size * 0.6, 0.2 * p.size);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        next.push(p);
      }

      particlesRef.current = next;
      animId = window.requestAnimationFrame(frame);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        pausedByHidden = true;
        window.cancelAnimationFrame(animId);
      } else if (pausedByHidden) {
        pausedByHidden = false;
        lastTs = performance.now();
        animId = window.requestAnimationFrame(frame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    animId = window.requestAnimationFrame(frame);
    return () => {
      pausedByHidden = true;
      window.cancelAnimationFrame(animId);
      document.removeEventListener('visibilitychange', handleVisibility);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
