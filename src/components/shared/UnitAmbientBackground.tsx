import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import {
  type ActiveUnitInput,
  AMBIENT_THEMES,
  type AmbientThemeDefinition,
  resolveAmbientThemeKey,
  resolveUnitCardBackgroundImage,
  useGlobalAmbientUnit,
} from '../../utils/ambientUnitContext';
import { useColorMode } from '../../utils/colorMode';
import {
  AnimatedPlatformCharacter,
  type CharacterAction,
  RIG_CHARACTER_IDS,
  RIG_CHARACTER_NAMES,
  type RigCharacterId,
} from './AnimatedPlatformCharacter';

interface BouncingCharacterSlot {
  instanceKey: string;
  character: RigCharacterId;
  lane: 'left' | 'right' | 'bottom';
  sizePx: number;
  initialLeft: number;
  initialTop: number;
  phaseOffset: number;
}

interface CharacterPhysicsState {
  lane: 'left' | 'right' | 'bottom';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  facing: 1 | -1;
  pausedUntil: number;
}

interface ActiveAction {
  kind: Exclude<CharacterAction, 'walk'>;
  seq: number;
  durationMs: number;
}

const IDLE_FUN_ACTIONS: readonly Exclude<CharacterAction, 'walk'>[] = ['wave', 'giggle', 'wink', 'dance'];

function shuffleCharacters(prevFirstId?: RigCharacterId): RigCharacterId[] {
  const arr = [...RIG_CHARACTER_IDS];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (prevFirstId && arr[0] === prevFirstId && arr.length > 1) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

interface SparkleDef {
  id: string;
  leftPct: number;
  topPct: number;
  sizePx: number;
  delaySec: number;
  durationSec: number;
  primary: boolean;
}

interface FrostedTileDef {
  id: string;
  leftPct: number;
  topPct: number;
  sizePx: number;
  rotateDeg: number;
  durationSec: number;
  delaySec: number;
}

const SPARKLES: readonly SparkleDef[] = [
  { id: 'sp1', leftPct: 6, topPct: 14, sizePx: 14, delaySec: -0.6, durationSec: 4.8, primary: true },
  { id: 'sp2', leftPct: 14, topPct: 62, sizePx: 10, delaySec: -2.1, durationSec: 5.4, primary: false },
  { id: 'sp3', leftPct: 24, topPct: 24, sizePx: 9, delaySec: -3.2, durationSec: 6.1, primary: true },
  { id: 'sp4', leftPct: 76, topPct: 18, sizePx: 11, delaySec: -1.4, durationSec: 5.2, primary: false },
  { id: 'sp5', leftPct: 86, topPct: 48, sizePx: 14, delaySec: -2.8, durationSec: 4.6, primary: true },
  { id: 'sp6', leftPct: 92, topPct: 78, sizePx: 10, delaySec: -0.9, durationSec: 5.8, primary: false },
  { id: 'sp7', leftPct: 9, topPct: 84, sizePx: 12, delaySec: -3.9, durationSec: 5.0, primary: true },
  { id: 'sp8', leftPct: 89, topPct: 14, sizePx: 11, delaySec: -1.8, durationSec: 6.3, primary: true },
];

const FROSTED_TILES: readonly FrostedTileDef[] = [
  { id: 'ft1', leftPct: 3, topPct: 18, sizePx: 42, rotateDeg: 18, durationSec: 18, delaySec: -2 },
  { id: 'ft2', leftPct: 8, topPct: 74, sizePx: 30, rotateDeg: -22, durationSec: 22, delaySec: -8 },
  { id: 'ft3', leftPct: 91, topPct: 24, sizePx: 38, rotateDeg: 26, durationSec: 20, delaySec: -5 },
  { id: 'ft4', leftPct: 88, topPct: 68, sizePx: 32, rotateDeg: -14, durationSec: 24, delaySec: -12 },
];

interface MarginBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const MAX_AMBIENT_CHARACTERS = 2;

interface MeasuredContentRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  vw: number;
  vh: number;
  bottomBarHeight: number;
  hasLeftGutter: boolean;
  hasRightGutter: boolean;
  bitBotPillLeft: number;
  bitBotPillTop: number;
}

