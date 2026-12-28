import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ClipboardEdit,
  Hand,
  ListChecks,
  Mail,
  Mic,
  MicOff,
  Monitor,
  Printer,
  Shuffle,
  Trash2,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { RagRating, Student, YearGroup } from '../../types/afl';
import { OBSERVATION_CHIPS } from '../../utils/phase4ClassroomEngine';
import { printDomElement, printHtmlDocument } from '../../utils/printHelper';
import {
  buildCoverTeacherPackHtml,
  getSendShortBadge,
  SEND_STRATEGY_CATALOG,
} from '../../utils/finalEightFeaturesEngine';
import { EducatorAttribution, FourStrandBar, SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { PrismSelect } from '../shared/PrismSelect';

const PC_FAULT_PRESETS = [
  'No Mouse',
  'Broken Headphones',
  'Monitor Flicker',
  'Keyboard Fault',
  'Slow / No Login',
] as const;

const YEAR_FILTER_OPTIONS: Array<'All Years' | YearGroup> = [
  'All Years',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
];

const ROW_LABELS = [
  'Row 1 · Front (PC 01 – PC 05)',
  'Row 2 · Mid-Front (PC 06 – PC 10)',
  'Row 3 · Centre (PC 11 – PC 15)',
  'Row 4 · Mid-Back (PC 16 – PC 20)',
  'Row 5 · Back (PC 21 – PC 25)',
];

const PC_NUMBERS = Array.from({ length: 25 }, (_, i) => i + 1);

interface LabSeatingPlanPanelProps {
  initialClassName?: string;
  compactHeader?: boolean;
}

export function LabSeatingPlanPanel({
  initialClassName,
  compactHeader = false,
}: LabSeatingPlanPanelProps) {
  const db = useAfLDatabase();
  const [yearFilter, setYearFilter] = useState<'All Years' | YearGroup>('All Years');
  const [selectedClass, setSelectedClass] = useState<string>(initialClassName ?? '');
  const [viewMode, setViewMode] = useState<'map' | 'roster'>('map');
  const [showAfLOverlay, setShowAfLOverlay] = useState<boolean>(true);
  const [showSendFlags, setShowSendFlags] = useState<boolean>(false);
  const [swapSourcePc, setSwapSourcePc] = useState<number | null>(null);
  const [faultPickerPc, setFaultPickerPc] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [observeTarget, setObserveTarget] = useState<{ student: Student; pcNumber: number } | null>(
    null
  );
  const [observeChip, setObserveChip] = useState<string>(OBSERVATION_CHIPS[0]);
  const [observeNote, setObserveNote] = useState('');
  const [voiceListening, setVoiceListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  const stopVoiceDictation = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setVoiceListening(false);
  };

  useEffect(() => {
    return () => stopVoiceDictation();
  }, []);

  const handleToggleVoiceDictation = () => {
    if (voiceListening) {
      stopVoiceDictation();
      return;
    }
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const RecCtor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!RecCtor) {
      setStatusMsg('Voice dictation is not supported in this browser — tap an observation chip or type your note!');
      window.setTimeout(() => setStatusMsg(null), 3500);
      return;
    }
    const rec = new RecCtor();
    rec.lang = 'en-GB';
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (ev) => {
      const parts: string[] = [];
      for (let i = 0; i < ev.results.length; i++) {
        const alt = ev.results[i]?.[0]?.transcript;
        if (alt) parts.push(alt.trim());
      }
      if (parts.length > 0) {
        setObserveNote((prev) => (prev ? `${prev} ${parts.join(' ')}` : parts.join(' ')));
      }
    };
    rec.onerror = () => setVoiceListening(false);
    rec.onend = () => setVoiceListening(false);
    recognitionRef.current = rec;
    setVoiceListening(true);
    rec.start();
  };

  const handleSaveDeskObservation = () => {
    if (!observeTarget) return;
    stopVoiceDictation();
    dataService.recordLabObservation({
      student: observeTarget.student,
      pcNumber: observeTarget.pcNumber,
      tag: observeChip,
      note: observeNote.trim() || observeChip,
    });
    setStatusMsg(
      `Saved lab observation for ${observeTarget.student.displayName} (PC ${String(observeTarget.pcNumber).padStart(2, '0')}) — added to Unit Report!`
    );
    window.setTimeout(() => setStatusMsg(null), 3500);
    setObserveNote('');
    setObserveTarget(null);
  };

  const labPcFaults = db.settings.schedule.labPcFaults ?? {};
  const activeFaultList = useMemo(
    () => Object.values(labPcFaults).sort((a, b) => a.pcNumber - b.pcNumber),
    [labPcFaults]
  );

  const outlookItMailto = useMemo(() => {
    if (activeFaultList.length === 0) return '#';
    const subject = `IT Support Ticket — KS2 Computing Lab (${activeFaultList.length} PC fault${activeFaultList.length === 1 ? '' : 's'})`;
    const bodyLines = [
      'Dear School IT Support Team,',
      '',
      `Please could you inspect the following workstation(s) in the KS2 Computing Lab at ${SCHOOL_INFO.schoolName}:`,
      '',
      ...activeFaultList.map(
        (f) => `- PC ${String(f.pcNumber).padStart(2, '0')}: ${f.issue} (logged ${f.reportedAt.slice(0, 10)})`
      ),
      '',
      'Many thanks,',
      `${SCHOOL_INFO.teacherName} — KS2 Computing Specialist`,
    ];
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
  }, [activeFaultList]);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 3200);
  };

  // Discover EVERY class across uploaded rosters and classStates
  const allClasses = useMemo(() => {
    const classMap = new Map<string, YearGroup>();
    db.classStates.forEach((c) => classMap.set(c.className, c.yearGroup));
    getVisibleSchoolStudents(db.students).forEach((s) => classMap.set(s.className, s.yearGroup));

    return Array.from(classMap.entries())
      .map(([className, yearGroup]) => {
        const activeCount = getVisibleSchoolStudents(db.students).filter(
          (s) => s.className === className
        ).length;
        const saved = db.settings.schedule.labSeatingPlans?.[className] ?? [];
        const assignedCount = saved.filter((code) => Boolean(code && code.trim())).length;
        return { className, yearGroup, activeCount, assignedCount };
      })
      .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));
  }, [db.classStates, db.students, db.settings.schedule.labSeatingPlans]);

  const visibleClasses = useMemo(
    () =>
      yearFilter === 'All Years'
        ? allClasses
        : allClasses.filter((c) => c.yearGroup === yearFilter),
    [allClasses, yearFilter]
  );

  // Sync when initialClassName prop changes from parent tab
  useEffect(() => {
    if (initialClassName && allClasses.some((c) => c.className === initialClassName)) {
      setSelectedClass(initialClassName);
      setSwapSourcePc(null);
    }
  }, [initialClassName, allClasses]);

  // Close Walk-Around Observation Drawer on Escape key
  useEffect(() => {
    if (!observeTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopVoiceDictation();
        setObserveTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [observeTarget]);

  // Keep a valid class selected
  useEffect(() => {
    if (visibleClasses.length === 0) return;
    if (!visibleClasses.some((c) => c.className === selectedClass)) {
      setSelectedClass(visibleClasses[0].className);
      setSwapSourcePc(null);
    }
  }, [visibleClasses, selectedClass]);

  const selectedClassMeta = useMemo(
    () => allClasses.find((c) => c.className === selectedClass) ?? null,
    [allClasses, selectedClass]
  );

  const classPupils = useMemo(
    () =>
      getVisibleSchoolStudents(db.students)
        .filter((s) => s.className === selectedClass)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.students, selectedClass]
  );

  const pupilByCode = useMemo(
    () => new Map(classPupils.map((p) => [p.code, p])),
    [classPupils]
  );

  // 25-element array (index 0 = PC 01 ... index 24 = PC 25)
  const seats = useMemo(() => {
    const raw = db.settings.schedule.labSeatingPlans?.[selectedClass] ?? [];
    return Array.from({ length: 25 }, (_, i) => {
      const code = (raw[i] ?? '').trim();
      return code && pupilByCode.has(code) ? code : '';
    });
  }, [db.settings.schedule.labSeatingPlans, selectedClass, pupilByCode]);

  // Reverse lookup: studentCode -> PC number (1..25)
  const pcByStudentCode = useMemo(() => {
    const map = new Map<string, number>();
    seats.forEach((code, idx) => {
      if (code) map.set(code, idx + 1);
    });
    return map;
  }, [seats]);

  const unassignedPupils = useMemo(
    () => classPupils.filter((p) => !pcByStudentCode.has(p.code)),
    [classPupils, pcByStudentCode]
  );

  const assignedCount = useMemo(() => seats.filter(Boolean).length, [seats]);
  const openCount = 25 - assignedCount;

  // Live AfL Desk Overlay status per pupil for this class's active lesson
  const activeClassLessonId = useMemo(() => {
    const cs = db.classStates.find((c) => c.className === selectedClass);
    return cs?.activeLessonId ?? null;
  }, [db.classStates, selectedClass]);

  const livePupilStatusMap = useMemo(() => {
    const map = new Map<string, { worstRag: RagRating | null; hasSilentHand: boolean; isAbsent: boolean }>();
    if (!activeClassLessonId) return map;
    for (const pupil of classPupils) {
      const recs = db.assessments.filter(
        (a) => a.studentCode === pupil.code && a.lessonId === activeClassLessonId
      );
      if (recs.length === 0) continue;
      const isAbsent = recs.some((a) => a.absent);
      const hasSilentHand = recs.some((a) => a.needsHelp && !a.absent);
      let worstRag: RagRating | null = null;
      if (!isAbsent) {
        if (recs.some((a) => a.currentRating === 'red')) worstRag = 'red';
        else if (recs.some((a) => a.currentRating === 'amber')) worstRag = 'amber';
        else if (recs.some((a) => a.currentRating === 'green')) worstRag = 'green';
      }
      map.set(pupil.code, { worstRag, hasSilentHand, isAbsent });
    }
    return map;
  }, [activeClassLessonId, classPupils, db.assessments]);

  // Automatic Overflow / Partner Share (PC 26+) when a class exceeds 25 workstations
  const overflowPartnerPupils = useMemo(() => {
    if (classPupils.length <= 25) return [];
    const overflowList = unassignedPupils.length > 0 ? unassignedPupils : classPupils.slice(25);
    return overflowList.map((pupil, idx) => ({
      pupil,
      slotNumber: 26 + idx,
      suggestedPartnerPc: (idx % 25) + 1,
    }));
  }, [classPupils, unassignedPupils]);

  const handleAssignPc = (pcNumber: number, studentCode: string) => {
    if (!selectedClass) return;
    dataService.assignStudentToPc(selectedClass, pcNumber, studentCode || null);
    setSwapSourcePc(null);
  };

  const handleAssignNextOpenPc = (studentCode: string) => {
    if (!selectedClass) return;
    const firstEmptyIdx = seats.findIndex((c) => !c);
    if (firstEmptyIdx === -1) {
      flashStatus('All 25 PCs are already occupied. Clear or swap a PC first.');
      return;
    }
    const pcNum = firstEmptyIdx + 1;
    dataService.assignStudentToPc(selectedClass, pcNum, studentCode);
    const pupil = pupilByCode.get(studentCode);
    flashStatus(
      `Assigned ${pupil?.displayName ?? studentCode} to PC ${String(pcNum).padStart(2, '0')}.`
    );
  };

  const handleToggleSwap = (pcNumber: number) => {
    if (!selectedClass) return;
    if (swapSourcePc === null) {
      setSwapSourcePc(pcNumber);
      return;
    }
    if (swapSourcePc === pcNumber) {
      setSwapSourcePc(null);
      return;
    }
    const nextSeats = [...seats];
    const tmp = nextSeats[swapSourcePc - 1];
    nextSeats[swapSourcePc - 1] = nextSeats[pcNumber - 1];
    nextSeats[pcNumber - 1] = tmp;
    dataService.saveClassLabSeating(selectedClass, nextSeats);
    flashStatus(
      `Swapped PC ${String(swapSourcePc).padStart(2, '0')} and PC ${String(pcNumber).padStart(2, '0')}.`
    );
    setSwapSourcePc(null);
  };

  const handleAutoFillAZ = () => {
    if (!selectedClass) return;
    dataService.autoFillClassLabSeating(selectedClass, false);
    setSwapSourcePc(null);
    flashStatus(`Auto-filled Class ${selectedClass} alphabetically across PC 01 – PC 25.`);
  };

  const handleShuffle = () => {
    if (!selectedClass) return;
    dataService.autoFillClassLabSeating(selectedClass, true);
    setSwapSourcePc(null);
    flashStatus(`Shuffled Class ${selectedClass} seats across PC 01 – PC 25.`);
  };

  const handleClearClass = () => {
    if (!selectedClass) return;
    dataService.clearClassLabSeating(selectedClass);
    setSwapSourcePc(null);
    flashStatus(`Cleared all 25 PC assignments for Class ${selectedClass}.`);
  };

  const handlePrintPlan = () => {
    printDomElement(printAreaRef.current, {
      title: `Class ${selectedClass} — 25-PC Computing Lab Seating Plan`,
      landscape: true,
    });
  };

  const handlePrintCoverPack = () => {
    if (!selectedClass) return;
    printHtmlDocument({
      title: `Class ${selectedClass} — Supply & Cover Teacher Emergency Pack`,
      documentType: 'Supply / Cover Emergency Lesson Pack',
      bodyHtml: buildCoverTeacherPackHtml(db, selectedClass),
      landscape: false,
    });
  };

  const totalClassesWithPlan = useMemo(
    () => allClasses.filter((c) => c.assignedCount > 0).length,
    [allClasses]
  );

  return (
    <div className="space-y-5">
      {/* Top Overview & All-Classes Switcher */}
      <section className="studio-card p-5 space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            {!compactHeader && (
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-strand-systems">
                25-PC Computing Lab · {SCHOOL_INFO.schoolName}
              </p>
            )}
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-ink-primary">
              25-PC Seating Plans — All Classes
            </h2>
            <p className="text-xs text-ink-secondary">
              Select any class below and assign PC 01–PC 25 to pupils from your uploaded class list. Changes save automatically per class.
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-xs text-ink-secondary shrink-0">
            <span>
              <strong className="text-ink-primary">{totalClassesWithPlan}</strong> / {allClasses.length} classes planned
            </span>
          </div>
        </div>

        {/* Year Group Filter Bar (Symmetrical 5-Col Grid) */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
          {YEAR_FILTER_OPTIONS.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setYearFilter(yr)}
              className={`h-9 w-full rounded-xl border px-2 text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                yearFilter === yr
                  ? 'border-strand-systems-deep bg-strand-systems text-white'
                  : 'border-ink-primary/12 bg-canvas text-ink-primary hover:border-strand-systems/50'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        {/* All-Classes Symmetrical Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {visibleClasses.map((cls) => {
            const active = cls.className === selectedClass;
            const complete = cls.activeCount > 0 && cls.assignedCount >= Math.min(25, cls.activeCount);
            return (
              <button
                key={cls.className}
                type="button"
                onClick={() => {
                  setSelectedClass(cls.className);
                  setSwapSourcePc(null);
                }}
                className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-2 transition-all ${
                  active
                    ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                    : complete
                      ? 'border-strand-programming/40 bg-strand-programming/8 text-ink-primary hover:border-strand-programming'
                      : 'border-ink-primary/12 bg-white text-ink-primary hover:border-strand-systems/50 hover:bg-canvas'
                }`}
              >
                <span className="font-display text-sm font-extrabold leading-tight">
                  {cls.className}
                </span>
                <span
                  className={`mt-0.5 font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                    active ? 'text-white/90' : complete ? 'text-strand-programming' : 'text-ink-secondary'
                  }`}
                >
                  {cls.assignedCount}/25 PCs
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Class Workspace */}
      {selectedClass && (
        <section className="studio-card p-5 space-y-4">
          {/* Class Toolbar: View Toggle + 4 Equal Action Buttons */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-ink-primary/12 pb-4 no-print">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-ink-primary/14 bg-canvas p-1 w-full lg:w-[320px]">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  viewMode === 'map'
                    ? 'bg-strand-systems text-white shadow-xs'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Monitor className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">25-PC Lab Map</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('roster')}
                className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  viewMode === 'roster'
                    ? 'bg-strand-systems text-white shadow-xs'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Class List ({classPupils.length})</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 w-full lg:w-auto">
              <button
                type="button"
                onClick={() => setShowAfLOverlay((prev) => !prev)}
                className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  showAfLOverlay
                    ? 'border-strand-programming bg-emerald-50 text-strand-programming-deep'
                    : 'border-ink-primary/15 bg-canvas text-ink-secondary hover:bg-white'
                }`}
              >
                <Activity className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Live AfL: {showAfLOverlay ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSendFlags((prev) => !prev)}
                title="Staff-only SEND/EAL provision cues — keep OFF when projecting to whiteboard"
                className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  showSendFlags
                    ? 'border-amber-500 bg-amber-50 text-amber-950'
                    : 'border-ink-primary/15 bg-canvas text-ink-secondary hover:bg-white'
                }`}
              >
                <span className="truncate">SEND Cues: {showSendFlags ? 'ON' : 'HIDDEN'}</span>
              </button>
              <button
                type="button"
                onClick={handleAutoFillAZ}
                disabled={classPupils.length === 0}
                className="studio-btn-secondary h-9 w-full px-2.5 text-xs whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5 shrink-0 text-strand-systems" />
                <span className="truncate">Auto-Fill A–Z</span>
              </button>
              <button
                type="button"
                onClick={handleShuffle}
                disabled={classPupils.length === 0}
                className="studio-btn-secondary h-9 w-full px-2.5 text-xs whitespace-nowrap"
              >
                <Shuffle className="h-3.5 w-3.5 shrink-0 text-strand-programming" />
                <span className="truncate">Shuffle PCs</span>
              </button>
              <button
                type="button"
                onClick={handleClearClass}
                disabled={assignedCount === 0}
                className="studio-btn-danger h-9 w-full px-2.5 text-xs whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Clear Plan</span>
              </button>
              <button
                type="button"
                onClick={handlePrintCoverPack}
                className="studio-btn-secondary h-9 w-full px-2.5 text-xs whitespace-nowrap"
                title="1-Click Supply / Cover Teacher Emergency Lesson Pack"
              >
                <Printer className="h-3.5 w-3.5 shrink-0 text-strand-systems" />
                <span className="truncate">Cover Pack</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPlan}
                className="studio-btn-primary h-9 w-full px-2.5 text-xs whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Print White A4</span>
              </button>
            </div>
          </div>

          {statusMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-strand-programming/40 bg-strand-programming/10 px-3.5 py-2 text-xs font-semibold text-[#0B664F] no-print">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {swapSourcePc !== null && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-strand-systems/40 bg-strand-systems/10 px-3.5 py-2 text-xs font-semibold text-strand-systems-deep no-print">
              <span>
                Swap Mode: Click the Swap button on any other PC to swap seats with{' '}
                <strong>PC {String(swapSourcePc).padStart(2, '0')}</strong>.
              </span>
              <button
                type="button"
                onClick={() => setSwapSourcePc(null)}
                className="rounded-md bg-white px-2 py-0.5 text-xs font-bold text-ink-primary border border-ink-primary/15"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Unassigned Pupils Quick-Assign Strip */}
          {unassignedPupils.length > 0 && (
            <div className="rounded-xl border border-strand-data/35 bg-[#FFF9ED] p-3.5 space-y-2 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-ink-primary">
                  Unassigned Pupils in Class {selectedClass} ({unassignedPupils.length})
                </span>
                <span className="text-xs text-ink-secondary">
                  Click a pupil to place them at the next open PC ({openCount} spare)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
                {unassignedPupils.map((pupil) => (
                  <button
                    key={pupil.code}
                    type="button"
                    onClick={() => handleAssignNextOpenPc(pupil.code)}
                    disabled={openCount === 0}
                    className="inline-flex h-8 w-full items-center justify-between gap-1.5 rounded-lg border border-strand-data/40 bg-white px-2.5 text-xs font-semibold text-ink-primary hover:border-strand-systems hover:bg-strand-systems/5 disabled:opacity-45"
                    title={`Assign ${pupil.displayName} to next empty PC`}
                  >
                    <span className="truncate">{pupil.displayName}</span>
                    <UserPlus className="h-3.5 w-3.5 text-strand-systems shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VIEW A: VISUAL 25-PC LAB FLOORPLAN (ALSO USED FOR WHITE A4 PRINT) */}
          <div
            ref={printAreaRef}
            className={viewMode === 'map' ? 'space-y-4' : 'hidden print:block print:space-y-4'}
          >
            {/* Clean White School Header for Print & Live Summary */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-primary/12 pb-3">
              <div className="space-y-1">
                <FourStrandBar className="w-24" heightClass="h-[3px]" />
                <h3 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
                  Class {selectedClass}
                  {selectedClassMeta ? ` (${selectedClassMeta.yearGroup})` : ''} · 25-PC Computing Lab Seating Plan
                </h3>
                <p className="text-xs text-ink-secondary">
                  {SCHOOL_INFO.schoolName} · {assignedCount} Assigned · {openCount} Open PCs · {classPupils.length} Active Pupils
                </p>
              </div>
              <EducatorAttribution compact />
            </div>

            {showAfLOverlay && (
              <div className="no-print flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">
                <span className="font-extrabold uppercase tracking-wider text-slate-700">
                  Live AfL Desk Overlay:
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-strand-media" />
                  Red / Silent Hand
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  Amber (Growing)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Green (Confident)
                </span>
              </div>
            )}

            {/* IT Hardware Fault Summary Bar + 1-Click Microsoft Outlook IT Support Ticket */}
            {activeFaultList.length > 0 && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
                    <Wrench className="h-4 w-4 text-amber-700 shrink-0" />
                    {activeFaultList.length} Lab PC Fault{activeFaultList.length === 1 ? '' : 's'} Logged:
                  </span>
                  {activeFaultList.map((f) => (
                    <span
                      key={f.pcNumber}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-0.5 font-mono text-xs font-bold text-amber-950"
                    >
                      PC {String(f.pcNumber).padStart(2, '0')} · {f.issue}
                      <button
                        type="button"
                        onClick={() => dataService.setLabPcFault(f.pcNumber, null)}
                        title={`Clear fault on PC ${String(f.pcNumber).padStart(2, '0')}`}
                        className="ml-0.5 text-slate-400 hover:text-strand-media"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <a
                  href={outlookItMailto}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-strand-systems px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-systems-deep whitespace-nowrap shrink-0"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Email School IT (Outlook)
                </a>
              </div>
            )}

            {/* Front of Lab Banner */}
            <div className="rounded-xl border border-strand-systems-deep bg-ink-primary px-4 py-2.5 text-center text-white">
              <p className="font-display text-xs sm:text-sm font-extrabold tracking-wide uppercase">
                Front of Computing Lab · Interactive Whiteboard &amp; Teacher Desk ({SCHOOL_INFO.teacherName})
              </p>
            </div>

            {/* 5 Symmetrical Rows × 5 Identical PC Cards */}
            <div className="space-y-3.5">
              {[0, 1, 2, 3, 4].map((rowIdx) => (
                <div key={rowIdx} className="space-y-1.5">
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    {ROW_LABELS[rowIdx]}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5 items-stretch">
                    {[0, 1, 2, 3, 4].map((colIdx) => {
                      const seatIdx = rowIdx * 5 + colIdx;
                      const pcNumber = seatIdx + 1;
                      const pcLabel = `PC ${String(pcNumber).padStart(2, '0')}`;
                      const assignedCode = seats[seatIdx];
                      const pupil = assignedCode ? pupilByCode.get(assignedCode) ?? null : null;
                      const isSwapSelected = swapSourcePc === pcNumber;
                      const pcFault = labPcFaults[pcNumber];
                      const liveStatus = pupil && showAfLOverlay ? livePupilStatusMap.get(pupil.code) : undefined;
                      const overlayRingClass =
                        liveStatus?.hasSilentHand || liveStatus?.worstRag === 'red'
                          ? 'border-2 border-red-500 bg-strand-media-tint/45 shadow-xs'
                          : liveStatus?.worstRag === 'amber'
                            ? 'border-2 border-amber-400 bg-amber-50/45 shadow-xs'
                            : liveStatus?.worstRag === 'green'
                              ? 'border-2 border-emerald-500 bg-emerald-50/35 shadow-xs'
                              : 'border-ink-primary/18 bg-white shadow-[0_1px_2px_rgba(17,24,39,0.04)]';

                      return (
                        <div
                          key={pcNumber}
                          className={`relative flex min-h-[118px] flex-col justify-between rounded-xl border p-2.5 transition-all ${
                            isSwapSelected
                              ? 'border-strand-systems bg-strand-systems/10 ring-2 ring-strand-systems'
                              : pcFault
                                ? 'border-2 border-amber-500 bg-amber-50/60 shadow-xs'
                                : pupil
                                  ? overlayRingClass
                                  : 'border-dashed border-ink-primary/20 bg-canvas/75'
                          }`}
                        >
                          {/* Card Header: PC Number + Live AfL / Fault / Swap / Clear Controls */}
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-xs font-extrabold ${
                                pcFault ? 'text-amber-900' : pupil ? 'text-strand-systems' : 'text-ink-secondary'
                              }`}
                            >
                              <Monitor className="h-3.5 w-3.5 shrink-0" />
                              {pcLabel}
                              {liveStatus?.hasSilentHand && (
                                <span
                                  className="no-print inline-flex h-4 w-4 items-center justify-center rounded-full bg-strand-media text-white animate-pulse"
                                  title="Silent Hand raised"
                                >
                                  <Hand className="h-2.5 w-2.5" />
                                </span>
                              )}
                            </span>

                            <div className="flex items-center gap-1 no-print">
                              <button
                                type="button"
                                onClick={() =>
                                  setFaultPickerPc((curr) => (curr === pcNumber ? null : pcNumber))
                                }
                                title={pcFault ? `Hardware fault: ${pcFault.issue}` : `Flag hardware fault on ${pcLabel}`}
                                aria-label={`Hardware fault menu for ${pcLabel}`}
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                                  pcFault
                                    ? 'border-amber-600 bg-amber-500 text-white'
                                    : 'border-ink-primary/14 bg-white text-ink-secondary hover:border-amber-500 hover:text-amber-700'
                                }`}
                              >
                                <Wrench className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleSwap(pcNumber)}
                                title={
                                  isSwapSelected
                                    ? 'Cancel swap'
                                    : swapSourcePc !== null
                                      ? `Swap with PC ${String(swapSourcePc).padStart(2, '0')}`
                                      : `Swap ${pcLabel} with another PC`
                                }
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                                  isSwapSelected
                                    ? 'border-strand-systems bg-strand-systems text-white'
                                    : 'border-ink-primary/14 bg-white text-ink-secondary hover:border-strand-systems hover:text-strand-systems'
                                }`}
                              >
                                <ArrowLeftRight className="h-3 w-3" />
                              </button>
                              {pupil && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    stopVoiceDictation();
                                    setObserveTarget({ student: pupil, pcNumber });
                                    setObserveChip(OBSERVATION_CHIPS[0]);
                                    setObserveNote('');
                                  }}
                                  title={`Walk-Around Observation for ${pupil.displayName} (${pcLabel})`}
                                  aria-label={`Observe ${pupil.displayName} at ${pcLabel}`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-strand-programming/40 bg-strand-programming-tint text-strand-programming-deep hover:bg-strand-programming hover:text-white transition-colors"
                                >
                                  <ClipboardEdit className="h-3 w-3" />
                                </button>
                              )}
                              {pupil && (
                                <button
                                  type="button"
                                  onClick={() => handleAssignPc(pcNumber, '')}
                                  title={`Clear ${pcLabel}`}
                                  aria-label={`Remove ${pupil.displayName} from ${pcLabel}`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-ink-primary/14 bg-white text-ink-secondary hover:border-strand-media hover:text-strand-media"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Hardware Fault Popover / Active Fault Badge */}
                          {faultPickerPc === pcNumber && (
                            <div className="no-print my-1.5 rounded-lg border border-amber-300 bg-white p-1.5 shadow-md space-y-1">
                              <div className="text-xs font-extrabold text-amber-900 px-1">
                                Flag {pcLabel} Fault:
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {PC_FAULT_PRESETS.map((issue) => (
                                  <button
                                    key={issue}
                                    type="button"
                                    onClick={() => {
                                      dataService.setLabPcFault(pcNumber, { issue });
                                      setFaultPickerPc(null);
                                      flashStatus(`Flagged ${pcLabel}: ${issue}`);
                                    }}
                                    className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-xs font-bold text-amber-950 hover:bg-amber-200"
                                  >
                                    {issue}
                                  </button>
                                ))}
                                {pcFault && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      dataService.setLabPcFault(pcNumber, null);
                                      setFaultPickerPc(null);
                                      flashStatus(`Cleared hardware fault on ${pcLabel}`);
                                    }}
                                    className="rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white"
                                  >
                                    Mark Fixed
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {pcFault && faultPickerPc !== pcNumber && (
                            <div className="mt-1 rounded-md bg-strand-data-tint border border-strand-data px-1.5 py-0.5 text-xs font-extrabold text-strand-data-deep flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3 shrink-0 text-strand-data-deep" />
                              <span className="truncate">{pcFault.issue}</span>
                            </div>
                          )}

                          {/* Assigned Pupil Name & Code */}
                          <div className="my-1.5 min-w-0">
                            {pupil ? (
                              <>
                                <p className="text-xs font-bold text-ink-primary leading-snug truncate">
                                  {pupil.displayName}
                                </p>
                                <div className="flex items-center justify-between gap-1">
                                  <p className="font-mono text-xs font-semibold text-ink-secondary truncate">
                                    {pupil.code}
                                  </p>
                                  <div className="flex items-center gap-1">
                                    {showSendFlags &&
                                      db.settings.schedule.sendPassports?.[pupil.code] && (() => {
                                        const pass = db.settings.schedule.sendPassports![pupil.code];
                                        const badge = getSendShortBadge(pass.category);
                                        const tip = `${pass.category}: ${pass.strategies
                                          .map(
                                            (k) =>
                                              SEND_STRATEGY_CATALOG.find((c) => c.key === k)
                                                ?.label ?? k
                                          )
                                          .join(', ')}${pass.keyAdjustmentNote ? ` — ${pass.keyAdjustmentNote}` : ''}`;
                                        return (
                                          <span
                                            title={tip}
                                            className="no-print rounded border border-amber-300 bg-amber-100 px-1 py-0.5 font-mono text-xs font-extrabold text-amber-950"
                                          >
                                            {badge}
                                          </span>
                                        );
                                      })()}
                                    {liveStatus?.worstRag && (
                                      <span
                                        className={`no-print rounded px-1.5 py-0.5 text-xs font-extrabold uppercase ${
                                          liveStatus.worstRag === 'red'
                                            ? 'bg-strand-media-tint text-strand-media-deep'
                                            : liveStatus.worstRag === 'amber'
                                              ? 'bg-amber-100 text-amber-900'
                                              : 'bg-emerald-100 text-emerald-800'
                                        }`}
                                      >
                                        {liveStatus.worstRag}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </>
                            ) : (
                              <p className="text-xs font-medium text-ink-secondary/75">
                                Open Workstation
                              </p>
                            )}
                          </div>

                          {/* Direct Pupil Assignment Dropdown (from Uploaded Class List) */}
                          <PrismSelect
                            aria-label={`Assign student to ${pcLabel} in Class ${selectedClass}`}
                            value={assignedCode}
                            onChange={(e) => handleAssignPc(pcNumber, e.target.value)}
                            className="no-print h-8 w-full rounded-lg border border-ink-primary/18 bg-canvas px-2 text-xs font-semibold text-ink-primary focus:border-strand-systems focus:bg-white focus:outline-none"
                          >
                            <option value="">— Unassigned —</option>
                            {classPupils.map((p) => {
                              const currentPc = pcByStudentCode.get(p.code);
                              const suffix =
                                currentPc && currentPc !== pcNumber
                                  ? ` (PC ${String(currentPc).padStart(2, '0')})`
                                  : '';
                              return (
                                <option key={p.code} value={p.code}>
                                  {p.displayName}
                                  {suffix}
                                </option>
                              );
                            })}
                          </PrismSelect>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Automatic Overflow / Partner Share (PC 26+) when a class has >25 pupils */}
            {overflowPartnerPupils.length > 0 && (
              <div className="rounded-xl border-2 border-amber-300 bg-amber-50/70 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-extrabold text-amber-950">
                      Overflow / Partner Share (PC 26+) — {overflowPartnerPupils.length}{' '}
                      {overflowPartnerPupils.length === 1 ? 'Pupil' : 'Pupils'}
                    </h4>
                    <p className="text-xs text-amber-900">
                      Class {selectedClass} has {classPupils.length} active pupils (more than 25 lab PCs). Pair-programming workstation suggestions below:
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                  {overflowPartnerPupils.map(({ pupil, slotNumber, suggestedPartnerPc }) => (
                    <div
                      key={pupil.code}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between font-mono text-xs font-extrabold text-amber-800">
                        <span>PC {slotNumber} (Partner)</span>
                        <span>Share PC {String(suggestedPartnerPc).padStart(2, '0')}</span>
                      </div>
                      <p className="mt-0.5 font-bold text-ink-primary truncate">{pupil.displayName}</p>
                      <p className="font-mono text-xs text-ink-secondary">{pupil.code}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* VIEW B: ASSIGN PC NUMBERS STRAIGHT FROM THE UPLOADED CLASS LIST */}
          {viewMode === 'roster' && (
            <div className="space-y-3 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                <p>
                  Showing all <strong className="text-ink-primary">{classPupils.length}</strong> active pupils from Class{' '}
                  <strong className="text-ink-primary">{selectedClass}</strong>. Pick a PC number (`PC 01`–`PC 25`) for each pupil.
                </p>
                <span className="font-mono font-semibold text-strand-systems tabular-nums">
                  {assignedCount} / 25 PCs assigned
                </span>
              </div>

              {classPupils.length === 0 ? (
                <div className="rounded-xl border border-dashed border-ink-primary/20 bg-canvas p-6 text-center text-xs text-ink-secondary">
                  No active pupils found in Class {selectedClass}. Upload a class list CSV in the Roster tab first.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {classPupils.map((pupil, idx) => {
                    const currentPc = pcByStudentCode.get(pupil.code) ?? 0;
                    return (
                      <div
                        key={pupil.code}
                        className="flex items-center justify-between gap-3 rounded-xl border border-ink-primary/12 bg-white px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-xs font-bold text-ink-secondary w-6 shrink-0 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-ink-primary truncate">
                              {pupil.displayName}
                            </p>
                            <p className="font-mono text-xs text-ink-secondary">
                              {pupil.code}
                            </p>
                          </div>
                        </div>

                        <PrismSelect
                          aria-label={`Assign PC number to ${pupil.displayName}`}
                          value={currentPc ? String(currentPc) : ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) {
                              dataService.clearStudentPcAssignment(selectedClass, pupil.code);
                            } else {
                              dataService.assignStudentToPc(selectedClass, Number(val), pupil.code);
                            }
                          }}
                          className={`h-9 w-36 shrink-0 rounded-lg border px-2.5 font-mono text-xs font-bold focus:border-strand-systems focus:outline-none ${
                            currentPc
                              ? 'border-strand-systems/45 bg-strand-systems/8 text-strand-systems-deep'
                              : 'border-ink-primary/18 bg-canvas text-ink-secondary'
                          }`}
                        >
                          <option value="">No PC</option>
                          {PC_NUMBERS.map((num) => {
                            const occupantCode = seats[num - 1];
                            const occupant =
                              occupantCode && occupantCode !== pupil.code
                                ? pupilByCode.get(occupantCode)
                                : null;
                            const pcTag = `PC ${String(num).padStart(2, '0')}`;
                            return (
                              <option key={num} value={String(num)}>
                                {occupant ? `${pcTag} (${occupant.displayName.split(' ')[0]})` : pcTag}
                              </option>
                            );
                          })}
                        </PrismSelect>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Walk-Around Tablet Observation Drawer (8 One-Tap Chips + Optional Voice Dictation) */}
      {observeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs no-print"
          onClick={() => {
            stopVoiceDictation();
            setObserveTarget(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Walk-Around Observation for ${observeTarget.student.displayName}`}
        >
          <div
            className="w-full max-w-lg rounded-2xl border-2 border-strand-programming bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-strand-programming">
                  Walk-Around Lab Observation · PC {String(observeTarget.pcNumber).padStart(2, '0')}
                </p>
                <h3 className="font-display text-lg font-extrabold text-ink-primary">
                  {observeTarget.student.displayName} ({observeTarget.student.className})
                </h3>
                <p className="text-xs text-slate-500">
                  Saved observations automatically flow into Unit &amp; End-of-Term Reports.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopVoiceDictation();
                  setObserveTarget(null);
                }}
                aria-label="Close observation drawer"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 8 One-Tap Observation Chips */}
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                1-Tap Observation Chips
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OBSERVATION_CHIPS.map((chip) => {
                  const active = observeChip === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setObserveChip(chip)}
                      className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? 'border-strand-programming bg-strand-programming text-white'
                          : 'border-slate-200 bg-canvas text-slate-800 hover:border-strand-programming'
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Note + Optional Voice Dictation */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="walk-around-obs-note"
                  className="text-xs font-extrabold uppercase tracking-wider text-slate-500"
                >
                  Quick Note or Voice Dictation
                </label>
                <button
                  type="button"
                  onClick={handleToggleVoiceDictation}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                    voiceListening
                      ? 'border-strand-media bg-strand-media text-white animate-pulse'
                      : 'border-strand-systems/30 bg-strand-systems-tint text-strand-systems-deep hover:bg-blue-100'
                  }`}
                >
                  {voiceListening ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" />
                      Stop Voice
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      Dictate Note
                    </>
                  )}
                </button>
              </div>
              <textarea
                id="walk-around-obs-note"
                rows={3}
                value={observeNote}
                onChange={(e) => setObserveNote(e.target.value)}
                maxLength={300}
                placeholder={`Optional extra detail (defaults to "${observeChip}")...`}
                className="studio-input w-full p-3 text-xs"
              />
            </div>

            {/* Last 3 Saved Observations for This Pupil */}
            {(() => {
              const recent = (db.settings.schedule.labObservations ?? [])
                .filter((o) => o.studentCode === observeTarget.student.code)
                .slice(0, 3);
              if (recent.length === 0) return null;
              return (
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-canvas p-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Recent Saved Observations ({recent.length})
                  </div>
                  {recent.map((r) => (
                    <div key={r.id} className="text-xs text-slate-700">
                      <span className="font-mono text-xs text-slate-500">
                        {r.recordedAt.slice(0, 10)}
                      </span>{' '}
                      · <strong className="text-strand-programming-deep">{r.tag}:</strong> {r.note}
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  stopVoiceDictation();
                  setObserveTarget(null);
                }}
                className="studio-btn-secondary text-xs px-3.5 py-2"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDeskObservation}
                className="inline-flex items-center gap-1.5 rounded-xl bg-strand-programming px-4 py-2 text-xs font-extrabold text-white hover:bg-strand-programming-deep"
              >
                <CheckCircle2 className="h-4 w-4" />
                Save to Unit Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
