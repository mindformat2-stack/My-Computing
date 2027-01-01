import { CheckCircle2, Clock, Pause, Play, RotateCcw, Sparkles, Volume2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { playAiStudioVoice } from '../../services/geminiClient';
import { speakBritishText } from '../../utils/aflHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  type PhysicalSafetyTip,
  WELLNESS_BONUS_XP,
  WELLNESS_BREAK_SECONDS,
  toRigCharacterId,
} from '../../utils/physicalSafety';
import { AnimatedPlatformCharacter } from './AnimatedPlatformCharacter';
import eyeRuleWindowRealImg from '../../assets/images/eye_rule_window_real_1798755089233.jpg';
import posture90RealImg from '../../assets/images/posture_90_real_1798755088711.jpg';
import screenDistanceGlareRealImg from '../../assets/images/screen_distance_glare_real_1798755091762.jpg';
import wristStretchRealImg from '../../assets/images/wrist_stretch_real_1798755089264.jpg';

interface WellnessBreakCardProps {
  open: boolean;
  tip: PhysicalSafetyTip;
  teacherTriggered?: boolean;
  reducedMotion?: boolean;
  onComplete: (tip: PhysicalSafetyTip) => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

const SAFETY_REAL_PHOTOS: Record<
  PhysicalSafetyTip['illustrationKind'],
  { src: string; alt: string; caption: string; badgeClass: string }
> = {
  'eye-window': {
    src: eyeRuleWindowRealImg,
    alt: 'Real primary school ICT lab beside a bright window overlooking distant green trees for the 20-20-20 Eye Rule',
    caption: 'Look 20 ft out the window',
    badgeClass: 'bg-blue-900/90 text-white',
  },
  'posture-90': {
    src: posture90RealImg,
    alt: 'Student sitting with 90-90-90 ergonomic posture at a real desktop PC workstation',
    caption: '90°-90°-90° posture',
    badgeClass: 'bg-emerald-800/90 text-white',
  },
  'wrist-shoulder': {
    src: wristStretchRealImg,
    alt: 'Primary school student gently shaking out relaxed hands and rolling shoulders beside a real school monitor',
    caption: 'Roll 3× · Shake hands',
    badgeClass: 'bg-emerald-800/90 text-white',
  },
  'distance-glare': {
    src: screenDistanceGlareRealImg,
    alt: 'Tidy school computer workstation angled away from overhead glare at comfortable arm’s-length distance',
    caption: 'Arm’s length · No glare',
    badgeClass: 'bg-amber-400/95 text-slate-950',
  },
};

function SafetyIllustration({ kind }: { kind: PhysicalSafetyTip['illustrationKind'] }) {
  const photo = SAFETY_REAL_PHOTOS[kind];
  return (
    <figure className="relative overflow-hidden rounded-2xl border border-slate-300/80 dark:border-slate-600 bg-slate-100 dark:bg-slate-900 aspect-[4/3] w-full shadow-xs">
      <img
        src={photo.src}
        alt={photo.alt}
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-center"
      />
      <figcaption
        className={`absolute inset-x-1.5 bottom-1.5 rounded-lg px-2 py-1 text-center text-xs font-extrabold tracking-tight shadow-xs ${photo.badgeClass}`}
      >
        {photo.caption}
      </figcaption>
    </figure>
  );
}

export function WellnessBreakCard({
  open,
  tip,
  teacherTriggered = false,
  reducedMotion = false,
  onComplete,
  onSnooze,
  onDismiss,
}: WellnessBreakCardProps) {
  const [secondsLeft, setSecondsLeft] = useState(WELLNESS_BREAK_SECONDS);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const osPrefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effectiveReducedMotion = Boolean(reducedMotion || osPrefersReducedMotion);

  useEffect(() => {
    if (!open) return;
    setSecondsLeft(WELLNESS_BREAK_SECONDS);
    setCompleted(false);
    setRunning(teacherTriggered);
    if (teacherTriggered && !magicSoundFx.isMuted()) {
      magicSoundFx.playHintShimmer();
    }
  }, [open, tip.id, teacherTriggered]);

  useEffect(() => {
    if (!open || !running || completed) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setRunning(false);
          setCompleted(true);
          if (!magicSoundFx.isMuted()) {
            magicSoundFx.playSuccess();
          }
          onComplete(tip);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, running, completed, tip.id]);

  if (!open) return null;

  const progress = (WELLNESS_BREAK_SECONDS - secondsLeft) / WELLNESS_BREAK_SECONDS;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const handleReadAloud = () => {
    if (magicSoundFx.isMuted()) return;
    const spoken = `${tip.mascotName} says: ${tip.categoryLabel}. ${tip.tipText} ${tip.actionStep}`;
    void playAiStudioVoice({
      text: spoken,
      voice: 'Zephyr',
      language: 'en-GB',
      style: 'Calm, gentle, reassuring British primary school teacher guiding a quick wellness stretch break',
    }).catch(() => {
      speakBritishText(spoken);
    });
  };

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label="Healthy Screen Habits Wellness Break"
      className={`no-print fixed right-3 left-3 sm:left-auto sm:right-5 top-20 z-[70] sm:w-[420px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 text-slate-900 dark:text-slate-100 shadow-lg backdrop-blur-md ${
        effectiveReducedMotion ? '' : 'transition-all duration-200'
      }`}
    >
      {/* Top header row */}
      <div className="mb-3 flex items-start justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-900 text-amber-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-blue-900 dark:text-amber-300 truncate">
              {teacherTriggered ? 'Live class stretch · 20s' : '20-minute wellness break'}
            </p>
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white leading-tight truncate">
              {tip.categoryLabel}
            </h3>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close wellness break card"
          className="min-h-[44px] min-w-[44px] -mt-1 -mr-1 inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Mascot + Tip */}
      <div className="flex items-center gap-3 py-1">
        <div className="h-14 w-14 shrink-0 rounded-full bg-slate-50 dark:bg-slate-800 ring-1 ring-amber-400/60 flex items-center justify-center overflow-hidden">
          <AnimatedPlatformCharacter
            character={toRigCharacterId(tip.mascotId)}
            action={running ? 'dance' : 'wave'}
            size={52}
            reducedMotion={effectiveReducedMotion}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-xs font-semibold text-blue-900 dark:text-amber-300">
            {tip.mascotName} · {tip.mascotRole}
          </p>
          <p className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">
            {tip.tipText}
          </p>
        </div>
      </div>

      {/* Illustration + 20s Visual Countdown Ring */}
      <div className="mt-4 grid grid-cols-12 gap-3 items-center">
        <div className="col-span-7">
          <SafetyIllustration kind={tip.illustrationKind} />
        </div>
        <div className="col-span-5 flex flex-col items-center justify-center py-2">
          <svg viewBox="0 0 96 96" className="h-24 w-24" role="img" aria-label={`${secondsLeft} seconds remaining`}>
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke="rgba(148,163,184,0.28)"
              strokeWidth="8"
            />
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke={completed ? '#10b981' : '#1d4ed8'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 48 48)"
              style={{
                transition: effectiveReducedMotion ? 'none' : 'stroke-dashoffset 0.35s linear',
              }}
            />
            <text
              x="48"
              y="54"
              textAnchor="middle"
              className="fill-slate-950 dark:fill-white font-display font-black"
              fontSize="24"
            >
              {completed ? '✓' : `${secondsLeft}s`}
            </text>
          </svg>
          <span className="mt-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 text-center">
            {completed ? `+${WELLNESS_BONUS_XP} XP Earned!` : running ? 'Keep breathing…' : 'Ready when you are'}
          </span>
        </div>
      </div>

      <p className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
        <strong className="font-semibold text-slate-950 dark:text-white">Step:</strong> {tip.actionStep}
      </p>

      {/* Symmetric 44px Controls */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {!completed ? (
          <button
            type="button"
            onClick={() => {
              if (!magicSoundFx.isMuted()) magicSoundFx.playTap();
              setRunning((r) => !r);
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-3 text-xs sm:text-sm font-bold text-white hover:bg-blue-800 transition-colors"
          >
            {running ? <Pause className="h-4 w-4 shrink-0" /> : <Play className="h-4 w-4 shrink-0" />}
            <span>{running ? 'Pause' : secondsLeft < WELLNESS_BREAK_SECONDS ? 'Resume' : 'Start 20s Break'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs sm:text-sm font-bold text-white hover:bg-emerald-800 transition-colors"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Back to Coding!</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleReadAloud}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-300 transition-colors"
        >
          <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Read to Me</span>
        </button>

        {!completed && (
          <>
            <button
              type="button"
              onClick={onSnooze}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition-colors"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Remind in 2 mins</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(WELLNESS_BREAK_SECONDS);
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Reset Timer</span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
