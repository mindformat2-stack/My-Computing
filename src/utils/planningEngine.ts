import type {
  AfLDatabase,
  Lesson,
  LongTermPlanConfig,
  LongTermPlanUnitOverride,
  MediumTermPlanOverride,
  PlanLevel,
  SchoolExtraResourceLink,
  ShortTermPlanOverride,
  TermId,
  Unit,
  YearGroup,
} from '../types/afl';
import {
  getNationalCurriculumObjectives,
  getOnlineSafetyThread,
  normaliseStrand,
} from './awardsAndLabHelpers';
import { sortUnitsForTerm } from './classroomGovernance';
import {
  buildHouseStyleFooterHtml,
  buildHouseStyleHeaderHtml,
} from './ipProtection';
import { escapePrintHtml } from './printHelper';

export type CanonicalStrandName = ReturnType<typeof normaliseStrand>;

export interface StrandHouseStyle {
  canonical: CanonicalStrandName;
  shortLabel: string;
  hex: string;
  deepHex: string;
  tintHex: string;
}

export const STRAND_HOUSE_STYLE: Record<CanonicalStrandName, StrandHouseStyle> = {
  'Computing Systems & Networks': {
    canonical: 'Computing Systems & Networks',
    shortLabel: 'Systems & Networks',
    hex: '#2554D4',
    deepHex: '#1A3DA0',
    tintHex: '#EEF3FF',
  },
  'Creating Media': {
    canonical: 'Creating Media',
    shortLabel: 'Creating Media',
    hex: '#E04E32',
    deepHex: '#B2361F',
    tintHex: '#FFF1EE',
  },
  Programming: {
    canonical: 'Programming',
    shortLabel: 'Programming',
    hex: '#0F8B6D',
    deepHex: '#0B6650',
    tintHex: '#ECFBF6',
  },
  'Data & Information': {
    canonical: 'Data & Information',
    shortLabel: 'Data & Information',
    hex: '#D98A16',
    deepHex: '#9A5D0A',
    tintHex: '#FFF8EB',
  },
};

export function getStrandHouseStyle(strand?: string): StrandHouseStyle {
  const canonical = normaliseStrand(strand);
  return (
    STRAND_HOUSE_STYLE[canonical] ??
    STRAND_HOUSE_STYLE['Computing Systems & Networks']
  );
}

export const KS2_YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
export const KS2_TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export const DEFAULT_LONG_TERM_PLAN: LongTermPlanConfig = {
  academicYearLabel: 'Academic Year 2026–2027',
  curriculumIntent:
    'Equip every Key Stage 2 pupil at Newton International School West Bay to think computationally, create purposeful digital artefacts, analyse data accurately, and navigate technology safely and respectfully across all four National Curriculum Computing strands.',
  implementationSummary:
    'Spiral Teach Computing KS2 progression across 36 teaching weeks (6 units per year group, 6 lessons per unit) delivered through PRIMM and I-Do-We-Do-You-Do modelling in the 25-PC lab, with live RAG AfL verification, differentiated scaffolds, and integrated online safety in every unit.',
  impactSummary:
    '100% continuous practical lab assessment (25 marks per term — no written exams) evidenced through Verified Green AfL check-ins, pupil project portfolios, coding artefact moderation, and whole-school BSO/Ofsted progression tracking.',
  termFocusNotes: {
    'Term 1': 'Units 1–2 (Aug–Dec): Computing Systems & Networks foundations paired with Creating Media production.',
    'Term 2': 'Units 3–4 (Jan–Mar): Core Programming (sequence, repetition, selection, variables) paired with Data & Information.',
    'Term 3': 'Units 5–6 (Apr–Jun): Advanced Creating Media / 3D / Web design paired with physical & event-driven Programming.',
  },
  unitOverrides: {},
};

const SCOPE_SPECIFICITY_RANK: Record<SchoolExtraResourceLink['scope'], number> = {
  lesson: 0,
  unit: 1,
  term: 2,
  year: 3,
  school: 4,
};

export interface ResourceContextQuery {
  planLevel?: PlanLevel;
  strictPlanLevel?: boolean;
  yearGroup?: YearGroup | 'All KS2';
  term?: TermId | 'All Terms';
  unitId?: string;
  lessonId?: string;
  pupilOnly?: boolean;
  maxItems?: number | null;
}

/**
 * Unified resource resolver used across LTP, MTP, STP, Projector Mode,
 * Pupil Portal, and Resources Library so any uploaded file or link
 * automatically integrates everywhere its scope matches.
 */
