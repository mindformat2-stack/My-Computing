import type { Student } from '../types/afl';

/**
 * Zero-PII Client Seed Roster.
 *
 * Real pupil names and W0xxxx passcodes are intentionally excluded from the
 * public client bundle for safeguarding and privacy. Real class rosters are
 * imported privately via Teacher Command Centre -> Class Roster -> Bulk Add Pupils (CSV).
 *
 * Four synthetic preview accounts (S301, S401, S501, S601) live in src/data/seedData.ts.
 */
export const NIS_KS2_STUDENTS: Student[] = [];
