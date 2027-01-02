import {
  Award,
  Binary,
  CheckCircle2,
  Cpu,
  KeyRound,
  Lock,
  LockOpen,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { FourStrandBar, HouseStyleIcon } from '../shared/SchoolBrandMark';

type LogicGateType = 'AND' | 'OR' | 'NOT';

const PIXEL_PRESETS: Record<string, number[][]> = {
  Heart: [
    [0, 1, 1, 0, 0, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 0, 0, 1, 1, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  Rocket: [
    [0, 0, 0, 1, 1, 0, 0, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 0, 1, 0, 0, 1, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 0, 1, 1, 0, 1, 1],
    [1, 0, 0, 1, 1, 0, 0, 1],
    [0, 0, 1, 0, 0, 1, 0, 0],
  ],
  Smiley: [
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 1, 0, 0, 0, 0, 1, 0],
    [1, 0, 1, 0, 0, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 1, 0, 0, 1, 0, 1],
    [1, 0, 0, 1, 1, 0, 0, 1],
    [0, 1, 0, 0, 0, 0, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
  ],
  Microbit: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 0, 1, 1, 0, 1, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 0, 0, 0, 0, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
};

function buildBinaryPixelSvg(grid: number[][]): string {
  const cell = 18;
  const pad = 8;
  const size = 8 * cell + pad * 2;
  const rects: string[] = [
    `<rect x="0" y="0" width="${size}" height="${size}" rx="12" fill="#0F172A" />`,
  ];
  grid.forEach((row, r) => {
    row.forEach((val, c) => {
      const x = pad + c * cell;
      const y = pad + r * cell;
      rects.push(
        `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${
          val ? '#34D399' : '#1E293B'
        }" />`
      );
    });
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${rects.join('')}</svg>`;
}

export function BinaryAndLogicGateLab({ student }: { student: Student }) {
  const [gate, setGate] = useState<LogicGateType>('AND');
  const [inputA, setInputA] = useState<0 | 1>(1);
  const [inputB, setInputB] = useState<0 | 1>(0);

  const [grid, setGrid] = useState<number[][]>(() =>
    PIXEL_PRESETS.Heart.map((row) => [...row])
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const output: 0 | 1 = useMemo(() => {
    if (gate === 'AND') return inputA === 1 && inputB === 1 ? 1 : 0;
    if (gate === 'OR') return inputA === 1 || inputB === 1 ? 1 : 0;
    return inputA === 1 ? 0 : 1;
  }, [gate, inputA, inputB]);

  const togglePixel = (r: number, c: number) => {
    setGrid((prev) =>
      prev.map((row, ri) =>
        ri === r ? row.map((v, ci) => (ci === c ? (v ? 0 : 1) : v)) : row
      )
    );
  };

  const totalOnes = useMemo(
    () => grid.reduce((acc, row) => acc + row.filter((v) => v === 1).length, 0),
    [grid]
  );

  const handleSavePortfolioSnapshot = () => {
    const svg = buildBinaryPixelSvg(grid);
    dataService.updateStudentProfile(student.code, {
      ...(student.profile ?? {}),
      binaryLabMastered: true,
    });
    dataService.appendPupilEvidenceSnapshot(student.code, {
      kind: 'simulator',
      title: `8×8 Binary Pixel Art (${totalOnes} lit bits · ${gate} Gate)`,
      summary: `Coded 64 binary bits (0s & 1s) and tested ${gate} logic gate (A=${inputA}${
        gate === 'NOT' ? '' : `, B=${inputB}`
      } → Output=${output}).`,
      dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    });
    dataService.awardActivityReward(student.code, {
      activityKey: 'binary_pixel_art',
      label: 'Binary Pixel Art & Logic Lab',
      coins: 20,
      gems: 1,
      xpBonus: 20,
    });
    setSavedMsg('Saved to your Computing Evidence Portfolio & unlocked Binary Master badge!');
    window.setTimeout(() => setSavedMsg(null), 4000);
  };

  const truthRows =
    gate === 'NOT'
      ? [
          { a: 0, b: null as number | null, out: 1 },
          { a: 1, b: null as number | null, out: 0 },
        ]
      : [
          { a: 0, b: 0, out: 0 },
          { a: 0, b: 1, out: gate === 'OR' ? 1 : 0 },
          { a: 1, b: 0, out: gate === 'OR' ? 1 : 0 },
          { a: 1, b: 1, out: 1 },
        ];

  return (
    <div className="space-y-6">
      <div className="house-card-blue bg-white p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <HouseStyleIcon id="microbit-matrix" className="h-11 w-11 mt-0.5 hidden sm:block" />
          <div>
            <FourStrandBar className="w-24 mb-1.5" heightClass="h-[2.5px]" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-systems px-2.5 py-0.5 text-xs font-black text-white">
              <Binary className="h-3 w-3" />
              Binary &amp; Logic Gate Lab · KS2 Computer Science
            </span>
            <h3 className="mt-1 font-display text-xl font-extrabold text-ink-primary">
              Build Logic Circuits &amp; Paint with 0s and 1s
            </h3>
            <p className="text-xs text-ink-secondary">
              Every picture, sound, and game inside a computer runs on tiny switches called bits (0 = OFF, 1 = ON).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSavePortfolioSnapshot}
          className="studio-btn-primary text-xs px-4 py-2 shrink-0"
        >
          <Save className="h-3.5 w-3.5" />
          Save Snapshot to Portfolio
        </button>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Part 1: Interactive Logic Gate Simulator */}
        <div className="studio-card p-5 space-y-4 bg-white">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Cpu className="h-4 w-4 text-strand-systems" />
              1. Interactive Logic Gate Tester
            </h4>
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(['AND', 'OR', 'NOT'] as LogicGateType[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGate(g)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-black transition-colors ${
                    gate === g ? 'bg-strand-systems text-white' : 'text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Circuit Board */}
          <div className="rounded-2xl border-2 border-slate-900 bg-slate-950 p-4 text-white">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setInputA((v) => (v === 1 ? 0 : 1))}
                  className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 font-mono text-xs font-black transition-all ${
                    inputA === 1
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  <span>Input A:</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-sm">{inputA}</span>
                </button>
                {gate !== 'NOT' && (
                  <button
                    type="button"
                    onClick={() => setInputB((v) => (v === 1 ? 0 : 1))}
                    className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 font-mono text-xs font-black transition-all ${
                      inputB === 1
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    <span>Input B:</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-sm">{inputB}</span>
                  </button>
                )}
              </div>

              {/* Gate Chip */}
              <div className="flex flex-col items-center">
                <div className="rounded-2xl border-2 border-blue-400 bg-blue-600/25 px-5 py-3 text-center">
                  <div className="font-mono text-lg font-black text-blue-200">{gate}</div>
                  <div className="text-xs font-bold text-blue-300">GATE</div>
                </div>
              </div>

              {/* Glowing Output LED */}
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-full border-4 font-mono text-xl font-black transition-all ${
                    output === 1
                      ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.75)]'
                      : 'border-slate-700 bg-slate-900 text-slate-500'
                  }`}
                >
                  {output}
                </div>
                <span className="font-mono text-xs font-bold text-slate-300">
                  {output === 1 ? 'LED ON' : 'LED OFF'}
                </span>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-300">
              {gate === 'AND'
                ? 'AND rule: Output is 1 ONLY when BOTH Input A and Input B are 1.'
                : gate === 'OR'
                  ? 'OR rule: Output is 1 when Input A OR Input B (or both) is 1.'
                  : 'NOT rule: Flips (inverts) Input A — 1 becomes 0 and 0 becomes 1.'}
            </p>
          </div>

          {/* Live Highlighted Truth Table */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-center font-mono text-xs">
              <thead className="bg-slate-100 text-xs font-black text-slate-600">
                <tr>
                  <th className="py-1.5">Input A</th>
                  {gate !== 'NOT' && <th className="py-1.5">Input B</th>}
                  <th className="py-1.5">Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {truthRows.map((row, idx) => {
                  const active =
                    row.a === inputA && (gate === 'NOT' || row.b === inputB);
                  return (
                    <tr
                      key={idx}
                      className={active ? 'bg-amber-50 font-black text-slate-950' : 'text-slate-600'}
                    >
                      <td className="py-1.5">{row.a}</td>
                      {gate !== 'NOT' && <td className="py-1.5">{row.b}</td>}
                      <td className="py-1.5">
                        <span
                          className={`inline-block rounded px-2 py-0.5 ${
                            row.out === 1
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {row.out}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Part 2: 8x8 Binary Pixel-Art Decoder */}
        <div className="studio-card p-5 space-y-4 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-strand-programming" />
              2. 8×8 Binary Pixel-Art Decoder
            </h4>
            <div className="flex flex-wrap items-center gap-1">
              {Object.keys(PIXEL_PRESETS).map((presetName) => (
                <button
                  key={presetName}
                  type="button"
                  onClick={() =>
                    setGrid(PIXEL_PRESETS[presetName].map((row) => [...row]))
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  {presetName}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setGrid(Array.from({ length: 8 }, () => Array(8).fill(0)))}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
                title="Clear all pixels to 0"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {grid.map((row, r) => {
              const binaryStr = row.join('');
              const decimalVal = parseInt(binaryStr, 2);
              return (
                <div key={r} className="flex items-center gap-2">
                  <div className="grid grid-cols-8 gap-1 flex-1">
                    {row.map((cell, c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => togglePixel(r, c)}
                        aria-label={`Row ${r + 1} Column ${c + 1} bit ${cell}`}
                        className={`aspect-square rounded-md border font-mono text-xs font-black transition-all ${
                          cell === 1
                            ? 'border-emerald-600 bg-emerald-500 text-white shadow-xs'
                            : 'border-slate-300 bg-slate-100 text-slate-400 hover:bg-slate-200'
                        }`}
                      >
                        {cell}
                      </button>
                    ))}
                  </div>
                  <div className="w-24 shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs font-bold text-slate-700 text-right">
                    <div>{binaryStr}</div>
                    <div className="text-xs text-slate-600">Dec: {decimalVal}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-600">
            Click any square to toggle between <strong className="font-mono">0</strong> (off) and{' '}
            <strong className="font-mono">1</strong> (lit). Each 8-bit row forms 1 computer <strong>byte</strong> (0–255)!
          </p>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// CYBER-SAFETY ESCAPE ROOM (4 LOCKS -> ONLINE SAFETY AMBASSADOR BADGE)
// ============================================================================
export function CyberSafetyEscapeRoom({ student }: { student: Student }) {
  const [lock1Solved, setLock1Solved] = useState(false);
  const [lock1Feedback, setLock1Feedback] = useState<string | null>(null);

  const [testPassphrase, setTestPassphrase] = useState('');
  const [lock2Solved, setLock2Solved] = useState(false);

  const [lock3Solved, setLock3Solved] = useState(false);
  const [lock3Feedback, setLock3Feedback] = useState<string | null>(null);

  const [lock4Solved, setLock4Solved] = useState(false);
  const [lock4Feedback, setLock4Feedback] = useState<string | null>(null);

  const [localClaimed, setLocalClaimed] = useState(false);
  const badgeClaimed = Boolean(student.profile?.cyberSafetyAmbassadorEarned) || localClaimed;

  const passChecks = useMemo(() => {
    const len = testPassphrase.length >= 10;
    const upper = /[A-Z]/.test(testPassphrase);
    const num = /[0-9]/.test(testPassphrase);
    const sym = /[^A-Za-z0-9]/.test(testPassphrase);
    const score = [len, upper, num, sym].filter(Boolean).length;
    return { len, upper, num, sym, score };
  }, [testPassphrase]);

  const unlockedCount = [lock1Solved, lock2Solved, lock3Solved, lock4Solved].filter(Boolean).length;
  const allSolved = unlockedCount === 4;

  const handleClaimAmbassador = () => {
    dataService.updateStudentProfile(student.code, {
      ...(student.profile ?? {}),
      cyberSafetyAmbassadorEarned: true,
    });
    dataService.appendPupilEvidenceSnapshot(student.code, {
      kind: 'badge',
      title: 'Online Safety Ambassador — 4/4 Cyber Locks Cracked',
      summary:
        'Mastered Phishing Detection, Strong Passphrase Crafting, App Privacy Permissions, and Respectful Image Copyright.',
    });
    dataService.awardActivityReward(student.code, {
      activityKey: 'cyber_safety_ambassador',
      label: 'Cyber Safety Ambassador Escape Room',
      coins: 30,
      gems: 2,
      xpBonus: 30,
    });
    setLocalClaimed(true);
  };

  return (
    <div className="space-y-5">
      <div className="house-card-green bg-white p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <HouseStyleIcon id="cyber-smart" className="h-11 w-11 mt-0.5 hidden sm:block" />
          <div>
            <FourStrandBar className="w-24 mb-1.5" heightClass="h-[2.5px]" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-programming px-2.5 py-0.5 text-xs font-black text-white">
              <ShieldCheck className="h-3 w-3" />
              Cyber-Safety Escape Room · NIS Digital Citizenship
            </span>
            <h3 className="mt-1 font-display text-xl font-extrabold text-ink-primary">
              Unlock All 4 Digital Safety Vaults ({unlockedCount}/4 Open)
            </h3>
            <p className="text-xs text-ink-secondary">
              Solve all 4 online-safety challenges to earn your official <strong>Online Safety Ambassador</strong> badge!
            </p>
          </div>
        </div>
        {badgeClaimed ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-strand-data bg-strand-data-tint px-3.5 py-2 text-xs font-extrabold text-strand-data-deep">
            <Award className="h-4 w-4 text-strand-data-deep" />
            Online Safety Ambassador Earned!
          </span>
        ) : allSolved ? (
          <button
            type="button"
            onClick={handleClaimAmbassador}
            className="studio-btn-primary min-h-[44px] text-xs px-4 py-2"
          >
            <Award className="h-4 w-4" />
            Claim Ambassador Badge!
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-canvas px-3 py-1.5 font-mono text-xs font-extrabold text-slate-700">
            <Lock className="h-3.5 w-3.5 text-slate-500" />
            {4 - unlockedCount} lock{4 - unlockedCount === 1 ? '' : 's'} remaining
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* LOCK 1: Phishing Detective */}
        <div
          className={`studio-card p-5 space-y-3 ${
            lock1Solved ? 'border-strand-programming bg-strand-programming-tint/50' : 'bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-strand-media-deep">
              <ShieldAlert className="h-4 w-4" />
              Lock 1 · Spot the Phishing Trap
            </span>
            {lock1Solved ? (
              <LockOpen className="h-4 w-4 text-strand-programming" />
            ) : (
              <Lock className="h-4 w-4 text-slate-400" />
            )}
          </div>
          <p className="text-xs font-semibold text-slate-700">
            Which message below is a <strong>phishing scam</strong> that you should NEVER click and should report to an adult?
          </p>
          <div className="space-y-1.5">
            {[
              {
                id: 'a',
                text: 'From: Mr. Mohammed Omar (NIS West Bay) — "Please bring your headphones to the Computing Lab on Tuesday."',
                phish: false,
              },
              {
                id: 'b',
                text: 'From: FREE-ROBUX-WIN99@untrusted-prize.xyz — "URGENT! Click now and type your school password to claim 10,000 coins!"',
                phish: true,
              },
              {
                id: 'c',
                text: 'From: School Library — "Your Computing storybook is ready to collect at break time."',
                phish: false,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.phish) {
                    setLock1Solved(true);
                    setLock1Feedback('Correct! Urgent prize offers asking for passwords from weird addresses are phishing traps.');
                    magicSoundFx.playSpellMatch(2);
                  } else {
                    setLock1Feedback('Look closer — real teachers never ask for passwords or promise urgent free coins!');
                    magicSoundFx.playGentleMiss();
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-800 hover:border-strand-systems hover:bg-strand-systems-tint/50"
              >
                {item.text}
              </button>
            ))}
          </div>
          {lock1Feedback && (
            <p className={`text-xs font-bold ${lock1Solved ? 'text-strand-programming-deep' : 'text-strand-data-deep'}`}>
              {lock1Feedback}
            </p>
          )}
        </div>

        {/* LOCK 2: Passphrase Forge */}
        <div
          className={`studio-card p-5 space-y-3 ${
            lock2Solved ? 'border-strand-programming bg-strand-programming-tint/50' : 'bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-strand-systems-deep">
              <KeyRound className="h-4 w-4" />
              Lock 2 · Forge a Super-Strong Practice Passphrase
            </span>
            {lock2Solved ? (
              <LockOpen className="h-4 w-4 text-emerald-600" />
            ) : (
              <Lock className="h-4 w-4 text-slate-400" />
            )}
          </div>
          <p className="text-xs font-semibold text-slate-700">
            Invent a <strong>pretend practice passphrase</strong> (never type a real password!) like{' '}
            <code className="rounded bg-slate-100 px-1 font-mono">Oryx#Doha2027!</code>:
          </p>
          <input aria-label="Try: Desert!Oryx88"
            type="text"
            value={testPassphrase}
            onChange={(e) => {
              const val = e.target.value;
              setTestPassphrase(val);
              const ok =
                val.length >= 10 &&
                /[A-Z]/.test(val) &&
                /[0-9]/.test(val) &&
                /[^A-Za-z0-9]/.test(val);
              if (ok) setLock2Solved(true);
            }}
            placeholder="Try: Desert!Oryx88"
            className="studio-input w-full py-2 px-3 font-mono text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5 text-xs font-bold">
            <span className={passChecks.len ? 'text-emerald-700' : 'text-slate-500'}>
              {passChecks.len ? '✓' : '○'} 10+ characters
            </span>
            <span className={passChecks.upper ? 'text-emerald-700' : 'text-slate-500'}>
              {passChecks.upper ? '✓' : '○'} Capital letter (A–Z)
            </span>
            <span className={passChecks.num ? 'text-emerald-700' : 'text-slate-500'}>
              {passChecks.num ? '✓' : '○'} Number (0–9)
            </span>
            <span className={passChecks.sym ? 'text-emerald-700' : 'text-slate-500'}>
              {passChecks.sym ? '✓' : '○'} Symbol (! # @ $)
            </span>
          </div>
          {lock2Solved && (
            <p className="text-xs font-bold text-emerald-800">
              Lock 2 Unlocked! Combining 3 random words + numbers + symbols keeps accounts safe.
            </p>
          )}
        </div>

        {/* LOCK 3: App Privacy Guard */}
        <div
          className={`studio-card p-5 space-y-3 ${
            lock3Solved ? 'border-emerald-400 bg-emerald-50/40' : 'bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-800">
              <ShieldCheck className="h-4 w-4" />
              Lock 3 · App Privacy Permissions Check
            </span>
            {lock3Solved ? (
              <LockOpen className="h-4 w-4 text-emerald-600" />
            ) : (
              <Lock className="h-4 w-4 text-slate-400" />
            )}
          </div>
          <p className="text-xs font-semibold text-slate-700">
            A simple <strong>Calculator App</strong> asks for permission to read your <em>Contacts</em> and record your <em>Microphone</em>. What should you do?
          </p>
          <div className="space-y-1.5">
            {[
              { text: 'Allow everything quickly so the pop-up disappears.', ok: false },
              {
                text: 'Deny unnecessary permissions — a calculator only needs numbers, never your contacts or microphone!',
                ok: true,
              },
              { text: 'Share your home address in the app review.', ok: false },
            ].map((choice, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  if (choice.ok) {
                    setLock3Solved(true);
                    setLock3Feedback('Lock 3 Unlocked! Always check whether an app truly needs a permission.');
                  } else {
                    setLock3Feedback('Wait! Protect personal data — only allow permissions an app genuinely needs.');
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-800 hover:border-amber-400 hover:bg-amber-50/40"
              >
                {choice.text}
              </button>
            ))}
          </div>
          {lock3Feedback && (
            <p className={`text-xs font-bold ${lock3Solved ? 'text-emerald-800' : 'text-amber-800'}`}>
              {lock3Feedback}
            </p>
          )}
        </div>

        {/* LOCK 4: Copyright & Attribution */}
        <div
          className={`studio-card p-5 space-y-3 ${
            lock4Solved ? 'border-emerald-400 bg-emerald-50/40' : 'bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-800">
              <Award className="h-4 w-4" />
              Lock 4 · Copyright &amp; Fair Attribution
            </span>
            {lock4Solved ? (
              <LockOpen className="h-4 w-4 text-emerald-600" />
            ) : (
              <Lock className="h-4 w-4 text-slate-400" />
            )}
          </div>
          <p className="text-xs font-semibold text-slate-700">
            You found a Creative Commons photo of Al Thakira mangroves for your Computing webpage. What is the respectful, legal way to use it?
          </p>
          <div className="space-y-1.5">
            {[
              { text: 'Claim you took the photograph yourself.', ok: false },
              {
                text: 'Check the licence allows reuse and add a clear credit naming the photographer & source.',
                ok: true,
              },
              { text: 'Crop out the photographer’s watermark so nobody notices.', ok: false },
            ].map((choice, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  if (choice.ok) {
                    setLock4Solved(true);
                    setLock4Feedback('Lock 4 Unlocked! Crediting creators respects copyright law and digital ethics.');
                  } else {
                    setLock4Feedback('Not quite — always respect copyright by checking licences and crediting the creator.');
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/40"
              >
                {choice.text}
              </button>
            ))}
          </div>
          {lock4Feedback && (
            <p className={`text-xs font-bold ${lock4Solved ? 'text-emerald-800' : 'text-amber-800'}`}>
              {lock4Feedback}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
