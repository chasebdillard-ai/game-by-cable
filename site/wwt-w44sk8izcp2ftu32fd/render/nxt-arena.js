// >>> WWE PACK (this whole file belongs to the separate WWE Pack DLC; tests/dlc3.mjs skips what is between the markers)
// WWE Pack (DLC) venue 'nxt' — the 2026 WWE NXT Arena as seen on NXT on The CW every Tuesday (WWE Performance Center, Orlando).
// Matched by eye to the owner's reference photos (Hark workspace sources/wwe-nxt-2026-arena/IMG_2133-2139; never committed) and the
// 2024-26 set coverage (see src/data/packs/wwe/SOURCES.md). Everything is drawn in code; the only images are the official NXT logo files
// (data/packs/wwe/nxt/*.png, from Wikimedia Commons — see SOURCES.md).
//
// v2 polish pass (owner 2027-01-02: "add more detail and the LED screens around the arena, and the LED stage needs more realism"):
//   static (baked once per match into the background layer, zero per-frame cost):
//     backdrop()  warehouse ceiling + the silver overhead truss grid with moving heads, black steel bleachers (tread + riser + nosing per
//                 row), the LED fascia (ribbon) frames along the upper back walls, the frames + rigging of the screens that hang over the
//                 bleachers (big angled NXT screens facing the ring, smaller upper-wall screens) — hung nearly square to the camera (v1's
//                 screens followed the steep bleacher diagonal)
//     stage()     the entrance set: two tall LED walls with depth (side returns + bevels), black tunnel between them, the NXT header
//                 screen, the arch truss the bulbs hang on, truss towers carrying moving heads, floor lighting racks either side, the
//                 glossy black LED stage deck
//     ramp()      black gloss walkway with white LED edges down to the ring
//     floor()     the light-grey ringside mats
//   per frame (NxtFx; one shared 256x248 LED board repainted at ~15 fps + each entrant's wall art baked once):
//     drawSet()   LED walls (his name art over a neon grid + his posterised photo-style art; idle: chrome NXT over the black-and-white
//                 stripes) under a real LED pixel grid (pixel pitch + module seams, cached per zoom), header screen, the two-row arch of
//                 bulbs, the glossy deck with the walls reflected in it, the ray fan in the deck, the rack LED bars, ramp edge chase, the
//                 screens around the room (idle NXT / the entrant's name + colour / match graphic "A vs B" / title graphic for title
//                 matches) and the ribbon boards scrolling NXT + names. Ring, posts and barricade stay plain (no LED), as in the photos.
//     light()     dark house, coloured side washes, moving-head beams from the overhead truss and from the set towers (with a cheap haze
//                 glow along each beam), strobes + CO2 jets on the entrance hit
//     cam()       entrance camera: opens on the whole set (arch top in frame), then tilts down so he stands above the name plate, and
//                 follows him down the ramp
//   ringside production (props): camera operators, the timekeeper's table with the bell, a floor producer — drawCrew()
// v3 (owner 2027-01-02: walls dull/washed-out vs IMG_2137/2138): saturated per-wrestler wall art (vivid() colours, colour grid, themed motif
//   from his colour family, stylised extruded name logo, duotone at 2 px/texel), LED walls + hung screens cut out of the dark-house pass
//   and given a cached shrink/grow bloom (off on phones), no grey haze (render.bakeLight skips it for 'nxt'), arch = square blinders with
//   four big warm bulbs + warm glow above the darkening, stronger saturated beams with white cores, brighter deck reflections/ray fan.
import { cachedImg, seeded, shade } from '../engine/util.js';
import { drawCrisp } from './crisp.js';
import { getPose, normLook } from './sprite.js';
import { beltThumb } from './belt.js';

export const NXT_LOGO = 'data/packs/wwe/nxt/nxt-logo.png', NXT_WHITE = 'data/packs/wwe/nxt/nxt-logo-white.png', NXT_LOCKUP = 'data/packs/wwe/nxt/nxt-lockup.png';
const BW = 256, BH = 248, FPS = 15;
// board regions (texels)
const WL = { x: 0, y: 0, w: 64, h: 96 }, WR = { x: 64, y: 0, w: 64, h: 96 }, LG = { x: 128, y: 0, w: 128, h: 24 }, HG = { x: 128, y: 24, w: 128, h: 72 },
  RB = { x: 0, y: 96, w: 256, h: 16 }, FL = { x: 0, y: 112, w: 256, h: 64 }, TS = { x: 0, y: 176, w: 128, h: 72 };
