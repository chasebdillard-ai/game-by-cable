import * as THREE from 'three';
import type { Game } from './game';
import type { Vehicle } from './vehicle';
import { NPC, groundHeight } from './npc';
import type { Blip } from './ui';
import type { CharKey } from './characters';
import { actorFromNPC } from './cutscene';

// Act I missions 1-3 with in-engine cinemascope cutscenes, lip-synced character blocking,
// real hinged door boarding, dynamic objectives, and checkpoint retry.

class Marker {
  mesh: THREE.Mesh;
  constructor(scene: THREE.Scene, color = 0xf2c14e, r = 1.4, h = 2.6) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64;
    const g = c.getContext('2d')!; const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.9)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
    const t = new THREE.CanvasTexture(c);
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32, 1, true), new THREE.MeshBasicMaterial({ color, map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.mesh.renderOrder = 4; this.mesh.visible = false;
    scene.add(this.mesh);
  }
  at(p: THREE.Vector3 | null) { if (!p) { this.mesh.visible = false; return; } this.mesh.visible = true; this.mesh.position.set(p.x, p.y + 1.3, p.z); }
}

interface MissionDef { id: string; title: string; giver: string; letter: string; start: () => THREE.Vector3; requires?: string; reward: number }

export class Missions {
  done = new Set<string>();
  active: { id: string; step: number; t: number; data: any } | null = null;
  objective = '';
  private marker: Marker; private startMarkers: Marker[] = [];
  private failRetry: { id: string; t: number } | null = null;
  private npcs: NPC[] = [];
  private vehicles: Vehicle[] = [];
  private defs: MissionDef[];
  private target: THREE.Vector3 | null = null;
  private timer = 0; private timerOn = false;

  constructor(private g: Game) {
    this.marker = new Marker(g.scene, 0xf2c14e, 2.4, 3);
    const P = g.city.pois;
    this.defs = [
      { id: 'offTheBoat', title: 'Off the Boat', giver: 'Gino Valli', letter: 'G', start: () => P.pier.pos, reward: 50 },
      { id: 'breadAndButter', title: 'Bread and Butter', giver: 'Rosa Valli', letter: 'R', start: () => P.bakery.pos, requires: 'offTheBoat', reward: 40 },
      { id: 'protectionMoney', title: 'Protection Money', giver: 'Rosa Valli', letter: 'R', start: () => P.bakery.pos, requires: 'breadAndButter', reward: 60 },
    ];
    for (let i = 0; i < this.defs.length; i++) this.startMarkers.push(new Marker(g.scene, 0x7fd0ff, 1.0, 2.2));
  }

  reset() { this.cleanup(); this.done.clear(); this.active = null; this.failRetry = null; this.objective = ''; }
  private def(id: string) { return this.defs.find((d) => d.id === id)!; }
  private available() { return this.defs.filter((d) => !this.done.has(d.id) && (!d.requires || this.done.has(d.requires))); }

  hideMarkers() {
    this.marker.at(null);
    this.startMarkers.forEach((m) => m.at(null));
  }

  private cleanup() {
    this.g.cutscene?.skip();
    for (const n of this.npcs) n.dispose(this.g.scene);
    this.g.story = this.g.story.filter((s) => !this.npcs.includes(s));
    this.npcs = [];
    for (const v of this.vehicles) {
      if (v !== this.g.car && !v.owned) { v.dispose(this.g.scene); this.g.vehicles.splice(this.g.vehicles.indexOf(v), 1); }
      else v.mission = false;
    }
    this.vehicles = [];
    this.target = null; this.timerOn = false;
    this.g.hud.clearDialog();
  }

  start(id: string) {
    this.cleanup();
    this.failRetry = null;
    this.active = { id, step: 0, t: 0, data: {} };
    this.g.audio.blip();
    this[id as 'offTheBoat']?.call(this, 'init');
    this.g.saveGame('auto');
  }

  fail(reason: string) {
    if (!this.active) return;
    const id = this.active.id;
    this.cleanup();
    this.active = null; this.objective = '';
    this.failRetry = { id, t: 10 };
    this.g.hud.showBanner('MISSION FAILED', `${reason}. ${this.g.input.glyph('interact')} to retry.`, 3);
  }

