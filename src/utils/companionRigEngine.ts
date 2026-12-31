/**
 * 24-FPS Articulated Companion Rig & Nature-Authentic VFX Engine
 *
 * Renders each non-BitBot KS2 Computing companion on a crisp HiDPI <canvas> at an
 * exact cinema cadence of 24 frames per second (41.67 ms per body-articulation frame)
 * while the stage wrapper smoothly glides horizontally at display refresh rate.
 *
 * Every character is rigged individually according to its real body anatomy:
 *   - Tracked rovers roll on spinning bogie wheels & scrolling rubber tank treads
 *     with radar sweep and claw-winch tow (never floating in mid-air).
 *   - Hoverboard pilots carve on a glowing ion cushion with knee flex, visor glint,
 *     and aero-ribbon wake.
 *   - Foxes wag fluffy tails & bound with paw-dust footfalls.
 *   - Pandas waddle with cushioned weight transfer & rising holographic chart bars.
 *   - Creative characters sway hair/scarf with overlapping secondary motion & paint/pixel trails.
 *   - Microchips stay rigid at the silicon core with scuttling boots & crackling sparks.
 *   - Inventors march with clockwork precision, steam puffs, & a pulsing lightbulb idea glow.
 *   - Astronauts & explorers stride with lunar hang-time, spyglass sweeps, & thruster plumes.
 *   - Coders walk with natural human contrapposto & rising code glyphs.
 */

export const COMPANION_RIG_FPS = 24;

export type CompanionSequenceSlot = 'walk' | 'grapple' | 'jetpack' | 'peek';

export interface CharacterSignatureMoves {
  id: string;
  /** Human-readable name for each of the 4 sequence slots tailored to this character's nature. */
  moveNames: Readonly<Record<CompanionSequenceSlot, string>>;
  /** True when the character stays firmly grounded on wheels/treads even during grapple/boost slots. */
  alwaysGrounded: boolean;
  /** True when this character has wheels/treads that rotate synchronously with travel distance. */
  hasRotatingTreads: boolean;
  /** Body articulation cadence multiplier inside the 24-fps rig (1 = normal, >1 = brisker stride). */
  cadenceHz: number;
  /** Normalized body regions [0..1] derived from inspecting each character's actual full-body cutout. */
  rig: CharacterAnatomicalRig;
  /** Signature VFX theme rendered natively in HiDPI canvas. */
  vfxKind:
    | 'treads'
    | 'hoverboard'
    | 'fox-circuit'
    | 'holo-chart'
    | 'rainbow-stylus'
    | 'electric-chip'
    | 'lunar-dust'
    | 'spyglass-jet'
    | 'paint-palette'
    | 'steam-bulb'
    | 'code-glyphs';
  primaryColor: string;
  secondaryColor: string;
}

export interface CharacterAnatomicalRig {
  /** Y split separating head/ears/helmet from torso (0 = top, 1 = bottom). */
  headSplitY: number;
  /** Y split separating torso from legs/treads/board (0 = top, 1 = bottom). */
  hipSplitY: number;
  /** X split dividing left vs right leg (or front vs rear wheel area). */
  centerSplitX: number;
  /** Optional left/right arm side-flap widths (0 disables side-flap swing). */
  leftArmX?: number;
  rightArmX?: number;
  /** Optional fluffy tail crop rectangle (normalized 0..1). */
  tailBox?: { x: number; y: number; w: number; h: number; pivotX: number; pivotY: number };
  /** Optional glowing prop focal point (normalised 0..1) for live glow / particles. */
  propPoint?: { x: number; y: number };
  /** Optional spinning wheel hubs for tracked rovers (normalised 0..1). */
  wheels?: ReadonlyArray<{ cx: number; cy: number; r: number }>;
  /** Optional radar dish pivot for tracked rovers (normalised 0..1). */
  radarBox?: { x: number; y: number; w: number; h: number; pivotX: number; pivotY: number };
  /** Optional claw/tool box for animated flexing (normalised 0..1). */
  clawBox?: { x: number; y: number; w: number; h: number; pivotX: number; pivotY: number };
  /** Rigid torso flag (keeps microchip silicon core from rubber-squashing). */
  rigidTorso?: boolean;
  /** If true, character art faces right natively so flip direction matches right-facing default. */
  facesRightNatively?: boolean;
}

