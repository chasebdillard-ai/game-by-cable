// >>> WWE PACK (this whole file belongs to the separate WWE Pack DLC; tests/dlc3.mjs skips what is between the markers)
// WWE Pack (DLC) venue 'nxt' — the 2026 WWE NXT Arena as seen on NXT on The CW every Tuesday (WWE Performance Center, Orlando).
// Matched by eye to the owner's reference photos (Hark workspace sources/wwe-nxt-2026-arena/IMG_2133-2139; never committed) and the
// 2024-26 set coverage (see src/data/packs/wwe/SOURCES.md). Everything is drawn in code; the only images are the self-drawn NXT
// wordmarks (data/packs/wwe/nxt/*.png, made by tools/real-packs/wwe-nxt-art.mjs).
//
// What is where:
//   static (baked once per match into the background layer, zero per-frame cost):
//     backdrop()  warehouse ceiling + the silver overhead truss grid with moving heads, black steel bleachers (tiered risers under every
//                 crowd row on the far sides, the crowd sits close on three sides), the frames of the two hanging LED screens
//     stage()     the entrance set: black tunnel between two tall LED walls, the big NXT logo screen over the tunnel, the curved truss arch
//                 of light squares, side truss towers, the glossy LED stage deck
//     ramp()      black gloss walkway with white LED edges down to the ring
//     floor()     the light-grey ringside mats
//   per frame (NxtFx, one shared 256x160 LED canvas repainted at ~15 fps, ~30 draw calls a frame):
//     drawSet()   LED walls / logo screen / hanging screens (idle: chrome NXT over black-and-white diagonal stripes; during an entrance the
//                 wrestler's own graphic in his entrance colour: name art over a retro grid + his duotone silhouette), the chasing arch
//                 squares, the LED stage floor, the LED strip along the barricade rail
//     light()     the NXT look: dark house, coloured side washes (cool purple/blue in a match, the wrestler's colour during his entrance),
//                 moving-head beams from the truss, strobes + CO2 jets on the entrance hit
//     cam()       entrance camera: frames the set on the stage hit, then tracks the wrestler down the ramp
import { cachedImg, seeded, shade } from '../engine/util.js';
import { drawCrisp } from './crisp.js';
import { getPose } from './sprite.js';

