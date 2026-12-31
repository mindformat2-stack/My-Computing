import type {
  AfLDatabase,
  AttainmentBand,
  SchoolAchievementCode,
  SchoolEffortCode,
  TermId,
} from '../types/afl';
import { computePupilTermMarkOutOf25 } from './aflHelpers';

export interface SchoolAchievementMeta {
  code: Exclude<SchoolAchievementCode, 'Unassessed'>;
  shortLabel: string;
  /** Exact wording from the official school student report card */
  officialDescriptor: string;
  /** Teach Computing Curriculum (NCCE KS2) attainment descriptor */
  ks2CurriculumExpectation: string;
  arLabel: string;
  minPct: number;
  minMark25: number;
  bsoBand: Exclude<AttainmentBand, 'Unassessed'>;
  /** Tailwind semantic badge classes (Light + Dark mode safe) */
  badgeClass: string;
  /** Print-safe solid hex styling for A4 HTML reports */
  printBg: string;
  printText: string;
  printBorder: string;
}

export interface SchoolEffortMeta {
  code: SchoolEffortCode;
  /** Exact wording from the official school student report card */
  label: string;
  arLabel: string;
  badgeClass: string;
  printBg: string;
  printText: string;
  printBorder: string;
}

export const SCHOOL_ACHIEVEMENT_SCALE: readonly SchoolAchievementMeta[] = [
  {
    code: 'M',
    shortLabel: 'Mastery Level',
    officialDescriptor: 'Mastery Level',
    ks2CurriculumExpectation:
      'Independently decomposes complex KS2 tasks, applies precise Computing terminology, optimises programs or digital artefacts, and evaluates outcomes thoughtfully.',
    arLabel: 'مستوى الإتقان',
    minPct: 90,
    minMark25: 22.5,
    bsoBand: 'Greater Depth',
    badgeClass:
      'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700',
    printBg: '#ECFDF5',
    printText: '#065F46',
    printBorder: '#6EE7B7',
  },
  {
    code: 'WD',
    shortLabel: 'Well-developed',
    officialDescriptor: 'Well-developed - above the required level',
    ks2CurriculumExpectation:
      'Consistently exceeds Year-group success criteria, explains how systems, media, data, or code structures work, and debugs or refines solutions with confidence.',
    arLabel: 'متقدم — أعلى من المستوى المطلوب',
    minPct: 80,
    minMark25: 20,
    bsoBand: 'Greater Depth',
    badgeClass:
      'bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-950/70 dark:text-blue-200 dark:border-blue-700',
    printBg: '#EFF6FF',
    printText: '#1E3A8A',
    printBorder: '#93C5FD',
  },
  {
    code: 'P',
    shortLabel: 'Proficient',
    officialDescriptor: 'Proficient – demonstrating a good understanding of the required level',
    ks2CurriculumExpectation:
      'Securely meets Year-group Teach Computing learning objectives, applies core tools and key vocabulary accurately, and tests work reliably.',
    arLabel: 'متمكن — يُظهر فهماً جيداً للمستوى المطلوب',
    minPct: 68,
    minMark25: 17,
    bsoBand: 'Expected',
    badgeClass:
      'bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-950/70 dark:text-teal-200 dark:border-teal-700',
    printBg: '#F0FDFA',
    printText: '#115E59',
    printBorder: '#5EEAD4',
  },
  {
    code: 'C',
    shortLabel: 'Capable',
    officialDescriptor: 'Capable - working at the required level',
    ks2CurriculumExpectation:
      'Meets core Year-group expectations with occasional prompts, follows structured steps accurately, and uses key Computing terms with growing independence.',
    arLabel: 'مؤهل / قادر — يحقق المستوى المطلوب',
    minPct: 55,
    minMark25: 13.75,
    bsoBand: 'Expected',
    badgeClass:
      'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700',
    printBg: '#FFFBEB',
    printText: '#92400E',
    printBorder: '#FCD34D',
  },
  {
    code: 'D',
    shortLabel: 'Developing',
    officialDescriptor: 'Developing – working towards the required level',
    ks2CurriculumExpectation:
      'Working towards Year-group success criteria with scaffolded support, step-by-step worked examples, and guided vocabulary reinforcement.',
    arLabel: 'في طور النمو — يعمل باتجاه المستوى المطلوب',
    minPct: 0,
    minMark25: 0,
    bsoBand: 'Working Towards',
    badgeClass:
      'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700',
    printBg: '#FFF1F2',
    printText: '#9F1239',
    printBorder: '#FDA4AF',
  },
] as const;

