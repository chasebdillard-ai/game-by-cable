import * as THREE from 'three';

// Hinged car doors, openable trunks with modeled bays & stashed 3D items,
// and detailed 1950s first-person cockpits (live analog gauges, steering wheel + hands,
// column shifter, AM radio, rear-view mirror, sun visors, pleated bench seats, and working wipers).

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
  setFirstPerson: (fp: boolean) => void;
  updateDashboard: (mph: number, fuelFrac: number, temp: number, engine: number, lightsOn: boolean, radioOn: boolean, gear: 'P' | 'R' | 'D') => void;
  updateWipers: (dt: number, precip: number) => void;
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

/** Measure cabin/door/trunk zones and cleanly slice movable doors & trunk lid once per car template. */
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

  // Measure actual window bounding box AND central front windshield bounds for millimeter-accurate FP cockpit alignment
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
      // Measure front windshield specifically from central upper glass vertices (excludes headlights / side trim)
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

  const cabinHalfW = Math.min(halfW * 0.84, Math.max(0.60, (winMaxX - winMinX) * 0.48));
  const sillY = Math.max(wheelR * 1.42, frontWindMinY - 0.02);
  const roofY = isOpenTop ? frontWindMaxY + 0.08 : Math.max(frontWindMaxY + 0.07, Math.min(H - 0.06, winMaxY + 0.06));
  const windZ = frontWindZ;
  const rearZ = isOpenTop ? Math.min(winMinZ - 0.75, -0.55) : winMinZ;
  const floorY = Math.max(0.32, wheelR * 1.02);

  // Align dashboard right under windshield base and driver eye cleanly behind steering wheel so glowing dials, wheel & hands are framed crisply
  const dashZ = windZ - 0.04;
  const seatZ = windZ - (isTruckOrVan ? 0.68 : 0.78);
  const seatX = Math.min(0.36, cabinHalfW * 0.46);
  const seatY = THREE.MathUtils.lerp(frontWindMinY, frontWindMaxY, isOpenTop ? 0.60 : 0.56);

  const doorZFront = Math.min(wheelZ - wheelR * 1.02, windZ + 0.24);
  const doorZRear = Math.max(wheelZr + wheelR * 0.82, seatZ - 0.54);

  // Trunk zone sits behind the cabin rear glass down to the rear bumper lip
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
  const offsets = [zero, doorHingeL, doorHingeR, trunkHinge];

  // Bucket 0 = static body, 1 = left (+x driver) door, 2 = right (-x pass) door, 3 = trunk lid, -1 = hollowed cabin wall/deck
  const doorInnerX = halfW * 0.68;
  const doorMinY = Math.max(0.28, wheelR * 0.88);
  const doorMaxY = roofY - 0.04;

  const classifyBody = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): number => {
    // Hollow out opaque inner-shell body & cowl/deck triangles sitting inside the cockpit box
    // (between floorY and roofY, rearZ and windZ) so gauges, wheel & windshield are 100% unobstructed.
    if (
      Math.abs(cx) < cabinHalfW * 0.96
      && cy > floorY + 0.08
      && cy < roofY - 0.07
      && cz > rearZ + 0.05
      && cz < windZ + 0.04
      && sy < 0.62
    ) {
      return -1;
    }
    // Also remove any thin horizontal upper-cowl shelf protruding behind the windshield base into the dash area
    if (
      Math.abs(cx) < cabinHalfW * 0.98
      && cy > frontWindMinY - 0.24
      && cy < frontWindMaxY + 0.02
      && cz > seatZ - 0.35
      && cz < windZ + 0.08
      && sy < 0.26
    ) {
      return -1;
    }
    // Keep very large exterior sheets (floor pan / full roof) on the main body so nothing tears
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

  const [bodyGeo, doorLBodyGeo, doorRBodyGeo, trunkGeo] = partitionGeometry(bodyGeoSrc, classifyBody, 4, offsets);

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

// ---------- Shared interior material library ----------
const sharedIntMats: Record<string, THREE.Material> = {};
function IM<T extends THREE.Material>(k: string, make: () => T): T {
  return (sharedIntMats[k] ||= make()) as T;
}

/** Build the complete 1950s cockpit, door interior cards, and trunk bay for a vehicle instance. */
export function buildCarCockpit(
  cabin: CabinMetrics,
  paintHex: number,
  secondHex: number,
  bounds: number[][],
  quality: number,
): CarCockpit {
  const root = new THREE.Group();
  root.name = 'carCockpit';

  const chrome = IM('chrome', () => new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.14, metalness: 0.94 }));
  const darkVinyl = IM('darkVinyl', () => new THREE.MeshStandardMaterial({ color: 0x1d1c1b, roughness: 0.78, metalness: 0.04 }));
  const carpet = IM('carpet', () => new THREE.MeshStandardMaterial({ color: 0x181716, roughness: 0.95, metalness: 0.0 }));
  const leatherTan = IM('leatherTan', () => new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.68, metalness: 0.05 }));
  const leatherCream = IM('leatherCream', () => new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.65, metalness: 0.04 }));
  const bakelite = IM('bakelite', () => new THREE.MeshStandardMaterial({ color: 0x151412, roughness: 0.25, metalness: 0.1 }));
  const ivory = IM('ivory', () => new THREE.MeshStandardMaterial({ color: 0xebe3cf, roughness: 0.28, metalness: 0.08 }));
  const headliner = IM('headliner', () => new THREE.MeshStandardMaterial({ color: 0xcfc7b4, roughness: 0.92, metalness: 0.0 }));
  const mirrorGlass = IM('mirrorGlass', () => new THREE.MeshStandardMaterial({ color: 0x506268, roughness: 0.05, metalness: 0.92 }));
  const rubber = IM('rubber', () => new THREE.MeshStandardMaterial({ color: 0x121213, roughness: 0.85, metalness: 0.05 }));
  const dashPaint = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.34, metalness: 0.22 });
  const accentPaint = new THREE.MeshStandardMaterial({ color: secondHex, roughness: 0.55, metalness: 0.08 });
  const skinMat = IM('fpSkin', () => new THREE.MeshStandardMaterial({ color: 0xc99c7c, roughness: 0.62, metalness: 0.0 }));
  const sleeveMat = IM('fpSleeve', () => new THREE.MeshStandardMaterial({ color: 0x26282b, roughness: 0.88, metalness: 0.02 }));
  const cuffMat = IM('fpCuff', () => new THREE.MeshStandardMaterial({ color: 0xe3dfd4, roughness: 0.75, metalness: 0.0 }));

  const W = cabin.halfW * 2;
  const dashY = cabin.sillY + 0.045;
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

  // ---------- 1. Cabin floor, firewall, transmission tunnel & foot pedals ----------
  const cabinLen = Math.max(1.2, dashZ - cabin.rearZ + 0.25);
  const cabinMidZ = (dashZ + cabin.rearZ) * 0.5;
  addBox(root, W * 0.96, 0.05, cabinLen, carpet, 0, flY, cabinMidZ);
  addBox(root, 0.24, 0.14, cabinLen * 0.9, carpet, 0, flY + 0.08, cabinMidZ); // transmission hump
  addBox(root, W * 0.96, dashY - flY, 0.08, darkVinyl, 0, (flY + dashY) * 0.5, dashZ + 0.16); // firewall
  // Hanging metal pedals under driver's side (+x)
  for (const [px, pw, ph] of [[cabin.seatX + 0.14, 0.06, 0.08], [cabin.seatX, 0.09, 0.07], [cabin.seatX - 0.13, 0.045, 0.12]] as const) {
    addBox(root, 0.015, 0.22, 0.015, chrome, px, flY + 0.24, dashZ + 0.06, 0.35);
    addBox(root, pw, ph, 0.018, rubber, px, flY + 0.14, dashZ + 0.02, -0.35);
  }

  // ---------- 2. Sculpted 1950s Steel & Chrome Dashboard ----------
  const dashGroup = new THREE.Group();
  root.add(dashGroup);
  // Painted steel lower fascia
  addBox(dashGroup, W * 0.98, 0.26, 0.28, dashPaint, 0, dashY - 0.11, dashZ + 0.04);
  // Dark anti-glare padded upper dash brow
  addBox(dashGroup, W * 1.0, 0.07, 0.34, darkVinyl, 0, dashY + 0.025, dashZ + 0.06);
  // Hooded binnacle over driver's gauges
  addBox(dashGroup, 0.52, 0.055, 0.24, darkVinyl, cabin.seatX, dashY + 0.06, dashZ - 0.03);
  addBox(dashGroup, 0.52, 0.02, 0.04, chrome, cabin.seatX, dashY + 0.035, dashZ - 0.14);
  // Full-width chrome beltline spear across dashboard
  addBox(dashGroup, W * 0.96, 0.022, 0.025, chrome, 0, dashY - 0.04, dashZ - 0.105);
  addBox(dashGroup, W * 0.96, 0.014, 0.022, chrome, 0, dashY - 0.22, dashZ - 0.105);
  // Chrome defroster vent slats on top of dash
  for (const vx of [-0.32, 0.32]) addBox(dashGroup, 0.22, 0.012, 0.04, darkVinyl, vx, dashY + 0.062, dashZ + 0.13);

  // ---------- 3. LIVE Canvas Analog 1950s Instrument Cluster ----------
  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 512;
  gaugeCanvas.height = 160;
  const gCtx = gaugeCanvas.getContext('2d')!;
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas);
  gaugeTex.colorSpace = THREE.SRGBColorSpace;
  const gaugeMat = new THREE.MeshStandardMaterial({
    map: gaugeTex,
    emissive: 0xffe6b8,
    emissiveMap: gaugeTex,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.1,
  });
  const gaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.145), gaugeMat);
  gaugePanel.position.set(cabin.seatX, dashY - 0.032, dashZ - 0.106);
  gaugePanel.rotation.y = Math.PI;
  dashGroup.add(gaugePanel);

  // Chrome gauge bezel rings standing proud around the 3 dials
  const bezelGeo = new THREE.TorusGeometry(0.058, 0.006, 8, 20);
  const smBezelGeo = new THREE.TorusGeometry(0.041, 0.005, 8, 16);
  const centerBez = new THREE.Mesh(bezelGeo, chrome);
  centerBez.position.set(cabin.seatX, dashY - 0.032, dashZ - 0.109);
  const leftBez = new THREE.Mesh(smBezelGeo, chrome);
  leftBez.position.set(cabin.seatX + 0.145, dashY - 0.035, dashZ - 0.109);
  const rightBez = new THREE.Mesh(smBezelGeo, chrome);
  rightBez.position.set(cabin.seatX - 0.145, dashY - 0.035, dashZ - 0.109);
  dashGroup.add(centerBez, leftBez, rightBez);

  // ---------- 4. Center 1950s AM Radio, Speaker Grille, Ashtray & Glovebox ----------
  // Speaker grille centered on upper dash
  addBox(dashGroup, 0.28, 0.07, 0.02, chrome, 0, dashY - 0.005, dashZ - 0.102);
  // AM radio housing + glowing dial
  addBox(dashGroup, 0.24, 0.105, 0.035, chrome, 0, dashY - 0.125, dashZ - 0.102);
  const radioCanvas = document.createElement('canvas');
  radioCanvas.width = 256; radioCanvas.height = 64;
  const rCtx = radioCanvas.getContext('2d')!;
  rCtx.fillStyle = '#1d160d'; rCtx.fillRect(0, 0, 256, 64);
  rCtx.strokeStyle = '#e8c47a'; rCtx.lineWidth = 2; rCtx.strokeRect(4, 4, 248, 56);
  rCtx.fillStyle = '#f2cc80'; rCtx.font = 'bold 16px Georgia, serif'; rCtx.textAlign = 'center';
  for (let i = 0; i < 6; i++) rCtx.fillText(String(55 + i * 20), 28 + i * 40, 28);
  rCtx.fillStyle = '#c89b52'; for (let x = 20; x <= 236; x += 8) rCtx.fillRect(x, 36, 2, x % 40 === 0 ? 14 : 8);
  rCtx.fillStyle = '#e8452a'; rCtx.fillRect(136, 12, 4, 40); // red tuning needle on WPVR 1340 AM
  const radioTex = new THREE.CanvasTexture(radioCanvas);
  radioTex.colorSpace = THREE.SRGBColorSpace;
  const radioGlowMat = new THREE.MeshStandardMaterial({
    map: radioTex, emissive: 0xffc86a, emissiveMap: radioTex, emissiveIntensity: 0.12, roughness: 0.25,
  });
  const radioFace = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.044), radioGlowMat);
  radioFace.position.set(0, dashY - 0.105, dashZ - 0.121);
  radioFace.rotation.y = Math.PI;
  dashGroup.add(radioFace);
  // 5 chrome radio preset buttons & twin rotary knobs
  for (let i = -2; i <= 2; i++) addBox(dashGroup, 0.024, 0.016, 0.022, ivory, i * 0.032, dashY - 0.15, dashZ - 0.118);
  const knobGeo = new THREE.CylinderGeometry(0.015, 0.017, 0.026, 12);
  knobGeo.rotateX(Math.PI / 2);
  for (const kx of [-0.14, 0.14]) {
    const k = new THREE.Mesh(knobGeo, chrome);
    k.position.set(kx, dashY - 0.125, dashZ - 0.122);
    dashGroup.add(k);
  }
  // Glovebox door on passenger side (-x) with chrome latch & script badge
  const passX = -cabin.seatX;
  addBox(dashGroup, 0.42, 0.15, 0.02, accentPaint, passX, dashY - 0.125, dashZ - 0.104);
  addBox(dashGroup, 0.055, 0.022, 0.025, chrome, passX + 0.12, dashY - 0.08, dashZ - 0.115);

  // ---------- 5. Sculpted 1950s Steering Column, Gearshift, Wheel & FP Hands ----------
  const colY = dashY - 0.13;
  const colZ = dashZ - 0.25;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.36, 12), bakelite);
  column.rotation.x = Math.PI / 2 - 0.32;
  column.position.set(cabin.seatX, colY + 0.04, colZ + 0.14);
  dashGroup.add(column);

  // Turn signal stalk (left / +x)
  const turnStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.16, 8), chrome);
  turnStalk.rotation.z = -Math.PI / 2 + 0.22;
  turnStalk.position.set(cabin.seatX + 0.08, colY + 0.04, colZ + 0.05);
  dashGroup.add(turnStalk);

  // 3-on-the-tree chrome column gearshift lever (right / -x)
  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(cabin.seatX - 0.03, colY + 0.04, colZ + 0.05);
  const shiftRod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.22, 8), chrome);
  shiftRod.rotation.z = Math.PI / 2 - 0.25;
  shiftRod.position.set(-0.1, 0.02, -0.02);
  const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), ivory);
  shiftKnob.position.set(-0.2, 0.045, -0.02);
  shifterPivot.add(shiftRod, shiftKnob);
  dashGroup.add(shifterPivot);

  // Steering wheel hub + rim + chrome horn ring (tilted cleanly toward driver's chest)
  const wheelTilt = new THREE.Group();
  wheelTilt.position.set(cabin.seatX, colY + 0.08, colZ - 0.02);
  wheelTilt.rotation.x = -0.34;
  dashGroup.add(wheelTilt);

  const wheelPivot = new THREE.Group();
  wheelTilt.add(wheelPivot);

  const rimR = 0.195;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.017, 12, 32), bakelite);
  const hornRing = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.58, 0.007, 8, 24), chrome);
  hornRing.position.z = -0.014;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.042, 16), chrome);
  hub.rotation.x = Math.PI / 2;
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.048, 14), new THREE.MeshStandardMaterial({ color: 0x7a1a18, roughness: 0.25, metalness: 0.4 }));
  crest.rotation.x = Math.PI / 2;
  wheelPivot.add(rim, hornRing, hub, crest);
  for (const ang of [-0.18, Math.PI + 0.18, -Math.PI / 2]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(rimR - 0.02, 0.016, 0.012), chrome);
    sp.position.set(Math.cos(ang) * (rimR * 0.5), Math.sin(ang) * (rimR * 0.5), -0.004);
    sp.rotation.z = ang;
    wheelPivot.add(sp);
  }

  // First-person Renzo forearms & sculpted hands gripping the steering wheel at 10-and-2!
  const fpHands = new THREE.Group();
  fpHands.visible = false;
  const knuckleMat = IM('fpKnuckle', () => new THREE.MeshStandardMaterial({ color: 0xb98b6c, roughness: 0.65, metalness: 0.0 }));
  for (const side of [-1, 1]) {
    const handAngle = side > 0 ? Math.PI * 0.16 : Math.PI * 0.84;
    const hx = Math.cos(handAngle) * rimR;
    const hy = Math.sin(handAngle) * rimR;
    const hGroup = new THREE.Group();
    hGroup.position.set(hx, hy, -0.012);
    hGroup.rotation.z = side * -0.45;
    // Rounded sculpted palm wrapping over the outside of the rim
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skinMat);
    palm.scale.set(1.05, 0.78, 1.18);
    palm.position.set(side * 0.010, 0.005, -0.018);
    // 4 individually wrapped capsule fingers curving over the rim top
    for (let f = 0; f < 4; f++) {
      const fx = -0.022 + f * 0.0145;
      const flen = f === 1 || f === 2 ? 0.032 : 0.026;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, flen, 4, 6), f % 2 === 0 ? skinMat : knuckleMat);
      finger.position.set(fx * side + side * 0.004, 0.021 - f * 0.001, 0.012);
      finger.rotation.x = Math.PI * 0.42;
      hGroup.add(finger);
    }
    // Articulated opposable thumb tucked cleanly behind rim
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.026, 4, 6), skinMat);
    thumb.position.set(-side * 0.024, -0.006, -0.010);
    thumb.rotation.set(0.3, 0, side * 0.85);
    // Tapered wrist + crisp white shirt cuff + charcoal wool suit forearm angling toward shoulders
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.029, 0.045, 10), skinMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.set(side * 0.016, -0.012, -0.046);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.042, 12), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.022, -0.020, -0.072);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.054, 0.36, 12), sleeveMat);
    forearm.rotation.x = Math.PI / 2 + 0.16;
    forearm.rotation.z = -side * 0.14;
    forearm.position.set(side * 0.042, -0.056, -0.235);
    hGroup.add(palm, thumb, wrist, cuff, forearm);
    fpHands.add(hGroup);
  }
  wheelPivot.add(fpHands);

  // ---------- 6. A-Pillars, Roof Header, Sun Visors & Interior Rear-View Mirror ----------
  const pillarH = cabin.roofY - dashY;
  for (const side of [-1, 1]) {
    const px = side * (cabin.halfW - 0.02);
    addBox(root, 0.055, pillarH + 0.06, 0.065, dashPaint, px, dashY + pillarH * 0.5, dashZ + 0.08, -0.34);
  }
  if (!cabin.isOpenTop) {
    // Windshield header bar + soft cloth headliner (deep enough to seal curved exterior roof triangles cleanly)
    addBox(root, W * 0.98, 0.082, 0.18, headliner, 0, cabin.roofY - 0.046, dashZ - 0.06);
    addBox(root, W * 0.96, 0.04, cabinLen * 0.88, headliner, 0, cabin.roofY - 0.025, cabinMidZ - 0.05);
    // Twin neatly folded sun visors tucked high against the roof header
    for (const side of [-1, 1]) {
      addBox(root, W * 0.32, 0.065, 0.016, leatherCream, side * (W * 0.25), cabin.roofY - 0.055, dashZ - 0.11, 1.15);
    }
  }
  // Chrome-stalk rear-view mirror centered at top of windshield
  const mirY = cabin.isOpenTop ? cabin.roofY - 0.04 : cabin.roofY - 0.11;
  const mirZ = dashZ - 0.05;
  addBox(root, 0.015, 0.07, 0.015, chrome, 0, mirY + 0.035, mirZ + 0.02, 0.2);
  addBox(root, 0.21, 0.062, 0.022, chrome, 0, mirY, mirZ);
  const mirFace = new THREE.Mesh(new THREE.PlaneGeometry(0.195, 0.05), mirrorGlass);
  mirFace.position.set(0, mirY, mirZ - 0.012);
  mirFace.rotation.y = Math.PI;
  root.add(mirFace);
  // Subtle dangling coastal medallion charm hanging from the rear-view mirror stem
  const charmPivot = new THREE.Group();
  charmPivot.position.set(0, mirY - 0.03, mirZ - 0.004);
  const charmCord = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.075, 5), chrome);
  charmCord.position.set(0, -0.0375, 0);
  const charmMedal = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.005, 14), chrome);
  charmMedal.rotation.x = Math.PI / 2;
  charmMedal.position.set(0, -0.082, 0);
  charmPivot.add(charmCord, charmMedal);
  root.add(charmPivot);
  // Chrome column turn-signal stalk + passenger glovebox handle latch
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.14, 6), chrome);
  stalk.rotation.z = Math.PI / 2 - 0.15;
  stalk.position.set(cabin.seatX + 0.14, dashY - 0.01, dashZ - 0.15);
  const stalkKnob = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), ivory);
  stalkKnob.position.set(cabin.seatX + 0.21, dashY + 0.01, dashZ - 0.15);
  const gloveLatch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.018), chrome);
  gloveLatch.position.set(-W * 0.24, dashY + 0.01, dashZ - 0.14);
  root.add(stalk, stalkKnob, gloveLatch);

  // ---------- 7. Working Twin Chrome Windshield Wipers ----------
  const makeWiper = (x: number) => {
    const piv = new THREE.Group();
    piv.position.set(x, cabin.sillY + 0.025, cabin.windZ + 0.03);
    // Tilt arm plane back to hug the windshield rake
    const tilt = new THREE.Group();
    tilt.rotation.x = -0.38;
    const armLen = Math.min(0.36, pillarH * 0.72);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, armLen, 0.01), chrome);
    arm.position.set(0, armLen * 0.5, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, armLen * 0.85, 0.018), rubber);
    blade.position.set(0, armLen * 0.65, -0.006);
    tilt.add(arm, blade);
    piv.add(tilt);
    piv.rotation.z = -1.12; // resting parked position
    root.add(piv);
    return piv;
  };
  const wiperL = makeWiper(cabin.seatX * 0.72);
  const wiperR = makeWiper(-cabin.seatX * 0.52);

  // ---------- 8. Two-Tone 1950s Pleated Bench Seats ----------
  const seatH = Math.max(0.22, (cabin.sillY - flY) * 0.36);
  const seatBaseY = flY + seatH * 0.5;
  const frontZ = cabin.seatZ;
  // Front bench cushion + bolster + chrome side trim
  addBox(root, W * 0.88, seatH, 0.52, leatherTan, 0, seatBaseY, frontZ);
  addBox(root, W * 0.86, 0.04, 0.14, leatherCream, 0, seatBaseY + seatH * 0.5, frontZ + 0.16);
  // Front seat backrest
  addBox(root, W * 0.88, 0.56, 0.14, leatherTan, 0, seatBaseY + 0.34, frontZ - 0.24, -0.16);
  addBox(root, W * 0.86, 0.14, 0.15, leatherCream, 0, seatBaseY + 0.52, frontZ - 0.26, -0.16);
  // Rear bench seat (when cabin has room)
  if (!cabin.isTruckOrVan && cabin.rearZ < frontZ - 0.75) {
    const rz = cabin.rearZ + 0.32;
    addBox(root, W * 0.86, seatH, 0.48, leatherTan, 0, seatBaseY, rz);
    addBox(root, W * 0.86, 0.54, 0.14, leatherTan, 0, seatBaseY + 0.33, rz - 0.22, -0.15);
  }

  // ---------- 9. Molded Interior Door Cards (mounted onto hinged doorL / doorR) ----------
  const doorLen = Math.max(0.75, cabin.doorZFront - cabin.doorZRear);
  const doorH = Math.max(0.45, cabin.sillY - flY);
  const makeDoorCard = (side: 1 | -1) => {
    const card = new THREE.Group();
    const inX = -side * 0.07; // slightly inside outer skin
    const midZ = -doorLen * 0.5;
    // Main inner upholstered door panel
    addBox(card, 0.045, doorH * 0.92, doorLen * 0.94, leatherTan, inX, 0.0, midZ);
    // Two-tone upper painted sill + chrome belt trim
    addBox(card, 0.055, 0.07, doorLen * 0.94, dashPaint, inX, doorH * 0.44, midZ);
    addBox(card, 0.06, 0.018, doorLen * 0.92, chrome, inX, doorH * 0.24, midZ);
    // Padded armrest
    addBox(card, 0.085, 0.065, 0.34, leatherCream, inX - side * 0.03, 0.03, midZ - 0.04);
    // Chrome interior door release handle + window crank
    addBox(card, 0.03, 0.022, 0.11, chrome, inX - side * 0.035, 0.18, midZ + 0.14);
    addBox(card, 0.03, 0.08, 0.02, chrome, inX - side * 0.035, 0.12, midZ + 0.26, 0.4);
    // Exterior chrome door handle on outside skin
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
    // Dark carpeted trunk floor & recessed walls
    addBox(trunkBay, tW, 0.04, tLen, carpet, 0, tFloorY, tMidZ);
    addBox(trunkBay, tW, tWallH, 0.04, carpet, 0, tFloorY + tWallH * 0.5, cabin.trunkZFront - 0.02);
    addBox(trunkBay, tW, tWallH * 0.65, 0.04, darkVinyl, 0, tFloorY + tWallH * 0.32, cabin.trunkZRear + 0.02);
    addBox(trunkBay, 0.04, tWallH, tLen, carpet, tW * 0.5, tFloorY + tWallH * 0.5, tMidZ);
    addBox(trunkBay, 0.04, tWallH, tLen, carpet, -tW * 0.5, tFloorY + tWallH * 0.5, tMidZ);
    // Spare tire tucked against left-front corner of trunk
    const spare = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 8, 18), rubber);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(tW * 0.28, tFloorY + 0.09, cabin.trunkZFront - 0.28);
    trunkBay.add(spare);
    // Red steel toolbox / jack on right side
    addBox(trunkBay, 0.28, 0.12, 0.14, IM('jackRed', () => new THREE.MeshStandardMaterial({ color: 0x8f1d18, roughness: 0.45, metalness: 0.4 })), -tW * 0.3, tFloorY + 0.08, cabin.trunkZFront - 0.16);
    // Warm dome light mounted under rear deck lip
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.05), trunkLampMat);
    lamp.position.set(0, cabin.trunkDeckY - 0.04, cabin.trunkZFront - 0.08);
    trunkBay.add(lamp);

    trunkProps.position.set(0, tFloorY + 0.03, tMidZ);
    trunkBay.add(trunkProps);
  }
  root.add(trunkBay);

  // ---------- Live Dashboard Renderer (1950s Analog Dials) ----------
  let lastDashKey = '';
  const drawDial = (
    cx: number, cy: number, r: number,
    frac: number, minA: number, maxA: number,
    label: string, ticks: number, lit: number, warn = false,
  ) => {
    const g = gCtx;
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = lit > 0.3 ? '#151916' : '#121315';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = lit > 0.3 ? '#d8b468' : '#7b7c7e';
    g.stroke();

    // Ticks around the arc
    for (let i = 0; i <= ticks; i++) {
      const a = minA + (maxA - minA) * (i / ticks);
      const major = i % 2 === 0;
      g.strokeStyle = warn && i === 0 ? '#e04030' : (lit > 0.3 ? '#f4d996' : '#ddd4c0');
      g.lineWidth = major ? 2.5 : 1.3;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
      g.lineTo(cx + Math.cos(a) * (r - (major ? 14 : 9)), cy + Math.sin(a) * (r - (major ? 14 : 9)));
      g.stroke();
    }
    g.fillStyle = lit > 0.3 ? '#f3d48c' : '#cbc3b2';
    g.font = `bold ${Math.round(r * 0.25)}px Georgia, serif`;
    g.textAlign = 'center';
    g.fillText(label, cx, cy + r * 0.56);

    // Glowing 1950s orange-red needle
    const na = minA + (maxA - minA) * THREE.MathUtils.clamp(frac, 0, 1);
    g.strokeStyle = '#ff542e';
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(cx - Math.cos(na) * 8, cy - Math.sin(na) * 8);
    g.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10));
    g.stroke();
    g.fillStyle = '#d4d8dc';
    g.beginPath(); g.arc(cx, cy, 5.5, 0, Math.PI * 2); g.fill();
    g.restore();
  };

  let wiperPhase = 0;
  const updateDashboard = (mph: number, fuelFrac: number, temp: number, engine: number, lightsOn: boolean, radioOn: boolean, gear: 'P' | 'R' | 'D') => {
    const lit = lightsOn ? 1 : 0;
    const key = `${Math.round(mph)}|${Math.round(fuelFrac * 40)}|${Math.round(temp * 20)}|${engine < 45 ? 1 : 0}|${lit}|${gear}`;
    radioGlowMat.emissiveIntensity = radioOn ? (lightsOn ? 1.4 : 0.75) : 0.08;
    // Column gearshift tilt
    shifterPivot.rotation.x = gear === 'R' ? -0.32 : gear === 'D' ? 0.26 : 0;
    if (key === lastDashKey) return;
    lastDashKey = key;

    const g = gCtx;
    g.fillStyle = '#0c0d0f';
    g.fillRect(0, 0, 512, 160);
    // Subtle brushed-steel instrument face
    const gr = g.createLinearGradient(0, 0, 0, 160);
    gr.addColorStop(0, '#27292c'); gr.addColorStop(0.5, '#191b1e'); gr.addColorStop(1, '#101113');
    g.fillStyle = gr;
    g.fillRect(6, 6, 500, 148);

    // Note: gaugePanel faces -z with rotation.y = PI so canvas left = driver's left (+x)
    // Left dial: FUEL
    drawDial(98, 84, 52, fuelFrac, Math.PI * 0.78, Math.PI * 2.22, 'FUEL', 4, lit, fuelFrac < 0.18);
    g.fillStyle = fuelFrac < 0.18 ? '#ff3a28' : '#3a221c';
    g.beginPath(); g.arc(98, 128, 5, 0, Math.PI * 2); g.fill();

    // Center dial: SPEEDOMETER (0..120 MPH)
    drawDial(256, 80, 68, Math.min(1, mph / 120), Math.PI * 0.75, Math.PI * 2.25, `${gear} · MPH`, 12, lit);
    // Crisp speed readout & odometer window
    g.fillStyle = '#090a0b';
    g.fillRect(228, 94, 56, 17);
    g.fillStyle = '#e8e0cf';
    g.font = 'bold 12px monospace';
    g.textAlign = 'center';
    g.fillText(String(Math.round(mph)).padStart(3, '0'), 256, 107);
    // High-beam blue jewel indicator
    g.fillStyle = lightsOn ? '#4da8ff' : '#1b2633';
    g.beginPath(); g.arc(256, 36, 4.5, 0, Math.PI * 2); g.fill();

    // Right dial: TEMP & OIL
    drawDial(414, 84, 52, temp, Math.PI * 0.78, Math.PI * 2.22, 'TEMP', 4, lit, temp > 0.85);
    g.fillStyle = (temp > 0.85 || engine < 45) ? '#ff2a1f' : '#3a1c1a';
    g.beginPath(); g.arc(414, 128, 5, 0, Math.PI * 2); g.fill();

    gaugeMat.emissiveIntensity = lightsOn ? 1.15 : 0.36;
    gaugeTex.needsUpdate = true;
  };

  // Paint initial gauges once
  updateDashboard(0, 0.75, 0.3, 100, false, false, 'P');

  const updateWipers = (dt: number, precip: number) => {
    if (precip > 0.05) {
      wiperPhase += dt * (2.4 + precip * 3.2);
      const sweep = -1.12 + (0.5 - 0.5 * Math.cos(wiperPhase)) * 1.48;
      wiperL.rotation.z = sweep;
      wiperR.rotation.z = sweep;
    } else {
      wiperL.rotation.z += (-1.12 - wiperL.rotation.z) * Math.min(1, dt * 6);
      wiperR.rotation.z += (-1.12 - wiperR.rotation.z) * Math.min(1, dt * 6);
    }
  };

  /** Populate real 3D meshes inside the trunk representing stashed weapons/items! */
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
      addBox(sg, 0.24, 0.05, 0.036, walnut, -0.26, 0.02, 0, 0, 0, -0.14); // stock
      addBox(sg, 0.16, 0.055, 0.04, steel, -0.06, 0.032, 0); // receiver
      addBox(sg, 0.48, 0.022, 0.022, steel, 0.24, 0.048, 0); // barrel
      addBox(sg, 0.36, 0.02, 0.02, steel, 0.18, 0.026, 0); // mag tube
      addBox(sg, 0.14, 0.034, 0.034, walnut, 0.18, 0.022, 0); // pump forend
      sg.position.set(-0.02, 0.03, 0.02);
      sg.rotation.set(Math.PI / 2, -0.18, 0);
      trunkProps.add(sg);
    }
    if ((items.tommy || 0) > 0) {
      const smg = new THREE.Group();
      addBox(smg, 0.22, 0.055, 0.038, walnut, -0.24, 0.015, 0, 0, 0, -0.12); // stock
      addBox(smg, 0.22, 0.055, 0.042, steel, -0.02, 0.035, 0); // receiver
      addBox(smg, 0.24, 0.024, 0.024, steel, 0.21, 0.042, 0); // finned barrel
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 14), steel);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(0.04, -0.025, 0);
      smg.add(drum);
      addBox(smg, 0.032, 0.085, 0.03, walnut, 0.14, -0.01, 0, 0, 0, 0.2); // foregrip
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
    setFirstPerson: (fp: boolean) => { fpHands.visible = fp; },
    updateDashboard,
    updateWipers,
    syncTrunkItems,
    dispose: () => {
      gaugeTex.dispose();
      radioTex.dispose();
      gaugeMat.dispose();
      radioGlowMat.dispose();
      dashPaint.dispose();
      accentPaint.dispose();
      trunkLampMat.dispose();
    },
  };
}
