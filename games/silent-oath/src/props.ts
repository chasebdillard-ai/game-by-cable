import * as THREE from 'three';
import { RAPIER, groups, G_STATIC, G_PROP, G_PLAYER, type Physics } from './physics';
import type { Vehicle } from './vehicle';
import type { Particles } from './particles';
import type { Audio } from './audio';

// Breakable / knockable street props (GTA-style):
// Intact props only block pedestrians (G_PROP vs G_PLAYER) — never cars — so driving into a
// lamp post, fire hydrant, trash can, parking meter, mailbox, bench or crate shears it cleanly
// off its base with sparks / water geysers / tumbling physics instead of stopping the car like a wall.

export type PropKind = 'lamp' | 'hydrant' | 'trash' | 'crate' | 'meter' | 'mailbox' | 'bench' | 'sign';

export interface PropSpec {
  kind: PropKind;
  pos: THREE.Vector3;
  yaw: number;
  /** Index into CityData.lamps / lampAlive when kind === 'lamp'. */
  lampIdx?: number;
}

interface IntactProp {
  spec: PropSpec;
  mesh: THREE.Object3D;
  collider: RAPIER.Collider;
  body: RAPIER.RigidBody;
  radius: number;
  height: number;
  breakSpeed: number;
  /** Velocity fraction retained by a 1500 kg car on impact (0.85..0.98). */
  carKeep: number;
  broken: boolean;
}

interface DynamicProp {
  kind: PropKind;
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  age: number;
  maxAge: number;
}

interface Geyser {
  pos: THREE.Vector3;
  life: number;
  acc: number;
}

const MAX_DYNAMIC = 56;

const sharedMats: Record<string, THREE.Material> = {};
function mat(key: string, make: () => THREE.Material): THREE.Material {
  return (sharedMats[key] ||= make());
}

