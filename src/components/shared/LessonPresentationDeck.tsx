import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Network,
  PlayCircle,
  Presentation,
  RefreshCw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import presentationCoverImg from '../../assets/images/presentation_studio_cover_1796897208248.jpg';
import { resolveLessonMediaBundle } from '../../data/lessonMediaCatalog';
import { getNcceUnitReference } from '../../data/ncceKs2CurriculumMap';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { useAfLDatabase, useAfLSelector } from '../../services/dataService';
import {
  type AiLessonSlidesDeck,
  type AiPresentationSlide,
  generateAiLessonSlides,
  playAiStudioVoice,
  stopAiStudioAudio,
} from '../../services/geminiClient';
import type { Lesson, LessonResourceLink, Unit } from '../../types/afl';
import { getLessonKeyWords, isQuizQuestion } from '../../utils/aflHelpers';
import { shuffleQuestionOptionsDeterministic } from '../../utils/answerShuffle';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import {
  getLessonPresentationTheme,
  type LessonPresentationTheme,
} from '../../utils/unitPresentationTheme';

function SlideComputingIllustrationFallback({
  accentHex = '#1E3A8A',
  label,
}: {
  accentHex?: string;
  label: string;
}) {
  return (
    <svg
      viewBox="0 0 320 180"
      className="h-full w-full"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id="slide-fb-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="55%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor={accentHex} />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#slide-fb-bg)" />
      <g opacity="0.2" stroke="#FFFFFF" strokeWidth="1">
        <path d="M0 45H320M0 90H320M0 135H320M64 0V180M128 0V180M192 0V180M256 0V180" />
      </g>
      <path
        d="M52 90 H112 L134 62 H186 L208 90 H268"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="52" cy="90" r="8" fill="#F59E0B" />
      <circle cx="268" cy="90" r="8" fill="#F59E0B" />
      <rect x="136" y="48" width="48" height="48" rx="12" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M153 64 L145 72 L153 80 M167 64 L175 72 L167 80 M162 61 L158 83" fill="none" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="96" y="118" width="128" height="24" rx="8" fill="#FFFFFF" fillOpacity="0.14" stroke="#F59E0B" strokeOpacity="0.6" strokeWidth="1.2" />
      <text x="160" y="134" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="monospace">
        COMPUTING LAB
      </text>
    </svg>
  );
}

function SlideSafeImage({
  src,
  alt,
  className,
  accentHex,
}: {
  src: string;
  alt: string;
  className: string;
  accentHex?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div className={className}>
        <SlideComputingIllustrationFallback accentHex={accentHex} label={alt} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
import { VisualCodePreview } from '../pupil/VisualCodePreview';
import { LessonExplainerVideoPlayer } from './LessonExplainerVideoPlayer';
import { LessonVisualConceptBoard } from './LessonVisualConceptBoard';
import { LessonPictureLightbox, SafeLessonMediaStrip } from './SafeLessonMediaStrip';
import { SpeechButton } from './SpeechButton';

/** Subtle geometric watermark matching the Unit's Computing strand icon with gentle per-lesson shift */
function UnitStrandWatermark({ theme }: { theme: LessonPresentationTheme }) {
  const { strand, variation } = theme;
  const color = strand.iconHex;
  const transformStyle = `translate(${variation.watermarkShiftX}px, ${variation.watermarkShiftY}px) rotate(${variation.watermarkRotateDeg}deg) scale(${variation.watermarkScale})`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <svg
        viewBox="0 0 320 320"
        fill="none"
        className="absolute -right-8 -bottom-10 h-72 w-72 sm:h-96 sm:w-96 transition-transform duration-300"
        style={{
          opacity: variation.watermarkOpacity,
          transform: transformStyle,
        }}
      >
        {strand.iconGlyph === 'network' && (
          <g stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <line x1="80" y1="90" x2="168" y2="146" />
            <line x1="168" y1="146" x2="252" y2="86" />
            <line x1="168" y1="146" x2="112" y2="236" />
            <line x1="168" y1="146" x2="244" y2="226" />
            <line x1="80" y1="90" x2="112" y2="236" strokeDasharray="8 10" />
            <circle cx="80" cy="90" r="18" fill={color} fillOpacity="0.22" />
            <circle cx="168" cy="146" r="24" fill={color} fillOpacity="0.28" />
            <circle cx="252" cy="86" r="16" fill={color} fillOpacity="0.22" />
            <circle cx="112" cy="236" r="18" fill={color} fillOpacity="0.22" />
            <circle cx="244" cy="226" r="20" fill={color} fillOpacity="0.22" />
          </g>
        )}
        {strand.iconGlyph === 'play' && (
          <g stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="44" y="68" width="232" height="184" rx="28" fill={color} fillOpacity="0.1" />
            <polygon points="134,116 214,160 134,204" fill={color} fillOpacity="0.28" />
            <circle cx="82" cy="102" r="7" fill={color} />
            <circle cx="106" cy="102" r="7" fill={color} />
            <line x1="72" y1="224" x2="248" y2="224" strokeDasharray="10 10" />
          </g>
        )}
        {strand.iconGlyph === 'code' && (
          <g stroke={color} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="118,96 58,160 118,224" />
            <polyline points="202,96 262,160 202,224" />
            <circle cx="160" cy="160" r="16" fill={color} fillOpacity="0.35" />
            <circle cx="160" cy="84" r="6" fill={color} fillOpacity="0.45" />
            <circle cx="160" cy="236" r="6" fill={color} fillOpacity="0.45" />
          </g>
        )}
        {strand.iconGlyph === 'barchart' && (
          <g stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <line x1="50" y1="248" x2="274" y2="248" />
            <rect x="68" y="176" width="38" height="72" rx="8" fill={color} fillOpacity="0.22" />
            <rect x="122" y="132" width="38" height="116" rx="8" fill={color} fillOpacity="0.28" />
            <rect x="176" y="88" width="38" height="160" rx="8" fill={color} fillOpacity="0.34" />
            <rect x="230" y="114" width="38" height="134" rx="8" fill={color} fillOpacity="0.24" />
            <polyline points="86,154 140,110 194,68 248,92" strokeDasharray="6 8" />
          </g>
        )}
      </svg>
    </div>
  );
}

const PRESENTATION_COVER_IMG = presentationCoverImg;

interface LessonPresentationDeckProps {
  lesson: Lesson;
  unit: Unit;
  weekLabel?: string;
  compact?: boolean;
  onAssignPresentationAid?: () => void;
  onFinish?: () => void;
  finishLabel?: string;
}

/** Validates external URLs safely (http/https only) and derives an embeddable URL for Google Slides / Canva */
function getSafePresentationEmbedUrl(rawUrl: string): {
  safeHref: string | null;
  embedUrl: string | null;
} {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { safeHref: null, embedUrl: null };
    }
    const href = parsed.toString();

    // Google Slides embed conversion
    const gSlidesMatch = href.match(
      /^https:\/\/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/
    );
    if (gSlidesMatch) {
      return {
        safeHref: href,
        embedUrl: `https://docs.google.com/presentation/d/${gSlidesMatch[1]}/embed?start=false&loop=false&delayms=5000`,
      };
    }

    // Canva presentation embed conversion
    if (parsed.hostname.endsWith('canva.com') && href.includes('/design/')) {
      const base = href.split('?')[0].replace(/\/(edit|watch)$/, '/view');
      return {
        safeHref: href,
        embedUrl: `${base}?embed`,
      };
    }

    // OneDrive / PowerPoint embed URLs already formatted for embed
    if (
      (parsed.hostname.includes('onedrive.live.com') ||
        parsed.hostname.includes('sharepoint.com')) &&
      href.toLowerCase().includes('embed')
    ) {
      return { safeHref: href, embedUrl: href };
    }

    return { safeHref: href, embedUrl: null };
  } catch {
    return { safeHref: null, embedUrl: null };
  }
}

