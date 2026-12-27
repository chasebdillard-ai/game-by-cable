import * as THREE from 'three';
import { CharacterModel, type CharKey, type Anim } from './characters';
import { lerpAngle } from './player';
import type { Rect } from './city';

// Pedestrians, story characters and melee enemies. Movement is kinematic (no rigid bodies);
// they slide out of building footprints, walk sidewalk loops, flee, or fight.
export type Mode = 'walk' | 'idle' | 'flee' | 'fight' | 'down' | 'follow' | 'goto';

export class NPC {
  model: CharacterModel;
  pos = new THREE.Vector3();
  yaw = 0;
  mode: Mode = 'idle';
  /** Pose held while idle and standing still (seated patrons keep sitting, talkers keep talking). */
  holdAnim: Anim | null = null;
  health = 60; maxHealth = 60;
  name = '';
  role: 'civilian' | 'enemy' | 'story' | 'cop' = 'civilian';
  /** Children never spawn in free play; if one is ever present (cutscenes only) it can't be damaged. */
  child = false;
  path: THREE.Vector3[] | null = null; pathIdx = 0; pathDir = 1;
  speed = 0;
  walkSpeed = 1.3;
  fleeFrom = new THREE.Vector3(); fleeT = 0;
  target: THREE.Vector3 | null = null;
  attackCd = 1.5; attackWind = 0;
  downT = 0;
  hitStun = 0;
  idleYaw = 0;
  /** Fixed floor height (indoors); null = follow the street layout. */
  floorY: number | null = null;
  removable = true;
  vel = new THREE.Vector3();
  onAttack: (n: NPC, dmg: number) => void = () => {};
  onShoot: (n: NPC, origin: THREE.Vector3, target: THREE.Vector3, weapon: 'revolver' | 'shotgun' | 'tommy') => void = () => {};
  armed: 'none' | 'revolver' | 'shotgun' | 'tommy' = 'none';
  shootCd = 1.4;
  dead = false;

  constructor(scene: THREE.Scene, key: CharKey, pos: THREE.Vector3, opts: { hat?: boolean; hatStyle?: import('./characters').HatStyle; hatColor?: number; tint?: Record<string, number>; shadow?: boolean; variant?: string; emissiveLift?: number } = {}) {
    const style = opts.hatStyle ?? (opts.hat ? 'fedora' : 'none');
    this.model = new CharacterModel(key, { hat: style !== 'none', hatStyle: style, hatColor: opts.hatColor, castShadow: opts.shadow !== false, variant: opts.variant });
    if (opts.tint) for (const [k, v] of Object.entries(opts.tint)) this.model.setColor(k, v, opts.emissiveLift);
    this.pos.copy(pos);
    this.model.root.position.copy(pos);
    scene.add(this.model.root);
  }

  equip(w: 'none' | 'revolver' | 'shotgun' | 'tommy') {
    this.armed = w;
    this.model.setWeapon(w === 'none' ? 'fists' : w);
  }

  setPath(path: THREE.Vector3[], startIdx: number, dir: number) { this.path = path; this.pathIdx = startIdx; this.pathDir = dir; this.mode = 'walk'; }

  hit(dmg: number, from: THREE.Vector3) {
    if (this.mode === 'down' || this.child) return;
    this.health -= dmg;
    const away = this.pos.clone().sub(from).setY(0).normalize();
    this.vel.addScaledVector(away, 2.2);
    if (this.health <= 0) { this.knockDown(away, 1.8); return; }
    this.hitStun = 0.45;
    this.model.play('Hit', 0.05, 1.4);
    if (this.role === 'civilian') this.flee(from, 8);
  }

  knockDown(away: THREE.Vector3, force = 3) {
    if (this.child) return;
    this.mode = 'down'; this.health = Math.min(this.health, 0); this.dead = true;
    this.vel.copy(away).multiplyScalar(force);
    this.model.setFallDir(away);
    this.model.aimWeight = 0;
    this.model.play('Death', 0.08, 1.2);
    this.downT = 0;
  }

