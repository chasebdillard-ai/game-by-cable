// Punjabi Prison drawing (match type 'punjabi', owner 2027-01-01; engine: engine/punjabi.js). Built to the owner's four
// reference photos (never committed). What they show, and what this draws:
//  • BAMBOO everywhere: straight yellow-khaki poles (lit edge, shaded edge, darker growth nodes every foot or so), tied together
//    with pale rope LASHINGS at every crossing; big open gaps between the poles — you see the crowd and the ring through it.
//  • INNER cage: four walls standing on the apron edge, ~16 ft above the apron; uprights ~1 m apart (doubled at the corners and
//    beside each door), horizontal rails ~1.5 ft apart, a few diagonal braces; the tops of the poles stick up unevenly above the
//    top rail. A door in the middle of every side: a doubled-pole frame with a lintel and a lashed bamboo leaf, shut (and
//    padlocked with a chain once its time ran out) or swung OUT while it is open.
//  • OUTER cage: a roofless, stretched OCTAGON standing on the arena floor around the whole ring (long sides along the ring, short
//    chamfered corners), ~20 ft tall, no doors; closer-set uprights, rails, diagonal braces, and every pole cut to a sharpened
//    SPIKE above the top rail; burlap sacking tied round the pole tops at the corners and sandbags at the foot of the corner poles.
// Draw passes (render.js): the outer wall's far half is a static layer painted before the far floor entities (anything outside it
// goes first), its near half a see-through static layer after the near floor entities (anything outside it after). The inner cage
// is drawn live (its doors move): back walls right after the ring platform, front walls where the steel cage's front pass goes.
import { RING_Z } from '../engine/ring.js';
import { PUNJABI, pjGeo, PJ_STATES, pjHint } from '../engine/punjabi.js';
import { glyphText } from '../input/input.js'; // USE / RUN / PIN in hints → the pad's own buttons (LB, ✕ …) when a controller is in use

export const BAMBOO = { pole: '#d2bf60', lit: '#f0e396', dk: '#927f36', node: '#6f6026', lash: '#e2d3a2', lashDk: '#8f7c52', sack: '#a58a5c', sackDk: '#6e5a3a', lock: '#9aa0a8', chain: '#7c828a' };
/** the outer wall's poles are a little older and greener (reads apart from the inner cage, as in the photos' lighting) */
export const BAMBOO_OUTER = Object.assign({}, BAMBOO, { pole: '#b4a54c', lit: '#d6cb7a', dk: '#7a6b2b', node: '#5e5320', lash: '#cbbd8c' });
let C = BAMBOO;
const out = { inner: [], outer: null };
/** last drawn layout (tests read it) */
export function pjDrawInfo() { return out; }
/** deterministic 0..1 noise per pole */
const hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** one bamboo pole from screen point p (bottom) straight up to q (top): body, lit edge, shaded edge, nodes */
function pole(g, p, q, w, a, seed, tip) { const x = p.x - w / 2, y0 = Math.min(p.y, q.y), h = Math.abs(p.y - q.y); g.globalAlpha = a;
  g.fillStyle = C.pole; g.fillRect(x, y0, w, h); g.fillStyle = C.lit; g.fillRect(x, y0, Math.max(0.4, w * 0.35), h); g.fillStyle = C.dk; g.fillRect(x + w * 0.72, y0, Math.max(0.35, w * 0.28), h);
  const step = 8 + hash(seed, 3) * 4; g.fillStyle = C.node; for (let y = p.y - 3 - hash(seed, 5) * step; y > y0 + 2; y -= step) g.fillRect(x - 0.15, y, w + 0.3, 0.55);
  if (tip) { g.fillStyle = C.dk; g.beginPath(); g.moveTo(x, y0 + 0.5); g.lineTo(x + w, y0 + 0.5); g.lineTo(x + w * 0.55, y0 - tip); g.closePath(); g.fill(); g.fillStyle = C.lit; g.fillRect(x + w * 0.2, y0 - tip * 0.4, 0.4, tip * 0.4); } }
