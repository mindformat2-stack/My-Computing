import { lookupArabicComputingTerm } from '../data/arabicComputingGlossary';
import { HOUSE_STYLE_CRESTS } from '../data/houseStyleAssets';
import type { AfLDatabase, QuizQuestion, Student } from '../types/afl';
import { getPupilFirstName } from './aflHelpers';
import { deterministicShuffleOptions } from './magicalBirds';
import { escapePrintHtml } from './printHelper';
import {
  BEHAVIOUR_LEVEL_META,
  detectStudentActiveContext,
} from './smartAutomationEngine';
import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';

export const OBSERVATION_CHIPS = [
  'Independent debugger',
  'Helped lab partner kindly',
  'Used Computing vocabulary accurately',
  'Needs scaffold on loops/logic',
  'Strong logical reasoning',
  'Careful digital citizen',
  'Exceeded practical challenge',
  'Needs refocus reminder',
] as const;

export const PUPIL_REFLECTION_CHIPS = [
  'I built and tested my project!',
  'I spotted and fixed a tricky bug!',
  'I added my own creative twist!',
  'I used today’s Computing vocabulary!',
] as const;

export interface StarterWarmupQuestion {
  id: string;
  sourceLabel: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/**
 * Builds a 3-question 60-second spaced-retrieval Lab Starter drawn from previous lessons
 * in the pupil's active unit (or year group) so all 25 PCs start learning from minute 0.
 */
export function buildSpacedRetrievalStarter(
  db: AfLDatabase,
  student: Student
): StarterWarmupQuestion[] {
  const ctx = detectStudentActiveContext(db, student.code);
  const activeUnit = ctx.unit;
  const activeLessonNum = ctx.lesson?.lessonNumber ?? 1;

  const picked: StarterWarmupQuestion[] = [];
  const seenPrompts = new Set<string>();

  // 1. Prioritize individual pupil's unresolved Bug Journal entries (high-value spaced retrieval)
  const openBugs = (db.settings.schedule.bugJournalEntries ?? [])
    .filter((b) => b.studentCode === student.code && !b.fixedAt)
    .sort((a, b) => b.missedAt.localeCompare(a.missedAt));

  for (const bug of openBugs) {
    if (picked.length >= 2) break;
    if (seenPrompts.has(bug.questionPrompt) || !Array.isArray(bug.options) || bug.options.length < 2) {
      continue;
    }
    seenPrompts.add(bug.questionPrompt);
    const rawOpts = bug.options.slice(0, 4);
    const rawCorrect = Math.min(bug.correctIndex, Math.max(0, rawOpts.length - 1));
    const shuf = deterministicShuffleOptions(`starter_bug_${bug.id}`, rawOpts, rawCorrect);
    picked.push({
      id: `starter_bug_${bug.id}`,
      sourceLabel: `Bug Journal Recall · ${bug.lessonTitle}`,
      prompt: bug.questionPrompt,
      options: shuf.options,
      correctIndex: shuf.correctIndex,
      explanation: bug.explanation,
    });
  }

  // 2. Prioritize lessons where the pupil scored < 75%, then earlier lessons in active unit, then year group
  const lowScoreLessonIds = new Set(
    db.gameScores
      .filter((g) => g.studentCode === student.code && g.bestScorePct < 75)
      .map((g) => g.lessonId)
  );
  const unitLessons = activeUnit
    ? db.lessons
        .filter((l) => l.unitId === activeUnit.id)
        .sort((a, b) => b.lessonNumber - a.lessonNumber)
    : [];
  const earlierLessons = unitLessons.filter((l) => l.lessonNumber < activeLessonNum);
  const yearUnitIds = new Set(
    db.units.filter((u) => !u.isArchived && u.yearGroup === student.yearGroup).map((u) => u.id)
  );
  const yearOtherLessons = db.lessons.filter(
    (l) => yearUnitIds.has(l.unitId) && l.unitId !== activeUnit?.id
  );
  const lowScoreLessons = [...earlierLessons, ...yearOtherLessons].filter((l) =>
    lowScoreLessonIds.has(l.id)
  );

  const orderedPool = [...lowScoreLessons, ...earlierLessons, ...unitLessons, ...yearOtherLessons];

  for (const lesson of orderedPool) {
    if (picked.length >= 3) break;
    const quizItems = lesson.gameData.filter(
      (item): item is QuizQuestion =>
        'prompt' in item && 'options' in item && 'correctIndex' in item && Array.isArray(item.options)
    );
    for (const q of quizItems) {
      if (picked.length >= 3) break;
      if (seenPrompts.has(q.prompt)) continue;
      seenPrompts.add(q.prompt);
      const rawOpts = q.options.slice(0, 4);
      const rawCorrect = Math.min(q.correctIndex, Math.max(0, rawOpts.length - 1));
      const shuf = deterministicShuffleOptions(`starter_${lesson.id}_${q.id}`, rawOpts, rawCorrect);
      picked.push({
        id: `starter_${lesson.id}_${q.id}`,
        sourceLabel: lowScoreLessonIds.has(lesson.id)
          ? `Boost Recall · L${lesson.lessonNumber} (${lesson.title})`
          : `Recall · L${lesson.lessonNumber} (${lesson.title})`,
        prompt: q.prompt,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: q.explanation,
      });
      break;
    }
  }

  // Fallback vocabulary questions if a custom unit has only non-quiz games
  if (picked.length < 3 && activeUnit && activeUnit.wordWall.length >= 2) {
    for (let i = 0; i < activeUnit.wordWall.length && picked.length < 3; i++) {
      const target = activeUnit.wordWall[i];
      if (seenPrompts.has(target.term)) continue;
      seenPrompts.add(target.term);
      const distractors = activeUnit.wordWall
        .filter((w) => w.term !== target.term)
        .slice(0, 3)
        .map((w) => w.definition);
      while (distractors.length < 2) {
        distractors.push('A step-by-step computer tool used for testing designs.');
      }
      const shuf = deterministicShuffleOptions(
        `starter_vocab_${activeUnit.id}_${i}`,
        [target.definition, ...distractors],
        0
      );
      picked.push({
        id: `starter_vocab_${activeUnit.id}_${i}`,
        sourceLabel: `Word Wall Recall · ${activeUnit.title}`,
        prompt: `What does "${target.term}" mean in Computing?`,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
        explanation: `${target.term}: ${target.definition}`,
      });
    }
  }

  return picked;
}

export interface DifferentiationGroupMember {
  student: Student;
  avgQuizPct: number | null;
  redCount: number;
  amberCount: number;
  greenCount: number;
  reason: string;
}

export interface AutoDifferentiationPlan {
  className: string;
  guidedSupport: DifferentiationGroupMember[];
  independentCore: DifferentiationGroupMember[];
  greaterDepthMentors: DifferentiationGroupMember[];
}

/**
 * Automatically groups every active pupil in a class into Guided Support (Red),
 * Independent Core (Amber), and Greater Depth Mentors (Green) using recent RAG & Quiz history.
 */
export function buildDifferentiationGroups(
  db: AfLDatabase,
  className: string
): AutoDifferentiationPlan {
  const pupils = db.students
    .filter((s) => s.active && s.className === className)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const guidedSupport: DifferentiationGroupMember[] = [];
  const independentCore: DifferentiationGroupMember[] = [];
  const greaterDepthMentors: DifferentiationGroupMember[] = [];

  for (const student of pupils) {
    const recentAssessments = db.assessments
      .filter((a) => a.studentCode === student.code && !a.absent)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 9);

    const redCount = recentAssessments.filter((a) => a.currentRating === 'red').length;
    const amberCount = recentAssessments.filter((a) => a.currentRating === 'amber').length;
    const greenCount = recentAssessments.filter((a) => a.currentRating === 'green').length;
    const silentHand = recentAssessments.some((a) => a.needsHelp);

    const recentScores = db.gameScores
      .filter((g) => g.studentCode === student.code)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 3);
    const avgQuizPct =
      recentScores.length > 0
        ? Math.round(recentScores.reduce((acc, g) => acc + g.bestScorePct, 0) / recentScores.length)
        : null;

