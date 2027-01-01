import type {
  RecentMarkingContext,
  RecentMarkingTabTarget,
  StaffPreferences,
  TeacherQuickToolHub,
  TeacherQuickToolId,
  YearGroup,
} from '../types/afl';
import { formatClassDisplayName } from './classHouseNames';

export const MAX_PINNED_QUICK_LINKS = 3;
export const MAX_RECENT_MARKING_HISTORY = 3;

export type TeacherQuickToolIconKey =
  | 'lock'
  | 'activity'
  | 'monitor'
  | 'wand'
  | 'zap'
  | 'clipboard-check'
  | 'users'
  | 'file-check'
  | 'cloud-sun'
  | 'calendar-clock'
  | 'clipboard-list'
  | 'bar-chart-3'
  | 'file-spreadsheet'
  | 'shield-check'
  | 'settings'
  | 'sparkles';

export interface TeacherQuickToolDefinition {
  id: TeacherQuickToolId;
  label: string;
  shortLabel: string;
  hub: TeacherQuickToolHub;
  icon: TeacherQuickToolIconKey;
  description: string;
  adminOnly?: boolean;
}

export const TEACHER_QUICK_TOOL_HUBS: readonly TeacherQuickToolHub[] = [
  'Teach Live',
  'Assess & Markbook',
  'Timetable & Duties',
  'Reports & Admin',
] as const;

export const TEACHER_QUICK_TOOLS: readonly TeacherQuickToolDefinition[] = [
  // Teach Live
  {
    id: 'spotlight-lock',
    label: 'Spotlight Lock',
    shortLabel: 'Spotlight Lock',
    hub: 'Teach Live',
    icon: 'lock',
    description: 'Lock pupil screens to the active lesson step',
  },
  {
    id: 'class-stretch',
    label: 'Class Stretch (20s)',
    shortLabel: 'Stretch (20s)',
    hub: 'Teach Live',
    icon: 'sparkles',
    description: 'Launch a 20-20-20 eyes-off-screen class stretch break (+5 XP)',
  },
  {
    id: 'live-heatmap',
    label: 'Live AfL Grid',
    shortLabel: 'Live AfL Grid',
    hub: 'Teach Live',
    icon: 'activity',
    description: 'Monitor live Traffic Light RAG & Silent Hands',
  },
  {
    id: 'projector-board',
    label: 'Projector Board',
    shortLabel: 'Projector',
    hub: 'Teach Live',
    icon: 'monitor',
    description: 'Switch to interactive whiteboard presentation mode',
  },
  {
    id: 'lab-magic',
    label: 'Classroom Lab',
    shortLabel: 'Lab Tools',
    hub: 'Teach Live',
    icon: 'wand',
    description: 'Open lab timer, focus banners & classroom magic',
  },

  // Assess & Markbook
  {
    id: 'speed-mark',
    label: 'SpeedMark',
    shortLabel: 'SpeedMark',
    hub: 'Assess & Markbook',
    icon: 'zap',
    description: 'Rapidly record M / WD / P / C / D grades & Effort 1–5',
  },
  {
    id: 'marking-gallery',
    label: 'Marking Gallery',
    shortLabel: 'Marking Gallery',
    hub: 'Assess & Markbook',
    icon: 'clipboard-check',
    description: 'Review pupil submissions and guided support groups',
  },
  {
    id: 'pupil-profiles',
    label: 'Pupil Profiles',
    shortLabel: 'Pupil Profiles',
    hub: 'Assess & Markbook',
    icon: 'users',
    description: 'Open KCSIE-scoped pupil records and SEN provisions',
  },
  {
    id: 'exam-bank',
    label: 'Exams & Quizzes',
    shortLabel: 'Exams',
    hub: 'Assess & Markbook',
    icon: 'file-check',
    description: 'Create and review KS2 practical and theory papers',
  },

  // Timetable & Duties
  {
    id: 'todays-duties',
    label: "Today's Duties",
    shortLabel: "Today's Duties",
    hub: 'Timetable & Duties',
    icon: 'cloud-sun',
    description: "Check today's lessons, weather mode & break duties",
  },
  {
    id: 'my-timetable',
    label: 'My Timetable',
    shortLabel: 'My Timetable',
    hub: 'Timetable & Duties',
    icon: 'calendar-clock',
    description: 'View and update your weekly KS2 lab timetable',
  },
  {
    id: 'master-duty-rota',
    label: 'Master Duty Rota',
    shortLabel: 'Master Duty Rota',
    hub: 'Timetable & Duties',
    icon: 'clipboard-list',
    description: 'Manage whole-school break and after-school duty rota',
    adminOnly: true,
  },

  // Reports & Admin
  {
    id: 'sims-csv-export',
    label: 'SIMS 7 CSV Export',
    shortLabel: 'SIMS 7 CSV',
    hub: 'Reports & Admin',
    icon: 'bar-chart-3',
    description: 'Jump directly to SIMS 7 UTF-8 Markbook CSV export',
    adminOnly: true,
  },
  {
    id: 'slt-reports',
    label: 'SLT Reports',
    shortLabel: 'SLT Reports',
    hub: 'Reports & Admin',
    icon: 'file-spreadsheet',
    description: 'Whole-school attainment analytics & governor summaries',
    adminOnly: true,
  },
  {
    id: 'safeguarding-controls',
    label: 'Controls & Safety',
    shortLabel: 'Controls & Safety',
    hub: 'Reports & Admin',
    icon: 'shield-check',
    description: 'Safeguarding queue, UKCIS strands & lab controls',
    adminOnly: true,
  },
  {
    id: 'staff-pins',
    label: 'Staff & PINs',
    shortLabel: 'Staff & PINs',
    hub: 'Reports & Admin',
    icon: 'settings',
    description: 'Manage staff roles, class allocations & quick PINs',
    adminOnly: true,
  },
] as const;

