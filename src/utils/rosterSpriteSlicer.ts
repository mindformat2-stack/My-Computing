/**
 * Client-side 3x5 Roster Sprite Slicer & Flood-Fill Background Remover.
 *
 * Slices the attached 3D Character Roster image into 15 transparent PNG data URLs
 * on mount (cached as a singleton Promise per session), removes the pale ice-blue
 * backdrop + bottom grey floor pedestals via tolerance BFS flood-fill, feathers
 * silhouette edges softly, and auto-trims transparent borders.
 */

export const ROSTER_IMAGE_PATH =
  '/assets/aistudio/Gemini_Generated_Image_1752fb938009bafa_27da5e49.jpeg';

export type RosterCharacterId =
  | 'bitbot'
  | 'bytefox'
  | 'datapanda'
  | 'sketchfox'
  | 'novacoder'
  | 'pixelina'
  | 'gearbot'
  | 'skyranger'
  | 'sparkychip'
  | 'studybuddy'
  | 'studycoach'
  | 'glitchbug'
  | 'turret'
  | 'mazerover'
  | 'skydash';

export interface RosterCharacterMeta {
  id: RosterCharacterId;
  name: string;
  row: 0 | 1 | 2;
  col: 0 | 1 | 2 | 3 | 4;
  idleClass: string;
  clickClass: string;
  clickDurationMs: number;
  ariaLabel: string;
}

export const ROSTER_CHARACTERS: readonly RosterCharacterMeta[] = [
  // Row 1
  {
    id: 'bitbot',
    name: 'BitBot',
    row: 0,
    col: 0,
    idleClass: 'uab-idle-bitbot',
    clickClass: 'uab-click-bitbot',
    clickDurationMs: 760,
    ariaLabel: 'BitBot companion — click to spin',
  },
  {
    id: 'bytefox',
    name: 'ByteFox',
    row: 0,
    col: 1,
    idleClass: 'uab-idle-bytefox',
    clickClass: 'uab-click-bytefox',
    clickDurationMs: 650,
    ariaLabel: 'ByteFox companion — click to hop',
  },
  {
    id: 'datapanda',
    name: 'DataPanda',
    row: 0,
    col: 2,
    idleClass: 'uab-idle-datapanda',
    clickClass: 'uab-click-datapanda',
    clickDurationMs: 680,
    ariaLabel: 'DataPanda companion — click to wiggle',
  },
  {
    id: 'sketchfox',
    name: 'SketchFox',
    row: 0,
    col: 3,
    idleClass: 'uab-idle-sketchfox',
    clickClass: 'uab-click-sketchfox',
    clickDurationMs: 740,
    ariaLabel: 'SketchFox companion — click to sparkle pop',
  },
  {
    id: 'novacoder',
    name: 'NovaCoder',
    row: 0,
    col: 4,
    idleClass: 'uab-idle-novacoder',
    clickClass: 'uab-click-novacoder',
    clickDurationMs: 820,
    ariaLabel: 'NovaCoder companion — click for a zero-gravity loop',
  },
  // Row 2
  {
    id: 'pixelina',
    name: 'Pixelina',
    row: 1,
    col: 0,
    idleClass: 'uab-idle-pixelina',
    clickClass: 'uab-click-pixelina',
    clickDurationMs: 700,
    ariaLabel: 'Pixelina companion — click for a double-hop',
  },
  {
    id: 'gearbot',
    name: 'GearBot',
    row: 1,
    col: 1,
    idleClass: 'uab-idle-gearbot',
    clickClass: 'uab-click-gearbot',
    clickDurationMs: 660,
    ariaLabel: 'GearBot companion — click to wind up',
  },
  {
    id: 'skyranger',
    name: 'Sky Ranger',
    row: 1,
    col: 2,
    idleClass: 'uab-idle-skyranger',
    clickClass: 'uab-click-skyranger',
    clickDurationMs: 780,
    ariaLabel: 'Sky Ranger companion — click to glide',
  },
  {
    id: 'sparkychip',
    name: 'SparkyChip',
    row: 1,
    col: 3,
    idleClass: 'uab-idle-sparkychip',
    clickClass: 'uab-click-sparkychip',
    clickDurationMs: 620,
    ariaLabel: 'SparkyChip companion — click for a spark bounce',
  },
  {
    id: 'studybuddy',
    name: 'Study Buddy',
    row: 1,
    col: 4,
    idleClass: 'uab-idle-studybuddy',
    clickClass: 'uab-click-studybuddy',
    clickDurationMs: 680,
    ariaLabel: 'Study Buddy companion — click for a cheerful nod',
  },
  // Row 3
  {
    id: 'studycoach',
    name: 'AI Study Coach',
    row: 2,
    col: 0,
    idleClass: 'uab-idle-studycoach',
    clickClass: 'uab-click-studycoach',
    clickDurationMs: 780,
    ariaLabel: 'AI Study Coach companion — click for a golden shimmer',
  },
  {
    id: 'glitchbug',
    name: 'Glitch Bug',
    row: 2,
    col: 1,
    idleClass: 'uab-idle-glitchbug',
    clickClass: 'uab-click-glitchbug',
    clickDurationMs: 600,
    ariaLabel: 'Glitch Bug companion — click for a cheeky dash',
  },
  {
    id: 'turret',
    name: 'Bug Buster Turret',
    row: 2,
    col: 2,
    idleClass: 'uab-idle-turret',
    clickClass: 'uab-click-turret',
    clickDurationMs: 620,
    ariaLabel: 'Bug Buster Turret — click to pulse',
  },
  {
    id: 'mazerover',
    name: 'Maze Rover',
    row: 2,
    col: 3,
    idleClass: 'uab-idle-mazerover',
    clickClass: 'uab-click-mazerover',
    clickDurationMs: 660,
    ariaLabel: 'Maze Rover companion — click to patrol',
  },
  {
    id: 'skydash',
    name: 'Sky Dash Hero',
    row: 2,
    col: 4,
    idleClass: 'uab-idle-skydash',
    clickClass: 'uab-click-skydash',
    clickDurationMs: 760,
    ariaLabel: 'Sky Dash Hero — click for a hoverboard boost',
  },
] as const;

