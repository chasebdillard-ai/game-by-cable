// >>> WWE PACK
// WWE Pack (DLC) venue 'ecw07' — WWE ECW on Sci Fi (2007), the set used Oct 31 2006 - Jan 15 2008: ECW's own small entrance next to the
// SmackDown set at the joint tapings, in a darker, more intimate arena. Matched by eye to the owner's reference stills (Hark workspace
// sources/wwe-ecw-2007/IMG_2190-2191; never committed) and the public-domain photo of the May 29 2007 London, Ontario taping (Wikimedia
// Commons File:ECWset.jpg, see SOURCES.md). The only image file is the OFFICIAL barbed-wire ECW logo (data/packs/wwe/ecw07/, recoloured
// as printed, not redrawn); the truss tunnel, light bars, drapes, screens and beams are drawn in code. No LED anywhere (2007).
//
//   static  ecwBackdrop()  black house, dark-red seat risers round the floor, a dim upper deck, rigging in the dark
//           ecwStage()     low black deck; black drapes studded with tiny white lights (IMG_2190); the silver box-truss tunnel —
//                          two front columns + a top beam, side walls of truss with stacked horizontal light bars, rows of light bars
//                          down the ceiling, a back wall with the ECW screen over a small truss riser; the header box above with its
//                          screen (the big red ECW sign; the entrant's name in chrome stencil during his entrance, IMG_2190)
//   frame   EcwFx          light bars glow in the house red (the entrant's colour during his entrance: purple in IMG_2190, red in
//                          IMG_2191 / ECWset.jpg), strobe on the entrance hit, twinkling drape lights, screen contents, "E-C-DUB!" chant
//           light()        dark house, the tunnel's coloured spill on the floor, white search beams sweeping down from the rafters
//                          (ECWset.jpg), brighter on big moments
//           ecwCam         entrance camera: wide on the tunnel, then tilts down and follows him to the ring
import { cachedImg, seeded, shade } from '../engine/util.js';

