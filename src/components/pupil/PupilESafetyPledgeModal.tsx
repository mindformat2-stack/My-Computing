import { Award, CheckCircle2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';

const ACADEMIC_YEAR = '2026-2027';

const PLEDGE_RULES = [
  'I will keep my pupil login code and passwords private and never log in as another student.',
  'I will treat every computer, keyboard, headset, and classmate with care and respect.',
  'I will only open websites and apps approved by my Computing teacher.',
  'I will never share personal information (full name, address, phone number, or photos) online.',
  'If anything on screen makes me feel worried, confused, or unsafe, I will tell a trusted adult immediately.',
];

const SAFETY_QUIZ: Array<{ q: string; answer: boolean }> = [
  {
    q: 'It is okay to share my MyComputing login code with my best friend if they forget theirs.',
    answer: false,
  },
  {
    q: 'If a pop-up or message online makes me feel uncomfortable, I should tell a teacher or parent straight away.',
    answer: true,
  },
  {
    q: 'Being kind and respectful in digital messages is just as important as in the classroom.',
    answer: true,
  },
  {
    q: 'I should stay logged into the school lab PC when leaving the room so the next person can use it.',
    answer: false,
  },
  {
    q: 'Checking with a trusted adult before downloading files keeps our school computers safe.',
    answer: true,
  },
];

interface PupilESafetyPledgeModalProps {
  student: Student;
}

export function PupilESafetyPledgeModal({ student }: PupilESafetyPledgeModalProps) {
  const db = useAfLDatabase();
  const [open, setOpen] = useState(false);
  const [agreedRules, setAgreedRules] = useState(false);
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  const [signature, setSignature] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const closeModal = useCallback(() => setOpen(false), []);
  useLockBodyScroll(open);
  useEscapeKey(open, closeModal);

  const existingPledge = useMemo(
    () =>
      (db.settings.schedule.esafetyPledges ?? []).find(
        (p) => p.studentCode === student.code && p.academicYear === ACADEMIC_YEAR
      ),
    [db.settings.schedule.esafetyPledges, student.code]
  );

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!agreedRules) {
      setErrorMsg('Please tick the box to agree to all 5 Computing Lab Safety Rules.');
      return;
    }
    if (Object.keys(answers).length < SAFETY_QUIZ.length) {
      setErrorMsg('Please answer all 5 quick True / False safety checks first.');
      return;
    }
    const score = SAFETY_QUIZ.reduce(
      (acc, item, idx) => acc + (answers[idx] === item.answer ? 1 : 0),
      0
    );
    if (score < 4) {
      setErrorMsg(
        `You scored ${score}/${SAFETY_QUIZ.length}. Please review your answers — you need at least 4/5 to unlock your Lab License!`
      );
      return;
    }
    if (!signature.trim()) {
      setErrorMsg('Type your first name in the digital signature box to sign your pledge.');
      return;
    }

    dataService.signESafetyPledge({
      studentCode: student.code,
      studentName: student.displayName,
      className: student.className,
      yearGroup: student.yearGroup,
      academicYear: ACADEMIC_YEAR,
      signedName: signature.trim(),
      quizScore: score,
      quizTotal: SAFETY_QUIZ.length,
    });
    setOpen(false);
  };

  return (
    <>
      {existingPledge ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-strand-programming text-white">
              <Award className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-strand-programming" />
                NIS Computing Lab License Active ({ACADEMIC_YEAR})
              </p>
              <p className="text-xs font-semibold text-emerald-800">
                Signed by {existingPledge.signedName} · E-Safety Check {existingPledge.quizScore}/
                {existingPledge.quizTotal} ·{' '}
                {new Date(existingPledge.signedAt).toLocaleDateString('en-GB')}
              </p>
            </div>
          </div>
          <span className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-emerald-900">
            VERIFIED DIGITAL CITIZEN
          </span>
        </div>
      ) : (
        <div className="rounded-2xl border-2 border-strand-data/50 bg-[#FFFBEB] px-4 py-3 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-data text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-data-deep">
                Annual KS2 E-Safety Pledge · {ACADEMIC_YEAR}
              </p>
              <p className="font-display text-sm font-extrabold text-ink-primary">
                Earn Your Official Computing Lab License!
              </p>
              <p className="text-xs text-slate-600">
                Complete the 1-minute E-Safety check and sign your digital pledge to activate your license.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-strand-programming px-4 py-2 text-xs font-extrabold text-white hover:bg-strand-programming-deep shadow-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Take Safety Pledge
          </button>
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="esafety-pledge-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="my-auto w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-[#0D1A3B] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-emerald-300" />
                <div>
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
                    KS2 Acceptable Use &amp; E-Safety License · {ACADEMIC_YEAR}
                  </p>
                  <h2 id="esafety-pledge-title" className="font-display text-base font-black">
                    NIS Computing Lab License Pledge
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close E-Safety Pledge"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleComplete} className="p-5 space-y-5">
              {/* Step 1: 5 Golden Rules */}
              <div className="space-y-2">
                <h3 className="font-display text-sm font-extrabold text-ink-primary">
                  1. Our 5 Golden Lab &amp; Online Safety Rules
                </h3>
                <ul className="space-y-1.5 rounded-xl border border-slate-200 bg-canvas p-3.5 text-xs text-slate-800">
                  {PLEDGE_RULES.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-extrabold text-strand-systems">{idx + 1}.</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
                <label className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-extrabold text-emerald-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedRules}
                    onChange={(e) => setAgreedRules(e.target.checked)}
                    className="h-4 w-4 rounded accent-strand-programming"
                  />
                  I promise to follow all 5 Computing Lab &amp; Online Safety rules every lesson.
                </label>
              </div>

              {/* Step 2: 5 Quick True/False Checks */}
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-extrabold text-ink-primary">
                  2. Quick 5-Question Safety Check (Score 4/5 or higher)
                </h3>
                <div className="space-y-2">
                  {SAFETY_QUIZ.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <p className="text-xs font-semibold text-slate-800">
                        <strong className="text-strand-systems">Q{idx + 1}.</strong> {item.q}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [idx]: true }))}
                          className={`rounded-lg border px-3 py-1 text-xs font-extrabold ${
                            answers[idx] === true
                              ? 'border-strand-programming bg-strand-programming text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          True
                        </button>
                        <button
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [idx]: false }))}
                          className={`rounded-lg border px-3 py-1 text-xs font-extrabold ${
                            answers[idx] === false
                              ? 'border-strand-media bg-strand-media text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          False
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 3: Digital Signature */}
              <div className="space-y-1.5">
                <label className="block font-display text-sm font-extrabold text-ink-primary">
                  3. Sign Your Digital Pledge
                </label>
                <input
                  type="text"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder={`Type your name (e.g. ${student.displayName})`}
                  className="studio-input w-full text-base sm:text-sm font-bold"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-900">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-strand-programming px-5 py-2 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
                >
                  <Award className="h-4 w-4" />
                  Unlock My Computing Lab License
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
