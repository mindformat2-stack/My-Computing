import type { PupilGamificationState, StudentProfile } from '../types/afl';

export type ProfilePerkCategory = 'theme' | 'text' | 'button';

export interface ProfilePerkDefinition {
  id: string;
  category: ProfilePerkCategory;
  name: string;
  shortDesc: string;
  detailedDesc: string;
  unlockRuleLabel: string;
  houseAccent: 'blue' | 'green' | 'yellow' | 'red';
  /** Preview styling swatch or class */
  previewGradient: string;
  /** Applied CSS class for cards, text, or buttons */
  cssClass: string;
  /** Extra banner/header styling for themes */
  bannerClass?: string;
  /** Extra ring styling for avatar frames on themes */
  avatarRingClass?: string;
  isUnlocked: (g: PupilGamificationState) => boolean;
}

/**
 * Maps any previously saved legacy theme IDs from localStorage or Firestore
 * cleanly to our current Computing House-Style themes so switching or loading
 * profiles never produces broken labels or runtime errors.
 */
const LEGACY_THEME_ID_MAP: Record<string, string> = {
  theme_cobalt_spark: 'theme_networks_blue',
  theme_vermilion_phoenix: 'theme_media_coral',
  theme_emerald_canopy: 'theme_code_teal',
  theme_marigold_royal: 'theme_data_amber',
  theme_trader_aurora: 'theme_four_strand_prism',
  theme_sovereign_prism: 'theme_four_strand_prism',
};

export function normaliseProfileThemeId(rawId?: string | null): string {
  if (!rawId) return 'theme_classic';
  return LEGACY_THEME_ID_MAP[rawId] ?? rawId;
}

const getAnsweredCount = (g: PupilGamificationState) =>
  Math.max(0, Number(g.totalCorrectAnswers ?? 0));

const getMilestonesCount = (g: PupilGamificationState) =>
  Math.max(0, (g.claimedPathwayIds?.length ?? 0) + Object.keys(g.lessonStepsCompleted ?? {}).length);

