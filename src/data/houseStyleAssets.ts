import type { Unit, YearGroup } from '../types/afl';

export const HOUSE_STYLE_LOGOS = {
  emblem: '/assets/house-style/01-logos-and-lockups/mycomputing-emblem-transparent-2048px.png',
  stacked: '/assets/house-style/01-logos-and-lockups/mycomputing-stacked-transparent-2048px.png',
  stacked2048: '/assets/house-style/01-logos-and-lockups/mycomputing-stacked-transparent-2048px.png',
  emblemSvg: '/assets/house-style/01-logos-and-lockups/mycomputing-logic-prism-master.svg',
} as const;

export const HOUSE_STYLE_CRESTS = {
  nisWestBay: '/assets/house-style/05-official-crests/nis-west-bay-crest-transparent.png',
  newtonGroup: '/assets/house-style/05-official-crests/newton-group-crest-transparent.png',
} as const;

export const HOUSE_STYLE_VISUALS = {
  heroAtelier: '/assets/house-style/06-studio-visuals/hero-computing-atelier.jpg',
  classroomScene: '/assets/house-style/06-studio-visuals/classroom-studio-scene.jpg',
  printStationery: '/assets/house-style/06-studio-visuals/print-stationery-suite.jpg',
  emblemSculpture: '/assets/house-style/06-studio-visuals/brand-emblem-sculpture.jpg',
} as const;

export const HOUSE_STYLE_TEMPLATES = {
  afl: '/assets/house-style/04-ui-and-print-templates-svg/mycomputing-template-afl.svg',
  certificate: '/assets/house-style/04-ui-and-print-templates-svg/mycomputing-template-certificate.svg',
  controls: '/assets/house-style/04-ui-and-print-templates-svg/mycomputing-template-controls.svg',
  poster: '/assets/house-style/04-ui-and-print-templates-svg/mycomputing-template-poster.svg',
  printables: '/assets/house-style/04-ui-and-print-templates-svg/mycomputing-template-printables.svg',
  quiz: '/assets/house-style/04-ui-and-print-templates-svg/mycomputing-template-quiz.svg',
  web: '/assets/house-style/04-ui-and-print-templates-svg/mycomputing-template-web.svg',
} as const;

export type HouseStyleIconId =
  | 'afl-grid'
  | 'revision-hub'
  | 'word-wall'
  | 'mini-game'
  | 'debugging-checklist'
  | 'live-demo'
  | 'misconception-alert'
  | 'bulk-printer'
  | 'network-switch'
  | 'data-packets'
  | 'reliability-shield'
  | 'stop-frame'
  | 'audio-waveform'
  | 'viewcube-3d'
  | 'scratch-blocks'
  | 'loop-selection'
  | 'microbit-matrix'
  | 'branching-tree'
  | 'data-logger'
  | 'spreadsheet-formula'
  | 'status-emerging'
  | 'status-expected'
  | 'verified-green'
  | 'exceeding-diamond'
  | 'star-of-week'
  | 'greater-depth-pioneer'
  | 'digital-creator-pledge'
  | 'cyber-smart';

