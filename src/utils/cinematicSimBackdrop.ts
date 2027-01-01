import type { Lesson, Unit } from '../types/afl';
import { resolveUnitStrandKey } from './unitPresentationTheme';

const simCinemaNetworksPackets = '/assets/cinema-sims/sim_cinema_networks_packets_1798841882040.jpg';
const simCinemaCodingLoops = '/assets/cinema-sims/sim_cinema_coding_loops_1798841880902.jpg';
const simCinemaDataSensors = '/assets/cinema-sims/sim_cinema_data_sensors_1798841882742.jpg';
const simCinemaMediaPixels = '/assets/cinema-sims/sim_cinema_media_pixels_1798841884017.jpg';
const simCinemaSafetyShield = '/assets/cinema-sims/sim_cinema_safety_shield_1798841884954.jpg';
const simCinemaStopmotionStudio = '/assets/cinema-sims/sim_cinema_stopmotion_studio_1798842203707.jpg';
const simCinemaAudioStudio = '/assets/cinema-sims/sim_cinema_audio_studio_1798842205255.jpg';
const simCinemaVideoDirector = '/assets/cinema-sims/sim_cinema_video_director_1798842204420.jpg';
const simCinema3dFabrication = '/assets/cinema-sims/sim_cinema_3d_fabrication_1798842206340.jpg';
const simCinemaDatabasesGrid = '/assets/cinema-sims/sim_cinema_databases_grid_1798842208469.jpg';
const simCinemaMicrobitBench = '/assets/cinema-sims/sim_cinema_microbit_bench_1798842207107.jpg';

export type CinemaBackdropId =
  | 'networks-packets'
  | 'coding-loops'
  | 'data-sensors'
  | 'media-pixels'
  | 'safety-shield'
  | 'stopmotion-studio'
  | 'audio-studio'
  | 'video-director'
  | '3d-fabrication'
  | 'databases-grid'
  | 'microbit-bench';

export interface CinematicBackdropSpec {
  id: CinemaBackdropId;
  src: string;
  alt: string;
  environmentLabel: string;
  baseScale: number;
  driftScale: number;
  objectPosition: string;
}

