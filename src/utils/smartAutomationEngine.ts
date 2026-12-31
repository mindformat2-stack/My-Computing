import type {
  AdaptiveRagPack,
  AfLDatabase,
  BehaviourLevel,
  BehaviourRecord,
  Lesson,
  LessonFeedbackEntry,
  RagRating,
  Student,
  TermId,
  Unit,
} from '../types/afl';
import { getPupilFirstName } from './aflHelpers';
import {
  getAchievementGradeFromMark25,
  getAchievementMeta,
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
} from './schoolGradingSystem';
import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';

export interface ActivePupilContext {
  unit: Unit | null;
  lesson: Lesson | null;
  ragCounts: { red: number; amber: number; green: number; verified: number };
  dominantRag: RagRating | null;
  needsHelp: boolean;
}

export const BEHAVIOUR_LEVEL_META: Record<
  BehaviourLevel,
  {
    code: number;
    label: string;
    shortLabel: string;
    pillCls: string;
    dotCls: string;
    isConcern: boolean;
    parentTone: string;
  }
> = {
  exemplary: {
    code: 1,
    label: 'Level 1 — Exemplary Role Model',
    shortLabel: 'L1 Exemplary',
    pillCls: 'border-[#0F8B6D]/40 bg-[#ECFBF6] text-[#0B6650]',
    dotCls: 'bg-[#0F8B6D]',
    isConcern: false,
    parentTone: 'Positive Commendation',
  },
  good: {
    code: 2,
    label: 'Level 2 — Good / Ready to Learn',
    shortLabel: 'L2 Good',
    pillCls: 'border-[#2554D4]/35 bg-[#EEF3FF] text-[#1A3DA0]',
    dotCls: 'bg-[#2554D4]',
    isConcern: false,
    parentTone: 'Positive Progress',
  },
  reminder: {
    code: 3,
    label: 'Level 3 — Amber Reminder Given',
    shortLabel: 'L3 Reminder',
    pillCls: 'border-[#D98A16]/45 bg-[#FFF8EB] text-[#9A5D0A]',
    dotCls: 'bg-[#D98A16]',
    isConcern: true,
    parentTone: 'Supportive Home-School Reminder',
  },
  concern: {
    code: 4,
    label: 'Level 4 — Pastoral / Lab Concern',
    shortLabel: 'L4 Concern',
    pillCls: 'border-[#E04E32]/45 bg-[#FFF1EE] text-[#B2361F]',
    dotCls: 'bg-[#E04E32]',
    isConcern: true,
    parentTone: 'Pastoral & Behaviour Follow-Up',
  },
};

export const BEHAVIOUR_CATEGORIES = [
  'Exemplary lab leadership & helping peers',
  'Resilient independent debugging',
  'Focused practical craftsmanship',
  'Off-task / Screen distraction reminder',
  'Equipment / Headphones / Keyboard care',
  'Online safety & digital citizenship reminder',
  'Classroom voice / Listening during Eyes on Board',
  'Incomplete classwork / Focus needed',
] as const;

/**
 * Automatically detects which curriculum unit, lesson, and RAG status a pupil is currently studying
 * (checking forced class/year overrides first, then class timetable drift, then year default).
 */
