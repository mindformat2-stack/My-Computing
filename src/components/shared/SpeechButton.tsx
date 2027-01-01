import { Loader2, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playAiStudioVoice, stopAiStudioAudio } from '../../services/geminiClient';
import { speakBritishText, stopSpeech } from '../../utils/aflHelpers';
import { normaliseBritishComputingSpeech } from '../../utils/britishSpeechNarration';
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
  const [phase, setPhase] = useState<'idle' | 'loading' | 'speaking'>('idle');
  const sessionRef = useRef(0);
  const speaking = phase !== 'idle';

  useEffect(() => {
    return () => {
      if (sessionRef.current > 0) {
        sessionRef.current += 1;
        stopAiStudioAudio();
        stopSpeech();
      }
    };
  }, []);

  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      if (magicSoundFx.isMuted()) {
        sessionRef.current += 1;
        stopAiStudioAudio();
        stopSpeech();
        setPhase('idle');
      }
    });
  }, []);

  const fallbackBrowserSpeak = (mySession: number, spokenText: string) => {
    if (sessionRef.current !== mySession || magicSoundFx.isMuted()) {
      setPhase('idle');
      return;
    }
    if (lang && lang !== 'en-GB' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(spokenText);
        utter.lang = lang;
        utter.rate = 0.95;
        utter.volume = Math.min(0.85, magicSoundFx.getVolume());
        utter.onend = () => {
          if (sessionRef.current === mySession) setPhase('idle');
        };
        utter.onerror = () => {
          if (sessionRef.current === mySession) setPhase('idle');
        };
        setPhase('speaking');
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        setPhase('idle');
        return;
      }
    }
    setPhase('speaking');
    const ok = speakBritishText(spokenText, () => {
      if (sessionRef.current === mySession) setPhase('idle');
    });
    if (!ok) setPhase('idle');
  };

  const handleToggle = () => {
    if (speaking) {
      sessionRef.current += 1;
      stopAiStudioAudio();
      stopSpeech();
      setPhase('idle');
      return;
    }
    if (magicSoundFx.isMuted()) return;

    const mySession = ++sessionRef.current;
    const isArabic = lang.toLowerCase().startsWith('ar');
    const preparedText = isArabic ? text.trim() : normaliseBritishComputingSpeech(text);
    if (!preparedText) return;

    setPhase('loading');
    void playAiStudioVoice({
      text: preparedText,
      voice: 'Kore',
      language: isArabic ? 'ar-SA' : 'en-GB',
      onStart: () => {
        if (sessionRef.current === mySession) setPhase('speaking');
      },
      onEnd: () => {
        if (sessionRef.current === mySession) setPhase('idle');
      },
    }).catch(() => {
      if (sessionRef.current !== mySession || magicSoundFx.isMuted()) return;
      fallbackBrowserSpeak(mySession, preparedText);
    });
  };

  const dimension = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={speaking ? 'Stop reading' : label}
      aria-label={speaking ? 'Stop reading' : label}
      aria-busy={phase === 'loading'}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border-2 shadow-2xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems-deep ${dimension} ${
        speaking
          ? 'border-strand-systems-deep bg-strand-systems text-white'
          : 'border-slate-400 bg-slate-100 text-slate-800 hover:border-strand-systems-deep hover:bg-strand-systems-tint hover:text-strand-systems-deep'
      } ${className}`}
    >
      {phase === 'loading' ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : phase === 'speaking' ? (
        <Square className="h-3.5 w-3.5 fill-current" />
      ) : (
        <Volume2 className="h-4 w-4" />
      )}
    </button>
  );
}
