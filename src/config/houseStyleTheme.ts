/**
 * My Computing — Canonical House Style & Design System Token Config
 * Newton International School West Bay · Think · Code · Create
 *
 * Single source of truth for:
 *  - Core brand palette anchored in Royal Blue (#1E3A8A), Deep Navy (#0F172A), and Warm Gold (#F59E0B)
 *  - Four distinct KS2 Computing strand accents harmonised to the Royal Blue & Gold house system
 *  - Light & Dark mode semantic surface, border, ink, and contrast pairings (WCAG AA >= 4.5:1)
 *  - Cross-portal layout geometry (headers, radii, tactile button depths)
 *  - Canonical typography & print / Arabic RTL stacks
 *
 * Pure TypeScript (zero React / DOM / asset imports) so Node test runners and print engines
 * can import this module directly.
 */

export const HOUSE_BRAND = {
  /** Primary institutional anchor */
  royalBlue: '#1E3A8A',
  /** Deep structural navy / primary dark surface & high-contrast ink */
  deepNavy: '#0F172A',
  /** Canonical Warm Gold highlight & trim */
  warmGold: '#F59E0B',
  /** Deep gold ink guaranteed >= 4.5:1 on white/cream paper */
  warmGoldDeep: '#92400E',
  /** Warm gold tint for subtle callout fills */
  warmGoldTint: '#FFFBEB',
  /** Interactive Cobalt accent derived from Royal Blue */
  cobalt: '#2554D4',
  cobaltDeep: '#1E3A8A',
  cobaltTint: '#EEF3FF',
  /** Warm studio canvas & crisp card surface */
  canvasPaper: '#F7F6F2',
  elevatedSurface: '#FFFFFF',
  subtleSurface: '#EFECE5',
  /** Primary & secondary ink */
  inkPrimary: '#0F172A',
  inkSecondary: '#475569',
  /** Dark mode Midnight Obsidian Glass surfaces */
  darkCanvas: '#090F1E',
  darkSurface: '#0F172A',
  darkSubtle: '#162038',
  darkInkPrimary: '#F8FAFC',
  darkInkSecondary: '#CBD5E1',
  /** Institutional identity */
  schoolName: 'Newton International School West Bay',
  department: 'Key Stage 2 Computing Department · Doha, Qatar',
  platformName: 'MyComputing',
  tagline: 'Think · Code · Create',
  watermarkLabel: 'NIS WEST BAY · MYCOMPUTING',
} as const;

export const HOUSE_BRAND_RGB = {
  royalBlue: [30, 58, 138] as const,
  deepNavy: [15, 23, 42] as const,
  warmGold: [245, 158, 11] as const,
  warmGoldDeep: [146, 64, 14] as const,
  cobalt: [37, 84, 212] as const,
  inkPrimary: [15, 23, 42] as const,
  inkSecondary: [71, 85, 105] as const,
  borderStrong: [51, 65, 85] as const,
  borderSoft: [203, 213, 225] as const,
  borderLight: [226, 232, 240] as const,
  zebraBg: [248, 250, 252] as const,
  canvasPaper: [247, 246, 242] as const,
  surfaceWhite: [255, 255, 255] as const,
} as const;

export type HouseStrandKey = 'systems' | 'media' | 'programming' | 'data';

export interface HouseStrandTokens {
  key: HouseStrandKey;
  label: string;
  shortLabel: string;
  signalName: string;
  /** Primary strand accent hex */
  hex: string;
  /** Accessible high-contrast deep ink (>= 4.5:1 on white/tint) */
  deepHex: string;
  /** Soft light-mode paper tint */
  tintHex: string;
  /** Dark-mode calibrated accent hex */
  darkHex: string;
  /** Dark-mode accessible light ink hex */
  darkInkHex: string;
  /** Harmonised structural pairing colour (Royal Blue or Warm Gold) */
  pairedAnchorHex: string;
  /** Primary RGB triplet for jsPDF / canvas engines */
  rgb: readonly [number, number, number];
  /** Deep high-contrast RGB triplet for jsPDF / canvas engines */
  deepRgb: readonly [number, number, number];
  /** Soft paper tint RGB triplet for jsPDF / canvas engines */
  tintRgb: readonly [number, number, number];
}

/**
 * 4 distinct KS2 Computing strand accents anchored harmoniously to
 * Royal Blue (#1E3A8A) and Warm Gold (#F59E0B).
 */
