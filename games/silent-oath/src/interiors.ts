import * as THREE from 'three';
import { Batch, WHITE } from './geo';
import { pbr, plain, canvasTex } from './materials';
import type { InteriorSpec } from './city';
import { NPC } from './npc';
import { MALE_SUIT_PALETTE, HAT_COLORS, type CharKey, type HatStyle } from './characters';
import type { Physics } from './physics';
import { furnishVenue, buildStorefront, VENUE_LOOK, type PatronSpec } from './venueFurnish';
import { ScanPlacer, hasScan, scanSize } from './scanKit';
import { shellMats, buildShellDetail, type FloorSet } from './interiorShell';
import { dressVenue } from './venueDress';

// Walk-in ground-floor interiors with swinging doors (no loading screens). Each room is built in its
// own local frame (origin = centre of the doorway wall at street level, +x along the facade, +z inward),
// then placed with a group transform. Rooms light up only while the player is close.

export interface Interact { pos: THREE.Vector3; r: number; label: () => string; act: () => void; when?: () => boolean }
export interface Room {
  spec: InteriorSpec; group: THREE.Group; inv: THREE.Matrix4; light: THREE.PointLight | null; door: THREE.Object3D; doorAngle: number;
  keeper: NPC | null; patrons: NPC[]; interacts: Interact[]; lampMat: THREE.MeshStandardMaterial; screen?: THREE.MeshStandardMaterial;
  punchers?: { n: NPC; t: number }[];
  farBacking?: THREE.Mesh | null;
  /** World positions of the room's practical lamps (the shared light pool snaps to these). */
  spots: THREE.Vector3[];
  /** Daylight shafts through the street windows (faded by time of day). */
  shafts: THREE.Mesh[];
}

