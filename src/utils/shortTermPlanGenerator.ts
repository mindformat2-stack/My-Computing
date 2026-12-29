import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';
import { resolveBrandAssetUrl } from './ipProtection';
import { getComputingToolForLesson } from '../data/ks2ToolsLibrary';
import { getScratchGuideForLesson, isScratchUnit } from '../data/scratchVisualLibrary';
import type {
  AcademicCalendarWeek,
  AfLDatabase,
  Lesson,
  ShortTermPlanData,
  ShortTermPlanOverride,
  TermId,
  Unit,
} from '../types/afl';
import {
  getNationalCurriculumObjectives,
  getOnlineSafetyThread,
  normaliseStrand,
} from './awardsAndLabHelpers';
import { getIntegratedResourcesForContext } from './planningEngine';
import { escapePrintHtml } from './printHelper';
import { getActiveLessonDurationMinutes } from './schoolTimetableEngine';

interface ValuesCycleEntry {
  newtonValue: string;
  britishValue: string;
  qatarIdentityValue: string;
  characterEducationFocus: string;
}

const WEEKLY_VALUES_CYCLE: ValuesCycleEntry[] = [
  {
    newtonValue: 'Honesty',
    britishValue: 'Rule of Law',
    qatarIdentityValue: 'Aseel (Authenticity & Integrity)',
    characterEducationFocus: 'Honesty & Digital Integrity',
  },
  {
    newtonValue: 'Respect',
    britishValue: 'Mutual Respect',
    qatarIdentityValue: 'Respect for Community & Elders',
    characterEducationFocus: 'Respectful Collaboration',
  },
  {
    newtonValue: 'Responsibility',
    britishValue: 'Rule of Law',
    qatarIdentityValue: 'Stewardship & Care for Shared Spaces',
    characterEducationFocus: 'Digital Responsibility',
  },
  {
    newtonValue: 'Perseverance',
    britishValue: 'Individual Liberty',
    qatarIdentityValue: 'Ambition & Excellence (Qatar Vision 2030)',
    characterEducationFocus: 'Resilience in Debugging',
  },
  {
    newtonValue: 'Kindness',
    britishValue: 'Tolerance of Different Faiths & Beliefs',
    qatarIdentityValue: 'Hospitality & Generosity (Karam)',
    characterEducationFocus: 'Online Empathy & Kindness',
  },
  {
    newtonValue: 'Collaboration',
    britishValue: 'Democracy',
    qatarIdentityValue: 'Unity & Teamwork (Shura)',
    characterEducationFocus: 'Teamwork & Fair Turn-Taking',
  },
];

const GAME_TYPE_LABEL: Record<Lesson['gameType'], string> = {
  quiz: 'Interactive Multiple-Choice Verification Quiz',
  match: 'Concept & Vocabulary Matching Activity',
  bug: 'Code & Logic Bug-Hunt Debugging Challenge',
  sequence: 'Algorithmic Sequencing & Ordering Challenge',
};

const PD_EVIDENCE_BY_STRAND: Record<string, string[]> = {
  Programming: [
    'PRIMM / I-Do-We-Do-You-Do live code modelling on interactive whiteboard; live RAG AfL Heatmap evidence.',
    'Structured debugging routines (Predict → Run → Trace → Fix) with front-bank PC-01–PC-05 scaffolded support.',
    'Differentiated computational thinking questioning and peer code walkthrough evidence.',
  ],
  'Computing Systems & Networks': [
    'Visual systems modelling (Visual Concept Board) + live retrieval checks via MyComputing Heatmap.',
    'Explicit e-safety & digital citizenship integration aligned with National Curriculum Computing standards.',
    'Targeted questioning using real-world network and hardware analogies with AfL RAG verification.',
  ],
  'Creating Media': [
    'Worked-example design critique & iterative drafting using success criteria (WILF) checklists.',
    'Accessibility, layout clarity, and purposeful audience design modelling across 25-PC lab.',
    'Peer feedback gallery walk & digital portfolio moderation (Emerging / Secure / Mastery rubric).',
  ],
  'Data & Information': [
    'Live modelling of accurate data capture, structured fields, and formula/query verification.',
    'Cross-curricular numeracy & logical reasoning checks using live RAG confidence tracking.',
    'Diagnostic misconception addressing via worked examples and structured 4-up Exit Tickets.',
  ],
};

