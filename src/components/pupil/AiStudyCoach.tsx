import {
  CheckCircle2,
  Lightbulb,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import {
  type AiStudyCoachResponse,
  type StudyCoachMode,
  askAiStudyCoach,
  playAiStudioVoice,
  stopAiStudioAudio,
} from '../../services/geminiClient';
import { dataService } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { runSafeguardingTextCheck } from '../../utils/safeguardingFilter';
import { SpeechButton } from '../shared/SpeechButton';

const STUDY_COACH_EMBLEM_IMG = '/assets/animated-frames/bitbot-full/bitbot-full-idle.webp';

interface AiStudyCoachProps {
  lesson: Lesson;
  unit: Unit;
  student?: Student;
}

function shuffleReplyPractice(res: AiStudyCoachResponse): AiStudyCoachResponse {
  if (!res.practiceQuestion?.options || res.practiceQuestion.options.length < 2) return res;
  const shuf = shuffleQuestionOptions(
    res.practiceQuestion.options,
    res.practiceQuestion.correctIndex
  );
  return {
    ...res,
    practiceQuestion: {
      ...res.practiceQuestion,
      options: shuf.options,
      correctIndex: shuf.correctIndex,
    },
  };
}

function buildOfflineFallbackReply(
  mode: StudyCoachMode,
  lesson: Lesson,
  unit: Unit,
  customQuestion?: string
): AiStudyCoachResponse {
  const hp = lesson.homePack;
  const workedEx = hp?.workedExample;
  const firstRescue = hp?.quickRescue?.[0];
  const firstWord = unit.wordWall?.[0];
  const steps = (hp?.stepByStep ?? []).slice(0, 3);

  if (mode === 'analogy') {
    return {
      headline: `Real-World Clue for “${lesson.title}”`,
      explanation:
        workedEx?.walkthrough ||
        hp?.bigIdea ||
        `Think of ${lesson.title} like following a clear recipe in Computing: every step happens in order so the computer knows exactly what to do.`,
      bulletPoints:
        steps.length > 0
          ? steps
          : [
              `Key Word: ${firstWord ? `${firstWord.term} — ${firstWord.definition}` : unit.title}`,
              `Learning Goal: ${lesson.learningObjective}`,
            ],
      goldenTakeaway:
        workedEx?.takeaway ||
        `Test one small step at a time when practising ${lesson.title}.`,
    };
  }

  if (mode === 'mnemonic') {
    return {
      headline: `Memory Trick for ${unit.title}`,
      explanation: `Remember the 3-step Computing rhythm for “${lesson.title}”: Plan it, Build it, Test & Debug it!`,
      bulletPoints: [
        `P — Plan: Read today’s goal (${lesson.learningObjective}).`,
        `B — Build: ${steps[0] || `Try ${unit.softwareTool || 'the interactive simulator'} step by step.`}`,
        `T — Test: ${firstRescue ? `Stuck on “${firstRescue.problem}”? ${firstRescue.fix}` : 'Run your work and check for tiny bugs!'}`,
      ],
      goldenTakeaway: firstWord
        ? `Power Word to remember: ${firstWord.term} (${firstWord.definition})`
        : `Plan, Build, Test — every great programmer debugs!`,
    };
  }

  if (mode === 'practice') {
    const qTerm = firstWord?.term ?? lesson.title;
    const qDef = firstWord?.definition ?? lesson.learningObjective;
    return shuffleReplyPractice({
      headline: `Quick Lesson Practice · ${lesson.title}`,
      explanation: `Let’s check your understanding of ${lesson.title} using today’s Lesson Guide!`,
      bulletPoints: steps.length > 0 ? steps : [lesson.learningObjective],
      goldenTakeaway: hp?.bigIdea || `Knowing what “${qTerm}” does helps you master ${unit.title}.`,
      practiceQuestion: {
        prompt: `In ${unit.title} (${lesson.title}), which description best matches “${qTerm}”?`,
        options: [
          qDef,
          'Turning off the monitor without saving your work',
          'Guessing random buttons without reading the steps',
        ],
        correctIndex: 0,
        explanation: `Spot on! ${qTerm} means: ${qDef}`,
      },
    });
  }

  return {
    headline: customQuestion
      ? `Study Helper Hint`
      : `Simple Guide to “${lesson.title}”`,
    explanation:
      hp?.bigIdea ||
      `In ${unit.yearGroup} ${unit.title}, today’s lesson “${lesson.title}” helps you: ${lesson.learningObjective}`,
    bulletPoints:
      steps.length > 0
        ? steps
        : [
            `Today’s Goal: ${lesson.learningObjective}`,
            firstRescue
              ? `Quick Rescue: ${firstRescue.fix}`
              : 'Try one change in the interactive simulator and observe what happens.',
          ],
    goldenTakeaway:
      firstRescue?.fix ||
      `If you ever get stuck, check the Step-by-Step Guide or tap “Need Help” for your teacher!`,
  };
}

export function AiStudyCoach({ lesson, unit, student }: AiStudyCoachProps) {
  const [questionInput, setQuestionInput] = useState('');
  const [activeMode, setActiveMode] = useState<StudyCoachMode | null>(null);
  const [reply, setReply] = useState<AiStudyCoachResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safeguardingBanner, setSafeguardingBanner] = useState<string | null>(null);
  const [offlineFallbackUsed, setOfflineFallbackUsed] = useState(false);
  const [turnHistory, setTurnHistory] = useState<Array<{ q: string; headline: string }>>([]);
  const [coinEarnedNotice, setCoinEarnedNotice] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  // Interactive practice question state
  const [practicePicked, setPracticePicked] = useState<number | null>(null);

  // AI Voice playback
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);

  useEffect(() => {
    stopAiStudioAudio();
    setReply(null);
    setActiveMode(null);
    setError(null);
    setSafeguardingBanner(null);
    setOfflineFallbackUsed(false);
    setTurnHistory([]);
    setCoinEarnedNotice(null);
    setQuestionInput('');
    setPracticePicked(null);
    setVoicePlaying(false);
  }, [lesson.id]);

  const runCoach = async (mode: StudyCoachMode, customQuestion?: string) => {
    setSafeguardingBanner(null);
    setOfflineFallbackUsed(false);
    setCoinEarnedNotice(null);

    let safeQuestion = customQuestion;
    if (customQuestion) {
      const check = runSafeguardingTextCheck(customQuestion);
      safeQuestion = check.safeText;
      if (check.flagged && check.severity !== 'none' && student) {
        dataService.recordSafeguardingAlert({
          studentCode: student.code,
          studentName: student.displayName,
          className: student.className,
          source: 'ai-coach',
          severity: check.severity,
          reasons: check.reasons,
          redactedExcerpt: check.safeText,
        });
      }
      if (check.urgentDsl) {
        setReply(null);
        setError(null);
        const activeTeacher = sanitiseTeacherProfile(dataService.getSnapshot().settings.teacherProfile).displayName;
        setSafeguardingBanner(
          `Thank you for speaking up. You are safe here — please put up your hand or tell ${activeTeacher} (or any trusted adult in school) right away so we can help you personally.`
        );
        return;
      }
      if (check.flagged) {
        setSafeguardingBanner(
          'Online Safety Reminder: We hid private details or kindly tidied your message so you stay safe online.'
        );
      }
    }

    setLoading(true);
    setError(null);
    setActiveMode(mode);
    setPracticePicked(null);
    stopAiStudioAudio();
    setVoicePlaying(false);

    const historyContext =
      safeQuestion && turnHistory.length > 0
        ? `Previous turns: ${turnHistory
            .slice(-3)
            .map((t) => `Q="${t.q}" -> "${t.headline}"`)
            .join(' | ')}. New question: ${safeQuestion}`
        : safeQuestion;

    try {
      const data = await askAiStudyCoach({
        mode,
        yearGroup: unit.yearGroup,
        unitTitle: unit.title,
        lessonTitle: lesson.title,
        learningObjective: lesson.learningObjective,
        bigIdea: lesson.homePack?.bigIdea,
        question: historyContext,
      });
      setReply(shuffleReplyPractice(data));
      if (safeQuestion) {
        setTurnHistory((prev) => [...prev.slice(-2), { q: safeQuestion, headline: data.headline }]);
        setQuestionInput('');
      }
      magicSoundFx.playTap();
    } catch {
      // Zero-fail classroom resilience: seamlessly fall back to Lesson Guide worked examples
      const fallback = buildOfflineFallbackReply(mode, lesson, unit, safeQuestion);
      setReply(fallback);
      setOfflineFallbackUsed(true);
      magicSoundFx.playTap();
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitQuestion = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = questionInput.trim();
    if (!cleaned || loading) return;
    runCoach('ask', cleaned);
  };

  const handleListenAiVoice = async () => {
    if (!reply) return;
    if (voicePlaying) {
      stopAiStudioAudio();
      setVoicePlaying(false);
      return;
    }
    setVoiceLoading(true);
    setError(null);
    try {
      await playAiStudioVoice({
        text: `${reply.headline}. ${reply.explanation}. Remember: ${reply.goldenTakeaway}`,
        voice: 'Kore',
        style: 'Kind, clear, encouraging primary school Computing tutor speaking clearly to Key Stage 2 pupils',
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
      setError(err instanceof Error ? err.message : 'Voice narration is unavailable right now.');
    }
  };

  return (
    <section className="studio-card lesson-frame-vermilion p-5 sm:p-6 space-y-5 bg-gradient-to-br from-strand-media/5 via-white to-strand-data/5 dark:from-slate-900 dark:via-slate-950 dark:to-amber-950/35 no-print">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {!imgFailed ? (
            <img
              src={STUDY_COACH_EMBLEM_IMG}
              alt="Study Coach Lesson Helper"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-14 w-14 rounded-2xl border-2 border-blue-300 dark:border-blue-600 object-cover shadow-xs shrink-0"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-blue-300 dark:border-blue-600 bg-strand-systems-deep text-amber-300 shrink-0">
              <Sparkles className="h-6 w-6" />
            </div>
          )}
          <div>
            <div className="text-xs font-bold text-strand-systems-deep dark:text-blue-300">
              Lesson Study Helper · {unit.yearGroup}
            </div>
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">
              Ask Study Coach About “{lesson.title}”
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Choose a quick study guide below or ask your own Computing question for a clear explanation.
            </p>
          </div>
        </div>
      </div>

      {/* Quick One-Tap Lesson Study Helper Buttons */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            { mode: 'explain', label: 'Explain Simply' },
            { mode: 'analogy', label: 'Real-World Analogy' },
            { mode: 'practice', label: 'Fresh Practice Question' },
            { mode: 'mnemonic', label: 'Catchy Memory Trick' },
          ] as const
        ).map((btn) => {
          const isCurrent = activeMode === btn.mode && Boolean(reply);
          return (
            <button
              key={btn.mode}
              type="button"
              disabled={loading}
              onClick={() => runCoach(btn.mode)}
              className={
                isCurrent
                  ? 'studio-tab-active text-xs px-3.5 py-2.5 justify-center'
                  : 'studio-tab-inactive text-xs px-3.5 py-2.5 justify-center'
              }
            >
              <Sparkles className="h-3.5 w-3.5" />
              {btn.label}
            </button>
          );
        })}
      </div>

      {/* Ask Your Own Lesson Question */}
      <form onSubmit={handleSubmitQuestion} className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <MessageSquare className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input aria-label="Question Input"
            type="text"
            maxLength={220}
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={`Ask a question about ${lesson.title}…`}
            className="studio-input w-full pl-10 bg-white text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !questionInput.trim()}
          className="studio-btn-primary text-xs px-4 py-2.5 whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Get Explanation
        </button>
      </form>

      {/* Loading State */}
      {loading && (
        <div className="flex items-center gap-3 rounded-xl border-2 border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-900 px-4 py-4 text-sm font-semibold text-strand-systems-deep dark:text-blue-300">
          <Loader2 className="h-5 w-5 animate-spin text-strand-systems-deep dark:text-blue-300 shrink-0" />
          <span>Preparing a friendly {unit.yearGroup} explanation for you…</span>
        </div>
      )}

      {/* Safeguarding Reassurance Banner */}
      {safeguardingBanner && (
        <div className="rounded-xl border-2 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/60 px-4 py-3 text-xs font-semibold text-amber-950 dark:text-amber-100">
          {safeguardingBanner}
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="rounded-xl border-2 border-red-300 dark:border-rose-700 bg-strand-media-tint dark:bg-rose-950/65 px-4 py-3 text-xs font-semibold text-strand-media-deep dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Structured Explanation Card */}
      {reply && !loading && (
        <div className="rounded-2xl border-2 border-blue-300 dark:border-blue-600/70 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-3">
            <div>
              <h4 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
                {reply.headline}
              </h4>
              {offlineFallbackUsed && (
                <span className="mt-1 inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/75 border border-emerald-200 dark:border-emerald-700 px-2 py-0.5 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                  Instant Lesson Guide Mode (Offline-Safe)
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={voiceLoading}
                onClick={handleListenAiVoice}
                className="studio-btn-accent min-h-[44px] text-xs px-3 py-1.5"
              >
                {voiceLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : voicePlaying ? (
                  <Square className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                {voiceLoading ? 'Preparing…' : voicePlaying ? 'Stop Voice' : 'Read Aloud'}
              </button>
              <SpeechButton
                text={`${reply.headline}. ${reply.explanation}. ${reply.goldenTakeaway}`}
                label="Quick browser read-aloud"
              />
            </div>
          </div>

          <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
            {reply.explanation}
          </p>

          {reply.bulletPoints && reply.bulletPoints.length > 0 && (
            <ul className="space-y-2">
              {reply.bulletPoints.map((pt, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-strand-systems font-mono text-xs font-bold text-white mt-0.5">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{pt}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border-2 border-amber-300 dark:border-amber-600/80 bg-amber-50/80 dark:bg-amber-950/50 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
            <Lightbulb className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
            <div>
              <strong>Golden Takeaway: </strong>
              {reply.goldenTakeaway}
            </div>
          </div>

          {/* Optional Interactive Warm-Up Practice Question */}
          {reply.practiceQuestion &&
            reply.practiceQuestion.options &&
            reply.practiceQuestion.options.length >= 2 && (
              <div className="rounded-xl border-2 border-blue-200 dark:border-blue-700/70 bg-strand-systems-tint/60 dark:bg-blue-950/45 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-strand-systems-deep dark:text-blue-300">
                  <span>Quick Warm-Up Question from Study Coach (+5 Points)</span>
                  {coinEarnedNotice && (
                    <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-700 px-2.5 py-0.5 text-xs text-emerald-900 dark:text-emerald-200">
                      {coinEarnedNotice}
                    </span>
                  )}
                </div>
                <p className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  {reply.practiceQuestion.prompt}
                </p>
                <div className="space-y-2">
                  {reply.practiceQuestion.options.map((opt, idx) => {
                    const answered = practicePicked !== null;
                    const isRight = idx === reply.practiceQuestion?.correctIndex;
                    const isChosen = practicePicked === idx;

                    let cls =
                      'border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-strand-systems-deep dark:hover:border-blue-400 hover:bg-strand-systems-tint dark:hover:bg-blue-950/60';
                    if (answered) {
                      if (isRight) cls = 'border-emerald-600 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/75 text-emerald-950 dark:text-emerald-100';
                      else if (isChosen) cls = 'border-red-500 bg-strand-media-tint dark:border-rose-500 dark:bg-rose-950/75 text-strand-media-deep dark:text-rose-100';
                      else cls = 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-400 dark:text-slate-400';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={answered}
                        onClick={() => {
                          setPracticePicked(idx);
                          if (isRight) {
                            magicSoundFx.playSpellMatch(2);
                            if (student) {
                              const gam = dataService.getPupilGamification(student.code);
                              const legacyKey = `owlbert_practice_${lesson.id}`;
                              const currentKey = `study_coach_practice_${lesson.id}`;
                              const alreadyClaimedLegacy =
                                gam.claimedActivityKeys?.includes(legacyKey) ?? false;
                              if (!alreadyClaimedLegacy) {
                                dataService.awardActivityReward(student.code, {
                                  activityKey: currentKey,
                                  label: `Study Coach Practice Mastery (${lesson.title})`,
                                  coins: 5,
                                  gems: 0,
                                  xpBonus: 8,
                                });
                                setCoinEarnedNotice('+5 Points & +8 XP earned!');
                              }
                            }
                          } else {
                            magicSoundFx.playGentleMiss();
                          }
                        }}
                        className={`flex min-h-[44px] w-full items-start gap-2.5 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-bold transition-all ${cls}`}
                      >
                        <span className="font-mono text-xs font-extrabold mt-0.5">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
                {practicePicked !== null && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                    {practicePicked === reply.practiceQuestion.correctIndex ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                    )}
                    <span>{reply.practiceQuestion.explanation}</span>
                  </div>
                )}
              </div>
            )}
        </div>
      )}
    </section>
  );
}