function makePropMesh(kind: PropKind, castShadow: boolean, lampGlassMat?: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const iron = mat('iron', () => new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.45, metalness: 0.8 }));
  const castIron = mat('castIron', () => new THREE.MeshStandardMaterial({ color: 0x222628, roughness: 0.55, metalness: 0.72 }));
  const hydrantRed = mat('hydrantRed', () => new THREE.MeshStandardMaterial({ color: 0xab241c, roughness: 0.38, metalness: 0.35 }));
  const hydrantCap = mat('hydrantCap', () => new THREE.MeshStandardMaterial({ color: 0xd4c89a, roughness: 0.35, metalness: 0.6 }));
  const galv = mat('galv', () => new THREE.MeshStandardMaterial({ color: 0x767a78, roughness: 0.42, metalness: 0.82, side: THREE.DoubleSide }));
  const crateWood = mat('crateWood', () => new THREE.MeshStandardMaterial({ color: 0x9b7e58, roughness: 0.88, metalness: 0.02 }));
  const crateTrim = mat('crateTrim', () => new THREE.MeshStandardMaterial({ color: 0x6e563a, roughness: 0.9, metalness: 0.02 }));
  const mailboxBlue = mat('mailboxBlue', () => new THREE.MeshStandardMaterial({ color: 0x243b5a, roughness: 0.45, metalness: 0.55 }));
  const meterMetal = mat('meterMetal', () => new THREE.MeshStandardMaterial({ color: 0x888d92, roughness: 0.35, metalness: 0.85 }));
  const benchWood = mat('benchWood', () => new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.8, metalness: 0.05 }));
  const signFace = mat('signFace', () => new THREE.MeshStandardMaterial({ color: 0xdfd8c4, roughness: 0.5, metalness: 0.1 }));

  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };

  switch (kind) {
    case 'lamp': {
      // Fluted 1950s Porto Vero cast-iron street lamp with ornamental base, gooseneck scroll arm & lantern
      add(new THREE.CylinderGeometry(0.14, 0.21, 0.55, 10), castIron, 0, 0.275, 0);
      add(new THREE.CylinderGeometry(0.11, 0.14, 0.3, 10), castIron, 0, 0.7, 0);
      add(new THREE.CylinderGeometry(0.06, 0.10, 3.6, 10), castIron, 0, 2.55, 0);
      // decorative collar + curved bracket arm toward +z
      add(new THREE.TorusGeometry(0.12, 0.025, 6, 12), castIron, 0, 4.28, 0, Math.PI / 2, 0, 0);
      add(new THREE.BoxGeometry(0.055, 0.055, 0.92), iron, 0, 4.32, 0.44);
      add(new THREE.BoxGeometry(0.04, 0.04, 0.55), iron, 0, 4.08, 0.24, -0.58, 0, 0);
      // hood + glowing lantern glass
      add(new THREE.ConeGeometry(0.24, 0.16, 10), iron, 0, 4.26, 0.86);
      const glass = add(new THREE.CylinderGeometry(0.12, 0.19, 0.32, 10), lampGlassMat || mat('lampOff', () => new THREE.MeshStandardMaterial({ color: 0xd8ccb4, roughness: 0.3 })), 0, 4.04, 0.86);
      glass.name = 'lampGlass';
      glass.castShadow = false;
      break;
    }
    case 'hydrant': {
      // Classic 1950s cast-iron fire hydrant with side hose nozzles, top bonnet & nut
      add(new THREE.CylinderGeometry(0.15, 0.19, 0.14, 10), hydrantRed, 0, 0.07, 0);
      add(new THREE.CylinderGeometry(0.13, 0.15, 0.56, 10), hydrantRed, 0, 0.42, 0);
      add(new THREE.CylinderGeometry(0.15, 0.14, 0.07, 10), hydrantRed, 0, 0.71, 0);
      add(new THREE.SphereGeometry(0.135, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hydrantRed, 0, 0.74, 0);
      add(new THREE.CylinderGeometry(0.04, 0.045, 0.08, 6), hydrantCap, 0, 0.89, 0);
      // side nozzles
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.38, 8), hydrantCap, 0, 0.52, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 8), hydrantCap, 0, 0.52, 0.13, Math.PI / 2, 0, 0);
      break;
    }
    case 'trash': {
      // Corrugated galvanized metal trash can with rim + lid
      add(new THREE.CylinderGeometry(0.29, 0.24, 0.86, 12), galv, 0, 0.43, 0);
      add(new THREE.TorusGeometry(0.29, 0.018, 6, 14), iron, 0, 0.85, 0, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.31, 0.31, 0.06, 12), galv, 0, 0.89, 0);
      add(new THREE.BoxGeometry(0.14, 0.03, 0.03), iron, 0, 0.94, 0);
      break;
    }
    case 'crate': {
      // Dockside wooden shipping crate with framed braces
      add(new THREE.BoxGeometry(1.12, 1.12, 1.12), crateWood, 0, 0.56, 0);
      for (const s of [-0.55, 0.55]) {
        add(new THREE.BoxGeometry(1.18, 0.1, 0.06), crateTrim, 0, 0.08, s);
        add(new THREE.BoxGeometry(1.18, 0.1, 0.06), crateTrim, 0, 1.04, s);
        add(new THREE.BoxGeometry(0.06, 0.1, 1.18), crateTrim, s, 0.08, 0);
        add(new THREE.BoxGeometry(0.06, 0.1, 1.18), crateTrim, s, 1.04, 0);
      }
      break;
    }
    case 'meter': {
      // 1950s lollipop parking meter
      add(new THREE.CylinderGeometry(0.032, 0.038, 1.15, 8), meterMetal, 0, 0.575, 0);
      add(new THREE.BoxGeometry(0.14, 0.24, 0.11), meterMetal, 0, 1.24, 0);
      add(new THREE.BoxGeometry(0.1, 0.1, 0.12), mat('meterGlass', () => new THREE.MeshStandardMaterial({ color: 0xc2d2c8, roughness: 0.15 })), 0, 1.27, 0);
      break;
    }
    case 'mailbox': {
      // Classic dark-blue arched street postbox on 4 legs
      for (const [lx, lz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) {
        add(new THREE.BoxGeometry(0.05, 0.34, 0.05), mailboxBlue, lx, 0.17, lz);
      }
      add(new THREE.BoxGeometry(0.48, 0.72, 0.44), mailboxBlue, 0, 0.68, 0);
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.48, 10, 1, false, 0, Math.PI), mailboxBlue, 0, 1.04, 0, 0, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.32, 0.06, 0.08), iron, 0, 0.9, 0.23);
      break;
    }
    case 'bench': {
      // Wooden park/piazza bench with cast-iron legs
      for (const lx of [-0.72, 0.72]) {
        add(new THREE.BoxGeometry(0.08, 0.45, 0.48), iron, lx, 0.225, 0);
        add(new THREE.BoxGeometry(0.06, 0.5, 0.06), iron, lx, 0.66, -0.22, -0.16, 0, 0);
      }
      add(new THREE.BoxGeometry(1.75, 0.055, 0.44), benchWood, 0, 0.45, 0.02);
      add(new THREE.BoxGeometry(1.75, 0.26, 0.05), benchWood, 0, 0.74, -0.24, -0.16, 0, 0);
      break;
    }
    case 'sign': {
      // Metal street corner sign post
      add(new THREE.CylinderGeometry(0.032, 0.04, 2.75, 8), meterMetal, 0, 1.375, 0);
      add(new THREE.BoxGeometry(0.62, 0.18, 0.03), signFace, 0, 2.62, 0);
      add(new THREE.BoxGeometry(0.03, 0.18, 0.62), signFace, 0, 2.44, 0);
      break;
    }
  }
  return g;
}

