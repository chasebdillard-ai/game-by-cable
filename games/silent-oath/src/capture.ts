import * as THREE from 'three';
import type { Game } from './game';
import { NPC } from './npc';
import type { WeatherKind } from './weather';

// Deterministic capture mode for trailers and stills (?capture=1).
// The page loop stops; a script (Playwright) calls __cap.setup(name) then __cap.frame() once per
// output frame. Each frame advances the game by exactly 1/fps seconds, places the camera on the
// sequence's spline, renders, and returns a JPEG data URL of the canvas. Math.random is seeded in
// main.ts, so the same sequence renders the same frames every time.

type Key = { t: number; p: [number, number, number]; l: [number, number, number]; fov?: number };
interface Seq { name: string; dur: number; setup: (g: Game, c: Capture) => void; cam?: Key[]; follow?: (g: Game, t: number) => Key | null; tick?: (g: Game, t: number, c: Capture) => void }

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function spline(keys: Key[], t: number): Key {
  if (t <= keys[0].t) return keys[0];
  if (t >= keys[keys.length - 1].t) return keys[keys.length - 1];
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
  let u = (t - k1.t) / (k2.t - k1.t); u = u * u * (3 - 2 * u) * 0.35 + u * 0.65; // gentle ease
  const cr = (a: number[], b: number[], c: number[], d: number[]) => a.map((_, j) => { const p0 = a[j], p1 = b[j], p2 = c[j], p3 = d[j]; return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u); }) as [number, number, number];
  return { t, p: cr(k0.p, k1.p, k2.p, k3.p), l: cr(k0.l, k1.l, k2.l, k3.l), fov: (k1.fov ?? 50) + ((k2.fov ?? 50) - (k1.fov ?? 50)) * u };
}

export class Capture {
  fps = 30;
  seq: Seq | null = null;
  t = 0; frameN = 0;
  actors: NPC[] = [];
  constructor(private g: Game) {}

  private world(kind: WeatherKind, time: number) {
    const g = this.g;
    g.weather.auto = false; g.weather.set(kind, true); g.env.timeOfDay = time; g.env.paused = true;
    g.law.clear(''); g.hud.clearDialog();
  }
  private hidePlayer() { const g = this.g; if (g.car) g.exitCar(true); g.player.teleport(V(-60, 0, 119)); g.player.model.root.visible = false; }
  private actor(key: any, at: THREE.Vector3, yaw = 0, hat = false) {
    const n = new NPC(this.g.scene, key, at, { hat, shadow: true }); n.yaw = yaw; n.mode = 'idle'; n.removable = false; this.g.story.push(n); this.actors.push(n); return n;
  }

