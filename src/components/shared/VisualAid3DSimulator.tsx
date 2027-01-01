import {
  Binary,
  Cable,
  Camera,
  Compass,
  Cpu,
  Layers,
  Maximize2,
  Minimize2,
  Move,
  Orbit,
  Package,
  Radio,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  getPlacedItemForSlot,
  isEdgeActive,
  type SystemSimulationReport,
  type VisualAidBoardDefinition,
  type VisualAidBoardState,
  type VisualAidItem,
} from '../../data/interactiveVisualAidsCatalog';
import {
  buildHardware3DModel,
  resolveHardwareModelType,
  type HardwareModelRig,
} from './HardwareModel3DFactory';
import { magicSoundFx } from '../../utils/magicSoundFx';

export interface VisualAid3DSimulatorProps {
  board: VisualAidBoardDefinition;
  boardState: VisualAidBoardState;
  simulation: SystemSimulationReport;
  interactionMode: 'inspect' | 'swap' | 'connect';
  pendingSourceSlotId: string | null;
  activeSimSlotId: string | null;
  compact?: boolean;
  isFullscreen?: boolean;
  resetToken: number;
  onToggleFullscreen?: () => void;
  onSlotActivate: (slot: VisualAidItem) => void;
  onSwapSlots: (slotIdA: string, slotIdB: string) => void;
  onFreeMoveNotice?: (movedName: string) => void;
}

type CameraPreset = 'studio' | 'top' | 'front';

interface SlotVisualEntry {
  slotId: string;
  homePos: THREE.Vector3;
  freeOffset: THREE.Vector3;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  liftY: number;
  tiltX: number;
  tiltZ: number;
  padGroup: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  holoSpinnerMesh: THREE.Mesh;
  holoColumnMesh: THREE.Mesh;
  holoColumnMat: THREE.MeshBasicMaterial;
  tetherLine: THREE.Line;
  tetherGeo: THREE.BufferGeometry;
  slotLabelSprite: THREE.Sprite;
  itemRoot: THREE.Group;
  shadowDisc: THREE.Mesh;
  pickProxy: THREE.Mesh;
  itemLabelSprite: THREE.Sprite;
  rig: HardwareModelRig | null;
  placedItemId: string;
  placedName: string;
  placedAccent: string;
  placedImageSrc: string;
  hideLabelsSnapshot: boolean;
  statusSnapshot: string;
}

export type SignalVisualStyle =
  | 'auto'
  | 'satellite'
  | 'pneumatic'
  | 'binary'
  | 'underground'
  | 'pcb'
  | 'wireless'
  | 'arc';
export type ResolvedSignalStyle = Exclude<SignalVisualStyle, 'auto'>;

const SIGNAL_STYLE_OPTIONS: ReadonlyArray<{
  id: SignalVisualStyle;
  label: string;
  hint: string;
}> = [
  { id: 'auto', label: 'Auto', hint: 'Best match for this lesson topic' },
  { id: 'satellite', label: 'Satellite', hint: 'Orbital laser relay bounce' },
  { id: 'pneumatic', label: 'Mail Tube', hint: 'Glowing capsules inside glass pipe' },
  { id: 'binary', label: '0 & 1', hint: 'Flowing binary digits' },
  { id: 'underground', label: 'Underground', hint: 'Subterranean fibre tunnel' },
  { id: 'pcb', label: 'Circuit', hint: 'Gold motherboard trace' },
  { id: 'wireless', label: 'Wireless', hint: 'Expanding Wi-Fi signal rings' },
  { id: 'arc', label: 'Arc', hint: 'Overhead plasma cable' },
];

export function resolveAutoSignalStyle(board: VisualAidBoardDefinition): ResolvedSignalStyle {
  const hay = `${board.id} ${board.title} ${board.strandTag} ${board.summary}`.toLowerCase();
  if (/packet|mail|email|message|collab|share|send|transfer/.test(hay)) {
    return 'pneumatic';
  }
  if (/network|internet|web|cloud|server|route|world|global|sat/.test(hay)) {
    return 'satellite';
  }
  if (/code|program|algo|logic|data|binary|bit|search|database|sheet|branch/.test(hay)) {
    return 'binary';
  }
  if (/radio|wireless|sensor|sound|audio|music|broadcast|bluetooth/.test(hay)) {
    return 'wireless';
  }
  return 'pcb';
}

interface CableVisualEntry {
  id: string;
  fromId: string;
  toId: string;
  style: ResolvedSignalStyle;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  packets: THREE.Object3D[];
  packetMat: THREE.MeshStandardMaterial;
  viaNodes: THREE.Mesh[];
  waveRings: THREE.Mesh[];
  waveMat: THREE.MeshBasicMaterial | null;
  relayRig: THREE.Group | null;
  curve: THREE.CatmullRomCurve3;
  lastFrom: THREE.Vector3;
  lastTo: THREE.Vector3;
  state: 'active' | 'misplaced' | 'broken' | 'idle';
}

const BOARD_HALF_X = 4.6;
const BOARD_HALF_Z = 2.65;
const CLAMP_HALF_X = 5.35;
const CLAMP_HALF_Z = 3.05;
const SNAP_SWAP_RADIUS = 1.5;
const SNAP_HOME_RADIUS = 1.1;

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  const probe = document.createElement('canvas');
  try {
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return true;
  }
}

function slotToWorkbenchCoords(slot: VisualAidItem): THREE.Vector3 {
  const x = ((slot.x - 50) / 50) * BOARD_HALF_X;
  const z = ((slot.y - 50) / 50) * BOARD_HALF_Z;
  return new THREE.Vector3(x, 0, z);
}

/**
 * Generates a high-definition cinematic sci-fi holographic circuit deck texture
 * with deep obsidian-titanium carbon base, electric cyan hex/grid traces,
 * radial radar reticle, and corner targeting brackets.
 */
function createSciFiDeckTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep cosmic titanium radial gradient
    const bg = ctx.createRadialGradient(512, 512, 60, 512, 512, 720);
    bg.addColorStop(0, '#0f203d');
    bg.addColorStop(0.55, '#091428');
    bg.addColorStop(1, '#040915');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle micro-grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
    ctx.lineWidth = 1;
    for (let p = 0; p <= 1024; p += 32) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(1024, p);
      ctx.stroke();
    }

    // Major illuminated engineering grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 2;
    for (let p = 0; p <= 1024; p += 128) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(1024, p);
      ctx.stroke();
    }

    // Central holographic radar telemetry rings
    ctx.save();
    ctx.translate(512, 512);
    for (const [radius, alpha, dash] of [
      [140, 0.28, [14, 10]],
      [270, 0.2, [24, 14]],
      [405, 0.16, [8, 12]],
    ] as [number, number, number[]][]) {
      ctx.strokeStyle = `rgba(34, 211, 238, ${alpha})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Circuit bus pathways radiating from the core
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.25)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 140, Math.sin(a) * 140);
      ctx.lineTo(Math.cos(a) * 430, Math.sin(a) * 430);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 430, Math.sin(a) * 430, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Glowing cyan perimeter command frame & corner HUD brackets
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 984, 984);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = 7;
    const arm = 58;
    const corners: [number, number, number, number][] = [
      [20, 20, 1, 1],
      [1004, 20, -1, 1],
      [20, 1004, 1, -1],
      [1004, 1004, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * arm);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Compact, razor-sharp futuristic HUD billboard tag floating above each 3D hardware object.
 */
function createBillboardTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  tone: 'neutral' | 'ok' | 'warn' | 'error' | 'focus',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 136;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 136);

    const bg =
      tone === 'error'
        ? 'rgba(76, 5, 25, 0.94)'
        : tone === 'warn'
          ? 'rgba(69, 26, 3, 0.94)'
          : tone === 'focus'
            ? 'rgba(23, 37, 84, 0.95)'
            : 'rgba(6, 15, 34, 0.92)';
    const border =
      tone === 'error'
        ? '#fb7185'
        : tone === 'warn'
          ? '#fbbf24'
          : tone === 'ok'
            ? '#22d3ee'
            : tone === 'focus'
              ? '#60a5fa'
              : accentHex;

    // Chamfered sci-fi HUD plate
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(10, 10, 492, 116, 18);
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = border;
    ctx.stroke();

    // Glowing left energy bar
    ctx.fillStyle = border;
    ctx.beginPath();
    ctx.roundRect(24, 26, 10, 84, 5);
    ctx.fill();

    // Top-right HUD accent ticks
    ctx.fillStyle = border;
    ctx.fillRect(452, 22, 32, 5);
    ctx.fillRect(470, 32, 14, 4);

    // Title
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 30px Inter, system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    const trimmedTitle = title.length > 22 ? `${title.slice(0, 21)}…` : title;
    ctx.fillText(trimmedTitle, 50, 52);

    // Status line
    ctx.fillStyle =
      tone === 'error'
        ? '#fda4af'
        : tone === 'warn'
          ? '#fde68a'
          : tone === 'ok'
            ? '#34d399'
            : '#93c5fd';
    ctx.font = '700 22px ui-monospace, SFMono-Regular, monospace';
    const trimmedSub = subtitle.toUpperCase();
    ctx.fillText(`● ${trimmedSub}`, 50, 94);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createSlotBadgeTexture(
  badge: string,
  roleLabel: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 448;
  canvas.height = 92;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 448, 92);
    ctx.fillStyle = 'rgba(4, 12, 28, 0.94)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 432, 76, 16);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(20, 20, 50, 52, 10);
    ctx.fill();

    ctx.fillStyle = accentHex.toUpperCase() === '#D98A16' ? '#111827' : '#ffffff';
    ctx.font = '800 28px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, 45, 47);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
    const trimmed = roleLabel.length > 20 ? `${roleLabel.slice(0, 19)}…` : roleLabel;
    ctx.fillText(trimmed, 86, 47);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    const disposeMat = (m: THREE.Material) => {
      const std = m as THREE.MeshStandardMaterial;
      if (std.map) std.map.dispose();
      if (std.emissiveMap) std.emissiveMap.dispose();
      if (std.roughnessMap) std.roughnessMap.dispose();
      if (std.normalMap) std.normalMap.dispose();
      m.dispose();
    };
    if (Array.isArray(mat)) {
      mat.forEach(disposeMat);
    } else if (mat && typeof mat.dispose === 'function') {
      disposeMat(mat);
    }
  });
}

function createBinaryGlyphTexture(digit: '0' | '1', colorHex: string): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const glow = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    glow.addColorStop(0, `${colorHex}dd`);
    glow.addColorStop(0.55, `${colorHex}44`);
    glow.addColorStop(1, `${colorHex}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(18, 16, size - 36, size - 32, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(digit, size / 2, size / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRelaySatelliteRig(): THREE.Group {
  const group = new THREE.Group();
  // Central gold foil satellite bus
  const bus = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.18, 0.22),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.78, roughness: 0.28 })
  );
  group.add(bus);

  // Twin royal-blue solar wing arrays with matte frames
  const wingMat = new THREE.MeshStandardMaterial({
    color: '#1d4ed8',
    emissive: '#0284c7',
    emissiveIntensity: 0.35,
    metalness: 0.35,
    roughness: 0.22,
  });
  const strutMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.3 });
  const wingGeo = new THREE.BoxGeometry(0.46, 0.024, 0.24);
  const strutGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, strutMat);
    strut.rotation.z = Math.PI / 2;
    strut.position.x = side * 0.18;
    group.add(strut);

    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.position.x = side * 0.44;
    wing.rotation.x = 0.28;
    group.add(wing);
  }

  // Downward-facing glowing parabolic dish + beacon mast
  const dish = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.12, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#22d3ee',
      emissiveIntensity: 0.75,
      metalness: 0.7,
      roughness: 0.2,
      side: THREE.DoubleSide,
    })
  );
  dish.position.y = -0.14;
  group.add(dish);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 10, 10),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#34d399',
      emissiveIntensity: 2.2,
      roughness: 0.1,
    })
  );
  beacon.position.y = 0.16;
  group.add(beacon);

  return group;
}

function createCourierCapsuleMesh(bandMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.058, 0.16, 6, 12),
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.18,
      metalness: 0.35,
      transparent: true,
      opacity: 0.94,
    })
  );
  shell.rotation.z = Math.PI / 2;
  g.add(shell);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.065, 14), bandMat);
  band.rotation.z = Math.PI / 2;
  g.add(band);
  return g;
}

function buildCableCurve(
  from: THREE.Vector3,
  to: THREE.Vector3,
  style: ResolvedSignalStyle = 'arc'
): THREE.CatmullRomCurve3 {
  if (style === 'satellite') {
    const start = new THREE.Vector3(from.x, Math.max(0.28, from.y + 0.28), from.z);
    const end = new THREE.Vector3(to.x, Math.max(0.28, to.y + 0.28), to.z);
    const mid = new THREE.Vector3().lerpVectors(start, end, 0.5);
    mid.y = Math.max(start.y, end.y) + 2.35;
    return new THREE.CatmullRomCurve3([start, mid, end], false, 'centripetal', 0.15);
  }

  if (style === 'pneumatic') {
    const start = new THREE.Vector3(from.x, Math.max(0.22, from.y + 0.22), from.z);
    const end = new THREE.Vector3(to.x, Math.max(0.22, to.y + 0.22), to.z);
    const mid1 = new THREE.Vector3().lerpVectors(start, end, 0.3);
    const mid2 = new THREE.Vector3().lerpVectors(start, end, 0.7);
    mid1.y = Math.max(start.y, end.y) + 0.58;
    mid2.y = Math.max(start.y, end.y) + 0.58;
    return new THREE.CatmullRomCurve3([start, mid1, mid2, end], false, 'centripetal', 0.35);
  }

  if (style === 'underground') {
    const start = new THREE.Vector3(from.x, Math.max(0.08, from.y + 0.08), from.z);
    const end = new THREE.Vector3(to.x, Math.max(0.08, to.y + 0.08), to.z);
    const trenchDepth = -0.58;
    const dropA = new THREE.Vector3(from.x, trenchDepth, from.z);
    const midA = new THREE.Vector3().lerpVectors(dropA, new THREE.Vector3(to.x, trenchDepth, to.z), 0.18);
    const midB = new THREE.Vector3().lerpVectors(dropA, new THREE.Vector3(to.x, trenchDepth, to.z), 0.82);
    const dropB = new THREE.Vector3(to.x, trenchDepth, to.z);
    return new THREE.CatmullRomCurve3([start, dropA, midA, midB, dropB, end], false, 'centripetal', 0.25);
  }

  if (style === 'pcb') {
    const y = 0.06;
    const start = new THREE.Vector3(from.x, y, from.z);
    const end = new THREE.Vector3(to.x, y, to.z);
    const midX = (from.x + to.x) * 0.5;
    const zOffset = Math.sign(to.z - from.z || 1) * Math.min(0.45, Math.abs(to.z - from.z) * 0.25);
    const bend1 = new THREE.Vector3(midX - 0.35, y, from.z);
    const bend2 = new THREE.Vector3(midX, y, (from.z + to.z) * 0.5 + zOffset);
    const bend3 = new THREE.Vector3(midX + 0.35, y, to.z);
    return new THREE.CatmullRomCurve3([start, bend1, bend2, bend3, end], false, 'centripetal', 0.1);
  }

  if (style === 'binary') {
    const start = new THREE.Vector3(from.x, Math.max(0.32, from.y + 0.32), from.z);
    const end = new THREE.Vector3(to.x, Math.max(0.32, to.y + 0.32), to.z);
    const mid1 = new THREE.Vector3().lerpVectors(start, end, 0.33);
    const mid2 = new THREE.Vector3().lerpVectors(start, end, 0.67);
    mid1.y += 0.26;
    mid2.y += 0.14;
    return new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
  }

  if (style === 'wireless') {
    const start = new THREE.Vector3(from.x, Math.max(0.55, from.y + 0.55), from.z);
    const end = new THREE.Vector3(to.x, Math.max(0.55, to.y + 0.55), to.z);
    const mid = new THREE.Vector3().lerpVectors(start, end, 0.5);
    mid.y += 0.18;
    return new THREE.CatmullRomCurve3([start, mid, end]);
  }

  const start = new THREE.Vector3(from.x, Math.max(0.16, from.y + 0.16), from.z);
  const end = new THREE.Vector3(to.x, Math.max(0.16, to.y + 0.16), to.z);
  const dist = start.distanceTo(end);
  const archHeight = Math.min(1.45, Math.max(0.35, dist * 0.19)) + Math.max(from.y, to.y) * 0.48;
  const p1 = new THREE.Vector3().lerpVectors(start, end, 0.28);
  const p2 = new THREE.Vector3().lerpVectors(start, end, 0.5);
  const p3 = new THREE.Vector3().lerpVectors(start, end, 0.72);
  p1.y = Math.max(start.y, end.y) + archHeight * 0.74;
  p2.y = Math.max(start.y, end.y) + archHeight;
  p3.y = Math.max(start.y, end.y) + archHeight * 0.74;
  return new THREE.CatmullRomCurve3([start, p1, p2, p3, end]);
}

