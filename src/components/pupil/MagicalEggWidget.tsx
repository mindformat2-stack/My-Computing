import { CheckCircle2, Coins, Gamepad2, Gem, Sparkles, Star, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, MagicalBird, Student, Unit } from '../../types/afl';
import { RARITY_CINEMATIC } from '../../utils/aaaGameAssets';
import {
  buildCurriculumQuestionsForLesson,
  EGG_STAGE_META,
  pickNextUnseenQuestion,
  type QuickCurriculumQuestion,
} from '../../utils/magicalBirds';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { getYearTheme } from '../../utils/yearTheme';
import { CinematicHatchModal } from './CinematicHatchModal';
import { CinematicVfxCanvas } from './CinematicVfxCanvas';
import { MagicalEggSvg, ProceduralBirdSvg } from './ProceduralBirdSvg';

interface MagicalEggWidgetProps {
  student: Student;
  activeLesson: Lesson | null;
  activeUnit: Unit | null;
  onOpenAviary: () => void;
  onOpenGames: () => void;
}

export function MagicalEggWidget({
  student,
  activeLesson,
  activeUnit,
  onOpenAviary,
  onOpenGames,
}: MagicalEggWidgetProps) {
  const db = useAfLDatabase();
  const controls = useMemo(
    () => dataService.getEffectiveControlsForClass(student.className),
    [db.settings.schedule.teacherControls, student.className]
  );
  const gamification = useMemo(
    () => dataService.getPupilGamification(student.code),
    [db.settings.schedule.pupilGamification, student.code]
  );
  const scarcityStatus = useMemo(
    () =>
      dataService.getUnitBirdScarcityStatus(
        activeUnit?.id || 'ks2_unit',
        student.className,
        student.code
      ),
    [
      db.settings.schedule.unitBirdScarcity,
      db.gameScores,
      activeUnit?.id,
      student.className,
      student.code,
    ]
  );
  const yearTheme = getYearTheme(student.yearGroup);
  const stageMeta = EGG_STAGE_META[gamification.eggStage];

  const equippedBird = useMemo(
    () =>
      gamification.hatchedBirds.find((b) => b.id === gamification.equippedBirdId) ??
      gamification.hatchedBirds[0] ??
      null,
    [gamification.hatchedBirds, gamification.equippedBirdId]
  );

  const unitLessons = useMemo(
    () => (activeUnit ? db.lessons.filter((l) => l.unitId === activeUnit.id) : []),
    [db.lessons, activeUnit]
  );

  const questions = useMemo(
    () => buildCurriculumQuestionsForLesson(activeLesson, activeUnit, unitLessons),
    [activeLesson, activeUnit, unitLessons]
  );

  const [questionOpen, setQuestionOpen] = useState(false);
  const [currentQ, setCurrentQ] = useState<QuickCurriculumQuestion>(
    () =>
      pickNextUnseenQuestion(
        questions,
        gamification.seenQuestionIds ?? [],
        gamification.abilityTier ?? 'core'
      ).question
  );
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [wobbleNonce, setWobbleNonce] = useState(0);
  const [sparkBurstNonce, setSparkBurstNonce] = useState(0);
  const [floatingReward, setFloatingReward] = useState<{ id: number; text: string } | null>(null);
  const [birdCelebrating, setBirdCelebrating] = useState(false);
  const [cinematicHatchBird, setCinematicHatchBird] = useState<MagicalBird | null>(null);

  // Keep the egg question aligned with the pupil's currently selected lesson
  useEffect(() => {
    const latest = dataService.getPupilGamification(student.code);
    setCurrentQ(
      pickNextUnseenQuestion(
        questions,
        latest.seenQuestionIds ?? [],
        latest.abilityTier ?? 'core'
      ).question
    );
    setSelectedOption(null);
    setFeedback(null);
  }, [activeLesson?.id, student.code, questions]);

  const triggerFloatingReward = (text: string) => {
    const id = Date.now();
    setFloatingReward({ id, text });
    window.setTimeout(() => {
      setFloatingReward((prev) => (prev?.id === id ? null : prev));
    }, 1250);
  };

  const handleAnswerOption = (idx: number) => {
    if (selectedOption !== null || !currentQ) return;
    setSelectedOption(idx);
    if (idx === currentQ.correctIndex) {
      const res = dataService.recordGamifiedCorrectAnswer(student.code, {
        crackEgg: true,
        questionId: currentQ.id,
        difficulty: currentQ.difficulty,
        label: 'Egg Chamber Question Mastery',
      });
      setWobbleNonce((n) => n + 1);
      setSparkBurstNonce((n) => n + 1);
      setBirdCelebrating(true);
      window.setTimeout(() => setBirdCelebrating(false), 1400);
      magicSoundFx.playSuccess();
      const rewardLabel =
        res.gemsAwarded > 0
          ? `+${res.coinsAwarded} Coins · +${res.gemsAwarded} Gem!`
          : `+${res.coinsAwarded} Coins!`;
      triggerFloatingReward(rewardLabel);
      setFeedback({
        ok: true,
        text: `Brilliant! ${currentQ.explanation}`,
      });
    } else {
      dataService.recordGamifiedWrongAnswer(student.code, currentQ.id);
      magicSoundFx.playTryAgain();
      setFeedback({
        ok: false,
        text: `Good try! ${currentQ.explanation}`,
      });
    }
  };

  const handleNextQuestion = () => {
    const latest = dataService.getPupilGamification(student.code);
    const next = pickNextUnseenQuestion(
      questions,
      latest.seenQuestionIds ?? [],
      latest.abilityTier ?? 'core',
      currentQ.id
    );
    setCurrentQ(next.question);
    setSelectedOption(null);
    setFeedback(null);
  };

  const handleHatch = () => {
    if (gamification.eggStage < 4 || !controls.allowMagicalEgg) return;
    const hatched = dataService.hatchMagicalEgg(student.code, {
      unitId: activeUnit?.id,
    });
    if (hatched) {
      setCinematicHatchBird(hatched);
      setQuestionOpen(false);
    }
  };

  const handleForgeFragmentEgg = () => {
    if (gamification.eggFragments < 3 || !controls.allowMagicalEgg) return;
    const hatched = dataService.hatchMagicalEgg(student.code, {
      fromFragments: true,
      boostRare: true,
      unitId: activeUnit?.id,
    });
    if (hatched) {
      setCinematicHatchBird(hatched);
    }
  };

  const stageVfxColors =
    gamification.eggStage === 4
      ? ['#FACC15', '#FEF08A', '#38BDF8', '#FFFFFF']
      : gamification.eggStage >= 2
        ? ['#38BDF8', '#60A5FA', '#FBBF24']
        : ['#60A5FA', '#A5B4FC', '#FDE68A'];

  return (
    <>
      <section className={`${yearTheme.houseBorderPrimary} relative overflow-hidden p-5 sm:p-6 no-print`}>
        {/* Top Row: Year-Group Club Identity + Large Crystal-Clear Wallet Counters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111827]/12 pb-4">
          <div className="space-y-0.5 min-w-0">
            <p className="font-mono text-xs font-bold text-[#475467]">
              {student.yearGroup} · {yearTheme.clubName}
              {gamification.streak >= 2 ? ` · ${gamification.streak} Streak` : ''}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#111827]">
              {yearTheme.tagline}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 tabular-nums">
            <div className="flex items-center gap-2 rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-amber-50 to-amber-100/90 px-4 py-2 shadow-xs">
              <Coins className="h-5 w-5 text-amber-600 shrink-0" />
              <div>
                <div className="font-mono text-lg font-extrabold leading-none text-amber-950">
                  {gamification.coins}
                </div>
                <div className="text-[10px] font-bold text-amber-800">Coins</div>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border-2 border-blue-400 bg-gradient-to-b from-[#EEF3FF] to-[#DCE6FF]/90 px-4 py-2 shadow-xs">
              <Gem className="h-5 w-5 text-[#2554D4] shrink-0" />
              <div>
                <div className="font-mono text-lg font-extrabold leading-none text-[#1A3DA0]">
                  {gamification.gems}
                </div>
                <div className="text-[10px] font-bold text-[#1A3DA0]">Gems</div>
              </div>
            </div>
          </div>
        </div>

        {/* AAA 3D Incubation Chamber Stage */}
        <div className="aaa-stage-chamber relative mt-5 overflow-hidden rounded-2xl border-2 border-blue-400/35 p-5 sm:p-6 text-white">
          <CinematicVfxCanvas
            mode={sparkBurstNonce > 0 ? 'crack' : 'ambient'}
            colors={stageVfxColors}
            burstNonce={sparkBurstNonce}
          />

          <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-[auto_1fr_auto] lg:items-center">
            {/* 3D Interactive Magical Egg */}
            <div className="relative flex flex-col items-center justify-center">
              {floatingReward && (
                <div
                  key={floatingReward.id}
                  className="pointer-events-none absolute -top-4 z-30 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3.5 py-1.5 font-mono text-sm font-extrabold text-slate-950 shadow-xl animate-coin-float whitespace-nowrap"
                >
                  {floatingReward.text}
                </div>
              )}

              <button
                type="button"
                disabled={!controls.allowMagicalEgg}
                onClick={() => {
                  if (!controls.allowMagicalEgg) return;
                  if (gamification.eggStage === 4) {
                    handleHatch();
                  } else {
                    setQuestionOpen(true);
                  }
                }}
                className="group relative flex items-center justify-center rounded-full p-1 transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                title={
                  !controls.allowMagicalEgg
                    ? 'Egg hatching is paused by your teacher for now'
                    : gamification.eggStage === 4
                      ? 'Tap to hatch your Magical Egg!'
                      : 'Tap to answer a question and crack your Magical Egg'
                }
              >
                <MagicalEggSvg
                  stage={gamification.eggStage}
                  wobbleNonce={wobbleNonce}
                  size={156}
                />
              </button>

              <p className="mt-2 font-mono text-xs font-extrabold text-amber-200">
                {stageMeta.title}
              </p>
            </div>

            {/* Center Progress Meter & 3 Oversized 3D-Beveled Primary Actions */}
            <div className="space-y-4">
              <div>
                <p className="text-sm sm:text-base font-semibold text-slate-100">
                  {stageMeta.subtitle}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  {[0, 1, 2, 3].map((step) => {
                    const filled = gamification.eggStage > step;
                    return (
                      <div
                        key={step}
                        className={`h-4 flex-1 rounded-full border transition-all duration-300 ${
                          filled
                            ? 'border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 shadow-[0_0_14px_rgba(250,204,21,0.75)]'
                            : 'border-white/20 bg-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-slate-300 tabular-nums">
                  <span>{gamification.eggStage} / 4 Cracks</span>
                  <span>
                    {gamification.eggFragments} Egg Pieces
                    {gamification.eggFragments >= 3 ? ' · Bonus Ready!' : ''}
                  </span>
                </div>
              </div>

              {/* Unit Rare Bird Golden Spark Status */}
              {scarcityStatus.pupilSpark ? (
                <div className="rounded-xl border border-amber-300/70 bg-amber-400/20 px-3.5 py-2 text-xs font-extrabold text-amber-100">
                  ✨ Lucky You! You have a{' '}
                  {scarcityStatus.pupilSpark === 'legendary' ? 'Legendary' : 'Super Rare'} Golden
                  Spark for this unit — your next hatch has a special chance to be super rare!
                </div>
              ) : (
                <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-[11px] font-semibold text-slate-200">
                  Super Rare ({scarcityStatus.superRareRemaining} left) &amp; Legendary (
                  {scarcityStatus.legendaryRemaining} left) birds are extra special in Class{' '}
                  {student.className} this unit! Keep finishing lessons or watch for a Golden Spark.
                </div>
              )}

              {/* Primary action buttons */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {!controls.allowMagicalEgg ? (
                  <div className="sm:col-span-3 rounded-xl border border-amber-300/40 bg-amber-500/20 px-4 py-2.5 text-center text-xs font-bold text-amber-100">
                    Your teacher has paused egg hatching for now.
                  </div>
                ) : (
                  <>
                    {gamification.eggStage === 4 ? (
                      <button
                        type="button"
                        onClick={handleHatch}
                        className="aaa-bevel-btn aaa-btn-gold px-4 py-3 text-sm sm:col-span-1"
                      >
                        <Sparkles className="h-4 w-4 shrink-0" />
                        <span>Hatch Egg!</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setQuestionOpen((prev) => !prev);
                          setSelectedOption(null);
                          setFeedback(null);
                        }}
                        className="aaa-bevel-btn aaa-btn-blue px-4 py-3 text-sm"
                      >
                        <Sparkles className="h-4 w-4 shrink-0" />
                        <span>{questionOpen ? 'Hide Question' : 'Crack Egg (+10)'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onOpenGames}
                      className="aaa-bevel-btn aaa-btn-green px-4 py-3 text-sm"
                    >
                      <Gamepad2 className="h-4 w-4 shrink-0" />
                      <span>Play Game Hub</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenAviary}
                      className="aaa-bevel-btn aaa-btn-red px-4 py-3 text-sm"
                    >
                      <Star className="h-4 w-4 shrink-0" />
                      <span>Aviary ({gamification.hatchedBirds.length})</span>
                    </button>
                  </>
                )}
              </div>

              {controls.allowMagicalEgg && gamification.eggFragments >= 3 && (
                <button
                  type="button"
                  onClick={handleForgeFragmentEgg}
                  className="aaa-bevel-btn aaa-btn-gold w-full px-4 py-2.5 text-xs sm:text-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  Combine 3 Egg Pieces to Hatch a Bonus Magical Bird!
                </button>
              )}
            </div>

            {/* Right: Equipped 3D Companion Bird Showcase */}
            <div className="flex flex-row items-center gap-3 rounded-2xl border border-white/15 bg-white/8 p-3.5 backdrop-blur-md lg:flex-col lg:text-center">
              {equippedBird ? (
                <>
                  <ProceduralBirdSvg
                    bird={equippedBird}
                    size={104}
                    celebrate={birdCelebrating}
                    interactive3d
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Active Companion
                    </div>
                    <div className="truncate font-display text-sm font-extrabold text-white">
                      {equippedBird.name}
                    </div>
                    <div
                      className="text-xs font-bold"
                      style={{ color: RARITY_CINEMATIC[equippedBird.rarity].primaryHex }}
                    >
                      {RARITY_CINEMATIC[equippedBird.rarity].label}
                    </div>
                  </div>
                </>
              ) : (
                <div className="max-w-[145px] text-center space-y-1.5 py-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/40 bg-amber-400/15 text-amber-300">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <div className="text-xs font-extrabold text-white">Companion Perch</div>
                  <p className="text-[11px] text-slate-300">
                    Crack your egg to hatch your very first magical bird companion!
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Inline Quick Curriculum Question Drawer to Crack the Egg */}
        {questionOpen && currentQ && (
          <div className="mt-5 rounded-2xl border-[3px] border-[var(--house-blue)] bg-white p-4 sm:p-5 space-y-4 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#2554D4]">
                {currentQ.topicTag} · Correct answer cracks your egg + earns 10 Coins!
              </div>
              <button
                type="button"
                onClick={() => setQuestionOpen(false)}
                aria-label="Close question"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#111827]">
              {currentQ.prompt}
            </h3>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {currentQ.options.map((opt, idx) => {
                const isChosen = selectedOption === idx;
                const isCorrect = idx === currentQ.correctIndex;
                let btnClass =
                  'border-slate-300 bg-[#F7F6F2] text-[#111827] hover:border-[#2554D4] hover:bg-blue-50';
                if (selectedOption !== null) {
                  if (isCorrect) {
                    btnClass = 'border-emerald-600 bg-emerald-600 text-white shadow-sm';
                  } else if (isChosen) {
                    btnClass = 'border-[#E04E32] bg-[#E04E32] text-white';
                  } else {
                    btnClass = 'border-slate-200 bg-slate-50 text-slate-400';
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={selectedOption !== null}
                    onClick={() => handleAnswerOption(idx)}
                    className={`tap-bouncy flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-bold ${btnClass}`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/10 font-mono text-xs font-extrabold">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="leading-snug">{opt}</span>
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-sm font-semibold ${
                  feedback.ok
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{feedback.text}</span>
                </div>
                {gamification.eggStage === 4 ? (
                  <button
                    type="button"
                    onClick={handleHatch}
                    className="aaa-bevel-btn aaa-btn-gold px-4 py-2 text-xs"
                  >
                    <Sparkles className="h-4 w-4" />
                    Hatch Egg Now!
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="aaa-bevel-btn aaa-btn-blue px-4 py-2 text-xs"
                  >
                    Next Question
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Full-Screen AAA Cinematic Hatch Sequence */}
      <CinematicHatchModal
        bird={cinematicHatchBird}
        onClose={() => setCinematicHatchBird(null)}
        onEquipCompanion={(birdId) => dataService.equipCompanionBird(student.code, birdId)}
      />
    </>
  );
}
