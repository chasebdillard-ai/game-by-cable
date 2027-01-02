// Punjabi Prison (match type 'punjabi', owner 2027-01-01): two bamboo cages, one inside the other.
//  • INNER cage: four bamboo walls standing on the edge of the apron, ~16 ft above the apron, with a door in the middle of every
//    side and a referee stationed outside each door.
//  • OUTER cage: a bigger, roofless OCTAGONAL bamboo wall standing on the arena floor, ~20 ft tall, no doors, topped with
//    sharpened bamboo spikes. Between the two cages there is open floor where the fight spills over (weapons, straps).
//  • The ONLY way to win: get out of BOTH cages and be the first whose feet touch the arena floor outside. No pinfalls, no
//    submissions, no count-outs, no DQs.
//  • Doors: a wrestler inside can ask the referee at a door to unlock it. It stays open for 60 seconds (countdown over the door);
//    when the time runs out the referee shuts and padlocks it for the rest of the match. Each door opens once.
//  • Climbing: up the inner cage and over the top (any side, doors or no doors) and down the outside; then up the outer wall, over
//    the spikes and down the outside to the floor. Opponents pull climbers down, knock them off, climb after them and fight up
//    there, yank their legs, drag them back through a door.
// The Match calls in here from a few one-line hooks (constructor, step, updW, useAction, strikeHit, ctrlStand). Drawing:
// render/punjabi-prison.js. CPU: ai/punjabi-ai.js. DOM-free (tests run in Node).
import { clamp, lerp, chance, dist } from './util.js';
import { RING_Z } from './ring.js';
import { getPose, breathe } from '../render/sprite.js';

/** Shape of the structures (owner's reference photos, never committed). Heights in screen px at the game's sprite scale (~7 px per
 *  foot: a 6 ft 2 man stands ~44 px, his raised hands reach 54 px), floor distances in world units.
 *  innerH = inner wall top above the APRON (16 ft); outerH = outer wall top rail above the FLOOR (20 ft); spikeH = sharpened
 *  pole tips above the top rail; gap = open floor between the apron edge and the outer wall's long sides (owner 2027-01-01: outer
 *  wall pulled out evenly on every side for more room between the cages, 2.85 → 4.3); chamfer = length of
 *  the outer octagon's short diagonal sides as a fraction of its long sides (the photos' stretched octagon that follows the ring);
 *  doorW = door opening along the side (world units), doorH = door height as a fraction of innerH; doorTime = seconds a door
 *  stays open; innerBays / outerBays = pole bays per wall (poles ~1 m apart, doubled poles at the joints); rungs = horizontal
 *  bamboo rails up each wall (crossbars ~1.5 ft apart like the photos). */
export const PUNJABI = { innerH: 112, outerH: 140, spikeH: 13, gap: 4.3, chamfer: 0.45, doorW: 1.7, doorH: 0.66, doorTime: 60,
  innerBays: 11, outerBaysLong: 10, outerBaysDiag: 3, innerRungs: 10, outerRungs: 12, reach: 54 };
export const PJ_STATES = ['pjAsk', 'pjDoor', 'pjIn', 'pjOverIn', 'pjDownIn', 'pjOut', 'pjSpikes', 'pjDownOut', 'pjFall', 'pjWin'];
export const PJ_MIN = 2, PJ_MAX = 4;
export const PJ_METHOD = 'Escaped the Punjabi Prison';
const GRAV = 620;
const DT = 1 / 60;
/** inner climb: inside face (pjIn) → over the top (pjOverIn) → down the outside (pjDownIn). Outer: pjOut → pjSpikes → pjDownOut */
const INNER = ['pjIn', 'pjOverIn', 'pjDownIn'], OUTER = ['pjOut', 'pjSpikes', 'pjDownOut'];

/** the match always uses a four-sided single ring (the inner cage is four-sided) */
export function punjabiCfg(cfg) { if (!cfg || !cfg.rules || cfg.rules.type !== 'punjabi') return cfg; return Object.assign({}, cfg, { arena: Object.assign({}, cfg.arena || {}, { sides: 4, double: false }) }); }

