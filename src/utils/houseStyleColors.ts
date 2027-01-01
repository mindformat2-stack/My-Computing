import { HOUSE_STRANDS } from '../config/houseStyleTheme';
import { HOUSE_STYLE_TOKENS } from '../data/brandStudioLinks';

/**
 * MyComputing — Single Source of Truth for Semantic House-Style Colours
 * Newton International School West Bay · Think · Code · Create
 *
 * Every colour across the platform is anchored to Royal Blue (#1E3A8A),
 * Deep Navy (#0F172A), and Warm Gold (#F59E0B), bound to both a KS2 Computing
 * strand and a clear functional meaning so pupils and teachers can read the UI at a glance:
 * - Cobalt Signal   (#2554D4 / #1E3A8A): Computing Systems & Networks · Navigation, Primary Actions, Core Learning & Tools
 * - Vermilion Spark (#E04E32): Creating Media · Creative Studio, Urgent Alerts, Red RAG ("I Need Help"), Destructive Actions
 * - Emerald Logic   (#0F8B6D): Programming · Coding, Mastery, Green RAG ("I've Got It!"), Live Active Sessions & Safe Messaging
 * - Gold Data       (#F59E0B / #92400E): Data & Information · Analytics, Amber RAG ("Getting There"), Awards, Certificates & Caution Notices
 */
export type HouseColorKey = 'cobalt' | 'vermilion' | 'emerald' | 'marigold';

export interface HouseColorSpec {
  key: HouseColorKey;
  signalName: string;
  strandLabel: string;
  shortStrand: string;
  functionalMeaning: string;
  hex: string;
  deepHex: string;
  tintHex: string;
  houseCardClass: 'house-card-cobalt' | 'house-card-vermilion' | 'house-card-emerald' | 'house-card-marigold';
  lessonFrameClass: 'lesson-frame-cobalt' | 'lesson-frame-vermilion' | 'lesson-frame-emerald' | 'lesson-frame-marigold';
  solidBgClass: string;
  softBgClass: string;
  borderClass: string;
  textClass: string;
  deepTextClass: string;
}

