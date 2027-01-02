// >>> WWE PACK
// WWE Pack (DLC) venue 'wm24' — WrestleMania XXIV, Florida Citrus Bowl (today Camping World Stadium), Orlando FL, Sun Mar 30 2008: the open-air
// stadium show (74,635; "The Biggest WrestleMania Under the Sun"). Matched by eye to the owner's reference photos (Hark workspace
// sources/wwe-wrestlemania-24/IMG_2205-2209; never committed) + Wikipedia's set-design notes (steel rig with a tarpaulin roof over the ring
// carrying the lighting and video screens; a steel entrance structure with video screens at the north end; pyro ~10x Raw, fireworks).
// The only image files are pieces of the OFFICIAL WrestleMania XXIV logo (data/packs/wwe/wm24/*.png, see SOURCES.md); the stadium, the white
// and blue tower set, its stacked WRESTLEMANIA signs + sunburst, palms, the purple ramp, the canopy and the fireworks are drawn in code.
// 2008 show: video screens + lamps + pyro, NO LED boards anywhere.
//
// Layout (design units of the static layer; iso(0,0) = (480,300); the stage sits further back than the other venues — render.js puts
// stageGeo at (-19,-19) for this venue — so the ramp is long, IMG_2207). Everything above layer y=0 (dusk sky, upper bowl, the top of the
// set) is baked ONCE into a second "up" canvas (UP units tall), like stadium-riyadh.js.
//   static  backdrop()  dusk sky (indigo -> orange horizon, thin clouds), a line of Florida palms + trees at the open north end, the two-tier
//                       bowl of seated fans with WrestleMania fascia banners, stadium light towers + flags on the rim
//           stage()     the set: wide deck, lower wings + mid blocks + the centre tower (white frames, window grids, lit blue bands, rounded
//                       white roof covers, black truss), the two vertical blue WRESTLEMANIA signs + the orange sunburst, centre bridge +
//                       stairs, palms in front; the frames of the video screens (wing screens, the name marquee)
//           ramp()      long purple ramp: grey deck sloping down to the ring, side skirts printed with gold sunbursts + green palms, lamps
//   frame   Wm24Fx      ONE 256x128 video canvas repainted at ~12 fps (wing screens, marquee, canopy screens: the official logo, the
//                       entrant's name in his colour), the tarpaulin canopy over the ring (baked once: roof with palm print + the official
//                       logo, lamp rig, four lit lattice legs), fireworks over the open stadium + stage pyro on entrances and big moments.
//           light()     dusk: soft sky tint, beams from the light towers + white search lights from the set on big moments
//           wm24Cam     entrance camera: opens wide on the set, tilts down to the wrestler and follows him down the long ramp.
import { cachedImg, seeded, shade } from '../engine/util.js';

export const WM = { logo: 'data/packs/wwe/wm24/wm24-logo.png', word: 'data/packs/wwe/wm24/wm24-word.png', skirt: 'data/packs/wwe/wm24/wm24-skirt.png' };
export const WM24_STAGE = { x: -19, y: -19 }; // render.js stageGeo for this venue (the ramp is long: IMG_2207)
const UP = 330;               // design units baked above the static layer
const BW = 256, BH = 128, FPS = 12;
const SCR = { x: 0, y: 0, w: 128, h: 72 }, MAR = { x: 0, y: 76, w: 256, h: 24 }, CAN = { x: 128, y: 0, w: 128, h: 72 };
const rgba = (hex, a) => { const c = shade(hex || '#888888', 0).slice(1); return `rgba(${parseInt(c.slice(0, 2), 16)},${parseInt(c.slice(2, 4), 16)},${parseInt(c.slice(4, 6), 16)},${a})`; };
const WHITE = '#eef0f4', WSH = '#b8bcc8', BLUE = '#1f3fae', BLUE_L = '#3f7bff', PURPLE = '#4a2588', PURPLE_D = '#2a1454', GOLD = '#ffc23a', ORANGE = '#ff8a1c';

// ============================================================================================ geometry
/** the set, in static-layer design units (shared by the static painters and the per-frame pass) */
function setGeo(r) { const P = r.P.bind(r); const s = WM24_STAGE; const c = { x: s.x - 1.1, y: s.y - 1.1 }, t = { x: 0.7071, y: -0.7071 }, n = { x: 0.7071, y: 0.7071 };
  const W = (u, v, z = 10) => P(c.x + t.x * u + n.x * v, c.y + t.y * u + n.y * v, z); const base = W(0, -2.8).y, cx = W(0, 0).x;
  const deck = [[-12, 3.2], [12, 3.2], [12, -2.8], [-12, -2.8]].map(([u, v]) => ({ x: c.x + t.x * u + n.x * v, y: c.y + t.y * u + n.y * v }));
  const wing = (sg) => ({ x0: sg < 0 ? cx - 214 : cx + 96, x1: sg < 0 ? cx - 96 : cx + 214, y0: base - 150, y1: base });
  const mid = (sg) => ({ x0: sg < 0 ? cx - 100 : cx + 40, x1: sg < 0 ? cx - 40 : cx + 100, y0: base - 206, y1: base - 46 });
  return { c, t, n, cx, base, deck,
    wings: [wing(-1), wing(1)], mids: [mid(-1), mid(1)], tower: { x0: cx - 40, x1: cx + 40, y0: base - 272, y1: base - 46 },
    signs: [{ x0: cx - 24, x1: cx - 3, y0: base - 266, y1: base - 142 }, { x0: cx + 3, x1: cx + 24, y0: base - 266, y1: base - 142 }], sun: { x: cx, y: base - 136, r: 18 },
    screens: [{ x0: cx - 206, x1: cx - 104, y0: base - 74, y1: base - 12 }, { x0: cx + 104, x1: cx + 206, y0: base - 74, y1: base - 12 }],
    marquee: { x0: cx - 82, x1: cx + 82, y0: base - 112, y1: base - 92 }, bridge: { x0: cx - 50, x1: cx + 50, y: base - 50 }, door: { x0: cx - 24, x1: cx + 24, y0: base - 44, y1: base } }; }
/** the canopy over the ring (world units): four legs just outside the barricade at the middle of each side, tarpaulin roof at height H */
function canopyGeo(r) { const R = r.m.ring, G = R.multi ? R.outline : R; const ap = R.apothem || 6; const d = ap + (R.apronW || 0.95) + (R.floorW || 4.6) + 3.2; const dr = ap + (R.apronW || 0.95) + 3.4; const H = 232;
  const dirs = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
  return { d, H, legs: dirs.map(p => ({ x: p.x * d, y: p.y * d })), roof: dirs.map(p => ({ x: p.x * dr, y: p.y * dr })), G }; }

// ============================================================================================ static painters (layer AND up canvas)
let crowdTile = null;
function crowdPattern(b, Z) { if (!crowdTile) { const c = document.createElement('canvas'); c.width = 157; c.height = 61; const g = c.getContext('2d'); const rng = seeded(2408);
    g.fillStyle = '#2a2830'; g.fillRect(0, 0, 157, 61); const body = ['#f2f0ea', '#e6e4de', '#d02a2a', '#1c1c22', '#2a2a32', '#3a62c0', '#f2d24a', '#8a8c94', '#e87a2a', '#1a3a7a', '#f4f4f4', '#3a8a4a'], head = ['#e8c8a8', '#c89878', '#8a5a3a', '#5a3a24', '#d02a2a', '#1c1c22', '#f4f4f4', '#2a4aa0'];
    for (let y = 0; y < 61; y += 5 + (rng() < 0.2 ? 1 : 0)) for (let x = Math.floor(rng() * 3); x < 155; x += 3 + Math.floor(rng() * 3)) { if (rng() < 0.06) continue; g.fillStyle = body[Math.floor(rng() * body.length)]; g.fillRect(x, y + 2, 3, 3); g.fillStyle = head[Math.floor(rng() * head.length)]; g.fillRect(x + 0.5, y, 2, 2); if (rng() < 0.02) { g.fillStyle = '#fffbe8'; g.fillRect(x + 1, y - 1, 1, 1); } }
    crowdTile = c; }
  const p = b.createPattern(crowdTile, 'repeat'); try { p.setTransform(new DOMMatrix().scale(Math.max(0.34, 1 / Z * 1.15))); } catch (e) { } return p; }
