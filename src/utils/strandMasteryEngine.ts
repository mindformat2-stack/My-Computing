import type { AfLDatabase, TermId, YearGroup } from '../types/afl';
import { getVisibleSchoolStudents } from './aflHelpers';

export type CanonicalStrandKey =
  | 'Computing Systems & Networks'
  | 'Creating Media'
  | 'Data & Information'
  | 'Programming';

export interface Ks2StrandMasteryRow {
  strand: CanonicalStrandKey;
  shortLabel: string;
  colorHex: string;
  unitCount: number;
  lessonCount: number;
  quizSubmissions: number;
  assessedRecords: number;
  avgQuizPct: number | null;
  greenRatePct: number | null;
  verifiedGreenPct: number | null;
  masteryIndexPct: number;
}

export interface Ks2StrandMasteryReport {
  strands: Ks2StrandMasteryRow[];
  overallMasteryPct: number;
  strongestStrand: Ks2StrandMasteryRow | null;
  focusStrand: Ks2StrandMasteryRow | null;
  hasEvidence: boolean;
}

const CANONICAL_STRANDS: Array<{
  strand: CanonicalStrandKey;
  shortLabel: string;
  colorHex: string;
}> = [
  {
    strand: 'Computing Systems & Networks',
    shortLabel: 'Systems & Networks',
    colorHex: '#2554D4',
  },
  {
    strand: 'Creating Media',
    shortLabel: 'Creating Media',
    colorHex: '#E04E32',
  },
  {
    strand: 'Data & Information',
    shortLabel: 'Data & Info',
    colorHex: '#D98A16',
  },
  {
    strand: 'Programming',
    shortLabel: 'Programming',
    colorHex: '#0F8B6D',
  },
];

export function normaliseCanonicalStrand(rawStrand?: string): CanonicalStrandKey {
  const lower = (rawStrand ?? '').toLowerCase();
  if (lower.includes('program')) return 'Programming';
  if (lower.includes('media') || lower.includes('audio') || lower.includes('video') || lower.includes('publish') || lower.includes('web')) {
    return 'Creating Media';
  }
  if (lower.includes('data') || lower.includes('database') || lower.includes('spreadsheet') || lower.includes('branch')) {
    return 'Data & Information';
  }
  return 'Computing Systems & Networks';
}

export function computeKs2StrandMastery(
  db: AfLDatabase,
  filters?: {
    yearGroup?: 'All KS2' | YearGroup;
    term?: 'All Terms' | TermId;
  }
): Ks2StrandMasteryReport {
  const yearFilter = filters?.yearGroup ?? 'All KS2';
  const termFilter = filters?.term ?? 'All Terms';

  const visibleStudents = getVisibleSchoolStudents(db.students).filter(
    (s) => yearFilter === 'All KS2' || s.yearGroup === yearFilter
  );
  const visibleCodeSet = new Set(visibleStudents.map((s) => s.code));

  const scopedUnits = db.units.filter(
    (u) =>
      !u.isArchived &&
      (yearFilter === 'All KS2' || u.yearGroup === yearFilter) &&
      (termFilter === 'All Terms' || u.term === termFilter)
  );

  const unitStrandMap = new Map<string, CanonicalStrandKey>();
  for (const u of scopedUnits) {
    unitStrandMap.set(u.id, normaliseCanonicalStrand(u.strand));
  }

  const lessonStrandMap = new Map<string, CanonicalStrandKey>();
  const lessonCountByStrand = new Map<CanonicalStrandKey, number>();
  for (const lesson of db.lessons) {
    const strand = unitStrandMap.get(lesson.unitId);
    if (!strand) continue;
    lessonStrandMap.set(lesson.id, strand);
    lessonCountByStrand.set(strand, (lessonCountByStrand.get(strand) ?? 0) + 1);
  }

  const unitCountByStrand = new Map<CanonicalStrandKey, number>();
  for (const u of scopedUnits) {
    const strand = unitStrandMap.get(u.id)!;
    unitCountByStrand.set(strand, (unitCountByStrand.get(strand) ?? 0) + 1);
  }

  const quizSums = new Map<CanonicalStrandKey, { sum: number; count: number }>();
  for (const score of db.gameScores) {
    if (!visibleCodeSet.has(score.studentCode)) continue;
    const strand = unitStrandMap.get(score.unitId);
    if (!strand) continue;
    const cur = quizSums.get(strand) ?? { sum: 0, count: 0 };
    cur.sum += score.bestScorePct;
    cur.count += 1;
    quizSums.set(strand, cur);
  }

  const ragStats = new Map<
    CanonicalStrandKey,
    { total: number; green: number; verifiedGreen: number }
  >();
  for (const a of db.assessments) {
    if (a.absent || !visibleCodeSet.has(a.studentCode)) continue;
    const strand = lessonStrandMap.get(a.lessonId);
    if (!strand) continue;
    const rag = a.currentRating;
    if (!rag) continue;
    const cur = ragStats.get(strand) ?? { total: 0, green: 0, verifiedGreen: 0 };
    cur.total += 1;
    if (rag === 'green') {
      cur.green += 1;
      if (a.verifiedGreen) cur.verifiedGreen += 1;
    }
    ragStats.set(strand, cur);
  }

  const strands: Ks2StrandMasteryRow[] = CANONICAL_STRANDS.map((meta) => {
    const q = quizSums.get(meta.strand);
    const r = ragStats.get(meta.strand);
    const avgQuizPct = q && q.count > 0 ? Math.round(q.sum / q.count) : null;
    const greenRatePct = r && r.total > 0 ? Math.round((r.green / r.total) * 100) : null;
    const verifiedGreenPct =
      r && r.total > 0 ? Math.round((r.verifiedGreen / r.total) * 100) : null;

    let masteryIndexPct = 0;
    if (avgQuizPct !== null && greenRatePct !== null) {
      masteryIndexPct = Math.round((avgQuizPct + greenRatePct) / 2);
    } else if (avgQuizPct !== null) {
      masteryIndexPct = avgQuizPct;
    } else if (greenRatePct !== null) {
      masteryIndexPct = greenRatePct;
    }

    return {
      strand: meta.strand,
      shortLabel: meta.shortLabel,
      colorHex: meta.colorHex,
      unitCount: unitCountByStrand.get(meta.strand) ?? 0,
      lessonCount: lessonCountByStrand.get(meta.strand) ?? 0,
      quizSubmissions: q?.count ?? 0,
      assessedRecords: r?.total ?? 0,
      avgQuizPct,
      greenRatePct,
      verifiedGreenPct,
      masteryIndexPct,
    };
  });

  const strandsWithEvidence = strands.filter(
    (s) => s.quizSubmissions > 0 || s.assessedRecords > 0
  );
  const overallMasteryPct =
    strandsWithEvidence.length > 0
      ? Math.round(
          strandsWithEvidence.reduce((sum, s) => sum + s.masteryIndexPct, 0) /
            strandsWithEvidence.length
        )
      : 0;

  const sortedByMastery = [...strandsWithEvidence].sort(
    (a, b) => b.masteryIndexPct - a.masteryIndexPct
  );

  return {
    strands,
    overallMasteryPct,
    strongestStrand: sortedByMastery[0] ?? null,
    focusStrand:
      sortedByMastery.length > 1
        ? sortedByMastery[sortedByMastery.length - 1]
        : sortedByMastery[0] ?? null,
    hasEvidence: strandsWithEvidence.length > 0,
  };
}
