import { getPrimmTraceForUnit, getUnitParsonsPuzzle } from '../data/unitParsonsAndTraceBank';
import type {
  AfLDatabase,
  ExamQuestion,
  ExamQuestionTypesSelection,
  PracticalRubricCriterion,
  SavedExamPaper,
  TermId,
  Unit,
  UploadedSchoolTemplate,
  YearGroup,
} from '../types/afl';
import { isBugQuestion, isMatchPair, isQuizQuestion, isSequenceQuestion } from './aflHelpers';
import { shuffleQuestionOptions } from './answerShuffle';
import { applySchoolTemplateToHtml } from './examTemplateEngine';
import {
  buildHouseStyleFooterHtml,
  buildHouseStyleHeaderHtml,
  buildHouseStylePrintCss,
  HOUSE_STYLE_TOKENS,
} from './ipProtection';
import { escapePrintHtml } from './printHelper';

export interface ExamQuestionTypeMeta {
  key: keyof ExamQuestionTypesSelection;
  label: string;
  marksRange: string;
  bloom: string;
  description: string;
}

export const EXAM_QUESTION_TYPE_CATALOG: ExamQuestionTypeMeta[] = [
  {
    key: 'mcq',
    label: 'Multiple-Choice (A–D)',
    marksRange: '1 mark each',
    bloom: 'Remember',
    description: 'Shuffled A–D recall & concept questions drawn from curriculum units and custom teacher bank.',
  },
  {
    key: 'matching',
    label: 'Key Vocabulary Matching',
    marksRange: '3–4 marks',
    bloom: 'Remember / Understand',
    description: 'Match KS2 Computing keywords from the Unit Word Wall to accurate definitions.',
  },
  {
    key: 'fillBlank',
    label: 'Fill-in-the-Blank (Word Bank)',
    marksRange: '2 marks',
    bloom: 'Remember / EAL Scaffold',
    description: 'Sentence completion with a structured Computing word bank — ideal for Foundation & EAL support.',
  },
  {
    key: 'shortAnswer',
    label: 'Short-Answer Explain ("Why?")',
    marksRange: '2 marks each',
    bloom: 'Understand / Apply',
    description: 'Written explanation & real-world Computing example with lined answer space and keyword mark scheme.',
  },
  {
    key: 'sequence',
    label: 'Algorithm / Step Ordering',
    marksRange: '3 marks',
    bloom: 'Apply',
    description: 'Order jumbled Scratch, algorithm, or digital workflow steps (drawn from 24-unit Parsons puzzles).',
  },
  {
    key: 'debugging',
    label: 'Spot-the-Bug & Code Tracing',
    marksRange: '2–3 marks',
    bloom: 'Analyse',
    description: 'Identify the faulty line or predict variable output using PRIMM Trace & debugging code blocks.',
  },
  {
    key: 'scenario',
    label: 'Online Safety & Digital Literacy Scenario',
    marksRange: '2 marks',
    bloom: 'Apply / Evaluate',
    description: 'Education for a Connected World KS2 scenario covering privacy, copyright, reliability, or strong passwords with mark-scheme guidance.',
  },
];

export const DEFAULT_QUESTION_TYPES_SELECTION: ExamQuestionTypesSelection = {
  mcq: true,
  matching: true,
  fillBlank: true,
  shortAnswer: true,
  sequence: true,
  debugging: true,
  scenario: true,
};

export interface GenerateExamParams {
  db: AfLDatabase;
  yearGroup: YearGroup;
  scope: 'unit' | 'term' | 'year';
  term?: TermId;
  unitId?: string;
  examType: 'theoretical' | 'practical' | 'combined';
  tier: 'foundation' | 'core' | 'stretch' | 'mixed';
  durationMinutes?: number;
  questionTypes?: Partial<ExamQuestionTypesSelection>;
  createdBy: string;
}

interface EsafetyScenarioItem {
  prompt: string;
  modelAnswer: string;
  variants: string[];
  misconception: string;
}

