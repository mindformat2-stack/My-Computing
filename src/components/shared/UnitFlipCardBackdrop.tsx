import { useId } from 'react';
import type { Lesson, Unit } from '../../types/afl';

export type UnitMotifKey =
  | 'y3-u1'
  | 'y3-u2'
  | 'y3-u3'
  | 'y3-u4'
  | 'y3-u5'
  | 'y3-u6'
  | 'y4-u1'
  | 'y4-u2'
  | 'y4-u3'
  | 'y4-u4'
  | 'y4-u5'
  | 'y4-u6'
  | 'y5-u1'
  | 'y5-u2'
  | 'y5-u3'
  | 'y5-u4'
  | 'y5-u5'
  | 'y5-u6'
  | 'y6-u1'
  | 'y6-u2'
  | 'y6-u3'
  | 'y6-u4'
  | 'y6-u5'
  | 'y6-u6';

export interface UnitFlipCardTheme {
  motifKey: UnitMotifKey;
  strandLabel: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  frontSurfaceClass: string;
  frontBorderClass: string;
  frontHoverBorderClass: string;
  frontAccentTextClass: string;
  backSurfaceClass: string;
  backBorderClass: string;
  backAccentTextClass: string;
}

const STRAND_THEMES = {
  systems: {
    strandLabel: 'Computing Systems & Networks',
    primaryHex: '#2554D4',
    secondaryHex: '#F59E0B',
    accentHex: '#1E3A8A',
    frontSurfaceClass: 'bg-gradient-to-br from-white via-slate-50/95 to-strand-systems-tint/65 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/50',
    frontBorderClass: 'border-strand-systems/25 dark:border-blue-400/35',
    frontHoverBorderClass: 'hover:border-strand-systems/60 dark:hover:border-blue-400/70',
    frontAccentTextClass: 'text-strand-systems-deep dark:text-blue-300',
    backSurfaceClass: 'bg-gradient-to-br from-strand-systems-tint/70 via-white to-slate-50 dark:from-blue-950/55 dark:via-slate-900 dark:to-slate-900',
    backBorderClass: 'border-strand-systems/65 dark:border-blue-400/65',
    backAccentTextClass: 'text-strand-systems-deep dark:text-blue-300',
  },
  media: {
    strandLabel: 'Creating Media',
    primaryHex: '#E04E32',
    secondaryHex: '#F59E0B',
    accentHex: '#1E3A8A',
    frontSurfaceClass: 'bg-gradient-to-br from-white via-slate-50/95 to-strand-media-tint/60 dark:from-slate-900 dark:via-slate-900 dark:to-red-950/45',
    frontBorderClass: 'border-strand-media/25 dark:border-red-400/35',
    frontHoverBorderClass: 'hover:border-strand-media/60 dark:hover:border-red-400/70',
    frontAccentTextClass: 'text-strand-media-deep dark:text-red-300',
    backSurfaceClass: 'bg-gradient-to-br from-strand-media-tint/65 via-white to-amber-50/45 dark:from-red-950/50 dark:via-slate-900 dark:to-slate-900',
    backBorderClass: 'border-strand-media/65 dark:border-red-400/65',
    backAccentTextClass: 'text-strand-media-deep dark:text-red-300',
  },
  programming: {
    strandLabel: 'Programming',
    primaryHex: '#0F8B6D',
    secondaryHex: '#2554D4',
    accentHex: '#F59E0B',
    frontSurfaceClass: 'bg-gradient-to-br from-white via-slate-50/95 to-strand-programming-tint/65 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/45',
    frontBorderClass: 'border-strand-programming/25 dark:border-emerald-400/35',
    frontHoverBorderClass: 'hover:border-strand-programming/60 dark:hover:border-emerald-400/70',
    frontAccentTextClass: 'text-strand-programming-deep dark:text-emerald-300',
    backSurfaceClass: 'bg-gradient-to-br from-strand-programming-tint/75 via-white to-slate-50 dark:from-emerald-950/50 dark:via-slate-900 dark:to-slate-900',
    backBorderClass: 'border-strand-programming/65 dark:border-emerald-400/65',
    backAccentTextClass: 'text-strand-programming-deep dark:text-emerald-300',
  },
  data: {
    strandLabel: 'Data & Information',
    primaryHex: '#D98A16',
    secondaryHex: '#0F8B6D',
    accentHex: '#2554D4',
    frontSurfaceClass: 'bg-gradient-to-br from-white via-slate-50/95 to-strand-data-tint/70 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/45',
    frontBorderClass: 'border-strand-data/30 dark:border-amber-400/35',
    frontHoverBorderClass: 'hover:border-strand-data/65 dark:hover:border-amber-400/70',
    frontAccentTextClass: 'text-strand-data-deep dark:text-amber-300',
    backSurfaceClass: 'bg-gradient-to-br from-strand-data-tint/75 via-white to-slate-50 dark:from-amber-950/50 dark:via-slate-900 dark:to-slate-900',
    backBorderClass: 'border-strand-data/70 dark:border-amber-400/65',
    backAccentTextClass: 'text-strand-data-deep dark:text-amber-300',
  },
} as const;

const MOTIF_STRAND_MAP: Record<UnitMotifKey, keyof typeof STRAND_THEMES> = {
  'y3-u1': 'systems',
  'y3-u2': 'media',
  'y3-u3': 'programming',
  'y3-u4': 'data',
  'y3-u5': 'media',
  'y3-u6': 'programming',
  'y4-u1': 'systems',
  'y4-u2': 'media',
  'y4-u3': 'programming',
  'y4-u4': 'data',
  'y4-u5': 'media',
  'y4-u6': 'programming',
  'y5-u1': 'systems',
  'y5-u2': 'media',
  'y5-u3': 'programming',
  'y5-u4': 'data',
  'y5-u5': 'media',
  'y5-u6': 'programming',
  'y6-u1': 'systems',
  'y6-u2': 'media',
  'y6-u3': 'programming',
  'y6-u4': 'data',
  'y6-u5': 'media',
  'y6-u6': 'programming',
};