// ---------------- geometry ----------------
/** cached geometry: inner wall line (apothem Aw, the apron edge), the outer octagon (8 half-planes, vertices), doors */
export function pjGeo(R) { if (R._pj) return R._pj; const c = R.center(), P = PUNJABI;
  const Aw = R.apothem + R.apronW - 0.05; // inner wall on the apron edge
  const Af = Aw + P.gap, s = Af / (1 + Math.SQRT2 * P.chamfer), Ad = (Af + s) / Math.SQRT2; // long sides at Af, short diagonals at Ad
  const planes = []; R.edges.forEach((e, i) => { planes.push({ n: { x: e.n.x, y: e.n.y }, d: Af, long: true, edge: i }); const cd = R.cornerDir((i + 1) % R.verts.length); planes.push({ n: cd, d: Ad, long: false, corner: (i + 1) % R.verts.length }); });
  planes.sort((a, b) => Math.atan2(a.n.y, a.n.x) - Math.atan2(b.n.y, b.n.x));
  const verts = planes.map((p, i) => { const q = planes[(i + 1) % planes.length]; const det = p.n.x * q.n.y - p.n.y * q.n.x; return { x: c.x + (p.d * q.n.y - q.d * p.n.y) / det, y: c.y + (q.d * p.n.x - p.d * q.n.x) / det }; });
  const sides = planes.map((p, i) => ({ a: verts[(i + planes.length - 1) % planes.length], b: verts[i], n: p.n, d: p.d, long: p.long, i }));
  /** signed distance to the outer wall (negative = inside) and the side it is nearest to */
  const octSd = (x, y) => { let best = -1e9; for (const p of planes) best = Math.max(best, (x - c.x) * p.n.x + (y - c.y) * p.n.y - p.d); return best; };
  const octSide = (x, y) => { let best = null, bv = -1e9; for (const sd of sides) { const v = (x - c.x) * sd.n.x + (y - c.y) * sd.n.y - sd.d; if (v > bv) { bv = v; best = sd; } } return best; };
  const innerTop = () => RING_Z + P.innerH, outerTop = () => P.outerH;
  const doors = R.edges.map((e, i) => { const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2, k = Aw - R.apothem; const sx = e.n.x - e.n.y, sy = e.n.x + e.n.y;
    const name = (sy > 0 ? 'FRONT' : 'BACK') + (sx > 0 ? '-RIGHT' : '-LEFT');
    return { i, e, n: e.n, t: { x: e.tx, y: e.ty }, x: mx + e.n.x * k, y: my + e.n.y * k, name }; });
  return (R._pj = { c, Aw, Af, Ad, s, planes, verts, sides, octSd, octSide, innerTop, outerTop, doors }); }

/** which enclosure a wrestler is in: 'in' (ring / inner cage), 'mid' (floor between the cages), 'out' (escaped) */
export function pjZone(m, w) { if (w.pjOut) return 'out'; const st = w.state;
  if (st === 'pjIn' || st === 'pjOverIn' || st === 'pjAsk') return 'in'; if (st === 'pjDoor') return w.t < 0.7 ? 'in' : 'mid';
  if (st === 'pjDownIn' || OUTER.includes(st)) return 'mid'; if (st === 'pjFall') return w.fallZone || 'mid';
  return w.pjMid || m.ring.area(w.x, w.y) === 'floor' ? 'mid' : 'in'; }
/** how far along the escape: 0 in the ring … 0.5 out of the inner cage … 1 out */
export function pjProgress(m, w) { const G = pjGeo(m.ring), P = PUNJABI, st = w.state;
  if (w.pjOut || st === 'pjWin') return 1;
  if (st === 'pjIn') return 0.3 * clamp((w.z - RING_Z) / P.innerH, 0, 1); if (st === 'pjOverIn') return 0.32; if (st === 'pjDownIn') return 0.35 + 0.1 * clamp(1 - w.z / G.innerTop(), 0, 1);
  if (st === 'pjAsk') return 0.1; if (st === 'pjDoor') return 0.2 + 0.25 * clamp(w.t / 1.3, 0, 1);
  if (st === 'pjOut') return 0.5 + 0.3 * clamp(w.z / P.outerH, 0, 1); if (st === 'pjSpikes') return 0.85; if (st === 'pjDownOut') return 0.9 + 0.1 * clamp(1 - w.z / P.outerH, 0, 1);
  return pjZone(m, w) === 'mid' ? 0.5 : 0; }
/** can a man standing on the ground reach this climber's legs? */
export const lowClimber = w => (w.state === 'pjIn' && w.t >= 0.35 && w.z - RING_Z < 26) || (w.state === 'pjOut' && w.t >= 0.35 && w.z < 28) || (w.state === 'pjDownIn' && w.z < 34);

// ---------------- setup ----------------
export function setupPunjabi(m) { const R = m.ring, G = pjGeo(R), c = G.c;
  // the floor runs past the outer wall so the crowd, barricades, desk and the podium sit outside it
  const need = G.Af + 3.1 - R.apothem; if (need > R.floorW) { R.floorW = need; R.floor = R.offset(R.floorW); }
  m.pj = { doors: G.doors.map(d => ({ i: d.i, name: d.name, state: 'closed', t: 0, by: null, used: false, through: 0,
    ref: { x: d.x + d.n.x * 0.95 + d.t.x * (PUNJABI.doorW / 2 + 0.55), y: d.y + d.n.y * 0.95 + d.t.y * (PUNJABI.doorW / 2 + 0.55), z: 0, face: 1, pose: getPose('idle'), t: 0, say: '', sayT: 0, state: 'door' } })),
    escapesInner: 0, falls: 0, climbsOuter: 0, doorUses: 0, firstOut: null, winBy: null, how: {},
    deskOff: G.Af + 1.7 - R.apothem, podOff: G.Af + 1.2 - R.apothem }; // renderer: the desk and the title podium stand outside the outer wall
  for (const d of m.pj.doors) { const D = G.doors[d.i]; d.ref.dir = Math.atan2(D.y - d.ref.y, D.x - d.ref.x); d.ref.face = Math.cos(d.ref.dir) - Math.sin(d.ref.dir) >= 0 ? 1 : -1; }
  // everybody starts inside the inner cage, spread round the ring (every man for himself)
  const n = m.all.length, rad = R.apothem * 0.5; m.all.forEach((w, i) => { const a = -Math.PI * 0.75 + i / n * Math.PI * 2; w.x = c.x + Math.cos(a) * rad; w.y = c.y + Math.sin(a) * rad; w.z = RING_Z; w.dir = a + Math.PI; w.legal = true; w.setState('stand'); });
  // weapons between the cages: bamboo sticks and leather straps (a strap thrown over the outer wall speeds a climb)
  const mid = (G.Af + G.Aw) / 2, longS = G.sides.filter(q => q.long);
  const side = (k, u, type, skin) => { const S = longS[k % longS.length]; const x = lerp(S.a.x, S.b.x, u) - S.n.x * (S.d - mid), y = lerp(S.a.y, S.b.y, u) - S.n.y * (S.d - mid); const o = m.addObj(type, x, y); o.z = 0; o.skin = skin; o.dir = Math.atan2(S.b.y - S.a.y, S.b.x - S.a.x); return o; };
  side(0, 0.3, 'tube', 'bamboo'); side(2, 0.65, 'tube', 'bamboo'); side(1, 0.35, 'tube', 'strap'); side(3, 0.6, 'tube', 'strap');
  m.banner('PUNJABI PRISON — ESCAPE BOTH BAMBOO CAGES TO WIN', '#ffd23c'); }

