import type {
  AfLDatabase,
  CrossCurricularSubjectId,
  DigitalLeaderRecord,
  EdTechGovernanceEntry,
  SendStrategyKey,
  StaffConfidenceArea,
  StaffCpdRecord,
  Student,
  UkcisStrandId,
  UkcisStrandRecord,
  Unit,
  UnitCrossCurricularMap,
  YearGroup,
} from '../types/afl';
import { getVisibleSchoolStudents } from './aflHelpers';
import { computeDfeCoverageMatrix } from './interventionAndCoverageEngine';
import { buildHouseStyleCertificateHtml, HOUSE_STYLE_TOKENS } from './ipProtection';
import { escapePrintHtml } from './printHelper';
import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';

// =============================================================================
// 1. UKCIS EDUCATION FOR A CONNECTED WORLD (8 STRANDS)
// =============================================================================

export interface UkcisStrandDefinition {
  id: UkcisStrandId;
  title: string;
  shortTitle: string;
  description: string;
  checkInPrompt: string;
  byYear: Record<YearGroup, string>;
}

export const UKCIS_STRANDS: UkcisStrandDefinition[] = [
  {
    id: 'self-image',
    title: 'Self-Image & Identity',
    shortTitle: 'Self-Image',
    description: 'Understanding online avatars, digital identity, and staying true to yourself online.',
    checkInPrompt: 'I know how to explain why someone might look or act differently online.',
    byYear: {
      'Year 3': 'Explain what an online identity is and how avatars differ from real life.',
      'Year 4': 'Explain how my online identity can be different from my offline identity.',
      'Year 5': 'Explain how identity online can be copied, modified or altered.',
      'Year 6': 'Identify and critically evaluate online content relating to stereotypes and self-image.',
    },
  },
  {
    id: 'online-relationships',
    title: 'Online Relationships',
    shortTitle: 'Relationships',
    description: 'Respectful communication, consent, and knowing who we really talk to online.',
    checkInPrompt: 'I know how to stay respectful and check with a trusted adult before chatting online.',
    byYear: {
      'Year 3': 'Explain what it means to know someone online and why we never share private details.',
      'Year 4': 'Describe strategies for safe and fun experiences in online social spaces.',
      'Year 5': 'Explain how someone can get help if they are having problems with an online friend.',
      'Year 6': 'Explain how sharing something online may have an impact either positively or negatively.',
    },
  },
  {
    id: 'online-reputation',
    title: 'Online Reputation',
    shortTitle: 'Reputation',
    description: 'Digital footprints, permanence of posts, and searching carefully before trusting.',
    checkInPrompt: 'I understand that things posted online can stay there for a long time.',
    byYear: {
      'Year 3': 'Explain how to search for information about others online safely with an adult.',
      'Year 4': 'Describe how to find out information about others by searching online responsibly.',
      'Year 5': 'Search for information about an individual online and summarise what is trustworthy.',
      'Year 6': 'Explain ways to develop and protect a positive digital footprint and reputation.',
    },
  },
  {
    id: 'online-bullying',
    title: 'Online Bullying',
    shortTitle: 'Anti-Bullying',
    description: 'Recognising unkind behaviour online, screenshots/evidence, and reporting to a trusted adult.',
    checkInPrompt: 'I know exactly how to block, save evidence, and tell a trusted adult about unkind messages.',
    byYear: {
      'Year 3': 'Describe appropriate ways to behave towards other people online and why it matters.',
      'Year 4': 'Recognise when someone is upset, hurt or angry online and how to help.',
      'Year 5': 'Recognise online bullying can be different to offline bullying and how to report it.',
      'Year 6': 'Describe how to capture bullying content as evidence and report it through school or platform tools.',
    },
  },
  {
    id: 'managing-info',
    title: 'Managing Online Information',
    shortTitle: 'Online Info',
    description: 'Evaluating search results, adverts, AI-generated content, and fact vs opinion.',
    checkInPrompt: 'I know how to double-check websites and spot adverts or AI-generated fakes.',
    byYear: {
      'Year 3': 'Explain the difference between a belief, an opinion, and a verifiable fact online.',
      'Year 4': 'Analyse information to make a judgement about probable accuracy and spot adverts.',
      'Year 5': 'Explain benefits and limitations of search engines and recognise sponsored content.',
      'Year 6': 'Explain how search engines rank results, recognise persuasive design, and verify AI claims.',
    },
  },
  {
    id: 'health-wellbeing',
    title: 'Health, Well-being & Lifestyle',
    shortTitle: 'Well-being',
    description: 'Healthy screen balance, sleep hygiene, age ratings, and recognising tech persuasion.',
    checkInPrompt: 'I can plan healthy screen breaks and follow PEGI / age ratings.',
    byYear: {
      'Year 3': 'Explain why spending too much time using technology can sometimes have a negative impact.',
      'Year 4': 'Explain how using technology can be a distraction from other things in a positive or negative way.',
      'Year 5': 'Describe ways technology can affect health and well-being both positively and negatively.',
      'Year 6': 'Describe common systems that regulate age-related content (PEGI, BBFC) and manage screen habits.',
    },
  },
  {
    id: 'privacy-security',
    title: 'Privacy & Security',
    shortTitle: 'Privacy',
    description: 'Strong passwords, two-factor safety, personal data protection, and permissions.',
    checkInPrompt: 'I can create a strong passphrase and keep my login codes private.',
    byYear: {
      'Year 3': 'Describe simple strategies for creating and keeping passwords private.',
      'Year 4': 'Describe strategies for keeping personal information private depending on context.',
      'Year 5': 'Explain what a strong password is and describe how apps collect personal data.',
      'Year 6': 'Describe effective ways to manage passwords, phishing scams, and app privacy settings.',
    },
  },
  {
    id: 'copyright-ownership',
    title: 'Copyright & Ownership',
    shortTitle: 'Copyright',
    description: 'Crediting creators, Creative Commons images, and respecting original digital work.',
    checkInPrompt: 'I know why we credit authors and use Creative Commons or our own artwork.',
    byYear: {
      'Year 3': 'Explain why copying someone else’s work from the internet without permission isn’t fair.',
      'Year 4': 'Explain why I need to consider who owns content before reusing text, audio or images.',
      'Year 5': 'Assess and justify when it is acceptable to use the work of others with clear attribution.',
      'Year 6': 'Demonstrate how to reference sources accurately and choose copyright-free media.',
    },
  },
];

export const ALL_KS2_YEARS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

export function computeUkcisSummary(records: UkcisStrandRecord[]) {
  const byKey = new Map<string, UkcisStrandRecord>();
  for (const r of records) {
    byKey.set(`${r.yearGroup}::${r.strandId}`, r);
  }
  const totalCells = ALL_KS2_YEARS.length * UKCIS_STRANDS.length;
  let taughtOrEvidenced = 0;
  let evidenced = 0;
  let deltaSum = 0;
  let deltaCount = 0;

  for (const yr of ALL_KS2_YEARS) {
    for (const strand of UKCIS_STRANDS) {
      const rec = byKey.get(`${yr}::${strand.id}`);
      if (rec?.status === 'taught' || rec?.status === 'evidenced') taughtOrEvidenced += 1;
      if (rec?.status === 'evidenced') evidenced += 1;
      if (
        typeof rec?.baselineConfidencePct === 'number' &&
        typeof rec?.endpointConfidencePct === 'number'
      ) {
        deltaSum += rec.endpointConfidencePct - rec.baselineConfidencePct;
        deltaCount += 1;
      }
    }
  }

  return {
    byKey,
    totalCells,
    taughtOrEvidenced,
    evidenced,
    coveragePct: Math.round((taughtOrEvidenced / totalCells) * 100),
    avgConfidenceGain: deltaCount > 0 ? Math.round(deltaSum / deltaCount) : null,
  };
}

