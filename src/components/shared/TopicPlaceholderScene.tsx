import { useEffect, useState, type ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import type { Lesson, Unit, YearGroup } from '../../types/afl';
import type { CanonicalStrand } from '../../utils/awardsAndLabHelpers';
import { resolveUnitSimulator } from '../../utils/lessonMaterialResolver';
import { FourStrandBar, LogicPrismLogo } from './SchoolBrandMark';

import networksLowerImg from '../../assets/images/ks2_networks_lower_3d_1798081826120.jpg';
import networksUpperImg from '../../assets/images/ks2_networks_upper_3d_1798081830130.jpg';
import programmingLowerImg from '../../assets/images/ks2_programming_lower_3d_1798081826334.jpg';
import programmingUpperImg from '../../assets/images/ks2_programming_upper_3d_1798081830133.jpg';
import mediaStudioImg from '../../assets/images/ks2_media_studio_3d_1798081827125.jpg';
import dataDiscoveryImg from '../../assets/images/ks2_data_discovery_3d_1798081829228.jpg';

interface TopicPlaceholderSceneProps {
  unit?: Unit | null;
  lesson?: Lesson | null;
  yearGroup?: YearGroup;
  variant?: 'placeholder' | 'banner-accent' | 'cameo';
  title?: string;
  subtitle?: string;
  badge?: string;
  reducedMotion?: boolean;
  children?: ReactNode;
  className?: string;
}

interface StrandVisualSpec {
  strand: CanonicalStrand;
  primary: string;
  secondary: string;
  glowRgba: string;
  frostTint: string;
  fallbackGradient: string;
  borderClass: string;
  frameClass: string;
  accentTextClass: string;
  youngCharacterName: string;
  olderCharacterName: string;
  youngImage: string;
  olderImage: string;
  youngAlt: string;
  olderAlt: string;
  topicTag: string;
}

const STRAND_SPECS: Record<CanonicalStrand, StrandVisualSpec> = {
  'Computing Systems & Networks': {
    strand: 'Computing Systems & Networks',
    primary: '#2554D4',
    secondary: '#60A5FA',
    glowRgba: 'rgba(37, 84, 212, 0.22)',
    frostTint: 'from-strand-systems-tint/95 via-white/95 to-canvas dark:from-blue-950/90 dark:via-slate-900/95 dark:to-slate-950',
    fallbackGradient: 'from-strand-systems-deep via-strand-systems to-blue-400',
    borderClass: 'border-strand-systems',
    frameClass: 'house-placeholder-cobalt',
    accentTextClass: 'text-strand-systems-deep dark:text-blue-300',
    youngCharacterName: 'Pip the Packet Pal',
    olderCharacterName: 'Scout-09 Net Explorer',
    youngImage: networksLowerImg,
    olderImage: networksUpperImg,
    youngAlt: 'Pip the Packet Pal robot beside golden data envelopes in a bright computing classroom',
    olderAlt: 'Scout-09 Net Explorer inspecting connected network pathways in a bright computing room',
    topicTag: 'Networks & Packets',
  },
  'Creating Media': {
    strand: 'Creating Media',
    primary: '#E04E32',
    secondary: '#F59E0B',
    glowRgba: 'rgba(224, 78, 50, 0.2)',
    frostTint: 'from-strand-media-tint/95 via-white/95 to-canvas dark:from-red-950/90 dark:via-slate-900/95 dark:to-slate-950',
    fallbackGradient: 'from-strand-media-deep via-strand-media to-house-gold',
    borderClass: 'border-strand-media',
    frameClass: 'house-placeholder-vermilion',
    accentTextClass: 'text-strand-media-deep dark:text-red-300',
    youngCharacterName: 'Milo the Studio Sprite',
    olderCharacterName: 'Vex the Pixel Director',
    youngImage: mediaStudioImg,
    olderImage: mediaStudioImg,
    youngAlt: 'Milo the Studio Sprite working beside a glass colour prism in a bright media classroom',
    olderAlt: 'Vex the Pixel Director arranging media layers and colour frames in a bright studio',
    topicTag: 'Digital Media Studio',
  },
  Programming: {
    strand: 'Programming',
    primary: '#0F8B6D',
    secondary: '#34D399',
    glowRgba: 'rgba(15, 139, 109, 0.2)',
    frostTint: 'from-strand-programming-tint/95 via-white/95 to-canvas dark:from-emerald-950/90 dark:via-slate-900/95 dark:to-slate-950',
    fallbackGradient: 'from-strand-programming-deep via-strand-programming to-emerald-400',
    borderClass: 'border-strand-programming',
    frameClass: 'house-placeholder-emerald',
    accentTextClass: 'text-strand-programming-deep dark:text-emerald-300',
    youngCharacterName: 'Toby the Coding Turtle',
    olderCharacterName: 'Byte-6 Logic Ranger',
    youngImage: programmingLowerImg,
    olderImage: programmingUpperImg,
    youngAlt: 'Toby the Coding Turtle gliding beside colourful coding blocks in a bright classroom',
    olderAlt: 'Byte-6 Logic Ranger arranging step-by-step code blocks in a bright computing room',
    topicTag: 'Coding & Algorithms',
  },
  'Data & Information': {
    strand: 'Data & Information',
    primary: '#F59E0B',
    secondary: '#2554D4',
    glowRgba: 'rgba(245, 158, 11, 0.22)',
    frostTint: 'from-strand-data-tint/95 via-white/95 to-canvas dark:from-amber-950/90 dark:via-slate-900/95 dark:to-slate-950',
    fallbackGradient: 'from-strand-data-deep via-strand-data to-house-gold',
    borderClass: 'border-strand-data',
    frameClass: 'house-placeholder-marigold',
    accentTextClass: 'text-strand-data-deep dark:text-amber-300',
    youngCharacterName: 'Pippa the Data Explorer',
    olderCharacterName: 'Nova the Data Analyst',
    youngImage: dataDiscoveryImg,
    olderImage: dataDiscoveryImg,
    youngAlt: 'Pippa the Data Explorer standing beside colourful bar charts in a bright classroom',
    olderAlt: 'Nova the Data Analyst checking bar charts and data tables in a bright computing room',
    topicTag: 'Data & Discovery',
  },
};

function isUpperKs2(yearGroup?: YearGroup): boolean {
  return yearGroup === 'Year 5' || yearGroup === 'Year 6';
}

/**
 * Crystalline frosted-glass corner filigree & subtle volumetric shimmer.
 * Strictly pointer-events-none and hidden automatically in High Contrast mode.
 */
function FrostCornerFiligree({
  spec,
  animate,
}: {
  spec: StrandVisualSpec;
  animate: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="topic-frost-fx pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      {/* Top-right crystalline frost corner */}
      <svg
        viewBox="0 0 180 120"
        className={`absolute -top-1 -right-1 h-24 w-36 opacity-80 ${
          animate ? 'topic-frost-edge' : ''
        }`}
        fill="none"
      >
        <path
          d="M180 0 L132 18 L154 44 L112 52 M156 0 L144 30 M180 34 L148 38 L164 68 M180 62 L156 54"
          stroke={spec.primary}
          strokeOpacity="0.32"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M180 8 L142 22 L160 40 L128 46"
          stroke={spec.secondary}
          strokeOpacity="0.48"
          strokeWidth="1.15"
          strokeDasharray="3 3"
        />
        <circle cx="132" cy="18" r="2.6" fill={spec.primary} fillOpacity="0.42" />
        <circle cx="112" cy="52" r="2.2" fill={spec.secondary} fillOpacity="0.58" />
        <circle cx="164" cy="68" r="2.2" fill="#D98A16" fillOpacity="0.55" />
      </svg>

      {/* Bottom-left crystalline branch */}
      <svg
        viewBox="0 0 180 90"
        className={`absolute -bottom-1 -left-1 h-20 w-36 opacity-70 ${
          animate ? 'topic-frost-edge' : ''
        }`}
        fill="none"
      >
        <path
          d="M0 90 L46 72 L28 48 L68 42 M26 90 L38 62 M0 56 L30 56 L18 28"
          stroke={spec.primary}
          strokeOpacity="0.26"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="46" cy="72" r="2.4" fill={spec.secondary} fillOpacity="0.5" />
        <circle cx="68" cy="42" r="2" fill="#D98A16" fillOpacity="0.5" />
      </svg>

      {/* Diagonal crystalline frost shimmer sweep */}
      {animate && (
        <div
          className="topic-frost-shimmer absolute inset-y-0 left-0 w-1/3"
          style={{
            background: `linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.62) 48%, ${spec.glowRgba} 54%, transparent 100%)`,
          }}
        />
      )}

      {/* Subtle twinkling crystal sparkles */}
      <span
        className={`absolute top-4 right-16 h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.75)] ${
          animate ? 'topic-sparkle-twinkle' : ''
        }`}
      />
      <span
        className={`absolute bottom-5 left-14 h-1.5 w-1.5 rounded-full ${
          animate ? 'topic-sparkle-twinkle' : ''
        }`}
        style={{ backgroundColor: spec.secondary, animationDelay: '0.7s' }}
      />
    </div>
  );
}

/**
 * High-Definition 3D Cinematic Character Stage.
 * Renders the 8K 3D Daylight Atelier character picture with slow Ken Burns cinema
 * drift, volumetric crystalline prism light sweep, floating bokeh motes, and a
 * zero-broken-image fallback.
 */
function Cinematic3DStage({
  spec,
  upperKs2,
  animate,
  compact = false,
  lessonLabel,
}: {
  spec: StrandVisualSpec;
  upperKs2: boolean;
  animate: boolean;
  compact?: boolean;
  lessonLabel?: string;
}) {
  const imageSrc = upperKs2 ? spec.olderImage : spec.youngImage;
  const imageAlt = upperKs2 ? spec.olderAlt : spec.youngAlt;
  const characterName = upperKs2 ? spec.olderCharacterName : spec.youngCharacterName;
  const ageStageLabel = upperKs2 ? 'Years 5–6' : 'Years 3–4';

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

  return (
    <div
      className={`liquid-glass group relative w-full overflow-hidden border-2 bg-canvas ${
        compact
          ? 'aspect-video rounded-xl shadow-[0_4px_16px_rgba(17,24,39,0.10)]'
          : 'max-w-lg mx-auto aspect-video rounded-2xl shadow-[0_14px_34px_rgba(17,24,39,0.13)]'
      }`}
      style={{ borderColor: spec.primary }}
    >
      {!imgFailed ? (
        <img
          src={imageSrc}
          alt={imageAlt}
          referrerPolicy="no-referrer"
          loading={compact ? 'lazy' : 'eager'}
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover object-center select-none ${
            animate ? 'topic-cinema-kenburns' : ''
          }`}
        />
      ) : (
        <div
          className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br text-white p-4 ${spec.fallbackGradient}`}
        >
          <Sparkles className="h-7 w-7 opacity-90" />
          <span className="font-display text-sm font-extrabold tracking-tight">
            {characterName}
          </span>
        </div>
      )}

      {/* Subtle crystalline glass inner rim highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/55"
      />

      {/* Volumetric diagonal prism light sweep across the 3D scene */}
      {animate && (
        <div
          aria-hidden="true"
          className="topic-frost-fx topic-cinema-prism-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.34) 48%, rgba(253,224,71,0.16) 56%, transparent 100%)',
          }}
        />
      )}

      {/* Floating golden & strand-tinted cinematic bokeh motes */}
      {animate && (
        <div
          aria-hidden="true"
          className="topic-frost-fx pointer-events-none absolute inset-0 overflow-hidden"
        >
          <span
            className="topic-mote-float absolute bottom-7 left-[14%] h-2 w-2 rounded-full bg-amber-200/90 shadow-[0_0_10px_rgba(253,224,71,0.9)]"
            style={{ animationDelay: '0s', animationDuration: '5.4s' }}
          />
          <span
            className="topic-mote-float absolute bottom-9 left-[46%] h-1.5 w-1.5 rounded-full bg-white/90 shadow-[0_0_8px_rgba(255,255,255,0.9)]"
            style={{ animationDelay: '1.6s', animationDuration: '6.2s' }}
          />
          <span
            className="topic-mote-float absolute bottom-6 right-[18%] h-2 w-2 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.85)]"
            style={{
              backgroundColor: spec.secondary,
              animationDelay: '2.8s',
              animationDuration: '5.9s',
            }}
          />
        </div>
      )}

      {/* Readable dark-bottom gradient scrim for high-contrast character caption */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-primary/85 via-ink-primary/35 to-transparent ${
          compact ? 'px-2.5 pt-6 pb-2' : 'px-4 pt-9 pb-3'
        }`}
      >
        <div className="flex items-end justify-between gap-2 text-left">
          <div className="min-w-0">
            <p
              className={`font-display font-extrabold text-white drop-shadow-xs truncate ${
                compact ? 'text-xs leading-tight' : 'text-xs sm:text-sm leading-tight'
              }`}
            >
              {characterName}
            </p>
            <p
              className={`font-sans font-medium text-white/90 truncate ${
                compact ? 'text-xs leading-tight' : 'text-xs leading-snug'
              }`}
            >
              {lessonLabel || `${spec.topicTag} · ${ageStageLabel}`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TopicPlaceholderScene({
  unit,
  lesson,
  yearGroup,
  variant = 'placeholder',
  title,
  subtitle,
  badge,
  reducedMotion = false,
  children,
  className = '',
}: TopicPlaceholderSceneProps) {
  const effectiveYear = yearGroup ?? unit?.yearGroup ?? 'Year 5';
  const resolvedStrand: CanonicalStrand = unit
    ? resolveUnitSimulator(unit, lesson).strand
    : 'Computing Systems & Networks';
  const spec = STRAND_SPECS[resolvedStrand];
  const upperKs2 = isUpperKs2(effectiveYear);
  const animate = !reducedMotion;

  if (variant === 'banner-accent') {
    return <FrostCornerFiligree spec={spec} animate={animate} />;
  }

  if (variant === 'cameo') {
    return (
      <div className={className}>
        <Cinematic3DStage
          spec={spec}
          upperKs2={upperKs2}
          animate={animate}
          compact
          lessonLabel={
            lesson
              ? `Lesson ${lesson.lessonNumber} · ${spec.topicTag}`
              : `${effectiveYear} · ${spec.topicTag}`
          }
        />
      </div>
    );
  }

  const metaHeadline = badge || `${effectiveYear} · ${spec.topicTag}`;

  return (
    <section
      className={`house-placeholder-frame liquid-glass-pro ${spec.frameClass} relative overflow-hidden p-5 sm:p-8 text-center ${className}`}
    >
      <FrostCornerFiligree spec={spec} animate={animate} />

      <div className="relative z-10 flex flex-col items-center gap-4">
        <FourStrandBar className="w-28" heightClass="h-[3.5px]" />

        {/* Official House-Style metadata lockup with MyComputing logo emblem */}
        <div
          className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-xs font-bold ${spec.accentTextClass}`}
        >
          <LogicPrismLogo variant="emblem" size="xs" className="h-6 w-6" />
          <span>{metaHeadline}</span>
          {unit && (
            <>
              <span aria-hidden="true" className="text-ink-secondary/50">
                ·
              </span>
              <span className="font-sans font-bold normal-case tracking-normal text-ink-secondary">
                {unit.title}
              </span>
            </>
          )}
        </div>

        {/* High-Definition 3D Cinematic Character Stage */}
        <Cinematic3DStage
          spec={spec}
          upperKs2={upperKs2}
          animate={animate}
          lessonLabel={
            lesson
              ? `Lesson ${lesson.lessonNumber} · ${upperKs2 ? 'Years 5–6' : 'Years 3–4'}`
              : undefined
          }
        />

        <div className="space-y-1.5 max-w-lg">
          <h2 className="font-display text-lg sm:text-2xl font-extrabold text-ink-primary text-balance">
            {title ||
              (lesson
                ? `Getting Lesson ${lesson.lessonNumber} ready: ${lesson.title}`
                : 'Getting your lesson ready…')}
          </h2>
          {subtitle && (
            <p className="font-sans text-sm font-medium leading-relaxed text-ink-secondary">
              {subtitle}
            </p>
          )}
        </div>

        {children && <div className="pt-1 flex flex-wrap justify-center gap-2">{children}</div>}
      </div>
    </section>
  );
}

