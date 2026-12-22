import arcadeHeroBanner from '../assets/images/arcade_hero_banner_1797479100670.jpg';
import birdLegendary3d from '../assets/images/bird_legendary_3d_1797158717215.jpg';
import birdNormal3d from '../assets/images/bird_normal_3d_1797158715219.jpg';
import birdRare3d from '../assets/images/bird_rare_3d_1797158715753.jpg';
import birdSuperRare3d from '../assets/images/bird_super_rare_3d_1797158715383.jpg';
import bugBusterArenaBg from '../assets/images/bug_buster_arena_bg_1797197623104.jpg';
import bugBusterGlitchBug from '../assets/images/bug_buster_glitch_bug_1797197622863.jpg';
import bugBusterTurretFigure from '../assets/images/bug_buster_turret_figure_1797197622516.jpg';
import coverBinaryBlitz from '../assets/images/cover_binary_blitz_1797479100177.jpg';
import coverBugBuster from '../assets/images/cover_bug_buster_1797160563683.jpg';
import coverMazeRunner from '../assets/images/cover_maze_runner_1797479096006.jpg';
import coverPhishGuard from '../assets/images/cover_phish_guard_1797479096808.jpg';
import coverSkyDash from '../assets/images/cover_sky_dash_1797160563160.jpg';
import coverTreasureHunt from '../assets/images/cover_treasure_hunt_1797160563150.jpg';
import coverVaultHeist from '../assets/images/cover_vault_heist_1797160564842.jpg';
import gameWorlds3d from '../assets/images/game_worlds_3d_1797158717606.jpg';
import magicalEgg3d from '../assets/images/magical_egg_3d_1797158712018.jpg';
import mazeOasisArenaBg from '../assets/images/maze_oasis_arena_bg_1797479097216.jpg';
import mazeRoverHero from '../assets/images/maze_rover_hero_1797479097346.jpg';
import skyDashArenaBg from '../assets/images/sky_dash_arena_bg_1797197620758.jpg';
import skyDashHeroFigure from '../assets/images/sky_dash_hero_figure_1797197622355.jpg';
import treasureChestOpen from '../assets/images/treasure_chest_open_1797160566107.jpg';
import treasureIslandMap from '../assets/images/treasure_island_map_1797160565389.jpg';
import vaultHeistArenaBg from '../assets/images/vault_heist_arena_bg_1797197624043.jpg';
import type { BirdRarity } from '../types/afl';

export const AAA_EGG_ART = magicalEgg3d;
export const AAA_GAME_WORLDS_ART = gameWorlds3d;
export const ARCADE_HERO_BANNER_ART = arcadeHeroBanner;
export const TREASURE_ISLAND_MAP_ART = treasureIslandMap;
export const TREASURE_CHEST_OPEN_ART = treasureChestOpen;

// Bespoke cinematic in-game arenas & character figures
export const SKY_DASH_ARENA_BG = skyDashArenaBg;
export const SKY_DASH_HERO_FIGURE = skyDashHeroFigure;
export const BUG_BUSTER_ARENA_BG = bugBusterArenaBg;
export const BUG_BUSTER_TURRET_FIGURE = bugBusterTurretFigure;
export const BUG_BUSTER_GLITCH_BUG = bugBusterGlitchBug;
export const VAULT_HEIST_ARENA_BG = vaultHeistArenaBg;
export const MAZE_OASIS_ARENA_BG = mazeOasisArenaBg;
export const MAZE_ROVER_HERO_FIGURE = mazeRoverHero;
export const PHISH_GUARD_ARENA_BG = coverPhishGuard;
export const BINARY_BLITZ_ARENA_BG = coverBinaryBlitz;

export const AAA_BIRD_ART_BY_RARITY: Record<BirdRarity, string> = {
  normal: birdNormal3d,
  rare: birdRare3d,
  'super-rare': birdSuperRare3d,
  legendary: birdLegendary3d,
};

/**
 * Subtle color grading filters per palette so multiple hatched birds of the same
 * rarity tier display rich, distinct crystalline colorways while preserving visual detail.
 */
export const PALETTE_3D_FILTER: Record<string, string> = {
  'cobalt-sky': 'hue-rotate(12deg) saturate(1.08)',
  'vermilion-ember': 'hue-rotate(-28deg) saturate(1.16)',
  'emerald-grove': 'hue-rotate(0deg) saturate(1.06)',
  'marigold-sun': 'hue-rotate(20deg) saturate(1.12) brightness(1.04)',
  'amethyst-star': 'hue-rotate(-14deg) saturate(1.14)',
  'cyber-teal': 'hue-rotate(24deg) saturate(1.15)',
  'coral-berry': 'hue-rotate(-42deg) saturate(1.14)',
  'solar-gold': 'hue-rotate(0deg) saturate(1.12) brightness(1.05)',
};

