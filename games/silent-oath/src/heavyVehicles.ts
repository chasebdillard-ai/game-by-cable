import * as THREE from 'three/webgpu';
import { plain } from './materials';
import { cloneAsset } from './fleetAssets';
import type { Game } from './game';
import type { Blip } from './ui';
import { lerpAngle } from './player';
import { groundHeight } from './npc';

// Drivable Heavy Machinery & Diverse 1950s Vehicle Fleet — ALL with matched custom 1st-person cockpits!
// Types:
//  - dozer:      1954 Ironhorse D7 Bulldozer (steel tracks, articulated front dozer blade Z/X)
//  - loader:     1954 Porto Loader L40 (lugged tires, articulated boom arms + scoop bucket Z/X)
//  - forklift:   Pier 10 Dock Forklift (upright mast + twin lifting forks Z/X, safety cage)
//  - dumptruck:  1954 Halberd 10-Wheel Dump Truck (tilting steel dump bed Z/X)
//  - towtruck:   Valli Service Boom Tow Truck (amber beacon, A-frame winch boom Z/X)
//  - motorcycle: 1954 Bellini Cruiser Motorcycle (spoked wheels, chrome handlebars, teardrop tank)

export type HeavyKind = 'dozer' | 'loader' | 'forklift' | 'dumptruck' | 'towtruck' | 'motorcycle';

interface HeavySpec {
  name: string;
  topSpeed: number;
  revSpeed: number;
  accel: number;
  turnRate: number;
  halfW: number;
  halfL: number;
  eyeLocal: THREE.Vector3;
  lookLocal: THREE.Vector3;
  toolLabel: string;
  heavyPush: number;
  fuelColor: string;
  color: string;
}

const HSPECS: Record<HeavyKind, HeavySpec> = {
  dozer: {
    name: 'Ironhorse D7 Bulldozer',
    topSpeed: 9.5, revSpeed: 4.5, accel: 4.2, turnRate: 1.45, halfW: 1.55, halfL: 2.35,
    eyeLocal: new THREE.Vector3(0, 2.38, -0.62), lookLocal: new THREE.Vector3(0, 2.06, 3.8),
    toolLabel: 'Z/X · Raise / lower blade', heavyPush: 42000, fuelColor: '#e6b22e', color: '#e6b22e',
  },
  loader: {
    name: 'Ironhorse X20 Excavator',
    topSpeed: 12.5, revSpeed: 5.5, accel: 5.2, turnRate: 1.55, halfW: 1.45, halfL: 2.5,
    eyeLocal: new THREE.Vector3(0, 2.52, -0.68), lookLocal: new THREE.Vector3(0, 2.15, 4.5),
    toolLabel: 'Z/X · Lift / drop scoop bucket', heavyPush: 34000, fuelColor: '#df9c24', color: '#df9c24',
  },
  forklift: {
    name: 'Pier 10 Dock Forklift',
    topSpeed: 10.5, revSpeed: 5.8, accel: 6.2, turnRate: 2.25, halfW: 0.85, halfL: 1.55,
    eyeLocal: new THREE.Vector3(0, 1.82, -0.35), lookLocal: new THREE.Vector3(0, 1.62, 3.8),
    toolLabel: 'Z/X · Raise / lower forks', heavyPush: 9000, fuelColor: '#e06c28', color: '#e06c28',
  },
  dumptruck: {
    name: 'Halberd 10-Wheel Dump Truck',
    topSpeed: 17.5, revSpeed: 6.5, accel: 4.8, turnRate: 1.35, halfW: 1.38, halfL: 3.85,
    eyeLocal: new THREE.Vector3(0.45, 2.38, 1.25), lookLocal: new THREE.Vector3(0.45, 2.16, 6.2),
    toolLabel: 'Z/X · Tilt / lower dump bed', heavyPush: 28000, fuelColor: '#a6342a', color: '#a6342a',
  },
  towtruck: {
    name: 'Valli Service Tow Truck',
    topSpeed: 19.5, revSpeed: 7.5, accel: 6.5, turnRate: 1.65, halfW: 1.18, halfL: 2.95,
    eyeLocal: new THREE.Vector3(0.42, 1.92, 0.55), lookLocal: new THREE.Vector3(0.42, 1.72, 5.2),
    toolLabel: 'Z/X · Raise / lower tow boom', heavyPush: 16000, fuelColor: '#3f734a', color: '#3f734a',
  },
  motorcycle: {
    name: 'Bellini 1954 Cruiser',
    topSpeed: 31.0, revSpeed: 3.2, accel: 13.5, turnRate: 2.55, halfW: 0.42, halfL: 1.18,
    eyeLocal: new THREE.Vector3(0, 1.56, -0.05), lookLocal: new THREE.Vector3(0, 1.34, 4.8),
    toolLabel: 'Space · Handbrake turn', heavyPush: 2500, fuelColor: '#b53a32', color: '#c4c8ce',
  },
};

