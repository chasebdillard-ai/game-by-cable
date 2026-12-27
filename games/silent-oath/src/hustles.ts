import * as THREE from 'three';
import { gymRingCenter } from './venueSites';
import type { Game } from './game';
import type { Vehicle } from './vehicle';
import { NPC, groundHeight } from './npc';
import { driveLoop } from './traffic';
import type { Blip } from './ui';

// Repeatable cash-paying side hustles & neighborhood crimes for open-world replayability:
//  - Odd Jobs: Fix Mrs. Conti's Sink ($30), Pier 9 Crate Run ($45), Stalled Car Recovery ($65)
//  - Corvo's Street Race: 8-checkpoint Little Calabria sprint against 2 AI classics ($200 purse)
//  - Envelope Collection: timed 4-stop neighborhood run with a rival ambush on stop 3 ($120)
//  - Store Hold-Ups: per-shop robbery cooldown tracker with cash payout + 2-star wanted heat

type ActiveHustle =
  | { kind: 'sink'; step: number; target: THREE.Vector3; t: number }
  | { kind: 'crates'; step: number; got: number; pts: THREE.Vector3[]; t: number }
  | { kind: 'tow'; step: number; car: Vehicle; target: THREE.Vector3; t: number }
  | { kind: 'race'; cps: THREE.Vector3[]; cpIdx: number; rivals: Vehicle[]; t: number }
  | { kind: 'collect'; pts: THREE.Vector3[]; idx: number; t: number; ambushDone: boolean; thugs: NPC[] }
  | { kind: 'taxi'; step: number; pickup: THREE.Vector3; dropoff: THREE.Vector3; t: number }
  | { kind: 'fishing'; pts: THREE.Vector3[]; idx: number; caught: number }
  | { kind: 'gym'; round: number; foe: NPC };

export class Hustles {
  active: ActiveHustle | null = null;
  objective = '';
  completedCount = 0;
  private robTimers = new Map<string, number>();
  private ring: THREE.Mesh;