export const ROSTER_CHARACTER_MAP: Record<RosterCharacterId, RosterCharacterMeta> =
  Object.fromEntries(ROSTER_CHARACTERS.map((c) => [c.id, c])) as Record<
    RosterCharacterId,
    RosterCharacterMeta
  >;

// Normalized row/column crop bounds tailored to the 2688x1512 roster layout.
// Bottom edges stop strictly above each character's printed text label.
const ROW_BOUNDS: readonly [number, number][] = [
  [0.095, 0.354],
  [0.398, 0.654],
  [0.692, 0.946],
];

const COL_BOUNDS: readonly [number, number][] = [
  [0.008, 0.205],
  [0.205, 0.402],
  [0.402, 0.598],
  [0.598, 0.796],
  [0.796, 0.992],
];

const MAX_SPRITE_DIM = 240;

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Checks whether a pixel matches the pale ice-blue background or soft neutral
 * grey-blue floor pedestal disc near the bottom of each roster cell.
 */
function isBackgroundLike(r: number, g: number, b: number, yRatio: number): boolean {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC - minC;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;

  // Ice-blue / near-white roster backdrop (#DCE8F4, #E3EDF7, #F1F6FC, etc.)
  const distToIceA = colorDist(r, g, b, 220, 232, 244); // #DCE8F4
  const distToIceB = colorDist(r, g, b, 227, 237, 247); // #E3EDF7
  const distToWhiteBlue = colorDist(r, g, b, 240, 246, 252);
  if (luma >= 204 && sat <= 46 && (distToIceA <= 44 || distToIceB <= 42 || distToWhiteBlue <= 36)) {
    return true;
  }

  // Bottom 23%: also allow removing the flat grey-blue circular pedestal surface and soft shadow rim
  if (yRatio >= 0.77) {
    const isCoolNeutral = b >= r - 6 && sat <= 44;
    if (isCoolNeutral && luma >= 184) {
      return true;
    }
    // Thin crisp rim outline around the bottom floor ellipse
    if (yRatio >= 0.82 && sat <= 48 && b >= r && luma >= 145) {
      return true;
    }
  }

  return false;
}

