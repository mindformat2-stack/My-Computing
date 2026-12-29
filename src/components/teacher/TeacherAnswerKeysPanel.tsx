import { BookOpenCheck, CheckCircle2, KeyRound, Printer, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getPrimmTraceForUnit, getUnitParsonsPuzzle } from '../../data/unitParsonsAndTraceBank';
import { useAfLDatabase } from '../../services/dataService';
import type { BugQuestion, MatchPair, QuizQuestion, SequenceQuestion, YearGroup } from '../../types/afl';
import { isBugQuestion, isMatchPair, isQuizQuestion, isSequenceQuestion } from '../../utils/aflHelpers';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

interface TeacherAnswerKeysPanelProps {
  teacherName?: string;
}

/**
 * Strictly Teacher-Only Answer Keys & Mark Schemes Panel.
 * Mounted ONLY inside the Teacher Resources Library — never exposed to pupils.
 */
export function TeacherAnswerKeysPanel({ teacherName = 'Teacher' }: TeacherAnswerKeysPanelProps) {
  const db = useAfLDatabase();
  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const yearUnits = useMemo(
    () => db.units.filter((u) => !u.isArchived && u.yearGroup === selectedYear),
    [db.units, selectedYear]
  );
  const [selectedUnitId, setSelectedUnitId] = useState<string>(yearUnits[0]?.id ?? '');
  const activeUnit = useMemo(
    () => yearUnits.find((u) => u.id === selectedUnitId) ?? yearUnits[0] ?? null,
    [yearUnits, selectedUnitId]
  );
  const unitLessons = useMemo(
    () =>
      db.lessons
        .filter((l) => l.unitId === (activeUnit?.id ?? ''))
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [db.lessons, activeUnit]
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const activeLesson = useMemo(
    () => unitLessons.find((l) => l.id === selectedLessonId) ?? unitLessons[0] ?? null,
    [unitLessons, selectedLessonId]
  );

  const parsedItems = useMemo(() => {
    if (!activeLesson) {
      return {
        quizzes: [] as QuizQuestion[],
        matches: [] as MatchPair[],
        bugs: [] as BugQuestion[],
        sequences: [] as SequenceQuestion[],
        custom: [] as Array<{ prompt: string; answer: string; explanation: string }>,
      };
    }
    const quizzes = activeLesson.gameData.filter(isQuizQuestion);
    const matches = activeLesson.gameData.filter(isMatchPair);
    const bugs = activeLesson.gameData.filter(isBugQuestion);
    const sequences = activeLesson.gameData.filter(isSequenceQuestion);
    const custom = (db.settings.schedule.customQuestionsByLesson?.[activeLesson.id] ?? [])
      .filter((q) => q.active)
      .map((q) => ({
        prompt: q.prompt,
        answer: q.options[q.correctIndex] ?? '',
        explanation: q.misconceptionTag
          ? `Target misconception: ${q.misconceptionTag} (${q.bloomLevel})`
          : `Teacher-authored question (${q.bloomLevel})`,
      }));
    return { quizzes, matches, bugs, sequences, custom };
  }, [activeLesson, db.settings.schedule.customQuestionsByLesson]);

  const parsons = useMemo(
    () => (activeUnit ? getUnitParsonsPuzzle(activeUnit, activeUnit.yearGroup) : null),
    [activeUnit]
  );
  const primmTrace = useMemo(
    () => (activeUnit ? getPrimmTraceForUnit(activeUnit.id) : null),
    [activeUnit]
  );

  const buildPrintableAnswerKeyHtml = () => {
    if (!activeUnit || !activeLesson) return '<p>No lesson selected.</p>';
    const sections: string[] = [];
    if (parsedItems.quizzes.length > 0) {
      sections.push(
        `<h3>Lesson Verification Quiz Answers</h3><ol>${parsedItems.quizzes
          .map(
            (q) =>
              `<li style="margin-bottom:8px;"><strong>${escapePrintHtml(q.prompt)}</strong><br/><span style="color:#065F46;font-weight:700;">Answer: ${escapePrintHtml(q.options[q.correctIndex] ?? '')}</span><br/><span style="color:#475569;font-size:12px;">${escapePrintHtml(q.explanation)}</span></li>`
          )
          .join('')}</ol>`
      );
    }
    if (parsedItems.matches.length > 0) {
      sections.push(
        `<h3>Concept Matching Answer Key</h3><ul>${parsedItems.matches
          .map(
            (m) =>
              `<li><strong>${escapePrintHtml(m.left)}</strong> &rarr; ${escapePrintHtml(m.right)}</li>`
          )
          .join('')}</ul>`
      );
    }
    if (parsedItems.bugs.length > 0) {
      sections.push(
        `<h3>Debugging / Spot-the-Bug Answers</h3><ol>${parsedItems.bugs
          .map(
            (b) =>
              `<li><strong>${escapePrintHtml(b.prompt)}</strong><br/>Faulty Line ${b.bugLineIndex + 1}: <code>${escapePrintHtml(b.codeLines[b.bugLineIndex] ?? '')}</code><br/><span style="color:#065F46;font-weight:700;">Reason: ${escapePrintHtml(b.reasonOptions[b.correctReasonIndex] ?? '')}</span></li>`
          )
          .join('')}</ol>`
      );
    }
    if (parsedItems.sequences.length > 0) {
      sections.push(
        `<h3>Sequencing Correct Order</h3>${parsedItems.sequences
          .map(
            (s) =>
              `<p><strong>${escapePrintHtml(s.prompt)}</strong></p><ol>${s.steps
                .map((st) => `<li>${escapePrintHtml(st)}</li>`)
                .join('')}</ol>`
          )
          .join('')}`
      );
    }
    if (parsons) {
      sections.push(
        `<h3>Unit Parsons Block Puzzle Correct Order (${escapePrintHtml(parsons.title)})</h3><ol>${parsons.ordered
          .map((st) => `<li>${escapePrintHtml(st.label)}</li>`)
          .join('')}</ol>`
      );
    }
    if (primmTrace) {
      sections.push(
        `<h3>PRIMM Variable Trace Answer (${escapePrintHtml(primmTrace.title)})</h3><p><strong>${escapePrintHtml(primmTrace.question)}</strong></p><p style="color:#065F46;font-weight:700;">Correct Answer: ${escapePrintHtml(primmTrace.options[primmTrace.correctIndex] ?? '')}</p><p>${escapePrintHtml(primmTrace.explanation)}</p>`
      );
    }

    return `
      <div class="hs-body">
        <div class="hs-callout-vermilion">
          <strong>Confidential · Staff Answer Key Only</strong> — For Computing Department moderation &amp; live marking (not shown to pupils).
        </div>
        <div class="hs-meta-strip">
          <div class="hs-meta-cell"><span class="hs-meta-label">Year Group</span><span class="hs-meta-val">${escapePrintHtml(activeUnit.yearGroup)}</span></div>
          <div class="hs-meta-cell"><span class="hs-meta-label">Unit</span><span class="hs-meta-val">${escapePrintHtml(activeUnit.title)}</span></div>
          <div class="hs-meta-cell"><span class="hs-meta-label">Lesson</span><span class="hs-meta-val">Lesson ${activeLesson.lessonNumber}: ${escapePrintHtml(activeLesson.title)}</span></div>
          <div class="hs-meta-cell"><span class="hs-meta-label">Prepared By</span><span class="hs-meta-val">${escapePrintHtml(teacherName)}</span></div>
        </div>
        ${sections.join('<hr style="margin:14px 0;border:none;border-top:1px solid #cbd5e1;"/>')}
      </div>
    `;
  };

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-media-tint border border-red-200 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-strand-media-deep">
            <ShieldCheck className="h-3.5 w-3.5 text-strand-media-deep" />
            Teacher-Only Answer Keys · Hidden From Pupils
          </span>
          <h3 className="mt-1 font-display text-lg font-extrabold text-ink-primary">
            Complete Lesson Answer Keys, Explanations &amp; Activity Solutions
          </h3>
          <p className="text-xs text-slate-600">
            Review every quiz, matching, debugging, sequencing, Parsons puzzle, and PRIMM trace answer for rapid live marking and whole-class feedback.
          </p>
        </div>

        <div className="studio-btn-row">
          <button
            type="button"
            onClick={() =>
              printHtmlDocument({
                title: `Answer Key — ${activeUnit?.title ?? 'Unit'} (Lesson ${activeLesson?.lessonNumber ?? 1})`,
                subtitle: `${activeUnit?.yearGroup ?? 'KS2'} · ${activeLesson?.title ?? ''}`,
                documentType: 'Confidential Staff Answer Key',
                bodyHtml: buildPrintableAnswerKeyHtml(),
              })
            }
            className="studio-btn-primary studio-btn-sm text-xs"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" />
            <span>Print Answer Key</span>
          </button>
          <SaveToDriveButton
            fileName={`Teacher_Answer_Key_${activeUnit?.id ?? 'unit'}_L${activeLesson?.lessonNumber ?? 1}.html`}
            getContent={buildPrintableAnswerKeyHtml}
            category="exam"
            savedBy={teacherName}
            compact
            label="Save Key to Drive"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Year Group</label>
          <PrismSelect
            value={selectedYear}
            onChange={(e) => {
              setSelectedYear(e.target.value as YearGroup);
              setSelectedUnitId('');
              setSelectedLessonId('');
            }}
            className="studio-input w-full py-2 px-3 text-xs font-bold"
          >
            {YEAR_GROUPS.map((yg) => (
              <option key={yg} value={yg}>
                {yg}
              </option>
            ))}
          </PrismSelect>
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Curriculum Unit</label>
          <PrismSelect
            value={activeUnit?.id ?? ''}
            onChange={(e) => {
              setSelectedUnitId(e.target.value);
              setSelectedLessonId('');
            }}
            className="studio-input w-full py-2 px-3 text-xs font-bold"
          >
            {yearUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.term} · {u.title}
              </option>
            ))}
          </PrismSelect>
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Lesson</label>
          <PrismSelect
            value={activeLesson?.id ?? ''}
            onChange={(e) => setSelectedLessonId(e.target.value)}
            className="studio-input w-full py-2 px-3 text-xs font-bold"
          >
            {unitLessons.map((l) => (
              <option key={l.id} value={l.id}>
                L{l.lessonNumber}: {l.title}
              </option>
            ))}
          </PrismSelect>
        </div>
      </div>

      {/* Answers Display */}
      {activeLesson && (
        <div className="space-y-4">
          {parsedItems.quizzes.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-2.5">
              <div className="font-display text-sm font-extrabold text-strand-systems-deep inline-flex items-center gap-1.5">
                <KeyRound className="h-4 w-4" />
                Verification Quiz Answers ({parsedItems.quizzes.length})
              </div>
              <div className="space-y-2.5">
                {parsedItems.quizzes.map((q, idx) => (
                  <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1">
                    <div className="font-extrabold text-ink-primary">
                      Q{idx + 1}. {q.prompt}
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 border border-emerald-300 px-2.5 py-1 font-extrabold text-emerald-950">
                      <CheckCircle2 className="h-3.5 w-3.5 text-strand-programming shrink-0" />
                      Correct Answer: {q.options[q.correctIndex]}
                    </div>
                    <p className="text-slate-600">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {parsedItems.matches.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-2">
              <div className="font-display text-sm font-extrabold text-strand-programming-deep">
                Matching Activity Pairs ({parsedItems.matches.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                {parsedItems.matches.map((m) => (
                  <div key={m.id} className="rounded-lg border border-emerald-200 bg-white p-2.5">
                    <strong className="text-ink-primary">{m.left}</strong>
                    <span className="mx-1.5 text-emerald-700 font-bold">→</span>
                    <span className="text-slate-700">{m.right}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {parsedItems.bugs.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-2.5">
              <div className="font-display text-sm font-extrabold text-strand-media-deep">
                Spot-the-Bug Solutions ({parsedItems.bugs.length})
              </div>
              {parsedItems.bugs.map((b, idx) => (
                <div key={b.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1.5">
                  <div className="font-extrabold text-ink-primary">
                    Bug {idx + 1}: {b.prompt}
                  </div>
                  <div className="font-mono text-xs rounded bg-strand-media-tint border border-red-200 px-2.5 py-1 text-strand-media-deep">
                    Faulty Line {b.bugLineIndex + 1}: {b.codeLines[b.bugLineIndex]}
                  </div>
                  <div className="font-bold text-emerald-900">
                    Correct Reason: {b.reasonOptions[b.correctReasonIndex]}
                  </div>
                  <p className="text-slate-600">{b.explanation}</p>
                </div>
              ))}
            </div>
          )}

          {parsedItems.sequences.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-2.5">
              <div className="font-display text-sm font-extrabold text-strand-systems-deep">
                Sequence Builder Correct Order ({parsedItems.sequences.length})
              </div>
              {parsedItems.sequences.map((s) => (
                <div key={s.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1.5">
                  <div className="font-extrabold text-ink-primary">{s.prompt}</div>
                  <ol className="list-decimal list-inside space-y-1 text-emerald-950 font-semibold">
                    {s.steps.map((st, i) => (
                      <li key={i}>{st}</li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}

          {/* Unit Parsons & PRIMM Trace Keys */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {parsons && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 text-xs space-y-2">
                <div className="font-display text-sm font-extrabold text-strand-systems-deep inline-flex items-center gap-1.5">
                  <BookOpenCheck className="h-4 w-4" />
                  Unit Parsons Puzzle Order — {parsons.title}
                </div>
                <ol className="list-decimal list-inside space-y-1 font-semibold text-slate-800">
                  {parsons.ordered.map((step) => (
                    <li key={step.id}>{step.label}</li>
                  ))}
                </ol>
              </div>
            )}

            {primmTrace && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-xs space-y-2">
                <div className="font-display text-sm font-extrabold text-amber-950">
                  PRIMM Variable Trace Key — {primmTrace.title}
                </div>
                <pre className="rounded-lg bg-slate-900 text-amber-200 p-2.5 font-mono text-xs overflow-x-auto">
                  {primmTrace.codeLines.join('\n')}
                </pre>
                <div className="font-bold text-slate-900">{primmTrace.question}</div>
                <div className="font-extrabold text-emerald-900">
                  Answer: {primmTrace.options[primmTrace.correctIndex]}
                </div>
                <p className="text-slate-700">{primmTrace.explanation}</p>
              </div>
            )}
          </div>

          {parsedItems.custom.length > 0 && (
            <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/40 p-4 space-y-2 text-xs">
              <div className="font-display text-sm font-extrabold text-strand-systems-deep">
                Custom Teacher Question Bank Answers ({parsedItems.custom.length})
              </div>
              {parsedItems.custom.map((cq, i) => (
                <div key={i} className="rounded-lg border border-blue-200 bg-white p-2.5 space-y-1">
                  <div className="font-bold text-ink-primary">{cq.prompt}</div>
                  <div className="font-extrabold text-emerald-900">Answer: {cq.answer}</div>
                  {cq.explanation && <p className="text-slate-600">{cq.explanation}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
