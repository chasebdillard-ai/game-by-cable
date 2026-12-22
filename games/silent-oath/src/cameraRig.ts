import * as THREE from 'three';
import { RAPIER, groups, G_STATIC, G_CAR, type Physics } from './physics';

// First- and third-person camera, on foot and in vehicles, with a 0.25 s blend,
// spring-arm collision, separate view preferences per context, and head-look recentring in cars.
export type View = 'fp' | 'tp';

export class CameraRig {
  camera: THREE.PerspectiveCamera;
  yaw = Math.PI; pitch = -0.12;
  footView: View = 'tp'; carView: View = 'tp';
  blend = 1; // 0 = fp, 1 = tp
  fovFP = 75; fovTP = 65;
  private dist = 3.4;
  private carLookT = 0;
  private carYawOff = 0;
  private pos = new THREE.Vector3();
  private shake = 0;
  aimZoom = 0;

  constructor(private phys: Physics, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(65, aspect, 0.08, 5200);
  }

  toggle(inCar: boolean) {
    if (inCar) this.carView = this.carView === 'fp' ? 'tp' : 'fp';
    else this.footView = this.footView === 'fp' ? 'tp' : 'fp';
  }
  view(inCar: boolean): View { return inCar ? this.carView : this.footView; }
  addShake(v: number) { this.shake = Math.min(1, this.shake + v); }

  /** On foot. head = eye position, body = character root. */
  updateFoot(dt: number, lookX: number, lookY: number, head: THREE.Vector3, aiming: boolean, exclude: RAPIER.Collider | null) {
    this.yaw -= lookX; this.pitch -= lookY;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.35, 1.25);
    const target = this.footView === 'tp' ? 1 : 0;
    this.blend += (target - this.blend) * Math.min(1, dt / 0.08);
    if (Math.abs(this.blend - target) < 0.01) this.blend = target;
    this.aimZoom += ((aiming ? 1 : 0) - this.aimZoom) * Math.min(1, dt * 10);
    const fwd = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    // FP eye: slightly forward of the head so the face never shows
    const fpPos = head.clone().addScaledVector(new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), 0.16);
    // TP: over the right shoulder
    const pivot = head.clone().add(new THREE.Vector3(0, 0.05, 0)).addScaledVector(right, 0.45 - this.aimZoom * 0.05);
    const d = this.dist * (1 - this.aimZoom * 0.45);
    let tpPos = pivot.clone().addScaledVector(fwd, -d);
    tpPos = this.collide(pivot, tpPos, exclude);
    this.pos.lerpVectors(fpPos, tpPos, this.blend);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.pos.clone().add(fwd));
    this.camera.fov = THREE.MathUtils.lerp(this.fovFP, this.fovTP, this.blend) - this.aimZoom * 12;
    this.applyShake(dt);
    this.camera.updateProjectionMatrix();
  }

  /** In a vehicle. chassis = car transform; seat = driver eye offset in car space. */
  updateCar(dt: number, lookX: number, lookY: number, carPos: THREE.Vector3, carQuat: THREE.Quaternion, speed: number, seat: THREE.Vector3, lookBack: boolean, exclude: RAPIER.RigidBody | null) {
    const target = this.carView === 'tp' ? 1 : 0;
    this.blend += (target - this.blend) * Math.min(1, dt / 0.08);
    if (Math.abs(this.blend - target) < 0.01) this.blend = target;
    const carYaw = new THREE.Euler().setFromQuaternion(carQuat, 'YXZ').y;
    if (Math.abs(lookX) + Math.abs(lookY) > 0.0005) { this.carLookT = 1.5; this.carYawOff -= lookX; this.pitch -= lookY; }
    else { this.carLookT -= dt; if (this.carLookT <= 0) { this.carYawOff *= Math.max(0, 1 - dt * 3); this.pitch += (-0.12 - this.pitch) * Math.min(1, dt * 2); } }
    this.carYawOff = THREE.MathUtils.clamp(this.carYawOff, -2.6, 2.6);
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.9, 0.7);
    const yaw = carYaw + Math.PI + this.carYawOff + (lookBack ? Math.PI : 0);
    this.yaw = yaw;
    const fwd = new THREE.Vector3(-Math.sin(yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(yaw) * Math.cos(this.pitch));
    // FP cockpit
    const fpPos = seat.clone().applyQuaternion(carQuat).add(carPos);
    const carFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);
    const fpLook = fpPos.clone().add(new THREE.Vector3(-Math.sin(yaw), Math.sin(this.pitch) * 0.9 - 0.05, -Math.cos(yaw)));
    // TP chase: pulls back 10% at speed
    const pull = 1 + Math.min(1, Math.abs(speed) / 30) * 0.1;
    const pivot = carPos.clone().add(new THREE.Vector3(0, 1.5, 0));
    let tpPos = pivot.clone().addScaledVector(fwd, -6.2 * pull).add(new THREE.Vector3(0, 0.6, 0));
    tpPos = this.collideBody(pivot, tpPos, exclude);
    void carFwd;
    this.pos.lerpVectors(fpPos, tpPos, this.blend);
    this.camera.position.copy(this.pos);
    const look = new THREE.Vector3().lerpVectors(fpLook, pivot.clone().add(new THREE.Vector3(0, 0.1, 0)).addScaledVector(fwd, 4), this.blend);
    this.camera.lookAt(look);
    this.camera.fov = THREE.MathUtils.lerp(this.fovFP, this.fovTP, this.blend) + Math.min(8, Math.abs(speed) * 0.2);
    this.applyShake(dt);
    this.camera.updateProjectionMatrix();
  }

  private applyShake(dt: number) {
    if (this.shake > 0) {
      const s = this.shake * 0.06;
      this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s));
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
  }

  private collide(from: THREE.Vector3, to: THREE.Vector3, exclude: RAPIER.Collider | null) {
    const dir = to.clone().sub(from); const len = dir.length(); dir.normalize();
    const ray = new RAPIER.Ray(from, dir);
    const hit = this.phys.world.castRay(ray, len + 0.25, true, undefined, groups(0xffff, G_STATIC | G_CAR), exclude ?? undefined);
    if (hit) { const t = Math.max(0.3, hit.timeOfImpact - 0.25); return from.clone().addScaledVector(dir, t); }
    return to;
  }
  private collideBody(from: THREE.Vector3, to: THREE.Vector3, exclude: RAPIER.RigidBody | null) {
    const dir = to.clone().sub(from); const len = dir.length(); dir.normalize();
    const ray = new RAPIER.Ray(from, dir);
    const hit = this.phys.world.castRay(ray, len + 0.3, true, undefined, groups(0xffff, G_STATIC), undefined, exclude ?? undefined);
    if (hit) { const t = Math.max(1.0, hit.timeOfImpact - 0.3); return from.clone().addScaledVector(dir, t); }
    return to;
  }
}
