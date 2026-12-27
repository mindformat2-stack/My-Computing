import type { ReactNode } from 'react';

export type TelemetryTone = 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';

export interface TelemetryItem {
  label: string;
  value: ReactNode;
  tone?: TelemetryTone;
  icon?: ReactNode;
  hideBelowSm?: boolean;
}

const TONE_VALUE_CLASS: Record<TelemetryTone, string> = {
  emerald: 'text-emerald-300',
  blue: 'text-sky-300',
  amber: 'text-amber-300',
  rose: 'text-rose-300',
  slate: 'text-slate-100',
};

const TONE_DOT_CLASS: Record<TelemetryTone, string> = {
  emerald: 'bg-emerald-400',
  blue: 'bg-sky-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  slate: 'bg-slate-400',
};

interface GameTelemetryBarProps {
  items: TelemetryItem[];
  compact?: boolean;
  className?: string;
}

/**
 * Strictly non-interactive telemetry readout using semantic <dl>/<dt>/<dd>.
 * Never uses <button> wrappers or pill/bevel button chrome so pupils never
 * mistake live readouts for clickable controls.
 */
export function GameTelemetryBar({
  items,
  compact = false,
  className = '',
}: GameTelemetryBarProps) {
  return (
    <dl
      aria-label="Game telemetry"
      className={`pointer-events-none select-none flex flex-wrap items-center divide-x divide-white/12 ${
        compact ? 'gap-y-1' : 'gap-y-1.5'
      } ${className}`}
    >
      {items.map((item) => {
        const tone = item.tone ?? 'slate';
        return (
          <div
            key={item.label}
            className={`${item.hideBelowSm ? 'hidden sm:flex' : 'flex'} items-center gap-2 ${
              compact ? 'px-2.5 first:pl-0 last:pr-0' : 'px-3 first:pl-0 last:pr-0'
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
            <div className="flex flex-col leading-none">
              <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
                {item.label}
              </dt>
              <dd
                className={`mt-0.5 font-mono font-black tabular-nums ${
                  compact ? 'text-xs' : 'text-sm'
                } ${TONE_VALUE_CLASS[tone]}`}
              >
                {item.value}
              </dd>
            </div>
          </div>
        );
      })}
    </dl>
  );
}

export interface ScorePopupItem {
  id: number;
  text: string;
  x?: number; // percentage 0..100
  y?: number; // percentage 0..100
  tone?: 'emerald' | 'amber' | 'rose' | 'blue';
}

const POPUP_TONE_CLASS: Record<NonNullable<ScorePopupItem['tone']>, string> = {
  emerald: 'text-emerald-300 drop-shadow-[0_2px_10px_rgba(52,211,153,0.85)]',
  amber: 'text-amber-300 drop-shadow-[0_2px_10px_rgba(251,191,36,0.85)]',
  rose: 'text-rose-300 drop-shadow-[0_2px_10px_rgba(251,113,133,0.85)]',
  blue: 'text-sky-300 drop-shadow-[0_2px_10px_rgba(56,189,248,0.85)]',
};

export function FloatingScorePopups({ popups }: { popups: ScorePopupItem[] }) {
  if (popups.length === 0) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-40 overflow-hidden"
    >
      {popups.map((p) => (
        <span
          key={p.id}
          style={{
            left: `${p.x ?? 50}%`,
            top: `${p.y ?? 35}%`,
          }}
          className={`arcade-score-pop absolute -translate-x-1/2 -translate-y-1/2 font-mono text-sm sm:text-base font-black tracking-tight whitespace-nowrap ${
            POPUP_TONE_CLASS[p.tone ?? 'emerald']
          }`}
        >
          {p.text}
        </span>
      ))}
    </div>
  );
}

interface GameOverlayCardProps {
  eyebrow: string;
  title: string;
  description: string;
  accent?: 'emerald' | 'blue' | 'amber' | 'rose';
  icon?: ReactNode;
  stats?: TelemetryItem[];
  children: ReactNode;
}

const OVERLAY_BORDER_CLASS: Record<NonNullable<GameOverlayCardProps['accent']>, string> = {
  emerald: 'border-emerald-400/70',
  blue: 'border-sky-400/70',
  amber: 'border-amber-400/70',
  rose: 'border-rose-400/75',
};

const OVERLAY_EYEBROW_CLASS: Record<NonNullable<GameOverlayCardProps['accent']>, string> = {
  emerald: 'text-emerald-300',
  blue: 'text-sky-300',
  amber: 'text-amber-300',
  rose: 'text-rose-300',
};

export function GameOverlayCard({
  eyebrow,
  title,
  description,
  accent = 'emerald',
  icon,
  stats,
  children,
}: GameOverlayCardProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060B18]/82 p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-md rounded-3xl border-2 ${OVERLAY_BORDER_CLASS[accent]} bg-[#0B1328]/96 p-5 sm:p-6 text-center space-y-4 shadow-[0_24px_60px_rgba(2,6,23,0.85)]`}
      >
        {icon && (
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
            {icon}
          </div>
        )}
        <div className="space-y-1">
          <p
            className={`font-mono text-xs font-black uppercase tracking-widest ${OVERLAY_EYEBROW_CLASS[accent]}`}
          >
            {eyebrow}
          </p>
          <h3 className="font-display text-2xl font-black text-white">{title}</h3>
        </div>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-300">{description}</p>
        {stats && stats.length > 0 && (
          <div className="flex justify-center rounded-2xl border border-white/10 bg-[#060B18]/80 px-4 py-3">
            <GameTelemetryBar items={stats} compact />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">{children}</div>
      </div>
    </div>
  );
}