/** Builds a complete 6-slide interactive teaching presentation straight from any lesson's curriculum data */
function buildBuiltInDeck(lesson: Lesson, unit: Unit, weekLabel?: string): AiLessonSlidesDeck {
  const pack = lesson.homePack;
  const firstQuiz = lesson.gameData.find(isQuizQuestion);
  const rawCheckQ = firstQuiz
    ? {
        prompt: firstQuiz.prompt,
        options: firstQuiz.options,
        correctIndex: firstQuiz.correctIndex,
        explanation: firstQuiz.explanation,
      }
    : {
        prompt: lesson.exceedingChallenge.prompt,
        options: lesson.exceedingChallenge.options,
        correctIndex: lesson.exceedingChallenge.correctIndex,
        explanation: lesson.exceedingChallenge.explanation,
      };

  // Deterministically Fisher-Yates shuffle Slide 6 check options so answers distribute evenly across A–D
  const checkQ = (() => {
    const shuf = shuffleQuestionOptionsDeterministic(
      rawCheckQ.options,
      rawCheckQ.correctIndex,
      `deck-check:${lesson.id}:${rawCheckQ.prompt}`
    );
    return {
      ...rawCheckQ,
      options: shuf.options,
      correctIndex: shuf.correctIndex,
    };
  })();

  const ncceRef = getNcceUnitReference(unit);
  const slides: AiPresentationSlide[] = [
    {
      slideNumber: 1,
      theme: 'hero',
      kicker: `${unit.yearGroup} · ${ncceRef ? `Unit ${ncceRef.quickCode}` : unit.term} · ${weekLabel ?? `Lesson ${lesson.lessonNumber}`}`,
      headline: lesson.title,
      leadText: `Learning Objective (WALT): ${lesson.learningObjective}`,
      bullets: lesson.objectives.map((o) => o.text),
      spotlightLabel: 'Tool & Strand',
      spotlightText: `${unit.strand ?? 'MyComputing'} · ${unit.softwareTool ?? 'Classroom Computing Studio'}`,
      speakerScript: `Welcome to Lesson ${lesson.lessonNumber}: ${lesson.title}. Today our learning objective is: ${lesson.learningObjective}`,
    },
    {
      slideNumber: 2,
      theme: 'concept',
      kicker: 'Slide 2 · The Big Idea',
      headline: 'What Are We Learning Today?',
      leadText: pack?.bigIdea ?? lesson.learningObjective,
      bullets: getLessonKeyWords(unit, lesson)
        .slice(0, 4)
        .map((w) => `${w.term} — ${w.definition}`),
      spotlightLabel: 'Teacher Tip',
      spotlightText: lesson.quickTip,
      speakerScript: `Here is the big idea in plain English. ${pack?.bigIdea ?? lesson.learningObjective}`,
    },
    {
      slideNumber: 3,
      theme: 'steps',
      kicker: 'Slide 3 · Step-by-Step Guide',
      headline: 'How To Do It — Step by Step',
      leadText: 'Follow these clear steps in order during class or while practising at home.',
      bullets:
        pack?.stepByStep ??
        lesson.objectives.map((o, i) => `Step ${i + 1}: Practise how to ${o.text.replace(/^I can\s+/i, '')}`),
      spotlightLabel: 'First-Timer Friendly',
      spotlightText: 'Take one step at a time and test your work after every small change.',
      speakerScript: `Let us walk through the steps together. ${(pack?.stepByStep ?? []).slice(0, 3).join('. ')}`,
    },
    {
      slideNumber: 4,
      theme: 'example',
      kicker: 'Slide 4 · Worked Example',
      headline: pack?.workedExample.title ?? `Seeing ${lesson.title} in Action`,
      leadText:
        pack?.workedExample.walkthrough ??
        'Look closely at how each instruction or feature works together to solve the task.',
      bullets: [
        pack?.workedExample.takeaway ?? lesson.quickTip,
        pack?.tryAtHome
          ? `Try it at home: ${pack.tryAtHome.title} (${pack.tryAtHome.toolName})`
          : 'Try explaining the example to a partner in your own words.',
      ],
      spotlightLabel: 'Key Takeaway',
      spotlightText: pack?.workedExample.takeaway ?? lesson.quickTip,
      speakerScript: `Look at this worked example: ${pack?.workedExample.title ?? lesson.title}. ${pack?.workedExample.walkthrough ?? ''}`,
    },
    {
      slideNumber: 5,
      theme: 'detective',
      kicker: 'Slide 5 · Common Mistake Detective',
      headline: 'Got Stuck? Quick Classroom Fixes',
      leadText:
        'Even expert computer scientists make slips! Spot these common traps and fix them fast.',
      bullets:
        pack?.quickRescue.map((r) => `If "${r.problem}" → ${r.fix}`) ?? [
          `Remember: ${lesson.quickTip}`,
        ],
      spotlightLabel: 'Try at Home Challenge',
      spotlightText: pack?.tryAtHome.instructions ?? lesson.quickTip,
      speakerScript: `If you get stuck, do not worry! ${(pack?.quickRescue ?? []).map((r) => `${r.problem}: ${r.fix}`).join('. ')}`,
    },
    {
      slideNumber: 6,
      theme: 'check',
      kicker: 'Slide 6 · Interactive Slide Check',
      headline: 'Check Your Understanding!',
      leadText:
        'Test yourself right here on the final slide before jumping into your AfL Check-In and Mini-Game.',
      bullets: [
        'Read the question carefully and choose the best answer.',
        'Listen to the explanation to lock the idea into memory.',
      ],
      spotlightLabel: 'Ready for AfL Check?',
      spotlightText: 'Once you answer this check, head to Step 4 · Quick Check & AfL to record your RAG self-assessment!',
      speakerScript: `Time for our quick slide check! ${checkQ.prompt}`,
      checkQuestion: checkQ,
    },
  ];

  return {
    deckSubtitle: `${unit.title} · Interactive Teaching Aid Presentation`,
    slides,
  };
}

