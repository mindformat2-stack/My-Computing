import type { AfLDatabase } from '../types/afl';
import { getVisibleSchoolStudents } from './aflHelpers';

export interface ClassMisconceptionCluster {
  key: string;
  questionPrompt: string;
  lessonTitle: string;
  correctAnswer: string;
  explanation: string;
  affectedPupilCount: number;
  affectedPupilNames: string[];
  classSharePct: number;
}

export interface LiveClassMisconceptionRadar {
  className: string;
  activePupilCount: number;
  openBugCount: number;
  topClusters: ClassMisconceptionCluster[];
  whiteboardPlenaryScript: string;
}

/**
 * Aggregates unresolved Bug Journal entries for a class into the top 3 live
 * misconception clusters so teachers can run a 60-second responsive mini-plenary.
 */
export function computeLiveClassMisconceptions(
  db: AfLDatabase,
  className: string,
  maxClusters = 3
): LiveClassMisconceptionRadar {
  const classStudents = getVisibleSchoolStudents(db.students).filter(
    (s) => s.className === className
  );
  const nameByCode = new Map(classStudents.map((s) => [s.code, s.displayName.split(' ')[0] || s.displayName]));
  const activePupilCount = classStudents.length;

  const openBugs = (db.settings.schedule.bugJournalEntries ?? []).filter(
    (b) => !b.fixedAt && nameByCode.has(b.studentCode)
  );

  const map = new Map<
    string,
    {
      questionPrompt: string;
      lessonTitle: string;
      correctAnswer: string;
      explanation: string;
      codes: Set<string>;
    }
  >();

  for (const bug of openBugs) {
    const key = bug.questionPrompt.trim().toLowerCase();
    const existing = map.get(key);
    const correctAnswer = bug.options?.[bug.correctIndex] ?? '';
    if (existing) {
      existing.codes.add(bug.studentCode);
    } else {
      map.set(key, {
        questionPrompt: bug.questionPrompt,
        lessonTitle: bug.lessonTitle,
        correctAnswer,
        explanation: bug.explanation,
        codes: new Set([bug.studentCode]),
      });
    }
  }

  const topClusters: ClassMisconceptionCluster[] = Array.from(map.entries())
    .map(([key, item]) => {
      const affectedPupilCount = item.codes.size;
      const affectedPupilNames = Array.from(item.codes)
        .map((c) => nameByCode.get(c) ?? c)
        .sort();
      const classSharePct =
        activePupilCount > 0 ? Math.round((affectedPupilCount / activePupilCount) * 100) : 0;
      return {
        key,
        questionPrompt: item.questionPrompt,
        lessonTitle: item.lessonTitle,
        correctAnswer: item.correctAnswer,
        explanation: item.explanation,
        affectedPupilCount,
        affectedPupilNames,
        classSharePct,
      };
    })
    .sort((a, b) => b.affectedPupilCount - a.affectedPupilCount || a.lessonTitle.localeCompare(b.lessonTitle))
    .slice(0, maxClusters);

  const whiteboardPlenaryScript =
    topClusters.length === 0
      ? `Class ${className} has zero open misconceptions logged right now — ready to stretch into Greater Depth challenges!`
      : [
          `60-Second Mini-Plenary · Class ${className}`,
          ...topClusters.map(
            (c, i) =>
              `${i + 1}. ${c.questionPrompt} (${c.affectedPupilCount} ${c.affectedPupilCount === 1 ? 'pupil' : 'pupils'}) → Model: "${c.correctAnswer}" — ${c.explanation}`
          ),
        ].join('\n');

  return {
    className,
    activePupilCount,
    openBugCount: openBugs.length,
    topClusters,
    whiteboardPlenaryScript,
  };
}
