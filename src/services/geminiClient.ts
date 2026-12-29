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

export function stopAiStudioAudio(): void {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
}

magicSoundFx.registerNarrationStopper(stopAiStudioAudio);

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

export async function playAiStudioVoice(params: {
  text: string;
  voice?: 'Kore' | 'Puck' | 'Zephyr';
  style?: string;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  stopAiStudioAudio();
  if (magicSoundFx.isMuted()) {
    params.onEnd?.();
    return;
  }
  const cacheKey = `${params.voice ?? 'Kore'}::${params.text.trim()}`;
  let dataUrl = ttsAudioCache.get(cacheKey);

  if (dataUrl) {
    // Refresh MRU position
    ttsAudioCache.delete(cacheKey);
    ttsAudioCache.set(cacheKey, dataUrl);
  } else {
    const result = await postJson<{ audioBase64: string; mimeType: string }>('/api/ai/tts', {
      text: params.text,
      voice: params.voice ?? 'Kore',
      style: params.style,
    });
    if (magicSoundFx.isMuted()) {
      params.onEnd?.();
      return;
    }
    dataUrl = `data:${result.mimeType || 'audio/wav'};base64,${result.audioBase64}`;
    while (ttsAudioCache.size >= TTS_CACHE_MAX_ENTRIES) {
      const oldestKey = ttsAudioCache.keys().next().value;
      if (oldestKey === undefined) break;
      ttsAudioCache.delete(oldestKey);
    }
    ttsAudioCache.set(cacheKey, dataUrl);
  }

  return new Promise<void>((resolve, reject) => {
    const audio = new Audio(dataUrl);
    audio.volume = magicSoundFx.getVolume();
    activeAudioEl = audio;
    audio.onplay = () => params.onStart?.();
    audio.onended = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      params.onEnd?.();
      resolve();
    };
    audio.onerror = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      params.onEnd?.();
      reject(new Error('Could not play generated voice clip.'));
    };
    audio.play().catch((err) => {
      if (activeAudioEl === audio) activeAudioEl = null;
      params.onEnd?.();
      reject(err);
    });
  });
}
