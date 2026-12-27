import * as THREE from 'three';
import { mirrorUniforms } from './atmosphere';

// Phase 10 AAA 1954 First-Person Cockpit, Live Rear-View Mirror, Hinged Doors & Modeled Trunk Bay:
// - Clean exterior roof-cap partition (roofCapGeo) hides overhanging roof triangles in FP so the
//   sculpted woven headliner & leather A-pillars seal the windshield with zero shell clipping.
// - Procedural 512x512 PBR surface library: stitched saddle leather + bump, brushed anodized aluminum,
//   woven cloth headliner, and perforated vintage driving-glove leather.
// - Sculpted rounded dash bolster, overhanging hooded twin-gauge binnacle (1024x384 vintage backlit
//   cream-face analog dials), twin recessed louvered aluminum vents, glowing 1954 AM tube radio,
//   3-spoke perforated metallic steering wheel, articulated gloved hands, and LIVE rear-view mirror.

export interface CabinMetrics {
  halfW: number;
  sillY: number;
  roofY: number;
  windZ: number;
  rearZ: number;
  floorY: number;
  dashZ: number;
  seatX: number;
  seatY: number;
  seatZ: number;
  doorZFront: number;
  doorZRear: number;
  trunkZFront: number;
  trunkZRear: number;
  trunkDeckY: number;
  isOpenTop: boolean;
  isTruckOrVan: boolean;
  hasTrunk: boolean;
}

export interface SlicedCarTemplate {
  cabin: CabinMetrics;
  bodyGeo: THREE.BufferGeometry;
  roofCapGeo: THREE.BufferGeometry | null;
  winGeo: THREE.BufferGeometry | null;
  doorLBodyGeo: THREE.BufferGeometry | null;
  doorLWinGeo: THREE.BufferGeometry | null;
  doorRBodyGeo: THREE.BufferGeometry | null;
  doorRWinGeo: THREE.BufferGeometry | null;
  trunkGeo: THREE.BufferGeometry | null;
  doorHingeL: THREE.Vector3;
  doorHingeR: THREE.Vector3;
  trunkHinge: THREE.Vector3;
}

export interface CarCockpit {
  root: THREE.Group;
  wheelPivot: THREE.Group;
  fpHands: THREE.Group;
  shifterPivot: THREE.Group;
  wiperL: THREE.Group;
  wiperR: THREE.Group;
  doorCardL: THREE.Group;
  doorCardR: THREE.Group;
  trunkBay: THREE.Group;
  trunkProps: THREE.Group;
  trunkLampMat: THREE.MeshStandardMaterial;
  radioGlowMat: THREE.MeshStandardMaterial;
  mirrorMat: THREE.MeshBasicMaterial;
  setFirstPerson: (fp: boolean) => void;
  setPaintColor: (hex: number) => void;
  updateDashboard: (mph: number, fuelFrac: number, temp: number, engine: number, lightsOn: boolean, radioOn: boolean, gear: 'P' | 'R' | 'D') => void;
  updateWipers: (dt: number, precip: number) => number;
  syncTrunkItems: (items: Record<string, number>) => void;
  dispose: () => void;
}

