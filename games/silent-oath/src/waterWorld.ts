import * as THREE from 'three/webgpu';
import { plain } from './materials';
import type { Game } from './game';
import type { Blip } from './ui';
import { WATER_Y, ISLAND_CENTER } from './worldExpand';

// Ocean Swimming & Drivable 1950s Harbor Boats:
//  - Walk/jump off Pier 9, Pier 10, Pier 11 Marina, the boat slipway, quay stairs, or Sandy Cove Beach
//    to swim smoothly across Porto Vero's harbor bay with ripples, splashes & Harbor Island landings.
//  - 5 moored drivable boats: mahogany runabout speedboats, classic cabin cruisers & a fishing trawler!
//    Press F to board & pilot (W/S/A/D, H foghorn), F again to disembark or dive into the waves.

export type BoatKind = 'runabout' | 'cruiser' | 'trawler';

export interface Boat {
  group: THREE.Group;
  kind: BoatKind;
  name: string;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  roll: number;
  pitch: number;
  maxSpeed: number;
  turnRate: number;
  wakeT: number;
}

export class WaterWorld {
  boats: Boat[] = [];
  piloting: Boat | null = null;
  swimming = false;
  private swimBob = 0;
  private rippleT = 0;
  private ripplePool: { m: THREE.Mesh; t: number; mat: THREE.MeshBasicMaterial }[] = [];
  private rippleGeo = new THREE.RingGeometry(0.45, 0.56, 20);

  constructor(private g: Game) {
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.spawnBoats();
  }

