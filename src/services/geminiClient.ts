import type { WordWallItem, YearGroup } from '../types/afl';
import { magicSoundFx } from '../utils/magicSoundFx';

export interface AiSlideCheckQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AiPresentationSlide {
  slideNumber: number;
  theme: 'hero' | 'concept' | 'steps' | 'example' | 'detective' | 'check' | string;
  kicker: string;
  headline: string;
  leadText: string;
  bullets: string[];
  spotlightLabel: string;
  spotlightText: string;
  speakerScript: string;
  checkQuestion?: AiSlideCheckQuestion;
}

export interface AiLessonSlidesDeck {
  deckSubtitle: string;
  slides: AiPresentationSlide[];
}

export interface AiWordRiddle {
  targetTerm: string;
  riddleClue: string;
  options: string[];
  correctIndex: number;
  memorySpell: string;
  realWorldExample: string;
}

export interface AiWordQuestPack {
  questTitle: string;
  storyIntro: string;
  riddles: AiWordRiddle[];
  bossSpell: {
    title: string;
    scenario: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export interface AiStudyCoachResponse {
  headline: string;
  explanation: string;
  bulletPoints: string[];
  goldenTakeaway: string;
  practiceQuestion?: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export type StudyCoachMode = 'explain' | 'analogy' | 'practice' | 'mnemonic' | 'ask';

// Session caches to avoid redundant API calls while pupils revisit slides or audio
const slideCache = new Map<string, AiLessonSlidesDeck>();
const TTS_CACHE_MAX_ENTRIES = 10;
const ttsAudioCache = new Map<string, string>();

let activeAudioEl: HTMLAudioElement | null = null;
let activePlaySession = 0;
const inflightTtsRequests = new Map<string, Promise<string>>();

export function stopAiStudioAudio(): void {
  activePlaySession += 1;
  if (activeAudioEl) {
    activeAudioEl.onplay = null;
    activeAudioEl.ontimeupdate = null;
    activeAudioEl.onended = null;
    activeAudioEl.onerror = null;
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
}

magicSoundFx.registerNarrationStopper(stopAiStudioAudio);

export function updateAiStudioPlaybackRate(rate: number): void {
  if (activeAudioEl && Number.isFinite(rate) && rate >= 0.6 && rate <= 1.6) {
    activeAudioEl.playbackRate = rate;
  }
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with status ${res.status}.`;
    throw new Error(msg);
  }
  return payload as T;
}

export async function generateAiLessonSlides(params: {
  lessonId: string;
  yearGroup: YearGroup;
  unitTitle: string;
  lessonTitle: string;
  learningObjective: string;
  bigIdea?: string;
  softwareTool?: string;
  steps?: string[];
  wordWall?: WordWallItem[];
  forceRefresh?: boolean;
}): Promise<AiLessonSlidesDeck> {
  if (!params.forceRefresh && slideCache.has(params.lessonId)) {
    return slideCache.get(params.lessonId)!;
  }
  const deck = await postJson<AiLessonSlidesDeck>('/api/ai/lesson-slides', {
    yearGroup: params.yearGroup,
    unitTitle: params.unitTitle,
    lessonTitle: params.lessonTitle,
    learningObjective: params.learningObjective,
    bigIdea: params.bigIdea,
    softwareTool: params.softwareTool,
    steps: params.steps,
    wordWall: params.wordWall,
    forceRefresh: Boolean(params.forceRefresh),
  });
  slideCache.set(params.lessonId, deck);
  return deck;
}

export async function generateAiWordQuest(params: {
  yearGroup: YearGroup;
  unitTitle: string;
  wordWall: WordWallItem[];
}): Promise<AiWordQuestPack> {
  return postJson<AiWordQuestPack>('/api/ai/word-quest', {
    yearGroup: params.yearGroup,
    unitTitle: params.unitTitle,
    wordWall: params.wordWall,
  });
}

export async function askAiStudyCoach(params: {
  mode: StudyCoachMode;
  yearGroup: YearGroup;
  unitTitle: string;
  lessonTitle: string;
  learningObjective: string;
  bigIdea?: string;
  question?: string;
}): Promise<AiStudyCoachResponse> {
  return postJson<AiStudyCoachResponse>('/api/ai/study-coach', {
    mode: params.mode,
    yearGroup: params.yearGroup,
    unitTitle: params.unitTitle,
    lessonTitle: params.lessonTitle,
    learningObjective: params.learningObjective,
    bigIdea: params.bigIdea,
    question: params.question,
  });
}

export type StudioVoiceName = 'Kore' | 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir';

export const NATURAL_TEACHER_VOICE_STYLE =
  'Warm, natural, expressive British primary school teacher speaking conversationally with gentle pauses and friendly human intonation for ages 7 to 11';

export const NATURAL_ARABIC_TEACHER_VOICE_STYLE =
  'Warm, clear, encouraging Arabic primary school teacher speaking naturally with gentle pauses for ages 7 to 11';

function buildTtsCacheKey(params: {
  text: string;
  voice?: StudioVoiceName;
  language?: string;
}): string {
  const lang = params.language?.trim() || 'en-GB';
  return `${lang}::${params.voice ?? 'Kore'}::${params.text.trim()}`;
}

async function fetchStudioAudioDataUrl(params: {
  text: string;
  voice?: StudioVoiceName;
  language?: string;
  style?: string;
}): Promise<string> {
  const trimmed = params.text.trim();
  if (!trimmed) throw new Error('Text is required for voice narration.');
  const language = params.language?.trim() || 'en-GB';
  const cacheKey = buildTtsCacheKey({ text: trimmed, voice: params.voice, language });

  const cached = ttsAudioCache.get(cacheKey);
  if (cached) {
    ttsAudioCache.delete(cacheKey);
    ttsAudioCache.set(cacheKey, cached);
    return cached;
  }

  const inflight = inflightTtsRequests.get(cacheKey);
  if (inflight) return inflight;

  const requestPromise = postJson<{ audioBase64: string; mimeType: string }>('/api/ai/tts', {
    text: trimmed.slice(0, 1400),
    voice: params.voice ?? 'Kore',
    language,
    style:
      params.style ??
      (language.toLowerCase().startsWith('ar')
        ? NATURAL_ARABIC_TEACHER_VOICE_STYLE
        : NATURAL_TEACHER_VOICE_STYLE),
  })
    .then((result) => {
      const dataUrl = `data:${result.mimeType || 'audio/wav'};base64,${result.audioBase64}`;
      while (ttsAudioCache.size >= TTS_CACHE_MAX_ENTRIES) {
        const oldestKey = ttsAudioCache.keys().next().value;
        if (oldestKey === undefined) break;
        ttsAudioCache.delete(oldestKey);
      }
      ttsAudioCache.set(cacheKey, dataUrl);
      return dataUrl;
    })
    .finally(() => {
      inflightTtsRequests.delete(cacheKey);
    });

  inflightTtsRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

export function prefetchAiStudioVoice(params: {
  text: string;
  voice?: StudioVoiceName;
  language?: string;
  style?: string;
}): void {
  if (magicSoundFx.isMuted() || !params.text.trim()) return;
  void fetchStudioAudioDataUrl(params).catch(() => {
    // Silent prefetch miss — live playback handles fallback gracefully
  });
}

export async function playAiStudioVoice(params: {
  text: string;
  voice?: StudioVoiceName;
  language?: string;
  style?: string;
  playbackRate?: number;
  onStart?: () => void;
  onProgress?: (fraction: number, currentTime: number, duration: number) => void;
  onEnd?: () => void;
}): Promise<void> {
  stopAiStudioAudio();
  if (magicSoundFx.isMuted()) {
    params.onEnd?.();
    return;
  }
  const sessionId = activePlaySession;
  const dataUrl = await fetchStudioAudioDataUrl({
    text: params.text,
    voice: params.voice,
    language: params.language,
    style: params.style,
  });

  if (sessionId !== activePlaySession || magicSoundFx.isMuted()) {
    return;
  }

  return new Promise<void>((resolve, reject) => {
    const audio = new Audio(dataUrl);
    audio.volume = Math.max(0, Math.min(1, magicSoundFx.getVolume()));
    if (params.playbackRate && Number.isFinite(params.playbackRate)) {
      audio.playbackRate = Math.max(0.6, Math.min(1.6, params.playbackRate));
    }
    activeAudioEl = audio;
    audio.onplay = () => {
      if (sessionId === activePlaySession) params.onStart?.();
    };
    audio.ontimeupdate = () => {
      if (sessionId !== activePlaySession) return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        params.onProgress?.(
          Math.min(1, Math.max(0, audio.currentTime / audio.duration)),
          audio.currentTime,
          audio.duration
        );
      }
    };
    audio.onended = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (sessionId === activePlaySession) params.onEnd?.();
      resolve();
    };
    audio.onerror = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (sessionId === activePlaySession) params.onEnd?.();
      reject(new Error('Could not play generated voice clip.'));
    };
    audio.play().catch((err) => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (sessionId === activePlaySession) params.onEnd?.();
      reject(err);
    });
  });
}
