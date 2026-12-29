import type {
  AfLDatabase,
  GovernorBriefingRecord,
  ItHelpdeskTicket,
  LabAssetItem,
  PupilTypingProgress,
  SendProvisionPassport,
  SendStrategyKey,
  SendSupportCategory,
  Student,
  TermId,
  TypingTierId,
  YearGroup,
} from '../types/afl';
import { getVisibleSchoolStudents } from './aflHelpers';
import { computeDfeCoverageMatrix } from './interventionAndCoverageEngine';
import { escapePrintHtml } from './printHelper';

// =============================================================================
// 1. SEND / EAL PROVISION PASSPORT CATALOG
// =============================================================================

export const SEND_CATEGORIES: SendSupportCategory[] = [
  'SEND Support',
  'EHCP',
  'EAL Stage A-B',
  'EAL Stage C-E',
  'Visual / Hearing',
  'Motor / Physical',
  'More Able Extension',
];

export const SEND_STRATEGY_CATALOG: Array<{
  key: SendStrategyKey;
  label: string;
  shortTag: string;
  classroomTip: string;
}> = [
  {
    key: 'dyslexia-overlay',
    label: 'Dyslexia-Friendly Overlay',
    shortTag: 'Overlay',
    classroomTip: 'Enable cream/soft-blue reading tint & clean spacing in Accessibility panel.',
  },
  {
    key: 'front-row-seat',
    label: 'Front-Row Workstation',
    shortTag: 'Front Row',
    classroomTip: 'Seat in Row 1 (PC 01–PC 05) with clear view of interactive whiteboard.',
  },
  {
    key: 'bilingual-vocab',
    label: 'Arabic / Bilingual Vocab Scaffold',
    shortTag: 'Bilingual',
    classroomTip: 'Turn on bilingual Word Wall glossary and model key computing verbs visually.',
  },
  {
    key: 'chunked-steps',
    label: 'Chunked 1-Step Instructions',
    shortTag: 'Chunked',
    classroomTip: 'Check off one step at a time using the lesson checklist before moving on.',
  },
  {
    key: 'extra-time',
    label: 'Extra Processing / Quiz Time',
    shortTag: 'Extra Time',
    classroomTip: 'Enable calm no-pressure mode and allow extra thinking time during quizzes.',
  },
  {
    key: 'ta-checkin',
    label: 'TA / Teacher 5-Min Check-In',
    shortTag: 'TA Check',
    classroomTip: 'Quick adult check-in within the first 5 minutes of independent lab work.',
  },
  {
    key: 'larger-font',
    label: 'Larger Print / Zoom 125%',
    shortTag: 'Zoom+',
    classroomTip: 'Increase browser zoom or enable Reading Friendly typography.',
  },
  {
    key: 'quiet-headphones',
    label: 'Quiet Headphones / Calm Zone',
    shortTag: 'Quiet',
    classroomTip: 'Provide working headphones or a calm corner workstation to reduce noise load.',
  },
  {
    key: 'pair-buddy',
    label: 'Supportive Pair-Programming Buddy',
    shortTag: 'Buddy',
    classroomTip: 'Pair with a patient peer mentor for debugging and reading instructions aloud.',
  },
];

export function getSendShortBadge(category: SendSupportCategory): 'SEND' | 'EAL' | 'EXT' {
  if (category === 'EAL Stage A-B' || category === 'EAL Stage C-E') return 'EAL';
  if (category === 'More Able Extension') return 'EXT';
  return 'SEND';
}

// =============================================================================
// 2. KS2 TOUCH-TYPING & KEYBOARDING LAB TUTOR
// =============================================================================

export interface TypingDrill {
  id: string;
  tier: TypingTierId;
  tierLabel: string;
  yearTarget: YearGroup;
  title: string;
  focusKeys: string;
  text: string;
  targetWpm: number;
}

export const TYPING_DRILLS: TypingDrill[] = [
  {
    id: 'y3-home-1',
    tier: 'y3-homerow',
    tierLabel: 'Tier 1 · Home Row (Year 3)',
    yearTarget: 'Year 3',
    title: 'Home Row Warm-Up',
    focusKeys: 'A S D F  J K L ;',
    text: 'asdf jkl; asdf jkl; dad lad sad fall flask asks all lads',
    targetWpm: 12,
  },
  {
    id: 'y3-home-2',
    tier: 'y3-homerow',
    tierLabel: 'Tier 1 · Home Row (Year 3)',
    yearTarget: 'Year 3',
    title: 'Home Row Words',
    focusKeys: 'F G H J  A S D K L',
    text: 'a glad lad had a dash of flash half a glass asks a small hall',
    targetWpm: 15,
  },
  {
    id: 'y3-home-3',
    tier: 'y3-homerow',
    tierLabel: 'Tier 1 · Home Row (Year 3)',
    yearTarget: 'Year 3',
    title: 'Top Row Reach (E R T I O)',
    focusKeys: 'E R T  I O U',
    text: 'tree sprite code note sort file edit save test data tree',
    targetWpm: 15,
  },
  {
    id: 'y3-home-4',
    tier: 'y3-homerow',
    tierLabel: 'Tier 1 · Home Row (Year 3)',
    yearTarget: 'Year 3',
    title: 'Year 3 Computing Mini-Phrases',
    focusKeys: 'Home + Top Row Fluency',
    text: 'input starts the device and output shows the bright screen',
    targetWpm: 16,
  },
  {
    id: 'y4-vocab-1',
    tier: 'y4-vocab',
    tierLabel: 'Tier 2 · Computing Words (Year 4)',
    yearTarget: 'Year 4',
    title: 'Core Computing Keywords',
    focusKeys: 'Top & Bottom Row Reach',
    text: 'algorithm loop sprite debug input output sensor pixel network data',
    targetWpm: 18,
  },
  {
    id: 'y4-vocab-2',
    tier: 'y4-vocab',
    tierLabel: 'Tier 2 · Computing Words (Year 4)',
    yearTarget: 'Year 4',
    title: 'Debugging & Logic Terms',
    focusKeys: 'All Letter Keys',
    text: 'sequence repeat forever variable condition event broadcast costume stage',
    targetWpm: 20,
  },
  {
    id: 'y4-vocab-3',
    tier: 'y4-vocab',
    tierLabel: 'Tier 2 · Computing Words (Year 4)',
    yearTarget: 'Year 4',
    title: 'Logo & Audio Studio Words',
    focusKeys: 'Precision & Rhythm',
    text: 'turtle forward right angle polygon podcast waveform track volume export',
    targetWpm: 20,
  },
  {
    id: 'y4-vocab-4',
    tier: 'y4-vocab',
    tierLabel: 'Tier 2 · Computing Words (Year 4)',
    yearTarget: 'Year 4',
    title: 'Data Logging & Web Fluency',
    focusKeys: 'Bottom Row (Z X C V B N M)',
    text: 'router browser website reliability interval lux decibel graph backup copy',
    targetWpm: 22,
  },
  {
    id: 'y5-sent-1',
    tier: 'y5-sentences',
    tierLabel: 'Tier 3 · Digital Fluency (Year 5)',
    yearTarget: 'Year 5',
    title: 'E-Safety & Networks',
    focusKeys: 'Shift, Capitals & Full Stops',
    text: 'Always keep your password private and check with a trusted adult before sharing online.',
    targetWpm: 24,
  },
  {
    id: 'y5-sent-2',
    tier: 'y5-sentences',
    tierLabel: 'Tier 3 · Digital Fluency (Year 5)',
    yearTarget: 'Year 5',
    title: 'Computer Systems Sentence',
    focusKeys: 'Commas & Punctuation',
    text: 'A computer takes input, processes instructions quickly, and sends useful output to the screen.',
    targetWpm: 26,
  },
  {
    id: 'y5-sent-3',
    tier: 'y5-sentences',
    tierLabel: 'Tier 3 · Digital Fluency (Year 5)',
    yearTarget: 'Year 5',
    title: 'Search Engines & Databases',
    focusKeys: 'Capitals, Hyphens & Logic',
    text: 'Web crawlers build a fast search index, while AND filters narrow flat-file database records.',
    targetWpm: 26,
  },
  {
    id: 'y5-sent-4',
    tier: 'y5-sentences',
    tierLabel: 'Tier 3 · Digital Fluency (Year 5)',
    yearTarget: 'Year 5',
    title: 'Vector Layers & Selection',
    focusKeys: 'Full Keyboard Speed',
    text: 'Grouped vector shapes scale cleanly without blur, and selection checks conditions using IF and ELSE.',
    targetWpm: 28,
  },
  {
    id: 'y6-py-1',
    tier: 'y6-python',
    tierLabel: 'Tier 4 · Python & Coding Symbols (Year 6)',
    yearTarget: 'Year 6',
    title: 'Python Print & Loops',
    focusKeys: '( ) " " : = Numbers',
    text: 'for i in range(4): print("Loop", i)',
    targetWpm: 22,
  },
  {
    id: 'y6-py-2',
    tier: 'y6-python',
    tierLabel: 'Tier 4 · Python & Coding Symbols (Year 6)',
    yearTarget: 'Year 6',
    title: 'Variables & Selection',
    focusKeys: '= > : " "',
    text: 'score = 10; if score >= 8: print("Great debugging!")',
    targetWpm: 24,
  },
  {
    id: 'y6-py-3',
    tier: 'y6-python',
    tierLabel: 'Tier 4 · Python & Coding Symbols (Year 6)',
    yearTarget: 'Year 6',
    title: 'Spreadsheet Formulas',
    focusKeys: '= ( ) : * Uppercase',
    text: '=SUM(D2:D8) =AVERAGE(B2:B6) =B2*C2',
    targetWpm: 24,
  },
  {
    id: 'y6-py-4',
    tier: 'y6-python',
    tierLabel: 'Tier 4 · Python & Coding Symbols (Year 6)',
    yearTarget: 'Year 6',
    title: 'Semantic HTML Tags',
    focusKeys: '< > / = " "',
    text: '<h1>Doha Eco-Club</h1> <a href="about.html">Learn More</a>',
    targetWpm: 25,
  },
];