/** a horizontal rail between two screen points */
function rail(g, p, q, w, a) { g.globalAlpha = a; g.lineCap = 'butt'; g.strokeStyle = C.pole; g.lineWidth = w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
  g.strokeStyle = C.lit; g.lineWidth = Math.max(0.35, w * 0.3); g.beginPath(); g.moveTo(p.x, p.y - w * 0.3); g.lineTo(q.x, q.y - w * 0.3); g.stroke(); }
function lash(g, p, a) { g.globalAlpha = a; g.fillStyle = C.lash; g.fillRect(p.x - 1.1, p.y - 1.2, 2.2, 2.4); g.fillStyle = C.lashDk; g.fillRect(p.x - 1.1, p.y - 0.15, 2.2, 0.45); g.fillRect(p.x - 0.2, p.y - 1.2, 0.45, 2.4); }

/** a bamboo wall from world point A to B (floor points), bottom z0 to top rail z1 (absolute z px).
 *  o: { bays, rungs, a (alpha), spikes (px), vary (px: uneven pole tops), double (doubled end poles), braces, gapFrom, gapTo (door
 *  opening along the wall 0..1, z up to gapZ), seed } */
function wall(r, g, A, B, z0, z1, o) { C = o.pal || BAMBOO; const P = (x, y, z) => r.P(x, y, z); const L = Math.hypot(B.x - A.x, B.y - A.y); const at = (u, z) => P(A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, z);
  const a = o.a, H = z1 - z0, inGap = (u, z) => o.gapTo != null && u > o.gapFrom + 1e-6 && u < o.gapTo - 1e-6 && z < o.gapZ;
  const us = []; for (let k = 0; k <= o.bays; k++) us.push(k / o.bays); if (o.gapTo != null) { us.push(o.gapFrom, o.gapTo); }
  const uniq = [...new Set(us.map(u => +u.toFixed(4)))].sort((p, q) => p - q);
  // rails (crossbars), broken by the door opening
  for (let k = 1; k <= o.rungs; k++) { const z = z0 + H * k / o.rungs + (k === o.rungs ? 0 : (hash(o.seed + k, 9) - 0.5) * 1.2); const w = k === o.rungs ? 1.7 : 1.05, ra = k === o.rungs && o.topA ? o.topA : a;
    if (o.gapTo != null && z < o.gapZ) { rail(g, at(0, z), at(o.gapFrom, z), w, a); rail(g, at(o.gapTo, z), at(1, z), w, a); } else rail(g, at(0, z), at(1, z), w, ra); }
  rail(g, at(0, z0 + 1.2), at(o.gapTo != null ? o.gapFrom : 1, z0 + 1.2), 1.3, a); if (o.gapTo != null) rail(g, at(o.gapTo, z0 + 1.2), at(1, z0 + 1.2), 1.3, a);
  // diagonal braces (photos: a few long diagonals lashed across the grid)
  if (o.braces) { g.globalAlpha = a * 0.9; for (let k = 0; k < o.braces; k++) { const u0 = (k + 0.15) / o.braces, u1 = Math.min(1, u0 + 0.9 / o.braces); if (o.gapTo != null && u1 > o.gapFrom && u0 < o.gapTo) continue; const p = at(u0, z0 + H * 0.08), q = at(u1, z0 + H * 0.62);
      g.strokeStyle = C.dk; g.lineWidth = 1.1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); g.strokeStyle = C.pole; g.lineWidth = 0.6; g.beginPath(); g.moveTo(p.x, p.y - 0.3); g.lineTo(q.x, q.y - 0.3); g.stroke(); } }
  // poles: uprights at every bay (doubled at the ends and at the door frame), tops uneven above the top rail, or cut to spikes
  let n = 0; uniq.forEach((u, i) => { const end = i === 0 || i === uniq.length - 1, frame = o.gapTo != null && (Math.abs(u - o.gapFrom) < 1e-3 || Math.abs(u - o.gapTo) < 1e-3);
    const top = z1 + (o.spikes ? o.spikes * (0.55 + hash(o.seed + i, 1) * 0.45) : o.vary * (0.2 + hash(o.seed + i, 1) * 0.8)); const w = end || frame ? 2.1 : 1.6;
    pole(g, at(u, z0), at(u, top), w, a, o.seed * 31 + i, o.spikes ? 3.2 + hash(i, 4) * 1.5 : 0); n++;
    if (o.topA) pole(g, at(u, z1 - 1), at(u, top), w, o.topA, o.seed * 31 + i, o.spikes ? 3.2 + hash(i, 4) * 1.5 : 0); // the top edge reads clearly on a see-through wall
    if (frame) { g.globalAlpha = Math.min(1, a + 0.2); g.fillStyle = C.node; const p0 = at(u, z0), p1 = at(u, o.gapZ); g.fillRect(p0.x + (Math.abs(u - o.gapFrom) < 1e-3 ? -1.9 : 1.1), p1.y, 0.8, p0.y - p1.y); } // dark edge on the door frame
    if ((end && o.double) || frame) { const du = (0.16 / L) * (i === 0 || Math.abs(u - o.gapTo) < 1e-3 ? 1 : -1); pole(g, at(u + du, z0), at(u + du, top - 3 - hash(i, 7) * 4), 1.5, a, o.seed * 53 + i, o.spikes ? 3 : 0); n++; }
    // lashings where the rails cross this pole
    for (let k = 1; k <= o.rungs; k++) { const z = z0 + H * k / o.rungs; if (!inGap(u, z)) lash(g, at(u, z), a); } });
  C = BAMBOO; return { poles: n, length: L }; }