/** the weapons the Punjabi Prison puts between the cages (they never shatter like a light tube) */
export const pjProp = o => !!o && (o.skin === 'bamboo' || o.skin === 'strap');

// ---------------- every frame ----------------
/** Match.step: doors (unlock, countdown, lock), door referees, keep the floor fight between the two cages */
export function updPunjabi(m) { const P = m.pj; if (!P) return; const R = m.ring, G = pjGeo(R);
  for (const d of P.doors) { const rf = d.ref; rf.t += DT; if (rf.sayT > 0) rf.sayT -= DT;
    if (d.state === 'unlocking') { d.t -= DT; rf.pose = getPose({ $: 'crouch', fs: 95, fe: 10, bs: 80, be: 20 }); if (d.t <= 0) { d.state = 'open'; d.t = PUNJABI.doorTime; m.sfx('cage', 0.7); m.emit({ type: 'crowd', kind: 'pop' }); m.banner('THE ' + d.name + ' DOOR IS OPEN — 60 SECONDS!', '#ffd23c'); rf.say = 'GO!'; rf.sayT = 1.2; } }
    else if (d.state === 'open') { if (m.phase === 'fight') d.t -= DT; if (d.t <= 10 && Math.ceil(d.t) !== Math.ceil(d.t + DT) && d.t > 0) m.sfx('menu', 0.5);
      const busy = m.all.some(w => w.state === 'pjDoor' && w.pjDoorI === d.i);
      if (d.t <= 0 && !busy) { d.state = 'locked'; d.t = 0; m.sfx('cage', 0.9); rf.say = 'LOCKED!'; rf.sayT = 1.6; m.banner(d.through ? 'THE ' + d.name + ' DOOR IS SHUT AND LOCKED' : 'TIME\'S UP — THE ' + d.name + ' DOOR IS LOCKED FOR GOOD!', '#ffd23c'); m.emit({ type: 'crowd', kind: d.through ? 'ooh' : 'boo' }); }
      rf.pose = breathe(getPose(d.t < 10 && Math.floor(d.t * 2) % 2 ? 'reach' : 'idle'), rf.t); }
    else rf.pose = breathe(getPose(d.state === 'locked' ? 'stance' : 'idle'), rf.t + d.i); }
  if (m.phase !== 'fight') return;
  // the floor fight stays between the apron (the inner cage's walls) and the outer wall; objects too
  const inLim = R.apronW + 0.6, outLim = -0.5;
  for (const w of m.all) { if (w.hidden || w.pjOut || PJ_STATES.includes(w.state) || !(w.pjMid || R.area(w.x, w.y) === 'floor')) continue; if (!w.pjMid) { w.pjMid = true; m.pj.escapesInner++; (m.pj.how || (m.pj.how = {}))[w.id] = 'other'; } bound(R, G, w, inLim, outLim); }
  for (const o of m.objects) { if (o.state === 'held' || R.area(o.x, o.y) !== 'floor') continue; bound(R, G, o, inLim, -0.45); } }
function bound(R, G, p, inLim, outLim) { for (let it = 0; it < 3; it++) { const sd = R.sd(p.x, p.y); if (sd < inLim) { const e = R.nearestEdge(p.x, p.y); p.x += e.n.x * (inLim - sd); p.y += e.n.y * (inLim - sd); }
    const os = G.octSd(p.x, p.y); if (os > outLim) { const S = G.octSide(p.x, p.y); p.x -= S.n.x * (os - outLim); p.y -= S.n.y * (os - outLim); } } }

// ---------------- doors ----------------
/** the door a man standing inside the ring is at (in front of it, inside the ropes), or null */
export function doorAt(m, w, slack = 0.3) { const R = m.ring, G = pjGeo(R); if (R.area(w.x, w.y) !== 'ring' || R.sd(w.x, w.y) < -1.45) return null;
  for (const D of G.doors) { const along = (w.x - D.x) * D.t.x + (w.y - D.y) * D.t.y, across = (w.x - D.x) * D.n.x + (w.y - D.y) * D.n.y; if (Math.abs(along) < PUNJABI.doorW / 2 + slack && across < 0 && across > -(R.apronW + 1.5)) return m.pj.doors[D.i]; } return null; }
