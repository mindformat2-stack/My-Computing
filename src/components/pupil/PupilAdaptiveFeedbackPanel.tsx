import {
  ArrowRight,
  Award,
  CheckCircle2,
  Coins,
  Compass,
  Lightbulb,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import { useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, Student } from '../../types/afl';
import { BEHAVIOUR_LEVEL_META } from '../../utils/smartAutomationEngine';

interface PupilAdaptiveFeedbackPanelProps {
  student: Student;
  activeLesson: Lesson | null;
  onJumpToAction?: (action: 'simulator' | 'wordwall' | 'studio') => void;
}

export function PupilAdaptiveFeedbackPanel({
  student,
  activeLesson,
  onJumpToAction,
}: PupilAdaptiveFeedbackPanelProps) {
  const db = useAfLDatabase();
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const [dirtDrafts, setDirtDrafts] = useState<Record<string, string>>({});

  const flashToast = (msg: string) => {
    setRewardToast(msg);
    window.setTimeout(() => setRewardToast(null), 3200);
  };

  // 1. Live RAG-Tailored Adaptive Pack for the pupil's active lesson (or most recent lesson pack)
  const activePack =
    (activeLesson
      ? (db.settings.schedule.adaptiveRagPacks ?? []).find(
          (p) => p.studentCode === student.code && p.lessonId === activeLesson.id
        )
      : null) ??
    (db.settings.schedule.adaptiveRagPacks ?? []).find((p) => p.studentCode === student.code) ??
    null;

  // 2. Teacher Structured WWW / EBI Feedback for this pupil
  const feedbackList = (db.settings.schedule.lessonFeedback ?? [])
    .filter((f) => f.studentCode === student.code)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);

  // 3. Positive Behaviour Commendations ONLY (strictly L1 / L2; never expose L3 / L4 teacher pastoral notes)
  const commendations = (db.settings.schedule.behaviourRecords ?? [])
    .filter(
      (b) =>
        b.studentCode === student.code &&
        (b.level === 'exemplary' || b.level === 'good')
    )
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .slice(0, 2);

  if (!activePack && feedbackList.length === 0 && commendations.length === 0) {
    return null;
  }

  const packTheme =
    activePack?.rag === 'red'
      ? {
          cardCls: 'house-card-red border-[#E04E32]/35 bg-[#FFF1EE]/65',
          badgeCls: 'bg-[#E04E32] text-white',
          badgeText: 'Red RAG · Starter Scaffold Sent Automatically',
          btnCls: 'bg-[#E04E32] hover:bg-[#B2361F] text-white',
        }
      : activePack?.rag === 'amber'
        ? {
            cardCls: 'house-card-yellow border-[#D98A16]/35 bg-[#FFF8EB]/70',
            badgeCls: 'bg-[#D98A16] text-white',
            badgeText: 'Amber RAG · Confidence Booster Sent Automatically',
            btnCls: 'bg-[#D98A16] hover:bg-[#9A5D0A] text-white',
          }
        : {
            cardCls: 'house-card-green border-[#0F8B6D]/35 bg-[#ECFBF6]/70',
            badgeCls: 'bg-[#0F8B6D] text-white',
            badgeText: 'Green RAG · Greater Depth Stretch Sent Automatically',
            btnCls: 'bg-[#0F8B6D] hover:bg-[#0B6650] text-white',
          };

  const actionLabel =
    activePack?.recommendedAction === 'simulator'
      ? 'Open Lesson Simulator'
      : activePack?.recommendedAction === 'wordwall'
        ? 'Open Word Wall'
        : 'Open Creative Studio';

  return (
    <div className="space-y-4">
      {rewardToast && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#0F8B6D]/40 bg-[#ECFBF6] px-3.5 py-2 text-xs font-extrabold text-[#0B6650] shadow-xs">
          <Coins className="h-4 w-4 text-[#D98A16]" />
          {rewardToast}
        </div>
      )}

      {/* 1. Automated RAG Explanation & Activity Pack */}
      {activePack && (
        <section className={`rounded-2xl border p-5 shadow-xs space-y-3 ${packTheme.cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${packTheme.badgeCls}`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {packTheme.badgeText}
            </span>
            {activePack.completedByPupil && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0B6650] border border-[#0F8B6D]/30">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Activity Done (+15 Coins Earned)
              </span>
            )}
          </div>

          <div>
            <h3 className="font-display text-lg font-extrabold text-[#111827]">
              {activePack.activityTitle}
            </h3>
            <p className="mt-1 text-sm font-medium text-slate-800 leading-relaxed">
              {activePack.explanation}
            </p>
          </div>

          <ol className="space-y-1.5 rounded-xl border border-slate-200/80 bg-white/90 p-3.5 text-xs text-slate-800">
            {activePack.activitySteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#111827] text-[10px] font-extrabold text-white">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onJumpToAction && (
              <button
                type="button"
                onClick={() => onJumpToAction(activePack.recommendedAction)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${packTheme.btnCls}`}
              >
                <Compass className="h-3.5 w-3.5" />
                {actionLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}

            {!activePack.completedByPupil && (
              <button
                type="button"
                onClick={() => {
                  const ok = dataService.completeAdaptiveRagPack(activePack.id, student.code);
                  if (ok) {
                    flashToast('Awesome effort! +15 Coins & +15 XP added for finishing your RAG Activity Pack!');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F8B6D]/40 bg-white px-4 py-2 text-xs font-extrabold text-[#0B6650] hover:bg-[#ECFBF6]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Activity Done (+15 Coins)
              </button>
            )}
          </div>
        </section>
      )}

      {/* 2. Teacher WWW / EBI Feedback Loop */}
      {feedbackList.length > 0 && (
        <section className="house-card-blue rounded-2xl bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <ThumbsUp className="h-4 w-4 text-[#2554D4]" />
            <h3 className="font-display text-base font-extrabold text-[#111827]">
              Teacher Feedback (What Went Well &amp; Even Better If)
            </h3>
          </div>
          <div className="space-y-2.5">
            {feedbackList.map((fb) => (
              <div
                key={fb.id}
                className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#111827]">
                    {fb.lessonTitle} · From {fb.createdBy}
                  </span>
                  {fb.acknowledgedByPupilAt ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFBF6] px-2.5 py-0.5 text-[11px] font-bold text-[#0B6650]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Checked &amp; Acted On
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        dataService.acknowledgeLessonFeedback(fb.id, student.code);
                        flashToast('Feedback checked! +10 Coins & +12 XP for acting on teacher feedback.');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2554D4] px-3 py-1 text-[11px] font-extrabold text-white hover:bg-[#1E44B3]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      I Read &amp; Acted on My Feedback! (+10 Coins)
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-800">
                  <strong className="text-[#0B6650]">What Went Well:</strong> {fb.www}
                </p>
                <p className="text-xs text-slate-800">
                  <strong className="text-[#9A5D0A]">Even Better If:</strong> {fb.ebi}
                </p>

                {/* Green-Pen DIRT Improvement Loop */}
                {fb.pupilResponseNote ? (
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50/80 px-3 py-2 text-xs text-emerald-950">
                    <span className="font-extrabold text-[#0B6650]">My Green-Pen Fix: </span>
                    {fb.pupilResponseNote}
                  </div>
                ) : (
                  <div className="pt-1 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={200}
                      value={dirtDrafts[fb.id] ?? ''}
                      onChange={(e) =>
                        setDirtDrafts((prev) => ({ ...prev, [fb.id]: e.target.value }))
                      }
                      placeholder="Write your Green-Pen fix (how you improved your work)…"
                      className="studio-input flex-1 bg-white py-1.5 px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const note = (dirtDrafts[fb.id] ?? '').trim();
                        if (!note) return;
                        const ok = dataService.submitPupilDirtResponse(fb.id, student.code, note);
                        if (ok) {
                          setDirtDrafts((prev) => ({ ...prev, [fb.id]: '' }));
                          flashToast('Green-Pen Fix sent to your teacher! +18 Coins & +20 XP!');
                        }
                      }}
                      disabled={!(dirtDrafts[fb.id] ?? '').trim()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F8B6D] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#0B6650] disabled:opacity-40 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Show My Fix (+18 Coins)
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Positive Behaviour Commendations (L1 / L2 Only) */}
      {commendations.length > 0 && (
        <section className="house-card-yellow rounded-2xl bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 mb-2">
            <Award className="h-4 w-4 text-[#D98A16]" />
            <h3 className="font-display text-sm font-extrabold text-[#111827]">
              Computing Lab Citizenship Commendations
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {commendations.map((c) => {
              const meta = BEHAVIOUR_LEVEL_META[c.level];
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-3 text-xs space-y-1"
                >
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.pillCls}`}
                  >
                    {meta.shortLabel}
                  </span>
                  <p className="font-bold text-[#111827]">{c.category}</p>
                  {c.comment && <p className="text-slate-600">{c.comment}</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
