/**
 * 60-FPS Articulated Companion Rig & Nature-Authentic VFX Engine
 *
 * Renders each non-BitBot KS2 Computing companion on a crisp HiDPI <canvas> at a
 * silky-smooth 60 frames per second (16.67 ms per frame) with grounded, natural
 * walking gait (zero jumping/hopping) while the stage wrapper glides horizontally.
 *
 * Every character is rigged individually according to its real body anatomy:
 *   - Tracked rovers roll on spinning bogie wheels & scrolling rubber tank treads
 *     with radar sweep and claw-winch tow (never floating in mid-air).
 *   - Hoverboard pilots carve smoothly on a glowing ion cushion with aero-ribbon wake.
 *   - Foxes stride smoothly with natural contrapposto & subtle circuit trail.
 *   - Pandas stroll with calm cushioned weight transfer & rising holographic chart bars.
 *   - Creative characters glide smoothly with overlapping secondary motion & paint/pixel trails.
 *   - Microchips stay rigid at the silicon core with brisk grounded strides & crackling sparks.
 *   - Inventors march with clockwork precision, steam puffs, & a pulsing lightbulb idea glow.
 *   - Astronauts & explorers stride calmly with smooth low-gravity balance & thruster plumes.
 *   - Coders walk with natural human contrapposto & rising code glyphs.
 */

export const COMPANION_RIG_FPS = 60;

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

export interface BipedalLegRig {
  /** Hip-socket Y line where legs tuck seamlessly underneath torso/skirt/shorts hem (0..1). */
  hipY: number;
  /** Upward overlap above hipY so swinging thighs stay tucked cleanly inside the hip socket. */
  overlapY: number;
  /** Left leg horizontal bounding band and hip pivot X (normalised 0..1). */
  left: { minX: number; maxX: number; pivotX: number };
  /** Right leg horizontal bounding band and hip pivot X (normalised 0..1). */
  right: { minX: number; maxX: number; pivotX: number };
  /** Maximum hip swing angle in radians during natural walk stride. */
  maxSwingRad: number;
  /** Natural knee-bend vertical clearance ratio during forward leg swing. */
  kneeLiftRatio: number;
  /** Full 2-step stride distance as a ratio of rendered character height (locks legs to floor). */
  strideHeightRatio: number;
}