const ART_W = 96, ART_H = 144; // each wall's entrance art (texels)
const hexRgb = hex => { const c = shade(hex || '#888888', 0).slice(1); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; };
const rgba = (hex, a) => { const c = shade(hex || '#888888', 0).slice(1); return `rgba(${parseInt(c.slice(0, 2), 16)},${parseInt(c.slice(2, 4), 16)},${parseInt(c.slice(4, 6), 16)},${a})`; };
const hsl = hex => { const c = shade(hex || '#888888', 0).slice(1); let r = parseInt(c.slice(0, 2), 16) / 255, g = parseInt(c.slice(2, 4), 16) / 255, b = parseInt(c.slice(4, 6), 16) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
/** the wrestler's second colour for his graphics: his entrance colour turned 225° round the wheel, kept bright (pink → cyan, gold → violet) */
export function partner(hex) { const [h0, s0] = hsl(hex); const h = (h0 + 225) % 360, S = Math.max(0.65, s0), L = 0.66; const k = n => (n + h / 30) % 12, a = S * Math.min(L, 1 - L);
  const f = n => Math.round(255 * (L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0'); return '#' + f(0) + f(8) + f(4); }
const BULB4 = [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]];
const AS = 2; // wall art stored at 2 px per texel (sharp name logos on TV)
/** the colour at full saturation and lightness L (0..1), same hue: LED walls are lit, never muddy */
const vivid = (hex, L) => { const [h, s0] = hsl(hex); const S = s0 < 0.12 ? 0 : Math.max(0.85, s0); const k = n => (n + h / 30) % 12, a = S * Math.min(L, 1 - L); const f = n => Math.round(255 * (L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0'); return '#' + f(0) + f(8) + f(4); };
/** each wrestler's wall motif, from his colour family (greys fall back to a fixed pick from his name) */
export function motifOf(hex, key = '') { const [h, s] = hsl(hex); if (s < 0.15) { let n = 0; for (const ch of String(key)) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return ['shards', 'rays', 'chevrons'][n % 3]; }
  return h < 18 || h >= 345 ? 'flames' : h < 40 ? 'flames' : h < 68 ? 'rays' : h < 165 ? 'lightning' : h < 250 ? 'shards' : h < 290 ? 'chevrons' : 'triangle'; }
function drawMotif(g, motif, ox, W, H, c1, c2, front) { g.save(); const cx = ox + W / 2; g.lineJoin = 'round';
  if (motif === 'triangle') { g.fillStyle = rgba(c2, front ? 0.9 : 0.35); g.beginPath(); g.moveTo(cx - 34, H * 0.44); g.lineTo(cx + 34, H * 0.44); g.lineTo(cx, H * 0.82); g.closePath(); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 1.4; g.stroke(); g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.moveTo(cx, H * 0.44); g.lineTo(cx + 34, H * 0.44); g.lineTo(cx, H * 0.82); g.closePath(); g.fill(); }
  else if (motif === 'lightning') { for (const [x0, s, a] of [[cx - 30, 1, 0.9], [cx + 22, -0.8, 0.7], [cx - 6, 0.6, 0.55]]) { let x = x0, y = 0; g.beginPath(); g.moveTo(x, y); while (y < H * 0.9) { x += (Math.sin(y * 1.7 + x0) * 9) * s; y += 9; g.lineTo(x, y); }
      g.strokeStyle = rgba(c1, a * 0.45); g.lineWidth = 5; g.stroke(); g.strokeStyle = rgba('#ffffff', a); g.lineWidth = 1.2; g.stroke(); } }
  else if (motif === 'flames') { for (let k = 0; k < 9; k++) { const x = ox + k * W / 8, h = H * (0.3 + ((k * 37) % 10) / 30); g.fillStyle = rgba(k % 2 ? c1 : c2, front ? 0.75 : 0.5); g.beginPath(); g.moveTo(x - 9, H); g.quadraticCurveTo(x - 7, H - h * 0.5, x + 2, H - h); g.quadraticCurveTo(x + 1, H - h * 0.45, x + 9, H); g.closePath(); g.fill(); } g.fillStyle = rgba('#fff3c0', 0.5); g.fillRect(ox, H - 6, W, 6); }
  else if (motif === 'rays') { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 14; k++) { const a0 = k / 14 * Math.PI * 2; g.fillStyle = rgba(k % 2 ? c1 : '#ffffff', front ? 0.22 : 0.16); g.beginPath(); g.moveTo(cx, H * 0.45); g.lineTo(cx + Math.cos(a0) * 140, H * 0.45 + Math.sin(a0) * 140); g.lineTo(cx + Math.cos(a0 + 0.2) * 140, H * 0.45 + Math.sin(a0 + 0.2) * 140); g.closePath(); g.fill(); } }
  else if (motif === 'shards') { for (let k = 0; k < 7; k++) { const x = ox + ((k * 29) % W), y = H * 0.3 + ((k * 47) % 60), s = 8 + (k % 3) * 6; g.fillStyle = rgba(k % 2 ? c2 : c1, front ? 0.6 : 0.45); g.beginPath(); g.moveTo(x, y - s * 1.4); g.lineTo(x + s * 0.6, y); g.lineTo(x, y + s * 1.4); g.lineTo(x - s * 0.6, y); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 0.6; g.stroke(); } }
  else { for (let k = 0; k < 6; k++) { const y = H * 0.38 + k * 12; g.strokeStyle = rgba(k % 2 ? c2 : c1, front ? 0.85 : 0.5); g.lineWidth = 4; g.beginPath(); g.moveTo(ox + 6, y); g.lineTo(cx, y + 14); g.lineTo(ox + W - 6, y); g.stroke(); } }
  g.restore(); }
const MATCH_WASH = ['#6a3cff', '#2f7bff']; // the NXT house look in a match: cool violet from one side, blue from the other
const teamColor = ws => { const w = ws && ws[0]; return (w && w.d && w.d.entrance && w.d.entrance.light) || '#b07cff'; };
const teamName = ws => (ws || []).map(w => (ws.length > 1 ? String(w.name).split(' ').pop() : w.name)).join(' & ');

// ============================================================================================ geometry
/** screen (design-unit) layout of the set, from the stage position; shared by the static and per-frame passes.
 *  v2: a little lower overall (arch top ~132 above the deck) so the opening wide shot holds the whole arch on every screen. */
function setGeo(r) { const s = r.stageGeo || { x: -13.5, y: -13.5 }; const P = r.P.bind(r); const c = P(s.x - 3, s.y - 3, 10); // back edge of the deck, centre
  const cx = c.x, base = c.y; // facade base line (deck top at the back)
  return { cx, base, tunnel: { x0: cx - 16, x1: cx + 16, y0: base - 44, y1: base },
    wallL: { x0: cx - 64, x1: cx - 19, y0: base - 92, y1: base - 2 }, wallR: { x0: cx + 19, x1: cx + 64, y0: base - 92, y1: base - 2 },
    logo: { x0: cx - 56, x1: cx + 56, y0: base - 118, y1: base - 98 }, arch: { cx, cy: base - 2, rx: 94, ry: 128 }, towers: [cx - 98, cx + 98], racks: [cx - 114, cx + 114], top: base - 138 }; } // v3: arch clears the header screen
/** the screens around the room, in design units, hung nearly square to the camera over the two far bleacher sides (big angled NXT screens
 *  over the middle of each side, smaller upper-wall screens further out) + the LED fascia along each upper back wall (world quads). */
function roomScreens(r, G, A) { if (r._nxtRoom && r._nxtRoom.G === G && r._nxtRoom.A === A) return r._nxtRoom; const P = r.P.bind(r); const rows = Math.max(0, Math.min(16, A.crowdRows ?? 8));
  const d0 = (G.apronW || 0.95) + (G.floorW || 4.6) + 1.0; const top = G.offset(d0 + Math.max(2, rows) * 0.85 - 0.42), zt = (Math.max(2, rows) - 1) * 3.5; const s = r.stageGeo || { x: -13.5, y: -13.5 };
  const out = { G, A, screens: [], ribbons: [] };
  G.edges.forEach((e, i) => { if (e.front) return; let a = top[i], b = top[(i + 1) % top.length]; if (Math.hypot(a.x - s.x, a.y - s.y) < Math.hypot(b.x - s.x, b.y - s.y)) { const t = a; a = b; b = t; } // a = the outer end, b = the set end
    const at = (t, z) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, z); const side = P(a.x, a.y, 0).x < P(b.x, b.y, 0).x ? -1 : 1; // -1 = the left side of the room
    const big = at(0.5, zt + 44), small = at(0.16, zt + 34);
    out.screens.push({ kind: 'big', cx: big.x, y1: big.y, w: 92, h: 40, side, tilt: 0.12 * -side }); out.screens.push({ kind: 'small', cx: small.x, y1: small.y, w: 52, h: 28, side, tilt: 0.1 * -side });
    out.ribbons.push({ a: { x: a.x, y: a.y }, b: { x: a.x + (b.x - a.x) * 0.78, y: a.y + (b.y - a.y) * 0.78 }, zt: zt + 17, zb: zt + 12 }); });
  for (const S of out.screens) { S.x0 = S.cx - S.w / 2; S.y0 = S.y1 - S.h; }
  return (r._nxtRoom = out); }

// ============================================================================================ static layer
export function nxtBackdrop(r, b, A, G, LW, LH) { const rng = seeded(2026); const P = r.P.bind(r);
  // warehouse: black, a faint grey cast near the roof; roof girders and ducts (the PC is a converted warehouse)
  const sky = b.createLinearGradient(0, 0, 0, LH * 0.5); sky.addColorStop(0, '#0d0e12'); sky.addColorStop(1, '#040406'); b.fillStyle = sky; b.fillRect(0, 0, LW, LH * 0.5);
  b.fillStyle = '#15171c'; for (let x = -40; x < LW + 40; x += 64) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x + 6, 0); b.lineTo(LW / 2 + (x - LW / 2) * 0.55 + 3, 46); b.lineTo(LW / 2 + (x - LW / 2) * 0.55, 46); b.closePath(); b.fill(); }
  b.fillStyle = '#1b1d22'; b.fillRect(0, 8, LW, 2); b.fillRect(0, 30, LW, 1.5); b.fillStyle = '#121317'; b.fillRect(120, 18, LW - 240, 5); b.fillStyle = '#1f2127'; b.fillRect(120, 18, LW - 240, 1); // duct
  // overhead silver truss grid (box truss: two chords + zig-zag lacing) with moving heads and par cans hung under it
  for (const [y, x0, x1] of [[6, 60, LW - 60], [26, 110, LW - 110], [48, 170, LW - 170]]) { truss(b, x0, y, x1, y); for (let x = x0 + 10; x < x1 - 6; x += 17 + Math.round(rng() * 6)) head(b, x, y + 3.2, rng() > 0.55); }
  for (const x of [160, 330, 480, 630, 800]) truss(b, LW / 2 + (x - LW / 2) * 1.2, 4, LW / 2 + (x - LW / 2) * 0.8, 52, 2.4); // cross trusses running toward the set
  // black steel bleachers under the far crowd: a tread + riser for every row (the fans are drawn over them in the crowd layer)
  bleachers(r, b, A, G);
  // screens around the room: black cabinets with a thin silver bezel, rigging up into the truss (the pictures are drawn live)
  const RS = roomScreens(r, G, A);
  for (const S of RS.screens) { b.save(); b.translate(S.cx, S.y1 - S.h / 2); b.transform(1, S.tilt, 0, 1, 0, 0); const w = S.w, h = S.h;
    b.fillStyle = '#030304'; b.fillRect(-w / 2 - 2.2, -h / 2 - 2.2, w + 4.4, h + 4.4); b.fillStyle = '#2d3038'; b.fillRect(-w / 2 - 2.2, -h / 2 - 2.2, w + 4.4, 0.7); b.fillStyle = '#15161a'; b.fillRect(-w / 2 - 2.2, h / 2 + 1.5, w + 4.4, 0.7);
    if (S.kind === 'big') { b.fillStyle = '#0a0b0e'; b.fillRect(-w / 2 - 2.2, -h / 2 - 7, w + 4.4, 4); for (let k = 0; k < 9; k++) head(b, -w / 2 + 4 + k * (w - 8) / 8, -h / 2 - 7.5, k % 2 === 0); } // light bar on the big screens
    b.strokeStyle = '#4a4e58'; b.lineWidth = 0.5; b.beginPath(); for (const x of [-w / 2 + 3, w / 2 - 3]) { b.moveTo(x, -h / 2 - 2.2); b.lineTo(x, -h / 2 - 120); } b.stroke(); b.restore(); }
  // ribbon (fascia) frames along the upper back walls
  for (const R of RS.ribbons) { const p1 = P(R.a.x, R.a.y, R.zt + 1), p2 = P(R.b.x, R.b.y, R.zt + 1), p3 = P(R.b.x, R.b.y, R.zb - 1), p4 = P(R.a.x, R.a.y, R.zb - 1);
    b.fillStyle = '#040405'; b.beginPath(); b.moveTo(p1.x, p1.y); b.lineTo(p2.x, p2.y); b.lineTo(p3.x, p3.y); b.lineTo(p4.x, p4.y); b.closePath(); b.fill(); b.strokeStyle = '#25282f'; b.lineWidth = 0.5; b.stroke(); }
}
function truss(b, x0, y0, x1, y1, w = 3) { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 4)); const nx = -(y1 - y0) / L * w, ny = (x1 - x0) / L * w;
  b.strokeStyle = '#8d939c'; b.lineWidth = 0.7; b.beginPath(); b.moveTo(x0, y0); b.lineTo(x1, y1); b.moveTo(x0 + nx, y0 + ny); b.lineTo(x1 + nx, y1 + ny); b.stroke();
  b.strokeStyle = 'rgba(160,166,176,0.55)'; b.lineWidth = 0.4; b.beginPath(); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n; b.moveTo(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0); b.lineTo(x0 + (x1 - x0) * t1 + nx, y0 + (y1 - y0) * t1 + ny); } b.stroke(); }
function head(b, x, y, lit) { b.fillStyle = '#0c0d10'; b.fillRect(x - 2.2, y, 4.4, 3.6); b.fillStyle = '#262930'; b.fillRect(x - 2.2, y, 4.4, 0.8); b.fillStyle = lit ? '#f4f0ff' : '#3a3e48'; b.fillRect(x - 1, y + 2.6, 2, 1); }
/** a moving head standing on a deck / rack: yoke + round-ish head tilted up, lens */
function mover(b, x, y, s = 1) { b.fillStyle = '#0b0c0f'; b.fillRect(x - 3 * s, y - 1.4 * s, 6 * s, 1.4 * s); b.fillStyle = '#17191e'; b.fillRect(x - 2.6 * s, y - 5.4 * s, 0.9 * s, 4 * s); b.fillRect(x + 1.7 * s, y - 5.4 * s, 0.9 * s, 4 * s);
  b.fillStyle = '#121318'; b.beginPath(); b.ellipse(x, y - 5 * s, 2 * s, 2.4 * s, 0, 0, 7); b.fill(); b.fillStyle = '#2c2f37'; b.fillRect(x - 1.2 * s, y - 7 * s, 2.4 * s, 0.6 * s); }
function bleachers(r, b, A, G) { const rows = Math.max(0, Math.min(16, A.crowdRows ?? 10)); if (rows < 2) return; const P = r.P.bind(r); const d0 = (G.apronW || 0.95) + (G.floorW || 4.6) + 1.0;
  const quad = (pts, col) => { b.fillStyle = col; b.beginPath(); pts.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.fill(); };
  const off = k => G.offset(d0 + k * 0.85 - 0.42);
  // back wall behind the top row (the upper railing + black drape), then the rows from the top down (nearer rows paint over farther ones)
  const top = off(rows), zt = (rows - 1) * 3.5; G.edges.forEach((e, i) => { if (e.front) return; const a = top[i], c = top[(i + 1) % top.length]; quad([P(a.x, a.y, zt + 18), P(c.x, c.y, zt + 18), P(c.x, c.y, zt), P(a.x, a.y, zt)], '#07070a');
    const r1 = P(a.x, a.y, zt + 9), r2 = P(c.x, c.y, zt + 9); b.strokeStyle = '#3a3d45'; b.lineWidth = 0.6; b.beginPath(); b.moveTo(r1.x, r1.y); b.lineTo(r2.x, r2.y); b.stroke(); });
  for (let k = rows - 1; k >= 0; k--) { const lo = off(k), hi = off(k + 1), z = k * 3.5;
    G.edges.forEach((e, i) => { if (e.front) return; const a0 = lo[i], a1 = lo[(i + 1) % lo.length], b0 = hi[i], b1 = hi[(i + 1) % hi.length];
      quad([P(a0.x, a0.y, z), P(a1.x, a1.y, z), P(b1.x, b1.y, z), P(b0.x, b0.y, z)], k % 2 ? '#121317' : '#0f1014'); // tread
      if (k > 0) { quad([P(a0.x, a0.y, z), P(a1.x, a1.y, z), P(a1.x, a1.y, z - 3.5), P(a0.x, a0.y, z - 3.5)], '#070709'); // riser face
        const n0 = P(a0.x, a0.y, z), n1 = P(a1.x, a1.y, z); b.strokeStyle = '#34373f'; b.lineWidth = 0.5; b.beginPath(); b.moveTo(n0.x, n0.y); b.lineTo(n1.x, n1.y); b.stroke(); } // aluminium nosing
      // aisle stairs: a lighter step every ~7 m so the rows read as bleachers, not a carpet
      const L = Math.hypot(a1.x - a0.x, a1.y - a0.y); for (let u = 7; u < L - 2; u += 7) { const t = u / L, q0 = P(a0.x + (a1.x - a0.x) * t, a0.y + (a1.y - a0.y) * t, z), q1 = P(b0.x + (b1.x - b0.x) * t, b0.y + (b1.y - b0.y) * t, z); b.strokeStyle = '#2a2c33'; b.lineWidth = 1.4; b.beginPath(); b.moveTo(q0.x, q0.y); b.lineTo(q1.x, q1.y); b.stroke(); } }); }
}
export function nxtFloor(r, b, A, G, floorP) { // light-grey ringside mats: large panels with faint seams (IMG_2133-2136) + gaffer-taped cable runs
  const P = r.P.bind(r); b.save(); b.beginPath(); floorP.forEach((p, i) => { const q = P(p.x, p.y, 0); i ? b.lineTo(q.x, q.y) : b.moveTo(q.x, q.y); }); b.closePath(); b.clip();
  b.strokeStyle = 'rgba(0,0,0,0.10)'; b.lineWidth = 0.5; for (let k = -14; k <= 14; k += 2.4) { for (const [x0, y0, x1, y1] of [[k, -14, k, 14], [-14, k, 14, k]]) { const p = P(x0, y0), q = P(x1, y1); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.stroke(); } }
  b.strokeStyle = 'rgba(12,12,16,0.55)'; b.lineWidth = 0.7; for (const [x0, y0, x1, y1] of [[9.6, -3, 12.4, -6], [-3, 9.6, -6, 12.4], [8.4, 5.2, 12.6, 5.6]]) { const p = P(x0, y0), q = P(x1, y1); b.beginPath(); b.moveTo(p.x, p.y); b.quadraticCurveTo((p.x + q.x) / 2 + 3, (p.y + q.y) / 2 - 2, q.x, q.y); b.stroke(); } // camera cables
  b.restore(); }

