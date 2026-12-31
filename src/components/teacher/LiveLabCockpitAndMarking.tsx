import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Gift,
  Hand,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, PupilWorkSubmission, Student, Unit } from '../../types/afl';
import { buildDifferentiationGroups } from '../../utils/phase4ClassroomEngine';
import { getUnitSinglePointRubric } from '../../utils/pedagogyUpgradesEngine';
import {
  BEHAVIOUR_LEVEL_META,
  suggestLessonFeedback,
} from '../../utils/smartAutomationEngine';
import { toSafeResourceHref } from '../../utils/urlSafety';
import type { ClassroomTimerController } from './LuxuryClassroomTimer';

interface LiveLabCockpitPanelProps {
  selectedClass: string;
  activeUnit?: Unit;
  activeLesson?: Lesson;
  classPupils: Student[];
  silentHandsCount: number;
  timer: ClassroomTimerController;
  onQuickSendAid: (student: Student) => void;
}

export function LiveLabCockpitPanel({
  selectedClass,
  activeUnit,
  activeLesson,
  classPupils,
  silentHandsCount,
  timer,
  onQuickSendAid,
}: LiveLabCockpitPanelProps) {
  const db = useAfLDatabase();
  const [statusFlash, setStatusFlash] = useState<string | null>(null);
  const classroomFocusLight = db.settings.schedule.classroomFocusLight ?? 'green';
  const seating = db.settings.schedule.labSeatingPlans?.[selectedClass] ?? [];

  const pcByStudent = useMemo(() => {
    const map = new Map<string, number>();
    seating.forEach((code, idx) => {
      if (code) map.set(code, idx + 1);
    });
    return map;
  }, [seating]);

  const flash = (msg: string) => {
    setStatusFlash(msg);
    window.setTimeout(() => setStatusFlash(null), 3200);
  };

  const handleQuickBehaviour = (student: Student, level: 'exemplary' | 'reminder') => {
    dataService.recordBehaviourEntry({
      student,
      level,
      category:
        level === 'exemplary'
          ? 'Exemplary Lab Focus & Debugging'
          : 'Gentle Refocus / On-Task Reminder',
      comment:
        level === 'exemplary'
          ? 'Logged via 1-Screen Live Lab Cockpit (+L1 Star).'
          : 'Logged via 1-Screen Live Lab Cockpit (L3 Reminder).',
      lessonId: activeLesson?.id,
      lessonTitle: activeLesson?.title,
    });
    if (level === 'exemplary') {
      dataService.awardClassroomPoints({
        studentCode: student.code,
        points: 2,
        reason: 'Live Lab Cockpit Exemplary Focus',
        lessonId: activeLesson?.id,
        lessonTitle: activeLesson?.title,
      });
    }
    flash(
      level === 'exemplary'
        ? `Logged L1 Exemplary + 2 pts for ${student.displayName}!`
        : `Logged L3 Pastoral Reminder for ${student.displayName}.`
    );
  };

  const statusBarLabel =
    classroomFocusLight === 'red'
      ? 'Eyes on Board (Red)'
      : classroomFocusLight === 'amber'
        ? 'Partner Voice (Amber)'
        : 'Lab Work (Green)';
  const statusBarDot =
    classroomFocusLight === 'red'
      ? 'bg-strand-media'
      : classroomFocusLight === 'amber'
        ? 'bg-strand-data'
        : 'bg-strand-programming';

  return (
    <div className="space-y-4">
      {/* Sleek 1-Line Cockpit Status Bar (Focus Light & Timer live in global/top bars — zero duplication) */}
      <div className="studio-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-display text-sm font-extrabold text-ink-primary">
            Class {selectedClass} · 1-Screen Lab Cockpit
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-canvas px-2.5 py-1 text-xs font-bold text-slate-700">
            <span className={`h-2 w-2 rounded-full ${statusBarDot}`} />
            {statusBarLabel}
          </span>
          <button
            type="button"
            onClick={timer.toggleRunning}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-strand-systems-tint px-2.5 py-1 font-mono text-xs font-extrabold text-strand-systems-deep hover:bg-strand-systems-tint"
            title="Start or pause the global Lab Timer"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{timer.formattedClock}</span>
            {timer.isRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
        </div>

        {/* Silent Hands Counter */}
        <div
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-extrabold ${
            silentHandsCount > 0
              ? 'border-strand-media bg-strand-media-tint text-strand-media-deep animate-pulse'
              : 'border-emerald-200 bg-emerald-50 text-strand-programming-deep'
          }`}
        >
          <Hand className="h-3.5 w-3.5" />
          <span>
            {silentHandsCount > 0
              ? `${silentHandsCount} Silent Hand${silentHandsCount === 1 ? '' : 's'} Waiting`
              : '0 Silent Hands'}
          </span>
        </div>
      </div>

      {statusFlash && (
        <div className="rounded-xl border border-strand-programming/40 bg-strand-programming-tint px-3.5 py-2 text-xs font-bold text-strand-programming-deep">
          ✓ {statusFlash}
        </div>
      )}

      {/* Live Pupil Action Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {classPupils.map((pupil) => {
          const pcNum = pcByStudent.get(pupil.code);
          const recs = activeLesson
            ? db.assessments.filter(
                (a) => a.studentCode === pupil.code && a.lessonId === activeLesson.id
              )
            : [];
          const hasHand = recs.some((a) => a.needsHelp && !a.absent);
          const isAbsent = recs.some((a) => a.absent);
          const latestBeh = (db.settings.schedule.behaviourRecords ?? [])
            .filter((b) => b.studentCode === pupil.code)
            .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
          const behMeta = latestBeh ? BEHAVIOUR_LEVEL_META[latestBeh.level] : null;

          return (
            <div
              key={pupil.code}
              className={`rounded-2xl border bg-white p-3.5 shadow-2xs flex flex-col justify-between gap-2.5 ${
                hasHand
                  ? 'border-2 border-strand-media bg-strand-media-tint/40'
                  : isAbsent
                    ? 'border-slate-200 opacity-60'
                    : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {pcNum && (
                      <span className="rounded-md bg-strand-systems-tint px-1.5 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
                        PC {String(pcNum).padStart(2, '0')}
                      </span>
                    )}
                    <span className="font-display text-sm font-extrabold text-ink-primary truncate">
                      {pupil.displayName}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {(activeLesson?.objectives ?? []).map((obj, idx) => {
                      const rec = recs.find((r) => r.objectiveId === obj.id);
                      const dotCls =
                        rec?.currentRating === 'green'
                          ? 'bg-strand-programming'
                          : rec?.currentRating === 'amber'
                            ? 'bg-strand-data'
                            : rec?.currentRating === 'red'
                              ? 'bg-strand-media'
                              : 'bg-slate-200';
                      return (
                        <span
                          key={obj.id}
                          title={`Obj ${idx + 1}: ${rec?.currentRating ?? 'Not rated'}`}
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-black text-white ${dotCls}`}
                        >
                          {idx + 1}
                        </span>
                      );
                    })}
                    {behMeta && (
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-xs font-extrabold ${behMeta.pillCls}`}
                      >
                        {behMeta.shortLabel}
                      </span>
                    )}
                  </div>
                </div>
                {hasHand && (
                  <span
                    title="Silent Hand raised"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-strand-media text-white animate-pulse"
                  >
                    <Hand className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleQuickBehaviour(pupil, 'exemplary')}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-extrabold text-strand-programming-deep hover:bg-emerald-100"
                  title="Award L1 Exemplary Behaviour + 2 Classroom Points"
                >
                  <Star className="h-3 w-3" />
                  L1 ★
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickBehaviour(pupil, 'reminder')}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-extrabold text-amber-900 hover:bg-amber-100"
                  title="Log L3 Gentle Refocus Reminder"
                >
                  <AlertTriangle className="h-3 w-3" />
                  L3
                </button>
                <button
                  type="button"
                  onClick={() => onQuickSendAid(pupil)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-strand-systems/30 bg-strand-systems-tint px-2 py-1 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100"
                  title={`Send Quick Help Pack for ${activeUnit?.title ?? 'Unit'}`}
                >
                  <Gift className="h-3 w-3" />
                  Aid
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface MarkingGalleryAndGroupsPanelProps {
  selectedClass: string;
  activeUnit?: Unit;
  activeLesson?: Lesson;
}

export function MarkingGalleryAndGroupsPanel({
  selectedClass,
  activeUnit,
  activeLesson,
}: MarkingGalleryAndGroupsPanelProps) {
  const db = useAfLDatabase();
  const liveTeacherName = db.settings.teacherProfile?.displayName?.trim() || 'your teacher';
  const [filterScope, setFilterScope] = useState<'class' | 'all'>('class');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setActionNotice(msg);
    window.setTimeout(() => setActionNotice(null), 3500);
  };

  const submissions = useMemo(() => {
    const all = db.settings.schedule.pupilSubmissions ?? [];
    if (filterScope === 'all') return all;
    return all.filter((s) => s.className === selectedClass);
  }, [db.settings.schedule.pupilSubmissions, filterScope, selectedClass]);

  const diffGroups = useMemo(
    () => buildDifferentiationGroups(db, selectedClass),
    [db, selectedClass]
  );

  const handleAutoFeedback = (sub: PupilWorkSubmission) => {
    const student = db.students.find((s) => s.code === sub.studentCode);
    const unit = db.units.find((u) => u.id === sub.unitId) ?? activeUnit;
    const lesson = db.lessons.find((l) => l.id === sub.lessonId) ?? activeLesson;
    if (!student || !unit || !lesson) {
      dataService.reviewPupilSubmission(sub.id, 'feedback');
      flash(`Sent positive feedback note to ${sub.studentName}.`);
      return;
    }
    const suggestion = suggestLessonFeedback({
      student,
      unit,
      lesson,
      rag: 'green',
      bestQuizPct: 85,
      behaviourLevel: 'exemplary',
    });
    dataService.saveLessonFeedback({
      student,
      unitId: unit.id,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      www: `${suggestion.www} Especially liked your ${sub.toolName} work ("${sub.reflection}").`,
      ebi: suggestion.ebi,
    });
    dataService.reviewPupilSubmission(sub.id, 'feedback');
    flash(`Sent Auto WWW/EBI feedback to ${student.displayName}!`);
  };

  const handleAssignGuidedScaffold = () => {
    if (!activeLesson || diffGroups.guidedSupport.length === 0) return;
    const count = dataService.bulkAssignAidToPupils({
      lessonId: activeLesson.id,
      aidId: `guided_scaffold_${activeLesson.id}`,
      aidTitle: `Guided Step-by-Step Scaffold: ${activeLesson.title}`,
      category: 'starter-scaffold',
      className: selectedClass,
      studentCodes: diffGroups.guidedSupport.map((m) => m.student.code),
      teacherNote:
        `Use this step-by-step guide alongside the simulator — ${liveTeacherName} is checking in with your group first!`,
    });
    flash(`Assigned Guided Support scaffold to ${count} pupil${count === 1 ? '' : 's'} in ${selectedClass}!`);
  };

  return (
    <div className="space-y-5">
      {actionNotice && (
        <div className="rounded-xl border border-strand-programming/40 bg-strand-programming-tint px-4 py-2.5 text-xs font-extrabold text-strand-programming-deep">
          ✓ {actionNotice}
        </div>
      )}

      {/* SECTION A: SMART MARKING GALLERY */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-strand-systems">
              Zero-Login Practical Evidence Stream
            </p>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
              Smart Marking Gallery ({submissions.length})
            </h3>
            <p className="text-xs text-slate-600">
              Every 1-click Simulator &amp; Creative Studio submission lands here for instant 1-tap verification, stars, and WWW/EBI feedback.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-canvas p-1">
            <button
              type="button"
              onClick={() => setFilterScope('class')}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                filterScope === 'class' ? 'bg-strand-systems text-white' : 'text-slate-700'
              }`}
            >
              Class {selectedClass}
            </button>
            <button
              type="button"
              onClick={() => setFilterScope('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                filterScope === 'all' ? 'bg-strand-systems text-white' : 'text-slate-700'
              }`}
            >
              All Classes
            </button>
          </div>
        </div>

        {submissions.length === 0 ? (
          <div className="house-placeholder-empty p-6 text-center space-y-1">
            <Layers className="mx-auto h-7 w-7 text-slate-400" />
            <p className="font-display text-sm font-extrabold text-slate-800">
              No pupil work submissions yet for {filterScope === 'class' ? `Class ${selectedClass}` : 'any class'}
            </p>
            <p className="text-xs text-slate-500">
              When pupils click “Send Work” inside any of the 24 Simulators or Creative Studio, their work appears right here!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {submissions.slice(0, 18).map((sub) => (
              <article
                key={sub.id}
                className="rounded-2xl border border-slate-200 bg-canvas/60 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-display text-sm font-extrabold text-ink-primary block truncate">
                        {sub.studentName}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {sub.className} · {sub.toolName}
                      </span>
                    </div>
                    {sub.verifiedByTeacher && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-strand-programming px-2 py-0.5 text-xs font-extrabold text-white shrink-0">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-strand-systems truncate">
                    {sub.lessonTitle}
                  </p>
                  <p className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-700 leading-relaxed">
                    “{sub.reflection}”
                  </p>
                  {sub.voiceNoteDataUrl && sub.voiceNoteDataUrl.startsWith('data:audio/') && (
                    <div className="rounded-xl border border-strand-systems/25 bg-blue-50/50 p-2 space-y-1">
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
                        Pupil Voice Explanation{sub.voiceNoteDurationSec ? ` · ${sub.voiceNoteDurationSec}s` : ''}
                      </span>
                      <audio controls src={sub.voiceNoteDataUrl} className="h-8 w-full" />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {getUnitSinglePointRubric(
                      db.units.find((u) => u.id === sub.unitId) ?? null
                    ).map((crit) => {
                      const checked = Boolean(sub.rubricChecks?.[crit.key]);
                      return (
                        <button
                          key={crit.key}
                          type="button"
                          onClick={() =>
                            dataService.updateSubmissionRubric(sub.id, {
                              [crit.key]: !checked,
                            })
                          }
                          title={crit.teacherDescriptor}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-extrabold transition-colors ${
                            checked
                              ? 'border-strand-programming bg-strand-programming text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-strand-programming'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5" />
                          {crit.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  {(sub.fileName || sub.fileDriveUrl) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs">
                      <span className="font-bold text-strand-systems-deep truncate min-w-0">
                        📎 {sub.fileName || 'Attached File'}
                        {sub.fileSizeBytes
                          ? ` (${(sub.fileSizeBytes / 1024).toFixed(0)} KB)`
                          : ''}
                      </span>
                      {toSafeResourceHref(sub.fileDriveUrl) && (
                        <a
                          href={toSafeResourceHref(sub.fileDriveUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg bg-strand-systems px-2.5 py-1 font-extrabold text-white hover:bg-strand-systems-deep shrink-0"
                        >
                          Open File
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    disabled={sub.verifiedByTeacher}
                    onClick={() => {
                      dataService.reviewPupilSubmission(sub.id, 'verify');
                      flash(`Verified ${sub.studentName}’s ${sub.toolName} work!`);
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors ${
                      sub.verifiedByTeacher
                        ? 'bg-emerald-100 text-emerald-800 cursor-default'
                        : 'bg-strand-programming text-white hover:bg-strand-programming-deep'
                    }`}
                  >
                    <Check className="h-3 w-3" />
                    {sub.verifiedByTeacher ? 'Verified' : 'Verify ✓'}
                  </button>
                  <button
                    type="button"
                    disabled={sub.teacherStarAwarded}
                    onClick={() => {
                      dataService.reviewPupilSubmission(sub.id, 'star');
                      flash(`Awarded +5 Classroom Stars to ${sub.studentName}!`);
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors ${
                      sub.teacherStarAwarded
                        ? 'bg-amber-100 text-amber-800 cursor-default'
                        : 'bg-strand-data text-slate-950 hover:bg-amber-400'
                    }`}
                  >
                    <Award className="h-3 w-3" />
                    {sub.teacherStarAwarded ? '+5 ★ Sent' : '+5 Stars'}
                  </button>
                  <button
                    type="button"
                    disabled={sub.teacherFeedbackSent}
                    onClick={() => handleAutoFeedback(sub)}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors ${
                      sub.teacherFeedbackSent
                        ? 'bg-blue-100 text-blue-800 cursor-default'
                        : 'bg-strand-systems text-white hover:bg-strand-systems-deep'
                    }`}
                  >
                    <Send className="h-3 w-3" />
                    {sub.teacherFeedbackSent ? 'WWW Sent' : 'WWW/EBI'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* SECTION B: AUTO DIFFERENTIATION GROUPS */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-strand-programming">
              Live AfL &amp; Quiz Auto-Grouping
            </p>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
              Auto Differentiation Groups — Class {selectedClass}
            </h3>
            <p className="text-xs text-slate-600">
              Automatically sorts pupils from recent RAG check-ins &amp; quiz scores so you know who needs a scaffold first and who can mentor.
            </p>
          </div>
          {diffGroups.guidedSupport.length > 0 && activeLesson && (
            <button
              type="button"
              onClick={handleAssignGuidedScaffold}
              className="inline-flex items-center gap-1.5 rounded-xl bg-strand-media px-3.5 py-2 text-xs font-extrabold text-white hover:bg-strand-media-deep transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Assign Group Scaffold to Guided ({diffGroups.guidedSupport.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          {/* Group 1: Guided Support */}
          <div className="rounded-2xl border-2 border-strand-media/35 bg-strand-media-tint p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-extrabold text-strand-media-deep">
                1. Guided Support
              </span>
              <span className="rounded-full bg-strand-media px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                {diffGroups.guidedSupport.length}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Silent Hand, Red RAG, or quiz &lt; 60% — work with {liveTeacherName} first.
            </p>
            <div className="space-y-1.5">
              {diffGroups.guidedSupport.length === 0 ? (
                <p className="text-xs italic text-slate-500">No pupils currently flagged for guided support ✓</p>
              ) : (
                diffGroups.guidedSupport.map((m) => (
                  <div
                    key={m.student.code}
                    className="rounded-xl border border-red-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold text-slate-900 truncate">{m.student.displayName}</span>
                    <span className="font-mono text-xs font-bold text-strand-media-deep shrink-0">
                      {m.reason}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Group 2: Independent Core */}
          <div className="rounded-2xl border-2 border-strand-data/35 bg-strand-data-tint p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-extrabold text-strand-data-deep">
                2. Independent Core
              </span>
              <span className="rounded-full bg-strand-data px-2 py-0.5 font-mono text-xs font-extrabold text-slate-950">
                {diffGroups.independentCore.length}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Building secure mastery on the core lesson pathway &amp; simulator.
            </p>
            <div className="space-y-1.5">
              {diffGroups.independentCore.length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-300/80 dark:border-amber-700/60 bg-white/75 dark:bg-slate-900/60 px-3.5 py-4 text-center space-y-1">
                  <p className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                    No pupils in Independent Core yet
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Pupils appear here automatically once they submit Step 4 Traffic Light AfL or Quick Check scores.
                  </p>
                </div>
              ) : (
                diffGroups.independentCore.map((m) => (
                  <div
                    key={m.student.code}
                    className="rounded-xl border border-amber-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold text-slate-900 truncate">{m.student.displayName}</span>
                    <span className="font-mono text-xs font-bold text-strand-data-deep shrink-0">
                      {m.reason}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Group 3: Greater Depth Mentors */}
          <div className="rounded-2xl border-2 border-strand-programming/35 bg-strand-programming-tint p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-extrabold text-strand-programming-deep inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" />
                3. Greater Depth Mentors
              </span>
              <span className="rounded-full bg-strand-programming px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                {diffGroups.greaterDepthMentors.length}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              85%+ quiz / Verified Green — ready for Boss Challenge &amp; peer mentoring!
            </p>
            <div className="space-y-1.5">
              {diffGroups.greaterDepthMentors.length === 0 ? (
                <div className="rounded-xl border border-dashed border-emerald-300/80 dark:border-emerald-700/60 bg-white/75 dark:bg-slate-900/60 px-3.5 py-4 text-center space-y-1">
                  <p className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200">
                    No Greater Depth mentors yet
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Pupils reaching 85%+ quiz mastery or Verified Green will be suggested here as peer mentors.
                  </p>
                </div>
              ) : (
                diffGroups.greaterDepthMentors.map((m) => (
                  <div
                    key={m.student.code}
                    className="rounded-xl border border-emerald-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold text-slate-900 truncate">{m.student.displayName}</span>
                    <span className="font-mono text-xs font-bold text-strand-programming-deep shrink-0">
                      {m.reason}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
