import type { AfLDatabase, TermId, YearGroup } from '../types/afl';
import { getVisibleSchoolStudents } from './aflHelpers';
import { computeUnitLearningGainDelta, type LearningGainResult } from './pedagogyUpgradesEngine';

export interface UnitValueAddedRow {
  unitId: string;
  unitTitle: string;
  yearGroup: YearGroup;
  term: TermId;
  strand: string;
  matchedCount: number;
  avgPrePct: number;
  avgPostPct: number;
  avgDeltaPct: number;
  improvedCount: number;
  improvedPct: number;
  gainBand: LearningGainResult['band'];
  gainLabel: string;
}

export interface ValueAddedProgressReport {
  matchedPairs: number;
  unitsWithDataCount: number;
  avgPrePct: number | null;
  avgPostPct: number | null;
  avgDeltaPct: number | null;
  improvedCount: number;
  improvedPct: number;
  units: UnitValueAddedRow[];
}

export function computeUnitValueAddedDeltas(
  db: AfLDatabase,
  filters?: {
    yearGroup?: 'All KS2' | YearGroup;
    term?: 'All Terms' | TermId;
  }
): ValueAddedProgressReport {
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
  const unitById = new Map(scopedUnits.map((u) => [u.id, u]));

  // Map each unit's final lesson ID (typically Lesson 6) so post-unit mastery prioritises end-of-unit checks
  const finalLessonIdByUnit = new Map<string, string>();
  for (const unit of scopedUnits) {
    const unitLessons = db.lessons
      .filter((l) => l.unitId === unit.id)
      .sort((a, b) => b.lessonNumber - a.lessonNumber);
    if (unitLessons[0]) {
      finalLessonIdByUnit.set(unit.id, unitLessons[0].id);
    }
  }

  const baselines = db.settings.schedule.unitBaselines ?? {};
  const examAttempts = db.settings.schedule.onlineExamAttempts ?? [];

  const buckets = new Map<
    string,
    Array<{ studentCode: string; prePct: number; postPct: number; deltaPct: number }>
  >();

  for (const record of Object.values(baselines)) {
    if (!record || !visibleCodeSet.has(record.studentCode)) continue;
    const unit = unitById.get(record.unitId);
    if (!unit) continue;

    // Resolve post-unit mastery:
    // 1. Best End-of-Unit online exam score for this pupil + unit
    // 2. Final lesson (Lesson 6) mastery quiz score for this pupil + unit
    // 3. Mean lesson mastery quiz score across the unit
    const matchingEndExams = examAttempts.filter(
      (att) =>
        att.studentCode === record.studentCode &&
        att.unitId === unit.id &&
        att.examKind === 'end-of-unit'
    );
    let postPct: number | null = null;
    if (matchingEndExams.length > 0) {
      postPct = Math.max(...matchingEndExams.map((a) => a.scorePct));
    } else {
      const unitScores = db.gameScores.filter(
        (g) => g.studentCode === record.studentCode && g.unitId === unit.id
      );
      const finalLessonId = finalLessonIdByUnit.get(unit.id);
      const finalScore = finalLessonId
        ? unitScores.find((g) => g.lessonId === finalLessonId)
        : undefined;
      if (finalScore) {
        postPct = finalScore.bestScorePct;
      } else if (unitScores.length > 0) {
        postPct = Math.round(
          unitScores.reduce((acc, g) => acc + g.bestScorePct, 0) / unitScores.length
        );
      }
    }

    if (postPct === null) continue;

    const gain = computeUnitLearningGainDelta(record.preScorePct, postPct);
    const list = buckets.get(unit.id) ?? [];
    list.push({
      studentCode: record.studentCode,
      prePct: gain.prePct,
      postPct: gain.postPct,
      deltaPct: gain.deltaPct,
    });
    buckets.set(unit.id, list);
  }

  const unitRows: UnitValueAddedRow[] = [];
  let totalPre = 0;
  let totalPost = 0;
  let totalMatched = 0;
  let totalImproved = 0;

  for (const [unitId, pairs] of buckets.entries()) {
    const unit = unitById.get(unitId);
    if (!unit || pairs.length === 0) continue;

    const avgPrePct = Math.round(pairs.reduce((s, p) => s + p.prePct, 0) / pairs.length);
    const avgPostPct = Math.round(pairs.reduce((s, p) => s + p.postPct, 0) / pairs.length);
    const gain = computeUnitLearningGainDelta(avgPrePct, avgPostPct);
    const improvedCount = pairs.filter((p) => p.deltaPct > 0).length;

    totalPre += pairs.reduce((s, p) => s + p.prePct, 0);
    totalPost += pairs.reduce((s, p) => s + p.postPct, 0);
    totalMatched += pairs.length;
    totalImproved += improvedCount;

    unitRows.push({
      unitId: unit.id,
      unitTitle: unit.title,
      yearGroup: unit.yearGroup,
      term: unit.term as TermId,
      strand: unit.strand ?? 'Computing',
      matchedCount: pairs.length,
      avgPrePct: gain.prePct,
      avgPostPct: gain.postPct,
      avgDeltaPct: gain.deltaPct,
      improvedCount,
      improvedPct: Math.round((improvedCount / pairs.length) * 100),
      gainBand: gain.band,
      gainLabel: gain.label,
    });
  }

  unitRows.sort(
    (a, b) =>
      b.avgDeltaPct - a.avgDeltaPct ||
      a.yearGroup.localeCompare(b.yearGroup) ||
      a.unitTitle.localeCompare(b.unitTitle)
  );

  const avgPrePct = totalMatched > 0 ? Math.round(totalPre / totalMatched) : null;
  const avgPostPct = totalMatched > 0 ? Math.round(totalPost / totalMatched) : null;
  const avgDeltaPct =
    avgPrePct !== null && avgPostPct !== null ? avgPostPct - avgPrePct : null;

  return {
    matchedPairs: totalMatched,
    unitsWithDataCount: unitRows.length,
    avgPrePct,
    avgPostPct,
    avgDeltaPct,
    improvedCount: totalImproved,
    improvedPct: totalMatched > 0 ? Math.round((totalImproved / totalMatched) * 100) : 0,
    units: unitRows,
  };
}
