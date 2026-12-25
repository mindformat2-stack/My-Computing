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
    tagline: 'Everyday Hatch',
    primaryHex: '#0F8B6D',
    secondaryHex: '#0B6650',
    glowRgba: 'rgba(15, 139, 109, 0.55)',
    particleColors: ['#0F8B6D', '#34D399', '#ECFBF6', '#FFFFFF'],
    bannerGradient: 'from-[#0B6650] via-[#0F8B6D] to-slate-900',
    frameRingClass: 'ring-2 ring-[#0F8B6D] shadow-[0_0_24px_rgba(15,139,109,0.45)]',
    badgeBgClass: 'bg-gradient-to-r from-[#0B6650] to-[#0F8B6D] text-white',
  },
  rare: {
    label: 'Rare',
    tagline: 'Cobalt Ribbon Find',
    primaryHex: '#2554D4',
    secondaryHex: '#1A3DA0',
    glowRgba: 'rgba(37, 84, 212, 0.62)',
    particleColors: ['#2554D4', '#60A5FA', '#EEF3FF', '#FFFFFF'],
    bannerGradient: 'from-[#1A3DA0] via-[#2554D4] to-slate-900',
    frameRingClass: 'ring-2 ring-[#2554D4] shadow-[0_0_32px_rgba(37,84,212,0.58)]',
    badgeBgClass: 'bg-gradient-to-r from-[#1A3DA0] to-[#2554D4] text-white',
  },
  'super-rare': {
    label: 'Super Rare',
    tagline: 'Vermilion Unit Hatch',
    primaryHex: '#E04E32',
    secondaryHex: '#B2361F',
    glowRgba: 'rgba(224, 78, 50, 0.72)',
    particleColors: ['#E04E32', '#F87171', '#FFF1EE', '#D98A16'],
    bannerGradient: 'from-[#B2361F] via-[#E04E32] to-slate-900',
    frameRingClass: 'ring-[3px] ring-[#E04E32] shadow-[0_0_40px_rgba(224,78,50,0.65)]',
    badgeBgClass: 'bg-gradient-to-r from-[#B2361F] to-[#E04E32] text-white',
  },
  legendary: {
    label: 'Legendary',
    tagline: 'Marigold Trophy Hatch',
    primaryHex: '#D98A16',
    secondaryHex: '#9A5D0A',
    glowRgba: 'rgba(217, 138, 22, 0.85)',
    particleColors: ['#D98A16', '#FBBF24', '#FFF8EB', '#FFFFFF'],
    bannerGradient: 'from-[#9A5D0A] via-[#D98A16] to-amber-500',
    frameRingClass: 'ring-[3px] ring-[#D98A16] shadow-[0_0_52px_rgba(217,138,22,0.82)]',
    badgeBgClass: 'bg-gradient-to-r from-[#9A5D0A] via-[#D98A16] to-amber-400 text-[#111827]',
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
    title: 'Vault Code Challenge',
  },
  mazeRunner: {
    image: coverMazeRunner,
    objectPosition: 'center center',
    title: 'Algorithm Maze Runner · Doha Map',
  },
  phishGuard: {
    image: coverPhishGuard,
    objectPosition: 'center center',
    title: 'Phish or Safe? E-Safety Check',
  },
  binaryBlitz: {
    image: coverBinaryBlitz,
    objectPosition: 'center center',
    title: 'Binary Blitz · Switchboard',
  },
} as const;