/** dusk over Orlando (the show started ~7 p.m. EDT; sunset ~7:45): deep indigo above, purple, an orange-pink glow on the horizon, thin clouds */
function sky(b, LW) { const gr = b.createLinearGradient(0, -UP, 0, 150); gr.addColorStop(0, '#0c1030'); gr.addColorStop(0.42, '#2c2a62'); gr.addColorStop(0.7, '#6a3f7e'); gr.addColorStop(0.86, '#d86a5a'); gr.addColorStop(1, '#ffb26a'); b.fillStyle = gr; b.fillRect(0, -UP, LW, UP + 150);
  const rng = seeded(3032008); for (let i = 0; i < 46; i++) { b.fillStyle = '#f4f2ff'; b.globalAlpha = 0.25 + rng() * 0.45; b.fillRect(Math.round(rng() * LW), Math.round(-UP + rng() * UP * 0.45), 1, 1); }
  for (let i = 0; i < 12; i++) { const x = rng() * LW, y = -UP * (0.05 + rng() * 0.5), w = 60 + rng() * 140, h = 4 + rng() * 6; const cg = b.createLinearGradient(0, y, 0, y + h); const lo = y > -UP * 0.3; cg.addColorStop(0, lo ? 'rgba(255,170,130,0.32)' : 'rgba(150,120,190,0.25)'); cg.addColorStop(1, 'rgba(60,40,90,0)'); b.fillStyle = cg; b.globalAlpha = 1; b.beginPath(); b.ellipse(x, y, w / 2, h, 0, 0, 7); b.fill(); }
  b.globalAlpha = 1; }
function palm(b, x, y, h, lean, col, lw) { b.strokeStyle = shade(col, -0.2); b.lineWidth = lw || Math.max(1, h * 0.035); b.beginPath(); b.moveTo(x, y); b.quadraticCurveTo(x + lean * 0.4, y - h * 0.55, x + lean, y - h); b.stroke(); const tx = x + lean, ty = y - h;
  const L0 = Math.min(34, h * 0.2); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k - 4.5) * 0.36; const L = L0 * (0.8 + (k % 3) * 0.12); const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.45 + L * 0.42; const mx = tx + Math.cos(a) * L * 0.55, my = ty + Math.sin(a) * L * 0.5 - L * 0.08;
    b.strokeStyle = k % 2 ? col : shade(col, 0.18); b.lineWidth = Math.max(0.8, L0 * 0.05); b.beginPath(); b.moveTo(tx, ty); b.quadraticCurveTo(mx, my, ex, ey); b.stroke();
    b.lineWidth = Math.max(0.5, L0 * 0.025); b.beginPath(); for (let q = 1; q < 6; q++) { const t = q / 6; const px = (1 - t) * (1 - t) * tx + 2 * (1 - t) * t * mx + t * t * ex, py = (1 - t) * (1 - t) * ty + 2 * (1 - t) * t * my + t * t * ey; const fl = L0 * 0.16 * (1 - t * 0.5); b.moveTo(px, py); b.lineTo(px - fl * 0.5, py + fl); b.moveTo(px, py); b.lineTo(px + fl * 0.5, py + fl); } b.stroke(); } }
/** the open north end behind the set: a dark line of palms + oaks against the glow (IMG_2206 left edge) */
function treeLine(b, LW) { const rng = seeded(1408); b.fillStyle = '#121626'; b.beginPath(); b.moveTo(0, 150); for (let x = 0; x <= LW; x += 12) b.lineTo(x, 112 + Math.sin(x * 0.05) * 4 + rng() * 8); b.lineTo(LW, 150); b.closePath(); b.fill();
  for (let i = 0; i < 34; i++) palm(b, rng() * LW, 122, 30 + rng() * 34, (rng() - 0.5) * 14, '#0e1220', 1.4); }
/** the two-tier open-air bowl: world-space tiers of seated fans rising away from the floor, a fascia with WrestleMania banners between the
 *  decks, light towers + flags on the rim (IMG_2206-2208) */
function bowl(r, b, A, G) { const P = r.P.bind(r); const Z = r.ZM; const pat = crowdPattern(b, Z); const rows = Math.max(0, Math.min(16, A.crowdRows ?? 12));
  const o0 = (G.apronW || 0.95) + (G.floorW || 4.6) + 1.0 + rows * 0.85, z0 = rows * 3.5; const N = 20; r.wm24Masts = [];
  const quad = (a, c, i, za, zb) => { const j = (i + 1) % a.length; b.beginPath(); let p = P(a[i].x, a[i].y, za); b.moveTo(p.x, p.y); p = P(a[j].x, a[j].y, za); b.lineTo(p.x, p.y); p = P(c[j].x, c[j].y, zb); b.lineTo(p.x, p.y); p = P(c[i].x, c[i].y, zb); b.lineTo(p.x, p.y); b.closePath(); };
  const band = (o1, za, o2, zb, fill) => { const a = G.offset(o1), c = G.offset(o2); for (let i = 0; i < a.length; i++) { const e = G.edges[i]; if (e && e.front) continue; quad(a, c, i, za, zb); b.fillStyle = fill; b.fill(); } };
  let fascia = null;
  for (let k = N - 1; k >= 0; k--) { const oa = o0 + k * 0.9 + (k >= 10 ? 1.4 : 0), za = z0 + k * 4.6 + (k >= 10 ? 16 : 0); band(oa, za, oa + 0.92, za + 4.6, pat); band(oa, za, oa + 0.92, za + 4.6, `rgba(20,18,40,${(0.04 + k / N * 0.3).toFixed(3)})`);
    if (k === 10) fascia = { o: oa - 0.02, za: za - 15, zb: za - 1 }; }
  // fascia between the decks: purple band with the official WrestleMania wordmark on panels, palms between (IMG_2206/2207 banners)
  if (fascia) { const a = G.offset(fascia.o); band(fascia.o - 0.05, fascia.za - 1, fascia.o, fascia.zb + 1, '#1a1a22'); band(fascia.o, fascia.za, fascia.o, fascia.zb, PURPLE);
    const word = cachedImg(WM.word); if (!word) r._wm24Miss = true;
    for (let i = 0; i < a.length; i++) { const e = G.edges[i]; if (e && e.front) continue; const j = (i + 1) % a.length; const L = Math.hypot(a[j].x - a[i].x, a[j].y - a[i].y); const panels = Math.max(1, Math.round(L / 6));
      for (let q = 0; q < panels; q++) { const s0 = (q + 0.12) / panels, s1 = (q + 0.88) / panels; const pA = { x: a[i].x + (a[j].x - a[i].x) * s0, y: a[i].y + (a[j].y - a[i].y) * s0 }, pB = { x: a[i].x + (a[j].x - a[i].x) * s1, y: a[i].y + (a[j].y - a[i].y) * s1 };
        const p0 = P(pA.x, pA.y, fascia.zb - 1), p1 = P(pB.x, pB.y, fascia.zb - 1); const hh = fascia.zb - fascia.za - 2; const Lp = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        b.save(); b.transform((p1.x - p0.x) / Lp, (p1.y - p0.y) / Lp, 0, 1, p0.x, p0.y); b.fillStyle = '#3a1c70'; b.fillRect(0, 0, Lp, hh);
        b.fillStyle = '#2f8a3a'; for (const px of [Lp * 0.06, Lp * 0.94]) { b.fillRect(px - 0.4, hh * 0.35, 0.8, hh * 0.65); b.beginPath(); b.ellipse(px, hh * 0.35, 2.6, 1.2, 0, 0, 7); b.fill(); }
        if (word) { const w = Math.min(Lp * 0.78, (hh - 2) * word.width / word.height), h = w * word.height / word.width; b.imageSmoothingEnabled = true; b.drawImage(word, (Lp - w) / 2, (hh - h) / 2, w, h); b.imageSmoothingEnabled = false; }
        b.restore(); } } }
  // aisles + the rim
  b.strokeStyle = 'rgba(40,36,50,0.5)'; b.lineWidth = 1.1; const a0 = G.offset(o0), a1 = G.offset(o0 + N * 0.9 + 1.4); for (let i = 0; i < a0.length; i++) { const e = G.edges[i]; if (e && e.front) continue; const j = (i + 1) % a0.length;
    for (let s = 0.08; s < 1; s += 0.14) { const p = P(a0[i].x + (a0[j].x - a0[i].x) * s, a0[i].y + (a0[j].y - a0[i].y) * s, z0), q = P(a1[i].x + (a1[j].x - a1[i].x) * s, a1[i].y + (a1[j].y - a1[i].y) * s, z0 + N * 4.6 + 16); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.stroke(); } }
  const oR = o0 + N * 0.9 + 1.4, zR = z0 + N * 4.6 + 16; band(oR, zR, oR + 0.4, zR + 7, '#c9c4bc'); band(oR, zR + 7, oR + 0.45, zR + 8, '#8a867e');
  // light towers on the rim (white truss frame + lamp bank, IMG_2207/2208) + flags
  const rim = G.offset(oR + 0.2); const rng = seeded(88); for (let i = 0; i < rim.length; i++) { const e = G.edges[i]; if (e && e.front) continue; const j = (i + 1) % rim.length;
    for (const s of [0.18, 0.5, 0.82]) { const x = rim[i].x + (rim[j].x - rim[i].x) * s, y = rim[i].y + (rim[j].y - rim[i].y) * s; const p = P(x, y, zR + 8), q = P(x, y, zR + 62);
      b.strokeStyle = '#e6e6ea'; b.lineWidth = 1.1; b.beginPath(); b.moveTo(p.x - 7, p.y); b.lineTo(q.x - 3, q.y); b.moveTo(p.x + 7, p.y); b.lineTo(q.x + 3, q.y); for (let yy = p.y - 8; yy > q.y; yy -= 8) { b.moveTo(p.x - 6, yy); b.lineTo(p.x + 6, yy - 4); } b.stroke();
      b.fillStyle = '#dcdce2'; b.fillRect(q.x - 16, q.y - 11, 32, 12); b.fillStyle = '#fffbe6'; for (let kx = 0; kx < 6; kx++) for (let l = 0; l < 2; l++) b.fillRect(q.x - 15 + kx * 5, q.y - 10 + l * 5.5, 4, 4.5);
      r.wm24Masts.push({ x: q.x, y: q.y - 5 }); }
    for (let s = 0.05; s < 1; s += 0.11) { const x = rim[i].x + (rim[j].x - rim[i].x) * s, y = rim[i].y + (rim[j].y - rim[i].y) * s; const p = P(x, y, zR + 8); b.fillStyle = '#6a6a70'; b.fillRect(p.x - 0.3, p.y - 14, 0.6, 14); b.fillStyle = ['#1f3fae', '#e8e8ee', '#c82a2a', '#1f3fae'][Math.floor(rng() * 4)]; b.fillRect(p.x + 0.3, p.y - 14, 5, 3); } } }