export function detectStudentActiveContext(
  db: AfLDatabase,
  studentCode: string
): ActivePupilContext {
  const student = db.students.find((s) => s.code === studentCode);
  if (!student) {
    return {
      unit: null,
      lesson: null,
      ragCounts: { red: 0, amber: 0, green: 0, verified: 0 },
      dominantRag: null,
      needsHelp: false,
    };
  }

  const forcedClass = db.settings.schedule.forcedLessonsByClass?.[student.className];
  const forcedYear = db.settings.schedule.forcedLessonsByYear?.[student.yearGroup];
  const classState = db.classStates.find((c) => c.className === student.className);

  const lessonId =
    forcedClass?.lessonId || forcedYear?.lessonId || classState?.activeLessonId || '';
  const unitId = forcedClass?.unitId || forcedYear?.unitId || classState?.activeUnitId || '';

  const lesson =
    db.lessons.find((l) => l.id === lessonId) ||
    db.lessons.find((l) => l.unitId === unitId) ||
    null;
  const unit =
    db.units.find((u) => u.id === (lesson?.unitId || unitId)) ||
    db.units.find((u) => !u.isArchived && u.yearGroup === student.yearGroup) ||
    null;

  const lessonAssessments = lesson
    ? db.assessments.filter((a) => a.studentCode === studentCode && a.lessonId === lesson.id)
    : [];

  let red = 0;
  let amber = 0;
  let green = 0;
  let verified = 0;
  let needsHelp = false;

  for (const a of lessonAssessments) {
    if (a.absent) continue;
    if (a.currentRating === 'red') red += 1;
    else if (a.currentRating === 'amber') amber += 1;
    else if (a.currentRating === 'green') green += 1;
    if (a.verifiedGreen) verified += 1;
    if (a.needsHelp) needsHelp = true;
  }

  const dominantRag: RagRating | null =
    red > 0 ? 'red' : amber > 0 ? 'amber' : green > 0 ? 'green' : null;

  return {
    unit,
    lesson,
    ragCounts: { red, amber, green, verified },
    dominantRag,
    needsHelp,
  };
}

/**
 * Reads a pupil's sent message + detects their active lesson, vocabulary, quick-rescue fixes,
 * common misconceptions, and live RAG status to craft a warm, Socratic, lesson-specific reply.
 * Never leaks quiz answers!
 */
export function generateContextAwareReply(params: {
  student: Student;
  unit: Unit | null;
  lesson: Lesson | null;
  messageBody: string;
  dominantRag: RagRating | null;
}): string {
  const firstName = getPupilFirstName(params.student);
  const bodyLower = params.messageBody.toLowerCase();
  const unitTitle = params.unit?.title ?? `${params.student.yearGroup} Computing`;
  const lessonLabel = params.lesson
    ? `Lesson ${params.lesson.lessonNumber}: ${params.lesson.title}`
    : 'this week’s Computing lesson';

  // 1. Match against the active lesson's Word Wall terms
  const matchedWord = params.unit?.wordWall.find((w) =>
    bodyLower.includes(w.term.toLowerCase())
  );

  // 2. Match against Quick Rescue troubleshooting items
  const matchedRescue = params.lesson?.homePack?.quickRescue?.find((r) => {
    const tokens = r.problem
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4);
    return tokens.some((tok) => bodyLower.includes(tok));
  });

  // 3. Match against Common Misconceptions
  const matchedMisconception = params.lesson?.teachingAids?.commonMisconceptions?.find((m) => {
    const tokens = m.misconception
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4);
    return tokens.some((tok) => bodyLower.includes(tok));
  });

  const isAskingHelp =
    /stuck|help|don'?t understand|confused|error|bug|broken|doesn'?t work|how do i|what is|can'?t/i.test(
      bodyLower
    );
  const isFinished = /done|finished|completed|ready|green|passed/i.test(bodyLower);

  const lines: string[] = [
    `Hi ${firstName}! Thank you for messaging about ${unitTitle} (${lessonLabel}).`,
  ];

  if (matchedWord) {
    lines.push(
      `Great question about "${matchedWord.term}": it means ${matchedWord.definition}`
    );
  } else if (matchedRescue) {
    lines.push(`Quick Fix Tip (${matchedRescue.problem}): ${matchedRescue.fix}`);
  } else if (matchedMisconception) {
    lines.push(`Helpful Checkpoint: ${matchedMisconception.quickFix}`);
  } else if (isFinished && params.dominantRag === 'green') {
    lines.push(
      `Brilliant work reaching Green! Try the Greater Depth Stretch Challenge or open Creative Studio to save a portfolio snapshot of your creation.`
    );
  } else if (isAskingHelp || params.dominantRag === 'red') {
    const step1 = params.lesson?.homePack?.stepByStep?.[0];
    const bigIdea = params.lesson?.homePack?.bigIdea;
    if (bigIdea) {
      lines.push(`Remember the Big Idea: ${bigIdea}`);
    }
    if (step1) {
      lines.push(`Try this first step in the simulator: ${step1}`);
    }
    lines.push(
      `I have also flagged your check-in so ${SCHOOL_INFO.teacherName} can check in with you during the lab.`
    );
  } else if (params.lesson?.quickTip) {
    lines.push(`Lesson Tip: ${params.lesson.quickTip}`);
  } else {
    lines.push(
      `Have a look at Section 2 (Step-by-Step Guide) and test your idea inside the interactive simulator — ${SCHOOL_INFO.teacherName} will also follow up in class!`
    );
  }

  return lines.join(' ');
}

