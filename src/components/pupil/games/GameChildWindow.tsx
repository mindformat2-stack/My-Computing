import { ArrowLeft, Maximize2, Minimize2, Sparkles, Star, Trophy } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { AudioControlPill } from '../../shared/AudioControlPill';
import { ErrorBoundary } from '../../shared/ErrorBoundary';
import { GameTelemetryBar } from './GameTelemetryBar';

export type GameWindowAccent = 'blue' | 'green' | 'yellow' | 'red';

const ACCENT_STYLE: Record<
  GameWindowAccent,
  { border: string; stripe: string; badgeBg: string; dot: string; ring: string }
> = {
  blue: {
    border: 'border-blue-400/45',
    stripe: 'bg-strand-systems',
    badgeBg: 'text-blue-200',
    dot: 'bg-blue-400',
    ring: 'ring-blue-400/25',
  },
  green: {
    border: 'border-emerald-400/45',
    stripe: 'bg-strand-programming',
    badgeBg: 'text-emerald-200',
    dot: 'bg-emerald-400',
    ring: 'ring-emerald-400/25',
  },
  yellow: {
    border: 'border-amber-400/45',
    stripe: 'bg-amber-500',
    badgeBg: 'text-amber-200',
    dot: 'bg-amber-400',
    ring: 'ring-amber-400/25',
  },
  red: {
    border: 'border-red-400/45',
    stripe: 'bg-strand-media',
    badgeBg: 'text-red-200',
    dot: 'bg-red-400',
    ring: 'ring-red-400/25',
  },
};

/**
 * Supreme Liquid Glass Cinema Arcade Stage for all 6 Computing Games.
 * Responsive aspect-ratio framing gives maximum screen space to the interactive
 * playing area on desktop monitors, classroom tablets, and mobile screens.
 */
export function GameChildWindow({
  title,
  subtitle,
  accent,
  gameBestScore,
  mainTotalScore,
  rankLevel,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  accent: GameWindowAccent;
  gameBestScore: number;
  mainTotalScore: number;
  rankLevel: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [isNativeFs, setIsNativeFs] = useState(false);

  const style = ACCENT_STYLE[accent];
  useEscapeKey(true, onClose);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onFsChange = () => {
      setIsNativeFs(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) {
      setIsFullscreen((v) => !v);
      return;
    }
    try {
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} Game Window`}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md ${
        isFullscreen || isNativeFs ? 'p-0' : 'p-2 sm:p-4 lg:p-6'
      }`}
    >
      <div
        ref={containerRef}
        className={`relative flex flex-col overflow-hidden bg-slate-950/95 shadow-2xl ring-1 ${style.ring} transition-all duration-200 ${
          isFullscreen || isNativeFs
            ? 'h-full w-full rounded-none border-0'
            : `h-[95vh] w-full max-w-7xl rounded-3xl border-2 ${style.border}`
        }`}
      >
        {/* Top Accent Rail */}
        <div className={`h-1.5 w-full shrink-0 ${style.stripe}`} />

        {/* Supreme Liquid Glass Cinema Header Bar */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/15 bg-slate-900/85 backdrop-blur-xl px-3 sm:px-5 py-2 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/20 border-b-4 border-b-slate-950 bg-slate-800/95 px-3.5 text-xs sm:text-sm font-extrabold text-white hover:bg-slate-700 active:border-b-0 active:translate-y-[3px] transition-all duration-150 shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Return to Arcade</span>
            </button>

            <div className="hidden sm:flex items-center gap-2.5 min-w-0">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot} shadow-[0_0_10px_currentColor]`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-black text-white truncate">
                    {title}
                  </h2>
                  <span
                    className={`hidden lg:inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-xs font-bold ${style.badgeBg} shrink-0`}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Cinema Stage
                  </span>
                </div>
                {subtitle && (
                  <p className="hidden xl:block text-xs font-medium text-slate-300 truncate max-w-xl">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <GameTelemetryBar
              compact
              items={[
                {
                  label: 'Best',
                  value: gameBestScore,
                  tone: 'amber',
                  icon: <Trophy className="h-3.5 w-3.5 text-amber-300" />,
                },
                {
                  label: 'Total',
                  value: `${mainTotalScore} · Lv${rankLevel}`,
                  tone: 'blue',
                  icon: <Star className="h-3.5 w-3.5 text-blue-300 fill-blue-300" />,
                  hideBelowSm: true,
                },
              ]}
            />

            <div className="flex items-center gap-1.5">
              <AudioControlPill compact />

              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen || isNativeFs ? 'Windowed Cinema Stage' : 'Full Screen Cinema Stage'}
                aria-label={isFullscreen || isNativeFs ? 'Exit Full Screen' : 'Enter Full Screen'}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/20 border-b-4 border-b-slate-950 bg-white/10 px-3 text-xs font-extrabold text-slate-100 hover:bg-white/20 active:border-b-0 active:translate-y-[3px] transition-all duration-150 whitespace-nowrap"
              >
                {isFullscreen || isNativeFs ? (
                  <Minimize2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Maximize2 className="h-4 w-4 shrink-0" />
                )}
                <span className="hidden lg:inline">
                  {isFullscreen || isNativeFs ? 'Window' : 'Full Screen'}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Responsive Cinema Aspect-Ratio Framed Game Stage */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-gradient-to-b from-slate-950 via-slate-900/95 to-slate-950 px-2 sm:px-4 py-2 sm:py-3">
          <div className="mx-auto flex min-h-full w-full max-w-[1560px] flex-col justify-center">
            <div className="w-full rounded-2xl border border-white/10 bg-slate-950/80 shadow-inner lg:aspect-video lg:max-h-[calc(100vh-92px)] flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto">
                <ErrorBoundary>{children}</ErrorBoundary>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