// ---------------- inner cage (live) ----------------
function doorLeaf(r, g, D, d, a, frontFace) { const P = (x, y, z) => r.P(x, y, z), W = PUNJABI.doorW, H = RING_Z + PUNJABI.innerH * PUNJABI.doorH; const z0 = RING_Z;
  const hinge = { x: D.x - D.t.x * W / 2, y: D.y - D.t.y * W / 2 }; const op = d.state === 'open' ? Math.min(1, (PUNJABI.doorTime - d.t) / 0.5) : d.state === 'unlocking' ? 0.06 * Math.sin(r.m.time * 30) + 0.04 : 0;
  const th = op * 1.6; const ex = hinge.x + (D.t.x * Math.cos(th) + D.n.x * Math.sin(th)) * W, ey = hinge.y + (D.t.y * Math.cos(th) + D.n.y * Math.sin(th)) * W;
  const at = (u, z) => P(hinge.x + (ex - hinge.x) * u, hinge.y + (ey - hinge.y) * u, z);
  // the leaf: a lashed bamboo panel (4 poles, 5 rails, a diagonal)
  for (let k = 0; k <= 4; k++) { const z = z0 + 2 + (H - z0 - 4) * k / 4; rail(g, at(0, z), at(1, z), k === 0 || k === 4 ? 1.4 : 1, a); }
  { g.globalAlpha = a; const p = at(0.05, z0 + 3), q = at(0.95, H - 3); g.strokeStyle = C.dk; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
  for (let k = 0; k <= 3; k++) pole(g, at(k / 3, z0), at(k / 3, H), k === 0 || k === 3 ? 1.6 : 1.2, a, 900 + d.i * 7 + k, 0);
  if (d.state === 'locked' || d.state === 'closed') { // latch: a rope loop (closed) — a chain and padlock once it is locked for good
    const l = at(0.97, z0 + (H - z0) * 0.5); g.globalAlpha = Math.min(1, a + 0.2);
    if (d.state === 'locked') { g.strokeStyle = C.chain; g.lineWidth = 0.7; for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(l.x + k * 1.3, l.y + Math.abs(k) * 0.5, 0.8, 0.5, 0, 0, 7); g.stroke(); }
      g.fillStyle = C.lock; g.fillRect(l.x - 1.6, l.y + 1.2, 3.2, 2.6); g.strokeStyle = C.lock; g.lineWidth = 0.6; g.beginPath(); g.arc(l.x, l.y + 1.2, 1.1, Math.PI, 0); g.stroke(); g.fillStyle = '#3a3e44'; g.fillRect(l.x - 0.25, l.y + 2, 0.5, 0.9); }
    else { g.strokeStyle = C.lash; g.lineWidth = 0.8; g.beginPath(); g.ellipse(l.x, l.y, 1.2, 1.7, 0, 0, 7); g.stroke(); } }
  void frontFace; return op; }
