import type { Lesson, Unit } from '../types/afl';
import type { GameHubCardId } from '../components/pupil/GameHubView';

export type StudioActivityId =
  | 'sadu'
  | 'quest2027'
  | 'packets'
  | 'codedoctor'
  | 'aidetective'
  | 'minerals'
  | 'binary'
  | 'cyber';

interface TopicSignals {
  id: string;
  strand: string;
  text: string;
  isProgramming: boolean;
  isNetworks: boolean;
  isData: boolean;
  isCreatingMedia: boolean;
  isWebpage: boolean;
  isSpreadsheet: boolean;
  isPhysicalOrSensing: boolean;
  isBinaryOrHardware: boolean;
  isOnlineSafety: boolean;
  isPatternOrRepetition: boolean;
}

function getTopicSignals(unit?: Unit | null, lesson?: Lesson | null): TopicSignals {
  const id = (unit?.id ?? '').toLowerCase();
  const strand = (unit?.strand ?? '').toLowerCase();
  const text = [
    unit?.id ?? '',
    unit?.title ?? '',
    unit?.strand ?? '',
    unit?.softwareTool ?? '',
    lesson?.title ?? '',
    lesson?.learningObjective ?? '',
    ...(unit?.wordWall?.map((w) => w.term) ?? []),
  ]
    .join(' ')
    .toLowerCase();

  const isProgramming =
    strand.includes('programming') ||
    /\b(scratch|logo|algorithm|sequence|sequencing|repetition|repeat|loop|selection|variable|variables|debug|debugging|micro:bit|crumble|sensing|code|coding|program|programme)\b/.test(
      text
    );

  const isNetworks =
    strand.includes('network') ||
    strand.includes('systems') ||
    /\b(network|internet|router|switch|packet|world wide web|server|search engine|ip address|communication|connecting computers)\b/.test(
      text
    );

  const isData =
    strand.includes('data') ||
    /\b(data|database|branching|flat-file|spreadsheet|formula|cell|sensor|logging|record|field|table|chart)\b/.test(
      text
    );

  const isCreatingMedia =
    strand.includes('creating media') ||
    /\b(animation|stop-frame|desktop publishing|dtp|audio|podcast|photo|video|vector|3d model|tinkercad|webpage|website)\b/.test(
      text
    );

  const isWebpage =
    id.includes('webpage') ||
    /\b(webpage|website|html|hyperlink|navigation|copyright|google sites)\b/.test(text);

  const isSpreadsheet =
    id.includes('spreadsheet') || /\b(spreadsheet|formula|sum|cell reference)\b/.test(text);

  const isPhysicalOrSensing =
    id.includes('physical') ||
    id.includes('sensing') ||
    /\b(micro:bit|crumble|sensor|microcontroller|led matrix|buzzer|circuit)\b/.test(text);

  // Binary Blitz is specifically about 1s & 0s, binary place values, digital signals & data representation.
  // Keep it strictly for units involving binary/digital data, upper-KS2 systems/data transfer, or physical microcontrollers.
  const isBinaryOrHardware =
    isPhysicalOrSensing ||
    id.includes('y5-u1-systems') ||
    id.includes('y6-u1-communication') ||
    id.includes('y4-u4-datalogging') ||
    id.includes('y5-u4-flatfile') ||
    id.includes('y6-u4-spreadsheets') ||
    /\b(binary|bit|bytes|logic gate|0s and 1s|digital signal|ip address|micro:bit|crumble|sensor)\b/.test(
      text
    );

  const isOnlineSafety =
    isNetworks ||
    isWebpage ||
    /\b(phish|phishing|e-safety|online safety|password|cyber|privacy|safe search|copyright|credibility|fake|trustworthy|share online|collaboration)\b/.test(
      text
    );

  const isPatternOrRepetition =
    id.includes('logo') ||
    id.includes('rep-games') ||
    id.includes('vector') ||
    id.includes('dtp') ||
    id.includes('3dmodelling') ||
    /\b(repeat|repetition|pattern|symmetry|shape|geometry|loop|vector|design)\b/.test(text);

  return {
    id,
    strand,
    text,
    isProgramming,
    isNetworks,
    isData,
    isCreatingMedia,
    isWebpage,
    isSpreadsheet,
    isPhysicalOrSensing,
    isBinaryOrHardware,
    isOnlineSafety,
    isPatternOrRepetition,
  };
}

