import * as THREE from 'three';
import type { CityData } from './city';
import { SW } from './city';
import { canvasTex } from './materials';
import { rng } from './geo';
import { groundHeight } from './npc';

// Phase 11 ground realism pass (owner reference: photoreal walk-sims / harbor towns):
//  1. Soft contact-shadow skirts where every building meets the pavement and grime in every gutter,
//     a cheap baked "GI" darkening that grounds the facades instead of letting them float.
//  2. Instanced street litter: crumpled Porto Vero Chronicle sheets, cigarette packets, bottle glass.
//  3. Drifts of fallen autumn leaves (October 1954) against walls and in gutters.
//  4. Wet-only gutter puddles: dark mirror decals that fade in with rain and dry out after.
// Counts scale with tier (phone keeps a light sprinkle).

export interface ClutterHandle { setWet(w: number): void }

export function buildStreetClutter(city: CityData, scene: THREE.Scene, tier: number): ClutterHandle {
  const R = rng(0x5ca7e1);
  const g = new THREE.Group(); g.name = 'streetClutter';
  const density = tier <= 0 ? 0.35 : tier === 1 ? 0.7 : 1;
  const curbH = 0.15;
  const blds = city.buildingRects.filter((r) => (r.x1 - r.x0) < 90 && (r.z1 - r.z0) < 90);

  // ---- 1. contact-shadow skirts & gutter grime (one merged geometry, gradient alpha) ----
  const skirtTex = canvasTex(4, 64, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const strip = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number, wdt: number, y: number) => {
    const b = pos.length / 3;
    pos.push(ax, y, az, bx, y, bz, bx + nx * wdt, y, bz + nz * wdt, ax + nx * wdt, y, az + nz * wdt);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    // winding so the face points up
    const cross = (bx - ax) * nz - (bz - az) * nx;
    if (cross > 0) idx.push(b, b + 2, b + 1, b, b + 3, b + 2); else idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const r of blds) {
    const y = curbH + 0.012, w = 0.85, e = 0.06;
    strip(r.x0 - e, r.z0 - e, r.x1 + e, r.z0 - e, 0, -1, w, y);
    strip(r.x0 - e, r.z1 + e, r.x1 + e, r.z1 + e, 0, 1, w, y);
    strip(r.x0 - e, r.z0 - e, r.x0 - e, r.z1 + e, -1, 0, w, y);
    strip(r.x1 + e, r.z0 - e, r.x1 + e, r.z1 + e, 1, 0, w, y);
  }
  for (const b of city.mapRects) {
    if (b.kind !== 'block') continue;
    const y = 0.008, w = 0.55;
    strip(b.x0, b.z0, b.x1, b.z0, 0, -1, w, y);
    strip(b.x0, b.z1, b.x1, b.z1, 0, 1, w, y);
    strip(b.x0, b.z0, b.x0, b.z1, -1, 0, w, y);
    strip(b.x1, b.z0, b.x1, b.z1, 1, 0, w, y);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  sg.setIndex(idx); sg.computeVertexNormals();
  const skirt = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: skirtTex, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, color: 0x000000 }));
  (skirt.material as THREE.MeshBasicMaterial).alphaMap = skirtTex;
  skirt.renderOrder = 1; skirt.receiveShadow = false; skirt.frustumCulled = false;
  g.add(skirt);

  // scatter helper: points along building bases (wall side) or gutters (curb side)
  const spots = (n: number, gutter: boolean, road = false) => {
    const out: { x: number; z: number; rot: number }[] = [];
    for (let i = 0; i < n; i++) {
      const r = blds[R.int(0, blds.length - 1)];
      if (!r) break;
      const side = R.int(0, 3);
      const off = road ? SW + R.range(0.25, 0.8) : gutter ? SW - R.range(0.15, 0.55) : R.range(0.08, 0.6);
      let x: number, z: number;
      if (side === 0) { x = R.range(r.x0, r.x1); z = r.z0 - off; } else if (side === 1) { x = R.range(r.x0, r.x1); z = r.z1 + off; } else if (side === 2) { z = R.range(r.z0, r.z1); x = r.x0 - off; } else { z = R.range(r.z0, r.z1); x = r.x1 + off; }
      out.push({ x, z, rot: R.range(0, Math.PI * 2) });
    }
    return out;
  };
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, pts: { x: number; z: number; rot: number }[], y: number, sMin: number, sMax: number, tilt = 0) => {
    if (!pts.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, pts.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    pts.forEach((pt, i) => { const k = R.range(sMin, sMax); e.set(R.range(-tilt, tilt), pt.rot, R.range(-tilt, tilt)); q.setFromEuler(e); s.set(k, k, k); p.set(pt.x, groundHeight(pt.x, pt.z) + y, pt.z); M.compose(p, q, s); m.setMatrixAt(i, M); });
    m.receiveShadow = true; m.castShadow = false;
    g.add(m); return m;
  };

  // ---- 2. litter: crumpled newspaper, cigarette packets, bottle glass ----
  const paperTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#ddd6c4'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a2622'; c.font = 'bold 15px Georgia, serif'; c.fillText('CHRONICLE', 8, 18);
    c.fillStyle = 'rgba(40,36,30,0.55)'; for (let y = 28; y < h - 6; y += 6) for (let x = 6; x < w - 6; x += 40) c.fillRect(x, y, 34 - (y % 12), 2);
    c.fillStyle = 'rgba(120,100,70,0.25)'; c.fillRect(0, 0, w, h);
  });
  const paperGeo = new THREE.PlaneGeometry(0.42, 0.32, 4, 3); paperGeo.rotateX(-Math.PI / 2);
  const pp = paperGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pp.count; i++) pp.setY(i, Math.abs(Math.sin(pp.getX(i) * 17 + pp.getZ(i) * 23)) * 0.035);
  paperGeo.computeVertexNormals();
  inst(paperGeo, new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.95, side: THREE.DoubleSide }), spots(Math.round(170 * density), true).concat(spots(Math.round(60 * density), false)), 0.006, 0.7, 1.25, 0.08);
  const pack = new THREE.BoxGeometry(0.055, 0.018, 0.085);
  inst(pack, new THREE.MeshStandardMaterial({ color: 0xb8302a, roughness: 0.7 }), spots(Math.round(80 * density), true), 0.01, 0.9, 1.1, 0.2);
  const shard = new THREE.CylinderGeometry(0.03, 0.035, 0.11, 8); shard.rotateZ(Math.PI / 2);
  inst(shard, new THREE.MeshStandardMaterial({ color: 0x3a5a2e, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.8 }), spots(Math.round(50 * density), true), 0.03, 0.9, 1.2);

  // ---- 3. fallen leaves drifted against walls and into gutters ----
  const leafTex = canvasTex(64, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(w / 2, 4); c.quadraticCurveTo(w - 6, h / 2, w / 2, h - 4); c.quadraticCurveTo(6, h / 2, w / 2, 4); c.fill();
    c.strokeStyle = 'rgba(60,30,10,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w / 2, h - 6); c.stroke();
  });
  const leafGeo = new THREE.PlaneGeometry(0.11, 0.14); leafGeo.rotateX(-Math.PI / 2);
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.4, roughness: 0.85, side: THREE.DoubleSide });
  const leafPts: { x: number; z: number; rot: number }[] = [];
  for (const c of [...spots(Math.round(90 * density), true), ...spots(Math.round(60 * density), false)]) for (let k = 0; k < 7; k++) leafPts.push({ x: c.x + R.range(-0.45, 0.45), z: c.z + R.range(-0.45, 0.45), rot: R.range(0, 7) });
  const leaves = inst(leafGeo, leafMat, leafPts, 0.008, 0.8, 1.4, 0.25);
  if (leaves) { const col = new THREE.Color(); for (let i = 0; i < leafPts.length; i++) { col.setHSL(R.range(0.04, 0.12), R.range(0.55, 0.8), R.range(0.22, 0.4)); leaves.setColorAt(i, col); } if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true; }

  // ---- 4. gutter puddles that appear with rain ----
  const pudTex = canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); const gr = c.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); for (let a = 0; a < Math.PI * 2; a += 0.3) { const rr = w * (0.36 + Math.sin(a * 3) * 0.06 + Math.cos(a * 5) * 0.04); c.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); } c.fill(); });
  const pudMat = new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.03, metalness: 0.0, transparent: true, opacity: 0, alphaMap: pudTex, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, envMapIntensity: 1.4 });
  const pudGeo = new THREE.PlaneGeometry(1.4, 0.9); pudGeo.rotateX(-Math.PI / 2);
  const puds = spots(Math.round(120 * density), true, true).map((p) => ({ ...p, rot: Math.round(p.rot / (Math.PI / 2)) * (Math.PI / 2) }));
  const pm = inst(pudGeo, pudMat, puds, 0.006, 0.7, 1.6);
  if (pm) pm.renderOrder = 2;

  scene.add(g);
  return { setWet: (w: number) => { pudMat.opacity = Math.min(0.85, w * 0.95); pudMat.visible = w > 0.02; } };
}
