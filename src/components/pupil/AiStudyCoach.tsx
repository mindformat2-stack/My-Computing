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
import type { Lesson, Unit } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { SpeechButton } from '../shared/SpeechButton';

import owlEmblemImg from '../../assets/images/ai_study_owl_emblem_1796897209252.jpg';

const OWL_EMBLEM_IMG = owlEmblemImg;

interface AiStudyCoachProps {
  lesson: Lesson;
  unit: Unit;
}

export function AiStudyCoach({ lesson, unit }: AiStudyCoachProps) {
  const [questionInput, setQuestionInput] = useState('');
  const [activeMode, setActiveMode] = useState<StudyCoachMode | null>(null);
  const [reply, setReply] = useState<AiStudyCoachResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
    setQuestionInput('');
    setPracticePicked(null);
    setVoicePlaying(false);
  }, [lesson.id]);

  const runCoach = async (mode: StudyCoachMode, customQuestion?: string) => {
    setLoading(true);
    setError(null);
    setActiveMode(mode);
    setPracticePicked(null);
    stopAiStudioAudio();
    setVoicePlaying(false);

    try {
      const data = await askAiStudyCoach({
        mode,
        yearGroup: unit.yearGroup,
        unitTitle: unit.title,
        lessonTitle: lesson.title,
        learningObjective: lesson.learningObjective,
        bigIdea: lesson.homePack?.bigIdea,
        question: customQuestion,
      });
      setReply(data);
      magicSoundFx.playTap();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the AI Study Coach right now.');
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
      setError(err instanceof Error ? err.message : 'AI studio voice is unavailable right now.');
    }
  };

  return (
    <section className="studio-card lesson-frame-vermilion p-5 sm:p-6 space-y-5 bg-gradient-to-br from-[#E04E32]/5 via-white to-[#D98A16]/5 no-print">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {!imgFailed ? (
            <img
              src={OWL_EMBLEM_IMG}
              alt="Owlbert AI Computing Study Coach"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-14 w-14 rounded-2xl border-2 border-indigo-300 object-cover shadow-xs shrink-0"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-indigo-300 bg-indigo-900 text-amber-300 shrink-0">
              <Sparkles className="h-6 w-6" />
            </div>
          )}
          <div>
            <div className="text-xs font-bold text-indigo-800">
              AI Computing Study Coach · {unit.yearGroup}
            </div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              Ask Owlbert About “{lesson.title}”
            </h3>
            <p className="text-xs text-slate-600">
              Tap a quick helper below or ask your own Computing question for a child-friendly explanation.
            </p>
          </div>
        </div>
      </div>

      {/* Quick One-Tap AI Helper Buttons */}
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
          <input
            type="text"
            maxLength={220}
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={`Ask Owlbert a question about ${lesson.title}…`}
            className="studio-input w-full pl-10 bg-white text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !questionInput.trim()}
          className="studio-btn-primary text-xs px-4 py-2.5 whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Ask Owlbert
        </button>
      </form>

      {/* Loading State */}
      {loading && (
        <div className="flex items-center gap-3 rounded-xl border-2 border-indigo-200 bg-white px-4 py-4 text-sm font-semibold text-indigo-900">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-700 shrink-0" />
          <span>Owlbert is crafting a friendly {unit.yearGroup} explanation for you…</span>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900">
          {error}
        </div>
      )}

      {/* Structured AI Response Card */}
      {reply && !loading && (
        <div className="rounded-2xl border-2 border-indigo-300 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <h4 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
              {reply.headline}
            </h4>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={voiceLoading}
                onClick={handleListenAiVoice}
                className="studio-btn-accent text-xs px-3 py-1.5"
              >
                {voiceLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : voicePlaying ? (
                  <Square className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                {voiceLoading ? 'Preparing…' : voicePlaying ? 'Stop Voice' : 'AI Voice'}
              </button>
              <SpeechButton
                text={`${reply.headline}. ${reply.explanation}. ${reply.goldenTakeaway}`}
                label="Quick browser read-aloud"
              />
            </div>
          </div>

          <p className="text-sm sm:text-base leading-relaxed text-slate-700">
            {reply.explanation}
          </p>

          {reply.bulletPoints && reply.bulletPoints.length > 0 && (
            <ul className="space-y-2">
              {reply.bulletPoints.map((pt, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-800 font-mono text-[11px] font-bold text-white mt-0.5">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{pt}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border-2 border-amber-300 bg-amber-50/80 px-4 py-3 text-sm text-amber-950">
            <Lightbulb className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Golden Takeaway: </strong>
              {reply.goldenTakeaway}
            </div>
          </div>

          {/* Optional Interactive Warm-Up Practice Question */}
          {reply.practiceQuestion &&
            reply.practiceQuestion.options &&
            reply.practiceQuestion.options.length >= 2 && (
              <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
                <div className="text-xs font-extrabold text-indigo-900">
                  Quick Warm-Up Question from Owlbert
                </div>
                <p className="font-display text-sm sm:text-base font-bold text-slate-900">
                  {reply.practiceQuestion.prompt}
                </p>
                <div className="space-y-2">
                  {reply.practiceQuestion.options.map((opt, idx) => {
                    const answered = practicePicked !== null;
                    const isRight = idx === reply.practiceQuestion?.correctIndex;
                    const isChosen = practicePicked === idx;

                    let cls =
                      'border-slate-400 bg-white text-slate-900 hover:border-indigo-800 hover:bg-indigo-50';
                    if (answered) {
                      if (isRight) cls = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                      else if (isChosen) cls = 'border-rose-500 bg-rose-50 text-rose-950';
                      else cls = 'border-slate-200 bg-slate-100 text-slate-400';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={answered}
                        onClick={() => {
                          setPracticePicked(idx);
                          if (isRight) magicSoundFx.playSpellMatch(2);
                          else magicSoundFx.playGentleMiss();
                        }}
                        className={`flex w-full items-start gap-2.5 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-bold transition-all ${cls}`}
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
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800">
                    {practicePicked === reply.practiceQuestion.correctIndex ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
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
