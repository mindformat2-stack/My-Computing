import { HOUSE_BRAND, HOUSE_STRANDS } from '../config/houseStyleTheme';
import type { Unit, YearGroup } from '../types/afl';

/**
 * Master Brand Studio — Canonical House Style Tokens & Deep Links
 * Brand: MyComputing — Think · Code · Create
 * School: Newton International School West Bay
 * Educator: Mr. Mohammed Omar · Computing Teacher
 */
export const TARGET_WEBSITE_URL = 'https://mycomputing.ai.studio/';
export const MASTER_BRAND_STUDIO_URL =
  'https://mycomputing.ai.studio';

export const HOUSE_STYLE_TOKENS = {
  royalBlue: HOUSE_BRAND.royalBlue,
  deepNavy: HOUSE_BRAND.deepNavy,
  warmGold: HOUSE_BRAND.warmGold,
  canvasPaper: HOUSE_BRAND.canvasPaper,
  elevatedSurface: HOUSE_BRAND.elevatedSurface,
  primaryInk: HOUSE_BRAND.inkPrimary,
  secondaryInk: HOUSE_BRAND.inkSecondary,
  strands: {
    networks: {
      key: 'networks',
      label: HOUSE_STRANDS.systems.label,
      signalName: HOUSE_STRANDS.systems.signalName,
      hex: HOUSE_STRANDS.systems.hex,
    },
    media: {
      key: 'media',
      label: HOUSE_STRANDS.media.label,
      signalName: HOUSE_STRANDS.media.signalName,
      hex: HOUSE_STRANDS.media.hex,
    },
    programming: {
      key: 'programming',
      label: HOUSE_STRANDS.programming.label,
      signalName: HOUSE_STRANDS.programming.signalName,
      hex: HOUSE_STRANDS.programming.hex,
    },
    data: {
      key: 'data',
      label: HOUSE_STRANDS.data.label,
      signalName: HOUSE_STRANDS.data.signalName,
      hex: HOUSE_STRANDS.data.hex,
    },
  },
  fonts: {
    display: 'Bricolage Grotesque',
    body: 'Plus Jakarta Sans',
    mono: 'IBM Plex Mono',
    educator: 'Cormorant Garamond Italic',
    arabic: 'Noto Sans Arabic',
  },
} as const;

export interface BrandStudioLinkItem {
  id: string;
  label: string;
  url: string;
  group?: string;
}

export const BRAND_SECTION_LINKS: BrandStudioLinkItem[] = [
  {
    id: 'top',
    label: 'Complete Brand System (Home)',
    url: 'https://mycomputing.ai.studio/#top',
  },
  {
    id: 'the-brief',
    label: '01. Creative Direction & Logic Prism Emblem',
    url: 'https://mycomputing.ai.studio/#the-brief',
  },
  {
    id: 'icon-foundry',
    label: '02. 28-Symbol Website Icon Foundry',
    url: 'https://mycomputing.ai.studio/#icon-foundry',
  },
  {
    id: 'ui-elements',
    label: '03. Complete Website UI Elements Kit',
    url: 'https://mycomputing.ai.studio/#ui-elements',
  },
  {
    id: 'curriculum-atlas',
    label: '04. 24-Unit Visual Curriculum Atlas',
    url: 'https://mycomputing.ai.studio/#curriculum-atlas',
  },
  {
    id: 'visual-language',
    label: '05. Colour Palette, Typography & Studio Environment',
    url: 'https://mycomputing.ai.studio/#visual-language',
  },
  {
    id: 'export-kit',
    label: '06. Final Edition PNG & SVG Export Studio',
    url: 'https://mycomputing.ai.studio/#export-kit',
  },
];

