import {
  ArrowDown,
  ArrowUp,
  Box,
  CheckCircle2,
  Compass,
  Copy,
  FileText,
  Gamepad2,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Music,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { magicSoundFx } from '../../utils/magicSoundFx';

/** Shared compact Ultra-HD Cinematic Sci-Fi Studio Hero Banner for KS2 media & coding simulators. */
function Ks2SciFiLabBanner({
  src,
  alt,
  title,
  subtitle,
}: {
  src: string;
  alt: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="relative h-28 sm:h-36 w-full overflow-hidden rounded-2xl border border-blue-400/40 dark:border-blue-500/40 bg-slate-950 shadow-md ring-1 ring-amber-400/20">
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/92 via-blue-950/75 to-slate-950/40"
      />
      <div className="relative z-10 flex h-full flex-col justify-end p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-slate-950 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" />
            LIVE SCI-FI LAB
          </span>
        </div>
        <h4 className="mt-1.5 font-display text-sm sm:text-base font-extrabold text-white drop-shadow-xs">
          {title}
        </h4>
        <p className="text-xs font-medium text-blue-100 line-clamp-1">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

/* ============================================================================
 * 1. Y3 U5 — DESKTOP PUBLISHING MAGAZINE STUDIO (REPLACES CANVA / PUBLISHER)
 * ============================================================================ */
export function InteractiveDesktopPublishingLab() {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [headline, setHeadline] = useState('NIS West Bay Computing Fair!');
  const [subcopy, setSubcopy] = useState('Visit our 25-PC Lab this Thursday to test student games & animations.');
  const [themeHex, setThemeHex] = useState('#2554D4');
  const [fontStyle, setFontStyle] = useState<'bold' | 'editorial' | 'mono'>('bold');
  const [imagePlacement, setImagePlacement] = useState<'top' | 'side'>('top');

  const fontClass =
    fontStyle === 'bold'
      ? 'font-display font-extrabold'
      : fontStyle === 'editorial'
        ? 'font-editorial italic font-bold'
        : 'font-mono font-bold';

  return (
    <div className="liquid-glass-card space-y-4 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/posters/hero-computing-lab.jpg"
        alt="Desktop Publishing Poster Studio Sci-Fi Lab"
        title="Desktop Publishing Poster Studio"
        subtitle="Combine typography, page orientation, and colour accents to design publication-ready posters."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
          <FileText className="h-4 w-4 text-blue-700 dark:text-amber-400" />
          <span>Desktop Publishing Poster Studio (No Canva / Publisher Needed)</span>
        </div>
        <div className="flex gap-1.5">
          {(['portrait', 'landscape'] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOrientation(o)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold capitalize ${
                orientation === o
                  ? 'border-strand-media bg-strand-media text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {o}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 space-y-2.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Poster Headline</label>
            <input aria-label="Poster Headline"
              type="text"
              maxLength={46}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="studio-input w-full py-1.5 px-2.5 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Body Text</label>
            <textarea
              rows={2}
              maxLength={110}
              value={subcopy}
              onChange={(e) => setSubcopy(e.target.value)}
              className="studio-input w-full py-1.5 px-2.5 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-700">Font:</span>
            {(['bold', 'editorial', 'mono'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFontStyle(f)}
                className={`rounded-md border px-2 py-1 text-xs font-bold capitalize ${
                  fontStyle === f ? 'border-strand-systems bg-blue-50 text-strand-systems-deep' : 'border-slate-200 bg-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-700">Accent:</span>
            {['#1E3A8A', '#F59E0B', '#0F8B6D', '#E04E32'].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setThemeHex(hex)}
                className={`h-6 w-6 rounded-full border-2 ${
                  themeHex === hex ? 'border-slate-900 scale-110' : 'border-white'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <button
              type="button"
              onClick={() => setImagePlacement((p) => (p === 'top' ? 'side' : 'top'))}
              className="ml-auto rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700"
            >
              Layout: {imagePlacement === 'top' ? 'Top Banner' : 'Side Split'}
            </button>
          </div>
        </div>

        {/* Live Poster Page Preview */}
        <div className="lg:col-span-7 flex justify-center">
          <div
            className={`rounded-xl border-2 bg-white shadow-md overflow-hidden transition-all ${
              orientation === 'portrait' ? 'w-64 min-h-[250px]' : 'w-full max-w-md min-h-[180px]'
            }`}
            style={{ borderColor: themeHex }}
          >
            <div
              className={`h-full flex ${imagePlacement === 'side' ? 'flex-row' : 'flex-col'}`}
            >
              <div
                className={`relative flex items-center justify-center overflow-hidden p-3 text-white ${
                  imagePlacement === 'side' ? 'w-2/5' : 'h-28 w-full'
                }`}
                style={{ backgroundColor: themeHex }}
              >
                <svg
                  viewBox="0 0 180 96"
                  className="h-full w-full max-h-24"
                  role="img"
                  aria-label="Geometric poster artwork preview frame"
                >
                  <defs>
                    <linearGradient id="ks2-poster-frame-glow" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="6"
                    y="6"
                    width="168"
                    height="84"
                    rx="12"
                    fill="url(#ks2-poster-frame-glow)"
                    stroke="#FFFFFF"
                    strokeOpacity="0.55"
                    strokeWidth="1.75"
                  />
                  <line x1="20" y1="24" x2="160" y2="24" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1" />
                  <line x1="20" y1="48" x2="160" y2="48" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1" />
                  <circle cx="136" cy="30" r="10" fill="#F59E0B" fillOpacity="0.92" />
                  <path
                    d="M22 78 L62 40 L94 66 L118 46 L158 78 Z"
                    fill="#FFFFFF"
                    fillOpacity="0.86"
                  />
                  <path
                    d="M52 78 L88 50 L124 78 Z"
                    fill="#0F172A"
                    fillOpacity="0.26"
                  />
                  <rect x="20" y="16" width="38" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.65" />
                </svg>
              </div>
              <div className="flex-1 p-4 space-y-2">
                <h4 className={`text-base sm:text-lg leading-tight ${fontClass}`} style={{ color: themeHex }}>
                  {headline || 'Your Poster Title'}
                </h4>
                <p className="text-xs leading-relaxed text-slate-600">{subcopy}</p>
                <div className="pt-1 font-mono text-xs font-bold text-slate-400">
                  NIS West Bay · {orientation.toUpperCase()} TEMPLATE
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. Y4 U5 — PHOTO EDITING & RETOUCH LAB (REPLACES PAINT.NET / PHOTOPEA)
 * ============================================================================ */
export function InteractivePhotoEditorLab() {
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(110);
  const [hueRotate, setHueRotate] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [compareOriginal, setCompareOriginal] = useState(false);

  const filterCss = compareOriginal
    ? 'none'
    : `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) hue-rotate(${hueRotate}deg)`;

  return (
    <div className="liquid-glass-card space-y-4 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/games/cover-pixel-forge.jpg"
        alt="Non-Destructive Photo Editing Sci-Fi Lab"
        title="Non-Destructive Photo Editing Lab"
        subtitle="Adjust brightness, contrast, saturation, and rotation while comparing against the original image."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
          <ImageIcon className="h-4 w-4 text-blue-700 dark:text-amber-400" />
          <span>Non-Destructive Photo Editing Lab (No Paint.NET / Photopea Needed)</span>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setCompareOriginal((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
              compareOriginal
                ? 'border-strand-systems bg-strand-systems text-white'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {compareOriginal ? 'Showing Original' : 'Compare Before/After'}
          </button>
          <button
            type="button"
            onClick={() => {
              setBrightness(100);
              setContrast(100);
              setSaturate(110);
              setHueRotate(0);
              setRotation(0);
              setCompareOriginal(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Crisp Vector-Rendered Doha Skyline Photo Subject */}
        <div className="lg:col-span-6 flex justify-center overflow-hidden rounded-xl border-2 border-slate-200 bg-slate-900 p-3">
          <svg
            viewBox="0 0 300 175"
            className="w-full max-w-[300px] h-44 rounded-lg transition-all"
            style={{
              filter: filterCss,
              transform: compareOriginal ? 'none' : `rotate(${rotation}deg)`,
            }}
          >
            <defs>
              <linearGradient id="dohaSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1D4ED8" />
                <stop offset="65%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#FDE68A" />
              </linearGradient>
            </defs>
            <rect width="300" height="175" fill="url(#dohaSky)" />
            <circle cx="230" cy="48" r="24" fill="#FEF08A" />
            <rect x="0" y="128" width="300" height="47" fill="#0369A1" />
            {/* West Bay Towers silhouette */}
            <rect x="30" y="62" width="24" height="66" fill="#0F172A" />
            <rect x="60" y="42" width="28" height="86" rx="14" fill="#1E293B" />
            <polygon points="108,32 126,128 90,128" fill="#0F172A" />
            <rect x="134" y="56" width="22" height="72" fill="#334155" />
            {/* Traditional Dhow Sailboat */}
            <path d="M 178 136 Q 204 148 232 136 Z" fill="#78350F" />
            <polygon points="204,96 204,134 234,132" fill="#FFFFFF" />
          </svg>
        </div>

        <div className="lg:col-span-6 space-y-2.5 text-xs">
          <label className="block">
            <span className="flex justify-between font-bold text-slate-700">
              <span>Brightness</span>
              <span className="font-mono">{brightness}%</span>
            </span>
            <input
              type="range"
              min={50}
              max={160}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="w-full accent-strand-media"
            />
          </label>
          <label className="block">
            <span className="flex justify-between font-bold text-slate-700">
              <span>Contrast</span>
              <span className="font-mono">{contrast}%</span>
            </span>
            <input
              type="range"
              min={50}
              max={175}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="w-full accent-strand-systems"
            />
          </label>
          <label className="block">
            <span className="flex justify-between font-bold text-slate-700">
              <span>Colour Saturation</span>
              <span className="font-mono">{saturate}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={200}
              value={saturate}
              onChange={(e) => setSaturate(Number(e.target.value))}
              className="w-full accent-strand-programming"
            />
          </label>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-slate-800"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Rotate 90°
            </button>
            <button
              type="button"
              onClick={() => {
                setSaturate(0);
                setContrast(130);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-slate-800"
            >
              B&amp;W Vintage
            </button>
            <button
              type="button"
              onClick={() => setHueRotate((h) => (h + 60) % 360)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-slate-800"
            >
              Recolour Shift
            </button>
          </div>
          <p className="rounded-lg bg-white border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-950">
            Digital Literacy Check: Photos online can be recoloured or cropped in seconds—always ask whether an image was edited!
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. Y5 U5 — MINI VECTOR GRAPHICS CANVAS (REPLACES GOOGLE DRAWINGS / VECTR)
 * ============================================================================ */
interface VectorShapeItem {
  id: string;
  kind: 'rect' | 'circle' | 'triangle';
  x: number;
  y: number;
  size: number;
  color: string;
}

export function InteractiveVectorCanvasLab() {
  const [shapes, setShapes] = useState<VectorShapeItem[]>([
    { id: 'v1', kind: 'rect', x: 75, y: 55, size: 70, color: '#2554D4' },
    { id: 'v2', kind: 'circle', x: 145, y: 80, size: 54, color: '#D98A16' },
    { id: 'v3', kind: 'triangle', x: 205, y: 65, size: 60, color: '#0F8B6D' },
  ]);
  const [selectedId, setSelectedId] = useState<string>('v2');

  const selected = shapes.find((s) => s.id === selectedId) ?? shapes[0] ?? null;

  const addShape = (kind: VectorShapeItem['kind']) => {
    const id = `v_${Date.now()}`;
    setShapes((prev) => [
      ...prev,
      { id, kind, x: 90 + (prev.length % 4) * 32, y: 60, size: 54, color: '#E04E32' },
    ]);
    setSelectedId(id);
  };

  const moveLayer = (dir: 'up' | 'down') => {
    if (!selected) return;
    setShapes((prev) => {
      const idx = prev.findIndex((s) => s.id === selected.id);
      if (idx === -1) return prev;
      const targetIdx = dir === 'up' ? Math.min(prev.length - 1, idx + 1) : Math.max(0, idx - 1);
      if (idx === targetIdx) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  };

  return (
    <div className="liquid-glass-card space-y-3 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/posters/hero-computing-lab.jpg"
        alt="Vector Drawing and Layer Stack Sci-Fi Lab"
        title="Interactive Vector Drawing & Layer Stack Studio"
        subtitle="Build crisp scalable shapes, reorder Z-index layers, and adjust coordinates with precision."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
          <Layers className="h-4 w-4 text-blue-700 dark:text-amber-400" />
          <span>Interactive Vector Drawing &amp; Layer Stack Studio</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => addShape('rect')} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold">
            <Plus className="h-3 w-3 inline mr-0.5" />Rect
          </button>
          <button type="button" onClick={() => addShape('circle')} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold">
            <Plus className="h-3 w-3 inline mr-0.5" />Circle
          </button>
          <button type="button" onClick={() => addShape('triangle')} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold">
            <Plus className="h-3 w-3 inline mr-0.5" />Triangle
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-7 rounded-xl border-2 border-slate-200 bg-white p-2">
          <svg viewBox="0 0 320 155" className="w-full h-40 rounded-lg bg-canvas">
            {shapes.map((s) => {
              const isSel = selected?.id === s.id;
              const stroke = isSel ? '#111827' : 'transparent';
              if (s.kind === 'circle') {
                return (
                  <circle
                    key={s.id}
                    cx={s.x}
                    cy={s.y}
                    r={s.size / 2}
                    fill={s.color}
                    stroke={stroke}
                    strokeWidth="2.5"
                    className="cursor-pointer"
                    onClick={() => setSelectedId(s.id)}
                  />
                );
              }
              if (s.kind === 'triangle') {
                const half = s.size / 2;
                return (
                  <polygon
                    key={s.id}
                    points={`${s.x},${s.y - half} ${s.x + half},${s.y + half} ${s.x - half},${s.y + half}`}
                    fill={s.color}
                    stroke={stroke}
                    strokeWidth="2.5"
                    className="cursor-pointer"
                    onClick={() => setSelectedId(s.id)}
                  />
                );
              }
              return (
                <rect
                  key={s.id}
                  x={s.x - s.size / 2}
                  y={s.y - s.size / 2}
                  width={s.size}
                  height={s.size}
                  rx="6"
                  fill={s.color}
                  stroke={stroke}
                  strokeWidth="2.5"
                  className="cursor-pointer"
                  onClick={() => setSelectedId(s.id)}
                />
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-5 space-y-2.5 text-xs">
          {selected && (
            <>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => moveLayer('up')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold">
                  <ArrowUp className="h-3 w-3 inline mr-1" />Bring Forward
                </button>
                <button type="button" onClick={() => moveLayer('down')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold">
                  <ArrowDown className="h-3 w-3 inline mr-1" />Send Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = `v_${Date.now()}`;
                    setShapes((prev) => [...prev, { ...selected, id, x: Math.min(280, selected.x + 18), y: Math.min(125, selected.y + 12) }]);
                    setSelectedId(id);
                  }}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-bold text-strand-systems-deep"
                >
                  <Copy className="h-3 w-3 inline mr-1" />Duplicate
                </button>
                {shapes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShapes((prev) => prev.filter((s) => s.id !== selected.id))}
                    className="rounded-lg border border-red-200 bg-strand-media-tint px-2 py-1 font-bold text-strand-media-deep"
                    aria-label="Delete selected vector shape"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <label className="block">
                <span className="font-bold text-slate-700">Position X ({selected.x})</span>
                <input
                  type="range"
                  min={35}
                  max={285}
                  value={selected.x}
                  onChange={(e) =>
                    setShapes((prev) => prev.map((s) => (s.id === selected.id ? { ...s, x: Number(e.target.value) } : s)))
                  }
                  className="w-full accent-strand-systems"
                />
              </label>

              <label className="block">
                <span className="font-bold text-slate-700">Scale Size ({selected.size}px)</span>
                <input
                  type="range"
                  min={28}
                  max={96}
                  value={selected.size}
                  onChange={(e) =>
                    setShapes((prev) => prev.map((s) => (s.id === selected.id ? { ...s, size: Number(e.target.value) } : s)))
                  }
                  className="w-full accent-strand-programming"
                />
              </label>

              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700">Fill:</span>
                {['#2554D4', '#E04E32', '#0F8B6D', '#D98A16', '#8A1538'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      setShapes((prev) => prev.map((s) => (s.id === selected.id ? { ...s, color: hex } : s)))
                    }
                    className="h-5 w-5 rounded-full border-2 border-white shadow-xs"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. Y6 U5 — 3D CAD WORKPLANE DESIGNER (REPLACES TINKERCAD)
 * ============================================================================ */
export function Interactive3dCadLab() {
  const [widthMm, setWidthMm] = useState(60);
  const [heightMm, setHeightMm] = useState(40);
  const [carveHole, setCarveHole] = useState(false);
  const [preset, setPreset] = useState<'keyring' | 'windtower' | 'case'>('keyring');

  const applyPreset = (p: 'keyring' | 'windtower' | 'case') => {
    setPreset(p);
    if (p === 'keyring') {
      setWidthMm(70);
      setHeightMm(26);
      setCarveHole(true);
    } else if (p === 'windtower') {
      setWidthMm(44);
      setHeightMm(68);
      setCarveHole(true);
    } else {
      setWidthMm(62);
      setHeightMm(46);
      setCarveHole(false);
    }
  };

  return (
    <div className="liquid-glass-card space-y-3 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/posters/hero-computing-lab.jpg"
        alt="3D CAD Workplane Designer Sci-Fi Lab"
        title="3D CAD Workplane Designer"
        subtitle="Extrude solid geometry, carve boolean holes, and test real-world engineering dimensions in millimetres."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
          <Box className="h-4 w-4 text-blue-700 dark:text-amber-400" />
          <span>3D CAD Workplane Designer (Solid + Hole + Group · No Tinkercad Required)</span>
        </div>
        <div className="flex gap-1.5">
          {(
            [
              { id: 'keyring', label: 'Nameplate' },
              { id: 'windtower', label: 'Qatar Wind-Tower' },
              { id: 'case', label: 'micro:bit Case' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`rounded-lg border px-2 py-1 text-xs font-bold ${
                preset === p.id ? 'border-strand-systems bg-strand-systems text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-6 flex justify-center rounded-xl border border-blue-200 bg-white p-3">
          <svg viewBox="0 0 240 140" className="w-full max-w-[260px] h-36">
            {/* Isometric Blue Tinkercad-style Workplane */}
            <polygon points="20,104 220,104 192,130 48,130" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.5" />
            {/* 3D Solid Block */}
            <rect
              x={120 - widthMm}
              y={104 - heightMm}
              width={widthMm * 2}
              height={heightMm}
              rx="4"
              fill="#2554D4"
              stroke="#1E3A8A"
              strokeWidth="2"
            />
            {/* Top 3D Extrusion Face */}
            <polygon
              points={`${120 - widthMm},${104 - heightMm} ${120 - widthMm + 16},${104 - heightMm - 12} ${120 + widthMm + 16},${104 - heightMm - 12} ${120 + widthMm},${104 - heightMm}`}
              fill="#60A5FA"
              stroke="#1E3A8A"
              strokeWidth="1.5"
            />
            {/* Side 3D Face */}
            <polygon
              points={`${120 + widthMm},${104 - heightMm} ${120 + widthMm + 16},${104 - heightMm - 12} ${120 + widthMm + 16},${104 - 12} ${120 + widthMm},104`}
              fill="#1D4ED8"
              stroke="#1E3A8A"
              strokeWidth="1.5"
            />
            {/* Carved Hole Preview */}
            <rect
              x={120 - widthMm * 0.45}
              y={104 - heightMm * 0.72}
              width={widthMm * 0.9}
              height={heightMm * 0.54}
              rx="3"
              fill={carveHole ? '#F0F9FF' : 'rgba(245,158,11,0.45)'}
              stroke={carveHole ? '#1E3A8A' : '#D98A16'}
              strokeWidth="2"
              strokeDasharray={carveHole ? 'none' : '4 3'}
            />
          </svg>
        </div>

        <div className="lg:col-span-6 space-y-2.5 text-xs">
          <label className="block">
            <span className="flex justify-between font-bold text-slate-700">
              <span>Width (X-Axis)</span>
              <span className="font-mono">{widthMm} mm</span>
            </span>
            <input
              type="range"
              min={26}
              max={82}
              value={widthMm}
              onChange={(e) => setWidthMm(Number(e.target.value))}
              className="w-full accent-strand-systems"
            />
          </label>
          <label className="block">
            <span className="flex justify-between font-bold text-slate-700">
              <span>Height (Z-Axis)</span>
              <span className="font-mono">{heightMm} mm</span>
            </span>
            <input
              type="range"
              min={20}
              max={76}
              value={heightMm}
              onChange={(e) => setHeightMm(Number(e.target.value))}
              className="w-full accent-strand-programming"
            />
          </label>
          <button
            type="button"
            onClick={() => setCarveHole((v) => !v)}
            className="studio-btn-primary text-xs px-3.5 py-2 w-full"
          >
            {carveHole ? 'Ungroup Shapes (Inspect Hole Volume)' : 'Group Solid + Hole (Carve 3D Cutout!)'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. Y3 U3 — SCRATCH MUSICAL SEQUENCE STUDIO (REAL WEB AUDIO NOTES)
 * ============================================================================ */
const MUSIC_BLOCKS = [
  { id: 'c4', label: 'play note C4 (262 Hz)', freq: 261.63, color: '#8B5CF6' },
  { id: 'e4', label: 'play note E4 (330 Hz)', freq: 329.63, color: '#2554D4' },
  { id: 'g4', label: 'play note G4 (392 Hz)', freq: 392.0, color: '#0F8B6D' },
  { id: 'c5', label: 'play note High C5 (523 Hz)', freq: 523.25, color: '#D98A16' },
] as const;

export function InteractiveScratchMusicLab() {
  const [sequence, setSequence] = useState<Array<(typeof MUSIC_BLOCKS)[number]>>([
    MUSIC_BLOCKS[0],
    MUSIC_BLOCKS[1],
    MUSIC_BLOCKS[2],
    MUSIC_BLOCKS[3],
  ]);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const playNote = (freq: number) => {
    if (magicSoundFx.isMuted()) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const peak = Math.max(0.001, 0.18 * magicSoundFx.getVolume());
      gain.gain.setValueAtTime(peak, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      // Ignore audio block in headless contexts
    }
  };

  const runSequence = () => {
    sequence.forEach((blk, idx) => {
      window.setTimeout(() => {
        setActiveIdx(idx);
        playNote(blk.freq);
        if (idx === sequence.length - 1) {
          window.setTimeout(() => setActiveIdx(null), 320);
        }
      }, idx * 320);
    });
  };

  const swapWithNext = (idx: number) => {
    if (idx >= sequence.length - 1) return;
    setSequence((prev) => {
      const copy = [...prev];
      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
      return copy;
    });
  };

  return (
    <div className="liquid-glass-card space-y-3 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/games/arena-bug-buster-hd.jpg"
        alt="Scratch Sound Sequence Studio Sci-Fi Lab"
        title="Scratch Sound Sequence Studio"
        subtitle="Reorder audio synth blocks and trigger the Green Flag to test sequential execution."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
          <Music className="h-4 w-4 text-blue-700 dark:text-amber-400" />
          <span>Scratch Sound Sequence Studio (Live Audio Synth)</span>
        </div>
        <button type="button" onClick={runSequence} className="studio-btn-primary text-xs px-3.5 py-1.5">
          <Play className="h-3.5 w-3.5" />
          Green Flag · Play Sequence
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="rounded-xl bg-amber-400 px-3 py-1.5 font-mono text-xs font-extrabold text-slate-950 inline-block">
          when ⚑ green flag clicked
        </div>
        {sequence.map((blk, idx) => (
          <div
            key={`${blk.id}-${idx}`}
            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold text-white transition-all ${
              activeIdx === idx ? 'ring-4 ring-amber-300 scale-[1.01]' : ''
            }`}
            style={{ backgroundColor: blk.color }}
          >
            <span className="font-mono">
              {idx + 1}. {blk.label}
            </span>
            <button
              type="button"
              onClick={() => swapWithNext(idx)}
              disabled={idx === sequence.length - 1}
              className="rounded-md bg-white/20 px-2 py-0.5 text-xs font-extrabold hover:bg-white/30 disabled:opacity-40"
            >
              Move Down ↓
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. Y3 U6 — EVENT-DRIVEN MAZE & PEN STUDIO (SCRATCH EVENTS & ACTIONS)
 * ============================================================================ */
export function InteractiveEventsMazeLab() {
  const [mazeState, setMazeState] = useState<{
    pos: { x: number; y: number };
    trail: Array<{ x: number; y: number; color: string }>;
  }>({
    pos: { x: 1, y: 1 },
    trail: [{ x: 1, y: 1, color: '#2554D4' }],
  });
  const [penDown, setPenDown] = useState(true);
  const [penColor, setPenColor] = useState('#2554D4');

  const { pos, trail } = mazeState;

  const move = (dx: number, dy: number) => {
    setMazeState((prev) => {
      const nx = Math.max(0, Math.min(4, prev.pos.x + dx));
      const ny = Math.max(0, Math.min(3, prev.pos.y + dy));
      const nextTrail = penDown
        ? [
            ...prev.trail.filter((t) => !(t.x === nx && t.y === ny)),
            { x: nx, y: ny, color: penColor },
          ]
        : prev.trail;
      return {
        pos: { x: nx, y: ny },
        trail: nextTrail,
      };
    });
  };

  const reachedGoal = pos.x === 4 && pos.y === 3;
  const penOptions = [
    { hex: '#2554D4', label: 'Pen colour blue' },
    { hex: '#E04E32', label: 'Pen colour coral' },
    { hex: '#0F8B6D', label: 'Pen colour green' },
  ];

  return (
    <div className="liquid-glass-card space-y-3 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/games/arena-bug-buster-hd.jpg"
        alt="Scratch Events and Pen Maze Sci-Fi Lab"
        title="Scratch Events & Pen Maze Studio"
        subtitle="Trigger directional events, toggle pen trails, and navigate the rover to the golden star."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
          <Compass className="h-4 w-4 text-blue-700 dark:text-amber-400" />
          <span>Scratch Events &amp; Pen Maze Studio</span>
        </div>
        {reachedGoal && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Goal Reached!
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-6 grid grid-cols-5 gap-1 rounded-xl border-2 border-slate-200 bg-white p-2">
          {Array.from({ length: 20 }, (_, i) => {
            const gx = i % 5;
            const gy = Math.floor(i / 5);
            const isHero = pos.x === gx && pos.y === gy;
            const isGoal = gx === 4 && gy === 3;
            const mark = trail.find((t) => t.x === gx && t.y === gy);
            return (
              <div
                key={i}
                className="flex h-10 items-center justify-center rounded-lg border border-slate-100 text-xs font-extrabold"
                style={{
                  backgroundColor: isHero
                    ? '#2554D4'
                    : isGoal
                      ? '#FEF3C7'
                      : mark
                        ? `${mark.color}25`
                        : '#F8FAFC',
                  color: isHero ? '#FFFFFF' : '#111827',
                }}
              >
                {isHero ? '🤖' : isGoal ? '★' : mark ? '•' : ''}
              </div>
            );
          })}
        </div>

        <div className="md:col-span-6 space-y-2.5 text-xs">
          <div className="grid grid-cols-3 gap-1.5 max-w-[180px]">
            <div />
            <button type="button" onClick={() => move(0, -1)} className="rounded-lg border border-slate-300 bg-white py-1.5 font-extrabold">↑ Up</button>
            <div />
            <button type="button" onClick={() => move(-1, 0)} className="rounded-lg border border-slate-300 bg-white py-1.5 font-extrabold">← Left</button>
            <button type="button" onClick={() => move(0, 1)} className="rounded-lg border border-slate-300 bg-white py-1.5 font-extrabold">↓ Down</button>
            <button type="button" onClick={() => move(1, 0)} className="rounded-lg border border-slate-300 bg-white py-1.5 font-extrabold">→ Right</button>
          </div>
          <div className="flex flex-wrap gap-1.5 items-center">
            <button
              type="button"
              onClick={() => setPenDown((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 font-bold ${
                penDown ? 'border-strand-programming bg-strand-programming text-white' : 'border-slate-300 bg-white'
              }`}
            >
              Pen: {penDown ? 'Down ✎' : 'Up'}
            </button>
            {penOptions.map(({ hex, label }) => (
              <button
                key={hex}
                type="button"
                aria-label={label}
                aria-pressed={penColor === hex}
                onClick={() => setPenColor(hex)}
                className={`h-6 w-6 rounded-full border-2 border-white shadow-xs transition-shadow ${
                  penColor === hex ? 'ring-2 ring-offset-1 ring-slate-900' : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <button
              type="button"
              onClick={() =>
                setMazeState({
                  pos: { x: 1, y: 1 },
                  trail: [{ x: 1, y: 1, color: penColor }],
                })
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold"
            >
              Clear Stage
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. Y4 U6 — COUNT-CONTROLLED VS INFINITE LOOP GAME LAB
 * ============================================================================ */
export function InteractiveLoopGameLab() {
  const [loopType, setLoopType] = useState<'count' | 'forever'>('count');
  const [repeatCount, setRepeatCount] = useState(5);
  const [ticks, setTicks] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setTicks((prev) => {
        if (loopType === 'count' && prev + 1 >= repeatCount) {
          setRunning(false);
          return repeatCount;
        }
        return prev + 1;
      });
    }, 320);
    return () => window.clearInterval(id);
  }, [running, loopType, repeatCount]);

  return (
    <div className="liquid-glass-card space-y-3 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/games/arena-bug-buster-hd.jpg"
        alt="Count-Controlled vs Infinite Loop Game Sci-Fi Lab"
        title="Count-Controlled vs Infinite Loop Lab"
        subtitle="Compare finite repeat counters against forever loops in real time."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
          <Gamepad2 className="h-4 w-4 text-blue-700 dark:text-amber-400" />
          <span>Count-Controlled vs Infinite Loop Game Lab</span>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setLoopType('count');
              setRunning(false);
              setTicks(0);
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
              loopType === 'count' ? 'border-strand-systems bg-strand-systems text-white' : 'border-slate-200 bg-white'
            }`}
          >
            repeat ({repeatCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setLoopType('forever');
              setRunning(false);
              setTicks(0);
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
              loopType === 'forever' ? 'border-strand-media bg-strand-media text-white' : 'border-slate-200 bg-white'
            }`}
          >
            forever ∞
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 text-xs">
          {loopType === 'count' && (
            <label className="block">
              <span className="font-bold text-slate-700">Repeat Count: {repeatCount} jumps</span>
              <input
                type="range"
                min={2}
                max={10}
                value={repeatCount}
                onChange={(e) => setRepeatCount(Number(e.target.value))}
                className="w-full accent-strand-systems"
              />
            </label>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setTicks(0);
                setRunning(true);
              }}
              className="studio-btn-primary text-xs px-3 py-1.5 flex-1"
            >
              <Play className="h-3.5 w-3.5" />
              Start Loop
            </button>
            <button
              type="button"
              onClick={() => setRunning(false)}
              className="studio-btn-secondary text-xs px-3 py-1.5"
            >
              Stop
            </button>
          </div>
        </div>

        <div className="rounded-xl border-2 border-slate-800 bg-slate-900 p-4 text-white flex items-center justify-between">
          <div>
            <div className="font-mono text-xs text-emerald-300">LIVE LOOP COUNTER</div>
            <div className="font-mono text-2xl font-extrabold">
              {ticks} {loopType === 'count' ? `/ ${repeatCount}` : '∞'}
            </div>
            <div className="text-xs text-slate-300">
              {running ? 'Loop executing…' : ticks > 0 && loopType === 'count' ? 'Stopped automatically!' : 'Ready'}
            </div>
          </div>
          <div
            className={`text-3xl transition-transform ${running && ticks % 2 === 1 ? '-translate-y-2' : ''}`}
          >
            🚀
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. Y5 U6 — SELECTION IN QUIZZES LOGIC FLOWCHART LAB
 * ============================================================================ */
export function InteractiveSelectionQuizLab() {
  const [answerInput, setAnswerInput] = useState('Doha');
  const isTrue = answerInput.trim().toLowerCase() === 'doha';

  return (
    <div className="liquid-glass-card space-y-3 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/games/arena-bug-buster-hd.jpg"
        alt="IF THEN ELSE Quiz Logic Sci-Fi Lab"
        title="IF / THEN / ELSE Selection Logic Lab"
        subtitle="Test boolean conditions live and watch signals route down the TRUE or FALSE branch."
      />
      <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
        <GitBranch className="h-4 w-4 text-blue-700 dark:text-amber-400" />
        <span>Interactive IF / THEN / ELSE Quiz Logic Wire Tester</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center text-xs">
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="font-bold text-slate-800">Question: What is the capital of Qatar?</div>
          <input aria-label="Type an answer to test"
            type="text"
            value={answerInput}
            onChange={(e) => setAnswerInput(e.target.value)}
            placeholder="Type an answer to test…"
            className="studio-input w-full py-1.5 px-2.5 text-xs font-bold"
          />
          <div className="font-mono text-xs text-strand-systems">
            Condition: answer = &quot;Doha&quot; → <strong>{isTrue ? 'TRUE' : 'FALSE'}</strong>
          </div>
        </div>

        <div
          className={`rounded-xl border-2 p-3 transition-all ${
            isTrue ? 'border-emerald-500 bg-emerald-100 text-emerald-950 shadow-sm' : 'border-slate-200 bg-slate-50 text-slate-400'
          }`}
        >
          <div className="font-mono text-xs font-extrabold">THEN (TRUE BRANCH)</div>
          <div className="mt-1 font-bold">say &quot;Spot on! +10 Points!&quot;</div>
        </div>

        <div
          className={`rounded-xl border-2 p-3 transition-all ${
            !isTrue ? 'border-red-500 bg-strand-media-tint text-strand-media-deep shadow-sm' : 'border-slate-200 bg-slate-50 text-slate-400'
          }`}
        >
          <div className="font-mono text-xs font-extrabold">ELSE (FALSE BRANCH)</div>
          <div className="mt-1 font-bold">say &quot;Not quite—try again!&quot;</div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. Y6 U3 — MULTI-VARIABLE GAME & INITIALISATION BUG TRACER
 * ============================================================================ */
export function InteractiveVariablesGameLab() {
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [initBugEnabled, setInitBugEnabled] = useState(false);

  const handleRestart = () => {
    if (!initBugEnabled) {
      setScore(0);
    }
    setLives(3);
  };

  return (
    <div className="liquid-glass-card space-y-3 rounded-2xl border border-blue-200/80 dark:border-blue-500/35 bg-white/95 dark:bg-slate-900/90 p-4 shadow-md">
      <Ks2SciFiLabBanner
        src="/assets/games/arena-bug-buster-hd.jpg"
        alt="Multi-Variable Watch Table and Bug Tracer Sci-Fi Lab"
        title="Multi-Variable Watch Table & Bug Tracer"
        subtitle="Track live score and lives variables and diagnose missing initialisation bugs."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-amber-300">
          <Sliders className="h-4 w-4 text-blue-700 dark:text-amber-400" />
          <span>Multi-Variable Watch Table &amp; Initialisation Bug Lab</span>
        </div>
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-950">
          <input
            type="checkbox"
            checked={initBugEnabled}
            onChange={(e) => setInitBugEnabled(e.target.checked)}
            className="accent-amber-600"
          />
          Simulate Missing “set score to 0” Bug
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setScore((s) => s + 10)}
            className="studio-btn-primary text-xs px-3 py-2"
          >
            Collect Star (+10 score)
          </button>
          <button
            type="button"
            onClick={() => setLives((l) => Math.max(0, l - 1))}
            className="rounded-xl border-2 border-red-300 bg-strand-media-tint px-3 py-2 text-xs font-extrabold text-strand-media-deep"
          >
            Hit Obstacle (-1 life)
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="studio-btn-secondary text-xs px-3 py-2"
          >
            ⚑ Restart Game
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div className="rounded-xl border border-blue-200 bg-white p-3">
            <div className="text-xs font-bold text-slate-500">VARIABLE: score</div>
            <div className="mt-0.5 text-xl font-extrabold text-strand-systems">{score}</div>
          </div>
          <div className="rounded-xl border border-red-200 bg-white p-3">
            <div className="text-xs font-bold text-slate-500">VARIABLE: lives</div>
            <div className="mt-0.5 text-xl font-extrabold text-strand-media-deep">{lives}</div>
          </div>
        </div>
      </div>

      {initBugEnabled && score > 0 && (
        <p className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-950">
          Bug Alert! Press “Restart Game” now—notice how <code>score</code> stays at {score} because <code>set score to 0</code> was omitted!
        </p>
      )}
    </div>
  );
}

/* ============================================================================
 * 10. RGB BITMAP & PIXEL ZOOMER LAB (8×8 / 16×16, HEX, BINARY, EYEDROPPER)
 * ============================================================================ */
function rgbToHex(r: number, g: number, b: number): string {
  const toH = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`.toUpperCase();
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 6 ? clean : '1E3A8A';
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0,
  };
}

function to8BitBinary(val: number): string {
  return Math.max(0, Math.min(255, Math.round(val))).toString(2).padStart(8, '0');
}

function buildStarterGrid(size: 8 | 16, pattern: 'crest' | 'heart' | 'blank'): string[] {
  const cells = new Array<string>(size * size).fill('#0F172A');
  if (pattern === 'blank') return cells;
  const setPx = (x: number, y: number, colour: string) => {
    if (x >= 0 && x < size && y >= 0 && y < size) {
      cells[y * size + x] = colour;
    }
  };
  if (pattern === 'crest') {
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const edge = x === 1 || x === size - 2 || y === 1 || y === size - 2;
        if (edge) {
          setPx(x, y, '#F59E0B');
        } else if (x < size / 2 && y < size / 2) {
          setPx(x, y, '#1E3A8A');
        } else if (x >= size / 2 && y < size / 2) {
          setPx(x, y, '#E04E32');
        } else if (x < size / 2 && y >= size / 2) {
          setPx(x, y, '#0F8B6D');
        } else {
          setPx(x, y, '#2554D4');
        }
      }
    }
    return cells;
  }
  // Heart pattern scaled nicely for 8x8 or 16x16
  const heart8 = [
    '01100110',
    '11111111',
    '11111111',
    '11111111',
    '01111110',
    '00111100',
    '00011000',
    '00000000',
  ];
  const scale = size === 16 ? 2 : 1;
  for (let ry = 0; ry < 8; ry++) {
    for (let rx = 0; rx < 8; rx++) {
      if (heart8[ry][rx] === '1') {
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            setPx(rx * scale + dx, ry * scale + dy, '#E04E32');
          }
        }
      }
    }
  }
  return cells;
}

export function InteractiveBitmapRgbZoomerLab() {
  const [gridSize, setGridSize] = useState<8 | 16>(8);
  const [pixels, setPixels] = useState<string[]>(() => buildStarterGrid(8, 'crest'));
  const [red, setRed] = useState(245);
  const [green, setGreen] = useState(158);
  const [blue, setBlue] = useState(11);
  const [tool, setTool] = useState<'paint' | 'eyedropper'>('paint');
  const [zoomCompare, setZoomCompare] = useState(true);
  const [activeCoord, setActiveCoord] = useState<{ x: number; y: number }>({ x: 1, y: 1 });

  const selectedHex = rgbToHex(red, green, blue);

  const handleResize = (nextSize: 8 | 16) => {
    setGridSize(nextSize);
    setPixels(buildStarterGrid(nextSize, 'crest'));
    setActiveCoord({ x: 1, y: 1 });
    magicSoundFx.playToggle(true);
  };

  const handlePixelClick = (idx: number) => {
    const x = idx % gridSize;
    const y = Math.floor(idx / gridSize);
    setActiveCoord({ x, y });
    if (tool === 'eyedropper') {
      const picked = hexToRgb(pixels[idx] || '#0F172A');
      setRed(picked.r);
      setGreen(picked.g);
      setBlue(picked.b);
      magicSoundFx.playToggle(true);
      return;
    }
    setPixels((prev) => {
      const next = [...prev];
      next[idx] = selectedHex;
      return next;
    });
    magicSoundFx.playToggle(true);
  };

  const activePixelHex = pixels[activeCoord.y * gridSize + activeCoord.x] || selectedHex;
  const activeRgb = hexToRgb(activePixelHex);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-blue-400/40 bg-slate-950 p-4 text-white shadow-xl ring-1 ring-amber-400/20 space-y-4">
      <img
        src="/assets/games/cover-pixel-forge.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="relative z-10">
        <Ks2SciFiLabBanner
          src="/assets/games/cover-pixel-forge.jpg"
          alt="Bitmap RGB Pixel Zoomer Optical Sci-Fi Lab"
          title="Bitmap RGB Pixel Zoomer & Binary Inspector"
          subtitle="Paint 8×8 or 16×16 bitmaps, sample colours with the eyedropper, and inspect live 24-bit RGB binary."
        />
      </div>
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            Real-World Optical Lab · Bitmap &amp; RGB Zoomer
          </p>
          <p className="text-xs text-slate-200">
            Mix Red, Green, and Blue light (0–255), paint pixels, sample with the eyedropper, and compare resolution zoom.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleResize(8)}
            className={`min-h-[48px] rounded-xl border-b-4 px-3.5 text-xs font-extrabold transition active:translate-y-[1px] ${
              gridSize === 8
                ? 'border-amber-700 bg-amber-400 text-slate-950'
                : 'border-slate-700 bg-slate-900/90 text-slate-100'
            }`}
          >
            8×8 (64 px)
          </button>
          <button
            type="button"
            onClick={() => handleResize(16)}
            className={`min-h-[48px] rounded-xl border-b-4 px-3.5 text-xs font-extrabold transition active:translate-y-[1px] ${
              gridSize === 16
                ? 'border-amber-700 bg-amber-400 text-slate-950'
                : 'border-slate-700 bg-slate-900/90 text-slate-100'
            }`}
          >
            16×16 (256 px)
          </button>
          <button
            type="button"
            onClick={() => setZoomCompare((z) => !z)}
            className={`min-h-[48px] rounded-xl border-b-4 px-3.5 text-xs font-extrabold transition active:translate-y-[1px] ${
              zoomCompare
                ? 'border-blue-950 bg-blue-700 text-white'
                : 'border-slate-700 bg-slate-900/90 text-slate-100'
            }`}
          >
            {zoomCompare ? 'Zoom Compare: On' : 'Zoom Compare: Off'}
          </button>
        </div>
      </div>

      <div className="relative z-10 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        {/* Zoomable Pixel Canvas */}
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/15 bg-slate-900/80 p-4 backdrop-blur-md">
          <div
            className="grid w-full max-w-[320px] aspect-square overflow-hidden rounded-xl border-2 border-amber-400/50 bg-slate-950 shadow-inner"
            style={{
              gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
              gap: gridSize === 8 ? '2px' : '1px',
            }}
            role="grid"
            aria-label={`${gridSize} by ${gridSize} interactive pixel grid`}
          >
            {pixels.map((hex, idx) => {
              const isFocused = idx === activeCoord.y * gridSize + activeCoord.x;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handlePixelClick(idx)}
                  aria-label={`Pixel ${idx % gridSize + 1}, ${Math.floor(idx / gridSize) + 1} colour ${hex}`}
                  className={`h-full w-full transition hover:brightness-110 ${
                    isFocused ? 'ring-2 ring-inset ring-amber-300' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
          {zoomCompare && (
            <div className="flex flex-wrap items-center justify-center gap-4 rounded-xl border border-white/10 bg-slate-950/80 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-300">True Size (1×):</span>
                <div
                  className="grid h-8 w-8 overflow-hidden rounded border border-white/30"
                  style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
                >
                  {pixels.map((hex, idx) => (
                    <span key={idx} style={{ backgroundColor: hex }} />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-300">4× Zoom:</span>
                <div
                  className="grid h-14 w-14 overflow-hidden rounded border border-amber-400/50"
                  style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
                >
                  {pixels.map((hex, idx) => (
                    <span key={idx} style={{ backgroundColor: hex }} />
                  ))}
                </div>
              </div>
              <span className="font-mono text-amber-300">
                {gridSize * gridSize} px · {gridSize * gridSize * 3} bytes RGB
              </span>
            </div>
          )}
        </div>

        {/* RGB Controls, Hex/Binary & Tools */}
        <div className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-slate-900/85 p-4 backdrop-blur-md">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTool('paint')}
              className={`min-h-[48px] rounded-xl border-b-4 px-3 text-xs font-extrabold transition active:translate-y-[1px] ${
                tool === 'paint'
                  ? 'border-emerald-800 bg-emerald-600 text-white'
                  : 'border-slate-700 bg-slate-800 text-slate-200'
              }`}
            >
              Paint Brush
            </button>
            <button
              type="button"
              onClick={() => setTool('eyedropper')}
              className={`min-h-[48px] rounded-xl border-b-4 px-3 text-xs font-extrabold transition active:translate-y-[1px] ${
                tool === 'eyedropper'
                  ? 'border-amber-700 bg-amber-400 text-slate-950'
                  : 'border-slate-700 bg-slate-800 text-slate-200'
              }`}
            >
              Eyedropper
            </button>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/80 p-3">
            <span
              className="h-11 w-11 shrink-0 rounded-xl border-2 border-white/40 shadow-inner"
              style={{ backgroundColor: selectedHex }}
              aria-label={`Selected colour ${selectedHex}`}
            />
            <div className="min-w-0 font-mono text-xs">
              <p className="font-extrabold text-amber-300">{selectedHex}</p>
              <p className="text-slate-300">
                RGB({red}, {green}, {blue})
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="block">
              <span className="flex justify-between font-bold text-red-300">
                <span>Red (R)</span>
                <span className="font-mono">{red} · {to8BitBinary(red)}</span>
              </span>
              <input
                type="range"
                min={0}
                max={255}
                value={red}
                onChange={(e) => setRed(Number(e.target.value))}
                className="mt-1 w-full accent-red-500"
              />
            </label>
            <label className="block">
              <span className="flex justify-between font-bold text-emerald-300">
                <span>Green (G)</span>
                <span className="font-mono">{green} · {to8BitBinary(green)}</span>
              </span>
              <input
                type="range"
                min={0}
                max={255}
                value={green}
                onChange={(e) => setGreen(Number(e.target.value))}
                className="mt-1 w-full accent-emerald-500"
              />
            </label>
            <label className="block">
              <span className="flex justify-between font-bold text-blue-300">
                <span>Blue (B)</span>
                <span className="font-mono">{blue} · {to8BitBinary(blue)}</span>
              </span>
              <input
                type="range"
                min={0}
                max={255}
                value={blue}
                onChange={(e) => setBlue(Number(e.target.value))}
                className="mt-1 w-full accent-blue-500"
              />
            </label>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/80 p-2.5 font-mono text-xs text-slate-200">
            <p className="font-bold text-amber-300">
              Active Pixel ({activeCoord.x + 1}, {activeCoord.y + 1}): {activePixelHex}
            </p>
            <p className="mt-1 text-slate-300">
              {to8BitBinary(activeRgb.r)} {to8BitBinary(activeRgb.g)} {to8BitBinary(activeRgb.b)}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setPixels(buildStarterGrid(gridSize, 'crest'))}
              className="min-h-[48px] rounded-xl border border-slate-600 bg-slate-800 px-2 text-xs font-bold text-white hover:bg-slate-700"
            >
              Crest
            </button>
            <button
              type="button"
              onClick={() => setPixels(buildStarterGrid(gridSize, 'heart'))}
              className="min-h-[48px] rounded-xl border border-slate-600 bg-slate-800 px-2 text-xs font-bold text-white hover:bg-slate-700"
            >
              Heart
            </button>
            <button
              type="button"
              onClick={() => setPixels(buildStarterGrid(gridSize, 'blank'))}
              className="min-h-[48px] rounded-xl border border-slate-600 bg-slate-800 px-2 text-xs font-bold text-white hover:bg-slate-700"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
