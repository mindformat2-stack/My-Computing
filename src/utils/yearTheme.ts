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
    tagline: 'Tap big buttons, crack your Magical Egg, and discover computing wonders!',
    welcomeVerb: 'Ready to explore',
    eggHeading: 'Your Wonder Egg',
    gameHubHeading: 'Wonder Explorer Games',
    accentHex: '#E04E32',
    secondaryHex: '#D98A16',
    bannerBgClass: 'bg-gradient-to-r from-[#E04E32]/10 via-white to-[#D98A16]/12',
    cardRadiusClass: 'rounded-3xl',
    buttonScaleClass: 'min-h-[52px] text-sm sm:text-base font-extrabold rounded-2xl',
    houseBorderPrimary: 'house-card-red',
    houseBorderSecondary: 'house-card-yellow',
  },
  'Year 4': {
    dataAttr: 'year-4',
    clubName: 'Quest Adventurers',
    tagline: 'Follow clues, unlock hidden treasure chests, and hatch rare adventure birds!',
    welcomeVerb: 'Ready for your quest',
    eggHeading: 'Treasure Quest Egg',
    gameHubHeading: 'Adventure Quest Games',
    accentHex: '#D98A16',
    secondaryHex: '#0F8B6D',
    bannerBgClass: 'bg-gradient-to-r from-[#D98A16]/12 via-[#F7F6F2] to-[#0F8B6D]/10',
    cardRadiusClass: 'rounded-2xl',
    buttonScaleClass: 'min-h-[48px] text-sm font-extrabold rounded-xl',
    houseBorderPrimary: 'house-card-yellow',
    houseBorderSecondary: 'house-card-green',
  },
  'Year 5': {
    dataAttr: 'year-5',
    clubName: 'Cyber Creators',
    tagline: 'Power up shields, build defenses, and hatch high-energy cyber companions!',
    welcomeVerb: 'Systems ready',
    eggHeading: 'Cyber Hatch Pod',
    gameHubHeading: 'Cyber Creator Arcade',
    accentHex: '#2554D4',
    secondaryHex: '#0F8B6D',
    bannerBgClass: 'bg-gradient-to-r from-[#2554D4]/10 via-white to-[#0F8B6D]/10',
    cardRadiusClass: 'rounded-2xl',
    buttonScaleClass: 'min-h-[46px] text-sm font-bold rounded-xl',
    houseBorderPrimary: 'house-card-blue',
    houseBorderSecondary: 'house-card-green',
  },
  'Year 6': {
    dataAttr: 'year-6',
    clubName: 'Digital Pioneers',
    tagline: 'Master precision challenges, crack vaults, and curate a legendary aviary.',
    welcomeVerb: 'Studio active',
    eggHeading: 'Pioneer Incubation Core',
    gameHubHeading: 'Digital Pioneer Arena',
    accentHex: '#0F8B6D',
    secondaryHex: '#2554D4',
    bannerBgClass: 'bg-gradient-to-r from-[#0F8B6D]/10 via-white to-[#2554D4]/10',
    cardRadiusClass: 'rounded-xl',
    buttonScaleClass: 'min-h-[44px] text-sm font-bold rounded-xl',
    houseBorderPrimary: 'house-card-green',
    houseBorderSecondary: 'house-card-blue',
  },
};

export function getYearTheme(yearGroup: YearGroup): YearThemeConfig {
  return YEAR_GROUP_THEMES[yearGroup] ?? YEAR_GROUP_THEMES['Year 3'];
}
