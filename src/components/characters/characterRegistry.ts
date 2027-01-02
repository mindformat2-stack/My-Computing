import type { ComponentType } from 'react';
import avatarBitBot from '../../assets/images/avatar_bitbot_1797232369929.jpg';
import avatarByteFox from '../../assets/images/avatar_bytefox_1797232371227.jpg';
import avatarDataPanda from '../../assets/images/avatar_datapanda_1797232374650.jpg';
import avatarNovaCoder from '../../assets/images/avatar_novacoder_1797232374255.jpg';
import avatarPixelina from '../../assets/images/avatar_pixelina_1797232371278.jpg';
import avatarSparkyChip from '../../assets/images/avatar_sparkychip_1797232373307.jpg';
import bugBusterTurretFigure from '../../assets/images/bug_buster_turret_figure_1797197622516.jpg';
import mazeRoverHeroFigure from '../../assets/images/maze_rover_hero_1797479097346.jpg';
import skyDashHeroFigure from '../../assets/images/sky_dash_hero_figure_1797197622355.jpg';
import {
  CHARACTER_ALIASES,
  CHARACTER_IDS,
  CHARACTER_META,
  getWellnessCharacterId,
  resolveCharacterId,
  type CharacterAssetMode,
  type CharacterId,
  type CharacterMeta,
  type CharacterStrand,
  type MascotMood,
  type MascotSize,
} from './characterMeta';
import { CHARACTER_SVG_COMPONENTS, type CharacterSvgProps } from './svgs';

export {
  CHARACTER_ALIASES,
  CHARACTER_IDS,
  CHARACTER_META,
  getWellnessCharacterId,
  resolveCharacterId,
};
export type {
  CharacterAssetMode,
  CharacterId,
  CharacterMeta,
  CharacterStrand,
  MascotMood,
  MascotSize,
};

export interface CharacterRegistryEntry extends CharacterMeta {
  imageSrc?: string;
  SvgComponent: ComponentType<CharacterSvgProps>;
}

const CHARACTER_IMAGE_MAP: Partial<Record<CharacterId, string>> = {
  bitbot: avatarBitBot,
  bytefox: avatarByteFox,
  datapanda: avatarDataPanda,
  pixelina: avatarPixelina,
  novacoder: avatarNovaCoder,
  sparkychip: avatarSparkyChip,
  'bug-buster-turret': bugBusterTurretFigure,
  'maze-rover': mazeRoverHeroFigure,
  'sky-dash-hero': skyDashHeroFigure,
};

export const CHARACTER_REGISTRY: Record<CharacterId, CharacterRegistryEntry> = Object.fromEntries(
  CHARACTER_IDS.map((id) => [
    id,
    {
      ...CHARACTER_META[id],
      imageSrc: CHARACTER_IMAGE_MAP[id],
      SvgComponent: CHARACTER_SVG_COMPONENTS[id],
    },
  ])
) as Record<CharacterId, CharacterRegistryEntry>;

export function getCharacterEntry(input?: string | null): CharacterRegistryEntry {
  const id = resolveCharacterId(input);
  return CHARACTER_REGISTRY[id];
}