/** the open north end behind the set (no stands there: sky and trees show, IMG_2206) — a clip that excludes it */
function clipOpenEnd(r, b) { const S = setGeo(r); b.beginPath(); b.rect(-200, -UP - 50, 1400, 1000); b.moveTo(S.cx - 236, -UP - 50); b.lineTo(S.cx - 236, S.base + 8); b.lineTo(S.cx + 236, S.base + 8); b.lineTo(S.cx + 236, -UP - 50); b.closePath(); b.clip('evenodd'); }
/** the stadium floor between the north-end set and the ring (the field under the floor seats): no sky may show below the stage */
function field(r, b) { const S = setGeo(r); const q = [[-30, -4], [30, -4], [30, 13], [-30, 13]].map(([u, v]) => r.P(S.c.x + S.t.x * u + S.n.x * v, S.c.y + S.t.y * u + S.n.y * v, 0));
  b.fillStyle = '#1c1c24'; b.beginPath(); q.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.fill(); }
function paintFar(r, b, A, G, LW) { sky(b, LW); treeLine(b, LW); field(r, b); b.save(); clipOpenEnd(r, b); bowl(r, b, A, G); b.restore(); }

/** the set's static parts (the video contents are drawn per frame) */
export function paintSet(r, b, A) { const S = r.wm24 = setGeo(r); const P = r.P.bind(r); const { cx, base } = S;
  // deck (raised black stage with a purple skirt printed with sunbursts + palms, IMG_2206)
  b.fillStyle = '#56565e'; r.poly(b, S.deck, 10); b.fillStyle = 'rgba(0,0,0,0.18)'; for (let k = 1; k < 6; k++) { const a0 = S.deck[3], a1 = S.deck[0]; const p0 = P(a0.x + (a1.x - a0.x) * k / 6, a0.y + (a1.y - a0.y) * k / 6, 10), q0 = P(S.deck[2].x + (S.deck[1].x - S.deck[2].x) * k / 6, S.deck[2].y + (S.deck[1].y - S.deck[2].y) * k / 6, 10); b.fillRect(p0.x, p0.y, q0.x - p0.x, 0.6); } const f0 = P(S.deck[0].x, S.deck[0].y, 10), f1 = P(S.deck[1].x, S.deck[1].y, 10);
  b.fillStyle = PURPLE_D; b.beginPath(); b.moveTo(f0.x, f0.y); b.lineTo(f1.x, f1.y); b.lineTo(f1.x, f1.y + 10); b.lineTo(f0.x, f0.y + 10); b.closePath(); b.fill();
  for (let k = 0; k < 9; k++) { const x = f0.x + (f1.x - f0.x) * (k + 0.5) / 9, y = f0.y + 10; sunburst(b, x, y, 7, 0.9); }
  // rear wall behind everything (the steel structure's back)
  b.fillStyle = '#15161c'; b.fillRect(cx - 206, base - 150, 412, 150);
  const block = (B, roofH, rows, rowTop) => { // white frame, window grids with lit blue bands, rounded white roof cover
    b.fillStyle = WHITE; b.fillRect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0); b.fillStyle = WSH; b.fillRect(B.x1 - 3, B.y0, 3, B.y1 - B.y0);
    for (let i = 0; i < rows; i++) { const y0 = B.y0 + rowTop + i * 24, y1 = y0 + 17; if (y1 > B.y1 - 4) break; b.fillStyle = '#101218'; b.fillRect(B.x0 + 4, y0, B.x1 - B.x0 - 8, y1 - y0);
      b.fillStyle = '#c8ccd8'; for (let x = B.x0 + 7; x < B.x1 - 6; x += 7) b.fillRect(x, y0 + 1, 1.2, y1 - y0 - 2); b.fillRect(B.x0 + 4, y0 + (y1 - y0) / 2, B.x1 - B.x0 - 8, 1);
      b.fillStyle = 'rgba(255,248,220,0.55)'; for (let x = B.x0 + 9; x < B.x1 - 6; x += 14) b.fillRect(x, y0 + 3, 3, 3);
      b.fillStyle = BLUE_L; b.fillRect(B.x0 + 2, y1 + 2, B.x1 - B.x0 - 4, 2.2); b.fillStyle = 'rgba(80,140,255,0.28)'; b.fillRect(B.x0, y1, B.x1 - B.x0, 6); }
    const rg = b.createLinearGradient(0, B.y0 - roofH, 0, B.y0); rg.addColorStop(0, '#ffffff'); rg.addColorStop(1, '#c8ccd6'); b.fillStyle = rg; b.beginPath(); b.moveTo(B.x0 - 4, B.y0); b.quadraticCurveTo(B.x0 - 2, B.y0 - roofH, B.x0 + 14, B.y0 - roofH); b.lineTo(B.x1 - 14, B.y0 - roofH); b.quadraticCurveTo(B.x1 + 2, B.y0 - roofH, B.x1 + 4, B.y0); b.closePath(); b.fill();
    b.strokeStyle = '#2a2c34'; b.lineWidth = 0.7; b.beginPath(); b.moveTo(B.x0 + 6, B.y0 - 2); b.lineTo(B.x1 - 6, B.y0 - 2); b.stroke(); };
  for (const B of S.wings) block(B, 13, 3, 7);
  // wing video screens (frames; the picture is per frame)
  for (const sc of S.screens) { b.fillStyle = '#0a0a0e'; b.fillRect(sc.x0 - 3, sc.y0 - 3, sc.x1 - sc.x0 + 6, sc.y1 - sc.y0 + 6); b.fillStyle = BLUE_L; b.fillRect(sc.x0 - 3, sc.y1 + 3, sc.x1 - sc.x0 + 6, 2); }
  for (const B of S.mids) block(B, 12, 6, 7);
  // columns: white cylinders with blue rings (IMG_2206), at the mid blocks' and the tower's edges
  const col = (x, y0, y1, w = 9) => { const g = b.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, '#c4c8d2'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, '#a8acb8'); b.fillStyle = g; b.fillRect(x - w / 2, y0, w, y1 - y0); b.fillStyle = BLUE; for (let y = y0 + 20; y < y1 - 8; y += 46) b.fillRect(x - w / 2, y, w, 3); };
  for (const B of S.mids) { col(B.x0, B.y0 - 22, base, 8); col(B.x1, B.y0 - 22, base, 8); }
  // tower: white frame + dark grid behind the signs, cap roof with truss
  const T = S.tower; b.fillStyle = '#d8dbe3'; b.fillRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0); b.fillStyle = '#101218'; b.fillRect(T.x0 + 6, T.y0 + 10, T.x1 - T.x0 - 12, T.y1 - T.y0 - 20);
  b.fillStyle = '#c8ccd8'; for (let y = T.y0 + 16; y < T.y1 - 10; y += 9) b.fillRect(T.x0 + 6, y, T.x1 - T.x0 - 12, 1);
  col(T.x0, T.y0 - 6, base, 10); col(T.x1, T.y0 - 6, base, 10);
  b.fillStyle = '#ffffff'; b.beginPath(); b.moveTo(T.x0 - 12, T.y0 - 4); b.lineTo(T.x0 - 2, T.y0 - 18); b.lineTo(T.x1 + 2, T.y0 - 18); b.lineTo(T.x1 + 12, T.y0 - 4); b.closePath(); b.fill(); b.fillStyle = WSH; b.fillRect(T.x0 - 12, T.y0 - 5, T.x1 - T.x0 + 24, 2);
  truss(b, T.x0 - 10, T.y0 - 3, T.x1 - T.x0 + 20); for (const B of S.mids) truss(b, B.x0 + 4, B.y0 + 1, B.x1 - B.x0 - 8); for (const B of S.wings) truss(b, B.x0 + 8, B.y0 + 1, B.x1 - B.x0 - 16);
  // the two vertical blue WRESTLEMANIA signs (white stacked letters, IMG_2205/2206) + the orange sunburst under them
  for (const sg of S.signs) { b.fillStyle = '#0c1a5a'; b.fillRect(sg.x0 - 1.5, sg.y0 - 1.5, sg.x1 - sg.x0 + 3, sg.y1 - sg.y0 + 3); const gg = b.createLinearGradient(sg.x0, 0, sg.x1, 0); gg.addColorStop(0, '#2446c0'); gg.addColorStop(0.5, '#3a5ed8'); gg.addColorStop(1, '#1c36a0'); b.fillStyle = gg; b.fillRect(sg.x0, sg.y0, sg.x1 - sg.x0, sg.y1 - sg.y0);
    b.fillStyle = '#ffffff'; b.fillRect(sg.x0, sg.y0, sg.x1 - sg.x0, 1); b.fillRect(sg.x0, sg.y1 - 1, sg.x1 - sg.x0, 1);
    const L = 'WRESTLEMANIA'; const lh = (sg.y1 - sg.y0 - 6) / L.length; b.font = `900 ${Math.round(lh * 0.95)}px Impact, "Arial Black", sans-serif`; b.textAlign = 'center'; b.textBaseline = 'middle';
    for (let i = 0; i < L.length; i++) { const y = sg.y0 + 3 + lh * (i + 0.5); b.fillStyle = '#0a1440'; b.fillText(L[i], (sg.x0 + sg.x1) / 2 + 0.6, y + 0.6); b.fillStyle = '#ffffff'; b.fillText(L[i], (sg.x0 + sg.x1) / 2, y); } }
  sunburst(b, S.sun.x, S.sun.y, S.sun.r, 1);
  // marquee frame (name board across the tower, IMG_2205), bridge + stairs, the entrance opening
  const M = S.marquee; b.fillStyle = '#c8ccd6'; b.beginPath(); b.ellipse(M.x0, (M.y0 + M.y1) / 2, 8, (M.y1 - M.y0) / 2 + 3, 0, 0, 7); b.ellipse(M.x1, (M.y0 + M.y1) / 2, 8, (M.y1 - M.y0) / 2 + 3, 0, 0, 7); b.fill(); b.fillStyle = '#0a0a0e'; b.fillRect(M.x0 - 2, M.y0 - 3, M.x1 - M.x0 + 4, M.y1 - M.y0 + 6);
  const Br = S.bridge; b.fillStyle = '#2a2c34'; b.fillRect(Br.x0, Br.y - 6, Br.x1 - Br.x0, 6); b.fillStyle = '#8a8e98'; b.fillRect(Br.x0, Br.y - 7, Br.x1 - Br.x0, 1.2);
  for (const sg of [-1, 1]) { b.fillStyle = '#4a4c56'; b.beginPath(); b.moveTo(cx + sg * 26, Br.y); b.lineTo(cx + sg * 50, Br.y); b.lineTo(cx + sg * 72, base); b.lineTo(cx + sg * 48, base); b.closePath(); b.fill(); b.strokeStyle = '#6a6e78'; b.lineWidth = 0.5; for (let k = 1; k < 9; k++) { const y = Br.y + (base - Br.y) * k / 9, x0 = cx + sg * (26 + 22 * k / 9); b.beginPath(); b.moveTo(x0, y); b.lineTo(x0 + sg * 24, y); b.stroke(); } }
  const D = S.door; const dg = b.createLinearGradient(0, D.y0, 0, D.y1); dg.addColorStop(0, '#0a0a10'); dg.addColorStop(1, '#2a2a48'); b.fillStyle = dg; b.fillRect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0); b.fillStyle = 'rgba(200,220,255,0.35)'; b.fillRect(cx - 1, D.y0 + 4, 2, D.y1 - D.y0 - 4);
  // lamp rows along the roofs (white par cans)
  b.fillStyle = '#fffdf0'; for (const B of [...S.wings, ...S.mids]) for (let x = B.x0 + 10; x < B.x1 - 8; x += 11) { b.beginPath(); b.arc(x, B.y0 + 6, 1.4, 0, 7); b.fill(); }
  // palms in front of the set (3 front-left, 2 right, IMG_2206; both sides at night IMG_2205)
  const rng = seeded(24); for (const [x, h, l] of [[cx - 140, 160, -5], [cx - 124, 184, 3], [cx - 108, 150, 8], [cx + 120, 158, -6], [cx + 140, 178, 5], [cx - 232, 132, 5], [cx + 236, 136, -5]]) palm(b, x, base + 6, h * (0.92 + rng() * 0.1), l, '#2a4a26', 2);
  // crowd keep-out: no fan sprites in front of the set (arena-tex seats())
  r.stageRect = { x0: cx - 250, x1: cx + 250, y0: -9999, y1: base + 70 }; r.stageScreen = null; }
