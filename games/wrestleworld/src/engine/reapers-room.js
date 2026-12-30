// Reaper's Room (cage style 'reaper' for Steel Cage matches, owner 2026-12-30 — his name for it, a nod to a real company's
// round floor cage; that company's own name for it is never used in game text). Built to the owner's reference photos
// (never committed): a tall ROUND wall of galvanized chain-link standing on the arena FLOOR, encircling the whole ring with a
// wide floor between the apron and the wall; 12 silver posts (30° bays) with a light seam upright midway in each bay; a
// silver box-truss ring all round the top edge; rigging cables from the truss up to the ceiling; a double door (one bay split
// by a centre stile, photo c) on the camera side. Floor fights all the way round, weapons from under the ring, pins and
// submissions count anywhere inside the wall (no DQ, no count-out). The real match is pinfall/submission only, so escape is
// Off by default; the only escape it can offer is the door (Cage escape: Door only).
// Engine part: geometry, setup, the wall as the floor's boundary, the door escape, the CPU's door plan. Drawing: render/reapers-room.js.
import { dist } from './util.js';

export const REAPER = { posts: 12, seams: true, wallH: 116, trussH: 12, trussW: 0.62, cables: 12, radiusK: 1.8, cornerGap: 2.4 };
const TAU = Math.PI * 2;
/** wall radius (world units, from the ring centre): 1.8 x the apron half-width (the photos' proportion), never closer than
 * 2.4 to an apron corner (6-sided rings) */
export function reaperRadius(R) { const ap = (R.apothem || 6) + R.apronW; const corner = Math.max(...R.verts.map(v => Math.hypot(v.x - (R.cx || 0), v.y - (R.cy || 0)))) + R.apronW / Math.cos(Math.PI / (R.sides || 4));
  return Math.max(ap * REAPER.radiusK, corner + REAPER.cornerGap); }
/** the round wall stands on the floor: widen the floor so the barricades, crowd and commentary desk sit outside it */
export function reaperFloor(R) { const need = reaperRadius(R) + 3.6 - (R.apothem || 6) - R.apronW; if (need > R.floorW) { R.floorW = need; R.floor = R.offset(R.floorW); } }
/** the door's angle: the middle of the ring's camera-side front-left edge, where the standard cage has its door */
export function reaperDoorAngle(R) { const e = R.edges.filter(x => !x.inner).slice().sort((p, q) => (q.n.y - Math.abs(q.n.x) * 0.5) - (p.n.y - Math.abs(p.n.x) * 0.5))[0]; return Math.atan2(e.n.y, e.n.x); }
/** post angles: 12 posts, the door bay (one 30° bay centred on the door angle) between two of them; seams halfway between */
export function reaperLayout(R) { const doorA = reaperDoorAngle(R), bay = TAU / REAPER.posts;
  const posts = Array.from({ length: REAPER.posts }, (_, k) => doorA + bay / 2 + k * bay);
  const seams = posts.map(a => a + bay / 2).filter(a => Math.abs(Math.atan2(Math.sin(a - doorA), Math.cos(a - doorA))) > 1e-6); // the door bay's middle is the centre stile, not a seam
  return { Rw: reaperRadius(R), doorA, bay, posts, seams, door: { a0: doorA - bay / 2, a1: doorA + bay / 2, a: doorA } }; }

/** match setup (Match constructor): widen the floor, lay out the wall, and give the match its door when escapes are on */
export function setupReaper(m) { const R = m.ring; reaperFloor(R); const L = reaperLayout(R); m.rr = Object.assign(L, { open: 0, bumpT: 0 });
  if (m.rules.escape === 'door') { const a = L.doorA, n = { x: Math.cos(a), y: Math.sin(a) }, Rw = L.Rw;
    // the doorExit state (match.js) walks from just inside the doorway, out through it, to the floor outside the wall
    m.door = { e: { n, a: null, b: null }, x: n.x * (Rw - 0.25), y: n.y * (Rw - 0.25), open: 0, user: null, w: 2 * Rw * Math.sin(L.bay / 2), reaper: true, z0: 0,
      exit: [{ x: n.x * (Rw + 0.1), y: n.y * (Rw + 0.1), z: 0 }, { x: n.x * (Rw + 1.3), y: n.y * (Rw + 1.3), z: 0 }] }; } }

