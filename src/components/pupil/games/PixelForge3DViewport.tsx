import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type ForgeTokenColor = 'cobalt' | 'emerald' | 'marigold' | 'vermilion';
export type ForgeFacingDir = 'up' | 'down' | 'left' | 'right';
export type ForgeCameraMode = 'chase' | 'tactical';

export interface ForgeToken3D {
  id: number;
  x: number;
  y: number;
  color: ForgeTokenColor;
  num: number;
}

export interface ForgeDrone3D {
  id: number;
  x: number;
  y: number;
}

export interface ForgeBurstEvent {
  nonce: number;
  x: number;
  y: number;
  tone: 'emerald' | 'rose' | 'amber';
}

interface PixelForge3DViewportProps {
  gridSize: number;
  rover: { x: number; y: number };
  roverDir: ForgeFacingDir;
  tokens: ForgeToken3D[];
  drones: ForgeDrone3D[];
  cameraMode: ForgeCameraMode;
  hitFlash: boolean;
  burstEvent: ForgeBurstEvent | null;
  onTileTap: (x: number, y: number) => void;
  fallback2D: React.ReactNode;
}

const TILE_STEP = 1.24;

const TOKEN_HEX: Record<
  ForgeTokenColor,
  { main: string; glow: string; dark: string; tag: string }
> = {
  cobalt: { main: '#3B82F6', glow: '#60A5FA', dark: '#172554', tag: 'BLU' },
  emerald: { main: '#10B981', glow: '#34D399', dark: '#064E3B', tag: 'GRN' },
  marigold: { main: '#F59E0B', glow: '#FCD34D', dark: '#78350F', tag: 'YEL' },
  vermilion: { main: '#F43F5E', glow: '#FB7185', dark: '#881337', tag: 'RED' },
};

function gridToWorld(gx: number, gy: number, gridSize: number): { wx: number; wz: number } {
  const half = (gridSize - 1) / 2;
  return {
    wx: (gx - half) * TILE_STEP,
    wz: (gy - half) * TILE_STEP,
  };
}

