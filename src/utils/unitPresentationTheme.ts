import type { Lesson, Unit } from '../types/afl';

/**
 * Unit-Based Presentation Themes Mapped Directly to MyComputing House Style Icon Colours
 * Newton International School West Bay · Think · Code · Create
 *
 * Clean, light-themed House Style (high-contrast paper/white backgrounds, crisp typography,
 * and central Gold / Royal Blue structural accents) mapped 1-to-1 to the 4 KS2 Computing strands:
 * - Computer Systems & Networks (Node/Network icon): Soft Royal Blue (#5B93F5)
 * - Creating Media (Play/Video icon):               Coral Red (#F46B53)
 * - Programming (Code <•> icon):                    Mint Teal (#45C4A0)
 * - Data & Information (Bar Chart icon):            Golden Amber (#F5A623)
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
    themeName: 'Networks Blue',
    iconGlyph: 'network',
    iconHex: '#5B93F5',
    inkDeepHex: '#1D4ED8',
    solidFillHex: '#2554D4',
    solidTextHex: '#FFFFFF',
    tints: ['#F4F8FF', '#ECF3FF', '#E2EEFF'],
    borders: ['#C5DCFE', '#A6C8FD', '#85B1FA'],
    washRgba: [
      'rgba(91, 147, 245, 0.08)',
      'rgba(91, 147, 245, 0.12)',
      'rgba(91, 147, 245, 0.15)',
    ],
    houseStructuralHex: '#F5A623',
  },
  media: {
    key: 'media',
    strandName: 'Creating Media',
    shortName: 'Creating Media',
    themeName: 'Media Coral',
    iconGlyph: 'play',
    iconHex: '#F46B53',
    inkDeepHex: '#B8321C',
    solidFillHex: '#C83E26',
    solidTextHex: '#FFFFFF',
    tints: ['#FFF7F5', '#FFF0EC', '#FFE6E0'],
    borders: ['#FDCBC2', '#FBB2A4', '#F79583'],
    washRgba: [
      'rgba(244, 107, 83, 0.08)',
      'rgba(244, 107, 83, 0.11)',
      'rgba(244, 107, 83, 0.14)',
    ],
    houseStructuralHex: '#2554D4',
  },
  programming: {
    key: 'programming',
    strandName: 'Programming',
    shortName: 'Programming',
    themeName: 'Code Teal',
    iconGlyph: 'code',
    iconHex: '#45C4A0',
    inkDeepHex: '#0A6F55',
    solidFillHex: '#0D7A5E',
    solidTextHex: '#FFFFFF',
    tints: ['#F2FCF9', '#E6F8F2', '#D8F3EA'],
    borders: ['#B5E9D9', '#8FDCC5', '#68CFAF'],
    washRgba: [
      'rgba(69, 196, 160, 0.09)',
      'rgba(69, 196, 160, 0.13)',
      'rgba(69, 196, 160, 0.16)',
    ],
    houseStructuralHex: '#2554D4',
  },
  data: {
    key: 'data',
    strandName: 'Data & Information',
    shortName: 'Data & Information',
    themeName: 'Data Amber',
    iconGlyph: 'barchart',
    iconHex: '#F5A623',
    inkDeepHex: '#8F5400',
    solidFillHex: '#F5A623',
    solidTextHex: '#111827',
    tints: ['#FFFBF2', '#FFF5E0', '#FFEDC8'],
    borders: ['#FCE0A6', '#FAD07E', '#F7BC4E'],
    washRgba: [
      'rgba(245, 166, 35, 0.09)',
      'rgba(245, 166, 35, 0.13)',
      'rgba(245, 166, 35, 0.17)',
    ],
    houseStructuralHex: '#2554D4',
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
  // Pair unit colour with central NIS House Gold (#F5A623) or Royal Blue (#2554D4)
  const structuralTrimHex =
    strandKey === 'data'
      ? '#2554D4'
      : strandKey === 'systems'
        ? '#F5A623'
        : step.useGoldHouseAccent
          ? '#F5A623'
          : '#2554D4';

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
