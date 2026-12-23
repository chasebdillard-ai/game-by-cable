import * as THREE from 'three';
import { patchWeather } from './materials';
import { probeMaterials } from './atmosphere';

// Procedural 1950s cars (original designs): Albrecht Regent sedan, Vanterpool Hauler pickup,
// Albrecht Patrol police sedan. Forward is +z, ground at y = 0, wheel radius 0.38.

export type CarType = 'regent' | 'hauler' | 'patrol' | 'taxi';
export const WHEEL_R = 0.38;

export const PAINTS = [
  { name: 'Seafoam', hex: 0x8fbfae }, { name: 'Turquoise', hex: 0x3f9c9a }, { name: 'Cream', hex: 0xe6dac0 }, { name: 'Cherry', hex: 0x8a1a1a },
  { name: 'Midnight', hex: 0x121316 }, { name: 'Flamingo', hex: 0xd6939a }, { name: 'Navy', hex: 0x1e2944 }, { name: 'Forest', hex: 0x2c4636 },
  { name: 'Canary', hex: 0xd6bf55 }, { name: 'Dove grey', hex: 0x9aa0a3 },
];

export interface CarSpec { type: CarType; name: string; mass: number; tank: number; rangeMin: number; topSpeed: number; engine: number; grip: number; health: number; price: number; length: number; wheelZ: number; trackX: number; seat: THREE.Vector3 }
export const SPECS: Record<CarType, CarSpec> = {
  regent: { type: 'regent', name: 'Albrecht Regent', mass: 1450, tank: 17, rangeMin: 12, topSpeed: 36, engine: 1.0, grip: 1.0, health: 100, price: 2100, length: 5.3, wheelZ: 1.6, trackX: 0.8, seat: new THREE.Vector3(0.4, 0.55, -0.25) },
  taxi: { type: 'taxi', name: 'Albrecht Regent Taxi', mass: 1450, tank: 17, rangeMin: 12, topSpeed: 35, engine: 0.98, grip: 1.0, health: 100, price: 1500, length: 5.3, wheelZ: 1.6, trackX: 0.8, seat: new THREE.Vector3(0.4, 0.55, -0.25) },
  hauler: { type: 'hauler', name: 'Vanterpool Hauler', mass: 1600, tank: 16, rangeMin: 11, topSpeed: 31, engine: 0.92, grip: 0.95, health: 100, price: 1400, length: 4.9, wheelZ: 1.5, trackX: 0.8, seat: new THREE.Vector3(0.38, 0.6, 0.15) },
  patrol: { type: 'patrol', name: 'Albrecht Patrol', mass: 1500, tank: 18, rangeMin: 12, topSpeed: 42, engine: 1.25, grip: 1.08, health: 120, price: 2600, length: 5.3, wheelZ: 1.6, trackX: 0.8, seat: new THREE.Vector3(0.4, 0.55, -0.25) },
};

const shared: Record<string, THREE.Material> = {};
function M(key: string, make: () => THREE.Material) { return (shared[key] ||= make()); }

export interface CarModel {
  group: THREE.Group; body: THREE.Mesh; paint: THREE.MeshStandardMaterial; wheels: THREE.Object3D[]; steering: THREE.Object3D;
  headMat: THREE.MeshStandardMaterial; tailMat: THREE.MeshStandardMaterial; beacon?: THREE.MeshStandardMaterial; hoodPoint: THREE.Vector3; basePositions: Float32Array;
}

