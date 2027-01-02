// Royal Rumble (match type 'rumble'; listed only with its DLC pack, see data/rule-dlc.js): a 30-person over-the-top-rope battle royal
// with TIMED ENTRIES. Two start, a new entrant comes down the ramp every `rumbleEvery` seconds (default 25 real seconds — owner
// 2027-01-02: "to save gameplay time"; adjustable in match setup) with an on-screen countdown clock + the entrant's number. The only
// elimination is over the top rope with both feet on the floor (engine/royal.js does all of that: apron saves, skin the cat, hanging on);
// eliminated wrestlers walk to the back; last one left wins. Entry numbers: random draw or as listed. At most `rumbleCap` wrestlers are
// in the ring at once (phone performance; the real match rarely has more than ~10) — when it is full the countdown waits.
// End stats: iron man (longest time in the match, game clock) and most eliminations (m.result.rumble).
// Everything else (tosses, CPU plan, HUD feed) is the Battle Royal's: effectiveRules sets rules.royal too, so m.ry exists.
// DOM-free (tests/rumble.mjs runs it in Node).
import { clamp, dist, rnd } from './util.js';
import { RING_Z } from './ring.js';

export const RUMBLE_N = 30, RUMBLE_MIN = 6, RUMBLE_MAX = 30;
export const RUMBLE_EVERY = 25;   // seconds between entrants (owner 2027-01-02: 25, not 90)
export const RUMBLE_CAP = 10;     // most wrestlers in the ring at once (phones: 8, set by the match setup)
export const RUMBLE_EVERY_OPTS = [[10, '0:10'], [15, '0:15'], [20, '0:20'], [25, '0:25 (default)'], [30, '0:30'], [45, '0:45'], [60, '1:00'], [90, '1:30 (TV length)']];
export const RUMBLE_CAP_OPTS = [[0, 'Auto (8 on phones, 10 elsewhere)'], [6, '6'], [8, '8'], [10, '10'], [12, '12']];
export const RUMBLE_SIZES = [[10, '10 entrants'], [20, '20 entrants'], [30, '30 entrants (standard)']];
const STAGE = { x: -13.5, y: -13.5 }; // Renderer.stageGeo (the entrance set is always there)

/** the way down from the stage: same path as modes/entrance.js (stage → ramp → floor by corner 0 → apron → through the ropes) */
export function rumblePath(m) { const R = m.ring, s = STAGE, v = R.verts[0], L = Math.hypot(v.x, v.y) || 1;
  return [{ x: s.x + 1.7, y: s.y + 1.7, z: 10 }, { x: s.x + 2.4, y: s.y + 2.4, z: 10 }, { x: v.x - 4.6, y: v.y - 4.6, z: 4 }, { x: v.x * (1 + 1.7 / L), y: v.y * (1 + 1.7 / L), z: 0 }, { x: v.x * (1 + 0.55 / L), y: v.y * (1 + 0.55 / L), z: RING_Z }, Object.assign(R.cornerInside(0, 1.4), { z: RING_Z })]; }

export function setupRumble(m) { const r = m.cfg.rules, R = m.ring;
  let order = m.all.slice(); if (r.rumbleDraw !== 'listed') for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } // the draw
  const every = clamp(+r.rumbleEvery || RUMBLE_EVERY, 5, 300), cap = clamp(Math.round(+r.rumbleCap || RUMBLE_CAP), 4, 30);
  m.rm = { order, every, cap, next: every, queue: order.slice(2), n: Math.min(2, order.length), total: order.length, held: false, allInClock: null, lastTick: -1, entries: [] };
  order.forEach((w, i) => { w.rmNo = i + 1; });
  // #1 and #2 start in opposite corners; everyone else waits backstage (hidden, not thinking)
  const c0 = R.cornerInside(R.cornerA ?? 0, 2.2), c1 = R.cornerInside(R.cornerB ?? 2, 2.2);
  order.forEach((w, i) => { if (i < 2) { const p = i ? c1 : c0; w.x = p.x; w.y = p.y; w.z = RING_Z; w.dir = Math.atan2(-p.y, -p.x); w.hidden = false; w.setState('stand'); w.rmIn = 0; }
    else { w.hidden = true; w.setState('waiting'); w.x = 0; w.y = 40; w.z = 0; } w.legal = true; w.overTop = false; });
  m.rm.entries.push({ n: 1, id: order[0].d.id, clock: 0 }); if (order[1]) m.rm.entries.push({ n: 2, id: order[1].d.id, clock: 0 });
  m.banner('ROYAL RUMBLE — ' + order.length + ' ENTRANTS · OVER THE TOP ROPE, BOTH FEET ON THE FLOOR', '#ffd23c');
  m.emit({ type: 'rumble', kind: 'start', n: 2, total: order.length });
}
/** wrestlers in the match right now (entered, not eliminated, not walking to the back) */
export const inMatch = m => m.all.filter(w => !w.out && !w.hidden && w.state !== 'waiting');
/** minutes (game clock) a wrestler has been in — the battle royal's "fresh early on" damping runs per entrant in a Rumble */
export const rumbleMins = (m, w) => Math.max(0, (m.clock - ((w && w.rmIn) || 0)) / 60);
/** the match's urgency clock: only starts once everyone is in (the stall term still works throughout) */
export const rumbleUrgMins = m => m.rm && m.rm.allInClock !== null ? 12 + (m.clock - m.rm.allInClock) / 60 * 2 : 0;

