// Chamber of Elimination (match type 'chamber'): an original pod-cage structure built around the ring.
// Six sides (singles, or teams of two for the tag variant). Two sides start in the ring; the other four wait in
// four steel-and-glass pods on the floor at the ring's corners and are released one pod at a time on a timer.
// During the last seconds of each countdown the arena dims and the lights flash over the pod that is about to open.
// Eliminations are by pinfall or submission only (no DQ, no count-out); the last side left wins. Tag variant: a fall
// on either partner eliminates the team. Any championship can be on the line (the winner of the final fall's side).
import { clamp, dist } from './util.js';
import { RING_Z } from './ring.js';

export const POD_HALF = 1.05;          // half-size of a pod (world units, square footprint)
export const CHAMBER_CD = 10;           // countdown length in game-seconds before a pod opens (lights dim + flash)
const CLOCK = 3;                        // game-seconds per real second (matches match.js)

export const POD_R = 1.25;              // pods are rounded (semicircular footprint, curved glass toward the ring); collision radius
/** radius of the round chamber wall (world units) — encloses the ring, the steel-grate floor and the four pods */
export function chamberRadius(R) { const rc = Math.max(...R.verts.map(v => Math.hypot(v.x - (R.cx || 0), v.y - (R.cy || 0)))); return rc + 5.2; }
/** where the four pods stand: on the steel floor, on each corner diagonal, between the apron corner and the round wall */
export function podSpots(R) { const rc = Math.max(...R.verts.map(v => Math.hypot(v.x, v.y))); const d = rc + 3.65;
  return [0, 1, 2, 3].map(k => { const a = Math.PI / 4 + k * Math.PI / 2; return { x: Math.cos(a) * d, y: Math.sin(a) * d, a }; }); }
/** the chamber wall: a round (28-sided) wall of chain-link around everything */
export function chamberWall(R) { const Rw = chamberRadius(R), n = 28; return Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2; return { x: Math.cos(a) * Rw, y: Math.sin(a) * Rw }; }); }
/** the round structure needs more floor than a normal ringside: widen the floor (barricades + crowd move out with it) */
export function chamberFloor(R) { const Rw = chamberRadius(R); const rin = R.apothem || Math.max(...R.verts.map(v => Math.hypot(v.x, v.y))) * Math.cos(Math.PI / (R.sides || 4));
  const need = Rw + 0.6 - rin - R.apronW; if (need > R.floorW) { R.floorW = need; R.floor = R.offset(R.floorW); } }

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function setupChamber(m) { const R = m.ring, r = m.cfg.rules; chamberFloor(R); const order = shuffle(m.teams.map((_, i) => i)); const starters = order.slice(0, 2), podTeams = order.slice(2, 6);
  const spots = podSpots(R); const pods = spots.map((s, k) => ({ id: k, x: s.x, y: s.y, a: s.a, open: 0, released: false, team: podTeams[k] ?? -1 }));
  // starters: opposite corners inside the ring
  starters.forEach((ti, k) => { const ci = k ? R.cornerB : R.cornerA; const ip = R.cornerInside(ci, 2.6); const cd = R.cornerDir(ci); const px = -cd.y, py = cd.x;
    m.teams[ti].forEach((w, si) => { const off = (si - (m.teams[ti].length - 1) / 2) * 1.1; w.x = ip.x + px * off; w.y = ip.y + py * off; w.z = RING_Z; w.dir = Math.atan2(-cd.y, -cd.x); w.legal = true; w.setState('stand'); }); });
  // everyone else into a pod (two partners share one in the tag variant); sides beyond six never happen (menu caps it)
  pods.forEach(p => { if (p.team < 0) return; const tm = m.teams[p.team]; tm.forEach((w, si) => { const off = (si - (tm.length - 1) / 2) * 0.55; const tx = -Math.sin(p.a), ty = Math.cos(p.a);
    w.x = p.x + tx * off; w.y = p.y + ty * off; w.z = 0; w.dir = p.a + Math.PI; w.legal = true; w.setState('waiting'); w.inPod = p; }); });
  const every = Math.max(0.25, +r.entryEvery || 1) * 60; const queue = shuffle(pods.filter(p => p.team >= 0).map(p => p.id));
  m.ch = { pods, queue, next: every, every, cd: false, flash: -1, elims: [], starters, opened: 0 };
  m.banner('CHAMBER OF ELIMINATION', '#ffd23c'); }

