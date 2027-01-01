import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  Network,
  Palette,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import {
  type CanonicalStrand,
  getNationalCurriculumObjectives,
  getOnlineSafetyThread,
} from '../../utils/awardsAndLabHelpers';
import {
  resolveUnitSimulator,
  type UnitSimulatorId,
} from '../../utils/lessonMaterialResolver';
import { buildPrimmPredictPrompt } from '../../utils/pedagogyUpgradesEngine';
import { InteractiveVocabularyExplorer } from './InteractiveVocabularyExplorer';
import {
  getSuggestedVisualAidForStrand,
  InteractiveVisualAidsDeck,
} from './InteractiveVisualAidsDeck';
import {
  InteractiveBranchingTreeLab,
  InteractiveCrumblePhysicalLab,
  InteractiveDataLoggerLab,
  InteractiveFlatFileDatabaseLab,
  InteractiveInternetTrustLab,
  InteractivePacketReassemblyLab,
  InteractiveSearchEngineLab,
  InteractiveSpreadsheetFormulaLab,
} from './Ks2HardwareAndDataSimulators';
import {
  InteractiveAudioPodcastLab,
  InteractiveMicrobitSimulator,
  InteractiveVideoStoryboardLab,
  InteractiveWebpageHtmlLab,
} from './Ks2InteractiveLabs';
import { RealWorldSimulatorFrame } from './RealWorldSimulatorFrame';
import { SimulatorEvidenceBar } from './SimulatorEvidenceBar';
import {
  Interactive3dCadLab,
  InteractiveDesktopPublishingLab,
  InteractiveEventsMazeLab,
  InteractiveLoopGameLab,
  InteractiveBitmapRgbZoomerLab,
  InteractivePhotoEditorLab,
  InteractiveScratchMusicLab,
  InteractiveSelectionQuizLab,
  InteractiveVariablesGameLab,
  InteractiveVectorCanvasLab,
} from './Ks2MediaAndCodingSimulators';
import strandCreatingMediaImg from '../../assets/images/strand_creating_media_1796934558240.jpg';
import strandDataInformationImg from '../../assets/images/strand_data_information_1796934559332.jpg';
import strandProgrammingLogicImg from '../../assets/images/strand_programming_logic_1796934558502.jpg';
import strandSystemsNetworksImg from '../../assets/images/strand_systems_networks_1796934557602.jpg';
import { AnimatedConceptWalkthrough } from './AnimatedConceptWalkthrough';
import { CelebrationBurst } from './MotionPrimitives';
import { QuickSubmitWorkBar } from '../pupil/QuickSubmitWorkBar';
import { resolveCinematicBackdropForLesson } from '../../utils/cinematicSimBackdrop';

const STRAND_POSTERS: Record<
  CanonicalStrand,
  { src: string; alt: string; subtitle: string; gradient: string }
> = {
  'Computing Systems & Networks': {
    src: strandSystemsNetworksImg,
    alt: 'School computer network diagram showing laptops, Wi-Fi access point, switch, server, and internet globe',
    subtitle: 'How digital devices, networks, and the World Wide Web move information safely',
    gradient: 'from-slate-900 via-arcade-surface to-strand-systems-deep',
  },
  'Creating Media': {
    src: strandCreatingMediaImg,
    alt: 'Creative digital media studio showing 3D CAD blocks, audio waveform monitor, and desktop publishing layout',
    subtitle: 'Designing clear, purposeful animations, documents, audio, vector art, and 3D models',
    gradient: 'from-slate-900 via-arcade-surface to-strand-media-deep',
  },
  Programming: {
    src: strandProgrammingLogicImg,
    alt: 'Programming workbench showing interlocking visual blocks, micro:bit LED board, and polygon path',
    subtitle: 'Building, testing, and debugging Sequence, Repetition, Selection, and Variables',
    gradient: 'from-slate-900 via-arcade-surface to-emerald-900',
  },
  'Data & Information': {
    src: strandDataInformationImg,
    alt: 'Data studio showing spreadsheet bar and pie charts, branching decision tree, and classroom sensor probes',
    subtitle: 'Organising, querying, logging, and visualising accurate data to answer real questions',
    gradient: 'from-slate-900 via-arcade-surface to-amber-900',
  },
};

interface LessonVisualConceptBoardProps {
  lesson: Lesson;
  unit: Unit;
  student?: Student;
  compact?: boolean;
  showWordWall?: boolean;
}