function computePresetCameraPosition(preset: CameraPreset, aspect: number): {
  pos: THREE.Vector3;
  target: THREE.Vector3;
} {
  // Pull camera back proportionally on narrow mobile portrait screens so all 4–5 pads & HUD tags fit cleanly
  const portraitScale = aspect < 1.15 ? THREE.MathUtils.clamp(1.18 / Math.max(aspect, 0.55), 1, 1.82) : 1;
  if (preset === 'top') {
    return {
      pos: new THREE.Vector3(0, 11.8 * portraitScale, 1.55 * portraitScale),
      target: new THREE.Vector3(0, 0.2, 0),
    };
  }
  if (preset === 'front') {
    return {
      pos: new THREE.Vector3(0, 4.3 * portraitScale, 10.8 * portraitScale),
      target: new THREE.Vector3(0, 0.65, 0),
    };
  }
  return {
    pos: new THREE.Vector3(0, 6.8 * portraitScale, 9.2 * portraitScale),
    target: new THREE.Vector3(0, 0.45, 0.1),
  };
}

export function VisualAid3DSimulator({
  board,
  boardState,
  simulation,
  interactionMode,
  pendingSourceSlotId,
  activeSimSlotId,
  compact = false,
  isFullscreen = false,
  resetToken,
  onToggleFullscreen,
  onSlotActivate,
  onSwapSlots,
  onFreeMoveNotice,
}: VisualAid3DSimulatorProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPreset>('studio');
  const [draggingLabel, setDraggingLabel] = useState<string | null>(null);
  const [movedCount, setMovedCount] = useState<number>(0);
  const [signalStyle, setSignalStyle] = useState<SignalVisualStyle>('auto');
  const resolvedSignalStyle: ResolvedSignalStyle =
    signalStyle === 'auto' ? resolveAutoSignalStyle(board) : signalStyle;

  const propsRef = useRef({
    board,
    boardState,
    simulation,
    interactionMode,
    pendingSourceSlotId,
    activeSimSlotId,
    resolvedSignalStyle,
    onSlotActivate,
    onSwapSlots,
    onFreeMoveNotice,
  });
  propsRef.current = {
    board,
    boardState,
    simulation,
    interactionMode,
    pendingSourceSlotId,
    activeSimSlotId,
    resolvedSignalStyle,
    onSlotActivate,
    onSwapSlots,
    onFreeMoveNotice,
  };

  const sceneApiRef = useRef<{
    syncScene: () => void;
    setCameraPreset: (preset: CameraPreset) => void;
    zoomBy: (factor: number) => void;
    resetFreePositions: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;

    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('3D WebGL viewport could not start on this device. Use the slot controls below.');
      return;
    }

    setWebglError(null);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 360);
    const initAspect = initW / initH;
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio metallic IBL reflections via RoomEnvironment + PMREMGenerator
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, initAspect, 0.1, 95);
    const initCam = computePresetCameraPosition('studio', initAspect);
    camera.position.copy(initCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI / 2.22;
    controls.minDistance = 4.8;
    controls.maxDistance = 24.0;
    controls.enablePan = true;
    controls.panSpeed = 0.7;
    controls.rotateSpeed = 0.72;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.update();

    // Cinematic Sci-Fi Lighting Rig: cool overhead key + electric cyan rim + warm amber edge light
    const hemiLight = new THREE.HemisphereLight('#bae6fd', '#0f172a', 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#f8fafc', 2.15);
    keyLight.position.set(6.5, 12.0, 7.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -8.2;
    keyLight.shadow.camera.right = 8.2;
    keyLight.shadow.camera.top = 6.2;
    keyLight.shadow.camera.bottom = -6.2;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight('#38bdf8', 1.25);
    cyanRim.position.set(-8.5, 5.0, -5.5);
    scene.add(cyanRim);

    const amberRim = new THREE.DirectionalLight('#f59e0b', 0.65);
    amberRim.position.set(8.0, 3.8, -6.5);
    scene.add(amberRim);

    // ================= CINEMATIC SCI-FI HOLOGRAPHIC COMMAND DECK =================
    const workbenchGroup = new THREE.Group();
    scene.add(workbenchGroup);

    const deckTex = createSciFiDeckTexture(maxAnisotropy);
    const deckTopMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      emissive: '#0ea5e9',
      emissiveMap: deckTex,
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.42,
    });
    const deckTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.24, 7.2), deckTopMat);
    deckTop.position.set(0, -0.12, 0);
    deckTop.receiveShadow = true;
    workbenchGroup.add(deckTop);

    // Dark gunmetal bevelled perimeter chassis + glowing neon cyan energy rails
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.28,
      metalness: 0.86,
    });
    const neonRailMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#22d3ee',
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.2,
    });

    const frameFront = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.32, 0.18), frameMat);
    frameFront.position.set(0, -0.14, 3.66);
    const frameBack = frameFront.clone();
    frameBack.position.set(0, -0.14, -3.66);
    const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 7.5), frameMat);
    frameLeft.position.set(-6.16, -0.14, 0);
    const frameRight = frameLeft.clone();
    frameRight.position.set(6.16, -0.14, 0);
    workbenchGroup.add(frameFront, frameBack, frameLeft, frameRight);

    const railFront = new THREE.Mesh(new THREE.BoxGeometry(12.36, 0.045, 0.045), neonRailMat);
    railFront.position.set(0, 0.03, 3.63);
    const railBack = railFront.clone();
    railBack.position.set(0, 0.03, -3.63);
    const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 7.3), neonRailMat);
    railLeft.position.set(-6.13, 0.03, 0);
    const railRight = railLeft.clone();
    railRight.position.set(6.13, 0.03, 0);
    workbenchGroup.add(railFront, railBack, railLeft, railRight);

    // Subtle floating sci-fi under-chassis energy ring
    const underCoreRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.1, 0.04, 10, 64),
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.28,
      })
    );
    underCoreRing.rotation.x = Math.PI / 2;
    underCoreRing.position.y = -0.34;
    workbenchGroup.add(underCoreRing);

    // Ambient floating holographic telemetry dust / starfield motes
    const particleCount = 130;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 18;
      particlePositions[i * 3 + 1] = 0.2 + Math.random() * 5.8;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: '#38bdf8',
      size: 0.065,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const holoParticles = new THREE.Points(particleGeo, particleMat);
    scene.add(holoParticles);

    // Dynamic layers
    const slotsGroup = new THREE.Group();
    const cablesGroup = new THREE.Group();
    const tethersGroup = new THREE.Group();
    scene.add(slotsGroup);
    scene.add(cablesGroup);
    scene.add(tethersGroup);

    const slotEntries = new Map<string, SlotVisualEntry>();
    const cableEntries = new Map<string, CableVisualEntry>();
    let currentBoardId = '';
    let currentPreset: CameraPreset = 'studio';

    // Shared geometries for sci-fi docking pedestals, holographic emitters, and energy packets
    const padBaseGeo = new THREE.CylinderGeometry(0.92, 1.04, 0.1, 8);
    const padRingGeo = new THREE.TorusGeometry(0.96, 0.048, 12, 44);
    const holoSpinnerGeo = new THREE.TorusGeometry(0.8, 0.018, 8, 24);
    const holoColumnGeo = new THREE.CylinderGeometry(0.88, 0.94, 0.48, 24, 1, true);
    const shadowDiscGeo = new THREE.CircleGeometry(0.84, 28);
    const pickBoxGeo = new THREE.BoxGeometry(1.65, 1.65, 1.65);
    const packetGeo = new THREE.SphereGeometry(0.082, 14, 14);
    const viaNodeGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16);
    const waveRingGeo = new THREE.TorusGeometry(0.18, 0.022, 8, 28);
    const binaryZeroActiveTex = createBinaryGlyphTexture('0', '#22d3ee');
    const binaryOneActiveTex = createBinaryGlyphTexture('1', '#34d399');
    const binaryWarnTex = createBinaryGlyphTexture('0', '#fbbf24');
    const binaryZeroSpriteMat = new THREE.SpriteMaterial({
      map: binaryZeroActiveTex,
      transparent: true,
      depthWrite: false,
    });
    const binaryOneSpriteMat = new THREE.SpriteMaterial({
      map: binaryOneActiveTex,
      transparent: true,
      depthWrite: false,
    });
    const binaryWarnSpriteMat = new THREE.SpriteMaterial({
      map: binaryWarnTex,
      transparent: true,
      depthWrite: false,
    });

    const disposeCableEntry = (cable: CableVisualEntry) => {
      cablesGroup.remove(cable.mesh);
      cable.mesh.geometry.dispose();
      cable.mat.dispose();
      cable.packetMat.dispose();
      for (const p of cable.packets) {
        cablesGroup.remove(p);
        if (p instanceof THREE.Group) disposeObjectTree(p);
      }
      for (const v of cable.viaNodes) {
        cablesGroup.remove(v);
        if (v.material instanceof THREE.Material) v.material.dispose();
      }
      for (const r of cable.waveRings) cablesGroup.remove(r);
      cable.waveMat?.dispose();
      if (cable.relayRig) {
        cablesGroup.remove(cable.relayRig);
        disposeObjectTree(cable.relayRig);
      }
    };

    // Smooth camera preset transition state
    const camGoalPos = new THREE.Vector3();
    const camGoalTarget = new THREE.Vector3();
    let camTransitionActive = false;

    const setCameraPreset = (preset: CameraPreset) => {
      currentPreset = preset;
      setActivePreset(preset);
      const next = computePresetCameraPosition(preset, camera.aspect);
      camGoalPos.copy(next.pos);
      camGoalTarget.copy(next.target);
      camTransitionActive = true;
    };

    const zoomBy = (factor: number) => {
      camTransitionActive = false;
      const offset = camera.position.clone().sub(controls.target);
      const nextLen = THREE.MathUtils.clamp(
        offset.length() * factor,
        controls.minDistance,
        controls.maxDistance
      );
      offset.setLength(nextLen);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    };

    const clearBoardObjects = () => {
      for (const entry of slotEntries.values()) {
        slotsGroup.remove(entry.padGroup);
        slotsGroup.remove(entry.itemRoot);
        tethersGroup.remove(entry.tetherLine);
        if (entry.rig) disposeObjectTree(entry.rig.group);
        entry.ringMat.dispose();
        entry.holoColumnMat.dispose();
        entry.tetherGeo.dispose();
        (entry.tetherLine.material as THREE.Material).dispose();
        (entry.slotLabelSprite.material as THREE.SpriteMaterial).map?.dispose();
        entry.slotLabelSprite.material.dispose();
        (entry.itemLabelSprite.material as THREE.SpriteMaterial).map?.dispose();
        entry.itemLabelSprite.material.dispose();
        (entry.shadowDisc.material as THREE.Material).dispose();
        (entry.pickProxy.material as THREE.Material).dispose();
      }
      slotEntries.clear();

      for (const cable of cableEntries.values()) {
        disposeCableEntry(cable);
      }
      cableEntries.clear();
    };

    const getSlotStatus = (slotId: string) => {
      const { board: b, boardState: bs, simulation: sim } = propsRef.current;
      const placed = getPlacedItemForSlot(b, bs, slotId);
      const isDisconnected = bs.disconnectedItemIds.includes(slotId);
      const isMisplaced = Boolean(placed && placed.id !== slotId);
      const isIsolated = bs.isolatedItemId === slotId;
      const isDimmed = bs.isolatedItemId !== null && bs.isolatedItemId !== slotId;
      const step = sim.steps.find((s) => s.slotId === slotId);
      const isSelected = bs.selectedItemId === slotId;
      const isPending = propsRef.current.pendingSourceSlotId === slotId;
      const isSpotlight = propsRef.current.activeSimSlotId === slotId;

      let label = 'Working';
      let tone: 'neutral' | 'ok' | 'warn' | 'error' | 'focus' = 'ok';
      if (isDisconnected) {
        label = 'Unplugged';
        tone = 'error';
      } else if (isMisplaced) {
        label = 'Wrong Place';
        tone = 'warn';
      } else if (isIsolated) {
        label = 'Focus Mode';
        tone = 'focus';
      } else if (step?.outcome === 'unreachable') {
        label = 'No Power';
        tone = 'neutral';
      }

      if (isPending) tone = 'focus';
      return {
        placed,
        isDisconnected,
        isMisplaced,
        isIsolated,
        isDimmed,
        isSelected,
        isPending,
        isSpotlight,
        label,
        tone,
      };
    };

    const syncScene = () => {
      const { board: b, boardState: bs, simulation: sim } = propsRef.current;

      if (currentBoardId !== b.id) {
        clearBoardObjects();
        currentBoardId = b.id;
        setMovedCount(0);

        for (const slot of b.items) {
          const homePos = slotToWorkbenchCoords(slot);

          // 1. Octagonal Machined Sci-Fi Docking Pad with Rotating Holographic Reticle
          const padGroup = new THREE.Group();
          padGroup.position.copy(homePos);

          const padBaseMat = new THREE.MeshStandardMaterial({
            color: '#0f172a',
            roughness: 0.35,
            metalness: 0.78,
          });
          const padBase = new THREE.Mesh(padBaseGeo, padBaseMat);
          padBase.position.y = 0.05;
          padBase.receiveShadow = true;
          padGroup.add(padBase);

          const ringMat = new THREE.MeshStandardMaterial({
            color: slot.accentColor,
            emissive: slot.accentColor,
            emissiveIntensity: 1.25,
            roughness: 0.22,
            metalness: 0.35,
          });
          const ringMesh = new THREE.Mesh(padRingGeo, ringMat);
          ringMesh.rotation.x = Math.PI / 2;
          ringMesh.position.y = 0.1;
          padGroup.add(ringMesh);

          const holoSpinnerMat = new THREE.MeshBasicMaterial({
            color: '#38bdf8',
            transparent: true,
            opacity: 0.65,
            wireframe: true,
          });
          const holoSpinnerMesh = new THREE.Mesh(holoSpinnerGeo, holoSpinnerMat);
          holoSpinnerMesh.rotation.x = Math.PI / 2;
          holoSpinnerMesh.position.y = 0.115;
          padGroup.add(holoSpinnerMesh);

          const holoColumnMat = new THREE.MeshBasicMaterial({
            color: '#22d3ee',
            transparent: true,
            opacity: 0.09,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const holoColumnMesh = new THREE.Mesh(holoColumnGeo, holoColumnMat);
          holoColumnMesh.position.y = 0.34;
          padGroup.add(holoColumnMesh);

          const slotTex = createSlotBadgeTexture(
            slot.badge,
            bs.hideLabels ? `Place ${slot.badge}` : slot.roleTag,
            slot.accentColor,
            maxAnisotropy
          );
          const slotLabelSprite = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: slotTex, transparent: true, depthTest: false })
          );
          slotLabelSprite.scale.set(1.62, 0.34, 1);
          slotLabelSprite.position.set(0, 0.22, 1.14);
          slotLabelSprite.renderOrder = 4;
          padGroup.add(slotLabelSprite);
          slotsGroup.add(padGroup);

          // Glowing holographic tether line shown whenever an object is moved away from its home pad
          const tetherGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(homePos.x, 0.14, homePos.z),
            new THREE.Vector3(homePos.x, 0.14, homePos.z),
          ]);
          const tetherMat = new THREE.LineBasicMaterial({
            color: '#38bdf8',
            transparent: true,
            opacity: 0.75,
          });
          const tetherLine = new THREE.Line(tetherGeo, tetherMat);
          tetherLine.visible = false;
          tethersGroup.add(tetherLine);

          // 2. Movable 3D Hardware Object Root
          const itemRoot = new THREE.Group();
          itemRoot.position.copy(homePos);
          itemRoot.position.y = 0.1;

          const shadowDiscMat = new THREE.MeshBasicMaterial({
            color: '#020617',
            transparent: true,
            opacity: 0.32,
            depthWrite: false,
          });
          const shadowDisc = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
          shadowDisc.rotation.x = -Math.PI / 2;
          shadowDisc.position.y = 0.012;
          itemRoot.add(shadowDisc);

          const pickProxy = new THREE.Mesh(
            pickBoxGeo,
            new THREE.MeshBasicMaterial({ visible: false })
          );
          pickProxy.position.y = 0.74;
          pickProxy.layers.set(1);
          pickProxy.userData.slotId = slot.id;
          itemRoot.add(pickProxy);

          const itemLabelSprite = new THREE.Sprite(
            new THREE.SpriteMaterial({ transparent: true, depthTest: false })
          );
          itemLabelSprite.scale.set(1.78, 0.48, 1);
          itemLabelSprite.position.set(0, 1.68, 0);
          itemLabelSprite.renderOrder = 5;
          itemRoot.add(itemLabelSprite);

          slotsGroup.add(itemRoot);

          slotEntries.set(slot.id, {
            slotId: slot.id,
            homePos,
            freeOffset: new THREE.Vector3(),
            currentPos: homePos.clone(),
            targetPos: homePos.clone(),
            liftY: 0.1,
            tiltX: 0,
            tiltZ: 0,
            padGroup,
            ringMesh,
            ringMat,
            holoSpinnerMesh,
            holoColumnMesh,
            holoColumnMat,
            tetherLine,
            tetherGeo,
            slotLabelSprite,
            itemRoot,
            shadowDisc,
            pickProxy,
            itemLabelSprite,
            rig: null,
            placedItemId: '',
            placedName: '',
            placedAccent: slot.accentColor,
            placedImageSrc: '',
            hideLabelsSnapshot: bs.hideLabels,
            statusSnapshot: '',
          });
        }
      }

      // Sync each slot's placed 3D hardware model & labels
      for (const slot of b.items) {
        const entry = slotEntries.get(slot.id);
        if (!entry) continue;
        const st = getSlotStatus(slot.id);
        const placed = st.placed ?? slot;

        if (entry.placedItemId !== placed.id || !entry.rig) {
          if (entry.rig) {
            entry.itemRoot.remove(entry.rig.group);
            disposeObjectTree(entry.rig.group);
          }
          const modelType = resolveHardwareModelType(placed.imageSrc);
          const rig = buildHardware3DModel(modelType, placed.accentColor, maxAnisotropy);
          entry.itemRoot.add(rig.group);
          entry.rig = rig;
          entry.placedItemId = placed.id;
          entry.placedName = placed.name;
          entry.placedAccent = placed.accentColor;
          entry.placedImageSrc = placed.imageSrc;
          entry.liftY = 0.48;
        }

        if (entry.hideLabelsSnapshot !== bs.hideLabels) {
          entry.hideLabelsSnapshot = bs.hideLabels;
          const oldTex = (entry.slotLabelSprite.material as THREE.SpriteMaterial).map;
          const nextTex = createSlotBadgeTexture(
            slot.badge,
            bs.hideLabels ? `Place ${slot.badge}` : slot.roleTag,
            slot.accentColor,
            maxAnisotropy
          );
          (entry.slotLabelSprite.material as THREE.SpriteMaterial).map = nextTex;
          (entry.slotLabelSprite.material as THREE.SpriteMaterial).needsUpdate = true;
          oldTex?.dispose();
        }

        const displayName = !bs.hideLabels || st.isSelected ? placed.name : 'Tap to Reveal';
        const statusKey = `${displayName}|${st.label}|${st.tone}`;
        if (entry.statusSnapshot !== statusKey) {
          entry.statusSnapshot = statusKey;
          const oldTex = (entry.itemLabelSprite.material as THREE.SpriteMaterial).map;
          const nextTex = createBillboardTexture(
            displayName,
            st.label,
            placed.accentColor,
            st.tone,
            maxAnisotropy
          );
          (entry.itemLabelSprite.material as THREE.SpriteMaterial).map = nextTex;
          (entry.itemLabelSprite.material as THREE.SpriteMaterial).needsUpdate = true;
          oldTex?.dispose();
        }

        const ringColor = st.isPending
          ? '#3b82f6'
          : st.isDisconnected
            ? '#f43f5e'
            : st.isMisplaced
              ? '#f59e0b'
              : st.isSelected || st.isSpotlight
                ? '#38bdf8'
                : '#10b981';
        entry.ringMat.color.set(ringColor);
        entry.ringMat.emissive.set(ringColor);
        entry.ringMat.emissiveIntensity =
          st.isSelected || st.isPending || st.isSpotlight ? 1.85 : 1.1;
        entry.holoColumnMat.color.set(ringColor);

        entry.targetPos.copy(entry.homePos).add(entry.freeOffset);
      }

      // Sync creative 3D signal conduits (0/1 Binary River, Underground Fibre, PCB Trace, Wireless Rings, Arc)
      const activeStyle = propsRef.current.resolvedSignalStyle;
      const activeConnIds = new Set(bs.connections.map((c) => c.id));
      for (const [cid, cable] of cableEntries.entries()) {
        if (!activeConnIds.has(cid) || cable.style !== activeStyle) {
          disposeCableEntry(cable);
          cableEntries.delete(cid);
        }
      }

      for (const conn of bs.connections) {
        const fromEntry = slotEntries.get(conn.fromId);
        const toEntry = slotEntries.get(conn.toId);
        if (!fromEntry || !toEntry) continue;

        const edgeIsOn = isEdgeActive(bs, conn);
        const isActiveFlow = sim.activePathEdgeIds.includes(conn.id);
        const isBlockedBySwap =
          edgeIsOn &&
          (sim.misplacedSlotIds.includes(conn.fromId) || sim.misplacedSlotIds.includes(conn.toId));

        const nextState: CableVisualEntry['state'] = !edgeIsOn
          ? 'broken'
          : isBlockedBySwap
            ? 'misplaced'
            : isActiveFlow
              ? 'active'
              : 'idle';

        const cableColor =
          nextState === 'broken'
            ? '#be123c'
            : nextState === 'misplaced'
              ? '#f59e0b'
              : activeStyle === 'pcb' && nextState === 'active'
                ? '#f59e0b'
                : activeStyle === 'underground' && nextState === 'active'
                  ? '#38bdf8'
                  : nextState === 'active'
                    ? '#22d3ee'
                    : '#475569';

        const packetColor =
          nextState === 'misplaced'
            ? '#fbbf24'
            : activeStyle === 'pcb'
              ? '#fef08a'
              : activeStyle === 'underground'
                ? '#67e8f9'
                : '#34d399';

        let cable = cableEntries.get(conn.id);
        if (!cable) {
          const curve = buildCableCurve(fromEntry.currentPos, toEntry.currentPos, activeStyle);
          const radius =
            activeStyle === 'pneumatic'
              ? 0.095
              : activeStyle === 'underground'
                ? 0.065
                : activeStyle === 'pcb'
                  ? 0.032
                  : activeStyle === 'satellite'
                    ? 0.018
                    : activeStyle === 'binary'
                      ? 0.014
                      : activeStyle === 'wireless'
                        ? 0.008
                        : 0.04;
          const geo = new THREE.TubeGeometry(
            curve,
            activeStyle === 'pcb' ? 20 : activeStyle === 'satellite' ? 16 : 28,
            radius,
            activeStyle === 'pneumatic' ? 12 : 8,
            false
          );
          const mat = new THREE.MeshStandardMaterial({
            color: activeStyle === 'pneumatic' ? '#e0f2fe' : cableColor,
            emissive: cableColor,
            emissiveIntensity:
              nextState === 'active' ? (activeStyle === 'pneumatic' ? 0.45 : 1.15) : 0.28,
            roughness:
              activeStyle === 'pneumatic' || activeStyle === 'underground' ? 0.08 : 0.25,
            metalness: activeStyle === 'pcb' ? 0.78 : activeStyle === 'pneumatic' ? 0.1 : 0.35,
            transparent:
              activeStyle === 'pneumatic' ||
              activeStyle === 'underground' ||
              activeStyle === 'binary' ||
              activeStyle === 'wireless' ||
              activeStyle === 'satellite',
            opacity:
              activeStyle === 'wireless'
                ? 0.0
                : activeStyle === 'binary'
                  ? 0.26
                  : activeStyle === 'pneumatic'
                    ? 0.3
                    : activeStyle === 'satellite'
                      ? 0.48
                      : activeStyle === 'underground'
                        ? 0.72
                        : 1.0,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.castShadow = !isSoftwareGl && activeStyle === 'arc';
          cablesGroup.add(mesh);

          const packetMat = new THREE.MeshStandardMaterial({
            color: '#ffffff',
            emissive: packetColor,
            emissiveIntensity: 2.35,
            roughness: 0.1,
            metalness: 0.05,
          });

          const packets: THREE.Object3D[] = [];
          if (activeStyle === 'binary') {
            for (let i = 0; i < 6; i += 1) {
              const sprite = new THREE.Sprite(
                i % 2 === 0 ? binaryZeroSpriteMat : binaryOneSpriteMat
              );
              sprite.scale.set(0.36, 0.36, 1);
              cablesGroup.add(sprite);
              packets.push(sprite);
            }
          } else if (activeStyle === 'pneumatic') {
            for (let i = 0; i < 3; i += 1) {
              const capsule = createCourierCapsuleMesh(packetMat);
              cablesGroup.add(capsule);
              packets.push(capsule);
            }
          } else if (activeStyle !== 'wireless') {
            const count =
              activeStyle === 'underground' || activeStyle === 'pcb' || activeStyle === 'satellite'
                ? 4
                : 3;
            for (let i = 0; i < count; i += 1) {
              const m = new THREE.Mesh(packetGeo, packetMat);
              if (activeStyle === 'underground') m.scale.setScalar(1.25);
              cablesGroup.add(m);
              packets.push(m);
            }
          }

          const viaNodes: THREE.Mesh[] = [];
          if (activeStyle === 'pcb' || activeStyle === 'underground') {
            const pts =
              activeStyle === 'underground'
                ? [curve.getPointAt(0.08), curve.getPointAt(0.92)]
                : [curve.getPointAt(0.28), curve.getPointAt(0.5), curve.getPointAt(0.72)];
            for (const pt of pts) {
              const viaMat = new THREE.MeshStandardMaterial({
                color: activeStyle === 'underground' ? '#38bdf8' : '#fbbf24',
                emissive: activeStyle === 'underground' ? '#0ea5e9' : '#f59e0b',
                emissiveIntensity: 0.9,
                metalness: 0.75,
                roughness: 0.25,
              });
              const node = new THREE.Mesh(viaNodeGeo, viaMat);
              node.position.copy(pt);
              node.position.y = activeStyle === 'underground' ? 0.025 : 0.04;
              cablesGroup.add(node);
              viaNodes.push(node);
            }
          }

          const waveRings: THREE.Mesh[] = [];
          let waveMat: THREE.MeshBasicMaterial | null = null;
          if (activeStyle === 'wireless') {
            waveMat = new THREE.MeshBasicMaterial({
              color: packetColor,
              transparent: true,
              opacity: 0.85,
              depthWrite: false,
            });
            for (let r = 0; r < 4; r += 1) {
              const ring = new THREE.Mesh(waveRingGeo, waveMat);
              cablesGroup.add(ring);
              waveRings.push(ring);
            }
          }

          let relayRig: THREE.Group | null = null;
          if (activeStyle === 'satellite') {
            relayRig = createRelaySatelliteRig();
            relayRig.position.copy(curve.getPointAt(0.5)).y += 0.14;
            cablesGroup.add(relayRig);
          }

          cable = {
            id: conn.id,
            fromId: conn.fromId,
            toId: conn.toId,
            style: activeStyle,
            mesh,
            mat,
            packets,
            packetMat,
            viaNodes,
            waveRings,
            waveMat,
            relayRig,
            curve,
            lastFrom: fromEntry.currentPos.clone(),
            lastTo: toEntry.currentPos.clone(),
            state: nextState,
          };
          cableEntries.set(conn.id, cable);
        }

        cable.state = nextState;
        cable.mat.color.set(cableColor);
        cable.mat.emissive.set(cableColor);
        cable.mat.emissiveIntensity =
          nextState === 'active' ? 1.25 : nextState === 'misplaced' ? 0.85 : 0.2;
        cable.packetMat.emissive.set(packetColor);
        cable.waveMat?.color.set(nextState === 'misplaced' ? '#fbbf24' : '#38bdf8');
        cable.packets.forEach((p, idx) => {
          p.visible = nextState === 'active' || nextState === 'misplaced';
          if (p instanceof THREE.Sprite && cable.style === 'binary') {
            p.material =
              nextState === 'misplaced'
                ? binaryWarnSpriteMat
                : idx % 2 === 0
                  ? binaryZeroSpriteMat
                  : binaryOneSpriteMat;
          }
        });
        cable.waveRings.forEach((r) => {
          r.visible = nextState === 'active' || nextState === 'misplaced';
        });
      }
    };

    const resetFreePositions = () => {
      for (const entry of slotEntries.values()) {
        entry.freeOffset.set(0, 0, 0);
        entry.targetPos.copy(entry.homePos);
      }
      setMovedCount(0);
    };

    sceneApiRef.current = {
      syncScene,
      setCameraPreset,
      zoomBy,
      resetFreePositions,
    };

    syncScene();

    // ================= REAL 3D POINTER DRAG, DROP & PINCH INTERACTION =================
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
    const planeHit = new THREE.Vector3();
    const dragOffset = new THREE.Vector3();
    const prevDragPos = new THREE.Vector3();

    const activePointers = new Map<number, { x: number; y: number }>();
    let dragSlotId: string | null = null;
    let dragPointerId: number | null = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let hasDraggedBeyondThreshold = false;
    let hoveredSwapSlotId: string | null = null;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    };

    const raycastSlot = (clientX: number, clientY: number): string | null => {
      updateNdc(clientX, clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const proxies: THREE.Object3D[] = [];
      for (const e of slotEntries.values()) proxies.push(e.pickProxy);
      const hits = raycaster.intersectObjects(proxies, false);
      if (hits.length === 0) return null;
      const sid = hits[0].object.userData.slotId;
      return typeof sid === 'string' ? sid : null;
    };

    const cancelActiveDrag = () => {
      if (dragSlotId) {
        const entry = slotEntries.get(dragSlotId);
        if (entry) {
          entry.targetPos.copy(entry.homePos).add(entry.freeOffset);
        }
      }
      dragSlotId = null;
      dragPointerId = null;
      hasDraggedBeyondThreshold = false;
      hoveredSwapSlotId = null;
      setDraggingLabel(null);
      controls.enabled = true;
      renderer.domElement.style.cursor = 'grab';
    };

    const onPointerDown = (e: PointerEvent) => {
      camTransitionActive = false;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Multi-touch (2+ fingers) always hands off immediately to OrbitControls for pinch-zoom & pan
      if (activePointers.size >= 2) {
        cancelActiveDrag();
        return;
      }

      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const hitSlotId = raycastSlot(e.clientX, e.clientY);
      if (!hitSlotId) return;

      const entry = slotEntries.get(hitSlotId);
      if (!entry) return;

      dragSlotId = hitSlotId;
      dragPointerId = e.pointerId;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      hasDraggedBeyondThreshold = false;
      hoveredSwapSlotId = null;

      controls.enabled = false;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(dragPlane, planeHit)) {
        dragOffset.copy(entry.currentPos).sub(planeHit);
        dragOffset.y = 0;
        prevDragPos.copy(entry.currentPos);
      } else {
        dragOffset.set(0, 0, 0);
      }
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (!dragSlotId) {
        if (e.pointerType === 'mouse') {
          const hit = raycastSlot(e.clientX, e.clientY);
          renderer.domElement.style.cursor = hit ? 'grab' : 'default';
        }
        return;
      }

      if (e.pointerId !== dragPointerId || activePointers.size >= 2) return;

      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (!hasDraggedBeyondThreshold && Math.hypot(dx, dy) > 8) {
        hasDraggedBeyondThreshold = true;
        const entry = slotEntries.get(dragSlotId);
        if (entry) setDraggingLabel(entry.placedName);
      }

      if (!hasDraggedBeyondThreshold) return;

      const entry = slotEntries.get(dragSlotId);
      if (!entry) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(dragPlane, planeHit)) {
        const nextX = THREE.MathUtils.clamp(
          planeHit.x + dragOffset.x,
          -CLAMP_HALF_X,
          CLAMP_HALF_X
        );
        const nextZ = THREE.MathUtils.clamp(
          planeHit.z + dragOffset.z,
          -CLAMP_HALF_Z,
          CLAMP_HALF_Z
        );

        const vx = nextX - prevDragPos.x;
        const vz = nextZ - prevDragPos.z;
        entry.tiltZ = THREE.MathUtils.clamp(-vx * 1.15, -0.28, 0.28);
        entry.tiltX = THREE.MathUtils.clamp(vz * 1.15, -0.28, 0.28);
        prevDragPos.set(nextX, 0, nextZ);

        entry.targetPos.set(nextX, 0, nextZ);

        let closestOther: string | null = null;
        let closestDist = SNAP_SWAP_RADIUS;
        for (const other of slotEntries.values()) {
          if (other.slotId === dragSlotId) continue;
          const dist = Math.hypot(nextX - other.homePos.x, nextZ - other.homePos.z);
          if (dist < closestDist) {
            closestDist = dist;
            closestOther = other.slotId;
          }
        }
        hoveredSwapSlotId = closestOther;
      }
    };

    const finishDrag = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (!dragSlotId || e.pointerId !== dragPointerId) return;

      const finishedSlotId = dragSlotId;
      const wasDrag = hasDraggedBeyondThreshold;
      const targetSwapId = hoveredSwapSlotId;
      const entry = slotEntries.get(finishedSlotId);

      dragSlotId = null;
      dragPointerId = null;
      hasDraggedBeyondThreshold = false;
      hoveredSwapSlotId = null;
      setDraggingLabel(null);
      controls.enabled = true;
      renderer.domElement.style.cursor = 'grab';
      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (!entry) return;

      if (!wasDrag) {
        const slot = propsRef.current.board.items.find((i) => i.id === finishedSlotId);
        if (slot) propsRef.current.onSlotActivate(slot);
        return;
      }

      if (targetSwapId && targetSwapId !== finishedSlotId) {
        entry.freeOffset.set(0, 0, 0);
        entry.targetPos.copy(entry.homePos);
        const targetEntry = slotEntries.get(targetSwapId);
        if (targetEntry) {
          targetEntry.freeOffset.set(0, 0, 0);
          targetEntry.targetPos.copy(targetEntry.homePos);
        }
        propsRef.current.onSwapSlots(finishedSlotId, targetSwapId);
      } else {
        const distHome = Math.hypot(
          entry.targetPos.x - entry.homePos.x,
          entry.targetPos.z - entry.homePos.z
        );
        if (distHome < SNAP_HOME_RADIUS) {
          entry.freeOffset.set(0, 0, 0);
          entry.targetPos.copy(entry.homePos);
        } else {
          entry.freeOffset.copy(entry.targetPos).sub(entry.homePos);
          propsRef.current.onFreeMoveNotice?.(entry.placedName);
        }
      }

      let count = 0;
      for (const s of slotEntries.values()) {
        if (s.freeOffset.lengthSq() > 0.04) count += 1;
      }
      setMovedCount(count);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', finishDrag);
    renderer.domElement.addEventListener('pointercancel', finishDrag);

    // ResizeObserver automatically reframes cleanly when toggling Full Screen or rotating tablet/phone
    const resizeObserver = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box || box.width < 10 || box.height < 10) return;
      const nextAspect = box.width / box.height;
      const aspectDelta = Math.abs(nextAspect - camera.aspect);
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(box.width, box.height, false);
      if (aspectDelta > 0.14) {
        const next = computePresetCameraPosition(currentPreset, nextAspect);
        camGoalPos.copy(next.pos);
        camGoalTarget.copy(next.target);
        camTransitionActive = true;
      }
    });
    resizeObserver.observe(container);

    // WebGL context loss & visibility lifecycle guards
    let contextLost = false;
    let disposed = false;
    let rafId = 0;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      scheduleNext();
    };
    const onVisibilityChange = () => {
      if (!document.hidden && !contextLost && !disposed) {
        lastFrameTime = performance.now();
        scheduleNext();
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Fence-synced pacing helper for software WebGL stability
    const gl = renderer.getContext();
    const afterDraw = (next: () => void) => {
      if (!isSoftwareGl || !(gl instanceof WebGL2RenderingContext)) {
        rafId = requestAnimationFrame(next);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        if (sync && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) {
          rafId = requestAnimationFrame(poll);
        } else {
          if (sync) gl.deleteSync(sync);
          rafId = requestAnimationFrame(next);
        }
      };
      rafId = requestAnimationFrame(poll);
    };

    let lastFrameTime = performance.now();
    let elapsed = 0;

    const scheduleNext = () => {
      if (disposed || contextLost || document.hidden) return;
      afterDraw(tick);
    };

    const tick = () => {
      if (disposed || contextLost || document.hidden) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      elapsed += dt;

      // Gentle ambient rotation of sci-fi holo starfield & under-chassis energy ring
      holoParticles.rotation.y += dt * 0.035;
      underCoreRing.rotation.z -= dt * 0.14;

      if (camTransitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalPos.x, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalPos.y, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalPos.z, 6.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camGoalTarget.x, 6.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camGoalTarget.y, 6.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camGoalTarget.z, 6.5, dt);
        if (camera.position.distanceToSquared(camGoalPos) < 0.004) {
          camTransitionActive = false;
        }
      }

      controls.update();

      // Update every 3D hardware model, holographic docking reticle, and tether beam
      for (const entry of slotEntries.values()) {
        const isDraggingThis = dragSlotId === entry.slotId && hasDraggedBeyondThreshold;
        const isDropTarget = hoveredSwapSlotId === entry.slotId;
        const st = getSlotStatus(entry.slotId);

        const dampRate = isDraggingThis ? 18 : 11;
        entry.currentPos.x = THREE.MathUtils.damp(entry.currentPos.x, entry.targetPos.x, dampRate, dt);
        entry.currentPos.z = THREE.MathUtils.damp(entry.currentPos.z, entry.targetPos.z, dampRate, dt);

        const desiredLift = isDraggingThis
          ? 0.62
          : st.isSpotlight
            ? 0.28 + Math.sin(elapsed * 8) * 0.05
            : 0.1;
        entry.liftY = THREE.MathUtils.damp(entry.liftY, desiredLift, 12, dt);

        if (!isDraggingThis) {
          entry.tiltX = THREE.MathUtils.damp(entry.tiltX, 0, 10, dt);
          entry.tiltZ = THREE.MathUtils.damp(
            entry.tiltZ,
            st.isMisplaced && st.isSpotlight ? Math.sin(elapsed * 18) * 0.08 : 0,
            10,
            dt
          );
        }

        entry.itemRoot.position.set(entry.currentPos.x, entry.liftY, entry.currentPos.z);
        entry.itemRoot.rotation.set(entry.tiltX, 0, entry.tiltZ);

        // Rotate inner holographic reticle on each pad
        entry.holoSpinnerMesh.rotation.z += dt * (st.isDisconnected ? 0.15 : 0.85);

        // If object is off its docking pad, show a luminous holographic tether beam + brighter pad projection
        const offsetDistSq =
          (entry.currentPos.x - entry.homePos.x) ** 2 +
          (entry.currentPos.z - entry.homePos.z) ** 2;
        const isOffPad = offsetDistSq > 0.06 || isDraggingThis;
        entry.tetherLine.visible = isOffPad;
        if (isOffPad) {
          const posAttr = entry.tetherGeo.getAttribute('position') as THREE.BufferAttribute;
          posAttr.setXYZ(0, entry.homePos.x, 0.16, entry.homePos.z);
          posAttr.setXYZ(1, entry.currentPos.x, entry.liftY + 0.14, entry.currentPos.z);
          posAttr.needsUpdate = true;
        }
        entry.holoColumnMat.opacity = isDropTarget
          ? 0.28
          : isOffPad
            ? 0.18 + Math.sin(elapsed * 5) * 0.04
            : 0.08;

        entry.shadowDisc.position.y = -(entry.liftY - 0.015);
        const shadowScale = 1 + (entry.liftY - 0.1) * 0.35;
        entry.shadowDisc.scale.set(shadowScale, shadowScale, 1);

        const targetRingScale = isDropTarget ? 1.18 : st.isSpotlight ? 1.1 : 1.0;
        const nextScale = THREE.MathUtils.damp(entry.ringMesh.scale.x, targetRingScale, 14, dt);
        entry.ringMesh.scale.set(nextScale, nextScale, 1);
        if (isDropTarget) {
          entry.ringMat.color.set('#fbbf24');
          entry.ringMat.emissive.set('#fbbf24');
          entry.ringMat.emissiveIntensity = 2.1;
        }

        if (entry.rig) {
          const powered = !st.isDisconnected && !st.isDimmed;
          if (entry.rig.spinner && powered && !st.isMisplaced) {
            entry.rig.spinner.rotation.y += dt * 2.4;
          }
          if (entry.rig.screenMaterial) {
            entry.rig.screenMaterial.emissiveIntensity = st.isDisconnected
              ? 0.05
              : st.isDimmed
                ? 0.16
                : st.isMisplaced
                  ? 0.36
                  : 0.78 + Math.sin(elapsed * 2.5) * 0.07;
          }
          for (let i = 0; i < entry.rig.ledMaterials.length; i += 1) {
            const led = entry.rig.ledMaterials[i];
            if (st.isDisconnected) {
              led.color.set('#9f1239');
              led.emissive.set('#9f1239');
              led.emissiveIntensity = 0.25;
            } else if (st.isMisplaced) {
              led.color.set('#f59e0b');
              led.emissive.set('#f59e0b');
              led.emissiveIntensity = 1.0 + Math.sin(elapsed * 7 + i) * 0.5;
            } else {
              led.color.set('#22d3ee');
              led.emissive.set('#22d3ee');
              led.emissiveIntensity = 1.25 + Math.sin(elapsed * 3.5 + i * 0.9) * 0.3;
            }
          }
        }
      }

      // Dynamically flex signal conduits and animate packets, 0/1 streams, subterranean pulses & Wi-Fi rings
      for (const cable of cableEntries.values()) {
        const fromEntry = slotEntries.get(cable.fromId);
        const toEntry = slotEntries.get(cable.toId);
        if (!fromEntry || !toEntry) continue;

        const fromPos = fromEntry.itemRoot.position;
        const toPos = toEntry.itemRoot.position;
        if (
          fromPos.distanceToSquared(cable.lastFrom) > 0.0004 ||
          toPos.distanceToSquared(cable.lastTo) > 0.0004
        ) {
          cable.lastFrom.copy(fromPos);
          cable.lastTo.copy(toPos);
          cable.curve = buildCableCurve(fromPos, toPos, cable.style);
          const radius =
            cable.style === 'pneumatic'
              ? 0.095
              : cable.style === 'underground'
                ? 0.065
                : cable.style === 'pcb'
                  ? 0.032
                  : cable.style === 'satellite'
                    ? 0.018
                    : cable.style === 'binary'
                      ? 0.014
                      : cable.style === 'wireless'
                        ? 0.008
                        : 0.04;
          const nextGeo = new THREE.TubeGeometry(
            cable.curve,
            cable.style === 'pcb' ? 20 : cable.style === 'satellite' ? 16 : 28,
            radius,
            cable.style === 'pneumatic' ? 12 : 8,
            false
          );
          cable.mesh.geometry.dispose();
          cable.mesh.geometry = nextGeo;
          if (cable.style === 'pcb' && cable.viaNodes.length === 3) {
            cable.viaNodes[0].position.copy(cable.curve.getPointAt(0.28)).setY(0.04);
            cable.viaNodes[1].position.copy(cable.curve.getPointAt(0.5)).setY(0.04);
            cable.viaNodes[2].position.copy(cable.curve.getPointAt(0.72)).setY(0.04);
          } else if (cable.style === 'underground' && cable.viaNodes.length === 2) {
            cable.viaNodes[0].position.copy(cable.curve.getPointAt(0.08)).setY(0.025);
            cable.viaNodes[1].position.copy(cable.curve.getPointAt(0.92)).setY(0.025);
          }
        }

        if (cable.relayRig) {
          const apex = cable.curve.getPointAt(0.5);
          cable.relayRig.position.set(
            apex.x,
            apex.y + 0.14 + Math.sin(elapsed * 2.2) * 0.06,
            apex.z
          );
          cable.relayRig.rotation.y = Math.sin(elapsed * 0.9) * 0.45;
          cable.relayRig.rotation.z = Math.cos(elapsed * 1.4) * 0.08;
        }

        if (cable.style === 'wireless' && cable.waveRings.length > 0) {
          const speed = cable.state === 'active' ? 0.55 : 0.25;
          for (let i = 0; i < cable.waveRings.length; i += 1) {
            const ring = cable.waveRings[i];
            if (cable.state !== 'active' && cable.state !== 'misplaced') continue;
            const u =
              cable.state === 'active'
                ? (elapsed * speed + i / cable.waveRings.length) % 1
                : 0.2 + ((elapsed * 0.4 + i * 0.25) % 0.35);
            const pt = cable.curve.getPointAt(u);
            const tangent = cable.curve.getTangentAt(u);
            ring.position.copy(pt);
            ring.lookAt(pt.x + tangent.x, pt.y + tangent.y, pt.z + tangent.z);
            const scale = 0.65 + Math.sin(u * Math.PI) * 1.45;
            ring.scale.setScalar(scale);
          }
          if (cable.waveMat) {
            cable.waveMat.opacity = 0.55 + Math.sin(elapsed * 5) * 0.22;
          }
        } else if (cable.state === 'active') {
          const speed =
            cable.style === 'pneumatic'
              ? 0.52
              : cable.style === 'satellite'
                ? 0.68
                : cable.style === 'underground'
                  ? 0.62
                  : cable.style === 'pcb'
                    ? 0.58
                    : 0.46;
          for (let i = 0; i < cable.packets.length; i += 1) {
            const t = (elapsed * speed + i / cable.packets.length) % 1;
            const pObj = cable.packets[i];
            cable.curve.getPointAt(t, pObj.position);
            if (cable.style === 'binary') {
              pObj.position.y += Math.sin(t * Math.PI * 3 + i * 1.1) * 0.08;
            } else if (cable.style === 'pneumatic') {
              const tangent = cable.curve.getTangentAt(t);
              pObj.lookAt(
                pObj.position.x + tangent.x,
                pObj.position.y + tangent.y,
                pObj.position.z + tangent.z
              );
              pObj.rotateY(Math.PI / 2);
            }
          }
        } else if (cable.state === 'misplaced') {
          for (let i = 0; i < cable.packets.length; i += 1) {
            const bounce = 0.22 + Math.abs(Math.sin(elapsed * 2.5 + i * 1.3)) * 0.28;
            cable.curve.getPointAt(bounce, cable.packets[i].position);
          }
        }
      }

      renderer.render(scene, camera);
      scheduleNext();
    };

    scheduleNext();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      sceneApiRef.current = null;
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', finishDrag);
      renderer.domElement.removeEventListener('pointercancel', finishDrag);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      clearBoardObjects();
      padBaseGeo.dispose();
      padRingGeo.dispose();
      holoSpinnerGeo.dispose();
      holoColumnGeo.dispose();
      shadowDiscGeo.dispose();
      pickBoxGeo.dispose();
      packetGeo.dispose();
      viaNodeGeo.dispose();
      waveRingGeo.dispose();
      binaryZeroActiveTex.dispose();
      binaryOneActiveTex.dispose();
      binaryWarnTex.dispose();
      binaryZeroSpriteMat.dispose();
      binaryOneSpriteMat.dispose();
      binaryWarnSpriteMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      disposeObjectTree(workbenchGroup);
      envTarget.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    sceneApiRef.current?.syncScene();
  }, [
    board,
    boardState,
    simulation,
    interactionMode,
    pendingSourceSlotId,
    activeSimSlotId,
    resolvedSignalStyle,
  ]);

  useEffect(() => {
    if (resetToken > 0) {
      sceneApiRef.current?.resetFreePositions();
    }
  }, [resetToken]);

  if (webglError) {
    return (
      <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-5 text-sm font-semibold text-amber-950 dark:text-amber-100">
        {webglError}
      </div>
    );
  }

  return (
    <div className={isFullscreen ? 'flex flex-col flex-1 min-h-0 gap-2.5' : 'space-y-2.5'}>
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-blue-500/35 bg-gradient-to-b from-slate-950 via-blue-950 to-slate-950 shadow-lg ${
          isFullscreen
            ? 'flex-1 min-h-0'
            : compact
              ? 'h-[400px] sm:h-[450px]'
              : 'h-[440px] sm:h-[520px]'
        }`}
      >
        {/* Transparent-background cinematic Three.js WebGL simulation mount */}
        <div
          ref={mountRef}
          className="h-full w-full touch-none select-none"
          aria-label="Interactive 3D sci-fi hardware simulation workbench"
        />

        {/* Crisp solid-surface top-left drag indicator (no backdrop-blur over WebGL) */}
        {draggingLabel && (
          <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-2 rounded-xl border border-blue-400 bg-slate-950 px-3 py-1.5 text-xs font-extrabold text-blue-200 shadow-md">
            <Move className="h-3.5 w-3.5 shrink-0 text-blue-400" />
            <span>Moving {draggingLabel} — drop onto another circle to swap places</span>
          </div>
        )}
      </div>

      {/* Creative Signal Connection Style Switcher (0 & 1 / Underground / Circuit / Wireless / Arc) */}
      <div
        role="group"
        aria-label="Signal connection animation style"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas px-3 py-2 shrink-0"
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink-primary">
          <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>Signal Flow:</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          {SIGNAL_STYLE_OPTIONS.map((opt) => {
            const active = signalStyle === opt.id;
            const Icon =
              opt.id === 'satellite'
                ? Orbit
                : opt.id === 'pneumatic'
                  ? Package
                  : opt.id === 'binary'
                    ? Binary
                    : opt.id === 'underground'
                      ? Layers
                      : opt.id === 'pcb'
                        ? Cpu
                        : opt.id === 'wireless'
                          ? Radio
                          : opt.id === 'arc'
                            ? Cable
                            : Sparkles;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                title={opt.hint}
                onClick={() => {
                  setSignalStyle(opt.id);
                  magicSoundFx.playSignalFlowSfx(opt.id);
                }}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-strand-systems bg-strand-systems text-white shadow-2xs'
                    : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-blue-500'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clean Camera, Zoom, Snap Back & Full Screen Bar (positioned outside WebGL canvas) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas px-3 py-2 shrink-0">
        <p className="text-xs font-semibold text-ink-secondary leading-snug">
          Drag any part to move or swap · Pinch or scroll to zoom · Drag empty space to turn view
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => sceneApiRef.current?.setCameraPreset('studio')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
              activePreset === 'studio'
                ? 'border-strand-systems bg-strand-systems text-white'
                : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-strand-systems'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" />
            <span>3D View</span>
          </button>

          <button
            type="button"
            onClick={() => sceneApiRef.current?.setCameraPreset('top')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
              activePreset === 'top'
                ? 'border-strand-systems bg-strand-systems text-white'
                : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-strand-systems'
            }`}
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>Top View</span>
          </button>

          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => sceneApiRef.current?.zoomBy(0.84)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-strand-systems transition-colors"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => sceneApiRef.current?.zoomBy(1.18)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-strand-systems transition-colors"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          {movedCount > 0 && (
            <button
              type="button"
              onClick={() => sceneApiRef.current?.resetFreePositions()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/50 px-3 text-xs font-extrabold text-amber-950 dark:text-amber-200 hover:bg-amber-100 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Snap Back</span>
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-pressed={isFullscreen}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
                isFullscreen
                  ? 'border-blue-500 bg-strand-systems text-white hover:bg-blue-700'
                  : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:border-blue-500'
              }`}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Exit Full Screen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Full Screen</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