export function buildUkcisInspectionHtml(records: UkcisStrandRecord[]): string {
  const summary = computeUkcisSummary(records);
  const rows = UKCIS_STRANDS.map((strand) => {
    const cells = ALL_KS2_YEARS.map((yr) => {
      const rec = summary.byKey.get(`${yr}::${strand.id}`);
      const status = rec?.status ?? 'not-started';
      const label =
        status === 'evidenced'
          ? 'Evidenced'
          : status === 'taught'
          ? 'Taught'
          : status === 'planned'
          ? 'Planned'
          : 'Not started';
      const delta =
        typeof rec?.baselineConfidencePct === 'number' &&
        typeof rec?.endpointConfidencePct === 'number'
          ? `<div style="font-size:10px;color:#0f766e;margin-top:2px;">Check-in: ${rec.baselineConfidencePct}% &rarr; ${rec.endpointConfidencePct}%</div>`
          : '';
      const unit = rec?.linkedUnitTitle
        ? `<div style="font-size:10px;color:#475569;margin-top:2px;">${escapePrintHtml(rec.linkedUnitTitle)}</div>`
        : '';
      return `<td style="border:1px solid #cbd5e1;padding:6px 8px;vertical-align:top;font-size:11px;">
        <strong>${label}</strong>${delta}${unit}
      </td>`;
    }).join('');
    return `<tr>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:700;font-size:11px;background:#f8fafc;">${escapePrintHtml(strand.title)}</td>
      ${cells}
    </tr>`;
  }).join('');

  return `
    <div class="hs-meta-strip">
      <span><strong>UKCIS Coverage:</strong> ${summary.taughtOrEvidenced}/${summary.totalCells} Year × Strand cells taught or evidenced (${summary.coveragePct}%)</span>
      <span><strong>Evidenced:</strong> ${summary.evidenced}</span>
      <span><strong>Avg Pupil Check-in Gain:</strong> ${summary.avgConfidenceGain !== null ? `${summary.avgConfidenceGain >= 0 ? '+' : ''}${summary.avgConfidenceGain}%` : 'Record baseline & endpoint check-ins'}</span>
    </div>
    <table>
      <thead>
        <tr>
          <th style="background:#1E3A8A;color:#FFFFFF;border:1px solid #1E3A8A;padding:7px 8px;text-align:left;">UKCIS Connected World Strand</th>
          ${ALL_KS2_YEARS.map((y) => `<th style="background:#1E3A8A;color:#FFFFFF;border:1px solid #1E3A8A;padding:7px 8px;text-align:left;">${y}</th>`).join('')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

// =============================================================================
// 2. PUPIL "REPORT A DIGITAL WORRY" CATEGORIES
// =============================================================================

export interface PupilWorryOption {
  id: string;
  label: string;
  helperText: string;
}

export const PUPIL_WORRY_OPTIONS: PupilWorryOption[] = [
  {
    id: 'upsetting-content',
    label: 'I saw something scary, confusing, or upsetting on a screen',
    helperText: 'A pop-up, picture, video, or website made me feel uncomfortable.',
  },
  {
    id: 'unkind-message',
    label: 'Someone was unkind or made me feel left out online',
    helperText: 'In a game, chat, or shared class space.',
  },
  {
    id: 'stranger-contact',
    label: 'Someone I do not know tried to talk to me or asked for private info',
    helperText: 'Like my name, school, photo, address, or password.',
  },
  {
    id: 'password-account',
    label: 'I think someone knows my login code or used my account',
    helperText: 'I need a teacher to help reset my code safely.',
  },
  {
    id: 'other-worry',
    label: 'I have another online safety worry I want to share with a teacher',
    helperText: 'Any question or worry — telling a trusted adult is always the right choice.',
  },
];

// =============================================================================
// 3. STAFF CPD, CONFIDENCE AUDIT & EDTECH/AI GOVERNANCE REGISTER
// =============================================================================

export const STAFF_CONFIDENCE_AREAS: Array<{
  id: StaffConfidenceArea;
  label: string;
  shortLabel: string;
}> = [
  { id: 'programming', label: 'Programming & Debugging (Scratch/Logo)', shortLabel: 'Programming' },
  { id: 'physical-computing', label: 'Physical Computing (micro:bit / Crumble)', shortLabel: 'Physical' },
  { id: 'online-safety', label: 'Online Safety & UKCIS / KCSIE', shortLabel: 'Online Safety' },
  { id: 'data-handling', label: 'Spreadsheets, Branching & Flat-File Data', shortLabel: 'Data' },
  { id: 'ai-literacy', label: 'KS2 AI Literacy & Responsible AI', shortLabel: 'AI Literacy' },
];

export const DEFAULT_EDTECH_REGISTER: EdTechGovernanceEntry[] = [
  {
    id: 'edtech-scratch',
    toolName: 'Scratch 3.0 (Offline / Classroom)',
    vendor: 'MIT Scratch Foundation',
    category: 'coding',
    status: 'approved',
    ageRating: 'KS2 (Ages 7–11)',
    dataProcessingNote: 'No personal pupil accounts required in offline/sandbox mode; projects saved locally.',
    gdprDpiaCompleted: true,
    aiUsesPupilData: false,
    nextReviewDate: '2026-09-01',
    approvedBy: 'Computing Subject Leader',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'edtech-microbit',
    toolName: 'BBC micro:bit MakeCode',
    vendor: 'Micro:bit Educational Foundation',
    category: 'hardware',
    status: 'approved',
    ageRating: 'KS2 (Ages 7–11)',
    dataProcessingNote: 'Browser-local HEX compilation; no pupil PII transmitted.',
    gdprDpiaCompleted: true,
    aiUsesPupilData: false,
    nextReviewDate: '2026-09-01',
    approvedBy: 'Computing Subject Leader',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'edtech-ai-sandbox',
    toolName: 'KS2 AI & ML Training Sandbox (On-Device)',
    vendor: 'Internal School Lab Sandbox',
    category: 'ai-tool',
    status: 'approved',
    ageRating: 'KS2 (Ages 7–11)',
    dataProcessingNote: '100% client-side deterministic classifier; zero external AI API calls or pupil data training.',
    gdprDpiaCompleted: true,
    aiUsesPupilData: false,
    nextReviewDate: '2026-09-01',
    approvedBy: 'DSL & Computing Lead',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
];

export function buildGovernancePackHtml(
  cpdLogs: StaffCpdRecord[],
  edtechList: EdTechGovernanceEntry[]
): string {
  const cpdEntries = cpdLogs.filter((r) => r.kind === 'cpd');
  const confidenceEntries = cpdLogs.filter((r) => r.kind === 'confidence');
  const totalHours = cpdEntries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0);

  const areaAverages = STAFF_CONFIDENCE_AREAS.map((area) => {
    const vals = confidenceEntries
      .map((c) => c.ratings?.[area.id])
      .filter((v): v is 1 | 2 | 3 | 4 | 5 => typeof v === 'number');
    const avg = vals.length > 0 ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '—';
    return `<td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;"><strong>${avg}</strong> / 5</td>`;
  }).join('');

  const cpdRows =
    cpdEntries.length === 0
      ? `<tr><td colspan="5" style="border:1px solid #cbd5e1;padding:8px;color:#64748b;">No CPD sessions logged yet.</td></tr>`
      : cpdEntries
          .map(
            (e) => `<tr>
              <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapePrintHtml(e.completedDate || '—')}</td>
              <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:700;">${escapePrintHtml(e.staffName)}</td>
              <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapePrintHtml(e.courseTitle || '')}</td>
              <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapePrintHtml(e.provider || '—')}</td>
              <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:right;">${Number(e.hours) || 0}h</td>
            </tr>`
          )
          .join('');

  const edtechRows = edtechList
    .map(
      (t) => `<tr>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:700;">${escapePrintHtml(t.toolName)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapePrintHtml(t.status.toUpperCase())}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${t.gdprDpiaCompleted ? 'Yes' : 'Pending'}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${t.aiUsesPupilData ? 'Caution: Review' : 'No Pupil PII'}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapePrintHtml(t.nextReviewDate)}</td>
      </tr>`
    )
    .join('');

  return `
    <div style="margin-bottom:14px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;font-size:12px;">
      <strong>Staff Confidence Responses:</strong> ${confidenceEntries.length} ·
      <strong>Logged Computing CPD Hours:</strong> ${totalHours.toFixed(1)}h across ${cpdEntries.length} sessions ·
      <strong>Approved EdTech/AI Tools:</strong> ${edtechList.filter((t) => t.status === 'approved').length}/${edtechList.length}
    </div>
    <h3 class="hs-section-title">1. Department Computing Confidence Audit (Mean 1–5)</h3>
    <table class="hs-table">
      <thead>
        <tr>${STAFF_CONFIDENCE_AREAS.map((a) => `<th>${escapePrintHtml(a.shortLabel)}</th>`).join('')}</tr>
      </thead>
      <tbody><tr>${areaAverages}</tr></tbody>
    </table>
    <h3 class="hs-section-title">2. Staff Computing CPD Training Log</h3>
    <table class="hs-table">
      <thead>
        <tr>
          <th>Date</th>
          <th>Staff Member</th>
          <th>Course / Workshop</th>
          <th>Provider</th>
          <th style="text-align:right;">Hours</th>
        </tr>
      </thead>
      <tbody>${cpdRows}</tbody>
    </table>
    <h3 class="hs-section-title">3. Approved EdTech &amp; AI Governance Register (GDPR / DPIA)</h3>
    <table class="hs-table">
      <thead>
        <tr>
          <th>Tool / Platform</th>
          <th>Status</th>
          <th>DPIA</th>
          <th>Pupil Data</th>
          <th>Next Review</th>
        </tr>
      </thead>
      <tbody>${edtechRows}</tbody>
    </table>
  `;
}

// =============================================================================
// 4. INTERACTIVE KS2 AI & MACHINE LEARNING TRAINING SANDBOX
// =============================================================================

export interface AiTrainingExample {
  id: string;
  text: string;
  labelId: string;
}

export interface AiMissionLabel {
  id: string;
  name: string;
  colourHex: string;
  starterExamples: string[];
}

export interface Ks2AiMission {
  id: string;
  title: string;
  yearTag: string;
  scenario: string;
  biasHint: string;
  labels: AiMissionLabel[];
  testCases: Array<{ prompt: string; expectedLabelId: string }>;
}