export function buildCar(type: CarType, color: number, quality: number): CarModel {
  const g = new THREE.Group();
  const paint = quality >= 2
    ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12 })
    : new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.4 });
  patchWeather(paint, { snow: true });
  probeMaterials.add(paint);
  const chrome = M('chrome', () => new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.12, metalness: 1 }));
  const glass = M('glass', () => { const m = new THREE.MeshStandardMaterial({ color: 0x223038, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55 }); return m; });
  const rubber = M('rubber', () => new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 }));
  const white = M('whitewall', () => new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.6 }));
  const dark = M('under', () => new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 1 }));
  const interior = M('interior', () => new THREE.MeshStandardMaterial({ color: 0x5a3a2a, roughness: 0.8 }));
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe2a8, emissiveIntensity: 0.2, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x5a0a08, emissive: 0xff2010, emissiveIntensity: 0.2, roughness: 0.3 });
  const isPickup = type === 'hauler';
  const L = isPickup ? 4.9 : 5.3, hl = L / 2, W = 1.9;
  const wz = isPickup ? 1.5 : 1.6;
  // lower body profile (z, y)
  const s = new THREE.Shape();
  const ar = 0.5, by = 0.32;
  s.moveTo(-hl + 0.1, by);
  s.lineTo(-wz - ar, by); s.absarc(-wz, by, ar, Math.PI, 0, true);
  s.lineTo(wz - ar, by); s.absarc(wz, by, ar, Math.PI, 0, true);
  s.lineTo(hl - 0.12, by);
  s.quadraticCurveTo(hl + 0.05, by + 0.05, hl + 0.04, 0.6);
  s.quadraticCurveTo(hl + 0.02, 0.9, hl - 0.2, 0.96);
  s.lineTo(0.95, 1.04);
  if (isPickup) { s.lineTo(-0.45, 1.04); s.lineTo(-0.45, 0.76); s.lineTo(-hl + 0.1, 0.76); s.quadraticCurveTo(-hl - 0.03, 0.74, -hl - 0.02, 0.5); }
  else { s.lineTo(-1.65, 1.05); s.quadraticCurveTo(-2.35, 1.03, -hl + 0.05, 0.9); s.quadraticCurveTo(-hl - 0.05, 0.8, -hl - 0.03, 0.5); }
  s.quadraticCurveTo(-hl - 0.02, by + 0.03, -hl + 0.1, by);
  const bodyGeo = new THREE.ExtrudeGeometry(s, { depth: W - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 3, curveSegments: 10 });
  bodyGeo.rotateY(-Math.PI / 2); bodyGeo.translate((W - 0.16) / 2, 0, 0);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  // underbody
  const ub = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, L - 0.6), dark); ub.position.y = 0.42; g.add(ub);
  // cabin glasshouse
  const c = new THREE.Shape();
  if (isPickup) { c.moveTo(-0.42, 1.0); c.lineTo(0.9, 1.0); c.lineTo(0.45, 1.6); c.lineTo(-0.35, 1.62); c.lineTo(-0.42, 1.0); }
  else { c.moveTo(-1.6, 1.0); c.lineTo(0.88, 1.0); c.lineTo(0.32, 1.56); c.lineTo(-1.02, 1.59); c.quadraticCurveTo(-1.45, 1.4, -1.6, 1.0); }
  const cw = 1.6;
  const cabGeo = new THREE.ExtrudeGeometry(c, { depth: cw, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 6 });
  cabGeo.rotateY(-Math.PI / 2); cabGeo.translate(cw / 2, 0, 0);
  const cab = new THREE.Mesh(cabGeo, glass); g.add(cab);
  // roof and pillars (body colour)
  const roofZ0 = isPickup ? -0.36 : -1.03, roofZ1 = isPickup ? 0.44 : 0.33;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.08, 0.07, roofZ1 - roofZ0 + 0.06), paint);
  roof.position.set(0, (isPickup ? 1.62 : 1.59) + 0.02, (roofZ0 + roofZ1) / 2); roof.castShadow = true; g.add(roof);
  const pillar = (z0: number, y0: number, z1: number, y1: number) => {
    for (const x of [-cw / 2 - 0.02, cw / 2 + 0.02]) {
      const len = Math.hypot(z1 - z0, y1 - y0);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, len, 0.08), paint);
      p.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2);
      const dir = new THREE.Vector3(0, y1 - y0, z1 - z0).normalize();
      p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(p);
    }
  };
  if (isPickup) { pillar(0.9, 1.0, 0.45, 1.6); pillar(-0.41, 1.0, -0.35, 1.62); }
  else { pillar(0.88, 1.0, 0.32, 1.56); pillar(-0.35, 1.0, -0.35, 1.59); pillar(-1.58, 1.0, -1.05, 1.58); }
  // pickup bed
  if (isPickup) {
    const bz0 = -hl + 0.12, bz1 = -0.47;
    const bedL = bz1 - bz0;
    for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, bedL), paint); w.position.set(x, 0.94, (bz0 + bz1) / 2); w.castShadow = true; g.add(w); }
    const tg = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.36, 0.08), paint); tg.position.set(0, 0.94, bz0); g.add(tg);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.04, bedL), M('bedwood', () => new THREE.MeshStandardMaterial({ color: 0x6a4e34, roughness: 0.9 }))); fl.position.set(0, 0.78, (bz0 + bz1) / 2); g.add(fl);
  }
  // chrome
  const bump = new THREE.BoxGeometry(W + 0.06, 0.16, 0.16);
  const fb = new THREE.Mesh(bump, chrome); fb.position.set(0, 0.44, hl + 0.06); g.add(fb);
  const rb = new THREE.Mesh(bump, chrome); rb.position.set(0, 0.44, -hl - 0.05); g.add(rb);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.06), chrome); grille.position.set(0, 0.66, hl + 0.03); g.add(grille);
  for (let i = 0; i < 6; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.07), dark); bar.position.set(-0.45 + i * 0.18, 0.66, hl + 0.04); g.add(bar); }
  for (const x of [-W / 2 - 0.01, W / 2 + 0.01]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, L * 0.78), chrome); tr.position.set(x, 0.78, 0.05); g.add(tr); }
  // lights
  for (const x of [-0.66, 0.66]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.08, 16), headMat); h.rotation.x = Math.PI / 2; h.position.set(x, 0.8, hl - 0.06); g.add(h);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 16), chrome); ring.position.set(x, 0.8, hl - 0.02); g.add(ring);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.06), tailMat); t.position.set(x * 1.12, 0.78, -hl - 0.02); g.add(t);
  }
  // hood ornament
  const orn = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 6), chrome); orn.rotation.x = Math.PI / 2; orn.position.set(0, 1.0, hl - 0.28); g.add(orn);
  // interior: dash, wheel, seats
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.3), interior); dash.position.set(0, 1.02, isPickup ? 0.78 : 0.72); g.add(dash);
  const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.08, 20), M('gauge', () => new THREE.MeshStandardMaterial({ color: 0xe9e1c8, emissive: 0x887755, emissiveIntensity: 0.3 })));
  gauge.position.set(0.4, 1.08, (isPickup ? 0.78 : 0.72) - 0.151); gauge.rotation.y = Math.PI; g.add(gauge);
  const steering = new THREE.Group();
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 8, 24), M('bakelite', () => new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.4 })));
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.02), chrome);
  steering.add(wheelRing, spoke);
  steering.position.set(0.4, 1.05, isPickup ? 0.55 : 0.48); steering.rotation.x = -0.45;
  const steerPivot = new THREE.Group(); steerPivot.add(steering); g.add(steerPivot);
  for (const z of isPickup ? [0.05] : [-0.1, -1.1]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15, 0.55), interior); seat.position.set(0, 0.72, z); g.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.12), interior); back.position.set(0, 0.98, z - 0.3); g.add(back); }
  // police details
  let beacon: THREE.MeshStandardMaterial | undefined;
  if (type === 'patrol') {
    const wm = M('policeWhite', () => { const m = new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.35, metalness: 0.2 }); patchWeather(m); return m; });
    for (const x of [-W / 2 - 0.035, W / 2 + 0.035]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 1.6), wm); d.position.set(x, 0.72, -0.35); g.add(d); }
    beacon = new THREE.MeshStandardMaterial({ color: 0x880000, emissive: 0xff1a1a, emissiveIntensity: 0, roughness: 0.3 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), beacon); b.position.set(0, 1.66, -0.3); g.add(b);
  }
  if (type === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.18), M('taxiSign', () => new THREE.MeshStandardMaterial({ color: 0xf0e3a0, emissive: 0x806a20, emissiveIntensity: 0.4 })));
    sign.position.set(0, 1.71, -0.35); g.add(sign);
  }
  // wheels
  const tire = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.24, 20); tire.rotateZ(Math.PI / 2);
  const ww = new THREE.RingGeometry(0.2, 0.3, 24);
  const hub = new THREE.CylinderGeometry(0.16, 0.16, 0.25, 16); hub.rotateZ(Math.PI / 2);
  const wheels: THREE.Object3D[] = [];
  for (const [x, z] of [[0.8, wz], [-0.8, wz], [0.8, -wz], [-0.8, -wz]]) {
    const w = new THREE.Group();
    const spin = new THREE.Group(); w.add(spin);
    const t = new THREE.Mesh(tire, rubber); t.castShadow = true; spin.add(t);
    const r = new THREE.Mesh(ww, white); r.position.x = x > 0 ? 0.121 : -0.121; r.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2; spin.add(r);
    const h = new THREE.Mesh(hub, chrome); spin.add(h);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.2), dark); mark.position.x = x > 0 ? 0.13 : -0.13; spin.add(mark);
    w.position.set(x, WHEEL_R, z);
    g.add(w); wheels.push(w);
  }
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== cab) { m.castShadow = quality >= 1; } });
  const basePositions = new Float32Array((body.geometry.getAttribute('position') as THREE.BufferAttribute).array);
  return { group: g, body, paint, wheels, steering: steerPivot, headMat, tailMat, beacon, hoodPoint: new THREE.Vector3(0, 1.0, hl - 0.7), basePositions };
}
