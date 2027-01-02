import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([type="hidden"]):not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidthClass?: string;
  closeOnBackdrop?: boolean;
  hideCloseButton?: boolean;
  headerAccent?: ReactNode;
  bodyClassName?: string;
}

/**
 * Accessible Daylight Atelier modal dialog primitive.
 * - Renders via React Portal with role="dialog", aria-modal="true", and aria-labelledby.
 * - Traps Tab / Shift+Tab focus cleanly inside the dialog and restores focus only on close.
 * - Keeps onClose in a ref so parent re-renders (e.g. typing in modal inputs) NEVER re-run
 *   focus initialization or dismiss mobile/tablet on-screen keyboards.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
  closeOnBackdrop = true,
  hideCloseButton = false,
  headerAccent,
  bodyClassName = 'p-5 sm:p-6',
}: ModalDialogProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const backdropPointerDownRef = useRef(false);

  onCloseRef.current = onClose;

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      const explicitTarget = panel.querySelector<HTMLElement>('[data-autofocus], [autofocus]');
      if (explicitTarget) {
        explicitTarget.focus({ preventScroll: true });
      } else {
        // Focus dialog container (not the header Close button) so screen readers announce
        // the modal without stealing focus away from inputs or closing mobile keyboards.
        panel.focus({ preventScroll: true });
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

      if (focusables.length === 0) {
        e.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || document.activeElement === panelRef.current) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-start sm:items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (closeOnBackdrop && backdropPointerDownRef.current && e.target === e.currentTarget) {
          onCloseRef.current();
        }
        backdropPointerDownRef.current = false;
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? descId : undefined}
        tabIndex={-1}
        className={`liquid-glass-card relative my-auto w-full ${maxWidthClass} max-h-[90dvh] overflow-y-auto rounded-2xl border border-ink-primary/12 dark:border-slate-700/60 shadow-2xl focus:outline-none`}
      >
        <div className="grid grid-cols-4 h-1 w-full" aria-hidden="true">
          <span className="bg-strand-systems" />
          <span className="bg-strand-media" />
          <span className="bg-strand-programming" />
          <span className="bg-strand-data" />
        </div>
        <div className="relative z-10 flex items-start justify-between gap-3 border-b border-ink-primary/10 dark:border-slate-700/60 px-5 py-4 sm:px-6">
          <div className="min-w-0 flex items-start gap-3">
            {headerAccent}
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-ink-primary leading-snug"
              >
                {title}
              </h2>
              {subtitle && (
                <p id={descId} className="mt-0.5 text-xs sm:text-sm text-ink-secondary">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {!hideCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-ink-primary/12 dark:border-slate-700/70 bg-canvas dark:bg-slate-800/80 text-ink-secondary dark:text-slate-200 transition-colors hover:bg-ink-primary/5 dark:hover:bg-slate-700/80 hover:text-ink-primary dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <div className={`relative z-10 ${bodyClassName}`}>{children}</div>
      </div>
    </div>,
    document.body
  );
}
