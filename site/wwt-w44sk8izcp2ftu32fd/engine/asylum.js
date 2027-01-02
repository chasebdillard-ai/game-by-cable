// Steel Asylum (match type 'asylum', owner 2026-12-30): an all-red six-sided cage of square steel bars standing on the apron,
// with a domed top that sits on the walls and overhangs them on every side, a hole in the middle of the dome.
// 2–6 wrestlers, every man for himself. No pinfalls, no submissions, no DQ, no count-outs, no weapons: the ONLY way to win is
// to climb a wall, go hand-over-hand across the INSIDE of the dome to the centre and climb out through the hole.
// Opponents stop you: pull you off the wall from the mat (USE), knock you off with a strike while you're still low, climb up
// after you and hit you (a hit on the dome can break your grip), yank your legs from below, or drag you back down at the hole.
// Hanging on the dome drains your grip — run out and you drop to the mat.
// The match always uses the six-sided ring (Match constructor → asylumCfg). The Match calls in here from a few one-line hooks
// (constructor, updW, useAction, strikeHit). Drawing: render/steel-asylum.js. CPU: ai/asylum-ai.js. DOM-free (tests run in Node).
import { clamp, lerp, rnd, chance, dist } from './util.js';
import { RING_Z } from './ring.js';
import { getPose, breathe } from '../render/sprite.js';

/** Shape of the structure, read off the owner's reference photos (never committed). Shared by the engine and the renderer.
 *  wallH = top rail above the apron (z px); across × rows = bar openings per wall (16 across × 12 tall, openings a little taller
 *  than wide, every other upright heavier); overhang = how far the dome rim reaches past the walls (world units); rimLift = the
 *  rim sits on top of the walls; rise = dome height above the rim; roundness = how much the rim rounds off the hexagon corners;
 *  holeR = radius of the hole in the middle; 6 heavy hip ribs (from the corners) + 7 lighter ribs between each pair (48 round the
 *  rim, ~2 wall openings apart): the middle one runs to the hole, the others stop at the 3rd / 4th ring so the cells stay big; 5 rings between the rim and the hole ring. */
export const ASYLUM = { wallH: 86, across: 16, rows: 12, overhang: 0.62, rimLift: 4, rise: 30, roundness: 0.22, holeR: 0.95,
  majorRibs: 6, minorPerSector: 7, rings: [0.86, 0.71, 0.56, 0.42, 0.29], reach: 54 /* feet → hands with the arms up (sprite px) */ };
export const ASY_STATES = ['asyWall', 'asyDome', 'asyOut', 'asyFall', 'asyTop'];
export const ASY_MIN = 2, ASY_MAX = 6;
export const ASY_METHOD = 'Escaped through the Dome';
const GRAV = 620; // px/s² for falls

/** the match always uses the game's six-sided ring (single ring) */
export function asylumCfg(cfg) { if (!cfg || !cfg.rules || cfg.rules.type !== 'asylum') return cfg; return Object.assign({}, cfg, { arena: Object.assign({}, cfg.arena || {}, { sides: 6, double: false }) }); }

// ---------------- geometry (world units; z in px above the floor) ----------------
/** cached geometry for a ring: centre, wall apothem (wall line = apron edge), wall/rim radius along an angle, dome height */
export function asyGeo(R) { if (R._asy) return R._asy; const c = R.center(), A = ASYLUM;
  const Aw = R.apothem + R.apronW - 0.05, circ = Aw / Math.cos(Math.PI / R.sides), normals = R.edges.map(e => Math.atan2(e.n.y, e.n.x));
  const wallR = th => { let r = 1e9; for (const p of normals) { const k = Math.cos(th - p); if (k > 0.05) r = Math.min(r, Aw / k); } return r; };
  const rimR = th => lerp(wallR(th), circ, A.roundness) + A.overhang;
  const top = () => RING_Z + A.wallH; // top rail (absolute z)
  const domeZ = (th, r) => { const u = clamp(r / rimR(th), 0, 1); return top() + A.rimLift + A.rise * (1 - u * u); };
  const apex = () => top() + A.rimLift + A.rise;
  return (R._asy = { c, Aw, circ, wallR, rimR, top, domeZ, apex, normals }); }
