import * as THREE from 'three/webgpu';
import {
  uniform,
  texture,
  uv,
  vec2,
  vec3,
  vec4,
  float,
  dot,
  mix,
  clamp,
  max,
  smoothstep,
  pow,
  normalWorld,
  positionWorld,
  materialMetalness,
  materialRoughness,
} from 'three/tsl';
import { patchWeather, loadingManager, canvasTex, weatherUniforms, tslFbm } from './materials';
import { createGLTFLoader } from './assetLoader';
import { probeMaterials } from './atmosphere';
import { sliceCarTemplate, buildCarCockpit, type SlicedCarTemplate, type CarCockpit, type CabinMetrics } from './carInterior';
import META from './data/carMeta.json';

// Porto Vero's cars. Bodies are CC0 models from Grab3D (see ASSETS.md), renamed to invented,
// brand-free 1950s makes, repainted at runtime through a paint mask, and sliced into real hinged
// doors, openable trunks, and detailed 1950s first-person cockpits.
// Forward is +z, ground at y = 0 in model space, driver sits on the +x (left) side.

export type CarType =
  | 'regent' | 'hauler' | 'spyder' | 'homestead' | 'belle' | 'pippa' | 'stalwart' | 'grandeur'
  | 'ondine' | 'seabreeze' | 'routevan' | 'strongbox' | 'piccola' | 'taxi' | 'patrol';

export const PAINTS = [
  { name: 'Mercury Cherry', hex: 0xa61d1a }, { name: 'Bel Air Seafoam', hex: 0x3b8a78 }, { name: 'Harbor Sky', hex: 0x2272b2 }, { name: 'Candy Copper', hex: 0xb53c16 },
  { name: 'Midnight', hex: 0x121418 }, { name: 'Coral Rose', hex: 0x9e4b52 }, { name: 'Navy', hex: 0x1a2844 }, { name: 'Forest', hex: 0x223b2c },
  { name: 'Warm Cream', hex: 0xc8bc9e }, { name: 'Gunmetal', hex: 0x525a62 }, { name: 'Oxblood', hex: 0x541116 }, { name: 'Slate Blue', hex: 0x3f5e7a },
  { name: 'Terracotta', hex: 0x94402c }, { name: 'Pearl Ivory', hex: 0xcbc4b2 }, { name: 'Charcoal', hex: 0x24262b }, { name: 'Olive Slate', hex: 0x3d4f48 },
];
export const SECOND_TONES = [0xe4dcc8, 0xeae5d9, 0x181a1e, 0xd8ceb8];

export interface CarSpec {
  type: CarType; name: string; model: string; cls: string;
  mass: number; tank: number; rangeMin: number; topSpeed: number; engine: number; grip: number; brake: number; steer: number;
  durability: number; price: number; reliability: number;
  // derived from the model
  length: number; width: number; height: number; wheelR: number; wheelZ: number; wheelZr: number; trackX: number; bodyY: number;
  seat: THREE.Vector3; // driver eye in model space
  paints?: number[]; twoTone?: boolean;
  health: number;
}

