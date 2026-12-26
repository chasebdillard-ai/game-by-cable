import * as THREE from 'three';
import type { Game } from './game';
import type { Vehicle } from './vehicle';
import { NPC } from './npc';
import { RAPIER, groups, G_STATIC } from './physics';
import { drivePursuit } from './traffic';

// Police and the wanted level.
// Crimes are seen by police (instant) or by civilian witnesses, who run for a call box and report you
// after a few seconds unless you stop them. Stars bring foot patrolmen (1+), squad cars (2+) and
// armed officers (3+). Break line of sight and get out of the search circle to lose them. If an
// officer reaches you while you're stopped (or beaten down), you're busted: cuffed, fined, weapons
// confiscated, released at the 12th Precinct.

export interface Cop { npc: NPC; car: Vehicle | null; shootCd: number }
interface Report { witness: NPC; t: number; stars: number; why: string; mark: THREE.Sprite }

export class Law {
  stars = 0;
  seenT = 0; searching = false;
  lastSeen = new THREE.Vector3();
  heatCd = 0;
  bustT = 0;
  cars: { v: Vehicle; stuck: { t: number; rev: number }; driver: THREE.Object3D; dropT: number }[] = [];
  cops: Cop[] = [];
  reports: Report[] = [];
  busting = false;
  private markTex: THREE.CanvasTexture;
  constructor(private g: Game) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d')!;
    x.fillStyle = '#f2c14e'; x.font = 'bold 56px Georgia'; x.textAlign = 'center'; x.fillText('!', 32, 54);
    this.markTex = new THREE.CanvasTexture(c);
  }

  get radius() { return 40 + this.stars * 18; }
  private los(a: THREE.Vector3, b: THREE.Vector3) {
    const d = b.clone().sub(a); const len = d.length(); if (len < 0.5) return true; d.normalize();
    const hit = this.g.phys.world.castRay(new RAPIER.Ray({ x: a.x, y: a.y, z: a.z }, d), len, true, undefined, groups(0xffff, G_STATIC));
    return !hit || hit.timeOfImpact > len - 0.6;
  }
  /** Is a police officer or squad car looking at this point? */
  policeSee(p: THREE.Vector3, range = 45) {
    const eye = p.clone().add(new THREE.Vector3(0, 1.4, 0));
    for (const c of this.cops) if (c.npc.mode !== 'down' && c.npc.pos.distanceTo(p) < range && this.los(c.npc.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), eye)) return true;
    for (const c of this.cars) if (c.v.pos.distanceTo(p) < range + 10 && this.los(c.v.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), eye)) return true;
    return false;
  }

  /** Report a crime at a place. instant = the victim or police certainly know (carjacking, shooting at cops). */
  crime(why: string, stars: number, at: THREE.Vector3, instant = false, exclude?: NPC) {
    const g = this.g;
    if (this.policeSee(at) || (instant && this.stars > 0)) { this.raise(stars, why); return; }
    // nearest civilian witness with a clear view
    let best: NPC | null = null, bd = 32;
    const eye = at.clone().add(new THREE.Vector3(0, 1.4, 0));
    for (const p of g.peds) {
      if (p === exclude || p.mode === 'down' || p.dead || p.child) continue;
      const d = p.pos.distanceTo(at); if (d >= bd) continue;
      if (!this.los(p.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), eye)) continue;
      best = p; bd = d;
    }
    if (instant && !best && exclude && !exclude.dead) best = exclude;
    if (!best) { if (!instant) g.hud.showToast(`${why} — nobody saw`, 1.6); return; }
    if (this.reports.some((r) => r.witness === best)) return;
    const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.markTex, depthTest: false, transparent: true }));
    mark.scale.setScalar(0.6); g.scene.add(mark);
    best.flee(at, 8);
    this.reports.push({ witness: best, t: instant ? 1.5 : 5, stars, why, mark });
    g.hud.showToast(`${why}: a witness is running for the call box!`, 2.2);
  }

  raise(n: number, why: string) {
    const g = this.g;
    if (this.heatCd > 0 && this.stars > 0) { this.seenT = 0; this.lastSeen.copy(g.focus); return; }
    const before = this.stars;
    this.stars = Math.min(5, Math.max(this.stars, 0) + n); this.seenT = 0; this.heatCd = 3; this.lastSeen.copy(g.focus);
    if (this.stars > before) g.hud.showToast(`${why}: police are looking for you`, 2.5);
  }

  clear(msg = 'Heat is off') {
    const g = this.g;
    if (this.stars === 0 && !this.cops.length) return;
    this.stars = 0; this.searching = false; if (msg) g.hud.showToast(msg, 2);
    for (const c of this.cars) { c.v.sirenOn = false; c.v.driver = 'ai'; c.v.traffic = { loop: g.city.trafficLoops[0], idx: 0 }; }
    this.cars = [];
    for (const c of this.cops) { const si = g.story.indexOf(c.npc); if (si >= 0) g.story.splice(si, 1); if (c.npc.mode === 'down') { c.npc.dispose(g.scene); continue; } c.npc.role = 'civilian'; c.npc.mode = 'flee'; c.npc.fleeFrom.copy(g.focus); c.npc.fleeT = 20; g.peds.push(c.npc); }
    this.cops = [];
    for (const r of this.reports) g.scene.remove(r.mark);
    this.reports = [];
  }

  private spawnCop(at: THREE.Vector3, car: Vehicle | null = null) {
    const g = this.g;
    const n = new NPC(g.scene, 'Cop', at, { hat: false, tint: { Black: 0x1b2240, Shirt: 0xc8ccd8, Belt: 0x101010, Details: 0x14182a }, shadow: g.tier >= 2 });
    n.role = 'cop'; n.name = 'Patrolman'; n.health = n.maxHealth = 80; n.mode = 'fight'; n.walkSpeed = 1.6;
    n.onAttack = (_n, dmg) => { const dealt = g.player.damage(dmg * 0.8, n.pos); g.audio.punch(dealt > 0); if (dealt) g.cam.addShake(0.2); };
    g.story.push(n);
    this.cops.push({ npc: n, car, shootCd: 2 + Math.random() * 2 });
    return n;
  }
  private spawnCar(target: THREE.Vector3) {
    const g = this.g;
    const cands: { p: THREE.Vector3; dir: THREE.Vector3 }[] = [];
    for (const loop of g.city.trafficLoops) for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length];
      for (let t = 0.2; t < 0.9; t += 0.2) { const p = a.clone().lerp(b, t); const d = p.distanceTo(target); if (d > 60 && d < 130 && !this.los(p.clone().setY(1.5), target.clone().setY(1.5))) cands.push({ p, dir: b.clone().sub(a).normalize() }); }
    }
    if (!cands.length) return;
    const c = cands[Math.floor(Math.random() * cands.length)];
    const v = g.spawnVehicle('patrol', c.p, Math.atan2(c.dir.x, c.dir.z), undefined, 1);
    v.police = true; v.driver = 'ai';
    const driver = g.seatOccupant(v, 'Cop', 1, 'driver', false);
    this.cars.push({ v, stuck: { t: 0, rev: 0 }, driver, dropT: 0 });
  }
  private spawnFootCop(target: THREE.Vector3) {
    // around a corner, out of sight, 35-60 m away on a sidewalk loop
    const g = this.g;
    const pts: THREE.Vector3[] = [];
    for (const loop of g.city.sidewalkLoops) for (let i = 0; i < 4; i++) { const a = loop[i], b = loop[(i + 1) % 4]; for (let t = 0; t <= 1; t += 0.25) { const p = a.clone().lerp(b, t); const d = p.distanceTo(target); if (d > 35 && d < 65) pts.push(p); } }
    if (!pts.length) return;
    this.spawnCop(pts[Math.floor(Math.random() * pts.length)]);
  }

  update(dt: number) {
    const g = this.g;
    this.heatCd = Math.max(0, this.heatCd - dt);
    // witness reports
    for (const r of [...this.reports]) {
      const w = r.witness;
      r.mark.position.copy(w.pos).add(new THREE.Vector3(0, 2.3, 0)); r.mark.visible = w.mode !== 'down';
      if (w.mode === 'down' || w.dead) { g.scene.remove(r.mark); this.reports.splice(this.reports.indexOf(r), 1); g.hud.showToast('The witness won\'t be calling anyone', 1.8); continue; }
      r.t -= dt;
      if (r.t <= 0) { g.scene.remove(r.mark); this.reports.splice(this.reports.indexOf(r), 1); this.raise(r.stars, `${r.why} (reported)`); }
    }
    const target = g.focus;
    const inCar = !!g.car;
    // despawn idle police cars far away
    for (const v of [...g.vehicles]) if (v.police && v.driver === 'ai' && !this.cars.find((p) => p.v === v) && v.pos.distanceTo(target) > 170) { v.dispose(g.scene); g.vehicles.splice(g.vehicles.indexOf(v), 1); }
    if (this.stars <= 0) return;
    // dispatch
    const wantCars = this.stars >= 2 || inCar ? Math.min(4, this.stars + (this.stars >= 3 ? 1 : 0)) : 0;
    const wantCops = Math.min(6, this.stars * 2);
    if (this.cars.length < wantCars && Math.random() < dt * 0.8) this.spawnCar(target);
    if (this.cops.length < wantCops && !inCar && Math.random() < dt * 0.5) this.spawnFootCop(target);
    // sight
    let seen = this.policeSee(target, 50);
    if (seen) { this.seenT = 0; this.lastSeen.copy(target); } else this.seenT += dt;
    this.searching = this.seenT > 2;
    const chase = this.searching ? this.lastSeen : target;
    // squad cars
    const tvel = inCar ? new THREE.Vector3().copy(g.car!.body.linvel() as any) : g.player.vel.clone();
    for (let ci = 0; ci < this.cars.length; ci++) {
      const c = this.cars[ci];
      const v = c.v;
      if (v.exploded || v.engine <= 0) { this.cars.splice(ci, 1); ci--; continue; }
      v.sirenOn = true; v.driver = 'ai';
      const d = v.pos.distanceTo(target);
      if (!inCar && d < 14 && Math.abs(v.speed) < 3) {
        c.dropT += dt; v.controls.throttle = 0; v.controls.brake = 1;
        if (c.dropT > 0.8 && !this.cops.some((k) => k.car === v)) { this.spawnCop(v.doorPos(1), v); if (this.stars >= 2) this.spawnCop(v.doorPos(-1), v); }
      } else drivePursuit(v, chase, this.searching ? new THREE.Vector3() : tvel, dt, c.stuck, ci);
      if (d > 230) { v.dispose(g.scene); g.vehicles.splice(g.vehicles.indexOf(v), 1); this.cars.splice(ci, 1); ci--; }
    }
    // foot cops
    for (const c of [...this.cops]) {
      const n = c.npc;
      if (n.mode === 'down') { if (n.downT > 25) { n.dispose(g.scene); g.story.splice(g.story.indexOf(n), 1); this.cops.splice(this.cops.indexOf(c), 1); } continue; }
      // Equip visible firearm at 3+ stars (shotgun at 4+)
      const wantGun = this.stars >= 4 ? 'shotgun' : this.stars >= 3 ? 'revolver' : 'none';
      if (n.armed !== wantGun) n.equip(wantGun);
      if (inCar) { n.mode = 'goto'; n.target = target.clone(); n.walkSpeed = 4; }
      else if (this.searching) { n.mode = 'goto'; n.target = this.lastSeen.clone(); n.walkSpeed = 3.2; }
      else n.mode = 'fight';
      // armed at 3+ stars
      c.shootCd -= dt;
      const d = n.pos.distanceTo(target);
      if (this.stars >= 3 && !this.searching && d > 5 && d < 28 && c.shootCd <= 0) {
        const w = wantGun === 'shotgun' ? 'shotgun' : 'revolver';
        c.shootCd = w === 'shotgun' ? 2.1 + Math.random() * 1.4 : 1.5 + Math.random() * 1.6;
        g.audio.gunshot(d, w);
        const muz = n.model.muzzleWorldPos(n.pos.clone().add(new THREE.Vector3(0, 1.35, 0)));
        const hitPt = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.25, (Math.random() - 0.5) * 0.5));
        g.muzzle(muz, hitPt);
        const covered = !inCar && g.player.isProtectedFrom(n.pos);
        if (covered && Math.random() < 0.88) {
          g.fire.emit(hitPt, new THREE.Vector3((Math.random() - 0.5) * 2.5, 1.4, (Math.random() - 0.5) * 2.5), 0.2, 0.08, -0.1, 0xffd27a, 0.9);
        } else if (Math.random() < (w === 'shotgun' ? 0.36 : 0.3) - d * 0.006) {
          if (inCar) g.car!.applyDamage(w === 'shotgun' ? 8 : 4); else g.player.damage(w === 'shotgun' ? 14 : 9);
          g.cam.addShake(w === 'shotgun' ? 0.38 : 0.25);
        }
      }
      if (d > 140) { n.dispose(g.scene); g.story.splice(g.story.indexOf(n), 1); this.cops.splice(this.cops.indexOf(c), 1); }
    }
    // losing them: out of sight long enough, or out of the search circle
    if (this.searching && (this.seenT > 10 + this.stars * 5 || (this.seenT > 4 && target.distanceTo(this.lastSeen) > this.radius))) this.clear('You lost them');
    // busted
    if (this.busting) return;
    let close = false;
    for (const c of this.cars) if (c.v.pos.distanceTo(target) < (inCar ? 5.5 : 4.5) && Math.abs(c.v.speed) < 2.5) close = true;
    for (const c of this.cops) if (c.npc.mode !== 'down' && c.npc.pos.distanceTo(target) < 1.6) close = close || !inCar || Math.abs(g.car!.speed) < 1;
    const slow = inCar ? Math.abs(g.car!.speed) < 1.2 : Math.hypot(g.player.vel.x, g.player.vel.z) < 1.5 || g.player.health < 30;
    if (close && slow && !g.player.dead) { this.bustT += dt; if (this.bustT > 2.2) this.bust(); } else this.bustT = Math.max(0, this.bustT - dt);
  }

  bust() {
    const g = this.g;
    this.busting = true; this.bustT = 0;
    const fine = Math.max(20, Math.floor(g.cash * 0.1));
    const lost = ['revolver', 'ammo', 'bat', 'knuckles'].filter((k) => g.inv[k]);
    if (g.car) g.exitCar(true);
    g.missions.fail('You were pinched by the police');
    g.state = 'dead'; // freezes control during the sequence
    g.player.model.play('Hit', 0.1);
    g.hud.showBanner('BUSTED', 'Hands behind your back, pal.', 2.6);
    setTimeout(() => {
      g.fadeSkip(6, `A night in the tank at the 12th Precinct. The desk sergeant took $${fine}${lost.length ? ' and your ' + lost.map((k) => (k === 'ammo' ? 'ammunition' : k)).join(', ') : ''}.`, () => {
        g.cash = Math.max(0, g.cash - fine);
        for (const k of lost) delete g.inv[k];
        g.weapon = 'fists';
        this.clear('');
        const pr = g.interiors.roomOf('precinct');
        const at = pr ? new THREE.Vector3(0, pr.spec.floorY, pr.spec.depth * 0.35).applyMatrix4(pr.group.matrixWorld) : g.city.pois.garage.pos.clone();
        g.player.teleport(at, pr ? pr.spec.rotY + Math.PI : 0);
        g.player.health = Math.max(g.player.health, 60);
        g.state = 'playing'; this.busting = false;
        g.stats.busted = (g.stats.busted || 0) + 1;
      });
    }, 2400);
  }
}