export interface HeavyUnit {
  id: number;
  kind: HeavyKind;
  spec: HeavySpec;
  group: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  steer: number;
  toolPos: number; // 0..1 blade / bucket / forks / bed / boom
  headlights: boolean;
  wheels: THREE.Object3D[];
  toolPivot: THREE.Object3D | null;
  steerPivot: THREE.Object3D | null;
  dashCanvas: HTMLCanvasElement;
  dashCtx: CanvasRenderingContext2D;
  dashTex: THREE.CanvasTexture;
  headMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
  beaconMat?: THREE.MeshStandardMaterial;
  exhaustLocal: THREE.Vector3;
  cockpitGroup: THREE.Group;
  mission?: boolean;
  leanAngle: number;
}

function makeGaugeTex(labelA: string, labelB: string): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  drawDash(ctx, 256, 96, 0, 0.5, labelA, labelB);
  tex.needsUpdate = true;
  return { c, ctx, tex };
}

function drawDash(ctx: CanvasRenderingContext2D, w: number, h: number, mph: number, tool: number, labelA: string, labelB: string) {
  ctx.fillStyle = '#1b1d1f'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#6f6552'; ctx.lineWidth = 3; ctx.strokeRect(3, 3, w - 6, h - 6);
  const drawDial = (cx: number, cy: number, r: number, frac: number, title: string, valTxt: string, hot = false) => {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = '#0e0f10'; ctx.fill();
    ctx.strokeStyle = '#c9a662'; ctx.lineWidth = 3; ctx.stroke();
    const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
    const ang = a0 + Math.max(0, Math.min(1, frac)) * (a1 - a0);
    ctx.strokeStyle = hot ? '#ff4a36' : '#e6d8ba'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * (r - 8), cy + Math.sin(ang) * (r - 8)); ctx.stroke();
    ctx.fillStyle = '#d9c9a2'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title, cx, cy + 16);
    ctx.fillStyle = '#fff5df'; ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText(valTxt, cx, cy - 10);
  };
  drawDial(64, 48, 36, Math.min(1, mph / 65), labelA, `${Math.round(mph)}`);
  drawDial(192, 48, 36, tool, labelB, `${Math.round(tool * 100)}%`, tool > 0.9);
  ctx.fillStyle = '#e8b954'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  ctx.fillText('1954 · PORTO VERO', w / 2, 48);
  ctx.fillStyle = '#8e969a'; ctx.font = '9px sans-serif';
  ctx.fillText('HYD · OK', w / 2, 66);
}

let NEXT_HID = 1;

export class HeavyVehicleSystem {
  units: HeavyUnit[] = [];
  driving: HeavyUnit | null = null;
  private exhAcc = 0;
  private fpMode = false;

  constructor(private g: Game) {
    this.spawnFleet();
  }

  private spawnFleet() {
    // Grounded 1954 industrial & street placements across expanded Porto Vero
    this.spawn('dozer', new THREE.Vector3(194, 0, 102), Math.PI * 0.5);       // East Wharf construction yard (near Pier 11/slipway)
    this.spawn('loader', new THREE.Vector3(166, 0, 134), Math.PI);            // Pier 10 cargo yard
    this.spawn('forklift', new THREE.Vector3(-60, 0.35, 145), Math.PI * 0.5); // Pier 9 loading dock
    this.spawn('forklift', new THREE.Vector3(166, 0.35, 168), -Math.PI * 0.5);// Pier 10 timber dock
    this.spawn('dumptruck', new THREE.Vector3(212, 0, 96), Math.PI * 0.5);    // East Wharf yard
    this.spawn('towtruck', new THREE.Vector3(-62, 0, 56), -Math.PI * 0.5);    // Valli Motors lot!
    this.spawn('motorcycle', new THREE.Vector3(-42, 0, 32), Math.PI * 0.5);   // Piazza Santa Lucella curb
    this.spawn('motorcycle', new THREE.Vector3(-198, 0, -142), 0);            // Outside City Park
    this.spawn('motorcycle', new THREE.Vector3(224, 0, 118), Math.PI);        // Marina boardwalk
  }