const polar = (G, x, y) => ({ th: Math.atan2(y - G.c.y, x - G.c.x), r: Math.hypot(x - G.c.x, y - G.c.y) });
const at = (G, th, r) => ({ x: G.c.x + Math.cos(th) * r, y: G.c.y + Math.sin(th) * r });
/** how far along the escape a wrestler is: 0 = on the mat … 0.3 = top of the wall … 1 = out through the hole */
export function asyProgress(m, w) { const G = asyGeo(m.ring); if (w.state === 'asyWall') return 0.3 * clamp((w.z - RING_Z) / (G.top() - ASYLUM.reach - RING_Z + 4), 0, 1);
  if (w.state === 'asyDome') { const r0 = w.asyR0 || G.Aw; return 0.3 + 0.62 * clamp((r0 - w.asyR) / Math.max(0.5, r0 - ASYLUM.holeR), 0, 1); }
  if (w.state === 'asyOut') return 0.92 + 0.08 * clamp(w.t / 1.5, 0, 1); if (w.state === 'asyTop') return 1; return 0; }
/** can a man standing on the mat reach this climber's legs? */
export const lowOnWall = w => w.state === 'asyWall' && w.z - RING_Z < 24;

// ---------------- setup ----------------
export function setupAsylum(m) { const R = m.ring, c = R.center(); m.asy = { escapes: 0, falls: 0, firstClimb: false, hole: null };
  // everybody starts inside, spread round the ring facing the middle (every man for himself)
  const n = m.all.length, rad = R.apothem * 0.5;
  m.all.forEach((w, i) => { const a = -Math.PI * 0.75 + i / n * Math.PI * 2; w.x = c.x + Math.cos(a) * rad; w.y = c.y + Math.sin(a) * rad; w.z = RING_Z; w.dir = a + Math.PI; w.legal = true; w.grip = 100; w.setState('stand'); });
  m.banner('STEEL ASYLUM — CLIMB THE CAGE, OUT THROUGH THE DOME TO WIN', '#ffd23c'); }

// ---------------- start climbing ----------------
/** climb the wall nearest to w (from inside the ropes): steps through onto the apron and up the bars */
export function startAsyClimb(m, w) { const R = m.ring, G = asyGeo(R); if (w.area !== 'ring' || R.sd(w.x, w.y) < -0.75) return false; const c = R.nearestCorner(w.x, w.y); if (c.d < 1.5) return false;
  const e = R.nearestEdge(w.x, w.y); const sd = R.sd(w.x, w.y); const d = R.apronW - 0.4 - sd; // stand on the apron just inside the bars
  w.held && m.dropHeld && m.dropHeld(w); w.setState('asyWall', { wx0: w.x, wy0: w.y, wx1: w.x + e.n.x * d, wy1: w.y + e.n.y * d, asyE: e, grip: Math.max(w.grip ?? 100, 70) });
  w.dir = Math.atan2(e.n.y, e.n.x); m.sfx('cage', 0.7); if (!m.asy.firstClimb) { m.asy.firstClimb = true; m.banner('HE\'S CLIMBING THE STEEL ASYLUM!', '#ffd23c'); } else m.pop(w, 'CLIMBING!', '#ffd23c'); m.heat = clamp(m.heat + 0.06, 0, 1); m.progress(); return true; }

