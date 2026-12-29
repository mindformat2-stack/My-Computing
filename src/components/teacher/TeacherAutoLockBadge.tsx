import { Clock } from 'lucide-react';
import { useInactivityTimer } from '../../hooks/useInactivityTimer';

interface TeacherAutoLockBadgeProps {
  minutes: 5 | 10 | 15;
  onExpire: () => void;
}

/**
 * Visible Teacher Inactivity Auto-Lock countdown badge powered by useInactivityTimer.
 */
export function TeacherAutoLockBadge({ minutes, onExpire }: TeacherAutoLockBadgeProps) {
  const { formatted, isUrgent } = useInactivityTimer({
    durationSeconds: minutes * 60,
    onExpire,
  });

  return (
    <span
      className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
        isUrgent
          ? 'border-red-300 bg-strand-media-tint text-strand-media-deep'
          : 'border-slate-200 bg-canvas text-slate-600'
      }`}
      title={`Teacher session auto-locks after ${minutes} minutes of inactivity (configurable in Settings)`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden xl:inline">Lock</span>
      <span>{formatted}</span>
    </span>
  );
}
