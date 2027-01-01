import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  CHARACTER_SIGNATURE_MOVES,
  COMPANION_RIG_FPS,
  computeGroundedRoverKinematics,
  renderArticulatedCompanionFrame,
  renderInterpolatedSpriteFrame,
} from '../../utils/companionRigEngine';
import {
  COMPANION_CHEER_EVENT,
  COMPANION_PREFS_CHANGED_EVENT,
  type CompanionCheerDetail,
  getCompanionMoveMeta,
  getCompanionPrefs,
} from '../../utils/companionPrefs';
import { magicSoundFx } from '../../utils/magicSoundFx';

export type BitBotFullFrame =
  | 'idle'
  | 'idle-blink'
  | 'idle-smile'
  | 'idle-wink'
  | 'jump'
  | 'wave'
  | 'wave-b';

export type BitBotSequenceId = 'walk' | 'grapple' | 'jetpack' | 'peek';

export type CharacterMovementType =
  | 'robot'
  | 'fox'
  | 'panda'
  | 'creative'
  | 'chip'
  | 'space'
  | 'coder'
  | 'rover'
  | 'flyer';

export interface CharacterMovementProfile {
  type: CharacterMovementType;
  label: string;
  /** Number of stride/hop oscillations per walk cycle. */
  strideCycles: number;
  /** Vertical bounce height in px during walk (near 0 for rolling rover). */
  walkBobPx: number;
  /** Body sway/pitch angle in degrees during walk. */
  walkTiltDeg: number;
  /** Vertical bob amplitude during peek/wave. */
  peekBobPx: number;
  /** Tilt sway during peek/wave. */
  peekTiltDeg: number;
  /** Multiplier for grapple pendulum apex height. */
  grappleApexScale: number;
  /** Multiplier for grapple banking tilt angle. */
  grappleBankScale: number;
  /** Multiplier for jetpack peak flight lift. */
  jetpackLiftScale: number;
  /** Extra buoyant hover wave amplitude in px during jetpack glide. */
  jetpackHoverPx: number;
  /** Subtle extra floor clearance during walk (used by hoverboard flyer). */
  hoverFloorOffsetPx: number;
  /** Walk physics curve style. */
  walkStyle: 'step' | 'hop' | 'waddle' | 'skip' | 'zip' | 'float' | 'roll' | 'hover';
  /** Relative selection weight per movement mode (keeps all 4 modes active!). */
  sequenceWeights: Readonly<Record<BitBotSequenceId, number>>;
}

/**
 * Character-type movement tuning so EVERY character follows BitBot's exact
 * 4-phase cinematic stage (peek, walk, grapple, jetpack) while feeling true
 * to its own body and personality.
 */
export const CHARACTER_MOVEMENT_PROFILES: Readonly<
  Record<CharacterMovementType, CharacterMovementProfile>
> = {
  robot: {
    type: 'robot',
    label: 'Smooth servo stride',
    strideCycles: 7,
    walkBobPx: 0,
    walkTiltDeg: 0,
    peekBobPx: 0.6,
    peekTiltDeg: 1.0,
    grappleApexScale: 1.0,
    grappleBankScale: 1.0,
    jetpackLiftScale: 1.0,
    jetpackHoverPx: 1.8,
    hoverFloorOffsetPx: 0,
    walkStyle: 'step',
    sequenceWeights: { walk: 1.45, grapple: 0.85, jetpack: 0.9, peek: 0.9 },
  },
  fox: {
    type: 'fox',
    label: 'Smooth agile stride',
    strideCycles: 8,
    walkBobPx: 0,
    walkTiltDeg: 0,
    peekBobPx: 0.7,
    peekTiltDeg: 1.2,
    grappleApexScale: 1.08,
    grappleBankScale: 1.12,
    jetpackLiftScale: 1.04,
    jetpackHoverPx: 2.2,
    hoverFloorOffsetPx: 0,
    walkStyle: 'step',
    sequenceWeights: { walk: 1.45, grapple: 1.0, jetpack: 0.9, peek: 0.85 },
  },
  panda: {
    type: 'panda',
    label: 'Calm cushioned stroll',
    strideCycles: 6,
    walkBobPx: 0,
    walkTiltDeg: 0.7,
    peekBobPx: 0.5,
    peekTiltDeg: 1.0,
    grappleApexScale: 0.84,
    grappleBankScale: 0.78,
    jetpackLiftScale: 0.86,
    jetpackHoverPx: 1.4,
    hoverFloorOffsetPx: 0,
    walkStyle: 'waddle',
    sequenceWeights: { walk: 1.6, grapple: 0.65, jetpack: 0.7, peek: 1.35 },
  },
  creative: {
    type: 'creative',
    label: 'Graceful natural stride',
    strideCycles: 7,
    walkBobPx: 0,
    walkTiltDeg: 0,
    peekBobPx: 0.6,
    peekTiltDeg: 1.1,
    grappleApexScale: 1.04,
    grappleBankScale: 1.06,
    jetpackLiftScale: 1.02,
    jetpackHoverPx: 2.2,
    hoverFloorOffsetPx: 0,
    walkStyle: 'step',
    sequenceWeights: { walk: 1.45, grapple: 0.95, jetpack: 1.0, peek: 1.0 },
  },
  chip: {
    type: 'chip',
    label: 'Brisk steady stride',
    strideCycles: 9,
    walkBobPx: 0,
    walkTiltDeg: 0,
    peekBobPx: 0.6,
    peekTiltDeg: 1.1,
    grappleApexScale: 1.05,
    grappleBankScale: 1.08,
    jetpackLiftScale: 1.06,
    jetpackHoverPx: 2.0,
    hoverFloorOffsetPx: 0,
    walkStyle: 'zip',
    sequenceWeights: { walk: 1.45, grapple: 0.95, jetpack: 1.1, peek: 0.9 },
  },
  space: {
    type: 'space',
    label: 'Smooth low-gravity stride',
    strideCycles: 6,
    walkBobPx: 0.9,
    walkTiltDeg: 0.8,
    peekBobPx: 0.8,
    peekTiltDeg: 1.1,
    grappleApexScale: 1.14,
    grappleBankScale: 0.95,
    jetpackLiftScale: 1.14,
    jetpackHoverPx: 3.0,
    hoverFloorOffsetPx: 2,
    walkStyle: 'float',
    sequenceWeights: { walk: 1.25, grapple: 1.05, jetpack: 1.35, peek: 0.85 },
  },
  coder: {
    type: 'coder',
    label: 'Natural walking stride',
    strideCycles: 7,
    walkBobPx: 0,
    walkTiltDeg: 0,
    peekBobPx: 0.6,
    peekTiltDeg: 1.0,
    grappleApexScale: 1.0,
    grappleBankScale: 1.0,
    jetpackLiftScale: 1.0,
    jetpackHoverPx: 1.8,
    hoverFloorOffsetPx: 0,
    walkStyle: 'step',
    sequenceWeights: { walk: 1.5, grapple: 0.85, jetpack: 0.9, peek: 1.1 },
  },
  rover: {
    type: 'rover',
    label: 'Smooth tracked roll',
    strideCycles: 8,
    walkBobPx: 0,
    walkTiltDeg: 0.45,
    peekBobPx: 0.25,
    peekTiltDeg: 0.6,
    grappleApexScale: 0.88,
    grappleBankScale: 0.72,
    jetpackLiftScale: 0.9,
    jetpackHoverPx: 1.0,
    hoverFloorOffsetPx: 0,
    walkStyle: 'roll',
    sequenceWeights: { walk: 1.8, grapple: 0.7, jetpack: 0.75, peek: 0.9 },
  },
  flyer: {
    type: 'flyer',
    label: 'Smooth hoverboard cruise',
    strideCycles: 5,
    walkBobPx: 1.1,
    walkTiltDeg: 1.8,
    peekBobPx: 0.9,
    peekTiltDeg: 1.2,
    grappleApexScale: 1.14,
    grappleBankScale: 1.15,
    jetpackLiftScale: 1.16,
    jetpackHoverPx: 3.2,
    hoverFloorOffsetPx: 9,
    walkStyle: 'hover',
    sequenceWeights: { walk: 1.2, grapple: 1.05, jetpack: 1.45, peek: 0.75 },
  },
};

export interface PlatformRoamingCharacter {
  id: string;
  name: string;
  portraitSrc: string;
  /** Borderless full-body transparent cutout matching BitBot's stage presentation. */
  fullBodySrc?: string;
  /** True when the asset is already a crisp transparent cutout (no soft vignette mask needed). */
  isTransparentFullBody?: boolean;
  movementType: CharacterMovementType;
  accentHex: string;
  glowRgba: string;
  ringRgba: string;
  usesSpriteFrames?: boolean;
}