export const BRAND_LOCKUP_LINKS: BrandStudioLinkItem[] = [
  {
    id: 'cobrand-nis',
    label: 'Co-Branded Lockup (MyComputing + N.I.S. West Bay)',
    url: 'https://mycomputing.ai.studio/?lockup=cobrand-nis#export-kit',
  },
  {
    id: 'horizontal',
    label: 'Horizontal Wordmark Lockup',
    url: 'https://mycomputing.ai.studio/?lockup=horizontal#export-kit',
  },
  {
    id: 'stacked',
    label: 'Stacked Identity Lockup',
    url: 'https://mycomputing.ai.studio/?lockup=stacked#export-kit',
  },
  {
    id: 'emblem',
    label: 'Logic Prism Emblem (Tree & Apple Core)',
    url: 'https://mycomputing.ai.studio/?lockup=emblem#export-kit',
  },
  {
    id: 'poster-header',
    label: 'Classroom Poster Header Lockup',
    url: 'https://mycomputing.ai.studio/?lockup=poster-header#export-kit',
  },
];

export const BRAND_UI_AND_PRINTABLE_LINKS: BrandStudioLinkItem[] = [
  {
    id: 'kit-afl',
    label: 'Live AfL Classroom Heatmap & Mastery Key',
    url: 'https://mycomputing.ai.studio/?kit=afl#ui-elements',
  },
  {
    id: 'kit-quiz',
    label: 'Check-In Quiz, Word Wall & Debugging Checklist',
    url: 'https://mycomputing.ai.studio/?kit=quiz#ui-elements',
  },
  {
    id: 'kit-controls',
    label: 'Buttons, Strand Actions, Tabs & Status Banners',
    url: 'https://mycomputing.ai.studio/?kit=controls#ui-elements',
  },
  {
    id: 'kit-printables',
    label: 'Printable Pupil Login Cards & Official Evidence Pack',
    url: 'https://mycomputing.ai.studio/?kit=printables#ui-elements',
  },
  {
    id: 'touchpoint-certificate',
    label: 'Award Certificate Preview',
    url: 'https://mycomputing.ai.studio/?touchpoint=certificate#export-kit',
  },
  {
    id: 'touchpoint-poster',
    label: 'Classroom Strand Poster Preview',
    url: 'https://mycomputing.ai.studio/?touchpoint=poster#export-kit',
  },
  {
    id: 'touchpoint-web',
    label: 'Platform Web UI Header Preview',
    url: 'https://mycomputing.ai.studio/?touchpoint=web#export-kit',
  },
];

export interface BrandIconLinkItem {
  id: string;
  label: string;
  category: 'platform' | 'curriculum' | 'mastery';
  url: string;
}

