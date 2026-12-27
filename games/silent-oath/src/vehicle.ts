import * as THREE from 'three';
import { RAPIER, groups, G_CAR, G_STATIC, G_PLAYER, G_NPC, type Physics } from './physics';
import { probeMaterials } from './atmosphere';
import { buildCar, SPECS, type CarModel, type CarSpec, type CarType } from './carModel';

// Ray-cast vehicle with weight, body roll and weather-dependent grip; fuel; engine damage states.
export interface Controls { throttle: number; brake: number; steer: number; handbrake: number }
export type DamageState = 'pristine' | 'dented' | 'damaged' | 'critical' | 'fire' | 'wrecked';

let NEXT_ID = 1;
const CONN_Y = -0.12, REST = 0.32;

export class Vehicle {
  id = NEXT_ID++;
  spec: CarSpec;
  model: CarModel;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  ctrl: RAPIER.DynamicRayCastVehicleController;
  controls: Controls = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  steer = 0;
  speed = 0; // signed m/s along forward
  fuel: number; // gallons
  engine = 100; // 0..100
  engineOn = false;
  driver: 'player' | 'ai' | 'none' = 'none';
  owned = false; // player bought/given (no wanted level for using it)
  stolen = false;
  /** Cockpit wiper blade angle (rest -1.16), read by the first-person rain-on-glass layer. */
  wiperSweep = -1.16;
  mission = false;
  police = false;
  color: number;
  fireT = 0; exploded = false;
  stallT = 0; sputterT = 0;
  rpm = 0;
  private prevVel = new THREE.Vector3();
  private smokeAcc = 0;
  lastImpact = 0;
  pos = new THREE.Vector3(); quat = new THREE.Quaternion();
  onImpact: (v: Vehicle, dv: number, dmg: number) => void = () => {};
  onExplode: (v: Vehicle) => void = () => {};
  sirenOn = false;
  headlights = false;
  private dentCd = 0;
  traffic: { loop: THREE.Vector3[]; idx: number } | null = null;
  // hinged doors, trunk & storage
  doorLAngle = 0; doorLTarget = 0;
  doorRAngle = 0; doorRTarget = 0;
  trunkAngle = 0; trunkTarget = 0;
  trunkOpen = false;
  trunkItems: Record<string, number> = {};
  /** Seated character meshes (driver/passenger) hidden or shown with FP/TP. */
  seatDriver: THREE.Object3D | null = null;
  seatPassenger: THREE.Object3D | null = null;
  private isFP = false;
  onDoorSlam: () => void = () => {};
  // breakdowns
  condition = 100;          // maintenance 0..100: wears with miles, restored by a service
  temp = 0.3;               // engine temperature 0 (cold) .. 1 (boiling)
  overheated = false;
  flats = [false, false, false, false];
  snowedIn = false;
  odometer = 0;             // metres driven
  private breakT = 0;
  onBreakdown: (v: Vehicle, what: string) => void = () => {};
  get bodyY() { return this.spec.bodyY; }
  get hasTrunk() { return this.model.cabin.hasTrunk; }