type Base = Omit<CarSpec, 'length' | 'width' | 'height' | 'wheelR' | 'wheelZ' | 'wheelZr' | 'trackX' | 'bodyY' | 'seat' | 'type' | 'health'> & { eyeY?: number; eyeZ?: number };
const BASE: Record<CarType, Base> = {
  regent:    { name: 'Albrecht Regent', model: '1950s-sedan', cls: 'Sedan', mass: 1450, tank: 17, rangeMin: 12, topSpeed: 36, engine: 1.0, grip: 1.0, brake: 1.0, steer: 1.0, durability: 1.0, price: 2100, reliability: 0.8, twoTone: true },
  hauler:    { name: 'Vanterpool Hauler', model: '1950s-pickup-truck', cls: 'Pickup', mass: 1650, tank: 16, rangeMin: 11, topSpeed: 31, engine: 0.95, grip: 0.95, brake: 0.9, steer: 0.92, durability: 1.25, price: 1400, reliability: 0.85, twoTone: true, eyeY: 1.45 },
  spyder:    { name: 'Castellane Spyder', model: '1950s-roadster', cls: 'Roadster', mass: 1080, tank: 13, rangeMin: 10, topSpeed: 47, engine: 1.4, grip: 1.14, brake: 1.15, steer: 1.12, durability: 0.8, price: 4200, reliability: 0.6, eyeY: 1.0 },
  homestead: { name: 'Albrecht Homestead', model: '1950s-station-wagon', cls: 'Wagon', mass: 1580, tank: 18, rangeMin: 13, topSpeed: 34, engine: 0.97, grip: 0.98, brake: 0.95, steer: 0.95, durability: 1.05, price: 2300, reliability: 0.85, twoTone: true },
  belle:     { name: 'Fenwick Belle', model: 'classic-car', cls: 'Coupe', mass: 1300, tank: 15, rangeMin: 11, topSpeed: 41, engine: 1.18, grip: 1.05, brake: 1.05, steer: 1.05, durability: 0.9, price: 3100, reliability: 0.7, twoTone: true },
  pippa:     { name: 'Fenwick Pippa', model: 'coupe', cls: 'Coupe', mass: 1150, tank: 12, rangeMin: 10, topSpeed: 38, engine: 1.05, grip: 1.04, brake: 1.0, steer: 1.08, durability: 0.85, price: 1900, reliability: 0.75, twoTone: true, eyeY: 1.12 },
  stalwart:  { name: 'Vanterpool Stalwart', model: 'vintage-truck', cls: 'Truck', mass: 1950, tank: 18, rangeMin: 12, topSpeed: 26, engine: 0.88, grip: 0.9, brake: 0.8, steer: 0.85, durability: 1.5, price: 900, reliability: 0.55, eyeY: 1.6 },
  grandeur:  { name: 'Sterling Grandeur', model: 'limousine', cls: 'Limousine', mass: 2300, tank: 24, rangeMin: 12, topSpeed: 35, engine: 1.2, grip: 0.92, brake: 0.9, steer: 0.75, durability: 1.2, price: 6500, reliability: 0.9 },
  ondine:    { name: 'Marlowe Ondine', model: 'lowrider', cls: 'Hardtop', mass: 1520, tank: 18, rangeMin: 12, topSpeed: 40, engine: 1.15, grip: 1.0, brake: 1.0, steer: 0.98, durability: 1.0, price: 2800, reliability: 0.8, twoTone: true, eyeY: 1.08 },
  seabreeze: { name: 'Castellane Seabreeze', model: '1960s-convertible', cls: 'Convertible', mass: 1350, tank: 16, rangeMin: 11, topSpeed: 43, engine: 1.25, grip: 1.08, brake: 1.08, steer: 1.05, durability: 0.85, price: 3800, reliability: 0.7, eyeY: 1.05 },
  routevan:  { name: 'Dorsey Route Van', model: 'delivery-truck', cls: 'Van', mass: 2600, tank: 22, rangeMin: 13, topSpeed: 25, engine: 0.95, grip: 0.88, brake: 0.8, steer: 0.8, durability: 1.35, price: 1600, reliability: 0.85, eyeY: 1.9, eyeZ: 1.3 },
  strongbox: { name: 'Halberd Strongbox', model: 'armored-truck', cls: 'Armored', mass: 4200, tank: 30, rangeMin: 14, topSpeed: 24, engine: 1.2, grip: 0.9, brake: 0.75, steer: 0.72, durability: 2.6, price: 9000, reliability: 0.95, eyeY: 1.95, eyeZ: 0.9 },
  piccola:   { name: 'Pellini Piccola', model: '1960s-compact-car', cls: 'Compact', mass: 760, tank: 8, rangeMin: 12, topSpeed: 29, engine: 0.9, grip: 1.0, brake: 1.05, steer: 1.15, durability: 0.7, price: 700, reliability: 0.75, twoTone: true, eyeY: 1.15 },
  taxi:      { name: 'Albrecht Regent Taxi', model: '1950s-sedan', cls: 'Taxi', mass: 1450, tank: 17, rangeMin: 12, topSpeed: 35, engine: 0.98, grip: 1.0, brake: 1.0, steer: 1.0, durability: 1.05, price: 1500, reliability: 0.7, twoTone: true },
  patrol:    { name: 'Albrecht Patrol', model: '1950s-sedan', cls: 'Police', mass: 1500, tank: 18, rangeMin: 12, topSpeed: 42, engine: 1.28, grip: 1.08, brake: 1.1, steer: 1.05, durability: 1.25, price: 2600, reliability: 0.95, twoTone: true },
};
/** Saves from earlier builds used these names. */
export const LEGACY: Record<string, CarType> = { regent: 'regent', hauler: 'hauler', patrol: 'patrol', taxi: 'taxi' };
export const CIVILIAN_TYPES: CarType[] = ['regent', 'hauler', 'spyder', 'homestead', 'belle', 'pippa', 'stalwart', 'grandeur', 'ondine', 'seabreeze', 'routevan', 'piccola'];
/** Spawn weights for parked cars and traffic (common family cars dominate). */
export const SPAWN_WEIGHTS: [CarType, number][] = [['regent', 10], ['homestead', 6], ['hauler', 6], ['pippa', 5], ['ondine', 4], ['belle', 3], ['piccola', 4], ['stalwart', 3], ['routevan', 3], ['seabreeze', 2], ['spyder', 1], ['grandeur', 1], ['taxi', 3]];

