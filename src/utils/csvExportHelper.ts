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

const COMPOUND_SURNAME_PREFIXES =
  /^(?:al|ad|an|ar|as|ash|at|az|el|bin|bint|abu|ibn|umm|abd|abdel|abdul)(?:[\s-]|$)/i;
const COMPOUND_FORENAME_HEADS = /^(?:abd|abdel|abdul|abu|umm|nur|noor|saif|sayf|badr|salah)$/i;

/**
 * Splits a pupil name into Forename / Surname while preserving compound Arabic forenames
 * (e.g., "Abd Al-Rahman Al-Mansoor") and Gulf sun-letter surname prefixes
 * (e.g., "Tariq Al-Mansoor", "Noor As-Sulaiti", "Omar Bin Khalid").
 */
export function splitArabicAwareName(
  student: Pick<Student, 'displayName'> & Partial<Pick<Student, 'firstName' | 'lastName'>>
): {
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
  // Protect compound Arabic forename at start (e.g. "Abd Al-Rahman ...")
  let searchFrom = 1;
  if (parts.length >= 3 && COMPOUND_FORENAME_HEADS.test(parts[0])) {
    if (/^(?:al|el|ad|an|ar|as|ash|at|az)[-\s]?/i.test(parts[1])) {
      searchFrom = parts.length >= 4 && /^(?:al|el)$/i.test(parts[1]) ? 3 : 2;
    } else {
      searchFrom = 2;
    }
  }
  for (let i = searchFrom; i < parts.length; i += 1) {
    const rest = parts.slice(i).join(' ');
    if (COMPOUND_SURNAME_PREFIXES.test(rest)) {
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