  constructor(private phys: Physics, scene: THREE.Scene, type: CarType, color: number, pos: THREE.Vector3, heading: number, quality: number, fuelFrac = 0.6, second?: number) {
    this.spec = SPECS[type] || SPECS.regent;
    type = this.spec.type;
    this.color = color;
    this.police = type === 'patrol';
    this.model = buildCar(type, color, quality, second);
    const BODY_Y = this.spec.bodyY;
    scene.add(this.model.group);
    const w = phys.world;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y + BODY_Y + 0.05, pos.z).setRotation(q).setLinearDamping(0.05).setAngularDamping(0.6).setCanSleep(true).setCcdEnabled(quality >= 2));
    this.pos.set(pos.x, pos.y + BODY_Y + 0.05, pos.z);
    this.quat.copy(q);
    const L = this.spec.length, W = this.spec.width, Hh = this.spec.height;
    const cd = RAPIER.ColliderDesc.cuboid(W / 2 - 0.05, 0.36, L / 2 - 0.05).setTranslation(0, 0.02, 0).setDensity(0).setFriction(0.4).setRestitution(0.1)
      .setCollisionGroups(groups(G_CAR, G_STATIC | G_CAR | G_NPC));
    this.collider = w.createCollider(cd, this.body);
    w.createCollider(RAPIER.ColliderDesc.cuboid(W / 2 - 0.2, Math.max(0.15, (Hh - BODY_Y - 0.4) / 2), Math.min(L / 2 - 0.4, 1.4)).setTranslation(0, 0.38 + Math.max(0.15, (Hh - BODY_Y - 0.4) / 2), -0.2).setDensity(0).setCollisionGroups(groups(G_CAR, G_STATIC | G_CAR | G_NPC)), this.body);
    const m = this.spec.mass;
    this.body.setAdditionalMassProperties(m, { x: 0, y: -0.32, z: 0.05 }, { x: (m / 12) * (0.72 ** 2 + L ** 2), y: (m / 12) * (W ** 2 + L ** 2), z: (m / 12) * (W ** 2 + 0.72 ** 2) * 2.2 }, { x: 0, y: 0, z: 0, w: 1 }, true);
    this.ctrl = w.createVehicleController(this.body);
    this.ctrl.indexUpAxis = 1;
    this.ctrl.setIndexForwardAxis = 2;
    const wz = this.spec.wheelZ, wzr = this.spec.wheelZr, tx = this.spec.trackX;
    for (const [x, z] of [[tx, wz], [-tx, wz], [tx, wzr], [-tx, wzr]]) {
      this.ctrl.addWheel({ x, y: CONN_Y, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, REST, this.spec.wheelR);
    }
    for (let i = 0; i < 4; i++) {
      this.ctrl.setWheelSuspensionStiffness(i, 30);
      this.ctrl.setWheelSuspensionCompression(i, 3.0);
      this.ctrl.setWheelSuspensionRelaxation(i, 4.0);
      this.ctrl.setWheelMaxSuspensionTravel(i, 0.32);
      this.ctrl.setWheelMaxSuspensionForce(i, 62000 * Math.max(1, m / 1500));
      this.ctrl.setWheelSuspensionStiffness(i, 30 * Math.max(1, Math.sqrt(m / 1500)));
      this.ctrl.setWheelFrictionSlip(i, 1.65);
      this.ctrl.setWheelSideFrictionStiffness(i, 1.05);
    }
    this.fuel = this.spec.tank * fuelFrac;
    this.syncVisual(0);
  }

  get gripBase() { return this.spec.grip; }
  get damageState(): DamageState {
    if (this.exploded || this.engine <= 0) return 'wrecked';
    if (this.fireT > 0) return 'fire';
    if (this.engine <= 25) return 'critical';
    if (this.engine <= 50) return 'damaged';
    if (this.engine <= 75) return 'dented';
    return 'pristine';
  }
  get fuelFrac() { return this.fuel / this.spec.tank; }
  get canDrive() { return !this.exploded && this.engine > 0 && this.fuel > 0; }
  get forward() { return new THREE.Vector3(0, 0, 1).applyQuaternion(this.quat); }

  setDoor(side: 1 | -1, open: boolean) {
    const target = open ? 1.12 : 0;
    if (side > 0) this.doorLTarget = target;
    else this.doorRTarget = target;
  }
  setTrunk(open: boolean) {
    if (!this.hasTrunk) return;
    this.trunkOpen = open;
    this.trunkTarget = open ? 1.04 : 0;
  }
  syncTrunk() {
    this.model.cockpit.syncTrunkItems(this.trunkItems);
  }

  /** Update detailed 1954 first-person cockpit gauges, wipers, hands, roof cap & glass clarity. */
  updateCockpit(dt: number, inFP: boolean, radioOn: boolean, precip: number) {
    if (inFP !== this.isFP) {
      this.isFP = inFP;
      this.model.cockpit.setFirstPerson(inFP);
      if (this.model.roofCap) this.model.roofCap.visible = !inFP;
      this.model.glassMat.opacity = inFP ? 0.11 : 0.44;
      this.model.glassOpacity.value = inFP ? 0.11 : 0.44;
      if (this.seatDriver) this.seatDriver.visible = !inFP;
    }
    const mph = Math.abs(this.speed) * 2.237;
    const gear: 'P' | 'R' | 'D' = !this.engineOn ? 'P' : this.speed < -0.4 ? 'R' : 'D';
    if (inFP || this.driver === 'player') {
      this.model.cockpit.updateDashboard(mph, this.fuelFrac, this.temp, this.engine, this.headlights, radioOn, gear);
      this.wiperSweep = this.model.cockpit.updateWipers(dt, this.engineOn ? precip : 0);
    }
  }

  update(dt: number, grip: number, fuelRelaxed = false) {
    const c = this.controls;
    const t = this.body.translation(), r = this.body.rotation();
    this.pos.set(t.x, t.y, t.z); this.quat.set(r.x, r.y, r.z, r.w);
    const lv = this.body.linvel();
    const vel = new THREE.Vector3(lv.x, lv.y, lv.z);
    const fwd = this.forward;
    this.speed = vel.dot(fwd);
    const abs = Math.abs(this.speed);
    // Driving off slams open doors & trunk shut with inertia
    if (abs > 4.2) {
      if (this.doorLTarget > 0.05) { this.doorLTarget = 0; this.onDoorSlam(); }
      if (this.doorRTarget > 0.05) { this.doorRTarget = 0; this.onDoorSlam(); }
      if (this.trunkTarget > 0.05 && abs > 7) { this.trunkTarget = 0; this.trunkOpen = false; this.onDoorSlam(); }
    }
    // impacts: horizontal velocity change in one step
    const dvVec = vel.clone().sub(this.prevVel); dvVec.y *= 0.25;
    const dv = dvVec.length();
    this.prevVel.copy(vel);
    this.dentCd = Math.max(0, this.dentCd - dt);
    if (dv > 3.2 && this.body.isEnabled()) {
      const dmg = Math.pow(dv - 2.2, 2.25) * 0.045 / this.spec.durability;
      if (dv > 13.5 && Math.random() < 0.22) { const i = Math.floor(Math.random() * 4); if (!this.flats[i]) { this.flats[i] = true; this.onBreakdown(this, 'flat'); } }
      this.applyDamage(dmg);
      this.lastImpact = dv;
      this.onImpact(this, dv, dmg);
      if (this.dentCd <= 0) { this.dent(dvVec.clone().normalize().negate(), Math.min(0.18, dv * 0.012)); this.dentCd = 0.3; }
    }
    // engine state
    const driving = this.driver !== 'none';
    if (driving && !this.engineOn && this.canDrive && this.stallT <= 0) this.engineOn = true;
    if (!this.canDrive) this.engineOn = false;
    if (this.stallT > 0) { this.stallT -= dt; this.engineOn = false; }
    const st = this.damageState;
    if (st === 'critical' && this.engineOn && Math.random() < dt * 0.03) { this.stallT = 2 + Math.random() * 3; this.onBreakdown(this, 'stall'); }
    // wear, heat, stalls and punctures
    if (driving) {
      this.odometer += abs * dt;
      this.condition = Math.max(0, this.condition - (abs * dt / 1000) * (2 / this.spec.reliability) * (0.5 + c.throttle));
      const tTarget = 0.32 + this.rpm * 0.3 * (0.4 + c.throttle) + (this.engine < 50 ? 0.28 : 0) + (this.condition < 30 ? 0.2 : 0) + (this.condition <= 0 ? 0.15 : 0) - (abs > 14 ? 0.1 : 0);
      this.temp += (tTarget - this.temp) * Math.min(1, dt * 0.035);
      if (!this.overheated && this.temp > 0.96) { this.overheated = true; this.stallT = 6; this.onBreakdown(this, 'overheat'); }
      if (this.overheated) { this.stallT = Math.max(this.stallT, 0.2); this.temp -= dt * 0.03; if (this.temp < 0.62) this.overheated = false; }
      const shaky = Math.max(0, 1 - this.condition / 35);
      if (this.engineOn && shaky > 0 && this.breakT <= 0 && Math.random() < dt * 0.025 * shaky) { this.stallT = 1.5 + Math.random() * 2.5; this.breakT = 8; this.onBreakdown(this, 'stall'); }
      if (this.condition < 20 && abs > 8 && Math.random() < dt * 0.0015) { const i = Math.floor(Math.random() * 4); if (!this.flats[i]) { this.flats[i] = true; this.onBreakdown(this, 'flat'); } }
      this.breakT = Math.max(0, this.breakT - dt);
    } else this.temp += (0.2 - this.temp) * Math.min(1, dt * 0.01);
    // fuel
    if (this.engineOn) {
      const perSec = this.spec.tank / (this.spec.rangeMin * 60 * (fuelRelaxed ? 2 : 1));
      this.fuel = Math.max(0, this.fuel - perSec * (0.12 + c.throttle * 1.45) * dt);
      if (this.fuel <= 0) { this.engineOn = false; }
    }
    const lowFuel = this.fuelFrac < 0.05 && this.fuel > 0;
    if (lowFuel && this.engineOn && Math.random() < dt * 0.6) this.sputterT = 0.25;
    this.sputterT = Math.max(0, this.sputterT - dt);
    // power by damage
    const powerMul = (st === 'pristine' ? 1 : st === 'dented' ? 0.95 : st === 'damaged' ? 0.75 : st === 'critical' ? 0.5 : st === 'fire' ? 0.4 : 0) * (0.55 + 0.45 * Math.min(1, this.condition / 40));
    const topMul = st === 'pristine' ? 1 : st === 'dented' ? 0.95 : st === 'damaged' ? 0.8 : 0.5;
    const top = this.spec.topSpeed * topMul;
    let engineF = 0, brakeF = 0;
    const maxF = this.spec.mass * 5.6 * this.spec.engine * powerMul; // N
    const live = this.engineOn && this.sputterT <= 0;
    if (this.snowedIn) {
      if (abs < 0.8) brakeF = Math.max(brakeF, 260);
      engineF *= 0.08;
    }
    if (c.throttle > 0.02 && live && !this.snowedIn) {
      if (this.speed < -0.5 && c.throttle > 0) brakeF = 240 * c.throttle * (this.spec.mass / 1450);
      else engineF = maxF * c.throttle * Math.max(0, 1 - Math.pow(Math.max(0, this.speed) / top, 3));
    }
    if (c.brake > 0.02 && !this.snowedIn) {
      if (this.speed > 1.0) brakeF = Math.max(brakeF, 240 * c.brake * this.spec.brake * (this.spec.mass / 1450));
      else if (live) engineF = -maxF * 0.52 * c.brake * Math.max(0, 1 - Math.max(0, -this.speed) / 9);
    }
    if (!driving) brakeF = Math.max(brakeF, 40);
    if (!driving && abs < 0.3) brakeF = 120;
    // steering: responsive low-speed lock, stable high-speed curve
    const maxSteer = 0.64 * this.spec.steer / (1 + abs / 15);
    const pull = (this.flats[0] ? 1 : 0) - (this.flats[1] ? 1 : 0);
    this.steer += (THREE.MathUtils.clamp(c.steer + pull * 0.18 * Math.min(1, abs / 8), -1, 1) * maxSteer - this.steer) * Math.min(1, dt * 7.5);
    const gr = 1.75 * grip * this.spec.grip;
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      this.ctrl.setWheelSteering(i, front ? this.steer : 0);
      this.ctrl.setWheelEngineForce(i, front ? 0 : engineF / 2);
      let b = brakeF / 4 * (front ? 1.2 : 0.8);
      if (!front && c.handbrake > 0.1) b = 68 * c.handbrake;
      this.ctrl.setWheelBrake(i, b);
      this.ctrl.setWheelFrictionSlip(i, gr * (!front && c.handbrake > 0.1 ? 0.52 : 1) * (this.flats[i] ? 0.45 : 1));
      this.ctrl.setWheelSuspensionRestLength(i, this.flats[i] ? REST - 0.1 : REST);
      this.ctrl.setWheelSideFrictionStiffness(i, !front && c.handbrake > 0.1 ? 0.45 : 1.05);
    }
    // aerodynamic drag + rolling resistance
    if (abs > 0.1) {
      const drag = 0.42 * abs * abs + 80;
      const hv = new THREE.Vector3(vel.x, 0, vel.z).normalize();
      this.body.resetForces(true);
      this.body.addForce({ x: -hv.x * drag, y: 0, z: -hv.z * drag }, true);
      // anti-roll helper: push down a little at speed for a planted feel
      this.body.addForce({ x: 0, y: -abs * 25, z: 0 }, true);
    } else this.body.resetForces(true);
    this.ctrl.updateVehicle(dt, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(G_CAR, G_STATIC | G_CAR), (col) => col.parent()?.handle !== this.body.handle);
    // fire countdown
    if (this.fireT > 0) { this.fireT -= dt; if (this.fireT <= 0) this.explode(); }
    // rpm (for audio): fake 3-speed gearbox
    const ratio = Math.max(0, abs) / top;
    const gear = ratio < 0.3 ? 0 : ratio < 0.62 ? 1 : 2;
    const gearLo = [0, 0.3, 0.62][gear], gearHi = [0.3, 0.62, 1.05][gear];
    const target = this.engineOn ? 0.15 + 0.85 * ((ratio - gearLo) / (gearHi - gearLo)) * (0.6 + 0.4 * c.throttle) + (abs < 1 ? c.throttle * 0.5 : 0) : 0;
    this.rpm += (Math.min(1, target) - this.rpm) * Math.min(1, dt * 8);
    this.syncVisual(dt);
  }

  applyDamage(d: number) {
    if (this.exploded) return;
    const before = this.engine;
    this.engine = Math.max(0, this.engine - d);
    if (this.engine < 10 && before >= 10 && this.fireT <= 0) { if (Math.random() < 0.5) this.fireT = 8; }
    else if (this.engine < 10 && d > 6 && this.fireT <= 0 && Math.random() < 0.2) this.fireT = 8;
    if (this.engine <= 0 && this.fireT <= 0 && d > 10 && Math.random() < 0.5) this.fireT = 4;
  }

  explode() {
    if (this.exploded) return;
    this.exploded = true; this.engine = 0; this.engineOn = false; this.fireT = 0;
    this.model.paint.color.setHex(0x161412); this.model.paint.roughness = 0.95; this.model.paint.metalness = 0.1;
    this.body.applyImpulse({ x: (Math.random() - 0.5) * 2000, y: this.spec.mass * 5, z: (Math.random() - 0.5) * 2000 }, true);
    this.body.applyTorqueImpulse({ x: (Math.random() - 0.5) * 3000, y: 0, z: (Math.random() - 0.5) * 3000 }, true);
    this.onExplode(this);
  }

  service() { this.condition = 100; this.temp = 0.35; this.overheated = false; }
  fixTires() { this.flats = [false, false, false, false]; }
  repair() { this.engine = 100; this.fireT = 0; this.exploded = false; this.stallT = 0; const p = this.model.body.geometry.getAttribute('position') as THREE.BufferAttribute; (p.array as Float32Array).set(this.model.basePositions); p.needsUpdate = true; this.model.body.geometry.computeVertexNormals(); this.model.paint.color.setHex(this.color); this.model.cockpit.setPaintColor(this.color); }
  respray(color: number) { this.color = color; this.model.paint.color.setHex(color); this.model.cockpit.setPaintColor(color); }

  /** Push body vertices near the impact side inward. dirLocalWorld: world direction of the blow. */
  private dent(dirWorld: THREE.Vector3, amount: number) {
    const inv = this.quat.clone().invert();
    const d = dirWorld.clone().applyQuaternion(inv);
    d.y = 0; if (d.lengthSq() < 1e-4) return; d.normalize();
    const pos = this.model.body.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const hl = this.spec.length / 2;
    const center = new THREE.Vector3(d.x * 0.95, 0.7, d.z * hl);
    for (let i = 0; i < arr.length; i += 3) {
      const vx = arr[i], vy = arr[i + 1], vz = arr[i + 2];
      const dist = Math.hypot(vx - center.x, (vy - center.y) * 1.5, vz - center.z);
      if (dist < 1.0) { const k = (1 - dist) * amount * (0.6 + Math.random() * 0.4); arr[i] -= d.x * k; arr[i + 2] -= d.z * k; arr[i + 1] -= k * 0.25; }
    }
    pos.needsUpdate = true;
    this.model.body.geometry.computeVertexNormals();
  }

  // ---- render interpolation between fixed 60 Hz physics steps (removes judder at 75/90/120/144 Hz
  // and whenever the frame rate drifts off 60) ----
  private prevT = new THREE.Vector3(); private prevQ = new THREE.Quaternion(); private hasPrev = false;
  snapshot() { const t = this.body.translation(), r = this.body.rotation(); this.prevT.set(t.x, t.y, t.z); this.prevQ.set(r.x, r.y, r.z, r.w); this.hasPrev = true; }
  interpolate(alpha: number) {
    if (!this.hasPrev) return;
    const t = this.body.translation(), r = this.body.rotation();
    _iT.set(t.x, t.y, t.z); _iQ.set(r.x, r.y, r.z, r.w);
    if (_iT.distanceToSquared(this.prevT) > 4) { this.hasPrev = false; return; } // teleported
    this.pos.copy(this.prevT).lerp(_iT, alpha); this.quat.copy(this.prevQ).slerp(_iQ, alpha);
    const g = this.model.group;
    g.quaternion.copy(this.quat);
    _iO.set(0, -this.spec.bodyY, 0).applyQuaternion(this.quat);
    g.position.copy(this.pos).add(_iO);
  }

  syncVisual(dt: number) {
    const t = this.body.translation(), r = this.body.rotation();
    const g = this.model.group;
    const BODY_Y = this.spec.bodyY;
    g.quaternion.set(r.x, r.y, r.z, r.w);
    const off = new THREE.Vector3(0, -BODY_Y, 0).applyQuaternion(g.quaternion);
    g.position.set(t.x + off.x, t.y + off.y, t.z + off.z);
    for (let i = 0; i < 4; i++) {
      const w = this.model.wheels[i];
      const sl = this.ctrl.wheelSuspensionLength(i) ?? REST;
      w.position.y = BODY_Y + CONN_Y - sl + (this.flats[i] ? 0.06 : 0);
      w.scale.y = this.flats[i] ? 0.8 : 1;
      w.rotation.y = this.ctrl.wheelSteering(i) ?? 0;
      const spin = w.children[0];
      spin.rotation.x = this.ctrl.wheelRotation(i) ?? 0;
    }
    // Smooth door & trunk hinge animations
    const sp = Math.min(1, (dt || 0.016) * 8);
    this.doorLAngle += (this.doorLTarget - this.doorLAngle) * sp;
    this.doorRAngle += (this.doorRTarget - this.doorRAngle) * sp;
    this.trunkAngle += (this.trunkTarget - this.trunkAngle) * Math.min(1, (dt || 0.016) * 6.5);
    this.model.doorL.rotation.y = -this.doorLAngle;
    this.model.doorR.rotation.y = this.doorRAngle;
    this.model.trunk.rotation.x = this.trunkAngle;
    this.model.cockpit.trunkLampMat.emissiveIntensity = this.trunkAngle > 0.12 ? 2.4 : 0;

    // Spin the sculpted 1950s steering wheel cleanly with steering angle!
    this.model.cockpit.wheelPivot.rotation.z = -this.steer * 3.4;

    // Lights & volumetric night headlight cones
    const headOn = this.headlights && this.engine > 0;
    this.model.tailMat.emissiveIntensity = (this.controls.brake > 0.1 && this.speed > 0.5 ? 2.8 : 0) + (headOn ? 1.45 : 0.45);
    this.model.headMat.emissiveIntensity = headOn ? (this.isFP ? 0.65 : 2.1) : 0.15;
    this.model.beamL.visible = headOn;
    this.model.beamR.visible = headOn;
    if (this.model.beacon) this.model.beacon.emissiveIntensity = this.sirenOn ? (Math.sin(performance.now() * 0.02) > 0 ? 4.5 : 0.3) : 0;
  }

  private vapAcc = 0;
  private skidAcc = 0;
  /** Emit smoke/fire particles per damage state, overheating steam, cold exhaust vapour, and tire drift smoke. */
  emitEffects(dt: number, smoke: (p: THREE.Vector3, v: THREE.Vector3, black: boolean) => void, fire: (p: THREE.Vector3, v: THREE.Vector3) => void, cold = false, vapour?: (p: THREE.Vector3, v: THREE.Vector3) => void) {
    const st = this.damageState;
    // Tire smoke when drifting / braking hard
    const lv = this.body.linvel();
    const f = this.forward;
    const lat = Math.abs(lv.x * f.z - lv.z * f.x);
    const drifting = (lat > 2.8 || (this.controls.handbrake > 0.5 && Math.abs(this.speed) > 5.5)) && Math.abs(this.speed) > 2;
    if (drifting && vapour) {
      this.skidAcc += dt * 28;
      while (this.skidAcc > 1) {
        this.skidAcc -= 1;
        for (const wi of [2, 3]) {
          const wp = this.model.wheels[wi].position.clone().setY(0.08).applyQuaternion(this.quat).add(this.model.group.position);
          vapour(wp, new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.55 + Math.random() * 0.4, (Math.random() - 0.5) * 0.8));
        }
      }
    }
    if (vapour && this.engineOn && (cold || this.temp < 0.25)) {
      this.vapAcc += dt * (4 + this.controls.throttle * 10);
      const ex = this.model.exhaust.clone().applyQuaternion(this.quat).add(this.model.group.position);
      const back = this.forward.multiplyScalar(-0.6 - this.controls.throttle);
      while (this.vapAcc > 1) { this.vapAcc -= 1; vapour(ex, back.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 0.3))); }
    }
    const steam = this.overheated || this.temp > 0.9;
    if ((st === 'pristine' || st === 'dented') && !steam) return;
    this.smokeAcc += dt * (steam && (st === 'pristine' || st === 'dented') ? 14 : st === 'damaged' ? 10 : st === 'critical' ? 18 : 26);
    const hood = this.model.hoodPoint.clone().applyQuaternion(this.quat).add(this.model.group.position);
    while (this.smokeAcc > 1) {
      this.smokeAcc -= 1;
      const v = new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.2 + Math.random(), (Math.random() - 0.5) * 0.6);
      if (steam && (st === 'pristine' || st === 'dented' || st === 'damaged')) { smoke(hood, v, false); continue; }
      if (st === 'wrecked' && !this.exploded) { smoke(hood, v.multiplyScalar(0.6), false); continue; }
      smoke(hood, v, st !== 'damaged');
      if (st === 'fire' || (this.exploded && Math.random() < 0.6)) fire(hood.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.1, (Math.random() - 0.5) * 0.8)), new THREE.Vector3(0, 1.5 + Math.random(), 0));
    }
  }

  /** Door handle standing position in world space (driver side = +1, passenger = -1). */
  doorPos(side = 1) {
    const zMid = (this.model.cabin.doorZFront + this.model.cabin.doorZRear) * 0.5;
    return new THREE.Vector3(side * (this.spec.width / 2 + 0.58), 0, zMid).applyQuaternion(this.quat).add(this.pos).setY(this.pos.y - this.spec.bodyY + 0.05);
  }
  /** Standing position right behind the rear trunk bumper in world space. */
  trunkPos() {
    return new THREE.Vector3(0, 0, -(this.spec.length / 2 + 0.65)).applyQuaternion(this.quat).add(this.pos).setY(this.pos.y - this.spec.bodyY + 0.05);
  }
  /** Driver eye in chassis (body) space, for the cockpit camera. */
  eyeLocal() { return this.spec.seat.clone().setY(this.spec.seat.y - this.spec.bodyY); }
  seatWorld(side = 1) {
    return new THREE.Vector3(side * this.spec.seat.x, this.spec.seat.y - this.spec.bodyY, this.spec.seat.z).applyQuaternion(this.quat).add(this.pos);
  }

  /** Move the car instantly (missions, saves, tests). */
  teleport(p: THREE.Vector3, heading?: number) {
    const BODY_Y = this.spec.bodyY;
    const q = heading === undefined ? this.quat.clone() : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    this.body.setTranslation({ x: p.x, y: p.y + BODY_Y + 0.05, z: p.z }, true);
    this.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.pos.set(p.x, p.y + BODY_Y + 0.05, p.z); this.quat.copy(q); this.prevVel.set(0, 0, 0);
    this.syncVisual(0);
  }

  setEnabled(on: boolean) { this.body.setEnabled(on); this.model.group.visible = on; }
  dispose(scene: THREE.Scene) {
    scene.remove(this.model.group);
    probeMaterials.delete(this.model.paint); this.model.paint.dispose();
    probeMaterials.delete(this.model.glassMat); this.model.glassMat.dispose();
    this.model.cockpit.dispose();
    this.model.body.geometry.dispose();
    this.phys.world.removeVehicleController(this.ctrl);
    this.phys.world.removeRigidBody(this.body);
  }
}
const _iT = new THREE.Vector3(), _iQ = new THREE.Quaternion(), _iO = new THREE.Vector3();