export function resolveUnitMotifKey(
  unit: Pick<Unit, 'id' | 'yearGroup' | 'title' | 'strand' | 'softwareTool' | 'unitNumber'>,
  lesson?: Pick<Lesson, 'title'> | null
): UnitMotifKey {
  const idMatch = unit.id.toLowerCase().match(/y([3-6])-u([1-6])/);
  if (idMatch) {
    const key = `y${idMatch[1]}-u${idMatch[2]}` as UnitMotifKey;
    if (key in MOTIF_STRAND_MAP) return key;
  }

  const combined = `${unit.title} ${unit.strand ?? ''} ${unit.softwareTool ?? ''} ${lesson?.title ?? ''}`.toLowerCase();

  // Exact topic matching for custom or renamed units across all 24 lessons/topics
  if (combined.includes('stop-frame') || combined.includes('stop motion') || combined.includes('flipbook') || combined.includes('animation')) return 'y3-u2';
  if (combined.includes('sequencing') || combined.includes('sounds')) return 'y3-u3';
  if (combined.includes('branching')) return 'y3-u4';
  if (combined.includes('desktop publishing') || combined.includes('magazine') || combined.includes('poster')) return 'y3-u5';
  if (combined.includes('events') && combined.includes('action')) return 'y3-u6';

  if (combined.includes('the internet') || combined.includes('world wide web')) return 'y4-u1';
  if (combined.includes('audio') || combined.includes('podcast') || combined.includes('audacity') || combined.includes('waveform')) return 'y4-u2';
  if (combined.includes('repetition in shapes') || combined.includes('logo') || combined.includes('turtle')) return 'y4-u3';
  if (combined.includes('data logging') || combined.includes('data logger')) return 'y4-u4';
  if (combined.includes('photo editing') || combined.includes('photopea') || combined.includes('retouch')) return 'y4-u5';
  if (combined.includes('repetition in games')) return 'y4-u6';

  if (combined.includes('searching') || combined.includes('crawler') || combined.includes('search engine')) return 'y5-u1';
  if (combined.includes('video')) return 'y5-u2';
  if (combined.includes('physical computing') || combined.includes('crumble') || combined.includes('sparkle')) return 'y5-u3';
  if (combined.includes('flat-file') || combined.includes('database')) return 'y5-u4';
  if (combined.includes('vector') || combined.includes('bezier') || combined.includes('bézier')) return 'y5-u5';
  if (combined.includes('quizzes') || (combined.includes('selection') && combined.includes('scratch'))) return 'y5-u6';

  if (combined.includes('communication') || combined.includes('collaboration') || combined.includes('packet') || combined.includes('ip address')) return 'y6-u1';
  if (combined.includes('webpage') || combined.includes('html') || combined.includes('website')) return 'y6-u2';
  if (combined.includes('variable')) return 'y6-u3';
  if (combined.includes('spreadsheet') || combined.includes('formula') || combined.includes('excel') || combined.includes('sheets')) return 'y6-u4';
  if (combined.includes('3d') || combined.includes('tinkercad')) return 'y6-u5';
  if (combined.includes('micro:bit') || combined.includes('microbit') || combined.includes('sensing')) return 'y6-u6';
  if (combined.includes('connecting computers') || combined.includes('digital device') || combined.includes('network')) return 'y3-u1';

  // Fallback by Year Group + Unit Number
  const yr =
    unit.yearGroup === 'Year 3'
      ? 'y3'
      : unit.yearGroup === 'Year 4'
        ? 'y4'
        : unit.yearGroup === 'Year 5'
          ? 'y5'
          : 'y6';
  const num = unit.unitNumber && unit.unitNumber >= 1 && unit.unitNumber <= 6 ? unit.unitNumber : 1;
  return `${yr}-u${num}` as UnitMotifKey;
}

export function getUnitFlipCardTheme(
  unit: Pick<Unit, 'id' | 'yearGroup' | 'title' | 'strand' | 'softwareTool' | 'unitNumber'>,
  lesson?: Pick<Lesson, 'title'> | null
): UnitFlipCardTheme {
  const motifKey = resolveUnitMotifKey(unit, lesson);
  const strandKey = MOTIF_STRAND_MAP[motifKey];
  const base = STRAND_THEMES[strandKey];
  return {
    motifKey,
    ...base,
  };
}

interface UnitFlipCardBackdropProps {
  unit: Pick<Unit, 'id' | 'yearGroup' | 'title' | 'strand' | 'softwareTool' | 'unitNumber'>;
  lesson?: Pick<Lesson, 'title'> | null;
  side: 'front' | 'back';
  variant?: 'hero' | 'grid';
}

/**
 * Renders bespoke, lesson-reflective SVG artwork and whisper-smooth
 * GPU-composited animations behind every vocabulary flip card across all 24 units.
 * Respects WCAG AA legibility, prefers-reduced-motion, and high-contrast mode.
 */