function dirToYaw(dir: ForgeFacingDir): number {
  switch (dir) {
    case 'up':
      return Math.PI;
    case 'down':
      return 0;
    case 'left':
      return -Math.PI / 2;
    case 'right':
      return Math.PI / 2;
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    const isSw = /swiftshader|llvmpipe|software|mesa offscreen|angle \(.*swiftshader/i.test(
      rendererStr
    );
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return isSw;
  } catch {
    return true;
  }
}

function createTileTexture(
  x: number,
  y: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const isLight = (x + y) % 2 === 0;
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  if (isLight) {
    grad.addColorStop(0, '#1B2844');
    grad.addColorStop(1, '#121C32');
  } else {
    grad.addColorStop(0, '#142038');
    grad.addColorStop(1, '#0E172A');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Brushed metallic micro-grid & etched circuit lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(26, 26);
  ctx.lineTo(84, 26);
  ctx.lineTo(106, 48);
  ctx.moveTo(230, 230);
  ctx.lineTo(172, 230);
  ctx.lineTo(150, 208);
  ctx.stroke();

  // Corner titanium rivets
  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
  for (const [rx, ry] of [
    [22, 22],
    [234, 22],
    [22, 234],
    [234, 234],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp coordinate stamp in bottom-left for IF (x, y) rule clarity
  ctx.fillStyle = 'rgba(186, 230, 253, 0.62)';
  ctx.font = '700 32px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${x},${y}`, 24, 234);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createTokenFaceTexture(
  color: ForgeTokenColor,
  num: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const palette = TOKEN_HEX[color];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 96, 18, 128, 128, 160);
  grad.addColorStop(0, palette.glow);
  grad.addColorStop(0.55, palette.main);
  grad.addColorStop(1, palette.dark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Inner metallic bezel frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);

  // Subtle corner tech ticks
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(28, 28, 200, 32);

  // Top color tag for colorblind accessibility
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(palette.tag, 128, 45);

  // Bold high-contrast numeral
  ctx.shadowColor = 'rgba(2, 6, 23, 0.85)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 128px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(num), 128, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Builds a composite 14-part PBR 3D Cyber Rover (`THREE.Group`) with spinning wheels,
 * metallic clearcoat chassis, cockpit visor, LED headlights + ground beam cones,
 * plasma rear thruster, and telemetry radar dish.
 */
function buildCyberRover3D(): {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  wheels: THREE.Mesh[];
  radar: THREE.Group;
  thruster: THREE.Mesh;
  chassisMat: THREE.MeshPhysicalMaterial;
} {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const chassisMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1D4ED8'),
    metalness: 0.76,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#CBD5E1'),
    metalness: 0.88,
    roughness: 0.25,
  });

  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0F172A'),
    metalness: 0.7,
    roughness: 0.42,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1E293B'),
    metalness: 0.08,
    roughness: 0.88,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#38BDF8'),
    emissive: new THREE.Color('#0284C7'),
    emissiveIntensity: 0.55,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  const glowCyanMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7DD3FC'),
    emissive: new THREE.Color('#38BDF8'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // 1. Lower armored undercarriage
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.86), darkAlloyMat);
  basePlate.position.y = 0.22;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  bodyTilt.add(basePlate);

  // 2. Sculpted main metallic hull
  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.76), chassisMat);
  upperHull.position.set(0, 0.36, -0.02);
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  bodyTilt.add(upperHull);

  // 3. Tapered front nose bumper (+Z is forward)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.22), trimMat);
  nose.position.set(0, 0.27, 0.42);
  nose.rotation.x = 0.22;
  nose.castShadow = true;
  bodyTilt.add(nose);

  // 4. Cockpit canopy dome & visor
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.17, 0.42), visorMat);
  canopy.position.set(0, 0.52, 0.04);
  canopy.castShadow = true;
  bodyTilt.add(canopy);

  // 5. Roof titanium roll-bar
  const rollBar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.1), trimMat);
  rollBar.position.set(0, 0.62, -0.14);
  bodyTilt.add(rollBar);

  // 6. Spinning telemetry radar unit
  const radar = new THREE.Group();
  radar.position.set(0, 0.68, -0.14);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.14, 12), trimMat);
  radar.add(mast);
  const dish = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.05), glowCyanMat);
  dish.position.y = 0.08;
  radar.add(dish);
  bodyTilt.add(radar);

  // 7. Twin front LED headlights + soft forward volumetric cones
  const headlampMat = new THREE.MeshStandardMaterial({
    color: '#FEF9C3',
    emissive: '#FDE047',
    emissiveIntensity: 3.0,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#BAE6FD',
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
  });
  for (const sx of [-0.18, 0.18]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), headlampMat);
    lamp.position.set(sx, 0.31, 0.49);
    bodyTilt.add(lamp);

    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.95, 16, 1, true), beamMat);
    beam.position.set(sx, 0.22, 0.94);
    beam.rotation.x = -Math.PI / 2 - 0.12;
    bodyTilt.add(beam);
  }

  // 8. Rear plasma thruster core
  const thruster = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.14, 16),
    new THREE.MeshStandardMaterial({
      color: '#34D399',
      emissive: '#10B981',
      emissiveIntensity: 2.6,
    })
  );
  thruster.rotation.x = Math.PI / 2;
  thruster.position.set(0, 0.32, -0.45);
  bodyTilt.add(thruster);

  // 9. Four articulated rugged wheels with glowing cobalt rim hubs
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.13, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.145, 12);
  hubGeo.rotateZ(Math.PI / 2);

  for (const [wx, wz] of [
    [-0.38, 0.27],
    [0.38, 0.27],
    [-0.38, -0.27],
    [0.38, -0.27],
  ]) {
    const wheel = new THREE.Mesh(wheelGeo, rubberMat);
    wheel.position.set(wx, 0.18, wz);
    wheel.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, glowCyanMat);
    wheel.add(hub);
    bodyTilt.add(wheel);
    wheels.push(wheel);
  }

  // Local headlight bounce illumination
  const localLight = new THREE.PointLight('#7DD3FC', 2.4, 4.6, 1.6);
  localLight.position.set(0, 0.65, 0.55);
  bodyTilt.add(localLight);

  return { root, bodyTilt, wheels, radar, thruster, chassisMat };
}

/**
 * Builds a composite 10-part PBR 3D Glitch Drone (`THREE.Group`) with armored crimson core,
 * pulsing amber eye, 4 angled arms, spinning translucent rotor discs, and downward scan cone.
 */