/**
 * Full roster of house-style KS2 Computing platform characters who share BitBot's
 * exact cinematic full-body 4-phase stage (peek, walk, grapple, jetpack) with
 * movement customised to each character type.
 */
export const PLATFORM_ROAMING_CHARACTERS: readonly PlatformRoamingCharacter[] = [
  {
    id: 'bitbot',
    name: 'BitBot',
    portraitSrc: '/assets/extracted-characters/avatar-bitbot.jpg',
    movementType: 'robot',
    accentHex: '#2554D4',
    glowRgba: 'rgba(37, 84, 212, 0.42)',
    ringRgba: 'rgba(37, 84, 212, 0.36)',
    usesSpriteFrames: true,
    isTransparentFullBody: true,
  },
  {
    id: 'bytefox',
    name: 'ByteFox',
    portraitSrc: '/assets/extracted-characters/avatar-bytefox.jpg',
    fullBodySrc: '/assets/animated-frames/companions/bytefox-full.webp',
    isTransparentFullBody: true,
    movementType: 'fox',
    accentHex: '#0F8B6D',
    glowRgba: 'rgba(15, 139, 109, 0.42)',
    ringRgba: 'rgba(15, 139, 109, 0.36)',
  },
  {
    id: 'datapanda',
    name: 'DataPanda',
    portraitSrc: '/assets/extracted-characters/avatar-datapanda.jpg',
    fullBodySrc: '/assets/animated-frames/companions/datapanda-full.webp',
    isTransparentFullBody: true,
    movementType: 'panda',
    accentHex: '#10B981',
    glowRgba: 'rgba(16, 185, 129, 0.40)',
    ringRgba: 'rgba(16, 185, 129, 0.36)',
  },
  {
    id: 'pixelina',
    name: 'Pixelina',
    portraitSrc: '/assets/extracted-characters/avatar-pixelina.jpg',
    fullBodySrc: '/assets/animated-frames/companions/pixelina-full.webp',
    isTransparentFullBody: true,
    movementType: 'creative',
    accentHex: '#7C3AED',
    glowRgba: 'rgba(124, 58, 237, 0.40)',
    ringRgba: 'rgba(124, 58, 237, 0.34)',
  },
  {
    id: 'sparkychip',
    name: 'SparkyChip',
    portraitSrc: '/assets/extracted-characters/avatar-sparkychip.jpg',
    fullBodySrc: '/assets/animated-frames/companions/sparkychip-full.webp',
    isTransparentFullBody: true,
    movementType: 'chip',
    accentHex: '#D98A16',
    glowRgba: 'rgba(217, 138, 22, 0.42)',
    ringRgba: 'rgba(217, 138, 22, 0.36)',
  },
  {
    id: 'novacoder',
    name: 'NovaCoder',
    portraitSrc: '/assets/extracted-characters/avatar-novacoder.jpg',
    fullBodySrc: '/assets/animated-frames/companions/novacoder-full.webp',
    isTransparentFullBody: true,
    movementType: 'space',
    accentHex: '#0284C7',
    glowRgba: 'rgba(2, 132, 199, 0.42)',
    ringRgba: 'rgba(2, 132, 199, 0.36)',
  },
  {
    id: 'digital-artist',
    name: 'Digital Artist',
    portraitSrc: '/assets/extracted-characters/avatar-digital-artist.jpg',
    fullBodySrc: '/assets/animated-frames/companions/digital-artist-full.webp',
    isTransparentFullBody: true,
    movementType: 'creative',
    accentHex: '#E04E32',
    glowRgba: 'rgba(224, 78, 50, 0.40)',
    ringRgba: 'rgba(224, 78, 50, 0.34)',
  },
  {
    id: 'robot-inventor',
    name: 'Robot Inventor',
    portraitSrc: '/assets/extracted-characters/avatar-robot-inventor.jpg',
    fullBodySrc: '/assets/animated-frames/companions/robot-inventor-full.webp',
    isTransparentFullBody: true,
    movementType: 'robot',
    accentHex: '#D98A16',
    glowRgba: 'rgba(217, 138, 22, 0.40)',
    ringRgba: 'rgba(217, 138, 22, 0.35)',
  },
  {
    id: 'space-explorer',
    name: 'Space Explorer',
    portraitSrc: '/assets/extracted-characters/avatar-space-explorer.jpg',
    fullBodySrc: '/assets/animated-frames/companions/space-explorer-full.webp',
    isTransparentFullBody: true,
    movementType: 'space',
    accentHex: '#1D4ED8',
    glowRgba: 'rgba(29, 78, 216, 0.42)',
    ringRgba: 'rgba(29, 78, 216, 0.36)',
  },
  {
    id: 'young-coder',
    name: 'Young Coder',
    portraitSrc: '/assets/extracted-characters/avatar-young-coder.jpg',
    fullBodySrc: '/assets/animated-frames/companions/young-coder-full.webp',
    isTransparentFullBody: true,
    movementType: 'coder',
    accentHex: '#0F8B6D',
    glowRgba: 'rgba(15, 139, 109, 0.40)',
    ringRgba: 'rgba(15, 139, 109, 0.35)',
  },
  {
    id: 'cyber-rover',
    name: 'Cyber Rover',
    portraitSrc: '/assets/extracted-characters/game-maze-rover-hero.jpg',
    fullBodySrc: '/assets/animated-frames/companions/cyber-rover-full.webp',
    isTransparentFullBody: true,
    movementType: 'rover',
    accentHex: '#2554D4',
    glowRgba: 'rgba(37, 84, 212, 0.40)',
    ringRgba: 'rgba(37, 84, 212, 0.34)',
  },
  {
    id: 'sky-dash',
    name: 'Sky Dash',
    portraitSrc: '/assets/extracted-characters/game-sky-dash-hero-figure.jpg',
    fullBodySrc: '/assets/animated-frames/companions/sky-dash-full.webp',
    isTransparentFullBody: true,
    movementType: 'flyer',
    accentHex: '#0891B2',
    glowRgba: 'rgba(8, 145, 178, 0.42)',
    ringRgba: 'rgba(8, 145, 178, 0.35)',
  },
];

/** Picks a random platform character, avoiding back-to-back repeats. */
export function pickRandomRoamingCharacter(excludeId?: string): PlatformRoamingCharacter {
  const pool = excludeId
    ? PLATFORM_ROAMING_CHARACTERS.filter((char) => char.id !== excludeId)
    : PLATFORM_ROAMING_CHARACTERS;
  const source = pool.length > 0 ? pool : PLATFORM_ROAMING_CHARACTERS;
  return source[Math.floor(Math.random() * source.length)];
}

/** Picks a movement sequence weighted for the character's movement type without repeating back-to-back. */
export function pickWeightedSequenceForCharacter(
  character: PlatformRoamingCharacter,
  excludeSeq?: BitBotSequenceId | null,
  randomRoll = Math.random()
): BitBotSequenceId {
  const profile = CHARACTER_MOVEMENT_PROFILES[character.movementType];
  const candidates = BITBOT_SEQUENCES.filter((s) => s !== excludeSeq);
  const totalWeight = candidates.reduce((sum, s) => sum + (profile.sequenceWeights[s] ?? 1), 0);
  let threshold = Math.max(0, Math.min(0.9999, randomRoll)) * totalWeight;
  for (const seq of candidates) {
    threshold -= profile.sequenceWeights[seq] ?? 1;
    if (threshold <= 0) return seq;
  }
  return candidates[candidates.length - 1];
}

export const BITBOT_FRAME_COUNT = 24;
export const BITBOT_WALK_FRAME_COUNT = BITBOT_FRAME_COUNT;

/** Calm, unhurried movement durations (in seconds) for smooth cinematic gliding. */
export const COMPANION_ROAM_DURATION_SECONDS: Readonly<Record<BitBotSequenceId, number>> = {
  walk: 16.5,
  grapple: 15.5,
  jetpack: 17.5,
  peek: 9.5,
};

/** Full slow welcome sequence duration (in seconds). */
export const COMPANION_WELCOME_DURATION_SECONDS = 23.0;

/** Crisp readable bubble lifetime — disappears cleanly after enough time to read. */
export const COMPANION_MESSAGE_DISPLAY_MS = 4200;

// Active roaming movements: Spider-Man grapple swing removed per user request — keep walk, jetpack & peek
const BITBOT_SEQUENCES: readonly BitBotSequenceId[] = ['walk', 'jetpack', 'peek'];
const WELCOMED_SESSION_PREFIX = 'mycomputing_bitbot_welcomed:';

export function bitBotSeqSrc(seq: BitBotSequenceId, index: number): string {
  const padded = String(
    ((index % BITBOT_FRAME_COUNT) + BITBOT_FRAME_COUNT) % BITBOT_FRAME_COUNT
  ).padStart(2, '0');
  return `/assets/animated-frames/bitbot-full/bitbot-${seq}-${padded}.webp`;
}

