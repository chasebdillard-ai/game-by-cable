import * as THREE from 'three';
import { Batch, WHITE } from './geo';
import { pbr, plain, canvasTex } from './materials';
import type { InteriorSpec } from './city';
import { NPC } from './npc';
import type { CharKey } from './characters';
import type { Physics } from './physics';

// Walk-in ground-floor interiors with swinging doors (no loading screens). Each room is built in its
// own local frame (origin = centre of the doorway wall at street level, +x along the facade, +z inward),
// then placed with a group transform. Rooms light up only while the player is close.

export interface Interact { pos: THREE.Vector3; r: number; label: () => string; act: () => void; when?: () => boolean }
export interface Room {
  spec: InteriorSpec; group: THREE.Group; inv: THREE.Matrix4; light: THREE.PointLight | null; door: THREE.Object3D; doorAngle: number;
  keeper: NPC | null; interacts: Interact[]; lampMat: THREE.MeshStandardMaterial; screen?: THREE.MeshStandardMaterial;
}

const C = (h: number) => new THREE.Color(h);

type Hooks = {
  shop: (kind: string, room: Room) => void;   // open the room's shop / service menu
  bed?: () => void; wardrobe?: () => void;
};

let mats: Record<string, THREE.Material> | null = null;
function materials() {
  if (mats) return mats;
  const tile = canvasTex(128, 128, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#e8e2d2' : '#2a2a2c'; g.fillRect((x * w) / 8, (y * h) / 8, w / 8, h / 8); } });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  const wall = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.globalAlpha = 0.06; for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(i * (w / 40), 0, 2, h); } });
  wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
  mats = {
    wood: pbr('wood', { vertexColors: true, snow: false }),
    tile: plain(0xffffff, 0.35, 0, { map: tile, vertexColors: true }, false),
    wall: plain(0xffffff, 0.85, 0, { map: wall, vertexColors: true }, false),
    paint: plain(0xffffff, 0.55, 0, { vertexColors: true }, false),
    metal: plain(0xffffff, 0.35, 0.85, { vertexColors: true }, false),
    fabric: plain(0xffffff, 0.95, 0, { vertexColors: true }, false),
    glass: new THREE.MeshStandardMaterial({ color: 0x1b1815, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.72, depthWrite: false }),
  };
  return mats;
}

export class Interiors {
  rooms: Room[] = [];
  keepers: NPC[] = [];
  /** 0..1 how far the camera is inside a room (drives lighting, rain and sound). */
  indoor = 0;
  current: Room | null = null;
  private pool: THREE.PointLight[] = [];
  constructor(private scene: THREE.Scene, private phys: Physics, specs: InteriorSpec[], private quality: number, private hooks: Hooks) {
    for (const s of specs) this.rooms.push(this.build(s));
    const n = quality >= 2 ? 2 : 1;
    for (let i = 0; i < n; i++) { const l = new THREE.PointLight(0xffd8a8, 0, 16, 1.6); scene.add(l); this.pool.push(l); }
  }

  private build(s: InteriorSpec): Room {
    const M = materials();
    const g = new THREE.Group(); g.position.copy(s.origin); g.rotation.y = s.rotY; g.updateMatrixWorld(true);
    const W = s.width, D = s.depth, H = s.height, fy = s.floorY;
    const x0 = -W / 2 + 0.3, x1 = W / 2 - 0.3, z0 = 0.3, z1 = D - 0.3;
    const B = { wood: new Batch(1.6), tile: new Batch(1.2), wall: new Batch(2.5), paint: new Batch(2), metal: new Batch(1), fabric: new Batch(1) };
    const k = s.kind;
    // ---- shell ----
    const floorWood = ['precinct', 'clothing', 'club', 'apartment', 'home', 'church', 'cinema', 'dealer', 'gunshop'].includes(k);
    const floorC = k === 'church' ? C(0xbdb4a4) : k === 'club' ? C(0x6a3a2a) : WHITE;
    (floorWood ? B.wood : B.tile).quad([x0, fy + 0.003, z1], [x1, fy + 0.003, z1], [x1, fy + 0.003, z0], [x0, fy + 0.003, z0], floorC);
    const wallC = ({ bakery: 0xf1e6cf, clothing: 0xd9cdb6, club: 0x5a1d22, diner: 0xf0e8d8, general: 0xe6dcc6, gunshop: 0xb9a888, barber: 0xe9efe9, dealer: 0xeeeae2, driveIn: 0xfaf3e6, cinema: 0x6a2020, gasShop: 0xf4f1ea, apartment: 0xd8c8a8, home: 0xcbbf9f, church: 0xe8e0cf, precinct: 0xb9c2b4 } as Record<string, number>)[k] ?? 0xe0d6c0;
    const wc = C(wallC), lowC = C(wallC).multiplyScalar(0.62);
    const wq = (a: number[], b: number[], c: number[], d: number[], col = wc) => B.wall.quad(a as any, b as any, c as any, d as any, col);
    // back wall (faces -z), side walls (face inward), front wall inner face with doorway gap (faces +z)
    wq([x1, fy, z1], [x0, fy, z1], [x0, fy + H, z1], [x1, fy + H, z1]);
    wq([x0, fy, z1], [x0, fy, z0], [x0, fy + H, z0], [x0, fy + H, z1]);
    wq([x1, fy, z0], [x1, fy, z1], [x1, fy + H, z1], [x1, fy + H, z0]);
    const doorX = k === 'gasShop' ? -1.6 : 0, DW = k === 'church' ? 1.4 : 0.8, DH = k === 'church' ? 5 : 2.5;
    wq([x0, fy, z0], [doorX - DW, fy, z0], [doorX - DW, fy + H, z0], [x0, fy + H, z0]);
    wq([doorX + DW, fy, z0], [x1, fy, z0], [x1, fy + H, z0], [doorX + DW, fy + H, z0]);
    wq([doorX - DW, Math.max(fy + DH, fy), z0], [doorX + DW, Math.max(fy + DH, fy), z0], [doorX + DW, fy + H, z0], [doorX - DW, fy + H, z0]);
    // door reveal (wall thickness) so the opening doesn't look paper thin
    B.wall.quad([doorX - DW, 0, z0], [doorX - DW, 0, 0], [doorX - DW, fy + DH, 0], [doorX - DW, fy + DH, z0], lowC);
    B.wall.quad([doorX + DW, 0, 0], [doorX + DW, 0, z0], [doorX + DW, fy + DH, z0], [doorX + DW, fy + DH, 0], lowC);
    B.wall.quad([doorX + DW, fy + DH, z0], [doorX - DW, fy + DH, z0], [doorX - DW, fy + DH, 0], [doorX + DW, fy + DH, 0], lowC);
    B.wood.quad([doorX - DW, fy + 0.004, z0], [doorX + DW, fy + 0.004, z0], [doorX + DW, fy + 0.004, 0], [doorX - DW, fy + 0.004, 0], C(0x7a6a5a));
    // ceiling (faces down)
    B.paint.quad([x0, fy + H, z0], [x1, fy + H, z0], [x1, fy + H, z1], [x0, fy + H, z1], C(k === 'club' || k === 'cinema' ? 0x2a1416 : 0xf2efe6));
    // wainscot / baseboard
    if (k !== 'church') {
      const wh = ['diner', 'bakery', 'driveIn', 'barber'].includes(k) ? 1.1 : 0.12;
      const wcol = ['diner', 'driveIn'].includes(k) ? C(0x8a1f1c) : k === 'barber' ? C(0x2c5a4a) : C(0x5a4030);
      B.paint.box(0, fy + wh / 2, z1 - 0.02, W / 2 - 0.3, wh / 2, 0.02, 0, wcol);
      B.paint.box(x0 + 0.02, fy + wh / 2, D / 2, 0.02, wh / 2, D / 2 - 0.3, 0, wcol);
      B.paint.box(x1 - 0.02, fy + wh / 2, D / 2, 0.02, wh / 2, D / 2 - 0.3, 0, wcol);
    }
    // ---- furniture per kind ----
    const P = B.paint, Wd = B.wood, Mt = B.metal, F = B.fabric;
    const box = (b: Batch, x: number, y: number, z: number, hx: number, hy: number, hz: number, col: THREE.Color | number = WHITE, rot = 0) => b.box(x, fy + y, z, hx, hy, hz, rot, typeof col === 'number' ? C(col) : col);
    const solid = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => { const c = new THREE.Vector3(x, fy + y, z).applyMatrix4(g.matrixWorld); this.phys.addStaticBox(c.x, c.y, c.z, hx, hy, hz, s.rotY); };
    const counter = (z: number, from: number, to: number, col = 0x5a3a24, top = 0xd8cfc0) => { const cx = (from + to) / 2, hw = (to - from) / 2; box(Wd, cx, 0.5, z, hw, 0.5, 0.3, col); box(P, cx, 1.02, z, hw + 0.03, 0.03, 0.34, top); solid(cx, 0.55, z, hw, 0.55, 0.32); };
    const shelf = (x: number, z: number, hw: number, along: 'x' | 'z', rows = 4, goods = true) => {
      const hx = along === 'x' ? hw : 0.22, hz = along === 'x' ? 0.22 : hw;
      for (let i = 0; i < rows; i++) { box(Wd, x, 0.25 + i * 0.5, z, hx, 0.02, hz, 0x6a4a30); if (goods) for (let j = -hw + 0.15; j < hw - 0.1; j += 0.22) { const col = [0xc23b22, 0xe8d8a0, 0x2a5a8a, 0x3a7a3a, 0xd8a030, 0xeeeeee][Math.abs(Math.floor(j * 13 + i * 7)) % 6]; box(P, along === 'x' ? x + j : x, 0.25 + i * 0.5 + 0.14, along === 'x' ? z : z + j, along === 'x' ? 0.08 : 0.12, 0.12, along === 'x' ? 0.12 : 0.08, col); } }
      box(Wd, x, 1.0, z, hx, 1.0, hz, 0x4a3422); // backing
      solid(x, 1.0, z, hx, 1.0, hz);
    };
    const stool = (x: number, z: number) => { box(Mt, x, 0.38, z, 0.03, 0.38, 0.03, 0xc0c0c0); box(F, x, 0.78, z, 0.2, 0.04, 0.2, 0xb02a2a); };
    const table = (x: number, z: number, r = 0.45) => { box(Wd, x, 0.74, z, r, 0.03, r, 0x6a4a30); box(Mt, x, 0.37, z, 0.04, 0.37, 0.04, 0x222222); solid(x, 0.4, z, r, 0.4, r); };
    const chair = (x: number, z: number, rot = 0) => { box(Wd, x, 0.45, z, 0.2, 0.03, 0.2, 0x5a3a24, rot); box(Wd, x + Math.sin(rot) * -0.18, 0.75, z + Math.cos(rot) * -0.18, 0.2, 0.3, 0.03, 0x5a3a24, rot); };
    const keeperAt = new THREE.Vector3(); let keeperKey: CharKey | null = null; let keeperYaw = Math.PI; // facing the door (-z local)
    const interacts: { p: THREE.Vector3; r: number; label: () => string; act: () => void }[] = [];
    const shopI = (x: number, z: number, label: string, r = 1.6) => interacts.push({ p: new THREE.Vector3(x, fy, z), r, label: () => label, act: () => this.hooks.shop(k, room) });
    const cz = Math.min(D * 0.45, 5.5); // counter depth
    switch (k) {
      case 'bakery': case 'driveIn': case 'gasShop': {
        counter(cz, x0 + 0.6, x1 - 1.4, k === 'driveIn' ? 0xb02a2a : 0x5a3a24);
        box(B.paint, (x0 + x1) / 2 - 0.4, 1.25, cz, Math.min(1.4, (x1 - x0) / 2 - 1.2), 0.2, 0.3, 0xcfd8dc); // glass case
        shelf((x0 + x1) / 2, z1 - 0.3, Math.min(3, (x1 - x0) / 2 - 0.4), 'x');
        if (k !== 'gasShop') { table(x0 + 1.2, cz - 2.2); table(x1 - 1.2, cz - 2.2); }
        keeperAt.set((x0 + x1) / 2, fy, cz + 0.8); keeperKey = k === 'bakery' ? 'OldClassy_Female' : k === 'driveIn' ? 'Casual2_Female' : 'Worker_Male';
        shopI((x0 + x1) / 2 - 0.5, cz - 0.9, k === 'bakery' ? 'Buy at the counter' : k === 'driveIn' ? 'Order food' : 'Buy at the counter');
        break;
      }
      case 'diner': {
        counter(cz + 1, x0 + 0.5, x1 - 1.6, 0xb02a2a, 0xe0e0e0);
        for (let x = x0 + 1; x < x1 - 1.8; x += 0.9) stool(x, cz + 0.3);
        for (let z = z0 + 1.2; z < cz - 0.6; z += 2.2) { box(F, x1 - 0.5, 0.45, z, 0.3, 0.45, 0.6, 0xa82828); table(x1 - 1.3, z, 0.4); box(F, x1 - 2.1, 0.45, z, 0.3, 0.45, 0.6, 0xa82828); }
        shelf((x0 + x1) / 2, z1 - 0.3, Math.min(3, (x1 - x0) / 2 - 0.4), 'x', 3);
        keeperAt.set((x0 + x1) / 2 - 1, fy, cz + 1.8); keeperKey = 'Worker_Male';
        shopI((x0 + x1) / 2 - 1, cz, 'Sit at the counter and order');
        break;
      }
      case 'general': {
        counter(z0 + 1.5, x1 - 2.4, x1 - 0.4);
        for (let x = x0 + 1; x < x1 - 2.8; x += 2) shelf(x, D * 0.55, D * 0.25, 'z');
        shelf((x0 + x1) / 2, z1 - 0.3, (x1 - x0) / 2 - 0.4, 'x');
        keeperAt.set(x1 - 1.4, fy, z0 + 2.3); keeperYaw = -Math.PI / 2; keeperKey = 'OldClassy_Male';
        shopI(x1 - 1.4, z0 + 0.6, 'Buy groceries and sundries');
        break;
      }
      case 'gunshop': {
        counter(cz, x0 + 0.6, x1 - 0.6, 0x3a2a1a, 0x9ab0b8);
        for (let x = x0 + 0.6; x < x1 - 0.4; x += 0.5) box(Mt, x, 1.6, z1 - 0.06, 0.06, 0.5, 0.03, 0x2a2a2a);
        box(Wd, 0, 1.5, z1 - 0.1, (x1 - x0) / 2, 0.9, 0.05, 0x6a4a30);
        keeperAt.set(0, fy, cz + 0.8); keeperKey = 'Worker_Male';
        shopI(0, cz - 0.9, 'Browse the counter');
        break;
      }
      case 'barber': {
        for (let i = 0; i < 3; i++) { const x = x0 + 1.2 + i * 1.6; if (x > x1 - 0.8) break; box(Mt, x, 0.3, z1 - 1.2, 0.3, 0.3, 0.3, 0xc0c0c0); box(F, x, 0.7, z1 - 1.2, 0.32, 0.12, 0.32, 0xd8d0c0); box(F, x, 1.05, z1 - 0.95, 0.3, 0.3, 0.06, 0xd8d0c0); box(P, x, 1.7, z1 - 0.05, 0.5, 0.6, 0.02, 0xbcc8cc); }
        for (let z = z0 + 1; z < D / 2; z += 0.9) chair(x0 + 0.5, z, Math.PI / 2);
        keeperAt.set(x0 + 1.2, fy, z1 - 2); keeperKey = 'OldClassy_Male';
        shopI(x0 + 1.2, z1 - 2.3, 'Sit for a haircut');
        break;
      }
      case 'clothing': {
        counter(z1 - 1.6, x0 + 0.6, (x0 + x1) / 2);
        for (let z = z0 + 1.2; z < z1 - 3; z += 1.6) for (const x of [x0 + 0.8, x1 - 0.8]) { box(Mt, x, 1.5, z, 0.02, 0.02, 0.7, 0x888888); for (let j = -0.6; j <= 0.6; j += 0.2) box(F, x, 1.0, z + j, 0.22, 0.48, 0.07, [0x2b2c2f, 0x1b2333, 0x8a6a45, 0xd8ccb0, 0x3a3a3a][Math.abs(Math.round(j * 10 + z)) % 5]); }
        box(P, x1 - 0.05, 1.3, z1 - 1.4, 0.02, 0.9, 0.45, 0xcfdde2); // mirror
        keeperAt.set((x0 + (x0 + x1) / 2) / 2, fy, z1 - 0.8); keeperKey = 'Suit_Male';
        shopI((x0 + x1) / 2, z1 - 2.6, 'Try on and buy clothes', 2.2);
        break;
      }
      case 'club': {
        counter(z1 - 1.6, x0 + 0.6, x1 - 0.6, 0x3a1a12, 0x8a6a4a);
        for (let x = x0 + 1; x < x1 - 0.8; x += 0.9) stool(x, z1 - 2.3);
        shelf((x0 + x1) / 2, z1 - 0.3, (x1 - x0) / 2 - 0.4, 'x', 3);
        for (let z = z0 + 1.5; z < z1 - 3.5; z += 2.2) for (const x of [x0 + 1.4, x1 - 1.4]) { table(x, z, 0.4); chair(x - 0.7, z, Math.PI / 2); chair(x + 0.7, z, -Math.PI / 2); }
        keeperAt.set(0, fy, z1 - 0.9); keeperKey = 'Suit_Male';
        shopI(0, z1 - 2.6, 'Order at the bar / sit in on a card game', 2);
        break;
      }
      case 'dealer': {
        counter(z1 - 1.4, x0 + 0.6, x0 + 2.6);
        box(P, 0, 0.02, D * 0.5, 2.2, 0.02, 3, 0x9a8a7a); // turntable rug
        keeperAt.set(x0 + 1.6, fy, z1 - 0.7); keeperKey = 'Suit_Male';
        shopI(x0 + 1.6, z1 - 2.2, 'Talk to the salesman (buy a car)', 2);
        break;
      }
      case 'cinema': {
        counter(z0 + 1.6, x0 + 0.6, x0 + 2.8, 0x6a1a1a, 0xd8c8a0);
        for (let r = 0; r < 5; r++) for (let x = x0 + 0.8; x < x1 - 0.6; x += 0.62) box(F, x, 0.45, z0 + 4 + r * 1.1, 0.26, 0.45, 0.22, 0x8a1a1a);
        keeperAt.set(x0 + 1.7, fy, z0 + 2.4); keeperKey = 'Casual2_Female';
        shopI(x0 + 1.7, z0 + 0.8, 'Buy a ticket');
        break;
      }
      case 'church': {
        for (let z = z0 + 3; z < z1 - 6; z += 1.5) for (const x of [-3.5, 3.5]) { box(Wd, x, 0.45, z, 2.6, 0.04, 0.3, 0x4a2e1c); box(Wd, x, 0.75, z + 0.3, 2.6, 0.3, 0.04, 0x4a2e1c); solid(x, 0.4, z + 0.1, 2.6, 0.4, 0.35); }
        box(P, 0, 0.25, z1 - 3, 3.5, 0.25, 2, 0xcac2b2); solid(0, 0.25, z1 - 3, 3.5, 0.25, 2); // chancel step
        box(P, 0, 1.0, z1 - 2.2, 1.4, 0.5, 0.5, 0xe8e2d6); solid(0, 1.0, z1 - 2.2, 1.4, 0.5, 0.5); // altar
        box(Wd, 0, 4.5, z1 - 0.2, 0.08, 1.4, 0.05, 0x6a4a2a); box(Wd, 0, 5.1, z1 - 0.2, 0.6, 0.08, 0.05, 0x6a4a2a);
        for (let i = -3; i <= 3; i++) { box(P, 1.8 + i * 0.12, 0.95, z1 - 1.2, 0.02, 0.1, 0.02, 0xf3ead2); }
        keeperAt.set(-1.5, fy + 0.5, z1 - 3.2); keeperKey = 'OldClassy_Male';
        interacts.push({ p: new THREE.Vector3(0, fy, z1 - 5.5), r: 2.2, label: () => 'Light a candle / speak with Father Amato', act: () => this.hooks.shop('church', room) });
        break;
      }
      case 'apartment': {
        box(Wd, x1 - 1.2, 0.25, z1 - 1.3, 0.95, 0.25, 1.05, 0x5a3a24); box(F, x1 - 1.2, 0.55, z1 - 1.3, 0.9, 0.08, 1.0, 0xe8e2d4); box(F, x1 - 1.2, 0.68, z1 - 0.45, 0.85, 0.08, 0.18, 0xf4f0e6); box(F, x1 - 1.2, 0.62, z1 - 1.6, 0.92, 0.05, 0.75, 0x6a2a2a); solid(x1 - 1.2, 0.3, z1 - 1.3, 0.95, 0.3, 1.05);
        box(Wd, x0 + 0.45, 1.0, z1 - 1.0, 0.3, 1.0, 0.7, 0x4a3020); solid(x0 + 0.45, 1.0, z1 - 1.0, 0.3, 1.0, 0.7); // wardrobe
        table(0, D * 0.45); chair(-0.7, D * 0.45, Math.PI / 2); chair(0.7, D * 0.45, -Math.PI / 2);
        box(P, x0 + 0.4, 0.45, z0 + 1.6, 0.3, 0.45, 0.8, 0xe8e4da); box(Mt, x0 + 0.4, 0.95, z0 + 1.6, 0.25, 0.03, 0.25, 0x333333); // stove
        box(Wd, x1 - 0.4, 0.9, D * 0.4, 0.15, 0.2, 0.25, 0x6a4a2a); // radio
        interacts.push({ p: new THREE.Vector3(x1 - 1.2, fy, z1 - 2.7), r: 1.4, label: () => 'Sleep (8 hours) and save', act: () => this.hooks.bed?.() });
        interacts.push({ p: new THREE.Vector3(x0 + 1.1, fy, z1 - 1.0), r: 1.2, label: () => 'Wardrobe: change clothes', act: () => this.hooks.wardrobe?.() });
        break;
      }
      case 'precinct': {
        // 12th Precinct front room: the desk sergeant's raised booking desk, a bench for the
        // arrested, a wanted-poster board and a barred holding cell along the back wall
        counter(cz, x0 + 1.2, x1 - 1.2, 0x3a2a1a, 0x6a5a48);
        box(Wd, 0, 1.55, cz + 0.2, Math.min(2, (x1 - x0) / 2 - 1.4), 0.5, 0.06, 0x4a3422); // raised desk front
        for (let z = z0 + 1; z < cz - 1; z += 1.8) { box(Wd, x0 + 0.45, 0.45, z, 0.25, 0.04, 0.8, 0x5a3a24); box(Wd, x0 + 0.2, 0.8, z, 0.04, 0.35, 0.8, 0x5a3a24); solid(x0 + 0.4, 0.4, z, 0.3, 0.4, 0.8); }
        box(P, x1 - 0.06, 1.6, D * 0.3, 0.02, 0.6, 1.0, 0xc8b890); // wanted posters board
        for (let i = 0; i < 6; i++) box(P, x1 - 0.08, 1.4 + Math.floor(i / 3) * 0.45, D * 0.3 - 0.6 + (i % 3) * 0.6, 0.01, 0.18, 0.13, 0xf0e8d0);
        const cellZ = z1 - 1.6;
        for (let x = x0 + 0.5; x < x1 - 0.4; x += 0.16) box(Mt, x, 1.3, cellZ, 0.015, 1.3, 0.015, 0x2a2a2a);
        box(Mt, 0, 2.55, cellZ, (x1 - x0) / 2 - 0.3, 0.03, 0.03, 0x2a2a2a); box(Mt, 0, 0.08, cellZ, (x1 - x0) / 2 - 0.3, 0.03, 0.03, 0x2a2a2a);
        solid(0, 1.3, cellZ, (x1 - x0) / 2 - 0.3, 1.3, 0.05);
        box(Wd, 0, 0.4, z1 - 0.5, 1.5, 0.04, 0.3, 0x5a3a24); // cell bunk
        keeperAt.set(0, fy, cz + 0.8); keeperKey = 'Suit_Male';
        shopI(0, cz - 0.9, 'Talk to the desk sergeant');
        break;
      }
      case 'home': {
        // entrance hall with a stair run up the side wall, mailboxes and a radiator
        for (let i = 0; i < 12; i++) { box(Wd, x1 - 0.7, 0.09 + i * 0.18, z0 + 1.5 + i * 0.28, 0.55, 0.09, 0.14, 0x5a3a24); }
        box(Wd, x1 - 1.3, 1.3, z0 + 3, 0.03, 0.5, 1.7, 0x3a2a1a);
        solid(x1 - 0.7, 1.1, z0 + 3.1, 0.55, 1.1, 1.75);
        for (let i = 0; i < 6; i++) box(Mt, x0 + 0.05, 1.3 + Math.floor(i / 3) * 0.3, z0 + 1 + (i % 3) * 0.35, 0.04, 0.12, 0.15, 0x8a7a50);
        box(Mt, x0 + 0.15, 0.4, D / 2, 0.08, 0.35, 0.7, 0xb8b0a0);
        box(Wd, 0, 1.2, z1 - 0.05, 0.5, 1.2, 0.03, 0x4a2e1c); // flat door at the back
        break;
      }
    }
    // ceiling hanging brass-corded pendant lamps with warm glowing globes
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffd28a, emissiveIntensity: 0.9, roughness: 0.35 });
    const brassCord = plain(0x9a7a3e, 0.35, 0.85, {}, false);
    for (let z = z0 + 2; z < z1; z += 3.6) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), brassCord);
      cord.position.set(0, fy + H - 0.275, z);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.20, 14, 1, true), brassCord);
      shade.position.set(0, fy + H - 0.52, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lampMat);
      bulb.position.set(0, fy + H - 0.60, z);
      g.add(cord, shade, bulb);
    }
    // Signature 1950s venue centerpiece props (jukebox, backlit liquor bottles, framed art, neon OPEN sign)
    if (k === 'club' || k === 'diner' || k === 'driveIn') {
      // Glowing 1950s Wurlitzer-style arched jukebox!
      const jb = new THREE.Group();
      jb.position.set(x0 + 0.55, fy, z0 + 2.4);
      jb.rotation.y = Math.PI / 2;
      const jbWood = plain(0x4a2414, 0.45, 0.1, {}, false);
      const jbGlow = new THREE.MeshStandardMaterial({ color: 0xffb860, emissive: 0xff6a24, emissiveIntensity: 1.9, roughness: 0.25 });
      const jbChrome = plain(0xe2e6ea, 0.16, 0.92, {}, false);
      const bodyM = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.32, 0.52), jbWood); bodyM.position.y = 0.66;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.055, 8, 20, Math.PI), jbGlow); arch.position.set(0, 1.18, 0.25);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.04), jbGlow); face.position.set(0, 0.85, 0.26);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.05), jbChrome); grille.position.set(0, 0.28, 0.26);
      jb.add(bodyM, arch, face, grille);
      g.add(jb);
    }
    if (k === 'club') {
      // Backlit rows of amber, ruby & emerald liquor bottles behind the bar
      const botCols = [0xc87a24, 0x2b6e32, 0x8f1a24, 0xe0b848, 0x3a2418];
      const botGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.24, 8);
      for (let row = 0; row < 2; row++) {
        for (let bx = x0 + 0.9; bx < x1 - 0.9; bx += 0.24) {
          const bm = new THREE.MeshStandardMaterial({ color: botCols[Math.abs(Math.round(bx * 7 + row)) % botCols.length], roughness: 0.12, metalness: 0.1, emissive: 0x3a1c08, emissiveIntensity: 0.5 });
          const b = new THREE.Mesh(botGeo, bm);
          b.position.set(bx, fy + 0.85 + row * 0.5, z1 - 0.32);
          g.add(b);
        }
      }
    }
    if (k === 'bakery') {
      // Golden crusty bread loaves & pastry trays inside display case
      const loafMat = plain(0xc28a46, 0.82, 0, {}, false);
      const loafGeo = new THREE.CapsuleGeometry(0.08, 0.18, 4, 8); loafGeo.rotateZ(Math.PI / 2);
      for (let lx = -0.9; lx <= 0.6; lx += 0.38) {
        const lf = new THREE.Mesh(loafGeo, loafMat);
        lf.position.set((x0 + x1) / 2 - 0.4 + lx, fy + 1.15, cz);
        g.add(lf);
      }
    }
    if (k !== 'church' && k !== 'cinema') {
      // Framed vintage Italian coastal art / 1950s poster on side wall
      const artTex = canvasTex(128, 96, (c, w, h) => {
        c.fillStyle = '#3a2c1e'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#d4b480'; c.fillRect(8, 8, w - 16, h - 16);
        const sky = c.createLinearGradient(0, 8, 0, 56); sky.addColorStop(0, '#5a7d9a'); sky.addColorStop(1, '#e6b87c');
        c.fillStyle = sky; c.fillRect(10, 10, w - 20, 46);
        c.fillStyle = '#24485a'; c.fillRect(10, 56, w - 20, 30);
        c.fillStyle = '#6a5040'; c.beginPath(); c.moveTo(10, 58); c.lineTo(48, 36); c.lineTo(82, 58); c.fill();
      });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.85, 1.15), new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.65 }));
      frame.position.set(x0 + 0.04, fy + 1.85, Math.min(D * 0.5, z0 + 3.2));
      g.add(frame);
    }
    // emit meshes
    const add = (b: Batch, m: THREE.Material, cast = false) => { if (b.empty) return; const mesh = new THREE.Mesh(b.build(), m); mesh.receiveShadow = true; mesh.castShadow = cast && this.quality >= 2; g.add(mesh); };
    add(B.wall, M.wall); add(B.tile, M.tile); add(B.wood, M.wood, true); add(B.paint, M.paint, true); add(B.metal, M.metal, true); add(B.fabric, M.fabric, true);
    // cinema screen
    let screen: THREE.MeshStandardMaterial | undefined;
    if (k === 'cinema') {
      screen = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 0.8, emissiveMap: canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#d8d8d0'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = 'bold 40px Georgia, serif'; c.textAlign = 'center'; c.fillText('THE HARBOR NEVER SLEEPS', w / 2, h / 2 - 10); c.font = '22px Georgia, serif'; c.fillText('Now showing · Bijou Theatre', w / 2, h / 2 + 30); }) });
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(5, W - 1.2), 2.4), screen); sc.position.set(0, fy + H / 2 + 0.2, z1 - 0.05); sc.rotation.y = Math.PI; g.add(sc);
    }
    // door: hinged on the -x side of the opening, swings inward
    const door = new THREE.Group(); door.position.set(doorX - DW, fy, 0.16);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(DW * 2, DH - 0.02, 0.06), k === 'church' ? M.wood : plain(0x3a2418, 0.6, 0, {}, false));
    slab.position.set(DW, DH / 2, 0); door.add(slab);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), plain(0xc8a050, 0.3, 1, {}, false)); knob.position.set(DW * 2 - 0.12, 1.0, -0.05); door.add(knob);
    if (k !== 'church' && k !== 'home' && k !== 'apartment') {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(DW * 1.2, 1.0), M.glass); gl.position.set(DW, 1.6, -0.035); gl.rotation.y = Math.PI; door.add(gl);
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.02, 0.025), plain(0x281b12, 0.72, 0, {}, false)); mull.position.set(DW, 1.6, -0.04); door.add(mull);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(DW * 1.3, 0.045, 0.04), plain(0xc8a050, 0.3, 1, {}, false)); bar.position.set(DW, 1.08, -0.055); door.add(bar);
    }
    g.add(door);
    // light (created only on tiers that can afford it; Low uses the emissive lamps)
    // lights come from a small shared pool (see update): a fixed light count keeps every shader cheap
    const light: THREE.PointLight | null = null;
    this.scene.add(g);
    g.updateMatrixWorld(true);
    const inv = g.matrixWorld.clone().invert();
    const room: Room = { spec: s, group: g, inv, light, door, doorAngle: 0, keeper: null, interacts: [], lampMat, screen };
    room.interacts = interacts.map((it) => ({ pos: it.p.clone().applyMatrix4(g.matrixWorld), r: it.r, label: it.label, act: it.act }));
    if (keeperKey) {
      const wp = keeperAt.clone().applyMatrix4(g.matrixWorld);
      const n = new NPC(this.scene, keeperKey, wp, { hat: false, shadow: this.quality >= 2 });
      n.role = 'story'; n.name = s.name; n.health = 9999; n.mode = 'idle'; n.idleYaw = s.rotY + keeperYaw; n.yaw = n.idleYaw; n.floorY = wp.y;
      room.keeper = n; this.keepers.push(n);
    }
    return room;
  }

  /** Local position inside a room, or null. */
  roomAt(p: THREE.Vector3, margin = 0): Room | null {
    for (const r of this.rooms) {
      const l = p.clone().applyMatrix4(r.inv);
      const s = r.spec;
      if (Math.abs(l.x) < s.width / 2 - 0.3 + margin && l.z > 0.25 - margin && l.z < s.depth - 0.3 + margin && l.y > s.floorY - 1 && l.y < s.floorY + s.height + 0.3) return r;
    }
    return null;
  }

  update(dt: number, playerPos: THREE.Vector3, camPos: THREE.Vector3, others: THREE.Vector3[], night: number) {
    const camRoom = this.roomAt(camPos, -0.05);
    // shared interior lights go to the nearest rooms
    if (this.pool.length) {
      const near = this.rooms.map((r) => [r.spec.origin.distanceToSquared(playerPos), r] as [number, Room]).sort((a, b) => a[0] - b[0]);
      this.pool.forEach((L, i) => { const e = near[i]; if (!e || e[0] > 40 * 40) { L.intensity = 0; return; } const r = e[1], s = r.spec; L.position.set(0, s.floorY + s.height - 0.5, s.depth * 0.45).applyMatrix4(r.group.matrixWorld); L.distance = Math.max(s.width, s.depth) * 1.3; L.intensity = 16 * (0.6 + 0.4 * night) * Math.max(1, s.width / 8); });
    }
    this.current = this.roomAt(playerPos);
    this.indoor += ((camRoom ? 1 : 0) - this.indoor) * Math.min(1, dt * 6);
    for (const r of this.rooms) {
      const d = r.spec.origin.distanceTo(playerPos);
      const near = d < 30;
      r.group.visible = d < 140;
      r.lampMat.emissiveIntensity = 0.6 + night * 1.2;
      // doors open for anyone close to the doorway
      const doorW = r.door.getWorldPosition(new THREE.Vector3());
      let want = 0;
      for (const o of [playerPos, ...others]) if (o.distanceToSquared(doorW) < 2.6 * 2.6) { want = 1.45; break; }
      r.doorAngle += (want - r.doorAngle) * Math.min(1, dt * 5);
      r.door.rotation.y = -r.doorAngle;
      if (r.keeper && near) r.keeper.update(dt, playerPos, [], false);
      if (r.keeper) r.keeper.model.root.visible = near;
    }
  }

  /** Interaction available at a position (closest within radius). */
  interactAt(p: THREE.Vector3): Interact | null {
    let best: Interact | null = null, bd = 1e9;
    for (const r of this.rooms) for (const it of r.interacts) { const d = it.pos.distanceTo(p); if (d < it.r && d < bd) { bd = d; best = it; } }
    return best;
  }
  roomOf(kind: string) { return this.rooms.find((r) => r.spec.kind === kind) || null; }
}
