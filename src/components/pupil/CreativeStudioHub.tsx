import {
  ArrowLeft,
  Award,
  Binary,
  Bug,
  Check,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  Gem,
  HeartHandshake,
  Layers,
  Network,
  Play,
  RefreshCw,
  SearchCheck,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Trophy,
  Wand2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Lesson, PeerKudosStamp, Student, Unit, YearGroup } from '../../types/afl';
import { shuffleQuestionOptionsDeterministic } from '../../utils/answerShuffle';
import { getRelevantStudioTabsForTopic } from '../../utils/gameTopicFilter';
import { sanitiseStudentProfile } from '../../utils/profileHelpers';
import { FourStrandBar, HouseStyleIcon } from '../shared/SchoolBrandMark';
import { BinaryAndLogicGateLab, CyberSafetyEscapeRoom } from './BinaryAndCyberLabs';
import { QuickSubmitWorkBar } from './QuickSubmitWorkBar';
import { PrismSelect } from '../shared/PrismSelect';

type StudioTabId =
  | 'sadu'
  | 'quest2027'
  | 'packets'
  | 'codedoctor'
  | 'aidetective'
  | 'minerals'
  | 'binary'
  | 'cyber';

interface CreativeStudioHubProps {
  student: Student;
  activeUnit?: Unit | null;
  activeLesson?: Lesson | null;
  onOpenProfile?: () => void;
}

// ============================================================================
// 1. DIGITAL SADU PATTERN LOOM HELPERS
// ============================================================================
type SaduMotif = 'diamond' | 'chevron' | 'tent' | 'wave';

const SADU_YARNS = [
  { id: 'maroon', label: 'Qatar Maroon', hex: '#8A1538' },
  { id: 'gold', label: 'Desert Gold', hex: '#D98A16' },
  { id: 'charcoal', label: 'Bedouin Ink', hex: '#111827' },
  { id: 'ivory', label: 'Pearl Ivory', hex: '#FAF7F0' },
  { id: 'cobalt', label: 'Gulf Cobalt', hex: '#2554D4' },
  { id: 'oasis', label: 'Al Thakira Teal', hex: '#0F8B6D' },
] as const;

function buildSaduSvgMarkup(params: {
  repeats: number;
  motif: SaduMotif;
  mirror: boolean;
  primaryColor: string;
  secondaryColor: string;
  bgColor: string;
  visibleColumns?: number;
}): string {
  const { repeats, motif, mirror, primaryColor, secondaryColor, bgColor, visibleColumns } = params;
  const width = 640;
  const height = 160;
  const cols = Math.max(2, Math.min(8, repeats));
  const cellW = width / cols;
  const activeCols = visibleColumns ?? cols;

  const borderBand = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="${bgColor}" />
    <rect x="0" y="0" width="${width}" height="14" fill="${primaryColor}" />
    <rect x="0" y="14" width="${width}" height="6" fill="${secondaryColor}" />
    <rect x="0" y="${height - 20}" width="${width}" height="6" fill="${secondaryColor}" />
    <rect x="0" y="${height - 14}" width="${width}" height="14" fill="${primaryColor}" />
  `;

  const shapes: string[] = [];
  for (let i = 0; i < Math.min(cols, activeCols); i++) {
    const x0 = i * cellW;
    const cx = x0 + cellW / 2;
    const cy = height / 2;
    const rx = cellW * 0.36;
    const ry = 42;
    const flip = mirror && i % 2 === 1;
    const fillMain = flip ? secondaryColor : primaryColor;
    const fillInner = flip ? primaryColor : secondaryColor;

    if (motif === 'diamond') {
      shapes.push(
        `<polygon points="${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}" fill="${fillMain}" />`,
        `<polygon points="${cx},${cy - ry * 0.5} ${cx + rx * 0.5},${cy} ${cx},${cy + ry * 0.5} ${cx - rx * 0.5},${cy}" fill="${fillInner}" />`,
        `<circle cx="${cx}" cy="${cy}" r="5" fill="${bgColor}" />`
      );
    } else if (motif === 'chevron') {
      const yTop = flip ? cy + ry * 0.65 : cy - ry * 0.65;
      const yMid = flip ? cy - ry * 0.65 : cy + ry * 0.65;
      shapes.push(
        `<polyline points="${x0 + 6},${yTop} ${cx},${yMid} ${x0 + cellW - 6},${yTop}" fill="none" stroke="${fillMain}" stroke-width="14" stroke-linecap="square" stroke-linejoin="miter" />`,
        `<polyline points="${x0 + 14},${yTop} ${cx},${yMid} ${x0 + cellW - 14},${yTop}" fill="none" stroke="${fillInner}" stroke-width="5" stroke-linecap="square" stroke-linejoin="miter" />`
      );
    } else if (motif === 'tent') {
      const yBase = flip ? 34 : height - 34;
      const yPeak = flip ? height - 34 : 34;
      shapes.push(
        `<polygon points="${x0 + 8},${yBase} ${cx},${yPeak} ${x0 + cellW - 8},${yBase}" fill="${fillMain}" />`,
        `<polygon points="${x0 + cellW * 0.3},${yBase} ${cx},${cy} ${x0 + cellW * 0.7},${yBase}" fill="${fillInner}" />`
      );
    } else {
      const d = flip
        ? `M ${x0} ${cy} Q ${x0 + cellW * 0.25} ${cy + 42} ${cx} ${cy} T ${x0 + cellW} ${cy}`
        : `M ${x0} ${cy} Q ${x0 + cellW * 0.25} ${cy - 42} ${cx} ${cy} T ${x0 + cellW} ${cy}`;
      shapes.push(
        `<path d="${d}" fill="none" stroke="${fillMain}" stroke-width="14" stroke-linecap="round" />`,
        `<path d="${d}" fill="none" stroke="${fillInner}" stroke-width="5" stroke-linecap="round" />`
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${borderBand}${shapes.join('')}</svg>`;
}

// ============================================================================
// 2. 2027 COMPETITION CORNER WARM-UP QUESTS
// ============================================================================
const QUEST_2027_TASKS: Record<YearGroup, Array<{ id: string; title: string; prompt: string }>> = {
  'Year 3': [
    {
      id: 'q27-y3-1',
      title: 'Frame-by-Frame Heritage Story',
      prompt: 'Plan a 3-frame stop-motion sketch showing a traditional Qatari dhow sailing across Doha Bay.',
    },
    {
      id: 'q27-y3-2',
      title: 'Kind Digital Witness',
      prompt: 'Name 2 respectful rules when photographing or filming heritage places with a tablet.',
    },
  ],
  'Year 4': [
    {
      id: 'q27-y4-1',
      title: 'Heritage Podcast Soundscape',
      prompt: 'Combine a 20-second narration about Souq Waqif with calm background sound effects—no clipping!',
    },
    {
      id: 'q27-y4-2',
      title: 'Looping Sadu Geometry',
      prompt: 'Describe how a REPEAT loop saves time when weaving symmetrical patterns in Logo or Scratch.',
    },
  ],
  'Year 5': [
    {
      id: 'q27-y5-1',
      title: '3-Shot Heritage Documentary',
      prompt: 'Storyboard a Wide establishing shot, Mid interview shot, and Close-Up artefact detail for The Witnesses.',
    },
    {
      id: 'q27-y5-2',
      title: 'Smart Museum Sensor',
      prompt: 'Design an IF/ELSE micro:bit alert that chimes softly when a visitor steps near a heritage display.',
    },
  ],
  'Year 6': [
    {
      id: 'q27-y6-1',
      title: 'Accessible Heritage Webpage',
      prompt: 'Write semantic heading & image attribution tags for an online Qatar museum showcase with safe HTTPS links.',
    },
    {
      id: 'q27-y6-2',
      title: 'Fact-Checked AI Research',
      prompt: 'Verify 2 historical facts from trusted museum sources before publishing your 2027 competition entry.',
    },
  ],
};

