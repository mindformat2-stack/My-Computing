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
    accentHex: '#F46B53',
    secondaryHex: '#F5A623',
    bannerBgClass: 'bg-gradient-to-r from-[#F46B53]/10 via-white to-[#F5A623]/12 dark:from-rose-950/55 dark:via-slate-900 dark:to-amber-950/45',
    cardRadiusClass: 'rounded-3xl',
    buttonScaleClass: 'min-h-[52px] text-sm sm:text-base font-extrabold rounded-2xl',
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
    accentHex: '#F5A623',
    secondaryHex: '#45C4A0',
    bannerBgClass: 'bg-gradient-to-r from-[#F5A623]/12 via-[#F7F6F2] to-[#45C4A0]/10 dark:from-amber-950/50 dark:via-slate-900 dark:to-emerald-950/45',
    cardRadiusClass: 'rounded-2xl',
    buttonScaleClass: 'min-h-[48px] text-sm font-extrabold rounded-xl',
    houseBorderPrimary: 'house-card-yellow',
    houseBorderSecondary: 'house-card-green',
  },
  'Year 5': {
    dataAttr: 'year-5',
    clubName: 'Cyber Creators',
    tagline: 'Power up shields, debug smart code, and build high-energy digital projects!',
    welcomeVerb: 'Systems ready',
    eggHeading: 'Cyber Studio Milestone',
    gameHubHeading: 'Cyber Creator Arcade',
    accentHex: '#5B93F5',
    secondaryHex: '#45C4A0',
    bannerBgClass: 'bg-gradient-to-r from-[#5B93F5]/10 via-white to-[#45C4A0]/10 dark:from-blue-950/55 dark:via-slate-900 dark:to-emerald-950/45',
    cardRadiusClass: 'rounded-2xl',
    buttonScaleClass: 'min-h-[46px] text-sm font-bold rounded-xl',
    houseBorderPrimary: 'house-card-blue',
    houseBorderSecondary: 'house-card-green',
  },
  'Year 6': {
    dataAttr: 'year-6',
    clubName: 'Digital Pioneers',
    tagline: 'Master precision challenges, engineer algorithms, and lead as a Digital Pioneer.',
    welcomeVerb: 'Studio active',
    eggHeading: 'Pioneer Studio Milestone',
    gameHubHeading: 'Digital Pioneer Arena',
    accentHex: '#45C4A0',
    secondaryHex: '#5B93F5',
    bannerBgClass: 'bg-gradient-to-r from-[#45C4A0]/10 via-white to-[#5B93F5]/10 dark:from-emerald-950/55 dark:via-slate-900 dark:to-blue-950/45',
    cardRadiusClass: 'rounded-xl',
    buttonScaleClass: 'min-h-[44px] text-sm font-bold rounded-xl',
    houseBorderPrimary: 'house-card-green',
    houseBorderSecondary: 'house-card-blue',
  },
};

export function getYearTheme(yearGroup: YearGroup): YearThemeConfig {
  return YEAR_GROUP_THEMES[yearGroup] ?? YEAR_GROUP_THEMES['Year 3'];
}