function truss(b, x, y, w) { b.strokeStyle = '#1a1b22'; b.lineWidth = 1; b.beginPath(); b.moveTo(x, y - 6); b.lineTo(x + w, y - 6); b.moveTo(x, y - 1); b.lineTo(x + w, y - 1); for (let k = x; k < x + w; k += 5) { b.moveTo(k, y - 6); b.lineTo(k + 5, y - 1); } b.stroke(); }
/** a half sun with rays (the set's and the ramp's printed sunburst) */
function sunburst(b, x, y, R, a = 1) { b.save(); b.globalAlpha = a; b.fillStyle = GOLD; for (let k = 0; k <= 16; k++) { const ang = Math.PI + k / 16 * Math.PI; const w = 0.07; b.beginPath(); b.moveTo(x + Math.cos(ang - w) * R * 0.9, y + Math.sin(ang - w) * R * 0.9); b.lineTo(x + Math.cos(ang) * R * (k % 2 ? 1.55 : 1.85), y + Math.sin(ang) * R * (k % 2 ? 1.55 : 1.85)); b.lineTo(x + Math.cos(ang + w) * R * 0.9, y + Math.sin(ang + w) * R * 0.9); b.closePath(); b.fill(); }
  const sg = b.createRadialGradient(x, y - R * 0.3, 1, x, y, R); sg.addColorStop(0, '#ffe27a'); sg.addColorStop(1, ORANGE); b.fillStyle = sg; b.beginPath(); b.arc(x, y, R, Math.PI, 0); b.closePath(); b.fill(); b.restore(); }