// ============================================================================
// 3. PACKET POST OFFICE SCENARIOS
// ============================================================================
type PacketTarget = 'web' | 'switch' | 'printer' | 'firewall';

interface NetworkPacketCard {
  id: string;
  label: string;
  detail: string;
  destination: PacketTarget;
  isThreat: boolean;
}

const PACKET_DECK: NetworkPacketCard[] = [
  {
    id: 'pkt-1',
    label: 'HTTPS Lesson Slides',
    detail: 'Encrypted request to https://www.bbc.co.uk/bitesize/computing',
    destination: 'web',
    isThreat: false,
  },
  {
    id: 'pkt-2',
    label: 'FREE_PRIZE_WIN.exe',
    detail: 'Unknown download popup claiming you won 1,000,000 coins!',
    destination: 'firewall',
    isThreat: true,
  },
  {
    id: 'pkt-3',
    label: 'Class 4A Poster PDF',
    detail: 'Queued from PC 12 to Lab Colour Printer',
    destination: 'printer',
    isThreat: false,
  },
  {
    id: 'pkt-4',
    label: 'Lab PC 07 → PC 08 Sync',
    detail: 'Local classroom network packet inside NIS West Bay Lab',
    destination: 'switch',
    isThreat: false,
  },
  {
    id: 'pkt-5',
    label: 'Password-Stealer Link',
    detail: 'Fake login form on http://free-passwords-now.bad',
    destination: 'firewall',
    isThreat: true,
  },
  {
    id: 'pkt-6',
    label: 'BBC Bitesize Video',
    detail: 'Safe HTTPS educational clip requested by Year 5',
    destination: 'web',
    isThreat: false,
  },
  {
    id: 'pkt-7',
    label: 'Computing Passport A4',
    detail: 'Teacher print job headed to Computing Lab Printer',
    destination: 'printer',
    isThreat: false,
  },
  {
    id: 'pkt-8',
    label: 'Suspicious Port Scan',
    detail: 'Uninvited external bot probing classroom computers',
    destination: 'firewall',
    isThreat: true,
  },
];

// ============================================================================
// 4. CODE DOCTOR DEBUGGING CASES (Y3–Y6)
// ============================================================================
interface CodeDoctorCase {
  id: string;
  yearGroup: YearGroup;
  title: string;
  symptom: string;
  codeLines: string[];
  options: Array<{ label: string; isCorrect: boolean; explanation: string }>;
}

const CODE_DOCTOR_CASES: CodeDoctorCase[] = [
  {
    id: 'cd-y3',
    yearGroup: 'Year 3',
    title: 'Scratch Music Sprite Silence',
    symptom: 'When the Green Flag is clicked, the sprite moves, but the drum beat plays BEFORE the sprite reaches the stage!',
    codeLines: [
      '1. when green flag clicked',
      '2. play sound [Drum Boing]',
      '3. glide 2 secs to x: 0 y: 0',
    ],
    options: [
      {
        label: 'Delete the green flag hat block from the top',
        isCorrect: false,
        explanation: 'Without the event block, the script will never start automatically!',
      },
      {
        label: 'Swap lines 2 and 3 so glide runs first',
        isCorrect: true,
        explanation: 'Spot on! Sequence order matters—putting glide first makes the drum play right on cue.',
      },
      {
        label: 'Add a second sprite with no code attached',
        isCorrect: false,
        explanation: 'Adding an empty sprite does not fix the sequence bug in this script.',
      },
    ],
  },
  {
    id: 'cd-y4',
    yearGroup: 'Year 4',
    title: 'Logo Square Won’t Close',
    symptom: 'The turtle draws a zigzag instead of a closed 4-sided square.',
    codeLines: [
      '1. REPEAT 4 [',
      '2.   FD 100',
      '3.   RT 45',
      '4. ]',
    ],
    options: [
      {
        label: 'Change REPEAT 4 to REPEAT 2 on line 1',
        isCorrect: false,
        explanation: 'That would only draw 2 sides instead of all 4 sides of a square.',
      },
      {
        label: 'Change FD 100 to FD 10 on line 2',
        isCorrect: false,
        explanation: 'Shorter sides still turn 45°, so it would remain an open half-octagon.',
      },
      {
        label: 'Change RT 45 to RT 90 (360° ÷ 4)',
        isCorrect: true,
        explanation: 'Brilliant geometry debugging! A square needs four 90-degree right turns.',
      },
    ],
  },
  {
    id: 'cd-y5',
    yearGroup: 'Year 5',
    title: 'Quiz Selection Branch Bug',
    symptom: 'Even when a pupil types the right answer "Doha", the quiz still says "Try again!".',
    codeLines: [
      '1. ask "Capital of Qatar?" and wait',
      '2. if (answer = "London") then',
      '3.   say "Correct!"',
      '4. else say "Try again!"',
    ],
    options: [
      {
        label: 'Change line 2 to check answer = "Doha"',
        isCorrect: true,
        explanation: 'Excellent diagnosis! Selection conditions must test the true expected value.',
      },
      {
        label: 'Delete the entire else branch on line 4',
        isCorrect: false,
        explanation: 'Removing else would silence wrong answers, but "Doha" still would not match "London".',
      },
      {
        label: 'Wrap the whole quiz inside a forever loop',
        isCorrect: false,
        explanation: 'Repeating a broken condition still checks the wrong answer!',
      },
    ],
  },
  {
    id: 'cd-y6',
    yearGroup: 'Year 6',
    title: 'Score Variable Never Resets',
    symptom: 'When a new player starts the Scratch game, they inherit the previous player’s score of 140!',
    codeLines: [
      '1. when green flag clicked',
      '2. forever',
      '3.   if touching [Star] then change [score] by 10',
    ],
    options: [
      {
        label: 'Put "set [score] to 0" inside the forever loop',
        isCorrect: false,
        explanation: 'Resetting inside forever would wipe the player’s points back to 0 every fraction of a second!',
      },
      {
        label: 'Add "set [score] to 0" right under line 1',
        isCorrect: true,
        explanation: 'Textbook Year 6 variable hygiene! Always initialise variables before the game loop begins.',
      },
      {
        label: 'Rename the variable from score to total points',
        isCorrect: false,
        explanation: 'Renaming a variable does not reset its stored value at game start.',
      },
    ],
  },
];

// ============================================================================
// 5. AI DETECTIVE LAB — 6 FACT OR HALLUCINATION CLAIMS
// ============================================================================
interface AiFactClaim {
  id: string;
  claim: string;
  isTrue: boolean;
  reason: string;
}

const AI_FACT_CLAIMS: AiFactClaim[] = [
  {
    id: 'ai-1',
    claim: 'Computers store all text, pictures, and sounds using binary digits: 0s and 1s.',
    isTrue: true,
    reason: 'Fact! Every file on a computer is encoded in binary (bits of 0 and 1).',
  },
  {
    id: 'ai-2',
    claim: 'The micro:bit computer was invented in the year 1842 by steam-train engineers.',
    isTrue: false,
    reason: 'Hallucination! The BBC micro:bit was launched in 2015–2016 for UK & global classrooms.',
  },
  {
    id: 'ai-3',
    claim: 'HTTPS adds encryption so data travelling between your browser and a website stays private.',
    isTrue: true,
    reason: 'Fact! The "S" stands for Secure—always check for HTTPS before signing in.',
  },
  {
    id: 'ai-4',
    claim: 'In Scratch, a "forever" loop automatically stops after running exactly 3 times.',
    isTrue: false,
    reason: 'Hallucination! A forever loop runs continuously until the program or script is stopped.',
  },
  {
    id: 'ai-5',
    claim: 'Qatar’s Al Thakira Mangroves host migrating Greater Flamingos during cooler winter months.',
    isTrue: true,
    reason: 'Fact! Al Thakira is a real coastal mangrove ecosystem in northern Qatar.',
  },
  {
    id: 'ai-6',
    claim: 'A computer’s CPU is made out of wooden gears spun by water wheels.',
    isTrue: false,
    reason: 'Hallucination! Modern CPUs are etched onto microscopic silicon wafers with billions of transistors.',
  },
];