export interface CharacterAnatomicalRig {
  /** Y split separating head/ears/helmet from torso (0 = top, 1 = bottom). */
  headSplitY: number;
  /** Y split separating torso from legs/treads/board (0 = top, 1 = bottom). */
  hipSplitY: number;
  /** X split dividing left vs right leg (or front vs rear wheel area). */
  centerSplitX: number;
  /** Optional articulated bipedal leg rig for true alternating left/right leg walking. */
  legRig?: BipedalLegRig;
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
    cadenceHz: 1.4,
    vfxKind: 'treads',
    primaryColor: '#2554D4',
    secondaryColor: '#22D3EE',
    moveNames: {
      walk: 'Tread Drive Roll',
      grapple: 'Claw-Winch Tow Pull',
      jetpack: 'Turbo Track Cruise',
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
        { cx: 0.098, cy: 0.858, r: 0.085 },
        { cx: 0.225, cy: 0.900, r: 0.052 },
        { cx: 0.292, cy: 0.735, r: 0.080 },
        { cx: 0.352, cy: 0.906, r: 0.052 },
        { cx: 0.485, cy: 0.882, r: 0.090 },
        { cx: 0.695, cy: 0.870, r: 0.052 },
        { cx: 0.818, cy: 0.856, r: 0.082 },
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
      walk: 'Smooth Fox Stride',
      grapple: 'Parkour Glide Arc',
      jetpack: 'Circuit-Dash Glide',
      peek: 'Ear-Tilt Wave',
    },
    rig: {
      headSplitY: 0.38,
      hipSplitY: 0.73,
      centerSplitX: 0.545,
      leftArmX: 0.4,
      rightArmX: 0.73,
      tailBox: { x: 0.04, y: 0.41, w: 0.38, h: 0.48, pivotX: 0.39, pivotY: 0.73 },
      propPoint: { x: 0.56, y: 0.2 },
      legRig: {
        hipY: 0.73,
        overlapY: 0.055,
        left: { minX: 0.39, maxX: 0.545, pivotX: 0.48 },
        right: { minX: 0.545, maxX: 0.78, pivotX: 0.61 },
        maxSwingRad: 0.34,
        kneeLiftRatio: 0.14,
        strideHeightRatio: 0.62,
      },
    },
  },
  datapanda: {
    id: 'datapanda',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 0.95,
    vfxKind: 'holo-chart',
    primaryColor: '#10B981',
    secondaryColor: '#38BDF8',
    moveNames: {
      walk: 'Calm Data Stroll',
      grapple: 'Steady Trail Glide',
      jetpack: 'Holo-Chart Slide',
      peek: 'Headset-Nod Wave',
    },
    rig: {
      headSplitY: 0.4,
      hipSplitY: 0.73,
      centerSplitX: 0.485,
      leftArmX: 0.31,
      rightArmX: 0.67,
      propPoint: { x: 0.72, y: 0.41 },
      legRig: {
        hipY: 0.73,
        overlapY: 0.06,
        left: { minX: 0.26, maxX: 0.485, pivotX: 0.39 },
        right: { minX: 0.485, maxX: 0.75, pivotX: 0.58 },
        maxSwingRad: 0.26,
        kneeLiftRatio: 0.11,
        strideHeightRatio: 0.55,
      },
    },
  },
  pixelina: {
    id: 'pixelina',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.2,
    vfxKind: 'rainbow-stylus',
    primaryColor: '#7C3AED',
    secondaryColor: '#EC4899',
    moveNames: {
      walk: 'Graceful Ribbon Stride',
      grapple: 'Rainbow Ribbon Glide',
      jetpack: 'Paint-Dash Surf',
      peek: 'Stylus Sparkle Wave',
    },
    rig: {
      headSplitY: 0.33,
      hipSplitY: 0.675,
      centerSplitX: 0.505,
      leftArmX: 0.34,
      rightArmX: 0.62,
      tailBox: { x: 0.16, y: 0.18, w: 0.24, h: 0.32, pivotX: 0.38, pivotY: 0.25 },
      propPoint: { x: 0.72, y: 0.33 },
      legRig: {
        hipY: 0.675,
        overlapY: 0.06,
        left: { minX: 0.33, maxX: 0.505, pivotX: 0.44 },
        right: { minX: 0.505, maxX: 0.71, pivotX: 0.57 },
        maxSwingRad: 0.33,
        kneeLiftRatio: 0.14,
        strideHeightRatio: 0.62,
      },
    },
  },
  sparkychip: {
    id: 'sparkychip',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.5,
    vfxKind: 'electric-chip',
    primaryColor: '#D98A16',
    secondaryColor: '#10B981',
    moveNames: {
      walk: 'Brisk Circuit Stride',
      grapple: 'Capacitor Glide Arc',
      jetpack: 'Circuit-Zip Cruise',
      peek: 'LED Pin-Wave',
    },
    rig: {
      headSplitY: 0.22,
      hipSplitY: 0.87,
      centerSplitX: 0.52,
      leftArmX: 0.24,
      rightArmX: 0.79,
      rigidTorso: true,
      propPoint: { x: 0.11, y: 0.32 },
      legRig: {
        hipY: 0.87,
        overlapY: 0.03,
        left: { minX: 0.3, maxX: 0.495, pivotX: 0.4 },
        right: { minX: 0.565, maxX: 0.76, pivotX: 0.65 },
        maxSwingRad: 0.28,
        kneeLiftRatio: 0.15,
        strideHeightRatio: 0.44,
      },
    },
  },
  novacoder: {
    id: 'novacoder',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 0.88,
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
      hipSplitY: 0.715,
      centerSplitX: 0.465,
      leftArmX: 0.33,
      rightArmX: 0.61,
      propPoint: { x: 0.46, y: 0.2 },
      legRig: {
        hipY: 0.715,
        overlapY: 0.05,
        left: { minX: 0.29, maxX: 0.465, pivotX: 0.4 },
        right: { minX: 0.465, maxX: 0.65, pivotX: 0.53 },
        maxSwingRad: 0.3,
        kneeLiftRatio: 0.13,
        strideHeightRatio: 0.6,
      },
    },
  },
  'space-explorer': {
    id: 'space-explorer',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.1,
    vfxKind: 'spyglass-jet',
    primaryColor: '#1D4ED8',
    secondaryColor: '#22D3EE',
    moveNames: {
      walk: 'Scout Horizon March',
      grapple: 'Ridge-Trail Glide',
      jetpack: 'Jetpack Survey Cruise',
      peek: 'Spyglass Spot Wave',
    },
    rig: {
      headSplitY: 0.33,
      hipSplitY: 0.695,
      centerSplitX: 0.525,
      leftArmX: 0.4,
      rightArmX: 0.62,
      propPoint: { x: 0.41, y: 0.62 },
      legRig: {
        hipY: 0.695,
        overlapY: 0.045,
        left: { minX: 0.38, maxX: 0.525, pivotX: 0.46 },
        right: { minX: 0.525, maxX: 0.7, pivotX: 0.58 },
        maxSwingRad: 0.32,
        kneeLiftRatio: 0.14,
        strideHeightRatio: 0.62,
      },
    },
  },
  'digital-artist': {
    id: 'digital-artist',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.15,
    vfxKind: 'paint-palette',
    primaryColor: '#E04E32',
    secondaryColor: '#F59E0B',
    moveNames: {
      walk: 'Studio Brush Stride',
      grapple: 'Palette-Arc Glide',
      jetpack: 'Scarf-Breeze Glide',
      peek: 'Sketchpad Hello',
    },
    rig: {
      headSplitY: 0.42,
      hipSplitY: 0.765,
      centerSplitX: 0.485,
      rightArmX: 0.72,
      tailBox: { x: 0.0, y: 0.38, w: 0.31, h: 0.48, pivotX: 0.29, pivotY: 0.76 },
      propPoint: { x: 0.86, y: 0.56 },
      legRig: {
        hipY: 0.765,
        overlapY: 0.05,
        left: { minX: 0.34, maxX: 0.485, pivotX: 0.42 },
        right: { minX: 0.485, maxX: 0.68, pivotX: 0.56 },
        maxSwingRad: 0.31,
        kneeLiftRatio: 0.13,
        strideHeightRatio: 0.56,
      },
    },
  },
  'robot-inventor': {
    id: 'robot-inventor',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.1,
    vfxKind: 'steam-bulb',
    primaryColor: '#D98A16',
    secondaryColor: '#0F8B6D',
    moveNames: {
      walk: 'Clockwork Gear March',
      grapple: 'Piston Rail Glide',
      jetpack: 'Steam-Jet Cruise',
      peek: 'Idea-Bulb Flash Wave',
    },
    rig: {
      headSplitY: 0.43,
      hipSplitY: 0.795,
      centerSplitX: 0.48,
      leftArmX: 0.22,
      rightArmX: 0.78,
      rigidTorso: true,
      propPoint: { x: 0.89, y: 0.29 },
      legRig: {
        hipY: 0.795,
        overlapY: 0.04,
        left: { minX: 0.24, maxX: 0.465, pivotX: 0.36 },
        right: { minX: 0.495, maxX: 0.71, pivotX: 0.58 },
        maxSwingRad: 0.29,
        kneeLiftRatio: 0.12,
        strideHeightRatio: 0.54,
      },
    },
  },
  'young-coder': {
    id: 'young-coder',
    alwaysGrounded: false,
    hasRotatingTreads: false,
    cadenceHz: 1.15,
    vfxKind: 'code-glyphs',
    primaryColor: '#0F8B6D',
    secondaryColor: '#2554D4',
    moveNames: {
      walk: 'Natural Stride Walk',
      grapple: 'Smooth Trail Glide',
      jetpack: 'Code-Sprint Cruise',
      peek: 'Friendly Hand-Wave',
    },
    rig: {
      headSplitY: 0.33,
      hipSplitY: 0.615,
      centerSplitX: 0.465,
      leftArmX: 0.39,
      rightArmX: 0.61,
      propPoint: { x: 0.37, y: 0.54 },
      legRig: {
        hipY: 0.615,
        overlapY: 0.06,
        left: { minX: 0.3, maxX: 0.465, pivotX: 0.405 },
        right: { minX: 0.465, maxX: 0.65, pivotX: 0.515 },
        maxSwingRad: 0.35,
        kneeLiftRatio: 0.15,
        strideHeightRatio: 0.66,
      },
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
  /** Horizontal distance travelled since sequence start (px) — locks leg stride & wheels to ground. */
  distancePx: number;
  /** Facing direction: 1 = moving right, -1 = moving left. */
  dir: 1 | -1;
  /** Normalized vertical lift above ground (0 = grounded). */
  liftRatio: number;
  /** Optional normalised horizontal speed [0..1] so legs taper smoothly to standing on stop. */
  speedNorm?: number;
}

/**
 * Quantises continuous time to smooth 60 frames per second cadence
 * so every articulated body, wheel, radar dish, and prop animates fluidly at 60 FPS.
 */
export function quantiseTo60FpsFrame(elapsedSec: number): {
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

/** Compatibility alias forwarding to the smooth 60-FPS quantiser. */
export function quantiseTo24FpsFrame(elapsedSec: number): {
  frameIndex: number;
  quantisedSec: number;
} {
  return quantiseTo60FpsFrame(elapsedSec);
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
  const { quantisedSec } = quantiseTo60FpsFrame(elapsedSec);

  if (seq === 'peek') {
    const brakeSettle = Math.sin(Math.min(1, clamped * 3) * Math.PI) * 1.8;
    const hum = (0.5 - 0.5 * Math.cos(quantisedSec * Math.PI * 4)) * 0.3;
    return {
      x: startX,
      liftY: 0,
      bobY: hum,
      tiltDeg: brakeSettle * dir,
    };
  }

  if (seq === 'grapple') {
    const tensionPull = clamped < 0.14 ? 0 : (clamped - 0.14) / 0.86;
    const easedX = 0.5 - 0.5 * Math.cos(Math.max(0, Math.min(1, tensionPull)) * Math.PI);
    const tugMicro = (0.5 - 0.5 * Math.cos(quantisedSec * Math.PI * 6)) * 0.35;
    return {
      x: startX + (endX - startX) * easedX,
      liftY: 0,
      bobY: tugMicro,
      tiltDeg: clamped >= 0.14 && clamped <= 0.9 ? 1.8 * dir : 0,
    };
  }

  if (seq === 'jetpack') {
    const easedX =
      clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
    const driveTilt = Math.sin(clamped * Math.PI);
    const microRoll = (0.5 - 0.5 * Math.cos(quantisedSec * Math.PI * 8)) * 0.45;
    return {
      x: startX + (endX - startX) * easedX,
      liftY: 0,
      bobY: microRoll,
      tiltDeg: -3.2 * driveTilt * dir,
    };
  }

  // Default `walk`: silky Tread Drive Roll — strictly glued to the floor (zero vertical bounce)
  const easedX = 0.5 - 0.5 * Math.cos(clamped * Math.PI);
  return {
    x: startX + (endX - startX) * easedX,
    liftY: 0,
    bobY: 0,
    tiltDeg: Math.sin(clamped * Math.PI) * 0.65 * dir,
  };
}

export interface SingleLegKinematics {
  /** Hip swing rotation in radians (negative swings foot forward +X, positive pushes back -X). */
  rotateRad: number;
  /** Vertical foot lift ratio during forward knee-bend swing (0 while planted on floor). */
  kneeLiftNorm: number;
  /** Subtle knee foreshortening scaleY during swing (1.0 while planted on floor). */
  scaleY: number;
  /** Subtle horizontal hip-stride reach shift (normalised to character width). */
  footShiftX: number;
  /** True when this leg is currently swinging in front of the other leg. */
  isFront: boolean;
}

export interface BipedalWalkLegPose {
  left: SingleLegKinematics;
  right: SingleLegKinematics;
  /** Subtle realistic double-frequency pelvis settle at wide stride (downward settle, NEVER jumping up). */
  torsoDipNorm: number;
  /** Gentle natural contrapposto torso lean in radians. */
  torsoLeanRad: number;
}

/**
 * Computes natural alternating left/right leg kinematics for 60-FPS grounded walking.
 * - While one leg is planted on the floor pushing backward, the opposite leg bends its knee
 *   and swings smoothly forward in exact 180° opposition (zero hopping/jumping).
 * - Scales smoothly by `motionBlend` [0..1] so feet come to a natural standing rest when stopping.
 */
export function computeBipedalWalkLegPose(
  phaseRad: number,
  maxSwingRad: number,
  kneeLiftRatio: number,
  motionBlend: number,
  seq: CompanionSequenceSlot
): BipedalWalkLegPose {
  const blend = Math.max(0, Math.min(1, motionBlend));

  if (seq === 'jetpack') {
    const gentleFloat = Math.sin(phaseRad * 0.5) * 0.06;
    return {
      left: {
        rotateRad: 0.16 + gentleFloat,
        kneeLiftNorm: 0.02,
        scaleY: 0.98,
        footShiftX: -0.015,
        isFront: false,
      },
      right: {
        rotateRad: -0.08 - gentleFloat,
        kneeLiftNorm: 0.04,
        scaleY: 0.97,
        footShiftX: 0.015,
        isFront: true,
      },
      torsoDipNorm: 0,
      torsoLeanRad: 0.045,
    };
  }

  if (seq === 'peek' || blend <= 0.001) {
    return {
      left: { rotateRad: 0, kneeLiftNorm: 0, scaleY: 1, footShiftX: 0, isFront: false },
      right: { rotateRad: 0, kneeLiftNorm: 0, scaleY: 1, footShiftX: 0, isFront: true },
      torsoDipNorm: 0,
      torsoLeanRad: 0,
    };
  }

  const computeLeg = (legPhase: number): SingleLegKinematics => {
    const swingSin = Math.sin(legPhase); // +1 = forward stride, -1 = rear push-off
    const swingCos = Math.cos(legPhase); // >0 = moving forward (swing phase), <=0 = planted stance
    const forwardSwing = Math.max(0, swingCos);
    const smoothSwingLift = forwardSwing * forwardSwing * (3 - 2 * forwardSwing); // smoothstep

    return {
      // Negative rotation around hip pivots foot (+Y) forward toward +X walking direction
      rotateRad: -swingSin * maxSwingRad * blend,
      kneeLiftNorm: smoothSwingLift * kneeLiftRatio * blend,
      scaleY: 1 - smoothSwingLift * 0.085 * blend,
      footShiftX: swingSin * 0.032 * blend,
      isFront: swingSin >= 0,
    };
  };

  const left = computeLeg(phaseRad);
  const right = computeLeg(phaseRad + Math.PI);

  // Real human/character gait: head is level at mid-stance and dips subtly (~1%) at widest stride
  const wideStride = 0.5 - 0.5 * Math.cos(phaseRad * 2);
  const torsoDipNorm = wideStride * 0.011 * blend;
  const torsoLeanRad = (0.022 + Math.sin(phaseRad) * 0.016) * blend;

  return { left, right, torsoDipNorm, torsoLeanRad };
}

interface ArticulatedLayerCache {
  sourceSrc: string;
  width: number;
  height: number;
  upperBody: HTMLCanvasElement;
  leftLeg: HTMLCanvasElement;
  rightLeg: HTMLCanvasElement;
}

const articulatedLayerCache = new Map<string, ArticulatedLayerCache>();

/**
 * Separates a bipedal companion cutout ONCE into 3 seamless overlapping offscreen layers
 * (`upperBody`, `leftLeg`, `rightLeg`) with soft feathered hip-socket masks so legs swing
 * naturally underneath jackets/skirts/shorts/pelvises with ZERO seams or detached limbs.
 */
function getArticulatedLayers(
  characterId: string,
  img: HTMLImageElement,
  legRig: BipedalLegRig
): ArticulatedLayerCache | null {
  if (typeof document === 'undefined') return null;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw <= 2 || ih <= 2) return null;

  const existing = articulatedLayerCache.get(characterId);
  if (existing && existing.sourceSrc === img.src && existing.width === iw && existing.height === ih) {
    return existing;
  }

  const makeLayer = () => {
    const c = document.createElement('canvas');
    c.width = iw;
    c.height = ih;
    return c;
  };

  const buildLegCanvas = (minXNorm: number, maxXNorm: number): HTMLCanvasElement => {
    const c = makeLayer();
    const g = c.getContext('2d');
    if (!g) return c;
    g.drawImage(img, 0, 0, iw, ih);

    // Build feathered leg mask: smooth alpha ramp across hip overlap, solid to shoe bottom
    const mask = makeLayer();
    const mg = mask.getContext('2d');
    if (mg) {
      const topY = Math.max(0, (legRig.hipY - legRig.overlapY) * ih);
      const solidY = Math.min(ih, (legRig.hipY + legRig.overlapY * 0.15) * ih);
      const x0 = Math.max(0, minXNorm * iw);
      const x1 = Math.min(iw, maxXNorm * iw);
      const grad = mg.createLinearGradient(0, topY, 0, solidY);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
      grad.addColorStop(1, 'rgba(255,255,255,1)');
      mg.fillStyle = grad;
      mg.fillRect(x0, topY, Math.max(1, x1 - x0), solidY - topY);
      mg.fillStyle = '#ffffff';
      mg.fillRect(x0, solidY - 0.5, Math.max(1, x1 - x0), ih - solidY + 1);

      g.globalCompositeOperation = 'destination-in';
      g.drawImage(mask, 0, 0);
      g.globalCompositeOperation = 'source-over';
    }
    return c;
  };

  const buildUpperCanvas = (): HTMLCanvasElement => {
    const c = makeLayer();
    const g = c.getContext('2d');
    if (!g) return c;
    g.drawImage(img, 0, 0, iw, ih);

    // Erase ONLY inside the leg X bands below hipY — keeps tails, wrenches & props 100% intact!
    const eraseMask = makeLayer();
    const eg = eraseMask.getContext('2d');
    if (eg) {
      const featherTop = Math.max(0, (legRig.hipY - 0.008) * ih);
      const eraseSolid = Math.min(ih, (legRig.hipY + 0.022) * ih);
      const bands = [legRig.left, legRig.right];
      for (const band of bands) {
        const bx0 = Math.max(0, band.minX * iw);
        const bx1 = Math.min(iw, band.maxX * iw);
        const bw = Math.max(1, bx1 - bx0);
        const grad = eg.createLinearGradient(0, featherTop, 0, eraseSolid);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, 'rgba(255,255,255,1)');
        eg.fillStyle = grad;
        eg.fillRect(bx0, featherTop, bw, eraseSolid - featherTop);
        eg.fillStyle = '#ffffff';
        eg.fillRect(bx0, eraseSolid - 0.5, bw, ih - eraseSolid + 1);
      }

      g.globalCompositeOperation = 'destination-out';
      g.drawImage(eraseMask, 0, 0);
      g.globalCompositeOperation = 'source-over';
    }
    return c;
  };

  const cache: ArticulatedLayerCache = {
    sourceSrc: img.src,
    width: iw,
    height: ih,
    upperBody: buildUpperCanvas(),
    leftLeg: buildLegCanvas(legRig.left.minX, legRig.left.maxX),
    rightLeg: buildLegCanvas(legRig.right.minX, legRig.right.maxX),
  };
  articulatedLayerCache.set(characterId, cache);
  return cache;
}

