// CPU logic. A Brain "presses buttons" through the same input interface as a human player.
// Behaviour is shaped by the wrestler's logic sliders (0-100) and the match CPU difficulty.
import { reaperAI } from '../engine/reapers-room.js';
import { chance, rnd, dist, clamp, pick } from '../engine/util.js';
import { MOVES } from '../data/moves.js';
import { asylumThink } from './asylum-ai.js';
import { punjabiThink } from './punjabi-ai.js';

export class Brain {
  constructor(w) { this.w = w; this.cool = rnd(0.2, 0.6); this.plan = null; this.planT = 0; this.lock = null; this.react = null; this.saveTarget = null; this.mashAcc = 0; }
  get m() { return this.w.m; }
  get D() { return this.m.diff; }
  L(k) { const v = (this.w.L[k] ?? 50) / 100; return k === 'highfly' ? Math.min(1, v * this.risk()) : v; }
  /** Phase 5 CPU styles: high-flyers take more risks, powerhouses grind (fewer strikes, more lock-ups and slams), heels cheat */
  risk() { const st = this.w.d.style; return st === 'High-Flyer' || st === 'Luchador' ? 1.35 : st === 'Powerhouse' || st === 'Giant' ? 0.6 : 1; }
  /** high-flyers and hardcore brawlers go to the floor (roll the opponent out, dive after him) */
  flyer() { const st = this.w.d.style; return st === 'High-Flyer' || st === 'Luchador' || st === 'Hardcore' || this.L('highfly') > 0.62; }
  grind() { const st = this.w.d.style; return st === 'Powerhouse' || st === 'Giant' || st === 'Brawler'; }
  out() { return { wx: 0, wy: 0, pressed: {}, held: {}, dirFlag: false }; }
  /** walk to a floor spot around the ring instead of into the apron: when the straight line passes the ring, follow the ringside
   *  floor the short way round (Tables tag stall: a CPU aimed at a lying table on the far side pushed into the apron for 20+ min) */
  walkFloor(o, x, y, stop = 0.7) { const w = this.w, R = this.m.ring; const d = dist(w.x, w.y, x, y); if (d <= stop) return d; const lim = R.apronW + 0.7;
    let blocked = false; for (let k = 1; k < 8; k++) { const t = k / 8; if (R.sd(w.x + (x - w.x) * t, w.y + (y - w.y) * t) < lim) { blocked = true; break; } }
    if (!blocked) return this.toward(o, x, y, stop);
    const c = R.center ? R.center() : { x: 0, y: 0 }; const a0 = Math.atan2(w.y - c.y, w.x - c.x), a1 = Math.atan2(y - c.y, x - c.x); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const s = da >= 0 ? 1 : -1; const rx = w.x - c.x, ry = w.y - c.y, L = Math.hypot(rx, ry) || 1; let tx = -ry / L * s, ty = rx / L * s; // tangent, the short way round
    const sd = R.sd(w.x, w.y), out = sd < R.apronW + 1.1 ? 0.6 : sd > R.apronW + 2.4 ? -0.3 : 0; tx += rx / L * out; ty += ry / L * out; const n = Math.hypot(tx, ty) || 1; o.wx = tx / n; o.wy = ty / n; return d; }
  toward(o, x, y, stop = 0.7) { const w = this.w, d = dist(w.x, w.y, x, y); if (d > stop) { o.wx = (x - w.x) / d; o.wy = (y - w.y) / d; } return d; }
  onLockup(L, key) { // decide when and what to press in the timing window
    const w = this.w; const good = chance(this.D.timing * (0.75 + w.S.tech / 200));
    const t = good ? rnd(0.11, 0.3) : chance(0.5) ? rnd(0.0, 0.09) : rnd(0.45, 0.7);
    const opp = key === 'a' ? L.b : L.a; const dr = opp.dmgRatio(); const mins = this.m.clock / 60;
    let b; const r = Math.random();
    if (w.special > 0 && chance(0.55 + this.L('finisher') * 0.4)) b = 3;
    else if (dr > 0.5 || mins > 14) b = r < 0.15 ? 1 : r < 0.5 ? 2 : 3;
    else if (dr > 0.25 || mins > 6) b = r < 0.3 ? 1 : r < 0.75 ? 2 : 3;
    else b = r < 0.62 ? 1 : r < 0.92 ? 2 : 3;
    let whip = chance(0.14 + this.L('highfly') * 0.08) && L.type === 'front';
    if (this.m.ry && L.type === 'front' && this.m.ring.sd(opp.x, opp.y) > -1.5 && this.m.ring.sd(w.x, w.y) < this.m.ring.sd(opp.x, opp.y) + 0.3 && chance(0.8 + this.m.urgency() * 0.2)) { b = 3; whip = false; } // battle royal: his back is to the ropes — press him over
    else if (this.m.ry && L.type === 'front' && this.m.ring.sd(opp.x, opp.y) < -1.0 && chance(0.12 + Math.min(0.45, dr * 0.9) + Math.max(0, mins - 5) * 0.03 + this.m.urgency() * 0.3)) { const e = this.m.ring.nearestEdge(opp.x, opp.y); this.lock = { L, t, b: 2, whip: false, dir: true, drive: { x: e.n.x, y: e.n.y } }; return; } // drive him back into the nearest ropes
    this.lock = { L, t, b, whip, dir: chance(0.5) };
  }
  onWhip(def) { this.react = { kind: 'whipper', t: rnd(0.1, 0.4), target: def, run: chance(0.25 + this.L('aggression') * 0.3) }; }
  onWhipped(att) { this.react = { kind: 'whipped', target: att }; }
  onDive(att) { if (this.w.state !== 'down' && chance(this.D.react * 0.45)) this.react = { kind: 'dodge', t: 0 }; }
  onPinned(P) { const w = this.w; const dr = w.dmgRatio(); let p = clamp((1 - Math.pow(dr, 2.6)) * this.D.kick + (w.spirit > 80 ? 0.1 : 0) - (P.att.special > 0 ? 0.1 : 0), 0.02, 0.995);
    if (this.m.urgency) p *= (1 - this.m.urgency() * 0.55) * clamp(1 - (this.m.clock / 60 - 25) / 15, 0, 1); if (this.m.clock - (this.m.fallsClock || 0) < 120 + (this.m.rules.warcage ? 150 : 0)) p = Math.max(p, 0.97); this.kick = chance(p) ? (dr > 0.3 && chance(0.3 + this.m.heat * 0.4) ? rnd(2.12, 2.36) /* the dramatic 2.9 */ : rnd(0.6, chance(0.4) ? 2.35 : 1.8)) : 99; }
  kickMash(P) { if (P.t >= this.kick) return 900; return 0; }
  onSub(S) { this.subPlan = 0; }
  subMash() { return this.D.mash * (0.7 + rnd(0.6)); }
  climbBoost() { return this.D.mash * 0.6; }
  grabMash() { return this.D.mash * 0.9; }
  // ladder mini-game: CPU waits for the needle to enter the zone, presses with a skill-based chance of a clean grip
  onGrab(G) { this.grabT = rnd(0.15, 0.45); }
  grabPress(G) { this.grabT = (this.grabT || 0) - 1 / 60; if (this.grabT > 0) return false; const z = G.zone; const inZ = G.pos >= z.a + 0.02 && G.pos <= z.a + z.w - 0.02; const acc = this.D.timing * (0.8 + this.w.S.tech / 250);
    if (inZ && chance(acc * 0.2)) { this.grabT = rnd(0.15, 0.35); return true; } if (!inZ && chance((1 - acc) * 0.02)) { this.grabT = rnd(0.3, 0.6); return true; } return false; }
  // battle royal skin-the-cat mini-game: same idea as the ladder grab — wait for the needle in the zone, press with a skill-based chance
  onHang(H) { this.hangT = rnd(0.2, 0.5); }
  hangPress(H) { this.hangT = (this.hangT || 0) - 1 / 60; if (this.hangT > 0) return false; const z = H.zone; const inZ = H.pos >= z.a + 0.015 && H.pos <= z.a + z.w - 0.015; const acc = this.D.timing * (0.8 + this.w.S.tech / 250) * (1 - this.m.urgency() * 0.35);
    if (inZ && chance(acc * 0.16)) { this.hangT = rnd(0.2, 0.4); return true; } if (!inZ && chance((1 - acc) * 0.012)) { this.hangT = rnd(0.3, 0.6); return true; } return false; }
  /** Battle Royal plan: stay in the ring, knock hanging men off, drive opponents to the ropes and get them over; the others gang
   *  up on the biggest man now and then (m.ry.gang). Returns null when the default brawling logic should handle a standing opponent in the middle. */
  royalPlan(o) { const w = this.w, m = this.m, R = m.ring, Y = m.ry; const opps = m.oppsOf(w);
    if (w.area !== 'ring') return this.goInside(o);
    // 1) someone hanging on the apron / standing out there after going over: knock him off
    let hang = null, hd = 6; for (const x of opps) { if (!(x.state === 'hang' || (x.state === 'apron' && x.overTop))) continue; const d = dist(w.x, w.y, x.x, x.y); if (d < hd) { hd = d; hang = x; } }
    if (hang) { const e = R.nearestEdge(hang.x, hang.y); const sd = R.sd(hang.x, hang.y); const tx = hang.x - e.n.x * (sd + 0.45), ty = hang.y - e.n.y * (sd + 0.45); const d = this.toward(o, tx, ty, 0.12);
      if (d < 0.35 || hd < 1.2) { o.wx = (hang.x - w.x) / (hd || 1); o.wy = (hang.y - w.y) / (hd || 1); if (chance(0.6)) o.pressed[pick(['strong', 'med', 'weak'])] = true; } return o; }
    // 2) pick a target: the gang target when I'm in on it, else whoever is weakest / closest to the ropes (sticky for a few seconds)
    const inRing = opps.filter(x => x.area === 'ring' && !['tossed', 'skin'].includes(x.state)); if (!inRing.length) { this.idleMove(o); return o; }
    let tg = Y.gang && Y.gang.members.includes(w) && inRing.includes(Y.gang.target) ? Y.gang.target : null;
    if (!tg) { if (this.ryT && inRing.includes(this.ryT) && m.time < (this.ryUntil || 0) && !(Y.gang && Y.gang.members.includes(w) && this.ryT !== Y.gang.target) && !(Y.gang && Y.gang.members.includes(this.ryT) && Y.gang.members.includes(w))) tg = this.ryT;
      else { let bs = 1e9; for (const x of inRing) { if (Y.gang && Y.gang.members.includes(w) && Y.gang.members.includes(x)) continue; const sc = dist(w.x, w.y, x.x, x.y) * 0.7 + R.sd(x.x, x.y) * -1.1 - x.dmgRatio() * 3 - (100 - x.stam) / 60 + ((x.d.weightKg || 100) - (w.d.weightKg || 100)) / 60 + rnd(1.5); if (sc < bs) { bs = sc; tg = x; } }
        this.ryT = tg; this.ryUntil = m.time + rnd(3, 6); } }
    if (!tg) return null; const d = dist(w.x, w.y, tg.x, tg.y), e = R.nearestEdge(tg.x, tg.y), sd = R.sd(tg.x, tg.y), mySd = R.sd(w.x, w.y);
    const weak = tg.dmgRatio() > 0.3 || tg.stam < 45 || m.urgency() > 0.3 || m.clock > 8 * 60 || (Y.gang && Y.gang.target === tg);
    // 3) downed man: dump him over if he's by the ropes, otherwise put the boots to him / wait for him to get up
    if (tg.state === 'down' || tg.state === 'getup') { if (tg.state === 'getup') { this.toward(o, tg.x, tg.y, 1.1); return o; }
      if (sd > -1.7) { if (d < 1.45) { o.pressed.use = true; return o; } this.toward(o, tg.x, tg.y, 1.0); return o; }
      if (d < 1.5) { o.pressed[chance(0.6) ? 'weak' : 'med'] = true; return o; } this.toward(o, tg.x, tg.y, 1.2); return o; }
    // 4) on the ropes (or I'm wearing him down to get there): work from the inside so he has nowhere to go but over
    if (sd > -1.35 && weak) { const ix = tg.x - e.n.x * 0.85, iy = tg.y - e.n.y * 0.85; const inside = mySd < sd - 0.25 && ((w.x - tg.x) * e.n.x + (w.y - tg.y) * e.n.y) < -0.3;
      if (!inside) { this.toward(o, ix, iy, 0.1); return o; }
      o.wx = (tg.x - w.x) / (d || 1); o.wy = (tg.y - w.y) / (d || 1); // walk into him → lock-up (b = 3 near the ropes: the press over)
      if (d < 1.3 && ['stand', 'stun', 'atk', 'taunt', 'cornered'].includes(tg.state) && chance(0.4)) { o.pressed[chance(0.55) ? 'strong' : 'med'] = true; } return o; }
    if (weak && d < 4 && sd < -1.35 && chance(0.5)) { // herd him toward the nearest ropes: get between him and the middle, then hit him outward
      const ix = tg.x - e.n.x * 0.9, iy = tg.y - e.n.y * 0.9; const dd = this.toward(o, ix, iy, 0.15); if (dd < 0.4 && d < 1.35) { o.wx = (tg.x - w.x) / (d || 1); o.wy = (tg.y - w.y) / (d || 1); o.pressed[pick(['weak', 'med', 'strong'])] = true; } return o; }
    if (d > 3.2 && sd > -1.3 && weak && chance(0.3)) { o.pressed.run = true; o.wx = (tg.x - w.x) / d; o.wy = (tg.y - w.y) / d; return o; } // charge at a man on the ropes (running clothesline)
    if (d > 1.6) { this.toward(o, tg.x, tg.y, 0.2); return o; }
    return null; }
  brawlPunch() { return chance(this.D.mash * 0.022 * (0.7 + this.w.L.aggression / 150)) ? 1 : 0; }
  think(dt) {
    const w = this.w, m = this.m, o = this.out(); this.cool -= dt;
    // lock-up timing
    if (w.state === 'lockup' && this.lock) { const L = this.lock; if (L.L.t >= L.t && !L.done) { L.done = true; if (L.whip) { o.pressed.run = true; o.dirFlag = false; } else { o.pressed[['', 'weak', 'med', 'strong'][L.b]] = true; o.dirFlag = L.dir; if (L.drive) { o.wx = L.drive.x; o.wy = L.drive.y; o.dirFlag = true; } } } return o; }
    if (w.state !== 'lockup') this.lock = null;
    if (w.state === 'down') { if (chance(this.D.mash * dt * 0.7)) o.pressed.weak = true; return o; }
    if (w.state === 'subD' || w.state === 'subA' || w.state === 'pin' || w.state === 'pinned') {
      if (w.state === 'subD' && m.subs && m.rules.ropeBreaks && m.ropeBreakLeft(w)) { const e = m.ring.nearestEdge(w.x, w.y); o.wx = e.n.x; o.wy = e.n.y; } return o; }
    if (m.asy) { const r = asylumThink(this, o, dt); if (r) return r; } // Steel Asylum: climb, chase, pull climbers down (ai/asylum-ai.js)
    if (m.pj) { const r = punjabiThink(this, o, dt); if (r) return r; } // Punjabi Prison: doors, climbing, pulling climbers down (ai/punjabi-ai.js)
    if (['climbCage', 'climbLadder', 'grab', 'ladderBrawl', 'doorExit', 'waiting'].includes(w.state)) return o;
    if (w.state === 'cageTop') { const tg = m.nearestOpp(w); if (tg && tg.state === 'down' && dist(w.x, w.y, tg.x, tg.y) < 5 && w.t > 0.8 && chance(0.04)) o.pressed.strong = true; else if (w.t > 3) o.pressed.use = true; return o; }
    if (w.state === 'apron' && !(m.tagMode && !w.legal) && !m.ry) { const fo = m.oppsOf(w).find(x => x.area === 'floor' && dist(w.x, w.y, x.x, x.y) < 4.5 && !x.busy()); if (fo && chance(this.L('highfly') * dt * 1.6)) { o.pressed.strong = true; return o; } // dive off the apron
      const ri = m.oppsOf(w).find(x => x.area === 'ring' && dist(w.x, w.y, x.x, x.y) < 5 && x.isStanding()); if (ri && this.L('highfly') > 0.6 && chance(this.L('highfly') * dt * 0.5)) { o.pressed.strong = true; return o; } } // slingshot in
    if (w.state === 'apron') { if (!w.legal && m.tagMode) return o; const e = m.ring.nearestEdge(w.x, w.y); if (this.wantFloor()) { o.wx = e.n.x; o.wy = e.n.y; return o; } if (chance(dt * 2)) o.pressed.use = true; return o; }
    // reactions to runners
    const R = this.react;
    if (R && R.kind === 'whipper') { R.t -= dt; const tg = R.target; if (tg.state !== 'whipped') this.react = null; else { const d = dist(w.x, w.y, tg.x, tg.y);
      if (R.run && w.state === 'stand' && R.t < 0 && d > 3) { o.pressed.run = true; o.wx = (tg.x - w.x) / d; o.wy = (tg.y - w.y) / d; R.run = false; return o; }
      if (d < 1.55 + rnd(0.3)) { if (chance(this.D.react * 0.9 + 0.1)) o.pressed[pick(w.state === 'run' ? ['weak', 'med', 'strong'] : ['strong', 'med'])] = true; this.react = null; } return o; } }
    if (R && R.kind === 'whipped') { if (w.state !== 'whipped') { this.react = null; } else { const tg = R.target, d = dist(w.x, w.y, tg.x, tg.y); if (d < 1.4 && chance(this.D.react * 0.35)) { o.pressed[pick(['weak', 'med', 'strong'])] = true; this.react = null; } return o; } }
    if (R && R.kind === 'dodge') { this.react = null; if (w.state === 'stand') { const a = Math.random() * 6.28; o.wx = Math.cos(a); o.wy = Math.sin(a); this.dodgeT = 0.4; } }
    if (this.dodgeT > 0) { this.dodgeT -= dt; o.wx = Math.cos(w.dir); o.wy = Math.sin(w.dir); return o; }
    // counter an incoming runner
    for (const op of m.oppsOf(w)) if ((op.state === 'run') && w.state === 'stand') { const d = dist(w.x, w.y, op.x, op.y); const f = op.fv(); const toMe = ((w.x - op.x) * f.x + (w.y - op.y) * f.y) / (d || 1); if (d < 1.7 && toMe > 0.6 && chance(this.D.react * dt * 8)) { o.pressed[pick(['strong', 'med'])] = true; return o; } }
    if (!['stand', 'run', 'top', 'onLadder'].includes(w.state)) return o;
    // stop an escape / break up a pin in multi-person & WarCage
    if (w.state === 'stand') { const esc = m.oppsOf(w).find(x => x.state === 'doorExit' || (x.state === 'climbCage' && m.rules.cage)); if (esc) { const d = this.toward(o, esc.x, esc.y, 0.5); if (d < 1.3) o.pressed.use = true; return o; }
      if (m.tornado && (m.pins || m.subs)) { const P = m.pins || m.subs; P.bk = P.bk || {}; if (P.bk[w.id] === undefined) P.bk[w.id] = chance(1 - m.urgency() * 0.8) && w.stam > 3; if (P.bk[w.id] && (P.att.team !== w.team && P.def.team !== w.team || (P.def.team === w.team && P.def !== w))) { if (P.att.team !== w.team) { const d = this.toward(o, P.att.x, P.att.y, 0.5); if (d < 1.2) o.pressed.weak = true; return o; } } } }
    if (w.state === 'run' && (this.climbQ !== undefined || this.springPlan)) { const R0 = m.ring; // Phase 5 aerial plans: up the corner / onto the ropes
      if (this.climbQ !== undefined) { const v = R0.verts[this.climbQ]; if (!v || dist(w.x, w.y, v.x, v.y) < 2.2) { o.pressed.use = true; this.climbQ = undefined; } else { o.wx = (v.x - w.x); o.wy = (v.y - w.y); const L = Math.hypot(o.wx, o.wy) || 1; o.wx /= L; o.wy /= L; } return o; }
      if (R0.sd(w.x, w.y) > -2.2) { o.pressed.use = true; this.springPlan = false; } return o; }
    if (w.state !== 'run') { if (w.state !== 'stand' || (this.planT0 && m.time - this.planT0 > 3)) { this.climbQ = undefined; this.springPlan = false; } }
    if (w.state === 'run' && this.plannedDive) { const tg = m.nearestOpp(w); if (!tg || tg.area !== 'floor' || m.time - (this.planT0 || 0) > 3) { this.plannedDive = false; } else { if (m.ring.sd(w.x, w.y) > -1.2) { o.pressed.strong = true; } return o; } }
    if (w.state !== 'run' && w.state !== 'stand') this.plannedDive = false;
    if (w.state === 'run') { const tg = m.nearestOpp(w); if (tg) { const d = dist(w.x, w.y, tg.x, tg.y); if (d < 1.4 && tg.state !== 'down') { o.pressed[pick(['weak', 'med', 'strong'])] = true; } else if (tg.state === 'down' || d > 7) o.pressed.pin = true; } return o; }
    // save partner (illegal man run-in)
    if (this.saveTarget) { const t = this.saveTarget; if (!m.pins || m.pins.att !== t) { this.saveTarget = null; this.returnHome = true; } else { const d = this.toward(o, t.x, t.y, 0.6); if (d < 0.9) { m.breakPin(false); m.pop(w, 'SAVE!', '#7cf'); m.hurt(t, w, 'body', 4); m.sfx('hit'); this.saveTarget = null; this.returnHome = true; } return o; } }
    if (this.returnHome && m.tagMode && !w.legal) { const spot = w.saveFrom || w.apronSpot; if (spot) { const ip = m.ring.clampTo(spot.x, spot.y, -0.4); const d = this.toward(o, ip.x, ip.y, 0.3); if (d < 0.5) { m.startTrans(w, spot, 0.5, 'apron', 'apron'); w.apronSpot = spot; this.returnHome = false; m.saving = false; } } return o; }
    if (w.state === 'top' && w.quick) { const tg = m.nearestOpp(w); if (tg && w.t > 0.08) { o.pressed.strong = true; w.quick = false; } else if (!tg || w.t > 1) w.quick = false; return o; }
    if (w.state === 'top') { const tg = m.nearestOpp(w); if (tg && (tg.state === 'down' || dist(w.x, w.y, tg.x, tg.y) < 5) && this.cool < 0) { o.pressed.strong = true; this.cool = 1; } else if (!tg || w.t > 3.5) o.pressed.use = true; return o; }
    if (w.state === 'onLadder') { if (w.lad && m.ladderUnderItem(w.lad)) return o; if (chance(dt * 1.5)) o.pressed.strong = true; return o; }
    if (this.cool > 0) { return this.idleMove(o); }
    this.cool = rnd(0.18, 0.45) / (0.5 + this.D.react);
    const r = this.decide(o); const pr = r.pressed; this.lastMove = (pr.weak || pr.med || pr.strong || pr.use || pr.pin || pr.taunt) ? null : (r.wx || r.wy ? { wx: r.wx, wy: r.wy } : null); return r;
  }
  idleMove(o) { const w = this.w, m = this.m; if (!this.goal && this.lastMove && w.state === 'stand') { o.wx = this.lastMove.wx; o.wy = this.lastMove.wy; const op = m.nearestOpp(w); if (op && dist(w.x, w.y, op.x, op.y) < 0.75 && op.state !== 'stand') { o.wx = 0; o.wy = 0; } } if (this.goal) { const g = this.goal; const d = this.toward(o, g.x, g.y, 0.25); if (d < 0.3 || (g.until && m.time > g.until)) this.goal = null; } return o; }
  /** WarCage: spread the fight over BOTH rings — pair off (one opponent per wrestler), prefer the emptier ring, run to help a
   *  partner who is down or pinned in the other ring. Walking into the ropes between the rings climbs across (Match.crossOver). */
  warTarget() { const w = this.w, m = this.m, R = m.ring; const opps = m.oppsOf(w); if (!opps.length) return null;
    if (this.tgt && opps.includes(this.tgt) && m.time < (this.tgtUntil || 0)) return this.tgt;
    const act = m.all.filter(x => !x.out && x.state !== 'waiting' && !x.hidden); const inRing = rg => act.filter(x => R.ringAt(x.x, x.y) === rg).length;
    const mates = m.teams[w.team].filter(x => x !== w && x.brain); let best = null, bs = 1e9;
    for (const o of opps) { const rg = R.ringAt(o.x, o.y); let sc = dist(w.x, w.y, o.x, o.y) * 0.5;
      sc += mates.filter(x => x.brain.tgt === o).length * 7;                        // pair off: one opponent each
      sc -= (act.length / 2 - inRing(rg)) * 2.2;                                        // the emptier ring needs bodies
      if (mates.some(x => ['down', 'pinned', 'subD'].includes(x.state) && R.ringAt(x.x, x.y) === rg && dist(x.x, x.y, o.x, o.y) < 2.5)) sc -= 6; // help a partner in trouble
      if (sc < bs) { bs = sc; best = o; } }
    this.tgt = best; this.tgtUntil = m.time + rnd(4, 8); return best; }
  decide(o) {
    const w = this.w, m = this.m, R = m.ring; const opp = m.rules.warcage && R.multi ? this.warTarget() : m.nearestOpp(w); if (!opp) return o;
    // WarCage: if my ring is the crowded one, take the fight across the middle ropes into the other ring (my opponent follows)
    if (m.rules.warcage && R.multi) { if (this.goal && this.goal.war) { if (R.ringAt(w.x, w.y) === this.goal.rg) this.goal = null; else return this.idleMove(o); }
      if (w.state === 'stand' && opp.state !== 'down' && !w.held && chance(0.3)) { const act = m.all.filter(x => !x.out && x.state !== 'waiting' && !x.hidden); const my = R.ringAt(w.x, w.y); const here = act.filter(x => R.ringAt(x.x, x.y) === my).length;
        if (here > act.length / 2 + 0.5) { const other = R.rings[1 - R.rings.indexOf(my)]; this.goal = { x: other.cx + rnd(-1.5, 1.5), y: other.cy + rnd(-1.5, 1.5), until: m.time + 6, war: true, rg: other }; this.tgtUntil = m.time + 8; return this.idleMove(o); } } }
    // Phase 5: commit to an aerial plan once chosen (walk to the spot, then climb / run up the corner) instead of re-rolling every think
    if (this.goal && this.goal.plan) { const g = this.goal; const ok = m.time < g.until && w.area === 'ring' && (g.plan === 'out' ? opp.area === 'floor' : opp.state === 'down' || opp.state === 'getup' && g.plan === 'climb');
      if (!ok) this.goal = null; else { const gd = dist(w.x, w.y, g.x, g.y); if (gd < 0.6) { this.goal = null; if (g.plan === 'climb') { o.pressed.use = true; return o; } const v = R.verts[g.ci]; o.pressed.run = true; o.wx = v.x - w.x; o.wy = v.y - w.y; const L = Math.hypot(o.wx, o.wy) || 1; o.wx /= L; o.wy /= L; this.climbQ = g.ci; this.planT0 = m.time; return o; }
        this.toward(o, g.x, g.y, 0.2); return o; } }
    const d = dist(w.x, w.y, opp.x, opp.y); const myArea = w.area, oArea = opp.area; const dr = opp.dmgRatio();
    // tacks in me?
    if ((w.tacks.skin > 6 || w.tacks.soles > 4) && d > 3 && chance(0.35)) { o.pressed.taunt = true; return o; }
    // late / stalled match that needs a pin or submission in the ring: get back inside (roll a downed opponent in first)
    const UU = m.urgency(); if (UU > 0.5 && m.rules.pins && m.falls && !m.rules.fca && !m.rules.ladder && myArea !== 'ring' && !(opp.state === 'down' && oArea !== 'ring' && d < 4)) return this.goInside(o);
    // ladder match plan
    if (m.rules.ladder) { const r = this.ladderPlan(o, opp, d); if (r) return r; }
    if (m.rules.tables) { const r = this.tablesPlan(o, opp, d); if (r) return r; }
    if (m.ry) { const r = this.royalPlan(o); if (r) return r; if (oArea !== 'ring') { this.idleMove(o); return o; } }
    if (m.rr) { const rr = reaperAI(this, o, opp); if (rr) return rr; } // Reaper's Room: out the door in the round wall (escape: Door only)
    // cage escape: the door (close, slower to get through) or over the top (always possible, can be knocked off)
    const esc = m.rules.escape; if (m.rules.cage && esc !== 'off' && opp.state === 'down' && opp.downT > 1.6 && myArea === 'ring' && w.stam > 25 && (opp.dmgRatio() > 0.35 || m.clock > 480 || m.urgency() > 0.3) && (this.escaping || chance(0.45 + m.urgency() * 0.5))) { this.escaping = true; const dr = m.door; const useDoor = (esc === 'door' || esc === 'both') && (esc === 'door' || dist(w.x, w.y, dr.x, dr.y) < 6 || this.viaDoor);
      if (useDoor) { this.viaDoor = true; const d = this.toward(o, dr.x - dr.e.n.x * 0.6, dr.y - dr.e.n.y * 0.6, 0.25); if (d < 0.7) { o.pressed.use = true; if (dr.exit) { o.wx = dr.e.n.x; o.wy = dr.e.n.y; } /* blue cage corner door: face the door, not the buckle */ this.escaping = false; this.viaDoor = false; } return o; }
      const e = R.nearestEdge(w.x, w.y); const sd = R.sd(w.x, w.y); if (sd > -0.8) { o.pressed.use = true; this.escaping = false; return o; } o.wx = e.n.x; o.wy = e.n.y; return o; }
    if (opp.state !== 'down') this.escaping = false;
    // lay a downed opponent on a set-up table, then put them through it
    if (!w.held && opp.state === 'down' && !opp.onTable) { const T = m.objects.find(t => t.type === 'table' && t.state === 'setup' && dist(t.x, t.y, opp.x, opp.y) < (m.tableReach ? m.tableReach() : 2.4) && Math.abs(t.z - opp.base) < (m.urgency() > 0.5 ? 20 : 6) && !m.all.some(x => x.onTable === t)); if (T && d < 1.7) { o.pressed.use = true; return o; } if (T && m.rules.tables && opp.area === w.area) { this.toward(o, opp.x, opp.y, 1.2); return o; } }
    if (opp.onTable && opp.state === 'down') { if (d < 1.5) { if (myArea !== 'floor' && opp.area === 'floor' && R.sd(w.x, w.y) < R.apronW + 0.2) { o.pressed.run = true; o.wx = (opp.x - w.x) / d; o.wy = (opp.y - w.y) / d; return o; } o.pressed[chance(0.6) ? 'strong' : 'med'] = true; return o; } this.toward(o, opp.x, opp.y, 1.0); return o; }
    // tag out when tired
    if (m.tagMode && w.legal && myArea === 'ring') { const ci = w.team === 0 ? R.cornerA : R.cornerB, v = R.verts[ci]; const tired = (w.stam < 35 || w.dmgRatio() > 0.55 || chance(this.L('tag') * 0.02)) && chance(1 - m.urgency() * 0.9); // late in a match the legal man stays in and goes for the win
      if (tired && opp.state !== 'pinned' && (opp.isDown() || d > 3)) { const mates = m.teams[w.team].filter(x => !x.legal && x.state === 'apron'); if (mates.length) { const dd = dist(w.x, w.y, v.x, v.y); if (dd < 1.8) { o.pressed.use = true; return o; } const ip = R.cornerInside(ci, 1.0); this.goal = { x: ip.x, y: ip.y, until: m.time + 2 }; this.toward(o, ip.x, ip.y, 0.2); return o; } } }
    // held weapon
    if (w.held) { const U = m.urgency(); const okPin = m.rules.pins && m.falls && (oArea === 'ring' || m.rules.fca) && (!m.tagMode || (w.legal && opp.legal));
      if (U > 0.4 && okPin && opp.state === 'down') { if (d < 1.6) { m.dropHeld(w); o.pressed.pin = true; return o; } this.toward(o, opp.x, opp.y, 1.0); return o; }
      if (U > 0.4 && m.rules.pins && m.falls && !m.rules.fca && oArea === 'floor' && opp.state === 'down') { if (d < 1.4) { m.dropHeld(w); m.rollIn(w, opp); return o; } this.toward(o, opp.x, opp.y, 1.0); return o; }
      return this.weaponPlan(o, opp, d); }
    // countout awareness
    if (m.rules.countout && myArea !== 'ring' && m.countout > 11 - this.L('outside') * 4) return this.goInside(o);
    if (this.divePlan && m.time < this.divePlan.until && myArea === 'ring' && oArea === 'floor' && !w.held && !m.ry && !m.rules.cage && R.sd(opp.x, opp.y) < R.apronW + 3.2) { const e = R.nearestEdge(opp.x, opp.y); const so = R.sd(opp.x, opp.y); // Phase 5: dive plan — run the ropes at him (tope / Air Sabu)
          const c = R.nearestCorner(opp.x, opp.y); if (!this.divePlan.kind) this.divePlan.kind = c.d < 4.2 && this.risk() > 1 && chance(0.3) && !m.objects.some(x => x.state === 'setup' && dist(x.x, x.y, c.v.x, c.v.y) < 1.2) ? 'corner' : 'tope';
          if (this.divePlan.kind === 'corner') { const st = R.cornerInside(c.i, 3.6); this.divePlan = null; this.goal = { x: st.x, y: st.y, until: m.time + 3, plan: 'out', ci: c.i }; this.toward(o, st.x, st.y, 0.2); return o; }
          const sx = opp.x - e.n.x * (so + 2.6), sy = opp.y - e.n.y * (so + 2.6); const dd = dist(w.x, w.y, sx, sy); if (dd < 1.2) { o.pressed.run = true; o.wx = e.n.x; o.wy = e.n.y; this.plannedDive = true; this.planT0 = m.time; this.divePlan = null; return o; } this.toward(o, sx, sy, 0.2); return o; }
    // opponent down
    if (opp.state === 'down' || opp.state === 'getup') {
      if (opp.state === 'getup') { this.toward(o, opp.x, opp.y, 1.2); return o; }
      const canPin = m.rules.pins && m.falls && (oArea === 'ring' || m.rules.fca) && (!m.tagMode || (w.legal && opp.legal));
      const U = m.urgency ? m.urgency() : 0; if (canPin && (dr > 0.42 - U * 0.3 || (opp.lastBig && chance(0.3 + U * 0.5))) && chance(0.35 + this.L('pinEager') * 0.5 + U * 0.6)) { if (d < 1.6) { o.pressed.pin = true; return o; } this.toward(o, opp.x, opp.y, 1.0); return o; }
      // a match that needs a pin in the ring: roll the opponent back inside instead of brawling on the floor forever
      if (U > 0.35 && m.rules.pins && m.falls && !m.rules.fca && oArea === 'floor' && opp.state === 'down' && !w.held) { if (d < 1.4 && m.rollIn(w, opp)) return o; this.toward(o, opp.x, opp.y, 0.9); return o; }
      // Phase 5: high-flyers / hardcore roll a downed opponent near the ropes out to the floor, then dive after him (once in a while)
      if (myArea === 'ring' && oArea === 'ring' && opp.downT > 1.0 && this.flyer() && !m.ry && !m.rules.cage && !m.rules.warcage && !m.rules.ladder && !m.rules.tables && !R.multi && !(m.rope && m.rope.none) && U < 0.35 && m.clock > 45 && m.time - (this.outT || -99) > 40 && R.sd(opp.x, opp.y) > -2.0 && (this.rollGo || chance(0.45 + this.L('highfly') * 0.35))) {
        this.rollGo = true; if (d < 1.4) { this.rollGo = false; if (m.rollOut(w, opp)) { this.outT = m.time; this.divePlan = { until: m.time + 7 }; } return o; } this.toward(o, opp.x, opp.y, 1.0); return o; }
      this.rollGo = false;
      // climb for a dive
      if (myArea === 'ring' && oArea === 'ring' && opp.downT > 2.2 && this.L('highfly') > 0.6 && !m.rules.cage && !m.rules.warcage && !m.ry && chance(this.L('highfly') * 0.12)) { const c = R.nearestCorner(opp.x, opp.y); const st = R.cornerInside(c.i, 3.4); if (!m.objects.some(x => x.state === 'setup' && dist(x.x, x.y, c.v.x, c.v.y) < 1.2)) { this.goal = { x: st.x, y: st.y, until: m.time + 2.2, plan: 'run', ci: c.i }; this.toward(o, st.x, st.y, 0.2); return o; } }
      if (myArea === 'ring' && oArea === 'ring' && opp.downT > 1.6 && chance(this.L('highfly') * 0.35)) { const c = R.nearestCorner(w.x, w.y); if (c.d < 1.4) { o.pressed.use = true; return o; } if (c.d < 4.5) { const ci = R.cornerInside(c.i, 1.0); this.goal = { x: ci.x, y: ci.y, until: m.time + 2.2, plan: 'climb' }; return this.idleMove(o); } }
      // fetch weapon from under the ring
      if ((m.rules.weapons) && (!m.rules.dq || chance(this.L('weapons') * 0.15)) && chance(this.L('weapons') * 0.25) && opp.downT > 1.5) { const r = this.goUnderRing(o); if (r) return r; }
      if (d < 1.5) { const sub = m.rules.subs && m.falls && chance(this.L('submission') * 0.55 + (m.rules.type === 'submission' ? 0.45 + Math.min(0.3, opp.dmgRatio()) : 0)); o.pressed[sub ? 'strong' : chance(0.5 + this.L('strikes') * 0.3) ? 'weak' : 'med'] = true; return o; }
      if (oArea !== myArea && !(oArea !== 'floor' && myArea !== 'floor')) return this.followTo(o, opp);
      this.toward(o, opp.x, opp.y, 1.0); return o;
    }
    // opponent in corner / on top
    if (opp.state === 'cornered' && d < 1.5) { o.pressed[chance(0.5) ? 'strong' : 'weak'] = true; return o; }
    if (opp.state === 'cornered' && d > 3 && chance(0.5)) { o.pressed.run = true; o.wx = (opp.x - w.x) / d; o.wy = (opp.y - w.y) / d; return o; }
    if (['top', 'climbCage', 'climbLadder', 'onLadder', 'grab'].includes(opp.state)) { if (d < 1.45) { o.pressed[opp.state === 'top' && chance(0.6) ? 'strong' : 'weak'] = true; return o; } this.toward(o, opp.x, opp.y, 0.9); return o; }
    // opponent outside / I'm outside
    if (oArea !== myArea && !(oArea !== 'floor' && myArea !== 'floor')) {
      if (myArea === 'ring' && oArea === 'floor') {
        if (this.L('highfly') > 0.5 && !m.ry && !m.rules.cage && chance(this.L('highfly') * 0.16 * (0.6 + w.S.speed / 120))) { const c = R.nearestCorner(opp.x, opp.y); if (c.d < 5.2 && !m.objects.some(x => x.state === 'setup' && dist(x.x, x.y, c.v.x, c.v.y) < 1.2)) { const st = R.cornerInside(c.i, 3.6); const dd = dist(w.x, w.y, st.x, st.y); // Sabu: run up the corner and fly to the floor
            this.goal = { x: st.x, y: st.y, until: m.time + 3, plan: 'out', ci: c.i }; this.toward(o, st.x, st.y, 0.2); return o; } }
        if (chance(this.L('highfly') * 0.25) && R.sd(opp.x, opp.y) < R.apronW + 3.5) { const e = R.nearestEdge(opp.x, opp.y); const sx = -e.n.x * 3.2 + opp.x - e.n.x * (R.sd(opp.x, opp.y)), sy = -e.n.y * 3.2 + opp.y - e.n.y * R.sd(opp.x, opp.y); const dd = dist(w.x, w.y, sx, sy); if (dd < 1.2) { o.pressed.run = true; o.wx = e.n.x; o.wy = e.n.y; this.plannedDive = true; return o; } this.goal = { x: sx, y: sy, until: m.time + 2 }; return this.idleMove(o); }
        if (!m.rules.countout || chance(0.3 + this.L('outside') * 0.6) || m.rules.fca) return this.followTo(o, opp);
        if (chance(0.3)) { o.pressed.taunt = true; } return o; }
      return this.followTo(o, opp);
    }
    // standing opponent
    if (myArea === 'floor' && (m.rules.weapons) && !w.held && (!m.rules.dq) && chance(this.L('weapons') * 0.08)) { const r = this.goUnderRing(o); if (r) return r; }
    if (w.spirit < 60 && d > 3 && chance(this.L('taunt') * 0.04)) { o.pressed.taunt = true; return o; }
    if (d > 2.2 && d < 5.5 && myArea === 'ring' && oArea === 'ring' && !m.ry && !m.rules.cage && !m.rules.warcage && !(m.rope && m.rope.none) && this.L('highfly') > 0.55 && chance(this.L('highfly') * 0.12)) { // springboard off the ropes behind me
      let e = null, be = -1; const ux = (w.x - opp.x) / (d || 1), uy = (w.y - opp.y) / (d || 1); for (const q of R.edges) { const dd = q.n.x * ux + q.n.y * uy; if (dd > be && !q.inner) { be = dd; e = q; } } if (e && be > 0.55 && R.sd(w.x, w.y) > -3.8) { o.pressed.run = true; o.wx = e.n.x; o.wy = e.n.y; this.springPlan = true; this.planT0 = m.time; return o; } }
    if (d > 3.2 && d < 7 && myArea === 'ring' && chance(0.06 + this.L('aggression') * 0.08)) { o.pressed.run = true; o.wx = (opp.x - w.x) / d; o.wy = (opp.y - w.y) / d; return o; }
    if (d < 1.35 && w.d.align === 'heel' && !w.held && opp.isStanding() && chance(0.06 + this.L('aggression') * 0.06) && !m.refs.some(r => r.state !== 'down' && dist(r.x, r.y, w.x, w.y) < 2.2)) { m.cheat(w, opp); return o; } // behind the ref's back
    if (d < 1.35 && opp.state !== 'lockup' && chance((0.35 + this.L('strikes') * 0.5) * (this.grind() ? 0.55 : 1))) { o.pressed[pick(['weak', 'weak', 'med', 'strong'])] = true; o.dirFlag = chance(0.5); return o; }
    // walk into lock-up
    this.toward(o, opp.x, opp.y, 0.2); if (d > 2.5 && chance(0.3)) { const a = Math.atan2(opp.y - w.y, opp.x - w.x) + rnd(-0.6, 0.6); o.wx = Math.cos(a); o.wy = Math.sin(a); }
    return o;
  }
  /** Tables Match: every free table is set up in the ring and none is usable at ringside → the fight belongs in the ring */
  tablesInRingOnly() { const m = this.m, R = m.ring; if (!m.rules.tables) return false; const free = t => !m.all.some(x => x.onTable === t);
    return !m.objects.some(t => t.type === 'table' && (t.state === 'floor' || t.state === 'held' || (t.state === 'setup' && free(t))) && R.area(t.x, t.y) === 'floor') && m.objects.some(t => t.type === 'table' && t.state === 'setup' && free(t) && R.area(t.x, t.y) !== 'floor'); }
  /** on the apron: drop to the floor (going for a ladder / opponent outside) or climb back in? */
  wantFloor() { const w = this.w, m = this.m, R = m.ring; const opp = m.nearestOpp(w); if (m.rr && (this.rrEsc || this.rrFetch)) return true; /* Reaper's Room: off to the door / under the ring */ if (m.rules.cage || m.rules.warcage || m.rules.royal) return false;
    if (this.tablesInRingOnly() && !(opp && opp.area === 'floor' && opp.state === 'down')) return false; // the tables are in the ring: stay in (or roll a downed opponent in)
    if (m.rules.tables && !w.held && this.tableT && (this.tableT.state === 'floor' || this.tableT.state === 'setup') && R.area(this.tableT.x, this.tableT.y) === 'floor' && m.time < (this.tableUntil || 0)) return true; // going for a table at ringside
    if (m.rules.ladder && m.item && !m.item.taken && !w.held) { const setup = m.objects.some(x => x.type === 'ladder' && x.state === 'setup' && dist(x.x, x.y, m.item.x, m.item.y) < 1.5); const inRing = m.objects.some(x => x.type === 'ladder' && x.state === 'floor' && R.area(x.x, x.y) !== 'floor');
      if (!setup && !inRing && (this.fetch || !opp || opp.area === 'floor' || opp.isDown())) return true; if (setup || inRing) return false; }
    return !!(opp && opp.area === 'floor' && (!m.rules.countout || m.countout < 9)); }
  followTo(o, opp) { const w = this.w, m = this.m, R = m.ring; const myArea = w.area;
    if (myArea === 'ring') { const e = R.nearestEdge(opp.x, opp.y); const tx = opp.x - e.n.x * (R.sd(opp.x, opp.y) + 0.6), ty = opp.y - e.n.y * (R.sd(opp.x, opp.y) + 0.6); const d = this.toward(o, tx, ty, 0.15); if (d < 0.6) { o.wx = e.n.x; o.wy = e.n.y; } return o; }
    if (myArea === 'floor') { if (opp.area === 'floor') { this.toward(o, opp.x, opp.y, 0.2); return o; } if (opp.area === 'apron') { this.toward(o, opp.x, opp.y, 1.7); return o; } return this.goInside(o); } // wait below an opponent on the apron (no endless swapping of places)
    const e = R.nearestEdge(w.x, w.y); o.wx = opp.area === 'floor' ? e.n.x : -e.n.x; o.wy = opp.area === 'floor' ? e.n.y : -e.n.y; return o; }
  goInside(o) { const w = this.w, R = this.m.ring; if (w.area === 'apron') { const e = R.nearestEdge(w.x, w.y); o.wx = -e.n.x; o.wy = -e.n.y; return o; } const e = R.nearestEdge(w.x, w.y); o.wx = -e.n.x; o.wy = -e.n.y; return o; }
  goUnderRing(o) { const w = this.w, R = this.m.ring; if (this.m.rules.cage) return null;
    if (w.area === 'floor') { if (R.isRingside(w.x, w.y)) { o.pressed.use = true; return o; } const e = R.nearestEdge(w.x, w.y); o.wx = -e.n.x; o.wy = -e.n.y; return o; }
    const e = R.nearestEdge(w.x, w.y); o.wx = e.n.x; o.wy = e.n.y; return o; }
  weaponPlan(o, opp, d) { const w = this.w, m = this.m, R = m.ring, t = w.held.type;
    if (t === 'table' || t === 'tacks') { if (w.area === 'floor' && chance(0.5) && !m.rules.ladder) { const e = R.nearestEdge(w.x, w.y); if (R.sd(w.x, w.y) < R.apronW + 1.3) { o.pressed.use = true; o.wx = -e.n.x; o.wy = -e.n.y; return o; } this.toward(o, w.x - e.n.x, w.y - e.n.y, 0.1); return o; }
      if (d > 1.8 || chance(0.3)) { o.pressed.use = true; return o; } o.wx = -(opp.x - w.x) / d; o.wy = -(opp.y - w.y) / d; return o; }
    if (t === 'ladder' && m.rules.ladder) { const ldr = this.ladderPlanHeld(o); if (ldr) return ldr; }
    if (w.area === 'floor' && opp.area !== 'floor') { const e = R.nearestEdge(w.x, w.y); if (R.sd(w.x, w.y) < R.apronW + 1.3) { o.pressed.use = true; o.wx = -e.n.x; o.wy = -e.n.y; return o; } }
    if (d < 1.4) { o.pressed.weak = true; return o; } this.toward(o, opp.x, opp.y, 1.0); return o; }
  ladderPlanHeld(o) { const w = this.w, m = this.m, R = m.ring, it = m.item; const already = m.objects.find(x => x.type === 'ladder' && x.state === 'setup' && dist(x.x, x.y, it.x, it.y) < 1.5);
    if (already) return null; // someone set one up — use this one as a weapon instead
    if (w.area !== 'ring') { const e = R.nearestEdge(w.x, w.y); if (R.sd(w.x, w.y) < R.apronW + 1.3) { o.pressed.use = true; o.wx = -e.n.x; o.wy = -e.n.y; return o; } this.toward(o, w.x - e.n.x * 2, w.y - e.n.y * 2, 0.1); return o; }
    const dc = dist(w.x, w.y, it.x, it.y); if (dc < 1.05 && dc > 0.5) { o.wx = (it.x - w.x) / dc; o.wy = (it.y - w.y) / dc; w.dir = Math.atan2(o.wy, o.wx); o.pressed.use = true; return o; }
    if (dc <= 0.5) { o.wx = -(it.x - w.x) / (dc || 1); o.wy = -(it.y - w.y) / (dc || 1); if (!o.wx && !o.wy) o.wx = 1; return o; }
    this.toward(o, it.x, it.y, 0.2); return o; }
  /** Tables Match plan: keep a table set up near the action — fetch one (ringside, under the ring), stand it up close to the
   *  opponent, move it if the opponent goes down too far from it; laying them on it and breaking it is the generic logic. */
  tablesPlan(o, opp, d) { const w = this.w, m = this.m, R = m.ring; const free = t => !m.all.some(x => x.onTable === t);
    if (!w.held) this.heldTab = null; // so a re-picked table starts a fresh carry timer
    if (w.held && w.held.type !== 'table') { if (chance(0.015 + m.urgency() * 0.03)) { m.dropHeld(w); } return null; } // a chair/ladder is a means, not the goal: put it down before long
    if (w.held) { if (this.heldTab !== w.held) { this.heldTab = w.held; this.heldSince = m.time; }
      if (m.time - this.heldSince > 5 && w.area !== 'apron') { o.pressed.use = true; return o; } // carried it long enough (opponent dodging around): stand it up right here
      if (opp.state === 'down' ? d < 2.2 : (d < 3.2 && chance(0.4)) || d < 1.6) { o.pressed.use = true; return o; } if (w.area !== opp.area && !(w.area !== 'floor' && opp.area !== 'floor')) return this.followTo(o, opp); if (w.area === 'floor' && opp.area === 'floor') this.walkFloor(o, opp.x, opp.y, 1.2); else this.toward(o, opp.x, opp.y, 1.2); return o; }
    const setup = m.objects.filter(t => t.type === 'table' && t.state === 'setup' && free(t)); const reach = m.tableReach ? m.tableReach() : 2.4; const near = setup.find(t => dist(t.x, t.y, opp.x, opp.y) < reach && Math.abs(t.z - opp.base) < (m.urgency() > 0.5 ? 20 : 6));
    if (opp.state === 'down' && !opp.onTable && near) return null; // generic logic lays them on it
    if (opp.onTable) return null;
    // opponent down on the floor and the only free set-up tables are in the ring: roll them in first (this used to wait behind the
    // wear-down checks below, so a CPU could hover between the apron and the floor until the safety cap)
    if (opp.area === 'floor' && opp.state === 'down' && !w.held && !m.objects.some(t => t.type === 'table' && (t.state === 'floor' || (t.state === 'setup' && free(t))) && R.area(t.x, t.y) === 'floor') && setup.some(t => R.area(t.x, t.y) !== 'floor')) {
      if (w.area !== 'floor') return this.followTo(o, opp); if (d < 1.8) { m.rollIn(w, opp); return o; } this.toward(o, opp.x, opp.y, 1.0); return o; }
    if (w.area === 'floor' && opp.area === 'floor' && opp.state !== 'down' && this.tablesInRingOnly()) { if (w.held && w.held.type !== 'table') m.dropHeld(w); if (!w.held) return this.goUnderRing(o) || this.goInside(o); } // every table is in the ring: pull a fresh one from under the ring right here
    if (m.clock < 240 && opp.dmgRatio() < 0.28 && !chance(0.02)) return null; // wear them down before going for the tables
    if (opp.state !== 'down' && d < 2.4 && chance(0.85)) return null; // wrestle a standing opponent down first
    if (opp.state === 'down' && opp.downT < 1.2) return null;
    // need a table near the opponent: move a set-up one, grab a lying one, or go under the ring
    // opponent on the floor: only a table that is already out there will do (or one from under the ring) — fetching one
    // from inside the ring had CPUs bouncing between the apron and the floor forever
    const oppFloor = opp.area === 'floor';
    const cand = m.objects.filter(t => t.type === 'table' && (t.state === 'floor' || (t.state === 'setup' && free(t) && dist(t.x, t.y, opp.x, opp.y) >= reach)) && (!oppFloor || R.area(t.x, t.y) === 'floor')).sort((a, b) => dist(w.x, w.y, a.x, a.y) - dist(w.x, w.y, b.x, b.y));
    let T = cand[0]; if (T && T.state === 'floor' && setup.length >= 3) T = setup.slice().sort((a, b) => dist(a.x, a.y, opp.x, opp.y) - dist(b.x, b.y, opp.x, opp.y))[0]; // 3+ tables already standing: use one instead of stacking more
    // opponent down on the floor and every usable table is in the ring: roll them in instead
    if (!T && oppFloor && opp.state === 'down' && w.area === 'floor' && m.objects.some(t => t.type === 'table' && t.state === 'setup' && free(t) && R.area(t.x, t.y) !== 'floor')) { if (d < 1.4) { m.dropHeld(w); m.rollIn(w, opp); return o; } this.toward(o, opp.x, opp.y, 1.0); return o; }
    if (!T) { this.tableT = null; if (oppFloor && w.area !== 'floor') return this.followTo(o, opp); return this.goUnderRing(o) || null; } this.tableT = T; this.tableUntil = m.time + 4; const ta = R.area(T.x, T.y), dd = dist(w.x, w.y, T.x, T.y);
    if (dd < 0.97 && (ta === w.area || (ta !== 'floor' && w.area !== 'floor'))) { o.pressed.use = true; return o; }
    if (w.area !== 'floor' && ta === 'floor') return this.followTo(o, { x: T.x, y: T.y, area: 'floor' }); if (w.area === 'floor' && ta !== 'floor') return this.goInside(o);
    if (w.area === 'floor' && ta === 'floor') { this.walkFloor(o, T.x, T.y, 0.3); return o; } this.toward(o, T.x, T.y, 0.3); return o; }
  /** Ladder match plan: (1) knock anyone climbing/grabbing off (tip or strike); (2) climb a ladder set under the item when
   *  the coast is clear (or contest from the other side); (3) otherwise fetch a ladder (ring, floor or under the ring) and set it up. */
  ladderPlan(o, opp, d) { const w = this.w, m = this.m, R = m.ring, it = m.item; if (!it || it.taken) return null;
    const early = m.clock < 360; // first ~4 game-min: wrestle, set up ladders, but don't climb unless the opponent is in real trouble
    const setup = m.objects.find(x => x.type === 'ladder' && x.state === 'setup' && dist(x.x, x.y, it.x, it.y) < 1.5);
    const climber = m.oppsOf(w).find(x => x.lad && ['climbLadder', 'onLadder', 'grab', 'ladderBrawl'].includes(x.state));
    if (climber && w.area !== 'floor') { const L = climber.lad; const dd = dist(w.x, w.y, L.x, L.y);
      if (!L.climber2 && (climber.state === 'grab' && climber.grab && climber.grab.grips >= 1) && chance(0.35 + this.L('highfly') * 0.3) && dd < 1.1) { o.pressed.use = true; this.contest = true; return o; } // climb the other side
      if (dd < 1.25) { if (chance(0.55)) o.pressed.use = true; else o.pressed[chance(0.5) ? 'strong' : 'med'] = true; return o; }
      this.toward(o, L.x, L.y, 0.6); return o; }
    if (climber && w.area === 'floor') return this.goInside(o);
    if (!opp.isDown() && d < 2.6 && opp.area === w.area && !w.held && chance(0.75)) return null; // standing opponent in my face: wrestle first
    const busy = setup && setup.climber && setup.climber.team === w.team;
    if (setup && !busy && w.area !== 'floor') { const clear = early ? (opp.isDown() && opp.downT > 2.5 && opp.dmgRatio() > 0.3) : (opp.isDown() || d > 3.2 || opp.area !== 'ring' || chance(0.004 + this.L('highfly') * 0.004)); const dd = dist(w.x, w.y, setup.x, setup.y);
      if (clear || dd < 1.2) { if (dd < 0.95) { o.pressed.use = true; return o; } this.toward(o, setup.x, setup.y, 0.3); return o; } return null; }
    if (setup && w.area === 'floor') return this.goInside(o);
    const free = x => x.type === 'ladder' && (x.state === 'floor' || (x.state === 'setup' && !x.climber && !x.climber2 && dist(x.x, x.y, it.x, it.y) >= 1.5)); // ladders lying anywhere, or stood up away from the prize
    if (this.fetch && (!free(this.fetch) || setup || w.held)) this.fetch = null;
    if (!setup && !w.held && (this.fetch || opp.isDown() || d > 2.2 || chance(0.35))) { const lad = this.fetch || m.objects.filter(free).sort((a, b) => dist(w.x, w.y, a.x, a.y) - dist(w.x, w.y, b.x, b.y))[0]; this.fetch = lad || null;
      if (lad && d < 1.3 && !opp.isDown() && chance(0.5)) return null; // fight back when the opponent is in my face
      if (!lad) return this.goUnderRing(o) || null;
      const la = R.area(lad.x, lad.y), dd = dist(w.x, w.y, lad.x, lad.y);
      if (dd < 0.85 && (la === w.area || (la !== 'floor' && w.area !== 'floor'))) { o.pressed.use = true; return o; }
      if (w.area !== 'floor' && la === 'floor') return this.followTo(o, lad.__fake || (lad.__fake = { x: lad.x, y: lad.y, area: 'floor' }));
      if (w.area === 'floor' && la !== 'floor') return this.goInside(o);
      this.toward(o, lad.x, lad.y, 0.2); return o; }
    return null; }
}
