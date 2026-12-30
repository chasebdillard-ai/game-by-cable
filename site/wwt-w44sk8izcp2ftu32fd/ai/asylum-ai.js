// CPU plan for the Steel Asylum (match type 'asylum'): fight, pull climbers off the wall, climb after a man who is getting away
// (and hit him up there / yank his legs), and go for the escape yourself when the coast is clear. Late in a match everyone goes
// up more often, so CPU vs CPU matches always end with someone out through the hole. Called from Brain.think (ai.js).
import { chance, rnd, dist, clamp } from '../engine/util.js';
import { asyProgress, lowOnWall, asyGeo } from '../engine/asylum.js';

const UP = ['asyWall', 'asyDome', 'asyOut'];
/** returns the controller output for this frame, or null to let the normal brain fight */
export function asylumThink(B, o, dt) {
  const w = B.w, m = B.m; if (!m.asy) return null; const st = w.state;
  if (st === 'asyFall' || st === 'asyOut' || st === 'asyTop') return o;
  if (st === 'asyWall' || st === 'asyDome') {
    if (w.t < 0.35 || w.over > 0 || w.stunT > 0) return o;
    const opps = m.oppsOf(w);
    // someone in reach up here: hit him (harder to resist when he's ahead of me); a man hanging above me: yank his legs
    const near = opps.filter(x => UP.includes(x.state) && dist(w.x, w.y, x.x, x.y) < 1.4 && Math.abs(x.z - w.z) < 28);
    const ahead = near.some(x => asyProgress(m, x) > asyProgress(m, w));
    if (near.length && chance(dt * (ahead ? 3.2 : 1.2) * (0.6 + B.L('aggression') * 0.8) * (1 - m.urgency() * 0.5))) { o.pressed[chance(0.55) ? 'strong' : 'med'] = true; return o; }
    const above = opps.find(x => (x.state === 'asyDome' || x.state === 'asyOut') && dist(w.x, w.y, x.x, x.y) < 1.45 && x.z > w.z + 10 && x.z - w.z < 70);
    if (above && chance(dt * 2.4)) { o.pressed.use = true; return o; }
    if (chance(dt * B.D.mash * 0.5)) o.pressed[above ? 'run' : chance(0.5) ? 'use' : 'run'] = true; // keep climbing
    return o;
  }
  if (st !== 'stand') { if (st !== 'run') B.asy = null; return null; }
  const R = m.ring, opps = m.oppsOf(w), P = B.asy || (B.asy = { plan: null, until: 0 });
  // 1. a man low on the wall: pull him off
  let low = null, ld = 5; for (const x of opps) if ((lowOnWall(x) || (x.state === 'asyWall' && x.t < 0.35))) { const d = dist(w.x, w.y, x.x, x.y); if (d < ld) { ld = d; low = x; } }
  if (low && (!P.plan || ld < 2.2) && chance(0.97)) { const e = R.nearestEdge(low.x, low.y), s = R.sd(low.x, low.y); const tx = low.x - e.n.x * (s + 0.5), ty = low.y - e.n.y * (s + 0.5); B.toward(o, tx, ty, 0.25); if (ld < 1.75) o.pressed.use = true; return o; }
  // 2. someone high on the cage getting away: climb after him (more likely the closer he is to the hole)
  const high = opps.filter(x => UP.includes(x.state) && !lowOnWall(x)).sort((a, b) => asyProgress(m, b) - asyProgress(m, a))[0];
  if (high && P.plan !== 'chase') { const pr = asyProgress(m, high); const chasers = opps.filter(x => x !== high && UP.includes(x.state)).length;
    if (chance(dt * (0.7 + pr * 2.6) / (1 + chasers * 0.6))) { const G = asyGeo(R); const th = Math.atan2(high.y - G.c.y, high.x - G.c.x); P.plan = 'chase'; P.th = th + rnd(-0.25, 0.25); P.until = m.time + 6; } }
  // 3. nobody up there: go for it myself when the coast is clear (more and more as the match goes on)
  if (!P.plan && !high) { const mins = m.clock / 60, near = opps.filter(x => x.isStanding() && dist(w.x, w.y, x.x, x.y) < 2.4).length, downOpp = opps.some(x => x.state === 'down' && x.downT > 1.0 && dist(w.x, w.y, x.x, x.y) < 3);
    const rate = m.clock < 130 ? 0 : (0.03 + mins * 0.035 + m.urgency() * 0.9) * (near ? 0.35 : 1) + (downOpp ? 0.25 + mins * 0.04 : 0); // the first ~2 game-min are a fight
    if (chance(dt * rate)) { const c = R.center(); P.plan = 'climb'; P.th = Math.atan2(w.y - c.y, w.x - c.x) + rnd(-0.6, 0.6); P.until = m.time + 6; } }
  if (P.plan) { if (m.time > P.until) { P.plan = null; return null; }
    // walk to a spot inside the ropes in that direction (clear of the corners) and climb
    const c = R.center(), G = asyGeo(R); let th = P.th; const near = R.nearestCorner(c.x + Math.cos(th) * 5, c.y + Math.sin(th) * 5); const ca = Math.atan2(near.v.y - c.y, near.v.x - c.x); let da = th - ca; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; if (Math.abs(da) < 0.3) th = ca + (da >= 0 ? 0.3 : -0.3);
    const r = G.wallR(th) - R.apronW - 0.4; const tx = c.x + Math.cos(th) * r, ty = c.y + Math.sin(th) * r; const d = B.toward(o, tx, ty, 0.2);
    if (R.sd(w.x, w.y) > -0.7 && R.nearestCorner(w.x, w.y).d >= 1.5) { o.pressed.use = true; P.plan = null; } else if (d < 0.25) { o.wx = Math.cos(th); o.wy = Math.sin(th); }
    return o; }
  return null;
}
