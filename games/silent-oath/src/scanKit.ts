import * as THREE from 'three/webgpu';
import { loadingManager } from './materials';
import { createGLTFLoader } from './assetLoader';

// Phase 12 scanned-prop kit: Poly Haven photogrammetry / scanned CC0 furniture, tableware, lamps,
// planters, crates, bins and foliage (public/scan/*.glb, 512 px WebP textures, Meshopt geometry).
// Every model is baked to world-scale float geometry once, then placed with GPU instancing so a room
// full of chairs, bottles and crates costs one draw call per model part, not one per object.
// Keys may name one object of a multi-object scan with '#i' (objects sorted left to right along +x),
// e.g. 'fire_hydrant#0'. Models face +z (their front looks down +z), bottom at y = 0, centred on x/z.

const BASE = import.meta.env.BASE_URL;

export const SCAN_KEYS = [
  'ArmChair_01', 'CashRegister_01', 'Chandelier_01', 'GreenChair_01', 'Lantern_01', 'Ottoman_01', 'Sofa_01', 'WoodenTable_01',
  'bar_chair_round_01', 'book_encyclopedia_set_01', 'brass_candleholders', 'brass_pot_01', 'brass_vase_01', 'cardboard_box_01',
  'ceiling_fan', 'ceramic_vase_01', 'croissant', 'dining_chair_02', 'fancy_picture_frame_01', 'fire_hydrant', 'food_apple_01',
  'grass_medium_02', 'hanging_industrial_lamp', 'industrial_wall_lamp', 'jug_01', 'lemon', 'mantel_clock_01', 'metal_stool_01',
  'metal_trash_can', 'nettle_plant', 'old_tyre', 'ornate_mirror_01', 'outdoor_table_chair_set_01', 'painted_wooden_bench',
  'painted_wooden_cabinet', 'painted_wooden_chair_01', 'planter_box_01', 'planter_pot_clay', 'pot_enamel_01', 'potted_plant_01',
  'potted_plant_02', 'round_wooden_table_01', 'standing_chalkboard_01', 'tea_set_01', 'trashbag', 'vintage_cabinet_01',
  'vintage_grandfather_clock_01', 'vintage_oil_lamp', 'wicker_basket_01', 'wine_barrel_01', 'wine_bottles_01',
  'wooden_bookshelf_worn', 'wooden_bowl_01', 'wooden_bucket_01', 'wooden_crate_01', 'wooden_crate_02', 'wooden_cutting_board',
  'wooden_stool_01', 'yellow_onion',
] as const;
export type ScanKey = (typeof SCAN_KEYS)[number];

interface Part { geo: THREE.BufferGeometry; mat: THREE.Material }
interface Tpl { parts: Part[]; size: THREE.Vector3 }
const tpls = new Map<string, Tpl>();
const FOLIAGE = /grass|nettle|plant|leaf|fern/i;

function toFloat(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, n: number) {
  const out = new Float32Array(a.count * n);
  for (let i = 0; i < a.count; i++) {
    out[i * n] = a.getX(i); if (n > 1) out[i * n + 1] = a.getY(i); if (n > 2) out[i * n + 2] = a.getZ(i);
  }
  return new THREE.Float32BufferAttribute(out, n);
}

/** Bake meshes (world transforms applied, float attributes), then recentre: bottom y=0, centre x/z. */
function bake(meshes: THREE.Mesh[]): Tpl {
  const parts: Part[] = [];
  const box = new THREE.Box3();
  for (const m of meshes) {
    const src = m.geometry;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', toFloat(src.attributes.position as THREE.BufferAttribute, 3));
    if (src.attributes.normal) g.setAttribute('normal', toFloat(src.attributes.normal as THREE.BufferAttribute, 3));
    if (src.attributes.uv) g.setAttribute('uv', toFloat(src.attributes.uv as THREE.BufferAttribute, 2));
    if (src.index) g.setIndex(src.index.clone());
    g.applyMatrix4(m.matrixWorld);
    g.computeBoundingBox(); box.union(g.boundingBox!);
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.length > 1 && src.groups.length) {
      for (const gr of src.groups) { const sub = g.clone(); sub.clearGroups(); const idx = (g.index!.array as ArrayLike<number>); sub.setIndex(Array.from({ length: gr.count }, (_, i) => idx[gr.start + i])); parts.push({ geo: sub, mat: mats[gr.materialIndex ?? 0] }); }
    } else parts.push({ geo: g, mat: mats[0] });
  }
  const c = box.getCenter(new THREE.Vector3());
  const shift = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z);
  for (const p of parts) { p.geo.applyMatrix4(shift); p.geo.computeBoundingSphere(); }
  return { parts, size: box.getSize(new THREE.Vector3()) };
}