export const SCHOOL_EFFORT_SCALE: readonly SchoolEffortMeta[] = [
  {
    code: 1,
    label: 'Excellent',
    arLabel: 'ممتاز',
    badgeClass:
      'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700',
    printBg: '#ECFDF5',
    printText: '#065F46',
    printBorder: '#6EE7B7',
  },
  {
    code: 2,
    label: 'Good',
    arLabel: 'جيد',
    badgeClass:
      'bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-950/70 dark:text-blue-200 dark:border-blue-700',
    printBg: '#EFF6FF',
    printText: '#1E3A8A',
    printBorder: '#93C5FD',
  },
  {
    code: 3,
    label: 'Satisfactory',
    arLabel: 'مُرضٍ / مقبول',
    badgeClass:
      'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700',
    printBg: '#FFFBEB',
    printText: '#92400E',
    printBorder: '#FCD34D',
  },
  {
    code: 4,
    label: 'Needs Improvement',
    arLabel: 'يحتاج إلى تحسين',
    badgeClass:
      'bg-orange-100 text-orange-950 border-orange-300 dark:bg-orange-950/70 dark:text-orange-200 dark:border-orange-700',
    printBg: '#FFF7ED',
    printText: '#9A3412',
    printBorder: '#FDBA74',
  },
  {
    code: 5,
    label: 'Cause for Concern',
    arLabel: 'يستدعي المتابعة (مصدر قلق)',
    badgeClass:
      'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700',
    printBg: '#FFF1F2',
    printText: '#9F1239',
    printBorder: '#FDA4AF',
  },
] as const;

export const UNASSESSED_ACHIEVEMENT_META = {
  code: 'Unassessed' as const,
  shortLabel: 'Unassessed',
  officialDescriptor: 'Not yet assessed this term',
  ks2CurriculumExpectation: 'Formative assessment evidence is still being gathered for this term.',
  arLabel: 'لم يُقيّم بعد',
  badgeClass:
    'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600',
  printBg: '#F8FAFC',
  printText: '#475569',
  printBorder: '#CBD5E1',
};

export function getAchievementMeta(code: SchoolAchievementCode): SchoolAchievementMeta | typeof UNASSESSED_ACHIEVEMENT_META {
  if (code === 'Unassessed') return UNASSESSED_ACHIEVEMENT_META;
  return SCHOOL_ACHIEVEMENT_SCALE.find((item) => item.code === code) ?? UNASSESSED_ACHIEVEMENT_META;
}

export function getEffortMeta(code: SchoolEffortCode): SchoolEffortMeta {
  return SCHOOL_EFFORT_SCALE.find((item) => item.code === code) ?? SCHOOL_EFFORT_SCALE[2];
}

export function getAchievementGradeFromPct(pct: number | null): SchoolAchievementCode {
  if (pct === null || Number.isNaN(pct)) return 'Unassessed';
  if (pct >= 90) return 'M';
  if (pct >= 80) return 'WD';
  if (pct >= 68) return 'P';
  if (pct >= 55) return 'C';
  return 'D';
}

export function getAchievementGradeFromMark25(mark: number | null): SchoolAchievementCode {
  if (mark === null || Number.isNaN(mark)) return 'Unassessed';
  if (mark >= 22.5) return 'M';
  if (mark >= 20) return 'WD';
  if (mark >= 17) return 'P';
  if (mark >= 13.75) return 'C';
  return 'D';
}

export function mapAchievementToBsoBand(code: SchoolAchievementCode): AttainmentBand {
  if (code === 'Unassessed') return 'Unassessed';
  if (code === 'M' || code === 'WD') return 'Greater Depth';
  if (code === 'P' || code === 'C') return 'Expected';
  return 'Working Towards';
}

