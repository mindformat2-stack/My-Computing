import { HOUSE_STYLE_TOKENS } from '../data/brandStudioLinks';

/**
 * MyComputing — Single Source of Truth for Semantic House-Style Colours
 * Newton International School West Bay · Think · Code · Create
 *
 * Every colour across the platform is bound to both a KS2 Computing strand
 * and a clear functional meaning so pupils and teachers can read the UI at a glance:
 * - Cobalt Signal   (#2554D4): Computing Systems & Networks · Navigation, Primary Actions, Core Learning & Tools
 * - Vermilion Spark (#E04E32): Creating Media · Creative Studio, Urgent Alerts, Red RAG ("I Need Help"), Destructive Actions
 * - Emerald Logic   (#0F8B6D): Programming · Coding, Mastery, Green RAG ("I've Got It!"), Live Active Sessions & Safe Messaging
 * - Marigold Data   (#D98A16): Data & Information · Analytics, Amber RAG ("Getting There"), Awards, Certificates & Caution Notices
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
    shortStrand: 'Systems & Networks',
    functionalMeaning: 'Navigation, core lessons, primary actions & tools',
    hex: HOUSE_STYLE_TOKENS.strands.networks.hex, // #2554D4
    deepHex: '#1A3DA0',
    tintHex: '#EEF3FF',
    houseCardClass: 'house-card-cobalt',
    lessonFrameClass: 'lesson-frame-cobalt',
    solidBgClass: 'bg-[#2554D4] text-white',
    softBgClass: 'bg-[#EEF3FF]',
    borderClass: 'border-[#2554D4]',
    textClass: 'text-[#2554D4]',
    deepTextClass: 'text-[#1A3DA0]',
  },
  vermilion: {
    key: 'vermilion',
    signalName: HOUSE_STYLE_TOKENS.strands.media.signalName,
    strandLabel: HOUSE_STYLE_TOKENS.strands.media.label,
    shortStrand: 'Creating Media',
    functionalMeaning: 'Creative work, urgent alerts & Red RAG (need help)',
    hex: HOUSE_STYLE_TOKENS.strands.media.hex, // #E04E32
    deepHex: '#B2361F',
    tintHex: '#FFF1EE',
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
    shortStrand: 'Programming',
    functionalMeaning: 'Coding, mastery, Green RAG (got it!) & live safe spaces',
    hex: HOUSE_STYLE_TOKENS.strands.programming.hex, // #0F8B6D
    deepHex: '#0B6650',
    tintHex: '#ECFBF6',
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
    shortStrand: 'Data & Information',
    functionalMeaning: 'Data, Amber RAG (getting there), rewards & caution notices',
    hex: HOUSE_STYLE_TOKENS.strands.data.hex, // #D98A16
    deepHex: '#9A5D0A',
    tintHex: '#FFF8EB',
    houseCardClass: 'house-card-marigold',
    lessonFrameClass: 'lesson-frame-marigold',
    solidBgClass: 'bg-[#D98A16] text-white',
    softBgClass: 'bg-[#FFF8EB]',
    borderClass: 'border-[#D98A16]',
    textClass: 'text-[#D98A16]',
    deepTextClass: 'text-[#9A5D0A]',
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
