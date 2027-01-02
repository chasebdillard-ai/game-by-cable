// >>> WWE PACK
// WWE Pack (DLC) venue 'rumble26' — Royal Rumble 2026, Riyadh Season Stadium at KAFD, Riyadh (Sat Jan 31 2026): a purpose-built temporary
// OUTDOOR stadium, night show. Matched by eye to the owner's reference photos (Hark workspace sources/wwe-royal-rumble-2026/IMG_2152-2157,
// IMG_2170; never committed). The only image files are the OFFICIAL event logo pieces (data/packs/wwe/rumble26/*.png, see SOURCES.md);
// the stadium, the gold stage, pillars, palms, lattice, LED content and fireworks are drawn in code.
//
// Layout (design units of the static layer; iso(0,0) = (480,300)). The set is taller than the 620-unit static layer reaches upward, so
// everything above layer y=0 (sky, KAFD towers, the upper bowl, the top of the set) is baked ONCE into a second "up" canvas (UP units
// tall) drawn right above the background layer each frame — one extra drawImage, nothing else.
//   static  backdrop()  night sky, KAFD skyline, the open-air stadium bowl (world-space tiers of seated fans rising away from the floor,
//                       aisles, a balcony fascia, rim light masts)
//           stage()     wide stage deck, the orange Najdi-style facade with crenellations + the green arch tunnel, black frames of the
//                       header banner / centre LED wall / side screens, truss rigs with lamp rows, side scaffold towers
//   frame   Rumble26Fx  ONE shared 256x192 LED canvas repainted at ~15 fps: header banner (ROYAL RUMBLE with palms on a desert sunset),
//                       centre wall (palms + sunset + the lockup; the wrestler's name during his entrance; flashes on pops), side screens,
//                       the four gold Arabic-lattice LED pillars (shimmer sweeps), ROYAL RUMBLE ribbon boards on the balcony; fireworks
//                       over the open stadium + stage pyro on entrances (pre-match and every Rumble entrant) and on the winner.
//           light()     night: dark house, warm key light on the ring, sweeping white stadium beams, green lasers on big moments
//           rumble26Cam entrance camera: opens wide on the set, tilts down to the wrestler and follows him down the ramp.
import { cachedImg, seeded, shade } from '../engine/util.js';

export const RR = { lock: 'data/packs/wwe/logos/royal-rumble.png', word: 'data/packs/wwe/rumble26/rr-word.png', w: 'data/packs/wwe/rumble26/rr-w.png' };
const UP = 280;              // design units baked above the static layer (sky + upper bowl + top of the set)
const BW = 256, BH = 202, FPS = 12;
const HD = { x: 0, y: 0, w: 256, h: 28 }, WALL = { x: 0, y: 28, w: 160, h: 100 }, SIDE = { x: 160, y: 28, w: 96, h: 56 }, PIL = { x: 160, y: 84, w: 20, h: 100 }, RIB = { x: 0, y: 186, w: 256, h: 14 };
const rgba = (hex, a) => { const c = shade(hex || '#888888', 0).slice(1); return `rgba(${parseInt(c.slice(0, 2), 16)},${parseInt(c.slice(2, 4), 16)},${parseInt(c.slice(4, 6), 16)},${a})`; };
const GOLD = '#e8a23a', GOLD_D = '#8a4e12', ORANGE = '#f07a1c', GREEN = '#1c8a3c';

// ============================================================================================ geometry
/** the set, in static-layer design units (shared by the static painters and the per-frame pass) */
function setGeo(r) { const P = r.P.bind(r); const c = { x: -14.6, y: -14.6 }, t = { x: 0.7071, y: -0.7071 }, n = { x: 0.7071, y: 0.7071 };
  const W = (u, v, z = 10) => P(c.x + t.x * u + n.x * v, c.y + t.y * u + n.y * v, z); const base = W(0, -2.8).y, cx = W(0, 0).x;
  const deck = [[-10, 4.0], [10, 4.0], [10, -2.8], [-10, -2.8]].map(([u, v]) => ({ x: c.x + t.x * u + n.x * v, y: c.y + t.y * u + n.y * v }));
  const fp = [-7.9, 7.9].map(u => W(u, 4.6, 0)); // front pillars stand on the floor beside the top of the ramp
  return { c, t, n, cx, base, deck,
    facade: { x0: cx - 150, x1: cx + 150, y0: base - 66, y1: base }, arch: { cx, w: 38, h: 50 },
    wall: { x0: cx - 92, x1: cx + 92, y0: base - 232, y1: base - 74 }, header: { x0: cx - 176, x1: cx + 176, y0: base - 290, y1: base - 250 },
    sides: [[cx - 236, cx - 160], [cx + 160, cx + 236]].map(([x0, x1]) => ({ x0, x1, y0: base - 190, y1: base - 124 })),
    pillars: [{ x: cx - 104, w: 13, y0: base - 262, y1: base }, { x: cx + 104, w: 13, y0: base - 262, y1: base }, { x: fp[0].x, w: 17, y0: base - 300, y1: fp[0].y }, { x: fp[1].x, w: 17, y0: base - 300, y1: fp[1].y }],
    truss: [{ y: base - 244, x0: cx - 184, x1: cx + 184 }, { y: base - 70, x0: cx - 156, x1: cx + 156 }] }; }