/** ask the referee at this door to unlock it */
function askRef(m, w, d) { const D = pjGeo(m.ring).doors[d.i]; d.state = 'unlocking'; d.t = 0.9; d.by = w.id; d.used = true; w.setState('pjAsk'); w.dir = Math.atan2(D.n.y, D.n.x);
  m.pop(w, 'OPEN THE DOOR!', '#ffd23c'); d.ref.say = 'OK!'; d.ref.sayT = 1; m.sfx('cage', 0.5); m.heat = clamp(m.heat + 0.05, 0, 1); m.progress && m.progress(); return true; }
/** through an open door: across the apron, out the doorway and down onto the floor between the cages */
function startDoor(m, w, d) { if (m.all.some(o => o !== w && o.state === 'pjDoor' && o.pjDoorI === d.i)) return false; const D = pjGeo(m.ring).doors[d.i];
  w.held && m.dropHeld && m.dropHeld(w); const along = clamp((w.x - D.x) * D.t.x + (w.y - D.y) * D.t.y, -0.35, 0.35);
  w.setState('pjDoor', { pjDoorI: d.i, dx0: w.x, dy0: w.y, dx1: D.x + D.t.x * along, dy1: D.y + D.t.y * along, dx2: D.x + D.t.x * along + D.n.x * 1.0, dy2: D.y + D.t.y * along + D.n.y * 1.0 }); w.dir = Math.atan2(D.n.y, D.n.x);
  m.pop(w, 'THROUGH THE DOOR!', '#ffd23c'); m.sfx('cage', 0.7); m.heat = clamp(m.heat + 0.08, 0, 1); return true; }
function updAsk(m, w) { w.pose = getPose(w.t < 0.5 ? { $: 'reach', fs: 60, fe: 0 } : 'taunt1'); if (w.t > 0.8) w.setState('stand'); }
function updDoor(m, w) { const D = 1.3, k = clamp(w.t / D, 0, 1), d = m.pj.doors[w.pjDoorI];
  if (k < 0.55) { const u = k / 0.55; w.x = lerp(w.dx0, w.dx1, u); w.y = lerp(w.dy0, w.dy1, u); w.z = RING_Z; w.walkPh += DT * 9; w.pose = getPose({ $: 'crouch', t: 25, fs: 60, bs: 50 }); }
  else { const u = (k - 0.55) / 0.45; w.x = lerp(w.dx1, w.dx2, u); w.y = lerp(w.dy1, w.dy2, u); w.z = RING_Z * (1 - u) + Math.sin(u * Math.PI) * 5; w.pose = getPose('climb'); }
  if (k >= 1) { w.z = 0; w.x = w.dx2; w.y = w.dy2; d.through++; m.pj.doorUses++; outOfInner(m, w, 'door'); w.setState('stand'); } }
/** he's out of the inner cage (door or over the top) */
function outOfInner(m, w, how) { if (w.pjMid) return; w.pjMid = true; m.pj.escapesInner++; (m.pj.how || (m.pj.how = {}))[w.id] = how; if (!m.pj.firstOut) { m.pj.firstOut = w.id; m.banner(w.name.toUpperCase() + (how === 'door' ? ' IS OUT THROUGH THE DOOR!' : ' IS OVER THE INNER CAGE!'), '#ffd23c'); } else m.pop(w, 'OUT OF THE INNER CAGE!', '#ffd23c');
  m.heat = clamp(m.heat + 0.1, 0, 1); m.emit({ type: 'crowd', kind: 'pop' }); m.progress && m.progress(); }

// ---------------- climbing ----------------
/** climb the inner cage from inside the ropes (any side, away from the corners; a door that is open or opening is not climbed) */
function startClimbIn(m, w) { const R = m.ring; const e = R.nearestEdge(w.x, w.y), sd = R.sd(w.x, w.y); const d = R.apronW - 0.4 - sd;
  w.held && m.dropHeld && m.dropHeld(w); w.setState('pjIn', { wx0: w.x, wy0: w.y, wx1: w.x + e.n.x * d, wy1: w.y + e.n.y * d, pjE: e.i, stunT: 0 }); w.dir = Math.atan2(e.n.y, e.n.x);
  m.sfx('cage', 0.6); m.pop(w, 'CLIMBING THE BAMBOO!', '#ffd23c'); m.heat = clamp(m.heat + 0.05, 0, 1); m.progress && m.progress(); return true; }
/** climb the outer wall from the floor between the cages */
function startClimbOut(m, w) { const G = pjGeo(m.ring), S = G.octSide(w.x, w.y), os = G.octSd(w.x, w.y); const d = -0.4 - os;
  let strap = 0; if (w.held) { if (w.held.skin === 'strap') { const o = w.held; const i = m.objects.indexOf(o); if (i >= 0) m.objects.splice(i, 1); w.held = null; strap = 1; m.pop(w, 'STRAP OVER THE TOP!', '#ffd23c'); } else m.dropHeld && m.dropHeld(w); }
  w.setState('pjOut', { wx0: w.x, wy0: w.y, wx1: w.x + S.n.x * d, wy1: w.y + S.n.y * d, pjS: S.i, pjStrap: strap, stunT: 0 }); w.dir = Math.atan2(S.n.y, S.n.x);
  m.pj.climbsOuter++; m.sfx('cage', 0.6); if (!strap) m.pop(w, 'UP THE OUTER WALL!', '#ffd23c'); m.heat = clamp(m.heat + 0.07, 0, 1); m.progress && m.progress(); return true; }
