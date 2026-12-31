import * as THREE from 'three';

export interface HardwareModelRig {
  group: THREE.Group;
  screenMaterial?: THREE.MeshStandardMaterial;
  ledMaterials: THREE.MeshStandardMaterial[];
  spinner?: THREE.Object3D;
  statusMaterials: THREE.MeshStandardMaterial[];
}

export type HardwareModelType =
  | 'keyboard-mouse'
  | 'cpu-microchip'
  | 'ram-ssd-storage'
  | 'monitor-speakers'
  | 'network-switch'
  | 'wifi-router-firewall'
  | 'server-rack-cloud'
  | 'lab-pc-tablet'
  | 'microbit-board'
  | 'crumble-led-motor'
  | 'data-logger-sensors'
  | 'podcast-microphone'
  | 'tablet-tripod-camera'
  | 'clay-animation-stage'
  | 'clapperboard-storyboard'
  | 'audio-mixer-console'
  | 'dslr-photo-studio'
  | 'magazine-print-layout'
  | 'vector-stylus-tablet'
  | 'cad-3d-printer'
  | 'midi-keyboard-speaker'
  | 'decision-tree-cards'
  | 'spreadsheet-laptop'
  | 'gamepad-arcade-controller';

export function resolveHardwareModelType(imageSrc: string): HardwareModelType {
  const filename = imageSrc.split('/').pop()?.replace(/\.[a-z0-9]+$/i, '') ?? '';
  const valid: Record<string, HardwareModelType> = {
    'keyboard-mouse': 'keyboard-mouse',
    'cpu-microchip': 'cpu-microchip',
    'ram-ssd-storage': 'ram-ssd-storage',
    'monitor-speakers': 'monitor-speakers',
    'network-switch': 'network-switch',
    'wifi-router-firewall': 'wifi-router-firewall',
    'server-rack-cloud': 'server-rack-cloud',
    'lab-pc-tablet': 'lab-pc-tablet',
    'microbit-board': 'microbit-board',
    'crumble-led-motor': 'crumble-led-motor',
    'data-logger-sensors': 'data-logger-sensors',
    'podcast-microphone': 'podcast-microphone',
    'tablet-tripod-camera': 'tablet-tripod-camera',
    'clay-animation-stage': 'clay-animation-stage',
    'clapperboard-storyboard': 'clapperboard-storyboard',
    'audio-mixer-console': 'audio-mixer-console',
    'dslr-photo-studio': 'dslr-photo-studio',
    'magazine-print-layout': 'magazine-print-layout',
    'vector-stylus-tablet': 'vector-stylus-tablet',
    'cad-3d-printer': 'cad-3d-printer',
    'midi-keyboard-speaker': 'midi-keyboard-speaker',
    'decision-tree-cards': 'decision-tree-cards',
    'spreadsheet-laptop': 'spreadsheet-laptop',
    'gamepad-arcade-controller': 'gamepad-arcade-controller',
  };
  return valid[filename] ?? 'lab-pc-tablet';
}