export const KS2_AI_MISSIONS: Ks2AiMission[] = [
  {
    id: 'recycling-sorter',
    title: 'Eco-Lab Recycling Sorter AI',
    yearTag: 'Years 3–6',
    scenario: 'Teach an AI robot to sort classroom items into Paper, Plastic, or Compost using labelled training examples.',
    biasHint: 'Try giving Paper 5 examples and Compost only 1 example — watch how unbalanced training data makes the AI biased!',
    labels: [
      {
        id: 'paper',
        name: 'Paper & Card',
        colourHex: '#2563EB',
        starterExamples: ['cardboard cereal box', 'used worksheet paper', 'old newspaper page'],
      },
      {
        id: 'plastic',
        name: 'Plastic',
        colourHex: '#D97706',
        starterExamples: ['clear water bottle', 'plastic yoghurt pot', 'reusable lunch lid'],
      },
      {
        id: 'compost',
        name: 'Compost',
        colourHex: '#059669',
        starterExamples: ['apple core', 'banana peel', 'orange skin'],
      },
    ],
    testCases: [
      { prompt: 'folded newspaper sheet', expectedLabelId: 'paper' },
      { prompt: 'empty plastic bottle', expectedLabelId: 'plastic' },
      { prompt: 'ripe banana skin', expectedLabelId: 'compost' },
    ],
  },
  {
    id: 'kindness-helper',
    title: 'Online Kindness & Safety Filter AI',
    yearTag: 'Years 4–6',
    scenario: 'Train a classroom helper AI to recognise Kind Comments versus Messages That Need a Trusted Adult.',
    biasHint: 'Notice how AI only knows patterns from the words you teach it — it cannot replace real human judgement!',
    labels: [
      {
        id: 'kind',
        name: 'Kind & Helpful',
        colourHex: '#059669',
        starterExamples: ['great coding bug fix', 'I love your Scratch animation', 'well done team helpful'],
      },
      {
        id: 'trusted-adult',
        name: 'Tell a Trusted Adult',
        colourHex: '#DC2626',
        starterExamples: ['send me your secret password', 'mean unkind message go away', 'tell me your home address'],
      },
    ],
    testCases: [
      { prompt: 'great animation well done', expectedLabelId: 'kind' },
      { prompt: 'give me your secret password', expectedLabelId: 'trusted-adult' },
    ],
  },
  {
    id: 'playground-weather',
    title: 'Smart Playground Weather AI',
    yearTag: 'Years 3–5',
    scenario: 'Train a school sensor AI to decide whether break time should be Outdoor Play or Indoor Hall.',
    biasHint: 'What happens if you forget to train the AI about sandstorms or extreme heat?',
    labels: [
      {
        id: 'outdoor',
        name: 'Outdoor Play',
        colourHex: '#0284C7',
        starterExamples: ['mild breeze sunny sky', 'cool morning light clouds', 'pleasant warm playground'],
      },
      {
        id: 'indoor',
        name: 'Indoor Hall',
        colourHex: '#7C3AED',
        starterExamples: ['heavy rain lightning storm', 'extreme heat high dust sandstorm', 'very hot wet slippery'],
      },
    ],
    testCases: [
      { prompt: 'sunny cool breeze morning', expectedLabelId: 'outdoor' },
      { prompt: 'heavy dust storm and extreme heat', expectedLabelId: 'indoor' },
    ],
  },
];