// ============================================================================
// 6. TECH MINERAL & FOSSIL CASE (8 SPECIMENS) + SAFE PEER KUDOS PRESETS
// ============================================================================
const TECH_MINERALS = [
  {
    id: 'quartz',
    name: 'Quartz',
    color: '#E2E8F0',
    accent: '#2554D4',
    role: 'Clock Oscillator',
    fact: 'Tiny quartz crystals vibrate at an exact rhythm inside computers to keep the CPU clock ticking in sync!',
  },
  {
    id: 'silicon',
    name: 'Silicon',
    color: '#94A3B8',
    accent: '#0F8B6D',
    role: 'Microchip Wafers',
    fact: 'Refined from pure desert sand, silicon wafers hold billions of microscopic switches inside every processor.',
  },
  {
    id: 'gold',
    name: 'Gold',
    color: '#FACC15',
    accent: '#B45309',
    role: 'Corrosion-Free Pins',
    fact: 'A paper-thin coating of gold on USB & motherboard connectors stops rust and keeps signals crystal clear.',
  },
  {
    id: 'copper',
    name: 'Copper',
    color: '#EA580C',
    accent: '#9A3412',
    role: 'Network Cables & Tracks',
    fact: 'Copper conducts electricity rapidly through Ethernet cables and circuit-board pathways.',
  },
  {
    id: 'amber',
    name: 'Amber',
    color: '#F59E0B',
    accent: '#92400E',
    role: 'Static Electricity Discovery',
    fact: 'Ancient fossilised tree resin—the Greek word for amber ("elektron") gave us the word "electricity"!',
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    color: '#1E293B',
    accent: '#6366F1',
    role: 'Volcanic Glass Inspiration',
    fact: 'Naturally formed volcanic glass reminds engineers how ultra-smooth glass enables fibre-optic internet cables.',
  },
  {
    id: 'agate',
    name: 'Agate',
    color: '#38BDF8',
    accent: '#0369A1',
    role: 'Layered Precision',
    fact: 'Banded agate mirrors the microscopic multi-layered lithography used to stack modern memory chips.',
  },
  {
    id: 'carnelian',
    name: 'Carnelian',
    color: '#DC2626',
    accent: '#991B1B',
    role: 'Gulf Heritage Gemstone',
    fact: 'Treasured across Arabian trade routes for millennia—an inspiration for crisp geometric precision in design.',
  },
] as const;

const SAFE_KUDOS_PRESETS = [
  'Great Debugger!',
  'Kind Lab Partner!',
  'Creative Coder!',
  'Brilliant Focus!',
] as const;

