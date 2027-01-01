import { HOUSE_BRAND, HOUSE_STRANDS } from '../config/houseStyleTheme';
import type { Lesson, Unit } from '../types/afl';

/**
 * Unit-Based Presentation Themes Anchored to the Canonical MyComputing House Style
 * Newton International School West Bay · Think · Code · Create
 *
 * Clean, high-contrast House Style anchored in Royal Blue (#1E3A8A), Deep Navy (#0F172A),
 * and Warm Gold (#F59E0B), paired with 4 distinct KS2 Computing strand accents:
 * - Computer Systems & Networks: Cobalt Signal (#2554D4 / #1E3A8A) + Warm Gold (#F59E0B)
 * - Creating Media:              Vermilion Spark (#E04E32) + Royal Blue (#1E3A8A)
 * - Programming:                 Emerald Logic (#0F8B6D) + Royal Blue (#1E3A8A)
 * - Data & Information:          Warm Gold (#F59E0B / #92400E) + Royal Blue (#1E3A8A)
 *
 * Every lesson inside a Unit shares that exact primary colour family while applying a
 * subtle, tasteful per-lesson visual variation (gradient angle, header tint intensity,
 * strand icon watermark positioning/scale, and accent border tone).
 */
export type PresentationStrandKey = 'systems' | 'media' | 'programming' | 'data';

export interface UnitStrandPalette {
  key: PresentationStrandKey;
  strandName: string;
  shortName: string;
  themeName: string;
  iconGlyph: 'network' | 'play' | 'code' | 'barchart';
  /** Exact House Style icon colour */
  iconHex: string;
  /** Accessible high-contrast deep ink for small text/kickers on light paper */
  inkDeepHex: string;
  /** Solid accent fill for progress bars, icons & numbered markers */
  solidFillHex: string;
  /** Text colour guaranteed >= 4.5:1 contrast on solidFillHex */
  solidTextHex: string;
  /** Soft paper tints (3 intensity steps for subtle per-lesson shifts) */
  tints: readonly [string, string, string];
  /** Harmonious border tones within the same colour family */
  borders: readonly [string, string, string];
  /** Subtle RGBA wash strings for stage gradients */
  washRgba: readonly [string, string, string];
  /** Central House Style structural pairing accent (Royal Blue / Gold) */
  houseStructuralHex: string;
}

export interface LessonVisualVariation {
  variantIndex: number;
  variantLabel: string;
  gradientAngleDeg: number;
  tintHex: string;
  headerTintHex: string;
  borderHex: string;
  washHexRgba: string;
  watermarkOpacity: number;
  watermarkRotateDeg: number;
  watermarkScale: number;
  watermarkShiftX: number;
  watermarkShiftY: number;
  /** Central Gold or Royal Blue micro-trim paired with the unit colour */
  structuralTrimHex: string;
}

export interface LessonPresentationTheme {
  strand: UnitStrandPalette;
  variation: LessonVisualVariation;
  lessonNumber: number;
  /** Ready-to-use CSS background gradient for the light-mode slide stage */
  stageBackgroundCss: string;
  /** Ready-to-use CSS background gradient for the light-mode toolbar/header */
  headerBackgroundCss: string;
  /** Top 3px brand trim combining the Unit strand icon colour + House Gold/Royal Blue accent */
  topRuleBackgroundCss: string;
  /** Soft spotlight callout tint & border */
  spotlightBackgroundCss: string;
}