export const CINEMATIC_SIM_BACKDROPS: Record<CinemaBackdropId, CinematicBackdropSpec> = {
  'networks-packets': {
    id: 'networks-packets',
    src: simCinemaNetworksPackets,
    alt: 'Cinematic real-world optical network hall with brushed-titanium tablet, hovering glass router, and server tower',
    environmentLabel: 'Optical Network Hall',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
  'coding-loops': {
    id: 'coding-loops',
    src: simCinemaCodingLoops,
    alt: 'Cinematic real-world autonomous robotics testing bay with titanium rover on a glowing gold laser square track',
    environmentLabel: 'Autonomous Robotics Bay',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
  'data-sensors': {
    id: 'data-sensors',
    src: simCinemaDataSensors,
    alt: 'Cinematic real-world smart botanical conservatory with potted monstera and optical soil sensor probe',
    environmentLabel: 'Smart Botanical Conservatory',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
  'media-pixels': {
    id: 'media-pixels',
    src: simCinemaMediaPixels,
    alt: 'Cinematic real-world optical cinema bench with crystal glass prism refracting red, green, blue, and gold light beams',
    environmentLabel: 'Optical Prism & LED Lab',
    baseScale: 1.38,
    driftScale: 1.44,
    objectPosition: 'center center',
  },
  'safety-shield': {
    id: 'safety-shield',
    src: simCinemaSafetyShield,
    alt: 'Cinematic real-world digital security vault atrium with brushed-gold geometric core inside a glass force-field dome',
    environmentLabel: 'Cyber-Security Vault Atrium',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
  'stopmotion-studio': {
    id: 'stopmotion-studio',
    src: simCinemaStopmotionStudio,
    alt: 'Cinematic real-world stop-frame animation studio with titanium armature stage and carbon-fibre motion-control camera rig',
    environmentLabel: 'Stop-Frame Motion Studio',
    baseScale: 1.13,
    driftScale: 1.18,
    objectPosition: 'center center',
  },
  'audio-studio': {
    id: 'audio-studio',
    src: simCinemaAudioStudio,
    alt: 'Cinematic real-world acoustic sound design and broadcast mastering studio with condenser microphone and glass mixing console',
    environmentLabel: 'Broadcast Audio Studio',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
  'video-director': {
    id: 'video-director',
    src: simCinemaVideoDirector,
    alt: 'Cinematic real-world film production soundstage with digital cinema camera on motorized dolly rail',
    environmentLabel: 'Cinema Production Stage',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
  '3d-fabrication': {
    id: '3d-fabrication',
    src: simCinema3dFabrication,
    alt: 'Cinematic real-world architectural 3D fabrication bay with gold laser sintering beam sculpting a geometric polyhedron',
    environmentLabel: '3D Fabrication & CAD Bay',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
  'databases-grid': {
    id: 'databases-grid',
    src: simCinemaDatabasesGrid,
    alt: 'Cinematic real-world data analytics command atrium with curved optical-fibre smoked-glass table',
    environmentLabel: 'Data Analytics Command Atrium',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
  'microbit-bench': {
    id: 'microbit-bench',
    src: simCinemaMicrobitBench,
    alt: 'Cinematic real-world physical computing lab with matte-black and gold microcontroller board and braided emerald sensor leads',
    environmentLabel: 'Microcontroller Engineering Lab',
    baseScale: 1.03,
    driftScale: 1.08,
    objectPosition: 'center center',
  },
};

const SAFETY_RE =
  /\b(safety|safe|phish|privacy|password|trust|cyber|security|fake|reliable|copyright|protect)\b/i;

/**
 * Resolves the best-matching photorealistic real-world cinematic sci-fi backdrop
 * for EVERY unit and lesson across Years 3–6 (all 24 units / 144 lessons).
 */
export function resolveCinematicBackdropForLesson(
  unit?: Pick<Unit, 'id' | 'title' | 'strand' | 'yearGroup'> | null,
  lesson?: Pick<Lesson, 'title' | 'lessonNumber' | 'objectives'> | null
): CinematicBackdropSpec {
  if (!unit) {
    return CINEMATIC_SIM_BACKDROPS['networks-packets'];
  }

  const unitId = (unit.id ?? '').toLowerCase();
  const combined = [
    unit.id ?? '',
    unit.title ?? '',
    lesson?.title ?? '',
    ...(lesson?.objectives?.map((o) => o.text) ?? []),
  ]
    .join(' ')
    .toLowerCase();

  // Explicit lesson-level e-safety / privacy / phishing lessons get the vault dome
  if (SAFETY_RE.test(lesson?.title ?? '')) {
    return CINEMATIC_SIM_BACKDROPS['safety-shield'];
  }

  // Exact unit-ID mappings covering all 24 KS2 units (Years 3–6)
  if (unitId.includes('u3-sequencing')) return CINEMATIC_SIM_BACKDROPS['audio-studio'];
  if (unitId.includes('y3-u2') || unitId.includes('stop')) return CINEMATIC_SIM_BACKDROPS['stopmotion-studio'];
  if (unitId.includes('y4-u2') || unitId.includes('audio')) return CINEMATIC_SIM_BACKDROPS['audio-studio'];
  if (unitId.includes('y5-u2') || unitId.includes('video')) return CINEMATIC_SIM_BACKDROPS['video-director'];
  if (unitId.includes('y6-u2') || unitId.includes('webpage') || unitId.includes('dtp')) {
    return CINEMATIC_SIM_BACKDROPS['stopmotion-studio'];
  }
  if (unitId.includes('y4-u5') || unitId.includes('photo')) return CINEMATIC_SIM_BACKDROPS['media-pixels'];
  if (unitId.includes('y5-u5') || unitId.includes('vector')) return CINEMATIC_SIM_BACKDROPS['3d-fabrication'];
  if (unitId.includes('y6-u5') || unitId.includes('3d')) return CINEMATIC_SIM_BACKDROPS['3d-fabrication'];
  if (unitId.includes('y5-u3') || unitId.includes('physical') || unitId.includes('y6-u6') || unitId.includes('sensing')) {
    return CINEMATIC_SIM_BACKDROPS['microbit-bench'];
  }
  if (unitId.includes('y4-u4') || unitId.includes('datalogging')) return CINEMATIC_SIM_BACKDROPS['data-sensors'];
  if (
    unitId.includes('y3-u4') ||
    unitId.includes('branching') ||
    unitId.includes('y5-u4') ||
    unitId.includes('flatfile') ||
    unitId.includes('y6-u4') ||
    unitId.includes('spreadsheet')
  ) {
    return CINEMATIC_SIM_BACKDROPS['databases-grid'];
  }
  if (
    unitId.includes('y3-u1') ||
    unitId.includes('y4-u1') ||
    unitId.includes('y5-u1') ||
    unitId.includes('y6-u1')
  ) {
    return CINEMATIC_SIM_BACKDROPS['networks-packets'];
  }
  if (
    unitId.includes('y3-u6') ||
    unitId.includes('y4-u3') ||
    unitId.includes('y4-u6') ||
    unitId.includes('y5-u6') ||
    unitId.includes('y6-u3')
  ) {
    return CINEMATIC_SIM_BACKDROPS['coding-loops'];
  }

  // Keyword fallbacks for any custom or imported units
  if (/stop[\s-]?frame|animat|publish|web\s*page|site/.test(combined)) {
    return CINEMATIC_SIM_BACKDROPS['stopmotion-studio'];
  }
  if (/audio|podcast|sound|music|record/.test(combined)) {
    return CINEMATIC_SIM_BACKDROPS['audio-studio'];
  }
  if (/video|film|camera|edit/.test(combined)) {
    return CINEMATIC_SIM_BACKDROPS['video-director'];
  }
  if (/3d|tinkercad|model|vector|cad/.test(combined)) {
    return CINEMATIC_SIM_BACKDROPS['3d-fabrication'];
  }
  if (/micro:bit|microbit|physical|gpio|crumble|circuit/.test(combined)) {
    return CINEMATIC_SIM_BACKDROPS['microbit-bench'];
  }
  if (/database|spreadsheet|table|formula|branching|query/.test(combined)) {
    return CINEMATIC_SIM_BACKDROPS['databases-grid'];
  }
  if (/sensor|data\s*log|temperature|moisture|lux/.test(combined)) {
    return CINEMATIC_SIM_BACKDROPS['data-sensors'];
  }
  if (SAFETY_RE.test(combined)) {
    return CINEMATIC_SIM_BACKDROPS['safety-shield'];
  }

  const strandKey = resolveUnitStrandKey(unit as Unit);
  switch (strandKey) {
    case 'systems':
      return CINEMATIC_SIM_BACKDROPS['networks-packets'];
    case 'programming':
      return CINEMATIC_SIM_BACKDROPS['coding-loops'];
    case 'data':
      return CINEMATIC_SIM_BACKDROPS['databases-grid'];
    case 'media':
      return CINEMATIC_SIM_BACKDROPS['media-pixels'];
    default:
      return CINEMATIC_SIM_BACKDROPS['networks-packets'];
  }
}
