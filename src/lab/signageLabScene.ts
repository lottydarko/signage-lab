import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AD_BILLBOARD_FILES } from '../sim/adAssets';
import {
  BILLBOARD_SITES,
  BUS_STOPS,
  METRO_STATIONS,
  POSTER_PILLARS,
} from '../sim/mapData';
import { buildMetroPosterWallRun } from '../sim/metroSystem';
import {
  buildBusShelterMesh,
  buildPosterPillarMesh,
  registerTrackedAdMaterial,
  setAdSignsNightFactor,
} from '../sim/trafficSystem';

export type CameraPresetId = 'overview' | 'shelter' | 'metro' | 'billboard_pillar';
export type TimePresetId = 'day' | 'dusk' | 'night';

export interface LabSelection {
  stopIdx: number;
  stationIdx: number;
  pillarIdx: number;
  billboardIdx: number;
}

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPresetConfig[] = [
  {
    id: 'overview',
    label: 'Corner Overview',
    position: [2.8, 6.4, 18.8],
    target: [0.8, 2.3, -2.5],
  },
  {
    id: 'shelter',
    label: 'Shelter Front',
    position: [-1.4, 2.05, 8.1],
    target: [-4.2, 1.55, 0.45],
  },
  {
    id: 'metro',
    label: 'Metro Poster Wall',
    position: [-10.8, 2.35, -15.4],
    target: [2.8, 1.85, -20.2],
  },
  {
    id: 'billboard_pillar',
    label: 'Billboard + Pillar',
    position: [3.2, 2.65, 9.8],
    target: [8.4, 3.6, -1.6],
  },
];

const TIME_NIGHT_FACTORS: Record<TimePresetId, number> = {
  day: 0.0,
  dusk: 0.55,
  night: 1.0,
};

function createWetAsphaltTexture(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  ctx.fillStyle = '#1b2026';
  ctx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 22 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear lanes
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(10,14,18,0.18)');
  grad.addColorStop(0.32, 'rgba(38,44,52,0.10)');
  grad.addColorStop(0.5, 'rgba(12,15,20,0.22)');
  grad.addColorStop(0.7, 'rgba(38,44,52,0.10)');
  grad.addColorStop(1, 'rgba(10,14,18,0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 2);
  map.anisotropy = 4;

  // Roughness map with damp rain puddles
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#a8a8a8';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 22; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 28 + rand() * 72;
    const rg = rctx.createRadialGradient(px, py, 4, px, py, rad);
    rg.addColorStop(0, 'rgba(42,42,42,0.85)');
    rg.addColorStop(0.65, 'rgba(78,78,78,0.45)');
    rg.addColorStop(1, 'rgba(168,168,168,0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(px, py, rad, 0, Math.PI * 2);
    rctx.fill();
  }
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(8, 2);

  return { map, roughnessMap };
}

function createSidewalkTileTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#383f47';
  ctx.fillRect(0, 0, size, size);

  const step = 64;
  let seed = 8801;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const shade = 52 + Math.floor(rand() * 14);
      ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  ctx.strokeStyle = '#222830';
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 5);
  tex.anisotropy = 4;
  return tex;
}

const billboardMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
const billboardLoader = new THREE.TextureLoader();

