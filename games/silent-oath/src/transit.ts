import * as THREE from 'three/webgpu';
import { plain, canvasTex } from './materials';
import type { Game } from './game';
import type { Blip } from './ui';
import { lerpAngle } from './player';

// Porto Vero Transit System:
//  - Electric 1950s PCC-style streetcars riding twin steel rails around the city loop
//    with angled trolley poles tracking the overhead copper catenary wire at y = 5.4 m.
//    Press F to board & ride as a passenger, F again to step off!
//  - Drivable 1950s Art Deco City Buses cruising outer boulevards (press F to commandeer & drive!).

interface Streetcar {
  group: THREE.Group;
  polePivot: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  segIdx: number;
  segDist: number;
  speed: number;
  stopT: number;
  bellCd: number;
  name: string;
  sparkT: number;
}

export interface CityBus {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  steer: number;
  loop: THREE.Vector3[];
  idx: number;
  driverMode: 'ai' | 'player' | 'none';
  headMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
  route: string;
}

export class TransitSystem {
  trams: Streetcar[] = [];
  buses: CityBus[] = [];
  ridingTram: Streetcar | null = null;
  drivingBus: CityBus | null = null;
  private loop: THREE.Vector3[];
  private wireY: number;

  constructor(private g: Game) {
    this.loop = g.city.expanded.tramLoop;
    this.wireY = g.city.expanded.tramWireY;
    this.spawnTrams();
    this.spawnBuses();
  }