const PROP_META: Record<PropKind, { radius: number; height: number; breakSpeed: number; carKeep: number; mass: number; halfExtents: [number, number, number] }> = {
  lamp:    { radius: 0.26, height: 4.4, breakSpeed: 2.2, carKeep: 0.87, mass: 95,  halfExtents: [0.16, 2.1, 0.16] },
  hydrant: { radius: 0.24, height: 0.9, breakSpeed: 1.8, carKeep: 0.91, mass: 48,  halfExtents: [0.18, 0.42, 0.18] },
  trash:   { radius: 0.34, height: 0.95, breakSpeed: 0.7, carKeep: 0.97, mass: 16, halfExtents: [0.28, 0.44, 0.28] },
  crate:   { radius: 0.65, height: 1.15, breakSpeed: 1.0, carKeep: 0.93, mass: 38, halfExtents: [0.55, 0.55, 0.55] },
  meter:   { radius: 0.18, height: 1.35, breakSpeed: 1.3, carKeep: 0.95, mass: 24, halfExtents: [0.1, 0.65, 0.1] },
  mailbox: { radius: 0.32, height: 1.25, breakSpeed: 1.8, carKeep: 0.91, mass: 52, halfExtents: [0.25, 0.6, 0.24] },
  bench:   { radius: 0.75, height: 0.9, breakSpeed: 1.5, carKeep: 0.92, mass: 45,  halfExtents: [0.85, 0.42, 0.28] },
  sign:    { radius: 0.18, height: 2.8, breakSpeed: 1.4, carKeep: 0.95, mass: 22,  halfExtents: [0.1, 1.35, 0.1] },
};

export class BreakableProps {
  group = new THREE.Group();
  intact: IntactProp[] = [];
  dynamic: DynamicProp[] = [];
  geysers: Geyser[] = [];
  /** Lamp alive flags matching CityData.lamps indices. */
  lampAlive: boolean[] = [];
  private stubGeo = new THREE.CylinderGeometry(0.13, 0.19, 0.18, 8);
  private stubMat = new THREE.MeshStandardMaterial({ color: 0x35373a, roughness: 0.55, metalness: 0.85 });