const pressedClimb = w => !!(w.inp && w.inp.pressed && (w.inp.pressed.use || w.inp.pressed.run));
const btn = w => { const p = (w.inp && w.inp.pressed) || {}; return p.strong ? 3 : p.med ? 2 : p.weak ? 1 : 0; };
const climbSp = w => 13 * (0.6 + w.stam / 200) * (0.8 + w.S.speed / 250) * (w.dmgRatio() > 0.6 ? 0.8 : 1);
const climbPose = (w, k = 1) => { const ph = Math.sin(w.t * 9 * k); return getPose({ $: 'climb', fs: 140 + ph * 25, bs: 140 - ph * 25, fh: 55 + ph * 25, fk: -95, bh: -5 - ph * 20 }); };

export function pjUpdW(m, w) { switch (w.state) { case 'pjAsk': return updAsk(m, w); case 'pjDoor': return updDoor(m, w); case 'pjIn': return updIn(m, w); case 'pjOverIn': return updOverIn(m, w); case 'pjDownIn': return updDownIn(m, w);
  case 'pjOut': return updOut(m, w); case 'pjSpikes': return updSpikes(m, w); case 'pjDownOut': return updDownOut(m, w); case 'pjFall': return updFall(m, w); case 'pjWin': return updWin(m, w); } }
function updIn(m, w) { const P = PUNJABI, e = m.ring.edges[w.pjE];
  if (w.t < 0.35) { const k = w.t / 0.35; w.x = lerp(w.wx0, w.wx1, k); w.y = lerp(w.wy0, w.wy1, k); w.z = RING_Z + Math.sin(k * Math.PI) * 6 + k * 4; w.pose = getPose('climb'); return; }
  w.x = w.wx1; w.y = w.wy1; w.dir = Math.atan2(e.n.y, e.n.x); if (w.stunT > 0) { w.stunT -= DT; w.pose = getPose({ $: 'climb', fs: 150, bs: 160, fh: 30, fk: -60 }); return; }
  if (fight(m, w)) return;
  w.z += climbSp(w) / 60 + (pressedClimb(w) ? 2 : 0); w.stam = Math.max(0, w.stam - 0.5 / 60); w.pose = climbPose(w);
  if (((w.inp && w.inp.pressed) || {}).pin && w.z - RING_Z < 16) { const p = m.ring.clampTo(w.x, w.y, -0.5); w.x = p.x; w.y = p.y; w.z = RING_Z; return w.setState('stand'); } // climb back down
  const top = RING_Z + P.innerH - P.reach + 6; if (w.z >= top) { w.z = top; w.setState('pjOverIn', { pjE: w.pjE, ox0: w.x, oy0: w.y }); m.pop(w, 'AT THE TOP!', '#ffd23c'); m.sfx('cage', 0.7); m.emit({ type: 'crowd', kind: 'ooh' }); m.heat = clamp(m.heat + 0.06, 0, 1); } }
/** over the top of the inner cage: swing a leg over, straddle, drop to the outside face */
function updOverIn(m, w) { const P = PUNJABI, e = m.ring.edges[w.pjE], D = 1.05 - clamp((w.S.speed - 50) / 400, -0.12, 0.12); const k = clamp(w.t / D, 0, 1);
  if (w.stunT > 0) { w.stunT -= DT; w.pose = getPose({ $: 'climb', fs: 160, bs: 160, fh: 40, fk: -40 }); w.t -= DT; return; }
  if (k < 0.5 && fight(m, w)) return;
  const top = RING_Z + P.innerH, o = lerp(-0.4, 0.45, k); const sd0 = m.ring.apronW - 0.05; w.x = w.ox0 + e.n.x * (o + 0.4); w.y = w.oy0 + e.n.y * (o + 0.4);
  w.z = k < 0.5 ? lerp(top - P.reach + 6, top - 24, k / 0.5) : lerp(top - 24, top - P.reach + 2, (k - 0.5) / 0.5); w.dir = Math.atan2(e.n.y, e.n.x) + (k > 0.5 ? Math.PI : 0);
  w.pose = k < 0.5 ? getPose({ $: 'climb', fs: 170, bs: 120, fh: 95, fk: -20, bh: 10 }) : getPose({ $: 'climb', fs: 120, bs: 150, fh: -20, fk: -60, bh: 80 });
  void sd0; if (k >= 1) { w.setState('pjDownIn', { pjE: w.pjE, dx: w.x, dy: w.y }); m.pop(w, 'OVER THE TOP!', '#ffd23c'); } }
/** down the outside of the inner cage to the floor (jumps the last few feet) */
function updDownIn(m, w) { const e = m.ring.edges[w.pjE]; w.x = w.dx; w.y = w.dy; w.dir = Math.atan2(-e.n.y, -e.n.x);
  if (w.stunT > 0) { w.stunT -= DT; return; } if (fight(m, w)) return;
  if (w.z > 30) { w.z -= (26 + w.S.speed / 8) / 60 + (pressedClimb(w) ? 2 : 0); w.pose = climbPose(w, 1.2); return; }
  // drop to the floor
  w.vz = (w.vz || 0) - GRAV / 60; w.z = Math.max(0, w.z + w.vz / 60); w.pose = getPose({ $: 'crouch', t: 10 });
  if (w.z <= 0) { w.z = 0; w.vz = 0; const p = { x: w.x + e.n.x * 0.35, y: w.y + e.n.y * 0.35 }; w.x = p.x; w.y = p.y; m.impact(w, 0.5, { src: 'pj-jump' }); outOfInner(m, w, 'top'); w.setState('stand'); } }