function measureContentRect(sizeHint = 64): MeasuredContentRect {
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const mainEl = document.querySelector('main');
  let left: number;
  let right: number;
  let top: number;
  let bottom: number;

  if (mainEl) {
    const r = mainEl.getBoundingClientRect();
    if (r.width > 120 && r.width < vw) {
      left = r.left;
      right = r.right;
      top = r.top;
      bottom = r.bottom;
    } else {
      const fallbackWidth = Math.min(vw * 0.92, 1024);
      left = Math.max(0, (vw - fallbackWidth) / 2);
      right = left + fallbackWidth;
      top = 68;
      bottom = vh - 68;
    }
  } else {
    const fallbackWidth = Math.min(vw * 0.92, 1024);
    left = Math.max(0, (vw - fallbackWidth) / 2);
    right = left + fallbackWidth;
    top = 68;
    bottom = vh - 68;
  }

  let bottomBarHeight = 0;
  const fixedBottomCandidates = document.querySelectorAll('nav.fixed, footer.fixed, [data-bottom-nav="true"]');
  fixedBottomCandidates.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width > 120 && r.height > 20 && r.height < 200 && r.bottom >= vh - 12 && r.top >= vh * 0.5) {
      bottomBarHeight = Math.max(bottomBarHeight, Math.ceil(vh - r.top));
    }
  });

  let bitBotPillLeft = vw;
  let bitBotPillTop = vh;
  const bitBotPill = document.querySelector('button[aria-label="Preview all BitBot movements"]');
  if (bitBotPill) {
    const br = bitBotPill.getBoundingClientRect();
    if (br.width > 0 && br.height > 0) {
      bitBotPillLeft = Math.max(0, br.left - 12);
      bitBotPillTop = Math.max(0, br.top - 10);
    }
  }

  const edgePad = 8;
  const contentGap = 8;
  const hasLeftGutter = left - contentGap - sizeHint > edgePad + 8;
  const hasRightGutter = vw - edgePad - sizeHint > right + contentGap + 8;

  return {
    left,
    right,
    top,
    bottom,
    vw,
    vh,
    bottomBarHeight,
    hasLeftGutter,
    hasRightGutter,
    bitBotPillLeft,
    bitBotPillTop,
  };
}

function getBoundsForLane(
  lane: 'left' | 'right' | 'bottom',
  size: number,
  rect: MeasuredContentRect
): MarginBounds {
  const safeTop = 76;
  const edgePad = 10;
  const contentGap = 8;
  const bottomSafeReserve = Math.max(14, rect.bottomBarHeight + 12);
  const safeMaxBottomY = Math.max(safeTop, rect.vh - bottomSafeReserve - size);

  if (lane === 'left') {
    const usableRight = rect.left - contentGap - size;
    if (usableRight > edgePad + 8) {
      return {
        minX: edgePad,
        maxX: usableRight,
        minY: safeTop,
        maxY: Math.max(safeTop + 10, safeMaxBottomY),
      };
    }
    return {
      minX: edgePad,
      maxX: Math.max(edgePad + 12, Math.floor(rect.vw * 0.42) - size),
      minY: Math.max(safeTop, safeMaxBottomY - 6),
      maxY: safeMaxBottomY,
    };
  }

  if (lane === 'right') {
    const usableLeft = rect.right + contentGap;
    const rightLimit =
      safeMaxBottomY + size > rect.bitBotPillTop
        ? Math.min(rect.vw - edgePad - size, rect.bitBotPillLeft - size)
        : rect.vw - edgePad - size;
    if (rightLimit > usableLeft + 8) {
      return {
        minX: usableLeft,
        maxX: rightLimit,
        minY: safeTop,
        maxY: Math.max(safeTop + 10, safeMaxBottomY),
      };
    }
    const compactMinX = Math.max(edgePad + 12, Math.floor(rect.vw * 0.48));
    const compactMaxX = Math.max(
      compactMinX + 8,
      Math.min(rect.vw - size - edgePad, rect.bitBotPillLeft - size)
    );
    return {
      minX: Math.min(compactMinX, compactMaxX),
      maxX: compactMaxX,
      minY: Math.max(safeTop, safeMaxBottomY - 6),
      maxY: safeMaxBottomY,
    };
  }

  const bottomMaxX = Math.max(
    edgePad + 20,
    Math.min(rect.vw - size - edgePad, rect.bitBotPillLeft - size)
  );
  return {
    minX: edgePad,
    maxX: bottomMaxX,
    minY: Math.max(safeTop, safeMaxBottomY - 6),
    maxY: safeMaxBottomY,
  };
}

