import { dataService } from '../services/dataService';
import type { ActionPlanItem, AfLDatabase, YearGroup } from '../types/afl';
import { generateExamPaper } from './examGeneratorEngine';
import { computeLongitudinalKpiReport } from './longitudinalAnalyticsEngine';
import { getEffectiveBellSchedule } from './schoolTimetableEngine';
import { buildFridayParentDigest } from './teacherAdminExports';

export type AgentActionKind =
  | 'toggle_ramadan_mode'
  | 'assign_rag_support_packs'
  | 'generate_and_save_exam'
  | 'seed_kpi_action_plan'
  | 'add_extra_resource_link'
  | 'toggle_exam_lockdown'
  | 'toggle_home_mode_settings'
  | 'draft_friday_parent_digest'
  | 'update_focus_light'
  | 'run_health_sweep';

export interface ProposedAgentAction {
  id: string;
  kind: AgentActionKind;
  title: string;
  description: string;
  impactLabel: string;
  requiresAdmin?: boolean;
  payload: Record<string, unknown>;
}

export interface AgentHealthFinding {
  id: string;
  severity: 'info' | 'attention' | 'urgent';
  title: string;
  detail: string;
  proposedFix?: ProposedAgentAction;
}

export interface PlatformHealthReport {
  checkedAt: string;
  healthScore: number;
  summary: string;
  findings: AgentHealthFinding[];
}

export interface AgentChatResponse {
  replyText: string;
  proposedAction?: ProposedAgentAction;
  copyableOutput?: {
    title: string;
    content: string;
  };
}

/**
 * Autonomous Platform Maintenance & Readiness Sweep Agent.
 * Inspects live school data and surfaces actionable issues with 1-click confirmable fixes.
 */
