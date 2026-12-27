import * as THREE from 'three';
import type { Game } from './game';
import type { Vehicle } from './vehicle';
import { NPC, groundHeight } from './npc';
import type { Blip } from './ui';
import { CAST_LOOKS, HAT_COLORS, MALE_SUIT_PALETTE, type CharKey, type HatStyle } from './characters';
import { actorFromNPC } from './cutscene';

// Act I missions 1-3 with in-engine cinemascope cutscenes, lip-synced character blocking,
// real hinged door boarding, dynamic objectives, and checkpoint retry.

import { cloneAsset } from './fleetAssets';
import { VENUE_SITES, siteToWorld, gymRingCenter } from './venueSites';
import { steerToward } from './traffic';

class Marker {
  mesh: THREE.Mesh;
  constructor(scene: THREE.Scene, color = 0xd9ad52, r = 1.4, _h = 0.08) {
    const geo = new THREE.RingGeometry(r * 0.72, r * 0.86, 40);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.48, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    );
    this.mesh.renderOrder = 4; this.mesh.visible = false;
    scene.add(this.mesh);
  }
  at(p: THREE.Vector3 | null) { if (!p) { this.mesh.visible = false; return; } this.mesh.visible = true; this.mesh.position.set(p.x, p.y + 0.06, p.z); }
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
  private extras: THREE.Object3D[] = [];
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
      { id: 'uncleFausto', title: 'Uncle Fausto', giver: 'Fausto Ricci', letter: 'F', start: () => P.club.pos, requires: 'protectionMoney', reward: 150 },
      { id: 'ginosMarker', title: "Gino's Marker", giver: 'Fausto Ricci', letter: 'F', start: () => P.club.pos, requires: 'uncleFausto', reward: 300 },
      { id: 'hotIron', title: 'Hot Iron', giver: 'Tavi Russo', letter: 'T', start: () => P.chop.pos, requires: 'ginosMarker', reward: 350 },
      { id: 'paperRoute', title: 'Paper Route', giver: 'Fausto Ricci', letter: 'F', start: () => P.club.pos, requires: 'hotIron', reward: 250 },
      { id: 'shootingGallery', title: 'The Shooting Gallery', giver: 'Fausto Ricci', letter: 'F', start: () => P.club.pos, requires: 'paperRoute', reward: 400 },
      { id: 'rainCheck', title: 'Rain Check', giver: 'Don Aurelio Brancati', letter: 'B', start: () => P.church.pos, requires: 'shootingGallery', reward: 600 },
      { id: 'lastCallAlabaster', title: 'Last Call at the Alabaster', giver: 'Teddy Silk', letter: 'S', start: () => P.club.pos, requires: 'rainCheck', reward: 500 },
      { id: 'whoseGarage', title: 'Whose Garage?', giver: 'Gino Valli', letter: 'G', start: () => P.garage.pos, requires: 'lastCallAlabaster', reward: 750 },
      { id: 'kissTheRing', title: 'Kiss the Ring', giver: 'Don Aurelio Brancati', letter: 'B', start: () => P.club.pos, requires: 'whoseGarage', reward: 1500 },
      { id: 'ironAndAsphalt', title: 'Iron and Asphalt', giver: 'Gino Valli', letter: 'G', start: () => new THREE.Vector3(194, 0, 108), requires: 'kissTheRing', reward: 900 },
      { id: 'docksideManifest', title: 'The Midnight Manifest', giver: 'Tavi Russo', letter: 'T', start: () => new THREE.Vector3(166, 0, 124), requires: 'ironAndAsphalt', reward: 1200 },
      { id: 'harborRun', title: 'Run the Channel', giver: 'Nino', letter: 'N', start: () => new THREE.Vector3(222, 0.35, 146), requires: 'docksideManifest', reward: 1400 },
      { id: 'theSyndicateOath', title: 'Porto Vero Rising', giver: 'Don Aurelio Brancati', letter: 'B', start: () => P.church.pos, requires: 'harborRun', reward: 2500 },
      { id: 'fixIsIn', title: 'The Fix Is In', giver: 'Fausto Ricci', letter: 'F', start: () => P.gym.pos, requires: 'theSyndicateOath', reward: 1200 },
      { id: 'armored', title: 'Armored', giver: 'Tavi Russo', letter: 'T', start: () => P.chop.pos.clone().add(new THREE.Vector3(0, 0, 3.2)), requires: 'fixIsIn', reward: 6000 },
      { id: 'whitewalls', title: 'Whitewalls', giver: 'Rocco Corvo', letter: 'C', start: () => new THREE.Vector3(-156, 0.15, -233.4), requires: 'armored', reward: 500 },
    ];
    for (let i = 0; i < this.defs.length; i++) this.startMarkers.push(new Marker(g.scene, 0x7fd0ff, 1.0, 2.2));
  }

  /** QA/playtest helper: mark prerequisites complete and jump directly into any Act I mission. */
  jumpTo(id: string) {
    const idx = this.defs.findIndex((d) => d.id === id);
    if (idx < 0) return;
    this.done.clear();
    for (let i = 0; i < idx; i++) this.done.add(this.defs[i].id);
    if (this.g.car) this.g.exitCar(true);
    this.start(id);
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
    if (this.g.player?.model.kitOn) this.g.changeKit(false);
    for (const n of this.npcs) n.dispose(this.g.scene);
    this.g.story = this.g.story.filter((s) => !this.npcs.includes(s));
    this.npcs = [];
    for (const v of this.vehicles) {
      if (v !== this.g.car && !v.owned) { v.dispose(this.g.scene); this.g.vehicles.splice(this.g.vehicles.indexOf(v), 1); }
      else v.mission = false;
    }
    this.vehicles = [];
    for (const e of this.extras) this.g.scene.remove(e);
    this.extras = [];
    this.target = null; this.timerOn = false;
    this.g.hud.clearDialog();
    const bn = document.getElementById('banner');
    if (bn) bn.classList.remove('show');
  }

  start(id: string) {
    this.cleanup();
    this.failRetry = null;
    this.active = { id, step: 0, t: 0, data: {} };
    this.g.audio.blip();
    (this as any)[id]?.call(this, 'init');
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
    this.g.hud.showBanner('MISSION PASSED', `${d.title} · +$${d.reward}${next ? ` · Next: ${next.title} (${next.giver})` : ' · More of Act II is on the way'}`, 4.5);
    this.g.saveGame('auto');
  }

  contextFor(p: THREE.Vector3): { label: string; act: () => void } | null {
    if (this.failRetry) return { label: `Retry ${this.def(this.failRetry.id).title}`, act: () => this.retry() };
    if (this.active) {
      const fn = this.active.data.ctx as ((pos: THREE.Vector3) => { label: string; act: () => void } | null) | undefined;
      return fn ? fn(p) : null;
    }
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
    const look = CAST_LOOKS[name];
    const hatStyle: HatStyle = look ? look.hatStyle : (hat ? 'fedora' : 'none');
    const finalTint = look?.suitTint ? { ...tint, Black: look.suitTint } : tint;
    const n = new NPC(this.g.scene, key, pos, {
      hat: hatStyle !== 'none',
      hatStyle,
      hatColor: look?.hatColor,
      tint: finalTint,
      variant: look?.variant,
      emissiveLift: look?.emissiveLift ?? 0.06,
    });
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
      car.owned = true; car.mission = true; car.headlights = g.env.night > 0.32 || g.env.dusk > 0.55;
      // Tuck a spare jerry can & travel duffel inside Gino's trunk
      car.trunkItems.jerrycan = 1; car.trunkItems.duffel = 1; car.syncTrunk();
      this.vehicles.push(car); a.data.car = car;
      this.target = gino.pos;
      this.objective = 'Walk down Pier 9 and meet your brother Gino';

      // Opening Cinematics: 4-shot movie opening — aerial harbor bay title card -> troopship crane -> Renzo stepping ashore -> Gino waiting
      g.cutscene.play({
        id: 'offTheBoat_intro',
        actors: { renzo: g.playerActor(), gino: actorFromNPC(gino) },
        shots: [
          {
            duration: 4.2,
            camFrom: [-88, 16.5, 198],
            camTo: [-69, 9.2, 174],
            lookFrom: [-38, 4.5, 118],
            lookTo: [-52, 4.2, 146],
            fov: 50,
            fovTo: 45,
            ease: 'smooth',
            handheld: 0.012,
            titleCard: { kicker: 'A GAME BY CABLE ORIGINAL', title: 'SILENT OATH', sub: 'Porto Vero · October 1954' },
            actors: {
              renzo: { pos: [-56.0, 0.35, 150.6], yaw: Math.PI, anim: 'Idle' },
              gino: { pos: [-58.5, 0.35, 134.0], yaw: 0, anim: 'Look' },
            },
          },
          {
            duration: 6.2,
            camFrom: [-62.4, 4.4, 162.2],
            camTo: [-61.8, 1.85, 150.8],
            lookFrom: [-47.5, 5.2, 152.5],
            lookTo: [-58.8, 1.48, 147.2],
            fov: 46,
            fovTo: 40,
            ease: 'smooth',
            handheld: 0.022,
            followActor: 'renzo',
            line: { who: 'Narrator', text: 'October 1954. Porto Vero. The troopship is three days late and the rain never stopped.' },
            actors: {
              renzo: { pos: [-56.0, 0.35, 150.6], walkTo: [-59.0, 0.35, 146.5], anim: 'Walk' },
              gino: { pos: [-58.5, 0.35, 134.0], yaw: 0, anim: 'Look' },
            },
          },
          {
            duration: 2.8,
            camFrom: [-56.9, 1.56, 137.4],
            camTo: [-57.2, 1.56, 136.5],
            lookFrom: [-58.5, 1.52, 134.0],
            lookTo: [-58.5, 1.55, 134.0],
            fov: 35,
            ease: 'out',
            handheld: 0.014,
            actors: {
              renzo: { pos: [-59.0, 0.35, 146.5], yaw: Math.PI, anim: 'Idle' },
              gino: { pos: [-58.5, 0.35, 134.0], yaw: 0, anim: 'Look', lookYaw: 0.14 },
            },
          },
          {
            duration: 2.0,
            camFrom: [-60.5, 2.2, 151.0],
            camTo: [-59.0, 1.9, 149.8],
            lookFrom: [-58.8, 1.4, 140.0],
            fov: 48,
            fovTo: 60,
            ease: 'out',
            handheld: 0.008,
            actors: {
              renzo: { pos: [-59.0, 0.35, 146.5], yaw: Math.PI, anim: 'Idle' },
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

  // Helper to spawn an armed enemy hooked into Game.npcShoot
  private enemy(key: CharKey, pos: THREE.Vector3, name: string, hp = 60, gun: 'none' | 'revolver' | 'shotgun' | 'tommy' = 'none', tint = 0x2c362e) {
    const pick = Math.random();
    const hatStyle: HatStyle = pick < 0.45 ? 'none' : pick < 0.78 ? 'flatcap' : 'fedora';
    const hcPool = hatStyle !== 'none' ? HAT_COLORS[hatStyle] : [];
    const hatColor = hcPool.length ? hcPool[Math.floor(Math.random() * hcPool.length)] : undefined;
    const suitTint = Math.random() < 0.45 ? MALE_SUIT_PALETTE[Math.floor(Math.random() * MALE_SUIT_PALETTE.length)] : tint;
    const e = new NPC(this.g.scene, key, pos, { hat: hatStyle !== 'none', hatStyle, hatColor, tint: { Black: suitTint, Shirt: 0x6a645a }, emissiveLift: 0.08 });
    e.role = 'enemy'; e.name = name; e.health = e.maxHealth = hp; e.mode = 'idle';
    e.onAttack = (_n, dmg) => { const dealt = this.g.player.damage(dmg, e.pos); this.g.audio.punch(dealt > 0); if (dealt) this.g.cam.addShake(0.22); };
    e.onShoot = (n, orig, tgt, w) => this.g.npcShoot(n, orig, tgt, w);
    if (gun !== 'none') e.equip(gun);
    this.npcs.push(e); this.g.story.push(e);
    return e;
  }

  // ======== Mission 4: Uncle Fausto ========
  private uncleFausto(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const cx = P.club.pos.x, cz = P.club.pos.z, cy = groundHeight(cx, cz);
    const court = new THREE.Vector3(-40, 0, -64);
    if (ev === 'init') {
      const fausto = this.story('OldClassy_Male', new THREE.Vector3(cx, cy, cz), 'Fausto', { Black: 0x1e1f24 }, true);
      fausto.idleYaw = Math.PI; fausto.mode = 'idle';
      const car = g.spawnVehicle('regent', new THREE.Vector3(cx + 4.5, 0, cz - 3.5), Math.PI / 2, 0x121316, 0.9);
      car.mission = true; car.owned = true;
      this.vehicles.push(car);
      const debtor = this.story('Worker_Male', new THREE.Vector3(-45.5, groundHeight(-45.5, -64), -64), 'Debtor', { Black: 0x4c4033 }, true);
      debtor.idleYaw = Math.PI / 2; debtor.mode = 'idle';
      a.data = { fausto, car, debtor };
      this.objective = 'Drive Uncle Fausto to Mulberry Court';
      g.cutscene.play({
        id: 'uncleFausto_intro',
        actors: { renzo: g.playerActor(), fausto: actorFromNPC(fausto) },
        shots: [
          { duration: 4.5, camFrom: [cx - 2.4, cy + 1.62, cz - 2.8], camTo: [cx - 1.6, cy + 1.6, cz - 2.2], lookFrom: [cx, cy + 1.54, cz], fov: 36, line: { who: 'Fausto', text: "Renzo Valli. Come here, let me look at you. You got your father's shoulders and your mother's worry.", actor: 'fausto' }, actors: { renzo: { pos: [cx, cy, cz - 2.0], yaw: 0, anim: 'Listen' }, fausto: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' } } },
          { duration: 2.2, camFrom: [cx + 1.4, cy + 1.6, cz + 0.5], lookFrom: [cx, cy + 1.54, cz - 2.0], fov: 34, line: { who: 'Renzo', text: 'Uncle Fausto. You carried him.', actor: 'renzo' }, actors: { renzo: { pos: [cx, cy, cz - 2.0], yaw: 0, anim: 'Talk' } } },
          { duration: 4.2, camFrom: [cx - 2.0, cy + 1.62, cz - 2.4], lookFrom: [cx, cy + 1.55, cz], fov: 35, line: { who: 'Fausto', text: 'I carried him, I buried him, and I paid the priest. Sit. Have a coffee. Nobody talks business without coffee.', actor: 'fausto' }, actors: { fausto: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' } } },
          { duration: 4.2, camFrom: [cx + 1.8, cy + 1.62, cz - 2.6], lookFrom: [cx, cy + 1.54, cz], fov: 35, line: { who: 'Fausto', text: "With what, your army pension? No. You'll work it off. Drive me to Mulberry Court. A gentleman there forgot what day it is.", actor: 'fausto' }, actors: { fausto: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' } } },
        ],
        endRenzo: { pos: [cx + 2.2, cy, cz - 2.4], yaw: Math.PI / 2, camYaw: -Math.PI / 2, camPitch: -0.06 },
        onDone: () => {
          fausto.model.root.visible = false;
          g.seatOccupant(car, 'OldClassy_Male', -1, 'passenger', true);
          this.target = court;
          g.hud.showBanner('UNCLE FAUSTO', 'Take the black Albrecht Regent to Mulberry Court', 2.4);
          this.say([['Fausto', "Slow down. A man in my position doesn't arrive, he appears."]]);
        },
      });
      return;
    }
    const { fausto, car, debtor } = a.data as { fausto: NPC; car: Vehicle; debtor: NPC };
    if (car.exploded || car.engine <= 0) { this.fail("Fausto's sedan was wrecked"); return; }
    if (a.step === 0 && g.car === car && car.pos.distanceTo(court) < 10) {
      a.step = 1;
      this.target = null;
      g.exitCar(true);
      fausto.model.root.visible = true;
      g.cutscene.play({
        id: 'uncleFausto_debtor',
        actors: { renzo: g.playerActor(), fausto: actorFromNPC(fausto), debtor: actorFromNPC(debtor) },
        shots: [
          { duration: 3.1, camFrom: [-41.8, 1.6, -61.8], lookFrom: [-45.5, 1.5, -64], fov: 36, line: { who: 'Debtor', text: "Mister Ricci, I swear, Friday, I'll have it all Friday!", actor: 'debtor' }, actors: { debtor: { pos: [-45.5, 0.15, -64], yaw: Math.PI / 2, anim: 'Angry' }, fausto: { pos: [-43.4, 0.15, -64], yaw: -Math.PI / 2, anim: 'Listen' }, renzo: { pos: [-42.2, 0.15, -62.8], yaw: -Math.PI * 0.65, anim: 'Idle' } } },
          { duration: 4.8, camFrom: [-46.2, 1.62, -62.0], lookFrom: [-43.4, 1.55, -64], fov: 35, line: { who: 'Fausto', text: "You said Friday last Friday, Carmine. Today is the Friday after Friday. Look at my driver. He's been to Korea. He's very bored.", actor: 'fausto' }, actors: { fausto: { pos: [-43.4, 0.15, -64], yaw: -Math.PI / 2, anim: 'Talk' } } },
          { duration: 3.0, camFrom: [-41.2, 1.65, -61.8], lookFrom: [-43.4, 1.5, -64], fov: 38, line: { who: 'Fausto', text: "See? Nobody bled. That's the art of it. Your father understood. Mostly.", actor: 'fausto' }, actors: { fausto: { pos: [-43.4, 0.15, -64], yaw: Math.PI / 2, anim: 'Talk' } } },
        ],
        endRenzo: { pos: [-42.0, 0.15, -62.8], yaw: 0, camYaw: Math.PI, camPitch: -0.06 },
        onDone: () => {
          fausto.model.root.visible = false;
          this.target = P.club.pos;
          this.objective = 'Drive Uncle Fausto back to Club Corallo';
        },
      });
    } else if (a.step === 1 && g.car === car && car.pos.distanceTo(P.club.pos) < 11) {
      this.complete();
    }
  }

  // ======== Mission 5: Gino's Marker ========
  private ginosMarker(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const drops = [
      new THREE.Vector3(-40, 0, -24),
      new THREE.Vector3(30, 0, -24),
      new THREE.Vector3(30, 0, 36),
      new THREE.Vector3(96, 0, 36),
      new THREE.Vector3(96, 0, -96),
      new THREE.Vector3(-36, 0, -96),
    ];
    if (ev === 'init') {
      const cx = P.club.pos.x, cz = P.club.pos.z, cy = groundHeight(cx, cz);
      const fausto = this.story('OldClassy_Male', new THREE.Vector3(cx, cy, cz), 'Fausto', { Black: 0x1e1f24 }, true);
      a.data = { idx: 0, fausto };
      this.target = drops[0];
      this.objective = 'Collect numbers drops (0/6)';
      g.cutscene.play({
        id: 'ginosMarker_intro',
        actors: { renzo: g.playerActor(), fausto: actorFromNPC(fausto) },
        shots: [
          { duration: 4.4, camFrom: [cx - 2.2, cy + 1.6, cz - 2.6], lookFrom: [cx, cy + 1.54, cz], fov: 36, line: { who: 'Fausto', text: "Six drops, six envelopes. Slips go in, money comes out. Don't read them, don't lose them, don't stop for anybody in a blue hat.", actor: 'fausto' }, actors: { renzo: { pos: [cx, cy, cz - 2.0], yaw: 0, anim: 'Listen' }, fausto: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' } } },
          { duration: 2.3, camFrom: [cx + 1.4, cy + 1.6, cz + 0.3], lookFrom: [cx, cy + 1.54, cz - 2.0], fov: 35, line: { who: 'Renzo', text: 'And if somebody in a blue hat stops for me?', actor: 'renzo' }, actors: { renzo: { pos: [cx, cy, cz - 2.0], yaw: 0, anim: 'Talk' } } },
          { duration: 2.8, camFrom: [cx - 1.8, cy + 1.6, cz - 2.2], lookFrom: [cx, cy + 1.54, cz], fov: 35, line: { who: 'Fausto', text: "Then you run like your mother's calling you for supper.", actor: 'fausto' }, actors: { fausto: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' } } },
        ],
        endRenzo: { pos: [cx, cy, cz - 2.2], yaw: Math.PI, camYaw: 0, camPitch: -0.06 },
        onDone: () => { fausto.dispose(g.scene); },
      });
      return;
    }
    if (a.step === 0) {
      const pt = drops[a.data.idx];
      if (pt && g.focus.distanceTo(pt) < 4.5) {
        a.data.idx++;
        g.audio.cash();
        if (a.data.idx === 3) {
          this.say([['Beat Cop', 'Hey! You with the satchel! Hold it right there!'], ['Renzo', 'Not today, officer.']]);
          g.law.raise(2, 'Numbers running');
        }
        if (a.data.idx >= drops.length) {
          a.step = 1;
          this.target = P.garage.pos;
          this.objective = g.stars > 0 ? 'Lose the police heat, then meet Gino at Valli Motors' : 'Bring the envelopes to Gino at Valli Motors';
        } else {
          this.target = drops[a.data.idx];
          this.objective = `Collect numbers drops (${a.data.idx}/6)`;
        }
      }
    } else if (a.step === 1 && g.stars === 0 && g.focus.distanceTo(P.garage.pos) < 6) {
      this.say([['Gino', "Five, six... You did all six? Ren, that's the whole marker. I'm square. I'm actually square!"], ['Renzo', "You're square with them. You're not square with me."]]);
      this.complete();
    }
  }

  // ======== Mission 6: Hot Iron ========
  private hotIron(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    if (ev === 'init') {
      const spot = new THREE.Vector3(100, 0, -48);
      const targetCar = g.spawnVehicle('regent', spot, Math.PI, 0x3f9c9a, 0.85);
      targetCar.mission = true; targetCar.owned = false;
      this.vehicles.push(targetCar);
      a.data = { car: targetCar, picked: false, sprT: 0 };
      a.data.ctx = (p: THREE.Vector3) => {
        if (!a.data.picked && p.distanceTo(targetCar.pos) < 4.5 && !g.car) {
          return {
            label: 'Pick lock & hotwire Albrecht Regent',
            act: () => {
              a.data.picked = true;
              targetCar.owned = true;
              g.audio.blip();
              g.hud.showToast('Engine turned over — deliver it to Tavi at Russo Auto Wrecking!', 3.0);
              this.say([['Tavi', "She purrs! Bring her to Southfield. If anybody asks, you're the new valet."]]);
              this.target = P.chop.pos;
              this.objective = 'Deliver the hotwired Albrecht Regent to Tavi';
            },
          };
        }
        return null;
      };
      this.target = targetCar.pos;
      this.objective = 'Find the two-tone Albrecht Regent on East Avenue';
      const chX = P.chop.pos.x, chZ = P.chop.pos.z, chY = groundHeight(chX, chZ);
      const tavi = this.story('Worker_Male', new THREE.Vector3(chX, chY, chZ), 'Tavi', { Black: 0x3b352c }, true);
      g.cutscene.play({
        id: 'hotIron_intro',
        actors: { renzo: g.playerActor(), tavi: actorFromNPC(tavi) },
        shots: [
          { duration: 4.8, camFrom: [chX - 3.2, chY + 1.65, chZ - 3.4], camTo: [chX - 2.1, chY + 1.62, chZ - 2.2], lookFrom: [chX, chY + 1.54, chZ], fov: 36, line: { who: 'Tavi', text: "Sergeant Valli! They let you off the boat without a parade? I'd have brought a trombone.", actor: 'tavi' }, actors: { tavi: { pos: [chX, chY, chZ], yaw: Math.PI, anim: 'Talk' }, renzo: { pos: [chX, chY, chZ - 2.1], yaw: 0, anim: 'Listen' } } },
          { duration: 2.3, camFrom: [chX + 1.5, chY + 1.58, chZ + 0.4], lookFrom: [chX, chY + 1.54, chZ - 2.1], fov: 35, line: { who: 'Renzo', text: 'Tavi Russo. Still stealing hubcaps?', actor: 'renzo' }, actors: { renzo: { pos: [chX, chY, chZ - 2.1], yaw: 0, anim: 'Talk' } } },
          { duration: 5.4, camFrom: [chX - 2.2, chY + 1.62, chZ - 2.4], camTo: [chX - 1.5, chY + 1.60, chZ - 1.9], lookFrom: [chX, chY + 1.54, chZ], fov: 35, line: { who: 'Tavi', text: 'Hubcaps are for children. I steal the whole car now. Albrecht Regent, two-tone, Bayside Heights. Garage on Linden. Buyer pays three-fifty.', actor: 'tavi' }, actors: { tavi: { pos: [chX, chY, chZ], yaw: Math.PI, anim: 'Talk' } } },
          { duration: 4.4, camFrom: [spot.x - 4.2, 1.8, spot.z + 3.8], camTo: [spot.x - 3.0, 1.55, spot.z - 2.5], lookFrom: [spot.x, 0.9, spot.z], fov: 40, line: { who: 'Tavi', text: "Lock's a pin tumbler. You learned picks in the motor pool, same as me. Quiet, quick, and don't pet the dog.", actor: 'tavi' } },
        ],
        endRenzo: { pos: [chX, chY, chZ - 2.4], yaw: Math.PI, camYaw: 0, camPitch: -0.06 },
        onDone: () => { tavi.dispose(g.scene); },
      });
      return;
    }
    const car: Vehicle = a.data.car;
    if (car.exploded || car.engine <= 0) { this.fail('The Regent was wrecked'); return; }
    // Lawn sprinkler spray particles around parked target car
    if (!a.data.picked) {
      a.data.sprT -= 0.016;
      if (a.data.sprT <= 0) {
        a.data.sprT = 0.14;
        const sp = car.pos.clone().add(new THREE.Vector3(3.2, 0.2, -1.2));
        g.dust.emit(sp, new THREE.Vector3((Math.random() - 0.5) * 3, 2.2, (Math.random() - 0.5) * 3), 0.7, 0.14, 1.2, 0xd8ecfa, 0.5);
      }
      if (g.player.pos.distanceTo(car.pos) < 8 && !a.data.warned) {
        a.data.warned = true;
        this.say([['Renzo', 'Nobody said anything about sprinklers.']]);
      }
    }
    if (a.data.picked && g.car === car && car.pos.distanceTo(P.chop.pos) < 6) {
      this.complete();
    }
  }

  // ======== Mission 7: Paper Route ========
  private paperRoute(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    if (ev === 'init') {
      const bookkeeper = this.story('OldClassy_Male', new THREE.Vector3(-42, 0, 114), 'Bookkeeper', { Black: 0x3a322c }, true);
      bookkeeper.walkSpeed = 1.6;
      bookkeeper.setPath([new THREE.Vector3(-42, 0, 114), new THREE.Vector3(-60, 0.35, 130), new THREE.Vector3(-60, 0.35, 168)], 1, 1);
      a.data = { bk: bookkeeper, lifted: false };
      a.data.ctx = (p: THREE.Vector3) => {
        if (!a.data.lifted && p.distanceTo(bookkeeper.pos) < 2.8) {
          return {
            label: 'Lift ledger key from watch chain',
            act: () => {
              a.data.lifted = true;
              g.audio.blip();
              this.say([['Renzo', "Got it. He's still counting the stars."]]);
              this.target = P.club.pos;
              this.objective = 'Return the ledger key to Fausto at Club Corallo';
            },
          };
        }
        return null;
      };
      this.target = bookkeeper.pos;
      this.objective = 'Tail Ferrante\'s bookkeeper along the harborfront (don\'t crowd him)';
      const cx = P.club.pos.x, cz = P.club.pos.z, cy = groundHeight(cx, cz);
      const fausto = this.story('OldClassy_Male', new THREE.Vector3(cx, cy, cz), 'Fausto', { Black: 0x1e1f24 }, true);
      g.cutscene.play({
        id: 'paperRoute_intro',
        actors: { renzo: g.playerActor(), fausto: actorFromNPC(fausto) },
        shots: [
          { duration: 4.8, camFrom: [cx - 2.6, cy + 1.62, cz - 3.0], camTo: [cx - 1.8, cy + 1.60, cz - 2.2], lookFrom: [cx, cy + 1.54, cz], fov: 36, line: { who: 'Fausto', text: "Ferrante's bookkeeper. Little man, big hat, walks the boardwalk every night like a poet. He carries a key on his watch chain. I want it.", actor: 'fausto' }, actors: { fausto: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' }, renzo: { pos: [cx, cy, cz - 2.1], yaw: 0, anim: 'Listen' } } },
          { duration: 2.6, camFrom: [cx + 1.4, cy + 1.6, cz + 0.3], lookFrom: [cx, cy + 1.54, cz - 2.1], fov: 35, line: { who: 'Renzo', text: "A pickpocket job. I'm a mechanic.", actor: 'renzo' }, actors: { renzo: { pos: [cx, cy, cz - 2.1], yaw: 0, anim: 'Talk' } } },
          { duration: 4.2, camFrom: [-46, 2.2, 118], camTo: [-43, 1.8, 115], lookFrom: [-42, 1.4, 114], fov: 38, line: { who: 'Fausto', text: "A watch chain is just a very small engine. Don't let him see your face.", actor: 'fausto' } },
        ],
        endRenzo: { pos: [cx, cy, cz - 2.4], yaw: Math.PI, camYaw: 0, camPitch: -0.06 },
        onDone: () => { fausto.dispose(g.scene); },
      });
      return;
    }
    const bk: NPC = a.data.bk;
    if (!a.data.lifted) {
      if (bk.pos.z > 165) { bk.mode = 'idle'; bk.idleYaw = Math.PI; }
      this.target = bk.pos;
      if (g.player.pos.distanceTo(bk.pos) < 3.5 && !a.data.nearMsg) {
        a.data.nearMsg = true;
        g.hud.showToast(`Press ${g.input.glyph('interact')} behind him to lift the key`, 2.8);
      }
    } else if (g.focus.distanceTo(P.club.pos) < 5.5) {
      this.complete();
    }
  }

  // ======== Mission 8: The Shooting Gallery ========
  private shootingGallery(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const cx = P.club.pos.x, cz = P.club.pos.z;
    if (ev === 'init') {
      if (!g.inv.revolver) { g.inv.revolver = 1; }
      g.inv.ammo = Math.max(g.inv.ammo || 0, 3);
      g.selectWeapon('revolver');
      const targets: { mesh: THREE.Mesh; hit: boolean }[] = [];
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.38, 0.08, 14),
          new THREE.MeshStandardMaterial({ color: 0xe8483c, roughness: 0.7 }),
        );
        m.rotation.x = Math.PI / 2;
        m.position.set(cx - 5 + i * 2.5, 1.45, cz - 11.5);
        g.scene.add(m); this.extras.push(m);
        targets.push({ mesh: m, hit: false });
      }
      a.data = { targets, wave: [] as NPC[] };
      this.target = new THREE.Vector3(cx, 0, cz - 10);
      this.objective = 'Shoot the 5 wooden targets behind the club (0/5)';
      const cy = groundHeight(cx, cz);
      const fausto = this.story('OldClassy_Male', new THREE.Vector3(cx, cy, cz), 'Fausto', { Black: 0x1e1f24 }, true);
      g.cutscene.play({
        id: 'shootingGallery_intro',
        actors: { renzo: g.playerActor(), fausto: actorFromNPC(fausto) },
        shots: [
          { duration: 4.5, camFrom: [cx - 2.4, cy + 1.62, cz - 2.8], camTo: [cx - 1.6, cy + 1.60, cz - 2.1], lookFrom: [cx, cy + 1.54, cz], fov: 36, line: { who: 'Fausto', text: "A Sorrento thirty-eight. Six in the wheel. You don't wave it, you don't name it, and you don't show it to your mother.", actor: 'fausto' }, actors: { fausto: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' }, renzo: { pos: [cx, cy, cz - 2.0], yaw: 0, anim: 'Listen' } } },
          { duration: 2.6, camFrom: [cx + 1.5, cy + 1.58, cz + 0.4], lookFrom: [cx, cy + 1.54, cz - 2.0], fov: 34, line: { who: 'Renzo', text: 'I qualified marksman. I know which end goes bang.', actor: 'renzo' }, actors: { renzo: { pos: [cx, cy, cz - 2.0], yaw: 0, anim: 'Talk' } } },
          { duration: 3.4, camFrom: [cx - 1.6, cy + 1.65, cz - 3.6], camTo: [cx + 1.2, cy + 1.6, cz - 6.0], lookFrom: [cx, 1.45, cz - 11.5], fov: 42, line: { who: 'Fausto', text: "Paper doesn't shoot back. Breathe out, then squeeze.", actor: 'fausto' } },
        ],
        endRenzo: { pos: [cx, cy, cz - 2.2], yaw: Math.PI, camYaw: 0, camPitch: -0.05 },
        onDone: () => { fausto.dispose(g.scene); g.hud.showBanner('THE SHOOTING GALLERY', 'Aim (Right Click) & Fire (Left Click) · Take cover with C', 3.0); },
      });
      return;
    }
    if (a.step === 0) {
      const left = (a.data.targets as { hit: boolean }[]).filter((t) => !t.hit).length;
      if (left === 0) {
        a.step = 1;
        this.target = null;
        this.say([
          ['Fausto', 'Cars out front! Get down! Down!'],
          ['Renzo', 'Two sedans, green fenders. Ferrante.'],
          ['Fausto', 'Keep that pillar between you and them. Make every round count, bullets cost money!'],
        ]);
        g.hud.showToast('Press C beside a car or wall to take cover!', 3.6);
        const s1 = g.spawnVehicle('regent', new THREE.Vector3(cx - 7, 0, cz - 14), 0, 0x2c4636, 0.8);
        const s2 = g.spawnVehicle('regent', new THREE.Vector3(cx + 7, 0, cz - 14), 0, 0x2c4636, 0.8);
        this.vehicles.push(s1, s2);
        const spots = [
          new THREE.Vector3(cx - 6, 0, cz - 12),
          new THREE.Vector3(cx - 3, 0, cz - 13),
          new THREE.Vector3(cx + 4, 0, cz - 12),
          new THREE.Vector3(cx + 8, 0, cz - 13),
        ];
        a.data.wave = spots.map((sp, i) => {
          const e = this.enemy(i === 0 ? 'Suit_Male' : 'Worker_Male', sp, 'Ferrante gunman', 55, i === 3 ? 'shotgun' : 'revolver', 0x2b3a2e);
          e.mode = 'fight';
          return e;
        });
      }
    } else if (a.step === 1) {
      const left = (a.data.wave as NPC[]).filter((e) => e.mode !== 'down').length;
      this.objective = `Repel the Ferrante drive-by (${4 - left}/4) · Press C for cover`;
      if (left === 0) {
        this.say([['Fausto', 'They ruined my awning. That awning came from Genoa.']]);
        this.complete();
      }
    }
  }

  // ======== Mission 9: Rain Check ========
  private rainCheck(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    if (ev === 'init') {
      g.weather.set('heavyRain', true);
      g.env.timeOfDay = 21.5;
      const car = g.spawnVehicle('regent', P.church.pos.clone().add(new THREE.Vector3(6, 0, 6)), 0, 0x1e2944, 1.0);
      car.mission = true; car.owned = true; car.headlights = true;
      this.vehicles.push(car);
      a.data = { car, chasers: [] as Vehicle[] };
      a.data.ctx = (p: THREE.Vector3) => {
        if (a.step === 0 && p.distanceTo(P.pier.pos) < 6) {
          return {
            label: 'Grab fishing-fleet payout satchel',
            act: () => {
              a.step = 1;
              g.audio.cash();
              this.target = P.church.pos;
              this.objective = 'Rush the payout back to Don Aurelio at Santa Lucella!';
              this.say([['Renzo', "Kilbride trucks behind us. They know what we're carrying."]]);
              const c1 = g.spawnVehicle('hauler', new THREE.Vector3(-56, 0, 108), Math.PI, 0x4a221c, 1);
              const c2 = g.spawnVehicle('hauler', new THREE.Vector3(-42, 0, 108), Math.PI, 0x4a221c, 1);
              c1.driver = 'ai'; c2.driver = 'ai'; c1.mission = true; c2.mission = true;
              this.vehicles.push(c1, c2);
              a.data.chasers = [c1, c2];
            },
          };
        }
        return null;
      };
      this.target = P.pier.pos;
      this.objective = 'Collect the fishing-fleet payout at Pier 9 in the storm';
      const chX = P.church.pos.x, chZ = P.church.pos.z, chY = groundHeight(chX, chZ);
      const don = this.story('OldClassy_Male', new THREE.Vector3(chX, chY, chZ), 'Don Aurelio', { Black: 0x18181c }, true);
      g.cutscene.play({
        id: 'rainCheck_intro',
        actors: { renzo: g.playerActor(), don: actorFromNPC(don) },
        shots: [
          { duration: 4.8, camFrom: [chX - 3.0, chY + 1.65, chZ + 3.2], camTo: [chX - 1.9, chY + 1.62, chZ + 2.4], lookFrom: [chX, chY + 1.54, chZ], fov: 36, line: { who: 'Don Aurelio', text: "You are Aldo's boy. He fixed my first car. He never charged me, and I never forgot it.", actor: 'don' }, actors: { don: { pos: [chX, chY, chZ], yaw: 0, anim: 'Talk' }, renzo: { pos: [chX, chY, chZ + 2.2], yaw: Math.PI, anim: 'Listen' } } },
          { duration: 4.6, camFrom: [chX + 2.1, chY + 1.62, chZ + 2.8], lookFrom: [chX, chY + 1.54, chZ], fov: 35, line: { who: 'Don Aurelio', text: "The fleet's money comes in tonight. The storm will keep honest men indoors. Bring it to my house. All of it.", actor: 'don' }, actors: { don: { pos: [chX, chY, chZ], yaw: 0, anim: 'Talk' } } },
          { duration: 2.0, camFrom: [chX - 1.2, chY + 1.58, chZ + 0.6], lookFrom: [chX, chY + 1.54, chZ + 2.2], fov: 34, line: { who: 'Renzo', text: 'Yes, Don Aurelio.', actor: 'renzo' }, actors: { renzo: { pos: [chX, chY, chZ + 2.2], yaw: Math.PI, anim: 'Talk' } } },
        ],
        endRenzo: { pos: [chX, chY, chZ + 2.4], yaw: 0, camYaw: Math.PI, camPitch: -0.06 },
        onDone: () => { don.dispose(g.scene); },
      });
      return;
    }
    if (a.step === 1) {
      for (const ch of (a.data.chasers as Vehicle[])) {
        if (!ch.exploded && ch.engine > 0) {
          ch.headlights = true;
          // Aggressive pursuit toward player
          const fwd = ch.forward;
          const to = g.focus.clone().sub(ch.pos).setY(0).normalize();
          ch.controls.steer = THREE.MathUtils.clamp((fwd.z * to.x - fwd.x * to.z) * 2.2, -1, 1);
          ch.controls.throttle = 0.85;
          ch.controls.brake = 0;
        }
      }
      if (g.focus.distanceTo(P.church.pos) < 10) {
        this.say([['Don Aurelio', 'Every dollar. In this weather. Fausto said you were steady. Fausto undersold you.']]);
        this.complete();
      }
    }
  }

  // ======== Mission 10: Last Call at the Alabaster ========
  private lastCallAlabaster(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const cx = P.club.pos.x, cz = P.club.pos.z, cy = groundHeight(cx, cz);
    if (ev === 'init') {
      const thugs: NPC[] = [];
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const pos = new THREE.Vector3(cx + Math.cos(ang) * 4.4, cy, cz - 7.0 + Math.sin(ang) * 2.2);
        const th = this.enemy(i % 2 === 0 ? 'Worker_Male' : 'Casual_Male', pos, 'Kilbride boy', 58, 'none', 0x3b4d3e);
        th.mode = 'idle';
        thugs.push(th);
      }
      a.data = { thugs };
      this.objective = 'Clear the 5 Kilbride Boys out of Club Alabaster (0/5)';
      const teddy = this.story('Suit_Male', new THREE.Vector3(cx, cy, cz), 'Teddy Silk', { Black: 0x5c1f28 }, true);
      g.cutscene.play({
        id: 'lastCall_intro',
        actors: { renzo: g.playerActor(), teddy: actorFromNPC(teddy) },
        shots: [
          { duration: 3.6, camFrom: [cx - 2.4, cy + 1.62, cz - 2.6], lookFrom: [cx, cy + 1.54, cz], fov: 36, line: { who: 'Teddy Silk', text: "You're the mechanic? I pictured grease. Nice suit. Borrowed?", actor: 'teddy' }, actors: { teddy: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' }, renzo: { pos: [cx, cy, cz - 2.1], yaw: 0, anim: 'Listen' } } },
          { duration: 4.8, camFrom: [cx + 2.0, cy + 1.62, cz - 2.5], lookFrom: [cx, cy + 1.54, cz], fov: 37, line: { who: 'Teddy Silk', text: 'The Kilbride boys are drinking my liquor and pinching my waitresses. Clear them out. The band does not stop. Not for a punch, not for a fire.', actor: 'teddy' }, actors: { teddy: { pos: [cx, cy, cz], yaw: Math.PI, anim: 'Talk' } } },
          { duration: 2.8, camFrom: [cx - 4.2, cy + 1.8, cz - 6.8], lookFrom: [cx, cy + 1.4, cz - 3.0], fov: 40, line: { who: 'Kilbride Thug', text: 'Look at this, lads. The Brancati sent us a choirboy.', actor: 'teddy' } },
        ],
        endRenzo: { pos: [cx, cy, cz - 2.4], yaw: Math.PI, camYaw: 0, camPitch: -0.06 },
        onDone: () => {
          teddy.dispose(g.scene);
          thugs.forEach((t) => { t.mode = 'fight'; });
        },
      });
      return;
    }
    const left = (a.data.thugs as NPC[]).filter((e) => e.mode !== 'down').length;
    this.objective = `Clear the Kilbride Boys (${5 - left}/5)`;
    if (left === 0) {
      this.say([
        ['Pearl', "Keep it away from the piano, sugar. That's a Steinway, and so am I."],
        ['Vivian', 'Vivian Hale, Porto Vero Ledger. That was quite a waltz. Do you have a name, or should I make one up?'],
        ['Renzo', "Make one up. You'll be wrong either way."],
      ]);
      this.complete();
    }
  }

  // ======== Mission 11: Whose Garage? ========
  private whoseGarage(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const gp = P.garage.pos;
    if (ev === 'init') {
      const gino = this.story('Casual_Male', gp.clone().add(new THREE.Vector3(0, 0, -2.5)), 'Gino', { Shirt: 0x8a7a5a }, true);
      gino.mode = 'down';
      const getaway = g.spawnVehicle('regent', new THREE.Vector3(gp.x + 18, 0, gp.z + 8), Math.PI / 2, 0x2c4636, 1.0);
      getaway.mission = true;
      this.vehicles.push(getaway);
      const arsonists = [
        this.enemy('Suit_Male', new THREE.Vector3(gp.x + 14, 0, gp.z + 6), 'Ferrante arsonist', 65, 'revolver', 0x2c4636),
        this.enemy('Worker_Male', new THREE.Vector3(gp.x + 16, 0, gp.z + 10), 'Ferrante arsonist', 65, 'revolver', 0x2c4636),
      ];
      a.data = { gino, rescued: false, arsonists, fireT: 0 };
      a.data.ctx = (p: THREE.Vector3) => {
        if (!a.data.rescued && p.distanceTo(gino.pos) < 3.6) {
          return {
            label: 'Pull Gino clear of the burning garage',
            act: () => {
              a.data.rescued = true;
              a.step = 1;
              gino.model.standUp(); gino.mode = 'idle';
              this.say([
                ['Renzo', "I got you. Breathe through your sleeve. We're going."],
                ['Gino', 'The drums are gonna go! Move, move!'],
                ['Renzo', 'Green Packard heading for Garment Mile. Not this time.'],
              ]);
              g.explosion(gp.clone().add(new THREE.Vector3(0, 0.5, 2)));
              arsonists.forEach((e) => { e.mode = 'fight'; });
              this.target = arsonists[0].pos;
              this.objective = 'Take out the 2 Ferrante arsonists (0/2)';
            },
          };
        }
        return null;
      };
      this.target = gino.pos;
      this.objective = 'Pull Gino out of burning Valli Motors!';
      g.cutscene.play({
        id: 'whoseGarage_intro',
        actors: { renzo: g.playerActor(), gino: actorFromNPC(gino) },
        shots: [
          { duration: 3.4, camFrom: [gp.x - 8, 3.2, gp.z - 8], camTo: [gp.x - 4, 2.1, gp.z - 5], lookFrom: [gp.x, 1.8, gp.z], fov: 44, line: { who: 'Gino', text: 'Renzo! Renzo, the shop! They poured gas through the window!', actor: 'gino' } },
          { duration: 2.2, camFrom: [gp.x - 2.6, 1.65, gp.z - 4.8], lookFrom: [gp.x, 1.2, gp.z - 2.5], fov: 36, line: { who: 'Renzo', text: 'Where are you? Gino!', actor: 'renzo' }, actors: { renzo: { pos: [gp.x - 1.5, 0.15, gp.z - 4.0], yaw: 0.4, anim: 'Talk' } } },
          { duration: 2.8, camFrom: [gp.x + 2.8, 1.4, gp.z - 5.2], lookFrom: [gp.x, 0.8, gp.z - 2.5], fov: 35, line: { who: 'Gino', text: "Under the lift! My leg, I can't get out!", actor: 'gino' } },
        ],
        endRenzo: { pos: [gp.x - 1.8, 0.15, gp.z - 5.2], yaw: 0, camYaw: Math.PI, camPitch: -0.06 },
      });
      return;
    }
    // Live fire & thick black smoke on the garage
    a.data.fireT -= 0.016;
    if (a.data.fireT <= 0) {
      a.data.fireT = 0.09;
      g.fire.emit(gp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0.6, (Math.random() - 0.5) * 2)), new THREE.Vector3(0, 2.5, 0), 1.0, 1.2, 1.2, 0xff7a20, 0.9);
      g.smoke.emit(gp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 2.0, 0)), new THREE.Vector3(0.4, 3.2, 0.2), 2.8, 1.6, 2.0, 0x1a1a1a, 0.75);
    }
    if (a.step === 1) {
      const left = (a.data.arsonists as NPC[]).filter((e) => e.mode !== 'down').length;
      this.objective = `Take out the Ferrante arsonists (${2 - left}/2)`;
      if (left === 0) {
        this.say([['Gino', "Pop's sign. Ren, they burned Pop's sign."]]);
        this.complete();
      }
    }
  }

  // ======== Mission 12: Kiss the Ring (Act I Finale) ========
  private kissTheRing(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const wh = new THREE.Vector3(35, 0, 118);
    if (ev === 'init') {
      g.weather.set('lightSnow', true);
      g.env.timeOfDay = 20.5;
      if (!g.inv.shotgun) { g.inv.shotgun = 1; g.inv.shells = Math.max(g.inv.shells || 0, 3); }
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.8, 0.9),
        new THREE.MeshStandardMaterial({ color: 0xb08a42, roughness: 0.7 }),
      );
      crate.position.set(wh.x, 0.4, wh.z);
      g.scene.add(crate); this.extras.push(crate);
      const soldiers = [
        this.enemy('Worker_Male', new THREE.Vector3(24, 0, 118), 'Ferrante soldier', 60, 'revolver', 0x2c4636),
        this.enemy('Suit_Male', new THREE.Vector3(29, 0, 116), 'Ferrante soldier', 65, 'revolver', 0x2c4636),
        this.enemy('Worker_Male', new THREE.Vector3(32, 0, 120), 'Ferrante soldier', 70, 'shotgun', 0x2c4636),
        this.enemy('Suit_Male', new THREE.Vector3(38, 0, 117), 'Ferrante soldier', 65, 'revolver', 0x2c4636),
        this.enemy('Worker_Male', new THREE.Vector3(41, 0, 120), 'Ferrante soldier', 65, 'revolver', 0x2c4636),
        this.enemy('Suit_Male', new THREE.Vector3(45, 0, 118), 'Ferrante capo', 95, 'tommy', 0x1a261d),
      ];
      soldiers.forEach((e) => { e.mode = 'fight'; });
      a.data = { crate, soldiers, gotDeed: false };
      a.data.ctx = (p: THREE.Vector3) => {
        if (a.step === 1 && p.distanceTo(wh) < 3.6) {
          return {
            label: 'Recover Valli Motors deed from olive-oil crate',
            act: () => {
              a.data.gotDeed = true;
              a.step = 2;
              g.audio.cash();
              crate.visible = false;
              this.target = P.church.pos;
              this.objective = 'Bring the garage deed to Don Aurelio at Santa Lucella';
            },
          };
        }
        return null;
      };
      this.target = wh;
      this.objective = 'Storm the Pier Row warehouse & defeat the 6 Ferrante guards (0/6)';
      this.say([
        ['Fausto', 'The deed to Valli Motors is in a Ferrante warehouse on Cooper Street, in a crate of olive oil. Ironic, no?'],
        ['Renzo', "I'm bringing it home."],
        ['Ferrante Soldier', "Valli! You should've stayed in Korea!"],
        ['Renzo', 'I hear that a lot.'],
      ]);
      return;
    }
    const left = (a.data.soldiers as NPC[]).filter((e) => e.mode !== 'down').length;
    if (a.step === 0) {
      this.objective = `Clear the Ferrante warehouse guards (${6 - left}/6)`;
      if (left === 0) {
        a.step = 1;
        this.target = wh;
        this.objective = 'Grab the garage deed from the olive-oil crate';
      }
    } else if (a.step === 2 && g.focus.distanceTo(P.church.pos) < 8) {
      a.step = 3;
      const cx = P.church.pos.x, cz = P.church.pos.z, cy = groundHeight(cx, cz);
      const don = this.story('OldClassy_Male', new THREE.Vector3(cx, cy, cz), 'Don Aurelio', { Black: 0x1a1a1e }, true);
      const rosa = this.story('OldClassy_Female', new THREE.Vector3(cx + 1.6, cy, cz + 0.6), 'Rosa', { Shirt: 0xe8dcc0 }, false);
      g.cutscene.play({
        id: 'kissTheRing_finale',
        actors: { renzo: g.playerActor(), don: actorFromNPC(don), rosa: actorFromNPC(rosa) },
        shots: [
          { duration: 5.0, camFrom: [cx - 2.6, cy + 1.62, cz + 3.2], camTo: [cx - 1.8, cy + 1.62, cz + 2.4], lookFrom: [cx, cy + 1.54, cz], fov: 36, line: { who: 'Don Aurelio', text: "On Christmas Eve, the son of Aldo Valli returns what was stolen. Sit with us, Renzo. From tonight, you're with us.", actor: 'don' }, actors: { don: { pos: [cx, cy, cz], yaw: 0, anim: 'Talk' }, renzo: { pos: [cx, cy, cz + 2.0], yaw: Math.PI, anim: 'Listen' }, rosa: { pos: [cx + 1.6, cy, cz + 0.6], yaw: -Math.PI * 0.3, anim: 'Listen' } } },
          { duration: 2.5, camFrom: [cx + 1.4, cy + 1.6, cz - 0.2], lookFrom: [cx, cy + 1.54, cz + 2.0], fov: 35, line: { who: 'Renzo', text: 'Thank you, Don Aurelio. For my father.', actor: 'renzo' }, actors: { renzo: { pos: [cx, cy, cz + 2.0], yaw: Math.PI, anim: 'Talk' } } },
          { duration: 4.5, camFrom: [cx + 0.4, cy + 1.65, cz + 3.4], lookFrom: [cx + 1.6, cy + 1.52, cz + 0.6], fov: 38, line: { who: 'Rosa', text: "Merry Christmas, Renzo. Your father would be... I don't know what he'd be. Come inside, it's cold.", actor: 'rosa' }, actors: { rosa: { pos: [cx + 1.6, cy, cz + 0.6], yaw: 0, anim: 'Talk' } } },
        ],
        endRenzo: { pos: [cx, cy, cz + 2.2], yaw: 0, camYaw: Math.PI, camPitch: -0.06 },
        onDone: () => this.complete(),
      });
    }
  }

  /** Mission 13: Heavy Machinery Mission — smash Ferrante timber barricades with the Ironhorse D7 Bulldozer! */
  ironAndAsphalt(ev: 'init' | 'tick') {
    const a = this.active!, g = this.g;
    if (ev === 'init') {
      g.env.timeOfDay = 16.4;
      g.weather.set('overcast', true);
      const yx = 194, yz = 102;
      const gino = this.story('Casual_Male', new THREE.Vector3(190, 0, 106), 'Gino', { Shirt: 0x8a7a5a }, true);
      const fausto = this.story('OldClassy_Male', new THREE.Vector3(192.2, 0, 107.2), 'Fausto', { Black: 0x26242a }, true);
      // Reuse the East Wharf bulldozer (or spawn if missing) so two bulldozers never overlap!
      const existingDozer = g.heavy?.units.find((u) => u.kind === 'dozer');
      let dozer = existingDozer;
      if (dozer) {
        dozer.pos.set(yx, 0, yz); dozer.yaw = 0; dozer.speed = 0; dozer.mission = true;
        dozer.group.position.copy(dozer.pos); dozer.group.rotation.set(0, 0, 0);
      } else {
        dozer = g.heavy?.spawn('dozer', new THREE.Vector3(yx, 0, yz), 0, true);
      }
      // Place 4 destructible Ferrante concrete jersey barriers & warning barricades blocking Pier 11 Marina slipway
      const spots: [number, number][] = [[194, 114], [198, 118], [192, 121], [197, 124]];
      const barricades: { mesh: THREE.Group; pos: THREE.Vector3; broken: boolean }[] = [];
      spots.forEach(([bx, bz], bi) => {
        const bg = new THREE.Group();
        const key = bi % 2 === 0 ? 'props/concrete_road_barrier' : 'landmarks/construction-barricade';
        const glb = cloneAsset(key, { targetHeight: bi % 2 === 0 ? 1.05 : 1.25, castShadow: true });
        if (glb) {
          bg.add(glb);
          if (bi % 2 === 0) {
            const side = cloneAsset('landmarks/construction-barricade', { targetHeight: 1.15, castShadow: true });
            if (side) { side.position.set(1.65, 0, 0.25); bg.add(side); }
          }
        } else {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.5), new THREE.MeshStandardMaterial({ color: 0x767268, roughness: 0.9 }));
          plank.position.y = 0.5; plank.castShadow = true; bg.add(plank);
        }
        bg.position.set(bx, 0, bz);
        bg.rotation.y = (bi - 1.5) * 0.08;
        g.scene.add(bg);
        this.extras.push(bg);
        barricades.push({ mesh: bg, pos: new THREE.Vector3(bx, 0, bz), broken: false });
      });
      const guards = [
        this.enemy('Worker_Male', new THREE.Vector3(203, 0, 118), 'Ferrante guard', 65, 'revolver', 0x2c4636),
        this.enemy('Suit_Male', new THREE.Vector3(188, 0, 122), 'Ferrante foreman', 75, 'shotgun', 0x1a261d),
      ];
      guards.forEach((e) => { e.mode = 'idle'; });
      a.data = { dozer, barricades, guards, smashed: 0, alerted: false };
      this.target = new THREE.Vector3(yx, 0, yz);
      this.objective = 'Climb into the Ironhorse D7 Bulldozer (F) — smash the 4 Ferrante barricades (0/4)';

      // Movie-grade 6-shot establishing sequence gliding directly behind the bulldozer!
      g.cutscene.play({
        id: 'ironAndAsphalt_intro',
        actors: { renzo: g.playerActor(), gino: actorFromNPC(gino), fausto: actorFromNPC(fausto) },
        shots: [
          {
            duration: 3.8,
            camFrom: [228, 18.5, 134],
            camTo: [212, 9.0, 116],
            lookFrom: [195, 1.5, 110],
            fov: 48, fovTo: 42, ease: 'smooth',
            titleCard: { kicker: 'PORTO VERO · EAST WHARF', title: 'IRON & ASPHALT', sub: 'Heavy Machinery Operation' },
            actors: {
              renzo: { pos: [191.2, 0, 104.2], yaw: 0.4, anim: 'Idle' },
              gino: { pos: [190, 0, 106], yaw: 0.8, anim: 'Look' },
              fausto: { pos: [192.2, 0, 107.2], yaw: -0.6, anim: 'Talk' },
            },
          },
          {
            duration: 3.6,
            camFrom: [186.5, 1.85, 104.2],
            camTo: [188.0, 1.72, 105.0],
            lookFrom: [191.8, 1.52, 106.5],
            fov: 38,
            line: { who: 'Gino', text: 'Ferrante walled off the Marina slipway last night. Nobody moves timber or fuel past his crew.', actor: 'gino' },
            actors: { gino: { pos: [190, 0, 106], yaw: 0.6, anim: 'Talk' }, renzo: { pos: [191.2, 0, 104.2], yaw: -2.2, anim: 'Listen' } },
          },
          {
            duration: 3.4,
            camFrom: [194.2, 1.68, 109.6],
            lookFrom: [192.2, 1.52, 107.2],
            fov: 36, roll: -0.03,
            line: { who: 'Fausto', text: "So we brought an Ironhorse D7 from the freight yard. Put the steel blade down and tear every stick off our pier.", actor: 'fausto' },
            actors: { fausto: { pos: [192.2, 0, 107.2], yaw: -0.8, anim: 'Talk' } },
          },
          {
            duration: 2.8,
            camFrom: [198.5, 2.2, 106.8],
            camTo: [196.2, 1.65, 104.5],
            lookFrom: [194, 1.4, 102],
            fov: 42, roll: 0.025,
            line: { who: 'Renzo', text: 'Consider it clear. Tell the boats to fire up.', actor: 'renzo' },
            actors: { renzo: { pos: [191.2, 0, 104.2], walkTo: [193.0, 0, 103.5], anim: 'Walk' } },
          },
          {
            duration: 2.6,
            camFrom: [201.5, 3.8, 129.0],
            camTo: [196.5, 2.6, 125.0],
            lookFrom: [195, 1.1, 118],
            fov: 44, ease: 'out',
            actors: { renzo: { pos: [193.0, 0, 103.5], yaw: 0, anim: 'Idle' } },
          },
          {
            duration: 1.9,
            camFrom: [193.5, 2.5, 96.5],
            camTo: [194.0, 2.0, 98.8],
            lookFrom: [194, 1.5, 106],
            fov: 50, fovTo: 62, ease: 'out',
            actors: { renzo: { pos: [193.0, 0, 103.5], yaw: 0, anim: 'Idle' } },
          },
        ],
        endRenzo: { pos: [191.4, 0, 102.2], yaw: Math.PI / 2, camYaw: Math.PI, camPitch: -0.06 },
        onDone: () => {
          g.hud.showBanner('IRON & ASPHALT', 'Press F to drive the Ironhorse D7 · Z/X for blade', 3.0);
        },
      });
      return;
    }

    const bars = a.data.barricades as { mesh: THREE.Group; pos: THREE.Vector3; broken: boolean }[];
    const guards = a.data.guards as NPC[];
    const drivingDozer = g.heavy?.driving?.kind === 'dozer';
    if (drivingDozer && !a.data.alerted) {
      a.data.alerted = true;
      guards.forEach((e) => { e.mode = 'fight'; });
      g.hud.say('Ferrante Foreman', 'He’s in the dozer! Stop him before he flattens the barricade!');
    }

    // Check heavy bulldozer blade / body smashing through Ferrante barricades!
    if (g.heavy?.driving) {
      const u = g.heavy.driving;
      for (const b of bars) {
        if (b.broken) continue;
        if (u.pos.distanceTo(b.pos) < 3.6 && Math.abs(u.speed) > 0.8) {
          b.broken = true;
          b.mesh.visible = false;
          a.data.smashed++;
          g.audio.crash(0.92);
          g.cam.addShake(0.45);
          for (let i = 0; i < 18; i++) g.dust.emit(b.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), new THREE.Vector3((Math.random() - 0.5) * 6, 1.5 + Math.random() * 3.5, (Math.random() - 0.5) * 6), 0.9, 0.25, 1.1, 0x9b6d3c, 0.88);
          for (let i = 0; i < 8; i++) g.fire.emit(b.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), new THREE.Vector3((Math.random() - 0.5) * 4, 2, (Math.random() - 0.5) * 4), 0.3, 0.14, -0.1, 0xffd27a, 0.95);
          g.hud.showToast(`Barricade crushed (${a.data.smashed}/4)!`, 1.8);
          if (a.data.smashed === 2 && !a.data.alerted) {
            a.data.alerted = true; guards.forEach((e) => { e.mode = 'fight'; });
          }
        }
      }
      // Also allow bulldozer to flatten the Ferrante guards cleanly!
      for (const e of guards) {
        if (e.mode !== 'down' && u.pos.distanceTo(e.pos) < 2.8 && Math.abs(u.speed) > 1.2) {
          e.knockDown(e.pos.clone().sub(u.pos).setY(0).normalize(), 6.5);
          g.audio.punch(true);
        }
      }
    }

    const leftB = bars.filter((x) => !x.broken).length;
    const nextB = bars.find((x) => !x.broken);
    if (leftB > 0) {
      this.target = nextB ? nextB.pos : null;
      this.objective = drivingDozer
        ? `Smash the Ferrante barricades with the bulldozer (${4 - leftB}/4) · Z/X for blade`
        : `Board the yellow Ironhorse D7 Bulldozer (F) to smash the barricades (${4 - leftB}/4)`;
    } else {
      const leftG = guards.filter((e) => e.mode !== 'down').length;
      if (leftG > 0) {
        this.target = guards.find((e) => e.mode !== 'down')?.pos || null;
        this.objective = `Clear remaining Ferrante guards (${2 - leftG}/2) — run 'em down or shoot`;
      } else {
        this.complete();
      }
    }
  }

  // ======== Mission 14 (Act II): The Midnight Manifest ========
  private docksideManifest(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const dock = new THREE.Vector3(166, 0, 126);
    const ledgerSpot = new THREE.Vector3(166, 0.55, 132);
    if (ev === 'init') {
      const tavi = this.story('Worker_Male', new THREE.Vector3(163.8, 0, 121.5), 'Tavi', undefined, true);
      const gino = this.story('Casual_Male', new THREE.Vector3(166.2, 0, 122.0), 'Gino', undefined, false);
      const ledger = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.42, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.72, emissive: 0xd9a846, emissiveIntensity: 0.35 }),
      );
      ledger.position.copy(ledgerSpot);
      g.scene.add(ledger); this.extras.push(ledger);

      const guards = [
        this.enemy('Worker_Male', new THREE.Vector3(161.5, 0, 128.5), 'Ferrante dockhand', 65, 'revolver', 0x3b4d3e),
        this.enemy('Suit_Male', new THREE.Vector3(169.5, 0, 130.0), 'Ferrante enforcer', 75, 'shotgun', 0x2c3c34),
        this.enemy('Worker_Male', new THREE.Vector3(165.5, 0, 136.5), 'Ferrante lookout', 65, 'revolver', 0x4b4236),
        this.enemy('Suit_Male', new THREE.Vector3(171.0, 0, 135.5), 'Ferrante lieutenant', 85, 'tommy', 0x222c2a),
      ];
      guards.forEach((e) => { e.mode = 'idle'; });
      a.data = { ledger, guards, gotLedger: false };
      a.data.ctx = (p: THREE.Vector3) => {
        if (a.step === 0 && !a.data.gotLedger && p.distanceTo(ledgerSpot) < 3.4) {
          return {
            label: 'Seize Ferrante shipping manifest',
            act: () => {
              a.data.gotLedger = true;
              a.step = 1;
              ledger.visible = false;
              g.audio.cash();
              g.addHeat(1, 'Stolen shipping manifest', false);
              this.target = P.garage.pos;
              this.objective = 'Deliver the shipping manifest to Valli Motors';
              g.hud.showToast('Manifest recovered — lose the heat and return to Valli Motors', 3.2);
            },
          };
        }
        return null;
      };
      this.target = ledgerSpot;
      this.objective = 'Clear or bypass Pier 10 guards & seize Ferrante\'s shipping manifest';
      g.cutscene.play({
        id: 'docksideManifest_intro',
        actors: { renzo: g.playerActor(), tavi: actorFromNPC(tavi), gino: actorFromNPC(gino) },
        shots: [
          {
            duration: 3.8,
            camFrom: [179, 10.5, 148],
            camTo: [170, 5.2, 136],
            lookFrom: [166, 1.4, 126],
            fov: 46, fovTo: 40, ease: 'smooth', handheld: 0.012,
            titleCard: { kicker: 'ACT II · PIER 10 WAREHOUSE', title: 'THE MIDNIGHT MANIFEST', sub: 'Porto Vero Docks' },
            actors: {
              renzo: { pos: [164.8, 0, 124.2], yaw: 0.3, anim: 'Idle' },
              tavi: { pos: [163.8, 0, 121.5], yaw: 0.2, anim: 'Talk' },
              gino: { pos: [166.2, 0, 122.0], yaw: -0.25, anim: 'Listen' },
            },
          },
          {
            duration: 4.4,
            camFrom: [162.4, 1.65, 124.6], camTo: [163.1, 1.60, 124.1],
            lookFrom: [163.8, 1.50, 121.5], fov: 36, handheld: 0.014,
            line: { who: 'Tavi', text: 'Every bribe, every crate off the freighter — Ferrante locked the whole ledger in that Pier 10 lockbox.', actor: 'tavi' },
            actors: { tavi: { pos: [163.8, 0, 121.5], yaw: 0.2, anim: 'Talk' }, renzo: { pos: [164.8, 0, 124.2], yaw: Math.PI, anim: 'Listen' } },
          },
          {
            duration: 3.6,
            camFrom: [167.8, 1.62, 124.8], lookFrom: [166.2, 1.52, 122.0], fov: 36, handheld: 0.012,
            line: { who: 'Gino', text: 'Get it back to Valli Motors in one piece. Don Aurelio wants names, not headlines.', actor: 'gino' },
            actors: { gino: { pos: [166.2, 0, 122.0], yaw: -0.25, anim: 'Talk' } },
          },
        ],
        endRenzo: { pos: [164.8, 0, 124.2], yaw: 0.1, camYaw: Math.PI, camPitch: -0.06 },
        onDone: () => {
          guards.forEach((e) => { e.mode = 'fight'; });
          g.hud.showBanner('THE MIDNIGHT MANIFEST', 'Tavi Russo · Pier 10', 2.4);
        },
      });
      return;
    }
    if (a.step === 1 && g.focus.distanceTo(P.garage.pos) < 8.5) {
      this.complete();
    }
    void dock;
  }

  // ======== Mission 15 (Act II): Run the Channel ========
  private harborRun(ev: string) {
    const a = this.active!, g = this.g;
    const buoys = [
      new THREE.Vector3(212, 0.2, 178),
      new THREE.Vector3(260, 0.2, 224),
      new THREE.Vector3(315, 0.2, 198),
      new THREE.Vector3(236, 0.2, 152),
    ];
    if (ev === 'init') {
      const nino = this.story('Suit_Male', new THREE.Vector3(220.5, 0.35, 145.5), 'Nino', undefined, true);
      const ringGeo = new THREE.TorusGeometry(2.6, 0.22, 8, 24); ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshStandardMaterial({ color: 0xf2b844, emissive: 0xffa624, emissiveIntensity: 1.4 });
      const rings = buoys.map((bp) => {
        const m = new THREE.Mesh(ringGeo, ringMat);
        m.position.set(bp.x, -0.9, bp.z);
        g.scene.add(m); this.extras.push(m);
        return m;
      });
      a.data = { rings, idx: 0 };
      this.target = buoys[0];
      this.objective = 'Board a boat at Pier 11 Marina & hit channel buoy 1/4';
      g.cutscene.play({
        id: 'harborRun_intro',
        actors: { renzo: g.playerActor(), nino: actorFromNPC(nino) },
        shots: [
          {
            duration: 3.8,
            camFrom: [236, 9.5, 174], camTo: [228, 4.2, 156],
            lookFrom: [220, 1.2, 146], fov: 46, fovTo: 40, ease: 'smooth', handheld: 0.012,
            titleCard: { kicker: 'ACT II · PIER 11 MARINA', title: 'RUN THE CHANNEL', sub: 'Harbor Runabout Operation' },
            actors: {
              nino: { pos: [220.5, 0.35, 145.5], yaw: 0.4, anim: 'Talk' },
              renzo: { pos: [222.2, 0.35, 147.2], yaw: -2.4, anim: 'Listen' },
            },
          },
          {
            duration: 4.5,
            camFrom: [224.2, 1.65, 148.6], lookFrom: [220.5, 1.48, 145.5], fov: 36, handheld: 0.014,
            line: { who: 'Nino', text: 'A freighter dropped four waterproof satchels off the Lighthouse channel. Take the runabout, sweep the buoys, and bring them back dry.', actor: 'nino' },
            actors: { nino: { pos: [220.5, 0.35, 145.5], yaw: 0.4, anim: 'Talk' } },
          },
        ],
        endRenzo: { pos: [222.2, 0.35, 147.2], yaw: 0.2, camYaw: Math.PI, camPitch: -0.06 },
        onDone: () => g.hud.showBanner('RUN THE CHANNEL', 'Nino · Pier 11 Marina', 2.4),
      });
      return;
    }
    const idx: number = a.data.idx;
    const rings: THREE.Mesh[] = a.data.rings;
    const tgt = buoys[idx];
    if (tgt && g.focus.distanceTo(tgt) < 15.5) {
      rings[idx].visible = false;
      g.audio.cash();
      a.data.idx++;
      if (a.data.idx >= buoys.length) {
        this.complete();
        return;
      }
      this.target = buoys[a.data.idx];
      this.objective = `Pilot through channel buoy ${a.data.idx + 1}/${buoys.length} past the Lighthouse`;
      g.hud.showToast(`Satchel ${a.data.idx}/${buoys.length} secured!`, 1.8);
    }
  }

  // ======== Mission 16 (Act II): Porto Vero Rising ========
  private theSyndicateOath(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const cx = P.church.pos.x, cz = P.church.pos.z, cy = groundHeight(cx, cz);
    if (ev === 'init') {
      const don = this.story('OldClassy_Male', new THREE.Vector3(cx, cy, cz), 'Don Aurelio', undefined, false);
      const fausto = this.story('OldClassy_Male', new THREE.Vector3(cx - 1.7, cy, cz + 0.8), 'Fausto', undefined, true);
      const rosa = this.story('OldClassy_Female', new THREE.Vector3(cx + 1.7, cy, cz + 0.7), 'Rosa', undefined, false);
      const ferrante = this.enemy('Suit_Male', new THREE.Vector3(46, 0, 118), 'Vittorio Ferrante', 150, 'tommy', 0x2c4738);
      const crew = [
        this.enemy('Worker_Male', new THREE.Vector3(34, 0, 116), 'Ferrante guard', 75, 'shotgun', 0x3b4d3e),
        this.enemy('Suit_Male', new THREE.Vector3(38, 0, 120), 'Ferrante guard', 75, 'revolver', 0x2c4738),
        this.enemy('Worker_Male', new THREE.Vector3(42, 0, 116), 'Ferrante soldier', 80, 'revolver', 0x454a3d),
        this.enemy('Suit_Male', new THREE.Vector3(49, 0, 120), 'Ferrante capo', 95, 'shotgun', 0x22382b),
        ferrante,
      ];
      crew.forEach((e) => { e.mode = 'fight'; });
      a.data = { crew, ferrante };
      this.target = ferrante.pos;
      this.objective = 'Defeat Capo Vittorio Ferrante & his Pier Row crew (0/5)';
      g.cutscene.play({
        id: 'syndicateOath_intro',
        actors: { renzo: g.playerActor(), don: actorFromNPC(don), fausto: actorFromNPC(fausto), rosa: actorFromNPC(rosa) },
        shots: [
          {
            duration: 4.0,
            camFrom: [cx - 5.5, cy + 3.4, cz + 7.2], camTo: [cx - 3.2, cy + 2.0, cz + 4.4],
            lookFrom: [cx, cy + 1.5, cz], fov: 44, fovTo: 38, ease: 'smooth', handheld: 0.012,
            titleCard: { kicker: 'ACT II · SANTA LUCELLA', title: 'PORTO VERO RISING', sub: 'Claim the Waterfront' },
            actors: {
              don: { pos: [cx, cy, cz], yaw: 0, anim: 'Talk' },
              fausto: { pos: [cx - 1.7, cy, cz + 0.8], yaw: 0.3, anim: 'Listen' },
              rosa: { pos: [cx + 1.7, cy, cz + 0.7], yaw: -0.35, anim: 'Listen' },
              renzo: { pos: [cx - 0.2, cy, cz + 1.15], yaw: Math.PI, anim: 'Listen' },
            },
          },
          {
            duration: 4.8,
            camFrom: [cx - 2.3, cy + 1.62, cz + 3.0], lookFrom: [cx, cy + 1.52, cz], fov: 35, handheld: 0.014,
            line: { who: 'Don Aurelio', text: 'The manifest is out and the channel belongs to us. Only Vittorio Ferrante stands between Porto Vero and peace.', actor: 'don' },
            actors: { don: { pos: [cx, cy, cz], yaw: 0, anim: 'Talk' } },
          },
          {
            duration: 3.4,
            camFrom: [cx - 3.1, cy + 1.60, cz + 2.6], lookFrom: [cx - 1.7, cy + 1.52, cz + 0.8], fov: 35,
            line: { who: 'Fausto', text: 'He barricaded himself along Pier Row. Finish it tonight, Renzo.', actor: 'fausto' },
            actors: { fausto: { pos: [cx - 1.7, cy, cz + 0.8], yaw: 0.3, anim: 'Talk' } },
          },
        ],
        endRenzo: { pos: [cx - 0.2, cy, cz + 1.2], yaw: 0, camYaw: Math.PI, camPitch: -0.06 },
        onDone: () => g.hud.showBanner('PORTO VERO RISING', 'Act II · Pier Row', 2.5),
      });
      return;
    }
    const crew = a.data.crew as NPC[];
    const left = crew.filter((e) => e.mode !== 'down').length;
    if (a.step === 0) {
      this.objective = `Defeat Vittorio Ferrante & his Pier Row crew (${crew.length - left}/${crew.length})`;
      if (left === 0) {
        a.step = 1;
        g.cutscene.play({
          id: 'syndicateOath_finale',
          actors: { renzo: g.playerActor() },
          shots: [
            {
              duration: 5.5,
              camFrom: [28, 12.5, 168], camTo: [-14, 16.5, 194],
              lookFrom: [4, 3.5, 86], fov: 48, fovTo: 42, ease: 'smooth', handheld: 0.01,
              titleCard: { kicker: 'SILENT OATH · PORTO VERO 1954', title: 'THE WATERFRONT REMEMBERS', sub: 'Act II · Made in Marble continues' },
              line: { who: 'Renzo', text: 'My father built a garage on honest hands. Tonight, the harbor breathes again.' },
            },
          ],
          onDone: () => this.complete(),
        });
      }
    }
  }

  // ======== Phase 11 helpers ========
  /** World coords of a point inside a Phase 11 venue room (local x along facade, z inward). */
  private venueAt(kind: string, x: number, y: number, z: number): THREE.Vector3 {
    const s = VENUE_SITES.find((v) => v.kind === kind)!;
    return siteToWorld(s, x, y, z);
  }
  private arr(v: THREE.Vector3): [number, number, number] { return [v.x, v.y, v.z]; }
  /** Ringside / roadside onlooker that cheers (held pose) and never fights. */
  private onlooker(key: CharKey, pos: THREE.Vector3, yaw: number, anim: 'Angry' | 'Look' | 'Talk' | 'Listen' | 'Idle' = 'Look', floorY?: number) {
    const n = this.story(key, pos, 'Onlooker', undefined, false);
    n.mode = 'idle'; n.idleYaw = yaw; n.yaw = yaw; n.holdAnim = anim;
    if (floorY !== undefined) n.floorY = floorY;
    n.model.play(anim, 0);
    return n;
  }

  // ======== Mission 17 (Act II): The Fix Is In ========
  private fixIsIn(ev: string) {
    const a = this.active!, g = this.g;
    const V = (x: number, y: number, z: number) => this.venueAt('gym', x, y, z);
    const ring = gymRingCenter();
    const fy = 0.27; // canvas top
    const ringYaw = Math.PI / 2 + Math.PI; // local -z (toward the door) in world yaw terms
    const spawnFoe = (round: number) => {
      const p = V(1.2, 0, 7.4 + 1.6); p.y = fy;
      const foe = new NPC(g.scene, 'Worker_Male', p, { hat: false, tint: { Black: 0x6b1e1c, Shirt: 0xe8e0d0 }, emissiveLift: 0.08 });
      foe.role = 'enemy'; foe.name = 'Dutch Malone'; foe.floorY = fy;
      foe.model.setKit(true, { trunks: 0x1a1a1a, band: 0xc8a040, tank: null, gloves: 0x3a1410 });
      foe.health = foe.maxHealth = [0, 110, 140, 175][round];
      foe.mode = 'fight';
      const mul = [0, 0.95, 1.15, 1.35][round];
      foe.onAttack = (_n, dmg) => { const d = g.player.damage(dmg * mul, foe.pos); g.audio.punch(d > 0); if (d) { g.cam.addShake(0.2 + round * 0.05); g.input.rumble(0.35, 0.2, 120); } };
      this.npcs.push(foe); g.story.push(foe);
      return foe;
    };
    if (ev === 'init') {
      g.env.timeOfDay = 21.2;
      g.weather.set('clear', true);
      if (g.car) g.exitCar(true);
      const fausto = this.story('OldClassy_Male', V(-1.6, 0.15, 4.2), 'Fausto', { Black: 0x1e1f24 }, true);
      const kid = this.story('Worker_Male', V(-2.6, 0.15, 4.0), 'Kid Salerno', { Black: 0x26384e, Shirt: 0xe8e0d0 }, false);
      kid.holdAnim = 'Listen';
      // a packed house: roaring onlookers around the ring apron (adults only)
      const crowd: [CharKey, number, number][] = [['Casual_Male', -2.4, 6.0], ['Suit_Male', -2.5, 8.6], ['Worker_Male', 4.9, 6.2], ['Casual2_Female', 4.9, 8.2], ['OldClassy_Male', 2.4, 11.3], ['Suit_Female', 0.0, 11.3]];
      crowd.forEach(([k, x, z], i) => {
        const p = V(x, 0.15, z);
        const yaw = Math.atan2(ring.x - p.x, ring.z - p.z);
        this.onlooker(k, p, yaw, i % 2 ? 'Angry' : 'Look', 0.15);
      });
      a.data = { fausto, kid, round: 0, foe: null as NPC | null, between: 0, bellAt: 0 };
      this.target = ring;
      this.objective = 'Step into the ring';
      const camA = V(-6.6, 3.9, 1.4), lookA = V(1.2, 1.0, 7.4);
      const fz = V(-1.6, 0.15, 4.2), kz = V(-2.6, 0.15, 4.0), rz = V(-0.4, 0.15, 3.4);
      const faceF = Math.atan2(rz.x - fz.x, rz.z - fz.z), faceR = Math.atan2(fz.x - rz.x, fz.z - rz.z);
      const corner = V(1.2 - 1.8, fy, 7.4 - 1.8);
      g.cutscene.play({
        id: 'fixIsIn_intro',
        actors: { renzo: g.playerActor(), fausto: actorFromNPC(fausto), kid: actorFromNPC(kid) },
        shots: [
          {
            duration: 4.2, camFrom: this.arr(camA), camTo: this.arr(V(-5.4, 3.2, 2.6)), lookFrom: this.arr(lookA), fov: 50, fovTo: 44, ease: 'smooth', handheld: 0.01,
            titleCard: { kicker: 'ACT II · IRON SAINT GYM', title: 'THE FIX IS IN', sub: 'Three Rounds for the Family' },
            actors: { renzo: { pos: this.arr(rz), yaw: faceR, anim: 'Listen' }, fausto: { pos: this.arr(fz), yaw: faceF, anim: 'Talk' }, kid: { pos: this.arr(kz), yaw: faceF, anim: 'Listen' } },
          },
          {
            duration: 5.2, camFrom: this.arr(V(-0.2, 1.68, 5.6)), camTo: this.arr(V(-0.4, 1.66, 5.3)), lookFrom: this.arr(V(-1.6, 1.58, 4.2)), fov: 36, handheld: 0.014,
            line: { who: 'Fausto', text: 'Ferrante put every dollar he has on Dutch Malone tonight. Our boy Salerno was supposed to put him on the canvas.', actor: 'fausto' },
            actors: { fausto: { pos: this.arr(fz), yaw: faceF, anim: 'Talk' } },
          },
          {
            duration: 4.4, camFrom: this.arr(V(-1.2, 1.62, 5.4)), lookFrom: this.arr(V(-2.6, 1.55, 4.0)), fov: 34, handheld: 0.016, roll: -0.02,
            line: { who: 'Kid Salerno', text: "They know where my sister sleeps, Mr. Ricci. I climb in that ring, I don't come home.", actor: 'kid' },
            actors: { kid: { pos: this.arr(kz), yaw: faceF, anim: 'Talk' } },
          },
          {
            duration: 5.0, camFrom: this.arr(V(-0.6, 1.66, 5.5)), camTo: this.arr(V(-0.9, 1.64, 5.2)), lookFrom: this.arr(V(-1.6, 1.58, 4.2)), fov: 35, handheld: 0.012,
            line: { who: 'Fausto', text: 'So the card says Salerno, and the man under the lights is you. Three rounds. Fists only. Ferrante\'s book sinks with Malone.', actor: 'fausto' },
            actors: { fausto: { pos: this.arr(fz), yaw: faceF, anim: 'Talk' } },
          },
          {
            duration: 3.0, camFrom: this.arr(V(-1.9, 1.7, 2.6)), lookFrom: this.arr(V(-0.4, 1.6, 3.4)), fov: 38, ease: 'out',
            line: { who: 'Renzo', text: 'Tape my hands.', actor: 'renzo' },
            actors: { renzo: { pos: this.arr(rz), yaw: faceR, anim: 'Talk' } },
          },
          {
            duration: 3.2, camFrom: this.arr(V(4.6, 2.6, 11.2)), camTo: this.arr(V(3.8, 2.2, 10.4)), lookFrom: this.arr(V(0.2, 1.1, 6.0)), fov: 46, fovTo: 52, ease: 'out', handheld: 0.02,
            onStart: () => g.changeKit(true),
            actors: { renzo: { pos: this.arr(corner), yaw: Math.atan2(ring.x - corner.x, ring.z - corner.z), anim: 'Idle' } },
          },
        ],
        endRenzo: { pos: this.arr(corner), yaw: Math.atan2(ring.x - corner.x, ring.z - corner.z), camYaw: Math.atan2(-(ring.x - corner.x), -(ring.z - corner.z)) + Math.PI, camPitch: -0.05 },
        onDone: () => {
          g.changeKit(true);
          if (g.weapon !== 'fists') g.selectWeapon('fists');
          a.data.round = 1; a.data.foe = spawnFoe(1);
          this.bell(2);
          g.hud.showBanner('ROUND 1', 'Salerno vs. Dutch Malone · fists only', 2.4);
          this.objective = 'Round 1/3 — put Dutch Malone on the canvas';
          this.target = null;
        },
      });
      void ringYaw;
      return;
    }
    if (g.player.dead) { this.fail('Knocked out cold'); return; }
    if (a.data.round === 0) return;
    if (g.weapon !== 'fists') { g.selectWeapon('fists'); g.hud.showToast('Fists only in the ring — the referee is watching', 2.2); }
    // drift back if the fight spills outside the ropes
    if (g.player.pos.distanceTo(ring) > 7.5) { this.objective = `Get back in the ring (round ${a.data.round}/3)`; this.target = ring; } else if (a.data.foe && a.data.foe.mode !== 'down') { this.target = null; this.objective = `Round ${a.data.round}/3 — put Dutch Malone on the canvas`; }
    const foe = a.data.foe as NPC | null;
    if (a.data.between > 0) {
      if (a.t >= a.data.bellAt) {
        a.data.between = 0;
        if (foe) { foe.dispose(g.scene); g.story = g.story.filter((s) => s !== foe); this.npcs = this.npcs.filter((s) => s !== foe); }
        a.data.round++;
        a.data.foe = spawnFoe(a.data.round);
        this.bell(a.data.round === 3 ? 3 : 2);
        g.hud.showBanner(`ROUND ${a.data.round}`, a.data.round === 3 ? 'Final round · Malone is fighting dirty' : 'Malone comes out swinging', 2.2);
      }
      return;
    }
    if (foe && foe.mode === 'down') {
      g.hitstopT = 0.12; g.cam.addShake(0.35);
      g.audio.punch(true);
      for (let i = 0; i < 16; i++) g.dust.emit(foe.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3((Math.random() - 0.5) * 3, 0.6 + Math.random() * 1.4, (Math.random() - 0.5) * 3), 0.9, 0.22, 0.9, 0xe8dcc0, 0.55);
      if (a.data.round < 3) {
        g.player.health = Math.min(g.player.maxHealth, g.player.health + 35);
        g.hud.showToast(`Malone is down! The bell saves him — round ${a.data.round + 1} next (+35 health)`, 2.6);
        this.bell(1);
        a.data.between = 1; a.data.bellAt = a.t + 3.2;
        this.objective = 'Catch your breath in your corner';
      } else {
        a.data.round = 0;
        a.step = 1;
        const fa = a.data.fausto as NPC;
        const fz = V(-1.6, 0.15, 4.2);
        g.cutscene.play({
          id: 'fixIsIn_ko',
          actors: { renzo: g.playerActor(), fausto: actorFromNPC(fa) },
          shots: [
            { duration: 3.6, camFrom: this.arr(V(1.2, 0.6, 5.0)), camTo: this.arr(V(1.2, 1.1, 5.6)), lookFrom: this.arr(foe.pos.clone().add(new THREE.Vector3(0, 0.3, 0))), fov: 40, fovTo: 34, ease: 'out', handheld: 0.02, roll: 0.04,
              titleCard: { kicker: 'IRON SAINT GYM · KNOCKOUT', title: 'TEN', sub: 'Salerno by knockout in the third' } },
            { duration: 4.6, camFrom: this.arr(V(-0.4, 1.66, 5.6)), lookFrom: this.arr(V(-1.6, 1.58, 4.2)), fov: 35, handheld: 0.012,
              line: { who: 'Fausto', text: 'Listen to that. That is the sound of Ferrante\'s book going to the bottom of the bay. Salerno\'s purse is yours.', actor: 'fausto' },
              actors: { fausto: { pos: this.arr(fz), yaw: Math.atan2(ring.x - fz.x, ring.z - fz.z), anim: 'Talk' } } },
          ],
          onDone: () => this.complete(),
        });
      }
    }
  }

  /** Ring bell: a struck brass bell (inharmonic partials, long decay), n strikes. */
  private bell(n = 1) {
    const c = (this.g.audio as any).ctx as AudioContext | null; const out = (this.g.audio as any).sfx as AudioNode | undefined;
    if (!c || !out) return;
    for (let k = 0; k < n; k++) {
      const t0 = c.currentTime + k * 0.42;
      for (const [f, gain, dec] of [[1180, 0.22, 1.6], [2650, 0.12, 0.9], [3720, 0.07, 0.6], [590, 0.08, 2.0]] as [number, number, number][]) {
        const o = c.createOscillator(); const gn = c.createGain();
        o.type = 'sine'; o.frequency.value = f;
        gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(gain, t0 + 0.004); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
        o.connect(gn).connect(out); o.start(t0); o.stop(t0 + dec + 0.05);
      }
    }
  }

  // ======== Mission 18 (Act II): Armored ========
  private armored(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    const ambush = new THREE.Vector3(-112, 0, 46);
    const route = [new THREE.Vector3(-205, 0, 42.5), new THREE.Vector3(175, 0, 42.5)];
    if (ev === 'init') {
      g.env.timeOfDay = 15.6;
      g.weather.set('overcast', true);
      const cp = P.chop.pos;
      const tavi = this.story('Worker_Male', cp.clone().add(new THREE.Vector3(1.4, 0, 1.2)), 'Tavi', undefined, true);
      const gino = this.story('Casual_Male', cp.clone().add(new THREE.Vector3(-1.3, 0, 1.4)), 'Gino', { Shirt: 0x8a7a5a }, false);
      const car = g.spawnVehicle('belle', cp.clone().add(new THREE.Vector3(0, 0, 6.5)), Math.PI / 2, 0x1f3a2c, 1.0);
      car.mission = true; car.condition = 100; this.vehicles.push(car);
      a.data = { car, tavi, gino, truck: null as Vehicle | null, hits: 0, hitCd: 0, bags: [] as THREE.Object3D[], got: 0, guards: [] as NPC[], spawned: false };
      this.target = car.pos;
      this.objective = 'Get in the getaway Belle';
      const tp = tavi.pos, gp = gino.pos, rp = cp.clone().add(new THREE.Vector3(0, 0, 3.2));
      const face = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
      g.cutscene.play({
        id: 'armored_intro',
        actors: { renzo: g.playerActor(), tavi: actorFromNPC(tavi), gino: actorFromNPC(gino) },
        shots: [
          { duration: 4.0, camFrom: [cp.x + 9, cp.y + 6.5, cp.z + 12], camTo: [cp.x + 6, cp.y + 3.4, cp.z + 8.5], lookFrom: [cp.x, cp.y + 1.3, cp.z + 2], fov: 48, fovTo: 42, ease: 'smooth', handheld: 0.012,
            titleCard: { kicker: 'ACT II · RUSSO AUTO WRECKING', title: 'ARMORED', sub: 'The Friday Payroll' },
            actors: { renzo: { pos: this.arr(rp), yaw: Math.PI, anim: 'Listen' }, tavi: { pos: this.arr(tp), yaw: face(tp, rp), anim: 'Talk' }, gino: { pos: this.arr(gp), yaw: face(gp, rp), anim: 'Listen' } } },
          { duration: 5.0, camFrom: [rp.x + 0.9, rp.y + 1.65, rp.z + 0.4], lookFrom: [tp.x, tp.y + 1.55, tp.z], fov: 35, handheld: 0.014,
            line: { who: 'Tavi', text: 'Duquesne Security runs the Garment Mile payroll every Friday. One Halberd Strongbox, two guards, the same avenue every week.', actor: 'tavi' },
            actors: { tavi: { pos: this.arr(tp), yaw: face(tp, rp), anim: 'Talk' } } },
          { duration: 4.4, camFrom: [rp.x - 0.9, rp.y + 1.64, rp.z + 0.3], lookFrom: [gp.x, gp.y + 1.55, gp.z], fov: 35, handheld: 0.014,
            line: { who: 'Gino', text: 'I stiffened the Belle\'s springs and packed the bumper with plate. She\'ll take three good hits and keep her teeth.', actor: 'gino' },
            actors: { gino: { pos: this.arr(gp), yaw: face(gp, rp), anim: 'Talk' } } },
          { duration: 4.6, camFrom: [rp.x + 1.1, rp.y + 1.6, rp.z + 0.9], lookFrom: [tp.x, tp.y + 1.55, tp.z], fov: 34, roll: -0.02,
            line: { who: 'Tavi', text: 'Wait at the Via Lucella crossing. When the Strongbox rolls past, ram it until the axle breaks, take the sacks, and lose the cops before you come home.', actor: 'tavi' },
            actors: { tavi: { pos: this.arr(tp), yaw: face(tp, rp), anim: 'Talk' } } },
          { duration: 2.6, camFrom: [rp.x - 1.4, rp.y + 1.7, rp.z - 1.6], lookFrom: [rp.x, rp.y + 1.6, rp.z], fov: 38, ease: 'out',
            line: { who: 'Renzo', text: 'Six thousand for an afternoon drive. Start the clock.', actor: 'renzo' },
            actors: { renzo: { pos: this.arr(rp), yaw: Math.PI, anim: 'Talk' } } },
        ],
        endRenzo: { pos: [rp.x, rp.y, rp.z + 1.2], yaw: 0, camYaw: Math.PI, camPitch: -0.06 },
        onDone: () => g.hud.showBanner('ARMORED', 'Tavi Russo · the Friday payroll', 2.4),
      });
      return;
    }
    if (g.player.dead) { this.fail('You went down before the money did'); return; }
    const car = a.data.car as Vehicle;
    const truck = a.data.truck as Vehicle | null;
    a.data.hitCd = Math.max(0, a.data.hitCd - (1 / 60));
    if (a.step === 0) {
      if (car.exploded) { this.fail('The getaway car is wrecked'); return; }
      if (g.car === car) { a.step = 1; this.target = ambush; this.objective = 'Drive to the Via Lucella crossing and wait for the Strongbox'; }
      else this.target = car.pos;
      return;
    }
    if (a.step === 1) {
      if (g.focus.distanceTo(ambush) < 14) {
        const t = g.spawnVehicle('strongbox', route[0].clone(), Math.PI / 2, 0x3a4a3e, 1.0);
        t.mission = true; t.driver = 'ai'; t.traffic = null; t.condition = 100;
        g.seatOccupant(t, 'Cop', 1, 'driver', false);
        this.vehicles.push(t);
        a.data.truck = t; a.step = 2;
        this.objective = 'Here it comes — ram the Strongbox (0/3 hits)';
        g.hud.showToast('The Duquesne Strongbox is rolling down the avenue from the west', 3.0);
        g.audio.horn(true); setTimeout(() => g.audio.horn(false), 380);
      }
      return;
    }
    if (a.step === 2 && truck) {
      // drive the Strongbox along the avenue at a steady 12 m/s
      steerToward(truck, route[1], 12.5, 1 / 60);
      this.target = truck.pos;
      if (truck.pos.x > route[1].x - 12) { this.fail('The Strongbox made it to the bank'); return; }
      const v = g.car;
      if (v && v.pos.distanceTo(truck.pos) < 5.0 && a.data.hitCd <= 0) {
        const lv = v.body.linvel(), tv = truck.body.linvel(); const rel = Math.hypot(lv.x - tv.x, lv.z - tv.z);
        if (rel > 6.5) {
          a.data.hits++; a.data.hitCd = 1.1;
          g.hitstopT = 0.06; g.cam.addShake(0.55); g.audio.crash(0.95);
          const mid = v.pos.clone().lerp(truck.pos, 0.5).add(new THREE.Vector3(0, 0.8, 0));
          for (let i = 0; i < 22; i++) g.fire.emit(mid, new THREE.Vector3((Math.random() - 0.5) * 9, 1 + Math.random() * 4, (Math.random() - 0.5) * 9), 0.35, 0.06, -0.05, 0xffd27a, 0.95);
          for (let i = 0; i < 10; i++) g.smoke.emit(mid, new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2), 1.6, 0.6, 1.6, 0x6a6460, 0.5);
          this.objective = `Ram the Strongbox (${a.data.hits}/3 hits)`;
          if (a.data.hits >= 3) {
            // axle snaps: the truck slews to a stop, smoke pours out, the guards bail
            truck.driver = 'none'; truck.controls.throttle = 0; truck.controls.brake = 1; truck.controls.steer = 0.6;
            truck.engine = Math.min(truck.engine, 8);
            a.step = 3;
            g.addHeat(2, 'Armored car robbery', true);
            const back = truck.forward.clone().multiplyScalar(-4.2);
            const right = new THREE.Vector3(truck.forward.z, 0, -truck.forward.x);
            const bagM = new THREE.MeshStandardMaterial({ color: 0x8a7a58, roughness: 0.95 });
            for (let i = 0; i < 3; i++) {
              const bag = new THREE.Group();
              const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 9), bagM); body.scale.set(1, 1.15, 0.85); body.position.y = 0.3; body.castShadow = true;
              const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.14, 8), bagM); neck.position.y = 0.66;
              const tie = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12), new THREE.MeshStandardMaterial({ color: 0x3a2a1a })); tie.rotation.x = Math.PI / 2; tie.position.y = 0.6;
              bag.add(body, neck, tie);
              bag.position.copy(truck.pos).add(back).addScaledVector(right, (i - 1) * 0.9).setY(groundHeight(truck.pos.x, truck.pos.z));
              g.scene.add(bag); this.extras.push(bag); a.data.bags.push(bag);
            }
            for (const s of [-1, 1]) {
              const gp = truck.pos.clone().addScaledVector(right, s * 2.4).setY(0);
              const gd = this.enemy('Suit_Male', gp, 'Duquesne guard', 70, 'revolver', 0x2a3a4e); gd.mode = 'fight'; a.data.guards.push(gd);
            }
            this.objective = 'Take the 3 payroll sacks from the Strongbox (0/3)';
            g.hud.showBanner('AXLE SNAPPED', 'Grab the payroll sacks · guards are bailing out', 2.6);
            a.data.ctx = (p: THREE.Vector3) => {
              const bags = a.data.bags as THREE.Object3D[];
              const b = bags.find((x) => x.visible && x.position.distanceTo(p) < 2.0);
              if (!b) return null;
              return { label: 'Grab the payroll sack', act: () => { b.visible = false; a.data.got++; g.audio.cash(); g.hud.showToast(`Payroll sack ${a.data.got}/3`, 1.6); this.objective = `Take the 3 payroll sacks from the Strongbox (${a.data.got}/3)`; } };
            };
          }
        }
      }
      return;
    }
    if (a.step === 3 && truck) {
      if (Math.random() < 0.5) g.smoke.emit(truck.pos.clone().add(truck.forward.clone().multiplyScalar(2.2)).add(new THREE.Vector3(0, 1.3, 0)), new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.4, (Math.random() - 0.5) * 0.6), 2.4, 0.5, 1.8, 0x4a4644, 0.55);
      const nb = (a.data.bags as THREE.Object3D[]).find((x) => x.visible);
      this.target = nb ? nb.position : null;
      if (a.data.got >= 3) { a.step = 4; a.data.ctx = undefined; g.hud.showToast('Payroll in the trunk — now lose the heat', 2.6); }
      return;
    }
    if (a.step === 4) {
      if (g.stars > 0) { this.objective = 'Lose the police before you go back to Tavi'; this.target = null; return; }
      this.target = P.chop.pos;
      this.objective = 'Bring the payroll to Russo Auto Wrecking';
      if (g.focus.distanceTo(P.chop.pos) < 9) this.complete();
    }
  }

  // ======== Mission 19 (Act II): Whitewalls ========
  private whitewalls(ev: string) {
    const a = this.active!, g = this.g;
    const lanePlayer = -242.5, laneRival = -237.6;
    const startX = -150, finishX = 230;
    if (ev === 'init') {
      g.env.timeOfDay = 22.6;
      g.weather.set('clear', true);
      if (g.car) g.exitCar(true);
      const rocco = this.story('Casual_Male', new THREE.Vector3(startX - 5.5, 0.15, -233.2), 'Rocco Corvo', { Black: 0x5a1a1a, Shirt: 0xf0ece2 }, false);
      rocco.holdAnim = 'Talk';
      const mine = g.spawnVehicle('ondine', new THREE.Vector3(startX, 0, lanePlayer), Math.PI / 2, 0x101418, 1.0);
      mine.mission = true; mine.condition = 100; this.vehicles.push(mine);
      const rival = g.spawnVehicle('spyder', new THREE.Vector3(startX, 0, laneRival), Math.PI / 2, 0x9a1414, 1.0);
      rival.mission = true; rival.driver = 'ai'; rival.traffic = null; rival.condition = 100;
      g.seatOccupant(rival, 'Casual_Male', 1, 'driver', false);
      this.vehicles.push(rival);
      // start-line "tree" (amber, amber, green), flare pots and the gasworks flare stack at the far end
      const tree = new THREE.Group(); tree.position.set(startX + 3.2, 0, -240);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.7, roughness: 0.4 })); pole.position.y = 1.6; tree.add(pole);
      const lamps: THREE.MeshStandardMaterial[] = [];
      [0xffb020, 0xffb020, 0x30ff60].forEach((c, i) => { const m = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: c, emissiveIntensity: 0.05 }); const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), m); l.position.set(0, 3.0 - i * 0.42, 0); tree.add(l); lamps.push(m); });
      g.scene.add(tree); this.extras.push(tree);
      const potM = new THREE.MeshStandardMaterial({ color: 0x1a1410, emissive: 0xff7a1a, emissiveIntensity: 2.2 });
      for (let x = startX + 6; x < finishX; x += 24) for (const z of [-245.6, -234.4]) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 8), potM); p.position.set(x, 0.15, z); g.scene.add(p); this.extras.push(p); }
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 22, 12), new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.8, metalness: 0.4 }));
      stack.position.set(finishX + 22, 11, -256); g.scene.add(stack); this.extras.push(stack);
      const finish = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 10), new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.7 }));
      finish.rotation.x = -Math.PI / 2; finish.position.set(finishX, 0.02, -240); g.scene.add(finish); this.extras.push(finish);
      const crowd: [CharKey, number, number][] = [['Casual2_Female', startX - 3, -233.6], ['Worker_Male', startX - 1.2, -233.2], ['Suit_Female', startX + 1.0, -233.4], ['Casual_Male', startX - 4, -247]];
      crowd.forEach(([k, x, z], i) => this.onlooker(k, new THREE.Vector3(x, 0.15, z), z > -240 ? Math.PI : 0, i % 2 ? 'Angry' : 'Look'));
      a.data = { mine, rival, lamps, phase: 'brief', go: 0, startPos: null as THREE.Vector3 | null, rocco };
      this.target = mine.pos;
      this.objective = 'Get in the Ondine at the start line';
      const rp = rocco.pos, me = new THREE.Vector3(startX - 4.2, 0.15, -234.6);
      g.cutscene.play({
        id: 'whitewalls_intro',
        actors: { renzo: g.playerActor(), rocco: actorFromNPC(rocco) },
        shots: [
          { duration: 4.4, camFrom: [startX + 26, 4.8, -228], camTo: [startX + 14, 2.4, -232], lookFrom: [startX, 0.9, -240], fov: 46, fovTo: 40, ease: 'smooth', handheld: 0.012,
            titleCard: { kicker: 'ACT II · EASTGATE AVENUE · MIDNIGHT', title: 'WHITEWALLS', sub: 'Pink Slips Under the Gasworks Flare' },
            actors: { rocco: { pos: this.arr(rp), yaw: Math.atan2(me.x - rp.x, me.z - rp.z), anim: 'Talk' }, renzo: { pos: this.arr(me), yaw: Math.atan2(rp.x - me.x, rp.z - me.z), anim: 'Listen' } } },
          { duration: 5.0, camFrom: [me.x + 0.6, 1.8, me.z - 1.2], lookFrom: [rp.x, 1.6, rp.z], fov: 34, handheld: 0.014,
            line: { who: 'Rocco Corvo', text: 'So the war hero wants to race. Quarter mile, pink slips. My Spyder against that tired Ondine of yours.', actor: 'rocco' },
            actors: { rocco: { pos: this.arr(rp), yaw: Math.atan2(me.x - rp.x, me.z - rp.z), anim: 'Talk' } } },
          { duration: 2.8, camFrom: [rp.x - 0.4, 1.75, rp.z - 1.3], lookFrom: [me.x, 1.65, me.z], fov: 36,
            line: { who: 'Renzo', text: 'Hope you said goodbye to her.', actor: 'renzo' },
            actors: { renzo: { pos: this.arr(me), yaw: Math.atan2(rp.x - me.x, rp.z - me.z), anim: 'Talk' } } },
          { duration: 4.4, camFrom: [me.x + 0.8, 1.7, me.z - 1.0], lookFrom: [rp.x, 1.6, rp.z], fov: 34, roll: 0.02,
            line: { who: 'Rocco Corvo', text: 'Two ambers, then green. Jump the light and the slip is mine anyway.', actor: 'rocco' },
            actors: { rocco: { pos: this.arr(rp), yaw: Math.atan2(me.x - rp.x, me.z - rp.z), anim: 'Talk' } } },
          { duration: 2.6, camFrom: [startX - 7, 0.6, -240], camTo: [startX - 6, 0.5, -241.5], lookFrom: [startX + 4, 0.7, -240], fov: 42, fovTo: 50, ease: 'out' },
        ],
        endRenzo: { pos: [startX - 1.2, 0.15, -244.6], yaw: Math.PI / 2, camYaw: -Math.PI / 2, camPitch: -0.06 },
        onDone: () => g.hud.showBanner('WHITEWALLS', 'Rocco Corvo · pink-slip drag', 2.2),
      });
      return;
    }
    if (g.player.dead) { this.fail('Race called off'); return; }
    const mine = a.data.mine as Vehicle, rival = a.data.rival as Vehicle;
    const lamps = a.data.lamps as THREE.MeshStandardMaterial[];
    if (mine.exploded) { this.fail('Your car is wrecked'); return; }
    if (a.data.phase === 'brief') {
      if (g.car === mine) {
        mine.teleport(new THREE.Vector3(startX, 0, lanePlayer), Math.PI / 2);
        rival.teleport(new THREE.Vector3(startX, 0, laneRival), Math.PI / 2);
        a.data.phase = 'tree'; a.data.go = a.t + 3.6; a.data.startPos = mine.pos.clone();
        this.objective = 'Hold at the line… wait for green';
        this.target = null;
      } else { this.target = mine.pos; }
      return;
    }
    const lights = (n: number) => lamps.forEach((m, i) => { m.emissiveIntensity = i < n ? (i === 2 ? 4.5 : 3.2) : 0.05; });
    if (a.data.phase === 'tree') {
      const left = a.data.go - a.t;
      const n = left > 2.4 ? 0 : left > 1.2 ? 1 : left > 0 ? 2 : 3;
      if (n !== a.data.lit) { a.data.lit = n; if (n > 0 && n < 3) g.audio.blip(); }
      lights(n);
      rival.controls.throttle = 0; rival.controls.brake = 1;
      if (left > 0 && mine.pos.distanceTo(a.data.startPos) > 2.2) { this.fail('Jumped the light — the slip goes to Corvo'); return; }
      if (left <= 0) {
        a.data.phase = 'race'; a.data.raceT = a.t;
        lights(3);
        g.hud.showBanner('GO!', 'Quarter mile · beat the Spyder to the flare', 1.4);
        g.cam.addShake(0.2);
        this.objective = 'Beat Rocco to the finish line';
      }
      return;
    }
    if (a.data.phase === 'race') {
      const el = a.t - a.data.raceT;
      // Corvo launches hard, then tops out a hair under the Ondine's best
      const want = Math.min(30.5, 4 + el * 7.2);
      steerToward(rival, new THREE.Vector3(finishX + 120, 0, laneRival), want, 1 / 60);
      if (el < 2.2 && Math.random() < 0.6) for (const v of [rival, mine]) g.smoke.emit(v.pos.clone().add(v.forward.clone().multiplyScalar(-1.8)).setY(0.25), new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.5, (Math.random() - 0.5) * 1.2), 1.4, 0.4, 1.6, 0xb8b2aa, 0.45);
      this.target = new THREE.Vector3(finishX, 0, lanePlayer);
      const lead = mine.pos.x - rival.pos.x;
      this.objective = `Beat Rocco to the finish line · ${lead >= 0 ? 'leading' : 'trailing'} by ${Math.abs(lead).toFixed(1)} m`;
      if (rival.pos.x >= finishX && mine.pos.x < finishX) { this.fail('Corvo took the quarter mile'); return; }
      if (mine.pos.x >= finishX) {
        a.data.phase = 'won';
        rival.controls.throttle = 0; rival.controls.brake = 0.6;
        const et = (a.t - a.data.raceT).toFixed(2);
        g.hud.showBanner('YOU WIN THE SLIP', `Quarter mile in ${et} s · the Castellane Spyder is yours`, 3.2);
        rival.driver = 'none';
        g.removeOccupant(rival, 'driver');
        rival.owned = true; rival.mission = false; rival.stolen = false;
        this.vehicles = this.vehicles.filter((v) => v !== rival);
        a.data.wonAt = a.t;
      }
      return;
    }
    if (a.data.phase === 'won' && a.t - a.data.wonAt > 3.0) this.complete();
  }

  onShot(origin: THREE.Vector3, dir: THREE.Vector3, maxD: number) {
    const a = this.active;
    if (a?.id === 'shootingGallery' && a.step === 0) {
      const targets = a.data.targets as { mesh: THREE.Mesh; hit: boolean }[];
      for (const tg of targets) {
        if (tg.hit) continue;
        const c = tg.mesh.position;
        const t = c.clone().sub(origin).dot(dir);
        if (t > 0 && t < maxD && origin.clone().addScaledVector(dir, t).distanceTo(c) < 0.55) {
          tg.hit = true;
          tg.mesh.visible = false;
          this.g.audio.blip();
          for (let i = 0; i < 8; i++) this.g.dust.emit(c, new THREE.Vector3((Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3), 0.5, 0.14, 1.0, 0xd8b88a, 0.7);
          const left = targets.filter((x) => !x.hit).length;
          this.objective = `Shoot the 5 wooden targets behind the club (${5 - left}/5)`;
        }
      }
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
        this.g.seatOccupant(v, 'Casual_Male', -1, 'passenger', false);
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