export function bitBotWalkSrc(index: number): string {
  return bitBotSeqSrc('walk', index);
}

export function bitBotFullSrc(frame: BitBotFullFrame): string {
  return `/assets/animated-frames/bitbot-full/bitbot-full-${frame}.webp`;
}

export const BITBOT_FULL_FRAMES: readonly { id: BitBotFullFrame; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'idle-blink', label: 'Blink' },
  { id: 'idle-smile', label: 'Big Smile' },
  { id: 'idle-wink', label: 'Wink' },
  { id: 'jump', label: 'Jump' },
  { id: 'wave', label: 'Wave A' },
  { id: 'wave-b', label: 'Wave B' },
];

const WELCOME_OPENERS_PERSONALISED: readonly string[] = [
  'Welcome, {name}! Enjoy Computing!',
  'Hello {name}! Have a fun lesson!',
  'Hi {name}! Ready to shine today?',
  'Welcome back, {name}! Enjoy today!',
];

const WELCOME_OPENERS_GENERAL: readonly string[] = [
  'Welcome to Computing! Enjoy today!',
  'Hello there! Have a fun lesson!',
];

const WELCOME_CLOSERS_PERSONALISED: readonly string[] = [
  'Have a brilliant lesson, {name}!',
  'Enjoy exploring and coding, {name}!',
  'Have fun debugging today, {name}!',
];

const WELCOME_CLOSERS_GENERAL: readonly string[] = [
  'Have a brilliant Computing lesson!',
  'Enjoy exploring, testing, and coding!',
];

const PERSONALISED_PRAISES: readonly string[] = [
  'Great focus, {name}!',
  'Lovely work, {name}!',
  'Keep debugging, {name}!',
  'Good effort today, {name}!',
  'Nice thinking, {name}!',
  'One step at a time, {name}!',
  'Well done, {name}!',
  'Keep going, {name}!',
  'Neat coding, {name}!',
  'Good checking, {name}!',
  'Steady progress, {name}!',
  'Nice try, {name}!',
];

const GENERAL_PRAISES: readonly string[] = [
  'Great focus today!',
  'Try, test, and check!',
  'Keep debugging step by step!',
  'Take your time and check!',
  'Good computing work today!',
  'Stay safe and kind online!',
  'Keep going, you can do it!',
];

function extractFirstName(studentName?: string): string {
  return studentName?.trim().split(/\s+/)[0] || '';
}

export function pickBitBotWelcomeMessages(studentName?: string): [string, string] {
  const firstName = extractFirstName(studentName);
  const openers = firstName
    ? WELCOME_OPENERS_PERSONALISED.map((tpl) => tpl.replace('{name}', firstName))
    : WELCOME_OPENERS_GENERAL;
  const closers = firstName
    ? WELCOME_CLOSERS_PERSONALISED.map((tpl) => tpl.replace('{name}', firstName))
    : WELCOME_CLOSERS_GENERAL;

  const opener = openers[Math.floor(Math.random() * openers.length)];
  const closer = closers[Math.floor(Math.random() * closers.length)];
  return [opener, closer];
}

export function pickBitBotPraise(
  studentName?: string,
  lastText?: string,
  usedMessages?: Set<string>
): string {
  const firstName = extractFirstName(studentName);
  const pool = firstName
    ? PERSONALISED_PRAISES.map((tpl) => tpl.replace('{name}', firstName))
    : GENERAL_PRAISES;
  if (pool.length <= 1) return pool[0];

  let available = pool.filter((msg) => msg !== lastText && (!usedMessages || !usedMessages.has(msg)));
  if (available.length === 0) {
    usedMessages?.clear();
    available = pool.filter((msg) => msg !== lastText);
  }
  const source = available.length > 0 ? available : pool;
  const chosen = source[Math.floor(Math.random() * source.length)];
  usedMessages?.add(chosen);
  return chosen;
}

/** Random interval between subsequent character appearances (45s to 105s). */
export function nextBitBotAppearanceDelayMs(): number {
  return Math.round((45 + Math.random() * 60) * 1000);
}

export interface BitBotStageMetrics {
  device: 'mobile' | 'tablet' | 'pc';
  /** Square 1:1 sprite size matching the native 256x256 asset ratio. */
  sizePx: number;
  /** Clears mobile/tablet bottom navigation bar cleanly. */
  bottomPx: number;
  marginX: number;
  /** Maximum vertical travel for jetpack/grapple arcs without covering lesson cards. */
  maxLiftPx: number;
  bubbleMaxW: number;
}

/**
 * Computes aspect-ratio-safe (1:1) sprite dimensions and safe viewport margins
 * tuned for mobile (<640px), tablet (640–1023px), and desktop/PC (>=1024px).
 */
export function computeBitBotStageMetrics(vw: number, vh: number): BitBotStageMetrics {
  const safeW = Math.max(320, vw || 1280);
  const safeH = Math.max(480, vh || 800);

  if (safeW < 640) {
    return {
      device: 'mobile',
      sizePx: Math.round(Math.max(64, Math.min(82, safeW * 0.19, safeH * 0.13))),
      bottomPx: 76,
      marginX: 12,
      maxLiftPx: Math.round(Math.min(68, safeH * 0.11)),
      bubbleMaxW: Math.max(190, Math.min(244, safeW - 24)),
    };
  }

  if (safeW < 1024) {
    return {
      device: 'tablet',
      sizePx: Math.round(Math.max(84, Math.min(98, safeW * 0.11, safeH * 0.14))),
      bottomPx: 78,
      marginX: 18,
      maxLiftPx: Math.round(Math.min(100, safeH * 0.14)),
      bubbleMaxW: 260,
    };
  }

  return {
    device: 'pc',
    sizePx: Math.round(Math.max(106, Math.min(126, safeW * 0.085, safeH * 0.16))),
    bottomPx: 14,
    marginX: 28,
    maxLiftPx: Math.round(Math.min(136, safeH * 0.18)),
    bubbleMaxW: 280,
  };
}

/**
 * Jetpack 3-stage path: smooth boost up -> serene glide across -> gentle descent opposite side.
 */
export function computeJetpackFlightPose(
  p: number,
  startX: number,
  endX: number,
  maxTopFlightLift: number
): { x: number; liftY: number; tiltDeg: number } {
  const clamped = Math.max(0, Math.min(1, p));
  if (clamped < 0.28) {
    const u = clamped / 0.28;
    return {
      x: startX + (endX - startX) * (u * 0.14),
      liftY: Math.sin(u * Math.PI * 0.5) * maxTopFlightLift,
      tiltDeg: -6,
    };
  }
  if (clamped < 0.72) {
    const u = (clamped - 0.28) / 0.44;
    return {
      x: startX + (endX - startX) * (0.14 + u * 0.72),
      liftY: maxTopFlightLift + Math.sin(u * Math.PI * 2) * 8,
      tiltDeg: 5,
    };
  }
  const u = (clamped - 0.72) / 0.28;
  return {
    x: startX + (endX - startX) * (0.86 + u * 0.14),
    liftY: Math.cos(u * Math.PI * 0.5) * maxTopFlightLift,
    tiltDeg: 0,
  };
}

/**
 * Smooth wire-and-hook pendulum swing path with graceful banking tilt.
 */
export function computeGrappleSwingPose(
  p: number,
  startX: number,
  endX: number,
  swingApex: number,
  dir: 1 | -1
): { x: number; liftY: number; tiltDeg: number } {
  const clamped = Math.max(0, Math.min(1, p));
  const easedX = 0.5 - 0.5 * Math.cos(clamped * Math.PI);
  return {
    x: startX + (endX - startX) * easedX,
    liftY: Math.sin(clamped * Math.PI) * swingApex,
    tiltDeg: Math.cos(clamped * Math.PI) * -12 * dir,
  };
}

/**
 * Computes customised character kinematics inside BitBot's exact 4-phase stage
 * (`peek`, `walk`, `grapple`, `jetpack`) tailored to each character type.
 */