    if (silentHand || redCount >= 1 || (avgQuizPct !== null && avgQuizPct < 60)) {
      guidedSupport.push({
        student,
        avgQuizPct,
        redCount,
        amberCount,
        greenCount,
        reason: silentHand
          ? 'Silent Hand raised'
          : redCount > 0
            ? `${redCount} Red check-in${redCount === 1 ? '' : 's'}`
            : `Quiz avg ${avgQuizPct}%`,
      });
    } else if (
      (avgQuizPct !== null && avgQuizPct >= 85 && greenCount >= 1) ||
      greenCount >= 3 ||
      student.supportFlags?.greaterDepth
    ) {
      greaterDepthMentors.push({
        student,
        avgQuizPct,
        redCount,
        amberCount,
        greenCount,
        reason:
          avgQuizPct !== null
            ? `${avgQuizPct}% quiz avg · Ready to mentor`
            : `${greenCount} Green ratings · Stretch ready`,
      });
    } else {
      independentCore.push({
        student,
        avgQuizPct,
        redCount,
        amberCount,
        greenCount,
        reason:
          avgQuizPct !== null
            ? `${avgQuizPct}% quiz avg · Building mastery`
            : 'Core pathway in progress',
      });
    }
  }

  return {
    className,
    guidedSupport,
    independentCore,
    greaterDepthMentors,
  };
}