function ThemeWatermarkLayer({
  kind,
  color,
}: {
  kind: AmbientThemeDefinition['watermarkKind'];
  color: string;
}) {
  if (kind === 'none') return null;

  if (kind === 'coding') {
    return (
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <g fill={color} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontWeight="800">
          <text x="85" y="210" fontSize="64">{'{ }'}</text>
          <text x="1240" y="280" fontSize="58">{'</>'}</text>
          <text x="1180" y="760" fontSize="64">{'{ }'}</text>
          <text x="110" y="740" fontSize="48">{'[ ]'}</text>
        </g>
        <g fill="none" stroke={color} strokeWidth="2.5">
          <rect x="64" y="420" width="90" height="36" rx="10" />
          <path d="M90 456 v8 h20 v-8" />
          <rect x="1275" y="510" width="92" height="36" rx="10" />
          <path d="M1302 546 v8 h20 v-8" />
        </g>
      </svg>
    );
  }

  if (kind === 'systems') {
    return (
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <g fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M0 200 H140 L190 250 H280" />
          <circle cx="286" cy="250" r="6" />
          <path d="M0 640 H120 L165 595 H235" />
          <circle cx="242" cy="595" r="6" />
          <path d="M1440 240 H1290 L1240 290 H1160" />
          <circle cx="1154" cy="290" r="6" />
          <path d="M1440 690 H1280 L1235 645 H1175" />
          <circle cx="1168" cy="645" r="6" />
        </g>
      </svg>
    );
  }

  if (kind === 'media') {
    return (
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <g fill={color}>
          <rect x="82" y="210" width="22" height="22" rx="4" />
          <rect x="110" y="236" width="16" height="16" rx="3" />
          <rect x="1310" y="210" width="22" height="22" rx="4" />
          <rect x="1282" y="238" width="18" height="18" rx="4" />
          <path d="M126 680 l6 16 l16 6 l-16 6 l-6 16 l-6 -16 l-16 -6 l16 -6 z" />
          <path d="M1290 660 l7 18 l18 7 l-18 7 l-7 18 l-7 -18 l-18 -7 l18 -7 z" />
        </g>
      </svg>
    );
  }

  if (kind === 'data') {
    return (
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <g fill={color}>
          <rect x="80" y="640" width="18" height="60" rx="5" />
          <rect x="108" y="610" width="18" height="90" rx="5" />
          <rect x="136" y="575" width="18" height="125" rx="5" />
          <rect x="1270" y="245" width="18" height="55" rx="5" />
          <rect x="1298" y="215" width="18" height="85" rx="5" />
          <rect x="1326" y="185" width="18" height="115" rx="5" />
        </g>
        <g fill="none" stroke={color} strokeWidth="2.5">
          <circle cx="110" cy="240" r="14" />
          <circle cx="170" cy="200" r="10" />
          <circle cx="170" cy="280" r="10" />
          <path d="M123 234 L161 206 M123 246 L161 274" />
          <circle cx="1310" cy="640" r="14" />
          <circle cx="1250" cy="690" r="10" />
          <path d="M1298 650 L1258 683" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <g fill="none" stroke={color} strokeWidth="2">
        <circle cx="140" cy="260" r="56" />
        <circle cx="140" cy="260" r="88" strokeDasharray="8 8" />
        <path d="M140 228 l26 10 v22 c0 18 -11 32 -26 38 c-15 -6 -26 -20 -26 -38 v-22 z" />
        <circle cx="1300" cy="640" r="56" />
        <circle cx="1300" cy="640" r="88" strokeDasharray="8 8" />
        <path d="M1300 608 l26 10 v22 c0 18 -11 32 -26 38 c-15 -6 -26 -20 -26 -38 v-22 z" />
      </g>
    </svg>
  );
}

export interface UnitAmbientBackgroundProps {
  activeUnit?: ActiveUnitInput;
  stageKey?: string;
  reducedMotion?: boolean;
  highContrast?: boolean;
}

/**
 * Global, unit-reactive animated silk-wave background featuring full-body,
 * frameless articulated platform characters that genuinely walk, turn to face
 * where they go, blink, smile, wave their real arms, giggle, wink, dance, and
 * react when bumping into one another across the outer page margins.
 */
export function UnitAmbientBackground({
  activeUnit: activeUnitProp,
  stageKey = 'default',
  reducedMotion = false,
  highContrast = false,
}: UnitAmbientBackgroundProps) {
  const { isDark } = useColorMode();
  const globalCtx = useGlobalAmbientUnit();

  const resolvedUnit = activeUnitProp !== undefined ? activeUnitProp : globalCtx.activeUnit;
  const themeKey = useMemo(
    () => resolveAmbientThemeKey(resolvedUnit, globalCtx.contextHint),
    [resolvedUnit, globalCtx.contextHint]
  );
  const theme = AMBIENT_THEMES[themeKey];

  const pageSignature = `${stageKey}::${globalCtx.pageKey}`;
  const prevFirstIdRef = useRef<RigCharacterId | undefined>(undefined);
  const [slots, setSlots] = useState<BouncingCharacterSlot[]>([]);
  const [hasSideGutters, setHasSideGutters] = useState<boolean>(false);
  const [actions, setActions] = useState<Record<string, ActiveAction>>({});
  const [facings, setFacings] = useState<Record<string, 1 | -1>>({});
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const physicsRef = useRef<Record<string, CharacterPhysicsState>>({});
  const timersRef = useRef<Record<string, number>>({});
  const seqRef = useRef(0);
  const bumpCooldownRef = useRef<Record<string, number>>({});

  const triggerAction = (key: string, kind: Exclude<CharacterAction, 'walk'>, durationMs = 1750) => {
    if (reducedMotion || highContrast) return;
    seqRef.current += 1;
    const seq = seqRef.current;

    if (timersRef.current[key]) {
      window.clearTimeout(timersRef.current[key]);
    }

    const p = physicsRef.current[key];
    if (p) {
      // Briefly pause walking so the character clearly stands, smiles, waves, giggles, or dances
      p.pausedUntil = performance.now() + Math.min(durationMs * 0.85, 1350);
    }

    setActions((prev) => ({
      ...prev,
      [key]: { kind, seq, durationMs },
    }));

    timersRef.current[key] = window.setTimeout(() => {
      setActions((prev) => {
        if (prev[key]?.seq !== seq) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
      delete timersRef.current[key];
    }, durationMs);
  };

  useEffect(() => {
    const picked = shuffleCharacters(prevFirstIdRef.current).slice(0, MAX_AMBIENT_CHARACTERS);
    prevFirstIdRef.current = picked[0];

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const baseSize = vw < 1280 ? 54 : 70;
    const rect: MeasuredContentRect =
      typeof window !== 'undefined'
        ? measureContentRect(baseSize)
        : {
            left: 128,
            right: 1152,
            top: 68,
            bottom: vh - 68,
            vw,
            vh,
            bottomBarHeight: 0,
            hasLeftGutter: true,
            hasRightGutter: true,
            bitBotPillLeft: vw - 140,
            bitBotPillTop: vh - 64,
          };

    setHasSideGutters(rect.hasLeftGutter || rect.hasRightGutter);

    const nextSlots: BouncingCharacterSlot[] = picked.map((character, idx) => {
      const lane: 'left' | 'right' = idx % 2 === 0 ? 'left' : 'right';
      const sizePx = Math.round(baseSize + (vw < 1280 ? 0 : Math.random() * 10));
      const bounds = getBoundsForLane(lane, sizePx, rect);
      const initialLeft = bounds.minX + Math.random() * Math.max(0, bounds.maxX - bounds.minX);
      const initialTop = Math.min(
        bounds.maxY,
        Math.max(bounds.minY, bounds.minY + Math.random() * Math.max(0, bounds.maxY - bounds.minY))
      );

      return {
        instanceKey: `${pageSignature}-${character}-${idx}`,
        character,
        lane,
        sizePx,
        initialLeft,
        initialTop,
        phaseOffset: idx * 0.73 + Math.random() * 0.9,
      };
    });

    const nextPhysics: Record<string, CharacterPhysicsState> = {};
    const nextFacings: Record<string, 1 | -1> = {};
    for (const s of nextSlots) {
      const speed = 28 + Math.random() * 22;
      const dirAngle = Math.random() * Math.PI * 2;
      let vx = Math.cos(dirAngle) * speed;
      let vy = Math.sin(dirAngle) * speed;
      if (Math.abs(vx) < 12) vx = vx < 0 ? -16 : 16;
      if (Math.abs(vy) < 10) vy = vy < 0 ? -14 : 14;
      const facing: 1 | -1 = vx >= 0 ? 1 : -1;

      nextPhysics[s.instanceKey] = {
        lane: s.lane,
        x: s.initialLeft,
        y: s.initialTop,
        vx,
        vy,
        size: s.sizePx,
        facing,
        pausedUntil: 0,
      };
      nextFacings[s.instanceKey] = facing;
    }

    physicsRef.current = nextPhysics;
    bumpCooldownRef.current = {};
    setActions({});
    setFacings(nextFacings);
    setSlots(nextSlots);
  }, [pageSignature]);

  // Smooth 60fps margin walking loop bouncing off viewport edges, content area & each other
  useEffect(() => {
    if (highContrast || slots.length === 0) return undefined;

    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const applyTransform = (key: string, p: CharacterPhysicsState) => {
      const el = nodeRefs.current[key];
      if (!el) return;
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    };

    let cachedRect = measureContentRect(slots[0]?.sizePx ?? 64);
    setHasSideGutters(cachedRect.hasLeftGutter || cachedRect.hasRightGutter);
    for (const s of slots) {
      const p = physicsRef.current[s.instanceKey];
      if (!p) continue;
      const b = getBoundsForLane(p.lane, p.size, cachedRect);
      p.x = Math.min(b.maxX, Math.max(b.minX, p.x));
      p.y = Math.min(b.maxY, Math.max(b.minY, p.y));
      applyTransform(s.instanceKey, p);
    }

    if (prefersReduced) return undefined;

    let rafId = 0;
    let lastTs = performance.now();
    let lastMeasureTs = lastTs;

    const handleResize = () => {
      cachedRect = measureContentRect(slots[0]?.sizePx ?? 64);
      setHasSideGutters(cachedRect.hasLeftGutter || cachedRect.hasRightGutter);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('scroll', handleResize, { passive: true });

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (now - lastMeasureTs > 350) {
        cachedRect = measureContentRect(slots[0]?.sizePx ?? 64);
        lastMeasureTs = now;
      }

      const physics = physicsRef.current;
      const facingUpdates: Record<string, 1 | -1> = {};
      let facingChanged = false;

      const syncFacing = (key: string, p: CharacterPhysicsState) => {
        const nextDir: 1 | -1 = p.vx >= 0 ? 1 : -1;
        if (nextDir !== p.facing) {
          p.facing = nextDir;
          facingUpdates[key] = nextDir;
          facingChanged = true;
        }
      };

      const clampSpeed = (p: CharacterPhysicsState) => {
        const sp = Math.hypot(p.vx, p.vy);
        if (sp < 24) {
          const factor = sp > 0.001 ? 24 / sp : 1;
          p.vx = sp > 0.001 ? p.vx * factor : 24;
          p.vy = sp > 0.001 ? p.vy * factor : 14;
        } else if (sp > 62) {
          const factor = 62 / sp;
          p.vx *= factor;
          p.vy *= factor;
        }
      };

      const clampToLane = (key: string, p: CharacterPhysicsState, bounds: MarginBounds) => {
        if (p.x <= bounds.minX) {
          p.x = bounds.minX;
          p.vx = Math.abs(p.vx);
          syncFacing(key, p);
        } else if (p.x >= bounds.maxX) {
          p.x = bounds.maxX;
          p.vx = -Math.abs(p.vx);
          syncFacing(key, p);
        }

        if (p.y <= bounds.minY) {
          p.y = bounds.minY;
          p.vy = Math.abs(p.vy);
        } else if (p.y >= bounds.maxY) {
          p.y = bounds.maxY;
          p.vy = -Math.abs(p.vy);
        }
      };

      // Step 1: Walk & bounce off viewport / content-area boundaries
      const laneBounds: Record<string, MarginBounds> = {};
      for (const s of slots) {
        const key = s.instanceKey;
        const p = physics[key];
        if (!p) continue;
        const bounds = getBoundsForLane(p.lane, p.size, cachedRect);
        laneBounds[key] = bounds;

        const moveScale = now < p.pausedUntil ? 0.14 : 1;
        p.x += p.vx * dt * moveScale;
        p.y += p.vy * dt * moveScale;
        clampToLane(key, p, bounds);
      }

      // Step 2: Pairwise elastic bounce when two characters bump into each other
      const pad = 4;
      for (let i = 0; i < slots.length; i++) {
        const keyA = slots[i].instanceKey;
        const a = physics[keyA];
        if (!a) continue;
        const ra = a.size * 0.44;

        for (let j = i + 1; j < slots.length; j++) {
          const keyB = slots[j].instanceKey;
          const b = physics[keyB];
          if (!b) continue;
          const rb = b.size * 0.44;

          const cax = a.x + a.size * 0.5;
          const cay = a.y + a.size * 0.5;
          const cbx = b.x + b.size * 0.5;
          const cby = b.y + b.size * 0.5;

          const dx = cbx - cax;
          const dy = cby - cay;
          const dist = Math.hypot(dx, dy);
          const minDist = ra + rb + pad;

          if (dist < minDist) {
            const nx = dist > 0.001 ? dx / dist : 0;
            const ny = dist > 0.001 ? dy / dist : 1;
            const overlap = minDist - dist;

            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const impulse = -vn;
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
              b.vx += impulse * nx;
              b.vy += impulse * ny;
              clampSpeed(a);
              clampSpeed(b);
              syncFacing(keyA, a);
              syncFacing(keyB, b);

              // Direct body & face reaction on bump — zero speech bubbles!
              const pairKey = `${keyA}::${keyB}`;
              if (now - (bumpCooldownRef.current[pairKey] ?? 0) > 2100) {
                bumpCooldownRef.current[pairKey] = now;
                triggerAction(keyA, 'oops', 1400);
                triggerAction(keyB, 'giggle', 1500);
              }
            }

            clampToLane(keyA, a, laneBounds[keyA]);
            clampToLane(keyB, b, laneBounds[keyB]);
          }
        }
      }

      if (facingChanged) {
        setFacings((prev) => ({ ...prev, ...facingUpdates }));
      }

      for (const s of slots) {
        const p = physics[s.instanceKey];
        if (!p) continue;
        applyTransform(s.instanceKey, p);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize);
    };
  }, [slots, reducedMotion, highContrast]);

  // Periodically pick a random character to wave, giggle, wink, or dance with its real body & face
  useEffect(() => {
    if (reducedMotion || highContrast || slots.length === 0) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const greetTimer = window.setTimeout(() => {
      const first = slots[Math.floor(Math.random() * slots.length)];
      if (first) triggerAction(first.instanceKey, 'wave', 2000);
    }, 800);

    const interval = window.setInterval(() => {
      const chosen = slots[Math.floor(Math.random() * slots.length)];
      if (!chosen) return;
      const randomKind = IDLE_FUN_ACTIONS[Math.floor(Math.random() * IDLE_FUN_ACTIONS.length)];
      triggerAction(chosen.instanceKey, randomKind, 1850);
    }, 3200);

    return () => {
      window.clearTimeout(greetTimer);
      window.clearInterval(interval);
    };
  }, [slots, reducedMotion, highContrast]);

  useEffect(() => {
    return () => {
      for (const timerId of Object.values(timersRef.current)) {
        window.clearTimeout(timerId);
      }
      timersRef.current = {};
    };
  }, []);

  const handleCharacterClick = (slot: BouncingCharacterSlot) => {
    const p = physicsRef.current[slot.instanceKey];
    if (p) {
      p.vx = (p.vx >= 0 ? -1 : 1) * (32 + Math.random() * 22);
      p.vy = (p.vy >= 0 ? -1 : 1) * (24 + Math.random() * 20);
      const nextFacing: 1 | -1 = p.vx >= 0 ? 1 : -1;
      p.facing = nextFacing;
      setFacings((prev) => ({ ...prev, [slot.instanceKey]: nextFacing }));
    }

    const randomKind = IDLE_FUN_ACTIONS[Math.floor(Math.random() * IDLE_FUN_ACTIONS.length)];
    triggerAction(slot.instanceKey, randomKind, 1950);
  };

  // Sync current lesson real-world photo & colour tint to CSS variables so all cards reflect the active lesson
  const lessonBgImage = useMemo(
    () => (highContrast ? null : resolveUnitCardBackgroundImage(resolvedUnit, themeKey)),
    [highContrast, resolvedUnit, themeKey]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    if (lessonBgImage && !highContrast) {
      root.setAttribute('data-has-lesson-bg', 'true');
      root.style.setProperty('--active-lesson-bg-image', `url("${lessonBgImage}")`);
      root.style.setProperty('--active-lesson-tint', theme.waveA);
      root.style.setProperty('--active-lesson-tint-soft', theme.tileTint);
    } else {
      root.removeAttribute('data-has-lesson-bg');
      root.style.removeProperty('--active-lesson-bg-image');
      root.style.removeProperty('--active-lesson-tint');
      root.style.removeProperty('--active-lesson-tint-soft');
    }
    return () => {
      root.removeAttribute('data-has-lesson-bg');
      root.style.removeProperty('--active-lesson-bg-image');
      root.style.removeProperty('--active-lesson-tint');
      root.style.removeProperty('--active-lesson-tint-soft');
    };
  }, [lessonBgImage, highContrast, theme.waveA, theme.tileTint]);

  if (highContrast) {
    return (
      <div
        aria-hidden="true"
        className={`uab-root fixed inset-0 z-0 overflow-hidden pointer-events-none select-none no-print ${
          isDark ? 'bg-arcade-stage' : 'bg-white'
        }`}
      />
    );
  }

  return (
    <div
      data-unit-theme={themeKey}
      data-uab-reduced={reducedMotion ? 'true' : undefined}
      className="uab-root fixed inset-0 z-0 overflow-hidden pointer-events-none select-none no-print"
    >
      {/* Layer 0: Smooth cross-fading pastel-to-royal base gradient */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background: isDark ? theme.baseGradientDark : theme.baseGradientLight,
          transition: 'background 900ms ease-in-out',
        }}
      />

      {/* Layer 0.5: Slow-drifting Royal Blue (#1E3A8A / #2554D4) & Warm Gold (#F59E0B) ambient light-orb mesh */}
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <div
          className={`serene-orb ${reducedMotion ? '' : 'serene-orb-1'} absolute -top-24 -left-24 h-[42vw] w-[42vw] min-h-[280px] min-w-[280px] max-h-[560px] max-w-[560px] rounded-full blur-3xl`}
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(30, 58, 138, 0.42) 0%, rgba(37, 84, 212, 0.16) 48%, transparent 72%)'
              : 'radial-gradient(circle, rgba(30, 58, 138, 0.22) 0%, rgba(37, 84, 212, 0.10) 48%, transparent 72%)',
          }}
        />
        <div
          className={`serene-orb ${reducedMotion ? '' : 'serene-orb-2'} absolute -top-16 -right-20 h-[36vw] w-[36vw] min-h-[240px] min-w-[240px] max-h-[480px] max-w-[480px] rounded-full blur-3xl`}
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(245, 158, 11, 0.24) 0%, rgba(245, 158, 11, 0.08) 50%, transparent 72%)'
              : 'radial-gradient(circle, rgba(245, 158, 11, 0.22) 0%, rgba(245, 158, 11, 0.08) 50%, transparent 72%)',
          }}
        />
        <div
          className={`serene-orb ${reducedMotion ? '' : 'serene-orb-3'} absolute -bottom-28 right-[12%] h-[40vw] w-[40vw] min-h-[260px] min-w-[260px] max-h-[520px] max-w-[520px] rounded-full blur-3xl`}
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(37, 84, 212, 0.36) 0%, rgba(30, 58, 138, 0.14) 50%, transparent 74%)'
              : 'radial-gradient(circle, rgba(37, 84, 212, 0.18) 0%, rgba(30, 58, 138, 0.08) 50%, transparent 74%)',
          }}
        />
        <div
          className={`serene-orb ${reducedMotion ? '' : 'serene-orb-4'} absolute bottom-[6%] -left-16 h-[32vw] w-[32vw] min-h-[220px] min-w-[220px] max-h-[420px] max-w-[420px] rounded-full blur-3xl`}
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(245, 158, 11, 0.20) 0%, rgba(30, 58, 138, 0.12) 52%, transparent 74%)'
              : 'radial-gradient(circle, rgba(245, 158, 11, 0.18) 0%, rgba(37, 84, 212, 0.06) 52%, transparent 74%)',
          }}
        />
      </div>

      {/* Layer 1: Slow-drifting diagonal silk gradient waves */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full ${isDark ? 'opacity-85' : 'opacity-100'}`}
      >
        <path
          className={reducedMotion ? '' : 'uab-silk-wave-a'}
          d="M-120,160 C240,20 560,340 940,140 C1230,-10 1410,200 1580,100 L1580,380 C1310,490 1090,260 790,410 C450,580 160,290 -120,420 Z"
          fill={theme.waveA}
          style={{ transition: 'fill 900ms ease-in-out' }}
        />
        <path
          className={reducedMotion ? '' : 'uab-silk-wave-b'}
          d="M-100,480 C220,320 520,620 900,430 C1190,280 1390,510 1580,390 L1580,690 C1300,820 1050,570 760,720 C410,900 170,610 -100,760 Z"
          fill={theme.waveB}
          style={{ transition: 'fill 900ms ease-in-out' }}
        />
        <path
          className={reducedMotion ? '' : 'uab-silk-wave-c'}
          d="M-80,740 C260,600 620,860 980,670 C1260,520 1420,700 1580,620 L1580,940 L-80,940 Z"
          fill={theme.waveC}
          style={{ transition: 'fill 900ms ease-in-out' }}
        />
      </svg>

      {/* Layer 2: Subtle unit-themed background watermarks */}
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-opacity duration-[900ms] ease-in-out"
      >
        <ThemeWatermarkLayer kind={theme.watermarkKind} color={theme.watermarkColor} />
      </div>

      {/* Layer 3: Soft translucent frosted glass tiles */}
      {!reducedMotion &&
        FROSTED_TILES.map((tile) => (
          <span
            key={tile.id}
            aria-hidden="true"
            className="uab-frosted-tile hidden sm:block absolute rounded-2xl backdrop-blur-[3px]"
            style={
              {
                left: `${tile.leftPct}%`,
                top: `${tile.topPct}%`,
                width: `${tile.sizePx}px`,
                height: `${tile.sizePx}px`,
                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : theme.tileTint,
                border: `1.5px solid ${isDark ? 'rgba(255,255,255,0.1)' : theme.tileBorder}`,
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.7), 0 8px 20px rgba(29,78,216,0.05)',
                transform: `rotate(${tile.rotateDeg}deg)`,
                animationDuration: `${tile.durationSec}s`,
                animationDelay: `${tile.delaySec}s`,
                transition: 'background-color 900ms ease-in-out, border-color 900ms ease-in-out',
              } as CSSProperties
            }
          />
        ))}

      {/* Layer 4: Twinkling four-point gold / white sparkles */}
      {!reducedMotion &&
        SPARKLES.map((sp) => (
          <span
            key={sp.id}
            aria-hidden="true"
            className="uab-sparkle-twinkle absolute"
            style={{
              left: `${sp.leftPct}%`,
              top: `${sp.topPct}%`,
              width: `${sp.sizePx}px`,
              height: `${sp.sizePx}px`,
              animationDuration: `${sp.durationSec}s`,
              animationDelay: `${sp.delaySec}s`,
            }}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full">
              <path
                d="M12 1.2 L14.6 9.4 L22.8 12 L14.6 14.6 L12 22.8 L9.4 14.6 L1.2 12 L9.4 9.4 Z"
                fill={sp.primary ? theme.sparklePrimary : theme.sparkleSecondary}
                style={{ transition: 'fill 900ms ease-in-out' }}
              />
            </svg>
          </span>
        ))}

      {/* Layer 5: Frameless articulated platform characters walking, smiling, waving & playing cleanly above lower bars */}
      <div className="absolute inset-0 pointer-events-none hidden sm:block">
        {slots.map((slot) => {
          const activeAction = actions[slot.instanceKey]?.kind ?? 'walk';
          const facing = facings[slot.instanceKey] ?? 1;
          const charName = RIG_CHARACTER_NAMES[slot.character];
          return (
            <button
              key={slot.instanceKey}
              ref={(el) => {
                nodeRefs.current[slot.instanceKey] = el;
              }}
              type="button"
              tabIndex={hasSideGutters ? 0 : -1}
              aria-hidden={hasSideGutters ? undefined : true}
              onClick={hasSideGutters ? () => handleCharacterClick(slot) : undefined}
              onMouseEnter={
                hasSideGutters
                  ? () => {
                      if (!actions[slot.instanceKey]) {
                        triggerAction(
                          slot.instanceKey,
                          Math.random() > 0.45 ? 'wave' : 'wink',
                          1650
                        );
                      }
                    }
                  : undefined
              }
              aria-label={charName}
              title={hasSideGutters ? charName : undefined}
              className={`absolute top-0 left-0 border-0 bg-transparent p-0 will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:rounded-full ${
                hasSideGutters ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
              }`}
              style={{
                width: `${slot.sizePx}px`,
                height: `${slot.sizePx}px`,
                transform: `translate3d(${slot.initialLeft.toFixed(1)}px, ${slot.initialTop.toFixed(1)}px, 0)`,
                filter: 'drop-shadow(0 8px 14px rgba(29, 78, 216, 0.16))',
              }}
            >
              <AnimatedPlatformCharacter
                character={slot.character}
                action={activeAction}
                facing={facing}
                size={slot.sizePx}
                phaseOffset={slot.phaseOffset}
                reducedMotion={reducedMotion}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
