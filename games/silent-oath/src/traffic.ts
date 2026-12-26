import * as THREE from 'three';
import { RAPIER, groups, G_CAR, G_PLAYER, G_NPC, G_STATIC, type Physics } from './physics';
import type { Vehicle } from './vehicle';

import type { SignalSystem } from './signals';

// AI drivers: lane-following traffic on loop routes (obeying live traffic lights), and police pursuit.

export function driveLoop(v: Vehicle, phys: Physics, dt: number, obstacles: THREE.Vector3[], speedMul = 1, noBlock = false, signals?: SignalSystem) {
  const t = v.traffic; if (!t) return;
  const loop = t.loop;
  const pos = v.pos;
  let tgt = loop[t.idx];
  const toT = tgt.clone().sub(pos).setY(0);
  if (toT.length() < 6) { t.idx = (t.idx + 1) % loop.length; tgt = loop[t.idx]; }
  // look ahead toward the segment between previous corner and target
  const prev = loop[(t.idx - 1 + loop.length) % loop.length];
  const seg = tgt.clone().sub(prev).setY(0); const segLen = seg.length(); seg.normalize();
  const along = THREE.MathUtils.clamp(pos.clone().sub(prev).dot(seg) + 9, 0, segLen);
  const aim = prev.clone().addScaledVector(seg, along);
  if (segLen - along < 1) aim.copy(tgt);
  const distToCorner = tgt.distanceTo(pos);
  const targetSpeed = (distToCorner < 16 ? 5.5 + (speedMul - 1) * 2.5 : 10.5) * (distToCorner < 16 ? 1 : speedMul);
  steerToward(v, aim, targetSpeed, dt);
  // brake for red/amber traffic signals and obstacles ahead (cars, player, pedestrians)
  const fwd = v.forward;
  let block = false;
  if (signals && !noBlock && !signals.canCarPass(pos, fwd)) block = true;
  if (!block) {
    const hit = phys.world.castRay(new RAPIER.Ray({ x: pos.x + fwd.x * 2.9, y: pos.y + 0.1, z: pos.z + fwd.z * 2.9 }, { x: fwd.x, y: 0, z: fwd.z }), 9 + Math.max(0, v.speed) * 0.6, true, undefined, groups(0xffff, G_CAR | G_PLAYER | G_STATIC | G_NPC), undefined, v.body);
    if (hit) block = true;
  }
  for (const o of obstacles) { const d = o.clone().sub(pos); const ahead = d.dot(fwd); if (ahead > 1 && ahead < 10 && Math.abs(d.dot(new THREE.Vector3(fwd.z, 0, -fwd.x))) < 1.6) block = true; }
  if (block && !noBlock) { v.controls.throttle = 0; v.controls.brake = 1; }
}

export function steerToward(v: Vehicle, aim: THREE.Vector3, targetSpeed: number, dt: number) {
  const pos = v.pos;
  const fwd = v.forward;
  const to = aim.clone().sub(pos).setY(0).normalize();
  // angle from forward to target, positive = target is to the left (+x side when facing +z)
  const cross = fwd.z * to.x - fwd.x * to.z;
  const dot = fwd.x * to.x + fwd.z * to.z;
  const ang = Math.atan2(cross, dot);
  v.controls.steer = THREE.MathUtils.clamp(ang * 2.2, -1, 1);
  const spd = v.speed;
  const want = targetSpeed * (Math.abs(ang) > 0.8 ? 0.5 : 1);
  if (dot < -0.2 && spd < 3) { v.controls.throttle = 0; v.controls.brake = 1; v.controls.steer = -v.controls.steer; } // reverse out of a jam
  else if (spd < want - 0.5) { v.controls.throttle = Math.min(1, (want - spd) * 0.35 + 0.2); v.controls.brake = 0; }
  else if (spd > want + 1.5) { v.controls.throttle = 0; v.controls.brake = 0.6; }
  else { v.controls.throttle = 0.15; v.controls.brake = 0; }
  v.controls.handbrake = 0;
  void dt;
}

/** Police pursuit: coordinated flanking, PIT-maneuver, and box-in tactics based on roleIdx. */
export function drivePursuit(v: Vehicle, target: THREE.Vector3, targetVel: THREE.Vector3, dt: number, stuck: { t: number; rev: number }, roleIdx = 0) {
  const fwd = targetVel.lengthSq() > 4 ? targetVel.clone().setY(0).normalize() : new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const dRaw = target.distanceTo(v.pos);
  const lead = target.clone().addScaledVector(targetVel, roleIdx === 0 ? 0.85 : 0.45);
  if (dRaw > 8 && targetVel.lengthSq() > 9) {
    if (roleIdx === 1) lead.addScaledVector(side, 3.4); // flank left for PIT
    else if (roleIdx === 2) lead.addScaledVector(side, -3.4); // flank right to box in
  }
  const d = lead.distanceTo(v.pos);
  const speed = d > 40 ? 27 : d > 15 ? 19 : Math.max(3, d * 0.92);
  // unstick: if barely moving while throttling, reverse for a second
  if (Math.abs(v.speed) < 0.8 && d > 6) stuck.t += dt; else stuck.t = Math.max(0, stuck.t - dt * 2);
  if (stuck.t > 1.5) { stuck.rev = 1.2; stuck.t = 0; }
  if (stuck.rev > 0) { stuck.rev -= dt; v.controls.throttle = 0; v.controls.brake = 1; v.controls.steer = Math.sin(v.id) > 0 ? 1 : -1; return; }
  steerToward(v, lead, speed, dt);
}
