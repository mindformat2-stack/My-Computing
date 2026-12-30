import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileCheck2,
  Layers,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  WifiOff,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { HOUSE_STYLE_CRESTS } from '../../data/houseStyleAssets';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { CustomTeacherQuestion, Unit, YearGroup } from '../../types/afl';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { FourStrandBar, HouseStyleIcon, SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { PrismSelect } from '../shared/PrismSelect';

type SchemesSubTab = 'nc-matrix' | 'spiral-unplugged' | 'question-bank' | 'pathways';

interface StatutoryStatement {
  code: string;
  title: string;
  statement: string;
  keywords: string[];
}

const UK_KS2_STATUTORY_STATEMENTS: StatutoryStatement[] = [
  {
    code: 'NC-1',
    title: 'Design, Write & Debug Programs',
    statement: 'Design, write and debug programs that accomplish specific goals, including controlling or simulating physical systems.',
    keywords: ['programming', 'scratch', 'logo', 'physical', 'sensing', 'micro:bit', 'crumble'],
  },
  {
    code: 'NC-2',
    title: 'Sequence, Selection & Repetition',
    statement: 'Use sequence, selection, and repetition in programs; work with variables and various forms of input and output.',
    keywords: ['sequencing', 'repetition', 'selection', 'variable', 'events', 'sensing'],
  },
  {
    code: 'NC-3',
    title: 'Logical Reasoning & Debugging',
    statement: 'Use logical reasoning to explain how some simple algorithms work and to detect and correct errors in algorithms and programs.',
    keywords: ['programming', 'logo', 'quiz', 'variable', 'events'],
  },
  {
    code: 'NC-4',
    title: 'Computer Networks & The Internet',
    statement: 'Understand computer networks including the internet; how they can provide multiple services, such as the world wide web, and collaboration.',
    keywords: ['connecting', 'internet', 'systems', 'communication', 'network'],
  },
  {
    code: 'NC-5',
    title: 'Search Technologies & Evaluation',
    statement: 'Use search technologies effectively, appreciate how results are selected and ranked, and be discerning in evaluating digital content.',
    keywords: ['search', 'internet', 'webpage', 'communication'],
  },
  {
    code: 'NC-6',
    title: 'Select, Use & Combine Software & Data',
    statement: 'Select, use and combine a variety of software on a range of digital devices to design and create programs, systems, media and data models.',
    keywords: ['media', 'audio', 'video', 'animation', 'dtp', 'photo', 'vector', '3d', 'data', 'branching', 'logging', 'flatfile', 'spreadsheet'],
  },
  {
    code: 'NC-7',
    title: 'Use Technology Safely, Respectfully & Responsibly',
    statement: 'Recognise acceptable/unacceptable behaviour; identify ways to report concerns about content and contact.',
    keywords: ['connecting', 'internet', 'webpage', 'photo', 'communication', 'video', 'audio'],
  },
];

const BLOOM_LEVELS: CustomTeacherQuestion['bloomLevel'][] = [
  'Remember',
  'Understand',
  'Apply',
  'Analyse',
  'Create',
];

export function SchemesAndQuestionsHub() {
  const db = useAfLDatabase();
  const [subTab, setSubTab] = useState<SchemesSubTab>('nc-matrix');

  const activeUnits = useMemo(
    () => db.units.filter((u) => !u.isArchived),
    [db.units]
  );

  // ============================================================================
  // 1. UK NC / BSO / QNSA COVERAGE MATRIX CALCULATIONS
  // ============================================================================
  const coverageRows = useMemo(() => {
    return UK_KS2_STATUTORY_STATEMENTS.map((stmt) => {
      const matchedUnits = activeUnits.filter((u) => {
        const hay = `${u.id} ${u.title} ${u.strand ?? ''} ${u.softwareTool ?? ''}`.toLowerCase();
        return stmt.keywords.some((k) => hay.includes(k));
      });
      const unitIds = new Set(matchedUnits.map((u) => u.id));
      const assessments = db.assessments.filter((a) => unitIds.has(a.unitId) && !a.absent);
      const greenPct =
        assessments.length > 0
          ? Math.round(
              (assessments.filter((a) => a.currentRating === 'green').length / assessments.length) *
                100
            )
          : null;
      const yearsCovered = Array.from(new Set(matchedUnits.map((u) => u.yearGroup))).sort();
      return { stmt, matchedUnits, yearsCovered, greenPct, assessedCount: assessments.length };
    });
  }, [activeUnits, db.assessments]);

  const handlePrintInspectionMatrix = () => {
    const rowsHtml = coverageRows
      .map(
        (r) => `
        <tr>
          <td><strong>${escapePrintHtml(r.stmt.code)}</strong><br/>${escapePrintHtml(r.stmt.title)}</td>
          <td>${escapePrintHtml(r.stmt.statement)}</td>
          <td>${escapePrintHtml(r.yearsCovered.join(', '))} (${r.matchedUnits.length} units)</td>
          <td style="text-align:center;"><strong>${r.greenPct !== null ? `${r.greenPct}% Green` : 'Scheduled'}</strong></td>
        </tr>
      `
      )
      .join('');

    printHtmlDocument({
      title: 'KS2 National Curriculum Coverage & BSO/QNSA Inspection Matrix',
      subtitle: `${SCHOOL_INFO.schoolName} · ${SCHOOL_INFO.teacherName} · 24 Units / 144 Lessons`,
      bodyHtml: `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;border-bottom:2px solid #2554D4;padding-bottom:10px;">
          <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" style="height:48px;width:auto;" alt="" />
          <div>
            <h1 style="margin:0;font-size:18px;color:#111827;">UK DfE KS2 National Curriculum Coverage Matrix</h1>
            <p style="margin:2px 0 0;font-size:11px;color:#475467;">BSO / QNSA Inspection Evidence Pack · All 24 KS2 Computing Units (Years 3–6)</p>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead>
            <tr style="background:#EFF6FF;text-align:left;">
              <th style="padding:8px;border:1px solid #cbd5e1;">Code &amp; Area</th>
              <th style="padding:8px;border:1px solid #cbd5e1;">Statutory KS2 Objective</th>
              <th style="padding:8px;border:1px solid #cbd5e1;">Years &amp; Units Covered</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:center;">Live Attainment</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `,
      strictPrintOnly: true,
    });
  };

  // ============================================================================
  // 2. BONUS 1: UNPLUGGED OFFLINE EMERGENCY BACKUP LESSON PRINTER (ZERO WI-FI!)
  // ============================================================================
  const handlePrintUnpluggedBackup = (unit: Unit) => {
    const unitLessons = db.lessons
      .filter((l) => l.unitId === unit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
    const vocabHtml = unit.wordWall
      .slice(0, 6)
      .map(
        (w) =>
          `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:8px;"><strong>${escapePrintHtml(w.term)}</strong><div style="font-size:10.5px;color:#475467;margin-top:2px;">${escapePrintHtml(w.definition)}</div></div>`
      )
      .join('');

    printHtmlDocument({
      title: `Unplugged Offline Lab Kit — ${unit.yearGroup} ${unit.title}`,
      subtitle: `${SCHOOL_INFO.schoolName} · Zero-Wi-Fi Emergency Paper Lesson`,
      bodyHtml: `
        <div style="border:2px solid #2554D4;border-radius:14px;padding:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
            <div>
              <div style="font-size:10px;font-weight:800;color:#2554D4;text-transform:uppercase;">Unplugged Offline Computing Lab Kit · No PC / No Wi-Fi Needed</div>
              <h1 style="margin:3px 0 0;font-size:20px;">${escapePrintHtml(unit.yearGroup)} · ${escapePrintHtml(unit.title)}</h1>
            </div>
            <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" style="height:44px;width:auto;" alt="" />
          </div>
          <p style="font-size:12px;"><strong>Pupil Name:</strong> ____________________________ &nbsp;&nbsp; <strong>Class:</strong> _______ &nbsp;&nbsp; <strong>Date:</strong> ______________</p>
          <h2 style="font-size:13px;color:#1E3A8A;margin:12px 0 6px;">Part 1 — Key Computing Vocabulary Match</h2>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">${vocabHtml}</div>
          <h2 style="font-size:13px;color:#1E3A8A;margin:14px 0 6px;">Part 2 — Unplugged Design &amp; Debugging Workspace</h2>
          <p style="font-size:11.5px;margin:0 0 8px;">Sketch your algorithm, storyboard, branching tree, or hardware wiring diagram for <strong>${escapePrintHtml(unitLessons[0]?.title ?? unit.title)}</strong> in the grid below. Label at least 3 key vocabulary words!</p>
          <div style="height:230px;border:2px dashed #94a3b8;border-radius:10px;background-image:linear-gradient(to right,#e2e8f0 1px,transparent 1px),linear-gradient(to bottom,#e2e8f0 1px,transparent 1px);background-size:24px 24px;"></div>
          <h2 style="font-size:13px;color:#1E3A8A;margin:14px 0 6px;">Part 3 — Plenary Exit Check</h2>
          <p style="font-size:11.5px;">1. One Computing concept I can explain confidently today: __________________________________________________</p>
          <p style="font-size:11.5px;">2. One bug or tricky step I solved (or want to test on the PC next lesson): _________________________________</p>
        </div>
      `,
      strictPrintOnly: true,
    });
  };

  // ============================================================================
  // 3. TEACHER QUESTION BANK EDITOR STATE
  // ============================================================================
  const [qbUnitId, setQbUnitId] = useState<string>(activeUnits[0]?.id ?? '');
  const effectiveQbUnitId = useMemo(
    () => (activeUnits.some((u) => u.id === qbUnitId) ? qbUnitId : activeUnits[0]?.id ?? ''),
    [activeUnits, qbUnitId]
  );
  const qbLessons = useMemo(
    () =>
      db.lessons
        .filter((l) => l.unitId === effectiveQbUnitId)
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [db.lessons, effectiveQbUnitId]
  );
  const [qbLessonId, setQbLessonId] = useState<string>('');
  const effectiveQbLesson = useMemo(
    () => qbLessons.find((l) => l.id === qbLessonId) ?? qbLessons[0] ?? null,
    [qbLessons, qbLessonId]
  );

  const [newPrompt, setNewPrompt] = useState('');
  const [newOptA, setNewOptA] = useState('');
  const [newOptB, setNewOptB] = useState('');
  const [newOptC, setNewOptC] = useState('');
  const [newCorrectIdx, setNewCorrectIdx] = useState(0);
  const [newBloom, setNewBloom] = useState<CustomTeacherQuestion['bloomLevel']>('Apply');
  const [newMisconception, setNewMisconception] = useState('');
  const [qbSavedMsg, setQbSavedMsg] = useState<string | null>(null);

  const customQuestionsForLesson = effectiveQbLesson
    ? db.settings.schedule.customQuestionsByLesson?.[effectiveQbLesson.id] ?? []
    : [];

  const handleSaveNewQuestion = () => {
    if (!effectiveQbLesson || !newPrompt.trim() || !newOptA.trim() || !newOptB.trim()) return;
    const options = [newOptA.trim(), newOptB.trim(), newOptC.trim()].filter(Boolean);
    dataService.saveCustomTeacherQuestion(effectiveQbLesson.id, {
      prompt: newPrompt.trim(),
      options,
      correctIndex: Math.min(newCorrectIdx, options.length - 1),
      bloomLevel: newBloom,
      misconceptionTag: newMisconception.trim() || undefined,
      active: true,
    });
    setNewPrompt('');
    setNewOptA('');
    setNewOptB('');
    setNewOptC('');
    setNewMisconception('');
    setQbSavedMsg('Custom question added to Question Bank!');
    window.setTimeout(() => setQbSavedMsg(null), 2800);
  };

  // ============================================================================
  // 4. PRIVATE TEACHER SEND / EAL / GREATER DEPTH PATHWAYS
  // ============================================================================
  const [pathwayYear, setPathwayYear] = useState<'All' | YearGroup>('All');
  const pathwayStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.active && (pathwayYear === 'All' || s.yearGroup === pathwayYear))
        .sort((a, b) => a.className.localeCompare(b.className) || a.displayName.localeCompare(b.displayName)),
    [db.students, pathwayYear]
  );

  return (
    <section className="house-card-blue bg-white p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <HouseStyleIcon id="afl-grid" className="h-10 w-10 mt-0.5" />
          <div>
            <FourStrandBar className="w-24 mb-1.5" heightClass="h-[2.5px]" />
            <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
              Schemes of Work · Inspection Evidence · Question Bank · Inclusion
            </p>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-ink-primary">
              BSO / QNSA Schemes, Unplugged Kits &amp; Question Bank
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'nc-matrix' as const, label: 'UK NC / BSO Matrix', icon: FileCheck2 },
              { id: 'spiral-unplugged' as const, label: 'Progression & Unplugged Kits', icon: WifiOff },
              { id: 'question-bank' as const, label: 'Question Bank Editor', icon: ClipboardList },
              { id: 'pathways' as const, label: 'Private SEND / EAL Flags', icon: Users },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                  active
                    ? 'border-strand-systems bg-strand-systems text-white'
                    : 'border-slate-200 bg-canvas text-slate-700 hover:bg-blue-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: UK NC / BSO / QNSA COVERAGE MATRIX */}
      {subTab === 'nc-matrix' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-xs">
            <span className="font-semibold text-slate-800">
              Maps all <strong>24 KS2 units (144 lessons)</strong> directly against all 7 UK DfE National Curriculum statutory Computing statements for BSO &amp; QNSA inspection.
            </span>
            <button
              type="button"
              onClick={handlePrintInspectionMatrix}
              className="studio-btn-primary text-xs px-3.5 py-2 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              Print BSO / QNSA Inspection PDF
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 font-bold text-slate-700">
                  <th className="px-3.5 py-2.5">Code &amp; Strand</th>
                  <th className="px-3.5 py-2.5">Statutory KS2 Statement</th>
                  <th className="px-3.5 py-2.5">Units &amp; Years Covered</th>
                  <th className="px-3.5 py-2.5 text-right">Live Attainment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {coverageRows.map((row) => (
                  <tr key={row.stmt.code} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
                        {row.stmt.code}
                      </span>
                      <div className="mt-1 font-bold text-slate-900">{row.stmt.title}</div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600 leading-relaxed max-w-md">
                      {row.stmt.statement}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-bold text-slate-800">{row.yearsCovered.join(' · ')}</div>
                      <div className="text-xs text-slate-500">
                        {row.matchedUnits.length} units mapped
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-extrabold">
                      {row.greenPct !== null ? (
                        <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-emerald-800">
                          {row.greenPct}% Green
                        </span>
                      ) : (
                        <span className="text-slate-400">Scheduled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: VERTICAL PROGRESSION SPIRAL & UNPLUGGED OFFLINE LAB KITS */}
      {subTab === 'spiral-unplugged' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-emerald-950">
            <strong>Vertical Progression &amp; Unplugged Offline Backup Kits:</strong> Inspect the Y3→Y6 spiral across all 4 strands, and click <strong>Print Unplugged Kit (A4)</strong> on any unit if school Wi-Fi drops or for cover lessons!
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {(['Year 3', 'Year 4', 'Year 5', 'Year 6'] as const).map((yg) => {
              const yearUnits = activeUnits.filter((u) => u.yearGroup === yg);
              return (
                <div key={yg} className="rounded-xl border border-slate-200 bg-canvas p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-extrabold text-ink-primary">{yg}</span>
                    <span className="font-mono text-xs font-bold text-strand-systems">
                      {yearUnits.length} units
                    </span>
                  </div>
                  <div className="space-y-2">
                    {yearUnits.map((u) => (
                      <div key={u.id} className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5">
                        <div className="text-xs font-extrabold text-slate-900 leading-snug">{u.title}</div>
                        <div className="text-xs font-semibold text-slate-500">
                          {u.term} · {u.softwareTool}
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePrintUnpluggedBackup(u)}
                          className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100"
                        >
                          <WifiOff className="h-3 w-3" />
                          Print Unplugged Kit (A4)
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: TEACHER QUESTION BANK EDITOR */}
      {subTab === 'question-bank' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Unit</label>
              <PrismSelect
                value={effectiveQbUnitId}
                onChange={(e) => {
                  setQbUnitId(e.target.value);
                  setQbLessonId('');
                }}
                className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
              >
                {activeUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.yearGroup} · {u.title}
                  </option>
                ))}
              </PrismSelect>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Lesson</label>
              <PrismSelect
                value={effectiveQbLesson?.id ?? ''}
                onChange={(e) => setQbLessonId(e.target.value)}
                className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
              >
                {qbLessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    L{l.lessonNumber}: {l.title} ({l.gameData.length} built-in items)
                  </option>
                ))}
              </PrismSelect>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-3 text-xs">
            <div className="font-display text-sm font-extrabold text-ink-primary flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-strand-systems" />
              Author Custom Question (Bloom’s &amp; Misconception Tagged)
            </div>
            <input aria-label="Enter custom Computing question prompt"
              type="text"
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              placeholder="Enter custom Computing question prompt…"
              className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input aria-label="Option A (Required)"
                type="text"
                value={newOptA}
                onChange={(e) => setNewOptA(e.target.value)}
                placeholder="Option A (Required)"
                className="studio-input py-1.5 px-2.5 text-xs"
              />
              <input aria-label="Option B (Required)"
                type="text"
                value={newOptB}
                onChange={(e) => setNewOptB(e.target.value)}
                placeholder="Option B (Required)"
                className="studio-input py-1.5 px-2.5 text-xs"
              />
              <input aria-label="Option C (Optional)"
                type="text"
                value={newOptC}
                onChange={(e) => setNewOptC(e.target.value)}
                placeholder="Option C (Optional)"
                className="studio-input py-1.5 px-2.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
              <PrismSelect
                value={newCorrectIdx}
                onChange={(e) => setNewCorrectIdx(Number(e.target.value))}
                className="studio-input py-1.5 px-2.5 text-xs font-bold"
              >
                <option value={0}>Correct Answer: Option A</option>
                <option value={1}>Correct Answer: Option B</option>
                <option value={2}>Correct Answer: Option C</option>
              </PrismSelect>
              <PrismSelect
                value={newBloom}
                onChange={(e) => setNewBloom(e.target.value as CustomTeacherQuestion['bloomLevel'])}
                className="studio-input py-1.5 px-2.5 text-xs font-bold"
              >
                {BLOOM_LEVELS.map((b) => (
                  <option key={b} value={b}>
                    Bloom’s: {b}
                  </option>
                ))}
              </PrismSelect>
              <input aria-label="Misconception tag (e.g. loop vs forever)"
                type="text"
                value={newMisconception}
                onChange={(e) => setNewMisconception(e.target.value)}
                placeholder="Misconception tag (e.g. loop vs forever)"
                className="studio-input py-1.5 px-2.5 text-xs"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSaveNewQuestion}
                className="studio-btn-primary text-xs px-4 py-2"
              >
                Save to Question Bank
              </button>
              {qbSavedMsg && <span className="font-bold text-emerald-700">{qbSavedMsg}</span>}
            </div>
          </div>

          {customQuestionsForLesson.length > 0 && effectiveQbLesson && (
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-700">
                Custom Teacher Questions for L{effectiveQbLesson.lessonNumber} ({customQuestionsForLesson.length})
              </div>
              {customQuestionsForLesson.map((q) => (
                <div
                  key={q.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-strand-systems-tint px-1.5 py-0.5 font-mono text-xs font-bold text-strand-systems-deep">
                        {q.bloomLevel}
                      </span>
                      {q.misconceptionTag && (
                        <span className="rounded bg-strand-data-tint px-1.5 py-0.5 text-xs font-bold text-strand-data-deep">
                          Tag: {q.misconceptionTag}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-bold text-slate-900">{q.prompt}</p>
                    <p className="text-xs text-slate-500">
                      Options: {q.options.join(' | ')} (Answer: {String.fromCharCode(65 + q.correctIndex)})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dataService.toggleCustomTeacherQuestion(effectiveQbLesson.id, q.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold ${
                      q.active
                        ? 'border-strand-programming/40 bg-strand-programming-tint text-strand-programming-deep'
                        : 'border-slate-300 bg-slate-100 text-slate-500'
                    }`}
                  >
                    {q.active ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PRIVATE TEACHER SEND / EAL / GREATER DEPTH PATHWAYS */}
      {subTab === 'pathways' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-strand-data/40 bg-strand-data-tint p-3 text-xs text-strand-data-deep">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4 text-strand-data-deep shrink-0" />
              Private Teacher Inclusion Flags (never displayed to pupils). Use these to track SEND scaffolds, EAL Arabic Glossary support, and Greater Depth stretch.
            </span>
            <PrismSelect
              value={pathwayYear}
              onChange={(e) => setPathwayYear(e.target.value as 'All' | YearGroup)}
              className="studio-input py-1 px-2.5 text-xs font-bold"
            >
              <option value="All">All Years</option>
              <option value="Year 3">Year 3</option>
              <option value="Year 4">Year 4</option>
              <option value="Year 5">Year 5</option>
              <option value="Year 6">Year 6</option>
            </PrismSelect>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto">
            {pathwayStudents.slice(0, 40).map((s) => {
              const flags = s.supportFlags ?? {};
              return (
                <div
                  key={s.code}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{s.displayName}</div>
                    <div className="font-mono text-xs text-slate-500">
                      {s.className} · {s.yearGroup} · {s.code}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {(
                      [
                        { key: 'send' as const, label: 'SEND', activeCls: 'border-strand-media bg-strand-media-tint text-strand-media-deep' },
                        { key: 'eal' as const, label: 'EAL', activeCls: 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep' },
                        { key: 'greaterDepth' as const, label: 'GD', activeCls: 'border-strand-programming bg-strand-programming-tint text-strand-programming-deep' },
                      ] as const
                    ).map((f) => {
                      const on = Boolean(flags[f.key]);
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() =>
                            dataService.updateStudentSupportFlags(s.code, {
                              ...flags,
                              [f.key]: !on,
                            })
                          }
                          className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-xs font-extrabold transition-colors ${
                            on ? f.activeCls : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          {f.key === 'greaterDepth' && <Star className="h-2.5 w-2.5 fill-current" />}
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

// Reference unused icon safely if needed
export const SCHEMES_ICONS = { BookOpen, CheckCircle2, Compass, Layers, Sparkles };
