/**
 * Newton International School West Bay - Class Colour Names Mapping
 * Maps KS2 class codes (e.g. 3B, 5C, 4E, 6A) to their official class colour names:
 * A: Amber, B: Bronze, C: Crimson, E: Emerald, G: Gold, I: Indigo,
 * J: Jade, O: Orange, P: Purple, R: Ruby, S: Sapphire, T: Teal, V: Violet.
 */

export const CLASS_COLOUR_SUFFIX_MAP: Record<string, string> = {
  A: 'Amber',
  B: 'Bronze',
  C: 'Crimson',
  E: 'Emerald',
  G: 'Gold',
  I: 'Indigo',
  J: 'Jade',
  O: 'Orange',
  P: 'Purple',
  R: 'Ruby',
  S: 'Sapphire',
  T: 'Teal',
  V: 'Violet',
};

/**
 * Extracts colour name for a class code (e.g., '5C' -> 'Crimson', '3B' -> 'Bronze').
 */
export function getClassColourName(classCode?: string | null): string | null {
  if (!classCode) return null;
  const match = classCode.trim().match(/^[0-9]+([A-Za-z])/);
  if (!match) return null;
  const letter = match[1].toUpperCase();
  return CLASS_COLOUR_SUFFIX_MAP[letter] ?? null;
}

/**
 * Returns formatted class colour label (e.g. '5C' -> '5 Crimson', '3B' -> '3 Bronze').
 */
export function getClassColourLabel(classCode?: string | null): string {
  if (!classCode) return '';
  const trimmed = classCode.trim();
  const match = trimmed.match(/^([0-9]+)([A-Za-z])/);
  if (!match) return trimmed;
  const yearNum = match[1];
  const letter = match[2].toUpperCase();
  const colour = CLASS_COLOUR_SUFFIX_MAP[letter];
  if (!colour) return trimmed;
  return `${yearNum} ${colour}`;
}

/**
 * Formats full class display with code and colour (e.g. '5C · 5 Crimson', '3B · 3 Bronze').
 */
export function formatClassDisplayName(classCode?: string | null): string {
  if (!classCode) return '';
  const label = getClassColourLabel(classCode);
  if (label && label !== classCode.trim()) {
    return `${classCode.trim()} · ${label}`;
  }
  return classCode.trim();
}

/**
 * Formats option label for class dropdowns (e.g. '5C · 5 Crimson (Year 5)').
 */
export function formatClassOptionLabel(classCode: string, yearGroup?: string): string {
  const display = formatClassDisplayName(classCode);
  if (yearGroup) {
    return `${display} (${yearGroup})`;
  }
  return display;
}
