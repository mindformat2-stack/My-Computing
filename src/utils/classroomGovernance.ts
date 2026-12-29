import type {
  HomeModeSettings,
  OutOfHoursAccessMode,
  PushedFocusSignal,
  SchoolBellSchedule,
  SchoolHouseId,
  Student,
  TermId,
  Unit,
  YearGroup,
} from '../types/afl';
import { sanitiseLoginCode } from './aflHelpers';
import { getLivePeriodStatus } from './schoolTimetableEngine';

const TERM_SEQUENCE: TermId[] = ['Term 1', 'Term 2', 'Term 3'];
const VALID_YEARS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const VALID_HOUSES: SchoolHouseId[] = ['Bell', 'Wright', 'Edison', 'Curie'];

/**
 * Computes an automatic expiry ISO timestamp for a teacher-pushed classroom focus signal.
 * Uses the active Qatar bell period's remaining duration when in school hours, or falls back
 * to a bounded 45-minute safety window so banners never linger into home study.
 */
export function computeFocusSignalExpiry(
  bellSchedule?: SchoolBellSchedule,
  nowDate: Date = new Date(),
  fallbackMinutes = 45
): string {
  const live = getLivePeriodStatus(bellSchedule, undefined, nowDate);
  if (live.activePeriod && live.remainingSec > 60) {
    // Clamp between 3 minutes and 90 minutes so short end-of-period pushes still stay readable
    const clampedSec = Math.max(180, Math.min(90 * 60, live.remainingSec));
    return new Date(nowDate.getTime() + clampedSec * 1000).toISOString();
  }
  const safeFallbackMs = Math.max(5, Math.min(90, fallbackMinutes)) * 60 * 1000;
  return new Date(nowDate.getTime() + safeFallbackMs).toISOString();
}

/**
 * Determines whether a teacher-pushed focus signal (e.g. Eyes on the Board) should be shown
 * to a specific pupil right now.
 * - Never renders expired signals.
 * - Never renders outside school hours / in Home Mode unless `allowAtHome === true`.
 * - Respects optional class scoping.
 */
export function isFocusSignalVisibleToPupil(params: {
  signal: PushedFocusSignal | null | undefined;
  className: string;
  isHomeMode: boolean;
  inSchoolHours: boolean;
  nowDate?: Date;
}): boolean {
  const { signal, className, isHomeMode, inSchoolHours, nowDate = new Date() } = params;
  if (!signal) return false;
  if (signal.className && signal.className !== className) return false;

  if (signal.expiresAt) {
    const expMs = new Date(signal.expiresAt).getTime();
    if (Number.isFinite(expMs) && nowDate.getTime() >= expMs) {
      return false;
    }
  } else if (signal.pushedAt) {
    // Legacy signals without expiresAt auto-expire after 60 minutes so stale banners never persist
    const pushedMs = new Date(signal.pushedAt).getTime();
    if (Number.isFinite(pushedMs) && nowDate.getTime() - pushedMs >= 60 * 60 * 1000) {
      return false;
    }
  }

  if ((isHomeMode || !inSchoolHours) && !signal.allowAtHome) {
    return false;
  }

  return true;
}

export interface EffectiveOutOfHoursAccess {
  isOutOfHours: boolean;
  effectiveMode: 'school-live' | OutOfHoursAccessMode;
  restrictToCurrentLesson: boolean;
  source: 'school-hours' | 'class-override' | 'global-default';
  label: string;
}

/**
 * Resolves whether a pupil is in School Hours, Out-of-Hours Independent Work Only,
 * or Out-of-Hours Full Lesson Pack using the global switch plus per-class overrides.
 */