/** the inner cage: pass 'back' (walls facing away, after the ring platform) or 'front' (walls facing the camera, see-through) */
export function drawPunjabiInner(r, pass) { const g = r.g, m = r.m, R = m.ring, G = pjGeo(R), P = PUNJABI, front = pass === 'front';
  if (!front) out.inner = []; const ap = R.offset(R.apronW - 0.05); const z0 = RING_Z, z1 = RING_Z + P.innerH;
  g.save(); g.lineCap = 'butt';
  R.edges.forEach((e, i) => { if (e.front !== front) return; const A = ap[i], B = ap[(i + 1) % ap.length], L = Math.hypot(B.x - A.x, B.y - A.y); const D = G.doors[i], d = m.pj.doors[i];
    const uMid = ((D.x - A.x) * (B.x - A.x) + (D.y - A.y) * (B.y - A.y)) / (L * L), half = P.doorW / 2 / L; const a = front ? 0.55 : 0.95;
    const info = wall(r, g, A, B, z0, z1, { bays: P.innerBays, rungs: P.innerRungs, a, vary: 12, double: true, braces: 2, gapFrom: uMid - half, gapTo: uMid + half, gapZ: RING_Z + P.innerH * P.doorH, seed: 17 + i * 5 });
    // door lintel (a doubled crossbar) + the leaf
    const l0 = r.P(A.x + (B.x - A.x) * (uMid - half), A.y + (B.y - A.y) * (uMid - half), RING_Z + P.innerH * P.doorH), l1 = r.P(A.x + (B.x - A.x) * (uMid + half), A.y + (B.y - A.y) * (uMid + half), RING_Z + P.innerH * P.doorH);
    rail(g, l0, l1, 1.9, a); rail(g, { x: l0.x, y: l0.y + 1.6 }, { x: l1.x, y: l1.y + 1.6 }, 1.1, a);
    const op = doorLeaf(r, g, D, d, front ? 0.75 : 0.95, front);
    out.inner.push({ edge: i, front, poles: info.poles, door: d.state, open: op }); });
  g.restore(); }

// ---------------- outer cage (static layers) ----------------
const isFrontSide = S => S.n.x + S.n.y > 0.05;
function paintOuter(r, g, G, front) { const P = PUNJABI; let poles = 0, sides = 0;
  for (const S of G.sides) { if (isFrontSide(S) !== front) continue; sides++; const a = front ? 0.42 : 0.92;
    const info = wall(r, g, S.a, S.b, 0, P.outerH, { bays: S.long ? P.outerBaysLong : P.outerBaysDiag, rungs: P.outerRungs, a, pal: BAMBOO_OUTER, topA: front ? 0.9 : 0, spikes: P.spikeH, double: true, braces: S.long ? 3 : 1, seed: 101 + S.i * 13 });
    poles += info.poles;
    // burlap sacking tied round the pole tops at the corners, sandbags at their feet (photos)
    for (const v of [S.a, S.b]) { const top = r.P(v.x, v.y, P.outerH + 4), foot = r.P(v.x, v.y, 0); g.globalAlpha = front ? 0.6 : 0.95;
      g.fillStyle = BAMBOO.sack; g.beginPath(); g.ellipse(top.x, top.y, 2.6, 4.2, 0, 0, 7); g.fill(); g.fillStyle = BAMBOO.sackDk; g.fillRect(top.x - 2.4, top.y + 1, 4.8, 0.7); g.fillRect(top.x - 0.4, top.y - 3.5, 0.8, 7);
      g.fillStyle = BAMBOO.sack; g.beginPath(); g.ellipse(foot.x, foot.y - 1.6, 4, 2, 0, 0, 7); g.fill(); g.fillStyle = BAMBOO.sackDk; g.fillRect(foot.x - 3.6, foot.y - 1.2, 7.2, 0.6); } }
  return { poles, sides }; }