function paintProceduralBillboard(file: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 426;
  const ctx = c.getContext('2d')!;

  const stem = file.replace(/\.[a-z0-9]+$/i, '');
  let hash = 5381;
  for (let i = 0; i < stem.length; i++) {
    hash = ((hash << 5) + hash + stem.charCodeAt(i)) >>> 0;
  }

  const palettes: Array<[string, string, string, string]> = [
    ['#0e1b2a', '#1d3954', '#f59e0b', '#f8fafc'],
    ['#1d131a', '#441a24', '#ef4444', '#f8fafc'],
    ['#0e201f', '#16413c', '#38bdf8', '#e2e8f0'],
    ['#1f1c14', '#40341a', '#eab308', '#f8fafc'],
    ['#141524', '#2a2b4f', '#38bdf8', '#f1f5f9'],
  ];
  const [bgA, bgB, accent, ink] = palettes[hash % palettes.length];

  const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, bgA);
  grad.addColorStop(1, bgB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Diagonal architectural stripe
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.moveTo(640, 0);
  ctx.lineTo(1024, 0);
  ctx.lineTo(1024, 426);
  ctx.lineTo(520, 426);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Frame rules
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, c.width - 36, c.height - 36);

  // Top tag
  ctx.fillStyle = accent;
  ctx.fillRect(46, 48, 224, 34);
  ctx.fillStyle = '#090d14';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText('КАЛУГА · 2059', 62, 65);

  // Main headline derived cleanly from asset filename
  const words = stem
    .replace(/^(bb\d+_|bus_side\d+_|poster\d+_)/i, '')
    .split('_')
    .filter((w) => w && !/^(wide|70s|photoreal|billboard)$/i.test(w))
    .slice(0, 3)
    .map((w) => w.toUpperCase());
  const title = words.join(' ') || 'КАЛУГА ТРАНЗИТ';

  ctx.fillStyle = ink;
  ctx.font = '700 72px "Oxanium", sans-serif';
  ctx.fillText(title, 46, 198, 620);

  ctx.fillStyle = 'rgba(226,232,240,0.82)';
  ctx.font = '500 24px "Manrope", sans-serif';
  ctx.fillText('ГОРОДСКОЙ ПРОСПЕКТ · СЕКТОР 01 — 04', 46, 268);

  // Right geometric emblem
  ctx.save();
  ctx.translate(835, 213);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`№${String((hash % 89) + 10)}`, 0, 6);
  ctx.restore();

  // Bottom bar
  ctx.fillStyle = 'rgba(8,12,18,0.58)';
  ctx.fillRect(46, 336, 560, 44);
  ctx.fillStyle = accent;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(file.toUpperCase(), 62, 358);

  return c;
}

function getBillboardMaterial(fileIdx: number): THREE.MeshStandardMaterial {
  const file = AD_BILLBOARD_FILES[((fileIdx % AD_BILLBOARD_FILES.length) + AD_BILLBOARD_FILES.length) % AD_BILLBOARD_FILES.length];
  const cached = billboardMaterialCache.get(file);
  if (cached) return cached;

  const url = `/assets/ads/billboards/${file}`;
  const tex = new THREE.Texture();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  billboardLoader.load(
    url,
    (loaded) => {
      tex.image = loaded.image;
      tex.needsUpdate = true;
    },
    undefined,
    () => {
      tex.image = paintProceduralBillboard(file);
      tex.needsUpdate = true;
    }
  );

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: tex,
    emissiveIntensity: 0.32,
    roughness: 0.52,
    metalness: 0.04,
  });
  registerTrackedAdMaterial(mat, 0.30, 1.05);
  billboardMaterialCache.set(file, mat);
  return mat;
}

function buildVerifiedBillboardStructure(billboardIdx: number): THREE.Group {
  const bb = BILLBOARD_SITES[billboardIdx % BILLBOARD_SITES.length];
  const bg = new THREE.Group();

  const steelTrussMat = new THREE.MeshStandardMaterial({
    color: '#20262e',
    roughness: 0.52,
    metalness: 0.72,
  });
  const basePlateMat = new THREE.MeshStandardMaterial({
    color: '#2d343d',
    roughness: 0.78,
    metalness: 0.25,
  });

  // Exact cityBuilder.ts dimension law: mastH = bb.height - 2.6, frame = (bb.width + 0.5) x 5.4 x 0.48, faces = bb.width x 5.0
  const mastH = Math.max(2.4, bb.height - 2.6);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.36, 10), basePlateMat);
  plinth.position.y = 0.18;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  bg.add(plinth);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.44, mastH, 10),
    steelTrussMat
  );
  mast.position.y = mastH * 0.5;
  mast.castShadow = true;
  mast.receiveShadow = true;
  bg.add(mast);

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(bb.width + 0.5, 5.4, 0.48),
    steelTrussMat
  );
  frame.position.y = bb.height;
  frame.castShadow = true;
  frame.receiveShadow = true;
  bg.add(frame);

  const frontMat = getBillboardMaterial(bb.variant);
  const backMat = getBillboardMaterial(bb.variant + 5);

  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(bb.width, 5.0), frontMat);
  frontFace.position.set(0, bb.height, 0.27);
  bg.add(frontFace);

  const backFace = new THREE.Mesh(new THREE.PlaneGeometry(bb.width, 5.0), backMat);
  backFace.rotation.y = Math.PI;
  backFace.position.set(0, bb.height, -0.27);
  bg.add(backFace);

  // Top gantry floodlight bar
  const lampBar = new THREE.Mesh(
    new THREE.BoxGeometry(bb.width * 0.82, 0.09, 0.16),
    steelTrussMat
  );
  lampBar.position.set(0, bb.height + 2.86, 0.78);
  bg.add(lampBar);
  for (const sx of [-bb.width * 0.32, 0, bb.width * 0.32]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.72), steelTrussMat);
    arm.position.set(sx, bb.height + 2.84, 0.44);
    bg.add(arm);
  }

  return bg;
}

