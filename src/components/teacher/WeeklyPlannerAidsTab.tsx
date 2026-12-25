import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Blocks,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  Gift,
  Lightbulb,
  Link2,
  Lock,
  Plus,
  Presentation,
  Printer,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  getEffectiveReferenceDate,
  getEffectiveTermContext,
  getScheduleKey,
  resolveTermSchedule,
} from '../../data/academicCalendar';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { AidCategory, LessonResourceLink, TermId, YearGroup } from '../../types/afl';
import { escapeCsvCell, parseResourceLinksCsv } from '../../utils/aflHelpers';
import { sortUnitsForTerm } from '../../utils/classroomGovernance';
import { printDomElement } from '../../utils/printHelper';
import {
  ComputingToolsFullAtlas,
  TeacherToolBoardCard,
} from '../shared/ComputingToolStudio';
import { LessonPresentationDeck } from '../shared/LessonPresentationDeck';
import { LessonVisualConceptBoard } from '../shared/LessonVisualConceptBoard';
import { LessonPlanAndExitTicketView } from './LessonPlanAndExitTicketView';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import {
  ScratchFullExplorer,
  TeacherScratchBoardStrip,
} from '../shared/ScratchVisualStudio';
import { Year3OnlineSafetyCharter } from '../shared/Year3OnlineSafetyCharter';
import { PrismSelect } from '../shared/PrismSelect';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

const PREVIEW_DATE_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Live Clock (auto)', value: '' },
  { label: 'Term 1 · Wk 1 Unit 1 (30 Aug 2026)', value: '2026-08-30' },
  { label: 'Term 1 · Wk 6 Mid-Terms (18 Oct 2026)', value: '2026-10-18' },
  { label: 'Term 1 · Wk 7 Unit 2 (1 Nov 2026)', value: '2026-11-01' },
  { label: 'Term 1 · Wk 12 Showcase (13 Dec 2026)', value: '2026-12-13' },
  { label: 'Term 2 · Wk 1 (4 Jan 2027)', value: '2027-01-04' },
  { label: 'Term 2 · Wk 3 (17 Jan 2027)', value: '2027-01-17' },
  { label: 'Term 2 · Wk 5 Mid-Terms (31 Jan)', value: '2027-01-31' },
  { label: 'Term 2 · Wk 7 Unit 4 (14 Feb)', value: '2027-02-14' },
  { label: 'Term 2 · Wk 10 Assessments (14 Mar)', value: '2027-03-14' },
  { label: 'Term 3 · Wk 1 Unit 5 (4 Apr)', value: '2027-04-04' },
  { label: 'Term 3 · Wk 7 Unit 6 (23 May)', value: '2027-05-23' },
  { label: 'End of Year · All Unlocked (24 Jun)', value: '2027-06-24' },
];

const AID_CATEGORY_META: Record<
  AidCategory,
  { badge: string; classes: string }
