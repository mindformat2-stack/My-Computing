import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Diamond,
  FileText,
  Gift,
  Hand,
  HeartHandshake,
  MessageSquare,
  Printer,
  Send,
  Shield,
  Sparkles,
  Star,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { getEffectiveTermContext } from '../../data/academicCalendar';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  BehaviourLevel,
  PracticalRubricLevel,
  RagRating,
  SchoolAchievementCode,
  SchoolEffortCode,
  TeacherAwardKind,
  TermId,
} from '../../types/afl';
import {
  computePupilTermMarkOutOf25,
  computePupilUnitMetrics,
  formatPracticalRubricLabel,
  formatTermMark25,
  generateBritishReportComment,
} from '../../utils/aflHelpers';
import {
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
  SCHOOL_ACHIEVEMENT_SCALE,
  SCHOOL_EFFORT_SCALE,
} from '../../utils/schoolGradingSystem';
import { computePupilAwardsProfile } from '../../utils/awardsAndLabHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import {
  getSchoolHouseMeta,
  normaliseSchoolHouse,
  PUPIL_HOUSE_OPTIONS,
  SCHOOL_HOUSES,
  sanitiseTeacherProfile,
} from '../../utils/profileHelpers';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { PrismSelect } from '../shared/PrismSelect';
import { printPupilComputingYearbook } from '../../utils/yearbookPdfEngine';

type ProfileTabId = 'overview' | 'lessons' | 'communicate' | 'report';

const QUICK_SUPPORT_REPLIES = [
  'I saw your Silent Hand — I am coming over to your PC right now to help!',
  'Great question! Check Step 2 on your Study Card and let us test it together.',
  'I have just pushed a Guided Support Aid to your lesson pack — open it and try Step 1.',
  'Superb effort and persistence today — keep up the brilliant Computing focus!',
];