  private buildTramMesh(bodyHex: number, lineName: string): { group: THREE.Group; polePivot: THREE.Group } {
    const group = new THREE.Group();
    const cream = plain(0xebe3cf, 0.42, 0.08);
    const body = plain(bodyHex, 0.36, 0.16);
    const steel = plain(0x282c30, 0.45, 0.85);
    const brass = plain(0xd4aa52, 0.25, 0.92);
    const winMat = new THREE.MeshStandardMaterial({ color: 0xffe4a8, emissive: 0xffc66e, emissiveIntensity: 0.72, roughness: 0.15, transparent: true, opacity: 0.82 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe8a0, emissiveIntensity: 3.0 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x601010, emissive: 0xff281e, emissiveIntensity: 1.8 });

    // Twin steel wheel bogie trucks resting directly on rails (y=0.05..0.52)
    for (const tz of [-3.4, 3.4]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.34, 2.0), steel);
      bogie.position.set(0, 0.34, tz);
      group.add(bogie);
      for (const wz of [-0.65, 0.65]) for (const wx of [-0.72, 0.72]) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12), plain(0x6e7680, 0.3, 0.9));
        wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.28, tz + wz);
        group.add(wh);
      }
    }
    // Lower skirt & cowcatcher fenders
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.05, 11.4), body);
    lower.position.y = 1.08; lower.castShadow = true; lower.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.14, 11.5), brass);
    stripe.position.y = 1.62;
    const fenderF = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.5), steel); fenderF.position.set(0, 0.44, 5.85);
    const fenderB = fenderF.clone(); fenderB.position.z = -5.85;
    // Cream window belt & illuminated panoramic interior windows
    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 1.08, 11.2), cream);
    upper.position.y = 2.22; upper.castShadow = true;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.49, 0.78, 9.8), winMat);
    winBand.position.y = 2.22;
    // Window mullions
    for (let z = -4.2; z <= 4.2; z += 1.2) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.84, 0.11), cream);
      m.position.set(0, 2.22, z); group.add(m);
    }
    // Curved clerestory roof + rooftop resistor pack
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.28, 11.4), plain(0x4b4a44, 0.72));
    roof.position.y = 2.9; roof.castShadow = true;
    const cler = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.26, 8.6), cream);
    cler.position.y = 3.16;
    // Illuminated route marquee sign front & back
    const signTex = canvasTex(256, 48, (c, w, h) => {
      c.fillStyle = '#141310'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffd27a'; c.font = 'bold 20px Georgia, serif'; c.textAlign = 'center';
      c.fillText(lineName, w / 2, 31, w - 16);
    });
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffc86a, emissiveMap: signTex, emissiveIntensity: 0.9 });
    const signF = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.34), signMat); signF.position.set(0, 2.9, 5.72);
    const signB = signF.clone(); signB.position.z = -5.72; signB.rotation.y = Math.PI;
    // Headlights & ruby tail lamps
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), headMat);
    hl.rotation.x = Math.PI / 2; hl.position.set(0, 1.05, 5.74);
    const tlL = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), tailMat); tlL.position.set(0.85, 1.05, -5.72); tlL.rotation.y = Math.PI;
    const tlR = tlL.clone(); tlR.position.x = -0.85;
    // Angled trolley pole & brass harp contact wheel sliding cleanly underneath overhead wire (y = 5.4 m!)
    const polePivot = new THREE.Group();
    polePivot.position.set(0, 3.26, -0.4);
    const wireReach = this.wireY - 3.26; // ~2.14 m vertical rise
    const poleLen = Math.hypot(wireReach, 2.9);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, poleLen, 8), steel);
    pole.position.set(0, wireReach / 2, -1.45);
    pole.rotation.x = -Math.atan2(2.9, wireReach);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12), brass);
    wheel.position.set(0, wireReach, -2.9);
    wheel.rotation.y = Math.PI / 2;
    polePivot.add(pole, wheel);
    group.add(lower, stripe, fenderF, fenderB, upper, winBand, roof, cler, signF, signB, hl, tlL, tlR, polePivot);
    return { group, polePivot };
  }

  private buildBusMesh(bodyHex: number, route: string): { group: THREE.Group; wheels: THREE.Mesh[]; headMat: THREE.MeshStandardMaterial; tailMat: THREE.MeshStandardMaterial } {
    const group = new THREE.Group();
    const cream = plain(0xefe8d6, 0.4, 0.08);
    const silver = plain(0xbec4c8, 0.28, 0.72);
    const body = plain(bodyHex, 0.38, 0.16);
    const rubber = plain(0x161618, 0.9);
    const chrome = plain(0xe2e6ea, 0.18, 0.92);
    const glass = new THREE.MeshStandardMaterial({ color: 0x263842, emissive: 0xffd088, emissiveIntensity: 0.24, roughness: 0.08, transparent: true, opacity: 0.76 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe4a0, emissiveIntensity: 1.6 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x621010, emissive: 0xff281e, emissiveIntensity: 1.2 });

    // Classic 1954 fluted lower aluminum skirt, colored beltline, cream upper roof
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.65, 9.6), silver); skirt.position.y = 0.78; skirt.castShadow = true;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.56, 9.64), body); belt.position.y = 1.38; belt.castShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.98, 9.52), cream); upper.position.y = 2.15; upper.castShadow = true;
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(2.49, 0.72, 8.85), glass); glassBand.position.y = 2.12;
    const wind = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.78, 0.08), glass); wind.position.set(0, 2.12, 4.78);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.26, 9.3), cream); roof.position.y = 2.75; roof.castShadow = true;
    const bumpF = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.22, 0.28), chrome); bumpF.position.set(0, 0.52, 4.9);
    const bumpB = bumpF.clone(); bumpB.position.z = -4.9;
    // Destination marquee
    const mqTex = canvasTex(256, 48, (c, w, h) => {
      c.fillStyle = '#141310'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffd27a'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center';
      c.fillText(route, w / 2, 31, w - 12);
    });
    const mq = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.34), new THREE.MeshStandardMaterial({ map: mqTex, emissive: 0xffc86a, emissiveMap: mqTex, emissiveIntensity: 0.7 }));
    mq.position.set(0, 2.66, 4.80);
    // Headlights & taillights
    for (const sx of [-0.88, 0.88]) {
      const hl = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), headMat); hl.position.set(sx, 0.92, 4.84);
      const tl = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), tailMat); tl.position.set(sx, 0.92, -4.84); tl.rotation.y = Math.PI;
      group.add(hl, tl);
    }
    // 4 spinning tires
    const wheels: THREE.Mesh[] = [];
    const wGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 14); wGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[1.16, 3.0], [-1.16, 3.0], [1.16, -2.9], [-1.16, -2.9]] as const) {
      const w = new THREE.Mesh(wGeo, rubber); w.position.set(wx, 0.46, wz); w.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.30, 10), chrome); hub.rotation.z = Math.PI / 2; w.add(hub);
      group.add(w); wheels.push(w);
    }
    group.add(skirt, belt, upper, glassBand, wind, roof, bumpF, bumpB, mq);
    return { group, wheels, headMat, tailMat };
  }

  private spawnTrams() {
    const configs: { seg: number; dist: number; color: number; label: string }[] = [
      { seg: 0, dist: 145, color: 0x1e4a32, label: 'LINE 1 · HARBOR & CIVIC' },
      { seg: 2, dist: 110, color: 0x7c1f20, label: 'LINE 2 · PARK & MARINA' },
      { seg: 3, dist: 85, color: 0x1e4a32, label: 'LINE 1 · LITTLE CALABRIA' },
    ];
    for (const cfg of configs) {
      const { group, polePivot } = this.buildTramMesh(cfg.color, cfg.label);
      const a = this.loop[cfg.seg];
      const b = this.loop[(cfg.seg + 1) % this.loop.length];
      const dir = b.clone().sub(a).normalize();
      const pos = a.clone().addScaledVector(dir, cfg.dist);
      const yaw = Math.atan2(dir.x, dir.z);
      group.position.copy(pos); group.rotation.y = yaw;
      this.g.scene.add(group);
      this.trams.push({ group, polePivot, pos, yaw, segIdx: cfg.seg, segDist: cfg.dist, speed: 6.5, stopT: 0, bellCd: 0, name: cfg.label, sparkT: 0 });
    }
  }

  private spawnBuses() {
    const loops = this.g.city.expanded.busLoops;
    const routes = [
      { loop: loops[0], idx: 0, color: 0x1e4a38, route: '4 · HARBOR LOOP' },
      { loop: loops[1], idx: 2, color: 0x223b62, route: '7 · CIVIC / BEACH' },
    ];
    for (const rt of routes) {
      const b = this.buildBusMesh(rt.color, rt.route);
      const pos = rt.loop[rt.idx].clone();
      const next = rt.loop[(rt.idx + 1) % rt.loop.length];
      const dir = next.clone().sub(pos).normalize();
      const yaw = Math.atan2(dir.x, dir.z);
      b.group.position.copy(pos); b.group.rotation.y = yaw;
      this.g.scene.add(b.group);
      this.buses.push({
        group: b.group, wheels: b.wheels, pos, yaw, speed: 0, steer: 0,
        loop: rt.loop, idx: (rt.idx + 1) % rt.loop.length, driverMode: 'ai',
        headMat: b.headMat, tailMat: b.tailMat, route: rt.route,
      });
    }
  }

  tryBoardNearest(playerPos: THREE.Vector3): boolean {
    if (this.ridingTram) {
      this.exitTram();
      return true;
    }
    if (this.drivingBus) {
      this.exitBus();
      return true;
    }
    // Check streetcars
    for (const tr of this.trams) {
      if (tr.pos.distanceTo(playerPos) < 6.5) {
        this.ridingTram = tr;
        this.g.player.setInVehicle(true);
        this.g.audio.blip();
        this.g.hud.showToast(`Boarded ${tr.name} — press F to step off`, 2.6);
        return true;
      }
    }
    // Check city buses
    for (const bs of this.buses) {
      if (bs.pos.distanceTo(playerPos) < 5.6) {
        this.drivingBus = bs;
        bs.driverMode = 'player';
        this.g.player.setInVehicle(true);
        this.g.audio.carDoor(true);
        this.g.hud.showToast(`Driving City Bus (${bs.route}) — W/S/A/D · F exit`, 2.8);
        return true;
      }
    }
    return false;
  }

  exitTram() {
    const tr = this.ridingTram; if (!tr) return;
    this.ridingTram = null;
    const side = new THREE.Vector3(Math.cos(tr.yaw), 0, -Math.sin(tr.yaw)).multiplyScalar(3.2);
    const out = tr.pos.clone().add(side);
    out.y = 0.15;
    this.g.player.setInVehicle(false);
    this.g.player.teleport(out, tr.yaw);
    this.g.hud.showToast('Stepped off streetcar', 1.6);
  }

  exitBus() {
    const bs = this.drivingBus; if (!bs) return;
    this.drivingBus = null;
    bs.driverMode = 'none';
    const side = new THREE.Vector3(Math.cos(bs.yaw), 0, -Math.sin(bs.yaw)).multiplyScalar(2.6);
    const out = bs.pos.clone().add(side);
    out.y = 0.15;
    this.g.player.setInVehicle(false);
    this.g.player.teleport(out, bs.yaw);
    this.g.audio.carDoor(false);
  }

  promptFor(p: THREE.Vector3): string | null {
    if (this.ridingTram) return `${this.g.input.glyph('enter')} · Step off streetcar`;
    if (this.drivingBus) return `${this.g.input.glyph('enter')} · Exit city bus`;
    for (const tr of this.trams) if (tr.pos.distanceTo(p) < 6.5) return `${this.g.input.glyph('enter')} · Ride ${tr.name}`;
    for (const bs of this.buses) if (bs.pos.distanceTo(p) < 5.6) return `${this.g.input.glyph('enter')} · Drive City Bus (${bs.route})`;
    return null;
  }

  blips(labels: boolean): Blip[] {
    const out: Blip[] = [];
    for (const tr of this.trams) out.push({ x: tr.pos.x, z: tr.pos.z, color: '#f2c14e', kind: 'square', label: labels ? 'Streetcar' : undefined });
    for (const bs of this.buses) out.push({ x: bs.pos.x, z: bs.pos.z, color: '#58b0ff', kind: 'square', label: labels ? 'City Bus' : undefined });
    return out;
  }

  update(dt: number) {
    const g = this.g;
    // 1) Update electric streetcars smoothly around rail loop
    for (const tr of this.trams) {
      const a = this.loop[tr.segIdx];
      const b = this.loop[(tr.segIdx + 1) % this.loop.length];
      const segVec = b.clone().sub(a);
      const segLen = segVec.length();
      const dir = segVec.multiplyScalar(1 / segLen);

      // Stop briefly at signed Tram Stop shelters
      if (tr.stopT > 0) {
        tr.stopT -= dt;
        tr.speed += (0 - tr.speed) * Math.min(1, dt * 4);
      } else {
        let want = 7.4;
        // Slow down cleanly if player or car blocks the rails ahead
        const nearP = g.focus.clone().sub(tr.pos);
        const aheadP = nearP.dot(dir);
        const latP = Math.abs(nearP.x * dir.z - nearP.z * dir.x);
        if (aheadP > 4 && aheadP < 14 && latP < 2.2) {
          want = 0;
          if (tr.bellCd <= 0) { tr.bellCd = 2.6; g.audio.fx('shops/shop_bell', 0.45); }
        }
        // Check tram stops
        for (const st of g.city.expanded.tramStops) {
          if (st.pos.distanceTo(tr.pos) < 3.4 && tr.speed > 1.2) {
            tr.stopT = 5.0;
            want = 0;
            g.audio.fx('shops/shop_bell_2', 0.35);
            break;
          }
        }
        tr.speed += (want - tr.speed) * Math.min(1, dt * 2.2);
      }
      tr.bellCd = Math.max(0, tr.bellCd - dt);
      tr.segDist += tr.speed * dt;
      if (tr.segDist >= segLen) {
        tr.segDist -= segLen;
        tr.segIdx = (tr.segIdx + 1) % this.loop.length;
      }
      const na = this.loop[tr.segIdx];
      const nb = this.loop[(tr.segIdx + 1) % this.loop.length];
      const nd = nb.clone().sub(na).normalize();
      tr.pos.copy(na).addScaledVector(nd, tr.segDist);
      const tgtYaw = Math.atan2(nd.x, nd.z);
      tr.yaw = lerpAngle(tr.yaw, tgtYaw, Math.min(1, dt * 5));
      tr.group.position.copy(tr.pos);
      tr.group.rotation.y = tr.yaw;

      // Occasional tiny blue-white overhead catenary wire spark!
      tr.sparkT -= dt;
      if (tr.sparkT <= 0 && tr.speed > 4 && g.focus.distanceToSquared(tr.pos) < 90 * 90) {
        tr.sparkT = 1.6 + Math.random() * 2.8;
        const sp = new THREE.Vector3(0, this.wireY, -3.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), tr.yaw).add(tr.pos);
        g.fire.emit(sp, new THREE.Vector3((Math.random() - 0.5) * 1.4, -0.4, (Math.random() - 0.5) * 1.4), 0.16, 0.14, -0.05, 0x9be2ff, 0.9);
      }
    }

    // Move player & camera seamlessly while riding a streetcar
    if (this.ridingTram) {
      const tr = this.ridingTram;
      g.player.pos.copy(tr.pos).add(new THREE.Vector3(0, 1.8, 0));
      const look = tr.pos.clone().add(new THREE.Vector3(0, 2.2, 0));
      const back = new THREE.Vector3(-Math.sin(tr.yaw), 0, -Math.cos(tr.yaw)).multiplyScalar(11.5);
      const camPos = look.clone().add(back).add(new THREE.Vector3(Math.cos(tr.yaw) * 3.0, 2.8, -Math.sin(tr.yaw) * 3.0));
      g.cam.camera.position.lerp(camPos, Math.min(1, dt * 8));
      g.cam.camera.lookAt(look);
    }

    // 2) Update city buses (AI cruise or player driving!)
    for (const bs of this.buses) {
      const lit = g.env.night > 0.35;
      bs.headMat.emissiveIntensity = lit || bs.driverMode === 'player' ? 3.2 : 0.6;
      if (bs.driverMode === 'player') {
        const inp = g.input;
        const accel = inp.throttle * 11.5 - inp.brake * 15.0;
        bs.speed += accel * dt;
        bs.speed *= Math.max(0, 1 - dt * (inp.throttle > 0.05 || inp.brake > 0.05 ? 0.45 : 1.4));
        bs.speed = THREE.MathUtils.clamp(bs.speed, -7, 21);
        const targetSteer = -inp.moveX * 0.52;
        bs.steer += (targetSteer - bs.steer) * Math.min(1, dt * 6);
        if (Math.abs(bs.speed) > 0.2) bs.yaw += bs.steer * (bs.speed * 0.14) * dt;
        const fwd = new THREE.Vector3(Math.sin(bs.yaw), 0, Math.cos(bs.yaw));
        bs.pos.addScaledVector(fwd, bs.speed * dt);
        bs.pos.x = THREE.MathUtils.clamp(bs.pos.x, -310, 300);
        bs.pos.z = THREE.MathUtils.clamp(bs.pos.z, -270, 118);
        if (inp.was('horn')) g.audio.horn(true, false);
        g.player.pos.copy(bs.pos);
        // Smooth dynamic chase camera behind the city bus
        const camBack = fwd.clone().multiplyScalar(-12.5).add(new THREE.Vector3(0, 5.2, 0));
        g.cam.camera.position.lerp(bs.pos.clone().add(camBack), Math.min(1, dt * 7));
        g.cam.camera.lookAt(bs.pos.clone().add(new THREE.Vector3(0, 2.0, 0)).addScaledVector(fwd, 5));
        if (inp.was('enter')) this.exitBus();
      } else if (bs.driverMode === 'ai') {
        const tgt = bs.loop[bs.idx];
        const to = tgt.clone().sub(bs.pos).setY(0);
        if (to.length() < 7) { bs.idx = (bs.idx + 1) % bs.loop.length; }
        const dir = to.normalize();
        const wantYaw = Math.atan2(dir.x, dir.z);
        bs.yaw = lerpAngle(bs.yaw, wantYaw, Math.min(1, dt * 2.2));
        const fwd = new THREE.Vector3(Math.sin(bs.yaw), 0, Math.cos(bs.yaw));
        let wantSpd = 8.8;
        if (g.signals && !g.signals.canCarPass(bs.pos, fwd)) wantSpd = 0;
        const pDiff = g.focus.clone().sub(bs.pos);
        if (pDiff.dot(fwd) > 4 && pDiff.dot(fwd) < 13 && Math.abs(pDiff.x * fwd.z - pDiff.z * fwd.x) < 2.2) wantSpd = 0;
        bs.speed += (wantSpd - bs.speed) * Math.min(1, dt * 2.6);
        bs.pos.addScaledVector(fwd, bs.speed * dt);
      } else {
        bs.speed *= Math.max(0, 1 - dt * 3);
      }
      bs.group.position.copy(bs.pos);
      bs.group.rotation.y = bs.yaw;
      for (const w of bs.wheels) w.rotation.x += bs.speed * dt * 2.1;
      bs.tailMat.emissiveIntensity = bs.speed < 0.4 ? 2.6 : 1.0;
    }
  }
}
