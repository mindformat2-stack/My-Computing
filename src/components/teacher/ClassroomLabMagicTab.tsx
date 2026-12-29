import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Clock,
  Hand,
  Monitor,
  Printer,
  RotateCcw,
  Save,
  Shuffle,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { LabSeatingMode, YearGroup } from '../../types/afl';
import {
  build25PcLabMap,
  computePupilAwardsProfile,
} from '../../utils/awardsAndLabHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { printDomElement } from '../../utils/printHelper';
import labBannerImg from '../../assets/images/classroom_lab_magic_banner_1796905038237.jpg';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { ItHelpdeskAndAssetsPanel } from './ItHelpdeskAndAssetsPanel';
import { DigitalLeadersHubPanel } from './DigitalLeadersHubPanel';
import { LabSeatingPlanPanel } from './LabSeatingPlanPanel';
import { LiveQuizArenaPanel } from './LiveQuizArenaPanel';
import {
  type ClassroomTimerController,
  LuxuryClassroomTimerPanel,
  LuxuryTimerFullscreenModal,
  useClassroomTimer,
} from './LuxuryClassroomTimer';
import { PrismSelect } from '../shared/PrismSelect';

type LabSubTab =
  | 'seating'
  | 'magic-hat'
  | 'celebration'
  | 'live-quiz'
  | 'it-helpdesk'
  | 'digital-leaders';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const LAB_BANNER_SRC = labBannerImg;
const ROW_LETTERS = ['Row A (Front · Support)', 'Row B', 'Row C', 'Row D', 'Row E (Back)'];

interface ClassroomLabMagicTabProps {
  sharedTimer?: ClassroomTimerController;
  onOpenFullscreenTimer?: () => void;
}