  constructor(
    private scene: THREE.Scene,
    private phys: Physics,
    specs: PropSpec[],
    lampCount: number,
    quality: number,
    lampGlassMat: THREE.MeshStandardMaterial,
  ) {
    this.group.name = 'breakableProps';
    this.lampAlive = new Array(lampCount).fill(true);
    const cast = quality >= 1;
    for (const spec of specs) {
      const meta = PROP_META[spec.kind];
      const mesh = makePropMesh(spec.kind, cast, lampGlassMat);
      mesh.position.copy(spec.pos);
      mesh.rotation.y = spec.yaw;
      this.group.add(mesh);

      // Fixed collider in G_PROP that blocks pedestrians/NPCs ONLY — vehicles handle shear smoothly!
      const bd = RAPIER.RigidBodyDesc.fixed().setTranslation(spec.pos.x, spec.pos.y + meta.height * 0.5, spec.pos.z);
      if (spec.yaw) bd.setRotation({ x: 0, y: Math.sin(spec.yaw / 2), z: 0, w: Math.cos(spec.yaw / 2) });
      const body = phys.world.createRigidBody(bd);
      const colDesc = spec.kind === 'bench' || spec.kind === 'crate'
        ? RAPIER.ColliderDesc.cuboid(meta.halfExtents[0], meta.halfExtents[1], meta.halfExtents[2])
        : RAPIER.ColliderDesc.cylinder(meta.height * 0.5, meta.radius);
      const collider = phys.world.createCollider(colDesc.setCollisionGroups(groups(G_PROP, G_PLAYER)), body);

      this.intact.push({
        spec,
        mesh,
        collider,
        body,
        radius: meta.radius,
        height: meta.height,
        breakSpeed: meta.breakSpeed,
        carKeep: meta.carKeep,
        broken: false,
      });
    }
    scene.add(this.group);
  }

  /** Trigger breakage on any prop within radius of an explosion. */
  blast(origin: THREE.Vector3, radius: number, particles: { fire: Particles; smoke: Particles; dust: Particles }, audio: Audio) {
    for (const p of this.intact) {
      if (p.broken) continue;
      const d = p.spec.pos.distanceTo(origin);
      if (d < radius) {
        const dir = p.spec.pos.clone().sub(origin).setY(0.35).normalize();
        const speed = (1 - d / radius) * 18 + 6;
        this.breakProp(p, dir.multiplyScalar(speed), particles, audio);
      }
    }
  }