export interface RarityCinematicStyle {
  label: string;
  tagline: string;
  primaryHex: string;
  secondaryHex: string;
  glowRgba: string;
  particleColors: string[];
  bannerGradient: string;
  frameRingClass: string;
  badgeBgClass: string;
}

export const RARITY_CINEMATIC: Record<BirdRarity, RarityCinematicStyle> = {
  normal: {
    label: 'Normal',
    tagline: 'Warm Bronze & Emerald Aura',
    primaryHex: '#34D399',
    secondaryHex: '#D97706',
    glowRgba: 'rgba(52, 211, 153, 0.55)',
    particleColors: ['#34D399', '#FBBF24', '#FDE68A', '#E2E8F0'],
    bannerGradient: 'from-amber-700 via-emerald-700 to-slate-800',
    frameRingClass: 'ring-2 ring-emerald-400/80 shadow-[0_0_24px_rgba(52,211,153,0.4)]',
    badgeBgClass: 'bg-gradient-to-r from-amber-600 to-emerald-600 text-white',
  },
  rare: {
    label: 'Rare',
    tagline: 'Electric Sapphire Aura',
    primaryHex: '#38BDF8',
    secondaryHex: '#2554D4',
    glowRgba: 'rgba(56, 189, 248, 0.65)',
    particleColors: ['#38BDF8', '#60A5FA', '#2554D4', '#E0F2FE'],
    bannerGradient: 'from-blue-700 via-sky-500 to-indigo-800',
    frameRingClass: 'ring-2 ring-sky-400 shadow-[0_0_32px_rgba(56,189,248,0.58)]',
    badgeBgClass: 'bg-gradient-to-r from-blue-600 to-sky-500 text-white',
  },
  'super-rare': {
    label: 'Super Rare',
    tagline: 'Radiant Nebula Vortex',
    primaryHex: '#E879F9',
    secondaryHex: '#7C3AED',
    glowRgba: 'rgba(232, 121, 249, 0.72)',
    particleColors: ['#E879F9', '#C084FC', '#F43F5E', '#38BDF8', '#FEF08A'],
    bannerGradient: 'from-fuchsia-600 via-purple-600 to-rose-600',
    frameRingClass: 'ring-[3px] ring-fuchsia-400 shadow-[0_0_40px_rgba(232,121,249,0.68)]',
    badgeBgClass: 'bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white',
  },
  legendary: {
    label: 'Legendary',
    tagline: 'Celestial Golden Supernova',
    primaryHex: '#FACC15',
    secondaryHex: '#F97316',
    glowRgba: 'rgba(250, 204, 21, 0.85)',
    particleColors: ['#FEF08A', '#FACC15', '#F59E0B', '#FFFFFF', '#FB923C'],
    bannerGradient: 'from-amber-400 via-yellow-500 to-orange-500',
    frameRingClass: 'ring-[3px] ring-amber-300 shadow-[0_0_52px_rgba(250,204,21,0.82)]',
    badgeBgClass: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 text-slate-950',
  },
};

export const GAME_WORLD_CROPS = {
  treasureHunt: {
    image: coverTreasureHunt,
    objectPosition: 'center center',
    title: 'Treasure Hunt Island',
  },
  skyDash: {
    image: coverSkyDash,
    objectPosition: 'center center',
    title: 'Sky Dash Cloud Track',
  },
  bugBuster: {
    image: coverBugBuster,
    objectPosition: 'center center',
    title: 'Bug Buster Fortress',
  },
  vaultHeist: {
    image: coverVaultHeist,
    objectPosition: 'center center',
    title: 'High-Security Vault Chamber',
  },
  mazeRunner: {
    image: coverMazeRunner,
    objectPosition: 'center center',
    title: 'Algorithm Maze Runner · Qatar Oasis Labyrinth',
  },
  phishGuard: {
    image: coverPhishGuard,
    objectPosition: 'center center',
    title: 'Phish or Safe? Cyber Command Deck',
  },
  binaryBlitz: {
    image: coverBinaryBlitz,
    objectPosition: 'center center',
    title: 'Binary Blitz · Quantum Core Chamber',
  },
} as const;
