import * as THREE from 'three/webgpu';
import {
  Fn,
  vec2,
  vec3,
  vec4,
  float,
  dot,
  cos,
  clamp,
  length,
  normalize,
  positionWorld,
  positionView,
  cameraViewMatrix,
} from 'three/tsl';
import { Batch, rng, WHITE } from './geo';
import { pbr, plain, canvasTex, patchWeather, weatherUniforms } from './materials';
import type { Physics } from './physics';
import type { PropSpec } from './props';
import { decorateCity } from './cityDetail';
import { buildArchKit } from './archKit';
import { expandWorld, type ExpandedWorldMeta } from './worldExpand';
import { buildCoastalHorizon } from './natureKit';

// Little Calabria, Porto Vero, 1954. A procedural district slice laid out on a street grid
// with hand-placed landmarks. +x is east, +z is south (toward the harbor), y is up.

export const XS = [-110, -40, 30, 100];      // north-south streets (x of centreline)
export const ZS = [-100, -30, 40, 105];      // east-west streets (z of centreline); 105 is the harbor front
export const RW = 5;                          // half road width
export const SW = 3.5;                        // sidewalk width
export const WORLD = { x0: -150, x1: 150, z0: -140, z1: 125 };
export const COBBLE_X = new Set([-40, 30]);   // cobbled north-south streets
export const COBBLE_Z = new Set([40]);

export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface POI { id: string; name: string; pos: THREE.Vector3; radius: number; kind: string; heading?: number }
export interface ParkSpot { pos: THREE.Vector3; heading: number }
export interface MapRect extends Rect { kind: 'block' | 'building' | 'road' | 'water' | 'piazza' | 'pier' | 'landmark' | 'quay'; label?: string }

export interface CityData {
  group: THREE.Group;
  pois: Record<string, POI>;
  parkSpots: ParkSpot[];
  lamps: THREE.Vector3[];
  lampAlive: boolean[];
  propSpecs: PropSpec[];
  sidewalkLoops: THREE.Vector3[][];
  trafficLoops: THREE.Vector3[][];
  mapRects: MapRect[];
  litWindowMat: THREE.MeshStandardNodeMaterial;
  shopGlassMat: THREE.MeshStandardNodeMaterial;
  lampGlassMat: THREE.MeshStandardMaterial;
  roseMat: THREE.MeshStandardMaterial;
  neonMats: (THREE.MeshStandardMaterial | THREE.MeshStandardNodeMaterial)[];
  water: THREE.Mesh;
  buildingRects: Rect[];
  interiors: InteriorSpec[];
  expanded: ExpandedWorldMeta;
}

const xBlocks: [number, number][] = [[-150, -118.5], [-101.5, -48.5], [-31.5, 21.5], [38.5, 91.5], [108.5, 150]];
const zBlocks: [number, number][] = [[-140, -108.5], [-91.5, -38.5], [-21.5, 31.5], [48.5, 96.5]];

const SHOP_NAMES = ['Salumeria Greco', 'Barbiere Totò', 'Farmacia Santa Lucella', 'Caffè Napoli', 'Macelleria Conti', 'Tabacchi', 'Pasticceria Esposito', 'Ferramenta Rizzo', 'Lavanderia', 'Frutta e Verdura', 'Banco di Porto Vero', 'Calzolaio', 'Libreria Dante', 'Vini e Olio', 'Gioielleria Amato', 'Pizzeria Vesuvio', 'Drugs · Soda Fountain', 'Radio & TV Repair', 'Hardware', 'Lucky Laundry'];
const AWNING_COLORS = [0x7a1f1c, 0x1f4a2c, 0x23385e, 0x8a6a2a, 0x5b2a4a, 0x2c2c2c, 0x6b3a1e];
const PLASTER_TINTS = [0xbca482, 0xa88563, 0xc7b598, 0xa87c65, 0x9b8c74, 0xb4956e, 0x8d978a];
const PAINT = [0x2b3a2e, 0x3b2420, 0x1e2a3a, 0x3a3328, 0x5a1c18, 0x223322];

interface Lot { x0: number; z0: number; x1: number; z1: number; face: 'n' | 's' | 'e' | 'w'; floors: number; mat: number; tint: THREE.Color; shop?: string; special?: string; fire: boolean; exposed: string; interior?: string }
/** A walk-in ground-floor room. Local frame: origin at the centre of the front wall at street level, +x along the facade, +z into the building. */
export interface InteriorSpec { id: string; kind: string; name: string; origin: THREE.Vector3; rotY: number; width: number; depth: number; height: number; floorY: number; storefront?: boolean; signColor?: string }