export function stadiumBackdrop(r, b, A, G, LW, LH) { paintFar(r, b, A, G, LW); }
export function stadiumStage(r, b, A, R) { paintSet(r, b, A); }
/** the long purple ramp (IMG_2206/2207): grey deck sloping from the stage (z 10) to the ring (z 4), purple side skirts printed with gold
 *  sunbursts + green palms, a row of white lamps along both edges, the official wordmark printed near the stage end */
export function stadiumRamp(r, b, A, R) { const s = r.stageGeo, P = r.P.bind(r), v = R.verts[0]; const k = 0.78;
  const top = { x: s.x + 1.7, y: s.y + 1.7 }, end = { x: v.x - 3.4, y: v.y - 3.4 }; const L = (p, sg) => ({ x: p.x + sg * k, y: p.y - sg * k }); // perpendicular (t = (1,-1)/√2)
  const ra = L(top, -1), rb = L(top, 1), re = L(end, 1), rf = L(end, -1); const Zt = 10, Ze = 4;
  const side = (m0, m1, z0, z1, dark) => { const a0 = P(m0.x, m0.y, z0), a1 = P(m1.x, m1.y, z1), a2 = P(m1.x, m1.y, 0), a3 = P(m0.x, m0.y, 0); b.fillStyle = dark ? '#4a2a94' : '#6a3cc0'; b.beginPath(); b.moveTo(a0.x, a0.y); b.lineTo(a1.x, a1.y); b.lineTo(a2.x, a2.y); b.lineTo(a3.x, a3.y); b.closePath(); b.fill();
    const n = Math.max(2, Math.round(Math.hypot(m1.x - m0.x, m1.y - m0.y) / 1.6)); for (let i = 0; i < n; i++) { const t0 = (i + 0.5) / n; const x = m0.x + (m1.x - m0.x) * t0, y = m0.y + (m1.y - m0.y) * t0, z = z0 + (z1 - z0) * t0; const p = P(x, y, 0), q = P(x, y, z); const hgt = p.y - q.y;
      if (i % 2) sunburst(b, p.x, p.y - 0.5, hgt * 0.42, 0.9); else { b.fillStyle = '#2f9a3a'; b.fillRect(p.x - 0.3, p.y - hgt * 0.7, 0.6, hgt * 0.7); b.beginPath(); b.ellipse(p.x, p.y - hgt * 0.72, hgt * 0.38, hgt * 0.16, 0, 0, 7); b.fill(); } } };
  side(ra, rf, Zt, Ze, false); side(rb, re, Zt, Ze, true);
  const d0 = P(ra.x, ra.y, Zt), d1 = P(rb.x, rb.y, Zt), d2 = P(re.x, re.y, Ze), d3 = P(rf.x, rf.y, Ze); b.fillStyle = '#5c5c68'; b.beginPath(); b.moveTo(d0.x, d0.y); b.lineTo(d1.x, d1.y); b.lineTo(d2.x, d2.y); b.lineTo(d3.x, d3.y); b.closePath(); b.fill();
  b.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 1; i < 18; i++) { const t0 = i / 18; const p = { x: d0.x + (d3.x - d0.x) * t0, y: d0.y + (d3.y - d0.y) * t0 }, q = { x: d1.x + (d2.x - d1.x) * t0, y: d1.y + (d2.y - d1.y) * t0 }; b.fillRect(Math.min(p.x, q.x), p.y, Math.abs(q.x - p.x), 0.5); }
  // purple side bands on the deck (the skirts hardly show from the hard camera's diagonal): printed gold sunbursts + green palms along them
  for (const sg of [-1, 1]) { const o0 = sg * k, o1 = sg * k * 0.55; const q = (p, o, z) => P(p.x + o, p.y - o, z); const c0 = q(top, o0, Zt), c1 = q(top, o1, Zt), c2 = q(end, o1, Ze), c3 = q(end, o0, Ze);
    b.fillStyle = sg < 0 ? '#6a3cc0' : '#5a30aa'; b.beginPath(); b.moveTo(c0.x, c0.y); b.lineTo(c1.x, c1.y); b.lineTo(c2.x, c2.y); b.lineTo(c3.x, c3.y); b.closePath(); b.fill();
    const n = 9; for (let i = 0; i < n; i++) { const t0 = (i + 0.5) / n; const mid = { x: top.x + (end.x - top.x) * t0, y: top.y + (end.y - top.y) * t0 }; const p = q(mid, (o0 + o1) / 2, Zt + (Ze - Zt) * t0); const w = Math.abs(c1.x - c0.x);
      if (i % 2) sunburst(b, p.x, p.y + w * 0.2, w * 0.28, 0.95); else { b.fillStyle = '#35a844'; b.beginPath(); b.ellipse(p.x, p.y, w * 0.34, w * 0.14, 0, 0, 7); b.fill(); b.fillRect(p.x - 0.3, p.y, 0.6, w * 0.3); } } }
  for (const [m0, m1] of [[ra, rf], [rb, re]]) { const n = 26; for (let i = 0; i <= n; i++) { const t0 = i / n; const p = P(m0.x + (m1.x - m0.x) * t0, m0.y + (m1.y - m0.y) * t0, Zt + (Ze - Zt) * t0 + 0.6); b.fillStyle = 'rgba(255,250,220,0.35)'; b.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4); b.fillStyle = '#fffbe8'; b.fillRect(p.x - 0.5, p.y - 0.5, 1, 1); } }
  const word = cachedImg(WM.word); if (word && word.width) { const mx = top.x + (end.x - top.x) * 0.22, my = top.y + (end.y - top.y) * 0.22; const c0 = P(mx, my, Zt - 1.2); b.save(); r.ST(b, 11, 5.5, -11, 5.5, c0.x, c0.y); b.rotate(Math.PI / 4); const Lw = 1.8 * k * 1.9; const sc = Lw / word.width; b.globalAlpha = 0.85; b.imageSmoothingEnabled = true; b.drawImage(word, -word.width * sc / 2, -word.height * sc / 2, word.width * sc, word.height * sc); b.restore(); } else r._wm24Miss = true; }