// ============================================================================================ static painters (used for the layer AND the up canvas)
let crowdTile = null;
function crowdPattern(b, Z) { if (!crowdTile) { const c = document.createElement('canvas'); c.width = 157; c.height = 61; const g = c.getContext('2d'); const rng = seeded(31);
    g.fillStyle = '#121014'; g.fillRect(0, 0, 157, 61); const body = ['#d8d6d0', '#c8c6c0', '#e6e4de', '#1a1a1e', '#26262c', '#1e1e24', '#2c2c34', '#9a2030', '#34343c', '#101014'], head = ['#e0ded8', '#a82232', '#cfcdc6', '#1a1a1e', '#6a4a30', '#8a6044', '#1a1a1e'];
    for (let y = 0; y < 61; y += 5 + (rng() < 0.2 ? 1 : 0)) for (let x = Math.floor(rng() * 3); x < 155; x += 3 + Math.floor(rng() * 3)) { if (rng() < 0.12) continue; g.fillStyle = body[Math.floor(rng() * body.length)]; g.fillRect(x, y + 2, 3, 3); g.fillStyle = head[Math.floor(rng() * head.length)]; g.fillRect(x + 0.5, y, 2, 2); if (rng() < 0.05) { g.fillStyle = '#fffbe8'; g.fillRect(x + 1, y - 1, 1, 1); } } // phone lights
    crowdTile = c; }
  const p = b.createPattern(crowdTile, 'repeat'); try { p.setTransform(new DOMMatrix().scale(Math.max(0.34, 1 / Z * 1.15))); } catch (e) { } return p; }
function sky(b, LW) { const gr = b.createLinearGradient(0, -UP, 0, 140); gr.addColorStop(0, '#020309'); gr.addColorStop(0.55, '#070b1c'); gr.addColorStop(1, '#15182c'); b.fillStyle = gr; b.fillRect(0, -UP, LW, UP + 140);
  const rng = seeded(1131); for (let i = 0; i < 140; i++) { b.fillStyle = rng() > 0.85 ? '#fff4d8' : '#c8d2ff'; b.globalAlpha = 0.35 + rng() * 0.5; b.fillRect(Math.round(rng() * LW), Math.round(-UP + rng() * (UP + 40)), 1, 1); } b.globalAlpha = 1; }
/** KAFD towers behind the stadium (IMG_2153/2157): glass towers with window grids, a few with green crowns */
function skyline(b, LW) { const rng = seeded(2026);
  for (const side of [0, 1]) for (let i = 0; i < 9; i++) { const w = 16 + rng() * 26, h = 90 + rng() * 170, x = side ? LW - 20 - i * 46 - rng() * 20 : 20 + i * 46 + rng() * 20, y1 = 60 + rng() * 30, y0 = y1 - h;
    b.fillStyle = '#0a0e1a'; b.fillRect(x, y0, w, h); b.fillStyle = 'rgba(120,150,200,0.12)'; b.fillRect(x, y0, 2, h);
    for (let yy = y0 + 4; yy < y1 - 2; yy += 4) for (let xx = x + 2; xx < x + w - 2; xx += 3) if (rng() < 0.32) { b.fillStyle = rng() < 0.8 ? 'rgba(255,226,170,0.55)' : 'rgba(170,210,255,0.5)'; b.fillRect(xx, yy, 1.4, 1.6); }
    if (rng() < 0.35) { b.fillStyle = '#35d070'; b.fillRect(x, y0 - 3, w, 3); b.fillStyle = 'rgba(53,208,112,0.18)'; b.fillRect(x - 4, y0 - 10, w + 8, 10); }
    if (rng() < 0.3) { b.fillStyle = '#ff3a3a'; b.fillRect(x + w / 2 - 0.6, y0 - 6, 1.2, 1.2); } } }