export function LessonVisualConceptBoard({
  lesson,
  unit,
  student,
  compact = false,
  showWordWall = true,
}: LessonVisualConceptBoardProps) {
  const teacherControls = useAfLSelector((d) => d.settings.schedule.teacherControls);
  const resolvedSim = useMemo(
    () => resolveUnitSimulator(unit, lesson),
    [unit, lesson]
  );
  const strand = resolvedSim.strand;
  const poster = STRAND_POSTERS[strand];
  const ncObj = useMemo(
    () => getNationalCurriculumObjectives(strand, unit.yearGroup)[0],
    [strand, unit.yearGroup]
  );
  const safetyNote = useMemo(
    () => getOnlineSafetyThread(strand, unit.yearGroup),
    [strand, unit.yearGroup]
  );

  const requirePrimmPredict = useMemo(() => {
    void teacherControls;
    const controls = dataService.getEffectiveControlsForClass(student?.className);
    return Boolean(controls.requirePredictBeforeRun) && strand === 'Programming';
  }, [teacherControls, student?.className, strand]);

  const primmPrompt = useMemo(
    () => (requirePrimmPredict ? buildPrimmPredictPrompt(unit, lesson) : null),
    [requirePrimmPredict, unit, lesson]
  );

  const primmStorageKey = `primm_predict_${lesson.id}`;
  interface StoredPrimmPrediction {
    selectedIdx: number;
    predictedText: string;
    matched: boolean;
  }
  const readStoredPrimm = (key: string): StoredPrimmPrediction | null => {
    try {
      if (typeof window === 'undefined') return null;
      const raw = window.sessionStorage.getItem(key);
      if (!raw) return null;
      if (raw === '1') {
        return { selectedIdx: -1, predictedText: '', matched: false };
      }
      const parsed = JSON.parse(raw) as Partial<StoredPrimmPrediction>;
      if (typeof parsed.predictedText === 'string') {
        return {
          selectedIdx: typeof parsed.selectedIdx === 'number' ? parsed.selectedIdx : -1,
          predictedText: parsed.predictedText,
          matched: Boolean(parsed.matched),
        };
      }
      return null;
    } catch {
      return null;
    }
  };
  const [primmRecord, setPrimmRecord] = useState<StoredPrimmPrediction | null>(() =>
    readStoredPrimm(primmStorageKey)
  );
  const primmConfirmed = primmRecord !== null;
  const [primmSelection, setPrimmSelection] = useState<number | null>(null);
  const [primmRevealOutcome, setPrimmRevealOutcome] = useState(false);

  useEffect(() => {
    setPrimmRecord(readStoredPrimm(primmStorageKey));
    setPrimmSelection(null);
    setPrimmRevealOutcome(false);
  }, [primmStorageKey]);

  const [imgFailed, setImgFailed] = useState(false);
  const [showVisualAid, setShowVisualAid] = useState(!compact);
  const [showConceptFilm, setShowConceptFilm] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [lesson.id]);

  const lessonMissionPhase = useMemo(() => {
    const phases: Record<number, { stage: string; tip: string }> = {
      1: { stage: 'L1 · Discover & Explore', tip: 'Explore each control in this simulator and spot how it connects to today’s topic.' },
      2: { stage: 'L2 · Guided Build', tip: 'Follow the Step-by-Step Guide to recreate the core model inside the simulator.' },
      3: { stage: 'L3 · Modify & Experiment', tip: 'Change at least 2 settings/values and predict what happens before testing.' },
      4: { stage: 'L4 · Debug & Improve', tip: 'Test an edge case or mistake and explain how you fixed it using key vocabulary.' },
      5: { stage: 'L5 · Independent Create', tip: 'Build your own original design ready to share with Mr. Mohammed Omar.' },
      6: { stage: 'L6 · Evaluate & Master', tip: 'Review your finished model against all 3 learning objectives before Check-In!' },
    };
    return phases[lesson.lessonNumber] ?? phases[1];
  }, [lesson.lessonNumber]);

  const suggestedVisualAid = useMemo(
    () => getSuggestedVisualAidForStrand(strand, unit.title, unit),
    [strand, unit]
  );
  const cinemaBackdrop = useMemo(
    () => resolveCinematicBackdropForLesson(unit, lesson),
    [unit, lesson]
  );

  const initialVocabIdx =
    (Math.max(1, lesson.lessonNumber) - 1) % Math.max(1, unit.wordWall.length);

  const strandFrameClass =
    strand === 'Computing Systems & Networks'
      ? 'lesson-frame-cobalt'
      : strand === 'Creating Media'
        ? 'lesson-frame-vermilion'
        : strand === 'Programming'
          ? 'lesson-frame-emerald'
          : 'lesson-frame-marigold';

  return (
    <section className={`studio-card surface-elevated ${strandFrameClass} overflow-hidden`}>
      {/* Strand Visual Concept Header Poster */}
      <div
        className={`relative overflow-hidden ${
          compact ? 'min-h-[124px]' : 'min-h-[168px]'
        } flex items-end bg-slate-900`}
      >
        {!imgFailed ? (
          <img
            src={cinemaBackdrop.src}
            alt={cinemaBackdrop.alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              objectPosition: cinemaBackdrop.objectPosition,
              transform: `scale(${cinemaBackdrop.baseScale})`,
            }}
          />
        ) : (
          <div className={`absolute inset-0 bg-gradient-to-br ${poster.gradient}`} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/20" />

        <div className="relative z-10 w-full p-4 sm:p-5 text-white flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-amber-300">
              {unit.yearGroup} · {strand} · Interactive Practice Lab
            </p>
            <h3 className="mt-0.5 font-display text-lg sm:text-xl font-extrabold tracking-tight text-white">
              Interactive Lab: {lesson.title}
            </h3>
            {!compact && (
              <p className="mt-1 text-xs sm:text-sm text-slate-100 leading-relaxed">
                {poster.subtitle}
              </p>
            )}
          </div>
          {!student && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowConceptFilm((v) => !v)}
                className="min-h-[44px] rounded-xl border border-amber-300/60 bg-amber-400/20 px-3.5 py-2 text-xs font-extrabold text-amber-200 backdrop-blur-xs hover:bg-amber-400/30 transition-colors whitespace-nowrap"
              >
                {showConceptFilm ? 'Hide 16:9 Film' : '16:9 Concept Film'}
              </button>
              <button
                type="button"
                onClick={() => setShowVisualAid((v) => !v)}
                className="min-h-[44px] rounded-xl border border-white/30 bg-white/15 px-3.5 py-2 text-xs font-extrabold text-white backdrop-blur-xs hover:bg-white/25 transition-colors whitespace-nowrap"
              >
                {showVisualAid ? 'Hide 3D Lab' : 'Open 3D Lab'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Interactive Strand Sandbox */}
      <div className={compact ? 'p-4 space-y-4' : 'p-5 sm:p-6 space-y-5'}>
        {/* Lesson 1-6 Progressive Simulator Mission Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-strand-systems/20 bg-blue-50/60 dark:border-blue-800/60 dark:bg-slate-800/80 px-3.5 py-2.5 text-xs">
          <div className="min-w-0">
            <span className="inline-block rounded-md bg-strand-systems px-2 py-0.5 font-mono text-xs font-extrabold text-white mr-2">
              {lessonMissionPhase.stage}
            </span>
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {lesson.objectives[0]?.text ?? lessonMissionPhase.tip}
            </span>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{lessonMissionPhase.tip}</p>
          </div>
          <span className="font-mono text-xs font-bold text-strand-systems-deep dark:text-blue-300 whitespace-nowrap">
            Works at Home &amp; School ✓
          </span>
        </div>

        {/* Teacher-Only Collapsible 16:9 Animated Concept Walkthrough */}
        {!student && showConceptFilm && (
          <AnimatedConceptWalkthrough
            unit={unit}
            lesson={lesson}
            allowDomainSwitcher
            compact={compact}
          />
        )}

        {/* Teacher-Only Collapsible Interactive Real-World Simulator (Pupils receive it when pushed live by Teacher) */}
        {!student && showVisualAid && (
          <InteractiveVisualAidsDeck
            initialAidId={suggestedVisualAid}
            unit={unit}
            lesson={lesson}
            compact={compact}
            teacherMode
          />
        )}

        <RealWorldSimulatorFrame key={`${unit.id}-${lesson.id}`} unit={unit}>
          {strand === 'Computing Systems & Networks' && (
            <InteractiveSystemsLab
              key={`${unit.id}-${lesson.id}`}
              unit={unit}
              lesson={lesson}
              simulatorId={resolvedSim.simulatorId}
            />
          )}
          {strand === 'Programming' &&
            (requirePrimmPredict && !primmConfirmed && primmPrompt ? (
              <div className="rounded-2xl border border-strand-systems/30 bg-strand-systems-tint/70 dark:border-blue-700/60 dark:bg-slate-800/85 p-5 space-y-3">
                <div className="space-y-1">
                  <p className="font-mono text-xs font-extrabold text-strand-systems dark:text-blue-300">
                    PRIMM · Predict Before You Run
                  </p>
                  <h3 className="font-display text-sm sm:text-base font-black text-ink-primary dark:text-slate-100">
                    {primmPrompt.prompt}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Choose your prediction first — you will compare it after running the simulator.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {primmPrompt.options.map((opt, idx) => {
                    const active = primmSelection === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPrimmSelection(idx)}
                        className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                          active
                            ? 'border-strand-systems bg-strand-systems text-white'
                            : 'border-slate-200 bg-white text-ink-primary hover:border-strand-systems dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-400'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={primmSelection === null}
                    onClick={() => {
                      if (primmSelection === null) return;
                      const predictedText = primmPrompt.options[primmSelection] ?? '';
                      const matched = primmSelection === primmPrompt.correctIndex;
                      const nextRecord: StoredPrimmPrediction = {
                        selectedIdx: primmSelection,
                        predictedText,
                        matched,
                      };
                      setPrimmRecord(nextRecord);
                      try {
                        window.sessionStorage.setItem(primmStorageKey, JSON.stringify(nextRecord));
                      } catch {
                        // Ignore quota errors
                      }
                      if (student) {
                        const qatarTimeLabel = new Intl.DateTimeFormat('en-GB', {
                          timeZone: 'Asia/Qatar',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        }).format(new Date());
                        dataService.logPupilActivity({
                          student,
                          mode: 'school',
                          activityType: 'simulator-use',
                          detail: `PRIMM Prediction (${matched ? 'Matched' : 'Compare on Run'}): ${predictedText}`,
                          unitId: unit.id,
                          lessonId: lesson.id,
                          qatarTimeLabel,
                        });
                      }
                    }}
                    className="studio-btn-primary text-xs px-4 py-2 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Lock Prediction &amp; Unlock Lab
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {requirePrimmPredict && primmPrompt && primmRecord && (
                  <div
                    role="status"
                    className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                      !primmRevealOutcome
                        ? 'border-strand-systems/35 bg-blue-50/85 text-slate-900 dark:border-blue-700/70 dark:bg-slate-800/90 dark:text-slate-100'
                        : primmRecord.matched
                          ? 'border-emerald-300 bg-emerald-50/90 text-emerald-950 dark:border-emerald-700/70 dark:bg-emerald-950/40 dark:text-emerald-100'
                          : 'border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-xs font-extrabold">
                        PRIMM · Your Prediction vs. What Happened
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPrimmRevealOutcome((v) => !v)}
                          className="rounded-lg border border-current/30 bg-white/60 dark:bg-slate-900/40 px-2.5 py-0.5 text-xs font-extrabold hover:bg-white dark:hover:bg-slate-900/70 transition-colors"
                        >
                          {primmRevealOutcome ? 'Hide Comparison' : 'Reveal & Compare After Running'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPrimmRecord(null);
                            setPrimmSelection(null);
                            setPrimmRevealOutcome(false);
                            try {
                              window.sessionStorage.removeItem(primmStorageKey);
                            } catch {
                              // Ignore storage errors
                            }
                          }}
                          className="rounded-lg border border-current/25 px-2 py-0.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        >
                          Predict Again
                        </button>
                      </div>
                    </div>
                    {primmRecord.predictedText && (
                      <p className="font-semibold">
                        <span className="font-extrabold">Your prediction:</span> {primmRecord.predictedText}
                      </p>
                    )}
                    {primmRevealOutcome ? (
                      <>
                        <p className="font-semibold">
                          <span className="font-extrabold">What happens when you run it:</span>{' '}
                          {primmPrompt.options[primmPrompt.correctIndex]}
                        </p>
                        <p className="opacity-90">
                          {primmRecord.matched
                            ? `Spot-on thinking! ${primmPrompt.helperHint}`
                            : `Great test! Compare what you observed in the simulator with this explanation: ${primmPrompt.helperHint}`}
                        </p>
                      </>
                    ) : (
                      <p className="opacity-90">
                        Run the simulator below first, observe what happens, then click{' '}
                        <strong>Reveal &amp; Compare After Running</strong> to check your prediction!
                      </p>
                    )}
                  </div>
                )}
                <InteractiveProgrammingLab
                  key={`${unit.id}-${lesson.id}`}
                  unit={unit}
                  lesson={lesson}
                  simulatorId={resolvedSim.simulatorId}
                />
              </div>
            ))}
          {strand === 'Data & Information' && (
            <InteractiveDataLab
              key={`${unit.id}-${lesson.id}`}
              unit={unit}
              lesson={lesson}
              simulatorId={resolvedSim.simulatorId}
            />
          )}
          {strand === 'Creating Media' && (
            <InteractiveMediaLab
              key={`${unit.id}-${lesson.id}`}
              unit={unit}
              lesson={lesson}
              simulatorId={resolvedSim.simulatorId}
            />
          )}
        </RealWorldSimulatorFrame>

        {/* Simulator 2.0 Persistence, 3 Mission Checkpoints & Visual Snapshot Capture */}
        {student && (
          <SimulatorEvidenceBar
            student={student}
            unit={unit}
            lesson={lesson}
            toolName={unit.softwareTool || `${strand} Simulator`}
          />
        )}

        {/* 1-Click Submit Simulator Creation to Mr. Mohammed Omar */}
        {student && (
          <QuickSubmitWorkBar
            student={student}
            unitId={unit.id}
            lessonId={lesson.id}
            lessonTitle={lesson.title}
            toolName={unit.softwareTool || `${strand} Simulator`}
          />
        )}

        {/* Upgraded Interactive Vocabulary Explorer (3D Flip, Lightning Quiz, Spell Forge, All Cards) */}
        {showWordWall && unit.wordWall.length > 0 && (
          <InteractiveVocabularyExplorer
            unit={unit}
            lesson={lesson}
            initialWordIndex={initialVocabIdx}
            compact={compact}
          />
        )}

        {/* Quiet Curriculum & Online Safety Alignment Footer */}
        <div className="border-t border-slate-200 dark:border-slate-700 pt-3.5 grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
            <span className="font-bold text-slate-900 dark:text-slate-100">Curriculum Focus: </span>
            {ncObj}
          </div>
          <div className="flex items-start gap-2 text-strand-programming-deep dark:text-emerald-300 leading-relaxed">
            <ShieldCheck className="h-4 w-4 shrink-0 text-strand-programming-deep dark:text-emerald-300 mt-0.5" />
            <span>{safetyNote}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * 1. SYSTEMS & NETWORKS — INTERACTIVE IPO / DATA PACKET SIMULATOR
 * ============================================================================ */
function InteractiveSystemsLab({
  unit,
  lesson,
  simulatorId,
}: {
  unit: Unit;
  lesson: Lesson;
  simulatorId: UnitSimulatorId;
}) {
  const isIpo =
    unit.yearGroup === 'Year 3' &&
    (lesson.lessonNumber <= 3 || lesson.title.toLowerCase().includes('device'));

  const hops = useMemo(() => {
    if (isIpo) {
      return [
        {
          id: 'in',
          label: '1. Input',
          detail: 'You press a key, tap the screen, or click a mouse button to give instructions.',
          packet: 'Raw User Action',
        },
        {
          id: 'proc',
          label: '2. Process',
          detail: 'The computer processor runs program instructions to work out the right result.',
          packet: 'CPU Processing…',
        },
        {
          id: 'out',
          label: '3. Output',
          detail: 'The finished picture, text, or sound appears on screen or plays from speakers.',
          packet: 'Visible Result',
        },
      ];
    }
    return [
      {
        id: 'dev',
        label: '1. Lab PC',
        detail: 'Breaks your webpage request into small numbered data packets with destination IP addresses.',
        packet: 'Packet 1/3 · Request',
      },
      {
        id: 'sw',
        label: '2. School Switch / Wi-Fi',
        detail: 'Connects classroom PCs and tablets inside NIS West Bay and forwards packets to the router.',
        packet: 'Local LAN Hop',
      },
      {
        id: 'rt',
        label: '3. Internet Router',
        detail: 'Reads the IP address and chooses the fastest working route across global networks.',
        packet: 'Routed Across Internet',
      },
      {
        id: 'srv',
        label: '4. Web Server',
        detail: 'Finds the requested page safely and sends packets back to reassemble on your screen!',
        packet: '200 OK · Page Ready',
      },
    ];
  }, [isIpo]);

  const [activeHop, setActiveHop] = useState(0);

  if (simulatorId === 'systems-internet-trust') {
    return <InteractiveInternetTrustLab />;
  }
  if (simulatorId === 'systems-search-engine') {
    return <InteractiveSearchEngineLab />;
  }
  if (simulatorId === 'systems-packet-reassembly') {
    return <InteractivePacketReassemblyLab />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <Network className="h-4 w-4 text-strand-systems-deep" />
          <span>
            {isIpo
              ? 'Interactive Input → Process → Output Simulator'
              : 'Interactive Network Packet Journey'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveHop((h) => (h + 1) % hops.length)}
            className="studio-btn-primary py-1.5 px-3 text-xs whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            Step Signal Forward
          </button>
          <button
            type="button"
            onClick={() => setActiveHop(0)}
            className="studio-btn-secondary py-1.5 px-2.5 text-xs whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
        {hops.map((hop, idx) => {
          const isCurrent = idx === activeHop;
          const isPassed = idx < activeHop;
          return (
            <motion.button
              key={hop.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setActiveHop(idx)}
              className={`relative rounded-xl border p-3.5 text-left transition-colors ${
                isCurrent
                  ? 'border-strand-systems-deep bg-strand-systems-tint ring-2 ring-blue-200 shadow-sm'
                  : isPassed
                    ? 'border-emerald-300 bg-emerald-50/60'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
              }`}
            >
              {isCurrent && (
                <motion.div
                  layoutId={`sys-active-bar-${lesson.id}`}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  className="absolute inset-x-3 top-0 h-1 rounded-b-full bg-gradient-to-r from-strand-systems via-strand-systems to-emerald-500"
                />
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-slate-900">{hop.label}</span>
                {isCurrent ? (
                  <span className="font-mono text-xs font-bold text-strand-systems-deep">ACTIVE</span>
                ) : isPassed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                )}
              </div>
              <p className="mt-1.5 font-mono text-xs font-semibold text-strand-systems-deep">
                {hop.packet}
              </p>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={hops[activeHop].id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-800 leading-relaxed"
        >
          <strong className="text-strand-systems-deep">{hops[activeHop].label}: </strong>
          {hops[activeHop].detail}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ============================================================================
 * 2. PROGRAMMING — INTERACTIVE SEQUENCE / LOOP / SELECTION / VARIABLE SANDBOX
 * ============================================================================ */
function InteractiveProgrammingLab({
  unit,
  simulatorId,
}: {
  unit: Unit;
  lesson: Lesson;
  simulatorId: UnitSimulatorId;
}) {
  const isLogo = simulatorId === 'prog-logo-turtle';

  // Year 4 Logo interactive polygon explorer
  const [sides, setSides] = useState(4);
  // Year 5 Selection interactive condition tester
  const [conditionTrue, setConditionTrue] = useState(true);
  // Year 6 Variable interactive score/timer tester
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(5);
  // Year 3 Sequence step-through trace
  const [seqStep, setSeqStep] = useState(0);

  if (simulatorId === 'prog-crumble-physical') {
    return <InteractiveCrumblePhysicalLab />;
  }

  if (simulatorId === 'prog-microbit-sensing') {
    return <InteractiveMicrobitSimulator />;
  }

  if (simulatorId === 'prog-scratch-music') {
    return <InteractiveScratchMusicLab />;
  }

  if (simulatorId === 'prog-events-maze') {
    return <InteractiveEventsMazeLab />;
  }

  if (simulatorId === 'prog-loop-game') {
    return <InteractiveLoopGameLab />;
  }

  if (simulatorId === 'prog-selection-quiz') {
    return <InteractiveSelectionQuizLab />;
  }

  if (simulatorId === 'prog-variables-game') {
    return <InteractiveVariablesGameLab />;
  }

  const seqSteps = [
    { block: 'when green flag clicked', state: 'Sprite wakes up at starting position (x: 0, y: 0).' },
    { block: 'go to x: 0 y: 0', state: 'Reset guarantees the program starts cleanly every time.' },
    { block: 'move 50 steps', state: 'Sprite glides 50 steps forward along the stage.' },
    { block: 'play sound [Pop] & say "Done!"', state: 'Output plays cleanly in exact top-to-bottom sequence!' },
  ];

  if (isLogo) {
    const turnAngle = Math.round(360 / sides);
    const points: Array<{ x: number; y: number }> = [];
    const radius = 44;
    for (let i = 0; i < sides; i++) {
      const a = ((i * 360) / sides - 90) * (Math.PI / 180);
      points.push({ x: 80 + radius * Math.cos(a), y: 60 + radius * Math.sin(a) });
    }
    const polygonPoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Cpu className="h-4 w-4 text-strand-systems-deep" />
            <span>Interactive Logo Polygon Explorer (360° ÷ Sides = Turn Angle)</span>
          </div>
          <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums">
            {sides} × {turnAngle}° = {sides * turnAngle}°
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
          <div className="sm:col-span-5 flex justify-center">
            <svg
              viewBox="0 0 160 120"
              className="h-32 w-full max-w-[200px] rounded-xl border border-slate-200 bg-slate-50"
              role="img"
              aria-label={`Regular ${sides}-sided polygon`}
            >
              <polygon
                points={polygonPoints}
                fill="rgba(79, 70, 229, 0.14)"
                stroke="#3730a3"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {points.map((pt, idx) => (
                <circle key={idx} cx={pt.x} cy={pt.y} r="3" fill="#059669" />
              ))}
            </svg>
          </div>

          <div className="sm:col-span-7 space-y-3">
            <div>
              <label htmlFor="logo-sides-slider" className="flex justify-between text-xs font-semibold text-slate-700">
                <span>Number of Sides (Repeat Count)</span>
                <span className="font-mono font-bold text-strand-systems-deep tabular-nums">{sides} sides</span>
              </label>
              <input
                id="logo-sides-slider"
                type="range"
                min={3}
                max={10}
                value={sides}
                onChange={(e) => setSides(Number(e.target.value))}
                className="mt-1.5 w-full accent-strand-systems-deep"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-900">
              REPEAT {sides} [ FD 60 RT {turnAngle} ]
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Notice how changing the sides automatically recalculates <strong className="text-slate-900">360 ÷ {sides} = {turnAngle}°</strong> so the turtle always closes the shape cleanly.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (unit.yearGroup === 'Year 5') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Cpu className="h-4 w-4 text-strand-systems-deep" />
            <span>Interactive Selection (IF / THEN / ELSE) Branch Tester</span>
          </div>
          <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setConditionTrue(true)}
              className={`rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                conditionTrue ? 'bg-emerald-600 text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              Condition = TRUE
            </button>
            <button
              type="button"
              onClick={() => setConditionTrue(false)}
              className={`rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                !conditionTrue ? 'bg-amber-600 text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              Condition = FALSE
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div
            className={`rounded-xl border p-4 transition-all ${
              conditionTrue
                ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200'
                : 'border-slate-200 bg-slate-50 opacity-55'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-emerald-900">THEN Branch (True Path)</span>
              <span className="font-mono text-xs text-emerald-800">
                {conditionTrue ? 'RUNNING' : 'SKIPPED'}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-xs text-slate-800">
              play sound [Win] · say &quot;Spot on!&quot; · LED Green
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 transition-all ${
              !conditionTrue
                ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-200'
                : 'border-slate-200 bg-slate-50 opacity-55'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-amber-900">ELSE Branch (False Path)</span>
              <span className="font-mono text-xs text-amber-800">
                {!conditionTrue ? 'RUNNING' : 'SKIPPED'}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-xs text-slate-800">
              say &quot;Good try! Check the hint.&quot; · Reset LED
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-600">
          Exactly <strong>one branch</strong> runs each time the condition is checked—always test BOTH True and False!
        </p>
      </div>
    );
  }

  if (unit.yearGroup === 'Year 6') {
    const updateScore = (delta: number) => {
      setScore((prev) => {
        const next = Math.max(0, prev + delta);
        if (next > highScore) setHighScore(next);
        return next;
      });
    };

    return (
      <div className="relative space-y-4">
        <CelebrationBurst triggerKey={score >= 10 ? score : 0} particleCount={16} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Cpu className="h-4 w-4 text-strand-systems-deep" />
            <span>Interactive Variable Memory Box (Score vs Persistent HighScore)</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => updateScore(1)}
              className="studio-btn-primary py-1 px-2.5 text-xs"
            >
              +1 Catch
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => updateScore(3)}
              className="studio-btn-accent py-1 px-2.5 text-xs"
            >
              +3 Bonus
            </motion.button>
            <button
              type="button"
              onClick={() => setScore(0)}
              className="studio-btn-secondary py-1 px-2.5 text-xs"
            >
              <RotateCcw className="h-3 w-3" />
              Green Flag Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 tabular-nums">
          <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/70 p-3.5">
            <p className="text-xs font-semibold text-strand-systems-deep">Score (resets to 0)</p>
            <motion.p
              key={`score-${score}`}
              initial={{ scale: 1.25, color: '#4f46e5' }}
              animate={{ scale: 1, color: '#1e1b4b' }}
              transition={{ type: 'spring', stiffness: 420, damping: 20 }}
              className="mt-1 font-mono text-2xl font-extrabold"
            >
              {score}
            </motion.p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
            <p className="text-xs font-semibold text-amber-900">HighScore (persists)</p>
            <motion.p
              key={`high-${highScore}`}
              initial={{ scale: 1.2 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              className="mt-1 font-mono text-2xl font-extrabold text-amber-950"
            >
              {highScore}
            </motion.p>
          </div>
          <motion.div
            animate={score >= 10 ? { scale: [1, 1.03, 1] } : undefined}
            transition={{ duration: 0.3 }}
            className={`rounded-xl border p-3.5 transition-colors ${
              score >= 10
                ? 'border-emerald-400 bg-emerald-50 text-emerald-950 shadow-xs'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <p className="text-xs font-semibold">Condition: Score &gt; 9</p>
            <p className="mt-1 font-mono text-sm font-bold">
              {score >= 10 ? 'TRUE · Level 2 Unlocked!' : `FALSE (${10 - score} more needed)`}
            </p>
          </motion.div>
        </div>
      </div>
    );
  }

  // Year 3 & Year 4 Scratch Sequence/Event Stepper
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <Cpu className="h-4 w-4 text-strand-systems-deep" />
          <span>Interactive Code Execution Stepper (Top-to-Bottom Sequence)</span>
        </div>
        <button
          type="button"
          onClick={() => setSeqStep((s) => (s + 1) % seqSteps.length)}
          className="studio-btn-primary py-1.5 px-3 text-xs whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5" />
          Run Next Block
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-stretch">
        <div className="sm:col-span-6 space-y-1.5">
          {seqSteps.map((st, idx) => (
            <motion.button
              key={st.block}
              type="button"
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setSeqStep(idx)}
              className={`w-full rounded-lg border px-3 py-2 text-left font-mono text-xs font-semibold transition-colors ${
                idx === seqStep
                  ? 'border-strand-systems-deep bg-strand-systems text-white shadow-sm'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-400'
              }`}
            >
              {idx + 1}. {st.block}
            </motion.button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`seq-out-${seqStep}`}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -6 }}
            transition={{ duration: 0.18 }}
            className="sm:col-span-6 flex flex-col justify-center rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-4 space-y-1.5"
          >
            <p className="text-xs font-bold text-strand-systems-deep">
              Stage Output at Step {seqStep + 1}
            </p>
            <p className="text-sm leading-relaxed text-slate-800">{seqSteps[seqStep].state}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. DATA & INFORMATION — INTERACTIVE BRANCHING / SENSOR / SPREADSHEET LAB
 * ============================================================================ */
function InteractiveDataLab({
  unit,
  simulatorId,
}: {
  unit: Unit;
  lesson: Lesson;
  simulatorId: UnitSimulatorId;
}) {
  // Year 6 Spreadsheet What-If Budget Simulator
  const [guests, setGuests] = useState(25);
  // Year 4 Sensor Light Threshold Simulator
  const [lightLux, setLightLux] = useState(65);
  // Year 3 Branching Database Tree Explorer
  const [hasWings, setHasWings] = useState<boolean | null>(null);

  if (simulatorId === 'data-spreadsheet-formula') {
    return <InteractiveSpreadsheetFormulaLab />;
  }
  if (simulatorId === 'data-flatfile-db') {
    return <InteractiveFlatFileDatabaseLab />;
  }
  if (simulatorId === 'data-logger') {
    return <InteractiveDataLoggerLab />;
  }
  if (simulatorId === 'data-branching-tree') {
    return <InteractiveBranchingTreeLab />;
  }

  if (unit.yearGroup === 'Year 6') {
    const snackTotal = guests * 18;
    const decorFixed = 240;
    const grandTotal = snackTotal + decorFixed;
    const budget = 800;
    const remaining = budget - grandTotal;
    const perPupil = (grandTotal / guests).toFixed(2);

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Database className="h-4 w-4 text-strand-systems-deep" />
            <span>Interactive Spreadsheet &quot;What-If&quot; Formula Model</span>
          </div>
          <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
            Budget Limit: {budget} Credits
          </span>
        </div>

        <div>
          <label htmlFor="sheet-guests-slider" className="flex justify-between text-xs font-semibold text-slate-700">
            <span>Guest Count (Cell C2)</span>
            <span className="font-mono font-bold text-strand-systems-deep tabular-nums">{guests} pupils</span>
          </label>
          <input
            id="sheet-guests-slider"
            type="range"
            min={10}
            max={40}
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="mt-1.5 w-full accent-strand-systems-deep"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs tabular-nums">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-slate-600 font-semibold">Grand Total (`=SUM`)</p>
            <p className="mt-1 font-mono text-lg font-extrabold text-slate-900">{grandTotal} Credits</p>
          </div>
          <div
            className={`rounded-xl border p-3 ${
              remaining >= 0
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-red-300 bg-strand-media-tint text-strand-media-deep'
            }`}
          >
            <p className="font-semibold">Remaining (`=F2-D5`)</p>
            <p className="mt-1 font-mono text-lg font-extrabold">
              {remaining >= 0 ? `+${remaining} Credits (Within Budget)` : `${remaining} Credits (Over!)`}
            </p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/60 p-3">
            <p className="text-strand-systems-deep font-semibold">Cost Per Pupil (`=D5/C2`)</p>
            <p className="mt-1 font-mono text-lg font-extrabold text-strand-systems-deep">{perPupil} Credits</p>
          </div>
        </div>
      </div>
    );
  }

  if (unit.yearGroup === 'Year 4' || unit.yearGroup === 'Year 5') {
    const isBright = lightLux >= 50;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Sliders className="h-4 w-4 text-strand-systems-deep" />
            <span>
              {unit.yearGroup === 'Year 4'
                ? 'Interactive Classroom Data-Logger Sensor Explorer'
                : 'Interactive Database Numeric Filter Explorer'}
            </span>
          </div>
          <span className="font-mono text-xs font-bold text-strand-systems-deep tabular-nums">
            Reading: {lightLux} lux
          </span>
        </div>

        <div>
          <label htmlFor="sensor-lux-slider" className="flex justify-between text-xs font-semibold text-slate-700">
            <span>Adjust Sensor Reading / Filter Threshold</span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">{lightLux}%</span>
          </label>
          <input
            id="sensor-lux-slider"
            type="range"
            min={0}
            max={100}
            value={lightLux}
            onChange={(e) => setLightLux(Number(e.target.value))}
            className="mt-1.5 w-full accent-strand-systems-deep"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all ${isBright ? 'bg-amber-500' : 'bg-strand-systems'}`}
              style={{ width: `${lightLux}%` }}
            />
          </div>
          <p className="text-xs text-slate-700">
            <strong>Live Classification:</strong>{' '}
            {isBright
              ? 'High Light (Daylight Window — >= 50 lux). Ideal for solar or classroom reading!'
              : 'Low Light (Shaded Cupboard — < 50 lux). Triggers smart night-light alert!'}
          </p>
        </div>
      </div>
    );
  }

  // Year 3 Branching Database Yes/No Tree
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <Database className="h-4 w-4 text-strand-systems-deep" />
          <span>Interactive Yes / No Branching Database Tree</span>
        </div>
        {hasWings !== null && (
          <button
            type="button"
            onClick={() => setHasWings(null)}
            className="studio-btn-secondary py-1 px-2.5 text-xs"
          >
            <RotateCcw className="h-3 w-3" />
            Try Again
          </button>
        )}
      </div>

      <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/50 p-4 text-center space-y-3">
        <p className="font-display text-sm font-bold text-strand-systems-deep">
          Root Question: &quot;Does the animal have wings?&quot;
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setHasWings(true)}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              hasWings === true
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-300 bg-white text-slate-800 hover:border-emerald-500'
            }`}
          >
            YES Branch
          </button>
          <button
            type="button"
            onClick={() => setHasWings(false)}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              hasWings === false
                ? 'bg-amber-600 text-white'
                : 'border border-slate-300 bg-white text-slate-800 hover:border-amber-500'
            }`}
          >
            NO Branch
          </button>
        </div>
        {hasWings !== null && (
          <p className="text-xs font-semibold text-slate-800 pt-1">
            {hasWings
              ? 'YES Group → Dragonfly · Butterfly · Bee (split cleanly into 3 objects!)'
              : 'NO Group → Oryx · Camel · Dolphin (ready for the next Yes/No question!)'}
          </p>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. CREATING MEDIA — INTERACTIVE LAYER / FRAME / 3D SOLID+HOLE LAB
 * ============================================================================ */
function InteractiveMediaLab({
  unit,
  simulatorId,
}: {
  unit: Unit;
  lesson: Lesson;
  simulatorId: UnitSimulatorId;
}) {
  const [frame, setFrame] = useState(1);
  const [topLayer, setTopLayer] = useState<'front' | 'back'>('front');
  const [carveHole, setCarveHole] = useState(false);

  if (simulatorId === 'media-audio-podcast') {
    return <InteractiveAudioPodcastLab />;
  }

  if (simulatorId === 'media-video-storyboard') {
    return <InteractiveVideoStoryboardLab />;
  }

  if (simulatorId === 'media-webpage-html') {
    return <InteractiveWebpageHtmlLab />;
  }

  if (simulatorId === 'media-desktop-publishing') {
    return <InteractiveDesktopPublishingLab />;
  }

  if (simulatorId === 'media-photo-editor') {
    return (
      <div className="space-y-5">
        <InteractivePhotoEditorLab />
        <InteractiveBitmapRgbZoomerLab />
      </div>
    );
  }

  if (simulatorId === 'media-vector-canvas') {
    return <InteractiveVectorCanvasLab />;
  }

  if (simulatorId === 'media-3d-cad') {
    return <Interactive3dCadLab />;
  }

  if (unit.yearGroup === 'Year 6') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Layers className="h-4 w-4 text-strand-systems-deep" />
            <span>Interactive 3D CAD Lab: Solid + Hole + Group</span>
          </div>
          <button
            type="button"
            onClick={() => setCarveHole((c) => !c)}
            className="studio-btn-primary py-1.5 px-3 text-xs whitespace-nowrap"
          >
            {carveHole ? 'Ungroup (Inspect Hole)' : 'Group Solid + Hole (Carve!)'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
          <div className="sm:col-span-5 flex justify-center">
            <svg
              viewBox="0 0 180 110"
              className="h-28 w-full max-w-[200px] rounded-xl border border-slate-200 bg-strand-systems-tint/70"
              role="img"
              aria-label="3D CAD Solid and Hole demonstration"
            >
              {/* Workplane floor */}
              <polygon points="15,86 165,86 145,102 35,102" fill="#dbeafe" stroke="#60a5fa" strokeWidth="1" />
              {/* Outer solid block */}
              <rect x="46" y="24" width="88" height="62" rx="6" fill="#4f46e5" stroke="#312e81" strokeWidth="2" />
              {/* Inner hole or carved opening */}
              <rect
                x="62"
                y="20"
                width="56"
                height="54"
                rx="4"
                fill={carveHole ? '#eff6ff' : 'rgba(255,255,255,0.45)'}
                stroke={carveHole ? '#312e81' : '#f59e0b'}
                strokeWidth="2"
                strokeDasharray={carveHole ? undefined : '4 3'}
              />
              <text x="90" y="96" textAnchor="middle" fontSize="8" fill="#1e3a8a" fontFamily="monospace">
                Z = 0mm (Flat Base · 3mm Floor)
              </text>
            </svg>
          </div>
          <div className="sm:col-span-7 text-xs text-slate-700 space-y-1.5 leading-relaxed">
            <p className="font-bold text-slate-900">
              {carveHole
                ? 'Grouped Result: Hollow 3D Pencil Cup with 3mm Solid Floor!'
                : 'Preview State: Solid Cylinder + Inner Hole lifted +3mm off the Workplane'}
            </p>
            <p>
              Orbit all 6 views (Top, Bottom, Front, Back, Left, Right) and press <strong className="font-mono">D</strong> to keep bases grounded flush at <strong className="font-mono">Z = 0mm</strong>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (unit.yearGroup === 'Year 5' || unit.yearGroup === 'Year 4') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Palette className="h-4 w-4 text-strand-systems-deep" />
            <span>Interactive Layering &amp; Composition Inspector</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTopLayer('front')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                topLayer === 'front'
                  ? 'bg-strand-systems text-white'
                  : 'border border-slate-300 bg-white text-slate-700'
              }`}
            >
              <ArrowUp className="h-3 w-3" />
              Bring Star Forward
            </button>
            <button
              type="button"
              onClick={() => setTopLayer('back')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                topLayer === 'back'
                  ? 'bg-strand-systems text-white'
                  : 'border border-slate-300 bg-white text-slate-700'
              }`}
            >
              <ArrowDown className="h-3 w-3" />
              Send Star Backward
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
          <div className="sm:col-span-5 flex justify-center">
            <svg
              viewBox="0 0 180 100"
              className="h-24 w-full max-w-[200px] rounded-xl border border-slate-200 bg-slate-50"
              role="img"
              aria-label="Vector layering demonstration"
            >
              {topLayer === 'back' && (
                <circle cx="95" cy="50" r="28" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
              )}
              <rect x="42" y="24" width="64" height="52" rx="10" fill="#4f46e5" stroke="#312e81" strokeWidth="2" />
              {topLayer === 'front' && (
                <circle cx="95" cy="50" r="28" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
              )}
            </svg>
          </div>
          <div className="sm:col-span-7 text-xs text-slate-700 leading-relaxed">
            <strong className="text-slate-900">
              Current Layer Order:{' '}
              {topLayer === 'front'
                ? 'Amber Circle in Front → Indigo Shield Behind'
                : 'Indigo Shield in Front → Amber Circle Behind'}
            </strong>
            <p className="mt-1">
              Vector shapes stay crisp at 300% zoom and can be reordered, aligned, and grouped cleanly without losing quality.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Year 3 Stop-Frame Animation / Publishing Scrubber
  const positions = [24, 52, 82, 112, 142];
  const xPos = positions[frame - 1];
  const prevX = frame > 1 ? positions[frame - 2] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <Palette className="h-4 w-4 text-strand-systems-deep" />
          <span>Interactive Stop-Frame Onion-Skin Scrubber</span>
        </div>
        <span className="font-mono text-xs font-bold text-strand-systems-deep tabular-nums">
          Frame {frame} / 5
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
        <div className="sm:col-span-6">
          <svg
            viewBox="0 0 180 80"
            className="h-24 w-full rounded-xl border border-slate-200 bg-slate-50"
            role="img"
            aria-label={`Animation frame ${frame} showing onion skinning`}
          >
            <line x1="12" y1="62" x2="168" y2="62" stroke="#cbd5e1" strokeWidth="2" />
            {prevX !== null && (
              <circle cx={prevX} cy="44" r="14" fill="rgba(79,70,229,0.22)" stroke="#6366f1" strokeDasharray="3 2" />
            )}
            <circle cx={xPos} cy="44" r="14" fill="#4f46e5" stroke="#1e1b4b" strokeWidth="2" />
          </svg>
        </div>
        <div className="sm:col-span-6 space-y-2">
          <label htmlFor="y3-frame-slider" className="block text-xs font-semibold text-slate-700">
            Scrub Frames (Notice the faint Onion-Skin ghost!)
          </label>
          <input
            id="y3-frame-slider"
            type="range"
            min={1}
            max={5}
            value={frame}
            onChange={(e) => setFrame(Number(e.target.value))}
            className="w-full accent-strand-systems-deep"
          />
          <p className="text-xs text-slate-600">
            Tiny, consistent movements between frames make your animation glide smoothly.
          </p>
        </div>
      </div>
    </div>
  );
}