/** the entrance set (replaces the generic stage when the venue is 'nxt'); records the live-screen rectangles for NxtFx */
export function nxtStage(r, b, A, R) { const s = r.stageGeo, P = r.P.bind(r); const S = setGeo(r); r.nxtSet = S;
  // skip fans behind the set (arena-tex seats() reads stageRect)
  r.stageRect = { x0: S.cx - 124, x1: S.cx + 124, y0: S.top - 4, y1: S.base + 18 };
  // deck (glossy black LED floor; its moving light and the reflections are drawn live) + front lip
  const deck = [{ x: s.x - 3, y: s.y - 3 }, { x: s.x + 3.2, y: s.y - 3 }, { x: s.x + 3.2, y: s.y + 3.2 }, { x: s.x - 3, y: s.y + 3.2 }];
  for (const [i, j, k] of [[1, 2, -0.55], [2, 3, -0.4]]) { const a = P(deck[i].x, deck[i].y, 10), c = P(deck[j].x, deck[j].y, 10), d = P(deck[j].x, deck[j].y, 0), e = P(deck[i].x, deck[i].y, 0); b.fillStyle = shade('#16171c', k); b.beginPath(); b.moveTo(a.x, a.y); b.lineTo(c.x, c.y); b.lineTo(d.x, d.y); b.lineTo(e.x, e.y); b.closePath(); b.fill();
    b.fillStyle = '#e9ecff'; b.beginPath(); b.moveTo(a.x, a.y); b.lineTo(c.x, c.y); b.lineTo(c.x, c.y + 0.6); b.lineTo(a.x, a.y + 0.6); b.closePath(); b.fill(); } // white LED nosing on the deck front
  b.fillStyle = '#060608'; r.poly(b, deck, 10); b.strokeStyle = 'rgba(255,255,255,0.06)'; b.lineWidth = 0.4; for (let k = 1; k < 8; k++) { const t = k / 8; const p = P(s.x - 3 + 6.2 * t, s.y - 3, 10), q = P(s.x - 3 + 6.2 * t, s.y + 3.2, 10), p2 = P(s.x - 3, s.y - 3 + 6.2 * t, 10), q2 = P(s.x + 3.2, s.y - 3 + 6.2 * t, 10); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.moveTo(p2.x, p2.y); b.lineTo(q2.x, q2.y); b.stroke(); }
  // everything above the deck goes on its own layer (the set reaches above the top of the static background layer, which cut the arch off
  // in v1); NxtFx.drawSet blits it once a frame, right after the crowd
  { const Z = r.ZM, x0 = S.cx - 132, y0 = S.top - 14, w = 264, h = S.base + 12 - y0; const c = document.createElement('canvas'); c.width = Math.ceil(w * Z); c.height = Math.ceil(h * Z); const lg = c.getContext('2d'); lg.imageSmoothingEnabled = false; lg.setTransform(Z, 0, 0, Z, -x0 * Z, -y0 * Z); r.nxtSetL = { c, x0, y0 }; b = lg; }
  // side lighting racks (the stacks of moving heads + LED bars either side of the set, IMG_2137): black frames, movers on each shelf
  for (const x of S.racks) { const y0 = S.base - 58, y1 = S.base + 6; b.fillStyle = '#0a0a0d'; b.fillRect(x - 8, y0, 16, y1 - y0); b.strokeStyle = '#555a64'; b.lineWidth = 0.5; b.strokeRect(x - 8, y0, 16, y1 - y0);
    for (let k = 0; k < 4; k++) { const y = y0 + 14 + k * 16; b.fillStyle = '#23262d'; b.fillRect(x - 8, y, 16, 1); mover(b, x - 3.5, y, 0.75); mover(b, x + 3.8, y, 0.75); } }
  // facade: black masking everywhere the screens are not
  b.fillStyle = '#050507'; b.fillRect(S.cx - 70, S.logo.y0 - 12, 140, S.base - S.logo.y0 + 12);
  // LED wall cabinets with depth: side returns (the walls are ~1 m thick boxes) + a bevelled black frame
  for (const W of [S.wallL, S.wallR]) { const out = W === S.wallL ? -1 : 1, ex = out < 0 ? W.x0 : W.x1, d = 6 * out;
    b.fillStyle = '#0d0e12'; b.beginPath(); b.moveTo(ex, W.y0 - 1.5); b.lineTo(ex + d, W.y0 + 2); b.lineTo(ex + d, W.y1 + 3); b.lineTo(ex, W.y1); b.closePath(); b.fill(); // outer return
    b.fillStyle = '#1a1c22'; b.fillRect(ex + d - (out < 0 ? 0 : 0.6), W.y0 + 2, 0.6, W.y1 - W.y0 + 1); // the return's front edge catches light
    const ix = out < 0 ? W.x1 : W.x0; b.fillStyle = '#08080b'; b.fillRect(out < 0 ? ix : ix - 3, W.y0, 3, W.y1 - W.y0); } // inner return into the tunnel
  // tunnel: dark opening with a dim cool light at the back (wrestlers step out of it) + haze glow
  const T = S.tunnel; const tg = b.createLinearGradient(0, T.y0, 0, T.y1); tg.addColorStop(0, '#0b0c12'); tg.addColorStop(0.7, '#171a26'); tg.addColorStop(1, '#2a2f42'); b.fillStyle = tg; b.fillRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0);
  b.fillStyle = '#020203'; b.fillRect(T.x0, T.y0, 2, T.y1 - T.y0); b.fillRect(T.x1 - 2, T.y0, 2, T.y1 - T.y0); b.fillRect(T.x0, T.y0, T.x1 - T.x0, 2);
  // screen bezels (the pictures are live)
  for (const W of [S.wallL, S.wallR, S.logo]) { b.fillStyle = '#000'; b.fillRect(W.x0 - 1.5, W.y0 - 1.5, W.x1 - W.x0 + 3, W.y1 - W.y0 + 3); b.fillStyle = '#24262d'; b.fillRect(W.x0 - 1.5, W.y0 - 1.5, W.x1 - W.x0 + 3, 0.5); }
  // truss towers (box truss, four chords) carrying movers at three heights + the curved arch truss the bulbs hang on (double chord + lacing)
  for (const x of S.towers) { const y0 = S.top + 14; b.fillStyle = '#121318'; b.fillRect(x - 3.5, y0, 7, S.base - y0); b.strokeStyle = '#7c828c'; b.lineWidth = 0.45; b.beginPath(); for (let y = y0; y < S.base; y += 4) { b.moveTo(x - 3.5, y); b.lineTo(x + 3.5, y + 4); b.moveTo(x + 3.5, y); b.lineTo(x - 3.5, y + 4); } b.stroke();
    b.fillStyle = '#9aa0aa'; b.fillRect(x - 3.5, y0, 0.7, S.base - y0); b.fillRect(x + 2.8, y0, 0.7, S.base - y0); b.fillStyle = '#4d525c'; b.fillRect(x - 1.2, y0, 0.5, S.base - y0); b.fillRect(x + 0.7, y0, 0.5, S.base - y0);
    for (const f of [0.18, 0.5, 0.82]) { const y = y0 + (S.base - y0) * f; const o = x < S.cx ? 6 : -6; b.fillStyle = '#2a2d34'; b.fillRect(Math.min(x, x + o) , y - 0.5, Math.abs(o), 1); mover(b, x + o, y + 6, 0.8); } // clamp arm + mover
    b.fillStyle = '#1b1d23'; b.fillRect(x - 6, S.base - 2, 12, 2); } // base plate
  const Ar = S.arch; b.strokeStyle = '#1e2026'; b.lineWidth = 8; b.beginPath(); b.ellipse(Ar.cx, Ar.cy, Ar.rx, Ar.ry, 0, Math.PI, 2 * Math.PI); b.stroke();
  b.strokeStyle = '#6a707a'; b.lineWidth = 0.55; b.beginPath(); b.ellipse(Ar.cx, Ar.cy, Ar.rx + 4, Ar.ry + 4, 0, Math.PI, 2 * Math.PI); b.stroke(); b.beginPath(); b.ellipse(Ar.cx, Ar.cy, Ar.rx - 4, Ar.ry - 4, 0, Math.PI, 2 * Math.PI); b.stroke();
  b.strokeStyle = 'rgba(120,126,136,0.5)'; b.lineWidth = 0.35; b.beginPath(); for (let k = 0; k < 48; k++) { const a0 = Math.PI + k / 48 * Math.PI, a1 = Math.PI + (k + 1) / 48 * Math.PI; b.moveTo(Ar.cx + Math.cos(a0) * (Ar.rx - 4), Ar.cy + Math.sin(a0) * (Ar.ry - 4)); b.lineTo(Ar.cx + Math.cos(a1) * (Ar.rx + 4), Ar.cy + Math.sin(a1) * (Ar.ry + 4)); } b.stroke();
  // lamp bar along the top of the facade
  b.fillStyle = '#1a1c22'; b.fillRect(S.cx - 66, S.logo.y0 - 9, 132, 2.4); for (let k = 0; k < 11; k++) { const x = S.cx - 62 + k * 12.4; b.fillStyle = '#0e0f12'; b.fillRect(x - 2, S.logo.y0 - 6, 4, 3); b.fillStyle = '#d8dcff'; b.fillRect(x - 0.8, S.logo.y0 - 3.6, 1.6, 0.8); }
  // floor movers along the deck back edge (IMG_2137: the row of fixtures at the foot of the walls)
  for (const x of [S.wallL.x0 + 6, S.wallL.x1 - 6, S.wallR.x0 + 6, S.wallR.x1 - 6]) mover(b, x, S.base + 1, 0.7);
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
  constructor(A) { this.A = A; this.c = document.createElement('canvas'); this.c.width = BW; this.c.height = BH; this.g = this.c.getContext('2d'); this.acc = 1; this.t = -1; this.ent = null; this.co2 = []; this.hit = 0; this.pyroN = 0; this.glow = new Map(); this.flash = 0; this.cards = new Map(); this.grids = new Map(); this.mode = 'logo'; }
  /** the current entrant (plate + spot), his colours and his cached graphics */
  entrant(r) { const pl = r.plate, sp = r.spot; if (!pl || !pl.names || !pl.names.length) { this.ent = null; return null; }
    const key = pl.names.join('&'); if (this.ent && this.ent.key === key) return this.ent;
    const c1 = (sp && sp.c) || (r.tint && r.tint.c) || pl.color || '#b07cff'; const c2 = partner(c1); const m = r.m; const w = m && m.all.find(x => !x.hidden && x.state === 'entering') || null;
    this.ent = { key, pl, c1, c2, w, art: null, t0: this.t }; this.ent.art = this.entArt(this.ent); this.hit = 0.9; this.co2Fired = false; return this.ent; }
  /** per-entrant wall art, drawn once (2 × 96x144 texels, stored at AS px per texel so the text stays sharp on TV). v3 (owner 2027-01-02:
   *  "walls are dull/washed-out vs real"): built like the real NXT wrestler graphics (IMG_2137 'Vice' wall, IMG_2138 lightning wall) —
   *  LEFT = bright saturated neon backdrop (his colour into the partner colour), a glowing colour grid, his themed motif, and his name as a
   *  bold stylised logo (heavy italic caps, deep extrusion, dark outline, highlight, retro slice lines); RIGHT = deep black with a neon grid
   *  and a big posterised duotone of him in his colour with a rim glow + his motif behind. Motif = his colour's family (green lightning,
   *  red/orange flames, gold rays, blue shards, pink triangle, violet chevrons), so each wrestler's walls read differently. */
  entArt(E) { const a = document.createElement('canvas'); a.width = ART_W * 2 * AS; a.height = ART_H * AS; const g = a.getContext('2d'); g.setTransform(AS, 0, 0, AS, 0, 0); const { c1, c2 } = E; const W = ART_W, H = ART_H;
    const motif = E.motif = motifOf(c1, E.key); const hi1 = vivid(c1, 0.62), hi2 = vivid(c2, 0.62), dk1 = vivid(c1, 0.16);
    const neonGrid = (ox, col, y1, cell, aWide, aThin) => { for (const [lw, al] of [[2.2, aWide], [0.7, aThin]]) { g.strokeStyle = rgba(col, al); g.lineWidth = lw; g.beginPath(); for (let x = ox + 3; x < ox + W; x += cell) { g.moveTo(x, 0); g.lineTo(x, y1); } for (let y = 3; y < y1; y += cell) { g.moveTo(ox, y); g.lineTo(ox + W, y); } g.stroke(); } };
    const floorGrid = (ox, col) => { g.strokeStyle = rgba(col, 0.95); g.lineWidth = 0.9; g.beginPath(); for (let k = -12; k <= 12; k++) { g.moveTo(ox + W / 2 + k * 3, H * 0.7); g.lineTo(ox + W / 2 + k * 17, H); } for (let k = 0; k < 7; k++) { const y = H * 0.7 + Math.pow(k / 6, 1.8) * H * 0.3; g.moveTo(ox, y); g.lineTo(ox + W, y); } g.stroke();
      const hz = g.createLinearGradient(0, H * 0.56, 0, H * 0.71); hz.addColorStop(0, rgba(col, 0)); hz.addColorStop(1, rgba(col, 0.9)); g.fillStyle = hz; g.fillRect(ox, H * 0.56, W, H * 0.15); };
    // ---- LEFT: bright neon backdrop + colour grid + motif + name logo
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    { const bg = g.createLinearGradient(0, 0, W * 0.3, H); bg.addColorStop(0, hi2); bg.addColorStop(0.5, vivid(c2, 0.45)); bg.addColorStop(0.75, vivid(c1, 0.42)); bg.addColorStop(1, dk1); g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    // colour grid: square LED cells in a checker of his two colours, brightest up top (the "grid wall" look)
    for (let y = 0, r0 = 0; y < H * 0.7; y += 8, r0++) for (let x = 0, q = 0; x < W; x += 8, q++) { const k = (q * 7 + r0 * 13) % 5; if (k > 1) continue; g.fillStyle = rgba(k ? hi1 : '#ffffff', k ? 0.35 : 0.16); g.fillRect(x + 1, y + 1, 6, 6); }
    neonGrid(0, hi1, H * 0.7, 8, 0.35, 0.95); floorGrid(0, hi1);
    drawMotif(g, motif, 0, W, H, hi1, hi2, true);
    const words = E.pl.names.length > 1 ? E.pl.names.map(n => n.split(' ').pop()) : E.pl.names[0].split(' '); const lines = words.slice(-3).map(x => x.toUpperCase()); const fs = Math.min(30, 74 / lines.length);
    lines.forEach((t, i) => { const y = 8 + i * (fs + 1) + (3 - lines.length) * 6; g.font = `italic 900 ${fs}px "Arial Black", Impact, sans-serif`; const tw = g.measureText(t).width; const sx = Math.min(1.2, 90 / tw); g.save(); g.translate(48, y); g.scale(sx, 1); g.rotate(-0.09); g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillText(t, 5, 6); // drop shadow onto the wall
      for (let k = 6; k > 0; k--) { g.fillStyle = vivid(c1, 0.16 + k * 0.03); g.fillText(t, k * 0.8, k * 0.8); } // deep extrusion in his dark colour
      g.lineJoin = 'round'; g.lineWidth = 3.4; g.strokeStyle = '#0a0410'; g.strokeText(t, 0, 0);
      const tf = g.createLinearGradient(0, 0, 0, fs); tf.addColorStop(0, '#ffffff'); tf.addColorStop(0.28, vivid(c1, 0.78)); tf.addColorStop(0.6, vivid(c1, 0.55)); tf.addColorStop(1, vivid(c1, 0.4)); g.fillStyle = tf; g.fillText(t, 0, 0);
      g.lineWidth = 0.8; g.strokeStyle = rgba('#ffffff', 0.85); g.strokeText(t, -0.4, -0.4); // light catch on the top-left edge
      g.restore(); });
    // retro slice lines through the lower half of the name block (cut with the wall colour so the letters read as a printed logo)
    { const yb = 8 + lines.length * (fs + 1) + (3 - lines.length) * 6; for (let k = 0; k < 3; k++) { const y = yb - fs * 0.42 + k * 3.2; g.fillStyle = rgba(vivid(c2, 0.5), 0.9); g.fillRect(0, y, W, 0.9 - k * 0.15); } }
    g.restore();
    // ---- RIGHT: black, neon grid, motif, big duotone of him with a rim glow, name down the side
    g.save(); g.beginPath(); g.rect(W, 0, W, H); g.clip(); g.fillStyle = '#05030a'; g.fillRect(W, 0, W, H); neonGrid(W, hi1, H * 0.7, 10, 0.25, 0.75); floorGrid(W, hi1);
    const gl = g.createRadialGradient(W * 1.5, H * 0.4, 3, W * 1.5, H * 0.4, 70); gl.addColorStop(0, rgba(hi1, 0.55)); gl.addColorStop(1, rgba(hi1, 0)); g.fillStyle = gl; g.fillRect(W, 0, W, H);
    drawMotif(g, motif, W, W, H, hi1, hi2, false);
    if (E.w && E.w.look) { try { const t = document.createElement('canvas'); t.width = W * AS; t.height = H * AS; const tg = t.getContext('2d'); tg.imageSmoothingEnabled = false; drawCrisp(tg, E.w.look, getPose('taunt1'), W * AS / 2, (H + 62) * AS, 1, 4.0 * AS, {});
      const id = tg.getImageData(0, 0, t.width, t.height), d = id.data; const k0 = hexRgb(vivid(c1, 0.08)), k1 = hexRgb(vivid(c1, 0.3)), k2 = hexRgb(vivid(c1, 0.52)), k3 = hexRgb(vivid(c2, 0.72)); const TW = t.width;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 40) continue; const L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; const px = (i >> 2) % TW, py = (i >> 2) / TW | 0;
        const c = L < 0.16 ? k0 : L < 0.32 ? (((px >> 1) + (py >> 1)) % 3 === 0 ? k1 : k0) : L < 0.52 ? k1 : L < 0.72 ? k2 : k3; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
      tg.putImageData(id, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = hi1; g.shadowBlur = 10 * AS; g.drawImage(t, W * AS, 0); g.shadowColor = hi2; g.shadowBlur = 3 * AS; g.globalAlpha = 0.6; g.drawImage(t, W * AS, 0); g.restore(); } catch (e) { } }
    g.save(); g.translate(W + 10, H - 6); g.rotate(-Math.PI / 2); g.font = 'italic 900 12px "Arial Black", Impact, sans-serif'; g.textBaseline = 'middle'; g.lineWidth = 2; g.strokeStyle = '#05030a'; const nm = E.pl.names.join(' & ').toUpperCase(); g.strokeText(nm, 0, 0); g.fillStyle = hi2; g.fillText(nm, 0, 0); g.restore();
    g.restore(); return a; }
  /** cached 128x72 graphic cards for the screens: 'vs' (match graphic), 'title' (title match), 'ent:<name>' */
  card(kind, r, E) { const key = kind + '|' + (E ? E.key : '') + '|' + (kind === 'vs' || kind === 'title' ? (r.m && r.m.teams || []).map(teamName).join('/') : ''); let c = this.cards.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = 128; c.height = 72; const g = c.getContext('2d'); const white = cachedImg(NXT_WHITE); const font = (px) => `italic 900 ${px}px "Arial Black", Impact, sans-serif`;
    const text = (t, x, y, px, fill, maxW, al = 'center') => { g.font = font(px); const tw = g.measureText(t).width, sx = Math.min(1, maxW / tw); g.save(); g.translate(x, y); g.scale(sx, 1); g.textAlign = al; g.textBaseline = 'middle'; g.lineWidth = 2.4; g.strokeStyle = '#05030a'; g.strokeText(t, 0, 0); g.fillStyle = fill; g.fillText(t, 0, 0); g.restore(); };
    if (kind === 'ent' && E) { const { c1, c2 } = E; const bg = g.createLinearGradient(0, 0, 128, 0); bg.addColorStop(0, vivid(c1, 0.12)); bg.addColorStop(0.5, vivid(c1, 0.34)); bg.addColorStop(1, vivid(c1, 0.12)); g.fillStyle = bg; g.fillRect(0, 0, 128, 72);
      if (E.art) { g.globalAlpha = 0.9; g.drawImage(E.art, ART_W * AS, 0, ART_W * AS, ART_H * 0.75 * AS, 80, 0, 48, 72); g.globalAlpha = 1; }
      text(E.pl.names.join(' & ').toUpperCase(), 52, 40, 17, c2, 96); if (white) g.drawImage(white, 6, 6, 26, 26 * white.height / white.width); g.fillStyle = c2; g.fillRect(6, 58, 90, 2); }
    else if (kind === 'vs') { const T = (r.m && r.m.teams) || []; const ca = teamColor(T[0]), cb = teamColor(T[1]);
      g.fillStyle = vivid(ca, 0.3); g.beginPath(); g.moveTo(0, 0); g.lineTo(72, 0); g.lineTo(56, 72); g.lineTo(0, 72); g.closePath(); g.fill(); g.fillStyle = vivid(cb, 0.3); g.beginPath(); g.moveTo(72, 0); g.lineTo(128, 0); g.lineTo(128, 72); g.lineTo(56, 72); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(72, 0); g.lineTo(56, 72); g.stroke();
      text(teamName(T[0]).toUpperCase(), 32, 44, 12, vivid(ca, 0.8), 56); text(teamName(T[1]).toUpperCase(), 96, 44, 12, vivid(cb, 0.8), 56); text('VS', 64, 30, 20, '#ffffff', 40);
      if (white) g.drawImage(white, 52, 3, 24, 24 * white.height / white.width); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(8, 60, 112, 1); if (T.length > 2) text('+' + (T.length - 2) + ' MORE', 64, 66, 7, '#fff', 60); }
    else if (kind === 'title') { const bt = r.belt; const bg = g.createLinearGradient(0, 0, 0, 72); bg.addColorStop(0, '#1a1408'); bg.addColorStop(1, '#050403'); g.fillStyle = bg; g.fillRect(0, 0, 128, 72);
      g.strokeStyle = 'rgba(230,190,90,0.35)'; g.lineWidth = 0.6; for (let k = 0; k < 16; k++) { const a0 = k / 16 * Math.PI * 2; g.beginPath(); g.moveTo(64, 30); g.lineTo(64 + Math.cos(a0) * 90, 30 + Math.sin(a0) * 90); g.stroke(); }
      if (bt) { try { const th = beltThumb(bt, 96); const w = 80, h = Math.min(40, w * th.height / th.width); g.imageSmoothingEnabled = true; g.drawImage(th, 64 - w / 2, 28 - h / 2, w, h); } catch (e) { } }
      text(String((bt && bt.name) || 'CHAMPIONSHIP').toUpperCase(), 64, 58, 10, '#f3d37a', 118); text('TITLE MATCH', 64, 67, 6, '#ffffff', 80); if (white) g.drawImage(white, 4, 3, 18, 18 * white.height / white.width); }
    if (this.cards.size > 24) this.cards.clear(); this.cards.set(key, c); return c; }
  /** scrolling ribbon strip (cached per content): NXT logos + names */
  strip(E, r) { const T = (r.m && r.m.teams) || []; const key = 'strip|' + (E ? E.key : T.map(teamName).join('/')); let c = this.cards.get(key); if (c) return c; c = document.createElement('canvas'); c.width = 256; c.height = 16; const g = c.getContext('2d'); const white = cachedImg(NXT_WHITE);
    g.fillStyle = E ? shade(E.c1, -0.7) : '#050507'; g.fillRect(0, 0, 256, 16); const items = E ? [E.pl.names.join(' & ').toUpperCase()] : T.length ? [teamName(T[0]).toUpperCase() + ' VS ' + teamName(T[1]).toUpperCase()] : ['NXT ON THE CW'];
    let x = 4; for (let k = 0; k < 2; k++) { if (white) { g.drawImage(white, x, 2, 20, 20 * white.height / white.width); x += 26; } g.font = 'italic 900 10px "Arial Black", Impact, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = E ? E.c2 : '#e8eaf0'; const t = items[0]; const tw = Math.min(90, g.measureText(t).width); g.fillText(t, x, 8.5, 90); x += tw + 12; }
    if (this.cards.size > 24) this.cards.clear(); this.cards.set(key, c); return c; }
  // ---------------------------------------------------------------- board repaint (~15 fps)
  update(r, dt, time, cheer) { this.acc += dt || 0; this.flash = Math.max(0, this.flash - (dt || 0) * 2.5); this.hit = Math.max(0, this.hit - (dt || 0)); const E = this.entrant(r);
    // pyro on the stage (entrance.js fires it on the music's hit) -> CO2 jets + a strobe hit; entrants without pyro still get the CO2 blast
    let pn = 0; for (const s of r.sparks) if (s.kind === 'pyro' && s.x + s.y < -16) pn++; if (pn > this.pyroN + 6 || (E && !this.co2Fired && time - E.t0 > 1.0 && this.t >= 0)) { this.fireCO2(r); if (E) this.co2Fired = true; } this.pyroN = pn;
    if (this.acc < 1 / FPS && this.t >= 0) return; this.acc = 0; this.t = time || 0; const g = this.g, T = this.t; const m = r.m;
    // what the screens round the room show: his entrance graphic / match graphic (A vs B) at the bell and every ~40 s / title graphic in title matches / idle NXT
    let mode = 'logo'; if (E) mode = 'ent'; else if (m && m.phase !== 'end' && m.teams && m.teams.length >= 2) { const mt = m.time || 0, cy = mt % 40; if (mt < 9) mode = r.belt && mt < 4.5 ? 'title' : 'vs'; else if (cy > 33) mode = r.belt && Math.floor(mt / 40) % 2 ? 'title' : 'vs'; } this.mode = mode;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#030304'; g.fillRect(0, 0, BW, BH);
    const logo = cachedImg(NXT_LOGO), white = cachedImg(NXT_WHITE);
    const idle = (R) => { g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip(); g.translate(R.x, R.y); g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, R.w, R.h); // chrome NXT over black-and-white diagonal stripes (IMG_2139), glint sliding across
      const st = Math.max(10, R.h * 0.28), off = (T * 9) % (st * 2); g.fillStyle = '#d6d8dd'; for (let x = -R.h - st * 2 + off; x < R.w + R.h; x += st * 2) { g.beginPath(); g.moveTo(x, R.h); g.lineTo(x + st * 0.8, R.h); g.lineTo(x + st * 0.8 + R.h * 0.9, 0); g.lineTo(x + R.h * 0.9, 0); g.closePath(); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i < 40; i++) g.fillRect((i * 37.3) % R.w, (i * 19.7) % R.h, 1, 1);
      const portrait = R.h > R.w; const lw = portrait ? R.w * 0.9 : Math.min(R.w * 0.78, R.h * 2.6); if (logo) { const lh = lw * logo.height / logo.width; g.globalAlpha = 0.92 + 0.08 * Math.sin(T * 2.4); g.drawImage(logo, (R.w - lw) / 2, (R.h - lh) / 2, lw, lh); g.globalAlpha = 1; }
      const gx = ((T * 60 + R.x) % (R.w + 60)) - 30; const gg = g.createLinearGradient(gx - 14, 0, gx + 14, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gg; g.fillRect(gx - 14, 0, 28, R.h); g.globalCompositeOperation = 'source-over'; g.restore(); };
    const cardIn = (R, cv, k) => { g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip(); g.drawImage(cv, R.x, R.y, R.w, R.h); const sw = ((k * 60) % (R.w + 60)) - 30; const sh = g.createLinearGradient(R.x + sw - 12, 0, R.x + sw + 12, 0); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.18)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(R.x, R.y, R.w, R.h); g.restore(); };
    if (E) { const c1 = E.c1, c2 = E.c2, k = T - E.t0;
      // set walls (drawn from his art straight to the walls in drawSet); header: his name wide, NXT small, a colour bar racing under it
      g.save(); g.beginPath(); g.rect(LG.x, LG.y, LG.w, LG.h); g.clip(); g.translate(LG.x, LG.y); const bg = g.createLinearGradient(0, 0, LG.w, 0); bg.addColorStop(0, vivid(c1, 0.14)); bg.addColorStop(0.5, vivid(c1, 0.36)); bg.addColorStop(1, vivid(c1, 0.14)); g.fillStyle = bg; g.fillRect(0, 0, LG.w, LG.h);
      g.strokeStyle = rgba(vivid(c2, 0.6), 0.7); g.lineWidth = 0.6; for (let x = -LG.h + ((k * 30) % 12); x < LG.w; x += 12) { g.beginPath(); g.moveTo(x, LG.h); g.lineTo(x + LG.h * 0.6, 0); g.stroke(); }
      const nm = E.pl.names.join(' & ').toUpperCase(); g.font = `italic 900 15px "Arial Black", Impact, sans-serif`; const tw = g.measureText(nm).width, sx = Math.min(1, (LG.w - 40) / tw); g.save(); g.translate(LG.w / 2 + 12, LG.h * 0.54); g.scale(sx, 1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = vivid(c1, 0.2); g.fillText(nm, 1.5, 1.5); g.lineWidth = 2; g.strokeStyle = '#05030a'; g.strokeText(nm, 0, 0); g.fillStyle = vivid(c2, 0.7); g.fillText(nm, 0, 0); g.restore();
      if (white) g.drawImage(white, 4, 3, 26, 26 * white.height / white.width); const bx = (k * 90) % (LG.w + 40) - 40; g.fillStyle = c2; g.fillRect(bx, LG.h - 2.5, 40, 1.5); g.restore();
      cardIn(HG, this.card('ent', r, E), k); cardIn(TS, this.card('ent', r, E), k + 0.5);
    } else { for (const R of [WL, WR, LG]) idle(R);
      if (mode === 'vs' || mode === 'title') { cardIn(HG, this.card(mode, r), T); cardIn(TS, this.card(mode === 'vs' && r.belt ? 'title' : mode, r), T + 0.4); } else { idle(HG); idle(TS); } }
    // ribbon: the strip scrolling right-to-left, two copies
    { const st = this.strip(E, r); const x = -((T * 24) % 256); g.drawImage(st, RB.x + x, RB.y); g.drawImage(st, RB.x + x + 256, RB.y); }
    // LED floor texture (stage deck + ramp pulse): fan of rays from the tunnel in the current colour
    const fc = E ? E.c1 : '#8a7cff'; g.save(); g.beginPath(); g.rect(FL.x, FL.y, FL.w, FL.h); g.clip(); g.translate(FL.x, FL.y); g.fillStyle = '#000'; g.fillRect(0, 0, FL.w, FL.h); for (let k = 0; k < 12; k++) { const a0 = Math.PI / 2 * (0.02 + k / 12 * 0.92) + Math.sin(T * 0.8) * 0.03; g.fillStyle = k % 2 ? rgba(fc, 0.55) : rgba(fc, 0.12); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a0) * 400, Math.sin(a0) * 400 * FL.h / FL.w); g.lineTo(Math.cos(a0 + 0.06) * 400, Math.sin(a0 + 0.06) * 400 * FL.h / FL.w); g.closePath(); g.fill(); } g.restore();
    if (cheer || this.flash > 0.3) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,255,255,${cheer ? 0.3 : this.flash * 0.45})`; g.fillRect(0, 0, BW, 112); g.fillRect(TS.x, TS.y, TS.w, TS.h); g.globalCompositeOperation = 'source-over'; }
  }
  fireCO2(r) { const s = r.stageGeo; this.flash = 1; this.hit = Math.max(this.hit, 0.6); this.jets = [[-2.4, 3.4], [3.4, -2.4], [-0.6, 3.4], [3.4, -0.6]].map(([dx, dy], k) => ({ x: s.x + dx, y: s.y + dy, t: -k * 0.04 })); for (const [dx, dy] of [[-2.4, 3.4], [3.4, -2.4], [-0.6, 3.4], [3.4, -0.6]]) for (let i = 0; i < 10; i++) this.co2.push({ x: s.x + dx, y: s.y + dy, z: 10, t: -i * 0.02, vz: 95 + Math.random() * 25, sp: (Math.random() - 0.5) * 6 }); if (this.co2.length > 160) this.co2.splice(0, this.co2.length - 160); }
  /** LED pixel grid for one screen size at this zoom (cached): fine pixel pitch + darker module seams; drawn over the picture */
  grid(wd, hd, Z, pitch = 1, mod = 8) { const W = Math.max(1, Math.round(wd * Z)), H = Math.max(1, Math.round(hd * Z)); const key = W + 'x' + H + ':' + pitch; let c = this.grids.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const p = pitch * Z;
    if (p >= 2) { g.fillStyle = 'rgba(0,0,0,0.16)'; for (let x = p - 1; x < W; x += p) g.fillRect(Math.round(x), 0, 1, H); for (let y = p - 1; y < H; y += p) g.fillRect(0, Math.round(y), W, 1); }
    else { g.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = 1; y < H; y += 2) g.fillRect(0, y, W, 1); }
    g.fillStyle = 'rgba(0,0,0,0.34)'; const M = mod * Z; for (let x = M; x < W - 1; x += M) g.fillRect(Math.round(x), 0, Math.max(1, Math.round(Z * 0.35)), H); for (let y = M; y < H - 1; y += M) g.fillRect(0, Math.round(y), W, Math.max(1, Math.round(Z * 0.35)));
    const gl = g.createLinearGradient(0, 0, W, H); gl.addColorStop(0, 'rgba(255,255,255,0.07)'); gl.addColorStop(0.4, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,0.03)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); // faint glass sheen
    if (this.grids.size > 16) this.grids.clear(); this.grids.set(key, c); return c; }
  // ---------------------------------------------------------------- draw the live surfaces (after the crowd layer, before the wrestlers)
  drawSet(r, g, G, dt) { const S = r.nxtSet; const Z = r.ZM, ox = r.ox, oy = r.oy, T = this.t; const E = this.ent; r.world(); const P = r.P.bind(r); const lite = r.c.width < 800; // phones (classic resolution): no glow sprites / grid on the small room screens, one reflection band
    const scr = (x, y) => ({ x: x * Z + ox, y: y * Z + oy }); // design -> screen px
    const gridOn = (W) => { const q = scr(W.x0, W.y0); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.grid(W.x1 - W.x0, W.y1 - W.y0, Z), Math.round(q.x), Math.round(q.y)); r.world(); };
    if (S) { const put = (R, W) => g.drawImage(this.c, R.x, R.y, R.w, R.h, W.x0, W.y0, W.x1 - W.x0, W.y1 - W.y0);
      const L = r.nxtSetL; if (L) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(L.c, Math.round(L.x0 * Z + ox), Math.round(L.y0 * Z + oy)); r.world(); } // the set itself (towers, arch truss, walls' cabinets, racks)
      // walls: his art (smoothly scaled from the hi-res art) or the idle board, a scrolling shimmer, then the LED pixel grid on top
      if (E && E.art) { g.imageSmoothingEnabled = true; g.drawImage(E.art, 0, 0, ART_W * AS, ART_H * AS, S.wallL.x0, S.wallL.y0, S.wallL.x1 - S.wallL.x0, S.wallL.y1 - S.wallL.y0); g.drawImage(E.art, ART_W * AS, 0, ART_W * AS, ART_H * AS, S.wallR.x0, S.wallR.y0, S.wallR.x1 - S.wallR.x0, S.wallR.y1 - S.wallR.y0); g.imageSmoothingEnabled = false;
        const k = T - E.t0, sw = ((k * 55) % 150) - 30; for (const W of [S.wallL, S.wallR]) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(W.x0, W.y0 + sw, W.x1 - W.x0, 7); } }
      else { put(WL, S.wallL); put(WR, S.wallR); }
      put(LG, S.logo); for (const W of [S.wallL, S.wallR, S.logo]) gridOn(W);
      // arch (IMG_2138): two rows of square blinder fixtures, each with four big warm bulbs (tungsten amber-white, never tinted); a chase
      // dims a few at a time, the whole arch punches to full on the entrance hit. Lit fixtures get a warm glow sprite (every other one on phones).
      const Ar = S.arch, n = 21; g.globalCompositeOperation = 'source-over'; (this.bulbs || (this.bulbs = [])).length = 0; const hot = this.hit > 0.2 || this.flash > 0.3;
      for (const [row, dr] of [[0, 3.1], [1, -3.1]]) for (let k = 0; k < n; k++) { const a = Math.PI + (k + 0.5) / n * Math.PI; const x = Ar.cx + Math.cos(a) * (Ar.rx + dr), y = Ar.cy + Math.sin(a) * (Ar.ry + dr);
        const ph = (((T * (E ? 1.6 : 0.9) - k * 0.11 + row * 0.5) % 1) + 1) % 1, lvl = hot ? 1 : ph < 0.16 ? 0.35 : 0.88 + 0.12 * Math.sin(T * 7 + k);
        g.fillStyle = '#060608'; g.fillRect(x - 2.9, y - 2.9, 5.8, 5.8); g.fillStyle = '#1c1d22'; g.fillRect(x - 2.9, y - 2.9, 5.8, 0.5);
        const core = lvl > 0.6 ? '#fff4dc' : '#a8672a', rim = lvl > 0.6 ? '#ffb654' : '#5a3214';
        if (lite) { g.fillStyle = rim; g.fillRect(x - 2.4, y - 2.4, 4.8, 4.8); g.fillStyle = core; g.fillRect(x - 2.1, y - 2.1, 1.6, 1.6); g.fillRect(x + 0.5, y - 2.1, 1.6, 1.6); g.fillRect(x - 2.1, y + 0.5, 1.6, 1.6); g.fillRect(x + 0.5, y + 0.5, 1.6, 1.6); } // phones: squares, no arcs
        else { g.fillStyle = rim; g.beginPath(); for (const [bx, by] of BULB4) { g.moveTo(x + bx + 1.15, y + by); g.arc(x + bx, y + by, 1.15, 0, 6.3); } g.fill(); g.fillStyle = core; g.beginPath(); for (const [bx, by] of BULB4) { g.moveTo(x + bx + 0.47, y + by - 0.15); g.arc(x + bx - 0.15, y + by - 0.15, 0.62, 0, 6.3); } g.fill(); }
        if (lvl > 0.6 && (!lite || (k + row) % 2 === 0)) this.bulbs.push(x, y, lvl); } // their glow is added in light(), above the dark-house pass
      // the glossy deck: the walls + header reflected in it (mirrored about the facade base, squashed, faded), clipped to the deck
      const s = r.stageGeo; const d = [P(s.x - 3, s.y - 3, 10), P(s.x + 3.2, s.y - 3, 10), P(s.x + 3.2, s.y + 3.2, 10), P(s.x - 3, s.y + 3.2, 10)];
      g.save(); g.beginPath(); d.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.clip(); const base = S.base;
      g.setTransform(Z, 0, 0, -Z * 0.42, ox, (base + base * 0.42) * Z + oy); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true;
      for (const [f0, f1, al] of lite ? [[0.62, 1, 0.34]] : [[0.74, 1, 0.46], [0.42, 0.74, 0.2]]) { g.globalAlpha = al; // the lower part of each wall, fading with distance from the wall
        for (const [W, sx0, R] of [[S.wallL, 0, WL], [S.wallR, ART_W, WR]]) { const h = W.y1 - W.y0, y = W.y0 + h * f0, hh = h * (f1 - f0);
          if (E && E.art) g.drawImage(E.art, sx0 * AS, ART_H * f0 * AS, ART_W * AS, ART_H * (f1 - f0) * AS, W.x0, y, W.x1 - W.x0, hh); else g.drawImage(this.c, R.x, R.y + R.h * f0, R.w, R.h * (f1 - f0), W.x0, y, W.x1 - W.x0, hh); } }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; g.restore(); r.world();
      // LED deck: the ray fan, mapped onto the deck diamond (affine: tunnel edge -> front corner)
      const p1 = d[0], p2 = d[1], p4 = d[3];
      g.save(); g.setTransform((p2.x - p1.x) / FL.w * Z, (p2.y - p1.y) / FL.w * Z, (p4.x - p1.x) / FL.h * Z, (p4.y - p1.y) / FL.h * Z, p1.x * Z + ox, p1.y * Z + oy); g.globalAlpha = 0.72; g.globalCompositeOperation = 'lighter'; g.drawImage(this.c, FL.x, FL.y, FL.w, FL.h, 0, 0, FL.w, FL.h); g.restore(); r.world();
      // rack LED bars (pink/colour strips between the movers) + tower mover lenses
      const rc = E ? E.c2 : '#c9b8ff'; for (const x of S.racks) for (let k = 0; k < 4; k++) { const y = S.base - 58 + 14 + k * 16 - 7; const on = E ? ((T * 4 + k) % 2) < 1.3 : ((T * 1.5 + k) % 4) < 1; g.fillStyle = on ? rc : shade(rc, -0.7); g.fillRect(x - 6.5, y, 13, 1.3); }
      for (const x of S.towers) for (const f of [0.18, 0.5, 0.82]) { const y0 = S.top + 14, y = y0 + (S.base - y0) * f + 6 - 5, o = x < S.cx ? 6 : -6; g.fillStyle = E ? E.c2 : '#f0eeff'; g.fillRect(x + o - 0.9, y - 0.6, 1.8, 1.2); }
      // ramp edge pulse running toward the ring
      const RG = r.nxtRamp; if (RG) { const c = E ? E.c1 : '#c8ccff'; for (const [m0, m1] of [[RG.a, RG.f], [RG.b, RG.e]]) for (let j = 0; j < 3; j++) { const u = ((T * 0.6 + j / 3) % 1); const a0 = P(m0.x + (m1.x - m0.x) * u, m0.y + (m1.y - m0.y) * u, 4), a1 = P(m0.x + (m1.x - m0.x) * Math.min(1, u + 0.08), m0.y + (m1.y - m0.y) * Math.min(1, u + 0.08), 4); g.strokeStyle = c; g.lineWidth = 1.1; g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(a1.x, a1.y); g.stroke(); } } }
    // the screens round the room (nearly square to the camera, a slight angle toward the ring) + the ribbon boards on the upper back walls
    const RS = roomScreens(r, G, this.A); g.imageSmoothingEnabled = true;
    for (const Sc of RS.screens) { const src = Sc.kind === 'big' ? HG : TS; const q = scr(Sc.x0, Sc.y0); g.setTransform(Sc.w * Z / src.w, Sc.tilt * Sc.w * Z / src.w, 0, Sc.h * Z / src.h, q.x, q.y + (-Sc.tilt * Sc.w / 2) * Z);
      g.drawImage(this.c, src.x, src.y, src.w, src.h, 0, 0, src.w, src.h); g.setTransform(1, Sc.tilt, 0, 1, q.x, q.y + (-Sc.tilt * Sc.w / 2) * Z); if (!lite) { g.globalAlpha = 0.9; g.drawImage(this.grid(Sc.w, Sc.h, Z), 0, 0); g.globalAlpha = 1; } }
    for (const Rb of RS.ribbons) { const p1 = P(Rb.a.x, Rb.a.y, Rb.zt), p2 = P(Rb.b.x, Rb.b.y, Rb.zt), p4 = P(Rb.a.x, Rb.a.y, Rb.zb);
      g.setTransform((p2.x - p1.x) / RB.w * Z, (p2.y - p1.y) / RB.w * Z, (p4.x - p1.x) / RB.h * Z, (p4.y - p1.y) / RB.h * Z, p1.x * Z + ox, p1.y * Z + oy); g.drawImage(this.c, RB.x, RB.y, RB.w, RB.h, 0, 0, RB.w, RB.h); }
    g.imageSmoothingEnabled = false; r.world();
    g.setTransform(1, 0, 0, 1, 0, 0); }
  // ---------------------------------------------------------------- light pass (after the vignette; replaces the generic venue light)
  light(r, g, A, m, cheer, W, H) { const E = this.ent, T = this.t < 0 ? 0 : this.t, dt = r.fdt || 1 / 60; g.setTransform(1, 0, 0, 1, 0, 0);
    // dark house
    // v3: deeper blacks round the set, but the LED walls + header are emissive, so they are cut out of the darkening (evenodd holes) and
    // keep their full saturation; their glow is added back below as a cheap bloom (no per-frame blur)
    const Sg = r.nxtSet, ZZ = r.ZM; const rectPx = Wl => [Wl.x0 * ZZ + r.ox, Wl.y0 * ZZ + r.oy, (Wl.x1 - Wl.x0) * ZZ, (Wl.y1 - Wl.y0) * ZZ];
    const house = A.houseLights ?? 0.06; const dark = Math.max(0, 0.3 * (1 - house) - 0.04); if (dark > 0) { g.fillStyle = `rgba(1,1,6,${dark.toFixed(3)})`; g.beginPath(); g.rect(0, 0, W, H); if (Sg) for (const Wl of [Sg.wallL, Sg.wallR, Sg.logo]) { const [x, y, w, h] = rectPx(Wl); g.rect(x + w, y, -w, h); }
      const RS = r._nxtRoom; if (RS && !(r.c.width < 800)) for (const Sc of RS.screens) { const x0 = Sc.x0 * ZZ + r.ox, y0 = Sc.y0 * ZZ + r.oy - Sc.tilt * Sc.w / 2 * ZZ, w = Sc.w * ZZ, h = Sc.h * ZZ, dy = Sc.tilt * w; // the hung screens are emissive too
        g.moveTo(x0, y0); g.lineTo(x0, y0 + h); g.lineTo(x0 + w, y0 + dy + h); g.lineTo(x0 + w, y0 + dy); g.closePath(); }
      g.fill('evenodd'); }
    // coloured side washes: two big soft pools from the left and right truss (match = violet/blue; entrance = his colours)
    const c1 = E ? E.c1 : MATCH_WASH[0], c2 = E ? E.c2 : MATCH_WASH[1]; const wob = Math.sin(T * 0.35) * 0.08;
    g.globalCompositeOperation = 'lighter'; this.pool(g, W * (0.02 + wob), H * 0.42, W * 0.36, vivid(c1, 0.5), E ? 0.09 : 0.08); this.pool(g, W * (0.98 - wob), H * 0.45, W * 0.36, vivid(c2, 0.5), E ? 0.08 : 0.07);
    if (E && r.spot) { const p = r.PX(r.spot.x, r.spot.y, (r.spot.z || 0) + 14); this.pool(g, p.x, p.y, W * 0.2, c1, 0.14 + this.hit * 0.25); }
    // bloom: each LED wall's own picture, shrunk to a few texels (cached per entrant; the idle board is re-shrunk each frame) and drawn
    // back enlarged + smoothed with 'lighter' round the wall, so the glow carries the wall's real colours into the haze. Off on phones.
    if (Sg && !(r.c.width < 800)) { const b = this.bloomSrc(); if (b) { g.imageSmoothingEnabled = true; const amt = (E ? 0.34 : 0.2) + this.hit * 0.3 + this.flash * 0.2;
      [[Sg.wallL, 0], [Sg.wallR, 1], [Sg.logo, 2]].forEach(([Wl, i]) => { const [x, y, w, h] = rectPx(Wl); if (x > W || y > H || x + w < 0 || y + h < 0) return; const sx = w / 12, sy = h / (i === 2 ? 10 : 18); // the cell is 24x30 round a 12x18 picture
        g.globalAlpha = amt * (i === 2 ? 0.7 : 1); g.drawImage(b, i * 24, 0, 24, 30, x - 6 * sx, y - (i === 2 ? 10 : 6) * sy, 24 * sx, 30 * sy); });
      g.globalAlpha = 1; g.imageSmoothingEnabled = false; } }
    // arch bulbs (IMG_2138): big warm glow per lit fixture + a hot white core, above the darkening so they read as real tungsten
    const lite = r.c.width < 800; if (this.bulbs && this.bulbs.length) { const B = this.bulbs, s1 = this.sprite('pool', '#ff9a2a'), s2 = this.sprite('pool', '#fff2d8'); g.imageSmoothingEnabled = true;
      for (let i = 0; i < B.length; i += 3) { const x = B[i] * ZZ + r.ox, y = B[i + 1] * ZZ + r.oy, l = B[i + 2]; if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue; const R1 = 9 * ZZ, R2 = 3.4 * ZZ;
        g.globalAlpha = 0.34 * l; g.drawImage(s1, x - R1, y - R1, R1 * 2, R1 * 2); if (!lite) { g.globalAlpha = 0.75 * l; g.drawImage(s2, x - R2, y - R2, R2 * 2, R2 * 2); } }
      g.globalAlpha = 1; g.imageSmoothingEnabled = false; }
    // moving-head beams from the overhead truss (screen top), sweeping slowly; during the entrance they converge on him
    const tgt = E && r.spot ? r.PX(r.spot.x, r.spot.y, (r.spot.z || 0) + 10) : r.PX(0, 0, 20); const n = W < 900 ? 4 : 6; const Z = r.ZM;
    for (let i = 0; i < n; i++) { const sx = W * (0.12 + i / (n - 1) * 0.76), sy = -H * 0.05; const sweep = Math.sin(T * 0.5 + i * 1.7) * W * (E ? 0.04 : 0.22); const tx = tgt.x + sweep + (i - (n - 1) / 2) * W * (E ? 0.02 : 0.09), ty = tgt.y + (E ? 0 : H * 0.15);
      const bc = i % 2 ? c2 : (E && i % 3 === 0 ? '#ffffff' : c1); this.beam(g, sx, sy, tx, ty, W * (E ? 0.03 : 0.042), vivid(bc, 0.55), (E ? 0.13 : 0.08) + this.hit * 0.08); this.beam(g, sx, sy, tx, ty, W * 0.008, '#ffffff', (E ? 0.08 : 0.05)); }
    // set beams: the movers on the arch towers + racks fan out over the crowd, then snap onto him on the hit (with a haze glow where they cross)
    const S = r.nxtSet; if (S) { const scr = (x, y) => ({ x: x * Z + r.ox, y: y * Z + r.oy }); const y0 = S.top + 14; let k = 0;
      for (const x of S.towers) for (const f of [0.18, 0.5, 0.82]) { const o = x < S.cx ? 6 : -6; const p = scr(x + o, y0 + (S.base - y0) * f + 1); if (p.x < -W * 0.3 || p.x > W * 1.3 || p.y > H * 1.2) { k++; continue; }
        const side = x < S.cx ? -1 : 1; const sw = Math.sin(T * 0.7 + k * 1.3); const lock = E && this.hit > 0.15; const tx = lock ? tgt.x : p.x + side * W * (0.15 + 0.25 * (0.5 + 0.5 * sw)), ty = lock ? tgt.y : p.y + H * (0.35 + 0.25 * Math.cos(T * 0.5 + k));
        this.beam(g, p.x, p.y, tx, ty, W * 0.026, vivid(k % 2 ? c1 : c2, 0.55), (E ? 0.12 : 0.08) + this.hit * 0.07); this.beam(g, p.x, p.y, tx, ty, W * 0.006, '#ffffff', 0.05); this.pool(g, p.x, p.y, W * 0.018, '#ffffff', 0.35); k++; }
      for (const x of S.racks) { const p = scr(x, S.base - 50); if (p.x < -W * 0.2 || p.x > W * 1.2) continue; this.beam(g, p.x, p.y, p.x + (x < S.cx ? -1 : 1) * W * 0.08, p.y - H * 0.6, W * 0.02, vivid(E ? E.c2 : c2, 0.55), 0.08 + this.hit * 0.06); } }
    g.globalCompositeOperation = 'source-over';
    // strobe on the hit / big pops
    if ((this.hit > 0.35 && Math.floor(T * 30) % 3 === 0) || (cheer && A.strobe && Math.floor(m.time * 14) % 3 === 0)) { g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(0, 0, W, H); }
    // CO2 jets (IMG_2138): a tall white column blasting up out of each nozzle on the deck front, spreading + fading, then drifting puffs
    if (this.jets && this.jets.length) { for (const j of this.jets) { j.t += dt; if (j.t < 0) continue; const p = r.PX(j.x, j.y, 10); const up = Math.min(1, j.t / 0.22), a = j.t < 0.5 ? 0.42 : Math.max(0, 0.42 - (j.t - 0.5) * 0.6);
        if (a > 0) this.beam(g, p.x, p.y, p.x + Math.sin(j.x) * 3 * Z, p.y - up * 95 * Z, (3 + j.t * 14) * Z, '#f4f7ff', a); } this.jets = this.jets.filter(j => j.t < 1.3); }
    if (this.co2.length) { g.imageSmoothingEnabled = true; for (const c of this.co2) { c.t += dt; if (c.t < 0) continue; const z = c.z + c.vz * c.t - 70 * c.t * c.t; const p = r.PX(c.x, c.y, z); const a = Math.max(0, 0.22 - c.t * 0.18) * Math.min(1, c.t * 3), rad = (2.4 + c.t * 12) * Z; if (a <= 0) continue;
        g.globalAlpha = a; g.drawImage(this.sprite('pool', '#eef2fa'), p.x + c.sp * c.t * Z - rad * 1.4, p.y - rad * 1.9, rad * 2.8, rad * 3.8); } g.globalAlpha = 1; g.imageSmoothingEnabled = false; this.co2 = this.co2.filter(c => c.t < 1.3); }
    // haze: slow drifting fog, a touch heavier around the set
    const hz = A.haze || 0; if (hz > 0) { for (let i = 0; i < 2; i++) { const x = ((i * 233 + T * (5 + i * 2) * r.ZM) % (W + 300)) - 150, y = H * (0.2 + i * 0.25); this.pool(g, x, y, W * 0.22, vivid(i ? c2 : c1, 0.5), Math.min(0.05, hz * 0.3)); } } } // v3: coloured, faint (the grey haze milked out the blacks)
  /** bloom source: each wall + the header shrunk to 12x18 texels in the middle of a transparent 24x30 cell, then blurred by two
   *  shrink/grow passes (soft edges all round, no ctx.filter so it works on every browser); per entrant it is built once */
  bloomSrc() { const E = this.ent; if (E && E.bloom) return E.bloom; const c = E ? document.createElement('canvas') : (this.bl || (this.bl = document.createElement('canvas'))); c.width = 72; c.height = 30; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.clearRect(0, 0, 72, 30);
    if (E && E.art) { g.drawImage(E.art, 0, 0, ART_W * AS, ART_H * AS, 6, 6, 12, 18); g.drawImage(E.art, ART_W * AS, 0, ART_W * AS, ART_H * AS, 30, 6, 12, 18); } else { g.drawImage(this.c, WL.x, WL.y, WL.w, WL.h, 6, 6, 12, 18); g.drawImage(this.c, WR.x, WR.y, WR.w, WR.h, 30, 6, 12, 18); }
    g.drawImage(this.c, LG.x, LG.y, LG.w, LG.h, 54, 10, 12, 10);
    const t = this.blT || (this.blT = document.createElement('canvas')); t.width = 18; t.height = 8; const tg = t.getContext('2d'); tg.imageSmoothingEnabled = true;
    for (let k = 0; k < 2; k++) { tg.clearRect(0, 0, 18, 8); tg.drawImage(c, 0, 0, 72, 30, 0, 0, 18, 8); g.clearRect(0, 0, 72, 30); g.drawImage(t, 0, 0, 18, 8, 0, 0, 72, 30); }
    if (E) E.bloom = c; return c; }
  // light sprites (cached per colour, drawn scaled with smoothing): a soft radial pool and a beam cone — no per-frame gradients
  sprite(kind, col) { const key = kind + col; let c = this.glow.get(key); if (c) return c; c = document.createElement('canvas'); const g = c.getContext('2d');
    if (kind === 'pool') { c.width = c.height = 64; const gr = g.createRadialGradient(32, 32, 0.5, 32, 32, 32); gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(0.45, rgba(col, 0.42)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    else { c.width = 32; c.height = 128; const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(15, 0); g.lineTo(17, 0); g.lineTo(32, 128); g.lineTo(0, 128); g.closePath(); g.fill(); }
    if (this.glow.size > 40) this.glow.clear(); this.glow.set(key, c); return c; }
  pool(g, x, y, rad, col, a) { if (a <= 0.003) return; g.globalAlpha = Math.min(1, a); g.imageSmoothingEnabled = true; g.drawImage(this.sprite('pool', col), x - rad, y - rad, rad * 2, rad * 2); g.imageSmoothingEnabled = false; g.globalAlpha = 1; }
  beam(g, x0, y0, x1, y1, w, col, a) { const L = Math.hypot(x1 - x0, y1 - y0) || 1; g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); g.globalAlpha = Math.min(1, a * 1.6); g.imageSmoothingEnabled = true; g.drawImage(this.sprite('beam', col), -w, 0, w * 2, L); g.restore(); }
}
/** entrance camera: each entrance cuts to a wide shot of the whole set (arch top in frame), then tilts down so he stands on the upper part of
 *  the screen — clear of the lower-third name plate (render.drawPlate, ~72% down) — and follows him down the ramp. null = normal camera. */
export function nxtCam(r) { r.nxtPlateHold = false; if (!r.plate || !r.spot || !r.nxtSet) return null; const s = r.spot, S = r.nxtSet; const p = r.P(s.x, s.y, s.z || 0); const Hv = r.DHv || 234;
  const key = r.plate.names.join('&'), snap = r._nxtCamKey !== key; r._nxtCamKey = key; if (snap) r._nxtWideT = 0; r._nxtWideT = (r._nxtWideT || 0) + (r.fdt || 1 / 60);
  const onStage = (s.z || 0) >= 9 && Math.hypot(s.x - r.stageGeo.x, s.y - r.stageGeo.y) < 3.4; const wide = onStage && r._nxtWideT < 1.5;
  r.nxtPlateHold = wide; // the lower-third name plate waits for the tilt-down, so it never sits over him in the wide shot (render.drawPlate)
  const follow = p.y - Hv * 0.1; // after the wide shot: his feet at 60% of the screen height; the plate starts at 72%
  const y = wide ? Math.max(S.top - 6 + Hv / 2, p.y + 8 - Hv / 2) : follow; const x = wide ? S.cx : p.x; // wide: the arch top in frame (TV), never cutting his feet off (short phone screens)
  return { x: x - 480, y: y - 300, snap }; } // snap = cut to the set when a new wrestler's entrance starts

// ============================================================================================ ringside production (props)
const CREW_LOOK = normLook({ height: 178, weight: 84, build: 'avg', body: 'm', skin: '#b88a66', head: 'round', hair: { style: 'short', c1: '#1c1410', c2: '#1c1410' },
  top: { style: 'tee', c1: '#111114', c2: '#111114', c3: '#111114', pattern: 'solid' }, bottom: { style: 'pants', c1: '#151518', c2: '#0c0c0e', c3: '#151518', pattern: 'solid' },
  arms: { style: 'bare', c1: '#111114' }, gloves: { style: 'none', c1: '#111' }, knees: { style: 'none', c1: '#151518' }, boots: { style: 'sneakers', c1: '#18181b', c2: '' } });
const CREW_LOOK2 = normLook(Object.assign({}, CREW_LOOK, { skin: '#6c432e', hair: { style: 'buzz', c1: '#16100c', c2: '#16100c' }, top: { style: 'tee', c1: '#1a1b20', c2: '#1a1b20', c3: '#1a1b20', pattern: 'solid' } }));
const CREW_LOOK3 = normLook(Object.assign({}, CREW_LOOK, { skin: '#e0b896', hair: { style: 'long', c1: '#4a3020', c2: '#4a3020' } }));
/** where the production crew stand on the floor (the NXT room, IMG_2134/2136: hand-held camera operators at the ring corners, the timekeeper's
 *  table beside the announce desk, a floor producer). Visual only; never in the way of the ring. */
export function crewProps(R, G, desk) { const out = []; const V = G.verts || R.verts; if (!V || V.length !== 4) return out; const aw = (R.apronW || 0.95);
  const corner = f => V.reduce((b, v) => f(v) > f(b) ? v : b, V[0]); const at = (v, d) => { const L = Math.hypot(v.x, v.y) || 1; return { x: v.x + v.x / L * d, y: v.y + v.y / L * d }; };
  const bc = corner(v => -(v.x + v.y)), lc = corner(v => v.y - v.x); const R1 = at(corner(v => v.x - v.y), aw + 1.5), L1 = at(lc, aw + 1.5), B1 = at({ x: bc.x * 0.4 + lc.x * 0.6, y: bc.y * 0.4 + lc.y * 0.6 }, aw + 1.5); // the back corner is the ramp's: nobody stands there
  out.push({ k: 'crew', kind: 'cam', x: R1.x, y: R1.y, face: -1, look: CREW_LOOK }); out.push({ k: 'crew', kind: 'cam', x: L1.x, y: L1.y, face: 1, look: CREW_LOOK2 });
  out.push({ k: 'crew', kind: 'cam', x: B1.x, y: B1.y, face: 1, look: CREW_LOOK3 });
  if (desk) { const tx = desk.x - desk.t.x * (desk.len / 2 + 1.3), ty = desk.y - desk.t.y * (desk.len / 2 + 1.3); out.push({ k: 'crew', kind: 'time', x: tx, y: ty, n: desk.n, t: desk.t, face: 1, look: CREW_LOOK2 });
    out.push({ k: 'crew', kind: 'prod', x: tx - desk.t.x * 1.5 + desk.n.x * 0.6, y: ty - desk.t.y * 1.5 + desk.n.y * 0.6, face: 1, look: CREW_LOOK }); }
  return out; }
/** one crew member: the figure (crisp sprite) + his kit — a shoulder camera with a red tally light, the timekeeper's table + bell + laptop, a headset */
export function drawCrew(r, e, SPRITE_SCALE) { const g = r.g, Z = r.ZM, P = r.P.bind(r); const p = P(e.x, e.y, 0);
  if (e.kind === 'time') { const c = (u, v, z) => P(e.x + e.t.x * u + e.n.x * v, e.y + e.t.y * u + e.n.y * v, z); const H = 16, L = 0.75, D = 0.4;
    drawCrisp(g, e.look, getPose('stance'), c(0, D + 0.35, 0).x * Z + r.ox, c(0, D + 0.35, 0).y * Z + r.oy, e.face, SPRITE_SCALE * Z, {}); r.world();
    const f = [c(-L, -D, H), c(L, -D, H), c(L, -D, 0), c(-L, -D, 0)]; g.fillStyle = '#0a0a0c'; g.beginPath(); f.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.fill();
    const tp = [c(-L, -D, H), c(L, -D, H), c(L, D, H), c(-L, D, H)]; g.fillStyle = '#1b1c21'; g.beginPath(); tp.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.fill();
    const bell = c(-0.35, 0, H + 1.6); g.fillStyle = '#c9a23a'; g.beginPath(); g.ellipse(bell.x, bell.y, 2, 1.5, 0, 0, 7); g.fill(); g.fillStyle = '#f3d37a'; g.fillRect(bell.x - 0.8, bell.y - 1, 0.8, 0.5);
    const lap = c(0.35, 0, H); g.fillStyle = '#2a2d34'; g.fillRect(lap.x - 2.2, lap.y - 3.4, 4.4, 3); g.fillStyle = '#8fb4ff'; g.fillRect(lap.x - 1.8, lap.y - 3, 3.6, 2.2); return; }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(p.x, p.y, 7, 2.6, 0, 0, 7); g.fill();
  drawCrisp(g, e.look, getPose('stance'), p.x * Z + r.ox, p.y * Z + r.oy, e.face, SPRITE_SCALE * Z, {}); r.world();
  const hs = SPRITE_SCALE * (e.look.height || 178) / 185; const sh = P(e.x, e.y, 0); const f = e.face; const box = (x0, y, w, h, c) => { g.fillStyle = c; g.fillRect(f > 0 ? x0 : -x0 - w, y, w, h); }; // x0 measured along his facing
  if (e.kind === 'cam') { g.save(); g.translate(sh.x, sh.y - 37 * hs); // ENG camera on the near shoulder, eye at the viewfinder, lens pointing at the ring
    box(-4, -1.5, 11, 5, '#0b0b0d'); box(-4, -1.5, 11, 0.8, '#2a2c33'); box(-2, -3.4, 5, 1.9, '#111215'); // body + handle
    box(7, -1, 3.2, 4, '#16171b'); box(10.2, -0.5, 0.8, 3, '#6a7080'); box(-5.6, 0, 1.6, 2.4, '#1c1d22'); // lens + hood + battery
    box(1, -4.4, 1, 0.9, (Math.floor((r.m && r.m.time || 0) * 0.3 + e.x) % 3) ? '#ff2a2a' : '#5a1010'); g.restore(); } // tally light
  else { const hy = sh.y - 47 * hs; g.fillStyle = '#0c0c0e'; g.fillRect(sh.x - 2.6, hy, 5.2, 0.8); g.fillRect(sh.x + f * 2, hy + 1.4, 1.2, 1.8); } // headset
}
export const NXT_VENUE = { backdrop: nxtBackdrop, floor: nxtFloor, stage: nxtStage, ramp: nxtRamp };
// <<< WWE PACK