export const HOUSE_COLORS: Record<HouseColorKey, HouseColorSpec> = {
  cobalt: {
    key: 'cobalt',
    signalName: HOUSE_STYLE_TOKENS.strands.networks.signalName,
    strandLabel: HOUSE_STYLE_TOKENS.strands.networks.label,
    shortStrand: HOUSE_STRANDS.systems.shortLabel,
    functionalMeaning: 'Navigation, core lessons, primary actions & tools',
    hex: HOUSE_STRANDS.systems.hex, // #2554D4
    deepHex: HOUSE_STRANDS.systems.deepHex, // #1E3A8A
    tintHex: HOUSE_STRANDS.systems.tintHex, // #EEF3FF
    houseCardClass: 'house-card-cobalt',
    lessonFrameClass: 'lesson-frame-cobalt',
    solidBgClass: 'bg-[#2554D4] text-white',
    softBgClass: 'bg-[#EEF3FF]',
    borderClass: 'border-[#2554D4]',
    textClass: 'text-[#2554D4]',
    deepTextClass: 'text-[#1E3A8A]',
  },
  vermilion: {
    key: 'vermilion',
    signalName: HOUSE_STYLE_TOKENS.strands.media.signalName,
    strandLabel: HOUSE_STYLE_TOKENS.strands.media.label,
    shortStrand: HOUSE_STRANDS.media.shortLabel,
    functionalMeaning: 'Creative work, urgent alerts & Red RAG (need help)',
    hex: HOUSE_STRANDS.media.hex, // #E04E32
    deepHex: HOUSE_STRANDS.media.deepHex, // #B2361F
    tintHex: HOUSE_STRANDS.media.tintHex, // #FFF1EE
    houseCardClass: 'house-card-vermilion',
    lessonFrameClass: 'lesson-frame-vermilion',
    solidBgClass: 'bg-[#E04E32] text-white',
    softBgClass: 'bg-[#FFF1EE]',
    borderClass: 'border-[#E04E32]',
    textClass: 'text-[#E04E32]',
    deepTextClass: 'text-[#B2361F]',
  },
  emerald: {
    key: 'emerald',
    signalName: HOUSE_STYLE_TOKENS.strands.programming.signalName,
    strandLabel: HOUSE_STYLE_TOKENS.strands.programming.label,
    shortStrand: HOUSE_STRANDS.programming.shortLabel,
    functionalMeaning: 'Coding, mastery, Green RAG (got it!) & live safe spaces',
    hex: HOUSE_STRANDS.programming.hex, // #0F8B6D
    deepHex: HOUSE_STRANDS.programming.deepHex, // #0B6650
    tintHex: HOUSE_STRANDS.programming.tintHex, // #ECFBF6
    houseCardClass: 'house-card-emerald',
    lessonFrameClass: 'lesson-frame-emerald',
    solidBgClass: 'bg-[#0F8B6D] text-white',
    softBgClass: 'bg-[#ECFBF6]',
    borderClass: 'border-[#0F8B6D]',
    textClass: 'text-[#0F8B6D]',
    deepTextClass: 'text-[#0B6650]',
  },
  marigold: {
    key: 'marigold',
    signalName: HOUSE_STYLE_TOKENS.strands.data.signalName,
    strandLabel: HOUSE_STYLE_TOKENS.strands.data.label,
    shortStrand: HOUSE_STRANDS.data.shortLabel,
    functionalMeaning: 'Data, Amber RAG (getting there), rewards & caution notices',
    hex: HOUSE_STRANDS.data.hex, // #F59E0B
    deepHex: HOUSE_STRANDS.data.deepHex, // #92400E
    tintHex: HOUSE_STRANDS.data.tintHex, // #FFFBEB
    houseCardClass: 'house-card-marigold',
    lessonFrameClass: 'lesson-frame-marigold',
    solidBgClass: 'bg-[#F59E0B] text-[#0F172A]',
    softBgClass: 'bg-[#FFFBEB]',
    borderClass: 'border-[#F59E0B]',
    textClass: 'text-[#92400E]',
    deepTextClass: 'text-[#92400E]',
  },
} as const;

export const HOUSE_COLOR_ORDER: readonly HouseColorKey[] = [
  'cobalt',
  'vermilion',
  'emerald',
  'marigold',
] as const;

export const RAG_HOUSE_HEX = {
  green: HOUSE_COLORS.emerald.hex, // #0F8B6D — Secure / Mastery
  amber: HOUSE_COLORS.marigold.hex, // #D98A16 — Developing / Getting There
  red: HOUSE_COLORS.vermilion.hex, // #E04E32 — Needs Help / Urgent Support
} as const;

export function resolveStrandHouseColor(strand?: string): HouseColorSpec {
  const s = (strand ?? '').toLowerCase();
  if (
    s.includes('media') ||
    s.includes('audio') ||
    s.includes('video') ||
    s.includes('photo') ||
    s.includes('vector') ||
    s.includes('3d') ||
    s.includes('publish') ||
    s.includes('webpage')
  ) {
    return HOUSE_COLORS.vermilion;
  }
  if (
    s.includes('program') ||
    s.includes('cod') ||
    s.includes('sequenc') ||
    s.includes('repetit') ||
    s.includes('select') ||
    s.includes('variab') ||
    s.includes('sens') ||
    s.includes('algorithm') ||
    s.includes('debug')
  ) {
    return HOUSE_COLORS.emerald;
  }
  if (
    s.includes('data') ||
    s.includes('spreadsheet') ||
    s.includes('database') ||
    s.includes('log') ||
    s.includes('binary')
  ) {
    return HOUSE_COLORS.marigold;
  }
  return HOUSE_COLORS.cobalt;
}