  /** Test all moving vehicles against intact props and update tumbling physics + hydrant geysers. */
  update(
    dt: number,
    vehicles: Vehicle[],
    particles: { fire: Particles; smoke: Particles; dust: Particles },
    audio: Audio,
    onPlayerImpact?: (shake: number) => void,
    playerCar?: Vehicle | null,
  ) {
    // 1. Check moving vehicles against intact props using vehicle local OBB
    const invQ = new THREE.Quaternion();
    const local = new THREE.Vector3();
    for (const v of vehicles) {
      if (v.exploded) continue;
      const lv = v.body.linvel();
      const spd = Math.hypot(lv.x, lv.z);
      if (spd < 0.75) continue;
      const hw = v.spec.width * 0.5 + 0.12;
      const hl = v.spec.length * 0.5 + 0.14;
      const maxR = Math.hypot(hw, hl) + 1.0;
      const maxR2 = maxR * maxR;
      invQ.copy(v.quat).invert();
      for (const p of this.intact) {
        if (p.broken) continue;
        const dx = p.spec.pos.x - v.pos.x;
        const dz = p.spec.pos.z - v.pos.z;
        if (dx * dx + dz * dz > maxR2) continue;
        local.set(dx, 0, dz).applyQuaternion(invQ);
        if (Math.abs(local.x) < hw + p.radius * 0.85 && Math.abs(local.z) < hl + p.radius * 0.85) {
          if (spd >= p.breakSpeed) {
            const velVec = new THREE.Vector3(lv.x, 0, lv.z);
            this.breakProp(p, velVec, particles, audio);
            // Smooth GTA-style momentum loss: keep most velocity, add slight chassis feedback
            const massScale = Math.min(1, 1450 / Math.max(800, v.spec.mass));
            const keep = 1 - (1 - p.carKeep) * massScale;
            v.body.setLinvel({ x: lv.x * keep, y: lv.y, z: lv.z * keep }, true);
            const dmg = p.spec.kind === 'lamp' || p.spec.kind === 'hydrant' || p.spec.kind === 'mailbox' ? Math.min(4.5, spd * 0.18) : Math.min(1.5, spd * 0.06);
            v.applyDamage(dmg);
            if (v === playerCar) {
              onPlayerImpact?.(p.spec.kind === 'lamp' ? 0.32 : p.spec.kind === 'hydrant' ? 0.28 : 0.14);
            }
          } else {
            // Very slow brush: gently push car back slightly instead of snagging
            const away = new THREE.Vector3(-dx, 0, -dz).normalize();
            v.body.applyImpulse({ x: away.x * 220, y: 0, z: away.z * 220 }, true);
          }
        }
      }
    }

    // 2. Sync dynamic tumbling props from Rapier bodies
    for (let i = this.dynamic.length - 1; i >= 0; i--) {
      const d = this.dynamic[i];
      d.age += dt;
      const t = d.body.translation();
      const r = d.body.rotation();
      d.mesh.position.set(t.x, t.y, t.z);
      d.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      if (d.age > d.maxAge || t.y < -20) {
        this.group.remove(d.mesh);
        this.phys.world.removeRigidBody(d.body);
        this.dynamic.splice(i, 1);
      }
    }

    // 3. Active fire hydrant water geysers!
    for (let i = this.geysers.length - 1; i >= 0; i--) {
      const g = this.geysers[i];
      g.life -= dt;
      if (g.life <= 0) { this.geysers.splice(i, 1); continue; }
      const power = Math.min(1, g.life / 3);
      g.acc += dt * 42 * power;
      while (g.acc >= 1) {
        g.acc -= 1;
        const spread = 0.65;
        const vx = (Math.random() - 0.5) * spread;
        const vz = (Math.random() - 0.5) * spread;
        const vy = (5.8 + Math.random() * 2.6) * power;
        particles.dust.emit(
          g.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.14, 0.18, (Math.random() - 0.5) * 0.14)),
          new THREE.Vector3(vx, vy, vz),
          1.1 + Math.random() * 0.35,
          0.26 + Math.random() * 0.22,
          0.9,
          0xdbeeff,
          0.65 * power,
        );
      }
    }
  }

  private breakProp(
    p: IntactProp,
    impactVel: THREE.Vector3,
    particles: { fire: Particles; smoke: Particles; dust: Particles },
    audio: Audio,
  ) {
    p.broken = true;
    const meta = PROP_META[p.spec.kind];
    // Remove intact static collider
    this.phys.world.removeRigidBody(p.body);

    // Leave a sheared metallic stub at the base for mounted poles/hydrants/meters
    if (p.spec.kind === 'lamp' || p.spec.kind === 'hydrant' || p.spec.kind === 'meter' || p.spec.kind === 'sign') {
      const stub = new THREE.Mesh(this.stubGeo, this.stubMat);
      stub.position.set(p.spec.pos.x, p.spec.pos.y + 0.08, p.spec.pos.z);
      stub.scale.setScalar(p.spec.kind === 'meter' || p.spec.kind === 'sign' ? 0.5 : 1.0);
      this.group.add(stub);
    }

    // Extinguish broken lamp light & dim its lantern mesh
    if (p.spec.kind === 'lamp') {
      if (p.spec.lampIdx !== undefined) this.lampAlive[p.spec.lampIdx] = false;
      const glass = p.mesh.getObjectByName('lampGlass') as THREE.Mesh | undefined;
      if (glass) glass.material = mat('lampBroken', () => new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 }));
      // Burst of hot electrical sparks from base & lantern head
      const base = p.spec.pos.clone().add(new THREE.Vector3(0, 0.35, 0));
      for (let i = 0; i < 22; i++) {
        particles.fire.emit(
          base,
          new THREE.Vector3((Math.random() - 0.5) * 7, 1.5 + Math.random() * 5, (Math.random() - 0.5) * 7),
          0.35 + Math.random() * 0.35,
          0.14,
          -0.25,
          Math.random() < 0.5 ? 0xffd27a : 0xff7a20,
          1.0,
        );
      }
      audio.crash(0.45);
    } else if (p.spec.kind === 'hydrant') {
      // Pressurized geyser!
      this.geysers.push({ pos: p.spec.pos.clone(), life: 18, acc: 0 });
      for (let i = 0; i < 18; i++) {
        particles.dust.emit(
          p.spec.pos.clone().add(new THREE.Vector3(0, 0.3, 0)),
          new THREE.Vector3((Math.random() - 0.5) * 4, 4 + Math.random() * 4, (Math.random() - 0.5) * 4),
          0.9,
          0.35,
          1.1,
          0xe2f3ff,
          0.8,
        );
      }
      audio.crash(0.42);
    } else if (p.spec.kind === 'crate') {
      // Wood splinters + puff
      for (let i = 0; i < 14; i++) {
        particles.dust.emit(
          p.spec.pos.clone().add(new THREE.Vector3(0, 0.6, 0)),
          impactVel.clone().multiplyScalar(0.35).add(new THREE.Vector3((Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 4)),
          0.7 + Math.random() * 0.4,
          0.22,
          0.35,
          0x9c7b52,
          0.85,
        );
      }
      audio.crash(0.3);
    } else {
      // Trash can, meter, mailbox, bench, sign: metallic debris burst
      for (let i = 0; i < 10; i++) {
        particles.dust.emit(
          p.spec.pos.clone().add(new THREE.Vector3(0, 0.5, 0)),
          impactVel.clone().multiplyScalar(0.3).add(new THREE.Vector3((Math.random() - 0.5) * 3.5, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 3.5)),
          0.6,
          0.18,
          0.3,
          p.spec.kind === 'trash' ? 0xd8d2c4 : 0xaaaaaa,
          0.7,
        );
      }
      audio.crash(0.24);
    }

    // Cap active dynamic props so performance stays locked at 60 fps
    while (this.dynamic.length >= MAX_DYNAMIC) {
      const oldest = this.dynamic.shift()!;
      this.group.remove(oldest.mesh);
      this.phys.world.removeRigidBody(oldest.body);
    }

    // Re-centre mesh around its midpoint so Rapier dynamic rotation looks physically grounded
    const cy = meta.height * 0.5;
    const pivot = new THREE.Group();
    this.group.remove(p.mesh);
    p.mesh.position.set(0, -cy, 0);
    p.mesh.rotation.set(0, 0, 0);
    pivot.add(p.mesh);
    const startPos = new THREE.Vector3(p.spec.pos.x, p.spec.pos.y + cy + 0.08, p.spec.pos.z);
    const startQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.spec.yaw);
    pivot.position.copy(startPos);
    pivot.quaternion.copy(startQ);
    this.group.add(pivot);

    // Spawn dynamic tumbling RigidBody colliding with world + other props (never snagging cars!)
    const db = this.phys.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(startPos.x, startPos.y, startPos.z)
        .setRotation({ x: startQ.x, y: startQ.y, z: startQ.z, w: startQ.w })
        .setLinearDamping(0.35)
        .setAngularDamping(0.45)
        .setCanSleep(true),
    );
    const [hx, hy, hz] = meta.halfExtents;
    this.phys.world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setMass(meta.mass)
        .setFriction(0.65)
        .setRestitution(0.28)
        .setCollisionGroups(groups(G_PROP, G_STATIC | G_PROP)),
      db,
    );

    const speed = impactVel.length();
    const fwd = speed > 0.1 ? impactVel.clone().normalize() : new THREE.Vector3(1, 0, 0);
    const launchSpeed = Math.min(26, speed * 1.15 + 3.2);
    db.setLinvel(
      {
        x: fwd.x * launchSpeed + (Math.random() - 0.5) * 2.0,
        y: Math.min(8.5, 2.2 + speed * 0.24),
        z: fwd.z * launchSpeed + (Math.random() - 0.5) * 2.0,
      },
      true,
    );
    // Tumble forward in the direction of impact (cross product of up x fwd)
    const spinAxis = new THREE.Vector3(0, 1, 0).cross(fwd).normalize();
    const spin = Math.min(12, 3.5 + speed * 0.45);
    db.setAngvel(
      {
        x: spinAxis.x * spin + (Math.random() - 0.5) * 2.5,
        y: (Math.random() - 0.5) * 4,
        z: spinAxis.z * spin + (Math.random() - 0.5) * 2.5,
      },
      true,
    );

    this.dynamic.push({ kind: p.spec.kind, mesh: pivot, body: db, age: 0, maxAge: 45 });
  }
}