function buildGlitchDrone3D(): {
  root: THREE.Group;
  rotors: THREE.Mesh[];
  eye: THREE.Mesh;
} {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#991B1B'),
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.85,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1E293B'),
    metalness: 0.82,
    roughness: 0.35,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#FDE047',
    emissive: '#F59E0B',
    emissiveIntensity: 2.8,
  });

  const rotorMat = new THREE.MeshBasicMaterial({
    color: '#FB7185',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });

  // Central armored octahedral body
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), armorMat);
  core.position.y = 0.74;
  core.castShadow = true;
  root.add(core);

  // Equatorial guard ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 10, 24), frameMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.74;
  root.add(ring);

  // Pulsing optical scanner eye
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), eyeMat);
  eye.position.set(0, 0.74, 0.23);
  root.add(eye);

  // 4 rotor arms + spinning blades
  const rotors: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const ax = Math.cos(angle) * 0.38;
    const az = Math.sin(angle) * 0.38;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.055), frameMat);
    arm.position.set(ax * 0.58, 0.8, az * 0.58);
    arm.rotation.y = -angle;
    root.add(arm);

    const rotor = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.16, 16), rotorMat);
    rotor.rotation.x = -Math.PI / 2;
    rotor.position.set(ax, 0.85, az);
    root.add(rotor);
    rotors.push(rotor);
  }

  // Downward crimson scan beam
  const scanCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.44, 0.72, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#F43F5E',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  scanCone.position.y = 0.36;
  root.add(scanCone);

  return { root, rotors, eye };
}

/**
 * Builds a floating holographic 3D Data Token cube with crisp numbered faces on all sides
 * and a glowing ground pedestal ring.
 */