function tune(mat: THREE.Material, key: string) {
  const m = mat as THREE.MeshStandardMaterial;
  if (!('roughness' in m)) return;
  m.envMapIntensity = 0.7;
  // the velvet club chairs scan very dark; under warm low-key venue light they read as black blobs
  if (/GreenChair|ArmChair/.test(key)) { m.color.setRGB(2.3, 2.15, 2.0); m.envMapIntensity = 1.0; m.roughness = Math.min(m.roughness, 0.8); }
  if (FOLIAGE.test(key) || m.alphaTest > 0 || m.transparent) {
    if (FOLIAGE.test(key)) { m.alphaTest = 0.45; m.transparent = false; m.side = THREE.DoubleSide; }
  }
  if (/glass/i.test(m.name || '')) { m.transparent = true; m.opacity = Math.min(m.opacity, 0.45); m.depthWrite = false; m.roughness = 0.05; }
}

let loadP: Promise<void> | null = null;
export function loadScanKit(): Promise<void> {
  if (loadP) return loadP;
  const loader = createGLTFLoader(loadingManager);
  loadP = Promise.all(SCAN_KEYS.map(async (k) => {
    try {
      const gltf = await loader.loadAsync(`${BASE}scan/${k}.glb`);
      const root = gltf.scene; root.updateMatrixWorld(true);
      const all: THREE.Mesh[] = [];
      root.traverse((o) => { if ((o as THREE.Mesh).isMesh) all.push(o as THREE.Mesh); });
      for (const m of all) for (const mt of (Array.isArray(m.material) ? m.material : [m.material])) tune(mt, k);
      tpls.set(k, bake(all));
      // sub-objects: meshes grouped by top-level ancestor, sorted along +x
      const groups = new Map<THREE.Object3D, THREE.Mesh[]>();
      for (const m of all) { let a: THREE.Object3D = m; while (a.parent && a.parent !== root) a = a.parent; (groups.get(a) || groups.set(a, []).get(a)!).push(m); }
      if (groups.size > 1) {
        const subs = [...groups.values()].map((ms) => { const b = new THREE.Box3(); ms.forEach((m) => b.expandByObject(m)); return { ms, x: b.getCenter(new THREE.Vector3()).x }; }).sort((a, b) => a.x - b.x);
        subs.forEach((s, i) => tpls.set(`${k}#${i}`, bake(s.ms)));
      }
    } catch (err) { console.warn(`[scanKit] ${k} failed`, err); }
  })).then(() => undefined);
  return loadP;
}

export function hasScan(key: string) { return tpls.has(key); }
export function scanSize(key: string): THREE.Vector3 | null { return tpls.get(key)?.size ?? null; }

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Collects scanned-prop placements and emits one InstancedMesh per model part. */
export class ScanPlacer {
  private items = new Map<string, { m: THREE.Matrix4; c?: THREE.Color }[]>();
  /** Place a model with its base at (x,y,z). s = uniform scale or [sx,sy,sz]. Returns false if not loaded. */
  add(key: string, x: number, y: number, z: number, yaw = 0, s: number | [number, number, number] = 1, tint?: number, rx = 0, rz = 0): boolean {
    if (!tpls.has(key)) return false;
    _e.set(rx, yaw, rz, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z);
    if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
    const list = this.items.get(key) || []; this.items.set(key, list);
    list.push({ m: new THREE.Matrix4().compose(_p, _q, _s), c: tint !== undefined ? new THREE.Color(tint) : undefined });
    return true;
  }
  /** Fit a model to a target height (keeps proportions). */
  addH(key: string, x: number, y: number, z: number, h: number, yaw = 0, tint?: number) {
    const sz = scanSize(key); if (!sz) return false;
    return this.add(key, x, y, z, yaw, h / Math.max(0.01, sz.y), tint);
  }
  get count() { let n = 0; for (const l of this.items.values()) n += l.length; return n; }
  flush(parent: THREE.Object3D, cast: boolean, receive = true): THREE.InstancedMesh[] {
    const out: THREE.InstancedMesh[] = [];
    for (const [key, list] of this.items) {
      const t = tpls.get(key); if (!t || !list.length) continue;
      const tinted = list.some((it) => it.c);
      for (const p of t.parts) {
        const im = new THREE.InstancedMesh(p.geo, p.mat, list.length);
        list.forEach((it, i) => { im.setMatrixAt(i, it.m); if (tinted) im.setColorAt(i, it.c || new THREE.Color(1, 1, 1)); });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere(); im.computeBoundingBox();
        im.castShadow = cast && !FOLIAGE.test(key); im.receiveShadow = receive;
        parent.add(im); out.push(im);
      }
    }
    this.items.clear();
    return out;
  }
}