export const HOUSE_STYLE_ICONS: Record<HouseStyleIconId, string> = {
  'afl-grid': '/assets/house-style/02-icons-svg/mycomputing-icon-afl-grid.svg',
  'revision-hub': '/assets/house-style/02-icons-svg/mycomputing-icon-revision-hub.svg',
  'word-wall': '/assets/house-style/02-icons-svg/mycomputing-icon-word-wall.svg',
  'mini-game': '/assets/house-style/02-icons-svg/mycomputing-icon-mini-game.svg',
  'debugging-checklist': '/assets/house-style/02-icons-svg/mycomputing-icon-debugging-checklist.svg',
  'live-demo': '/assets/house-style/02-icons-svg/mycomputing-icon-live-demo.svg',
  'misconception-alert': '/assets/house-style/02-icons-svg/mycomputing-icon-misconception-alert.svg',
  'bulk-printer': '/assets/house-style/02-icons-svg/mycomputing-icon-bulk-printer.svg',
  'network-switch': '/assets/house-style/02-icons-svg/mycomputing-icon-network-switch.svg',
  'data-packets': '/assets/house-style/02-icons-svg/mycomputing-icon-data-packets.svg',
  'reliability-shield': '/assets/house-style/02-icons-svg/mycomputing-icon-reliability-shield.svg',
  'stop-frame': '/assets/house-style/02-icons-svg/mycomputing-icon-stop-frame.svg',
  'audio-waveform': '/assets/house-style/02-icons-svg/mycomputing-icon-audio-waveform.svg',
  'viewcube-3d': '/assets/house-style/02-icons-svg/mycomputing-icon-viewcube-3d.svg',
  'scratch-blocks': '/assets/house-style/02-icons-svg/mycomputing-icon-scratch-blocks.svg',
  'loop-selection': '/assets/house-style/02-icons-svg/mycomputing-icon-loop-selection.svg',
  'microbit-matrix': '/assets/house-style/02-icons-svg/mycomputing-icon-microbit-matrix.svg',
  'branching-tree': '/assets/house-style/02-icons-svg/mycomputing-icon-branching-tree.svg',
  'data-logger': '/assets/house-style/02-icons-svg/mycomputing-icon-data-logger.svg',
  'spreadsheet-formula': '/assets/house-style/02-icons-svg/mycomputing-icon-spreadsheet-formula.svg',
  'status-emerging': '/assets/house-style/02-icons-svg/mycomputing-icon-status-emerging.svg',
  'status-expected': '/assets/house-style/02-icons-svg/mycomputing-icon-status-expected.svg',
  'verified-green': '/assets/house-style/02-icons-svg/mycomputing-icon-verified-green.svg',
  'exceeding-diamond': '/assets/house-style/02-icons-svg/mycomputing-icon-exceeding-diamond.svg',
  'star-of-week': '/assets/house-style/02-icons-svg/mycomputing-icon-star-of-week.svg',
  'greater-depth-pioneer': '/assets/house-style/02-icons-svg/mycomputing-icon-greater-depth-pioneer.svg',
  'digital-creator-pledge': '/assets/house-style/02-icons-svg/mycomputing-icon-digital-creator-pledge.svg',
  'cyber-smart': '/assets/house-style/02-icons-svg/mycomputing-icon-cyber-smart.svg',
};

export const HOUSE_STYLE_UNIT_BLUEPRINTS: Record<string, string> = {
  'y3-u1': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y3-u1-networks.svg',
  'y3-u2': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y3-u2-media.svg',
  'y3-u3': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y3-u3-programming.svg',
  'y3-u4': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y3-u4-data.svg',
  'y3-u5': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y3-u5-media.svg',
  'y3-u6': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y3-u6-programming.svg',
  'y4-u1': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y4-u1-networks.svg',
  'y4-u2': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y4-u2-media.svg',
  'y4-u3': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y4-u3-programming.svg',
  'y4-u4': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y4-u4-data.svg',
  'y4-u5': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y4-u5-media.svg',
  'y4-u6': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y4-u6-programming.svg',
  'y5-u1': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y5-u1-networks.svg',
  'y5-u2': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y5-u2-media.svg',
  'y5-u3': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y5-u3-programming.svg',
  'y5-u4': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y5-u4-data.svg',
  'y5-u5': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y5-u5-media.svg',
  'y5-u6': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y5-u6-programming.svg',
  'y6-u1': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y6-u1-networks.svg',
  'y6-u2': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y6-u2-media.svg',
  'y6-u3': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y6-u3-programming.svg',
  'y6-u4': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y6-u4-data.svg',
  'y6-u5': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y6-u5-media.svg',
  'y6-u6': '/assets/house-style/03-curriculum-units-svg/mycomputing-unit-y6-u6-programming.svg',
};

const YEAR_PREFIX: Record<YearGroup, string> = {
  'Year 3': 'y3',
  'Year 4': 'y4',
  'Year 5': 'y5',
  'Year 6': 'y6',
};

/**
 * Resolves a local 16:9 Curriculum Unit Blueprint SVG for any Year 3–6 unit.
 */