const C = (h: number) => new THREE.Color(h);
const FAR = new THREE.Vector3(9999, 0, 9999);
const NO_RECTS: any[] = [];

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
  /** High tier: one shadow-casting warm key light hung from the ceiling of the room the player is in. */
  private key: THREE.SpotLight | null = null;
  private sortT = 0; private nearSorted: [number, Room][] = [];
  /** Compile every room's materials up front (rooms are hidden at boot, so the first visit would hitch). */
  async prewarm(renderer: { compileAsync: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> }, cam: THREE.PerspectiveCamera) {
    const tmp = cam.clone(); tmp.fov = 100; tmp.updateProjectionMatrix();
    const seen = new Set<string>();
    for (const r of this.rooms) {
      if (seen.has(r.spec.kind)) continue; seen.add(r.spec.kind);
      const was = r.group.visible; r.group.visible = true;
      const vis = [r.keeper, ...r.patrons].filter(Boolean).map((n) => { const v = n!.model.root.visible; n!.model.root.visible = true; return [n!, v] as const; });
      const s = r.spec;
      tmp.position.set(0, s.floorY + 1.7, 0.6).applyMatrix4(r.group.matrixWorld);
      tmp.lookAt(new THREE.Vector3(0, s.floorY + 1.2, s.depth).applyMatrix4(r.group.matrixWorld)); tmp.updateMatrixWorld();
      try { await renderer.compileAsync(this.scene, tmp); } catch { /* lazily */ }
      r.group.visible = was; for (const [n, v] of vis) n.model.root.visible = v;
    }
  }
  constructor(private scene: THREE.Scene, private phys: Physics, specs: InteriorSpec[], private quality: number, private hooks: Hooks) {
    for (const s of specs) this.rooms.push(this.build(s));
    const n = quality >= 2 ? 3 : 2;
    for (let i = 0; i < n; i++) { const l = new THREE.PointLight(0xffd2a0, 0, 9, 1.7); scene.add(l); this.pool.push(l); }
    if (quality >= 2) {
      const k = new THREE.SpotLight(0xffd8ae, 0, 16, 1.15, 0.85, 1.4);
      k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; k.shadow.camera.near = 0.3; k.shadow.camera.far = 14;
      k.position.set(0, -500, 0); k.target.position.set(0, -510, 0);
      scene.add(k, k.target); this.key = k;
    }
  }

  private build(s: InteriorSpec): Room {
    const M = materials();
    const g = new THREE.Group(); g.position.copy(s.origin); g.rotation.y = s.rotY; g.updateMatrixWorld(true);
    const W = s.width, D = s.depth, H = s.height, fy = s.floorY;
    const x0 = -W / 2 + 0.3, x1 = W / 2 - 0.3, z0 = 0.3, z1 = D - 0.3;
    const B = { wood: new Batch(1.6), tile: new Batch(1.2), wall: new Batch(2.5), paint: new Batch(2), metal: new Batch(1), fabric: new Batch(1), floor: new Batch(2.2), ceil: new Batch(2.4) };
    const SM = shellMats();
    const SP = new ScanPlacer();
    const k = s.kind;
    const VL = VENUE_LOOK[k];
    // ---- shell ----
    const floorWood = VL ? VL.floor === 'wood' : ['precinct', 'clothing', 'club', 'apartment', 'home', 'church', 'cinema', 'dealer', 'gunshop'].includes(k);
    const floorC = VL ? C(VL.floorTint) : k === 'church' ? C(0xbdb4a4) : k === 'club' ? C(0x6a3a2a) : WHITE;
    const FLOOR_SET: Record<string, FloorSet> = { trattoria: 'terracotta', jazzbar: 'parquet', garment: 'parquet', tavern: 'oldwood', pawn: 'oldwood', gym: 'oldwood', marina: 'oldwood', precinct: 'oldwood', clothing: 'parquet', club: 'parquet', apartment: 'parquet', home: 'oldwood', cinema: 'parquet', dealer: 'parquet', gunshop: 'oldwood', bakery: 'terracotta', general: 'oldwood', church: 'oldwood' };
    const floorSet: FloorSet = FLOOR_SET[k] ?? 'checker';
    const floorMat = floorSet === 'checker' ? M.tile : SM[floorSet];
    const floorTint = floorSet === 'checker' ? floorC : new THREE.Color(0xffffff).lerp(floorC, VL ? 0.22 : 0.12).multiplyScalar(k === 'church' ? 1.15 : 1);
    (floorSet === 'checker' ? B.tile : B.floor).quad([x0, fy + 0.003, z1], [x1, fy + 0.003, z1], [x1, fy + 0.003, z0], [x0, fy + 0.003, z0], floorTint);
    void floorWood;
    const wallC = ({ bakery: 0xf1e6cf, clothing: 0xd9cdb6, club: 0x5a1d22, diner: 0xf0e8d8, general: 0xe6dcc6, gunshop: 0xb9a888, barber: 0xe9efe9, dealer: 0xeeeae2, driveIn: 0xfaf3e6, cinema: 0x6a2020, gasShop: 0xf4f1ea, apartment: 0xd8c8a8, home: 0xcbbf9f, church: 0xe8e0cf, precinct: 0xb9c2b4 } as Record<string, number>)[k] ?? VL?.wall ?? 0xe0d6c0;
    const wc = C(wallC), lowC = C(wallC).multiplyScalar(0.62);
    const wq = (a: number[], b: number[], c: number[], d: number[], col = wc) => B.wall.quad(a as any, b as any, c as any, d as any, col);
    // back wall (faces -z), side walls (face inward), front wall inner face with doorway gap (faces +z)
    wq([x1, fy, z1], [x0, fy, z1], [x0, fy + H, z1], [x1, fy + H, z1]);
    wq([x0, fy, z1], [x0, fy, z0], [x0, fy + H, z0], [x0, fy + H, z1]);
    wq([x1, fy, z0], [x1, fy, z1], [x1, fy + H, z1], [x1, fy + H, z0]);
    const doorX = k === 'gasShop' ? -1.6 : 0, DW = k === 'church' ? 1.4 : 0.8, DH = k === 'church' ? 5 : 2.5;
    if (s.storefront) {
      // display windows either side of the door: sill, head and piers on the inner face
      const sill = 0.78, head = Math.min(2.75, H - 0.35);
      for (const [a, b] of [[-W / 2 + 0.35, doorX - DW - 0.12], [doorX + DW + 0.12, W / 2 - 0.35]] as [number, number][]) {
        const ia = Math.max(a, x0), ib = Math.min(b, x1);
        wq([ia, fy, z0], [ib, fy, z0], [ib, fy + sill, z0], [ia, fy + sill, z0]);
        wq([ia, fy + head, z0], [ib, fy + head, z0], [ib, fy + H, z0], [ia, fy + H, z0]);
        B.wood.box((ia + ib) / 2, fy + sill + 0.02, z0 - 0.12, (ib - ia) / 2 + 0.04, 0.025, 0.16, 0, C(0x5a3a24)); // inner sill board
        B.wall.quad([ia, fy + sill, z0], [ia, fy + sill, 0], [ia, fy + head, 0], [ia, fy + head, z0], lowC);
        B.wall.quad([ib, fy + sill, 0], [ib, fy + sill, z0], [ib, fy + head, z0], [ib, fy + head, 0], lowC);
        B.wall.quad([ib, fy + head, z0], [ia, fy + head, z0], [ia, fy + head, 0], [ib, fy + head, 0], lowC);
      }
      wq([x0, fy, z0], [Math.max(x0, -W / 2 + 0.35), fy, z0], [Math.max(x0, -W / 2 + 0.35), fy + H, z0], [x0, fy + H, z0]);
      wq([doorX - DW - 0.12, fy, z0], [doorX - DW, fy, z0], [doorX - DW, fy + H, z0], [doorX - DW - 0.12, fy + H, z0]);
      wq([doorX + DW, fy, z0], [doorX + DW + 0.12, fy, z0], [doorX + DW + 0.12, fy + H, z0], [doorX + DW, fy + H, z0]);
      wq([Math.min(x1, W / 2 - 0.35), fy, z0], [x1, fy, z0], [x1, fy + H, z0], [Math.min(x1, W / 2 - 0.35), fy + H, z0]);
    } else {
    wq([x0, fy, z0], [doorX - DW, fy, z0], [doorX - DW, fy + H, z0], [x0, fy + H, z0]);
    wq([doorX + DW, fy, z0], [x1, fy, z0], [x1, fy + H, z0], [doorX + DW, fy + H, z0]);
    }
    wq([doorX - DW, Math.max(fy + DH, fy), z0], [doorX + DW, Math.max(fy + DH, fy), z0], [doorX + DW, fy + H, z0], [doorX - DW, fy + H, z0]);
    // door reveal (wall thickness) so the opening doesn't look paper thin
    B.wall.quad([doorX - DW, 0, z0], [doorX - DW, 0, 0], [doorX - DW, fy + DH, 0], [doorX - DW, fy + DH, z0], lowC);
    B.wall.quad([doorX + DW, 0, 0], [doorX + DW, 0, z0], [doorX + DW, fy + DH, z0], [doorX + DW, fy + DH, 0], lowC);
    B.wall.quad([doorX + DW, fy + DH, z0], [doorX - DW, fy + DH, z0], [doorX - DW, fy + DH, 0], [doorX + DW, fy + DH, 0], lowC);
    B.wood.quad([doorX - DW, fy + 0.004, z0], [doorX + DW, fy + 0.004, z0], [doorX + DW, fy + 0.004, 0], [doorX - DW, fy + 0.004, 0], C(0x7a6a5a));
    // ceiling (faces down)
    B.ceil.quad([x0, fy + H, z0], [x1, fy + H, z0], [x1, fy + H, z1], [x0, fy + H, z1], C(k === 'club' || k === 'cinema' ? 0x4a3032 : k === 'jazzbar' ? 0x3a3a48 : 0xfff6e8));
    // wainscot / baseboard
    let shafts: THREE.Mesh[] = [];
    {
      const wh = k === 'church' ? 0 : VL ? VL.wainH : ['diner', 'bakery', 'driveIn', 'barber'].includes(k) ? 1.1 : ['clothing', 'club', 'apartment', 'dealer', 'precinct', 'home', 'general', 'gunshop', 'cinema'].includes(k) ? 0.95 : 0.12;
      const wraw = VL ? C(VL.wain) : ['diner', 'driveIn'].includes(k) ? C(0x8a1f1c) : k === 'barber' ? C(0x2c5a4a) : C(0x5a4030);
      // the raised-panel scan is already a mid walnut: tint it toward the venue's paint, never darker than it reads
      const hsl = { h: 0, s: 0, l: 0 }; wraw.getHSL(hsl);
      const wcol = new THREE.Color().setHSL(hsl.h, Math.min(0.55, hsl.s), Math.min(0.92, 0.55 + hsl.l * 1.2));
      const trimCol = k === 'gym' || k === 'marina' ? C(0xb89a74) : C(0xd8c4a8);
      shafts = buildShellDetail({ g, fy, W, D, H, x0, x1, z0, z1, doorX, DW, DH, kind: k, wainH: wh, wainCol: wcol, trimCol, beams: ['trattoria', 'tavern', 'gym', 'marina', 'pawn', 'bakery', 'general'].includes(k), crown: !['gym', 'marina', 'church'].includes(k), storefront: !!s.storefront, quality: this.quality });
    }
    // ---- furniture per kind ----
    const P = B.paint, Wd = B.wood, Mt = B.metal, F = B.fabric;
    const box = (b: Batch, x: number, y: number, z: number, hx: number, hy: number, hz: number, col: THREE.Color | number = WHITE, rot = 0) => b.box(x, fy + y, z, hx, hy, hz, rot, typeof col === 'number' ? C(col) : col);
    const solid = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => { const c = new THREE.Vector3(x, fy + y, z).applyMatrix4(g.matrixWorld); this.phys.addStaticBox(c.x, c.y, c.z, hx, hy, hz, s.rotY); };
    const counter = (z: number, from: number, to: number, col = 0x5a3a24, top = 0xd8cfc0) => { const cx = (from + to) / 2, hw = (to - from) / 2; box(Wd, cx, 0.5, z, hw, 0.5, 0.3, col); box(P, cx, 1.02, z, hw + 0.03, 0.03, 0.34, top); solid(cx, 0.55, z, hw, 0.55, 0.32); };
    // ---- scanned furniture (Poly Haven); primitive fallbacks only if a scan failed to load ----
    const CHAIR_KEY: Record<string, string> = { jazzbar: 'GreenChair_01', club: 'GreenChair_01', dealer: 'ArmChair_01' };
    const CHAIR_TINT: Record<string, number> = { trattoria: 0x9a6a46, tavern: 0x6a4a34, pawn: 0x8a7058, marina: 0x8aa0a0, apartment: 0xb08a68, precinct: 0x7a6a58, barber: 0xd8d0c0, bakery: 0xc8a888, general: 0x9a7a5a };
    const TABLE_TINT: Record<string, number> = { trattoria: 0xb08a6a, jazzbar: 0x6a4a40, tavern: 0x8a6a50, club: 0x6a4a40 };
    const shelf = (x: number, z: number, hw: number, along: 'x' | 'z', rows = 4, goods = true) => {
      const hx = along === 'x' ? hw : 0.22, hz = along === 'x' ? 0.22 : hw;
      solid(x, 1.0, z, hx, 1.0, hz);
      if (hasScan('wooden_bookshelf_worn')) {
        const n = Math.max(1, Math.round((hw * 2) / 1.3)), step = (hw * 2) / n, sc = Math.min(1.05, step / 1.37);
        // the scan faces +z; a shelf on the back wall faces the door (-z), on a side wall faces the room centre
        const yaw = along === 'x' ? (z > D / 2 ? Math.PI : 0) : (x < 0 ? Math.PI / 2 : -Math.PI / 2);
        for (let i = 0; i < n; i++) {
          const o = -hw + step * (i + 0.5);
          const px = along === 'x' ? x + o : x, pz = along === 'x' ? z : z + o;
          SP.add('wooden_bookshelf_worn', px, fy, pz, yaw, [sc, Math.min(1.1, 0.4 + rows * 0.17), 0.75]);
          if (goods) {
            const items = ['jug_01', 'brass_pot_01', 'ceramic_vase_01', 'book_encyclopedia_set_01', 'pot_enamel_01', 'wicker_basket_01', 'wooden_bowl_01', 'brass_vase_01'];
            const top = fy + Math.min(1.1, 0.4 + rows * 0.17) * 2.06;
            const it = items[(i + Math.round(x * 3 + z)) % items.length];
            SP.addH(it, px, top, pz, Math.min(0.34, (scanSize(it)?.y ?? 0.3)), yaw);
          }
        }
        return;
      }
      for (let i = 0; i < rows; i++) { box(Wd, x, 0.25 + i * 0.5, z, hx, 0.02, hz, 0x6a4a30); if (goods) for (let j = -hw + 0.15; j < hw - 0.1; j += 0.22) { const col = [0xc23b22, 0xe8d8a0, 0x2a5a8a, 0x3a7a3a, 0xd8a030, 0xeeeeee][Math.abs(Math.floor(j * 13 + i * 7)) % 6]; box(P, along === 'x' ? x + j : x, 0.25 + i * 0.5 + 0.14, along === 'x' ? z : z + j, along === 'x' ? 0.08 : 0.12, 0.12, along === 'x' ? 0.12 : 0.08, col); } }
      box(Wd, x, 1.0, z, hx, 1.0, hz, 0x4a3422);
    };
    const stool = (x: number, z: number) => {
      const key = k === 'gym' || k === 'marina' ? 'metal_stool_01' : 'bar_chair_round_01';
      if (SP.addH(key, x, fy, z, 0.78, (x * 7) % 1.2)) return;
      box(Mt, x, 0.38, z, 0.03, 0.38, 0.03, 0xc0c0c0); box(F, x, 0.78, z, 0.2, 0.04, 0.2, 0xb02a2a);
    };
    const table = (x: number, z: number, r = 0.45) => {
      solid(x, 0.4, z, r, 0.4, r);
      if (SP.add('round_wooden_table_01', x, fy, z, (x + z) % 1.0, [(r * 2.15) / 1.4, 0.76, (r * 2.15) / 1.4], TABLE_TINT[k])) return;
      box(Wd, x, 0.74, z, r, 0.03, r, 0x6a4a30); box(Mt, x, 0.37, z, 0.04, 0.37, 0.04, 0x222222);
    };
    const chair = (x: number, z: number, rot = 0) => {
      const key = CHAIR_KEY[k] ?? 'painted_wooden_chair_01';
      const tint = key === 'painted_wooden_chair_01' ? (CHAIR_TINT[k] ?? 0xa88a6a) : undefined;
      // the scan's seat faces +z; existing layouts put the backrest toward -z rotated by rot
      if (SP.add(key, x, fy, z, rot + (Math.sin(x * 12.9 + z * 4.1) * 0.12), key === 'painted_wooden_chair_01' ? 1 : 0.92, tint)) return;
      box(Wd, x, 0.45, z, 0.2, 0.03, 0.2, 0x5a3a24, rot);
      box(Wd, x + Math.sin(rot) * -0.18, 0.75, z + Math.cos(rot) * -0.18, 0.2, 0.3, 0.03, 0x5a3a24, rot);
      const cs = Math.cos(rot), sn = Math.sin(rot);
      for (const [lx, lz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) box(Wd, x + lx * cs + lz * sn, 0.22, z - lx * sn + lz * cs, 0.024, 0.22, 0.024, 0x422a1a, rot);
    };
    const keeperAt = new THREE.Vector3(); let keeperKey: CharKey | null = null; let keeperYaw = Math.PI; // facing the door (-z local)
    const patronSpecs: PatronSpec[] = [];
    const interacts: { p: THREE.Vector3; r: number; label: () => string; act: () => void }[] = [];
    const shopI = (x: number, z: number, label: string, r = 1.6) => interacts.push({ p: new THREE.Vector3(x, fy, z), r, label: () => label, act: () => this.hooks.shop(k, room) });
    const cz = Math.min(D * 0.45, 5.5); // counter depth
    const spots: THREE.Vector3[] = [];
    const lightAt = (x: number, y: number, z: number) => { spots.push(new THREE.Vector3(x, fy + y, z)); };
    const scan = (key: string, x: number, y: number, z: number, yaw = 0, sc: number | [number, number, number] = 1, tint?: number) => SP.add(key, x, fy + y, z, yaw, sc, tint);
    const scanH = (key: string, x: number, y: number, z: number, h: number, yaw = 0, tint?: number) => SP.addH(key, x, fy + y, z, h, yaw, tint);
    let farBacking: THREE.Mesh | null = null;
    if (VL) {
      const bm = { wood: B.wood, paint: B.paint, metal: B.metal, fabric: B.fabric };
      const fctx = {
        g, fy, W, D, H, x0, x1, z0, z1, quality: this.quality,
        box: (b: 'wood' | 'paint' | 'metal' | 'fabric', x: number, y: number, z: number, hx: number, hy: number, hz: number, col: number = 0xffffff, rot = 0) => box(bm[b], x, y, z, hx, hy, hz, col, rot),
        solid, counter, shelf, stool, table, chair,
        shopI: (x: number, z: number, label: string, r = 1.6) => shopI(x, z, label, r),
        keeper: (x: number, z: number, key: CharKey, yaw = Math.PI) => { keeperAt.set(x, fy, z); keeperKey = key; keeperYaw = yaw; },
        patron: (p: PatronSpec) => { patronSpecs.push(p); },
        scan, scanH, light: lightAt,
      };
      furnishVenue(k, fctx);
      if (s.storefront) {
        // the street front lives in its own always-visible group (the room group culls past 140 m)
        const ext = new THREE.Group(); ext.position.copy(g.position); ext.rotation.copy(g.rotation); this.scene.add(ext);
        const backing = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, H), new THREE.MeshStandardMaterial({ color: 0x2a221a, roughness: 0.9, emissive: 0x3a2410, emissiveIntensity: 0.6 }));
        backing.position.set(0, fy + H / 2, 0.45); backing.rotation.y = Math.PI; backing.visible = false; ext.add(backing);
        farBacking = backing;
        const dispGlass = new THREE.MeshStandardMaterial({ color: 0x8fa6ae, roughness: 0.04, metalness: 0.35, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
        buildStorefront({ ...fctx, g: ext }, k, s.signColor || '#d4a652', DW, DH, dispGlass);
      }
    }
    switch (k) {
      case 'bakery': case 'driveIn': case 'gasShop': {
        counter(cz, x0 + 0.6, x1 - 1.4, k === 'driveIn' ? 0xb02a2a : 0x5a3a24);
        const caseMat = new THREE.MeshStandardMaterial({ color: 0xdcebf2, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.28, depthWrite: false });
        const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.8, x1 - x0 - 2.4), 0.40, 0.60), caseMat);
        caseMesh.position.set((x0 + x1) / 2 - 0.4, fy + 1.25, cz);
        g.add(caseMesh);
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
        for (let z = z0 + 3; z < z1 - 6; z += 1.5) for (const x of [-3.5, 3.5]) {
          box(Wd, x, 0.45, z, 2.6, 0.04, 0.3, 0x623f24);
          box(Wd, x, 0.75, z + 0.3, 2.6, 0.3, 0.04, 0x623f24);
          box(Wd, x - 2.52, 0.28, z + 0.04, 0.06, 0.28, 0.30, 0x52321b);
          box(Wd, x + 2.52, 0.28, z + 0.04, 0.06, 0.28, 0.30, 0x52321b);
          solid(x, 0.4, z + 0.1, 2.6, 0.4, 0.35);
        }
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
    for (let z = z0 + 2; z < z1 && !VL; z += 3.6) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), brassCord);
      cord.position.set(0, fy + H - 0.275, z);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.20, 14, 1, true), brassCord);
      shade.position.set(0, fy + H - 0.52, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lampMat);
      bulb.position.set(0, fy + H - 0.60, z);
      g.add(cord, shade, bulb);
      lightAt(0, H - 0.9, z);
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
    if (k === 'club') {
      // Jazz stage corner with upright piano, brass mic stand, crimson curtain & glowing table candle lamps!
      const stageH = 0.24;
      const stg = new THREE.Mesh(new THREE.BoxGeometry(2.8, stageH, 2.2), plain(0x3a1c14, 0.72, 0.04, {}, false));
      stg.position.set(x1 - 1.55, fy + stageH * 0.5, z0 + 2.0);
      const piano = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.12, 0.54), plain(0x18100d, 0.28, 0.08, {}, false));
      piano.position.set(x1 - 1.15, fy + stageH + 0.56, z0 + 1.45);
      const keys = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.20), plain(0xf2ecdc, 0.35, 0, {}, false));
      keys.position.set(x1 - 1.15, fy + stageH + 0.72, z0 + 1.72);
      const pBench = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.44, 0.32), plain(0x3a1612, 0.65, 0, {}, false));
      pBench.position.set(x1 - 1.15, fy + stageH + 0.22, z0 + 2.08);
      const micStand = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.38, 6), plain(0xd8dce0, 0.16, 0.94, {}, false));
      micStand.position.set(x1 - 2.35, fy + stageH + 0.69, z0 + 2.55);
      const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), plain(0xc8cdd2, 0.2, 0.92, {}, false));
      micHead.position.set(x1 - 2.35, fy + stageH + 1.40, z0 + 2.55);
      const candleMat = new THREE.MeshStandardMaterial({ color: 0xffe4aa, emissive: 0xff9e38, emissiveIntensity: 2.2, roughness: 0.3 });
      g.add(stg, piano, keys, pBench, micStand, micHead);
      for (let z = z0 + 1.5; z < z1 - 3.5; z += 2.2) for (const x of [x0 + 1.4, x1 - 1.4]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 8), candleMat);
        lamp.position.set(x, fy + 0.85, z);
        g.add(lamp);
      }
      // Back-bar backlit neon sign + mirror sheen
      const barSign = canvasTex(320, 68, (c, w, h) => {
        c.fillStyle = '#18080a'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#d4a652'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
        c.fillStyle = '#ff6e76'; c.font = 'bold 28px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('CLUB CORALLO', w / 2, h / 2 + 1);
      });
      const bsM = new THREE.MeshStandardMaterial({ map: barSign, emissive: 0xff6e76, emissiveMap: barSign, emissiveIntensity: 0.85, roughness: 0.35 });
      const bs = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.64), bsM);
      bs.position.set(0, fy + 2.35, z1 - 0.12); bs.rotation.y = Math.PI; g.add(bs);
    }
    if (k === 'bakery') {
      // Brass espresso machine, chalkboard daily menu & stacked pizza peels!
      const brass = plain(0xc99c4a, 0.24, 0.9, {}, false);
      const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.38), brass);
      espBody.position.set(x1 - 1.9, fy + 1.24, cz);
      const espTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 12), brass);
      espTop.position.set(x1 - 1.9, fy + 1.54, cz);
      const menuTex = canvasTex(256, 160, (c, w, h) => {
        c.fillStyle = '#1c2420'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#8a623c'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
        c.fillStyle = '#f2e8cf'; c.font = 'bold 24px Georgia, serif'; c.textAlign = 'center';
        c.fillText('FORNO VALLI', w / 2, 36);
        c.font = '18px monospace'; c.fillText('PANE CALDO   20c', w / 2, 72);
        c.fillText('CANNOLI      15c', w / 2, 102);
        c.fillText('ESPRESSO     10c', w / 2, 132);
      });
      const menu = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06), new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.85 }));
      menu.position.set(0, fy + 2.65, z1 - 0.12); menu.rotation.y = Math.PI;
      g.add(espBody, espTop, menu);
    }
    if (k === 'clothing') {
      // Tailor oak cutting table with 4 legs + folded wool cloth bolts + bespoke suit mannequins
      const boltCols = [0x26344a, 0x6b222a, 0x5c503e, 0x3b4d38, 0xcabca0];
      const tblMat = plain(0x634128, 0.65, 0.04, {}, false);
      const cutTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.09, 0.92), tblMat);
      cutTop.position.set(0.5, fy + 0.78, D * 0.42);
      g.add(cutTop);
      for (const [lx, lz] of [[-0.8, -0.38], [0.8, -0.38], [-0.8, 0.38], [0.8, 0.38]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), tblMat);
        leg.position.set(0.5 + lx, fy + 0.37, D * 0.42 + lz);
        g.add(leg);
      }
      for (let i = 0; i < 4; i++) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.56, 10), plain(boltCols[i], 0.9, 0, {}, false));
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(0.1 + i * 0.25, fy + 0.90, D * 0.42);
        g.add(bolt);
      }
      for (const [mx, mz, col] of [[x0 + 1.4, z0 + 2.2, 0x222c42], [x1 - 1.4, z0 + 2.2, 0x66242c]] as const) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.05, 8), plain(0x9a7a3e, 0.3, 0.85, {}, false));
        pole.position.set(mx, fy + 0.525, mz);
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.58, 12), plain(col, 0.88, 0, {}, false));
        torso.position.set(mx, fy + 1.18, mz);
        g.add(pole, torso);
      }
    }
    if (k === 'church') {
      // Brass altar candlesticks, glowing votive candle rack & crimson velvet altar runner
      const brass = plain(0xd0a848, 0.22, 0.92, {}, false);
      const flameMat = new THREE.MeshStandardMaterial({ color: 0xffeeb0, emissive: 0xffa630, emissiveIntensity: 2.8 });
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.02, 1.02), plain(0x7c181d, 0.9, 0, {}, false));
      runner.position.set(0, fy + 1.51, z1 - 2.2);
      g.add(runner);
      for (const cx of [-0.95, -0.68, 0.68, 0.95]) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.46, 10), brass);
        st.position.set(cx, fy + 1.73, z1 - 2.2);
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.09, 6), flameMat);
        fl.position.set(cx, fy + 2.02, z1 - 2.2);
        g.add(st, fl);
      }
      // Subtle votive candle flames on side rack
      for (let i = -3; i <= 3; i++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), flameMat);
        fl.position.set(1.8 + i * 0.12, fy + 1.08, z1 - 1.2);
        g.add(fl);
      }
    }
    if (k === 'diner' || k === 'driveIn') {
      // Red/yellow diner condiment bottles + stainless milkshake mixers + pie glass dome
      const redB = plain(0xc42822, 0.35, 0, {}, false);
      const yelB = plain(0xd8b22c, 0.35, 0, {}, false);
      for (let z = z0 + 1.2; z < cz - 0.6; z += 2.2) {
        const k1 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.18, 6), redB); k1.position.set(x1 - 1.25, fy + 0.86, z - 0.12);
        const m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.16, 6), yelB); m1.position.set(x1 - 1.35, fy + 0.85, z + 0.08);
        g.add(k1, m1);
      }
      const mixer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.42, 10), plain(0xdfe4e8, 0.15, 0.94, {}, false));
      mixer.position.set(x0 + 1.1, fy + 1.24, k === 'diner' ? cz + 1.0 : cz);
      const pieDome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), M.glass);
      pieDome.position.set((x0 + x1) / 2 + 0.4, fy + 1.06, k === 'diner' ? cz + 1.0 : cz);
      g.add(mixer, pieDome);
    }
    if (k === 'apartment' || k === 'home') {
      // Woven Persian-inspired rug, warm floor lamp, vinyl turntable & potted Mediterranean fig plant!
      const rugTex = canvasTex(256, 192, (c, w, h) => {
        c.fillStyle = '#6c2224'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#d4b278'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24);
        c.strokeStyle = '#243a44'; c.lineWidth = 6; c.strokeRect(28, 28, w - 56, h - 56);
        c.fillStyle = '#8a3228'; c.beginPath(); c.moveTo(w / 2, 48); c.lineTo(w - 58, h / 2); c.lineTo(w / 2, h - 48); c.lineTo(58, h / 2); c.closePath(); c.fill();
      });
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95 }));
      rug.rotation.x = -Math.PI / 2; rug.position.set(0.2, fy + 0.012, D * 0.48);
      const flPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 1.55, 8), plain(0x9a7a3e, 0.3, 0.85, {}, false));
      flPole.position.set(x0 + 0.8, fy + 0.775, z1 - 2.3);
      const flShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.28, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xf6e6c4, emissive: 0xffc668, emissiveIntensity: 0.75, side: THREE.DoubleSide }));
      flShade.position.set(x0 + 0.8, fy + 1.58, z1 - 2.3);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.34, 10), plain(0xa05234, 0.85, 0, {}, false));
      pot.position.set(x1 - 0.65, fy + 0.17, z0 + 1.0);
      const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), plain(0x365a2e, 0.88, 0, {}, false));
      plant.position.set(x1 - 0.65, fy + 0.56, z0 + 1.0);
      g.add(rug, flPole, flShade, pot, plant);
    }
    if (k === 'precinct') {
      // Green banker's lamp, black rotary typewriter & steel filing cabinets along wall
      const cabMat = plain(0x3f4a44, 0.45, 0.65, {}, false);
      for (let i = 0; i < 2; i++) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.28, 0.62), cabMat);
        cab.position.set(x1 - 0.62, fy + 0.64, z0 + 1.4 + i * 0.68);
        g.add(cab);
      }
      const bShade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.14), new THREE.MeshStandardMaterial({ color: 0x1c6b3a, emissive: 0x42c268, emissiveIntensity: 0.75 }));
      bShade.position.set(-0.9, fy + 1.22, cz);
      const tw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.28), plain(0x181a1d, 0.35, 0.7, {}, false));
      tw.position.set(0.55, fy + 1.11, cz);
      g.add(bShade, tw);
    }
    if (k === 'barber') {
      // Spinning striped pole + porcelain shampoo sink + classic haircut poster
      const poleTex = canvasTex(32, 128, (c, w, h) => {
        c.fillStyle = '#f2f0e8'; c.fillRect(0, 0, w, h);
        for (let y = -32; y < h + 32; y += 28) { c.fillStyle = '#b82222'; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 14); c.lineTo(w, y + 22); c.lineTo(0, y + 8); c.fill(); c.fillStyle = '#1c428a'; c.beginPath(); c.moveTo(0, y + 14); c.lineTo(w, y + 28); c.lineTo(w, y + 34); c.lineTo(0, y + 20); c.fill(); }
      });
      const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 10), new THREE.MeshStandardMaterial({ map: poleTex, roughness: 0.25 }));
      bp.position.set(x1 - 0.16, fy + 1.85, z0 + 0.9);
      const sink = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.45), plain(0xf0eeea, 0.22, 0.1, {}, false));
      sink.position.set(x1 - 0.45, fy + 0.375, z1 - 0.55);
      g.add(bp, sink);
    }
    if (k !== 'church' && k !== 'cinema' && !VL) {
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
    // scanned props dressing for every venue kind (clutter on every surface, lamps, plants, crates)
    dressVenue(k, { g, fy, W, D, H, x0, x1, z0, z1, cz, quality: this.quality, scan, scanH, solid, light: lightAt, has: hasScan, patron: (p: PatronSpec) => { patronSpecs.push(p); }, vl: !!VL });
    if (!spots.length) lightAt(0, H - 0.9, D * 0.45);
    SP.flush(g, this.quality >= 2);
    // emit meshes
    const add = (b: Batch, m: THREE.Material, cast = false) => { if (b.empty) return; const mesh = new THREE.Mesh(b.build(), m); mesh.receiveShadow = true; mesh.castShadow = cast && this.quality >= 2; g.add(mesh); };
    add(B.wall, SM.plaster); add(B.tile, M.tile); add(B.floor, floorMat); add(B.ceil, SM.ceiling); add(B.wood, M.wood, true); add(B.paint, M.paint, true); add(B.metal, M.metal, true); add(B.fabric, M.fabric, true);
    // cinema screen
    let screen: THREE.MeshStandardMaterial | undefined;
    if (k === 'cinema') {
      screen = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 0.8, emissiveMap: canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#d8d8d0'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = 'bold 40px Georgia, serif'; c.textAlign = 'center'; c.fillText('THE HARBOR NEVER SLEEPS', w / 2, h / 2 - 10); c.font = '22px Georgia, serif'; c.fillText('Now showing · Bijou Theatre', w / 2, h / 2 + 30); }) });
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(5, W - 1.2), 2.4), screen); sc.position.set(0, fy + H / 2 + 0.2, z1 - 0.05); sc.rotation.y = Math.PI; g.add(sc);
    }
    // door: hinged on the -x side of the opening, swings inward
    const door = new THREE.Group(); door.position.set(doorX - DW, fy, 0.16);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(DW * 2, DH - 0.02, 0.06), k === 'church' ? M.wood : plain(VL ? VL.frame : 0x3a2418, 0.6, 0, {}, false));
    slab.position.set(DW, DH / 2, 0); door.add(slab);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), plain(0xc8a050, 0.3, 1, {}, false)); knob.position.set(DW * 2 - 0.12, 1.0, -0.05); door.add(knob);
    if (k !== 'church' && k !== 'home' && k !== 'apartment') {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(DW * 1.2, 1.0), M.glass); gl.position.set(DW, 1.6, -0.035); gl.rotation.y = Math.PI; door.add(gl);
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.02, 0.025), plain(0x281b12, 0.72, 0, {}, false)); mull.position.set(DW, 1.6, -0.04); door.add(mull);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(DW * 1.3, 0.045, 0.04), plain(0xc8a050, 0.3, 1, {}, false)); bar.position.set(DW, 1.08, -0.055); door.add(bar);
    }
    g.add(door);
    const light: THREE.PointLight | null = null;
    this.scene.add(g);
    g.updateMatrixWorld(true);
    const inv = g.matrixWorld.clone().invert();
    const room: Room = { spec: s, group: g, inv, light, door, doorAngle: 0, keeper: null, patrons: [], interacts: [], lampMat, screen, farBacking, spots: spots.map((v) => v.clone().applyMatrix4(g.matrixWorld)), shafts };
    room.interacts = interacts.map((it) => ({ pos: it.p.clone().applyMatrix4(g.matrixWorld), r: it.r, label: it.label, act: it.act }));
    if (keeperKey) {
      const wp = keeperAt.clone().applyMatrix4(g.matrixWorld);
      const n = new NPC(this.scene, keeperKey, wp, { hat: false, shadow: this.quality >= 2 });
      n.role = 'story'; n.name = s.name; n.health = 9999; n.mode = 'idle'; n.idleYaw = s.rotY + keeperYaw; n.yaw = n.idleYaw; n.floorY = wp.y;
      room.keeper = n; this.keepers.push(n);
    }
    // Populate public venues with living adult patrons, customers & parishioners (strictly adults)
    if (k === 'club') {
      patronSpecs.push(
        { x: x0 + 0.75, z: z0 + 1.5, yaw: Math.PI * 0.5, k: 'Suit_Female', anim: 'Sit', dy: -0.1 },
        { x: x0 + 2.05, z: z0 + 1.5, yaw: -Math.PI * 0.5, k: 'Suit_Male', anim: 'Sit', dy: -0.1 },
        { x: -1.35, z: z1 - 2.35, yaw: 0, k: 'Casual_Male', anim: 'Look' },
        { x: x1 - 1.15, z: z0 + 2.05, yaw: Math.PI * 0.7, k: 'OldClassy_Male', anim: 'Talk' }, // pianist on stage
      );
    } else if (k === 'diner' || k === 'driveIn') {
      patronSpecs.push(
        { x: x0 + 1.9, z: cz + (k === 'diner' ? 0.25 : -0.8), yaw: 0, k: 'Worker_Male', anim: k === 'diner' ? 'Sit' : 'Look', dy: k === 'diner' ? -0.1 : 0 },
        { x: x1 - 1.9, z: z0 + 1.6, yaw: Math.PI * 0.5, k: 'Casual2_Female', anim: 'Talk' },
      );
    } else if (k === 'bakery') {
      patronSpecs.push({ x: x0 + 1.25, z: cz - 2.1, yaw: 0.4, k: 'OldClassy_Female', anim: 'Look' });
    } else if (k === 'clothing') {
      patronSpecs.push({ x: x1 - 1.5, z: z1 - 2.0, yaw: Math.PI * 0.6, k: 'Suit_Female', anim: 'Look' });
    } else if (k === 'church') {
      patronSpecs.push(
        { x: -1.8, z: z0 + 5.22, yaw: 0, k: 'OldClassy_Female', anim: 'Idle' },
        { x: 1.8, z: z0 + 6.72, yaw: 0, k: 'Casual_Male', anim: 'Idle' },
      );
    } else if (k === 'cinema') {
      patronSpecs.push(
        { x: x0 + 1.4, z: z0 + 5.1, yaw: 0, k: 'Casual_Male', anim: 'Sit', dy: -0.1 },
        { x: x0 + 2.05, z: z0 + 5.1, yaw: 0, k: 'Casual2_Female', anim: 'Sit', dy: -0.1 },
      );
    } else if (k === 'barber') {
      patronSpecs.push({ x: x0 + 0.85, z: z0 + 1.9, yaw: Math.PI * 0.5, k: 'Casual_Male', anim: 'Sit', dy: -0.1 });
    }
    patronSpecs.forEach((ps, idx) => {
      const wp = new THREE.Vector3(ps.x, fy + (ps.dy || 0), ps.z).applyMatrix4(g.matrixWorld);
      const male = ps.k.includes('Male');
      const hatStyle: HatStyle = male && idx % 4 === 1 ? 'flatcap' : 'none';
      const hatColor = hatStyle !== 'none' ? HAT_COLORS.flatcap[idx % HAT_COLORS.flatcap.length] : undefined;
      const tint = male ? { Black: MALE_SUIT_PALETTE[(idx * 3 + 1) % MALE_SUIT_PALETTE.length] } : undefined;
      const pn = new NPC(this.scene, ps.k, wp, { hat: hatStyle !== 'none', hatStyle, hatColor, tint, emissiveLift: 0.06, shadow: false });
      pn.role = 'civilian'; pn.mode = 'idle'; pn.idleYaw = s.rotY + ps.yaw; pn.yaw = pn.idleYaw; pn.floorY = wp.y;
      if (ps.kit) pn.model.setKit(true, { trunks: [0x1c2a5a, 0x1e4a2a, 0x141414, 0x8a6a1a][idx % 4], tank: idx % 2 ? null : 0xe6e0d2 });
      pn.model.play(ps.anim === 'Punch' ? 'Idle' : ps.anim, 0);
      if (ps.anim !== 'Punch') pn.holdAnim = ps.anim;
      else (room.punchers ||= []).push({ n: pn, t: idx * 0.37 });
      room.patrons.push(pn);
    });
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
    // shared interior light pool: inside (or at the door of) a room the lights snap to its practical
    // lamps nearest the camera; outside they go to the centres of the nearest rooms (window glow)
    const inRoom = this.roomAt(playerPos, 1.2);
    if (this.pool.length) {
      if (inRoom) {
        const sp = inRoom.spots.slice().sort((a, b) => a.distanceToSquared(camPos) - b.distanceToSquared(camPos));
        const s = inRoom.spec;
        this.pool.forEach((L, i) => {
          const p = sp[i % Math.max(1, sp.length)];
          if (!p || (i >= sp.length && sp.length)) { L.intensity = 0; return; }
          L.position.copy(p); L.distance = Math.max(6, Math.min(11, Math.max(s.width, s.depth) * 0.8)); L.decay = 1.7;
          L.intensity = (5.5 + 2.5 * night) * Math.max(1, Math.max(s.width, s.depth) / 10);
        });
      } else {
        this.sortT -= dt;
        if (this.sortT <= 0 || !this.nearSorted.length) { this.sortT = 0.4; this.nearSorted = this.rooms.map((r) => [r.spec.origin.distanceToSquared(playerPos), r] as [number, Room]).sort((a, b) => a[0] - b[0]); }
        const near = this.nearSorted;
        this.pool.forEach((L, i) => { const e = near[i]; if (!e || e[0] > 40 * 40) { L.intensity = 0; return; } const r = e[1], s = r.spec; L.position.set(0, s.floorY + s.height - 0.9, s.depth * 0.45).applyMatrix4(r.group.matrixWorld); L.distance = Math.max(s.width, s.depth) * 1.2; L.decay = 1.6; L.intensity = 10 * (0.6 + 0.4 * night) * Math.max(1, s.width / 8); });
      }
    }
    if (this.key) {
      const k = this.key;
      if (inRoom) {
        const s = inRoom.spec;
        k.position.set(0, s.floorY + s.height - 0.12, s.depth * 0.5).applyMatrix4(inRoom.group.matrixWorld);
        k.target.position.set(0, s.floorY, s.depth * 0.5).applyMatrix4(inRoom.group.matrixWorld);
        k.distance = s.height + 4; k.angle = Math.min(1.35, Math.atan((Math.max(s.width, s.depth) * 0.62) / s.height));
        k.intensity = (14 + 8 * night) * Math.max(1, Math.max(s.width, s.depth) / 10);
      } else { k.intensity = 0; k.position.set(0, -500, 0); k.target.position.set(0, -510, 0); }
    }
    for (const r of this.rooms) for (const sh of r.shafts) (sh.material as THREE.MeshBasicMaterial).opacity = 0.07 * Math.max(0, 1 - night * 3);
    this.current = this.roomAt(playerPos);
    this.indoor += ((camRoom ? 1 : 0) - this.indoor) * Math.min(1, dt * 6);
    for (const r of this.rooms) {
      const d = r.spec.origin.distanceTo(playerPos);
      const near = d < 30;
      r.group.visible = d < 140;
      if (r.farBacking) r.farBacking.visible = !r.group.visible;
      r.lampMat.emissiveIntensity = 0.6 + night * 1.2;
      // doors open for anyone close to the doorway (door hinge never moves: cache its world position)
      const doorW = (r as any)._doorW || ((r as any)._doorW = r.door.getWorldPosition(new THREE.Vector3()));
      let want = playerPos.distanceToSquared(doorW) < 2.6 * 2.6 ? 1.45 : 0;
      if (!want && d < 30) for (const o of others) if (o.distanceToSquared(doorW) < 2.6 * 2.6) { want = 1.45; break; }
      r.doorAngle += (want - r.doorAngle) * Math.min(1, dt * 5);
      r.door.rotation.y = -r.doorAngle;
      if (r.keeper && near) r.keeper.update(dt, playerPos, NO_RECTS, false);
      if (r.keeper) r.keeper.model.root.visible = near;
      if (near && r.punchers) for (const pu of r.punchers) { pu.t -= dt; if (pu.t <= 0) { pu.t = 0.55 + Math.random() * 0.5; pu.n.model.play('Punch', 0.08, 1.15); } }
      for (const pn of r.patrons) {
        if (near) pn.update(dt, FAR, NO_RECTS, false);
        pn.model.root.visible = near;
      }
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
