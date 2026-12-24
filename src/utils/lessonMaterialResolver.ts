import type { Lesson, Unit } from '../types/afl';
import { type CanonicalStrand, normaliseStrand } from './awardsAndLabHelpers';

export type UnitSimulatorId =
  // Computing Systems & Networks
  | 'systems-ipo-network'
  | 'systems-internet-trust'
  | 'systems-search-engine'
  | 'systems-packet-reassembly'
  // Creating Media
  | 'media-stop-frame'
  | 'media-desktop-publishing'
  | 'media-audio-podcast'
  | 'media-photo-editor'
  | 'media-video-storyboard'
  | 'media-vector-canvas'
  | 'media-webpage-html'
  | 'media-3d-cad'
  // Programming
  | 'prog-scratch-music'
  | 'prog-events-maze'
  | 'prog-logo-turtle'
  | 'prog-loop-game'
  | 'prog-crumble-physical'
  | 'prog-selection-quiz'
  | 'prog-variables-game'
  | 'prog-microbit-sensing'
  | 'prog-sequence-trace'
  // Data & Information
  | 'data-branching-tree'
  | 'data-logger'
  | 'data-flatfile-db'
  | 'data-spreadsheet-formula';

export type SimulatorFrameKind =
  | 'microbit'
  | 'crumble'
  | 'browser'
  | 'audio'
  | 'cad'
  | 'spreadsheet'
  | 'scratch'
  | 'datalogger'
  | 'network';

export interface ResolvedUnitSimulator {
  strand: CanonicalStrand;
  simulatorId: UnitSimulatorId;
  frameKind: SimulatorFrameKind;
}

const EXACT_UNIT_SIMULATOR_MAP: Record<string, ResolvedUnitSimulator> = {
  // Year 3
  'y3-u1-connecting': {
    strand: 'Computing Systems & Networks',
    simulatorId: 'systems-ipo-network',
    frameKind: 'network',
  },
  'y3-u2-animation': {
    strand: 'Creating Media',
    simulatorId: 'media-stop-frame',
    frameKind: 'network',
  },
  'y3-u3-sequencing': {
    strand: 'Programming',
    simulatorId: 'prog-scratch-music',
    frameKind: 'scratch',
  },
  'y3-u4-branching': {
    strand: 'Data & Information',
    simulatorId: 'data-branching-tree',
    frameKind: 'network',
  },
  'y3-u5-dtp': {
    strand: 'Creating Media',
    simulatorId: 'media-desktop-publishing',
    frameKind: 'network',
  },
  'y3-u6-events': {
    strand: 'Programming',
    simulatorId: 'prog-events-maze',
    frameKind: 'scratch',
  },

  // Year 4
  'y4-u1-internet': {
    strand: 'Computing Systems & Networks',
    simulatorId: 'systems-internet-trust',
    frameKind: 'network',
  },
  'y4-u2-audio': {
    strand: 'Creating Media',
    simulatorId: 'media-audio-podcast',
    frameKind: 'audio',
  },
  'y4-u3-logo': {
    strand: 'Programming',
    simulatorId: 'prog-logo-turtle',
    frameKind: 'scratch',
  },
  'y4-u4-datalogging': {
    strand: 'Data & Information',
    simulatorId: 'data-logger',
    frameKind: 'datalogger',
  },
  'y4-u5-photo': {
    strand: 'Creating Media',
    simulatorId: 'media-photo-editor',
    frameKind: 'network',
  },
  'y4-u6-rep-games': {
    strand: 'Programming',
    simulatorId: 'prog-loop-game',
    frameKind: 'scratch',
  },

  // Year 5
  'y5-u1-systems': {
    strand: 'Computing Systems & Networks',
    simulatorId: 'systems-search-engine',
    frameKind: 'network',
  },
  'y5-u2-video': {
    strand: 'Creating Media',
    simulatorId: 'media-video-storyboard',
    frameKind: 'network',
  },
  'y5-u3-physical': {
    strand: 'Programming',
    simulatorId: 'prog-crumble-physical',
    frameKind: 'crumble',
  },
  'y5-u4-flatfile': {
    strand: 'Data & Information',
    simulatorId: 'data-flatfile-db',
    frameKind: 'network',
  },
  'y5-u5-vector': {
    strand: 'Creating Media',
    simulatorId: 'media-vector-canvas',
    frameKind: 'network',
  },
  'y5-u6-quizzes': {
    strand: 'Programming',
    simulatorId: 'prog-selection-quiz',
    frameKind: 'scratch',
  },

  // Year 6
  'y6-u1-communication': {
    strand: 'Computing Systems & Networks',
    simulatorId: 'systems-packet-reassembly',
    frameKind: 'network',
  },
  'y6-u2-webpage': {
    strand: 'Creating Media',
    simulatorId: 'media-webpage-html',
    frameKind: 'browser',
  },
  'y6-u3-variables': {
    strand: 'Programming',
    simulatorId: 'prog-variables-game',
    frameKind: 'scratch',
  },
  'y6-u4-spreadsheets': {
    strand: 'Data & Information',
    simulatorId: 'data-spreadsheet-formula',
    frameKind: 'spreadsheet',
  },
  'y6-u5-3dmodelling': {
    strand: 'Creating Media',
    simulatorId: 'media-3d-cad',
    frameKind: 'cad',
  },
  'y6-u6-sensing': {
    strand: 'Programming',
    simulatorId: 'prog-microbit-sensing',
    frameKind: 'microbit',
  },
};

/**
 * Deterministically resolves the exact strand, simulator lab, and hardware frame
 * for a given KS2 Computing unit. Exact unit ID lookup always takes precedence
 * so a topic can never accidentally load another unit's simulator.
 */