export interface TypingMetrics {
  wpm: number;
  accuracyPct: number;
  correctChars: number;
  totalTyped: number;
  completed: boolean;
}

export function computeTypingMetrics(
  prompt: string,
  typed: string,
  elapsedMs: number
): TypingMetrics {
  const totalTyped = typed.length;
  let correctChars = 0;
  for (let i = 0; i < totalTyped && i < prompt.length; i++) {
    if (typed[i] === prompt[i]) correctChars += 1;
  }
  const accuracyPct =
    totalTyped === 0 ? 100 : Math.round((correctChars / totalTyped) * 100);
  const minutes = Math.max(elapsedMs / 60000, 1 / 60); // floor at 1s to avoid Infinity
  const wpm = totalTyped === 0 ? 0 : Math.round((correctChars / 5) / minutes);
  const completed = typed.length >= prompt.length && correctChars >= Math.floor(prompt.length * 0.85);
  return { wpm, accuracyPct, correctChars, totalTyped, completed };
}

// =============================================================================
// 3. STRICTLY GUIDED ZERO-FREE-TEXT KS2 PEER CRITIQUE ("TWO STARS & A WISH")
// =============================================================================

export interface CritiqueStemOption {
  id: string;
  label: string;
  strandTag: string;
}

export const PEER_CRITIQUE_STAR_STEMS: CritiqueStemOption[] = [
  {
    id: 'star-clear-sequence',
    label: 'Star: Your instructions followed a really clear, logical order.',
    strandTag: 'Algorithms',
  },
  {
    id: 'star-smart-loop',
    label: 'Star: I liked how you used a loop or pattern to make your code neat.',
    strandTag: 'Programming',
  },
  {
    id: 'star-great-debugging',
    label: 'Star: Great debugging — you spotted a problem and fixed it calmly!',
    strandTag: 'Debugging',
  },
  {
    id: 'star-creative-design',
    label: 'Star: Your colours, layout, and creative design really stood out.',
    strandTag: 'Creating Media',
  },
  {
    id: 'star-accurate-vocab',
    label: 'Star: You explained your work using accurate Computing vocabulary.',
    strandTag: 'Digital Literacy',
  },
  {
    id: 'star-helpful-testing',
    label: 'Star: You tested your project carefully so everything worked smoothly.',
    strandTag: 'Systems',
  },
];

export const PEER_CRITIQUE_WISH_STEMS: CritiqueStemOption[] = [
  {
    id: 'wish-debug-edge-case',
    label: 'Debug Tip: Test an edge case (like score = 0 or a wrong key) to verify your code handles it.',
    strandTag: 'Debugging',
  },
  {
    id: 'wish-debug-naming',
    label: 'Debug Tip: Give variables or sprites clear names so another coder can trace your script.',
    strandTag: 'Variables',
  },
  {
    id: 'wish-debug-condition',
    label: 'Debug Tip: Check your IF–THEN condition order so both branches trigger when expected.',
    strandTag: 'Selection',
  },
  {
    id: 'wish-add-comment',
    label: 'Debug Tip: Explain one tricky step with a short label or code comment.',
    strandTag: 'Clarity',
  },
  {
    id: 'wish-use-repeat',
    label: 'Debug Tip: See if a repeat loop could replace repeated blocks and make your code shorter.',
    strandTag: 'Efficiency',
  },
  {
    id: 'wish-check-contrast',
    label: 'Debug Tip: Check text contrast and spacing so every label is easy to read.',
    strandTag: 'Design',
  },
  {
    id: 'wish-try-stretch',
    label: 'Wish: Next time, you could try adding a stretch feature or extra level.',
    strandTag: 'Challenge',
  },
  {
    id: 'wish-add-sound-motion',
    label: 'Wish: Next time, you could add a subtle sound effect or motion trigger.',
    strandTag: 'Polish',
  },
];

export const PEER_CRITIQUE_DEBUG_TIP_STEMS = PEER_CRITIQUE_WISH_STEMS;

const VALID_STAR_IDS = new Set(PEER_CRITIQUE_STAR_STEMS.map((s) => s.id));
const VALID_WISH_IDS = new Set(PEER_CRITIQUE_WISH_STEMS.map((s) => s.id));

export function validatePeerCritiqueStems(
  star1StemId: string,
  star2StemId: string,
  wishStemId?: string
): { valid: boolean; error?: string } {
  if (!VALID_STAR_IDS.has(star1StemId) || !VALID_STAR_IDS.has(star2StemId)) {
    return { valid: false, error: 'Please select two valid KS2 Star stems.' };
  }
  if (star1StemId === star2StemId) {
    return { valid: false, error: 'Please choose two different Star stems.' };
  }
  if (wishStemId && !VALID_WISH_IDS.has(wishStemId)) {
    return { valid: false, error: 'Please select a valid KS2 Wish stem.' };
  }
  return { valid: true };
}

