import React, { useState } from "react";
import { getPupilHint } from "../utils/superAgentClient";

const HINT_STEPS = [
  { step: 1, title: "Step 1: Concept Clue" },
  { step: 2, title: "Step 2: Where to Look" },
  { step: 3, title: "Step 3: Debug Check" },
];

export default function PupilHintDrawer({
  isOpen,
  onClose,
  yearGroup = "Year 4",
  unitTitle = "Repetition in Games",
  lessonObjective = "Use a count-controlled loop to repeat actions",
  unitAccentClass = "bg-blue-800",
}) {
  const [question, setQuestion] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [hintText, setHintText] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const requestStepHint = async (stepNumber) => {
    const cleanQ = question.trim();
    if (!cleanQ) return;
    setCurrentStep(stepNumber);
    setLoading(true);
    try {
      const hint = await getPupilHint({
        yearGroup,
        unitTitle,
        lessonObjective,
        pupilQuestion: cleanQ,
        hintStep: stepNumber,
      });
      setHintText(hint);
    } catch (_) {
      setHintText("Check your blocks carefully and test one step at a time, or raise your hand for your teacher.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-4">
      <section
        aria-label="Computing Lesson Hint Helper"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden"
      >
        <header className={`flex items-center justify-between px-5 py-4 text-white ${unitAccentClass}`}>
          <div>
            <h2 className="text-base font-bold">Lesson Hint Helper</h2>
            <p className="text-xs opacity-90">
              {yearGroup} • {unitTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 px-4 text-sm font-bold text-white hover:bg-white/25"
          >
            Done
          </button>
        </header>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="block text-xs font-bold uppercase text-slate-500">Today&apos;s Goal</span>
            <p className="text-sm font-semibold text-slate-900 mt-0.5">{lessonObjective}</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pupil-question-input" className="block text-sm font-bold text-slate-800">
              What are you stuck on?
            </label>
            <textarea
              id="pupil-question-input"
              rows={2}
              maxLength={400}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. My sprite keeps moving off the screen and won't turn around..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {HINT_STEPS.map((item) => (
              <button
                key={item.step}
                type="button"
                disabled={loading || !question.trim()}
                onClick={() => requestStepHint(item.step)}
                className={`min-h-[48px] rounded-xl px-2 text-xs font-bold transition disabled:opacity-40 ${
                  currentStep === item.step && hintText
                    ? `${unitAccentClass} text-white shadow-xs`
                    : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                }`}
              >
                {item.title}
              </button>
            ))}
          </div>

          <div className="min-h-[96px] rounded-xl border border-blue-200 bg-blue-50 p-4 flex items-center">
            {loading ? (
              <p className="text-sm font-semibold text-blue-900">Thinking of a helpful clue...</p>
            ) : hintText ? (
              <p className="text-sm leading-relaxed font-medium text-slate-900">{hintText}</p>
            ) : (
              <p className="text-xs text-slate-600">
                Type what you are trying to make happen above, then tap <strong>Step 1: Concept Clue</strong> to get started.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
