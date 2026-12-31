import { CheckCircle2, HeartHandshake, Loader2, Lock, ShieldAlert } from 'lucide-react';
import { useCallback, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { dataService } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { PUPIL_WORRY_OPTIONS } from '../../utils/ks2ExcellenceEngine';
import { ModalDialog } from '../shared/ModalDialog';

interface PupilReportWorryModalProps {
  student: Student;
  compact?: boolean;
}

/**
 * Calm, child-friendly KS2 "Report a Digital Worry" button and modal.
 * Routes reports privately and immediately to the school's DSL Safeguarding Queue
 * and pushes them in real time to signed-in teacher dashboards via the server API.
 */
export function PupilReportWorryModal({ student, compact = false }: PupilReportWorryModalProps) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(PUPIL_WORRY_OPTIONS[0].id);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [deliveredLive, setDeliveredLive] = useState(false);

  const handleClose = useCallback(() => {
    setOpen(false);
    setSubmitted(false);
    setSubmitting(false);
    setDeliveredLive(false);
    setNote('');
  }, []);

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    const option =
      PUPIL_WORRY_OPTIONS.find((o) => o.id === selectedId) ?? PUPIL_WORRY_OPTIONS[0];
    const localAlert = dataService.submitPupilDigitalWorry({
      studentCode: student.code,
      studentName: student.displayName,
      className: student.className,
      categoryLabel: option.label,
      optionalNote: note,
    });
    try {
      const res = await apiClient.submitPupilConcern({
        id: localAlert.id,
        studentCode: student.code,
        studentName: student.displayName,
        className: student.className,
        categoryLabel: option.label,
        optionalNote: note,
        source: 'pupil-worry',
        severity: 'tier2_dsl_urgent',
        reasons: localAlert.reasons,
        redactedExcerpt: localAlert.redactedExcerpt,
        createdAt: localAlert.createdAt,
      });
      setDeliveredLive(Boolean(res.ok));
    } catch {
      setDeliveredLive(false);
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  };

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setOpen(true);
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-amber-300/90 dark:border-amber-600/80 bg-amber-50/80 dark:bg-amber-950/60 px-3 py-2 text-xs font-extrabold text-amber-950 dark:text-amber-100 transition hover:bg-amber-100 dark:hover:bg-amber-900/70"
          title="Send a private digital safety worry to your Computing Teacher & Safeguarding Lead"
        >
          <ShieldAlert className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0" />
          <span>Report a Worry</span>
        </button>
      ) : (
        <div className="rounded-2xl border border-amber-200/90 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/45 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/70 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-700">
              <HeartHandshake className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold text-slate-900 dark:text-slate-100">
                Need Help or Saw Something Worrying Online?
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Tap to send a private message straight to your Computing Teacher &amp; Safeguarding Lead.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setOpen(true);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-600 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-extrabold text-amber-900 dark:text-amber-200 shadow-xs transition hover:bg-amber-100/70 dark:hover:bg-amber-950/70"
          >
            <ShieldAlert className="h-4 w-4 text-amber-700 dark:text-amber-300" />
            Report a Digital Worry
          </button>
        </div>
      )}

      <ModalDialog
        open={open}
        onClose={handleClose}
        title="Report a Digital Worry"
        subtitle="You did the right thing by speaking up. Only trusted school adults see this."
        maxWidthClass="max-w-lg"
        headerAccent={
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/70 text-amber-800 dark:text-amber-200">
            <HeartHandshake className="h-5 w-5" />
          </span>
        }
        bodyClassName="p-5 sm:p-6 space-y-4"
      >

            {submitted ? (
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/55 p-5 text-center space-y-3">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <h3 className="font-display text-base font-extrabold text-emerald-950 dark:text-emerald-100">
                  Thank you, {student.firstName || student.displayName.split(' ')[0]}. Your worry has been sent safely.
                </h3>
                <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                  {deliveredLive
                    ? 'Your Computing Teacher and Designated Safeguarding Lead have been alerted right away.'
                    : 'Your worry has been logged safely for your teacher and Designated Safeguarding Lead.'}{' '}
                  If you are in the classroom right now, you can also quietly raise your hand or
                  turn your monitor screen off while you wait.
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="studio-btn-primary min-h-[44px] px-5 text-xs"
                >
                  Back to My Learning
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    1. What happened? (Pick the closest one)
                  </p>
                  <div className="space-y-2">
                    {PUPIL_WORRY_OPTIONS.map((opt) => {
                      const active = selectedId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedId(opt.id)}
                          className={`w-full text-left rounded-xl border p-3 transition ${
                            active
                              ? 'border-strand-systems bg-strand-systems-tint dark:bg-blue-950/60 dark:border-blue-500 ring-2 ring-strand-systems/25'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{opt.label}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{opt.helperText}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pupil-worry-note"
                    className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    2. Tell your teacher a little more (Optional)
                  </label>
                  <textarea
                    id="pupil-worry-note"
                    rows={3}
                    maxLength={320}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="For example: which game, website, or PC number this happened on..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-strand-systems focus:outline-none focus:ring-2 focus:ring-strand-systems/25"
                  />
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                  Private &amp; confidential — classmates cannot see anything you send here.
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={submitting}
                    className="studio-btn-secondary min-h-[44px] px-4 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSubmit()}
                    disabled={submitting}
                    className="studio-btn-primary min-h-[44px] px-5 text-xs disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Sending Privately…
                      </>
                    ) : (
                      'Send Privately to My Teacher'
                    )}
                  </button>
                </div>
              </>
            )}
      </ModalDialog>
    </>
  );
}
