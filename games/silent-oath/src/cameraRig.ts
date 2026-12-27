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

  private tpSmoothPos = new THREE.Vector3();
  private tpSmoothInit = false;
  private bobT = 0;

  /** On foot. head = eye position, body = character root. */
  updateFoot(dt: number, lookX: number, lookY: number, head: THREE.Vector3, aiming: boolean, exclude: RAPIER.Collider | null, moveSpeed = 0) {
    this.yaw -= lookX; this.pitch -= lookY;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.35, 1.25);
    const target = this.footView === 'tp' ? 1 : 0;
    this.blend += (target - this.blend) * Math.min(1, dt / 0.12);
    if (Math.abs(this.blend - target) < 0.01) this.blend = target;
    this.aimZoom += ((aiming ? 1 : 0) - this.aimZoom) * Math.min(1, dt * 11);
    const fwd = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    // Subtle organic footsteps head-bob in FP
    if (moveSpeed > 0.3) this.bobT += dt * (moveSpeed > 4.2 ? 12.5 : 8.5);
    const bobY = moveSpeed > 0.3 ? Math.sin(this.bobT) * (moveSpeed > 4.2 ? 0.035 : 0.018) * (1 - this.blend) : 0;
    // FP eye: slightly forward of head so face/hat never clip
    const fpPos = head.clone().add(new THREE.Vector3(0, bobY, 0)).addScaledVector(new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), 0.16);
    // TP: cinematic GTA-style over-the-right-shoulder framing with smooth spring lag
    const pivot = head.clone().add(new THREE.Vector3(0, 0.08, 0)).addScaledVector(right, 0.48 - this.aimZoom * 0.06);
    const d = this.dist * (1 - this.aimZoom * 0.46);
    let tpTarget = pivot.clone().addScaledVector(fwd, -d);
    tpTarget = this.collide(pivot, tpTarget, exclude);
    if (!this.tpSmoothInit || this.tpSmoothPos.distanceToSquared(tpTarget) > 25) {
      this.tpSmoothPos.copy(tpTarget); this.tpSmoothInit = true;
    } else {
      this.tpSmoothPos.lerp(tpTarget, Math.min(1, dt * 15));
    }
    this.pos.lerpVectors(fpPos, this.tpSmoothPos, this.blend);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.pos.clone().add(fwd));
    this.camera.fov = THREE.MathUtils.lerp(this.fovFP, this.fovTP, this.blend) - this.aimZoom * 14;
    this.applyShake(dt);
    this.camera.updateProjectionMatrix();
  }

  /** In a vehicle. chassis = car transform; seat = driver eye offset in car space. */
  updateCar(dt: number, lookX: number, lookY: number, carPos: THREE.Vector3, carQuat: THREE.Quaternion, speed: number, seat: THREE.Vector3, lookBack: boolean, exclude: RAPIER.RigidBody | null) {
    const target = this.carView === 'tp' ? 1 : 0;
    this.blend += (target - this.blend) * Math.min(1, dt / 0.12);
    if (Math.abs(this.blend - target) < 0.01) this.blend = target;
    const carYaw = new THREE.Euler().setFromQuaternion(carQuat, 'YXZ').y;
    if (Math.abs(lookX) + Math.abs(lookY) > 0.0005) { this.carLookT = 2.0; this.carYawOff -= lookX; this.pitch -= lookY; }
    else { this.carLookT -= dt; if (this.carLookT <= 0) { this.carYawOff *= Math.max(0, 1 - dt * 2.2); this.pitch += (-0.09 - this.pitch) * Math.min(1, dt * 1.9); } }
    this.carYawOff = THREE.MathUtils.clamp(this.carYawOff, -2.5, 2.5);
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.75, 0.65);
    const yaw = carYaw + Math.PI + this.carYawOff + (lookBack ? Math.PI : 0);
    this.yaw = yaw;
    const fwd = new THREE.Vector3(-Math.sin(yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(yaw) * Math.cos(this.pitch));

    // FP cockpit: locked to driver seat with realistic road vibration & clear view over gauges, twin vents & live mirror
    const vibe = Math.min(1, Math.abs(speed) / 25) * 0.0045;
    const fpPos = seat.clone().add(new THREE.Vector3(0, 0.032 + Math.sin(performance.now() * 0.032) * vibe, 0.065)).applyQuaternion(carQuat).add(carPos);
    // In FP, rotate look vector gently by car's pitch/roll so hills & suspension dips feel real inside the cabin
    const localYaw = this.carYawOff + (lookBack ? Math.PI : 0);
    const localDir = new THREE.Vector3(
      Math.sin(localYaw) * Math.cos(this.pitch),
      Math.sin(this.pitch) - 0.11,
      Math.cos(localYaw) * Math.cos(this.pitch),
    ).applyQuaternion(carQuat);
    const fpLook = fpPos.clone().add(localDir.multiplyScalar(6));

    // TP chase: low-slung cinematic hero follow framing full car rear, ruby tail-lamps, license plate & golden horizon ahead
    const pull = 1 + Math.min(1, Math.abs(speed) / 28) * 0.16;
    const aheadLead = Math.min(1.5, Math.max(0, speed * 0.06));
    const pivot = carPos.clone().add(new THREE.Vector3(0, 1.16, 0)).addScaledVector(fwd, aheadLead);
    let tpTarget = pivot.clone().addScaledVector(fwd, -6.15 * pull).add(new THREE.Vector3(0, 0.36, 0));
    tpTarget = this.collideBody(pivot, tpTarget, exclude);
    if (!this.tpSmoothInit || this.tpSmoothPos.distanceToSquared(tpTarget) > 40) {
      this.tpSmoothPos.copy(tpTarget); this.tpSmoothInit = true;
    } else {
      this.tpSmoothPos.lerp(tpTarget, Math.min(1, dt * 10));
    }
    this.pos.lerpVectors(fpPos, this.tpSmoothPos, this.blend);
    this.camera.position.copy(this.pos);
    const look = new THREE.Vector3().lerpVectors(fpLook, pivot.clone().add(new THREE.Vector3(0, 0.16, 0)).addScaledVector(fwd, 5.8), this.blend);
    this.camera.lookAt(look);
    this.camera.fov = THREE.MathUtils.lerp(66, 58, this.blend) + Math.min(10, Math.abs(speed) * 0.24);
    this.applyShake(dt);
    this.camera.updateProjectionMatrix();
  }

  private applyShake(dt: number) {
    if (this.shake > 0) {
      const s = this.shake * 0.065;
      this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s));
      this.shake = Math.max(0, this.shake - dt * 2.8);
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