export const HOUSE_STRANDS: Record<HouseStrandKey, HouseStrandTokens> = {
  systems: {
    key: 'systems',
    label: 'Computing Systems & Networks',
    shortLabel: 'Systems & Networks',
    signalName: 'Cobalt Signal',
    hex: '#2554D4',
    deepHex: '#1E3A8A',
    tintHex: '#EEF3FF',
    darkHex: '#60A5FA',
    darkInkHex: '#93C5FD',
    pairedAnchorHex: HOUSE_BRAND.warmGold,
    rgb: [37, 84, 212],
    deepRgb: [30, 58, 138],
    tintRgb: [238, 243, 255],
  },
  media: {
    key: 'media',
    label: 'Creating Media',
    shortLabel: 'Creating Media',
    signalName: 'Vermilion Spark',
    hex: '#E04E32',
    deepHex: '#B2361F',
    tintHex: '#FFF1EE',
    darkHex: '#F4846D',
    darkInkHex: '#FBB4A5',
    pairedAnchorHex: HOUSE_BRAND.royalBlue,
    rgb: [224, 78, 50],
    deepRgb: [178, 54, 31],
    tintRgb: [255, 241, 238],
  },
  programming: {
    key: 'programming',
    label: 'Programming',
    shortLabel: 'Programming',
    signalName: 'Emerald Logic',
    hex: '#0F8B6D',
    deepHex: '#0B6650',
    tintHex: '#ECFBF6',
    darkHex: '#34D399',
    darkInkHex: '#6EE7B7',
    pairedAnchorHex: HOUSE_BRAND.royalBlue,
    rgb: [15, 139, 109],
    deepRgb: [11, 102, 80],
    tintRgb: [236, 251, 246],
  },
  data: {
    key: 'data',
    label: 'Data & Information',
    shortLabel: 'Data & Information',
    signalName: 'Gold Data',
    hex: '#F59E0B',
    deepHex: '#92400E',
    tintHex: '#FFFBEB',
    darkHex: '#FBBF24',
    darkInkHex: '#FCD34D',
    pairedAnchorHex: HOUSE_BRAND.royalBlue,
    rgb: [245, 158, 11],
    deepRgb: [146, 64, 14],
    tintRgb: [255, 251, 235],
  },
} as const;

export const HOUSE_FONTS = {
  display: "'Bricolage Grotesque', 'Plus Jakarta Sans', 'Noto Sans Arabic', ui-sans-serif, system-ui, sans-serif",
  body: "'Plus Jakarta Sans', 'Noto Sans Arabic', -apple-system, BlinkMacSystemFont, ui-sans-serif, system-ui, sans-serif",
  arabic: "'Noto Sans Arabic', 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  reading: "'Lexend', 'Plus Jakarta Sans', 'Noto Sans Arabic', ui-sans-serif, system-ui, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  editorial: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
} as const;

export const HOUSE_GEOMETRY = {
  /** Shared frosted header height across Login, Pupil, Teacher, and Parent portals */
  headerClass: 'studio-header min-h-14',
  /** Shared top-level Liquid Glass card radius across all year groups & portals */
  cardRadiusClass: 'rounded-2xl',
  /** Shared tactile primary/secondary action button geometry */
  buttonTactileClass: 'min-h-[48px] rounded-xl border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150',
  /** Compact toolbar chip minimum touch target (WCAG / KS2) */
  toolbarButtonClass: 'min-h-[44px] rounded-xl',
  /** Heading scale classes */
  headingPageClass: 'font-display font-extrabold tracking-tight',
  headingSectionClass: 'font-display font-extrabold tracking-tight',
  /** Body copy classes */
  bodyClass: 'text-base leading-relaxed',
  /** Code / XP / grade badge monospace pill */
  monoPillClass: 'font-mono font-bold tabular-nums',
} as const;

/**
 * Canonical CSS rules for printed HTML tables & headers generated by print engines.
 */
export const HOUSE_PRINT_TOKENS = {
  fontFamilyLtr: HOUSE_FONTS.body,
  fontFamilyRtl: HOUSE_FONTS.arabic,
  displayFamily: HOUSE_FONTS.display,
  monoFamily: HOUSE_FONTS.mono,
  editorialFamily: HOUSE_FONTS.editorial,
  headerBg: HOUSE_BRAND.royalBlue,
  headerText: '#FFFFFF',
  goldTrim: HOUSE_BRAND.warmGold,
  inkPrimary: HOUSE_BRAND.deepNavy,
  inkSecondary: HOUSE_BRAND.inkSecondary,
  borderStrong: '#334155',
  borderSoft: '#CBD5E1',
  borderLight: '#E2E8F0',
  zebraBg: '#F8FAFC',
  paperBg: HOUSE_BRAND.canvasPaper,
  accentBarColors: [
    HOUSE_STRANDS.systems.hex,
    HOUSE_STRANDS.media.hex,
    HOUSE_STRANDS.programming.hex,
    HOUSE_BRAND.warmGold,
  ] as const,
} as const;

/**
 * Canonical school Achievement & Effort badge semantics anchored strictly to the 4 house strands:
 * Emerald (Programming), Royal Blue / Cobalt (Systems), Warm Gold (Data), Vermilion (Media).
 */
export const HOUSE_GRADE_CODES = ['M', 'WD', 'P', 'C', 'D'] as const;
export const HOUSE_EFFORT_CODES = [1, 2, 3, 4, 5] as const;

