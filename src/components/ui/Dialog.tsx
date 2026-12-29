import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-xl',
  xl: 'max-w-2xl',
  '2xl': 'max-w-4xl',
};

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  ariaLabel?: string;
  size?: DialogSize;
  headerClassName?: string;
  bodyClassName?: string;
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * High-level accessible modal dialog primitive for MyComputing.
 * Automatically handles ARIA dialog semantics, Escape key dismissal,
 * backdrop click dismissal, body scroll lock, and sticky header/footer framing.
 */
export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  ariaLabel,
  size = 'lg',
  headerClassName = 'bg-white',
  bodyClassName = 'px-4 sm:px-6 py-4 space-y-5',
  footer,
  children,
}: DialogProps) {
  useLockBodyScroll(open);
  useEscapeKey(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
    >
      <div
        className={`studio-card flex max-h-[92dvh] w-full ${SIZE_CLASSES[size]} flex-col overflow-hidden`}
        role="presentation" onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-3.5 ${headerClassName}`}
        >
          <div className="min-w-0">
            {subtitle && (
              <p className="text-xs font-bold text-slate-500 truncate">{subtitle}</p>
            )}
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="studio-btn-secondary p-1.5 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${bodyClassName}`}>
          {children}
        </div>

        {footer && (
          <div className="shrink-0 flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 sm:px-6 py-3 no-print">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
