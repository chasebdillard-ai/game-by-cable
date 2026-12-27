import * as THREE from 'three';
import { Batch } from './geo';
import { pbr, canvasTex } from './materials';

// Phase 12 interior shell: scanned PBR surfaces (Poly Haven herringbone parquet, old plank floor,
// terracotta tile, painted plaster, raised-panel wainscot, plaster ceiling, fine-grained wood trim),
// architectural trim (baseboards, chair rail, crown moulding, ceiling beams, door casing) and baked
// soft corner occlusion strips so rooms read as lived-in spaces instead of flat painted boxes.

export type FloorSet = 'parquet' | 'oldwood' | 'terracotta' | 'checker';
const cache = new Map<string, THREE.Material>();
function once<T extends THREE.Material>(k: string, f: () => T): T { let m = cache.get(k) as T | undefined; if (!m) { m = f(); cache.set(k, m); } return m; }

export const shellMats = () => ({
  parquet: once('parquet', () => pbr('int_parquet', { vertexColors: true, snow: false, wet: false, normalScale: 0.9 })),
  oldwood: once('oldwood', () => pbr('int_oldwood', { vertexColors: true, snow: false, wet: false, normalScale: 1.0 })),
  terracotta: once('terracotta', () => pbr('int_terracotta', { vertexColors: true, snow: false, wet: false, normalScale: 1.0 })),
  plaster: once('plaster', () => pbr('int_plaster', { vertexColors: true, snow: false, wet: false, normalScale: 0.7 })),
  panel: once('panel', () => pbr('int_panel', { vertexColors: true, snow: false, wet: false, normalScale: 1.2 })),
  ceiling: once('ceiling', () => pbr('int_ceiling', { vertexColors: true, snow: false, wet: false, normalScale: 0.6 })),
  trim: once('trim', () => pbr('int_trim', { vertexColors: true, snow: false, wet: false, normalScale: 0.8 })),
  ao: once('ao', () => {
    const t = canvasTex(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.clearRect(0, 0, w, h); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    t.colorSpace = THREE.NoColorSpace; t.flipY = false;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, color: 0x000000, fog: false });
  }),
  shaft: once('shaft', () => {
    const t = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,236,200,0.9)'); gr.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const sx = g.createLinearGradient(0, 0, w, 0); sx.addColorStop(0, 'rgba(0,0,0,1)'); sx.addColorStop(0.15, 'rgba(0,0,0,0)'); sx.addColorStop(0.85, 'rgba(0,0,0,0)'); sx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = sx; g.fillRect(0, 0, w, h); });
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.0, side: THREE.DoubleSide, fog: false });
  }),
});

export interface ShellOpts {
  g: THREE.Group; fy: number; W: number; D: number; H: number; x0: number; x1: number; z0: number; z1: number;
  doorX: number; DW: number; DH: number; kind: string; wainH: number; wainCol: THREE.Color; trimCol: THREE.Color;
  beams: boolean; crown: boolean; storefront: boolean; quality: number; shafts?: boolean;
}