  private complete() {
    const a = this.active!; const d = this.def(a.id);
    this.done.add(a.id);
    this.g.cash += d.reward; this.g.audio.cash();
    this.cleanup();
    this.active = null; this.objective = '';
    const next = this.available()[0];
    this.g.hud.showBanner('MISSION PASSED', `${d.title} · +$${d.reward}${next ? ` · Next: ${next.title} (${next.giver})` : ' · All Act I slice missions complete'}`, 4);
    this.g.saveGame('auto');
  }

  contextFor(p: THREE.Vector3): { label: string; act: () => void } | null {
    if (this.failRetry) return { label: `Retry ${this.def(this.failRetry.id).title}`, act: () => this.retry() };
    if (this.active) return null;
    for (const d of this.available()) if (d.start().distanceTo(p) < 2.8) return { label: `Start mission: ${d.title} (${d.giver})`, act: () => this.start(d.id) };
    return null;
  }
  private retry() {
    const id = this.failRetry!.id; this.failRetry = null;
    if (this.g.car) this.g.exitCar(true);
    const d = this.def(id);
    this.g.player.teleport(d.start().clone().add(new THREE.Vector3(0, 0.1, 0)));
    this.start(id);
  }

  blips(labels: boolean): Blip[] {
    const out: Blip[] = [];
    if (this.target) out.push({ x: this.target.x, z: this.target.z, color: '#f2c14e', kind: 'dot', label: labels ? 'Objective' : undefined });
    if (!this.active) for (const d of this.available()) { const p = d.start(); out.push({ x: p.x, z: p.z, color: '#7fd0ff', kind: 'mission', label: labels ? `${d.title} (${d.giver})` : d.letter }); }
    return out;
  }

  update(dt: number) {
    if (this.failRetry) { this.failRetry.t -= dt; if (this.failRetry.t <= 0) this.failRetry = null; }
    const av = this.active ? [] : this.available();
    this.startMarkers.forEach((m, i) => m.at(av[i] ? av[i].start() : null));
    this.marker.at(this.g.cutscene.active ? null : this.target);
    if (this.g.cutscene.active) return;
    if (this.timerOn) { this.timer -= dt; if (this.timer <= 0) { this.fail('Out of time'); return; } }
    if (!this.active) {
      const n = this.available()[0];
      this.objective = n ? `Next: ${n.title} — find ${n.giver.split(' ')[0]} (${n.letter} on the map)` : '';
      return;
    }
    this.active.t += dt;
    (this as any)[this.active.id]?.call(this, 'update', dt);
  }

