import { ArrowLeft, Crosshair, Pause, Play, RotateCcw, Shield, Sparkles, Star, Trophy, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { PupilGamificationState, Student } from '../../../types/afl';
import type { QuickCurriculumQuestion } from '../../../utils/curriculumQuizHelpers';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { GameTelemetryBar } from './GameTelemetryBar';

interface BugBusterDefenseGameProps {
  student: Student;
  gamification: PupilGamificationState;
  questions: QuickCurriculumQuestion[];
  mainTotalScore?: number;
  onBack: () => void;
}

type BugTier = 'scout' | 'volt' | 'armour' | 'boss';

interface CanvasBug {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  tier: BugTier;
  wobble: number;
}

interface PlasmaBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const MAX_CORE_HP = 5;

export function BugBusterDefenseGame({
  student,
  gamification,
  questions,
  onBack,
}: BugBusterDefenseGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'quiz' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState<number>(gamification.gameHighScores?.bugBuster ?? 0);
  const [coreHp, setCoreHp] = useState(MAX_CORE_HP);
  const [wave, setWave] = useState(1);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [cannonLevel, setCannonLevel] = useState<1 | 2 | 3>(1);
  const [empCharge, setEmpCharge] = useState(50);
  const [activeQuizIdx, setActiveQuizIdx] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);

  const simRef = useRef({
    running: false,
    paused: false,
    turretX: 360,
    aimX: 360,
    aimY: 160,
    bugs: [] as CanvasBug[],
    bolts: [] as PlasmaBolt[],
    particles: [] as FxParticle[],
    floats: [] as FloatLabel[],
    nextId: 1,
    spawnTimer: 0.4,
    fireCooldown: 0,
    empRingRadius: 0,
    empRingAlpha: 0,
    shakeTimer: 0,
    score: 0,
    coreHp: MAX_CORE_HP,
    wave: 1,
    zapped: 0,
    streak: 0,
    bestStreak: 0,
    xpEarned: 0,
    cannonLevel: 1 as 1 | 2 | 3,
    empCharge: 50,
    lastTime: 0,
  });

  const reducedMotionRef = useRef(false);
  const assetsRef = useRef<{
    arena: HTMLImageElement | null;
    turret: HTMLImageElement | null;
    bug: HTMLImageElement | null;
    boss: HTMLImageElement | null;
  }>({ arena: null, turret: null, bug: null, boss: null });

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    if (typeof Image === 'undefined') return;
    const loadImg = (src: string, key: 'arena' | 'turret' | 'bug' | 'boss') => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        assetsRef.current[key] = img;
      };
      img.src = src;
    };
    loadImg('/assets/games/arena-bug-buster-hd.jpg', 'arena');
    loadImg('/assets/extracted-characters/prop-bug-buster-laser-turret.jpg', 'turret');
    loadImg('/assets/extracted-characters/game-bug-buster-glitch-bug.jpg', 'bug');
    loadImg('/assets/extracted-characters/prop-pixel-forge-glitch-drone.jpg', 'boss');
  }, []);

  const spawnExplosion = (x: number, y: number, color: string, count = 16) => {
    if (reducedMotionRef.current) return;
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 65 + Math.random() * 180;
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.5 + Math.random() * 0.25,
        maxLife: 0.75,
        size: 2.5 + Math.random() * 3,
        color,
      });
    }
  };

  const pushFloat = (x: number, y: number, text: string, color: string) => {
    simRef.current.floats.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  };

  const finishBattle = useCallback((finalScore: number, finalStreak: number) => {
    simRef.current.running = false;
    setPhase('gameover');
    setHighScore((prev) => Math.max(prev, finalScore));
    setBestStreak(finalStreak);
    magicSoundFx.playArcadeVictory?.();
    if (finalScore > 0) {
      dataService.recordMiniGameReward(student.code, 'bugBuster', finalScore, Math.min(25, Math.floor(finalScore / 20)));
    }
  }, [student.code]);

  const startBattle = useCallback(() => {
    const s = simRef.current;
    s.running = true;
    s.paused = false;
    s.bugs = [];
    s.bolts = [];
    s.particles = [];
    s.floats = [];
    s.spawnTimer = 0.35;
    s.fireCooldown = 0;
    s.empRingAlpha = 0;
    s.shakeTimer = 0;
    s.score = 0;
    s.coreHp = MAX_CORE_HP;
    s.wave = 1;
    s.zapped = 0;
    s.streak = 0;
    s.bestStreak = 0;
    s.xpEarned = 0;
    s.cannonLevel = 1;
    s.empCharge = 50;
    s.lastTime = performance.now();

    setScore(0);
    setCoreHp(MAX_CORE_HP);
    setWave(1);
    setStreak(0);
    setBestStreak(0);
    setXpEarned(0);
    setCannonLevel(1);
    setEmpCharge(50);
    setQuizFeedback(null);
    setPhase('playing');
    magicSoundFx.playArcadePowerUp?.();
  }, []);

  const firePlasma = useCallback((targetX?: number, targetY?: number) => {
    const s = simRef.current;
    if (!s.running || s.paused || s.fireCooldown > 0) return;
    const canvas = canvasRef.current;
    const w = canvas ? canvas.clientWidth || 720 : 720;
    const h = canvas ? canvas.clientHeight || 420 : 420;
    const tx = s.turretX;
    const ty = h - 42;
    const ax = targetX ?? s.aimX;
    const ay = Math.min(ty - 40, targetY ?? s.aimY);

    const dx = ax - tx;
    const dy = ay - ty;
    const baseAngle = Math.atan2(dy, dx);
    const speed = 560;

    const angles =
      s.cannonLevel === 1
        ? [baseAngle]
        : s.cannonLevel === 2
          ? [baseAngle - 0.1, baseAngle + 0.1]
          : [baseAngle - 0.18, baseAngle, baseAngle + 0.18];

    const boltColor = s.cannonLevel === 3 ? '#F59E0B' : s.cannonLevel === 2 ? '#34D399' : '#38BDF8';
    for (const a of angles) {
      s.bolts.push({
        x: tx + Math.cos(a) * 24,
        y: ty + Math.sin(a) * 24,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        color: boltColor,
      });
    }
    s.fireCooldown = s.cannonLevel === 3 ? 0.14 : 0.18;
    magicSoundFx.playArcadeTick?.();
  }, []);

  const triggerEmpBlast = useCallback(() => {
    const s = simRef.current;
    if (!s.running || s.paused || s.empCharge < 100) return;
    const canvas = canvasRef.current;
    const w = canvas ? canvas.clientWidth || 720 : 720;
    const h = canvas ? canvas.clientHeight || 420 : 420;
    s.empCharge = 0;
    setEmpCharge(0);
    s.empRingRadius = 24;
    s.empRingAlpha = 1;
    let cleared = 0;
    for (const b of s.bugs) {
      spawnExplosion(b.x, b.y, '#F59E0B', 14);
      cleared++;
    }
    s.bugs = [];
    if (cleared > 0) {
      const bonus = cleared * 30;
      s.score += bonus;
      s.xpEarned += cleared * 10;
      s.zapped += cleared;
      setScore(s.score);
      setXpEarned(s.xpEarned);
      pushFloat(w / 2, h / 2, `EMP BLAST +${bonus}!`, '#FBBF24');
    }
    magicSoundFx.playArcadePowerUp?.();
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      const canvas = canvasRef.current;
      const w = canvas ? canvas.clientWidth || 720 : 720;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        simRef.current.turretX = Math.max(40, simRef.current.turretX - 32);
        simRef.current.aimX = simRef.current.turretX;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        simRef.current.turretX = Math.min(w - 40, simRef.current.turretX + 32);
        simRef.current.aimX = simRef.current.turretX;
      } else if (e.key === ' ') {
        e.preventDefault();
        firePlasma(simRef.current.turretX, 80);
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        triggerEmpBlast();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, firePlasma, triggerEmpBlast]);

  // 60fps Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 420;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      if (simRef.current.turretX > w - 32) simRef.current.turretX = w / 2;
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const drawFrame = (now: number) => {
      const s = simRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (now - (s.lastTime || now)) / 1000));
      s.lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const turretY = h - 42;

      if (s.running && !s.paused) {
        if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);
        if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);
        if (s.empRingAlpha > 0) {
          s.empRingRadius += dt * 780;
          s.empRingAlpha = Math.max(0, s.empRingAlpha - dt * 1.9);
        }

        // Spawn glitch bugs
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const r = Math.random();
          const tier: BugTier =
            s.wave >= 3 && r > 0.88
              ? 'boss'
              : s.wave >= 2 && r > 0.65
                ? 'armour'
                : r > 0.45
                  ? 'volt'
                  : 'scout';
          const hp = tier === 'boss' ? 5 : tier === 'armour' ? 3 : tier === 'volt' ? 2 : 1;
          const radius = tier === 'boss' ? 26 : tier === 'armour' ? 21 : 17;
          s.bugs.push({
            id: s.nextId++,
            x: 42 + Math.random() * Math.max(40, w - 84),
            y: -26,
            vx: (Math.random() - 0.5) * (40 + s.wave * 10),
            vy: (55 + s.wave * 14 + Math.random() * 20) * (tier === 'boss' ? 0.65 : 1),
            hp,
            maxHp: hp,
            radius,
            tier,
            wobble: Math.random() * Math.PI * 2,
          });
          s.spawnTimer = Math.max(0.55, 1.35 - s.wave * 0.14);
        }

        // Update plasma bolts
        s.bolts = s.bolts.filter((b) => {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          return b.x > -20 && b.x < w + 20 && b.y > -20 && b.y < h + 20;
        });

        // Update bugs & hit detection
        const survivingBugs: CanvasBug[] = [];
        for (const bug of s.bugs) {
          bug.wobble += dt * 5;
          bug.x += (bug.vx + Math.sin(bug.wobble) * 28) * dt;
          bug.y += bug.vy * dt;
          if (bug.x < bug.radius + 10) {
            bug.x = bug.radius + 10;
            bug.vx = Math.abs(bug.vx);
          } else if (bug.x > w - bug.radius - 10) {
            bug.x = w - bug.radius - 10;
            bug.vx = -Math.abs(bug.vx);
          }

          // Check bolt hits
          let destroyed = false;
          for (let bi = s.bolts.length - 1; bi >= 0; bi--) {
            const bolt = s.bolts[bi];
            const dist = Math.hypot(bolt.x - bug.x, bolt.y - bug.y);
            if (dist < bug.radius + 8) {
              s.bolts.splice(bi, 1);
              bug.hp -= 1;
              spawnExplosion(bolt.x, bolt.y, bolt.color, 6);
              if (bug.hp <= 0) {
                destroyed = true;
                s.zapped += 1;
                s.streak += 1;
                s.bestStreak = Math.max(s.bestStreak, s.streak);
                const mult = Math.min(5, 1 + Math.floor(s.streak / 4));
                const base = bug.tier === 'boss' ? 100 : bug.tier === 'armour' ? 45 : bug.tier === 'volt' ? 30 : 20;
                const pts = base * mult;
                s.score += pts;
                s.xpEarned += bug.tier === 'boss' ? 25 : 8;
                s.empCharge = Math.min(100, s.empCharge + 14);
                const nextWave = Math.min(5, 1 + Math.floor(s.zapped / 12));
                if (nextWave > s.wave) {
                  s.wave = nextWave;
                  setWave(nextWave);
                  magicSoundFx.playArcadeVictory?.();
                } else {
                  magicSoundFx.playArcadeCombo?.(s.streak);
                }
                setScore(s.score);
                setStreak(s.streak);
                setBestStreak(s.bestStreak);
                setXpEarned(s.xpEarned);
                setEmpCharge(s.empCharge);
                spawnExplosion(bug.x, bug.y, bug.tier === 'boss' ? '#F59E0B' : '#34D399', 20);
                pushFloat(bug.x, bug.y - 10, `+${pts}${mult > 1 ? ` ×${mult}` : ''}`, '#FBBF24');
                break;
              }
            }
          }
          if (destroyed) continue;

          // Reached defence line
          if (bug.y >= turretY - 12) {
            s.coreHp = Math.max(0, s.coreHp - 1);
            s.streak = 0;
            s.shakeTimer = 0.25;
            setCoreHp(s.coreHp);
            setStreak(0);
            spawnExplosion(bug.x, turretY, '#EF4444', 18);
            pushFloat(bug.x, turretY - 18, 'CORE HIT!', '#F87171');
            magicSoundFx.playArcadeImpact?.();
            if (s.coreHp <= 0) {
              finishBattle(s.score, s.bestStreak);
            }
            continue;
          }

          survivingBugs.push(bug);
        }
        s.bugs = survivingBugs;

        // Particles & floating text
        s.particles = s.particles.filter((p) => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          return p.life > 0;
        });
        s.floats = s.floats.filter((f) => {
          f.y -= 44 * dt;
          f.life -= dt;
          return f.life > 0;
        });
      }

      // --- RENDER 60FPS CIRCUIT ARENA ---
      ctx.save();
      ctx.scale(dpr, dpr);

      if (s.shakeTimer > 0 && !reducedMotionRef.current) {
        const m = s.shakeTimer * 16;
        ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
      }

      // Ultra-HD Cinematic Sci-Fi Quantum Motherboard Backdrop
      const arenaImg = assetsRef.current.arena;
      if (arenaImg && arenaImg.complete && arenaImg.naturalWidth > 0) {
        const scale = Math.max(w / arenaImg.naturalWidth, h / arenaImg.naturalHeight);
        const dw = arenaImg.naturalWidth * scale;
        const dh = arenaImg.naturalHeight * scale;
        ctx.drawImage(arenaImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
        ctx.fillStyle = 'rgba(6, 11, 24, 0.42)';
        ctx.fillRect(0, 0, w, h);
      } else {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#060B18');
        bg.addColorStop(0.65, '#0F172A');
        bg.addColorStop(1, '#1E3A8A');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
      }

      // Glowing Defence Shield Line
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(0, turretY - 16);
      ctx.lineTo(w, turretY - 16);
      ctx.stroke();
      ctx.setLineDash([]);

      // EMP Shockwave Ring
      if (s.empRingAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = s.empRingAlpha;
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 7;
        ctx.shadowColor = '#F59E0B';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(s.turretX, turretY, s.empRingRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Render Plasma Bolts with Volumetric Glow
      for (const b of s.bolts) {
        ctx.save();
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 18;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Render Photorealistic 3D Sci-Fi Glitch Bugs & Boss Drones
      for (const bug of s.bugs) {
        const ringColor =
          bug.tier === 'boss'
            ? '#F59E0B'
            : bug.tier === 'armour'
              ? '#EF4444'
              : bug.tier === 'volt'
                ? '#38BDF8'
                : '#34D399';
        const sprite = bug.tier === 'boss' || bug.tier === 'armour' ? assetsRef.current.boss : assetsRef.current.bug;
        const drawR = bug.radius + 5;

        ctx.save();
        ctx.shadowColor = ringColor;
        ctx.shadowBlur = 20;
        if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          ctx.beginPath();
          ctx.arc(bug.x, bug.y, drawR, 0, Math.PI * 2);
          ctx.closePath();
          ctx.save();
          ctx.clip();
          ctx.drawImage(sprite, bug.x - drawR, bug.y - drawR, drawR * 2, drawR * 2);
          ctx.restore();
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = ringColor;
          ctx.beginPath();
          ctx.arc(bug.x, bug.y, drawR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Multi-HP bar above tough bugs
        if (bug.maxHp > 1) {
          const bw = drawR * 2;
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(bug.x - bw / 2, bug.y - drawR - 10, bw, 5);
          ctx.fillStyle = '#FBBF24';
          ctx.fillRect(bug.x - bw / 2, bug.y - drawR - 10, bw * (bug.hp / bug.maxHp), 5);
        }
        ctx.restore();
      }

      // Render Photorealistic 3D Sci-Fi Plasma Turret
      const angle = Math.atan2(Math.min(turretY - 30, s.aimY) - turretY, s.aimX - s.turretX);
      const turretImg = assetsRef.current.turret;
      ctx.save();
      ctx.translate(s.turretX, turretY);
      ctx.rotate(angle + Math.PI / 2);

      // Glowing twin energy barrels
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-4, -36, 8, 18);

      const tr = 28;
      if (turretImg && turretImg.complete && turretImg.naturalWidth > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, tr, 0, Math.PI * 2);
        ctx.closePath();
        ctx.save();
        ctx.clip();
        ctx.drawImage(turretImg, -tr, -tr, tr * 2, tr * 2);
        ctx.restore();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1E3A8A';
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, tr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Particles & Floating Labels
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const f of s.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.fillStyle = f.color;
        ctx.font = '900 14px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [finishBattle]);

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    simRef.current.aimX = x;
    simRef.current.aimY = y;
    simRef.current.turretX = Math.max(36, Math.min(rect.width - 36, x));
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    handleCanvasMove(e);
    const rect = e.currentTarget.getBoundingClientRect();
    firePlasma(e.clientX - rect.left, e.clientY - rect.top);
  };

  const openPowerUpQuiz = () => {
    if (questions.length === 0 || cannonLevel >= 3) return;
    simRef.current.paused = true;
    setQuizFeedback(null);
    setActiveQuizIdx((prev) => (prev + 1) % questions.length);
    setPhase('quiz');
  };

  const activeQuestion = questions[activeQuizIdx % Math.max(1, questions.length)];
  const comboMult = Math.min(5, 1 + Math.floor(streak / 4));
  const stars = score >= 800 ? 3 : score >= 350 ? 2 : score > 0 ? 1 : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="tactile-btn-secondary min-h-[48px] px-4 text-xs font-extrabold"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Back to Arcade</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-900/90 px-3 py-1.5 font-mono text-xs font-extrabold text-amber-300">
            <Crosshair className="h-3.5 w-3.5" />
            <span>Wave {wave} · Lv.{cannonLevel} Cannon</span>
          </span>
          {(phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={() => {
                const next = !simRef.current.paused;
                simRef.current.paused = next;
                setPhase(next ? 'paused' : 'playing');
              }}
              className="tactile-btn-secondary min-h-[48px] px-4 text-xs font-extrabold"
            >
              {phase === 'paused' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              <span>{phase === 'paused' ? 'Resume' : 'Pause'}</span>
            </button>
          )}
        </div>
      </div>

      <GameTelemetryBar
        combo={comboMult}
        xpEarned={xpEarned}
        items={[
          { label: 'Score', value: score.toLocaleString(), tone: 'blue' },
          { label: 'Best', value: Math.max(highScore, score).toLocaleString(), tone: 'amber' },
          { label: 'Core HP', value: `${'❤️'.repeat(coreHp)}${'🖤'.repeat(Math.max(0, MAX_CORE_HP - coreHp))}`, tone: 'rose' },
          { label: 'Streak', value: `${streak}`, tone: 'emerald' },
        ]}
      />

      <div className="relative overflow-hidden rounded-3xl border-2 border-blue-900/40 dark:border-amber-400/35 bg-slate-950 shadow-2xl">
        <canvas
          ref={canvasRef}
          onPointerMove={handleCanvasMove}
          onPointerDown={handleCanvasDown}
          className="block h-[390px] sm:h-[450px] w-full cursor-crosshair touch-none"
          aria-label="Bug Buster 60fps interactive plasma shooter canvas"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-6 text-center backdrop-blur-md">
            <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 font-mono text-xs font-black text-slate-950">
              <Sparkles className="h-3.5 w-3.5" />
              <span>60FPS PLASMA DEFENCE SHOOTER</span>
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Bug Buster: Cyber Turret
            </h2>
            <p className="mt-2 max-w-md text-xs sm:text-sm font-medium text-blue-100 leading-relaxed">
              <strong>Aim &amp; Tap / Click</strong> anywhere on the circuit board (or use <strong>Arrow Keys + Space</strong>) to blast incoming Glitch Bugs. Upgrade to <strong>Twin &amp; Triple Cannons</strong> by solving Computing Power-Up challenges!
            </p>
            <button
              type="button"
              onClick={startBattle}
              className="mt-5 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-700 bg-amber-400 px-8 text-base font-black text-slate-950 shadow-xl hover:bg-amber-300 active:border-b-0 active:translate-y-[3px]"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              <span>Launch Turret</span>
            </button>
          </div>
        )}

        {phase === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-6 text-center backdrop-blur-md">
            <h2 className="font-display text-2xl font-extrabold text-white">Defence Paused</h2>
            <button
              type="button"
              onClick={() => {
                simRef.current.paused = false;
                setPhase('playing');
              }}
              className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-700 bg-amber-400 px-6 text-sm font-black text-slate-950 active:border-b-0 active:translate-y-[3px]"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Resume</span>
            </button>
          </div>
        )}

        {phase === 'quiz' && activeQuestion && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 p-5 text-center backdrop-blur-md overflow-y-auto">
            <span className="rounded-full bg-amber-400 px-3 py-1 font-mono text-xs font-black text-slate-950">
              ⚡ CANNON POWER-UP CHALLENGE
            </span>
            <p className="mt-3 max-w-lg text-sm sm:text-base font-extrabold text-white">
              {activeQuestion.prompt}
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-lg">
              {activeQuestion.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    if (idx === activeQuestion.correctIndex) {
                      const nextLv = Math.min(3, simRef.current.cannonLevel + 1) as 1 | 2 | 3;
                      simRef.current.cannonLevel = nextLv;
                      setCannonLevel(nextLv);
                      simRef.current.empCharge = 100;
                      setEmpCharge(100);
                      magicSoundFx.playArcadeVictory?.();
                      setQuizFeedback(`Correct! Upgraded to Level ${nextLv} Cannon + Full EMP!`);
                      setTimeout(() => {
                        simRef.current.paused = false;
                        setPhase('playing');
                      }, 900);
                    } else {
                      magicSoundFx.playArcadeImpact?.();
                      setQuizFeedback('Not quite — try again or return to battle!');
                    }
                  }}
                  className="min-h-[48px] rounded-xl border border-blue-400/40 bg-blue-900/70 px-3 py-2 text-xs sm:text-sm font-bold text-white hover:bg-blue-800 transition-colors"
                >
                  {opt}
                </button>
              ))}
            </div>
            {quizFeedback && (
              <p className="mt-3 text-xs font-extrabold text-amber-300">{quizFeedback}</p>
            )}
            <button
              type="button"
              onClick={() => {
                simRef.current.paused = false;
                setPhase('playing');
              }}
              className="mt-3 text-xs font-bold text-slate-300 underline"
            >
              Return to Battle
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center backdrop-blur-md">
            <div className="mb-2 flex items-center gap-2">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`h-9 w-9 ${idx <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`}
                />
              ))}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              System Defended!
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2.5 w-full max-w-sm">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3">
                <div className="text-xs font-bold text-blue-200">Score</div>
                <div className="font-mono text-lg font-black text-white">{score}</div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3">
                <div className="text-xs font-bold text-amber-200">Best Streak</div>
                <div className="font-mono text-lg font-black text-amber-300">{bestStreak}</div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3">
                <div className="text-xs font-bold text-emerald-200">XP Earned</div>
                <div className="font-mono text-lg font-black text-emerald-300">+{xpEarned}</div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startBattle}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-700 bg-amber-400 px-6 text-sm font-black text-slate-950 hover:bg-amber-300 active:border-b-0 active:translate-y-[3px]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-b-4 border-blue-950 bg-blue-900 px-6 text-sm font-extrabold text-white hover:bg-blue-800 active:border-b-0 active:translate-y-[3px]"
              >
                <Trophy className="h-4 w-4 text-amber-300" />
                <span>Back to Arcade</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tactile Power-Up & EMP Action Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={triggerEmpBlast}
          disabled={phase !== 'playing' || empCharge < 100}
          className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-b-4 px-4 text-sm font-black transition-all active:border-b-0 active:translate-y-[3px] disabled:opacity-50 ${
            empCharge >= 100
              ? 'border-amber-700 bg-amber-400 text-slate-950 hover:bg-amber-300'
              : 'border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          <Shield className="h-5 w-5 shrink-0" />
          <span>{empCharge >= 100 ? '🔥 FIRE EMP SHOCKWAVE (E)' : `EMP Charging ${empCharge}%`}</span>
        </button>

        <button
          type="button"
          onClick={openPowerUpQuiz}
          disabled={phase !== 'playing' || cannonLevel >= 3 || questions.length === 0}
          className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-900 bg-emerald-700 px-4 text-sm font-extrabold text-white hover:bg-emerald-600 active:border-b-0 active:translate-y-[3px] disabled:opacity-50"
        >
          <Zap className="h-5 w-5 shrink-0 text-amber-300" />
          <span>
            {cannonLevel >= 3 ? 'MAX LEVEL TRIPLE CANNON' : `⚡ Upgrade to Level ${cannonLevel + 1} Cannon`}
          </span>
        </button>
      </div>
    </div>
  );
}