/** Partition triangles of an indexed/non-indexed geometry into multiple buckets by centroid test. */
function partitionGeometry(
  src: THREE.BufferGeometry,
  classify: (cx: number, cy: number, cz: number, spanX: number, spanY: number, spanZ: number) => number,
  bucketCount: number,
  offsets: THREE.Vector3[],
): (THREE.BufferGeometry | null)[] {
  const pos = src.getAttribute('position') as THREE.BufferAttribute;
  const nor = src.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uv = src.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const idx = src.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;

  const buckets = Array.from({ length: bucketCount }, () => ({
    pos: [] as number[],
    nor: [] as number[],
    uv: [] as number[],
  }));

  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

    const x0 = pos.getX(i0), y0 = pos.getY(i0), z0 = pos.getZ(i0);
    const x1 = pos.getX(i1), y1 = pos.getY(i1), z1 = pos.getZ(i1);
    const x2 = pos.getX(i2), y2 = pos.getY(i2), z2 = pos.getZ(i2);

    const cx = (x0 + x1 + x2) / 3;
    const cy = (y0 + y1 + y2) / 3;
    const cz = (z0 + z1 + z2) / 3;
    const spanX = Math.max(x0, x1, x2) - Math.min(x0, x1, x2);
    const spanY = Math.max(y0, y1, y2) - Math.min(y0, y1, y2);
    const spanZ = Math.max(z0, z1, z2) - Math.min(z0, z1, z2);

    const bIdx = classify(cx, cy, cz, spanX, spanY, spanZ);
    if (bIdx < 0) continue;
    const b = buckets[bIdx];
    const off = offsets[bIdx];

    for (const vi of [i0, i1, i2]) {
      b.pos.push(pos.getX(vi) - off.x, pos.getY(vi) - off.y, pos.getZ(vi) - off.z);
      if (nor) b.nor.push(nor.getX(vi), nor.getY(vi), nor.getZ(vi));
      if (uv) b.uv.push(uv.getX(vi), uv.getY(vi));
    }
  }

  return buckets.map((b) => {
    if (b.pos.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    if (b.nor.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    else g.computeVertexNormals();
    if (b.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  });
}

/** Measure cabin/door/trunk zones and cleanly slice movable doors, trunk lid & FP-hidden roof cap. */
export function sliceCarTemplate(
  modelName: string,
  bodyGeoSrc: THREE.BufferGeometry,
  winGeoSrc: THREE.BufferGeometry | null,
  bounds: number[][],
  wheelR: number,
  wheelZ: number,
  wheelZr: number,
): SlicedCarTemplate {
  const [mn, mx] = bounds;
  const W = mx[0] - mn[0];
  const H = mx[1] - mn[1];
  const halfW = W * 0.5;
  const isOpenTop = /roadster|convertible/.test(modelName);
  const isTruckOrVan = /pickup|truck|van|wagon/.test(modelName);
  const hasTrunk = !/delivery-truck|armored-truck|station-wagon/.test(modelName);

  let winMinX = -halfW * 0.82, winMaxX = halfW * 0.82;
  let winMinY = H * 0.62, winMaxY = H * 0.90;
  let winMinZ = wheelZr + 0.2, winMaxZ = wheelZ - 0.85;
  let frontWindZ = winMaxZ;
  let frontWindMinY = winMinY, frontWindMaxY = winMaxY;
  if (winGeoSrc && modelName !== 'delivery-truck') {
    winGeoSrc.computeBoundingBox();
    const wb = winGeoSrc.boundingBox!;
    if (wb && wb.max.z - wb.min.z > 0.1) {
      winMinX = wb.min.x; winMaxX = wb.max.x;
      winMinY = wb.min.y; winMaxY = wb.max.y;
      winMinZ = wb.min.z; winMaxZ = wb.max.z;
      const wp = winGeoSrc.getAttribute('position') as THREE.BufferAttribute;
      let fz = -99, fy0 = 99, fy1 = -99, fc = 0;
      const midZ = (winMinZ + winMaxZ) * 0.5;
      for (let i = 0; i < wp.count; i++) {
        const vx = wp.getX(i), vy = wp.getY(i), vz = wp.getZ(i);
        if (Math.abs(vx) < halfW * 0.45 && vz > midZ && vy > H * 0.52) {
          if (vz > fz) fz = vz;
          if (vy < fy0) fy0 = vy;
          if (vy > fy1) fy1 = vy;
          fc++;
        }
      }
      if (fc > 6) {
        frontWindZ = fz;
        frontWindMinY = fy0;
        frontWindMaxY = fy1;
      } else {
        frontWindZ = winMaxZ;
      }
    }
  } else if (modelName === 'delivery-truck') {
    winMinY = 1.65; winMaxY = 2.45; winMinZ = 0.65; winMaxZ = 2.15;
    frontWindZ = 2.05; frontWindMinY = 1.65; frontWindMaxY = 2.38;
  }

  const cabinHalfW = Math.min(halfW * 0.86, Math.max(0.62, (winMaxX - winMinX) * 0.49));
  const sillY = Math.max(wheelR * 1.42, frontWindMinY - 0.02);
  const roofY = isOpenTop ? frontWindMaxY + 0.08 : Math.max(frontWindMaxY + 0.07, Math.min(H - 0.05, winMaxY + 0.06));
  const windZ = frontWindZ;
  const rearZ = isOpenTop ? Math.min(winMinZ - 0.75, -0.55) : winMinZ;
  const floorY = Math.max(0.32, wheelR * 1.02);

  // Driver sits close enough to frame sculpted hooded dials, leather wheel, gloves & live rear-view mirror cleanly
  const dashZ = windZ - 0.04;
  const seatZ = windZ - (isTruckOrVan ? 0.66 : 0.76);
  const seatX = Math.min(0.35, cabinHalfW * 0.45);
  const seatY = THREE.MathUtils.lerp(frontWindMinY, frontWindMaxY, isOpenTop ? 0.60 : 0.55);

  const doorZFront = Math.min(wheelZ - wheelR * 1.02, windZ + 0.24);
  const doorZRear = Math.max(wheelZr + wheelR * 0.82, seatZ - 0.54);

  const isPickup = /pickup|vintage-truck/.test(modelName);
  const trunkZFront = isPickup ? mn[2] + 0.16 : Math.min(rearZ - 0.06, wheelZr + 0.15);
  const trunkZRear = mn[2] + 0.08;
  const trunkDeckY = isPickup ? wheelR * 1.35 : sillY + 0.02;

  const cabin: CabinMetrics = {
    halfW: cabinHalfW,
    sillY,
    roofY,
    windZ,
    rearZ,
    floorY,
    dashZ,
    seatX,
    seatY,
    seatZ,
    doorZFront,
    doorZRear,
    trunkZFront,
    trunkZRear,
    trunkDeckY,
    isOpenTop,
    isTruckOrVan,
    hasTrunk,
  };

  const doorHingeL = new THREE.Vector3(halfW * 0.94, sillY * 0.72, doorZFront);
  const doorHingeR = new THREE.Vector3(-halfW * 0.94, sillY * 0.72, doorZFront);
  const trunkHinge = isPickup
    ? new THREE.Vector3(0, floorY + 0.18, mn[2] + 0.1)
    : new THREE.Vector3(0, trunkDeckY, trunkZFront);

  const zero = new THREE.Vector3();
  const offsets = [zero, doorHingeL, doorHingeR, trunkHinge, zero];

  // Bucket 0 = static body, 1 = left door, 2 = right door, 3 = trunk lid, 4 = exterior cabin roof cap (hidden in FP!), -1 = hollowed inner shell
  const doorInnerX = halfW * 0.68;
  const doorMinY = Math.max(0.28, wheelR * 0.88);
  const doorMaxY = roofY - 0.06;

  const classifyBody = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): number => {
    // Separate upper exterior cabin roof, windshield header & exterior A-pillar shell into bucket 4 so FP view has ZERO poking shards!
    if (
      !isOpenTop
      && cz >= rearZ - 0.25
      && cz <= windZ + 0.38
      && (
        cy >= frontWindMaxY - 0.16
        || (Math.abs(cx) >= cabinHalfW * 0.68 && cy >= frontWindMinY - 0.05 && cz >= dashZ - 0.28)
      )
    ) {
      return 4;
    }
    // Hollow inner cowl/cabin bulkheads so sculpted cockpit dash & glass are 100% unobstructed
    if (
      Math.abs(cx) < cabinHalfW * 0.96
      && cy > floorY + 0.08
      && cy < roofY - 0.06
      && cz > rearZ + 0.05
      && cz < windZ + 0.05
      && sy < 0.65
    ) {
      return -1;
    }
    if (
      Math.abs(cx) < cabinHalfW * 0.98
      && cy > frontWindMinY - 0.24
      && cy < frontWindMaxY + 0.04
      && cz > seatZ - 0.35
      && cz < windZ + 0.10
      && sy < 0.28
    ) {
      return -1;
    }
    if (sx > 0.75 || sz > 1.15 || sy > 0.85) return 0;
    if (cz >= doorZRear && cz <= doorZFront && cy >= doorMinY && cy <= doorMaxY) {
      if (cx >= doorInnerX) return 1;
      if (cx <= -doorInnerX) return 2;
    }
    if (hasTrunk && !isPickup) {
      if (cz <= trunkZFront && cz >= trunkZRear && cy >= trunkDeckY - 0.16 && Math.abs(cx) <= halfW * 0.76) {
        return 3;
      }
    }
    return 0;
  };

  const [bodyGeo, doorLBodyGeo, doorRBodyGeo, trunkGeo, roofCapGeo] = partitionGeometry(bodyGeoSrc, classifyBody, 5, offsets);

  let winGeo: THREE.BufferGeometry | null = null;
  let doorLWinGeo: THREE.BufferGeometry | null = null;
  let doorRWinGeo: THREE.BufferGeometry | null = null;
  if (winGeoSrc) {
    const classifyWin = (cx: number, cy: number, cz: number, sx: number, _sy: number, sz: number): number => {
      if (sx > 0.45 || sz > 1.15) return 0;
      if (cz >= doorZRear && cz <= doorZFront - 0.08 && cy >= sillY - 0.05 && cy <= roofY) {
        if (cx >= cabinHalfW * 0.74) return 1;
        if (cx <= -cabinHalfW * 0.74) return 2;
      }
      return 0;
    };
    const [w0, wL, wR] = partitionGeometry(winGeoSrc, classifyWin, 3, [zero, doorHingeL, doorHingeR]);
    winGeo = w0;
    doorLWinGeo = wL;
    doorRWinGeo = wR;
  }

  return {
    cabin,
    bodyGeo: bodyGeo || bodyGeoSrc.clone(),
    roofCapGeo,
    winGeo,
    doorLBodyGeo,
    doorLWinGeo,
    doorRBodyGeo,
    doorRWinGeo,
    trunkGeo,
    doorHingeL,
    doorHingeR,
    trunkHinge,
  };
}

// ---------- Shared Procedural PBR Interior Surface Library ----------
const sharedIntMats: Record<string, THREE.Material> = {};
function IM<T extends THREE.Material>(k: string, make: () => T): T {
  return (sharedIntMats[k] ||= make()) as T;
}

function makeGrainCanvas(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
  rx = 1,
  ry = 1,
) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function getLeatherTextures() {
  if ((sharedIntMats as any)._leatherTex) return (sharedIntMats as any)._leatherTex as {
    saddleMap: THREE.CanvasTexture;
    darkMap: THREE.CanvasTexture;
    bump: THREE.CanvasTexture;
    metalMap: THREE.CanvasTexture;
    metalBump: THREE.CanvasTexture;
    clothMap: THREE.CanvasTexture;
    gloveMap: THREE.CanvasTexture;
    gloveBump: THREE.CanvasTexture;
  };
  let seed = 195499;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const bump = makeGrainCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) {
      const x = rnd() * w, y = rnd() * h, r = 1.2 + rnd() * 2.4;
      const v = Math.floor(96 + rnd() * 68);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // Fine natural leather crease lines
    g.strokeStyle = 'rgba(40,40,40,0.22)'; g.lineWidth = 0.8;
    for (let i = 0; i < 90; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 32, y + (rnd() - 0.5) * 32); g.stroke();
    }
  }, false, 3, 3);

  const saddleMap = makeGrainCanvas(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#5d3e2e'); gr.addColorStop(0.5, '#4c3023'); gr.addColorStop(1, '#3d251a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // Rich organic Italian full-grain leather mottling & pebble texture (zero vertical wrap stripes)
    for (let i = 0; i < 4800; i++) {
      const x = rnd() * w, y = rnd() * h, r = 0.9 + rnd() * 2.1;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,214,178,0.045)' : 'rgba(14,7,4,0.09)';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 28; i++) {
      const x = rnd() * w, y = rnd() * h, rad = 14 + rnd() * 28;
      const rg = g.createRadialGradient(x, y, 2, x, y, rad);
      rg.addColorStop(0, rnd() > 0.5 ? 'rgba(130,84,56,0.09)' : 'rgba(22,12,8,0.10)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
  }, true, 2, 2);

  const darkMap = makeGrainCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#1d1c1e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3400; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
      g.fillRect(x, y, 2, 2);
    }
  }, true, 3, 3);

  const metalMap = makeGrainCanvas(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#cfd4da'); gr.addColorStop(0.45, '#9ea4ac'); gr.addColorStop(0.75, '#dadfe5'); gr.addColorStop(1, '#848b94');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
      g.fillRect(0, y, w, 1);
    }
  }, true, 2, 2);

  const metalBump = makeGrainCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const v = Math.floor(110 + rnd() * 36);
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1);
    }
  }, false, 2, 2);

  const clothMap = makeGrainCanvas(128, 128, (g, w, h) => {
    g.fillStyle = '#33312e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      for (let x = 0; x < w; x += 3) {
        g.fillStyle = ((x + y) % 6 === 0) ? 'rgba(255,245,230,0.06)' : 'rgba(0,0,0,0.12)';
        g.fillRect(x, y, 2, 2);
      }
    }
  }, true, 6, 6);

  const gloveMap = makeGrainCanvas(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#cbb99d'); gr.addColorStop(0.55, '#b09c7e'); gr.addColorStop(1, '#8d795c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // Natural worn chamois grain & micro-perforation breath holes
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,246,232,0.06)' : 'rgba(42,28,16,0.10)';
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    g.fillStyle = 'rgba(28,18,10,0.52)';
    for (let y = 10; y < h; y += 12) {
      for (let x = 10; x < w; x += 12) {
        g.beginPath(); g.arc(x + ((y / 12) % 2) * 6, y, 1.8, 0, Math.PI * 2); g.fill();
      }
    }
  }, true, 2, 2);

  const gloveBump = makeGrainCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#888888'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#242424';
    for (let y = 10; y < h; y += 12) {
      for (let x = 10; x < w; x += 12) {
        g.beginPath(); g.arc(x + ((y / 12) % 2) * 6, y, 2.0, 0, Math.PI * 2); g.fill();
      }
    }
  }, false, 2, 2);

  const out = { saddleMap, darkMap, bump, metalMap, metalBump, clothMap, gloveMap, gloveBump };
  (sharedIntMats as any)._leatherTex = out;
  return out;
}