// ---------------- per-state update ----------------
export function asyUpdW(m, w) { switch (w.state) { case 'asyWall': return updWall(m, w); case 'asyDome': return updDome(m, w); case 'asyOut': return updOut(m, w); case 'asyFall': return updFall(m, w); case 'asyTop': return updTop(m, w); } }
const pressedClimb = w => !!(w.inp && w.inp.pressed && (w.inp.pressed.use || w.inp.pressed.run));
const btn = w => { const p = (w.inp && w.inp.pressed) || {}; return p.strong ? 3 : p.med ? 2 : p.weak ? 1 : 0; };
function updWall(m, w) { const G = asyGeo(m.ring), e = w.asyE;
  if (w.t < 0.35) { const k = w.t / 0.35; w.x = lerp(w.wx0, w.wx1, k); w.y = lerp(w.wy0, w.wy1, k); w.z = RING_Z + Math.sin(k * Math.PI) * 6 + k * 4; w.pose = getPose('climb'); return; }
  w.x = w.wx1; w.y = w.wy1; w.dir = Math.atan2(e.n.y, e.n.x); if (w.stunT > 0) { w.stunT -= 1 / 60; w.pose = getPose({ $: 'climb', fs: 150, bs: 160, fh: 30, fk: -60 }); return; }
  if (asyFight(m, w)) return;
  const sp = 6 * (0.6 + w.stam / 200) * (0.8 + w.S.speed / 250) * 1.6; w.z += sp / 60 + (pressedClimb(w) ? 1.5 : 0); // tap USE / RUN to climb faster
  const ph = Math.sin(w.t * 9); w.pose = getPose({ $: 'climb', fs: 140 + ph * 25, bs: 140 - ph * 25, fh: 55 + ph * 25, fk: -95, bh: -5 - ph * 20 });
  if (((w.inp && w.inp.pressed) || {}).pin && w.z - RING_Z < 14) { const p = m.ring.clampTo(w.x, w.y, -0.5); w.x = p.x; w.y = p.y; w.z = RING_Z; return w.setState('stand'); } // climb back down
  const hangZ = G.top() - ASYLUM.reach + 4; if (w.z >= hangZ) { const P = polar(G, w.x, w.y); w.z = hangZ; w.setState('asyDome', { asyTh: P.th, asyR: P.r, asyR0: P.r, over: 0.55, grip: Math.max(40, w.grip ?? 100) });
    m.pop(w, 'ONTO THE DOME!', '#ffd23c'); m.sfx('cage', 0.8); m.heat = clamp(m.heat + 0.1, 0, 1); m.emit({ type: 'crowd', kind: 'ooh' }); m.progress(); } }
/** hanging under the dome, hand over hand toward the hole */
function updDome(m, w) { const G = asyGeo(m.ring), A = ASYLUM; const th = w.asyTh;
  if (w.over > 0) { w.over -= 1 / 60; } // swinging from the wall onto the dome
  else if (w.stunT > 0) w.stunT -= 1 / 60;
  else if (!asyFight(m, w)) { const boost = pressedClimb(w) ? 0.09 : 0; const v = 0.36 * (0.7 + w.S.speed / 220) * (0.55 + w.stam / 220) * (w.grip < 25 ? 0.7 : 1); w.asyR = Math.max(A.holeR + 0.1, w.asyR - v / 60 - boost); }
  w.grip = Math.max(0, (w.grip ?? 100) - (4.2 + (100 - w.stam) / 40) / 60); w.stam = Math.max(0, w.stam - 0.6 / 60);
  const p = at(G, th, w.asyR); w.x = p.x; w.y = p.y; w.z = G.domeZ(th, w.asyR) - A.reach + (w.over > 0 ? -w.over * 10 : 0); w.dir = th + Math.PI;
  const ph = Math.sin(w.t * 6.5), sw = Math.sin(w.t * 2.3); w.pose = getPose({ $: 'celebrate', y: 20, t: -4 + sw * 4, fs: 168 + ph * 12, fe: ph > 0 ? 0 : 20, bs: 168 - ph * 12, be: ph > 0 ? 20 : 0, fh: 14 + sw * 22, fk: -14 - Math.abs(sw) * 16, bh: -8 - sw * 18, bk: -10 });
  if (((w.inp && w.inp.pressed) || {}).pin && w.over <= 0) return asyDrop(m, w, null, 'LETS GO!');
  if (w.grip <= 0) return asyDrop(m, w, null, 'LOSES HIS GRIP!');
  if (w.asyR <= A.holeR + 0.12 && w.over <= 0) { w.setState('asyOut', { asyTh: th, asyR: w.asyR }); m.asy.hole = w.id; m.banner(w.name.toUpperCase() + ' IS AT THE HOLE!', '#ffd23c'); m.heat = clamp(m.heat + 0.15, 0, 1); m.emit({ type: 'crowd', kind: 'pop' }); m.sfx('cage', 0.9); } }