  private buildBoatMesh(kind: BoatKind): THREE.Group {
    const grp = new THREE.Group();
    const mahog = plain(0x6e321a, 0.25, 0.12);
    const cream = plain(0xebe3cf, 0.42, 0.08);
    const hullWhite = plain(0xf2eee6, 0.36, 0.10);
    const navy = plain(0x1f3550, 0.42, 0.14);
    const trawlerGreen = plain(0x2a4e3e, 0.65, 0.18);
    const rust = plain(0x7c3422, 0.78, 0.15);
    const chrome = plain(0xe4e8ec, 0.16, 0.94);
    const glass = new THREE.MeshStandardMaterial({ color: 0x3b5b66, roughness: 0.06, transparent: true, opacity: 0.52 });

    if (kind === 'runabout') {
      // Sleek 1954 mahogany Riva-style wooden runabout speedboat
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 5.4), mahog); hull.position.y = 0.22; hull.castShadow = true;
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.18, 2.2, 4), mahog); bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1.28, 1.0, 0.42); bow.position.set(0, 0.32, 3.6);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 5.4), cream); stripe.position.y = 0.48;
      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.32, 2.2), plain(0x181412, 0.8)); cockpit.position.set(0, 0.48, -0.4);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.42, 0.65), cream); seat.position.set(0, 0.58, -1.1);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.42, 0.08), glass); wind.position.set(0, 0.86, 0.72); wind.rotation.x = -0.5;
      const motor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.42), chrome); motor.position.set(0, 0.46, -2.75);
      grp.add(hull, bow, stripe, cockpit, seat, wind, motor);
    } else if (kind === 'cruiser') {
      // Classic 1950s cabin cruiser
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.05, 8.2), hullWhite); hull.position.y = 0.32; hull.castShadow = true;
      const waterline = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.25, 8.24), navy); waterline.position.y = -0.05;
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.8, 4), hullWhite); bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1.28, 1.0, 0.46); bow.position.set(0, 0.42, 5.4);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.35, 3.6), hullWhite); cabin.position.set(0, 1.4, 0.6); cabin.castShadow = true;
      const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 3.9), navy); cabRoof.position.set(0, 2.12, 0.6);
      const cWin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 2.8), glass); cWin.position.set(0, 1.65, 0.65);
      grp.add(hull, waterline, bow, cabin, cabRoof, cWin);
    } else {
      // Harbor fishing trawler
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.35, 10.6), trawlerGreen); hull.position.y = 0.38; hull.castShadow = true;
      const rustLine = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.35, 10.65), rust); rustLine.position.y = -0.05;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.15, 10.2), plain(0x6e553c, 0.88)); deck.position.y = 1.08;
      const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.1, 2.4), cream); wheelhouse.position.set(0, 2.1, 1.6); wheelhouse.castShadow = true;
      const whWin = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.6, 1.8), glass); whWin.position.set(0, 2.6, 1.65);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.4, 8), rust); mast.position.set(0, 3.8, -1.6);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.9), plain(0xb28a48, 0.8)); crate.position.set(0.8, 1.5, -2.5);
      grp.add(hull, rustLine, deck, wheelhouse, whWin, mast, crate);
    }
    return grp;
  }

  private spawnBoats() {
    const specs: { kind: BoatKind; name: string; pos: [number, number]; yaw: number }[] = [
      { kind: 'runabout', name: 'Bellini Runabout', pos: [-70, 152], yaw: Math.PI },
      { kind: 'cruiser', name: 'Santa Lucella Cruiser', pos: [176, 156], yaw: Math.PI },
      { kind: 'runabout', name: 'Harbor Speedster', pos: [232, 149], yaw: Math.PI * 0.5 },
      { kind: 'trawler', name: 'Trawler Stella Maris', pos: [232, 172], yaw: Math.PI * 0.5 },
      { kind: 'cruiser', name: 'Island Ferry', pos: [60, 286], yaw: 0 },
    ];
    for (const s of specs) {
      const grp = this.buildBoatMesh(s.kind);
      const pos = new THREE.Vector3(s.pos[0], WATER_Y, s.pos[1]);
      grp.position.copy(pos); grp.rotation.y = s.yaw;
      this.g.scene.add(grp);
      this.boats.push({
        group: grp, kind: s.kind, name: s.name, pos, yaw: s.yaw,
        speed: 0, roll: 0, pitch: 0,
        maxSpeed: s.kind === 'runabout' ? 28 : s.kind === 'cruiser' ? 19 : 13,
        turnRate: s.kind === 'runabout' ? 1.55 : s.kind === 'cruiser' ? 1.05 : 0.72,
        wakeT: 0,
      });
    }
  }

  private isOverLand(x: number, z: number): boolean {
    if (z <= 125.2) return true;
    // Piers 9, 10, 11
    if (x >= -66.5 && x <= -53.5 && z <= 178.5) return true;
    if (x >= 159.5 && x <= 172.5 && z <= 195.5) return true;
    if (x >= 214.5 && x <= 237.5 && z <= 195.5) return true;
    // Lighthouse breakwater
    if (x >= 275.5 && x <= 296.5 && z <= 212.5) return true;
    // Sandy Cove Beach shallow
    if (x >= 252 && z <= 136) return true;
    // Harbor Island plateau
    if (Math.hypot(x - ISLAND_CENTER.x, z - ISLAND_CENTER.z) < 34) return true;
    return false;
  }

  private spawnRipple(pos: THREE.Vector3, scale = 1) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xe6f4fa, transparent: true, opacity: 0.55, depthWrite: false });
    const m = new THREE.Mesh(this.rippleGeo, mat);
    m.position.set(pos.x, WATER_Y + 0.04, pos.z);
    m.scale.setScalar(scale);
    this.g.scene.add(m);
    this.ripplePool.push({ m, t: 0, mat });
    if (this.ripplePool.length > 36) {
      const old = this.ripplePool.shift()!;
      this.g.scene.remove(old.m);
      old.mat.dispose();
    }
  }

  tryBoardNearest(p: THREE.Vector3): boolean {
    if (this.piloting) {
      this.disembark();
      return true;
    }
    for (const bt of this.boats) {
      if (bt.pos.distanceTo(p) < 6.8) {
        this.piloting = bt;
        this.swimming = false;
        this.g.player.setInVehicle(true);
        this.g.audio.fx('vehicles/car_door_open', 0.45);
        this.g.hud.showToast(`Piloting ${bt.name} — W/S/A/D · H horn · F exit`, 2.8);
        return true;
      }
    }
    return false;
  }

  disembark() {
    const bt = this.piloting; if (!bt) return;
    this.piloting = null;
    const side = new THREE.Vector3(Math.cos(bt.yaw), 0, -Math.sin(bt.yaw)).multiplyScalar(2.6);
    const out = bt.pos.clone().add(side);
    out.y = this.isOverLand(out.x, out.z) ? 0.35 : WATER_Y + 0.1;
    this.g.player.setInVehicle(false);
    this.g.player.teleport(out, bt.yaw);
    if (!this.isOverLand(out.x, out.z)) this.swimming = true;
  }

  promptFor(p: THREE.Vector3): string | null {
    if (this.piloting) return `${this.g.input.glyph('enter')} · Leave ${this.piloting.name}`;
    for (const bt of this.boats) if (bt.pos.distanceTo(p) < 6.8) return `${this.g.input.glyph('enter')} · Pilot ${bt.name}`;
    return null;
  }

  blips(labels: boolean): Blip[] {
    return this.boats.map((b) => ({
      x: b.pos.x, z: b.pos.z, color: '#42d4f5', kind: 'dot', label: labels ? b.name : undefined,
    }));
  }

  update(dt: number) {
    const g = this.g;
    const now = performance.now() * 0.001;

    // 1) Update all boats (gentle harbor bobbing + player piloting + V-wake spray)
    for (const bt of this.boats) {
      const wave = Math.sin(now * 1.45 + bt.pos.x * 0.08) * 0.14 + Math.cos(now * 1.1 + bt.pos.z * 0.09) * 0.08;
      if (this.piloting === bt) {
        const inp = g.input;
        const thrust = inp.throttle * 12.5 - inp.brake * 8.0;
        bt.speed += thrust * dt;
        bt.speed *= Math.max(0, 1 - dt * 0.85);
        bt.speed = THREE.MathUtils.clamp(bt.speed, -6, bt.maxSpeed);
        const turn = -inp.moveX * bt.turnRate * (Math.abs(bt.speed) > 0.6 ? 1 : 0.4);
        bt.yaw += turn * dt;
        bt.roll += (turn * Math.abs(bt.speed) * 0.012 - bt.roll) * Math.min(1, dt * 6);
        bt.pitch += (-Math.min(0.14, Math.max(-0.06, bt.speed * 0.006)) - bt.pitch) * Math.min(1, dt * 5);

        const fwd = new THREE.Vector3(Math.sin(bt.yaw), 0, Math.cos(bt.yaw));
        const nx = bt.pos.x + fwd.x * bt.speed * dt;
        const nz = bt.pos.z + fwd.z * bt.speed * dt;
        // Keep boats floating freely in open harbor bay (soft bump off piers/shoreline!)
        if (!this.isOverLand(nx, nz) && nz < 580 && nx > -310 && nx < 305) {
          bt.pos.x = nx; bt.pos.z = nz;
        } else {
          bt.speed *= -0.3;
        }
        if (inp.was('horn')) g.audio.horn(true, false);
        g.player.pos.copy(bt.pos).add(new THREE.Vector3(0, 1.0, 0));
        // Smooth follow camera behind boat showing bow spray & Harbor Bay!
        const camOff = fwd.clone().multiplyScalar(-(bt.kind === 'trawler' ? 14 : 10.5)).add(new THREE.Vector3(0, bt.kind === 'trawler' ? 5.6 : 3.8, 0));
        g.cam.camera.position.lerp(bt.pos.clone().add(camOff), Math.min(1, dt * 7.5));
        g.cam.camera.lookAt(bt.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).addScaledVector(fwd, 6));
        if (inp.was('enter')) this.disembark();
      } else {
        bt.speed *= Math.max(0, 1 - dt * 2.5);
        bt.roll *= Math.max(0, 1 - dt * 4);
        bt.pitch *= Math.max(0, 1 - dt * 4);
      }
      bt.group.position.set(bt.pos.x, WATER_Y + wave, bt.pos.z);
      bt.group.rotation.set(bt.pitch + Math.cos(now * 1.2 + bt.pos.x) * 0.02, bt.yaw, bt.roll + Math.sin(now * 1.5 + bt.pos.z) * 0.03);

      // White foam wake spray & expanding ripple rings when moving!
      if (Math.abs(bt.speed) > 1.8) {
        bt.wakeT -= dt;
        if (bt.wakeT <= 0) {
          bt.wakeT = 0.09;
          const stern = new THREE.Vector3(0, 0.06, bt.kind === 'runabout' ? -2.8 : bt.kind === 'cruiser' ? -4.2 : -5.4)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), bt.yaw).add(bt.pos);
          this.spawnRipple(stern, 0.7);
          for (let i = 0; i < 3; i++) {
            const sp = stern.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.15, (Math.random() - 0.5) * 1.2));
            g.dust.emit(sp, new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 2.4), 0.75, 0.35, 1.3, 0xeef6fa, 0.58);
          }
        }
      }
    }

    // 2) Seamless Ocean Swimming whenever player steps into the bay off beach, slipway, stairs or pier!
    if (!g.car && !this.piloting && !g.transit?.ridingTram && !g.transit?.drivingBus && !g.player.dead) {
      const pp = g.player.pos;
      const inBay = !this.isOverLand(pp.x, pp.z) && pp.y <= WATER_Y + 1.35;
      if (inBay && !this.swimming) {
        this.swimming = true;
        this.spawnRipple(pp, 1.2);
        for (let i = 0; i < 8; i++) g.dust.emit(new THREE.Vector3(pp.x, WATER_Y + 0.1, pp.z), new THREE.Vector3((Math.random() - 0.5) * 3, 1.8, (Math.random() - 0.5) * 3), 0.6, 0.25, 1.8, 0xeef6fa, 0.75);
        g.hud.showToast('Swimming in Porto Vero Bay — WASD swim · Shift faster · F board boat', 2.6);
      } else if (this.swimming && this.isOverLand(pp.x, pp.z)) {
        this.swimming = false;
        g.player.teleport(new THREE.Vector3(pp.x, pp.z > 125.5 && pp.z < 140 && pp.x > 185 && pp.x < 207 ? 0.1 : 0.35, pp.z), g.player.yaw);
      }
      if (this.swimming) {
        const inp = g.input;
        const spd = inp.held.sprint ? 5.2 : 2.9;
        const fwd = new THREE.Vector3(-Math.sin(g.cam.yaw), 0, -Math.cos(g.cam.yaw));
        const right = new THREE.Vector3(Math.cos(g.cam.yaw), 0, -Math.sin(g.cam.yaw));
        const mv = new THREE.Vector3().addScaledVector(fwd, inp.moveY).addScaledVector(right, inp.moveX);
        if (mv.lengthSq() > 0.01) {
          mv.normalize();
          pp.addScaledVector(mv, spd * dt);
          g.player.yaw = Math.atan2(mv.x, mv.z);
          this.swimBob += dt * (inp.held.sprint ? 6.5 : 3.8);
          this.rippleT -= dt;
          if (this.rippleT <= 0) { this.rippleT = 0.32; this.spawnRipple(pp, 0.65); }
        }
        pp.y = WATER_Y - 0.85 + Math.sin(this.swimBob + now * 1.8) * 0.08;
        g.player.body.setNextKinematicTranslation({ x: pp.x, y: pp.y + 0.95, z: pp.z });
        g.player.model.root.position.copy(pp);
        g.player.model.root.rotation.set(mv.lengthSq() > 0.01 ? 0.68 : 0.25, g.player.yaw, 0);
        g.player.model.play(mv.lengthSq() > 0.01 ? 'Walk' : 'Idle', 0.2);
      }
    }

    // 3) Expand & fade water ripple rings
    for (let i = this.ripplePool.length - 1; i >= 0; i--) {
      const rp = this.ripplePool[i];
      rp.t += dt;
      const u = rp.t / 1.3;
      if (u >= 1) {
        this.g.scene.remove(rp.m);
        rp.mat.dispose();
        this.ripplePool.splice(i, 1);
      } else {
        rp.m.scale.setScalar(0.7 + u * 2.8);
        rp.mat.opacity = 0.5 * (1 - u);
      }
    }
  }
}
