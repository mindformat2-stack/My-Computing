import { CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import safetyPosterImg from '../../assets/images/ks2_online_safety_shield_1796934560323.jpg';
import { dataService } from '../../services/dataService';
import { shuffleQuestionOptionsDeterministic } from '../../utils/answerShuffle';
import { SpeechButton } from './SpeechButton';

const SAFETY_POSTER_SRC = safetyPosterImg;

interface SafetyScenario {
  id: string;
  pillar: string;
  question: string;
  options: string[];
  correctIndex: number;
  feedback: string;
}

const YEAR3_SAFETY_SCENARIOS: SafetyScenario[] = [
  {
    id: 'privacy',
    pillar: 'Privacy & Pupil Codes',
    question: 'A friend asks to borrow your MyComputing login code and password so they can log in as you. What should you do?',
    options: [
      'Write your personal password on the whiteboard so everyone can use it.',
      'Keep your code private and ask them kindly to use their own.',
    ],
    correctIndex: 1,
    feedback: 'Brilliant! Your login code is private—keeping it safe protects your Computing work and profile.',
  },
  {
    id: 'popup',
    pillar: 'Trusted Adults & Pop-Ups',
    question: 'While researching animals on a lab PC, a flashing pop-up says "You won a free tablet! Click here now!". What is the safest action?',
    options: [
      'Click the flashing prize button quickly before the screen timer ends.',
      'Do not click it—pause and tell your teacher straight away.',
    ],
    correctIndex: 1,
    feedback: 'Spot on! Never click surprise prize pop-ups—always pause and ask a trusted adult.',
  },
  {
    id: 'search',
    pillar: 'Safe Searching & Facts',
    question: 'You read an online post saying "Cats can breathe underwater on Tuesdays". How should a Year 3 Digital Detective check it?',
    options: [
      'Check a trusted school website or ask a teacher first.',
      'Believe it straight away because anything posted online must be true.',
    ],
    correctIndex: 0,
    feedback: 'Great critical thinking! Anyone can post anything online, so smart searchers double-check facts.',
  },
  {
    id: 'kindness',
    pillar: 'Respect & Permission',
    question: 'You want to take a photo of a classmate’s stop-frame model to include in your presentation. What must you do first?',
    options: [
      'Take the photo secretly from across the room without telling them.',
      'Ask your classmate for permission and credit their work.',
    ],
    correctIndex: 1,
    feedback: 'Wonderful Digital Citizenship! Always ask permission and give credit to original creators.',
  },
];

interface Year3OnlineSafetyCharterProps {
  studentCode?: string;
  compact?: boolean;
}

export function Year3OnlineSafetyCharter({
  studentCode,
  compact = false,
}: Year3OnlineSafetyCharterProps) {
  const storageKey = studentCode ? `computecheck_y3_safety_${studentCode}` : null;
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!storageKey) {
      setAnswers({});
      return;
    }
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') setAnswers(parsed);
      } else {
        setAnswers({});
      }
    } catch {
      setAnswers({});
    }
  }, [storageKey]);

  const shuffledScenarios = useMemo(
    () =>
      YEAR3_SAFETY_SCENARIOS.map((sc) => {
        const mixed = shuffleQuestionOptionsDeterministic(
          sc.options,
          sc.correctIndex,
          `y3-safety:${studentCode ?? 'guest'}:${sc.id}`
        );
        return {
          ...sc,
          options: mixed.options,
          correctIndex: mixed.correctIndex,
        };
      }),
    [studentCode]
  );

  const handlePick = (scenarioId: string, optionIdx: number) => {
    const next = { ...answers, [scenarioId]: optionIdx };
    setAnswers(next);
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    }
    if (studentCode) {
      const nextCorrect = shuffledScenarios.filter((s) => next[s.id] === s.correctIndex).length;
      if (nextCorrect === shuffledScenarios.length) {
        dataService.awardActivityReward(studentCode, {
          activityKey: 'y3_online_safety_charter',
          label: 'Year 3 Online Safety Charter Complete',
          coins: 20,
          gems: 1,
          xpBonus: 20,
        });
      }
    }
  };

  const handleReset = () => {
    setAnswers({});
    if (storageKey) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }
    }
  };

  const correctCount = shuffledScenarios.filter(
    (s) => answers[s.id] === s.correctIndex
  ).length;
  const allComplete = correctCount === shuffledScenarios.length;

  return (
    <section className="studio-card lesson-frame-emerald overflow-hidden bg-white">
      {/* Banner Header with Bespoke Digital Citizenship Illustration */}
      <div className={`relative overflow-hidden ${compact ? 'min-h-[130px]' : 'min-h-[175px]'} flex items-end bg-[#063B2E]`}>
        {!imgFailed ? (
          <img
            src={SAFETY_POSTER_SRC}
            alt="Year 3 Digital Citizenship and Online Safety protective shield illustration"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-strand-programming-deep via-strand-systems-deep to-arcade-surface" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/10" />

        <div className="relative z-10 w-full p-5 text-white flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-amber-300">
              Year 3 Term 1 · Digital Citizenship &amp; Safe Searching Check-In
            </p>
            <h2 className="mt-0.5 font-display text-xl font-extrabold text-white">
              NIS West Bay Year 3 Online Safety Charter
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-100 leading-relaxed">
              Complete all 4 safety scenarios to unlock your Year 3 Safe Digital Explorer stamp before exploring networks and the web.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SpeechButton
              text="Welcome to the Year 3 Online Safety Charter. Answer all four safety scenarios to earn your Safe Digital Explorer stamp."
              label="Read Online Safety Charter introduction aloud"
            />
          </div>
        </div>
      </div>

      {/* Progress Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-strand-programming-tint/60 px-5 py-3 text-xs">
        <div className="flex items-center gap-2 font-bold text-strand-programming-deep tabular-nums">
          <ShieldCheck className="h-4 w-4 text-strand-programming-deep" />
          <span>
            {allComplete
              ? 'Year 3 Safe Digital Explorer Pledge Complete! (4 / 4 Correct)'
              : `Progress: ${correctCount} / ${YEAR3_SAFETY_SCENARIOS.length} Safety Scenarios Mastered`}
          </span>
        </div>
        {Object.keys(answers).length > 0 && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 font-semibold text-strand-programming-deep hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Practise Again
          </button>
        )}
      </div>

      {/* 4 Interactive Scenarios */}
      <div className="p-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        {shuffledScenarios.map((sc, idx) => {
          const picked = answers[sc.id];
          const isCorrect = picked === sc.correctIndex;
          return (
            <div
              key={sc.id}
              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                isCorrect
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-strand-programming-deep">
                  {idx + 1}. {sc.pillar}
                </span>
                {isCorrect && (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Safe Choice
                  </span>
                )}
              </div>

              <p className="text-sm font-semibold text-slate-900 leading-snug">{sc.question}</p>

              <div className="space-y-2">
                {sc.options.map((opt, optIdx) => {
                  const chosen = picked === optIdx;
                  const rightChoice = optIdx === sc.correctIndex;
                  let cls =
                    'border-slate-300 bg-white text-slate-800 hover:border-strand-programming hover:bg-strand-programming-tint/50';
                  if (chosen && rightChoice) {
                    cls = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold';
                  } else if (chosen && !rightChoice) {
                    cls = 'border-amber-500 bg-amber-50 text-amber-950';
                  }
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handlePick(sc.id, optIdx)}
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs leading-relaxed transition-colors ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {picked !== undefined && (
                <p
                  className={`text-xs leading-relaxed ${
                    isCorrect ? 'text-emerald-900 font-medium' : 'text-amber-900 font-medium'
                  }`}
                >
                  {isCorrect
                    ? sc.feedback
                    : 'Not quite — think about staying safe, private, and respectful, and try the other choice!'}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