const ESAFETY_SCENARIOS_BY_YEAR: Record<YearGroup, [EsafetyScenarioItem, EsafetyScenarioItem, EsafetyScenarioItem]> = {
  'Year 3': [
    {
      prompt:
        'E-Safety Scenario (Term 1 · Privacy): While working on a Computing activity at home, a pop-up asks for your full name, school name, and home address to win a free tablet. State TWO safe actions you must take immediately.',
      modelAnswer:
        '1 mark: Do NOT type or share any personal information and close the pop-up. 1 mark: Tell a trusted adult (parent, carer, or teacher) straight away.',
      variants: ['Close the window/tab', 'Keep personal info private', 'Report to parent/teacher'],
      misconception: 'Pupils may think typing just a first name or school name is harmless.',
    },
    {
      prompt:
        'E-Safety Scenario (Term 2 · Online Kindness): In a class game chat, someone sends an unkind message teasing a pupil’s avatar. State TWO kind, responsible steps you should take.',
      modelAnswer:
        '1 mark: Do not reply with unkind words or join in. 1 mark: Support your classmate kindly and tell a trusted adult or teacher.',
      variants: ['Do not retaliate', 'Support friend kindly', 'Tell a trusted adult / report'],
      misconception: 'Pupils sometimes think replying angrily back solves online unkindness.',
    },
    {
      prompt:
        'E-Safety Scenario (Term 3 · Healthy Tech Balance): A friend says they stayed up past midnight playing tablet games and now feel too tired for school. Give TWO healthy screen-time habits they should follow.',
      modelAnswer:
        '1 mark: Switch off screens at least 30–60 minutes before bedtime and keep tablets out of the bedroom. 1 mark: Balance screen time with outdoor play, sleep, and family time.',
      variants: ['Screen-free bedtime routine', 'Take regular eye/movement breaks', 'Balance digital and offline play'],
      misconception: 'Pupils may think bright screens help them relax right before sleep.',
    },
  ],
  'Year 4': [
    {
      prompt:
        'Digital Citizenship Scenario (Term 1 · Reliability): A classmate finds a website claiming "camels can fly across Doha at night" and wants to put it in their Science poster. State TWO checks to test whether the webpage is reliable.',
      modelAnswer:
        '1 mark: Check who wrote/published the site (trusted author/organisation vs unknown blog). 1 mark: Cross-check the claim on at least one other reliable encyclopaedia or educational site.',
      variants: ['Check author/URL credibility', 'Verify on a second trusted source', 'Check publication date'],
      misconception: 'Pupils often think anything published neatly on a website must be factual.',
    },
    {
      prompt:
        'Digital Citizenship Scenario (Term 2 · Copyright): A classmate copies an image from the internet for their Computing project without checking if it is free to reuse. Explain ONE copyright rule they should follow and ONE way to credit the creator.',
      modelAnswer:
        '1 mark: Only use copyright-free / Creative Commons images or obtain permission. 1 mark: Write an attribution/credit naming the creator or website source.',
      variants: ['Use Creative Commons / royalty-free media', 'Ask permission', 'Add source link/creator name'],
      misconception: 'Pupils often believe anything found on Google Images is automatically free to reuse.',
    },
    {
      prompt:
        'Digital Citizenship Scenario (Term 3 · Edited Photos): You see an advert online showing a snack that looks twice as big and bright as the real snack in shops. Explain ONE tool used to alter photos and WHY we should think critically about online images.',
      modelAnswer:
        '1 mark: Tools such as recolouring, cloning, cropping, or compositing can change photos. 1 mark: Advertisers alter images to persuade viewers, so online photos do not always reflect reality.',
      variants: ['Crop/recolour/retouch/clone', 'Photos can be staged or edited to persuade', 'Do not compare real life to edited media'],
      misconception: 'Pupils may assume photographs always show unedited real-world truth.',
    },
  ],
  'Year 5': [
    {
      prompt:
        'Online Safety Scenario (Term 1 · Search & Ads): When researching desert habitats, the very first search result says "Sponsored" and tries to sell safari tickets instead of giving facts. Explain WHY it appears at the top and ONE way to find a better source.',
      modelAnswer:
        '1 mark: Sponsored results are paid advertisements, not ranked highest for accuracy. 1 mark: Scroll past ads to organic educational/museum sites and use specific keywords.',
      variants: ['Paid advert slot', 'Scroll to organic trusted domain (.edu/.org/BBC)', 'Refine search keywords'],
      misconception: 'Pupils frequently assume result #1 is chosen by teachers or is automatically the most accurate.',
    },
    {
      prompt:
        'Online Safety Scenario (Term 2 · Phishing): You receive an email claiming your school account will be locked unless you click a shortened link and enter your password. Explain TWO clues that show this could be a phishing scam and what you should do.',
      modelAnswer:
        '1 mark: Urgent threat language + suspicious/shortened link asking for a password. 1 mark: Do not click or reply — report it to a trusted adult or IT teacher.',
      variants: ['Urgency/fear tactic', 'Unknown sender or HTTP/short link', 'Never share password; report to adult'],
      misconception: 'Pupils may check only the logo in the email rather than the link URL and sender address.',
    },
    {
      prompt:
        'Online Safety Scenario (Term 3 · Consent & Video): Before filming a group documentary in the playground, one pupil asks not to appear on camera. Explain ONE privacy rule you must respect and ONE practical filming solution.',
      modelAnswer:
        '1 mark: Always ask for and respect consent—never film or upload anyone who says no. 1 mark: Give them a key behind-the-camera role (director, narrator, storyboarder, or editor).',
      variants: ['Respect permission/consent', 'Offer off-camera production role', 'Blur or frame away from non-consenting peers'],
      misconception: 'Pupils may think public school areas do not require classmate consent before filming.',
    },
  ],
  'Year 6': [
    {
      prompt:
        'Cybersecurity & Cloud Scenario (Term 1 · Digital Footprint): Your team shares a cloud slides document for a Year 6 project. Explain ONE safe permission setting to choose and ONE reason why your digital footprint matters.',
      modelAnswer:
        '1 mark: Share only with named classmates/teacher (never "Anyone on the internet can edit") and omit personal contact details. 1 mark: Online posts and files can be copied permanently and shape your future reputation.',
      variants: ['Restrict edit access to group/school', 'Avoid public personal data', 'Digital footprint can be permanent'],
      misconception: 'Pupils may think deleting a file immediately erases copies others already viewed or downloaded.',
    },
    {
      prompt:
        'Cybersecurity & AI Literacy Scenario (Term 2 · Verification): A webpage you are researching uses http:// (not https://) and shows a surprising science claim with no author or date. Explain TWO checks you should carry out before using or trusting this site.',
      modelAnswer:
        '1 mark: Check connection security (avoid entering data on unencrypted HTTP sites). 1 mark: Verify the claim across two reliable sources and check author/date/bias.',
      variants: ['HTTPS padlock/encryption check', 'Cross-check with BBC Bitesize or trusted encyclopaedia', 'Check author credentials & date'],
      misconception: 'Pupils sometimes assume HTTPS guarantees the information itself is factually true rather than just encrypted in transit.',
    },
    {
      prompt:
        'Cybersecurity & Passwords Scenario (Term 3 · Strong Authentication): A pupil uses "football123" for their school email, coding site, and game account. Identify TWO security risks with this habit and ONE way to fix it.',
      modelAnswer:
        '1 mark: Short dictionary words/numbers are easy to guess, and reusing one password puts every account at risk if one leaks. 1 mark: Use unique passphrases (3 random words + symbols/numbers) and never share them.',
      variants: ['Dictionary/common password risk', 'Password reuse across sites', 'Unique 3-random-word passphrase'],
      misconception: 'Pupils often think adding "123" to a common word makes a password strong.',
    },
  ],
};