/**
 * Generates an automated RAG-tailored explanation & hands-on activity pack whenever a pupil
 * records a Red, Amber, or Green check-in on a lesson.
 */
export function buildRagAdaptivePack(params: {
  student: Student;
  unit: Unit;
  lesson: Lesson;
  rag: RagRating;
}): AdaptiveRagPack {
  const { student, unit, lesson, rag } = params;
  const firstName = getPupilFirstName(student);
  const bigIdea =
    lesson.homePack?.bigIdea ||
    lesson.learningObjective ||
    `Build confident Computing skills in ${lesson.title}.`;
  const firstRescue = lesson.homePack?.quickRescue?.[0];
  const firstMisconception = lesson.teachingAids?.commonMisconceptions?.[0];
  const worked = lesson.homePack?.workedExample;
  const vocabSample = unit.wordWall.slice(0, 2);

  if (rag === 'red') {
    return {
      id: `rag_${student.code}_${lesson.id}`,
      studentCode: student.code,
      unitId: unit.id,
      lessonId: lesson.id,
      rag: 'red',
      explanation: `${firstName}, let's break "${lesson.title}" into small, calm steps! Big Idea: ${bigIdea}${
        worked ? ` Example: ${worked.walkthrough}` : ''
      }`,
      activityTitle: `Starter Scaffold — Guided Rescue for Lesson ${lesson.lessonNumber}`,
      activitySteps: [
        ...(lesson.homePack?.stepByStep?.slice(0, 2) ?? [
          `Open the built-in ${unit.softwareTool || 'Computing'} simulator and test one small step at a time.`,
          `Read the first two key words on the Word Wall aloud.`,
        ]),
        firstRescue
          ? `Troubleshooting Check: If "${firstRescue.problem}", try this: ${firstRescue.fix}`
          : `Tap "Ask Study Coach" for a gentle hint without rushing — ${SCHOOL_INFO.teacherName} has also been notified.`,
      ],
      recommendedAction: 'simulator',
      createdAt: new Date().toISOString(),
      completedByPupil: false,
    };
  }

  if (rag === 'amber') {
    return {
      id: `rag_${student.code}_${lesson.id}`,
      studentCode: student.code,
      unitId: unit.id,
      lessonId: lesson.id,
      rag: 'amber',
      explanation: `You're nearly there, ${firstName}! ${
        firstMisconception
          ? `Watch out for this common trick: ${firstMisconception.quickFix}`
          : `Focus on ${bigIdea}`
      }`,
      activityTitle: `Confidence Builder — Misconception Buster (L${lesson.lessonNumber})`,
      activitySteps: [
        vocabSample.length > 0
          ? `Review key terms: ${vocabSample.map((v) => `${v.term} (${v.definition})`).join(' · ')}`
          : `Flip 3 flashcards in the Word Wall to lock in today's Computing vocabulary.`,
        `Complete the Brain Boost memory question & Parsons Code Puzzle below your Check-In.`,
        lesson.quickTip
          ? `Quick Pro Tip: ${lesson.quickTip}`
          : `Re-test your solution in the simulator, then upgrade your Amber check-in to Green!`,
      ],
      recommendedAction: 'wordwall',
      createdAt: new Date().toISOString(),
      completedByPupil: false,
    };
  }

  // Green / Exceeding stretch path
  return {
    id: `rag_${student.code}_${lesson.id}`,
    studentCode: student.code,
    unitId: unit.id,
    lessonId: lesson.id,
    rag: 'green',
    explanation: `Superb mastery, ${firstName}! You rated Green on "${lesson.title}". Ready to push into Greater Depth?`,
    activityTitle: `Greater Depth Stretch Mission — ${unit.title}`,
    activitySteps: [
      `Tackle the Lesson ${lesson.lessonNumber} Prove-Your-Green Mini-Game & Boss Diamond Challenge.`,
      lesson.homePack?.tryAtHome?.instructions ||
        `Experiment with an extension build in the ${unit.softwareTool || 'interactive'} simulator and explain WHY your design works.`,
      `Visit Creative Studio (Binary Lab, Cyber Escape, or Sadu Loom) and save a creation to your Computing Evidence Portfolio!`,
    ],
    recommendedAction: 'studio',
    createdAt: new Date().toISOString(),
    completedByPupil: false,
  };
}