export function buildCity(phys: Physics, quality: number): CityData {
  const R = rng(1954);
  const group = new THREE.Group();
  group.name = 'city';
  const pois: Record<string, POI> = {};
  const parkSpots: ParkSpot[] = [];
  const lamps: THREE.Vector3[] = [];
  const mapRects: MapRect[] = [];
  const buildingRects: Rect[] = [];

  // ---------- materials ----------
  const M = {
    asphalt: pbr('asphalt', { color: 0x6e727a, puddles: true, normalScale: 1.15 }),
    cobble: pbr('cobble', { color: 0x807e7a, puddles: true, normalScale: 1.65 }),
    sidewalk: pbr('sidewalk', { color: 0x908a80, puddles: true, normalScale: 1.90 }),
    concrete: pbr('concrete', { color: 0x8e8a82, puddles: true, normalScale: 1.35 }),
    brick: pbr('brick', { vertexColors: true, archGI: true, normalScale: 1.35 }),
    brick2: pbr('brick2', { vertexColors: true, archGI: true, normalScale: 1.35 }),
    plaster: pbr('plaster', { vertexColors: true, archGI: true, normalScale: 1.85 }),
    stone: pbr('stone', { vertexColors: true, archGI: true, normalScale: 1.55 }),
    roof: pbr('roof', { color: 0x696764 }),
    wood: pbr('wood', { vertexColors: true }),
    shutter: pbr('shutter', { vertexColors: true, metal: 0.4 }),
    paint: (() => {
      const panelTex = canvasTex(256, 256, (c, w, h) => {
        c.fillStyle = '#e6e2da'; c.fillRect(0, 0, w, h);
        // Subtle weathered wood grain streaks
        for (let i = 0; i < 64; i++) {
          c.fillStyle = i % 2 ? 'rgba(0,0,0,0.025)' : 'rgba(255,255,255,0.02)';
          c.fillRect(0, i * 4, w, 2);
        }
        // Molded vertical pilaster pilasters + upper frieze
        c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(0, 0, w, 14);
        c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(0, 14, w, 4);
        c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, 178, w, 10);
        // Recessed wainscoting panels along lower apron
        for (let x = 10; x < w - 10; x += 60) {
          c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x, 198, 48, 38);
          c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + 2, 200, 44, 34);
          c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(x + 6, 204, 36, 26);
        }
        // Side fluted pilaster edge strips
        c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(0, 0, 8, h); c.fillRect(w - 8, 0, 8, h);
        // Bottom marble/kickboard grime gradient
        const gr = c.createLinearGradient(0, h - 24, 0, h);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(12,10,8,0.48)');
        c.fillStyle = gr; c.fillRect(0, h - 24, w, 24);
      });
      panelTex.wrapS = panelTex.wrapT = THREE.RepeatWrapping;
      return plain(0xffffff, 0.56, 0.08, { map: panelTex, vertexColors: true }, true, true);
    })(),
    iron: plain(0x1c1c1e, 0.52, 0.78),
    trim: plain(0xd8d0c0, 0.68, 0, { vertexColors: true }, true, true),
  };
  const mats = [M.brick, M.brick2, M.plaster, M.stone];

  const B = {
    asphalt: new Batch(6), cobble: new Batch(2.5), sidewalk: new Batch(2.1), concrete: new Batch(3.2),
    brick: new Batch(2.2), brick2: new Batch(2.6), plaster: new Batch(3), stone: new Batch(3), roof: new Batch(4),
    wood: new Batch(2), shutter: new Batch(2.5), paint: new Batch(2), iron: new Batch(1), trim: new Batch(2),
    awning: new Batch(1), shopGlass: new Batch(1), roofTile: new Batch(2),
  };
  const facadeBatches = [B.brick, B.brick2, B.plaster, B.stone];

  // ---------- ground, roads ----------
  B.asphalt.quad([WORLD.x0 - 10, 0, WORLD.z1 + 1], [WORLD.x1 + 10, 0, WORLD.z1 + 1], [WORLD.x1 + 10, 0, WORLD.z0 - 10], [WORLD.x0 - 10, 0, WORLD.z0 - 10]);
  phys.addStaticBox(0, -0.5, (WORLD.z0 + WORLD.z1) / 2 - 5, 170, 0.5, (WORLD.z1 - WORLD.z0) / 2 + 5, 0, 1.0);
  for (const x of XS) {
    mapRects.push({ kind: 'road', x0: x - RW, x1: x + RW, z0: WORLD.z0, z1: ZS[3] + RW });
    if (COBBLE_X.has(x)) B.cobble.quad([x - RW, 0.004, ZS[3] + RW], [x + RW, 0.004, ZS[3] + RW], [x + RW, 0.004, WORLD.z0], [x - RW, 0.004, WORLD.z0]);
  }
  for (const z of ZS) {
    mapRects.push({ kind: 'road', x0: WORLD.x0, x1: WORLD.x1, z0: z - RW, z1: z + RW });
    if (COBBLE_Z.has(z)) B.cobble.quad([WORLD.x0, 0.006, z + RW], [WORLD.x1, 0.006, z + RW], [WORLD.x1, 0.006, z - RW], [WORLD.x0, 0.006, z - RW]);
  }
  // centre-line paint dashes on asphalt streets
  const dash = new Batch(1);
  const yellow = new THREE.Color(0xc9a23a);
  for (const z of ZS) for (let x = WORLD.x0; x < WORLD.x1; x += 6) { if (XS.some((sx) => Math.abs(x + 1.5 - sx) < RW + 1) || COBBLE_Z.has(z)) continue; dash.quad([x, 0.01, z + 0.08], [x + 3, 0.01, z + 0.08], [x + 3, 0.01, z - 0.08], [x, 0.01, z - 0.08], yellow); }
  for (const x of XS) { if (COBBLE_X.has(x)) continue; for (let z = WORLD.z0; z < ZS[3]; z += 6) { if (ZS.some((sz) => Math.abs(z + 1.5 - sz) < RW + 1)) continue; dash.quad([x - 0.08, 0.01, z + 3], [x + 0.08, 0.01, z + 3], [x + 0.08, 0.01, z], [x - 0.08, 0.01, z], yellow); } }
  group.add(new THREE.Mesh(dash.build(), plain(0xffffff, 0.7, 0, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 })));

  // ---------- blocks with sidewalks ----------
  const blocks: Rect[] = [];
  for (const [x0, x1] of xBlocks) for (const [z0, z1] of zBlocks) blocks.push({ x0, x1, z0, z1 });
  const center = blocks.find((b) => b.x0 === -31.5 && b.z0 === -21.5)!;
  const curbH = 0.15;
  for (const b of blocks) {
    const r = { x0: b.x0 - SW, x1: b.x1 + SW, z0: b.z0 - SW, z1: b.z1 + SW };
    const batch = b === center ? B.cobble : B.sidewalk;
    batch.aabb(r.x0, 0, r.z0, r.x1, curbH, r.z1, WHITE, 'ny');
    phys.addStaticBox((r.x0 + r.x1) / 2, curbH / 2, (r.z0 + r.z1) / 2, (r.x1 - r.x0) / 2, curbH / 2, (r.z1 - r.z0) / 2);
    mapRects.push({ kind: b === center ? 'piazza' : 'block', ...r });
  }
  // harbor quay (south of harbor street) and edge wall
  const quayZ0 = ZS[3] + RW, quayZ1 = WORLD.z1;
  B.concrete.aabb(WORLD.x0 - 10, -0.02, quayZ0, WORLD.x1 + 10, 0.0, quayZ1, WHITE, 'ny');
  B.stone.aabb(WORLD.x0 - 10, -3, quayZ1 - 0.6, WORLD.x1 + 10, 0.05, quayZ1, new THREE.Color(0x8a8378), 'ny');
  mapRects.push({ kind: 'quay', x0: WORLD.x0, x1: WORLD.x1, z0: quayZ0, z1: quayZ1 });
  // barrier along the quay edge, gap for Pier 9 at x -66..-54
  const pierX0 = -66, pierX1 = -54, pierZ1 = 178;
  phys.addStaticBox((WORLD.x0 + pierX0) / 2, 1, quayZ1 + 0.3, (pierX0 - WORLD.x0) / 2, 1.2, 0.3);
  phys.addStaticBox((pierX1 + WORLD.x1) / 2, 1, quayZ1 + 0.3, (WORLD.x1 - pierX1) / 2, 1.2, 0.3);
  // bollards and chains along the quay
  const bollards: THREE.Vector3[] = [];
  for (let x = WORLD.x0 + 4; x < WORLD.x1; x += 7) if (x < pierX0 - 1 || x > pierX1 + 1) bollards.push(new THREE.Vector3(x, 0, quayZ1 - 0.9));
  // world boundary walls moved outward by expandWorld() so Garment Mile, Civic Hall, Marina & Harbor Island are open!

  // Pier 9: timber deck on piles
  const deckY = 0.35;
  B.wood.aabb(pierX0, deckY - 0.25, quayZ1 - 0.6, pierX1, deckY, pierZ1, new THREE.Color(0x9c8a72), '', 2);
  phys.addStaticBox((pierX0 + pierX1) / 2, deckY - 0.25 / 2, (quayZ1 + pierZ1) / 2, (pierX1 - pierX0) / 2, 0.125, (pierZ1 - quayZ1) / 2 + 0.3);
  phys.addStaticBox(pierX0 - 0.1, 1, (quayZ1 + pierZ1) / 2, 0.1, 1.2, (pierZ1 - quayZ1) / 2);
  phys.addStaticBox(pierX1 + 0.1, 1, (quayZ1 + pierZ1) / 2, 0.1, 1.2, (pierZ1 - quayZ1) / 2);
  phys.addStaticBox((pierX0 + pierX1) / 2, 1, pierZ1 + 0.1, 6, 1.2, 0.1);
  // ramp from quay up onto the deck so the step is gentle
  const piles: THREE.Vector3[] = [];
  for (let z = quayZ1 + 2; z < pierZ1; z += 4) { piles.push(new THREE.Vector3(pierX0 + 0.3, 0, z), new THREE.Vector3(pierX1 - 0.3, 0, z)); }
  // rope rails + sturdy timber stanchion posts so rails sit solidly on the pier deck
  const railC = new THREE.Color(0x6b5a45);
  for (const x of [pierX0 + 0.14, pierX1 - 0.14]) {
    B.wood.aabb(x - 0.06, deckY + 0.9, quayZ1, x + 0.06, deckY + 1.0, pierZ1, railC);
    B.wood.aabb(x - 0.04, deckY + 0.48, quayZ1, x + 0.04, deckY + 0.54, pierZ1, railC);
    for (let z = quayZ1 + 0.6; z <= pierZ1 - 0.2; z += 4) {
      B.wood.aabb(x - 0.09, deckY, z - 0.09, x + 0.09, deckY + 1.06, z + 0.09, new THREE.Color(0x524434));
    }
  }
  B.wood.aabb(pierX0, deckY + 0.9, pierZ1 - 0.16, pierX1, deckY + 1.0, pierZ1 - 0.04, railC);
  B.wood.aabb(pierX0, deckY + 0.48, pierZ1 - 0.14, pierX1, deckY + 0.54, pierZ1 - 0.06, railC);
  for (let x = pierX0 + 3; x <= pierX1 - 3; x += 3) {
    B.wood.aabb(x - 0.09, deckY, pierZ1 - 0.2, x + 0.09, deckY + 1.06, pierZ1 - 0.02, new THREE.Color(0x524434));
  }
  mapRects.push({ kind: 'pier', x0: pierX0, x1: pierX1, z0: quayZ1, z1: pierZ1, label: 'Pier 9' });
  // Troopship moored east of Pier 9: collision volume + gangway here; real sculpted cargo-ship.glb mounted in cityDetail.ts
  const shipX0 = -49, shipX1 = -31, shipZ0 = 132, shipZ1 = 196;
  B.wood.aabb(-54.2, 0.35, 148.5, -48.6, 0.55, 151.5, new THREE.Color(0x5c4a38)); // timber gangway landing stage
  B.wood.aabb(-54.2, 1.15, 148.55, -48.6, 1.25, 148.67, new THREE.Color(0x46382b)); // north handrail
  B.wood.aabb(-54.2, 1.15, 151.33, -48.6, 1.25, 151.45, new THREE.Color(0x46382b)); // south handrail
  phys.addStaticBox((shipX0 + shipX1) / 2, 0.75, (shipZ0 + shipZ1) / 2, (shipX1 - shipX0) / 2, 3.75, (shipZ1 - shipZ0) / 2);
  mapRects.push({ kind: 'landmark', x0: shipX0, x1: shipX1, z0: shipZ0, z1: shipZ1, label: 'Freighter' });

  // ---------- lots ----------
  const lots: Lot[] = [];
  const DEPTH = 14;
  const makeRow = (b: Rect, face: Lot['face']) => {
    const horizontal = face === 'n' || face === 's';
    const a0 = horizontal ? b.x0 : b.z0 + DEPTH, a1 = horizontal ? b.x1 : b.z1 - DEPTH;
    let a = a0;
    while (a1 - a > 4) {
      let w = R.range(8, 13);
      if (a1 - (a + w) < 7) w = a1 - a;
      const isFirst = a === a0, isLast = a + w >= a1 - 0.01;
      const lot: Lot = { x0: 0, x1: 0, z0: 0, z1: 0, face, floors: R.int(3, 5), mat: R.pick([0, 0, 1, 2, 2, 3]), tint: new THREE.Color(1, 1, 1), fire: R.chance(0.45), exposed: '' };
      if (horizontal) { lot.x0 = a; lot.x1 = a + w; if (face === 'n') { lot.z0 = b.z0; lot.z1 = b.z0 + DEPTH; } else { lot.z0 = b.z1 - DEPTH; lot.z1 = b.z1; } if (isFirst) lot.exposed += 'w'; if (isLast) lot.exposed += 'e'; }
      else { lot.z0 = a; lot.z1 = a + w; if (face === 'w') { lot.x0 = b.x0; lot.x1 = b.x0 + DEPTH; } else { lot.x0 = b.x1 - DEPTH; lot.x1 = b.x1; } }
      if (lot.mat === 2) lot.tint.setHex(R.pick(PLASTER_TINTS));
      else if (lot.mat === 3) lot.tint.setHex(0xc8bfae);
      else lot.tint.setRGB(R.range(0.85, 1), R.range(0.82, 0.95), R.range(0.8, 0.92));
      lots.push(lot);
      a += w;
    }
  };
  for (const b of blocks) {
    if (b === center) continue;
    const outerW = b.x0 === -150, outerE = b.x1 === 150, outerN = b.z0 === -140;
    if (!outerN) makeRow(b, 'n');
    makeRow(b, 's');
    if (!outerW) makeRow(b, 'w');
    if (!outerE) makeRow(b, 'e');
    // outer edge blocks get a solid backdrop row so the world feels enclosed
    if (outerN) { B.brick.aabb(b.x0, 0, b.z0, b.x1, 18, b.z0 + 6, new THREE.Color(0.75, 0.7, 0.66), 'ny'); }
    if (outerW) { B.brick.aabb(b.x0, 0, b.z0, b.x0 + 6, 18, b.z1, new THREE.Color(0.75, 0.7, 0.66), 'ny'); }
    if (outerE) { B.brick.aabb(b.x1 - 6, 0, b.z0, b.x1, 18, b.z1, new THREE.Color(0.75, 0.7, 0.66), 'ny'); }
    // courtyard filler roofs (low sheds) so gaps between rows read as built-up
    const ix0 = b.x0 + DEPTH, ix1 = b.x1 - DEPTH, iz0 = b.z0 + DEPTH, iz1 = b.z1 - DEPTH;
    if (ix1 - ix0 > 2 && iz1 - iz0 > 2) { B.brick2.aabb(ix0, 0, iz0, ix1, 6, iz1, new THREE.Color(0.7, 0.66, 0.62), 'ny'); phys.addStaticBox((ix0 + ix1) / 2, 3, (iz0 + iz1) / 2, (ix1 - ix0) / 2, 3, (iz1 - iz0) / 2); }
  }

  // landmark assignments
  const nearestLot = (x: number, z: number, face: Lot['face']) => {
    let best: Lot | null = null, bd = 1e9;
    for (const l of lots) { if (l.face !== face || l.special) continue; const d = Math.hypot((l.x0 + l.x1) / 2 - x, (l.z0 + l.z1) / 2 - z); if (d < bd) { bd = d; best = l; } }
    return best!;
  };
  const assign = (x: number, z: number, face: Lot['face'], special: string, shop: string, extra: Partial<Lot> = {}) => { const l = nearestLot(x, z, face); l.special = special; l.shop = shop; Object.assign(l, extra); return l; };
  const bakery = assign(45, 5, 'w', 'bakery', 'Forno Valli', { mat: 2, tint: new THREE.Color(0xe3d6bd), floors: 4, fire: true });
  const tailor = assign(-55, 5, 'e', 'tailor', 'Sartoria Bellini', { mat: 3, floors: 4, fire: false });
  const garage = assign(-75, 50, 'n', 'garage', 'Valli Motors', { mat: 0, floors: 3, fire: false });
  const club = assign(-5, 50, 'n', 'club', 'Club Corallo', { mat: 3, floors: 4, fire: false });
  const chop = assign(65, -40, 's', 'chop', 'Russo Auto Wrecking', { mat: 1, floors: 3, fire: false });
  // petrol station lot: clear lots in the NW corner of block [38.5,91.5]x[48.5,96.5]
  const gas: Rect = { x0: 38.5, x1: 66, z0: 48.5, z1: 70 };
  for (let i = lots.length - 1; i >= 0; i--) { const l = lots[i]; if (l.x0 < gas.x1 && l.x1 > gas.x0 && l.z0 < gas.z1 && l.z1 > gas.z0) lots.splice(i, 1); }
  // generic shops on ground floors facing streets
  let si = 0;
  for (const l of lots) if (!l.special && R.chance(0.42)) l.shop = SHOP_NAMES[si++ % SHOP_NAMES.length];
  // walk-in interiors (seamless doors): landmarks plus shops, the player's flat and a few homes
  bakery.interior = 'bakery'; tailor.interior = 'clothing'; club.interior = 'club';
  const venue = (x: number, z: number, face: Lot['face'], kind: string, name: string | undefined, extra: Partial<Lot> = {}) => { const l = assign(x, z, face, kind, name as string, { fire: false, ...extra }); l.interior = kind; if (!name) l.shop = undefined; return l; };
  venue(95, -5, 'e', 'diner', 'Lucky Star Diner', { mat: 2, tint: new THREE.Color(0xe8dcc8) });
  venue(-28, -62, 'w', 'general', 'Greco Grocery & Sundries');
  venue(18, -62, 'e', 'gunshop', 'Rizzo Sporting Goods', { mat: 1 });
  venue(-80, 30, 's', 'barber', 'Barbiere Totò');
  venue(95, 25, 'e', 'dealer', 'Moretti Motor Sales', { mat: 3 });
  venue(-25, 94, 's', 'driveIn', 'Starlite Burgers', { mat: 2, tint: new THREE.Color(0xf0e6d6) });
  venue(-110 + 14, -62, 'e', 'cinema', 'Bijou Theatre', { mat: 3, floors: 4 });
  venue(0, -95, 'n', 'precinct', '12th Precinct', { mat: 1, floors: 3, tint: new THREE.Color(0xb8b4aa) });
  venue(-85, 94, 's', 'apartment', undefined, { mat: 1, floors: 4 });
  venue(-60, -95, 'n', 'home', undefined); venue(60, -95, 'n', 'home', undefined); venue(-122, 0, 'e', 'home', undefined); venue(88, 80, 'e', 'home', undefined);
  const interiors: InteriorSpec[] = [];
  /** Hollow a rectangular special building whose front faces +z/-z/+x/-x (doorway centred at doorAlong). */
  const hollow = (kind: string, name: string, origin: THREE.Vector3, rotY: number, Wd: number, D: number, Hh: number, roomH: number, DW: number, DH: number, floorY: number, doorAlong = 0) => {
    const t = 0.18;
    const wall = (lx: number, ly: number, lz: number, hx: number, hy: number, hz: number) => { const c = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(origin); phys.addStaticBox(c.x, c.y, c.z, hx, hy, hz, rotY); };
    const l0 = -Wd / 2, r0 = doorAlong - DW, l1 = doorAlong + DW, r1 = Wd / 2;
    wall((l0 + r0) / 2, DH / 2, t, (r0 - l0) / 2, DH / 2, t); wall((l1 + r1) / 2, DH / 2, t, (r1 - l1) / 2, DH / 2, t);
    wall(0, (DH + Hh) / 2, t, Wd / 2, (Hh - DH) / 2, t);
    wall(0, Hh / 2, D - t, Wd / 2, Hh / 2, t); wall(-Wd / 2 + t, Hh / 2, D / 2, t, Hh / 2, D / 2); wall(Wd / 2 - t, Hh / 2, D / 2, t, Hh / 2, D / 2);
    if (Hh > roomH + 0.2) wall(0, (roomH + Hh) / 2, D / 2, Wd / 2, (Hh - roomH) / 2, D / 2);
    if (floorY > 0.2) wall(0, floorY / 2, D / 2, Wd / 2, floorY / 2, D / 2);
    interiors.push({ id: `${kind}@${Math.round(origin.x)},${Math.round(origin.z)}`, kind, name, origin, rotY, width: Wd, depth: D, height: roomH, floorY });
  };

  // ---------- buildings ----------
  const windowsT: THREE.Matrix4[] = [], litT: THREE.Matrix4[] = [];
  const shopSigns: { lot: Lot; text: string }[] = [];
  const fe = B.iron;
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const faceInfo = (face: Lot['face']) => {
    switch (face) { case 'n': return { n: [0, -1], rot: Math.PI }; case 's': return { n: [0, 1], rot: 0 }; case 'w': return { n: [-1, 0], rot: -Math.PI / 2 }; default: return { n: [1, 0], rot: Math.PI / 2 }; }
  };
  const groundH = 4.2, floorH = 3.4;

  for (const l of lots) {
    const H = groundH + (l.floors - 1) * floorH;
    const batch = facadeBatches[l.mat];
    const frontKey = ({ n: 'nz', s: 'pz', w: 'nx', e: 'px' } as const)[l.face];
    batch.aabb(l.x0, 0, l.z0, l.x1, H, l.z1, l.tint, l.interior ? 'ny' + frontKey : 'ny');
    // replace roof top with tar roof: draw roof slightly above
    B.roof.quad([l.x0, H + 0.01, l.z1], [l.x1, H + 0.01, l.z1], [l.x1, H + 0.01, l.z0], [l.x0, H + 0.01, l.z0]);
    // parapet
    const pc = l.tint.clone().multiplyScalar(0.92);
    batch.aabb(l.x0, H, l.z0, l.x1, H + 0.8, l.z0 + 0.3, pc, 'ny'); batch.aabb(l.x0, H, l.z1 - 0.3, l.x1, H + 0.8, l.z1, pc, 'ny');
    batch.aabb(l.x0, H, l.z0, l.x0 + 0.3, H + 0.8, l.z1, pc, 'ny'); batch.aabb(l.x1 - 0.3, H, l.z0, l.x1, H + 0.8, l.z1, pc, 'ny');
    if (!l.interior) phys.addStaticBox((l.x0 + l.x1) / 2, H / 2, (l.z0 + l.z1) / 2, (l.x1 - l.x0) / 2, H / 2, (l.z1 - l.z0) / 2);
    buildingRects.push({ x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1 });
    mapRects.push({ kind: l.special ? 'landmark' : 'building', x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, label: l.special ? l.shop : undefined });

    const fi = faceInfo(l.face);
    const horizontal = l.face === 'n' || l.face === 's';
    const width = horizontal ? l.x1 - l.x0 : l.z1 - l.z0;
    // facade origin: centre of the front face at ground
    const fx = horizontal ? (l.x0 + l.x1) / 2 : (l.face === 'w' ? l.x0 : l.x1);
    const fz = horizontal ? (l.face === 'n' ? l.z0 : l.z1) : (l.z0 + l.z1) / 2;
    const nx = fi.n[0], nz = fi.n[1];
    const ax = -nz, az = nx; // along-facade direction (right when facing the building is -along; fine)
    const P = (along: number, y: number, out: number) => new THREE.Vector3(fx + ax * along + nx * out, y, fz + az * along + nz * out);
    if (l.interior) {
      // hollow ground floor: front wall with a doorway, inner walls and ceiling as colliders
      const DW = 0.75, DH = 2.5, Wd = width, D = horizontal ? l.z1 - l.z0 : l.x1 - l.x0;
      const q = (a0: number, a1: number, y0: number, y1: number) => { const A = P(a1, y0, 0), Bq = P(a0, y0, 0), C = P(a0, y1, 0), Dq = P(a1, y1, 0); batch.quad([A.x, A.y, A.z], [Bq.x, Bq.y, Bq.z], [C.x, C.y, C.z], [Dq.x, Dq.y, Dq.z], l.tint); };
      q(-Wd / 2, -DW, 0, DH); q(DW, Wd / 2, 0, DH); q(-Wd / 2, Wd / 2, DH, H);
      const rotY = Math.atan2(-nx, -nz);
      const origin = new THREE.Vector3(fx, 0, fz);
      const wall = (lx: number, ly: number, lz: number, hx: number, hy: number, hz: number) => { const c = new THREE.Vector3(lx, ly, lz).applyAxisAngle(up, rotY).add(origin); phys.addStaticBox(c.x, c.y, c.z, hx, hy, hz, rotY); };
      const t = 0.15;
      wall(-(Wd / 2 + DW) / 2, DH / 2, t, (Wd / 2 - DW) / 2, DH / 2, t); wall((Wd / 2 + DW) / 2, DH / 2, t, (Wd / 2 - DW) / 2, DH / 2, t);
      wall(0, (DH + H) / 2, t, Wd / 2, (H - DH) / 2, t);
      wall(0, H / 2, D - t, Wd / 2, H / 2, t); wall(-Wd / 2 + t, H / 2, D / 2, t, H / 2, D / 2); wall(Wd / 2 - t, H / 2, D / 2, t, H / 2, D / 2);
      wall(0, (groundH + H) / 2, D / 2, Wd / 2, (H - groundH) / 2 + 0.01, D / 2); // upper floors stay solid
      interiors.push({ id: `${l.interior}@${Math.round(fx)},${Math.round(fz)}`, kind: l.interior, name: l.shop || (l.interior === 'apartment' ? 'Your flat' : 'Apartment house'), origin, rotY, width: Wd, depth: D, height: groundH, floorY: curbH });
    }
    // cornice + string course
    const cornC = new THREE.Color(0xd6cfc0).multiply(l.mat === 2 ? new THREE.Color(1, 1, 1) : new THREE.Color(0.95, 0.93, 0.9));
    {
      const c = P(0, H - 0.35, 0.25);
      B.trim.box(c.x, c.y, c.z, horizontal ? width / 2 + 0.25 : 0.3, 0.35, horizontal ? 0.3 : width / 2 + 0.25, 0, cornC);
      const s = P(0, groundH, 0.12);
      B.trim.box(s.x, s.y, s.z, horizontal ? width / 2 : 0.15, 0.12, horizontal ? 0.15 : width / 2, 0, cornC);
    }
    // windows on upper floors
    const cols = Math.max(1, Math.floor((width - 1.6) / 2.9));
    const spacing = width / cols;
    tmpQ.setFromAxisAngle(up, fi.rot);
    for (let f = 1; f < l.floors; f++) {
      const y = groundH + (f - 1) * floorH + 1.65;
      for (let c = 0; c < cols; c++) {
        const along = -width / 2 + spacing * (c + 0.5);
        const p = P(along, y, 0.02);
        tmpM.compose(p, tmpQ, tmpS);
        (R.chance(0.48) ? litT : windowsT).push(tmpM.clone());
      }
    }
    // side windows for exposed ends (corner buildings)
    for (const side of l.exposed) {
      const sx = side === 'w' ? l.x0 : l.x1; const rot = side === 'w' ? -Math.PI / 2 : Math.PI / 2;
      const q = new THREE.Quaternion().setFromAxisAngle(up, rot);
      const depthCols = Math.floor((DEPTH - 2) / 3.2);
      for (let f = 1; f < l.floors; f++) for (let c = 0; c < depthCols; c++) {
        const z = l.z0 + 1.6 + c * 3.2 + 1;
        const p = new THREE.Vector3(sx + (side === 'w' ? -0.02 : 0.02), groundH + (f - 1) * floorH + 1.65, z);
        tmpM.compose(p, q, tmpS);
        (R.chance(0.44) ? litT : windowsT).push(tmpM.clone());
      }
    }
    // ground floor: shopfront or residential door + windows
    if (l.shop && l.special !== 'garage' && l.special !== 'chop') {
      const paintC = new THREE.Color(R.pick([0x435847, 0x623b2c, 0x354760, 0x5c4f3b, 0x732d28, 0x3b4d38]));
      if (l.special === 'bakery') paintC.setHex(0x6e4228);
      if (l.special === 'tailor') paintC.setHex(0x2f4362);
      if (l.special === 'club') paintC.setHex(0x6e2024);
      const sw = Math.min(width - 1.0, 9);
      if (l.interior) {
        // shopfront panel split around the walk-in doorway (0.75 m either side of centre)
        const segW = (sw / 2 - 0.75) / 2;
        for (const sgn of [-1, 1]) { const c = P(sgn * (0.75 + segW), 1.9, 0.1); B.paint.box(c.x, c.y, c.z, horizontal ? segW : 0.1, 1.9, horizontal ? 0.1 : segW, 0, paintC); }
        const top = P(0, 3.1, 0.1); B.paint.box(top.x, top.y, top.z, horizontal ? 0.75 : 0.1, 0.7, horizontal ? 0.1 : 0.75, 0, paintC);
      } else {
        const c0 = P(0, 1.9, 0.1);
        B.paint.box(c0.x, c0.y, c0.z, horizontal ? sw / 2 : 0.1, 1.9, horizontal ? 0.1 : sw / 2, 0, paintC);
      }
      // display windows (two crisp 0..1 UV-mapped interior display panes) + door
      const glassW = (sw - 1.6) / 2;
      const vq = (p: THREE.Vector3): [number, number, number] => [p.x, p.y, p.z];
      for (const s of [-1, 1]) {
        const cx = s * (0.8 + glassW / 2);
        const hw = glassW / 2;
        const bl = P(cx - hw, 0.6, 0.23), br = P(cx + hw, 0.6, 0.23);
        const tr = P(cx + hw, 2.9, 0.23), tl = P(cx - hw, 2.9, 0.23);
        B.shopGlass.quad(vq(bl), vq(br), vq(tr), vq(tl), WHITE, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
      const d = P(0, 1.2, 0.21);
      if (!l.interior) B.wood.box(d.x, d.y, d.z, horizontal ? 0.55 : 0.03, 1.2, horizontal ? 0.03 : 0.55, 0, new THREE.Color(0x4a3222));
      // sign board
      shopSigns.push({ lot: l, text: l.shop });
      // awning (slanted, striped)
      const aw = new THREE.Color(R.pick(AWNING_COLORS));
      if (l.special === 'bakery') aw.setHex(0x1f4a2c);
      if (l.special === 'club') aw.setHex(0x7a1f1c);
      const a0 = P(-sw / 2, 3.25, 0.2), a1 = P(sw / 2, 3.25, 0.2), a2 = P(sw / 2, 2.55, 1.7), a3 = P(-sw / 2, 2.55, 1.7);
      const v = (p: THREE.Vector3): [number, number, number] => [p.x, p.y, p.z];
      const span = sw;
      B.awning.quad(v(a3), v(a2), v(a1), v(a0), aw, 1, [[0, 0], [span, 0], [span, 1], [0, 1]]);
      const v0 = P(-sw / 2, 2.25, 1.7), v1 = P(sw / 2, 2.25, 1.7);
      B.awning.quad(v(v0), v(v1), v(a2), v(a3), aw, 1, [[0, 0], [span, 0], [span, 0.3], [0, 0.3]]);
    } else if (!l.special || l.interior === 'apartment' || l.interior === 'home') {
      // residential entrance centered inside archKit carved stone archway & wrought-iron stoop rails
      const d = P(0, 1.15, 0.06);
      if (!l.interior) B.wood.box(d.x, d.y, d.z, horizontal ? 0.68 : 0.07, 1.18, horizontal ? 0.07 : 0.68, 0, new THREE.Color(0x6b4428));
      const st = P(0, 0.2, 0.5);
      const stp = new THREE.Vector3(d.x + nx * 0.5, 0.25, d.z + nz * 0.5);
      B.stone.box(stp.x, stp.y, stp.z, horizontal ? 0.9 : 0.45, 0.1, horizontal ? 0.45 : 0.9, 0, new THREE.Color(0.8, 0.78, 0.74));
      void st;
      for (const s of [-1, 1]) {
        const along = s * width * 0.36;
        if (Math.abs(along - ((d.x - fx) * ax + (d.z - fz) * az)) < 1.6) continue;
        tmpM.compose(P(along, 2.0, 0.02), tmpQ, tmpS);
        (R.chance(0.25) ? litT : windowsT).push(tmpM.clone());
      }
    }
    // fire escape on the front
    if (l.fire && l.floors >= 3 && !(l.special && ['garage', 'chop', 'tailor', 'club'].includes(l.special))) {
      const feW = Math.min(4.2, width - 2);
      const feAlong = (l.shop ? width / 2 - feW / 2 - 0.6 : 0) * (R.chance(0.5) ? 1 : -1);
      for (let f = 1; f < l.floors; f++) {
        const y = groundH + (f - 1) * floorH - 0.05;
        const pc = P(feAlong, y, 0.65);
        fe.box(pc.x, pc.y, pc.z, horizontal ? feW / 2 : 0.6, 0.04, horizontal ? 0.6 : feW / 2);
        // rails
        const rc = P(feAlong, y + 0.5, 1.22);
        fe.box(rc.x, rc.y, rc.z, horizontal ? feW / 2 : 0.025, 0.025, horizontal ? 0.025 : feW / 2);
        const rc2 = P(feAlong, y + 0.95, 1.22);
        fe.box(rc2.x, rc2.y, rc2.z, horizontal ? feW / 2 : 0.025, 0.025, horizontal ? 0.025 : feW / 2);
        for (let k = 0; k <= 6; k++) {
          const pp = P(feAlong - feW / 2 + (feW * k) / 6, y + 0.5, 1.22);
          fe.box(pp.x, pp.y, pp.z, 0.015, 0.5, 0.015);
        }
        // stair to the floor above (diagonal approximated with steps)
        if (f < l.floors - 1) {
          for (let s = 0; s < 10; s++) {
            const t = s / 10;
            const sp = P(feAlong - feW / 2 + 0.6 + t * (feW - 1.4), y + 0.1 + t * floorH, 0.95);
            fe.box(sp.x, sp.y, sp.z, horizontal ? 0.12 : 0.3, 0.02, horizontal ? 0.3 : 0.12);
          }
        }
      }
      // drop ladder
      const ly = groundH - 0.05;
      const lp = P(feAlong + feW / 2 - 0.5, ly - 1.4, 1.1);
      fe.box(lp.x, lp.y, lp.z, horizontal ? 0.25 : 0.02, 1.4, horizontal ? 0.02 : 0.25);
    }
    // rooftop clutter
    if (R.chance(0.22) && l.floors >= 4) waterTowers.push(new THREE.Vector3((l.x0 + l.x1) / 2 + R.range(-2, 2), H, (l.z0 + l.z1) / 2 + R.range(-2, 2)));
    if (R.chance(0.6)) { const cx = R.range(l.x0 + 1, l.x1 - 1), cz = R.range(l.z0 + 1, l.z1 - 1); B.brick.aabb(cx - 0.4, H, cz - 0.4, cx + 0.4, H + 1.6, cz + 0.4, l.tint, 'ny'); }
  }

  // ---------- special landmark dressing ----------
  // Valli Motors: wide garage door
  const garageDoor = (l: Lot, name: string, color: number) => {
    const fi = faceInfo(l.face);
    const horizontal = l.face === 'n' || l.face === 's';
    const fx = horizontal ? (l.x0 + l.x1) / 2 : (l.face === 'w' ? l.x0 : l.x1);
    const fz = horizontal ? (l.face === 'n' ? l.z0 : l.z1) : (l.z0 + l.z1) / 2;
    const c = new THREE.Vector3(fx + fi.n[0] * 0.06, 1.8, fz + fi.n[1] * 0.06);
    B.shutter.box(c.x, c.y, c.z, horizontal ? 3 : 0.05, 1.8, horizontal ? 0.05 : 3, 0, new THREE.Color(color));
    shopSigns.push({ lot: l, text: name });
    return new THREE.Vector3(fx + fi.n[0] * 5, 0, fz + fi.n[1] * 5);
  };
  const garageFront = garageDoor(garage, 'VALLI MOTORS · Repairs', 0x6a7a6e);
  const chopFront = garageDoor(chop, 'RUSSO AUTO WRECKING', 0x7a5a3a);

  // Halo Gasoline station
  {
    B.concrete.aabb(gas.x0, 0.0, gas.z0, gas.x1, 0.17, gas.z1, WHITE, 'ny');
    phys.addStaticBox((gas.x0 + gas.x1) / 2, 0.085, (gas.z0 + gas.z1) / 2, (gas.x1 - gas.x0) / 2, 0.085, (gas.z1 - gas.z0) / 2);
    // kiosk at the back
    B.plaster.aabb(52, 0, 63, 64, 4, 70, new THREE.Color(0xf0ece2), 'nynz');
    { const c = new THREE.Color(0xf0ece2); B.plaster.quad([52, 0, 63], [55.6, 0, 63], [55.6, 4, 63], [52, 4, 63], c); B.plaster.quad([57.2, 0, 63], [64, 0, 63], [64, 4, 63], [57.2, 4, 63], c); B.plaster.quad([55.6, 2.5, 63], [57.2, 2.5, 63], [57.2, 4, 63], [55.6, 4, 63], c); }
    B.roof.quad([52, 4.01, 70], [64, 4.01, 70], [64, 4.01, 63], [52, 4.01, 63]);
    B.paint.aabb(51.6, 3.6, 62.6, 64.4, 4.4, 70.4, new THREE.Color(0xb3261e), 'ny');
    B.shopGlass.aabb(58, 0.9, 62.95, 62.5, 2.9, 63.0, WHITE);
    hollow('gasShop', 'Halo Gasoline', new THREE.Vector3(58, 0, 63), 0, 12, 7, 4, 3.6, 0.8, 2.5, 0.17, -1.6);
    mapRects.push({ kind: 'landmark', x0: 52, x1: 64, z0: 63, z1: 70, label: 'Halo Gasoline' });
    // canopy on posts
    const cy = 4.6;
    B.paint.aabb(44, cy, 51, 62, cy + 0.6, 59, new THREE.Color(0xeeeae0), '');
    B.paint.aabb(43.9, cy + 0.25, 50.9, 62.1, cy + 0.6, 59.1, new THREE.Color(0xb3261e), 'ny');
    for (const [px, pz] of [[45, 52], [61, 52], [45, 58], [61, 58]]) { B.paint.aabb(px - 0.15, 0, pz - 0.15, px + 0.15, cy, pz + 0.15, new THREE.Color(0xdcd6ca)); phys.addStaticBox(px, cy / 2, pz, 0.15, cy / 2, 0.15); }
    // pumps (island)
    B.concrete.aabb(47, 0.17, 54.4, 59, 0.35, 55.6, WHITE);
    phys.addStaticBox(53, 0.26, 55, 6, 0.09, 0.6);
    for (const px of [49, 53, 57]) {
      B.paint.aabb(px - 0.35, 0.35, 54.75, px + 0.35, 2.0, 55.25, new THREE.Color(0xc4302b));
      B.paint.aabb(px - 0.3, 1.25, 54.73, px + 0.3, 1.75, 54.76, new THREE.Color(0xeeeeee));
      phys.addStaticBox(px, 1.2, 55, 0.35, 0.85, 0.25);
    }
    pois.pumpA = { id: 'pumpA', name: 'Halo Gasoline', pos: new THREE.Vector3(53, 0, 52.4), radius: 4.2, kind: 'pump' };
    pois.pumpB = { id: 'pumpB', name: 'Halo Gasoline', pos: new THREE.Vector3(53, 0, 57.6), radius: 4.2, kind: 'pump' };
    shopSigns.push({ lot: { x0: 44, x1: 62, z0: 51, z1: 59, face: 'n', floors: 1, mat: 0, tint: WHITE, fire: false, exposed: '' } as Lot, text: 'HALO GASOLINE' });
  }

  // Santa Lucella church in the piazza
  {
    const sc = new THREE.Color(0xd8d0c0);
    const nx0 = -12, nx1 = 2, nz0 = -19, nz1 = 6, nh = 13;
    B.stone.aabb(nx0, 0, nz0, nx1, nh, nz1, sc, 'nypz');
    // front wall with the doorway (x -6.4..-3.6, up to 5 m)
    B.stone.quad([nx0, 0, nz1], [-6.4, 0, nz1], [-6.4, nh, nz1], [nx0, nh, nz1], sc); B.stone.quad([-3.6, 0, nz1], [nx1, 0, nz1], [nx1, nh, nz1], [-3.6, nh, nz1], sc); B.stone.quad([-6.4, 5, nz1], [-3.6, 5, nz1], [-3.6, nh, nz1], [-6.4, nh, nz1], sc);
    // gable roof
    const ridge = nh + 5;
    B.roofTile.quad([nx0 - 0.5, nh, nz1 + 0.5], [(nx0 + nx1) / 2, ridge, nz1 + 0.5], [(nx0 + nx1) / 2, ridge, nz0 - 0.5], [nx0 - 0.5, nh, nz0 - 0.5], new THREE.Color(0x9a5a3e));
    B.roofTile.quad([(nx0 + nx1) / 2, ridge, nz1 + 0.5], [nx1 + 0.5, nh, nz1 + 0.5], [nx1 + 0.5, nh, nz0 - 0.5], [(nx0 + nx1) / 2, ridge, nz0 - 0.5], new THREE.Color(0x9a5a3e));
    // gable facade triangle (front)
    B.stone.quad([nx0, nh, nz1], [nx1, nh, nz1], [(nx0 + nx1) / 2 + 0.01, ridge, nz1], [(nx0 + nx1) / 2 - 0.01, ridge, nz1], sc);
    B.stone.quad([nx1, nh, nz0], [nx0, nh, nz0], [(nx0 + nx1) / 2 - 0.01, ridge, nz0], [(nx0 + nx1) / 2 + 0.01, ridge, nz0], sc);
    // pilasters on facade
    for (const px of [nx0 + 0.6, nx0 + 4.5, nx1 - 4.5, nx1 - 0.6]) B.stone.aabb(px - 0.45, 0, nz1, px + 0.45, nh, nz1 + 0.5, new THREE.Color(0xe4ddd0));
    B.trim.aabb(nx0 - 0.3, nh - 0.6, nz1, nx1 + 0.3, nh, nz1 + 0.7, new THREE.Color(0xe8e2d6));
    // doors and steps
    for (let s = 0; s < 4; s++) B.stone.aabb(nx0 - 1, 0.0, nz1 + 3 - s * 0.75, nx1 + 1, 0.3 + s * 0.15, nz1 + 3 - s * 0.75 + 0.75, new THREE.Color(0xcac2b2), 'ny');
    hollow('church', 'Santa Lucella', new THREE.Vector3(-5, 0, nz1), Math.PI, nx1 - nx0, nz1 - nz0, nh, 11, 1.4, 5, 0.75);
    for (let s = 0; s < 4; s++) { const top = 0.3 + s * 0.15; phys.addStaticBox((nx0 + nx1) / 2, top / 2, nz1 + 3 - s * 0.75 + 0.375, (nx1 - nx0) / 2 + 1, top / 2, 0.375); }
    // bell tower
    const tx0 = 2.5, tx1 = 8.5, tz0 = -1, tz1 = 5, th = 30;
    B.stone.aabb(tx0, 0, tz0, tx1, th, tz1, new THREE.Color(0xd2c9b8), 'ny');
    B.trim.aabb(tx0 - 0.3, th, tz0 - 0.3, tx1 + 0.3, th + 0.6, tz1 + 0.3, new THREE.Color(0xe8e2d6));
    // belfry openings (dark)
    for (const [ox, oz, w, d] of [[(tx0 + tx1) / 2, tz1 + 0.01, 1.2, 0.02], [(tx0 + tx1) / 2, tz0 - 0.01, 1.2, 0.02], [tx1 + 0.01, (tz0 + tz1) / 2, 0.02, 1.2], [tx0 - 0.01, (tz0 + tz1) / 2, 0.02, 1.2]] as const)
      B.iron.box(ox, th - 3.5, oz, w, 2, d);
    // pyramid spire
    const sx = (tx0 + tx1) / 2, sz = (tz0 + tz1) / 2, sy = th + 0.6, sp = th + 9;
    const roofC = new THREE.Color(0x5e6b63);
    B.roofTile.quad([tx0, sy, tz1], [tx1, sy, tz1], [sx + 0.01, sp, sz], [sx - 0.01, sp, sz], roofC);
    B.roofTile.quad([tx1, sy, tz0], [tx0, sy, tz0], [sx - 0.01, sp, sz], [sx + 0.01, sp, sz], roofC);
    B.roofTile.quad([tx1, sy, tz1], [tx1, sy, tz0], [sx, sp, sz - 0.01], [sx, sp, sz + 0.01], roofC);
    B.roofTile.quad([tx0, sy, tz0], [tx0, sy, tz1], [sx, sp, sz + 0.01], [sx, sp, sz - 0.01], roofC);
    B.iron.box(sx, sp + 1.2, sz, 0.08, 1.2, 0.08); B.iron.box(sx, sp + 1.6, sz, 0.5, 0.08, 0.08);
    phys.addStaticBox(sx, th / 2, sz, 3, th / 2, 3);
    mapRects.push({ kind: 'landmark', x0: nx0, x1: tx1, z0: nz0, z1: nz1, label: 'Santa Lucella' });
    pois.church = { id: 'church', name: 'Santa Lucella', pos: new THREE.Vector3(-5, 0, nz1 + 4.5), radius: 4, kind: 'sanctuary' };
    // fountain in the piazza
    const fx = -5, fz = 20;
    fountain = new THREE.Vector3(fx, 0.15, fz);
    phys.addStaticCylinder(fx, 0.55, fz, 0.4, 3.2);
  }

  // ---------- POIs ----------
  pois.bakery = { id: 'bakery', name: 'Forno Valli', pos: new THREE.Vector3(bakery.x0 - 2.5, 0, (bakery.z0 + bakery.z1) / 2), radius: 2.2, kind: 'mission' };
  pois.tailor = { id: 'tailor', name: 'Sartoria Bellini', pos: new THREE.Vector3(tailor.x1 + 2.2, 0, (tailor.z0 + tailor.z1) / 2), radius: 2.0, kind: 'clothing' };
  pois.garage = { id: 'garage', name: 'Valli Motors', pos: garageFront.clone(), radius: 4, kind: 'garage' };
  pois.chop = { id: 'chop', name: 'Russo Auto Wrecking', pos: chopFront.clone(), radius: 4.5, kind: 'chop' };
  pois.club = { id: 'club', name: 'Club Corallo', pos: new THREE.Vector3((club.x0 + club.x1) / 2, 0, club.z0 - 2.2), radius: 2, kind: 'club' };
  pois.pier = { id: 'pier', name: 'Pier 9', pos: new THREE.Vector3(-60, deckY, 150), radius: 3, kind: 'start' };
  pois.pierBase = { id: 'pierBase', name: 'Pier 9', pos: new THREE.Vector3(-60, 0, 119), radius: 3, kind: 'spot', heading: 0 };

  // ---------- emit meshes ----------
  const shadowCast = quality >= 1;
  const add = (b: Batch, m: THREE.Material, cast = true, receive = true) => { if (b.empty) return null; const mesh = new THREE.Mesh(b.build(), m); mesh.castShadow = cast && shadowCast; mesh.receiveShadow = receive; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); group.add(mesh); return mesh; };
  add(B.asphalt, M.asphalt, false); add(B.cobble, M.cobble, false); add(B.sidewalk, M.sidewalk, false); add(B.concrete, M.concrete, false);
  facadeBatches.forEach((b, i) => add(b, mats[i]));
  add(B.roof, M.roof, false); add(B.wood, M.wood); add(B.shutter, M.shutter); add(B.paint, M.paint); add(B.iron, M.iron); add(B.trim, M.trim);
  add(B.roofTile, pbr('roof', { vertexColors: true }));
  const awningTex = canvasTex(64, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#d8d2c4'; g.fillRect((i * w) / 8, 0, w / 8, h); } });
  awningTex.wrapS = awningTex.wrapT = THREE.RepeatWrapping; awningTex.repeat.set(1.2, 1);
  const awnMat = plain(0xffffff, 0.9, 0, { map: awningTex, vertexColors: true, side: THREE.DoubleSide });
  add(B.awning, awnMat);
  const shopWinTex = canvasTex(512, 256, (c, w, h) => {
    // Deep dimly lit warm-amber interior backdrop
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#14171c'); bg.addColorStop(0.45, '#2b241d'); bg.addColorStop(1, '#3d2c1b');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    // Soft glowing pendant lamps inside ceiling
    for (const lx of [128, 384]) {
      const lg = c.createRadialGradient(lx, 56, 6, lx, 56, 115);
      lg.addColorStop(0, 'rgba(255,212,138,0.85)'); lg.addColorStop(0.35, 'rgba(220,148,72,0.32)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = lg; c.fillRect(lx - 120, 0, 240, 200);
      c.fillStyle = '#fff0cc'; c.fillRect(lx - 10, 48, 20, 8);
      c.fillStyle = '#181410'; c.fillRect(lx - 1.5, 0, 3, 48);
    }
    // Back display shelves & merchandise silhouettes (bottles, jars, stacked boxes)
    for (const sy of [136, 178, 214]) {
      c.fillStyle = 'rgba(22,15,10,0.85)'; c.fillRect(24, sy, w - 48, 6);
      for (let bx = 36; bx < w - 44; bx += 22) {
        const bh = 16 + ((bx * 13 + sy * 7) % 18);
        c.fillStyle = ((bx + sy) % 3 === 0) ? 'rgba(130,86,44,0.65)' : 'rgba(38,28,22,0.78)';
        c.fillRect(bx, sy - bh, 12, bh);
      }
    }
    // Side velvet drapery framing the display window
    c.fillStyle = 'rgba(28,16,14,0.72)';
    c.fillRect(0, 0, 32, h); c.fillRect(w - 32, 0, 32, h);
    // Subtle diagonal glass specular sky sheen
    const sheen = c.createLinearGradient(0, 0, w * 0.75, h);
    sheen.addColorStop(0, 'rgba(185,205,222,0.22)'); sheen.addColorStop(0.32, 'rgba(220,232,244,0.06)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.16)'); sheen.addColorStop(0.55, 'rgba(160,185,205,0.02)');
    sheen.addColorStop(1, 'rgba(10,16,22,0.18)');
    c.fillStyle = sheen; c.fillRect(0, 0, w, h);
    // Dark oak outer frame, mid transom rail & slim brass window bar
    c.strokeStyle = '#1b1410'; c.lineWidth = 14; c.strokeRect(0, 0, w, h);
    c.fillStyle = '#1b1410'; c.fillRect(w / 2 - 5, 0, 10, h); c.fillRect(0, 62, w, 8);
    c.fillStyle = '#9c8248'; c.fillRect(0, 212, w, 4);
  });
  const shopGlassMat = new THREE.MeshStandardNodeMaterial({
    map: shopWinTex,
    roughness: 0.08,
    metalness: 0.35,
    transparent: true,
    opacity: 0.94,
    emissive: new THREE.Color(0xffbe70),
    emissiveMap: shopWinTex,
    emissiveIntensity: 0.16,
    side: THREE.DoubleSide,
  });
  patchWeather(shopGlassMat, { snow: false });
  add(B.shopGlass, shopGlassMat, false);

  // windows (instanced): deep weathered limestone lintels, projecting sills, recessed dark reveal & warm multi-pane glass
  const winFrame = new Batch(1); const winGlass = new Batch(1);
  const stoneTrim = new THREE.Color(0xb8ad98);
  const stoneShadow = new THREE.Color(0x6e6659);
  const sashWood = new THREE.Color(0x28211b);
  const shutterCol = new THREE.Color(0x24362b);
  winFrame.box(0, 1.05, 0.12, 0.82, 0.12, 0.13, 0, stoneTrim);   // projecting carved stone lintel
  winFrame.box(0, 0.94, 0.08, 0.74, 0.035, 0.09, 0, stoneShadow); // under-lintel shadow reveal
  winFrame.box(0, -1.03, 0.13, 0.84, 0.08, 0.17, 0, stoneTrim);  // deep stone window sill
  winFrame.box(-0.67, 0, 0.07, 0.065, 1.0, 0.09, 0, stoneTrim);
  winFrame.box(0.67, 0, 0.07, 0.065, 1.0, 0.09, 0, stoneTrim);
  // Slim dark-walnut inner window sashes (no harsh cartoonish pure-white crossbars!)
  winFrame.box(0, 0.02, 0.05, 0.64, 0.028, 0.045, 0, sashWood);
  winFrame.box(0, 0, 0.05, 0.022, 0.98, 0.045, 0, sashWood);
  // flanking open louvered shutters
  winFrame.box(-0.93, 0, 0.06, 0.21, 0.96, 0.035, 0, shutterCol);
  winFrame.box(0.93, 0, 0.06, 0.21, 0.96, 0.035, 0, shutterCol);
  winGlass.quad([-0.62, -0.96, 0.03], [0.62, -0.96, 0.03], [0.62, 0.96, 0.03], [-0.62, 0.96, 0.03], WHITE, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const frameGeo = winFrame.build(), glassGeo = winGlass.build();
  const frameMat = plain(0xffffff, 0.78, 0, { vertexColors: true });

  // Detailed 256x384 painted unlit window (deep smoky interior, soft lace drapes, diagonal sky glass gloss)
  const unlitWinTex = canvasTex(256, 384, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#121820'); bg.addColorStop(0.55, '#192029'); bg.addColorStop(1, '#26221e');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // Soft pale lace drapery framing upper sides
    const curL = g.createLinearGradient(0, 0, 74, 0);
    curL.addColorStop(0, 'rgba(130,126,118,0.42)'); curL.addColorStop(1, 'rgba(40,42,46,0)');
    g.fillStyle = curL; g.fillRect(0, 0, 74, h);
    const curR = g.createLinearGradient(w, 0, w - 74, 0);
    curR.addColorStop(0, 'rgba(130,126,118,0.42)'); curR.addColorStop(1, 'rgba(40,42,46,0)');
    g.fillStyle = curR; g.fillRect(w - 74, 0, 74, h);
    // Diagonal sky-reflection gloss across glass panes
    const gloss = g.createLinearGradient(0, 0, w, h * 0.85);
    gloss.addColorStop(0, 'rgba(165,192,218,0.22)'); gloss.addColorStop(0.35, 'rgba(220,234,248,0.06)');
    gloss.addColorStop(0.50, 'rgba(255,240,215,0.16)'); gloss.addColorStop(0.65, 'rgba(140,165,190,0.03)');
    gloss.addColorStop(1, 'rgba(15,20,28,0.24)');
    g.fillStyle = gloss; g.fillRect(0, 0, w, h);
    // Fine dark 1954 leaded/wood muntin sub-grid (3x4 panes)
    g.fillStyle = 'rgba(18,14,11,0.88)';
    for (let x = 1; x < 3; x++) g.fillRect((w * x) / 3 - 3, 0, 6, h);
    for (let y = 1; y < 4; y++) g.fillRect(0, (h * y) / 4 - 3, w, 6);
    g.strokeStyle = '#151210'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
  });
  const darkGlassMat = new THREE.MeshStandardNodeMaterial({
    map: unlitWinTex, roughness: 0.06, metalness: 0.32, envMapIntensity: 1.5,
  });
  patchWeather(darkGlassMat, { snow: false });

  // Detailed 256x384 warm golden-amber interior lit window (incandescent lamp glow + curtained room depth)
  const curtainTex = canvasTex(256, 384, (g, w, h) => {
    const gr = g.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.5, w * 0.95);
    gr.addColorStop(0, '#ffe3a3');
    gr.addColorStop(0.45, '#e89d46');
    gr.addColorStop(0.85, '#9e4c1a');
    gr.addColorStop(1, '#4a200c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // Warm shaded side drapes & ceiling valance
    g.fillStyle = 'rgba(48,18,8,0.62)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.quadraticCurveTo(42, h * 0.55, 18, h); g.lineTo(0, h); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(w, 0); g.lineTo(w - 64, 0); g.quadraticCurveTo(w - 42, h * 0.55, w - 18, h); g.lineTo(w, h); g.closePath(); g.fill();
    g.fillStyle = 'rgba(38,14,6,0.5)'; g.fillRect(0, 0, w, 34);
    // Warm interior pendant lamp silhouette
    g.fillStyle = 'rgba(255,248,220,0.85)';
    g.beginPath(); g.ellipse(w * 0.5, h * 0.28, 22, 11, 0, 0, Math.PI * 2); g.fill();
    // Fine dark 1954 wood muntin sub-grid (3x4 panes) glowing warm against backlit room
    g.fillStyle = 'rgba(24,14,8,0.92)';
    for (let x = 1; x < 3; x++) g.fillRect((w * x) / 3 - 4, 0, 8, h);
    for (let y = 1; y < 4; y++) g.fillRect(0, (h * y) / 4 - 4, w, 8);
    g.strokeStyle = '#180e08'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
  });
  const litWindowMat = new THREE.MeshStandardNodeMaterial({
    map: curtainTex, roughness: 0.08, metalness: 0.18, emissive: 0xffc66e, emissiveMap: curtainTex, emissiveIntensity: 0.85,
  });
  patchWeather(litWindowMat, { snow: false });
  const allWin = [...windowsT, ...litT];
  const frames = new THREE.InstancedMesh(frameGeo, frameMat, allWin.length);
  allWin.forEach((m, i) => frames.setMatrixAt(i, m));
  frames.castShadow = false; frames.receiveShadow = true; group.add(frames);
  const dg = new THREE.InstancedMesh(glassGeo, darkGlassMat, windowsT.length); windowsT.forEach((m, i) => dg.setMatrixAt(i, m)); group.add(dg);
  const lg = new THREE.InstancedMesh(glassGeo, litWindowMat, litT.length); litT.forEach((m, i) => lg.setMatrixAt(i, m)); group.add(lg);
  [frames, dg, lg].forEach((m) => m.computeBoundingSphere());

  // shop signs (canvas)
  const neonMats: THREE.MeshStandardMaterial[] = [];
  for (const s of shopSigns) {
    const l = s.lot;
    const horizontal = l.face === 'n' || l.face === 's';
    const width = horizontal ? l.x1 - l.x0 : l.z1 - l.z0;
    const fi = faceInfo(l.face);
    const fx = horizontal ? (l.x0 + l.x1) / 2 : (l.face === 'w' ? l.x0 : l.x1);
    const fz = horizontal ? (l.face === 'n' ? l.z0 : l.z1) : (l.z0 + l.z1) / 2;
    const isGas = s.text === 'HALO GASOLINE';
    const sw = isGas ? 10 : Math.min(width - 1.2, 8.5), sh = isGas ? 0.8 : 0.85;
    const special = ['Forno Valli', 'Club Corallo', 'Sartoria Bellini', 'VALLI MOTORS · Repairs', 'RUSSO AUTO WRECKING', 'HALO GASOLINE'].includes(s.text);
    const t = canvasTex(512, 52, (g, w, h) => {
      g.fillStyle = special ? (s.text.startsWith('HALO') ? '#b3261e' : s.text.startsWith('Club') ? '#1d0c0e' : '#1a1712') : '#1d1a15'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a75e'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = s.text.startsWith('HALO') ? '#ffffff' : '#e8d9a8';
      g.font = `${special ? 'bold ' : ''}30px Georgia, "Times New Roman", serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(s.text.toUpperCase(), w / 2, h / 2 + 1, w - 30);
    });
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 });
    if (special) neonMats.push(m); else neonMats.push(m);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), m);
    const y = isGas ? 5.35 : (s.text.includes('MOTORS') || s.text.includes('RUSSO') ? 4.08 : 3.72);
    const out = isGas ? 0 : 0.34;
    mesh.position.set(fx + fi.n[0] * out, y, fz + fi.n[1] * out);
    mesh.rotation.y = fi.rot;
    if (isGas) { mesh.position.set(53, y, 50.85); mesh.rotation.y = Math.PI; const back = mesh.clone(); back.position.z = 59.15; back.rotation.y = 0; group.add(back); }
    group.add(mesh);
  }
  // Club Corallo neon blade sign
  {
    const t = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#120608'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff5a6e'; g.font = 'bold 40px Georgia'; g.textAlign = 'center'; 'CLUB'.split('').forEach((c, i) => g.fillText(c, w / 2, 50 + i * 52)); });
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.2, roughness: 0.5 });
    neonMats.push(m);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3, 0.8), m);
    blade.position.set(club.x0 + 1.2, 6.5, club.z0 - 0.5);
    group.add(blade);
  }

  // rose window on the church
  const roseMat = new THREE.MeshStandardMaterial({ color: 0x223, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2,
    emissiveMap: canvasTex(128, 128, (g) => { const cx = 64; g.fillStyle = '#100'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 12; i++) { g.fillStyle = ['#c33', '#36c', '#ec4', '#3a6'][i % 4]; g.beginPath(); g.moveTo(cx, cx); g.arc(cx, cx, 58, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2); g.fill(); } g.fillStyle = '#ec4'; g.beginPath(); g.arc(cx, cx, 14, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 4; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(cx, cx); g.lineTo(cx + Math.cos((i / 12) * 6.283) * 60, cx + Math.sin((i / 12) * 6.283) * 60); g.stroke(); } }) });
  const rose = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), roseMat);
  rose.position.set(-5, 9.6, 6.56); group.add(rose);

  // ---------- props (instanced) ----------
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, pts: { p: THREE.Vector3; r?: number }[], cast = true) => {
    if (!pts.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, pts.length);
    const q = new THREE.Quaternion();
    pts.forEach((pt, i) => { q.setFromAxisAngle(up, pt.r || 0); im.setMatrixAt(i, new THREE.Matrix4().compose(pt.p, q, tmpS)); });
    im.castShadow = cast && shadowCast; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); return im;
  };
  // street lamps, hydrants, trash cans, parking meters, mailboxes, benches, street signs and crates
  // are emitted as breakable PropSpecs so cars shear right through them instead of dead-stopping.
  const propSpecs: PropSpec[] = [];
  const lampPts: { p: THREE.Vector3; r: number }[] = [];
  for (const x of XS) for (let z = WORLD.z0 + 12; z < ZS[3]; z += 24) {
    if (ZS.some((sz) => Math.abs(z - sz) < RW + SW + 2)) continue;
    lampPts.push({ p: new THREE.Vector3(x - RW - 0.5, curbH, z), r: 0 }, { p: new THREE.Vector3(x + RW + 0.5, curbH, z + 12), r: Math.PI });
  }
  for (const z of ZS) for (let x = WORLD.x0 + 8; x < WORLD.x1; x += 24) {
    if (XS.some((sx) => Math.abs(x - sx) < RW + SW + 2)) continue;
    if (z === ZS[3]) { lampPts.push({ p: new THREE.Vector3(x, curbH, z - RW - 0.5), r: -Math.PI / 2 }); lampPts.push({ p: new THREE.Vector3(x + 12, 0, z + RW + 0.8), r: Math.PI / 2 }); continue; }
    lampPts.push({ p: new THREE.Vector3(x, curbH, z - RW - 0.5), r: -Math.PI / 2 }, { p: new THREE.Vector3(x + 12, curbH, z + RW + 0.5), r: Math.PI / 2 });
  }
  // piazza lamps
  for (const [x, z] of [[-14, 14], [4, 14], [-14, 27], [4, 27]]) lampPts.push({ p: new THREE.Vector3(x, curbH, z), r: 0 });
  // remove lamps blocking the petrol station apron or Pier 9 entrance
  const lampsFinal = lampPts.filter((l) =>
    !(l.p.x > gas.x0 - 3 && l.p.x < gas.x1 && l.p.z > gas.z0 - 6 && l.p.z < gas.z0)
    && !(l.p.z > ZS[3] && l.p.x > pierX0 - 3 && l.p.x < pierX1 + 3));
  const ironMat = plain(0x1a1b1d, 0.5, 0.8);
  const lampGlassMat = new THREE.MeshStandardMaterial({ color: 0xf3e6c8, emissive: 0xffc77a, emissiveIntensity: 0, roughness: 0.3 });
  // lamps: orient so the arm points toward the road (r gives yaw where +z local = arm direction)
  const lampYaw = (l: { p: THREE.Vector3; r: number }) => {
    let best = 1e9, yaw = 0;
    for (const x of XS) { const d = Math.abs(l.p.x - x); if (d < best) { best = d; yaw = l.p.x < x ? Math.PI / 2 : -Math.PI / 2; } }
    for (const z of ZS) { const d = Math.abs(l.p.z - z); if (d < best) { best = d; yaw = l.p.z < z ? 0 : Math.PI; } }
    return yaw;
  };
  const lampsOriented = lampsFinal.map((l) => ({ p: l.p, r: lampYaw(l) }));
  lampsOriented.forEach((l, i) => {
    lamps.push(new THREE.Vector3(l.p.x + Math.sin(l.r) * 0.85, 4.0, l.p.z + Math.cos(l.r) * 0.85));
    propSpecs.push({ kind: 'lamp', pos: l.p.clone(), yaw: l.r, lampIdx: i });
  });

  // hydrants, trash cans, parking meters, mailboxes, street signs
  const inGas = (x: number, z: number) => x > gas.x0 - 5 && x < gas.x1 + 1 && z > gas.z0 - 5 && z < gas.z1 + 1;
  for (const b of blocks) {
    if (b === center) continue;
    const corners = [[b.x0 - SW + 0.7, b.z0 - SW + 1.4], [b.x1 + SW - 0.7, b.z1 + SW - 1.4]];
    for (const [x, z] of corners) if (R.chance(0.8) && !inGas(x, z)) propSpecs.push({ kind: 'hydrant', pos: new THREE.Vector3(x, curbH, z), yaw: R.range(0, 6.28) });
    // street corner mailboxes & signs on opposite corners
    if (R.chance(0.55) && !inGas(b.x0 - SW + 0.8, b.z1 + SW - 1.6)) propSpecs.push({ kind: 'mailbox', pos: new THREE.Vector3(b.x0 - SW + 0.8, curbH, b.z1 + SW - 1.6), yaw: 0 });
    if (!inGas(b.x1 + SW - 0.65, b.z0 - SW + 0.65)) propSpecs.push({ kind: 'sign', pos: new THREE.Vector3(b.x1 + SW - 0.65, curbH, b.z0 - SW + 0.65), yaw: 0 });
    // trash cans
    for (let i = 0; i < 3; i++) {
      const side = R.int(0, 3); const t = R.range(0.15, 0.85);
      const p = side === 0 ? [b.x0 + (b.x1 - b.x0) * t, b.z0 - SW + 0.6] : side === 1 ? [b.x0 + (b.x1 - b.x0) * t, b.z1 + SW - 0.6] : side === 2 ? [b.x0 - SW + 0.6, b.z0 + (b.z1 - b.z0) * t] : [b.x1 + SW - 0.6, b.z0 + (b.z1 - b.z0) * t];
      if (!inGas(p[0], p[1])) propSpecs.push({ kind: 'trash', pos: new THREE.Vector3(p[0], curbH, p[1]), yaw: R.range(0, 6.28) });
    }
    // 1950s lollipop parking meters along busy commercial curbs
    for (let t = 0.22; t <= 0.78; t += 0.28) {
      const mx = b.x0 + (b.x1 - b.x0) * t;
      if (R.chance(0.6) && !inGas(mx, b.z1 + SW - 0.45)) propSpecs.push({ kind: 'meter', pos: new THREE.Vector3(mx, curbH, b.z1 + SW - 0.45), yaw: 0 });
    }
  }
  // piazza & harborfront benches
  for (const [bx, bz, ry] of [[-12, 20, Math.PI / 2], [2, 20, -Math.PI / 2], [-5, 13, 0], [-5, 27, Math.PI], [-90, 122.2, Math.PI], [-10, 122.2, Math.PI], [30, 122.2, Math.PI]]) {
    propSpecs.push({ kind: 'bench', pos: new THREE.Vector3(bx, bz > 110 ? 0 : curbH, bz), yaw: ry });
  }
  // bollards & piles
  const bolGeo = new THREE.CylinderGeometry(0.22, 0.28, 0.7, 10); bolGeo.translate(0, 0.35, 0);
  inst(bolGeo, ironMat, bollards.map((p) => ({ p })));
  const pileGeo = new THREE.CylinderGeometry(0.2, 0.2, 4, 8); pileGeo.translate(0, -1.6, 0);
  inst(pileGeo, plain(0x4a3c2c, 0.9), piles.map((p) => ({ p })), false);
  // water towers
  const wtBody = new THREE.CylinderGeometry(1.4, 1.4, 2.6, 16); wtBody.translate(0, 2.6 + 1.3, 0);
  const wtRoof = new THREE.ConeGeometry(1.55, 1.1, 16); wtRoof.translate(0, 2.6 + 2.6 + 0.55, 0);
  const wtLegs = new THREE.CylinderGeometry(1.2, 1.2, 2.6, 6, 1, true); wtLegs.translate(0, 1.3, 0);
  const woodMat = plain(0x5a4532, 0.9);
  inst(wtBody, woodMat, waterTowers.map((p) => ({ p }))); inst(wtRoof, plain(0x2a2a2a, 0.8), waterTowers.map((p) => ({ p }))); inst(wtLegs, plain(0x222222, 0.7, 0.6, { wireframe: true }), waterTowers.map((p) => ({ p })), false);
  // fountain
  if (fountain) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.8, 32, 1, true), M.stone); basin.position.set(fountain.x, 0.55, fountain.z); group.add(basin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.18, 8, 40), M.stone); rim.rotation.x = Math.PI / 2; rim.position.set(fountain.x, 0.95, fountain.z); group.add(rim);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.4, 12), M.stone); col.position.set(fountain.x, 1.3, fountain.z); group.add(col);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.4, 0.4, 20), M.stone); bowl.position.set(fountain.x, 2.5, fountain.z); group.add(bowl);
    const fw = new THREE.Mesh(new THREE.CircleGeometry(3.1, 32), new THREE.MeshStandardMaterial({ color: 0x1f3a40, roughness: 0.05, metalness: 0.1 })); fw.rotation.x = -Math.PI / 2; fw.position.set(fountain.x, 0.75, fountain.z); group.add(fw);
    [basin, rim, col, bowl].forEach((m) => { m.castShadow = shadowCast; m.receiveShadow = true; });
  }
  // crates on the quay and Pier 9 (breakable)
  for (let i = 0; i < 18; i++) { const x = R.range(-140, 140); if (x > pierX0 - 4 && x < -20) continue; propSpecs.push({ kind: 'crate', pos: new THREE.Vector3(x, 0, R.range(116, 121)), yaw: R.range(0, 3) }); }
  for (let i = 0; i < 6; i++) propSpecs.push({ kind: 'crate', pos: new THREE.Vector3(-64 + R.range(0, 8), deckY, R.range(160, 176)), yaw: R.range(0, 3) });
  // quay warehouses (Pier Row greybox edge)
  for (const [x0, x1] of [[-145, -100], [10, 60], [80, 145]]) {
    B2.aabb(x0, 0, ZS[3] + RW + 8 + 0.0, x1, 9, quayZ1 - 4, new THREE.Color(0.62, 0.6, 0.56), 'ny');
  }
  {
    const wm = new THREE.Mesh(B2.build(), M.brick2); wm.castShadow = shadowCast; wm.receiveShadow = true; group.add(wm);
    for (const [x0, x1] of [[-145, -100], [10, 60], [80, 145]]) { phys.addStaticBox((x0 + x1) / 2, 4.5, (ZS[3] + RW + 8 + quayZ1 - 4) / 2, (x1 - x0) / 2, 4.5, (quayZ1 - 4 - (ZS[3] + RW + 8)) / 2); mapRects.push({ kind: 'building', x0, x1, z0: ZS[3] + RW + 8, z1: quayZ1 - 4, label: 'Warehouse' }); }
  }

  // ---------- water ----------
  // Harbor water: pure TSL multi-octave animated waves + deep reflective Mediterranean sapphire-teal
  const waterMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0x072638,
    roughness: 0.09,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.85,
  });
  const wv = Fn(([p, d, f, sp, a]: [any, any, any, any, any]) => {
    const dir = normalize(d);
    const ph = dot(p, dir).mul(f).add(weatherUniforms.uTime.mul(sp));
    return dir.mul(cos(ph)).mul(a).mul(f);
  });
  waterMat.normalNode = Fn(() => {
    const p = positionWorld.xz;
    const sea = float(1.0).add(weatherUniforms.uSea.mul(2.6));
    const g = wv(p, vec2(1.0, 0.3), 0.35, 1.1, float(0.14).mul(sea))
      .add(wv(p, vec2(-0.4, 1.0), 0.68, 1.6, float(0.085).mul(sea)))
      .add(wv(p, vec2(0.6, 0.8), 0.12, 0.7, weatherUniforms.uSea.mul(0.22)))
      .add(wv(p, vec2(0.8, -0.7), 1.45, 2.3, 0.045))
      .add(wv(p, vec2(-1.0, -0.2), 2.9, 3.1, float(0.022).add(weatherUniforms.uRain.mul(0.026))));
    const fade = clamp(float(1.0).sub(length(positionView).div(420.0)), 0.18, 1.0);
    const nW = normalize(vec3(g.x.negate().mul(fade), 1.0, g.y.negate().mul(fade)));
    return normalize(cameraViewMatrix.mul(vec4(nW, 0.0)).xyz);
  })();
  // Phase 11: storm whitecaps — wind-blown foam streaks on the crests when the sea state rises
  waterMat.emissiveNode = Fn(() => {
    const p = positionWorld.xz;
    const crest = cos(dot(p, normalize(vec2(1.0, 0.3))).mul(0.35).add(weatherUniforms.uTime.mul(1.1)))
      .add(cos(dot(p, normalize(vec2(0.6, 0.8))).mul(0.12).add(weatherUniforms.uTime.mul(0.7))).mul(0.8))
      .add(cos(dot(p, normalize(vec2(-0.4, 1.0))).mul(0.68).add(weatherUniforms.uTime.mul(1.6))).mul(0.5));
    const streak = cos(p.x.mul(2.3).add(p.y.mul(0.9)).add(cos(p.y.mul(1.7)).mul(1.5))).mul(0.5).add(0.5);
    const foam = clamp(crest.sub(1.35).mul(1.6), 0.0, 1.0).mul(streak.mul(0.6).add(0.4)).mul(weatherUniforms.uSea);
    return vec3(0.42, 0.46, 0.48).mul(foam);
  })();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3600, 2400, 1, 1), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(0, -1.4, quayZ1 + 900); water.receiveShadow = true;
  group.add(water);
  mapRects.push({ kind: 'water', x0: -340, x1: 340, z0: quayZ1, z1: 450 });
  // Sweeping sculpted Mediterranean coastal headlands wrapping the bay horizon (zero floating skyline boxes!)
  group.add(buildCoastalHorizon());

  // ---------- parked car spots ----------
  for (const x of XS) for (let z = WORLD.z0 + 20; z < ZS[3] - 10; z += R.range(14, 30)) {
    if (ZS.some((sz) => Math.abs(z - sz) < RW + SW + 6)) continue;
    if (R.chance(0.55)) parkSpots.push({ pos: new THREE.Vector3(x + RW - 1.25, 0, z), heading: Math.PI });
    if (R.chance(0.45)) parkSpots.push({ pos: new THREE.Vector3(x - RW + 1.25, 0, z + 5), heading: 0 });
  }
  for (const z of ZS) for (let x = WORLD.x0 + 15; x < WORLD.x1 - 10; x += R.range(14, 30)) {
    if (XS.some((sx) => Math.abs(x - sx) < RW + SW + 6)) continue;
    if (x > gas.x0 - 6 && x < gas.x1 + 2 && z === 40) continue;
    if (R.chance(0.5)) parkSpots.push({ pos: new THREE.Vector3(x, 0, z + RW - 1.25), heading: -Math.PI / 2 });
    if (R.chance(0.4) && z !== ZS[3]) parkSpots.push({ pos: new THREE.Vector3(x + 5, 0, z - RW + 1.25), heading: Math.PI / 2 });
  }

  // ---------- AI paths ----------
  const sidewalkLoops: THREE.Vector3[][] = [];
  for (const b of blocks) {
    if (b.x0 === -150 || b.x1 === 150 || b.z0 === -140) continue;
    const o = 1.6;
    sidewalkLoops.push([new THREE.Vector3(b.x0 - o, curbH, b.z0 - o), new THREE.Vector3(b.x1 + o, curbH, b.z0 - o), new THREE.Vector3(b.x1 + o, curbH, b.z1 + o), new THREE.Vector3(b.x0 - o, curbH, b.z1 + o)]);
  }
  // traffic loops: rectangles over street nodes, lane on the right
  const loopDef: [number, number, number, number][] = [[0, 3, 0, 3], [1, 2, 1, 2], [0, 1, 1, 3], [2, 3, 0, 2], [1, 3, 2, 3], [0, 2, 0, 1]];
  const trafficLoops: THREE.Vector3[][] = [];
  for (const [i0, i1, j0, j1] of loopDef) {
    // clockwise when viewed from above (+x right, +z down): N edge eastbound, E edge southbound, S edge westbound, W edge northbound.
    const nodes = [new THREE.Vector3(XS[i0], 0, ZS[j0]), new THREE.Vector3(XS[i1], 0, ZS[j0]), new THREE.Vector3(XS[i1], 0, ZS[j1]), new THREE.Vector3(XS[i0], 0, ZS[j1])];
    trafficLoops.push(offsetLoop(nodes, 2.5));
    trafficLoops.push(offsetLoop([...nodes].reverse(), 2.5));
  }

  const lampAlive = new Array(lamps.length).fill(true);
  const city: CityData = { group, pois, parkSpots, lamps, lampAlive, propSpecs, sidewalkLoops, trafficLoops, mapRects, litWindowMat, shopGlassMat, lampGlassMat, roseMat, neonMats, water, buildingRects, interiors, expanded: null as any };
  decorateCity(city, quality);
  buildArchKit(city, lots, quality);
  city.expanded = expandWorld(city, phys, quality);
  // Keep lampAlive sized to include expanded park/avenue lamps
  while (city.lampAlive.length < city.lamps.length) city.lampAlive.push(true);
  return city;
}

const waterTowers: THREE.Vector3[] = [];
let fountain: THREE.Vector3 | null = null;
const B2 = new Batch(3);

/** Offset a closed polyline to the right-hand side of travel by d (xz plane). */
export function offsetLoop(nodes: THREE.Vector3[], d: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const n = nodes.length;
  for (let i = 0; i < n; i++) {
    const prev = nodes[(i - 1 + n) % n], cur = nodes[i], next = nodes[(i + 1) % n];
    const d1 = cur.clone().sub(prev).normalize(), d2 = next.clone().sub(cur).normalize();
    const r1 = new THREE.Vector3(-d1.z, 0, d1.x), r2 = new THREE.Vector3(-d2.z, 0, d2.x);
    out.push(cur.clone().addScaledVector(r1, d).addScaledVector(r2, d));
  }
  return out;
}