function computeLiveAssessmentSummary(lesson: Lesson, db?: AfLDatabase): string {
  const policyLine =
    'Term Assessment Policy: 25 Marks Total per Term (100% Continuous Practical Lab Work & Ongoing AfL — No Written Assessments).';
  if (!db) {
    return `${policyLine}\nRecord post-lesson practical observations, RAG outcomes, and next-week pacing adjustments here.`;
  }
  const lessonAssessments = db.assessments.filter((a) => a.lessonId === lesson.id && !a.absent);
  const lessonScores = db.gameScores.filter((g) => g.lessonId === lesson.id);

  if (lessonAssessments.length === 0 && lessonScores.length === 0) {
    return `${policyLine}\nNo pupil AfL check-ins logged yet for this week. Review practical artefacts in the 25-PC lab and update each pupil’s practical rubric & /25 term mark in the Markbook.`;
  }

  const green = lessonAssessments.filter((a) => a.currentRating === 'green').length;
  const amber = lessonAssessments.filter((a) => a.currentRating === 'amber').length;
  const red = lessonAssessments.filter((a) => a.currentRating === 'red').length;
  const verified = lessonAssessments.filter((a) => a.verifiedGreen).length;
  const avgBest =
    lessonScores.length > 0
      ? Math.round(lessonScores.reduce((acc, s) => acc + s.bestScorePct, 0) / lessonScores.length)
      : null;
  const exceedingCount = lessonScores.filter((s) => s.exceedingComplete).length;

  const lines: string[] = [
    policyLine,
    `Live Practical AfL Snapshot: ${green} Green (${verified} verified), ${amber} Amber, ${red} Red objective ratings logged.`,
  ];
  if (avgBest !== null) {
    lines.push(
      `Interactive Lab Check: ${lessonScores.length} pupils completed (avg ${avgBest}%; ${exceedingCount} completed Greater Depth Exceeding Challenge).`
    );
  }
  if (red > 0 || amber > 0) {
    lines.push(
      'Next Step: Push Guided Support Help Pack to Amber/Red pupils and revisit the key practical misconception in next week’s starter.'
    );
  } else {
    lines.push('Next Step: Class secure on practical WALT/WILF — ready to progress and extend with Greater Depth challenge.');
  }
  return lines.join('\n');
}

export interface GeneratedShortTermPlan {
  data: ShortTermPlanData;
  isEdited: boolean;
  updatedAt?: string;
  weekLabel: string;
  dateRangeLabel: string;
  yearGroup: Unit['yearGroup'];
  term: string;
  specialEvent?: string;
  pacingGuidance?: string;
  ncObjectives: string[];
  onlineSafetyThread: string;
  resourceInventory: Array<{
    id: string;
    label: string;
    detail: string;
    actionType: 'slides' | 'visual-board' | 'study-card' | 'exit-tickets' | 'help-packs' | 'activity' | 'scratch-atlas' | 'tool-atlas' | 'external';
    url?: string;
  }>;
}

/**
 * Generates the complete official NIS West Bay Short Term Plan for any lesson across Terms 1–3,
 * mapping all generated lesson resources, differentiated activities, vocabulary, and live AfL data
 * into the exact sections of the attached school template, merged with any teacher edits.
 */