function tokeniseAiText(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export interface AiPredictionResult {
  predictedLabelId: string;
  scores: Array<{
    labelId: string;
    confidencePct: number;
    matchedTokens: string[];
  }>;
  biasWarning: string | null;
}

export function detectTrainingBias(
  labels: Array<{ id: string; name: string }>,
  examples: AiTrainingExample[]
): string | null {
  if (labels.length === 0) return null;
  const counts = labels.map((l) => ({
    label: l,
    count: examples.filter((e) => e.labelId === l.id && e.text.trim().length > 0).length,
  }));
  const empty = counts.find((c) => c.count === 0);
  if (empty) {
    return `Data Bias Alert: "${empty.label.name}" has 0 training examples, so the AI can never learn it fairly!`;
  }
  const max = Math.max(...counts.map((c) => c.count));
  const min = Math.min(...counts.map((c) => c.count));
  if (max >= min * 2 && max - min >= 2) {
    const heaviest = counts.find((c) => c.count === max)?.label.name ?? '';
    const lightest = counts.find((c) => c.count === min)?.label.name ?? '';
    return `Data Bias Detected: "${heaviest}" has ${max} examples while "${lightest}" only has ${min}. Unbalanced datasets make AI guess the bigger group too often!`;
  }
  return null;
}

export function trainAndClassifyKs2Ai(
  labels: Array<{ id: string; name: string }>,
  examples: AiTrainingExample[],
  queryText: string
): AiPredictionResult {
  const queryTokens = tokeniseAiText(queryText);
  const rawScores = labels.map((label) => {
    const labelExamples = examples.filter((e) => e.labelId === label.id);
    const vocabCounts = new Map<string, number>();
    for (const ex of labelExamples) {
      for (const tok of tokeniseAiText(ex.text)) {
        vocabCounts.set(tok, (vocabCounts.get(tok) ?? 0) + 1);
      }
    }
    const matchedTokens: string[] = [];
    let score = 0.25 + labelExamples.length * 0.12; // Small prior reflects dataset imbalance!
    for (const qTok of queryTokens) {
      let tokenMatch = vocabCounts.get(qTok) ?? 0;
      if (tokenMatch === 0 && qTok.length >= 4) {
        for (const [vTok, freq] of vocabCounts.entries()) {
          if (vTok.startsWith(qTok.slice(0, 4)) || qTok.startsWith(vTok.slice(0, 4))) {
            tokenMatch += freq * 0.7;
          }
        }
      }
      if (tokenMatch > 0) {
        score += 2.2 * Math.min(tokenMatch, 3);
        if (!matchedTokens.includes(qTok)) matchedTokens.push(qTok);
      }
    }
    return { labelId: label.id, score, matchedTokens };
  });

  const totalScore = rawScores.reduce((sum, s) => sum + s.score, 0) || 1;
  const normalised = rawScores
    .map((s) => ({
      labelId: s.labelId,
      confidencePct: Math.round((s.score / totalScore) * 100),
      matchedTokens: s.matchedTokens,
    }))
    .sort((a, b) => b.confidencePct - a.confidencePct);

  return {
    predictedLabelId: normalised[0]?.labelId ?? labels[0]?.id ?? '',
    scores: normalised,
    biasWarning: detectTrainingBias(labels, examples),
  };
}

// =============================================================================
// 5. BEBRAS COMPUTATIONAL THINKING BANK & BAREFOOT UNPLUGGED CARDS
// =============================================================================

export type CtPillarId = 'decomposition' | 'pattern' | 'abstraction' | 'algorithms';

export interface BebrasPuzzle {
  id: string;
  pillar: CtPillarId;
  tier: 'Year 3–4' | 'Year 5–6';
  title: string;
  story: string;
  visualClue: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const BEBRAS_PUZZLES: BebrasPuzzle[] = [
  {
    id: 'beb-dec-1',
    pillar: 'decomposition',
    tier: 'Year 3–4',
    title: 'Beaver Dam Delivery',
    story: 'Bina the Beaver needs to build a wooden bridge with 3 logs, 6 ropes, and 2 signs. Splitting the job among 3 helpers so each does one clear part is an example of:',
    visualClue: '[Bridge Project] -> (Logs Team) + (Ropes Team) + (Signs Team)',
    options: ['Hardware Debugging', 'Decomposition', 'Binary Overflow', 'File Encryption'],
    correctIndex: 1,
    explanation: 'Decomposition breaks one big task into smaller, manageable sub-tasks that are easier to solve.',
  },
  {
    id: 'beb-dec-2',
    pillar: 'decomposition',
    tier: 'Year 5–6',
    title: 'School Podcast Studio',
    story: 'Year 5 is planning a 3-minute computing podcast. Which breakdown best decomposes the project into independent stages?',
    visualClue: 'Goal: Publish Friday KS2 Computing Podcast',
    options: [
      'Buy 20 microphones and press record without a script',
      'Spend three hours redrawing only the podcast cover logo',
      'Script -> Record -> Edit audio -> Export MP3',
      'Repeat the exact same welcome sentence fifty times',
    ],
    correctIndex: 2,
    explanation: 'Breaking the podcast into Script, Recording, Editing, and Export separates clear steps that can be tested one by one.',
  },
  {
    id: 'beb-dec-3',
    pillar: 'decomposition',
    tier: 'Year 5–6',
    title: 'Scratch Maze Game Modules',
    story: 'Sam wants to build a Maze Game in Scratch with movement, wall collision, a timer, and a score. Why should he code and test arrow-key movement first?',
    visualClue: 'Modules: [Move] [Walls] [Timer] [Score]',
    options: [
      'Scratch projects only allow one sprite on stage at once',
      'Countdown timers stop running once arrow keys are pressed',
      'Score variables automatically erase themselves every ten seconds',
      'Testing one module at a time makes bugs easier to spot',
    ],
    correctIndex: 3,
    explanation: 'Building and testing one decomposed component at a time prevents tangled bugs.',
  },
  {
    id: 'beb-pat-1',
    pillar: 'pattern',
    tier: 'Year 3–4',
    title: 'Tile Mosaic Sequence',
    story: 'A floor robot lays patterned tiles: Red, Blue, Blue, Red, Blue, Blue, Red, __, __. Which two tiles come next?',
    visualClue: '[R] [B] [B] | [R] [B] [B] | [R] [?] [?]',
    options: ['Blue, Blue', 'Red, Red', 'Blue, Red', 'Green, Blue'],
    correctIndex: 0,
    explanation: 'The repeating unit is (Red, Blue, Blue). After Red, the next two tiles are Blue, Blue.',
  },
  {
    id: 'beb-pat-2',
    pillar: 'pattern',
    tier: 'Year 3–4',
    title: 'Repeat Loop Shortcut',
    story: 'To draw a regular hexagon (6 equal sides), a turtle repeats: Forward 50, Turn Right 60°. How many times must the loop repeat?',
    visualClue: '6 equal sides · 360° total turn ÷ 60° = ?',
    options: ['4 times', '8 times', '6 times', '36 times'],
    correctIndex: 2,
    explanation: 'A hexagon has 6 sides and 6 × 60° = 360°, so repeating the pattern 6 times closes the shape cleanly.',
  },
  {
    id: 'beb-pat-3',
    pillar: 'pattern',
    tier: 'Year 5–6',
    title: 'Run-Length Pixel Code',
    story: 'A scanner compresses black (B) and white (W) pixels: "3W 2B 1W" means WWWBBW. What does "2B 4W 1B" draw?',
    visualClue: '3W 2B 1W  =>  W W W B B W',
    options: ['BWWWWBB', 'BBWWWWB', 'WWBBBBW', 'BBWWBWW'],
    correctIndex: 1,
    explanation: '2B = BB, 4W = WWWW, and 1B = B, giving BBWWWWB. This is how real image compression spots patterns!',
  },
  {
    id: 'beb-abs-1',
    pillar: 'abstraction',
    tier: 'Year 3–4',
    title: 'Metro Map Designer',
    story: 'A Doha Metro map shows station names and coloured lines, but hides every tree, car, and shop above ground. Why?',
    visualClue: 'Real City (millions of details) ---> Metro Map (stations + lines only)',
    options: [
      'Map printers ran out of green and grey ink during printing',
      'Metro trains only run when all street shops are closed',
      'Transit maps are forbidden from showing more than two colours',
      'Hiding extra clutter makes routes clear to read',
    ],
    correctIndex: 3,
    explanation: 'Abstraction keeps only the essential information needed to solve the problem.',
  },
  {
    id: 'beb-abs-2',
    pillar: 'abstraction',
    tier: 'Year 5–6',
    title: 'Weather App Model',
    story: 'You are designing a school rain-alert app. Which detail should you REMOVE using abstraction?',
    visualClue: 'Needed for rain alert: Rainfall %, Wind Speed, Time of Day',
    options: [
      'Hourly rainfall chance percentage',
      'The bus driver’s favourite colour',
      'Outdoor temperature in degrees °C',
      'Scheduled time of outdoor playtime',
    ],
    correctIndex: 1,
    explanation: 'The bus driver’s favourite colour does not affect rainfall, so abstraction leaves it out of the model.',
  },
  {
    id: 'beb-abs-3',
    pillar: 'abstraction',
    tier: 'Year 5–6',
    title: 'Library Book Record',
    story: 'A school library database stores 5 fields for each book. Which set is the strongest abstraction for lending books?',
    visualClue: 'Task: Track who borrowed a book and when it is due back',
    options: [
      'Cover colour, comma count, paper weight, ink scent, page 12 word',
      'A high-resolution scanned photograph of every printed page inside',
      'Book ID, Title, Author, Borrower, Due Date',
      'Only the first capital letter of the book title and shelf colour',
    ],
    correctIndex: 2,
    explanation: 'Book ID, Title, Author, Borrower, and Due Date capture exactly what a library needs without clutter.',
  },
  {
    id: 'beb-alg-1',
    pillar: 'algorithms',
    tier: 'Year 3–4',
    title: 'Robot Treasure Grid',
    story: 'A robot starts at A1 facing East (Right). It runs: Forward 2, Turn Right, Forward 1. Where does it land on a grid where East increases letters (A->B->C) and South increases numbers (1->2->3)?',
    visualClue: 'Start: A1 facing East -> Forward 2 (C1) -> Turn Right (South) -> Forward 1 (?)',
    options: ['B2', 'A3', 'C3', 'C2'],
    correctIndex: 3,
    explanation: 'Forward 2 East moves A1 -> B1 -> C1. Turning right faces South, and Forward 1 lands on C2!',
  },
  {
    id: 'beb-alg-2',
    pillar: 'algorithms',
    tier: 'Year 5–6',
    title: 'Selection Fork (IF / ELSE)',
    story: 'A smart greenhouse runs: IF soil_moisture < 30 THEN turn_water_ON ELSE turn_water_OFF. If soil_moisture is 30, what happens?',
    visualClue: 'Condition check: Is 30 < 30 ?',
    options: [
      'Water stays OFF (30 is not < 30)',
      'Water turns ON immediately at full flow',
      'Both ON and OFF branches run together',
      'The moisture sensor deletes the variable',
    ],
    correctIndex: 0,
    explanation: 'Because 30 < 30 is FALSE, the algorithm takes the ELSE branch and keeps the water OFF.',
  },
  {
    id: 'beb-alg-3',
    pillar: 'algorithms',
    tier: 'Year 5–6',
    title: 'Fastest Dictionary Search',
    story: 'You need to find "Octopus" in an alphabetically sorted list of 100 animals. What is the fastest algorithm?',
    visualClue: 'Sorted list: [Ant ... Monkey ... Octopus ... Zebra]',
    options: [
      'Start at animal #1 and check every single name in order',
      'Check the middle and halve the list (Binary Search)',
      'Pick completely random animals until you find a match',
      'Shuffle the whole alphabetical list so it is unsorted',
    ],
    correctIndex: 1,
    explanation: 'Binary Search halves the search space on every check — finding any word in 100 items in at most 7 steps!',
  },
];

export interface BarefootUnpluggedCard {
  id: string;
  title: string;
  yearGroup: string;
  pillar: string;
  duration: string;
  materials: string;
  steps: string[];
}

export const BAREFOOT_UNPLUGGED_CARDS: BarefootUnpluggedCard[] = [
  {
    id: 'unp-1',
    title: 'Human Robot Jam Sandwich',
    yearGroup: 'Year 3',
    pillar: 'Algorithms & Debugging',
    duration: '15 min',
    materials: 'Paper plates, cardboard bread/jam tokens, mini-whiteboards',
    steps: [
      'Pairs write exact numbered steps to make a sandwich.',
      'Partner acts as a literal robot — doing ONLY what is written.',
      'Spot bugs ("put jam on bread" without opening the jar!) and refine the algorithm.',
    ],
  },
  {
    id: 'unp-2',
    title: 'Binary Bracelet Name Tag',
    yearGroup: 'Year 4–5',
    pillar: 'Data Representation',
    duration: '20 min',
    materials: '2 colours of beads or squared grid strips (0 = white, 1 = blue)',
    steps: [
      'Convert your first initial into a 5-bit binary pattern (A=00001, B=00010...).',
      'Thread or shade the pattern onto a paper wrist strip.',
      'Swap with a partner and decode each other’s binary initial!',
    ],
  },
  {
    id: 'unp-3',
    title: 'Human Packet Switching',
    yearGroup: 'Year 4–6',
    pillar: 'Computer Networks',
    duration: '15 min',
    materials: '4 sticky notes per group numbered 1/4 to 4/4',
    steps: [
      'Write a 4-word message across 4 numbered packets with sender & receiver desks.',
      'Pass packets along different classroom table "routers" to avoid a blocked aisle.',
      'Receiver reassembles packets in order — just like TCP/IP on the Internet!',
    ],
  },
  {
    id: 'unp-4',
    title: 'Run-Length Pixel Art Fax',
    yearGroup: 'Year 3–5',
    pillar: 'Pattern Recognition',
    duration: '15 min',
    materials: '8×8 squared paper & coloured pencil',
    steps: [
      'Shade a simple heart or smiley icon on an 8×8 grid.',
      'Write each row as a number code (e.g., "2W 4B 2W").',
      'Read only the codes aloud to a partner to reconstruct your hidden picture!',
    ],
  },
  {
    id: 'unp-5',
    title: 'Playground Sorting Network',
    yearGroup: 'Year 5–6',
    pillar: 'Algorithms',
    duration: '20 min',
    materials: 'Number cards 1–20 and chalk/masking tape arrows',
    steps: [
      '4 pupils each hold a secret number card and stand at entry spots.',
      'At each paired box, compare numbers: smaller goes Left, larger goes Right.',
      'Reach the finish line in perfect ascending order without a central leader!',
    ],
  },
  {
    id: 'unp-6',
    title: 'Caesar Cipher Secret Wheel',
    yearGroup: 'Year 5–6',
    pillar: 'Cybersecurity & Encryption',
    duration: '15 min',
    materials: 'Alphabet strip A–Z',
    steps: [
      'Agree a shift key (e.g. +3 so A becomes D).',
      'Encrypt a 2-word computing keyword for your partner.',
      'Discuss why strong encryption protects passwords across school networks.',
    ],
  },
  {
    id: 'unp-7',
    title: 'Branching Tree Animal Detective',
    yearGroup: 'Year 3–4',
    pillar: 'Data & Branching',
    duration: '15 min',
    materials: '6 animal picture cards & Yes/No question slips',
    steps: [
      'Write Yes/No questions that split the animals roughly in half each time.',
      'Arrange cards into a branching tree on the desk.',
      'Test if a classmate can guess your secret animal in 3 questions or fewer.',
    ],
  },
  {
    id: 'unp-8',
    title: '20-Second Abstraction Sketch',
    yearGroup: 'Year 3–6',
    pillar: 'Abstraction',
    duration: '10 min',
    materials: 'Mini-whiteboards & pens',
    steps: [
      'Draw an everyday object (bicycle, cat, house) in 20 seconds using only 5 lines.',
      'Classmates guess the object — discuss which key features stayed and which clutter was removed.',
      'Link directly to how computer games simplify 3D characters and maps.',
    ],
  },
];

export function buildUnpluggedCardsPrintHtml(): string {
  const cardsHtml = BAREFOOT_UNPLUGGED_CARDS.map(
    (card) => `
      <div style="border:1.5px solid #cbd5e1;border-radius:10px;padding:10px 12px;break-inside:avoid;page-break-inside:avoid;background:#ffffff;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <span style="font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:700;color:#2554D4;text-transform:uppercase;">${escapePrintHtml(card.pillar)}</span>
          <span style="font-size:10px;font-weight:700;color:#475569;">${escapePrintHtml(card.yearGroup)} · ${escapePrintHtml(card.duration)}</span>
        </div>
        <h3 style="margin:0 0 4px;font-size:13px;font-weight:800;color:#0f172a;">${escapePrintHtml(card.title)}</h3>
        <p style="margin:0 0 6px;font-size:11px;color:#475569;"><strong>Materials:</strong> ${escapePrintHtml(card.materials)}</p>
        <ol style="margin:0;padding-left:16px;font-size:11px;color:#1e293b;">
          ${card.steps.map((s) => `<li style="margin-bottom:3px;">${escapePrintHtml(s)}</li>`).join('')}
        </ol>
      </div>
    `
  ).join('');

  return `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">${cardsHtml}</div>`;
}

// =============================================================================
// 6. SAFE KS2 SPREADSHEET FORMULA ENGINE (ZERO eval / ZERO Function) & DATABASES
// =============================================================================

export interface SpreadsheetPreset {
  id: string;
  title: string;
  yearTag: string;
  challengePrompt: string;
  targetCell: string;
  expectedFormulaPrefix: string;
  columns: string[]; // e.g. ['A', 'B', 'C', 'D']
  rows: number;
  cells: Record<string, string>; // key: 'A1'
  chartLabelCol: string;
  chartValueCol: string;
  chartRowStart: number;
  chartRowEnd: number;
}

export const KS2_SPREADSHEET_PRESETS: SpreadsheetPreset[] = [
  {
    id: 'tuck-shop',
    title: 'Class Charity Tuck Shop Budget',
    yearTag: 'Year 6 · Data Modelling',
    challengePrompt: 'Click cell D6 and type =SUM(D2:D5) to calculate total charity money raised, then try changing a Quantity in column B!',
    targetCell: 'D6',
    expectedFormulaPrefix: '=SUM',
    columns: ['A', 'B', 'C', 'D'],
    rows: 7,
    cells: {
      A1: 'Item',
      B1: 'Qty Sold',
      C1: 'Price (QAR)',
      D1: 'Total (QAR)',
      A2: 'Apple Packs',
      B2: '14',
      C2: '3',
      D2: '=B2*C2',
      A3: 'Water Bottles',
      B3: '20',
      C3: '2',
      D3: '=B3*C3',
      A4: 'Dates Box',
      B4: '10',
      C4: '5',
      D4: '=B4*C4',
      A5: 'Popcorn Cups',
      B5: '16',
      C5: '4',
      D5: '=B5*C5',
      A6: 'Grand Total',
      B6: '=SUM(B2:B5)',
      C6: '',
      D6: '=SUM(D2:D5)',
      A7: 'Average Line',
      B7: '',
      C7: '',
      D7: '=AVERAGE(D2:D5)',
    },
    chartLabelCol: 'A',
    chartValueCol: 'D',
    chartRowStart: 2,
    chartRowEnd: 5,
  },
  {
    id: 'eco-recycling',
    title: 'Eco-Club Weekly Recycling Tally',
    yearTag: 'Year 4–5 · Charts & Sums',
    challengePrompt: 'Edit cell B6 or test =MAX(B2:B5) in cell C6 to find which house recycled the most bottles!',
    targetCell: 'B6',
    expectedFormulaPrefix: '=SUM',
    columns: ['A', 'B', 'C', 'D'],
    rows: 6,
    cells: {
      A1: 'School House',
      B1: 'Bottles',
      C1: 'Paper (kg)',
      D1: 'Eco Score',
      A2: 'Bell',
      B2: '45',
      C2: '12',
      D2: '=B2+C2*2',
      A3: 'Wright',
      B3: '52',
      C3: '15',
      D3: '=B3+C3*2',
      A4: 'Edison',
      B4: '38',
      C4: '18',
      D4: '=B4+C4*2',
      A5: 'Curie',
      B5: '60',
      C5: '14',
      D5: '=B5+C5*2',
      A6: 'Whole School',
      B6: '=SUM(B2:B5)',
      C6: '=MAX(B2:B5)',
      D6: '=SUM(D2:D5)',
    },
    chartLabelCol: 'A',
    chartValueCol: 'D',
    chartRowStart: 2,
    chartRowEnd: 5,
  },
  {
    id: 'plant-growth',
    title: 'Science Sunlight & Plant Growth (cm)',
    yearTag: 'Year 5 · Cross-Curricular Science',
    challengePrompt: 'Compare Week 4 heights with =AVERAGE(D2:D5) and =MIN(D2:D5) to spot which plant grew slowest.',
    targetCell: 'D6',
    expectedFormulaPrefix: '=AVERAGE',
    columns: ['A', 'B', 'C', 'D'],
    rows: 6,
    cells: {
      A1: 'Plant Pot',
      B1: 'Week 1 (cm)',
      C1: 'Week 4 (cm)',
      D1: 'Growth (cm)',
      A2: 'Full Sun',
      B2: '4',
      C2: '19',
      D2: '=C2-B2',
      A3: 'Window Sill',
      B3: '4',
      C3: '16',
      D3: '=C3-B3',
      A4: 'Shade Corner',
      B4: '4',
      C4: '10',
      D4: '=C4-B4',
      A5: 'Dark Cupboard',
      B5: '4',
      C5: '6',
      D5: '=C5-B5',
      A6: 'Mean Growth',
      B6: '',
      C6: '=MAX(C2:C5)',
      D6: '=AVERAGE(D2:D5)',
    },
    chartLabelCol: 'A',
    chartValueCol: 'D',
    chartRowStart: 2,
    chartRowEnd: 5,
  },
  {
    id: 'school-trip-budget',
    title: 'Year 6 Doha Museum Trip Budget (QAR)',
    yearTag: 'Year 6 · What-If Modelling',
    challengePrompt: 'Change the number of pupils in column B and watch =B2*C2, =SUM(D2:D5), and =MIN(D2:D5) recalculate automatically!',
    targetCell: 'D6',
    expectedFormulaPrefix: '=SUM',
    columns: ['A', 'B', 'C', 'D'],
    rows: 7,
    cells: {
      A1: 'Trip Cost Item',
      B1: 'Units',
      C1: 'Unit Cost (QAR)',
      D1: 'Subtotal (QAR)',
      A2: 'School Coach Hire',
      B2: '2',
      C2: '450',
      D2: '=B2*C2',
      A3: 'Museum Workshop',
      B3: '26',
      C3: '25',
      D3: '=B3*C3',
      A4: 'Lunch Packs',
      B4: '26',
      C4: '18',
      D4: '=B4*C4',
      A5: 'Sketchbooks',
      B5: '26',
      C5: '8',
      D5: '=B5*C5',
      A6: 'Total Trip Budget',
      B6: '',
      C6: '=MIN(D2:D5)',
      D6: '=SUM(D2:D5)',
      A7: 'Average Line Cost',
      B7: '',
      C7: '=MAX(D2:D5)',
      D7: '=AVERAGE(D2:D5)',
    },
    chartLabelCol: 'A',
    chartValueCol: 'D',
    chartRowStart: 2,
    chartRowEnd: 5,
  },
];

function expandCellRange(startRef: string, endRef: string): string[] {
  const m1 = /^([A-Z])(\d+)$/.exec(startRef.toUpperCase());
  const m2 = /^([A-Z])(\d+)$/.exec(endRef.toUpperCase());
  if (!m1 || !m2) return [];
  const c1 = m1[1].charCodeAt(0);
  const c2 = m2[1].charCodeAt(0);
  const r1 = parseInt(m1[2], 10);
  const r2 = parseInt(m2[2], 10);
  const refs: string[] = [];
  for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c += 1) {
    for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r += 1) {
      refs.push(`${String.fromCharCode(c)}${r}`);
    }
  }
  return refs;
}

