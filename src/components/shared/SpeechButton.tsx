import { Volume2, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { speakBritishText, stopSpeech } from '../../utils/aflHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface SpeechButtonProps {
  text: string;
  label?: string;
  size?: 'sm' | 'md';
  lang?: string;
  className?: string;
}

export function SpeechButton({
  text,
  label = 'Read aloud',
  size = 'sm',
  lang = 'en-GB',
  className = '',
}: SpeechButtonProps) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (speaking) stopSpeech();
    };
  }, [speaking]);

  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      if (magicSoundFx.isMuted()) {
        setSpeaking(false);
      }
    });
  }, []);

  const handleToggle = () => {
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    if (magicSoundFx.isMuted()) return;
    setSpeaking(true);
    if (lang && lang !== 'en-GB' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang;
        utter.rate = 0.95;
        utter.volume = magicSoundFx.getVolume();
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        setSpeaking(false);
        return;
      }
    }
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
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border-2 shadow-2xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems-deep ${dimension} ${
        speaking
          ? 'border-strand-systems-deep bg-strand-systems text-white'
          : 'border-slate-400 bg-slate-100 text-slate-800 hover:border-strand-systems-deep hover:bg-strand-systems-tint hover:text-strand-systems-deep'
      } ${className}`}
    >
      {speaking ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-4 w-4" />}
    </button>
  );
}