function outerLayers(r, G) { const key = r.ZM + '|' + G.Af; if (r._pjL && r._pjL.key === key && r._pjL.m === r.m) return r._pjL;
  const [bc, bg] = r.mk(), [fc, fg] = r.mk(); const b = paintOuter(r, bg, G, false), f = paintOuter(r, fg, G, true);
  r._pjL = { key, m: r.m, back: bc, front: fc }; out.outer = { back: b, front: f, sides: G.sides.length, long: G.sides.filter(s => s.long).length }; return r._pjL; }
/** render.js draw(): front=false before the far floor entities, front=true after the near ones */
export function drawPunjabiOuter(r, front) { const m = r.m; if (!m.pj) return; const G = pjGeo(m.ring); const Ls = outerLayers(r, G); const g = r.g;
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(front ? Ls.front : Ls.back, r.ox, r.oy); r.world();
  // a strap thrown over the top: hangs from the spikes down to the man climbing with it
  if (front) { for (const w of m.all) if (w.pjStrap && (w.state === 'pjOut' || w.state === 'pjSpikes')) { const S = G.sides[w.pjS]; const t = r.P(w.x + S.n.x * 0.4, w.y + S.n.y * 0.4, PUNJABI.outerH + 2), h = r.P(w.x, w.y, w.z + 46);
      g.globalAlpha = 1; g.strokeStyle = '#2a1a10'; g.lineWidth = 2; g.beginPath(); g.moveTo(t.x, t.y); g.quadraticCurveTo((t.x + h.x) / 2 + 1.5, (t.y + h.y) / 2, h.x, h.y); g.stroke(); g.strokeStyle = '#9a6a3a'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(t.x, t.y); g.quadraticCurveTo((t.x + h.x) / 2 + 1.5, (t.y + h.y) / 2, h.x, h.y); g.stroke(); } g.globalAlpha = 1; } }
/** is this world point outside the outer wall, and on which half (for draw order) */
export function pjOutside(m, x, y) { const G = pjGeo(m.ring); if (G.octSd(x, y) <= 0.05) return null; return isFrontSide(G.octSide(x, y)) ? 'front' : 'back'; }

// ---------------- camera + HUD ----------------
/** camera: frame a man high on either cage (head + the top of the wall in shot) */
export function punjabiCam(r, tx, ty, OY) { const m = r.m; let y = ty - 8;
  const hi = m.all.filter(w => !w.hidden && PJ_STATES.includes(w.state) && w.z > 34 && w.state !== 'pjWin');
  if (hi.length) { let Y = Infinity; for (const w of hi) Y = Math.min(Y, r.P(w.x, w.y, w.z + 64).y); y = Math.min(y, Y - OY + r.DHv / 2 - 22); }
  return { x: tx, y: Math.max(-320, y) }; }
