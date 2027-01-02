import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Shield, Sparkles, Star, Trophy, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dataService } from '../../../services/dataService';
import type { Student } from '../../../types/afl';
import { magicSoundFx } from '../../../utils/magicSoundFx';
import { GameTelemetryBar } from './GameTelemetryBar';

interface PacketDashGameProps {
  student: Student;
  bestScore?: number;
  mainTotalScore?: number;
  onBack: () => void;
}

type LaneIdx = 0 | 1 | 2;
type PacketKind = 'safe' | 'gold' | 'malware';

interface CanvasPacket {
  id: number;
  lane: LaneIdx;
  y: number;
  speed: number;
  kind: PacketKind;
  label: string;
  pulse: number;
}

interface CanvasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface CanvasFloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const LANE_LABELS = ['Port 80 · HTTP', 'Port 443 · HTTPS', 'Port 53 · DNS'] as const;
const SAFE_LABELS = ['IMG', 'TXT', 'HTML', 'CSS', 'JSON', 'PNG'];
const MALWARE_LABELS = ['VIRUS', 'TROJAN', 'PHISH', 'WORM'];
const MAX_LIVES = 4;

export function PacketDashGame({
  student,
  bestScore = 0,
  onBack,
}: PacketDashGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(bestScore);
  const [lives, setLives] = useState(MAX_LIVES);
  const [wave, setWave] = useState(1);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [catches, setCatches] = useState(0);
  const [misses, setMisses] = useState(0);
  const [shieldCooldownPct, setShieldCooldownPct] = useState(100);
  const [shieldActive, setShieldActive] = useState(false);

  // Mutable 60fps simulation state
  const simRef = useRef({
    running: false,
    paused: false,
    targetLane: 1 as LaneIdx,
    shipXNorm: 0.5, // 0..1 smooth interpolated X
    packets: [] as CanvasPacket[],
    particles: [] as CanvasParticle[],
    floats: [] as CanvasFloatText[],
    nextId: 1,
    spawnTimer: 0,
    gridOffset: 0,
    shieldTimer: 0,
    shieldCooldown: 0,
    shakeTimer: 0,
    waveBannerTimer: 0,
    waveBannerText: '',
    score: 0,
    lives: MAX_LIVES,
    wave: 1,
    streak: 0,
    bestStreak: 0,
    xpEarned: 0,
    catches: 0,
    misses: 0,
    lastTime: 0,
  });

  const reducedMotionRef = useRef(false);
  const assetsRef = useRef<{
    arena: HTMLImageElement | null;
    ship: HTMLImageElement | null;
    malware: HTMLImageElement | null;
  }>({ arena: null, ship: null, malware: null });

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    if (typeof Image === 'undefined') return;
    const loadImg = (src: string, key: 'arena' | 'ship' | 'malware') => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        assetsRef.current[key] = img;
      };
      img.src = src;
    };
    loadImg('/assets/games/cover-packet-dash.jpg', 'arena');
    loadImg('/assets/extracted-characters/prop-packet-dash-router-core.jpg', 'ship');
    loadImg('/assets/extracted-characters/prop-pixel-forge-glitch-drone.jpg', 'malware');
  }, []);

  const laneToNormX = (lane: LaneIdx) => (lane + 0.5) / 3;

  const spawnBurst = (x: number, y: number, color: string, count = 18) => {
    if (reducedMotionRef.current) return;
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 70 + Math.random() * 190;
      s.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        size: 2.5 + Math.random() * 3.5,
        color,
      });
    }
  };

  const pushFloat = (x: number, y: number, text: string, color: string) => {
    simRef.current.floats.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
  };

  const finishGame = useCallback((finalScore: number, finalBestStreak: number) => {
    simRef.current.running = false;
    setPhase('gameover');
    setHighScore((prev) => Math.max(prev, finalScore));
    magicSoundFx.playArcadeVictory?.();
    if (finalScore > 0) {
      dataService.recordMiniGameReward(student.code, 'packetDash', finalScore, Math.min(25, Math.floor(finalScore / 20)));
    }
    setBestStreak(finalBestStreak);
  }, [student.code]);

  const startGame = useCallback(() => {
    const s = simRef.current;
    s.running = true;
    s.paused = false;
    s.targetLane = 1;
    s.shipXNorm = 0.5;
    s.packets = [];
    s.particles = [];
    s.floats = [];
    s.spawnTimer = 0.35;
    s.shieldTimer = 0;
    s.shieldCooldown = 0;
    s.shakeTimer = 0;
    s.waveBannerTimer = 1.6;
    s.waveBannerText = 'WAVE 1 · FIBRE HIGHWAY';
    s.score = 0;
    s.lives = MAX_LIVES;
    s.wave = 1;
    s.streak = 0;
    s.bestStreak = 0;
    s.xpEarned = 0;
    s.catches = 0;
    s.misses = 0;
    s.lastTime = performance.now();

    setScore(0);
    setLives(MAX_LIVES);
    setWave(1);
    setStreak(0);
    setBestStreak(0);
    setXpEarned(0);
    setCatches(0);
    setMisses(0);
    setShieldActive(false);
    setShieldCooldownPct(100);
    setPhase('playing');
    magicSoundFx.playArcadePowerUp?.();
  }, []);

  const moveLane = useCallback((delta: -1 | 1) => {
    const s = simRef.current;
    if (!s.running || s.paused) return;
    const next = Math.max(0, Math.min(2, s.targetLane + delta)) as LaneIdx;
    if (next !== s.targetLane) {
      s.targetLane = next;
      magicSoundFx.playArcadeTick?.();
    }
  }, []);

  const setLaneDirect = useCallback((lane: LaneIdx) => {
    const s = simRef.current;
    if (!s.running || s.paused) return;
    if (lane !== s.targetLane) {
      s.targetLane = lane;
      magicSoundFx.playArcadeTick?.();
    }
  }, []);

  const triggerFirewallShield = useCallback(() => {
    const s = simRef.current;
    if (!s.running || s.paused || s.shieldCooldown > 0 || s.shieldTimer > 0) return;
    s.shieldTimer = 1.8;
    s.shieldCooldown = 4.5;
    setShieldActive(true);
    setShieldCooldownPct(0);
    magicSoundFx.playArcadePowerUp?.();
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        moveLane(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        moveLane(1);
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        triggerFirewallShield();
      } else if (e.key === '1') {
        setLaneDirect(0);
      } else if (e.key === '2') {
        setLaneDirect(1);
      } else if (e.key === '3') {
        setLaneDirect(2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, moveLane, setLaneDirect, triggerFirewallShield]);

  // Main 60fps Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 405;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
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
      const shipY = h - 62;
      const laneW = w / 3;

      // Update simulation when playing
      if (s.running && !s.paused) {
        const targetXNorm = laneToNormX(s.targetLane);
        s.shipXNorm += (targetXNorm - s.shipXNorm) * Math.min(1, dt * 16);
        s.gridOffset = (s.gridOffset + dt * (150 + s.wave * 38)) % 44;

        if (s.shieldTimer > 0) {
          s.shieldTimer = Math.max(0, s.shieldTimer - dt);
          if (s.shieldTimer === 0) setShieldActive(false);
        }
        if (s.shieldCooldown > 0) {
          s.shieldCooldown = Math.max(0, s.shieldCooldown - dt);
          setShieldCooldownPct(Math.round(((4.5 - s.shieldCooldown) / 4.5) * 100));
        }
        if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);
        if (s.waveBannerTimer > 0) s.waveBannerTimer = Math.max(0, s.waveBannerTimer - dt);

        // Spawn packets
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const lane = Math.floor(Math.random() * 3) as LaneIdx;
          const r = Math.random();
          const malwareChance = Math.min(0.42, 0.24 + s.wave * 0.04);
          const kind: PacketKind = r < malwareChance ? 'malware' : r > 0.86 ? 'gold' : 'safe';
          const label =
            kind === 'malware'
              ? MALWARE_LABELS[Math.floor(Math.random() * MALWARE_LABELS.length)]
              : kind === 'gold'
                ? 'STAR'
                : SAFE_LABELS[Math.floor(Math.random() * SAFE_LABELS.length)];
          s.packets.push({
            id: s.nextId++,
            lane,
            y: -30,
            speed: (165 + s.wave * 34 + Math.random() * 35),
            kind,
            label,
            pulse: Math.random() * Math.PI * 2,
          });
          s.spawnTimer = Math.max(0.42, 1.08 - s.wave * 0.11);
        }

        // Update packets & collisions
        const shipX = s.shipXNorm * w;
        const remaining: CanvasPacket[] = [];
        for (const p of s.packets) {
          p.y += p.speed * dt;
          p.pulse += dt * 6;
          const px = laneToNormX(p.lane) * w;
          const distY = Math.abs(p.y - shipY);
          const distX = Math.abs(px - shipX);

          if (distY < 34 && distX < laneW * 0.38) {
            if (p.kind === 'malware') {
              if (s.shieldTimer > 0) {
                const mult = Math.min(5, 1 + Math.floor(s.streak / 3));
                const pts = 40 * mult;
                s.score += pts;
                s.streak += 1;
                s.bestStreak = Math.max(s.bestStreak, s.streak);
                s.xpEarned += 15;
                s.catches += 1;
                setScore(s.score);
                setStreak(s.streak);
                setBestStreak(s.bestStreak);
                setXpEarned(s.xpEarned);
                setCatches(s.catches);
                spawnBurst(px, p.y, '#F59E0B', 24);
                pushFloat(px, p.y - 12, `BLOCKED +${pts}`, '#FBBF24');
                magicSoundFx.playArcadeCombo?.(s.streak);
              } else {
                s.lives = Math.max(0, s.lives - 1);
                s.streak = 0;
                s.misses += 1;
                s.shakeTimer = 0.28;
                setLives(s.lives);
                setStreak(0);
                setMisses(s.misses);
                spawnBurst(px, p.y, '#EF4444', 22);
                pushFloat(px, p.y - 12, 'MALWARE HIT!', '#F87171');
                magicSoundFx.playArcadeImpact?.();
                if (s.lives <= 0) {
                  finishGame(s.score, s.bestStreak);
                }
              }
            } else {
              s.streak += 1;
              s.bestStreak = Math.max(s.bestStreak, s.streak);
              const mult = Math.min(5, 1 + Math.floor(s.streak / 3));
              const base = p.kind === 'gold' ? 50 : 15;
              const pts = base * mult;
              s.score += pts;
              s.xpEarned += p.kind === 'gold' ? 20 : 8;
              s.catches += 1;

              const nextWave = Math.min(5, 1 + Math.floor(s.catches / 10));
              if (nextWave > s.wave) {
                s.wave = nextWave;
                s.waveBannerTimer = 1.8;
                s.waveBannerText = `WAVE ${nextWave} · TURBO SPEED!`;
                setWave(nextWave);
                magicSoundFx.playArcadeVictory?.();
              } else if (p.kind === 'gold') {
                magicSoundFx.playArcadePowerUp?.();
              } else {
                magicSoundFx.playArcadeCombo?.(s.streak);
              }

              setScore(s.score);
              setStreak(s.streak);
              setBestStreak(s.bestStreak);
              setXpEarned(s.xpEarned);
              setCatches(s.catches);
              spawnBurst(px, p.y, p.kind === 'gold' ? '#F59E0B' : '#38BDF8', p.kind === 'gold' ? 26 : 16);
              pushFloat(px, p.y - 10, `+${pts}${mult > 1 ? ` ×${mult}` : ''}`, p.kind === 'gold' ? '#FBBF24' : '#7DD3FC');
            }
            continue;
          }

          if (p.y > h + 36) {
            if (p.kind === 'safe') {
              s.streak = 0;
              s.misses += 1;
              setStreak(0);
              setMisses(s.misses);
            }
            continue;
          }
          remaining.push(p);
        }
        s.packets = remaining;

        // Update particles
        s.particles = s.particles.filter((pt) => {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          return pt.life > 0;
        });

        // Update floating texts
        s.floats = s.floats.filter((fl) => {
          fl.y -= 48 * dt;
          fl.life -= dt;
          return fl.life > 0;
        });
      }

      // --- RENDER 60FPS ARCADE SCENE ---
      ctx.save();
      ctx.scale(dpr, dpr);

      if (s.shakeTimer > 0 && !reducedMotionRef.current) {
        const mag = s.shakeTimer * 18;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Ultra-HD Cinematic Sci-Fi Fibre-Optic Highway Backdrop
      const arenaImg = assetsRef.current.arena;
      if (arenaImg && arenaImg.complete && arenaImg.naturalWidth > 0) {
        const scale = Math.max(w / arenaImg.naturalWidth, h / arenaImg.naturalHeight);
        const dw = arenaImg.naturalWidth * scale;
        const dh = arenaImg.naturalHeight * scale;
        ctx.drawImage(arenaImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
        ctx.fillStyle = 'rgba(6, 11, 24, 0.48)';
        ctx.fillRect(0, 0, w, h);
      } else {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#060B18');
        bg.addColorStop(0.55, '#0F172A');
        bg.addColorStop(1, '#1E3A8A');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
      }

      // Scrolling horizontal fibre-optic speed lines
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.18)';
      ctx.lineWidth = 1;
      for (let y = s.gridOffset; y < h; y += 44) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // 3 Glowing Highway Lanes
      for (let i = 0; i < 3; i++) {
        const lx = i * laneW;
        const isCurrent = s.targetLane === i && s.running;
        if (isCurrent) {
          const laneGlow = ctx.createLinearGradient(lx, 0, lx, h);
          laneGlow.addColorStop(0, 'rgba(37, 84, 212, 0.06)');
          laneGlow.addColorStop(1, 'rgba(245, 158, 11, 0.22)');
          ctx.fillStyle = laneGlow;
          ctx.fillRect(lx + 2, 0, laneW - 4, h);
        }

        if (i > 0) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
          ctx.setLineDash([10, 10]);
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, h);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = isCurrent ? 'rgba(245, 158, 11, 0.94)' : 'rgba(15, 23, 42, 0.8)';
        const pillW = Math.min(laneW - 16, 140);
        const pillX = lx + (laneW - pillW) / 2;
        ctx.beginPath();
        ctx.roundRect(pillX, 10, pillW, 24, 12);
        ctx.fill();
        ctx.fillStyle = isCurrent ? '#0F172A' : '#E2E8F0';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(LANE_LABELS[i], lx + laneW / 2, 22);
      }

      // Render Packets & 3D Malware Drones
      const malwareImg = assetsRef.current.malware;
      for (const p of s.packets) {
        const px = laneToNormX(p.lane) * w;
        const r = p.kind === 'malware' ? 23 : p.kind === 'gold' ? 20 : 18;
        const glow = p.kind === 'malware' ? '#EF4444' : p.kind === 'gold' ? '#F59E0B' : '#38BDF8';

        ctx.save();
        ctx.shadowColor = glow;
        ctx.shadowBlur = 20;
        if (p.kind === 'malware' && malwareImg && malwareImg.complete && malwareImg.naturalWidth > 0) {
          ctx.beginPath();
          ctx.arc(px, p.y, r, 0, Math.PI * 2);
          ctx.closePath();
          ctx.save();
          ctx.clip();
          ctx.drawImage(malwareImg, px - r, p.y - r, r * 2, r * 2);
          ctx.restore();
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = p.kind === 'malware' ? '#DC2626' : p.kind === 'gold' ? '#F59E0B' : '#2563EB';
          ctx.beginPath();
          ctx.arc(px, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = p.kind === 'gold' ? '#0F172A' : '#FFFFFF';
          ctx.font = '800 10px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.label, px, p.y);
        }
        ctx.restore();
      }

      // Render Photorealistic 3D Quantum Router Core Ship
      const shipX = s.shipXNorm * w;
      const shipImg = assetsRef.current.ship;
      ctx.save();
      const flameH = 16 + Math.sin(now * 0.03) * 6;
      const flameGrad = ctx.createLinearGradient(shipX, shipY + 22, shipX, shipY + 22 + flameH);
      flameGrad.addColorStop(0, '#FBBF24');
      flameGrad.addColorStop(1, 'rgba(37, 84, 212, 0)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(shipX - 11, shipY + 22);
      ctx.lineTo(shipX + 11, shipY + 22);
      ctx.lineTo(shipX, shipY + 24 + flameH);
      ctx.closePath();
      ctx.fill();

      if (s.shieldTimer > 0) {
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 3.5;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.shadowColor = '#F59E0B';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(shipX, shipY, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const sr = 28;
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 20;
      if (shipImg && shipImg.complete && shipImg.naturalWidth > 0) {
        ctx.beginPath();
        ctx.arc(shipX, shipY, sr, 0, Math.PI * 2);
        ctx.closePath();
        ctx.save();
        ctx.clip();
        ctx.drawImage(shipImg, shipX - sr, shipY - sr, sr * 2, sr * 2);
        ctx.restore();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1E3A8A';
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(shipX, shipY, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Render Particles
      for (const pt of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Render Floating Score Popups
      for (const fl of s.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
        ctx.fillStyle = fl.color;
        ctx.font = '900 14px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      // Wave Banner
      if (s.waveBannerTimer > 0 && s.running) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, s.waveBannerTimer);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(w / 2 - 140, h / 2 - 24, 280, 48, 24);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FBBF24';
        ctx.font = '900 15px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.waveBannerText, w / 2, h / 2);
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
  }, [finishGame]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const lane = Math.min(2, Math.max(0, Math.floor(relX * 3))) as LaneIdx;
    setLaneDirect(lane);
  };

  const comboMult = Math.min(5, 1 + Math.floor(streak / 3));
  const totalAttempts = catches + misses;
  const accuracyPct = totalAttempts > 0 ? Math.round((catches / totalAttempts) * 100) : 100;
  const stars = score >= 600 ? 3 : score >= 250 ? 2 : score > 0 ? 1 : 0;

  return (
    <div className="space-y-4">
      {/* Top Arcade Cabinet Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="tactile-btn-secondary min-h-[48px] px-4 text-xs font-extrabold"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Back to Arcade</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-900/90 px-3 py-1.5 font-mono text-xs font-extrabold text-amber-300 shadow-xs">
            <Zap className="h-3.5 w-3.5" />
            <span>Wave {wave} / 5</span>
          </span>
          {phase === 'playing' || phase === 'paused' ? (
            <button
              type="button"
              onClick={() => {
                const nextPaused = !simRef.current.paused;
                simRef.current.paused = nextPaused;
                setPhase(nextPaused ? 'paused' : 'playing');
              }}
              className="tactile-btn-secondary min-h-[48px] px-4 text-xs font-extrabold"
            >
              {phase === 'paused' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              <span>{phase === 'paused' ? 'Resume' : 'Pause'}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Supreme Liquid Glass Telemetry HUD */}
      <GameTelemetryBar
        combo={comboMult}
        xpEarned={xpEarned}
        accuracyPct={accuracyPct}
        items={[
          { label: 'Score', value: score.toLocaleString(), tone: 'blue' },
          { label: 'Best', value: Math.max(highScore, score).toLocaleString(), tone: 'amber' },
          { label: 'Shields', value: `${'❤️'.repeat(lives)}${'🖤'.repeat(Math.max(0, MAX_LIVES - lives))}`, tone: 'rose' },
          { label: 'Streak', value: `${streak}`, tone: 'emerald' },
        ]}
      />

      {/* Full-Canvas 60fps Interactive Arcade Arena */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-blue-900/40 dark:border-amber-400/35 bg-slate-950 shadow-2xl">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointer}
          className="block h-[380px] sm:h-[440px] w-full cursor-pointer touch-none"
          aria-label="Packet Dash 60fps interactive arcade canvas"
        />

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-6 text-center backdrop-blur-md">
            <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 font-mono text-xs font-black text-slate-950">
              <Sparkles className="h-3.5 w-3.5" />
              <span>60FPS FIBRE-OPTIC ARCADE</span>
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Packet Dash: Turbo Router
            </h2>
            <p className="mt-2 max-w-md text-xs sm:text-sm font-medium text-blue-100 leading-relaxed">
              Glide across 3 network ports with <strong>Arrow Keys</strong> or <strong>Tap</strong>. Catch <strong>Blue Data</strong> &amp; <strong>Gold Stars</strong>, and trigger your <strong>Firewall Shield (Space)</strong> to smash Red Malware!
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-700 bg-amber-400 px-8 text-base font-black text-slate-950 shadow-xl transition-all hover:bg-amber-300 active:border-b-0 active:translate-y-[3px]"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              <span>Start Mission</span>
            </button>
          </div>
        )}

        {/* Paused Overlay */}
        {phase === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-6 text-center backdrop-blur-md">
            <h2 className="font-display text-2xl font-extrabold text-white">Mission Paused</h2>
            <button
              type="button"
              onClick={() => {
                simRef.current.paused = false;
                setPhase('playing');
              }}
              className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-700 bg-amber-400 px-6 text-sm font-black text-slate-950 active:border-b-0 active:translate-y-[3px]"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Resume Mission</span>
            </button>
          </div>
        )}

        {/* 3-Star Victory / Game Over Podium */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center backdrop-blur-md">
            <div className="mb-2 flex items-center gap-2">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`h-9 w-9 ${idx <= stars ? 'fill-amber-400 text-amber-400 drop-shadow-md' : 'text-slate-600'}`}
                />
              ))}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Mission Complete!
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
                onClick={startGame}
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

      {/* Tactile On-Screen Arcade Controls (Desktop + Tablet + Mobile) */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => moveLane(-1)}
          disabled={phase !== 'playing'}
          className="tactile-btn-secondary min-h-[52px] text-sm font-extrabold disabled:opacity-50"
        >
          <ChevronLeft className="h-5 w-5" />
          <span>Left Lane</span>
        </button>

        <button
          type="button"
          onClick={triggerFirewallShield}
          disabled={phase !== 'playing' || shieldCooldownPct < 100}
          className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-b-4 px-4 text-sm font-black transition-all active:border-b-0 active:translate-y-[3px] disabled:opacity-50 ${
            shieldActive
              ? 'border-emerald-800 bg-emerald-500 text-slate-950'
              : shieldCooldownPct >= 100
                ? 'border-amber-700 bg-amber-400 text-slate-950 hover:bg-amber-300'
                : 'border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          <Shield className="h-5 w-5 shrink-0" />
          <span>
            {shieldActive
              ? 'SHIELD ACTIVE!'
              : shieldCooldownPct >= 100
                ? 'Firewall Pulse'
                : `Charging ${shieldCooldownPct}%`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => moveLane(1)}
          disabled={phase !== 'playing'}
          className="tactile-btn-secondary min-h-[52px] text-sm font-extrabold disabled:opacity-50"
        >
          <span>Right Lane</span>
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