export const PROFILE_THEMES: ProfilePerkDefinition[] = [
  {
    id: 'theme_classic',
    category: 'theme',
    name: 'Default House Style',
    shortDesc: 'Clean daylight canvas with Royal Blue & Gold trim.',
    detailedDesc:
      'Your classic MyComputing House-Style profile card with crisp light surfaces, Royal Blue structure, and subtle Gold accents.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'blue',
    previewGradient: 'from-[#F7F6F2] via-[#1E3A8A] to-[#F59E0B]',
    cssClass: 'border-2 border-[#1E3A8A]/20 bg-white dark:border-blue-500/40 dark:bg-slate-900 shadow-xs',
    bannerClass: 'from-[#1E3A8A] via-[#2554D4] to-[#F59E0B]',
    avatarRingClass: 'ring-2 ring-[#2554D4]/35',
    isUnlocked: () => true,
  },
  {
    id: 'theme_networks_blue',
    category: 'theme',
    name: 'Networks Blue',
    shortDesc: 'Royal Blue theme for Systems & Networks.',
    detailedDesc:
      'Styles your profile card in our Computer Systems & Networks Royal Blue (#2554D4) palette with crisp network-inspired accents.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'blue',
    previewGradient: 'from-[#1E3A8A] via-[#2554D4] to-[#DBEAFE]',
    cssClass:
      'border-2 border-[#2554D4] bg-gradient-to-b from-[#EEF4FF] via-white to-white dark:from-blue-950/70 dark:via-slate-900 dark:to-slate-900 shadow-[0_8px_24px_rgba(37,84,212,0.16)]',
    bannerClass: 'from-[#1E3A8A] via-[#2554D4] to-[#93C5FD]',
    avatarRingClass: 'ring-4 ring-[#2554D4]/55 shadow-[0_0_16px_rgba(37,84,212,0.32)]',
    isUnlocked: () => true,
  },
  {
    id: 'theme_media_coral',
    category: 'theme',
    name: 'Media Coral',
    shortDesc: 'Coral Red studio theme for Creating Media.',
    detailedDesc:
      'Frames your profile card in our Creating Media Coral Red (#E04E32) palette with warm studio accents and crisp daylight contrast.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'red',
    previewGradient: 'from-[#B2361F] via-[#E04E32] to-[#FFF1EE]',
    cssClass:
      'border-2 border-[#E04E32] bg-gradient-to-b from-[#FFF1EE] via-white to-white dark:from-red-950/70 dark:via-slate-900 dark:to-slate-900 shadow-[0_8px_24px_rgba(224,78,50,0.16)]',
    bannerClass: 'from-[#B2361F] via-[#E04E32] to-[#FCA595]',
    avatarRingClass: 'ring-4 ring-[#E04E32]/55 shadow-[0_0_16px_rgba(224,78,50,0.32)]',
    isUnlocked: () => true,
  },
  {
    id: 'theme_code_teal',
    category: 'theme',
    name: 'Code Teal',
    shortDesc: 'Emerald Teal studio theme for Programming.',
    detailedDesc:
      'Styles your profile card in our Programming Emerald Teal (#0F8B6D) palette with clean coding highlights and balanced contrast.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'green',
    previewGradient: 'from-[#0B6650] via-[#0F8B6D] to-[#ECFBF6]',
    cssClass:
      'border-2 border-[#0F8B6D] bg-gradient-to-b from-[#ECFBF6] via-white to-white dark:from-emerald-950/70 dark:via-slate-900 dark:to-slate-900 shadow-[0_8px_24px_rgba(15,139,109,0.16)]',
    bannerClass: 'from-[#0B6650] via-[#0F8B6D] to-[#6EE7B7]',
    avatarRingClass: 'ring-4 ring-[#0F8B6D]/55 shadow-[0_0_16px_rgba(15,139,109,0.32)]',
    isUnlocked: () => true,
  },
  {
    id: 'theme_data_amber',
    category: 'theme',
    name: 'Data Amber',
    shortDesc: 'Warm Gold theme for Data & Information.',
    detailedDesc:
      'Wraps your profile card in our Data & Information Warm Gold (#F59E0B) palette with warm chart-inspired gold accents.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'yellow',
    previewGradient: 'from-[#9A5D0A] via-[#F59E0B] to-[#FFF8EB]',
    cssClass:
      'border-2 border-[#F59E0B] bg-gradient-to-b from-[#FFF8EB] via-white to-white dark:from-amber-950/70 dark:via-slate-900 dark:to-slate-900 shadow-[0_8px_24px_rgba(245,158,11,0.18)]',
    bannerClass: 'from-[#9A5D0A] via-[#F59E0B] to-[#FCD34D]',
    avatarRingClass: 'ring-4 ring-[#F59E0B]/70 shadow-[0_0_16px_rgba(245,158,11,0.38)]',
    isUnlocked: () => true,
  },
  {
    id: 'theme_four_strand_prism',
    category: 'theme',
    name: 'Four-Strand Spectrum',
    shortDesc: 'All four Computing strand colours with Gold trim.',
    detailedDesc:
      'Celebrates your Computing mastery across Networks Blue, Media Coral, Code Teal, and Data Amber with a unified spectrum banner.',
    unlockRuleLabel: 'Answer 10+ Lesson Questions',
    houseAccent: 'yellow',
    previewGradient: 'from-[#2554D4] via-[#0F8B6D] to-[#F59E0B]',
    cssClass:
      'border-[3px] border-[#F59E0B] bg-gradient-to-br from-[#EEF4FF] via-white to-[#FFF8EB] dark:from-blue-950/65 dark:via-slate-900 dark:to-amber-950/60 shadow-[0_12px_32px_rgba(30,58,138,0.18)]',
    bannerClass: 'from-[#2554D4] via-[#E04E32] to-[#F59E0B]',
    avatarRingClass: 'ring-4 ring-[#F59E0B] shadow-[0_0_20px_rgba(245,158,11,0.5)]',
    isUnlocked: (g) => getAnsweredCount(g) >= 10 || getMilestonesCount(g) >= 3,
  },
];

