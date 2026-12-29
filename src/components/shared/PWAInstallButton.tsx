import { Download, Share, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { ModalDialog } from './ModalDialog';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { canPromptInstall, isIosSafari, isInstalled, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled || (!canPromptInstall && !isIosSafari)) {
    return null;
  }

  const handleClick = () => {
    if (canPromptInstall) {
      void promptInstall();
    } else if (isIosSafari) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-strand-systems/25 bg-white px-3 py-2 text-xs font-bold text-strand-systems shadow-xs transition-colors hover:bg-strand-systems/8 min-h-[40px] ${className}`}
        title="Install MyComputing for fast offline lab access"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'Install' : 'Install App'}</span>
      </button>

      <ModalDialog
        open={showIosGuide}
        onClose={() => setShowIosGuide(false)}
        title="Install MyComputing on iPad or iPhone"
        subtitle="Add to your Home Screen for full-screen classroom access."
        maxWidthClass="max-w-md"
        headerAccent={
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems/10 text-strand-systems">
            <Smartphone className="h-5 w-5" />
          </div>
        }
      >
        <ol className="space-y-3 text-sm text-ink-primary">
          <li className="flex items-start gap-3 rounded-xl border border-ink-primary/10 bg-canvas p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-strand-systems text-xs font-bold text-white tabular-nums">
              1
            </span>
            <span>
              Tap the <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Share</strong> button in Safari&apos;s toolbar.
            </span>
          </li>
          <li className="flex items-start gap-3 rounded-xl border border-ink-primary/10 bg-canvas p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-strand-programming text-xs font-bold text-white tabular-nums">
              2
            </span>
            <span>
              Scroll down and tap <strong>Add to Home Screen</strong>, then confirm <strong>Add</strong>.
            </span>
          </li>
        </ol>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setShowIosGuide(false)}
            className="rounded-xl bg-strand-systems px-4 py-2 text-sm font-bold text-white hover:bg-strand-systems-deep"
          >
            Got it
          </button>
        </div>
      </ModalDialog>
    </>
  );
}
