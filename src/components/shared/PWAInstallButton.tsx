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
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#2554D4]/25 bg-white px-3 py-2 text-xs font-bold text-[#2554D4] shadow-xs transition-colors hover:bg-[#2554D4]/8 min-h-[40px] ${className}`}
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
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2554D4]/10 text-[#2554D4]">
            <Smartphone className="h-5 w-5" />
          </div>
        }
      >
        <ol className="space-y-3 text-sm text-[#111827]">
          <li className="flex items-start gap-3 rounded-xl border border-[#111827]/10 bg-[#F7F6F2] p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#2554D4] text-xs font-bold text-white tabular-nums">
              1
            </span>
            <span>
              Tap the <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Share</strong> button in Safari&apos;s toolbar.
            </span>
          </li>
          <li className="flex items-start gap-3 rounded-xl border border-[#111827]/10 bg-[#F7F6F2] p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0F8B6D] text-xs font-bold text-white tabular-nums">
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
            className="rounded-xl bg-[#2554D4] px-4 py-2 text-sm font-bold text-white hover:bg-[#1D44B2]"
          >
            Got it
          </button>
        </div>
      </ModalDialog>
    </>
  );
}
