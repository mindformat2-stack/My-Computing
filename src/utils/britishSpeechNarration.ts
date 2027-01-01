import {
  playAiStudioVoice,
  prefetchAiStudioVoice,
  stopAiStudioAudio,
} from '../services/geminiClient';
import { getPreferredBritishVoice } from './aflHelpers';
import { magicSoundFx } from './magicSoundFx';

/**
 * Normalises KS2 Computing notation, symbols, and abbreviations into natural,
 * child-friendly British English text for Web Speech (`en-GB`) narration.
 */
export function normaliseBritishComputingSpeech(raw: string): string {
  if (!raw) return '';
  let text = raw
    // Strip common decorative emojis & arrows without breaking sentence pauses
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[↩▾▸→←✓✔✕✖•·]/g, ', ');

  const replacements: Array<[RegExp, string]> = [
    [/\bKS2\b/gi, 'Key Stage 2'],
    [/\bWi-Fi\b/gi, 'Wi Fi'],
    [/\bHTTPS\b/g, 'H T T P S'],
    [/\bHTTP\b/g, 'H T T P'],
    [/\bHTML\b/g, 'H T M L'],
    [/\bRGB\b/g, 'R G B'],
    [/\bCPU\b/g, 'C P U'],
    [/\bURL\b/g, 'web address'],
    [/\bif\s*\/\s*else\b/gi, 'if or else'],
    [/\b1\s*\/\s*3\b/g, '1 of 3'],
    [/\b2\s*\/\s*3\b/g, '2 of 3'],
    [/\b3\s*\/\s*3\b/g, '3 of 3'],
    [/(\d+)\s*°\s*C\b/gi, '$1 degrees Celsius'],
    [/(\d+)\s*°/g, '$1 degrees'],
    [/\bREPEAT\s+(\d+)\s*(?:×|x\b)/gi, 'repeat $1 times'],
    [/\bMbps\b/gi, 'megabits per second'],
    [/\blux\b/gi, 'lux of light'],
    [/\bcolor\b/gi, 'colour'],
    [/\bprogram\b/gi, 'programme'],
  ];

  for (const [pattern, replacement] of replacements) {
    text = text.replace(pattern, replacement);
  }

  return text
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Splits narration prose into crisp sentences for visual highlighting and
 * reliable Chromium/Safari Web Speech chaining (avoiding long-utterance stalls).
 */
export function splitIntoSpeechSentences(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const parts = trimmed
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [trimmed];
}

export interface HighlightedNarrationController {
  stop: () => void;
}

/**
 * Speaks an ordered list of sentences in British English (`en-GB`), invoking
 * `onSentenceIndex` as each sentence starts so the UI highlights the exact spoken line.
 * Strictly gated by `magicSoundFx.isMuted()` and global Teacher Silent Lab Mode.
 */
export function speakHighlightedBritishSentences(
  sentences: readonly string[],
  options: {
    rate?: number;
    onSentenceIndex?: (index: number | null) => void;
    onDone?: () => void;
  } = {}
): HighlightedNarrationController {
  let cancelled = false;
  let unregisterStopper: (() => void) | null = null;

  const cleanup = () => {
    cancelled = true;
    unregisterStopper?.();
    unregisterStopper = null;
    stopAiStudioAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cancellation quirks
      }
    }
    options.onSentenceIndex?.(null);
  };

  if (sentences.length === 0 || magicSoundFx.isMuted() || typeof window === 'undefined') {
    options.onSentenceIndex?.(null);
    options.onDone?.();
    return { stop: cleanup };
  }

  unregisterStopper = magicSoundFx.registerNarrationStopper(() => {
    cancelled = true;
    options.onSentenceIndex?.(null);
    options.onDone?.();
  });

  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }
  }

  const speakBrowserFallback = (idx: number, spoken: string) => {
    if (cancelled || magicSoundFx.isMuted()) {
      cleanup();
      options.onDone?.();
      return;
    }
    if (!('speechSynthesis' in window)) {
      cleanup();
      options.onDone?.();
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(spoken);
      utter.lang = 'en-GB';
      utter.rate = options.rate ?? 0.94;
      utter.pitch = 1;
      utter.volume = Math.min(0.85, magicSoundFx.getVolume());
      const voice = getPreferredBritishVoice();
      if (voice) utter.voice = voice;
      utter.onend = () => {
        if (!cancelled) speakAt(idx + 1);
      };
      utter.onerror = () => {
        if (!cancelled) {
          cleanup();
          options.onDone?.();
        }
      };
      window.speechSynthesis.speak(utter);
    } catch {
      cleanup();
      options.onDone?.();
    }
  };

  const speakAt = (idx: number) => {
    if (cancelled || magicSoundFx.isMuted()) {
      cleanup();
      options.onDone?.();
      return;
    }
    if (idx >= sentences.length) {
      cleanup();
      options.onDone?.();
      return;
    }
    options.onSentenceIndex?.(idx);
    const spoken = normaliseBritishComputingSpeech(sentences[idx]);
    if (!spoken) {
      speakAt(idx + 1);
      return;
    }

    // Prefetch next sentence in the background for seamless human cadence
    if (idx + 1 < sentences.length) {
      const nextSpoken = normaliseBritishComputingSpeech(sentences[idx + 1]);
      if (nextSpoken) {
        prefetchAiStudioVoice({ text: nextSpoken, voice: 'Kore', language: 'en-GB' });
      }
    }

    void playAiStudioVoice({
      text: spoken,
      voice: 'Kore',
      language: 'en-GB',
      playbackRate: options.rate ?? 1,
      onEnd: () => {
        if (!cancelled) speakAt(idx + 1);
      },
    }).catch(() => {
      speakBrowserFallback(idx, spoken);
    });
  };

  speakAt(0);
  return { stop: cleanup };
}
