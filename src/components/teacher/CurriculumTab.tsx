import {
  Archive,
  Check,
  ExternalLink,
  FileJson,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getStrandColorHex, getUnitBlueprintLink } from '../../data/brandStudioLinks';
import { getLocalUnitBlueprintSvg } from '../../data/houseStyleAssets';
import { getNcceUnitReference } from '../../data/ncceKs2CurriculumMap';
import { VerticalProgressionSpine } from './VerticalProgressionSpine';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  BugQuestion,
  GameDataItem,
  GameType,
  Lesson,
  MatchPair,
  QuizQuestion,
  SequenceQuestion,
  Unit,
  YearGroup,
} from '../../types/afl';
import {
  getGameTypeLabel,
  isBugQuestion,
  isMatchPair,
  isQuizQuestion,
  isSequenceQuestion,
  validateUnitImportJson,
} from '../../utils/aflHelpers';
import { sortUnitsForTerm } from '../../utils/classroomGovernance';
import { SchemesAndQuestionsHub } from './SchemesAndQuestionsHub';
import { UnitTermSequenceManager } from './UnitTermSequenceManager';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_OPTIONS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

const SAMPLE_IMPORT_JSON = JSON.stringify(
  {
    unit: {
      id: 'unit-y5-u3',
      yearGroup: 'Year 5',
      term: 'Term 2',
      title: 'Unit 3 – Selection in Quizzes',
      wordWall: [
        {
          term: 'Selection',
          definition: 'Using an IF… THEN… ELSE condition so a program chooses between two different paths.',
        },
        {
          term: 'Condition',
          definition: 'A question that evaluates to either true or false, such as “answer = Mars?”.',
        },
        {
          term: 'Branch',
          definition: 'One of the possible outcomes inside an IF… THEN… ELSE block.',
        },
      ],
    },
    lessons: [
      {
        lessonNumber: 1,
        title: 'Exploring Conditions in Scratch',
        learningObjective: 'To explain how selection is used in computer programs to control flow.',
        objectives: [
          { text: 'I can identify a true-or-false condition in a Scratch script.' },
          { text: 'I can explain the difference between IF… THEN and IF… THEN… ELSE.' },
          { text: 'I can predict which branch runs when a user enters an answer.' },
        ],
        gameType: 'quiz',
        gameData: [
          {
            id: 'y5-q1',
            prompt: 'Which Scratch block lets a quiz show one message if the answer is right and a different message if it is wrong?',
            options: ['repeat (10)', 'if <> then ... else', 'forever', 'wait (1) seconds'],
            correctIndex: 1,
            explanation: 'An IF… THEN… ELSE block provides two branches: one when the condition is true and one when it is false.',
          },
          {
            id: 'y5-q2',
            prompt: 'In an IF <(answer) = [Mars]> THEN block, what happens if the user types “Saturn”?',
            options: ['The condition is false, so the ELSE branch runs.', 'The computer turns off.', 'The THEN branch still runs.', 'Scratch changes Saturn to Mars.'],
            correctIndex: 0,
            explanation: 'Because “Saturn” does not equal “Mars”, the condition is false and the ELSE outcome executes.',
          },
        ],
        exceedingChallenge: {
          prompt: 'Why should an “if <touching Colour?> then” block usually sit inside a forever loop during a maze game?',
          options: [
            'Without a loop, Scratch only checks the condition once at the exact millisecond the green flag is clicked.',
            'Forever loops make colours brighter.',
            'Conditions do not work without three forever loops.',
          ],
          correctIndex: 0,
          explanation: 'Placing selection inside a loop keeps checking the condition continuously throughout gameplay.',
        },
        quickTip: 'Read selection blocks aloud as an English sentence: “IF the condition is true, THEN do A, ELSE do B.”',
      },
    ],
  },
  null,
  2
);