export const CHARACTER_SIGNATURE_MOVES: Readonly<Record<string, CharacterSignatureMoves>> = {
  'cyber-rover': {
    id: 'cyber-rover',
    alwaysGrounded: true,
    hasRotatingTreads: true,
    cadenceHz: 1.6,
    vfxKind: 'treads',
    primaryColor: '#2554D4',
    secondaryColor: '#22D3EE',
    moveNames: {
      walk: 'Tread Drive Roll',
      grapple: 'Claw-Winch Tow Pull',
      jetpack: 'Turbo Wheelie Sprint',
      peek: 'Radar Scan & Claw Wave',
    },
    rig: {
      headSplitY: 0.41,
      hipSplitY: 0.67,
      centerSplitX: 0.52,
      rigidTorso: true,
      facesRightNatively: true,
      radarBox: { x: 0.36, y: 0.0, w: 0.2, h: 0.17, pivotX: 0.45, pivotY: 0.15 },
      clawBox: { x: 0.68, y: 0.44, w: 0.32, h: 0.25, pivotX: 0.72, pivotY: 0.55 },
      propPoint: { x: 0.47, y: 0.07 },
      wheels: [
        { cx: 0.105, cy: 0.865, r: 0.078 },
        { cx: 0.215, cy: 0.905, r: 0.052 },
        { cx: 0.285, cy: 0.75, r: 0.064 },
        { cx: 0.34, cy: 0.905, r: 0.052 },
        { cx: 0.485, cy: 0.875, r: 0.088 },
        { cx: 0.82, cy: 0.855, r: 0.072 },
      ],
    },
  },
  'sky-dash': {
    id: 'sky-dash',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.15,
    vfxKind: 'hoverboard',
    primaryColor: '#0891B2',
    secondaryColor: '#38BDF8',
    moveNames: {
      walk: 'Hoverboard Carve Cruise',
      grapple: 'Aero-Whip Slingshot',
      jetpack: 'Supersonic Sky-Boost',
      peek: 'Board-Flip Hover Salute',
    },
    rig: {
      headSplitY: 0.29,
      hipSplitY: 0.78,
      centerSplitX: 0.52,
      facesRightNatively: true,
      propPoint: { x: 0.31, y: 0.39 },
    },
  },
  bytefox: {
    id: 'bytefox',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.65,
    vfxKind: 'fox-circuit',
    primaryColor: '#0F8B6D',
    secondaryColor: '#F97316',
    moveNames: {
      walk: 'Fox-Trot Bound',
      grapple: 'Parkour Vault Arc',
      jetpack: 'Circuit-Dash Glide',
      peek: 'Ear-Tilt Wave',
    },
    rig: {
      headSplitY: 0.38,
      hipSplitY: 0.72,
      centerSplitX: 0.54,
      leftArmX: 0.4,
      rightArmX: 0.73,
      tailBox: { x: 0.04, y: 0.41, w: 0.38, h: 0.48, pivotX: 0.39, pivotY: 0.73 },
      propPoint: { x: 0.56, y: 0.2 },
    },
  },
  datapanda: {
    id: 'datapanda',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.05,
    vfxKind: 'holo-chart',
    primaryColor: '#10B981',
    secondaryColor: '#38BDF8',
    moveNames: {
      walk: 'Cushioned Data Waddle',
      grapple: 'Belly-Bounce Hop',
      jetpack: 'Holo-Chart Slide',
      peek: 'Headset-Nod Wave',
    },
    rig: {
      headSplitY: 0.4,
      hipSplitY: 0.74,
      centerSplitX: 0.5,
      leftArmX: 0.31,
      rightArmX: 0.67,
      propPoint: { x: 0.72, y: 0.41 },
    },
  },
  pixelina: {
    id: 'pixelina',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.5,
    vfxKind: 'rainbow-stylus',
    primaryColor: '#7C3AED',
    secondaryColor: '#EC4899',
    moveNames: {
      walk: 'Twirling Ribbon Skip',
      grapple: 'Rainbow Star Leap',
      jetpack: 'Paint-Dash Surf',
      peek: 'Stylus Sparkle Wave',
    },
    rig: {
      headSplitY: 0.33,
      hipSplitY: 0.68,
      centerSplitX: 0.49,
      leftArmX: 0.34,
      rightArmX: 0.62,
      tailBox: { x: 0.16, y: 0.18, w: 0.24, h: 0.32, pivotX: 0.38, pivotY: 0.25 },
      propPoint: { x: 0.72, y: 0.33 },
    },
  },
  sparkychip: {
    id: 'sparkychip',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 2.1,
    vfxKind: 'electric-chip',
    primaryColor: '#D98A16',
    secondaryColor: '#10B981',
    moveNames: {
      walk: 'Electric Scuttle Sprint',
      grapple: 'Capacitor Spring-Hop',
      jetpack: 'Circuit-Zip Dash',
      peek: 'LED Pin-Wave',
    },
    rig: {
      headSplitY: 0.22,
      hipSplitY: 0.84,
      centerSplitX: 0.5,
      leftArmX: 0.24,
      rightArmX: 0.79,
      rigidTorso: true,
      propPoint: { x: 0.11, y: 0.32 },
    },
  },
  novacoder: {
    id: 'novacoder',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 0.95,
    vfxKind: 'lunar-dust',
    primaryColor: '#0284C7',
    secondaryColor: '#FACC15',
    moveNames: {
      walk: 'Lunar Moonwalk Stride',
      grapple: 'Zero-G Tether Arc',
      jetpack: 'EVA Micro-Thruster',
      peek: 'Visor-Glint Salute',
    },
    rig: {
      headSplitY: 0.35,
      hipSplitY: 0.71,
      centerSplitX: 0.47,
      leftArmX: 0.33,
      rightArmX: 0.61,
      propPoint: { x: 0.46, y: 0.2 },
    },
  },
  'space-explorer': {
    id: 'space-explorer',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.35,
    vfxKind: 'spyglass-jet',
    primaryColor: '#1D4ED8',
    secondaryColor: '#22D3EE',
    moveNames: {
      walk: 'Scout Horizon March',
      grapple: 'Ridge-Vault Leap',
      jetpack: 'Jetpack Survey Hop',
      peek: 'Spyglass Spot Wave',
    },
    rig: {
      headSplitY: 0.33,
      hipSplitY: 0.68,
      centerSplitX: 0.5,
      leftArmX: 0.4,
      rightArmX: 0.62,
      propPoint: { x: 0.41, y: 0.62 },
    },
  },
  'digital-artist': {
    id: 'digital-artist',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.45,
    vfxKind: 'paint-palette',
    primaryColor: '#E04E32',
    secondaryColor: '#F59E0B',
    moveNames: {
      walk: 'Jaunty Brush-Skip',
      grapple: 'Palette-Arc Twirl',
      jetpack: 'Scarf-Breeze Glide',
      peek: 'Sketchpad Hello',
    },
    rig: {
      headSplitY: 0.42,
      hipSplitY: 0.81,
      centerSplitX: 0.48,
      rightArmX: 0.72,
      tailBox: { x: 0.0, y: 0.38, w: 0.31, h: 0.48, pivotX: 0.29, pivotY: 0.76 },
      propPoint: { x: 0.86, y: 0.56 },
    },
  },
  'robot-inventor': {
    id: 'robot-inventor',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.3,
    vfxKind: 'steam-bulb',
    primaryColor: '#D98A16',
    secondaryColor: '#0F8B6D',
    moveNames: {
      walk: 'Clockwork Gear March',
      grapple: 'Spring-Piston Hop',
      jetpack: 'Steam-Jet Boost',
      peek: 'Idea-Bulb Flash Wave',
    },
    rig: {
      headSplitY: 0.43,
      hipSplitY: 0.8,
      centerSplitX: 0.5,
      leftArmX: 0.22,
      rightArmX: 0.78,
      rigidTorso: true,
      propPoint: { x: 0.89, y: 0.29 },
    },
  },
  'young-coder': {
    id: 'young-coder',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.4,
    vfxKind: 'code-glyphs',
    primaryColor: '#0F8B6D',
    secondaryColor: '#2554D4',
    moveNames: {
      walk: 'Natural Stride Walk',
      grapple: 'Jump-for-Joy Arc',
      jetpack: 'Code-Sprint Dash',
      peek: 'Friendly Hand-Wave',
    },
    rig: {
      headSplitY: 0.33,
      hipSplitY: 0.68,
      centerSplitX: 0.5,
      leftArmX: 0.39,
      rightArmX: 0.61,
      propPoint: { x: 0.37, y: 0.54 },
    },
  },
};