  sequences(): Record<string, Seq> {
    const g = this.g; const P = g.city.pois;
    const ch = P.church.pos, bk = P.bakery.pos, club = P.club.pos;
    return {
      flyover: { name: 'flyover', dur: 12, setup: () => { this.world('clear', 17.75); this.hidePlayer(); },
        cam: [
          { t: 0, p: [-150, 14, 175], l: [-60, 6, 120], fov: 52 },
          { t: 5, p: [-90, 30, 120], l: [-10, 12, 40], fov: 50 },
          { t: 12, p: [-20, 48, 70], l: [ch.x, 14, ch.z - 20], fov: 46 },
        ] },
      neonRain: { name: 'neonRain', dur: 10, setup: () => { this.world('heavyRain', 22.3); this.hidePlayer(); },
        cam: [
          { t: 0, p: [club.x - 16, 1.5, club.z - 6], l: [club.x, 2.4, club.z + 2], fov: 50 },
          { t: 10, p: [club.x - 5, 1.9, club.z - 7], l: [club.x + 6, 2.6, club.z + 3], fov: 46 },
        ] },
      chase: { name: 'chase', dur: 10, setup: () => {
          this.world('lightRain', 20.8);
          const loop = g.city.trafficLoops[0]; const a = loop[2], b = loop[3];
          const at = a.clone().lerp(b, 0.15); const dir = b.clone().sub(a).normalize();
          const v = g.spawnVehicle('belle', at, Math.atan2(dir.x, dir.z), 0x7a1010, 1);
          g.player.teleport(v.doorPos(1)); g.enterCar(v, true); g.player.model.root.visible = false;
          v.traffic = { loop, idx: 3 }; g.autopilot = { loop: 0, idx: 3, push: 2.1 };
          g.law.raise(3, 'Chase');
          // two squad cars right behind
          for (let i = 1; i <= 2; i++) { const p = at.clone().addScaledVector(dir, -9 * i); const pc = g.spawnVehicle('patrol', p, Math.atan2(dir.x, dir.z), undefined, 1); pc.police = true; pc.driver = 'ai'; g.addDriverDummy(pc); g.law.cars.push({ v: pc, stuck: { t: 0, rev: 0 }, driver: pc.model.group, dropT: 0 }); }
          g.cam.carView = 'tp';
        },
        follow: (gg, t) => {
          const v = gg.car; if (!v) return null;
          const f = v.forward.clone(); const side = new THREE.Vector3(f.z, 0, -f.x);
          // swing from a low rear three-quarter to a side tracking shot
          const s = Math.min(1, t / 10);
          const p = v.pos.clone().addScaledVector(f, -7.5 + s * 5).addScaledVector(side, 2.5 + s * 3.5).setY(v.pos.y + 1.3 - s * 0.4);
          const l = v.pos.clone().addScaledVector(f, 4 - s * 6).setY(v.pos.y + 0.8);
          return { t, p: p.toArray() as any, l: l.toArray() as any, fov: 58 };
        } },
      bakery: { name: 'bakery', dur: 10, setup: () => {
          this.world('overcast', 9.5); this.hidePlayer();
          const door = bk.clone();
          const r = this.actor('Renzo', door.clone().add(V(-1.2, 0, -12)), 0, true);
          r.mode = 'goto'; r.target = door.clone().add(V(0.2, 0, 0)); r.walkSpeed = 1.35;
          (this as any).renzo = r;
        },
        follow: (_g, t) => {
          const r = (this as any).renzo as NPC; const d = bk.clone();
          const p = d.clone().add(V(-4.5 + t * 0.12, 1.55, 3.5 - t * 0.15)); const l = r.pos.clone().add(V(0, 1.45, 0)).lerp(d.clone().add(V(0, 1.6, 0)), Math.min(1, t / 14));
          return { t, p: p.toArray() as any, l: l.toArray() as any, fov: 42 };
        } },
      dialogue: { name: 'dialogue', dur: 14, setup: () => {
          this.world('lightRain', 21.5); this.hidePlayer();
          const room = g.interiors.roomOf('club')!;
          const M = room.group.matrixWorld; const fy = room.spec.floorY; const D = room.spec.depth;
          const a = V(-0.7, fy, D * 0.45).applyMatrix4(M), b = V(0.7, fy, D * 0.45).applyMatrix4(M);
          const f = this.actor('Suit_Male', a, 0); const r = this.actor('Renzo', b, 0, false);
          f.yaw = Math.atan2(b.x - a.x, b.z - a.z); r.yaw = f.yaw + Math.PI; f.idleYaw = f.yaw; r.idleYaw = r.yaw;
          (this as any).duo = { f, r, a, b, M, fy, D };
        },
        follow: (_g, t) => {
          const { f, r, M, fy, D } = (this as any).duo as { f: NPC; r: NPC; M: THREE.Matrix4; fy: number; D: number };
          // over-the-shoulder shots that cut on the speaker
          const onF = Math.floor(t / 3.5) % 2 === 0;
          const sp = onF ? f : r, ls = onF ? r : f;
          f.model.play(onF ? 'Talk' : 'Listen'); r.model.play(onF ? 'Listen' : 'Talk');
          f.model.talking = onF; r.model.talking = !onF;
          const dir = sp.pos.clone().sub(ls.pos).setY(0).normalize(); const side = new THREE.Vector3(dir.z, 0, -dir.x);
          const p = ls.pos.clone().addScaledVector(dir, -0.75).addScaledVector(side, 0.45).setY(fy + 1.62);
          const l = sp.pos.clone().setY(fy + 1.55);
          void M; void D;
          return { t, p: p.toArray() as any, l: l.toArray() as any, fov: 38 };
        } },
      snowHarbor: { name: 'snowHarbor', dur: 12, setup: () => { this.world('heavySnow', 16.2); g.weather.cover = 1; this.hidePlayer(); },
        cam: [
          { t: 0, p: [-95, 4.5, 128], l: [-60, 6, 160], fov: 50 },
          { t: 12, p: [-30, 6, 126], l: [-60, 8, 165], fov: 48 },
        ] },
    };
  }

  setup(name: string, w = 1920, h = 1080, fps = 30) {
    const g = this.g; this.fps = fps;
    for (const a of this.actors) { a.dispose(g.scene); const i = g.story.indexOf(a); if (i >= 0) g.story.splice(i, 1); }
    this.actors = []; g.autopilot = null;
    document.getElementById('hud')!.style.visibility = 'hidden';
    document.getElementById('touch')!.style.visibility = 'hidden';
    for (const id of ['title', 'pause', 'rotate']) document.getElementById(id)?.classList.add('hidden');
    g.r.fixedScale = true; g.r.dynScale = 1;
    g.r.renderer.domElement.style.width = w + 'px'; g.r.renderer.domElement.style.height = h + 'px';
    g.cam.camera.aspect = w / h; g.cam.camera.updateProjectionMatrix();
    // Size the backbuffer from the capture size, never the window: headless browsers report a 0x0 window.
    g.r.renderer.setPixelRatio(1); g.r.renderer.setSize(w, h, false);
    if (g.r.composer) { g.r.composer.setPixelRatio(1); g.r.composer.setSize(w, h); }
    const s = this.sequences()[name]; if (!s) throw new Error('no sequence ' + name);
    this.seq = s; this.t = 0; this.frameN = 0;
    g.capHold = true; g.state = 'playing'; g.input.enabled = false;
    s.setup(g, this);
    // settle: let physics, weather and probes converge before frame 0
    for (let i = 0; i < 45; i++) { this.place(0); g.step(1 / fps, i % 15 === 14); }
    return s.dur;
  }
  private place(t: number) {
    const s = this.seq!; const k = s.follow ? s.follow(this.g, t) : s.cam ? spline(s.cam, t) : null;
    if (k) this.g.dbgCam = { p: k.p, t: k.l, fov: k.fov };
  }
  /** Advance one output frame and return it as a JPEG data URL. */
  frame(quality = 0.93) {
    const g = this.g; const dt = 1 / this.fps;
    this.place(this.t);
    g.step(dt, true);
    this.t += dt; this.frameN++;
    return g.r.renderer.domElement.toDataURL('image/jpeg', quality);
  }
}
