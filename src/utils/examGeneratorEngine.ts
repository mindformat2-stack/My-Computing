import { getPrimmTraceForUnit } from '../data/unitParsonsAndTraceBank';
import type {
  AfLDatabase,
  ExamQuestion,
  PracticalRubricCriterion,
  SavedExamPaper,
  TermId,
  Unit,
  YearGroup,
} from '../types/afl';
import { isBugQuestion, isQuizQuestion } from './aflHelpers';
import { shuffleQuestionOptions } from './answerShuffle';
import { escapePrintHtml } from './printHelper';

export interface GenerateExamParams {
  db: AfLDatabase;
  yearGroup: YearGroup;
  scope: 'unit' | 'term' | 'year';
  term?: TermId;
  unitId?: string;
  examType: 'theoretical' | 'practical' | 'combined';
  tier: 'foundation' | 'core' | 'stretch' | 'mixed';
  durationMinutes?: number;
  createdBy: string;
}

function buildPracticalBriefForUnits(
  units: Unit[],
  yearGroup: YearGroup,
  tier: GenerateExamParams['tier']
): NonNullable<SavedExamPaper['practicalBrief']> {
  const primary = units[0];
  const tool = primary?.softwareTool || 'MyComputing Interactive Lab';
  const focusTitle =
    units.length === 1
      ? `${primary.title} — Practical Lab Assessment`
      : `${yearGroup} Computing Practical Showcase (${units.map((u) => u.title).slice(0, 2).join(' + ')})`;

  const tierScaffold =
    tier === 'foundation'
      ? 'Use the structured step checklist and Word Wall support cards provided on your desk.'
      : tier === 'stretch'
        ? 'Design an original solution, optimise efficiency with loops/selection/formulas, and document one bug you fixed.'
        : 'Follow the design brief carefully, test every feature, and check your finished work against the checklist.';

  const rubric: PracticalRubricCriterion[] = [
    {
      id: 'rub_plan',
      criterion: 'Planning & Purposeful Design',
      maxMarks: 5,
      emerging: '1–2 marks: Basic layout or simple starting steps with teacher prompting.',
      expected: '3–4 marks: Clear, logical design matched to the brief and intended audience.',
      greaterDepth: '5 marks: Thoughtful, well-structured design with clear justification and refinements.',
    },
    {
      id: 'rub_skills',
      criterion: `Core Technical Skills (${tool})`,
      maxMarks: 8,
      emerging: '1–3 marks: Uses 1–2 basic tools/blocks with occasional guidance.',
      expected: '4–6 marks: Independently applies all key tools, sequences, or structures taught in the unit.',
      greaterDepth: '7–8 marks: Combines advanced features smoothly with high precision and efficiency.',
    },
    {
      id: 'rub_debug',
      criterion: 'Testing, Accuracy & Debugging',
      maxMarks: 5,
      emerging: '1–2 marks: Spots obvious errors when prompted.',
      expected: '3–4 marks: Tests work systematically and fixes errors independently.',
      greaterDepth: '5 marks: Predicts edge cases, verifies every output, and explains how a bug was resolved.',
    },
    {
      id: 'rub_safety',
      criterion: 'Digital Citizenship, Saving & File Hygiene',
      maxMarks: 3,
      emerging: '1 mark: Saves work with reminder.',
      expected: '2 marks: Uses clear file naming, respectful content, and safe online habits.',
      greaterDepth: '3 marks: Models exemplary copyright/safety awareness and organised portfolio saving.',
    },
    {
      id: 'rub_eval',
      criterion: 'Evaluation & Computing Vocabulary',
      maxMarks: 4,
      emerging: '1 mark: Gives a simple comment about what they made.',
      expected: '2–3 marks: Uses key unit vocabulary to explain one strength and one improvement.',
      greaterDepth: '4 marks: Critically evaluates effectiveness using accurate KS2 technical terminology.',
    },
  ];

  return {
    scenarioTitle: focusTitle,
    softwareTool: tool,
    instructions: [
      `Open ${tool} (or the matching interactive lab inside MyComputing).`,
      `Build a complete digital artefact demonstrating the core skills from ${units.map((u) => u.title).join(', ')}.`,
      tierScaffold,
      'Test your work from start to finish and fix any unexpected behaviour before saving.',
      'Save your finished file clearly as: YourName_Class_ComputingExam and submit your visual snapshot.',
    ],
    checklist: [
      `All core ${primary?.strand || 'Computing'} features work reliably without errors.`,
      'Clear, readable layout / organised code or data structure.',
      'At least two key unit vocabulary concepts clearly demonstrated.',
      'Work saved safely and verified by the teacher.',
    ],
    extensionChallenge:
      'Greater Depth Stretch: Add an extra interactive feature, accessibility improvement, or optimisation — and write two sentences explaining how it improves the user experience.',
    rubric,
    totalPracticalMarks: 25,
  };
}