/** at the hole: reach up through it, pull himself out and stand on top of the dome = the win */
function updOut(m, w) { const G = asyGeo(m.ring), A = ASYLUM, th = w.asyTh, D = 1.5 - clamp((w.S.speed - 50) / 400, -0.15, 0.15);
  const k = clamp(w.t / D, 0, 1), rr = lerp(w.asyR, A.holeR + 0.18, k), p = at(G, th, rr); w.x = p.x; w.y = p.y; w.dir = th + Math.PI;
  const zHang = G.domeZ(th, w.asyR) - A.reach, zTop = G.domeZ(th, A.holeR + 0.18) + 1;
  w.z = k < 0.35 ? zHang + (k / 0.35) * 8 : lerp(zHang + 8, zTop, (k - 0.35) / 0.65); w.asyAbove = k > 0.55;
  w.pose = k < 0.35 ? getPose({ $: 'celebrate', fs: 180, bs: 175, fh: 30, fk: -40 }) : k < 0.8 ? getPose({ $: 'climb', fs: 120, bs: 110, fh: 80, fk: -110 }) : getPose({ $: 'crouch', t: 20 });
  if (k >= 1) { m.asy.escapes++; m.highSpots += 2.5; m.sfx('cage'); m.emit({ type: 'shake', amt: 1.5 }); m.endMatch(w.team, ASY_METHOD, m.all.filter(o => o.team !== w.team), w); w.setState('asyTop', { asyTh: th, asyR: rr }); w.asyAbove = true; updTop(m, w); } }
/** the winner stands on top of the dome by the hole, arms raised */
function updTop(m, w) { const G = asyGeo(m.ring); const p = at(G, w.asyTh, w.asyR); w.x = p.x; w.y = p.y; w.z = G.domeZ(w.asyTh, w.asyR) + 1; w.asyAbove = true;
  w.pose = breathe(getPose(w.t % 2 < 1.2 ? 'celebrate' : 'taunt1'), w.t); }
/** dropping off the wall / dome to the mat */
function updFall(m, w) { w.vz = (w.vz || 0) - GRAV / 60; w.z += w.vz / 60; const k = clamp(w.t / 0.5, 0, 1); w.x = lerp(w.fx0, w.fx1, k); w.y = lerp(w.fy0, w.fy1, k);
  w.pose = getPose({ $: 'reel', r: -30 - k * 50, fs: 150, bs: 120, fh: 40, bh: -30 });
  if (w.z <= RING_Z) { const h = w.fallH || 30; w.z = RING_Z; w.x = w.fx1; w.y = w.fy1; w.vz = 0; w.asyAbove = false;
    m.hurt(w, w.fallBy || null, 'body', 3 + h * 0.11); m.impact(w, 1, { h, src: 'asylum-fall' }); if (h > 40) m.emit({ type: 'shake', amt: Math.min(4, h / 30) }); m.heat = clamp(m.heat + h / 900, 0, 1); m.highSpots += h / 90; m.asy.falls++;
    if (h > 50) m.emit({ type: 'crowd', kind: 'ooh' }); w.setState('down', { downT: 1.1 + h / 55 + w.dmgRatio(), downFace: 'up', fall: 0.4 }); w.fallBy = null; m.progress(); } }

/** knock / pull a climber off: he drops to the mat inside the ring */
export function asyDrop(m, w, by, text) { const R = m.ring, h = Math.max(0, w.z - RING_Z); if (m.asy && m.asy.hole === w.id) m.asy.hole = null;
  const c = R.center(); let tx = w.x, ty = w.y; const P = R.clampTo(tx, ty, -0.7); tx = P.x; ty = P.y; if (w.state === 'asyWall') { tx = lerp(tx, c.x, 0.08); ty = lerp(ty, c.y, 0.08); }
  w.setState('asyFall', { fx0: w.x, fy0: w.y, fx1: tx, fy1: ty, vz: 40, fallH: h, fallBy: by, stunT: 0, over: 0 }); w.asyAbove = false; w.grip = Math.min(100, (w.grip ?? 100) + 40);
  if (text) m.pop(w, text, h > 60 ? '#ffd23c' : '#fff'); if (h > 60) m.banner(by ? 'KNOCKED OFF THE STEEL ASYLUM!' : 'HE FALLS FROM THE DOME!', '#ffd23c'); m.sfx('cage', 0.8); return true; }

