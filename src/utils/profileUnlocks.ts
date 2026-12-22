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

const hasRarity = (g: PupilGamificationState, rarities: string[]) =>
  g.hatchedBirds.some((b) => rarities.includes(b.rarity));

export const PROFILE_THEMES: ProfilePerkDefinition[] = [
  {
    id: 'theme_classic',
    category: 'theme',
    name: 'Daylight Studio',
    shortDesc: 'Crisp classic school house card.',
    detailedDesc:
      'Your clean MyComputing House-Style profile card with warm paper tones and Cobalt trim.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'blue',
    previewGradient: 'from-[#F7F6F2] via-white to-[#DBEAFE]',
    cssClass: 'border-[#111827]/12 bg-white',
    bannerClass: 'from-[#2554D4] via-[#1D4ED8] to-[#0F8B6D]',
    avatarRingClass: 'ring-2 ring-[#2554D4]/30',
    isUnlocked: () => true,
  },
  {
    id: 'theme_cobalt_spark',
    category: 'theme',
    name: 'Edison Blue Circuit',
    shortDesc: 'House Edison blue crest & glowing circuit trim.',
    detailedDesc:
      'Gives your profile a bright House Edison Blue header, subtle royal glow, and an electric blue halo around your avatar.',
    unlockRuleLabel: 'Own 1+ Magical Bird',
    houseAccent: 'blue',
    previewGradient: 'from-[#0057E7] via-[#3B82F6] to-[#DBEAFE]',
    cssClass: 'border-2 border-[#0057E7] bg-gradient-to-b from-blue-50/70 via-white to-white shadow-[0_8px_24px_rgba(0,87,231,0.14)]',
    bannerClass: 'from-[#1E3A8A] via-[#0057E7] to-[#0284C7]',
    avatarRingClass: 'ring-4 ring-[#0057E7]/50 shadow-[0_0_16px_rgba(0,87,231,0.35)]',
    isUnlocked: (g) => g.hatchedBirds.length >= 1,
  },
  {
    id: 'theme_emerald_canopy',
    category: 'theme',
    name: 'Wright Green Aviary',
    shortDesc: 'Lush House Wright green banner & jade frame.',
    detailedDesc:
      'Transforms your profile into a vibrant House Wright Green sanctuary with gleaming emerald highlights and fresh meadow tones.',
    unlockRuleLabel: 'Own 2+ Magical Birds',
    houseAccent: 'green',
    previewGradient: 'from-[#009E49] via-[#10B981] to-[#D1FAE5]',
    cssClass: 'border-2 border-[#009E49] bg-gradient-to-b from-emerald-50/70 via-white to-white shadow-[0_8px_24px_rgba(0,158,73,0.15)]',
    bannerClass: 'from-[#065F46] via-[#009E49] to-[#14B8A6]',
    avatarRingClass: 'ring-4 ring-[#009E49]/55 shadow-[0_0_16px_rgba(0,158,73,0.35)]',
    isUnlocked: (g) => g.hatchedBirds.length >= 2,
  },
  {
    id: 'theme_marigold_royal',
    category: 'theme',
    name: 'Bell Gold Crown',
    shortDesc: 'Gleaming House Bell yellow-gold prestige look.',
    detailedDesc:
      'Wraps your profile card in bright House Bell Yellow & gold accents, a royal golden crest bar, and a sunlit avatar halo.',
    unlockRuleLabel: 'Own a Rare Bird (or 3+ Birds)',
    houseAccent: 'yellow',
    previewGradient: 'from-[#EAB308] via-[#FACC15] to-[#FEF9C3]',
    cssClass: 'border-2 border-[#EAB308] bg-gradient-to-b from-yellow-50/80 via-white to-white shadow-[0_10px_28px_rgba(234,179,8,0.18)]',
    bannerClass: 'from-[#CA8A04] via-[#EAB308] to-[#FACC15]',
    avatarRingClass: 'ring-4 ring-[#FACC15]/80 shadow-[0_0_18px_rgba(234,179,8,0.45)]',
    isUnlocked: (g) => g.hatchedBirds.length >= 3 || hasRarity(g, ['rare', 'super-rare', 'legendary']),
  },
  {
    id: 'theme_trader_aurora',
    category: 'theme',
    name: 'Class Trader Spectrum',
    shortDesc: 'Four-House colour aurora for active traders!',
    detailedDesc:
      'Celebrates your fair trading in your Class Market with an official 4-House Bell, Wright, Edison & Curie spectrum banner!',
    unlockRuleLabel: 'Complete 1+ Class Bird Trade',
    houseAccent: 'green',
    previewGradient: 'from-[#0057E7] via-[#009E49] to-[#FACC15]',
    cssClass: 'border-2 border-[#009E49] bg-gradient-to-br from-blue-50/50 via-white to-yellow-50/60 shadow-[0_10px_30px_rgba(0,87,231,0.16)]',
    bannerClass: 'from-[#0057E7] via-[#009E49] to-[#FACC15]',
    avatarRingClass: 'ring-4 ring-[#009E49] shadow-[0_0_20px_rgba(0,87,231,0.4)]',
    isUnlocked: (g) => (g.tradesCompleted ?? 0) >= 1,
  },
  {
    id: 'theme_vermilion_phoenix',
    category: 'theme',
    name: 'Curie Red Phoenix',
    shortDesc: 'Bold House Curie crimson & gold champion frame.',
    detailedDesc:
      'A radiant House Curie Red and gold collector theme reserved for dedicated bird hatchers and savvy traders!',
    unlockRuleLabel: 'Own a Super Rare Bird (or 4+ Birds)',
    houseAccent: 'red',
    previewGradient: 'from-[#D61C24] via-[#EF4444] to-[#FEF3C7]',
    cssClass: 'border-2 border-[#D61C24] bg-gradient-to-b from-red-50/70 via-white to-amber-50/40 shadow-[0_12px_30px_rgba(214,28,36,0.2)]',
    bannerClass: 'from-[#991B1B] via-[#D61C24] to-[#EAB308]',
    avatarRingClass: 'ring-4 ring-[#D61C24] shadow-[0_0_22px_rgba(214,28,36,0.45)]',
    isUnlocked: (g) => g.hatchedBirds.length >= 4 || hasRarity(g, ['super-rare', 'legendary']),
  },
  {
    id: 'theme_sovereign_prism',
    category: 'theme',
    name: 'Sovereign Logic Prism',
    shortDesc: 'Ultimate Four-House prestige crown theme!',
    detailedDesc:
      'The rarest House-Style showcase in MyComputing — glowing four-strand borders, royal gold trim, and a legendary champion halo!',
    unlockRuleLabel: 'Own a Legendary Bird (or 3+ Class Trades)',
    houseAccent: 'yellow',
    previewGradient: 'from-[#2554D4] via-[#E04E32] to-[#D98A16]',
    cssClass: 'border-[3px] border-[#D98A16] bg-gradient-to-br from-amber-50/80 via-white to-blue-50/70 shadow-[0_14px_36px_rgba(217,138,22,0.26)]',
    bannerClass: 'from-[#2554D4] via-[#E04E32] to-[#D98A16]',
    avatarRingClass: 'ring-4 ring-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.65)]',
    isUnlocked: (g) => (g.tradesCompleted ?? 0) >= 3 || hasRarity(g, ['legendary']),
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
    cssClass: 'text-[#111827]',
    isUnlocked: () => true,
  },
  {
    id: 'text_cobalt_wave',
    category: 'text',
    name: 'Edison–Wright Shimmer',
    shortDesc: 'Animated Blue-to-Green wave on your name!',
    detailedDesc:
      'Makes your display name glide with a smooth, glowing House Edison Blue and Wright Green colour wave across your profile and greeting!',
    unlockRuleLabel: 'Own 1+ Magical Bird',
    houseAccent: 'blue',
    previewGradient: 'from-[#0057E7] to-[#009E49]',
    cssClass: 'profile-text-cobalt-wave',
    isUnlocked: (g) => g.hatchedBirds.length >= 1,
  },
  {
    id: 'text_gold_foil',
    category: 'text',
    name: 'Bell Gold Shimmer',
    shortDesc: 'Gleaming metallic House Bell gold shine!',
    detailedDesc:
      'Turns your display name into shimmering golden foil inspired by House Bell honours!',
    unlockRuleLabel: 'Own 2+ Birds or a Rare Bird',
    houseAccent: 'yellow',
    previewGradient: 'from-[#B45309] via-[#FACC15] to-[#CA8A04]',
    cssClass: 'profile-text-gold-foil',
    isUnlocked: (g) => g.hatchedBirds.length >= 2 || hasRarity(g, ['rare', 'super-rare', 'legendary']),
  },
  {
    id: 'text_house_prism',
    category: 'text',
    name: 'Four-House Prism Text',
    shortDesc: 'Bell, Wright, Edison & Curie colours flowing through your name!',
    detailedDesc:
      'A dazzling animated sweep of Bell Yellow, Wright Green, Edison Blue, and Curie Red across your name — earned by trading birds with classmates!',
    unlockRuleLabel: 'Complete 1+ Class Bird Trade',
    houseAccent: 'red',
    previewGradient: 'from-[#0057E7] via-[#D61C24] to-[#009E49]',
    cssClass: 'profile-text-house-prism',
    isUnlocked: (g) => (g.tradesCompleted ?? 0) >= 1,
  },
  {
    id: 'text_starlight_legend',
    category: 'text',
    name: 'Starlight Champion Glow',
    shortDesc: 'Radiant collector halo text effect!',
    detailedDesc:
      'Our rarest animated name style — luminous golden-prism lettering with a celebratory outer glow!',
    unlockRuleLabel: 'Own a Super Rare or Legendary Bird',
    houseAccent: 'yellow',
    previewGradient: 'from-[#2554D4] via-[#F59E0B] to-[#E04E32]',
    cssClass: 'profile-text-starlight-legend',
    isUnlocked: (g) => hasRarity(g, ['super-rare', 'legendary']),
  },
];