export function getIntegratedResourcesForContext(
  db: AfLDatabase | undefined,
  opts: ResourceContextQuery = {}
): SchoolExtraResourceLink[] {
  const allLinks = db?.settings.schedule.schoolExtraResourceLinks ?? [];
  if (allLinks.length === 0) return [];

  const unitMap = new Map<string, Unit>();
  for (const u of db?.units ?? []) {
    unitMap.set(u.id, u);
  }
  const lessonMap = new Map<string, Lesson>();
  for (const l of db?.lessons ?? []) {
    lessonMap.set(l.id, l);
  }

  const targetUnit = opts.unitId ? unitMap.get(opts.unitId) : undefined;
  const targetYear =
    opts.yearGroup && opts.yearGroup !== 'All KS2'
      ? opts.yearGroup
      : targetUnit?.yearGroup;
  const targetTerm =
    opts.term && opts.term !== 'All Terms'
      ? opts.term
      : (targetUnit?.term as TermId | undefined);

  const matched = allLinks.filter((item) => {
    if (opts.pupilOnly && !item.visibleToPupils) return false;
    if (!opts.pupilOnly && !opts.strictPlanLevel && item.integrateIntoPlans === false) {
      return false;
    }
    if (opts.strictPlanLevel && opts.planLevel) {
      if ((item.planLevel ?? 'resource') !== opts.planLevel) return false;
    }

    const yearMatches = (itemYear?: YearGroup | 'All KS2'): boolean => {
      if (!targetYear) return true;
      if (!itemYear || itemYear === 'All KS2') return true;
      return itemYear === targetYear;
    };

    const termMatches = (itemTerm?: TermId | 'All Terms'): boolean => {
      if (!targetTerm) return true;
      if (!itemTerm || itemTerm === 'All Terms') return true;
      return itemTerm === targetTerm;
    };

    switch (item.scope) {
      case 'school':
        return yearMatches(item.yearGroup);
      case 'year':
        return yearMatches(item.yearGroup);
      case 'term':
        return yearMatches(item.yearGroup) && termMatches(item.term);
      case 'unit': {
        if (opts.unitId) return item.unitId === opts.unitId;
        const itemUnit = item.unitId ? unitMap.get(item.unitId) : undefined;
        return (
          yearMatches(itemUnit?.yearGroup ?? item.yearGroup) &&
          termMatches((itemUnit?.term as TermId | undefined) ?? item.term)
        );
      }
      case 'lesson': {
        if (opts.lessonId) return item.lessonId === opts.lessonId;
        if (opts.unitId) {
          if (item.unitId) return item.unitId === opts.unitId;
          const itemLesson = item.lessonId ? lessonMap.get(item.lessonId) : undefined;
          return itemLesson?.unitId === opts.unitId;
        }
        const itemLesson = item.lessonId ? lessonMap.get(item.lessonId) : undefined;
        const itemUnit =
          (item.unitId ? unitMap.get(item.unitId) : undefined) ??
          (itemLesson ? unitMap.get(itemLesson.unitId) : undefined);
        return (
          yearMatches(itemUnit?.yearGroup ?? item.yearGroup) &&
          termMatches((itemUnit?.term as TermId | undefined) ?? item.term)
        );
      }
      default:
        return yearMatches(item.yearGroup);
    }
  });

  matched.sort((a, b) => {
    const rankDiff =
      (SCOPE_SPECIFICITY_RANK[a.scope] ?? 4) - (SCOPE_SPECIFICITY_RANK[b.scope] ?? 4);
    if (rankDiff !== 0) return rankDiff;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  if (typeof opts.maxItems === 'number') {
    return matched.slice(0, Math.max(0, opts.maxItems));
  }
  return matched;
}

export interface LongTermPlanUnitCell {
  unit: Unit;
  lessonsCount: number;
  weeksAllocated: number;
  strandStyle: StrandHouseStyle;
  overview: string;
  keyObjectives: string;
  assessmentFocus: string;
  crossCurricular: string;
  override: LongTermPlanUnitOverride | null;
  integratedResourcesCount: number;
}

export interface ResolvedLongTermPlan {
  config: LongTermPlanConfig;
  isEdited: boolean;
  matrix: Record<YearGroup, Record<TermId, LongTermPlanUnitCell[]>>;
  totalUnits: number;
  totalLessons: number;
  ltpResources: SchoolExtraResourceLink[];
  allIntegratedResources: SchoolExtraResourceLink[];
}

export function resolveLongTermPlan(db: AfLDatabase): ResolvedLongTermPlan {
  const saved = db.settings.schedule.longTermPlan;
  const config: LongTermPlanConfig = {
    academicYearLabel: saved?.academicYearLabel || DEFAULT_LONG_TERM_PLAN.academicYearLabel,
    curriculumIntent: saved?.curriculumIntent || DEFAULT_LONG_TERM_PLAN.curriculumIntent,
    implementationSummary:
      saved?.implementationSummary || DEFAULT_LONG_TERM_PLAN.implementationSummary,
    impactSummary: saved?.impactSummary || DEFAULT_LONG_TERM_PLAN.impactSummary,
    termFocusNotes: {
      'Term 1': saved?.termFocusNotes?.['Term 1'] || DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 1'],
      'Term 2': saved?.termFocusNotes?.['Term 2'] || DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 2'],
      'Term 3': saved?.termFocusNotes?.['Term 3'] || DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 3'],
    },
    unitOverrides: saved?.unitOverrides ?? {},
    updatedAt: saved?.updatedAt,
    updatedBy: saved?.updatedBy,
  };

  const matrix = {} as Record<YearGroup, Record<TermId, LongTermPlanUnitCell[]>>;
  let totalUnits = 0;
  let totalLessons = 0;

  for (const yg of KS2_YEAR_GROUPS) {
    matrix[yg] = { 'Term 1': [], 'Term 2': [], 'Term 3': [] };
    for (const term of KS2_TERMS) {
      const units = sortUnitsForTerm(db.units, yg, term);
      matrix[yg][term] = units.map((unit) => {
        const unitLessons = db.lessons
          .filter((l) => l.unitId === unit.id)
          .sort((a, b) => a.lessonNumber - b.lessonNumber);
        const override = config.unitOverrides[unit.id] ?? null;
        const strandStyle = getStrandHouseStyle(unit.strand);
        const nc = getNationalCurriculumObjectives(strandStyle.canonical, yg);
        const unitResources = getIntegratedResourcesForContext(db, {
          yearGroup: yg,
          term,
          unitId: unit.id,
        });

        totalUnits += 1;
        totalLessons += unitLessons.length;

        return {
          unit,
          lessonsCount: unitLessons.length,
          weeksAllocated: override?.weeksAllocated ?? (unitLessons.length || 6),
          strandStyle,
          overview:
            override?.overview ||
            `${unit.title} (${strandStyle.canonical}) using ${unit.softwareTool || 'Computing Lab tools'}.`,
          keyObjectives:
            override?.keyObjectives ||
            nc[0] ||
            unitLessons
              .slice(0, 2)
              .map((l) => l.learningObjective)
              .join(' '),
          assessmentFocus:
            override?.assessmentFocus ||
            'Continuous practical lab rubric (/25 term mark), Verified Green AfL check-ins & portfolio evidence.',
          crossCurricular:
            override?.crossCurricular ||
            (strandStyle.canonical === 'Data & Information'
              ? 'Mathematics (graphs, logic & structured tables) & Science enquiry'
              : strandStyle.canonical === 'Creating Media'
                ? 'English (audience, editing & storytelling) & Art/Design'
                : strandStyle.canonical === 'Programming'
                  ? 'Mathematics (coordinates, angles, variables & logical reasoning)'
                  : 'PSHE (Online Safety, digital citizenship) & Design Technology'),
          override,
          integratedResourcesCount: unitResources.length,
        };
      });
    }
  }

  const ltpResources = getIntegratedResourcesForContext(db, {
    planLevel: 'ltp',
    strictPlanLevel: true,
  });
  const allIntegratedResources = getIntegratedResourcesForContext(db, {});

  return {
    config,
    isEdited: Boolean(saved),
    matrix,
    totalUnits,
    totalLessons,
    ltpResources,
    allIntegratedResources,
  };
}

export interface ResolvedMediumTermPlan {
  unit: Unit;
  strandStyle: StrandHouseStyle;
  lessons: Lesson[];
  isEdited: boolean;
  updatedAt?: string;
  updatedBy?: string;
  unitOverview: string;
  ncObjectives: string;
  ncObjectivesList: string[];
  onlineSafetyThread: string;
  priorLearning: string;
  nextSteps: string;
  assessmentCriteria: string;
  differentiationStrategy: string;
  crossCurricularLinks: string;
  keyResourcesNote: string;
  integratedResources: SchoolExtraResourceLink[];
}

export function resolveMediumTermPlan(unit: Unit, db: AfLDatabase): ResolvedMediumTermPlan {
  const strandStyle = getStrandHouseStyle(unit.strand);
  const override = db.settings.schedule.mediumTermPlans?.[unit.id] ?? null;
  const lessons = db.lessons
    .filter((l) => l.unitId === unit.id)
    .sort((a, b) => a.lessonNumber - b.lessonNumber);

  const ncList = getNationalCurriculumObjectives(strandStyle.canonical, unit.yearGroup);
  const onlineSafetyThread = getOnlineSafetyThread(strandStyle.canonical, unit.yearGroup);

  const yearIdx = KS2_YEAR_GROUPS.indexOf(unit.yearGroup);
  const prevYear = yearIdx > 0 ? KS2_YEAR_GROUPS[yearIdx - 1] : null;
  const nextYear = yearIdx >= 0 && yearIdx < KS2_YEAR_GROUPS.length - 1 ? KS2_YEAR_GROUPS[yearIdx + 1] : null;

  const prevStrandUnit = prevYear
    ? db.units.find(
        (u) => !u.isArchived && u.yearGroup === prevYear && normaliseStrand(u.strand) === strandStyle.canonical
      )
    : undefined;
  const nextStrandUnit = nextYear
    ? db.units.find(
        (u) => !u.isArchived && u.yearGroup === nextYear && normaliseStrand(u.strand) === strandStyle.canonical
      )
    : undefined;

  const defaultPrior = prevStrandUnit
    ? `Builds on ${prevYear} ${prevStrandUnit.title} (${prevStrandUnit.softwareTool || strandStyle.shortLabel}), revisiting core vocabulary and lab routines.`
    : `Builds on Key Stage 1 foundational digital literacy, keyboard/mouse control, and basic sequencing in ${strandStyle.shortLabel}.`;

  const defaultNext = nextStrandUnit
    ? `Prepares pupils for ${nextYear} ${nextStrandUnit.title} (${nextStrandUnit.softwareTool || strandStyle.shortLabel}), deepening independent problem solving.`
    : `Prepares Year 6 pupils for Key Stage 3 Computing transition: text-based programming, formal computational thinking, and multi-application projects.`;

  const integratedResources = getIntegratedResourcesForContext(db, {
    yearGroup: unit.yearGroup,
    term: unit.term as TermId,
    unitId: unit.id,
  });

  const defaultResourcesNote = [
    `Primary Lab Software: ${unit.softwareTool || '25-PC Computing Lab Suite'}.`,
    `Built-in Platform Assets: ${lessons.length} Lesson Presentation Decks, Interactive Visual Concept Boards, 4 Differentiated Teaching Aids per lesson, Study Cards, and 4-Up Exit Tickets.`,
    integratedResources.length > 0
      ? `Integrated Teacher Uploads (${integratedResources.length}): ${integratedResources.map((r) => r.title).join(', ')}.`
      : 'Use "Upload Resource or Plan" to attach slides, worksheets, videos, project files, or MTP documents directly into this unit.',
  ].join('\n');

  return {
    unit,
    strandStyle,
    lessons,
    isEdited: Boolean(override),
    updatedAt: override?.updatedAt,
    updatedBy: override?.updatedBy,
    unitOverview:
      override?.unitOverview ||
      `A ${lessons.length || 6}-lesson Key Stage 2 Computing unit for ${unit.yearGroup} (${unit.term}) focusing on ${strandStyle.canonical} using ${unit.softwareTool || 'classroom software'}.`,
    ncObjectives: override?.ncObjectives || ncList.map((o) => `• ${o}`).join('\n'),
    ncObjectivesList: ncList,
    onlineSafetyThread,
    priorLearning: override?.priorLearning || defaultPrior,
    nextSteps: override?.nextSteps || defaultNext,
    assessmentCriteria:
      override?.assessmentCriteria ||
      `• Emerging (Working Towards): Completes guided lab steps with structured support and identifies key unit vocabulary.\n• Secure (Expected): Independently meets lesson WALT/WILF criteria in ${unit.softwareTool || 'lab tools'}, achieves Verified Green AfL check-ins, and debugs own work.\n• Mastery (Greater Depth): Optimises solutions, explains reasoning clearly, and completes Greater Depth Exceeding Challenges.\n• Term Policy: 25 marks total per term (100% continuous practical lab & AfL assessment).`,
    differentiationStrategy:
      override?.differentiationStrategy ||
      '• SEND / Guided Support: Front-bank PC-01–PC-05 chunked 2-step checklists, Guided Support Help Packs, and Calm Focus Mode.\n• EAL: Bilingual Arabic–English Word Wall terms, visual block/tool callouts, and 0.85× speech narration.\n• Greater Depth: In-lesson Exceeding Challenges, PRIMM trace-and-modify tasks, and peer-mentor walkthroughs.',
    crossCurricularLinks:
      override?.crossCurricularLinks ||
      `Online Safety Thread: ${onlineSafetyThread}\nQatar National Identity & NIS Values woven weekly into Short Term Plans alongside cross-curricular Maths/English/Science links.`,
    keyResourcesNote: override?.keyResourcesNote || defaultResourcesNote,
    integratedResources,
  };
}

/**
 * Simple RFC-4180 compliant CSV parser handling quoted cells and escaped quotes.
 */
export function parseCsvRows(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export interface ParsedPlanImportResult {
  planLevel: 'ltp' | 'mtp' | 'stp';
  format: 'json' | 'csv' | 'text' | 'attachment-only';
  summary: string;
  ltpPatch?: Partial<LongTermPlanConfig> & {
    unitOverrides?: Record<string, LongTermPlanUnitOverride>;
  };
  mtpPatch?: Partial<MediumTermPlanOverride>;
  stpPatch?: ShortTermPlanOverride;
  matchedFieldsCount: number;
}

function normaliseKey(k: string): string {
  return k.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function parseKeyValueText(raw: string): Record<string, string> {
  const map: Record<string, string> = {};
  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/);
  let currentKey: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (currentKey && buffer.length > 0) {
      map[normaliseKey(currentKey)] = buffer.join('\n').trim();
    }
  };

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+([A-Za-z0-9 /&()'-]{2,50})\s*$/);
    const kvMatch = !headingMatch
      ? line.match(/^\s*([A-Za-z][A-Za-z0-9 /&()'-]{1,42})\s*:\s*(.*)$/)
      : null;

    if (headingMatch) {
      flush();
      currentKey = headingMatch[1];
      buffer = [];
    } else if (kvMatch) {
      flush();
      currentKey = kvMatch[1];
      buffer = kvMatch[2].trim() ? [kvMatch[2].trim()] : [];
    } else if (currentKey) {
      buffer.push(line);
    }
  }
  flush();
  return map;
}

function pickFirst(dict: Record<string, string>, keys: string[]): string | undefined {
  for (const k of keys) {
    const val = dict[normaliseKey(k)];
    if (val && val.trim()) return val.trim();
  }
  return undefined;
}

/**
 * Parses uploaded .json, .csv, .txt, or .md plan files into structured LTP, MTP, or STP fields.
 * For binary formats (PDF/DOCX/PPTX/XLSX), returns `attachment-only` so the file is seamlessly
 * attached and integrated into the system while allowing teachers to edit fields alongside it.
 */
export function parseUploadedPlanFile(
  fileName: string,
  rawText: string | undefined,
  planLevel: 'ltp' | 'mtp' | 'stp',
  db?: AfLDatabase
): ParsedPlanImportResult {
  const lower = fileName.toLowerCase();
  const text = (rawText ?? '').trim();

  if (!text) {
    return {
      planLevel,
      format: 'attachment-only',
      summary: `"${fileName}" attached and integrated into this plan.`,
      matchedFieldsCount: 0,
    };
  }

  // 1. JSON format
  if (lower.endsWith('.json') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (planLevel === 'ltp') {
        const ltpPatch: ParsedPlanImportResult['ltpPatch'] = {};
        let count = 0;
        if (typeof parsed.academicYearLabel === 'string') {
          ltpPatch.academicYearLabel = parsed.academicYearLabel;
          count += 1;
        }
        if (typeof parsed.curriculumIntent === 'string') {
          ltpPatch.curriculumIntent = parsed.curriculumIntent;
          count += 1;
        }
        if (typeof parsed.implementationSummary === 'string') {
          ltpPatch.implementationSummary = parsed.implementationSummary;
          count += 1;
        }
        if (typeof parsed.impactSummary === 'string') {
          ltpPatch.impactSummary = parsed.impactSummary;
          count += 1;
        }
        if (parsed.termFocusNotes && typeof parsed.termFocusNotes === 'object') {
          const tf = parsed.termFocusNotes as Record<string, unknown>;
          ltpPatch.termFocusNotes = {
            'Term 1': typeof tf['Term 1'] === 'string' ? tf['Term 1'] : DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 1'],
            'Term 2': typeof tf['Term 2'] === 'string' ? tf['Term 2'] : DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 2'],
            'Term 3': typeof tf['Term 3'] === 'string' ? tf['Term 3'] : DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 3'],
          };
          count += 1;
        }
        if (parsed.unitOverrides && typeof parsed.unitOverrides === 'object') {
          ltpPatch.unitOverrides = parsed.unitOverrides as Record<string, LongTermPlanUnitOverride>;
          count += Object.keys(ltpPatch.unitOverrides).length;
        }
        return {
          planLevel,
          format: 'json',
          summary: `Imported ${count} Long Term Plan field${count === 1 ? '' : 's'} from JSON.`,
          ltpPatch,
          matchedFieldsCount: count,
        };
      }

      if (planLevel === 'mtp') {
        const mtpPatch: Partial<MediumTermPlanOverride> = {};
        const fields: Array<keyof MediumTermPlanOverride> = [
          'unitOverview',
          'ncObjectives',
          'priorLearning',
          'nextSteps',
          'assessmentCriteria',
          'differentiationStrategy',
          'crossCurricularLinks',
          'keyResourcesNote',
        ];
        let count = 0;
        for (const f of fields) {
          if (typeof parsed[f] === 'string' && (parsed[f] as string).trim()) {
            (mtpPatch as Record<string, string>)[f] = (parsed[f] as string).trim();
            count += 1;
          }
        }
        return {
          planLevel,
          format: 'json',
          summary: `Imported ${count} Medium Term Plan section${count === 1 ? '' : 's'} from JSON.`,
          mtpPatch,
          matchedFieldsCount: count,
        };
      }

      const stpPatch: ShortTermPlanOverride = {};
      const stpFields: Array<keyof ShortTermPlanOverride> = [
        'subject',
        'topic',
        'newtonValue',
        'britishValue',
        'qatarIdentityValue',
        'characterEducationFocus',
        'starterActivity',
        'learningObjectiveWalt',
        'successCriteriaWilf',
        'mainActivity',
        'differentiation',
        'plenary',
        'criticalThinking',
        'professionalDevelopmentEvidence',
        'keyVocabulary',
        'resources',
        'evaluationNotes',
      ];
      let count = 0;
      for (const f of stpFields) {
        if (typeof parsed[f] === 'string' && (parsed[f] as string).trim()) {
          (stpPatch as Record<string, string>)[f] = (parsed[f] as string).trim();
          count += 1;
        }
      }
      return {
        planLevel,
        format: 'json',
        summary: `Imported ${count} Short Term Plan field${count === 1 ? '' : 's'} from JSON.`,
        stpPatch,
        matchedFieldsCount: count,
      };
    } catch {
      // Fall through to CSV/text parsing
    }
  }

  // 2. CSV format
  if (lower.endsWith('.csv')) {
    const rows = parseCsvRows(text);
    if (rows.length >= 2) {
      const headers = rows[0].map(normaliseKey);

      if (planLevel === 'ltp') {
        const unitOverrides: Record<string, LongTermPlanUnitOverride> = {};
        const units = db?.units.filter((u) => !u.isArchived) ?? [];
        let matched = 0;

        for (let r = 1; r < rows.length; r += 1) {
          const cols = rows[r];
          const rowMap: Record<string, string> = {};
          headers.forEach((h, idx) => {
            rowMap[h] = cols[idx] ?? '';
          });

          const rawId = pickFirst(rowMap, ['unitId', 'id']);
          const rawYear = pickFirst(rowMap, ['yearGroup', 'year']);
          const rawTerm = pickFirst(rowMap, ['term']);
          const rawTitle = pickFirst(rowMap, ['unitTitle', 'unit', 'title']);

          let targetUnit: Unit | undefined;
          if (rawId) {
            targetUnit = units.find((u) => u.id === rawId);
          }
          if (!targetUnit && rawYear && rawTitle) {
            const normYear = rawYear.toLowerCase().replace(/^y(\d)$/, 'year $1');
            const normTitle = rawTitle.toLowerCase();
            targetUnit = units.find(
              (u) =>
                u.yearGroup.toLowerCase() === normYear &&
                (!rawTerm || u.term.toLowerCase() === rawTerm.toLowerCase()) &&
                (u.title.toLowerCase().includes(normTitle) || normTitle.includes(u.title.toLowerCase()))
            );
          }
          if (!targetUnit && rawYear && rawTerm) {
            const normYear = rawYear.toLowerCase().replace(/^y(\d)$/, 'year $1');
            const termUnits = units.filter(
              (u) =>
                u.yearGroup.toLowerCase() === normYear &&
                u.term.toLowerCase() === rawTerm.toLowerCase()
            );
            const rawUnitNum = Number(pickFirst(rowMap, ['unitNumber', 'unitNo']) ?? '');
            if (!Number.isNaN(rawUnitNum) && rawUnitNum > 0) {
              targetUnit = termUnits.find((u) => u.unitNumber === rawUnitNum) ?? termUnits[0];
            } else {
              targetUnit = termUnits[0];
            }
          }

          if (targetUnit) {
            const weeksRaw = Number(pickFirst(rowMap, ['weeks', 'weeksAllocated']) ?? '');
            const override: LongTermPlanUnitOverride = {
              unitId: targetUnit.id,
              overview: pickFirst(rowMap, ['overview', 'summary', 'description']),
              keyObjectives: pickFirst(rowMap, ['keyObjectives', 'objectives', 'ncObjectives']),
              assessmentFocus: pickFirst(rowMap, ['assessment', 'assessmentFocus']),
              crossCurricular: pickFirst(rowMap, ['crossCurricular', 'links']),
              weeksAllocated:
                !Number.isNaN(weeksRaw) && weeksRaw >= 1 && weeksRaw <= 12 ? weeksRaw : undefined,
              updatedAt: new Date().toISOString(),
            };
            unitOverrides[targetUnit.id] = override;
            matched += 1;
          }
        }

        return {
          planLevel,
          format: 'csv',
          summary: `Imported ${matched} unit row${matched === 1 ? '' : 's'} into the Long Term Plan from CSV.`,
          ltpPatch: { unitOverrides },
          matchedFieldsCount: matched,
        };
      }

      // Single-row CSV (or Field,Value CSV) for MTP / STP
      const rowDict: Record<string, string> = {};
      if (headers.length === 2 && (headers[0] === 'field' || headers[0] === 'section')) {
        for (let r = 1; r < rows.length; r += 1) {
          if (rows[r][0] && rows[r][1]) {
            rowDict[normaliseKey(rows[r][0])] = rows[r][1];
          }
        }
      } else {
        headers.forEach((h, idx) => {
          if (rows[1][idx]) rowDict[h] = rows[1][idx];
        });
      }

      if (planLevel === 'mtp') {
        const mtpPatch = mapDictToMtp(rowDict);
        const count = Object.keys(mtpPatch).length;
        return {
          planLevel,
          format: 'csv',
          summary: `Imported ${count} Medium Term Plan section${count === 1 ? '' : 's'} from CSV.`,
          mtpPatch,
          matchedFieldsCount: count,
        };
      }

      const stpPatch = mapDictToStp(rowDict);
      const count = Object.keys(stpPatch).length;
      return {
        planLevel,
        format: 'csv',
        summary: `Imported ${count} Short Term Plan field${count === 1 ? '' : 's'} from CSV.`,
        stpPatch,
        matchedFieldsCount: count,
      };
    }
  }

  // 3. Plain text / Markdown Key: Value format
  const dict = parseKeyValueText(text);
  if (planLevel === 'ltp') {
    const ltpPatch: ParsedPlanImportResult['ltpPatch'] = {};
    let count = 0;
    const yearLabel = pickFirst(dict, ['academicYear', 'academicYearLabel', 'year']);
    const intent = pickFirst(dict, ['intent', 'curriculumIntent']);
    const impl = pickFirst(dict, ['implementation', 'implementationSummary']);
    const impact = pickFirst(dict, ['impact', 'impactSummary']);
    const t1 = pickFirst(dict, ['term1', 'term1Focus']);
    const t2 = pickFirst(dict, ['term2', 'term2Focus']);
    const t3 = pickFirst(dict, ['term3', 'term3Focus']);
    if (yearLabel) {
      ltpPatch.academicYearLabel = yearLabel;
      count += 1;
    }
    if (intent) {
      ltpPatch.curriculumIntent = intent;
      count += 1;
    }
    if (impl) {
      ltpPatch.implementationSummary = impl;
      count += 1;
    }
    if (impact) {
      ltpPatch.impactSummary = impact;
      count += 1;
    }
    if (t1 || t2 || t3) {
      ltpPatch.termFocusNotes = {
        'Term 1': t1 || DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 1'],
        'Term 2': t2 || DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 2'],
        'Term 3': t3 || DEFAULT_LONG_TERM_PLAN.termFocusNotes['Term 3'],
      };
      count += 1;
    }
    if (count === 0) {
      ltpPatch.curriculumIntent = text.slice(0, 1200);
      count = 1;
    }
    return {
      planLevel,
      format: 'text',
      summary: `Extracted ${count} Long Term Plan section${count === 1 ? '' : 's'} from "${fileName}".`,
      ltpPatch,
      matchedFieldsCount: count,
    };
  }

  if (planLevel === 'mtp') {
    const mtpPatch = mapDictToMtp(dict);
    let count = Object.keys(mtpPatch).length;
    if (count === 0) {
      mtpPatch.unitOverview = text.slice(0, 1200);
      count = 1;
    }
    return {
      planLevel,
      format: 'text',
      summary: `Extracted ${count} Medium Term Plan section${count === 1 ? '' : 's'} from "${fileName}".`,
      mtpPatch,
      matchedFieldsCount: count,
    };
  }

  const stpPatch = mapDictToStp(dict);
  let count = Object.keys(stpPatch).length;
  if (count === 0) {
    stpPatch.mainActivity = text.slice(0, 1500);
    count = 1;
  }
  return {
    planLevel,
    format: 'text',
    summary: `Extracted ${count} Short Term Plan field${count === 1 ? '' : 's'} from "${fileName}".`,
    stpPatch,
    matchedFieldsCount: count,
  };
}

function mapDictToMtp(dict: Record<string, string>): Partial<MediumTermPlanOverride> {
  const out: Partial<MediumTermPlanOverride> = {};
  const overview = pickFirst(dict, ['unitOverview', 'overview', 'summary', 'description']);
  const nc = pickFirst(dict, ['ncObjectives', 'nationalCurriculum', 'objectives', 'curriculumObjectives']);
  const prior = pickFirst(dict, ['priorLearning', 'priorKnowledge', 'prerequisite']);
  const next = pickFirst(dict, ['nextSteps', 'progression', 'futureLearning']);
  const assess = pickFirst(dict, ['assessmentCriteria', 'assessment', 'evaluation']);
  const diff = pickFirst(dict, ['differentiationStrategy', 'differentiation', 'inclusion', 'send']);
  const cross = pickFirst(dict, ['crossCurricularLinks', 'crossCurricular', 'links']);
  const res = pickFirst(dict, ['keyResourcesNote', 'resources', 'software']);

  if (overview) out.unitOverview = overview;
  if (nc) out.ncObjectives = nc;
  if (prior) out.priorLearning = prior;
  if (next) out.nextSteps = next;
  if (assess) out.assessmentCriteria = assess;
  if (diff) out.differentiationStrategy = diff;
  if (cross) out.crossCurricularLinks = cross;
  if (res) out.keyResourcesNote = res;
  return out;
}

function mapDictToStp(dict: Record<string, string>): ShortTermPlanOverride {
  const out: ShortTermPlanOverride = {};
  const topic = pickFirst(dict, ['topic', 'lessonTitle', 'title']);
  const starter = pickFirst(dict, ['starterActivity', 'starter', 'warmup']);
  const walt = pickFirst(dict, ['learningObjectiveWalt', 'walt', 'learningObjective', 'objective']);
  const wilf = pickFirst(dict, ['successCriteriaWilf', 'wilf', 'successCriteria']);
  const main = pickFirst(dict, ['mainActivity', 'main', 'teachingStrategies', 'activities']);
  const diff = pickFirst(dict, ['differentiation', 'support', 'send']);
  const plenary = pickFirst(dict, ['plenary', 'reflection', 'review']);
  const crit = pickFirst(dict, ['criticalThinking', 'challenge', 'greaterDepth']);
  const pd = pickFirst(dict, ['professionalDevelopmentEvidence', 'pdEvidence', 'pedagogy']);
  const vocab = pickFirst(dict, ['keyVocabulary', 'vocabulary', 'keywords']);
  const resources = pickFirst(dict, ['resources', 'equipment']);
  const evalNotes = pickFirst(dict, ['evaluationNotes', 'evaluation', 'assessmentNotes']);

  if (topic) out.topic = topic;
  if (starter) out.starterActivity = starter;
  if (walt) out.learningObjectiveWalt = walt;
  if (wilf) out.successCriteriaWilf = wilf;
  if (main) out.mainActivity = main;
  if (diff) out.differentiation = diff;
  if (plenary) out.plenary = plenary;
  if (crit) out.criticalThinking = crit;
  if (pd) out.professionalDevelopmentEvidence = pd;
  if (vocab) out.keyVocabulary = vocab;
  if (resources) out.resources = resources;
  if (evalNotes) out.evaluationNotes = evalNotes;
  return out;
}

function csvEscape(val: string | number | undefined): string {
  const raw = String(val ?? '');
  const s = /^[=+\-@\t\r]/.test(raw.trimStart()) ? `'${raw}` : raw;
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildLongTermPlanCsvTemplate(db: AfLDatabase): string {
  const ltp = resolveLongTermPlan(db);
  const lines: string[] = [
    [
      'unitId',
      'yearGroup',
      'term',
      'unitNumber',
      'unitTitle',
      'strand',
      'weeksAllocated',
      'overview',
      'keyObjectives',
      'assessmentFocus',
      'crossCurricular',
    ].join(','),
  ];

  for (const yg of KS2_YEAR_GROUPS) {
    for (const term of KS2_TERMS) {
      for (const cell of ltp.matrix[yg][term]) {
        lines.push(
          [
            csvEscape(cell.unit.id),
            csvEscape(yg),
            csvEscape(term),
            csvEscape(cell.unit.unitNumber),
            csvEscape(cell.unit.title),
            csvEscape(cell.strandStyle.canonical),
            csvEscape(cell.weeksAllocated),
            csvEscape(cell.overview),
            csvEscape(cell.keyObjectives),
            csvEscape(cell.assessmentFocus),
            csvEscape(cell.crossCurricular),
          ].join(',')
        );
      }
    }
  }
  return lines.join('\n');
}

export function buildLongTermPlanPrintHtml(
  ltp: ResolvedLongTermPlan,
  teacherName: string
): string {
  const header = buildHouseStyleHeaderHtml({
    documentType: 'Long Term Plan (Whole Year)',
    title: `KS2 Computing Whole-Year Curriculum Overview (${ltp.config.academicYearLabel})`,
    subtitle: 'Years 3–6 × Terms 1–3 · Four Computing Strands · National Curriculum & BSO Aligned',
    metaRight: [teacherName, `${ltp.totalUnits} Units · ${ltp.totalLessons} Lessons`],
  });

  const rowsHtml = KS2_YEAR_GROUPS.map((yg) => {
    const termCols = KS2_TERMS.map((term) => {
      const cells = ltp.matrix[yg][term];
      const inner = cells
        .map(
          (cell) => `
          <div style="border-left:4px solid ${cell.strandStyle.hex};background:${cell.strandStyle.tintHex};padding:6px 8px;border-radius:6px;margin-bottom:6px;">
            <div style="font-size:9px;font-weight:800;text-transform:uppercase;color:${cell.strandStyle.deepHex};letter-spacing:0.04em;">
              ${escapePrintHtml(cell.strandStyle.shortLabel)} · ${cell.weeksAllocated} wks
            </div>
            <div style="font-size:11px;font-weight:800;color:#0f172a;margin-top:2px;">
              ${escapePrintHtml(cell.unit.title)}
            </div>
            <div style="font-size:9.5px;color:#334155;margin-top:2px;line-height:1.35;">
              ${escapePrintHtml(cell.overview.slice(0, 150))}
            </div>
            <div style="font-size:9px;color:#475569;margin-top:3px;">
              <strong>Tool:</strong> ${escapePrintHtml(cell.unit.softwareTool || 'Computing Lab')} · <strong>Cross-Curricular:</strong> ${escapePrintHtml(cell.crossCurricular.slice(0, 70))}
            </div>
          </div>`
        )
        .join('');
      return `<td style="border:1px solid #cbd5e1;padding:6px;vertical-align:top;width:30%;">${inner}</td>`;
    }).join('');
    return `<tr>
      <td style="border:1px solid #cbd5e1;padding:8px;font-weight:800;font-size:12px;background:#f8fafc;color:#1A3DA0;width:10%;vertical-align:top;">${escapePrintHtml(yg)}</td>
      ${termCols}
    </tr>`;
  }).join('');

  const resourcesHtml =
    ltp.allIntegratedResources.length > 0
      ? `<div style="margin-top:12px;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#f8fafc;">
          <div style="font-size:10px;font-weight:800;color:#1A3DA0;text-transform:uppercase;margin-bottom:4px;">Integrated Whole-Year Plans &amp; Uploaded Resources (${ltp.allIntegratedResources.length})</div>
          <div style="font-size:10px;color:#334155;line-height:1.5;">
            ${ltp.allIntegratedResources
              .slice(0, 16)
              .map(
                (r) =>
                  `• <strong>${escapePrintHtml(r.title)}</strong> (${escapePrintHtml(r.scope.toUpperCase())}${r.planLevel ? ` · ${escapePrintHtml(r.planLevel.toUpperCase())}` : ''})`
              )
              .join('<br/>')}
          </div>
        </div>`
      : '';

  return `
    <div class="hs-doc-header" style="background:#ffffff;color:#0f172a;">
      ${header}
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;">
        <div style="border:1px solid #cbd5e1;border-top:3px solid #2554D4;border-radius:6px;padding:7px 9px;">
          <div style="font-size:9px;font-weight:800;color:#1A3DA0;text-transform:uppercase;">Curriculum Intent</div>
          <div style="font-size:9.5px;color:#1e293b;margin-top:3px;line-height:1.4;">${escapePrintHtml(ltp.config.curriculumIntent)}</div>
        </div>
        <div style="border:1px solid #cbd5e1;border-top:3px solid #0F8B6D;border-radius:6px;padding:7px 9px;">
          <div style="font-size:9px;font-weight:800;color:#0B6650;text-transform:uppercase;">Implementation</div>
          <div style="font-size:9.5px;color:#1e293b;margin-top:3px;line-height:1.4;">${escapePrintHtml(ltp.config.implementationSummary)}</div>
        </div>
        <div style="border:1px solid #cbd5e1;border-top:3px solid #D98A16;border-radius:6px;padding:7px 9px;">
          <div style="font-size:9px;font-weight:800;color:#9A5D0A;text-transform:uppercase;">Impact &amp; Assessment</div>
          <div style="font-size:9.5px;color:#1e293b;margin-top:3px;line-height:1.4;">${escapePrintHtml(ltp.config.impactSummary)}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;table-layout:fixed;">
        <thead>
          <tr style="background:#1A3DA0;color:#ffffff;">
            <th style="border:1px solid #1A3DA0;padding:7px;font-size:10px;text-align:left;width:10%;">Year</th>
            ${KS2_TERMS.map(
              (t) =>
                `<th style="border:1px solid #1A3DA0;padding:7px;font-size:10px;text-align:left;width:30%;">${escapePrintHtml(t)}<div style="font-weight:400;font-size:8.5px;opacity:0.9;margin-top:2px;">${escapePrintHtml(ltp.config.termFocusNotes[t])}</div></th>`
            ).join('')}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
      ${resourcesHtml}
      ${buildHouseStyleFooterHtml()}
    </div>
  `;
}

export function buildMediumTermPlanPrintHtml(
  mtp: ResolvedMediumTermPlan,
  teacherName: string
): string {
  const header = buildHouseStyleHeaderHtml({
    documentType: 'Medium Term Plan (MTP)',
    title: `${mtp.unit.yearGroup} · ${mtp.unit.term} — ${mtp.unit.title}`,
    subtitle: `Strand: ${mtp.strandStyle.canonical} · Primary Tool: ${mtp.unit.softwareTool || 'Computing Lab'} · ${mtp.lessons.length} Lessons`,
    metaRight: [teacherName, `${mtp.unit.yearGroup} · ${mtp.unit.term}`],
  });

  const lessonRows = mtp.lessons
    .map(
      (lesson) => `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:6px;font-weight:800;color:${mtp.strandStyle.deepHex};width:9%;">Lesson ${lesson.lessonNumber}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;font-weight:700;color:#0f172a;width:22%;">${escapePrintHtml(lesson.title)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;color:#1e293b;width:30%;">${escapePrintHtml(lesson.learningObjective)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;color:#334155;width:25%;">${lesson.objectives.map((o, idx) => `${idx + 1}. ${escapePrintHtml(o.text)}`).join('<br/>')}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;color:#334155;width:14%;">${escapePrintHtml(lesson.gameType.toUpperCase())} (${lesson.gameData.length} items)</td>
      </tr>`
    )
    .join('');

  const vocabHtml = mtp.unit.wordWall
    .map(
      (w) =>
        `<span style="display:inline-block;margin:2px 4px 2px 0;padding:3px 7px;border-radius:4px;border:1px solid #cbd5e1;background:#f8fafc;font-size:9.5px;"><strong>${escapePrintHtml(w.term)}:</strong> ${escapePrintHtml(w.definition)}</span>`
    )
    .join('');

  return `
    <div class="hs-doc-header" style="background:#ffffff;color:#0f172a;page-break-after:always;break-after:page;">
      ${header}
      <div style="border-left:4px solid ${mtp.strandStyle.hex};background:${mtp.strandStyle.tintHex};padding:8px 10px;border-radius:6px;margin-bottom:10px;font-size:10.5px;">
        <strong style="color:${mtp.strandStyle.deepHex};">Unit Overview:</strong> ${escapePrintHtml(mtp.unitOverview)}
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:10px;">
        <tr>
          <td style="border:1px solid #cbd5e1;padding:7px;width:50%;vertical-align:top;">
            <div style="font-weight:800;color:#1A3DA0;margin-bottom:3px;">UK National Curriculum Objectives</div>
            <div style="white-space:pre-line;line-height:1.4;">${escapePrintHtml(mtp.ncObjectives)}</div>
          </td>
          <td style="border:1px solid #cbd5e1;padding:7px;width:50%;vertical-align:top;">
            <div style="font-weight:800;color:#0B6650;margin-bottom:3px;">Spiral Progression (Prior Learning &amp; Next Steps)</div>
            <div style="margin-bottom:4px;"><strong>Prior:</strong> ${escapePrintHtml(mtp.priorLearning)}</div>
            <div><strong>Next:</strong> ${escapePrintHtml(mtp.nextSteps)}</div>
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:7px;vertical-align:top;">
            <div style="font-weight:800;color:#9A5D0A;margin-bottom:3px;">Assessment &amp; Moderation Criteria</div>
            <div style="white-space:pre-line;line-height:1.4;">${escapePrintHtml(mtp.assessmentCriteria)}</div>
          </td>
          <td style="border:1px solid #cbd5e1;padding:7px;vertical-align:top;">
            <div style="font-weight:800;color:#B2361F;margin-bottom:3px;">Differentiation &amp; Inclusion (SEND · EAL · Greater Depth)</div>
            <div style="white-space:pre-line;line-height:1.4;">${escapePrintHtml(mtp.differentiationStrategy)}</div>
          </td>
        </tr>
      </table>

      <div style="font-size:11px;font-weight:800;color:#0f172a;margin:8px 0 4px;">Lesson-by-Lesson Sequence (${mtp.lessons.length} Lessons)</div>
      <table style="width:100%;border-collapse:collapse;font-size:9.5px;margin-bottom:10px;">
        <thead>
          <tr style="background:${mtp.strandStyle.hex};color:#ffffff;">
            <th style="border:1px solid ${mtp.strandStyle.hex};padding:6px;text-align:left;">Lesson</th>
            <th style="border:1px solid ${mtp.strandStyle.hex};padding:6px;text-align:left;">Title</th>
            <th style="border:1px solid ${mtp.strandStyle.hex};padding:6px;text-align:left;">Learning Objective (WALT)</th>
            <th style="border:1px solid ${mtp.strandStyle.hex};padding:6px;text-align:left;">Success Criteria (WILF)</th>
            <th style="border:1px solid ${mtp.strandStyle.hex};padding:6px;text-align:left;">AfL Check</th>
          </tr>
        </thead>
        <tbody>${lessonRows}</tbody>
      </table>

      <div style="border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;margin-bottom:8px;">
        <div style="font-size:10px;font-weight:800;color:#1A3DA0;margin-bottom:4px;">Key Unit Vocabulary (Word Wall)</div>
        <div>${vocabHtml}</div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:9.5px;">
        <div style="border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-weight:800;color:#0B6650;margin-bottom:3px;">Cross-Curricular &amp; Online Safety</div>
          <div style="white-space:pre-line;">${escapePrintHtml(mtp.crossCurricularLinks)}</div>
        </div>
        <div style="border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;">
          <div style="font-weight:800;color:#1A3DA0;margin-bottom:3px;">Resources &amp; Integrated Uploads</div>
          <div style="white-space:pre-line;">${escapePrintHtml(mtp.keyResourcesNote)}</div>
        </div>
      </div>
      ${buildHouseStyleFooterHtml()}
    </div>
  `;
}