/** inside the wall: distance limit for a body / an object centre */
export const WALL_PAD = 0.55, OBJ_PAD = 0.45;
/** every frame (Match.update): the wall bounds the floor — nobody (and nothing) passes through it; a body slammed into it rattles it */
export function updReaper(m) { const L = m.rr; if (!L) return; if (L.bumpT > 0) L.bumpT -= 1 / 60;
  const lim = L.Rw - WALL_PAD; const d = m.door;
  if (m.phase && m.phase !== 'fight') return; // after the bell nobody is held in (and whoever went out the door stays out)
  for (const w of [...m.all, ...(m.refs || [m.ref]), ...(m.managers || [])]) { if (!w || w.hidden || w.out && w.state === 'leaving') continue; if (d && d.user === w && w.state === 'doorExit') continue;
    const s = Math.hypot(w.x, w.y); if (s > lim) { const f = lim / s; const fast = Math.hypot(w.vx || 0, w.vy || 0) > 2 || ['whipped', 'tossed', 'stun'].includes(w.state); w.x *= f; w.y *= f;
      if (fast && L.bumpT <= 0 && m.sfx) { m.sfx('cage', 0.8); L.bumpT = 0.6; m.emit && m.emit({ type: 'crowd', kind: 'ooh' }); } } }
  for (const o of m.objects) { if (o.state === 'held') continue; const s = Math.hypot(o.x, o.y), lo = L.Rw - OBJ_PAD; if (s > lo) { const f = lo / s; o.x *= f; o.y *= f; if (o.vx) { o.vx *= -0.3; o.vy *= -0.3; } } }
  if (d) L.open = d.open; }

/** Use pressed on the floor (match.js useAction): go out the door when escapes are on and you are at it */
export function reaperUse(m, w) { const d = m.door; if (!m.rr || !d || !d.reaper || m.rules.escape !== 'door' || w.held || w.area !== 'floor') return false;
  if (dist(w.x, w.y, d.x, d.y) > 1.3) return false; return m.startDoorExit(w); }

/** CPU (ai.js): with the door escape on, a CPU whose opponent is down and hurt heads for the door and goes out */
export function reaperAI(b, o, opp) { const m = b.m, w = b.w, d = m.door; if (!m.rr) return null;
  // the floor is part of this match: with the opponent down in the ring, now and then roll out for a weapon from under the ring
  if (b.rrFetch && (w.held || m.time > b.rrFetch || w.state === 'reach')) b.rrFetch = 0;
  if (!w.held && m.rules.weapons && opp && !b.rrEsc && (b.rrFetch || (w.area === 'ring' && opp.area === 'ring' && opp.state === 'down' && opp.downT > 1.4 && m.urgency() < 0.5 && Math.random() < 0.035 * (0.5 + b.L('weapons'))))) { if (!b.rrFetch) b.rrFetch = m.time + 5; const r = b.goUnderRing(o); if (r) return r; }
  if (!d || !d.reaper || m.rules.escape !== 'door') return null;
  // Door only: commit to a run at the door once the opponent is down and hurt; keep going (up to 9 s) unless he is up and on top of me
  const hurt = opp && opp.state === 'down' && opp.downT > 1.4 && w.stam > 20 && (opp.dmgRatio() > 0.3 || m.clock > 420 || m.urgency() > 0.3);
  if (b.rrEsc && (m.time > b.rrEsc || (opp && opp.state !== 'down' && dist(w.x, w.y, opp.x, opp.y) < 1.6))) b.rrEsc = 0;
  if (!b.rrEsc) { if (!hurt || Math.random() > 0.05 + m.urgency() * 0.1) return null; b.rrEsc = m.time + 9; }
  const R = m.ring;
  if (w.area === 'ring') { const p = R.clampTo(d.x, d.y, -0.3); const e = R.nearestEdge(p.x, p.y); const dd = b.toward(o, p.x, p.y, 0.3); if (dd < 0.6) { o.wx = e.n.x; o.wy = e.n.y; } return o; }
  if (w.area === 'apron') { const e = R.nearestEdge(w.x, w.y); o.wx = e.n.x; o.wy = e.n.y; return o; }
  const dd = b.toward(o, d.x - d.e.n.x * 0.4, d.y - d.e.n.y * 0.4, 0.3); if (dd < 0.9) { o.pressed.use = true; o.wx = d.e.n.x; o.wy = d.e.n.y; b.rrEsc = 0; } return o; }
