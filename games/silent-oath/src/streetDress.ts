import * as THREE from 'three';
import type { CityData } from './city';
import { canvasTex } from './materials';
import { rng } from './geo';
import { groundHeight, NPC } from './npc';
import type { Physics } from './physics';
import { ScanPlacer, hasScan } from './scanKit';
import type { CharKey } from './characters';

// Phase 12 street density pass: real scanned clutter (Poly Haven bins, bags, crates, barrels, planters,
// tyres, benches, weeds and grass in the cracks) along every building base, laundry strung across the
// alleys between buildings, and produce vendors with striped canopies on the busiest pavements.
// Props are instanced per 120 m cell so the far side of the city is culled, and the big ones get
// static colliders so you can't walk through a barrel.

const CELL = 120;

export interface StreetDress { update(dt: number, focus: THREE.Vector3): void; vendors: NPC[] }

export function buildStreetDress(city: CityData, scene: THREE.Scene, phys: Physics, tier: number): StreetDress {
  const R = rng(0x57ee7d);
  const root = new THREE.Group(); root.name = 'streetDress'; scene.add(root);
  const density = tier <= 0 ? 0.4 : tier === 1 ? 0.75 : 1;
  const cells = new Map<string, { sp: ScanPlacer; c: THREE.Vector3; g: THREE.Group }>();
  const cellOf = (x: number, z: number) => {
    const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL), k = `${ix},${iz}`;
    let c = cells.get(k);
    if (!c) { c = { sp: new ScanPlacer(), c: new THREE.Vector3((ix + 0.5) * CELL, 0, (iz + 0.5) * CELL), g: new THREE.Group() }; cells.set(k, c); root.add(c.g); }
    return c;
  };
  const put = (key: string, x: number, z: number, yaw = 0, s: number | [number, number, number] = 1, tint?: number, yOff = 0) => {
    if (!hasScan(key)) return false;
    return cellOf(x, z).sp.add(key, x, groundHeight(x, z) + yOff, z, yaw, s, tint);
  };
  const doors = city.interiors.map((s) => s.origin.clone());
  const nearDoor = (x: number, z: number, r = 3.2) => doors.some((d) => (d.x - x) ** 2 + (d.z - z) ** 2 < r * r);
  const blds = city.buildingRects.filter((r) => (r.x1 - r.x0) < 90 && (r.z1 - r.z0) < 90 && (r.x1 - r.x0) > 4 && (r.z1 - r.z0) > 4);
  const lamps = city.lamps.map((l: any) => (l.p ?? l.pos ?? l) as THREE.Vector3).filter((p: any) => p && p.isVector3);
  const nearLamp = (x: number, z: number) => lamps.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.4 * 1.4);
  /** A point along a building base: off = metres out from the wall; returns the outward yaw too. */
  const basePt = (r: { x0: number; x1: number; z0: number; z1: number }, side: number, t: number, off: number) => {
    if (side === 0) return { x: r.x0 + (r.x1 - r.x0) * t, z: r.z0 - off, yaw: Math.PI };
    if (side === 1) return { x: r.x0 + (r.x1 - r.x0) * t, z: r.z1 + off, yaw: 0 };
    if (side === 2) return { x: r.x0 - off, z: r.z0 + (r.z1 - r.z0) * t, yaw: -Math.PI / 2 };
    return { x: r.x1 + off, z: r.z0 + (r.z1 - r.z0) * t, yaw: Math.PI / 2 };
  };
  const solid = (x: number, z: number, hx: number, hy: number, hz: number, yaw = 0) => phys.addStaticBox(x, groundHeight(x, z) + hy, z, hx, hy, hz, yaw);

  // ---- 1. clutter groups against walls: bins + bags, crate stacks, barrels, planters, tyres ----
  const nGroups = Math.round(150 * density);
  for (let i = 0; i < nGroups; i++) {
    const r = blds[R.int(0, blds.length - 1)]; if (!r) break;
    const side = R.int(0, 3), t = R.range(0.08, 0.92);
    const p = basePt(r, side, t, 0.42);
    if (nearDoor(p.x, p.z) || nearLamp(p.x, p.z)) continue;
    const along = side < 2 ? 0 : Math.PI / 2; // wall direction yaw
    const ax = Math.cos(along), az = -Math.sin(along); // unit vector along the wall
    const kind = R.int(0, 9);
    if (kind <= 2) { // bins and bags by a back door
      put(`metal_trash_can#${R.int(0, 1)}`, p.x, p.z, R.range(0, 6.3)); solid(p.x, p.z, 0.28, 0.45, 0.28);
      for (let b = 0; b < R.int(1, 3); b++) put('trashbag', p.x + ax * (0.55 + b * 0.45), p.z + az * (0.55 + b * 0.45), R.range(0, 6.3), R.range(0.8, 1.05));
      if (R.chance(0.5)) put('cardboard_box_01', p.x - ax * 0.6, p.z - az * 0.6, R.range(0, 6.3), R.range(0.8, 1.1), 0xc8b494);
    } else if (kind <= 4) { // stacked produce / shipping crates
      put('wooden_crate_01', p.x, p.z, along + R.range(-0.15, 0.15)); solid(p.x, p.z, 0.42, 0.2, 0.22, along);
      if (R.chance(0.6)) put('wooden_crate_01', p.x + R.range(-0.05, 0.05), p.z + R.range(-0.05, 0.05), along + R.range(-0.25, 0.25), 1, undefined, 0.35);
      if (R.chance(0.5)) put('wooden_crate_02', p.x + ax * 0.9, p.z + az * 0.9, along + Math.PI / 2 + R.range(-0.2, 0.2), 0.85);
    } else if (kind === 5) { // wine / oil barrels outside a trattoria or warehouse
      put('wine_barrel_01', p.x, p.z, R.range(0, 6.3), 0.95); solid(p.x, p.z, 0.36, 0.43, 0.36);
      if (R.chance(0.5)) { put('wine_barrel_01', p.x + ax * 0.8, p.z + az * 0.8, R.range(0, 6.3), 0.95); solid(p.x + ax * 0.8, p.z + az * 0.8, 0.36, 0.43, 0.36); }
    } else if (kind === 6) { // planter box under a window, potted plant by a step
      put('planter_box_01', p.x, p.z, along); solid(p.x, p.z, 0.46, 0.2, 0.2, along);
      put('potted_plant_02', p.x + ax * 0.9, p.z + az * 0.9, R.range(0, 6.3), R.range(0.8, 1.1));
    } else if (kind === 7) { // old tyre and a bucket
      put('old_tyre', p.x, p.z, along, 1, undefined, 0.3);
      put('wooden_bucket_01', p.x + ax * 0.6, p.z + az * 0.6, R.range(0, 6.3));
    } else if (kind === 8) { // pavement bench
      const q = basePt(r, side, t, 0.55);
      put('painted_wooden_bench', q.x, q.z, q.yaw, 1, [0x4a5a48, 0x6a3a2a, 0x3a4a5a][R.int(0, 2)]); solid(q.x, q.z, 0.58, 0.45, 0.25, q.yaw);
    } else { // clay pots on a doorstep
      for (let k = 0; k < 3; k++) put('planter_pot_clay', p.x + ax * k * 0.35, p.z + az * k * 0.35, R.range(0, 6.3), R.range(0.8, 1.3));
      put('potted_plant_01', p.x - ax * 0.45, p.z - az * 0.45, R.range(0, 6.3), 0.8);
    }
  }
  // ---- 2. weeds and grass in the cracks where pavement meets wall, and along kerbs ----
  const nWeeds = Math.round(420 * density);
  for (let i = 0; i < nWeeds; i++) {
    const r = blds[R.int(0, blds.length - 1)]; if (!r) break;
    const side = R.int(0, 3), t = R.range(0.02, 0.98);
    const kerb = R.chance(0.35);
    const p = basePt(r, side, t, kerb ? 3.5 - R.range(0.05, 0.2) : R.range(0.03, 0.12));
    if (nearDoor(p.x, p.z, 1.6)) continue;
    const key = R.chance(0.7) ? `grass_medium_02#${R.int(0, 3)}` : 'nettle_plant#' + R.int(0, 3);
    put(key, p.x, p.z, R.range(0, 6.3), R.range(0.6, 1.25), undefined, -0.01);
  }
  // ---- 3. laundry strung across alleys between facing buildings ----
  const clothTex = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.globalAlpha = 0.08; for (let y = 0; y < h; y += 3) { c.fillStyle = y % 6 ? '#000' : '#fff'; c.fillRect(0, y, w, 1); } c.globalAlpha = 0.25; c.fillStyle = '#000'; c.fillRect(0, 0, w, 3); });
  const clothGeo = new THREE.PlaneGeometry(1, 1, 3, 3); clothGeo.translate(0, -0.5, 0);
  const cp = clothGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 6 + cp.getY(i) * 3) * 0.035 * -cp.getY(i));
  clothGeo.computeVertexNormals();
  const clothMat = new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.95, side: THREE.DoubleSide });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x3a3630, roughness: 0.8 });
  const cloths: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const lineGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4); lineGeo.rotateZ(Math.PI / 2);
  const lines: THREE.Matrix4[] = [];
  const COLS = [0xf2efe6, 0xe8e2d2, 0xd8c8a8, 0x9ab0c8, 0xc89a8a, 0xf6f4ee, 0x8a9a7a, 0xd8d0e0];
  let alleys = 0;
  const maxAlleys = Math.round(26 * density);
  for (let a = 0; a < blds.length && alleys < maxAlleys; a++) for (let b = 0; b < blds.length && alleys < maxAlleys; b++) {
    if (a === b) continue;
    const A = blds[a], B = blds[b];
    const gapX = B.x0 - A.x1, oz0 = Math.max(A.z0, B.z0), oz1 = Math.min(A.z1, B.z1);
    const gapZ = B.z0 - A.z1, ox0 = Math.max(A.x0, B.x0), ox1 = Math.min(A.x1, B.x1);
    let span: { ax: number; az: number; bx: number; bz: number } | null = null;
    if (gapX > 1.8 && gapX < 9 && oz1 - oz0 > 4) { const z = R.range(oz0 + 1.5, oz1 - 1.5); span = { ax: A.x1, az: z, bx: B.x0, bz: z }; }
    else if (gapZ > 1.8 && gapZ < 9 && ox1 - ox0 > 4) { const x = R.range(ox0 + 1.5, ox1 - 1.5); span = { ax: x, az: A.z1, bx: x, bz: B.z0 }; }
    if (!span || R.chance(0.35)) continue;
    alleys++;
    for (let lvl = 0; lvl < (R.chance(0.5) ? 2 : 1); lvl++) {
      const y = 4.6 + lvl * 3.2 + R.range(-0.2, 0.3);
      const len = Math.hypot(span.bx - span.ax, span.bz - span.az), yaw = Math.atan2(-(span.bz - span.az), span.bx - span.ax);
      const mx = (span.ax + span.bx) / 2, mz = (span.az + span.bz) / 2, off = lvl * 0.7;
      const dx = (span.bx - span.ax) / len, dz = (span.bz - span.az) / len, nx = -dz * off, nz = dx * off;
      lines.push(new THREE.Matrix4().compose(new THREE.Vector3(mx + nx, y, mz + nz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(len, 1, 1)));
      for (let s = 0.35; s < len - 0.4; s += R.range(0.55, 1.1)) {
        const w = R.range(0.35, 0.85), h = R.range(0.45, 1.0);
        const sag = Math.sin((s / len) * Math.PI) * 0.18;
        const p = new THREE.Vector3(span.ax + dx * (s + w / 2) + nx, y - sag, span.az + dz * (s + w / 2) + nz);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R.range(-0.08, 0.08), yaw, R.range(-0.04, 0.04)));
        cloths.push({ m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(w, h, 1)), c: new THREE.Color(COLS[R.int(0, COLS.length - 1)]) });
        s += w;
      }
    }
  }
  if (cloths.length) {
    const im = new THREE.InstancedMesh(clothGeo, clothMat, cloths.length);
    cloths.forEach((c, i) => { im.setMatrixAt(i, c.m); im.setColorAt(i, c.c); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = tier >= 2; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im);
    const lm = new THREE.InstancedMesh(lineGeo, lineMat, lines.length); lines.forEach((m, i) => lm.setMatrixAt(i, m)); lm.instanceMatrix.needsUpdate = true; lm.computeBoundingSphere(); root.add(lm);
  }
  // ---- 4. produce vendors: crates of fruit under a striped canopy, with the vendor ----
  const vendors: NPC[] = [];
  const awnTex = canvasTex(128, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f0e6d0' : '#2f6a3a'; c.fillRect((i * w) / 8, 0, w / 8 + 1, h); } c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, h - 4, w, 4); });
  const awnMat = new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.9, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.6, metalness: 0.3 });
  const vendorCount = tier <= 0 ? 2 : 4;
  const keys: CharKey[] = ['OldClassy_Male', 'Casual2_Female', 'Worker_Male', 'OldClassy_Female'];
  let placed = 0;
  for (let tries = 0; tries < 200 && placed < vendorCount; tries++) {
    const r = blds[R.int(0, blds.length - 1)]; if (!r) break;
    const side = R.int(0, 3), t = R.range(0.2, 0.8);
    const p = basePt(r, side, t, 1.1);
    if (nearDoor(p.x, p.z, 5) || nearLamp(p.x, p.z) || Math.abs(p.x) > 140 || Math.abs(p.z) > 120) continue;
    const along = side < 2 ? 0 : Math.PI / 2; const ax = Math.cos(along), az = -Math.sin(along);
    const outX = Math.sin(p.yaw), outZ = Math.cos(p.yaw);
    const fruit = ['food_apple_01', 'lemon', 'yellow_onion', 'food_apple_01'];
    for (let k = -1; k <= 1; k++) {
      const cx = p.x + ax * k * 0.88, cz = p.z + az * k * 0.88;
      put('wooden_crate_01', cx, cz, along, 1, undefined, 0); put('wooden_crate_01', cx, cz, along, 1, undefined, 0.35);
      const f = fruit[(k + 1 + placed) % 4];
      for (let j = 0; j < 8; j++) put(f, cx + ax * ((j % 4) * 0.18 - 0.27) + outX * (Math.floor(j / 4) * 0.14 - 0.07), cz + az * ((j % 4) * 0.18 - 0.27) + outZ * (Math.floor(j / 4) * 0.14 - 0.07), j, 1, undefined, 0.66);
    }
    solid(p.x, p.z, 1.35, 0.4, 0.25, along);
    put('wicker_basket_01', p.x + outX * 0.6 + ax * 1.5, p.z + outZ * 0.6 + az * 1.5, R.range(0, 6));
    const gy = groundHeight(p.x, p.z);
    const can = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.6), awnMat);
    can.position.set(p.x - outX * 0.25, gy + 2.2, p.z - outZ * 0.25); can.rotation.set(0, p.yaw, 0); can.rotateX(-Math.PI / 2 + 0.35); can.castShadow = tier >= 1; root.add(can);
    for (const s of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.25, 6), poleMat); pole.position.set(p.x + ax * s * 1.4 + outX * 0.45, gy + 1.12, p.z + az * s * 1.4 + outZ * 0.45); root.add(pole); }
    // vendor stands behind the crates (wall side), facing the street
    const vp = new THREE.Vector3(p.x - outX * 0.75, gy, p.z - outZ * 0.75);
    try {
      const n = new NPC(scene, keys[placed % keys.length], vp, { hat: placed % 2 === 0, hatStyle: placed % 2 === 0 ? 'flatcap' : 'none', shadow: tier >= 2 });
      n.role = 'civilian'; n.mode = 'idle'; n.idleYaw = p.yaw; n.yaw = p.yaw; n.floorY = gy; n.holdAnim = placed % 2 ? 'Talk' : 'Look'; n.model.play(n.holdAnim, 0);
      vendors.push(n);
    } catch { /* characters not loaded */ }
    placed++;
  }
  for (const c of cells.values()) c.sp.flush(c.g, tier >= 2);
  let t = 0;
  return {
    vendors,
    update(dt: number, focus: THREE.Vector3) {
      t += dt;
      if (t > 0.5) { t = 0; for (const c of cells.values()) c.g.visible = Math.abs(c.c.x - focus.x) < CELL * 1.6 && Math.abs(c.c.z - focus.z) < CELL * 1.6; }
      for (const n of vendors) {
        const near = n.pos.distanceToSquared(focus) < 70 * 70;
        n.model.root.visible = near;
        if (near) n.update(dt, new THREE.Vector3(9999, 0, 9999), [], false);
      }
    },
  };
}