export function CurriculumTab() {
  const db = useAfLDatabase();
  const [driftYearFilter, setDriftYearFilter] = useState<YearGroup | 'All Years'>('Year 3');
  const [builderYearFilter, setBuilderYearFilter] = useState<YearGroup>('Year 3');
  const [builderTermFilter, setBuilderTermFilter] = useState<'All' | 'Term 1' | 'Term 2' | 'Term 3'>('All');
  const [selectedUnitId, setSelectedUnitId] = useState<string>(db.units[0]?.id ?? '');
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [driftSavedClass, setDriftSavedClass] = useState<string | null>(null);
  const [editorToast, setEditorToast] = useState<string | null>(null);

  // Unit & Lesson editor drafts
  const [unitDraft, setUnitDraft] = useState<Unit | null>(null);
  const [lessonDraft, setLessonDraft] = useState<Lesson | null>(null);

  // Bulk JSON Importer modal state
  const [showImportModal, setShowImportModal] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  useLockBodyScroll(showImportModal);

  const visibleDriftClasses = useMemo(
    () =>
      db.classStates.filter(
        (cs) => driftYearFilter === 'All Years' || cs.yearGroup === driftYearFilter
      ),
    [db.classStates, driftYearFilter]
  );

  const filteredBuilderUnits = useMemo(() => {
    const matching = db.units.filter(
      (u) =>
        u.yearGroup === builderYearFilter &&
        (builderTermFilter === 'All' || u.term === builderTermFilter)
    );
    const termOrder: Record<string, number> = { 'Term 1': 1, 'Term 2': 2, 'Term 3': 3 };
    return [...matching].sort((a, b) => {
      const tDiff = (termOrder[a.term] ?? 99) - (termOrder[b.term] ?? 99);
      if (tDiff !== 0) return tDiff;
      return (a.displayOrder ?? a.unitNumber ?? 99) - (b.displayOrder ?? b.unitNumber ?? 99);
    });
  }, [db.units, builderYearFilter, builderTermFilter]);

  useEffect(() => {
    if (
      filteredBuilderUnits.length > 0 &&
      !filteredBuilderUnits.some((u) => u.id === selectedUnitId)
    ) {
      setSelectedUnitId(filteredBuilderUnits[0].id);
    }
  }, [filteredBuilderUnits, selectedUnitId]);

  const selectedUnit = useMemo(
    () =>
      filteredBuilderUnits.find((u) => u.id === selectedUnitId) ??
      filteredBuilderUnits[0] ??
      db.units.find((u) => u.id === selectedUnitId) ??
      db.units[0],
    [filteredBuilderUnits, db.units, selectedUnitId]
  );

  const unitLessons = useMemo(() => {
    if (!selectedUnit) return [];
    return db.lessons
      .filter((l) => l.unitId === selectedUnit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [db.lessons, selectedUnit]);

  // Sync unit draft when selected unit changes
  useEffect(() => {
    if (selectedUnit) {
      setUnitDraft(structuredClone(selectedUnit));
      if (!unitLessons.some((l) => l.id === selectedLessonId)) {
        setSelectedLessonId(unitLessons[0]?.id ?? '');
      }
    }
  }, [selectedUnit?.id]);

  // Sync lesson draft when selected lesson changes
  useEffect(() => {
    const found = unitLessons.find((l) => l.id === selectedLessonId);
    setLessonDraft(found ? structuredClone(found) : null);
  }, [selectedLessonId, selectedUnit?.id]);

  const showToast = (msg: string) => {
    setEditorToast(msg);
    window.setTimeout(() => setEditorToast(null), 2400);
  };

  // ===================== TIMETABLE DRIFT HANDLERS =====================
  const handleClassUnitChange = (className: string, unitId: string) => {
    const firstLesson = db.lessons
      .filter((l) => l.unitId === unitId)
      .sort((a, b) => a.lessonNumber - b.lessonNumber)[0];
    dataService.setClassActiveLesson(className, unitId, firstLesson?.id ?? '');
    setDriftSavedClass(className);
    window.setTimeout(() => setDriftSavedClass((prev) => (prev === className ? null : prev)), 1800);
  };

  const handleClassLessonChange = (className: string, unitId: string, lessonId: string) => {
    dataService.setClassActiveLesson(className, unitId, lessonId);
    setDriftSavedClass(className);
    window.setTimeout(() => setDriftSavedClass((prev) => (prev === className ? null : prev)), 1800);
  };

  // ===================== UNIT & LESSON CRUD =====================
  const handleCreateUnit = () => {
    const id = `unit-${Date.now()}`;
    const created: Unit = {
      id,
      yearGroup: builderYearFilter,
      term: builderTermFilter === 'All' ? 'Term 2' : builderTermFilter,
      title: 'New Computing Unit',
      wordWall: [{ term: 'Algorithm', definition: 'A step-by-step set of instructions.' }],
      isArchived: false,
    };
    dataService.saveUnit(created);
    setSelectedUnitId(id);
    setUnitDraft(structuredClone(created));
    showToast(`New ${created.yearGroup} (${created.term}) unit created.`);
  };

  const handleSaveUnit = () => {
    if (!unitDraft) return;
    dataService.saveUnit(unitDraft);
    showToast('Unit & Word Wall saved.');
  };

  const handleCreateLesson = () => {
    if (!selectedUnit) return;
    const nextNum =
      unitLessons.length > 0 ? Math.max(...unitLessons.map((l) => l.lessonNumber)) + 1 : 1;
    const id = `${selectedUnit.id}-l${nextNum}-${Date.now()}`;
    const created: Lesson = {
      id,
      unitId: selectedUnit.id,
      lessonNumber: nextNum,
      title: `Lesson ${nextNum} — New Topic`,
      learningObjective: 'To apply computing concepts and test our solution.',
      objectives: [
        { id: `${id}-o1`, text: 'I can explain the key concept for today’s lesson.' },
        { id: `${id}-o2`, text: 'I can apply the concept in a short practical task.' },
        { id: `${id}-o3`, text: 'I can test and debug my work accurately.' },
      ],
      gameType: 'quiz',
      gameData: [
        {
          id: `${id}-q1`,
          prompt: 'Sample question: Which step comes first when debugging a program?',
          options: [
            'Delete the whole project',
            'Read the algorithm line by line to spot where it behaves unexpectedly',
            'Turn off the monitor',
            'Change the background colour',
          ],
          correctIndex: 1,
          explanation: 'Tracing your algorithm carefully helps isolate the exact faulty instruction.',
        },
      ],
      exceedingChallenge: {
        prompt: 'Explain how you would verify that your program works for unexpected inputs.',
        options: [
          'Test only one normal case and stop.',
          'Test boundary and edge cases to make sure every branch behaves sensibly.',
          'Never test the program.',
        ],
        correctIndex: 1,
        explanation: 'Systematic testing with edge cases catches subtle logical bugs.',
      },
      quickTip: 'Check the Unit Word Wall and trace each instruction from top to bottom.',
    };
    dataService.saveLesson(created);
    setSelectedLessonId(id);
    setLessonDraft(structuredClone(created));
    showToast(`Lesson ${nextNum} added to ${selectedUnit.title}.`);
  };

  const handleSaveLesson = () => {
    if (!lessonDraft) return;
    dataService.saveLesson(lessonDraft);
    showToast(`Saved Lesson ${lessonDraft.lessonNumber}: ${lessonDraft.title}`);
  };

  const handleDeleteLesson = (lessonId: string) => {
    dataService.deleteLesson(lessonId);
    setSelectedLessonId('');
    setLessonDraft(null);
    showToast('Lesson removed.');
  };

  const handleGameTypeSwitch = (nextType: GameType) => {
    if (!lessonDraft || lessonDraft.gameType === nextType) return;
    let starterData: GameDataItem[] = [];
    if (nextType === 'quiz') {
      starterData = [
        {
          id: `q-${Date.now()}`,
          prompt: 'Enter your multiple-choice question here…',
          options: ['Option A', 'Option B', 'Option C', 'Option D'],
          correctIndex: 0,
          explanation: 'Explain why this answer is correct.',
        },
      ];
    } else if (nextType === 'match') {
      starterData = [
        { id: `m-${Date.now()}-1`, left: 'Term or block 1', right: 'Matching definition or action 1' },
        { id: `m-${Date.now()}-2`, left: 'Term or block 2', right: 'Matching definition or action 2' },
      ];
    } else if (nextType === 'sequence') {
      starterData = [
        {
          id: `s-${Date.now()}`,
          prompt: 'Arrange these steps into the correct top-to-bottom algorithm order:',
          steps: [
            '1. When green flag clicked',
            '2. Reset starting position or variable',
            '3. Run the main action sequence',
            '4. Check result or display outcome',
          ],
          hint: 'Start with the event trigger, then initialise values before running the main action.',
          explanation: 'A reliable algorithm triggers cleanly, initialises state, and executes steps in strict sequence.',
        },
      ];
    } else {
      starterData = [
        {
          id: `b-${Date.now()}`,
          prompt: 'Click the line that contains the logical bug:',
          codeLines: ['Line 1 instruction', 'Line 2 buggy instruction', 'Line 3 instruction', 'Line 4 instruction'],
          bugLineIndex: 1,
          reasonOptions: ['Correct explanation of why Line 2 fails', 'Distractor reason A', 'Distractor reason B'],
          correctReasonIndex: 0,
          explanation: 'Explain how to fix the bug.',
        },
      ];
    }
    setLessonDraft({ ...lessonDraft, gameType: nextType, gameData: starterData });
  };

  // ===================== BULK JSON IMPORTER =====================
  const handleValidateAndImport = () => {
    const result = validateUnitImportJson(jsonInput);
    if (!result.valid || !result.bundle) {
      setImportError(result.error ?? 'Validation failed.');
      return;
    }
    const { unit, lessonCount } = dataService.importUnitBundle(result.bundle);
    setImportError(null);
    setJsonInput('');
    setShowImportModal(false);
    setSelectedUnitId(unit.id);
    showToast(`Imported “${unit.title}” with ${lessonCount} lesson${lessonCount === 1 ? '' : 's'}.`);
  };

  return (
    <div className="space-y-8">
      {editorToast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          {editorToast}
        </div>
      )}

      {/* ======================== FLEXIBLE TERM UNIT MAPPING & REORDERING ======================== */}
      <UnitTermSequenceManager />

      {/* ======================== SPRINT 6: SCHEMES, COVERAGE MATRIX, UNPLUGGED KITS & QUESTION BANK ======================== */}
      <SchemesAndQuestionsHub />

      {/* ======================== SECTION 1: TIMETABLE DRIFT CONTROL ======================== */}
      <section className="studio-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Timetable Drift Control — Active Lesson Per Class
            </h2>
            <p className="text-xs text-slate-600">
              Each class only shows units for its own year group, neatly grouped by Term 1, Term 2, and Term 3.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setImportError(null);
              setShowImportModal(true);
            }}
            className="studio-btn-primary text-xs px-4 py-2 whitespace-nowrap shrink-0"
          >
            <FileJson className="h-4 w-4" />
            Import Unit JSON
          </button>
        </div>

        {/* Year Group Filter Bar for Classes */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-700 mr-1">Filter Classes:</span>
            {([...YEAR_OPTIONS, 'All Years'] as const).map((yg) => {
              const active = driftYearFilter === yg;
              const count =
                yg === 'All Years'
                  ? db.classStates.length
                  : db.classStates.filter((c) => c.yearGroup === yg).length;
              return (
                <button
                  key={yg}
                  type="button"
                  onClick={() => setDriftYearFilter(yg)}
                  className={
                    active
                      ? 'studio-tab-active text-xs px-3 py-1.5'
                      : 'studio-tab-inactive text-xs px-3 py-1.5'
                  }
                >
                  {yg} ({count})
                </button>
              );
            })}
          </div>
          <span className="text-xs font-semibold text-slate-600">
            Showing {visibleDriftClasses.length} class{visibleDriftClasses.length === 1 ? '' : 'es'}
          </span>
        </div>

        <div className="divide-y divide-slate-200/80">
          {visibleDriftClasses.map((cs) => {
            // Strictly scope unit options to THIS class's year group (grouped by Term 1, Term 2 & Term 3)
            const unitsForClassYear = db.units.filter(
              (u) => (!u.isArchived && u.yearGroup === cs.yearGroup) || u.id === cs.activeUnitId
            );
            const term1Units = sortUnitsForTerm(unitsForClassYear, cs.yearGroup, 'Term 1');
            const term2Units = sortUnitsForTerm(unitsForClassYear, cs.yearGroup, 'Term 2');
            const term3Units = sortUnitsForTerm(unitsForClassYear, cs.yearGroup, 'Term 3');
            const otherUnits = unitsForClassYear.filter(
              (u) => u.term !== 'Term 1' && u.term !== 'Term 2' && u.term !== 'Term 3'
            );

            const lessonsForClassUnit = db.lessons
              .filter((l) => l.unitId === cs.activeUnitId)
              .sort((a, b) => a.lessonNumber - b.lessonNumber);
            const justSaved = driftSavedClass === cs.className;

            return (
              <div
                key={cs.className}
                className="grid grid-cols-1 items-center gap-3 px-6 py-3.5 md:grid-cols-12"
              >
                <div className="md:col-span-2">
                  <div className="font-display text-sm font-extrabold text-slate-900">
                    {cs.className}
                  </div>
                  <div className="text-xs font-semibold text-strand-systems-deep">{cs.yearGroup}</div>
                </div>

                <div className="md:col-span-5">
                  <label className="sr-only" htmlFor={`unit-select-${cs.className}`}>
                    Active Unit for {cs.className}
                  </label>
                  <PrismSelect
                    id={`unit-select-${cs.className}`}
                    value={cs.activeUnitId}
                    onChange={(e) => handleClassUnitChange(cs.className, e.target.value)}
                    className="studio-input w-full py-2 text-sm font-semibold"
                  >
                    {term1Units.length > 0 && (
                      <optgroup label={`${cs.yearGroup} — Term 1 (Units 1–2)`}>
                        {term1Units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.title} (Term 1)
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {term2Units.length > 0 && (
                      <optgroup label={`${cs.yearGroup} — Term 2 (Units 3–4)`}>
                        {term2Units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.title} (Term 2)
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {term3Units.length > 0 && (
                      <optgroup label={`${cs.yearGroup} — Term 3 (Units 5–6)`}>
                        {term3Units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.title} (Term 3)
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {otherUnits.length > 0 && (
                      <optgroup label="Other Units">
                        {otherUnits.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.yearGroup} · {u.title} ({u.term})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </PrismSelect>
                </div>

                <div className="md:col-span-4">
                  <label className="sr-only" htmlFor={`lesson-select-${cs.className}`}>
                    Active Lesson for {cs.className}
                  </label>
                  <PrismSelect
                    id={`lesson-select-${cs.className}`}
                    value={cs.activeLessonId}
                    onChange={(e) =>
                      handleClassLessonChange(cs.className, cs.activeUnitId, e.target.value)
                    }
                    className="studio-input w-full py-2 text-sm font-semibold"
                  >
                    {lessonsForClassUnit.map((l) => (
                      <option key={l.id} value={l.id}>
                        Lesson {l.lessonNumber}: {l.title}
                      </option>
                    ))}
                  </PrismSelect>
                </div>

                <div className="md:col-span-1 text-right">
                  {justSaved && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800">
                      <Check className="h-3.5 w-3.5" />
                      Live
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ======================== Y3 -> Y6 VERTICAL SPIRAL PROGRESSION SPINE ======================== */}
      <VerticalProgressionSpine
        units={db.units}
        onSelectUnit={(unitId) => {
          const target = db.units.find((u) => u.id === unitId);
          if (target) {
            setBuilderYearFilter(target.yearGroup);
            setBuilderTermFilter('All');
            setSelectedUnitId(target.id);
          }
        }}
      />

      {/* ======================== SECTION 2: UNIT & LESSON BUILDER ======================== */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Unit Selector Sidebar */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <div className="studio-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Computing Units
                </h3>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Organised by Year Group &amp; Term
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateUnit}
                className="studio-btn-secondary text-xs px-3 py-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                New Unit
              </button>
            </div>

            {/* Year Group & Term Scoped Filter Controls */}
            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-1.5">
                {YEAR_OPTIONS.map((yg) => {
                  const active = builderYearFilter === yg;
                  return (
                    <button
                      key={yg}
                      type="button"
                      onClick={() => setBuilderYearFilter(yg)}
                      className={`rounded-lg border-2 px-2 py-1.5 text-xs font-bold transition-colors min-h-[40px] ${
                        active
                          ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:border-blue-500 hover:bg-strand-systems-tint'
                      }`}
                    >
                      {yg.replace('Year ', 'Y')}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(['All', 'Term 1', 'Term 2', 'Term 3'] as const).map((t) => {
                  const active = builderTermFilter === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setBuilderTermFilter(t)}
                      className={`rounded-lg border-2 px-2 py-1 text-xs font-bold transition-colors min-h-[40px] ${
                        active
                          ? 'border-slate-950 bg-slate-900 dark:bg-blue-600 dark:border-blue-400 text-white shadow-xs'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-blue-500 hover:bg-strand-systems-tint'
                      }`}
                    >
                      {t === 'All' ? 'All' : t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {filteredBuilderUnits.map((u) => {
                const active = selectedUnit?.id === u.id;
                const count = db.lessons.filter((l) => l.unitId === u.id).length;
                const ncceRef = getNcceUnitReference(u);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedUnitId(u.id)}
                    className={`w-full rounded-xl border-2 px-3.5 py-2.5 text-left transition-all ${
                      active
                        ? 'border-strand-systems-deep bg-strand-systems-tint text-strand-systems-deep shadow-xs'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/75 text-slate-900 dark:text-slate-100 hover:border-blue-500 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-bold truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                          style={{ backgroundColor: getStrandColorHex(u.strand || u.title) }}
                          aria-hidden="true"
                        />
                        {ncceRef && (
                          <span className="rounded bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100 shrink-0">
                            {ncceRef.quickCode}
                          </span>
                        )}
                        <span className="truncate">{u.title}</span>
                      </span>
                      {u.isArchived && (
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-300">Archived</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {u.yearGroup} · {u.term} · {count} lesson{count === 1 ? '' : 's'}
                    </div>
                  </button>
                );
              })}
              {filteredBuilderUnits.length === 0 && (
                <p className="py-4 text-center text-xs text-slate-500">
                  No units in {builderYearFilter} ({builderTermFilter}).
                </p>
              )}
            </div>
          </div>

          {/* Lessons inside selected Unit */}
          {selectedUnit && (
            <div className="studio-card p-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-display text-sm font-extrabold text-slate-900">
                    Unit Lessons ({unitLessons.length})
                  </h3>
                  <p className="text-xs font-medium text-slate-500 truncate max-w-[180px]">
                    {selectedUnit.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCreateLesson}
                  className="studio-btn-secondary text-xs px-3 py-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Lesson
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {unitLessons.map((l) => {
                  const active = lessonDraft?.id === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setSelectedLessonId(l.id)}
                      className={`w-full rounded-xl border-2 px-3.5 py-2.5 text-left transition-all ${
                        active
                          ? 'border-strand-systems-deep bg-strand-systems-tint text-strand-systems-deep shadow-xs'
                          : 'border-slate-300 bg-slate-50 text-slate-900 hover:border-blue-500 hover:bg-white'
                      }`}
                    >
                      <div className="text-sm font-bold truncate">
                        L{l.lessonNumber}: {l.title}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-600">
                        {getGameTypeLabel(l.gameType)} · {l.objectives.length} objectives
                      </div>
                    </button>
                  );
                })}
                {unitLessons.length === 0 && (
                  <p className="py-4 text-center text-xs text-slate-500">
                    No lessons yet. Click “Add Lesson” above.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Editors Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Unit & Word Wall Editor */}
          {unitDraft && (
            <div className="studio-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Edit Unit Details &amp; Word Wall
                  </h3>
                  {(() => {
                    const ncceRef = getNcceUnitReference(unitDraft);
                    if (!ncceRef) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-700 px-2 py-0.5 font-mono font-extrabold text-blue-900 dark:text-blue-200">
                          Teach Computing {ncceRef.quickCode}
                        </span>
                        <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 px-2 py-0.5 font-bold text-emerald-900 dark:text-emerald-200">
                          Tool: {ncceRef.recommendedSoftwareOrHardware}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300 font-medium">
                          Taxonomy: {ncceRef.taxonomyStrands.join(' · ')}
                        </span>
                      </div>
                    );
                  })()}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const localBlueprint = getLocalUnitBlueprintSvg(unitDraft);
                    const blueprint = getUnitBlueprintLink(unitDraft);
                    if (!localBlueprint) return null;
                    return (
                      <a
                        href={localBlueprint}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="studio-btn-secondary text-xs px-3 py-1.5 whitespace-nowrap"
                        title={`Open ${blueprint ? blueprint.code.toUpperCase() : unitDraft.title} official curriculum blueprint SVG`}
                      >
                        <span>Unit Blueprint</span>
                        <ExternalLink className="h-3.5 w-3.5 text-strand-systems" />
                      </a>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() =>
                      setUnitDraft({ ...unitDraft, isArchived: !unitDraft.isArchived })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                      unitDraft.isArchived
                        ? 'border-amber-500 bg-amber-100 text-amber-950'
                        : 'border-slate-400 bg-slate-100 text-slate-800 hover:border-amber-500 hover:bg-amber-50'
                    }`}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {unitDraft.isArchived ? 'Archived' : 'Archive Unit'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveUnit}
                    className="studio-btn-primary text-xs px-4 py-1.5"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Unit
                  </button>
                </div>
              </div>

              {(() => {
                const localBlueprint = getLocalUnitBlueprintSvg(unitDraft);
                if (!localBlueprint) return null;
                return (
                  <div className="overflow-hidden rounded-xl border border-ink-primary/12 bg-canvas">
                    <img
                      src={localBlueprint}
                      alt={`${unitDraft.yearGroup} ${unitDraft.title} official curriculum blueprint`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-auto object-contain block"
                    />
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-600">Year Group</label>
                  <PrismSelect
                    value={unitDraft.yearGroup}
                    onChange={(e) =>
                      setUnitDraft({ ...unitDraft, yearGroup: e.target.value as YearGroup })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  >
                    {YEAR_OPTIONS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </PrismSelect>
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-600">Term</label>
                  <PrismSelect
                    value={unitDraft.term}
                    onChange={(e) => setUnitDraft({ ...unitDraft, term: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="Term 1">Term 1</option>
                    <option value="Term 2">Term 2</option>
                    <option value="Term 3">Term 3</option>
                  </PrismSelect>
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-600">Unit Title</label>
                  <input aria-label="Unit Title"
                    type="text"
                    value={unitDraft.title}
                    onChange={(e) => setUnitDraft({ ...unitDraft, title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              {/* Word Wall Items */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Unit Word Wall ({unitDraft.wordWall.length} terms)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setUnitDraft({
                        ...unitDraft,
                        wordWall: [...unitDraft.wordWall, { term: '', definition: '' }],
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-strand-systems-deep hover:text-strand-systems-deep"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Term
                  </button>
                </div>
                <div className="space-y-2">
                  {unitDraft.wordWall.map((w, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-start">
                      <input aria-label="Term"
                        type="text"
                        placeholder="Term"
                        value={w.term}
                        onChange={(e) => {
                          const next = [...unitDraft.wordWall];
                          next[idx] = { ...next[idx], term: e.target.value };
                          setUnitDraft({ ...unitDraft, wordWall: next });
                        }}
                        className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900"
                      />
                      <input aria-label="Child-friendly definition"
                        type="text"
                        placeholder="Child-friendly definition"
                        value={w.definition}
                        onChange={(e) => {
                          const next = [...unitDraft.wordWall];
                          next[idx] = { ...next[idx], definition: e.target.value };
                          setUnitDraft({ ...unitDraft, wordWall: next });
                        }}
                        className="sm:col-span-8 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setUnitDraft({
                            ...unitDraft,
                            wordWall: unitDraft.wordWall.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label="Remove term"
                        className="sm:col-span-1 flex h-9 items-center justify-center rounded-lg text-slate-400 hover:bg-strand-media-tint hover:text-strand-media-deep"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Lesson Editor */}
          {lessonDraft && (
            <div className="studio-card p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Edit Lesson {lessonDraft.lessonNumber}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteLesson(lessonDraft.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-strand-media-tint px-3 py-1.5 text-xs font-semibold text-strand-media-deep hover:bg-strand-media-tint"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveLesson}
                    className="studio-btn-primary text-xs px-4 py-1.5"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Lesson
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">Lesson No.</label>
                  <input aria-label="number input"
                    type="number"
                    min={1}
                    value={lessonDraft.lessonNumber}
                    onChange={(e) =>
                      setLessonDraft({
                        ...lessonDraft,
                        lessonNumber: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600">Lesson Title</label>
                  <input aria-label="Lesson Title"
                    type="text"
                    value={lessonDraft.title}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Learning Objective
                </label>
                <input aria-label="Learning Objective"
                  type="text"
                  value={lessonDraft.learningObjective}
                  onChange={(e) =>
                    setLessonDraft({ ...lessonDraft, learningObjective: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {/* 3 "I can..." Objectives */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  “I can…” Success Criteria
                </label>
                {lessonDraft.objectives.map((obj, idx) => (
                  <div key={obj.id} className="flex items-center gap-2">
                    <span className="w-6 font-mono text-xs font-semibold text-slate-400">
                      0{idx + 1}
                    </span>
                    <input aria-label="Item text"
                      type="text"
                      value={obj.text}
                      onChange={(e) => {
                        const next = [...lessonDraft.objectives];
                        next[idx] = { ...next[idx], text: e.target.value };
                        setLessonDraft({ ...lessonDraft, objectives: next });
                      }}
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                ))}
              </div>

              {/* Quick Tip */}
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Quick Tip Scaffold (revealed on Red rating or score &lt; 60%)
                </label>
                <textarea
                  rows={2}
                  value={lessonDraft.quickTip}
                  onChange={(e) => setLessonDraft({ ...lessonDraft, quickTip: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>

              {/* Mini-Game Type & Editor */}
              <div className="space-y-4 border-t border-slate-100 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Lesson Mini-Game Configuration
                    </h4>
                    <p className="text-xs text-slate-500">
                      Choose the interactive mode and edit questions or pairs below.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                    {(
                      [
                        { id: 'quiz', label: 'Lightning Quiz' },
                        { id: 'match', label: 'Match-Up' },
                        { id: 'bug', label: 'Spot the Bug' },
                        { id: 'sequence', label: 'Sequence Builder' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleGameTypeSwitch(m.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          lessonDraft.gameType === m.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mode-specific editor */}
                {lessonDraft.gameType === 'quiz' && (
                  <QuizEditor
                    items={lessonDraft.gameData.filter(isQuizQuestion)}
                    onChange={(next) => setLessonDraft({ ...lessonDraft, gameData: next })}
                  />
                )}
                {lessonDraft.gameType === 'match' && (
                  <MatchEditor
                    items={lessonDraft.gameData.filter(isMatchPair)}
                    onChange={(next) => setLessonDraft({ ...lessonDraft, gameData: next })}
                  />
                )}
                {lessonDraft.gameType === 'bug' && (
                  <BugEditor
                    items={lessonDraft.gameData.filter(isBugQuestion)}
                    onChange={(next) => setLessonDraft({ ...lessonDraft, gameData: next })}
                  />
                )}
                {lessonDraft.gameType === 'sequence' && (
                  <SequenceEditor
                    items={lessonDraft.gameData.filter(isSequenceQuestion)}
                    onChange={(next) => setLessonDraft({ ...lessonDraft, gameData: next })}
                  />
                )}
              </div>

              {/* Exceeding Boss Challenge Editor */}
              <div className="space-y-3 border-t border-slate-100 pt-5">
                <h4 className="font-display text-sm font-bold text-slate-900">
                  Exceeding Boss Challenge (unlocked at 85%+)
                </h4>
                <textarea
                  rows={2}
                  value={lessonDraft.exceedingChallenge.prompt}
                  onChange={(e) =>
                    setLessonDraft({
                      ...lessonDraft,
                      exceedingChallenge: {
                        ...lessonDraft.exceedingChallenge,
                        prompt: e.target.value,
                      },
                    })
                  }
                  placeholder="Boss challenge scenario prompt…"
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
                <div className="space-y-2">
                  {lessonDraft.exceedingChallenge.options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="boss-correct-option"
                        checked={lessonDraft.exceedingChallenge.correctIndex === idx}
                        onChange={() =>
                          setLessonDraft({
                            ...lessonDraft,
                            exceedingChallenge: {
                              ...lessonDraft.exceedingChallenge,
                              correctIndex: idx,
                            },
                          })
                        }
                        title="Mark as correct option"
                      />
                      <input aria-label="Answer option"
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const nextOpts = [...lessonDraft.exceedingChallenge.options];
                          nextOpts[idx] = e.target.value;
                          setLessonDraft({
                            ...lessonDraft,
                            exceedingChallenge: {
                              ...lessonDraft.exceedingChallenge,
                              options: nextOpts,
                            },
                          });
                        }}
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                </div>
                <input aria-label="Explanation shown once completed…"
                  type="text"
                  placeholder="Explanation shown once completed…"
                  value={lessonDraft.exceedingChallenge.explanation}
                  onChange={(e) =>
                    setLessonDraft({
                      ...lessonDraft,
                      exceedingChallenge: {
                        ...lessonDraft.exceedingChallenge,
                        explanation: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ======================== BULK JSON CURRICULUM IMPORTER MODAL ======================== */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => setShowImportModal(false)}
        >
          <div
            className="studio-card flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-3.5">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                Import Unit JSON Pack
              </h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                aria-label="Close importer"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">Unit JSON Payload</span>
                <button
                  type="button"
                  onClick={() => {
                    setJsonInput(SAMPLE_IMPORT_JSON);
                    setImportError(null);
                  }}
                  className="text-xs font-semibold text-strand-systems-deep hover:underline"
                >
                  Insert Year 5 Sample Pack
                </button>
              </div>

              <textarea
                rows={12}
                spellCheck={false}
                placeholder='{ "unit": { "yearGroup": "Year 5", "term": "Term 2", "title": "...", "wordWall": [...] }, "lessons": [...] }'
                value={jsonInput}
                onChange={(e) => {
                  setJsonInput(e.target.value);
                  if (importError) setImportError(null);
                }}
                className="studio-input w-full font-mono text-xs"
              />

              {importError && (
                <div role="alert" className="rounded-xl border border-red-300 bg-strand-media-tint px-3.5 py-2.5 text-xs text-strand-media-deep">
                  {importError}
                </div>
              )}
            </div>

            <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-200 px-4 sm:px-6 py-3">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="studio-btn-secondary text-xs px-3.5 py-2"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleValidateAndImport}
                className="studio-btn-primary text-xs px-4 py-2"
              >
                <Upload className="h-4 w-4" />
                Validate &amp; Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MINI-GAME INLINE EDITORS
// ============================================================================
function QuizEditor({
  items,
  onChange,
}: {
  items: QuizQuestion[];
  onChange: (next: QuizQuestion[]) => void;
}) {
  return (
    <div className="space-y-4">
      {items.map((q, qIdx) => (
        <div key={q.id} className="space-y-2.5 border-b border-slate-100 pb-4 last:border-b-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">Question {qIdx + 1}</span>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== qIdx))}
              className="text-xs text-strand-media hover:underline"
            >
              Remove
            </button>
          </div>
          <input aria-label="Question prompt"
            type="text"
            value={q.prompt}
            onChange={(e) => {
              const next = [...items];
              next[qIdx] = { ...next[qIdx], prompt: e.target.value };
              onChange(next);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {q.options.map((opt, optIdx) => (
              <div key={optIdx} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`quiz-correct-${q.id}`}
                  checked={q.correctIndex === optIdx}
                  onChange={() => {
                    const next = [...items];
                    next[qIdx] = { ...next[qIdx], correctIndex: optIdx };
                    onChange(next);
                  }}
                />
                <input aria-label="Answer option"
                  type="text"
                  value={opt}
                  onChange={(e) => {
                    const next = [...items];
                    const opts = [...next[qIdx].options];
                    opts[optIdx] = e.target.value;
                    next[qIdx] = { ...next[qIdx], options: opts };
                    onChange(next);
                  }}
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                />
              </div>
            ))}
          </div>
          <input aria-label="Explanation feedback"
            type="text"
            placeholder="Explanation feedback"
            value={q.explanation}
            onChange={(e) => {
              const next = [...items];
              next[qIdx] = { ...next[qIdx], explanation: e.target.value };
              onChange(next);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onChange([
            ...items,
            {
              id: `q-${Date.now()}`,
              prompt: 'New multiple-choice question…',
              options: ['Option A', 'Option B', 'Option C', 'Option D'],
              correctIndex: 0,
              explanation: 'Explain the correct answer.',
            },
          ])
        }
        className="inline-flex items-center gap-1 text-xs font-semibold text-strand-systems-deep hover:underline"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Quiz Question
      </button>
    </div>
  );
}

function MatchEditor({
  items,
  onChange,
}: {
  items: MatchPair[];
  onChange: (next: MatchPair[]) => void;
}) {
  return (
    <div className="space-y-2.5">
      {items.map((pair, idx) => (
        <div key={pair.id} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
          <input aria-label="Left term / code block"
            type="text"
            placeholder="Left term / code block"
            value={pair.left}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...next[idx], left: e.target.value };
              onChange(next);
            }}
            className="sm:col-span-5 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
          />
          <input aria-label="Right matching meaning"
            type="text"
            placeholder="Right matching meaning"
            value={pair.right}
            onChange={(e) => {
              const next = [...items];
              next[idx] = { ...next[idx], right: e.target.value };
              onChange(next);
            }}
            className="sm:col-span-6 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={() => onChange(items.filter((_, i) => i !== idx))}
            className="sm:col-span-1 flex h-8 items-center justify-center rounded-lg text-slate-400 hover:bg-strand-media-tint hover:text-strand-media-deep"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onChange([...items, { id: `m-${Date.now()}`, left: 'New block or term', right: 'Matching action' }])
        }
        className="inline-flex items-center gap-1 text-xs font-semibold text-strand-systems-deep hover:underline"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Match Pair
      </button>
    </div>
  );
}

function BugEditor({
  items,
  onChange,
}: {
  items: BugQuestion[];
  onChange: (next: BugQuestion[]) => void;
}) {
  return (
    <div className="space-y-4">
      {items.map((b, bIdx) => (
        <div key={b.id} className="space-y-2.5 border-b border-slate-100 pb-4 last:border-b-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">Bug Scenario {bIdx + 1}</span>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== bIdx))}
              className="text-xs text-strand-media hover:underline"
            >
              Remove
            </button>
          </div>
          <input aria-label="Question prompt"
            type="text"
            value={b.prompt}
            onChange={(e) => {
              const next = [...items];
              next[bIdx] = { ...next[bIdx], prompt: e.target.value };
              onChange(next);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500">
              Code Lines (one per line) &amp; Buggy Line Number
            </label>
            <textarea
              rows={4}
              value={b.codeLines.join('\n')}
              onChange={(e) => {
                const lines = e.target.value.split('\n');
                const next = [...items];
                next[bIdx] = {
                  ...next[bIdx],
                  codeLines: lines,
                  bugLineIndex: Math.min(next[bIdx].bugLineIndex, Math.max(0, lines.length - 1)),
                };
                onChange(next);
              }}
              className="w-full rounded-lg border border-slate-300 bg-slate-900 p-2.5 font-mono text-xs text-slate-100"
            />
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span>Buggy line number (1-indexed):</span>
              <input aria-label="number input"
                type="number"
                min={1}
                max={Math.max(1, b.codeLines.length)}
                value={b.bugLineIndex + 1}
                onChange={(e) => {
                  const next = [...items];
                  const val = Math.max(1, Math.min(b.codeLines.length, Number(e.target.value) || 1));
                  next[bIdx] = { ...next[bIdx], bugLineIndex: val - 1 };
                  onChange(next);
                }}
                className="w-16 rounded border border-slate-300 px-2 py-0.5 font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            {b.reasonOptions.map((r, rIdx) => (
              <div key={rIdx} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`bug-reason-${b.id}`}
                  checked={b.correctReasonIndex === rIdx}
                  onChange={() => {
                    const next = [...items];
                    next[bIdx] = { ...next[bIdx], correctReasonIndex: rIdx };
                    onChange(next);
                  }}
                />
                <input aria-label="Resource label or URL"
                  type="text"
                  value={r}
                  onChange={(e) => {
                    const next = [...items];
                    const opts = [...next[bIdx].reasonOptions];
                    opts[rIdx] = e.target.value;
                    next[bIdx] = { ...next[bIdx], reasonOptions: opts };
                    onChange(next);
                  }}
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                />
              </div>
            ))}
          </div>
          <input aria-label="Explanation shown after submission"
            type="text"
            placeholder="Explanation shown after submission"
            value={b.explanation}
            onChange={(e) => {
              const next = [...items];
              next[bIdx] = { ...next[bIdx], explanation: e.target.value };
              onChange(next);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onChange([
            ...items,
            {
              id: `b-${Date.now()}`,
              prompt: 'Click the line with the error:',
              codeLines: ['when green flag clicked', 'set [Score] to (0)', 'change [Score] by (1)'],
              bugLineIndex: 2,
              reasonOptions: ['Explain why this line fails', 'Alternative distractor 1', 'Alternative distractor 2'],
              correctReasonIndex: 0,
              explanation: 'Explanation of the fix.',
            },
          ])
        }
        className="inline-flex items-center gap-1 text-xs font-semibold text-strand-systems-deep hover:underline"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Bug Challenge
      </button>
    </div>
  );
}

function SequenceEditor({
  items,
  onChange,
}: {
  items: SequenceQuestion[];
  onChange: (next: SequenceQuestion[]) => void;
}) {
  return (
    <div className="space-y-4">
      {items.map((seq, sIdx) => (
        <div key={seq.id} className="space-y-2.5 border-b border-slate-100 pb-4 last:border-b-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">Sequence Puzzle {sIdx + 1}</span>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== sIdx))}
              className="text-xs text-strand-media hover:underline"
            >
              Remove
            </button>
          </div>
          <input aria-label="Sequence prompt…"
            type="text"
            placeholder="Sequence prompt…"
            value={seq.prompt}
            onChange={(e) => {
              const next = [...items];
              next[sIdx] = { ...next[sIdx], prompt: e.target.value };
              onChange(next);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium"
          />
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500">
              Correct Top-to-Bottom Steps (one step per line — pupils receive these shuffled)
            </label>
            <textarea
              rows={4}
              value={seq.steps.join('\n')}
              onChange={(e) => {
                const lines = e.target.value.split('\n');
                const next = [...items];
                next[sIdx] = { ...next[sIdx], steps: lines };
                onChange(next);
              }}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs text-slate-900"
            />
          </div>
          <input aria-label="Optional progressive hint (shown if pupil clicks Need a Hint?)"
            type="text"
            placeholder="Optional progressive hint (shown if pupil clicks Need a Hint?)"
            value={seq.hint ?? ''}
            onChange={(e) => {
              const next = [...items];
              next[sIdx] = { ...next[sIdx], hint: e.target.value };
              onChange(next);
            }}
            className="w-full rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-1.5 text-xs text-slate-800"
          />
          <input aria-label="Explanation shown after checking order"
            type="text"
            placeholder="Explanation shown after checking order"
            value={seq.explanation}
            onChange={(e) => {
              const next = [...items];
              next[sIdx] = { ...next[sIdx], explanation: e.target.value };
              onChange(next);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onChange([
            ...items,
            {
              id: `s-${Date.now()}`,
              prompt: 'Put these computing steps into the correct sequence:',
              steps: [
                'Start with the trigger block',
                'Set up the initial state',
                'Run the core action',
                'Verify the output',
              ],
              hint: 'Think about which instruction must happen first before anything else can run.',
              explanation: 'Algorithms rely on precise sequence order so each step builds on the previous one.',
            },
          ])
        }
        className="inline-flex items-center gap-1 text-xs font-semibold text-strand-systems-deep hover:underline"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Sequence Puzzle
      </button>
    </div>
  );
}