export function computeCharacterMovementPose(
  movementType: CharacterMovementType,
  seq: BitBotSequenceId,
  p: number,
  startX: number,
  endX: number,
  dir: 1 | -1,
  swingApex: number,
  maxTopFlightLift: number
): { x: number; liftY: number; bobY: number; tiltDeg: number } {
  const clamped = Math.max(0, Math.min(1, p));
  const profile = CHARACTER_MOVEMENT_PROFILES[movementType];

  if (seq === 'jetpack') {
    const pose = computeJetpackFlightPose(
      clamped,
      startX,
      endX,
      maxTopFlightLift * profile.jetpackLiftScale
    );
    return {
      x: pose.x,
      liftY: pose.liftY,
      bobY: Math.sin(clamped * Math.PI * 5) * profile.jetpackHoverPx,
      tiltDeg: pose.tiltDeg * dir * (movementType === 'flyer' ? 1.35 : 1),
    };
  }

  if (seq === 'grapple') {
    const pose = computeGrappleSwingPose(
      clamped,
      startX,
      endX,
      swingApex * profile.grappleApexScale,
      dir
    );
    return {
      x: pose.x,
      liftY: pose.liftY,
      bobY: movementType === 'space' || movementType === 'flyer' ? Math.sin(clamped * Math.PI * 4) * 3 : 0,
      tiltDeg: pose.tiltDeg * profile.grappleBankScale,
    };
  }

  if (seq === 'walk') {
    const eased = 0.5 - 0.5 * Math.cos(clamped * Math.PI);
    const phase = clamped * Math.PI * profile.strideCycles;
    const x = startX + (endX - startX) * eased;

    if (profile.walkStyle === 'roll') {
      const velocityPitch = Math.sin(clamped * Math.PI) * profile.walkTiltDeg * dir;
      return {
        x,
        liftY: 0,
        bobY: 0,
        tiltDeg: velocityPitch,
      };
    }

    if (profile.walkStyle === 'float' || profile.walkStyle === 'hover') {
      return {
        x,
        liftY: profile.hoverFloorOffsetPx,
        bobY: (0.5 + 0.5 * Math.sin(phase)) * profile.walkBobPx,
        tiltDeg:
          profile.walkStyle === 'hover'
            ? dir * 1.9 + Math.sin(phase * 0.5) * (profile.walkTiltDeg * 0.4)
            : Math.sin(phase) * profile.walkTiltDeg,
      };
    }

    // All grounded bipedal walkers glide strictly level along the floor (bobY === 0)
    // while their articulated legs perform the real 60-FPS walking stride on canvas!
    return {
      x,
      liftY: 0,
      bobY: 0,
      tiltDeg: profile.walkTiltDeg > 0 ? Math.sin(phase) * profile.walkTiltDeg : 0,
    };
  }

  return {
    x: startX,
    liftY: profile.hoverFloorOffsetPx,
    bobY: (0.5 - 0.5 * Math.cos(clamped * Math.PI * 2)) * profile.peekBobPx,
    tiltDeg: Math.sin(clamped * Math.PI * 2) * profile.peekTiltDeg,
  };
}

function hasSessionWelcomed(sessionKey: string): boolean {
  try {
    return window.sessionStorage.getItem(`${WELCOMED_SESSION_PREFIX}${sessionKey}`) === '1';
  } catch {
    return false;
  }
}

function markSessionWelcomed(sessionKey: string): void {
  try {
    window.sessionStorage.setItem(`${WELCOMED_SESSION_PREFIX}${sessionKey}`, '1');
  } catch {
    // Non-fatal in private browsing frames
  }
}

export interface BitBotBottomWalkerProps {
  /** Only active when a student is logged in. */
  enabled?: boolean;
  /** Unique login key (e.g. pupil code) so each first login triggers welcome movements once. */
  loginSessionKey?: string;
  studentName?: string;
  reducedMotion?: boolean;
  highContrast?: boolean;
}

type ActiveRoutine =
  | {
      kind: 'welcome';
      elapsed: number;
      duration: number;
      startX: number;
      leftX: number;
      rightX: number;
      markedWelcomed: boolean;
    }
  | {
      kind: 'roam';
      seq: BitBotSequenceId;
      elapsed: number;
      duration: number;
      startX: number;
      endX: number;
      dir: 1 | -1;
    };

/**
 * Multi-character cinematic companion engine for KS2 students:
 * 1. Randomly selects from ALL house-style platform characters (BitBot, ByteFox, DataPanda,
 *    Pixelina, SparkyChip, NovaCoder, Digital Artist, Robot Inventor, Space Explorer,
 *    Young Coder, Cyber Rover, Sky Dash) on each appearance without back-to-back repeats.
 * 2. Moves slowly and gracefully across all 4 full-body movements (peek, walk, grapple
 *    swing, jetpack glide) with cinematic aura, sparkle halo, thruster glow, and smooth
 *    scale-and-opacity entrances/exits.
 * 3. Displays ONE short, non-repeating Liquid Glass message that stays visible just long
 *    enough to read (~4.2s) and then fades away cleanly.
 */