/**
 * Renders 60-FPS sub-frame crossfade interpolated BitBot sprite frames onto HiDPI canvas
 * so BitBot's 3D walking legs glide with true 60-FPS fluidity and zero jumping.
 */
export function renderInterpolatedSpriteFrame(
  ctx: CanvasRenderingContext2D,
  frameA: HTMLImageElement | undefined,
  frameB: HTMLImageElement | undefined,
  blend: number,
  canvasSize: number
): boolean {
  const readyA = frameA && frameA.complete && (frameA.naturalWidth || 0) > 0;
  const readyB = frameB && frameB.complete && (frameB.naturalWidth || 0) > 0;
  if (!readyA && !readyB) return false;

  ctx.clearRect(0, 0, canvasSize, canvasSize);
  const pad = canvasSize * 0.04;
  const drawSize = canvasSize - pad * 2;
  const alphaB = Math.max(0, Math.min(1, blend));

  if (readyA && readyB && frameA !== frameB && alphaB > 0.01) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.drawImage(frameA, pad, pad, drawSize, drawSize);
    ctx.globalAlpha = alphaB;
    ctx.drawImage(frameB, pad, pad, drawSize, drawSize);
    ctx.restore();
  } else if (readyA) {
    ctx.drawImage(frameA, pad, pad, drawSize, drawSize);
  } else if (readyB) {
    ctx.drawImage(frameB, pad, pad, drawSize, drawSize);
  }
  return true;
}

