import type { AfLDatabase } from '../types/afl';

export interface CollaborativeClassGoalSummary {
  className: string;
  activePupilCount: number;
  bugsDebugged: number;
  masteryChecksCompleted: number;
  projectsShared: number;
  collectiveTotal: number;
  nextMilestone: number;
  tierLabel: 'Team Launch' | 'Bronze Team' | 'Silver Team' | 'Gold Team' | 'Platinum Team';
  progressPct: number;
  encouragement: string;
}

const MILESTONE_TIERS: Array<{
  target: number;
  label: CollaborativeClassGoalSummary['tierLabel'];
}> = [
  { target: 25, label: 'Team Launch' },
  { target: 60, label: 'Bronze Team' },
  { target: 120, label: 'Silver Team' },
  { target: 200, label: 'Gold Team' },
  { target: 320, label: 'Platinum Team' },
];

/**
 * Computes a pro-social, non-competitive Collaborative Class Computing Goal
 * aggregating Bugs Debugged, Mastery Checks Completed, and Projects Shared
 * across all classmates without individual leaderboards.
 */
export function computeCollaborativeClassGoal(
  db: AfLDatabase,
  className: string
): CollaborativeClassGoalSummary {
  const classPupils = db.students.filter((s) => s.active && s.className === className);
  const pupilCodes = new Set(classPupils.map((s) => s.code));

  const bugsDebugged = (db.settings.schedule.bugJournalEntries ?? []).filter(
    (b) => pupilCodes.has(b.studentCode) && Boolean(b.fixedAt)
  ).length;

  const masteryChecksCompleted = db.gameScores.filter(
    (g) => pupilCodes.has(g.studentCode) && g.bestScorePct >= 60
  ).length;

  const projectsShared = (db.settings.schedule.pupilSubmissions ?? []).filter((w) =>
    pupilCodes.has(w.studentCode)
  ).length;

  const collectiveTotal = bugsDebugged + masteryChecksCompleted + projectsShared;

  const tier =
    MILESTONE_TIERS.find((t) => collectiveTotal < t.target) ??
    MILESTONE_TIERS[MILESTONE_TIERS.length - 1];

  const progressPct = Math.min(100, Math.round((collectiveTotal / tier.target) * 100));
  const remaining = Math.max(0, tier.target - collectiveTotal);

  const encouragement =
    remaining === 0
      ? `Incredible teamwork, Class ${className}! You reached Platinum Team status together!`
      : `Class ${className} is just ${remaining} collective ${remaining === 1 ? 'win' : 'wins'} away from the ${tier.target}-milestone ${tier.label} badge!`;

  return {
    className,
    activePupilCount: classPupils.length,
    bugsDebugged,
    masteryChecksCompleted,
    projectsShared,
    collectiveTotal,
    nextMilestone: tier.target,
    tierLabel: tier.label,
    progressPct,
    encouragement,
  };
}