export function generateShortTermPlan(params: {
  lesson: Lesson;
  unit: Unit;
  week?: AcademicCalendarWeek | null;
  weekNumberFallback?: number;
  override?: ShortTermPlanOverride | null;
  db?: AfLDatabase;
}): GeneratedShortTermPlan {
  const { lesson, unit, week, weekNumberFallback, override, db } = params;
  const weekNum = week?.teachingWeekNumber ?? weekNumberFallback ?? lesson.lessonNumber;
  const weekLabel = week
    ? `${week.label} (${week.dateRangeLabel})`
    : `Week ${weekNum}`;
  const dateRangeLabel = week?.dateRangeLabel ?? `${unit.term} · Lesson ${lesson.lessonNumber}`;

  const canonicalStrand = normaliseStrand(unit.strand);
  const ncObjectives = getNationalCurriculumObjectives(canonicalStrand, unit.yearGroup);
  const onlineSafetyThread = getOnlineSafetyThread(canonicalStrand, unit.yearGroup);
  const toolName = unit.softwareTool || 'Classroom Computing Software';
  const scratchLesson = isScratchUnit(unit);
  const scratchGuide = scratchLesson ? getScratchGuideForLesson(lesson, unit) : null;
  const toolGuide = !scratchLesson ? getComputingToolForLesson(lesson, unit) : null;

  const valueCycle = WEEKLY_VALUES_CYCLE[(Math.max(1, weekNum) + (unit.unitNumber ?? 1) - 2) % WEEKLY_VALUES_CYCLE.length];

  const keyTerms = unit.wordWall.slice(0, 6);
  const firstTerm = keyTerms[0];
  const homePack = lesson.homePack;
  const aids = lesson.teachingAids;
  const supportCard = aids?.assignableCards.find((c) => c.category === 'starter-scaffold');
  const visualCard = aids?.assignableCards.find((c) => c.category === 'visual-walkthrough');
  const stretchCard = aids?.assignableCards.find((c) => c.category === 'stretch-challenge');
  const parentCard = aids?.assignableCards.find((c) => c.category === 'parent-home-guide');

  // Active School Bell Schedule Auto-Scaling (Normal e.g. 50 min vs Ramadan e.g. 35 min)
  const { durationMinutes: activeDuration, mode: scheduleMode } = getActiveLessonDurationMinutes(
    db?.settings.schedule.schoolBellSchedule
  );
  const starterMin = Math.max(4, Math.round(activeDuration * 0.14));
  const iDoMin = Math.max(5, Math.round(activeDuration * 0.18));
  const weDoMin = Math.max(5, Math.round(activeDuration * 0.16));
  const youDoMin = Math.max(12, Math.round(activeDuration * 0.36));
  const plenaryMin = Math.max(4, activeDuration - (starterMin + iDoMin + weDoMin + youDoMin));
  const timingTag =
    scheduleMode === 'ramadan'
      ? `Ramadan Compact Period (${activeDuration} min total — all core & differentiated steps scaled to finish inside lesson time)`
      : `Standard Lesson Period (${activeDuration} min total — all core & differentiated steps timed to finish inside lesson)`;

  // 1. Starter Activity
  const starterParts: string[] = [
    `• Active Schedule Pacing: ${timingTag}`,
    `• Retrieval Warm-Up (${Math.max(2, Math.floor(starterMin / 2))} min): Flash Unit Word Wall (${keyTerms.slice(0, 3).map((w) => w.term).join(', ')}) and ask pairs to explain "${firstTerm?.term ?? lesson.title}" in their own words.`,
    `• Hook & Prior Learning (${Math.max(2, Math.ceil(starterMin / 2))} min): Display Slide 1 & Visual Concept Board on the interactive board. Prompt: "${homePack?.bigIdea ?? lesson.learningObjective}"`,
    '• Baseline AfL: Pupils log in on PCs (PC-01–PC-25) and set initial Red/Amber/Green confidence for today’s WALT.',
  ];

  // 2. Learning Objective (WALT)
  const walt = `WALT: ${lesson.learningObjective}`;

  // 3. Success Criteria (WILF)
  const wilf = lesson.objectives
    .map((obj, idx) => `${idx + 1}. ${obj.text}`)
    .join('\n');

  // 4. Main Activity: Teaching Strategies, Whole Class Teaching (Calibrated to Active Lesson Duration)
  const mainParts: string[] = [
    `• Whole-Class Modelling — I Do (${iDoMin} min): ${aids?.liveDemoScript ?? `Demonstrate ${lesson.title} step-by-step using ${toolName} on the main display.`}`,
  ];
  if (homePack?.workedExample) {
    mainParts.push(
      `• Guided Practice — We Do (${weDoMin} min): Work through "${homePack.workedExample.title}" together. ${homePack.workedExample.walkthrough} Key takeaway: ${homePack.workedExample.takeaway}`
    );
  }
  if (homePack?.stepByStep?.length) {
    mainParts.push(
      `• Differentiated 25-PC Lab Task — You Do (${youDoMin} min): Pupils build & test in ${toolName} (all tiers finish within ${youDoMin} min): ${homePack.stepByStep.slice(0, 3).map((s, i) => `(${i + 1}) ${s}`).join(' ')}`
    );
  }
  mainParts.push(
    `• In-Lesson AfL Verification (inside You Do / Plenary): Complete the ${GAME_TYPE_LABEL[lesson.gameType]} (${lesson.gameData.length} items) in MyComputing to earn Verified Green status.`
  );
  if (aids?.commonMisconceptions?.[0]) {
    mainParts.push(
      `• Misconception Check: Watch for "${aids.commonMisconceptions[0].misconception}" → Address via: ${aids.commonMisconceptions[0].quickFix}`
    );
  }
  if (week?.pacingGuidance) {
    mainParts.push(`• Calendar Pacing Note: ${week.pacingGuidance}`);
  }

  // 5. Differentiation (In-Lesson Time-Bounded SEND, EAL, Core & Greater Depth Pathways)
  const yearCohort = db
    ? db.students.filter((s) => s.active && s.yearGroup === unit.yearGroup)
    : [];
  const sendCount = yearCohort.filter((s) => s.supportFlags?.send).length;
  const ealCount = yearCohort.filter((s) => s.supportFlags?.eal).length;
  const gdCount = yearCohort.filter((s) => s.supportFlags?.greaterDepth).length;
  const cohortNote =
    sendCount + ealCount + gdCount > 0
      ? `• Live ${unit.yearGroup} Inclusion Profile (Anonymous): ${sendCount} SEND (chunked 2-step checklist + Calm Focus Mode), ${ealCount} EAL (Arabic Word Wall + 0.85× speech narration), ${gdCount} Greater Depth (Exceeding Challenge + PRIMM Trace).`
      : null;

  const diffParts: string[] = [
    ...(cohortNote ? [cohortNote] : []),
    `• Support / SEND & EAL (${youDoMin} min — Front Bank PC-01–PC-05): ${supportCard ? `${supportCard.title} — ${supportCard.steps.slice(0, 2).join(' ')}` : `Complete Objectives 1–2 with Guided Support Sheet, Visual Walkthrough & Audio Read-Aloud so pupils succeed cleanly inside lesson time.`}`,
    `• Core / Expected (${youDoMin} min): Independently complete all ${lesson.objectives.length} WILF steps in ${toolName}, verify via ${GAME_TYPE_LABEL[lesson.gameType]}, and submit visual snapshot before plenary.`,
    `• Greater Depth / Early Finishers (within ${youDoMin} min — no homework overflow): ${stretchCard ? `${stretchCard.title} — ${stretchCard.steps[0]}` : `Tackle the in-lesson Exceeding Challenge: ${lesson.exceedingChallenge.prompt}`}${scheduleMode === 'ramadan' ? ' (Ramadan note: stretch task is optional for rapid finishers.)' : ''}`,
  ];

  // 6. Plenary
  const plenaryParts: string[] = [
    `• Whole-Class Reflection (${plenaryMin} min): ${aids?.plenaryQuestion ?? `Ask 2 pupils to demonstrate their ${toolName} output and explain one improvement they made.`}`,
    '• AfL Level-Up & Exit Ticket: Pupils update final Red/Amber/Green ratings, log a 1-sentence reflection, and complete the 3-question Exit Ticket check.',
    `• Online Safety & Digital Citizenship Link: ${onlineSafetyThread}`,
  ];

  // 7. Critical Thinking
  const criticalParts: string[] = [
    `• Higher-Order Challenge: ${lesson.exceedingChallenge.prompt}`,
    `• Reasoning & Justification: ${lesson.exceedingChallenge.explanation}`,
    `• Quick Tip / Metacognition: ${lesson.quickTip}`,
  ];

  // 8. Professional Development Evidence
  const pdPool = PD_EVIDENCE_BY_STRAND[canonicalStrand] ?? PD_EVIDENCE_BY_STRAND.Programming;
  const pdPrimary = pdPool[(Math.max(1, lesson.lessonNumber) - 1) % pdPool.length];
  const pdParts: string[] = [
    `• Pedagogy: ${pdPrimary}`,
    `• Curriculum Alignment (${canonicalStrand}): ${ncObjectives[0] ?? 'Aligned with National Curriculum Computing outcomes.'}`,
    '• Evidence Artefacts: Live AfL RAG Heatmap export, 4-up Exit Tickets, and pupil digital work moderated against Emerging / Secure / Mastery rubric.',
  ];

  // Bottom 1: Key Vocabulary
  const keyVocabulary =
    unit.wordWall.length > 0
      ? unit.wordWall.map((w) => `${w.term} (${w.definition})`).join(' · ')
      : `${lesson.title} · ${toolName} · ${canonicalStrand}`;

  // Build live Resource Inventory for both the Resources row & direct launch buttons
  const resourceInventory: GeneratedShortTermPlan['resourceInventory'] = [
    {
      id: 'slides',
      label: `Lesson Presentation Deck (${lesson.title})`,
      detail: 'Interactive whiteboard slides with audio narration & fullscreen mode',
      actionType: 'slides',
    },
    {
      id: 'visual-board',
      label: `Interactive Real-World Simulator & Visual Concept Board (${canonicalStrand})`,
      detail: `${toolName} hands-on lab, NC mapping & Online Safety poster`,
      actionType: 'visual-board',
    },
    {
      id: 'activity',
      label: GAME_TYPE_LABEL[lesson.gameType],
      detail: `${lesson.gameData.length} shuffled interactive items + Exceeding Challenge`,
      actionType: 'activity',
    },
    {
      id: 'help-packs',
      label: `4 Differentiated Teaching Aids (${[supportCard, visualCard, stretchCard, parentCard].filter(Boolean).length || 4} packs)`,
      detail: 'Guided Support, Visual Walkthrough, Greater Depth & Home Guide',
      actionType: 'help-packs',
    },
    {
      id: 'study-card',
      label: 'Printable Study Card & Step-by-Step Guide',
      detail: 'Worked example, step-by-step guide, quick rescue & practice task',
      actionType: 'study-card',
    },
    {
      id: 'exit-tickets',
      label: '4-Up Printable Exit Tickets + Staff Answer Key',
      detail: 'Cut-and-distribute A4 AfL check slips for end of lesson',
      actionType: 'exit-tickets',
    },
  ];

  if (scratchLesson && scratchGuide?.isScratchLesson) {
    resourceInventory.push({
      id: 'scratch-atlas',
      label: `Scratch Visual Coding Guide (${lesson.title})`,
      detail: `${scratchGuide.visuals.length} visual block cards & step-by-step block recipe`,
      actionType: 'scratch-atlas',
    });
  } else if (toolGuide) {
    resourceInventory.push({
      id: 'tool-atlas',
      label: `${toolGuide.name} Visual Tool Guide`,
      detail: `${toolGuide.workspaceCallouts.length} annotated workspace callouts & lab walkthrough`,
      actionType: 'tool-atlas',
    });
  }

  const customLinks = homePack?.externalResources ?? [];
  customLinks.forEach((link) => {
    resourceInventory.push({
      id: `ext_${link.id}`,
      label: `Lesson Resource Link: ${link.title}`,
      detail: link.note || link.kind,
      actionType: 'external',
      url: link.url,
    });
  });

  // Include all matching integrated resources across Lesson (STP), Unit (MTP), Term, Year, and Whole School (LTP)
  const extraSchoolLinks = getIntegratedResourcesForContext(db, {
    yearGroup: unit.yearGroup,
    term: unit.term as TermId,
    unitId: unit.id,
    lessonId: lesson.id,
  });
  extraSchoolLinks.forEach((xl) => {
    const scopeTag =
      xl.planLevel && xl.planLevel !== 'resource'
        ? `${xl.planLevel.toUpperCase()} Resource`
        : xl.uploadedFileName
          ? 'Uploaded Resource'
          : 'Resource Link';
    resourceInventory.push({
      id: `school_ext_${xl.id}`,
      label: `${scopeTag}: ${xl.title}`,
      detail: xl.note || xl.uploadedFileName || xl.category,
      actionType: 'external',
      url: xl.url,
    });
  });

  // Bottom 2: Resources text
  const resourcesText = [
    `25-PC Computing Lab (${activeDuration} min ${scheduleMode === 'ramadan' ? 'Ramadan' : 'Normal'} slot) · ${toolName} · Interactive Whiteboard`,
    ...resourceInventory.map((r) => `• ${r.label}`),
  ].join('\n');

  // Bottom 3: Evaluation / Assessment Notes
  const evaluationNotes = computeLiveAssessmentSummary(lesson, db);

  const generatedData: ShortTermPlanData = {
    subject: SCHOOL_INFO.subject,
    topic: `${
      /^unit\s+\d+/i.test(unit.title.trim())
        ? unit.title
        : `Unit ${unit.unitNumber ?? ''}: ${unit.title}`
    } — Lesson ${lesson.lessonNumber}: ${lesson.title}`,
    newtonValue: valueCycle.newtonValue,
    britishValue: valueCycle.britishValue,
    qatarIdentityValue: valueCycle.qatarIdentityValue,
    characterEducationFocus: valueCycle.characterEducationFocus,
    starterActivity: starterParts.join('\n'),
    learningObjectiveWalt: walt,
    successCriteriaWilf: wilf,
    mainActivity: mainParts.join('\n'),
    differentiation: diffParts.join('\n'),
    plenary: plenaryParts.join('\n'),
    criticalThinking: criticalParts.join('\n'),
    professionalDevelopmentEvidence: pdParts.join('\n'),
    keyVocabulary,
    resources: resourcesText,
    evaluationNotes,
  };

  const hasOverride = Boolean(
    override &&
      Object.keys(override).some((k) => k !== 'updatedAt' && override[k as keyof ShortTermPlanOverride] !== undefined)
  );

  const mergedData: ShortTermPlanData = {
    ...generatedData,
    ...(override
      ? Object.fromEntries(
          Object.entries(override).filter(([k, v]) => k !== 'updatedAt' && typeof v === 'string')
        )
      : {}),
  };

  return {
    data: mergedData,
    isEdited: hasOverride,
    updatedAt: override?.updatedAt,
    weekLabel,
    dateRangeLabel,
    yearGroup: unit.yearGroup,
    term: unit.term,
    specialEvent: week?.specialEvent,
    pacingGuidance: week?.pacingGuidance,
    ncObjectives,
    onlineSafetyThread,
    resourceInventory,
  };
}