/** Deterministic pseudo-random helper for crisp repeatable 60-fps particles. */
function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Samples a point & tangent angle along a closed polyline loop at normalised arc-length `u` in [0..1). */
function sampleClosedTrackLoop(
  points: ReadonlyArray<readonly [number, number]>,
  u: number
): { x: number; y: number; angle: number } {
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLens.push(len);
    totalLen += len;
  }
  let target = (((u % 1) + 1) % 1) * totalLen;
  for (let i = 0; i < points.length; i += 1) {
    const len = segLens[i];
    if (target <= len || i === points.length - 1) {
      const t = len > 0 ? target / len : 0;
      const a = points[i];
      const b = points[(i + 1) % points.length];
      return {
        x: a[0] + (b[0] - a[0]) * t,
        y: a[1] + (b[1] - a[1]) * t,
        angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
      };
    }
    target -= len;
  }
  return { x: points[0][0], y: points[0][1], angle: 0 };
}

/** Draws realistic no-slip rotating bogie wheels + full closed-loop scrolling rubber tank treads on Cyber Rover. */
function drawRoverTreadMechanics(
  ctx: CanvasRenderingContext2D,
  rig: CharacterAnatomicalRig,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  distancePx: number,
  speedFactor: number,
  frameIndex: number,
  isBoost: boolean
) {
  // 1. All 7 visible wheels rotate smoothly at exact no-slip angular velocity (distance / radius)
  if (rig.wheels) {
    for (const w of rig.wheels) {
      const cx = destX + w.cx * destW;
      const cy = destY + w.cy * destH;
      const r = w.r * Math.min(destW, destH) * 0.78;
      // Exact rolling physics: theta = distance / radius (clockwise when rolling right +X)
      const wheelTheta = distancePx / Math.max(4, r);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(wheelTheta);

      // Subtle metallic inner rim ring
      ctx.strokeStyle = isBoost ? 'rgba(56, 189, 248, 0.72)' : 'rgba(15, 23, 42, 0.42)';
      ctx.lineWidth = Math.max(1.0, r * 0.12);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();

      // 5 crisp rotating wheel spokes + rim bolts clearly visible while rolling
      ctx.strokeStyle = isBoost ? 'rgba(56, 189, 248, 0.92)' : 'rgba(241, 245, 249, 0.86)';
      ctx.lineWidth = Math.max(1.3, r * 0.17);
      ctx.lineCap = 'round';
      for (let spoke = 0; spoke < 5; spoke += 1) {
        const a = (spoke * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24);
        ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
        ctx.stroke();

        // Dark recessed lug shadow beside each spoke for unmistakable 3D rotation
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.beginPath();
        ctx.arc(Math.cos(a + 0.31) * r * 0.56, Math.sin(a + 0.31) * r * 0.56, Math.max(1, r * 0.11), 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing axle hub
      ctx.fillStyle = isBoost ? '#38BDF8' : '#22D3EE';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.6, r * 0.23), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 2. Continuous closed-loop rubber tread cleats travelling around BOTH triangular tank tracks
  const nearTrackLoop: ReadonlyArray<readonly [number, number]> = [
    [destX + 0.045 * destW, destY + 0.84 * destH],
    [destX + 0.26 * destW, destY + 0.65 * destH],
    [destX + 0.345 * destW, destY + 0.66 * destH],
    [destX + 0.555 * destW, destY + 0.86 * destH],
    [destX + 0.51 * destW, destY + 0.965 * destH],
    [destX + 0.075 * destW, destY + 0.945 * destH],
  ];
  const farTrackLoop: ReadonlyArray<readonly [number, number]> = [
    [destX + 0.655 * destW, destY + 0.86 * destH],
    [destX + 0.72 * destW, destY + 0.68 * destH],
    [destX + 0.895 * destW, destY + 0.84 * destH],
    [destX + 0.845 * destW, destY + 0.935 * destH],
    [destX + 0.675 * destW, destY + 0.92 * destH],
  ];

  const drawLoopCleats = (
    loop: ReadonlyArray<readonly [number, number]>,
    cleatCount: number,
    loopScalePx: number,
    alpha: number
  ) => {
    const phase = (distancePx / Math.max(24, loopScalePx)) % 1;
    ctx.save();
    for (let i = 0; i < cleatCount; i += 1) {
      // Clockwise around track loop = top moves forward, bottom grips ground moving backward!
      const u = (i / cleatCount + phase) % 1;
      const pt = sampleClosedTrackLoop(loop, u);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = isBoost
        ? `rgba(56, 189, 248, ${alpha})`
        : `rgba(226, 232, 240, ${alpha * 0.72})`;
      ctx.fillRect(-2.4, -1.6, 4.8, 3.0);
      ctx.fillStyle = `rgba(15, 23, 42, ${alpha * 0.8})`;
      ctx.fillRect(-1.2, -1.2, 2.4, 2.2);
      ctx.restore();
    }
    ctx.restore();
  };

  drawLoopCleats(nearTrackLoop, 18, destW * 1.45, 0.85);
  drawLoopCleats(farTrackLoop, 10, destW * 0.95, 0.65);

  // 3. Subtle ground rolling dust puffs behind rear tread only while driving
  if (speedFactor > 0.12) {
    const count = isBoost ? 4 : 2;
    for (let i = 0; i < count; i += 1) {
      const life = ((frameIndex * 0.045 + i / count) % 1);
      const px = destX + (0.04 - life * (isBoost ? 0.22 : 0.13)) * destW;
      const py = destY + (0.95 - life * 0.08 - hash01(i + Math.floor(frameIndex / 6)) * 0.03) * destH;
      const radius = (1 - life) * (isBoost ? 5.5 : 3.6);
      ctx.save();
      ctx.globalAlpha = (1 - life) * (isBoost ? 0.75 : 0.38);
      ctx.fillStyle = isBoost ? (i % 2 === 0 ? '#38BDF8' : '#FACC15') : '#CBD5E1';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.0, radius), 0, Math.PI * 2);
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
 * Renders one crisp 60-fps articulated frame of a non-BitBot companion onto the canvas
 * with real alternating leg walking (feathered hip-socket overlap) or no-slip rolling wheels.
 */
export function renderArticulatedCompanionFrame(params: RigRenderParams): void {
  const { ctx, image, canvasSize, characterId, seq, elapsedSec, distancePx, speedNorm } = params;
  const meta = CHARACTER_SIGNATURE_MOVES[characterId];
  ctx.clearRect(0, 0, canvasSize, canvasSize);
  if (!image.complete || (image.naturalWidth || 0) <= 0) return;

  // Fallback for unknown ids
  if (!meta) {
    ctx.drawImage(image, 0, 0, canvasSize, canvasSize);
    return;
  }

  const { frameIndex, quantisedSec } = quantiseTo60FpsFrame(elapsedSec);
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

  ctx.save();
  const omega = quantisedSec * Math.PI * 2 * meta.cadenceHz;

  // Unified 60-FPS feathered hip-socket kinematics — NEVER slices legs/arms/heads apart!
  // Torso hem overlaps soft feathered hip sockets for natural leg walking with ZERO broken limbs!
  const isWalking = seq === 'walk';
  const isCruise = seq === 'jetpack';
  const isPeek = seq === 'peek';

  if (characterId === 'cyber-rover') {
    // Grounded tank-tread drive: ZERO jumping, real no-slip rolling wheels & closed-loop treads
    const activeMotion = isPeek ? 0 : speedNorm ?? (isCruise ? 1.0 : 0.85);
    const speedFactor = isPeek ? 0 : (isCruise ? 1.5 : 1.0) * activeMotion;
    const pitchRad = isPeek
      ? Math.sin(omega * 0.55) * 0.008
      : isCruise
        ? -0.014 * activeMotion
        : 0.006 * activeMotion;

    const pivotX = destX + destW * 0.5;
    const pivotY = destY + destH * 0.96;

    // Grounded soft contact shadow firmly under tank treads
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(pivotX, destY + destH * 0.985, destW * 0.45, destH * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(pitchRad);
    ctx.drawImage(image, -destW * 0.5, -destH * 0.96, destW, destH);
    ctx.restore();

    drawRoverTreadMechanics(
      ctx,
      rig,
      destX,
      destY,
      destW,
      destH,
      distancePx,
      speedFactor,
      frameIndex,
      isCruise
    );
    drawSignatureVfx(ctx, meta, seq, destX, destY, destW, destH, quantisedSec, frameIndex);
    ctx.restore();
    return;
  }

  if (characterId === 'sky-dash') {
    // Smooth hoverboard cruiser: calm buoyant glide & gentle carving tilt (zero hopping)
    const carveAngle = isPeek
      ? Math.sin(omega * 0.7) * 0.02
      : isCruise
        ? 0.04 + Math.sin(omega * 0.85) * 0.022
        : Math.sin(omega * 0.8) * 0.028;
    const hoverLift = Math.sin(omega * 0.85) * (isPeek ? 1.2 : isCruise ? 2.4 : 1.6);

    const pivotX = destX + destW * 0.5;
    const pivotY = destY + destH * 0.94;

    const shadowScale = Math.max(0.86, 1 - (hoverLift + 3) * 0.008);
    ctx.save();
    ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
    ctx.beginPath();
    ctx.ellipse(pivotX, destY + destH * 0.985, destW * 0.38 * shadowScale, destH * 0.036 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(pivotX, pivotY - hoverLift - 2);
    ctx.rotate(carveAngle);
    ctx.drawImage(image, -destW * 0.5, -destH * 0.94, destW, destH);
    ctx.restore();

    drawSignatureVfx(ctx, meta, seq, destX, destY - hoverLift - 2, destW, destH, quantisedSec, frameIndex);
    ctx.restore();
    return;
  }

  // True 60-FPS alternating bipedal leg-walking rig with seamless feathered hip sockets!
  const legRig = rig.legRig;
  const layers = legRig ? getArticulatedLayers(characterId, image, legRig) : null;

  if (legRig && layers) {
    // Lock leg walk cycle phase strictly to horizontal distance travelled so feet never skate!
    const stridePx = Math.max(24, destH * legRig.strideHeightRatio);
    const walkPhaseRad = isWalking
      ? (distancePx / stridePx) * Math.PI * 2
      : omega * 0.85;
    const motionBlend = isWalking ? Math.max(0, Math.min(1, speedNorm ?? 1)) : 0;

    const legPose = computeBipedalWalkLegPose(
      walkPhaseRad,
      legRig.maxSwingRad,
      legRig.kneeLiftRatio,
      motionBlend,
      seq
    );

    const hipLineY = destY + legRig.hipY * destH;
    const legLenPx = (1 - legRig.hipY) * destH;
    const torsoDipPx = legPose.torsoDipNorm * destH;

    // Dual grounded foot shadows that shift naturally with each stepping foot!
    const leftPivotX = destX + legRig.left.pivotX * destW;
    const rightPivotX = destX + legRig.right.pivotX * destW;
    const leftFootX = leftPivotX - Math.sin(legPose.left.rotateRad) * legLenPx + legPose.left.footShiftX * destW;
    const rightFootX = rightPivotX - Math.sin(legPose.right.rotateRad) * legLenPx + legPose.right.footShiftX * destW;

    ctx.save();
    for (const foot of [
      { x: leftFootX, lift: legPose.left.kneeLiftNorm },
      { x: rightFootX, lift: legPose.right.kneeLiftNorm },
    ]) {
      const s = Math.max(0.76, 1 - foot.lift * 1.4);
      ctx.fillStyle = `rgba(15, 23, 42, ${(0.22 * s).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(foot.x, destY + destH * 0.985, destW * 0.14 * s, destH * 0.028 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const drawLeg = (
      legCanvas: HTMLCanvasElement,
      pivotX: number,
      kin: SingleLegKinematics,
      isBackLeg: boolean
    ) => {
      const liftPx = kin.kneeLiftNorm * legLenPx;
      const shiftXPx = kin.footShiftX * destW;
      ctx.save();
      if (isBackLeg && isWalking) {
        ctx.filter = 'brightness(0.93)';
      }
      ctx.translate(pivotX + shiftXPx, hipLineY + torsoDipPx - liftPx);
      ctx.rotate(kin.rotateRad);
      ctx.scale(1, kin.scaleY);
      ctx.drawImage(
        legCanvas,
        destX - pivotX,
        destY - hipLineY,
        destW,
        destH
      );
      ctx.restore();
    };

    // Draw back leg first, then front leg on top for realistic 3D depth occlusion!
    if (legPose.left.isFront) {
      drawLeg(layers.rightLeg, rightPivotX, legPose.right, true);
      drawLeg(layers.leftLeg, leftPivotX, legPose.left, false);
    } else {
      drawLeg(layers.leftLeg, leftPivotX, legPose.left, true);
      drawLeg(layers.rightLeg, rightPivotX, legPose.right, false);
    }

    // Draw upper body cleanly OVER both feathered hip sockets — ZERO gaps, ZERO broken limbs!
    const torsoPivotX = destX + ((legRig.left.pivotX + legRig.right.pivotX) * 0.5) * destW;
    const idleBreathScale = isPeek ? 1 + Math.sin(omega * 0.75) * 0.008 : 1;
    const idleLean = isPeek ? Math.sin(omega * 0.65) * 0.016 : legPose.torsoLeanRad;

    ctx.save();
    ctx.translate(torsoPivotX, hipLineY + torsoDipPx);
    ctx.rotate(idleLean);
    ctx.scale(idleBreathScale, 1 / idleBreathScale);
    ctx.drawImage(
      layers.upperBody,
      destX - torsoPivotX,
      destY - hipLineY,
      destW,
      destH
    );
    ctx.restore();

    drawSignatureVfx(ctx, meta, seq, destX, destY + torsoDipPx, destW, destH, quantisedSec, frameIndex);
    ctx.restore();
    return;
  }

  // Fallback for environments without offscreen canvas (e.g. SSR/Node)
  const pivotX = destX + destW * 0.5;
  const pivotY = destY + destH * 0.985;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.drawImage(image, -destW * 0.5, -destH * 0.985, destW, destH);
  ctx.restore();
  drawSignatureVfx(ctx, meta, seq, destX, destY, destW, destH, quantisedSec, frameIndex);
  ctx.restore();
}