export interface ResolvedPupilAchievement {
  code: SchoolAchievementCode;
  shortLabel: string;
  officialDescriptor: string;
  bsoBand: AttainmentBand;
  isOverride: boolean;
  termMarkOutOf25: number | null;
}

export function resolvePupilTermAchievement(params: {
  db: AfLDatabase;
  studentCode: string;
  term: TermId | 'All Terms';
}): ResolvedPupilAchievement {
  const { db, studentCode, term } = params;
  const markSummary = computePupilTermMarkOutOf25({
    studentCode,
    term,
    units: db.units,
    assessments: db.assessments,
    gameScores: db.gameScores,
    teacherNotes: db.teacherNotes,
    termMarkOverrides: db.settings.schedule.termMarkOverrides,
  });

  if (term !== 'All Terms') {
    const override = db.settings.schedule.termAchievementOverrides?.[`${studentCode}::${term}`];
    if (override && override !== 'Unassessed') {
      const meta = getAchievementMeta(override);
      return {
        code: override,
        shortLabel: meta.shortLabel,
        officialDescriptor: meta.officialDescriptor,
        bsoBand: mapAchievementToBsoBand(override),
        isOverride: true,
        termMarkOutOf25: markSummary.mark,
      };
    }
  }

  const derivedCode = getAchievementGradeFromMark25(markSummary.mark);
  const meta = getAchievementMeta(derivedCode);
  return {
    code: derivedCode,
    shortLabel: meta.shortLabel,
    officialDescriptor: meta.officialDescriptor,
    bsoBand: mapAchievementToBsoBand(derivedCode),
    isOverride: false,
    termMarkOutOf25: markSummary.mark,
  };
}

export interface ResolvedPupilEffort {
  code: SchoolEffortCode;
  label: string;
  isOverride: boolean;
}

/**
 * Resolves a pupil's official Effort grade (1 = Excellent ... 5 = Cause for Concern).
 * Uses teacher-entered override first; otherwise derives an evidence-based suggestion
 * from lab behaviour records, active task participation, and practical submissions.
 */
export function resolvePupilTermEffort(params: {
  db: AfLDatabase;
  studentCode: string;
  term: TermId | 'All Terms';
}): ResolvedPupilEffort {
  const { db, studentCode, term } = params;

  if (term !== 'All Terms') {
    const override = db.settings.schedule.termEffortOverrides?.[`${studentCode}::${term}`];
    if (override && override >= 1 && override <= 5) {
      return {
        code: override,
        label: getEffortMeta(override).label,
        isOverride: true,
      };
    }
  }

  const termUnits = db.units.filter(
    (u) => !u.isArchived && (term === 'All Terms' || u.term === term)
  );
  const termUnitIds = new Set(termUnits.map((u) => u.id));

  const behaviours = (db.settings.schedule.behaviourRecords ?? []).filter(
    (b) => b.studentCode === studentCode && (term === 'All Terms' || !b.term || b.term === term)
  );
  const latestBehaviour = behaviours[0]?.level;

  const assessments = db.assessments.filter(
    (a) => a.studentCode === studentCode && termUnitIds.has(a.unitId) && !a.absent && a.currentRating
  );
  const submissions = (db.settings.schedule.pupilSubmissions ?? []).filter(
    (s) => s.studentCode === studentCode && termUnitIds.has(s.unitId)
  ).length;
  const checks = db.gameScores.filter(
    (g) => g.studentCode === studentCode && termUnitIds.has(g.unitId)
  ).length;

  let score = 76; // Default = Good (2) baseline for active learners
  if (behaviours.length > 0) {
    const weightSum = behaviours.reduce((sum, b) => {
      if (b.level === 'exemplary') return sum + 95;
      if (b.level === 'good') return sum + 82;
      if (b.level === 'reminder') return sum + 52;
      return sum + 28;
    }, 0);
    score = Math.round(weightSum / behaviours.length);
  }

  if (assessments.length >= 4 || submissions >= 2 || checks >= 3) {
    score = Math.min(100, score + 8);
  } else if (assessments.length === 0 && submissions === 0 && checks === 0 && behaviours.length === 0) {
    score = 68; // Satisfactory (3) when no evidence recorded yet
  }

  // Recency safeguard: a recent behavioural concern or reminder must not be masked by older positive records
  if (latestBehaviour === 'concern') {
    score = Math.min(score, 54);
  } else if (latestBehaviour === 'reminder') {
    score = Math.min(score, 85);
  }

  let code: SchoolEffortCode = 3;
  if (score >= 90) code = 1;
  else if (score >= 75) code = 2;
  else if (score >= 55) code = 3;
  else if (score >= 35) code = 4;
  else code = 5;

  return {
    code,
    label: getEffortMeta(code).label,
    isOverride: false,
  };
}

