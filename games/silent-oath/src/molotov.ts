import * as THREE from 'three/webgpu';
import type { Game } from './game';
import { groundHeight } from './npc';

// Throwable Molotov Cocktail physics projectiles + persistent burning street fire pools.
// Ignites vehicles, panics/burns nearby pedestrians, leaves charred asphalt scorch decals!

interface BottleProj {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  t: number;
}

interface FirePool {
  pos: THREE.Vector3;
  radius: number;
  life: number;
  tickAcc: number;
  decal: THREE.Mesh;
}

export class MolotovSystem {
  private bottles: BottleProj[] = [];
  private pools: FirePool[] = [];
  private scorchGeo = new THREE.CircleGeometry(1.0, 14);
  private scorchMat = new THREE.MeshBasicMaterial({ color: 0x16110e, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });

  constructor(private g: Game) {
    this.scorchGeo.rotateX(-Math.PI / 2);
  }

  throwFrom(origin: THREE.Vector3, dir: THREE.Vector3) {
    const g = this.g;
    const grp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, 0.24, 8),
      new THREE.MeshBasicMaterial({ color: 0x9a4814 }),
    );
    const flm = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff8a24 }),
    );
    flm.position.y = 0.16;
    grp.add(body, flm);
    grp.position.copy(origin);
    g.scene.add(grp);

    const vel = dir.clone().normalize().multiplyScalar(17.5);
    vel.y += 5.2;
    this.bottles.push({ mesh: grp, pos: origin.clone(), vel, t: 0 });
    g.audio.punch(false);
  }

  igniteAt(pos: THREE.Vector3, radius = 3.2, life = 11) {
    const g = this.g;
    const gy = groundHeight(pos.x, pos.z);
    const pt = new THREE.Vector3(pos.x, gy, pos.z);
    g.audio.explosion();
    g.cam.addShake(0.32);

    // Scorched asphalt decal
    const decal = new THREE.Mesh(this.scorchGeo, this.scorchMat);
    decal.position.set(pt.x, gy + 0.02, pt.z);
    decal.scale.setScalar(radius * 0.92);
    g.scene.add(decal);

    // Initial glass shatter & flaming spray
    for (let i = 0; i < 26; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 4.2;
      g.fire.emit(pt.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(Math.cos(ang) * spd, 2.2 + Math.random() * 3.2, Math.sin(ang) * spd), 0.75, 0.85, 0.8, 0xff7a18, 0.96);
    }
    for (let i = 0; i < 12; i++) {
      g.smoke.emit(pt.clone().add(new THREE.Vector3(0, 0.4, 0)), new THREE.Vector3((Math.random() - 0.5) * 1.5, 2.2, (Math.random() - 0.5) * 1.5), 2.2, 0.7, 1.4, 0x1a1816, 0.72);
    }

    this.pools.push({ pos: pt, radius, life, tickAcc: 0, decal });
    g.law.crime('Arson', 2, pt, true);
    g.barks?.onPanic();
    for (const p of g.peds) {
      if (p.pos.distanceTo(pt) < 30) p.flee(pt, 10);
    }
    // Bonus realism: shattering a Molotov near Halo Gasoline pumps triggers a station blast!
    const P = g.city.pois;
    if (P.pumpA && (P.pumpA.pos.distanceTo(pt) < 4.5 || P.pumpB.pos.distanceTo(pt) < 4.5)) {
      setTimeout(() => g.explosion(P.pumpA.pos.clone().add(new THREE.Vector3(0, 0.5, 2.5))), 280);
    }
  }

  update(dt: number) {
    const g = this.g;
    // Update flying bottles
    for (let i = this.bottles.length - 1; i >= 0; i--) {
      const b = this.bottles[i];
      b.t += dt;
      b.vel.y -= 16 * dt;
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.x += dt * 11;
      b.mesh.rotation.z += dt * 6;
      g.fire.emit(b.pos, new THREE.Vector3(0, 0.4, 0), 0.22, 0.14, 0.15, 0xffaa30, 0.85);

      const hitGround = b.pos.y <= groundHeight(b.pos.x, b.pos.z) + 0.12;
      const hitCar = g.vehicles.some((v) => v.pos.distanceTo(b.pos) < 2.1);
      const hitBld = g.city.buildingRects.some((r) => b.pos.x > r.x0 && b.pos.x < r.x1 && b.pos.z > r.z0 && b.pos.z < r.z1 && b.pos.y < 14);
      if (hitGround || hitCar || hitBld || b.t > 4.0) {
        g.scene.remove(b.mesh);
        this.bottles.splice(i, 1);
        this.igniteAt(b.pos);
      }
    }

    // Update burning street fire pools
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const fp = this.pools[i];
      fp.life -= dt;
      fp.tickAcc += dt;
      if (Math.random() < dt * 42) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * fp.radius * 0.82;
        const sp = fp.pos.clone().add(new THREE.Vector3(Math.cos(ang) * r, 0.05, Math.sin(ang) * r));
        const hot = Math.random() < 0.45;
        g.fire.emit(sp, new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.9 + Math.random() * 1.15, (Math.random() - 0.5) * 0.45), 0.36, hot ? 0.24 : 0.34, 0.28, hot ? 0xffd264 : 0xff5a12, 0.92);
        if (Math.random() < 0.22) g.smoke.emit(sp.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(0, 1.8, 0), 1.4, 0.36, 0.85, 0x1a1816, 0.42);
      }
      if (fp.tickAcc >= 0.4) {
        fp.tickAcc = 0;
        for (const p of [...g.peds, ...g.story]) {
          if (p.mode === 'down') continue;
          if (p.pos.distanceTo(fp.pos) < fp.radius + 0.5) {
            p.hit(24, fp.pos);
            if ((p.mode as string) === 'down') g.missions.onNpcDown(p);
          }
        }
        for (const v of g.vehicles) {
          if (v.pos.distanceTo(fp.pos) < fp.radius + 1.8 && !v.exploded) {
            v.applyDamage(18);
          }
        }
      }
      if (fp.life <= 0) {
        g.scene.remove(fp.decal);
        this.pools.splice(i, 1);
      }
    }
  }
}
