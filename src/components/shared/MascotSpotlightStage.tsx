import { useState } from 'react';
import avatarBitBot from '../../assets/images/avatar_bitbot_1797232369929.jpg';
import avatarByteFox from '../../assets/images/avatar_bytefox_1797232371227.jpg';
import avatarDataPanda from '../../assets/images/avatar_datapanda_1797232374650.jpg';
import avatarDigitalArtist from '../../assets/images/avatar_digital_artist_1796911187776.jpg';
import avatarNovaCoder from '../../assets/images/avatar_novacoder_1797232374255.jpg';
import avatarPixelina from '../../assets/images/avatar_pixelina_1797232371278.jpg';
import avatarRobotInventor from '../../assets/images/avatar_robot_inventor_1796911188913.jpg';
import avatarSpaceExplorer from '../../assets/images/avatar_space_explorer_1796911186067.jpg';
import avatarSparkyChip from '../../assets/images/avatar_sparkychip_1797232373307.jpg';
import avatarYoungCoder from '../../assets/images/avatar_young_coder_1796911186634.jpg';

/**
 * Approved 3D companion presets mapped to bespoke artwork so zero mascot slots
 * fall back to plain initials. Legacy retired IDs resolve seamlessly here.
 */
const MASCOT_ARTWORK: Record<string, { src: string; name: string; role: string; accent: string }> = {
  'tech-bitbot': {
    src: avatarBitBot,
    name: 'BitBot',
    role: 'Logic Companion',
    accent: 'from-blue-600/35 via-blue-500/20 to-amber-400/25',
  },
  'tech-bytefox': {
    src: avatarByteFox,
    name: 'ByteFox',
    role: 'Code Scout',
    accent: 'from-orange-500/30 via-amber-400/20 to-blue-500/20',
  },
  'tech-datapanda': {
    src: avatarDataPanda,
    name: 'DataPanda',
    role: 'Data Analyst',
    accent: 'from-emerald-500/30 via-emerald-400/20 to-blue-500/20',
  },
  'tech-pixelina': {
    src: avatarPixelina,
    name: 'Pixelina',
    role: 'Digital Artist',
    accent: 'from-amber-400/35 via-orange-400/20 to-blue-500/20',
  },
  'tech-novacoder': {
    src: avatarNovaCoder,
    name: 'NovaCoder',
    role: 'Systems Explorer',
    accent: 'from-blue-700/35 via-blue-500/20 to-amber-400/25',
  },
  'tech-sparkychip': {
    src: avatarSparkyChip,
    name: 'SparkyChip',
    role: 'Circuit Guide',
    accent: 'from-amber-500/35 via-yellow-400/20 to-blue-600/20',
  },
  'robot-inventor': {
    src: avatarRobotInventor,
    name: 'GearBot',
    role: 'Hardware Inventor',
    accent: 'from-blue-700/35 via-blue-400/20 to-amber-400/25',
  },
  'digital-artist': {
    src: avatarDigitalArtist,
    name: 'SketchFox',
    role: 'Media Creator',
    accent: 'from-red-500/30 via-orange-400/20 to-amber-300/25',
  },
  'space-explorer': {
    src: avatarSpaceExplorer,
    name: 'Sky Dash Hero',
    role: 'Network Ranger',
    accent: 'from-blue-600/35 via-blue-400/20 to-amber-400/25',
  },
  'young-coder': {
    src: avatarYoungCoder,
    name: 'AI Study Coach',
    role: 'Study Mentor',
    accent: 'from-emerald-600/30 via-blue-500/20 to-amber-400/20',
  },
};

const LEGACY_MASCOT_REDIRECTS: Record<string, string> = {
  gearbot: 'robot-inventor',
  sketchfox: 'digital-artist',
  'bug-buster': 'tech-bitbot',
  'maze-rover': 'robot-inventor',
  'sky-dash': 'space-explorer',
  'study-coach': 'young-coder',
  'tech-novacode': 'tech-novacoder',
};

export function resolveMascotPresetId(rawId?: string | null): string {
  const key = (rawId ?? '').trim().toLowerCase();
  if (key && MASCOT_ARTWORK[key]) return key;
  if (key && LEGACY_MASCOT_REDIRECTS[key]) return LEGACY_MASCOT_REDIRECTS[key];
  // Gracefully map any retired legacy IDs without storing retired names
  if (key.includes('owl') || key.includes('hawk') || key.includes('bird') || key.includes('falcon')) {
    return 'tech-novacoder';
  }
  return 'tech-bitbot';
}

export interface MascotSpotlightStageProps {
  mascotId?: string;
  label?: string;
  caption?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showBadge?: boolean;
  className?: string;
}

const STAGE_SIZE_CLASSES: Record<NonNullable<MascotSpotlightStageProps['size']>, { outer: string; inner: string; halo: string }> = {
  sm: { outer: 'h-14 w-14', inner: 'h-11 w-11', halo: 'inset-0' },
  md: { outer: 'h-20 w-20', inner: 'h-16 w-16', halo: '-inset-1' },
  lg: { outer: 'h-28 w-28', inner: 'h-22 w-22', halo: '-inset-1.5' },
  xl: { outer: 'h-36 w-36', inner: 'h-28 w-28', halo: '-inset-2' },
};

/**
 * Circular frosted-glass spotlight pedestal for MyComputing 3D mascots.
 * Uses Royal Blue (#1E3A8A), Deep Navy (#0F172A), and Warm Gold (#F59E0B) rims
 * with full light/dark mode parity and zero bird/egg artwork.
 */
export function MascotSpotlightStage({
  mascotId,
  label,
  caption,
  size = 'md',
  showBadge = false,
  className = '',
}: MascotSpotlightStageProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedId = resolveMascotPresetId(mascotId);
  const meta = MASCOT_ARTWORK[resolvedId] ?? MASCOT_ARTWORK['tech-bitbot'];
  const fallbackSrc = MASCOT_ARTWORK['tech-bitbot'].src;
  const displayName = label?.trim() || meta.name;
  const sizing = STAGE_SIZE_CLASSES[size];

  return (
    <figure className={`inline-flex flex-col items-center gap-2 ${className}`}>
      <div
        className={`relative flex shrink-0 items-center justify-center rounded-full liquid-glass border-2 border-amber-400/50 dark:border-amber-400/40 bg-white/75 dark:bg-slate-900/75 shadow-[0_12px_28px_-12px_rgba(30,58,138,0.45)] ${sizing.outer}`}
        aria-label={`${displayName} spotlight stage`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full bg-gradient-to-tr ${meta.accent} blur-md opacity-80 dark:opacity-90 ${sizing.halo}`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-1 rounded-full border border-white/80 dark:border-white/15 bg-gradient-to-b from-white/55 via-transparent to-blue-950/15 dark:from-white/10 dark:to-amber-400/10"
        />
        <div
          className={`relative z-10 overflow-hidden rounded-full border border-white/90 dark:border-amber-300/35 bg-slate-100 dark:bg-slate-950 shadow-inner ${sizing.inner}`}
        >
          <img
            src={imgFailed ? fallbackSrc : meta.src}
            alt={`${displayName} — ${meta.role}`}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-center transition-transform duration-300 motion-reduce:transition-none hover:scale-105"
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1/2 h-1.5 w-8 -translate-x-1/2 rounded-full bg-amber-400/60 dark:bg-amber-300/50 blur-[2px]"
        />
      </div>
      {showBadge && (
        <figcaption className="text-center">
          <p className="text-xs font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            {displayName}
          </p>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {caption?.trim() || meta.role}
          </p>
        </figcaption>
      )}
    </figure>
  );
}