export const UNIT_STRAND_PALETTES: Record<PresentationStrandKey, UnitStrandPalette> = {
  systems: {
    key: 'systems',
    strandName: 'Computer Systems & Networks',
    shortName: 'Systems & Networks',
    themeName: 'Cobalt Signal',
    iconGlyph: 'network',
    iconHex: HOUSE_STRANDS.systems.hex, // #2554D4
    inkDeepHex: HOUSE_BRAND.royalBlue, // #1E3A8A
    solidFillHex: HOUSE_BRAND.royalBlue, // #1E3A8A
    solidTextHex: '#FFFFFF',
    tints: ['#F4F8FF', '#EEF3FF', '#E2ECFF'],
    borders: ['#C5D9FE', '#A2C2FC', '#7FA9FA'],
    washRgba: [
      'rgba(37, 84, 212, 0.08)',
      'rgba(37, 84, 212, 0.12)',
      'rgba(37, 84, 212, 0.15)',
    ],
    houseStructuralHex: HOUSE_BRAND.warmGold,
  },
  media: {
    key: 'media',
    strandName: 'Creating Media',
    shortName: 'Creating Media',
    themeName: 'Vermilion Spark',
    iconGlyph: 'play',
    iconHex: HOUSE_STRANDS.media.hex, // #E04E32
    inkDeepHex: HOUSE_STRANDS.media.deepHex, // #B2361F
    solidFillHex: HOUSE_STRANDS.media.deepHex, // #B2361F
    solidTextHex: '#FFFFFF',
    tints: ['#FFF7F5', '#FFF1EE', '#FFE6E0'],
    borders: ['#FBCBC0', '#F8B0A0', '#F4917C'],
    washRgba: [
      'rgba(224, 78, 50, 0.08)',
      'rgba(224, 78, 50, 0.11)',
      'rgba(224, 78, 50, 0.14)',
    ],
    houseStructuralHex: HOUSE_BRAND.royalBlue,
  },
  programming: {
    key: 'programming',
    strandName: 'Programming',
    shortName: 'Programming',
    themeName: 'Emerald Logic',
    iconGlyph: 'code',
    iconHex: HOUSE_STRANDS.programming.hex, // #0F8B6D
    inkDeepHex: HOUSE_STRANDS.programming.deepHex, // #0B6650
    solidFillHex: HOUSE_STRANDS.programming.deepHex, // #0B6650
    solidTextHex: '#FFFFFF',
    tints: ['#F2FCF9', '#ECFBF6', '#D9F4EA'],
    borders: ['#B3E5D5', '#87D5BC', '#5EC4A3'],
    washRgba: [
      'rgba(15, 139, 109, 0.09)',
      'rgba(15, 139, 109, 0.13)',
      'rgba(15, 139, 109, 0.16)',
    ],
    houseStructuralHex: HOUSE_BRAND.royalBlue,
  },
  data: {
    key: 'data',
    strandName: 'Data & Information',
    shortName: 'Data & Information',
    themeName: 'Gold Data',
    iconGlyph: 'barchart',
    iconHex: HOUSE_BRAND.warmGold, // #F59E0B
    inkDeepHex: HOUSE_BRAND.warmGoldDeep, // #92400E
    solidFillHex: HOUSE_BRAND.warmGold, // #F59E0B
    solidTextHex: HOUSE_BRAND.deepNavy, // #0F172A
    tints: ['#FFFDF5', '#FFFBEB', '#FEF3C7'],
    borders: ['#FDE68A', '#FCD34D', '#FBBF24'],
    washRgba: [
      'rgba(245, 158, 11, 0.09)',
      'rgba(245, 158, 11, 0.13)',
      'rgba(245, 158, 11, 0.17)',
    ],
    houseStructuralHex: HOUSE_BRAND.royalBlue,
  },
};

const LESSON_VARIATION_STEPS: ReadonlyArray<{
  label: string;
  gradientAngleDeg: number;
  tintIdx: 0 | 1 | 2;
  headerTintIdx: 0 | 1 | 2;
  borderIdx: 0 | 1 | 2;
  washIdx: 0 | 1 | 2;
  watermarkOpacity: number;
  watermarkRotateDeg: number;
  watermarkScale: number;
  watermarkShiftX: number;
  watermarkShiftY: number;
  useGoldHouseAccent: boolean;
}> = [
  {
    label: 'Lesson Motif A',
    gradientAngleDeg: 130,
    tintIdx: 0,
    headerTintIdx: 0,
    borderIdx: 0,
    washIdx: 0,
    watermarkOpacity: 0.07,
    watermarkRotateDeg: 0,
    watermarkScale: 1,
    watermarkShiftX: 0,
    watermarkShiftY: 0,
    useGoldHouseAccent: true,
  },
  {
    label: 'Lesson Motif B',
    gradientAngleDeg: 148,
    tintIdx: 1,
    headerTintIdx: 1,
    borderIdx: 1,
    washIdx: 1,
    watermarkOpacity: 0.08,
    watermarkRotateDeg: -4,
    watermarkScale: 1.05,
    watermarkShiftX: -12,
    watermarkShiftY: 8,
    useGoldHouseAccent: false,
  },
  {
    label: 'Lesson Motif C',
    gradientAngleDeg: 164,
    tintIdx: 2,
    headerTintIdx: 0,
    borderIdx: 2,
    washIdx: 1,
    watermarkOpacity: 0.075,
    watermarkRotateDeg: 5,
    watermarkScale: 0.96,
    watermarkShiftX: 10,
    watermarkShiftY: -6,
    useGoldHouseAccent: true,
  },
  {
    label: 'Lesson Motif D',
    gradientAngleDeg: 118,
    tintIdx: 1,
    headerTintIdx: 2,
    borderIdx: 1,
    washIdx: 2,
    watermarkOpacity: 0.085,
    watermarkRotateDeg: -6,
    watermarkScale: 1.08,
    watermarkShiftX: -8,
    watermarkShiftY: -10,
    useGoldHouseAccent: false,
  },
  {
    label: 'Lesson Motif E',
    gradientAngleDeg: 142,
    tintIdx: 0,
    headerTintIdx: 1,
    borderIdx: 2,
    washIdx: 0,
    watermarkOpacity: 0.07,
    watermarkRotateDeg: 4,
    watermarkScale: 1.02,
    watermarkShiftX: 14,
    watermarkShiftY: 6,
    useGoldHouseAccent: true,
  },
  {
    label: 'Lesson Motif F',
    gradientAngleDeg: 158,
    tintIdx: 2,
    headerTintIdx: 2,
    borderIdx: 0,
    washIdx: 2,
    watermarkOpacity: 0.08,
    watermarkRotateDeg: -3,
    watermarkScale: 0.98,
    watermarkShiftX: -6,
    watermarkShiftY: 12,
    useGoldHouseAccent: false,
  },
];