export interface RigRenderParams {
  ctx: CanvasRenderingContext2D;
  image: HTMLImageElement;
  canvasSize: number;
  characterId: string;
  seq: CompanionSequenceSlot;
  /** Elapsed time inside the current sequence (seconds). */
  elapsedSec: number;
  /** Normalized progress across the sequence [0..1]. */
  progress: number;
  /** Horizontal distance travelled since sequence start (px) — locks wheel/tread rotation to ground. */
  distancePx: number;
  /** Facing direction: 1 = moving right, -1 = moving left. */
  dir: 1 | -1;
  /** Normalized vertical lift above ground (0 = grounded). */
  liftRatio: number;
}

/**
 * Quantises continuous time to exact 24 frames per second cinema cadence
 * so every articulated limb, tail, wheel, radar dish, and prop animates at 24 FPS.
 */
export function quantiseTo24FpsFrame(elapsedSec: number): {
  frameIndex: number;
  quantisedSec: number;
} {
  const safe = Math.max(0, elapsedSec);
  const frameIndex = Math.floor(safe * COMPANION_RIG_FPS);
  return {
    frameIndex,
    quantisedSec: frameIndex / COMPANION_RIG_FPS,
  };
}

/**
 * Computes how a grounded-chassis character (e.g. Cyber Rover) interprets
 * the 4 sequence slots so it NEVER floats unrealistically in mid-air.
 */
export function computeGroundedRoverKinematics(
  seq: CompanionSequenceSlot,
  p: number,
  startX: number,
  endX: number,
  dir: 1 | -1,
  elapsedSec: number
): { x: number; liftY: number; bobY: number; tiltDeg: number } {
  const clamped = Math.max(0, Math.min(1, p));
  const { quantisedSec } = quantiseTo24FpsFrame(elapsedSec);

  if (seq === 'peek') {
    // Nose-dip braking settle + gentle engine hum vibration
    const brakeSettle = Math.sin(Math.min(1, clamped * 3) * Math.PI) * 3.5;
    const hum = Math.sin(quantisedSec * Math.PI * 10) * 0.4;
    return {
      x: startX,
      liftY: 0,
      bobY: Math.max(0, hum),
      tiltDeg: brakeSettle * dir,
    };
  }

  if (seq === 'grapple') {
    // Claw-Winch Tow Pull: steady tensioned horizontal pull on treads with slight forward dig-in tilt
    const tensionPull = clamped < 0.14 ? 0 : (clamped - 0.14) / 0.86;
    const easedX = 0.5 - 0.5 * Math.cos(Math.max(0, Math.min(1, tensionPull)) * Math.PI);
    const tugMicro = Math.sin(quantisedSec * Math.PI * 12) * 0.45;
    return {
      x: startX + (endX - startX) * easedX,
      liftY: 0,
      bobY: Math.abs(tugMicro) * 0.7,
      tiltDeg: clamped >= 0.14 && clamped <= 0.9 ? 2.6 * dir : 0,
    };
  }

  if (seq === 'jetpack') {
    // Turbo Wheelie Sprint: fast horizontal drive with rear treads digging in & crisp nose-up wheelie
    const easedX =
      clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
    const wheelieEnvelope = Math.sin(clamped * Math.PI);
    const jitter = Math.sin(quantisedSec * Math.PI * 18) * 0.5;
    return {
      x: startX + (endX - startX) * easedX,
      liftY: 0,
      bobY: Math.abs(jitter) * 0.85,
      tiltDeg: -10.5 * wheelieEnvelope * dir,
    };
  }

  // Default `walk`: smooth Tread Drive Roll with tiny suspension tremor
  const easedX = 0.5 - 0.5 * Math.cos(clamped * Math.PI);
  const bump = Math.abs(Math.sin(quantisedSec * Math.PI * 8)) * 0.75;
  return {
    x: startX + (endX - startX) * easedX,
    liftY: 0,
    bobY: bump,
    tiltDeg: Math.sin(clamped * Math.PI) * 1.4 * dir,
  };
}