/**
 * Builds an auto-suggested WWW (What Went Well) & EBI (Even Better If) feedback pair from live AfL + Behaviour.
 */
export function suggestLessonFeedback(params: {
  student: Student;
  unit: Unit;
  lesson: Lesson;
  rag: RagRating | null;
  bestQuizPct: number | null;
  behaviourLevel: BehaviourLevel;
}): { www: string; ebi: string } {
  const firstName = getPupilFirstName(params.student);
  const { unit, lesson, rag, bestQuizPct, behaviourLevel } = params;

  const wwwParts: string[] = [];
  if (rag === 'green' || (bestQuizPct !== null && bestQuizPct >= 80)) {
    wwwParts.push(
      `${firstName} demonstrated confident mastery of "${lesson.title}" (${unit.title})${
        bestQuizPct !== null ? ` achieving ${bestQuizPct}% in the check-in challenge` : ''
      }.`
    );
  } else if (rag === 'amber') {
    wwwParts.push(
      `${firstName} showed steady progress in "${lesson.title}" and thoughtfully self-assessed their learning.`
    );
  } else {
    wwwParts.push(
      `${firstName} persevered with "${lesson.title}" and asked for timely support when needed.`
    );
  }
  if (behaviourLevel === 'exemplary') {
    wwwParts.push('Role-model focus and helpful teamwork in the Computing Lab!');
  }

  let ebi = `Next step: practise using "${unit.wordWall[0]?.term ?? 'key Computing terms'}" when explaining your solution aloud.`;
  if (rag === 'red') {
    ebi = `Next step: work through the Starter Scaffold steps in the simulator and re-test one small change at a time.`;
  } else if (rag === 'green') {
    ebi = `Next step: stretch into Greater Depth by completing the Boss Diamond challenge and archiving a creation in your Evidence Portfolio.`;
  } else if (behaviourLevel === 'reminder' || behaviourLevel === 'concern') {
    ebi = `Next step: keep full focus during "Eyes on Board" instructions so you have maximum time for hands-on building.`;
  }

  return { www: wwwParts.join(' '), ebi };
}

