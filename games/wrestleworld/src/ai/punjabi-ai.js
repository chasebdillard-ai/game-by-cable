// CPU plan for the Punjabi Prison (match type 'punjabi'): fight inside the inner cage, then get out — ask a referee to open a
// door (and go through it while the 60 seconds last), go through a door someone else opened, or climb over the bamboo; pull
// climbers down, drag a man back through a door, climb after a man who is getting away and fight him up there; between the cages
// grab a strap (it speeds the climb over the outer wall) or a bamboo stick, pull men off the outer wall, and climb it over the
// spikes. Late in a match everyone goes for the escape more often, so CPU vs CPU matches always end with someone out.
// Called from Brain.think (ai.js) before the normal brain; returns null to let the normal brain fight.
import { chance, rnd, dist, clamp } from '../engine/util.js';
import { pjGeo, pjZone, pjProgress, lowClimber, doorAt, PUNJABI } from '../engine/punjabi.js';

const CLIMB = ['pjIn', 'pjOverIn', 'pjDownIn', 'pjOut', 'pjSpikes', 'pjDownOut'];
const INNER = ['pjIn', 'pjOverIn', 'pjDownIn'], OUTER = ['pjOut', 'pjSpikes', 'pjDownOut'];
export function punjabiThink(B, o, dt) {
  const w = B.w, m = B.m; if (!m.pj) return null; const st = w.state, R = m.ring, G = pjGeo(R);
  if (['pjFall', 'pjWin', 'pjAsk', 'pjDoor', 'pjDownOut'].includes(st)) return o;
  const opps = m.oppsOf(w);
  if (CLIMB.includes(st)) {
    if (w.t < 0.35 || w.stunT > 0) return o; const mine = INNER.includes(st) ? INNER : OUTER;
    // someone in reach up here: hit him (harder when he's ahead of me); a man above me: yank his legs
    const near = opps.filter(x => mine.includes(x.state) && dist(w.x, w.y, x.x, x.y) < 1.4 && Math.abs(x.z - w.z) < 28);
    const ahead = near.some(x => pjProgress(m, x) > pjProgress(m, w));
    if (near.length && chance(dt * (ahead ? 3.4 : 1.1) * (0.6 + B.L('aggression') * 0.8) * (1 - m.urgency() * 0.4))) { o.pressed[chance(0.55) ? 'strong' : 'med'] = true; return o; }
    const above = opps.find(x => mine.includes(x.state) && dist(w.x, w.y, x.x, x.y) < 1.45 && x.z > w.z + 10 && x.z - w.z < 70);
    if (above && chance(dt * 2.4)) { o.pressed.use = true; return o; }
    if ((st === 'pjIn' || st === 'pjOut' || st === 'pjDownIn') && chance(dt * B.D.mash * 0.5)) o.pressed[chance(0.5) ? 'use' : 'run'] = true; // keep climbing
    return o;
  }
  if (st !== 'stand' && st !== 'run') { if (st !== 'run') B.pj = null; return null; }
  const P = B.pj || (B.pj = { plan: null, until: 0 }); if (P.plan && m.time > P.until) P.plan = null;
  const zone = pjZone(m, w), mins = m.clock / 60, U = m.urgency();
  const beyond = opps.filter(x => { const z = pjZone(m, x); return zone === 'in' ? z !== 'in' : z === 'out'; }); // somebody is further out than me
  const sameZone = opps.filter(x => pjZone(m, x) === zone && !CLIMB.includes(x.state) && x.state !== 'pjDoor');
  const closeFoe = sameZone.filter(x => x.isStanding() && dist(w.x, w.y, x.x, x.y) < 2.4).length;
  const foeDown = sameZone.some(x => (x.state === 'down' && x.downT > 0.9) || x.state === 'stun');
  if (zone === 'in') {
    // 1. a man low on the inner wall / going through a door: stop him
    let low = null, ld = 5; for (const x of opps) if ((x.state === 'pjIn' && (lowClimber(x) || x.t < 0.35)) || (x.state === 'pjDoor' && x.t < 0.75)) { const d = dist(w.x, w.y, x.x, x.y); if (d < ld) { ld = d; low = x; } }
    if (low && chance(0.97)) { const e = R.nearestEdge(low.x, low.y), s = R.sd(low.x, low.y); const tx = low.x - e.n.x * (s + 0.6), ty = low.y - e.n.y * (s + 0.6); B.toward(o, tx, ty, 0.25); if (ld < 1.7) o.pressed.use = true; return o; }
    // 2. someone high on the inner wall getting away: climb after him
    const high = opps.find(x => (x.state === 'pjIn' && !lowClimber(x)) || x.state === 'pjOverIn');
    if (high && P.plan !== 'chase' && chance(dt * (0.8 + pjProgress(m, high) * 4))) { const e = R.edges[high.pjE]; P.plan = 'chase'; P.edge = e.i; P.along = clamp(((high.x - e.a.x) * e.tx + (high.y - e.a.y) * e.ty) / e.len + rnd(-0.12, 0.12), 0.18, 0.82); P.until = m.time + 6; }
    // 3. an open door with time left: go for it when it's a good moment (or somebody is already out)
    const open = m.pj.doors.filter(d => d.state === 'open' && d.t > 1.6).map(d => ({ d, D: G.doors[d.i] })).sort((a, b) => dist(w.x, w.y, a.D.x, a.D.y) - dist(w.x, w.y, b.D.x, b.D.y))[0];
    if (open && P.plan !== 'door' && P.plan !== 'chase' && (beyond.length || foeDown || !closeFoe || chance(dt * (0.4 + U)))) { P.plan = 'door'; P.door = open.d.i; P.until = m.time + 7; }
    // 4. time to leave: somebody is out already, or the fight has gone on (more and more as it does)
    if (!P.plan) { const rate = beyond.length ? 4 : m.clock < 170 ? 0 : (0.035 + mins * 0.03 + U * 0.9) * (closeFoe && !foeDown ? 0.35 : 1) + (foeDown ? 0.2 + mins * 0.04 : 0);
      if (chance(dt * rate)) { const closed = m.pj.doors.filter(d => d.state === 'closed').map(d => ({ d, D: G.doors[d.i] })).sort((a, b) => dist(w.x, w.y, a.D.x, a.D.y) - dist(w.x, w.y, b.D.x, b.D.y));
        const doorPref = (B.pjDoorPref ??= chance(0.55)); // some wrestlers like the doors, some like to climb
        if (closed.length && (doorPref ? chance(0.8) : chance(0.3))) { P.plan = 'ask'; P.door = closed[0].d.i; P.until = m.time + 8; }
        else { const e = R.edges[Math.floor(Math.random() * R.edges.length)]; P.plan = 'climb'; P.edge = e.i; P.along = chance(0.5) ? rnd(0.16, 0.32) : rnd(0.68, 0.84); P.until = m.time + 7; } } }
    if (P.plan === 'door' || P.plan === 'ask') { const d = m.pj.doors[P.door], D = G.doors[P.door];
      if (P.plan === 'door' && d.state !== 'open') { P.plan = null; return null; } if (P.plan === 'ask' && d.state === 'locked') { P.plan = null; return null; }
      const tx = D.x - D.n.x * (R.apronW + 0.75), ty = D.y - D.n.y * (R.apronW + 0.75); const dd = B.toward(o, tx, ty, 0.2); const at = doorAt(m, w, 0.15);
      if (at && at.i === d.i && dd < 0.5) { o.wx = D.n.x; o.wy = D.n.y; if (d.state === 'closed' || d.state === 'open') { o.pressed.use = true; if (d.state === 'closed') { P.plan = 'door'; P.until = m.time + 5; } } }
      return o; }
    if (P.plan === 'climb' || P.plan === 'chase') { const e = R.edges[P.edge]; const px = e.a.x + (e.b.x - e.a.x) * P.along, py = e.a.y + (e.b.y - e.a.y) * P.along; const tx = px - e.n.x * 0.45, ty = py - e.n.y * 0.45;
      const dd = B.toward(o, tx, ty, 0.2); if (R.sd(w.x, w.y) > -0.72 && R.nearestCorner(w.x, w.y).d >= 1.5 && !doorAt(m, w, 0.1) && dd < 1.2) { o.wx = e.n.x; o.wy = e.n.y; o.pressed.use = true; P.plan = null; } return o; }
    return null;
  }
  if (zone === 'mid') {
    // 1. a man low on the outer wall or coming down the inner cage: pull him down
    let low = null, ld = 7; for (const x of opps) if (pjZone(m, x) === 'mid' && (lowClimber(x) || (x.state === 'pjOut' && x.t < 0.35))) { const d = dist(w.x, w.y, x.x, x.y); if (d < ld) { ld = d; low = x; } }
    // (decided once per climb: sometimes he races up the wall himself instead — otherwise two men pull each other down forever)
    if (low) { const key = low.id + ':' + Math.round((m.time - low.t) * 10); if (P.pullKey !== key) { P.pullKey = key; P.pull = ld < 4.4 && chance(0.62 - mins * 0.012 + (w.dmgRatio() < low.dmgRatio() ? 0.15 : 0)); }
      if (P.pull) { B.toward(o, low.x, low.y, 0.9); if (ld < 1.7) o.pressed.use = true; return o; }
      if (!P.plan) { const S = G.octSide(w.x, w.y); P.plan = 'outer'; P.side = S.i; const k = Math.max(1, 0.3 - G.octSd(w.x, w.y)); P.tx = w.x + S.n.x * k; P.ty = w.y + S.n.y * k; P.until = m.time + 6; } }
    // 2. someone high on the outer wall: climb after him (beside him)
    const high = opps.find(x => (x.state === 'pjOut' && !lowClimber(x)) || x.state === 'pjSpikes');
    if (high && P.plan !== 'chaseOut' && chance(dt * (1.2 + pjProgress(m, high) * 3))) { P.plan = 'chaseOut'; P.side = high.pjS; P.tx = high.x + rnd(-0.9, 0.9); P.ty = high.y + rnd(-0.9, 0.9); P.until = m.time + 6; }
    // 3. nobody in my way: up the outer wall (with a strap if one is close); a fight between the cages first when we're both here
    if (!P.plan) { const rate = !sameZone.length ? 6 : (0.08 + mins * 0.035 + U * 0.9) * (closeFoe && !foeDown ? 0.4 : 1) + (foeDown ? 0.35 : 0);
      if (chance(dt * rate)) { const strap = !w.held && m.objects.find(x => x.skin === 'strap' && x.state === 'floor' && dist(w.x, w.y, x.x, x.y) < 5.6);
        if (strap && chance(0.75)) { P.plan = 'strap'; P.obj = strap; P.until = m.time + 4; }
        else { const S = G.octSide(w.x, w.y); P.plan = 'outer'; P.side = S.i; const k = Math.max(1, 0.3 - G.octSd(w.x, w.y)); P.tx = w.x + S.n.x * k; P.ty = w.y + S.n.y * k; P.until = m.time + 6; } }
      // grab a bamboo stick when we're both here
      else if (!w.held && sameZone.length && chance(dt * 0.6 * (0.4 + B.L('weapons')))) { const st2 = m.objects.find(x => x.skin === 'bamboo' && x.state === 'floor' && dist(w.x, w.y, x.x, x.y) < 4); if (st2) { P.plan = 'grab'; P.obj = st2; P.until = m.time + 3; } } }
    if (P.plan === 'strap' || P.plan === 'grab') { const ob = P.obj; if (!ob || ob.state !== 'floor' || w.held) { const had = P.plan === 'strap' && w.held && w.held.skin === 'strap'; P.plan = had ? 'outer' : null; if (had) { const S = G.octSide(w.x, w.y); P.side = S.i; const k = Math.max(1, 0.3 - G.octSd(w.x, w.y)); P.tx = w.x + S.n.x * k; P.ty = w.y + S.n.y * k; P.until = m.time + 6; } return had ? o : null; }
      const dd = B.toward(o, ob.x, ob.y, 0.3); if (dd < 0.85) o.pressed.use = true; return o; }
    if (P.plan === 'outer' || P.plan === 'chaseOut') { const S = G.sides[P.side]; B.toward(o, P.tx, P.ty, 0.1); if (G.octSd(w.x, w.y) > -1.3) { o.wx = S.n.x; o.wy = S.n.y; o.pressed.use = true; P.plan = null; } return o; }
    return null;
  }
  return o;
}
export { PUNJABI };
