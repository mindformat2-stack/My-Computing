import { Award, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { ModalDialog } from '../shared/ModalDialog';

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
        `You scored ${score}/${SAFETY_QUIZ.length}. Please review your answers — you need at least 4/5 to unlock your Lab Licence!`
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
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-700/70 bg-emerald-50/80 dark:bg-emerald-950/45 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-strand-programming text-white">
              <Award className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-emerald-950 dark:text-emerald-100 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-strand-programming dark:text-emerald-400" />
                NIS Computing Lab Licence Active ({ACADEMIC_YEAR})
              </p>
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Signed by {existingPledge.signedName} · Online Safety Check {existingPledge.quizScore}/
                {existingPledge.quizTotal} ·{' '}
                {new Date(existingPledge.signedAt).toLocaleDateString('en-GB')}
              </p>
            </div>
          </div>
          <span className="rounded-lg border border-emerald-300 dark:border-emerald-600 bg-white dark:bg-slate-900 px-2.5 py-1 font-mono text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
            VERIFIED DIGITAL CITIZEN
          </span>
        </div>
      ) : (
        <div className="rounded-2xl border-2 border-strand-data/50 dark:border-amber-600/70 bg-strand-data-tint dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-data text-slate-950">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-data-deep dark:text-amber-300">
                Annual KS2 Online Safety Check · {ACADEMIC_YEAR}
              </p>
              <p className="font-display text-sm font-extrabold text-ink-primary dark:text-slate-100">
                Earn Your Computing Lab Licence
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Complete the 1-minute Online Safety Check and sign your digital pledge to activate your licence.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-strand-programming px-4 py-2 text-xs font-extrabold text-white hover:bg-strand-programming-deep shadow-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Complete Online Safety Check
          </button>
        </div>
      )}

      <ModalDialog
        open={open}
        onClose={closeModal}
        title="NIS Computing Lab Licence Check"
        subtitle={`KS2 Acceptable Use & Online Safety Licence · ${ACADEMIC_YEAR}`}
        maxWidthClass="max-w-2xl"
        headerAccent={
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-programming-tint dark:bg-emerald-950 text-strand-programming-deep dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </span>
        }
        bodyClassName="p-5 sm:p-6"
      >
            <form onSubmit={handleComplete} className="space-y-5">
              {/* Step 1: 5 Golden Rules */}
              <div className="space-y-2">
                <h3 className="font-display text-sm font-extrabold text-ink-primary dark:text-slate-100">
                  1. Our 5 Golden Lab &amp; Online Safety Rules
                </h3>
                <ul className="space-y-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900/90 p-3.5 text-xs text-slate-800 dark:text-slate-200">
                  {PLEDGE_RULES.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-extrabold text-strand-systems dark:text-blue-400">{idx + 1}.</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
                <label className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/55 px-3.5 py-2.5 text-xs font-extrabold text-emerald-950 dark:text-emerald-100 cursor-pointer">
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
                <h3 className="font-display text-sm font-extrabold text-ink-primary dark:text-slate-100">
                  2. Quick 5-Question Online Safety Check (Score 4/5 or higher)
                </h3>
                <div className="space-y-2">
                  {SAFETY_QUIZ.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        <strong className="text-strand-systems dark:text-blue-400">Q{idx + 1}.</strong> {item.q}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [idx]: true }))}
                          className={`min-h-[44px] min-w-[64px] rounded-lg border px-3 py-1.5 text-xs font-extrabold ${
                            answers[idx] === true
                              ? 'border-strand-programming bg-strand-programming text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          True
                        </button>
                        <button
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [idx]: false }))}
                          className={`min-h-[44px] min-w-[64px] rounded-lg border px-3 py-1.5 text-xs font-extrabold ${
                            answers[idx] === false
                              ? 'border-strand-media bg-strand-media text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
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
                <label
                  htmlFor="esafety-pledge-signature"
                  className="block font-display text-sm font-extrabold text-ink-primary dark:text-slate-100"
                >
                  3. Sign Your Digital Safety Check
                </label>
                <input
                  id="esafety-pledge-signature"
                  aria-label="Type your name to sign your digital pledge"
                  type="text"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder={`Type your name (e.g. ${student.displayName})`}
                  className="studio-input w-full text-base sm:text-sm font-bold"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/65 px-3.5 py-2 text-xs font-bold text-rose-900 dark:text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-700 pt-3">
                <button
                  type="button"
                  onClick={closeModal}
                  className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-strand-programming px-5 py-2 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
                >
                  <Award className="h-4 w-4" />
                  Unlock My Computing Lab Licence
                </button>
              </div>
            </form>
      </ModalDialog>
    </>
  );
}
