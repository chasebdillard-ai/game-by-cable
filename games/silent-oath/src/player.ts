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
    // desired motion in camera space
    const mx = input.moveX, my = input.moveY;
    const mag = Math.min(1, Math.hypot(mx, my));
    const wantSprint = input.held.sprint && mag > 0.3 && this.stamina > 1 && !this.blocking;
    let target = 0;
    if (mag > 0.05) target = mag < 0.55 && input.device !== 'kbm' ? SPEED.walk + (SPEED.jog - SPEED.walk) * (mag / 0.55) * 0.3 : SPEED.jog;
    if (wantSprint) target = SPEED.sprint;
    if (this.blocking) target = Math.min(target, SPEED.walk);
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
    const prevYaw = this.yaw;
    if (faceCamera) { this.yaw = lerpAngle(this.yaw, camYaw + Math.PI, Math.min(1, dt * 15)); }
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
    // snappy 3-hit boxing combo with subtle forward step-in lunge
    if (input.was('attack') && this.punchT <= 0 && !this.blocking) {
      this.punchT = 0.50; this.punchHitPending = true;
      this.combo = this.comboT > 0 ? (this.combo + 1) % 3 : 0; this.comboT = 1.05;
      this.model.play('Punch', 0.05, 1.75 + this.combo * 0.12);
      const lunge = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(2.4);
      this.vel.x += lunge.x; this.vel.z += lunge.z;
    }
    if (this.punchT > 0) {
      this.punchT -= dt;
      if (this.punchHitPending && this.punchT < 0.30) {
        this.punchHitPending = false;
        const d = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        this.onPunch([10, 18, 28][this.combo], this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), d);
      }
    }
    this.blocking = input.held.aim && this.grounded;
    // procedural weapon aim blend
    const wantAim = input.held.aim && this.model.weaponKind === 'revolver' ? 1 : 0;
    this.model.aimWeight += (wantAim - this.model.aimWeight) * Math.min(1, dt * 14);
    this.model.aimPitch = camPitch;
    // animation
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (!this.model.busy || (this.model.current === 'Jump' && this.grounded && this.vy <= 0)) {
      if (this.model.current === 'Jump' && this.grounded) this.model.clearOneShot();
      if (hs < 0.25) this.model.play('Idle', 0.2);
      else if (hs < 2.6) { this.model.play('Walk', 0.2); this.model.setSpeedScale(hs / 1.5); }
      else { this.model.play('Run', 0.18); this.model.setSpeedScale(hs / 4.8); }
    }
    if (this.grounded && hs > 0.5) { this.stepPhase += dt * hs * 0.75; if (this.stepPhase > 1) { this.stepPhase -= 1; this.onFootstep(hs > 4.5); } }
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.set(0, this.yaw, this.bank);
    this.model.update(dt);
  }

  get headPos() { return this.pos.clone().add(new THREE.Vector3(0, 1.62, 0)); }
}

export function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export interface Outfit { id: string; name: string; price: number; suit: number; detail: number; shirt: number; tie: number; hat: number }
export const OUTFITS: Outfit[] = [
  { id: 'charcoal', name: 'Charcoal demob suit', price: 0, suit: 0x2b2c2f, detail: 0x1c1c1e, shirt: 0xd9d4c8, tie: 0x5a1a17, hat: 0x2a2522 },
  { id: 'navy', name: 'Navy chalk-stripe', price: 45, suit: 0x1b2333, detail: 0x14181f, shirt: 0xe8e4da, tie: 0x8a6a2a, hat: 0x1d1f26 },
  { id: 'camel', name: 'Camel overcoat & brown felt', price: 80, suit: 0x8a6a45, detail: 0x4a3524, shirt: 0xefe8d6, tie: 0x2c3b2a, hat: 0x5a4030 },
  { id: 'cream', name: 'Cream linen (summer)', price: 60, suit: 0xd8ccb0, detail: 0xb5a88c, shirt: 0xf6f2e8, tie: 0x7a1f1c, hat: 0xcbbf9e },
];