export function UnitFlipCardBackdrop({
  unit,
  lesson,
  side,
  variant = 'hero',
}: UnitFlipCardBackdropProps) {
  const uid = useId().replace(/:/g, '');
  const theme = getUnitFlipCardTheme(unit, lesson);
  const { motifKey, primaryHex, secondaryHex, accentHex } = theme;
  const isBack = side === 'back';
  const isGrid = variant === 'grid';

  // Keep central text area pristine: artwork lives gracefully around the edges at subtle opacity
  const artOpacity = isGrid ? (isBack ? 0.16 : 0.14) : isBack ? 0.2 : 0.18;

  return (
    <div
      aria-hidden="true"
      className="flip-card-backdrop pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] select-none"
    >
      {/* Top 4-colour NIS House Style hairline ribbon */}
      <div className="absolute inset-x-0 top-0 h-[3px] grid grid-cols-4 opacity-85">
        <span className="bg-strand-systems" />
        <span className="bg-strand-media" />
        <span className="bg-strand-programming" />
        <span className="bg-strand-data" />
      </div>

      {/* Layer 1: Gentle breathing dual radial aurora wash (GPU transform + opacity) */}
      <div
        className="flip-card-orb-a absolute -top-14 -right-12 h-44 w-44 rounded-full"
        style={{
          background: `radial-gradient(circle, ${primaryHex}26 0%, ${primaryHex}00 72%)`,
        }}
      />
      <div
        className="flip-card-orb-b absolute -bottom-16 -left-14 h-48 w-48 rounded-full"
        style={{
          background: `radial-gradient(circle, ${
            isBack ? accentHex : secondaryHex
          }24 0%, ${secondaryHex}00 72%)`,
        }}
      />

      {/* Layer 2: Bespoke Unit-Reflective Technical & Creative Vector Artwork */}
      <svg
        viewBox="0 0 420 240"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        style={{ opacity: artOpacity }}
      >
        <defs>
          <linearGradient id={`grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primaryHex} />
            <stop offset="100%" stopColor={isBack ? accentHex : secondaryHex} />
          </linearGradient>
        </defs>

        {renderUnitMotifSvg(motifKey, primaryHex, secondaryHex, accentHex, `url(#grad-${uid})`)}
      </svg>

      {/* Layer 3: Subtle satin sheen sweep (luxury study card finish, non-disruptive) */}
      <div
        className={`flip-card-sheen absolute inset-y-0 -left-1/2 w-1/2 ${
          isGrid ? 'opacity-40 dark:opacity-15' : 'opacity-60 dark:opacity-20'
        }`}
        style={{
          background: isBack
            ? 'linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.5) 50%, transparent 80%)'
            : 'linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.65) 50%, transparent 80%)',
        }}
      />

      {/* Subtle centre reading halo: Light Porcelain in day mode, Midnight Obsidian in dark mode */}
      <div
        className="absolute inset-0 dark:hidden"
        style={{
          background: isBack
            ? 'radial-gradient(ellipse 68% 62% at 50% 50%, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.18) 70%, rgba(255,255,255,0) 100%)'
            : 'radial-gradient(ellipse 66% 58% at 50% 50%, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0.16) 72%, rgba(255,255,255,0) 100%)',
        }}
      />
      <div
        className="hidden dark:block absolute inset-0"
        style={{
          background: isBack
            ? 'radial-gradient(ellipse 68% 62% at 50% 50%, rgba(13,21,38,0.74) 0%, rgba(13,21,38,0.22) 70%, rgba(13,21,38,0) 100%)'
            : 'radial-gradient(ellipse 66% 58% at 50% 50%, rgba(13,21,38,0.78) 0%, rgba(13,21,38,0.20) 72%, rgba(13,21,38,0) 100%)',
        }}
      />
    </div>
  );
}

function renderUnitMotifSvg(
  motifKey: UnitMotifKey,
  primary: string,
  secondary: string,
  accent: string,
  gradRef: string
) {
  switch (motifKey) {
    /* ======================= YEAR 3 ======================= */
    case 'y3-u1': // Connecting Computers — Input → Process → Output & Switch/Wi-Fi
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M 16 188 C 68 188, 72 62, 128 62 M 292 178 C 344 178, 354 54, 404 54"
            stroke={gradRef}
            strokeWidth="2.2"
            strokeDasharray="6 8"
            className="flip-svg-dash"
          />
          {/* Left: Switch ports + Input node */}
          <g className="flip-svg-float-a">
            <rect x="20" y="34" width="54" height="32" rx="8" stroke={primary} strokeWidth="2" />
            <circle cx="33" cy="50" r="3" fill={primary} />
            <circle cx="47" cy="50" r="3" fill={secondary} />
            <circle cx="61" cy="50" r="3" fill={accent} />
          </g>
          {/* Right: Wi-Fi arc ripples */}
          <g transform="translate(362, 184)" className="flip-svg-breathe">
            <circle cx="0" cy="0" r="5" fill={primary} />
            <path d="M -14 -12 A 19 19 0 0 1 14 -12" stroke={primary} strokeWidth="2" />
            <path d="M -24 -22 A 33 33 0 0 1 24 -22" stroke={secondary} strokeWidth="1.8" />
            <path d="M -34 -32 A 47 47 0 0 1 34 -32" stroke={primary} strokeWidth="1.4" />
          </g>
          {/* Bottom-left CPU microchip */}
          <g transform="translate(26, 166)" className="flip-svg-float-b">
            <rect x="8" y="8" width="28" height="28" rx="6" stroke={primary} strokeWidth="2" />
            <rect x="15" y="15" width="14" height="14" rx="3" fill={secondary} opacity="0.35" />
            <path d="M 14 2 V 8 M 22 2 V 8 M 30 2 V 8 M 14 36 V 42 M 22 36 V 42 M 30 36 V 42 M 2 14 H 8 M 2 22 H 8 M 2 30 H 8 M 36 14 H 42 M 36 22 H 42 M 36 30 H 42" stroke={primary} strokeWidth="1.8" />
          </g>
        </g>
      );

    case 'y3-u2': // Stop-Frame Animation — Cinema Filmstrip & Onion-Skin Motion Arcs
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left vertical filmstrip */}
          <g className="flip-svg-float-a">
            <rect x="16" y="18" width="38" height="204" rx="6" stroke={primary} strokeWidth="2" />
            {[30, 56, 82, 108, 134, 160, 186].map((y) => (
              <rect key={y} x="22" y={y} width="6" height="10" rx="1.5" fill={primary} opacity="0.55" />
            ))}
            {[30, 56, 82, 108, 134, 160, 186].map((y) => (
              <rect key={`r-${y}`} x="42" y={y} width="6" height="10" rx="1.5" fill={primary} opacity="0.55" />
            ))}
          </g>
          {/* Right onion-skin bouncing frame sequence */}
          <path
            d="M 288 188 Q 326 112 356 174 Q 378 134 402 178"
            stroke={secondary}
            strokeWidth="2"
            strokeDasharray="5 6"
            className="flip-svg-dash"
          />
          <g className="flip-svg-breathe">
            <circle cx="308" cy="162" r="10" stroke={primary} strokeWidth="1.4" opacity="0.35" />
            <circle cx="328" cy="142" r="12" stroke={primary} strokeWidth="1.7" opacity="0.6" />
            <circle cx="356" cy="174" r="14" stroke={primary} strokeWidth="2.2" fill={secondary} fillOpacity="0.18" />
          </g>
          {/* Top-right clapperboard silhouette */}
          <g transform="translate(342, 24)" className="flip-svg-float-b">
            <rect x="0" y="14" width="54" height="34" rx="5" stroke={primary} strokeWidth="2" />
            <path d="M 0 14 L 54 14 M 0 6 L 52 0 L 54 10 L 2 16 Z" stroke={secondary} strokeWidth="2" />
            <path d="M 14 14 L 22 4 M 30 12 L 38 2" stroke={primary} strokeWidth="2" />
          </g>
        </g>
      );

    case 'y3-u3': // Sequencing Sounds (Scratch) — Code Blocks + Musical Stave & Quavers
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Musical stave ribbon curving across top-right & bottom-left */}
          <path
            d="M 248 48 Q 326 18 408 54 M 248 58 Q 326 28 408 64 M 248 68 Q 326 38 408 74"
            stroke={primary}
            strokeWidth="1.5"
            strokeDasharray="10 5"
            className="flip-svg-dash"
          />
          {/* Floating musical quavers */}
          <g className="flip-svg-float-a" stroke={primary} strokeWidth="2.2">
            <ellipse cx="348" cy="76" rx="7" ry="5" fill={primary} />
            <path d="M 355 76 V 36 L 382 28 V 68" />
            <ellipse cx="375" cy="68" rx="7" ry="5" fill={secondary} />
          </g>
          {/* Interlocking Scratch-style puzzle block outline bottom-left */}
          <g transform="translate(18, 146)" className="flip-svg-float-b">
            <path
              d="M 0 10 C 0 4 4 0 10 0 H 22 L 28 7 H 42 L 48 0 H 86 C 92 0 96 4 96 10 V 26 C 96 32 92 36 86 36 H 48 L 42 43 H 28 L 22 36 H 10 C 4 36 0 32 0 26 Z"
              stroke={primary}
              strokeWidth="2.2"
              fill={primary}
              fillOpacity="0.1"
            />
            <path
              d="M 12 46 H 22 L 28 53 H 42 L 48 46 H 80 C 86 46 90 50 90 56 V 68 C 90 74 86 78 80 78 H 12 C 6 78 2 74 2 68 V 56 C 2 50 6 46 12 46 Z"
              stroke={secondary}
              strokeWidth="2"
            />
          </g>
          {/* Sound ripple bottom-right */}
          <g transform="translate(366, 192)" className="flip-svg-breathe">
            <circle cx="0" cy="0" r="14" stroke={primary} strokeWidth="2" />
            <circle cx="0" cy="0" r="26" stroke={secondary} strokeWidth="1.5" strokeDasharray="4 5" />
          </g>
        </g>
      );

    case 'y3-u4': // Branching Databases — Dichotomous Yes/No Decision Tree Canopy
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left decision tree branch */}
          <path
            d="M 64 36 L 64 68 M 64 68 L 28 118 M 64 68 L 100 118 M 28 118 L 16 176 M 28 118 L 48 176"
            stroke={gradRef}
            strokeWidth="2.2"
            strokeDasharray="6 6"
            className="flip-svg-dash"
          />
          <g className="flip-svg-float-a">
            <polygon points="64,22 80,38 64,54 48,38" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.14" />
            <circle cx="28" cy="118" r="10" stroke={secondary} strokeWidth="2" fill={secondary} fillOpacity="0.15" />
            <circle cx="100" cy="118" r="10" stroke={primary} strokeWidth="2" />
            <rect x="8" y="176" width="18" height="18" rx="4" stroke={secondary} strokeWidth="2" />
            <rect x="39" y="176" width="18" height="18" rx="4" stroke={primary} strokeWidth="2" />
          </g>
          {/* Right twin decision node cluster */}
          <g transform="translate(306, 42)" className="flip-svg-float-b">
            <path d="M 52 24 L 22 72 M 52 24 L 82 72 M 82 72 L 62 128 M 82 72 L 98 128" stroke={primary} strokeWidth="2" strokeDasharray="5 6" className="flip-svg-dash" />
            <polygon points="52,8 68,24 52,40 36,24" stroke={primary} strokeWidth="2.2" fill={accent} fillOpacity="0.15" />
            <circle cx="22" cy="72" r="9" stroke={secondary} strokeWidth="2" />
            <circle cx="82" cy="72" r="9" stroke={primary} strokeWidth="2" />
            <circle cx="62" cy="128" r="7" fill={secondary} opacity="0.45" />
            <circle cx="98" cy="128" r="7" fill={primary} opacity="0.45" />
          </g>
        </g>
      );

    case 'y3-u5': // Desktop Publishing — Editorial Magazine Grid, Crop Marks & Typography Rules
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Corner editorial crop marks */}
          <path d="M 18 32 V 18 H 32 M 388 18 H 402 V 32 M 18 208 V 222 H 32 M 388 222 H 402 V 208" stroke={primary} strokeWidth="2" />
          {/* Left magazine column blueprint */}
          <g transform="translate(26, 42)" className="flip-svg-float-a">
            <rect x="0" y="0" width="66" height="90" rx="6" stroke={primary} strokeWidth="2" />
            <rect x="8" y="10" width="50" height="24" rx="3" fill={secondary} fillOpacity="0.2" stroke={secondary} strokeWidth="1.5" />
            <path d="M 8 46 H 58 M 8 56 H 52 M 8 66 H 58 M 8 76 H 40" stroke={primary} strokeWidth="2" />
          </g>
          {/* Right layered editorial poster cards */}
          <g transform="translate(324, 114)" className="flip-svg-float-b">
            <rect x="10" y="0" width="66" height="84" rx="6" stroke={secondary} strokeWidth="1.8" strokeDasharray="5 4" />
            <rect x="0" y="10" width="66" height="84" rx="6" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.08" />
            <text x="14" y="42" fill={primary} fontSize="22" fontWeight="800" fontFamily="serif">Aa</text>
            <path d="M 12 56 H 54 M 12 66 H 48 M 12 76 H 38" stroke={primary} strokeWidth="1.8" />
          </g>
        </g>
      );

    case 'y3-u6': // Events & Actions in Programs — Event Hat, Compass Arrows & Stage Crosshair
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Top-left Event Hat Block */}
          <g transform="translate(20, 26)" className="flip-svg-float-a">
            <path d="M 0 18 Q 36 -4 72 18 V 38 H 0 Z" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.12" />
            <path d="M 18 46 L 18 76 L 44 76" stroke={secondary} strokeWidth="2.2" strokeDasharray="5 5" className="flip-svg-dash" />
            <polygon points="44,70 54,76 44,82" fill={secondary} />
          </g>
          {/* Right stage compass & movement vectors */}
          <g transform="translate(358, 122)" className="flip-svg-spin-slow">
            <circle cx="0" cy="0" r="36" stroke={primary} strokeWidth="1.8" strokeDasharray="6 6" />
            <path d="M 0 -46 V 46 M -46 0 H 46" stroke={secondary} strokeWidth="1.6" />
            <polygon points="0,-46 -6,-34 6,-34" fill={primary} />
            <polygon points="0,46 -6,34 6,34" fill={primary} />
            <polygon points="-46,0 -34,-6 -34,6" fill={secondary} />
            <polygon points="46,0 34,-6 34,6" fill={secondary} />
          </g>
          {/* Bottom-left curved action trail */}
          <path d="M 24 202 Q 72 158 118 202" stroke={primary} strokeWidth="2.2" strokeDasharray="6 6" className="flip-svg-dash" />
        </g>
      );

    /* ======================= YEAR 4 ======================= */
    case 'y4-u1': // The Internet — Global Orbital Arcs, Router Nodes & Security Padlock
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Right planetary globe wireframe */}
          <g transform="translate(358, 120)" className="flip-svg-spin-slow">
            <circle cx="0" cy="0" r="46" stroke={primary} strokeWidth="2" />
            <ellipse cx="0" cy="0" rx="22" ry="46" stroke={secondary} strokeWidth="1.5" />
            <ellipse cx="0" cy="0" rx="46" ry="18" stroke={primary} strokeWidth="1.5" />
            <path d="M -46 0 H 46 M 0 -46 V 46" stroke={primary} strokeWidth="1.2" opacity="0.6" />
          </g>
          {/* Orbital routing arcs connecting left to right */}
          <path
            d="M 22 64 Q 140 16 254 52 M 26 196 Q 160 228 310 176"
            stroke={gradRef}
            strokeWidth="2"
            strokeDasharray="6 7"
            className="flip-svg-dash"
          />
          {/* Left secure padlock */}
          <g transform="translate(26, 134)" className="flip-svg-float-a">
            <path d="M 12 22 V 14 A 12 12 0 0 1 36 14 V 22" stroke={primary} strokeWidth="2.2" />
            <rect x="6" y="22" width="36" height="28" rx="6" stroke={primary} strokeWidth="2.2" fill={secondary} fillOpacity="0.14" />
            <circle cx="24" cy="35" r="3.5" fill={primary} />
          </g>
        </g>
      );

    case 'y4-u2': // Audio Production — Harmonic Stereo Soundwaves & Equaliser Bars
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Flowing sine waveforms top & bottom */}
          <path
            d="M 0 42 Q 45 14 90 42 T 180 42 T 270 42 T 360 42 T 420 42"
            stroke={primary}
            strokeWidth="2.2"
            strokeDasharray="10 6"
            className="flip-svg-dash"
          />
          <path
            d="M 0 198 Q 52 172 104 198 T 208 198 T 312 198 T 420 198"
            stroke={secondary}
            strokeWidth="2"
            strokeDasharray="8 6"
            className="flip-svg-dash"
          />
          {/* Left equaliser spectrum */}
          <g transform="translate(22, 82)" className="flip-svg-breathe">
            {[28, 52, 74, 42, 62, 34].map((h, i) => (
              <rect
                key={i}
                x={i * 10}
                y={(78 - h) / 2}
                width="5.5"
                height={h}
                rx="3"
                fill={i % 2 === 0 ? primary : secondary}
                opacity="0.7"
              />
            ))}
          </g>
          {/* Right condenser studio microphone */}
          <g transform="translate(346, 72)" className="flip-svg-float-a">
            <rect x="14" y="6" width="24" height="44" rx="12" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.1" />
            <path d="M 16 20 H 36 M 16 28 H 36 M 16 36 H 36" stroke={secondary} strokeWidth="1.5" />
            <path d="M 6 38 A 20 20 0 0 0 46 38 M 26 58 V 74 M 14 74 H 38" stroke={primary} strokeWidth="2.2" />
          </g>
        </g>
      );

    case 'y4-u3': // Repetition in Shapes (Logo) — Turtle Spirograph & Nested Polygons
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Right rotating geometric spirograph */}
          <g transform="translate(356, 120)" className="flip-svg-spin-slow">
            {[0, 30, 60, 90, 120, 150].map((deg) => (
              <rect
                key={deg}
                x="-30"
                y="-30"
                width="60"
                height="60"
                rx="4"
                stroke={deg % 60 === 0 ? primary : secondary}
                strokeWidth="1.6"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="8" fill={accent} opacity="0.45" />
          </g>
          {/* Left nested hexagons */}
          <g transform="translate(56, 120)" className="flip-svg-spin-reverse">
            <polygon points="0,-38 33,-19 33,19 0,38 -33,19 -33,-19" stroke={primary} strokeWidth="2" />
            <polygon points="0,-24 21,-12 21,12 0,24 -21,12 -21,-12" stroke={secondary} strokeWidth="1.8" strokeDasharray="5 4" />
            <polygon points="0,-10 9,-5 9,5 0,10 -9,5 -9,-5" fill={primary} opacity="0.3" />
          </g>
        </g>
      );

    case 'y4-u4': // Data Logging — Live Oscilloscope Sensor Plot & Calibrated Dial
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Calibrated graph axes & glowing sensor line */}
          <path d="M 22 44 V 196 H 134" stroke={primary} strokeWidth="1.8" opacity="0.65" />
          <path
            d="M 24 166 L 46 132 L 66 150 L 92 92 L 116 118 L 138 66"
            stroke={gradRef}
            strokeWidth="2.6"
            strokeDasharray="8 5"
            className="flip-svg-dash"
          />
          <g className="flip-svg-breathe">
            <circle cx="46" cy="132" r="4" fill={primary} />
            <circle cx="92" cy="92" r="4.5" fill={secondary} />
            <circle cx="138" cy="66" r="4.5" fill={primary} />
          </g>
          {/* Right sensor gauge dial */}
          <g transform="translate(356, 122)" className="flip-svg-float-a">
            <path d="M -36 14 A 38 38 0 1 1 36 14" stroke={primary} strokeWidth="2.4" />
            <path d="M -26 10 A 28 28 0 1 1 26 10" stroke={secondary} strokeWidth="1.5" strokeDasharray="4 5" />
            <path d="M 0 0 L 20 -20" stroke={accent} strokeWidth="2.5" />
            <circle cx="0" cy="0" r="5" fill={primary} />
          </g>
        </g>
      );

    case 'y4-u5': // Photo Editing — Camera Aperture Iris & Rule-of-Thirds Reticle
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Subtle rule-of-thirds corner brackets */}
          <path d="M 24 44 V 24 H 44 M 376 24 H 396 V 44 M 24 196 V 216 H 44 M 376 216 H 396 V 196" stroke={primary} strokeWidth="2" />
          {/* Right rotating aperture iris */}
          <g transform="translate(352, 120)" className="flip-svg-spin-slow">
            <circle cx="0" cy="0" r="40" stroke={primary} strokeWidth="2" />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <line
                key={deg}
                x1="0"
                y1="-40"
                x2="24"
                y2="14"
                stroke={deg % 120 === 0 ? primary : secondary}
                strokeWidth="1.8"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="14" stroke={accent} strokeWidth="2" />
          </g>
          {/* Left RGB overlapping colour-layer circles */}
          <g transform="translate(64, 124)" className="flip-svg-float-a">
            <circle cx="-12" cy="-10" r="22" stroke={primary} strokeWidth="2" fill={primary} fillOpacity="0.1" />
            <circle cx="14" cy="-10" r="22" stroke={secondary} strokeWidth="2" fill={secondary} fillOpacity="0.1" />
            <circle cx="1" cy="14" r="22" stroke={accent} strokeWidth="2" fill={accent} fillOpacity="0.1" />
          </g>
        </g>
      );

    case 'y4-u6': // Repetition in Games (Scratch) — Infinite Loop Track & Arcade Stars
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Smooth figure-eight infinite loop ribbon on right */}
          <path
            d="M 308 120 C 308 82, 354 82, 354 120 C 354 158, 400 158, 400 120 C 400 82, 354 82, 354 120 C 354 158, 308 158, 308 120 Z"
            stroke={gradRef}
            strokeWidth="2.4"
            strokeDasharray="8 6"
            className="flip-svg-dash"
          />
          {/* Left repeat-forever C-block silhouette */}
          <g transform="translate(22, 68)" className="flip-svg-float-a">
            <path
              d="M 0 8 C 0 3 4 0 10 0 H 68 C 74 0 78 4 78 10 V 22 C 78 28 74 32 68 32 H 26 V 70 H 68 C 74 70 78 74 78 80 V 92 C 78 98 74 102 68 102 H 10 C 4 102 0 98 0 92 Z"
              stroke={primary}
              strokeWidth="2.2"
              fill={primary}
              fillOpacity="0.1"
            />
            <path d="M 52 84 A 10 10 0 1 1 62 74" stroke={secondary} strokeWidth="2" />
            <polygon points="62,69 68,75 60,78" fill={secondary} />
          </g>
          {/* Floating arcade waypoint stars */}
          <g className="flip-svg-breathe" fill={accent}>
            <polygon points="354,54 357,62 365,62 359,67 361,75 354,70 347,75 349,67 343,62 351,62" />
            <polygon points="58,34 60,39 66,39 61,42 63,48 58,45 53,48 55,42 50,39 56,39" />
          </g>
        </g>
      );

    /* ======================= YEAR 5 ======================= */
    case 'y5-u1': // Systems and Searching — Web Crawler Graph & Magnifying Search Prism
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left crawler node web */}
          <path
            d="M 30 48 L 88 76 L 44 134 L 96 178 M 88 76 L 112 36 M 44 134 L 22 184"
            stroke={gradRef}
            strokeWidth="2"
            strokeDasharray="6 6"
            className="flip-svg-dash"
          />
          <g className="flip-svg-breathe">
            <circle cx="30" cy="48" r="6" fill={primary} />
            <circle cx="88" cy="76" r="8" stroke={primary} strokeWidth="2" fill={secondary} fillOpacity="0.25" />
            <circle cx="44" cy="134" r="7" stroke={secondary} strokeWidth="2" />
            <circle cx="96" cy="178" r="6" fill={accent} />
          </g>
          {/* Right search lens + ranked index bars */}
          <g transform="translate(318, 62)" className="flip-svg-float-a">
            <circle cx="34" cy="34" r="28" stroke={primary} strokeWidth="2.4" fill={primary} fillOpacity="0.08" />
            <line x1="55" y1="55" x2="78" y2="78" stroke={primary} strokeWidth="4" />
            <path d="M 22 26 H 46 M 22 36 H 40 M 22 46 H 34" stroke={secondary} strokeWidth="2.2" />
          </g>
          <g transform="translate(314, 168)" className="flip-svg-float-b">
            <rect x="0" y="0" width="84" height="8" rx="4" fill={primary} opacity="0.45" />
            <rect x="0" y="14" width="64" height="8" rx="4" fill={secondary} opacity="0.45" />
            <rect x="0" y="28" width="46" height="8" rx="4" fill={accent} opacity="0.45" />
          </g>
        </g>
      );

    case 'y5-u2': // Video Production — Viewfinder Reticle & Multi-Track Timeline Scrubber
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Widescreen viewfinder brackets */}
          <path d="M 20 50 V 24 H 52 M 368 24 H 400 V 50 M 20 190 V 216 H 52 M 368 216 H 400 V 190" stroke={primary} strokeWidth="2.4" />
          {/* Top-left REC + camera lens */}
          <g transform="translate(38, 42)" className="flip-svg-breathe">
            <circle cx="10" cy="10" r="5" fill={primary} />
            <circle cx="10" cy="10" r="10" stroke={primary} strokeWidth="1.5" />
          </g>
          {/* Right cinema camera silhouette */}
          <g transform="translate(324, 52)" className="flip-svg-float-a">
            <rect x="0" y="14" width="48" height="34" rx="7" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.1" />
            <polygon points="48,22 68,12 68,50 48,40" stroke={secondary} strokeWidth="2" />
            <circle cx="14" cy="6" r="7" stroke={secondary} strokeWidth="1.8" />
            <circle cx="34" cy="6" r="7" stroke={primary} strokeWidth="1.8" />
          </g>
          {/* Bottom multi-track video timeline */}
          <g transform="translate(36, 178)">
            <rect x="0" y="0" width="94" height="10" rx="3" stroke={primary} strokeWidth="1.8" fill={primary} fillOpacity="0.15" />
            <rect x="102" y="0" width="58" height="10" rx="3" stroke={secondary} strokeWidth="1.8" />
            <rect x="18" y="16" width="124" height="10" rx="3" stroke={secondary} strokeWidth="1.8" fill={secondary} fillOpacity="0.15" />
            <line x1="74" y1="-6" x2="74" y2="30" stroke={accent} strokeWidth="2.2" className="flip-svg-float-b" />
          </g>
        </g>
      );

    case 'y5-u3': // Selection in Physical Computing — Microcontroller Circuit Traces & LED Sparkles
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* PCB circuit traces */}
          <path
            d="M 12 62 H 58 L 80 84 H 116 M 12 178 H 64 L 88 154 M 408 58 H 356 L 332 82 M 408 182 H 348 L 322 156"
            stroke={gradRef}
            strokeWidth="2.2"
            strokeDasharray="7 6"
            className="flip-svg-dash"
          />
          {/* Left glowing Sparkle LED */}
          <g transform="translate(56, 120)" className="flip-svg-breathe">
            <circle cx="0" cy="0" r="18" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.12" />
            <circle cx="0" cy="0" r="7" fill={accent} />
            <path d="M 0 -28 V -22 M 0 22 V 28 M -28 0 H -22 M 22 0 H 28 M -19 -19 L -15 -15 M 15 15 L 19 19 M 19 -19 L 15 -15 M -15 15 L -19 19" stroke={accent} strokeWidth="2" />
          </g>
          {/* Right controller board */}
          <g transform="translate(328, 92)" className="flip-svg-float-a">
            <rect x="0" y="0" width="66" height="56" rx="9" stroke={primary} strokeWidth="2.2" fill={secondary} fillOpacity="0.1" />
            <circle cx="14" cy="14" r="4" stroke={primary} strokeWidth="1.8" />
            <circle cx="52" cy="14" r="4" stroke={primary} strokeWidth="1.8" />
            <circle cx="14" cy="42" r="4" stroke={secondary} strokeWidth="1.8" />
            <circle cx="52" cy="42" r="4" stroke={secondary} strokeWidth="1.8" />
            <rect x="24" y="19" width="18" height="18" rx="3" stroke={primary} strokeWidth="1.8" />
          </g>
        </g>
      );

    case 'y5-u4': // Flat-File Databases — Structured Record Cards, Filter Funnel & Sorted Bars
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left structured record card stack */}
          <g transform="translate(22, 48)" className="flip-svg-float-a">
            <rect x="8" y="-8" width="76" height="96" rx="7" stroke={secondary} strokeWidth="1.6" strokeDasharray="4 4" />
            <rect x="0" y="0" width="76" height="96" rx="7" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.08" />
            <path d="M 0 22 H 76 M 10 38 H 66 M 10 54 H 58 M 10 70 H 62 M 10 84 H 46" stroke={primary} strokeWidth="1.8" />
          </g>
          {/* Right filter funnel + ascending sort bars */}
          <g transform="translate(330, 34)" className="flip-svg-float-b">
            <polygon points="0,0 64,0 40,28 40,50 24,58 24,28" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.12" />
            <path d="M 32 62 V 82" stroke={secondary} strokeWidth="2" strokeDasharray="4 4" className="flip-svg-dash" />
          </g>
          <g transform="translate(324, 138)" className="flip-svg-breathe">
            <rect x="0" y="42" width="12" height="24" rx="3" fill={secondary} opacity="0.5" />
            <rect x="18" y="28" width="12" height="38" rx="3" fill={primary} opacity="0.55" />
            <rect x="36" y="14" width="12" height="52" rx="3" fill={accent} opacity="0.6" />
            <rect x="54" y="0" width="12" height="66" rx="3" fill={primary} opacity="0.7" />
          </g>
        </g>
      );

    case 'y5-u5': // Introduction to Vector Graphics — Bézier Spline Curves & Anchor Handles
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Graceful Bézier spline across the perimeter */}
          <path
            d="M 18 192 C 58 62, 134 148, 122 34"
            stroke={gradRef}
            strokeWidth="2.4"
            strokeDasharray="8 5"
            className="flip-svg-dash"
          />
          <path
            d="M 304 206 C 324 114, 386 152, 404 42"
            stroke={gradRef}
            strokeWidth="2.4"
            strokeDasharray="8 5"
            className="flip-svg-dash"
          />
          {/* Tangent control handles & anchor nodes */}
          <g className="flip-svg-float-a">
            <line x1="28" y1="98" x2="96" y2="56" stroke={secondary} strokeWidth="1.6" />
            <circle cx="28" cy="98" r="4" fill={secondary} />
            <circle cx="96" cy="56" r="4" fill={secondary} />
            <rect x="56" y="71" width="10" height="10" fill={primary} stroke="#ffffff" strokeWidth="1.5" />
          </g>
          <g transform="translate(342, 134)" className="flip-svg-float-b">
            <polygon points="24,0 48,42 0,42" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.1" />
            <circle cx="38" cy="28" r="18" stroke={secondary} strokeWidth="2" fill={secondary} fillOpacity="0.1" />
            <rect x="20" y="-4" width="8" height="8" fill={accent} />
          </g>
        </g>
      );

    case 'y5-u6': // Selection in Quizzes (Scratch) — Diamond IF / THEN / ELSE Flow
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left IF / ELSE diamond branch */}
          <g transform="translate(22, 44)" className="flip-svg-float-a">
            <polygon points="44,0 82,28 44,56 6,28" stroke={primary} strokeWidth="2.4" fill={primary} fillOpacity="0.12" />
            <path d="M 6 28 H -4 V 96 H 20 M 82 28 H 92 V 96 H 68" stroke={secondary} strokeWidth="2" strokeDasharray="5 5" className="flip-svg-dash" />
            <circle cx="24" cy="96" r="10" stroke={primary} strokeWidth="2" />
            <path d="M 19 96 L 23 100 L 30 92" stroke={primary} strokeWidth="2" />
            <circle cx="64" cy="96" r="10" stroke={accent} strokeWidth="2" />
            <path d="M 60 92 L 68 100 M 68 92 L 60 100" stroke={accent} strokeWidth="2" />
          </g>
          {/* Right glowing question-mark medallion */}
          <g transform="translate(356, 118)" className="flip-svg-breathe">
            <circle cx="0" cy="0" r="36" stroke={primary} strokeWidth="2" strokeDasharray="7 5" />
            <path d="M -10 -10 A 11 11 0 1 1 8 0 C 4 4 0 6 0 11" stroke={primary} strokeWidth="3.2" />
            <circle cx="0" cy="20" r="2.6" fill={secondary} />
          </g>
        </g>
      );

    /* ======================= YEAR 6 ======================= */
    case 'y6-u1': // Communication and Collaboration — Data Packets, IP Cells & Relay Arcs
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Relay arc across top & bottom */}
          <path
            d="M 24 52 Q 210 6 396 52 M 24 190 Q 210 232 396 190"
            stroke={gradRef}
            strokeWidth="2"
            strokeDasharray="7 7"
            className="flip-svg-dash"
          />
          {/* Left sequenced data packets */}
          <g transform="translate(22, 74)" className="flip-svg-float-a">
            <rect x="0" y="0" width="46" height="30" rx="5" stroke={primary} strokeWidth="2" fill={primary} fillOpacity="0.1" />
            <path d="M 2 4 L 23 18 L 44 4" stroke={primary} strokeWidth="1.8" />
            <rect x="18" y="42" width="46" height="30" rx="5" stroke={secondary} strokeWidth="2" fill={secondary} fillOpacity="0.1" />
            <path d="M 20 46 L 41 60 L 62 46" stroke={secondary} strokeWidth="1.8" />
          </g>
          {/* Right collaborative hub nodes */}
          <g transform="translate(356, 120)" className="flip-svg-breathe">
            <circle cx="0" cy="0" r="14" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.14" />
            {[0, 72, 144, 216, 288].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x = Math.cos(rad) * 34;
              const y = Math.sin(rad) * 34;
              return (
                <g key={deg}>
                  <line x1="0" y1="0" x2={x} y2={y} stroke={secondary} strokeWidth="1.5" />
                  <circle cx={x} cy={y} r="5.5" fill={deg % 144 === 0 ? primary : accent} />
                </g>
              );
            })}
          </g>
        </g>
      );

    case 'y6-u2': // Webpage Creation — Browser Wireframe & Semantic < / > Tags
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left browser window wireframe */}
          <g transform="translate(18, 44)" className="flip-svg-float-a">
            <rect x="0" y="0" width="84" height="106" rx="8" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.06" />
            <path d="M 0 18 H 84" stroke={primary} strokeWidth="1.8" />
            <circle cx="10" cy="9" r="2.5" fill={primary} />
            <circle cx="19" cy="9" r="2.5" fill={secondary} />
            <circle cx="28" cy="9" r="2.5" fill={accent} />
            <rect x="8" y="26" width="68" height="22" rx="4" stroke={secondary} strokeWidth="1.6" />
            <rect x="8" y="56" width="30" height="40" rx="4" stroke={primary} strokeWidth="1.6" />
            <rect x="46" y="56" width="30" height="40" rx="4" stroke={primary} strokeWidth="1.6" />
          </g>
          {/* Right crisp semantic code brackets </> */}
          <g transform="translate(318, 86)" className="flip-svg-float-b" strokeWidth="3">
            <path d="M 22 6 L 0 28 L 22 50" stroke={primary} />
            <path d="M 46 2 L 32 54" stroke={secondary} />
            <path d="M 56 6 L 78 28 L 56 50" stroke={primary} />
          </g>
        </g>
      );

    case 'y6-u3': // Variables in Games (Scratch) — Data Storage Boxes & Game Telemetry Counters
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left variable container boxes */}
          <g transform="translate(20, 56)" className="flip-svg-float-a">
            <rect x="0" y="0" width="84" height="32" rx="16" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.1" />
            <rect x="48" y="6" width="30" height="20" rx="10" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="1.5" />
            <path d="M 14 16 H 38" stroke={primary} strokeWidth="2.2" />

            <rect x="10" y="48" width="84" height="32" rx="16" stroke={secondary} strokeWidth="2.2" fill={secondary} fillOpacity="0.08" />
            <rect x="58" y="54" width="30" height="20" rx="10" fill={primary} fillOpacity="0.3" stroke={primary} strokeWidth="1.5" />
            <path d="M 24 64 H 48" stroke={secondary} strokeWidth="2.2" />
          </g>
          {/* Right HUD score dial */}
          <g transform="translate(356, 120)" className="flip-svg-spin-slow">
            <circle cx="0" cy="0" r="38" stroke={primary} strokeWidth="2" strokeDasharray="16 8" />
            <circle cx="0" cy="0" r="26" stroke={secondary} strokeWidth="2" strokeDasharray="10 6" />
            <polygon points="0,-14 4,-4 14,-4 6,3 9,13 0,7 -9,13 -6,3 -14,-4 -4,-4" fill={accent} opacity="0.55" />
          </g>
        </g>
      );

    case 'y6-u4': // Introduction to Spreadsheets — Formula Grid, =SUM & Rising Chart Bars
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left spreadsheet cell grid */}
          <g transform="translate(18, 44)" className="flip-svg-float-a">
            <rect x="0" y="0" width="84" height="104" rx="6" stroke={primary} strokeWidth="2" />
            <path d="M 0 26 H 84 M 0 52 H 84 M 0 78 H 84 M 28 0 V 104 M 56 0 V 104" stroke={primary} strokeWidth="1.4" opacity="0.7" />
            <rect x="28" y="26" width="28" height="26" fill={primary} fillOpacity="0.24" stroke={secondary} strokeWidth="2.2" />
            <text x="8" y="18" fill={primary} fontSize="11" fontWeight="800" fontFamily="monospace">=SUM</text>
          </g>
          {/* Right ascending analytical bar chart + trendline */}
          <g transform="translate(316, 68)" className="flip-svg-float-b">
            <path d="M 0 112 H 86" stroke={primary} strokeWidth="2" />
            <rect x="6" y="76" width="14" height="36" rx="3" fill={primary} opacity="0.35" stroke={primary} strokeWidth="1.6" />
            <rect x="26" y="54" width="14" height="58" rx="3" fill={secondary} opacity="0.35" stroke={secondary} strokeWidth="1.6" />
            <rect x="46" y="34" width="14" height="78" rx="3" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.6" />
            <rect x="66" y="14" width="14" height="98" rx="3" fill={primary} opacity="0.45" stroke={primary} strokeWidth="1.8" />
            <path d="M 12 68 L 33 46 L 53 26 L 73 6" stroke={secondary} strokeWidth="2.2" strokeDasharray="5 5" className="flip-svg-dash" />
          </g>
        </g>
      );

    case 'y6-u5': // 3D Modelling (Tinkercad) — Isometric Workplane, Wireframe Cube & X/Y/Z Triad
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Right floating isometric 3D cube */}
          <g transform="translate(352, 114)" className="flip-svg-float-a">
            <polygon points="0,-42 38,-20 0,2 -38,-20" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.14" />
            <polygon points="-38,-20 0,2 0,44 -38,22" stroke={primary} strokeWidth="2.2" fill={secondary} fillOpacity="0.1" />
            <polygon points="38,-20 0,2 0,44 38,22" stroke={primary} strokeWidth="2.2" fill={accent} fillOpacity="0.12" />
            <path d="M 0 -42 V 2 M -38 22 L 0 0 L 38 22" stroke={secondary} strokeWidth="1.2" strokeDasharray="4 4" />
          </g>
          {/* Left isometric workplane & X/Y/Z axis triad */}
          <g transform="translate(58, 128)" className="flip-svg-float-b">
            <polygon points="0,-24 44,0 0,24 -44,0" stroke={primary} strokeWidth="1.8" strokeDasharray="5 4" />
            <path d="M 0 0 V -44 M 0 0 L 36 20 M 0 0 L -36 20" stroke={gradRef} strokeWidth="2.4" />
            <circle cx="0" cy="-44" r="3.5" fill={primary} />
            <circle cx="36" cy="20" r="3.5" fill={secondary} />
            <circle cx="-36" cy="20" r="3.5" fill={accent} />
          </g>
        </g>
      );

    case 'y6-u6': // Sensing Movement (micro:bit) — 5×5 LED Dot Matrix & Compass/Tilt Arcs
    default:
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left 5x5 micro:bit LED Matrix */}
          <g transform="translate(24, 62)" className="flip-svg-float-a">
            <rect x="-8" y="-8" width="84" height="84" rx="12" stroke={primary} strokeWidth="2.2" fill={primary} fillOpacity="0.07" />
            {[0, 1, 2, 3, 4].map((r) =>
              [0, 1, 2, 3, 4].map((c) => {
                // Heart / diamond constellation pattern lit brighter
                const lit =
                  (r === 1 && (c === 1 || c === 3)) ||
                  (r === 2 && (c === 0 || c === 2 || c === 4)) ||
                  (r === 3 && (c === 1 || c === 3)) ||
                  (r === 4 && c === 2);
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={c * 14 + 2}
                    y={r * 14 + 2}
                    width="8"
                    height="8"
                    rx="2"
                    fill={lit ? primary : secondary}
                    opacity={lit ? 0.85 : 0.2}
                    className={lit ? 'flip-svg-breathe' : undefined}
                  />
                );
              })
            )}
          </g>
          {/* Right compass & accelerometer tilt rings */}
          <g transform="translate(356, 120)" className="flip-svg-spin-slow">
            <circle cx="0" cy="0" r="38" stroke={primary} strokeWidth="2" strokeDasharray="8 6" />
            <polygon points="0,-28 7,0 0,28 -7,0" stroke={secondary} strokeWidth="2" fill={primary} fillOpacity="0.2" />
            <circle cx="0" cy="0" r="4.5" fill={accent} />
          </g>
        </g>
      );
  }
}