// ============================================================================
// BEHAVIOUR PARENT DISPATCH (MICROSOFT OUTLOOK & CLASSDOJO)
// ============================================================================
export function buildBehaviourParentMessages(student: Student, record: BehaviourRecord): {
  subject: string;
  bodyText: string;
  outlookMailto: string;
} {
  const meta = BEHAVIOUR_LEVEL_META[record.level];
  const firstName = getPupilFirstName(student);
  const dateLabel = record.recordedAt.slice(0, 10);

  const subject = meta.isConcern
    ? `Computing Lab Update (${meta.shortLabel}) — ${student.displayName} (${student.className})`
    : `Computing Commendation (${meta.shortLabel}) — ${student.displayName} (${student.className})`;

  const bodyLines = meta.isConcern
    ? [
        `Dear Parent/Carer of ${student.displayName},`,
        '',
        `I am writing to share a supportive Computing Lab update from ${SCHOOL_INFO.schoolName} (${dateLabel}).`,
        '',
        `• Behaviour Level: ${meta.label}`,
        `• Area Noted: ${record.category}`,
        `• Teacher Comment: ${record.comment || 'Discussed expectations calmly in class and set a clear goal for next week.'}`,
        '',
        `Thank you for your partnership in helping ${firstName} stay focused, safe, and confident in Computing. Please reply to this email if you would like a quick chat.`,
        '',
        'Kind regards,',
        `${SCHOOL_INFO.teacherName}`,
        `KS2 Computing Specialist — ${SCHOOL_INFO.schoolName}`,
      ]
    : [
        `Dear Parent/Carer of ${student.displayName},`,
        '',
        `I am delighted to share positive news from Computing at ${SCHOOL_INFO.schoolName} (${dateLabel})!`,
        '',
        `• Behaviour & Attitude: ${meta.label}`,
        `• Highlight: ${record.category}`,
        `• Teacher Note: ${record.comment || `${firstName} set a wonderful example for Class ${student.className} today.`}`,
        '',
        `Well done, ${firstName}!`,
        '',
        'Warm regards,',
        `${SCHOOL_INFO.teacherName}`,
        `KS2 Computing Specialist — ${SCHOOL_INFO.schoolName}`,
      ];

  const bodyText = bodyLines.join('\n');
  return {
    subject,
    bodyText,
    outlookMailto: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`,
  };
}

// ============================================================================
// UNIT SUMMARY REPORT & END-OF-TERM REPORT BUILDERS
// ============================================================================
export interface UnitSummaryReportData {
  student: Student;
  unit: Unit;
  lessons: Array<{
    lessonNumber: number;
    title: string;
    rag: RagRating | 'unrated';
    verifiedGreen: boolean;
    bestQuizPct: number | null;
    absent: boolean;
  }>;
  avgQuizPct: number | null;
  verifiedCount: number;
  greenPct: number;
  latestBehaviour: BehaviourRecord | null;
  feedbackEntries: LessonFeedbackEntry[];
  portfolioCount: number;
  achievementCode: import('../types/afl').SchoolAchievementCode;
  achievementLabel: string;
  achievementDescriptor: string;
  effortCode: import('../types/afl').SchoolEffortCode;
  effortLabel: string;
  narrativeComment: string;
  outlookMailto: string;
  classDojoText: string;
}

export function buildUnitSummaryReportData(
  db: AfLDatabase,
  studentCode: string,
  unitId: string
): UnitSummaryReportData | null {
  const student = db.students.find((s) => s.code === studentCode);
  const unit = db.units.find((u) => u.id === unitId);
  if (!student || !unit) return null;

  const unitLessons = db.lessons
    .filter((l) => l.unitId === unit.id)
    .sort((a, b) => a.lessonNumber - b.lessonNumber);

  const quizPcts: number[] = [];
  let verifiedCount = 0;
  let greenLessons = 0;

  const lessonRows = unitLessons.map((l) => {
    const recs = db.assessments.filter((a) => a.studentCode === studentCode && a.lessonId === l.id);
    const absent = recs.some((r) => r.absent);
    const hasRed = recs.some((r) => !r.absent && r.currentRating === 'red');
    const hasAmber = recs.some((r) => !r.absent && r.currentRating === 'amber');
    const hasGreen = recs.some((r) => !r.absent && r.currentRating === 'green');
    const verified = recs.some((r) => r.verifiedGreen);
    const rag: RagRating | 'unrated' = hasRed
      ? 'red'
      : hasAmber
        ? 'amber'
        : hasGreen
          ? 'green'
          : 'unrated';
    if (verified) verifiedCount += 1;
    if (rag === 'green') greenLessons += 1;

    const score = db.gameScores.find((g) => g.studentCode === studentCode && g.lessonId === l.id);
    if (score) quizPcts.push(score.bestScorePct);

    return {
      lessonNumber: l.lessonNumber,
      title: l.title,
      rag,
      verifiedGreen: verified,
      bestQuizPct: score ? score.bestScorePct : null,
      absent,
    };
  });

  const avgQuizPct =
    quizPcts.length > 0 ? Math.round(quizPcts.reduce((a, b) => a + b, 0) / quizPcts.length) : null;
  const greenPct =
    unitLessons.length > 0 ? Math.round((greenLessons / unitLessons.length) * 100) : 0;

  const unitTerm: TermId =
    unit.term === 'Term 2' || unit.term === 'Term 3' ? unit.term : 'Term 1';
  const resolvedAch = resolvePupilTermAchievement({ db, studentCode, term: unitTerm });
  const resolvedEff = resolvePupilTermEffort({ db, studentCode, term: unitTerm });
  const achMeta = getAchievementMeta(resolvedAch.code);

  const behaviourRecords = (db.settings.schedule.behaviourRecords ?? [])
    .filter((b) => b.studentCode === studentCode)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const latestBehaviour = behaviourRecords[0] ?? null;

  const feedbackEntries = (db.settings.schedule.lessonFeedback ?? [])
    .filter((f) => f.studentCode === studentCode && f.unitId === unit.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const portfolioCount = student.profile?.evidencePortfolio?.length ?? 0;
  const firstName = getPupilFirstName(student);

  const attainmentPhrase =
    (avgQuizPct !== null && avgQuizPct >= 85) || greenPct >= 80
      ? 'achieved strong mastery across the unit objectives'
      : (avgQuizPct !== null && avgQuizPct >= 60) || greenPct >= 50
        ? 'developed secure core skills across the unit'
        : 'is building confidence with guided lab scaffolds';

  const behaviourLine = latestBehaviour
    ? ` Classroom attitude: ${BEHAVIOUR_LEVEL_META[latestBehaviour.level].label}.`
    : ' Classroom attitude: Level 2 — Good / Ready to Learn.';

  const narrativeComment = `${firstName} ${attainmentPhrase} in ${unit.title} (${unit.strand ?? 'KS2 Computing'} using ${
    unit.softwareTool ?? 'MyComputing Simulators'
  }), earning ${verifiedCount} Verified Green check-in${verifiedCount === 1 ? '' : 's'}${
    avgQuizPct !== null ? ` and a ${avgQuizPct}% quiz average` : ''
  }. Effort: ${resolvedEff.label} (${resolvedEff.code}).${behaviourLine}`;

  const subject = `Computing Unit Summary Report — ${student.displayName} (${student.className}) · ${unit.title}`;
  const portalUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mycomputing.ai.studio';
  const classDojoText = [
    `MyComputing Unit Summary — ${student.displayName} (Class ${student.className}, ${student.yearGroup})`,
    `Unit: ${unit.title} (${unit.term}) · Achievement: ${resolvedAch.code} · Effort: ${resolvedEff.code} (${resolvedEff.label})`,
    `Summary: ${narrativeComment}`,
    `Key Terms Practised: ${unit.wordWall.slice(0, 4).map((w) => w.term).join(', ')}`,
    feedbackEntries[0]
      ? `Teacher WWW: ${feedbackEntries[0].www}\nNext Step (EBI): ${feedbackEntries[0].ebi}`
      : `Home Tip: Ask ${firstName} to show you their interactive simulator or Creative Studio portfolio at ${portalUrl}.`,
    `— ${SCHOOL_INFO.teacherName}, ${SCHOOL_INFO.schoolName}`,
  ].join('\n');

  const outlookMailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    `Dear Parent/Carer,\n\n${classDojoText}\n\nWarm regards,\n${SCHOOL_INFO.teacherName}\nKS2 Computing Specialist — ${SCHOOL_INFO.schoolName}`
  )}`;

  return {
    student,
    unit,
    lessons: lessonRows,
    avgQuizPct,
    verifiedCount,
    greenPct,
    latestBehaviour,
    feedbackEntries,
    portfolioCount,
    achievementCode: resolvedAch.code,
    achievementLabel: achMeta.shortLabel,
    achievementDescriptor: achMeta.officialDescriptor,
    effortCode: resolvedEff.code,
    effortLabel: resolvedEff.label,
    narrativeComment,
    outlookMailto,
    classDojoText,
  };
}

export interface EndOfTermReportData {
  student: Student;
  term: TermId;
  units: Unit[];
  practicalMarkOutOf25: number;
  quizAvgPct: number | null;
  verifiedGreens: number;
  absencesCount: number;
  attainmentBand: 'Exceeding' | 'Expected' | 'Working Towards';
  achievementCode: import('../types/afl').SchoolAchievementCode;
  achievementLabel: string;
  achievementDescriptor: string;
  effortCode: import('../types/afl').SchoolEffortCode;
  effortLabel: string;
  behaviourLevel: BehaviourLevel;
  behaviourNotes: BehaviourRecord[];
  hatchedBirdsCount: number;
  portfolioCount: number;
  reportComment: string;
  outlookMailto: string;
  classDojoText: string;
}

export function buildEndOfTermReportData(
  db: AfLDatabase,
  studentCode: string,
  term: TermId
): EndOfTermReportData | null {
  const student = db.students.find((s) => s.code === studentCode);
  if (!student) return null;

  const termUnits = db.units.filter(
    (u) => !u.isArchived && u.yearGroup === student.yearGroup && u.term === term
  );
  const termUnitIds = new Set(termUnits.map((u) => u.id));

  const termScores = db.gameScores.filter(
    (g) => g.studentCode === studentCode && (g.term === term || termUnitIds.has(g.unitId))
  );
  const quizAvgPct =
    termScores.length > 0
      ? Math.round(termScores.reduce((acc, g) => acc + g.bestScorePct, 0) / termScores.length)
      : null;

  const termAssessments = db.assessments.filter(
    (a) => a.studentCode === studentCode && termUnitIds.has(a.unitId)
  );
  const verifiedGreens = termAssessments.filter((a) => a.verifiedGreen).length;
  const absencesCount = new Set(
    termAssessments.filter((a) => a.absent).map((a) => a.lessonId)
  ).size;

  const markKey = `${studentCode}::${term}`;
  const overrideMark = db.settings.schedule.termMarkOverrides?.[markKey];
  const computedMark =
    typeof overrideMark === 'number'
      ? Math.max(0, Math.min(25, Math.round(overrideMark)))
      : quizAvgPct !== null
        ? Math.max(10, Math.min(25, Math.round((quizAvgPct / 100) * 25)))
        : verifiedGreens >= 4
          ? 20
          : 17;

  const resolvedAch = resolvePupilTermAchievement({ db, studentCode, term });
  const resolvedEff = resolvePupilTermEffort({ db, studentCode, term });
  const achievementCode =
    resolvedAch.code !== 'Unassessed'
      ? resolvedAch.code
      : getAchievementGradeFromMark25(computedMark);
  const achMeta = getAchievementMeta(achievementCode);
  const achievementLabel = achMeta.shortLabel;
  const achievementDescriptor = achMeta.officialDescriptor;
  const effortCode = resolvedEff.code;
  const effortLabel = resolvedEff.label;

  const attainmentBand: 'Exceeding' | 'Expected' | 'Working Towards' =
    achievementCode === 'M' || achievementCode === 'WD'
      ? 'Exceeding'
      : achievementCode === 'P' || achievementCode === 'C'
        ? 'Expected'
        : 'Working Towards';

  const behaviourNotes = (db.settings.schedule.behaviourRecords ?? [])
    .filter((b) => b.studentCode === studentCode)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const behaviourLevel: BehaviourLevel = behaviourNotes[0]?.level ?? 'good';

  const gamification = db.settings.schedule.pupilGamification?.[studentCode];
  const hatchedBirdsCount = gamification?.hatchedBirds?.length ?? 0;
  const portfolioCount = student.profile?.evidencePortfolio?.length ?? 0;
  const firstName = getPupilFirstName(student);

  const unitNames = termUnits.map((u) => u.title).join(' and ') || `${student.yearGroup} Computing`;
  const bandSentence =
    achievementCode === 'M'
      ? `${firstName} has achieved Mastery Level (M) in ${term} Computing across ${unitNames}, consistently applying deep reasoning and independent debugging.`
      : achievementCode === 'WD'
        ? `${firstName} is Well-developed (WD) — above the required level in ${term} Computing across ${unitNames}.`
        : achievementCode === 'P'
          ? `${firstName} is Proficient (P), demonstrating a good understanding of the required level across ${unitNames}.`
          : achievementCode === 'C'
            ? `${firstName} is Capable (C), working securely at the required level across ${unitNames}.`
            : `${firstName} is Developing (D) — working towards the required level across ${unitNames} and benefits from structured lab scaffolding.`;

  const effortSentence = `Effort is ${effortLabel} (${effortCode}).`;

  const behaviourSentence =
    behaviourLevel === 'exemplary'
      ? 'In the Computing Lab, they demonstrate exemplary digital citizenship, leadership, and care for equipment.'
      : behaviourLevel === 'good'
        ? 'They consistently follow lab expectations, listen carefully, and collaborate respectfully.'
        : 'Next term, maintaining focused attention during whole-class demonstrations will help them achieve even stronger practical outcomes.';

  const targetSentence =
    attainmentBand === 'Exceeding'
      ? 'Next-term target: apply debugging and logical reasoning to independent creative Computing projects.'
      : 'Next-term target: practise explaining Computing key terms aloud and reviewing Step-by-Step guides before each check-in.';

  const reportComment = `${bandSentence} ${effortSentence} Practical assessment: ${computedMark}/25${
    quizAvgPct !== null ? ` with a ${quizAvgPct}% check-in quiz average` : ''
  }. ${behaviourSentence} ${targetSentence}`;

  const subject = `End-of-${term} Computing Report — ${student.displayName} (${student.className})`;
  const classDojoText = [
    `${SCHOOL_INFO.schoolName} — End-of-${term} Computing Report`,
    `Pupil: ${student.displayName} (Class ${student.className} · ${student.yearGroup})`,
    `Academic Achievement: ${achievementCode} (${achievementDescriptor}) · Effort: ${effortCode} (${effortLabel}) · Practical Mark: ${computedMark}/25`,
    `Units Studied: ${unitNames}`,
    `Comment: ${reportComment}`,
    `— ${SCHOOL_INFO.teacherName}, KS2 Computing Specialist`,
  ].join('\n');

  const outlookMailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    `Dear Parent/Carer,\n\nPlease find ${student.displayName}'s End-of-${term} Computing Report below:\n\n${classDojoText}\n\nWarm regards,\n${SCHOOL_INFO.teacherName}\nKS2 Computing Specialist — ${SCHOOL_INFO.schoolName}`
  )}`;

  return {
    student,
    term,
    units: termUnits,
    practicalMarkOutOf25: computedMark,
    quizAvgPct,
    verifiedGreens,
    absencesCount,
    attainmentBand,
    achievementCode,
    achievementLabel,
    achievementDescriptor,
    effortCode,
    effortLabel,
    behaviourLevel,
    behaviourNotes,
    hatchedBirdsCount,
    portfolioCount,
    reportComment,
    outlookMailto,
    classDojoText,
  };
}
