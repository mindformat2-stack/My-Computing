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
    label: 'Core',
    tagline: 'Computing Milestone',
    primaryHex: '#45C4A0',
    secondaryHex: '#0A6F55',
    glowRgba: 'rgba(69, 196, 160, 0.55)',
    particleColors: ['#45C4A0', '#34D399', '#ECFBF6', '#FFFFFF'],
    bannerGradient: 'from-[#0A6F55] via-[#45C4A0] to-slate-900',
    frameRingClass: 'ring-2 ring-[#45C4A0] shadow-[0_0_24px_rgba(69,196,160,0.45)]',
    badgeBgClass: 'bg-gradient-to-r from-[#0A6F55] to-[#45C4A0] text-white',
  },
  rare: {
    label: 'Merit',
    tagline: 'Networks Blue Honour',
    primaryHex: '#5B93F5',
    secondaryHex: '#1D4ED8',
    glowRgba: 'rgba(91, 147, 245, 0.62)',
    particleColors: ['#5B93F5', '#60A5FA', '#EEF3FF', '#FFFFFF'],
    bannerGradient: 'from-[#1D4ED8] via-[#5B93F5] to-slate-900',
    frameRingClass: 'ring-2 ring-[#5B93F5] shadow-[0_0_32px_rgba(91,147,245,0.58)]',
    badgeBgClass: 'bg-gradient-to-r from-[#1D4ED8] to-[#5B93F5] text-white',
  },
  'super-rare': {
    label: 'Distinction',
    tagline: 'Media Coral Honour',
    primaryHex: '#F46B53',
    secondaryHex: '#B8321C',
    glowRgba: 'rgba(244, 107, 83, 0.72)',
    particleColors: ['#F46B53', '#F87171', '#FFF1EE', '#F5A623'],
    bannerGradient: 'from-[#B8321C] via-[#F46B53] to-slate-900',
    frameRingClass: 'ring-[3px] ring-[#F46B53] shadow-[0_0_40px_rgba(244,107,83,0.65)]',
    badgeBgClass: 'bg-gradient-to-r from-[#B8321C] to-[#F46B53] text-white',
  },
  legendary: {
    label: 'Mastery',
    tagline: 'Golden Amber Trophy',
    primaryHex: '#F5A623',
    secondaryHex: '#8F5400',
    glowRgba: 'rgba(245, 166, 35, 0.85)',
    particleColors: ['#F5A623', '#FBBF24', '#FFF8EB', '#FFFFFF'],
    bannerGradient: 'from-[#8F5400] via-[#F5A623] to-amber-500',
    frameRingClass: 'ring-[3px] ring-[#F5A623] shadow-[0_0_52px_rgba(245,166,35,0.82)]',
    badgeBgClass: 'bg-gradient-to-r from-[#8F5400] via-[#F5A623] to-amber-400 text-[#111827]',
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