export const NXT_LOGO = 'data/packs/wwe/nxt/nxt-logo.png', NXT_WHITE = 'data/packs/wwe/nxt/nxt-logo-white.png';
const BW = 256, BH = 160, FPS = 15;
// board regions (texels)
const WL = { x: 0, y: 0, w: 64, h: 96 }, WR = { x: 64, y: 0, w: 64, h: 96 }, LG = { x: 128, y: 0, w: 128, h: 48 }, HG = { x: 128, y: 48, w: 128, h: 48 }, FL = { x: 0, y: 96, w: 256, h: 64 };
const hexRgb = hex => { const c = shade(hex || '#888888', 0).slice(1); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; };
const rgba = (hex, a) => { const c = shade(hex || '#888888', 0).slice(1); return `rgba(${parseInt(c.slice(0, 2), 16)},${parseInt(c.slice(2, 4), 16)},${parseInt(c.slice(4, 6), 16)},${a})`; };
const hsl = hex => { const c = shade(hex || '#888888', 0).slice(1); let r = parseInt(c.slice(0, 2), 16) / 255, g = parseInt(c.slice(2, 4), 16) / 255, b = parseInt(c.slice(4, 6), 16) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
/** the wrestler's second colour for his graphics: his entrance colour turned 225° round the wheel, kept bright (pink → cyan, gold → violet) */
export function partner(hex) { const [h0, s0] = hsl(hex); const h = (h0 + 225) % 360, S = Math.max(0.65, s0), L = 0.66; const k = n => (n + h / 30) % 12, a = S * Math.min(L, 1 - L);
  const f = n => Math.round(255 * (L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0'); return '#' + f(0) + f(8) + f(4); }
const MATCH_WASH = ['#6a3cff', '#2f7bff']; // the NXT house look in a match: cool violet from one side, blue from the other

// ============================================================================================ geometry
/** screen (design-unit) layout of the set, from the stage position; shared by the static and per-frame passes */
function setGeo(r) { const s = r.stageGeo || { x: -13.5, y: -13.5 }; const P = r.P.bind(r); const c = P(s.x - 3, s.y - 3, 10); // back edge of the deck, centre
  const cx = c.x, base = c.y; // facade base line (deck top at the back)
  return { cx, base, tunnel: { x0: cx - 16, x1: cx + 16, y0: base - 46, y1: base },
    wallL: { x0: cx - 64, x1: cx - 19, y0: base - 98, y1: base - 2 }, wallR: { x0: cx + 19, x1: cx + 64, y0: base - 98, y1: base - 2 },
    logo: { x0: cx - 64, x1: cx + 64, y0: base - 136, y1: base - 104 }, arch: { cx, cy: base - 2, rx: 88, ry: 158 }, towers: [cx - 78, cx + 78], top: base - 168 }; }
/** the two hanging LED screens over the far bleachers (world quads), angled with the bleacher side like the TV wide shots */
function hangQuads(G, rows) { const o = 6 + (G.apronW || 0.95) + (G.floorW || 4.6) + 1.0 + Math.max(4, rows) * 0.85 - 1.2; const zt = 110, zb = 88;
  return [[{ x: -o, y: 10.5 }, { x: -o, y: -1.5 }], [{ x: -1.5, y: -o }, { x: 10.5, y: -o }]].map(([a, b]) => ({ a, b, zt, zb })); }

// ============================================================================================ static layer
export function nxtBackdrop(r, b, A, G, LW, LH) { const rng = seeded(2026); const P = r.P.bind(r);
  // warehouse: black, a faint grey cast near the roof; roof girders and ducts (the PC is a converted warehouse)
  const sky = b.createLinearGradient(0, 0, 0, LH * 0.5); sky.addColorStop(0, '#0d0e12'); sky.addColorStop(1, '#040406'); b.fillStyle = sky; b.fillRect(0, 0, LW, LH * 0.5);
  b.fillStyle = '#15171c'; for (let x = -40; x < LW + 40; x += 64) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x + 6, 0); b.lineTo(LW / 2 + (x - LW / 2) * 0.55 + 3, 46); b.lineTo(LW / 2 + (x - LW / 2) * 0.55, 46); b.closePath(); b.fill(); }
  b.fillStyle = '#1b1d22'; b.fillRect(0, 8, LW, 2); b.fillRect(0, 30, LW, 1.5); b.fillStyle = '#121317'; b.fillRect(120, 18, LW - 240, 5); b.fillStyle = '#1f2127'; b.fillRect(120, 18, LW - 240, 1); // duct
  // overhead silver truss grid (box truss: two chords + zig-zag lacing) with moving heads and par cans hung under it
  const truss = (x0, y0, x1, y1, w = 3) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 4)); const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy * w, ny = ux * w;
    b.strokeStyle = '#8d939c'; b.lineWidth = 0.7; b.beginPath(); b.moveTo(x0, y0); b.lineTo(x1, y1); b.moveTo(x0 + nx, y0 + ny); b.lineTo(x1 + nx, y1 + ny); b.stroke();
    b.strokeStyle = 'rgba(160,166,176,0.55)'; b.lineWidth = 0.4; b.beginPath(); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n; b.moveTo(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0); b.lineTo(x0 + (x1 - x0) * t1 + nx, y0 + (y1 - y0) * t1 + ny); } b.stroke(); };
  const head = (x, y, lit) => { b.fillStyle = '#0c0d10'; b.fillRect(x - 2.2, y, 4.4, 3.6); b.fillStyle = '#262930'; b.fillRect(x - 2.2, y, 4.4, 0.8); b.fillStyle = lit ? '#f4f0ff' : '#3a3e48'; b.fillRect(x - 1, y + 2.6, 2, 1); };
  for (const [y, x0, x1] of [[6, 60, LW - 60], [26, 110, LW - 110], [48, 170, LW - 170]]) { truss(x0, y, x1, y); for (let x = x0 + 10; x < x1 - 6; x += 17 + Math.round(rng() * 6)) head(x, y + 3.2, rng() > 0.55); }
  for (const x of [160, 330, 480, 630, 800]) truss(LW / 2 + (x - LW / 2) * 1.2, 4, LW / 2 + (x - LW / 2) * 0.8, 52, 2.4); // cross trusses running toward the set
  // black steel bleachers under the far crowd: a tread + riser for every row (the fans are drawn over them in the crowd layer)
  bleachers(r, b, A, G);
  // hanging LED screen frames (the picture itself is drawn live by NxtFx.drawSet)
  for (const q of hangQuads(G, A.crowdRows ?? 10)) { const p1 = P(q.a.x, q.a.y, q.zt + 1.5), p2 = P(q.b.x, q.b.y, q.zt + 1.5), p3 = P(q.b.x, q.b.y, q.zb - 1.5), p4 = P(q.a.x, q.a.y, q.zb - 1.5);
    b.fillStyle = '#060608'; b.beginPath(); b.moveTo(p1.x, p1.y); b.lineTo(p2.x, p2.y); b.lineTo(p3.x, p3.y); b.lineTo(p4.x, p4.y); b.closePath(); b.fill(); b.strokeStyle = '#2a2d34'; b.lineWidth = 0.8; b.stroke();
    b.strokeStyle = '#4a4e58'; b.lineWidth = 0.5; for (const p of [p1, p2]) { b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(p.x, Math.max(0, p.y - 60)); b.stroke(); } } // rigging chains up into the truss
}
function bleachers(r, b, A, G) { const rows = Math.max(0, Math.min(16, A.crowdRows ?? 10)); if (rows < 2) return; const P = r.P.bind(r); const d0 = (G.apronW || 0.95) + (G.floorW || 4.6) + 1.0;
  const quad = (pts, col) => { b.fillStyle = col; b.beginPath(); pts.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.fill(); };
  const off = k => G.offset(d0 + k * 0.85 - 0.42);
  // back wall behind the top row (the upper railing + black drape), then the rows from the top down (nearer rows paint over farther ones)
  const top = off(rows), zt = (rows - 1) * 3.5; G.edges.forEach((e, i) => { if (e.front) return; const a = top[i], c = top[(i + 1) % top.length]; quad([P(a.x, a.y, zt + 18), P(c.x, c.y, zt + 18), P(c.x, c.y, zt), P(a.x, a.y, zt)], '#07070a');
    const r1 = P(a.x, a.y, zt + 9), r2 = P(c.x, c.y, zt + 9); b.strokeStyle = '#3a3d45'; b.lineWidth = 0.6; b.beginPath(); b.moveTo(r1.x, r1.y); b.lineTo(r2.x, r2.y); b.stroke(); });
  for (let k = rows - 1; k >= 0; k--) { const lo = off(k), hi = off(k + 1), z = k * 3.5;
    G.edges.forEach((e, i) => { if (e.front) return; const a0 = lo[i], a1 = lo[(i + 1) % lo.length], b0 = hi[i], b1 = hi[(i + 1) % hi.length];
      quad([P(a0.x, a0.y, z), P(a1.x, a1.y, z), P(b1.x, b1.y, z), P(b0.x, b0.y, z)], k % 2 ? '#111215' : '#0f1013'); // tread
      if (k > 0) { quad([P(a0.x, a0.y, z), P(a1.x, a1.y, z), P(a1.x, a1.y, z - 3.5), P(a0.x, a0.y, z - 3.5)], '#08080a'); // riser face
        const n0 = P(a0.x, a0.y, z), n1 = P(a1.x, a1.y, z); b.strokeStyle = '#2b2e35'; b.lineWidth = 0.45; b.beginPath(); b.moveTo(n0.x, n0.y); b.lineTo(n1.x, n1.y); b.stroke(); } }); } // aluminium nosing
}
export function nxtFloor(r, b, A, G, floorP) { // light-grey ringside mats: large panels with faint seams (IMG_2133-2136)
  const P = r.P.bind(r); b.save(); b.beginPath(); floorP.forEach((p, i) => { const q = P(p.x, p.y, 0); i ? b.lineTo(q.x, q.y) : b.moveTo(q.x, q.y); }); b.closePath(); b.clip();
  b.strokeStyle = 'rgba(0,0,0,0.10)'; b.lineWidth = 0.5; for (let k = -14; k <= 14; k += 2.4) { for (const [x0, y0, x1, y1] of [[k, -14, k, 14], [-14, k, 14, k]]) { const p = P(x0, y0), q = P(x1, y1); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.stroke(); } }
  b.restore(); }

