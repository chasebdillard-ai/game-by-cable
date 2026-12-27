import * as THREE from 'three/webgpu';
import { Batch, rng, WHITE } from './geo';
import { pbr, plain, canvasTex, weatherUniforms } from './materials';
import {
  Fn,
  vec2,
  vec3,
  vec4,
  dot,
  cos,
  clamp,
  length,
  normalize,
  positionWorld,
  positionView,
  cameraViewMatrix,
} from 'three/tsl';
import type { Physics } from './physics';
import type { CityData, InteriorSpec, MapRect } from './city';
import { RW, SW, ZS } from './city';
import { cloneAsset, getPropMeshSample } from './fleetAssets';
import { createRealisticTree, makeFacadeMaterial } from './natureKit';
import { VENUE_SITES, outsideDoor, siteRect, siteToWorld } from './venueSites';

// Expanded Porto Vero districts (beyond Little Calabria's x=[-150..150], z=[-140..125]):
//   - West & North: Garment Mile, City Park (sculpted fountain, rippling TSL pond, branching trees), Civic Hall GLB, Art Deco towers
//   - East: Pier Row, Marina (Pier 10 & Pier 11), Sandy Cove Beach (Poly Haven sand PBR), boat slipway, sculpted Lighthouse GLB
//   - South: Open Harbor Bay & rocky Harbor Island (reachable by boat or swimming!) with Boathouse GLB & branching trees
//   - Grand Electric Streetcar loop: twin steel rails, wooden ties, traction poles & overhead catenary wires (y=5.4m)
//   - 6 brand-new venues + sculpted hot-dog cart & newsstand kiosks + harbor cargo ship & tugboat backdrop.

export const EXP_WORLD = { x0: -320, x1: 310, z0: -280, z1: 125 };
export const TRAM_BOUNDS = { x0: -210, x1: 180, z0: -180, z1: 40 };
export const WATER_Y = -1.4;
export const ISLAND_CENTER = new THREE.Vector3(60, 0, 340);

export interface SlipwayRect { x0: number; x1: number; z0: number; z1: number; topY: number; botY: number }
export interface TramStop { pos: THREE.Vector3; name: string; yaw: number }
export interface KioskSpot { pos: THREE.Vector3; name: string; kind: 'espresso' | 'hotdog' | 'news' }

export interface ExpandedWorldMeta {
  slipways: SlipwayRect[];
  tramLoop: THREE.Vector3[];
  tramWireY: number;
  tramStops: TramStop[];
  busLoops: THREE.Vector3[][];
  kiosks: KioskSpot[];
  lighthouseBeam: THREE.Object3D | null;
  benchSpots: { pos: THREE.Vector3; yaw: number }[];
  parkCenter: THREE.Vector3;
}

const EXP_XS = [-280, -210, 180, 260];
const EXP_ZS = [-240, -180];
const ALL_XS = [-280, -210, -110, -40, 30, 100, 180, 260];
const ALL_ZS = [-240, -180, -100, -30, 40, 105];