/**
 * Resolves a Unit to one of the 4 official KS2 Computing strands.
 */
export function resolveUnitStrandKey(
  unit?: Pick<Unit, 'strand' | 'title'> | null
): PresentationStrandKey {
  const text = `${unit?.strand ?? ''} ${unit?.title ?? ''}`.toLowerCase();

  if (
    text.includes('media') ||
    text.includes('animation') ||
    text.includes('audio') ||
    text.includes('video') ||
    text.includes('photo') ||
    text.includes('vector') ||
    text.includes('3d') ||
    text.includes('publish') ||
    text.includes('webpage')
  ) {
    return 'media';
  }

  if (
    text.includes('program') ||
    text.includes('sequenc') ||
    text.includes('repetit') ||
    text.includes('select') ||
    text.includes('variab') ||
    text.includes('sens') ||
    text.includes('events') ||
    text.includes('scratch') ||
    text.includes('logo') ||
    text.includes('code') ||
    text.includes('algorithm')
  ) {
    return 'programming';
  }

  if (
    text.includes('data') ||
    text.includes('spreadsheet') ||
    text.includes('database') ||
    text.includes('branching') ||
    text.includes('log') ||
    text.includes('binary')
  ) {
    return 'data';
  }

  return 'systems';
}

/**
 * Computes the unified Unit presentation theme + subtle per-lesson visual variation.
 * Every lesson within the same Unit shares the exact primary House Style icon colour
 * while gaining a tasteful shift in gradient angle, tint intensity, border shade,
 * and icon watermark geometry so consecutive lessons feel distinct and engaging.
 */
export function getLessonPresentationTheme(
  unit?: Pick<Unit, 'strand' | 'title'> | null,
  lesson?: Pick<Lesson, 'lessonNumber' | 'id'> | null
): LessonPresentationTheme {
  const strandKey = resolveUnitStrandKey(unit);
  const strand = UNIT_STRAND_PALETTES[strandKey];

  const rawNum =
    typeof lesson?.lessonNumber === 'number' && Number.isFinite(lesson.lessonNumber) && lesson.lessonNumber >= 1
      ? Math.round(lesson.lessonNumber)
      : 1;
  const idx = (rawNum - 1) % LESSON_VARIATION_STEPS.length;
  const step = LESSON_VARIATION_STEPS[idx];

  const tintHex = strand.tints[step.tintIdx];
  const headerTintHex = strand.tints[step.headerTintIdx];
  const borderHex = strand.borders[step.borderIdx];
  const washHexRgba = strand.washRgba[step.washIdx];
  // Pair unit colour with canonical Warm Gold (#F59E0B) or Royal Blue (#1E3A8A)
  const structuralTrimHex =
    strandKey === 'data'
      ? HOUSE_BRAND.royalBlue
      : strandKey === 'systems'
        ? HOUSE_BRAND.warmGold
        : step.useGoldHouseAccent
          ? HOUSE_BRAND.warmGold
          : HOUSE_BRAND.royalBlue;

  const variation: LessonVisualVariation = {
    variantIndex: idx,
    variantLabel: step.label,
    gradientAngleDeg: step.gradientAngleDeg,
    tintHex,
    headerTintHex,
    borderHex,
    washHexRgba,
    watermarkOpacity: step.watermarkOpacity,
    watermarkRotateDeg: step.watermarkRotateDeg,
    watermarkScale: step.watermarkScale,
    watermarkShiftX: step.watermarkShiftX,
    watermarkShiftY: step.watermarkShiftY,
    structuralTrimHex,
  };

  return {
    strand,
    variation,
    lessonNumber: rawNum,
    stageBackgroundCss: `linear-gradient(${step.gradientAngleDeg}deg, #FFFFFF 0%, #FDFCFA 42%, ${tintHex} 100%)`,
    headerBackgroundCss: `linear-gradient(90deg, ${headerTintHex} 0%, #FFFFFF 64%, #F7F6F2 100%)`,
    topRuleBackgroundCss: `linear-gradient(90deg, ${strand.iconHex} 0%, ${strand.iconHex} 74%, ${structuralTrimHex} 74%, ${structuralTrimHex} 100%)`,
    spotlightBackgroundCss: `linear-gradient(${step.gradientAngleDeg}deg, ${tintHex} 0%, #FFFFFF 100%)`,
  };
}