const BEHAVIOUR_OPTIONS: Array<{
  level: BehaviourLevel;
  label: string;
  defaultCategory: string;
  chipClass: string;
}> = [
  {
    level: 'exemplary',
    label: 'L1 · Exemplary',
    defaultCategory: 'Outstanding Debugging & Lab Leadership',
    chipClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
  {
    level: 'good',
    label: 'L2 · Positive',
    defaultCategory: 'Focused Independent Computing',
    chipClass: 'border-blue-300 bg-blue-50 text-blue-900',
  },
  {
    level: 'reminder',
    label: 'L3 · Gentle Reminder',
    defaultCategory: 'Staying on Task in the Lab',
    chipClass: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  {
    level: 'concern',
    label: 'L4 · Pastoral Note',
    defaultCategory: 'Equipment / Safeguarding Follow-Up',
    chipClass: 'border-red-300 bg-strand-media-tint text-strand-media-deep',
  },
];

const BADGE_OPTIONS: Array<{ kind: TeacherAwardKind; title: string }> = [
  { kind: 'star-of-the-week', title: 'Star of the Week' },
  { kind: 'debugging-hero', title: 'Debugging Hero' },
  { kind: 'coding-buddy', title: 'Coding Buddy' },
  { kind: 'perseverance-star', title: 'Perseverance Star' },
  { kind: 'creative-designer', title: 'Creative Designer' },
  { kind: 'digital-citizen', title: 'Digital Citizen' },
];

function formatDateTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

interface TeacherPupilProfileModalProps {
  open: boolean;
  studentCode: string | null;
  focusLessonId?: string | null;
  initialTab?: ProfileTabId;
  onClose: () => void;
  isAdmin?: boolean;
  assignedClasses?: string[];
}

export function TeacherPupilProfileModal({
  open,
  studentCode,
  focusLessonId,
  initialTab = 'overview',
  onClose,
  isAdmin = true,
  assignedClasses = [],
}: TeacherPupilProfileModalProps) {
  const db = useAfLDatabase();
  useLockBodyScroll(open && Boolean(studentCode));

  const student = useMemo(
    () => (studentCode ? db.students.find((s) => s.code === studentCode) ?? null : null),
    [db.students, studentCode]
  );

  const teacherName = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile).displayName,
    [db.settings.teacherProfile]
  );

  const [activeTab, setActiveTab] = useState<ProfileTabId>(initialTab);
  const [copiedCode, setCopiedCode] = useState(false);
  const [selectedTerm, setSelectedTerm] = useState<TermId>(
    () => getEffectiveTermContext(db.settings.schedule).currentTerm
  );
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Private support flags & note draft
  const [privateNoteDraft, setPrivateNoteDraft] = useState('');
  const [unitNoteDraft, setUnitNoteDraft] = useState('');

  // Communication drafts
  const [replyDraft, setReplyDraft] = useState('');
  const [wwwDraft, setWwwDraft] = useState('');
  const [ebiDraft, setEbiDraft] = useState('');
  const [feedbackLessonId, setFeedbackLessonId] = useState('');
  const [selectedAidId, setSelectedAidId] = useState('');
  const [aidNoteDraft, setAidNoteDraft] = useState('');
  const [behaviourLevel, setBehaviourLevel] = useState<BehaviourLevel>('exemplary');
  const [behaviourCategory, setBehaviourCategory] = useState(BEHAVIOUR_OPTIONS[0].defaultCategory);
  const [behaviourComment, setBehaviourComment] = useState('');
  const [badgeKind, setBadgeKind] = useState<TeacherAwardKind>('debugging-hero');
  const [badgeCitation, setBadgeCitation] = useState('');

  // Report comment draft
  const [reportDraft, setReportDraft] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);

  const flashToast = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => {
      setActionToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  // All units belonging to this student's year group
  const studentUnits = useMemo(() => {
    if (!student) return [];
    return db.units
      .filter((u) => !u.isArchived && u.yearGroup === student.yearGroup)
      .sort((a, b) => a.term.localeCompare(b.term) || (a.unitNumber ?? 0) - (b.unitNumber ?? 0));
  }, [db.units, student]);

  // Active Silent Raised Hands across ALL lessons for this student
  const activeSilentHands = useMemo(() => {
    if (!student) return [];
    const grouped = new Map<
      string,
      {
        lessonId: string;
        lessonTitle: string;
        lessonNumber: number;
        unitId: string;
        unitTitle: string;
        objectives: Array<{
          objectiveId: string;
          objectiveNumber: number;
          text: string;
          rating: RagRating;
          updatedAt: string;
        }>;
      }
    >();

    for (const a of db.assessments) {
      if (a.studentCode !== student.code || !a.needsHelp || a.absent) continue;
      const lesson = db.lessons.find((l) => l.id === a.lessonId);
      const unit = db.units.find((u) => u.id === a.unitId);
      const objIdx = lesson ? lesson.objectives.findIndex((o) => o.id === a.objectiveId) : -1;
      const objText =
        lesson && objIdx >= 0 ? lesson.objectives[objIdx].text : 'Requested teacher support';

      const existing = grouped.get(a.lessonId);
      const entry = {
        objectiveId: a.objectiveId,
        objectiveNumber: objIdx >= 0 ? objIdx + 1 : 1,
        text: objText,
        rating: a.currentRating,
        updatedAt: a.updatedAt,
      };
      if (!existing) {
        grouped.set(a.lessonId, {
          lessonId: a.lessonId,
          lessonTitle: lesson?.title ?? 'Computing Lesson',
          lessonNumber: lesson?.lessonNumber ?? 1,
          unitId: a.unitId,
          unitTitle: unit?.title ?? 'Computing Unit',
          objectives: [entry],
        });
      } else {
        existing.objectives.push(entry);
      }
    }

    return Array.from(grouped.values()).sort((a, b) => {
      if (focusLessonId && a.lessonId === focusLessonId) return -1;
      if (focusLessonId && b.lessonId === focusLessonId) return 1;
      return b.lessonNumber - a.lessonNumber;
    });
  }, [db.assessments, db.lessons, db.units, student, focusLessonId]);

  // Initialise defaults when modal opens or student changes
  useEffect(() => {
    if (!open || !student) return;
    setActiveTab(initialTab);
    const canViewPrivateNote =
      isAdmin || assignedClasses.length === 0 || assignedClasses.includes(student.className);
    setPrivateNoteDraft(canViewPrivateNote ? (student.supportFlags?.privateNote ?? '') : '');
    setCopiedCode(false);
    setCopiedReport(false);

    const focusedLesson = focusLessonId
      ? db.lessons.find((l) => l.id === focusLessonId)
      : null;
    const classState = db.classStates.find((c) => c.className === student.className);
    const activeLesson =
      focusedLesson ??
      (classState ? db.lessons.find((l) => l.id === classState.activeLessonId) : null);
    const activeUnit = activeLesson
      ? db.units.find((u) => u.id === activeLesson.unitId)
      : studentUnits[0];

    if (activeUnit) {
      setSelectedUnitId(activeUnit.id);
      if (
        activeUnit.term === 'Term 1' ||
        activeUnit.term === 'Term 2' ||
        activeUnit.term === 'Term 3'
      ) {
        setSelectedTerm(activeUnit.term);
      }
    } else if (studentUnits[0]) {
      setSelectedUnitId(studentUnits[0].id);
    }
    if (activeLesson) {
      setFeedbackLessonId(activeLesson.id);
    }
  }, [open, student?.code, focusLessonId, initialTab]);

  // Keep unit note draft synced to selectedUnitId
  useEffect(() => {
    if (!student || !selectedUnitId) return;
    const existing = db.teacherNotes.find(
      (n) => n.studentCode === student.code && n.unitId === selectedUnitId
    );
    setUnitNoteDraft(existing?.note ?? '');
  }, [student?.code, selectedUnitId, db.teacherNotes]);

  // Mark messages read when viewing Communicate tab
  useEffect(() => {
    if (open && student && activeTab === 'communicate') {
      dataService.markThreadReadByTeacher(student.code);
      window.setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  }, [open, student?.code, activeTab]);

  const selectedUnit = useMemo(
    () => studentUnits.find((u) => u.id === selectedUnitId) ?? studentUnits[0] ?? null,
    [studentUnits, selectedUnitId]
  );

  const selectedUnitLessons = useMemo(() => {
    if (!selectedUnit) return [];
    return db.lessons
      .filter((l) => l.unitId === selectedUnit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [db.lessons, selectedUnit]);

  const feedbackLesson = useMemo(() => {
    if (feedbackLessonId) {
      const found = db.lessons.find((l) => l.id === feedbackLessonId);
      if (found) return found;
    }
    return selectedUnitLessons[0] ?? null;
  }, [db.lessons, feedbackLessonId, selectedUnitLessons]);

  const availableAidCards = useMemo(
    () => feedbackLesson?.teachingAids?.assignableCards ?? [],
    [feedbackLesson]
  );

  useEffect(() => {
    if (availableAidCards.length > 0 && !availableAidCards.some((c) => c.id === selectedAidId)) {
      setSelectedAidId(availableAidCards[0].id);
    }
  }, [availableAidCards, selectedAidId]);

  // Aggregate metrics across all assessments for this student
  const overallMetrics = useMemo(() => {
    if (!student) {
      return {
        green: 0,
        amber: 0,
        red: 0,
        totalRatings: 0,
        greenPct: 0,
        verifiedGreen: 0,
        avgScorePct: null as number | null,
        absentLessonsCount: 0,
        redOrAmberItems: [] as Array<{
          assessmentId: string;
          objectiveId: string;
          objectiveText: string;
          lessonId: string;
          lessonTitle: string;
          lessonNumber: number;
          unitId: string;
          unitTitle: string;
          rating: RagRating;
          needsHelp: boolean;
        }>,
      };
    }

    const mine = db.assessments.filter((a) => a.studentCode === student.code);
    const nonAbsent = mine.filter((a) => !a.absent);
    const absentLessons = new Set(mine.filter((a) => a.absent).map((a) => a.lessonId));

    let green = 0;
    let amber = 0;
    let red = 0;
    let verifiedGreen = 0;
    const redOrAmberItems: Array<{
      assessmentId: string;
      objectiveId: string;
      objectiveText: string;
      lessonId: string;
      lessonTitle: string;
      lessonNumber: number;
      unitId: string;
      unitTitle: string;
      rating: RagRating;
      needsHelp: boolean;
    }> = [];

    for (const a of nonAbsent) {
      if (a.currentRating === 'green') green += 1;
      else if (a.currentRating === 'amber') amber += 1;
      else if (a.currentRating === 'red') red += 1;
      if (a.verifiedGreen) verifiedGreen += 1;

      if (a.currentRating === 'red' || a.currentRating === 'amber') {
        const lesson = db.lessons.find((l) => l.id === a.lessonId);
        const unit = db.units.find((u) => u.id === a.unitId);
        const obj = lesson?.objectives.find((o) => o.id === a.objectiveId);
        redOrAmberItems.push({
          assessmentId: a.id,
          objectiveId: a.objectiveId,
          objectiveText: obj?.text ?? 'Learning objective',
          lessonId: a.lessonId,
          lessonTitle: lesson?.title ?? 'Lesson',
          lessonNumber: lesson?.lessonNumber ?? 1,
          unitId: a.unitId,
          unitTitle: unit?.title ?? 'Unit',
          rating: a.currentRating,
          needsHelp: a.needsHelp,
        });
      }
    }

    redOrAmberItems.sort((a, b) => {
      if (a.needsHelp !== b.needsHelp) return a.needsHelp ? -1 : 1;
      if (a.rating !== b.rating) return a.rating === 'red' ? -1 : 1;
      return b.lessonNumber - a.lessonNumber;
    });

    const scores = db.gameScores.filter((g) => g.studentCode === student.code);
    const avgScorePct =
      scores.length > 0
        ? Math.round(scores.reduce((sum, s) => sum + s.bestScorePct, 0) / scores.length)
        : null;

    const totalRatings = green + amber + red;
    return {
      green,
      amber,
      red,
      totalRatings,
      greenPct: totalRatings > 0 ? Math.round((green / totalRatings) * 100) : 0,
      verifiedGreen,
      avgScorePct,
      absentLessonsCount: absentLessons.size,
      redOrAmberItems,
    };
  }, [db.assessments, db.gameScores, db.lessons, db.units, student]);

  // Term mark (/25) & generated British English report comment
  const termMarkInfo = useMemo(() => {
    if (!student) {
      return {
        mark: null,
        isOverride: false,
        practicalComponent: null,
        checksComponent: null,
      };
    }
    return computePupilTermMarkOutOf25({
      studentCode: student.code,
      term: selectedTerm,
      units: db.units,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    });
  }, [
    student,
    selectedTerm,
    db.units,
    db.assessments,
    db.gameScores,
    db.teacherNotes,
    db.settings.schedule.termMarkOverrides,
  ]);

  const generatedReportComment = useMemo(() => {
    if (!student || !selectedUnit) return '';
    const metrics = computePupilUnitMetrics(
      student.code,
      selectedUnit.id,
      db.lessons,
      db.assessments,
      db.gameScores
    );
    const note = db.teacherNotes.find(
      (n) => n.studentCode === student.code && n.unitId === selectedUnit.id
    );
    return generateBritishReportComment({
      student,
      unit: selectedUnit,
      unitAvgPct: metrics.unitAvgPct,
      termAvgPct: overallMetrics.avgScorePct,
      ragCounts: metrics.ragCounts,
      verifiedGreenCount: metrics.verifiedGreenCount,
      levelledUpCount: metrics.levelledUpCount,
      exceedingCount: metrics.exceedingCount,
      teacherNote: note,
    });
  }, [
    student,
    selectedUnit,
    db.lessons,
    db.assessments,
    db.gameScores,
    db.teacherNotes,
    overallMetrics.avgScorePct,
  ]);

  useEffect(() => {
    if (generatedReportComment) {
      setReportDraft(generatedReportComment);
    }
  }, [generatedReportComment]);

  // Direct messages, feedback, behaviour records, assigned aids, gamification & badges
  const threadMessages = useMemo(() => {
    if (!student) return [];
    return (db.settings.schedule.directMessages ?? [])
      .filter((m) => m.studentCode === student.code)
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [db.settings.schedule.directMessages, student]);

  const unreadFromStudent = useMemo(
    () => threadMessages.filter((m) => m.sender === 'student' && !m.readByTeacher).length,
    [threadMessages]
  );

  const studentFeedbackHistory = useMemo(() => {
    if (!student) return [];
    return (db.settings.schedule.lessonFeedback ?? []).filter(
      (f) => f.studentCode === student.code
    );
  }, [db.settings.schedule.lessonFeedback, student]);

  const studentBehaviourHistory = useMemo(() => {
    if (!student) return [];
    return (db.settings.schedule.behaviourRecords ?? []).filter(
      (b) => b.studentCode === student.code
    );
  }, [db.settings.schedule.behaviourRecords, student]);

  const studentAssignedAids = useMemo(() => {
    if (!student) return [];
    return db.assignedAids.filter(
      (a) =>
        (a.targetType === 'pupil' && a.targetId === student.code) ||
        (a.targetType === 'class' && a.targetId === student.className)
    );
  }, [db.assignedAids, student]);

  const awardsProfile = useMemo(() => {
    if (!student) return null;
    return computePupilAwardsProfile(db, student);
  }, [student, db]);

  const unlockedBadges = useMemo(
    () => (awardsProfile?.badges ?? []).filter((b) => b.unlocked),
    [awardsProfile]
  );

  const gamification = useMemo(() => {
    if (!student) return null;
    return dataService.getPupilGamification(student.code);
  }, [student, db.settings.schedule.pupilGamification]);

  if (!open || !student) return null;

  const supportFlags = student.supportFlags ?? {};
  const classroomPoints = student.profile?.classroomPoints ?? 0;

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(student.code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleQuickAwardPoints = (points: number, reason: string) => {
    dataService.awardClassroomPoints({
      studentCode: student.code,
      points,
      reason,
      lessonId: feedbackLesson?.id,
      lessonTitle: feedbackLesson?.title,
    });
    magicSoundFx.playSpellMatch(2);
    flashToast(`+${points} point${points === 1 ? '' : 's'} awarded to ${student.displayName}.`);
  };

  const handleResolveSilentHand = (lessonId: string) => {
    dataService.clearPupilSilentHands(student.code, lessonId);
    magicSoundFx.playTap();
    flashToast(`Silent Hand cleared for ${student.displayName}.`);
  };

  const handleSendQuickSupportAid = (lessonId: string) => {
    const lesson = db.lessons.find((l) => l.id === lessonId);
    const aid =
      lesson?.teachingAids?.assignableCards.find((c) => c.category === 'starter-scaffold') ??
      lesson?.teachingAids?.assignableCards[0];
    dataService.assignTeachingAid({
      lessonId,
      aidId: aid?.id ?? `${lessonId}-support`,
      aidTitle: aid?.title ?? `Guided Support Card (${lesson?.title ?? 'Lesson'})`,
      category: aid?.category ?? 'starter-scaffold',
      targetType: 'pupil',
      targetId: student.code,
      className: student.className,
      teacherNote: 'Sent by your teacher to help with your question — follow Step 1 first!',
    });
    magicSoundFx.playTap();
    flashToast(`Support Aid pushed directly to ${student.displayName}'s portal.`);
  };

  const handleToggleSupportFlag = (key: 'send' | 'eal' | 'greaterDepth') => {
    dataService.updateStudentSupportFlags(student.code, {
      ...supportFlags,
      [key]: !supportFlags[key],
      privateNote: privateNoteDraft,
    });
    flashToast('Teacher support flag updated.');
  };

  const handleSavePrivateNote = () => {
    dataService.updateStudentSupportFlags(student.code, {
      ...supportFlags,
      privateNote: privateNoteDraft.trim(),
    });
    flashToast('Private pastoral note saved.');
  };

  const handleSaveUnitNote = () => {
    if (!selectedUnit) return;
    dataService.saveTeacherNote(student.code, selectedUnit.id, unitNoteDraft.trim());
    flashToast(`Teacher note saved for ${selectedUnit.title}.`);
  };

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    if (!replyDraft.trim()) return;
    const sent = dataService.sendTeacherReplyToStudent({
      student,
      body: replyDraft,
      lessonId: feedbackLesson?.id,
      lessonTitle: feedbackLesson?.title,
    });
    if (sent) {
      setReplyDraft('');
      flashToast(`Private message sent to ${student.displayName}.`);
      window.setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  const handleSendFeedback = (e: FormEvent) => {
    e.preventDefault();
    if (!feedbackLesson || (!wwwDraft.trim() && !ebiDraft.trim())) return;
    dataService.saveLessonFeedback({
      student,
      unitId: feedbackLesson.unitId,
      lessonId: feedbackLesson.id,
      lessonTitle: feedbackLesson.title,
      www: wwwDraft,
      ebi: ebiDraft,
      createdBy: teacherName,
    });
    setWwwDraft('');
    setEbiDraft('');
    flashToast(`WWW / EBI lesson feedback delivered to ${student.displayName}.`);
  };

  const handlePushSelectedAid = (e: FormEvent) => {
    e.preventDefault();
    if (!feedbackLesson) return;
    const card = availableAidCards.find((c) => c.id === selectedAidId) ?? availableAidCards[0];
    dataService.assignTeachingAid({
      lessonId: feedbackLesson.id,
      aidId: card?.id ?? `${feedbackLesson.id}-custom-aid`,
      aidTitle: card?.title ?? `Support Pack — ${feedbackLesson.title}`,
      category: card?.category ?? 'starter-scaffold',
      targetType: 'pupil',
      targetId: student.code,
      className: student.className,
      teacherNote:
        aidNoteDraft.trim() || 'Use this step-by-step Computing support card during your task.',
    });
    setAidNoteDraft('');
    flashToast(`Teaching aid assigned to ${student.displayName}.`);
  };

  const handleLogBehaviour = (e: FormEvent) => {
    e.preventDefault();
    dataService.recordBehaviourEntry({
      student,
      level: behaviourLevel,
      category: behaviourCategory,
      comment: behaviourComment,
      lessonId: feedbackLesson?.id,
      lessonTitle: feedbackLesson?.title,
      recordedBy: teacherName,
    });
    setBehaviourComment('');
    flashToast('Behaviour record logged.');
  };

  const handleAwardBadge = (e: FormEvent) => {
    e.preventDefault();
    const chosen = BADGE_OPTIONS.find((b) => b.kind === badgeKind) ?? BADGE_OPTIONS[0];
    dataService.awardTeacherBadge({
      studentCode: student.code,
      className: student.className,
      yearGroup: student.yearGroup,
      kind: chosen.kind,
      title: chosen.title,
      citation:
        badgeCitation.trim() ||
        `Awarded for brilliant Computing attitude and progress in ${selectedUnit?.title ?? 'Computing'}.`,
      awardedBy: teacherName,
    });
    setBadgeCitation('');
    magicSoundFx.playSpellMatch(3);
    flashToast(`${chosen.title} badge awarded to ${student.displayName}!`);
  };

  const handlePrintPupilDossier = () => {
    const earnedBadgesList = unlockedBadges.map((b) => b.title);
    const reflections = db.assessments
      .filter((a) => a.studentCode === student.code && a.reflection && a.reflection.trim())
      .slice(0, 6);

    const html = `
      <div style="font-family: 'Plus Jakarta Sans', system-ui, sans-serif; color: #0f172a; padding: 24px; max-width: 820px; margin: 0 auto;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom: 3px solid #2554D4; padding-bottom: 14px; margin-bottom: 18px;">
          <div>
            <div style="font-size:11px; font-weight:700; color:#2554D4; text-transform:uppercase; letter-spacing:0.06em;">
              ${escapePrintHtml(SCHOOL_INFO.schoolName)} · ${escapePrintHtml(SCHOOL_INFO.subject)}
            </div>
            <h1 style="margin:4px 0 2px; font-size:24px; font-weight:800;">
              Pupil Computing Progress Dossier — ${escapePrintHtml(student.displayName)}
            </h1>
            <div style="font-size:12px; color:#475569;">
              Class ${escapePrintHtml(student.className)} · ${escapePrintHtml(student.yearGroup)} · Code: ${escapePrintHtml(student.code)} · ${escapePrintHtml(selectedTerm)}
            </div>
          </div>
          <div style="text-align:right; font-size:12px; color:#475569;">
            <div><strong>Teacher:</strong> ${escapePrintHtml(teacherName)}</div>
            <div><strong>Date:</strong> ${escapePrintHtml(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}</div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:10px; margin-bottom:18px;">
          <div style="border:1px solid #cbd5e1; border-radius:10px; padding:10px;">
            <div style="font-size:11px; color:#64748b;">Green Mastery</div>
            <div style="font-size:20px; font-weight:800; color:#0F8B6D;">${overallMetrics.greenPct}%</div>
            <div style="font-size:11px; color:#64748b;">${overallMetrics.green}G · ${overallMetrics.amber}A · ${overallMetrics.red}R</div>
          </div>
          <div style="border:1px solid #cbd5e1; border-radius:10px; padding:10px;">
            <div style="font-size:11px; color:#64748b;">Verified Gold Rings</div>
            <div style="font-size:20px; font-weight:800; color:#B45309;">${overallMetrics.verifiedGreen}</div>
            <div style="font-size:11px; color:#64748b;">Mastery verified</div>
          </div>
          <div style="border:1px solid #cbd5e1; border-radius:10px; padding:10px;">
            <div style="font-size:11px; color:#64748b;">Avg Practical Quiz</div>
            <div style="font-size:20px; font-weight:800; color:#1e293b;">${overallMetrics.avgScorePct !== null ? `${overallMetrics.avgScorePct}%` : '—'}</div>
            <div style="font-size:11px; color:#64748b;">${classroomPoints} lab points</div>
          </div>
          <div style="border:1px solid #cbd5e1; border-radius:10px; padding:10px;">
            <div style="font-size:11px; color:#64748b;">${escapePrintHtml(selectedTerm)} Mark</div>
            <div style="font-size:20px; font-weight:800; color:#2554D4;">${escapePrintHtml(formatTermMark25(termMarkInfo.mark))}</div>
            <div style="font-size:11px; color:#64748b;">Practical continuous AfL</div>
          </div>
        </div>

        <div style="border:1px solid #cbd5e1; border-radius:12px; padding:14px; margin-bottom:16px; background:#f8fafc;">
          <div style="font-size:12px; font-weight:800; color:#1e293b; margin-bottom:6px;">
            Termly Report Comment (${escapePrintHtml(selectedUnit?.title ?? selectedTerm)})
          </div>
          <p style="margin:0; font-size:13px; line-height:1.65; color:#1e293b;">
            ${escapePrintHtml(reportDraft || generatedReportComment || 'Continuing to develop Computing skills with steady practical engagement.')}
          </p>
        </div>

        ${
          earnedBadgesList.length > 0
            ? `<div style="margin-bottom:16px;">
                 <div style="font-size:12px; font-weight:800; margin-bottom:6px;">Computing Badges Earned (${earnedBadgesList.length})</div>
                 <div style="font-size:12px; color:#334155;">${escapePrintHtml(earnedBadgesList.join(' · '))}</div>
               </div>`
            : ''
        }

        ${
          reflections.length > 0
            ? `<div style="margin-bottom:16px;">
                 <div style="font-size:12px; font-weight:800; margin-bottom:6px;">Pupil Exit Reflections</div>
                 <ul style="margin:0; padding-left:18px; font-size:12px; color:#334155; line-height:1.5;">
                   ${reflections
                     .map((r) => `<li>“${escapePrintHtml(r.reflection)}”</li>`)
                     .join('')}
                 </ul>
               </div>`
            : ''
        }
      </div>
    `;
    printHtmlDocument({
      title: `Pupil Dossier — ${student.displayName}`,
      bodyHtml: html,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Teacher Pupil Profile for ${student.displayName}`}
    >
      <div
        className="studio-card flex h-[94dvh] sm:h-[90vh] max-h-[880px] w-full max-w-6xl flex-col overflow-hidden bg-white"
        role="presentation" onClick={(e) => e.stopPropagation()}
      >
        {/* ======================== TOP HEADER ======================== */}
        <header className="shrink-0 border-b border-slate-200 bg-slate-50/90 px-4 sm:px-6 py-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <ProfileAvatar
                name={student.displayName}
                avatarDataUrl={student.profile?.avatarDataUrl}
                avatarPresetId={student.profile?.avatarPresetId}
                size="lg"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg sm:text-2xl font-extrabold text-slate-950 truncate">
                    {student.displayName}
                  </h2>
                  {activeSilentHands.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-strand-media px-2.5 py-0.5 text-xs font-bold text-white">
                      <Hand className="h-3.5 w-3.5" />
                      Silent Hand Raised ({activeSilentHands.length})
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 tabular-nums">
                  <span className="font-semibold text-slate-800">Class {student.className}</span>
                  <span aria-hidden="true">·</span>
                  <span>{student.yearGroup}</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 font-mono font-bold text-strand-systems hover:underline"
                    title="Copy pupil login code"
                  >
                    {student.code}
                    {copiedCode ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                  {student.profile?.houseTeam && (() => {
                    const hm = getSchoolHouseMeta(student.profile.houseTeam);
                    return (
                      <>
                        <span aria-hidden="true">·</span>
                        {hm ? (
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-display text-xs font-black uppercase tracking-wide ${hm.badgeCls}`}
                          >
                            {hm.name} ({hm.colourName})
                          </span>
                        ) : (
                          <span>House {student.profile.houseTeam}</span>
                        )}
                      </>
                    );
                  })()}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-amber-800">
                    {classroomPoints} Lab Pts
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleQuickAwardPoints(1, 'Great Computing focus')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100 transition-colors whitespace-nowrap"
              >
                <Star className="h-3.5 w-3.5 text-amber-600" />
                +1 Point
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('communicate');
                  window.setTimeout(() => chatInputRef.current?.focus(), 80);
                }}
                className="studio-btn-secondary text-xs px-3 py-2 whitespace-nowrap"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Message
                {unreadFromStudent > 0 && (
                  <span className="rounded-md bg-strand-systems px-1.5 py-0.5 font-mono text-xs font-bold text-white">
                    {unreadFromStudent}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={handlePrintPupilDossier}
                className="studio-btn-primary text-xs px-3 py-2 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Dossier
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close pupil profile"
                className="studio-btn-secondary p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Inline Toast Feedback */}
          {actionToast && (
            <div
              role="status"
              className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900"
            >
              {actionToast}
            </div>
          )}

          {/* ======================== ACTIVE SILENT HAND PRIORITY BANNER ======================== */}
          {activeSilentHands.length > 0 && (
            <div className="mt-3.5 rounded-xl border-2 border-red-400 bg-strand-media-tint/90 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-strand-media-deep">
                  <Hand className="h-4 w-4 text-strand-media shrink-0" />
                  <span>
                    Active Silent Hand — Exactly What {student.displayName} Needs Help With
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {activeSilentHands.map((hand) => (
                  <div
                    key={hand.lessonId}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-red-200 bg-white px-3.5 py-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs font-bold text-strand-media-deep">
                        {hand.unitTitle} · Lesson {hand.lessonNumber}: {hand.lessonTitle}
                      </div>
                      <ul className="space-y-1">
                        {hand.objectives.map((obj) => (
                          <li key={obj.objectiveId} className="text-sm font-semibold text-slate-900">
                            <span className="font-mono text-xs font-bold text-strand-media-deep mr-1.5">
                              Obj {obj.objectiveNumber}:
                            </span>
                            {obj.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSendQuickSupportAid(hand.lessonId)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100 whitespace-nowrap"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        Send Help Aid
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyDraft(
                            `Hi ${student.firstName || student.displayName}, I saw your Silent Hand on Lesson ${hand.lessonNumber} (${hand.lessonTitle}) — I am coming to help you now!`
                          );
                          setActiveTab('communicate');
                          window.setTimeout(() => chatInputRef.current?.focus(), 80);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-strand-systems-tint px-3 py-1.5 text-xs font-bold text-strand-systems-deep hover:bg-strand-systems-tint whitespace-nowrap"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Reply Now
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveSilentHand(hand.lessonId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Mark Helped
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ======================== WORKSPACE NAVIGATION TABS ======================== */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'overview', label: 'Overview & Tracking', icon: TrendingUp },
                { id: 'lessons', label: 'Lessons & Assessment', icon: ClipboardList },
                {
                  id: 'communicate',
                  label: `Communicate & Support${unreadFromStudent > 0 ? ` (${unreadFromStudent})` : ''}`,
                  icon: MessageSquare,
                },
                { id: 'report', label: 'Reports & Pupil Info', icon: FileText },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-strand-systems text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* ======================== SCROLLABLE BODY ======================== */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6">
          {/* ---------------- TAB 1: OVERVIEW & TRACKING ---------------- */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 tabular-nums">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-semibold text-slate-500">Overall RAG Mastery</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-extrabold text-emerald-700">
                      {overallMetrics.greenPct}%
                    </span>
                    <span className="font-mono text-xs text-slate-600">
                      {overallMetrics.green}G · {overallMetrics.amber}A · {overallMetrics.red}R
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-semibold text-slate-500">Verified Gold Rings</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-extrabold text-amber-700">
                      {overallMetrics.verifiedGreen}
                    </span>
                    <span className="text-xs text-slate-500">
                      {awardsProfile?.unlockedBadgeCount ?? 0} badges earned
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-semibold text-slate-500">Avg Quiz / Activity</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-extrabold text-slate-900">
                      {overallMetrics.avgScorePct !== null
                        ? `${overallMetrics.avgScorePct}%`
                        : '—'}
                    </span>
                    <span className="text-xs text-slate-500">
                      {overallMetrics.absentLessonsCount} absent
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-strand-systems-deep">
                      {selectedTerm} Mark
                    </span>
                    <PrismSelect
                      value={selectedTerm}
                      onChange={(e) => setSelectedTerm(e.target.value as TermId)}
                      aria-label="Select term for mark"
                      className="rounded-md border border-blue-200 bg-white px-1.5 py-0.5 text-xs font-bold text-strand-systems-deep"
                    >
                      <option value="Term 1">Term 1</option>
                      <option value="Term 2">Term 2</option>
                      <option value="Term 3">Term 3</option>
                    </PrismSelect>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <input aria-label="—"
                      type="number"
                      min={0}
                      max={25}
                      step={0.5}
                      value={termMarkInfo.mark !== null ? termMarkInfo.mark : ''}
                      placeholder="—"
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (raw === '') {
                          dataService.savePupilTermMark(student.code, selectedTerm, null);
                          return;
                        }
                        const num = Number(raw);
                        if (!Number.isNaN(num)) {
                          dataService.savePupilTermMark(student.code, selectedTerm, num);
                        }
                      }}
                      className="w-16 rounded-lg border border-blue-300 bg-white px-2 py-1 font-mono text-base font-extrabold text-strand-systems-deep"
                    />
                    <span className="font-mono text-sm font-bold text-strand-systems-deep">/ 25</span>
                  </div>
                  {(() => {
                    const ach = resolvePupilTermAchievement({
                      db,
                      studentCode: student.code,
                      term: selectedTerm,
                    });
                    const eff = resolvePupilTermEffort({
                      db,
                      studentCode: student.code,
                      term: selectedTerm,
                    });
                    return (
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        <PrismSelect
                          aria-label={`Achievement grade for ${student.displayName}`}
                          value={ach.code === 'Unassessed' ? '' : ach.code}
                          onChange={(e) => {
                            const val = e.target.value;
                            dataService.savePupilTermAchievement(
                              student.code,
                              selectedTerm,
                              val ? (val as SchoolAchievementCode) : null
                            );
                          }}
                          className="studio-input py-1 px-1.5 text-xs font-extrabold"
                        >
                          <option value="">Auto ({ach.code})</option>
                          {SCHOOL_ACHIEVEMENT_SCALE.map((g) => (
                            <option key={g.code} value={g.code}>
                              {g.code} · {g.shortLabel}
                            </option>
                          ))}
                        </PrismSelect>
                        <PrismSelect
                          aria-label={`Effort grade for ${student.displayName}`}
                          value={String(eff.code)}
                          onChange={(e) =>
                            dataService.savePupilTermEffort(
                              student.code,
                              selectedTerm,
                              Number(e.target.value) as SchoolEffortCode
                            )
                          }
                          className="studio-input py-1 px-1.5 text-xs font-extrabold"
                        >
                          {SCHOOL_EFFORT_SCALE.map((ef) => (
                            <option key={ef.code} value={String(ef.code)}>
                              Eff {ef.code}: {ef.label}
                            </option>
                          ))}
                        </PrismSelect>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* 2-Column Split: Active Support Needs + Teacher-Only SEND/EAL/Pastoral Flags */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-extrabold text-slate-900">
                      Current Support Needs (Red &amp; Amber Objectives)
                    </h3>
                    <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      {overallMetrics.redOrAmberItems.length} item
                      {overallMetrics.redOrAmberItems.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {overallMetrics.redOrAmberItems.length === 0 ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-5 text-center text-xs font-semibold text-emerald-900">
                      No Red or Amber support objectives right now — {student.displayName} is tracking Green across assessed objectives.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-[290px] overflow-y-auto pr-1">
                      {overallMetrics.redOrAmberItems.slice(0, 12).map((item) => (
                        <div
                          key={item.assessmentId}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                              <span
                                className={
                                  item.rating === 'red' ? 'text-strand-media-deep font-bold' : 'text-amber-700 font-bold'
                                }
                              >
                                {item.rating === 'red' ? 'Red (Need help)' : 'Amber (Getting there)'}
                              </span>
                              <span>·</span>
                              <span className="truncate">
                                {item.unitTitle} · L{item.lessonNumber}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug mt-0.5">
                              {item.objectiveText}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSendQuickSupportAid(item.lessonId)}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-950 hover:bg-amber-100"
                            >
                              Send Aid
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                dataService.saveObjectiveRating({
                                  studentCode: student.code,
                                  className: student.className,
                                  unitId: item.unitId,
                                  lessonId: item.lessonId,
                                  objectiveId: item.objectiveId,
                                  rating: 'green',
                                });
                                flashToast('Objective updated to Green.');
                              }}
                              className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                            >
                              Mark Green
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Teacher-Only Private SEND / EAL / GD & Pastoral Notes */}
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3.5">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                      <Shield className="h-4 w-4 text-strand-systems" />
                      Private Teacher Inclusion &amp; Pastoral Notes
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Strictly teacher-only — never shown on pupil screens.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { key: 'send', label: 'SEND Support' },
                        { key: 'eal', label: 'EAL Learner' },
                        { key: 'greaterDepth', label: 'Greater Depth' },
                      ] as const
                    ).map((flag) => {
                      const active = Boolean(supportFlags[flag.key]);
                      return (
                        <button
                          key={flag.key}
                          type="button"
                          onClick={() => handleToggleSupportFlag(flag.key)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                            active
                              ? 'border-strand-systems-deep bg-strand-systems text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {flag.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      maxLength={400}
                      value={privateNoteDraft}
                      onChange={(e) => setPrivateNoteDraft(e.target.value)}
                      placeholder="Private seating preference, scaffold strategy, or pastoral context..."
                      className="studio-input w-full text-xs resize-none"
                    />
                    <button
                      type="button"
                      onClick={handleSavePrivateNote}
                      className="studio-btn-secondary w-full justify-center text-xs py-2"
                    >
                      Save Private Teacher Note
                    </button>
                  </div>
                </div>
              </div>

              {/* Unit-by-Unit Progress & Practical Rubric Moderation */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-slate-900">
                    Unit-by-Unit Progress &amp; Practical Moderation ({student.yearGroup})
                  </h3>
                  <span className="text-xs text-slate-500">Click any unit to inspect lessons</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 bg-white text-slate-500 font-semibold">
                        <th className="px-4 py-2.5">Unit &amp; Strand</th>
                        <th className="px-3 py-2.5 text-center">Term</th>
                        <th className="px-3 py-2.5 text-center">RAG (G / A / R)</th>
                        <th className="px-3 py-2.5 text-right">Avg Quiz</th>
                        <th className="px-4 py-2.5 text-right">Practical Rubric</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {studentUnits.map((unit) => {
                        const m = computePupilUnitMetrics(
                          student.code,
                          unit.id,
                          db.lessons,
                          db.assessments,
                          db.gameScores
                        );
                        const note = db.teacherNotes.find(
                          (n) => n.studentCode === student.code && n.unitId === unit.id
                        );
                        return (
                          <tr
                            key={unit.id}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="px-4 py-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedUnitId(unit.id);
                                  setActiveTab('lessons');
                                }}
                                className="text-left group"
                              >
                                <div className="font-bold text-slate-900 group-hover:text-strand-systems group-hover:underline">
                                  {unit.title}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {unit.strand ?? 'Computing'} · {unit.softwareTool ?? 'Lab'}
                                </div>
                              </button>
                            </td>
                            <td className="px-3 py-2.5 text-center font-semibold text-slate-600">
                              {unit.term}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono font-bold">
                              <span className="text-emerald-700">{m.ragCounts.green}G</span>
                              <span className="mx-1 text-slate-300">/</span>
                              <span className="text-amber-700">{m.ragCounts.amber}A</span>
                              <span className="mx-1 text-slate-300">/</span>
                              <span className="text-strand-media-deep">{m.ragCounts.red}R</span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                              {m.unitAvgPct !== null ? `${m.unitAvgPct}%` : '—'}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <PrismSelect
                                value={note?.practicalLevel ?? ''}
                                onChange={(e) => {
                                  const val = e.target.value as PracticalRubricLevel | '';
                                  dataService.savePracticalModeration(
                                    student.code,
                                    unit.id,
                                    val || null
                                  );
                                  flashToast(`Practical rubric updated for ${unit.title}.`);
                                }}
                                aria-label={`Practical rubric for ${unit.title}`}
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                              >
                                <option value="">Not moderated</option>
                                <option value="emerging">
                                  {formatPracticalRubricLabel('emerging')}
                                </option>
                                <option value="secure">
                                  {formatPracticalRubricLabel('secure')}
                                </option>
                                <option value="mastery">
                                  {formatPracticalRubricLabel('mastery')}
                                </option>
                              </PrismSelect>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- TAB 2: LESSONS & ASSESSMENT TRACKER ---------------- */}
          {activeTab === 'lessons' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="profile-unit-select" className="text-xs font-bold text-slate-700">
                    Inspect Unit:
                  </label>
                  <PrismSelect
                    id="profile-unit-select"
                    value={selectedUnit?.id ?? ''}
                    onChange={(e) => setSelectedUnitId(e.target.value)}
                    className="studio-input py-1.5 text-xs font-semibold"
                  >
                    {studentUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.term} · {u.title}
                      </option>
                    ))}
                  </PrismSelect>
                </div>

                {selectedUnit && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input aria-label="Unit observation note"
                      type="text"
                      value={unitNoteDraft}
                      onChange={(e) => setUnitNoteDraft(e.target.value)}
                      placeholder="Unit observation note..."
                      className="studio-input py-1.5 text-xs w-56 sm:w-64"
                    />
                    <button
                      type="button"
                      onClick={handleSaveUnitNote}
                      className="studio-btn-secondary text-xs px-3 py-1.5 whitespace-nowrap"
                    >
                      Save Unit Note
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {selectedUnitLessons.map((lesson) => {
                  const lessonAssessments = db.assessments.filter(
                    (a) => a.studentCode === student.code && a.lessonId === lesson.id
                  );
                  const score = db.gameScores.find(
                    (g) => g.studentCode === student.code && g.lessonId === lesson.id
                  );
                  const isAbsent = lessonAssessments.some((a) => a.absent);
                  const reflection = lessonAssessments.find((a) => a.reflection)?.reflection;
                  const hasHand = lessonAssessments.some((a) => a.needsHelp && !a.absent);

                  return (
                    <div
                      key={lesson.id}
                      className={`rounded-2xl border p-4 space-y-3 ${
                        hasHand
                          ? 'border-red-300 bg-strand-media-tint/30'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-extrabold text-slate-950">
                              Lesson {lesson.lessonNumber}: {lesson.title}
                            </span>
                            {hasHand && (
                              <span className="rounded-md bg-strand-media px-2 py-0.5 text-xs font-bold text-white">
                                Silent Hand Active
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                            <span>
                              Quiz Best:{' '}
                              <strong className="text-slate-800">
                                {score ? `${score.bestScorePct}%` : '—'}
                              </strong>
                            </span>
                            {score && (
                              <>
                                <span>·</span>
                                <span>First: {score.firstScorePct}%</span>
                                <span>·</span>
                                <span>{score.attempts} attempt(s)</span>
                              </>
                            )}
                            {score?.exceedingComplete && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-strand-systems-deep">
                                  <Diamond className="h-3 w-3" />
                                  Exceeding Complete
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {hasHand && (
                            <button
                              type="button"
                              onClick={() => handleResolveSilentHand(lesson.id)}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-800"
                            >
                              Clear Hand
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              dataService.togglePupilLessonAbsent({
                                studentCode: student.code,
                                className: student.className,
                                unitId: lesson.unitId,
                                lesson,
                                absent: !isAbsent,
                              });
                              flashToast(
                                !isAbsent
                                  ? `Marked absent for Lesson ${lesson.lessonNumber}.`
                                  : `Cleared absence for Lesson ${lesson.lessonNumber}.`
                              );
                            }}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                              isAbsent
                                ? 'border-amber-500 bg-amber-100 text-amber-950'
                                : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {isAbsent ? 'Marked Absent' : 'Mark Absent'}
                          </button>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {lesson.objectives.map((obj, idx) => {
                          const rec = lessonAssessments.find((a) => a.objectiveId === obj.id);
                          return (
                            <div
                              key={obj.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                            >
                              <div className="min-w-0 flex-1 text-xs sm:text-sm text-slate-800">
                                <span className="font-mono text-xs font-bold text-slate-400 mr-1.5">
                                  0{idx + 1}
                                </span>
                                {obj.text}
                                {rec?.verifiedGreen && (
                                  <span className="ml-2 font-semibold text-xs text-amber-700">
                                    · Verified Gold Ring
                                  </span>
                                )}
                              </div>
                              <div className="inline-flex items-center gap-1 shrink-0">
                                {(['red', 'amber', 'green'] as RagRating[]).map((r) => {
                                  const active = !isAbsent && rec?.currentRating === r;
                                  return (
                                    <button
                                      key={r}
                                      type="button"
                                      onClick={() =>
                                        dataService.saveObjectiveRating({
                                          studentCode: student.code,
                                          className: student.className,
                                          unitId: lesson.unitId,
                                          lessonId: lesson.id,
                                          objectiveId: obj.id,
                                          rating: r,
                                        })
                                      }
                                      className={`h-7 w-7 rounded-lg border text-xs font-extrabold transition-colors ${
                                        active
                                          ? r === 'green'
                                            ? 'border-emerald-700 bg-emerald-600 text-white'
                                            : r === 'amber'
                                              ? 'border-amber-600 bg-amber-400 text-slate-950'
                                              : 'border-strand-media-deep bg-strand-media text-white'
                                          : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-400'
                                      }`}
                                      title={`Set ${r.toUpperCase()} rating`}
                                    >
                                      {r === 'green' ? 'G' : r === 'amber' ? 'A' : 'R'}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {reflection && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
                          <strong className="text-slate-900">Pupil Exit Reflection:</strong> “
                          {reflection}”
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------------- TAB 3: COMMUNICATE, SUPPORT, PRAISE & BEHAVIOUR ---------------- */}
          {activeTab === 'communicate' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left Column: Direct 1-to-1 Messaging Thread */}
              <div className="lg:col-span-6 flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden min-h-[440px] max-h-[620px]">
                <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-strand-systems" />
                    <h3 className="font-display text-sm font-extrabold text-slate-900">
                      Private Messages with {student.displayName}
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-slate-500">
                    {threadMessages.length} msg{threadMessages.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto bg-slate-50/60 p-4 space-y-2.5">
                  {threadMessages.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500">
                      No messages yet. Send an encouraging note or answer a Silent Hand question below.
                    </div>
                  ) : (
                    threadMessages.map((msg) => {
                      const isTeacher = msg.sender === 'teacher';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isTeacher ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                              isTeacher
                                ? 'bg-strand-systems text-white rounded-br-sm'
                                : 'border border-slate-200 bg-white text-slate-900 rounded-bl-sm'
                            }`}
                          >
                            <div className="text-xs font-bold opacity-80 mb-0.5">
                              {isTeacher ? 'You' : msg.studentName}
                              {msg.lessonTitle ? ` · ${msg.lessonTitle}` : ''}
                            </div>
                            <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                          </div>
                          <span className="mt-1 px-1 text-xs text-slate-400">
                            {formatDateTime(msg.createdAt)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="border-t border-slate-200 bg-white p-3 space-y-2">
                  <PrismSelect
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setReplyDraft(e.target.value);
                    }}
                    aria-label="Insert quick reply"
                    className="studio-input w-full py-1.5 text-xs text-slate-700"
                  >
                    <option value="">Insert quick teacher reply…</option>
                    {QUICK_SUPPORT_REPLIES.map((qr) => (
                      <option key={qr} value={qr}>
                        {qr}
                      </option>
                    ))}
                  </PrismSelect>
                  <form onSubmit={handleSendMessage} className="flex items-end gap-2">
                    <textarea
                      ref={chatInputRef}
                      rows={2}
                      maxLength={400}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={`Write a private message to ${student.displayName}…`}
                      className="studio-input flex-1 py-2 text-xs sm:text-sm resize-none"
                    />
                    <button
                      type="submit"
                      disabled={!replyDraft.trim()}
                      className="studio-btn-primary text-xs px-3.5 py-2.5 disabled:opacity-45 shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </form>
                </div>
              </div>

              {/* Right Column: Support Aid Pusher, WWW/EBI Feedback, Badges & Behaviour */}
              <div className="lg:col-span-6 space-y-4">
                {/* Push Teaching Aid Directly to Pupil */}
                <form
                  onSubmit={handlePushSelectedAid}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                    <Gift className="h-4 w-4 text-amber-600" />
                    Push Guided Support Aid Directly to {student.displayName}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <PrismSelect
                      value={feedbackLesson?.id ?? ''}
                      onChange={(e) => setFeedbackLessonId(e.target.value)}
                      className="studio-input py-1.5 text-xs"
                    >
                      {selectedUnitLessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          L{l.lessonNumber}: {l.title}
                        </option>
                      ))}
                    </PrismSelect>
                    <PrismSelect
                      value={selectedAidId}
                      onChange={(e) => setSelectedAidId(e.target.value)}
                      className="studio-input py-1.5 text-xs"
                    >
                      {availableAidCards.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </PrismSelect>
                  </div>
                  <div className="flex items-center gap-2">
                    <input aria-label="Optional teacher tip for this pupil"
                      type="text"
                      value={aidNoteDraft}
                      onChange={(e) => setAidNoteDraft(e.target.value)}
                      placeholder="Optional teacher tip for this pupil…"
                      className="studio-input flex-1 py-1.5 text-xs"
                    />
                    <button type="submit" className="studio-btn-primary text-xs px-3.5 py-2 whitespace-nowrap">
                      Push Aid
                    </button>
                  </div>
                  {studentAssignedAids.length > 0 && (
                    <div className="text-xs text-slate-500">
                      Active aids assigned: {studentAssignedAids.length} (
                      {studentAssignedAids.filter((a) => a.openedByPupil).length} opened by pupil)
                    </div>
                  )}
                </form>

                {/* Structured WWW / EBI Lesson Feedback */}
                <form
                  onSubmit={handleSendFeedback}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                    <BookOpen className="h-4 w-4 text-emerald-700" />
                    Send WWW / EBI Lesson Feedback
                  </div>
                  <input aria-label="WWW (What Went Well)"
                    type="text"
                    value={wwwDraft}
                    onChange={(e) => setWwwDraft(e.target.value)}
                    placeholder="WWW (What Went Well)…"
                    className="studio-input w-full py-1.5 text-xs"
                  />
                  <input aria-label="EBI (Even Better If / Next Step)"
                    type="text"
                    value={ebiDraft}
                    onChange={(e) => setEbiDraft(e.target.value)}
                    placeholder="EBI (Even Better If / Next Step)…"
                    className="studio-input w-full py-1.5 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      {studentFeedbackHistory.length} previous feedback note
                      {studentFeedbackHistory.length === 1 ? '' : 's'}
                    </span>
                    <button
                      type="submit"
                      disabled={!wwwDraft.trim() && !ebiDraft.trim()}
                      className="studio-btn-secondary text-xs px-3 py-1.5 disabled:opacity-45"
                    >
                      Send WWW / EBI
                    </button>
                  </div>
                </form>

                {/* Award Star Badge & Behaviour Log */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <form
                    onSubmit={handleAwardBadge}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <Award className="h-4 w-4 text-amber-600" />
                      Award Computing Badge
                    </div>
                    <PrismSelect
                      value={badgeKind}
                      onChange={(e) => setBadgeKind(e.target.value as TeacherAwardKind)}
                      className="studio-input w-full py-1.5 text-xs"
                    >
                      {BADGE_OPTIONS.map((b) => (
                        <option key={b.kind} value={b.kind}>
                          {b.title}
                        </option>
                      ))}
                    </PrismSelect>
                    <input aria-label="Short citation"
                      type="text"
                      value={badgeCitation}
                      onChange={(e) => setBadgeCitation(e.target.value)}
                      placeholder="Short citation…"
                      className="studio-input w-full py-1.5 text-xs"
                    />
                    <button type="submit" className="studio-btn-secondary w-full justify-center text-xs py-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Award Badge
                    </button>
                  </form>

                  <form
                    onSubmit={handleLogBehaviour}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <HeartHandshake className="h-4 w-4 text-strand-systems" />
                      Behaviour &amp; Attitude Log
                    </div>
                    <PrismSelect
                      value={behaviourLevel}
                      onChange={(e) => {
                        const lvl = e.target.value as BehaviourLevel;
                        setBehaviourLevel(lvl);
                        const match = BEHAVIOUR_OPTIONS.find((b) => b.level === lvl);
                        if (match) setBehaviourCategory(match.defaultCategory);
                      }}
                      className="studio-input w-full py-1.5 text-xs"
                    >
                      {BEHAVIOUR_OPTIONS.map((b) => (
                        <option key={b.level} value={b.level}>
                          {b.label}
                        </option>
                      ))}
                    </PrismSelect>
                    <input aria-label="Behaviour Comment"
                      type="text"
                      value={behaviourComment}
                      onChange={(e) => setBehaviourComment(e.target.value)}
                      placeholder={behaviourCategory}
                      className="studio-input w-full py-1.5 text-xs"
                    />
                    <button type="submit" className="studio-btn-secondary w-full justify-center text-xs py-1.5">
                      Log Record ({studentBehaviourHistory.length})
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- TAB 4: REPORTS, PARENT SUMMARY & PUPIL INFO ---------------- */}
          {activeTab === 'report' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-slate-900">
                      British English Termly Report Comment
                    </h3>
                    <p className="text-xs text-slate-500">
                      Auto-drafted from live RAG ratings, practical moderation, and quiz scores.
                    </p>
                  </div>
                  <PrismSelect
                    value={selectedUnit?.id ?? ''}
                    onChange={(e) => setSelectedUnitId(e.target.value)}
                    className="studio-input py-1.5 text-xs font-semibold"
                  >
                    {studentUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.term} · {u.title}
                      </option>
                    ))}
                  </PrismSelect>
                </div>

                <textarea
                  rows={6}
                  value={reportDraft}
                  onChange={(e) => setReportDraft(e.target.value)}
                  className="studio-input w-full text-sm leading-relaxed"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setReportDraft(generatedReportComment)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    Reset to auto-draft
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(reportDraft).catch(() => {});
                        setCopiedReport(true);
                        window.setTimeout(() => setCopiedReport(false), 1800);
                      }}
                      className="studio-btn-secondary text-xs px-3.5 py-2"
                    >
                      {copiedReport ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Comment
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => printPupilComputingYearbook(db, student)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Yearbook PDF
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintPupilDossier}
                      className="studio-btn-primary text-xs px-3.5 py-2"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print Parent Dossier
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                {/* Accessibility & Pupil Portal Settings */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900">
                      <UserCheck className="h-4 w-4 text-strand-systems" />
                      Pupil House, Accessibility &amp; Rewards
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                    <label
                      htmlFor="teacher-pupil-house-select"
                      className="font-semibold text-slate-700"
                    >
                      School House
                    </label>
                    <PrismSelect
                      id="teacher-pupil-house-select"
                      value={normaliseSchoolHouse(student.profile?.houseTeam) ?? ''}
                      onChange={(e) => {
                        const nextHouse = e.target.value;
                        dataService.updateStudentProfile(student.code, {
                          ...(student.profile ?? {}),
                          houseTeam: nextHouse,
                        });
                        flashToast(
                          nextHouse
                            ? `${student.displayName} assigned to ${nextHouse} House.`
                            : `Cleared house assignment for ${student.displayName}.`
                        );
                      }}
                      className="studio-input py-1 px-2 text-xs font-bold"
                    >
                      <option value="">Not assigned</option>
                      {PUPIL_HOUSE_OPTIONS.map((h) => (
                        <option key={h} value={h}>
                          {SCHOOL_HOUSES[h].name} ({SCHOOL_HOUSES[h].colourName})
                        </option>
                      ))}
                    </PrismSelect>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div>
                      Reading Font:{' '}
                      <strong>{student.profile?.accessibility?.readingFriendly ? 'On' : 'Off'}</strong>
                    </div>
                    <div>
                      High Contrast:{' '}
                      <strong>{student.profile?.accessibility?.highContrast ? 'On' : 'Off'}</strong>
                    </div>
                    <div>
                      Reduced Motion:{' '}
                      <strong>{student.profile?.accessibility?.reducedMotion ? 'On' : 'Off'}</strong>
                    </div>
                    <div>
                      Arabic Glossary:{' '}
                      <strong>{student.profile?.accessibility?.arabicGlossary ? 'On' : 'Off'}</strong>
                    </div>
                  </div>
                  {gamification && (
                    <div className="border-t border-slate-200 pt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700 tabular-nums">
                      <span>
                        Score: <strong className="font-mono">{gamification.coins}</strong>
                      </span>
                      <span>
                        Streak: <strong className="font-mono">{gamification.streak}</strong>
                      </span>
                      <span>
                        Lessons Done:{' '}
                        <strong className="font-mono">
                          {Object.values(gamification.lessonStepsCompleted ?? {}).filter((l) =>
                            Boolean(l.journeyCompletedAt || l.checkInDone)
                          ).length}
                        </strong>
                      </span>
                    </div>
                  )}
                  {student.profile?.codingGoal && (
                    <div className="border-t border-slate-200 pt-2.5">
                      <span className="font-semibold text-slate-500">Pupil Coding Goal: </span>
                      <span className="text-slate-800">{student.profile.codingGoal}</span>
                    </div>
                  )}
                </div>

                {/* Recent Behaviour & Commendations */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 text-xs">
                  <div className="font-display text-sm font-extrabold text-slate-900">
                    Recent Commendations &amp; Behaviour Log
                  </div>
                  {studentBehaviourHistory.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-canvas/70 dark:bg-slate-800/50 px-4 py-4 text-center space-y-1">
                      <p className="text-xs font-extrabold text-ink-primary">
                        No behaviour entries logged yet
                      </p>
                      <p className="text-xs text-ink-secondary">
                        Commendations and lab reminders recorded for this pupil will appear here chronologically.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[190px] overflow-y-auto">
                      {studentBehaviourHistory.slice(0, 6).map((b) => {
                        const meta =
                          BEHAVIOUR_OPTIONS.find((o) => o.level === b.level) ??
                          BEHAVIOUR_OPTIONS[0];
                        return (
                          <div
                            key={b.id}
                            className={`rounded-xl border px-3 py-2 ${meta.chipClass}`}
                          >
                            <div className="flex items-center justify-between gap-2 font-bold">
                              <span>{b.category}</span>
                              <span className="font-mono text-xs opacity-80">
                                {formatDateTime(b.recordedAt)}
                              </span>
                            </div>
                            {b.comment && <p className="mt-0.5 opacity-90">{b.comment}</p>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Earned Badges Summary */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-extrabold text-slate-900">
                      Earned Computing Badges
                    </span>
                    <span className="font-mono font-bold text-strand-systems-deep tabular-nums">
                      {unlockedBadges.length}
                    </span>
                  </div>
                  {unlockedBadges.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-canvas/70 dark:bg-slate-800/50 px-4 py-4 text-center space-y-1">
                      <p className="text-xs font-extrabold text-ink-primary">
                        No badges earned yet
                      </p>
                      <p className="text-xs text-ink-secondary">
                        Badges unlock automatically as this pupil completes lesson checks, quizzes, and Exceeding challenges.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-slate-700">
                      {unlockedBadges.map((badge, i) => (
                        <span key={badge.id} className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          <span>{badge.title}</span>
                          {i < unlockedBadges.length - 1 && (
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