function buildMetroPlatformCutaway(stationIdx: number): THREE.Group {
  const stGroup = new THREE.Group();
  const st = METRO_STATIONS[stationIdx % METRO_STATIONS.length];

  const marbleWallMat = new THREE.MeshStandardMaterial({
    color: '#232b34',
    roughness: 0.44,
    metalness: 0.18,
  });
  const wallTrimMat = new THREE.MeshStandardMaterial({
    color: '#171c23',
    roughness: 0.42,
    metalness: 0.68,
  });
  const platformDeckMat = new THREE.MeshStandardMaterial({
    color: '#343b43',
    roughness: 0.62,
    metalness: 0.12,
  });
  const safetyYellowMat = new THREE.MeshStandardMaterial({
    color: '#d9a427',
    roughness: 0.55,
    metalness: 0.08,
  });
  const columnMat = new THREE.MeshStandardMaterial({
    color: '#2c343f',
    roughness: 0.38,
    metalness: 0.62,
  });
  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: '#5a4332',
    roughness: 0.72,
    metalness: 0.06,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#1c222b',
    roughness: 0.55,
    metalness: 0.52,
  });
  const coveLightMat = new THREE.MeshStandardMaterial({
    color: '#fff3da',
    emissive: new THREE.Color('#ffdfa3'),
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  registerTrackedAdMaterial(coveLightMat, 0.45, 1.45);

  const glassWallMat = new THREE.MeshPhysicalMaterial({
    color: '#88b4cc',
    roughness: 0.14,
    metalness: 0.05,
    transmission: 0.45,
    transparent: true,
    opacity: 0.36,
  });

  // Platform deck: exact metroSystem.ts top height y = 0.36, rear wall at x = -8.23, platform length 48m along local Z
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 48.0), platformDeckMat);
  deck.position.set(-5.1, 0.18, 0);
  deck.receiveShadow = true;
  stGroup.add(deck);

  // Tactile yellow safety edge near track side (local x = -1.9)
  const safetyStrip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 48.0), safetyYellowMat);
  safetyStrip.position.set(-1.95, 0.365, 0);
  stGroup.add(safetyStrip);

  // Track ballast bed + twin steel rails on track side
  const trackBed = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.14, 48.0),
    new THREE.MeshStandardMaterial({ color: '#1b1e23', roughness: 0.92 })
  );
  trackBed.position.set(0.4, -0.05, 0);
  trackBed.receiveShadow = true;
  stGroup.add(trackBed);

  const railMat = new THREE.MeshStandardMaterial({
    color: '#737d87',
    roughness: 0.32,
    metalness: 0.88,
  });
  for (const rx of [-0.45, 1.05]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 48.0), railMat);
    rail.position.set(rx, 0.06, 0);
    stGroup.add(rail);
  }

  // Rear marble wall (exact metroSystem x = -8.23, facing +X platform side)
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.1, 48.0), marbleWallMat);
  rearWall.position.set(-8.37, 2.38, 0);
  rearWall.receiveShadow = true;
  rearWall.castShadow = true;
  stGroup.add(rearWall);

  // Horizontal brushed-steel dado trim + upper glass clerestory band
  const dadoTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 48.0), wallTrimMat);
  dadoTrim.position.set(-8.21, 3.22, 0);
  stGroup.add(dadoTrim);

  const clerestory = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 48.0), glassWallMat);
  clerestory.position.set(-8.25, 4.82, 0);
  stGroup.add(clerestory);

  // Station canopy roof (cutaway open on track side so camera sees inside clearly)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 48.0), canopyMat);
  roof.position.set(-5.0, 5.28, 0);
  roof.castShadow = true;
  stGroup.add(roof);

  // Overhead continuous warm cove light strip
  const cove = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 44.0), coveLightMat);
  cove.position.set(-6.8, 5.14, 0);
  stGroup.add(cove);

  // Exact metroSystem.ts fluted columns at z = ±20, ±12, ±4
  const colZList = [-20, -12, -4, 4, 12, 20];
  const colGeo = new THREE.CylinderGeometry(0.24, 0.28, 4.92, 12);
  for (const cz of colZList) {
    const col = new THREE.Mesh(colGeo, columnMat);
    col.position.set(-4.6, 2.82, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    stGroup.add(col);
  }

  // Exact metroSystem.ts waiting benches at z = ±12.5
  for (const bz of [-12.5, 12.5]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 3.2), benchWoodMat);
    seat.position.set(-7.1, 0.82, bz);
    seat.castShadow = true;
    stGroup.add(seat);
    for (const legOff of [-1.2, 1.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.1), wallTrimMat);
      leg.position.set(-7.1, 0.58, bz + legOff);
      stGroup.add(leg);
    }
  }

  // Station name fascia plate centered at z = 0 (clear of poster bays)
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 192;
  const sctx = signCanvas.getContext('2d')!;
  sctx.fillStyle = '#0d1520';
  sctx.fillRect(0, 0, 1024, 192);
  sctx.fillStyle = '#38bdf8';
  sctx.fillRect(0, 0, 1024, 10);
  sctx.fillRect(0, 182, 1024, 10);
  sctx.fillStyle = '#f8fafc';
  sctx.font = '700 54px "Oxanium", sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText(st.cyrillic.toUpperCase(), 512, 74);
  sctx.fillStyle = '#94a3b8';
  sctx.font = '500 28px "JetBrains Mono", monospace';
  sctx.fillText(`${st.code} · ${st.name.toUpperCase()}`, 512, 136);

  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: signTex,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  registerTrackedAdMaterial(signMat, 0.32, 1.05);

  const fasciaFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.12, 6.2), wallTrimMat);
  fasciaFrame.position.set(-8.16, 2.55, 0);
  stGroup.add(fasciaFrame);

  const fasciaFace = new THREE.Mesh(new THREE.PlaneGeometry(5.96, 0.96), signMat);
  fasciaFace.rotation.y = Math.PI / 2;
  fasciaFace.position.set(-8.07, 2.55, 0);
  stGroup.add(fasciaFace);

  // MOUNT PRODUCTION METRO POSTER WALL RUN DIRECTLY FROM src/sim/metroSystem.ts!
  const posterWallRun = buildMetroPosterWallRun(stationIdx, -1);
  stGroup.add(posterWallRun);

  return stGroup;
}