export const TEACHER_QUICK_TOOL_MAP: Record<TeacherQuickToolId, TeacherQuickToolDefinition> =
  TEACHER_QUICK_TOOLS.reduce(
    (acc, tool) => {
      acc[tool.id] = tool;
      return acc;
    },
    {} as Record<TeacherQuickToolId, TeacherQuickToolDefinition>
  );

export const STANDARD_TEACHER_DEFAULT_PINS: readonly TeacherQuickToolId[] = [
  'spotlight-lock',
  'speed-mark',
  'todays-duties',
] as const;

export const ADMIN_DEFAULT_PINS: readonly TeacherQuickToolId[] = [
  'spotlight-lock',
  'master-duty-rota',
  'sims-csv-export',
] as const;

const VALID_YEAR_GROUPS = new Set<YearGroup>(['Year 3', 'Year 4', 'Year 5', 'Year 6']);
const VALID_TAB_TARGETS = new Set<RecentMarkingTabTarget>(['heatmap', 'speed-mark', 'marking']);

export function getDefaultPinnedQuickLinks(isAdmin: boolean): TeacherQuickToolId[] {
  return [...(isAdmin ? ADMIN_DEFAULT_PINS : STANDARD_TEACHER_DEFAULT_PINS)];
}

export function getAvailableQuickTools(isAdmin: boolean): TeacherQuickToolDefinition[] {
  return TEACHER_QUICK_TOOLS.filter((tool) => isAdmin || !tool.adminOnly);
}

export function getQuickToolsByHub(
  isAdmin: boolean
): Array<{ hub: TeacherQuickToolHub; tools: TeacherQuickToolDefinition[] }> {
  const available = getAvailableQuickTools(isAdmin);
  return TEACHER_QUICK_TOOL_HUBS.map((hub) => ({
    hub,
    tools: available.filter((tool) => tool.hub === hub),
  })).filter((group) => group.tools.length > 0);
}

export function isQuickToolAllowedForRole(toolId: string, isAdmin: boolean): toolId is TeacherQuickToolId {
  const def = TEACHER_QUICK_TOOL_MAP[toolId as TeacherQuickToolId];
  if (!def) return false;
  if (def.adminOnly && !isAdmin) return false;
  return true;
}