export const PROFILE_TEXT_EFFECTS: ProfilePerkDefinition[] = [
  {
    id: 'text_classic',
    category: 'text',
    name: 'Classic Ink',
    shortDesc: 'Clean, crisp dark lettering.',
    detailedDesc: 'Standard MyComputing bold lettering for your pupil name.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'blue',
    previewGradient: 'from-slate-700 to-slate-900',
    cssClass: 'text-[#0F172A] dark:text-slate-100',
    isUnlocked: () => true,
  },
  {
    id: 'text_cobalt_wave',
    category: 'text',
    name: 'Networks–Code Shimmer',
    shortDesc: 'Smooth Blue-to-Teal wave on your name.',
    detailedDesc:
      'Adds a smooth Royal Blue and Emerald Teal gradient sweep across your display name on your profile card.',
    unlockRuleLabel: 'Answer 5+ Lesson Questions',
    houseAccent: 'blue',
    previewGradient: 'from-[#2554D4] to-[#0F8B6D]',
    cssClass: 'profile-text-cobalt-wave',
    isUnlocked: (g) => getAnsweredCount(g) >= 5 || getMilestonesCount(g) >= 1,
  },
  {
    id: 'text_gold_foil',
    category: 'text',
    name: 'Data Amber Shimmer',
    shortDesc: 'Warm metallic Golden Amber shine.',
    detailedDesc:
      'Gives your display name a crisp Warm Gold foil shimmer inspired by Data & Information honours.',
    unlockRuleLabel: 'Answer 12+ Lesson Questions',
    houseAccent: 'yellow',
    previewGradient: 'from-[#9A5D0A] via-[#F59E0B] to-[#D97706]',
    cssClass: 'profile-text-gold-foil',
    isUnlocked: (g) => getAnsweredCount(g) >= 12 || getMilestonesCount(g) >= 3,
  },
  {
    id: 'text_house_prism',
    category: 'text',
    name: 'Four-Strand Spectrum Text',
    shortDesc: 'All four Computing strand colours flowing across your name.',
    detailedDesc:
      'A bright animated sweep of Networks Blue, Media Coral, Code Teal, and Data Amber across your display name.',
    unlockRuleLabel: 'Answer 20+ Lesson Questions',
    houseAccent: 'red',
    previewGradient: 'from-[#2554D4] via-[#E04E32] to-[#0F8B6D]',
    cssClass: 'profile-text-house-prism',
    isUnlocked: (g) => getAnsweredCount(g) >= 20 || getMilestonesCount(g) >= 5,
  },
  {
    id: 'text_starlight_legend',
    category: 'text',
    name: 'Computing Scholar Glow',
    shortDesc: 'Radiant prism lettering for dedicated learners.',
    detailedDesc:
      'Our top Computing Scholar animated name style with luminous four-strand prism lettering.',
    unlockRuleLabel: 'Answer 35+ Lesson Questions',
    houseAccent: 'yellow',
    previewGradient: 'from-[#1E3A8A] via-[#F59E0B] to-[#E04E32]',
    cssClass: 'profile-text-starlight-legend',
    isUnlocked: (g) => getAnsweredCount(g) >= 35 || getMilestonesCount(g) >= 8,
  },
];