export function runPlatformHealthSweep(db: AfLDatabase): PlatformHealthReport {
  const findings: AgentHealthFinding[] = [];
  let score = 100;

  // 1. Unreviewed Safeguarding Alerts
  const unreviewedSg = (db.settings.schedule.safeguardingAlerts ?? []).filter(
    (a) => !a.reviewedByDslAt
  );
  if (unreviewedSg.length > 0) {
    score -= 18;
    findings.push({
      id: 'hf_sg',
      severity: 'urgent',
      title: `${unreviewedSg.length} Unreviewed Safeguarding ${unreviewedSg.length === 1 ? 'Alert' : 'Alerts'}`,
      detail: 'Open Controls & Log → DSL Safeguarding Queue to review and sign off.',
    });
  }

  // 2. Active Silent Hands
  const silentHands = db.assessments.filter((a) => a.needsHelp && !a.absent);
  if (silentHands.length > 0) {
    score -= Math.min(12, silentHands.length * 3);
    findings.push({
      id: 'hf_hands',
      severity: 'attention',
      title: `${silentHands.length} Active Silent ${silentHands.length === 1 ? 'Hand' : 'Hands'} Raised`,
      detail: 'Pupils have quietly requested help in Live Heatmap. Sort by "Needs Help First" to triage.',
    });
  }

  // 3. Red RAG Pupils without Guided Support Packs
  const redAssessments = db.assessments.filter((a) => a.currentRating === 'red' && !a.absent);
  const redPupilCodes = Array.from(new Set(redAssessments.map((a) => a.studentCode)));
  if (redPupilCodes.length > 0) {
    score -= Math.min(15, redPupilCodes.length * 3);
    findings.push({
      id: 'hf_red_support',
      severity: 'attention',
      title: `${redPupilCodes.length} ${redPupilCodes.length === 1 ? 'Pupil' : 'Pupils'} Flagged Red — Ready for Support Packs`,
      detail: 'The Support Agent can automatically assign Guided Support teaching aids to every Red pupil.',
      proposedFix: {
        id: `fix_red_${Date.now()}`,
        kind: 'assign_rag_support_packs',
        title: `Assign Guided Support Packs to ${redPupilCodes.length} Red Pupils`,
        description: `Delivers a tailored Guided Support pack for each Red pupil’s current focus lesson.`,
        impactLabel: `${redPupilCodes.length} pupils updated`,
        payload: { studentCodes: redPupilCodes },
      },
    });
  }

  // 4. KPI Gap Check (Real Data)
  const kpiReport = computeLongitudinalKpiReport({
    db,
    scope: 'year',
    yearFilter: 'All KS2',
  });
  const weakKpis = kpiReport.kpis.filter((k) => k.status === 'focus');
  const existingPlanKeys = new Set((db.settings.schedule.actionPlans ?? []).map((p) => p.linkedKpiKey));
  const uncoveredWeak = weakKpis.find((k) => !existingPlanKeys.has(k.key));
  if (uncoveredWeak) {
    score -= 10;
    findings.push({
      id: 'hf_kpi',
      severity: 'attention',
      title: `KPI Below Benchmark: ${uncoveredWeak.label} (${uncoveredWeak.value}${uncoveredWeak.unitSuffix})`,
      detail: `Target benchmark is ${uncoveredWeak.benchmark}${uncoveredWeak.unitSuffix}. No Action Plan is currently linked to this KPI.`,
      proposedFix: {
        id: `fix_kpi_${Date.now()}`,
        kind: 'seed_kpi_action_plan',
        title: `Create Action Plan for ${uncoveredWeak.label}`,
        description: `Seeds a Develop → Execute → Evaluate Action Plan targeting ${uncoveredWeak.benchmark}${uncoveredWeak.unitSuffix}.`,
        impactLabel: '1 Action Plan created',
        payload: { kpiKey: uncoveredWeak.key },
      },
    });
  }

  // 5. School Exam Template & Exam Bank check
  const savedExamsCount = (db.settings.schedule.savedExams ?? []).length;
  if (savedExamsCount === 0) {
    score -= 5;
    findings.push({
      id: 'hf_exam',
      severity: 'info',
      title: 'Department Exam Bank Is Empty',
      detail: 'Generate a sample Combined Theory + Practical Exam paper ready for moderation or Google Drive export.',
      proposedFix: {
        id: `fix_exam_${Date.now()}`,
        kind: 'generate_and_save_exam',
        title: 'Generate Year 4 Combined Sample Exam',
        description: 'Builds a shuffled Theory + 25-Mark Practical exam using your active school template and saves it to Exam Bank.',
        impactLabel: '1 Exam saved',
        payload: { yearGroup: 'Year 4', examType: 'combined', scope: 'unit' },
      },
    });
  }

  // 6. Home Mode & E-Safety Readiness
  const homeCfg = dataService.getHomeModeSettings();
  if (!homeCfg.autoAfterSchoolHours || !homeCfg.requireESafetyPledge) {
    score -= 6;
    findings.push({
      id: 'hf_home',
      severity: 'info',
      title: 'After-School Home Mode & E-Safety Pledge Not Fully Active',
      detail: 'Enable automatic after-school Home Mode (no countdown timers) and mandatory E-Safety Pledge.',
      proposedFix: {
        id: `fix_home_${Date.now()}`,
        kind: 'toggle_home_mode_settings',
        title: 'Enable Auto Home Mode & E-Safety Pledge',
        description: 'Activates after-school Home Learning theme, hides countdown timers at home, and enforces the 1-tap E-Safety check.',
        impactLabel: 'Home Mode & E-Safety enabled',
        payload: { autoAfterSchoolHours: true, requireESafetyPledge: true },
      },
    });
  }

  // 7. Central School Google Drive Folder
  if (!db.settings.schedule.schoolDriveFolderId) {
    findings.push({
      id: 'hf_drive',
      severity: 'info',
      title: 'Central School Google Drive Folder ID Not Linked Yet',
      detail: 'Open Controls & Log → Staff & Governance to paste your shared School Drive Folder ID (Personal Drive & local download still work).',
    });
  }

  const finalScore = Math.max(45, Math.min(100, score));
  const summary =
    findings.length === 0
      ? 'All systems look healthy — zero urgent safeguarding, RAG, or configuration gaps detected.'
      : `Completed maintenance sweep across ${db.students.filter((s) => s.active).length} active pupils and ${db.units.length} units. Found ${findings.length} item(s) to review.`;

  return {
    checkedAt: new Date().toISOString(),
    healthScore: finalScore,
    summary,
    findings,
  };
}