export function sanitisePinnedQuickLinks(
  raw: unknown,
  isAdmin: boolean
): TeacherQuickToolId[] {
  if (!Array.isArray(raw)) {
    return getDefaultPinnedQuickLinks(isAdmin);
  }
  const seen = new Set<TeacherQuickToolId>();
  const clean: TeacherQuickToolId[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    if (!isQuickToolAllowedForRole(item, isAdmin)) continue;
    if (seen.has(item)) continue;
    seen.add(item);
    clean.push(item);
    if (clean.length >= MAX_PINNED_QUICK_LINKS) break;
  }
  return clean;
}

export function togglePinnedQuickLink(
  current: readonly TeacherQuickToolId[],
  toolId: TeacherQuickToolId,
  isAdmin: boolean
): {
  next: TeacherQuickToolId[];
  status: 'pinned' | 'unpinned' | 'max-reached' | 'disallowed';
} {
  if (!isQuickToolAllowedForRole(toolId, isAdmin)) {
    return { next: [...current], status: 'disallowed' };
  }
  const existingIdx = current.indexOf(toolId);
  if (existingIdx >= 0) {
    return {
      next: current.filter((id) => id !== toolId),
      status: 'unpinned',
    };
  }
  if (current.length >= MAX_PINNED_QUICK_LINKS) {
    return {
      next: [...current],
      status: 'max-reached',
    };
  }
  return {
    next: [...current, toolId],
    status: 'pinned',
  };
}

export function sanitiseRecentMarkingContext(raw: unknown): RecentMarkingContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const className = typeof obj.className === 'string' ? obj.className.trim().slice(0, 60) : '';
  const yearGroup = typeof obj.yearGroup === 'string' ? (obj.yearGroup as YearGroup) : null;
  const unitId = typeof obj.unitId === 'string' ? obj.unitId.trim().slice(0, 120) : '';
  const unitTitle = typeof obj.unitTitle === 'string' ? obj.unitTitle.trim().slice(0, 160) : '';
  const tabTarget = typeof obj.tabTarget === 'string' ? (obj.tabTarget as RecentMarkingTabTarget) : 'heatmap';
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.trim().slice(0, 40) : '';

  if (!className || !yearGroup || !VALID_YEAR_GROUPS.has(yearGroup) || !unitId || !unitTitle) {
    return null;
  }

  return {
    className,
    yearGroup,
    unitId,
    unitTitle,
    tabTarget: VALID_TAB_TARGETS.has(tabTarget) ? tabTarget : 'heatmap',
    updatedAt: updatedAt || new Date().toISOString(),
  };
}