/**
 * Strictly deterministic arithmetic expression evaluator (Shunting-Yard / recursive parser).
 * NEVER uses eval, new Function, or dynamic code execution.
 */
function evaluateSafeArithmetic(expr: string): number {
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i];
        i += 1;
      }
      tokens.push(num);
      continue;
    }
    throw new Error('INVALID_TOKEN');
  }

  let pos = 0;
  function parseExpression(): number {
    let left = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('DIV_ZERO');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }
  function parseFactor(): number {
    if (tokens[pos] === '-') {
      pos += 1;
      return -parseFactor();
    }
    if (tokens[pos] === '+') {
      pos += 1;
      return parseFactor();
    }
    if (tokens[pos] === '(') {
      pos += 1;
      const val = parseExpression();
      if (tokens[pos] !== ')') throw new Error('UNMATCHED_PAREN');
      pos += 1;
      return val;
    }
    const raw = tokens[pos++];
    if (raw === undefined) throw new Error('UNEXPECTED_END');
    const num = Number(raw);
    if (!Number.isFinite(num)) throw new Error('NAN');
    return num;
  }

  const result = parseExpression();
  if (pos !== tokens.length) throw new Error('TRAILING_TOKENS');
  return result;
}

export function evaluateSpreadsheetCell(
  cellRef: string,
  cells: Record<string, string>,
  visited: Set<string> = new Set()
): { display: string; numeric: number | null; error?: string } {
  const key = cellRef.toUpperCase();
  const raw = (cells[key] ?? '').trim();
  if (!raw) return { display: '', numeric: null };
  if (!raw.startsWith('=')) {
    const asNum = Number(raw);
    if (raw !== '' && Number.isFinite(asNum)) {
      return { display: String(asNum), numeric: asNum };
    }
    return { display: raw, numeric: null };
  }
  if (visited.has(key)) {
    return { display: '#CYCLE!', numeric: null, error: 'Circular formula reference' };
  }
  const nextVisited = new Set(visited);
  nextVisited.add(key);

  try {
    let expr = raw.slice(1).trim().toUpperCase();

    // Resolve aggregate functions: SUM, AVERAGE, MIN, MAX, COUNT
    expr = expr.replace(
      /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\s*\(([^()]+)\)/g,
      (_match, fnName: string, argsStr: string) => {
        const parts = argsStr
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
        const values: number[] = [];
        for (const part of parts) {
          if (part.includes(':')) {
            const [s, e] = part.split(':');
            for (const ref of expandCellRange(s, e)) {
              const res = evaluateSpreadsheetCell(ref, cells, nextVisited);
              if (res.error) throw new Error(res.error);
              if (res.numeric !== null) values.push(res.numeric);
            }
          } else if (/^[A-Z]\d+$/.test(part)) {
            const res = evaluateSpreadsheetCell(part, cells, nextVisited);
            if (res.error) throw new Error(res.error);
            if (res.numeric !== null) values.push(res.numeric);
          } else {
            const n = Number(part);
            if (Number.isFinite(n)) values.push(n);
          }
        }
        if (fnName === 'COUNT') return String(values.length);
        if (values.length === 0) return '0';
        if (fnName === 'SUM') return String(values.reduce((a, b) => a + b, 0));
        if (fnName === 'AVERAGE' || fnName === 'AVG') {
          return String(values.reduce((a, b) => a + b, 0) / values.length);
        }
        if (fnName === 'MIN') return String(Math.min(...values));
        if (fnName === 'MAX') return String(Math.max(...values));
        return '0';
      }
    );

    // Replace remaining cell references (A1..Z99)
    expr = expr.replace(/\b([A-Z]\d+)\b/g, (_m, ref: string) => {
      const res = evaluateSpreadsheetCell(ref, cells, nextVisited);
      if (res.error) throw new Error(res.display === '#CYCLE!' ? 'CYCLE' : res.error);
      return String(res.numeric ?? 0);
    });

    const value = evaluateSafeArithmetic(expr);
    const rounded = Math.round(value * 100) / 100;
    return { display: String(rounded), numeric: rounded };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ERROR';
    if (msg === 'CYCLE') return { display: '#CYCLE!', numeric: null, error: 'Circular formula reference' };
    if (msg === 'DIV_ZERO') return { display: '#DIV/0!', numeric: null, error: 'Cannot divide by 0' };
    return { display: '#ERROR!', numeric: null, error: 'Check your formula syntax (e.g. =SUM(B2:B5))' };
  }
}

