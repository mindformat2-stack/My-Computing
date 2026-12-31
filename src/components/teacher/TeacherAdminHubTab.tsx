import {
  AlertTriangle,
  Archive,
  Award,
  Check,
  CheckCircle2,
  ClipboardList,
  Crown,
  FileText,
  KeyRound,
  Monitor,
  NotebookPen,
  Printer,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  AfLDatabase,
  SchoolHouseId,
  StarOfTheWeekRecord,
  Student,
  TermId,
  YearGroup,
} from '../../types/afl';
import { computePupilTermMarkOutOf25 } from '../../utils/aflHelpers';
import { computePupilAwardsProfile } from '../../utils/awardsAndLabHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  getSchoolHouseMeta,
  normaliseSchoolHouse,
  PUPIL_HOUSE_OPTIONS,
  SCHOOL_HOUSE_LIST,
  SCHOOL_HOUSES,
  sanitiseTeacherProfile,
} from '../../utils/profileHelpers';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import { HouseStyleIcon } from '../shared/SchoolBrandMark';
import { BehaviourAndFeedbackHub } from './BehaviourAndFeedbackHub';
import { LabSeatingPlanPanel } from './LabSeatingPlanPanel';
import { PrismSelect } from '../shared/PrismSelect';

type AdminSubTab =
  | 'smart-care'
  | 'star-of-week'
  | 'seating'
  | 'leaderboard'
  | 'term-reports'
  | 'login-cards'
  | 'reflections'
  | 'catch-up';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

interface WeeklyStarCandidate {
  student: Student;
  score: number;
  classroomPoints: number;
  recentPoints: number;
  activitiesDone: number;
  verifiedGreens: number;
  levelUps: number;
  breakdown: string;
}

