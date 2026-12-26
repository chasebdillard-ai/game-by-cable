import * as THREE from 'three';
import { RAPIER, groups, G_PLAYER, G_STATIC, G_CAR, G_NPC, G_PROP, type Physics } from './physics';
import { CharacterModel } from './characters';
import type { Input } from './input';

// Renzo on foot: kinematic character controller with walk / jog / sprint, stamina, jump and melee.
export const SPEED = { walk: 1.4, jog: 3.6, sprint: 6.2 };

export class Player {
  model: CharacterModel;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  ctrl: RAPIER.KinematicCharacterController;
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  yaw = 0;
  vy = 0;
  grounded = true;
  health = 100; maxHealth = 100;
  stamina = 100; private staminaCd = 0;
  speed = 0;
  blocking = false;
  inCover = false;
  coverNormal = new THREE.Vector3(0, 0, 1);
  coverPeeking = false;
  dead = false;
  inVehicle = false;
  hidden = false;
  punchT = 0; punchHitPending = false; combo = 0; private comboT = 0;
  hurtCd = 0;
  onPunch: (dmg: number, origin: THREE.Vector3, dir: THREE.Vector3) => void = () => {};
  onFootstep: (run: boolean) => void = () => {};
  private stepPhase = 0;
  lastSafe = new THREE.Vector3();