export function generateExamPaper(params: GenerateExamParams): SavedExamPaper {
  const { db, yearGroup, scope, term, unitId, examType, tier, createdBy } = params;
  const targetUnits = db.units.filter((u) => {
    if (u.isArchived || u.yearGroup !== yearGroup) return false;
    if (scope === 'unit' && unitId) return u.id === unitId;
    if (scope === 'term' && term) return u.term === term;
    return true;
  });
  const effectiveUnits =
    targetUnits.length > 0
      ? targetUnits
      : db.units.filter((u) => !u.isArchived && u.yearGroup === yearGroup).slice(0, 1);

  const unitIds = effectiveUnits.map((u) => u.id);
  const unitLessons = db.lessons.filter((l) => unitIds.includes(l.unitId));

  const theoreticalQuestions: ExamQuestion[] = [];
  let lastCorrectIdx: number | undefined;
  const maxMcq = examType === 'combined' ? 6 : scope === 'year' ? 12 : 8;

  if (examType === 'theoretical' || examType === 'combined') {
    // 1. Pull real curriculum MCQs + custom teacher questions with fresh anti-streak Fisher-Yates shuffle
    const mcqPool: Array<{
      id: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      topicTag: string;
    }> = [];

    for (const lesson of unitLessons) {
      const unitTitle = effectiveUnits.find((u) => u.id === lesson.unitId)?.title ?? yearGroup;
      const customQs = (db.settings.schedule.customQuestionsByLesson?.[lesson.id] ?? []).filter(
        (q) => q.active
      );
      for (const cq of customQs) {
        mcqPool.push({
          id: `ex_cq_${cq.id}`,
          prompt: cq.prompt,
          options: cq.options,
          correctIndex: cq.correctIndex,
          explanation: cq.misconceptionTag
            ? `Addresses misconception: ${cq.misconceptionTag} (${cq.bloomLevel}).`
            : `Teacher-authored ${cq.bloomLevel} question.`,
          topicTag: unitTitle,
        });
      }
      for (const item of lesson.gameData) {
        if (isQuizQuestion(item)) {
          mcqPool.push({
            id: `ex_q_${item.id}`,
            prompt: item.prompt,
            options: item.options,
            correctIndex: item.correctIndex,
            explanation: item.explanation,
            topicTag: unitTitle,
          });
        }
      }
    }

    // Randomise pool selection so repeated generations produce fresh papers
    const shuffledPool = [...mcqPool].sort(() => Math.random() - 0.5);
    for (const raw of shuffledPool.slice(0, maxMcq)) {
      const shuf = shuffleQuestionOptions(raw.options, raw.correctIndex, lastCorrectIdx);
      lastCorrectIdx = shuf.correctIndex;
      theoreticalQuestions.push({
        id: `${raw.id}_${Date.now()}_${theoreticalQuestions.length}`,
        section: 'mcq',
        prompt: raw.prompt,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        modelAnswer: `${String.fromCharCode(65 + shuf.correctIndex)}. ${shuf.options[shuf.correctIndex]} — ${raw.explanation}`,
        marks: 1,
        topicTag: raw.topicTag,
        bloomLevel: 'Remember',
      });
    }

    // 2. Add PRIMM Trace / Spot-the-Bug reasoning question(s)
    for (const u of effectiveUnits.slice(0, 2)) {
      const trace = getPrimmTraceForUnit(u.id);
      if (trace) {
        const shuf = shuffleQuestionOptions(trace.options, trace.correctIndex, lastCorrectIdx);
        lastCorrectIdx = shuf.correctIndex;
        theoreticalQuestions.push({
          id: `ex_trace_${u.id}_${Date.now()}`,
          section: 'trace-debug',
          prompt: trace.question,
          codeSnippet: trace.codeLines.join('\n'),
          options: shuf.options,
          correctIndex: shuf.correctIndex,
          modelAnswer: `${String.fromCharCode(65 + shuf.correctIndex)}. ${shuf.options[shuf.correctIndex]} — ${trace.explanation}`,
          marks: 2,
          topicTag: u.title,
          bloomLevel: 'Analyse',
        });
      } else {
        const bugLesson = unitLessons.find(
          (l) => l.unitId === u.id && l.gameData.some(isBugQuestion)
        );
        const bug = bugLesson?.gameData.find(isBugQuestion);
        if (bug) {
          const shuf = shuffleQuestionOptions(
            bug.reasonOptions,
            bug.correctReasonIndex,
            lastCorrectIdx
          );
          lastCorrectIdx = shuf.correctIndex;
          theoreticalQuestions.push({
            id: `ex_bug_${u.id}_${Date.now()}`,
            section: 'trace-debug',
            prompt: `${bug.prompt} (Look closely at line ${bug.bugLineIndex + 1})`,
            codeSnippet: bug.codeLines.map((ln, idx) => `${idx + 1}. ${ln}`).join('\n'),
            options: shuf.options,
            correctIndex: shuf.correctIndex,
            modelAnswer: `Line ${bug.bugLineIndex + 1} (${bug.codeLines[bug.bugLineIndex]}): ${shuf.options[shuf.correctIndex]}. ${bug.explanation}`,
            marks: 2,
            topicTag: u.title,
            bloomLevel: 'Analyse',
          });
        }
      }
    }

    // 3. Add structured Short-Answer questions drawn from Unit Word Walls & Objectives
    const shortCount = examType === 'combined' ? 2 : 4;
    const vocabCandidates = effectiveUnits.flatMap((u) =>
      (u.wordWall ?? []).slice(0, 3).map((w) => ({ unitTitle: u.title, term: w.term, def: w.definition }))
    );
    for (const v of vocabCandidates.slice(0, shortCount)) {
      theoreticalQuestions.push({
        id: `ex_short_${Date.now()}_${theoreticalQuestions.length}`,
        section: 'short-answer',
        prompt: `In your own words, explain what "${v.term}" means in ${v.unitTitle} and give one example of how it is used in Computing.`,
        modelAnswer: `1 mark for accurate definition (${v.def}); 1 mark for a valid classroom or real-world Computing example.`,
        marks: 2,
        topicTag: v.unitTitle,
        bloomLevel: 'Understand',
      });
    }
  }

  const practicalBrief =
    examType === 'practical' || examType === 'combined'
      ? buildPracticalBriefForUnits(effectiveUnits, yearGroup, tier)
      : undefined;

  const theoryMarks = theoreticalQuestions.reduce((sum, q) => sum + q.marks, 0);
  const practicalMarks = practicalBrief?.totalPracticalMarks ?? 0;
  const totalMarks = theoryMarks + practicalMarks;

  const scopeLabel =
    scope === 'unit'
      ? effectiveUnits[0]?.title ?? 'Unit'
      : scope === 'term'
        ? `${term ?? 'Term 1'} Assessment`
        : 'End-of-Year Assessment';
  const typeLabel =
    examType === 'theoretical'
      ? 'Theoretical Exam'
      : examType === 'practical'
        ? 'Practical Lab Exam'
        : 'Combined Theory & Practical Exam';

  return {
    id: `exam_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    title: `${yearGroup} Computing ${typeLabel} — ${scopeLabel}`,
    examType,
    scope,
    yearGroup,
    term,
    unitIds,
    tier,
    durationMinutes:
      params.durationMinutes ?? (examType === 'combined' ? 50 : examType === 'practical' ? 40 : 35),
    totalMarks,
    theoreticalQuestions,
    practicalBrief,
    createdBy,
    createdAt: new Date().toISOString(),
  };
}

export function buildExamPupilHtml(exam: SavedExamPaper): string {
  const theoryHtml =
    exam.theoreticalQuestions.length > 0
      ? `
      <h2 style="font-size:15px;color:#1E3A8A;border-bottom:2px solid #2554D4;padding-bottom:4px;margin-top:18px;">
        Section A: Theoretical Knowledge &amp; Reasoning (${exam.theoreticalQuestions.reduce((s, q) => s + q.marks, 0)} Marks)
      </h2>
      ${exam.theoreticalQuestions
        .map((q, idx) => {
          const codeHtml = q.codeSnippet
            ? `<pre style="background:#F8FAFC;border:1px solid #CBD5E1;padding:8px 10px;border-radius:6px;font-family:monospace;font-size:12px;margin:6px 0;">${escapePrintHtml(q.codeSnippet)}</pre>`
            : '';
          const optionsHtml =
            q.options && q.options.length > 0
              ? `<div style="margin-top:6px;padding-left:14px;">${q.options
                  .map(
                    (opt, oi) =>
                      `<div style="margin:4px 0;"><strong>${String.fromCharCode(65 + oi)}.</strong> ${escapePrintHtml(opt)}</div>`
                  )
                  .join('')}</div>`
              : `<div style="margin-top:10px;border-bottom:1px solid #94A3B8;height:22px;"></div>
                 <div style="margin-top:10px;border-bottom:1px solid #94A3B8;height:22px;"></div>
                 <div style="margin-top:10px;border-bottom:1px solid #94A3B8;height:22px;"></div>`;
          return `
            <div style="margin:12px 0;padding:10px 12px;border:1px solid #E2E8F0;border-radius:8px;page-break-inside:avoid;">
              <div style="display:flex;justify-content:space-between;gap:8px;">
                <div style="font-weight:700;">Q${idx + 1}. ${escapePrintHtml(q.prompt)}</div>
                <div style="font-weight:700;color:#475569;white-space:nowrap;">[${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}]</div>
              </div>
              ${codeHtml}
              ${optionsHtml}
            </div>
          `;
        })
        .join('')}
    `
      : '';

  const practicalHtml = exam.practicalBrief
    ? `
      <h2 style="font-size:15px;color:#0B6650;border-bottom:2px solid #0F8B6D;padding-bottom:4px;margin-top:20px;">
        ${exam.theoreticalQuestions.length > 0 ? 'Section B' : 'Section A'}: Practical Computing Lab Task (${exam.practicalBrief.totalPracticalMarks} Marks)
      </h2>
      <p style="margin:8px 0;"><strong>Task:</strong> ${escapePrintHtml(exam.practicalBrief.scenarioTitle)} · <strong>Tool:</strong> ${escapePrintHtml(exam.practicalBrief.softwareTool)}</p>
      <ol style="padding-left:20px;margin:8px 0;">
        ${exam.practicalBrief.instructions.map((s) => `<li style="margin-bottom:5px;">${escapePrintHtml(s)}</li>`).join('')}
      </ol>
      <div style="background:#ECFBF6;border:1px solid #0F8B6D;border-radius:8px;padding:10px 12px;margin-top:10px;">
        <strong>Success Checklist (Tick before saving):</strong>
        <ul style="list-style:none;padding-left:0;margin:6px 0 0;">
          ${exam.practicalBrief.checklist.map((c) => `<li style="margin-bottom:4px;">☐ ${escapePrintHtml(c)}</li>`).join('')}
        </ul>
      </div>
      <p style="margin-top:10px;font-size:12px;color:#9A5D0A;"><strong>${escapePrintHtml(exam.practicalBrief.extensionChallenge)}</strong></p>
    `
    : '';

  return `
    <div style="font-family:Inter,Calibri,Arial,sans-serif;color:#111827;padding:14px;line-height:1.45;">
      <div style="border-bottom:3px solid #1E3A8A;padding-bottom:10px;margin-bottom:12px;">
        <div style="font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#2554D4;">
          Newton International School West Bay · KS2 Computing Standalone Summative Assessment
        </div>
        <h1 style="margin:4px 0 6px;font-size:20px;">${escapePrintHtml(exam.title)}</h1>
        <div style="display:flex;flex-wrap:wrap;gap:16px;font-size:12px;font-weight:600;">
          <span>Time Allowed: ${exam.durationMinutes} Minutes</span>
          <span>Total Marks: ${exam.totalMarks}</span>
          <span>Tier: ${escapePrintHtml(exam.tier.toUpperCase())}</span>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:12px;">
        <tr>
          <td style="border:1px solid #94A3B8;padding:8px;width:45%;"><strong>Pupil Name:</strong> _______________________</td>
          <td style="border:1px solid #94A3B8;padding:8px;width:25%;"><strong>Class:</strong> _________</td>
          <td style="border:1px solid #94A3B8;padding:8px;width:30%;"><strong>Score:</strong> _____ / ${exam.totalMarks}</td>
        </tr>
      </table>

      ${theoryHtml}
      ${practicalHtml}
    </div>
  `;
}

export function buildExamMarkSchemeHtml(exam: SavedExamPaper): string {
  const theoryKey =
    exam.theoreticalQuestions.length > 0
      ? `
      <h2 style="font-size:15px;color:#B91C1C;border-bottom:2px solid #E04E32;padding-bottom:4px;">
        Confidential Teacher Mark Scheme — Theoretical Section
      </h2>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:8px;">
        <thead>
          <tr style="background:#FFF1EE;">
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Q#</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Question / Topic</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Accepted Answer &amp; Marking Guidance</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:center;">Marks</th>
          </tr>
        </thead>
        <tbody>
          ${exam.theoreticalQuestions
            .map(
              (q, i) => `
              <tr>
                <td style="border:1px solid #CBD5E1;padding:6px;font-weight:700;">Q${i + 1}</td>
                <td style="border:1px solid #CBD5E1;padding:6px;">${escapePrintHtml(q.prompt)}<br/><span style="font-size:10px;color:#64748B;">${escapePrintHtml(q.topicTag)} · ${q.bloomLevel}</span></td>
                <td style="border:1px solid #CBD5E1;padding:6px;color:#065F46;font-weight:600;">${escapePrintHtml(q.modelAnswer)}</td>
                <td style="border:1px solid #CBD5E1;padding:6px;text-align:center;font-weight:700;">${q.marks}</td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `
      : '';

  const rubricKey = exam.practicalBrief
    ? `
      <h2 style="font-size:15px;color:#0B6650;border-bottom:2px solid #0F8B6D;padding-bottom:4px;margin-top:18px;">
        Practical Marking Rubric (${exam.practicalBrief.totalPracticalMarks} Marks)
      </h2>
      <table style="width:100%;border-collapse:collapse;font-size:11px;margin-top:8px;">
        <thead>
          <tr style="background:#ECFBF6;">
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Criterion</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Working Towards</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Expected</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Greater Depth</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:center;">Max</th>
          </tr>
        </thead>
        <tbody>
          ${exam.practicalBrief.rubric
            .map(
              (r) => `
              <tr>
                <td style="border:1px solid #CBD5E1;padding:6px;font-weight:700;">${escapePrintHtml(r.criterion)}</td>
                <td style="border:1px solid #CBD5E1;padding:6px;">${escapePrintHtml(r.emerging)}</td>
                <td style="border:1px solid #CBD5E1;padding:6px;">${escapePrintHtml(r.expected)}</td>
                <td style="border:1px solid #CBD5E1;padding:6px;">${escapePrintHtml(r.greaterDepth)}</td>
                <td style="border:1px solid #CBD5E1;padding:6px;text-align:center;font-weight:700;">/${r.maxMarks}</td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `
    : '';

  return `
    <div style="font-family:Inter,Calibri,Arial,sans-serif;color:#111827;padding:14px;">
      <div style="font-size:11px;font-weight:800;color:#B91C1C;text-transform:uppercase;">
        Confidential — Staff Mark Scheme Only (Do Not Distribute to Pupils)
      </div>
      <h1 style="margin:4px 0 12px;font-size:19px;">${escapePrintHtml(exam.title)} — Mark Scheme</h1>
      ${theoryKey}
      ${rubricKey}
    </div>
  `;
}

export function wrapAsWordDoc(title: string, innerHtml: string): string {
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="en">
<head>
<meta charset="utf-8" />
<title>${escapePrintHtml(title)}</title>
</head>
<body>${innerHtml}</body>
</html>`;
}