function makeCanvasTexture(
  width: number,
  height: number,
  maxAnisotropy: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial(params);
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  rot?: [number, number, number],
  castShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Builds a realistic multi-part procedural 3D hardware or studio model pivoted
 * flush at bottom-center (y = 0) with varied PBR roughness/metalness and live
 * screen/LED/spinner handles for real-time simulation states.
 */
export function buildHardware3DModel(
  modelType: HardwareModelType,
  accentHex: string,
  maxAnisotropy: number
): HardwareModelRig {
  const group = new THREE.Group();
  const ledMaterials: THREE.MeshStandardMaterial[] = [];
  const statusMaterials: THREE.MeshStandardMaterial[] = [];
  let screenMaterial: THREE.MeshStandardMaterial | undefined;
  let spinner: THREE.Object3D | undefined;

  const accentColor = new THREE.Color(accentHex || '#2554D4');

  // Shared PBR material palette (distinct roughness/metalness contrast per adjacent part)
  const darkChassis = createMat({ color: 0x1e293b, roughness: 0.42, metalness: 0.35 });
  const mattePolymer = createMat({ color: 0x334155, roughness: 0.78, metalness: 0.08 });
  const brushedAlum = createMat({ color: 0xdbe3ee, roughness: 0.24, metalness: 0.88 });
  const titaniumTrim = createMat({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 });
  const goldPins = createMat({ color: 0xf5b942, roughness: 0.2, metalness: 0.94 });
  const copperMat = createMat({ color: 0xd97742, roughness: 0.28, metalness: 0.86 });
  const pcbGreen = createMat({ color: 0x0f6b4b, roughness: 0.55, metalness: 0.15 });
  const accentMat = createMat({ color: accentColor, roughness: 0.38, metalness: 0.25 });
  const rubberMat = createMat({ color: 0x0f172a, roughness: 0.9, metalness: 0.02 });
  const whiteMat = createMat({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });

  const makeLed = (colorHex = 0x10b981) => {
    const m = createMat({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1,
    });
    ledMaterials.push(m);
    statusMaterials.push(m);
    return m;
  };

  const makeScreen = (drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const tex = makeCanvasTexture(384, 240, maxAnisotropy, drawFn);
    const m = createMat({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.72,
      roughness: 0.16,
      metalness: 0.12,
    });
    screenMaterial = m;
    return m;
  };

  switch (modelType) {
    case 'keyboard-mouse': {
      // Sculpted anodized titanium mechanical keyboard on angled sci-fi riser stand
      addPart(group, new THREE.BoxGeometry(1.16, 0.14, 0.54), darkChassis, [-0.14, 0.08, 0.06], [0.22, 0, 0]);
      addPart(group, new THREE.BoxGeometry(1.2, 0.04, 0.58), brushedAlum, [-0.14, 0.14, 0.06], [0.22, 0, 0]);
      // Neon cyan perimeter underglow strip
      addPart(group, new THREE.BoxGeometry(1.22, 0.022, 0.6), makeLed(0x38bdf8), [-0.14, 0.03, 0.06]);
      // Procedural backlit keycap grid texture
      const kbTex = makeCanvasTexture(512, 256, maxAnisotropy, (ctx, w, h) => {
        ctx.fillStyle = '#091122';
        ctx.fillRect(0, 0, w, h);
        const rows = 4;
        const cols = 11;
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            if (r === 3 && c >= 3 && c <= 7) continue;
            ctx.fillStyle = r === 0 && c === 0 ? '#f43f5e' : '#e2e8f0';
            ctx.fillRect(14 + c * 44, 18 + r * 54, 36, 40);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(14 + c * 44, 54 + r * 54, 36, 5);
          }
        }
        // Glowing cobalt-cyan spacebar
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(14 + 3 * 44, 18 + 3 * 54, 212, 42);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(14 + 3 * 44, 54 + 3 * 54, 212, 6);
      });
      const keyDeckMat = createMat({
        map: kbTex,
        emissive: 0x38bdf8,
        emissiveMap: kbTex,
        emissiveIntensity: 0.45,
        roughness: 0.42,
        metalness: 0.15,
      });
      addPart(group, new THREE.BoxGeometry(1.08, 0.055, 0.46), keyDeckMat, [-0.14, 0.185, 0.06], [0.22, 0, 0]);
      // Elevated holographic input-signal visor bar above keyboard so it reads heroically from every angle
      const inputVisorMat = makeScreen((ctx, w, h) => {
        ctx.fillStyle = '#061126';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 6;
        ctx.strokeRect(10, 10, w - 20, h - 20);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 34px monospace';
        ctx.fillText('INPUT READY', 36, 92);
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 26px monospace';
        ctx.fillText('KEY + CURSOR ▶', 36, 152);
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(36, 182, 240, 18);
      });
      addPart(group, new THREE.BoxGeometry(0.05, 0.24, 0.05), titaniumTrim, [-0.46, 0.28, -0.22]);
      addPart(group, new THREE.BoxGeometry(0.05, 0.24, 0.05), titaniumTrim, [0.18, 0.28, -0.22]);
      addPart(group, new THREE.BoxGeometry(0.84, 0.36, 0.04), darkChassis, [-0.14, 0.46, -0.22], [-0.14, 0, 0]);
      addPart(group, new THREE.PlaneGeometry(0.76, 0.28), inputVisorMat, [-0.14, 0.46, -0.195], [-0.14, 0, 0], false);
      // Status LEDs
      addPart(group, new THREE.BoxGeometry(0.05, 0.02, 0.025), makeLed(0x10b981), [0.34, 0.23, -0.14]);
      addPart(group, new THREE.BoxGeometry(0.05, 0.02, 0.025), makeLed(0x38bdf8), [0.41, 0.23, -0.14]);
      // Sculpted futuristic wireless optical mouse beside keyboard
      const mouseBody = addPart(
        group,
        new THREE.CapsuleGeometry(0.16, 0.22, 8, 16),
        whiteMat,
        [0.64, 0.14, 0.12],
        [Math.PI / 2, 0, 0]
      );
      mouseBody.scale.set(1.08, 1, 0.72);
      addPart(group, new THREE.TorusGeometry(0.16, 0.016, 8, 24), makeLed(0x38bdf8), [0.64, 0.04, 0.12], [Math.PI / 2, 0, 0]);
      addPart(group, new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12), makeLed(0x38bdf8), [0.64, 0.23, 0.01], [0, 0, Math.PI / 2]);
      addPart(group, new THREE.BoxGeometry(0.012, 0.025, 0.16), darkChassis, [0.64, 0.22, 0.01]);
      break;
    }

    case 'cpu-microchip': {
      // Emerald multi-layer PCB substrate
      addPart(group, new THREE.BoxGeometry(1.06, 0.08, 1.06), pcbGreen, [0, 0.08, 0]);
      // Gold contact pad rim underneath
      addPart(group, new THREE.BoxGeometry(0.98, 0.05, 0.98), goldPins, [0, 0.025, 0]);
      // Nickel-plated Integrated Heat Spreader (IHS)
      const ihsTex = makeCanvasTexture(256, 256, maxAnisotropy, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#E2E8F0');
        g.addColorStop(0.5, '#94A3B8');
        g.addColorStop(1, '#CBD5E1');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 6;
        ctx.strokeRect(18, 18, w - 36, h - 36);
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 42px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CPU', w / 2, 118);
        ctx.font = 'bold 20px monospace';
        ctx.fillText('3.8 GHz · QUAD', w / 2, 160);
      });
      addPart(
        group,
        new THREE.BoxGeometry(0.8, 0.09, 0.8),
        createMat({ map: ihsTex, roughness: 0.22, metalness: 0.88 }),
        [0, 0.16, 0]
      );
      // Copper heatpipes & fin stack
      for (let i = -2; i <= 2; i += 1) {
        addPart(group, new THREE.BoxGeometry(0.76, 0.025, 0.06), copperMat, [0, 0.24, i * 0.14]);
      }
      // Cooling fan shroud & spinning rotor
      addPart(group, new THREE.CylinderGeometry(0.36, 0.38, 0.12, 24, 1, true), darkChassis, [0, 0.34, 0]);
      const rotor = new THREE.Group();
      rotor.position.set(0, 0.35, 0);
      addPart(rotor, new THREE.CylinderGeometry(0.11, 0.11, 0.09, 16), accentMat, [0, 0, 0]);
      for (let b = 0; b < 6; b += 1) {
        const angle = (b / 6) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.08), brushedAlum);
        blade.position.set(Math.cos(angle) * 0.18, 0, Math.sin(angle) * 0.18);
        blade.rotation.set(0.3, -angle, 0);
        blade.castShadow = true;
        rotor.add(blade);
      }
      group.add(rotor);
      spinner = rotor;
      // Corner orientation gold triangle + status LED
      addPart(group, new THREE.BoxGeometry(0.1, 0.03, 0.1), goldPins, [-0.44, 0.13, 0.44]);
      addPart(group, new THREE.SphereGeometry(0.045, 12, 12), makeLed(0x10b981), [0.43, 0.14, 0.43]);
      break;
    }

    case 'ram-ssd-storage': {
      // Twin DDR RAM modules upright in slot clips
      for (let s = 0; s < 2; s += 1) {
        const z = -0.26 + s * 0.24;
        addPart(group, new THREE.BoxGeometry(1.22, 0.06, 0.09), darkChassis, [0, 0.03, z]);
        addPart(group, new THREE.BoxGeometry(1.14, 0.07, 0.03), goldPins, [0, 0.09, z]);
        addPart(group, new THREE.BoxGeometry(1.16, 0.32, 0.055), brushedAlum, [0, 0.27, z]);
        addPart(group, new THREE.BoxGeometry(1.12, 0.05, 0.062), makeLed(s === 0 ? 0x38bdf8 : 0xf59e0b), [0, 0.44, z]);
      }
      // NVMe SSD lying flat in front
      addPart(group, new THREE.BoxGeometry(0.96, 0.06, 0.34), pcbGreen, [0, 0.04, 0.28]);
      addPart(group, new THREE.BoxGeometry(0.24, 0.04, 0.24), darkChassis, [-0.24, 0.09, 0.28]);
      addPart(group, new THREE.BoxGeometry(0.24, 0.04, 0.24), darkChassis, [0.06, 0.09, 0.28]);
      addPart(group, new THREE.BoxGeometry(0.14, 0.045, 0.2), copperMat, [0.32, 0.09, 0.28]);
      addPart(group, new THREE.BoxGeometry(0.08, 0.02, 0.26), goldPins, [-0.5, 0.04, 0.28]);
      break;
    }

    case 'monitor-speakers': {
      // Brushed aluminum monitor base & stand neck
      addPart(group, new THREE.BoxGeometry(0.56, 0.045, 0.36), brushedAlum, [0, 0.0225, 0.02]);
      addPart(group, new THREE.BoxGeometry(0.14, 0.36, 0.08), brushedAlum, [0, 0.2, -0.06], [-0.12, 0, 0]);
      // Slim monitor bezel housing
      addPart(group, new THREE.BoxGeometry(1.26, 0.76, 0.08), darkChassis, [0, 0.62, -0.02]);
      const screenMat = makeScreen((ctx, w, h) => {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#0F172A');
        bg.addColorStop(1, '#1E3A8A');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        // Header bar
        ctx.fillStyle = '#2554D4';
        ctx.fillRect(16, 16, w - 32, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('MY COMPUTING OUTPUT', 26, 36);
        // Visual output chart & blocks
        ctx.fillStyle = '#10B981';
        ctx.fillRect(28, 66, 120, 26);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(28, 102, 165, 26);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(28, 138, 95, 26);
        // Live bar waveform on right
        const bars = [48, 86, 62, 112, 74, 96];
        bars.forEach((bh, i) => {
          ctx.fillStyle = i % 2 === 0 ? '#34D399' : '#60A5FA';
          ctx.fillRect(220 + i * 22, 185 - bh, 15, bh);
        });
      });
      addPart(group, new THREE.PlaneGeometry(1.16, 0.66), screenMat, [0, 0.62, 0.022], undefined, false);
      addPart(group, new THREE.SphereGeometry(0.024, 10, 10), makeLed(0x10b981), [0.54, 0.28, 0.022]);
      // Twin flanking studio speakers
      for (const side of [-1, 1]) {
        const sx = side * 0.82;
        addPart(group, new THREE.BoxGeometry(0.24, 0.42, 0.24), mattePolymer, [sx, 0.21, 0.08], [0, -side * 0.18, 0]);
        addPart(group, new THREE.CylinderGeometry(0.075, 0.06, 0.04, 16), titaniumTrim, [sx, 0.16, 0.2], [Math.PI / 2, 0, -side * 0.18]);
        addPart(group, new THREE.CylinderGeometry(0.04, 0.03, 0.03, 14), goldPins, [sx, 0.31, 0.2], [Math.PI / 2, 0, -side * 0.18]);
      }
      break;
    }

    case 'network-switch': {
      // Managed 8-port rackmount switch chassis
      addPart(group, new THREE.BoxGeometry(1.42, 0.26, 0.72), darkChassis, [0, 0.13, 0]);
      addPart(group, new THREE.BoxGeometry(1.44, 0.04, 0.74), titaniumTrim, [0, 0.26, 0]);
      // Front face port panel
      addPart(group, new THREE.BoxGeometry(1.34, 0.18, 0.04), brushedAlum, [0, 0.13, 0.35]);
      // 8 Ethernet ports + blinking LEDs
      for (let p = 0; p < 8; p += 1) {
        const px = -0.52 + p * 0.135;
        addPart(group, new THREE.BoxGeometry(0.085, 0.07, 0.03), rubberMat, [px, 0.1, 0.375]);
        addPart(
          group,
          new THREE.BoxGeometry(0.035, 0.02, 0.02),
          makeLed(p % 3 === 0 ? 0xf59e0b : 0x10b981),
          [px, 0.165, 0.375]
        );
      }
      // Twin SFP fibre uplink cages on right
      addPart(group, new THREE.BoxGeometry(0.09, 0.07, 0.03), goldPins, [0.56, 0.11, 0.375]);
      break;
    }

    case 'wifi-router-firewall': {
      // Sculpted router body with angled vents
      addPart(group, new THREE.BoxGeometry(1.16, 0.22, 0.66), darkChassis, [0, 0.11, 0]);
      addPart(group, new THREE.BoxGeometry(1.04, 0.04, 0.54), accentMat, [0, 0.23, 0]);
      // 4 articulated dipole antennas
      for (const [ax, az, tilt] of [
        [-0.48, -0.26, 0.16],
        [-0.18, -0.28, 0.06],
        [0.18, -0.28, -0.06],
        [0.48, -0.26, -0.16],
      ] as [number, number, number][]) {
        addPart(group, new THREE.CylinderGeometry(0.026, 0.034, 0.72, 12), mattePolymer, [ax, 0.54, az], [-0.15, 0, tilt]);
        addPart(group, new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12), titaniumTrim, [ax, 0.22, az]);
      }
      // Front WAN / Wi-Fi / Firewall LED strip
      for (let i = 0; i < 4; i += 1) {
        addPart(
          group,
          new THREE.BoxGeometry(0.08, 0.03, 0.02),
          makeLed(i === 3 ? 0x38bdf8 : 0x10b981),
          [-0.3 + i * 0.2, 0.12, 0.335]
        );
      }
      break;
    }

    case 'server-rack-cloud': {
      // Mini server rack enclosure
      addPart(group, new THREE.BoxGeometry(0.92, 1.16, 0.76), darkChassis, [0, 0.58, 0]);
      addPart(group, new THREE.BoxGeometry(0.96, 0.06, 0.8), titaniumTrim, [0, 1.16, 0]);
      addPart(group, new THREE.BoxGeometry(0.96, 0.06, 0.8), titaniumTrim, [0, 0.03, 0]);
      // 4 stacked server blades with drive-bay LEDs
      for (let b = 0; b < 4; b += 1) {
        const by = 0.2 + b * 0.24;
        addPart(group, new THREE.BoxGeometry(0.82, 0.18, 0.05), brushedAlum, [0, by, 0.375]);
        addPart(group, new THREE.BoxGeometry(0.46, 0.09, 0.03), rubberMat, [-0.12, by, 0.4]);
        addPart(group, new THREE.SphereGeometry(0.028, 10, 10), makeLed(0x38bdf8), [0.24, by, 0.405]);
        addPart(group, new THREE.SphereGeometry(0.024, 10, 10), makeLed(0x10b981), [0.33, by, 0.405]);
      }
      break;
    }

    case 'microbit-board': {
      // Authentic BBC micro:bit PCB angled on classroom stand
      const boardPivot = new THREE.Group();
      boardPivot.position.set(0, 0.42, 0);
      boardPivot.rotation.x = -0.32;
      addPart(boardPivot, new THREE.BoxGeometry(1.16, 0.82, 0.06), rubberMat, [0, 0, 0]);
      // Top colourful micro:bit accent stripe
      addPart(boardPivot, new THREE.BoxGeometry(1.12, 0.1, 0.068), accentMat, [0, 0.34, 0.005]);
      // 5x5 glowing red LED matrix canvas texture
      const ledTex = makeCanvasTexture(256, 256, maxAnisotropy, (ctx, w, h) => {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, w, h);
        const heart = [
          [0, 1, 0, 1, 0],
          [1, 1, 1, 1, 1],
          [1, 1, 1, 1, 1],
          [0, 1, 1, 1, 0],
          [0, 0, 1, 0, 0],
        ];
        for (let r = 0; r < 5; r += 1) {
          for (let c = 0; c < 5; c += 1) {
            ctx.fillStyle = heart[r][c] ? '#F43F5E' : '#334155';
            ctx.fillRect(28 + c * 42, 28 + r * 42, 26, 26);
          }
        }
      });
      const matrixMat = createMat({
        map: ledTex,
        emissive: 0xffffff,
        emissiveMap: ledTex,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.1,
      });
      screenMaterial = matrixMat;
      addPart(boardPivot, new THREE.PlaneGeometry(0.46, 0.46), matrixMat, [0, 0.04, 0.034], undefined, false);
      // Tactile A & B buttons
      addPart(boardPivot, new THREE.CylinderGeometry(0.055, 0.055, 0.05, 16), whiteMat, [-0.4, 0.04, 0.04], [Math.PI / 2, 0, 0]);
      addPart(boardPivot, new THREE.CylinderGeometry(0.055, 0.055, 0.05, 16), whiteMat, [0.4, 0.04, 0.04], [Math.PI / 2, 0, 0]);
      // Iconic gold edge connector pins (0, 1, 2, 3V, GND)
      for (let i = 0; i < 5; i += 1) {
        addPart(boardPivot, new THREE.CylinderGeometry(0.068, 0.068, 0.07, 16), goldPins, [-0.44 + i * 0.22, -0.34, 0], [Math.PI / 2, 0, 0]);
      }
      group.add(boardPivot);
      // Desktop acrylic stand legs
      addPart(group, new THREE.BoxGeometry(0.84, 0.05, 0.42), brushedAlum, [0, 0.025, 0.04]);
      addPart(group, new THREE.BoxGeometry(0.12, 0.28, 0.12), titaniumTrim, [0, 0.15, -0.06]);
      break;
    }

    case 'crumble-led-motor': {
      // Crumble controller PCB
      addPart(group, new THREE.BoxGeometry(0.88, 0.07, 0.64), pcbGreen, [-0.26, 0.05, 0.06]);
      for (let c = 0; c < 4; c += 1) {
        addPart(group, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), goldPins, [-0.56 + c * 0.2, 0.055, -0.22]);
        addPart(group, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), goldPins, [-0.56 + c * 0.2, 0.055, 0.34]);
      }
      // Glowing Sparkle RGB LED dome
      addPart(group, new THREE.CylinderGeometry(0.14, 0.16, 0.06, 18), whiteMat, [-0.26, 0.11, 0.06]);
      addPart(group, new THREE.SphereGeometry(0.12, 16, 14), makeLed(0x38bdf8), [-0.26, 0.2, 0.06]);
      // Geared yellow DC motor with spinning spoked wheel
      addPart(group, new THREE.BoxGeometry(0.32, 0.24, 0.44), createMat({ color: 0xf59e0b, roughness: 0.4, metalness: 0.12 }), [0.44, 0.18, 0]);
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(0.66, 0.24, 0);
      addPart(wheelGroup, new THREE.CylinderGeometry(0.24, 0.24, 0.09, 20), rubberMat, [0, 0, 0], [0, 0, Math.PI / 2]);
      addPart(wheelGroup, new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), accentMat, [0, 0, 0], [0, 0, Math.PI / 2]);
      addPart(wheelGroup, new THREE.BoxGeometry(0.11, 0.3, 0.05), whiteMat, [0, 0, 0]);
      group.add(wheelGroup);
      spinner = wheelGroup;
      break;
    }

    case 'data-logger-sensors': {
      // Rugged handheld data logger body
      addPart(group, new THREE.BoxGeometry(0.76, 0.18, 1.06), accentMat, [0, 0.11, 0.06], [0.18, 0, 0]);
      const graphScreen = makeScreen((ctx, w, h) => {
        ctx.fillStyle = '#06281E';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(24, 180);
        ctx.lineTo(95, 130);
        ctx.lineTo(170, 152);
        ctx.lineTo(250, 74);
        ctx.lineTo(355, 92);
        ctx.stroke();
        ctx.fillStyle = '#A7F3D0';
        ctx.font = 'bold 26px monospace';
        ctx.fillText('24.6°C · 520 lx', 24, 42);
      });
      addPart(group, new THREE.PlaneGeometry(0.6, 0.42), graphScreen, [0, 0.225, -0.14], [-Math.PI / 2 + 0.18, 0, 0], false);
      // Light sensor translucent dome + temperature probe
      addPart(group, new THREE.SphereGeometry(0.09, 14, 12), makeLed(0xf59e0b), [-0.2, 0.25, -0.45]);
      addPart(group, new THREE.CylinderGeometry(0.025, 0.025, 0.42, 12), brushedAlum, [0.22, 0.34, -0.48], [-0.25, 0, 0]);
      // Buttons
      addPart(group, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14), makeLed(0x10b981), [-0.16, 0.17, 0.32]);
      addPart(group, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14), whiteMat, [0.16, 0.17, 0.32]);
      break;
    }

    case 'podcast-microphone': {
      // Heavy circular desk stand
      addPart(group, new THREE.CylinderGeometry(0.34, 0.38, 0.06, 24), darkChassis, [0, 0.03, 0]);
      addPart(group, new THREE.CylinderGeometry(0.045, 0.05, 0.42, 14), brushedAlum, [0, 0.24, 0]);
      // U-yoke mount
      addPart(group, new THREE.BoxGeometry(0.46, 0.045, 0.06), titaniumTrim, [0, 0.45, 0]);
      addPart(group, new THREE.BoxGeometry(0.045, 0.26, 0.06), titaniumTrim, [-0.21, 0.58, 0]);
      addPart(group, new THREE.BoxGeometry(0.045, 0.26, 0.06), titaniumTrim, [0.21, 0.58, 0]);
      // Condenser capsule & metallic mesh grille
      addPart(group, new THREE.CylinderGeometry(0.14, 0.14, 0.34, 20), darkChassis, [0, 0.62, 0]);
      addPart(group, new THREE.CapsuleGeometry(0.14, 0.14, 8, 18), brushedAlum, [0, 0.86, 0]);
      // Live recording ring LED
      addPart(group, new THREE.TorusGeometry(0.15, 0.022, 10, 24), makeLed(0xf43f5e), [0, 0.72, 0], [Math.PI / 2, 0, 0]);
      break;
    }

    case 'tablet-tripod-camera': {
      // 3 angled tripod legs
      for (let l = 0; l < 3; l += 1) {
        const a = (l / 3) * Math.PI * 2 + 0.4;
        addPart(
          group,
          new THREE.CylinderGeometry(0.025, 0.03, 0.78, 10),
          darkChassis,
          [Math.cos(a) * 0.24, 0.34, Math.sin(a) * 0.24],
          [Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42]
        );
      }
      addPart(group, new THREE.CylinderGeometry(0.09, 0.09, 0.14, 14), titaniumTrim, [0, 0.68, 0]);
      // Mounted tablet
      addPart(group, new THREE.BoxGeometry(0.96, 0.62, 0.06), darkChassis, [0, 0.96, 0], [-0.14, 0, 0]);
      const viewMat = makeScreen((ctx, w, h) => {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 4;
        ctx.strokeRect(24, 24, w - 48, h - 48);
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.arc(54, 54, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 20px monospace';
        ctx.fillText('REC · 12 FPS', 78, 62);
      });
      addPart(group, new THREE.PlaneGeometry(0.86, 0.52), viewMat, [0, 0.96, 0.032], [-0.14, 0, 0], false);
      break;
    }

    case 'clay-animation-stage': {
      // Miniature stop-frame stage floor & backdrop wall
      addPart(group, new THREE.BoxGeometry(1.18, 0.08, 0.88), mattePolymer, [0, 0.04, 0]);
      addPart(group, new THREE.BoxGeometry(1.18, 0.72, 0.07), createMat({ color: 0x38bdf8, roughness: 0.65, metalness: 0.05 }), [0, 0.42, -0.4]);
      // Clay character figure on stage
      addPart(group, new THREE.CylinderGeometry(0.14, 0.16, 0.28, 16), accentMat, [-0.12, 0.22, 0.04]);
      addPart(group, new THREE.SphereGeometry(0.14, 16, 14), createMat({ color: 0xf59e0b, roughness: 0.6, metalness: 0.04 }), [-0.12, 0.45, 0.04]);
      // Miniature tree prop
      addPart(group, new THREE.CylinderGeometry(0.04, 0.05, 0.24, 10), copperMat, [0.34, 0.2, -0.08]);
      addPart(group, new THREE.ConeGeometry(0.18, 0.32, 12), pcbGreen, [0.34, 0.42, -0.08]);
      // Overhead studio key lamp
      addPart(group, new THREE.CylinderGeometry(0.03, 0.03, 0.74, 10), brushedAlum, [-0.52, 0.44, 0.28]);
      addPart(group, new THREE.ConeGeometry(0.14, 0.18, 14), makeLed(0xfde047), [-0.42, 0.8, 0.24], [0, 0, -0.6]);
      break;
    }

    case 'clapperboard-storyboard': {
      // Standing film clapperboard slate
      const slateTex = makeCanvasTexture(384, 256, maxAnisotropy, (ctx, w, h) => {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 5;
        ctx.strokeRect(12, 12, w - 24, h - 24);
        ctx.beginPath();
        ctx.moveTo(12, 92);
        ctx.lineTo(w - 12, 92);
        ctx.moveTo(12, 168);
        ctx.lineTo(w - 12, 168);
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('SCENE 01 · TAKE 3', 28, 64);
        ctx.fillStyle = '#38BDF8';
        ctx.fillText('FRAMES: 001 - 048', 28, 140);
        ctx.fillStyle = '#34D399';
        ctx.fillText('KS2 MEDIA STUDIO', 28, 214);
      });
      const slateMat = createMat({ map: slateTex, roughness: 0.45, metalness: 0.08 });
      screenMaterial = slateMat;
      addPart(group, new THREE.BoxGeometry(1.06, 0.7, 0.08), darkChassis, [0, 0.37, 0], [-0.12, 0, 0]);
      addPart(group, new THREE.PlaneGeometry(1.0, 0.64), slateMat, [0, 0.37, 0.042], [-0.12, 0, 0], false);
      // Striped angled clapper bar
      const stripeTex = makeCanvasTexture(256, 64, maxAnisotropy, (ctx, w, h) => {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#F8FAFC';
        for (let i = 0; i < 6; i += 1) {
          ctx.beginPath();
          ctx.moveTo(i * 46, 0);
          ctx.lineTo(i * 46 + 22, 0);
          ctx.lineTo(i * 46 + 8, h);
          ctx.lineTo(i * 46 - 14, h);
          ctx.closePath();
          ctx.fill();
        }
      });
      addPart(group, new THREE.BoxGeometry(1.08, 0.14, 0.09), createMat({ map: stripeTex, roughness: 0.4 }), [0.04, 0.84, -0.04], [-0.12, 0, 0.22]);
      break;
    }

    case 'audio-mixer-console': {
      // Sloped mixing desk chassis
      addPart(group, new THREE.BoxGeometry(1.24, 0.18, 0.86), darkChassis, [0, 0.1, 0], [0.16, 0, 0]);
      // 5 channel fader slots & tactile slider caps
      for (let f = 0; f < 5; f += 1) {
        const fx = -0.42 + f * 0.21;
        addPart(group, new THREE.BoxGeometry(0.03, 0.02, 0.4), rubberMat, [fx, 0.2, 0.12], [0.16, 0, 0]);
        const faderZ = 0.02 + ((f * 37) % 10) * 0.02;
        addPart(group, new THREE.BoxGeometry(0.09, 0.05, 0.06), f === 4 ? accentMat : brushedAlum, [fx, 0.23, faderZ], [0.16, 0, 0]);
        // Rotary EQ knobs
        addPart(group, new THREE.CylinderGeometry(0.042, 0.046, 0.06, 12), titaniumTrim, [fx, 0.24, -0.22], [0.16, 0, 0]);
      }
      // Glowing VU LED meter bar
      for (let m = 0; m < 4; m += 1) {
        addPart(
          group,
          new THREE.BoxGeometry(0.06, 0.025, 0.04),
          makeLed(m < 2 ? 0x10b981 : m === 2 ? 0xf59e0b : 0xf43f5e),
          [-0.24 + m * 0.16, 0.25, -0.34]
        );
      }
      break;
    }

    case 'dslr-photo-studio': {
      // Sculpted camera body + viewfinder prism
      addPart(group, new THREE.BoxGeometry(0.92, 0.56, 0.42), darkChassis, [0, 0.28, -0.06]);
      addPart(group, new THREE.BoxGeometry(0.36, 0.16, 0.34), mattePolymer, [0, 0.62, -0.04]);
      // Multi-ring telephoto lens + glass element
      addPart(group, new THREE.CylinderGeometry(0.22, 0.24, 0.46, 22), mattePolymer, [0, 0.3, 0.32], [Math.PI / 2, 0, 0]);
      addPart(group, new THREE.TorusGeometry(0.225, 0.018, 10, 24), accentMat, [0, 0.3, 0.45]);
      addPart(group, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20), makeLed(0x38bdf8), [0, 0.3, 0.55], [Math.PI / 2, 0, 0]);
      // Shutter button & mode dial
      addPart(group, new THREE.CylinderGeometry(0.05, 0.05, 0.06, 14), brushedAlum, [0.3, 0.59, 0.04]);
      addPart(group, new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16), titaniumTrim, [-0.28, 0.6, -0.06]);
      break;
    }

    case 'magazine-print-layout': {
      // Tilted editorial magazine spread
      const pageTex = makeCanvasTexture(384, 256, maxAnisotropy, (ctx, w, h) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(w / 2 - 2, 0, 4, h);
        ctx.fillStyle = '#2554D4';
        ctx.fillRect(18, 18, 152, 92);
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('COMPUTING', 18, 142);
        ctx.fillStyle = '#64748B';
        for (let i = 0; i < 4; i += 1) {
          ctx.fillRect(18, 160 + i * 18, 145, 8);
          ctx.fillRect(208, 42 + i * 24, 154, 10);
        }
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(208, 148, 154, 82);
      });
      const pageMat = createMat({ map: pageTex, roughness: 0.5, metalness: 0.02 });
      screenMaterial = pageMat;
      addPart(group, new THREE.BoxGeometry(1.18, 0.06, 0.84), whiteMat, [0, 0.06, 0], [0.16, 0, 0]);
      addPart(group, new THREE.PlaneGeometry(1.14, 0.78), pageMat, [0, 0.1, 0], [-Math.PI / 2 + 0.16, 0, 0], false);
      addPart(group, new THREE.BoxGeometry(0.18, 0.02, 0.12), accentMat, [0.44, 0.14, -0.28], [0.16, 0, 0]);
      break;
    }

    case 'vector-stylus-tablet': {
      // Graphics pen display tablet
      addPart(group, new THREE.BoxGeometry(1.22, 0.09, 0.82), darkChassis, [0, 0.08, 0], [0.22, 0, 0]);
      const vecMat = makeScreen((ctx, w, h) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#2554D4';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(48, 190);
        ctx.bezierCurveTo(110, 30, 260, 220, 336, 56);
        ctx.stroke();
        // Vector control handles
        ctx.fillStyle = '#E04E32';
        ctx.fillRect(42, 184, 14, 14);
        ctx.fillRect(328, 48, 14, 14);
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(192, 124, 34, 0, Math.PI * 2);
        ctx.fill();
      });
      addPart(group, new THREE.PlaneGeometry(1.04, 0.68), vecMat, [0.04, 0.132, 0], [-Math.PI / 2 + 0.22, 0, 0], false);
      // Digital stylus resting diagonally
      addPart(group, new THREE.CylinderGeometry(0.025, 0.012, 0.72, 12), brushedAlum, [0.36, 0.22, 0.22], [0.2, 0.3, Math.PI / 2.2]);
      addPart(group, new THREE.CylinderGeometry(0.03, 0.03, 0.16, 12), accentMat, [0.36, 0.22, 0.22], [0.2, 0.3, Math.PI / 2.2]);
      break;
    }

    case 'cad-3d-printer': {
      // Base heated build plate & chassis
      addPart(group, new THREE.BoxGeometry(1.08, 0.16, 0.94), darkChassis, [0, 0.08, 0]);
      addPart(group, new THREE.BoxGeometry(0.76, 0.04, 0.72), brushedAlum, [0, 0.18, 0.04]);
      // Twin metallic Z-axis gantry pillars & top bridge
      addPart(group, new THREE.BoxGeometry(0.08, 0.94, 0.08), titaniumTrim, [-0.46, 0.6, -0.06]);
      addPart(group, new THREE.BoxGeometry(0.08, 0.94, 0.08), titaniumTrim, [0.46, 0.6, -0.06]);
      addPart(group, new THREE.BoxGeometry(1.0, 0.08, 0.1), titaniumTrim, [0, 1.04, -0.06]);
      // X-gantry carriage & hotend extruder
      addPart(group, new THREE.BoxGeometry(0.84, 0.06, 0.06), brushedAlum, [0, 0.66, -0.02]);
      addPart(group, new THREE.BoxGeometry(0.22, 0.22, 0.22), accentMat, [0, 0.64, 0.06]);
      addPart(group, new THREE.ConeGeometry(0.045, 0.12, 12), goldPins, [0, 0.48, 0.06], [Math.PI, 0, 0]);
      // 3D printed geometric prism on build plate
      const printObj = addPart(group, new THREE.OctahedronGeometry(0.16, 0), makeLed(0x38bdf8), [0, 0.32, 0.06]);
      spinner = printObj;
      break;
    }

    case 'midi-keyboard-speaker': {
      addPart(group, new THREE.BoxGeometry(1.36, 0.16, 0.62), darkChassis, [0, 0.08, 0]);
      // White keys
      for (let k = 0; k < 10; k += 1) {
        addPart(group, new THREE.BoxGeometry(0.11, 0.05, 0.36), whiteMat, [-0.54 + k * 0.12, 0.18, 0.1]);
      }
      // Raised black sharp/flat keys
      for (const bIdx of [0, 1, 3, 4, 5, 7, 8]) {
        addPart(group, new THREE.BoxGeometry(0.07, 0.07, 0.22), rubberMat, [-0.48 + bIdx * 0.12, 0.21, 0.01]);
      }
      // Control knobs + status LED
      for (let n = 0; n < 4; n += 1) {
        addPart(group, new THREE.CylinderGeometry(0.04, 0.04, 0.06, 12), brushedAlum, [-0.42 + n * 0.22, 0.19, -0.2]);
      }
      addPart(group, new THREE.BoxGeometry(0.24, 0.03, 0.09), makeLed(0x10b981), [0.44, 0.175, -0.2]);
      break;
    }

    case 'decision-tree-cards': {
      // Base board with 3-tier illuminated branching node tiles
      addPart(group, new THREE.BoxGeometry(1.16, 0.06, 0.86), mattePolymer, [0, 0.03, 0]);
      // Root node
      addPart(group, new THREE.BoxGeometry(0.42, 0.12, 0.2), accentMat, [0, 0.12, -0.26]);
      // Left YES branch & Right NO branch
      addPart(group, new THREE.BoxGeometry(0.36, 0.1, 0.18), makeLed(0x10b981), [-0.32, 0.11, 0.2]);
      addPart(group, new THREE.BoxGeometry(0.36, 0.1, 0.18), makeLed(0xf59e0b), [0.32, 0.11, 0.2]);
      // Connecting decision rods
      addPart(group, new THREE.BoxGeometry(0.05, 0.04, 0.44), brushedAlum, [-0.16, 0.09, -0.03], [0, -0.58, 0]);
      addPart(group, new THREE.BoxGeometry(0.05, 0.04, 0.44), brushedAlum, [0.16, 0.09, -0.03], [0, 0.58, 0]);
      break;
    }

    case 'spreadsheet-laptop':
    case 'lab-pc-tablet': {
      // Sleek metallic laptop base
      addPart(group, new THREE.BoxGeometry(1.14, 0.06, 0.78), brushedAlum, [0, 0.03, 0.14]);
      addPart(group, new THREE.BoxGeometry(0.98, 0.02, 0.42), darkChassis, [0, 0.065, 0.06]);
      addPart(group, new THREE.BoxGeometry(0.34, 0.015, 0.2), titaniumTrim, [0, 0.064, 0.36]);
      // Hinged display lid
      const lid = new THREE.Group();
      lid.position.set(0, 0.06, -0.24);
      lid.rotation.x = -0.24;
      addPart(lid, new THREE.BoxGeometry(1.14, 0.74, 0.05), brushedAlum, [0, 0.37, 0]);
      const laptopScreen = makeScreen((ctx, w, h) => {
        ctx.fillStyle = modelType === 'spreadsheet-laptop' ? '#FFFFFF' : '#0F172A';
        ctx.fillRect(0, 0, w, h);
        if (modelType === 'spreadsheet-laptop') {
          ctx.fillStyle = '#0F8B6D';
          ctx.fillRect(0, 0, w, 38);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 18px monospace';
          ctx.fillText('=SUM(B2:B6)  ▶  98', 16, 26);
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 2;
          for (let r = 1; r <= 5; r += 1) {
            ctx.beginPath();
            ctx.moveTo(0, 38 + r * 38);
            ctx.lineTo(w, 38 + r * 38);
            ctx.stroke();
          }
          for (let c = 1; c <= 4; c += 1) {
            ctx.beginPath();
            ctx.moveTo(c * 96, 38);
            ctx.lineTo(c * 96, h);
            ctx.stroke();
          }
          ctx.fillStyle = '#2554D4';
          ctx.fillRect(210, 120, 36, 90);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(262, 85, 36, 125);
          ctx.fillStyle = '#10B981';
          ctx.fillRect(314, 62, 36, 148);
        } else {
          ctx.fillStyle = '#2554D4';
          ctx.fillRect(16, 16, w - 32, 32);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 18px sans-serif';
          ctx.fillText('KS2 LAB WORKSTATION', 26, 38);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(24, 70, 150, 120);
          ctx.fillStyle = '#10B981';
          ctx.fillRect(194, 70, 162, 52);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(194, 136, 162, 54);
        }
      });
      addPart(lid, new THREE.PlaneGeometry(1.04, 0.64), laptopScreen, [0, 0.37, 0.028], undefined, false);
      group.add(lid);
      addPart(group, new THREE.SphereGeometry(0.022, 10, 10), makeLed(0x10b981), [0.46, 0.068, 0.44]);
      break;
    }

    case 'gamepad-arcade-controller': {
      // Center bridge & ergonomic left/right handles
      addPart(group, new THREE.BoxGeometry(0.92, 0.16, 0.46), darkChassis, [0, 0.14, 0], [0.18, 0, 0]);
      addPart(group, new THREE.CapsuleGeometry(0.15, 0.34, 8, 14), mattePolymer, [-0.46, 0.13, 0.14], [0.4, 0, 0.25]);
      addPart(group, new THREE.CapsuleGeometry(0.15, 0.34, 8, 14), mattePolymer, [0.46, 0.13, 0.14], [0.4, 0, -0.25]);
      // D-pad on left
      addPart(group, new THREE.BoxGeometry(0.2, 0.05, 0.06), brushedAlum, [-0.28, 0.24, -0.02]);
      addPart(group, new THREE.BoxGeometry(0.06, 0.05, 0.2), brushedAlum, [-0.28, 0.24, -0.02]);
      // 4 coloured action buttons on right
      addPart(group, new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12), makeLed(0x10b981), [0.28, 0.24, 0.06]);
      addPart(group, new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12), makeLed(0xf43f5e), [0.36, 0.24, -0.02]);
      addPart(group, new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12), makeLed(0x38bdf8), [0.2, 0.24, -0.02]);
      addPart(group, new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12), makeLed(0xf59e0b), [0.28, 0.24, -0.1]);
      // Home LED bar
      addPart(group, new THREE.BoxGeometry(0.24, 0.03, 0.05), makeLed(0x38bdf8), [0, 0.23, -0.16]);
      break;
    }
  }

  // Subtle holographic anchor disc & heroic scale so every 3D hardware piece commands its docking pad
  const holoRingMat = createMat({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.4,
    transparent: true,
    opacity: 0.65,
  });
  addPart(group, new THREE.TorusGeometry(0.68, 0.018, 8, 36), holoRingMat, [0, 0.016, 0], [Math.PI / 2, 0, 0], false);
  group.scale.setScalar(1.12);

  return { group, screenMaterial, ledMaterials, spinner, statusMaterials };
}