/** up the inside face of the outer wall */
function updOut(m, w) { const P = PUNJABI, S = pjGeo(m.ring).sides[w.pjS];
  if (w.t < 0.35) { const k = w.t / 0.35; w.x = lerp(w.wx0, w.wx1, k); w.y = lerp(w.wy0, w.wy1, k); w.z = Math.sin(k * Math.PI) * 6 + k * 5; w.pose = getPose('climb'); return; }
  w.x = w.wx1; w.y = w.wy1; w.dir = Math.atan2(S.n.y, S.n.x); if (w.stunT > 0) { w.stunT -= DT; w.pose = getPose({ $: 'climb', fs: 150, bs: 160, fh: 30, fk: -60 }); return; }
  if (fight(m, w)) return;
  w.z += climbSp(w) * (w.pjStrap ? 1.55 : 1) * 0.95 / 60 + (pressedClimb(w) ? 2 : 0); w.stam = Math.max(0, w.stam - 0.55 / 60); w.pose = w.pjStrap ? getPose({ $: 'climb', fs: 175, bs: 170, fh: 50 + Math.sin(w.t * 8) * 25, fk: -90 }) : climbPose(w);
  if (((w.inp && w.inp.pressed) || {}).pin && w.z < 16) { w.z = 0; return w.setState('stand'); }
  const top = P.outerH - P.reach + 8; if (w.z >= top) { w.z = top; w.setState('pjSpikes', { pjS: w.pjS, ox0: w.x, oy0: w.y, pjStrap: w.pjStrap }); m.banner(w.name.toUpperCase() + ' IS AT THE TOP OF THE OUTER WALL!', '#ffd23c'); m.sfx('cage', 0.8); m.emit({ type: 'crowd', kind: 'ooh' }); m.heat = clamp(m.heat + 0.12, 0, 1); m.progress && m.progress(); } }
/** over the spikes: slow and careful, the most dangerous place in the match */
function updSpikes(m, w) { const P = PUNJABI, S = pjGeo(m.ring).sides[w.pjS], D = 1.8 - clamp((w.S.speed - 50) / 300, -0.2, 0.2); const k = clamp(w.t / D, 0, 1);
  if (w.stunT > 0) { w.stunT -= DT; w.t -= DT; w.pose = getPose({ $: 'climb', fs: 165, bs: 165, fh: 40, fk: -40 }); return; }
  if (k < 0.6 && fight(m, w)) return;
  const top = P.outerH + P.spikeH * 0.5, o = lerp(-0.4, 0.45, k); w.x = w.ox0 + S.n.x * (o + 0.4); w.y = w.oy0 + S.n.y * (o + 0.4);
  w.z = k < 0.5 ? lerp(P.outerH - P.reach + 8, top - 20, k / 0.5) : lerp(top - 20, P.outerH - P.reach + 2, (k - 0.5) / 0.5); w.dir = Math.atan2(S.n.y, S.n.x) + (k > 0.5 ? Math.PI : 0);
  w.pose = k < 0.5 ? getPose({ $: 'climb', fs: 170, bs: 125, fh: 90 + Math.sin(w.t * 5) * 6, fk: -25, bh: 10 }) : getPose({ $: 'climb', fs: 125, bs: 155, fh: -20, fk: -60, bh: 85 });
  if (k >= 1) { w.setState('pjDownOut', { pjS: w.pjS, dx: w.x, dy: w.y }); m.banner(w.name.toUpperCase() + ' IS OVER THE SPIKES!', '#ffd23c'); m.emit({ type: 'crowd', kind: 'pop' }); m.heat = clamp(m.heat + 0.12, 0, 1); } }
/** down the outside of the outer wall: climbs down, then drops; feet on the arena floor = the win */
function updDownOut(m, w) { const S = pjGeo(m.ring).sides[w.pjS]; w.x = w.dx; w.y = w.dy; w.dir = Math.atan2(-S.n.y, -S.n.x);
  if (w.z > 46) { w.z -= (30 + w.S.speed / 8) / 60 + (pressedClimb(w) ? 2 : 0); w.pose = climbPose(w, 1.2); return; }
  w.vz = (w.vz || 0) - GRAV / 60; w.z = Math.max(0, w.z + w.vz / 60); w.pose = getPose({ $: 'crouch', t: 8, fs: 40, bs: 40 });
  if (w.z <= 0) { w.z = 0; w.vz = 0; w.x += S.n.x * 0.5; w.y += S.n.y * 0.5; w.pjOut = true; m.impact(w, 0.6, { src: 'pj-escape' }); m.highSpots += 2.5; m.sfx('cage'); m.emit({ type: 'shake', amt: 1.2 });
    const losers = m.all.filter(o => o.team !== w.team); m.pj.winBy = w.id; m.endMatch(w.team, PJ_METHOD, losers, w); w.setState('pjWin'); updWin(m, w); } }