// ============================================================================================ per frame
export class Wm24Fx {
  constructor(A) { this.A = A; this.c = document.createElement('canvas'); this.c.width = BW; this.c.height = BH; this.g = this.c.getContext('2d'); this.acc = 1; this.t = -1; this.fw = []; this.hit = 0; this.beam = 0; this.entKey = ''; this.up = null; this.upKey = null; this.can = null; }
  buildUp(r) { const Z = r.ZM, LW = 960; const c = document.createElement('canvas'); c.width = Math.ceil(LW * Z); c.height = Math.ceil(UP * Z); const b = c.getContext('2d'); b.imageSmoothingEnabled = false; b.setTransform(Z, 0, 0, Z, 0, UP * Z);
    const R = r.m.ring, G = R.multi ? R.outline : R; const masts = r.wm24Masts; paintFar(r, b, this.A, G, LW); if (masts && masts.length) r.wm24Masts = masts; paintSet(r, b, this.A); this.up = c; this.upKey = r.bg; }
  /** the canopy (roof, lamp rig, legs) baked once into its own sprite in world space; blitted once a frame */
  buildCanopy(r) { const Z = r.ZM; const C = r.wm24C = canopyGeo(r); const P = r.P.bind(r); const pts = C.roof.map(p => P(p.x, p.y, C.H)); const lg = C.legs.map(p => P(p.x, p.y, 0));
    const x0 = Math.min(...pts.map(p => p.x), ...lg.map(p => p.x)) - 14, x1 = Math.max(...pts.map(p => p.x), ...lg.map(p => p.x)) + 14, y0 = Math.min(...pts.map(p => p.y)) - 34, y1 = Math.max(...lg.map(p => p.y)) + 4;
    const c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * Z); c.height = Math.ceil((y1 - y0) * Z); const b = c.getContext('2d'); b.setTransform(Z, 0, 0, Z, -x0 * Z, -y0 * Z); b.imageSmoothingEnabled = true;
    // legs: lattice truss columns flaring out at the foot, wrapped in strings of white bulbs (IMG_2207)
    const legOrder = C.legs.map((p, i) => i).sort((i, j) => (C.legs[i].x + C.legs[i].y) - (C.legs[j].x + C.legs[j].y));
    for (const i of legOrder) { const L = C.legs[i]; const foot = P(L.x, L.y, 0), top = P(C.roof[i].x * 0.98, C.roof[i].y * 0.98, C.H - 4); const front = (L.x + L.y) > 0; b.globalAlpha = front ? 0.55 : 1;
      const wb = 5, wt = 3.2; const ctl = { x: foot.x + (top.x - foot.x) * 0.05, y: foot.y + (top.y - foot.y) * 0.55 }; const at = t0 => ({ x: (1 - t0) * (1 - t0) * foot.x + 2 * (1 - t0) * t0 * ctl.x + t0 * t0 * top.x, y: (1 - t0) * (1 - t0) * foot.y + 2 * (1 - t0) * t0 * ctl.y + t0 * t0 * top.y });
      const n = 36; b.strokeStyle = '#2c2e38'; b.lineWidth = 1.2; for (const sx of [-1, 1]) { b.beginPath(); for (let k = 0; k <= n; k++) { const t0 = k / n, p = at(t0), w = wb + (wt - wb) * t0; k ? b.lineTo(p.x + sx * w, p.y) : b.moveTo(p.x + sx * w, p.y); } b.stroke(); }
      b.lineWidth = 0.5; b.beginPath(); for (let k = 0; k < n; k++) { const p = at(k / n), q = at((k + 1) / n); const w0 = wb + (wt - wb) * k / n, w1 = wb + (wt - wb) * (k + 1) / n; b.moveTo(p.x - w0, p.y); b.lineTo(q.x + w1, q.y); } b.stroke();
      for (let k = 0; k < 70; k++) { const t0 = k / 70, p = at(t0); const w = wb + (wt - wb) * t0; for (const sx of [-1, 1]) { b.fillStyle = 'rgba(255,240,210,0.4)'; b.fillRect(p.x + sx * w - 1.5, p.y - 1.5, 3, 3); b.fillStyle = '#fffaf0'; b.fillRect(p.x + sx * w - 0.7, p.y - 0.7, 1.4, 1.4); } }
      b.globalAlpha = 1; }
    // lamp rig under the roof rim: a box truss following the roof edge with a row of par cans
    const rim = C.roof.map(p => P(p.x * 0.97, p.y * 0.97, C.H - 10)); b.strokeStyle = '#2a2c34'; b.lineWidth = 1.2; b.beginPath(); rim.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.stroke();
    for (let i = 0; i < 4; i++) { const a = rim[i], q = rim[(i + 1) % 4]; for (let k = 1; k < 14; k++) { const x = a.x + (q.x - a.x) * k / 14, y = a.y + (q.y - a.y) * k / 14; b.fillStyle = '#18181e'; b.fillRect(x - 1.4, y, 2.8, 3); b.fillStyle = '#fffbe8'; b.beginPath(); b.arc(x, y + 3, 1, 0, 7); b.fill(); } }
    // the tarpaulin roof: a low dome (cream tarp printed with green palm fronds, the official logo in the middle), a white valance round the edge
    const cen = P(0, 0, C.H + 16); const rp = C.roof.map(p => P(p.x, p.y, C.H));
    b.fillStyle = '#f2ead6'; b.beginPath(); b.moveTo(rp[0].x, rp[0].y); for (let i = 0; i < 4; i++) { const a = rp[i], q = rp[(i + 1) % 4]; const mx = (a.x + q.x) / 2 - (cen.x - (a.x + q.x) / 2) * 0.12, my = (a.y + q.y) / 2 - (cen.y - (a.y + q.y) / 2) * 0.22 - 4; b.quadraticCurveTo(mx, my, q.x, q.y); } b.closePath(); b.fill();
    b.save(); b.clip(); const sh = b.createRadialGradient(cen.x - 20, cen.y - 8, 4, cen.x, cen.y, 150); sh.addColorStop(0, 'rgba(255,255,255,0.35)'); sh.addColorStop(0.6, 'rgba(255,220,170,0)'); sh.addColorStop(1, 'rgba(90,60,60,0.35)'); b.fillStyle = sh; b.fillRect(cen.x - 220, cen.y - 120, 440, 240);
    const rng = seeded(324); const rw = (rp[0].x - rp[1].x) / 2; // printed sun rays fanning from the centre + palm fronds reaching in from the corners (IMG_2207)
    b.fillStyle = 'rgba(255,196,80,0.35)'; for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; b.beginPath(); b.moveTo(cen.x, cen.y); b.lineTo(cen.x + Math.cos(a - 0.06) * rw * 1.2, cen.y + Math.sin(a - 0.06) * rw * 0.6); b.lineTo(cen.x + Math.cos(a + 0.06) * rw * 1.2, cen.y + Math.sin(a + 0.06) * rw * 0.6); b.closePath(); b.fill(); }
    for (const [fx, fy, dir] of [[rp[0].x, rp[3].y + 6, Math.PI * 0.82], [rp[1].x, rp[2].y + 6, Math.PI * 0.18], [rp[1].x + 8, rp[1].y - 6, -Math.PI * 0.2], [rp[0].x - 8, rp[0].y - 6, -Math.PI * 0.8]]) for (let f = 0; f < 7; f++) { const a = dir + (f - 3) * 0.2 + (rng() - 0.5) * 0.08, L = rw * (0.42 + rng() * 0.16); const ex = fx + Math.cos(a) * L, ey = fy + Math.sin(a) * L * 0.5;
      b.strokeStyle = 'rgba(30,96,40,0.85)'; b.lineWidth = 1.6; b.beginPath(); b.moveTo(fx, fy); b.lineTo(ex, ey); b.stroke(); b.lineWidth = 0.9; b.beginPath(); for (let q = 1; q < 9; q++) { const t = q / 9, px = fx + (ex - fx) * t, py = fy + (ey - fy) * t, fl = 7 * (1 - t * 0.6); b.moveTo(px, py); b.lineTo(px + Math.cos(a + 0.9) * fl, py + Math.sin(a + 0.9) * fl * 0.5 + 1.5); b.moveTo(px, py); b.lineTo(px + Math.cos(a - 0.9) * fl, py + Math.sin(a - 0.9) * fl * 0.5 + 1.5); } b.stroke(); }
    const lg2 = cachedImg(WM.logo); if (lg2 && lg2.width) { const w = Math.min(150, (rp[0].x - rp[1].x) * 0.62), h = w * lg2.height / lg2.width; b.drawImage(lg2, cen.x - w / 2, cen.y - h * 0.5 / 2 - 2, w, h * 0.5); } else r._wm24Miss = true;
    b.restore();
    b.strokeStyle = '#ffffff'; b.lineWidth = 2.2; b.beginPath(); b.moveTo(rp[0].x, rp[0].y); for (let i = 0; i < 4; i++) { const a = rp[i], q = rp[(i + 1) % 4]; const mx = (a.x + q.x) / 2 - (cen.x - (a.x + q.x) / 2) * 0.12, my = (a.y + q.y) / 2 - (cen.y - (a.y + q.y) / 2) * 0.22 - 4; b.quadraticCurveTo(mx, my, q.x, q.y); } b.stroke();
    // valance along the front edges (seen from the camera): a white skirt hanging below the rim
    { const a = rp[0], q = rp[1]; b.fillStyle = '#d8d2c2'; b.beginPath(); b.moveTo(a.x, a.y); b.lineTo(q.x, q.y); b.lineTo(q.x, q.y + 6); b.lineTo(a.x, a.y + 6); b.closePath(); b.fill(); b.fillStyle = '#a8a088'; b.fillRect(Math.min(a.x, q.x), a.y + 5, Math.abs(q.x - a.x), 1); }
    this.can = { c, x0, y0 }; this.canKey = r.bg;
    // the two video screens hung under the front rim (their picture is the shared video canvas)
    const fr = P(C.roof[0].x * 0.5 + C.roof[1].x * 0.5, C.roof[0].y * 0.5 + C.roof[1].y * 0.5, C.H); this.canScr = [-1, 1].map(sg => ({ x0: fr.x + sg * 56 - 27, x1: fr.x + sg * 56 + 27, y0: fr.y + 12, y1: fr.y + 42 })); }
  onBig(r, kind, col) { if (kind === 'win') { this.show(r, 18, GOLD, 5); this.stagePyro(r, GOLD); this.beam = 6; } else { this.show(r, 3, col); this.stagePyro(r, col); this.hit = 1; this.beam = 2.5; } }
  onRumble(r, e) { if (e.kind === 'entry') { this.onBig(r, 'entry', e.color); this.entry = { name: e.name, n: e.n, c: e.color || GOLD, t: 0 }; } else if (e.kind === 'win') this.onBig(r, 'win'); else if (e.kind === 'allin') this.show(r, 4, '#ffffff'); }
  /** fireworks over the open stadium (the real ones went up from boats on the lake): n bursts over `over` seconds */
  show(r, n, col, over = 1.6) { for (let i = 0; i < n; i++) this.fw.push({ d: Math.random() * over, x: 480 + (Math.random() - 0.5) * 820, y: -UP * 0.8 + Math.random() * UP * 0.5, c: Math.random() < 0.5 ? col || GOLD : ['#ffd23c', '#ffffff', '#4a7bff', '#ff5a3a', '#c05aff'][Math.floor(Math.random() * 5)], p: null, t: 0 }); }
  stagePyro(r, col) { const S = r.wm24; if (!S) return; for (const B of [...S.wings, ...S.mids]) for (const x of [B.x0 + 8, B.x1 - 8]) this.fw.push({ d: 0, jet: true, x, y: B.y0 - 14, c: col || ORANGE, t: 0 }); for (let k = -3; k <= 3; k++) this.fw.push({ d: 0.12 + Math.abs(k) * 0.07, jet: true, x: S.cx + k * 42, y: S.base + 2, c: '#ffd9a0', t: 0, low: true }); }
  update(r, dt, time, cheer) { dt = Math.min(dt || 0, 0.1); this.hit = Math.max(0, this.hit - dt); this.beam = Math.max(0, this.beam - dt); if (this.entry) { this.entry.t += dt; if (this.entry.t > 6) this.entry = null; }
    if (r._wm24Miss && cachedImg(WM.word) && cachedImg(WM.logo)) { r._wm24Miss = false; this.up = null; this.can = null; const m0 = r.m; setTimeout(() => r.m === m0 && r.buildLayers(), 30); } // the banner/ramp/roof art waited on a logo file
    const pl = r.plate; const key = pl && pl.names ? pl.names.join('&') : ''; if (key && key !== this.entKey) { const col = (r.spot && r.spot.c) || GOLD; this.stagePyro(r, col); this.show(r, 4, col); this.beam = 3; } this.entKey = key;
    if (r.m && r.m.result && !this.won) { this.won = true; if (!r.m.rm) this.onBig(r, 'win'); } // the finish: the big fireworks show over the stadium
    if (cheer && Math.random() < dt * 0.5) this.show(r, 1, GOLD);
    for (const f of this.fw) { if (f.d > 0) { f.d -= dt; continue; } f.t += dt; if (!f.jet && !f.p) { f.p = []; const n = 56; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * 0.2, v = 52 + Math.random() * 30; f.p.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8 }); } }
      if (f.p) for (const q of f.p) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 26 * dt; q.vx *= 1 - dt * 0.9; q.vy *= 1 - dt * 0.5; } }
    this.fw = this.fw.filter(f => f.d > 0 || f.t < (f.jet ? 1.1 : 2.0));
    this.acc += dt; if (this.acc < 1 / FPS && this.t >= 0) return; this.acc = 0; this.t = time || 0; this.paint(r, cheer); }
  small(img, mw, mh) { const k = (img.src || '') + '|' + Math.round(mw) + 'x' + Math.round(mh); this.sm = this.sm || new Map(); let c = this.sm.get(k); if (c) return c; const s = Math.min(mw / img.width, mh / img.height);
    c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s)); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(img, 0, 0, c.width, c.height); this.sm.set(k, c); return c; }
  /** the 2008 video picture (~12 fps): a blue-purple sunburst field with the official logo; the entrant's name in his colour during entrances */
  paint(r, cheer) { const g = this.g, T = this.t; const logo = cachedImg(WM.logo), word = cachedImg(WM.word);
    if (!this.bgPic) { const c = document.createElement('canvas'); c.width = BW; c.height = BH; const q = c.getContext('2d'); for (const R of [SCR, CAN, MAR]) { const gr = q.createLinearGradient(0, R.y, 0, R.y + R.h); gr.addColorStop(0, '#2a3ab8'); gr.addColorStop(1, '#4a1e86'); q.fillStyle = gr; q.fillRect(R.x, R.y, R.w, R.h);
        q.fillStyle = 'rgba(255,200,80,0.18)'; const cx = R.x + R.w / 2, cy = R.y + R.h * 0.9; for (let k = 0; k < 18; k++) { const a = Math.PI + k / 17 * Math.PI; q.beginPath(); q.moveTo(cx, cy); q.lineTo(cx + Math.cos(a - 0.05) * R.w, cy + Math.sin(a - 0.05) * R.w); q.lineTo(cx + Math.cos(a + 0.05) * R.w, cy + Math.sin(a + 0.05) * R.w); q.closePath(); q.fill(); } } this.bgPic = c; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(this.bgPic, 0, 0);
    const put = (img, cx, cy, mw, mh, a = 1) => { if (!img || !img.width) return; const sm = this.small(img, mw, mh); g.globalAlpha = a; g.drawImage(sm, Math.round(cx - sm.width / 2), Math.round(cy - sm.height / 2)); g.globalAlpha = 1; };
    const E = this.entry, pl = r.plate; const name = pl && pl.names && pl.names.length ? pl.names.join(' & ') : E && E.t < 4 ? E.name : ''; const col = (r.spot && r.spot.c) || (E && E.c) || GOLD;
    const nameIn = (R, fs) => { const t = name.toUpperCase(); g.font = `italic 900 ${fs}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(t).width; const sx = Math.min(1, (R.w - 8) / tw); g.save(); g.translate(R.x + R.w / 2, R.y + R.h / 2); g.scale(sx, 1); g.fillStyle = '#000'; g.fillText(t, 1, 1); g.fillStyle = '#fff'; g.fillText(t, 0, 0); g.restore(); };
    for (const R of [SCR, CAN]) { if (name) { g.fillStyle = rgba(col, 0.5); g.fillRect(R.x, R.y + R.h * 0.62, R.w, R.h * 0.3); put(logo, R.x + R.w / 2, R.y + R.h * 0.32, R.w * 0.5, R.h * 0.5); nameIn({ x: R.x, y: R.y + R.h * 0.62, w: R.w, h: R.h * 0.3 }, Math.round(R.h * 0.2)); }
      else put(logo, R.x + R.w / 2, R.y + R.h / 2, R.w * 0.86, R.h * 0.86, 0.92 + 0.08 * Math.sin(T * 2.2)); }
    { const R = MAR; if (name) { g.fillStyle = '#0a0a12'; g.fillRect(R.x, R.y, R.w, R.h); nameIn(R, Math.round(R.h * 0.72)); g.fillStyle = col; g.fillRect(R.x, R.y, R.w, 1.5); g.fillRect(R.x, R.y + R.h - 1.5, R.w, 1.5); } else put(word, R.x + R.w / 2, R.y + R.h / 2, R.w * 0.9, R.h * 0.9); }
    if ((cheer && Math.floor(T * 10) % 2) || this.hit > 0.7) { g.fillStyle = 'rgba(255,245,220,0.3)'; g.fillRect(0, 0, BW, BH); }
    g.globalAlpha = 0.16; g.fillStyle = '#000'; for (let y = 1; y < BH; y += 2) g.fillRect(0, y, BW, 1); g.globalAlpha = 1; } // a soft 2008 video-wall scan
  /** draw the set's live surfaces + the canopy (after the crowd layer, before the wrestlers) */
  drawSet(r, g, G, dt) { const S = r.wm24; if (!S) return; const Z = r.ZM;
    if (!this.up || this.upKey !== r.bg) this.buildUp(r);
    g.setTransform(1, 0, 0, 1, 0, 0); { const top = r.oy - Math.round(UP * Z), y1 = Math.min(this.up.height, -top + g.canvas.height); if (y1 > 0) g.drawImage(this.up, 0, 0, this.up.width, y1, r.ox, top, this.up.width, y1); } r.world();
    g.imageSmoothingEnabled = true; const win = (R, D) => g.drawImage(this.c, R.x, R.y, R.w, R.h, D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0);
    for (const sc of S.screens) win(SCR, sc); win(MAR, S.marquee); g.imageSmoothingEnabled = false;
    // fireworks + stage jets (additive), over the set and the sky
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const f of this.fw) { if (f.d > 0) continue; const a = Math.max(0, 1 - f.t / (f.jet ? 1.1 : 2.0));
      if (f.jet) { const hgt = (f.low ? 60 : 96) * Math.min(1, f.t * 5) * (1 - Math.max(0, f.t - 0.6) * 1.6); const gr = g.createLinearGradient(0, f.y - hgt, 0, f.y); gr.addColorStop(0, rgba(f.c, 0)); gr.addColorStop(0.5, rgba(f.c, 0.6 * a)); gr.addColorStop(1, rgba('#ffffff', 0.85 * a)); g.fillStyle = gr; g.beginPath(); g.moveTo(f.x - 2, f.y); g.lineTo(f.x - 8, f.y - hgt * 0.6); g.lineTo(f.x, f.y - hgt); g.lineTo(f.x + 8, f.y - hgt * 0.6); g.lineTo(f.x + 2, f.y); g.closePath(); g.fill(); continue; }
      if (f.t < 0.35) { g.fillStyle = rgba('#fff0c0', 0.8); g.fillRect(f.x - 0.6, f.y + (0.35 - f.t) * 160, 1.2, 8); continue; }
      g.fillStyle = rgba(f.c, a); for (const q of f.p) { g.fillRect(q.x - 2, q.y - 2, 4, 4); g.fillRect(q.x - q.vx * 0.05 - 1.2, q.y - q.vy * 0.05 - 1.2, 2.4, 2.4); g.fillRect(q.x - q.vx * 0.1 - 0.8, q.y - q.vy * 0.1 - 0.8, 1.6, 1.6); } g.fillStyle = rgba('#ffffff', a * 0.8); for (let i = 0; i < f.p.length; i += 4) { const q = f.p[i]; g.fillRect(q.x - 0.6, q.y - 0.6, 1.2, 1.2); }
      if (f.t < 0.8) { const gl = g.createRadialGradient(f.x, f.y, 1, f.x, f.y, 70); gl.addColorStop(0, rgba(f.c, 0.5 * (1 - f.t * 1.25))); gl.addColorStop(1, rgba(f.c, 0)); g.fillStyle = gl; g.fillRect(f.x - 70, f.y - 70, 140, 140); } }
    g.restore(); r.world();
    // the canopy over the ring: one blit of the baked sprite, then its two hung screens (live picture)
    if (!this.can || this.canKey !== r.bg) this.buildCanopy(r);
    const cn = this.can; const ent = !!(r.plate && r.spot && (r.spot.z || 0) >= 6); this.canA = Math.max(0.1, Math.min(1, (this.canA ?? 1) + (ent ? -1 : 1) * (dt || 0.016) * 3)); // the entrance shot looks under the canopy at the set: fade it
    g.setTransform(1, 0, 0, 1, 0, 0); const sx = Math.round(cn.x0 * Z + r.ox), sy = Math.round(cn.y0 * Z + r.oy); if (sy < g.canvas.height && sy + cn.c.height > 0) { g.globalAlpha = this.canA; g.drawImage(cn.c, sx, sy); g.globalAlpha = 1; } r.world();
    g.imageSmoothingEnabled = true; g.globalAlpha = this.canA; for (const D of this.canScr) { g.fillStyle = '#0a0a0e'; g.fillRect(D.x0 - 2, D.y0 - 2, D.x1 - D.x0 + 4, D.y1 - D.y0 + 4); g.fillStyle = '#3a3c46'; g.fillRect((D.x0 + D.x1) / 2 - 8, D.y0 - 10, 1, 8); g.fillRect((D.x0 + D.x1) / 2 + 8, D.y0 - 10, 1, 8); win(CAN, D); } g.globalAlpha = 1; g.imageSmoothingEnabled = false; }
  /** dusk outdoor light: beams from the light towers + white search lights from the set top on big moments (no full-screen gradients) */
  light(r, g, A, m, cheer, W, H) { g.setTransform(1, 0, 0, 1, 0, 0); const t = (m && m.time) || 0; const Z = r.ZM;
    g.save(); g.globalCompositeOperation = 'lighter';
    if (!this.beamSpr) { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const q = c.getContext('2d'); const gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,250,230,0.5)'); gr.addColorStop(1, 'rgba(255,250,230,0)'); q.fillStyle = gr; q.beginPath(); q.moveTo(15, 0); q.lineTo(17, 0); q.lineTo(32, 128); q.lineTo(0, 128); q.closePath(); q.fill(); this.beamSpr = c; }
    g.imageSmoothingEnabled = true;
    if (this.beam > 0 || cheer) { const S = r.wm24; g.globalAlpha = 0.2; const srcs = (r.wm24Masts || []).slice(0, 6); if (S) for (const B of S.mids) srcs.push({ x: (B.x0 + B.x1) / 2, y: B.y0 - 30, up: true });
      srcs.forEach((p, i) => { const sx = p.x * Z + r.ox, sy = p.y * Z + r.oy; let tgt; if (p.up) tgt = { x: sx + Math.sin(t * 0.7 + i) * W * 0.4, y: sy - H * 1.2 }; else tgt = r.PX(Math.sin(t * 0.3 + i * 1.7) * 5, Math.cos(t * 0.25 + i) * 5, 0); const L = Math.hypot(tgt.x - sx, tgt.y - sy) || 1;
        g.save(); g.translate(sx, sy); g.rotate(Math.atan2(tgt.y - sy, tgt.x - sx) - Math.PI / 2); g.drawImage(this.beamSpr, -W * 0.04, 0, W * 0.08, L); g.restore(); }); g.globalAlpha = 1; }
    g.imageSmoothingEnabled = false; g.restore(); }
}
/** entrance camera (pre-match entrances): opens wide on the set, tilts down to the wrestler on the stage and follows him down the long ramp */
export function wm24Cam(r) { const S = r.wm24; if (!S || !r.plate || !r.spot) return null; const s = r.spot; const p = r.P(s.x, s.y, s.z || 0);
  const onStage = (s.z || 0) >= 9 && Math.hypot(s.x - r.stageGeo.x, s.y - r.stageGeo.y) < 3.4; const wide = onStage && (r.plate.t || 0) < 1.3; const y = wide ? S.base - 150 : p.y - 30;
  const key = r.plate.names.join('&'), snap = r._wm24Key !== key; r._wm24Key = key; return { x: (wide ? S.cx : p.x) - 480, y: y - 300, snap }; }
export const WM24_VENUE = { backdrop: stadiumBackdrop, stage: stadiumStage, ramp: stadiumRamp };
// <<< WWE PACK
