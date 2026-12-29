import { useCallback, useEffect, useState } from 'react';
import { lookupArabicComputingTerm } from '../data/arabicComputingGlossary';
import type { Lesson, Unit } from '../types/afl';
import { stopSpeech } from '../utils/aflHelpers';
import { magicSoundFx } from '../utils/magicSoundFx';

interface UseLessonAudioOptions {
  lesson: Lesson | null;
  unit: Unit | null;
  includeArabicGlossary?: boolean;
}

/**
 * Declarative SpeechSynthesis hook for KS2 lesson read-aloud narration.
 * Automatically cancels speech on lesson change or component unmount.
 */
export function useLessonAudio({
  lesson,
  unit,
  includeArabicGlossary = false,
}: UseLessonAudioOptions) {
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<0.85 | 1>(1);

  const stop = useCallback(() => {
    stopSpeech();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
  }, []);

  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      if (magicSoundFx.isMuted()) stop();
    });
  }, [stop]);

  useEffect(() => {
    setPlaying(false);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [lesson?.id]);

  const toggle = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    if (magicSoundFx.isMuted()) return;
    if (!lesson || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const pack = lesson.homePack;
    const stepsText = (pack?.stepByStep ?? []).slice(0, 4).join('. ');
    const vocabText = (unit?.wordWall ?? [])
      .slice(0, 3)
      .map((w) => {
        const ar = includeArabicGlossary ? lookupArabicComputingTerm(w.term) : null;
        return `${w.term}: ${w.definition}${ar ? `. In Arabic: ${ar.arabic}` : ''}`;
      })
      .join('. ');

    const fullNarration = [
      `Lesson ${lesson.lessonNumber}: ${lesson.title}.`,
      pack?.bigIdea ? `Big Idea: ${pack.bigIdea}.` : lesson.learningObjective,
      stepsText ? `Step-by-step guide: ${stepsText}.` : '',
      vocabText ? `Key Computing vocabulary: ${vocabText}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const utterance = new SpeechSynthesisUtterance(fullNarration);
    utterance.lang = 'en-GB';
    utterance.rate = rate;
    utterance.volume = magicSoundFx.getVolume();
    utterance.onend = () => setPlaying(false);
    utterance.onerror = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(utterance);
  }, [playing, stop, lesson, unit, includeArabicGlossary, rate]);

  const toggleRate = useCallback(() => {
    setRate((prev) => (prev === 1 ? 0.85 : 1));
  }, []);

  return {
    playing,
    rate,
    toggle,
    stop,
    toggleRate,
  };
}