  private say(lines: [string, string][]) { for (const [w, t] of lines) this.g.hud.say(w, t); }
  private timeStr() { const s = Math.max(0, Math.ceil(this.timer)); return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`; }
  private story(key: CharKey, pos: THREE.Vector3, name: string, tint?: Record<string, number>, hat = true) {
    const n = new NPC(this.g.scene, key, pos, { hat, tint });
    n.role = 'story'; n.name = name; n.health = 9999;
    this.npcs.push(n); this.g.story.push(n);
    return n;
  }

  // ======== Mission 1: Off the Boat ========
  private offTheBoat(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    if (ev === 'init') {
      const gino = this.story('Casual_Male', new THREE.Vector3(-58.5, 0.35, 134), 'Gino', { Shirt: 0x8a7a5a }, true);
      gino.idleYaw = 0; gino.yaw = 0; gino.mode = 'idle';
      a.data.gino = gino;
      const car = g.spawnVehicle('regent', P.pierBase.pos.clone(), Math.PI, 0x2c4636, 0.9);
      car.owned = true; car.mission = true; car.headlights = true;
      // Tuck a spare jerry can & travel duffel inside Gino's trunk
      car.trunkItems.jerrycan = 1; car.trunkItems.duffel = 1; car.syncTrunk();
      this.vehicles.push(car); a.data.car = car;
      this.target = gino.pos;
      this.objective = 'Walk down Pier 9 and meet your brother Gino';

      // Opening Cinematics: sweeping crane down Pier 9 past the illuminated 1954 troopship -> cut to Gino waiting
      g.cutscene.play({
        id: 'offTheBoat_intro',
        actors: { renzo: g.playerActor(), gino: actorFromNPC(gino) },
        shots: [
          {
            duration: 6.4,
            camFrom: [-62.4, 4.4, 162.2],
            camTo: [-61.8, 1.85, 150.8],
            lookFrom: [-47.5, 5.2, 152.5],
            lookTo: [-58.8, 1.48, 147.2],
            fov: 48,
            fovTo: 42,
            ease: 'smooth',
            handheld: 0.022,
            line: { who: 'Narrator', text: 'October 1954. Porto Vero. The troopship is three days late and the rain never stopped.' },
            actors: {
              renzo: { pos: [-56.0, 0.35, 150.6], walkTo: [-59.0, 0.35, 146.5], anim: 'Walk' },
              gino: { pos: [-58.5, 0.35, 134.0], yaw: 0, anim: 'Look' },
            },
          },
          {
            duration: 2.3,
            camFrom: [-56.9, 1.56, 137.4],
            camTo: [-57.2, 1.56, 136.5],
            lookFrom: [-58.5, 1.52, 134.0],
            lookTo: [-58.5, 1.55, 134.0],
            fov: 36,
            ease: 'out',
            handheld: 0.015,
            actors: {
              renzo: { pos: [-59.0, 0.35, 146.5], yaw: Math.PI, anim: 'Idle' },
              gino: { pos: [-58.5, 0.35, 134.0], yaw: 0, anim: 'Look', lookYaw: 0.12 },
            },
          },
        ],
        endRenzo: { pos: [-59.0, 0.35, 146.5], yaw: Math.PI, camYaw: 0, camPitch: -0.07 },
        onDone: () => {
          g.hud.showBanner('OFF THE BOAT', 'Gino Valli · Pier 9', 2.4);
          gino.pos.set(-58.5, 0.35, 134.0); gino.idleYaw = 0; gino.mode = 'idle';
        },
      });
      return;
    }

    const gino: NPC = a.data.gino, car: Vehicle = a.data.car;
    if (car.exploded || car.engine <= 0) { this.fail('Gino\'s Regent was wrecked'); return; }
    if (gino.dead) { this.fail('Gino got hurt'); return; }

    // Reunion cutscene on Pier 9
    if (a.step === 0 && g.player.pos.distanceTo(gino.pos) < 3.6) {
      a.step = 1;
      g.cutscene.play({
        id: 'offTheBoat_reunion',
        actors: { renzo: g.playerActor(), gino: actorFromNPC(gino) },
        shots: [
          {
            duration: 3.3,
            camFrom: [-57.4, 1.62, 137.0],
            camTo: [-57.5, 1.61, 136.6],
            lookFrom: [-58.5, 1.54, 134.0],
            fov: 35,
            handheld: 0.014,
            line: { who: 'Gino', text: 'Renzo! Look at you — the army fed you better than Ma ever did.', actor: 'gino' },
            actors: {
              renzo: { pos: [-58.5, 0.35, 136.1], yaw: Math.PI, anim: 'Listen' },
              gino: { pos: [-58.5, 0.35, 134.0], yaw: 0, anim: 'Talk' },
            },
          },
          {
            duration: 1.9,
            camFrom: [-59.5, 1.60, 133.2],
            camTo: [-59.4, 1.60, 133.5],
            lookFrom: [-58.5, 1.55, 136.1],
            fov: 34,
            handheld: 0.012,
            line: { who: 'Renzo', text: 'Gino. Where\'s Pop?', actor: 'renzo' },
            actors: {
              renzo: { pos: [-58.5, 0.35, 136.1], yaw: Math.PI, anim: 'Talk' },
              gino: { pos: [-58.5, 0.35, 134.0], yaw: 0, anim: 'Listen' },
            },
          },
          {
            duration: 5.6,
            camFrom: [-57.3, 1.58, 136.2],
            camTo: [-56.6, 1.72, 134.6],
            lookFrom: [-58.5, 1.53, 134.0],
            lookTo: [-59.8, 1.15, 119.5],
            fov: 36,
            fovTo: 42,
            ease: 'smooth',
            handheld: 0.015,
            line: { who: 'Gino', text: '...Not here. Come on, I\'ll tell you on the way. The car\'s at the end of the pier. You drive — my hands are shaking.', actor: 'gino' },
            actors: {
              renzo: { pos: [-58.5, 0.35, 136.1], yaw: Math.PI, anim: 'Listen' },
              gino: { pos: [-58.5, 0.35, 134.0], yaw: 0.3, anim: 'Talk', lookYaw: -0.25 },
            },
          },
        ],
        endRenzo: { pos: [-58.5, 0.35, 136.1], yaw: Math.PI, camYaw: 0, camPitch: -0.07 },
        onDone: () => {
          gino.pos.set(-58.5, 0.35, 134.0);
          gino.target = car.doorPos(-1);
          gino.mode = 'goto';
          this.target = car.pos;
          this.objective = `Get in Gino's Albrecht Regent (${g.input.glyph('enter')})`;
        },
      });
    }

    if (a.step === 1) this.target = car.pos;

    if (a.step === 2) {
      if (!a.data.lines && a.t > 0.6) {
        a.data.lines = true;
        this.say([
          ['Gino', 'Left at the harbor road, then up Via Lucella. Valli Motors — the sign\'s still crooked.'],
          ['Gino', 'Pop had a heart attack in August. That\'s what the paper said.'],
          ['Renzo', 'What do you say?'],
          ['Gino', 'I say men in good coats came to the shop the week before. I say I owe them money now. Fausto says don\'t talk about it in the car.'],
        ]);
      }
      if (g.car === car && car.pos.distanceTo(P.garage.pos) < 7 && Math.abs(car.speed) < 3.0) {
        a.step = 3;
        car.controls = { throttle: 0, brake: 1, steer: 0, handbrake: 1 };
        const pDoor = car.doorPos(-1);
        pDoor.y = groundHeight(pDoor.x, pDoor.z);
        const carFwd = car.forward;
        const sideOut = new THREE.Vector3(-carFwd.z, 0, carFwd.x).normalize(); // passenger right side
        const camA = pDoor.clone().addScaledVector(sideOut, 2.8).addScaledVector(carFwd, 2.2);
        const camB = pDoor.clone().addScaledVector(sideOut, 2.4).addScaledVector(carFwd, 1.4);
        camA.y = Math.max(1.55, pDoor.y + 1.55);
        camB.y = Math.max(1.60, pDoor.y + 1.60);
        const walkEnd = P.garage.pos.clone().add(new THREE.Vector3(0, 0, 2.5));
        walkEnd.y = groundHeight(walkEnd.x, walkEnd.z);
        const faceCarYaw = Math.atan2(car.pos.x - pDoor.x, car.pos.z - pDoor.z);

        g.cutscene.play({
          id: 'offTheBoat_arrival',
          actors: { gino: actorFromNPC(gino) },
          shots: [
            {
              duration: 5.0,
              camFrom: [camA.x, camA.y, camA.z],
              camTo: [camB.x, camB.y, camB.z],
              lookFrom: [pDoor.x, pDoor.y + 1.45, pDoor.z],
              lookTo: [car.pos.x, car.pos.y + 1.15, car.pos.z],
              fov: 40,
              handheld: 0.014,
              line: { who: 'Gino', text: 'Home sweet home. Rosa\'s been baking since four. Go see her at Forno Valli when you\'re ready.', actor: 'gino' },
              onStart: () => {
                g.removeOccupant(car, 'passenger');
                car.setDoor(-1, true);
                g.audio.carDoor(true);
              },
              actors: {
                gino: { pos: [pDoor.x, pDoor.y, pDoor.z], yaw: faceCarYaw, anim: 'Talk', visible: true },
              },
            },
            {
              duration: 1.5,
              camFrom: [camB.x, camB.y + 0.15, camB.z],
              camTo: [camB.x, camB.y + 0.3, camB.z],
              lookFrom: [pDoor.x, pDoor.y + 1.35, pDoor.z],
              lookTo: [walkEnd.x, walkEnd.y + 1.4, walkEnd.z],
              fov: 44,
              onStart: () => {
                car.setDoor(-1, false);
                g.audio.carDoor(false);
              },
              actors: {
                gino: { pos: [pDoor.x, pDoor.y, pDoor.z], walkTo: [walkEnd.x, walkEnd.y, walkEnd.z], anim: 'Walk', visible: true },
              },
            },
          ],
          onDone: () => {
            car.mission = false; car.owned = true;
            this.complete();
          },
        });
      }
    }
  }

  // ======== Mission 2: Bread and Butter ========
  private breadAndButter(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    if (ev === 'init') {
      const bx = P.bakery.pos.x, bz = P.bakery.pos.z, by = groundHeight(bx, bz);
      const rosa = this.story('OldClassy_Female', new THREE.Vector3(bx + 0.4, by, bz), 'Rosa', { Shirt: 0xe8dcc0 }, false);
      rosa.idleYaw = -Math.PI / 2; rosa.yaw = -Math.PI / 2; rosa.mode = 'idle';
      a.data.rosa = rosa;
      const truck = g.spawnVehicle('hauler', new THREE.Vector3(33.8, 0, bz - 9), Math.PI, 0xe6dac0, 0.06);
      truck.owned = true; truck.mission = true; truck.fuel = truck.spec.tank * 0.045;
      this.vehicles.push(truck); a.data.truck = truck;
      a.data.drops = [P.club.pos.clone().add(new THREE.Vector3(0, 0, -3)), new THREE.Vector3(-75, 0, -26), new THREE.Vector3(-25, 0, 101), new THREE.Vector3(-36, 0, -60)];
      a.data.drop = 0;
      this.target = truck.pos;
      this.objective = 'Get in the Forno Valli truck';

      g.cutscene.play({
        id: 'breadAndButter_intro',
        actors: { renzo: g.playerActor(), rosa: actorFromNPC(rosa) },
        shots: [
          {
            duration: 6.5,
            camFrom: [bx - 3.1, by + 1.62, bz + 1.3],
            camTo: [bx - 2.6, by + 1.58, bz + 0.85],
            lookFrom: [bx + 0.35, by + 1.48, bz],
            fov: 37,
            handheld: 0.015,
            line: { who: 'Rosa', text: 'Renzo! Thank God. Six orders and Tito quit on me. Take the truck — and fill it first, the needle\'s on empty.', actor: 'rosa' },
            actors: {
              renzo: { pos: [bx - 1.45, by, bz], yaw: Math.PI / 2, anim: 'Listen' },
              rosa: { pos: [bx + 0.4, by, bz], yaw: -Math.PI / 2, anim: 'Talk' },
            },
          },
          {
            duration: 6.9,
            camFrom: [truck.pos.x - 4.4, 1.4, truck.pos.z + 3.4],
            camTo: [truck.pos.x - 3.8, 1.65, truck.pos.z - 2.8],
            lookFrom: [truck.pos.x, 1.05, truck.pos.z],
            fov: 42,
            ease: 'smooth',
            handheld: 0.016,
            line: { who: 'Rosa', text: 'Halo Gasoline is right up the street. Then the club, the Fiorellos, the harbor café and Father Amato\'s rectory.', actor: 'rosa' },
            actors: {
              renzo: { pos: [bx - 1.45, by, bz], yaw: Math.PI, anim: 'Look' },
              rosa: { pos: [bx + 0.4, by, bz], yaw: -Math.PI / 2, anim: 'Talk' },
            },
          },
        ],
        endRenzo: { pos: [bx - 1.45, by, bz], yaw: Math.PI, camYaw: 0, camPitch: -0.07 },
        onDone: () => {
          g.hud.showBanner('BREAD AND BUTTER', 'Rosa Valli · Forno Valli', 2.2);
          rosa.pos.set(bx + 0.4, by, bz); rosa.idleYaw = -Math.PI / 2; rosa.mode = 'idle';
        },
      });
      return;
    }

    const truck: Vehicle = a.data.truck;
    const rosa: NPC = a.data.rosa;
    if (truck.exploded || truck.engine <= 0) { this.fail('The bakery truck was wrecked'); return; }
    if (a.step === 0) {
      this.target = truck.pos;
      if (g.car === truck) { a.step = 1; this.target = P.pumpA.pos; this.objective = 'The truck is nearly dry: fill up at Halo Gasoline'; }
    } else if (a.step === 1) {
      if (g.car !== truck) this.objective = 'Get back in the truck';
      else this.objective = truck.fuel <= 0 ? 'Out of gas! Push on — the pumps are close (or walk and use the jerry can at the station)' : 'Fill up at Halo Gasoline: stop at a pump';
      if (truck.fuel <= 0 && g.player.pos.distanceTo(P.pumpA.pos) < 40 && g.car !== truck && !a.data.can) { a.data.can = true; truck.fuel = 1.2; g.hud.showToast('The attendant walks a jerry can over to the truck'); }
    } else if (a.step === 2) {
      const drops: THREE.Vector3[] = a.data.drops;
      const dp = drops[a.data.drop];
      this.target = dp;
      this.objective = `Deliver the bread (${a.data.drop + 1}/${drops.length}) · ${this.timeStr()}`;
      if (g.car === truck && truck.pos.distanceTo(dp) < 5.5 && Math.abs(truck.speed) < 2.8) {
        a.data.drop++; g.cash += 2; g.audio.cash();
        g.hud.showToast(['Club Corallo: "Grazie, tell Rosa the cannoli were perfect."', 'The Fiorellos tip you two bits.', 'Harbor café: "Late again, but we\'ll forgive Rosa."', 'Father Amato blesses the bread — and you.'][a.data.drop - 1] || 'Delivered', 3);
        if (a.data.drop >= drops.length) { a.step = 3; this.timerOn = false; this.target = P.bakery.pos; }
      }
    } else if (a.step === 3) {
      this.objective = 'Bring the truck back to Forno Valli';
      if (g.car === truck && truck.pos.distanceTo(P.bakery.pos) < 8 && Math.abs(truck.speed) < 2.5) {
        a.step = 4;
        truck.controls = { throttle: 0, brake: 1, steer: 0, handbrake: 1 };
        const bx = P.bakery.pos.x, bz = P.bakery.pos.z, by = groundHeight(bx, bz);
        g.cutscene.play({
          id: 'breadAndButter_outro',
          actors: { rosa: actorFromNPC(rosa) },
          shots: [
            {
              duration: 5.2,
              camFrom: [bx - 3.2, by + 1.55, bz + 1.4],
              camTo: [bx - 2.6, by + 1.55, bz - 0.6],
              lookFrom: [bx + 0.2, by + 1.48, bz],
              fov: 38,
              handheld: 0.015,
              line: { who: 'Rosa', text: 'All of them? Before seven? You\'re hired. Here — and don\'t tell Gino I pay better than he does.', actor: 'rosa' },
              actors: {
                rosa: { pos: [bx + 0.4, by, bz], yaw: -Math.PI / 2, anim: 'Talk' },
              },
            },
          ],
          onDone: () => this.complete(),
        });
      }
    }
  }

  // ======== Mission 3: Protection Money ========
  private protectionMoney(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    if (ev === 'init') {
      const bx = P.bakery.pos.x, bz = P.bakery.pos.z, by = groundHeight(bx, bz);
      const rosa = this.story('OldClassy_Female', new THREE.Vector3(bx + 0.6, by, bz + 1.1), 'Rosa', { Shirt: 0xe8dcc0 }, false);
      rosa.idleYaw = -Math.PI * 0.65; rosa.mode = 'idle';
      a.data.rosa = rosa;
      a.data.enemies = [];
      const positions: [number, number][] = [
        [bx - 2.0, bz - 0.2],
        [bx - 1.2, bz - 1.5],
        [bx - 1.1, bz + 1.3],
      ];
      for (let i = 0; i < 3; i++) {
        const [ex, ez] = positions[i];
        const ey = groundHeight(ex, ez);
        const e = new NPC(g.scene, i === 0 ? 'Suit_Male' : 'Worker_Male', new THREE.Vector3(ex, ey, ez), { hat: true, tint: { Black: 0x3a2a22, Shirt: 0x6a5a4a } });
        e.role = 'enemy'; e.name = 'Ferrante collector'; e.health = e.maxHealth = 55; e.mode = 'idle'; e.idleYaw = -Math.PI / 2;
        e.onAttack = (_n, dmg) => { const dealt = g.player.damage(dmg, e.pos); g.audio.punch(dealt > 0); if (dealt) g.cam.addShake(0.25); };
        this.npcs.push(e); g.story.push(e); a.data.enemies.push(e);
      }
      const lead: NPC = a.data.enemies[0];
      const thug1: NPC = a.data.enemies[1];
      const thug2: NPC = a.data.enemies[2];
      this.objective = 'Throw out the three Ferrante collectors';
      this.target = null;
      a.data.started = false;

      g.cutscene.play({
        id: 'protectionMoney_intro',
        actors: {
          renzo: g.playerActor(),
          rosa: actorFromNPC(rosa),
          lead: actorFromNPC(lead),
          thug1: actorFromNPC(thug1),
          thug2: actorFromNPC(thug2),
        },
        shots: [
          {
            duration: 5.0,
            camFrom: [bx - 6.6, by + 1.25, bz + 3.4],
            camTo: [bx - 3.9, by + 1.56, bz + 2.9],
            lookFrom: [bx + 0.2, by + 1.45, bz + 0.8],
            fov: 40,
            handheld: 0.02,
            line: { who: 'Rosa', text: 'They came back. Ferrante\'s collectors. They want twenty a week "for protection" — from them!', actor: 'rosa' },
            actors: {
              renzo: { pos: [bx - 4.9, by, bz - 0.2], yaw: Math.PI / 2, anim: 'Listen' },
              rosa: { pos: [bx + 0.6, by, bz + 1.1], yaw: -Math.PI * 0.68, anim: 'Angry' },
              lead: { pos: [bx - 2.0, by, bz - 0.2], yaw: -Math.PI / 2, anim: 'Idle' },
              thug1: { pos: [bx - 1.2, by, bz - 1.5], yaw: -Math.PI * 0.42, anim: 'Idle' },
              thug2: { pos: [bx - 1.1, by, bz + 1.3], yaw: -Math.PI * 0.58, anim: 'Idle' },
            },
          },
          {
            duration: 3.3,
            camFrom: [bx - 3.7, by + 1.44, bz - 1.15],
            camTo: [bx - 3.35, by + 1.52, bz - 0.9],
            lookFrom: [bx - 2.0, by + 1.56, bz - 0.2],
            fov: 33,
            handheld: 0.016,
            line: { who: 'Collector', text: 'Hey, soldier boy. This is grown-up business. Walk away.', actor: 'lead' },
            actors: {
              lead: { pos: [bx - 2.0, by, bz - 0.2], yaw: -Math.PI / 2, anim: 'Angry' },
              thug1: { pos: [bx - 1.2, by, bz - 1.5], yaw: -Math.PI * 0.42, anim: 'Look' },
              thug2: { pos: [bx - 1.1, by, bz + 1.3], yaw: -Math.PI * 0.58, anim: 'Look' },
            },
          },
          {
            duration: 2.2,
            camFrom: [bx - 2.65, by + 1.56, bz + 0.55],
            camTo: [bx - 2.9, by + 1.54, bz + 0.35],
            lookFrom: [bx - 4.4, by + 1.56, bz - 0.2],
            fov: 34,
            handheld: 0.014,
            line: { who: 'Renzo', text: 'Get out of my sister\'s shop.', actor: 'renzo' },
            actors: {
              renzo: { pos: [bx - 4.9, by, bz - 0.2], walkTo: [bx - 4.1, by, bz - 0.2], yaw: Math.PI / 2, anim: 'Walk' },
              lead: { pos: [bx - 2.0, by, bz - 0.2], yaw: -Math.PI / 2, anim: 'Listen' },
            },
          },
        ],
        endRenzo: { pos: [bx - 4.1, by, bz - 0.2], yaw: Math.PI / 2, camYaw: -Math.PI / 2, camPitch: -0.06 },
        onDone: () => {
          g.hud.showBanner('PROTECTION MONEY', 'Defend Forno Valli', 2.0);
          a.data.started = true;
          a.data.enemies.forEach((e: NPC) => { e.mode = 'fight'; });
          g.hud.showToast(`Punch: ${g.input.glyph('attack')} · Block: ${g.input.glyph('aim')} · Weapons: 1–4`, 3.5);
        },
      });
      return;
    }

    const enemies: NPC[] = a.data.enemies;
    const rosa: NPC = a.data.rosa;
    if (!a.data.started && a.t > 1) {
      a.data.started = true;
      enemies.forEach((e) => (e.mode = 'fight'));
    }
    const left = enemies.filter((e) => e.mode !== 'down').length;
    this.objective = `Throw out the Ferrante collectors (${3 - left}/3)`;
    if (left === 0 && !a.data.end) {
      a.data.end = true;
      const bx = P.bakery.pos.x, bz = P.bakery.pos.z, by = groundHeight(bx, bz);
      g.cutscene.play({
        id: 'protectionMoney_outro',
        actors: { renzo: g.playerActor(), rosa: actorFromNPC(rosa) },
        shots: [
          {
            duration: 3.1,
            camFrom: [bx - 3.0, by + 1.56, bz + 1.7],
            camTo: [bx - 2.7, by + 1.56, bz + 1.35],
            lookFrom: [bx + 0.25, by + 1.5, bz + 0.7],
            fov: 36,
            handheld: 0.015,
            line: { who: 'Rosa', text: 'Madonna... Renzo, they\'ll be back with more. But thank you.', actor: 'rosa' },
            actors: {
              renzo: { pos: [bx - 1.4, by, bz + 0.5], yaw: Math.PI / 2, anim: 'Listen' },
              rosa: { pos: [bx + 0.35, by, bz + 0.75], yaw: -Math.PI / 2, anim: 'Talk' },
            },
          },
          {
            duration: 1.9,
            camFrom: [bx - 0.1, by + 1.58, bz + 1.35],
            camTo: [bx - 0.35, by + 1.58, bz + 1.15],
            lookFrom: [bx - 1.4, by + 1.56, bz + 0.5],
            fov: 33,
            handheld: 0.012,
            line: { who: 'Renzo', text: 'Let them come.', actor: 'renzo' },
            actors: {
              renzo: { pos: [bx - 1.4, by, bz + 0.5], yaw: Math.PI / 2, anim: 'Talk' },
              rosa: { pos: [bx + 0.35, by, bz + 0.75], yaw: -Math.PI / 2, anim: 'Listen' },
            },
          },
        ],
        endRenzo: { pos: [bx - 1.4, by, bz + 0.5], yaw: -Math.PI / 2, camYaw: Math.PI / 2, camPitch: -0.07 },
        onDone: () => this.complete(),
      });
    }
  }

  // ---- hooks from the game ----
  onEnterCar(v: Vehicle) {
    const a = this.active; if (!a) return;
    if (a.id === 'offTheBoat' && v === a.data.car) {
      if (a.step === 1) {
        a.step = 2; a.t = 0;
        const gino: NPC = a.data.gino; gino.model.root.visible = false; gino.mode = 'idle'; gino.pos.set(0, -50, 0);
        // Physically pop Gino's passenger door open, seat him beside Renzo, and slam it shut!
        v.setDoor(-1, true);
        this.g.audio.carDoor(true);
        this.g.seatOccupant(v, 'Casual_Male', -1, 'passenger', true);
        setTimeout(() => { v.setDoor(-1, false); this.g.audio.carDoor(false); }, 420);
        this.target = this.g.city.pois.garage.pos;
        this.objective = 'Drive Gino home to Valli Motors';
      } else if (a.step === 2) {
        // Restore driving objective cleanly whenever Renzo gets back into the car!
        this.target = this.g.city.pois.garage.pos;
        this.objective = 'Drive Gino home to Valli Motors';
      }
    }
  }
  onExitCar(v: Vehicle) {
    const a = this.active; if (!a) return;
    if (a.id === 'offTheBoat' && a.step === 2 && v === a.data.car) {
      this.target = v.pos;
      this.objective = 'Get back in the car — Gino is waiting';
    }
  }
  onRefuel() {
    const a = this.active; if (!a) return;
    if (a.id === 'breadAndButter' && a.step === 1) { a.step = 2; this.timer = 240; this.timerOn = true; this.g.hud.showToast('Deliveries before 7:00 — go!', 2.5); }
  }
  onNpcDown(n: NPC) {
    if (this.active?.id === 'protectionMoney' && n.role === 'enemy') {
      for (let i = 0; i < 25; i++) this.g.dust.emit(n.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3), 2.2, 0.5, 1.6, 0xf4efe4, 0.7);
      this.g.audio.punch(true); this.g.stats.fights++;
    }
  }
}