function updWin(m, w) { w.z = 0; w.pjOut = true; w.pose = breathe(getPose(w.t % 2 < 1.2 ? 'celebrate' : 'taunt1'), w.t); }
/** a fall off a wall: lands inside the ring (inner cage, inside face), on the floor between the cages, or outside */
function updFall(m, w) { w.vz = (w.vz || 0) - GRAV / 60; w.z += w.vz / 60; const k = clamp(w.t / 0.5, 0, 1); w.x = lerp(w.fx0, w.fx1, k); w.y = lerp(w.fy0, w.fy1, k);
  w.pose = getPose({ $: 'reel', r: -30 - k * 50, fs: 150, bs: 120, fh: 40, bh: -30 }); const base = w.fallZone === 'in' ? RING_Z : 0;
  if (w.z <= base) { const h = Math.max(0, w.fallH || 30); w.z = base; w.x = w.fx1; w.y = w.fy1; w.vz = 0;
    m.hurt(w, w.fallBy || null, 'body', 3 + h * 0.1 + (w.fallSpikes ? 5 : 0)); m.impact(w, 1, { h, src: 'pj-fall' }); if (h > 40) m.emit({ type: 'shake', amt: Math.min(4, h / 30) }); m.heat = clamp(m.heat + h / 900, 0, 1); m.highSpots += h / 90; m.pj.falls++;
    if (h > 50) m.emit({ type: 'crowd', kind: 'ooh' }); if (w.fallZone === 'mid' && !w.pjMid) outOfInner(m, w, 'top'); w.fallSpikes = false; w.setState('down', { downT: 1.0 + h / 60 + w.dmgRatio(), downFace: 'up', fall: 0.4 }); w.fallBy = null; m.progress && m.progress(); } }
/** knock / pull a climber off (or drag a man back through a door) */
export function pjDrop(m, w, by, text) { const R = m.ring, G = pjGeo(R), st = w.state; let zone = 'mid', tx = w.x, ty = w.y, base = 0;
  if (st === 'pjIn' || st === 'pjOverIn' || st === 'pjAsk') { zone = 'in'; base = RING_Z; const p = R.clampTo(w.x, w.y, -0.7); tx = p.x; ty = p.y; }
  else if (st === 'pjDownIn') { const e = R.edges[w.pjE]; tx = w.x + e.n.x * 0.6; ty = w.y + e.n.y * 0.6; }
  else if (st === 'pjOut' || st === 'pjSpikes') { const S = G.sides[w.pjS]; tx = w.x - S.n.x * 0.9; ty = w.y - S.n.y * 0.9; w.fallSpikes = st === 'pjSpikes'; }
  const h = Math.max(0, w.z - base); w.setState('pjFall', { fx0: w.x, fy0: w.y, fx1: tx, fy1: ty, vz: 40, fallH: h, fallBy: by, fallZone: zone, stunT: 0, pjStrap: 0 });
  if (text) m.pop(w, text, h > 60 ? '#ffd23c' : '#fff'); if (h > 70) m.banner(by ? 'KNOCKED OFF THE BAMBOO!' : 'HE FALLS FROM THE TOP!', '#ffd23c'); m.sfx('cage', 0.8); return true; }

// ---------------- fights on the structure ----------------
/** opponents up on the same structure near w */
function climberInReach(m, w, maxD = 1.5, maxDz = 34) { const mine = INNER.includes(w.state) ? INNER : OUTER; let best = null, bd = maxD;
  for (const o of m.oppsOf(w)) { if (!mine.includes(o.state) || o.t < 0.35 && (o.state === 'pjIn' || o.state === 'pjOut')) continue; const d = dist(w.x, w.y, o.x, o.y); if (d < bd && Math.abs(o.z - w.z) < maxDz) { bd = d; best = o; } } return best; }
/** strike / leg-pull from up on a wall. Returns true if w spent the frame on it. */
function fight(m, w) { const b = btn(w), use = w.inp && w.inp.pressed && w.inp.pressed.use; if (!b && !use) return false;
  if (b) { const t = climberInReach(m, w, 1.45, 30); if (!t) return false; hitClimber(m, w, t, b); return true; }
  const t = climberInReach(m, w, 1.5, 70); if (t && t.z > w.z + 10) { m.pop(w, 'PULLS HIS LEGS!', '#ffd23c'); m.sfx('hit', 0.6); m.heat = clamp(m.heat + 0.08, 0, 1); pjDrop(m, t, w, 'DRAGGED DOWN!'); return true; } return false; }
function hitClimber(m, w, t, b) { const held = w.held; m.hurt(t, w, b >= 2 ? 'head' : 'body', 3 + b * 1.6); m.sfx(b >= 3 ? 'kick' : 'hit', 0.9); m.emit({ type: 'spark', x: t.x, y: t.y, z: t.z + 34 }); w.stats.strikes++; void held;
  if (PJ_STATES.includes(w.state)) w.pose = getPose({ $: 'climb', fs: 90, fe: 0, bs: 160 });
  const p = clamp(0.2 + b * 0.09 + t.dmgRatio() * 0.3 + (w.S.power - t.S.power) / 400 + m.urgency() * 0.1 + (t.state === 'pjSpikes' || t.state === 'pjOverIn' ? 0.12 : 0), 0.15, 0.85);
  if (lowClimber(t) || chance(p)) return pjDrop(m, t, w, t.state === 'pjSpikes' ? 'OFF THE SPIKES!' : 'KNOCKED OFF!');
  t.stunT = 0.5; m.pop(t, 'HANGS ON!', '#fff'); }

