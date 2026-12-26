import * as THREE from 'three/webgpu';
import { plain, canvasTex } from './materials';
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
    name: 'Porto Wheel Loader L40',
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

    const yellow = plain(0xdca022, 0.42, 0.14);
    const orange = plain(0xd46224, 0.44, 0.12);
    const darkSteel = plain(0x282c30, 0.46, 0.85);
    const steel = plain(0x6e7680, 0.34, 0.88);
    const chrome = plain(0xe4e8ec, 0.14, 0.96);
    const rubber = plain(0x161618, 0.92, 0.02);
    const red = plain(0x8e241d, 0.38, 0.18);
    const green = plain(0x315a3b, 0.42, 0.14);
    const cream = plain(0xebe2ce, 0.45, 0.06);
    const glass = new THREE.MeshStandardMaterial({ color: 0x354d58, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.38 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe4a0, emissiveIntensity: 1.0 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x601010, emissive: 0xff281e, emissiveIntensity: 0.8 });

    const dashLabel: [string, string] = kind === 'motorcycle' ? ['MPH', 'FUEL'] : kind === 'dozer' ? ['OIL', 'BLADE'] : kind === 'loader' ? ['OIL', 'BOOM'] : kind === 'forklift' ? ['LOAD', 'FORK'] : kind === 'dumptruck' ? ['AIR', 'BED'] : ['AIR', 'HOOK'];
    const dash = makeGaugeTex(dashLabel[0], dashLabel[1]);
    const dashMat = new THREE.MeshStandardMaterial({ map: dash.tex, emissiveMap: dash.tex, emissive: 0xffdfa0, emissiveIntensity: 0.85, roughness: 0.35 });

    const addWheel = (x: number, y: number, z: number, r: number, w: number, hubMat = steel) => {
      const wg = new THREE.Group(); wg.position.set(x, y, z);
      const cyl = new THREE.CylinderGeometry(r, r, w, 16); cyl.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(cyl, rubber); tire.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.48, r * 0.48, w + 0.04, 10), hubMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(tire, hub);
      group.add(wg);
      wheels.push(wg);
    };

    if (kind === 'dozer') {
      const hazardMat = plain(0x161618, 0.72);
      // Twin massive steel crawler tracks with segmented grouser pads
      for (const sx of [-1.05, 1.05]) {
        const track = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.84, 3.92), darkSteel);
        track.position.set(sx, 0.44, -0.05); track.castShadow = true; track.receiveShadow = true;
        group.add(track);
        for (let gz = -1.85; gz <= 1.85; gz += 0.34) {
          const pad = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.14), steel);
          pad.position.set(sx, 0.86, gz); group.add(pad);
        }
        for (const wz of [-1.72, -0.86, 0, 0.86, 1.72]) {
          const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.70, 12), wz === -1.72 || wz === 1.72 ? darkSteel : steel);
          roller.rotation.z = Math.PI / 2; roller.position.set(sx, 0.38, wz); group.add(roller);
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.74, 8), yellow);
          hub.rotation.z = Math.PI / 2; hub.position.set(sx, 0.38, wz); group.add(hub);
        }
      }
      // Yellow armored tractor chassis, louvered nose & radiator grille
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.72, 3.5), yellow);
      chassis.position.set(0, 0.92, -0.05); chassis.castShadow = true;
      const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.16, 0.72), hazardMat);
      rearDeck.position.set(0, 1.0, -1.72);
      for (let i = -3; i <= 3; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.04), yellow);
        stripe.position.set(i * 0.22, 0.76, -1.82); stripe.rotation.z = 0.5; group.add(stripe);
      }
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.86, 2.0), yellow);
      hood.position.set(0, 1.56, 0.68); hood.castShadow = true;
      const noseTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.10, 2.04), darkSteel);
      noseTrim.position.set(0, 1.98, 0.68);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.72, 0.08), darkSteel);
      grille.position.set(0, 1.54, 1.70);
      for (let gy = 1.28; gy <= 1.80; gy += 0.11) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.03, 0.12), steel);
        slat.position.set(0, gy, 1.71); group.add(slat);
      }
      // Exhaust stack shifted cleanly to far right side of hood so center windshield stays wide open!
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 1.12, 8), darkSteel);
      stack.position.set(0.56, 2.34, 0.92);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.08, 8), steel);
      cap.position.set(0.56, 2.92, 0.92); cap.rotation.x = 0.25;
      exhaustLocal = new THREE.Vector3(0.56, 2.98, 0.92);
      // Open ROPS cab frame with yellow roof
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.44, 0.56), plain(0x3a281e, 0.9));
      seat.position.set(0, 1.46, -0.78);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.12), plain(0x3a281e, 0.9));
      back.position.set(0, 1.78, -1.04);
      for (const [px, pz] of [[-0.68, -1.25], [0.68, -1.25], [-0.68, -0.02], [0.68, -0.02]] as const) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 0.08), darkSteel);
        post.position.set(px, 2.1, pz); post.castShadow = true; group.add(post);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 1.56), yellow);
      roof.position.set(0, 2.94, -0.64); roof.castShadow = true;
      // Front headlamps
      for (const sx of [-0.68, 0.68]) {
        const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10), headMat);
        hl.rotation.x = Math.PI / 2; hl.position.set(sx, 1.56, 1.74); group.add(hl);
      }
      // Articulated front steel dozer blade + twin push beams + side cheek wings
      toolPivot = new THREE.Group();
      toolPivot.position.set(0, 0.55, 0.2);
      for (const sx of [-1.2, 1.2]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 2.25), darkSteel);
        beam.position.set(sx, 0.05, 1.12); toolPivot.add(beam);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.1, 8), chrome);
        cyl.position.set(sx * 0.55, 0.85, 1.32); cyl.rotation.x = 0.62; toolPivot.add(cyl);
      }
      const blade = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.15, 0.24), steel);
      blade.position.set(0, 0.18, 2.22); blade.castShadow = true;
      const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.12, 0.62), darkSteel); cheekL.position.set(-1.6, 0.18, 2.48);
      const cheekR = cheekL.clone(); cheekR.position.x = 1.6;
      const lip = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.16, 0.28), yellow);
      lip.position.set(0, -0.35, 2.26);
      toolPivot.add(blade, cheekL, cheekR, lip);
      group.add(chassis, rearDeck, hood, noseTrim, grille, stack, cap, seat, back, roof, toolPivot);

      // Matched custom first-person dozer cockpit (gauges raised cleanly into center sightline above subtitle zone!)
      const dashBox = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.36, 0.32), darkSteel);
      dashBox.position.set(0, 2.02, -0.02);
      const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.26), dashMat);
      gPlane.position.set(0, 2.04, -0.19); gPlane.rotation.y = Math.PI;
      steerPivot = new THREE.Group();
      steerPivot.position.set(0, 1.88, -0.18);
      for (const sx of [-0.36, 0.36]) {
        const lv = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.42, 8), darkSteel);
        lv.position.set(sx, 0.18, 0); lv.rotation.x = -0.3;
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), sx > 0 ? red : plain(0x181818, 0.4));
        knob.position.set(sx, 0.38, -0.06);
        steerPivot.add(lv, knob);
      }
      cockpitGroup.add(dashBox, gPlane, steerPivot);
      group.add(cockpitGroup);
    } else if (kind === 'loader') {
      // Heavy lugged wheels
      addWheel(-1.18, 0.72, 1.4, 0.72, 0.48, yellow);
      addWheel(1.18, 0.72, 1.4, 0.72, 0.48, yellow);
      addWheel(-1.18, 0.72, -1.5, 0.72, 0.48, yellow);
      addWheel(1.18, 0.72, -1.5, 0.72, 0.48, yellow);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 3.8), yellow);
      body.position.set(0, 1.25, -0.15); body.castShadow = true;
      const rearWt = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.72, 0.75), darkSteel);
      rearWt.position.set(0, 1.08, -2.15);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.25, 1.45), yellow);
      cab.position.set(0, 2.38, -0.58); cab.castShadow = true;
      const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.72, 1.22), glass);
      cabGlass.position.set(0, 2.52, -0.56);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), darkSteel);
      stack.position.set(0.68, 2.25, -1.55);
      exhaustLocal = new THREE.Vector3(0.68, 2.75, -1.55);
      // Articulated lift arms & wide steel scoop bucket
      toolPivot = new THREE.Group();
      toolPivot.position.set(0, 1.65, 0.35);
      for (const sx of [-0.95, 0.95]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 2.45), yellow);
        arm.position.set(sx, -0.18, 1.15); arm.rotation.x = 0.25; toolPivot.add(arm);
      }
      const bucket = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.88, 0.92), darkSteel);
      bucket.position.set(0, -0.62, 2.55); bucket.castShadow = true;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.14, 0.2), steel);
      edge.position.set(0, -1.0, 2.98);
      toolPivot.add(bucket, edge);
      const hlL = new THREE.Mesh(new THREE.CircleGeometry(0.13, 10), headMat); hlL.position.set(-0.72, 1.68, 1.78);
      const hlR = hlL.clone(); hlR.position.x = 0.72;
      group.add(body, rearWt, cab, cabGlass, stack, toolPivot, hlL, hlR);

      const dashBox = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.3, 0.32), darkSteel);
      dashBox.position.set(0, 2.15, 0.08);
      const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.24), dashMat);
      gPlane.position.set(0, 2.16, -0.09); gPlane.rotation.y = Math.PI;
      steerPivot = new THREE.Group(); steerPivot.position.set(0, 2.08, -0.12);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 20), darkSteel);
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.02), chrome);
      steerPivot.add(rim, spoke); steerPivot.rotation.x = 0.65;
      cockpitGroup.add(dashBox, gPlane, steerPivot);
      group.add(cockpitGroup);
    } else if (kind === 'forklift') {
      addWheel(-0.68, 0.32, 0.78, 0.32, 0.22);
      addWheel(0.68, 0.32, 0.78, 0.32, 0.22);
      addWheel(-0.62, 0.26, -0.82, 0.26, 0.18);
      addWheel(0.62, 0.26, -0.82, 0.26, 0.18);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 1.95), orange);
      base.position.set(0, 0.56, -0.2); base.castShadow = true;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.88, 0.62), darkSteel);
      counter.position.set(0, 0.78, -1.18);
      exhaustLocal = new THREE.Vector3(-0.35, 1.28, -1.35);
      // Overhead safety cage bars
      for (const [px, pz] of [[-0.56, -0.95], [0.56, -0.95], [-0.56, 0.45], [0.56, 0.45]] as const) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.5, 0.055), darkSteel);
        post.position.set(px, 1.62, pz); group.add(post);
      }
      const cageTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 1.52), darkSteel);
      cageTop.position.set(0, 2.38, -0.25);
      // Vertical steel mast
      for (const sx of [-0.36, 0.36]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.45, 0.14), darkSteel);
        rail.position.set(sx, 1.48, 1.02); rail.castShadow = true; group.add(rail);
      }
      // Rising carriage + twin steel forks
      toolPivot = new THREE.Group();
      toolPivot.position.set(0, 0.25, 1.12);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.08), darkSteel);
      plate.position.set(0, 0.22, 0);
      for (const sx of [-0.30, 0.30]) {
        const fork = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 1.35), steel);
        fork.position.set(sx, 0.03, 0.68); fork.castShadow = true; toolPivot.add(fork);
      }
      toolPivot.add(plate);
      const hl = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), headMat); hl.position.set(0.45, 1.9, 0.50);
      group.add(base, counter, cageTop, toolPivot, hl);

      const dashBox = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.22), darkSteel);
      dashBox.position.set(0, 1.45, 0.36);
      const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.2), dashMat);
      gPlane.position.set(0, 1.46, 0.24); gPlane.rotation.y = Math.PI;
      steerPivot = new THREE.Group(); steerPivot.position.set(0, 1.54, 0.16);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 18), darkSteel);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.02), darkSteel);
      steerPivot.add(rim, sp); steerPivot.rotation.x = 0.72;
      cockpitGroup.add(dashBox, gPlane, steerPivot);
      group.add(cockpitGroup);
    } else if (kind === 'dumptruck') {
      // Heavy 10-wheel axles
      addWheel(-1.18, 0.56, 2.35, 0.56, 0.34);
      addWheel(1.18, 0.56, 2.35, 0.56, 0.34);
      for (const rz of [-1.2, -2.55]) {
        addWheel(-1.12, 0.56, rz, 0.56, 0.56);
        addWheel(1.12, 0.56, rz, 0.56, 0.56);
      }
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.36, 7.1), darkSteel);
      frame.position.set(0, 0.76, -0.15);
      // Tall 1954 round-fender commercial cab
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.85, 1.75), red);
      cab.position.set(0, 1.88, 1.38); cab.castShadow = true;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.96, 1.48), red);
      hood.position.set(0, 1.42, 2.86); hood.castShadow = true;
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.76, 0.08), chrome);
      grille.position.set(0, 1.40, 3.62);
      const bump = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.28, 0.24), darkSteel);
      bump.position.set(0, 0.78, 3.65);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.68, 0.08), glass);
      wind.position.set(0, 2.3, 2.26);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.1, 8), steel);
      stack.position.set(-1.16, 2.25, 0.75);
      exhaustLocal = new THREE.Vector3(-1.16, 3.3, 0.75);
      // Hydraulic tilting steel dump bed!
      toolPivot = new THREE.Group();
      toolPivot.position.set(0, 0.98, -3.4);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.28, 4.15), plain(0x7a6c58, 0.75, 0.35));
      bed.position.set(0, 0.64, 2.08); bed.castShadow = true;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.56, 0.16), plain(0x7a6c58, 0.75, 0.35));
      guard.position.set(0, 1.56, 4.08);
      const rubble = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 3.6), plain(0x5a544a, 0.95));
      rubble.position.set(0, 1.18, 2.05);
      toolPivot.add(bed, guard, rubble);
      for (const sx of [-0.95, 0.95]) {
        const hl = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), headMat); hl.position.set(sx, 1.18, 3.64);
        const tl = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), tailMat); tl.position.set(sx, 0.85, -3.55); tl.rotation.y = Math.PI;
        group.add(hl, tl);
      }
      group.add(frame, cab, hood, grille, bump, wind, stack, toolPivot);

      const dashBox = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.32, 0.34), red);
      dashBox.position.set(0, 1.98, 2.04);
      const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.28), dashMat);
      gPlane.position.set(0.45, 2.02, 1.85); gPlane.rotation.y = Math.PI;
      steerPivot = new THREE.Group(); steerPivot.position.set(0.45, 2.0, 1.72);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.024, 8, 22), darkSteel);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.035, 0.02), chrome);
      steerPivot.add(rim, sp); steerPivot.rotation.x = 0.72;
      cockpitGroup.add(dashBox, gPlane, steerPivot);
      group.add(cockpitGroup);
    } else if (kind === 'towtruck') {
      addWheel(-1.05, 0.44, 1.8, 0.44, 0.28, cream);
      addWheel(1.05, 0.44, 1.8, 0.44, 0.28, cream);
      addWheel(-1.05, 0.44, -1.6, 0.44, 0.34, cream);
      addWheel(1.05, 0.44, -1.6, 0.44, 0.34, cream);
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.92, 5.4), green);
      body.position.set(0, 0.92, -0.05); body.castShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.15, 1.7), cream);
      cab.position.set(0, 1.76, 0.62); cab.castShadow = true;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.42, 1.45), green);
      hood.position.set(0, 1.38, 2.02);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 0.08), glass);
      wind.position.set(0, 1.98, 1.48);
      beaconMat = new THREE.MeshStandardMaterial({ color: 0xcc7a00, emissive: 0xffaa00, emissiveIntensity: 2.0, roughness: 0.2 });
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.22, 10), beaconMat);
      beacon.position.set(0, 2.46, 0.65);
      // Articulated rear steel A-frame tow boom + hook
      toolPivot = new THREE.Group();
      toolPivot.position.set(0, 1.35, -0.95);
      for (const sx of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 2.45), darkSteel);
        leg.position.set(sx, 0.72, -1.05); leg.rotation.x = -0.58; toolPivot.add(leg);
      }
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), steel);
      cable.position.set(0, 0.85, -2.05);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 12, Math.PI * 1.4), red);
      hook.position.set(0, 0.28, -2.05);
      toolPivot.add(cable, hook);
      exhaustLocal = new THREE.Vector3(-0.7, 0.42, -2.6);
      for (const sx of [-0.78, 0.78]) {
        const hl = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), headMat); hl.position.set(sx, 1.05, 2.74);
        const tl = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), tailMat); tl.position.set(sx, 0.92, -2.76); tl.rotation.y = Math.PI;
        group.add(hl, tl);
      }
      group.add(body, cab, hood, wind, beacon, toolPivot);

      const dashBox = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.28, 0.3), green);
      dashBox.position.set(0, 1.56, 1.24);
      const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.24), dashMat);
      gPlane.position.set(0.42, 1.58, 1.06); gPlane.rotation.y = Math.PI;
      steerPivot = new THREE.Group(); steerPivot.position.set(0.42, 1.58, 0.94);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 8, 20), darkSteel);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.02), chrome);
      steerPivot.add(rim, sp); steerPivot.rotation.x = 0.62;
      cockpitGroup.add(dashBox, gPlane, steerPivot);
      group.add(cockpitGroup);
    } else {
      // 1954 Bellini Cruiser Motorcycle (stunning chrome & crimson cruiser + live handlebars!)
      const fWheel = new THREE.Group(); fWheel.position.set(0, 0.38, 0.88);
      const rWheel = new THREE.Group(); rWheel.position.set(0, 0.38, -0.78);
      for (const wg of [fWheel, rWheel]) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.085, 10, 22), rubber);
        tire.rotation.y = Math.PI / 2; tire.castShadow = true;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 8, 22), chrome);
        rim.rotation.y = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), chrome);
        hub.rotation.z = Math.PI / 2;
        wg.add(tire, rim, hub);
        for (let i = 0; i < 6; i++) {
          const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.46, 4), steel);
          sp.rotation.x = (i / 6) * Math.PI;
          wg.add(sp);
        }
        group.add(wg); wheels.push(wg);
      }
      // Teardrop crimson/black tank, finned V-twin engine block, leather saddle, twin chrome exhaust pipes
      const tank = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), red);
      tank.scale.set(0.85, 0.72, 1.85); tank.position.set(0, 0.88, 0.22); tank.castShadow = true;
      const eng = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.48), darkSteel);
      eng.position.set(0, 0.56, 0.06); eng.castShadow = true;
      for (const cy of [-0.08, 0.08]) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.32, 10), steel);
        cyl.position.set(0, 0.62, 0.08 + cy * 1.4); cyl.rotation.x = cy * 3.8; group.add(cyl);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.58), plain(0x2a1a12, 0.92));
      seat.position.set(0, 0.78, -0.34);
      const fenderF = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.18, 14, 1, true, 0.3, 1.8), red);
      fenderF.rotation.z = Math.PI / 2; fenderF.position.set(0, 0.38, 0.88);
      const fenderR = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 14, 1, true, 0.4, 2.1), plain(0x18181a, 0.35, 0.3));
      fenderR.rotation.z = Math.PI / 2; fenderR.position.set(0, 0.38, -0.78);
      for (const sx of [-0.22, 0.22]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.38, 8), chrome);
        pipe.rotation.x = Math.PI / 2; pipe.position.set(sx, 0.34, -0.38); group.add(pipe);
      }
      exhaustLocal = new THREE.Vector3(0.22, 0.34, -1.08);
      const tl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), tailMat);
      tl.position.set(0, 0.64, -1.16);
      // Steerable front forks, round chrome headlight nacelle & connected swept handlebars!
      steerPivot = new THREE.Group();
      steerPivot.position.set(0, 0.92, 0.46);
      for (const sx of [-0.14, 0.14]) {
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.76, 8), chrome);
        fork.position.set(sx, -0.26, 0.24); fork.rotation.x = -0.52;
        steerPivot.add(fork);
      }
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.24, 12), chrome);
      nacelle.rotation.x = Math.PI / 2; nacelle.position.set(0, 0.04, 0.30);
      const hl = new THREE.Mesh(new THREE.CircleGeometry(0.105, 14), headMat);
      hl.position.set(0, 0.04, 0.43);
      // Connected swept-back chrome cruiser handlebars + risers + black rubber grips + raised dial
      for (const sx of [-0.08, 0.08]) {
        const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.22, 8), chrome);
        riser.position.set(sx, 0.12, 0.06); steerPivot.add(riser);
      }
      const barC = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.54, 8), chrome);
      barC.rotation.z = Math.PI / 2; barC.position.set(0, 0.22, 0.06);
      for (const sx of [-1, 1]) {
        const sweep = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.22, 8), chrome);
        sweep.rotation.z = Math.PI / 2; sweep.rotation.y = sx * -0.55; sweep.position.set(sx * 0.34, 0.215, 0.01);
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8), rubber);
        grip.rotation.z = Math.PI / 2; grip.rotation.y = sx * -0.55; grip.position.set(sx * 0.46, 0.21, -0.05);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.014, 0.02), chrome);
        lever.position.set(sx * 0.37, 0.20, 0.09);
        steerPivot.add(sweep, grip, lever);
      }
      const speedPod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16), chrome);
      speedPod.rotation.x = Math.PI / 2 - 0.55; speedPod.position.set(0, 0.30, 0.14);
      const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.09), dashMat);
      gPlane.position.set(0, 0.31, 0.10); gPlane.rotation.y = Math.PI; gPlane.rotation.x = -0.35;
      steerPivot.add(nacelle, hl, barC, speedPod, gPlane);
      group.add(tank, eng, seat, fenderF, fenderR, tl, steerPivot);
    }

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
        if (u.kind === 'dozer') u.toolPivot.rotation.x = -u.toolPos * 0.34;
        else if (u.kind === 'loader') u.toolPivot.rotation.x = -u.toolPos * 0.95;
        else if (u.kind === 'forklift') u.toolPivot.position.y = 0.25 + u.toolPos * 1.95;
        else if (u.kind === 'dumptruck') u.toolPivot.rotation.x = u.toolPos * 0.72;
        else if (u.kind === 'towtruck') u.toolPivot.rotation.x = -u.toolPos * 0.45;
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