export function resolveEffectiveOutOfHoursAccess(params: {
  homeModeSettings: HomeModeSettings;
  className: string;
  inSchoolHours: boolean;
}): EffectiveOutOfHoursAccess {
  const { homeModeSettings, className, inSchoolHours } = params;

  const isOutOfHours =
    homeModeSettings.forceHomeMode ||
    (homeModeSettings.autoAfterSchoolHours && !inSchoolHours);

  if (!isOutOfHours) {
    return {
      isOutOfHours: false,
      effectiveMode: 'school-live',
      restrictToCurrentLesson: false,
      source: 'school-hours',
      label: 'School Lab Session',
    };
  }

  const classOverride = homeModeSettings.classOutOfHoursOverrides?.[className];
  if (classOverride && classOverride !== 'inherit') {
    return {
      isOutOfHours: true,
      effectiveMode: classOverride,
      restrictToCurrentLesson: classOverride === 'independent-only',
      source: 'class-override',
      label:
        classOverride === 'full-lesson-pack'
          ? `Full Lesson Pack (${className} override)`
          : `Independent Work Only (${className} override)`,
    };
  }

  const globalMode: OutOfHoursAccessMode =
    homeModeSettings.outOfHoursMode ?? 'independent-only';

  return {
    isOutOfHours: true,
    effectiveMode: globalMode,
    restrictToCurrentLesson: globalMode === 'independent-only',
    source: 'global-default',
    label:
      globalMode === 'full-lesson-pack'
        ? 'Full Lesson Pack (Out of School Hours)'
        : 'Independent Work Only (Current Lesson)',
  };
}

/**
 * Deterministic unit sorter within a given Year Group & Term.
 * Respects teacher-assigned `displayOrder` first, then `unitNumber`, then stable id.
 */
export function sortUnitsForTerm(
  units: readonly Unit[],
  yearGroup: YearGroup,
  term: TermId
): Unit[] {
  return units
    .filter((u) => !u.isArchived && u.yearGroup === yearGroup && u.term === term)
    .sort((a, b) => {
      const orderA = a.displayOrder ?? a.unitNumber ?? 99;
      const orderB = b.displayOrder ?? b.unitNumber ?? 99;
      if (orderA !== orderB) return orderA - orderB;
      const numA = a.unitNumber ?? 99;
      const numB = b.unitNumber ?? 99;
      if (numA !== numB) return numA - numB;
      return a.id.localeCompare(b.id);
    });
}

/**
 * Deterministic sorter for all active units of a Year Group across Terms 1, 2 & 3.
 */
export function sortAllUnitsForYear(units: readonly Unit[], yearGroup: YearGroup): Unit[] {
  return units
    .filter((u) => !u.isArchived && u.yearGroup === yearGroup)
    .sort((a, b) => {
      const termA = TERM_SEQUENCE.indexOf(a.term as TermId);
      const termB = TERM_SEQUENCE.indexOf(b.term as TermId);
      const safeTermA = termA === -1 ? 99 : termA;
      const safeTermB = termB === -1 ? 99 : termB;
      if (safeTermA !== safeTermB) return safeTermA - safeTermB;
      const orderA = a.displayOrder ?? a.unitNumber ?? 99;
      const orderB = b.displayOrder ?? b.unitNumber ?? 99;
      if (orderA !== orderB) return orderA - orderB;
      return a.id.localeCompare(b.id);
    });
}

export interface ParsedStudentCsvRow {
  lineNumber: number;
  action: 'add' | 'transfer' | 'update' | 'unchanged';
  code?: string;
  firstName: string;
  lastName: string;
  className: string;
  yearGroup: YearGroup;
  houseTeam?: SchoolHouseId;
  previousClassName?: string;
  previousYearGroup?: YearGroup;
}

/**
 * Parses a teacher-uploaded CSV for adding, updating, or transferring students in bulk.
 * Accepted columns (case-insensitive, header row optional):
 *   code, firstName, lastName, className, yearGroup, houseTeam
 */