export function sanitiseRecentMarkingHistory(raw: unknown): RecentMarkingContext[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: RecentMarkingContext[] = [];
  for (const entry of raw) {
    const item = sanitiseRecentMarkingContext(entry);
    if (!item) continue;
    const dedupeKey = `${item.className.toLowerCase()}::${item.unitId.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    clean.push(item);
    if (clean.length >= MAX_RECENT_MARKING_HISTORY) break;
  }
  return clean;
}

export function recordRecentMarkingInHistory(
  history: readonly RecentMarkingContext[],
  incoming: RecentMarkingContext
): RecentMarkingContext[] {
  const cleanIncoming = sanitiseRecentMarkingContext(incoming);
  if (!cleanIncoming) return [...history].slice(0, MAX_RECENT_MARKING_HISTORY);
  const targetKey = `${cleanIncoming.className.toLowerCase()}::${cleanIncoming.unitId.toLowerCase()}`;
  const remaining = history.filter(
    (entry) => `${entry.className.toLowerCase()}::${entry.unitId.toLowerCase()}` !== targetKey
  );
  return [cleanIncoming, ...remaining].slice(0, MAX_RECENT_MARKING_HISTORY);
}

export function canStaffAccessClass(
  className: string,
  options: { isAdmin: boolean; assignedClasses: readonly string[] }
): boolean {
  if (!className.trim()) return false;
  if (options.isAdmin) return true;
  if (options.assignedClasses.length === 0) return true;
  return options.assignedClasses.includes(className);
}

export function filterRecentHistoryForStaff(
  history: readonly RecentMarkingContext[],
  options: {
    isAdmin: boolean;
    assignedClasses: readonly string[];
    validClassNames?: ReadonlySet<string>;
  }
): RecentMarkingContext[] {
  return history
    .filter((entry) => {
      if (!canStaffAccessClass(entry.className, options)) return false;
      if (options.validClassNames && options.validClassNames.size > 0 && !options.validClassNames.has(entry.className)) {
        return false;
      }
      return true;
    })
    .slice(0, MAX_RECENT_MARKING_HISTORY);
}

export function resolveFirstAssignedClass(options: {
  isAdmin: boolean;
  assignedClasses: readonly string[];
  allClassNames: readonly string[];
}): string | null {
  if (!options.isAdmin && options.assignedClasses.length > 0) {
    const firstValidAssigned = options.assignedClasses.find((cls) =>
      options.allClassNames.length === 0 ? Boolean(cls.trim()) : options.allClassNames.includes(cls)
    );
    return firstValidAssigned ?? options.assignedClasses[0] ?? null;
  }
  return options.allClassNames[0] ?? null;
}

/**
 * Formats a full unit title (e.g. "Unit 3: Sequencing Sounds & Coding") into a
 * concise Resume Pill label (e.g. "Unit 3 (Sequencing)").
 */
export function formatCompactUnitLabel(unitTitle: string, unitNumber?: number): string {
  const trimmed = unitTitle.trim();
  if (!trimmed) return unitNumber ? `Unit ${unitNumber}` : 'Active Unit';

  const unitPrefixMatch = trimmed.match(/^Unit\s+(\d+)\s*[:\-–—]?\s*(.*)$/i);
  if (unitPrefixMatch) {
    const num = unitPrefixMatch[1];
    const rest = unitPrefixMatch[2].trim();
    if (!rest) return `Unit ${num}`;
    const shortTopic = rest.length <= 18 ? rest : `${rest.split(/[\s,&/]+/)[0] ?? rest.slice(0, 14)}`;
    return `Unit ${num} (${shortTopic})`;
  }

  if (typeof unitNumber === 'number' && unitNumber > 0) {
    const shortTopic = trimmed.length <= 18 ? trimmed : `${trimmed.split(/[\s,&/]+/)[0] ?? trimmed.slice(0, 14)}`;
    return `Unit ${unitNumber} (${shortTopic})`;
  }

  return trimmed.length <= 24 ? trimmed : `${trimmed.slice(0, 21).trimEnd()}…`;
}

export function formatResumePillLabel(ctx: RecentMarkingContext): string {
  const cls = formatClassDisplayName(ctx.className);
  const unit = formatCompactUnitLabel(ctx.unitTitle);
  return `${cls} · ${unit}`;
}

export function formatRelativeMarkingTime(updatedAtIso: string, nowMs: number = Date.now()): string {
  const parsedMs = Date.parse(updatedAtIso);
  if (!Number.isFinite(parsedMs)) return 'Last marked recently';
  const diffMs = Math.max(0, nowMs - parsedMs);
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return 'Last marked just now';
  if (diffMins === 1) return 'Last marked 1 min ago';
  if (diffMins < 60) return `Last marked ${diffMins} mins ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours === 1) return 'Last marked 1 hr ago';
  if (diffHours < 24) return `Last marked ${diffHours} hrs ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Last marked yesterday';
  return `Last marked ${diffDays} days ago`;
}

export function createDefaultStaffPreferences(staffId: string, isAdmin: boolean): StaffPreferences {
  return {
    staffId,
    pinnedQuickLinks: getDefaultPinnedQuickLinks(isAdmin),
    recentMarkingContext: null,
    recentMarkingHistory: [],
    updatedAt: new Date().toISOString(),
  };
}
