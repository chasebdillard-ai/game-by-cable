import * as THREE from 'three/webgpu';
import { pbr, plain, canvasTex } from './materials';
import type { Game } from './game';
import { NPC, groundHeight } from './npc';
import type { Vehicle } from './vehicle';
import { CAST_LOOKS, HAT_COLORS, MALE_SUIT_PALETTE, type CharKey, type HatStyle } from './characters';
import { cloneAsset } from './fleetAssets';
import type { Blip } from './ui';
import { IS_PHONE } from './render';
import { rng } from './geo';

// Living Porto Vero World Systems:
//  1. Bustling City Park (wooden/iron benches, animated pond fountain jets, 16-22 adult park visitors
//     sitting, chatting, strolling the pond & walkways — strictly adults per owner rule).
//  2. Gliding Harbor Seagulls circling Pier 9, Pier 11 Marina, Lighthouse & Harbor Island.
//  3. Active Halo Gasoline Station AI: civilian cars pull in to pumpA/pumpB, driver steps out
//     and refuels for ~8s, climbs back in and drives off!
//  4. Autonomous AI Car Accidents & Road Rage: emergent fender-benders between AI vehicles with
//     crunch SFX, sparks, radiator steam, both drivers exiting to argue, and bystander reactions.
//  5. Nino the Back-Alley Smuggler (Club Corallo alley, glowing amber bulb + crates) & Garment Mile Clothiers kiosk.

interface GasVisitor {
  car: Vehicle;
  driver: NPC | null;
  phase: 'approach' | 'parked' | 'refuel' | 'board' | 'leave';
  t: number;
  pumpZ: number;
}

interface CrashEvent {
  a: Vehicle;
  b: Vehicle;
  da: NPC;
  db: NPC;
  t: number;
}

export class LivingWorld {
  parkPeds: NPC[] = [];
  smugglerPos = new THREE.Vector3(-32.8, 0.15, 62);
  garmentPos = new THREE.Vector3(-218.5, 0.15, -20);
  private fountainJets: { mesh: THREE.Mesh; phase: number; ang: number }[] = [];
  private gulls: { grp: THREE.Group; lw: THREE.Mesh; rw: THREE.Mesh; cx: number; cz: number; rad: number; h: number; spd: number; ph: number }[] = [];
  private gasVisitor: GasVisitor | null = null;
  private gasCd = 8;
  private crash: CrashEvent | null = null;
  private crashCd = 24;
  private R = rng(195455);
  private smugglerNpc!: NPC;

  constructor(private g: Game) {
    this.buildParkDetails();
    this.populateCityPark();
    this.buildHarborGulls();
    this.buildSmugglerAndGarment();
  }