export interface FlatFileDataset {
  id: string;
  title: string;
  yearTag: string;
  questPrompt: string;
  questAnswerName: string;
  fields: Array<{ key: string; label: string; type: 'text' | 'number' | 'category' }>;
  records: Array<Record<string, string | number>>;
}

export const KS2_FLAT_FILE_DATASETS: FlatFileDataset[] = [
  {
    id: 'solar-system',
    title: 'Solar System Planets Database',
    yearTag: 'Year 5 · Flat-File Databases',
    questPrompt: 'Detective Quest: Filter Type = "Gas Giant" and sort by Moons (High to Low). Which planet has the most moons?',
    questAnswerName: 'Saturn',
    fields: [
      { key: 'name', label: 'Planet', type: 'text' },
      { key: 'type', label: 'Type', type: 'category' },
      { key: 'moons', label: 'Moons', type: 'number' },
      { key: 'diameterKm', label: 'Diameter (km)', type: 'number' },
      { key: 'rings', label: 'Has Rings', type: 'category' },
    ],
    records: [
      { name: 'Mercury', type: 'Rocky', moons: 0, diameterKm: 4879, rings: 'No' },
      { name: 'Venus', type: 'Rocky', moons: 0, diameterKm: 12104, rings: 'No' },
      { name: 'Earth', type: 'Rocky', moons: 1, diameterKm: 12742, rings: 'No' },
      { name: 'Mars', type: 'Rocky', moons: 2, diameterKm: 6779, rings: 'No' },
      { name: 'Jupiter', type: 'Gas Giant', moons: 95, diameterKm: 139820, rings: 'Yes' },
      { name: 'Saturn', type: 'Gas Giant', moons: 146, diameterKm: 116460, rings: 'Yes' },
      { name: 'Uranus', type: 'Ice Giant', moons: 28, diameterKm: 50724, rings: 'Yes' },
      { name: 'Neptune', type: 'Ice Giant', moons: 16, diameterKm: 49244, rings: 'Yes' },
    ],
  },
  {
    id: 'desert-wildlife',
    title: 'Arabian & UK Wildlife Database',
    yearTag: 'Year 5 · Query & Sort',
    questPrompt: 'Detective Quest: Filter Habitat = "Desert" and sort by Top Speed (High to Low). Which desert animal is fastest?',
    questAnswerName: 'Peregrine Falcon',
    fields: [
      { key: 'name', label: 'Animal', type: 'text' },
      { key: 'habitat', label: 'Habitat', type: 'category' },
      { key: 'speedKmh', label: 'Top Speed (km/h)', type: 'number' },
      { key: 'diet', label: 'Diet', type: 'category' },
    ],
    records: [
      { name: 'Arabian Oryx', habitat: 'Desert', speedKmh: 60, diet: 'Herbivore' },
      { name: 'Peregrine Falcon', habitat: 'Desert', speedKmh: 320, diet: 'Carnivore' },
      { name: 'Sand Cat', habitat: 'Desert', speedKmh: 40, diet: 'Carnivore' },
      { name: 'Red Fox', habitat: 'Woodland', speedKmh: 50, diet: 'Omnivore' },
      { name: 'Barn Owl', habitat: 'Woodland', speedKmh: 32, diet: 'Carnivore' },
      { name: 'Green Sea Turtle', habitat: 'Ocean', speedKmh: 35, diet: 'Herbivore' },
      { name: 'Dugong', habitat: 'Ocean', speedKmh: 22, diet: 'Herbivore' },
    ],
  },
  {
    id: 'qatar-world-landmarks',
    title: 'Qatar & World Landmarks Database',
    yearTag: 'Year 5 · Geography & Filtering',
    questPrompt: 'Detective Quest: Filter Country = "Qatar" and sort by Height (High to Low). Which Qatar landmark is tallest?',
    questAnswerName: 'Lusail Plaza Tower',
    fields: [
      { key: 'name', label: 'Landmark', type: 'text' },
      { key: 'country', label: 'Country', type: 'category' },
      { key: 'heightM', label: 'Height (m)', type: 'number' },
      { key: 'openedYear', label: 'Opened', type: 'number' },
      { key: 'category', label: 'Type', type: 'category' },
    ],
    records: [
      { name: 'Aspire Tower', country: 'Qatar', heightM: 300, openedYear: 2007, category: 'Tower' },
      { name: 'Lusail Plaza Tower', country: 'Qatar', heightM: 301, openedYear: 2023, category: 'Tower' },
      { name: 'Museum of Islamic Art', country: 'Qatar', heightM: 45, openedYear: 2008, category: 'Museum' },
      { name: 'Al Bayt Stadium', country: 'Qatar', heightM: 43, openedYear: 2021, category: 'Stadium' },
      { name: 'The Shard', country: 'UK', heightM: 310, openedYear: 2012, category: 'Tower' },
      { name: 'Big Ben (Elizabeth Tower)', country: 'UK', heightM: 96, openedYear: 1859, category: 'Tower' },
      { name: 'Eiffel Tower', country: 'France', heightM: 330, openedYear: 1889, category: 'Tower' },
    ],
  },
  {
    id: 'healthy-canteen',
    title: 'NIS Healthy Canteen Nutrition Database',
    yearTag: 'Year 5–6 · Multi-Field Queries',
    questPrompt: 'Detective Quest: Filter Category = "Snack" and sort by Sugar (Low to High). Which snack has the lowest sugar?',
    questAnswerName: 'Hummus & Carrot Sticks',
    fields: [
      { key: 'name', label: 'Menu Item', type: 'text' },
      { key: 'category', label: 'Category', type: 'category' },
      { key: 'priceQar', label: 'Price (QAR)', type: 'number' },
      { key: 'sugarGrams', label: 'Sugar (g)', type: 'number' },
      { key: 'proteinGrams', label: 'Protein (g)', type: 'number' },
    ],
    records: [
      { name: 'Hummus & Carrot Sticks', category: 'Snack', priceQar: 6, sugarGrams: 3, proteinGrams: 6 },
      { name: 'Fresh Fruit Cup', category: 'Snack', priceQar: 8, sugarGrams: 11, proteinGrams: 1 },
      { name: 'Baked Cheese Wrap', category: 'Main', priceQar: 12, sugarGrams: 2, proteinGrams: 14 },
      { name: 'Grilled Chicken Bowl', category: 'Main', priceQar: 15, sugarGrams: 3, proteinGrams: 24 },
      { name: 'Oat & Date Energy Bar', category: 'Snack', priceQar: 5, sugarGrams: 9, proteinGrams: 4 },
      { name: 'Plain Yoghurt Pot', category: 'Snack', priceQar: 6, sugarGrams: 5, proteinGrams: 8 },
      { name: 'Still Mineral Water', category: 'Drink', priceQar: 2, sugarGrams: 0, proteinGrams: 0 },
    ],
  },
];

// =============================================================================
// 7. CROSS-CURRICULAR COMPUTING MAPPING & INTENT MAP
// =============================================================================

export const CROSS_CURRICULAR_SUBJECTS: Array<{
  id: CrossCurricularSubjectId;
  label: string;
  shortLabel: string;
  badgeBg: string;
  badgeText: string;
}> = [
  { id: 'maths', label: 'Mathematics', shortLabel: 'Maths', badgeBg: '#DBEAFE', badgeText: '#1D4ED8' },
  { id: 'science', label: 'Science', shortLabel: 'Science', badgeBg: '#DCFCE7', badgeText: '#15803D' },
  { id: 'english', label: 'English & Literacy', shortLabel: 'English', badgeBg: '#FEF3C7', badgeText: '#B45309' },
  { id: 'rshe', label: 'RSHE / PSHE', shortLabel: 'RSHE', badgeBg: '#FCE7F3', badgeText: '#BE185D' },
  { id: 'art-dt', label: 'Art & Design Tech', shortLabel: 'Art / DT', badgeBg: '#EDE9FE', badgeText: '#6D28D9' },
  { id: 'humanities', label: 'Geography & History', shortLabel: 'Humanities', badgeBg: '#E0F2FE', badgeText: '#0369A1' },
];