/** the open-air bowl: tiers of seated fans in world space, rising away from the floor on every side */
export function bowl(r, b, A, G) { const P = r.P.bind(r); const Z = r.ZM; const pat = crowdPattern(b, Z); const rows = Math.max(0, Math.min(16, A.crowdRows ?? 12));
  const o0 = (G.apronW || 0.95) + (G.floorW || 4.6) + 1.0 + rows * 0.85, z0 = rows * 3.5; const N = 18; r.rr26Ribbons = [];
  const band = (o1, za, o2, zb, fill) => { const a = G.offset(o1), c = G.offset(o2); for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; const e = G.edges[i]; if (e && e.front) continue; // the camera never sees past the front stands
      b.beginPath(); let p = P(a[i].x, a[i].y, za); b.moveTo(p.x, p.y); p = P(a[j].x, a[j].y, za); b.lineTo(p.x, p.y); p = P(c[j].x, c[j].y, zb); b.lineTo(p.x, p.y); p = P(c[i].x, c[i].y, zb); b.lineTo(p.x, p.y); b.closePath(); b.fillStyle = fill; b.fill(); } };
  for (let k = N - 1; k >= 0; k--) { const oa = o0 + k * 0.9, za = z0 + k * 4.4 + (k >= 8 ? 10 : 0); band(oa, za, oa + 0.92, za + 4.4, pat); band(oa, za, oa + 0.92, za + 4.4, `rgba(4,6,16,${(0.06 + k / N * 0.42).toFixed(3)})`);
    if (k === 8) { band(oa - 0.05, za - 10, oa, za, '#0b0b10'); r.rr26Ribbons.push({ o: oa - 0.02, z: za - 9.5, h: 8.5 }); } } // balcony fascia with the LED ribbon board
  // aisles: darker radial stairs every ~9 units, and the rim
  b.strokeStyle = 'rgba(10,10,14,0.55)'; b.lineWidth = 1.2; const a0 = G.offset(o0), a1 = G.offset(o0 + N * 0.9); for (let i = 0; i < a0.length; i++) { const e = G.edges[i]; if (e && e.front) continue; const j = (i + 1) % a0.length;
    for (let s = 0.08; s < 1; s += 0.16) { const p = P(a0[i].x + (a0[j].x - a0[i].x) * s, a0[i].y + (a0[j].y - a0[i].y) * s, z0), q = P(a1[i].x + (a1[j].x - a1[i].x) * s, a1[i].y + (a1[j].y - a1[i].y) * s, z0 + N * 4.4 + 10); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.stroke(); } }
  const oR = o0 + N * 0.9, zR = z0 + N * 4.4 + 10; band(oR, zR, oR + 0.4, zR + 6, '#1b1c24'); band(oR, zR + 6, oR + 0.45, zR + 7, '#3a3c48');
  // light masts on the rim: steel pole + lamp bank
  const rim = G.offset(oR + 0.2); for (let i = 0; i < rim.length; i++) { const e = G.edges[i]; if (e && e.front) continue; const j = (i + 1) % rim.length; for (const s of [0.22, 0.78]) { const x = rim[i].x + (rim[j].x - rim[i].x) * s, y = rim[i].y + (rim[j].y - rim[i].y) * s; const p = P(x, y, zR + 6), q = P(x, y, zR + 70);
      b.fillStyle = '#2a2d36'; b.fillRect(p.x - 1, q.y, 2, p.y - q.y); b.fillStyle = '#15161c'; b.fillRect(q.x - 11, q.y - 9, 22, 10); b.fillStyle = '#fffbe6'; for (let k = 0; k < 5; k++) for (let l = 0; l < 2; l++) b.fillRect(q.x - 10 + k * 4.2, q.y - 8 + l * 4.5, 3.2, 3.5);
      const gl = b.createRadialGradient(q.x, q.y - 4, 2, q.x, q.y - 4, 40); gl.addColorStop(0, 'rgba(255,250,225,0.5)'); gl.addColorStop(1, 'rgba(255,250,225,0)'); b.fillStyle = gl; b.fillRect(q.x - 40, q.y - 44, 80, 80); r.rr26Masts = r.rr26Masts || []; r.rr26Masts.push({ x: q.x, y: q.y - 4 }); } } }
/** the open end behind the stage (no stands there: the KAFD towers and the sky show, IMG_2153) — a clip that excludes it */
function clipOpenEnd(r, b, pad = 0) { const S = setGeo(r); b.beginPath(); b.rect(-200, -UP - 50, 1400, 1000); b.moveTo(S.cx - 262 - pad, -UP - 50); b.lineTo(S.cx - 262 - pad, S.base + 8); b.lineTo(S.cx + 262 + pad, S.base + 8); b.lineTo(S.cx + 262 + pad, -UP - 50); b.closePath(); b.clip('evenodd'); }
function paintFar(r, b, A, G, LW) { r.rr26Masts = []; sky(b, LW); skyline(b, LW); b.save(); clipOpenEnd(r, b); bowl(r, b, A, G); b.restore(); }