/**
 * Returns ONLY the Game Hub games that match the pupil's active unit and lesson.
 *
 * - Treasure Hunt & Sky Dash generate every question directly from the current lesson,
 *   so they are always relevant to whatever topic the class is studying.
 * - Topic-specific arcade games (Binary Blitz, Algorithm Maze Runner, Phish or Safe?,
 *   Bug Buster Defence, Vault Heist) appear strictly when they match the unit topic.
 */
export function getRelevantGamesForTopic(
  unit?: Unit | null,
  lesson?: Lesson | null
): GameHubCardId[] {
  // Always available: curriculum question games built directly from this lesson's content
  const relevant: GameHubCardId[] = ['treasure', 'skydash'];

  if (!unit && !lesson) {
    return relevant;
  }

  const s = getTopicSignals(unit, lesson);

  if (s.isProgramming || s.isWebpage || s.isSpreadsheet) {
    relevant.push('bugbuster');
  }

  if (s.isProgramming || s.isNetworks || s.isData || s.isWebpage) {
    relevant.push('vault');
  }

  if (s.isProgramming) {
    relevant.push('maze-runner');
  }

  if (s.isOnlineSafety) {
    relevant.push('phish-guard');
  }

  if (s.isBinaryOrHardware) {
    relevant.push('binary-blitz');
  }

  return relevant;
}

/**
 * Returns a short, natural British English explanation of why the shown games fit this unit.
 */
export function getTopicGamesCaption(unit?: Unit | null): string {
  if (!unit) {
    return 'Showing games matched to your current Computing lesson.';
  }
  return `Showing only games that match ${unit.title}. Other topic games appear when your class studies those units.`;
}

/**
 * Filters Creative Studio labs so specialist tools (such as Binary & Logic Gates or
 * Packet Post Office) appear only when they relate to the pupil's active unit.
 */
export function getRelevantStudioTabsForTopic(
  unit?: Unit | null,
  lesson?: Lesson | null
): StudioActivityId[] {
  if (!unit && !lesson) {
    return ['quest2027', 'minerals', 'sadu', 'aidetective'];
  }

  const s = getTopicSignals(unit, lesson);
  const tabs: StudioActivityId[] = [];

  if (s.isPatternOrRepetition || s.isCreatingMedia || s.isProgramming) {
    tabs.push('sadu');
  }
  if (s.isNetworks) {
    tabs.push('packets');
  }
  if (s.isProgramming || s.isWebpage || s.isSpreadsheet) {
    tabs.push('codedoctor');
  }
  if (s.isBinaryOrHardware) {
    tabs.push('binary');
  }
  if (s.isOnlineSafety) {
    tabs.push('cyber');
  }
  if (s.isNetworks || s.isData || s.isWebpage || s.isCreatingMedia) {
    tabs.push('aidetective');
  }

  // Always include the school competition warm-up & class kudos/minerals
  tabs.push('quest2027', 'minerals');

  return Array.from(new Set(tabs));
}

/**
 * Safely requests native browser full-screen mode (with silent fallback when
 * blocked by iframe policies or unsupported mobile browsers like iOS Safari).
 */
export function requestSafeFullscreen(target?: HTMLElement | null): void {
  if (typeof document === 'undefined') return;
  try {
    if (document.fullscreenElement) return;
    const el = (target ?? document.documentElement) as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (typeof el.requestFullscreen === 'function') {
      const p = el.requestFullscreen();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Graceful fallback: GameChildWindow already covers 100% of the viewport
        });
      }
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      el.webkitRequestFullscreen();
    }
  } catch {
    // Graceful fallback
  }
}

export function exitSafeFullscreen(): void {
  if (typeof document === 'undefined') return;
  try {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      const p = doc.exitFullscreen();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      doc.webkitExitFullscreen();
    }
  } catch {
    // Ignore
  }
}