// ---------------- hooks from Match ----------------
/** Match.useAction. Returns true if it handled the press. */
export function pjUse(m, w, wv) { if (!m.pj) return false; const R = m.ring, G = pjGeo(R), area = R.area(w.x, w.y);
  // pull a low climber down / drag a man back through the door
  if (!w.held) { const zone = pjZone(m, w);
    const low = m.oppsOf(w).filter(o => (lowClimber(o) || (o.state === 'pjIn' && o.t < 0.35) || (o.state === 'pjOut' && o.t < 0.35)) && pjZone(m, o) === zone && (o.state !== 'pjDownIn' || zone === 'mid')).find(o => dist(w.x, w.y, o.x, o.y) < 1.9);
    if (low) { w.stats.moves.add('pullDown'); m.pop(w, 'PULLS HIM DOWN!', '#ffd23c'); m.heat = clamp(m.heat + 0.06, 0, 1); pjDrop(m, low, w, 'PULLED DOWN!'); w.dir = Math.atan2(low.y - w.y, low.x - w.x); m.emit({ type: 'crowd', kind: 'ooh' }); return true; }
    const dr = m.oppsOf(w).find(o => o.state === 'pjDoor' && o.t < 0.8 && area === 'ring' && dist(w.x, w.y, o.x, o.y) < 1.8);
    if (dr) { w.stats.moves.add('pullBack'); dragBack(m, dr, w); return true; } }
  if (area === 'ring') { const c = R.nearestCorner(w.x, w.y); if (c.d < 1.5) return false; // the corner is still the turnbuckle
    const d = doorAt(m, w); if (d) { if (d.state === 'open') { if (!startDoor(m, w, d)) m.pop(w, 'IN THE DOORWAY!', '#fff'); return true; } if (d.state === 'closed') return askRef(m, w, d); if (d.state === 'unlocking') { m.pop(w, 'COME ON, REF!', '#fff'); return true; }
      if (!w.pjLockedPop || m.time - w.pjLockedPop > 4) { w.pjLockedPop = m.time; m.pop(w, 'LOCKED!', '#ff8a8a'); } }
    if (R.sd(w.x, w.y) > -0.75) return startClimbIn(m, w); return false; }
  if (area === 'floor' && pjZone(m, w) === 'mid' && G.octSd(w.x, w.y) > -1.35) return startClimbOut(m, w);
  return false; }
/** a man going through a door is dragged back into the ring */
function dragBack(m, t, by) { const R = m.ring, p = R.clampTo(t.x, t.y, -0.9); t.x = p.x; t.y = p.y; t.z = RING_Z; t.setState('stun', { stunT: 0.9, stunPose: 'reel' }); m.pop(by, 'DRAGS HIM BACK IN!', '#ffd23c'); m.impact(t, 0.8, { h: 0, src: 'pj-dragback' }); m.heat = clamp(m.heat + 0.1, 0, 1); m.emit({ type: 'crowd', kind: 'ooh' }); }
/** Match.strikeHit: a strike from the ground at a low climber knocks him off; a man in the doorway is knocked back in. */
export function pjStrike(m, w, k) { if (!m.pj) return false; const f = w.fv(), reach = (k.a && k.a.reach) || 1.2, zone = pjZone(m, w); let tgt = null, bd = reach + 0.6;
  for (const o of m.oppsOf(w)) { if (!(lowClimber(o) || (o.state === 'pjDoor' && o.t < 1.0)) || pjZone(m, o) !== zone && o.state !== 'pjDoor') continue; const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy); if (d < bd && (dx * f.x + dy * f.y) / (d || 1) > 0.3) { bd = d; tgt = o; } }
  if (!tgt) return false; for (const o of m.oppsOf(w)) { if (PJ_STATES.includes(o.state)) continue; const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy); if (d < bd && (dx * f.x + dy * f.y) / (d || 1) > 0.45) return false; }
  if (tgt.state === 'pjDoor') { m.hurt(tgt, w, 'head', 5); m.sfx('hit', 0.9); dragBack(m, tgt, w); return true; }
  hitClimber(m, w, tgt, 2); return true; }
/** for the HUD / touch hint: what USE does for this wrestler right now */
export function pjHint(m, w) { if (!m.pj || m.phase !== 'fight' || PJ_STATES.includes(w.state) && !['pjIn', 'pjOut'].includes(w.state)) return null; const R = m.ring, G = pjGeo(R);
  if (w.state === 'pjIn' || w.state === 'pjOut') return 'TAP USE / RUN: CLIMB FASTER · PIN (LOW): CLIMB DOWN';
  if (!w.isStanding()) return null; const area = R.area(w.x, w.y);
  if (area === 'ring') { if (R.nearestCorner(w.x, w.y).d < 1.5) return null; const d = doorAt(m, w); if (d) return d.state === 'open' ? 'USE: GO THROUGH THE DOOR' : d.state === 'closed' ? 'USE: ASK THE REF TO OPEN THE DOOR' : d.state === 'unlocking' ? 'THE REF IS UNLOCKING IT…' : 'DOOR LOCKED · USE: CLIMB THE CAGE';
    if (R.sd(w.x, w.y) > -0.75) return 'USE: CLIMB THE INNER CAGE'; return null; }
  if (area === 'floor' && G.octSd(w.x, w.y) > -1.35) return w.held && w.held.skin === 'strap' ? 'USE: THROW THE STRAP OVER AND CLIMB' : 'USE: CLIMB THE OUTER WALL';
  return null; }