export function getLocalUnitBlueprintSvg(unit: Pick<Unit, 'id' | 'yearGroup' | 'title'>): string | null {
  const idMatch = unit.id.toLowerCase().match(/y([3-6])-u([1-6])/);
  if (idMatch) {
    const key = `y${idMatch[1]}-u${idMatch[2]}`;
    if (HOUSE_STYLE_UNIT_BLUEPRINTS[key]) return HOUSE_STYLE_UNIT_BLUEPRINTS[key];
  }

  const yr = YEAR_PREFIX[unit.yearGroup];
  if (!yr) return null;

  const titleLower = unit.title.toLowerCase();
  const unitNumMatch = titleLower.match(/unit\s*([1-6])/);
  if (unitNumMatch) {
    const key = `${yr}-u${unitNumMatch[1]}`;
    if (HOUSE_STYLE_UNIT_BLUEPRINTS[key]) return HOUSE_STYLE_UNIT_BLUEPRINTS[key];
  }

  // Fallback by topic keywords
  if (titleLower.includes('connecting') || titleLower.includes('internet') || titleLower.includes('searching') || titleLower.includes('communication')) {
    return HOUSE_STYLE_UNIT_BLUEPRINTS[`${yr}-u1`] ?? null;
  }
  if (titleLower.includes('stop-frame') || titleLower.includes('audio') || titleLower.includes('video') || titleLower.includes('webpage')) {
    return HOUSE_STYLE_UNIT_BLUEPRINTS[`${yr}-u2`] ?? null;
  }
  if (titleLower.includes('sequencing') || titleLower.includes('shapes') || titleLower.includes('physical') || titleLower.includes('variables')) {
    return HOUSE_STYLE_UNIT_BLUEPRINTS[`${yr}-u3`] ?? null;
  }
  if (titleLower.includes('branching') || titleLower.includes('logging') || titleLower.includes('flat-file') || titleLower.includes('spreadsheet')) {
    return HOUSE_STYLE_UNIT_BLUEPRINTS[`${yr}-u4`] ?? null;
  }
  if (titleLower.includes('desktop') || titleLower.includes('photo') || titleLower.includes('vector') || titleLower.includes('3d')) {
    return HOUSE_STYLE_UNIT_BLUEPRINTS[`${yr}-u5`] ?? null;
  }
  if (titleLower.includes('events') || titleLower.includes('repetition in games') || titleLower.includes('quizzes') || titleLower.includes('sensing')) {
    return HOUSE_STYLE_UNIT_BLUEPRINTS[`${yr}-u6`] ?? null;
  }

  return null;
}

/**
 * Resolves the official custom curriculum icon SVG ID for any unit.
 */
export function getUnitCurriculumIconId(unit: Pick<Unit, 'title' | 'strand' | 'softwareTool'>): HouseStyleIconId {
  const combined = `${unit.title} ${unit.strand ?? ''} ${unit.softwareTool ?? ''}`.toLowerCase();
  if (combined.includes('packet') || combined.includes('communication') || combined.includes('ip') || combined.includes('dns')) return 'data-packets';
  if (combined.includes('reliability') || combined.includes('safety')) return 'reliability-shield';
  if (combined.includes('network') || combined.includes('internet') || combined.includes('connecting') || combined.includes('searching')) return 'network-switch';
  if (combined.includes('audio') || combined.includes('podcast') || combined.includes('audacity')) return 'audio-waveform';
  if (combined.includes('3d') || combined.includes('tinkercad') || combined.includes('vector')) return 'viewcube-3d';
  if (combined.includes('stop-frame') || combined.includes('animation') || combined.includes('video') || combined.includes('photo') || combined.includes('webpage') || combined.includes('desktop')) return 'stop-frame';
  if (combined.includes('micro:bit') || combined.includes('microbit') || combined.includes('crumble') || combined.includes('sensing') || combined.includes('physical')) return 'microbit-matrix';
  if (combined.includes('repetition') || combined.includes('selection') || combined.includes('loop') || combined.includes('quiz') || combined.includes('logo') || combined.includes('variable')) return 'loop-selection';
  if (combined.includes('scratch') || combined.includes('programming') || combined.includes('sequencing') || combined.includes('events')) return 'scratch-blocks';
  if (combined.includes('spreadsheet') || combined.includes('formula') || combined.includes('sheets') || combined.includes('excel')) return 'spreadsheet-formula';
  if (combined.includes('logging') || combined.includes('sensor') || combined.includes('flat-file')) return 'data-logger';
  if (combined.includes('branching') || combined.includes('database') || combined.includes('data')) return 'branching-tree';
  return 'revision-hub';
}
