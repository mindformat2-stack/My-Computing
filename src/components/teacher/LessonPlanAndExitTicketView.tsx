import { ClipboardList, Eye, EyeOff, Film, Printer, Scissors, ShieldCheck } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { resolveLessonMediaBundle } from '../../data/lessonMediaCatalog';
import { useAfLDatabase } from '../../services/dataService';
import type { Lesson, Unit } from '../../types/afl';
import {
  generateExitTicketQuestions,
  generateFormalLessonPlan,
} from '../../utils/awardsAndLabHelpers';
import { printDomElement } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { SafeLessonMediaStrip } from '../shared/SafeLessonMediaStrip';

interface LessonPlanAndExitTicketViewProps {
  lesson: Lesson;
  unit: Unit;
}

export function LessonPlanAndExitTicketView({
  lesson,
  unit,
}: LessonPlanAndExitTicketViewProps) {
  const db = useAfLDatabase();
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );
  const [subView, setSubView] = useState<'plan' | 'exit-ticket'>('plan');
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [showLessonVideo, setShowLessonVideo] = useState(false);
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  const mediaBundle = useMemo(
    () => resolveLessonMediaBundle(unit, lesson, db),
    [unit, lesson, db]
  );

  const plan = useMemo(
    () => generateFormalLessonPlan(lesson, unit, teacherProfile.displayName),
    [lesson, unit, teacherProfile.displayName]
  );
  const exitQuestions = useMemo(() => generateExitTicketQuestions(lesson, unit), [lesson, unit]);

  return (
    <div ref={printAreaRef} className="space-y-4">
      {/* Mode Switcher & Print Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubView('plan')}
            className={subView === 'plan' ? 'studio-tab-active' : 'studio-tab-inactive'}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>50-Min Lesson Plan</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('exit-ticket')}
            className={subView === 'exit-ticket' ? 'studio-tab-active' : 'studio-tab-inactive'}
          >
            <Scissors className="h-3.5 w-3.5" />
            <span>Printable Exit Tickets (4-up A4)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            printDomElement(printAreaRef.current, {
              title: `${unit.yearGroup} ${lesson.title} — ${subView === 'plan' ? 'Lesson Plan' : 'Exit Tickets'}`,
            })
          }
          className="studio-btn-primary py-1.5 text-xs"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>{subView === 'plan' ? 'Print Lesson Plan' : 'Print 4 Exit Slips'}</span>
        </button>
      </div>

      {/* VIEW 1: FORMAL 50-MINUTE LESSON PLAN */}
      {subView === 'plan' && (
        <article className="print-report-page rounded-2xl border-2 border-slate-300 bg-white p-5 space-y-5 text-slate-900">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-strand-systems-deep pb-3">
            <div>
              <p className="text-xs font-bold text-strand-systems-deep">{plan.header.school}</p>
              <h3 className="font-display text-lg font-extrabold text-slate-950">
                {plan.header.lessonTitle}
              </h3>
              <p className="text-xs font-medium text-slate-600">
                {plan.header.yearGroup} · {plan.header.term} · {plan.header.unitTitle}
              </p>
            </div>
            <div className="text-right text-xs text-slate-700">
              <p className="font-bold">{plan.header.teacher}</p>
              <p>{plan.header.duration} · {plan.header.softwareTool}</p>
              <p className="text-strand-systems-deep font-semibold">{plan.header.labSetup}</p>
            </div>
          </header>

          {/* Visual Teaching Reference Strip (Printable + Screen Video Preview) */}
          <div className="hs-keep-together grid grid-cols-1 gap-3 sm:grid-cols-12 items-center rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="sm:col-span-4 overflow-hidden rounded-lg border border-slate-200 bg-white">
              <img
                src={mediaBundle.heroImage}
                alt={mediaBundle.heroAlt}
                loading="lazy"
                decoding="async"
                className="aspect-video w-full object-cover"
              />
            </div>
            {mediaBundle.blueprintSvg && (
              <div className="sm:col-span-4 overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                <img
                  src={mediaBundle.blueprintSvg}
                  alt={`${unit.title} concept diagram`}
                  loading="lazy"
                  decoding="async"
                  className="aspect-video w-full object-contain"
                />
              </div>
            )}
            <div className={`${mediaBundle.blueprintSvg ? 'sm:col-span-4' : 'sm:col-span-8'} space-y-2 text-xs`}>
              <p className="font-bold text-slate-900">Visual Teaching Aid</p>
              <p className="text-slate-600 leading-relaxed">{mediaBundle.captionEn}</p>
              <button
                type="button"
                onClick={() => setShowLessonVideo((v) => !v)}
                className="no-print inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-strand-programming px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
              >
                <Film className="h-3.5 w-3.5" />
                <span>{showLessonVideo ? 'Hide Lesson Video' : 'Watch 1-Min Lesson Video'}</span>
              </button>
            </div>
          </div>

          {showLessonVideo && (
            <div className="no-print">
              <SafeLessonMediaStrip unit={unit} lesson={lesson} mode="compact" defaultTab="video" />
            </div>
          )}

          {/* Learning Objective & Success Criteria */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-3.5">
              <p className="text-xs font-extrabold text-strand-systems-deep uppercase">Learning Objective</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{plan.learningObjective}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-extrabold text-slate-700 uppercase">Success Criteria</p>
              <ul className="mt-1 space-y-1 text-xs text-slate-800">
                {plan.successCriteria.map((sc, idx) => (
                  <li key={idx}>• {sc}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* National Curriculum (KS2) Statutory Alignment & Online Safety Thread */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-300 bg-slate-50/80 p-3.5">
              <p className="text-xs font-extrabold text-slate-900 uppercase">
                MyComputing · Curriculum Standards Alignment
              </p>
              <ul className="mt-1 space-y-1 text-xs leading-relaxed text-slate-700">
                {plan.ncObjectives.map((obj, idx) => (
                  <li key={idx}>• {obj}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-strand-programming-tint/60 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-strand-programming-deep uppercase">
                <ShieldCheck className="h-3.5 w-3.5 text-strand-programming-deep" />
                <span>Online Safety &amp; Digital Citizenship</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-strand-programming-deep">
                {plan.onlineSafetyLink}
              </p>
            </div>
          </div>

          {/* 4-Phase Timing Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-300">
              <thead className="bg-slate-100 font-bold text-slate-800">
                <tr>
                  <th className="border border-slate-300 px-3 py-2 w-36">Phase &amp; Time</th>
                  <th className="border border-slate-300 px-3 py-2">Teacher Modelling &amp; Facilitation</th>
                  <th className="border border-slate-300 px-3 py-2">Pupil Activity (25-PC Lab)</th>
                </tr>
              </thead>
              <tbody>
                {plan.timings.map((row) => (
                  <tr key={row.phase} className="align-top">
                    <td className="border border-slate-300 px-3 py-2 font-bold text-strand-systems-deep">
                      <p>{row.phase}</p>
                      <p className="font-mono text-xs text-slate-500">{row.minutes}</p>
                    </td>
                    <td className="border border-slate-300 px-3 py-2 leading-relaxed text-slate-800">
                      {row.teacherActions}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 leading-relaxed text-slate-800">
                      {row.pupilActions}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Differentiation Grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-3">
              <p className="text-xs font-extrabold text-amber-950">SEN / EAL &amp; Guided Support</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-800">
                {plan.differentiation.support}
              </p>
            </div>
            <div className="rounded-xl border border-blue-300 bg-strand-systems-tint/60 p-3">
              <p className="text-xs font-extrabold text-strand-systems-deep">Core Expected</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-800">
                {plan.differentiation.core}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-3">
              <p className="text-xs font-extrabold text-emerald-950">Greater Depth Stretch</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-800">
                {plan.differentiation.greaterDepth}
              </p>
            </div>
          </div>

          {/* Key Vocab & Plenary */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-slate-200 pt-3">
            <div>
              <p className="text-xs font-extrabold text-slate-800 mb-1">Key Vocabulary</p>
              <p className="text-xs text-slate-700 leading-relaxed">
                {plan.keyVocabulary.map((v) => v.term).join(' · ')}
              </p>
            </div>
            <div>
              <p className="text-xs font-extrabold text-slate-800 mb-1">Assessment Plenary Question</p>
              <p className="text-xs text-slate-700 italic">“{plan.plenaryCheck}”</p>
            </div>
          </div>
        </article>
      )}

      {/* VIEW 2: 4-UP PRINTABLE EXIT TICKET SLIPS */}
      {subView === 'exit-ticket' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs no-print">
            <span className="font-semibold text-slate-700">
              Prints 4 ready-to-cut Exit Ticket slips per A4 sheet — ideal for end-of-lesson AfL checks.
            </span>
            <button
              type="button"
              onClick={() => setShowAnswerKey((prev) => !prev)}
              className="studio-btn-secondary py-1 text-xs"
            >
              {showAnswerKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showAnswerKey ? 'Hide Teacher Key' : 'Show Teacher Key'}</span>
            </button>
          </div>

          {showAnswerKey && (
            <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-4 space-y-1.5 text-xs no-print">
              <p className="font-extrabold text-emerald-950">Teacher Quick Answer Key (Not Printed on Slips)</p>
              {exitQuestions.map((q) => (
                <p key={q.number} className="text-emerald-900">
                  <strong>Q{q.number}:</strong> {q.answerKey}
                </p>
              ))}
            </div>
          )}

          <div className="print-exit-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((slipNum) => (
              <div
                key={slipNum}
                className="print-exit-slip rounded-xl border-2 border-dashed border-slate-400 bg-white p-4 space-y-3 text-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-xs">
                  <div>
                    <p className="font-display font-extrabold text-ink-primary">
                      MyComputing Exit Ticket
                    </p>
                    <p className="text-xs text-slate-600">
                      {unit.yearGroup} · L{lesson.lessonNumber}: {lesson.title}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <p>Name: __________________</p>
                    <p>Class / PC: ____________</p>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  {exitQuestions.map((q) => (
                    <div key={q.number} className="space-y-1">
                      <p className="font-bold text-slate-900">
                        {q.number}. {q.prompt}
                      </p>
                      {q.options ? (
                        <div className="grid grid-cols-1 gap-1 pl-3 text-xs text-slate-800">
                          {q.options.map((opt, oi) => (
                            <p key={oi}>
                              [ ] {String.fromCharCode(65 + oi)}. {opt}
                            </p>
                          ))}
                        </div>
                      ) : (
                        <div className="h-7 border-b border-slate-300" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