function buildPracticalBriefForUnits(
  units: Unit[],
  yearGroup: YearGroup,
  tier: GenerateExamParams['tier']
): NonNullable<SavedExamPaper['practicalBrief']> {
  const primary = units[0];
  const tool = primary?.softwareTool || 'MyComputing Interactive Lab';
  const focusTitle =
    units.length === 1
      ? `${primary.title} — Independent Practical Task`
      : `${yearGroup} Practical Computing Assessment (${units.map((u) => u.title).slice(0, 2).join(' & ')})`;

  const tierInstruction =
    tier === 'foundation'
      ? 'Use the guided starter checklist and visual step cards to build a working solution cleanly.'
      : tier === 'stretch'
        ? 'Design an extended, efficient solution including self-testing, refinement, and an extra creative feature.'
        : 'Plan, build, test, and refine your solution independently using accurate Computing terminology.';

  const rubric: PracticalRubricCriterion[] = [
    {
      id: 'crit_plan',
      criterion: 'Design, Planning & Decomposition',
      maxMarks: 5,
      emerging: 'Identifies the task goal with teacher support (1–2).',
      expected: 'Decomposes the task into clear ordered steps before building (3–4).',
      greaterDepth: 'Plans steps efficiently and anticipates potential errors before creating (5).',
    },
    {
      id: 'crit_build',
      criterion: `Technical Execution (${tool})`,
      maxMarks: 10,
      emerging: 'Uses basic tools or commands with partial completion (1–4).',
      expected: 'Accurately applies key unit tools, commands, or structures to meet all success criteria (5–8).',
      greaterDepth: 'Produces a well-structured solution with efficient logic or thoughtful design choices (9–10).',
    },
    {
      id: 'crit_debug',
      criterion: 'Testing, Debugging & Refinement',
      maxMarks: 5,
      emerging: 'Spots an error when guided by an adult or peer (1–2).',
      expected: 'Tests work systematically and debugs errors independently (3–4).',
      greaterDepth: 'Tests edge cases thoroughly and explains each debugging fix using accurate vocabulary (5).',
    },
    {
      id: 'crit_present',
      criterion: 'Audience Fit, Online Safety & Evaluation',
      maxMarks: 5,
      emerging: 'Saves file with a basic title (1–2).',
      expected: 'Saves properly, respects copyright and online safety, and evaluates the outcome (3–4).',
      greaterDepth: 'Delivers a polished outcome with clear self-evaluation and justified improvements (5).',
    },
  ];

  return {
    scenarioTitle: focusTitle,
    softwareTool: tool,
    instructions: [
      `Open ${tool} on your lab workstation (or the matching interactive simulator in MyComputing).`,
      tierInstruction,
      `Apply at least three skills practised across ${units.map((u) => u.title).join(', ')}.`,
      'Test your work thoroughly, fix any bugs or formatting errors, and save with your Pupil Code in the file name.',
      'Complete a short verbal or written evaluation stating one thing that worked well and one improvement.',
    ],
    checklist: [
      'I planned my steps before building.',
      `I used the correct tools/blocks in ${tool}.`,
      'I tested and debugged my work.',
      'I checked e-safety, copyright, and audience clarity.',
      'I saved my finished file with my Pupil Code.',
    ],
    extensionChallenge:
      'Greater Depth Stretch: Add an extra interactive feature, accessibility improvement, or optimisation — and write two sentences explaining how it improves the user experience.',
    rubric,
    totalPracticalMarks: 25,
  };
}

