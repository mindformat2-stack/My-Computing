import { Volume2, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { speakBritishText, stopSpeech } from '../../utils/aflHelpers';

interface SpeechButtonProps {
  text: string;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function SpeechButton({ text, label = 'Read aloud', size = 'sm', className = '' }: SpeechButtonProps) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (speaking) stopSpeech();
    };
  }, [speaking]);

  const handleToggle = () => {
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const ok = speakBritishText(text, () => setSpeaking(false));
    if (!ok) setSpeaking(false);
  };

  const dimension = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={speaking ? 'Stop reading' : label}
      aria-label={speaking ? 'Stop reading' : label}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border-2 shadow-2xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A3DA0] ${dimension} ${
        speaking
          ? 'border-[#1A3DA0] bg-[#2554D4] text-white'
          : 'border-slate-400 bg-slate-100 text-slate-800 hover:border-[#1A3DA0] hover:bg-[#EEF3FF] hover:text-[#1A3DA0]'
      } ${className}`}
    >
      {speaking ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-4 w-4" />}
    </button>
  );
}
