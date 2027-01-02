import type { ComponentType } from 'react';
import type { CharacterId } from '../characterMeta';
import type { CharacterSvgProps } from './svgShared';
import { AiStudyCoachSvg } from './AiStudyCoachSvg';
import { AstroHawkSvg } from './AstroHawkSvg';
import { BitBotSvg } from './BitBotSvg';
import { BugBusterTurretSvg } from './BugBusterTurretSvg';
import { ByteFoxSvg } from './ByteFoxSvg';
import { DataPandaSvg } from './DataPandaSvg';
import { GearBotSvg } from './GearBotSvg';
import { MazeRoverSvg } from './MazeRoverSvg';
import { NovaCoderSvg } from './NovaCoderSvg';
import { OwlbertSvg } from './OwlbertSvg';
import { PixelinaSvg } from './PixelinaSvg';
import { SketchFoxSvg } from './SketchFoxSvg';
import { SkyDashHeroSvg } from './SkyDashHeroSvg';
import { SparkyChipSvg } from './SparkyChipSvg';

export type { CharacterSvgProps } from './svgShared';
export { HOUSE_PALETTE, MoodOverlay } from './svgShared';

export {
  BitBotSvg,
  ByteFoxSvg,
  DataPandaSvg,
  PixelinaSvg,
  NovaCoderSvg,
  GearBotSvg,
  AstroHawkSvg,
  SparkyChipSvg,
  OwlbertSvg,
  SketchFoxSvg,
  BugBusterTurretSvg,
  MazeRoverSvg,
  SkyDashHeroSvg,
  AiStudyCoachSvg,
};

export const CHARACTER_SVG_COMPONENTS: Record<CharacterId, ComponentType<CharacterSvgProps>> = {
  bitbot: BitBotSvg,
  bytefox: ByteFoxSvg,
  datapanda: DataPandaSvg,
  pixelina: PixelinaSvg,
  novacoder: NovaCoderSvg,
  gearbot: GearBotSvg,
  astrohawk: AstroHawkSvg,
  sparkychip: SparkyChipSvg,
  owlbert: OwlbertSvg,
  sketchfox: SketchFoxSvg,
  'bug-buster-turret': BugBusterTurretSvg,
  'maze-rover': MazeRoverSvg,
  'sky-dash-hero': SkyDashHeroSvg,
  'ai-study-coach': AiStudyCoachSvg,
};