export function resolveUnitCrossCurricularMap(
  unit: Unit,
  overrides: Record<string, UnitCrossCurricularMap> | undefined
): UnitCrossCurricularMap {
  const existing = overrides?.[unit.id];
  if (existing && existing.subjects.length > 0) return existing;

  const text = `${unit.title} ${unit.strand ?? ''} ${unit.softwareTool ?? ''}`.toLowerCase();
  const subjects: CrossCurricularSubjectId[] = [];
  if (/data|spread|branch|graph|chart|number|math|calc|var|score|coord|angle|shape|logo|turtle|loop/.test(text)) {
    subjects.push('maths');
  }
  if (/sensor|log|weather|micro|circuit|science|light|sound|planet|plant|robot|ai|machine/.test(text)) {
    subjects.push('science');
  }
  if (/story|publish|doc|blog|podcast|web|script|text|present|media|anim|vocab|write/.test(text)) {
    subjects.push('english');
  }
  if (/safe|online|citizen|network|internet|cyber|privacy|digital|comm/.test(text)) {
    subjects.push('rshe');
  }
  if (/paint|photo|draw|vector|3d|design|anim|video|music|audio|art|poster|edit/.test(text)) {
    subjects.push('art-dt');
  }
  if (/map|world|history|timeline|museum|qatar|global|earth|geo/.test(text)) {
    subjects.push('humanities');
  }
  if (subjects.length === 0) {
    subjects.push('maths', 'english');
  }

  return {
    unitId: unit.id,
    subjects,
    linkSummary: `Connects "${unit.title}" directly to ${subjects
      .map((id) => CROSS_CURRICULAR_SUBJECTS.find((s) => s.id === id)?.label ?? id)
      .join(' & ')} outcomes.`,
    updatedBy: 'Auto-Mapped Curriculum',
    updatedAt: '',
  };
}

