import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Mail,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Wand2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { BehaviourLevel, DirectMessage, YearGroup } from '../../types/afl';
import { getPupilFirstName, getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  BEHAVIOUR_CATEGORIES,
  BEHAVIOUR_LEVEL_META,
  buildBehaviourParentMessages,
  detectStudentActiveContext,
  suggestLessonFeedback,
} from '../../utils/smartAutomationEngine';
import { FourStrandBar } from '../shared/SchoolBrandMark';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const BEHAVIOUR_LEVELS: BehaviourLevel[] = ['exemplary', 'good', 'reminder', 'concern'];

interface BehaviourAndFeedbackHubProps {
  isAdmin?: boolean;
  assignedClasses?: string[];
}

export function BehaviourAndFeedbackHub({
  isAdmin = true,
  assignedClasses = [],
}: BehaviourAndFeedbackHubProps = {}) {
  const db = useAfLDatabase();
  const [section, setSection] = useState<'smart-inbox' | 'behaviour' | 'feedback'>('smart-inbox');
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3800);
  };

  // ==================== AUTOMATION SETTINGS ====================
  const autoReplyOn = db.settings.schedule.autoReplyToMessages !== false;
  const autoRagPacksOn = db.settings.schedule.autoRagAdaptivePacks !== false;

  // ==================== SHARED PUPIL PICKER ====================
  const activeStudents = useMemo(
    () =>
      getVisibleSchoolStudents(db.students)
        .filter((s) => isAdmin || assignedClasses.length === 0 || assignedClasses.includes(s.className))
        .sort(
          (a, b) =>
            a.className.localeCompare(b.className, undefined, { numeric: true }) ||
            a.displayName.localeCompare(b.displayName)
        ),
    [db.students, isAdmin, assignedClasses]
  );

  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const classesInYear = useMemo(() => {
    const set = new Set(
      activeStudents.filter((s) => s.yearGroup === selectedYear).map((s) => s.className)
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [activeStudents, selectedYear]);

  const [selectedClass, setSelectedClass] = useState<string>('');
  useEffect(() => {
    if (classesInYear.length === 0) {
      if (selectedClass) setSelectedClass('');
      return;
    }
    if (!classesInYear.includes(selectedClass)) {
      setSelectedClass(classesInYear[0]);
    }
  }, [classesInYear, selectedClass]);

  const studentsInClass = useMemo(
    () => activeStudents.filter((s) => s.className === selectedClass),
    [activeStudents, selectedClass]
  );

  const [selectedStudentCode, setSelectedStudentCode] = useState<string>('');
  useEffect(() => {
    if (studentsInClass.length === 0) {
      if (selectedStudentCode) setSelectedStudentCode('');
      return;
    }
    if (!studentsInClass.some((s) => s.code === selectedStudentCode)) {
      setSelectedStudentCode(studentsInClass[0].code);
    }
  }, [studentsInClass, selectedStudentCode]);

  const selectedStudent = useMemo(
    () => studentsInClass.find((s) => s.code === selectedStudentCode) ?? null,
    [studentsInClass, selectedStudentCode]
  );

  const activeContext = useMemo(
    () => (selectedStudent ? detectStudentActiveContext(db, selectedStudent.code) : null),
    [db, selectedStudent]
  );

  // ==================== 1. SMART LESSON-AWARE INBOX ====================
  const studentMessages = useMemo(() => {
    return (db.settings.schedule.directMessages ?? [])
      .filter((m) => m.sender === 'student')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [db.settings.schedule.directMessages]);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [polishingId, setPolishingId] = useState<string | null>(null);

  const getDraftForMsg = (msg: DirectMessage): string => {
    if (replyDrafts[msg.id] !== undefined) return replyDrafts[msg.id];
    return (
      msg.suggestedReplyDraft ??
      `Great question, ${getPupilFirstName({ displayName: msg.studentName })}! Let us review ${
        msg.lessonTitle ?? 'today’s lesson'
      } together in class.`
    );
  };

  const handlePolishWithAi = async (msg: DirectMessage) => {
    setPolishingId(msg.id);
    try {
      const result = await apiClient.generateSmartReply({
        studentName: getPupilFirstName({ displayName: msg.studentName }),
        yearGroup: msg.yearGroup,
        unitTitle: msg.unitTitle ?? `${msg.yearGroup} Computing`,
        lessonTitle: msg.lessonTitle ?? 'Current Lesson',
        ragSnapshot: msg.ragSnapshot ?? '',
        pupilMessage: msg.body,
        fallbackDraft: getDraftForMsg(msg),
      });
      if (result.ok && result.data?.reply) {
        setReplyDrafts((prev) => ({ ...prev, [msg.id]: result.data!.reply }));
        flashNotice('Polished Socratic reply with Study Coach AI.');
      }
    } catch {
      flashNotice('Using instant lesson-aware draft (offline mode).');
    } finally {
      setPolishingId(null);
    }
  };

  const handleSendSmartReply = (msg: DirectMessage) => {
    const student = db.students.find((s) => s.code === msg.studentCode);
    if (!student) return;
    const text = getDraftForMsg(msg).trim();
    if (!text) return;
    dataService.sendTeacherReplyToStudent({
      student,
      body: text,
      lessonId: msg.lessonId,
      lessonTitle: msg.lessonTitle,
    });
    flashNotice(`Sent customised lesson reply to ${student.displayName}.`);
  };

  // ==================== 2. BEHAVIOUR & PASTORAL LOG ====================
  const [behLevel, setBehLevel] = useState<BehaviourLevel>('exemplary');
  const [behCategory, setBehCategory] = useState<string>(BEHAVIOUR_CATEGORIES[0]);
  const [behComment, setBehComment] = useState<string>('');
  const [behFilter, setBehFilter] = useState<'all' | 'concerns' | 'positive'>('all');

  const behaviourRecords = useMemo(() => {
    const all = (db.settings.schedule.behaviourRecords ?? []).sort((a, b) =>
      b.recordedAt.localeCompare(a.recordedAt)
    );
    if (behFilter === 'concerns') {
      return all.filter((r) => r.level === 'reminder' || r.level === 'concern');
    }
    if (behFilter === 'positive') {
      return all.filter((r) => r.level === 'exemplary' || r.level === 'good');
    }
    return all;
  }, [db.settings.schedule.behaviourRecords, behFilter]);

  const handleRecordBehaviour = () => {
    if (!selectedStudent) return;
    dataService.recordBehaviourEntry({
      student: selectedStudent,
      level: behLevel,
      category: behCategory,
      comment: behComment,
      lessonId: activeContext?.lesson?.id,
      lessonTitle: activeContext?.lesson?.title,
      recordedBy: db.settings.teacherProfile?.displayName ?? 'Mr. Mohammed Omar',
    });
    setBehComment('');
    flashNotice(
      `Recorded ${BEHAVIOUR_LEVEL_META[behLevel].shortLabel} for ${selectedStudent.displayName}.`
    );
  };

  const handleCopyParentText = async (recordId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      dataService.markBehaviourParentNotified(recordId, 'classdojo');
      flashNotice('Copied parent message for ClassDojo / SIMS 7 and marked as notified.');
    } catch {
      flashNotice('Could not access clipboard — please use Email Parent (Microsoft Outlook).');
    }
  };

  // ==================== 3. STRUCTURED WWW / EBI FEEDBACK ====================
  const [wwwDraft, setWwwDraft] = useState('');
  const [ebiDraft, setEbiDraft] = useState('');

  const handleAutoSuggestFeedback = () => {
    if (!selectedStudent || !activeContext?.unit || !activeContext.lesson) {
      flashNotice('Select a pupil with an active unit and lesson to auto-suggest feedback.');
      return;
    }
    const latestBeh = (db.settings.schedule.behaviourRecords ?? []).find(
      (b) => b.studentCode === selectedStudent.code
    );
    const score = db.gameScores.find(
      (g) => g.studentCode === selectedStudent.code && g.lessonId === activeContext.lesson!.id
    );
    const suggestion = suggestLessonFeedback({
      student: selectedStudent,
      unit: activeContext.unit,
      lesson: activeContext.lesson,
      rag: activeContext.dominantRag,
      bestQuizPct: score ? score.bestScorePct : null,
      behaviourLevel: latestBeh?.level ?? 'good',
    });
    setWwwDraft(suggestion.www);
    setEbiDraft(suggestion.ebi);
    flashNotice(`Auto-drafted WWW & EBI from ${selectedStudent.displayName}'s live AfL data.`);
  };

  const handleSendFeedback = () => {
    if (!selectedStudent || !activeContext?.unit || !activeContext.lesson) return;
    const saved = dataService.saveLessonFeedback({
      student: selectedStudent,
      unitId: activeContext.unit.id,
      lessonId: activeContext.lesson.id,
      lessonTitle: `L${activeContext.lesson.lessonNumber}: ${activeContext.lesson.title}`,
      www: wwwDraft,
      ebi: ebiDraft,
      createdBy: db.settings.teacherProfile?.displayName ?? 'Mr. Mohammed Omar',
    });
    if (saved) {
      setWwwDraft('');
      setEbiDraft('');
      flashNotice(`Sent WWW & EBI lesson feedback to ${selectedStudent.displayName}.`);
    }
  };

  const recentFeedback = useMemo(
    () =>
      (db.settings.schedule.lessonFeedback ?? []).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
    [db.settings.schedule.lessonFeedback]
  );

  const adaptivePacksCount = (db.settings.schedule.adaptiveRagPacks ?? []).length;

  return (
    <div className="space-y-5">
      {/* Smart Automation Master Control Card */}
      <div className="house-card-blue rounded-2xl bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-strand-systems/30 bg-strand-systems-tint text-strand-systems">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-strand-systems">
                Automated AfL, Pastoral Care &amp; Smart Replies
              </p>
              <h2 className="font-display text-xl font-extrabold text-ink-primary">
                Smart Lesson Detection, Behaviour Levels &amp; Feedback
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Automatically detects each pupil&apos;s live lesson, drafts Socratic message replies, sends RAG-tailored support packs, logs Behaviour Levels (L1–L4), and dispatches parent updates via Microsoft Outlook or ClassDojo.
              </p>
            </div>
          </div>

          {notice && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-strand-programming/35 bg-strand-programming-tint px-3 py-1.5 text-xs font-bold text-strand-programming-deep">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {notice}
            </div>
          )}
        </div>

        <FourStrandBar className="my-4" />

        {/* Two Master Automation Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-canvas px-4 py-3">
            <div>
              <p className="text-xs font-extrabold text-ink-primary">
                Auto-Reply to Pupil Messages (Lesson-Aware Socratic)
              </p>
              <p className="text-xs text-slate-600">
                Reads the pupil&apos;s active unit, Word Wall &amp; Quick Rescue fixes to send an instant hint without leaking answers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                dataService.updateSmartAutomationSettings({ autoReplyToMessages: !autoReplyOn });
                flashNotice(
                  !autoReplyOn
                    ? 'Enabled automatic lesson-aware replies to pupil messages.'
                    : 'Paused automatic replies (drafts still prepared for 1-click teacher send).'
                );
              }}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                autoReplyOn
                  ? 'bg-strand-programming text-white'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              {autoReplyOn ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-canvas px-4 py-3">
            <div>
              <p className="text-xs font-extrabold text-ink-primary">
                Auto-Deliver RAG Adaptive Explanations &amp; Activities ({adaptivePacksCount} active)
              </p>
              <p className="text-xs text-slate-600">
                Red gets a Starter Scaffold, Amber gets a Misconception Buster, Green gets a Greater Depth Stretch Mission.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                dataService.updateSmartAutomationSettings({
                  autoRagAdaptivePacks: !autoRagPacksOn,
                });
                flashNotice(
                  !autoRagPacksOn
                    ? 'Enabled automatic RAG-tailored explanation & activity delivery.'
                    : 'Paused automatic RAG adaptive activity delivery.'
                );
              }}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                autoRagPacksOn
                  ? 'bg-strand-systems text-white'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              {autoRagPacksOn ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* 3 Clean Section Switchers */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSection('smart-inbox')}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${
              section === 'smart-inbox'
                ? 'border-strand-systems bg-strand-systems text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-strand-systems-tint'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            Smart Lesson Inbox ({studentMessages.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('behaviour')}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${
              section === 'behaviour'
                ? 'border-strand-media bg-strand-media text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-strand-media-tint'
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
            Behaviour Level &amp; Concerns ({behaviourRecords.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('feedback')}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${
              section === 'feedback'
                ? 'border-strand-programming bg-strand-programming text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-strand-programming-tint'
            }`}
          >
            <ThumbsUp className="h-4 w-4" />
            WWW / EBI Feedback ({recentFeedback.length})
          </button>
        </div>
      </div>

      {/* SECTION 1: SMART LESSON-DETECTED MESSAGE INBOX */}
      {section === 'smart-inbox' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-extrabold text-ink-primary">
                Pupil Messages with Automatic Lesson Detection
              </h3>
              <p className="text-xs text-slate-600">
                Every message tags the pupil&apos;s live unit, lesson, and RAG status — review auto-replies or customise and send in one click.
              </p>
            </div>
          </div>

          {studentMessages.length === 0 ? (
            <div className="house-placeholder-empty p-6 text-center text-xs font-medium text-ink-secondary">
              No pupil messages yet. When a pupil messages you from their portal, MyComputing automatically detects their active lesson &amp; RAG rating and prepares a Socratic reply here.
            </div>
          ) : (
            <div className="space-y-3">
              {studentMessages.slice(0, 20).map((msg) => {
                const autoReplySent = (db.settings.schedule.directMessages ?? []).some(
                  (r) =>
                    r.studentCode === msg.studentCode &&
                    r.sender === 'teacher' &&
                    r.isAutoReply &&
                    r.createdAt >= msg.createdAt
                );
                return (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-ink-primary">
                          {msg.studentName}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-bold text-slate-700">
                          {msg.className} · {msg.yearGroup}
                        </span>
                        <span className="rounded-full border border-strand-systems/30 bg-strand-systems-tint px-2.5 py-0.5 text-xs font-bold text-strand-systems-deep">
                          Detected: {msg.unitTitle ?? msg.yearGroup} · {msg.lessonTitle ?? 'Active Lesson'}
                        </span>
                        {msg.ragSnapshot && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-extrabold uppercase ${
                              msg.ragSnapshot === 'red'
                                ? 'bg-strand-media-tint text-strand-media-deep'
                                : msg.ragSnapshot === 'amber'
                                  ? 'bg-strand-data-tint text-strand-data-deep'
                                  : 'bg-strand-programming-tint text-strand-programming-deep'
                            }`}
                          >
                            RAG: {msg.ragSnapshot}
                          </span>
                        )}
                      </div>
                      {autoReplySent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-strand-programming-tint px-2.5 py-0.5 text-xs font-bold text-strand-programming-deep">
                          <Check className="h-3.5 w-3.5" />
                          Auto-Reply Sent
                        </span>
                      )}
                    </div>

                    <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800">
                      &ldquo;{msg.body}&rdquo;
                    </p>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Customised Socratic Reply Draft
                      </label>
                      <textarea
                        rows={2}
                        value={getDraftForMsg(msg)}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-strand-systems focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSendSmartReply(msg)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-strand-systems px-3.5 py-1.5 text-xs font-bold text-white hover:bg-strand-systems-deep"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Send Custom Reply
                        </button>
                        <button
                          type="button"
                          disabled={polishingId === msg.id}
                          onClick={() => void handlePolishWithAi(msg)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-strand-data/40 bg-strand-data-tint px-3 py-1.5 text-xs font-bold text-strand-data-deep hover:bg-amber-100 disabled:opacity-60"
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                          {polishingId === msg.id ? 'Refining...' : 'Refine Reply Wording'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SHARED PUPIL SELECTOR FOR BEHAVIOUR & FEEDBACK */}
      {(section === 'behaviour' || section === 'feedback') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Year Group
              </label>
              <PrismSelect
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value as YearGroup)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
              >
                {YEAR_GROUPS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </PrismSelect>
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Class
              </label>
              <PrismSelect
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
              >
                {classesInYear.map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
              </PrismSelect>
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Pupil
              </label>
              <PrismSelect
                value={selectedStudentCode}
                onChange={(e) => setSelectedStudentCode(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
              >
                {studentsInClass.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.displayName} ({s.code})
                  </option>
                ))}
              </PrismSelect>
            </div>
          </div>

          {selectedStudent && activeContext && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-strand-systems/20 bg-strand-systems-tint px-3 py-2 text-xs text-strand-systems-deep">
              <span className="font-extrabold">Detected Active Lesson:</span>
              <span>
                {activeContext.unit?.title ?? selectedStudent.yearGroup} —{' '}
                {activeContext.lesson
                  ? `L${activeContext.lesson.lessonNumber}: ${activeContext.lesson.title}`
                  : 'Unit Overview'}
              </span>
              {activeContext.dominantRag && (
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-extrabold uppercase">
                  RAG: {activeContext.dominantRag}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: BEHAVIOUR LEVEL & PASTORAL CONCERNS */}
      {section === 'behaviour' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 house-card-red rounded-2xl bg-white p-5 shadow-xs space-y-3">
            <h3 className="font-display text-base font-extrabold text-ink-primary">
              Log Behaviour Level &amp; Comment
            </h3>
            <p className="text-xs text-slate-600">
              L1/L2 commendations celebrate pupils positively; L3/L4 concerns stay strictly private for teacher records &amp; optional parent dispatch.
            </p>

            <div className="grid grid-cols-2 gap-2">
              {BEHAVIOUR_LEVELS.map((lvl) => {
                const meta = BEHAVIOUR_LEVEL_META[lvl];
                const active = behLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setBehLevel(lvl)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                      active
                        ? `${meta.pillCls} ring-2 ring-offset-1 ring-slate-900/20`
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${meta.dotCls}`} />
                      <span>{meta.shortLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Behaviour / Citizenship Category
              </label>
              <PrismSelect
                value={behCategory}
                onChange={(e) => setBehCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
              >
                {BEHAVIOUR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </PrismSelect>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Teacher Comment &amp; Action Taken
              </label>
              <textarea
                rows={3}
                value={behComment}
                onChange={(e) => setBehComment(e.target.value)}
                placeholder="Record factual observation, support given, or positive commendation..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-strand-media focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={!selectedStudent}
              onClick={handleRecordBehaviour}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-ink-primary px-4 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <AlertCircle className="h-4 w-4" />
              Save Behaviour Record
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-ink-primary">
                Recorded Behaviour &amp; Parent Dispatch Log
              </h3>
              <div className="inline-flex rounded-xl border border-slate-200 bg-canvas p-0.5 text-xs font-bold">
                {(['all', 'concerns', 'positive'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setBehFilter(f)}
                    className={`rounded-lg px-2.5 py-1 capitalize ${
                      behFilter === f ? 'bg-white text-ink-primary shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {behaviourRecords.length === 0 ? (
              <div className="house-placeholder-empty p-6 text-center text-xs font-medium text-ink-secondary">
                No behaviour entries recorded for this filter yet.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {behaviourRecords.map((rec) => {
                  const meta = BEHAVIOUR_LEVEL_META[rec.level];
                  const stu = db.students.find((s) => s.code === rec.studentCode);
                  const parentPkg = stu ? buildBehaviourParentMessages(stu, rec) : null;
                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-xs text-ink-primary">
                            {rec.studentName} ({rec.className})
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-xs font-extrabold ${meta.pillCls}`}
                          >
                            {meta.shortLabel}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">
                          {rec.recordedAt.slice(0, 10)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-800">{rec.category}</p>
                      {rec.comment && (
                        <p className="text-xs text-slate-700">{rec.comment}</p>
                      )}
                      {parentPkg && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <a
                            href={parentPkg.outlookMailto}
                            onClick={() =>
                              dataService.markBehaviourParentNotified(rec.id, 'outlook')
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-strand-systems px-2.5 py-1 text-xs font-bold text-white hover:bg-strand-systems-deep"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Email Parent (Microsoft Outlook)
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleCopyParentText(rec.id, parentPkg.bodyText)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          >
                            <ClipboardCopy className="h-3.5 w-3.5" />
                            Copy for ClassDojo / SIMS 7
                          </button>
                          {rec.parentNotifiedAt && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-strand-programming">
                              <Check className="h-3.5 w-3.5" />
                              Parent Notified ({rec.parentChannel})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: STRUCTURED WWW / EBI FEEDBACK */}
      {section === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 house-card-green rounded-2xl bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-ink-primary">
                Send WWW / EBI Lesson Feedback
              </h3>
              <button
                type="button"
                onClick={handleAutoSuggestFeedback}
                className="inline-flex items-center gap-1 rounded-lg border border-strand-programming/35 bg-strand-programming-tint px-2.5 py-1 text-xs font-bold text-strand-programming-deep hover:bg-emerald-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Auto-Suggest
              </button>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-strand-programming-deep">
                What Went Well (WWW)
              </label>
              <textarea
                rows={3}
                value={wwwDraft}
                onChange={(e) => setWwwDraft(e.target.value)}
                placeholder="Celebrate specific Computing skills, debugging, or vocabulary used..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-strand-programming focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-strand-data-deep">
                Even Better If (EBI — Next Step)
              </label>
              <textarea
                rows={3}
                value={ebiDraft}
                onChange={(e) => setEbiDraft(e.target.value)}
                placeholder="Give one clear, actionable next step for the pupil to act on..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-strand-data focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={!selectedStudent || (!wwwDraft.trim() && !ebiDraft.trim())}
              onClick={handleSendFeedback}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-strand-programming px-4 py-2.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Send Feedback to Pupil Portal
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h3 className="font-display text-base font-extrabold text-ink-primary">
              Sent Feedback &amp; Pupil Response Tracker
            </h3>
            {recentFeedback.length === 0 ? (
              <div className="house-placeholder-empty p-6 text-center text-xs font-medium text-ink-secondary">
                No WWW / EBI feedback sent yet. Click &ldquo;Auto-Suggest&rdquo; to craft tailored feedback from live AfL progress.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                {recentFeedback.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-ink-primary">
                        {fb.studentName} ({fb.className}) · {fb.lessonTitle}
                      </span>
                      {fb.acknowledgedByPupilAt ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-strand-programming-tint px-2 py-0.5 text-xs font-bold text-strand-programming-deep">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pupil Read &amp; Acted
                        </span>
                      ) : (
                        <span className="rounded-full bg-strand-data-tint px-2 py-0.5 text-xs font-bold text-strand-data-deep">
                          Awaiting Pupil Check
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-800">
                      <strong className="text-strand-programming-deep">WWW:</strong> {fb.www}
                    </p>
                    <p className="text-xs text-slate-800">
                      <strong className="text-strand-data-deep">EBI:</strong> {fb.ebi}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