function detectYearGroup(prompt: string): YearGroup {
  if (/year\s*3|y3/i.test(prompt)) return 'Year 3';
  if (/year\s*4|y4/i.test(prompt)) return 'Year 4';
  if (/year\s*5|y5/i.test(prompt)) return 'Year 5';
  if (/year\s*6|y6/i.test(prompt)) return 'Year 6';
  return 'Year 4';
}

function detectClassName(prompt: string, db: AfLDatabase): string | undefined {
  const classes = db.classStates.map((c) => c.className);
  const lower = prompt.toLowerCase();
  return classes.find((c) => lower.includes(c.toLowerCase()));
}

/**
 * Natural-language Teacher Assistant interpreter.
 * Maps plain-English requests into helpful responses + confirmable platform actions.
 */
export function interpretTeacherAgentPrompt(
  prompt: string,
  db: AfLDatabase,
  actorName: string
): AgentChatResponse {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();

  // 1. Health / Maintenance check
  if (/health|audit|sweep|maint|check platform|status|readiness/i.test(lower)) {
    const report = runPlatformHealthSweep(db);
    return {
      replyText: `Platform Health Score: ${report.healthScore}/100. ${report.summary}${
        report.findings.length > 0
          ? '\n\nTop findings:\n' + report.findings.slice(0, 4).map((f) => `• ${f.title}`).join('\n')
          : ''
      }`,
      proposedAction: report.findings.find((f) => f.proposedFix)?.proposedFix,
    };
  }

  // 2. Ramadan timetable toggle
  if (/ramadan/i.test(lower)) {
    const schedule = getEffectiveBellSchedule(db.settings.schedule.schoolBellSchedule);
    const turnOff = /\b(off|disable|normal|stop|end)\b/i.test(lower);
    const turnOn = /\b(on|enable|force|start|switch|activate)\b/i.test(lower) || !schedule.forceRamadanMode;
    const nextState = turnOff ? false : turnOn;
    return {
      replyText: `I can ${nextState ? 'enable' : 'switch off'} Force Ramadan Timetable mode. This will automatically scale bell countdowns and Short-Term Plan durations (${nextState ? '35-min Ramadan periods' : '50-min Normal periods'}).`,
      proposedAction: {
        id: `act_ramadan_${Date.now()}`,
        kind: 'toggle_ramadan_mode',
        title: nextState ? 'Enable Ramadan Timetable (35 min)' : 'Return to Normal Timetable (50 min)',
        description: `Updates School Bell Schedule forceRamadanMode to ${nextState ? 'ON' : 'OFF'} and scales all lesson plans automatically.`,
        impactLabel: nextState ? 'Ramadan Mode ON' : 'Normal Mode ON',
        requiresAdmin: true,
        payload: { enabled: nextState },
      },
    };
  }

  // 3. Exam generation
  if (/exam|test paper|assessment paper|mark scheme/i.test(lower)) {
    const yearGroup = detectYearGroup(clean);
    const examType = /practical only/i.test(lower)
      ? 'practical'
      : /theor/i.test(lower) && !/practical|combined/i.test(lower)
        ? 'theoretical'
        : 'combined';
    const scope = /whole year|end of year|annual/i.test(lower)
      ? 'year'
      : /term/i.test(lower)
        ? 'term'
        : 'unit';
    return {
      replyText: `Ready to build a freshly shuffled ${yearGroup} ${examType} exam (${scope} scope) formatted with your active whole-school exam & mark scheme templates.`,
      proposedAction: {
        id: `act_exam_${Date.now()}`,
        kind: 'generate_and_save_exam',
        title: `Generate & Save ${yearGroup} ${examType} Exam (${scope})`,
        description: 'Creates the pupil paper + confidential mark scheme using all enabled question types and saves it straight to Exam Bank.',
        impactLabel: 'Saved to Exam Bank',
        payload: { yearGroup, examType, scope },
      },
    };
  }

  // 4. Support packs for Red pupils
  if (/red pupil|support pack|intervention|struggling|help pack/i.test(lower)) {
    const targetClass = detectClassName(clean, db);
    const redCodes = Array.from(
      new Set(
        db.assessments
          .filter(
            (a) =>
              a.currentRating === 'red' &&
              !a.absent &&
              (!targetClass || a.className === targetClass)
          )
          .map((a) => a.studentCode)
      )
    );
    if (redCodes.length === 0) {
      return {
        replyText: `Great news — there are currently 0 pupils flagged Red${targetClass ? ` in Class ${targetClass}` : ''}. No emergency intervention packs needed right now.`,
      };
    }
    return {
      replyText: `I found ${redCodes.length} Red-flagged ${redCodes.length === 1 ? 'pupil' : 'pupils'}${targetClass ? ` in Class ${targetClass}` : ''}. Approve below to automatically assign Guided Support packs to each of them.`,
      proposedAction: {
        id: `act_red_${Date.now()}`,
        kind: 'assign_rag_support_packs',
        title: `Assign Guided Support Packs (${redCodes.length} pupils)`,
        description: `Delivers differentiated Guided Support teaching aids for each Red pupil${targetClass ? ` in ${targetClass}` : ''}.`,
        impactLabel: `${redCodes.length} packs assigned`,
        payload: { studentCodes: redCodes },
      },
    };
  }

  // 5. Action Plan / KPI
  if (/action plan|kpi/i.test(lower)) {
    const kpiReport = computeLongitudinalKpiReport({ db, scope: 'year', yearFilter: 'All KS2' });
    const lowest = [...kpiReport.kpis].sort((a, b) => a.value - b.value)[0];
    return {
      replyText: `Current weakest KPI is **${lowest.label}** at ${lowest.value}${lowest.unitSuffix} (benchmark ${lowest.benchmark}${lowest.unitSuffix}). I can seed a structured Develop → Execute → Evaluate Action Plan linked directly to this KPI.`,
      proposedAction: {
        id: `act_plan_${Date.now()}`,
        kind: 'seed_kpi_action_plan',
        title: `Create Action Plan for ${lowest.label}`,
        description: `Sets baseline ${lowest.value}${lowest.unitSuffix}, target ${lowest.benchmark}${lowest.unitSuffix}, and 3 measurable milestones.`,
        impactLabel: '1 Action Plan added',
        payload: { kpiKey: lowest.key },
      },
    };
  }

  // 6. Friday Parent Digest
  if (/parent|digest|outlook|classdojo|friday/i.test(lower)) {
    const targetClass = detectClassName(clean, db) ?? db.classStates[0]?.className ?? '3B';
    const classState = db.classStates.find((c) => c.className === targetClass);
    const unit =
      db.units.find((u) => u.id === classState?.activeUnitId) ?? db.units[0];
    const lesson =
      db.lessons.find((l) => l.id === classState?.activeLessonId) ?? db.lessons[0];
    const digest = buildFridayParentDigest({
      unit,
      classLabel: targetClass,
      teacherName: actorName,
    });
    return {
      replyText: `I drafted this week’s Friday Parent Digest for **Class ${targetClass}** (${unit.title}). You can copy it straight into Microsoft Outlook or ClassDojo below.`,
      copyableOutput: {
        title: `Friday Parent Digest — Class ${targetClass} (Outlook & ClassDojo)`,
        content: digest.plainText,
      },
    };
  }

  // 7. Extra Resource Link
  if (/add link|resource link|http:\/\/|https:\/\//i.test(lower)) {
    const urlMatch = clean.match(/https?:\/\/[^\s]+/i);
    const url = urlMatch ? urlMatch[0] : 'https://www.bbc.co.uk/bitesize/subjects/zvnrq6f';
    const yearGroup = /year\s*[3-6]/i.test(clean) ? detectYearGroup(clean) : 'All KS2';
    return {
      replyText: `I can add this curated Computing link (${url}) for **${yearGroup}** so it appears automatically in Short Term Plans and Pupil Step 1.`,
      proposedAction: {
        id: `act_link_${Date.now()}`,
        kind: 'add_extra_resource_link',
        title: `Add Extra Resource Link (${yearGroup})`,
        description: `URL: ${url} · Visible to pupils and injected into matching lesson plans.`,
        impactLabel: '1 link added',
        payload: {
          title: url.includes('bbc') ? 'BBC Bitesize KS2 Computing' : 'Teacher Computing Resource',
          url,
          yearGroup,
        },
      },
    };
  }

  // 8. Home Mode & E-Safety
  if (/home mode|after school|e-safety|esafety|independent/i.test(lower)) {
    const forceOn = /force|preview|test home/i.test(lower);
    const forceOff = /disable force|school mode|turn off force/i.test(lower);
    return {
      replyText: forceOn
        ? 'I can activate **Force Home Mode** so you can preview the after-school Home Learning theme, E-Safety pledge, and independent work hub immediately.'
        : 'After-school Home Mode automatically hides countdown timers outside Qatar bell hours, switches to the calm Home theme, enforces the E-Safety pledge, and logs all pupil activities.',
      proposedAction: {
        id: `act_home_${Date.now()}`,
        kind: 'toggle_home_mode_settings',
        title: forceOn
          ? 'Preview Home Practice Mode Now'
          : forceOff
            ? 'Return to Automatic School-Hours Detection'
            : 'Enforce Auto Home Mode & E-Safety Pledge',
        description: 'Updates Home Mode & E-Safety settings immediately across pupil portals.',
        impactLabel: forceOn ? 'Force Home Mode ON' : 'Auto Home Mode ON',
        payload: {
          autoAfterSchoolHours: true,
          forceHomeMode: forceOn ? true : forceOff ? false : dataService.getHomeModeSettings().forceHomeMode,
          requireESafetyPledge: true,
        },
      },
    };
  }

  // 9. Classroom Focus Light / Exam Lockdown
  if (/lockdown|exam mode|lock class/i.test(lower)) {
    const targetClass = detectClassName(clean, db) ?? db.classStates[0]?.className ?? '3B';
    const unlock = /unlock|end|stop|off/i.test(lower);
    return {
      replyText: `I can ${unlock ? 'end' : 'activate'} **Lab Exam Focus Mode** for Class ${targetClass}.`,
      proposedAction: {
        id: `act_lock_${Date.now()}`,
        kind: 'toggle_exam_lockdown',
        title: `${unlock ? 'End' : 'Activate'} Exam Focus Mode — Class ${targetClass}`,
        description: unlock
          ? 'Re-enables Games, Trading, and Study Helper for pupils.'
          : 'Displays calm Assessment Focus banner and pauses Games, Trading & Study Helper.',
        impactLabel: `Class ${targetClass}`,
        payload: { className: targetClass, active: !unlock },
      },
    };
  }

  if (/focus light|eyes on board|red light|green light|amber light/i.test(lower)) {
    const light = /red|eyes on board/i.test(lower)
      ? 'red'
      : /amber|partner/i.test(lower)
        ? 'amber'
        : 'green';
    return {
      replyText: `Ready to switch the synced Classroom Focus Light to **${light.toUpperCase()}**.`,
      proposedAction: {
        id: `act_light_${Date.now()}`,
        kind: 'update_focus_light',
        title: `Set Classroom Focus Light to ${light.toUpperCase()}`,
        description: 'Syncs the live classroom focus signal across pupil screens.',
        impactLabel: `Light → ${light.toUpperCase()}`,
        payload: { light },
      },
    };
  }

  // Default helpful guidance
  return {
    replyText:
      'I can help manage MyComputing for you! Try asking me to:\n• "Run a platform health check"\n• "Generate a Year 5 Combined Exam"\n• "Assign support packs to Red pupils"\n• "Switch Ramadan timetable on/off"\n• "Draft Friday parent digest for 4A"\n• "Create an Action Plan for our lowest KPI"\n• "Preview Home Practice Mode & E-Safety"\n• "Add resource link https://..."',
  };
}