  constructor(private phys: Physics, scene: THREE.Scene, start: THREE.Vector3) {
    this.model = new CharacterModel('Renzo', { hat: true });
    this.applyOutfit('charcoal');
    scene.add(this.model.root);
    const w = phys.world;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(start.x, start.y + 0.95, start.z));
    this.collider = w.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.32).setCollisionGroups(groups(G_PLAYER, G_STATIC)), this.body);
    this.ctrl = w.createCharacterController(0.03);
    this.ctrl.setUp({ x: 0, y: 1, z: 0 });
    this.ctrl.enableAutostep(0.4, 0.2, false);
    this.ctrl.enableSnapToGround(0.4);
    this.ctrl.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.ctrl.setApplyImpulsesToDynamicBodies(true);
    this.ctrl.setCharacterMass(80);
    this.pos.copy(start);
    this.lastSafe.copy(start);
  }

  applyOutfit(id: string) {
    const o = OUTFITS.find((x) => x.id === id) || OUTFITS[0];
    this.model.setColor('Black', o.suit);
    this.model.setColor('Details', o.detail);
    this.model.setColor('Shirt', o.shirt);
    this.model.setColor('Belt', o.tie);
    if (this.model.hat) this.model.hat.traverse((m) => { const mm = (m as THREE.Mesh).material as THREE.MeshStandardMaterial; if (mm && mm.color && mm.color.getHex() !== 0x111111) mm.color.setHex(o.hat); });
  }

  teleport(p: THREE.Vector3, yaw?: number) {
    this.body.setNextKinematicTranslation({ x: p.x, y: p.y + 0.95, z: p.z });
    this.body.setTranslation({ x: p.x, y: p.y + 0.95, z: p.z }, true);
    this.pos.copy(p); this.vy = 0;
    if (yaw !== undefined) this.yaw = yaw;
    this.model.root.position.copy(p);
  }

  setInVehicle(v: boolean) {
    this.inVehicle = v;
    this.collider.setEnabled(!v);
    this.model.root.visible = !v;
    if (v) this.model.play('Idle', 0);
  }

  damage(amount: number, fromDir?: THREE.Vector3) {
    if (this.dead || this.hurtCd > 0) return 0;
    if (this.blocking) amount *= 0.3;
    this.health = Math.max(0, this.health - amount);
    this.hurtCd = 0.25;
    if (this.health <= 0) { this.dead = true; this.model.play('Death', 0.1); }
    else if (!this.blocking && amount > 4) this.model.play('Hit', 0.05);
    void fromDir;
    return amount;
  }

  private bank = 0;

  update(dt: number, input: Input, camYaw: number, faceCamera: boolean, camPitch = 0) {
    if (this.inVehicle) return;
    this.hurtCd = Math.max(0, this.hurtCd - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    if (this.dead) { this.model.update(dt); return; }
    // tactical cover toggle (C)
    if (input.was('cover') && !this.inVehicle && !this.blocking) {
      if (this.inCover) { this.inCover = false; this.coverPeeking = false; }
      else if (this.tryEnterCover()) { this.model.play('Crouch', 0.12); }
    }
    // desired motion in camera space
    const mx = input.moveX, my = input.moveY;
    const mag = Math.min(1, Math.hypot(mx, my));
    const wantSprint = input.held.sprint && mag > 0.3 && this.stamina > 1 && !this.blocking;
    if (this.inCover && (wantSprint || input.was('jump'))) { this.inCover = false; this.coverPeeking = false; }
    let target = 0;
    if (mag > 0.05) target = mag < 0.55 && input.device !== 'kbm' ? SPEED.walk + (SPEED.jog - SPEED.walk) * (mag / 0.55) * 0.3 : SPEED.jog;
    if (wantSprint) target = SPEED.sprint;
    if (this.blocking) target = Math.min(target, SPEED.walk);
    if (this.inCover) target = Math.min(target, 1.3);
    if (this.punchT > 0) target *= 0.38;
    // stamina
    if (wantSprint && this.speed > 4) { this.stamina = Math.max(0, this.stamina - 12 * dt); this.staminaCd = 1; }
    else { this.staminaCd -= dt; if (this.staminaCd <= 0) this.stamina = Math.min(100, this.stamina + 20 * dt); }
    // weighty acceleration & smooth deceleration
    this.speed += (target - this.speed) * Math.min(1, dt * (target > this.speed ? 6.5 : 10));
    const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    const fwd = new THREE.Vector3(-sin, 0, -cos), right = new THREE.Vector3(cos, 0, -sin);
    const dir = new THREE.Vector3();
    if (mag > 0.05) { dir.addScaledVector(fwd, my).addScaledVector(right, mx).normalize(); }
    if (this.inCover) {
      this.coverPeeking = input.held.aim;
      const tangent = new THREE.Vector3(-this.coverNormal.z, 0, this.coverNormal.x);
      const slide = dir.dot(tangent);
      dir.copy(tangent).multiplyScalar(slide);
      if (Math.abs(slide) < 0.15) dir.set(0, 0, 0);
      const probe = new RAPIER.Ray({ x: this.pos.x, y: this.pos.y + 0.9, z: this.pos.z }, { x: -this.coverNormal.x, y: 0, z: -this.coverNormal.z });
      const stillHit = this.phys.world.castRay(probe, 1.45, true, undefined, groups(0xffff, G_STATIC | G_CAR | G_PROP));
      if (!stillHit) { this.inCover = false; this.coverPeeking = false; }
    }
    const prevYaw = this.yaw;
    if (this.inCover && !this.coverPeeking) { this.yaw = lerpAngle(this.yaw, Math.atan2(this.coverNormal.x, this.coverNormal.z), Math.min(1, dt * 12)); }
    else if (faceCamera || this.coverPeeking) { this.yaw = lerpAngle(this.yaw, camYaw + Math.PI, Math.min(1, dt * 15)); }
    else if (mag > 0.05) { const tYaw = Math.atan2(dir.x, dir.z); this.yaw = lerpAngle(this.yaw, tYaw, Math.min(1, dt * 11)); }
    // subtle athletic body lean into sharp turns while jogging/sprinting
    let dYaw = ((this.yaw - prevYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const wantBank = mag > 0.1 && this.speed > 2.2 ? THREE.MathUtils.clamp(dYaw * 2.2, -0.14, 0.14) : 0;
    this.bank += (wantBank - this.bank) * Math.min(1, dt * 9);

    if (mag > 0.05) {
      const wantVx = dir.x * this.speed, wantVz = dir.z * this.speed;
      this.vel.x += (wantVx - this.vel.x) * Math.min(1, dt * 11);
      this.vel.z += (wantVz - this.vel.z) * Math.min(1, dt * 11);
    } else {
      this.vel.x *= Math.max(0, 1 - dt * 11);
      this.vel.z *= Math.max(0, 1 - dt * 11);
    }
    // jump & gravity
    if (this.grounded && input.was('jump') && this.punchT <= 0) { this.vy = 5.2; this.grounded = false; this.model.play('Jump', 0.08, 1.3); }
    this.vy -= 18 * dt;
    if (this.vy < -30) this.vy = -30;
    const delta = { x: this.vel.x * dt, y: this.vy * dt, z: this.vel.z * dt };
    this.ctrl.computeColliderMovement(this.collider, delta, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(G_STATIC, G_STATIC | G_CAR | G_PROP));
    const m = this.ctrl.computedMovement();
    const t = this.body.translation();
    const nt = { x: t.x + m.x, y: t.y + m.y, z: t.z + m.z };
    this.body.setNextKinematicTranslation(nt);
    const wasGrounded = this.grounded;
    this.grounded = this.ctrl.computedGrounded();
    if (this.grounded && this.vy < 0) { if (!wasGrounded && this.vy < -14) this.damage((-this.vy - 14) * 6); this.vy = -1; }
    this.pos.set(nt.x, nt.y - 0.87, nt.z);
    if (this.grounded && this.pos.y > -0.5) this.lastSafe.copy(this.pos);
    if (this.pos.y < -6) { this.teleport(this.lastSafe.clone().add(new THREE.Vector3(0, 0.5, 0))); }
    // snappy 3-hit boxing / knife combo with subtle forward step-in lunge (melee & close tools)
    const wk = this.model.weaponKind;
    const isGun = wk === 'revolver' || wk === 'shotgun' || wk === 'tommy';
    const isThrow = wk === 'molotov';
    if (!isGun && !isThrow && input.was('attack') && this.punchT <= 0 && !this.blocking && !this.inCover) {
      const isKnife = wk === 'knife';
      const isChloro = wk === 'chloroform';
      this.punchT = isKnife ? 0.34 : isChloro ? 0.56 : 0.50;
      this.punchHitPending = true;
      this.combo = this.comboT > 0 ? (this.combo + 1) % 3 : 0; this.comboT = 1.05;
      this.model.play('Punch', 0.04, isKnife ? 2.15 + this.combo * 0.14 : isChloro ? 1.45 : 1.75 + this.combo * 0.12);
      const lunge = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(isKnife ? 3.0 : isChloro ? 1.4 : 2.4);
      this.vel.x += lunge.x; this.vel.z += lunge.z;
    }
    if (this.punchT > 0) {
      this.punchT -= dt;
      const hitThreshold = wk === 'knife' ? 0.22 : 0.30;
      if (this.punchHitPending && this.punchT < hitThreshold) {
        this.punchHitPending = false;
        const d = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        this.onPunch([10, 18, 28][this.combo], this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), d);
      }
    }
    this.blocking = input.held.aim && this.grounded && !isGun && !isThrow;
    // procedural weapon aim blend
    const wantAim = input.held.aim && (isGun || isThrow) ? 1 : 0;
    this.model.aimWeight += (wantAim - this.model.aimWeight) * Math.min(1, dt * 14);
    this.model.aimPitch = camPitch;
    // animation
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (!this.model.busy || (this.model.current === 'Jump' && this.grounded && this.vy <= 0)) {
      if (this.model.current === 'Jump' && this.grounded) this.model.clearOneShot();
      if (this.inCover && !this.coverPeeking) { this.model.play('Crouch', 0.15); this.model.setSpeedScale(hs > 0.2 ? 0.6 : 1); }
      else if (hs < 0.25) this.model.play('Idle', 0.2);
      else if (hs < 2.6) { this.model.play('Walk', 0.2); this.model.setSpeedScale(hs / 1.5); }
      else { this.model.play('Run', 0.18); this.model.setSpeedScale(hs / 4.8); }
    }
    if (this.grounded && hs > 0.5) { this.stepPhase += dt * hs * 0.75; if (this.stepPhase > 1) { this.stepPhase -= 1; this.onFootstep(hs > 4.5); } }
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.set(0, this.yaw, this.bank);
    this.model.update(dt);
  }

  private tryEnterCover(): boolean {
    let bestD = 1.45;
    let bestNormal: THREE.Vector3 | null = null;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dx = Math.sin(a), dz = Math.cos(a);
      const ray = new RAPIER.Ray({ x: this.pos.x, y: this.pos.y + 0.9, z: this.pos.z }, { x: dx, y: 0, z: dz });
      const hit = this.phys.world.castRayAndGetNormal(ray, 1.45, true, undefined, groups(0xffff, G_STATIC | G_CAR | G_PROP));
      if (hit && hit.timeOfImpact < bestD) {
        bestD = hit.timeOfImpact;
        bestNormal = new THREE.Vector3(hit.normal.x, 0, hit.normal.z).normalize();
      }
    }
    if (!bestNormal) return false;
    this.inCover = true; this.coverPeeking = false; this.coverNormal.copy(bestNormal);
    if (bestD > 0.55) {
      const pull = Math.min(0.45, bestD - 0.5);
      this.teleport(this.pos.clone().addScaledVector(bestNormal, -pull), Math.atan2(bestNormal.x, bestNormal.z));
    }
    return true;
  }

  /** True when crouched behind cover facing the incoming shooter. */
  isProtectedFrom(shooterPos: THREE.Vector3): boolean {
    if (!this.inCover || this.coverPeeking) return false;
    const toShooter = shooterPos.clone().sub(this.pos).setY(0).normalize();
    return toShooter.dot(this.coverNormal.clone().negate()) > 0.25;
  }

  get headPos() { return this.pos.clone().add(new THREE.Vector3(0, this.inCover && !this.coverPeeking ? 1.14 : 1.62, 0)); }
}