/** the entrance set (replaces the generic stage when the venue is 'nxt'); records the live-screen rectangles for NxtFx */
export function nxtStage(r, b, A, R) { const s = r.stageGeo, P = r.P.bind(r); const S = setGeo(r); r.nxtSet = S;
  // skip fans behind the set (arena-tex seats() reads stageRect)
  r.stageRect = { x0: S.cx - 84, x1: S.cx + 84, y0: S.top - 4, y1: S.base + 18 };
  // deck (glossy black LED floor; its moving light is drawn live) + front lip
  const deck = [{ x: s.x - 3, y: s.y - 3 }, { x: s.x + 3.2, y: s.y - 3 }, { x: s.x + 3.2, y: s.y + 3.2 }, { x: s.x - 3, y: s.y + 3.2 }];
  for (const [i, j, k] of [[1, 2, -0.55], [2, 3, -0.4]]) { const a = P(deck[i].x, deck[i].y, 10), c = P(deck[j].x, deck[j].y, 10), d = P(deck[j].x, deck[j].y, 0), e = P(deck[i].x, deck[i].y, 0); b.fillStyle = shade('#16171c', k); b.beginPath(); b.moveTo(a.x, a.y); b.lineTo(c.x, c.y); b.lineTo(d.x, d.y); b.lineTo(e.x, e.y); b.closePath(); b.fill(); }
  b.fillStyle = '#0a0a0d'; r.poly(b, deck, 10); b.strokeStyle = 'rgba(255,255,255,0.05)'; b.lineWidth = 0.4; for (let k = 1; k < 6; k++) { const t = k / 6; const p = P(s.x - 3 + 6.2 * t, s.y - 3, 10), q = P(s.x - 3 + 6.2 * t, s.y + 3.2, 10), p2 = P(s.x - 3, s.y - 3 + 6.2 * t, 10), q2 = P(s.x + 3.2, s.y - 3 + 6.2 * t, 10); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.moveTo(p2.x, p2.y); b.lineTo(q2.x, q2.y); b.stroke(); }
  // facade: black masking everywhere the screens are not
  b.fillStyle = '#050507'; b.fillRect(S.cx - 72, S.logo.y0 - 12, 144, S.base - S.logo.y0 + 12);
  // tunnel: dark opening with a dim cool light at the back (wrestlers step out of it)
  const T = S.tunnel; const tg = b.createLinearGradient(0, T.y0, 0, T.y1); tg.addColorStop(0, '#0b0c12'); tg.addColorStop(0.7, '#171a26'); tg.addColorStop(1, '#242838'); b.fillStyle = tg; b.fillRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0);
  b.fillStyle = '#020203'; b.fillRect(T.x0, T.y0, 2, T.y1 - T.y0); b.fillRect(T.x1 - 2, T.y0, 2, T.y1 - T.y0); b.fillRect(T.x0, T.y0, T.x1 - T.x0, 2);
  // screen bezels (the pictures are live) + LED module grid on each
  for (const W of [S.wallL, S.wallR, S.logo]) { b.fillStyle = '#000'; b.fillRect(W.x0 - 1.5, W.y0 - 1.5, W.x1 - W.x0 + 3, W.y1 - W.y0 + 3); }
  // side truss towers + the curved arch truss the light squares hang on
  for (const x of S.towers) { b.fillStyle = '#1a1c21'; b.fillRect(x - 3, S.top + 8, 6, S.base - S.top - 8); b.strokeStyle = '#7c828c'; b.lineWidth = 0.5; b.beginPath(); for (let y = S.top + 8; y < S.base; y += 4) { b.moveTo(x - 3, y); b.lineTo(x + 3, y + 4); } b.stroke(); b.fillStyle = '#8d939c'; b.fillRect(x - 3, S.top + 8, 0.7, S.base - S.top - 8); b.fillRect(x + 2.3, S.top + 8, 0.7, S.base - S.top - 8); }
  const Ar = S.arch; b.strokeStyle = '#2c2f36'; b.lineWidth = 7; b.beginPath(); b.ellipse(Ar.cx, Ar.cy, Ar.rx, Ar.ry, 0, Math.PI, 2 * Math.PI); b.stroke(); b.strokeStyle = '#5c616b'; b.lineWidth = 0.5; b.beginPath(); b.ellipse(Ar.cx, Ar.cy, Ar.rx + 3.4, Ar.ry + 3.4, 0, Math.PI, 2 * Math.PI); b.ellipse(Ar.cx, Ar.cy, Ar.rx - 3.4, Ar.ry - 3.4, 0, Math.PI, 2 * Math.PI); b.stroke();
  // lamp bar along the top of the facade
  b.fillStyle = '#1a1c22'; b.fillRect(S.cx - 68, S.logo.y0 - 9, 136, 2.4); for (let k = 0; k < 11; k++) { const x = S.cx - 65 + k * 13; b.fillStyle = '#0e0f12'; b.fillRect(x - 2, S.logo.y0 - 6, 4, 3); b.fillStyle = '#d8dcff'; b.fillRect(x - 0.8, S.logo.y0 - 3.6, 1.6, 0.8); }
}
/** black gloss walkway, white LED strips along both edges (the live colour pulse runs along them in NxtFx) */
export function nxtRamp(r, b, A, R) { const s = r.stageGeo, P = r.P.bind(r), v = R.verts[0]; const g = rampGeo(r, R); r.nxtRamp = g; const Z4 = 4;
  for (const [m0, m1, k] of [[g.a, g.f, -0.5], [g.b, g.e, -0.65]]) { const a0 = P(m0.x, m0.y, Z4), a1 = P(m1.x, m1.y, Z4), a2 = P(m1.x, m1.y, 0), a3 = P(m0.x, m0.y, 0); b.fillStyle = shade('#1a1b20', k); b.beginPath(); b.moveTo(a0.x, a0.y); b.lineTo(a1.x, a1.y); b.lineTo(a2.x, a2.y); b.lineTo(a3.x, a3.y); b.closePath(); b.fill(); }
  b.fillStyle = '#0c0c0f'; r.poly(b, [g.a, g.b, g.e, g.f], Z4);
  const shine = b.createLinearGradient(P(g.a.x, g.a.y, Z4).x, 0, P(g.b.x, g.b.y, Z4).x, 0); shine.addColorStop(0, 'rgba(255,255,255,0)'); shine.addColorStop(0.5, 'rgba(255,255,255,0.05)'); shine.addColorStop(1, 'rgba(255,255,255,0)'); b.fillStyle = shine; r.poly(b, [g.a, g.b, g.e, g.f], Z4);
  for (const [m0, m1] of [[g.a, g.f], [g.b, g.e]]) { const a0 = P(m0.x, m0.y, Z4), a1 = P(m1.x, m1.y, Z4); b.strokeStyle = 'rgba(235,240,255,0.28)'; b.lineWidth = 2; b.beginPath(); b.moveTo(a0.x, a0.y); b.lineTo(a1.x, a1.y); b.stroke(); b.strokeStyle = '#f2f4ff'; b.lineWidth = 0.6; b.beginPath(); b.moveTo(a0.x, a0.y); b.lineTo(a1.x, a1.y); b.stroke(); }
}
function rampGeo(r, R) { const s = r.stageGeo, v = R.verts[0]; return { a: { x: s.x + 1.2, y: s.y + 2.2 }, b: { x: s.x + 2.2, y: s.y + 1.2 }, e: { x: v.x - 2.9, y: v.y - 3.9 }, f: { x: v.x - 3.9, y: v.y - 2.9 } }; }