const SHORT = { 'FRONT-LEFT': 'FL', 'FRONT-RIGHT': 'FR', 'BACK-LEFT': 'BL', 'BACK-RIGHT': 'BR' };
/** HUD: a countdown over every open door, the door referees' calls, a door strip under the clock, and what USE does (humans) */
export function drawPunjabiHud(r, h, Wd, Hd, fs, toS) { const m = r.m; if (!m.pj || r.plate) return; const G = pjGeo(m.ring), P = PUNJABI; h.save(); h.textAlign = 'center'; h.textBaseline = 'middle';
  for (const d of m.pj.doors) { const D = G.doors[d.i]; const p = toS(D.x, D.y, RING_Z + P.innerH * P.doorH + 14);
    if (d.state === 'open' || d.state === 'unlocking') { const s = d.state === 'open' ? String(Math.max(0, Math.ceil(d.t))) : '…'; const big = Math.round(fs * 1.25); h.font = `900 ${big}px "Arial Black", Impact, sans-serif`;
      const wv = h.measureText('60').width + fs * 0.7; h.fillStyle = 'rgba(5,8,18,0.78)'; h.fillRect(p.x - wv / 2, p.y - big * 0.62, wv, big * 1.24); h.fillStyle = d.state === 'open' && d.t <= 10 ? '#ff4b4b' : '#3fd06a'; h.fillRect(p.x - wv / 2, p.y + big * 0.5, wv * (d.state === 'open' ? Math.max(0, d.t) / P.doorTime : 0), big * 0.12);
      h.lineWidth = 3; h.strokeStyle = '#000'; h.strokeText(s, p.x, p.y); h.fillStyle = d.state === 'open' && d.t <= 10 && Math.floor(m.time * 4) % 2 ? '#ff6b6b' : '#fff'; h.fillText(s, p.x, p.y); }
    const rf = d.ref; if (rf.sayT > 0 && rf.say) { const q = toS(rf.x, rf.y, 62); h.font = `900 italic ${Math.round(fs * 0.7)}px "Arial Black", Impact, sans-serif`; h.lineWidth = 3; h.strokeStyle = '#000'; h.strokeText(rf.say, q.x, q.y); h.fillStyle = '#fff'; h.fillText(rf.say, q.x, q.y); } }
  if (m.phase === 'fight') { // door strip under the clock
    const y = fs * 3.05, gap = fs * 0.25; h.font = `900 ${Math.round(fs * 0.5)}px "Arial Black", Impact, sans-serif`; const cw = h.measureText('FL LOCKED').width + fs * 0.5, tot = m.pj.doors.length * (cw + gap) - gap; let x = Wd / 2 - tot / 2;
    for (const d of m.pj.doors) { const col = d.state === 'open' ? '#1f8a45' : d.state === 'locked' ? '#8a1f24' : d.state === 'unlocking' ? '#8a6a1f' : 'rgba(30,34,46,0.85)'; h.fillStyle = col; h.fillRect(x, y - fs * 0.36, cw, fs * 0.72);
      const txt = (SHORT[d.name] || '') + ' ' + (d.state === 'open' ? Math.max(0, Math.ceil(d.t)) : d.state === 'locked' ? 'LOCKED' : d.state === 'unlocking' ? '…' : 'SHUT'); h.fillStyle = '#fff'; h.fillText(txt, x + cw / 2, y); x += cw + gap; }
    // what USE does for a human player right now (keyboard, pad and the touch USE button)
    for (const w of m.all) { if (w.ctrl !== 0 && w.ctrl !== 1) continue; const hint0 = glyphText(pjHint(m, w), w.ctrl); if (!hint0) continue; const hint = (m.all.filter(x => x.ctrl === 0 || x.ctrl === 1).length > 1 ? 'P' + (w.ctrl + 1) + ' ' : '') + hint0; const q = { x: Wd / 2, y: Hd - fs * (w.ctrl === 1 ? 3.3 : 2.4) }; h.font = `800 ${Math.round(fs * 0.62)}px system-ui, sans-serif`; const tw = h.measureText(hint).width + fs * 0.6;
      h.fillStyle = 'rgba(5,8,18,0.72)'; h.fillRect(q.x - tw / 2, q.y - fs * 0.36, tw, fs * 0.72); h.fillStyle = '#ffd23c'; h.fillText(hint, q.x, q.y); } }
  h.restore(); }