export interface SignageLabController {
  setCameraPreset: (id: CameraPresetId) => void;
  setTimePreset: (id: TimePresetId) => void;
  setSelection: (next: LabSelection) => void;
  dispose: () => void;
}

export function mountSignageLab(
  container: HTMLElement,
  initialSelection: LabSelection,
  initialTime: TimePresetId,
  initialPreset: CameraPresetId
): SignageLabController {
  // Detect software WebGL renderer to keep frame rate silky on headless/Chromebook GPUs
  const testCanvas = document.createElement('canvas');
  const testGl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
  let isSoftwareGl = false;
  if (testGl) {
    const dbg = testGl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(testGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(rendererStr);
  }

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
  renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;

  const skyColor = new THREE.Color('#7f94a8');
  scene.background = skyColor;
  const fog = new THREE.FogExp2('#7f94a8', 0.011);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(
    46,
    (container.clientWidth || 1280) / (container.clientHeight || 720),
    0.2,
    260
  );

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.488;
  controls.minDistance = 2.8;
  controls.maxDistance = 42;

  const startPreset = CAMERA_PRESETS.find((p) => p.id === initialPreset) ?? CAMERA_PRESETS[0];
  camera.position.set(...startPreset.position);
  controls.target.set(...startPreset.target);
  controls.update();

  // =========================================================================
  // LIGHTING RIG (Motivated Sun/Moon + Hemisphere + Streetlamp & Metro Pools)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#bfd4ea', '#272f38', 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff5e6', 1.85);
  sunLight.position.set(22, 30, 18);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 90;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 24;
    sunLight.shadow.camera.bottom = -24;
    sunLight.shadow.bias = -0.0005;
  }
  scene.add(sunLight);

  const nightStreetLights: THREE.PointLight[] = [];
  const streetLampPositions: Array<[number, number, number, string]> = [
    [-11.5, 5.8, 2.7, '#ffad4d'],
    [1.2, 5.8, 2.7, '#ffad4d'],
    [13.8, 5.8, 2.7, '#64b8ff'],
    [-4.2, 2.9, 1.4, '#d9efff'], // subtle shelter fill at night
    [3.8, 2.9, 1.8, '#e8f4ff'], // subtle pillar accent at night
    [-4.0, 4.1, -18.2, '#ffe0a3'], // metro platform warm wash
    [7.0, 4.1, -18.2, '#ffe0a3'], // metro platform warm wash
  ];
  for (const [lx, ly, lz, col] of streetLampPositions) {
    const pl = new THREE.PointLight(col, 0, 19, 1.7);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    nightStreetLights.push(pl);
  }

  // =========================================================================
  // STATIC STREET CORNER ENVIRONMENT
  // =========================================================================
  const envGroup = new THREE.Group();
  scene.add(envGroup);

  const { map: asphaltMap, roughnessMap: asphaltRough } = createWetAsphaltTexture();
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltMap,
    roughnessMap: asphaltRough,
    roughness: 0.72,
    metalness: 0.08,
  });

  // Ground apron
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ color: '#171c22', roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  envGroup.add(ground);

  // Avenue carriageway (z = 2.8 .. 14.8)
  const road = new THREE.Mesh(new THREE.BoxGeometry(72, 0.08, 12.0), asphaltMat);
  road.position.set(0, 0.0, 8.8);
  road.receiveShadow = true;
  envGroup.add(road);

  // Dashed lane markings & bus bay stripe
  const markingMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.75,
  });
  const yellowMarkingMat = new THREE.MeshStandardMaterial({
    color: '#d9a427',
    roughness: 0.68,
  });
  for (let x = -30; x <= 30; x += 6.0) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.015, 0.16), markingMat);
    dash.position.set(x, 0.045, 8.8);
    envGroup.add(dash);
  }
  const curbLine = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.015, 0.18), yellowMarkingMat);
  curbLine.position.set(-4.2, 0.045, 3.2);
  envGroup.add(curbLine);

  // Sidewalk plaza slab (z = -9.6 .. 2.8, y = 0.14)
  const sidewalkTex = createSidewalkTileTexture();
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.66,
    metalness: 0.08,
  });
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(64, 0.14, 12.4), sidewalkMat);
  plaza.position.set(0, 0.07, -3.4);
  plaza.receiveShadow = true;
  envGroup.add(plaza);

  // Granite curbstone lip
  const curbMat = new THREE.MeshStandardMaterial({ color: '#4d5661', roughness: 0.78 });
  const curb = new THREE.Mesh(new THREE.BoxGeometry(64, 0.17, 0.24), curbMat);
  curb.position.set(0, 0.085, 2.82);
  curb.receiveShadow = true;
  envGroup.add(curb);

  // Streetlamp poles along the curb
  const poleMat = new THREE.MeshStandardMaterial({
    color: '#222830',
    roughness: 0.45,
    metalness: 0.78,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fff4dd',
    emissive: new THREE.Color('#ffbd63'),
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  registerTrackedAdMaterial(lampBulbMat, 0.2, 2.1);

  for (const px of [-11.5, 1.2, 13.8]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 6.2, 10), poleMat);
    pole.position.set(px, 3.24, 2.35);
    pole.castShadow = true;
    envGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.35), poleMat);
    arm.position.set(px, 6.24, 2.95);
    envGroup.add(arm);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.56), poleMat);
    head.position.set(px, 6.18, 3.56);
    envGroup.add(head);

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.42), lampBulbMat);
    bulb.position.set(px, 6.11, 3.56);
    envGroup.add(bulb);
  }

  // Brutalist Kaluga concrete facade silhouette on far west edge for architectural framing
  const facadeMat = new THREE.MeshStandardMaterial({ color: '#2b323b', roughness: 0.85 });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: '#6b7e91',
    emissive: new THREE.Color('#ffd391'),
    emissiveIntensity: 0.12,
    roughness: 0.25,
  });
  registerTrackedAdMaterial(winGlowMat, 0.05, 0.72);

  const westBlock = new THREE.Mesh(new THREE.BoxGeometry(10, 14.5, 11), facadeMat);
  westBlock.position.set(-22.5, 7.25, -4.0);
  westBlock.castShadow = true;
  westBlock.receiveShadow = true;
  envGroup.add(westBlock);

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.45), winGlowMat);
      win.rotation.y = Math.PI / 2;
      win.position.set(-17.46, 3.2 + row * 2.8, -7.2 + col * 3.1);
      envGroup.add(win);
    }
  }

  // =========================================================================
  // DYNAMIC SIGNAGE SLOTS (Production Builders Swapped Live by Selection)
  // =========================================================================
  const shelterMount = new THREE.Group();
  shelterMount.position.set(-4.2, 0.14, 0.65);
  scene.add(shelterMount);

  const pillarMount = new THREE.Group();
  pillarMount.position.set(3.8, 0.14, 1.15);
  pillarMount.rotation.y = -0.28;
  scene.add(pillarMount);

  const billboardMount = new THREE.Group();
  billboardMount.position.set(12.2, 0.0, -3.6);
  billboardMount.rotation.y = -0.36;
  scene.add(billboardMount);

  // Metro station cutaway directly north of the plaza, rotated so rear wall sits at z = -20.6 facing +Z
  const metroMount = new THREE.Group();
  metroMount.position.set(0.0, 0.14, -12.4);
  metroMount.rotation.y = -Math.PI / 2;
  scene.add(metroMount);

  let currentSelection: LabSelection = { ...initialSelection };

  const rebuildStructures = (sel: LabSelection) => {
    shelterMount.clear();
    const stop = BUS_STOPS[sel.stopIdx % BUS_STOPS.length];
    const shelter = buildBusShelterMesh(stop, sel.stopIdx, true);
    shelterMount.add(shelter.group);

    pillarMount.clear();
    const pillar = buildPosterPillarMesh(sel.pillarIdx * 3 + 2);
    pillarMount.add(pillar.group);

    billboardMount.clear();
    const billboard = buildVerifiedBillboardStructure(sel.billboardIdx);
    billboardMount.add(billboard);

    metroMount.clear();
    const metroCutaway = buildMetroPlatformCutaway(sel.stationIdx);
    metroMount.add(metroCutaway);
  };

  // =========================================================================
  // LIGHTING / TIME-OF-DAY STATE
  // =========================================================================
  let targetNightFactor = TIME_NIGHT_FACTORS[initialTime];
  let currentNightFactor = targetNightFactor;

  const daySky = new THREE.Color('#8ea5b8');
  const duskSky = new THREE.Color('#1c2638');
  const nightSky = new THREE.Color('#080d15');
  const daySun = new THREE.Color('#fff4e4');
  const duskSun = new THREE.Color('#ff9d5c');
  const nightSun = new THREE.Color('#6b8db8');
  const dayHemiSky = new THREE.Color('#c8ddf0');
  const nightHemiSky = new THREE.Color('#1d2e47');
  const tmpColor = new THREE.Color();

  const applyLighting = (nf: number) => {
    setAdSignsNightFactor(nf);

    if (nf <= 0.55) {
      const t = nf / 0.55;
      tmpColor.copy(daySky).lerp(duskSky, t);
      sunLight.color.copy(daySun).lerp(duskSun, t);
      sunLight.position.set(22 - t * 6, 30 - t * 20, 18 - t * 8);
    } else {
      const t = (nf - 0.55) / 0.45;
      tmpColor.copy(duskSky).lerp(nightSky, t);
      sunLight.color.copy(duskSun).lerp(nightSun, t);
      sunLight.position.set(16 - t * 28, 10 + t * 14, 10 + t * 10);
    }

    skyColor.copy(tmpColor);
    fog.color.copy(tmpColor);
    fog.density = 0.0085 + nf * 0.008;

    hemiLight.color.copy(dayHemiSky).lerp(nightHemiSky, nf);
    hemiLight.intensity = 0.92 - nf * 0.62;
    sunLight.intensity = 1.95 - nf * 1.62;
    scene.environmentIntensity = 0.52 - nf * 0.34;
    renderer.toneMappingExposure = 1.02 + nf * 0.14;

    const lampPow = Math.max(0, (nf - 0.15) / 0.85);
    for (let i = 0; i < nightStreetLights.length; i++) {
      const base = i < 3 ? 11.5 : i < 5 ? 3.8 : 6.4;
      nightStreetLights[i].intensity = base * lampPow;
    }
  };

  rebuildStructures(currentSelection);
  applyLighting(currentNightFactor);

  // =========================================================================
  // SMOOTH CAMERA PRESET TRANSITIONS & COALESCED RENDER LOOP
  // =========================================================================
  let cameraFlightActive = false;
  const targetCamPos = new THREE.Vector3(...startPreset.position);
  const targetOrbitCenter = new THREE.Vector3(...startPreset.target);

  let rafId: number | null = null;
  let lastTime = performance.now();
  let disposed = false;

  const stopFlight = () => {
    cameraFlightActive = false;
  };
  controls.addEventListener('start', stopFlight);

  const scheduleRender = () => {
    if (disposed || rafId !== null) return;
    rafId = requestAnimationFrame(tick);
  };

  controls.addEventListener('change', scheduleRender);

  const tick = (now: number) => {
    rafId = null;
    if (disposed) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    let needsMore = false;

    if (cameraFlightActive) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 6.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 6.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 6.5, dt);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, targetOrbitCenter.x, 6.5, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, targetOrbitCenter.y, 6.5, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, targetOrbitCenter.z, 6.5, dt);

      if (
        camera.position.distanceToSquared(targetCamPos) < 0.0008 &&
        controls.target.distanceToSquared(targetOrbitCenter) < 0.0008
      ) {
        camera.position.copy(targetCamPos);
        controls.target.copy(targetOrbitCenter);
        cameraFlightActive = false;
      } else {
        needsMore = true;
      }
    }

    if (Math.abs(currentNightFactor - targetNightFactor) > 0.002) {
      currentNightFactor = THREE.MathUtils.damp(currentNightFactor, targetNightFactor, 5.5, dt);
      if (Math.abs(currentNightFactor - targetNightFactor) <= 0.002) {
        currentNightFactor = targetNightFactor;
      } else {
        needsMore = true;
      }
      applyLighting(currentNightFactor);
    }

    const dampingChanged = controls.update();
    if (dampingChanged) needsMore = true;

    renderer.render(scene, camera);

    if (needsMore) {
      scheduleRender();
    }
  };

  // Trigger a couple of initial frames so async procedural/webp texture fallbacks settle visibly
  scheduleRender();
  const settleTimer = window.setTimeout(() => scheduleRender(), 260);
  const settleTimer2 = window.setTimeout(() => scheduleRender(), 700);

  const onResize = () => {
    if (disposed) return;
    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    scheduleRender();
  };
  window.addEventListener('resize', onResize);

  return {
    setCameraPreset(id: CameraPresetId) {
      const p = CAMERA_PRESETS.find((x) => x.id === id);
      if (!p) return;
      targetCamPos.set(...p.position);
      targetOrbitCenter.set(...p.target);
      cameraFlightActive = true;
      scheduleRender();
    },
    setTimePreset(id: TimePresetId) {
      targetNightFactor = TIME_NIGHT_FACTORS[id];
      scheduleRender();
    },
    setSelection(next: LabSelection) {
      currentSelection = { ...next };
      rebuildStructures(currentSelection);
      applyLighting(currentNightFactor);
      scheduleRender();
      window.setTimeout(() => scheduleRender(), 220);
    },
    dispose() {
      disposed = true;
      window.clearTimeout(settleTimer);
      window.clearTimeout(settleTimer2);
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', stopFlight);
      controls.removeEventListener('change', scheduleRender);
      controls.dispose();
      pmrem.dispose();
      envTex.dispose();
      asphaltMap.dispose();
      asphaltRough.dispose();
      sidewalkTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