  private buildParkDetails() {
    const g = this.g;
    const exp = g.city.expanded;
    if (!exp) return;

    // Slatted oak PBR & cast-iron Victorian park benches at all expanded benchSpots!
    const wood = pbr('wood', { color: 0x8f6b47, rough: 0.78 });
    const iron = plain(0x181c1e, 0.42, 0.86);
    for (const bs of exp.benchSpots) {
      const bg = new THREE.Group();
      bg.position.copy(bs.pos);
      bg.rotation.y = bs.yaw;
      for (const s of [-0.18, -0.06, 0.06, 0.18]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.04, 0.09), wood);
        slat.position.set(0, 0.45, s); slat.castShadow = true; slat.receiveShadow = true; bg.add(slat);
      }
      for (let i = 0; i < 3; i++) {
        const bslat = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.09, 0.04), wood);
        bslat.position.set(0, 0.62 + i * 0.13, -0.24 - i * 0.02); bslat.rotation.x = -0.16; bslat.castShadow = true; bg.add(bslat);
      }
      for (const sx of [-0.92, 0, 0.92]) {
        const legF = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.46, 6), iron);
        legF.position.set(sx, 0.23, 0.19); bg.add(legF);
        const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.92, 6), iron);
        legB.position.set(sx, 0.46, -0.24); legB.rotation.x = -0.1; bg.add(legB);
        if (sx !== 0) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.48), iron);
          arm.position.set(sx, 0.62, -0.02); bg.add(arm);
        }
      }
      g.scene.add(bg);
    }

    // Sparkling translucent water-droplet fountain spray arcs (zero spiky white cones!)
    const pc = exp.parkCenter;
    const dropGeo = new THREE.SphereGeometry(0.048, 6, 5);
    const jetMat = new THREE.MeshBasicMaterial({ color: 0xebf8ff, transparent: true, opacity: 0.42, depthWrite: false });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const m = new THREE.Mesh(dropGeo, jetMat);
      m.position.set(pc.x, pc.y + 3.2, pc.z);
      g.scene.add(m);
      this.fountainJets.push({ mesh: m, phase: i * 0.21, ang });
    }
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(dropGeo, jetMat);
      m.scale.setScalar(1.05);
      m.position.set(pc.x, pc.y + 3.6, pc.z);
      g.scene.add(m);
      this.fountainJets.push({ mesh: m, phase: i * 0.125, ang: -1 });
    }
  }

  private populateCityPark() {
    const g = this.g;
    const exp = g.city.expanded;
    if (!exp) return;
    const pc = exp.parkCenter;
    const keys: CharKey[] = ['Casual_Male', 'Worker_Male', 'Casual2_Female', 'Suit_Female', 'OldClassy_Female', 'OldClassy_Male', 'Suit_Male'];
    const parkHat = (k: CharKey): { hatStyle: HatStyle; hatColor?: number } => {
      if (!k.includes('Male')) return { hatStyle: 'none' };
      const r = this.R.next();
      if (r < 0.72) return { hatStyle: 'none' };
      const st: Exclude<HatStyle, 'none'> = r < 0.85 ? 'panama' : r < 0.94 ? 'flatcap' : 'fedora';
      return { hatStyle: st, hatColor: this.R.pick(HAT_COLORS[st]) };
    };
    const parkTint = (k: CharKey) => k.includes('Male') && this.R.chance(0.75) ? { Black: this.R.pick(MALE_SUIT_PALETTE) } : undefined;

    // 1. Adults chatting & admiring the fountain beside City Park benches (clear of wooden slats!)
    for (let i = 0; i < exp.benchSpots.length; i++) {
      const bs = exp.benchSpots[i];
      if (bs.pos.distanceTo(pc) > 40) continue; // park benches
      const k1 = keys[i % keys.length];
      const fwd = new THREE.Vector3(Math.sin(bs.yaw), 0, Math.cos(bs.yaw));
      const side = new THREE.Vector3(Math.cos(bs.yaw), 0, -Math.sin(bs.yaw));
      const p1 = bs.pos.clone().addScaledVector(fwd, 0.92).addScaledVector(side, -1.35);
      const h1 = parkHat(k1);
      const n1 = new NPC(g.scene, k1, p1, { hat: h1.hatStyle !== 'none', hatStyle: h1.hatStyle, hatColor: h1.hatColor, tint: parkTint(k1), emissiveLift: 0.06, shadow: g.tier >= 2 });
      n1.floorY = bs.pos.y; n1.yaw = bs.yaw + 0.35; n1.idleYaw = bs.yaw + 0.35; n1.mode = 'idle'; n1.model.play(i % 2 === 0 ? 'Talk' : 'Idle', 0);
      this.parkPeds.push(n1);
      g.peds.push(n1);

      if (!IS_PHONE) {
        const k2 = keys[(i + 3) % keys.length];
        const p2 = bs.pos.clone().addScaledVector(fwd, 1.05).addScaledVector(side, -0.58);
        const h2 = parkHat(k2);
        const n2 = new NPC(g.scene, k2, p2, { hat: h2.hatStyle !== 'none', hatStyle: h2.hatStyle, hatColor: h2.hatColor, tint: parkTint(k2), emissiveLift: 0.06, shadow: false });
        n2.floorY = bs.pos.y; n2.yaw = bs.yaw - 1.2; n2.idleYaw = bs.yaw - 1.2; n2.mode = 'idle'; n2.model.play(i % 2 === 0 ? 'Listen' : 'Look', 0);
        this.parkPeds.push(n2);
        g.peds.push(n2);
      }
    }

    // 2. Pond promenade strollers, couples & fountain admirers
    const count = IS_PHONE ? 6 : 16;
    const pondLoop: THREE.Vector3[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pondLoop.push(new THREE.Vector3(pc.x + Math.cos(a) * 16.5, pc.y, pc.z + Math.sin(a) * 16.5));
    }
    const crossLoop: THREE.Vector3[] = [
      new THREE.Vector3(pc.x - 35, pc.y, pc.z - 2),
      new THREE.Vector3(pc.x - 14, pc.y, pc.z - 2),
      new THREE.Vector3(pc.x, pc.y, pc.z - 15),
      new THREE.Vector3(pc.x + 14, pc.y, pc.z - 2),
      new THREE.Vector3(pc.x + 35, pc.y, pc.z + 2),
      new THREE.Vector3(pc.x + 14, pc.y, pc.z + 2),
      new THREE.Vector3(pc.x, pc.y, pc.z + 15),
      new THREE.Vector3(pc.x - 14, pc.y, pc.z + 2),
    ];
    for (let i = 0; i < count; i++) {
      const k = keys[(i + 2) % keys.length];
      const usePond = i % 3 !== 0;
      const loop = usePond ? pondLoop : crossLoop;
      const idx = i % loop.length;
      const jitter = new THREE.Vector3(this.R.range(-1.8, 1.8), 0, this.R.range(-1.8, 1.8));
      const p = loop[idx].clone().add(jitter);
      const hp = parkHat(k);
      const n = new NPC(g.scene, k, p, { hat: hp.hatStyle !== 'none', hatStyle: hp.hatStyle, hatColor: hp.hatColor, tint: parkTint(k), emissiveLift: 0.06, shadow: g.tier >= 2 && i < 6 });
      n.walkSpeed = this.R.range(0.85, 1.4);
      n.setPath(loop, (idx + 1) % loop.length, i % 2 === 0 ? 1 : -1);
      this.parkPeds.push(n);
      g.peds.push(n);
    }

    // 3. Standing admiring pairs near the central fountain ring
    const standSpots: [number, number, number][] = [
      [pc.x - 12.6, pc.z + 1, Math.PI / 2],
      [pc.x + 12.4, pc.z - 1.5, -Math.PI / 2],
      [pc.x + 1.2, pc.z + 12.6, Math.PI],
    ];
    for (let i = 0; i < standSpots.length; i++) {
      const [sx, sz, syaw] = standSpots[i];
      const n = new NPC(g.scene, keys[(i + 1) % keys.length], new THREE.Vector3(sx, pc.y, sz), { hat: i === 0, shadow: false });
      n.yaw = syaw; n.idleYaw = syaw; n.mode = 'idle'; n.model.play(i === 1 ? 'Talk' : 'Look', 0);
      this.parkPeds.push(n);
      g.peds.push(n);
    }
  }

  private buildHarborGulls() {
    const white = new THREE.MeshBasicMaterial({ color: 0xf0ece0, side: THREE.DoubleSide });
    const wingGeo = new THREE.BoxGeometry(0.55, 0.03, 0.14);
    const anchors: [number, number, number][] = [
      [-60, 165, 18], [218, 175, 22], [286, 198, 28], [60, 340, 36], [110, 220, 26],
    ];
    for (let i = 0; i < 12; i++) {
      const [cx, cz, rad] = anchors[i % anchors.length];
      const grp = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, white); lw.position.set(-0.26, 0, 0);
      const rw = new THREE.Mesh(wingGeo, white); rw.position.set(0.26, 0, 0);
      grp.add(lw, rw);
      this.g.scene.add(grp);
      this.gulls.push({ grp, lw, rw, cx, cz, rad: rad + this.R.range(-6, 12), h: this.R.range(11, 24), spd: this.R.range(0.22, 0.45) * (i % 2 === 0 ? 1 : -1), ph: this.R.range(0, Math.PI * 2) });
    }
  }

  private buildSmugglerAndGarment() {
    const g = this.g;
    // Keep Nino outside building footprints, right beside Club Corallo's shaded west sidewalk alley
    const sp = this.smugglerPos;
    sp.y = groundHeight(sp.x, sp.z);
    const propG = new THREE.Group();
    propG.position.copy(sp);
    // Real slatted wooden shipping crate texture with corner iron straps & 1954 stencil
    const crateTex = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#5c4129'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) {
        const y = i * (h / 6);
        c.fillStyle = i % 2 ? '#66492e' : '#523924'; c.fillRect(0, y + 2, w, h / 6 - 4);
        c.fillStyle = '#24180f'; c.fillRect(0, y, w, 3);
      }
      c.strokeStyle = '#382515'; c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18);
      c.fillStyle = 'rgba(20,14,10,0.45)'; c.font = 'bold 28px monospace'; c.textAlign = 'center';
      c.fillText('P.V. 1954', w / 2, h / 2 - 4); c.fillText('HANDLE CARE', w / 2, h / 2 + 26);
      c.fillStyle = '#2c2e32'; for (const [x, y] of [[0, 0], [w - 22, 0], [0, h - 22], [w - 22, h - 22]]) c.fillRect(x, y, 22, 22);
    });
    const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.88, metalness: 0.08 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.68), crateMat); c1.position.set(-0.85, 0.31, 0.55); c1.rotation.y = 0.22; c1.castShadow = true; c1.receiveShadow = true;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.52), crateMat); c2.position.set(-0.88, 0.85, 0.56); c2.rotation.y = -0.18; c2.castShadow = true; c2.receiveShadow = true;
    propG.add(c1, c2);
    // Scanned Poly Haven oil drum instead of plain cylinder
    const barrel = cloneAsset('props/barrel_03', { targetHeight: 0.92, castShadow: g.tier >= 1 });
    if (barrel) {
      barrel.position.set(0.75, 0, 0.55); barrel.rotation.y = 0.6;
      propG.add(barrel);
    } else {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.88, 12), plain(0x2d3832, 0.6, 0.45));
      drum.position.set(0.75, 0.44, 0.55); propG.add(drum);
    }
    // Wall-mounted iron gooseneck alley lamp anchored solidly to the east brick wall (no floating pole)
    const iron = plain(0x1b1d20, 0.45, 0.85);
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.22), iron); mount.position.set(1.18, 2.75, 0.15);
    const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.88, 8), iron); bracket.rotation.z = Math.PI / 2; bracket.position.set(0.75, 2.86, 0.15);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 14, 1, true), iron); shade.position.set(0.32, 2.72, 0.15);
    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffa63a, emissiveIntensity: 3.2 }));
    lampBulb.position.set(0.32, 2.66, 0.15);
    propG.add(mount, bracket, shade, lampBulb);
    g.scene.add(propG);

    const nl = CAST_LOOKS.Nino;
    this.smugglerNpc = new NPC(g.scene, 'Suit_Male', sp.clone(), { hat: true, hatStyle: nl.hatStyle, hatColor: nl.hatColor, tint: { Black: nl.suitTint! }, emissiveLift: nl.emissiveLift, variant: nl.variant });
    this.smugglerNpc.role = 'story'; this.smugglerNpc.name = 'Nino'; this.smugglerNpc.health = 9999;
    this.smugglerNpc.mode = 'idle'; this.smugglerNpc.idleYaw = -Math.PI / 2; this.smugglerNpc.yaw = -Math.PI / 2;
    g.story.push(this.smugglerNpc);
    g.city.pois.smuggler = { id: 'smuggler', name: 'Nino · Back-Alley Smuggler', pos: sp.clone(), radius: 3.0, kind: 'smuggler' };

    // Garment Mile Clothiers boutique kiosk
    const gp = this.garmentPos;
    gp.y = groundHeight(gp.x, gp.z);
    const gk = new THREE.Group(); gk.position.copy(gp); gk.rotation.y = Math.PI / 2;
    const fTex = canvasTex(256, 64, (c, w, h) => {
      c.fillStyle = '#18141a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c292d4'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#f6eff8'; c.font = 'bold 20px Georgia, serif'; c.textAlign = 'center';
      c.fillText('GARMENT MILE CLOTHIERS', w / 2, 39, w - 18);
    });
    const gSign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 0.24), new THREE.MeshStandardMaterial({ map: fTex, emissive: 0xb282c8, emissiveIntensity: 0.42 }));
    gSign.position.set(0, 3.6, -1.5);
    const gDoor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.16), plain(0x4a3238, 0.65));
    gDoor.position.set(0, 1.15, -1.5);
    gk.add(gSign, gDoor);
    g.scene.add(gk);
    g.city.pois.garment = { id: 'garment', name: 'Garment Mile Clothiers', pos: gp.clone(), radius: 3.2, kind: 'garment' };
  }

  private trySpawnGasVisitor() {
    if (this.gasVisitor || this.g.missions.active) return;
    const g = this.g;
    // Only spawn when Halo Gasoline isn't super crowded & player is within 170m
    const pumpPos = g.city.pois.pumpA.pos;
    if (pumpPos.distanceTo(g.focus) > 170) return;
    const freeA = g.vehicles.every((v) => v.pos.distanceTo(pumpPos) > 5.5);
    const freeB = g.vehicles.every((v) => v.pos.distanceTo(g.city.pois.pumpB.pos) > 5.5);
    if (!freeA && !freeB) return;
    const pumpZ = freeA ? 52.4 : 57.6;
    const start = new THREE.Vector3(36, 0, pumpZ);
    const v = g.spawnVehicle(this.R.pick(['regent', 'homestead', 'belle', 'pippa']), start, Math.PI / 2, undefined, 0.3);
    v.driver = 'ai';
    v.traffic = null;
    g.seatOccupant(v, 'Casual_Male', 1, 'driver', true);
    this.gasVisitor = { car: v, driver: null, phase: 'approach', t: 0, pumpZ };
  }

  private tickGasVisitor(dt: number) {
    const gv = this.gasVisitor;
    if (!gv) {
      this.gasCd -= dt;
      if (this.gasCd <= 0) { this.gasCd = 28 + Math.random() * 18; this.trySpawnGasVisitor(); }
      return;
    }
    const g = this.g;
    const v = gv.car;
    if (v.exploded || v.driver === 'player' || !g.vehicles.includes(v)) {
      if (gv.driver) { gv.driver.flee(v.pos, 10); }
      this.gasVisitor = null;
      this.gasCd = 35;
      return;
    }
    gv.t += dt;
    const stopX = 52.6;
    if (gv.phase === 'approach') {
      const dx = stopX - v.pos.x;
      if (dx > 1.2 && gv.t < 12) {
        v.controls.throttle = dx > 5 ? 0.32 : 0.14;
        v.controls.brake = dx < 2.2 ? 0.45 : 0;
        v.controls.steer = THREE.MathUtils.clamp((gv.pumpZ - v.pos.z) * 0.25, -0.5, 0.5);
      } else {
        v.controls.throttle = 0; v.controls.brake = 1; v.controls.steer = 0;
        gv.phase = 'parked'; gv.t = 0;
      }
    } else if (gv.phase === 'parked') {
      v.controls.throttle = 0; v.controls.brake = 1;
      if (gv.t > 1.1) {
        // Driver steps out beside Halo Gasoline pump!
        v.setDoor(1, true); g.audio.carDoor(true);
        g.removeOccupant(v, 'driver');
        const outP = v.doorPos(1);
        outP.y = groundHeight(outP.x, outP.z);
        const dr = new NPC(g.scene, 'Casual_Male', outP, { hat: true });
        dr.role = 'civilian'; dr.mode = 'idle'; dr.idleYaw = Math.PI; dr.yaw = Math.PI;
        dr.model.play('Talk', 0);
        g.peds.push(dr);
        gv.driver = dr;
        gv.phase = 'refuel'; gv.t = 0;
        setTimeout(() => { v.setDoor(1, false); }, 550);
      }
    } else if (gv.phase === 'refuel') {
      v.controls.throttle = 0; v.controls.brake = 1;
      if (!gv.driver || gv.driver.mode !== 'idle' || gv.t > 8.5) {
        gv.phase = 'board'; gv.t = 0;
      }
    } else if (gv.phase === 'board') {
      if (gv.driver && gv.driver.mode === 'idle') {
        v.setDoor(1, true);
        gv.driver.dispose(g.scene);
        g.peds = g.peds.filter((p) => p !== gv.driver);
        gv.driver = null;
        g.seatOccupant(v, 'Casual_Male', 1, 'driver', true);
        setTimeout(() => { v.setDoor(1, false); }, 500);
        gv.phase = 'leave'; gv.t = 0;
      } else {
        this.gasVisitor = null; this.gasCd = 40;
      }
    } else if (gv.phase === 'leave') {
      v.controls.throttle = 0.42; v.controls.brake = 0; v.controls.steer = 0;
      if (gv.t > 4.5 || v.pos.x > 66) {
        // Merge cleanly back into traffic loop!
        v.traffic = { loop: g.city.trafficLoops[0], idx: 0 };
        this.gasVisitor = null;
        this.gasCd = 38 + Math.random() * 20;
      }
    }
  }

  /** Autonomous AI fender-bender & road-rage argument — happens naturally without player involvement! */
  tryTriggerCrash() {
    if (this.crash || this.g.missions.active) return;
    const g = this.g;
    // Choose a visible straight avenue near the player (35..95m away so they witness it cleanly!)
    const candidates = [
      { pos: new THREE.Vector3(12, 0, 40), yaw: Math.PI / 2 },
      { pos: new THREE.Vector3(-75, 0, 40), yaw: -Math.PI / 2 },
      { pos: new THREE.Vector3(30, 0, -5), yaw: 0 },
      { pos: new THREE.Vector3(-40, 0, -65), yaw: Math.PI },
    ];
    const spot = candidates.find((c) => {
      const d = c.pos.distanceTo(g.focus);
      return d > 18 && d < 120;
    });
    if (!spot) return;
    const fwd = new THREE.Vector3(Math.sin(spot.yaw), 0, Math.cos(spot.yaw));
    const a = g.spawnVehicle(this.R.pick(['regent', 'pippa', 'homestead']), spot.pos.clone(), spot.yaw, undefined, 0.5);
    const bPos = spot.pos.clone().addScaledVector(fwd, 4.9);
    const b = g.spawnVehicle(this.R.pick(['hauler', 'ondine', 'piccola']), bPos, spot.yaw + Math.PI * 0.88, undefined, 0.5);
    a.pos.copy(spot.pos); b.pos.copy(bPos);
    a.driver = 'none'; b.driver = 'none';
    a.applyDamage(28); b.applyDamage(32);
    a.setDoor(1, true); b.setDoor(1, true);
    g.audio.crash(0.72);
    // Impact sparks & puff of steam
    const hitMid = spot.pos.clone().addScaledVector(fwd, 2.5).add(new THREE.Vector3(0, 0.85, 0));
    for (let i = 0; i < 16; i++) g.fire.emit(hitMid, new THREE.Vector3((Math.random() - 0.5) * 4.5, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 4.5), 0.3, 0.1, -0.1, 0xffcc66, 0.95);
    for (let i = 0; i < 8; i++) g.smoke.emit(hitMid, new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.4, (Math.random() - 0.5) * 1.2), 1.8, 0.35, 1.0, 0xc8c8c8, 0.5);

    const pa = a.doorPos(1); pa.y = groundHeight(pa.x, pa.z);
    const pb = b.doorPos(1); pb.y = groundHeight(pb.x, pb.z);
    const da = new NPC(g.scene, 'Worker_Male', pa, { hat: true });
    const db = new NPC(g.scene, 'Suit_Male', pb, { hat: true });
    da.yaw = da.idleYaw = Math.atan2(pb.x - pa.x, pb.z - pa.z);
    db.yaw = db.idleYaw = Math.atan2(pa.x - pb.x, pa.z - pb.z);
    da.mode = 'idle'; db.mode = 'idle';
    da.model.play('Angry', 0); db.model.play('Angry', 0);
    g.peds.push(da, db);
    if (spot.pos.distanceTo(g.focus) < 65) {
      g.hud.showToast('Crash up ahead — drivers arguing in the street!', 2.6);
      g.barks?.onTraffic();
    }
    this.crash = { a, b, da, db, t: 0 };
  }

  private tickCrash(dt: number) {
    if (!this.crash) {
      this.crashCd -= dt;
      if (this.crashCd <= 0) { this.crashCd = 42 + Math.random() * 26; this.tryTriggerCrash(); }
      return;
    }
    const c = this.crash;
    c.t += dt;
    // Periodically trade heated shouting gestures
    if (c.da.mode === 'idle' && c.db.mode === 'idle') {
      if (Math.sin(c.t * 1.8) > 0) { c.da.model.play('Angry', 0.1); c.db.model.play('Talk', 0.1); }
      else { c.da.model.play('Talk', 0.1); c.db.model.play('Angry', 0.1); }
    }
    if (c.t > 38 && c.a.pos.distanceTo(this.g.focus) > 42) {
      // Clean up distant old fender-bender so traffic stays breezy
      for (const npc of [c.da, c.db]) { npc.dispose(this.g.scene); this.g.peds = this.g.peds.filter((p) => p !== npc); }
      for (const v of [c.a, c.b]) {
        if (v !== this.g.car && !v.owned) { v.dispose(this.g.scene); this.g.vehicles = this.g.vehicles.filter((x) => x !== v); }
      }
      this.crash = null;
      this.crashCd = 36 + Math.random() * 22;
    }
  }

  update(dt: number) {
    const t = performance.now() * 0.001;
    // Animated City Park fountain parabolic droplet arcs
    const pc = this.g.city.expanded?.parkCenter;
    if (pc) {
      for (const fj of this.fountainJets) {
        const u = (t * 0.88 + fj.phase) % 1;
        if (fj.ang < 0) {
          // Central crown plume shooting up and cascading into top basin
          const y = pc.y + 3.25 + u * 2.15 - u * u * 2.45;
          const r = u * 0.38;
          fj.mesh.position.set(pc.x + Math.cos(t * 2.4 + fj.phase * 12) * r, y, pc.z + Math.sin(t * 2.4 + fj.phase * 12) * r);
          const sc = 0.7 + (1 - u) * 0.5;
          fj.mesh.scale.set(sc, sc * 1.4, sc);
        } else {
          // Radial arcing jets cascading smoothly into pond water
          const r = 0.55 + u * 3.1;
          const y = pc.y + 2.85 + Math.sin(u * Math.PI) * 1.45 - u * 2.55;
          fj.mesh.position.set(pc.x + Math.cos(fj.ang) * r, Math.max(pc.y + 0.28, y), pc.z + Math.sin(fj.ang) * r);
          const sc = 0.65 + (1 - Math.abs(u - 0.5) * 1.2) * 0.55;
          fj.mesh.scale.setScalar(Math.max(0.35, sc));
        }
      }
    }
    // Soaring harbor seagulls
    for (const gl of this.gulls) {
      gl.ph += gl.spd * dt;
      gl.grp.position.set(gl.cx + Math.cos(gl.ph) * gl.rad, gl.h + Math.sin(t * 1.4 + gl.ph) * 0.8, gl.cz + Math.sin(gl.ph) * gl.rad);
      gl.grp.rotation.y = -gl.ph + (gl.spd > 0 ? Math.PI : 0);
      const flap = Math.sin(t * 5.2 + gl.rad) * 0.42;
      gl.lw.rotation.z = flap;
      gl.rw.rotation.z = -flap;
    }
    // Active Halo Gasoline AI visitor + autonomous street accidents
    this.tickGasVisitor(dt);
    this.tickCrash(dt);
    void this.smugglerNpc;
  }

  blips(labels = false): Blip[] {
    return [
      { x: this.smugglerPos.x, z: this.smugglerPos.z, color: '#9c7838', kind: 'square', label: labels ? 'Nino (alley arms & chems)' : undefined },
      { x: this.garmentPos.x, z: this.garmentPos.z, color: '#c292d4', kind: 'square', label: labels ? 'Garment Mile Clothiers' : undefined },
    ];
  }
}