type MetaEntry = { bounds: number[][]; wheels: Record<string, { pos: number[]; r: number; w: number }>; prim: number[]; sec: number[] | null };
const meta = META as unknown as Record<string, MetaEntry>;

export const SPECS = {} as Record<CarType, CarSpec>;
for (const [type, b] of Object.entries(BASE) as [CarType, Base][]) {
  const m = meta[b.model];
  const [mn, mx] = m.bounds;
  const fl = m.wheels.fl, rl = m.wheels.rl;
  const length = mx[2] - mn[2], width = mx[0] - mn[0], height = mx[1] - mn[1];
  SPECS[type] = {
    ...b, type, length, width, height, wheelR: fl.r, wheelZ: fl.pos[2], wheelZr: rl.pos[2], trackX: Math.abs(fl.pos[0]),
    bodyY: fl.r + 0.37, health: 100,
    seat: new THREE.Vector3(Math.min(0.42, width * 0.22), b.eyeY ?? Math.min(1.3, height * 0.78), b.eyeZ ?? -0.15 * (length / 5.5)),
  };
}

// ---------- model loading ----------
interface Template { scene: THREE.Object3D; mask: THREE.Texture; sliced: SlicedCarTemplate | null }
const templates = new Map<string, Template>();
export async function loadCars(onProgress?: (n: number, total: number) => void) {
  const loader = createGLTFLoader(loadingManager);
  const tl = new THREE.TextureLoader(loadingManager);
  const models = [...new Set(Object.values(BASE).map((b) => b.model))];
  let n = 0;
  await Promise.all(models.map(async (m) => {
    const [g, mask] = await Promise.all([loader.loadAsync(`${import.meta.env.BASE_URL}cars/${m}.glb`), tl.loadAsync(`${import.meta.env.BASE_URL}cars/${m}_mask.webp`)]);
    mask.colorSpace = THREE.NoColorSpace; mask.flipY = false;
    // Slice body & windows once per template into static body + hinged doors + openable trunk
    let bodyMesh: THREE.Mesh | null = null;
    let winMesh: THREE.Mesh | null = null;
    g.scene.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (!mm.isMesh) return;
      const mats = (Array.isArray(mm.material) ? mm.material : [mm.material]) as THREE.MeshStandardMaterial[];
      if (mats.some((x) => /body_pbr/.test(x.name))) bodyMesh = mm;
      else if (mats.some((x) => /glass/.test(x.name))) winMesh = mm;
    });
    const mt = meta[m];
    const sliced = bodyMesh
      ? sliceCarTemplate(m, (bodyMesh as THREE.Mesh).geometry, winMesh ? (winMesh as THREE.Mesh).geometry : null, mt.bounds, mt.wheels.fl.r, mt.wheels.fl.pos[2], mt.wheels.rl.pos[2])
      : null;
    if (sliced) {
      // Update SPECS seat coordinates to the measured cabin interior eye point for every variant using this model
      for (const spec of Object.values(SPECS)) {
        if (spec.model === m) {
          spec.seat.set(sliced.cabin.seatX, sliced.cabin.seatY, sliced.cabin.seatZ);
        }
      }
    }
    templates.set(m, { scene: g.scene, mask, sliced });
    onProgress?.(++n, models.length);
  }));
}

