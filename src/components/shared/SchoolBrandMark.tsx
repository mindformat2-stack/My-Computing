import {
  HOUSE_STYLE_TOKENS,
  MASTER_BRAND_STUDIO_URL,
  TARGET_WEBSITE_URL,
} from '../../data/brandStudioLinks';
import {
  HOUSE_STYLE_CRESTS,
  HOUSE_STYLE_ICONS,
  HOUSE_STYLE_LOGOS,
  type HouseStyleIconId,
} from '../../data/houseStyleAssets';

export const STRAND_PALETTE = {
  systems: {
    name: HOUSE_STYLE_TOKENS.strands.networks.label,
    signalName: HOUSE_STYLE_TOKENS.strands.networks.signalName,
    hex: HOUSE_STYLE_TOKENS.strands.networks.hex,
  },
  media: {
    name: HOUSE_STYLE_TOKENS.strands.media.label,
    signalName: HOUSE_STYLE_TOKENS.strands.media.signalName,
    hex: HOUSE_STYLE_TOKENS.strands.media.hex,
  },
  programming: {
    name: HOUSE_STYLE_TOKENS.strands.programming.label,
    signalName: HOUSE_STYLE_TOKENS.strands.programming.signalName,
    hex: HOUSE_STYLE_TOKENS.strands.programming.hex,
  },
  data: {
    name: HOUSE_STYLE_TOKENS.strands.data.label,
    signalName: HOUSE_STYLE_TOKENS.strands.data.signalName,
    hex: HOUSE_STYLE_TOKENS.strands.data.hex,
  },
} as const;

export const SCHOOL_INFO = {
  schoolName: 'Newton International School West Bay',
  shortSchoolName: 'Newton International School West Bay',
  teacherName: 'Mr. Mohammed Omar',
  teacherRole: 'Computing Teacher',
  subject: 'Computing',
  platformName: 'MyComputing',
  tagline: 'Think · Code · Create',
  logoUrl: HOUSE_STYLE_LOGOS.emblem,
  stackedLogoUrl: HOUSE_STYLE_LOGOS.stacked,
  schoolCrestUrl: HOUSE_STYLE_CRESTS.nisWestBay,
  newtonGroupCrestUrl: HOUSE_STYLE_CRESTS.newtonGroup,
  websiteUrl: TARGET_WEBSITE_URL,
  brandGuideUrl: MASTER_BRAND_STUDIO_URL,
} as const;

/**
 * Slim Four-Strand Bar: 4 equal rounded segments in the exact Daylight Atelier strand accents.
 */
interface FourStrandBarProps {
  className?: string;
  heightClass?: string;
}

export function FourStrandBar({
  className = 'w-28',
  heightClass = 'h-[3px]',
}: FourStrandBarProps) {
  return (
    <div
      aria-hidden="true"
      className={`grid grid-cols-4 gap-1 ${className}`}
    >
      <span className={`${heightClass} rounded-full bg-strand-systems`} />
      <span className={`${heightClass} rounded-full bg-strand-media`} />
      <span className={`${heightClass} rounded-full bg-strand-programming`} />
      <span className={`${heightClass} rounded-full bg-strand-data`} />
    </div>
  );
}

/**
 * Official MyComputing Logo:
 * - variant="emblem" uses the standalone transparent Logic Prism Emblem PNG (sharp at compact/header sizes)
 * - variant="stacked" uses the full 4096px transparent Stacked Identity Lockup PNG
 * Both render untouched via object-contain with zero cropping, borders, or shape distortion.
 */
interface LogicPrismLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  variant?: 'emblem' | 'stacked';
  className?: string;
}

const PRISM_SIZE_MAP = {
  xs: 'h-9 w-9',
  sm: 'h-11 w-11',
  md: 'h-14 w-14',
  lg: 'h-20 w-20',
  xl: 'h-32 w-32',
  hero: 'h-48 w-48 sm:h-56 sm:w-56',
} as const;

export function LogicPrismLogo({
  size = 'sm',
  variant = 'emblem',
  className = '',
}: LogicPrismLogoProps) {
  const src = variant === 'stacked' ? SCHOOL_INFO.stackedLogoUrl : SCHOOL_INFO.logoUrl;
  return (
    <img
      src={src}
      alt={`${SCHOOL_INFO.platformName} — ${SCHOOL_INFO.tagline} (${SCHOOL_INFO.schoolName})`}
      className={`shrink-0 object-contain select-none ${PRISM_SIZE_MAP[size]} ${className}`}
      draggable={false}
    />
  );
}