export const ECW = { logo: 'data/packs/wwe/ecw07/ecw-logo.png', flat: 'data/packs/wwe/ecw07/ecw-logo-flat.png', skirt: 'data/packs/wwe/ecw07/ecw-skirt.png' };
const RED = '#ff2a1c', RED_D = '#a0100c';
const rgba = (hex, a) => { const c = shade(hex || '#888888', 0).slice(1); return `rgba(${parseInt(c.slice(0, 2), 16)},${parseInt(c.slice(2, 4), 16)},${parseInt(c.slice(4, 6), 16)},${a})`; };
const mix = (a, b, k) => { const A = shade(a, 0).slice(1), B = shade(b, 0).slice(1); const h = i => Math.round(parseInt(A.slice(i, i + 2), 16) * (1 - k) + parseInt(B.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0'); return '#' + h(0) + h(2) + h(4); };

// ============================================================================================ geometry
/** the tunnel, in static-layer design units (screen-space box facing the ring, standing on the back half of the deck) */
function setGeo(r) { const s = r.stageGeo, P = r.P.bind(r);
  const p = P(s.x - 3, s.y - 3, 10), q = P(s.x + 3.2, s.y - 3, 10), q2 = P(s.x - 3, s.y + 3.2, 10), f = P(s.x + 1.2, s.y + 1.2, 10);
  const cx = (q.x + q2.x) / 2, Wt = (q.x - q2.x) * 0.62, Ht = Wt * 1.08, yB = Math.round(p.y + (f.y - p.y) * 0.45); // tunnel mouth bottom (on the deck)
  const x0 = cx - Wt / 2, x1 = cx + Wt / 2, yT = yB - Ht; const hd = { x0: x0 - 5, x1: x1 + 5, y0: yT - Wt * 0.5, y1: yT + 2 };
  const back = { x0: cx - Wt * 0.27, x1: cx + Wt * 0.27, y0: yT + Ht * 0.24, y1: yB - Ht * 0.16 }; // the back wall (perspective inset)
  return { p, q, q2, cx, Wt, Ht, x0, x1, yB, yT, hd, back, scr: { x0: back.x0 + 3, x1: back.x1 - 3, y0: back.y0 + (back.y1 - back.y0) * 0.18, y1: back.y0 + (back.y1 - back.y0) * 0.6 },
    drape: { x0: cx - Wt * 1.55, x1: cx + Wt * 1.55, y0: hd.y0 - 18, y1: yB } }; }
/** light bars of the tunnel, as quads in layer units: side walls (stacked, following the perspective) + ceiling rows */
function bars(S) { const out = []; const { x0, x1, yB, yT, back } = S; const L = (a, b, k) => a + (b - a) * k;
  for (const sd of [0, 1]) { const fx = sd ? x1 : x0, bx = sd ? back.x1 : back.x0; // side wall: front edge x = fx (yT..yB) -> back edge x = bx (back.y0..back.y1)
    for (let row = 0; row < 5; row++) { const v = 0.12 + row * 0.19; const a = 0.06, b = 0.55; // along the wall (0 front -> 1 back)
      const P0 = { x: L(fx, bx, a), y: L(L(yT, back.y0, a), L(yB, back.y1, a), v) }, P1 = { x: L(fx, bx, b), y: L(L(yT, back.y0, b), L(yB, back.y1, b), v) };
      out.push({ a: P0, b: P1, w: 2.0, side: sd }); } }
  for (let k = 0; k < 5; k++) { const u = 0.14 + k * 0.18; const a = { x: L(x0, x1, u), y: yT + 2 }, b = { x: L(back.x0, back.x1, u), y: back.y0 - 1 }; out.push({ a: { x: L(a.x, b.x, 0.05), y: L(a.y, b.y, 0.05) }, b: { x: L(a.x, b.x, 0.95), y: L(a.y, b.y, 0.95) }, w: 1.6, top: true }); }
  return out; }

// ============================================================================================ static painters
function truss(b, x0, y0, x1, y1, w = 3, col = '#c8ccd4') { const L = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(2, Math.round(L / (w * 1.2))); const nx = -(y1 - y0) / L * w / 2, ny = (x1 - x0) / L * w / 2;
  b.strokeStyle = col; b.lineWidth = Math.max(0.5, w * 0.22); b.beginPath(); b.moveTo(x0 + nx, y0 + ny); b.lineTo(x1 + nx, y1 + ny); b.moveTo(x0 - nx, y0 - ny); b.lineTo(x1 - nx, y1 - ny); b.stroke();
  b.lineWidth = Math.max(0.35, w * 0.12); b.beginPath(); for (let i = 0; i < n; i++) { const k0 = i / n, k1 = (i + 1) / n; const ax = x0 + (x1 - x0) * k0, ay = y0 + (y1 - y0) * k0, bx = x0 + (x1 - x0) * k1, by = y0 + (y1 - y0) * k1; b.moveTo(ax + (i % 2 ? nx : -nx), ay + (i % 2 ? ny : -ny)); b.lineTo(bx + (i % 2 ? -nx : nx), by + (i % 2 ? -ny : ny)); } b.stroke(); }
/** black house + dark seat risers + a dim upper deck (the crowd sprites sit on the risers) */
export function ecwBackdrop(r, b, A, G, LW, LH) { const P = r.P.bind(r); const rng = seeded(2007); const rows = Math.max(0, Math.min(16, A.crowdRows ?? 7));
  b.fillStyle = '#030305'; b.fillRect(0, 0, LW, LH);
  const d0 = (G.apronW || 0.95) + (G.floorW || 4.6) + 0.55; const band = (o1, za, o2, zb, fill) => { const a = G.offset(o1), c = G.offset(o2); for (let i = 0; i < a.length; i++) { const e = G.edges[i]; if (e && e.front) continue; const j = (i + 1) % a.length;
      b.beginPath(); let p = P(a[i].x, a[i].y, za); b.moveTo(p.x, p.y); p = P(a[j].x, a[j].y, za); b.lineTo(p.x, p.y); p = P(c[j].x, c[j].y, zb); b.lineTo(p.x, p.y); p = P(c[i].x, c[i].y, zb); b.lineTo(p.x, p.y); b.closePath(); b.fillStyle = fill; b.fill(); } };
  for (let k = rows + 7; k >= 0; k--) { const o = d0 + k * 0.85, z = k * 3.5; band(o, z, o + 0.85, z, k % 2 ? '#1a0a0c' : '#200c0e'); band(o + 0.85, z, o + 0.85, z + 3.5, '#0b0506'); } // tread + riser: dark red seats in the dark
  // empty upper seats far back catch a little light: sparse dim red specks + a faint fascia (smaller arena, upper sections half dark)
  const oU = d0 + (rows + 8) * 0.85, zU = (rows + 8) * 3.5; band(oU, zU, oU + 0.3, zU + 8, '#0e0e12'); band(oU, zU + 8, oU + 0.32, zU + 9, '#2a2a30');
  b.fillStyle = 'rgba(150,40,46,0.35)'; const a = G.offset(d0 + rows * 0.85 + 1.2); for (let n = 0; n < 380; n++) { const i = Math.floor(rng() * a.length), e = G.edges[i]; if (e && e.front) continue; const j = (i + 1) % a.length, k = rng(), o = rng() * 6; const c = G.offset(d0 + rows * 0.85 + 1.2 + o); const pt = P(c[i].x + (c[j].x - c[i].x) * k, c[i].y + (c[j].y - c[i].y) * k, rows * 3.5 + o * 4.1); b.fillRect(Math.round(pt.x), Math.round(pt.y), 1.5, 1); }
  // rigging in the dark: a long truss line with a few lamp cans near the top of the frame
  for (const y of [18, 46]) { truss(b, 0, y, LW, y + 6, 3, 'rgba(120,124,136,0.35)'); for (let x = 30 + (y % 20); x < LW; x += 70) { b.fillStyle = '#0c0c10'; b.fillRect(x - 2, y + 2, 4, 5); b.fillStyle = 'rgba(255,240,220,0.25)'; b.fillRect(x - 1, y + 6, 2, 1); } } }

/** the entrance set: deck, starry drapes, the truss tunnel with its (unlit) light bars, the back wall + screen frame, the header box */
export function ecwStage(r, b, A, R) { const S = r.ecw = setGeo(r); const P = r.P.bind(r); const s = r.stageGeo; const rng = seeded(1031);
  // drapes: black curtain round the tunnel with tiny white lights (IMG_2190)
  const D = S.drape; b.fillStyle = '#040406'; b.fillRect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0); b.fillStyle = 'rgba(255,255,255,0.03)'; for (let x = D.x0; x < D.x1; x += 5) b.fillRect(x, D.y0, 1.6, D.y1 - D.y0);
  S.stars = []; for (let n = 0; n < 360; n++) { const x = D.x0 + rng() * (D.x1 - D.x0), y = D.y0 + rng() * (D.y1 - D.y0 - 4); if (x > S.hd.x0 - 2 && x < S.hd.x1 + 2 && y > S.hd.y0 - 2) continue; const a = 0.35 + rng() * 0.6; b.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`; b.fillRect(x, y, rng() < 0.15 ? 1.2 : 0.8, rng() < 0.15 ? 1.2 : 0.8); if (rng() < 0.12) S.stars.push({ x, y }); }
  // deck: low black stage, grey concrete top
  const deck = [{ x: s.x - 3, y: s.y - 3 }, { x: s.x + 3.2, y: s.y - 3 }, { x: s.x + 3.2, y: s.y + 3.2 }, { x: s.x - 3, y: s.y + 3.2 }];
  b.fillStyle = '#5a5558'; r.poly(b, deck, 10); b.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 160; i++) { const p = P(s.x - 3 + rng() * 6.2, s.y - 3 + rng() * 6.2, 10); b.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
  { const a = P(s.x + 3.2, s.y - 3, 10), c = P(s.x + 3.2, s.y + 3.2, 10), d = P(s.x - 3, s.y + 3.2, 10); b.fillStyle = '#0a0a0c'; b.beginPath(); b.moveTo(a.x, a.y); b.lineTo(c.x, c.y); b.lineTo(d.x, d.y); b.lineTo(d.x, d.y + 10); b.lineTo(c.x, c.y + 10); b.lineTo(a.x, a.y + 10); b.closePath(); b.fill(); }
  const { x0, x1, yB, yT, back, hd } = S; const L = (a, c, k) => a + (c - a) * k;
  // tunnel interior: floor, side walls, ceiling, back wall (pale truss panels; the colour comes from the light bars per frame)
  const quad = (pts, fill) => { b.fillStyle = fill; b.beginPath(); pts.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.fill(); };
  quad([{ x: x0, y: yB }, { x: x1, y: yB }, { x: back.x1, y: back.y1 }, { x: back.x0, y: back.y1 }], '#4a4246');
  for (const sd of [0, 1]) { const fx = sd ? x1 : x0, bx = sd ? back.x1 : back.x0; quad([{ x: fx, y: yT }, { x: bx, y: back.y0 }, { x: bx, y: back.y1 }, { x: fx, y: yB }], sd ? '#2a2428' : '#342c30');
    for (let k = 1; k < 4; k++) truss(b, L(fx, bx, k / 4), L(yT, back.y0, k / 4), L(fx, bx, k / 4), L(yB, back.y1, k / 4), 2.2 * (1 - k / 8), '#9a9ea8'); // upright truss down each side wall
    truss(b, fx, L(yT, yB, 0.5), bx, L(back.y0, back.y1, 0.5), 1.8, '#8a8e98'); }
  quad([{ x: x0, y: yT }, { x: x1, y: yT }, { x: back.x1, y: back.y0 }, { x: back.x0, y: back.y0 }], '#1c181a');
  quad([{ x: back.x0, y: back.y0 }, { x: back.x1, y: back.y0 }, { x: back.x1, y: back.y1 }, { x: back.x0, y: back.y1 }], '#2c2628');
  // back wall: the ECW screen (frame; contents per frame) over a small truss riser (IMG_2191)
  const sc = S.scr; b.fillStyle = '#0a0a0c'; b.fillRect(sc.x0 - 1.5, sc.y0 - 1.5, sc.x1 - sc.x0 + 3, sc.y1 - sc.y0 + 3);
  const ry = back.y1 - (back.y1 - back.y0) * 0.16; truss(b, back.x0 + 2, ry, back.x1 - 2, ry, 2.2, '#b8bcc6'); truss(b, back.x0 + 4, back.y1, back.x1 - 4, back.y1, 1.6, '#b8bcc6');
  // unlit light bars (housings) — lit per frame
  S.bars = bars(S); for (const B of S.bars) { b.strokeStyle = '#18181c'; b.lineWidth = B.w + 1.2; b.beginPath(); b.moveTo(B.a.x, B.a.y); b.lineTo(B.b.x, B.b.y); b.stroke(); }
  // front frame: two silver box-truss columns + the top beam; the header box on top (grey metal frame around a screen)
  truss(b, x0, yT - 2, x0, yB, 5, '#d4d8e0'); truss(b, x1, yT - 2, x1, yB, 5, '#d4d8e0'); truss(b, x0 - 2, yT, x1 + 2, yT, 5, '#d4d8e0');
  b.fillStyle = '#d4d8e0'; for (const x of [x0, x1]) b.fillRect(x - 3.5, yB - 1.5, 7, 1.5); // base plates
  b.fillStyle = '#121214'; b.fillRect(hd.x0, hd.y0, hd.x1 - hd.x0, hd.y1 - hd.y0); b.fillStyle = '#7c8088'; b.fillRect(hd.x0, hd.y0, hd.x1 - hd.x0, 2); b.fillRect(hd.x0, hd.y1 - 2, hd.x1 - hd.x0, 2); b.fillRect(hd.x0, hd.y0, 2, hd.y1 - hd.y0); b.fillRect(hd.x1 - 2, hd.y0, 2, hd.y1 - hd.y0);
  b.fillStyle = '#b8bcc4'; b.fillRect(hd.x0, hd.y0, hd.x1 - hd.x0, 0.7);
  r.stageRect = { x0: D.x0 - 4, x1: D.x1 + 4, y0: D.y0 - 10, y1: yB + 14 }; r.stageScreen = null; r.ledRect = null; }

/** ramp: a plain black aisle with grey edge strips (no lights, no logo: 2007 ECW's short walkway, ECWset.jpg) */
export function ecwRamp(r, b, A, R) { const s = r.stageGeo, P = r.P.bind(r), v = R.verts[0]; const a = { x: s.x + 1.6, y: s.y + 3.2 }, c = { x: s.x + 3.2, y: s.y + 1.6 }, e = { x: v.x - 2.5, y: v.y - 3.6 }, f = { x: v.x - 3.6, y: v.y - 2.5 };
  const poly = [P(a.x, a.y, 10), P(c.x, c.y, 10), P(f.x, f.y, 1.2), P(e.x, e.y, 1.2)]; b.fillStyle = '#111114'; b.beginPath(); poly.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.fill();
  b.strokeStyle = '#4a4c54'; b.lineWidth = 0.9; b.beginPath(); b.moveTo(poly[0].x, poly[0].y); b.lineTo(poly[3].x, poly[3].y); b.moveTo(poly[1].x, poly[1].y); b.lineTo(poly[2].x, poly[2].y); b.stroke();
  const side = [P(c.x, c.y, 10), P(f.x, f.y, 1.2), P(f.x, f.y, 0), P(c.x, c.y, 0)]; b.fillStyle = '#060608'; b.beginPath(); side.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.fill(); }

// ============================================================================================ per frame
export class EcwFx {
  constructor(A) { this.A = A; this.t = 0; this.hit = 0; this.entKey = ''; this.chant = null; this.chantCd = 6; this.cards = new Map(); this.col = RED; }
  entrant(r) { const pl = r.plate; return pl && pl.names && pl.names.length ? pl : null; }
  update(r, dt, time, cheer) { dt = Math.min(dt || 0, 0.1); this.t = time || 0; this.hit = Math.max(0, this.hit - dt);
    const pl = this.entrant(r), key = pl ? pl.names.join('&') : ''; if (key && key !== this.entKey) this.hit = 1; this.entKey = key;
    const want = pl ? ((r.spot && r.spot.c) || RED) : RED; this.col = mix(this.col, want, Math.min(1, dt * 3));
    // "E-C-DUB!" — the crowd chant on big moments (a callout over the far crowd, not in entrances)
    this.chantCd -= dt; if (this.chant) { this.chant.t += dt; if (this.chant.t > 3.2) this.chant = null; } else if (!pl && cheer && this.chantCd < 0 && Math.random() < dt * 0.5) { this.chant = { t: 0, side: Math.random() < 0.5 ? 0 : 1 }; this.chantCd = 14; } }
  /** a text card (cached canvas, 2 px per layer unit): the header's entrant name in grey chrome stencil (IMG_2190 'ECW ORIGINALS') */
  nameCard(name, w, h) { const key = name + '|' + Math.round(w) + 'x' + Math.round(h); let c = this.cards.get(key); if (c) return c; const K = 3; c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * K)); c.height = Math.max(1, Math.round(h * K)); const g = c.getContext('2d');
    const t = String(name).toUpperCase(); g.font = `900 ${Math.round(c.height * 0.62)}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(t).width; const sx = Math.min(1, c.width * 0.94 / tw);
    g.save(); g.translate(c.width / 2, c.height * 0.56); g.scale(sx, 1); g.lineJoin = 'round'; g.lineWidth = c.height * 0.1; g.strokeStyle = '#050505'; g.strokeText(t, 0, 0);
    const gr = g.createLinearGradient(0, -c.height * 0.3, 0, c.height * 0.3); gr.addColorStop(0, '#f4f6f8'); gr.addColorStop(0.45, '#9ea4ac'); gr.addColorStop(0.55, '#5c626a'); gr.addColorStop(1, '#c8ccd2'); g.fillStyle = gr; g.fillText(t, 0, 0);
    g.fillStyle = 'rgba(0,0,0,0.5)'; for (let k = 0; k < 7; k++) g.fillRect((-0.5 + k / 6) * tw * 0.9, -c.height * 0.3, c.height * 0.03, c.height * 0.6); g.restore(); this.cards.set(key, c); return c; }
  /** draw the set's live parts (after the crowd layer, before the wrestlers): lit bars, screens, drape twinkle, chant */
  drawSet(r, g, G, dt) { const S = r.ecw; if (!S) return; r.world(); const T = this.t, col = this.col; const lite = r.c.width < 800;
    const strobe = this.hit > 0.55 ? (Math.floor(T * 18) % 2 ? 1 : 0.25) : 1; const lvl = (0.78 + 0.22 * Math.sin(T * 1.7)) * strobe;
    // interior glow: the whole tunnel washed in the bar colour (IMG_2190/2191)
    const { x0, x1, yB, yT, back } = S; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.38 * lvl; g.fillStyle = col; g.beginPath(); g.moveTo(x0, yT); g.lineTo(x1, yT); g.lineTo(x1, yB); g.lineTo(x0, yB); g.closePath(); g.fill();
    g.globalAlpha = 0.22 * lvl; g.fillStyle = mix(col, '#ffffff', 0.5); g.fillRect(back.x0, back.y0, back.x1 - back.x0, back.y1 - back.y0); g.restore();
    // light bars: warm-white cores in a coloured halo
    g.save(); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
    for (const B of S.bars) { g.globalAlpha = 0.32 * lvl; g.strokeStyle = col; g.lineWidth = B.w * 1.9; g.beginPath(); g.moveTo(B.a.x, B.a.y); g.lineTo(B.b.x, B.b.y); g.stroke(); }
    g.globalCompositeOperation = 'source-over'; for (const B of S.bars) { g.globalAlpha = Math.min(1, 0.55 + 0.45 * lvl); g.strokeStyle = mix('#fff2c8', col, 0.18); g.lineWidth = B.w * 0.75; g.beginPath(); g.moveTo(B.a.x, B.a.y); g.lineTo(B.b.x, B.b.y); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 0.4; const n = 5; for (let k = 1; k < n; k++) { const x = B.a.x + (B.b.x - B.a.x) * k / n, y = B.a.y + (B.b.y - B.a.y) * k / n; g.beginPath(); g.moveTo(x, y - B.w * 0.4); g.lineTo(x, y + B.w * 0.4); g.stroke(); } } // segmented tubes
    g.restore(); g.globalAlpha = 1;
    // screens: projected video (soft, no LED grid). Back wall: the ECW logo on grey-black; header: big ECW sign / the entrant's name
    const logo = cachedImg(ECW.logo); const sc = S.scr, hd = S.hd; const pl = this.entrant(r);
    g.fillStyle = '#1c1c20'; g.fillRect(sc.x0, sc.y0, sc.x1 - sc.x0, sc.y1 - sc.y0); g.imageSmoothingEnabled = true;
    const fitDraw = (img, X0, Y0, W, H, a = 1) => { if (!img || !img.width) return; const k = Math.min(W / img.width, H / img.height), w = img.width * k, h = img.height * k; g.globalAlpha = a; g.drawImage(img, X0 + (W - w) / 2, Y0 + (H - h) / 2, w, h); g.globalAlpha = 1; };
    fitDraw(logo, sc.x0 + 1, sc.y0 + 1, sc.x1 - sc.x0 - 2, sc.y1 - sc.y0 - 2, 0.95);
    const HX0 = hd.x0 + 2.5, HY0 = hd.y0 + 2.5, HW = hd.x1 - hd.x0 - 5, HH = hd.y1 - hd.y0 - 5;
    if (pl) { const gr = g.createLinearGradient(0, HY0, 0, HY0 + HH); gr.addColorStop(0, mix(col, '#000000', 0.35)); gr.addColorStop(1, mix(col, '#000000', 0.75)); g.fillStyle = gr; g.fillRect(HX0, HY0, HW, HH);
      fitDraw(logo, HX0, HY0 + 1, HW, HH * 0.3); const nc = this.nameCard(pl.names.join(' & '), HW, HH * 0.6); g.drawImage(nc, HX0, HY0 + HH * 0.36, HW, HH * 0.6); }
    else { g.fillStyle = '#0c0c0e'; g.fillRect(HX0, HY0, HW, HH); fitDraw(logo, HX0 + 1, HY0 + 1, HW - 2, HH - 2); }
    g.imageSmoothingEnabled = false; g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(HX0, HY0, HW, HH * 0.4); // screen sheen
    // drape lights: a few twinkle
    if (!lite && S.stars) { g.fillStyle = '#ffffff'; for (let i = 0; i < S.stars.length; i++) { const st = S.stars[i]; const a = 0.5 + 0.5 * Math.sin(T * (2 + (i % 5)) + i * 1.7); if (a < 0.6) continue; g.globalAlpha = a; g.fillRect(st.x - 0.6, st.y - 0.6, 1.6, 1.6); } g.globalAlpha = 1; }
    // chant callout over the far crowd
    if (this.chant) { const c = this.chant; const a = Math.min(1, c.t * 4, (3.2 - c.t) * 2); const V = G.offset((G.apronW || 0.95) + (G.floorW || 4.6) + 3.5); const e = V.length === 4 ? (c.side ? [V[1], V[2]] : [V[3], V[0]]) : [V[0], V[1]];
      const p = r.P((e[0].x + e[1].x) / 2, (e[0].y + e[1].y) / 2, 26); g.save(); g.globalAlpha = a; g.font = '900 11px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const bob = Math.sin(c.t * 9) * 1.5;
      g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText('E-C-DUB!  E-C-DUB!', p.x, p.y + bob); g.fillStyle = '#ff3a2a'; g.fillText('E-C-DUB!  E-C-DUB!', p.x, p.y + bob); g.restore(); } }
  /** dark house; the tunnel's coloured spill; white search beams sweeping from the rafters (ECWset.jpg) */
  light(r, g, A, m, cheer, W, H) { g.setTransform(1, 0, 0, 1, 0, 0); const t = (m && m.time) || 0, Z = r.ZM; const S = r.ecw;
    g.fillStyle = 'rgba(0,0,10,0.16)'; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true;
    if (!this.pool) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); const gr = q.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); this.pool = c; }
    if (!this.beamSpr) { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const q = c.getContext('2d'); const gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(235,240,255,0.0)'); gr.addColorStop(0.25, 'rgba(235,240,255,0.35)'); gr.addColorStop(1, 'rgba(235,240,255,0.5)'); q.fillStyle = gr; q.beginPath(); q.moveTo(14, 0); q.lineTo(18, 0); q.lineTo(26, 128); q.lineTo(6, 128); q.closePath(); q.fill(); const h = q.createRadialGradient(16, 124, 1, 16, 124, 10); h.addColorStop(0, 'rgba(255,255,255,0.9)'); h.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = h; q.fillRect(0, 110, 32, 18); this.beamSpr = c; }
    if (S) { const mx = S.cx * Z + r.ox, my = S.yB * Z + r.oy; const rad = S.Wt * 0.95 * Z; g.globalAlpha = 0.22; g.drawImage(this.tint || (this.tint = this.pool), mx - rad, my - rad * 0.45, rad * 2, rad * 0.9); // spill on the deck/aisle
      g.globalAlpha = 0.5; g.fillStyle = rgba(this.col, 0.16); g.beginPath(); g.ellipse(mx, my + rad * 0.12, rad * 0.8, rad * 0.3, 0, 0, 7); g.fill(); }
    // search beams: from high in the dark down onto the floor round the ring, slow sweep (3 beams; brighter on big moments)
    const big = cheer || this.hit > 0 ? 1 : 0.55; g.globalAlpha = 0.2 * big; for (let i = 0; i < 3; i++) { const sx = W * (0.2 + i * 0.3) + Math.sin(t * 0.21 + i * 2.1) * W * 0.06, sy = -H * 0.05; const tgt = r.PX(Math.sin(t * 0.33 + i * 1.9) * 9, Math.cos(t * 0.27 + i * 1.3) * 9, 0); const L = Math.hypot(tgt.x - sx, tgt.y - sy) || 1;
      g.save(); g.translate(sx, sy); g.rotate(Math.atan2(tgt.y - sy, tgt.x - sx) - Math.PI / 2); g.drawImage(this.beamSpr, -W * 0.035, 0, W * 0.07, L); g.restore(); }
    if (this.hit > 0.5) { g.globalAlpha = (this.hit - 0.5) * 0.35 * (Math.floor(t * 18) % 2); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); }
    g.restore(); g.globalAlpha = 1; g.imageSmoothingEnabled = false; }
}
/** entrance camera: opens wide on the tunnel (header in frame), tilts down to the wrestler and follows him down the aisle */
export function ecwCam(r) { const S = r.ecw; if (!S || !r.plate || !r.spot) return null; const s = r.spot; const p = r.P(s.x, s.y, s.z || 0);
  const onStage = (s.z || 0) >= 9 && Math.hypot(s.x - r.stageGeo.x, s.y - r.stageGeo.y) < 3.6; const wide = onStage && (r.plate.t || 0) < 1.4; const y = wide ? (S.hd.y0 + S.yB) / 2 + 10 : p.y - 30;
  const key = r.plate.names.join('&'), snap = r._ecwKey !== key; r._ecwKey = key; return { x: (wide ? S.cx : p.x) - 480, y: y - 300, snap }; }
export const ECW07_VENUE = { backdrop: ecwBackdrop, stage: ecwStage, ramp: ecwRamp };
// <<< WWE PACK
