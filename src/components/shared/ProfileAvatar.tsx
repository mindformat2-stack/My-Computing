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
import { AVATAR_PRESETS, getInitials } from '../../utils/profileHelpers';

export const ILLUSTRATED_AVATAR_MAP: Record<string, string> = {
  'tech-bitbot': avatarBitBot,
  'tech-pixelina': avatarPixelina,
  'tech-bytefox': avatarByteFox,
  'tech-novacoder': avatarNovaCoder,
  'tech-sparkychip': avatarSparkyChip,
  'tech-datapanda': avatarDataPanda,
  'young-coder': avatarYoungCoder,
  'robot-inventor': avatarRobotInventor,
  'digital-artist': avatarDigitalArtist,
  'space-explorer': avatarSpaceExplorer,
};

interface ProfileAvatarProps {
  name: string;
  avatarDataUrl?: string;
  avatarPresetId?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProfileAvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-xs rounded-lg',
  sm: 'h-9 w-9 text-xs rounded-xl',
  md: 'h-12 w-12 text-sm rounded-xl',
  lg: 'h-20 w-20 text-xl rounded-2xl',
  xl: 'h-28 w-28 text-2xl rounded-2xl',
};

export function ProfileAvatar({
  name,
  avatarDataUrl,
  avatarPresetId,
  size = 'md',
  className = '',
}: ProfileAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const presetImg = avatarPresetId ? ILLUSTRATED_AVATAR_MAP[avatarPresetId] : undefined;
  const candidateSrc = avatarDataUrl || presetImg || '';
  const resolvedSrc = candidateSrc && candidateSrc !== failedSrc ? candidateSrc : '';

  const presetMeta = AVATAR_PRESETS.find((p) => p.id === avatarPresetId);
  const fallbackBg =
    presetMeta && presetMeta.kind === 'monogram'
      ? presetMeta.accentClass
      : 'bg-strand-systems text-white';

  const sizeCls = SIZE_CLASSES[size];

  if (resolvedSrc) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-slate-200 bg-slate-100 shadow-xs ${sizeCls} ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={`${name} profile picture`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(resolvedSrc)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`${name} initials`}
      className={`flex shrink-0 items-center justify-center font-display font-extrabold tracking-tight border border-black/10 shadow-xs select-none ${fallbackBg} ${sizeCls} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