export interface CarModel {
  group: THREE.Group;
  body: THREE.Mesh;
  roofCap: THREE.Mesh | null;
  paint: THREE.MeshStandardNodeMaterial;
  glassMat: THREE.MeshPhysicalNodeMaterial;
  glassOpacity: { value: number };
  wheels: THREE.Object3D[];
  steering: THREE.Object3D;
  doorL: THREE.Group;
  doorR: THREE.Group;
  trunk: THREE.Group;
  cockpit: CarCockpit;
  cabin: CabinMetrics;
  headMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
  beamL: THREE.Mesh;
  beamR: THREE.Mesh;
  beacon?: THREE.MeshStandardMaterial;
  hoodPoint: THREE.Vector3;
  basePositions: Float32Array;
  exhaust: THREE.Vector3;
  setSecond: (hex: number) => void;
}

const LAMP_DISC = new THREE.CircleGeometry(0.11, 18);
const LAMP_BEZEL = new THREE.TorusGeometry(0.115, 0.018, 8, 20);
const TAIL_GLOW_GEO = new THREE.PlaneGeometry(0.46, 0.28);
const BEAM_GEO = new THREE.ConeGeometry(1.9, 13.5, 14, 1, true);
BEAM_GEO.rotateX(-Math.PI / 2);
BEAM_GEO.translate(0, 0, 6.75);
const shared: Record<string, THREE.Material> = {};
function M<T extends THREE.Material>(key: string, make: () => T): T { return (shared[key] ||= make()) as T; }

export function setHeadlightBeamOpacity(op: number) {
  const bm = shared['headBeam'] as THREE.MeshBasicMaterial | undefined;
  if (bm) bm.opacity = op;
}

/** Body material: TSL MeshPhysicalNodeMaterial with runtime two-tone repainting, liquid candy clearcoat & mirror 1950s chrome. */
function paintMaterial(src: THREE.MeshStandardMaterial, mask: THREE.Texture, color: number, second: number, prim: number[], sec: number[] | null, quality: number) {
  const m = quality >= 1 ? new THREE.MeshPhysicalNodeMaterial() : new THREE.MeshStandardNodeMaterial();
  m.map = src.map;
  m.metalnessMap = src.metalnessMap;
  m.roughnessMap = src.roughnessMap;
  m.metalness = 1;
  m.roughness = 1;
  m.color.setHex(color);
  m.envMapIntensity = 1.24;
  if (quality >= 1) {
    const p = m as THREE.MeshPhysicalNodeMaterial;
    p.clearcoat = 0.94;
    p.clearcoatRoughness = 0.05;
  }

  // Bind directly to m.color so respray() updating paint.color updates the shader reactively
  const uPrimary = uniform(m.color);
  const uSecond = uniform(new THREE.Color(second));
  const primLum = Math.pow((0.3 * prim[0] + 0.59 * prim[1] + 0.11 * prim[2]) / 255, 2.2) * 0.9 + 0.02;
  const secLum = Math.pow(sec ? (0.3 * sec[0] + 0.59 * sec[1] + 0.11 * sec[2]) / 255 : 1, 2.2) * 0.9 + 0.02;
  (m as any).userData.paint = { uPrimary, uSecond };

  const baseUV = uv();
  const baseTex = src.map ? texture(src.map, baseUV).rgb : vec3(0.5);
  const mk = texture(mask, baseUV).rg;
  const luma = dot(baseTex, vec3(0.2126, 0.7152, 0.0722));
  const paintCol = uPrimary.mul(clamp(luma.div(primLum), 0.34, 1.22));
  const twoCol = uSecond.mul(clamp(luma.div(secLum), 0.34, 1.14));
  let col: any = mix(baseTex, paintCol, mk.r);
  col = mix(col, twoCol, mk.g.mul(float(1.0).sub(mk.r)));

  const paintMask = max(mk.r, mk.g);
  // Bright unpainted trim (bumpers, grilles, spears, hubcaps) gets authentic 1950s mirror-chrome sheen!
  const chromeMask = float(1.0).sub(paintMask).mul(smoothstep(0.32, 0.62, luma));
  const uWet = weatherUniforms.uWet;
  const uSnow = weatherUniforms.uSnow;
  const soUp = clamp(normalWorld.y, 0.0, 1.0);
  const soWetAmt = uWet.mul(float(0.35).add(soUp.mul(0.65)));
  const soSnow = uSnow
    .mul(smoothstep(0.48, 0.86, soUp))
    .mul(smoothstep(0.28, 0.68, tslFbm(positionWorld.xz.mul(0.6)).add(uSnow.mul(0.6))));

  col = mix(col, vec3(0.90, 0.92, 0.95), chromeMask.mul(0.55));
  col = col.mul(mix(1.0, 0.68, soWetAmt));
  col = mix(col, vec3(0.92, 0.94, 0.98), soSnow);
  m.colorNode = vec4(col, 1.0);

  // Deep glossy 1950s metallic lacquer + true mirror chrome bumpers/grilles/spears
  const baseMetal = mix(materialMetalness, 0.28, paintMask);
  m.metalnessNode = mix(baseMetal, 0.96, chromeMask).mul(float(1.0).sub(soSnow));
  let rough: any = mix(materialRoughness, 0.13, paintMask);
  rough = mix(rough, 0.065, chromeMask);
  rough = mix(rough, 0.07, soWetAmt.mul(0.8));
  rough = mix(rough, 0.75, soSnow);
  m.roughnessNode = rough;

  probeMaterials.add(m);
  return m;
}