/** Draw a sub-rectangle slice of the character image with destination transform. */
function drawCroppedRegion(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sxNorm: number,
  syNorm: number,
  swNorm: number,
  shNorm: number,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  options?: {
    pivotXNorm?: number;
    pivotYNorm?: number;
    rotateRad?: number;
    offsetX?: number;
    offsetY?: number;
    scaleX?: number;
    scaleY?: number;
  }
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw <= 0 || ih <= 0 || swNorm <= 0 || shNorm <= 0) return;

  const sx = Math.max(0, sxNorm * iw);
  const sy = Math.max(0, syNorm * ih);
  const sw = Math.min(iw - sx, swNorm * iw);
  const sh = Math.min(ih - sy, shNorm * ih);
  if (sw <= 1 || sh <= 1) return;

  const dx = destX + sxNorm * destW + (options?.offsetX ?? 0);
  const dy = destY + syNorm * destH + (options?.offsetY ?? 0);
  const dw = swNorm * destW;
  const dh = shNorm * destH;

  const pxNorm = options?.pivotXNorm ?? 0.5;
  const pyNorm = options?.pivotYNorm ?? 0.5;
  const px = dx + dw * pxNorm;
  const py = dy + dh * pyNorm;

  ctx.save();
  ctx.translate(px, py);
  if (options?.rotateRad) ctx.rotate(options.rotateRad);
  if (options?.scaleX !== undefined || options?.scaleY !== undefined) {
    ctx.scale(options?.scaleX ?? 1, options?.scaleY ?? 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, -dw * pxNorm, -dh * pyNorm, dw, dh);
  ctx.restore();
}