/** release one pod: the door slides up and its occupant(s) walk out, step up onto the apron and duck through the ropes */
function openPod(m, p) { const R = m.ring; p.released = true; m.ch.opened++; const tm = m.teams[p.team]; m.sfx('cage', 1); m.sfx('bells', 0.5); m.heat = clamp(m.heat + 0.15, 0, 1); m.emit({ type: 'crowd', kind: 'pop' }); m.emit({ type: 'shake', amt: 2 });
  m.banner('POD ' + (p.id + 1) + ' OPENS: ' + tm.map(w => w.name.toUpperCase()).join(' & '), '#ffd23c');
  tm.forEach((w, si) => { if (w.out) return; const dx = -Math.cos(p.a), dy = -Math.sin(p.a); const front = { x: p.x + dx * (POD_HALF + 0.5), y: p.y + dy * (POD_HALF + 0.5), z: 0 };
    const sideOff = (si - (tm.length - 1) / 2) * 1.4;
    // walk to the nearest point outside the apron on the pod's own side, then up and in
    const tgt = { x: p.x * 0.62 + sideOff * Math.sin(p.a), y: p.y * 0.62 - sideOff * Math.cos(p.a) }; const ne = R.nearestEdge(tgt.x, tgt.y); const sd = R.sd(tgt.x, tgt.y);
    const base = { x: tgt.x - ne.n.x * (sd - R.apronW - 0.6), y: tgt.y - ne.n.y * (sd - R.apronW - 0.6), z: 0 }; const apron = { x: base.x - ne.n.x * 0.95, y: base.y - ne.n.y * 0.95, z: RING_Z }; const inside = { x: base.x - ne.n.x * 2.6, y: base.y - ne.n.y * 2.6, z: RING_Z };
    const legs = [Object.assign(front, { dur: 0.6, x0: w.x, y0: w.y, z0: 0 }), Object.assign(base, { dur: Math.max(0.4, dist(front.x, front.y, base.x, base.y) / 2.8) }), Object.assign(apron, { dur: 0.5, step: true }), Object.assign(inside, { dur: 0.75, pose: 'duck' })];
    w.inPod = null; w.setState('trans', { tr: { legs, i: 0, lt: 0, kind: 'enter', end: 'stand', x0: w.x, y0: w.y, x1: inside.x, y1: inside.y, dur: 9 } }); }); }

export function updChamber(m) { const C = m.ch; if (!C) return; const R = m.ring;
  for (const p of C.pods) if (p.released) p.open = Math.min(1, p.open + 1 / 60 * 1.4);
  if (C.queue.length) { const act = new Set(m.all.filter(w => !w.out && w.state !== 'waiting').map(w => w.team));
    if (act.size < 2 && C.next > CHAMBER_CD) C.next = CHAMBER_CD; // nobody left to fight: bring the next pod forward
    C.next -= 1 / 60 * CLOCK; const was = C.cd; C.cd = C.next <= CHAMBER_CD; C.flash = C.cd ? C.queue[0] : -1;
    if (C.cd && !was) { m.sfx('cage', 0.5); m.emit({ type: 'crowd', kind: 'pop' }); }
    if (C.next <= 0) { const p = C.pods[C.queue.shift()]; openPod(m, p); C.next = C.every; C.cd = false; C.flash = -1; } }
  // eliminated wrestlers lie there a moment, then leave the structure
  // (eliminated wrestlers leave the structure via Match.updElims)
  // nobody walks through a closed pod or out through the chamber wall
  const Rw = chamberRadius(R) - 0.55; C.wall = C.wall || chamberWall(R);
  for (const w of m.all) { if (w.hidden || w.state === 'waiting' || w.state === 'trans' || w.area !== 'floor') continue;
    for (const p of C.pods) { if (p.released && p.open > 0.9) continue; const dx = w.x - p.x, dy = w.y - p.y, d = Math.hypot(dx, dy), h = POD_R + 0.35; if (d < h) { const k = h / (d || 1); w.x = p.x + (d ? dx : 1) * k; w.y = p.y + (d ? dy : 0) * k; } }
    const s = Math.hypot(w.x, w.y); if (s > Rw) { const f = Rw / s; w.x *= f; w.y *= f; } } }

/** endMatch hook: a pin or submission eliminates the losing side; returns true while more than one side is left */
export function chamberElim(m, winTeam, method, losers, winner) { const C = m.ch; if (!C || !/Pinfall|Submission/.test(method)) return false;
  const lt0 = [...new Set(losers.map(l => l.team))].filter(t => t !== winTeam); if (!lt0.length) return false;
  const lt = lt0.filter(t => m.teams[t].some(w => !w.out)); if (!lt.length) { m.pins = null; m.subs = null; return true; } // a side already eliminated can't go out twice
  for (const t of lt) { const tm = m.teams[t]; for (const w of tm) { w.out = true; w.elimT = 2.6; if (!['down', 'pinned', 'subD'].includes(w.state) && w.state !== 'waiting') w.setState('down', { downT: 99 }); else if (w.state !== 'waiting') w.setState('down', { downT: 99 }); }
    C.elims.push({ team: t, ids: tm.map(w => w.d.id), names: tm.map(w => w.name), by: winner ? winner.d.id : null, byName: winner ? winner.name : '', method, clock: m.clock }); }
  m.pins = null; m.subs = null; m.saving = false; m.heat = clamp(m.heat + 0.2, 0, 1); m.progress && m.progress();
  const left = m.teams.map((tm, i) => i).filter(i => m.teams[i].some(w => !w.out));
  m.banner(lt.map(t => m.teams[t].map(w => w.name.toUpperCase()).join(' & ')).join(', ') + ' ELIMINATED' + (left.length > 1 ? ' — ' + left.length + ' REMAIN' : ''), '#ff6b6b'); m.sfx('bells', 0.6); m.emit({ type: 'crowd', kind: 'cheer' });
  if (left.length > 1) { for (const w of m.all) if (!w.out && ['pin', 'subA'].includes(w.state)) w.setState('stand'); return true; }
  return false; }
