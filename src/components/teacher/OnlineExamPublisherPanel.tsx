import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Play,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { OnlineExamQuestion, TermId, YearGroup } from '../../types/afl';
import { isQuizQuestion } from '../../utils/aflHelpers';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import { computeBaselineToEndOfUnitDeltas } from '../../utils/schoolIntelligenceEngine';
import { PrismSelect } from '../shared/PrismSelect';

interface OnlineExamPublisherPanelProps {
  teacherName: string;
}

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export function OnlineExamPublisherPanel({ teacherName }: OnlineExamPublisherPanelProps) {
  const db = useAfLDatabase();
  const [yearGroup, setYearGroup] = useState<YearGroup>('Year 4');
  const [term, setTerm] = useState<TermId>(db.settings.schedule.activeTerm);
  const yearUnits = useMemo(
    () => db.units.filter((u) => !u.isArchived && u.yearGroup === yearGroup),
    [db.units, yearGroup]
  );
  const [unitId, setUnitId] = useState<string>(yearUnits[0]?.id ?? '');
  const effectiveUnitId = yearUnits.some((u) => u.id === unitId) ? unitId : yearUnits[0]?.id ?? '';

  const [examKind, setExamKind] = useState<'baseline' | 'end-of-unit'>('baseline');
  const [className, setClassName] = useState<string>('ALL');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(15);
  const [notice, setNotice] = useState<string | null>(null);

  const yearClasses = useMemo(
    () =>
      db.classStates
        .filter((c) => c.yearGroup === yearGroup)
        .map((c) => c.className)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [db.classStates, yearGroup]
  );

  const publishedExams = db.settings.schedule.publishedOnlineExams ?? [];
  const attempts = db.settings.schedule.onlineExamAttempts ?? [];

  const handlePublishAutoExam = () => {
    const unit = db.units.find((u) => u.id === effectiveUnitId);
    if (!unit) return;
    const unitLessons = db.lessons.filter((l) => l.unitId === unit.id);
    const pool: OnlineExamQuestion[] = [];

    let lastCorrectIdx: number | undefined;
    for (const lesson of unitLessons) {
      for (const q of lesson.gameData ?? []) {
        if (isQuizQuestion(q) && q.options.length >= 2) {
          const sliced = q.options.slice(0, 4);
          const safeCorrect = q.correctIndex < sliced.length ? q.correctIndex : 0;
          const shuf = shuffleQuestionOptions(sliced, safeCorrect, lastCorrectIdx);
          lastCorrectIdx = shuf.correctIndex;
          pool.push({
            id: `oq_${lesson.id}_${q.id}`,
            prompt: q.prompt,
            options: shuf.options,
            correctIndex: shuf.correctIndex,
            explanation: q.explanation,
          });
        }
      }
    }

    if (pool.length === 0) {
      setNotice('No quiz questions found in this unit yet — add questions in Lesson Plans first.');
      return;
    }

    const selectedQuestions = pool.slice(0, 10);
    const kindLabel = examKind === 'baseline' ? 'Baseline Check' : 'End-of-Unit Assessment';
    const created = dataService.publishOnlineExam({
      title: `${unit.title} — ${kindLabel}`,
      examKind,
      yearGroup,
      ...(className !== 'ALL' ? { className } : {}),
      term,
      unitId: unit.id,
      timeLimitMinutes,
      questions: selectedQuestions,
      publishedBy: teacherName,
      active: true,
    });
    setNotice(
      `Published "${created.title}" (${selectedQuestions.length} auto-graded questions) to ${
        className === 'ALL' ? `all ${yearGroup} pupils` : `Class ${className}`
      }.`
    );
  };

  const progressDeltas = useMemo(
    () =>
      effectiveUnitId
        ? computeBaselineToEndOfUnitDeltas(
            db,
            effectiveUnitId,
            className === 'ALL' ? undefined : className
          )
        : [],
    [db, effectiveUnitId, className]
  );

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-strand-systems">
            <ClipboardCheck className="h-4 w-4" />
            <span>In-App Online Assessment Runner (Auto-Graded)</span>
          </div>
          <h2 className="mt-0.5 font-display text-lg font-extrabold text-ink-primary">
            Publish Timed Baseline &amp; End-of-Unit Online Assessments
          </h2>
          <p className="text-xs text-ink-secondary">
            Pupils complete timed checks directly in MyComputing. End-of-Unit scores feed straight into the 25-mark term gradebook and calculate Baseline → End-of-Unit Progress Delta automatically.
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-extrabold text-emerald-900"
        >
          {notice}
        </div>
      )}

      {/* Quick Publisher Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 rounded-2xl border border-slate-200 bg-canvas/75 p-4">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Year Group</label>
          <PrismSelect
            value={yearGroup}
            onChange={(e) => {
              setYearGroup(e.target.value as YearGroup);
              setClassName('ALL');
            }}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            {YEAR_GROUPS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </PrismSelect>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Term</label>
          <PrismSelect
            value={term}
            onChange={(e) => setTerm(e.target.value as TermId)}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            {TERMS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </PrismSelect>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-600 mb-1">Unit</label>
          <PrismSelect
            value={effectiveUnitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            {yearUnits.map((u) => (
              <option key={u.id} value={u.id}>
                U{u.unitNumber}: {u.title}
              </option>
            ))}
          </PrismSelect>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Assessment Type</label>
          <PrismSelect
            value={examKind}
            onChange={(e) => setExamKind(e.target.value as 'baseline' | 'end-of-unit')}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            <option value="baseline">Baseline (Pre-Unit)</option>
            <option value="end-of-unit">End-of-Unit (/25)</option>
          </PrismSelect>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Target Class</label>
          <PrismSelect
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="studio-input w-full py-1.5 text-xs font-semibold"
          >
            <option value="ALL">All {yearGroup}</option>
            {yearClasses.map((c) => (
              <option key={c} value={c}>
                Class {c}
              </option>
            ))}
          </PrismSelect>
        </div>

        <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Clock className="h-4 w-4 text-strand-systems" />
            <span>Time limit:</span>
            {[10, 15, 20, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setTimeLimitMinutes(mins)}
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                  timeLimitMinutes === mins
                    ? 'bg-strand-systems text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handlePublishAutoExam}
            className="inline-flex items-center gap-2 rounded-xl bg-strand-systems px-4 py-2 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
          >
            <Plus className="h-4 w-4" />
            <span>Publish Online Assessment</span>
          </button>
        </div>
      </div>

      {/* Published Online Exams List */}
      {publishedExams.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Published Online Assessments ({publishedExams.length})
          </h3>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {publishedExams.slice(0, 8).map((ex) => {
              const count = attempts.filter((a) => a.examId === ex.id).length;
              return (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-xs font-extrabold uppercase ${
                          ex.examKind === 'baseline'
                            ? 'bg-amber-50 text-amber-900 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {ex.examKind}
                      </span>
                      <span className="font-display text-xs font-extrabold text-ink-primary truncate">
                        {ex.title}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {ex.className ? `Class ${ex.className}` : ex.yearGroup} · {ex.questions.length} Qs ·{' '}
                      {ex.timeLimitMinutes}m · {count} completed
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dataService.toggleOnlineExamActive(ex.id, !ex.active)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-extrabold ${
                      ex.active
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {ex.active ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{ex.active ? 'Live' : 'Paused'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Baseline -> End-of-Unit Progress Delta Table */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
          <TrendingUp className="h-4 w-4" />
          <span>Baseline → End-of-Unit Progress Delta ({progressDeltas.length} pupils)</span>
        </div>
        {progressDeltas.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-500">
            Publish a Baseline and End-of-Unit assessment for this unit — pupil growth deltas and auto-graded `/25` term marks will populate here automatically.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-canvas text-xs font-extrabold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Pupil</th>
                  <th className="px-3 py-2">Class</th>
                  <th className="px-3 py-2">Baseline</th>
                  <th className="px-3 py-2">End-of-Unit</th>
                  <th className="px-3 py-2">Progress Delta</th>
                  <th className="px-3 py-2">Term Mark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white tabular-nums">
                {progressDeltas.map((row) => (
                  <tr key={row.studentCode}>
                    <td className="px-3 py-2 font-bold text-ink-primary">{row.studentName}</td>
                    <td className="px-3 py-2 text-slate-600">{row.className}</td>
                    <td className="px-3 py-2 font-mono font-bold text-slate-700">
                      {row.baselinePct !== null ? `${row.baselinePct}%` : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono font-bold text-strand-systems-deep">
                      {row.endOfUnitPct !== null ? `${row.endOfUnitPct}%` : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono font-extrabold">
                      {row.deltaPct !== null ? (
                        <span
                          className={
                            row.deltaPct >= 0 ? 'text-strand-programming-deep' : 'text-strand-media-deep'
                          }
                        >
                          {row.deltaPct >= 0 ? `+${row.deltaPct}%` : `${row.deltaPct}%`}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono font-extrabold text-ink-primary">
                      {row.termMarkOutOf25 !== null ? `${row.termMarkOutOf25}/25` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