// ---------------- fights on the structure ----------------
/** climbers in reach of w: on the wall / dome, close in the plane and in height */
function climberInReach(m, w, maxD = 1.5, maxDz = 34) { let best = null, bd = maxD; for (const o of m.oppsOf(w)) { if (!['asyWall', 'asyDome', 'asyOut'].includes(o.state) || o.state === 'asyWall' && o.t < 0.35) continue; const d = dist(w.x, w.y, o.x, o.y); if (d < bd && Math.abs(o.z - w.z) < maxDz) { bd = d; best = o; } } return best; }
/** strike / leg-pull from the wall or the dome. Returns true if w spent the frame on it. */
function asyFight(m, w) { const b = btn(w), use = w.inp && w.inp.pressed && w.inp.pressed.use; if (!b && !use) return false;
  if (b) { const t = climberInReach(m, w, 1.45, 30); if (!t) return false; hitClimber(m, w, t, b); return true; }
  // USE: yank the legs of a man hanging above me (I'm below on the wall / dome)
  const t = climberInReach(m, w, 1.5, 70); if (t && t.z > w.z + 10) { t.stunT = 0; m.pop(w, 'PULLS HIS LEGS!', '#ffd23c'); m.sfx('hit', 0.6); m.heat = clamp(m.heat + 0.08, 0, 1); asyDrop(m, t, w, 'DRAGGED DOWN!'); return true; } return false; }
/** a strike landing on a climber. From the mat only a low climber can be hit; up on the structure a hit can break his grip. */
function hitClimber(m, w, t, b) { m.hurt(t, w, b >= 2 ? 'head' : 'body', 3 + b * 1.6); m.sfx(b >= 3 ? 'kick' : 'hit', 0.9); m.emit({ type: 'spark', x: t.x, y: t.y, z: t.z + 34 }); w.stats.strikes++;
  if (w.state === 'asyWall' || w.state === 'asyDome') w.pose = getPose({ $: 'celebrate', fs: 90, fe: 0 });
  const p = clamp(0.22 + b * 0.09 + (100 - (t.grip ?? 100)) / 260 + t.dmgRatio() * 0.3 + (w.S.power - t.S.power) / 400 + (m.urgency() * 0.1), 0.15, 0.85);
  if (t.state === 'asyOut' && t.t < 0.9) return asyDrop(m, t, w, 'PULLED BACK IN!');
  if (lowOnWall(t) || chance(p)) return asyDrop(m, t, w, t.state === 'asyWall' ? 'KNOCKED OFF!' : 'KNOCKED OFF THE DOME!');
  t.grip = Math.max(0, (t.grip ?? 100) - 18 - b * 4); t.stunT = 0.55; m.pop(t, 'HANGS ON!', '#fff'); }

// ---------------- hooks from Match ----------------
/** Match.useAction: pull a climber off the wall (from the mat) or start climbing. Returns true if it handled the press. */
export function asyUse(m, w) { if (w.held) return false;
  const low = m.oppsOf(w).filter(o => (lowOnWall(o) && o.t >= 0.35) || (o.state === 'asyWall' && o.t < 0.35)).find(o => dist(w.x, w.y, o.x, o.y) < 1.9);
  if (low) { w.stats.moves.add('pullDown'); m.pop(w, 'PULLS HIM DOWN!', '#ffd23c'); m.heat = clamp(m.heat + 0.06, 0, 1); asyDrop(m, low, w, 'PULLED DOWN!'); w.dir = Math.atan2(low.y - w.y, low.x - w.x); m.emit({ type: 'crowd', kind: 'ooh' }); return true; }
  return startAsyClimb(m, w); }
/** Match.strikeHit: a strike from the mat at a climber low on the wall knocks him off. Returns true if it hit a climber. */
export function asyStrike(m, w, k) { const f = w.fv(), reach = (k.a && k.a.reach) || 1.2; let tgt = null, bd = reach + 0.6;
  for (const o of m.oppsOf(w)) { if (!lowOnWall(o)) continue; const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy); if (d < bd && (dx * f.x + dy * f.y) / (d || 1) > 0.3) { bd = d; tgt = o; } }
  // only when no one on the mat is closer in front of him
  if (!tgt) return false; for (const o of m.oppsOf(w)) { if (ASY_STATES.includes(o.state)) continue; const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy); if (d < bd && (dx * f.x + dy * f.y) / (d || 1) > 0.45) return false; }
  hitClimber(m, w, tgt, 2); return true; }