/**
 * Executes an approved Teacher Agent action safely and logs it to the audit trail.
 */
export function executeApprovedAgentAction(
  action: ProposedAgentAction,
  db: AfLDatabase,
  actorName: string,
  originalPrompt: string
): { ok: boolean; message: string } {
  let message = '';
  let affectedCount = 1;

  switch (action.kind) {
    case 'toggle_ramadan_mode': {
      const enabled = Boolean(action.payload.enabled);
      dataService.setForceRamadanMode(enabled, actorName);
      message = enabled
        ? 'Ramadan Timetable Mode enabled (35-minute periods & auto-scaled Short Term Plans).'
        : 'Returned to Normal School Timetable Mode (50-minute periods).';
      break;
    }

    case 'assign_rag_support_packs': {
      const codes = (action.payload.studentCodes as string[]) ?? [];
      let assigned = 0;
      for (const code of codes) {
        const student = db.students.find((s) => s.code === code);
        const redA = db.assessments.find((a) => a.studentCode === code && a.currentRating === 'red' && !a.absent);
        if (student && redA) {
          dataService.assignTeachingAid({
            lessonId: redA.lessonId,
            aidId: `agent_support_${redA.lessonId}`,
            aidTitle: 'Guided Support Pack (Step-by-Step Scaffold)',
            category: 'starter-scaffold',
            targetType: 'pupil',
            targetId: student.code,
            className: student.className,
            teacherNote: `Assigned via Staff Support Agent (${actorName}) to help build confidence on this lesson.`,
          });
          assigned += 1;
        }
      }
      affectedCount = assigned;
      message = `Assigned Guided Support packs to ${assigned} Red-flagged ${assigned === 1 ? 'pupil' : 'pupils'}.`;
      break;
    }

    case 'generate_and_save_exam': {
      const yearGroup = (action.payload.yearGroup as YearGroup) ?? 'Year 4';
      const examType = (action.payload.examType as 'theoretical' | 'practical' | 'combined') ?? 'combined';
      const scope = (action.payload.scope as 'unit' | 'term' | 'year') ?? 'unit';
      const paper = generateExamPaper({
        db,
        yearGroup,
        scope,
        examType,
        tier: 'mixed',
        createdBy: actorName,
      });
      dataService.saveExamPaper(paper);
      message = `Generated and saved "${paper.title}" (${paper.totalMarks} marks) to the Department Exam Bank.`;
      break;
    }

    case 'seed_kpi_action_plan': {
      const report = computeLongitudinalKpiReport({ db, scope: 'year', yearFilter: 'All KS2' });
      const targetKey = String(action.payload.kpiKey ?? '');
      const kpi = report.kpis.find((k) => k.key === targetKey) ?? report.kpis[0];
      const now = new Date().toISOString();
      const plan: ActionPlanItem = {
        id: `ap_${Date.now()}`,
        title: `Raise ${kpi.label} to ${kpi.benchmark}${kpi.unitSuffix}`,
        scope: 'term',
        yearGroup: 'All KS2',
        linkedKpiKey: kpi.key,
        linkedKpiLabel: kpi.label,
        baselineKpiValue: kpi.value,
        targetKpiValue: kpi.benchmark,
        unitSuffix: kpi.unitSuffix,
        ownerName: actorName,
        successCriteria: `Achieve at least ${kpi.benchmark}${kpi.unitSuffix} on ${kpi.label} by end of term.`,
        resourcesRequired: 'Guided Support Packs, PRIMM Trace cards, and Home Practice revision missions.',
        startDate: now.slice(0, 10),
        targetDate: new Date(Date.now() + 42 * 86400_000).toISOString().slice(0, 10),
        status: 'in-progress',
        milestones: [
          {
            id: `ms_${Date.now()}_1`,
            title: 'Identify Red/Amber pupils and assign targeted support packs',
            dueDate: new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 10),
            done: false,
          },
          {
            id: `ms_${Date.now()}_2`,
            title: 'Run mid-term AfL heatmap check & moderation review',
            dueDate: new Date(Date.now() + 25 * 86400_000).toISOString().slice(0, 10),
            done: false,
          },
          {
            id: `ms_${Date.now()}_3`,
            title: 'Evaluate final KPI impact and record reflection',
            dueDate: new Date(Date.now() + 42 * 86400_000).toISOString().slice(0, 10),
            done: false,
          },
        ],
        evidenceLog: [
          {
            id: `ev_${Date.now()}`,
            date: now.slice(0, 10),
            author: actorName,
            note: `Baseline recorded at ${kpi.value}${kpi.unitSuffix} via Staff Maintenance Agent.`,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      dataService.upsertActionPlan(plan);
      message = `Created Action Plan "${plan.title}" in KPIs & Action Plan.`;
      break;
    }

    case 'add_extra_resource_link': {
      const url = String(action.payload.url ?? 'https://www.bbc.co.uk/bitesize/subjects/zvnrq6f');
      const title = String(action.payload.title ?? 'Computing Learning Resource');
      const yearGroup = (action.payload.yearGroup as YearGroup | 'All KS2') ?? 'All KS2';
      dataService.addSchoolExtraResourceLink({
        id: `xlink_${Date.now()}`,
        title,
        url,
        category: 'interactive',
        scope: 'school',
        yearGroup,
        note: `Added by ${actorName} via Staff Assistant`,
        visibleToPupils: true,
        createdBy: actorName,
        createdAt: new Date().toISOString(),
      });
      message = `Added "${title}" (${yearGroup}) to Extra Resource Links.`;
      break;
    }

    case 'toggle_exam_lockdown': {
      const className = String(action.payload.className ?? '');
      const active = Boolean(action.payload.active);
      dataService.setClassExamLockdown(
        className,
        active ? { active: true, examTitle: 'KS2 Computing Assessment' } : null
      );
      message = active
        ? `Exam Focus Mode activated for Class ${className}.`
        : `Exam Focus Mode ended for Class ${className}.`;
      break;
    }

    case 'toggle_home_mode_settings': {
      dataService.saveHomeModeSettings({
        autoAfterSchoolHours: Boolean(action.payload.autoAfterSchoolHours ?? true),
        forceHomeMode: Boolean(action.payload.forceHomeMode ?? false),
        requireESafetyPledge: Boolean(action.payload.requireESafetyPledge ?? true),
      });
      message = action.payload.forceHomeMode
        ? 'Home Practice Mode is now forced ON for preview/remote learning (no timers, E-Safety pledge active).'
        : 'Automatic After-School Home Mode & E-Safety Pledge enabled.';
      break;
    }

    case 'update_focus_light': {
      const light = (action.payload.light as 'green' | 'amber' | 'red') ?? 'green';
      dataService.updateScheduleSettings({ classroomFocusLight: light });
      message = `Synced Classroom Focus Light updated to ${light.toUpperCase()}.`;
      break;
    }

    default:
      message = 'Completed maintenance check.';
  }

  dataService.recordAgentActionLog({
    requestedBy: actorName,
    prompt: originalPrompt,
    actionType: action.kind,
    summary: message,
    status: 'executed',
    affectedCount,
  });

  return { ok: true, message };
}