export const PROFILE_BUTTON_EFFECTS: ProfilePerkDefinition[] = [
  {
    id: 'btn_classic',
    category: 'button',
    name: 'House Classic',
    shortDesc: 'Standard Royal Blue House-Style buttons.',
    detailedDesc: 'Clean, accessible Royal Blue buttons across your profile.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'blue',
    previewGradient: 'from-[#1E3A8A] to-[#2554D4]',
    cssClass: '',
    isUnlocked: () => true,
  },
  {
    id: 'btn_emerald_jewel',
    category: 'button',
    name: 'Code Teal 3D',
    shortDesc: 'Raised tactile Code Teal buttons.',
    detailedDesc:
      'Upgrades your profile action buttons into bevelled Emerald Teal Programming buttons with a crisp top highlight.',
    unlockRuleLabel: 'Answer 5+ Lesson Questions',
    houseAccent: 'green',
    previewGradient: 'from-[#0F8B6D] to-[#0B6650]',
    cssClass: 'profile-btn-emerald-jewel',
    isUnlocked: (g) => getAnsweredCount(g) >= 5 || getMilestonesCount(g) >= 1,
  },
  {
    id: 'btn_gold_crown',
    category: 'button',
    name: 'Data Amber Bevel',
    shortDesc: 'Warm Gold raised buttons.',
    detailedDesc:
      'Gives your profile buttons a Warm Gold finish inspired by our Data & Information strand.',
    unlockRuleLabel: 'Answer 15+ Lesson Questions',
    houseAccent: 'yellow',
    previewGradient: 'from-[#FCD34D] to-[#F59E0B]',
    cssClass: 'profile-btn-gold-crown',
    isUnlocked: (g) => getAnsweredCount(g) >= 15 || getMilestonesCount(g) >= 4,
  },
  {
    id: 'btn_prism_aura',
    category: 'button',
    name: 'Networks–Code Pulse',
    shortDesc: 'Animated Blue-Teal accent buttons.',
    detailedDesc:
      'Your buttons glow gently between Networks Blue and Code Teal as you explore your profile.',
    unlockRuleLabel: 'Answer 25+ Lesson Questions',
    houseAccent: 'blue',
    previewGradient: 'from-[#1E3A8A] via-[#0F8B6D] to-[#2554D4]',
    cssClass: 'profile-btn-prism-aura',
    isUnlocked: (g) => getAnsweredCount(g) >= 25 || getMilestonesCount(g) >= 6,
  },
];

export const ALL_PROFILE_PERKS: ProfilePerkDefinition[] = [
  ...PROFILE_THEMES,
  ...PROFILE_TEXT_EFFECTS,
  ...PROFILE_BUTTON_EFFECTS,
];

export function getUnlockedProfilePerks(g: PupilGamificationState): ProfilePerkDefinition[] {
  return ALL_PROFILE_PERKS.filter((p) => p.isUnlocked(g));
}

export function getUnseenProfileUnlocks(
  g: PupilGamificationState,
  profile?: StudentProfile | null
): ProfilePerkDefinition[] {
  const seen = new Set(profile?.seenUnlockIds ?? []);
  const defaultIds = new Set([
    'theme_classic',
    'theme_networks_blue',
    'theme_media_coral',
    'theme_code_teal',
    'theme_data_amber',
    'text_classic',
    'btn_classic',
  ]);
  return getUnlockedProfilePerks(g).filter(
    (p) => !defaultIds.has(p.id) && !seen.has(p.id)
  );
}

export function resolveEquippedProfileEffects(
  g: PupilGamificationState,
  profile?: StudentProfile | null
) {
  const resolvedThemeId = normaliseProfileThemeId(profile?.profileThemeId);
  const theme =
    PROFILE_THEMES.find((t) => t.id === resolvedThemeId && t.isUnlocked(g)) ??
    PROFILE_THEMES[0];
  const textEffect =
    PROFILE_TEXT_EFFECTS.find((t) => t.id === profile?.textEffectId && t.isUnlocked(g)) ??
    PROFILE_TEXT_EFFECTS[0];
  const buttonEffect =
    PROFILE_BUTTON_EFFECTS.find((b) => b.id === profile?.buttonEffectId && b.isUnlocked(g)) ??
    PROFILE_BUTTON_EFFECTS[0];

  return { theme, textEffect, buttonEffect };
}