> = {
  'starter-scaffold': {
    badge: 'Starter Support',
    classes: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  'visual-walkthrough': {
    badge: 'Visual Guide',
    classes: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  },
  'stretch-challenge': {
    badge: 'Greater Depth',
    classes: 'border-violet-200 bg-violet-50 text-violet-800',
  },
  'parent-home-guide': {
    badge: 'Family Home Guide',
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
};

type DrawerTab = 'delivery' | 'aids' | 'slides' | 'plan' | 'resources';

export function WeeklyPlannerAidsTab() {
  const db = useAfLDatabase();
  const schedule = db.settings.schedule;

  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const [selectedTerm, setSelectedTerm] = useState<TermId>(
    () => getEffectiveTermContext(schedule).currentTerm
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('aids');
  const [showScratchAtlasModal, setShowScratchAtlasModal] = useState(false);
  const [showToolsAtlasModal, setShowToolsAtlasModal] = useState(false);
  const aidPanelRef = useRef<HTMLElement | null>(null);

  useLockBodyScroll(showScratchAtlasModal || showToolsAtlasModal);

  // Teaching Aid assignment states
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedPupilCode, setSelectedPupilCode] = useState<string>('');
  const [teacherNote, setTeacherNote] = useState('');
  const [assignFeedback, setAssignFeedback] = useState<string | null>(null);

  // Custom Resource link states
  const [resTitle, setResTitle] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resKind, setResKind] = useState<LessonResourceLink['kind']>('slides');
  const [resNote, setResNote] = useState('');
  const [bulkResCsv, setBulkResCsv] = useState('');
  const [bulkResFeedback, setBulkResFeedback] = useState<string | null>(null);

  const termUnits = useMemo(
    () => sortUnitsForTerm(db.units, selectedYear, selectedTerm),
    [db.units, selectedYear, selectedTerm]
  );

  const termUnitIds = useMemo(() => termUnits.map((u) => u.id), [termUnits]);

  const resolvedSlots = useMemo(
    () =>
      resolveTermSchedule({
        yearGroup: selectedYear,
        term: selectedTerm,
        lessons: db.lessons,
        unitIdsForTerm: termUnitIds,
        schedule,
      }),
    [selectedYear, selectedTerm, db.lessons, termUnitIds, schedule]
  );

  const teachingSlots = useMemo(
    () => resolvedSlots.filter((s) => !s.week.isHoliday && s.lesson),
    [resolvedSlots]
  );

  const compressedWeeksInTerm = useMemo(
    () => teachingSlots.filter((s) => s.week.isCompressedWeek),
    [teachingSlots]
  );

  // Keep selectedLessonId valid when switching year or term
  useEffect(() => {
    if (!teachingSlots.some((s) => s.lesson?.id === selectedLessonId)) {
      const current = teachingSlots.find((s) => s.status === 'current') ?? teachingSlots[0];
      setSelectedLessonId(current?.lesson?.id ?? '');
    }
  }, [teachingSlots, selectedLessonId]);

  const selectedSlot = useMemo(
    () => teachingSlots.find((s) => s.lesson?.id === selectedLessonId) ?? teachingSlots[0] ?? null,
    [teachingSlots, selectedLessonId]
  );
  const selectedLesson = selectedSlot?.lesson ?? null;
  const selectedUnit = useMemo(
    () => db.units.find((u) => u.id === selectedLesson?.unitId) ?? termUnits[0] ?? null,
    [db.units, selectedLesson, termUnits]
  );

  // Classes for the selected year group (from NIS West Bay 21 classes)
  const yearClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of db.students) {
      if (s.active && s.yearGroup === selectedYear) set.add(s.className);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.students, selectedYear]);

  useEffect(() => {
    if (!yearClasses.includes(selectedClass)) {
      setSelectedClass(yearClasses[0] ?? '');
    }
  }, [yearClasses, selectedClass]);

  const classPupils = useMemo(
    () =>
      db.students
        .filter((s) => s.active && s.className === selectedClass)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.students, selectedClass]
  );

  useEffect(() => {
    if (!classPupils.some((p) => p.code === selectedPupilCode)) {
      setSelectedPupilCode(classPupils[0]?.code ?? '');
    }
  }, [classPupils, selectedPupilCode]);

  // Smart AfL Auto-Target: Pupils in selectedClass with Red/Amber ratings or <75% on selectedLesson
  const strugglingPupilsInClass = useMemo(() => {
    if (!selectedLesson) return [];
    return classPupils.filter((p) => {
      const pAssess = db.assessments.filter(
        (a) => a.studentCode === p.code && a.lessonId === selectedLesson.id && !a.absent
      );
      const pScore = db.gameScores.find(
        (s) => s.studentCode === p.code && s.lessonId === selectedLesson.id
      );
      const hasRedOrAmber = pAssess.some(
        (a) => a.currentRating === 'red' || a.currentRating === 'amber' || a.needsHelp
      );
      const lowScore = pScore !== undefined && pScore.bestScorePct < 75;
      return hasRedOrAmber || lowScore;
    });
  }, [classPupils, db.assessments, db.gameScores, selectedLesson]);

  const lessonAssignedAids = useMemo(() => {
    if (!selectedLesson) return [];
    return db.assignedAids.filter((a) => a.lessonId === selectedLesson.id);
  }, [db.assignedAids, selectedLesson]);

  const refDateInfo = getEffectiveReferenceDate(schedule);
  const manualWeekCap =
    schedule.manualUnlockedWeekByTerm[getScheduleKey(selectedYear, selectedTerm)] ?? 3;

  // ===================== REORDERING HANDLERS =====================
  const orderedIds = useMemo(
    () => teachingSlots.map((s) => s.lesson!.id),
    [teachingSlots]
  );

  const handleMoveByDelta = (lessonId: string, delta: -1 | 1) => {
    const idx = orderedIds.indexOf(lessonId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= orderedIds.length) return;
    const copy = [...orderedIds];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    dataService.reorderTermLessons(selectedYear, selectedTerm, copy);
  };

  const handleMoveToWeekIndex = (lessonId: string, targetIndex: number) => {
    const idx = orderedIds.indexOf(lessonId);
    if (idx < 0 || targetIndex < 0 || targetIndex >= orderedIds.length || idx === targetIndex) return;
    const copy = [...orderedIds];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIndex, 0, moved);
    dataService.reorderTermLessons(selectedYear, selectedTerm, copy);
  };

  const handlePushWeekToClass = (lessonId: string, unitId: string) => {
    if (!selectedClass) return;
    dataService.setClassActiveLesson(selectedClass, unitId, lessonId);
    setAssignFeedback(`Set ${selectedClass}’s live classroom lesson to this week’s lesson.`);
    window.setTimeout(() => setAssignFeedback(null), 2600);
  };

  // ===================== TEACHING AID ASSIGN HANDLERS =====================
  const showTempAssignMsg = (msg: string) => {
    setAssignFeedback(msg);
    window.setTimeout(() => setAssignFeedback(null), 3200);
  };

  const handleAssignToStruggling = (cardId: string, title: string, category: AidCategory) => {
    if (!selectedLesson || !selectedClass) return;
    if (strugglingPupilsInClass.length === 0) {
      showTempAssignMsg(`No Red/Amber pupils currently flagged in ${selectedClass} for this lesson.`);
      return;
    }
    const count = dataService.bulkAssignAidToPupils({
      lessonId: selectedLesson.id,
      aidId: cardId,
      aidTitle: title,
      category,
      className: selectedClass,
      studentCodes: strugglingPupilsInClass.map((p) => p.code),
      teacherNote:
        teacherNote.trim() ||
        'Use this step-by-step help card in class or at home — you have got this!',
    });
    showTempAssignMsg(
      `Assigned “${title}” to ${count} Red/Amber pupil${count === 1 ? '' : 's'} in ${selectedClass}.`
    );
  };

  const handleAssignToClass = (cardId: string, title: string, category: AidCategory) => {
    if (!selectedLesson || !selectedClass) return;
    dataService.assignTeachingAid({
      lessonId: selectedLesson.id,
      aidId: cardId,
      aidTitle: title,
      category,
      targetType: 'class',
      targetId: selectedClass,
      className: selectedClass,
      teacherNote:
        teacherNote.trim() ||
        `Shared with all of ${selectedClass} to support this week’s Computing pack.`,
    });
    showTempAssignMsg(`Assigned “${title}” to whole class ${selectedClass}.`);
  };

  const handleAssignToPupil = (cardId: string, title: string, category: AidCategory) => {
    if (!selectedLesson || !selectedClass || !selectedPupilCode) return;
    const pupil = classPupils.find((p) => p.code === selectedPupilCode);
    dataService.assignTeachingAid({
      lessonId: selectedLesson.id,
      aidId: cardId,
      aidTitle: title,
      category,
      targetType: 'pupil',
      targetId: selectedPupilCode,
      className: selectedClass,
      teacherNote:
        teacherNote.trim() ||
        'Personal help sheet from Mr. Mohammed Omar — read the steps calmly at your own pace.',
    });
    showTempAssignMsg(`Assigned “${title}” to ${pupil?.displayName ?? selectedPupilCode}.`);
  };

  // ===================== CUSTOM RESOURCE HANDLERS =====================
  const handleAddResource = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedLesson || !resTitle.trim() || !resUrl.trim()) return;
    const raw = resUrl.trim();
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw)) {
      showTempAssignMsg('Please enter a valid web address starting with https:// or http://.');
      return;
    }
    const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    let safeUrl: string;
    try {
      const parsed = new URL(candidate);
      if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || !parsed.hostname.includes('.')) {
        showTempAssignMsg('Please enter a valid web address (e.g. https://docs.google.com/...).');
        return;
      }
      safeUrl = parsed.toString();
    } catch {
      showTempAssignMsg('Please enter a valid web address (e.g. https://docs.google.com/...).');
      return;
    }
    dataService.addLessonResourceLink(selectedLesson.id, {
      title: resTitle.trim(),
      url: safeUrl,
      kind: resKind,
      ...(resNote.trim() ? { note: resNote.trim() } : {}),
    });
    setResTitle('');
    setResUrl('');
    setResNote('');
  };

  const handleDownloadResourceTemplate = () => {
    const header = ['LessonID', 'Title', 'URL', 'Kind', 'Note'];
    const sampleRows = teachingSlots.slice(0, 4).map((slot, i) => [
      slot.lesson?.id ?? '',
      `${slot.week.label} Lesson Slides`,
      `https://example.school/computing/${slot.lesson?.id ?? `lesson-${i + 1}`}`,
      i % 2 === 0 ? 'slides' : 'worksheet',
      'Optional home review sheet',
    ]);
    const csv =
      '\uFEFF' + [header, ...sampleRows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NIS_Computing_Resources_${selectedYear.replace(/\s+/g, '')}_${selectedTerm.replace(/\s+/g, '')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleBulkResourceCsvFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setBulkResCsv(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportBulkResources = () => {
    const { rows, errors } = parseResourceLinksCsv(bulkResCsv);
    const added = rows.length > 0 ? dataService.bulkAddLessonResourceLinks(rows) : 0;
    if (added > 0) setBulkResCsv('');
    setBulkResFeedback(
      errors.length > 0
        ? `Added ${added} link(s). ${errors.length} row(s) skipped: ${errors[0]}`
        : `Attached ${added} resource link${added === 1 ? '' : 's'} to matching weekly lessons.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Planner & Qatar Calendar Drip-Release Control Bar */}
      <section className="studio-card p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
              <Calendar className="h-4 w-4" />
              <span>Newton Group Academic Calendar 2026–2027 · Weekly Drip-Release &amp; Teaching Aids</span>
            </div>
            <h1 className="mt-1 font-display text-xl font-extrabold text-slate-900">
              Weekly Planner, Lesson Order &amp; Ready-Made Teaching Aids
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Lessons unlock automatically each week on the 2026–2027 academic calendar (skipping scheduled school breaks). Reorder any teaching week or push ready-made help packs straight to pupils.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Year Group Selector */}
            <div className="flex items-center gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1">
              {YEAR_GROUPS.map((yg) => (
                <button
                  key={yg}
                  type="button"
                  onClick={() => setSelectedYear(yg)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                    selectedYear === yg
                      ? 'border-indigo-950 bg-indigo-800 text-white shadow-xs'
                      : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-500 hover:bg-indigo-50'
                  }`}
                >
                  {yg}
                </button>
              ))}
            </div>

            {/* Term Selector */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1">
              {(['Term 1', 'Term 2', 'Term 3'] as const).map((t) => {
                const unitSpan =
                  t === 'Term 1' ? '(Units 1–2)' : t === 'Term 2' ? '(Units 3–4)' : '(Units 5–6)';
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setSelectedTerm(t);
                      dataService.updateScheduleSettings({ activeTerm: t });
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      selectedTerm === t
                        ? 'border-slate-950 bg-slate-900 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-500 hover:bg-indigo-50'
                    }`}
                  >
                    {t} {unitSpan}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Drip-Release Mode & Preview Date Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-slate-700">Pupil Unlock Mode:</span>
            <div className="inline-flex gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => dataService.updateScheduleSettings({ unlockMode: 'calendar-auto' })}
                className={`rounded-lg border px-3 py-1.5 font-bold transition-colors whitespace-nowrap ${
                  schedule.unlockMode === 'calendar-auto'
                    ? 'border-indigo-950 bg-indigo-800 text-white shadow-xs'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-500 hover:bg-indigo-50'
                }`}
              >
                Auto Academic Calendar
              </button>
              <button
                type="button"
                onClick={() => dataService.updateScheduleSettings({ unlockMode: 'manual' })}
                className={`rounded-lg border px-3 py-1.5 font-bold transition-colors whitespace-nowrap ${
                  schedule.unlockMode === 'manual'
                    ? 'border-indigo-950 bg-indigo-800 text-white shadow-xs'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-500 hover:bg-indigo-50'
                }`}
              >
                Manual Week Cap
              </button>
            </div>

            {schedule.unlockMode === 'calendar-auto' ? (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="preview-date-select" className="font-medium text-slate-600">
                  Calendar Date:
                </label>
                <PrismSelect
                  id="preview-date-select"
                  value={schedule.simulatedDate ?? ''}
                  onChange={(e) =>
                    dataService.updateScheduleSettings({
                      simulatedDate: e.target.value || null,
                    })
                  }
                  className="studio-input py-1.5 px-2.5 text-xs font-medium"
                >
                  {PREVIEW_DATE_PRESETS.map((p) => (
                    <option key={p.label} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </PrismSelect>
                <span className="text-slate-500">
                  Active date: <strong className="font-mono text-slate-800">{refDateInfo.isoDate}</strong>
                  {refDateInfo.isSimulated ? ' (Preview)' : refDateInfo.isPreTermFloor ? ' (Term 1 W1 floor)' : ' (Live)'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <label htmlFor="manual-week-cap" className="font-medium text-slate-600">
                  Unlock up to:
                </label>
                <PrismSelect
                  id="manual-week-cap"
                  value={manualWeekCap}
                  onChange={(e) =>
                    dataService.setManualUnlockedWeek(selectedYear, selectedTerm, Number(e.target.value))
                  }
                  className="studio-input py-1.5 px-2.5 text-xs font-semibold"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={w}>
                      Week {w} (Weeks 1–{w} accessible at home)
                    </option>
                  ))}
                </PrismSelect>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowScratchAtlasModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-violet-500 bg-violet-100 px-3 py-1.5 text-xs font-bold text-violet-950 hover:border-violet-700 hover:bg-violet-200 transition-colors whitespace-nowrap shadow-2xs"
            >
              <Blocks className="h-3.5 w-3.5" />
              {selectedYear} Scratch Atlas
            </button>
            <button
              type="button"
              onClick={() => setShowToolsAtlasModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-sky-500 bg-sky-100 px-3 py-1.5 text-xs font-bold text-sky-950 hover:border-sky-700 hover:bg-sky-200 transition-colors whitespace-nowrap shadow-2xs"
            >
              <Wrench className="h-3.5 w-3.5" />
              {selectedYear} Tools Atlas
            </button>
            <button
              type="button"
              onClick={() => dataService.resetTermLessonOrder(selectedYear, selectedTerm)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-800 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Default Lesson Order
            </button>
          </div>
        </div>
      </section>

      {/* Main Split Workspace: 12-Week Calendar Reorder Board + Selected Lesson Teaching Aids Studio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* LEFT COLUMN: 12-Week Interactive Schedule & Reorder Board */}
        <section className="lg:col-span-7 studio-card overflow-hidden no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 bg-slate-50/70">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {selectedYear} · {selectedTerm} Teaching Schedule
              </h2>
              <p className="text-xs text-slate-500">
                Use the arrows or week selector to swap lessons anytime; pupils’ Weekly Packs update immediately.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-indigo-800 tabular-nums">
              {teachingSlots.filter((s) => s.status !== 'locked').length} / {teachingSlots.length} unlocked
            </span>
          </div>

          {compressedWeeksInTerm.length > 0 && (
            <div className="border-b border-amber-200 bg-amber-50/75 px-5 py-3.5 text-xs text-amber-950 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Compressed End-of-Term Pacing Alert ({selectedTerm}) ·{' '}
                  {compressedWeeksInTerm
                    .map((s) => `${s.week.label} (${s.week.teachingDays ?? 2} teaching days)`)
                    .join(' & ')}
                </span>
              </div>
              <p className="leading-relaxed text-amber-900/90">
                Classes meeting once a week may miss a lab slot during shortened end-of-term weeks.
                Use the pacing notes below to combine Lesson 5 &amp; Lesson 6 or unlock the Home Learning
                Pack quiz early so every class finishes the unit cleanly.
              </p>
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {resolvedSlots.map((slot) => {
              if (slot.status === 'holiday') {
                return (
                  <div
                    key={slot.week.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-amber-50/70 px-5 py-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg border border-amber-300 bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                        {slot.week.label}
                      </span>
                      <span className="font-medium text-amber-950">{slot.week.dateRangeLabel}</span>
                    </div>
                    <span className="text-amber-800 font-medium">{slot.week.specialEvent}</span>
                  </div>
                );
              }

              const lesson = slot.lesson;
              if (!lesson) return null;
              const unit = db.units.find((u) => u.id === lesson.unitId);
              const lessonIdx = orderedIds.indexOf(lesson.id);
              const isSelected = selectedLesson?.id === lesson.id;
              const isUnlocked = slot.status === 'current' || slot.status === 'unlocked';
              const customResCount = lesson.homePack?.externalResources?.length ?? 0;
              const assignedCount = db.assignedAids.filter((a) => a.lessonId === lesson.id).length;

              return (
                <div
                  key={slot.week.id}
                  onClick={() => setSelectedLessonId(lesson.id)}
                  className={`cursor-pointer px-5 py-3.5 transition-colors ${
                    isSelected
                      ? 'bg-indigo-50/75 ring-1 ring-inset ring-indigo-300'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold ${
                            slot.status === 'current'
                              ? 'bg-indigo-800 text-white'
                              : isUnlocked
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {slot.week.label}
                          {slot.status === 'current' ? ' · LIVE' : ''}
                        </span>
                        <span className="text-slate-500 font-medium">
                          {slot.week.dateRangeLabel}
                          {slot.week.isCompressedWeek && slot.week.teachingDays
                            ? ` · ${slot.week.teachingDays}-day compressed week`
                            : ''}
                        </span>
                        {slot.week.specialEvent && (
                          <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            {slot.week.specialEvent}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-bold text-slate-900">{lesson.title}</span>
                        <span className="text-xs text-slate-500">
                          · Unit {unit?.unitNumber ?? ''} L{lesson.lessonNumber}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span>{unit?.title}</span>
                        {assignedCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                            <Gift className="h-3 w-3" />
                            {assignedCount} aid{assignedCount === 1 ? '' : 's'} assigned
                          </span>
                        )}
                        {customResCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-indigo-800">
                            <Link2 className="h-3 w-3" />
                            {customResCount} custom link{customResCount === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>

                      {slot.week.pacingGuidance && (
                        <p className="mt-1 rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-1.5 text-[11px] leading-snug text-amber-950">
                          <strong className="font-bold">Pacing Tip:</strong> {slot.week.pacingGuidance}
                        </p>
                      )}
                    </div>

                    {/* Inline Reorder & Pinpoint Lock Controls */}
                    <div
                      className="flex flex-wrap items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={lessonIdx <= 0}
                        onClick={() => handleMoveByDelta(lesson.id, -1)}
                        title="Move lesson one week earlier"
                        className="rounded-lg border-2 border-slate-400 bg-slate-100 p-1.5 text-slate-800 hover:border-indigo-800 hover:bg-indigo-50 hover:text-indigo-950 disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={lessonIdx >= orderedIds.length - 1}
                        onClick={() => handleMoveByDelta(lesson.id, 1)}
                        title="Move lesson one week later"
                        className="rounded-lg border-2 border-slate-400 bg-slate-100 p-1.5 text-slate-800 hover:border-indigo-800 hover:bg-indigo-50 hover:text-indigo-950 disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>

                      <PrismSelect
                        aria-label={`Move ${lesson.title} to week`}
                        value={lessonIdx}
                        onChange={(e) => handleMoveToWeekIndex(lesson.id, Number(e.target.value))}
                        className="rounded-lg border-2 border-slate-400 bg-white px-2 py-1 text-[11px] font-bold text-slate-900 focus:border-indigo-800 focus:outline-none"
                      >
                        {teachingSlots.map((ts, idx) => (
                          <option key={ts.week.id} value={idx}>
                            Wk {ts.week.teachingWeekNumber}
                          </option>
                        ))}
                      </PrismSelect>

                      <button
                        type="button"
                        onClick={() => {
                          const nextMode =
                            slot.overrideApplied === null
                              ? isUnlocked
                                ? 'locked'
                                : 'unlocked'
                              : slot.overrideApplied === 'unlocked'
                                ? 'locked'
                                : null;
                          dataService.setWeekOverride(selectedYear, slot.week.id, nextMode);
                        }}
                        title={
                          slot.overrideApplied
                            ? `Manual override (${slot.overrideApplied}) — click to cycle`
                            : isUnlocked
                              ? 'Unlocked by schedule — click to force lock'
                              : 'Locked by schedule — click to force unlock early'
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                          slot.overrideApplied === 'unlocked'
                            ? 'border-emerald-700 bg-emerald-100 text-emerald-950 hover:bg-emerald-200'
                            : slot.overrideApplied === 'locked'
                              ? 'border-rose-600 bg-rose-100 text-rose-950 hover:bg-rose-200'
                              : isUnlocked
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900 hover:border-emerald-700'
                                : 'border-slate-400 bg-slate-100 text-slate-800 hover:border-indigo-800 hover:bg-indigo-50 hover:text-indigo-950'
                        }`}
                      >
                        {isUnlocked ? (
                          <Unlock className="h-3 w-3" />
                        ) : (
                          <Lock className="h-3 w-3" />
                        )}
                        {slot.overrideApplied
                          ? slot.overrideApplied === 'unlocked'
                            ? 'Forced Open'
                            : 'Forced Lock'
                          : isUnlocked
                            ? 'Open'
                            : 'Locked'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT COLUMN: Selected Lesson Teaching Aids & Resource Studio */}
        <section ref={aidPanelRef} className="lg:col-span-5 studio-card overflow-hidden print-report-page lg:sticky lg:top-24">
          {selectedLesson && selectedUnit ? (
            <>
              <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
                      {selectedSlot?.week.label} · {selectedUnit.title}
                    </div>
                    <h2 className="mt-0.5 font-display text-lg font-extrabold text-slate-900">
                      {selectedLesson.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {selectedSlot?.week.dateRangeLabel} · Lesson ID:{' '}
                      <code className="font-mono text-slate-700">{selectedLesson.id}</code>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      printDomElement(aidPanelRef.current, {
                        title: `${selectedUnit.yearGroup} ${selectedLesson.title} — Teaching Aids Summary`,
                      })
                    }
                    title="Print teaching aid summary"
                    className="studio-btn-secondary text-xs px-2.5 py-1.5 no-print shrink-0"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Quick Push to Live Class + Drawer Sub-Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                  <div className="flex flex-wrap items-center gap-1 rounded-xl border-2 border-slate-300 bg-white p-1">
                    {(
                      [
                        { id: 'aids', label: 'Assign Aids' },
                        { id: 'slides', label: 'Presentation' },
                        { id: 'plan', label: 'Lesson Plan & Exit Ticket' },
                        { id: 'delivery', label: 'Delivery Guide' },
                        { id: 'resources', label: 'Slides & Links' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDrawerTab(t.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                          drawerTab === t.id
                            ? 'bg-indigo-800 text-white shadow-xs'
                            : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-950'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {selectedClass && (
                    <button
                      type="button"
                      onClick={() => handlePushWeekToClass(selectedLesson.id, selectedUnit.id)}
                      className="text-[11px] font-semibold text-indigo-800 hover:underline whitespace-nowrap"
                    >
                      Set live for {selectedClass} →
                    </button>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-5 max-h-[760px] overflow-y-auto">
                {assignFeedback && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 no-print">
                    {assignFeedback}
                  </div>
                )}

                {/* ============ SUB-TAB 0: FORMAL LESSON PLAN & 4-UP EXIT TICKETS ============ */}
                {drawerTab === 'plan' && (
                  <LessonPlanAndExitTicketView lesson={selectedLesson} unit={selectedUnit} />
                )}

                {/* ============ SUB-TAB 1: TEACHER DELIVERY COMPANION ============ */}
                {drawerTab === 'delivery' && selectedLesson.teachingAids && (
                  <div className="space-y-5">
                    <LessonVisualConceptBoard
                      lesson={selectedLesson}
                      unit={selectedUnit}
                      compact
                    />
                    {selectedUnit.yearGroup === 'Year 3' && selectedUnit.term === 'Term 1' && (
                      <Year3OnlineSafetyCharter compact />
                    )}
                    <TeacherScratchBoardStrip lesson={selectedLesson} unit={selectedUnit} />
                    <TeacherToolBoardCard lesson={selectedLesson} unit={selectedUnit} />

                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>5-Minute Live Board Demo Script</span>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-800">
                        {selectedLesson.teachingAids.liveDemoScript}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                        <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                        <span>Common First-Timer Misconceptions &amp; Quick Fixes</span>
                      </div>
                      {selectedLesson.teachingAids.commonMisconceptions.map((mc, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1 text-xs"
                        >
                          <p className="font-semibold text-slate-900">
                            Misconception: {mc.misconception}
                          </p>
                          <p className="text-slate-700 leading-relaxed">
                            <strong className="text-emerald-800">Quick Fix:</strong> {mc.quickFix}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>2-Minute Plenary Question</span>
                      </div>
                      <p className="text-sm font-medium text-emerald-950 leading-relaxed">
                        {selectedLesson.teachingAids.plenaryQuestion}
                      </p>
                    </div>
                  </div>
                )}

                {/* ============ SUB-TAB 2: READY-MADE DIFFERENTIATED TEACHING AIDS ASSIGNER ============ */}
                {drawerTab === 'aids' && selectedLesson.teachingAids && (
                  <div className="space-y-5">
                    {/* Target Class & Pupil Picker */}
                    <div className="studio-panel p-4 space-y-3 no-print">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-indigo-800" />
                          Target Audience ({selectedYear})
                        </span>
                        <span className="text-[11px] font-semibold text-rose-700">
                          {strugglingPupilsInClass.length} Red/Amber in {selectedClass}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="aid-class-select" className="block text-[11px] font-semibold text-slate-600">
                            Class
                          </label>
                          <PrismSelect
                            id="aid-class-select"
                            value={selectedClass}
                            onChange={(e) => setSelectedClass(e.target.value)}
                            className="studio-input mt-1 w-full py-1.5 px-2.5 text-xs font-semibold bg-white"
                          >
                            {yearClasses.map((cls) => (
                              <option key={cls} value={cls}>
                                {cls} ({db.students.filter((s) => s.active && s.className === cls).length} pupils)
                              </option>
                            ))}
                          </PrismSelect>
                        </div>

                        <div>
                          <label htmlFor="aid-pupil-select" className="block text-[11px] font-semibold text-slate-600">
                            Specific Pupil (Full Name)
                          </label>
                          <PrismSelect
                            id="aid-pupil-select"
                            value={selectedPupilCode}
                            onChange={(e) => setSelectedPupilCode(e.target.value)}
                            className="studio-input mt-1 w-full py-1.5 px-2.5 text-xs bg-white"
                          >
                            {classPupils.map((p) => (
                              <option key={p.code} value={p.code}>
                                {p.displayName} ({p.code})
                              </option>
                            ))}
                          </PrismSelect>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="aid-teacher-note" className="block text-[11px] font-semibold text-slate-600">
                          Optional Note from {SCHOOL_INFO.teacherName}
                        </label>
                        <input
                          id="aid-teacher-note"
                          type="text"
                          maxLength={220}
                          placeholder="e.g., Try steps 1–3 at home before Sunday’s Computing lab!"
                          value={teacherNote}
                          onChange={(e) => setTeacherNote(e.target.value)}
                          className="studio-input mt-1 w-full py-1.5 px-3 text-xs bg-white"
                        />
                      </div>
                    </div>

                    {/* Featured Interactive Lesson Presentation Teaching Aid Assigner */}
                    <div className="rounded-xl border-2 border-indigo-300 bg-indigo-50/70 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-md border border-indigo-300 bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-900">
                            <Presentation className="h-3 w-3" />
                            Interactive Presentation Teaching Aid
                          </span>
                          <h3 className="mt-1 font-display text-sm font-extrabold text-slate-900">
                            Lesson Slides &amp; Audio Narration
                          </h3>
                          <p className="text-[11px] text-slate-600">
                            Assign the interactive 6-slide lesson presentation (plus any attached Slides links) directly to pupils’ top help banner.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-indigo-200 no-print">
                        <button
                          type="button"
                          onClick={() =>
                            handleAssignToClass(
                              `${selectedLesson.id}-presentation-aid`,
                              `Lesson Presentation: ${selectedLesson.title}`,
                              'visual-walkthrough'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-800 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-900 active:scale-95 transition-all whitespace-nowrap"
                        >
                          <Presentation className="h-3 w-3" />
                          Assign to Whole Class ({selectedClass})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAssignToStruggling(
                              `${selectedLesson.id}-presentation-aid`,
                              `Lesson Presentation: ${selectedLesson.title}`,
                              'visual-walkthrough'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 active:scale-95 transition-all whitespace-nowrap"
                        >
                          <Send className="h-3 w-3" />
                          Red &amp; Amber ({strugglingPupilsInClass.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setDrawerTab('slides')}
                          className="inline-flex items-center gap-1 rounded-lg border-2 border-indigo-400 bg-white px-2.5 py-1.5 text-[11px] font-bold text-indigo-900 hover:bg-indigo-100 whitespace-nowrap"
                        >
                          Preview Slides
                        </button>
                      </div>
                    </div>

                    {/* 4 Ready-Made Differentiated Assignable Aid Cards */}
                    <div className="space-y-3">
                      {selectedLesson.teachingAids.assignableCards.map((card) => {
                        const meta = AID_CATEGORY_META[card.category];
                        return (
                          <div
                            key={card.id}
                            className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <span
                                  className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.classes}`}
                                >
                                  {meta.badge}
                                </span>
                                <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                                  {card.title}
                                </h3>
                                <p className="text-[11px] text-slate-500">{card.targetAudience}</p>
                              </div>
                            </div>

                            <p className="text-xs leading-relaxed text-slate-700">{card.summary}</p>

                            <ul className="space-y-1 text-xs text-slate-600 pl-4 list-disc">
                              {card.steps.map((st, idx) => (
                                <li key={idx}>{st}</li>
                              ))}
                            </ul>

                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 no-print">
                              <button
                                type="button"
                                onClick={() =>
                                  handleAssignToStruggling(card.id, card.title, card.category)
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 active:scale-95 transition-all whitespace-nowrap"
                              >
                                <Send className="h-3 w-3" />
                                Red &amp; Amber ({strugglingPupilsInClass.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAssignToClass(card.id, card.title, card.category)}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-800 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-900 active:scale-95 transition-all whitespace-nowrap"
                              >
                                <Users className="h-3 w-3" />
                                Whole {selectedClass}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAssignToPupil(card.id, card.title, card.category)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-indigo-400 hover:text-indigo-800 active:scale-95 transition-all whitespace-nowrap"
                              >
                                Selected Pupil
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Assigned Aids Status Tracker */}
                    {lessonAssignedAids.length > 0 && (
                      <div className="border-t border-slate-200 pt-4 space-y-2.5 no-print">
                        <h3 className="text-xs font-bold text-slate-900">
                          Currently Assigned for This Lesson ({lessonAssignedAids.length})
                        </h3>
                        <div className="space-y-2">
                          {lessonAssignedAids.map((a) => {
                            const pupilName =
                              a.targetType === 'pupil'
                                ? db.students.find((s) => s.code === a.targetId)?.displayName ?? a.targetId
                                : `Whole Class ${a.targetId}`;
                            return (
                              <div
                                key={a.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">
                                    {a.aidTitle} → {pupilName}
                                  </div>
                                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                                    <span>{a.className}</span>
                                    {a.openedByPupil ? (
                                      <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
                                        <CheckCircle2 className="h-3 w-3" />
                                        Opened by pupil
                                      </span>
                                    ) : (
                                      <span>Waiting for pupil</span>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => dataService.removeAssignedAid(a.id)}
                                  aria-label="Remove assigned aid"
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ============ SUB-TAB 3: INTERACTIVE PRESENTATION PREVIEW ============ */}
                {drawerTab === 'slides' && (
                  <div className="space-y-4">
                    <LessonPresentationDeck
                      lesson={selectedLesson}
                      unit={selectedUnit}
                      weekLabel={selectedSlot?.week.label}
                      compact
                      onAssignPresentationAid={() =>
                        handleAssignToClass(
                          `${selectedLesson.id}-presentation-aid`,
                          `Lesson Presentation: ${selectedLesson.title}`,
                          'visual-walkthrough'
                        )
                      }
                    />
                  </div>
                )}

                {/* ============ SUB-TAB 4: CUSTOM LESSON PRESENTATIONS & RESOURCES ============ */}
                {drawerTab === 'resources' && (
                  <div className="space-y-5 no-print">
                    <form onSubmit={handleAddResource} className="studio-panel p-4 space-y-3">
                      <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Plus className="h-3.5 w-3.5 text-indigo-800" />
                        Attach Presentation or Resource Link to This Week’s Pupil Pack
                      </h3>
                      <p className="text-[11px] text-slate-600">
                        Google Slides &amp; Canva links added as <strong>Slides</strong> embed directly inside the Student Portal’s Presentation Teaching Aid viewer!
                      </p>
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          required
                          placeholder="Resource title (e.g., Term 2 Slides or Scratch Starter Link)"
                          value={resTitle}
                          onChange={(e) => setResTitle(e.target.value)}
                          className="studio-input w-full py-2 text-xs bg-white"
                        />
                        <input
                          type="url"
                          required
                          placeholder="https://..."
                          value={resUrl}
                          onChange={(e) => setResUrl(e.target.value)}
                          className="studio-input w-full py-2 text-xs bg-white"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <PrismSelect
                            value={resKind}
                            onChange={(e) =>
                              setResKind(e.target.value as LessonResourceLink['kind'])
                            }
                            className="studio-input py-1.5 text-xs bg-white"
                          >
                            <option value="slides">Slides</option>
                            <option value="worksheet">Worksheet / PDF</option>
                            <option value="video">Video Walkthrough</option>
                            <option value="interactive">Interactive Tool</option>
                            <option value="other">Other Resource</option>
                          </PrismSelect>
                          <input
                            type="text"
                            placeholder="Optional short note"
                            value={resNote}
                            onChange={(e) => setResNote(e.target.value)}
                            className="studio-input py-1.5 text-xs bg-white"
                          />
                        </div>
                        <button type="submit" className="studio-btn-primary w-full text-xs py-2">
                          Add Link to Pupil Home Pack
                        </button>
                      </div>
                    </form>

                    {/* Existing attached links */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-900">
                        Attached Links ({selectedLesson.homePack?.externalResources?.length ?? 0})
                      </h3>
                      {(selectedLesson.homePack?.externalResources ?? []).length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No external links attached yet. Pupils already see the complete built-in Beginner Home Pack for this lesson.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {(selectedLesson.homePack?.externalResources ?? []).map((res) => (
                            <div
                              key={res.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <a
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-semibold text-indigo-800 hover:underline inline-flex items-center gap-1"
                                >
                                  {res.title}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                                <p className="text-[11px] text-slate-500 capitalize">
                                  {res.kind}
                                  {res.note ? ` · ${res.note}` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  dataService.removeLessonResourceLink(selectedLesson.id, res.id)
                                }
                                aria-label="Delete link"
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Bulk CSV Resource Links Uploader */}
                    <div className="border-t border-slate-200 pt-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-slate-900">
                          Bulk Upload Links for Multiple Weeks (CSV)
                        </h3>
                        <button
                          type="button"
                          onClick={handleDownloadResourceTemplate}
                          className="text-[11px] font-semibold text-indigo-800 hover:underline"
                        >
                          Download CSV Template
                        </button>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        <Upload className="h-3.5 w-3.5" />
                        Choose Resource CSV File
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={handleBulkResourceCsvFile}
                          className="hidden"
                        />
                      </label>
                      <textarea
                        rows={3}
                        placeholder="LessonID,Title,URL,Kind,Note"
                        value={bulkResCsv}
                        onChange={(e) => setBulkResCsv(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-900"
                      />
                      {bulkResFeedback && (
                        <p className="text-xs font-semibold text-emerald-800">{bulkResFeedback}</p>
                      )}
                      <button
                        type="button"
                        disabled={!bulkResCsv.trim()}
                        onClick={handleImportBulkResources}
                        className="studio-btn-secondary w-full text-xs py-2"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Attach CSV Links to Weekly Packs
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              Select a week from the schedule to view its Teaching Aids and resources.
            </div>
          )}
        </section>
      </div>

      {/* Teacher Full Scratch 3.0 Visual Atlas Modal (All 19 Official Screenshots for Whiteboard Projection) */}
      {showScratchAtlasModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-5 backdrop-blur-xs no-print"
          onClick={() => setShowScratchAtlasModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Scratch 3.0 Visual Atlas"
        >
          <div
            className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-5 py-3">
              <div className="flex items-center gap-2 min-w-0 text-sm font-bold text-slate-900">
                <Blocks className="h-4 w-4 text-indigo-800 shrink-0" />
                <span className="truncate">Scratch 3.0 Visual Atlas · {selectedYear}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowScratchAtlasModal(false)}
                aria-label="Close Scratch Visual Atlas"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
              <ScratchFullExplorer
                teacherMode
                yearGroup={selectedYear}
                activeLesson={selectedLesson}
                activeUnit={selectedUnit}
              />
            </div>
          </div>
        </div>
      )}

      {/* Teacher Full KS2 Computing Tools Visual Atlas Modal (Scoped to Selected Year Group + Filterable) */}
      {showToolsAtlasModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-5 backdrop-blur-xs no-print"
          onClick={() => setShowToolsAtlasModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Computing Tools Visual Atlas"
        >
          <div
            className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-5 py-3">
              <div className="flex items-center gap-2 min-w-0 text-sm font-bold text-slate-900">
                <Wrench className="h-4 w-4 text-sky-700 shrink-0" />
                <span className="truncate">Computing Tools · {selectedYear}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowToolsAtlasModal(false)}
                aria-label="Close Tools Visual Atlas"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
              <ComputingToolsFullAtlas
                teacherMode
                initialYearGroup={selectedYear}
                activeLesson={selectedLesson}
                activeUnit={selectedUnit}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
