import * as THREE from 'three';
import type { Game } from './game';
import { WEATHER, type WeatherKind } from './weather';

// Hidden photo mode (for marketing shots and players who like them).
// Toggle: Ctrl+Shift+P on keyboard, or ?photo in the URL. HUD hidden, game paused, free camera.
// Move: WASD, up/down: R/F, look: mouse drag, speed: Shift. Time: [ and ]. Weather: , and . (cycles).
// Field of view: - and =. Exit: Ctrl+Shift+P or Esc.
export class PhotoMode {
  on = false;
  pos = new THREE.Vector3(); yaw = 0; pitch = 0; fov = 55;
  private keys = new Set<string>();
  private drag = false; private lx = 0; private ly = 0;
  private prevState: Game['state'] = 'playing';
  constructor(private g: Game) {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyP') { e.preventDefault(); this.toggle(); return; }
      if (!this.on) return;
      this.keys.add(e.code);
      const env = this.g.env, w = this.g.weather;
      if (e.code === 'BracketLeft') env.timeOfDay = (env.timeOfDay + 23.75) % 24;
      if (e.code === 'BracketRight') env.timeOfDay = (env.timeOfDay + 0.25) % 24;
      if (e.code === 'Comma' || e.code === 'Period') { const ks = Object.keys(WEATHER) as WeatherKind[]; const i = ks.indexOf(w.kind); w.auto = false; w.set(ks[(i + (e.code === 'Comma' ? ks.length - 1 : 1)) % ks.length], true); }
      if (e.code === 'Minus') this.fov = Math.min(100, this.fov + 3);
      if (e.code === 'Equal') this.fov = Math.max(15, this.fov - 3);
      if (e.code === 'Escape') this.toggle();
      e.stopPropagation();
    }, true);
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('mousedown', (e) => { if (this.on) { this.drag = true; this.lx = e.clientX; this.ly = e.clientY; } });
    addEventListener('mouseup', () => (this.drag = false));
    addEventListener('mousemove', (e) => { if (!this.on || !this.drag) return; this.yaw -= (e.clientX - this.lx) * 0.004; this.pitch = THREE.MathUtils.clamp(this.pitch - (e.clientY - this.ly) * 0.004, -1.5, 1.5); this.lx = e.clientX; this.ly = e.clientY; });
  }
  toggle(force?: boolean) {
    const want = force ?? !this.on;
    if (want === this.on) return;
    this.on = want;
    const g = this.g;
    document.getElementById('hud')!.style.visibility = want ? 'hidden' : '';
    document.getElementById('touch')!.style.visibility = want ? 'hidden' : '';
    if (want) {
      this.prevState = g.state === 'paused' ? 'playing' : g.state;
      g.input.unlock(); g.input.enabled = false; g.state = 'paused';
      const c = g.cam.camera; this.pos.copy(c.position);
      const e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ'); this.yaw = e.y; this.pitch = e.x; this.fov = c.fov;
      document.getElementById('pause')!.classList.add('hidden');
    } else { g.state = this.prevState; g.input.enabled = g.state === 'playing'; g.dbgCam = null; }
  }
  /** Set a pose directly (used by the screenshot script). */
  set(p: [number, number, number], look: [number, number, number], fov = 50) {
    this.pos.set(...p); const d = new THREE.Vector3(...look).sub(this.pos).normalize();
    this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.asin(d.y); this.fov = fov;
  }
  update(dt: number) {
    if (!this.on) return;
    const sp = (this.keys.has('ShiftLeft') ? 25 : 6) * dt;
    const f = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (this.keys.has('KeyW')) this.pos.addScaledVector(f, sp); if (this.keys.has('KeyS')) this.pos.addScaledVector(f, -sp);
    if (this.keys.has('KeyD')) this.pos.addScaledVector(r, sp); if (this.keys.has('KeyA')) this.pos.addScaledVector(r, -sp);
    if (this.keys.has('KeyR')) this.pos.y += sp; if (this.keys.has('KeyF')) this.pos.y -= sp;
    const c = this.g.cam.camera;
    c.position.copy(this.pos); c.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    c.fov = this.fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