/**
 * Official 28-Symbol House-Style SVG Icon renderer (preserves original SVG geometry as-is).
 */
interface HouseStyleIconProps {
  id: HouseStyleIconId;
  alt?: string;
  className?: string;
}

export function HouseStyleIcon({ id, alt = '', className = 'h-5 w-5' }: HouseStyleIconProps) {
  return (
    <img
      src={HOUSE_STYLE_ICONS[id]}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      className={`shrink-0 object-contain select-none ${className}`}
      draggable={false}
    />
  );
}

/**
 * Educator Attribution Lockup:
 * Slim Four-Strand Bar above italic Cormorant Garamond "Mr. Mohammed Omar" · Computing Teacher
 */
interface EducatorAttributionProps {
  teacherName?: string;
  roleTitle?: string;
  compact?: boolean;
  className?: string;
}

export function EducatorAttribution({
  teacherName = SCHOOL_INFO.teacherName,
  roleTitle = SCHOOL_INFO.teacherRole,
  compact = false,
  className = '',
}: EducatorAttributionProps) {
  return (
    <div className={`inline-flex max-w-full min-w-0 flex-col ${compact ? 'gap-1' : 'gap-1.5'} ${className}`}>
      <FourStrandBar className={compact ? 'w-20' : 'w-28'} heightClass={compact ? 'h-[2.5px]' : 'h-[3px]'} />
      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0 max-w-full leading-snug">
        <span
          className={`font-editorial italic font-semibold text-ink-primary dark:text-slate-100 break-words ${
            compact ? 'text-[15px]' : 'text-[19px]'
          }`}
        >
          {teacherName}
        </span>
        <span className="text-ink-secondary/50 dark:text-slate-400 shrink-0" aria-hidden="true">
          ·
        </span>
        <span
          className={`font-sans font-medium text-ink-secondary dark:text-slate-300 break-words ${
            compact ? 'text-xs' : 'text-xs'
          }`}
        >
          {roleTitle}
        </span>
      </div>
    </div>
  );
}

interface SchoolBrandMarkProps {
  compact?: boolean;
  subtitle?: string;
  showTagline?: boolean;
  emblemOnlyBelowSm?: boolean;
  hideSubtitleBelowSm?: boolean;
  href?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

export function SchoolBrandMark({
  compact = false,
  subtitle,
  showTagline = true,
  emblemOnlyBelowSm = false,
  hideSubtitleBelowSm = false,
  href,
  onClick,
  ariaLabel,
}: SchoolBrandMarkProps) {
  const isInteractive = Boolean(href || onClick);
  const content = (
    <>
      <LogicPrismLogo
        variant="emblem"
        size={compact ? 'sm' : 'md'}
        className={compact ? 'h-9 w-9 sm:h-10 sm:w-10' : 'h-12 w-12 sm:h-14 sm:w-14'}
      />
      <div className={`min-w-0 ${emblemOnlyBelowSm ? 'hidden sm:block' : ''}`}>
        <div className="flex items-baseline gap-2 whitespace-nowrap leading-tight">
          <span className="font-display text-[15px] sm:text-[17px] font-extrabold tracking-tight text-ink-primary group-hover:text-strand-systems transition-colors">
            {SCHOOL_INFO.platformName}
          </span>
          {showTagline && (
            <>
              <span className="hidden sm:inline text-ink-secondary/45" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline font-mono text-xs font-medium tracking-wide text-ink-secondary">
                {SCHOOL_INFO.tagline}
              </span>
            </>
          )}
        </div>
        {(subtitle ?? SCHOOL_INFO.schoolName) !== '' && (
          <div
            className={`text-xs font-medium text-ink-secondary truncate leading-tight tracking-[-0.01em] ${
              hideSubtitleBelowSm ? 'hidden sm:block' : ''
            }`}
          >
            {subtitle ?? SCHOOL_INFO.schoolName}
          </div>
        )}
      </div>
    </>
  );

  if (isInteractive) {
    return (
      <a
        href={href ?? '#/'}
        onClick={(e) => {
          if (onClick) {
            e.preventDefault();
            onClick();
          }
        }}
        aria-label={ariaLabel ?? `${SCHOOL_INFO.platformName} — Go to Home`}
        title="Go to Home"
        className="group inline-flex items-center gap-2 sm:gap-2.5 min-w-0 max-w-full rounded-xl py-0.5 pr-1 text-left transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/50 cursor-pointer"
      >
        {content}
      </a>
    );
  }

  return (
    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 max-w-full">
      {content}
    </div>
  );
}