function buildToken3D(
  token: ForgeToken3D,
  maxAnisotropy: number
): { root: THREE.Group; cube: THREE.Mesh; ring: THREE.Mesh; texture: THREE.CanvasTexture } {
  const root = new THREE.Group();
  const palette = TOKEN_HEX[token.color];
  const texture = createTokenFaceTexture(token.color, token.num, maxAnisotropy);

  const cubeMat = new THREE.MeshPhysicalMaterial({
    map: texture,
    emissive: new THREE.Color(palette.main),
    emissiveIntensity: 0.24,
    metalness: 0.22,
    roughness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), cubeMat);
  cube.position.y = 0.52;
  cube.castShadow = true;
  cube.receiveShadow = true;
  root.add(cube);

  // Glowing ground pedestal ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.44, 24),
    new THREE.MeshBasicMaterial({
      color: palette.glow,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  root.add(ring);

  return { root, cube, ring, texture };
}

interface ActiveParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export function PixelForge3DViewport({
  gridSize,
  rover,
  roverDir,
  tokens,
  drones,
  cameraMode,
  hitFlash,
  burstEvent,
  onTileTap,
  fallback2D,
}: PixelForge3DViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Latest props synced to animation loop via refs (avoids tearing down WebGL context)
  const roverRef = useRef(rover);
  const roverDirRef = useRef(roverDir);
  const tokensRef = useRef(tokens);
  const dronesRef = useRef(drones);
  const cameraModeRef = useRef(cameraMode);
  const hitFlashRef = useRef(hitFlash);
  const onTileTapRef = useRef(onTileTap);
  const burstQueueRef = useRef<ForgeBurstEvent | null>(null);
  const lastBurstNonceRef = useRef<number>(-1);

  roverRef.current = rover;
  roverDirRef.current = roverDir;
  tokensRef.current = tokens;
  dronesRef.current = drones;
  cameraModeRef.current = cameraMode;
  hitFlashRef.current = hitFlash;
  onTileTapRef.current = onTileTap;

  if (burstEvent && burstEvent.nonce !== lastBurstNonceRef.current) {
    lastBurstNonceRef.current = burstEvent.nonce;
    burstQueueRef.current = burstEvent;
  }

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSwGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSwGl,
        powerPreference: isSwGl ? 'default' : 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSwGl ? 1.25 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(360, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'pointer';
    container.replaceChildren(renderer.domElement);

    // Scene + Atmosphere + RoomEnvironment PBR reflections
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070D1D');
    scene.fog = new THREE.FogExp2('#070D1D', 0.028);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 100);
    camera.position.set(0, 8.6, 7.6);
    camera.lookAt(0, 0.1, 0.2);

    // 3-Point Studio Lighting Rig
    const hemi = new THREE.HemisphereLight('#93C5FD', '#0F172A', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF6E5', 2.45);
    keyLight.position.set(8.5, 13.5, 7.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -7.5;
    keyLight.shadow.camera.right = 7.5;
    keyLight.shadow.camera.top = 7.5;
    keyLight.shadow.camera.bottom = -7.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 1.15);
    rimLight.position.set(-9, 7, -8.5);
    scene.add(rimLight);

    // Infinite futuristic robotics hangar floor deck (grounds the arena so it never floats)
    const outerDeck = new THREE.Mesh(
      new THREE.PlaneGeometry(68, 68),
      new THREE.MeshStandardMaterial({
        color: '#081022',
        metalness: 0.55,
        roughness: 0.62,
      })
    );
    outerDeck.rotation.x = -Math.PI / 2;
    outerDeck.position.y = -0.42;
    outerDeck.receiveShadow = true;
    scene.add(outerDeck);

    // Subtle outer grid lines on hangar deck
    const outerGrid = new THREE.GridHelper(44, 28, '#1E3A8A', '#0F1D3A');
    outerGrid.position.y = -0.4;
    scene.add(outerGrid);

    // Raised titanium-trimmed forge platform
    const boardSpan = gridSize * TILE_STEP + 0.55;
    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(boardSpan, 0.44, boardSpan),
      new THREE.MeshStandardMaterial({
        color: '#16233E',
        metalness: 0.78,
        roughness: 0.3,
      })
    );
    platform.position.y = -0.24;
    platform.receiveShadow = true;
    platform.castShadow = true;
    scene.add(platform);

    // Neon cobalt perimeter rail + 4 corner tech pylons
    const railMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 1.65,
      roughness: 0.25,
    });
    const halfSpan = boardSpan / 2;
    for (const [rx, rz, rw, rd] of [
      [0, -halfSpan, boardSpan + 0.08, 0.08],
      [0, halfSpan, boardSpan + 0.08, 0.08],
      [-halfSpan, 0, 0.08, boardSpan + 0.08],
      [halfSpan, 0, 0.08, boardSpan + 0.08],
    ]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.08, rd), railMat);
      rail.position.set(rx, -0.02, rz);
      scene.add(rail);
    }

    const pylonMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.85,
      roughness: 0.26,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#34D399',
      emissive: '#10B981',
      emissiveIntensity: 2.0,
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.75, 8), pylonMat);
        pylon.position.set(sx * (halfSpan + 0.12), 0.14, sz * (halfSpan + 0.12));
        pylon.castShadow = true;
        scene.add(pylon);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), beaconMat);
        cap.position.set(sx * (halfSpan + 0.12), 0.56, sz * (halfSpan + 0.12));
        scene.add(cap);
      }
    }

    // 6x6 Beveled Circuit Courtyard Tiles with Coordinate Textures & Raycast targets
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const tileMeshes: THREE.Mesh[] = [];
    const tileTextures: THREE.CanvasTexture[] = [];
    const tileGeo = new THREE.BoxGeometry(TILE_STEP - 0.08, 0.08, TILE_STEP - 0.08);

    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const tex = createTileTexture(x, y, maxAniso);
        tileTextures.push(tex);
        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          metalness: 0.32,
          roughness: 0.45,
        });
        const tile = new THREE.Mesh(tileGeo, mat);
        const { wx, wz } = gridToWorld(x, y, gridSize);
        tile.position.set(wx, -0.02, wz);
        tile.receiveShadow = true;
        tile.userData = { gx: x, gy: y };
        scene.add(tile);
        tileMeshes.push(tile);
      }
    }

    // Active Rover Under-Glow Ring
    const roverPulseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.54, 28),
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    roverPulseRing.rotation.x = -Math.PI / 2;
    roverPulseRing.position.y = 0.03;
    scene.add(roverPulseRing);

    // Build Cyber Rover 3D
    const roverRig = buildCyberRover3D();
    const startPos = gridToWorld(roverRef.current.x, roverRef.current.y, gridSize);
    roverRig.root.position.set(startPos.wx, 0.02, startPos.wz);
    roverRig.root.rotation.y = dirToYaw(roverDirRef.current);
    scene.add(roverRig.root);

    // Dynamic Maps for 3D Data Tokens and 3D Glitch Drones
    const tokenMap = new Map<
      number,
      { root: THREE.Group; cube: THREE.Mesh; ring: THREE.Mesh; texture: THREE.CanvasTexture }
    >();
    const droneMap = new Map<
      number,
      { root: THREE.Group; rotors: THREE.Mesh[]; eye: THREE.Mesh }
    >();

    // Particle burst system
    const particles: ActiveParticle[] = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.09, 0);

    const spawnBurst = (evt: ForgeBurstEvent) => {
      const { wx, wz } = gridToWorld(evt.x, evt.y, gridSize);
      const col =
        evt.tone === 'rose' ? '#FB7185' : evt.tone === 'amber' ? '#FBBF24' : '#34D399';
      for (let i = 0; i < 16; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 2.2,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(sparkGeo, mat);
        mesh.position.set(wx, 0.45, wz);
        scene.add(mesh);
        const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.4;
        const speed = 1.6 + Math.random() * 2.4;
        particles.push({
          mesh,
          vx: Math.cos(angle) * speed,
          vy: 2.1 + Math.random() * 2.4,
          vz: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.25,
        });
      }
    };

    // Raycaster for direct 3D tile click/tap steering
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const handlePointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(tileMeshes, false);
      if (hits.length > 0) {
        const { gx, gy } = hits[0].object.userData as { gx: number; gy: number };
        onTileTapRef.current(gx, gy);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    // WebGL context loss guard
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // ResizeObserver for seamless full-viewport responsiveness
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Frame loop with software WebGL pacing, visibility pause & reduced-motion support
    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    let disposed = false;
    let pausedByHidden = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let shakeIntensity = 0;

    const scheduleNext = (fn: () => void) => {
      if (disposed || pausedByHidden) return;
      if (isSwGl) {
        timerId = window.setTimeout(fn, 32);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const disposeGroup = (grp: THREE.Object3D) => {
      grp.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
    };

    const renderFrame = () => {
      if (disposed || pausedByHidden) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!reducedMotion) elapsed += dt;

      // 1. Sync & smoothly damp Cyber Rover position + heading + wheel spin
      const targetRover = gridToWorld(roverRef.current.x, roverRef.current.y, gridSize);
      const prevX = roverRig.root.position.x;
      const prevZ = roverRig.root.position.z;
      roverRig.root.position.x = THREE.MathUtils.damp(prevX, targetRover.wx, 12, dt);
      roverRig.root.position.z = THREE.MathUtils.damp(prevZ, targetRover.wz, 12, dt);
      const movedDist = Math.hypot(
        roverRig.root.position.x - prevX,
        roverRig.root.position.z - prevZ
      );

      // Shortest-angle yaw damping
      const targetYaw = dirToYaw(roverDirRef.current);
      let deltaYaw = targetYaw - roverRig.root.rotation.y;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      roverRig.root.rotation.y += deltaYaw * Math.min(1, dt * 14);

      // Spin wheels proportionally to travel + idle hover bounce + radar rotation
      const wheelSpin = movedDist * 4.8 + (reducedMotion ? 0 : dt * 0.45);
      for (const w of roverRig.wheels) w.rotation.x += wheelSpin;
      roverRig.bodyTilt.position.y = reducedMotion ? 0 : Math.sin(elapsed * 5.2) * 0.014;
      roverRig.bodyTilt.rotation.x = reducedMotion
        ? 0
        : THREE.MathUtils.clamp(-movedDist * 1.4, -0.14, 0.14);
      if (!reducedMotion) roverRig.radar.rotation.y += dt * 2.4;
      const thrusterPulse = reducedMotion ? 1 : 0.85 + Math.sin(elapsed * 14) * 0.18;
      roverRig.thruster.scale.set(thrusterPulse, 1, thrusterPulse);

      // Hit flash visual on chassis
      roverRig.chassisMat.emissive.set(hitFlashRef.current ? '#DC2626' : '#000000');
      roverRig.chassisMat.emissiveIntensity = hitFlashRef.current ? 1.1 : 0;

      // Ground pulse ring follows rover
      roverPulseRing.position.x = roverRig.root.position.x;
      roverPulseRing.position.z = roverRig.root.position.z;
      const ringScale = reducedMotion ? 1 : 0.96 + Math.sin(elapsed * 4.5) * 0.08;
      roverPulseRing.scale.set(ringScale, ringScale, 1);

      // 2. Sync 3D Data Tokens
      const activeTokens = tokensRef.current;
      const liveTokenIds = new Set(activeTokens.map((t) => t.id));
      for (const [id, entry] of tokenMap.entries()) {
        if (!liveTokenIds.has(id)) {
          scene.remove(entry.root);
          entry.texture.dispose();
          disposeGroup(entry.root);
          tokenMap.delete(id);
        }
      }
      for (const t of activeTokens) {
        let entry = tokenMap.get(t.id);
        if (!entry) {
          entry = buildToken3D(t, maxAniso);
          const pos = gridToWorld(t.x, t.y, gridSize);
          entry.root.position.set(pos.wx, 0, pos.wz);
          scene.add(entry.root);
          tokenMap.set(t.id, entry);
        }
        if (!reducedMotion) {
          entry.cube.rotation.y = elapsed * 1.15 + t.id * 0.7;
          entry.cube.position.y = 0.52 + Math.sin(elapsed * 3.1 + t.id) * 0.075;
          const rPulse = 0.94 + Math.sin(elapsed * 3.6 + t.id) * 0.08;
          entry.ring.scale.set(rPulse, rPulse, 1);
        }
      }

      // 3. Sync 3D Glitch Drones
      const activeDrones = dronesRef.current;
      const liveDroneIds = new Set(activeDrones.map((d) => d.id));
      for (const [id, entry] of droneMap.entries()) {
        if (!liveDroneIds.has(id)) {
          scene.remove(entry.root);
          disposeGroup(entry.root);
          droneMap.delete(id);
        }
      }
      for (const d of activeDrones) {
        let entry = droneMap.get(d.id);
        const pos = gridToWorld(d.x, d.y, gridSize);
        if (!entry) {
          entry = buildGlitchDrone3D();
          entry.root.position.set(pos.wx, 0, pos.wz);
          scene.add(entry.root);
          droneMap.set(d.id, entry);
        } else {
          entry.root.position.x = THREE.MathUtils.damp(entry.root.position.x, pos.wx, 7.5, dt);
          entry.root.position.z = THREE.MathUtils.damp(entry.root.position.z, pos.wz, 7.5, dt);
        }
        if (!reducedMotion) {
          entry.root.position.y = Math.sin(elapsed * 4.4 + d.id * 1.5) * 0.08;
          entry.root.rotation.y = Math.sin(elapsed * 1.8 + d.id) * 0.35;
          for (const r of entry.rotors) r.rotation.z += dt * 18;
        }
      }

      // 4. Consume burst VFX events + animate sparks
      if (burstQueueRef.current) {
        const evt = burstQueueRef.current;
        burstQueueRef.current = null;
        if (!reducedMotion) {
          spawnBurst(evt);
          if (evt.tone === 'rose') shakeIntensity = 0.28;
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          particles.splice(i, 1);
          continue;
        }
        p.vy -= 6.5 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.y += dt * 6;
        const tNorm = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(tNorm);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = tNorm;
      }

      // 5. Smooth studio camera (3D Chase vs Overhead Tactical) + recoil shake
      const isTactical = cameraModeRef.current === 'tactical';
      const camTargetX = isTactical ? 0 : roverRig.root.position.x * 0.22;
      const camTargetY = isTactical ? 10.2 : 7.3;
      const camTargetZ = isTactical ? 2.8 : 6.9 + roverRig.root.position.z * 0.14;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetX, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetY, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetZ, 5.5, dt);

      if (!reducedMotion && shakeIntensity > 0.005) {
        camera.position.x += (Math.random() - 0.5) * shakeIntensity;
        camera.position.y += (Math.random() - 0.5) * shakeIntensity;
        shakeIntensity = THREE.MathUtils.damp(shakeIntensity, 0, 10, dt);
      }

      camera.lookAt(
        isTactical ? 0 : roverRig.root.position.x * 0.14,
        0.15,
        isTactical ? 0 : roverRig.root.position.z * 0.14 + 0.15
      );

      renderer.render(scene, camera);
      scheduleNext(renderFrame);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        pausedByHidden = true;
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timerId);
      } else if (pausedByHidden && !disposed) {
        pausedByHidden = false;
        lastTime = performance.now();
        scheduleNext(renderFrame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    scheduleNext(renderFrame);

    return () => {
      disposed = true;
      pausedByHidden = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      for (const entry of tokenMap.values()) {
        entry.texture.dispose();
        disposeGroup(entry.root);
      }
      for (const entry of droneMap.values()) {
        disposeGroup(entry.root);
      }
      for (const p of particles) {
        (p.mesh.material as THREE.Material).dispose();
      }
      sparkGeo.dispose();
      tileGeo.dispose();
      for (const tex of tileTextures) tex.dispose();
      disposeGroup(scene);
      envTex.dispose();
      renderer.dispose();
    };
  }, [gridSize]);

  if (webglFailed) {
    return <>{fallback2D}</>;
  }

  return (
    <div
      ref={mountRef}
      aria-label="Pixel Forge Racer 3D Arena — click or tap any tile to drive"
      className="h-full w-full select-none overflow-hidden rounded-2xl bg-arcade-stage"
    />
  );
}
