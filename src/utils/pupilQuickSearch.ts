import type { Lesson, Unit } from '../types/afl';

export type PupilSearchCategory = 'lesson' | 'vocabulary' | 'game' | 'badge';

export interface PupilQuickSearchItem {
  id: string;
  category: PupilSearchCategory;
  title: string;
  subtitle: string;
  keywords: string;
  unitId?: string;
  lessonId?: string;
  gameId?: string;
}

export interface PupilSearchScopeInput {
  yearGroup: string;
  units: readonly Unit[];
  lessons: readonly Lesson[];
  earnedBadgeTitles?: readonly string[];
}

const KS2_PRACTICE_GAMES: ReadonlyArray<{ id: string; title: string; subtitle: string; keywords: string }> = [
  {
    id: 'bug-buster',
    title: 'Bug Buster Firewall Defence',
    subtitle: 'Practice & Lab · Debug logic & cyber-safety arcade',
    keywords: 'game arcade debug bug buster firewall safety',
  },
  {
    id: 'packet-dash',
    title: 'Packet Dash Network Runner',
    subtitle: 'Practice & Lab · Route data packets across Wi-Fi & servers',
    keywords: 'game arcade network packet router wifi internet',
  },
  {
    id: 'pixel-forge',
    title: 'Pixel Forge Racer',
    subtitle: 'Practice & Lab · Bitmap grids, RGB colour & binary',
    keywords: 'game arcade pixel bitmap rgb colour media',
  },
  {
    id: 'maze-rover',
    title: 'Maze Rover Algorithm Quest',
    subtitle: 'Practice & Lab · Sequences, repeat loops & selection',
    keywords: 'game arcade coding algorithm loop repeat maze',
  },
];

const PASSPORT_BADGES: ReadonlyArray<{ id: string; title: string; subtitle: string; keywords: string }> = [
  {
    id: 'screen-smart-explorer',
    title: 'Screen-Smart Explorer',
    subtitle: 'My Passport · Healthy screen habits & 20-20-20 eye breaks',
    keywords: 'badge wellness posture eye break screen smart passport',
  },
  {
    id: 'debugging-detective',
    title: 'Debugging Detective',
    subtitle: 'My Passport · Testing & fixing computing algorithms',
    keywords: 'badge debug coding bug journal passport',
  },
  {
    id: 'cyber-guardian',
    title: 'Cyber Guardian',
    subtitle: 'My Passport · Spotting phishing & keeping passwords safe',
    keywords: 'badge safety phishing privacy password passport',
  },
];

/**
 * Builds a strictly year-group-scoped search index for a KS2 pupil
 * (lessons, vocabulary terms, mini-games, and passport badges only — zero cross-pupil or staff data).
 */
export function buildPupilQuickSearchIndex(input: PupilSearchScopeInput): PupilQuickSearchItem[] {
  const items: PupilQuickSearchItem[] = [];
  const yearUnits = input.units.filter((u) => u.yearGroup === input.yearGroup);
  const yearUnitIds = new Set(yearUnits.map((u) => u.id));

  for (const unit of yearUnits) {
    for (const word of unit.wordWall ?? []) {
      items.push({
        id: `vocab::${unit.id}::${word.term}`,
        category: 'vocabulary',
        title: word.term,
        subtitle: `${unit.title} · ${word.definition.slice(0, 72)}`,
        keywords: `${word.term} ${word.definition} ${unit.title} ${unit.strand ?? ''}`.toLowerCase(),
        unitId: unit.id,
      });
    }
  }

  for (const lesson of input.lessons) {
    if (!yearUnitIds.has(lesson.unitId)) continue;
    const unit = yearUnits.find((u) => u.id === lesson.unitId);
    items.push({
      id: `lesson::${lesson.id}`,
      category: 'lesson',
      title: `L${lesson.lessonNumber}: ${lesson.title}`,
      subtitle: `${unit?.title ?? input.yearGroup} · Today's Lesson`,
      keywords: `${lesson.title} ${lesson.learningObjective ?? ''} ${unit?.title ?? ''} lesson ${lesson.lessonNumber}`.toLowerCase(),
      unitId: lesson.unitId,
      lessonId: lesson.id,
    });
  }

  for (const game of KS2_PRACTICE_GAMES) {
    items.push({
      id: `game::${game.id}`,
      category: 'game',
      title: game.title,
      subtitle: game.subtitle,
      keywords: game.keywords,
      gameId: game.id,
    });
  }

  const earnedSet = new Set((input.earnedBadgeTitles ?? []).map((b) => b.toLowerCase()));
  for (const badge of PASSPORT_BADGES) {
    const earned = earnedSet.has(badge.title.toLowerCase());
    items.push({
      id: `badge::${badge.id}`,
      category: 'badge',
      title: badge.title,
      subtitle: earned ? `${badge.subtitle} · Earned ✓` : badge.subtitle,
      keywords: badge.keywords,
    });
  }

  return items;
}

/**
 * Filters pupil-scoped search items cleanly by query tokens.
 */
export function searchPupilPortalItems(
  items: readonly PupilQuickSearchItem[],
  query: string,
  limit = 16
): PupilQuickSearchItem[] {
  const cleaned = query.trim().toLowerCase();
  if (!cleaned) {
    return items.slice(0, limit);
  }
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: PupilQuickSearchItem; score: number }> = [];

  for (const item of items) {
    const haystack = `${item.title.toLowerCase()} ${item.subtitle.toLowerCase()} ${item.keywords}`;
    if (!tokens.every((tok) => haystack.includes(tok))) continue;
    const titleLower = item.title.toLowerCase();
    const score = titleLower.startsWith(cleaned)
      ? 100
      : titleLower.includes(cleaned)
        ? 75
        : 40;
    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));
  return scored.slice(0, limit).map((s) => s.item);
}