export const BRAND_ICON_LINKS: BrandIconLinkItem[] = [
  { id: 'afl-grid', label: 'Live AfL Grid', category: 'platform', url: 'https://mycomputing.ai.studio/?icon=afl-grid#icon-foundry' },
  { id: 'revision-hub', label: 'Revision Hub', category: 'platform', url: 'https://mycomputing.ai.studio/?icon=revision-hub#icon-foundry' },
  { id: 'word-wall', label: 'Unit Word Wall', category: 'platform', url: 'https://mycomputing.ai.studio/?icon=word-wall#icon-foundry' },
  { id: 'mini-game', label: 'Check-In Mini-Game', category: 'platform', url: 'https://mycomputing.ai.studio/?icon=mini-game#icon-foundry' },
  { id: 'debugging-checklist', label: 'Debugging Checklist', category: 'platform', url: 'https://mycomputing.ai.studio/?icon=debugging-checklist#icon-foundry' },
  { id: 'live-demo', label: 'Live Demo Mode', category: 'platform', url: 'https://mycomputing.ai.studio/?icon=live-demo#icon-foundry' },
  { id: 'misconception-alert', label: 'Misconception Fix', category: 'platform', url: 'https://mycomputing.ai.studio/?icon=misconception-alert#icon-foundry' },
  { id: 'bulk-printer', label: 'Print & Evidence Pack', category: 'platform', url: 'https://mycomputing.ai.studio/?icon=bulk-printer#icon-foundry' },
  { id: 'network-switch', label: 'Network Switch & WAP', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=network-switch#icon-foundry' },
  { id: 'data-packets', label: 'Data Packet Relay', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=data-packets#icon-foundry' },
  { id: 'reliability-shield', label: 'Reliability Shield', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=reliability-shield#icon-foundry' },
  { id: 'stop-frame', label: 'Stop-Frame & Storyboard', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=stop-frame#icon-foundry' },
  { id: 'audio-waveform', label: 'Audio Waveform Studio', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=audio-waveform#icon-foundry' },
  { id: 'viewcube-3d', label: '3D ViewCube & Vectors', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=viewcube-3d#icon-foundry' },
  { id: 'scratch-blocks', label: 'Code Block Sequence', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=scratch-blocks#icon-foundry' },
  { id: 'loop-selection', label: 'Loop & Selection Flow', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=loop-selection#icon-foundry' },
  { id: 'microbit-matrix', label: 'micro:bit LED Matrix', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=microbit-matrix#icon-foundry' },
  { id: 'branching-tree', label: 'Branching Decision Tree', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=branching-tree#icon-foundry' },
  { id: 'data-logger', label: 'Sensor Data Logger', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=data-logger#icon-foundry' },
  { id: 'spreadsheet-formula', label: 'Spreadsheet Formula', category: 'curriculum', url: 'https://mycomputing.ai.studio/?icon=spreadsheet-formula#icon-foundry' },
  { id: 'status-emerging', label: 'Emerging Mastery', category: 'mastery', url: 'https://mycomputing.ai.studio/?icon=status-emerging#icon-foundry' },
  { id: 'status-expected', label: 'Expected Standard', category: 'mastery', url: 'https://mycomputing.ai.studio/?icon=status-expected#icon-foundry' },
  { id: 'verified-green', label: 'Verified Green', category: 'mastery', url: 'https://mycomputing.ai.studio/?icon=verified-green#icon-foundry' },
  { id: 'exceeding-diamond', label: 'Exceeding Diamond', category: 'mastery', url: 'https://mycomputing.ai.studio/?icon=exceeding-diamond#icon-foundry' },
  { id: 'star-of-week', label: 'Computing Star', category: 'mastery', url: 'https://mycomputing.ai.studio/?icon=star-of-week#icon-foundry' },
  { id: 'greater-depth-pioneer', label: 'Greater Depth Pioneer', category: 'mastery', url: 'https://mycomputing.ai.studio/?icon=greater-depth-pioneer#icon-foundry' },
  { id: 'digital-creator-pledge', label: 'Digital Creator Seal', category: 'mastery', url: 'https://mycomputing.ai.studio/?icon=digital-creator-pledge#icon-foundry' },
  { id: 'cyber-smart', label: 'Cyber-Smart Guardian', category: 'mastery', url: 'https://mycomputing.ai.studio/?icon=cyber-smart#icon-foundry' },
];

export interface BrandUnitBlueprintLink {
  code: string;
  yearGroup: YearGroup;
  term: 'Term 1' | 'Term 2' | 'Term 3';
  unitNumber: number;
  title: string;
  strandKey: 'networks' | 'media' | 'programming' | 'data';
  url: string;
}

export const BRAND_UNIT_BLUEPRINT_LINKS: BrandUnitBlueprintLink[] = [
  { code: 'y3-u1', yearGroup: 'Year 3', term: 'Term 1', unitNumber: 1, title: 'Connecting Computers', strandKey: 'networks', url: 'https://mycomputing.ai.studio/?unit=y3-u1&strand=networks#curriculum-atlas' },
  { code: 'y3-u2', yearGroup: 'Year 3', term: 'Term 1', unitNumber: 2, title: 'Stop-Frame Animation', strandKey: 'media', url: 'https://mycomputing.ai.studio/?unit=y3-u2&strand=media#curriculum-atlas' },
  { code: 'y3-u3', yearGroup: 'Year 3', term: 'Term 2', unitNumber: 3, title: 'Sequencing Sounds', strandKey: 'programming', url: 'https://mycomputing.ai.studio/?unit=y3-u3&strand=programming#curriculum-atlas' },
  { code: 'y3-u4', yearGroup: 'Year 3', term: 'Term 2', unitNumber: 4, title: 'Branching Databases', strandKey: 'data', url: 'https://mycomputing.ai.studio/?unit=y3-u4&strand=data#curriculum-atlas' },
  { code: 'y3-u5', yearGroup: 'Year 3', term: 'Term 3', unitNumber: 5, title: 'Desktop Publishing', strandKey: 'media', url: 'https://mycomputing.ai.studio/?unit=y3-u5&strand=media#curriculum-atlas' },
  { code: 'y3-u6', yearGroup: 'Year 3', term: 'Term 3', unitNumber: 6, title: 'Events & Actions in Programs', strandKey: 'programming', url: 'https://mycomputing.ai.studio/?unit=y3-u6&strand=programming#curriculum-atlas' },
  { code: 'y4-u1', yearGroup: 'Year 4', term: 'Term 1', unitNumber: 1, title: 'The Internet', strandKey: 'networks', url: 'https://mycomputing.ai.studio/?unit=y4-u1&strand=networks#curriculum-atlas' },
  { code: 'y4-u2', yearGroup: 'Year 4', term: 'Term 1', unitNumber: 2, title: 'Audio Production', strandKey: 'media', url: 'https://mycomputing.ai.studio/?unit=y4-u2&strand=media#curriculum-atlas' },
  { code: 'y4-u3', yearGroup: 'Year 4', term: 'Term 2', unitNumber: 3, title: 'Repetition in Shapes', strandKey: 'programming', url: 'https://mycomputing.ai.studio/?unit=y4-u3&strand=programming#curriculum-atlas' },
  { code: 'y4-u4', yearGroup: 'Year 4', term: 'Term 2', unitNumber: 4, title: 'Data Logging', strandKey: 'data', url: 'https://mycomputing.ai.studio/?unit=y4-u4&strand=data#curriculum-atlas' },
  { code: 'y4-u5', yearGroup: 'Year 4', term: 'Term 3', unitNumber: 5, title: 'Photo Editing', strandKey: 'media', url: 'https://mycomputing.ai.studio/?unit=y4-u5&strand=media#curriculum-atlas' },
  { code: 'y4-u6', yearGroup: 'Year 4', term: 'Term 3', unitNumber: 6, title: 'Repetition in Games', strandKey: 'programming', url: 'https://mycomputing.ai.studio/?unit=y4-u6&strand=programming#curriculum-atlas' },
  { code: 'y5-u1', yearGroup: 'Year 5', term: 'Term 1', unitNumber: 1, title: 'Systems and Searching', strandKey: 'networks', url: 'https://mycomputing.ai.studio/?unit=y5-u1&strand=networks#curriculum-atlas' },
  { code: 'y5-u2', yearGroup: 'Year 5', term: 'Term 1', unitNumber: 2, title: 'Video Production', strandKey: 'media', url: 'https://mycomputing.ai.studio/?unit=y5-u2&strand=media#curriculum-atlas' },
  { code: 'y5-u3', yearGroup: 'Year 5', term: 'Term 2', unitNumber: 3, title: 'Selection in Physical Computing', strandKey: 'programming', url: 'https://mycomputing.ai.studio/?unit=y5-u3&strand=programming#curriculum-atlas' },
  { code: 'y5-u4', yearGroup: 'Year 5', term: 'Term 2', unitNumber: 4, title: 'Flat-File Databases', strandKey: 'data', url: 'https://mycomputing.ai.studio/?unit=y5-u4&strand=data#curriculum-atlas' },
  { code: 'y5-u5', yearGroup: 'Year 5', term: 'Term 3', unitNumber: 5, title: 'Introduction to Vector Graphics', strandKey: 'media', url: 'https://mycomputing.ai.studio/?unit=y5-u5&strand=media#curriculum-atlas' },
  { code: 'y5-u6', yearGroup: 'Year 5', term: 'Term 3', unitNumber: 6, title: 'Selection in Quizzes', strandKey: 'programming', url: 'https://mycomputing.ai.studio/?unit=y5-u6&strand=programming#curriculum-atlas' },
  { code: 'y6-u1', yearGroup: 'Year 6', term: 'Term 1', unitNumber: 1, title: 'Communication and Collaboration', strandKey: 'networks', url: 'https://mycomputing.ai.studio/?unit=y6-u1&strand=networks#curriculum-atlas' },
  { code: 'y6-u2', yearGroup: 'Year 6', term: 'Term 1', unitNumber: 2, title: 'Webpage Creation', strandKey: 'media', url: 'https://mycomputing.ai.studio/?unit=y6-u2&strand=media#curriculum-atlas' },
  { code: 'y6-u3', yearGroup: 'Year 6', term: 'Term 2', unitNumber: 3, title: 'Variables in Games', strandKey: 'programming', url: 'https://mycomputing.ai.studio/?unit=y6-u3&strand=programming#curriculum-atlas' },
  { code: 'y6-u4', yearGroup: 'Year 6', term: 'Term 2', unitNumber: 4, title: 'Introduction to Spreadsheets', strandKey: 'data', url: 'https://mycomputing.ai.studio/?unit=y6-u4&strand=data#curriculum-atlas' },
  { code: 'y6-u5', yearGroup: 'Year 6', term: 'Term 3', unitNumber: 5, title: '3D Modelling', strandKey: 'media', url: 'https://mycomputing.ai.studio/?unit=y6-u5&strand=media#curriculum-atlas' },
  { code: 'y6-u6', yearGroup: 'Year 6', term: 'Term 3', unitNumber: 6, title: 'Sensing Movement', strandKey: 'programming', url: 'https://mycomputing.ai.studio/?unit=y6-u6&strand=programming#curriculum-atlas' },
];

export function getStrandColorHex(strand?: string): string {
  const s = (strand ?? '').toLowerCase();
  if (s.includes('media') || s.includes('audio') || s.includes('video') || s.includes('photo') || s.includes('vector') || s.includes('3d') || s.includes('publish') || s.includes('webpage')) {
    return HOUSE_STYLE_TOKENS.strands.media.hex;
  }
  if (s.includes('program') || s.includes('cod') || s.includes('sequenc') || s.includes('repetit') || s.includes('select') || s.includes('variab') || s.includes('sens')) {
    return HOUSE_STYLE_TOKENS.strands.programming.hex;
  }
  if (s.includes('data') || s.includes('spreadsheet') || s.includes('database') || s.includes('log')) {
    return HOUSE_STYLE_TOKENS.strands.data.hex;
  }
  return HOUSE_STYLE_TOKENS.strands.networks.hex;
}

export function getUnitBlueprintLink(unit: Pick<Unit, 'yearGroup' | 'unitNumber' | 'title'>): BrandUnitBlueprintLink | undefined {
  if (unit.unitNumber) {
    const byNum = BRAND_UNIT_BLUEPRINT_LINKS.find(
      (b) => b.yearGroup === unit.yearGroup && b.unitNumber === unit.unitNumber
    );
    if (byNum) return byNum;
  }
  const cleanTitle = unit.title.toLowerCase();
  return BRAND_UNIT_BLUEPRINT_LINKS.find(
    (b) => b.yearGroup === unit.yearGroup && cleanTitle.includes(b.title.toLowerCase().slice(0, 12))
  );
}
