import * as THREE from 'three';
import type { Game } from './game';
import type { Vehicle } from './vehicle';
import { driveLoop } from './traffic';
import { groundHeight } from './npc';
import type { Blip } from './ui';

// Dynamic winter snow world:
//  - Persistent instanced boot footprints (Renzo & pedestrians)
//  - Persistent instanced dual tire tracks & dark rubber skid marks
//  - Up to 2 AI municipal DPW snowplows with sculpted angled steel blades & amber roof beacons
//  - Snowbank mounds packing around parked cars when plows pass (or in heavy snow/blizzards)
//  - Interactive shovel-out mechanic (faster with Greco's snow shovel), plus 30% rival-threat notes!

interface BankEntry {
  group: THREE.Group;
  mounds: THREE.Mesh[];
  progress: number; // 0 = clear, 1 = buried
  rivalThreat: boolean;
}

function makeFootprintTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 64, 128);
  const gr = g.createRadialGradient(32, 46, 6, 32, 46, 26);
  gr.addColorStop(0, 'rgba(58, 68, 86, 0.72)');
  gr.addColorStop(0.7, 'rgba(80, 92, 112, 0.4)');
  gr.addColorStop(1, 'rgba(80, 92, 112, 0)');
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(32, 44, 19, 30, 0, 0, Math.PI * 2); g.fill();
  const gr2 = g.createRadialGradient(32, 98, 4, 32, 98, 18);
  gr2.addColorStop(0, 'rgba(52, 62, 80, 0.68)');
  gr2.addColorStop(1, 'rgba(80, 92, 112, 0)');
  g.fillStyle = gr2;
  g.beginPath(); g.ellipse(32, 98, 14, 16, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function makeTrackTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 64, 128);
  g.fillStyle = 'rgba(255, 255, 255, 0.65)';
  g.fillRect(10, 0, 44, 128);
  // 1950s winter tread chevrons
  g.fillStyle = 'rgba(180, 190, 210, 0.45)';
  for (let y = 0; y < 128; y += 16) {
    g.fillRect(12, y, 16, 5);
    g.fillRect(36, y + 6, 16, 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

const RIVAL_NOTES = [
  'Note tucked under the wiper: "Tell Gino the garage looks warm. Shame if it got cold." — F.',
  'Crumpled note on the windshield: "Stay off Pier 9, soldier boy."',
  'Frozen envelope under the blade: "Wrong neighborhood to park overnight. Next time it\'s your brakes."',
];

export class SnowWorld {
  private footMesh: THREE.InstancedMesh;
  private footCap = 600;
  private footIdx = 0;

  private trackMesh: THREE.InstancedMesh;
  private trackCap = 900;
  private trackIdx = 0;

  private plows: { v: Vehicle; beaconMat: THREE.MeshStandardMaterial; blade: THREE.Group; roosterT: number }[] = [];
  private banks = new Map<Vehicle, BankEntry>();
  private lastCarPos = new Map<Vehicle, THREE.Vector3>();
  private pedStepT = 0;
  private shovelT = 0;
  private snowBankMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.92, metalness: 0.0 });
  private plowWarnCd = 0;
  private dummy = new THREE.Object3D();
  private zeroM = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(private g: Game) {
    // Footprints
    const fg = new THREE.PlaneGeometry(0.18, 0.34);
    fg.rotateX(-Math.PI / 2);
    const fm = new THREE.MeshBasicMaterial({
      map: makeFootprintTex(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.footMesh = new THREE.InstancedMesh(fg, fm, this.footCap);
    this.footMesh.frustumCulled = false;
    this.footMesh.renderOrder = 2;
    for (let i = 0; i < this.footCap; i++) this.footMesh.setMatrixAt(i, this.zeroM);
    this.footMesh.instanceMatrix.needsUpdate = true;
    g.scene.add(this.footMesh);

    // Tire tracks / skid marks
    const tg = new THREE.PlaneGeometry(0.32, 0.72);
    tg.rotateX(-Math.PI / 2);
    const tm = new THREE.MeshBasicMaterial({
      map: makeTrackTex(),
      color: 0x5c6878,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.trackMesh = new THREE.InstancedMesh(tg, tm, this.trackCap);
    this.trackMesh.frustumCulled = false;
    this.trackMesh.renderOrder = 2;
    for (let i = 0; i < this.trackCap; i++) this.trackMesh.setMatrixAt(i, this.zeroM);
    this.trackMesh.instanceMatrix.needsUpdate = true;
    g.scene.add(this.trackMesh);
  }

  /** Stamp an alternating left/right boot footprint when snow covers the ground. */
  stampFootprint(pos: THREE.Vector3, yaw: number, rightFoot: boolean, snowCover: number) {
    if (snowCover < 0.15) return;
    const lat = rightFoot ? 0.11 : -0.11;
    const x = pos.x + Math.cos(yaw) * lat;
    const z = pos.z - Math.sin(yaw) * lat;
    const y = groundHeight(x, z) + 0.015;
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.setScalar(0.85 + Math.min(0.3, snowCover * 0.3));
    this.dummy.updateMatrix();
    this.footMesh.setMatrixAt(this.footIdx, this.dummy.matrix);
    this.footIdx = (this.footIdx + 1) % this.footCap;
    this.footMesh.instanceMatrix.needsUpdate = true;
  }

  private stampTrack(pos: THREE.Vector3, yaw: number, skid: boolean) {
    const y = Math.max(0.014, groundHeight(pos.x, pos.z) + 0.014);
    this.dummy.position.set(pos.x, y, pos.z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(skid ? 1.15 : 1.0, 1.0, skid ? 1.3 : 1.0);
    this.dummy.updateMatrix();
    this.trackMesh.setMatrixAt(this.trackIdx, this.dummy.matrix);
    this.trackMesh.setColorAt(this.trackIdx, new THREE.Color(skid ? 0x161618 : 0x5c6878));
    this.trackIdx = (this.trackIdx + 1) % this.trackCap;
    this.trackMesh.instanceMatrix.needsUpdate = true;
    if (this.trackMesh.instanceColor) this.trackMesh.instanceColor.needsUpdate = true;
  }

  private spawnPlow() {
    const g = this.g;
    const loops = g.city.trafficLoops;
    const loop = loops[this.plows.length % loops.length];
    const idx = Math.floor(Math.random() * loop.length);
    const a = loop[idx], b = loop[(idx + 1) % loop.length];
    const dir = b.clone().sub(a).normalize();
    const pos = a.clone().lerp(b, 0.35);
    const v = g.spawnVehicle('stalwart', pos, Math.atan2(dir.x, dir.z), 0xd8a21a, 1.0);
    v.driver = 'ai';
    v.mission = true;
    v.condition = 100;
    v.traffic = { loop, idx: (idx + 1) % loop.length };
    g.seatOccupant(v, 'Worker_Male', 1, 'driver', true);

    // Sculpted 3D municipal snowplow blade assembly on front bumper
    const blade = new THREE.Group();
    const yellow = new THREE.MeshStandardMaterial({ color: 0xd8a21a, roughness: 0.42, metalness: 0.35 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x26282b, roughness: 0.55, metalness: 0.85 });
    const moldboard = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.86, 0.14), yellow);
    moldboard.position.set(0, 0.48, 0);
    moldboard.castShadow = true;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.14, 0.18), steel);
    lip.position.set(0, 0.08, 0.06);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.68), steel);
    strutL.position.set(-0.65, 0.36, -0.34);
    const strutR = strutL.clone(); strutR.position.x = 0.65;
    blade.add(moldboard, lip, strutL, strutR);
    blade.position.set(0, 0.04, v.spec.length / 2 + 0.42);
    blade.rotation.y = 0.24; // angled to throw snow toward the right curb
    v.model.group.add(blade);

    // Salt hopper box in pickup bed
    const hopper = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 1.55), new THREE.MeshStandardMaterial({ color: 0x8a5e28, roughness: 0.8 }));
    hopper.position.set(0, v.spec.bodyY + 0.72, -1.35);
    v.model.group.add(hopper);

    // Flashing amber DPW roof beacon
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0x704200, emissive: 0xffa818, emissiveIntensity: 3.5, roughness: 0.2 });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 12), beaconMat);
    beacon.position.set(0, v.spec.height + 0.08, 0.35);
    v.model.group.add(beacon);

    this.plows.push({ v, beaconMat, blade, roosterT: 0 });
  }

  private makeDriftGeo(): THREE.BufferGeometry {
    const geo = new THREE.SphereGeometry(0.72, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const n1 = Math.sin(x * 4.3 + z * 2.9) * 0.14;
      const n2 = Math.cos(x * 7.8 - z * 6.4) * 0.08;
      const n3 = Math.sin(x * 13.0 + z * 11.2) * 0.035;
      // Flatten base smoothly into a flared drift skirt hugging the street
      const hFrac = Math.max(0, y / 0.72);
      const skirt = 1 + (1 - hFrac) * 0.34;
      x *= skirt * (1 + n1 * 0.8 + n2);
      z *= skirt * (1 + n2 * 0.9 - n1 * 0.6);
      y = Math.max(0, y * (0.72 + n1 + n2 + n3) - (r > 0.58 ? 0.05 : 0));
      pos.setXYZ(i, x, y, z);
      // Cool blue-grey shadow tint along base skirt, bright powder on drift ridge
      const br = 0.76 + 0.24 * Math.min(1, hFrac * 1.35);
      cols[i * 3] = br * 0.94;
      cols[i * 3 + 1] = br * 0.97;
      cols[i * 3 + 2] = Math.min(1, br * 1.03);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    return geo;
  }

  private driftGeo: THREE.BufferGeometry | null = null;

  private packSnowbank(v: Vehicle, rivalThreat = false) {
    if (this.banks.has(v)) {
      const b = this.banks.get(v)!;
      b.progress = 1;
      v.snowedIn = true;
      b.group.visible = true;
      const base = b.group.userData.baseScales as [number, number, number][];
      b.mounds.forEach((m, i) => m.scale.set(...base[i]));
      return;
    }
    if (!this.driftGeo) {
      this.driftGeo = this.makeDriftGeo();
      this.snowBankMat.vertexColors = true;
      this.snowBankMat.roughness = 0.88;
      this.snowBankMat.needsUpdate = true;
    }
    const group = new THREE.Group();
    const mounds: THREE.Mesh[] = [];
    const L = v.spec.length * 0.44;
    const W = v.spec.width * 0.54;
    const pts: [number, number, number, number, number, number, number][] = [
      [W, -0.02, 0.7, 0.72, 0.75, 1.45, 0.12],
      [W * 0.95, -0.02, -0.9, 0.65, 0.62, 1.25, -0.18],
      [-W, -0.02, 0.4, 0.62, 0.60, 1.35, -0.10],
      [-W * 0.92, -0.02, -1.0, 0.58, 0.52, 1.10, 0.22],
      [0.12, -0.02, L + 0.15, 1.35, 0.74, 0.72, 0.08],
      [-0.18, -0.02, -L - 0.15, 1.25, 0.66, 0.68, -0.12],
    ];
    for (const [x, y, z, sx, sy, sz, ry] of pts) {
      const m = new THREE.Mesh(this.driftGeo, this.snowBankMat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.scale.set(sx, sy, sz);
      m.castShadow = false;
      m.receiveShadow = true;
      group.add(m);
      mounds.push(m);
    }
    group.userData.baseScales = pts.map((p) => [p[3], p[4], p[5]]);
    v.model.group.add(group);
    v.snowedIn = true;
    this.banks.set(v, { group, mounds, progress: 1, rivalThreat });
  }

  private clearBank(v: Vehicle) {
    const b = this.banks.get(v);
    if (!b) return;
    v.model.group.remove(b.group);
    this.banks.delete(v);
    v.snowedIn = false;
  }

  isSnowedIn(v: Vehicle): boolean {
    return this.banks.has(v) && v.snowedIn;
  }

  shovelAction(v: Vehicle, dt = 0.016): boolean {
    const b = this.banks.get(v);
    if (!b) return true;
    const hasShovel = !!(this.g.inv.shovel);
    const rate = hasShovel ? 0.52 : 0.24; // 2 s w/ shovel, ~4 s by hand
    b.progress = Math.max(0, b.progress - rate * dt);
    this.shovelT -= dt;
    if (this.shovelT <= 0) {
      this.shovelT = 0.38;
      this.g.audio.shovelSnow();
      const sp = v.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.35, (Math.random() - 0.5) * 1.4));
      for (let i = 0; i < 6; i++) {
        this.g.dust.emit(sp, new THREE.Vector3((Math.random() - 0.5) * 2.5, 1.5 + Math.random() * 1.4, (Math.random() - 0.5) * 2.5), 0.7, 0.24, 1.8, 0xf2f6fb, 0.85);
      }
    }
    const base = b.group.userData.baseScales as [number, number, number][];
    b.mounds.forEach((m, i) => {
      const s = 0.25 + b.progress * 0.75;
      m.scale.set(base[i][0] * s, base[i][1] * b.progress, base[i][2] * s);
    });
    if (b.progress <= 0.01) {
      const threat = b.rivalThreat;
      this.clearBank(v);
      this.g.hud.showToast(hasShovel ? 'Dug out! Clear to roll.' : 'Cleared by hand! Grab a snow shovel at Greco\'s next time.', 2.6);
      if (threat) {
        this.g.hud.say('Note', RIVAL_NOTES[Math.floor(Math.random() * RIVAL_NOTES.length)]);
      }
      return true;
    }
    return false;
  }

  /** Instant single-tap shovel burst (for E interact prompt). */
  shovelBurst(v: Vehicle) {
    const b = this.banks.get(v);
    if (!b) return;
    const hasShovel = !!(this.g.inv.shovel);
    this.shovelT = 0;
    this.shovelAction(v, hasShovel ? 0.95 : 0.45);
  }

  contextFor(p: THREE.Vector3): { label: string; act: () => void } | null {
    for (const [v, b] of this.banks.entries()) {
      if (!v.snowedIn || v.exploded) continue;
      if (v.pos.distanceTo(p) < 4.2) {
        const pct = Math.round((1 - b.progress) * 100);
        const tool = this.g.inv.shovel ? 'shovel' : 'by hand';
        return {
          label: `Shovel out snowbank (${tool} · ${pct}%)`,
          act: () => this.shovelBurst(v),
        };
      }
    }
    return null;
  }

  blips(labels: boolean): Blip[] {
    return this.plows.map((pl) => ({
      x: pl.v.pos.x,
      z: pl.v.pos.z,
      color: '#ffaa22',
      kind: 'square',
      label: labels ? 'Snowplow' : undefined,
    }));
  }

  update(dt: number) {
    const g = this.g;
    const cover = g.weather.cover;
    const rain = g.weather.cur.rain;

    // 1) Manage AI Municipal Snowplows
    if (cover > 0.30 && this.plows.length < 2) {
      this.spawnPlow();
    } else if (cover < 0.08 && this.plows.length) {
      for (const pl of [...this.plows]) {
        if (pl.v !== g.car && pl.v.pos.distanceTo(g.focus) > 70) {
          pl.v.dispose(g.scene);
          const idx = g.vehicles.indexOf(pl.v);
          if (idx >= 0) g.vehicles.splice(idx, 1);
          this.plows.splice(this.plows.indexOf(pl), 1);
        }
      }
    }

    // Drive snowplows & bury nearby parked cars in snowbanks
    const now = performance.now() * 0.008;
    for (const pl of this.plows) {
      const v = pl.v;
      pl.beaconMat.emissiveIntensity = Math.sin(now + v.id) > 0 ? 4.2 : 0.4;
      if (v.driver === 'ai') {
        const vehObs = g.vehicles.filter((c) => c !== v && c.pos.distanceToSquared(v.pos) < 16 * 16).map((c) => c.pos);
        driveLoop(v, g.phys, dt, vehObs, 0.72, false);
      }
      if (cover > 0.25 && Math.abs(v.speed) > 1.2) {
        pl.roosterT += dt * 18;
        while (pl.roosterT > 1) {
          pl.roosterT -= 1;
          const sp = new THREE.Vector3(-1.35, 0.35, v.spec.length / 2 + 0.3).applyQuaternion(v.quat).add(v.pos);
          const side = new THREE.Vector3(-2.6, 1.35, 0.5).applyQuaternion(v.quat);
          g.dust.emit(sp, side, 1.1, 0.45, 2.2, 0xf2f6fb, 0.65);
        }
        // Pack snowbank against parked cars along the plow's path
        for (const car of g.vehicles) {
          if (car === v || car.driver !== 'none' || car.exploded || this.banks.has(car)) continue;
          if (Math.abs(car.speed) < 0.6 && car.pos.distanceTo(v.pos) < 5.8) {
            this.packSnowbank(car, Math.random() < 0.30);
          }
        }
      }
    }

    // Heavy snow / blizzard passive drift buildup on 1 parked car near player occasionally
    if (cover > 0.85 && Math.random() < dt * 0.08) {
      const cand = g.vehicles.find((car) => car.driver === 'none' && !car.exploded && !car.police && !this.banks.has(car) && car.pos.distanceTo(g.focus) > 12 && car.pos.distanceTo(g.focus) < 55);
      if (cand) this.packSnowbank(cand, Math.random() < 0.30);
    }

    // Clear banks when snow melts
    if (cover < 0.08 && this.banks.size > 0) {
      for (const v of [...this.banks.keys()]) this.clearBank(v);
    }

    // Toast if player tries to drive a buried car
    this.plowWarnCd = Math.max(0, this.plowWarnCd - dt);
    if (g.car && g.car.snowedIn && g.input.throttle > 0.25 && this.plowWarnCd <= 0) {
      this.plowWarnCd = 3.5;
      g.hud.showToast('Buried in a snowbank! Get out and press E behind the car to shovel clear.', 3.2);
    }

    // 2) Tire tracks & wet/snow spray plumes for moving vehicles
    for (const v of g.vehicles) {
      const spd = Math.abs(v.speed);
      if (spd < 0.6 || v.pos.distanceToSquared(g.focus) > 95 * 95) continue;
      const lv = v.body.linvel();
      const f = v.forward;
      const lat = Math.abs(lv.x * f.z - lv.z * f.x);
      const skid = lat > 2.6 || (v.controls.handbrake > 0.4 && spd > 4.5);
      if (cover > 0.15 || skid) {
        const last = this.lastCarPos.get(v);
        if (!last || last.distanceToSquared(v.pos) > 0.42) {
          this.lastCarPos.set(v, v.pos.clone());
          const yaw = Math.atan2(f.x, f.z);
          for (const wi of [2, 3]) {
            const wp = v.model.wheels[wi].position.clone().setY(0).applyQuaternion(v.quat).add(v.model.group.position);
            this.stampTrack(wp, yaw, skid);
          }
        }
      }
      // Snow kick or wet rain rooster-tail spray at speed
      if (spd > 6 && (cover > 0.2 || rain > 0.3) && Math.random() < dt * 22) {
        const wi = Math.random() < 0.5 ? 2 : 3;
        const wp = v.model.wheels[wi].position.clone().setY(0.12).applyQuaternion(v.quat).add(v.model.group.position);
        const col = cover > 0.2 ? 0xeef4fa : 0xb8c4d0;
        g.dust.emit(wp, new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.85, (Math.random() - 0.5) * 1.1), 0.7, 0.28, 1.4, col, 0.45);
      }
    }

    // 3) Pedestrian snow footprints (light rate for crisp performance)
    if (cover > 0.18 && g.interiors.indoor < 0.3) {
      this.pedStepT -= dt;
      if (this.pedStepT <= 0) {
        this.pedStepT = 0.22;
        for (const p of g.peds) {
          if (p.mode !== 'walk' && p.mode !== 'flee') continue;
          if (p.pos.distanceToSquared(g.focus) > 28 * 28) continue;
          this.stampFootprint(p.pos, p.yaw, Math.random() < 0.5, cover);
        }
      }
    }
  }
}