export interface HouseGradeVisualToken {
  badgeClass: string;
  printBg: string;
  printText: string;
  printBorder: string;
}

export const HOUSE_ACHIEVEMENT_BADGE_TOKENS: Record<
  (typeof HOUSE_GRADE_CODES)[number] | 'Unassessed',
  HouseGradeVisualToken
> = {
  M: {
    badgeClass:
      'bg-strand-programming-tint text-strand-programming-deep border-strand-programming/45 dark:bg-emerald-950/75 dark:text-emerald-200 dark:border-emerald-600/70',
    printBg: HOUSE_STRANDS.programming.tintHex,
    printText: HOUSE_STRANDS.programming.deepHex,
    printBorder: HOUSE_STRANDS.programming.hex,
  },
  WD: {
    badgeClass:
      'bg-strand-systems-tint text-strand-systems-deep border-strand-systems/45 dark:bg-blue-950/75 dark:text-blue-200 dark:border-blue-600/70',
    printBg: HOUSE_STRANDS.systems.tintHex,
    printText: HOUSE_STRANDS.systems.deepHex,
    printBorder: HOUSE_STRANDS.systems.hex,
  },
  P: {
    badgeClass:
      'bg-white text-house-royal border-house-royal/40 dark:bg-slate-900/90 dark:text-blue-200 dark:border-blue-500/60',
    printBg: '#F8FAFC',
    printText: HOUSE_BRAND.royalBlue,
    printBorder: '#93C5FD',
  },
  C: {
    badgeClass:
      'bg-strand-data-tint text-strand-data-deep border-strand-data/55 dark:bg-amber-950/75 dark:text-amber-200 dark:border-amber-600/70',
    printBg: HOUSE_STRANDS.data.tintHex,
    printText: HOUSE_STRANDS.data.deepHex,
    printBorder: HOUSE_STRANDS.data.hex,
  },
  D: {
    badgeClass:
      'bg-strand-media-tint text-strand-media-deep border-strand-media/45 dark:bg-red-950/75 dark:text-red-200 dark:border-red-600/70',
    printBg: HOUSE_STRANDS.media.tintHex,
    printText: HOUSE_STRANDS.media.deepHex,
    printBorder: HOUSE_STRANDS.media.hex,
  },
  Unassessed: {
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600',
    printBg: HOUSE_PRINT_TOKENS.zebraBg,
    printText: HOUSE_BRAND.inkSecondary,
    printBorder: HOUSE_PRINT_TOKENS.borderSoft,
  },
} as const;

export const HOUSE_EFFORT_BADGE_TOKENS: Record<
  (typeof HOUSE_EFFORT_CODES)[number],
  HouseGradeVisualToken
> = {
  1: {
    badgeClass:
      'bg-strand-programming-tint text-strand-programming-deep border-strand-programming/45 dark:bg-emerald-950/75 dark:text-emerald-200 dark:border-emerald-600/70',
    printBg: HOUSE_STRANDS.programming.tintHex,
    printText: HOUSE_STRANDS.programming.deepHex,
    printBorder: HOUSE_STRANDS.programming.hex,
  },
  2: {
    badgeClass:
      'bg-strand-systems-tint text-strand-systems-deep border-strand-systems/45 dark:bg-blue-950/75 dark:text-blue-200 dark:border-blue-600/70',
    printBg: HOUSE_STRANDS.systems.tintHex,
    printText: HOUSE_STRANDS.systems.deepHex,
    printBorder: HOUSE_STRANDS.systems.hex,
  },
  3: {
    badgeClass:
      'bg-strand-data-tint text-strand-data-deep border-strand-data/55 dark:bg-amber-950/75 dark:text-amber-200 dark:border-amber-600/70',
    printBg: HOUSE_STRANDS.data.tintHex,
    printText: HOUSE_STRANDS.data.deepHex,
    printBorder: HOUSE_STRANDS.data.hex,
  },
  4: {
    badgeClass:
      'bg-amber-100 text-strand-data-deep border-amber-400/70 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-500/70',
    printBg: '#FEF3C7',
    printText: HOUSE_STRANDS.data.deepHex,
    printBorder: HOUSE_STRANDS.data.hex,
  },
  5: {
    badgeClass:
      'bg-strand-media-tint text-strand-media-deep border-strand-media/45 dark:bg-red-950/75 dark:text-red-200 dark:border-red-600/70',
    printBg: HOUSE_STRANDS.media.tintHex,
    printText: HOUSE_STRANDS.media.deepHex,
    printBorder: HOUSE_STRANDS.media.hex,
  },
} as const;

export const HOUSE_STATUS_COLORS = {
  success: HOUSE_STRANDS.programming,
  warning: HOUSE_STRANDS.data,
  danger: HOUSE_STRANDS.media,
  info: HOUSE_STRANDS.systems,
} as const;