export function generateExamPaper(params: GenerateExamParams): SavedExamPaper {
  const { db, yearGroup, scope, term, unitId, examType, tier, createdBy } = params;
  const qTypes: ExamQuestionTypesSelection = {
    ...DEFAULT_QUESTION_TYPES_SELECTION,
    ...(params.questionTypes ?? {}),
  };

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
  const maxMcq = examType === 'combined' ? 5 : scope === 'year' ? 10 : 6;

  if (examType === 'theoretical' || examType === 'combined') {
    // 1. Multiple-Choice Questions (anti-streak Fisher-Yates shuffle)
    if (qTypes.mcq) {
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
    }

    // 2. Key Vocabulary Matching (from MatchPair or Unit Word Wall)
    if (qTypes.matching) {
      const matchPairsFromLessons = unitLessons.flatMap((l) => l.gameData.filter(isMatchPair));
      const wordWallPairs = effectiveUnits.flatMap((u) =>
        (u.wordWall ?? []).map((w) => ({ left: w.term, right: w.definition }))
      );
      const sourcePairs =
        matchPairsFromLessons.length >= 3
          ? matchPairsFromLessons.slice(0, 4).map((m) => ({ left: m.left, right: m.right }))
          : wordWallPairs.slice(0, 4);

      if (sourcePairs.length >= 3) {
        theoreticalQuestions.push({
          id: `ex_match_${Date.now()}_${theoreticalQuestions.length}`,
          section: 'matching',
          prompt: `Match each Computing keyword on the left to its correct meaning on the right (draw a line or write the matching letter).`,
          matchingPairs: sourcePairs,
          modelAnswer: sourcePairs.map((p, idx) => `${idx + 1}. ${p.left} → ${p.right}`).join(' | '),
          acceptedVariants: ['1 mark per accurately matched pair'],
          misconceptionNote: 'Check pupils do not confuse similar terms (e.g. input vs output, or loop vs selection).',
          marks: sourcePairs.length,
          topicTag: effectiveUnits[0]?.title ?? yearGroup,
          bloomLevel: 'Remember',
        });
      }
    }

    // 3. Fill-in-the-Blank with Word Bank (great for Foundation / EAL)
    if (qTypes.fillBlank) {
      const wordBankItems = effectiveUnits
        .flatMap((u) => (u.wordWall ?? []).slice(0, 3).map((w) => ({ unit: u.title, ...w })))
        .slice(0, 4);
      if (wordBankItems.length >= 2) {
        const targetA = wordBankItems[0];
        const targetB = wordBankItems[1];
        const shuffledBank = [...wordBankItems.map((w) => w.term)];
        for (let i = shuffledBank.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffledBank[i], shuffledBank[j]] = [shuffledBank[j], shuffledBank[i]];
        }
        theoreticalQuestions.push({
          id: `ex_fill_${Date.now()}_${theoreticalQuestions.length}`,
          section: 'fill-blank',
          prompt: `Complete the two Computing sentences using words from the Word Bank [ ${shuffledBank.join('  |  ')} ]:\n(a) The term _______________ describes when ${targetA.definition.charAt(0).toLowerCase()}${targetA.definition.slice(1)}\n(b) _______________ means ${targetB.definition.charAt(0).toLowerCase()}${targetB.definition.slice(1)}`,
          modelAnswer: `(a) ${targetA.term} (1 mark)   |   (b) ${targetB.term} (1 mark)`,
          acceptedVariants: ['Accept minor spelling slips if phonetically clear'],
          marks: 2,
          topicTag: targetA.unit,
          bloomLevel: 'Remember',
        });
      }
    }

    const shuffleDeranged = (items: readonly string[]): string[] => {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      if (out.length >= 2 && out.every((v, idx) => v === items[idx])) {
        [out[0], out[1]] = [out[1], out[0]];
      }
      return out;
    };

    // 4. Algorithm / Step Ordering (from SequenceQuestion or 24-unit Parsons Puzzle)
    if (qTypes.sequence) {
      const seqFromLesson = unitLessons.flatMap((l) => l.gameData.filter(isSequenceQuestion))[0];
      const parsons = effectiveUnits[0]
        ? getUnitParsonsPuzzle(effectiveUnits[0], yearGroup)
        : null;

      if (seqFromLesson && seqFromLesson.steps.length >= 3) {
        const jumbled = shuffleDeranged(seqFromLesson.steps);
        theoreticalQuestions.push({
          id: `ex_seq_${Date.now()}_${theoreticalQuestions.length}`,
          section: 'sequence',
          prompt: `${seqFromLesson.prompt} Number the steps 1 to ${seqFromLesson.steps.length} in the correct order:`,
          sequenceItems: jumbled,
          modelAnswer: seqFromLesson.steps.map((s, i) => `${i + 1}. ${s}`).join(' → '),
          acceptedVariants: ['Award 3 marks for all correct; 2 marks for 1 adjacent swap; 1 mark for correct start and end step.'],
          marks: 3,
          topicTag: effectiveUnits[0]?.title ?? yearGroup,
          bloomLevel: 'Apply',
        });
      } else if (parsons && parsons.ordered.length >= 3) {
        const canonicalSteps = parsons.ordered.map((st) => st.label);
        const jumbled = shuffleDeranged(canonicalSteps);
        theoreticalQuestions.push({
          id: `ex_parsons_${Date.now()}_${theoreticalQuestions.length}`,
          section: 'sequence',
          prompt: `Algorithm Ordering (${parsons.title}): Number the jumbled steps 1 to ${canonicalSteps.length} in the correct logical order:`,
          sequenceItems: jumbled,
          modelAnswer: canonicalSteps.map((s, i) => `${i + 1}. ${s}`).join(' → '),
          acceptedVariants: ['Award 3 marks for exact order; 2 marks for 1 minor swap; 1 mark for identifying the correct first step.'],
          marks: 3,
          topicTag: effectiveUnits[0]?.title ?? yearGroup,
          bloomLevel: 'Apply',
        });
      }
    }

    // 5. Spot-the-Bug & PRIMM Code Tracing
    if (qTypes.debugging) {
      for (const u of effectiveUnits.slice(0, 2)) {
        const trace = getPrimmTraceForUnit(u.id);
        if (trace) {
          const shuf = shuffleQuestionOptions(trace.options, trace.correctIndex, lastCorrectIdx);
          lastCorrectIdx = shuf.correctIndex;
          theoreticalQuestions.push({
            id: `ex_trace_${u.id}_${Date.now()}_${theoreticalQuestions.length}`,
            section: 'trace-debug',
            prompt: trace.question,
            codeSnippet: trace.codeLines.join('\n'),
            options: shuf.options,
            correctIndex: shuf.correctIndex,
            modelAnswer: `${String.fromCharCode(65 + shuf.correctIndex)}. ${shuf.options[shuf.correctIndex]} — ${trace.explanation}`,
            misconceptionNote: 'Encourage pupils to trace variable values line by line in the margin.',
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
              id: `ex_bug_${u.id}_${Date.now()}_${theoreticalQuestions.length}`,
              section: 'trace-debug',
              prompt: `${bug.prompt} (Look closely at line ${bug.bugLineIndex + 1})`,
              codeSnippet: bug.codeLines.map((ln, idx) => `${idx + 1}. ${ln}`).join('\n'),
              options: shuf.options,
              correctIndex: shuf.correctIndex,
              modelAnswer: `Line ${bug.bugLineIndex + 1} (${bug.codeLines[bug.bugLineIndex]}): ${shuf.options[shuf.correctIndex]}. ${bug.explanation}`,
              misconceptionNote: 'Award 1 mark for spotting the faulty line even if explanation wording is brief.',
              marks: 2,
              topicTag: u.title,
              bloomLevel: 'Analyse',
            });
          }
        }
      }
    }

    // 6. Short-Answer Explain ("Why?" / Real-World Example)
    if (qTypes.shortAnswer) {
      const shortCount = examType === 'combined' ? 2 : 3;
      const vocabCandidates = effectiveUnits.flatMap((u) =>
        (u.wordWall ?? []).slice(0, 3).map((w) => ({ unitTitle: u.title, term: w.term, def: w.definition }))
      );
      for (const v of vocabCandidates.slice(0, shortCount)) {
        theoreticalQuestions.push({
          id: `ex_short_${Date.now()}_${theoreticalQuestions.length}`,
          section: 'short-answer',
          prompt: `In your own words, explain what "${v.term}" means in ${v.unitTitle} and give ONE example of how it is used in Computing.`,
          modelAnswer: `1 mark for accurate definition (${v.def}); 1 mark for a valid classroom or real-world Computing example.`,
          acceptedVariants: [`Accept any pupil-friendly explanation conveying: ${v.def}`],
          marks: 2,
          topicTag: v.unitTitle,
          bloomLevel: 'Understand',
        });
      }
    }

    // 7. E-Safety & Digital Citizenship Scenario (term-distinct per year group)
    if (qTypes.scenario) {
      const termIdx = term === 'Term 1' ? 0 : term === 'Term 2' ? 1 : term === 'Term 3' ? 2 : 0;
      const sc = ESAFETY_SCENARIOS_BY_YEAR[yearGroup][termIdx] ?? ESAFETY_SCENARIOS_BY_YEAR[yearGroup][0];
      theoreticalQuestions.push({
        id: `ex_esafety_${Date.now()}_${theoreticalQuestions.length}`,
        section: 'scenario',
        prompt: sc.prompt,
        modelAnswer: sc.modelAnswer,
        acceptedVariants: sc.variants,
        misconceptionNote: sc.misconception,
        marks: 2,
        topicTag: 'E-Safety & Digital Citizenship',
        bloomLevel: 'Apply',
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

const SECTION_BADGE_LABEL: Record<ExamQuestion['section'], string> = {
  mcq: 'Multiple Choice',
  matching: 'Keyword Matching',
  'fill-blank': 'Fill in the Blank',
  'short-answer': 'Short Answer',
  sequence: 'Step Ordering',
  'trace-debug': 'Code Trace / Debug',
  scenario: 'E-Safety Scenario',
};

export function buildExamPupilHtml(
  exam: SavedExamPaper,
  schoolTemplate?: UploadedSchoolTemplate | null
): string {
  const theoryHtml =
    exam.theoreticalQuestions.length > 0
      ? `
      <h2 style="font-size:15px;color:#1E3A8A;border-bottom:2px solid #2554D4;padding-bottom:4px;margin-top:16px;">
        Section A: Theoretical Knowledge, Reasoning &amp; E-Safety (${exam.theoreticalQuestions.reduce((s, q) => s + q.marks, 0)} Marks)
      </h2>
      ${exam.theoreticalQuestions
        .map((q, idx) => {
          const codeHtml = q.codeSnippet
            ? `<pre style="background:#F8FAFC;border:1px solid #CBD5E1;padding:8px 10px;border-radius:6px;font-family:monospace;font-size:12px;margin:6px 0;">${escapePrintHtml(q.codeSnippet)}</pre>`
            : '';

          let responseHtml = '';
          if (q.section === 'matching' && q.matchingPairs && q.matchingPairs.length > 0) {
            const shuffledRight = [...q.matchingPairs]
              .map((p, i) => ({ right: p.right, orig: i }))
              .sort((a, b) => a.right.localeCompare(b.right));
            responseHtml = `
              <table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:12px;">
                <thead>
                  <tr style="background:#F1F5F9;">
                    <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;width:36%;">Computing Term</th>
                    <th style="border:1px solid #CBD5E1;padding:6px;text-align:center;width:12%;">Letter</th>
                    <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;width:52%;">Definition</th>
                  </tr>
                </thead>
                <tbody>
                  ${q.matchingPairs
                    .map(
                      (pair, pi) => `
                    <tr>
                      <td style="border:1px solid #CBD5E1;padding:6px;font-weight:700;">${pi + 1}. ${escapePrintHtml(pair.left)}</td>
                      <td style="border:1px solid #CBD5E1;padding:6px;text-align:center;">_____</td>
                      <td style="border:1px solid #CBD5E1;padding:6px;"><strong>${String.fromCharCode(65 + pi)}.</strong> ${escapePrintHtml(shuffledRight[pi]?.right ?? '')}</td>
                    </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            `;
          } else if (q.section === 'sequence' && q.sequenceItems && q.sequenceItems.length > 0) {
            responseHtml = `
              <div style="margin-top:8px;">
                ${q.sequenceItems
                  .map(
                    (step) =>
                      `<div style="display:flex;align-items:center;gap:10px;margin:6px 0;padding:6px 10px;border:1px solid #CBD5E1;border-radius:6px;background:#F8FAFC;">
                        <span style="display:inline-block;width:28px;height:24px;border:1.5px solid #475569;border-radius:4px;background:#FFFFFF;text-align:center;">&nbsp;</span>
                        <span style="font-size:12px;">${escapePrintHtml(step)}</span>
                      </div>`
                  )
                  .join('')}
              </div>
            `;
          } else if (q.options && q.options.length > 0) {
            responseHtml = `<div style="margin-top:6px;padding-left:14px;">${q.options
              .map(
                (opt, oi) =>
                  `<div style="margin:4px 0;">☐ <strong>${String.fromCharCode(65 + oi)}.</strong> ${escapePrintHtml(opt)}</div>`
              )
              .join('')}</div>`;
          } else {
            responseHtml = `
              <div style="margin-top:10px;border-bottom:1px solid #94A3B8;height:22px;"></div>
              <div style="margin-top:10px;border-bottom:1px solid #94A3B8;height:22px;"></div>
              <div style="margin-top:10px;border-bottom:1px solid #94A3B8;height:22px;"></div>
            `;
          }

          return `
            <div style="margin:12px 0;padding:10px 12px;border:1px solid #E2E8F0;border-radius:8px;page-break-inside:avoid;">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                <div style="font-weight:700;white-space:pre-line;">Q${idx + 1}. ${escapePrintHtml(q.prompt)}</div>
                <div style="text-align:right;white-space:nowrap;">
                  <div style="font-weight:700;color:#475569;">[${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}]</div>
                  <div style="font-size:9px;color:#64748B;">${SECTION_BADGE_LABEL[q.section]}</div>
                </div>
              </div>
              ${codeHtml}
              ${responseHtml}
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
      <p style="margin:8px 0;"><strong>Task:</strong> ${escapePrintHtml(exam.practicalBrief.scenarioTitle)} · <strong>Software Tool:</strong> ${escapePrintHtml(exam.practicalBrief.softwareTool)}</p>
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

  return applySchoolTemplateToHtml({
    template: schoolTemplate,
    kind: 'exam-paper',
    title: exam.title,
    subtitle: `${exam.yearGroup} · Tier: ${exam.tier.toUpperCase()} · Standalone Summative Assessment`,
    durationMinutes: exam.durationMinutes,
    totalMarks: exam.totalMarks,
    bodyHtml: `${theoryHtml}${practicalHtml}`,
  });
}

export function buildExamMarkSchemeHtml(
  exam: SavedExamPaper,
  schoolMarkSchemeTemplate?: UploadedSchoolTemplate | null
): string {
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
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Type / Topic / Bloom</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:left;">Accepted Answer, Variants &amp; Misconception Notes</th>
            <th style="border:1px solid #CBD5E1;padding:6px;text-align:center;">Marks</th>
          </tr>
        </thead>
        <tbody>
          ${exam.theoreticalQuestions
            .map(
              (q, i) => `
              <tr>
                <td style="border:1px solid #CBD5E1;padding:6px;font-weight:700;">Q${i + 1}</td>
                <td style="border:1px solid #CBD5E1;padding:6px;">
                  <strong>${SECTION_BADGE_LABEL[q.section]}</strong><br/>
                  <span style="font-size:11px;">${escapePrintHtml(q.prompt.slice(0, 110))}${q.prompt.length > 110 ? '…' : ''}</span><br/>
                  <span style="font-size:10px;color:#64748B;">${escapePrintHtml(q.topicTag)} · ${q.bloomLevel}</span>
                </td>
                <td style="border:1px solid #CBD5E1;padding:6px;">
                  <div style="color:#065F46;font-weight:600;">${escapePrintHtml(q.modelAnswer)}</div>
                  ${
                    q.acceptedVariants?.length
                      ? `<div style="margin-top:4px;font-size:10.5px;color:#1E3A8A;"><strong>Accept:</strong> ${escapePrintHtml(q.acceptedVariants.join('; '))}</div>`
                      : ''
                  }
                  ${
                    q.misconceptionNote
                      ? `<div style="margin-top:3px;font-size:10.5px;color:#9A5D0A;"><strong>Watch for:</strong> ${escapePrintHtml(q.misconceptionNote)}</div>`
                      : ''
                  }
                </td>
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

  return applySchoolTemplateToHtml({
    template: schoolMarkSchemeTemplate,
    kind: 'mark-scheme',
    title: `${exam.title} — Confidential Mark Scheme`,
    subtitle: `${exam.yearGroup} · Staff Moderation & Marking Guide (Do Not Distribute to Pupils)`,
    durationMinutes: exam.durationMinutes,
    totalMarks: exam.totalMarks,
    bodyHtml: `${theoryKey}${rubricKey}`,
  });
}

export function wrapAsWordDoc(title: string, innerHtml: string): string {
  const hasHeader = innerHtml.includes('hs-doc-header');
  const hasFooter = innerHtml.includes('hs-doc-footer');
  const wrappedHeader = hasHeader
    ? ''
    : buildHouseStyleHeaderHtml({
        documentType: 'Official Assessment Document',
        title,
        metaRight: [HOUSE_STYLE_TOKENS.department],
      });
  const wrappedFooter = hasFooter ? '' : buildHouseStyleFooterHtml();
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="en" style="color-scheme:only light;background:#ffffff;color:#0f172a;">
<head>
<meta charset="utf-8" />
<title>${escapePrintHtml(title)}</title>
<style>${buildHouseStylePrintCss()}</style>
</head>
<body style="background:#ffffff;color:#0f172a;font-family:'Plus Jakarta Sans',Arial,sans-serif;"><div class="print-container">${wrappedHeader}${innerHtml}${wrappedFooter}</div></body>
</html>`;
}