function removeBackdropAndTrim(
  source: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): string | null {
  const w = Math.max(16, Math.round(sw));
  const h = Math.max(16, Math.round(sh));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Sample average corner ice-blue tone for adaptive tolerance matching
  const cornerCoords = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
  ];
  let refR = 0;
  let refG = 0;
  let refB = 0;
  for (const [cx, cy] of cornerCoords) {
    const idx = (cy * w + cx) * 4;
    refR += data[idx];
    refG += data[idx + 1];
    refB += data[idx + 2];
  }
  refR /= cornerCoords.length;
  refG /= cornerCoords.length;
  refB /= cornerCoords.length;

  const total = w * h;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const tryEnqueue = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    const i = p * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const yRatio = y / h;
    const distRef = colorDist(r, g, b, refR, refG, refB);
    if (distRef <= 30 || isBackgroundLike(r, g, b, yRatio)) {
      removed[p] = 1;
      queue[qTail++] = p;
    }
  };

  // Seed flood-fill from all 4 outer borders
  for (let x = 0; x < w; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryEnqueue(0, y);
    tryEnqueue(w - 1, y);
  }

  // 4-connected BFS flood fill
  while (qHead < qTail) {
    const p = queue[qHead++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) tryEnqueue(x - 1, y);
    if (x + 1 < w) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y + 1 < h) tryEnqueue(x, y + 1);
  }

  // Clear removed pixels and apply gentle 1-pass edge feathering to remove light halos
  for (let p = 0; p < total; p++) {
    if (removed[p]) {
      data[p * 4 + 3] = 0;
    }
  }

  // Softly fade thin pale fringe pixels right next to removed background
  for (let y = 1; y < h - 1; y++) {
    const yRatio = y / h;
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (removed[p]) continue;
      const touchesRemoved =
        removed[p - 1] || removed[p + 1] || removed[p - w] || removed[p + w];
      if (!touchesRemoved) continue;
      const i = p * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const dRef = colorDist(r, g, b, refR, refG, refB);
      if ((dRef <= 48 && luma >= 188) || (yRatio >= 0.8 && sat <= 34 && luma >= 175)) {
        data[i + 3] = Math.min(data[i + 3], 64);
      } else if (luma >= 210 && sat <= 28) {
        data[i + 3] = Math.min(data[i + 3], 140);
      }
    }
  }

  // Clean stray floating floor-pedestal rim pixels in the very bottom 5% strip
  const bottomCutY = Math.floor(h * 0.94);
  for (let y = bottomCutY; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (sat <= 40 && r + g + b >= 480) {
        data[i + 3] = 0;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Auto-trim transparent margins with small breathing pad
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return null;

  const pad = 6;
  const tx = Math.max(0, minX - pad);
  const ty = Math.max(0, minY - pad);
  const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
  const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);

  const scale = Math.min(1, MAX_SPRITE_DIM / Math.max(tw, th));
  const outW = Math.max(16, Math.round(tw * scale));
  const outH = Math.max(16, Math.round(th * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(canvas, tx, ty, tw, th, 0, 0, outW, outH);

  return outCanvas.toDataURL('image/png');
}

export type SlicedSpriteMap = Partial<Record<RosterCharacterId, string>>;

let cachedSpritesPromise: Promise<SlicedSpriteMap> | null = null;
let cachedSpritesSync: SlicedSpriteMap | null = null;

export function getCachedRosterSpritesSync(): SlicedSpriteMap | null {
  return cachedSpritesSync;
}

/**
 * Loads and slices the 3x5 character roster into transparent PNG sprites once
 * per browser session, returning a shared cached map.
 */
export function loadSlicedRosterSprites(): Promise<SlicedSpriteMap> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve({});
  }
  if (cachedSpritesPromise) return cachedSpritesPromise;

  cachedSpritesPromise = new Promise<SlicedSpriteMap>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    img.onload = () => {
      try {
        const result: SlicedSpriteMap = {};
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;

        for (const char of ROSTER_CHARACTERS) {
          const [ry0, ry1] = ROW_BOUNDS[char.row];
          const [cx0, cx1] = COL_BOUNDS[char.col];
          const sx = Math.floor(cx0 * iw);
          const sy = Math.floor(ry0 * ih);
          const sw = Math.floor((cx1 - cx0) * iw);
          const sh = Math.floor((ry1 - ry0) * ih);
          const url = removeBackdropAndTrim(img, sx, sy, sw, sh);
          if (url) result[char.id] = url;
        }
        cachedSpritesSync = result;
        resolve(result);
      } catch {
        resolve({});
      }
    };

    img.onerror = () => {
      resolve({});
    };

    img.src = ROSTER_IMAGE_PATH;
  });

  return cachedSpritesPromise;
}