/** Deterministic pseudo-random helper for crisp repeatable 24-fps particles. */
function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Draws rotating bogie wheel hub spokes + scrolling rubber tread cleats directly on Cyber Rover. */
function drawRoverTreadMechanics(
  ctx: CanvasRenderingContext2D,
  rig: CharacterAnatomicalRig,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  wheelAngle: number,
  speedFactor: number,
  frameIndex: number,
  isBoost: boolean
) {
  if (rig.wheels) {
    for (const w of rig.wheels) {
      const cx = destX + w.cx * destW;
      const cy = destY + w.cy * destH;
      const r = w.r * Math.min(destW, destH) * 0.72;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(wheelAngle);
      ctx.strokeStyle = isBoost ? 'rgba(56, 189, 248, 0.92)' : 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = Math.max(1.2, r * 0.16);
      for (let spoke = 0; spoke < 4; spoke += 1) {
        const a = (spoke * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
        ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
        ctx.stroke();
      }
      ctx.fillStyle = isBoost ? '#38BDF8' : '#22D3EE';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.5, r * 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Animated rubber tread cleats travelling across bottom of track
  const trackStartX = destX + 0.08 * destW;
  const trackEndX = destX + 0.54 * destW;
  const trackY = destY + 0.96 * destH;
  const trackLen = trackEndX - trackStartX;
  const cleatCount = 8;
  const cleatPhase = ((wheelAngle / (Math.PI * 2)) % 1 + 1) % 1;
  ctx.save();
  ctx.fillStyle = isBoost ? 'rgba(56, 189, 248, 0.75)' : 'rgba(148, 163, 184, 0.55)';
  for (let i = 0; i < cleatCount; i += 1) {
    const u = (i / cleatCount - cleatPhase + 2) % 1;
    const x = trackStartX + u * trackLen;
    ctx.fillRect(x - 2, trackY - 2, 4, 3);
  }
  ctx.restore();

  // Rear dust puffs / wheelie boost sparks proportional to motion
  if (speedFactor > 0.1) {
    const count = isBoost ? 5 : 3;
    for (let i = 0; i < count; i += 1) {
      const life = ((frameIndex * 0.14 + i / count) % 1);
      const px = destX + (0.06 - life * (isBoost ? 0.26 : 0.15)) * destW;
      const py = destY + (0.94 - life * 0.12 - hash01(i + frameIndex * 0.1) * 0.04) * destH;
      const radius = (1 - life) * (isBoost ? 6.5 : 4.5);
      ctx.save();
      ctx.globalAlpha = (1 - life) * (isBoost ? 0.85 : 0.45);
      ctx.fillStyle = isBoost ? (i % 2 === 0 ? '#38BDF8' : '#FACC15') : '#CBD5E1';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.2, radius), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/** Draws nature-authentic procedural VFX (hover ribbon, holo bars, sparks, steam, glyphs, paint). */
function drawSignatureVfx(
  ctx: CanvasRenderingContext2D,
  meta: CharacterSignatureMoves,
  seq: CompanionSequenceSlot,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  quantisedSec: number,
  frameIndex: number
) {
  const px = destX + (meta.rig.propPoint?.x ?? 0.5) * destW;
  const py = destY + (meta.rig.propPoint?.y ?? 0.5) * destH;

  switch (meta.vfxKind) {
    case 'treads': {
      if (seq === 'grapple') {
        // Horizontal steel winch cable extending forward
        const cableY = destY + 0.55 * destH;
        const startX = destX + 0.94 * destW;
        const hookX = startX + destW * 0.45;
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.95)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 3]);
        ctx.lineDashOffset = -frameIndex * 2;
        ctx.beginPath();
        ctx.moveTo(startX, cableY);
        ctx.lineTo(hookX, cableY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.arc(hookX, cableY, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (seq === 'peek') {
        // Radar sonar pulse rings radiating from the green dish
        for (let r = 0; r < 2; r += 1) {
          const life = (quantisedSec * 0.9 + r * 0.5) % 1;
          ctx.save();
          ctx.globalAlpha = (1 - life) * 0.65;
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 6 + life * 24, -Math.PI * 0.78, -Math.PI * 0.15);
          ctx.stroke();
          ctx.restore();
        }
      }
      break;
    }

    case 'hoverboard': {
      // Glowing cyan ion hover cushion right beneath the hoverboard deck
      const glowY = destY + 0.95 * destH;
      const grad = ctx.createRadialGradient(
        destX + 0.52 * destW,
        glowY,
        4,
        destX + 0.52 * destW,
        glowY,
        destW * 0.42
      );
      const boost = seq === 'jetpack' ? 0.95 : 0.62;
      grad.addColorStop(0, `rgba(56, 189, 248, ${boost})`);
      grad.addColorStop(0.55, `rgba(14, 165, 233, ${boost * 0.4})`);
      grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(destX + 0.52 * destW, glowY, destW * 0.42, destH * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flowing aero-energy ribbon trailing behind the board tail
      ctx.strokeStyle = seq === 'jetpack' ? 'rgba(34, 211, 238, 0.9)' : 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = seq === 'jetpack' ? 4 : 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const tailX = destX + 0.14 * destW;
      const tailY = destY + 0.87 * destH;
      ctx.moveTo(tailX, tailY);
      ctx.bezierCurveTo(
        tailX - destW * 0.14,
        tailY + Math.sin(quantisedSec * 14) * 5,
        tailX - destW * 0.24,
        tailY - Math.sin(quantisedSec * 14 + 1) * 7,
        tailX - destW * (seq === 'jetpack' ? 0.42 : 0.28),
        tailY + 2
      );
      ctx.stroke();

      // Afterburner jetpack flame cone on boost
      if (seq === 'jetpack' || seq === 'grapple') {
        const len = (seq === 'jetpack' ? 0.28 : 0.16) * destW + Math.sin(quantisedSec * 36) * 4;
        const jGrad = ctx.createLinearGradient(px, py, px - len, py + len * 0.85);
        jGrad.addColorStop(0, '#FFFFFF');
        jGrad.addColorStop(0.4, '#38BDF8');
        jGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = jGrad;
        ctx.beginPath();
        ctx.moveTo(px - 3, py - 3);
        ctx.lineTo(px - len, py + len * 0.8);
        ctx.lineTo(px + 5, py + 5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'holo-chart': {
      // Rising miniature holographic bar chart sparkles beside DataPanda's tablet
      ctx.save();
      const heights = [0.45, 0.72, 1.0, 0.6];
      for (let i = 0; i < 4; i += 1) {
        const wave = 0.65 + 0.35 * Math.sin(quantisedSec * 5 + i * 1.1);
        const bw = Math.max(2.5, destW * 0.03);
        const bh = destH * 0.095 * heights[i] * wave;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(16, 185, 129, 0.85)' : 'rgba(56, 189, 248, 0.85)';
        ctx.fillRect(px + i * (bw + 2) - 4, py - bh + 2, bw, bh);
      }
      ctx.restore();
      break;
    }

    case 'rainbow-stylus':
    case 'paint-palette': {
      const palette =
        meta.vfxKind === 'rainbow-stylus'
          ? ['#EC4899', '#A855F7', '#38BDF8', '#FACC15', '#10B981']
          : ['#E04E32', '#F59E0B', '#2554D4', '#10B981'];
      for (let i = 0; i < 5; i += 1) {
        const life = (quantisedSec * 0.9 + i * 0.2) % 1;
        const sx = px + Math.sin(quantisedSec * 4 + i * 1.3) * 10 - life * destW * 0.16;
        const sy = py - life * destH * 0.22 - Math.cos(quantisedSec * 5 + i) * 4;
        ctx.save();
        ctx.globalAlpha = 1 - life;
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        ctx.arc(sx, sy, (1 - life) * 3.8 + 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'electric-chip': {
      // Snappy electric arc sparks around SparkyChip's green PCB hands
      if (frameIndex % 3 !== 0) {
        ctx.save();
        ctx.strokeStyle = frameIndex % 2 === 0 ? '#FACC15' : '#22D3EE';
        ctx.lineWidth = 1.8;
        for (let b = 0; b < 2; b += 1) {
          const ox = b === 0 ? px : destX + 0.89 * destW;
          const oy = b === 0 ? py : destY + 0.82 * destH;
          const a = hash01(frameIndex * 3 + b * 7) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(a) * 6, oy + Math.sin(a) * 6);
          ctx.lineTo(ox + Math.cos(a + 0.5) * 11, oy + Math.sin(a + 0.5) * 11);
          ctx.stroke();
        }
        ctx.restore();
      }
      break;
    }

    case 'steam-bulb': {
      // Pulsing warm golden idea-bulb glow + rising clockwork steam puffs
      const pulse = 0.55 + 0.45 * Math.sin(quantisedSec * 6);
      const glow = ctx.createRadialGradient(px, py, 2, px, py, destW * 0.16);
      glow.addColorStop(0, `rgba(254, 240, 138, ${0.85 * pulse})`);
      glow.addColorStop(0.5, `rgba(245, 158, 11, ${0.42 * pulse})`);
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.save();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, destW * 0.16, 0, Math.PI * 2);
      ctx.fill();

      // Tiny rising boiler steam puffs behind shoulder
      for (let i = 0; i < 3; i += 1) {
        const life = (quantisedSec * 0.85 + i * 0.33) % 1;
        ctx.globalAlpha = (1 - life) * 0.55;
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(
          destX + (0.24 - life * 0.08) * destW,
          destY + (0.5 - life * 0.24) * destH,
          2.2 + life * 4.5,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'code-glyphs': {
      // Crisp floating code tokens rising from Young Coder's tablet
      const glyphs = ['</>', '{}', '01'];
      ctx.save();
      ctx.font = `800 ${Math.max(9, Math.round(destW * 0.085))}px monospace`;
      ctx.textAlign = 'center';
      for (let i = 0; i < glyphs.length; i += 1) {
        const life = (quantisedSec * 0.55 + i / glyphs.length) % 1;
        ctx.globalAlpha = (1 - life) * 0.85;
        ctx.fillStyle = i % 2 === 0 ? '#0F8B6D' : '#2554D4';
        ctx.fillText(
          glyphs[i],
          px + Math.sin(quantisedSec * 3 + i * 2) * 8 - 8,
          py - life * destH * 0.26
        );
      }
      ctx.restore();
      break;
    }

    case 'lunar-dust':
    case 'fox-circuit':
    case 'spyglass-jet': {
      for (let i = 0; i < 3; i += 1) {
        const life = (quantisedSec * 0.8 + i * 0.33) % 1;
        ctx.save();
        ctx.globalAlpha = (1 - life) * 0.72;
        ctx.fillStyle = i % 2 === 0 ? meta.primaryColor : meta.secondaryColor;
        const sx =
          meta.vfxKind === 'fox-circuit'
            ? destX + (0.25 - life * 0.16) * destW
            : px + (hash01(i * 11) - 0.5) * 14;
        const sy =
          meta.vfxKind === 'fox-circuit'
            ? destY + (0.94 - life * 0.12) * destH
            : py - life * destH * 0.22;
        ctx.beginPath();
        ctx.arc(sx, sy, (1 - life) * 3.5 + 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
  }
}

/**
 * Renders one crisp 24-fps articulated frame of a non-BitBot companion onto the canvas.
 */
export function renderArticulatedCompanionFrame(params: RigRenderParams): void {
  const { ctx, image, canvasSize, characterId, seq, elapsedSec, distancePx, dir } = params;
  const meta = CHARACTER_SIGNATURE_MOVES[characterId];
  ctx.clearRect(0, 0, canvasSize, canvasSize);
  if (!image.complete || (image.naturalWidth || 0) <= 0) return;

  // Fallback for unknown ids
  if (!meta) {
    ctx.drawImage(image, 0, 0, canvasSize, canvasSize);
    return;
  }

  const { frameIndex, quantisedSec } = quantiseTo24FpsFrame(elapsedSec);
  const rig = meta.rig;

  // Fit character aspect cleanly to bottom-centre inside the square canvas with small VFX margin
  const padRatio = 0.08;
  const maxBox = canvasSize * (1 - padRatio * 2);
  const iw = image.naturalWidth || 1;
  const ih = image.naturalHeight || 1;
  const scaleFit = Math.min(maxBox / iw, maxBox / ih);
  const destW = iw * scaleFit;
  const destH = ih * scaleFit;
  const destX = (canvasSize - destW) * 0.5;
  const destY = canvasSize - canvasSize * padRatio - destH;

  // Mirror art direction cleanly when a character natively faces right
  ctx.save();
  const omega = quantisedSec * Math.PI * 2 * meta.cadenceHz;
  const strideSin = Math.sin(omega);
  const strideCos = Math.cos(omega);

  if (characterId === 'cyber-rover') {
    // Grounded tank-tread drive: ZERO limb floating — real rolling wheel hubs + radar sweep + claw flex
    const speedFactor = seq === 'peek' ? 0 : seq === 'jetpack' ? 1.8 : 1.0;
    const wheelAngle = (distancePx / Math.max(12, destW * 0.11)) * Math.sign(dir || 1);
    const suspensionBob =
      seq === 'peek'
        ? Math.sin(omega * 0.8) * 1.1
        : Math.sin(omega * 2.2) * (seq === 'jetpack' ? 2.4 : 1.4);

    // 1. Grounded tank treads (never lift away from baseline)
    drawCroppedRegion(ctx, image, 0, rig.hipSplitY - 0.02, 1, 1 - (rig.hipSplitY - 0.02), destX, destY, destW, destH);
    drawRoverTreadMechanics(
      ctx,
      rig,
      destX,
      destY,
      destW,
      destH,
      wheelAngle,
      speedFactor,
      frameIndex,
      seq === 'jetpack'
    );

    // 2. Suspended blue/white chassis
    drawCroppedRegion(
      ctx,
      image,
      0,
      rig.headSplitY - 0.02,
      0.73,
      rig.hipSplitY - rig.headSplitY + 0.04,
      destX,
      destY,
      destW,
      destH,
      {
        offsetY: suspensionBob,
        rotateRad: Math.sin(omega) * (seq === 'jetpack' ? 0.045 : 0.018),
        pivotXNorm: 0.45,
        pivotYNorm: 0.9,
      }
    );

    // 3. Articulated silver mechanical claw flexing & grabbing
    if (rig.clawBox) {
      const c = rig.clawBox;
      const clawAngle =
        seq === 'peek'
          ? Math.sin(omega * 2.0) * 0.18
          : seq === 'grapple'
            ? -0.06
            : Math.sin(omega * 1.4) * 0.09;
      drawCroppedRegion(ctx, image, c.x, c.y, c.w, c.h, destX, destY, destW, destH, {
        offsetY: suspensionBob,
        offsetX: seq === 'grapple' ? 3 : 0,
        pivotXNorm: (c.pivotX - c.x) / c.w,
        pivotYNorm: (c.pivotY - c.y) / c.h,
        rotateRad: clawAngle,
      });
    }

    // 4. Head housing with gentle gyro tilt
    drawCroppedRegion(
      ctx,
      image,
      0.24,
      0.14,
      0.56,
      rig.headSplitY - 0.1,
      destX,
      destY,
      destW,
      destH,
      {
        offsetY: suspensionBob * 1.25,
        pivotXNorm: 0.5,
        pivotYNorm: 0.92,
        rotateRad: Math.sin(omega * 0.7 - 0.3) * 0.035,
      }
    );

    // 5. Spinning green radar dish sweeping left-right at 24 FPS
    if (rig.radarBox) {
      const r = rig.radarBox;
      drawCroppedRegion(ctx, image, r.x, r.y, r.w, r.h, destX, destY, destW, destH, {
        offsetY: suspensionBob * 1.35,
        pivotXNorm: (r.pivotX - r.x) / r.w,
        pivotYNorm: (r.pivotY - r.y) / r.h,
        rotateRad: Math.sin(omega * 1.15) * 0.24,
        scaleX: 0.78 + 0.22 * Math.abs(Math.cos(omega * 1.15)),
      });
    }

    drawSignatureVfx(ctx, meta, seq, destX, destY, destW, destH, quantisedSec, frameIndex);
    ctx.restore();
    return;
  }

  if (characterId === 'sky-dash') {
    // Athletic hoverboard surfer: carving knee-flex, body lean, ion cushion & energy wake
    const carveAngle =
      seq === 'peek'
        ? Math.sin(omega * 0.8) * 0.04
        : Math.sin(omega) * (seq === 'jetpack' ? 0.08 : 0.06);
    const kneeFlex = Math.abs(strideSin) * (seq === 'peek' ? 1.5 : 3.2);

    // 1. Hoverboard deck staying beneath boots with smooth tilt
    drawCroppedRegion(ctx, image, 0, 0.78, 1, 0.22, destX, destY, destW, destH, {
      rotateRad: carveAngle * 0.65,
      pivotXNorm: 0.5,
      pivotYNorm: 0.5,
    });

    // 2. Flexing bent-knee legs
    drawCroppedRegion(ctx, image, 0.14, 0.5, 0.72, 0.31, destX, destY, destW, destH, {
      offsetY: kneeFlex * 0.5,
      scaleY: 1 - kneeFlex * 0.008,
      pivotXNorm: 0.52,
      pivotYNorm: 0.95,
    });

    // 3. Leaning upper torso, arms & jetpack
    drawCroppedRegion(ctx, image, 0.05, 0.17, 0.9, 0.38, destX, destY, destW, destH, {
      offsetY: kneeFlex,
      offsetX: seq === 'jetpack' ? 2.5 : 0,
      rotateRad: carveAngle * 1.2 + (seq === 'jetpack' ? 0.09 : 0.03),
      pivotXNorm: 0.48,
      pivotYNorm: 0.9,
    });

    // 4. Aerodynamic helmet head stabilising horizon gaze
    drawCroppedRegion(ctx, image, 0.42, 0, 0.42, 0.3, destX, destY, destW, destH, {
      offsetY: kneeFlex * 1.1,
      offsetX: seq === 'jetpack' ? 3 : 0,
      rotateRad: -carveAngle * 0.35 + (seq === 'peek' ? Math.sin(omega * 0.7) * 0.05 : 0),
      pivotXNorm: 0.45,
      pivotYNorm: 0.9,
    });

    drawSignatureVfx(ctx, meta, seq, destX, destY, destW, destH, quantisedSec, frameIndex);
    ctx.restore();
    return;
  }

  // Standard articulated bipedal / tailed / expressive rig for remaining 9 companions
  const isWalking = seq === 'walk';
  const isLeaping = seq === 'grapple';
  const isCruise = seq === 'jetpack';
  const isPeek = seq === 'peek';

  const bodyBounce = isWalking
    ? Math.abs(strideSin) * (characterId === 'datapanda' ? 2.6 : 4.2)
    : isLeaping
      ? -3
      : isCruise
        ? Math.sin(omega * 0.9) * 2.5
        : Math.sin(omega * 0.75) * 1.8;

  const torsoLean = isWalking
    ? strideSin * (characterId === 'datapanda' ? 0.075 : 0.04)
    : isCruise
      ? 0.07
      : isLeaping
        ? -0.05
        : Math.sin(omega * 0.7) * 0.025;

  const squash = rig.rigidTorso
    ? 0
    : isWalking
      ? Math.pow(Math.max(0, -Math.abs(strideSin) + 0.25), 1.2) * 0.05
      : 0;

  // 1. Secondary fluffy tail / flowing hair behind body (overlapping action with lag!)
  if (rig.tailBox) {
    const t = rig.tailBox;
    const wag = Math.sin(omega - 0.65) * (isWalking ? 0.22 : isPeek ? 0.16 : 0.28);
    drawCroppedRegion(ctx, image, t.x, t.y, t.w, t.h, destX, destY, destW, destH, {
      offsetY: -bodyBounce * 0.55,
      pivotXNorm: (t.pivotX - t.x) / t.w,
      pivotYNorm: (t.pivotY - t.y) / t.h,
      rotateRad: wag,
    });
  }

  // 2. Left & right legs striding independently in opposite phase
  const splitX = rig.centerSplitX;
  const hipY = rig.hipSplitY;
  const legStrideX = isWalking ? (characterId === 'sparkychip' ? 5.5 : 4.2) : isLeaping ? 3.5 : 0;
  const legLiftY = isWalking ? (characterId === 'sparkychip' ? 5.0 : 4.5) : 0;

  // Left leg (back-left in front view)
  const leftSwing = isWalking ? strideSin : isLeaping ? -0.8 : isCruise ? -0.45 : 0;
  const leftLift = isWalking ? Math.max(0, strideSin) * legLiftY : isLeaping ? 3.5 : 0;
  drawCroppedRegion(ctx, image, 0, hipY - 0.03, splitX + 0.03, 1 - (hipY - 0.03), destX, destY, destW, destH, {
    offsetX: leftSwing * legStrideX,
    offsetY: -leftLift,
    pivotXNorm: 0.72,
    pivotYNorm: 0.08,
    rotateRad: leftSwing * (characterId === 'datapanda' ? 0.08 : 0.14),
  });

  // Right leg (opposite phase — grounded when left lifts!)
  const rightSwing = isWalking ? -strideSin : isLeaping ? 0.8 : isCruise ? 0.35 : 0;
  const rightLift = isWalking ? Math.max(0, -strideSin) * legLiftY : isLeaping ? 2 : 0;
  drawCroppedRegion(ctx, image, splitX - 0.03, hipY - 0.03, 1 - (splitX - 0.03), 1 - (hipY - 0.03), destX, destY, destW, destH, {
    offsetX: rightSwing * legStrideX,
    offsetY: -rightLift,
    pivotXNorm: 0.28,
    pivotYNorm: 0.08,
    rotateRad: rightSwing * (characterId === 'datapanda' ? 0.08 : 0.14),
  });

  // 3. Torso (central body) with subtle breathing / volume-conserving squash-and-stretch
  // Clip out articulated tailBox & rightArmX regions so moving parts never ghost-duplicate!
  const torsoTop = rig.headSplitY - 0.025;
  const torsoH = hipY - torsoTop + 0.05;
  const torsoDx = destX;
  const torsoDy = destY + torsoTop * destH - bodyBounce;
  const torsoDw = destW;
  const torsoDh = torsoH * destH;

  ctx.save();
  ctx.translate(torsoDx + torsoDw * 0.5, torsoDy + torsoDh * 0.85);
  ctx.rotate(torsoLean);
  if (!rig.rigidTorso) {
    ctx.scale(1 + squash * 0.55, 1 - squash * 0.65);
  }
  ctx.translate(-torsoDx - torsoDw * 0.5, -torsoDy - torsoDh * 0.85);

  if (rig.tailBox || rig.rightArmX !== undefined) {
    ctx.beginPath();
    ctx.rect(destX - 2, destY - 2, destW + 4, destH + 4);
    if (rig.tailBox) {
      const t = rig.tailBox;
      ctx.rect(destX + t.x * destW, destY + t.y * destH, t.w * destW, t.h * destH);
    }
    if (rig.rightArmX !== undefined) {
      ctx.rect(
        destX + rig.rightArmX * destW,
        destY + rig.headSplitY * destH,
        (1 - rig.rightArmX) * destW,
        (hipY - rig.headSplitY) * destH
      );
    }
    ctx.clip('evenodd');
  }
  ctx.drawImage(
    image,
    0,
    torsoTop * ih,
    iw,
    torsoH * ih,
    torsoDx,
    torsoDy,
    torsoDw,
    torsoDh
  );
  ctx.restore();

  // 4. Optional expressive wave on outer arm slice for waving characters during peek/walk
  if (rig.rightArmX !== undefined) {
    const waveAngle = isPeek
      ? Math.sin(omega * 1.6) * 0.22
      : isWalking
        ? strideCos * 0.14
        : Math.sin(omega * 1.2) * 0.12;
    drawCroppedRegion(
      ctx,
      image,
      rig.rightArmX - 0.015,
      rig.headSplitY - 0.02,
      1 - (rig.rightArmX - 0.015),
      hipY - rig.headSplitY + 0.02,
      destX,
      destY,
      destW,
      destH,
      {
        offsetY: -bodyBounce,
        pivotXNorm: 0.08,
        pivotYNorm: 0.55,
        rotateRad: waveAngle,
      }
    );
  }

  // 5. Head / ears / helmet with secondary phase lag & friendly nod
  const headTilt =
    Math.sin(omega * 0.9 - 0.35) * (isPeek ? 0.075 : isWalking ? 0.045 : 0.055);
  drawCroppedRegion(ctx, image, 0.06, 0, 0.88, rig.headSplitY + 0.03, destX, destY, destW, destH, {
    offsetY: -bodyBounce * 1.18,
    pivotXNorm: 0.5,
    pivotYNorm: 0.92,
    rotateRad: headTilt + torsoLean * 0.35,
  });

  // 6. Live character-specific HiDPI VFX (bars, sparks, steam, rainbow dots, code glyphs)
  drawSignatureVfx(ctx, meta, seq, destX, destY, destW, destH, quantisedSec, frameIndex);

  ctx.restore();
}
