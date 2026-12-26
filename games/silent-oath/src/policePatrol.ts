import * as THREE from 'three';
import { plain } from './materials';
import type { Game } from './game';
import type { Blip } from './ui';
import { NPC, groundHeight } from './npc';
import { driveLoop } from './traffic';
import { lerpAngle } from './player';
import type { Vehicle } from './vehicle';

// Ambient 0-star Porto Vero Police Patrols:
//  - Squad cars cruising quietly around Little Calabria & boulevards (beacon off until heat rises!)
//  - Vintage 1950s Police Bicycle Patrols (diamond-frame steel cruiser, spoked spinning wheels,
//    chrome handlebars, front headlamp & seated uniformed officer pedaling the streets!)
//  - Beat cops patrolling sidewalks, Piazza Santa Lucella, Pier 9 & Civic Hall on foot.

interface BikePatrol {
  group: THREE.Group;
  wheelF: THREE.Mesh;
  wheelR: THREE.Mesh;
  officer: NPC;
  pos: THREE.Vector3;
  yaw: number;
  loop: THREE.Vector3[];
  idx: number;
  speed: number;
  pedalPhase: number;
}

export class PolicePatrols {
  cruisers: Vehicle[] = [];
  bikes: BikePatrol[] = [];
  beatCops: NPC[] = [];

  constructor(private g: Game) {
    this.spawnCruisers();
    this.spawnBikes();
    this.spawnBeatCops();
  }

  private spawnCruisers() {
    const loops = this.g.city.trafficLoops;
    for (let i = 0; i < 3; i++) {
      const loop = loops[(i * 2) % loops.length];
      const a = loop[i % loop.length];
      const b = loop[(i + 1) % loop.length];
      const dir = b.clone().sub(a).normalize();
      let pos: THREE.Vector3 | null = null;
      // Search full segment for a clear 12m gap outside Pier 9 bay; skip rather than overlapping another car
      const pb = this.g.city.pois.pierBase.pos;
      for (const t of [0.2, 0.35, 0.5, 0.65, 0.8, 0.9]) {
        const cand = a.clone().lerp(b, t);
        if (cand.distanceTo(pb) >= 22 && !this.g.vehicles.some((ev) => ev.pos.distanceToSquared(cand) < 13 * 13)) {
          pos = cand;
          break;
        }
      }
      if (!pos) continue;
      const v = this.g.spawnVehicle('patrol', pos, Math.atan2(dir.x, dir.z), 0x161c28, 1.0);
      v.police = true;
      v.sirenOn = false;
      v.driver = 'ai';
      v.traffic = { loop, idx: (i + 1) % loop.length };
      this.g.seatOccupant(v, 'Cop', 1, 'driver', true);
      this.cruisers.push(v);
    }
  }

