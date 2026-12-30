import arcadeHeroBanner from '../assets/images/arcade_hero_banner_1797479100670.jpg';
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
import mazeOasisArenaBg from '../assets/images/maze_oasis_arena_bg_1797479097216.jpg';
import mazeRoverHero from '../assets/images/maze_rover_hero_1797479097346.jpg';
import skyDashArenaBg from '../assets/images/sky_dash_arena_bg_1797197620758.jpg';
import skyDashHeroFigure from '../assets/images/sky_dash_hero_figure_1797197622355.jpg';
import treasureChestOpen from '../assets/images/treasure_chest_open_1797160566107.jpg';
import treasureIslandMap from '../assets/images/treasure_island_map_1797160565389.jpg';
import vaultHeistArenaBg from '../assets/images/vault_heist_arena_bg_1797197624043.jpg';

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