/**
 * Generates a print-safe HTML table matching the official school student report
 * grading & effort key verbatim (supports English, Arabic RTL, or Bilingual).
 */
export function buildOfficialGradingKeyHtml(opts?: {
  lang?: 'en' | 'ar' | 'bilingual';
}): string {
  const lang = opts?.lang ?? 'en';
  const isRtl = lang === 'ar';
  const achHeader =
    lang === 'ar'
      ? 'التحصيل الأكاديمي والتطور'
      : lang === 'bilingual'
        ? 'Academic Achievement and Development · التحصيل الأكاديمي والتطور'
        : 'Academic Achievement and Development';
  const effHeader =
    lang === 'ar'
      ? 'الجهد'
      : lang === 'bilingual'
        ? 'Effort · الجهد'
        : 'Effort';

  const rows = SCHOOL_ACHIEVEMENT_SCALE.map((ach, idx) => {
    const eff = SCHOOL_EFFORT_SCALE[idx];
    const achDesc =
      lang === 'ar'
        ? ach.arLabel
        : lang === 'bilingual'
          ? `${ach.officialDescriptor}<br/><span dir="rtl" lang="ar" style="font-family:'Noto Sans Arabic',sans-serif;color:#475569;">${ach.arLabel}</span>`
          : ach.officialDescriptor;
    const effDesc =
      lang === 'ar'
        ? eff.arLabel
        : lang === 'bilingual'
          ? `${eff.label}<br/><span dir="rtl" lang="ar" style="font-family:'Noto Sans Arabic',sans-serif;color:#475569;">${eff.arLabel}</span>`
          : eff.label;
    return `
      <tr style="break-inside:avoid;page-break-inside:avoid;">
        <td style="border:1px solid #334155;padding:5px 10px;text-align:center;font-weight:800;color:#0F172A;width:44px;"><bdi dir="ltr">${ach.code}</bdi></td>
        <td style="border:1px solid #334155;padding:5px 10px;color:#1E293B;">${achDesc}</td>
        <td style="border:1px solid #334155;padding:5px 10px;text-align:center;font-weight:800;color:#0F172A;width:40px;"><bdi dir="ltr">${eff.code}</bdi></td>
        <td style="border:1px solid #334155;padding:5px 10px;color:#1E293B;width:190px;">${effDesc}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="hs-keep-together" style="break-inside:avoid;page-break-inside:avoid;margin-top:12px;">
      <table dir="${isRtl ? 'rtl' : 'ltr'}" lang="${isRtl ? 'ar' : 'en'}" style="width:100%;border-collapse:collapse;font-size:11px;background:#FFFFFF;font-family:${isRtl ? "'Noto Sans Arabic', 'Plus Jakarta Sans', sans-serif" : "'Plus Jakarta Sans', 'Noto Sans Arabic', sans-serif"};">
        <thead>
          <tr style="background:#F1F5F9;">
            <th colspan="2" style="border:1px solid #334155;padding:6px 10px;text-align:center;font-weight:800;color:#0F172A;">${achHeader}</th>
            <th colspan="2" style="border:1px solid #334155;padding:6px 10px;text-align:center;font-weight:800;color:#0F172A;">${effHeader}</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}