  private buildBicycle(): { group: THREE.Group; wheelF: THREE.Mesh; wheelR: THREE.Mesh } {
    const group = new THREE.Group();
    const black = plain(0x16181c, 0.42, 0.72);
    const chrome = plain(0xdce2e8, 0.16, 0.94);
    const rubber = plain(0x151517, 0.9);
    const brass = plain(0xd4a64a, 0.25, 0.9);

    const wGeo = new THREE.TorusGeometry(0.35, 0.032, 8, 22);
    wGeo.rotateY(Math.PI / 2);
    const makeWheel = (z: number) => {
      const wm = new THREE.Mesh(wGeo, rubber);
      wm.position.set(0, 0.36, z);
      wm.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.012, 6, 18), chrome);
      rim.rotation.y = Math.PI / 2;
      wm.add(rim);
      for (let s = 0; s < 4; s++) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.62, 4), chrome);
        sp.rotation.x = (s / 4) * Math.PI;
        wm.add(sp);
      }
      return wm;
    };
    const wheelF = makeWheel(0.54);
    const wheelR = makeWheel(-0.54);

    // Classic diamond-frame steel tubes
    const tube = (a: [number, number, number], b: [number, number, number], r = 0.022) => {
      const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
      const d = vb.clone().sub(va);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), black);
      m.position.copy(va).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      m.castShadow = true;
      group.add(m);
    };
    tube([0, 0.36, -0.54], [0, 0.38, -0.05]);
    tube([0, 0.36, -0.54], [0, 0.88, -0.18]);
    tube([0, 0.38, -0.05], [0, 0.90, -0.18]);
    tube([0, 0.38, -0.05], [0, 0.84, 0.42]);
    tube([0, 0.88, -0.18], [0, 0.88, 0.40]);
    tube([0, 0.36, 0.54], [0, 0.96, 0.38]);
    // Leather saddle, swept chrome handlebars, brass bell & headlamp
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.26), plain(0x4a2c1c, 0.72));
    saddle.position.set(0, 0.94, -0.2);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 8), chrome);
    bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.02, 0.36);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10), chrome);
    lamp.rotation.x = Math.PI / 2; lamp.position.set(0, 0.86, 0.46);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), brass);
    bell.position.set(0.18, 1.06, 0.38);

    group.add(wheelF, wheelR, saddle, bar, lamp, bell);
    return { group, wheelF, wheelR };
  }

  private spawnBikes() {
    const bikeLoops: THREE.Vector3[][] = [
      [new THREE.Vector3(-46, 0, -24), new THREE.Vector3(24, 0, -24), new THREE.Vector3(24, 0, 34), new THREE.Vector3(-46, 0, 34)],
      [new THREE.Vector3(-190, 0, -140), new THREE.Vector3(-130, 0, -140), new THREE.Vector3(-130, 0, -162), new THREE.Vector3(-190, 0, -162)],
      [new THREE.Vector3(-90, 0, 114), new THREE.Vector3(140, 0, 114), new THREE.Vector3(140, 0, 121), new THREE.Vector3(-90, 0, 121)],
    ];
    for (let i = 0; i < bikeLoops.length; i++) {
      const loop = bikeLoops[i];
      const pos = loop[0].clone();
      const dir = loop[1].clone().sub(pos).normalize();
      const yaw = Math.atan2(dir.x, dir.z);
      const { group, wheelF, wheelR } = this.buildBicycle();
      group.position.copy(pos); group.rotation.y = yaw;
      this.g.scene.add(group);
      const officer = new NPC(this.g.scene, 'Cop', pos.clone(), { hat: false, tint: { Black: 0x1a263a } });
      officer.role = 'cop'; officer.name = 'Bike Patrol Officer'; officer.mode = 'idle';
      officer.model.play('Sit', 0);
      officer.model.root.position.set(0, 0.12, -0.14);
      group.add(officer.model.root);
      this.bikes.push({ group, wheelF, wheelR, officer, pos, yaw, loop, idx: 1, speed: 4.5, pedalPhase: i });
    }
  }

  private spawnBeatCops() {
    const routes: THREE.Vector3[][] = [
      [new THREE.Vector3(-18, 0.15, 10), new THREE.Vector3(8, 0.15, 10), new THREE.Vector3(8, 0.15, 28), new THREE.Vector3(-18, 0.15, 28)],
      [new THREE.Vector3(-60, 0.35, 130), new THREE.Vector3(-60, 0.35, 168)],
      [new THREE.Vector3(-101.5, 0.15, -36), new THREE.Vector3(-48.5, 0.15, -36), new THREE.Vector3(-48.5, 0.15, 31), new THREE.Vector3(-101.5, 0.15, 31)],
      [new THREE.Vector3(38.5, 0.15, -36), new THREE.Vector3(91.5, 0.15, -36)],
    ];
    for (const rt of routes) {
      const cop = new NPC(this.g.scene, 'Cop', rt[0].clone(), { hat: false, tint: { Black: 0x1c283c } });
      cop.role = 'cop'; cop.name = 'Beat Patrolman'; cop.walkSpeed = 1.35;
      cop.setPath(rt, 1 % rt.length, 1);
      cop.onShoot = (n, o, t, w) => this.g.npcShoot(n, o, t, w);
      this.beatCops.push(cop);
      this.g.story.push(cop);
    }
  }

  blips(labels: boolean): Blip[] {
    const out: Blip[] = [];
    for (const c of this.cruisers) if (c.driver === 'ai') out.push({ x: c.pos.x, z: c.pos.z, color: '#4d7bff', kind: 'dot', label: labels ? 'Patrol Car' : undefined });
    for (const b of this.bikes) if (b.officer.mode !== 'down') out.push({ x: b.pos.x, z: b.pos.z, color: '#7ca8ff', kind: 'dot', label: labels ? 'Bike Cop' : undefined });
    for (const c of this.beatCops) if (c.mode !== 'down') out.push({ x: c.pos.x, z: c.pos.z, color: '#5c84e8', kind: 'dot', label: labels ? 'Beat Cop' : undefined });
    return out;
  }

  update(dt: number) {
    const g = this.g;
    // Quietly patrol cruisers when heat == 0; engage sirens automatically if wanted!
    for (const v of this.cruisers) {
      if (v.driver === 'ai') {
        v.sirenOn = g.stars > 0 && v.pos.distanceTo(g.focus) < 85;
        if (v.pos.distanceToSquared(g.focus) < 220 * 220) {
          driveLoop(v, g.phys, dt, [], g.stars > 0 ? 1.25 : 0.85, false);
        }
      }
    }
    // Pedal police bicycles smoothly around Piazza, City Park & Harbor Promenade
    for (const bk of this.bikes) {
      if (bk.officer.mode === 'down') continue;
      const tgt = bk.loop[bk.idx];
      const to = tgt.clone().sub(bk.pos).setY(0);
      if (to.length() < 3.2) bk.idx = (bk.idx + 1) % bk.loop.length;
      const dir = to.normalize();
      bk.yaw = lerpAngle(bk.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt * 4.5));
      bk.speed = g.stars > 0 && bk.pos.distanceTo(g.focus) < 50 ? 6.8 : 4.2;
      bk.pos.addScaledVector(new THREE.Vector3(Math.sin(bk.yaw), 0, Math.cos(bk.yaw)), bk.speed * dt);
      bk.pos.y = groundHeight(bk.pos.x, bk.pos.z);
      bk.group.position.copy(bk.pos);
      bk.group.rotation.set(0, bk.yaw, Math.sin(bk.pedalPhase) * 0.035);
      bk.wheelF.rotation.x += bk.speed * dt * 2.85;
      bk.wheelR.rotation.x += bk.speed * dt * 2.85;
      bk.pedalPhase += dt * bk.speed * 1.4;
      bk.officer.pos.copy(bk.pos);
      bk.officer.model.update(dt);
    }
    // Keep beat cops alert when player commits heat nearby
    for (const cop of this.beatCops) {
      if (cop.mode === 'down') continue;
      if (g.stars >= 2 && cop.pos.distanceTo(g.focus) < 28) {
        if (cop.armed === 'none') cop.equip('revolver');
        cop.mode = 'fight';
      } else if (g.stars === 0 && cop.mode === 'fight') {
        cop.equip('none');
        cop.mode = 'walk';
      }
    }
  }
}