export function LessonPresentationDeck({
  lesson,
  unit,
  weekLabel,
  compact = false,
  onAssignPresentationAid,
  onFinish,
  finishLabel = 'Finish',
}: LessonPresentationDeckProps) {
  const db = useAfLDatabase();
  const teacherProfile = useAfLSelector((d) => d.settings.teacherProfile);
  const liveTeacherName = sanitiseTeacherProfile(teacherProfile).displayName;
  const mediaBundle = useMemo(
    () => resolveLessonMediaBundle(unit, lesson, db),
    [unit, lesson, db]
  );
  const builtInDeck = useMemo(
    () => buildBuiltInDeck(lesson, unit, weekLabel),
    [lesson, unit, weekLabel]
  );
  const presentationTheme = useMemo(
    () => getLessonPresentationTheme(unit, lesson),
    [unit, lesson]
  );

  const [viewMode, setViewMode] = useState<'slides' | 'video' | 'pictures'>('slides');
  const [videoStartChapter, setVideoStartChapter] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const [deckMode, setDeckMode] = useState<'builtin' | 'ai'>('builtin');
  const [aiDeck, setAiDeck] = useState<AiLessonSlidesDeck | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [slideIdx, setSlideIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [coverImgFailed, setCoverImgFailed] = useState(false);

  // Interactive check question state on Slide 6
  const [checkPicked, setCheckPicked] = useState<number | null>(null);

  // Gemini Studio Voice Narration state
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [deckMuted, setDeckMuted] = useState(() => magicSoundFx.isMuted());

  useEffect(() => {
    return magicSoundFx.subscribe(() => {
      const nextMuted = magicSoundFx.isMuted();
      setDeckMuted(nextMuted);
      if (nextMuted) {
        stopAiStudioAudio();
        setVoicePlaying(false);
      }
    });
  }, []);

  // Embedded teacher slide viewer state + X-Frame-Options timeout fallback
  const [activeEmbedResId, setActiveEmbedResId] = useState<string | null>(null);
  const [embedLoaded, setEmbedLoaded] = useState(false);
  const [embedTimedOut, setEmbedTimedOut] = useState(false);

  useEffect(() => {
    setEmbedLoaded(false);
    setEmbedTimedOut(false);
    if (!activeEmbedResId) return;
    const timer = window.setTimeout(() => {
      setEmbedTimedOut(true);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [activeEmbedResId]);

  const teacherSlideResources: LessonResourceLink[] = useMemo(
    () => (lesson.homePack?.externalResources ?? []).filter((r) => r.kind === 'slides'),
    [lesson.homePack?.externalResources]
  );

  const activeDeck = deckMode === 'ai' && aiDeck ? aiDeck : builtInDeck;
  const slides = activeDeck.slides.length > 0 ? activeDeck.slides : builtInDeck.slides;
  const currentSlide = slides[Math.min(slideIdx, slides.length - 1)];

  const deckTopRef = useRef<HTMLDivElement | null>(null);
  const slideStageRef = useRef<HTMLDivElement | null>(null);
  const shouldScrollTopRef = useRef(false);

  const navigateToSlide = (updater: number | ((prev: number) => number)) => {
    stopAiStudioAudio();
    setViewMode('slides');
    shouldScrollTopRef.current = true;
    setSlideIdx(updater);
  };

  // Reset when lesson changes
  useEffect(() => {
    stopAiStudioAudio();
    shouldScrollTopRef.current = false;
    setViewMode('slides');
    setVideoStartChapter(0);
    setLightboxIdx(null);
    setCoverImgFailed(false);
    setDeckMode('builtin');
    setAiDeck(null);
    setAiError(null);
    setSlideIdx(0);
    setCheckPicked(null);
    setVoicePlaying(false);
    setVoiceError(null);
    setActiveEmbedResId(null);
  }, [lesson.id]);

  // Stop voice narration and automatically scroll to the top of the slide when changing slides
  useEffect(() => {
    stopAiStudioAudio();
    setVoicePlaying(false);
    setCheckPicked(null);

    if (slideStageRef.current) {
      slideStageRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }

    let scrollRafId: number | null = null;
    if (shouldScrollTopRef.current) {
      shouldScrollTopRef.current = false;
      if (!isFullscreen && deckTopRef.current) {
        scrollRafId = window.requestAnimationFrame(() => {
          scrollRafId = null;
          deckTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }
    return () => {
      if (scrollRafId !== null) {
        window.cancelAnimationFrame(scrollRafId);
      }
    };
  }, [slideIdx, deckMode, isFullscreen]);

  // Keyboard navigation in fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxIdx !== null) return;
      if (e.key === 'Escape') setIsFullscreen(false);
      if (e.key === 'ArrowRight') navigateToSlide((i) => Math.min(slides.length - 1, i + 1));
      if (e.key === 'ArrowLeft') navigateToSlide((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, lightboxIdx, slides.length]);

  useLockBodyScroll(isFullscreen);

  const handleGenerateAiSlides = async (forceRefresh = false) => {
    setAiLoading(true);
    setAiError(null);
    try {
      const generated = await generateAiLessonSlides({
        lessonId: lesson.id,
        yearGroup: unit.yearGroup,
        unitTitle: unit.title,
        lessonTitle: lesson.title,
        learningObjective: lesson.learningObjective,
        bigIdea: lesson.homePack?.bigIdea,
        softwareTool: unit.softwareTool,
        steps: lesson.homePack?.stepByStep,
        wordWall: unit.wordWall,
        forceRefresh,
      });
      if (!generated.slides || generated.slides.length === 0) {
        throw new Error('AI returned an empty presentation. Please try again.');
      }
      setAiDeck(generated);
      setDeckMode('ai');
      setSlideIdx(0);
      magicSoundFx.playSpellMatch(2);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not prepare enhanced slides right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleNarrateSlide = async () => {
    if (deckMuted) {
      magicSoundFx.setMuted(false);
      setDeckMuted(false);
    }
    if (voicePlaying) {
      stopAiStudioAudio();
      setVoicePlaying(false);
      return;
    }
    const script =
      currentSlide.speakerScript ||
      `${currentSlide.headline}. ${currentSlide.leadText}. ${currentSlide.bullets.slice(0, 2).join('. ')}`;

    setVoiceLoading(true);
    setVoiceError(null);
    try {
      await playAiStudioVoice({
        text: script,
        voice: 'Kore',
        style:
          'Warm, clear, enthusiastic primary school Computing teacher presenting a colourful slide to Key Stage 2 pupils',
        onStart: () => {
          setVoiceLoading(false);
          setVoicePlaying(true);
        },
        onEnd: () => {
          setVoiceLoading(false);
          setVoicePlaying(false);
        },
      });
    } catch (err) {
      setVoiceLoading(false);
      setVoicePlaying(false);
      setVoiceError(
        err instanceof Error
          ? err.message
          : 'AI studio narration is unavailable right now — use the speaker icon for browser read-aloud.'
      );
    }
  };

  const handleCheckOption = (optIdx: number) => {
    if (checkPicked !== null || !currentSlide.checkQuestion) return;
    setCheckPicked(optIdx);
    if (optIdx === currentSlide.checkQuestion.correctIndex) {
      magicSoundFx.playVictoryFanfare();
    } else {
      magicSoundFx.playGentleMiss();
    }
  };

  const StrandGlyphIcon = (() => {
    switch (presentationTheme.strand.iconGlyph) {
      case 'network':
        return Network;
      case 'play':
        return PlayCircle;
      case 'code':
        return Code2;
      case 'barchart':
        return BarChart3;
    }
  })();

  const ThemeIcon = (() => {
    switch (currentSlide.theme) {
      case 'hero':
        return StrandGlyphIcon;
      case 'concept':
        return Compass;
      case 'steps':
        return BookOpen;
      case 'example':
        return Lightbulb;
      case 'detective':
        return AlertTriangle;
      default:
        return Sparkles;
    }
  })();

  const deckThemeStyle = {
    '--deck-stage-bg': presentationTheme.stageBackgroundCss,
    '--deck-header-bg': presentationTheme.headerBackgroundCss,
    '--deck-spotlight-bg': presentationTheme.spotlightBackgroundCss,
    '--deck-accent': presentationTheme.strand.iconHex,
    '--deck-ink': presentationTheme.strand.inkDeepHex,
    '--deck-solid': presentationTheme.strand.solidFillHex,
    '--deck-solid-text': presentationTheme.strand.solidTextHex,
    '--deck-border': presentationTheme.variation.borderHex,
    '--deck-tint': presentationTheme.variation.tintHex,
  } as CSSProperties;

  const deckContent = (
    <div
      ref={deckTopRef}
      style={deckThemeStyle}
      data-unit-strand={presentationTheme.strand.key}
      data-lesson-variation={presentationTheme.variation.variantIndex}
      className={`studio-card overflow-hidden bg-white dark:bg-slate-900 scroll-mt-20 ${
        isFullscreen ? 'flex h-full w-full max-w-6xl flex-col shadow-2xl' : ''
      }`}
    >
      {/* Unified Unit Strand + House Structural Top Accent Strip */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full"
        style={{ background: presentationTheme.topRuleBackgroundCss }}
      />

      {/* Top Presentation Toolbar */}
      <div className="unit-deck-header flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs"
            style={{
              backgroundColor: presentationTheme.strand.solidFillHex,
              color: presentationTheme.strand.solidTextHex,
            }}
          >
            <StrandGlyphIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span
                className="font-extrabold"
                style={{ color: presentationTheme.strand.inkDeepHex }}
              >
                {presentationTheme.strand.strandName}
              </span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                Lesson {lesson.lessonNumber} · Slide {slideIdx + 1} / {slides.length}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
              {activeDeck.deckSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Switch between Class Slides, Lesson Video, Pictures & AI Deck */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 p-0.5">
            <button
              type="button"
              onClick={() => {
                setViewMode('slides');
                setDeckMode('builtin');
              }}
              style={
                viewMode === 'slides' && deckMode === 'builtin'
                  ? {
                      backgroundColor: presentationTheme.strand.solidFillHex,
                      color: presentationTheme.strand.solidTextHex,
                    }
                  : undefined
              }
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'slides' && deckMode === 'builtin'
                  ? 'shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              Class Slides
            </button>
            <button
              type="button"
              onClick={() => {
                stopAiStudioAudio();
                setVoicePlaying(false);
                setVideoStartChapter(0);
                setViewMode('video');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'video'
                  ? 'bg-strand-programming text-white shadow-xs'
                  : 'text-strand-programming-deep hover:bg-white'
              }`}
            >
              <Film className="h-3.5 w-3.5 shrink-0" />
              <span>Lesson Video</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopAiStudioAudio();
                setVoicePlaying(false);
                setViewMode('pictures');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'pictures'
                  ? 'bg-strand-systems-deep text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Pictures ({mediaBundle.pictures.length})</span>
            </button>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => {
                setViewMode('slides');
                if (aiDeck) {
                  setDeckMode('ai');
                } else {
                  handleGenerateAiSlides(false);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'slides' && deckMode === 'ai'
                  ? 'bg-strand-systems text-white shadow-xs'
                  : 'text-strand-systems-deep hover:bg-white'
              }`}
            >
              {aiLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {aiDeck ? 'Guided Slide Deck' : 'Build Fresh Slides'}
            </button>
          </div>

          {deckMode === 'ai' && aiDeck && (
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => handleGenerateAiSlides(true)}
              title="Generate a fresh lesson slide deck"
              className="studio-btn-secondary text-xs px-2.5 py-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
              Rebuild Slides
            </button>
          )}

          {/* Slide Voice Narration */}
          <button
            type="button"
            disabled={voiceLoading}
            onClick={handleNarrateSlide}
            className={
              voicePlaying
                ? 'studio-btn-primary text-xs px-3 py-1.5'
                : 'studio-btn-accent text-xs px-3 py-1.5'
            }
          >
            {voiceLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : voicePlaying ? (
              <Square className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            {voiceLoading ? 'Preparing Audio…' : voicePlaying ? 'Stop Audio' : 'Narrate Slide'}
          </button>

          <button
            type="button"
            aria-pressed={deckMuted}
            aria-label={deckMuted ? 'Unmute presentation audio' : 'Mute presentation audio'}
            onClick={() => {
              const next = !deckMuted;
              setDeckMuted(next);
              magicSoundFx.setMuted(next);
              if (next) {
                stopAiStudioAudio();
                setVoicePlaying(false);
              }
            }}
            className={
              deckMuted
                ? 'studio-btn-danger text-xs px-2.5 py-1.5'
                : 'studio-btn-secondary text-xs px-2.5 py-1.5'
            }
            title={deckMuted ? 'Audio muted for quiet lab' : 'Mute slide audio'}
          >
            {deckMuted ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
            {deckMuted ? 'Muted' : 'Mute'}
          </button>

          {!deckMuted && (
            <SpeechButton
              text={`${currentSlide.headline}. ${currentSlide.leadText}. ${currentSlide.bullets.join('. ')}`}
              label="Quick browser read-aloud"
            />
          )}

          {onAssignPresentationAid && (
            <button
              type="button"
              onClick={onAssignPresentationAid}
              className="studio-btn-secondary text-xs px-3 py-1.5"
            >
              Assign to Class
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            aria-label={isFullscreen ? 'Exit full screen presentation' : 'Full screen presentation'}
            className="studio-btn-secondary text-xs px-2.5 py-1.5"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Exit
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Present
              </>
            )}
          </button>
        </div>
      </div>

      {/* Inline AI / Voice Notices */}
      {(aiError || voiceError) && (
        <div className="border-b border-amber-300 bg-amber-50 px-5 py-2.5 text-xs font-medium text-amber-950 flex items-center justify-between gap-3">
          <span>{aiError || voiceError}</span>
          <button
            type="button"
            onClick={() => {
              setAiError(null);
              setVoiceError(null);
            }}
            className="font-bold text-amber-900 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Slide Progress Hairline */}
      <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full transition-all duration-200"
          style={{
            width: `${Math.round(((slideIdx + 1) / slides.length) * 100)}%`,
            backgroundColor: presentationTheme.strand.iconHex,
          }}
        />
      </div>

      {/* ======================== MAIN 16:9 SLIDE STAGE ======================== */}
      <div
        ref={slideStageRef}
        className={`unit-deck-stage relative flex-1 overflow-y-auto ${
          compact && !isFullscreen ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
        } dark:text-slate-100`}
      >
        {/* Subtle Per-Lesson Geometric Strand Icon Watermark */}
        {viewMode === 'slides' && <UnitStrandWatermark theme={presentationTheme} />}
        {viewMode === 'video' && (
          <div className="space-y-4">
            {mediaBundle.attachedVideos.length > 0 ? (
              <SafeLessonMediaStrip
                unit={unit}
                lesson={lesson}
                defaultTab="video"
                initialVideoChapter={videoStartChapter}
              />
            ) : (
              <LessonExplainerVideoPlayer
                unit={unit}
                lesson={lesson}
                bundle={mediaBundle}
                initialChapterIndex={videoStartChapter}
                compact={compact && !isFullscreen}
              />
            )}
          </div>
        )}

        {viewMode === 'pictures' && (
          <SafeLessonMediaStrip
            unit={unit}
            lesson={lesson}
            defaultTab="pictures"
          />
        )}

        {viewMode === 'slides' && (() => {
          const heroPicIndex = 0;
          const blueprintPicIndex = mediaBundle.pictures.findIndex((p) => p.kind === 'blueprint');
          const scratchPicIndex = mediaBundle.pictures.findIndex((p) => p.kind === 'scratch');
          const stepRefIndex = scratchPicIndex >= 0 ? scratchPicIndex : heroPicIndex;
          const stepRefPic = mediaBundle.pictures[stepRefIndex] ?? mediaBundle.pictures[0];
          const blueprintPic = blueprintPicIndex >= 0 ? mediaBundle.pictures[blueprintPicIndex] : null;
          const firstMisconception = lesson.teachingAids?.commonMisconceptions?.[0];
          const firstRescue = lesson.homePack?.quickRescue?.[0];

          return (
            <>
              {/* Hero Slide Cover Banner on Slide 1 (Unit-Specific Bespoke Illustration) */}
              {currentSlide.theme === 'hero' && (
                <div className="mb-6 overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-900 relative min-h-[190px] sm:min-h-[240px] flex items-end">
                  {!coverImgFailed ? (
                    <img
                      src={mediaBundle.heroImage || PRESENTATION_COVER_IMG}
                      alt={mediaBundle.heroAlt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      decoding="async"
                      onError={() => setCoverImgFailed(true)}
                      className="absolute inset-0 h-full w-full object-cover opacity-95"
                    />
                  ) : (
                    <img
                      src={PRESENTATION_COVER_IMG}
                      alt="Computing presentation studio illustration"
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover opacity-85"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/45 to-slate-950/10" />
                  <div className="relative z-10 flex w-full flex-wrap items-end justify-between gap-3 p-5 sm:p-6 text-white">
                    <div className="max-w-3xl">
                      <div className="text-xs font-bold tracking-wide text-amber-300">
                        {currentSlide.kicker}
                      </div>
                      <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                        {currentSlide.headline}
                      </h2>
                      <p className="mt-1.5 text-sm sm:text-base text-slate-100 leading-relaxed">
                        {currentSlide.leadText}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVideoStartChapter(0);
                        setViewMode('video');
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/30 bg-strand-programming/90 px-3.5 py-2 text-xs font-extrabold text-white shadow-md hover:bg-strand-programming-deep whitespace-nowrap no-print"
                    >
                      <PlayCircle className="h-4 w-4 shrink-0" />
                      <span>Watch 1-Min Video</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Standard Slide Header for Slides 2–6 */}
              {currentSlide.theme !== 'hero' && (
                <div className="relative z-10 mb-5 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2 max-w-3xl">
                    <div
                      className="flex flex-wrap items-center gap-2 text-xs font-extrabold"
                      style={{ color: presentationTheme.strand.inkDeepHex }}
                    >
                      <ThemeIcon className="h-4 w-4 shrink-0" />
                      <span>{currentSlide.kicker}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>{presentationTheme.strand.shortName}</span>
                      {deckMode === 'ai' && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span>AI-Enhanced Teaching Aid</span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                      {currentSlide.headline}
                    </h2>
                    <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
                      {currentSlide.leadText}
                    </p>
                  </div>

                  {/* Compact Context Thumbnail on Slide 6 */}
                  {currentSlide.theme === 'check' && (
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(heroPicIndex)}
                      aria-label="Enlarge unit visual"
                      className="liquid-glass-card hidden sm:block overflow-hidden rounded-xl border-2 border-slate-200 dark:border-slate-700 w-36 shrink-0 shadow-xs hover:border-strand-systems transition-colors no-print"
                    >
                      <SlideSafeImage
                        src={mediaBundle.heroImage}
                        alt={mediaBundle.heroAlt}
                        accentHex={presentationTheme.strand.solidFillHex}
                        className="aspect-video w-full object-cover"
                      />
                    </button>
                  )}
                </div>
              )}

              {/* Slide Body Layout — Balanced top row + full-width interactive visual stage below */}
              <div className="relative z-10 space-y-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
                  {/* Main Bullet / Content Area */}
                  <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
                    {currentSlide.theme === 'hero' && (
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        By the end of this lesson, you will be able to:
                      </div>
                    )}

                    <ul className="space-y-2.5 flex-1 flex flex-col justify-between">
                      {currentSlide.bullets.map((b, i) => (
                        <li
                          key={i}
                          className="unit-deck-bullet flex items-start gap-3 rounded-xl border-2 bg-white/95 dark:bg-slate-900/90 px-4 py-3 text-sm sm:text-base text-slate-800 dark:text-slate-100 shadow-2xs"
                        >
                          <span
                            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold"
                            style={{
                              backgroundColor: presentationTheme.strand.solidFillHex,
                              color: presentationTheme.strand.solidTextHex,
                            }}
                          >
                            {i + 1}
                          </span>
                          <span className="leading-relaxed">{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Right Visual Reference + Spotlight Box */}
                  <aside className="lg:col-span-5 flex flex-col gap-3.5">
                    {/* Slide 2: Clickable Unit Concept Blueprint */}
                    {currentSlide.theme === 'concept' && blueprintPic && (
                      <button
                        type="button"
                        onClick={() => setLightboxIdx(blueprintPicIndex)}
                        className="liquid-glass-card group overflow-hidden rounded-2xl border-2 border-blue-200 dark:border-blue-800 text-left shadow-xs hover:border-strand-systems transition-all"
                      >
                        <div className="relative z-10 aspect-video w-full bg-canvas p-1.5">
                          <SlideSafeImage
                            src={blueprintPic.src}
                            alt={blueprintPic.alt}
                            accentHex={presentationTheme.strand.solidFillHex}
                            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <span className="absolute right-2 bottom-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-xs font-bold text-white">
                            Click to Zoom
                          </span>
                        </div>
                      </button>
                    )}

                    {/* Slide 3: Real Scratch Screenshot OR Unit Visual Reference */}
                    {currentSlide.theme === 'steps' && stepRefPic && (
                      <button
                        type="button"
                        onClick={() => setLightboxIdx(stepRefIndex)}
                        className="liquid-glass-card group overflow-hidden rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 text-left shadow-xs hover:border-strand-programming transition-all"
                      >
                        <div className="relative z-10 aspect-video w-full bg-canvas border-b border-emerald-100 dark:border-emerald-900">
                          <SlideSafeImage
                            src={stepRefPic.src}
                            alt={stepRefPic.alt}
                            accentHex={presentationTheme.strand.solidFillHex}
                            className={`h-full w-full transition-transform duration-300 group-hover:scale-[1.03] ${
                              stepRefPic.kind === 'scratch' ? 'object-contain bg-white p-1.5' : 'object-cover'
                            }`}
                          />
                        </div>
                        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-1.5 bg-emerald-50/70 dark:bg-emerald-950/60">
                          <span className="font-mono text-xs font-bold text-strand-programming-deep dark:text-emerald-200 truncate">
                            {stepRefPic.badge}
                          </span>
                          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                            Tap to Enlarge
                          </span>
                        </div>
                      </button>
                    )}

                    {/* Slide 4: Quick Walkthrough Video Button */}
                    {currentSlide.theme === 'example' && (
                      <button
                        type="button"
                        onClick={() => {
                          setVideoStartChapter(2);
                          setViewMode('video');
                        }}
                        className="group relative overflow-hidden rounded-2xl border-2 border-strand-systems/40 bg-slate-900 text-left shadow-xs hover:border-strand-systems no-print"
                      >
                        <SlideSafeImage
                          src={mediaBundle.heroImage}
                          alt={mediaBundle.heroAlt}
                          accentHex={presentationTheme.strand.solidFillHex}
                          className="aspect-video w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent flex items-end justify-between p-3.5 text-white">
                          <div>
                            <p className="font-mono text-xs font-bold text-amber-300">
                              Walkthrough Video
                            </p>
                            <p className="text-xs font-extrabold">Watch Step-by-Step Clip</p>
                          </div>
                          <PlayCircle className="h-8 w-8 text-white shrink-0" />
                        </div>
                      </button>
                    )}

                    <div className="unit-deck-spotlight flex-1 flex flex-col justify-center rounded-2xl border-2 p-4">
                      <div className="text-xs font-extrabold opacity-85">
                        {currentSlide.spotlightLabel}
                      </div>
                      <p className="mt-1.5 text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-100">
                        {currentSlide.spotlightText}
                      </p>
                    </div>

                    <div
                      className={`rounded-2xl border-2 border-slate-200 bg-white p-3.5 space-y-1.5 ${
                        showNotes ? '' : 'no-print'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700">Presenter Script</span>
                        <button
                          type="button"
                          onClick={() => setShowNotes((n) => !n)}
                          className="text-xs font-bold text-strand-systems-deep hover:underline no-print"
                        >
                          {showNotes ? 'Hide Notes' : 'Show Notes'}
                        </button>
                      </div>
                      {showNotes ? (
                        <p className="text-xs leading-relaxed text-slate-600">
                          “{currentSlide.speakerScript}”
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Tap <strong>Narrate Slide</strong> above to hear this slide aloud, or switch to <strong>Lesson Video</strong>.
                        </p>
                      )}
                    </div>
                  </aside>
                </div>

                {/* Slide 5: Illustrated Common Trap vs Smart Fix Visual Comparison */}
                {currentSlide.theme === 'detective' && (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    <div className="rounded-2xl border-2 border-red-300 bg-red-50/80 p-4 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-strand-media-deep">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>Common Trap to Spot</span>
                      </div>
                      <p className="text-sm font-semibold text-strand-media-deep leading-relaxed">
                        {firstMisconception?.misconception ?? firstRescue?.problem ?? 'Skipping testing or rushing through steps without checking output.'}
                      </p>
                    </div>
                    <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 p-4 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>Smart Debugging Fix</span>
                      </div>
                      <p className="text-sm font-semibold text-emerald-950 leading-relaxed">
                        {firstMisconception?.quickFix ?? firstRescue?.fix ?? lesson.quickTip}
                      </p>
                    </div>
                  </div>
                )}

                {/* Interactive Visual Concept Simulator on Slide 2 (The Big Idea) — Full Width */}
                {currentSlide.theme === 'concept' && (
                  <div className="w-full">
                    <LessonVisualConceptBoard
                      lesson={lesson}
                      unit={unit}
                      compact
                      showWordWall={false}
                    />
                  </div>
                )}

                {/* Visual Computing Preview on Slide 4 (Worked Example) — Full Width across all 144 lessons */}
                {currentSlide.theme === 'example' && (
                  <div className="w-full">
                    {lesson.visualPreview ? (
                      <VisualCodePreview preview={lesson.visualPreview} />
                    ) : (
                      <LessonVisualConceptBoard
                        lesson={lesson}
                        unit={unit}
                        compact
                        showWordWall={false}
                      />
                    )}
                  </div>
                )}

                {/* Interactive Slide Check Question on Slide 6 — Full Width */}
                {currentSlide.checkQuestion && (
                  <div className="unit-deck-check w-full rounded-2xl border-2 p-5 space-y-3.5">
                    <div
                      className="text-xs font-extrabold"
                      style={{ color: presentationTheme.strand.inkDeepHex }}
                    >
                      Interactive Slide Check — Tap Your Answer
                    </div>
                    <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {currentSlide.checkQuestion.prompt}
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {currentSlide.checkQuestion.options.map((opt, oIdx) => {
                        const picked = checkPicked === oIdx;
                        const answered = checkPicked !== null;
                        const isRight = oIdx === currentSlide.checkQuestion?.correctIndex;

                        let cls =
                          'border-slate-400 bg-white text-slate-900 hover:border-strand-systems-deep hover:bg-strand-systems-tint';
                        if (answered) {
                          if (isRight) cls = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                          else if (picked) cls = 'border-red-500 bg-strand-media-tint text-strand-media-deep';
                          else cls = 'border-slate-200 bg-slate-100 text-slate-400';
                        }

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={answered}
                            onClick={() => handleCheckOption(oIdx)}
                            className={`flex items-start gap-2.5 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-bold transition-all ${cls}`}
                          >
                            <span className="font-mono text-xs font-extrabold mt-0.5">
                              {String.fromCharCode(65 + oIdx)}.
                            </span>
                            <span className="leading-snug">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                    {checkPicked !== null && (
                      <div
                        className={`flex items-start gap-2.5 rounded-xl border-2 p-3.5 text-sm ${
                          checkPicked === currentSlide.checkQuestion.correctIndex
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                            : 'border-amber-400 bg-amber-50 text-amber-950'
                        }`}
                      >
                        {checkPicked === currentSlide.checkQuestion.correctIndex ? (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
                        ) : (
                          <XCircle className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
                        )}
                        <div>
                          <p className="font-bold">
                            {checkPicked === currentSlide.checkQuestion.correctIndex
                              ? 'Brilliant! You nailed the slide check.'
                              : 'Good try — here is the key idea:'}
                          </p>
                          <p className="mt-0.5 leading-relaxed">
                            {currentSlide.checkQuestion.explanation}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </div>

      {/* Bottom Slide Strip & Navigation Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-slate-200 bg-slate-50 px-4 py-3 sm:px-6 no-print">
        <button
          type="button"
          disabled={slideIdx === 0}
          onClick={() => navigateToSlide((i) => Math.max(0, i - 1))}
          className="studio-btn-secondary text-xs px-3.5 py-2"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>

        {/* Direct Slide Selector Dots/Numbers */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {slides.map((s, idx) => {
            const active = idx === slideIdx;
            return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => navigateToSlide(idx)}
                  title={`Slide ${idx + 1}: ${s.headline}`}
                  style={
                    active
                      ? {
                          backgroundColor: presentationTheme.strand.solidFillHex,
                          borderColor: presentationTheme.strand.iconHex,
                          color: presentationTheme.strand.solidTextHex,
                        }
                      : undefined
                  }
                  className={`h-8 min-w-[32px] rounded-lg border-2 px-2 font-mono text-xs font-bold transition-all ${
                    active
                      ? 'shadow-xs'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-400'
                  }`}
                >
                  {idx + 1}
                </button>
            );
          })}
        </div>

        {slideIdx >= slides.length - 1 ? (
          <button
            type="button"
            onClick={() => {
              stopAiStudioAudio();
              setIsFullscreen(false);
              if (onFinish) {
                onFinish();
              } else {
                navigateToSlide(0);
              }
            }}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-strand-programming px-4 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-strand-programming-deep"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{onFinish ? finishLabel : 'Finish'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigateToSlide((i) => Math.min(slides.length - 1, i + 1))}
            className="studio-btn-primary text-xs px-3.5 py-2"
          >
            Next Slide
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Main Built-In / AI Presentation Deck */}
      {isFullscreen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${lesson.title} fullscreen presentation`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6 backdrop-blur-xs"
          onClick={() => setIsFullscreen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsFullscreen(false);
          }}
        >
          <div
            role="presentation"
            className="h-full w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {deckContent}
          </div>
        </div>
      ) : (
        deckContent
      )}

      {/* Teacher-Attached External Presentations (Google Slides, Canva, PowerPoint, PDF) */}
      {teacherSlideResources.length > 0 && (
        <section className="studio-card p-5 sm:p-6 space-y-4 border-2 border-blue-200 bg-strand-systems-tint/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Classroom Presentations from {liveTeacherName} ({teacherSlideResources.length})
              </h3>
              <p className="text-xs text-slate-600">
                Teacher-uploaded slide decks attached as a visual teaching aid for this week’s lesson.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {teacherSlideResources.map((res) => {
              const { safeHref, embedUrl } = getSafePresentationEmbedUrl(res.url);
              if (!safeHref) return null;
              const isEmbeddedOpen = activeEmbedResId === res.id;

              return (
                <div
                  key={res.id}
                  className="rounded-xl border-2 border-slate-300 bg-white p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-strand-systems-tint text-strand-systems-deep">
                      <Presentation className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{res.title}</p>
                      <p className="text-xs text-slate-600">
                        {res.note || 'Teacher presentation teaching aid'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {embedUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setActiveEmbedResId(isEmbeddedOpen ? null : res.id)
                        }
                        className={
                          isEmbeddedOpen
                            ? 'studio-btn-primary text-xs px-3 py-1.5'
                            : 'studio-btn-accent text-xs px-3 py-1.5'
                        }
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        {isEmbeddedOpen ? 'Hide Viewer' : 'View Slides Here'}
                      </button>
                    )}
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="studio-btn-secondary text-xs px-3 py-1.5"
                    >
                      Open Slides
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Embedded Slide Viewer when selected */}
          {activeEmbedResId && (() => {
            const chosen = teacherSlideResources.find((r) => r.id === activeEmbedResId);
            if (!chosen) return null;
            const { safeHref, embedUrl } = getSafePresentationEmbedUrl(chosen.url);
            if (!embedUrl || !safeHref) return null;
            return (
              <div className="overflow-hidden rounded-2xl border-2 border-blue-300 bg-slate-900 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 px-4 py-2 text-xs text-white">
                  <span className="font-bold truncate">{chosen.title}</span>
                  <div className="flex items-center gap-2">
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/30 px-2.5 py-1 text-xs font-bold hover:bg-white/10"
                    >
                      Open in New Tab
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setActiveEmbedResId(null)}
                      className="rounded-lg border border-white/30 px-2.5 py-1 text-xs font-bold hover:bg-white/10"
                    >
                      Close Viewer
                    </button>
                  </div>
                </div>

                {embedTimedOut && !embedLoaded && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                      <span>
                        Slide preview blocked by the external host or loading slowly? Open it directly in a new tab.
                      </span>
                    </div>
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="studio-btn-primary text-xs px-3 py-1.5 whitespace-nowrap"
                    >
                      Open Presentation in New Tab
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}

                <div className="relative aspect-video w-full bg-slate-950">
                  {!embedLoaded && !embedTimedOut && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-xs font-semibold text-slate-300">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading presentation preview…</span>
                    </div>
                  )}
                  <iframe
                    src={embedUrl}
                    title={chosen.title}
                    className="relative z-10 h-full w-full border-0"
                    allowFullScreen
                    onLoad={() => {
                      setEmbedLoaded(true);
                      setEmbedTimedOut(false);
                    }}
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  />
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* Teacher-Attached Videos & Pictures (inline safe playback beneath slides) */}
      {viewMode === 'slides' && mediaBundle.attachedVideos.length > 0 && (
        <SafeLessonMediaStrip
          unit={unit}
          lesson={lesson}
          mode="compact"
          defaultTab="video"
        />
      )}

      {/* Zoomable Picture Lightbox triggered from Slides 2, 3 & 6 */}
      {lightboxIdx !== null && (
        <LessonPictureLightbox
          pictures={mediaBundle.pictures}
          activeIndex={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </div>
  );
}
