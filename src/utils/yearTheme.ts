import { HOUSE_BRAND, HOUSE_GEOMETRY, HOUSE_STRANDS } from '../config/houseStyleTheme';
import type { YearGroup } from '../types/afl';

export interface YearThemeConfig {
  dataAttr: 'year-3' | 'year-4' | 'year-5' | 'year-6';
  clubName: string;
  tagline: string;
  welcomeVerb: string;
  eggHeading: string;
  gameHubHeading: string;
  accentHex: string;
  secondaryHex: string;
  bannerBgClass: string;
  cardRadiusClass: string;
  buttonScaleClass: string;
  houseBorderPrimary: 'house-card-red' | 'house-card-yellow' | 'house-card-blue' | 'house-card-green';
  houseBorderSecondary: 'house-card-red' | 'house-card-yellow' | 'house-card-blue' | 'house-card-green';
}

export const YEAR_GROUP_THEMES: Record<YearGroup, YearThemeConfig> = {
  'Year 3': {
    dataAttr: 'year-3',
    clubName: 'Wonder Explorers',
    tagline: 'Tap big buttons, explore Computing wonders, and build your first digital skills!',
    welcomeVerb: 'Ready to explore',
    eggHeading: 'Your Wonder Milestone',
    gameHubHeading: 'Wonder Explorer Games',
    accentHex: HOUSE_STRANDS.media.hex, // #E04E32 Vermilion Spark
    secondaryHex: HOUSE_BRAND.warmGold, // #F59E0B Warm Gold
    bannerBgClass: 'bg-gradient-to-r from-[#E04E32]/10 via-white/80 to-[#F59E0B]/12 dark:from-[#E04E32]/18 dark:via-slate-900/75 dark:to-[#F59E0B]/14',
    cardRadiusClass: HOUSE_GEOMETRY.cardRadiusClass,
    buttonScaleClass: 'min-h-[48px] text-sm font-extrabold rounded-xl',
    houseBorderPrimary: 'house-card-red',
    houseBorderSecondary: 'house-card-yellow',
  },
  'Year 4': {
    dataAttr: 'year-4',
    clubName: 'Quest Adventurers',
    tagline: 'Follow clues, solve coding challenges, and unlock Computing badges!',
    welcomeVerb: 'Ready for your quest',
    eggHeading: 'Adventure Milestone',
    gameHubHeading: 'Adventure Quest Games',
    accentHex: HOUSE_BRAND.warmGold, // #F59E0B Warm Gold
    secondaryHex: HOUSE_BRAND.royalBlue, // #1E3A8A Royal Blue
    bannerBgClass: 'bg-gradient-to-r from-[#F59E0B]/12 via-white/80 to-[#1E3A8A]/10 dark:from-[#F59E0B]/16 dark:via-slate-900/75 dark:to-[#1E3A8A]/24',
    cardRadiusClass: HOUSE_GEOMETRY.cardRadiusClass,
    buttonScaleClass: 'min-h-[48px] text-sm font-extrabold rounded-xl',
    houseBorderPrimary: 'house-card-yellow',
    houseBorderSecondary: 'house-card-blue',
  },
  'Year 5': {
    dataAttr: 'year-5',
    clubName: 'Cyber Creators',
    tagline: 'Power up shields, debug smart code, and build high-energy digital projects!',
    welcomeVerb: 'Systems ready',
    eggHeading: 'Cyber Studio Milestone',
    gameHubHeading: 'Cyber Creator Arcade',
    accentHex: HOUSE_BRAND.royalBlue, // #1E3A8A Royal Blue
    secondaryHex: HOUSE_BRAND.warmGold, // #F59E0B Warm Gold
    bannerBgClass: 'bg-gradient-to-r from-[#1E3A8A]/10 via-white/80 to-[#F59E0B]/10 dark:from-[#1E3A8A]/28 dark:via-slate-900/75 dark:to-[#F59E0B]/14',
    cardRadiusClass: HOUSE_GEOMETRY.cardRadiusClass,
    buttonScaleClass: 'min-h-[48px] text-sm font-extrabold rounded-xl',
    houseBorderPrimary: 'house-card-blue',
    houseBorderSecondary: 'house-card-yellow',
  },
  'Year 6': {
    dataAttr: 'year-6',
    clubName: 'Digital Pioneers',
    tagline: 'Master precision challenges, engineer algorithms, and lead as a Digital Pioneer.',
    welcomeVerb: 'Studio active',
    eggHeading: 'Pioneer Studio Milestone',
    gameHubHeading: 'Digital Pioneer Arena',
    accentHex: HOUSE_STRANDS.programming.hex, // #0F8B6D Emerald Logic
    secondaryHex: HOUSE_BRAND.royalBlue, // #1E3A8A Royal Blue
    bannerBgClass: 'bg-gradient-to-r from-[#0F8B6D]/10 via-white/80 to-[#1E3A8A]/10 dark:from-[#0F8B6D]/20 dark:via-slate-900/75 dark:to-[#1E3A8A]/24',
    cardRadiusClass: HOUSE_GEOMETRY.cardRadiusClass,
    buttonScaleClass: 'min-h-[48px] text-sm font-extrabold rounded-xl',
    houseBorderPrimary: 'house-card-green',
    houseBorderSecondary: 'house-card-blue',
  },
};

export function getYearTheme(yearGroup: YearGroup): YearThemeConfig {
  return YEAR_GROUP_THEMES[yearGroup] ?? YEAR_GROUP_THEMES['Year 3'];
}
