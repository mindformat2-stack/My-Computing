import { CheckCircle2, HeartHandshake, Lock, ShieldAlert, X } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { PUPIL_WORRY_OPTIONS } from '../../utils/ks2ExcellenceEngine';

interface PupilReportWorryModalProps {
  student: Student;
  compact?: boolean;
}

/**
 * Calm, child-friendly KS2 "Report a Digital Worry" button and modal.
 * Routes reports privately and immediately to the school's DSL Safeguarding Queue.
 */
export function PupilReportWorryModal({ student, compact = false }: PupilReportWorryModalProps) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(PUPIL_WORRY_OPTIONS[0].id);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleClose = useCallback(() => {
    setOpen(false);
    setSubmitted(false);
    setNote('');
  }, []);

  useEscapeKey(open, handleClose);
  useLockBodyScroll(open);

  const handleSubmit = () => {
    const option =
      PUPIL_WORRY_OPTIONS.find((o) => o.id === selectedId) ?? PUPIL_WORRY_OPTIONS[0];
    dataService.submitPupilDigitalWorry({
      studentCode: student.code,
      studentName: student.displayName,
      className: student.className,
      categoryLabel: option.label,
      optionalNote: note,
    });
    setSubmitted(true);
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
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-amber-300/90 bg-amber-50/80 px-3 py-2 text-xs font-extrabold text-amber-950 transition hover:bg-amber-100"
          title="Send a private digital safety worry to your Computing Teacher & Safeguarding Lead"
        >
          <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0" />
          <span>Report a Worry</span>
        </button>
      ) : (
        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 border border-amber-200">
              <HeartHandshake className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold text-slate-900">
                Need Help or Saw Something Worrying Online?
              </p>
              <p className="text-xs text-slate-600">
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
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-extrabold text-amber-900 shadow-xs transition hover:bg-amber-100/70"
          >
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            Report a Digital Worry
          </button>
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pupil-worry-title"
          onClick={handleClose}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                  <HeartHandshake className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="pupil-worry-title"
                    className="font-display text-lg font-extrabold text-slate-900"
                  >
                    Report a Digital Worry
                  </h2>
                  <p className="text-xs text-slate-600">
                    You did the right thing by speaking up. Only trusted school adults see this.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close Digital Worry dialog"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {submitted ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 text-center space-y-3">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <h3 className="font-display text-base font-extrabold text-emerald-950">
                  Thank you, {student.firstName || student.displayName.split(' ')[0]}. Your worry has been sent safely.
                </h3>
                <p className="text-xs text-emerald-900 leading-relaxed">
                  Your teacher and our Designated Safeguarding Lead have been alerted privately.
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
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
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
                              ? 'border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-200'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <p className="text-xs font-extrabold text-slate-900">{opt.label}</p>
                          <p className="text-[11px] text-slate-600 mt-0.5">{opt.helperText}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pupil-worry-note"
                    className="block text-xs font-extrabold uppercase tracking-wider text-slate-500"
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
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                  />
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  Private &amp; confidential — classmates cannot see anything you send here.
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="studio-btn-secondary min-h-[44px] px-4 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="studio-btn-primary min-h-[44px] px-5 text-xs"
                  >
                    Send Privately to My Teacher
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