/** the set's static parts: deck, facade, arch tunnel, frames, truss, scaffolds (the LED contents + pillars are drawn per frame) */
export function paintSet(r, b, A) { const S = r.rr26 = setGeo(r); const P = r.P.bind(r); const { cx, base } = S;
  // side scaffold towers under the side screens + the rear structure behind the wall
  b.fillStyle = '#0a0a0e'; for (const sd of S.sides) { b.fillRect(sd.x0 + 8, sd.y1, sd.x1 - sd.x0 - 16, base - sd.y1); b.strokeStyle = 'rgba(120,124,136,0.5)'; b.lineWidth = 0.6; for (let y = sd.y1; y < base; y += 10) { b.beginPath(); b.moveTo(sd.x0 + 8, y); b.lineTo(sd.x1 - 8, y + 10); b.moveTo(sd.x1 - 8, y); b.lineTo(sd.x0 + 8, y + 10); b.stroke(); } }
  b.fillStyle = '#07070a'; b.fillRect(S.wall.x0 - 12, S.wall.y0 - 6, S.wall.x1 - S.wall.x0 + 24, base - S.wall.y0 + 6);
  // frames (black bezels) of the LED surfaces
  const frame = R => { b.fillStyle = '#050506'; b.fillRect(R.x0 - 3, R.y0 - 3, R.x1 - R.x0 + 6, R.y1 - R.y0 + 6); b.fillStyle = '#1c1c22'; b.fillRect(R.x0 - 3, R.y0 - 3, R.x1 - R.x0 + 6, 1); };
  frame(S.wall); frame(S.header); S.sides.forEach(frame);
  // truss rigs with lamp rows (IMG_2154: white lamps along a box truss under the header and over the set)
  for (const T of S.truss) { b.strokeStyle = '#8a8e98'; b.lineWidth = 0.8; b.beginPath(); b.moveTo(T.x0, T.y); b.lineTo(T.x1, T.y); b.moveTo(T.x0, T.y + 5); b.lineTo(T.x1, T.y + 5); b.stroke(); b.lineWidth = 0.4; b.beginPath(); for (let x = T.x0; x < T.x1; x += 5) { b.moveTo(x, T.y); b.lineTo(x + 5, T.y + 5); } b.stroke();
    for (let x = T.x0 + 6; x < T.x1 - 4; x += 13) { b.fillStyle = '#121218'; b.fillRect(x - 2, T.y + 5, 4, 4); b.fillStyle = '#fffdf0'; b.beginPath(); b.arc(x, T.y + 8, 1.6, 0, 7); b.fill(); } }
  // deck (raised black stage with a lit lip)
  b.fillStyle = '#0c0a0a'; r.poly(b, S.deck, 10); b.fillStyle = '#060505'; const f0 = P(S.deck[0].x, S.deck[0].y, 10), f1 = P(S.deck[1].x, S.deck[1].y, 10); b.beginPath(); b.moveTo(f0.x, f0.y); b.lineTo(f1.x, f1.y); b.lineTo(f1.x, f1.y + 10); b.lineTo(f0.x, f0.y + 10); b.closePath(); b.fill();
  b.strokeStyle = rgba(ORANGE, 0.9); b.lineWidth = 0.9; b.beginPath(); b.moveTo(f0.x, f0.y); b.lineTo(f1.x, f1.y); b.stroke();
  // facade: orange Najdi-style building (IMG_2153/2157): lit panels, triangular crenellations, vents, pilasters; green arch tunnel in the middle
  const F = S.facade; const fg = b.createLinearGradient(0, F.y0, 0, F.y1); fg.addColorStop(0, '#f2a040'); fg.addColorStop(0.5, '#d46a1c'); fg.addColorStop(1, '#8a3a0e'); b.fillStyle = fg; b.fillRect(F.x0, F.y0, F.x1 - F.x0, F.y1 - F.y0);
  b.fillStyle = '#f7c46a'; for (let x = F.x0; x < F.x1 - 2; x += 8) { b.beginPath(); b.moveTo(x, F.y0); b.lineTo(x + 4, F.y0 - 5); b.lineTo(x + 8, F.y0); b.closePath(); b.fill(); }
  b.fillStyle = 'rgba(70,24,6,0.55)'; for (let x = F.x0 + 6; x < F.x1 - 6; x += 24) { if (Math.abs(x + 6 - cx) < S.arch.w / 2 + 8) continue; b.fillRect(x, F.y0 + 8, 12, 3); for (let k = 0; k < 3; k++) { b.beginPath(); b.moveTo(x + 2 + k * 4, F.y0 + 18); b.lineTo(x + 4 + k * 4, F.y0 + 14); b.lineTo(x + 6 + k * 4, F.y0 + 18); b.closePath(); b.fill(); } b.fillRect(x + 2, F.y0 + 26, 8, F.y1 - F.y0 - 30); }
  b.fillStyle = 'rgba(255,220,150,0.25)'; for (let x = F.x0 + 18; x < F.x1; x += 24) b.fillRect(x, F.y0 + 4, 2, F.y1 - F.y0 - 4);
  const Aw = S.arch.w, Ah = S.arch.h, ax = cx - Aw / 2, ay = base - Ah; b.fillStyle = GREEN; b.beginPath(); b.moveTo(ax - 4, base); b.lineTo(ax - 4, ay + Aw / 2); b.arc(cx, ay + Aw / 2, Aw / 2 + 4, Math.PI, 0); b.lineTo(ax + Aw + 4, base); b.closePath(); b.fill();
  const tg = b.createLinearGradient(0, ay, 0, base); tg.addColorStop(0, '#1a0c04'); tg.addColorStop(1, '#4a2208'); b.fillStyle = tg; b.beginPath(); b.moveTo(ax, base); b.lineTo(ax, ay + Aw / 2); b.arc(cx, ay + Aw / 2, Aw / 2, Math.PI, 0); b.lineTo(ax + Aw, base); b.closePath(); b.fill();
  b.fillStyle = 'rgba(255,200,120,0.35)'; b.fillRect(cx - 1, ay + Aw / 2, 2, Ah - Aw / 2); // the tunnel light
  // small official-logo panels either side of the arch (IMG_2153)
  const lock = cachedImg(RR.lock); if (lock && lock.width) for (const sgn of [-1, 1]) { const w = 46, h = w * lock.height / lock.width, x = cx + sgn * (Aw / 2 + 34) - w / 2, y = base - 44; b.fillStyle = '#1a0a04'; b.fillRect(x - 3, y - 3, w + 6, h + 6); b.drawImage(lock, x, y, w, h); }
  // crowd keep-out: no fan sprites in front of the set or round the pillars (arena-tex seats())
  r.stageRect = { x0: cx - 250, x1: cx + 250, y0: -9999, y1: base + 74 }; r.stageScreen = null; }
export function stadiumBackdrop(r, b, A, G, LW, LH) { paintFar(r, b, A, G, LW); }
export function stadiumStage(r, b, A, R) { paintSet(r, b, A); }

