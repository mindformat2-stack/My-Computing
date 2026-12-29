import type { Student } from '../types/afl';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Escapes a CSV cell using RFC-4180 quoting and neutralizes spreadsheet formula injection
 * (`=`, `+`, `-`, `@`, tab, CR) so Excel & Capita SIMS 7 imports remain safe.
 */
export function escapeSafeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = FORMULA_PREFIX.test(raw.trimStart()) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Builds a UTF-8 BOM (`\uFEFF`) + CRLF (`\r\n`) CSV payload safe for Microsoft Excel,
 * Capita SIMS 7, and Arabic/UTF-8 names.
 */
export function buildUtf8Csv(
  header: readonly (string | number | null | undefined)[],
  rows: readonly (readonly (string | number | null | undefined)[])[]
): string {
  const lines = [
    header.map(escapeSafeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeSafeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

const COMPOUND_PREFIXES = /^(al-|el-|al\s|el\s|bin\s|bint\s|abu\s|abd\s|abdel\s|abdul\s)/i;

/**
 * Splits a pupil name into Forename / Surname while preserving compound Arabic surnames
 * (e.g., "Tariq Al-Mansoor", "Omar Bin Khalid", "Youssef Abd Al-Rahman").
 */
export function splitArabicAwareName(student: Student): {
  forename: string;
  surname: string;
} {
  if (student.firstName || student.lastName) {
    return {
      forename: (student.firstName || '').trim(),
      surname: (student.lastName || '').trim(),
    };
  }
  const clean = student.displayName.trim().replace(/\s+/g, ' ');
  const parts = clean.split(' ');
  if (parts.length <= 1) {
    return { forename: clean, surname: '' };
  }
  // Check compound surname prefixes starting from the second token
  for (let i = 1; i < parts.length; i += 1) {
    const rest = parts.slice(i).join(' ');
    if (COMPOUND_PREFIXES.test(rest) || /^(al|el|bin|bint|abu|abd|abdel|abdul)$/i.test(parts[i])) {
      return {
        forename: parts.slice(0, i).join(' '),
        surname: rest,
      };
    }
  }
  return {
    forename: parts.slice(0, -1).join(' '),
    surname: parts[parts.length - 1],
  };
}