function formatMultilineHtml(text: string): string {
  return escapePrintHtml(text).replace(/\n/g, '<br />');
}

/**
 * Generates clean, self-contained HTML matching the official NIS West Bay Short Term Planning PDF layout,
 * suitable for printing a single week or an entire 12-week term pack in A4 Landscape.
 */
export function buildShortTermPlanPageHtml(plan: GeneratedShortTermPlan, teacherName: string): string {
  const crestSrc = resolveBrandAssetUrl(SCHOOL_INFO.schoolCrestUrl);
  const brandSrc = resolveBrandAssetUrl(SCHOOL_INFO.logoUrl);
  const d = plan.data;

  return `
    <section class="nis-stp-page" style="page-break-after: always; break-after: page; font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0f172a; margin-bottom: 18px;">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);height:5px;width:100%;margin-bottom:6px;border-radius:3px;overflow:hidden;">
        <div style="background:#2554D4;"></div>
        <div style="background:#E04E32;"></div>
        <div style="background:#0F8B6D;"></div>
        <div style="background:#D98A16;"></div>
      </div>
      <!-- Official Dual-Crest Header -->
      <table style="width: 100%; table-layout: fixed; border-collapse: collapse; margin-bottom: 8px; word-break: break-word;">
        <tr>
          <td style="width: 72px; text-align: center; vertical-align: middle; border-right: 1.5px solid #94a3b8; padding: 4px 8px;">
            <img src="${escapePrintHtml(crestSrc)}" alt="NIS West Bay Crest" style="width: 56px; height: 56px; object-fit: contain;" />
          </td>
          <td style="text-align: center; vertical-align: middle; padding: 4px 12px; overflow-wrap: anywhere;">
            <div style="font-size: 16px; font-weight: 800; letter-spacing: 0.04em; color: #1E3A8A;">NEWTON INTERNATIONAL SCHOOL WEST BAY</div>
            <div style="font-size: 10px; color: #475569; margin-top: 2px;">www.newtoninternationalschool.edu.qa</div>
            <div style="font-size: 10.5px; font-style: italic; color: #1e293b; margin-top: 2px;">“An international community of learners striving for excellence and celebrating success”</div>
            <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 4px;">Short Term Planning</div>
          </td>
          <td style="width: 72px; text-align: center; vertical-align: middle; border-left: 1.5px solid #94a3b8; padding: 4px 8px;">
            <img src="${escapePrintHtml(brandSrc)}" alt="MyComputing Logic Prism Emblem" style="width: 56px; height: 56px; object-fit: contain;" />
          </td>
        </tr>
      </table>

      <!-- Meta Row 1 & Row 2 -->
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 6px; font-size: 10.5px;">
        <tr>
          <td style="border: 1px solid #334155; padding: 5px 8px; font-weight: 700; width: 32%; background: #f8fafc;">
            Newton International School West Bay
          </td>
          <td style="border: 1px solid #334155; padding: 5px 8px; width: 22%;">
            <strong>Subject:</strong> ${escapePrintHtml(d.subject)}
          </td>
          <td style="border: 1px solid #334155; padding: 5px 8px; width: 16%;">
            <strong>Year:</strong> ${escapePrintHtml(plan.yearGroup)}
          </td>
          <td style="border: 1px solid #334155; padding: 5px 8px; width: 30%;">
            <strong>Week:</strong> ${escapePrintHtml(plan.term)} · ${escapePrintHtml(plan.weekLabel)}
          </td>
        </tr>
        <tr>
          <td colspan="4" style="border: 1px solid #334155; padding: 5px 8px; line-height: 1.45;">
            <strong>Topic:</strong> ${escapePrintHtml(d.topic)}
            &nbsp;&nbsp;|&nbsp;&nbsp;
            <strong>Teacher:</strong> ${escapePrintHtml(teacherName)}
            <br />
            <strong>Newton Value:</strong> ${escapePrintHtml(d.newtonValue)}
            &nbsp;&nbsp;|&nbsp;&nbsp;
            <strong>British Value:</strong> ${escapePrintHtml(d.britishValue)}
            &nbsp;&nbsp;|&nbsp;&nbsp;
            <strong>Qatar Identity and Values:</strong> ${escapePrintHtml(d.qatarIdentityValue)}
            &nbsp;&nbsp;|&nbsp;&nbsp;
            <strong>Character Education focus:</strong> ${escapePrintHtml(d.characterEducationFocus)}
          </td>
        </tr>
      </table>

      <!-- Main 8-Column Landscape Table -->
      <table class="hs-table" style="width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 9.5px; line-height: 1.38;">
        <thead>
          <tr style="background: #1E3A8A; color: #FFFFFF;">
            <th style="border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; padding: 5px; text-align: left; width: 11%;">Starter Activity</th>
            <th style="border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; padding: 5px; text-align: left; width: 11%;">Learning Objective (WALT)</th>
            <th style="border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; padding: 5px; text-align: left; width: 12%;">Success criteria (WILF)</th>
            <th style="border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; padding: 5px; text-align: left; width: 20%;">Main Activity: Teaching Strategies, Whole Class Teaching,</th>
            <th style="border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; padding: 5px; text-align: left; width: 15%;">Differentiation</th>
            <th style="border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; padding: 5px; text-align: left; width: 11%;">Plenary</th>
            <th style="border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; padding: 5px; text-align: left; width: 10%;">Critical thinking</th>
            <th style="border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; padding: 5px; text-align: left; width: 10%;">Professional development evidence</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border: 1px solid #334155; padding: 6px; vertical-align: top;">${formatMultilineHtml(d.starterActivity)}</td>
            <td style="border: 1px solid #334155; padding: 6px; vertical-align: top; font-weight: 600;">${formatMultilineHtml(d.learningObjectiveWalt)}</td>
            <td style="border: 1px solid #334155; padding: 6px; vertical-align: top;">${formatMultilineHtml(d.successCriteriaWilf)}</td>
            <td style="border: 1px solid #334155; padding: 6px; vertical-align: top;">${formatMultilineHtml(d.mainActivity)}</td>
            <td style="border: 1px solid #334155; padding: 6px; vertical-align: top;">${formatMultilineHtml(d.differentiation)}</td>
            <td style="border: 1px solid #334155; padding: 6px; vertical-align: top;">${formatMultilineHtml(d.plenary)}</td>
            <td style="border: 1px solid #334155; padding: 6px; vertical-align: top;">${formatMultilineHtml(d.criticalThinking)}</td>
            <td style="border: 1px solid #334155; padding: 6px; vertical-align: top;">${formatMultilineHtml(d.professionalDevelopmentEvidence)}</td>
          </tr>
        </tbody>
      </table>

      <!-- Bottom 3-Row Table -->
      <table style="width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 9.5px; line-height: 1.4;">
        <tr>
          <td style="border: 1px solid #334155; padding: 5px 8px; width: 18%; font-weight: 700; background: #f8fafc; vertical-align: top;">Key Vocabulary:</td>
          <td style="border: 1px solid #334155; padding: 5px 8px; vertical-align: top;">${formatMultilineHtml(d.keyVocabulary)}</td>
        </tr>
        <tr>
          <td style="border: 1px solid #334155; padding: 5px 8px; font-weight: 700; background: #f8fafc; vertical-align: top;">Resources:</td>
          <td style="border: 1px solid #334155; padding: 5px 8px; vertical-align: top;">${formatMultilineHtml(d.resources)}</td>
        </tr>
        <tr>
          <td style="border: 1px solid #334155; padding: 5px 8px; font-weight: 700; background: #f8fafc; vertical-align: top;">Evaluation/Assessment Notes:</td>
          <td style="border: 1px solid #334155; padding: 5px 8px; vertical-align: top;">${formatMultilineHtml(d.evaluationNotes)}</td>
        </tr>
      </table>
    </section>
  `;
}

export function buildTermShortTermPlansPackHtml(
  plans: GeneratedShortTermPlan[],
  teacherName: string
): string {
  return plans
    .map((p, idx) => {
      const html = buildShortTermPlanPageHtml(p, teacherName);
      if (idx === plans.length - 1) {
        return html.replace('page-break-after: always; break-after: page;', 'page-break-after: auto; break-after: auto;');
      }
      return html;
    })
    .join('\n');
}
