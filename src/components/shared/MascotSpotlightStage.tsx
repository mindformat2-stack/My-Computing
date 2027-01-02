import {
  MascotAvatar,
  getCharacterEntry,
  resolveCharacterId,
  type CharacterId,
  type MascotMood,
  type MascotSize,
} from '../characters';

/**
 * Resolves any mascot or legacy preset ID to its canonical 14-character ID
 * without mis-redirecting Bug Buster Turret, Maze Rover, Sky Dash Hero,
 * AI Study Coach, Owlbert, or AstroHawk into unrelated presets.
 */
export function resolveMascotPresetId(rawId?: string | null): CharacterId {
  return resolveCharacterId(rawId);
}

export interface MascotSpotlightStageProps {
  mascotId?: string;
  label?: string;
  caption?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  mood?: MascotMood;
  reducedMotion?: boolean;
  showBadge?: boolean;
  className?: string;
}

const STAGE_SIZE_MAP: Record<NonNullable<MascotSpotlightStageProps['size']>, MascotSize> = {
  sm: 'sm',
  md: 'md',
  lg: 'lg',
  xl: 'hero',
};

/**
 * Circular frosted-glass spotlight pedestal for all 14 My Computing characters.
 * Delegates to the unified MascotAvatar registry with Royal Blue (#1E3A8A),
 * Deep Navy (#0F172A), and Warm Gold (#F59E0B) styling and full Light/Dark parity.
 */
export function MascotSpotlightStage({
  mascotId,
  label,
  caption,
  size = 'md',
  mood = 'idle',
  reducedMotion,
  showBadge = false,
  className = '',
}: MascotSpotlightStageProps) {
  const resolvedId = resolveMascotPresetId(mascotId);
  const meta = getCharacterEntry(resolvedId);
  const displayName = label?.trim() || meta.name;
  const avatarSize = STAGE_SIZE_MAP[size];

  return (
    <figure className={`inline-flex flex-col items-center gap-2 ${className}`}>
      <div
        className="rounded-full"
        aria-label={`${displayName} spotlight stage`}
      >
        <MascotAvatar
          characterId={resolvedId}
          size={avatarSize}
          mood={mood}
          reducedMotion={reducedMotion}
          showSpotlight
          ariaLabel={`${displayName} — ${meta.role}`}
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