export function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export interface Outfit { id: string; name: string; price: number; suit: number; detail: number; shirt: number; tie: number; hat: number; shop?: 'bellini' | 'garment' | 'harbor' }
export const OUTFITS: Outfit[] = [
  { id: 'charcoal', name: 'Charcoal demob suit', price: 0, suit: 0x2b2c2f, detail: 0x1c1c1e, shirt: 0xd9d4c8, tie: 0x5a1a17, hat: 0x2a2522, shop: 'bellini' },
  { id: 'navy', name: 'Navy chalk-stripe', price: 45, suit: 0x1b2333, detail: 0x14181f, shirt: 0xe8e4da, tie: 0x8a6a2a, hat: 0x1d1f26, shop: 'bellini' },
  { id: 'camel', name: 'Camel overcoat & brown felt', price: 80, suit: 0x8a6a45, detail: 0x4a3524, shirt: 0xefe8d6, tie: 0x2c3b2a, hat: 0x5a4030, shop: 'bellini' },
  { id: 'cream', name: 'Cream linen (summer)', price: 60, suit: 0xd8ccb0, detail: 0xb5a88c, shirt: 0xf6f2e8, tie: 0x7a1f1c, hat: 0xcbbf9e, shop: 'bellini' },
  { id: 'overcoat', name: 'Winter wool overcoat', price: 95, suit: 0x242c33, detail: 0x14191e, shirt: 0xc8c2b6, tie: 0x6a201c, hat: 0x1c2026, shop: 'bellini' },
  { id: 'tuxedo', name: 'Alabaster dinner jacket', price: 140, suit: 0xf0ece0, detail: 0x141416, shirt: 0xffffff, tie: 0x111111, hat: 0x141416, shop: 'bellini' },
  { id: 'mechanic', name: 'Valli garage jacket', price: 35, suit: 0x3b4d3e, detail: 0x252e27, shirt: 0xd6d2c6, tie: 0x3b352c, hat: 0x2d382f, shop: 'harbor' },
  { id: 'burgundy', name: 'Garment Mile oxblood tweed', price: 72, suit: 0x4e1f24, detail: 0x261012, shirt: 0xeae2d2, tie: 0xcaa24c, hat: 0x30181a, shop: 'garment' },
  { id: 'olive', name: 'Harbor olive gabardine', price: 68, suit: 0x3f4730, detail: 0x25291c, shirt: 0xede6d5, tie: 0x6e3a20, hat: 0x333824, shop: 'harbor' },
  { id: 'slate', name: 'Midnight slate double-breasted', price: 110, suit: 0x2b3440, detail: 0x171b22, shirt: 0xf4f2ec, tie: 0x821d1a, hat: 0x1e2228, shop: 'garment' },
  { id: 'harbor', name: 'Dockworker peacoat & wool', price: 42, suit: 0x1d2630, detail: 0x10151b, shirt: 0xbcb6aa, tie: 0x242424, hat: 0x1a1e24, shop: 'harbor' },
  { id: 'evening', name: 'Blue Note midnight velvet', price: 165, suit: 0x191624, detail: 0x0e0c14, shirt: 0xfaf8f2, tie: 0xa32638, hat: 0x12101a, shop: 'bellini' },
];