export function ClassroomLabMagicTab({
  sharedTimer,
  onOpenFullscreenTimer,
}: ClassroomLabMagicTabProps = {}) {
  const db = useAfLDatabase();
  const localTimer = useClassroomTimer(5);
  const activeTimer = sharedTimer ?? localTimer;
  const [localTimerFullscreen, setLocalTimerFullscreen] = useState(false);
  const [subTab, setSubTab] = useState<LabSubTab>('seating');
  const [seatingPlannerView, setSeatingPlannerView] = useState<'assign' | 'zones'>('assign');
  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [seatingMode, setSeatingMode] = useState<LabSeatingMode>('custom');
  const [swapFirstIdx, setSwapFirstIdx] = useState<number | null>(null);
  const [seatSavedMsg, setSeatSavedMsg] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);

  // Magic Hat state
  const [pickedCodes, setPickedCodes] = useState<string[]>([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [rollingName, setRollingName] = useState<string | null>(null);
  const [winnerCode, setWinnerCode] = useState<string | null>(null);
  const [hatAwardMsg, setHatAwardMsg] = useState<string | null>(null);
  const spinTimerRef = useRef<number | null>(null);
  const labMapRef = useRef<HTMLDivElement | null>(null);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const classesInYear = useMemo(() => {
    const set = new Set<string>();
    getVisibleSchoolStudents(db.students)
      .filter((s) => s.yearGroup === selectedYear)
      .forEach((s) => set.add(s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.students, selectedYear]);

  useEffect(() => {
    if (classesInYear.length > 0 && !classesInYear.includes(selectedClass)) {
      setSelectedClass(classesInYear[0]);
      setPickedCodes([]);
      setWinnerCode(null);
      setSwapFirstIdx(null);
    }
  }, [classesInYear, selectedClass]);

  // Active lesson for this class (from Timetable Drift state)
  const classState = useMemo(
    () => db.classStates.find((c) => c.className === selectedClass),
    [db.classStates, selectedClass]
  );

  const activeLesson = useMemo(
    () => db.lessons.find((l) => l.id === classState?.activeLessonId),
    [db.lessons, classState]
  );

  const activeUnit = useMemo(
    () => db.units.find((u) => u.id === classState?.activeUnitId),
    [db.units, classState]
  );

  const labPlan = useMemo(
    () =>
      build25PcLabMap({
        db,
        className: selectedClass,
        lessonId: activeLesson?.id,
        mode: seatingMode,
      }),
    [db, selectedClass, activeLesson?.id, seatingMode]
  );

  const classPupils = useMemo(
    () =>
      getVisibleSchoolStudents(db.students)
        .filter((s) => s.className === selectedClass)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.students, selectedClass]
  );

  const pcByStudentCode = useMemo(() => {
    const m = new Map<string, string>();
    labPlan.stations.forEach((st) => {
      if (st.student) m.set(st.student.code, st.label);
    });
    return m;
  }, [labPlan]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
    };
  }, []);

  // Swap two PC seats (switches to custom mode & saves immediately)
  const handleStationClick = (idx: number) => {
    if (swapFirstIdx === null) {
      setSwapFirstIdx(idx);
      return;
    }
    if (swapFirstIdx === idx) {
      setSwapFirstIdx(null);
      return;
    }
    const currentCodes = labPlan.stations.map((s) => s.student?.code ?? '');
    const tmp = currentCodes[swapFirstIdx];
    currentCodes[swapFirstIdx] = currentCodes[idx];
    currentCodes[idx] = tmp;
    dataService.saveClassLabSeating(selectedClass, currentCodes);
    setSeatingMode('custom');
    setSwapFirstIdx(null);
    setSeatSavedMsg(
      `Swapped PC-${String(swapFirstIdx + 1).padStart(2, '0')} & PC-${String(idx + 1).padStart(2, '0')} and saved.`
    );
    window.setTimeout(() => setSeatSavedMsg(null), 2600);
  };

  const handleSaveCurrentLayout = () => {
    const codes = labPlan.stations.map((s) => s.student?.code ?? '');
    dataService.saveClassLabSeating(selectedClass, codes);
    setSeatingMode('custom');
    setSeatSavedMsg(`Saved this 25-PC seating plan for Class ${selectedClass}.`);
    window.setTimeout(() => setSeatSavedMsg(null), 2800);
  };

  const handleResetSavedLayout = () => {
    dataService.clearClassLabSeating(selectedClass);
    setSwapFirstIdx(null);
    setSeatSavedMsg(`Reset Class ${selectedClass} to alphabetical PC-01 to PC-25.`);
    window.setTimeout(() => setSeatSavedMsg(null), 2600);
  };

  // Magic Hat fair picker
  const remainingHatPupils = useMemo(
    () => classPupils.filter((p) => !pickedCodes.includes(p.code)),
    [classPupils, pickedCodes]
  );

  const handlePickFromHat = () => {
    if (isSpinning || classPupils.length === 0) return;
    const pool = remainingHatPupils.length > 0 ? remainingHatPupils : classPupils;
    if (remainingHatPupils.length === 0) {
      setPickedCodes([]);
    }

    setIsSpinning(true);
    setHatAwardMsg(null);
    let ticks = 0;
    const maxTicks = 16;

    spinTimerRef.current = window.setInterval(() => {
      ticks += 1;
      const sample = pool[Math.floor(Math.random() * pool.length)];
      setRollingName(sample.displayName);
      if (soundEnabled) magicSoundFx.playTap();

      if (ticks >= maxTicks) {
        if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
        spinTimerRef.current = null;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        setWinnerCode(chosen.code);
        setRollingName(chosen.displayName);
        setPickedCodes((prev) =>
          prev.includes(chosen.code) ? prev : [...prev, chosen.code]
        );
        setIsSpinning(false);
        if (soundEnabled) magicSoundFx.playVictoryFanfare();
      }
    }, 80);
  };

  const winnerStudent = useMemo(
    () => classPupils.find((p) => p.code === winnerCode) ?? null,
    [classPupils, winnerCode]
  );

  const handleQuickStarFromHat = () => {
    if (!winnerStudent) return;
    dataService.awardTeacherBadge({
      studentCode: winnerStudent.code,
      className: winnerStudent.className,
      yearGroup: winnerStudent.yearGroup,
      kind: 'star-of-the-week',
      title: 'Classroom Plenary Star',
      citation: `Shared a brilliant Computing explanation from ${pcByStudentCode.get(winnerStudent.code) ?? 'their lab PC'} during ${activeLesson?.title ?? 'today’s lesson'}!`,
      awardedBy: SCHOOL_INFO.teacherName,
    });
    if (soundEnabled) magicSoundFx.playSpellMatch(5);
    setHatAwardMsg(`Sent Classroom Plenary Star (+80 XP) to ${winnerStudent.displayName}!`);
  };

  // Celebration Wall data
  const celebrationData = useMemo(() => {
    const profiles = classPupils.map((p) => computePupilAwardsProfile(db, p));
    const topXp = [...profiles].sort((a, b) => b.xp - a.xp).slice(0, 5);
    const topLevelUps = [...profiles]
      .filter((p) => p.stats.levelledUpCount > 0)
      .sort((a, b) => b.stats.levelledUpCount - a.stats.levelledUpCount)
      .slice(0, 4);
    const recentStars = (db.settings.schedule.teacherAwards ?? [])
      .filter((a) => a.className === selectedClass)
      .slice(0, 4);
    const nameMap = new Map(classPupils.map((p) => [p.code, p.displayName]));
    return { topXp, topLevelUps, recentStars, nameMap };
  }, [db, classPupils, selectedClass]);

  return (
    <div className="space-y-6">
      {/* Top Hero & Class Selector Bar (Hidden on Print) */}
      <section className="studio-card overflow-hidden no-print">
        <div className="relative min-h-[104px] w-full overflow-hidden bg-arcade-surface">
          {!bannerFailed && (
            <img
              src={LAB_BANNER_SRC}
              alt="25-PC KS2 Computing Laboratory"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="absolute inset-0 h-full w-full object-cover opacity-45"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-arcade-surface/80 to-slate-950/55" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-300">
                25-PC Computing Lab Suite · {SCHOOL_INFO.shortSchoolName}
              </p>
              <h1 className="mt-0.5 font-display text-lg sm:text-xl font-extrabold text-white leading-tight">
                25-PC Lab Seating &amp; Interactive Magic Board
              </h1>
              <p className="mt-0.5 text-xs text-blue-100 truncate">
                {activeLesson
                  ? `Active for ${selectedClass}: ${activeUnit?.title ?? ''} · Lesson ${activeLesson.lessonNumber} — ${activeLesson.title}`
                  : `Manage PC-01 to PC-25 seating, paired buddies, random picker, and celebrations for ${selectedClass}.`}
              </p>
            </div>

            {onOpenFullscreenTimer && (
              <button
                type="button"
                onClick={onOpenFullscreenTimer}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300/60 bg-slate-900/75 px-3 py-1.5 font-mono text-xs font-extrabold text-amber-200 hover:bg-slate-900"
              >
                <Clock className="h-3.5 w-3.5 text-amber-300" />
                <span>Lab Timer · {activeTimer.formattedClock}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Navigation & Class Selector Bar (zero banner clipping) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubTab('seating')}
              className={subTab === 'seating' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <Monitor className="h-4 w-4" />
              <span>1. 25-PC Lab Map</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('magic-hat')}
              className={subTab === 'magic-hat' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <Shuffle className="h-4 w-4" />
              <span>2. Magic Hat Picker</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('celebration')}
              className={subTab === 'celebration' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <Trophy className="h-4 w-4" />
              <span>3. Celebration Wall</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('live-quiz')}
              className={subTab === 'live-quiz' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <Zap className="h-4 w-4" />
              <span>4. Live Quiz Arena</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('it-helpdesk')}
              className={subTab === 'it-helpdesk' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <Wrench className="h-4 w-4" />
              <span>
                5. IT Helpdesk &amp; Assets (
                {(db.settings.schedule.itHelpdeskTickets ?? []).filter((t) => t.status !== 'resolved').length}
                )
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('digital-leaders')}
              className={subTab === 'digital-leaders' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <Award className="h-4 w-4" />
              <span>
                6. Digital Leaders (
                {(db.settings.schedule.digitalLeaders ?? []).filter((d) => d.kind === 'leader' && d.active !== false).length}
                )
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-canvas p-0.5">
              {YEAR_GROUPS.map((yg) => (
                <button
                  key={yg}
                  type="button"
                  onClick={() => setSelectedYear(yg)}
                  className={`rounded-lg px-2 py-1 text-xs font-bold whitespace-nowrap transition-colors ${
                    selectedYear === yg
                      ? 'bg-strand-systems text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {yg.replace('Year ', 'Y')}
                </button>
              ))}
            </div>
            <PrismSelect
              aria-label="Select class"
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setPickedCodes([]);
                setWinnerCode(null);
                setSwapFirstIdx(null);
              }}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-slate-900"
            >
              {classesInYear.map((cls) => (
                <option key={cls} value={cls}>
                  Class {cls}
                </option>
              ))}
            </PrismSelect>
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="studio-btn-secondary py-1.5 text-xs"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{soundEnabled ? 'Sounds' : 'Muted'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: 25-PC INTERACTIVE LAB FLOORPLAN (PC-01 TO PC-25)           */}
      {/* ===================================================================== */}
      {subTab === 'seating' && (
        <div className="space-y-4">
          {/* Symmetrical 2-Mode Switcher: Direct Class-List Assignment vs Auto-Differentiated Zones */}
          <div className="studio-card p-2 no-print">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSeatingPlannerView('assign')}
                className={`${seatingPlannerView === 'assign' ? 'studio-tab-active' : 'studio-tab-inactive'} h-10 w-full justify-center text-xs sm:text-sm`}
              >
                <Monitor className="h-4 w-4 shrink-0" />
                <span className="truncate">Assign PC 01–25 (All Classes)</span>
              </button>
              <button
                type="button"
                onClick={() => setSeatingPlannerView('zones')}
                className={`${seatingPlannerView === 'zones' ? 'studio-tab-active' : 'studio-tab-inactive'} h-10 w-full justify-center text-xs sm:text-sm`}
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span className="truncate">Auto-Differentiated Zones</span>
              </button>
            </div>
          </div>

          {seatingPlannerView === 'assign' ? (
            <LabSeatingPlanPanel initialClassName={selectedClass} compactHeader />
          ) : (
        <section className="studio-card p-5 space-y-5 print-report-page">
          {/* Mode Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 no-print">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSeatingMode('differentiated');
                  setSwapFirstIdx(null);
                }}
                className={
                  seatingMode === 'differentiated' ? 'studio-tab-active' : 'studio-tab-inactive'
                }
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Auto-Differentiated Zones</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeatingMode('paired');
                  setSwapFirstIdx(null);
                }}
                className={seatingMode === 'paired' ? 'studio-tab-active' : 'studio-tab-inactive'}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Paired Programming Buddies</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeatingMode('custom');
                  setSwapFirstIdx(null);
                }}
                className={seatingMode === 'custom' ? 'studio-tab-active' : 'studio-tab-inactive'}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Saved Class Plan</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveCurrentLayout}
                className="studio-btn-accent py-1.5 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save as {selectedClass} Plan</span>
              </button>
              <button
                type="button"
                onClick={handleResetSavedLayout}
                className="studio-btn-secondary py-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset A–Z</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  printDomElement(labMapRef.current, {
                    title: `Class ${selectedClass} — 25-PC Computing Lab Seating Map`,
                    landscape: true,
                  })
                }
                className="studio-btn-primary py-1.5 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print 25-PC Map</span>
              </button>
            </div>
          </div>

          <div ref={labMapRef} className="space-y-4">
          {/* Print Header & Live Status Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <p className="font-bold text-slate-900">
              Class {selectedClass} · 25-PC Computing Lab ({labPlan.counts.occupied} Occupied ·{' '}
              {labPlan.counts.spare} Spare PCs
              {labPlan.overflowPupils.length > 0
                ? ` · ${labPlan.overflowPupils.length} Shared Buddy Bench`
                : ''}
              )
            </p>
            <p className="no-print">
              Tip: Click any two PCs to swap seats immediately.
            </p>
          </div>

          {seatSavedMsg && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-emerald-400 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-950 no-print">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              <span>{seatSavedMsg}</span>
            </div>
          )}

          {/* Front of Lab: Interactive Whiteboard + Teacher Desk */}
          <div className="rounded-xl border-2 border-strand-systems-deep bg-arcade-surface px-4 py-2.5 text-center text-white">
            <p className="font-display text-sm font-extrabold tracking-wide">
              FRONT OF LAB · INTERACTIVE WHITEBOARD &amp; MR. MOHAMMED OMAR’S TEACHER DESK
            </p>
            <p className="text-xs text-blue-200">
              Row A (PC-01 to PC-05) sits closest to the Teacher Desk for rapid guided support
            </p>
          </div>

          {/* 5 Rows x 5 PCs Interactive Grid */}
          <div className="space-y-4">
            {[0, 1, 2, 3, 4].map((rowIdx) => {
              const rowStations = labPlan.stations.slice(rowIdx * 5, rowIdx * 5 + 5);
              return (
                <div key={rowIdx} className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-500">{ROW_LETTERS[rowIdx]}</p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-5">
                    {rowStations.map((st, offset) => {
                      const globalIdx = rowIdx * 5 + offset;
                      const isSelected = swapFirstIdx === globalIdx;

                      const zoneBorder = isSelected
                        ? 'border-strand-systems-deep bg-strand-systems-tint ring-2 ring-strand-systems-deep'
                        : st.needsHelp
                          ? 'border-red-500 bg-strand-media-tint'
                          : st.zone === 'support'
                            ? 'border-amber-400 bg-amber-50/70'
                            : st.zone === 'stretch'
                              ? 'border-emerald-400 bg-emerald-50/60'
                              : st.zone === 'mentor-pair'
                                ? 'border-blue-300 bg-strand-systems-tint/60'
                                : st.zone === 'spare'
                                  ? 'border-dashed border-slate-300 bg-slate-50/60'
                                  : 'border-slate-300 bg-white';

                      const ragText =
                        st.status === 'green'
                          ? 'Green'
                          : st.status === 'amber'
                            ? 'Amber'
                            : st.status === 'red'
                              ? 'Red'
                              : 'Unrated';

                      const ragCls =
                        st.status === 'green'
                          ? 'text-emerald-800'
                          : st.status === 'amber'
                            ? 'text-amber-800'
                            : st.status === 'red'
                              ? 'text-strand-media-deep'
                              : 'text-slate-500';

                      return (
                        <button
                          key={st.label}
                          type="button"
                          onClick={() => handleStationClick(globalIdx)}
                          className={`flex flex-col justify-between rounded-xl border-2 p-3 text-left transition-all hover:shadow-sm ${zoneBorder}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-extrabold text-strand-systems-deep tabular-nums">
                              {st.label}
                            </span>
                            {st.needsHelp ? (
                              <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-strand-media-deep">
                                <Hand className="h-3 w-3" />
                                Help
                              </span>
                            ) : st.student ? (
                              <span className={`text-xs font-bold ${ragCls}`}>{ragText}</span>
                            ) : (
                              <span className="text-xs font-semibold text-slate-400">Open</span>
                            )}
                          </div>

                          <div className="mt-2">
                            <p className="truncate text-sm font-extrabold text-slate-900">
                              {st.student ? st.student.displayName : 'Spare PC'}
                            </p>
                            <p className="mt-0.5 truncate text-xs font-medium text-slate-600">
                              {st.student ? st.zoneLabel : 'Teacher Demo / Spare'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Overflow / Buddy Bench Notice if Class > 25 */}
          {labPlan.overflowPupils.length > 0 && (
            <div className="rounded-xl border-2 border-blue-300 bg-strand-systems-tint p-4">
              <p className="text-xs font-extrabold text-strand-systems-deep">
                Class has {classPupils.length} pupils — Buddy Bench / Shared PC Pairs ({labPlan.overflowPupils.length} extra):
              </p>
              <p className="mt-1 text-sm font-medium text-strand-systems-deep">
                {labPlan.overflowPupils.map((p) => p.displayName).join(' · ')}
              </p>
            </div>
          )}
          </div>
        </section>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: FAIR RANDOM PUPIL PICKER ("MAGIC HAT")                     */}
      {/* ===================================================================== */}
      {subTab === 'magic-hat' && (
        <section className="studio-card p-6 sm:p-8 space-y-6 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                Classroom Magic Hat — Fair Cold-Call Picker
              </h2>
              <p className="text-sm text-slate-600">
                Picks every pupil in Class {selectedClass} fairly without repeats and calls out their PC station number.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600 tabular-nums">
                {remainingHatPupils.length} of {classPupils.length} remaining
              </span>
              <button
                type="button"
                onClick={() => {
                  setPickedCodes([]);
                  setWinnerCode(null);
                  setRollingName(null);
                  setHatAwardMsg(null);
                }}
                className="studio-btn-secondary py-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Hat</span>
              </button>
            </div>
          </div>

          {/* Big Whiteboard Winner Display */}
          <div className="rounded-2xl border-2 border-strand-systems-deep bg-gradient-to-br from-arcade-surface via-strand-systems-deep to-slate-900 p-8 sm:p-12 text-center text-white shadow-md">
            <p className="text-xs font-bold tracking-widest text-amber-300 uppercase">
              {isSpinning
                ? 'Choosing a Computing Star...'
                : winnerStudent
                  ? `Selected from Class ${selectedClass}`
                  : 'Ready to Pick'}
            </p>
            <h3 className="mt-3 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              {rollingName || 'Tap Pick a Pupil'}
            </h3>
            {winnerStudent && !isSpinning && (
              <p className="mt-3 font-mono text-base font-bold text-amber-200">
                Station: {pcByStudentCode.get(winnerStudent.code) ?? 'Buddy Bench'} · Code{' '}
                {winnerStudent.code}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isSpinning || classPupils.length === 0}
                onClick={handlePickFromHat}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-400 px-6 py-3 text-base font-extrabold text-slate-950 shadow-sm transition-transform hover:bg-amber-300 active:scale-95 disabled:opacity-50"
              >
                <Shuffle className="h-5 w-5" />
                <span>{isSpinning ? 'Picking...' : 'Pick Next Pupil'}</span>
              </button>

              {winnerStudent && !isSpinning && (
                <button
                  type="button"
                  onClick={handleQuickStarFromHat}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-white/40 bg-white/15 px-5 py-3 text-sm font-bold text-white hover:bg-white/25"
                >
                  <Star className="h-4 w-4 text-amber-300" />
                  <span>Award Plenary Star (+80 XP)</span>
                </button>
              )}
            </div>

            {hatAwardMsg && (
              <p className="mt-4 text-sm font-bold text-emerald-300">{hatAwardMsg}</p>
            )}
          </div>

          {/* Already Called List */}
          {pickedCodes.length > 0 && (
            <div className="border-t border-slate-200 pt-4">
              <p className="text-xs font-bold text-slate-600 mb-2">
                Already Called This Lesson ({pickedCodes.length}):
              </p>
              <p className="text-sm font-medium text-slate-800">
                {pickedCodes
                  .map((c) => classPupils.find((p) => p.code === c)?.displayName ?? c)
                  .join(' · ')}
              </p>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: LIVE CLASS CELEBRATION WALL (WHITEBOARD PROJECTION)        */}
      {/* ===================================================================== */}
      {subTab === 'celebration' && (
        <section className="space-y-6 no-print">
          <div className="rounded-2xl border-2 border-strand-systems-deep bg-gradient-to-r from-arcade-surface via-strand-systems-deep to-strand-systems-deep p-6 text-white shadow-md">
            <p className="text-xs font-bold text-amber-300">
              {SCHOOL_INFO.schoolName} · Class {selectedClass} Weekly Spotlight
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
              Class {selectedClass} Computing Celebration Wall
            </h2>
            <p className="mt-1 text-sm text-blue-100">
              Project onto the interactive whiteboard during the plenary to celebrate Stars of the Week, Growth Mindset Level-Ups, and Top Rank Leaders!
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Column 1: Stars of the Week */}
            <div className="studio-card p-5 space-y-4">
              <div className="flex items-center gap-2 text-amber-800">
                <Star className="h-5 w-5" />
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  Teacher Star Awards
                </h3>
              </div>
              {celebrationData.recentStars.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Award a Star of the Week in the Awards &amp; Certs tab (or via the Magic Hat) to feature pupils here!
                </p>
              ) : (
                <div className="space-y-3">
                  {celebrationData.recentStars.map((aw) => (
                    <div
                      key={aw.id}
                      className="rounded-xl border-2 border-amber-300 bg-amber-50/70 p-3.5"
                    >
                      <p className="font-display text-base font-extrabold text-slate-900">
                        {celebrationData.nameMap.get(aw.studentCode) ?? aw.studentCode}
                      </p>
                      <p className="text-xs font-bold text-amber-900">{aw.title}</p>
                      <p className="mt-1 text-xs text-slate-700">“{aw.citation}”</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Column 2: Biggest Level-Up Heroes */}
            <div className="studio-card p-5 space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <TrendingUp className="h-5 w-5" />
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  Growth Mindset Level-Ups
                </h3>
              </div>
              {celebrationData.topLevelUps.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Pupils who turn Red or Amber objectives into confident Green mastery will be celebrated right here!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {celebrationData.topLevelUps.map((p) => (
                    <div
                      key={p.student.code}
                      className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50/60 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{p.student.displayName}</p>
                        <p className="text-xs text-slate-600">
                          Lv {p.rank.level} · {p.rank.title}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-extrabold text-emerald-800 tabular-nums">
                        +{p.stats.levelledUpCount} Green
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Column 3: Top 5 Rank Leaders */}
            <div className="studio-card p-5 space-y-4">
              <div className="flex items-center gap-2 text-strand-systems-deep">
                <Award className="h-5 w-5" />
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  Top 5 Computing Ranks
                </h3>
              </div>
              <div className="space-y-2.5">
                {celebrationData.topXp.map((p, idx) => (
                  <div
                    key={p.student.code}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        {idx + 1}. {p.student.displayName}
                      </p>
                      <p className="text-xs text-strand-systems-deep">
                        Lv {p.rank.level} · {p.rank.title}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs font-extrabold text-slate-900 tabular-nums">
                      <p>{p.xp} XP</p>
                      <p className="text-xs text-amber-800">{p.unlockedBadgeCount} badges</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {subTab === 'live-quiz' && (
        <LiveQuizArenaPanel
          defaultYearGroup={selectedYear}
          defaultClassName={selectedClass}
        />
      )}

      {subTab === 'it-helpdesk' && (
        <ItHelpdeskAndAssetsPanel
          actorName={db.settings.teacherProfile?.displayName || SCHOOL_INFO.teacherName}
        />
      )}

      {subTab === 'digital-leaders' && (
        <DigitalLeadersHubPanel
          actorName={db.settings.teacherProfile?.displayName || SCHOOL_INFO.teacherName}
        />
      )}
    </div>
  );
}