export function parseStudentTransferCsv(
  rawCsv: string,
  existingStudents: readonly Student[]
): { rows: ParsedStudentCsvRow[]; errors: string[] } {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { rows: [], errors: ['CSV input is empty.'] };
  }

  const byCode = new Map<string, Student>();
  const byNameAndClass = new Map<string, Student>();
  for (const st of existingStudents) {
    byCode.set(sanitiseLoginCode(st.code), st);
    const key = `${(st.firstName || st.displayName).toLowerCase()}::${st.className.toLowerCase()}`;
    byNameAndClass.set(key, st);
  }

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if ((ch === ',' || ch === '\t') && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const firstCells = splitLine(lines[0]).map((c) => c.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const hasHeader =
    firstCells.includes('firstname') ||
    firstCells.includes('forename') ||
    firstCells.includes('legalforename') ||
    firstCells.includes('classname') ||
    firstCells.includes('reggroup') ||
    firstCells.includes('registrationgroup') ||
    firstCells.includes('yeargroup') ||
    firstCells.includes('ncyear') ||
    firstCells.includes('code') ||
    firstCells.includes('upn') ||
    firstCells.includes('admissionnumber') ||
    firstCells.includes('adno');

  const startIdx = hasHeader ? 1 : 0;
  const colIdx = {
    code: hasHeader
      ? firstCells.findIndex(
          (c) => c === 'code' || c === 'passcode' || c === 'studentcode' || c === 'pupilcode'
        )
      : 0,
    adNo: hasHeader
      ? firstCells.findIndex(
          (c) => c === 'adno' || c === 'admissionnumber' || c === 'admissionno'
        )
      : -1,
    upn: hasHeader ? firstCells.findIndex((c) => c === 'upn') : -1,
    firstName: hasHeader
      ? firstCells.findIndex(
          (c) =>
            c === 'firstname' ||
            c === 'first' ||
            c === 'name' ||
            c === 'forename' ||
            c === 'legalforename' ||
            c === 'preferredforename'
        )
      : 1,
    lastName: hasHeader
      ? firstCells.findIndex(
          (c) =>
            c === 'lastname' ||
            c === 'last' ||
            c === 'surname' ||
            c === 'legalsurname' ||
            c === 'familyname'
        )
      : 2,
    className: hasHeader
      ? firstCells.findIndex(
          (c) =>
            c === 'classname' ||
            c === 'class' ||
            c === 'form' ||
            c === 'reggroup' ||
            c === 'registrationgroup' ||
            c === 'reg'
        )
      : 3,
    yearGroup: hasHeader
      ? firstCells.findIndex(
          (c) => c === 'yeargroup' || c === 'year' || c === 'ncyear' || c === 'yeargrp'
        )
      : 4,
    houseTeam: hasHeader ? firstCells.findIndex((c) => c === 'houseteam' || c === 'house') : 5,
  };

  const rows: ParsedStudentCsvRow[] = [];
  const errors: string[] = [];

  for (let i = startIdx; i < lines.length; i += 1) {
    const cells = splitLine(lines[i]);
    const lineNum = i + 1;

    const rawCode = colIdx.code >= 0 ? (cells[colIdx.code] ?? '').trim() : '';
    const code = rawCode ? sanitiseLoginCode(rawCode) : '';
    const firstName = colIdx.firstName >= 0 ? (cells[colIdx.firstName] ?? '').trim() : '';
    const lastName = colIdx.lastName >= 0 ? (cells[colIdx.lastName] ?? '').trim() : '';
    const className = (colIdx.className >= 0 ? (cells[colIdx.className] ?? '') : '').trim().toUpperCase();
    const rawYear = (colIdx.yearGroup >= 0 ? (cells[colIdx.yearGroup] ?? '') : '').trim();
    const rawHouse = (colIdx.houseTeam >= 0 ? (cells[colIdx.houseTeam] ?? '') : '').trim();

    if (!className) {
      errors.push(`Line ${lineNum}: Missing class name.`);
      continue;
    }

    // Infer YearGroup from rawYear or leading digit of className (e.g. "4B" -> "Year 4")
    let yearGroup: YearGroup | null = null;
    const normalizedYear = rawYear.replace(/^y/i, 'Year ').replace(/^year\s*/i, 'Year ');
    if (VALID_YEARS.includes(normalizedYear as YearGroup)) {
      yearGroup = normalizedYear as YearGroup;
    } else if (/^[3-6]$/.test(rawYear)) {
      yearGroup = `Year ${rawYear}` as YearGroup;
    } else {
      const m = className.match(/^([3-6])/);
      if (m) yearGroup = `Year ${m[1]}` as YearGroup;
    }

    if (!yearGroup) {
      errors.push(`Line ${lineNum}: Invalid or missing Year Group ("${rawYear || className}"). Use Year 3–Year 6.`);
      continue;
    }

    let houseTeam: SchoolHouseId | undefined;
    if (rawHouse) {
      const matchedHouse = VALID_HOUSES.find((h) => h.toLowerCase() === rawHouse.toLowerCase());
      if (!matchedHouse) {
        errors.push(`Line ${lineNum}: Unknown house "${rawHouse}". Use Bell, Wright, Edison, or Curie.`);
        continue;
      }
      houseTeam = matchedHouse;
    }

    const existing =
      (code ? byCode.get(code) : undefined) ??
      (firstName ? byNameAndClass.get(`${firstName.toLowerCase()}::${className.toLowerCase()}`) : undefined);

    if (!existing && !firstName) {
      errors.push(`Line ${lineNum}: First name is required when adding a new student.`);
      continue;
    }

    if (existing) {
      const classChanged = existing.className !== className || existing.yearGroup !== yearGroup;
      const metaChanged =
        (firstName && firstName !== (existing.firstName ?? '')) ||
        (lastName && lastName !== (existing.lastName ?? '')) ||
        (houseTeam && houseTeam !== existing.profile?.houseTeam);
      rows.push({
        lineNumber: lineNum,
        action: classChanged ? 'transfer' : metaChanged ? 'update' : 'unchanged',
        code: existing.code,
        firstName: firstName || existing.firstName || existing.displayName,
        lastName: lastName || existing.lastName || '',
        className,
        yearGroup,
        houseTeam,
        previousClassName: existing.className,
        previousYearGroup: existing.yearGroup,
      });
    } else {
      rows.push({
        lineNumber: lineNum,
        action: 'add',
        code: code || undefined,
        firstName,
        lastName,
        className,
        yearGroup,
        houseTeam,
      });
    }
  }

  return { rows, errors };
}

/**
 * Identifies active students in the classes covered by a SIMS/MIS CSV upload
 * who are absent from the uploaded sheet (potential mid-term leavers), so
 * teachers can review a diff preview before optionally archiving them.
 */
export function computeRosterSyncLeavers(
  parsedRows: readonly ParsedStudentCsvRow[],
  existingStudents: readonly Student[]
): Student[] {
  if (parsedRows.length === 0) return [];
  const coveredClasses = new Set(parsedRows.map((r) => r.className.toUpperCase()));
  const matchedCodes = new Set(
    parsedRows.map((r) => (r.code ? sanitiseLoginCode(r.code) : '')).filter(Boolean)
  );
  const matchedNames = new Set(
    parsedRows.map((r) => `${r.firstName.trim().toLowerCase()}::${r.className.toUpperCase()}`)
  );

  return existingStudents.filter((s) => {
    if (!s.active) return false;
    const cls = s.className.toUpperCase();
    if (!coveredClasses.has(cls)) return false;
    if (matchedCodes.has(sanitiseLoginCode(s.code))) return false;
    const first = (s.firstName || s.displayName.split(' ')[0] || '').trim().toLowerCase();
    if (matchedNames.has(`${first}::${cls}`)) return false;
    return true;
  });
}

export interface ClassPromotionRule {
  sourceClassName: string;
  sourceYearGroup: YearGroup;
  studentCount: number;
  targetClassName: string;
  targetYearGroup: YearGroup | 'Archive';
}

/**
 * Builds default end-of-year class promotion rules:
 *   3A -> 4A (Year 4), 4A -> 5A (Year 5), 5A -> 6A (Year 6), 6A -> Archive (KS3 Graduation)
 */
export function buildDefaultClassPromotionRules(
  students: readonly Student[]
): ClassPromotionRule[] {
  const grouped = new Map<string, { yearGroup: YearGroup; count: number }>();
  for (const st of students) {
    if (!st.active) continue;
    const prev = grouped.get(st.className);
    if (prev) {
      prev.count += 1;
    } else {
      grouped.set(st.className, { yearGroup: st.yearGroup, count: 1 });
    }
  }

  const nextYearMap: Record<YearGroup, YearGroup | 'Archive'> = {
    'Year 3': 'Year 4',
    'Year 4': 'Year 5',
    'Year 5': 'Year 6',
    'Year 6': 'Archive',
  };

  return Array.from(grouped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([className, info]) => {
      const targetYear = nextYearMap[info.yearGroup];
      const suffix = className.replace(/^[3-6]/, '');
      const targetClassName =
        targetYear === 'Archive'
          ? 'Graduated (Archived)'
          : `${targetYear.replace('Year ', '')}${suffix}`;
      return {
        sourceClassName: className,
        sourceYearGroup: info.yearGroup,
        studentCount: info.count,
        targetClassName,
        targetYearGroup: targetYear,
      };
    });
}