// ============================================================================================ per frame
export class NxtFx {
  constructor(A) { this.A = A; this.c = document.createElement('canvas'); this.c.width = BW; this.c.height = BH; this.g = this.c.getContext('2d'); this.acc = 1; this.t = -1; this.ent = null; this.co2 = []; this.hit = 0; this.pyroN = 0; this.glow = new Map(); this.flash = 0; }
  /** the current entrant (plate + spot), his colours and his cached graphics */
  entrant(r) { const pl = r.plate, sp = r.spot; if (!pl || !pl.names || !pl.names.length) { this.ent = null; return null; }
    const key = pl.names.join('&'); if (this.ent && this.ent.key === key) return this.ent;
    const c1 = (sp && sp.c) || (r.tint && r.tint.c) || pl.color || '#b07cff'; const c2 = partner(c1); const m = r.m; const w = m && m.all.find(x => !x.hidden && x.state === 'entering') || null;
    this.ent = { key, pl, c1, c2, w, art: null, t0: this.t }; this.ent.art = this.entArt(this.ent); this.hit = 0.9; this.co2Fired = false; return this.ent; }
  /** per-entrant wall art, drawn once: WL = name art over a retro grid; WR = his duotone silhouette */
  entArt(E) { const a = document.createElement('canvas'); a.width = 128; a.height = 96; const g = a.getContext('2d'); const { c1, c2 } = E;
    for (const ox of [0, 64]) { const bg = g.createLinearGradient(0, 0, 0, 96); bg.addColorStop(0, shade(c1, -0.82)); bg.addColorStop(1, shade(c1, -0.55)); g.fillStyle = bg; g.fillRect(ox, 0, 64, 96); }
    // WL: perspective grid floor + horizon glow, a big triangle badge, the name stacked in heavy italic caps (fill c2, shadow c1)
    g.save(); g.beginPath(); g.rect(0, 0, 64, 96); g.clip(); g.strokeStyle = rgba(c1, 0.85); g.lineWidth = 0.7; for (let k = -10; k <= 10; k++) { g.beginPath(); g.moveTo(32 + k * 2, 58); g.lineTo(32 + k * 12, 96); g.stroke(); } for (let k = 0; k < 7; k++) { const y = 58 + Math.pow(k / 6, 1.8) * 38; g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
    const hz = g.createLinearGradient(0, 40, 0, 60); hz.addColorStop(0, rgba(c1, 0)); hz.addColorStop(1, rgba(c1, 0.75)); g.fillStyle = hz; g.fillRect(0, 40, 64, 18);
    g.fillStyle = rgba(c2, 0.55); g.beginPath(); g.moveTo(10, 30); g.lineTo(54, 30); g.lineTo(32, 70); g.closePath(); g.fill(); g.strokeStyle = c2; g.lineWidth = 1.2; g.stroke();
    const words = E.pl.names.length > 1 ? E.pl.names.map(n => n.split(' ').pop()) : E.pl.names[0].split(' '); const lines = words.slice(-3).map(x => x.toUpperCase()); const fs = Math.min(18, 44 / lines.length);
    lines.forEach((t, i) => { const y = 12 + i * (fs + 1) + (3 - lines.length) * 3; g.font = `italic 900 ${fs}px "Arial Black", Impact, sans-serif`; const tw = g.measureText(t).width; const sx = Math.min(1, 58 / tw); g.save(); g.translate(32, y); g.scale(sx, 1); g.transform(1, 0, -0.18, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillStyle = shade(c1, -0.2); g.fillText(t, 2.2, 2.2); g.lineWidth = 2.2; g.strokeStyle = '#0a0610'; g.strokeText(t, 0, 0); g.fillStyle = c2; g.fillText(t, 0, 0); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(-tw / 2, fs * 0.18, tw, 1); g.restore(); });
    g.restore();
    // WR: his silhouette, big, duotone (c1 shadows, c2 lights) with a radial glow behind and scanlines
    g.save(); g.beginPath(); g.rect(64, 0, 64, 96); g.clip(); const gl = g.createRadialGradient(96, 44, 2, 96, 44, 46); gl.addColorStop(0, rgba(c1, 0.75)); gl.addColorStop(1, rgba(c1, 0)); g.fillStyle = gl; g.fillRect(64, 0, 64, 96);
    if (E.w && E.w.look) { try { const t = document.createElement('canvas'); t.width = 64; t.height = 96; const tg = t.getContext('2d'); tg.imageSmoothingEnabled = false; drawCrisp(tg, E.w.look, getPose('taunt1'), 34, 196, 1, 3.4, {});
      // posterised duotone: dark pixels -> deep c1, light pixels -> c2 (the look of the wrestler graphics on the NXT walls)
      const id = tg.getImageData(0, 0, 64, 96), d = id.data; const lo = hexRgb(shade(c1, -0.35)), mid = hexRgb(c1), hi = hexRgb(c2);
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 40) continue; const L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; const c = L < 0.22 ? lo : L < 0.5 ? mid : hi; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
      tg.putImageData(id, 0, 0); g.drawImage(t, 64, 0); } catch (e) { } }
    g.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = 0; y < 96; y += 2) g.fillRect(64, y, 64, 1); g.restore(); return a; }
  // ---------------------------------------------------------------- board repaint (~15 fps)
  update(r, dt, time, cheer) { this.acc += dt || 0; this.flash = Math.max(0, this.flash - (dt || 0) * 2.5); this.hit = Math.max(0, this.hit - (dt || 0)); const E = this.entrant(r);
    // pyro on the stage (entrance.js fires it on the music's hit) -> CO2 jets + a strobe hit; entrants without pyro still get the CO2 blast
    let pn = 0; for (const s of r.sparks) if (s.kind === 'pyro' && s.x + s.y < -16) pn++; if (pn > this.pyroN + 6 || (E && !this.co2Fired && time - E.t0 > 1.0 && this.t >= 0)) { this.fireCO2(r); if (E) this.co2Fired = true; } this.pyroN = pn;
    if (this.acc < 1 / FPS && this.t >= 0) return; this.acc = 0; this.t = time || 0; const g = this.g, T = this.t;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#030304'; g.fillRect(0, 0, BW, BH);
    const logo = cachedImg(NXT_LOGO), white = cachedImg(NXT_WHITE);
    if (E) { const c1 = E.c1, c2 = E.c2, k = T - E.t0;
      // walls: his art, a shimmer sweeping down, the grid scrolling toward the camera (re-drawn lines over the art)
      g.drawImage(E.art, 0, 0, 128, 96, 0, 0, 128, 96); const sw = ((k * 50) % 140) - 30; const sh = g.createLinearGradient(0, sw - 10, 0, sw + 10); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.22)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 96);
      g.strokeStyle = rgba(c1, 0.9); g.lineWidth = 0.8; for (let i = 0; i < 4; i++) { const u = ((k * 0.7 + i / 4) % 1), y = 58 + u * u * 38; g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
      // logo screen + hanging screens: the name wide, NXT small, a colour bar racing under it
      for (const R of [LG, HG]) { g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip(); g.translate(R.x, R.y); const bg = g.createLinearGradient(0, 0, R.w, 0); bg.addColorStop(0, shade(c1, -0.75)); bg.addColorStop(0.5, shade(c1, -0.45)); bg.addColorStop(1, shade(c1, -0.75)); g.fillStyle = bg; g.fillRect(0, 0, R.w, R.h);
        g.strokeStyle = rgba(c1, 0.6); g.lineWidth = 0.6; for (let x = -R.h + ((k * 30) % 12); x < R.w; x += 12) { g.beginPath(); g.moveTo(x, R.h); g.lineTo(x + R.h * 0.6, 0); g.stroke(); }
        const nm = E.pl.names.join(' & ').toUpperCase(); g.font = `italic 900 17px "Arial Black", Impact, sans-serif`; const tw = g.measureText(nm).width, sx = Math.min(1, (R.w - 10) / tw); g.save(); g.translate(R.w / 2, R.h * 0.56); g.scale(sx, 1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = shade(c1, -0.1); g.fillText(nm, 1.8, 1.8); g.lineWidth = 2; g.strokeStyle = '#05030a'; g.strokeText(nm, 0, 0); g.fillStyle = c2; g.fillText(nm, 0, 0); g.restore();
        if (white) { g.globalAlpha = 0.9; g.drawImage(white, R.w / 2 - 14, 2, 28, 28 * white.height / white.width); g.globalAlpha = 1; } const bx = (k * 90) % (R.w + 40) - 40; g.fillStyle = c2; g.fillRect(bx, R.h - 4, 40, 2); g.restore(); }
    } else { // idle: the NXT look — chrome logo over black-and-white diagonal stripes (IMG_2139), light glints sliding across
      for (const R of [WL, WR, LG, HG]) { g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip(); g.translate(R.x, R.y); g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, R.w, R.h);
        const st = 22, off = (T * 9) % (st * 2); g.fillStyle = '#d6d8dd'; for (let x = -R.h - st * 2 + off; x < R.w + R.h; x += st * 2) { g.beginPath(); g.moveTo(x, R.h); g.lineTo(x + st * 0.8, R.h); g.lineTo(x + st * 0.8 + R.h * 0.9, 0); g.lineTo(x + R.h * 0.9, 0); g.closePath(); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i < 40; i++) { const rx = (i * 37.3) % R.w, ry = (i * 19.7) % R.h; g.fillRect(rx, ry, 1, 1); } // print grain
        const portrait = R.h > R.w; const lw = portrait ? R.w * 0.9 : R.w * 0.78; if (logo) { const lh = lw * logo.height / logo.width; g.globalAlpha = 0.92 + 0.08 * Math.sin(T * 2.4); g.drawImage(logo, (R.w - lw) / 2, (R.h - lh) / 2, lw, lh); g.globalAlpha = 1; }
        const gx = ((T * 60 + R.x) % (R.w + 60)) - 30; const gg = g.createLinearGradient(gx - 14, 0, gx + 14, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gg; g.fillRect(gx - 14, 0, 28, R.h); g.globalCompositeOperation = 'source-over'; g.restore(); }
    }
    // LED floor texture (stage deck + ramp pulse): fan of rays from the tunnel in the current colour
    const fc = E ? E.c1 : '#8a7cff'; g.save(); g.translate(FL.x, FL.y); g.fillStyle = '#000'; g.fillRect(0, 0, FL.w, FL.h); for (let k = 0; k < 12; k++) { const a0 = Math.PI / 2 * (0.02 + k / 12 * 0.92) + Math.sin(T * 0.8) * 0.03; g.fillStyle = k % 2 ? rgba(fc, 0.55) : rgba(fc, 0.12); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a0) * 400, Math.sin(a0) * 400 * FL.h / FL.w); g.lineTo(Math.cos(a0 + 0.06) * 400, Math.sin(a0 + 0.06) * 400 * FL.h / FL.w); g.closePath(); g.fill(); } // rays fan out from the tunnel (deck back corner) g.restore();
    if (cheer || this.flash > 0.3) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,255,255,${cheer ? 0.35 : this.flash * 0.5})`; g.fillRect(0, 0, BW, 96); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = 0.25; g.fillStyle = '#000'; for (let y = 1; y < 96; y += 2) g.fillRect(0, y, BW, 1); g.globalAlpha = 1; // LED rows
  }
  fireCO2(r) { const s = r.stageGeo; this.flash = 1; this.hit = Math.max(this.hit, 0.6); for (const [dx, dy] of [[-2.4, 3.4], [3.4, -2.4], [-0.6, 3.4], [3.4, -0.6]]) for (let i = 0; i < 16; i++) this.co2.push({ x: s.x + dx, y: s.y + dy, z: 10, t: -i * 0.02, vz: 95 + Math.random() * 25, sp: (Math.random() - 0.5) * 6 }); if (this.co2.length > 160) this.co2.splice(0, this.co2.length - 160); }
  // ---------------------------------------------------------------- draw the live surfaces (after the crowd layer, before the wrestlers)
  drawSet(r, g, G, dt) { const S = r.nxtSet; const Z = r.ZM, ox = r.ox, oy = r.oy, T = this.t; const E = this.ent; r.world();
    if (S) { const put = (R, W) => g.drawImage(this.c, R.x, R.y, R.w, R.h, W.x0, W.y0, W.x1 - W.x0, W.y1 - W.y0);
      put(WL, S.wallL); put(WR, S.wallR); put(LG, S.logo);
      // arch of light squares: chase in white (idle) or his colours (entrance); lit squares pulse on the hit
      const Ar = S.arch, n = 26; for (let k = 0; k < n; k++) { const a = Math.PI + (k + 0.5) / n * Math.PI; const x = Ar.cx + Math.cos(a) * Ar.rx, y = Ar.cy + Math.sin(a) * Ar.ry; const ph = (T * 2.2 - k * 0.17) % 1, on = E ? ph < 0.5 || this.hit > 0.2 : ph < 0.32;
        g.fillStyle = '#0b0c10'; g.fillRect(x - 2.6, y - 2.6, 5.2, 5.2); g.fillStyle = on ? (E ? (k % 2 ? E.c1 : E.c2) : '#eef0ff') : (E ? shade(E.c1, -0.6) : '#2a2c36'); g.fillRect(x - 2, y - 2, 1.7, 1.7); g.fillRect(x + 0.3, y - 2, 1.7, 1.7); g.fillRect(x - 2, y + 0.3, 1.7, 1.7); g.fillRect(x + 0.3, y + 0.3, 1.7, 1.7); }
      // LED deck: the ray fan, mapped onto the deck diamond (affine: tunnel edge -> front corner)
      const s = r.stageGeo, P = r.P.bind(r); const p1 = P(s.x - 3, s.y - 3, 10), p2 = P(s.x + 3.2, s.y - 3, 10), p4 = P(s.x - 3, s.y + 3.2, 10);
      g.save(); g.setTransform((p2.x - p1.x) / FL.w * Z * 1, (p2.y - p1.y) / FL.w * Z, (p4.x - p1.x) / FL.h * Z, (p4.y - p1.y) / FL.h * Z, p1.x * Z + ox, p1.y * Z + oy); g.globalAlpha = 0.55; g.globalCompositeOperation = 'lighter'; g.drawImage(this.c, FL.x, FL.y, FL.w, FL.h, 0, 0, FL.w, FL.h); g.restore(); r.world();
      // ramp edge pulse running toward the ring
      const RG = r.nxtRamp; if (RG) { const c = E ? E.c1 : '#c8ccff'; for (const [m0, m1] of [[RG.a, RG.f], [RG.b, RG.e]]) for (let j = 0; j < 3; j++) { const u = ((T * 0.6 + j / 3) % 1); const a0 = P(m0.x + (m1.x - m0.x) * u, m0.y + (m1.y - m0.y) * u, 4), a1 = P(m0.x + (m1.x - m0.x) * Math.min(1, u + 0.08), m0.y + (m1.y - m0.y) * Math.min(1, u + 0.08), 4); g.strokeStyle = c; g.lineWidth = 1.1; g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(a1.x, a1.y); g.stroke(); } } }
    // hanging screens (world quads over the far bleachers)
    for (const q of hangQuads(G, this.A.crowdRows ?? 10)) { const p1 = r.P(q.a.x, q.a.y, q.zt), p2 = r.P(q.b.x, q.b.y, q.zt), p4 = r.P(q.a.x, q.a.y, q.zb);
      g.setTransform((p2.x - p1.x) / HG.w * Z, (p2.y - p1.y) / HG.w * Z, (p4.x - p1.x) / HG.h * Z, (p4.y - p1.y) / HG.h * Z, p1.x * Z + ox, p1.y * Z + oy); g.drawImage(this.c, HG.x, HG.y, HG.w, HG.h, 0, 0, HG.w, HG.h); }
    r.world();
    // LED strip along the barricade top rail (IMG_2138: the rail glows in the wrestler's colour); idle = cool white
    const floorP = G.offset((G.apronW || 0.95) + (G.floorW || 4.6)); const col = E ? E.c1 : '#7c6cff'; g.strokeStyle = rgba(col, 0.85); g.lineWidth = 0.9; g.beginPath(); G.edges.forEach((e, i) => { if (e.front) return; const a = floorP[i], c = floorP[(i + 1) % floorP.length]; const p = r.P(a.x, a.y, 12.6), q = r.P(c.x, c.y, 12.6); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); }); g.stroke();
    g.setTransform(1, 0, 0, 1, 0, 0); }
  // ---------------------------------------------------------------- light pass (after the vignette; replaces the generic venue light)
  light(r, g, A, m, cheer, W, H) { const E = this.ent, T = this.t < 0 ? 0 : this.t, dt = r.fdt || 1 / 60; g.setTransform(1, 0, 0, 1, 0, 0);
    // dark house
    const house = A.houseLights ?? 0.06; const dark = Math.max(0, 0.3 * (1 - house) - 0.04); if (dark > 0) { g.fillStyle = `rgba(2,2,10,${dark.toFixed(3)})`; g.fillRect(0, 0, W, H); }
    // coloured side washes: two big soft pools from the left and right truss (match = violet/blue; entrance = his colours)
    const c1 = E ? E.c1 : MATCH_WASH[0], c2 = E ? E.c2 : MATCH_WASH[1]; const wob = Math.sin(T * 0.35) * 0.08;
    g.globalCompositeOperation = 'lighter'; this.pool(g, W * (0.08 + wob), H * 0.3, W * 0.55, c1, E ? 0.13 : 0.12); this.pool(g, W * (0.92 - wob), H * 0.35, W * 0.55, c2, E ? 0.11 : 0.1);
    if (E && r.spot) { const p = r.PX(r.spot.x, r.spot.y, (r.spot.z || 0) + 14); this.pool(g, p.x, p.y, W * 0.2, c1, 0.14 + this.hit * 0.25); }
    // moving-head beams from the overhead truss (screen top), sweeping slowly; during the entrance they converge on him
    const tgt = E && r.spot ? r.PX(r.spot.x, r.spot.y, (r.spot.z || 0) + 10) : r.PX(0, 0, 20); const n = W < 900 ? 4 : 6;
    for (let i = 0; i < n; i++) { const sx = W * (0.12 + i / (n - 1) * 0.76), sy = -H * 0.05; const sweep = Math.sin(T * 0.5 + i * 1.7) * W * (E ? 0.04 : 0.22); const tx = tgt.x + sweep + (i - (n - 1) / 2) * W * (E ? 0.02 : 0.09), ty = tgt.y + (E ? 0 : H * 0.15);
      this.beam(g, sx, sy, tx, ty, W * (E ? 0.03 : 0.045), i % 2 ? c2 : (E ? '#ffffff' : c1), (E ? 0.07 : 0.035) + this.hit * 0.06); }
    g.globalCompositeOperation = 'source-over';
    // strobe on the hit / big pops
    if ((this.hit > 0.35 && Math.floor(T * 30) % 3 === 0) || (cheer && A.strobe && Math.floor(m.time * 14) % 3 === 0)) { g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(0, 0, W, H); }
    // CO2 jets: white plumes shooting up from the stage front
    if (this.co2.length) { const Z = r.ZM; g.imageSmoothingEnabled = true; for (const c of this.co2) { c.t += dt; if (c.t < 0) continue; const z = c.z + c.vz * c.t - 70 * c.t * c.t; const p = r.PX(c.x, c.y, z); const a = Math.max(0, 0.5 - c.t * 0.5), rad = (1.6 + c.t * 11) * Z; if (a <= 0) continue;
        g.globalAlpha = a; g.drawImage(this.sprite('pool', '#eef2fa'), p.x + c.sp * c.t * Z - rad * 1.4, p.y - rad * 1.9, rad * 2.8, rad * 3.8); } g.globalAlpha = 1; g.imageSmoothingEnabled = false; this.co2 = this.co2.filter(c => c.t < 1.3); }
    // haze: slow drifting fog, a touch heavier around the set
    const hz = A.haze || 0; if (hz > 0) { for (let i = 0; i < 3; i++) { const x = ((i * 233 + T * (5 + i * 2) * r.ZM) % (W + 300)) - 150, y = H * (0.16 + i * 0.2); this.pool(g, x, y, W * 0.25, '#9aa0b4', Math.min(0.2, hz * 0.9)); } } }
  // light sprites (cached per colour, drawn scaled with smoothing): a soft radial pool and a beam cone — no per-frame gradients
  sprite(kind, col) { const key = kind + col; let c = this.glow.get(key); if (c) return c; c = document.createElement('canvas'); const g = c.getContext('2d');
    if (kind === 'pool') { c.width = c.height = 64; const gr = g.createRadialGradient(32, 32, 0.5, 32, 32, 32); gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(0.45, rgba(col, 0.42)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    else { c.width = 32; c.height = 128; const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(15, 0); g.lineTo(17, 0); g.lineTo(32, 128); g.lineTo(0, 128); g.closePath(); g.fill(); }
    if (this.glow.size > 40) this.glow.clear(); this.glow.set(key, c); return c; }
  pool(g, x, y, rad, col, a) { if (a <= 0.003) return; g.globalAlpha = Math.min(1, a); g.imageSmoothingEnabled = true; g.drawImage(this.sprite('pool', col), x - rad, y - rad, rad * 2, rad * 2); g.imageSmoothingEnabled = false; g.globalAlpha = 1; }
  beam(g, x0, y0, x1, y1, w, col, a) { const L = Math.hypot(x1 - x0, y1 - y0) || 1; g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); g.globalAlpha = Math.min(1, a * 1.6); g.imageSmoothingEnabled = true; g.drawImage(this.sprite('beam', col), -w, 0, w * 2, L); g.restore(); }
}
/** entrance camera: each entrance cuts to a wide shot of the whole set (walls, logo screen, arch), tilts down to the wrestler on the stage and
 *  follows him down the ramp. null = normal camera. */
export function nxtCam(r) { if (!r.plate || !r.spot || !r.nxtSet) return null; const s = r.spot, S = r.nxtSet; const p = r.P(s.x, s.y, s.z || 0);
  const onStage = (s.z || 0) >= 9 && Math.hypot(s.x - r.stageGeo.x, s.y - r.stageGeo.y) < 3.2; const wide = onStage && (r.plate.t || 0) < 1.0; const y = wide ? S.base - 66 : p.y - 30; // the shot opens on the whole set, then tilts down to him and follows him down the ramp
  const key = r.plate.names.join('&'), snap = r._nxtCamKey !== key; r._nxtCamKey = key; return { x: p.x - 480, y: y - 300, snap }; } // snap = cut to the set when a new wrestler's entrance starts
export const NXT_VENUE = { backdrop: nxtBackdrop, floor: nxtFloor, stage: nxtStage, ramp: nxtRamp };
// <<< WWE PACK