export function BitBotBottomWalker({
  enabled = true,
  loginSessionKey,
  studentName,
  reducedMotion = false,
  highContrast = false,
}: BitBotBottomWalkerProps) {
  const actorRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const tailRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const rigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const companionImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const bitBotSeqImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const lastRigFrameRef = useRef<number>(-1);
  const lastCharIdRef = useRef<string>('');
  const distanceTravelledRef = useRef<number>(0);
  const prevXRef = useRef<number>(0);

  const [activeCharacter, setActiveCharacter] = useState<PlatformRoamingCharacter>(() =>
    pickRandomRoamingCharacter()
  );
  const activeCharacterRef = useRef<PlatformRoamingCharacter>(activeCharacter);
  activeCharacterRef.current = activeCharacter;

  const [activeMotion, setActiveMotion] = useState<BitBotSequenceId>('peek');
  const activeMotionRef = useRef<BitBotSequenceId>('peek');

  const [metrics, setMetrics] = useState<BitBotStageMetrics>(() =>
    typeof window !== 'undefined'
      ? computeBitBotStageMetrics(window.innerWidth, window.innerHeight)
      : computeBitBotStageMetrics(1280, 800)
  );
  const metricsRef = useRef<BitBotStageMetrics>(metrics);
  metricsRef.current = metrics;

  const [callout, setCallout] = useState<{ text: string; visible: boolean }>({
    text: '',
    visible: false,
  });
  const [bubbleBelow, setBubbleBelow] = useState(false);
  const bubbleBelowRef = useRef(false);

  const calloutHideTimerRef = useRef<number>(0);
  const nextMoveTimerRef = useRef<number>(0);
  const lastPraiseRef = useRef<string>('');
  const usedMessagesRef = useRef<Set<string>>(new Set());
  const lastSeqRef = useRef<BitBotSequenceId | null>(null);
  const studentNameRef = useRef<string | undefined>(studentName);
  studentNameRef.current = studentName;

  const syncMotionMode = useCallback((nextMotion: BitBotSequenceId) => {
    if (activeMotionRef.current !== nextMotion) {
      activeMotionRef.current = nextMotion;
      setActiveMotion(nextMotion);
    }
  }, []);

  const showBubble = useCallback((text: string, durationMs = COMPANION_MESSAGE_DISPLAY_MS) => {
    setCallout({ text, visible: true });
    if (calloutHideTimerRef.current) window.clearTimeout(calloutHideTimerRef.current);
    if (durationMs > 0) {
      calloutHideTimerRef.current = window.setTimeout(() => {
        setCallout((prev) => ({ ...prev, visible: false }));
      }, durationMs);
    }
  }, []);

  const hideBubble = useCallback(() => {
    if (calloutHideTimerRef.current) window.clearTimeout(calloutHideTimerRef.current);
    setCallout((prev) => ({ ...prev, visible: false }));
  }, []);

  // Preload BitBot 24-frame sequences & all platform character cutouts for 60-FPS canvas rendering
  useEffect(() => {
    if (!enabled || highContrast) return;
    BITBOT_SEQUENCES.forEach((seq) => {
      for (let i = 0; i < BITBOT_FRAME_COUNT; i += 1) {
        const pre = new Image();
        pre.src = bitBotSeqSrc(seq, i);
        bitBotSeqImagesRef.current.set(`${seq}-${i}`, pre);
      }
    });
    BITBOT_FULL_FRAMES.forEach((f) => {
      const pre = new Image();
      pre.src = bitBotFullSrc(f.id);
    });
    PLATFORM_ROAMING_CHARACTERS.forEach((char) => {
      const pre = new Image();
      pre.src = char.fullBodySrc || char.portraitSrc;
      if (!char.usesSpriteFrames) {
        companionImagesRef.current.set(char.id, pre);
      }
    });
  }, [enabled, highContrast]);

  // Keep mobile, tablet, and PC dimensions strictly proportional on resize/orientation change
  useEffect(() => {
    const syncMetrics = () => {
      setMetrics(
        computeBitBotStageMetrics(window.innerWidth || 1280, window.innerHeight || 800)
      );
    };
    syncMetrics();
    window.addEventListener('resize', syncMetrics, { passive: true });
    return () => window.removeEventListener('resize', syncMetrics);
  }, []);

  const stateRef = useRef<{
    x: number;
    liftY: number;
    bobY: number;
    tiltDeg: number;
    scale: number;
    dir: 1 | -1;
    opacity: number;
    lastSrc: string;
    routine: ActiveRoutine | null;
  }>({
    x: 40,
    liftY: 0,
    bobY: 0,
    tiltDeg: 0,
    scale: 1,
    dir: 1,
    opacity: 0,
    lastSrc: bitBotFullSrc('wave'),
    routine: null,
  });

  useEffect(() => {
    if (!enabled || highContrast) {
      stateRef.current.routine = null;
      stateRef.current.opacity = 0;
      hideBubble();
      return undefined;
    }

    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const setFrameSrc = (nextSrc: string) => {
      if (!activeCharacterRef.current.usesSpriteFrames) return;
      const st = stateRef.current;
      if (st.lastSrc === nextSrc) return;
      st.lastSrc = nextSrc;
      if (imgRef.current) imgRef.current.src = nextSrc;
    };

    const pickNextCharacter = (explicitId?: string) => {
      const prefs = getCompanionPrefs(loginSessionKey);
      const targetId =
        explicitId && explicitId !== 'auto'
          ? explicitId
          : prefs.favouriteCharacterId !== 'auto'
            ? prefs.favouriteCharacterId
            : null;
      const pinned = targetId
        ? PLATFORM_ROAMING_CHARACTERS.find((c) => c.id === targetId)
        : undefined;
      const chosen = pinned ?? pickRandomRoamingCharacter(activeCharacterRef.current.id);
      activeCharacterRef.current = chosen;
      setActiveCharacter(chosen);
      stateRef.current.lastSrc = chosen.usesSpriteFrames
        ? bitBotFullSrc('wave')
        : chosen.fullBodySrc || chosen.portraitSrc;
      return chosen;
    };

    const pickNextSeq = (chosenChar: PlatformRoamingCharacter): BitBotSequenceId => {
      const chosen = pickWeightedSequenceForCharacter(chosenChar, lastSeqRef.current);
      lastSeqRef.current = chosen;
      return chosen;
    };

    const scheduleRandomAppearance = () => {
      if (nextMoveTimerRef.current) window.clearTimeout(nextMoveTimerRef.current);
      nextMoveTimerRef.current = window.setTimeout(() => {
        const chosenChar = pickNextCharacter();
        const m = metricsRef.current;
        const vw = window.innerWidth || 1280;
        const minX = m.marginX;
        const maxX = Math.max(minX + 20, vw - m.marginX - m.sizePx);
        const span = Math.max(20, maxX - minX);

        if (prefersReduced) {
          const anchorX = Math.round(minX + span * (Math.random() > 0.5 ? 0.85 : 0.1));
          stateRef.current.x = anchorX;
          stateRef.current.liftY = 0;
          stateRef.current.bobY = 0;
          stateRef.current.scale = 1;
          stateRef.current.dir = anchorX > vw * 0.5 ? -1 : 1;
          stateRef.current.opacity = 0.96;
          syncMotionMode('peek');
          if (chosenChar.usesSpriteFrames) {
            setFrameSrc(bitBotFullSrc('idle-smile'));
          }
          const praise = pickBitBotPraise(
            studentNameRef.current,
            lastPraiseRef.current,
            usedMessagesRef.current
          );
          lastPraiseRef.current = praise;
          showBubble(praise, COMPANION_MESSAGE_DISPLAY_MS);
          window.setTimeout(() => {
            stateRef.current.opacity = 0;
            if (actorRef.current) actorRef.current.style.opacity = '0';
            if (shadowRef.current) shadowRef.current.style.opacity = '0';
            scheduleRandomAppearance();
          }, COMPANION_MESSAGE_DISPLAY_MS + 600);
          return;
        }

        const seq = pickNextSeq(chosenChar);
        syncMotionMode(seq);
        const fromLeft = Math.random() > 0.45;
        const startX = fromLeft ? minX + span * 0.08 : maxX - span * 0.08;
        const travelPx =
          seq === 'peek'
            ? 0
            : Math.min(span * 0.65, Math.max(90, span * (0.36 + Math.random() * 0.28)));
        const endX = fromLeft
          ? Math.min(maxX, startX + travelPx)
          : Math.max(minX, startX - travelPx);

        stateRef.current.x = startX;
        stateRef.current.liftY = 0;
        stateRef.current.bobY = 0;
        stateRef.current.scale = 0.82;
        stateRef.current.dir = fromLeft ? 1 : -1;
        distanceTravelledRef.current = 0;
        prevXRef.current = startX;
        lastRigFrameRef.current = -1;
        stateRef.current.routine = {
          kind: 'roam',
          seq,
          elapsed: 0,
          duration: COMPANION_ROAM_DURATION_SECONDS[seq],
          startX,
          endX,
          dir: stateRef.current.dir,
        };

        const praise = pickBitBotPraise(
          studentNameRef.current,
          lastPraiseRef.current,
          usedMessagesRef.current
        );
        lastPraiseRef.current = praise;
        showBubble(praise, COMPANION_MESSAGE_DISPLAY_MS);
      }, nextBitBotAppearanceDelayMs());
    };

    const startWelcomeRoutine = () => {
      const chosenChar = pickNextCharacter();
      const m = metricsRef.current;
      const vw = window.innerWidth || 1280;
      const minX = m.marginX;
      const maxX = Math.max(minX + 20, vw - m.marginX - m.sizePx);
      const span = Math.max(20, maxX - minX);
      const startX = Math.max(minX, maxX - Math.round(span * 0.1));
      const leftX = Math.min(maxX, Math.round(minX + span * 0.1));
      const rightX = Math.max(minX, maxX - Math.round(span * 0.08));
      const [firstSentence] = pickBitBotWelcomeMessages(studentNameRef.current);
      lastPraiseRef.current = firstSentence;
      usedMessagesRef.current.add(firstSentence);

      if (prefersReduced) {
        stateRef.current.x = startX;
        stateRef.current.liftY = 0;
        stateRef.current.bobY = 0;
        stateRef.current.tiltDeg = 0;
        stateRef.current.scale = 1;
        stateRef.current.dir = -1;
        stateRef.current.opacity = 0.96;
        syncMotionMode('peek');
        if (chosenChar.usesSpriteFrames) {
          setFrameSrc(bitBotFullSrc('wave'));
        }
        showBubble(firstSentence, COMPANION_MESSAGE_DISPLAY_MS);
        const markTimer = window.setTimeout(() => {
          if (loginSessionKey) markSessionWelcomed(loginSessionKey);
        }, 1500);
        const endTimer = window.setTimeout(() => {
          stateRef.current.opacity = 0;
          if (actorRef.current) actorRef.current.style.opacity = '0';
          if (shadowRef.current) shadowRef.current.style.opacity = '0';
          hideBubble();
          if (loginSessionKey) markSessionWelcomed(loginSessionKey);
          scheduleRandomAppearance();
        }, COMPANION_MESSAGE_DISPLAY_MS + 600);
        return () => {
          window.clearTimeout(markTimer);
          window.clearTimeout(endTimer);
        };
      }

      stateRef.current.x = startX;
      stateRef.current.liftY = 0;
      stateRef.current.bobY = 0;
      stateRef.current.tiltDeg = 0;
      stateRef.current.scale = 0.8;
      stateRef.current.dir = -1;
      stateRef.current.opacity = 0.02;
      distanceTravelledRef.current = 0;
      prevXRef.current = startX;
      lastRigFrameRef.current = -1;
      syncMotionMode('peek');
      stateRef.current.routine = {
        kind: 'welcome',
        elapsed: 0,
        duration: COMPANION_WELCOME_DURATION_SECONDS,
        startX,
        leftX,
        rightX,
        markedWelcomed: false,
      };
      // Show a single crisp greeting for ~4.2s, then let the slow cinematic showcase glide silently
      showBubble(firstSentence, COMPANION_MESSAGE_DISPLAY_MS);
      return undefined;
    };

    const sessionId = loginSessionKey || 'default-session';
    let cleanReducedTimers: (() => void) | undefined;
    if (!hasSessionWelcomed(sessionId)) {
      cleanReducedTimers = startWelcomeRoutine();
    } else {
      stateRef.current.opacity = 0;
      stateRef.current.routine = null;
      scheduleRandomAppearance();
    }

    const triggerLiveCheer = (detail: CompanionCheerDetail) => {
      if (nextMoveTimerRef.current) window.clearTimeout(nextMoveTimerRef.current);
      const chosenChar = pickNextCharacter(detail.characterId);
      const prefs = getCompanionPrefs(loginSessionKey);
      const moveMeta = getCompanionMoveMeta(prefs.celebrationMoveId);
      const m = metricsRef.current;
      const vw = window.innerWidth || 1280;
      const minX = m.marginX;
      const maxX = Math.max(minX + 20, vw - m.marginX - m.sizePx);
      const span = Math.max(20, maxX - minX);
      const anchorX = Math.round(minX + span * (detail.kind === 'preview' ? 0.5 : 0.78));

      magicSoundFx.playCompanionCheer();
      stateRef.current.x = anchorX;
      stateRef.current.liftY = 0;
      stateRef.current.bobY = 0;
      stateRef.current.tiltDeg = detail.kind === 'xp' ? -1.8 : 1.5;
      stateRef.current.scale = 1.04;
      stateRef.current.dir = anchorX > vw * 0.5 ? -1 : 1;
      stateRef.current.opacity = 0.98;
      syncMotionMode('peek');
      if (chosenChar.usesSpriteFrames) {
        setFrameSrc(bitBotFullSrc('wave'));
      }
      showBubble(detail.message || `${moveMeta.label}!`, Math.max(COMPANION_MESSAGE_DISPLAY_MS, 4600));

      if (prefersReduced) {
        if (actorRef.current) {
          actorRef.current.style.transform = `translate3d(${anchorX}px, 0px, 0) scaleX(${stateRef.current.dir})`;
          actorRef.current.style.opacity = '0.98';
        }
        window.setTimeout(() => {
          stateRef.current.opacity = 0;
          if (actorRef.current) actorRef.current.style.opacity = '0';
          hideBubble();
          scheduleRandomAppearance();
        }, 4400);
        return;
      }

      const targetX =
        prefs.celebrationMoveId === 'turbo-sprint'
          ? Math.max(minX, Math.min(maxX, anchorX - Math.round(span * 0.55)))
          : anchorX;
      distanceTravelledRef.current = 0;
      prevXRef.current = anchorX;
      lastRigFrameRef.current = -1;
      stateRef.current.routine = {
        kind: 'roam',
        seq:
          prefs.celebrationMoveId === 'turbo-sprint'
            ? 'walk'
            : prefs.celebrationMoveId === 'super-celebration'
              ? 'jetpack'
              : 'peek',
        elapsed: 0,
        duration: 4.8,
        startX: anchorX,
        endX: targetX,
        dir: targetX < anchorX ? -1 : 1,
      };
    };

    const onCheerEvent = (event: Event) => {
      const custom = event as CustomEvent<CompanionCheerDetail>;
      if (!custom.detail) return;
      triggerLiveCheer(custom.detail);
    };

    const onPrefsChanged = () => {
      const prefs = getCompanionPrefs(loginSessionKey);
      if (prefs.favouriteCharacterId !== 'auto') {
        const match = PLATFORM_ROAMING_CHARACTERS.find(
          (c) => c.id === prefs.favouriteCharacterId
        );
        if (match) {
          activeCharacterRef.current = match;
          setActiveCharacter(match);
        }
      }
    };

    window.addEventListener(COMPANION_CHEER_EVENT, onCheerEvent);
    window.addEventListener(COMPANION_PREFS_CHANGED_EVENT, onPrefsChanged);

    if (prefersReduced) {
      if (actorRef.current) {
        actorRef.current.style.transform = `translate3d(${stateRef.current.x.toFixed(1)}px, 0px, 0) scaleX(${stateRef.current.dir})`;
        actorRef.current.style.opacity = stateRef.current.opacity.toFixed(3);
      }
      if (bubbleRef.current) {
        const vw = window.innerWidth || 1280;
        const bubbleW = bubbleRef.current.offsetWidth || metricsRef.current.bubbleMaxW;
        const centerX = stateRef.current.x + metricsRef.current.sizePx * 0.5;
        const clampedLeft = Math.max(12, Math.min(vw - bubbleW - 12, centerX - bubbleW * 0.5));
        bubbleRef.current.style.transform = `translate3d(${clampedLeft.toFixed(1)}px, 0px, 0)`;
      }
      return () => {
        window.removeEventListener(COMPANION_CHEER_EVENT, onCheerEvent);
        window.removeEventListener(COMPANION_PREFS_CHANGED_EVENT, onPrefsChanged);
        cleanReducedTimers?.();
        if (nextMoveTimerRef.current) window.clearTimeout(nextMoveTimerRef.current);
        if (calloutHideTimerRef.current) window.clearTimeout(calloutHideTimerRef.current);
      };
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const st = stateRef.current;
      const m = metricsRef.current;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      const minX = m.marginX;
      const maxX = Math.max(minX + 20, vw - m.marginX - m.sizePx);
      const r = st.routine;

      const maxTopFlightLift = Math.max(m.maxLiftPx, vh - m.bottomPx - m.sizePx - 72);
      const swingApex = Math.max(m.maxLiftPx, Math.round(vh * 0.32));

      if (r && r.kind === 'welcome') {
        r.elapsed += dt;
        const t = r.elapsed;

        if (!r.markedWelcomed && t >= 1.5) {
          r.markedWelcomed = true;
          if (loginSessionKey) markSessionWelcomed(loginSessionKey);
        }

        // Slow, cinematic First-Login Welcome Showcase (23.0s total across all 4 movements):
        //   0.0–3.6s:  Gentle cinematic rise & wave hello
        //   3.6–9.4s:  Slow, unhurried walk stride across floor
        //   9.4–15.4s: Graceful slow wire-hook swing arc
        //  15.4–21.0s: Serene slow jetpack glide across top edge
        //  21.0–23.0s: Soft cinematic wave & fade-out
        const charId = activeCharacterRef.current.id;
        const charType = activeCharacterRef.current.movementType;
        const isGroundedChassis = Boolean(CHARACTER_SIGNATURE_MOVES[charId]?.alwaysGrounded);
        let rigSeq: BitBotSequenceId = 'peek';
        let rigElapsed = t;
        let rigProgress = 0;
        let rigSpeedNorm = 0;
        let bitBotFrameFloat = 0;
        let bitBotWrapLoop = false;

        if (t < 3.6) {
          const p = t / 3.6;
          rigSeq = 'peek';
          rigElapsed = t;
          rigProgress = p;
          rigSpeedNorm = 0;
          syncMotionMode('peek');
          const pose = isGroundedChassis
            ? computeGroundedRoverKinematics('peek', p, r.startX, r.startX, -1, rigElapsed)
            : computeCharacterMovementPose(
                charType,
                'peek',
                p,
                r.startX,
                r.startX,
                -1,
                swingApex,
                maxTopFlightLift
              );
          st.x = pose.x;
          st.liftY = pose.liftY;
          st.bobY = pose.bobY;
          st.tiltDeg = pose.tiltDeg;
          st.scale = 0.8 + Math.min(1, p * 2.2) * 0.2;
          st.dir = -1;
          bitBotFrameFloat = Math.min(BITBOT_FRAME_COUNT - 1, p * (BITBOT_FRAME_COUNT - 1));
          bitBotWrapLoop = false;
          setFrameSrc(bitBotSeqSrc('peek', Math.floor(bitBotFrameFloat)));
          st.opacity = Math.min(0.97, p * 2.8);
        } else if (t < 9.4) {
          const p = (t - 3.6) / 5.8;
          rigSeq = 'walk';
          rigElapsed = t - 3.6;
          rigProgress = p;
          rigSpeedNorm = Math.min(1, Math.sin(p * Math.PI) * 2.6);
          syncMotionMode('walk');
          const walkDir: 1 | -1 = r.leftX >= r.startX ? 1 : -1;
          const pose = isGroundedChassis
            ? computeGroundedRoverKinematics('walk', p, r.startX, r.leftX, walkDir, rigElapsed)
            : computeCharacterMovementPose(
                charType,
                'walk',
                p,
                r.startX,
                r.leftX,
                walkDir,
                swingApex,
                maxTopFlightLift
              );
          st.x = pose.x;
          st.liftY = pose.liftY;
          st.bobY = pose.bobY;
          st.tiltDeg = pose.tiltDeg;
          st.scale = 1;
          st.dir = walkDir;
          const stridePx = Math.max(44, m.sizePx * 0.72);
          bitBotFrameFloat = ((Math.abs(st.x - r.startX) / stridePx) % 1) * BITBOT_FRAME_COUNT;
          bitBotWrapLoop = true;
          setFrameSrc(bitBotSeqSrc('walk', Math.floor(bitBotFrameFloat) % BITBOT_FRAME_COUNT));
          st.opacity = 0.97;
        } else if (t < 15.4) {
          const p = (t - 9.4) / 6.0;
          rigSeq = 'walk';
          rigElapsed = t - 9.4;
          rigProgress = p;
          rigSpeedNorm = Math.min(1, Math.sin(p * Math.PI) * 2.6);
          syncMotionMode('walk');
          st.dir = 1;
          const pose = isGroundedChassis
            ? computeGroundedRoverKinematics('walk', p, r.leftX, r.rightX, 1, rigElapsed)
            : computeCharacterMovementPose(
                charType,
                'walk',
                p,
                r.leftX,
                r.rightX,
                1,
                swingApex,
                maxTopFlightLift
              );
          st.x = pose.x;
          st.liftY = pose.liftY;
          st.bobY = pose.bobY;
          st.tiltDeg = pose.tiltDeg;
          st.scale = 1.0;
          const stridePx = Math.max(44, m.sizePx * 0.72);
          bitBotFrameFloat = ((Math.abs(st.x - r.leftX) / stridePx) % 1) * BITBOT_FRAME_COUNT;
          bitBotWrapLoop = true;
          setFrameSrc(bitBotSeqSrc('walk', Math.floor(bitBotFrameFloat) % BITBOT_FRAME_COUNT));
          st.opacity = 0.97;
        } else if (t < 21.0) {
          const p = (t - 15.4) / 5.6;
          rigSeq = 'jetpack';
          rigElapsed = t - 15.4;
          rigProgress = p;
          rigSpeedNorm = 1;
          syncMotionMode('jetpack');
          st.dir = -1;
          const pose = isGroundedChassis
            ? computeGroundedRoverKinematics('jetpack', p, r.rightX, r.leftX, -1, rigElapsed)
            : computeCharacterMovementPose(
                charType,
                'jetpack',
                p,
                r.rightX,
                r.leftX,
                -1,
                swingApex,
                maxTopFlightLift
              );
          st.x = pose.x;
          st.liftY = pose.liftY;
          st.bobY = pose.bobY;
          st.tiltDeg = pose.tiltDeg;
          st.scale = 1.02;
          bitBotFrameFloat = ((rigElapsed * 1.1) % 1) * BITBOT_FRAME_COUNT;
          bitBotWrapLoop = true;
          setFrameSrc(bitBotSeqSrc('jetpack', Math.floor(bitBotFrameFloat) % BITBOT_FRAME_COUNT));
          st.opacity = 0.97;
        } else if (t < r.duration) {
          const p = (t - 21.0) / (r.duration - 21.0);
          rigSeq = 'peek';
          rigElapsed = t - 21.0;
          rigProgress = p;
          rigSpeedNorm = 0;
          syncMotionMode('peek');
          st.x = r.leftX;
          st.liftY = 0;
          st.bobY = 0;
          st.tiltDeg = 0;
          st.scale = 1 - p * 0.16;
          st.dir = 1;
          bitBotFrameFloat = Math.min(
            BITBOT_FRAME_COUNT - 1,
            (0.45 + p * 0.55) * (BITBOT_FRAME_COUNT - 1)
          );
          bitBotWrapLoop = false;
          setFrameSrc(bitBotSeqSrc('peek', Math.floor(bitBotFrameFloat)));
          st.opacity = Math.max(0, 0.97 * (1 - p));
        } else {
          st.routine = null;
          st.opacity = 0;
          st.liftY = 0;
          st.bobY = 0;
          st.tiltDeg = 0;
          st.scale = 1;
          distanceTravelledRef.current = 0;
          hideBubble();
          scheduleRandomAppearance();
        }

        if (rigCanvasRef.current && st.opacity > 0.01) {
          distanceTravelledRef.current += Math.abs(st.x - prevXRef.current);
          prevXRef.current = st.x;
          const frameIdx = Math.floor((now * COMPANION_RIG_FPS) / 1000);
          if (frameIdx !== lastRigFrameRef.current || charId !== lastCharIdRef.current) {
            lastRigFrameRef.current = frameIdx;
            lastCharIdRef.current = charId;
            const canvas = rigCanvasRef.current;
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const targetPx = Math.round(m.sizePx * dpr);
            if (canvas.width !== targetPx || canvas.height !== targetPx) {
              canvas.width = targetPx;
              canvas.height = targetPx;
            }
            const ctx = canvas.getContext('2d');
            if (ctx) {
              if (activeCharacterRef.current.usesSpriteFrames) {
                const idxA = Math.floor(bitBotFrameFloat) % BITBOT_FRAME_COUNT;
                const idxB = bitBotWrapLoop
                  ? (idxA + 1) % BITBOT_FRAME_COUNT
                  : Math.min(BITBOT_FRAME_COUNT - 1, idxA + 1);
                const frac = bitBotFrameFloat - Math.floor(bitBotFrameFloat);
                const seqKey = rigSeq;
                const drawn = renderInterpolatedSpriteFrame(
                  ctx,
                  bitBotSeqImagesRef.current.get(`${seqKey}-${idxA}`),
                  bitBotSeqImagesRef.current.get(`${seqKey}-${idxB}`),
                  frac,
                  targetPx
                );
                if (!drawn) ctx.clearRect(0, 0, targetPx, targetPx);
                if (imgRef.current) {
                  imgRef.current.style.opacity = drawn ? '0' : '1';
                }
              } else {
                const img = companionImagesRef.current.get(charId);
                if (img) {
                  renderArticulatedCompanionFrame({
                    ctx,
                    image: img,
                    canvasSize: targetPx,
                    characterId: charId,
                    seq: rigSeq,
                    elapsedSec: rigElapsed,
                    progress: rigProgress,
                    distancePx: distanceTravelledRef.current * dpr,
                    dir: st.dir,
                    liftRatio: Math.min(1, st.liftY / Math.max(1, maxTopFlightLift)),
                    speedNorm: rigSpeedNorm,
                  });
                }
              }
            }
          }
        }
      } else if (r && r.kind === 'roam') {
        r.elapsed += dt;
        const p = Math.min(1, r.elapsed / r.duration);

        const fadeIn = Math.min(1, p / 0.14);
        const fadeOut = p > 0.85 ? Math.max(0, (1 - p) / 0.15) : 1;
        st.opacity = 0.96 * fadeIn * fadeOut;
        st.scale = 0.84 + 0.16 * fadeIn * fadeOut;
        st.dir = r.dir;

        const charId = activeCharacterRef.current.id;
        const isGroundedChassis = Boolean(CHARACTER_SIGNATURE_MOVES[charId]?.alwaysGrounded);
        const pose = isGroundedChassis
          ? computeGroundedRoverKinematics(r.seq, p, r.startX, r.endX, r.dir, r.elapsed)
          : computeCharacterMovementPose(
              activeCharacterRef.current.movementType,
              r.seq,
              p,
              r.startX,
              r.endX,
              r.dir,
              swingApex,
              maxTopFlightLift
            );
        st.x = pose.x;
        st.liftY = pose.liftY;
        st.bobY = pose.bobY;
        st.tiltDeg = pose.tiltDeg;

        const stridePx = Math.max(44, m.sizePx * 0.72);
        const framePos =
          r.seq === 'walk'
            ? (Math.abs(st.x - r.startX) / stridePx) % 1
            : r.seq === 'peek'
              ? (r.elapsed * 0.45) % 1
              : (r.elapsed * 1.1) % 1;
        const bitBotFrameFloat = framePos * BITBOT_FRAME_COUNT;
        const idx = Math.floor(bitBotFrameFloat) % BITBOT_FRAME_COUNT;
        setFrameSrc(bitBotSeqSrc(r.seq, idx));

        const rigSpeedNorm =
          r.seq === 'walk'
            ? Math.min(1, Math.sin(p * Math.PI) * 2.6)
            : r.seq === 'peek'
              ? 0
              : 1;

        if (rigCanvasRef.current && st.opacity > 0.01) {
          distanceTravelledRef.current += Math.abs(st.x - prevXRef.current);
          prevXRef.current = st.x;
          const frameIdx = Math.floor((now * COMPANION_RIG_FPS) / 1000);
          if (frameIdx !== lastRigFrameRef.current || charId !== lastCharIdRef.current) {
            lastRigFrameRef.current = frameIdx;
            lastCharIdRef.current = charId;
            const canvas = rigCanvasRef.current;
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const targetPx = Math.round(m.sizePx * dpr);
            if (canvas.width !== targetPx || canvas.height !== targetPx) {
              canvas.width = targetPx;
              canvas.height = targetPx;
            }
            const ctx = canvas.getContext('2d');
            if (ctx) {
              if (activeCharacterRef.current.usesSpriteFrames) {
                const idxA = Math.floor(bitBotFrameFloat) % BITBOT_FRAME_COUNT;
                const idxB = (idxA + 1) % BITBOT_FRAME_COUNT;
                const frac = bitBotFrameFloat - Math.floor(bitBotFrameFloat);
                const seqKey = r.seq === 'grapple' ? 'walk' : r.seq;
                const drawn = renderInterpolatedSpriteFrame(
                  ctx,
                  bitBotSeqImagesRef.current.get(`${seqKey}-${idxA}`),
                  bitBotSeqImagesRef.current.get(`${seqKey}-${idxB}`),
                  frac,
                  targetPx
                );
                if (!drawn) ctx.clearRect(0, 0, targetPx, targetPx);
                if (imgRef.current) {
                  imgRef.current.style.opacity = drawn ? '0' : '1';
                }
              } else {
                const img = companionImagesRef.current.get(charId);
                if (img) {
                  renderArticulatedCompanionFrame({
                    ctx,
                    image: img,
                    canvasSize: targetPx,
                    characterId: charId,
                    seq: r.seq,
                    elapsedSec: r.elapsed,
                    progress: p,
                    distancePx: distanceTravelledRef.current * dpr,
                    dir: st.dir,
                    liftRatio: Math.min(1, st.liftY / Math.max(1, maxTopFlightLift)),
                    speedNorm: rigSpeedNorm,
                  });
                }
              }
            }
          }
        }

        if (r.elapsed >= r.duration) {
          st.routine = null;
          st.opacity = 0;
          st.liftY = 0;
          st.bobY = 0;
          st.tiltDeg = 0;
          st.scale = 1;
          distanceTravelledRef.current = 0;
          hideBubble();
          scheduleRandomAppearance();
        }
      } else {
        st.opacity = 0;
        st.liftY = 0;
        st.bobY = 0;
        st.tiltDeg = 0;
        st.scale = 1;
      }

      const clampedX = Math.max(minX, Math.min(maxX, st.x));
      const totalLift = st.liftY + st.bobY;
      if (actorRef.current) {
        actorRef.current.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${(-totalLift).toFixed(1)}px, 0) rotate(${st.tiltDeg.toFixed(1)}deg) scale(${st.scale.toFixed(3)}) scaleX(${st.dir})`;
        actorRef.current.style.opacity = st.opacity.toFixed(3);
      }
      if (shadowRef.current) {
        const shadowScale = Math.max(0.32, 1 - totalLift / (maxTopFlightLift * 1.1 || 200));
        shadowRef.current.style.transform = `translate3d(${(clampedX + m.sizePx * 0.2).toFixed(1)}px, 0, 0) scaleX(${shadowScale.toFixed(2)})`;
        shadowRef.current.style.opacity = (st.opacity * 0.28 * shadowScale).toFixed(3);
      }
      if (bubbleRef.current) {
        const bubbleW = bubbleRef.current.offsetWidth || m.bubbleMaxW;
        const bubbleH = bubbleRef.current.offsetHeight || 62;
        const centerX = clampedX + m.sizePx * 0.5;
        const clampedLeft = Math.max(12, Math.min(vw - bubbleW - 12, centerX - bubbleW * 0.5));
        const actorTop = vh - m.bottomPx - totalLift - m.sizePx;
        const aboveTop = actorTop - bubbleH - 12;
        const shouldFlipBelow = aboveTop < 64;
        if (bubbleBelowRef.current !== shouldFlipBelow) {
          bubbleBelowRef.current = shouldFlipBelow;
          setBubbleBelow(shouldFlipBelow);
        }
        const bubbleTop = shouldFlipBelow
          ? Math.min(vh - m.bottomPx - bubbleH - 8, actorTop + m.sizePx + 10)
          : aboveTop;

        bubbleRef.current.style.transform = `translate3d(${clampedLeft.toFixed(1)}px, ${bubbleTop.toFixed(1)}px, 0)`;
        if (tailRef.current) {
          const tailOffset = Math.max(18, Math.min(bubbleW - 22, centerX - clampedLeft - 6));
          tailRef.current.style.left = `${tailOffset.toFixed(1)}px`;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener(COMPANION_CHEER_EVENT, onCheerEvent);
      window.removeEventListener(COMPANION_PREFS_CHANGED_EVENT, onPrefsChanged);
      cleanReducedTimers?.();
      if (nextMoveTimerRef.current) window.clearTimeout(nextMoveTimerRef.current);
      if (calloutHideTimerRef.current) window.clearTimeout(calloutHideTimerRef.current);
    };
  }, [enabled, loginSessionKey, reducedMotion, highContrast, showBubble, hideBubble, syncMotionMode]);

  if (!enabled || highContrast) return null;

  const companionVars = {
    '--companion-accent': activeCharacter.accentHex,
    '--companion-glow': activeCharacter.glowRgba,
    '--companion-ring': activeCharacter.ringRgba,
  } as CSSProperties;

  return (
    <div
      aria-hidden="true"
      data-bitbot-device={metrics.device}
      data-companion-character={activeCharacter.id}
      data-companion-movement={activeCharacter.movementType}
      data-companion-fps={COMPANION_RIG_FPS}
      data-companion-move={
        CHARACTER_SIGNATURE_MOVES[activeCharacter.id]?.moveNames[activeMotion] ?? activeMotion
      }
      style={companionVars}
      className="no-print pointer-events-none fixed inset-0 z-[15] overflow-hidden select-none"
    >
      {/* Short, readable Liquid Glass encouragement callout — fades out cleanly after ~4.2s */}
      <div
        ref={bubbleRef}
        role="status"
        aria-live="polite"
        style={{
          top: 0,
          left: 0,
          maxWidth: `${metrics.bubbleMaxW}px`,
        }}
        className={`companion-glass-bubble pointer-events-none fixed rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-extrabold leading-snug text-slate-900 dark:text-slate-100 transition-opacity duration-500 will-change-transform ${
          callout.visible && callout.text ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div dir="auto" className="flex items-start gap-2">
          <Sparkles
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <span className="block text-xs font-black tracking-tight text-blue-700 dark:text-blue-300">
              {activeCharacter.name}
            </span>
            <span className="block">{callout.text}</span>
          </div>
        </div>
        <div
          ref={tailRef}
          aria-hidden="true"
          className={`absolute h-3 w-3 rotate-45 bg-white/95 dark:bg-slate-900/95 ${
            bubbleBelow
              ? '-top-[7px] border-t-2 border-l-2 border-blue-200 dark:border-blue-500/60'
              : '-bottom-[7px] border-b-2 border-r-2 border-blue-200 dark:border-blue-500/60'
          }`}
        />
      </div>

      {/* Soft contact shadow anchored on floor baseline */}
      <div
        ref={shadowRef}
        className="pointer-events-none absolute left-0 h-3 rounded-full bg-slate-900/25 blur-[4px] will-change-transform"
        style={{
          bottom: `${metrics.bottomPx}px`,
          width: `${Math.round(metrics.sizePx * 0.6)}px`,
          opacity: 0,
        }}
      />

      {/* Cinematic full-body roaming stage — 60-FPS natural grounded rigs for ALL 12 characters */}
      <div
        ref={actorRef}
        className="pointer-events-none absolute left-0 aspect-square origin-center will-change-transform drop-shadow-lg"
        style={{
          bottom: `${metrics.bottomPx}px`,
          width: `${metrics.sizePx}px`,
          height: `${metrics.sizePx}px`,
          opacity: 0,
        }}
      >
        <div className="companion-fullbody-stage">
          {/* Luminous cinematic spotlight halo */}
          <div className="companion-cinematic-aura" aria-hidden="true" />

          {/* Orbiting starlight sparkles for cinematic appearance */}
          <span
            className="companion-sparkle-dot"
            style={{ top: '6%', left: '8%', animationDelay: '0s' }}
            aria-hidden="true"
          />
          <span
            className="companion-sparkle-dot"
            style={{ top: '14%', right: '6%', animationDelay: '1.1s' }}
            aria-hidden="true"
          />
          <span
            className="companion-sparkle-dot"
            style={{ bottom: '18%', left: '4%', animationDelay: '1.9s' }}
            aria-hidden="true"
          />

          {/* Grapple / Spider-Man swing cable removed intentionally per design direction */}

          {/* Jetpack plume only for jetpack-equipped characters (rover uses wheelie sparks, hoverboard uses ion cone) */}
          {activeMotion === 'jetpack' &&
            (activeCharacter.usesSpriteFrames ||
              activeCharacter.id === 'novacoder' ||
              activeCharacter.id === 'space-explorer') && (
              <div className="companion-jet-plume" aria-hidden="true" />
            )}

          {activeCharacter.usesSpriteFrames && (
            <img
              ref={imgRef}
              src={bitBotFullSrc('wave')}
              alt=""
              draggable={false}
              className="companion-fullbody-sprite companion-type-robot pointer-events-none absolute inset-0 z-10 aspect-square h-full w-full object-contain object-bottom"
            />
          )}
          <canvas
            ref={rigCanvasRef}
            aria-hidden="true"
            className="companion-rig-canvas pointer-events-none relative z-10 aspect-square h-full w-full object-contain object-bottom"
          />
        </div>
      </div>
    </div>
  );
}

export default BitBotBottomWalker;
