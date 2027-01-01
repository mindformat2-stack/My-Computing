import type { ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';

export type TelemetryTone = 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';

export interface TelemetryItem {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  tone?: TelemetryTone;
  hideBelowSm?: boolean;
}

const TONE_VALUE_CLASS: Record<TelemetryTone, string> = {
  blue: 'text-blue-200',
  emerald: 'text-emerald-200',
  amber: 'text-amber-200',
  rose: 'text-rose-200',
  slate: 'text-slate-100',
};

const TONE_DOT_CLASS: Record<TelemetryTone, string> = {
  blue: 'bg-blue-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  slate: 'bg-slate-400',
};

/**
 * Strictly non-interactive semantic `<dl>` telemetry readout for arcade HUDs.
 * Never wraps values in buttons or pill badges — `pointer-events-none select-none`
 * guarantees pupils never confuse passive stat readouts with clickable controls.
 */
export function GameTelemetryBar({
  items,
  compact = false,
  className = '',
}: {
  items: TelemetryItem[];
  compact?: boolean;
  className?: string;
}) {
  return (
    <dl
      aria-label="Game status"
      className={`pointer-events-none select-none flex flex-wrap items-center divide-x divide-white/15 ${
        compact ? 'gap-y-1' : 'gap-y-1.5'
      } ${className}`}
    >
      {items.map((item) => {
        const tone = item.tone ?? 'slate';
        return (
          <div
            key={item.label}
            className={`${item.hideBelowSm ? 'hidden sm:flex' : 'flex'} items-center gap-1.5 ${
              compact ? 'px-2 first:pl-0 last:pr-0' : 'px-3 first:pl-0 last:pr-0'
            }`}
          >
            {item.icon ? (
              <span className="shrink-0 opacity-90" aria-hidden="true">
                {item.icon}
              </span>
            ) : (
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT_CLASS[tone]}`}
                aria-hidden="true"
              />
            )}
            <dt className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
              {item.label}
            </dt>
            <dd
              className={`font-mono ${
                compact ? 'text-xs' : 'text-sm'
              } font-black tabular-nums ${TONE_VALUE_CLASS[tone]}`}
            >
              {item.value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export interface ScorePopupItem {
  id: number;
  text: string;
  x: number;
  y: number;
  tone?: 'emerald' | 'amber' | 'rose' | 'sky';
}

const POPUP_TONE: Record<NonNullable<ScorePopupItem['tone']>, string> = {
  emerald: 'text-emerald-300 drop-shadow-[0_2px_10px_rgba(16,185,129,0.85)]',
  amber: 'text-amber-300 drop-shadow-[0_2px_10px_rgba(245,158,11,0.85)]',
  rose: 'text-rose-300 drop-shadow-[0_2px_10px_rgba(244,63,94,0.85)]',
  sky: 'text-blue-300 drop-shadow-[0_2px_10px_rgba(56,189,248,0.85)]',
};

/**
 * Floating kinetic score feedback (+25, ×3 STREAK, SHIELD!) rendered inside
 * any relative-positioned arcade stage. Purely decorative and pointer-transparent.
 */
export function FloatingScorePopups({ popups }: { popups: ScorePopupItem[] }) {
  if (popups.length === 0) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none"
    >
      {popups.map((p) => (
        <span
          key={p.id}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          className={`arcade-score-pop absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-mono text-sm sm:text-base font-black tracking-tight ${
            POPUP_TONE[p.tone ?? 'emerald']
          }`}
        >
          {p.text}
        </span>
      ))}
    </div>
  );
}

export interface HowToPlayGuide {
  goal: string;
  controls: string[];
  tip: string;
}

/**
 * Shared arcade overlay card for Start Briefing, How to Play, Pause, and Victory/Game Over states.
 * Uses solid dark surfaces (no backdrop-blur over WebGL canvases) for crisp contrast and GPU speed.
 */
export function GameOverlayCard({
  eyebrow,
  title,
  description,
  icon,
  accent = 'blue',
  stats,
  howToPlay,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  accent?: 'blue' | 'emerald' | 'amber' | 'rose';
  stats?: Array<{ label: string; value: ReactNode; tone?: TelemetryTone }>;
  howToPlay?: HowToPlayGuide;
  children: ReactNode;
}) {
  const borderClass =
    accent === 'emerald'
      ? 'border-emerald-400/50'
      : accent === 'amber'
        ? 'border-amber-400/50'
        : accent === 'rose'
          ? 'border-rose-400/50'
          : 'border-blue-400/50';
  const eyebrowClass =
    accent === 'emerald'
      ? 'text-emerald-300'
      : accent === 'amber'
        ? 'text-amber-300'
        : accent === 'rose'
          ? 'text-rose-300'
          : 'text-blue-300';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/88 p-3 sm:p-5 overflow-y-auto">
      <div
        className={`w-full max-w-lg rounded-3xl border-2 ${borderClass} bg-slate-950/98 p-5 sm:p-6 text-center text-white shadow-2xl space-y-3.5 my-auto`}
      >
        {icon && (
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
            {icon}
          </div>
        )}
        <div className="space-y-1">
          {eyebrow && (
            <p
              className={`font-mono text-xs font-extrabold uppercase tracking-[0.2em] ${eyebrowClass}`}
            >
              {eyebrow}
            </p>
          )}
          <h3 className="font-display text-xl sm:text-2xl font-black text-white">{title}</h3>
          {description && (
            <p className="mx-auto max-w-md text-xs sm:text-sm font-medium text-slate-300 leading-relaxed">
              {description}
            </p>
          )}
        </div>

        {howToPlay && (
          <div className="rounded-2xl border border-white/15 bg-slate-900/95 p-3.5 text-left space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-300 font-mono">
              <HelpCircle className="h-3.5 w-3.5 shrink-0" />
              <span>How to Play</span>
            </div>
            <div className="space-y-1.5 text-xs text-slate-200 leading-snug">
              <p>
                <strong className="text-emerald-300">Goal:</strong> {howToPlay.goal}
              </p>
              <div>
                <strong className="text-blue-300">Controls:</strong>
                <ul className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {howToPlay.controls.map((ctrl, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-white/10 bg-slate-950/80 px-2.5 py-1 font-mono text-xs font-bold text-slate-100"
                    >
                      {ctrl}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-amber-100">
                <strong className="text-amber-300">Pro Tip:</strong> {howToPlay.tip}
              </p>
            </div>
          </div>
        )}

        {stats && stats.length > 0 && (
          <div className="flex justify-center border-y border-white/10 py-2.5">
            <GameTelemetryBar items={stats} />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">{children}</div>
      </div>
    </div>
  );
}