  constructor(private g: Game) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64;
    const x = c.getContext('2d')!;
    const gr = x.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.85)');
    x.fillStyle = gr; x.fillRect(0, 0, 4, 64);
    const t = new THREE.CanvasTexture(c);
    this.ring = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 2.8, 28, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x62d98e, map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }),
    );
    this.ring.renderOrder = 4;
    this.ring.visible = false;
    g.scene.add(this.ring);
  }

  robCooldown(shopId: string): number { return Math.max(0, this.robTimers.get(shopId) || 0); }

  robShop(shopId: string, name: string) {
    const g = this.g;
    if (this.robCooldown(shopId) > 0) {
      g.hud.showToast('The register is already empty', 2.0);
      return;
    }
    const loot = 35 + Math.floor(Math.random() * 105);
    g.cash += loot;
    g.stats.robberies = (g.stats.robberies || 0) + 1;
    this.robTimers.set(shopId, 180);
    g.audio.cash();
    g.hud.showBanner('HOLD-UP', `Emptied the register at ${name} · +$${loot}`, 3.0);
    g.hud.say('Clerk', 'Take it! Take it all — just don\'t shoot!');
    g.law.crime(`Robbing ${name}`, 2, g.player.pos, true);
    g.barks?.onPanic();
    g.saveGame('auto');
  }

  openMenu(preset?: 'taxi' | 'fishing' | 'gym') {
    const g = this.g;
    if (g.missions.active) {
      g.hud.showToast('Finish your active story mission first', 2.2);
      return;
    }
    if (preset === 'taxi') { this.startTaxi(); return; }
    if (preset === 'fishing') { this.startFishing(); return; }
    if (preset === 'gym') { this.startGym(); return; }
    if (this.active) {
      g.openShop('Active Side Job', this.objective, [
        { label: 'Cancel current job', act: () => { this.cancel(); g.closeShop(); } },
      ]);
      return;
    }
    g.openShop('Porto Vero · Side Jobs & Gigs', 'Extra ways to earn cash across Little Calabria, Garment Mile, City Park & Harbor Bay.', [
      { label: 'Taxi Fare Run (pick up & drop off) — $60 + speed tip', act: () => { g.closeShop(); this.startTaxi(); } },
      { label: 'Harbor Fishing Charter (3 bay buoys by boat) — $95', act: () => { g.closeShop(); this.startFishing(); } },
      { label: 'Iron Saint Boxing Prizefight (3 rounds) — $100 purse', act: () => { g.closeShop(); this.startGym(); } },
      { label: 'Corvo\'s Street Race (8 checkpoints) — $200 purse', act: () => { g.closeShop(); this.startRace(); } },
      { label: 'Envelope Collection (4 stops, ambush risk) — $120', act: () => { g.closeShop(); this.startCollect(); } },
      { label: 'Odd job: Recover stalled sedan — $65', act: () => { g.closeShop(); this.startTow(); } },
      { label: 'Odd job: Pier 9 crate run — $45', act: () => { g.closeShop(); this.startCrates(); } },
      { label: 'Odd job: Fix Mrs. Conti\'s sink — $30', act: () => { g.closeShop(); this.startSink(); } },
    ]);
  }

  cancel() {
    if (!this.active) return;
    if (this.active.kind === 'race') {
      for (const r of this.active.rivals) {
        r.dispose(this.g.scene);
        const i = this.g.vehicles.indexOf(r);
        if (i >= 0) this.g.vehicles.splice(i, 1);
      }
    }
    if (this.active.kind === 'tow') {
      if (this.active.car !== this.g.car) {
        this.active.car.dispose(this.g.scene);
        const i = this.g.vehicles.indexOf(this.active.car);
        if (i >= 0) this.g.vehicles.splice(i, 1);
      }
    }
    if (this.active.kind === 'collect') {
      for (const th of this.active.thugs) {
        th.dispose(this.g.scene);
        this.g.story = this.g.story.filter((s) => s !== th);
      }
    }
    if (this.active.kind === 'gym') {
      const f = this.active.foe;
      f.dispose(this.g.scene);
      this.g.story = this.g.story.filter((s) => s !== f);
      this.g.changeKit(false);
    }
    this.active = null;
    this.objective = '';
    this.ring.visible = false;
  }

  private finish(title: string, pay: number) {
    this.cancel();
    this.completedCount++;
    this.g.cash += pay;
    this.g.stats.hustles = (this.g.stats.hustles || 0) + 1;
    this.g.audio.cash();
    this.g.hud.showBanner(title, `Job done · +$${pay}`, 3.2);
    this.g.saveGame('auto');
  }

  private startSink() {
    const pos = new THREE.Vector3(-42, groundHeight(-42, -55), -55);
    this.active = { kind: 'sink', step: 0, target: pos, t: 0 };
    this.objective = 'Walk to Mrs. Conti\'s flat off Via Lucella to fix her sink';
    this.g.hud.showToast('Mrs. Conti\'s kitchen pipe is leaking — head to the green marker', 3.0);
  }

  private startCrates() {
    const pts = [
      new THREE.Vector3(-60, 0.35, 168),
      new THREE.Vector3(-60, 0.35, 140),
      this.g.city.pois.bakery.pos.clone(),
    ];
    this.active = { kind: 'crates', step: 0, got: 0, pts, t: 0 };
    this.objective = 'Pick up the olive oil crates at the end of Pier 9 (1/3)';
  }

  private startTow() {
    const spawn = new THREE.Vector3(100, 0, -68);
    const car = this.g.spawnVehicle('pippa', spawn, Math.PI, 0x7da7c9, 0.45);
    car.engine = 55;
    car.mission = true;
    this.active = { kind: 'tow', step: 0, car, target: this.g.city.pois.garage.pos.clone(), t: 0 };
    this.objective = 'Pick up the stalled Fenwick Pippa on the east avenue';
    this.g.hud.showToast('Drive the stalled coupe back to Valli Motors', 2.8);
  }

  private startRace() {
    const g = this.g;
    // 8 checkpoints tracing a fast perimeter loop around Little Calabria streets
    const cps = [
      new THREE.Vector3(-40, 0, 40),
      new THREE.Vector3(30, 0, 40),
      new THREE.Vector3(100, 0, 40),
      new THREE.Vector3(100, 0, -30),
      new THREE.Vector3(100, 0, -100),
      new THREE.Vector3(30, 0, -100),
      new THREE.Vector3(-40, 0, -100),
      new THREE.Vector3(-40, 0, -30),
    ];
    const startLoop = [new THREE.Vector3(30, 0, 40), new THREE.Vector3(100, 0, 40), new THREE.Vector3(100, 0, -100), new THREE.Vector3(-40, 0, -100), new THREE.Vector3(-40, 0, 40)];
    const r1 = g.spawnVehicle('spyder', new THREE.Vector3(-44, 0, 42.5), Math.PI / 2, 0x8a1a1a, 1.0);
    const r2 = g.spawnVehicle('belle', new THREE.Vector3(-47, 0, 38.0), Math.PI / 2, 0x1e2944, 1.0);
    for (const r of [r1, r2]) {
      r.driver = 'ai'; r.mission = true; r.condition = 100;
      r.traffic = { loop: startLoop, idx: 0 };
      g.seatOccupant(r, 'Casual_Male', 1, 'driver', true);
    }
    this.active = { kind: 'race', cps, cpIdx: 0, rivals: [r1, r2], t: 0 };
    this.objective = 'Corvo\'s Race: hit checkpoint 1/8';
    g.hud.showBanner('CORVO\'S RACE', 'Hit all 8 street checkpoints · $200 purse', 2.8);
  }

  private startCollect() {
    const P = this.g.city.pois;
    const pts = [
      P.bakery.pos.clone(),
      new THREE.Vector3(32, 0, 42),
      new THREE.Vector3(-36, 0, -32),
      P.club.pos.clone(),
    ];
    this.active = { kind: 'collect', pts, idx: 0, t: 180, ambushDone: false, thugs: [] };
    this.objective = 'Collect envelope 1/4 at Forno Valli (3:00)';
  }

  private startTaxi() {
    const spots = [
      new THREE.Vector3(-40, 0, 40),
      new THREE.Vector3(100, 0, 40),
      new THREE.Vector3(-110, 0, -30),
      new THREE.Vector3(-210, 0, -56),
      new THREE.Vector3(180, 0, 12),
      new THREE.Vector3(-5, 0, -180),
      new THREE.Vector3(228, 0, 108),
    ];
    const pickup = spots[Math.floor(Math.random() * spots.length)].clone();
    let dropoff = spots[Math.floor(Math.random() * spots.length)].clone();
    if (dropoff.distanceTo(pickup) < 60) dropoff = new THREE.Vector3(-5, 0, -180);
    this.active = { kind: 'taxi', step: 0, pickup, dropoff, t: 120 };
    this.objective = 'Taxi Fare: pick up passenger at the green curb marker';
    this.g.hud.showToast('Pick up your fare — faster driving earns a bigger tip!', 2.8);
  }

  private startFishing() {
    const pts = [
      new THREE.Vector3(120, -1.3, 210),
      new THREE.Vector3(60, -1.3, 265),
      new THREE.Vector3(-30, -1.3, 240),
    ];
    this.active = { kind: 'fishing', pts, idx: 0, caught: 0 };
    this.objective = 'Harbor Fishing: pilot a boat out to buoy 1/3 in the bay';
    this.g.hud.showToast('Hop in any boat at Pier 9 or Pier 11 Marina (press F)!', 3.2);
  }

  private spawnRoundFoe(round: number): NPC {
    // bouts happen on the Iron Saint ring canvas inside the gym (Phase 11 walk-in interior)
    const sp = gymRingCenter().add(new THREE.Vector3(1.2, 0.12, 0));
    const foe = new NPC(this.g.scene, round === 3 ? 'Suit_Male' : 'Worker_Male', sp, { hat: false, tint: { Black: round === 3 ? 0x6b1e1c : round === 2 ? 0x26384e : 0x3b4d3e } });
    foe.role = 'enemy'; foe.floorY = sp.y;
    foe.name = ['Kid Salerno', 'Brickhouse Doyle', 'Tommy the Anvil'][round - 1] || 'Contender';
    foe.health = foe.maxHealth = 50 + round * 25;
    foe.mode = 'fight';
    foe.onAttack = (_n, dmg) => { const d = this.g.player.damage(dmg * (0.8 + round * 0.2), foe.pos); this.g.audio.punch(d > 0); };
    foe.model.setKit(true, { trunks: [0x1c2a5a, 0x1e4a2a, 0x141414][(round - 1) % 3], tank: round === 2 ? 0xd8d2c4 : null, gloves: 0x5a1210 });
    this.g.story.push(foe);
    return foe;
  }

  private startGym() {
    this.g.changeKit(true);
    const foe = this.spawnRoundFoe(1);
    this.active = { kind: 'gym', round: 1, foe };
    this.objective = `Boxing Round 1/3: Knock out ${foe.name} (fists only!)`;
    this.g.hud.showBanner('ROUND 1', `vs. ${foe.name}`, 2.0);
  }

  contextFor(p: THREE.Vector3): { label: string; act: () => void } | null {
    const a = this.active;
    if (!a) return null;
    if (a.kind === 'sink' && a.target.distanceTo(p) < 2.8) {
      return { label: 'Fix Mrs. Conti\'s leaking pipe', act: () => this.finish('SINK FIXED', 30) };
    }
    if (a.kind === 'crates') {
      const pt = a.pts[a.step];
      if (pt && pt.distanceTo(p) < 3.0) {
        return {
          label: a.step < 2 ? 'Grab olive oil crate' : 'Drop crates at Forno Valli',
          act: () => {
            a.step++;
            this.g.audio.blip();
            if (a.step >= a.pts.length) this.finish('CRATE RUN COMPLETE', 45);
            else this.objective = a.step === 1 ? 'Pick up the second crate on Pier 9 (2/3)' : 'Deliver the crates to Forno Valli (3/3)';
          },
        };
      }
    }
    if (a.kind === 'collect') {
      const pt = a.pts[a.idx];
      if (pt && pt.distanceTo(p) < 3.4) {
        return {
          label: `Collect envelope (${a.idx + 1}/4)`,
          act: () => {
            this.g.audio.cash();
            a.idx++;
            if (a.idx === 2 && !a.ambushDone) {
              a.ambushDone = true;
              this.g.hud.showToast('Ambush! Rival collectors jumped you!', 2.8);
              for (let i = 0; i < 2; i++) {
                const tp = pt.clone().add(new THREE.Vector3(i === 0 ? 4 : -4, 0, 2));
                tp.y = groundHeight(tp.x, tp.z);
                const th = new NPC(this.g.scene, 'Worker_Male', tp, { hat: true, tint: { Black: 0x3b261e } });
                th.role = 'enemy'; th.name = 'Rival collector'; th.health = 50; th.mode = 'fight';
                th.onAttack = (_n, dmg) => { const d = this.g.player.damage(dmg, th.pos); this.g.audio.punch(d > 0); };
                this.g.story.push(th); a.thugs.push(th);
              }
            }
            if (a.idx >= a.pts.length) this.finish('ENVELOPES COLLECTED', 120);
          },
        };
      }
    }
    return null;
  }

  private currentTarget(): THREE.Vector3 | null {
    const a = this.active;
    if (!a) return null;
    if (a.kind === 'sink') return a.target;
    if (a.kind === 'crates') return a.pts[a.step] || null;
    if (a.kind === 'tow') return a.step === 0 ? a.car.pos : a.target;
    if (a.kind === 'race') return a.cps[a.cpIdx] || null;
    if (a.kind === 'collect') return a.pts[a.idx] || null;
    if (a.kind === 'taxi') return a.step === 0 ? a.pickup : a.dropoff;
    if (a.kind === 'fishing') return a.pts[a.idx] || null;
    if (a.kind === 'gym') return a.foe.pos;
    return null;
  }

  blips(labels: boolean): Blip[] {
    const t = this.currentTarget();
    if (!t) return [];
    return [{ x: t.x, z: t.z, color: '#62d98e', kind: 'dot', label: labels ? 'Side Job' : undefined }];
  }

  update(dt: number) {
    for (const [k, v] of [...this.robTimers.entries()]) {
      if (v - dt <= 0) this.robTimers.delete(k);
      else this.robTimers.set(k, v - dt);
    }
    const a = this.active;
    const tgt = this.currentTarget();
    if (tgt && !this.g.cutscene?.active) {
      this.ring.visible = true;
      this.ring.position.set(tgt.x, tgt.y + 1.4, tgt.z);
    } else {
      this.ring.visible = false;
    }
    if (!a) return;

    if (a.kind === 'tow') {
      if (a.car.exploded || a.car.engine <= 0) {
        this.g.hud.showBanner('JOB FAILED', 'The customer\'s car was wrecked.', 2.5);
        this.cancel();
        return;
      }
      if (this.g.car === a.car && a.step === 0) {
        a.step = 1;
        this.objective = 'Deliver the Fenwick Pippa to Valli Motors';
      }
      if (a.step === 1 && this.g.car === a.car && a.car.pos.distanceTo(a.target) < 5.5) {
        this.finish('CAR RECOVERED', 65);
      }
    } else if (a.kind === 'race') {
      a.t += dt;
      for (const r of a.rivals) {
        if (r.driver === 'ai') driveLoop(r, this.g.phys, dt, [], 1.38, true);
      }
      const cp = a.cps[a.cpIdx];
      if (cp && this.g.focus.distanceTo(cp) < 9.5) {
        a.cpIdx++;
        this.g.audio.blip();
        if (a.cpIdx >= a.cps.length) {
          this.finish('RACE WON', 200);
        } else {
          this.objective = `Corvo\'s Race: checkpoint ${a.cpIdx + 1}/${a.cps.length} · ${Math.round(a.t)}s`;
        }
      }
    } else if (a.kind === 'collect') {
      a.t -= dt;
      const secs = Math.max(0, Math.ceil(a.t));
      this.objective = `Collect envelope ${a.idx + 1}/4 (${Math.floor(secs / 60)}:${(secs % 60).toString().padStart(2, '0')})`;
      if (a.t <= 0) {
        this.g.hud.showBanner('JOB FAILED', 'Out of time for the collection.', 2.5);
        this.cancel();
      }
    } else if (a.kind === 'taxi') {
      a.t -= dt;
      const pt = a.step === 0 ? a.pickup : a.dropoff;
      if (this.g.focus.distanceTo(pt) < 8.5 && this.g.car) {
        if (a.step === 0) {
          a.step = 1;
          this.g.audio.blip();
          this.objective = 'Taxi Fare: drop passenger off across town (hurry for tip!)';
          this.g.hud.say('Passenger', 'Step on it, driver — I got a train to catch!');
        } else {
          const tip = Math.max(0, Math.round(a.t * 0.25));
          this.finish(`FARE DELIVERED (+$${tip} tip)`, 60 + tip);
        }
      }
      if (a.t <= 0) { this.g.hud.showBanner('FARE CANCELLED', 'Passenger got impatient.', 2.2); this.cancel(); }
    } else if (a.kind === 'fishing') {
      const pt = a.pts[a.idx];
      if (pt && this.g.water?.piloting && this.g.focus.distanceTo(pt) < 13) {
        a.caught++;
        a.idx++;
        this.g.audio.cash();
        this.g.hud.showToast(`Hauled in a catch (${a.caught}/3)!`, 2.2);
        if (a.idx >= a.pts.length) this.finish('CHARTER HAUL COMPLETE', 95);
        else this.objective = `Harbor Fishing: sail to buoy ${a.idx + 1}/3 in the bay`;
      }
    } else if (a.kind === 'gym') {
      if (a.foe.mode === 'down') {
        a.foe.dispose(this.g.scene);
        this.g.story = this.g.story.filter((s) => s !== a.foe);
        if (a.round < 3) {
          a.round++;
          a.foe = this.spawnRoundFoe(a.round);
          this.g.player.health = Math.min(this.g.player.maxHealth, this.g.player.health + 30);
          this.objective = `Boxing Round ${a.round}/3: Knock out ${a.foe.name}`;
          this.g.hud.showBanner(`ROUND ${a.round}`, `vs. ${a.foe.name}`, 2.0);
        } else {
          this.finish('CHAMPION PURSE WON', 100);
        }
      }
    }
  }
}