/**
 * Generates a print-ready 1-page Bilingual (English + Arabic) Parent "Fridge Card"
 * for Parents' Evenings and termly home-school celebration.
 */
export function buildBilingualParentFridgeCardHtml(
  db: AfLDatabase,
  studentCode: string,
  qrDataUrl?: string
): { html: string; styles: string; title: string } | null {
  const student = db.students.find((s) => s.code === studentCode);
  if (!student) return null;

  const ctx = detectStudentActiveContext(db, studentCode);
  const unit = ctx.unit;
  const firstName = getPupilFirstName(student);
  const gam = db.settings.schedule.pupilGamification?.[studentCode];
  const topBird = gam?.hatchedBirds?.[0] ?? null;
  const latestBeh = (db.settings.schedule.behaviourRecords ?? [])
    .filter((b) => b.studentCode === studentCode)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
  const behMeta = BEHAVIOUR_LEVEL_META[latestBeh?.level ?? 'good'];
  const starterStreak = db.settings.schedule.starterStreaksByStudent?.[studentCode]?.streak ?? 0;

  const vocabItems = (unit?.wordWall ?? []).slice(0, 3).map((w) => {
    const ar = lookupArabicComputingTerm(w.term);
    return {
      term: w.term,
      definition: w.definition,
      arabicTerm: ar?.arabic ?? w.term,
      arabicHint: ar?.simpleArabicDef ?? 'مصطلح أساسي في مادة الحوسبة لهذا الأسبوع',
    };
  });

  const dateStr = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const vocabHtml = vocabItems
    .map(
      (v, idx) => `
      <div class="q-card">
        <div class="q-en"><strong>${idx + 1}. Ask ${escapePrintHtml(firstName)}:</strong> "Can you explain <em>${escapePrintHtml(v.term)}</em> in your own words?"<br/><span class="muted">${escapePrintHtml(v.definition)}</span></div>
        <div class="q-ar" dir="rtl"><strong>${idx + 1}. اسأل ${escapePrintHtml(firstName)}:</strong> ما معنى مصطلح <strong>${escapePrintHtml(v.arabicTerm)}</strong>؟<br/><span class="muted">${escapePrintHtml(v.arabicHint)}</span></div>
      </div>`
    )
    .join('');

  const html = `
    <div class="fridge-sheet">
      <div class="strand-bar"><span></span><span></span><span></span><span></span></div>
      <div class="header-row">
        <div class="brand-left">
          <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" alt="${escapePrintHtml(SCHOOL_INFO.schoolName)}" class="crest" />
          <div>
            <div class="eyebrow">${escapePrintHtml(SCHOOL_INFO.schoolName)} · KS2 COMPUTING</div>
            <h1>Home Computing Fridge Card · بطاقة الحوسبة للمنزل</h1>
            <div class="sub">${escapePrintHtml(student.displayName)} · Class ${escapePrintHtml(student.className)} (${escapePrintHtml(student.yearGroup)}) · ${dateStr}</div>
          </div>
        </div>
        ${
          qrDataUrl
            ? `<div class="qr-box"><img src="${qrDataUrl}" alt="QR Code" /><div class="qr-cap">Scan to practise at home</div></div>`
            : `<div class="url-box"><strong>mycomputing.ai.studio</strong><div>Code: ${escapePrintHtml(student.code)}</div></div>`
        }
      </div>

      <div class="kpi-grid">
        <div class="kpi blue">
          <div class="kpi-lbl">Current Unit · الوحدة الحالية</div>
          <div class="kpi-val">${escapePrintHtml(unit?.title ?? `${student.yearGroup} Computing`)}</div>
          <div class="kpi-sub">${escapePrintHtml(unit?.softwareTool ?? 'Interactive Simulators')}</div>
        </div>
        <div class="kpi green">
          <div class="kpi-lbl">Lab Attitude · السلوك في المختبر</div>
          <div class="kpi-val">${escapePrintHtml(behMeta.shortLabel)}</div>
          <div class="kpi-sub">${behMeta.isConcern ? 'Working with teacher support' : 'Positive Computing citizen'}</div>
        </div>
        <div class="kpi gold">
          <div class="kpi-lbl">Qatar Aviary &amp; Streak · الإنجازات</div>
          <div class="kpi-val">${gam?.hatchedBirds?.length ?? 0} Bird${(gam?.hatchedBirds?.length ?? 0) === 1 ? '' : 's'} · ${starterStreak}d Streak</div>
          <div class="kpi-sub">${topBird ? `Companion: ${escapePrintHtml(topBird.name)}` : 'Ready to hatch first bird!'}</div>
        </div>
      </div>

      <div class="section-head">
        <span>3 Questions to Ask at Dinner Tonight</span>
        <span dir="rtl">٣ أسئلة ممتعة للنقاش مع طفلكم اليوم</span>
      </div>
      <div class="q-list">${vocabHtml || '<p class="muted">Ask your child to demonstrate today’s interactive Computing simulator at mycomputing.ai.studio!</p>'}</div>

      <div class="footer-row">
        <div><strong>${escapePrintHtml(SCHOOL_INFO.teacherName)}</strong> · KS2 Computing Specialist</div>
        <div dir="rtl">شكرًا لتعاونكم المستمر في دعم تعلم الحوسبة بأمان وإبداع · https://mycomputing.ai.studio</div>
      </div>
    </div>
  `;

  const styles = `
    .fridge-sheet { font-family: 'Plus Jakarta Sans', 'Noto Sans Arabic', system-ui, sans-serif; color: #111827; padding: 14px 18px; border: 2px solid #111827; border-radius: 16px; }
    .strand-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; height: 5px; margin-bottom: 14px; }
    .strand-bar span:nth-child(1) { background: #2554D4; border-radius: 4px; }
    .strand-bar span:nth-child(2) { background: #E04E32; border-radius: 4px; }
    .strand-bar span:nth-child(3) { background: #0F8B6D; border-radius: 4px; }
    .strand-bar span:nth-child(4) { background: #D98A16; border-radius: 4px; }
    .header-row { display: flex; justify-content: space-between; align-items: center; gap: 14px; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 12px; }
    .brand-left { display: flex; align-items: center; gap: 12px; }
    .crest { height: 56px; width: auto; object-fit: contain; }
    .eyebrow { font-size: 10px; font-weight: 800; letter-spacing: 0.1em; color: #2554D4; }
    h1 { margin: 2px 0; font-size: 18px; font-weight: 900; }
    .sub { font-size: 12px; color: #475467; font-weight: 600; }
    .qr-box { text-align: center; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 6px; background: #fff; }
    .qr-box img { width: 68px; height: 68px; display: block; margin: 0 auto; }
    .qr-cap { font-size: 9px; font-weight: 700; color: #475467; margin-top: 2px; }
    .url-box { text-align: right; font-size: 11px; border: 1.5px solid #2554D4; border-radius: 10px; padding: 8px 10px; background: #EEF3FF; }
    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 14px 0; }
    .kpi { border-radius: 12px; padding: 10px 12px; border: 1.5px solid #e2e8f0; }
    .kpi.blue { background: #EEF3FF; border-color: #93C5FD; }
    .kpi.green { background: #ECFBF6; border-color: #6EE7B7; }
    .kpi.gold { background: #FFF8EB; border-color: #FCD34D; }
    .kpi-lbl { font-size: 10px; font-weight: 800; color: #475467; }
    .kpi-val { font-size: 14px; font-weight: 900; margin-top: 3px; }
    .kpi-sub { font-size: 11px; color: #475467; margin-top: 2px; }
    .section-head { display: flex; justify-content: space-between; font-size: 13px; font-weight: 900; color: #2554D4; margin: 12px 0 8px; }
    .q-list { display: flex; flex-direction: column; gap: 8px; }
    .q-card { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 12px; background: #F7F6F2; font-size: 11.5px; }
    .muted { color: #475467; font-size: 10.5px; }
    .footer-row { margin-top: 14px; padding-top: 10px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 10.5px; color: #475467; }
  `;

  return {
    html,
    styles,
    title: `Bilingual Parent Fridge Card — ${student.displayName} (${student.className})`,
  };
}