// ============================================================================================ per frame
export class Rumble26Fx {
  constructor(A) { this.A = A; this.c = document.createElement('canvas'); this.c.width = BW; this.c.height = BH; this.g = this.c.getContext('2d'); this.acc = 1; this.t = -1; this.fw = []; this.hit = 0; this.laser = 0; this.entKey = ''; this.up = null; this.upKey = null; }
  /** the bake of everything above the static layer (sky, upper bowl, top of the set) — rebuilt whenever the layers are */
  buildUp(r) { const Z = r.ZM, LW = 960; const c = document.createElement('canvas'); c.width = Math.ceil(LW * Z); c.height = Math.ceil(UP * Z); const b = c.getContext('2d'); b.imageSmoothingEnabled = false; b.setTransform(Z, 0, 0, Z, 0, UP * Z);
    const R = r.m.ring, G = R.multi ? R.outline : R; const masts = r.rr26Masts; paintFar(r, b, this.A, G, LW); r.rr26Masts = masts.length ? masts : r.rr26Masts; paintSet(r, b, this.A); this.up = c; this.upKey = r.bg; }
  onRumble(r, e) { if (e.kind === 'entry') { this.show(r, 3, e.color); this.stagePyro(r, e.color); this.hit = 1; this.laser = 2.5; this.entry = { name: e.name, n: e.n, c: e.color || GOLD, t: 0 }; }
    else if (e.kind === 'win') { this.show(r, 18, GOLD, 5); this.show(r, 5, GOLD, 0.3); this.stagePyro(r, GOLD); this.laser = 6; } else if (e.kind === 'allin') this.show(r, 4, '#ffffff'); }
  /** fireworks over the open stadium: n bursts spread over `over` seconds */
  show(r, n, col, over = 1.6) { for (let i = 0; i < n; i++) this.fw.push({ d: Math.random() * over, x: 480 + (Math.random() - 0.5) * 760, y: -UP * 0.75 + Math.random() * UP * 0.55, c: Math.random() < 0.5 ? col || GOLD : ['#ffd23c', '#ffffff', '#35d070', '#ff5a3a', '#f08a1c'][Math.floor(Math.random() * 5)], p: null, t: 0 }); }
  stagePyro(r, col) { const S = r.rr26; if (!S) return; for (const P of S.pillars) this.fw.push({ d: 0, jet: true, x: P.x, y: P.y0 + 2, c: col || ORANGE, t: 0 }); for (let k = -2; k <= 2; k++) this.fw.push({ d: 0.15 + Math.abs(k) * 0.08, jet: true, x: S.cx + k * 40, y: S.base + 2, c: '#ffd9a0', t: 0, low: true }); }
  update(r, dt, time, cheer) { dt = Math.min(dt || 0, 0.1); this.hit = Math.max(0, this.hit - dt); this.laser = Math.max(0, this.laser - dt); if (this.entry) { this.entry.t += dt; if (this.entry.t > 6) this.entry = null; }
    // pre-match entrances: fireworks + stage pyro when each wrestler hits the stage
    const pl = r.plate; const key = pl && pl.names ? pl.names.join('&') : ''; if (key && key !== this.entKey) { this.stagePyro(r, (r.spot && r.spot.c) || GOLD); this.show(r, 4, (r.spot && r.spot.c) || GOLD); this.laser = 3; } this.entKey = key;
    if (cheer && Math.random() < dt * 0.6) this.show(r, 1, GOLD);
    for (const f of this.fw) { if (f.d > 0) { f.d -= dt; continue; } f.t += dt; if (!f.jet && !f.p) { f.p = []; const n = 56; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * 0.2, v = 52 + Math.random() * 30; f.p.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8 }); } }
      if (f.p) for (const q of f.p) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 26 * dt; q.vx *= 1 - dt * 0.9; q.vy *= 1 - dt * 0.5; } }
    this.fw = this.fw.filter(f => f.d > 0 || f.t < (f.jet ? 1.1 : 2.0));
    this.acc += dt; if (this.acc < 1 / FPS && this.t >= 0) return; this.acc = 0; this.t = time || 0; this.paint(r, cheer); }
  /** the still parts of the LED content (desert sunset + palms behind every screen, the pillar lattice), drawn ONCE */
  scenery() { const c = document.createElement('canvas'); c.width = BW; c.height = BH; const g = c.getContext('2d');
    const sunset = (R, shift = 0) => { const gr = g.createLinearGradient(0, R.y, 0, R.y + R.h); gr.addColorStop(0, '#2a0a06'); gr.addColorStop(0.45, '#b0380e'); gr.addColorStop(0.75, '#f08a1c'); gr.addColorStop(1, '#ffd070'); g.fillStyle = gr; g.fillRect(R.x, R.y, R.w, R.h);
      g.fillStyle = 'rgba(255,230,160,0.8)'; g.beginPath(); g.arc(R.x + R.w * (0.5 + 0.06 * shift), R.y + R.h * 0.8, R.h * 0.2, Math.PI, 0); g.fill();
      g.fillStyle = '#3a1406'; g.beginPath(); g.moveTo(R.x, R.y + R.h); for (let x = 0; x <= R.w; x += 8) g.lineTo(R.x + x, R.y + R.h * (0.86 + 0.05 * Math.sin(x * 0.09 + shift))); g.lineTo(R.x + R.w, R.y + R.h); g.closePath(); g.fill(); };
    const palm = (x, y, h, sway, col = '#0e2a10') => { g.strokeStyle = col; g.lineWidth = Math.max(1, h * 0.06); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + sway * 0.5, y - h * 0.5, x + sway, y - h); g.stroke(); const tx = x + sway, ty = y - h; g.fillStyle = col;
      for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.5; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * h * 0.45, ty + Math.sin(a) * h * 0.3 - h * 0.08, tx + Math.cos(a) * h * 0.6, ty + Math.sin(a) * h * 0.25 + h * 0.18); g.lineTo(tx + Math.cos(a) * h * 0.55, ty + Math.sin(a) * h * 0.25 + h * 0.2); g.closePath(); g.fill(); } };
    { const R = HD; sunset(R, 1); palm(R.x + 22, R.y + R.h, 24, 4); palm(R.x + R.w - 22, R.y + R.h, 24, -4); palm(R.x + 44, R.y + R.h, 18, -3, '#14361a');
      g.fillStyle = '#0a0705'; g.fillRect(R.x + 58, R.y + 3, R.w - 116, R.h - 6); g.fillStyle = '#c8a040'; g.fillRect(R.x + 58, R.y + 3, R.w - 116, 1); g.fillRect(R.x + 58, R.y + R.h - 4, R.w - 116, 1); }
    { const R = WALL; sunset(R, 2); for (let k = 0; k < 6; k++) palm(R.x + 8 + k * 29 + ((k * 13) % 7), R.y + R.h, 34 + ((k * 17) % 20), (k % 2 ? 5 : -5), k % 2 ? '#102c12' : '#0a200c'); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(R.x, R.y, R.w, R.h); }
    { const R = SIDE; sunset(R, 3); palm(R.x + 10, R.y + R.h, 26, 4); palm(R.x + R.w - 10, R.y + R.h, 26, -4); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(R.x, R.y, R.w, R.h); }
    // pillar: gold Arabic lattice (a chain of lozenges with star knots + side hooks) on dark amber (IMG_2154 / IMG_2170)
    { const R = PIL; g.fillStyle = '#3a1a06'; g.fillRect(R.x, R.y, R.w, R.h); g.strokeStyle = '#ffc24a'; g.lineWidth = 1.5; const cx = R.x + R.w / 2; const step = 10; g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip();
      for (let y = R.y - step; y < R.y + R.h + step; y += step) { g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + 6, y + step / 2); g.lineTo(cx, y + step); g.lineTo(cx - 6, y + step / 2); g.closePath(); g.stroke(); g.fillStyle = '#ffd98a'; g.fillRect(cx - 1, y + step / 2 - 1, 2, 2);
        g.beginPath(); g.moveTo(R.x + 1, y + step / 2); g.lineTo(R.x + 3, y + step); g.moveTo(R.x + R.w - 1, y + step / 2); g.lineTo(R.x + R.w - 3, y + step); g.stroke(); } g.restore();
      g.fillStyle = ORANGE; g.fillRect(R.x, R.y, 1.5, R.h); g.fillRect(R.x + R.w - 1.5, R.y, 1.5, R.h); }
    const sh = g.createLinearGradient(0, 0, 0, 36); sh.addColorStop(0, 'rgba(255,240,200,0)'); sh.addColorStop(0.5, 'rgba(255,240,200,0.55)'); sh.addColorStop(1, 'rgba(255,240,200,0)'); this.shine = sh; return c; }
  /** a long ROYAL RUMBLE ribbon strip (board texels), scrolled by the source offset when drawn */
  ribbonStrip() { const lw = cachedImg(RR.word); if (!lw || !lw.width) return null; const c = document.createElement('canvas'); c.width = 512; c.height = 14; const g = c.getContext('2d'); g.fillStyle = '#060606'; g.fillRect(0, 0, 512, 14); g.fillStyle = GREEN; g.fillRect(0, 11, 512, 3);
    for (let x = 0; x < 512; x += 128) { const h = 9, w = Math.min(112, lw.width * h / lw.height); g.drawImage(lw, x + 64 - w / 2, 1, w, h); } return c; }
  /** a logo pre-scaled to fit (mw x mh) board texels, cached — drawing the 1000-px logo scaled every paint cost ~100 ms on software canvases */
  small(img, mw, mh) { const k = (img.src || '') + '|' + Math.round(mw) + 'x' + Math.round(mh); this.sm = this.sm || new Map(); let c = this.sm.get(k); if (c) return c; const s = Math.min(mw / img.width, mh / img.height);
    c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s)); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(img, 0, 0, c.width, c.height); this.sm.set(k, c); return c; }
  /** repaint the shared LED canvas (~10-15 fps): the cached scenery + the live parts (logos, names, flashes, pillar shimmer) */
  paint(r, cheer) { const g = this.g, T = this.t; const lock = cachedImg(RR.lock), word = cachedImg(RR.word); if (!this.scen) this.scen = this.scenery(); if (!this.rib) this.rib = this.ribbonStrip();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(this.scen, 0, 0);
    const put = (img, cx, cy, mw, mh, a = 1) => { if (!img || !img.width) return; const sm = this.small(img, mw, mh); g.globalAlpha = a; g.drawImage(sm, Math.round(cx - sm.width / 2), Math.round(cy - sm.height / 2)); g.globalAlpha = 1; };
    { const R = HD; put(word, R.x + R.w / 2, R.y + R.h / 2, R.w - 126, R.h - 10, 0.92 + 0.08 * Math.sin(T * 3)); }
    { const R = WALL; const E = this.entry, pl = r.plate; const name = pl && pl.names && pl.names.length ? pl.names.join(' & ') : E && E.t < 4 ? E.name : '';
      if (name) { const col = (r.spot && r.spot.c) || (E && E.c) || GOLD; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(R.x, R.y + R.h * 0.36, R.w, R.h * 0.34); g.font = `italic 900 ${Math.round(R.h * 0.2)}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        const t = name.toUpperCase(); const tw = g.measureText(t).width; const sx = Math.min(1, (R.w - 10) / tw); g.save(); g.translate(R.x + R.w / 2, R.y + R.h * 0.53); g.scale(sx, 1); g.fillStyle = '#000'; g.fillText(t, 1.5, 1.5); g.fillStyle = '#fff'; g.fillText(t, 0, 0); g.restore();
        g.fillStyle = col; g.fillRect(R.x, R.y + R.h * 0.36, R.w, 2); g.fillRect(R.x, R.y + R.h * 0.7 - 2, R.w, 2); if (E && !pl) { g.font = `900 ${Math.round(R.h * 0.13)}px "Arial Black", sans-serif`; g.fillStyle = '#f2c14e'; g.fillText('#' + E.n, R.x + R.w / 2, R.y + R.h * 0.24); }
        put(lock, R.x + R.w / 2, R.y + R.h * 0.86, R.w * 0.3, R.h * 0.2); }
      else put(lock, R.x + R.w / 2, R.y + R.h * 0.47, R.w * 0.74, R.h * 0.62, 0.9 + 0.1 * Math.sin(T * 2.4));
      if ((cheer && Math.floor(T * 10) % 2) || this.hit > 0.7) { g.fillStyle = 'rgba(255,240,200,0.35)'; g.fillRect(R.x, R.y, R.w, R.h); } }
    { const R = SIDE; put(lock, R.x + R.w / 2, R.y + R.h / 2, R.w * 0.78, R.h * 0.72); }
    { const R = PIL; const sy = R.y + R.h - ((T * 40) % (R.h + 30)); g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip(); g.translate(0, sy - 18); g.fillStyle = this.shine; g.fillRect(R.x, 0, R.w, 36); g.restore(); }
    g.globalAlpha = 0.22; g.fillStyle = '#000'; for (let y = 2; y < BH; y += 3) g.fillRect(0, y, BW, 1); g.globalAlpha = 1; }
  /** draw the set's live surfaces (after the crowd layer, before the wrestlers) */
  drawSet(r, g, G, dt) { const S = r.rr26; if (!S) return; const Z = r.ZM;
    if (!this.up || this.upKey !== r.bg) this.buildUp(r);
    g.setTransform(1, 0, 0, 1, 0, 0); { const top = r.oy - Math.round(UP * Z), y1 = Math.min(this.up.height, -top + g.canvas.height); if (y1 > 0) g.drawImage(this.up, 0, 0, this.up.width, y1, r.ox, top, this.up.width, y1); } r.world(); // only what is on screen (usually nothing: in play the camera sits below it)
    g.imageSmoothingEnabled = false; const win = (R, x0, y0, w, h) => g.drawImage(this.c, R.x, R.y, R.w, R.h, x0, y0, w, h);
    win(WALL, S.wall.x0, S.wall.y0, S.wall.x1 - S.wall.x0, S.wall.y1 - S.wall.y0); win(HD, S.header.x0, S.header.y0, S.header.x1 - S.header.x0, S.header.y1 - S.header.y0);
    for (const sd of S.sides) win(SIDE, sd.x0, sd.y0, sd.x1 - sd.x0, sd.y1 - sd.y0);
    // ribbon boards on the balcony (world quads along each back edge)
    if (this.rib) for (const rb of r.rr26Ribbons || []) { const o = G.offset(rb.o); const back = o.indexOf(o.reduce((m, v) => (v.x + v.y) < (m.x + m.y) ? v : m));
      for (let i = 0; i < o.length; i++) { const e = G.edges[i]; if (e && e.front) continue; let a = o[i], c2 = o[(i + 1) % o.length]; if (i === back) a = { x: a.x + (c2.x - a.x) * 0.42, y: a.y + (c2.y - a.y) * 0.42 }; else c2 = { x: c2.x + (a.x - c2.x) * 0.42, y: c2.y + (a.y - c2.y) * 0.42 }; // keep clear of the set at the back corner
        const p = r.P(a.x, a.y, rb.z + rb.h), q = r.P(c2.x, c2.y, rb.z + rb.h); const L = Math.hypot(q.x - p.x, q.y - p.y); const tex = Math.min(384, L / rb.h * 14); const off = (this.t * 18) % 128;
        g.save(); g.transform((q.x - p.x) / tex, (q.y - p.y) / tex, 0, rb.h / 14, p.x, p.y); g.drawImage(this.rib, off, 0, tex, 14, 0, 0, tex, 14); g.restore(); } }
    r.world();
    // the four gold lattice pillars: gold frame + LED lattice window + cap
    for (const P of S.pillars) { const x0 = P.x - P.w / 2, h = P.y1 - P.y0; g.fillStyle = GOLD_D; g.fillRect(x0 - 2, P.y0 - 2, P.w + 4, h + 2); g.fillStyle = GOLD; g.fillRect(x0 - 2, P.y0 - 2, 1.2, h + 2); g.fillRect(x0 + P.w + 0.8, P.y0 - 2, 1.2, h + 2);
      const segs = Math.ceil(h / (P.w * 5)); for (let k = 0; k < segs; k++) { const yy = P.y0 + k * h / segs; g.drawImage(this.c, PIL.x, PIL.y, PIL.w, PIL.h, x0, yy, P.w, h / segs); }
      const gl = this.hit > 0 ? 0.35 * this.hit : 0; if (gl) { g.fillStyle = `rgba(255,220,140,${gl.toFixed(2)})`; g.fillRect(x0, P.y0, P.w, h); } g.fillStyle = '#ffd98a'; g.fillRect(x0 - 3, P.y0 - 4, P.w + 6, 2.5); }
    // fireworks + stage jets (additive)
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const f of this.fw) { if (f.d > 0) continue; const a = Math.max(0, 1 - f.t / (f.jet ? 1.1 : 2.0));
      if (f.jet) { const hgt = (f.low ? 60 : 110) * Math.min(1, f.t * 5) * (1 - Math.max(0, f.t - 0.6) * 1.6); const gr = g.createLinearGradient(0, f.y - hgt, 0, f.y); gr.addColorStop(0, rgba(f.c, 0)); gr.addColorStop(0.5, rgba(f.c, 0.6 * a)); gr.addColorStop(1, rgba('#ffffff', 0.85 * a)); g.fillStyle = gr; g.beginPath(); g.moveTo(f.x - 2, f.y); g.lineTo(f.x - 9, f.y - hgt * 0.6); g.lineTo(f.x, f.y - hgt); g.lineTo(f.x + 9, f.y - hgt * 0.6); g.lineTo(f.x + 2, f.y); g.closePath(); g.fill(); continue; }
      if (f.t < 0.35) { g.fillStyle = rgba('#fff0c0', 0.8); g.fillRect(f.x - 0.6, f.y + (0.35 - f.t) * 160, 1.2, 8); continue; } // the shell going up
      g.fillStyle = rgba(f.c, a); for (const q of f.p) { g.fillRect(q.x - 2, q.y - 2, 4, 4); g.fillRect(q.x - q.vx * 0.05 - 1.2, q.y - q.vy * 0.05 - 1.2, 2.4, 2.4); g.fillRect(q.x - q.vx * 0.1 - 0.8, q.y - q.vy * 0.1 - 0.8, 1.6, 1.6); g.fillRect(q.x - q.vx * 0.16 - 0.5, q.y - q.vy * 0.16 - 0.5, 1, 1); } g.fillStyle = rgba('#ffffff', a * 0.8); for (let i = 0; i < f.p.length; i += 4) { const q = f.p[i]; g.fillRect(q.x - 0.6, q.y - 0.6, 1.2, 1.2); }
      if (f.t < 0.8) { const gl = g.createRadialGradient(f.x, f.y, 1, f.x, f.y, 70); gl.addColorStop(0, rgba(f.c, 0.5 * (1 - f.t * 1.25))); gl.addColorStop(1, rgba(f.c, 0)); g.fillStyle = gl; g.fillRect(f.x - 70, f.y - 70, 140, 140); } }
    g.restore(); r.world(); }
  /** night outdoor light: dark house + warm ring key light, sweeping stadium beams, green lasers from the set on big moments */
  light(r, g, A, m, cheer, W, H) { g.setTransform(1, 0, 0, 1, 0, 0); const t = (m && m.time) || 0;
    
    // (the warm key light on the ring is baked into the ring layer by Renderer.bakeLight — a full-screen gradient here cost ~40 ms/frame in software canvas)
    g.save(); g.globalCompositeOperation = 'lighter'; const Z = r.ZM;
    if (!this.beamSpr) { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const q = c.getContext('2d'); const gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,250,230,0.5)'); gr.addColorStop(1, 'rgba(255,250,230,0)'); q.fillStyle = gr; q.beginPath(); q.moveTo(15, 0); q.lineTo(17, 0); q.lineTo(32, 128); q.lineTo(0, 128); q.closePath(); q.fill(); this.beamSpr = c; }
    const masts = this.laser > 0 || cheer ? r.rr26Masts || [] : []; g.globalAlpha = 0.22; /* stadium beams sweep on big moments only (a rotated beam sprite per mast) */ g.imageSmoothingEnabled = true; masts.forEach((p, i) => { const sx = p.x * Z + r.ox, sy = p.y * Z + r.oy; const tgt = r.PX(Math.sin(t * 0.3 + i * 1.7) * 5, Math.cos(t * 0.25 + i) * 5, 0); const L = Math.hypot(tgt.x - sx, tgt.y - sy) || 1;
      g.save(); g.translate(sx, sy); g.rotate(Math.atan2(tgt.y - sy, tgt.x - sx) - Math.PI / 2); g.drawImage(this.beamSpr, -W * 0.05, 0, W * 0.1, L); g.restore(); }); g.globalAlpha = 1; g.imageSmoothingEnabled = false;
    const S = r.rr26; if (S && (this.laser > 0 || cheer)) { const a = Math.min(1, this.laser > 0 ? this.laser : 0.5) * 0.5; g.strokeStyle = `rgba(60,255,120,${a.toFixed(3)})`; g.lineWidth = Math.max(1, Z * 0.6); for (let k = 0; k < 8; k++) { const sx = S.cx * Z + r.ox, sy = (S.wall.y1 + 10) * Z + r.oy; const ang = Math.PI * (0.15 + k / 7 * 0.7) + Math.sin(t * 2 + k) * 0.08; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(ang) * W * 1.2 * (k % 2 ? 1 : -1), sy + Math.sin(ang) * H * 1.1); g.stroke(); } }
    g.restore(); }
}
/** entrance camera (pre-match entrances): opens wide on the set, tilts down to the wrestler on the stage and follows him down the ramp */
export function rumble26Cam(r) { const S = r.rr26; if (!S || !r.plate || !r.spot) return null; const s = r.spot; const p = r.P(s.x, s.y, s.z || 0);
  const onStage = (s.z || 0) >= 9 && Math.hypot(s.x - r.stageGeo.x, s.y - r.stageGeo.y) < 3.4; const wide = onStage && (r.plate.t || 0) < 1.3; const y = wide ? S.base - 172 : p.y - 30;
  const key = r.plate.names.join('&'), snap = r._rr26Key !== key; r._rr26Key = key; return { x: (wide ? S.cx : p.x) - 480, y: y - 300, snap }; }
export const RUMBLE26_VENUE = { backdrop: stadiumBackdrop, stage: stadiumStage };
// <<< WWE PACK