export const PROFILE_BUTTON_EFFECTS: ProfilePerkDefinition[] = [
  {
    id: 'btn_classic',
    category: 'button',
    name: 'Edison Classic',
    shortDesc: 'Standard House Edison blue button style.',
    detailedDesc: 'Clean, modern House Edison Blue buttons across your profile.',
    unlockRuleLabel: 'Included for everyone',
    houseAccent: 'blue',
    previewGradient: 'from-[#0057E7] to-[#1D4ED8]',
    cssClass: '',
    isUnlocked: () => true,
  },
  {
    id: 'btn_emerald_jewel',
    category: 'button',
    name: 'Wright Green Jewel 3D',
    shortDesc: 'Raised shiny House Wright green buttons!',
    detailedDesc:
      'Upgrades your profile action buttons into tactile jewel-bevelled House Wright Green buttons with a glossy top edge.',
    unlockRuleLabel: 'Own 1+ Magical Bird',
    houseAccent: 'green',
    previewGradient: 'from-[#10B981] to-[#009E49]',
    cssClass: 'profile-btn-emerald-jewel',
    isUnlocked: (g) => g.hatchedBirds.length >= 1,
  },
  {
    id: 'btn_gold_crown',
    category: 'button',
    name: 'Bell Gold Bevel',
    shortDesc: 'Gleaming House Bell gold raised buttons!',
    detailedDesc:
      'Gives your profile buttons a rich House Bell golden finish that gleams every time you hover or click!',
    unlockRuleLabel: 'Complete 1+ Trade or Own a Rare Bird',
    houseAccent: 'yellow',
    previewGradient: 'from-[#FDE047] to-[#CA8A04]',
    cssClass: 'profile-btn-gold-crown',
    isUnlocked: (g) => (g.tradesCompleted ?? 0) >= 1 || hasRarity(g, ['rare', 'super-rare', 'legendary']),
  },
  {
    id: 'btn_prism_aura',
    category: 'button',
    name: 'Edison–Wright Aura Pulse',
    shortDesc: 'Animated Blue-Green glowing aura buttons!',
    detailedDesc:
      'Your buttons shimmer smoothly between House Edison Blue and Wright Green with a gentle animated pulse halo!',
    unlockRuleLabel: 'Own 3+ Birds or a Super Rare/Legendary Bird',
    houseAccent: 'blue',
    previewGradient: 'from-[#0057E7] via-[#009E49] to-[#0057E7]',
    cssClass: 'profile-btn-prism-aura',
    isUnlocked: (g) => g.hatchedBirds.length >= 3 || hasRarity(g, ['super-rare', 'legendary']),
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
  const defaultIds = new Set(['theme_classic', 'text_classic', 'btn_classic']);
  return getUnlockedProfilePerks(g).filter(
    (p) => !defaultIds.has(p.id) && !seen.has(p.id)
  );
}

export function resolveEquippedProfileEffects(
  g: PupilGamificationState,
  profile?: StudentProfile | null
) {
  const theme =
    PROFILE_THEMES.find((t) => t.id === profile?.profileThemeId && t.isUnlocked(g)) ??
    PROFILE_THEMES[0];
  const textEffect =
    PROFILE_TEXT_EFFECTS.find((t) => t.id === profile?.textEffectId && t.isUnlocked(g)) ??
    PROFILE_TEXT_EFFECTS[0];
  const buttonEffect =
    PROFILE_BUTTON_EFFECTS.find((b) => b.id === profile?.buttonEffectId && b.isUnlocked(g)) ??
    PROFILE_BUTTON_EFFECTS[0];

  return { theme, textEffect, buttonEffect };
}