function getCurrentWeekMeta(): { weekKey: string; weekLabel: string } {
  const now = new Date();
  const day = now.getDay(); // 0=Sun (school week starts Sunday in Qatar)
  const sunday = new Date(now);
  sunday.setDate(now.getDate() - day);
  const year = sunday.getFullYear();
  const startOfYear = new Date(year, 0, 1);
  const weekNum = Math.ceil(
    ((sunday.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7
  );
  const weekKey = `${year}-W${String(weekNum).padStart(2, '0')}`;
  const weekLabel = `Week of ${sunday.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`;
  return { weekKey, weekLabel };
}

function computeWeeklyStarCandidates(
  db: AfLDatabase,
  yearGroup: YearGroup
): WeeklyStarCandidate[] {
  const sevenDaysAgo = Date.now() - 7 * 86400000;
  const students = db.students.filter((s) => s.active && s.yearGroup === yearGroup);

  return students
    .map((student) => {
      const awards = computePupilAwardsProfile(db, student);
      const classroomPoints = awards.stats.classroomPoints;

      const recentPoints = (student.profile?.classroomPointHistory ?? [])
        .filter((item) => new Date(item.awardedAt).getTime() >= sevenDaysAgo)
        .reduce((sum, item) => sum + item.points, 0);

      const recentGamesCount = db.gameScores.filter(
        (g) =>
          g.studentCode === student.code &&
          new Date(g.updatedAt).getTime() >= sevenDaysAgo
      ).length;

      const recentAssessmentsCount = db.assessments.filter(
        (a) =>
          a.studentCode === student.code &&
          !a.absent &&
          a.currentRating === 'green' &&
          new Date(a.updatedAt).getTime() >= sevenDaysAgo
      ).length;

      // Balanced scoring combining classroom points + Computing activities + mastery/growth
      const score =
        classroomPoints * 12 +
        recentPoints * 14 +
        awards.stats.gamesCompleted * 15 +
        recentGamesCount * 18 +
        awards.stats.perfectScores * 25 +
        awards.stats.exceedingCount * 30 +
        awards.stats.verifiedGreenCount * 14 +
        awards.stats.levelledUpCount * 20 +
        recentAssessmentsCount * 10 +
        Math.min(20, awards.stats.bestSprintStreak * 2);

      const parts: string[] = [];
      parts.push(`${classroomPoints} Class Pts`);
      parts.push(`${awards.stats.gamesCompleted} Activities`);
      if (awards.stats.verifiedGreenCount > 0) {
        parts.push(`${awards.stats.verifiedGreenCount} Verified Green`);
      }
      if (awards.stats.exceedingCount > 0) {
        parts.push(`${awards.stats.exceedingCount} Exceeding`);
      }

      return {
        student,
        score,
        classroomPoints,
        recentPoints,
        activitiesDone: awards.stats.gamesCompleted,
        verifiedGreens: awards.stats.verifiedGreenCount,
        levelUps: awards.stats.levelledUpCount,
        breakdown: parts.join(' · '),
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.classroomPoints - a.classroomPoints ||
        a.student.displayName.localeCompare(b.student.displayName)
    );
}

export function TeacherAdminHubTab() {
  const db = useAfLDatabase();
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  const [subTab, setSubTab] = useState<AdminSubTab>('star-of-week');
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const activeStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.active)
        .sort((a, b) => a.className.localeCompare(b.className) || a.displayName.localeCompare(b.displayName)),
    [db.students]
  );

  const allClasses = useMemo(
    () =>
      Array.from(new Set(activeStudents.map((s) => s.className))).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      ),
    [activeStudents]
  );

  // ==================== 1. COMPUTING STAR OF THE WEEK ====================
  const weekMeta = useMemo(() => getCurrentWeekMeta(), []);
  const starCandidatesByYear = useMemo(() => {
    const map: Record<YearGroup, WeeklyStarCandidate[]> = {
      'Year 3': computeWeeklyStarCandidates(db, 'Year 3'),
      'Year 4': computeWeeklyStarCandidates(db, 'Year 4'),
      'Year 5': computeWeeklyStarCandidates(db, 'Year 5'),
      'Year 6': computeWeeklyStarCandidates(db, 'Year 6'),
    };
    return map;
  }, [db]);

  const [selectedStarCodeByYear, setSelectedStarCodeByYear] = useState<Record<YearGroup, string>>({
    'Year 3': '',
    'Year 4': '',
    'Year 5': '',
    'Year 6': '',
  });

  const starHistory = db.settings.schedule.starOfTheWeekHistory ?? [];

  const getCrownedForWeek = (yg: YearGroup): StarOfTheWeekRecord | null =>
    starHistory.find((r) => r.weekKey === weekMeta.weekKey && r.yearGroup === yg) ?? null;

  const getChosenCandidate = (yg: YearGroup): WeeklyStarCandidate | null => {
    const list = starCandidatesByYear[yg];
    if (list.length === 0) return null;
    const chosenCode = selectedStarCodeByYear[yg];
    if (chosenCode) {
      const found = list.find((c) => c.student.code === chosenCode);
      if (found) return found;
    }
    return list[0];
  };

  const handleCrownYearStar = (yg: YearGroup) => {
    const candidate = getChosenCandidate(yg);
    if (!candidate) return;
    dataService.crownStarOfTheWeek({
      weekKey: weekMeta.weekKey,
      weekLabel: weekMeta.weekLabel,
      yearGroup: yg,
      student: candidate.student,
      score: candidate.score,
      breakdown: candidate.breakdown,
      awardBonusPoints: true,
    });
    magicSoundFx.playVictoryFanfare();
    flashNotice(
      `${candidate.student.displayName} crowned ${yg} Computing Star of the Week (+5 bonus points saved)!`
    );
  };

  const handleCrownAllYears = () => {
    let crowned = 0;
    for (const yg of YEAR_GROUPS) {
      const candidate = getChosenCandidate(yg);
      if (!candidate) continue;
      dataService.crownStarOfTheWeek({
        weekKey: weekMeta.weekKey,
        weekLabel: weekMeta.weekLabel,
        yearGroup: yg,
        student: candidate.student,
        score: candidate.score,
        breakdown: candidate.breakdown,
        awardBonusPoints: true,
      });
      crowned += 1;
    }
    if (crowned > 0) {
      magicSoundFx.playVictoryFanfare();
      flashNotice(`Crowned Computing Star of the Week across all ${crowned} Year Groups!`);
    }
  };

  // ==================== 2. LEADERBOARD, WHOLE-CLASS BONUS & TERM RESET ====================
  const [lbYear, setLbYear] = useState<'All' | YearGroup>('All');
  const [lbClass, setLbClass] = useState<string>('All');
  const [lbHouse, setLbHouse] = useState<string>('All');
  const [bonusClass, setBonusClass] = useState<string>(allClasses[0] ?? '');
  const [bonusPoints, setBonusPoints] = useState<number>(2);
  const [bonusReason, setBonusReason] = useState<string>('Superb teamwork & tidy Computing Lab');
  const [resetTermLabel, setResetTermLabel] = useState<string>(db.settings.schedule.activeTerm);
  const [confirmTermReset, setConfirmTermReset] = useState(false);

  useEffect(() => {
    if (allClasses.length > 0 && !allClasses.includes(bonusClass)) {
      setBonusClass(allClasses[0]);
    }
  }, [allClasses, bonusClass]);

  const lbClasses = useMemo(() => {
    if (lbYear === 'All') return allClasses;
    return Array.from(
      new Set(activeStudents.filter((s) => s.yearGroup === lbYear).map((s) => s.className))
    ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [activeStudents, allClasses, lbYear]);

  useEffect(() => {
    if (lbClass !== 'All' && !lbClasses.includes(lbClass)) {
      setLbClass('All');
    }
  }, [lbClasses, lbClass]);

  const [alsoAwardPupilsWithClassPts, setAlsoAwardPupilsWithClassPts] = useState(false);

  const leaderboardRows = useMemo(() => {
    return activeStudents
      .filter((s) => (lbYear === 'All' ? true : s.yearGroup === lbYear))
      .filter((s) => (lbClass === 'All' ? true : s.className === lbClass))
      .filter((s) =>
        lbHouse === 'All' ? true : normaliseSchoolHouse(s.profile?.houseTeam) === lbHouse
      )
      .map((s) => ({
        student: s,
        points: s.profile?.classroomPoints ?? 0,
        awards: computePupilAwardsProfile(db, s),
      }))
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.awards.xp - a.awards.xp ||
          a.student.displayName.localeCompare(b.student.displayName)
      );
  }, [activeStudents, lbYear, lbClass, lbHouse, db]);

  const classPointsStandings = useMemo(() => {
    const classPtsMap = db.settings.schedule.classPointsByClass ?? {};
    const classYearMap = new Map<string, YearGroup>();
    db.classStates.forEach((c) => classYearMap.set(c.className, c.yearGroup));
    activeStudents.forEach((s) => {
      if (!classYearMap.has(s.className)) classYearMap.set(s.className, s.yearGroup);
    });
    return allClasses
      .filter((cls) => (lbYear === 'All' ? true : classYearMap.get(cls) === lbYear))
      .map((cls) => {
        const pupils = activeStudents.filter((s) => s.className === cls);
        const pupilTotal = pupils.reduce((sum, s) => sum + (s.profile?.classroomPoints ?? 0), 0);
        const teacherClassPts = classPtsMap[cls] ?? 0;
        return {
          className: cls,
          yearGroup: classYearMap.get(cls) ?? pupils[0]?.yearGroup ?? 'Year 3',
          pupilCount: pupils.length,
          teacherClassPts,
          pupilTotal,
          combinedTotal: teacherClassPts + pupilTotal,
        };
      })
      .sort(
        (a, b) =>
          b.teacherClassPts - a.teacherClassPts ||
          b.combinedTotal - a.combinedTotal ||
          a.className.localeCompare(b.className, undefined, { numeric: true })
      );
  }, [allClasses, activeStudents, db.classStates, db.settings.schedule.classPointsByClass, lbYear]);

  const recentClassPointHistory = useMemo(
    () => (db.settings.schedule.classPointHistory ?? []).slice(0, 12),
    [db.settings.schedule.classPointHistory]
  );

  const housePointsStandings = useMemo(() => {
    const bonuses = db.settings.schedule.houseBonusPoints ?? {};
    return SCHOOL_HOUSE_LIST.map((meta) => {
      const members = activeStudents.filter(
        (s) => normaliseSchoolHouse(s.profile?.houseTeam) === meta.id
      );
      const pupilPts = members.reduce((sum, s) => sum + (s.profile?.classroomPoints ?? 0), 0);
      const bonusPts = bonuses[meta.id] ?? 0;
      return {
        meta,
        memberCount: members.length,
        pupilPts,
        bonusPts,
        total: pupilPts + bonusPts,
      };
    }).sort((a, b) => b.total - a.total);
  }, [activeStudents, db.settings.schedule.houseBonusPoints]);

  const handleAwardClassPoints = () => {
    if (!bonusClass) return;
    const res = dataService.awardClassPoints({
      className: bonusClass,
      points: bonusPoints,
      reason: bonusReason,
      alsoAwardPupils: alsoAwardPupilsWithClassPts,
    });
    if (res) {
      magicSoundFx.playVictoryFanfare();
      flashNotice(
        alsoAwardPupilsWithClassPts
          ? `Awarded +${bonusPoints} Class Points to Class ${bonusClass} (now ${res.totalClassPoints}) and +${bonusPoints} pts to all ${res.pupilCount} pupils!`
          : `Awarded +${bonusPoints} Class Points to Class ${bonusClass} (now ${res.totalClassPoints} Class Points)!`
      );
    }
  };

  const handleAwardHouseBonus = (house: SchoolHouseId, pts: number) => {
    const total = dataService.awardHouseBonusPoints({ house, points: pts });
    magicSoundFx.playSpellMatch(2);
    flashNotice(`Awarded +${pts} House Points to ${house} (bonus total: +${total})!`);
  };

  const handleConfirmTermReset = () => {
    const archive = dataService.archiveAndResetTermPoints(resetTermLabel);
    setConfirmTermReset(false);
    flashNotice(
      `Archived ${archive.totalPoints} points for "${archive.termLabel}" and reset pupil, class, and house bonus points to 0.`
    );
  };

  // ==================== 3. END-OF-TERM PUPIL SUMMARY SHEET ====================
  const [reportClass, setReportClass] = useState<string>(allClasses[0] ?? '');
  const [reportTerm, setReportTerm] = useState<TermId>(db.settings.schedule.activeTerm);
  const [reportStudentCode, setReportStudentCode] = useState<string>('');
  const [reportComment, setReportComment] = useState<string>('');

  const reportClassPupils = useMemo(
    () => activeStudents.filter((s) => s.className === reportClass),
    [activeStudents, reportClass]
  );

  useEffect(() => {
    if (allClasses.length > 0 && !allClasses.includes(reportClass)) {
      setReportClass(allClasses[0]);
    }
  }, [allClasses, reportClass]);

  useEffect(() => {
    if (reportClassPupils.length === 0) {
      if (reportStudentCode) {
        setReportStudentCode('');
        setReportComment('');
      }
      return;
    }
    if (!reportClassPupils.some((p) => p.code === reportStudentCode)) {
      setReportStudentCode(reportClassPupils[0].code);
      setReportComment('');
    }
  }, [reportClassPupils, reportStudentCode]);

  const reportStudent = useMemo(
    () => reportClassPupils.find((p) => p.code === reportStudentCode) ?? null,
    [reportClassPupils, reportStudentCode]
  );

  const reportSummaryData = useMemo(() => {
    if (!reportStudent) return null;
    const termMark = computePupilTermMarkOutOf25({
      studentCode: reportStudent.code,
      term: reportTerm,
      units: db.units,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    });
    const awards = computePupilAwardsProfile(db, reportStudent);
    const termUnits = db.units.filter(
      (u) => !u.isArchived && u.yearGroup === reportStudent.yearGroup && u.term === reportTerm
    );
    const unitHighlights = termUnits.map((unit) => {
      const unitLessons = db.lessons.filter((l) => l.unitId === unit.id);
      const totalObjectives = unitLessons.reduce((sum, l) => sum + l.objectives.length, 0);
      const greenObjectives = db.assessments.filter(
        (a) =>
          a.studentCode === reportStudent.code &&
          a.unitId === unit.id &&
          !a.absent &&
          a.currentRating === 'green'
      ).length;
      const unitScores = db.gameScores.filter(
        (g) => g.studentCode === reportStudent.code && g.unitId === unit.id
      );
      const avgScorePct =
        unitScores.length > 0
          ? Math.round(unitScores.reduce((s, g) => s + g.bestScorePct, 0) / unitScores.length)
          : null;
      return {
        unitTitle: unit.title,
        greenObjectives,
        totalObjectives,
        avgScorePct,
      };
    });

    const pupilScores = db.gameScores.filter((g) => g.studentCode === reportStudent.code);
    const avgGamePct =
      pupilScores.length > 0
        ? Math.round(pupilScores.reduce((s, g) => s + g.bestScorePct, 0) / pupilScores.length)
        : null;

    return {
      termMark,
      awards,
      unitHighlights,
      avgGamePct,
    };
  }, [reportStudent, reportTerm, db]);

  const handleDownloadTermReportPdf = async () => {
    if (!reportStudent || !reportSummaryData) return;
    const { exportTermPupilSummaryPdf } = await import('../../utils/adminPdfExports');
    exportTermPupilSummaryPdf({
      schoolName: teacherProfile.schoolName,
      teacherName: teacherProfile.displayName,
      term: reportTerm,
      student: reportStudent,
      markOutOf25: reportSummaryData.termMark.mark,
      practicalOutOf15: reportSummaryData.termMark.practicalComponent,
      checksOutOf10: reportSummaryData.termMark.checksComponent,
      greenCount: reportSummaryData.awards.stats.greenCount,
      verifiedGreenCount: reportSummaryData.awards.stats.verifiedGreenCount,
      gamesCompleted: reportSummaryData.awards.stats.gamesCompleted,
      avgGamePct: reportSummaryData.avgGamePct,
      classroomPoints: reportSummaryData.awards.stats.classroomPoints,
      rankTitle: `Lv ${reportSummaryData.awards.rank.level} ${reportSummaryData.awards.rank.title}`,
      badgeCount: reportSummaryData.awards.unlockedBadgeCount,
      unitHighlights: reportSummaryData.unitHighlights,
      teacherComment: reportComment,
    });
    flashNotice(`Downloaded pure-white Term Summary PDF for ${reportStudent.displayName}.`);
  };

  // ==================== 4. PRINTABLE LOGIN CARDS ====================
  const [cardsClass, setCardsClass] = useState<string>(allClasses[0] ?? '');
  useEffect(() => {
    if (allClasses.length > 0 && !allClasses.includes(cardsClass)) {
      setCardsClass(allClasses[0]);
    }
  }, [allClasses, cardsClass]);

  const cardsStudents = useMemo(
    () => activeStudents.filter((s) => s.className === cardsClass),
    [activeStudents, cardsClass]
  );

  // ==================== 5. LESSON REFLECTION & LAB ISSUES LOG ====================
  const [refClass, setRefClass] = useState<string>(allClasses[0] ?? '');
  const [refLessonId, setRefLessonId] = useState<string>('');
  const [refNote, setRefNote] = useState('');
  const [refLabIssue, setRefLabIssue] = useState('');
  const [onlyOpenIssues, setOnlyOpenIssues] = useState(false);

  useEffect(() => {
    if (allClasses.length > 0 && !allClasses.includes(refClass)) {
      setRefClass(allClasses[0]);
    }
  }, [allClasses, refClass]);

  const refYearGroup = useMemo(() => {
    const sample = activeStudents.find((s) => s.className === refClass);
    return sample?.yearGroup ?? 'Year 3';
  }, [activeStudents, refClass]);

  const refLessons = useMemo(() => {
    const unitIds = new Set(
      db.units.filter((u) => !u.isArchived && u.yearGroup === refYearGroup).map((u) => u.id)
    );
    return db.lessons
      .filter((l) => unitIds.has(l.unitId))
      .sort((a, b) => a.unitId.localeCompare(b.unitId) || a.lessonNumber - b.lessonNumber);
  }, [db.units, db.lessons, refYearGroup]);

  useEffect(() => {
    if (refLessons.length === 0) {
      if (refLessonId) setRefLessonId('');
      return;
    }
    if (!refLessons.some((l) => l.id === refLessonId)) {
      const classState = db.classStates.find((c) => c.className === refClass);
      const preferred =
        classState && refLessons.some((l) => l.id === classState.activeLessonId)
          ? classState.activeLessonId
          : refLessons[0].id;
      setRefLessonId(preferred);
    }
  }, [refLessons, refLessonId, db.classStates, refClass]);

  const savedReflections = useMemo(() => {
    const list = Object.values(db.settings.schedule.lessonReflections ?? {}).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    if (onlyOpenIssues) {
      return list.filter((r) => Boolean(r.labIssue) && !r.labIssueResolved);
    }
    return list;
  }, [db.settings.schedule.lessonReflections, onlyOpenIssues]);

  const handleSaveReflection = () => {
    if (!refClass || !refLessonId || (!refNote.trim() && !refLabIssue.trim())) return;
    const lesson = db.lessons.find((l) => l.id === refLessonId);
    dataService.saveTeacherLessonReflection({
      className: refClass,
      lessonId: refLessonId,
      lessonTitle: lesson ? `L${lesson.lessonNumber}: ${lesson.title}` : refLessonId,
      note: refNote.trim() || 'Lab hardware note logged.',
      labIssue: refLabIssue.trim() || undefined,
      labIssueResolved: false,
    });
    setRefNote('');
    setRefLabIssue('');
    flashNotice(`Saved lesson reflection note for Class ${refClass}.`);
  };

  // ==================== 6. ATTENDANCE & CATCH-UP TRACKER ====================
  const [catchUpClass, setCatchUpClass] = useState<string>('All');
  useEffect(() => {
    if (catchUpClass !== 'All' && allClasses.length > 0 && !allClasses.includes(catchUpClass)) {
      setCatchUpClass('All');
    }
  }, [allClasses, catchUpClass]);
  const [sentCatchUpKey, setSentCatchUpKey] = useState<string | null>(null);

  const catchUpItems = useMemo(() => {
    const grouped = new Map<
      string,
      {
        key: string;
        student: Student;
        lessonId: string;
        lessonTitle: string;
        unitTitle: string;
        markedAt: string;
        caughtUp: boolean;
      }
    >();

    const studentByCode = new Map(activeStudents.map((s) => [s.code, s]));
    const lessonById = new Map(db.lessons.map((l) => [l.id, l]));
    const unitById = new Map(db.units.map((u) => [u.id, u]));

    for (const a of db.assessments) {
      if (!a.absent) continue;
      const student = studentByCode.get(a.studentCode);
      if (!student) continue;
      if (catchUpClass !== 'All' && student.className !== catchUpClass) continue;
      const key = `${a.studentCode}::${a.lessonId}`;
      if (grouped.has(key)) continue;

      const lesson = lessonById.get(a.lessonId);
      const unit = lesson ? unitById.get(lesson.unitId) : undefined;
      const hasGameScore = db.gameScores.some(
        (g) => g.studentCode === student.code && g.lessonId === a.lessonId
      );
      const hasPresentRating = db.assessments.some(
        (rec) => rec.studentCode === student.code && rec.lessonId === a.lessonId && !rec.absent
      );

      grouped.set(key, {
        key,
        student,
        lessonId: a.lessonId,
        lessonTitle: lesson ? `L${lesson.lessonNumber}: ${lesson.title}` : a.lessonId,
        unitTitle: unit?.title ?? 'Computing Unit',
        markedAt: a.updatedAt,
        caughtUp: hasGameScore || hasPresentRating,
      });
    }

    return Array.from(grouped.values()).sort(
      (a, b) => Number(a.caughtUp) - Number(b.caughtUp) || a.student.className.localeCompare(b.student.className)
    );
  }, [db.assessments, db.gameScores, db.lessons, db.units, activeStudents, catchUpClass]);

  const handleSendCatchUpPack = (item: (typeof catchUpItems)[number]) => {
    const lesson = db.lessons.find((l) => l.id === item.lessonId);
    const homeCard =
      lesson?.teachingAids?.assignableCards.find((c) => c.category === 'parent-home-guide') ??
      lesson?.teachingAids?.assignableCards[0];

    if (homeCard) {
      dataService.assignTeachingAid({
        lessonId: item.lessonId,
        aidId: homeCard.id,
        aidTitle: homeCard.title,
        category: homeCard.category,
        targetType: 'pupil',
        targetId: item.student.code,
        className: item.student.className,
        teacherNote: `Welcome back! Here is your catch-up guide for ${item.lessonTitle}.`,
      });
    }

    dataService.pushNotification({
      audience: 'student',
      targetId: item.student.code,
      kind: 'help-pack',
      title: `Catch-Up Pack Ready: ${item.lessonTitle}`,
      body: `We missed you in class! Open your Weekly Learning Pack for ${item.lessonTitle} to review the key idea and mini-game.`,
      lessonId: item.lessonId,
      studentCode: item.student.code,
    });

    setSentCatchUpKey(item.key);
    flashNotice(`Sent catch-up Home Learning Pack & reminder to ${item.student.displayName}.`);
  };

  const openLabIssuesCount = Object.values(db.settings.schedule.lessonReflections ?? {}).filter(
    (r) => Boolean(r.labIssue) && !r.labIssueResolved
  ).length;
  const pendingCatchUpCount = catchUpItems.filter((i) => !i.caughtUp).length;

  return (
    <div className="space-y-6">
      {/* Top Header & Clean Sub-Navigation */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-strand-systems-deep">
            Teacher Admin Tools · {teacherProfile.schoolName}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Admin Hub &amp; Computing Star of the Week
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Crown weekly year-group stars, manage points leaderboards, print white term reports &amp; login cards, and track reflections and catch-up.
          </p>
        </div>

        {notice && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
            <Check className="h-4 w-4 text-emerald-700 shrink-0" />
            {notice}
          </div>
        )}
      </div>

      {/* Sub-Tabs Strip (Symmetrical Equal-Size Grid) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs">
        {(
          [
            { id: 'smart-care', label: 'Smart Inbox & Behaviour', icon: Sparkles },
            { id: 'star-of-week', label: 'Star of the Week', icon: Crown },
            { id: 'seating', label: '25-PC Seating', icon: Monitor },
            { id: 'leaderboard', label: 'Points & Reset', icon: Trophy },
            { id: 'term-reports', label: 'Term Reports', icon: FileText },
            { id: 'login-cards', label: 'Login Cards', icon: KeyRound },
            {
              id: 'reflections',
              label: openLabIssuesCount > 0 ? `Notes (${openLabIssuesCount})` : 'Notes & Lab',
              icon: NotebookPen,
            },
            {
              id: 'catch-up',
              label: pendingCatchUpCount > 0 ? `Catch-Up (${pendingCatchUpCount})` : 'Catch-Up',
              icon: UserCheck,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex h-9 w-full items-center justify-center gap-1.5 overflow-hidden rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-strand-systems text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ======================== SUB-TAB 0: SMART INBOX, BEHAVIOUR & FEEDBACK ======================== */}
      {subTab === 'smart-care' && <BehaviourAndFeedbackHub />}

      {/* ======================== SUB-TAB 1: COMPUTING STAR OF THE WEEK ======================== */}
      {subTab === 'star-of-week' && (
        <div className="space-y-6">
          <div className="studio-card p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-strand-systems-tint/70 via-white to-amber-50/70 dark:from-blue-950/55 dark:via-slate-900 dark:to-amber-950/45">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-strand-data/30 bg-strand-data-tint dark:bg-amber-950/60 shrink-0 shadow-xs">
                <HouseStyleIcon id="star-of-week" className="h-8 w-8" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep dark:text-blue-300">
                  {weekMeta.weekLabel} · Automatic Activity &amp; Points Selection
                </p>
                <h2 className="font-display text-lg font-extrabold text-slate-950 dark:text-slate-100">
                  Computing Star of the Week — All 4 Year Groups
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Ranked automatically by saved Classroom Points, lesson mini-games, Verified Green mastery, and Exceeding challenges.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCrownAllYears}
              className="studio-btn-primary text-xs px-4 py-2.5 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-amber-300" />
              Crown All 4 Year Groups
            </button>
          </div>

          {/* 4 Year Group Cards */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {YEAR_GROUPS.map((yg) => {
              const candidates = starCandidatesByYear[yg];
              const chosen = getChosenCandidate(yg);
              const crowned = getCrownedForWeek(yg);

              return (
                <div
                  key={yg}
                  className={`studio-card p-5 space-y-4 border-2 ${
                    crowned ? 'border-amber-400 bg-amber-50/30' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-strand-systems-deep px-2.5 py-1 text-xs font-extrabold text-white">
                        {yg}
                      </span>
                      {crowned && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-900">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                          Crowned This Week
                        </span>
                      )}
                    </div>
                    {chosen && (
                      <span className="font-mono text-xs font-extrabold text-amber-800 tabular-nums">
                        Star Score: {chosen.score}
                      </span>
                    )}
                  </div>

                  {!chosen ? (
                    <p className="text-xs text-slate-500">No active pupils in {yg}.</p>
                  ) : (
                    <>
                      <div className="flex items-center gap-3.5">
                        <ProfileAvatar
                          name={chosen.student.profile?.preferredName || chosen.student.displayName}
                          avatarDataUrl={chosen.student.profile?.avatarDataUrl}
                          avatarPresetId={chosen.student.profile?.avatarPresetId}
                          size="lg"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-lg font-extrabold text-slate-950 truncate">
                            {chosen.student.displayName}
                          </h3>
                          <p className="text-xs font-semibold text-strand-systems-deep">
                            Class {chosen.student.className}
                            {chosen.student.profile?.houseTeam
                              ? ` · ${chosen.student.profile.houseTeam}`
                              : ''}
                          </p>
                          <p className="mt-1 text-xs text-slate-600">{chosen.breakdown}</p>
                        </div>
                      </div>

                      {/* Top 5 Candidate Selector (Teacher Override Option) */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                        <label className="text-xs font-bold text-slate-600">
                          Top 5 in {yg}:
                        </label>
                        <PrismSelect
                          aria-label={`Select Star of the Week candidate for ${yg}`}
                          value={chosen.student.code}
                          onChange={(e) =>
                            setSelectedStarCodeByYear((prev) => ({
                              ...prev,
                              [yg]: e.target.value,
                            }))
                          }
                          className="studio-input flex-1 min-w-[180px] py-1.5 text-xs font-semibold"
                        >
                          {candidates.slice(0, 5).map((c, idx) => (
                            <option key={c.student.code} value={c.student.code}>
                              #{idx + 1} {c.student.displayName} ({c.student.className}) — {c.classroomPoints} pts · Score {c.score}
                            </option>
                          ))}
                        </PrismSelect>
                      </div>

                      {/* Actions: Crown + White Certificate PDF */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleCrownYearStar(yg)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 transition-colors"
                        >
                          <Crown className="h-3.5 w-3.5" />
                          {crowned ? 'Update Winner' : `Crown ${yg} Star (+5 pts)`}
                        </button>

                        {crowned && (
                          <button
                            type="button"
                            onClick={() => {
                              void import('../../utils/adminPdfExports').then(
                                ({ exportStarOfTheWeekCertificatePdf }) =>
                                  exportStarOfTheWeekCertificatePdf({
                                    schoolName: teacherProfile.schoolName,
                                    teacherName: teacherProfile.displayName,
                                    record: crowned,
                                  })
                              );
                            }}
                            className="studio-btn-secondary text-xs px-3 py-2"
                          >
                            <Printer className="h-3.5 w-3.5 text-strand-systems-deep" />
                            Certificate PDF
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Hall of Fame Archive */}
          {starHistory.length > 0 && (
            <div className="studio-card overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  Star of the Week Hall of Fame ({starHistory.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Week</th>
                      <th className="px-4 py-2.5">Year</th>
                      <th className="px-4 py-2.5">Winner</th>
                      <th className="px-4 py-2.5">Evidence</th>
                      <th className="px-4 py-2.5 text-right">Certificate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {starHistory.slice(0, 20).map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-semibold text-slate-700 whitespace-nowrap">
                          {rec.weekLabel}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-strand-systems-deep whitespace-nowrap">
                          {rec.yearGroup}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-slate-950 whitespace-nowrap">
                          {rec.studentName}{' '}
                          <span className="font-normal text-slate-500">({rec.className})</span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{rec.breakdown}</td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              void import('../../utils/adminPdfExports').then(
                                ({ exportStarOfTheWeekCertificatePdf }) =>
                                  exportStarOfTheWeekCertificatePdf({
                                    schoolName: teacherProfile.schoolName,
                                    teacherName: teacherProfile.displayName,
                                    record: rec,
                                  })
                              );
                            }}
                            className="studio-btn-secondary text-xs px-2.5 py-1"
                          >
                            <Printer className="h-3 w-3" />
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================== SUB-TAB 2: LEADERBOARD, CLASS BONUS & TERM RESET ======================== */}
      {subTab === 'leaderboard' && (
        <div className="space-y-6">
          {/* Teacher Class Points Awarder */}
          <div className="studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-strand-systems" />
                <div>
                  <h2 className="font-display text-base font-extrabold text-slate-900">
                    Award Teacher Class Points
                  </h2>
                  <p className="text-xs text-slate-600">
                    Reward an entire class team for quiet lab entry, teamwork, or neat logging off.
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoAwardPupilsWithClassPts}
                  onChange={(e) => setAlsoAwardPupilsWithClassPts(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-strand-systems"
                />
                Also add to every pupil’s individual points
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <PrismSelect
                  value={bonusClass}
                  onChange={(e) => setBonusClass(e.target.value)}
                  className="studio-input w-full text-xs font-semibold"
                >
                  {allClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls} ({db.settings.schedule.classPointsByClass?.[cls] ?? 0} Class Pts)
                    </option>
                  ))}
                </PrismSelect>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class Points</label>
                <PrismSelect
                  value={String(bonusPoints)}
                  onChange={(e) => setBonusPoints(Number(e.target.value))}
                  className="studio-input w-full text-xs font-semibold"
                >
                  {[1, 2, 3, 5, 10].map((p) => (
                    <option key={p} value={p}>
                      +{p} {p === 1 ? 'Class Pt' : 'Class Pts'}
                    </option>
                  ))}
                </PrismSelect>
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
                <input aria-label="Superb quiet start and logging off neatly"
                  type="text"
                  value={bonusReason}
                  onChange={(e) => setBonusReason(e.target.value)}
                  maxLength={120}
                  className="studio-input w-full text-xs"
                  placeholder="e.g. Superb quiet start and logging off neatly"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAwardClassPoints}
                  className="studio-btn-primary w-full justify-center text-xs py-2.5"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Award Class
                </button>
              </div>
            </div>
          </div>

          {/* 4 Official School Houses Cup: Bell (Yellow), Wright (Green), Edison (Blue), Curie (Red) */}
          <div className="studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-600" />
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  School House Points Cup (Bell · Wright · Edison · Curie)
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Combines pupil classroom points + teacher house bonus points
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {housePointsStandings.map((item, rankIdx) => (
                <div
                  key={item.meta.id}
                  className={`rounded-2xl border-2 overflow-hidden bg-white ${item.meta.softCardCls}`}
                >
                  <div
                    className={`flex items-center justify-between px-3.5 py-2 ${item.meta.bannerBgCls} ${item.meta.bannerTextCls}`}
                  >
                    <div className="flex items-center gap-1.5 font-display text-sm font-black uppercase tracking-wide">
                      <Shield className="h-3.5 w-3.5" />
                      #{rankIdx + 1} {item.meta.name}
                    </div>
                    <span className="font-mono text-base font-black tabular-nums">
                      {item.total}
                    </span>
                  </div>
                  <div className="p-3 bg-white/90 space-y-2">
                    <p className="text-xs font-semibold text-slate-600 tabular-nums">
                      {item.meta.colourName} · {item.memberCount} pupils · +{item.bonusPts} bonus
                    </p>
                    <div className="flex items-center gap-1">
                      {[1, 2, 5].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => handleAwardHouseBonus(item.meta.id, pts)}
                          className="flex-1 rounded-lg border border-slate-300 bg-white py-1 text-xs font-extrabold text-slate-900 hover:bg-slate-900 hover:text-white transition-colors"
                        >
                          +{pts}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Class Points League Table + Recent Teacher Class Awards */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="studio-card overflow-hidden lg:col-span-7">
              <div className="border-b border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  Class Points Leaderboard
                </h3>
                <span className="text-xs text-slate-500">
                  Teacher-awarded team points per class
                </span>
              </div>
              <div className="overflow-x-auto max-h-[340px]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5 w-14">Rank</th>
                      <th className="px-4 py-2.5">Class</th>
                      <th className="px-4 py-2.5">Year</th>
                      <th className="px-4 py-2.5 text-right">Class Pts</th>
                      <th className="px-4 py-2.5 text-right">Pupil Pts</th>
                      <th className="px-4 py-2.5 text-right">Quick Award</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {classPointsStandings.map((row, idx) => (
                      <tr key={row.className} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-extrabold text-slate-700">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-slate-950">
                          Class {row.className}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{row.yearGroup}</td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono font-extrabold text-strand-systems">
                            <Trophy className="h-3 w-3" />
                            {row.teacherClassPts}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-600">
                          {row.pupilTotal}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              const res = dataService.awardClassPoints({
                                className: row.className,
                                points: 1,
                                reason: 'Great Computing lesson focus',
                              });
                              if (res) {
                                magicSoundFx.playSpellMatch(2);
                                flashNotice(
                                  `+1 Class Point for Class ${row.className} (Total: ${res.totalClassPoints})`
                                );
                              }
                            }}
                            className="rounded-lg border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs font-extrabold text-strand-systems hover:bg-strand-systems hover:text-white transition-colors"
                          >
                            +1
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="studio-card p-4 space-y-3 lg:col-span-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  Recent Class Point Awards
                </h3>
                <span className="font-mono text-xs font-semibold text-slate-500">
                  {recentClassPointHistory.length} recent
                </span>
              </div>
              {recentClassPointHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No Class Points awarded yet. Use the form above or quick +1 buttons to reward a class!
                </p>
              ) : (
                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                  {recentClassPointHistory.map((aw) => (
                    <div
                      key={aw.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-950">Class {aw.className}</span>
                          <span className="rounded bg-strand-systems px-1.5 py-0.5 font-mono text-xs font-extrabold text-white">
                            +{aw.points}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 truncate">{aw.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          dataService.undoClassPointAward(aw.id);
                          flashNotice(`Undid +${aw.points} Class Points for Class ${aw.className}.`);
                        }}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600 hover:border-red-400 hover:text-strand-media-deep"
                        title="Undo this Class Point award"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Undo
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Individual Pupil Classroom Points Leaderboard Table */}
          <div className="studio-card overflow-hidden">
            <div className="border-b border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Individual Pupil Classroom Points Leaderboard
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <PrismSelect
                  aria-label="Filter leaderboard by year"
                  value={lbYear}
                  onChange={(e) => setLbYear(e.target.value as 'All' | YearGroup)}
                  className="studio-input py-1.5 text-xs font-semibold"
                >
                  <option value="All">All Years</option>
                  {YEAR_GROUPS.map((yg) => (
                    <option key={yg} value={yg}>
                      {yg}
                    </option>
                  ))}
                </PrismSelect>
                <PrismSelect
                  aria-label="Filter leaderboard by class"
                  value={lbClass}
                  onChange={(e) => setLbClass(e.target.value)}
                  className="studio-input py-1.5 text-xs font-semibold"
                >
                  <option value="All">All Classes</option>
                  {lbClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </PrismSelect>
                <PrismSelect
                  aria-label="Filter leaderboard by house"
                  value={lbHouse}
                  onChange={(e) => setLbHouse(e.target.value)}
                  className="studio-input py-1.5 text-xs font-semibold"
                >
                  <option value="All">All Houses</option>
                  {PUPIL_HOUSE_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {SCHOOL_HOUSES[h].name} ({SCHOOL_HOUSES[h].colourName})
                    </option>
                  ))}
                </PrismSelect>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 w-14">Rank</th>
                    <th className="px-4 py-2.5">Pupil</th>
                    <th className="px-4 py-2.5">Class</th>
                    <th className="px-4 py-2.5">House</th>
                    <th className="px-4 py-2.5 text-right">Pupil Pts</th>
                    <th className="px-4 py-2.5 text-right">Total XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {leaderboardRows.slice(0, 40).map((row, idx) => {
                    const hm = getSchoolHouseMeta(row.student.profile?.houseTeam);
                    return (
                      <tr key={row.student.code} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-extrabold text-slate-700">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-slate-950">
                          <div className="flex items-center gap-2.5">
                            <ProfileAvatar
                              name={row.student.profile?.preferredName || row.student.displayName}
                              avatarDataUrl={row.student.profile?.avatarDataUrl}
                              avatarPresetId={row.student.profile?.avatarPresetId}
                              size="xs"
                            />
                            <span>{row.student.displayName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{row.student.className}</td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {hm ? (
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-display text-xs font-black uppercase tracking-wide ${hm.badgeCls}`}
                            >
                              {hm.name}
                            </span>
                          ) : (
                            row.student.profile?.houseTeam || '—'
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-mono font-extrabold text-amber-800">
                            <Star className="h-3 w-3 fill-amber-500 text-amber-600" />
                            {row.points}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-700">
                          {row.awards.xp}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Archive & Reset Term Points */}
          <div className="studio-card p-5 border border-red-200 bg-strand-media-tint/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Archive className="h-5 w-5 text-strand-media-deep" />
                <div>
                  <h3 className="font-display text-sm font-extrabold text-slate-950">
                    Archive &amp; Reset Points for a New Term
                  </h3>
                  <p className="text-xs text-slate-600">
                    Saves a permanent snapshot of top earners into Term Archives before resetting everyone’s Classroom Points to 0.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input aria-label="Term 1 2026"
                  type="text"
                  value={resetTermLabel}
                  onChange={(e) => setResetTermLabel(e.target.value)}
                  className="studio-input text-xs w-40"
                  placeholder="e.g. Term 1 2026"
                />
                {!confirmTermReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmTermReset(true)}
                    className="rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-extrabold text-strand-media-deep hover:bg-strand-media-tint"
                  >
                    Archive &amp; Reset Points
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleConfirmTermReset}
                      className="rounded-xl bg-strand-media-deep px-3.5 py-2 text-xs font-extrabold text-white hover:bg-strand-media-deep"
                    >
                      Confirm Reset Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmTermReset(false)}
                      className="studio-btn-secondary text-xs px-3 py-2"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>

            {(db.settings.schedule.termPointsArchives?.length ?? 0) > 0 && (
              <div className="border-t border-red-200/70 pt-3 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Archived Terms
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(db.settings.schedule.termPointsArchives ?? []).map((arch) => (
                    <div
                      key={arch.id}
                      className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-900">
                        <span>{arch.termLabel}</span>
                        <span className="font-mono text-amber-800">{arch.totalPoints} pts total</span>
                      </div>
                      {arch.topStudents[0] && (
                        <p className="text-xs text-slate-600">
                          Top earner: <strong>{arch.topStudents[0].studentName}</strong> ({arch.topStudents[0].className} · {arch.topStudents[0].points} pts)
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================== SUB-TAB 3: END-OF-TERM PUPIL SUMMARY PDF ======================== */}
      {subTab === 'term-reports' && (
        <div className="studio-card p-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <PrismSelect
                  value={reportClass}
                  onChange={(e) => setReportClass(e.target.value)}
                  className="studio-input text-xs font-semibold"
                >
                  {allClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </PrismSelect>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Term</label>
                <PrismSelect
                  value={reportTerm}
                  onChange={(e) => setReportTerm(e.target.value as TermId)}
                  className="studio-input text-xs font-semibold"
                >
                  {TERMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </PrismSelect>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pupil</label>
                <PrismSelect
                  value={reportStudentCode}
                  onChange={(e) => {
                    setReportStudentCode(e.target.value);
                    setReportComment('');
                  }}
                  className="studio-input text-xs font-semibold min-w-[200px]"
                >
                  {reportClassPupils.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.displayName} ({p.code})
                    </option>
                  ))}
                </PrismSelect>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadTermReportPdf}
              disabled={!reportStudent}
              className="studio-btn-primary text-xs px-4 py-2.5"
            >
              <Printer className="h-4 w-4" />
              Download White Summary PDF
            </button>
          </div>

          {reportStudent && reportSummaryData && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-3.5">
                  <div className="text-xs font-bold uppercase text-strand-systems-deep">
                    Practical Term Mark
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-slate-950">
                    {reportSummaryData.termMark.mark !== null
                      ? `${reportSummaryData.termMark.mark} / 25`
                      : 'Pending'}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <div className="text-xs font-bold uppercase text-emerald-800">
                    Mastered Objectives
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-slate-950">
                    {reportSummaryData.awards.stats.greenCount} Green
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                  <div className="text-xs font-bold uppercase text-amber-800">
                    Classroom Points
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-slate-950">
                    {reportSummaryData.awards.stats.classroomPoints} pts
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-xs font-bold uppercase text-slate-600">
                    Computing Rank
                  </div>
                  <div className="mt-1 text-sm font-extrabold text-slate-950 truncate">
                    Lv {reportSummaryData.awards.rank.level} · {reportSummaryData.awards.rank.title}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Short Teacher Comment (included on the white PDF report)
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={reportComment}
                  onChange={(e) => setReportComment(e.target.value)}
                  placeholder={`Write an encouraging note for ${reportStudent.displayName} and their parents (leave blank for an automatic positive Computing comment)...`}
                  className="studio-input w-full text-sm"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================== SUB-TAB 4: PRINTABLE LOGIN CARDS PDF ======================== */}
      {subTab === 'login-cards' && (
        <div className="studio-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Class
                </label>
                <PrismSelect
                  value={cardsClass}
                  onChange={(e) => setCardsClass(e.target.value)}
                  className="studio-input text-xs font-semibold"
                >
                  {allClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </PrismSelect>
              </div>
              <div className="pt-5 text-xs font-semibold text-slate-600">
                {cardsStudents.length} printable cut-out cards (8 per pure-white A4 page)
              </div>
            </div>

            <button
              type="button"
              disabled={cardsStudents.length === 0}
              onClick={() => {
                void import('../../utils/adminPdfExports').then(({ exportClassLoginCardsPdf }) => {
                  exportClassLoginCardsPdf({
                    schoolName: teacherProfile.schoolName,
                    teacherName: teacherProfile.displayName,
                    className: cardsClass,
                    students: cardsStudents,
                  });
                  flashNotice(`Downloaded white Login Cards PDF for Class ${cardsClass}.`);
                });
              }}
              className="studio-btn-primary text-xs px-4 py-2.5"
            >
              <Printer className="h-4 w-4" />
              Download Login Cards PDF
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cardsStudents.slice(0, 12).map((s) => (
              <div
                key={s.code}
                className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-bold uppercase text-strand-systems-deep">
                  <span>{teacherProfile.schoolName.split(' ')[0]} Computing</span>
                  <span>Class {s.className}</span>
                </div>
                <div className="font-display text-sm font-extrabold text-slate-950 truncate">
                  {s.displayName}
                </div>
                <div className="rounded-lg border border-blue-200 bg-strand-systems-tint/70 py-1.5 text-center font-mono text-base font-extrabold text-strand-systems-deep">
                  {s.code}
                </div>
              </div>
            ))}
          </div>
          {cardsStudents.length > 12 && (
            <p className="text-xs text-slate-500">
              Showing preview of first 12 cards. All {cardsStudents.length} pupils are included in the downloaded PDF.
            </p>
          )}
        </div>
      )}

      {/* ======================== SUB-TAB 5: LESSON REFLECTION & LAB ISSUES LOG ======================== */}
      {subTab === 'reflections' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* New Reflection Form */}
          <div className="lg:col-span-5 studio-card p-5 space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-strand-systems-deep" />
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Log Teaching Reflection or Lab Issue
              </h2>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <PrismSelect
                  value={refClass}
                  onChange={(e) => setRefClass(e.target.value)}
                  className="studio-input w-full text-xs font-semibold"
                >
                  {allClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </PrismSelect>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lesson</label>
                <PrismSelect
                  value={refLessonId}
                  onChange={(e) => setRefLessonId(e.target.value)}
                  className="studio-input w-full text-xs font-semibold"
                >
                  {refLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      L{l.lessonNumber}: {l.title}
                    </option>
                  ))}
                </PrismSelect>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Private Teaching Reflection / Review Next Week
                </label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={refNote}
                  onChange={(e) => setRefNote(e.target.value)}
                  placeholder="e.g. Year 5B struggled with repeat loops — start next week with a 3-min visual recap."
                  className="studio-input w-full text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Optional Lab / PC Hardware Issue
                </label>
                <input aria-label="PC #14 mouse right-click faulty"
                  type="text"
                  maxLength={200}
                  value={refLabIssue}
                  onChange={(e) => setRefLabIssue(e.target.value)}
                  placeholder="e.g. PC #14 mouse right-click faulty"
                  className="studio-input w-full text-xs"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveReflection}
                disabled={!refNote.trim() && !refLabIssue.trim()}
                className="studio-btn-primary w-full justify-center text-xs py-2.5 disabled:opacity-40"
              >
                Save Private Note
              </button>
            </div>
          </div>

          {/* Saved Reflections & Hardware Log */}
          <div className="lg:col-span-7 studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Saved Notes &amp; Lab Issues ({savedReflections.length})
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyOpenIssues}
                  onChange={(e) => setOnlyOpenIssues(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-strand-systems-deep"
                />
                <span>Open PC/Lab issues only</span>
              </label>
            </div>

            {savedReflections.length === 0 ? (
              <div className="house-placeholder-empty p-8 text-center text-xs font-medium text-ink-secondary">
                No reflection notes logged yet. Record quick post-lesson reminders or PC issues on the left.
              </div>
            ) : (
              <div className="space-y-3">
                {savedReflections.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-strand-systems-deep">
                        Class {item.className} · {item.lessonTitle}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">
                          {new Date(item.updatedAt).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => dataService.deleteLessonReflection(item.id)}
                          className="text-slate-400 hover:text-strand-media"
                          title="Delete note"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-800">{item.note}</p>

                    {item.labIssue && (
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          item.labIssueResolved
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                            : 'border-amber-300 bg-amber-50 text-amber-950'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Wrench className="h-3.5 w-3.5 shrink-0" />
                          <span className={item.labIssueResolved ? 'line-through' : ''}>
                            {item.labIssue}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => dataService.toggleLabIssueResolved(item.id)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-100"
                        >
                          {item.labIssueResolved ? 'Re-open' : 'Mark Fixed ✓'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================== SUB-TAB 6: ATTENDANCE & CATCH-UP TRACKER ======================== */}
      {subTab === 'catch-up' && (
        <div className="studio-card overflow-hidden">
          <div className="border-b border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Absence &amp; Catch-Up Tracker
              </h2>
              <p className="text-xs text-slate-600">
                Automatically lists pupils marked absent on the Live AfL Grid and lets you send a 1-click Home Learning Pack catch-up reminder.
              </p>
            </div>
            <PrismSelect
              aria-label="Filter catch-up list by class"
              value={catchUpClass}
              onChange={(e) => setCatchUpClass(e.target.value)}
              className="studio-input text-xs font-semibold"
            >
              <option value="All">All Classes</option>
              {allClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Class {cls}
                </option>
              ))}
            </PrismSelect>
          </div>

          {catchUpItems.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Award className="h-8 w-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-slate-900">No pending absences to catch up!</p>
              <p className="text-xs text-slate-500">
                Whenever you mark a pupil as Absent on the Live AfL Grid, they will appear here automatically with a 1-click catch-up pack button.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Pupil</th>
                    <th className="px-4 py-3">Missed Lesson</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {catchUpItems.map((item) => (
                    <tr key={item.key} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-950 whitespace-nowrap">
                        {item.student.displayName}{' '}
                        <span className="font-normal text-slate-500">
                          ({item.student.className})
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{item.lessonTitle}</div>
                        <div className="text-xs text-slate-500">{item.unitTitle}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {item.caughtUp ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Caught Up
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 font-bold text-amber-900">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Needs Catch-Up
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSendCatchUpPack(item)}
                          className="studio-btn-secondary text-xs px-3 py-1.5"
                        >
                          <Send className="h-3.5 w-3.5 text-strand-systems-deep" />
                          {sentCatchUpKey === item.key ? 'Sent!' : 'Send Catch-Up Pack'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ======================== SUB-TAB 7: 25-PC LAB SEATING PLANS (ALL CLASSES) ======================== */}
      {subTab === 'seating' && <LabSeatingPlanPanel />}
    </div>
  );
}