export function buildCrossCurricularIntentMapHtml(
  units: Unit[],
  overrides: Record<string, UnitCrossCurricularMap> | undefined
): string {
  const rows = ALL_KS2_YEARS.map((yr) => {
    const yearUnits = units.filter((u) => u.yearGroup === yr);
    const items = yearUnits
      .map((u) => {
        const mapped = resolveUnitCrossCurricularMap(u, overrides);
        const tags = mapped.subjects
          .map((sid) => {
            const meta = CROSS_CURRICULAR_SUBJECTS.find((s) => s.id === sid);
            return `<span style="display:inline-block;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;background:${meta?.badgeBg ?? '#f1f5f9'};color:${meta?.badgeText ?? '#0f172a'};margin-right:4px;">${escapePrintHtml(meta?.shortLabel ?? sid)}</span>`;
          })
          .join('');
        return `<div style="margin-bottom:6px;padding-bottom:6px;border-bottom:1px dashed #e2e8f0;">
          <div style="font-size:11px;font-weight:700;color:#0f172a;">${escapePrintHtml(u.term)} · ${escapePrintHtml(u.title)}</div>
          <div style="margin-top:2px;">${tags}</div>
          <div style="font-size:10px;color:#475569;margin-top:2px;">${escapePrintHtml(mapped.linkSummary)}</div>
        </div>`;
      })
      .join('');
    return `<tr>
      <td style="border:1px solid #cbd5e1;padding:8px;font-weight:800;font-size:12px;background:#f8fafc;width:90px;vertical-align:top;">${yr}</td>
      <td style="border:1px solid #cbd5e1;padding:8px;vertical-align:top;">${items || 'No units assigned'}</td>
    </tr>`;
  }).join('');

  return `
    <p style="font-size:12px;color:#334155;margin:0 0 10px;">
      Whole-school KS2 Cross-Curricular Computing Intent Map demonstrating deliberate links across Mathematics, Science, English, RSHE, Art/DT, and Humanities (UK National Curriculum / BSO / COBIS).
    </p>
    <table style="width:100%;border-collapse:collapse;">
      <thead>
        <tr style="background:#eef2ff;">
          <th style="border:1px solid #cbd5e1;padding:7px 8px;text-align:left;font-size:11px;">Year</th>
          <th style="border:1px solid #cbd5e1;padding:7px 8px;text-align:left;font-size:11px;">Computing Units &amp; Cross-Curricular Links</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

// =============================================================================
// 8. YEAR 6 -> YEAR 7 (KS2 TO KS3) TRANSITION PASSPORT HTML
// =============================================================================

export interface TransitionPassportSummary {
  student: Student;
  greenCount: number;
  amberCount: number;
  redCount: number;
  masteryPct: number;
  typingBestWpm: number;
  bebrasSolved: number;
  aiMissionsDone: number;
  isDigitalLeader: boolean;
  esafetyLicensed: boolean;
  strandScores: Array<{ strand: string; pct: number }>;
  ks3ReadinessBand: 'Working Beyond KS2 (Ready for KS3 Extension)' | 'Expected KS2 Standard (KS3 Ready)' | 'Developing KS2 Foundations (Scaffolded KS3 Transition)';
}

export function computeTransitionPassportSummary(
  db: AfLDatabase,
  student: Student
): TransitionPassportSummary {
  const studentAssessments = db.assessments.filter((a) => a.studentCode === student.code && !a.absent);
  const greenCount = studentAssessments.filter(
    (a) => a.verifiedGreen || a.currentRating === 'green'
  ).length;
  const amberCount = studentAssessments.filter((a) => a.currentRating === 'amber').length;
  const redCount = studentAssessments.filter((a) => a.currentRating === 'red').length;
  const assessedTotal = greenCount + amberCount + redCount;
  const masteryPct = assessedTotal > 0 ? Math.round((greenCount / assessedTotal) * 100) : 0;

  const typing = db.settings.schedule.typingProgress?.[student.code];
  const typingBestWpm = typing?.bestWpm ?? 0;

  const bebras = db.settings.schedule.bebrasProgress?.[student.code];
  const bebrasSolved = bebras?.solvedPuzzleIds?.length ?? 0;
  const aiMissionsDone = bebras?.aiMissionsCompleted?.length ?? 0;

  const isDigitalLeader = (db.settings.schedule.digitalLeaders ?? []).some(
    (d) => d.kind === 'leader' && d.active !== false && d.studentCode === student.code
  );
  const esafetyLicensed = (db.settings.schedule.esafetyPledges ?? []).some(
    (p) => p.studentCode === student.code
  );

  // Compute approximate strand readiness from DfE coverage matrix
  const matrixRows = computeDfeCoverageMatrix(db);
  const strandBuckets: Record<string, { green: number; total: number }> = {
    'Computer Science (Algorithms & Code)': { green: 0, total: 0 },
    'Information Technology (Data & Media)': { green: 0, total: 0 },
    'Digital Literacy & Online Safety': { green: 0, total: 0 },
  };
  for (const row of matrixRows) {
    const label =
      row.statement.strand === 'CS'
        ? 'Computer Science (Algorithms & Code)'
        : row.statement.strand === 'IT'
        ? 'Information Technology (Data & Media)'
        : 'Digital Literacy & Online Safety';
    strandBuckets[label].total += 1;
    if ((row.byYear[student.yearGroup] ?? []).length > 0 || row.totalUnits > 0) {
      strandBuckets[label].green += masteryPct >= 50 ? 1 : 0.5;
    }
  }
  const strandScores = Object.entries(strandBuckets).map(([strand, v]) => ({
    strand,
    pct:
      assessedTotal > 0
        ? Math.min(100, Math.round(masteryPct * (v.total > 0 ? Math.max(0.75, v.green / v.total) : 1)))
        : 0,
  }));

  const ks3ReadinessBand =
    masteryPct >= 80
      ? 'Working Beyond KS2 (Ready for KS3 Extension)'
      : masteryPct >= 55
      ? 'Expected KS2 Standard (KS3 Ready)'
      : 'Developing KS2 Foundations (Scaffolded KS3 Transition)';

  return {
    student,
    greenCount,
    amberCount,
    redCount,
    masteryPct,
    typingBestWpm,
    bebrasSolved,
    aiMissionsDone,
    isDigitalLeader,
    esafetyLicensed,
    strandScores,
    ks3ReadinessBand,
  };
}

export function buildTransitionPassportHtml(
  db: AfLDatabase,
  students: Student[],
  teacherNotesByCode: Record<string, string>,
  preparedBy: string
): string {
  const academicYear = db.settings.schedule.longTermPlan?.academicYearLabel || '2026–2027';

  return students
    .map((student, idx) => {
      const s = computeTransitionPassportSummary(db, student);
      const firstLabel = student.firstName || student.displayName.split(' ')[0] || student.displayName;
      const handoverNote =
        (teacherNotesByCode[student.code] ?? '').trim() ||
        `${firstLabel} has completed the KS2 Computing curriculum and is ready to transition into Year 7 text-based programming (Python), cybersecurity, and data modelling.`;
      const pageBreak = idx < students.length - 1 ? 'page-break-after:always;break-after:page;' : '';

      return `
        <div style="${pageBreak}padding:8px 0;">
          <div style="border:2px solid #1E3A8A;border-radius:12px;overflow:hidden;background:#ffffff;">
            <div style="display:grid;grid-template-columns:repeat(4,1fr);height:5px;width:100%;">
              <div style="background:${HOUSE_STYLE_TOKENS.cobalt};"></div>
              <div style="background:${HOUSE_STYLE_TOKENS.vermilion};"></div>
              <div style="background:${HOUSE_STYLE_TOKENS.emerald};"></div>
              <div style="background:${HOUSE_STYLE_TOKENS.marigold};"></div>
            </div>
            <div style="padding:16px 18px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
                <div>
                  <div style="font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#2554D4;">KS2 &rarr; KS3 Secondary Handover Document</div>
                  <h2 style="margin:3px 0 0;font-family:'Bricolage Grotesque','Plus Jakarta Sans',sans-serif;font-size:20px;font-weight:800;color:#111827;">${escapePrintHtml(student.displayName)}</h2>
                  <div style="font-size:12px;color:#475467;margin-top:2px;">Class ${escapePrintHtml(student.className)} · ${escapePrintHtml(student.yearGroup)} · Academic Year ${escapePrintHtml(academicYear)}</div>
                </div>
                <div style="text-align:right;font-size:11px;color:#334155;">
                  <div style="font-weight:800;color:#1E3A8A;">${escapePrintHtml(SCHOOL_INFO.schoolName)}</div>
                  <div>Prepared by: ${escapePrintHtml(preparedBy)}</div>
                </div>
              </div>

              <div class="hs-callout-cobalt" style="margin-bottom:12px;">
                <div style="font-family:'IBM Plex Mono',monospace;font-size:9.5px;font-weight:700;text-transform:uppercase;color:#2554D4;">KS3 Computing Readiness Band</div>
                <div style="font-family:'Bricolage Grotesque','Plus Jakarta Sans',sans-serif;font-size:14px;font-weight:800;color:#1E3A8A;margin-top:2px;">${escapePrintHtml(s.ks3ReadinessBand)}</div>
              </div>

              <div class="hs-kpi-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:12px;">
                <div class="hs-kpi-card" style="text-align:center;border-left-color:#2554D4;">
                  <div class="hs-kpi-card-label">KS2 Mastery</div>
                  <div class="hs-kpi-card-value">${s.masteryPct}%</div>
                  <div style="font-size:10px;font-weight:700;color:#0F8B6D;">${s.greenCount} Green</div>
                </div>
                <div class="hs-kpi-card" style="text-align:center;border-left-color:#E04E32;">
                  <div class="hs-kpi-card-label">Touch-Typing</div>
                  <div class="hs-kpi-card-value">${s.typingBestWpm} WPM</div>
                  <div style="font-size:10px;color:#475467;">Personal Best</div>
                </div>
                <div class="hs-kpi-card" style="text-align:center;border-left-color:#0F8B6D;">
                  <div class="hs-kpi-card-label">Bebras CT</div>
                  <div class="hs-kpi-card-value">${s.bebrasSolved}/12</div>
                  <div style="font-size:10px;color:#475467;">Puzzles Solved</div>
                </div>
                <div class="hs-kpi-card" style="text-align:center;border-left-color:#D98A16;">
                  <div class="hs-kpi-card-label">Citizenship</div>
                  <div style="font-size:13px;font-weight:800;color:#111827;margin-top:4px;">${s.isDigitalLeader ? 'Digital Leader' : s.esafetyLicensed ? 'E-Safety Licensed' : 'KS2 Completed'}</div>
                </div>
              </div>

              <h3 class="hs-section-title">DfE National Curriculum Strand Attainment</h3>
              <table class="hs-table" style="margin-bottom:12px;">
                <thead>
                  <tr>
                    <th>National Curriculum Strand</th>
                    <th style="width:120px;text-align:right;">Attainment</th>
                  </tr>
                </thead>
                <tbody>
                  ${s.strandScores
                    .map(
                      (st) => `<tr>
                        <td style="font-weight:700;">${escapePrintHtml(st.strand)}</td>
                        <td style="width:120px;text-align:right;font-family:'IBM Plex Mono',monospace;font-weight:800;color:#1E3A8A;">${st.pct}% Secure</td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table>

              <h3 class="hs-section-title">Primary Teacher Handover Note for Year 7 Computing Lead</h3>
              <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;background:#F7F6F2;font-size:12px;color:#111827;line-height:1.5;">
                ${escapePrintHtml(handoverNote)}
              </div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

// =============================================================================
// 9. DIGITAL LEADERS BADGE PRINT HTML
// =============================================================================

export function buildDigitalLeaderLanyardHtml(leaders: DigitalLeaderRecord[]): string {
  const activeLeaders = leaders.filter((l) => l.kind === 'leader' && l.active !== false);
  const cards = activeLeaders
    .map(
      (l) => `
      <div style="border:2px solid #1E3A8A;border-radius:14px;overflow:hidden;text-align:center;break-inside:avoid;page-break-inside:avoid;background:#ffffff;">
        <div style="display:grid;grid-template-columns:repeat(4,1fr);height:5px;width:100%;">
          <div style="background:${HOUSE_STYLE_TOKENS.cobalt};"></div>
          <div style="background:${HOUSE_STYLE_TOKENS.vermilion};"></div>
          <div style="background:${HOUSE_STYLE_TOKENS.emerald};"></div>
          <div style="background:${HOUSE_STYLE_TOKENS.marigold};"></div>
        </div>
        <div style="padding:14px;">
          <div style="font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#1E3A8A;">${escapePrintHtml(SCHOOL_INFO.shortSchoolName)} · KS2 Computing</div>
          <div style="margin:6px auto;display:inline-block;padding:3px 10px;border-radius:6px;background:#EEF3FF;border:1px solid #2554D4;color:#1E3A8A;font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:800;">COMPUTING AMBASSADOR</div>
          <div style="font-family:'Bricolage Grotesque','Plus Jakarta Sans',sans-serif;font-size:18px;font-weight:800;color:#111827;margin-top:6px;">${escapePrintHtml(l.studentName || '')}</div>
          <div style="font-size:12px;font-weight:700;color:#0F8B6D;">Class ${escapePrintHtml(l.className || '')} · ${escapePrintHtml(l.roleTitle || 'Digital Leader')}</div>
          <div style="margin-top:10px;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:10px;color:#475467;">
            Helping classmates debug, stay safe online, and care for our Computing Lab.
          </div>
        </div>
      </div>
    `
    )
    .join('');

  return `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">${cards}</div>`;
}

// =============================================================================
// 10. PARENT-SAFE SEND ADJUSTMENT LABELS & PRINTABLE FAMILY CERTIFICATE
// =============================================================================

const PARENT_SAFE_STRATEGY_DESCRIPTIONS: Record<SendStrategyKey, { en: string; ar: string }> = {
  'dyslexia-overlay': {
    en: 'Soft colour reading tint and spacious lettering enabled in lessons',
    ar: 'تفعيل تظليل القراءة المريح وتباعد الحروف في الحصص',
  },
  'front-row-seat': {
    en: 'Preferential front-row workstation near the interactive board',
    ar: 'مقعد في الصف الأمامي قريب من السبورة التفاعلية',
  },
  'bilingual-vocab': {
    en: 'English & Arabic computing vocabulary word wall support',
    ar: 'دعم مفردات الحوسبة ثنائية اللغة (عربي / إنجليزي)',
  },
  'chunked-steps': {
    en: 'Step-by-step chunked instructions and visual checklists',
    ar: 'تعليمات مقسمة لخطوات قصيرة وقوائم مرئية',
  },
  'extra-time': {
    en: 'Extra thinking and processing time for practical tasks',
    ar: 'وقت إضافي للتفكير وإنجاز المهام العملية',
  },
  'ta-checkin': {
    en: 'Regular 1-to-1 check-ins from a classroom teacher or assistant',
    ar: 'متابعة فردية منتظمة من المعلم أو المساعد الصفي',
  },
  'larger-font': {
    en: 'Larger, clearer screen typography during computing activities',
    ar: 'خطوط أكبر وأوضح على الشاشة خلال أنشطة الحوسبة',
  },
  'quiet-headphones': {
    en: 'Quiet headphones available to reduce classroom noise during focus work',
    ar: 'سماعات هادئة متاحة لتقليل الضوضاء أثناء التركيز',
  },
  'pair-buddy': {
    en: 'Supportive paired programming partner during lab work',
    ar: 'شريك متعاون للبرمجة الزوجية في المختبر',
  },
};

export function getParentSafeAdjustments(
  strategies: SendStrategyKey[] | undefined
): Array<{ key: SendStrategyKey; en: string; ar: string }> {
  if (!strategies || strategies.length === 0) return [];
  return strategies
    .map((key) => {
      const desc = PARENT_SAFE_STRATEGY_DESCRIPTIONS[key];
      return desc ? { key, en: desc.en, ar: desc.ar } : null;
    })
    .filter((item): item is { key: SendStrategyKey; en: string; ar: string } => item !== null);
}

export function buildParentCertificateHtml(params: {
  studentName: string;
  className: string;
  yearGroup: string;
  masteryPct: number;
  greenCount: number;
  typingBestWpm: number;
  bebrasSolved: number;
  esafetyLicensed: boolean;
  signedBy?: string;
}): string {
  const dateLabel = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return buildHouseStyleCertificateHtml({
    recipientName: params.studentName,
    className: params.className,
    yearGroup: params.yearGroup,
    categoryLabel: 'KS2 Computing Skill Passport & Achievement Certificate',
    awardTitle: 'KS2 Computing Excellence & Digital Citizenship',
    citation: `Recognising dedication to Computer Science, Digital Creativity, Computational Thinking (${params.bebrasSolved} Bebras puzzles), and Safe Digital Citizenship.`,
    dateLabel,
    signedBy: params.signedBy || SCHOOL_INFO.teacherName,
    roleTitle: 'KS2 Computing Specialist',
    progressMetrics: [
      { label: 'Mastery', value: `${params.masteryPct}%`, accent: 'emerald' },
      { label: 'Green Skills', value: `${params.greenCount}`, accent: 'cobalt' },
      { label: 'Typing Best', value: `${params.typingBestWpm} WPM`, accent: 'marigold' },
      { label: 'Bebras CT', value: `${params.bebrasSolved}/12`, accent: 'vermilion' },
      {
        label: 'E-Safety',
        value: params.esafetyLicensed ? 'Licensed' : 'In Progress',
        accent: 'emerald',
      },
    ],
  });
}

export function getVisibleYear6Students(db: AfLDatabase): Student[] {
  return getVisibleSchoolStudents(db.students)
    .filter((s) => s.yearGroup === 'Year 6')
    .sort((a, b) => a.className.localeCompare(b.className) || a.displayName.localeCompare(b.displayName));
}