export function updRumble(m) { const Q = m.rm; if (!Q || m.phase !== 'fight') return; const DT = 1 / 60;
  if (!Q.queue.length) return;
  const here = inMatch(m).length;
  Q.held = here >= Q.cap; if (Q.held) return; // ring full: the clock waits (it shows HOLD) until someone goes over the top
  Q.next -= DT; if (here <= 1) Q.next = Math.min(Q.next, 5); // one man alone in there: hurry the next one out
  const sec = Math.ceil(Q.next); if (sec <= 10 && sec >= 1 && sec !== Q.lastTick) { Q.lastTick = sec; m.emit({ type: 'rumble', kind: 'tick', sec }); }
  if (Q.next <= 0) enterNext(m);
}
export function enterNext(m) { const Q = m.rm; const w = Q.queue.shift(); if (!w) return; Q.n++; Q.next = Q.every; Q.lastTick = -1;
  const path = rumblePath(m); const legs = []; let p = path[0]; w.hidden = false; w.x = p.x; w.y = p.y; w.z = p.z; w.legal = true; w.out = false; w.overTop = false; w.rmIn = m.clock;
  for (let i = 1; i < path.length; i++) { const q = path[i]; const d = dist(p.x, p.y, q.x, q.y); legs.push(Object.assign({}, q, { dur: i === 4 ? 0.45 : i === 5 ? 0.7 : Math.max(0.25, d / 6.2), step: i === 4, pose: i === 5 ? 'duck' : undefined })); p = q; }
  Object.assign(legs[0], { x0: w.x, y0: w.y, z0: w.z });
  w.setState('trans', { tr: { legs, i: 0, lt: 0, kind: 'enter', end: 'stand', x0: w.x, y0: w.y, x1: p.x, y1: p.y, dur: 12 } });
  Q.entries.push({ n: w.rmNo, id: w.d.id, clock: m.clock });
  m.emit({ type: 'rumble', kind: 'entry', n: w.rmNo, name: w.name, id: w.d.id, color: (w.d.entrance && w.d.entrance.light) || '#ffd23c' });
  m.sfx('pyro', 0.9); m.heat = clamp(m.heat + 0.14, 0, 1); m.emit({ type: 'crowd', kind: 'pop' }); m.progress();
  if (!Q.queue.length) { Q.allInClock = m.clock; m.emit({ type: 'rumble', kind: 'allin' }); }
}
/** results: iron man (longest in the match) + most eliminations + everybody's line */
export function rumbleStats(m) { const Q = m.rm; if (!Q) return null; const E = (m.ry && m.ry.elims) || [];
  const outAt = {}; for (const e of E) for (const id of e.ids) outAt[id] = e.clock;
  const rows = Q.order.map(w => { const entered = Q.entries.some(e => e.id === w.d.id); const inC = entered ? (w.rmIn || 0) : null; const outC = outAt[w.d.id] ?? (entered ? m.clock : null);
    return { n: w.rmNo, id: w.d.id, name: w.name, entered, in: inC, out: outAt[w.d.id] ?? null, time: entered ? Math.max(0, outC - inC) : 0, elims: w.stats.elims || 0, winner: !w.out && entered }; });
  const iron = rows.filter(r => r.entered).slice().sort((a, b) => b.time - a.time)[0] || null; const top = Math.max(0, ...rows.map(r => r.elims));
  return { rows, iron, most: top > 0 ? rows.filter(r => r.elims === top) : [], total: Q.total, every: Q.every };
}