  spawn(kind: HeavyKind, pos: THREE.Vector3, yaw: number, mission = false): HeavyUnit {
    const spec = HSPECS[kind];
    const built = this.buildMesh(kind, spec);
    const py = Math.max(pos.y, groundHeight(pos.x, pos.z));
    built.group.position.set(pos.x, py, pos.z);
    built.group.rotation.y = yaw;
    this.g.scene.add(built.group);
    const unit: HeavyUnit = {
      id: NEXT_HID++,
      kind, spec,
      group: built.group,
      pos: new THREE.Vector3(pos.x, py, pos.z),
      yaw,
      speed: 0,
      steer: 0,
      toolPos: kind === 'dozer' ? 0.18 : 0.08,
      headlights: false,
      wheels: built.wheels,
      toolPivot: built.toolPivot,
      steerPivot: built.steerPivot,
      dashCanvas: built.dash.c,
      dashCtx: built.dash.ctx,
      dashTex: built.dash.tex,
      headMat: built.headMat,
      tailMat: built.tailMat,
      beaconMat: built.beaconMat,
      exhaustLocal: built.exhaustLocal,
      cockpitGroup: built.cockpitGroup,
      mission,
      leanAngle: 0,
    };
    this.units.push(unit);
    return unit;
  }

  private buildMesh(kind: HeavyKind, spec: HeavySpec) {
    const group = new THREE.Group();
    const wheels: THREE.Object3D[] = [];
    let toolPivot: THREE.Object3D | null = null;
    let steerPivot: THREE.Object3D | null = null;
    const cockpitGroup = new THREE.Group();
    let beaconMat: THREE.MeshStandardMaterial | undefined;
    let exhaustLocal = new THREE.Vector3(0.55, 2.55, 0.9);

    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe4a0, emissiveIntensity: 1.0 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x601010, emissive: 0xff281e, emissiveIntensity: 0.8 });

    const dashLabel: [string, string] = kind === 'motorcycle' ? ['MPH', 'FUEL'] : kind === 'dozer' ? ['OIL', 'BLADE'] : kind === 'loader' ? ['OIL', 'BOOM'] : kind === 'forklift' ? ['LOAD', 'FORK'] : kind === 'dumptruck' ? ['AIR', 'BED'] : ['AIR', 'HOOK'];
    const dash = makeGaugeTex(dashLabel[0], dashLabel[1]);
    const dashMat = new THREE.MeshStandardMaterial({ map: dash.tex, emissive: 0xfff0d0, emissiveMap: dash.tex, emissiveIntensity: 0.65, roughness: 0.28 });

    const map: Record<HeavyKind, { key: string; len: number; exh: [number, number, number] }> = {
      dozer:      { key: 'fleet/bulldozer',  len: 5.8, exh: [0.62, 2.85, 0.85] },
      loader:     { key: 'fleet/excavator',  len: 6.4, exh: [-0.65, 2.95, -0.85] },
      forklift:   { key: 'fleet/forklift',   len: 3.1, exh: [0.35, 1.55, -0.95] },
      dumptruck:  { key: 'fleet/dump-truck', len: 8.6, exh: [0.85, 3.1, 1.85] },
      towtruck:   { key: 'fleet/tow-truck',  len: 6.4, exh: [0.75, 2.2, -1.6] },
      motorcycle: { key: 'fleet/motorcycle', len: 2.25, exh: [0.22, 0.36, -0.95] },
    };
    const cfg = map[kind];
    exhaustLocal = new THREE.Vector3(...cfg.exh);

    const glb = cloneAsset(cfg.key, { targetLength: cfg.len, castShadow: true });
    if (glb) {
      glb.traverse((o) => {
        const nm = o.name.toLowerCase();
        const mm = o as THREE.Mesh;
        if (nm.includes('wheel')) wheels.push(o);
        if (mm.isMesh && nm.includes('headlight')) mm.material = headMat;
        if (mm.isMesh && nm.includes('taillight')) mm.material = tailMat;
        if (mm.isMesh && nm.includes('beacon')) {
          beaconMat = new THREE.MeshStandardMaterial({ color: 0xff9a24, emissive: 0xff8c18, emissiveIntensity: 2.4, roughness: 0.14 });
          mm.material = beaconMat;
        }
        if (kind === 'dozer' && nm.includes('blade')) toolPivot = o;
        if (kind === 'loader' && nm.includes('boom')) toolPivot = o;
        if (kind === 'forklift' && nm.includes('fork_carriage')) toolPivot = o;
        if (kind === 'dumptruck' && nm.includes('tipper')) toolPivot = o;
        if (kind === 'towtruck' && nm.includes('_boom')) toolPivot = o;
        if (kind === 'motorcycle' && nm.includes('steering')) steerPivot = o;
      });
      group.add(glb);
    } else {
      const fb = new THREE.Mesh(new THREE.BoxGeometry(spec.halfW * 2, 1.8, spec.halfL * 2), plain(0xc99c38, 0.48));
      fb.position.y = 0.9; fb.castShadow = true;
      group.add(fb);
    }

    // Subtle FP instrument cluster mounted directly in sightline when pressing V (first-person view)
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(kind === 'motorcycle' ? 0.30 : 0.62, kind === 'motorcycle' ? 0.12 : 0.24, 0.04), plain(0x181a1c, 0.65, 0.5));
    const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(kind === 'motorcycle' ? 0.26 : 0.56, kind === 'motorcycle' ? 0.10 : 0.20), dashMat);
    gPlane.position.z = -0.022;
    gPlane.rotation.y = Math.PI;
    cockpitGroup.add(bezel, gPlane);
    cockpitGroup.position.set(
      spec.eyeLocal.x,
      spec.eyeLocal.y - (kind === 'motorcycle' ? 0.22 : 0.28),
      spec.eyeLocal.z + (kind === 'motorcycle' ? 0.62 : 0.78),
    );
    cockpitGroup.rotation.x = -0.18;
    cockpitGroup.visible = false;
    group.add(cockpitGroup);

    return { group, wheels, toolPivot, steerPivot, cockpitGroup, dash, headMat, tailMat, beaconMat, exhaustLocal };
  }

  promptFor(p: THREE.Vector3): string {
    if (this.driving) return '';
    const u = this.nearest(p, 4.4);
    if (!u) return '';
    return `${this.g.input.glyph('enter')} · Drive ${u.spec.name}`;
  }

  private nearest(p: THREE.Vector3, maxD: number): HeavyUnit | null {
    let best: HeavyUnit | null = null, bd = maxD;
    for (const u of this.units) {
      const d = u.pos.distanceTo(p);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }

  tryBoardNearest(p: THREE.Vector3): boolean {
    if (this.driving) return false;
    const u = this.nearest(p, 4.4);
    if (!u) return false;
    this.driving = u;
    this.g.player.setInVehicle(true);
    this.g.hud.showToast(`${u.spec.name} · ${u.spec.toolLabel}`, 3.4);
    this.g.audio.carDoor(true);
    return true;
  }

  exit() {
    const u = this.driving;
    if (!u) return;
    this.driving = null;
    this.fpMode = false;
    const sideX = u.kind === 'motorcycle' ? 1.15 : u.spec.halfW + 1.05;
    const out = new THREE.Vector3(Math.cos(u.yaw) * sideX, 0, -Math.sin(u.yaw) * sideX).add(u.pos);
    out.y = groundHeight(out.x, out.z);
    this.g.player.setInVehicle(false);
    this.g.player.teleport(out, u.yaw);
    this.g.audio.stopEngine(900 + u.id);
    this.g.audio.carDoor(false);
  }

  update(dt: number) {
    const g = this.g;
    const inp = g.input;

    for (const u of this.units) {
      const isPlayer = u === this.driving;
      if (u.beaconMat) {
        u.beaconMat.emissiveIntensity = Math.sin(performance.now() * 0.012 + u.id) > 0 ? 3.2 : 0.4;
      }
      if (!isPlayer) {
        u.cockpitGroup.visible = false;
        u.speed *= Math.max(0, 1 - dt * 4);
        u.leanAngle *= Math.max(0, 1 - dt * 5);
        continue;
      }

      if (inp.was('enter')) { this.exit(); return; }
      if (inp.was('lights')) {
        u.headlights = !u.headlights;
        g.hud.showToast(u.headlights ? 'Work lights on' : 'Work lights off', 1.2);
      }

      // Throttle / brake / steer
      const wantFwd = inp.throttle;
      const wantRev = inp.brake;
      if (wantFwd > 0.05) u.speed += u.spec.accel * wantFwd * dt;
      else if (wantRev > 0.05) {
        if (u.speed > 0.6) u.speed -= u.spec.accel * 2.2 * wantRev * dt;
        else u.speed -= u.spec.accel * 0.7 * wantRev * dt;
      } else {
        u.speed *= Math.max(0, 1 - dt * (u.kind === 'motorcycle' ? 2.2 : 3.2));
      }
      if (inp.held.handbrake) u.speed *= Math.max(0, 1 - dt * 5.2);
      u.speed = Math.max(-u.spec.revSpeed, Math.min(u.spec.topSpeed, u.speed));

      const turnDir = -inp.moveX;
      u.steer += (turnDir - u.steer) * Math.min(1, dt * 8);
      const canTurn = u.kind === 'dozer' ? 1 : Math.min(1, Math.abs(u.speed) / 2.2 + 0.12);
      const dirSign = u.speed < -0.25 ? -1 : 1;
      u.yaw += u.steer * u.spec.turnRate * canTurn * dirSign * dt;

      // Hydraulic tool articulation (Z / X)
      if (u.toolPivot) {
        if (inp.held.toolUp) u.toolPos = Math.min(1, u.toolPos + dt * 0.78);
        if (inp.held.toolDown) u.toolPos = Math.max(0, u.toolPos - dt * 0.78);
      }

      // Motorcycle leans organically into turns!
      const targetLean = u.kind === 'motorcycle' ? THREE.MathUtils.clamp(-u.steer * (u.speed / 16) * 0.34, -0.36, 0.36) : 0;
      u.leanAngle += (targetLean - u.leanAngle) * Math.min(1, dt * 7);

      const fwd = new THREE.Vector3(Math.sin(u.yaw), 0, Math.cos(u.yaw));
      const next = u.pos.clone().addScaledVector(fwd, u.speed * dt);
      next.x = Math.max(-314, Math.min(304, next.x));
      next.z = Math.max(-274, Math.min(126, next.z));
      // Slide cleanly off building footprints
      for (const r of g.city.buildingRects) {
        const pad = u.spec.halfW;
        if (next.x > r.x0 - pad && next.x < r.x1 + pad && next.z > r.z0 - pad && next.z < r.z1 + pad) {
          u.speed *= -0.25;
          next.copy(u.pos);
          break;
        }
      }
      u.pos.copy(next);
      u.pos.y = groundHeight(u.pos.x, u.pos.z);

      // Push/shove cars and knock down pedestrians with heavy machinery momentum!
      const absS = Math.abs(u.speed);
      if (absS > 1.2) {
        for (const v of g.vehicles) {
          const d = v.pos.clone().sub(u.pos).setY(0);
          if (d.length() < u.spec.halfL + v.spec.length * 0.42) {
            const push = fwd.clone().multiplyScalar(u.spec.heavyPush * Math.sign(u.speed) * dt);
            v.body.applyImpulse({ x: push.x, y: 1200 * dt, z: push.z }, true);
            if (u.kind === 'dozer' || u.kind === 'loader' || u.kind === 'dumptruck') {
              v.applyDamage(12 * dt);
              if (Math.random() < dt * 8) {
                g.fire.emit(v.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), new THREE.Vector3((Math.random() - 0.5) * 4, 2, (Math.random() - 0.5) * 4), 0.25, 0.1, -0.1, 0xffd27a, 0.95);
              }
            }
          }
        }
        if (absS > 3.2) {
          for (const p of [...g.peds, ...g.story]) {
            if (p.mode === 'down') continue;
            if (p.pos.distanceTo(u.pos) < u.spec.halfW + 1.05) {
              p.knockDown(p.pos.clone().sub(u.pos).setY(0).normalize(), absS * 0.65);
              g.audio.punch(true);
              if (p.role === 'civilian') g.law.crime('Vehicular assault', 2, p.pos, false, p);
            }
          }
        }
      }

      // Sync visual mesh, rotating wheels, steering pivots & articulated heavy tool!
      u.group.position.copy(u.pos);
      u.group.rotation.set(0, u.yaw, u.leanAngle);
      for (const w of u.wheels) w.rotation.x += (u.speed * dt) / 0.48;
      if (u.steerPivot) {
        if (u.kind === 'dozer') u.steerPivot.rotation.x = u.steer * 0.25;
        else if (u.kind === 'motorcycle') u.steerPivot.rotation.y = u.steer * 0.42;
        else u.steerPivot.rotation.z = -u.steer * 1.9;
      }
      if (u.toolPivot) {
        const tp = u.toolPivot;
        if (tp.userData.baseY === undefined) tp.userData.baseY = tp.position.y;
        if (u.kind === 'dozer') tp.rotation.x = -u.toolPos * 0.22;
        else if (u.kind === 'loader') tp.rotation.x = -u.toolPos * 0.55;
        else if (u.kind === 'forklift') tp.position.y = (tp.userData.baseY as number) + u.toolPos * 1.35;
        else if (u.kind === 'dumptruck') tp.rotation.x = u.toolPos * 0.65;
        else if (u.kind === 'towtruck') tp.rotation.x = -u.toolPos * 0.42;
      }

      u.headMat.emissiveIntensity = u.headlights || g.env.night > 0.35 ? 3.5 : 0.8;
      u.tailMat.emissiveIntensity = inp.brake > 0.1 ? 3.2 : 0.8;

      // Exhaust diesel puffs
      this.exhAcc += dt * (4 + wantFwd * 12);
      if (this.exhAcc > 1) {
        this.exhAcc -= 1;
        const ep = u.exhaustLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), u.yaw).add(u.pos);
        g.smoke.emit(ep, new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.3 + wantFwd * 1.4, (Math.random() - 0.5) * 0.5), u.kind === 'motorcycle' ? 0.45 : 1.1, 0.18, 0.9, u.kind === 'motorcycle' ? 0xcccccc : 0x262626, u.kind === 'motorcycle' ? 0.28 : 0.48);
      }

      // Live dashboard gauge update
      const dLbl: [string, string] = u.kind === 'motorcycle' ? ['MPH', 'FUEL'] : u.kind === 'dozer' ? ['OIL', 'BLADE'] : u.kind === 'loader' ? ['OIL', 'BOOM'] : u.kind === 'forklift' ? ['LOAD', 'FORK'] : u.kind === 'dumptruck' ? ['AIR', 'BED'] : ['AIR', 'HOOK'];
      drawDash(u.dashCtx, 256, 96, Math.abs(u.speed) * 2.237, u.kind === 'motorcycle' ? 0.82 : u.toolPos, dLbl[0], dLbl[1]);
      u.dashTex.needsUpdate = true;

      // Engine audio
      g.audio.engine(900 + u.id, true, Math.min(1, 0.18 + Math.abs(u.speed) / u.spec.topSpeed * 0.82), wantFwd, 0.85, false);

      // Keep player position glued for minimap & objectives
      g.player.pos.copy(u.pos);

      // First-person matching cockpit vs dynamic 3rd-person chase camera!
      this.fpMode = g.cam.carView === 'fp';
      u.cockpitGroup.visible = this.fpMode;
      const cam = g.cam.camera;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), u.yaw);
      if (this.fpMode) {
        const eye = u.spec.eyeLocal.clone().applyQuaternion(q).add(u.pos);
        const lookOff = u.spec.lookLocal.clone().add(new THREE.Vector3(u.steer * -0.5, Math.sin(g.cam.pitch) * 1.4, 0));
        const tgt = lookOff.applyQuaternion(q).add(u.pos);
        cam.position.copy(eye);
        cam.lookAt(tgt);
        cam.fov = g.cam.fovFP + (u.kind === 'motorcycle' ? 8 : 2);
      } else {
        const back = u.kind === 'motorcycle' ? 5.2 : u.kind === 'dumptruck' ? 11.2 : 8.4;
        const h = u.kind === 'motorcycle' ? 2.5 : u.kind === 'dumptruck' ? 4.4 : 3.8;
        const target = u.pos.clone().addScaledVector(fwd, -back).add(new THREE.Vector3(0, h, 0));
        cam.position.lerp(target, Math.min(1, dt * 8));
        cam.lookAt(u.pos.clone().add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(fwd, 3.0));
        cam.fov = g.cam.fovTP + Math.min(8, Math.abs(u.speed) * 0.28);
      }
      cam.updateProjectionMatrix();
      g.cam.yaw = lerpAngle(g.cam.yaw, u.yaw + Math.PI, Math.min(1, dt * 6));
    }
  }

  blips(labels = false): Blip[] {
    return this.units.map((u) => ({
      x: u.pos.x,
      z: u.pos.z,
      color: u.spec.color,
      kind: 'square',
      label: labels ? u.spec.name : undefined,
    }));
  }
}