  flee(from: THREE.Vector3, t = 6) { if (this.mode === 'down' || this.role !== 'civilian') return; this.mode = 'flee'; this.fleeFrom.copy(from); this.fleeT = t; }

  update(dt: number, player: THREE.Vector3, rects: Rect[], playerBlocking: boolean, signals?: { canPedCross: (p: THREE.Vector3, d: THREE.Vector3) => boolean }) {
    let desired = new THREE.Vector3();
    let spd = 0;
    this.hitStun = Math.max(0, this.hitStun - dt);
    if (this.mode !== 'fight') this.model.aimWeight = Math.max(0, this.model.aimWeight - dt * 6);
    switch (this.mode) {
      case 'walk': {
        if (!this.path) break;
        const tgt = this.path[this.pathIdx];
        const d = tgt.clone().sub(this.pos).setY(0);
        if (d.length() < 0.6) { this.pathIdx = (this.pathIdx + this.pathDir + this.path.length) % this.path.length; }
        desired = d.normalize(); spd = this.walkSpeed;
        // Obey traffic lights at crosswalk curbs!
        if (signals && !signals.canPedCross(this.pos, desired)) { spd = 0; desired.set(0, 0, 0); break; }
        // keep personal space from the player
        const pd = this.pos.distanceTo(player);
        if (pd < 1.2) desired.add(this.pos.clone().sub(player).setY(0).normalize().multiplyScalar(1.5)).normalize();
        break;
      }
      case 'goto': {
        if (!this.target) break;
        const d = this.target.clone().sub(this.pos).setY(0);
        if (d.length() < 0.5) { this.mode = 'idle'; this.idleYaw = this.yaw; break; }
        desired = d.normalize(); spd = this.walkSpeed;
        break;
      }
      case 'follow': {
        const d = player.clone().sub(this.pos).setY(0);
        if (d.length() > 2.2) { desired = d.normalize(); spd = d.length() > 6 ? 4.5 : 1.6; }
        else this.yaw = lerpAngle(this.yaw, Math.atan2(d.x, d.z), dt * 4);
        break;
      }
      case 'flee': {
        this.fleeT -= dt;
        desired = this.pos.clone().sub(this.fleeFrom).setY(0).normalize(); spd = 4.8;
        if (this.fleeT <= 0) { this.mode = this.path ? 'walk' : 'idle'; }
        break;
      }
      case 'fight': {
        const d = player.clone().sub(this.pos).setY(0);
        const dist = d.length();
        this.yaw = lerpAngle(this.yaw, Math.atan2(d.x, d.z), dt * 8);
        this.attackCd -= dt;
        this.shootCd -= dt;
        if (this.hitStun > 0) break;
        if (this.armed !== 'none' && dist > 3.2 && dist < 36) {
          this.model.aimWeight = Math.min(1, this.model.aimWeight + dt * 8);
          if (dist > 20) { desired = d.normalize(); spd = 2.6; }
          else if (dist < 7.5) { desired = d.normalize().negate(); spd = 1.4; }
          else { desired = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(Math.sin(performance.now() * 0.0012 + this.pos.z) > 0 ? 1 : -1); spd = 0.85; }
          if (this.shootCd <= 0) {
            this.shootCd = this.armed === 'tommy' ? 0.24 + Math.random() * 0.14 : this.armed === 'shotgun' ? 2.1 + Math.random() * 0.9 : 1.2 + Math.random() * 1.1;
            this.model.recoil = 1.0;
            const origin = this.model.muzzleWorldPos(this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 0.55, 1.38, Math.cos(this.yaw) * 0.55)));
            this.onShoot(this, origin, player.clone().add(new THREE.Vector3(0, 1.2, 0)), this.armed);
          }
          break;
        }
        this.model.aimWeight = Math.max(0, this.model.aimWeight - dt * 6);
        if (this.attackWind > 0) {
          this.attackWind -= dt;
          if (this.attackWind <= 0 && dist < 1.7) this.onAttack(this, 7 + Math.random() * 6);
          break;
        }
        if (dist > 1.25) { desired = d.normalize(); spd = dist > 4 ? 3.8 : 2.2; }
        else if (dist < 0.8) { desired = d.normalize().negate(); spd = 1.2; }
        else if (this.attackCd <= 0) { this.attackCd = 1.1 + Math.random() * 1.1 + (playerBlocking ? 0.3 : 0); this.attackWind = 0.38; this.model.play('Punch', 0.06, 1.6); }
        else { // circle a little
          desired = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(Math.sin(performance.now() * 0.001 + this.pos.x) > 0 ? 1 : -1); spd = 0.9;
        }
        break;
      }
      case 'down': {
        this.downT += dt;
        break;
      }
      case 'idle': {
        this.yaw = lerpAngle(this.yaw, this.idleYaw, dt * 3);
        break;
      }
    }
    // integrate
    if (spd > 0 && desired.lengthSq() > 0) {
      this.speed += (spd - this.speed) * Math.min(1, dt * 5);
      if (this.mode !== 'fight' || this.attackWind <= 0) this.yaw = lerpAngle(this.yaw, Math.atan2(desired.x, desired.z), Math.min(1, dt * 7));
      this.pos.addScaledVector(desired, this.speed * dt);
    } else this.speed *= Math.max(0, 1 - dt * 8);
    if (this.vel.lengthSq() > 0.001) { this.pos.addScaledVector(this.vel, dt); this.vel.multiplyScalar(Math.max(0, 1 - dt * 4)); }
    // stay out of buildings
    for (const r of rects) {
      if (this.pos.x > r.x0 - 0.3 && this.pos.x < r.x1 + 0.3 && this.pos.z > r.z0 - 0.3 && this.pos.z < r.z1 + 0.3) {
        const dx0 = this.pos.x - (r.x0 - 0.3), dx1 = r.x1 + 0.3 - this.pos.x, dz0 = this.pos.z - (r.z0 - 0.3), dz1 = r.z1 + 0.3 - this.pos.z;
        const m = Math.min(dx0, dx1, dz0, dz1);
        if (m === dx0) this.pos.x = r.x0 - 0.3; else if (m === dx1) this.pos.x = r.x1 + 0.3; else if (m === dz0) this.pos.z = r.z0 - 0.3; else this.pos.z = r.z1 + 0.3;
      }
    }
    // ground height: sidewalks are 0.15, roads 0
    this.pos.y = this.floorY ?? groundHeight(this.pos.x, this.pos.z);
    // animation
    if (this.mode !== 'down' && !this.model.busy) {
      if (this.speed < 0.2) this.model.play(this.mode === 'idle' && this.holdAnim ? this.holdAnim : 'Idle', 0.25);
      else if (this.speed < 2.5) { this.model.play('Walk', 0.25); this.model.setSpeedScale(this.speed / 1.4); }
      else { this.model.play('Run', 0.2); this.model.setSpeedScale(this.speed / 5); }
    }
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.yaw;
    this.model.update(dt);
  }

  dispose(scene: THREE.Scene) { scene.remove(this.model.root); }
}

// Simple ground lookup matching the expanded Porto Vero city layout (sidewalk slabs are raised 0.15 m).
import { XS, ZS, RW, WORLD } from './city';
const ALL_ROADS_X = [...XS, -280, -210, 180, 260];
const ALL_ROADS_Z = [...ZS, -240, -180];
export function groundHeight(x: number, z: number): number {
  if (z > ZS[3] + RW) {
    if (z > WORLD.z1 && x > -66 && x < -54) return 0.35;
    if (z > WORLD.z1 && ((x > 160 && x < 172) || (x > 215 && x < 227))) return 0.35;
    return 0;
  }
  for (const sx of ALL_ROADS_X) if (Math.abs(x - sx) < RW) return 0;
  for (const sz of ALL_ROADS_Z) if (Math.abs(z - sz) < RW) return 0;
  if (x > 38.5 && x < 66 && z > 48.5 && z < 70) return 0.17;
  return 0.15;
}