export function buildCar(type: CarType, color: number, quality: number, second?: number): CarModel {
  const spec = SPECS[type];
  const t = templates.get(spec.model);
  if (!t || !t.sliced) throw new Error('car model not loaded: ' + spec.model);
  const sl = t.sliced;
  const mt = meta[spec.model];
  const g = new THREE.Group();
  const src = t.scene.clone(true);
  const sec2 = second ?? (type === 'patrol' ? 0xf1efe8 : SECOND_TONES[Math.floor(Math.abs(Math.sin(color * 7.13)) * SECOND_TONES.length)]);
  let body: THREE.Mesh | null = null;
  let paint: THREE.MeshStandardNodeMaterial | null = null;
  const glassOp = uniform(0.44);
  const glassMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0x1d2c32,
    roughness: 0.04,
    metalness: 0.08,
    transparent: true,
    opacity: 0.44,
    envMapIntensity: 1.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  glassMat.opacityNode = glassOp;
  patchWeather(glassMat, { snow: false });
  probeMaterials.add(glassMat);

  const wheels: THREE.Object3D[] = [];
  const wheelNodes: Record<string, THREE.Object3D> = {};
  src.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const wm = o.name.match(/wheel_(fl|fr|rl|rr)$/);
    if (wm) wheelNodes[wm[1]] = o;
    if (!mesh.isMesh) return;
    mesh.castShadow = quality >= 1; mesh.receiveShadow = true;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
    if (mats.some((x) => /body_pbr/.test(x.name))) {
      body = mesh;
      mesh.geometry = sl.bodyGeo.clone(); // sliced static body (dents are per car)
      const pMat = paintMaterial(mats[0], t.mask, color, sec2, mt.prim, mt.sec, quality);
      paint = pMat;
      mesh.material = pMat;
    } else if (mats.some((x) => /glass/.test(x.name))) {
      if (sl.winGeo) mesh.geometry = sl.winGeo;
      mesh.material = glassMat;
      mesh.castShadow = false;
    }
  });
  g.add(src);
  if (!body || !paint) throw new Error('car body missing in ' + spec.model);
  const b = body as THREE.Mesh;
  const pm = paint as THREE.MeshStandardNodeMaterial;

  // Exterior cabin roof cap (stays intact in 3rd-person; hidden in 1st-person so sculpted headliner seals zero gaps)
  let roofCap: THREE.Mesh | null = null;
  if (sl.roofCapGeo) {
    roofCap = new THREE.Mesh(sl.roofCapGeo, pm);
    roofCap.castShadow = quality >= 1;
    roofCap.receiveShadow = true;
    g.add(roofCap);
  }

  // ---------- 1950s Cockpit, Interior Door Cards & Modeled Trunk Bay ----------
  const cockpit = buildCarCockpit(sl.cabin, color, sec2, mt.bounds, quality);
  g.add(cockpit.root);

  // Hinged driver (+x) and passenger (-x) doors with sliced paint skin, window & interior card
  const doorL = new THREE.Group();
  doorL.name = 'doorL';
  doorL.position.copy(sl.doorHingeL);
  if (sl.doorLBodyGeo) {
    const dm = new THREE.Mesh(sl.doorLBodyGeo, pm);
    dm.castShadow = quality >= 1; dm.receiveShadow = true;
    doorL.add(dm);
  }
  if (sl.doorLWinGeo) {
    const dw = new THREE.Mesh(sl.doorLWinGeo, glassMat);
    doorL.add(dw);
  }
  doorL.add(cockpit.doorCardL);
  g.add(doorL);

  const doorR = new THREE.Group();
  doorR.name = 'doorR';
  doorR.position.copy(sl.doorHingeR);
  if (sl.doorRBodyGeo) {
    const dm = new THREE.Mesh(sl.doorRBodyGeo, pm);
    dm.castShadow = quality >= 1; dm.receiveShadow = true;
    doorR.add(dm);
  }
  if (sl.doorRWinGeo) {
    const dw = new THREE.Mesh(sl.doorRWinGeo, glassMat);
    doorR.add(dw);
  }
  doorR.add(cockpit.doorCardR);
  g.add(doorR);

  // Hinged openable trunk lid
  const trunk = new THREE.Group();
  trunk.name = 'trunk';
  trunk.position.copy(sl.trunkHinge);
  if (sl.trunkGeo) {
    const tm = new THREE.Mesh(sl.trunkGeo, pm);
    tm.castShadow = quality >= 1; tm.receiveShadow = true;
    trunk.add(tm);
  }
  g.add(trunk);

  // Soft baked radial ground contact AO shadow decal directly beneath chassis so every car sits heavy & grounded
  const [mn, mx] = mt.bounds;
  const aoShadowMat = M('carContactAO', () => {
    const tex = canvasTex(128, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const gr = c.createRadialGradient(w * 0.5, h * 0.5, w * 0.14, w * 0.5, h * 0.5, w * 0.48);
      gr.addColorStop(0, 'rgba(4,5,7,0.78)');
      gr.addColorStop(0.58, 'rgba(4,5,7,0.52)');
      gr.addColorStop(0.84, 'rgba(4,5,7,0.18)');
      gr.addColorStop(1, 'rgba(4,5,7,0)');
      c.save();
      c.scale(1, h / w);
      c.fillStyle = gr;
      c.fillRect(0, 0, w, w);
      c.restore();
    });
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
  });
  const aoGeo = new THREE.PlaneGeometry(spec.width * 1.18, spec.length * 1.12);
  aoGeo.rotateX(-Math.PI / 2);
  const aoMesh = new THREE.Mesh(aoGeo, aoShadowMat);
  aoMesh.position.set(0, 0.022, (mn[2] + mx[2]) * 0.5);
  aoMesh.renderOrder = 1;
  g.add(aoMesh);

  // wheels: wrap each wheel node in a pivot (steer) with the mesh as the spinning child
  for (const k of ['fl', 'fr', 'rl', 'rr']) {
    const n = wheelNodes[k];
    const pivot = new THREE.Group();
    pivot.position.copy(n ? n.position : new THREE.Vector3());
    if (n) { n.parent?.remove(n); n.position.set(0, 0, 0); pivot.add(n); } else pivot.add(new THREE.Group());
    g.add(pivot); wheels.push(pivot);
  }

  // Headlights & crisp glowing ruby taillights with chrome bezels + additive ruby bloom halo + volumetric night cones
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe4a8, emissiveIntensity: 0.4, roughness: 0.12, transparent: true, opacity: 0.94 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x6e0806, emissive: 0xff2210, emissiveIntensity: 1.45, roughness: 0.14, transparent: true, opacity: 0.94 });
  const chromeMat = M('lampChrome', () => new THREE.MeshStandardMaterial({ color: 0xedf2f7, roughness: 0.12, metalness: 0.96 }));
  const tailHaloMat = M('tailHalo', () => {
    const tex = canvasTex(64, 64, (c, w, h) => {
      const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,48,28,0.85)');
      gr.addColorStop(0.4, 'rgba(255,24,14,0.32)');
      gr.addColorStop(1, 'rgba(255,10,8,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.65 });
  });
  const beamMat = M('headBeam', () => new THREE.MeshBasicMaterial({ color: 0xffe8b8, transparent: true, opacity: 0.085, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const ly = spec.wheelR * 2 + 0.08, lx = spec.width / 2 - 0.28;
  let beamL!: THREE.Mesh;
  let beamR!: THREE.Mesh;
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(LAMP_DISC, headMat); h.position.set(s * lx, ly, mx[2] + 0.005); g.add(h);
    const hb = new THREE.Mesh(LAMP_BEZEL, chromeMat); hb.position.set(s * lx, ly, mx[2] + 0.004); g.add(hb);
    const tl = new THREE.Mesh(LAMP_DISC, tailMat); tl.position.set(s * lx, ly, mn[2] - 0.006); tl.rotation.y = Math.PI; tl.scale.setScalar(0.84); g.add(tl);
    const tb = new THREE.Mesh(LAMP_BEZEL, chromeMat); tb.position.set(s * lx, ly, mn[2] - 0.005); tb.scale.setScalar(0.86); g.add(tb);
    const th = new THREE.Mesh(TAIL_GLOW_GEO, tailHaloMat); th.position.set(s * lx, ly, mn[2] - 0.022); th.rotation.y = Math.PI; g.add(th);
    const bm = new THREE.Mesh(BEAM_GEO, beamMat);
    bm.position.set(s * lx, ly - 0.04, mx[2] + 0.05);
    bm.rotation.x = 0.08;
    bm.visible = false;
    g.add(bm);
    if (s > 0) beamL = bm; else beamR = bm;
  }

  // Embossed 1954 Porto Vero steel rear license plate ("PV 54-xxx")
  const plateNum = 104 + ((Math.abs(color) + type.charCodeAt(0) * 37) % 880);
  const plateMat = M(`plate_${plateNum % 16}`, () => {
    const num = 104 + ((plateNum % 16) * 53);
    const pt = canvasTex(256, 112, (c, w, h) => {
      c.fillStyle = '#e7dec4'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#182438'; c.lineWidth = 8; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = '#182438';
      c.font = 'bold 18px sans-serif'; c.textAlign = 'center';
      c.fillText('PORTO VERO · 1954', w / 2, 26);
      c.font = 'bold 48px Georgia, serif';
      c.fillText(`PV ${num}`, w / 2, 76);
    });
    return new THREE.MeshStandardMaterial({ map: pt, roughness: 0.36, metalness: 0.45 });
  });
  const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.012), plateMat);
  plateMesh.position.set(0, Math.max(0.46, ly - 0.18), mn[2] - 0.012);
  plateMesh.rotation.y = Math.PI;
  g.add(plateMesh);

  // Legacy steering stub; Vehicle directly rotates cockpit.wheelPivot inside the tilted steering column
  const steering = new THREE.Group(); steering.add(new THREE.Group());

  let beacon: THREE.MeshStandardMaterial | undefined;
  if (type === 'patrol') {
    beacon = new THREE.MeshStandardMaterial({ color: 0x880000, emissive: 0xff1a1a, emissiveIntensity: 0, roughness: 0.25 });
    const bMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), beacon); bMesh.position.set(0, mx[1] + 0.01, -0.2); g.add(bMesh);
    const decal = M('policeDecal', () => new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f1efe8'; c.fillRect(0, 0, w, h); c.fillStyle = '#16182a'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POLICE', w / 2, h / 2 + 2); }), roughness: 0.5, transparent: true }));
    for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.27), decal); d.position.set(s * (spec.width / 2 + 0.012), ly - 0.05, -0.2); d.rotation.y = s * Math.PI / 2; g.add(d); }
  }
  if (type === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.2), M('taxiSign', () => new THREE.MeshStandardMaterial({ color: 0xf0e3a0, emissive: 0x806a20, emissiveIntensity: 0.5 })));
    sign.position.set(0, mx[1] + 0.08, -0.2); g.add(sign);
  }

  const basePositions = new Float32Array((b.geometry.getAttribute('position') as THREE.BufferAttribute).array);
  return {
    group: g, body: b, roofCap, paint: pm, glassMat, glassOpacity: glassOp, wheels, steering, doorL, doorR, trunk, cockpit, cabin: sl.cabin,
    headMat, tailMat, beamL, beamR, beacon,
    hoodPoint: new THREE.Vector3(0, ly + 0.25, mx[2] - 0.7), basePositions,
    exhaust: new THREE.Vector3(-lx + 0.1, 0.25, mn[2] - 0.05),
    setSecond: (hex: number) => (pm.userData.paint.uSecond.value as THREE.Color).setHex(hex),
  };
}

export function pickSpawnType(r: () => number): CarType {
  const total = SPAWN_WEIGHTS.reduce((a, [, w]) => a + w, 0);
  let x = r() * total;
  for (const [t, w] of SPAWN_WEIGHTS) { if (x < w) return t; x -= w; }
  return 'regent';
}