export function expandWorld(city: CityData, phys: Physics, quality: number): ExpandedWorldMeta {
  const R = rng(195499);
  const g = new THREE.Group();
  g.name = 'portoVeroExpanded';
  const cast = quality >= 1;
  const curbH = 0.15;

  const M = {
    asphalt: pbr('asphalt', { color: 0x8e8e8e, puddles: true, normalScale: 0.85 }),
    sidewalk: pbr('sidewalk', { color: 0xc2bbb0, puddles: true }),
    concrete: pbr('damage', { color: 0xb0aba0, puddles: true, normalScale: 0.9 }),
    brick: pbr('brick', { vertexColors: true, archGI: true }),
    brick2: pbr('brick2', { vertexColors: true, archGI: true }),
    plaster: pbr('plaster', { vertexColors: true, archGI: true }),
    stone: pbr('stone', { vertexColors: true, archGI: true, normalScale: 1.0 }),
    rock: pbr('rock', { color: 0xa6a095, rough: 0.94, normalScale: 1.25 }),
    wood: pbr('wood', { vertexColors: true, normalScale: 1.0 }),
    grass: pbr('grass', { color: 0xc6ceb8, rough: 0.96, normalScale: 1.15 }),
    sand: pbr('sand', { color: 0xe6d8bd, rough: 0.94, normalScale: 1.1 }),
    iron: plain(0x1e2124, 0.45, 0.84),
    steel: plain(0x7c8288, 0.30, 0.92),
    copper: plain(0x6e4b30, 0.42, 0.85),
    trim: pbr('stone', { color: 0xd6cebe, rough: 0.72, archGI: true }),
  };

  const B = {
    asphalt: new Batch(6),
    sidewalk: new Batch(3),
    concrete: new Batch(4),
    brick: new Batch(2.4),
    brick2: new Batch(2.6),
    plaster: new Batch(3),
    stone: new Batch(3),
    wood: new Batch(2),
    grass: new Batch(4),
    sand: new Batch(3),
    iron: new Batch(1),
    trim: new Batch(2),
  };

  const mapRects = city.mapRects;
  const bRects = city.buildingRects;
  const addBld = (b: Batch, x0: number, z0: number, x1: number, z1: number, h: number, col: THREE.Color, label?: string, kind: MapRect['kind'] = 'building') => {
    b.aabb(x0, curbH, z0, x1, h, z1, col, 'ny');
    phys.addStaticBox((x0 + x1) / 2, h / 2, (z0 + z1) / 2, (x1 - x0) / 2, h / 2, (z1 - z0) / 2);
    bRects.push({ x0, z0, x1, z1 });
    mapRects.push({ kind, x0, x1, z0, z1, label });
  };

  // ---------- 1. Outer world ground aprons (West, North, East) leaving core Little Calabria untouched ----------
  const addGround = (x0: number, z0: number, x1: number, z1: number) => {
    B.asphalt.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]);
    phys.addStaticBox((x0 + x1) / 2, -0.5, (z0 + z1) / 2, (x1 - x0) / 2, 0.5, (z1 - z0) / 2, 0, 1.0);
  };
  addGround(EXP_WORLD.x0, EXP_WORLD.z0, -150, EXP_WORLD.z1);   // West wing
  addGround(150, EXP_WORLD.z0, EXP_WORLD.x1, EXP_WORLD.z1);    // East wing
  addGround(-150, EXP_WORLD.z0, 150, -140);                     // North wing

  // Outer invisible world containment walls (much larger perimeter, ocean open to the south!)
  phys.addStaticBox(EXP_WORLD.x0 - 1, 12, 100, 1, 24, 480);
  phys.addStaticBox(EXP_WORLD.x1 + 1, 12, 100, 1, 24, 480);
  phys.addStaticBox(-5, 12, EXP_WORLD.z0 - 1, 340, 24, 1);
  // South deep-ocean soft boundary far past Harbor Island
  phys.addStaticBox(-5, 10, 620, 480, 24, 1);

  // Road map entries & lane dashes
  for (const x of EXP_XS) mapRects.push({ kind: 'road', x0: x - RW, x1: x + RW, z0: EXP_WORLD.z0, z1: ZS[3] + RW });
  for (const z of EXP_ZS) mapRects.push({ kind: 'road', x0: EXP_WORLD.x0, x1: EXP_WORLD.x1, z0: z - RW, z1: z + RW });
  for (const x of [-110, -40, 30, 100]) mapRects.push({ kind: 'road', x0: x - RW, x1: x + RW, z0: EXP_WORLD.z0, z1: -140 });
  for (const z of [-100, -30, 40, 105]) {
    mapRects.push({ kind: 'road', x0: EXP_WORLD.x0, x1: -150, z0: z - RW, z1: z + RW });
    mapRects.push({ kind: 'road', x0: 150, x1: EXP_WORLD.x1, z0: z - RW, z1: z + RW });
  }
  const dash = new Batch(1);
  const yellow = new THREE.Color(0xc9a23a);
  for (const z of ALL_ZS) {
    for (let x = EXP_WORLD.x0 + 8; x < EXP_WORLD.x1 - 8; x += 7) {
      const inCore = x > -150 && x < 150 && z >= -140;
      if (inCore || ALL_XS.some((sx) => Math.abs(x + 1.5 - sx) < RW + 1.5)) continue;
      dash.quad([x, 0.012, z + 0.08], [x + 3.2, 0.012, z + 0.08], [x + 3.2, 0.012, z - 0.08], [x, 0.012, z - 0.08], yellow);
    }
  }
  for (const x of ALL_XS) {
    for (let z = EXP_WORLD.z0 + 8; z < ZS[3]; z += 7) {
      const inCore = x >= -150 && x <= 150 && z > -140;
      if (inCore || ALL_ZS.some((sz) => Math.abs(z + 1.5 - sz) < RW + 1.5)) continue;
      dash.quad([x - 0.08, 0.012, z + 3.2], [x + 0.08, 0.012, z + 3.2], [x + 0.08, 0.012, z], [x - 0.08, 0.012, z], yellow);
    }
  }
  g.add(new THREE.Mesh(dash.build(), plain(0xffffff, 0.72, 0, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 })));

  // ---------- 2. Harbor Quays, Slipway Ramps (walk straight into the ocean!), Pier 10/11 & Sandy Cove ----------
  const quayZ0 = ZS[3] + RW, quayZ1 = EXP_WORLD.z1;
  // West quay concrete apron (x = -320..-150)
  B.concrete.aabb(EXP_WORLD.x0, -0.02, quayZ0, -150, 0.0, quayZ1, WHITE, 'ny');
  B.stone.aabb(EXP_WORLD.x0, -3.2, quayZ1 - 0.7, -150, 0.04, quayZ1, new THREE.Color(0x888175), 'ny');
  mapRects.push({ kind: 'quay', x0: EXP_WORLD.x0, x1: -150, z0: quayZ0, z1: quayZ1 });
  phys.addStaticBox(-235, -0.5, (quayZ0 + quayZ1) / 2, 85, 0.5, (quayZ1 - quayZ0) / 2);

  // West quay stone stairs leading down to the ocean (x = -196..-184)
  phys.addStaticBox((-320 + -196) / 2, 1.0, quayZ1 + 0.3, (-196 + 320) / 2, 1.2, 0.3);
  phys.addStaticBox((-184 + -150) / 2, 1.0, quayZ1 + 0.3, (-150 + 184) / 2, 1.2, 0.3);
  for (let i = 0; i < 8; i++) {
    const sy = -i * 0.2;
    const sz = quayZ1 + 0.6 + i * 0.65;
    B.stone.aabb(-196, sy - 0.25, sz - 0.35, -184, sy, sz + 0.35, new THREE.Color(0x9a9284), 'ny');
    phys.addStaticBox(-190, sy - 0.12, sz, 6, 0.12, 0.35);
  }

  // East quay concrete apron (x = 150..310) with Marina piers + open boat slipway ramp + Sandy Cove beach!
  B.concrete.aabb(150, -0.02, quayZ0, 252, 0.0, quayZ1, WHITE, 'ny');
  B.stone.aabb(150, -3.2, quayZ1 - 0.7, 186, 0.04, quayZ1, new THREE.Color(0x888175), 'ny');
  B.stone.aabb(206, -3.2, quayZ1 - 0.7, 252, 0.04, quayZ1, new THREE.Color(0x888175), 'ny');
  mapRects.push({ kind: 'quay', x0: 150, x1: 252, z0: quayZ0, z1: quayZ1 });
  phys.addStaticBox(201, -0.5, (quayZ0 + quayZ1) / 2, 51, 0.5, (quayZ1 - quayZ0) / 2);

  // Slipway ramp down into ocean (x = 186..206, z = 125..139, slopes smoothly from y=0 to y=-1.6)
  const slipways: SlipwayRect[] = [{ x0: 186, x1: 206, z0: quayZ1, z1: quayZ1 + 14, topY: 0.0, botY: -1.6 }];
  const rampGeo = new THREE.BoxGeometry(20, 0.3, 14.3);
  const rampMesh = new THREE.Mesh(rampGeo, M.concrete);
  rampMesh.position.set(196, -0.92, quayZ1 + 7);
  rampMesh.rotation.x = Math.atan2(1.6, 14);
  rampMesh.receiveShadow = true;
  g.add(rampMesh);
  phys.addStaticBox(196, -0.92, quayZ1 + 7, 10, 0.15, 7.15, 0, 0.9);
  mapRects.push({ kind: 'pier', x0: 186, x1: 206, z0: quayZ1, z1: quayZ1 + 14, label: 'Slipway' });

  // Quay barriers only on non-access segments (Pier 10, slipway, Pier 11, beach all stay open!)
  phys.addStaticBox(155, 1.0, quayZ1 + 0.3, 5, 1.2, 0.3);
  phys.addStaticBox(179, 1.0, quayZ1 + 0.3, 7, 1.2, 0.3);
  phys.addStaticBox(210.5, 1.0, quayZ1 + 0.3, 4.5, 1.2, 0.3);
  phys.addStaticBox(239.5, 1.0, quayZ1 + 0.3, 12.5, 1.2, 0.3);

  // Pier 10 (commercial cargo timber dock) & Pier 11 (East Marina)
  const deckY = 0.35;
  for (const [px0, px1, pz1, label] of [[160, 172, 195, 'Pier 10'], [215, 227, 195, 'Marina']] as const) {
    B.wood.aabb(px0, deckY - 0.28, quayZ1 - 0.5, px1, deckY, pz1, new THREE.Color(0x9b866c), '', 2);
    phys.addStaticBox((px0 + px1) / 2, deckY - 0.14, (quayZ1 + pz1) / 2, (px1 - px0) / 2, 0.14, (pz1 - quayZ1) / 2 + 0.25);
    for (let z = quayZ1 + 3; z < pz1; z += 6) {
      B.wood.aabb(px0 + 0.2, -3.5, z - 0.22, px0 + 0.64, deckY + 0.9, z + 0.22, new THREE.Color(0x4b3b2a));
      B.wood.aabb(px1 - 0.64, -3.5, z - 0.22, px1 - 0.2, deckY + 0.9, z + 0.22, new THREE.Color(0x4b3b2a));
    }
    // Finger slips along east side of Pier 11 Marina for moored boats
    if (label === 'Marina') {
      for (const sz of [146, 166, 184]) {
        B.wood.aabb(px1, deckY - 0.22, sz - 1.0, px1 + 10, deckY - 0.04, sz + 1.0, new THREE.Color(0x8e7960));
        phys.addStaticBox(px1 + 5, deckY - 0.13, sz, 5, 0.09, 1.0);
      }
    }
    mapRects.push({ kind: 'pier', x0: px0, x1: px1, z0: quayZ1, z1: pz1, label });
  }

  // Golden Sandy Cove Beach (x = 252..310, z = 110..158) gently sloping into the bay!
  B.sand.aabb(252, -0.05, quayZ0, EXP_WORLD.x1, 0.06, 129, new THREE.Color(0xd9c79e), 'ny');
  const beachSlope = new THREE.Mesh(new THREE.BoxGeometry(58, 0.35, 30), M.sand);
  beachSlope.position.set(281, -0.82, 143);
  beachSlope.rotation.x = Math.atan2(1.7, 28);
  beachSlope.receiveShadow = true;
  g.add(beachSlope);
  mapRects.push({ kind: 'piazza', x0: 252, x1: EXP_WORLD.x1, z0: quayZ0, z1: 152, label: 'Cove Beach' });

  // ---------- 3. East Headland Breakwater & Sculpted Lighthouse GLB ----------
  const lhX = 286, lhZ = 198;
  B.stone.aabb(276, -3.5, 148, 296, 1.8, 212, new THREE.Color(0x888175), 'ny');
  phys.addStaticBox(286, -0.8, 180, 10, 2.6, 32);
  // Displaced organic granite boulder rip-rap with Poly Haven rock PBR grounding the jetty
  const rockGeo = new THREE.IcosahedronGeometry(2.35, 2);
  {
    const rp = rockGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < rp.count; i++) {
      const vx = rp.getX(i), vy = rp.getY(i), vz = rp.getZ(i);
      const disp = 0.78 + Math.sin(vx * 1.4 + vz * 1.1) * 0.16 + Math.cos(vy * 2.1 - vx * 0.9) * 0.12;
      rp.setXYZ(i, vx * disp, vy * disp * 0.78, vz * disp);
    }
    rockGeo.computeVertexNormals();
  }
  const rockMat = M.rock;
  for (let z = 148; z <= 214; z += 7.0) {
    for (const sx of [274.5, 297.5]) {
      const rk = new THREE.Mesh(rockGeo, rockMat);
      rk.position.set(sx + R.range(-1.4, 1.4), -0.35 + R.range(-0.35, 0.55), z + R.range(-1.2, 1.2));
      rk.scale.set(R.range(1.1, 1.9), R.range(0.85, 1.35), R.range(1.2, 2.1));
      rk.rotation.set(R.range(0, 3), R.range(0, 3), R.range(0, 3));
      rk.castShadow = cast; rk.receiveShadow = true;
      g.add(rk);
    }
  }
  for (let x = 276; x <= 296; x += 6) {
    const rk = new THREE.Mesh(rockGeo, rockMat);
    rk.position.set(x, -0.3 + R.range(-0.3, 0.55), 214.5 + R.range(-1, 1.5));
    rk.scale.set(R.range(1.2, 1.9), R.range(0.85, 1.3), R.range(1.2, 2.0));
    rk.receiveShadow = true;
    g.add(rk);
  }
  mapRects.push({ kind: 'landmark', x0: 276, x1: 296, z0: 148, z1: 212, label: 'Lighthouse' });
  const lhGroup = new THREE.Group();
  lhGroup.position.set(lhX, 1.8, lhZ);
  const lhGLB = cloneAsset('landmarks/lighthouse', { targetHeight: 26, castShadow: cast });
  if (lhGLB) {
    lhGLB.rotation.y = Math.PI;
    lhGroup.add(lhGLB);
  } else {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 4.0, 22, 16), M.stone);
    seg.position.y = 11; lhGroup.add(seg);
  }
  // Rotating warm lighthouse beam visible across Porto Vero harbor bay!
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 22.8;
  const beamGeo = new THREE.ConeGeometry(7.5, 95, 16, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 47.5);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffdfa0,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const b1 = new THREE.Mesh(beamGeo, beamMat);
  const b2 = new THREE.Mesh(beamGeo, beamMat);
  b2.rotation.y = Math.PI;
  beamPivot.add(b1, b2);
  beamPivot.visible = false;
  lhGroup.add(beamPivot);
  g.add(lhGroup);

  // Moored Harbor Bay backdrop vessels: 38m Cargo Freighter & Harbor Tugboat + Pier 10 Warehouse!
  const ship = cloneAsset('fleet/cargo-ship', { targetLength: 44, castShadow: cast });
  if (ship) { ship.position.set(-165, WATER_Y - 2.3, 255); ship.rotation.y = 1.25; g.add(ship); }
  const tug = cloneAsset('fleet/tugboat', { targetLength: 15, castShadow: cast });
  if (tug) { tug.position.set(-130, WATER_Y - 1.15, 212); tug.rotation.y = 0.85; g.add(tug); }
  const pierWH = cloneAsset('landmarks/harbor-warehouse', { targetHeight: 11.5, castShadow: cast });
  if (pierWH) { pierWH.position.set(166, 0, 114); pierWH.rotation.y = 0; g.add(pierWH); }

  // Poly Haven scanned oak barrels scattered along Pier 10 & Pier 11 Marina
  const barrelSpots: [number, number, number][] = [
    [162.5, 0.35, 134], [163.6, 0.35, 134.5], [162.8, 0.35, 135.4],
    [169.5, 0.35, 152], [170.4, 0.35, 152.6],
    [217, 0.35, 144], [217.9, 0.35, 144.6], [225.2, 0.35, 178],
  ];
  for (const [bx, by, bz] of barrelSpots) {
    const br = cloneAsset('props/barrel_03', { targetHeight: 0.92, castShadow: cast });
    if (br) { br.position.set(bx, by, bz); br.rotation.y = R.range(0, Math.PI * 2); g.add(br); }
  }

  // ---------- 4. Harbor Island (South Bay, reachable by boat or swimming!) ----------
  const ix = ISLAND_CENTER.x, iz = ISLAND_CENTER.z;
  const islandGeo = new THREE.CylinderGeometry(38, 56, 4.6, 36, 3);
  const ip = islandGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < ip.count; i++) {
    const x = ip.getX(i), y = ip.getY(i), z = ip.getZ(i);
    const rN = 1 + Math.sin(Math.atan2(z, x) * 5) * 0.14 + Math.cos(Math.atan2(z, x) * 3) * 0.08;
    ip.setX(i, x * rN); ip.setZ(i, z * rN);
    if (y > 0) {
      const hill = Math.cos(x * 0.048) * Math.cos(z * 0.055) * 3.1;
      ip.setY(i, y + hill + Math.sin(x * 0.18 + z * 0.14) * 0.48);
    }
  }
  islandGeo.computeVertexNormals();
  const islandMesh = new THREE.Mesh(islandGeo, M.sand);
  islandMesh.position.set(ix, -0.9, iz);
  islandMesh.receiveShadow = true;
  g.add(islandMesh);
  const capIsland = new THREE.Mesh(new THREE.CylinderGeometry(28, 36, 2.3, 30), M.grass);
  capIsland.position.set(ix, 1.35, iz);
  capIsland.receiveShadow = true;
  g.add(capIsland);
  // Scatter coastal boulders along Harbor Island waterline
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const rad = R.range(42, 50);
    const rk = new THREE.Mesh(rockGeo, rockMat);
    rk.position.set(ix + Math.cos(ang) * rad, -0.6 + R.range(-0.4, 0.5), iz + Math.sin(ang) * rad);
    rk.scale.set(R.range(1.4, 2.5), R.range(0.8, 1.5), R.range(1.4, 2.5));
    rk.rotation.set(R.range(0, 3), R.range(0, 3), R.range(0, 3));
    rk.receiveShadow = true;
    g.add(rk);
  }
  // Harbor Island wooden dock & sculpted Boathouse GLB!
  B.wood.aabb(ix - 4, -0.2, iz - 54, ix + 4, 0.35, iz - 28, new THREE.Color(0x9a8266));
  const boatHouse = cloneAsset('landmarks/harbor-boathouse', { targetHeight: 7.4, castShadow: cast });
  if (boatHouse) {
    boatHouse.position.set(ix, 1.9, iz - 23);
    boatHouse.rotation.y = Math.PI;
    g.add(boatHouse);
  }
  phys.addStaticBox(ix, 0.05, iz - 41, 4, 0.25, 13);
  mapRects.push({ kind: 'piazza', x0: ix - 44, x1: ix + 44, z0: iz - 38, z1: iz + 38, label: 'Harbor Island' });
  mapRects.push({ kind: 'pier', x0: ix - 4, x1: ix + 4, z0: iz - 54, z1: iz - 28 });

  // ---------- 5. City Park (rippling TSL pond, sculpted fountain GLB, Poly Haven grass/tufts & branching trees!) ----------
  const parkRect = { x0: -201.5, x1: -118.5, z0: -171.5, z1: -108.5 };
  B.sidewalk.aabb(parkRect.x0 - SW, 0, parkRect.z0 - SW, parkRect.x1 + SW, curbH, parkRect.z1 + SW, WHITE, 'ny');
  B.grass.aabb(parkRect.x0, 0.02, parkRect.z0, parkRect.x1, curbH + 0.03, parkRect.z1, new THREE.Color(0xccd4b8), 'ny');
  const pcx = (parkRect.x0 + parkRect.x1) / 2, pcz = (parkRect.z0 + parkRect.z1) / 2;
  // Cross paved walkways
  B.sidewalk.aabb(pcx - 3.5, curbH, parkRect.z0, pcx + 3.5, curbH + 0.06, parkRect.z1, WHITE, 'ny');
  B.sidewalk.aabb(parkRect.x0, curbH, pcz - 3.5, parkRect.x1, curbH + 0.06, pcz + 3.5, WHITE, 'ny');
  // Reflecting pond: dark stone basin + grounded granite rim + TSL animated rippling blue-teal water!
  const pondCurb = new THREE.Mesh(new THREE.CylinderGeometry(11.9, 12.15, 0.42, 48, 1, true), M.stone);
  pondCurb.position.set(pcx, curbH + 0.21, pcz); pondCurb.receiveShadow = true; pondCurb.castShadow = cast; g.add(pondCurb);
  const pondRing = new THREE.Mesh(new THREE.RingGeometry(10.55, 11.95, 48), M.stone);
  pondRing.rotation.x = -Math.PI / 2; pondRing.position.set(pcx, curbH + 0.42, pcz); pondRing.receiveShadow = true; g.add(pondRing);
  const pondBed = new THREE.Mesh(new THREE.CircleGeometry(10.7, 48), plain(0x091c24, 0.96, 0.02));
  pondBed.rotation.x = -Math.PI / 2; pondBed.position.set(pcx, curbH + 0.08, pcz); g.add(pondBed);
  const pondMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0x0a3c4e,
    roughness: 0.30,
    metalness: 0.02,
    clearcoat: 0.14,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.20,
    transparent: true,
    opacity: 0.94,
  });
  const pwv = Fn(([p, d, f, sp, a]: [any, any, any, any, any]) => {
    const dir = normalize(d);
    const ph = dot(p, dir).mul(f).add(weatherUniforms.uTime.mul(sp));
    return dir.mul(cos(ph)).mul(a).mul(f);
  });
  pondMat.normalNode = Fn(() => {
    const p = positionWorld.xz;
    const gr = pwv(p, vec2(1.0, 0.2), 1.4, 2.2, 0.032)
      .add(pwv(p, vec2(-0.5, 1.0), 2.1, 2.8, 0.022))
      .add(pwv(p, vec2(0.7, -0.8), 3.4, 3.6, 0.012));
    const nW = normalize(vec3(gr.x.negate(), 1.0, gr.y.negate()));
    return normalize(cameraViewMatrix.mul(vec4(nW, 0.0)).xyz);
  })();
  const pondWater = new THREE.Mesh(new THREE.CircleGeometry(10.65, 48), pondMat);
  pondWater.rotation.x = -Math.PI / 2; pondWater.position.set(pcx, curbH + 0.28, pcz); pondWater.receiveShadow = true; g.add(pondWater);
  // Sculpted Grab3D stone fountain centerpiece!
  const fountainGLB = cloneAsset('landmarks/fountain', { targetHeight: 4.1, castShadow: cast });
  if (fountainGLB) {
    fountainGLB.position.set(pcx, curbH + 0.08, pcz);
    g.add(fountainGLB);
  } else {
    const pfBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 2.2, 16), M.stone); pfBase.position.set(pcx, curbH + 1.1, pcz); g.add(pfBase);
  }
  mapRects.push({ kind: 'piazza', x0: parkRect.x0, x1: parkRect.x1, z0: parkRect.z0, z1: parkRect.z1, label: 'City Park' });

  const benchSpots: { pos: THREE.Vector3; yaw: number }[] = [
    { pos: new THREE.Vector3(pcx - 14, curbH, pcz - 6), yaw: Math.PI / 2 },
    { pos: new THREE.Vector3(pcx + 14, curbH, pcz - 6), yaw: -Math.PI / 2 },
    { pos: new THREE.Vector3(pcx - 14, curbH, pcz + 6), yaw: Math.PI / 2 },
    { pos: new THREE.Vector3(pcx + 14, curbH, pcz + 6), yaw: -Math.PI / 2 },
    { pos: new THREE.Vector3(196, 0, 118), yaw: Math.PI },
    { pos: new THREE.Vector3(242, 0, 118), yaw: Math.PI },
  ];

  // Real branching bark-textured trees with photographed alpha-cutout leaf clusters!
  const speciesList: ('oak' | 'olive' | 'autumn')[] = ['oak', 'olive', 'oak', 'autumn'];
  const treePositions: { pos: THREE.Vector3; s: number }[] = [];
  for (let i = 0; i < 24; i++) {
    const tx = R.range(parkRect.x0 + 7.5, parkRect.x1 - 9.5);
    const tz = R.range(parkRect.z0 + 7.5, parkRect.z1 - 7.5);
    if (Math.hypot(tx - pcx, tz - pcz) < 15.8) continue;
    if (Math.abs(tx - pcx) < 5.0 || Math.abs(tz - pcz) < 5.0) continue;
    treePositions.push({ pos: new THREE.Vector3(tx, curbH, tz), s: R.range(0.88, 1.24) });
  }
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const rad = R.range(12, 26);
    treePositions.push({ pos: new THREE.Vector3(ix + Math.cos(ang) * rad, 2.2, iz + Math.sin(ang) * rad), s: R.range(0.85, 1.22) });
  }
  for (const bx of [-250, -225, 175, 240, 265]) treePositions.push({ pos: new THREE.Vector3(bx, 0, 114), s: R.range(0.92, 1.15) });
  treePositions.forEach((tp, idx) => {
    const tree = createRealisticTree(speciesList[idx % speciesList.length], idx, tp.s, cast);
    tree.position.copy(tp.pos);
    tree.rotation.y = R.range(0, Math.PI * 2);
    g.add(tree);
  });

  // Scatter real Poly Haven instanced grass tufts & ferns clustered naturally at tree bases & pond corners!
  const scatterProp = (key: 'grass_medium_01' | 'fern_02', spots: { x: number; y: number; z: number; s: number }[], tintHex?: number) => {
    const parts = getPropMeshSample(key);
    if (!parts.length || !spots.length) return;
    const dummy = new THREE.Object3D();
    for (const part of parts) {
      let mat = part.material;
      if (tintHex !== undefined && 'color' in (mat as THREE.MeshStandardMaterial)) {
        mat = (mat as THREE.MeshStandardMaterial).clone();
        (mat as THREE.MeshStandardMaterial).color.setHex(tintHex);
      }
      const im = new THREE.InstancedMesh(part.geometry, mat, spots.length);
      im.receiveShadow = true;
      spots.forEach((sp, i) => {
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.rotation.set(0, (i * 2.3999) % (Math.PI * 2), 0);
        dummy.scale.setScalar(sp.s);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      g.add(im);
    }
  };
  const tuftSpots: { x: number; y: number; z: number; s: number }[] = [];
  for (const tp of treePositions.slice(0, 20)) {
    for (let k = 0; k < 5; k++) {
      const a = R.range(0, Math.PI * 2), r = R.range(0.7, 2.8);
      tuftSpots.push({ x: tp.pos.x + Math.cos(a) * r, y: curbH + 0.02, z: tp.pos.z + Math.sin(a) * r, s: R.range(2.2, 3.2) });
    }
  }
  const fernSpots: { x: number; y: number; z: number; s: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    fernSpots.push({ x: pcx + Math.cos(a) * 12.6, y: curbH + 0.02, z: pcz + Math.sin(a) * 12.6, s: R.range(1.1, 1.55) });
  }
  scatterProp('grass_medium_01', tuftSpots, 0x9ab876);
  scatterProp('fern_02', fernSpots, 0x92b070);

  // ---------- 6. Grand Porto Vero Civic Hall (Sculpted Neoclassical City Hall GLB!) ----------
  const chX = -5, chZ = -210;
  B.sidewalk.aabb(-101.5, 0, -231.5, 91.5, curbH, -188.5, WHITE, 'ny');
  const chGLB = cloneAsset('landmarks/city-hall', { targetHeight: 34, castShadow: cast });
  if (chGLB) {
    chGLB.position.set(chX, curbH, chZ - 2);
    g.add(chGLB);
    phys.addStaticBox(chX, 12, chZ - 2, 22, 12, 18);
    bRects.push({ x0: chX - 24, z0: chZ - 20, x1: chX + 24, z1: chZ + 16 });
    mapRects.push({ kind: 'landmark', x0: chX - 24, x1: chX + 24, z0: chZ - 20, z1: chZ + 16, label: 'Civic Hall' });
  } else {
    addBld(B.stone, chX - 32, chZ - 16, chX + 32, chZ + 12, 21, new THREE.Color(0xd7d0be), 'Civic Hall', 'landmark');
  }
  // Framing Civic Hall plaza trees
  for (const sx of [-42, -32, 22, 32]) {
    const t = createRealisticTree('oak', sx + 50, 1.05, cast);
    t.position.set(chX + sx, curbH, chZ + 14);
    g.add(t);
  }

  // ---------- 7. Outer City Blocks: High-Res PBR Recessed-Window Facades + Art Deco Skyscraper GLBs! ----------
  const outerBlocks: { x0: number; x1: number; z0: number; z1: number; tall?: boolean; name?: string }[] = [
    // West Garment Mile
    { x0: -271.5, x1: -218.5, z0: -231.5, z1: -188.5 },
    { x0: -271.5, x1: -218.5, z0: -171.5, z1: -108.5 },
    { x0: -271.5, x1: -218.5, z0: -91.5, z1: -38.5 },
    { x0: -271.5, x1: -218.5, z0: -21.5, z1: 31.5 },
    { x0: -271.5, x1: -218.5, z0: 48.5, z1: 96.5 },
    { x0: -201.5, x1: -158.5, z0: -91.5, z1: -38.5 },
    { x0: -201.5, x1: -158.5, z0: -21.5, z1: 31.5 },
    { x0: -201.5, x1: -158.5, z0: 48.5, z1: 96.5 },
    // North Mercantile & Art Deco Skyline
    { x0: -201.5, x1: -118.5, z0: -231.5, z1: -188.5, tall: true },
    { x0: -271.5, x1: -218.5, z0: -274, z1: -248.5, tall: true },
    { x0: -101.5, x1: -38.5, z0: -274, z1: -248.5, tall: true },
    { x0: -21.5, x1: 91.5, z0: -274, z1: -248.5, tall: true },
    { x0: 108.5, x1: 171.5, z0: -274, z1: -248.5, tall: true },
    { x0: 108.5, x1: 171.5, z0: -231.5, z1: -188.5, tall: true },
    { x0: 108.5, x1: 171.5, z0: -171.5, z1: -108.5 },
    // East Pier Row & Marina District
    { x0: 188.5, x1: 251.5, z0: -231.5, z1: -188.5, tall: true },
    { x0: 188.5, x1: 251.5, z0: -171.5, z1: -108.5 },
    { x0: 188.5, x1: 251.5, z0: -91.5, z1: -38.5 },
    { x0: 188.5, x1: 251.5, z0: -21.5, z1: 31.5 },
    { x0: 188.5, x1: 251.5, z0: 48.5, z1: 96.5 },
    { x0: 158.5, x1: 171.5, z0: -91.5, z1: -38.5 },
    { x0: 158.5, x1: 171.5, z0: -21.5, z1: 31.5 },
    { x0: 158.5, x1: 171.5, z0: 48.5, z1: 96.5 },
    { x0: 268.5, x1: 306, z0: -171.5, z1: 96.5 },
  ];

  const distMats = [
    makeFacadeMaterial(0x9a5c4a, 'brick', 'tenement'),
    makeFacadeMaterial(0xb4a288, 'stone', 'deco'),
    makeFacadeMaterial(0x8a928a, 'plaster', 'industrial'),
    makeFacadeMaterial(0x8a5846, 'brick2', 'tenement'),
    makeFacadeMaterial(0xa49480, 'mossbrick', 'tenement'),
  ];
  const roofMat = pbr('roof', { color: 0x5c5854, rough: 0.92 });
  const parapetMat = pbr('stone', { color: 0xbcb3a4, rough: 0.80, archGI: true });

  // Scale box wall UVs proportionally to real-world meters so every building shares human-scale windows!
  const scaleBoxUV = (geo: THREE.BoxGeometry, w: number, h: number, d: number, tile = 13.5) => {
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    const faceScales: [number, number][] = [
      [d / tile, h / tile], [d / tile, h / tile], // +x, -x
      [1, 1], [1, 1],                              // +y, -y
      [w / tile, h / tile], [w / tile, h / tile], // +z, -z
    ];
    for (let f = 0; f < 6; f++) {
      const [su, sv] = faceScales[f];
      const base = f * 4;
      for (let i = 0; i < 4; i++) uv.setXY(base + i, uv.getX(base + i) * Math.max(1, Math.round(su)), uv.getY(base + i) * Math.max(1, Math.round(sv)));
    }
    uv.needsUpdate = true;
    return geo;
  };

  const facadeGrp = new THREE.Group();
  let decoPlaced = 0;
  for (const blk of outerBlocks) {
    B.sidewalk.aabb(blk.x0 - SW, 0, blk.z0 - SW, blk.x1 + SW, curbH, blk.z1 + SW, WHITE, 'ny');
    mapRects.push({ kind: 'block', x0: blk.x0 - SW, x1: blk.x1 + SW, z0: blk.z0 - SW, z1: blk.z1 + SW });
    const bw = blk.x1 - blk.x0, bd = blk.z1 - blk.z0;
    const nx = bw > 36 ? 2 : 1, nz = bd > 42 ? 2 : 1;
    const cw = bw / nx, cd = bd / nz;
    for (let ix2 = 0; ix2 < nx; ix2++) for (let iz2 = 0; iz2 < nz; iz2++) {
      const bx0 = blk.x0 + ix2 * cw + 1.0, bx1 = blk.x0 + (ix2 + 1) * cw - 1.0;
      const bz0 = blk.z0 + iz2 * cd + 1.0, bz1 = blk.z0 + (iz2 + 1) * cd - 1.0;
      const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
      const w = bx1 - bx0, d = bz1 - bz0;

      // Drop sculpted Art Deco skyscrapers onto hero North Mercantile skyline blocks!
      if (blk.tall && decoPlaced < 4 && Math.min(w, d) >= 18) {
        const tower = cloneAsset('landmarks/art-deco-skyscraper', { targetHeight: R.range(58, 76), castShadow: cast });
        if (tower) {
          tower.position.set(cx, curbH, cz);
          tower.rotation.y = (decoPlaced % 2) * (Math.PI / 2);
          facadeGrp.add(tower);
          phys.addStaticBox(cx, 25, cz, w * 0.44, 25, d * 0.44);
          bRects.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1 });
          mapRects.push({ kind: 'building', x0: bx0, x1: bx1, z0: bz0, z1: bz1 });
          decoPlaced++;
          continue;
        }
      }

      const h = blk.tall ? R.range(24, 46) : R.range(11, 22);
      const dm = distMats[R.int(0, distMats.length - 1)];
      // Phase 11: a walk-in venue on this cell's face -> carve its ground storey around the room
      const site = VENUE_SITES.find((vs) => !vs.freestanding && vs.door.x >= bx0 - 0.6 && vs.door.x <= bx1 + 0.6 && vs.door.z >= bz0 - 0.6 && vs.door.z <= bz1 + 0.6);
      if (site) {
        const gh = site.height + 0.55; // ground storey height above the curb
        const uh = h - gh;
        const up = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(w, uh, d), w, uh, d), [dm, dm, roofMat, roofMat, dm, dm]);
        up.position.set(cx, curbH + gh + uh / 2, cz);
        up.castShadow = cast; up.receiveShadow = true;
        facadeGrp.add(up);
        phys.addStaticBox(cx, curbH + gh + uh / 2, cz, w / 2, uh / 2, d / 2);
        // rusticated limestone base storey around the room (footprint minus room rect)
        const rr = siteRect(site);
        const pieces: [number, number, number, number][] = [];
        if (rr.x0 > bx0 + 0.01) pieces.push([bx0, bz0, rr.x0, bz1]);
        if (rr.x1 < bx1 - 0.01) pieces.push([rr.x1, bz0, bx1, bz1]);
        const ix0 = Math.max(bx0, rr.x0), ix1 = Math.min(bx1, rr.x1);
        if (rr.z0 > bz0 + 0.01) pieces.push([ix0, bz0, ix1, rr.z0]);
        if (rr.z1 < bz1 - 0.01) pieces.push([ix0, rr.z1, ix1, bz1]);
        for (const [px0, pz0, px1, pz1] of pieces) {
          B.stone.aabb(px0, curbH, pz0, px1, curbH + gh, pz1, new THREE.Color(0xc9bfae), 'ny');
          phys.addStaticBox((px0 + px1) / 2, curbH + gh / 2, (pz0 + pz1) / 2, (px1 - px0) / 2, gh / 2, (pz1 - pz0) / 2);
        }
        // projecting belt course between the shop storey and the floors above
        B.trim.aabb(bx0 - 0.12, curbH + gh - 0.05, bz0 - 0.12, bx1 + 0.12, curbH + gh + 0.28, bz1 + 0.12, new THREE.Color(0xd8d0c0));
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.85, d + 0.7), parapetMat);
        cornice.position.set(cx, h + curbH + 0.15, cz);
        facadeGrp.add(cornice);
        bRects.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1 });
        mapRects.push({ kind: 'building', x0: bx0, x1: bx1, z0: bz0, z1: bz1 });
        continue;
      }
      const m = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(w, h, d), w, h, d), [dm, dm, roofMat, roofMat, dm, dm]);
      m.position.set(cx, h / 2 + curbH, cz);
      m.castShadow = cast; m.receiveShadow = true;
      facadeGrp.add(m);
      // 3D projecting stone cornice crown + rooftop parapet molding eliminates sharp box edges
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.85, d + 0.7), parapetMat);
      cornice.position.set(cx, h + curbH + 0.15, cz);
      facadeGrp.add(cornice);
      if (h > 26) {
        const crown = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(w * 0.62, 7.5, d * 0.62), w * 0.62, 7.5, d * 0.62), [dm, dm, roofMat, roofMat, dm, dm]);
        crown.position.set(cx, h + 4.1, cz);
        facadeGrp.add(crown);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 0.65, d * 0.66), parapetMat);
        cap.position.set(cx, h + 8.0, cz);
        facadeGrp.add(cap);
      }
      phys.addStaticBox(cx, h / 2, cz, w / 2, h / 2, d / 2);
      bRects.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1 });
      mapRects.push({ kind: 'building', x0: bx0, x1: bx1, z0: bz0, z1: bz1 });
    }
  }
  g.add(facadeGrp);

  // ---------- 8. Grand Electric Streetcar Track Loop + Overhead Copper Catenary Wires ----------
  const { x0: tx0, x1: tx1, z0: tz0, z1: tz1 } = TRAM_BOUNDS;
  const tramLoop: THREE.Vector3[] = [
    new THREE.Vector3(tx0, 0, tz1),
    new THREE.Vector3(tx1, 0, tz1),
    new THREE.Vector3(tx1, 0, tz0),
    new THREE.Vector3(tx0, 0, tz0),
  ];
  const tramWireY = 5.4;
  const gauge = 0.72; // half-gauge -> 1.44m standard gauge
  const railMat = M.steel;
  const tieMat = M.wood;
  const catMat = plain(0x282420, 0.6, 0.8);
  const railBatch = new Batch(2);
  const tieBatch = new Batch(2);
  const wirePoints: number[] = [];
  const poleSpots: { x: number; z: number; nx: number; nz: number }[] = [];

  const layTrackSeg = (ax: number, az: number, bx: number, bz: number) => {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const rx = -uz, rz = ux; // perpendicular
    // Twin parallel embedded steel rails
    for (const sgn of [-1, 1]) {
      const cx = (ax + bx) / 2 + rx * sgn * gauge;
      const cz = (az + bz) / 2 + rz * sgn * gauge;
      railBatch.box(cx, 0.024, cz, Math.abs(ux) > 0.5 ? len / 2 : 0.055, 0.024, Math.abs(uz) > 0.5 ? len / 2 : 0.055, 0, new THREE.Color(0x9ca4ac));
    }
    // Wooden rail sleepers every 2.2m
    for (let d = 1; d < len; d += 2.2) {
      const sx = ax + ux * d, sz = az + uz * d;
      tieBatch.box(sx, 0.01, sz, Math.abs(ux) > 0.5 ? 0.14 : 1.05, 0.01, Math.abs(uz) > 0.5 ? 0.14 : 1.05, 0, new THREE.Color(0x3a2e22));
    }
    // Overhead copper contact wire (y = tramWireY) + upper messenger wire (y = tramWireY + 0.55)
    wirePoints.push(ax, tramWireY, az, bx, tramWireY, bz);
    wirePoints.push(ax, tramWireY + 0.55, az, bx, tramWireY + 0.55, bz);
    // Traction poles spaced every 34m along outside edge
    for (let d = 12; d < len - 6; d += 34) {
      const px = ax + ux * d, pz = az + uz * d;
      poleSpots.push({ x: px + rx * -5.4, z: pz + rz * -5.4, nx: rx, nz: rz });
      // Vertical dropper rod tying messenger to contact wire
      wirePoints.push(px, tramWireY, pz, px, tramWireY + 0.55, pz);
    }
  };
  for (let i = 0; i < tramLoop.length; i++) {
    const a = tramLoop[i], b = tramLoop[(i + 1) % tramLoop.length];
    layTrackSeg(a.x, a.z, b.x, b.z);
  }
  const railMesh = new THREE.Mesh(railBatch.build(), railMat); railMesh.receiveShadow = true; g.add(railMesh);
  const tieMesh = new THREE.Mesh(tieBatch.build(), tieMat); tieMesh.receiveShadow = true; g.add(tieMesh);
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePoints, 3));
  g.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x26221e })));

  // Steel catenary poles & cantilever bracket arms arching directly over the overhead wire
  const pGeo = new THREE.CylinderGeometry(0.11, 0.15, tramWireY + 0.9, 8); pGeo.translate(0, (tramWireY + 0.9) / 2, 0);
  const armGeo = new THREE.BoxGeometry(0.12, 0.12, 5.8);
  for (const ps of poleSpots) {
    const pg = new THREE.Group();
    pg.position.set(ps.x, 0.15, ps.z);
    pg.rotation.y = Math.atan2(ps.nx, ps.nz);
    const pole = new THREE.Mesh(pGeo, catMat); pole.castShadow = false;
    const arm = new THREE.Mesh(armGeo, catMat); arm.position.set(0, tramWireY + 0.25, 2.75);
    const diag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 3.6), catMat);
    diag.position.set(0, tramWireY - 0.65, 1.5); diag.rotation.x = -0.52;
    pg.add(pole, arm, diag);
    g.add(pg);
  }

  // 8 signed Vintage Tram Stop Shelters
  const tramStops: TramStop[] = [
    { pos: new THREE.Vector3(-40, 0.15, 46.2), name: 'Piazza Santa Lucella', yaw: Math.PI },
    { pos: new THREE.Vector3(90, 0.15, 46.2), name: 'Valli Ave / Halo', yaw: Math.PI },
    { pos: new THREE.Vector3(-185, 0.15, 46.2), name: 'Garment Mile West', yaw: Math.PI },
    { pos: new THREE.Vector3(186.2, 0.15, -35), name: 'Trattoria Row', yaw: -Math.PI / 2 },
    { pos: new THREE.Vector3(186.2, 0.15, -135), name: 'East Harbor Station', yaw: -Math.PI / 2 },
    { pos: new THREE.Vector3(20, 0.15, -186.2), name: 'Civic Hall Plaza', yaw: 0 },
    { pos: new THREE.Vector3(-155, 0.15, -186.2), name: 'City Park North', yaw: 0 },
    { pos: new THREE.Vector3(-216.2, 0.15, -75), name: 'Blue Note / Westside', yaw: Math.PI / 2 },
  ];
  const shelterMat = plain(0x234031, 0.52, 0.45);
  const signTex = canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = '#183324'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e8c47a'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#f3e5c2'; c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center';
    c.fillText('STREETCAR STOP', w / 2, 42);
  });
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffe4aa, emissiveMap: signTex, emissiveIntensity: 0.35 });
  for (const st of tramStops) {
    const sg = new THREE.Group();
    sg.position.copy(st.pos); sg.rotation.y = st.yaw;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 1.8), shelterMat); roof.position.y = 2.65;
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.2, 0.1), new THREE.MeshStandardMaterial({ color: 0x8eaeb4, transparent: true, opacity: 0.32, roughness: 0.08 })); back.position.set(0, 1.35, -0.75);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.65, 0.1), M.iron); p1.position.set(-1.95, 1.32, -0.75);
    const p2 = p1.clone(); p2.position.x = 1.95;
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.45), M.wood); b.position.set(0, 0.48, -0.35);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.52), signMat); sign.position.set(0, 2.95, 0.05);
    const signBack = sign.clone(); signBack.rotation.y = Math.PI; signBack.position.z = -0.05;
    sg.add(roof, back, p1, p2, b, sign, signBack);
    g.add(sg);
  }

  // ---------- 9. Walk-in venues (Phase 11): real carved storefronts + the East Wharf bait shack ----------
  for (const vs of VENUE_SITES) {
    const fy = curbH;
    const t = 0.18;
    const wall = (lx: number, ly: number, lz: number, hx: number, hy: number, hz: number) => { const c = siteToWorld(vs, lx, ly, lz); phys.addStaticBox(c.x, c.y, c.z, hx, hy, hz, vs.rotY); };
    const W = vs.width, D = vs.depth, DW = 0.8, DH = 2.5, H = vs.height;
    // shop front: solid either side of the door (display glass is visual only), lintel above
    wall((-W / 2 + -DW) / 2, (fy + H) / 2, t, (W / 2 - DW) / 2, (fy + H) / 2, t);
    wall((W / 2 + DW) / 2, (fy + H) / 2, t, (W / 2 - DW) / 2, (fy + H) / 2, t);
    wall(0, fy + (DH + H) / 2, t, DW, (H - DH) / 2, t);
    // inner side and back walls so nobody clips into the shell
    wall(0, fy + H / 2, D - t, W / 2, H / 2, t);
    wall(-W / 2 + t, fy + H / 2, D / 2, t, H / 2, D / 2);
    wall(W / 2 - t, fy + H / 2, D / 2, t, H / 2, D / 2);
    if (vs.freestanding) {
      // Weathered clapboard bait shack with a tin gable roof, corner posts and a plank stoop
      const sg = new THREE.Group();
      sg.position.copy(vs.door); sg.rotation.y = vs.rotY;
      const clap = canvasTex(256, 256, (c, w2, h2) => {
        c.fillStyle = '#6f8a86'; c.fillRect(0, 0, w2, h2);
        for (let y = 0; y < h2; y += 16) {
          const gr = c.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#87a29c'); gr.addColorStop(0.8, '#5e7874'); gr.addColorStop(1, '#2e3a38');
          c.fillStyle = gr; c.fillRect(0, y, w2, 16);
        }
        c.globalAlpha = 0.18; for (let i = 0; i < 900; i++) { c.fillStyle = i % 3 ? '#e8e2d2' : '#3a2a1a'; c.fillRect(Math.random() * w2, Math.random() * h2, 1 + Math.random() * 5, 1); }
      });
      clap.wrapS = clap.wrapT = THREE.RepeatWrapping; clap.repeat.set(2.5, 1.2);
      const clapM = new THREE.MeshStandardMaterial({ map: clap, roughness: 0.88 });
      const ow = W + 0.5, od = D + 0.25, wh = H + 0.55;
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.22, wh, od), clapM); sideL.position.set(-ow / 2 + 0.11, fy + wh / 2, od / 2 - 0.05);
      const sideR = sideL.clone(); sideR.position.x = ow / 2 - 0.11;
      const back = new THREE.Mesh(new THREE.BoxGeometry(ow, wh, 0.22), clapM); back.position.set(0, fy + wh / 2, od - 0.11);
      const tin = new THREE.MeshStandardMaterial({ color: 0x8c8f8a, roughness: 0.55, metalness: 0.7, side: THREE.DoubleSide });
      const slope = Math.atan2(1.3, od / 2 + 0.5);
      const rl = Math.hypot(1.3, od / 2 + 0.5);
      const roofA = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.9, 0.06, rl), tin); roofA.position.set(0, fy + wh + 0.65, od / 4 - 0.25); roofA.rotation.x = -slope;
      const roofB = roofA.clone(); roofB.position.z = od * 0.75 + 0.25; roofB.rotation.x = slope;
      const gableShape = new THREE.Shape(); gableShape.moveTo(-0.5, 0); gableShape.lineTo(od / 2, 1.3); gableShape.lineTo(od + 0.5, 0); gableShape.lineTo(-0.5, 0);
      const gGeo = new THREE.ShapeGeometry(gableShape); 
      const gab1 = new THREE.Mesh(gGeo, clapM); gab1.rotation.y = -Math.PI / 2; gab1.position.set(-ow / 2, fy + wh, 0);
      const gab2 = new THREE.Mesh(gGeo, clapM); gab2.rotation.y = Math.PI / 2; gab2.position.set(ow / 2, fy + wh, od);
      const front = new THREE.Mesh(new THREE.BoxGeometry(ow, 0.6, 0.2), clapM); front.position.set(0, fy + wh - 0.3 + 0.02, -0.02);
      const stoop = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.6, 0.16, 1.5), M.wood); stoop.position.set(0, 0.08, -0.75);
      for (const s2 of [sideL, sideR, back, roofA, roofB, gab1, gab2, front, stoop]) { s2.castShadow = cast; s2.receiveShadow = true; sg.add(s2); }
      for (const px of [-ow / 2 - 0.1, ow / 2 + 0.1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, wh + 0.4, 8), M.wood); post.position.set(px, (wh + 0.4) / 2, -1.35); post.castShadow = cast; sg.add(post); }
      const awn = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.5, 0.05, 1.6), tin); awn.position.set(0, wh + 0.32, -0.75); awn.rotation.x = -0.12; sg.add(awn);
      // stacked lobster pots, coiled hawser and a life ring on the front wall
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.075, 8, 18), new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.6 }));
      ring.position.set(-W / 2 + 0.7, 2.1, -0.16); sg.add(ring);
      const potM = new THREE.MeshStandardMaterial({ color: 0x6a5233, roughness: 0.9, wireframe: false });
      for (let i = 0; i < 3; i++) { const pot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.5), potM); pot.position.set(W / 2 + 0.15 - (i % 2) * 0.75, 0.37 + Math.floor(i / 2) * 0.44, -0.9); pot.castShadow = cast; sg.add(pot); }
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 6, 16), new THREE.MeshStandardMaterial({ color: 0xa48c62, roughness: 0.95 })); coil.rotation.x = Math.PI / 2; coil.position.set(-W / 2 - 0.2, 0.24, -0.95); sg.add(coil);
      g.add(sg);
      const rr = siteRect(vs);
      bRects.push({ x0: rr.x0 - 0.25, z0: rr.z0, x1: rr.x1 + 0.25, z1: rr.z1 + 0.25 });
      mapRects.push({ kind: 'building', x0: rr.x0 - 0.25, x1: rr.x1 + 0.25, z0: rr.z0, z1: rr.z1 + 0.25 });
    }
    city.pois[vs.kind] = { id: vs.kind, name: vs.name, pos: outsideDoor(vs), radius: 3.2, kind: vs.kind };
    const spec: InteriorSpec = {
      id: `${vs.kind}@${Math.round(vs.door.x)},${Math.round(vs.door.z)}`,
      kind: vs.kind, name: vs.name, origin: vs.door.clone(), rotY: vs.rotY,
      width: W, depth: D, height: H, floorY: fy, storefront: true, signColor: vs.color,
    };
    city.interiors.push(spec);
  }

  // Outdoor Newsstand / Espresso / Hot Dog Street Kiosks
  const kiosks: KioskSpot[] = [
    { pos: new THREE.Vector3(-12, 0.15, 29), name: 'Piazza Espresso Cart', kind: 'espresso' },
    { pos: new THREE.Vector3(pcx + 7, 0.15, pcz + 14), name: 'Park Hot Dog Stand', kind: 'hotdog' },
    { pos: new THREE.Vector3(24, 0, 118), name: 'Harbor News & Coffee', kind: 'news' },
    { pos: new THREE.Vector3(204, 0, 114), name: 'Marina Hot Dog Cart', kind: 'hotdog' },
  ];
  for (const ks of kiosks) {
    const glbKey = ks.kind === 'hotdog' ? 'landmarks/hot-dog-cart' : 'landmarks/newsstand-kiosk';
    const kg = cloneAsset(glbKey, { targetHeight: ks.kind === 'hotdog' ? 2.4 : 2.9, castShadow: cast });
    if (kg) {
      kg.position.copy(ks.pos);
      kg.rotation.y = ks.pos.z > 100 ? Math.PI : 0;
      g.add(kg);
    } else {
      const fb = new THREE.Group(); fb.position.copy(ks.pos);
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 1.15), M.wood); body.position.y = 0.58;
      fb.add(body); g.add(fb);
    }
  }

  // City bus loops on the wider boulevards
  const busLoops: THREE.Vector3[][] = [
    [new THREE.Vector3(-210, 0, 42.5), new THREE.Vector3(180, 0, 42.5), new THREE.Vector3(182.5, 0, -180), new THREE.Vector3(-210, 0, -182.5)],
    [new THREE.Vector3(-280, 0, 107.5), new THREE.Vector3(260, 0, 107.5), new THREE.Vector3(262.5, 0, -240), new THREE.Vector3(-280, 0, -242.5)],
  ];

  // Emit expanded static batches
  const addM = (b: Batch, m: THREE.Material, castShadow = true) => {
    if (b.empty) return;
    const mesh = new THREE.Mesh(b.build(), m);
    mesh.castShadow = castShadow && cast;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    g.add(mesh);
  };
  addM(B.asphalt, M.asphalt, false);
  addM(B.sidewalk, M.sidewalk, false);
  addM(B.concrete, M.concrete, false);
  addM(B.grass, M.grass, false);
  addM(B.sand, M.sand, false);
  addM(B.stone, M.stone, true);
  addM(B.wood, M.wood, true);
  addM(B.brick, M.brick, true);
  addM(B.brick2, M.brick2, true);
  addM(B.plaster, M.plaster, true);
  addM(B.iron, M.iron, false);
  addM(B.trim, M.trim, true);

  city.group.add(g);

  // Also add expanded traffic loops so civilian cars drive seamlessly across the huge city!
  city.trafficLoops.push(
    [new THREE.Vector3(-207.5, 0, 37.5), new THREE.Vector3(177.5, 0, 37.5), new THREE.Vector3(177.5, 0, -177.5), new THREE.Vector3(-207.5, 0, -177.5)],
    [new THREE.Vector3(-277.5, 0, 102.5), new THREE.Vector3(257.5, 0, 102.5), new THREE.Vector3(257.5, 0, -237.5), new THREE.Vector3(-277.5, 0, -237.5)],
  );

  // Add park & outer avenue lamps
  for (const [lx, lz] of [[-180, -140], [-140, -140], [-160, -162], [-160, -118], [186, 65], [186, -80], [-216, -20], [-216, -120]]) {
    city.lamps.push(new THREE.Vector3(lx, 4.0, lz));
  }

  return {
    slipways,
    tramLoop,
    tramWireY,
    tramStops,
    busLoops,
    kiosks,
    lighthouseBeam: beamPivot,
    benchSpots,
    parkCenter: new THREE.Vector3(pcx, curbH, pcz),
  };
}