/** Build a smooth beveled rounded bar along X using ExtrudeGeometry for soft leather dash curves. */
function roundedBarGeo(lenX: number, h: number, d: number, r: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const hw = d * 0.5, hh = h * 0.5, cr = Math.min(r, hw * 0.85, hh * 0.85);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  const g = new THREE.ExtrudeGeometry(s, { depth: lenX, bevelEnabled: true, bevelThickness: cr * 0.55, bevelSize: cr * 0.45, bevelSegments: 3, curveSegments: 6 });
  g.center();
  g.rotateY(Math.PI / 2);
  return g;
}

/** Build the complete sculpted 1954 cockpit, live rear-view mirror, door cards, and trunk bay. */
export function buildCarCockpit(
  cabin: CabinMetrics,
  paintHex: number,
  secondHex: number,
  bounds: number[][],
  quality: number,
): CarCockpit {
  void bounds;
  const root = new THREE.Group();
  root.name = 'carCockpit';
  const tx = getLeatherTextures();

  const chrome = IM('chrome', () => new THREE.MeshStandardMaterial({ color: 0xeaf0f5, roughness: 0.12, metalness: 0.96 }));
  const brushedAlu = IM('brushedAlu', () => new THREE.MeshStandardMaterial({
    map: tx.metalMap, bumpMap: tx.metalBump, bumpScale: 0.004, roughness: 0.30, metalness: 0.84,
  }));
  const darkAnodized = IM('darkAnodized', () => new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.42, metalness: 0.72 }));
  const saddleLeather = IM('saddleLeather', () => new THREE.MeshStandardMaterial({
    map: tx.saddleMap, bumpMap: tx.bump, bumpScale: 0.006, roughness: 0.62, metalness: 0.04,
  }));
  const darkLeather = IM('darkLeather', () => new THREE.MeshStandardMaterial({
    map: tx.darkMap, bumpMap: tx.bump, bumpScale: 0.007, roughness: 0.56, metalness: 0.06,
  }));
  const carpet = IM('carpet', () => new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 0.96, metalness: 0.0 }));
  const leatherCream = IM('leatherCream', () => new THREE.MeshStandardMaterial({ color: 0xe6dfd0, bumpMap: tx.bump, bumpScale: 0.004, roughness: 0.44, metalness: 0.05 }));
  const bakelite = IM('bakelite', () => new THREE.MeshStandardMaterial({ color: 0x131214, roughness: 0.16, metalness: 0.18 }));
  const ivory = IM('ivory', () => new THREE.MeshPhysicalMaterial({ color: 0xeee8d9, roughness: 0.18, metalness: 0.06, clearcoat: 0.72, clearcoatRoughness: 0.10 }));
  const headliner = IM('headliner', () => new THREE.MeshStandardMaterial({
    map: tx.clothMap, bumpMap: tx.bump, bumpScale: 0.003, roughness: 0.90, metalness: 0.0,
  }));
  const rubber = IM('rubber', () => new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.88, metalness: 0.05 }));
  const dashPaint = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.14,
    metalness: 0.24,
    clearcoat: 0.94,
    clearcoatRoughness: 0.05,
  });
  const accentPaint = new THREE.MeshStandardMaterial({ color: secondHex, roughness: 0.46, metalness: 0.08 });
  const gloveLeather = IM('gloveLeather', () => new THREE.MeshStandardMaterial({
    map: tx.gloveMap, bumpMap: tx.gloveBump, bumpScale: 0.008, roughness: 0.58, metalness: 0.04,
  }));
  const gloveAccent = IM('gloveAccent', () => new THREE.MeshStandardMaterial({
    color: 0xb84a22, bumpMap: tx.bump, bumpScale: 0.005, roughness: 0.52, metalness: 0.04,
  }));
  const jacketMat = IM('fpJacket', () => new THREE.MeshStandardMaterial({
    color: 0x1d2732, bumpMap: tx.clothMap, bumpScale: 0.005, roughness: 0.86, metalness: 0.02,
  }));
  const glassLensMat = IM('dialGlass', () => new THREE.MeshPhysicalMaterial({
    color: 0xd8e6f0, roughness: 0.04, metalness: 0.08, transparent: true, opacity: 0.16, depthWrite: false,
  }));

  // LIVE Rear-View Mirror Material (horizontally mirrored UVs showing live HDR RearMirror RenderTarget!)
  const mirrorMat = new THREE.MeshBasicMaterial({
    color: 0xf4f6f8,
    map: mirrorUniforms.tMirror.value,
  });

  const W = cabin.halfW * 2;
  const dashY = cabin.sillY + 0.042;
  const dashZ = cabin.dashZ;
  const flY = cabin.floorY;

  const addBox = (
    parent: THREE.Object3D,
    w: number, h: number, d: number,
    m: THREE.Material,
    x: number, y: number, z: number,
    rx = 0, ry = 0, rz = 0,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };

  // ---------- 1. Cabin Floor, Firewall, Transmission Tunnel & Chrome-Edged Pedals ----------
  const cabinLen = Math.max(1.2, dashZ - cabin.rearZ + 0.25);
  const cabinMidZ = (dashZ + cabin.rearZ) * 0.5;
  addBox(root, W * 0.96, 0.05, cabinLen, carpet, 0, flY, cabinMidZ);
  addBox(root, 0.24, 0.14, cabinLen * 0.9, carpet, 0, flY + 0.08, cabinMidZ);
  addBox(root, W * 0.96, dashY - flY, 0.08, darkLeather, 0, (flY + dashY) * 0.5, dashZ + 0.16);
  for (const [px, pw, ph] of [[cabin.seatX + 0.14, 0.06, 0.08], [cabin.seatX, 0.09, 0.07], [cabin.seatX - 0.13, 0.045, 0.12]] as const) {
    addBox(root, 0.015, 0.22, 0.015, chrome, px, flY + 0.24, dashZ + 0.06, 0.35);
    addBox(root, pw + 0.01, ph + 0.01, 0.016, chrome, px, flY + 0.14, dashZ + 0.022, -0.35);
    addBox(root, pw, ph, 0.018, rubber, px, flY + 0.14, dashZ + 0.02, -0.35);
  }

  // ---------- 2. Authentic 1950s Two-Tone Painted-Steel, Pearl-Ivory & Fluted-Chrome Dashboard ----------
  const dashGroup = new THREE.Group();
  root.add(dashGroup);

  // Glossy body-painted steel upper dash cowl curving across base of windshield (iconic 1950s coachwork!)
  const cowlShelf = new THREE.Mesh(roundedBarGeo(W * 1.04, 0.066, 0.32, 0.026), dashPaint);
  cowlShelf.position.set(0, dashY + 0.032, dashZ + 0.09);
  dashGroup.add(cowlShelf);

  // Wall-to-wall sweeping mirror-chrome waist molding dividing painted steel upper cowl from ivory lower dash
  const chromeBelt = new THREE.Mesh(roundedBarGeo(W * 1.02, 0.015, 0.024, 0.005), chrome);
  chromeBelt.position.set(0, dashY - 0.016, dashZ - 0.068);
  dashGroup.add(chromeBelt);

  // Sculpted pearl-ivory lower padded bolster & rounded knee roll sweeping across full cabin width
  const upperPad = new THREE.Mesh(roundedBarGeo(W * 1.02, 0.072, 0.16, 0.028), leatherCream);
  upperPad.position.set(0, dashY - 0.052, dashZ + 0.01);
  dashGroup.add(upperPad);

  const lowerDash = new THREE.Mesh(roundedBarGeo(W * 0.99, 0.21, 0.18, 0.026), leatherCream);
  lowerDash.position.set(0, dashY - 0.162, dashZ + 0.02);
  dashGroup.add(lowerDash);

  // Glossy body-painted sculpted overhanging instrument binnacle brow framing 3 deep-dish chrome dials!
  const gaugeY = dashY + 0.018;
  const hoodTop = new THREE.Mesh(roundedBarGeo(0.50, 0.044, 0.24, 0.020), dashPaint);
  hoodTop.position.set(cabin.seatX, gaugeY + 0.092, dashZ - 0.055);
  dashGroup.add(hoodTop);
  // Gleaming chrome lip outlining the upper gauge hood arch
  const hoodLip = new THREE.Mesh(roundedBarGeo(0.49, 0.010, 0.016, 0.004), chrome);
  hoodLip.position.set(cabin.seatX, gaugeY + 0.072, dashZ - 0.172);
  dashGroup.add(hoodLip);
  for (const sgn of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.175, 0.20), dashPaint);
    cheek.position.set(cabin.seatX + sgn * 0.236, gaugeY + 0.002, dashZ - 0.065);
    cheek.rotation.z = sgn * 0.08;
    dashGroup.add(cheek);
  }

  // Passenger sweeping mirror-chrome signature spear & recessed chrome-ringed glovebox button
  const spear = new THREE.Mesh(roundedBarGeo(W * 0.44, 0.016, 0.018, 0.006), chrome);
  spear.position.set(-cabin.seatX * 0.92, dashY - 0.052, dashZ - 0.088);
  dashGroup.add(spear);

  // Recessed chrome-framed defroster vents on top of painted cowl shelf
  for (const vx of [-0.30, 0.30]) {
    addBox(dashGroup, 0.24, 0.012, 0.040, darkAnodized, vx, dashY + 0.062, dashZ + 0.12);
  }

  // ---------- 3. HIGH-RES 1024x384 Classic 1954 Chrome-Ringed Instrument Cluster ----------
  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 1024;
  gaugeCanvas.height = 384;
  const gCtx = gaugeCanvas.getContext('2d')!;
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas);
  gaugeTex.colorSpace = THREE.SRGBColorSpace;
  const gaugeMat = new THREE.MeshStandardMaterial({
    map: gaugeTex,
    emissive: 0xffe8c0,
    emissiveMap: gaugeTex,
    emissiveIntensity: 0.68,
    roughness: 0.24,
    metalness: 0.12,
  });
  // Brushed metallic cluster backplate + dial face + crystal glass pane
  addBox(dashGroup, 0.45, 0.160, 0.05, brushedAlu, cabin.seatX, gaugeY, dashZ - 0.105);
  const gaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.435, 0.152), gaugeMat);
  gaugePanel.position.set(cabin.seatX, gaugeY, dashZ - 0.132);
  gaugePanel.rotation.y = Math.PI;
  dashGroup.add(gaugePanel);
  const dialCover = new THREE.Mesh(new THREE.PlaneGeometry(0.435, 0.152), glassLensMat);
  dialCover.position.set(cabin.seatX, gaugeY, dashZ - 0.144);
  dialCover.rotation.y = Math.PI;
  dashGroup.add(dialCover);

  // Deep machined mirror-chrome gauge bezel rings (oversized speedometer + flanking fuel/temp dials)
  const bigBezel = new THREE.TorusGeometry(0.061, 0.0085, 14, 32);
  const midBezel = new THREE.TorusGeometry(0.045, 0.0065, 12, 24);
  const bCenter = new THREE.Mesh(bigBezel, chrome);
  bCenter.position.set(cabin.seatX + 0.004, gaugeY, dashZ - 0.139);
  const bLeft = new THREE.Mesh(midBezel, chrome);
  bLeft.position.set(cabin.seatX + 0.143, gaugeY - 0.002, dashZ - 0.139);
  const bRight = new THREE.Mesh(midBezel, chrome);
  bRight.position.set(cabin.seatX - 0.143, gaugeY - 0.002, dashZ - 0.139);
  dashGroup.add(bCenter, bLeft, bRight);

  // ---------- 4. Iconic 1950s Fluted Mirror-Chrome Center Fascia, Twin Vents & AM Tube Radio ----------
  const consoleBase = new THREE.Mesh(roundedBarGeo(0.275, 0.285, 0.15, 0.018), brushedAlu);
  consoleBase.position.set(-0.02, dashY - 0.062, dashZ - 0.072);
  dashGroup.add(consoleBase);
  // Fluted vertical chrome ribs framing the center console (signature 1950s ribbed brightwork!)
  for (const rx of [-0.148, -0.132, 0.092, 0.108]) {
    addBox(dashGroup, 0.007, 0.275, 0.014, chrome, rx, dashY - 0.062, dashZ - 0.148);
  }
  // Horizontal fluted chrome drum accent bar across lower center dash
  const fluteCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 20), chrome);
  fluteCyl.rotation.z = Math.PI / 2;
  fluteCyl.position.set(-0.02, dashY - 0.076, dashZ - 0.140);
  dashGroup.add(fluteCyl);
  for (let r = -4; r <= 4; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0028, 8, 18), darkAnodized);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(-0.02 + r * 0.026, dashY - 0.076, dashZ - 0.140);
    dashGroup.add(ring);
  }

  // Twin vertical sculpted mirror-chrome louvered air vents above fluted drum
  for (const vx of [-0.072, 0.032]) {
    addBox(dashGroup, 0.074, 0.118, 0.022, chrome, vx, dashY + 0.016, dashZ - 0.148);
    addBox(dashGroup, 0.058, 0.102, 0.026, darkAnodized, vx, dashY + 0.016, dashZ - 0.150);
    for (let s = -3; s <= 3; s++) {
      addBox(dashGroup, 0.054, 0.0045, 0.014, chrome, vx, dashY + 0.016 + s * 0.013, dashZ - 0.162);
    }
    addBox(dashGroup, 0.008, 0.026, 0.014, chrome, vx, dashY + 0.016, dashZ - 0.166);
  }

  // Recessed backlit 1954 AM Tube Radio with chrome bezel below fluted brightwork
  addBox(dashGroup, 0.222, 0.082, 0.022, chrome, -0.02, dashY - 0.148, dashZ - 0.146);
  addBox(dashGroup, 0.208, 0.070, 0.024, darkAnodized, -0.02, dashY - 0.148, dashZ - 0.148);
  const radioCanvas = document.createElement('canvas');
  radioCanvas.width = 512; radioCanvas.height = 128;
  const rCtx = radioCanvas.getContext('2d')!;
  const rGrad = rCtx.createLinearGradient(0, 0, 0, 128);
  rGrad.addColorStop(0, '#181109'); rGrad.addColorStop(0.5, '#2b1e10'); rGrad.addColorStop(1, '#120d07');
  rCtx.fillStyle = rGrad; rCtx.fillRect(0, 0, 512, 128);
  rCtx.strokeStyle = '#d9b46a'; rCtx.lineWidth = 4; rCtx.strokeRect(6, 6, 500, 116);
  rCtx.fillStyle = '#f5d488'; rCtx.font = 'bold 28px Georgia, serif'; rCtx.textAlign = 'center';
  for (let i = 0; i < 6; i++) rCtx.fillText(String(55 + i * 20), 54 + i * 80, 52);
  rCtx.fillStyle = '#c89b52';
  for (let x = 36; x <= 476; x += 14) rCtx.fillRect(x, 70, 3, x % 70 === 0 ? 28 : 16);
  rCtx.fillStyle = '#e8452a'; rCtx.fillRect(272, 20, 6, 88);
  const radioTex = new THREE.CanvasTexture(radioCanvas);
  radioTex.colorSpace = THREE.SRGBColorSpace;
  const radioGlowMat = new THREE.MeshStandardMaterial({
    map: radioTex, emissive: 0xffc86a, emissiveMap: radioTex, emissiveIntensity: 0.32, roughness: 0.18,
  });
  const radioFace = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.036), radioGlowMat);
  radioFace.position.set(-0.02, dashY - 0.136, dashZ - 0.162);
  radioFace.rotation.y = Math.PI;
  dashGroup.add(radioFace);

  // 5 pearl-ivory preset buttons & twin knurled chrome knobs
  for (let i = -2; i <= 2; i++) {
    addBox(dashGroup, 0.020, 0.013, 0.018, ivory, -0.02 + i * 0.028, dashY - 0.170, dashZ - 0.159);
  }
  const knobGeo = new THREE.CylinderGeometry(0.013, 0.015, 0.024, 16);
  knobGeo.rotateX(Math.PI / 2);
  for (const kx of [-0.112, 0.072]) {
    const k = new THREE.Mesh(knobGeo, chrome);
    k.position.set(kx, dashY - 0.148, dashZ - 0.164);
    dashGroup.add(k);
  }

  // Passenger pearl-ivory glovebox door with chrome lock cylinder & chrome pull
  const passX = -cabin.seatX - 0.06;
  const gloveDoor = new THREE.Mesh(roundedBarGeo(0.36, 0.13, 0.024, 0.012), leatherCream);
  gloveDoor.position.set(passX, dashY - 0.135, dashZ - 0.095);
  dashGroup.add(gloveDoor);
  const gloveLock = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 16), chrome);
  gloveLock.rotation.x = Math.PI / 2;
  gloveLock.position.set(passX + 0.10, dashY - 0.095, dashZ - 0.110);
  dashGroup.add(gloveLock);
  // Passenger horizontal chrome vent bezel
  addBox(dashGroup, 0.14, 0.036, 0.020, chrome, passX - 0.03, dashY - 0.13, dashZ - 0.109);
  addBox(dashGroup, 0.128, 0.026, 0.022, darkAnodized, passX - 0.03, dashY - 0.13, dashZ - 0.111);
  for (let i = -1; i <= 1; i++) addBox(dashGroup, 0.122, 0.004, 0.012, chrome, passX - 0.03, dashY - 0.13 + i * 0.008, dashZ - 0.121);

  // ---------- 5. Iconic 1950s Two-Tone Bakelite & Twin-Spoke Mirror-Chrome Steering Wheel ----------
  const colY = dashY - 0.168;
  const colZ = dashZ - 0.255;
  // Pearl-ivory painted steering column tube + chrome collar ring (authentic 1950s styling!)
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.36, 18), ivory);
  column.rotation.x = Math.PI / 2 - 0.30;
  column.position.set(cabin.seatX, colY + 0.04, colZ + 0.14);
  const colRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 10, 24), chrome);
  colRing.position.set(cabin.seatX, colY + 0.056, colZ + 0.025);
  colRing.rotation.x = -0.30;
  dashGroup.add(column, colRing);

  // Slim chrome turn signal stalk (left / +x)
  const turnStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0055, 0.15, 10), chrome);
  turnStalk.rotation.z = -Math.PI / 2 + 0.20;
  turnStalk.position.set(cabin.seatX + 0.085, colY + 0.048, colZ + 0.055);
  const stalkTip = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), bakelite);
  stalkTip.position.set(cabin.seatX + 0.16, colY + 0.062, colZ + 0.055);
  dashGroup.add(turnStalk, stalkTip);

  // 3-on-the-tree mirror-chrome column gearshift lever with classic black bakelite teardrop knob (right / -x)
  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(cabin.seatX - 0.03, colY + 0.048, colZ + 0.055);
  const shiftRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.22, 10), chrome);
  shiftRod.rotation.z = Math.PI / 2 - 0.26;
  shiftRod.position.set(-0.098, 0.028, -0.02);
  const shiftKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.010, 0.044, 14), bakelite);
  shiftKnob.rotation.z = Math.PI / 2 - 0.26;
  shiftKnob.position.set(-0.205, 0.058, -0.02);
  shifterPivot.add(shiftRod, shiftKnob);
  dashGroup.add(shifterPivot);

  const wheelTilt = new THREE.Group();
  wheelTilt.position.set(cabin.seatX, colY + 0.048, colZ - 0.02);
  wheelTilt.rotation.x = -0.32;
  dashGroup.add(wheelTilt);

  const wheelPivot = new THREE.Group();
  wheelTilt.add(wheelPivot);

  // Authentic 1950s slender two-tone steering wheel: body-color glossy top/bottom arcs + pearl-ivory left/right grips + chrome ferrules!
  const rimR = 0.190;
  const tubeR = 0.0132;
  // Pearl-ivory continuous inner rim base
  const rimIvory = new THREE.Mesh(new THREE.TorusGeometry(rimR, tubeR, 18, 56), ivory);
  // Glossy body-painted top & bottom curved bakelite inlay arcs (matching IMG_1447!)
  const topArc = new THREE.Mesh(new THREE.TorusGeometry(rimR, tubeR + 0.0007, 16, 28, Math.PI * 0.56), dashPaint);
  topArc.rotation.z = Math.PI * 0.22;
  const botArc = new THREE.Mesh(new THREE.TorusGeometry(rimR, tubeR + 0.0007, 16, 28, Math.PI * 0.56), dashPaint);
  botArc.rotation.z = Math.PI * 1.22;
  wheelPivot.add(rimIvory, topArc, botArc);

  // 4 mirror-chrome ferrule collars where body-color arcs meet pearl-ivory side grips
  for (const fa of [Math.PI * 0.22, Math.PI * 0.78, Math.PI * 1.22, Math.PI * 1.78]) {
    const fer = new THREE.Mesh(new THREE.TorusGeometry(rimR, tubeR + 0.0018, 10, 6, 0.045), chrome);
    fer.rotation.z = fa - 0.022;
    wheelPivot.add(fer);
  }

  // Sweeping lower chrome half-ring horn bar + sculpted chrome center crest medallion
  const hornRing = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.62, 0.0052, 10, 32, Math.PI * 1.15), chrome);
  hornRing.rotation.z = Math.PI * 0.925;
  hornRing.position.z = -0.018;

  const hubOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.044, 28), chrome);
  hubOuter.rotation.x = Math.PI / 2;
  const hubBezel = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.006, 12, 28), chrome);
  hubBezel.position.z = -0.022;
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.048, 24), dashPaint);
  crest.rotation.x = Math.PI / 2;
  const crestStar = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0032, 8, 20), chrome);
  crestStar.position.z = -0.025;
  wheelPivot.add(hornRing, hubOuter, hubBezel, crest, crestStar);

  // Sweeping Twin Horizontal Mirror-Chrome Art-Deco Spokes with inlaid dark accent flutes (authentic 1950s Detroit/Italian style!)
  for (const sgn of [-1, 1]) {
    const spGrp = new THREE.Group();
    const spMain = new THREE.Mesh(new THREE.BoxGeometry(rimR - 0.045, 0.030, 0.011), chrome);
    spMain.position.set(sgn * (rimR * 0.50), 0, -0.006);
    const spInlay = new THREE.Mesh(new THREE.BoxGeometry(rimR - 0.062, 0.011, 0.013), darkAnodized);
    spInlay.position.set(sgn * (rimR * 0.50), 0, -0.007);
    const spRib = new THREE.Mesh(new THREE.BoxGeometry(rimR - 0.062, 0.0035, 0.015), chrome);
    spRib.position.set(sgn * (rimR * 0.50), 0, -0.008);
    spGrp.add(spMain, spInlay, spRib);
    wheelPivot.add(spGrp);
  }

  // Sculpted Vintage Perforated Leather Driving Gloves + Tailored Jacket Forearms (curving smoothly out of frame!)
  const fpHands = new THREE.Group();
  fpHands.visible = false;
  for (const side of [-1, 1]) {
    const handAngle = side > 0 ? Math.PI * 0.14 : Math.PI * 0.86;
    const hx = Math.cos(handAngle) * rimR;
    const hy = Math.sin(handAngle) * rimR;
    const hGroup = new THREE.Group();
    hGroup.position.set(hx, hy, -0.010);
    hGroup.rotation.z = side * -0.32;

    // Sculpted gloved back-of-hand & palm wrapping smoothly over rim
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.037, 16, 12), gloveLeather);
    palm.scale.set(1.06, 0.74, 1.24);
    palm.position.set(side * 0.014, 0.006, -0.020);
    // Terracotta leather knuckle bolster strip
    const knStrip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.020), gloveAccent);
    knStrip.position.set(side * 0.008, 0.020, -0.005);
    knStrip.rotation.z = -side * 0.08;

    // 4 articulated two-segment curved gloved fingers gripping cleanly around the leather rim
    for (let f = 0; f < 4; f++) {
      const fx = (-0.020 + f * 0.0135) * side + side * 0.004;
      const flen = (f === 1 || f === 2) ? 0.026 : 0.021;
      const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, flen, 6, 8), gloveLeather);
      prox.position.set(fx, 0.020 - f * 0.0012, 0.009);
      prox.rotation.x = Math.PI * 0.36;
      const dist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0070, flen * 0.8, 6, 8), f === 1 ? gloveAccent : gloveLeather);
      dist.position.set(fx, 0.009 - f * 0.0012, 0.024);
      dist.rotation.x = Math.PI * 0.82;
      hGroup.add(prox, dist);
    }

    // Gloved thumb tucked along inner rim
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.026, 6, 8), gloveLeather);
    thumb.position.set(-side * 0.024, -0.005, -0.012);
    thumb.rotation.set(0.32, 0, side * 0.82);

    // Stitched leather glove cuff & wrist strap
    const cuffStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.033, 0.046, 16), gloveLeather);
    cuffStrap.rotation.x = Math.PI / 2;
    cuffStrap.position.set(side * 0.020, -0.014, -0.055);
    const snapBand = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0042, 8, 18), gloveAccent);
    snapBand.position.set(side * 0.020, -0.014, -0.066);

    // Smooth curved jacket forearm tube sweeping naturally out of camera view
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.022, -0.018, -0.070),
      new THREE.Vector3(side * 0.055, -0.055, -0.18),
      new THREE.Vector3(side * 0.135, -0.135, -0.36),
    ]);
    const forearm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.042, 14, false), jacketMat);

    hGroup.add(palm, knStrip, thumb, cuffStrap, snapBand, forearm);
    fpHands.add(hGroup);
  }
  wheelPivot.add(fpHands);

  // ---------- 6. Contoured A-Pillars, Sealed Woven Headliner & LIVE Rear-View Mirror ----------
  const pillarH = cabin.roofY - dashY;
  for (const side of [-1, 1]) {
    const px = side * (cabin.halfW - 0.01);
    const pCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px, dashY - 0.02, dashZ + 0.16),
      new THREE.Vector3(px * 0.96, dashY + pillarH * 0.52, dashZ + 0.04),
      new THREE.Vector3(px * 0.88, cabin.roofY + 0.01, dashZ - 0.10),
    ]);
    const pillar = new THREE.Mesh(new THREE.TubeGeometry(pCurve, 10, 0.040, 10, false), darkLeather);
    root.add(pillar);
    // Subtle inner light-grey suede pillar trim liner
    const trimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px - side * 0.018, dashY + 0.01, dashZ + 0.14),
      new THREE.Vector3(px * 0.94 - side * 0.014, dashY + pillarH * 0.52, dashZ + 0.02),
      new THREE.Vector3(px * 0.86 - side * 0.010, cabin.roofY, dashZ - 0.11),
    ]);
    const pTrim = new THREE.Mesh(new THREE.TubeGeometry(trimCurve, 10, 0.024, 8, false), headliner);
    root.add(pTrim);
  }

  const fpRoofGroup = new THREE.Group();
  fpRoofGroup.visible = false;
  if (!cabin.isOpenTop) {
    // Sleek raised woven cloth headliner brow (opens wide panoramic windshield while sealing top cleanly!)
    const headerBrow = new THREE.Mesh(roundedBarGeo(W * 0.96, 0.052, 0.20, 0.020), headliner);
    headerBrow.position.set(0, cabin.roofY + 0.014, dashZ - 0.11);
    fpRoofGroup.add(headerBrow);
    addBox(fpRoofGroup, W * 0.92, 0.036, cabinLen * 0.84, headliner, 0, cabin.roofY + 0.024, cabinMidZ - 0.06);
    // Slim dark rubber windshield top gasket
    addBox(fpRoofGroup, W * 0.92, 0.014, 0.020, rubber, 0, cabin.roofY - 0.014, dashZ - 0.02);
  }
  root.add(fpRoofGroup);

  // Sculpted Rear-View Mirror with LIVE HDR RearMirror RenderTarget Reflection (positioned cleanly in front of housing!)
  const mirX = -0.03;
  const mirY = cabin.isOpenTop ? cabin.roofY - 0.04 : cabin.roofY - 0.088;
  const mirZ = dashZ - 0.05;
  // Angled dark stalk rising cleanly from the upper header
  const mirStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.095, 10), darkAnodized);
  mirStalk.rotation.set(0.26, 0, -0.35);
  mirStalk.position.set(mirX - 0.022, mirY + 0.048, mirZ + 0.016);
  root.add(mirStalk);
  // Rounded dark-anodized housing (total half-depth = 0.012 + 0.0055 bevel = 0.0175)
  const mirHousing = new THREE.Mesh(roundedBarGeo(0.245, 0.072, 0.022, 0.010), darkAnodized);
  mirHousing.position.set(mirX, mirY, mirZ);
  root.add(mirHousing);
  // Thin bright chrome bezel lip framing the mirror glass
  const mirFrame = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.062, 0.004), chrome);
  mirFrame.position.set(mirX, mirY, mirZ - 0.0185);
  root.add(mirFrame);
  // Live mirror glass plane positioned 3.5mm CLEAR IN FRONT of beveled housing (-0.0215) with horizontally mirrored & upright UVs!
  const mirGeo = new THREE.PlaneGeometry(0.222, 0.054);
  const mUV = mirGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < mUV.count; i++) {
    mUV.setX(i, 1 - mUV.getX(i));
    mUV.setY(i, 1 - mUV.getY(i));
  }
  mUV.needsUpdate = true;
  const mirFace = new THREE.Mesh(mirGeo, mirrorMat);
  mirFace.position.set(mirX, mirY, mirZ - 0.0215);
  mirFace.rotation.y = Math.PI;
  root.add(mirFace);

  // ---------- 7. Working Twin Chrome Windshield Wipers ----------
  const makeWiper = (x: number) => {
    const piv = new THREE.Group();
    piv.position.set(x, cabin.sillY + 0.022, cabin.windZ + 0.03);
    const tilt = new THREE.Group();
    tilt.rotation.x = -0.38;
    const armLen = Math.min(0.36, pillarH * 0.72);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.010, armLen, 0.009), darkAnodized);
    arm.position.set(0, armLen * 0.5, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.015, armLen * 0.85, 0.016), rubber);
    blade.position.set(0, armLen * 0.65, -0.006);
    tilt.add(arm, blade);
    piv.add(tilt);
    piv.rotation.z = -1.16;
    root.add(piv);
    return piv;
  };
  const wiperL = makeWiper(cabin.seatX * 0.72);
  const wiperR = makeWiper(-cabin.seatX * 0.52);

  // ---------- 8. Two-Tone 1954 Pleated Leather Bench Seats ----------
  const seatH = Math.max(0.22, (cabin.sillY - flY) * 0.36);
  const seatBaseY = flY + seatH * 0.5;
  const frontZ = cabin.seatZ;
  addBox(root, W * 0.88, seatH, 0.52, saddleLeather, 0, seatBaseY, frontZ);
  addBox(root, W * 0.86, 0.04, 0.14, leatherCream, 0, seatBaseY + seatH * 0.5, frontZ + 0.16);
  addBox(root, W * 0.88, 0.56, 0.14, saddleLeather, 0, seatBaseY + 0.34, frontZ - 0.24, -0.16);
  addBox(root, W * 0.86, 0.14, 0.15, leatherCream, 0, seatBaseY + 0.52, frontZ - 0.26, -0.16);
  if (!cabin.isTruckOrVan && cabin.rearZ < frontZ - 0.75) {
    const rz = cabin.rearZ + 0.32;
    addBox(root, W * 0.86, seatH, 0.48, saddleLeather, 0, seatBaseY, rz);
    addBox(root, W * 0.86, 0.54, 0.14, saddleLeather, 0, seatBaseY + 0.33, rz - 0.22, -0.15);
  }

  // ---------- 9. Molded Leather Interior Door Cards ----------
  const doorLen = Math.max(0.75, cabin.doorZFront - cabin.doorZRear);
  const doorH = Math.max(0.45, cabin.sillY - flY);
  const makeDoorCard = (side: 1 | -1) => {
    const card = new THREE.Group();
    const inX = -side * 0.07;
    const midZ = -doorLen * 0.5;
    addBox(card, 0.045, doorH * 0.92, doorLen * 0.94, saddleLeather, inX, 0.0, midZ);
    addBox(card, 0.055, 0.07, doorLen * 0.94, darkLeather, inX, doorH * 0.44, midZ);
    addBox(card, 0.06, 0.016, doorLen * 0.92, chrome, inX, doorH * 0.24, midZ);
    addBox(card, 0.085, 0.065, 0.34, saddleLeather, inX - side * 0.03, 0.03, midZ - 0.04);
    addBox(card, 0.03, 0.022, 0.11, chrome, inX - side * 0.035, 0.18, midZ + 0.14);
    addBox(card, 0.03, 0.08, 0.02, chrome, inX - side * 0.035, 0.12, midZ + 0.26, 0.4);
    addBox(card, 0.035, 0.025, 0.13, chrome, side * 0.035, 0.22, midZ - doorLen * 0.32);
    return card;
  };
  const doorCardL = makeDoorCard(1);
  const doorCardR = makeDoorCard(-1);

  // ---------- 10. Modeled Carpeted Trunk Bay + Spare Tire + Live 3D Stashed Items ----------
  const trunkBay = new THREE.Group();
  trunkBay.name = 'trunkBay';
  const trunkLampMat = new THREE.MeshStandardMaterial({
    color: 0xffecc0, emissive: 0xffc66e, emissiveIntensity: 0, roughness: 0.3,
  });
  const trunkProps = new THREE.Group();
  trunkProps.name = 'trunkProps';

  const tLen = Math.max(0.55, cabin.trunkZFront - cabin.trunkZRear);
  const tMidZ = (cabin.trunkZFront + cabin.trunkZRear) * 0.5;
  const tW = Math.max(0.95, cabin.halfW * 1.45);
  const tFloorY = Math.max(flY + 0.08, cabin.trunkDeckY - 0.44);
  const tWallH = Math.max(0.28, cabin.trunkDeckY - tFloorY);

  if (cabin.hasTrunk) {
    addBox(trunkBay, tW, 0.04, tLen, carpet, 0, tFloorY, tMidZ);
    addBox(trunkBay, tW, tWallH, 0.04, carpet, 0, tFloorY + tWallH * 0.5, cabin.trunkZFront - 0.02);
    addBox(trunkBay, tW, tWallH * 0.65, 0.04, darkLeather, 0, tFloorY + tWallH * 0.32, cabin.trunkZRear + 0.02);
    addBox(trunkBay, 0.04, tWallH, tLen, carpet, tW * 0.5, tFloorY + tWallH * 0.5, tMidZ);
    addBox(trunkBay, 0.04, tWallH, tLen, carpet, -tW * 0.5, tFloorY + tWallH * 0.5, tMidZ);
    const spare = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 10, 22), rubber);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(tW * 0.28, tFloorY + 0.09, cabin.trunkZFront - 0.28);
    trunkBay.add(spare);
    addBox(trunkBay, 0.28, 0.12, 0.14, IM('jackRed', () => new THREE.MeshStandardMaterial({ color: 0x8f1d18, roughness: 0.45, metalness: 0.4 })), -tW * 0.3, tFloorY + 0.08, cabin.trunkZFront - 0.16);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.05), trunkLampMat);
    lamp.position.set(0, cabin.trunkDeckY - 0.04, cabin.trunkZFront - 0.08);
    trunkBay.add(lamp);

    trunkProps.position.set(0, tFloorY + 0.03, tMidZ);
    trunkBay.add(trunkProps);
  }
  root.add(trunkBay);

  // ---------- High-DPI 1024x384 Classic 1950s Obsidian & Fluted-Chrome Instrument Renderer ----------
  let lastDashKey = '';
  const drawDial = (
    cx: number, cy: number, r: number,
    frac: number, minA: number, maxA: number,
    label: string, maxVal: number, ticks: number, lit: number, warn = false,
  ) => {
    const g = gCtx;
    g.save();
    // Deep satin-charcoal recessed 1950s instrument cup (matching IMG_1447!)
    const bg = g.createRadialGradient(cx, cy - r * 0.22, r * 0.08, cx, cy, r);
    bg.addColorStop(0, lit > 0.3 ? '#262d34' : '#1f2328');
    bg.addColorStop(0.78, '#14171b');
    bg.addColorStop(1, '#090b0e');
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = bg; g.fill();
    g.lineWidth = 7; g.strokeStyle = '#cfd5dc'; g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.beginPath(); g.arc(cx, cy, r - 9, 0, Math.PI * 2); g.stroke();

    // Fine calibrated silver-ivory ticks & crisp vintage numerals
    for (let i = 0; i <= ticks; i++) {
      const a = minA + (maxA - minA) * (i / ticks);
      const major = i % 2 === 0;
      const inRed = warn && i >= ticks - 2;
      g.strokeStyle = inRed ? '#f0442c' : (lit > 0.3 ? '#f7eed4' : '#dce2e8');
      g.lineWidth = major ? 4.5 : 2.2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      g.lineTo(cx + Math.cos(a) * (r - (major ? 29 : 19)), cy + Math.sin(a) * (r - (major ? 29 : 19)));
      g.stroke();
      if (major && maxVal > 0 && r > 110) {
        const val = Math.round((i / ticks) * maxVal);
        g.fillStyle = inRed ? '#ff583a' : (lit > 0.3 ? '#fff3d4' : '#e6ebf0');
        g.font = 'bold 22px Georgia, serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(val), cx + Math.cos(a) * (r - 49), cy + Math.sin(a) * (r - 49));
      }
    }
    g.fillStyle = lit > 0.3 ? '#e8d8b0' : '#b2bcc6';
    g.font = `bold ${Math.round(r * 0.21)}px Georgia, serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, cx, cy + r * 0.56);

    // Slim illuminated ivory-white/crimson 1954 needle
    const na = minA + (maxA - minA) * THREE.MathUtils.clamp(frac, 0, 1);
    g.save();
    g.translate(cx, cy); g.rotate(na);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.beginPath(); g.moveTo(-22, 2); g.lineTo(r - 18, 4); g.lineTo(r - 18, 6); g.lineTo(-22, 8); g.closePath(); g.fill();
    g.fillStyle = '#f2482c';
    g.beginPath(); g.moveTo(-24, -4.2); g.lineTo(r - 16, -1.5); g.lineTo(r - 16, 1.5); g.lineTo(-24, 4.2); g.closePath(); g.fill();
    g.restore();

    // Mirror-chrome central needle boss
    g.beginPath(); g.arc(cx, cy, r * 0.14, 0, Math.PI * 2); g.fillStyle = '#cfd6de'; g.fill();
    g.beginPath(); g.arc(cx, cy, r * 0.08, 0, Math.PI * 2); g.fillStyle = '#24282e'; g.fill();
    g.restore();
  };

  let wiperPhase = 0;
  const updateDashboard = (mph: number, fuelFrac: number, temp: number, engine: number, lightsOn: boolean, radioOn: boolean, gear: 'P' | 'R' | 'D') => {
    const lit = lightsOn ? 1 : 0;
    const key = `${Math.round(mph)}|${Math.round(fuelFrac * 40)}|${Math.round(temp * 20)}|${engine < 45 ? 1 : 0}|${lit}|${gear}`;
    radioGlowMat.emissiveIntensity = radioOn ? (lightsOn ? 1.55 : 0.85) : 0.18;
    shifterPivot.rotation.x = gear === 'R' ? -0.32 : gear === 'D' ? 0.26 : 0;
    if (key === lastDashKey) return;
    lastDashKey = key;

    const g = gCtx;
    // Brushed horizontal-ribbed chrome instrument fascia backplate (straight out of IMG_1447!)
    const gr = g.createLinearGradient(0, 0, 0, 384);
    gr.addColorStop(0, '#c8cfd6'); gr.addColorStop(0.5, '#8a929b'); gr.addColorStop(1, '#bcc3cb');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 384);
    for (let y = 14; y < 372; y += 12) {
      g.fillStyle = y % 24 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(18,22,28,0.28)';
      g.fillRect(14, y, 996, 4);
    }
    g.strokeStyle = '#181b20'; g.lineWidth = 10; g.strokeRect(5, 5, 1014, 374);

    // Left dial: FUEL
    drawDial(192, 198, 108, fuelFrac, Math.PI * 0.78, Math.PI * 2.22, 'FUEL', 0, 6, lit, fuelFrac < 0.18);
    g.fillStyle = fuelFrac < 0.18 ? '#ff3a28' : '#3a221c';
    g.beginPath(); g.arc(192, 290, 9, 0, Math.PI * 2); g.fill();

    // Center oversized Speedometer (0..120 MPH)
    drawDial(512, 192, 152, Math.min(1, mph / 120), Math.PI * 0.75, Math.PI * 2.25, `${gear} · MPH`, 120, 12, lit, true);
    g.fillStyle = '#0c0e11';
    g.fillRect(456, 224, 112, 34);
    g.strokeStyle = '#9aa3ad'; g.lineWidth = 2; g.strokeRect(456, 224, 112, 34);
    g.fillStyle = '#f5ecd8';
    g.font = 'bold 24px monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(Math.round(mph)).padStart(3, '0'), 512, 242);
    g.fillStyle = lightsOn ? '#4da8ff' : '#1b2633';
    g.beginPath(); g.arc(512, 92, 8, 0, Math.PI * 2); g.fill();

    // Right dial: TEMP & OIL
    drawDial(832, 198, 108, temp, Math.PI * 0.78, Math.PI * 2.22, 'TEMP', 0, 6, lit, temp > 0.85);
    g.fillStyle = (temp > 0.85 || engine < 45) ? '#ff2a1f' : '#3a1c1a';
    g.beginPath(); g.arc(832, 290, 9, 0, Math.PI * 2); g.fill();

    gaugeMat.emissiveIntensity = lightsOn ? 0.92 : 0.42;
    gaugeTex.needsUpdate = true;
  };

  updateDashboard(0, 0.75, 0.3, 100, false, false, 'P');

  const updateWipers = (dt: number, precip: number) => {
    if (precip > 0.05) {
      wiperPhase += dt * (2.4 + precip * 3.2);
      const sweep = -1.16 + (0.5 - 0.5 * Math.cos(wiperPhase)) * 1.48;
      wiperL.rotation.z = sweep;
      wiperR.rotation.z = sweep;
    } else {
      wiperL.rotation.z += (-1.16 - wiperL.rotation.z) * Math.min(1, dt * 6);
      wiperR.rotation.z += (-1.16 - wiperR.rotation.z) * Math.min(1, dt * 6);
    }
    return wiperL.rotation.z;
  };

  const syncTrunkItems = (items: Record<string, number>) => {
    while (trunkProps.children.length) trunkProps.remove(trunkProps.children[0]);
    const steel = IM('gunSteel', () => new THREE.MeshStandardMaterial({ color: 0x2a2d32, roughness: 0.3, metalness: 0.88 }));
    const walnut = IM('walnut', () => new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.72, metalness: 0.04 }));
    const batWood = IM('batWood', () => new THREE.MeshStandardMaterial({ color: 0xc29864, roughness: 0.55, metalness: 0.04 }));
    const jerryRed = IM('jerryRed', () => new THREE.MeshStandardMaterial({ color: 0xb0221c, roughness: 0.42, metalness: 0.45 }));
    const brass = IM('brass', () => new THREE.MeshStandardMaterial({ color: 0xcfa44a, roughness: 0.25, metalness: 0.9 }));
    const canvasBag = IM('canvasBag', () => new THREE.MeshStandardMaterial({ color: 0x424a38, roughness: 0.9, metalness: 0.0 }));

    if ((items.revolver || 0) > 0) {
      const gun = new THREE.Group();
      addBox(gun, 0.16, 0.028, 0.025, steel, 0.05, 0.04, 0);
      addBox(gun, 0.05, 0.042, 0.036, steel, -0.02, 0.032, 0);
      addBox(gun, 0.045, 0.08, 0.028, walnut, -0.06, -0.005, 0, 0, 0, 0.35);
      gun.position.set(-0.08, 0.02, -0.06);
      gun.rotation.set(Math.PI / 2, 0.35, 0);
      trunkProps.add(gun);
    }
    if ((items.bat || 0) > 0) {
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.015, 0.78, 10), batWood);
      bat.rotation.z = Math.PI / 2;
      bat.rotation.y = 0.25;
      bat.position.set(0.02, 0.035, 0.12);
      trunkProps.add(bat);
    }
    if ((items.jerrycan || 0) > 0) {
      const jc = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.28), jerryRed);
      jc.position.set(-0.22, 0.17, 0.08);
      jc.rotation.y = -0.2;
      trunkProps.add(jc);
    }
    if ((items.knuckles || 0) > 0) {
      const kn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.055), brass);
      kn.position.set(0.14, 0.015, -0.09);
      trunkProps.add(kn);
    }
    if ((items.bandage || 0) > 0 || (items.ammo || 0) > 0 || (items.contraband || 0) > 0) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), canvasBag);
      bag.position.set(0.18, 0.08, 0.04);
      bag.rotation.y = 0.18;
      trunkProps.add(bag);
    }
    if ((items.shovel || 0) > 0) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.85, 8), walnut);
      sh.rotation.z = Math.PI / 2;
      sh.rotation.y = -0.15;
      sh.position.set(0, 0.03, -0.14);
      trunkProps.add(sh);
    }
    if ((items.shotgun || 0) > 0) {
      const sg = new THREE.Group();
      addBox(sg, 0.24, 0.05, 0.036, walnut, -0.26, 0.02, 0, 0, 0, -0.14);
      addBox(sg, 0.16, 0.055, 0.04, steel, -0.06, 0.032, 0);
      addBox(sg, 0.48, 0.022, 0.022, steel, 0.24, 0.048, 0);
      addBox(sg, 0.36, 0.02, 0.02, steel, 0.18, 0.026, 0);
      addBox(sg, 0.14, 0.034, 0.034, walnut, 0.18, 0.022, 0);
      sg.position.set(-0.02, 0.03, 0.02);
      sg.rotation.set(Math.PI / 2, -0.18, 0);
      trunkProps.add(sg);
    }
    if ((items.tommy || 0) > 0) {
      const smg = new THREE.Group();
      addBox(smg, 0.22, 0.055, 0.038, walnut, -0.24, 0.015, 0, 0, 0, -0.12);
      addBox(smg, 0.22, 0.055, 0.042, steel, -0.02, 0.035, 0);
      addBox(smg, 0.24, 0.024, 0.024, steel, 0.21, 0.042, 0);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 14), steel);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(0.04, -0.025, 0);
      smg.add(drum);
      addBox(smg, 0.032, 0.085, 0.03, walnut, 0.14, -0.01, 0, 0, 0, 0.2);
      smg.position.set(0.05, 0.04, -0.08);
      smg.rotation.set(Math.PI / 2, 0.28, 0);
      trunkProps.add(smg);
    }
  };

  void quality;
  return {
    root,
    wheelPivot,
    fpHands,
    shifterPivot,
    wiperL,
    wiperR,
    doorCardL,
    doorCardR,
    trunkBay,
    trunkProps,
    trunkLampMat,
    radioGlowMat,
    mirrorMat,
    setFirstPerson: (fp: boolean) => {
      fpHands.visible = fp;
      fpRoofGroup.visible = fp;
      mirrorMat.map = mirrorUniforms.tMirror.value;
      mirrorMat.needsUpdate = true;
    },
    setPaintColor: (hex: number) => {
      dashPaint.color.setHex(hex);
    },
    updateDashboard,
    updateWipers,
    syncTrunkItems,
    dispose: () => {
      gaugeTex.dispose();
      radioTex.dispose();
      gaugeMat.dispose();
      radioGlowMat.dispose();
      mirrorMat.dispose();
      dashPaint.dispose();
      accentPaint.dispose();
      trunkLampMat.dispose();
    },
  };
}