export function CreativeStudioHub({
  student,
  activeUnit,
  activeLesson,
  onOpenProfile,
}: CreativeStudioHubProps) {
  const db = useAfLDatabase();
  const liveStudent = useMemo(
    () => db.students.find((s) => s.code === student.code) ?? student,
    [db.students, student]
  );
  const profile = useMemo(() => sanitiseStudentProfile(liveStudent.profile), [liveStudent.profile]);
  const gamification = useMemo(
    () => dataService.getPupilGamification(liveStudent.code),
    [db.settings.schedule.pupilGamification, liveStudent.code]
  );
  const rewardedIds = useMemo(
    () => gamification.claimedActivityKeys ?? [],
    [gamification.claimedActivityKeys]
  );

  const relevantStudioTabs = useMemo(
    () => getRelevantStudioTabsForTopic(activeUnit, activeLesson),
    [activeUnit, activeLesson]
  );

  const [activeSubTab, setActiveSubTab] = useState<StudioTabId | null>(null);

  useEffect(() => {
    if (activeSubTab && !relevantStudioTabs.includes(activeSubTab)) {
      setActiveSubTab(null);
    }
  }, [activeSubTab, relevantStudioTabs]);

  // ---- Sadu Loom State ----
  const [saduRepeats, setSaduRepeats] = useState(5);
  const [saduMotif, setSaduMotif] = useState<SaduMotif>('diamond');
  const [saduMirror, setSaduMirror] = useState(true);
  const [saduPrimary, setSaduPrimary] = useState<string>(SADU_YARNS[0].hex);
  const [saduSecondary, setSaduSecondary] = useState<string>(SADU_YARNS[1].hex);
  const [saduBg, setSaduBg] = useState<string>(SADU_YARNS[3].hex);
  const [weaveStep, setWeaveStep] = useState<number | null>(null);
  const [saduBannerNotice, setSaduBannerNotice] = useState<string | null>(null);

  useEffect(() => {
    if (weaveStep === null) return;
    if (weaveStep >= saduRepeats) {
      const doneTimer = window.setTimeout(() => setWeaveStep(null), 500);
      return () => window.clearTimeout(doneTimer);
    }
    const t = window.setTimeout(() => setWeaveStep((prev) => (prev === null ? null : prev + 1)), 260);
    return () => window.clearTimeout(t);
  }, [weaveStep, saduRepeats]);

  const saduSvg = useMemo(
    () =>
      buildSaduSvgMarkup({
        repeats: saduRepeats,
        motif: saduMotif,
        mirror: saduMirror,
        primaryColor: saduPrimary,
        secondaryColor: saduSecondary,
        bgColor: saduBg,
        visibleColumns: weaveStep ?? saduRepeats,
      }),
    [saduRepeats, saduMotif, saduMirror, saduPrimary, saduSecondary, saduBg, weaveStep]
  );

  const saduDataUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(saduSvg)}`,
    [saduSvg]
  );

  const handleDownloadSaduSvg = () => {
    const fullSvg = buildSaduSvgMarkup({
      repeats: saduRepeats,
      motif: saduMotif,
      mirror: saduMirror,
      primaryColor: saduPrimary,
      secondaryColor: saduSecondary,
      bgColor: saduBg,
    });
    const blob = new Blob([fullSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Sadu_Pattern_${student.code}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSetSaduProfileBanner = () => {
    const fullSvg = buildSaduSvgMarkup({
      repeats: saduRepeats,
      motif: saduMotif,
      mirror: saduMirror,
      primaryColor: saduPrimary,
      secondaryColor: saduSecondary,
      bgColor: saduBg,
    });
    const bannerUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fullSvg)}`;
    dataService.updateStudentProfile(liveStudent.code, {
      ...profile,
      saduBannerSvg: bannerUrl,
    });
    dataService.appendPupilEvidenceSnapshot(liveStudent.code, {
      kind: 'sadu',
      title: `Digital Sadu Weave (${saduRepeats}× ${saduMotif})`,
      summary: `Woven using a Repeat(${saduRepeats}) loop with ${saduMirror ? 'mirror symmetry' : 'repeating bands'} in Qatar heritage yarn colours.`,
      dataUrl: bannerUrl,
    });
    dataService.awardActivityReward(liveStudent.code, {
      activityKey: 'sadu_banner',
      label: 'Digital Sadu Loom Banner',
      coins: 20,
      gems: 1,
      xpBonus: 20,
    });
    setSaduBannerNotice('Saved! Your woven Sadu pattern is now your Profile Banner & added to your Portfolio.');
    window.setTimeout(() => setSaduBannerNotice(null), 3500);
  };

  // ---- 2027 Quest State (persisted via rewardedActivityIds) ----
  const [questYear, setQuestYear] = useState<YearGroup>(liveStudent.yearGroup);
  const persistedCheckedQuests = useMemo(
    () =>
      rewardedIds
        .filter((id) => id.startsWith('quest2027_'))
        .map((id) => id.slice('quest2027_'.length)),
    [rewardedIds]
  );
  const [localCheckedQuests, setLocalCheckedQuests] = useState<string[]>([]);
  const checkedQuests = useMemo(
    () => Array.from(new Set([...persistedCheckedQuests, ...localCheckedQuests])),
    [persistedCheckedQuests, localCheckedQuests]
  );
  const readinessPct = Math.min(100, 62 + checkedQuests.length * 10);

  // ---- Packet Post Office Mini-Game State ----
  const [packetIdx, setPacketIdx] = useState(0);
  const [packetScore, setPacketScore] = useState(0);
  const [packetLives, setPacketLives] = useState(3);
  const [packetFeedback, setPacketFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [packetFinished, setPacketFinished] = useState(false);

  const packetBestScore = gamification.gameHighScores.packetPost ?? 0;

  const handleRoutePacket = (chosen: PacketTarget) => {
    if (packetFinished) return;
    const current = PACKET_DECK[packetIdx];
    const isCorrect = current.destination === chosen;
    const nextScore = isCorrect ? packetScore + 15 : packetScore;
    const nextLives = isCorrect ? packetLives : Math.max(0, packetLives - 1);

    setPacketScore(nextScore);
    setPacketLives(nextLives);
    setPacketFeedback({
      ok: isCorrect,
      text: isCorrect
        ? current.isThreat
          ? `Firewall Shield blocked ${current.label}! (+15 pts)`
          : `Routed ${current.label} safely! (+15 pts)`
        : current.isThreat
          ? `Careful! ${current.label} was a threat — use the Firewall Shield!`
          : `Oops! ${current.label} needed a different network destination.`,
    });

    const isDone = nextLives <= 0 || packetIdx + 1 >= PACKET_DECK.length;
    if (isDone) {
      setPacketFinished(true);
      const coinsEarned = Math.max(5, Math.round(nextScore / 3));
      dataService.recordMiniGameReward(liveStudent.code, 'packetPost', nextScore, coinsEarned);
    } else {
      setPacketIdx((prev) => prev + 1);
    }
  };

  const resetPacketGame = () => {
    setPacketIdx(0);
    setPacketScore(0);
    setPacketLives(3);
    setPacketFeedback(null);
    setPacketFinished(false);
  };

  // ---- Code Doctor State ----
  const [selectedDoctorYear, setSelectedDoctorYear] = useState<YearGroup>(liveStudent.yearGroup);
  const [doctorChoiceIdx, setDoctorChoiceIdx] = useState<number | null>(null);
  const [solvedDoctorCases, setSolvedDoctorCases] = useState<string[]>([]);
  const rawDoctorCase =
    CODE_DOCTOR_CASES.find((c) => c.yearGroup === selectedDoctorYear) ?? CODE_DOCTOR_CASES[0];
  const activeDoctorCase = useMemo(() => {
    const correctIdx = Math.max(
      0,
      rawDoctorCase.options.findIndex((o) => o.isCorrect)
    );
    const shuffled = shuffleQuestionOptionsDeterministic(
      rawDoctorCase.options.map((o) => o.label),
      correctIdx,
      `codedoctor:${liveStudent.code}:${rawDoctorCase.id}`
    );
    return {
      ...rawDoctorCase,
      options: shuffled.indexMap.map((origIdx) => rawDoctorCase.options[origIdx]),
    };
  }, [rawDoctorCase, liveStudent.code]);
  const earnedStampsCount = profile.codeDoctorStamps ?? 0;

  const handleDiagnoseBug = (optionIdx: number) => {
    setDoctorChoiceIdx(optionIdx);
    const chosen = activeDoctorCase.options[optionIdx];
    const activityKey = `codedoctor_${activeDoctorCase.id}`;
    const alreadySolved =
      solvedDoctorCases.includes(activeDoctorCase.id) || rewardedIds.includes(activityKey);
    if (chosen?.isCorrect && !alreadySolved) {
      setSolvedDoctorCases((prev) => [...prev, activeDoctorCase.id]);
      dataService.updateStudentProfile(liveStudent.code, {
        ...profile,
        codeDoctorStamps: earnedStampsCount + 1,
      });
      dataService.awardActivityReward(liveStudent.code, {
        activityKey,
        label: `Code Doctor: ${activeDoctorCase.title}`,
        coins: 15,
        gems: 1,
        xpBonus: 15,
      });
    }
  };

  // ---- AI Detective State ----
  const [promptRole, setPromptRole] = useState('KS2 Computing Coach');
  const [promptTask, setPromptTask] = useState('explain how loops save time in Scratch');
  const [promptAudience, setPromptAudience] = useState(`${liveStudent.yearGroup} pupils`);
  const [promptConstraint, setPromptConstraint] = useState('in 3 short bullet points with 1 analogy');
  const [factAnswers, setFactAnswers] = useState<Record<string, boolean>>({});

  const factCorrectCount = AI_FACT_CLAIMS.filter(
    (c) => factAnswers[c.id] !== undefined && factAnswers[c.id] === c.isTrue
  ).length;
  const factAnsweredCount = Object.keys(factAnswers).length;

  useEffect(() => {
    if (
      factAnsweredCount === AI_FACT_CLAIMS.length &&
      factCorrectCount >= 5 &&
      !profile.aiFactCheckerEarned
    ) {
      dataService.updateStudentProfile(liveStudent.code, {
        ...profile,
        aiFactCheckerEarned: true,
      });
    }
  }, [factAnsweredCount, factCorrectCount, liveStudent.code, profile]);

  // ---- Tech Minerals & Safe Peer Kudos State ----
  const unearthedMinerals = profile.unearthedMinerals ?? [];
  const handleUnearthMineral = (id: string) => {
    if (unearthedMinerals.includes(id)) return;
    dataService.updateStudentProfile(liveStudent.code, {
      ...profile,
      unearthedMinerals: [...unearthedMinerals, id],
    });
    dataService.awardActivityReward(liveStudent.code, {
      activityKey: `mineral_${id}`,
      label: `Tech Mineral Unearthed (${id})`,
      coins: 10,
      xpBonus: 10,
    });
  };

  const classmates = useMemo(
    () =>
      db.students
        .filter(
          (s) =>
            s.active &&
            s.className === liveStudent.className &&
            s.code !== liveStudent.code
        )
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.students, liveStudent.className, liveStudent.code]
  );

  const [kudosTargetCode, setKudosTargetCode] = useState<string>(classmates[0]?.code ?? '');
  const [kudosMessage, setKudosMessage] = useState<string>(SAFE_KUDOS_PRESETS[0]);
  const [kudosStatus, setKudosStatus] = useState<string | null>(null);

  useEffect(() => {
    if (classmates.length === 0) {
      if (kudosTargetCode !== '') setKudosTargetCode('');
    } else if (!classmates.some((c) => c.code === kudosTargetCode)) {
      setKudosTargetCode(classmates[0].code);
    }
  }, [classmates, kudosTargetCode]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const kudosSentToday = (profile.kudosSentDates ?? []).filter((d) => d === todayIso).length;
  const remainingKudosToday = Math.max(0, 2 - kudosSentToday);

  const handleSendSafeKudos = () => {
    if (remainingKudosToday <= 0) {
      setKudosStatus('You have already sent 2 Kudos Stamps today — come back tomorrow!');
      return;
    }
    const target = classmates.find((c) => c.code === kudosTargetCode);
    if (!target) return;

    const senderFirstName =
      liveStudent.firstName?.trim() ||
      liveStudent.displayName.trim().split(/\s+/)[0] ||
      liveStudent.displayName;

    const newStamp: PeerKudosStamp = {
      id: `kudos_${Date.now()}`,
      stampId: kudosMessage,
      fromFirstName: senderFirstName,
      fromClassName: liveStudent.className,
      sentAt: new Date().toISOString(),
    };

    const targetProfile = sanitiseStudentProfile(target.profile);
    dataService.updateStudentProfile(target.code, {
      ...targetProfile,
      kudosReceived: [newStamp, ...(targetProfile.kudosReceived ?? [])].slice(0, 30),
    });

    dataService.updateStudentProfile(liveStudent.code, {
      ...profile,
      kudosSentDates: [...(profile.kudosSentDates ?? []), todayIso].slice(-20),
    });

    setKudosStatus(`Sent "${kudosMessage}" stamp to ${target.displayName} in Class ${liveStudent.className}!`);
    window.setTimeout(() => setKudosStatus(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Studio Banner & Concise Tab Navigation (2027 Quest never truncates) */}
      <section className="house-card-blue bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <HouseStyleIcon id="digital-creator-pledge" className="h-11 w-11 mt-0.5 hidden sm:block" />
            <div>
              <FourStrandBar className="w-24 mb-1.5" heightClass="h-[2.5px]" />
              <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
                Creative Studio &amp; Qatar Heritage Lab · {liveStudent.yearGroup}
              </p>
              <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-extrabold text-ink-primary">
                Think · Code · Create Studio
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-ink-secondary">
                {activeUnit
                  ? `Showing hands-on studio activities matched to ${activeUnit.title}.`
                  : 'Choose a hands-on Computing activity to practise your skills.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-amber-900">
              Stamps: {earnedStampsCount}
            </span>
            <span className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-emerald-900">
              Minerals: {unearthedMinerals.length}/8
            </span>
            {profile.aiFactCheckerEarned && (
              <span className="inline-flex items-center gap-1 rounded-xl border border-strand-systems bg-blue-50 px-3 py-1.5 text-strand-systems-deep">
                <Award className="h-3.5 w-3.5" />
                AI Fact-Checker
              </span>
            )}
            {profile.cyberSafetyAmbassadorEarned && (
              <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-emerald-900">
                <ShieldCheck className="h-3.5 w-3.5" />
                Safety Ambassador
              </span>
            )}
            {profile.binaryLabMastered && (
              <span className="inline-flex items-center gap-1 rounded-xl border border-blue-300 bg-strand-systems-tint px-3 py-1.5 text-strand-systems-deep">
                <Binary className="h-3.5 w-3.5" />
                Binary Master
              </span>
            )}
          </div>
        </div>

        {activeSubTab === null ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {(
              [
                {
                  id: 'sadu' as const,
                  label: 'Digital Sadu Loom',
                  desc: 'Weave Qatari geometric banners with REPEAT loops.',
                  badge: 'Qatar Heritage',
                  accent: 'border-qatar-maroon/35 bg-[#FFF5F7] text-qatar-maroon',
                  iconBg: 'bg-qatar-maroon text-white',
                  icon: Layers,
                },
                {
                  id: 'quest2027' as const,
                  label: '2027 Heritage Quest',
                  desc: 'Daily warm-up quests for The Witnesses competition.',
                  badge: 'Competition',
                  accent: 'border-strand-data/40 bg-strand-data-tint text-strand-data-deep',
                  iconBg: 'bg-strand-data text-slate-950',
                  icon: Compass,
                },
                {
                  id: 'packets' as const,
                  label: 'Packet Post Office',
                  desc: 'Route data packets safely through the Firewall Shield.',
                  badge: 'Networks',
                  accent: 'border-strand-systems/35 bg-strand-systems-tint text-strand-systems-deep',
                  iconBg: 'bg-strand-systems text-white',
                  icon: Network,
                },
                {
                  id: 'codedoctor' as const,
                  label: 'Code Doctor Clinic',
                  desc: 'Fix broken Year 3–6 code to earn Doctor Stamps.',
                  badge: `${profile.codeDoctorStamps ?? 0} Stamps`,
                  accent: 'border-strand-programming/35 bg-strand-programming-tint text-strand-programming-deep',
                  iconBg: 'bg-strand-programming text-white',
                  icon: Stethoscope,
                },
                {
                  id: 'aidetective' as const,
                  label: 'AI Detective Lab',
                  desc: 'Craft great prompts & spot AI hallucinations.',
                  badge: profile.aiFactCheckerEarned ? 'Badge Earned ✓' : 'Fact-Check',
                  accent: 'border-blue-300 bg-strand-systems-tint/80 text-strand-systems-deep',
                  iconBg: 'bg-strand-systems text-white',
                  icon: SearchCheck,
                },
                {
                  id: 'minerals' as const,
                  label: 'Minerals & Kudos',
                  desc: 'Unearth 8 tech minerals & send kind peer Kudos.',
                  badge: `${unearthedMinerals.length}/8 Found`,
                  accent: 'border-amber-300 bg-amber-50/70 text-amber-950',
                  iconBg: 'bg-amber-600 text-white',
                  icon: Gem,
                },
                {
                  id: 'binary' as const,
                  label: 'Binary & Logic Gates',
                  desc: 'Flip 1s & 0s and test AND / OR / NOT logic gates.',
                  badge: profile.binaryLabMastered ? 'Mastered ✓' : 'Logic Lab',
                  accent: 'border-blue-300 bg-strand-systems-tint/80 text-strand-systems-deep',
                  iconBg: 'bg-strand-systems text-white',
                  icon: Binary,
                },
                {
                  id: 'cyber' as const,
                  label: 'Cyber Escape Room',
                  desc: 'Solve 5 digital safety puzzles to unlock the vault.',
                  badge: profile.cyberSafetyAmbassadorEarned ? 'Ambassador ✓' : 'E-Safety',
                  accent: 'border-strand-media/35 bg-strand-media-tint text-strand-media-deep',
                  iconBg: 'bg-strand-media text-white',
                  icon: ShieldCheck,
                },
              ] as const
            )
              .filter((card) => relevantStudioTabs.includes(card.id))
              .map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveSubTab(card.id)}
                  className={`group flex flex-col justify-between gap-3 rounded-2xl border-2 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md min-h-[144px] ${card.accent}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-xs ${card.iconBg}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-white/90 px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-800 border border-slate-200">
                      {card.badge}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-sm sm:text-base font-extrabold text-ink-primary group-hover:text-strand-systems transition-colors">
                      {card.label}
                    </h3>
                    <p className="text-xs text-slate-600 leading-snug">{card.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setActiveSubTab(null)}
              className="studio-btn-secondary min-h-[44px] text-xs px-3.5"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to All 8 Studios
            </button>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'sadu' as const, label: 'Sadu Loom' },
                  { id: 'quest2027' as const, label: '2027 Quest' },
                  { id: 'packets' as const, label: 'Packet Post' },
                  { id: 'codedoctor' as const, label: 'Code Doctor' },
                  { id: 'aidetective' as const, label: 'AI Detective' },
                  { id: 'minerals' as const, label: 'Minerals' },
                  { id: 'binary' as const, label: 'Binary' },
                  { id: 'cyber' as const, label: 'Cyber' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveSubTab(t.id)}
                  className={`min-h-[44px] rounded-lg px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                    activeSubTab === t.id
                      ? 'bg-strand-systems text-white'
                      : 'bg-canvas text-slate-700 hover:bg-strand-systems-tint'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ==================================================================
          TAB 1: DIGITAL SADU PATTERN LOOM
          ================================================================== */}
      {activeSubTab === 'sadu' && (
        <section className="studio-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink-primary">
                Digital Sadu Pattern Loom (Qatar Textile Loops)
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Use computational <strong>REPEAT</strong> loops and mirror symmetry to weave a traditional Qatari Al-Sadu geometric banner.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setWeaveStep(1)}
                className="studio-btn-secondary text-xs px-3 py-2"
              >
                <Play className="h-3.5 w-3.5" />
                Animate Weave
              </button>
              <button
                type="button"
                onClick={handleDownloadSaduSvg}
                className="studio-btn-secondary text-xs px-3 py-2"
              >
                <Download className="h-3.5 w-3.5" />
                Download SVG
              </button>
              <button
                type="button"
                onClick={handleSetSaduProfileBanner}
                className="studio-btn-primary text-xs px-3.5 py-2"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Set as Profile Banner
              </button>
            </div>
          </div>

          {saduBannerNotice && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                {saduBannerNotice}
              </span>
              {onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="underline font-extrabold text-strand-systems"
                >
                  View on My Profile →
                </button>
              )}
            </div>
          )}

          {/* Live Loom Preview */}
          <div className="overflow-hidden rounded-2xl border-2 border-qatar-maroon/35 bg-[#FAF7F0] p-3 shadow-inner">
            <img
              src={saduDataUrl}
              alt="Woven Digital Sadu Pattern preview"
              loading="lazy"
              decoding="async"
              className="w-full h-36 sm:h-44 object-cover rounded-xl border border-slate-200"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-bold text-slate-600">
              <span>
                REPEAT {saduRepeats} [ WEAVE({saduMotif.toUpperCase()})
                {saduMirror ? ' · MIRROR_SYMMETRY(ON)' : ''} ]
              </span>
              <span>{weaveStep !== null ? `Weaving column ${weaveStep} of ${saduRepeats}…` : 'Ready'}</span>
            </div>
          </div>

          {/* Loom Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="studio-panel p-4 space-y-3">
              <label htmlFor="sadu-repeat-range" className="block text-xs font-extrabold text-ink-primary">
                Repeat Loop Count: <span className="font-mono text-strand-systems">{saduRepeats}×</span>
              </label>
              <input
                id="sadu-repeat-range"
                type="range"
                min={2}
                max={8}
                value={saduRepeats}
                onChange={(e) => setSaduRepeats(Number(e.target.value))}
                className="w-full accent-[#8A1538]"
              />
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={saduMirror}
                  onChange={(e) => setSaduMirror(e.target.checked)}
                  className="h-4 w-4 rounded accent-strand-systems"
                />
                Mirror Symmetry (Alternating Reflection)
              </label>
            </div>

            <div className="studio-panel p-4 space-y-2">
              <div className="text-xs font-extrabold text-ink-primary">Motif Shape</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'diamond', label: 'Al-Sadu Diamond' },
                    { id: 'chevron', label: 'Desert Chevron' },
                    { id: 'tent', label: 'Bedouin Tent' },
                    { id: 'wave', label: 'Arabian Wave' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSaduMotif(m.id)}
                    className={`rounded-lg border px-2 py-1.5 text-xs font-bold ${
                      saduMotif === m.id
                        ? 'border-qatar-maroon bg-qatar-maroon text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="studio-panel p-4 space-y-2.5">
              <div className="text-xs font-extrabold text-ink-primary">Traditional Yarn Palette</div>
              <div className="space-y-1.5 text-xs font-bold text-slate-600">
                <div className="flex items-center justify-between gap-2">
                  <span>Primary Yarn:</span>
                  <div className="flex gap-1">
                    {SADU_YARNS.map((y) => (
                      <button
                        key={`p-${y.id}`}
                        type="button"
                        onClick={() => setSaduPrimary(y.hex)}
                        title={y.label}
                        className={`h-6 w-6 rounded-full border-2 ${
                          saduPrimary === y.hex ? 'border-ink-primary scale-110' : 'border-white'
                        }`}
                        style={{ backgroundColor: y.hex }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Accent Yarn:</span>
                  <div className="flex gap-1">
                    {SADU_YARNS.map((y) => (
                      <button
                        key={`s-${y.id}`}
                        type="button"
                        onClick={() => setSaduSecondary(y.hex)}
                        title={y.label}
                        className={`h-6 w-6 rounded-full border-2 ${
                          saduSecondary === y.hex ? 'border-ink-primary scale-110' : 'border-white'
                        }`}
                        style={{ backgroundColor: y.hex }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Warp Backdrop:</span>
                  <div className="flex gap-1">
                    {[SADU_YARNS[3], SADU_YARNS[2], SADU_YARNS[0]].map((y) => (
                      <button
                        key={`bg-${y.id}`}
                        type="button"
                        onClick={() => setSaduBg(y.hex)}
                        title={y.label}
                        className={`h-6 w-6 rounded-full border-2 ${
                          saduBg === y.hex ? 'border-strand-systems scale-110' : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: y.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================================================================
          TAB 2: 2027 COMPETITION CORNER ("THE WITNESSES")
          ================================================================== */}
      {activeSubTab === 'quest2027' && (
        <section className="studio-card overflow-hidden">
          <div className="bg-gradient-to-r from-[#8A1538] via-strand-systems-deep to-strand-programming p-6 text-white space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              2027 Competition Corner · NIS West Bay
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
              The Witnesses: A Digital Journey Through Heritage
            </h2>
            <p className="max-w-2xl text-xs sm:text-sm text-blue-50 leading-relaxed">
              Prepare your storytelling, digital media, coding, and safe research skills for the 2027 Computing &amp; Heritage Challenge!
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <a
                href="https://niswbcc.ai.studio"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-ink-primary shadow-sm hover:bg-amber-50 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5 text-strand-systems" />
                Visit Official NISWB Competition Hub (niswbcc.ai.studio)
              </a>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Campus Readiness Bar */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-emerald-950">
                <span>NIS West Bay Campus Readiness Bar</span>
                <span className="font-mono text-emerald-700">{readinessPct}% Ready</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-white border border-emerald-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-strand-systems via-strand-programming to-strand-data transition-all"
                  style={{ width: `${readinessPct}%` }}
                />
              </div>
            </div>

            {/* Year 3–6 Daily Warm-Up Quests */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-extrabold text-ink-primary">
                  Year 3–6 Daily Warm-Up Quests
                </h3>
                <div className="flex gap-1.5">
                  {(['Year 3', 'Year 4', 'Year 5', 'Year 6'] as const).map((yg) => (
                    <button
                      key={yg}
                      type="button"
                      onClick={() => setQuestYear(yg)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                        questYear === yg
                          ? 'border-strand-systems bg-strand-systems text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {yg}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {QUEST_2027_TASKS[questYear].map((q) => {
                  const done = checkedQuests.includes(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        if (done) return;
                        setLocalCheckedQuests((prev) =>
                          prev.includes(q.id) ? prev : [...prev, q.id]
                        );
                        dataService.awardActivityReward(liveStudent.code, {
                          activityKey: `quest2027_${q.id}`,
                          label: `2027 Heritage Quest: ${q.title}`,
                          coins: 15,
                          xpBonus: 15,
                        });
                      }}
                      className={`text-left rounded-xl border-2 p-4 transition-all space-y-1.5 ${
                        done
                          ? 'border-strand-programming bg-emerald-50/70'
                          : 'border-slate-200 bg-canvas hover:border-strand-systems/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-ink-primary">
                          {q.title}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${
                            done ? 'bg-strand-programming text-white' : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          {done ? <Check className="h-3 w-3" /> : null}
                          {done ? 'Warm-Up Done' : 'Tap to Complete'}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-ink-secondary">{q.prompt}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================================================================
          TAB 3: PACKET POST OFFICE (NETWORK ROUTING & FIREWALL SHIELD GAME)
          ================================================================== */}
      {activeSubTab === 'packets' && (
        <section className="studio-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink-primary">
                Packet Post Office · Network Router &amp; Firewall Shield
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Send safe classroom packets to the right destination and activate your <strong>Firewall Shield</strong> to block dangerous threats!
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs font-extrabold">
              <span className="rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-strand-systems-deep">
                Score: {packetScore}
              </span>
              <span className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-amber-900">
                Best: {Math.max(packetBestScore, packetScore)}
              </span>
              <span className="rounded-lg bg-strand-media-tint border border-red-200 px-2.5 py-1 text-strand-media-deep">
                Shields: {'♥'.repeat(packetLives) || '0'}
              </span>
            </div>
          </div>

          {packetFinished ? (
            <div className="rounded-2xl border-2 border-strand-programming bg-emerald-50/70 p-6 text-center space-y-3">
              <Shield className="h-10 w-10 text-strand-programming mx-auto" />
              <h3 className="font-display text-xl font-extrabold text-ink-primary">
                Shift Complete! Network Score: {packetScore} pts
              </h3>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Your best score and bonus Points have been saved to your Computing profile!
              </p>
              <button
                type="button"
                onClick={resetPacketGame}
                className="studio-btn-primary text-xs px-4 py-2"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Play Another Shift
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-strand-systems bg-blue-50/40 p-5 text-center space-y-2">
                <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
                  Incoming Packet {packetIdx + 1} of {PACKET_DECK.length}
                </span>
                <h3 className="font-display text-xl font-extrabold text-ink-primary">
                  {PACKET_DECK[packetIdx].label}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-ink-secondary">
                  {PACKET_DECK[packetIdx].detail}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleRoutePacket('web')}
                  className="rounded-xl border-2 border-strand-systems bg-white p-3.5 text-center hover:bg-blue-50 transition-colors"
                >
                  <div className="font-display text-sm font-extrabold text-strand-systems-deep">Web Server</div>
                  <div className="mt-0.5 text-xs text-slate-500">Safe HTTPS Sites</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoutePacket('switch')}
                  className="rounded-xl border-2 border-strand-programming bg-white p-3.5 text-center hover:bg-emerald-50 transition-colors"
                >
                  <div className="font-display text-sm font-extrabold text-strand-programming-deep">School Switch</div>
                  <div className="mt-0.5 text-xs text-slate-500">Lab PC-to-PC</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoutePacket('printer')}
                  className="rounded-xl border-2 border-strand-data bg-white p-3.5 text-center hover:bg-amber-50 transition-colors"
                >
                  <div className="font-display text-sm font-extrabold text-amber-900">Lab Printer</div>
                  <div className="mt-0.5 text-xs text-slate-500">PDF &amp; A4 Print Jobs</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoutePacket('firewall')}
                  className="rounded-xl border-2 border-strand-media bg-strand-media-tint p-3.5 text-center hover:bg-strand-media-tint transition-colors"
                >
                  <div className="inline-flex items-center justify-center gap-1 font-display text-sm font-extrabold text-strand-media-deep">
                    <ShieldAlert className="h-4 w-4" />
                    Firewall Shield
                  </div>
                  <div className="mt-0.5 text-xs text-strand-media-deep">Block Threats!</div>
                </button>
              </div>
            </div>
          )}

          {packetFeedback && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
                packetFeedback.ok
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-red-300 bg-strand-media-tint text-strand-media-deep'
              }`}
            >
              {packetFeedback.text}
            </div>
          )}
        </section>
      )}

      {/* ==================================================================
          TAB 4: CODE DOCTOR DEBUGGING CLIPBOARD
          ================================================================== */}
      {activeSubTab === 'codedoctor' && (
        <section className="studio-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink-primary">
                Code Doctor · KS2 Debugging Clipboard
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Read the symptom, inspect the buggy code lines, and prescribe the exact fix to earn your Code Doctor Stamps!
              </p>
            </div>
            <div className="flex gap-1.5">
              {CODE_DOCTOR_CASES.map((c) => {
                const stamped = solvedDoctorCases.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedDoctorYear(c.yearGroup);
                      setDoctorChoiceIdx(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      selectedDoctorYear === c.yearGroup
                        ? 'border-strand-programming bg-strand-programming text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {stamped && <Check className="h-3 w-3" />}
                    {c.yearGroup}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border-2 border-slate-200 bg-slate-900 p-4 text-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
                  <Bug className="h-4 w-4" />
                  Case File: {activeDoctorCase.title}
                </span>
                {solvedDoctorCases.includes(activeDoctorCase.id) && (
                  <span className="rounded-md bg-emerald-500/20 border border-emerald-400 px-2 py-0.5 text-xs font-extrabold text-emerald-200">
                    ✓ Stamp Earned
                  </span>
                )}
              </div>
              <p className="rounded-xl bg-white/10 p-3 text-xs text-blue-100 leading-relaxed">
                <strong>Symptom:</strong> {activeDoctorCase.symptom}
              </p>
              <pre className="rounded-xl bg-black/40 p-3 font-mono text-xs leading-relaxed text-emerald-300 overflow-x-auto">
                {activeDoctorCase.codeLines.join('\n')}
              </pre>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Choose the Right Cure:
              </div>
              {activeDoctorCase.options.map((opt, idx) => {
                const selected = doctorChoiceIdx === idx;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => handleDiagnoseBug(idx)}
                    className={`w-full text-left rounded-xl border-2 p-3.5 text-xs font-bold transition-all ${
                      selected
                        ? opt.isCorrect
                          ? 'border-strand-programming bg-emerald-50 text-emerald-950'
                          : 'border-strand-media bg-strand-media-tint text-strand-media-deep'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-strand-systems'
                    }`}
                  >
                    <div>{opt.label}</div>
                    {selected && (
                      <p className="mt-1.5 font-medium text-xs leading-relaxed">
                        {opt.explanation}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ==================================================================
          TAB 5: AI DETECTIVE LAB (PROMPT CHEF + FACT OR HALLUCINATION)
          ================================================================== */}
      {activeSubTab === 'aidetective' && (
        <div className="space-y-5">
          {/* Prompt Chef */}
          <section className="studio-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink-primary">
                Prompt Chef · Recipe for Clear AI Prompts
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Compare a vague 3-word prompt with a structured <strong>Role + Task + Audience + Constraint</strong> prompt!
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-strand-systems mb-1">1. Role</label>
                <input aria-label="1. Role"
                  type="text"
                  value={promptRole}
                  onChange={(e) => setPromptRole(e.target.value)}
                  className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-strand-programming mb-1">2. Task</label>
                <input aria-label="2. Task"
                  type="text"
                  value={promptTask}
                  onChange={(e) => setPromptTask(e.target.value)}
                  className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-strand-data-deep mb-1">3. Audience</label>
                <input aria-label="3. Audience"
                  type="text"
                  value={promptAudience}
                  onChange={(e) => setPromptAudience(e.target.value)}
                  className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-strand-media mb-1">4. Constraint</label>
                <input aria-label="4. Constraint"
                  type="text"
                  value={promptConstraint}
                  onChange={(e) => setPromptConstraint(e.target.value)}
                  className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-red-200 bg-strand-media-tint/60 p-4 space-y-1">
                <div className="text-xs font-extrabold uppercase text-strand-media-deep">Vague Prompt (Weak)</div>
                <p className="font-mono text-xs text-strand-media-deep">“tell me loops”</p>
                <p className="text-xs text-strand-media-deep">Missing context, age level, and format — AI has to guess!</p>
              </div>
              <div className="rounded-xl border-2 border-strand-programming bg-emerald-50/70 p-4 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-emerald-900">
                  <Wand2 className="h-3.5 w-3.5" />
                  Chef-Grade Structured Prompt (Strong)
                </div>
                <p className="font-mono text-xs text-emerald-950 leading-relaxed">
                  “Act as a {promptRole || 'Computing teacher'}. Please {promptTask || 'explain loops'} for{' '}
                  {promptAudience || 'KS2 pupils'}, {promptConstraint || 'in 3 short steps'}.”
                </p>
              </div>
            </div>
          </section>

          {/* Fact or Hallucination? 6-Claim Verifier */}
          <section className="studio-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-ink-primary">
                  Fact or Hallucination? (6-Claim AI Verifier)
                </h2>
                <p className="text-xs sm:text-sm text-ink-secondary">
                  AI sometimes invents confident-sounding mistakes called <strong>hallucinations</strong>. Score 5/6 or higher to earn your AI Fact-Checker Badge!
                </p>
              </div>
              <span className="rounded-xl border border-strand-systems/30 bg-blue-50 px-3 py-1.5 font-mono text-xs font-extrabold text-strand-systems-deep">
                Verified: {factCorrectCount} / {AI_FACT_CLAIMS.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {AI_FACT_CLAIMS.map((item) => {
                const chosen = factAnswers[item.id];
                const answered = chosen !== undefined;
                const isRight = answered && chosen === item.isTrue;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border-2 p-4 space-y-2.5 ${
                      !answered
                        ? 'border-slate-200 bg-canvas'
                        : isRight
                          ? 'border-strand-programming bg-emerald-50/60'
                          : 'border-strand-media bg-strand-media-tint/60'
                    }`}
                  >
                    <p className="text-xs sm:text-sm font-bold text-ink-primary leading-snug">
                      “{item.claim}”
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFactAnswers((prev) => ({ ...prev, [item.id]: true }))}
                        className={`rounded-lg border px-3 py-1 text-xs font-extrabold ${
                          chosen === true
                            ? 'border-strand-programming bg-strand-programming text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        True Fact
                      </button>
                      <button
                        type="button"
                        onClick={() => setFactAnswers((prev) => ({ ...prev, [item.id]: false }))}
                        className={`rounded-lg border px-3 py-1 text-xs font-extrabold ${
                          chosen === false
                            ? 'border-strand-media bg-strand-media text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-strand-media-tint'
                        }`}
                      >
                        AI Hallucination
                      </button>
                    </div>
                    {answered && (
                      <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                        {isRight ? '✓ ' : '✗ '}
                        {item.reason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================================================================
          TAB 6: TECH MINERAL & FOSSIL CASE + SAFE PEER KUDOS STAMPS
          ================================================================== */}
      {activeSubTab === 'minerals' && (
        <div className="space-y-5">
          {/* Tech Mineral & Fossil Case */}
          <section className="studio-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-ink-primary">
                  Tech Mineral &amp; Fossil Display Case ({unearthedMinerals.length}/8 Unearthed)
                </h2>
                <p className="text-xs sm:text-sm text-ink-secondary">
                  Tap each specimen to unearth how real Earth minerals power every computer, microchip, and cable in our lab!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {TECH_MINERALS.map((m) => {
                const found = unearthedMinerals.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleUnearthMineral(m.id)}
                    className={`text-left rounded-xl border-2 p-4 transition-all space-y-2 ${
                      found
                        ? 'border-strand-systems/50 bg-white shadow-xs'
                        : 'border-dashed border-slate-300 bg-canvas hover:border-strand-systems'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border font-bold text-white shadow-xs"
                        style={{ backgroundColor: m.accent, borderColor: m.color }}
                      >
                        <Gem className="h-4 w-4" />
                      </span>
                      <span className="font-mono text-xs font-extrabold uppercase text-slate-500">
                        {found ? 'Unearthed ✓' : 'Tap to Dig'}
                      </span>
                    </div>
                    <div>
                      <div className="font-display text-sm font-extrabold text-ink-primary">{m.name}</div>
                      <div className="text-xs font-bold text-strand-systems">{m.role}</div>
                    </div>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {found ? m.fact : 'Tap this specimen card to discover its hidden role in Computing hardware.'}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Safe Peer Kudos Stamps (Zero Free-Text Chat · Max 2/Day · Same Class Only) */}
          <section className="studio-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-ink-primary inline-flex items-center gap-2">
                  <HeartHandshake className="h-5 w-5 text-strand-programming" />
                  Safe Peer Kudos Stamps (Class {liveStudent.className} Only)
                </h2>
                <p className="text-xs sm:text-sm text-ink-secondary">
                  Send a preset encouraging Computing stamp to a classmate in <strong>Class {liveStudent.className}</strong>. Zero free-text chat · max 2 stamps per day.
                </p>
              </div>
              <span className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-mono text-xs font-extrabold text-emerald-900">
                {remainingKudosToday} / 2 left today
              </span>
            </div>

            {classmates.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-canvas p-4 text-xs text-slate-600">
                No other active classmates are listed in Class {liveStudent.className} yet. Once your teacher imports the class roster, you can celebrate classmates with preset Kudos stamps!
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                  <label htmlFor="kudos-classmate" className="block text-xs font-bold text-slate-700 mb-1">
                    Class {liveStudent.className} Classmate
                  </label>
                  <PrismSelect
                    id="kudos-classmate"
                    value={kudosTargetCode}
                    onChange={(e) => setKudosTargetCode(e.target.value)}
                    className="studio-input w-full py-2 px-3 text-xs font-semibold"
                  >
                    {classmates.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.displayName}
                      </option>
                    ))}
                  </PrismSelect>
                </div>

                <div>
                  <label htmlFor="kudos-preset" className="block text-xs font-bold text-slate-700 mb-1">
                    Preset Kind Stamp
                  </label>
                  <PrismSelect
                    id="kudos-preset"
                    value={kudosMessage}
                    onChange={(e) => setKudosMessage(e.target.value)}
                    className="studio-input w-full py-2 px-3 text-xs font-semibold"
                  >
                    {SAFE_KUDOS_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        ★ {preset}
                      </option>
                    ))}
                  </PrismSelect>
                </div>

                <button
                  type="button"
                  disabled={remainingKudosToday <= 0}
                  onClick={handleSendSafeKudos}
                  className="studio-btn-primary h-10 text-xs px-4 disabled:opacity-45"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Send Kudos Stamp
                </button>
              </div>
            )}

            {kudosStatus && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
                {kudosStatus}
              </div>
            )}

            {(profile.kudosReceived?.length ?? 0) > 0 && (
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="text-xs font-extrabold text-slate-700">
                  Kudos Stamps You’ve Received ({profile.kudosReceived?.length ?? 0})
                </div>
                <div className="flex flex-wrap gap-2">
                  {(profile.kudosReceived ?? []).slice(0, 8).map((k) => (
                    <span
                      key={k.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-strand-data/45 bg-strand-data-tint px-3 py-1.5 text-xs font-bold text-strand-data-deep"
                    >
                      <Star className="h-3.5 w-3.5 shrink-0 fill-strand-data text-strand-data-deep" />
                      <span>{k.stampId}</span>
                      <span className="font-normal text-strand-data-deep/80">from {k.fromFirstName}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ============================================================
          TAB 7: BINARY & LOGIC GATE LAB
          ============================================================ */}
      {activeSubTab === 'binary' && <BinaryAndLogicGateLab student={liveStudent} />}

      {/* ============================================================
          TAB 8: CYBER-SAFETY ESCAPE ROOM
          ============================================================ */}
      {activeSubTab === 'cyber' && <CyberSafetyEscapeRoom student={liveStudent} />}

      {/* 1-Click Submit Creative Studio Creation to Mr. Mohammed Omar */}
      {activeSubTab !== null && (
        <QuickSubmitWorkBar
          student={liveStudent}
          unitId="creative-studio"
          lessonId={`studio-${activeSubTab}`}
          lessonTitle={`Creative Studio · ${
            activeSubTab === 'sadu'
              ? 'Digital Sadu Loom'
              : activeSubTab === 'quest2027'
                ? '2027 Heritage Quest'
                : activeSubTab === 'packets'
                  ? 'Packet Post Office'
                  : activeSubTab === 'codedoctor'
                    ? 'Code Doctor'
                    : activeSubTab === 'aidetective'
                      ? 'AI Detective Lab'
                      : activeSubTab === 'minerals'
                        ? 'Tech Minerals & Kudos'
                        : activeSubTab === 'binary'
                          ? 'Binary & Logic Gates'
                          : 'Cyber Escape Room'
          }`}
          toolName="Creative Studio"
        />
      )}
    </div>
  );
}
