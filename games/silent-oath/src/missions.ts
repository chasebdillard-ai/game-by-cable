import * as THREE from 'three';
import type { Game } from './game';
import type { Vehicle } from './vehicle';
import { NPC, groundHeight } from './npc';
import type { Blip } from './ui';
import type { CharKey } from './characters';

// Act I missions 1-3 in simplified playable form: objective markers, dialogue, fail and retry.
// Each mission is a small state machine of steps. Checkpoint = mission start.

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

  private cleanup() {
    for (const n of this.npcs) n.dispose(this.g.scene);
    this.g.story = this.g.story.filter((s) => !this.npcs.includes(s));
    this.npcs = [];
    for (const v of this.vehicles) { if (v !== this.g.car && !v.owned) { v.dispose(this.g.scene); this.g.vehicles.splice(this.g.vehicles.indexOf(v), 1); } else v.mission = false; }
    this.vehicles = [];
    this.target = null; this.timerOn = false;
    this.g.hud.clearDialog();
  }

  start(id: string) {
    this.cleanup();
    this.failRetry = null;
    this.active = { id, step: 0, t: 0, data: {} };
    const d = this.def(id);
    this.g.hud.showBanner(d.title.toUpperCase(), `${d.giver}`, 2.5);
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
    this.g.hud.showBanner('MISSION PASSED', `${d.title} · +$${d.reward}${next ? ` · Next: ${next.title} (${next.giver})` : ' · Free roam: more of Porto Vero arrives in the next build'}`, 4);
    this.g.saveGame('auto');
  }

  contextFor(p: THREE.Vector3): { label: string; act: () => void } | null {
    if (this.failRetry) return { label: `Retry ${this.def(this.failRetry.id).title}`, act: () => this.retry() };
    if (this.active) return null;
    for (const d of this.available()) if (d.start().distanceTo(p) < 2.6) return { label: `Start mission: ${d.title} (${d.giver})`, act: () => this.start(d.id) };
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
    // start markers
    const av = this.active ? [] : this.available();
    this.startMarkers.forEach((m, i) => m.at(av[i] ? av[i].start() : null));
    this.marker.at(this.target);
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
      gino.idleYaw = Math.PI; gino.mode = 'idle';
      a.data.gino = gino;
      const car = g.spawnVehicle('regent', P.pierBase.pos.clone(), Math.PI, 0x2c4636, 0.9);
      car.owned = true; car.mission = true; this.vehicles.push(car); a.data.car = car;
      this.target = gino.pos;
      this.objective = 'Walk down Pier 9 and find your brother Gino';
      this.say([['Narrator', 'October 1954. Porto Vero. The troopship is three days late and the rain never stopped.']]);
      return;
    }
    const gino: NPC = a.data.gino, car: Vehicle = a.data.car;
    if (car.exploded || car.engine <= 0) { this.fail('Gino\'s Regent was wrecked'); return; }
    if (gino.dead) { this.fail('Gino got hurt'); return; }
    if (a.step === 0 && g.player.pos.distanceTo(gino.pos) < 3.2) {
      a.step = 1; gino.mode = 'follow';
      this.say([['Gino', 'Renzo! Look at you — the army fed you better than Ma ever did.'], ['Renzo', 'Gino. Where\'s Pop?'], ['Gino', '...Not here. Come on, I\'ll tell you on the way. The car\'s at the end of the pier. You drive — my hands are shaking.']]);
      this.target = car.pos; this.objective = `Get in Gino's Albrecht Regent (${g.input.glyph('enter')})`;
    }
    if (a.step === 1) this.target = car.pos;
    if (a.step === 2) {
      // driving home
      if (!a.data.lines && a.t > 0) {
        a.data.lines = true;
        this.say([['Gino', 'Left at the harbor road, then up Via Lucella. Valli Motors — the sign\'s still crooked.'], ['Gino', 'Pop had a heart attack in August. That\'s what the paper said.'], ['Renzo', 'What do you say?'], ['Gino', 'I say men in good coats came to the shop the week before. I say I owe them money now. Fausto says don\'t talk about it in the car.']]);
      }
      if (g.car === car && car.pos.distanceTo(P.garage.pos) < 6 && Math.abs(car.speed) < 2.5) {
        this.say([['Gino', 'Home sweet home. Rosa\'s been baking since four. Go see her at Forno Valli when you\'re ready.']]);
        car.mission = false; car.owned = true;
        const pas = car.model.group.getObjectByName('passenger'); if (pas) car.model.group.remove(pas);
        this.complete();
      }
    }
  }

  // ======== Mission 2: Bread and Butter ========
  private breadAndButter(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    if (ev === 'init') {
      const rosa = this.story('OldClassy_Female', P.bakery.pos.clone().add(new THREE.Vector3(-0.5, 0, 0)), 'Rosa', { Shirt: 0xe8dcc0 }, false);
      rosa.idleYaw = -Math.PI / 2; rosa.mode = 'idle';
      const truck = g.spawnVehicle('hauler', new THREE.Vector3(33.8, 0, P.bakery.pos.z - 9), Math.PI, 0xe6dac0, 0.06);
      truck.owned = true; truck.mission = true; truck.fuel = truck.spec.tank * 0.045;
      this.vehicles.push(truck); a.data.truck = truck;
      a.data.drops = [P.club.pos.clone().add(new THREE.Vector3(0, 0, -3)), new THREE.Vector3(-75, 0, -26), new THREE.Vector3(-25, 0, 101), new THREE.Vector3(-36, 0, -60)];
      a.data.drop = 0;
      this.say([['Rosa', 'Renzo! Thank God. Six orders and Tito quit on me. Take the truck — and fill it first, the needle\'s on empty.'], ['Rosa', 'Halo Gasoline is right up the street. Then the club, the Fiorellos, the harbor café and Father Amato\'s rectory.']]);
      this.target = truck.pos; this.objective = 'Get in the Forno Valli truck';
      return;
    }
    const truck: Vehicle = a.data.truck;
    if (truck.exploded || truck.engine <= 0) { this.fail('The bakery truck was wrecked'); return; }
    if (a.step === 0) { this.target = truck.pos; if (g.car === truck) { a.step = 1; this.target = P.pumpA.pos; this.objective = 'The truck is nearly dry: fill up at Halo Gasoline'; } }
    else if (a.step === 1) {
      if (g.car !== truck) this.objective = 'Get back in the truck';
      else this.objective = truck.fuel <= 0 ? 'Out of gas! Push on — the pumps are close (or walk and use the jerry can at the station)' : 'Fill up at Halo Gasoline: stop at a pump';
      if (truck.fuel <= 0 && g.player.pos.distanceTo(P.pumpA.pos) < 40 && g.car !== truck && !a.data.can) { a.data.can = true; truck.fuel = 1.2; g.hud.showToast('The attendant walks a jerry can over to the truck'); }
    } else if (a.step === 2) {
      const drops: THREE.Vector3[] = a.data.drops;
      const dp = drops[a.data.drop];
      this.target = dp;
      this.objective = `Deliver the bread (${a.data.drop + 1}/${drops.length}) · ${this.timeStr()}`;
      if (g.car === truck && truck.pos.distanceTo(dp) < 5 && Math.abs(truck.speed) < 2.5) {
        a.data.drop++; g.cash += 2; g.audio.cash();
        g.hud.showToast(['Club Corallo: "Grazie, tell Rosa the cannoli were perfect."', 'The Fiorellos tip you two bits.', 'Harbor café: "Late again, but we\'ll forgive Rosa."', 'Father Amato blesses the bread — and you.'][a.data.drop - 1] || 'Delivered', 3);
        if (a.data.drop >= drops.length) { a.step = 3; this.timerOn = false; this.target = P.bakery.pos; }
      }
    } else if (a.step === 3) {
      this.objective = 'Bring the truck back to Forno Valli';
      if (g.car === truck && truck.pos.distanceTo(P.bakery.pos) < 8 && Math.abs(truck.speed) < 2) {
        this.say([['Rosa', 'All of them? Before seven? You\'re hired. Here — and don\'t tell Gino I pay better than he does.']]);
        this.complete();
      }
    }
  }

  // ======== Mission 3: Protection Money ========
  private protectionMoney(ev: string) {
    const a = this.active!, g = this.g, P = g.city.pois;
    if (ev === 'init') {
      const rosa = this.story('OldClassy_Female', P.bakery.pos.clone().add(new THREE.Vector3(-6, 0, 6)), 'Rosa', { Shirt: 0xe8dcc0 }, false);
      rosa.idleYaw = Math.PI / 2; rosa.mode = 'idle';
      a.data.enemies = [];
      const base = P.bakery.pos.clone().add(new THREE.Vector3(-3, 0, -1));
      for (let i = 0; i < 3; i++) {
        const e = new NPC(g.scene, i === 0 ? 'Suit_Male' : 'Worker_Male', base.clone().add(new THREE.Vector3(-i * 1.2, 0, i * 1.5 - 1.5)), { hat: true, tint: { Black: 0x3a2a22, Shirt: 0x6a5a4a } });
        e.role = 'enemy'; e.name = 'Ferrante collector'; e.health = e.maxHealth = 55; e.mode = 'idle'; e.idleYaw = Math.PI / 2;
        e.onAttack = (_n, dmg) => { const dealt = g.player.damage(dmg, e.pos); g.audio.punch(dealt > 0); if (dealt) g.cam.addShake(0.25); };
        e.pos.y = groundHeight(e.pos.x, e.pos.z);
        this.npcs.push(e); g.story.push(e); a.data.enemies.push(e);
      }
      this.say([['Rosa', 'They came back. Ferrante\'s collectors. They want twenty a week "for protection" — from them!'], ['Collector', 'Hey, soldier boy. This is grown-up business. Walk away.'], ['Renzo', 'Get out of my sister\'s shop.']]);
      this.objective = 'Throw out the three Ferrante collectors';
      this.target = null;
      a.data.started = false;
      return;
    }
    const enemies: NPC[] = a.data.enemies;
    if (!a.data.started && a.t > 3) { a.data.started = true; enemies.forEach((e) => (e.mode = 'fight')); g.hud.showToast(`Punch: ${g.input.glyph('attack')} · Block: ${g.input.glyph('aim')}`, 3.5); }
    const left = enemies.filter((e) => e.mode !== 'down').length;
    this.objective = `Throw out the Ferrante collectors (${3 - left}/3)`;
    if (left === 0 && !a.data.end) {
      a.data.end = true;
      this.say([['Rosa', 'Madonna... Renzo, they\'ll be back with more. But thank you.'], ['Renzo', 'Let them come.']]);
      setTimeout(() => { if (this.active?.id === 'protectionMoney') this.complete(); }, 3500);
    }
  }

  // ---- hooks from the game ----
  onEnterCar(v: Vehicle) {
    const a = this.active; if (!a) return;
    if (a.id === 'offTheBoat' && a.step === 1 && v === a.data.car) {
      a.step = 2; a.t = 0;
      const gino: NPC = a.data.gino; gino.model.root.visible = false; gino.mode = 'idle'; gino.pos.set(0, -50, 0);
      const d = this.g.addDriverDummy(v); d.name = 'passenger'; d.position.x = -v.spec.seat.x;
      (d.children[0] as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: 0x5a4a3a });
      this.target = this.g.city.pois.garage.pos; this.objective = 'Drive Gino home to Valli Motors';
    }
  }
  onExitCar(v: Vehicle) {
    const a = this.active; if (!a) return;
    if (a.id === 'offTheBoat' && a.step === 2 && v === a.data.car) this.objective = 'Get back in the car — Gino is waiting';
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
