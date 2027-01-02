import {
  Activity,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  Globe,
  Lightbulb,
  Network,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Table,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { PrismSelect } from './PrismSelect';

/* ============================================================================
 * 1. Y5 U3 — VIRTUAL CRUMBLE PHYSICAL COMPUTING WORKBENCH (NO HARDWARE NEEDED)
 * Sparkle RGB LEDs + Dual Motor + Push Switch + IF/ELSE Condition Builder
 * ============================================================================ */
const SPARKLE_COLORS = [
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Royal Blue', hex: '#1E3A8A' },
  { name: 'Warm Gold', hex: '#F59E0B' },
  { name: 'Vermilion', hex: '#E04E32' },
  { name: 'Bright Blue', hex: '#2563EB' },
] as const;

export function InteractiveCrumblePhysicalLab() {
  const [switchPressed, setSwitchPressed] = useState(false);
  const [trueColor, setTrueColor] = useState<string>(SPARKLE_COLORS[0].hex);
  const [falseColor, setFalseColor] = useState<string>(SPARKLE_COLORS[3].hex);
  const [motorSpeed, setMotorSpeed] = useState(70);
  const [motorReverse, setMotorReverse] = useState(false);
  const [doForever, setDoForever] = useState(true);

  const activeSparkle = switchPressed ? trueColor : falseColor;
  const motorRunning = switchPressed && motorSpeed > 0;

  return (
    <div className="space-y-4 rounded-2xl border-2 border-strand-programming/30 bg-emerald-50/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-strand-programming-deep">
          <Cpu className="h-4 w-4 text-strand-programming" />
          <span>Virtual Crumble Controller Workbench (Sparkle LED + DC Motor + Switch)</span>
        </div>
        <span className="rounded-lg bg-white border border-emerald-200 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-900">
          Zero-Hardware Browser Simulator
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Virtual Crumble Board & Wired Components */}
        <div className="lg:col-span-6 rounded-2xl border-2 border-slate-800 bg-slate-900 p-4 text-white space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-emerald-300">
              CRUMBLE BOARD · 5V BATTERY PACK ON
            </span>
            <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-xs text-amber-300">
              {doForever ? 'DO FOREVER' : 'RUN ONCE'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            {/* Push Switch Input (Pad A) */}
            <div className="rounded-xl border border-slate-700 bg-slate-800 p-2.5 space-y-2">
              <div className="font-mono text-xs text-slate-300">INPUT · PAD A</div>
              <button
                type="button"
                onClick={() => setSwitchPressed((v) => !v)}
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border-4 font-extrabold text-xs transition-all ${
                  switchPressed
                    ? 'border-emerald-300 bg-emerald-500 text-white scale-95 shadow-[0_0_16px_rgba(16,185,129,0.8)]'
                    : 'border-slate-500 bg-slate-700 text-slate-200 hover:bg-slate-600'
                }`}
              >
                {switchPressed ? 'HI' : 'LO'}
              </button>
              <div className="text-xs font-bold text-slate-300">
                {switchPressed ? 'Switch Pressed' : 'Tap Switch'}
              </div>
            </div>

            {/* Sparkle RGB LED Output (Pad D) */}
            <div className="rounded-xl border border-slate-700 bg-slate-800 p-2.5 space-y-2">
              <div className="font-mono text-xs text-slate-300">SPARKLE · PAD D</div>
              <div
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/60 transition-all"
                style={{
                  backgroundColor: activeSparkle,
                  boxShadow: `0 0 22px ${activeSparkle}`,
                }}
              >
                <Lightbulb className="h-5 w-5 text-white" />
              </div>
              <div className="text-xs font-bold text-slate-200">
                {switchPressed ? 'IF Branch Active' : 'ELSE Branch'}
              </div>
            </div>

            {/* DC Motor Output (Motor 1) */}
            <div className="rounded-xl border border-slate-700 bg-slate-800 p-2.5 space-y-2">
              <div className="font-mono text-xs text-slate-300">MOTOR 1</div>
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border-4 border-dashed ${
                  motorRunning
                    ? 'border-amber-300 bg-amber-500/20 text-amber-300 animate-spin'
                    : 'border-slate-600 bg-slate-700 text-slate-400'
                }`}
                style={
                  motorRunning
                    ? {
                        animationDuration: `${Math.max(0.3, 2.2 - motorSpeed / 55)}s`,
                        animationDirection: motorReverse ? 'reverse' : 'normal',
                      }
                    : undefined
                }
              >
                <Zap className="h-5 w-5" />
              </div>
              <div className="text-xs font-bold text-slate-200">
                {motorRunning
                  ? `${motorReverse ? 'REV' : 'FWD'} ${motorSpeed}%`
                  : 'Motor Stopped'}
              </div>
            </div>
          </div>
        </div>

        {/* Visual IF / THEN / ELSE Selection Blocks */}
        <div className="lg:col-span-6 space-y-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 font-mono text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-strand-systems">
                {doForever ? 'do forever [' : 'program start ['}
              </span>
              <button
                type="button"
                onClick={() => setDoForever((v) => !v)}
                className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-bold text-strand-systems-deep"
              >
                Toggle Loop
              </button>
            </div>
            <div
              className={`rounded-lg px-2.5 py-1.5 ${
                switchPressed
                  ? 'bg-emerald-100 border border-emerald-400 text-emerald-950 font-bold'
                  : 'bg-slate-50 text-slate-600'
              }`}
            >
              IF (Input A is HI) THEN → Sparkle 0 = {SPARKLE_COLORS.find((c) => c.hex === trueColor)?.name}, Motor 1 = {motorReverse ? 'REV' : 'FWD'} {motorSpeed}%
            </div>
            <div
              className={`rounded-lg px-2.5 py-1.5 ${
                !switchPressed
                  ? 'bg-strand-media-tint border border-red-400 text-strand-media-deep font-bold'
                  : 'bg-slate-50 text-slate-600'
              }`}
            >
              ELSE → Sparkle 0 = {SPARKLE_COLORS.find((c) => c.hex === falseColor)?.name}, Motor 1 = STOP
            </div>
            <div className="font-extrabold text-strand-systems">]</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5">
              <div className="font-bold text-slate-700">IF Colour / ELSE Colour</div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">IF:</span>
                {SPARKLE_COLORS.map((c) => (
                  <button
                    key={`t-${c.hex}`}
                    type="button"
                    onClick={() => setTrueColor(c.hex)}
                    title={c.name}
                    className={`h-5 w-5 rounded-full border-2 ${
                      trueColor === c.hex ? 'border-slate-900 scale-110' : 'border-white'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">ELSE:</span>
                {SPARKLE_COLORS.map((c) => (
                  <button
                    key={`f-${c.hex}`}
                    type="button"
                    onClick={() => setFalseColor(c.hex)}
                    title={c.name}
                    className={`h-5 w-5 rounded-full border-2 ${
                      falseColor === c.hex ? 'border-slate-900 scale-110' : 'border-white'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5">
              <label className="flex justify-between font-bold text-slate-700">
                <span>Motor Speed</span>
                <span className="font-mono text-strand-programming">{motorSpeed}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                step={10}
                value={motorSpeed}
                onChange={(e) => setMotorSpeed(Number(e.target.value))}
                className="w-full accent-strand-programming"
              />
              <button
                type="button"
                onClick={() => setMotorReverse((v) => !v)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Direction: {motorReverse ? 'Reverse ↺' : 'Forward ↻'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. Y4 U4 — ENVIRONMENTAL DATA LOGGER SIMULATOR (NO SENSOR HARDWARE NEEDED)
 * ============================================================================ */
type SensorKind = 'light' | 'sound' | 'temp';

const SENSOR_META: Record<
  SensorKind,
  { label: string; unit: string; min: number; max: number; defaultVal: number; color: string }
> = {
  light: { label: 'Light Sensor', unit: 'lux', min: 0, max: 100, defaultVal: 68, color: '#D98A16' },
  sound: { label: 'Sound Sensor', unit: 'dB', min: 20, max: 100, defaultVal: 46, color: '#2554D4' },
  temp: { label: 'Doha Temp Probe', unit: '°C', min: 15, max: 45, defaultVal: 24, color: '#E04E32' },
};

export function InteractiveDataLoggerLab() {
  const [sensor, setSensor] = useState<SensorKind>('light');
  const [currentVal, setCurrentVal] = useState(68);
  const [samples, setSamples] = useState<Array<{ t: string; v: number; note?: string }>>([
    { t: '08:00', v: 42, note: 'Morning' },
    { t: '09:00', v: 64 },
    { t: '10:00', v: 82, note: 'Bright Sun' },
    { t: '11:00', v: 55, note: 'Blinds Closed' },
  ]);

  const meta = SENSOR_META[sensor];

  const handleSwitchSensor = (next: SensorKind) => {
    setSensor(next);
    const m = SENSOR_META[next];
    setCurrentVal(m.defaultVal);
    if (next === 'light') {
      setSamples([
        { t: '08:00', v: 42, note: 'Morning' },
        { t: '09:00', v: 64 },
        { t: '10:00', v: 82, note: 'Bright Sun' },
        { t: '11:00', v: 55, note: 'Blinds Closed' },
      ]);
    } else if (next === 'sound') {
      setSamples([
        { t: '08:00', v: 32, note: 'Quiet Reading' },
        { t: '09:00', v: 52, note: 'Pair Work' },
        { t: '10:00', v: 86, note: 'Break Bell!' },
        { t: '11:00', v: 44, note: 'Lab Coding' },
      ]);
    } else {
      setSamples([
        { t: '08:00', v: 22, note: 'Lab AC On' },
        { t: '09:00', v: 23 },
        { t: '10:00', v: 36, note: 'Courtyard Probe' },
        { t: '11:00', v: 24, note: 'Back Inside' },
      ]);
    }
  };

  const recordSample = (val = currentVal, note?: string) => {
    const nextHour = 8 + samples.length;
    const tLabel = `${String(nextHour % 24).padStart(2, '0')}:00`;
    setSamples((prev) => [...prev.slice(-7), { t: tLabel, v: val, note }]);
    const highThreshold = sensor === 'temp' ? 34 : 78;
    if (val >= highThreshold) {
      magicSoundFx.playGentleMiss();
    } else {
      magicSoundFx.playToggle(true);
    }
  };

  const stats = useMemo(() => {
    if (samples.length === 0) return { min: 0, max: 0, avg: 0 };
    const vals = samples.map((s) => s.v);
    return {
      min: Math.min(...vals),
      max: Math.max(...vals),
      avg: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
    };
  }, [samples]);

  const polylinePoints = samples
    .map((s, idx) => {
      const x = 24 + (idx / Math.max(1, samples.length - 1)) * 272;
      const norm = (s.v - meta.min) / Math.max(1, meta.max - meta.min);
      const y = 104 - Math.max(0, Math.min(1, norm)) * 84;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-4 rounded-2xl border-2 border-amber-300 bg-amber-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
          <Activity className="h-4 w-4 text-strand-data-deep" />
          <span>Virtual Classroom Data Logger (No Physical Probe Needed)</span>
        </div>
        <div className="flex gap-1.5">
          {(['light', 'sound', 'temp'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => handleSwitchSensor(k)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                sensor === k
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {SENSOR_META[k].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Live Probe Reading</span>
            <span className="font-mono text-lg font-extrabold" style={{ color: meta.color }}>
              {currentVal} {meta.unit}
            </span>
          </div>
          <input
            type="range"
            min={meta.min}
            max={meta.max}
            value={currentVal}
            onChange={(e) => setCurrentVal(Number(e.target.value))}
            className="w-full accent-strand-systems"
          />
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => recordSample(currentVal)}
              className="studio-btn-primary text-xs px-3 py-1.5 flex-1"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Reading
            </button>
            <button
              type="button"
              onClick={() => {
                const spike = sensor === 'temp' ? 40 : 92;
                setCurrentVal(spike);
                recordSample(spike, sensor === 'sound' ? 'School Bell!' : 'Peak Event');
              }}
              className="studio-btn-secondary text-xs px-2.5 py-1.5"
            >
              Simulate Spike
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono text-xs">
            <div className="rounded-lg bg-slate-50 p-1.5 border border-slate-200">
              <div className="text-slate-500">MIN</div>
              <div className="font-extrabold text-slate-900">{stats.min}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-1.5 border border-slate-200">
              <div className="text-slate-500">AVG</div>
              <div className="font-extrabold text-strand-systems">{stats.avg}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-1.5 border border-slate-200">
              <div className="text-slate-500">MAX</div>
              <div className="font-extrabold text-strand-media-deep">{stats.max}</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>Time-Series Data Log ({samples.length} points)</span>
            <span className="font-mono text-xs text-slate-500">Unit: {meta.unit}</span>
          </div>
          <svg viewBox="0 0 320 124" className="w-full h-32 rounded-lg bg-slate-50 border border-slate-100">
            <line x1="20" y1="20" x2="20" y2="108" stroke="#CBD5E1" strokeWidth="1.5" />
            <line x1="20" y1="108" x2="305" y2="108" stroke="#CBD5E1" strokeWidth="1.5" />
            {samples.length > 1 && (
              <polyline
                fill="none"
                stroke={meta.color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
              />
            )}
            {samples.map((s, idx) => {
              const x = 24 + (idx / Math.max(1, samples.length - 1)) * 272;
              const norm = (s.v - meta.min) / Math.max(1, meta.max - meta.min);
              const y = 104 - Math.max(0, Math.min(1, norm)) * 84;
              return (
                <g key={`${s.t}-${idx}`}>
                  <circle cx={x} cy={y} r="4.5" fill={meta.color} stroke="#FFFFFF" strokeWidth="1.5" />
                  <text x={x} y="120" textAnchor="middle" fontSize="8" fill="#64748B">
                    {s.t}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. Y3 U4 — INTERACTIVE BRANCHING DATABASE TREE BUILDER (QATAR WILDLIFE)
 * ============================================================================ */
export function InteractiveBranchingTreeLab() {
  const [step1Wings, setStep1Wings] = useState<boolean | null>(null);
  const [step2Detail, setStep2Detail] = useState<boolean | null>(null);

  const resultAnimal = useMemo(() => {
    if (step1Wings === null || step2Detail === null) return null;
    if (step1Wings && step2Detail)
      return { name: 'Al Thakira Coastal Dragonfly', clue: 'Has wings AND glides above coastal mangroves!' };
    if (step1Wings && !step2Detail)
      return { name: 'Arabian Painted Butterfly', clue: 'Has wings AND flutters across sunny desert gardens!' };
    if (!step1Wings && step2Detail)
      return { name: 'Arabian Gulf Dugong', clue: 'No wings AND lives in the Arabian Gulf sea!' };
    return { name: 'Arabian Oryx', clue: 'No wings AND lives on Qatar’s desert plains!' };
  }, [step1Wings, step2Detail]);

  return (
    <div className="space-y-3 rounded-2xl border-2 border-amber-300 bg-amber-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
          <Database className="h-4 w-4 text-strand-data-deep" />
          <span>Interactive Branching Database Tree (Classify Qatar Wildlife in 2 Questions)</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setStep1Wings(null);
            setStep2Detail(null);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
        >
          <RotateCcw className="h-3 w-3" />
          Reset Tree
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border-2 border-strand-systems bg-white p-3.5 space-y-2">
          <div className="font-mono text-xs font-extrabold text-strand-systems">QUESTION 1 (ROOT)</div>
          <div className="font-bold text-slate-900">Does the animal have wings?</div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setStep1Wings(true);
                setStep2Detail(null);
              }}
              className={`flex-1 rounded-lg border py-1.5 font-extrabold ${
                step1Wings === true
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              YES
            </button>
            <button
              type="button"
              onClick={() => {
                setStep1Wings(false);
                setStep2Detail(null);
              }}
              className={`flex-1 rounded-lg border py-1.5 font-extrabold ${
                step1Wings === false
                  ? 'border-strand-media bg-strand-media text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              NO
            </button>
          </div>
        </div>

        <div
          className={`rounded-xl border-2 p-3.5 space-y-2 transition-opacity ${
            step1Wings === null ? 'border-dashed border-slate-300 bg-slate-50 opacity-60' : 'border-strand-programming bg-white'
          }`}
        >
          <div className="font-mono text-xs font-extrabold text-strand-programming">QUESTION 2 (BRANCH)</div>
          <div className="font-bold text-slate-900">
            {step1Wings === null
              ? 'Answer Question 1 first…'
              : step1Wings
                ? 'Does it wade in pink mangrove waters?'
                : 'Does it swim in the Arabian Gulf sea?'}
          </div>
          {step1Wings !== null && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep2Detail(true)}
                className={`flex-1 rounded-lg border py-1.5 font-extrabold ${
                  step2Detail === true
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                YES
              </button>
              <button
                type="button"
                onClick={() => setStep2Detail(false)}
                className={`flex-1 rounded-lg border py-1.5 font-extrabold ${
                  step2Detail === false
                    ? 'border-strand-media bg-strand-media text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                NO
              </button>
            </div>
          )}
        </div>

        <div
          className={`rounded-xl border-2 p-3.5 flex flex-col justify-center ${
            resultAnimal ? 'border-strand-data bg-amber-50' : 'border-dashed border-slate-300 bg-slate-50'
          }`}
        >
          <div className="font-mono text-xs font-extrabold text-amber-800">IDENTIFIED OBJECT</div>
          {resultAnimal ? (
            <>
              <div className="mt-1 font-display text-base font-extrabold text-slate-900">
                {resultAnimal.name}
              </div>
              <p className="mt-0.5 text-xs text-amber-950">{resultAnimal.clue}</p>
            </>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Follow the Yes/No branches to isolate 1 exact wildlife record!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. Y5 U4 — FLAT-FILE DATABASE QUERY & AUTO-CHART STUDIO (REPLACES J2DATA)
 * ============================================================================ */
const QATAR_DATABASE_RECORDS = [
  { name: 'Museum of Islamic Art', zone: 'Doha', category: 'Culture', visitorsK: 520, freeEntry: false },
  { name: 'Souq Waqif', zone: 'Doha', category: 'Heritage', visitorsK: 940, freeEntry: true },
  { name: 'Al Thakira Mangroves', zone: 'Al Khor', category: 'Nature', visitorsK: 180, freeEntry: true },
  { name: 'Katara Cultural Village', zone: 'West Bay', category: 'Culture', visitorsK: 760, freeEntry: true },
  { name: 'Al Zubarah Fort', zone: 'North', category: 'Heritage', visitorsK: 145, freeEntry: false },
  { name: 'National Museum of Qatar', zone: 'Doha', category: 'Culture', visitorsK: 680, freeEntry: false },
  { name: 'Inland Sea (Khor Al Adaid)', zone: 'South', category: 'Nature', visitorsK: 310, freeEntry: true },
  { name: 'MIA Park', zone: 'Doha', category: 'Nature', visitorsK: 490, freeEntry: true },
] as const;

export function InteractiveFlatFileDatabaseLab() {
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Culture' | 'Heritage' | 'Nature'>('All');
  const [freeOnly, setFreeOnly] = useState(false);
  const [sortDesc, setSortDesc] = useState(true);

  const filtered = useMemo(() => {
    return QATAR_DATABASE_RECORDS.filter((r) => {
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (freeOnly && !r.freeEntry) return false;
      return true;
    }).sort((a, b) => (sortDesc ? b.visitorsK - a.visitorsK : a.visitorsK - b.visitorsK));
  }, [categoryFilter, freeOnly, sortDesc]);

  const maxVisitors = Math.max(100, ...filtered.map((r) => r.visitorsK));

  return (
    <div className="space-y-4 rounded-2xl border-2 border-amber-300 bg-amber-50/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
          <BarChart3 className="h-4 w-4 text-strand-data-deep" />
          <span>Flat-File Database Query &amp; Chart Studio (AND Filter + Sort)</span>
        </div>
        <span className="font-mono text-xs font-bold text-strand-systems">
          {filtered.length} of {QATAR_DATABASE_RECORDS.length} Records Match
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <PrismSelect
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | 'Culture' | 'Heritage' | 'Nature')}
          className="studio-input py-1 px-2.5 text-xs font-bold"
        >
          <option value="All">Category = Any</option>
          <option value="Culture">Category = Culture</option>
          <option value="Heritage">Category = Heritage</option>
          <option value="Nature">Category = Nature</option>
        </PrismSelect>

        <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-700">
          <input
            type="checkbox"
            checked={freeOnly}
            onChange={(e) => setFreeOnly(e.target.checked)}
            className="accent-strand-programming"
          />
          AND Free Entry = TRUE
        </label>

        <button
          type="button"
          onClick={() => setSortDesc((v) => !v)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-800 hover:bg-slate-50"
        >
          Sort Visitors: {sortDesc ? 'Highest First ↓' : 'Lowest First ↑'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600">
                <th className="px-3 py-2">Record (Landmark)</th>
                <th className="px-2 py-2">Category</th>
                <th className="px-2 py-2">Free?</th>
                <th className="px-3 py-2 text-right">Visitors/yr</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.name} className="hover:bg-blue-50/30">
                  <td className="px-3 py-1.5 font-semibold text-slate-900">{r.name}</td>
                  <td className="px-2 py-1.5 text-slate-600">{r.category}</td>
                  <td className="px-2 py-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-xs font-bold ${
                        r.freeEntry ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.freeEntry ? 'YES' : 'NO'}
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono font-bold text-strand-systems">
                    {r.visitorsK}k
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="text-xs font-extrabold text-slate-500">
            Instant Database Bar Chart
          </div>
          <div className="space-y-1.5">
            {filtered.map((r) => (
              <div key={`bar-${r.name}`} className="space-y-0.5">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span className="truncate max-w-[160px]">{r.name}</span>
                  <span className="font-mono">{r.visitorsK}k</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-strand-systems transition-all"
                    style={{ width: `${Math.round((r.visitorsK / maxVisitors) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. Y6 U4 — EDITABLE SPREADSHEET FORMULA LAB (REPLACES EXCEL / SHEETS)
 * ============================================================================ */
interface BudgetRow {
  item: string;
  qty: number;
  unitCost: number;
}

export function InteractiveSpreadsheetFormulaLab() {
  const [rows, setRows] = useState<BudgetRow[]>([
    { item: 'Qatar Flags Pack', qty: 12, unitCost: 8 },
    { item: 'Sadu Table Runners', qty: 6, unitCost: 25 },
    { item: 'Date & Karak Trays', qty: 10, unitCost: 18 },
    { item: 'Sound System Hire', qty: 1, unitCost: 140 },
  ]);
  const [totalFormula, setTotalFormula] = useState('=SUM(D2:D5)');

  const rowTotals = rows.map((r) => r.qty * r.unitCost);
  const sumTotal = rowTotals.reduce((a, b) => a + b, 0);
  const avgTotal = Math.round((sumTotal / rows.length) * 10) / 10;
  const maxTotal = Math.max(...rowTotals);
  const minTotal = Math.min(...rowTotals);
  const countTotal = rowTotals.length;

  const normalized = totalFormula.trim().toUpperCase().replace(/\s+/g, '');
  const evaluated =
    normalized === '=SUM(D2:D5)'
      ? { value: `${sumTotal} QAR`, ok: true, msg: 'Correct! =SUM(D2:D5) dynamically totals every item cost.' }
      : normalized === '=AVERAGE(D2:D5)'
        ? { value: `${avgTotal} QAR`, ok: true, msg: 'Nice! =AVERAGE(D2:D5) computes the mean item spend.' }
        : normalized === '=MAX(D2:D5)'
          ? { value: `${maxTotal} QAR`, ok: true, msg: 'Great! =MAX(D2:D5) finds the most expensive line item.' }
          : normalized === '=MIN(D2:D5)'
            ? { value: `${minTotal} QAR`, ok: true, msg: 'Well done! =MIN(D2:D5) finds the lowest line item cost.' }
            : normalized === '=COUNT(D2:D5)'
              ? { value: `${countTotal} items`, ok: true, msg: 'Spot on! =COUNT(D2:D5) counts how many cells contain numbers.' }
              : { value: '#FORMULA?', ok: false, msg: 'Try =SUM(D2:D5), =AVERAGE(D2:D5), =MAX(D2:D5), =MIN(D2:D5), or =COUNT(D2:D5)!' };

  return (
    <div className="space-y-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-950">
          <Table className="h-4 w-4 text-strand-programming" />
          <span>Interactive Formula Spreadsheet Lab (No Excel / Sheets Required)</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {['=SUM(D2:D5)', '=AVERAGE(D2:D5)', '=MAX(D2:D5)', '=MIN(D2:D5)', '=COUNT(D2:D5)'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setTotalFormula(f)}
              className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
                normalized === f
                  ? 'border-strand-programming bg-strand-programming text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Formula Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs">
        <span className="font-mono font-extrabold text-slate-500">Cell D6 fx</span>
        <input
          type="text"
          value={totalFormula}
          onChange={(e) => setTotalFormula(e.target.value)}
          aria-label="Spreadsheet cell D6 formula"
          className="flex-1 font-mono font-bold text-strand-systems-deep focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs font-mono">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-100 text-slate-600">
              <th className="px-2.5 py-2">Row</th>
              <th className="px-2.5 py-2">A · Item</th>
              <th className="px-2.5 py-2">B · Qty</th>
              <th className="px-2.5 py-2">C · Unit (QAR)</th>
              <th className="px-2.5 py-2 text-right">D · Formula (=B*C)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, idx) => (
              <tr key={row.item}>
                <td className="px-2.5 py-1.5 text-slate-400">{idx + 2}</td>
                <td className="px-2.5 py-1.5 font-sans font-semibold text-slate-900">{row.item}</td>
                <td className="px-2.5 py-1.5">
                  <input aria-label="number input"
                    type="number"
                    min={0}
                    max={50}
                    value={row.qty}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? { ...r, qty: Math.min(50, Math.max(0, Math.floor(Number(e.target.value) || 0))) }
                            : r
                        )
                      )
                    }
                    className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-xs font-bold"
                  />
                </td>
                <td className="px-2.5 py-1.5">{row.unitCost}</td>
                <td className="px-2.5 py-1.5 text-right font-bold text-strand-systems">
                  {rowTotals[idx]} QAR
                </td>
              </tr>
            ))}
            <tr className="bg-emerald-50 font-extrabold">
              <td className="px-2.5 py-2 text-emerald-700">6</td>
              <td colSpan={3} className="px-2.5 py-2 font-sans text-emerald-950">
                Dynamic Formula Result ({totalFormula})
              </td>
              <td className="px-2.5 py-2 text-right text-emerald-900">{evaluated.value}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p
        className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
          evaluated.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-strand-media-tint text-strand-media-deep'
        }`}
      >
        {evaluated.msg}
      </p>
    </div>
  );
}

/* ============================================================================
 * 6. Y4 U1 — THE INTERNET & WEBSITE TRUST EXPLORER
 * ============================================================================ */
const WEB_TRUST_SAMPLES = [
  {
    id: 'bbc',
    url: 'https://www.bbc.co.uk/bitesize',
    https: true,
    author: 'BBC Education Team · Reviewed 2026',
    claim: 'The World Wide Web is a service of linked webpages that runs ON TOP of the Internet.',
    trustworthy: true,
    reason: 'HTTPS encrypted, trusted educational publisher, clear authorship, factually accurate.',
  },
  {
    id: 'hoax',
    url: 'http://free-space-facts-99.click',
    https: false,
    author: 'Anonymous · No date',
    claim: 'Breaking News: Computers now run on desert sand without electricity!',
    trustworthy: false,
    reason: 'Not HTTPS, unknown author, sensational false claim—anyone can publish on the web!',
  },
] as const;

export function InteractiveInternetTrustLab() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const sample = WEB_TRUST_SAMPLES[selectedIdx];

  return (
    <div className="space-y-3 rounded-2xl border-2 border-blue-200 bg-blue-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-strand-systems-deep">
          <Globe className="h-4 w-4 text-strand-systems" />
          <span>World Wide Web &amp; Trustworthiness Inspector</span>
        </div>
        <div className="flex gap-1.5">
          {WEB_TRUST_SAMPLES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSelectedIdx(idx);
                setVerdict(null);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                selectedIdx === idx
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              Website #{idx + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 text-xs">
        <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 font-mono">
          {sample.https ? (
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-strand-media shrink-0" />
          )}
          <span className="truncate font-bold text-slate-800">{sample.url}</span>
        </div>
        <div className="text-xs text-slate-500">Publisher: {sample.author}</div>
        <p className="text-sm font-bold text-slate-900">“{sample.claim}”</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => setVerdict(true)}
            className="rounded-lg border border-emerald-400 bg-emerald-50 px-3 py-1.5 font-extrabold text-emerald-900 hover:bg-emerald-100"
          >
            Reliable Source
          </button>
          <button
            type="button"
            onClick={() => setVerdict(false)}
            className="rounded-lg border border-red-400 bg-strand-media-tint px-3 py-1.5 font-extrabold text-strand-media-deep hover:bg-strand-media-tint"
          >
            Unreliable / Needs Fact-Check
          </button>
        </div>
        {verdict !== null && (
          <div
            className={`rounded-lg px-3 py-2 font-bold ${
              verdict === sample.trustworthy
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-amber-100 text-amber-950'
            }`}
          >
            {verdict === sample.trustworthy ? '✓ Great Detective Work! ' : 'Look closer: '}
            {sample.reason}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. Y5 U1 — SEARCH ENGINE WEB CRAWLER & PAGERANK LAB
 * ============================================================================ */
const MINI_WEB_PAGES = [
  {
    title: 'Qatar National Wildlife Sanctuary',
    keywords: ['qatar', 'oryx', 'dugong', 'mangroves', 'wildlife'],
    inboundLinks: 18,
    sponsored: false,
  },
  {
    title: 'BUY TOY ORYX PLUSHIES NOW!! (Ad)',
    keywords: ['oryx', 'qatar', 'shop'],
    inboundLinks: 2,
    sponsored: true,
  },
  {
    title: 'Al Thakira Mangroves Geography Guide',
    keywords: ['qatar', 'mangroves', 'turtle', 'nature'],
    inboundLinks: 14,
    sponsored: false,
  },
  {
    title: 'Scratch Coding for KS2 Pupils',
    keywords: ['scratch', 'coding', 'loops', 'computing'],
    inboundLinks: 22,
    sponsored: false,
  },
] as const;

export function InteractiveSearchEngineLab() {
  const [crawled, setCrawled] = useState(true);
  const [query, setQuery] = useState('qatar');

  const results = useMemo(() => {
    if (!crawled) return [];
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return [...MINI_WEB_PAGES];
    return MINI_WEB_PAGES.filter((p) =>
      terms.some((t) => p.keywords.some((k) => k.includes(t)) || p.title.toLowerCase().includes(t))
    ).sort((a, b) => {
      if (a.sponsored !== b.sponsored) return a.sponsored ? -1 : 1;
      return b.inboundLinks - a.inboundLinks;
    });
  }, [crawled, query]);

  return (
    <div className="space-y-3 rounded-2xl border-2 border-blue-200 bg-blue-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-strand-systems-deep">
          <Search className="h-4 w-4 text-strand-systems" />
          <span>Search Engine Crawler, Index &amp; PageRank Simulator</span>
        </div>
        <button
          type="button"
          onClick={() => setCrawled(true)}
          className="inline-flex items-center gap-1 rounded-lg bg-strand-systems px-2.5 py-1 text-xs font-bold text-white"
        >
          <Sparkles className="h-3 w-3" />
          {crawled ? 'Web Index Ready (4 Pages)' : 'Run Web Crawler'}
        </button>
      </div>

      <div className="flex gap-2">
        <input aria-label="Try searching: qatar, oryx, mangroves, or scratch"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try searching: qatar, oryx, mangroves, or scratch…"
          className="studio-input flex-1 py-1.5 px-3 text-xs font-semibold"
        />
      </div>

      <div className="space-y-2">
        {results.map((page, rank) => (
          <div
            key={page.title}
            className={`rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
              page.sponsored ? 'border-amber-300 bg-amber-50/80' : 'border-slate-200 bg-white'
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-extrabold text-slate-400">#{rank + 1}</span>
                {page.sponsored && (
                  <span className="rounded bg-amber-200 px-1.5 py-0.5 text-xs font-extrabold text-amber-950">
                    SPONSORED AD
                  </span>
                )}
                <span className="font-bold text-strand-systems-deep">{page.title}</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Indexed Keywords: {page.keywords.join(', ')}
              </div>
            </div>
            <span className="rounded-lg bg-blue-50 border border-blue-200 px-2 py-1 font-mono text-xs font-bold text-strand-systems-deep">
              Inbound Links: {page.inboundLinks}
            </span>
          </div>
        ))}
        {results.length === 0 && (
          <p className="text-xs text-slate-500">No indexed pages matched “{query}”. Try “qatar” or “scratch”.</p>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. Y6 U1 — IP PACKET REASSEMBLY & SAFE COLLABORATION LAB
 * ============================================================================ */
const PACKETS_SCRAMBLED = [
  { seq: 3, route: 'Router C (Undersea Cable)', payload: 'Computing' },
  { seq: 1, route: 'Router A (Doha Fibre)', payload: 'Hello' },
  { seq: 4, route: 'Router B (Cloud Node)', payload: 'Lab!' },
  { seq: 2, route: 'Router D (Backup Hop)', payload: 'NIS' },
] as const;

export function InteractivePacketReassemblyLab() {
  const [reassembled, setReassembled] = useState(false);
  const shown = reassembled
    ? [...PACKETS_SCRAMBLED].sort((a, b) => a.seq - b.seq)
    : [...PACKETS_SCRAMBLED];

  return (
    <div className="space-y-3 rounded-2xl border-2 border-strand-systems/30 bg-strand-systems-tint/45 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-strand-systems-deep">
          <Network className="h-4 w-4 text-strand-systems" />
          <span>IP Packet Switching &amp; Out-of-Order Reassembly Simulator</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setReassembled((v) => {
              const next = !v;
              if (next) {
                magicSoundFx.playSpellMatch(2);
              } else {
                magicSoundFx.playToggle(false);
              }
              return next;
            });
          }}
          className="studio-btn-primary text-xs px-3 py-1.5"
        >
          <Play className="h-3.5 w-3.5" />
          {reassembled ? 'Scramble Routes Again' : 'Reassemble by Packet Header (1→4)'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {shown.map((pkt) => (
          <div
            key={pkt.seq}
            className={`rounded-xl border-2 p-3 text-xs transition-all ${
              reassembled ? 'border-strand-programming bg-emerald-50/70' : 'border-amber-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between font-mono text-xs font-extrabold">
              <span className="text-strand-systems">PKT {pkt.seq}/4</span>
              <span className="text-slate-400">IP: 192.168.4.12</span>
            </div>
            <div className="mt-1.5 font-display text-base font-extrabold text-slate-900">
              “{pkt.payload}”
            </div>
            <div className="mt-1 text-xs text-slate-500 truncate">{pkt.route}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs flex items-center justify-between">
        <span className="font-semibold text-slate-600">Message at Destination:</span>
        <span className="font-mono font-extrabold text-slate-900 inline-flex items-center gap-1.5">
          {reassembled && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
          {shown.map((p) => p.payload).join(' ')}
        </span>
      </div>
    </div>
  );
}