/** Trim, beams, AO strips and window shafts. Returns the shaft meshes so the room can fade them by daylight. */
export function buildShellDetail(o: ShellOpts): THREE.Mesh[] {
  const M = shellMats();
  const { g, fy, H, x0, x1, z0, z1, doorX, DW, DH } = o;
  const T = new Batch(1.2), P = new Batch(1.6);
  const tc = o.trimCol;
  // raised-panel wainscot on the back and side walls, with a moulded chair-rail cap
  if (o.wainH > 0.3) {
    const wh = o.wainH;
    P.box((x0 + x1) / 2, fy + wh / 2, z1 - 0.025, (x1 - x0) / 2, wh / 2, 0.025, 0, o.wainCol, 'pz', wh);
    P.box(x0 + 0.025, fy + wh / 2, (z0 + z1) / 2, 0.025, wh / 2, (z1 - z0) / 2, 0, o.wainCol, 'nx', wh);
    P.box(x1 - 0.025, fy + wh / 2, (z0 + z1) / 2, 0.025, wh / 2, (z1 - z0) / 2, 0, o.wainCol, 'px', wh);
    // front wall wainscot either side of the door (skip where display windows sit)
    if (!o.storefront) {
      P.box((x0 + doorX - DW) / 2, fy + wh / 2, z0 + 0.025, (doorX - DW - x0) / 2, wh / 2, 0.025, 0, o.wainCol, 'nz', wh);
      P.box((doorX + DW + x1) / 2, fy + wh / 2, z0 + 0.025, (x1 - doorX - DW) / 2, wh / 2, 0.025, 0, o.wainCol, 'nz', wh);
    }
    for (const [cx, cz, hx, hz] of [[(x0 + x1) / 2, z1 - 0.06, (x1 - x0) / 2, 0.035], [x0 + 0.06, (z0 + z1) / 2, 0.035, (z1 - z0) / 2], [x1 - 0.06, (z0 + z1) / 2, 0.035, (z1 - z0) / 2]] as const) {
      T.box(cx, fy + wh + 0.02, cz, hx, 0.025, hz, 0, tc);
      T.box(cx, fy + wh - 0.03, cz, hx * (hx > 0.1 ? 1 : 0.7), 0.012, hz * (hz > 0.1 ? 1 : 0.7), 0, tc);
    }
  }
  // baseboards (all four walls, broken at the door)
  const bb = 0.15, bt = 0.022;
  T.box((x0 + x1) / 2, fy + bb / 2, z1 - bt - 0.05, (x1 - x0) / 2, bb / 2, bt, 0, tc);
  T.box(x0 + bt + 0.05, fy + bb / 2, (z0 + z1) / 2, bt, bb / 2, (z1 - z0) / 2, 0, tc);
  T.box(x1 - bt - 0.05, fy + bb / 2, (z0 + z1) / 2, bt, bb / 2, (z1 - z0) / 2, 0, tc);
  if (doorX - DW - x0 > 0.1) T.box((x0 + doorX - DW) / 2, fy + bb / 2, z0 + bt + 0.05, (doorX - DW - x0) / 2, bb / 2, bt, 0, tc);
  if (x1 - doorX - DW > 0.1) T.box((doorX + DW + x1) / 2, fy + bb / 2, z0 + bt + 0.05, (x1 - doorX - DW) / 2, bb / 2, bt, 0, tc);
  // door casing on the inner face
  T.box(doorX - DW - 0.06, fy + DH / 2, z0 + 0.03, 0.06, DH / 2, 0.03, 0, tc);
  T.box(doorX + DW + 0.06, fy + DH / 2, z0 + 0.03, 0.06, DH / 2, 0.03, 0, tc);
  T.box(doorX, fy + DH + 0.07, z0 + 0.03, DW + 0.12, 0.07, 0.035, 0, tc);
  // stepped crown moulding
  if (o.crown) {
    for (const [s, dz] of [[0.06, 0.05], [0.035, 0.11]] as const) {
      const y = fy + H - (s === 0.06 ? 0.06 : 0.15);
      T.box((x0 + x1) / 2, y, z1 - dz, (x1 - x0) / 2, s, dz, 0, tc);
      T.box(x0 + dz, y, (z0 + z1) / 2, dz, s, (z1 - z0) / 2, 0, tc);
      T.box(x1 - dz, y, (z0 + z1) / 2, dz, s, (z1 - z0) / 2, 0, tc);
      T.box((x0 + x1) / 2, y, z0 + dz, (x1 - x0) / 2, s, dz, 0, tc);
    }
  }
  // exposed ceiling beams across the short span, with a wall plate along each side
  if (o.beams) {
    const span = x1 - x0, bc = tc.clone().multiplyScalar(0.8);
    for (let z = z0 + 1.4; z < z1 - 0.6; z += 2.2) T.box((x0 + x1) / 2, fy + H - 0.13, z, span / 2, 0.13, 0.11, 0, bc);
    T.box(x0 + 0.1, fy + H - 0.08, (z0 + z1) / 2, 0.1, 0.08, (z1 - z0) / 2, 0, bc);
    T.box(x1 - 0.1, fy + H - 0.08, (z0 + z1) / 2, 0.1, 0.08, (z1 - z0) / 2, 0, bc);
  }
  const add = (b: Batch, m: THREE.Material, cast: boolean) => { if (b.empty) return; const me = new THREE.Mesh(b.build(), m); me.receiveShadow = true; me.castShadow = cast && o.quality >= 2; g.add(me); };
  add(P, M.panel, false); add(T, M.trim, true);
  // ---- soft contact occlusion where surfaces meet (v=0 at the crease, fading outward) ----
  const A = new Batch(1);
  const uv0: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const s = 0.55, c = 0.6, cy = 0.5;
  const yF = fy + 0.006, yC = fy + H - 0.006;
  // floor along each wall (quad a,b on the crease; c,d inward), facing up
  A.quad([x0, yF, z1], [x1, yF, z1], [x1, yF, z1 - s], [x0, yF, z1 - s], undefined, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  A.quad([x0, yF, z0], [x0, yF, z1], [x0 + s, yF, z1], [x0 + s, yF, z0], undefined, 1, uv0);
  A.quad([x1, yF, z1], [x1, yF, z0], [x1 - s, yF, z0], [x1 - s, yF, z1], undefined, 1, uv0);
  A.quad([x1, yF, z0], [x0, yF, z0], [x0, yF, z0 + s * 0.7], [x1, yF, z0 + s * 0.7], undefined, 1, uv0);
  // ceiling along each wall, facing down
  A.quad([x1, yC, z1], [x0, yC, z1], [x0, yC, z1 - c], [x1, yC, z1 - c], undefined, 1, uv0);
  A.quad([x0, yC, z1], [x0, yC, z0], [x0 + c, yC, z0], [x0 + c, yC, z1], undefined, 1, uv0);
  A.quad([x1, yC, z0], [x1, yC, z1], [x1 - c, yC, z1], [x1 - c, yC, z0], undefined, 1, uv0);
  A.quad([x0, yC, z0], [x1, yC, z0], [x1, yC, z0 + c], [x0, yC, z0 + c], undefined, 1, uv0);
  // walls: bottom band (crease at floor, fading up) and top band (crease at ceiling, fading down)
  const e = 0.006;
  const walls: [number[], number[]][] = [[[x1, z1 - e], [x0, z1 - e]], [[x0 + e, z1], [x0 + e, z0]], [[x1 - e, z0], [x1 - e, z1]], [[x0, z0 + e], [x1, z0 + e]]];
  for (const [a, b] of walls) {
    A.quad([a[0], fy, a[1]], [b[0], fy, b[1]], [b[0], fy + cy, b[1]], [a[0], fy + cy, a[1]], undefined, 1, uv0);
    A.quad([b[0], fy + H, b[1]], [a[0], fy + H, a[1]], [a[0], fy + H - cy, a[1]], [b[0], fy + H - cy, b[1]], undefined, 1, uv0);
  }
  // vertical corners (both walls of each back corner)
  const vc = 0.45;
  for (const [cx, cz, dx, dz] of [[x0, z1, 1, -1], [x1, z1, -1, -1]] as const) {
    A.quad([cx + e * dx, fy, cz + dz * e], [cx + e * dx, fy, cz + dz * (vc + e)], [cx + e * dx, fy + H, cz + dz * (vc + e)], [cx + e * dx, fy + H, cz + dz * e], undefined, 1, [[0, 0], [0, 1], [0, 1], [0, 0]]);
    A.quad([cx + dx * (vc + e), fy, cz + dz * e], [cx + dx * e, fy, cz + dz * e], [cx + dx * e, fy + H, cz + dz * e], [cx + dx * (vc + e), fy + H, cz + dz * e], undefined, 1, [[0, 1], [0, 0], [0, 0], [0, 1]]);
  }
  const aoMesh = new THREE.Mesh(A.build(), M.ao); aoMesh.renderOrder = 2; g.add(aoMesh);
  // ---- daylight shafts slanting in through the street windows ----
  const shafts: THREE.Mesh[] = [];
  // (window shafts read as glass sheets from inside at eye level: kept off until a volumetric pass exists)
  if (o.storefront && o.shafts) {
    const head = Math.min(2.75, H - 0.35), sill = 0.78;
    for (const [a, b] of [[-o.W / 2 + 0.6, doorX - DW - 0.4], [doorX + DW + 0.4, o.W / 2 - 0.6]] as [number, number][]) {
      if (b - a < 0.6) continue;
      const len = 3.2, w = b - a;
      const geo = new THREE.PlaneGeometry(w, len);
      const m = new THREE.Mesh(geo, M.shaft.clone());
      // top edge at the window head, slanting down into the room
      m.position.set((a + b) / 2, fy + (head + sill) / 2 - 0.9, z0 + 1.35);
      m.rotation.x = -0.95; m.renderOrder = 6;
      g.add(m); shafts.push(m);
    }
  }
  return shafts;
}
