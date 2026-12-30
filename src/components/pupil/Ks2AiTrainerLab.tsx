import {
  AlertTriangle,
  Award,
  Brain,
  CheckCircle2,
  FlaskConical,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { Student } from '../../types/afl';
import {
  KS2_AI_MISSIONS,
  trainAndClassifyKs2Ai,
  type AiTrainingExample,
} from '../../utils/ks2ExcellenceEngine';

interface Ks2AiTrainerLabProps {
  student?: Student;
}

function buildStarterExamples(missionId: string): AiTrainingExample[] {
  const mission = KS2_AI_MISSIONS.find((m) => m.id === missionId) ?? KS2_AI_MISSIONS[0];
  const list: AiTrainingExample[] = [];
  for (const label of mission.labels) {
    label.starterExamples.forEach((txt, idx) => {
      list.push({
        id: `${mission.id}_${label.id}_${idx}`,
        labelId: label.id,
        text: txt,
      });
    });
  }
  return list;
}

/**
 * Interactive 100% client-side KS2 AI & Machine Learning Training Sandbox.
 * Teaches supervised learning, labelled training data, confidence scores, and Data Bias.
 */
export function Ks2AiTrainerLab({ student }: Ks2AiTrainerLabProps) {
  const progress = useAfLSelector((d) =>
    student ? d.settings.schedule.bebrasProgress?.[student.code] : undefined
  );

  const [missionId, setMissionId] = useState<string>(KS2_AI_MISSIONS[0].id);
  const [examplesByMission, setExamplesByMission] = useState<
    Record<string, AiTrainingExample[]>
  >(() => ({
    [KS2_AI_MISSIONS[0].id]: buildStarterExamples(KS2_AI_MISSIONS[0].id),
  }));
  const [newExampleByLabel, setNewExampleByLabel] = useState<Record<string, string>>({});
  const [testInput, setTestInput] = useState<string>(KS2_AI_MISSIONS[0].testCases[0].prompt);
  const [biasExperimentTriggered, setBiasExperimentTriggered] = useState(false);
  const [missionResult, setMissionResult] = useState<{
    passed: number;
    total: number;
  } | null>(null);

  const mission =
    KS2_AI_MISSIONS.find((m) => m.id === missionId) ?? KS2_AI_MISSIONS[0];
  const examples = examplesByMission[mission.id] ?? buildStarterExamples(mission.id);

  const setMissionExamples = (next: AiTrainingExample[]) => {
    setExamplesByMission((prev) => ({ ...prev, [mission.id]: next }));
  };

  const handleSelectMission = (nextId: string) => {
    setMissionId(nextId);
    setMissionResult(null);
    const nextMission = KS2_AI_MISSIONS.find((m) => m.id === nextId) ?? KS2_AI_MISSIONS[0];
    setTestInput(nextMission.testCases[0]?.prompt ?? '');
    setExamplesByMission((prev) =>
      prev[nextId] ? prev : { ...prev, [nextId]: buildStarterExamples(nextId) }
    );
  };

  const handleAddExample = (labelId: string) => {
    const raw = (newExampleByLabel[labelId] ?? '').trim();
    if (!raw) return;
    setMissionExamples([
      ...examples,
      {
        id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        labelId,
        text: raw.slice(0, 80),
      },
    ]);
    setNewExampleByLabel((prev) => ({ ...prev, [labelId]: '' }));
  };

  const handleDeleteExample = (exId: string) => {
    setMissionExamples(examples.filter((e) => e.id !== exId));
  };

  const handleTriggerBiasExperiment = () => {
    const firstLabel = mission.labels[0];
    const lastLabel = mission.labels[mission.labels.length - 1];
    const kept = examples.filter((e) => e.labelId !== lastLabel.id);
    const oneLast = examples.find((e) => e.labelId === lastLabel.id);
    const skewed: AiTrainingExample[] = [
      ...kept,
      {
        id: `bias_extra_1_${Date.now()}`,
        labelId: firstLabel.id,
        text: `${firstLabel.starterExamples[0] ?? 'example'} extra`,
      },
      {
        id: `bias_extra_2_${Date.now()}`,
        labelId: firstLabel.id,
        text: `${firstLabel.starterExamples[1] ?? 'sample'} extra`,
      },
      ...(oneLast ? [oneLast] : []),
    ];
    setMissionExamples(skewed);
    setBiasExperimentTriggered(true);
    if (student) {
      dataService.recordPupilAiLabMilestone(student.code, mission.id, true);
    }
  };

  const handleResetMission = () => {
    setMissionExamples(buildStarterExamples(mission.id));
    setMissionResult(null);
  };

  const prediction = useMemo(
    () => trainAndClassifyKs2Ai(mission.labels, examples, testInput),
    [mission.labels, examples, testInput]
  );

  const handleVerifyMission = () => {
    let passed = 0;
    for (const tc of mission.testCases) {
      const res = trainAndClassifyKs2Ai(mission.labels, examples, tc.prompt);
      if (res.predictedLabelId === tc.expectedLabelId) passed += 1;
    }
    setMissionResult({ passed, total: mission.testCases.length });
    if (student && passed === mission.testCases.length) {
      dataService.recordPupilAiLabMilestone(student.code, mission.id, biasExperimentTriggered);
    }
  };

  const predictedLabel = mission.labels.find((l) => l.id === prediction.predictedLabelId);

  return (
    <div className="space-y-4">
      {/* Header & Mission Switcher */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
              <Brain className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                KS2 AI &amp; Machine Learning Trainer Lab
              </h2>
              <p className="text-xs text-slate-600">
                Train a real on-device classifier with labelled examples, inspect how AI calculates confidence, and test how Data Bias changes predictions.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700 tabular-nums">
              Missions Passed: {progress?.aiMissionsCompleted?.length ?? 0}/{KS2_AI_MISSIONS.length}
            </span>
            {(progress?.aiBiasDetectiveEarned || biasExperimentTriggered) && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-900">
                <Award className="h-3.5 w-3.5" />
                AI Bias Detective
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {KS2_AI_MISSIONS.map((m) => {
            const active = m.id === mission.id;
            const done = progress?.aiMissionsCompleted?.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMission(m.id)}
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                {m.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Two-Zone Educational Simulation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Zone 1: Training Data Buckets (Left 7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-extrabold text-slate-900">
                Step 1: Labelled Training Data ({examples.length} examples)
              </h3>
              <p className="text-xs text-slate-600">{mission.scenario}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTriggerBiasExperiment}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-extrabold text-amber-900 hover:bg-amber-100"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Run Bias Experiment
              </button>
              <button
                type="button"
                onClick={handleResetMission}
                className="min-h-[36px] inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                title="Reset balanced starter data"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {prediction.biasWarning && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
              <div>
                <p className="font-extrabold">{prediction.biasWarning}</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Good AI engineers check that every category has fair, balanced examples before trusting a model.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mission.labels.map((label) => {
              const bucket = examples.filter((e) => e.labelId === label.id);
              return (
                <div
                  key={label.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: label.colourHex }}
                      />
                      {label.name}
                    </span>
                    <span className="text-xs font-bold text-slate-500 tabular-nums">
                      {bucket.length} examples
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                    {bucket.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                      >
                        <span className="truncate">{ex.text}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteExample(ex.id)}
                          aria-label={`Remove training example ${ex.text}`}
                          className="text-slate-400 hover:text-red-600 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-1.5">
                    <input aria-label="New Example By Label"
                      type="text"
                      value={newExampleByLabel[label.id] ?? ''}
                      onChange={(e) =>
                        setNewExampleByLabel((prev) => ({
                          ...prev,
                          [label.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddExample(label.id);
                        }
                      }}
                      placeholder={`Add ${label.name} example...`}
                      className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddExample(label.id)}
                      aria-label={`Add training example to ${label.name}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Zone 2: Live Prediction & Explainability Console (Right 5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
          <div>
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              Step 2: Test Your Trained AI
            </h3>
            <p className="text-xs text-slate-600">
              Type a new item or message to inspect what the AI predicts and which words influenced it.
            </p>
          </div>

          <div className="space-y-2">
            <input aria-label="Type a new test phrase"
              type="text"
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="Type a new test phrase..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            <div className="flex flex-wrap gap-1.5">
              {mission.testCases.map((tc) => (
                <button
                  key={tc.prompt}
                  type="button"
                  onClick={() => setTestInput(tc.prompt)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:border-indigo-200"
                >
                  Try: &ldquo;{tc.prompt}&rdquo;
                </button>
              ))}
            </div>
          </div>

          {/* Prediction Result Card */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                AI Decision
              </span>
              <span className="font-display text-sm font-extrabold text-slate-900">
                {predictedLabel?.name ?? '—'}
              </span>
            </div>

            <div className="space-y-2">
              {prediction.scores.map((sc) => {
                const lbl = mission.labels.find((l) => l.id === sc.labelId);
                return (
                  <div key={sc.labelId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">{lbl?.name}</span>
                      <span className="font-extrabold text-slate-900 tabular-nums">
                        {sc.confidencePct}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white border border-slate-200">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${sc.confidencePct}%`,
                          backgroundColor: lbl?.colourHex ?? '#4F46E5',
                        }}
                      />
                    </div>
                    {sc.matchedTokens.length > 0 && (
                      <p className="text-xs text-slate-600">
                        Matched words:{' '}
                        <span className="font-mono font-bold text-indigo-800">
                          {sc.matchedTokens.join(', ')}
                        </span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mission Test Suite Button */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleVerifyMission}
              className="studio-btn-primary w-full min-h-[44px] text-xs"
            >
              <Sparkles className="h-4 w-4" />
              Run Mission Accuracy Test ({mission.testCases.length} checks)
            </button>

            {missionResult && (
              <div
                className={`rounded-xl border px-3 py-2.5 text-xs font-bold flex items-center gap-2 ${
                  missionResult.passed === missionResult.total
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {missionResult.passed === missionResult.total
                  ? `Brilliant! Your AI passed all ${missionResult.total}/${missionResult.total} mission tests!`
                  : `Passed ${missionResult.passed}/${missionResult.total}. Add clearer examples to the weaker class and test again!`}
              </div>
            )}

            <p className="text-xs text-slate-500 leading-relaxed">
              <strong>Big Idea:</strong> {mission.biasHint}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