export function resolveUnitSimulator(unit: Unit, lesson?: Lesson | null): ResolvedUnitSimulator {
  const exact = EXACT_UNIT_SIMULATOR_MAP[unit.id];
  if (exact) {
    return exact;
  }

  const strand = normaliseStrand(unit.strand, unit.title);
  const key = `${unit.id} ${unit.title} ${unit.softwareTool ?? ''}`.toLowerCase();

  if (strand === 'Computing Systems & Networks') {
    if (key.includes('communication') || key.includes('packet')) {
      return { strand, simulatorId: 'systems-packet-reassembly', frameKind: 'network' };
    }
    if (key.includes('search')) {
      return { strand, simulatorId: 'systems-search-engine', frameKind: 'network' };
    }
    if (key.includes('internet')) {
      return { strand, simulatorId: 'systems-internet-trust', frameKind: 'network' };
    }
    return { strand, simulatorId: 'systems-ipo-network', frameKind: 'network' };
  }

  if (strand === 'Programming') {
    if (key.includes('crumble') || key.includes('physical')) {
      return { strand, simulatorId: 'prog-crumble-physical', frameKind: 'crumble' };
    }
    if (key.includes('micro:bit') || key.includes('microbit') || key.includes('sensing')) {
      return { strand, simulatorId: 'prog-microbit-sensing', frameKind: 'microbit' };
    }
    if (key.includes('logo') || lesson?.visualPreview?.kind === 'logo') {
      return { strand, simulatorId: 'prog-logo-turtle', frameKind: 'scratch' };
    }
    if (key.includes('variable')) {
      return { strand, simulatorId: 'prog-variables-game', frameKind: 'scratch' };
    }
    if (key.includes('quiz')) {
      return { strand, simulatorId: 'prog-selection-quiz', frameKind: 'scratch' };
    }
    if (key.includes('rep-games') || key.includes('repetition in games')) {
      return { strand, simulatorId: 'prog-loop-game', frameKind: 'scratch' };
    }
    if (key.includes('event')) {
      return { strand, simulatorId: 'prog-events-maze', frameKind: 'scratch' };
    }
    if (key.includes('sequencing') || key.includes('sound')) {
      return { strand, simulatorId: 'prog-scratch-music', frameKind: 'scratch' };
    }
    return { strand, simulatorId: 'prog-sequence-trace', frameKind: 'scratch' };
  }

  if (strand === 'Data & Information') {
    if (key.includes('spreadsheet') || key.includes('excel') || unit.yearGroup === 'Year 6') {
      return { strand, simulatorId: 'data-spreadsheet-formula', frameKind: 'spreadsheet' };
    }
    if (key.includes('flatfile') || key.includes('flat-file') || unit.yearGroup === 'Year 5') {
      return { strand, simulatorId: 'data-flatfile-db', frameKind: 'network' };
    }
    if (key.includes('datalogging') || key.includes('logging') || unit.yearGroup === 'Year 4') {
      return { strand, simulatorId: 'data-logger', frameKind: 'datalogger' };
    }
    return { strand, simulatorId: 'data-branching-tree', frameKind: 'network' };
  }

  // Creating Media
  if (key.includes('audio') || key.includes('podcast') || key.includes('audacity')) {
    return { strand, simulatorId: 'media-audio-podcast', frameKind: 'audio' };
  }
  if (key.includes('video') || key.includes('clipchamp') || key.includes('imovie')) {
    return { strand, simulatorId: 'media-video-storyboard', frameKind: 'network' };
  }
  if (key.includes('webpage') || key.includes('web page') || key.includes('google sites')) {
    return { strand, simulatorId: 'media-webpage-html', frameKind: 'browser' };
  }
  if (key.includes('dtp') || key.includes('desktop') || key.includes('publishing')) {
    return { strand, simulatorId: 'media-desktop-publishing', frameKind: 'network' };
  }
  if (key.includes('photo') || key.includes('paint.net') || key.includes('photopea')) {
    return { strand, simulatorId: 'media-photo-editor', frameKind: 'network' };
  }
  if (key.includes('vector') || key.includes('vectr')) {
    return { strand, simulatorId: 'media-vector-canvas', frameKind: 'network' };
  }
  if (key.includes('3d') || key.includes('tinkercad')) {
    return { strand, simulatorId: 'media-3d-cad', frameKind: 'cad' };
  }
  return { strand, simulatorId: 'media-stop-frame', frameKind: 'network' };
}

/**
 * Ensures a lesson's vocabulary spotlight stays strictly focused on the active lesson
 * and never leaks unrelated unit terms when matching keywords exist.
 */
export function getLessonScopedWordWall(unit: Unit, lesson: Lesson | null) {
  const allTerms = unit.wordWall ?? [];
  if (!lesson || allTerms.length === 0) return allTerms;
  const haystack = [
    lesson.title,
    lesson.learningObjective,
    lesson.quickTip,
    lesson.homePack?.bigIdea ?? '',
    ...(lesson.objectives ?? []).map((o) => o.text),
    ...(lesson.homePack?.stepByStep ?? []),
  ]
    .join(' ')
    .toLowerCase();

  const matched = allTerms.filter((entry) => haystack.includes(entry.term.toLowerCase()));
  if (matched.length > 0) return matched;
  // Deterministic 2–3 term slice per lesson number so each lesson has focused vocabulary
  const start = ((Math.max(1, lesson.lessonNumber) - 1) * 2) % allTerms.length;
  const picked = [];
  for (let i = 0; i < Math.min(3, allTerms.length); i++) {
    picked.push(allTerms[(start + i) % allTerms.length]);
  }
  return picked;
}