export function getCritiqueStemLabel(stemId: string): string {
  const found =
    PEER_CRITIQUE_STAR_STEMS.find((s) => s.id === stemId) ??
    PEER_CRITIQUE_WISH_STEMS.find((s) => s.id === stemId);
  return found?.label ?? '';
}

// =============================================================================
// 4. KS2 COMPUTING SKILL PASSPORT (BRONZE -> SILVER -> GOLD -> PLATINUM)
// =============================================================================

export type SkillPassportTier = 'Starter' | 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export interface SkillPassportStrandSummary {
  id: string;
  label: string;
  tier: SkillPassportTier;
  progressPct: number;
  evidenceSummary: string;
}

export interface PupilSkillPassportResult {
  overallTier: SkillPassportTier;
  overallScorePct: number;
  strands: SkillPassportStrandSummary[];
  typingBestWpm: number;
  esafetyLicensed: boolean;
  verifiedGreenCount: number;
  submissionsCount: number;
}

function scoreToTier(pct: number): SkillPassportTier {
  if (pct >= 88) return 'Platinum';
  if (pct >= 68) return 'Gold';
  if (pct >= 45) return 'Silver';
  if (pct >= 20) return 'Bronze';
  return 'Starter';
}

export function computePupilSkillPassport(
  db: AfLDatabase,
  student: Student
): PupilSkillPassportResult {
  const unitById = new Map(db.units.map((u) => [u.id, u]));
  const studentAssessments = db.assessments.filter(
    (a) => a.studentCode === student.code && !a.absent
  );
  const studentScores = db.gameScores.filter((g) => g.studentCode === student.code);
  const submissions = (db.settings.schedule.pupilSubmissions ?? []).filter(
    (s) => s.studentCode === student.code
  );
  const typing: PupilTypingProgress | undefined =
    db.settings.schedule.typingProgress?.[student.code];
  const esafetyLicensed = (db.settings.schedule.esafetyPledges ?? []).some(
    (p) => p.studentCode === student.code
  );
  const verifiedGreenCount = studentAssessments.filter(
    (a) => a.currentRating === 'green' && a.verifiedGreen
  ).length;

  const strandPct = (matcher: (strand: string, title: string) => boolean): { pct: number; count: number } => {
    const matchedAss = studentAssessments.filter((a) => {
      const u = unitById.get(a.unitId);
      return u ? matcher((u.strand ?? '').toLowerCase(), u.title.toLowerCase()) : false;
    });
    const matchedGames = studentScores.filter((g) => {
      const u = unitById.get(g.unitId);
      return u ? matcher((u.strand ?? '').toLowerCase(), u.title.toLowerCase()) : false;
    });
    if (matchedAss.length === 0 && matchedGames.length === 0) return { pct: 0, count: 0 };
    const assScore =
      matchedAss.length > 0
        ? (matchedAss.reduce(
            (sum, a) => sum + (a.currentRating === 'green' ? (a.verifiedGreen ? 100 : 88) : a.currentRating === 'amber' ? 58 : 25),
            0
          ) /
            matchedAss.length)
        : 0;
    const gameScore =
      matchedGames.length > 0
        ? matchedGames.reduce((sum, g) => sum + g.bestScorePct, 0) / matchedGames.length
        : assScore;
    const combined =
      matchedAss.length > 0 && matchedGames.length > 0
        ? Math.round(assScore * 0.6 + gameScore * 0.4)
        : Math.round(matchedAss.length > 0 ? assScore : gameScore);
    return { pct: Math.min(100, combined), count: matchedAss.length + matchedGames.length };
  };

  const prog = strandPct((s, t) => s.includes('program') || s.includes('algorithm') || t.includes('scratch') || t.includes('logo') || t.includes('python') || t.includes('variable') || t.includes('selection') || t.includes('repetition'));
  const systems = strandPct((s, t) => s.includes('system') || s.includes('network') || t.includes('network') || t.includes('internet') || t.includes('connecting') || t.includes('communication'));
  const data = strandPct((s, t) => s.includes('data') || t.includes('data') || t.includes('database') || t.includes('spreadsheet') || t.includes('branching'));
  const media = strandPct((s, t) => s.includes('media') || t.includes('media') || t.includes('audio') || t.includes('photo') || t.includes('vector') || t.includes('video') || t.includes('web') || t.includes('3d') || t.includes('animation'));

  const typingBestWpm = typing?.bestWpm ?? 0;
  const typingDrillsDone = typing?.completedDrillIds?.length ?? 0;
  const dlScore = Math.min(
    100,
    Math.round(
      Math.min(50, typingBestWpm * 2) +
        Math.min(30, typingDrillsDone * 8) +
        Math.min(20, submissions.length * 7)
    )
  );

  const safetyAssess = strandPct((s, t) => s.includes('safety') || s.includes('digital') || t.includes('safety'));
  const safetyScore = Math.min(
    100,
    (esafetyLicensed ? 55 : 0) +
      (student.profile?.cyberSafetyAmbassadorEarned ? 25 : 0) +
      Math.round(safetyAssess.pct * 0.25)
  );

  const strands: SkillPassportStrandSummary[] = [
    {
      id: 'programming',
      label: 'Algorithms & Programming',
      tier: scoreToTier(prog.pct),
      progressPct: prog.pct,
      evidenceSummary: prog.count > 0 ? `${prog.count} coding check-ins & quizzes` : 'Complete coding lessons to unlock Bronze',
    },
    {
      id: 'digital-literacy',
      label: 'Digital Literacy & Touch-Typing',
      tier: scoreToTier(dlScore),
      progressPct: dlScore,
      evidenceSummary:
        typingBestWpm > 0
          ? `Best ${typingBestWpm} WPM · ${typingDrillsDone} drill${typingDrillsDone === 1 ? '' : 's'} · ${submissions.length} submissions`
          : 'Try a Touch-Typing Lab drill to unlock Bronze',
    },
    {
      id: 'data',
      label: 'Data & Information',
      tier: scoreToTier(data.pct),
      progressPct: data.pct,
      evidenceSummary: data.count > 0 ? `${data.count} data & spreadsheet records` : 'Complete Data & Information units',
    },
    {
      id: 'systems',
      label: 'Computing Systems & Networks',
      tier: scoreToTier(systems.pct),
      progressPct: systems.pct,
      evidenceSummary: systems.count > 0 ? `${systems.count} systems & network checks` : 'Complete Systems & Networks units',
    },
    {
      id: 'media',
      label: 'Creating Media',
      tier: scoreToTier(media.pct),
      progressPct: media.pct,
      evidenceSummary: media.count > 0 ? `${media.count} creative media outcomes` : 'Complete Creating Media projects',
    },
    {
      id: 'online-safety',
      label: 'Online Safety & Citizenship',
      tier: scoreToTier(safetyScore),
      progressPct: safetyScore,
      evidenceSummary: esafetyLicensed
        ? 'Annual E-Safety Lab License active'
        : 'Sign the KS2 E-Safety Pledge to earn Silver+',
    },
  ];

  const overallScorePct = Math.round(
    strands.reduce((sum, s) => sum + s.progressPct, 0) / strands.length
  );

  return {
    overallTier: scoreToTier(overallScorePct),
    overallScorePct,
    strands,
    typingBestWpm,
    esafetyLicensed,
    verifiedGreenCount,
    submissionsCount: submissions.length,
  };
}

export function buildPrintableSkillPassportHtml(db: AfLDatabase, student: Student): string {
  const passport = computePupilSkillPassport(db, student);
  const schoolName =
    db.settings.teacherProfile?.schoolName || 'Newton International School West Bay';
  const rowsHtml = passport.strands
    .map(
      (s) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:700;">${escapePrintHtml(s.label)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-family:'IBM Plex Mono',monospace;font-weight:700;color:#2554D4;">${escapePrintHtml(s.tier)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-family:'IBM Plex Mono',monospace;text-align:right;">${s.progressPct}%</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-size:12px;">${escapePrintHtml(s.evidenceSummary)}</td>
      </tr>`
    )
    .join('');

  return `
    <div style="border:2px solid #1E3A8A;border-radius:12px;overflow:hidden;background:#ffffff;">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);height:5px;width:100%;">
        <div style="background:#2554D4;"></div>
        <div style="background:#E04E32;"></div>
        <div style="background:#0F8B6D;"></div>
        <div style="background:#D98A16;"></div>
      </div>
      <div style="padding:16px 18px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #e2e8f0;padding-bottom:12px;margin-bottom:14px;">
          <div>
            <p style="margin:0;font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#2554D4;">KS2 Computing Skill Passport · Academic Year 2026–2027</p>
            <h2 style="margin:4px 0 0;font-family:'Bricolage Grotesque','Plus Jakarta Sans',sans-serif;font-size:20px;font-weight:800;color:#111827;">${escapePrintHtml(student.displayName)}</h2>
            <p style="margin:2px 0 0;font-size:12px;color:#475467;">Class ${escapePrintHtml(student.className)} (${escapePrintHtml(student.yearGroup)}) · ${escapePrintHtml(schoolName)}</p>
          </div>
          <div style="text-align:right;background:#EEF3FF;border:1.5px solid #2554D4;border-radius:10px;padding:8px 14px;">
            <div style="font-family:'IBM Plex Mono',monospace;font-size:9.5px;font-weight:800;text-transform:uppercase;color:#1E3A8A;">Overall Mastery Tier</div>
            <div style="font-family:'Bricolage Grotesque','Plus Jakarta Sans',sans-serif;font-size:19px;font-weight:800;color:#111827;">${escapePrintHtml(passport.overallTier)} (${passport.overallScorePct}%)</div>
          </div>
        </div>

        <table class="hs-table">
          <thead>
            <tr>
              <th>KS2 Strand</th>
              <th>Tier</th>
              <th style="text-align:right;">Progress</th>
              <th>Evidence Highlights</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div class="hs-meta-strip" style="margin-top:12px;margin-bottom:0;">
          <div class="hs-meta-cell">
            <span class="hs-meta-label">Touch-Typing Best</span>
            <span class="hs-meta-val">${passport.typingBestWpm} WPM</span>
          </div>
          <div class="hs-meta-cell">
            <span class="hs-meta-label">E-Safety Lab License</span>
            <span class="hs-meta-val">${passport.esafetyLicensed ? 'Active' : 'Pending'}</span>
          </div>
          <div class="hs-meta-cell">
            <span class="hs-meta-label">Verified Green Outcomes</span>
            <span class="hs-meta-val">${passport.verifiedGreenCount}</span>
          </div>
        </div>
      </div>
    </div>`;
}

// =============================================================================
// 5. 1-CLICK SUPPLY / COVER TEACHER EMERGENCY LESSON PACK
// =============================================================================

export function buildCoverTeacherPackHtml(db: AfLDatabase, className: string): string {
  const schoolName =
    db.settings.teacherProfile?.schoolName || 'Newton International School West Bay';
  const teacherName = db.settings.teacherProfile?.displayName || 'Computing Specialist';
  const classState = db.classStates.find((c) => c.className === className);
  const activeUnit = db.units.find((u) => u.id === classState?.activeUnitId);
  const activeLesson = db.lessons.find((l) => l.id === classState?.activeLessonId);
  const pupils = getVisibleSchoolStudents(db.students)
    .filter((s) => s.className === className)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  const pupilByCode = new Map(pupils.map((p) => [p.code, p]));
  const seats = db.settings.schedule.labSeatingPlans?.[className] ?? [];
  const passports = db.settings.schedule.sendPassports ?? {};
  const pcFaults = db.settings.schedule.labPcFaults ?? {};
  const openTickets = (db.settings.schedule.itHelpdeskTickets ?? []).filter(
    (t) => t.status !== 'resolved' && t.pcNumber
  );
  const faultByPc = new Map<number, string>();
  Object.values(pcFaults).forEach((f) => faultByPc.set(f.pcNumber, f.issue));
  openTickets.forEach((t) => {
    if (t.pcNumber) faultByPc.set(t.pcNumber, t.issue);
  });

  const stepItems = activeLesson?.homePack?.stepByStep?.length
    ? activeLesson.homePack.stepByStep
    : activeLesson?.objectives?.map((o) => o.text) ?? [
        'Guide pupils to log in with their W0xxxx code on their assigned workstation.',
        'Walk through the active lesson learning objective and vocabulary.',
        'Circulate during independent practical practice and help pupils save evidence.',
      ];

  const seatCellsHtml = Array.from({ length: 25 }, (_, i) => {
    const pcNum = i + 1;
    const code = (seats[i] ?? '').trim();
    const pupil = code ? pupilByCode.get(code) : undefined;
    const passport = pupil ? passports[pupil.code] : undefined;
    const fault = faultByPc.get(pcNum);
    const badge = passport ? getSendShortBadge(passport.category) : null;
    return `
      <td style="width:20%;vertical-align:top;border:1px solid ${fault ? '#d97706' : '#cbd5e1'};background:${fault ? '#fffbeb' : '#ffffff'};padding:5px 6px;font-size:10px;">
        <div style="display:flex;justify-content:space-between;font-family:'IBM Plex Mono',monospace;font-weight:700;color:#2554D4;">
          <span>PC ${String(pcNum).padStart(2, '0')}</span>
          ${badge ? `<span style="color:#b45309;">[${badge}]</span>` : ''}
        </div>
        <div style="font-weight:700;color:#0f172a;margin-top:2px;">${pupil ? escapePrintHtml(pupil.displayName) : '<span style="color:#94a3b8;">Open</span>'}</div>
        ${pupil ? `<div style="font-family:'IBM Plex Mono',monospace;color:#64748b;font-size:9px;">${escapePrintHtml(pupil.code)}</div>` : ''}
        ${fault ? `<div style="color:#b45309;font-weight:700;margin-top:2px;">FAULT: ${escapePrintHtml(fault)}</div>` : ''}
      </td>`;
  });

  const seatRowsHtml = [0, 1, 2, 3, 4]
    .map((r) => `<tr>${seatCellsHtml.slice(r * 5, r * 5 + 5).join('')}</tr>`)
    .join('');

  const sendSummaryList = pupils
    .map((p) => ({ p, pass: passports[p.code] }))
    .filter((x): x is { p: Student; pass: SendProvisionPassport } => Boolean(x.pass));

  const sendSectionHtml =
    sendSummaryList.length > 0
      ? `<div class="print-card" style="border-color:#f59e0b;background:#fffbeb !important;">
          <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;color:#92400e;">Staff-Only Classroom Adjustments (Confidential — Do Not Project)</h3>
          <ul style="margin:0;padding-left:18px;font-size:11px;color:#1e293b;">
            ${sendSummaryList
              .map(({ p, pass }) => {
                const tags = pass.strategies
                  .map((k) => SEND_STRATEGY_CATALOG.find((c) => c.key === k)?.label ?? k)
                  .join(', ');
                return `<li style="margin-bottom:3px;"><strong>${escapePrintHtml(p.displayName)}</strong> (${escapePrintHtml(pass.category)}): ${escapePrintHtml(tags || 'General scaffold')}${pass.keyAdjustmentNote ? ` — ${escapePrintHtml(pass.keyAdjustmentNote)}` : ''}</li>`;
              })
              .join('')}
          </ul>
        </div>`
      : '';

  const codeStripHtml = pupils
    .map(
      (p) =>
        `<span style="display:inline-block;border:1px solid #cbd5e1;border-radius:6px;padding:3px 7px;margin:2px;font-size:10px;"><strong>${escapePrintHtml(p.displayName)}</strong> · <span style="font-family:'IBM Plex Mono',monospace;">${escapePrintHtml(p.code)}</span></span>`
    )
    .join('');

  return `
    <div style="font-size:12px;">
      <div class="print-card" style="border-left:4px solid #2554D4;">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <div>
            <div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#2554D4;">Emergency Supply / Cover Lesson Pack</div>
            <h2 style="margin:2px 0;font-size:18px;font-weight:800;">Class ${escapePrintHtml(className)} (${escapePrintHtml(classState?.yearGroup ?? pupils[0]?.yearGroup ?? 'KS2')})</h2>
            <p style="margin:0;color:#475569;">${escapePrintHtml(schoolName)} · Regular Teacher: ${escapePrintHtml(teacherName)} · Active Pupils: ${pupils.length}</p>
          </div>
          <div style="text-align:right;font-size:11px;">
            <div><strong>Active Unit:</strong> ${escapePrintHtml(activeUnit?.title ?? 'Current Term Unit')}</div>
            <div><strong>Lesson:</strong> ${activeLesson ? `L${activeLesson.lessonNumber}: ${escapePrintHtml(activeLesson.title)}` : 'Check Teacher Command Centre'}</div>
          </div>
        </div>
      </div>

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">1. Lesson Delivery Plan</h3>
        <p style="margin:0 0 6px;"><strong>Learning Objective (WALT):</strong> ${escapePrintHtml(activeLesson?.learningObjective ?? 'Develop core KS2 Computing skills safely and independently.')}</p>
        <ol style="margin:0;padding-left:18px;font-size:11.5px;">
          ${stepItems.map((s) => `<li style="margin-bottom:3px;">${escapePrintHtml(s)}</li>`).join('')}
        </ol>
        ${(() => {
          const h = db.settings.schedule.classHandoverNotes?.[className];
          if (!h || (!h.lastStoppedAt && !h.followUpPupils && !h.labHardwareNotes)) return '';
          const parts = [
            h.lastStoppedAt ? `<strong>Stopped at:</strong> ${escapePrintHtml(h.lastStoppedAt)}` : '',
            h.followUpPupils ? `<strong>Follow-up:</strong> ${escapePrintHtml(h.followUpPupils)}` : '',
            h.labHardwareNotes ? `<strong>Lab notes:</strong> ${escapePrintHtml(h.labHardwareNotes)}` : '',
          ].filter(Boolean);
          return `<p style="margin:8px 0 0;font-size:11px;color:#1e3a8a;background:#eff6ff;padding:6px 8px;border-radius:6px;border-left:3px solid #2554D4;"><strong>Teacher Handover Note:</strong> ${parts.join(' · ')}</p>`;
        })()}
        <p style="margin:8px 0 0;font-size:11px;color:#065f46;background:#ecfdf5;padding:6px 8px;border-radius:6px;">
          <strong>Early Finishers / Wi-Fi Fallback:</strong> Pupils who finish early should open the <strong>KS2 Touch-Typing Lab Tutor</strong> (Tools &amp; Guides → Touch-Typing) or complete today’s Boss Challenge.
        </p>
        ${pupils.length > 25 ? `<p style="margin:6px 0 0;font-size:11px;color:#92400e;background:#fffbeb;padding:5px 8px;border-radius:6px;"><strong>Seating Overflow:</strong> This class has ${pupils.length} pupils (&gt;25 workstations). Pair extra pupils at working PCs 1–${Math.min(5, pupils.length - 25)}.</p>` : ''}
      </div>

      ${sendSectionHtml}

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">2. 25-PC Lab Seating Plan (Front of Room at Top)</h3>
        <table style="width:100%;border-collapse:collapse;table-layout:fixed;">
          <tbody>${seatRowsHtml}</tbody>
        </table>
      </div>

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">3. Quick Pupil Login Code Strip</h3>
        <div>${codeStripHtml || '<span style="color:#64748b;">No active pupils found in this class.</span>'}</div>
      </div>

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">4. End-of-Lesson Cover Teacher Handover</h3>
        <p style="margin:0 0 8px;font-size:11px;">Lesson Completed: [ ] Fully &nbsp;&nbsp; [ ] Partially &nbsp;&nbsp; [ ] Needs Recap &nbsp;&nbsp;|&nbsp;&nbsp; Cover Teacher Name: ________________________</p>
        <div style="border:1px dashed #94a3b8;border-radius:6px;height:68px;padding:6px;font-size:10px;color:#64748b;">
          Standout pupils, follow-up notes, or any newly spotted PC faults:
        </div>
      </div>
    </div>`;
}

// =============================================================================
// 6. END-OF-YEAR ACADEMIC ROLLOVER DRY-RUN PLANNER
// =============================================================================

export interface RolloverClassMappingRow {
  sourceClass: string;
  sourceYear: YearGroup;
  pupilCount: number;
  targetAction: 'promote' | 'archive-leaver';
  targetYear: YearGroup | 'Alumni Archive';
  targetClass: string;
}

export interface RolloverDryRunPreview {
  rows: RolloverClassMappingRow[];
  totalPromoted: number;
  totalArchivedYear6: number;
  suggestedNewYear3Classes: string[];
}

export function suggestNextYearGroup(yearGroup: YearGroup): YearGroup | null {
  if (yearGroup === 'Year 3') return 'Year 4';
  if (yearGroup === 'Year 4') return 'Year 5';
  if (yearGroup === 'Year 5') return 'Year 6';
  return null; // Year 6 -> Leaver Archive
}

export function suggestPromotedClassName(className: string, sourceYear: YearGroup): string {
  const nextYear = suggestNextYearGroup(sourceYear);
  if (!nextYear) return 'ARCHIVE';
  const nextNum = nextYear.replace('Year ', '');
  const srcNum = sourceYear.replace('Year ', '');
  if (className.startsWith(srcNum)) {
    return `${nextNum}${className.slice(srcNum.length)}`;
  }
  return `${nextNum}${className}`;
}

export function buildRolloverDryRunPreview(
  db: AfLDatabase,
  customClassMap?: Record<string, string>
): RolloverDryRunPreview {
  const activeStudents = getVisibleSchoolStudents(db.students);
  const byClass = new Map<string, { yearGroup: YearGroup; count: number }>();

  for (const cs of db.classStates) {
    byClass.set(cs.className, { yearGroup: cs.yearGroup, count: 0 });
  }
  for (const s of activeStudents) {
    const existing = byClass.get(s.className);
    if (existing) {
      existing.count += 1;
    } else {
      byClass.set(s.className, { yearGroup: s.yearGroup, count: 1 });
    }
  }

  const rows: RolloverClassMappingRow[] = Array.from(byClass.entries())
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([sourceClass, info]) => {
      const nextYear = suggestNextYearGroup(info.yearGroup);
      if (!nextYear) {
        return {
          sourceClass,
          sourceYear: info.yearGroup,
          pupilCount: info.count,
          targetAction: 'archive-leaver' as const,
          targetYear: 'Alumni Archive' as const,
          targetClass: 'ARCHIVE',
        };
      }
      const override = customClassMap?.[sourceClass]?.trim();
      return {
        sourceClass,
        sourceYear: info.yearGroup,
        pupilCount: info.count,
        targetAction: 'promote' as const,
        targetYear: nextYear,
        targetClass: override || suggestPromotedClassName(sourceClass, info.yearGroup),
      };
    });

  const year3Classes = rows
    .filter((r) => r.sourceYear === 'Year 3')
    .map((r) => r.sourceClass);

  return {
    rows,
    totalPromoted: rows
      .filter((r) => r.targetAction === 'promote')
      .reduce((sum, r) => sum + r.pupilCount, 0),
    totalArchivedYear6: rows
      .filter((r) => r.targetAction === 'archive-leaver')
      .reduce((sum, r) => sum + r.pupilCount, 0),
    suggestedNewYear3Classes: year3Classes.length > 0 ? year3Classes : ['3A', '3B', '3C'],
  };
}

// =============================================================================
// 7. COMPUTING LAB HARDWARE ASSET INVENTORY & PRINTABLE IT SUPPORT SHEET
// =============================================================================

export function createDefaultLabAssetInventory(): LabAssetItem[] {
  const today = new Date().toISOString().slice(0, 10);
  const pcs: LabAssetItem[] = Array.from({ length: 25 }, (_, i) => {
    const num = String(i + 1).padStart(2, '0');
    const row = Math.floor(i / 5) + 1;
    return {
      id: `asset_pc_${num}`,
      assetTag: `PC-${num}`,
      name: `Lab Workstation PC ${num}`,
      category: 'Lab PC',
      quantity: 1,
      location: `Computing Lab · Row ${row}`,
      condition: 'operational',
      lastCheckedAt: today,
    };
  });

  const peripherals: LabAssetItem[] = [
    {
      id: 'asset_headsets_set',
      assetTag: 'HS-SET-25',
      name: 'KS2 Wired Audio Headsets (Class Set)',
      category: 'Headset',
      quantity: 25,
      location: 'Computing Lab · Charging Trolley',
      condition: 'operational',
      lastCheckedAt: today,
    },
    {
      id: 'asset_microbit_kit',
      assetTag: 'MB-KIT-15',
      name: 'BBC micro:bit v2 Class Kit (with USB leads)',
      category: 'micro:bit',
      quantity: 15,
      location: 'Computing Lab · Cupboard B',
      condition: 'operational',
      lastCheckedAt: today,
    },
    {
      id: 'asset_ipads_set',
      assetTag: 'TAB-SET-12',
      name: 'KS2 Shared Tablets / iPads (Data Logging & Media)',
      category: 'Tablet / iPad',
      quantity: 12,
      location: 'Computing Lab · Lockable Cabinet',
      condition: 'operational',
      lastCheckedAt: today,
    },
    {
      id: 'asset_interactive_board',
      assetTag: 'AV-IWB-01',
      name: 'Front Interactive Whiteboard & Ceiling Projector',
      category: 'Projector / Board',
      quantity: 1,
      location: 'Computing Lab · Front Wall',
      condition: 'operational',
      lastCheckedAt: today,
    },
    {
      id: 'asset_wifi_ap',
      assetTag: 'NET-AP-01',
      name: 'Computing Lab Dedicated Dual-Band Wi-Fi AP',
      category: 'Network / Wi-Fi',
      quantity: 1,
      location: 'Computing Lab · Ceiling Centre',
      condition: 'operational',
      lastCheckedAt: today,
    },
  ];

  return [...pcs, ...peripherals];
}

export function buildPrintableItSupportSheetHtml(
  schoolName: string,
  tickets: ItHelpdeskTicket[],
  assets: LabAssetItem[]
): string {
  const activeTickets = tickets.filter((t) => t.status !== 'resolved');
  const pcAssets = assets.filter((a) => a.category === 'Lab PC');
  const operationalPcs = pcAssets.filter((a) => a.condition === 'operational').length;

  const ticketRows =
    activeTickets.length === 0
      ? '<tr><td colspan="5" style="padding:10px;text-align:center;color:#059669;font-weight:700;">All Computing Lab tickets are currently resolved!</td></tr>'
      : activeTickets
          .map(
            (t) => `
            <tr>
              <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;font-family:'IBM Plex Mono',monospace;font-weight:700;">${escapePrintHtml(t.assetTag)}</td>
              <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;">${escapePrintHtml(t.category)}</td>
              <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapePrintHtml(t.issue)}${t.notes ? `<div style="font-size:11px;color:#64748b;font-weight:400;">${escapePrintHtml(t.notes)}</div>` : ''}</td>
              <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-transform:uppercase;font-family:'IBM Plex Mono',monospace;font-size:11px;">${escapePrintHtml(t.priority)}</td>
              <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-transform:uppercase;font-family:'IBM Plex Mono',monospace;font-size:11px;">${escapePrintHtml(t.status)}</td>
            </tr>`
          )
          .join('');

  return `
    <div style="font-size:12px;">
      <div class="print-card">
        <h2 style="margin:0 0 4px;font-size:17px;font-weight:800;">Computing Lab IT Support Request Sheet</h2>
        <p style="margin:0;color:#475569;">${escapePrintHtml(schoolName)} · Generated ${new Date().toISOString().slice(0, 10)} · Operational PCs: ${operationalPcs}/${pcAssets.length || 25}</p>
      </div>
      <div class="print-card">
        <h3 style="margin:0 0 8px;font-size:13px;font-weight:800;">Active Open / In-Progress Tickets (${activeTickets.length})</h3>
        <table class="hs-table">
          <thead>
            <tr>
              <th>Asset</th>
              <th>Category</th>
              <th>Issue Details</th>
              <th>Priority</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${ticketRows}</tbody>
        </table>
      </div>
    </div>`;
}

// =============================================================================
// 8. ATTENDANCE VS. ATTAINMENT CORRELATION TRACKER
// =============================================================================

export type CorrelationQuadrant =
  | 'attendance-gap'
  | 'conceptual-gap'
  | 'resilient-strong'
  | 'on-track'
  | 'unassessed';

export interface AttendanceAttainmentRow {
  student: Student;
  totalTrackedLessons: number;
  absentLessons: number;
  attendancePct: number;
  attainmentPct: number | null;
  quadrant: CorrelationQuadrant;
  recommendedAction: string;
}

export interface AttendanceCorrelationSummary {
  rows: AttendanceAttainmentRow[];
  counts: Record<CorrelationQuadrant, number>;
  avgAttendancePct: number;
  avgAttainmentPct: number;
}

export function computeAttendanceAttainmentCorrelation(
  db: AfLDatabase,
  filters?: { yearGroup?: YearGroup | 'All KS2'; className?: string }
): AttendanceCorrelationSummary {
  const students = getVisibleSchoolStudents(db.students).filter((s) => {
    if (filters?.yearGroup && filters.yearGroup !== 'All KS2' && s.yearGroup !== filters.yearGroup) {
      return false;
    }
    if (filters?.className && filters.className !== 'ALL' && s.className !== filters.className) {
      return false;
    }
    return true;
  });

  const byStudent = new Map<string, typeof db.assessments>();
  for (const a of db.assessments) {
    const list = byStudent.get(a.studentCode) ?? [];
    list.push(a);
    byStudent.set(a.studentCode, list);
  }

  const counts: Record<CorrelationQuadrant, number> = {
    'attendance-gap': 0,
    'conceptual-gap': 0,
    'resilient-strong': 0,
    'on-track': 0,
    unassessed: 0,
  };

  const rows: AttendanceAttainmentRow[] = students.map((student) => {
    const recs = byStudent.get(student.code) ?? [];
    const lessonsSeen = new Set<string>();
    const lessonsAbsent = new Set<string>();
    let presentRatingTotal = 0;
    let presentRatingCount = 0;

    for (const r of recs) {
      lessonsSeen.add(r.lessonId);
      if (r.absent) {
        lessonsAbsent.add(r.lessonId);
      } else {
        presentRatingCount += 1;
        presentRatingTotal +=
          r.currentRating === 'green' ? 100 : r.currentRating === 'amber' ? 58 : 20;
      }
    }

    const totalTrackedLessons = lessonsSeen.size;
    const absentLessons = lessonsAbsent.size;
    const attendancePct =
      totalTrackedLessons === 0
        ? 100
        : Math.round(((totalTrackedLessons - absentLessons) / totalTrackedLessons) * 100);
    const attainmentPct =
      presentRatingCount === 0 ? null : Math.round(presentRatingTotal / presentRatingCount);

    let quadrant: CorrelationQuadrant = 'unassessed';
    let recommendedAction = 'Collect initial lesson AfL check-in.';

    if (attainmentPct !== null) {
      const lowAttendance = attendancePct < 85 && absentLessons >= 1;
      const lowAttainment = attainmentPct < 65;
      if (lowAttendance && lowAttainment) {
        quadrant = 'attendance-gap';
        recommendedAction = 'Assign missed-lesson Catch-Up Pack & home recap before re-testing.';
      } else if (!lowAttendance && lowAttainment) {
        quadrant = 'conceptual-gap';
        recommendedAction = 'Place in Teacher Guided Table & assign scaffolded Teaching Aid.';
      } else if (lowAttendance && !lowAttainment) {
        quadrant = 'resilient-strong';
        recommendedAction = 'Strong mastery despite absences — monitor missed strand vocabulary.';
      } else {
        quadrant = 'on-track';
        recommendedAction = 'On track — offer Greater Depth Boss Challenge or peer mentor role.';
      }
    }

    counts[quadrant] += 1;
    return {
      student,
      totalTrackedLessons,
      absentLessons,
      attendancePct,
      attainmentPct,
      quadrant,
      recommendedAction,
    };
  });

  const assessed = rows.filter((r) => r.attainmentPct !== null);
  const avgAttendancePct =
    rows.length === 0
      ? 100
      : Math.round(rows.reduce((s, r) => s + r.attendancePct, 0) / rows.length);
  const avgAttainmentPct =
    assessed.length === 0
      ? 0
      : Math.round(
          assessed.reduce((s, r) => s + (r.attainmentPct ?? 0), 0) / assessed.length
        );

  return { rows, counts, avgAttendancePct, avgAttainmentPct };
}

// =============================================================================
// 9. GOVERNORS / PRINCIPAL TERMLY EXECUTIVE COMPUTING BRIEFING (2-PAGE PDF)
// =============================================================================

export interface GovernorsBriefingMetrics {
  totalActivePupils: number;
  expectedPlusPct: number;
  greaterDepthPct: number;
  esafetyCompliancePct: number;
  dfeCoveragePct: number;
  dfeCoveredStatements: number;
  dfeTotalStatements: number;
  qaCount: number;
  hardwareReadinessPct: number;
  openItTickets: number;
  attendanceGapCount: number;
  conceptualGapCount: number;
  yearBreakdown: Array<{
    yearGroup: YearGroup;
    pupilCount: number;
    expectedPlusPct: number;
    greaterDepthPct: number;
    esafetyPct: number;
  }>;
}

export function computeGovernorsBriefingMetrics(db: AfLDatabase): GovernorsBriefingMetrics {
  const pupils = getVisibleSchoolStudents(db.students);
  const pledges = new Set((db.settings.schedule.esafetyPledges ?? []).map((p) => p.studentCode));
  const byStudent = new Map<string, typeof db.assessments>();
  for (const a of db.assessments) {
    if (a.absent) continue;
    const list = byStudent.get(a.studentCode) ?? [];
    list.push(a);
    byStudent.set(a.studentCode, list);
  }

  const classifyPupil = (code: string): 'gd' | 'exp' | 'wt' | 'none' => {
    const recs = byStudent.get(code) ?? [];
    if (recs.length === 0) return 'none';
    const greenPct =
      (recs.filter((r) => r.currentRating === 'green').length / recs.length) * 100;
    const verifiedPct =
      (recs.filter((r) => r.currentRating === 'green' && r.verifiedGreen).length / recs.length) *
      100;
    if (greenPct >= 85 && verifiedPct >= 40) return 'gd';
    if (greenPct >= 55) return 'exp';
    return 'wt';
  };

  let totalAssessed = 0;
  let totalExpPlus = 0;
  let totalGd = 0;
  let totalLicensed = 0;

  const years: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
  const yearBreakdown = years.map((yg) => {
    const ygPupils = pupils.filter((p) => p.yearGroup === yg);
    let assessed = 0;
    let expPlus = 0;
    let gd = 0;
    let licensed = 0;
    for (const p of ygPupils) {
      if (pledges.has(p.code)) {
        licensed += 1;
        totalLicensed += 1;
      }
      const band = classifyPupil(p.code);
      if (band !== 'none') {
        assessed += 1;
        totalAssessed += 1;
        if (band === 'gd') {
          gd += 1;
          expPlus += 1;
          totalGd += 1;
          totalExpPlus += 1;
        } else if (band === 'exp') {
          expPlus += 1;
          totalExpPlus += 1;
        }
      }
    }
    return {
      yearGroup: yg,
      pupilCount: ygPupils.length,
      expectedPlusPct: assessed > 0 ? Math.round((expPlus / assessed) * 100) : 0,
      greaterDepthPct: assessed > 0 ? Math.round((gd / assessed) * 100) : 0,
      esafetyPct: ygPupils.length > 0 ? Math.round((licensed / ygPupils.length) * 100) : 0,
    };
  });

  const dfeRows = computeDfeCoverageMatrix(db);
  const dfeCovered = dfeRows.filter((s) => s.status === 'covered').length;
  const dfeTotal = dfeRows.length || 7;
  const dfeCoveragePct = Math.round((dfeCovered / dfeTotal) * 100);

  const tickets = db.settings.schedule.itHelpdeskTickets ?? [];
  const openItTickets = tickets.filter((t) => t.status !== 'resolved').length;
  const pcFaultCount = new Set([
    ...Object.keys(db.settings.schedule.labPcFaults ?? {}).map(Number),
    ...tickets.filter((t) => t.status !== 'resolved' && t.pcNumber).map((t) => t.pcNumber!),
  ]).size;
  const hardwareReadinessPct = Math.max(0, Math.round(((25 - pcFaultCount) / 25) * 100));

  const corr = computeAttendanceAttainmentCorrelation(db);

  return {
    totalActivePupils: pupils.length,
    expectedPlusPct: totalAssessed > 0 ? Math.round((totalExpPlus / totalAssessed) * 100) : 0,
    greaterDepthPct: totalAssessed > 0 ? Math.round((totalGd / totalAssessed) * 100) : 0,
    esafetyCompliancePct:
      pupils.length > 0 ? Math.round((totalLicensed / pupils.length) * 100) : 0,
    dfeCoveragePct,
    dfeCoveredStatements: dfeCovered,
    dfeTotalStatements: dfeTotal,
    qaCount: (db.settings.schedule.qaRecords ?? []).length,
    hardwareReadinessPct,
    openItTickets,
    attendanceGapCount: corr.counts['attendance-gap'],
    conceptualGapCount: corr.counts['conceptual-gap'],
    yearBreakdown,
  };
}

export function buildGovernorsBriefingHtml(
  db: AfLDatabase,
  draft: Pick<
    GovernorBriefingRecord,
    'academicYear' | 'term' | 'principalCommentary' | 'subjectLeaderCommentary' | 'preparedBy'
  >
): string {
  const m = computeGovernorsBriefingMetrics(db);
  const schoolName =
    db.settings.teacherProfile?.schoolName || 'Newton International School West Bay';
  const recentQa = (db.settings.schedule.qaRecords ?? []).slice(0, 4);
  const activePlans = (db.settings.schedule.actionPlans ?? []).slice(0, 4);

  const yearRows = m.yearBreakdown
    .map(
      (y) => `
      <tr>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;font-weight:700;">${escapePrintHtml(y.yearGroup)}</td>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;font-family:'IBM Plex Mono',monospace;text-align:right;">${y.pupilCount}</td>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;font-family:'IBM Plex Mono',monospace;text-align:right;font-weight:700;color:#0f8b6d;">${y.expectedPlusPct}%</td>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;font-family:'IBM Plex Mono',monospace;text-align:right;color:#2554D4;">${y.greaterDepthPct}%</td>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;font-family:'IBM Plex Mono',monospace;text-align:right;">${y.esafetyPct}%</td>
      </tr>`
    )
    .join('');

  const qaRows =
    recentQa.length === 0
      ? '<li>No formal Quality Assurance visits logged yet this term.</li>'
      : recentQa
          .map(
            (q) =>
              `<li style="margin-bottom:4px;"><strong>${escapePrintHtml(q.date)} · ${escapePrintHtml(q.className)} (${escapePrintHtml(q.rating)}):</strong> ${escapePrintHtml(q.focusTitle)} — <em>Strength:</em> ${escapePrintHtml(q.strengths)}</li>`
          )
          .join('');

  const planRows =
    activePlans.length === 0
      ? '<li>No active department action plans recorded.</li>'
      : activePlans
          .map(
            (p) =>
              `<li style="margin-bottom:4px;"><strong>${escapePrintHtml(p.title)}</strong> (${escapePrintHtml(p.status)}) — Baseline ${p.baselineKpiValue}${p.unitSuffix} → Target ${p.targetKpiValue}${p.unitSuffix}</li>`
          )
          .join('');

  return `
    <div style="font-size:12px;">
      <!-- PAGE 1: STANDARDS, ATTAINMENT & SAFEGUARDING -->
      <div class="print-card" style="border-top:4px solid #2554D4;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <div>
            <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#2554D4;">Governors &amp; Principal Executive Computing Briefing</div>
            <h2 style="margin:3px 0 0;font-size:19px;font-weight:800;">${escapePrintHtml(schoolName)}</h2>
            <p style="margin:2px 0 0;color:#475569;">Academic Year ${escapePrintHtml(draft.academicYear)} · ${escapePrintHtml(draft.term)} · Prepared by ${escapePrintHtml(draft.preparedBy)}</p>
          </div>
          <div style="text-align:right;font-family:'IBM Plex Mono',monospace;font-size:11px;color:#475569;">
            <div>KS2 Cohort: <strong>${m.totalActivePupils}</strong> pupils</div>
            <div>Date: ${new Date().toISOString().slice(0, 10)}</div>
          </div>
        </div>
      </div>

      <table style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:8px -8px;">
        <tr>
          <td style="width:25%;border:1px solid #cbd5e1;border-radius:8px;padding:10px;background:#f8fafc;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475569;">Expected+ Attainment</div>
            <div style="font-size:22px;font-weight:800;font-family:'IBM Plex Mono',monospace;color:#0f8b6d;">${m.expectedPlusPct}%</div>
            <div style="font-size:10px;color:#64748b;">Greater Depth: ${m.greaterDepthPct}%</div>
          </td>
          <td style="width:25%;border:1px solid #cbd5e1;border-radius:8px;padding:10px;background:#f8fafc;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475569;">DfE KS2 Coverage</div>
            <div style="font-size:22px;font-weight:800;font-family:'IBM Plex Mono',monospace;color:#2554D4;">${m.dfeCoveragePct}%</div>
            <div style="font-size:10px;color:#64748b;">${m.dfeCoveredStatements}/${m.dfeTotalStatements} statutory areas</div>
          </td>
          <td style="width:25%;border:1px solid #cbd5e1;border-radius:8px;padding:10px;background:#f8fafc;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475569;">E-Safety Compliance</div>
            <div style="font-size:22px;font-weight:800;font-family:'IBM Plex Mono',monospace;color:#0f172a;">${m.esafetyCompliancePct}%</div>
            <div style="font-size:10px;color:#64748b;">Signed Lab Licenses</div>
          </td>
          <td style="width:25%;border:1px solid #cbd5e1;border-radius:8px;padding:10px;background:#f8fafc;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475569;">Lab Hardware Ready</div>
            <div style="font-size:22px;font-weight:800;font-family:'IBM Plex Mono',monospace;color:${m.hardwareReadinessPct >= 90 ? '#0f8b6d' : '#d97706'};">${m.hardwareReadinessPct}%</div>
            <div style="font-size:10px;color:#64748b;">${m.openItTickets} open IT ticket${m.openItTickets === 1 ? '' : 's'}</div>
          </td>
        </tr>
      </table>

      <div class="print-card" style="margin-top:10px;">
        <h3 style="margin:0 0 8px;font-size:13px;font-weight:800;">KS2 Cohort Attainment &amp; E-Safety Breakdown</h3>
        <table class="hs-table">
          <thead>
            <tr>
              <th>Year Group</th>
              <th style="text-align:right;">Pupils</th>
              <th style="text-align:right;">Expected+</th>
              <th style="text-align:right;">Greater Depth</th>
              <th style="text-align:right;">E-Safety License</th>
            </tr>
          </thead>
          <tbody>${yearRows}</tbody>
        </table>
      </div>

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">Attendance vs. Attainment Diagnostic Summary</h3>
        <p style="margin:0;">
          Current diagnostic tracking identifies <strong>${m.attendanceGapCount}</strong> pupil(s) whose attainment dip correlates with missed lessons (targeted for Catch-Up Packs) and <strong>${m.conceptualGapCount}</strong> pupil(s) with high attendance who require targeted conceptual intervention in the Guided Table.
        </p>
      </div>

      <!-- PAGE 2 BREAK -->
      <div style="page-break-before:always;break-before:page;"></div>

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">Quality Assurance Hub Findings (${m.qaCount} Logged Records)</h3>
        <ul style="margin:0;padding-left:18px;font-size:11.5px;">${qaRows}</ul>
      </div>

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">Active Department Improvement Priorities</h3>
        <ul style="margin:0;padding-left:18px;font-size:11.5px;">${planRows}</ul>
      </div>

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">Subject Leader Executive Commentary</h3>
        <p style="margin:0;white-space:pre-wrap;">${escapePrintHtml(draft.subjectLeaderCommentary || 'KS2 Computing continues to deliver statutory National Curriculum breadth with high pupil engagement across programming, digital literacy, and online safety.')}</p>
      </div>

      <div class="print-card">
        <h3 style="margin:0 0 6px;font-size:13px;font-weight:800;">Principal / Governors Review Notes</h3>
        <p style="margin:0;white-space:pre-wrap;">${escapePrintHtml(draft.principalCommentary || 'Pending review at termly Governors Standards Committee meeting.')}</p>
      </div>
    </div>`;
}
