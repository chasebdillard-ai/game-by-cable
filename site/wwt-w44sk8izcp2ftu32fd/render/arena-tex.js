// Arena textures and pixel-art pieces (Phase 2): canvas weave + scuffs, fabric skirts with folds/seams/printed
// logos, padded floor mats, steel posts, stitched turnbuckle covers + metal hardware, three rope types drawn as
// crisp pixel spans, readable pixel fans (idle / bob / cheer frames, signs), steel or padded barricades, stage.
// Every colour and logo comes from the arena object, so the ring editor can change all of it.
import { KX, KY, RING_Z, ROPE_Z, POST_Z } from '../engine/ring.js';
import { shade, cachedImg, seeded } from '../engine/util.js';
import { ropeStyle } from '../data/data.js';
import { EXTRA_VENUES } from './venues-extra.js';
export { venueSway } from './venues-extra.js';
const OUT = '#0d0a0e';
const rgba = (hex, a) => { const c = shade(hex, 0).slice(1); return `rgba(${parseInt(c.slice(0, 2), 16)},${parseInt(c.slice(2, 4), 16)},${parseInt(c.slice(4, 6), 16)},${a})`; };
function pattern(r, w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); paint(g); const p = r.g.createPattern(c, 'repeat'); try { p.setTransform(new DOMMatrix().scale(1 / r.ZM)); } catch (e) { } return p; }

// ---------------- stage / ramp ----------------
export function stage(r, b, A, R) {
  { const V = EXTRA_VENUES[A.venue]; if (V && V.stage) return V.stage(r, b, A, R); } // venues with their own set (the NXT Arena, render/nxt-arena.js)
  const s = r.stageGeo, P = r.P.bind(r);
  b.fillStyle = shade(A.stage || '#1c1c28', -0.2); r.poly(b, [{ x: s.x - 3, y: s.y - 3 }, { x: s.x + 3.2, y: s.y - 3 }, { x: s.x + 3.2, y: s.y + 3.2 }, { x: s.x - 3, y: s.y + 3.2 }], 10);
  const v = R.verts[0]; // the ramp itself is painted by ramp() after the floor (the floor used to cover it)
  const p = P(s.x - 3, s.y - 3, 10), q = P(s.x + 3.2, s.y - 3, 10), q2 = P(s.x - 3, s.y + 3.2, 10);
  r.stageRect = { x0: q2.x - 8, x1: q.x + 8, y0: p.y - 92, y1: p.y + 4 }; r.stageScreen = { X0: q2.x, X1: q.x, Y0: p.y - 70, Y1: p.y }; // LED arenas draw the live big screen here (render/led.js)
  b.fillStyle = A.stage || '#1c1c28'; b.fillRect(q2.x, p.y - 70, q.x - q2.x, 70); b.fillStyle = A.stageAccent || '#ffd23c'; b.fillRect(q2.x, p.y - 72, q.x - q2.x, 3);
  // truss + lamps
  b.fillStyle = '#3a3e48'; b.fillRect(q2.x - 4, p.y - 86, q.x - q2.x + 8, 3); for (let x = q2.x - 4; x < q.x + 4; x += 4) b.fillRect(x, p.y - 86, 1, 6);
  for (let i = 0; i < 7; i++) { const x = q2.x + 4 + i * ((q.x - q2.x - 8) / 6); b.fillStyle = '#1a1c22'; b.fillRect(x - 2, p.y - 83, 4, 4); b.fillStyle = A.lightColor || '#ffe9b0'; b.fillRect(x - 1, p.y - 80, 2, 1); }
  const sl = cachedImg(A.stageLogo); if (sl) { const h = 40, w = Math.min(q.x - q2.x - 8, sl.width / sl.height * h); b.drawImage(sl, (q.x + q2.x) / 2 - w / 2, p.y - 60, w, h * w / (sl.width / sl.height * h)); }
  else if (A.stageText) { b.fillStyle = A.stageAccent || '#ffd23c'; b.font = 'bold 14px "Arial Black", Impact, sans-serif'; b.textAlign = 'center'; b.fillText(A.stageText, (q.x + q2.x) / 2, p.y - 32, q.x - q2.x - 10); }
  b.fillStyle = 'rgba(255,255,255,0.07)'; for (let i = 0; i < 6; i++) b.fillRect(q2.x + 6 + i * ((q.x - q2.x - 12) / 6), p.y - 64, (q.x - q2.x - 12) / 6 - 3, 3);
  // ---- 2026-12-29 realism pass: LED screen grain + glowing frame, side LED towers with the logo, lamp beams, lit ramp + ramp logo
  const acc = A.stageAccent || '#ffd23c', X0 = q2.x, X1 = q.x, Y0 = p.y - 70, Y1 = p.y; r.ledRect = { x0: X0, x1: X1, y0: Y0, y1: Y1 }; /* the LED wall (entrance trons draw on it: render/tron.js) */ const logo = cachedImg(A.apronLogo || A.stageLogo || A.matLogo);
  b.fillStyle = pattern(r, 2, 2, q0 => { q0.fillStyle = 'rgba(0,0,0,0.22)'; q0.fillRect(1, 0, 1, 2); q0.fillRect(0, 1, 2, 1); }); b.fillRect(X0, Y0, X1 - X0, Y1 - Y0); // LED pixel grid
  b.fillStyle = rgba(acc, 0.85); b.fillRect(X0 - 1, Y0, 1, Y1 - Y0); b.fillRect(X1, Y0, 1, Y1 - Y0); b.fillStyle = rgba(acc, 0.25); b.fillRect(X0 - 3, Y0, 2, Y1 - Y0); b.fillRect(X1 + 1, Y0, 2, Y1 - Y0);
  for (const sd of [-1, 1]) { const tx = sd < 0 ? X0 - 16 : X1 + 6, tw = 10; b.fillStyle = shade(A.stage || '#1c1c28', -0.1); b.fillRect(tx, Y0 + 6, tw, Y1 - Y0 - 6); b.fillStyle = b.fillStyle = pattern(r, 2, 2, q0 => { q0.fillStyle = 'rgba(0,0,0,0.25)'; q0.fillRect(1, 0, 1, 2); }); b.fillRect(tx, Y0 + 6, tw, Y1 - Y0 - 6);
    b.fillStyle = rgba(acc, 0.9); b.fillRect(tx, Y0 + 6, tw, 1); b.fillRect(tx + (sd < 0 ? 0 : tw - 1), Y0 + 6, 1, Y1 - Y0 - 6);
    if (logo && logo.width) { const lw = tw - 2, lh = Math.min(10, lw * logo.height / logo.width); const sm = fitImage(logo, lw * r.ZM, lh * r.ZM, ''); for (let k = 0; k < 3; k++) b.drawImage(sm, tx + 1, Y0 + 14 + k * ((Y1 - Y0 - 22) / 3), lw, lh); } }
  if (A.stageStyle === 'truss') trussStage(r, b, A, X0, X1, Y0, Y1, p);
  // lamp beams down onto the stage (soft additive cones)
  b.save(); b.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i += 2) { const x = X0 + 4 + i * ((X1 - X0 - 8) / 6), y = p.y - 79; const gr = b.createLinearGradient(x, y, x, Y1 + 8); gr.addColorStop(0, rgba(A.lightColor || '#ffe9b0', 0.14)); gr.addColorStop(1, rgba(A.lightColor || '#ffe9b0', 0)); b.fillStyle = gr; b.beginPath(); b.moveTo(x - 1, y); b.lineTo(x + 1, y); b.lineTo(x + 9, Y1 + 8); b.lineTo(x - 9, Y1 + 8); b.closePath(); b.fill(); } b.restore();
}

/** 'truss' stage (ALL IN: London 2026 set): the LED wall shows red/blue/white glitch shards behind the logo, two big triangular truss 'A' frames
 *  glow red-orange across it with a horizontal truss bar, a top truss of lamps, and two tall LED towers either side carrying the logo. */
function trussStage(r, b, A, X0, X1, Y0, Y1, p) { const rng = seeded(2026), W = X1 - X0, acc = A.stageAccent || '#ff4a2a'; const logo = cachedImg(A.stageLogo), tl = cachedImg(A.towerLogo || A.stageLogo);
  const T0 = Y0 - 18; b.save(); b.beginPath(); b.rect(X0, T0, W, Y1 - T0); b.clip(); b.fillStyle = '#101a5a'; b.fillRect(X0, T0, W, Y1 - T0);
  for (let k = 0; k < 26; k++) { const c = ['#2a4ae8', '#e8283a', '#f2f2f6', '#7a2ad0', '#1a2a9a'][Math.floor(rng() * 5)]; const x = X0 + rng() * W, y = T0 + rng() * (Y1 - T0), w = 6 + rng() * 22, h = 4 + rng() * 18; b.fillStyle = rgba(c, 0.35 + rng() * 0.4); b.beginPath(); b.moveTo(x, y); b.lineTo(x + w, y + h * 0.3); b.lineTo(x + w * 0.6, y + h); b.closePath(); b.fill(); }
  b.fillStyle = pattern(r, 2, 2, q0 => { q0.fillStyle = 'rgba(0,0,0,0.22)'; q0.fillRect(1, 0, 1, 2); q0.fillRect(0, 1, 2, 1); }); b.fillRect(X0, T0, W, Y1 - T0); b.restore();
  const truss = (x0, y0, x1, y1, w) => { for (const [lw, al] of [[w + 2.4, 0.22], [w, 0.95]]) { b.strokeStyle = rgba(acc, al); b.lineWidth = lw; b.beginPath(); b.moveTo(x0, y0); b.lineTo(x1, y1); b.stroke(); } b.strokeStyle = 'rgba(30,20,20,0.55)'; b.lineWidth = 0.4; const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3)); for (let k = 0; k < n; k++) { const t = k / n, u = (k + 0.5) / n; b.beginPath(); b.moveTo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); b.lineTo(x0 + (x1 - x0) * u + 0.6, y0 + (y1 - y0) * u); b.stroke(); } };
  for (const c of [X0 + W * 0.3, X0 + W * 0.7]) { truss(c, T0 - 2, c - W * 0.21, Y1, 1.6); truss(c, T0 - 2, c + W * 0.21, Y1, 1.6); truss(c - W * 0.12, Y1 - (Y1 - T0) * 0.45, c + W * 0.12, Y1 - (Y1 - T0) * 0.45, 1.1); }
  truss(X0 + W * 0.09, Y1 - (Y1 - T0) * 0.62, X1 - W * 0.09, Y1 - (Y1 - T0) * 0.62, 1.0); truss(X0 - 4, T0 - 4, X1 + 4, T0 - 4, 1.4);
  b.fillStyle = '#1a1c22'; for (let k = 0; k < 9; k++) { const x = X0 + 2 + k * (W - 4) / 8; b.fillRect(x - 1.5, T0 - 2.5, 3, 3); b.fillStyle = '#fff4d8'; b.fillRect(x - 0.7, T0 - 0.6, 1.4, 0.8); b.fillStyle = '#1a1c22'; }
  if (logo && logo.width) { const lw = W * 0.34, lh = Math.min((Y1 - T0) * 0.42, lw * logo.height / logo.width), w2 = lh * logo.width / logo.height; b.fillStyle = 'rgba(8,10,40,0.55)'; b.fillRect((X0 + X1) / 2 - w2 / 2 - 2, Y1 - (Y1 - T0) * 0.36 - lh / 2 - 1.5, w2 + 4, lh + 3); const sm = fitImage(logo, w2 * r.ZM, lh * r.ZM, ''); b.drawImage(sm, (X0 + X1) / 2 - w2 / 2, Y1 - (Y1 - T0) * 0.36 - lh / 2, w2, lh); }
  for (const sd of [-1, 1]) { const tw = 22, tx = sd < 0 ? X0 - tw - 8 : X1 + 8, ty = T0 - 26; b.fillStyle = '#0c1250'; b.fillRect(tx, ty, tw, Y1 - ty); for (let k = 0; k < 10; k++) { const c = ['#2a4ae8', '#e8283a', '#f2f2f6', '#7a2ad0'][Math.floor(rng() * 4)]; b.fillStyle = rgba(c, 0.45); b.fillRect(tx + rng() * tw, ty + rng() * (Y1 - ty), 2 + rng() * 6, 6 + rng() * 14); }
    b.fillStyle = pattern(r, 2, 2, q0 => { q0.fillStyle = 'rgba(0,0,0,0.25)'; q0.fillRect(1, 0, 1, 2); }); b.fillRect(tx, ty, tw, Y1 - ty); b.fillStyle = rgba(acc, 0.9); b.fillRect(tx - 1, ty, 1, Y1 - ty); b.fillRect(tx + tw, ty, 1, Y1 - ty);
    if (tl && tl.width) { const lw = tw - 3, lh = lw * tl.height / tl.width; const sm = fitImage(tl, lw * r.ZM, lh * r.ZM, ''); b.drawImage(sm, tx + 1.5, ty + 10, lw, lh); b.drawImage(sm, tx + 1.5, ty + 10 + lh + 14, lw, lh); } } }

/** entrance ramp from the stage to the ringside mats: raised deck with side skirts, continuous LED edge strips, the promotion's
 *  logo printed along it. Painted after the arena floor + mats so it is visible (it used to sit under the floor). */
export function ramp(r, b, A, R) { { const V = EXTRA_VENUES[A.venue]; if (V && V.ramp) return V.ramp(r, b, A, R); } const s = r.stageGeo, P = r.P.bind(r), v = R.verts[0]; const acc = A.stageAccent || '#ffd23c'; const logo = cachedImg(A.apronLogo || A.stageLogo || A.matLogo);
  const ra = { x: s.x + 1.2, y: s.y + 2.2 }, rb = { x: s.x + 2.2, y: s.y + 1.2 }, re = { x: v.x - 2.9, y: v.y - 3.9 }, rf = { x: v.x - 3.9, y: v.y - 2.9 };
  const deck = A.stage || '#1c1c28'; const Z4 = 4;
  // side skirts (the camera sees both long sides of the diagonal ramp a little)
  for (const [m0, m1, k] of [[ra, rf, -0.35], [rb, re, -0.5]]) { const a0 = P(m0.x, m0.y, Z4), a1 = P(m1.x, m1.y, Z4), a2 = P(m1.x, m1.y, 0), a3 = P(m0.x, m0.y, 0); b.fillStyle = shade(deck, k); b.beginPath(); b.moveTo(a0.x, a0.y); b.lineTo(a1.x, a1.y); b.lineTo(a2.x, a2.y); b.lineTo(a3.x, a3.y); b.closePath(); b.fill(); }
  b.fillStyle = shade(deck, 0.12); r.poly(b, [ra, rb, re, rf], Z4);
  b.fillStyle = pattern(r, 4, 4, q0 => { q0.fillStyle = 'rgba(255,255,255,0.05)'; q0.fillRect(0, 0, 4, 1); q0.fillStyle = 'rgba(0,0,0,0.12)'; q0.fillRect(0, 2, 4, 1); }); r.poly(b, [ra, rb, re, rf], Z4);
  // continuous LED strips along both edges + the promotion's logo printed on the ramp
    b.lineWidth = 0.8; for (const [m0, m1] of [[ra, rf], [rb, re]]) { const a0 = P(m0.x, m0.y, 4), a1 = P(m1.x, m1.y, 4); b.strokeStyle = rgba(acc, 0.35); b.lineWidth = 2.2; b.beginPath(); b.moveTo(a0.x, a0.y); b.lineTo(a1.x, a1.y); b.stroke(); b.strokeStyle = rgba(acc, 0.95); b.lineWidth = 0.7; b.beginPath(); b.moveTo(a0.x, a0.y); b.lineTo(a1.x, a1.y); b.stroke(); }
  if (logo && logo.width) { const mx = (ra.x + rb.x + re.x + rf.x) / 4, my = (ra.y + rb.y + re.y + rf.y) / 4; const c0 = P(mx, my, 4); b.save(); r.ST(b, KX, KY, -KX, KY, c0.x, c0.y); b.rotate(Math.PI / 4); const L = Math.hypot(re.x - ra.x, re.y - ra.y) * 0.42; const sc = L / logo.width; b.globalAlpha = 0.8; b.imageSmoothingEnabled = true; b.drawImage(logo, -logo.width * sc / 2, -logo.height * sc / 2, logo.width * sc, logo.height * sc); b.restore(); }
}

// ---------------- padded floor mats around the ring ----------------
export function floorMats(r, b, A, R, P) {
  const inner = R.offset(R.apronW), outer = R.offset(R.apronW + 1.6), col = A.mats || '#3a3446';
  b.fillStyle = col; r.poly(b, outer, 0, P);
  b.fillStyle = pattern(r, 4, 4, g => { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, 1, 1); g.fillRect(2, 2, 1, 1); g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(1, 3, 1, 1); g.fillRect(3, 1, 1, 1); }); r.poly(b, outer, 0, P);
  b.strokeStyle = shade(col, -0.45); b.lineWidth = 0.7; const n = outer.length;
  for (let i = 0; i < n; i++) { const a0 = inner[i], a1 = inner[(i + 1) % n], b0 = outer[i], b1 = outer[(i + 1) % n]; const L = Math.hypot(b1.x - b0.x, b1.y - b0.y); const k = Math.max(2, Math.round(L / 1.7));
    for (let j = 0; j <= k; j++) { const t = j / k; const p = P(a0.x + (a1.x - a0.x) * t, a0.y + (a1.y - a0.y) * t, 0), q = P(b0.x + (b1.x - b0.x) * t, b0.y + (b1.y - b0.y) * t, 0); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.stroke(); } }
  b.lineWidth = 1.2; b.beginPath(); outer.forEach((v, i) => { const p = P(v.x, v.y, 0); i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y); }); b.closePath(); b.strokeStyle = shade(col, -0.55); b.stroke();
  b.lineWidth = 0.5; b.strokeStyle = shade(col, 0.18); b.beginPath(); outer.forEach((v, i) => { const p = P(v.x, v.y, 0); i ? b.lineTo(p.x, p.y - 0.6) : b.moveTo(p.x, p.y - 0.6); }); b.closePath(); b.stroke();
}

// ---------------- ring platform: skirts, canvas, logos ----------------
export function platform(r, g, A, R, P) {
  const ap = R.apron;
  R.edges.forEach((e, i) => { if (!e.front) return; let a = ap[i], c2 = ap[(i + 1) % ap.length]; if ((a.x - a.y) > (c2.x - c2.y)) { const t = a; a = c2; c2 = t; }
    const p1 = P(a.x, a.y, RING_Z), p2 = P(c2.x, c2.y, RING_Z), p3 = P(c2.x, c2.y, 0), p4 = P(a.x, a.y, 0);
    const col = (A.apronSides && A.apronSides[i]) || A.apron || '#151820'; const base = shade(col, e.n.x > e.n.y ? -0.15 : 0);
    g.fillStyle = base; g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(p3.x, p3.y); g.lineTo(p4.x, p4.y); g.closePath(); g.fill();
    const L = Math.hypot(c2.x - a.x, c2.y - a.y);
    g.save(); r.ST(g, (p2.x - p1.x) / 100, (p2.y - p1.y) / 100, 0, 1, p1.x, p1.y);
    // coloured end panels at both corners of every skirt side (e.g. the red corner panels on a black skirt)
    const endW = A.apronEnds ? 12 : 0; if (endW) { g.fillStyle = shade(A.apronEnds, e.n.x > e.n.y ? -0.15 : 0); g.fillRect(0, 0, endW, RING_Z); g.fillRect(100 - endW, 0, endW, RING_Z); g.fillStyle = rgba('#000000', 0.22); g.fillRect(endW, 0, 0.6, RING_Z); g.fillRect(100 - endW - 0.6, 0, 0.6, RING_Z); }
    // fabric folds: soft vertical pleats (light edge / shadow edge), slightly irregular
    if (A.skirtFolds !== false) { const rng = seeded(97 + i * 31); const pleat = 100 / Math.max(6, Math.round(L * 1.6)); for (let x = 0; x < 100; x += pleat) { const j = (rng() - 0.5) * pleat * 0.3; g.fillStyle = rgba(shade(base, 0.35), 0.16); g.fillRect(x + j, 2.5, pleat * 0.18, RING_Z - 3.5); g.fillStyle = rgba('#000000', 0.18); g.fillRect(x + j + pleat * 0.62, 2.5, pleat * 0.22, RING_Z - 3.5); }
      g.fillStyle = rgba('#000000', 0.25); g.fillRect(0, RING_Z - 1, 100, 1); }
    // top seam / header band with stitching
    g.fillStyle = shade(base, -0.35); g.fillRect(0, 0, 100, 2.2); g.fillStyle = rgba(shade(base, 0.5), 0.55); for (let x = 1; x < 100; x += 2.4) g.fillRect(x, 2.6, 1.1, 0.45);
    // printed skirt graphics (pack rings): 'bands' = slanted colour bands at both ends (LED-style), 'neon' = thin glowing circuit lines
    const fx = A.apronFx; if (fx && fx.colors && fx.colors.length) { const cs = fx.colors, Z = RING_Z;
      for (const sd of [0, 1]) { const X = x => sd ? 100 - x : x;
        if (fx.kind === 'glitch') { if (sd) continue; const rng = seeded(311 + i * 17); // printed glitch art (ALL IN: London skirts): Union-Jack diagonals + vertical paint streaks
          for (const [c, x0, al] of [[cs[1] || '#f2f2f6', 20, 0.22], [cs[0], 23, 0.32], [cs[1] || '#f2f2f6', 72, 0.22], [cs[0], 75, 0.32]]) { g.fillStyle = rgba(c, al); g.beginPath(); g.moveTo(x0 - 8, Z); g.lineTo(x0 - 4, Z); g.lineTo(x0 + 10, 2.2); g.lineTo(x0 + 6, 2.2); g.closePath(); g.fill(); }
          for (let k = 0; k < 46; k++) { const c = cs[Math.floor(rng() * cs.length)], x = rng() * 100, w = 0.25 + rng() * 1.1, y0 = 2.2 + rng() * Z * 0.35, h = Z * (0.25 + rng() * 0.7); g.fillStyle = rgba(c, 0.35 + rng() * 0.5); g.fillRect(x, y0, w, Math.min(h, Z - y0 - 0.6)); if (rng() > 0.6) { g.fillStyle = rgba('#ffffff', 0.55); g.fillRect(x + w * 0.3, y0 + h * 0.3, Math.max(0.2, w * 0.3), h * 0.25); } } continue; }
        if (fx.kind === 'neon') cs.forEach((c, k) => { const y1 = Z * (0.72 - k * 0.16), y2 = Z * (0.34 - k * 0.1), x0 = 1.5, xa = 12 + k * 3, xb = 17 + k * 3, xc = 30 - k * 2;
          for (const [lw, al] of [[1.8, 0.28], [0.6, 0.95]]) { g.strokeStyle = rgba(c, al); g.lineWidth = lw; g.beginPath(); g.moveTo(X(x0), y1); g.lineTo(X(xa), y1); g.lineTo(X(xb), y2); g.lineTo(X(xc), y2); g.stroke(); } });
        else cs.forEach((c, k) => { const x = 1 + k * 3.4, w = 2.6, sl = 5; g.fillStyle = rgba(c, 0.85); g.beginPath(); g.moveTo(X(x), Z - 1); g.lineTo(X(x + w), Z - 1); g.lineTo(X(x + w + sl), 2.4); g.lineTo(X(x + sl), 2.4); g.closePath(); g.fill(); }); } }
    // trim: a band along the bottom (+ an optional thin line above it), e.g. ['#c8102e', '#f0d020']
    const trim = A.apronTrim ? (Array.isArray(A.apronTrim) ? A.apronTrim : [A.apronTrim]) : []; const tb = trim[0] ? Math.max(1.2, RING_Z * 0.09) : 0;
    if (trim[0]) { g.fillStyle = trim[0]; g.fillRect(0, RING_Z - tb, 100, tb); if (trim[1]) { g.fillStyle = trim[1]; g.fillRect(0, RING_Z - tb - 1.1, 100, 0.6); g.fillRect(0, 2.6, 100, 0.5); } }
    // printed logo(s) / text — big and readable (owner, 2026-12-29): the logo fills most of the skirt height and is resampled
    // once to its exact pixel size (fitImage) so it stays crisp; aspect kept
    const kx = Math.abs(p2.x - p1.x) * r.ZM / 100 || 1, kz = r.ZM; const y0 = 2.7, y1 = RING_Z - tb - (trim[1] ? 1.3 : 0.6), H = y1 - y0;
    const put = (im, x, w, hh, outline) => { const sm = fitImage(im, w * kx, hh * kz, outline); const dw = sm.width / kx, dh = sm.height / kz; g.drawImage(sm, x + (w - dw) / 2, y0 + (H - dh) / 2, dw, dh); return dw; };
    const wOf = (im, hh) => im.width / im.height * hh * kz / kx;
    const img = cachedImg((A.apronLogos && A.apronLogos[i]) || A.apronLogo), side = cachedImg(A.apronLogoSide); const ol = A.apronLogoOutline || '';
    let x0 = 2 + endW, x1 = 98 - endW;
    if (side) { const hs = H * 0.78, ws = Math.min(24, wOf(side, hs)); put(side, x0 + 1, ws, hs, ol); put(side, x1 - 1 - ws, ws, hs, ol); x0 += 4 + ws; x1 -= 4 + ws; }
    const txt = (A.apronTextColors && A.apronTextColors[i]) || A.apronTextColor || '#ffd23c';
    const drawText = (t, xa, xb) => { const lines = String(t).split('|').filter(Boolean); if (!lines.length) return; const lh = H / lines.length, fs = lh * (lines.length > 1 ? 1.0 : 0.92); g.fillStyle = txt; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); const sx = 0.5; g.scale(sx, 1); g.font = `900 ${fs.toFixed(2)}px "Arial Black", Impact, sans-serif`; lines.forEach((ln, k) => g.fillText(ln, (xa + xb) / 2 / sx, y0 + H / 2 + (k - (lines.length - 1) / 2) * lh + lh * 0.06, (xb - xa) / sx)); g.restore(); };
    if (img && A.apronText) { const hl = H * 0.96, wl = Math.min((x1 - x0) * 0.56, wOf(img, hl)); const used = put(img, x0, wl, hl, ol); drawText(A.apronText, x0 + used + 3, x1); }
    else if (img) put(img, x0, x1 - x0, H * 0.96, ol);
    else if (A.apronText) drawText(A.apronText, x0, x1);
    g.restore(); });
  // apron top strip + canvas
  const mat = A.mat || '#e9e4d8';
  g.fillStyle = shade(mat, -0.12); r.poly(g, ap, RING_Z, P);
  g.fillStyle = mat; r.poly(g, R.verts, RING_Z, P);
  // canvas weave (two diagonal staircases following the iso axes) — pixel pattern, stays crisp
  if (A.matWeave !== false) { g.fillStyle = pattern(r, 4, 4, q => { q.fillStyle = 'rgba(0,0,0,0.055)'; q.fillRect(0, 0, 2, 1); q.fillRect(2, 1, 2, 1); q.fillStyle = 'rgba(255,255,255,0.07)'; q.fillRect(0, 2, 2, 1); q.fillRect(2, 3, 2, 1); }); r.poly(g, R.verts, RING_Z, P);
    g.fillStyle = pattern(r, 3, 3, q => { q.fillStyle = 'rgba(0,0,0,0.04)'; q.fillRect(1, 1, 1, 1); }); r.poly(g, ap, RING_Z, P); }
  // coloured border band just inside the canvas edge (e.g. the red stripe framing a black canvas)
  if (A.matBorder) { const inner = R.offset(-0.42); g.fillStyle = A.matBorder; g.beginPath(); R.verts.forEach((v, i) => { const p = P(v.x, v.y, RING_Z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath();
    inner.slice().reverse().forEach((v, i) => { const p = P(v.x, v.y, RING_Z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.fill('evenodd'); }
  // scuffs, boot marks and wear toward the centre
  const wear = A.matWear ?? 0.5; if (wear > 0) { g.save(); g.beginPath(); R.verts.forEach((v, i) => { const p = P(v.x, v.y, RING_Z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.clip();
    const rng = seeded(4242 + R.sides); const cp = P(0, 0, RING_Z); const grd = g.createRadialGradient(cp.x, cp.y, 4, cp.x, cp.y, 70); grd.addColorStop(0, `rgba(60,50,40,${0.09 * wear})`); grd.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = grd; g.fillRect(cp.x - 80, cp.y - 50, 160, 100);
    for (let k = 0; k < 70 * wear; k++) { const rr = Math.sqrt(rng()) * 5.6, an = rng() * 6.28; const p = P(Math.cos(an) * rr, Math.sin(an) * rr, RING_Z); const big = rng();
      g.fillStyle = `rgba(40,30,25,${0.04 + rng() * 0.07})`; g.beginPath(); g.ellipse(p.x, p.y, 1 + big * 5, 0.5 + big * 2.2, 0, 0, 7); g.fill();
      if (rng() > 0.6) { g.strokeStyle = `rgba(30,25,20,${0.08 + rng() * 0.08})`; g.lineWidth = 0.5; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + (rng() - 0.5) * 10, p.y + (rng() - 0.5) * 4); g.stroke(); } }
    g.restore(); }
  // 2026-12-29 realism pass: the lighting rig's hot spot on the canvas, a soft shadow band just inside the ropes (canvas pulled taut
  // over the edge boards) and faint tension creases running in from each corner
  if (A.matLight !== false) { g.save(); g.beginPath(); R.verts.forEach((v, i) => { const p = P(v.x, v.y, RING_Z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.clip();
    const c0 = P(R.cx || 0, R.cy || 0, RING_Z); g.save(); g.translate(c0.x, c0.y); g.scale(1, 0.5); const hl = g.createRadialGradient(0, 0, 4, 0, 0, 110); hl.addColorStop(0, 'rgba(255,248,230,0.10)'); hl.addColorStop(0.6, 'rgba(255,248,230,0.03)'); hl.addColorStop(1, 'rgba(0,0,0,0.10)'); g.fillStyle = hl; g.fillRect(-130, -130, 260, 260); g.restore();
    const inner = R.offset(-0.55); g.fillStyle = 'rgba(0,0,0,0.07)'; g.beginPath(); R.verts.forEach((v, i) => { const p = P(v.x, v.y, RING_Z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); inner.slice().reverse().forEach((v, i) => { const p = P(v.x, v.y, RING_Z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.fill('evenodd');
    g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineWidth = 0.5; R.verts.forEach((v, i) => { const cx = R.cx || 0, cy = R.cy || 0; for (const k of [-0.07, 0, 0.07]) { const a = P(v.x, v.y, RING_Z); const tx = v.x + (cx - v.x) * 0.22 + (v.y - cy) * k, ty = v.y + (cy - v.y) * 0.22 - (v.x - cx) * k; const b2 = P(tx, ty, RING_Z); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b2.x, b2.y); g.stroke(); } });
    g.restore(); }
  // centre logo / text
  g.save(); const cp = P(0, 0, RING_Z); r.ST(g, KX, KY, -KX, KY, cp.x, cp.y);
  const ml = cachedImg(A.matLogo); if (ml) { const s = 5.5 / Math.max(ml.width, ml.height) * (A.matLogoSize || 1); g.globalAlpha = 0.88; g.drawImage(ml, -ml.width * s / 2, -ml.height * s / 2, ml.width * s, ml.height * s); g.globalAlpha = 1; }
  else if (A.matText) { g.fillStyle = A.matTextColor || '#b8b2a4'; g.font = 'bold 1.3px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.rotate(-Math.PI / 4); g.fillText(A.matText, 0, 0, 9); }
  g.restore();
  // canvas edge where it wraps the apron
  g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 0.8; g.beginPath(); R.verts.forEach((v, i) => { const p = P(v.x, v.y, RING_Z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.stroke();
  g.strokeStyle = shade(mat, -0.3); g.lineWidth = 0.6; g.beginPath(); ap.forEach((v, i) => { const p = P(v.x, v.y, RING_Z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.stroke();
}

// ---------------- crowd ----------------
const SKINS = ['#f0c8a0', '#e8b890', '#c99068', '#a8704a', '#8a5a3a', '#5a3a22'];
const HAIRC = ['#1a1210', '#2a1a10', '#4a3020', '#8a6030', '#c8a060', '#3a3a3a', '#d8d8d8', '#a02818'];
const HAIRS = ['short', 'short', 'short', 'long', 'bald', 'cap', 'cap', 'afro', 'bun'];
export function seats(r, A, R) {
  const rng = seeded(1234); const cols = A.crowdColors || ['#c44', '#36c', '#dc4', '#4a6', '#ddd']; const dens = A.crowd ?? 0.8; const signs = A.signs ?? 0.07; const out = [];
  const r2 = r.ring2;
  for (let row = 0; row < Math.max(0, Math.min(16, A.crowdRows ?? 9)); row++) { const poly = R.offset(R.apronW + R.floorW + 1.0 + row * 0.85); for (let i = 0; i < poly.length; i++) { const a = poly[i], c2 = poly[(i + 1) % poly.length]; const L = Math.hypot(c2.x - a.x, c2.y - a.y);
    for (let s = 0; s < L; s += (A.crowdGap || 0.62)) { if (rng() > dens) { rng(); continue; } const k = s / L; const x = a.x + (c2.x - a.x) * k + rng() * 0.2, y = a.y + (c2.y - a.y) * k + rng() * 0.2;
      const front = (x + y) > 0 && R.edges[i] && R.edges[i].front; if (r.nearStage(x, y)) continue; if (r.stageRect && A.ramp !== false) { const sp = r.P(x, y, row * 3.5); const sr = r.stageRect; if (sp.x > sr.x0 && sp.x < sr.x1 && sp.y - 16 < sr.y1 && sp.y > sr.y0) continue; }
      if (r2 && r2.R.sd(x - r2.dx, y - r2.dy) < r2.R.apronW + r2.R.floorW + 0.6) continue;
      const big = rng(); const fanO = ({ x, y, z: row * 3.5, row, front, c: cols[Math.floor(rng() * cols.length)], c2: cols[Math.floor(rng() * cols.length)], skin: SKINS[Math.floor(rng() * SKINS.length)], hair: HAIRC[Math.floor(rng() * HAIRC.length)], hs: HAIRS[Math.floor(rng() * HAIRS.length)],
        sc: big < 0.1 ? 0.78 : big > 0.85 ? 1.12 : 1, wd: big > 0.85 ? 1.25 : 0.9 + rng() * 0.25, stripe: rng() > 0.8, ph: rng() > 0.5 ? 1 : 0, cheer: rng() > 0.35, clap: rng() > 0.6, sign: rng() < signs, signC: ['#ffffff', '#ffe066', '#ffffff', '#ff9ec0', '#9ee6ff'][Math.floor(rng() * 5)], ink: ['#c01020', '#1030c0', '#101010', '#108030'][Math.floor(rng() * 4)], seed: rng() }); if (A.crowdStand) fanO.stand = rng() < A.crowdStand; /* some fans on their feet (NXT Arena); extra rng only when set, so other crowds are unchanged */ out.push(fanO); } } }
  out.sort((p, q) => (p.x + p.y) - (q.x + q.y)); return out;
}
/** One fan as pixel art. p = design-space point of the seat; layer pixels = design × Z. fr: 0 idle, 1 bob, 2 cheer. */
export function fan(g, s, fr, Z, p, front) {
  const u = Z * s.sc; const R = v => Math.round(v); const X = R(p.x * Z), Y = R(p.y * Z);
  const bob = fr === 1 && s.ph ? R(Z) : fr === 2 && !s.cheer && s.ph ? R(Z) : 0; const up = fr === 2 && s.cheer;
  const bw = Math.max(3, R(5.6 * u * s.wd)), th = Math.max(3, R(6.6 * u * (s.stand ? 1.45 : 1))), hw = Math.max(2, R(4 * u)), hh = Math.max(2, R(4.2 * u));
  const top = Y - th - bob, hx = X - (hw >> 1), hy = top - hh + R(0.6 * u);
  const dark = front ? -0.55 : 0; const shirt = shade(s.c, dark - 0.05), skin = shade(s.skin, front ? -0.5 : 0), hair = shade(s.hair, front ? -0.3 : 0);
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // outline block
  rect(OUT, X - (bw >> 1) - 1, top - 1, bw + 2, th + 1); rect(OUT, hx - 1, hy - 1, hw + 2, hh + 2);
  rect(shirt, X - (bw >> 1), top, bw, th); rect(shade(shirt, -0.3), X - (bw >> 1), top, 1, th); rect(shade(shirt, 0.2), X + (bw >> 1) - 1, top + 1, 1, th - 2);
  if (s.stripe && !front) rect(shade(s.c2, 0), X - (bw >> 1), top + R(2 * u), bw, Math.max(1, R(u)));
  rect(skin, hx, hy, hw, hh);
  if (!front && hw >= 3) { rect('#1b1016', hx + 1, hy + (hh >> 1), 1, 1); rect('#1b1016', hx + hw - 2, hy + (hh >> 1), 1, 1); }
  // hair
  if (s.hs === 'short') rect(hair, hx, hy, hw, Math.max(1, R(1.2 * u)));
  else if (s.hs === 'long') { rect(hair, hx, hy, hw, Math.max(1, R(1.2 * u))); rect(hair, hx - 1, hy, 1, hh + R(2 * u)); rect(hair, hx + hw, hy, 1, hh + R(2 * u)); }
  else if (s.hs === 'cap') { rect(s.c2, hx - 1, hy - 1, hw + 2, Math.max(2, R(1.5 * u))); rect(shade(s.c2, -0.3), hx + hw - 1, hy + R(1.1 * u), 2, 1); }
  else if (s.hs === 'afro') { rect(hair, hx - 1, hy - R(1.2 * u), hw + 2, R(2.2 * u)); }
  else if (s.hs === 'bun') { rect(hair, hx, hy, hw, Math.max(1, R(u))); rect(hair, hx + (hw >> 1) - 1, hy - R(1.2 * u), 2, R(1.2 * u)); }
  if (front) { if (up) { rect(skin, X - (bw >> 1) - 1, top - R(4 * u), 1, R(4 * u)); rect(skin, X + (bw >> 1), top - R(4 * u), 1, R(4 * u)); } return; }
  // arms
  if (s.sign && (fr !== 0 || s.ph)) { const sw = R(10 * u), sh = R(6 * u), sx = X - (sw >> 1), sy = hy - sh - (up ? R(3 * u) : R(u));
    rect(skin, X - (bw >> 1), sy + sh, 1, top - sy - sh + 1); rect(skin, X + (bw >> 1) - 1, sy + sh, 1, top - sy - sh + 1);
    rect(OUT, sx - 1, sy - 1, sw + 2, sh + 2); rect(s.signC, sx, sy, sw, sh); const ln = Math.max(1, R(u * 0.8)); for (let k = 0; k < 2; k++) { const y = sy + R((1.2 + k * 2.4) * u); let x = sx + R(u); const rng = seeded(Math.floor(s.seed * 1e6) + k); while (x < sx + sw - R(u)) { const w = Math.max(1, R((1 + rng() * 2.2) * u)); if (x + w > sx + sw - R(u)) break; rect(s.ink, x, y, w, ln); x += w + 1; } } return; }
  if (up) { const ah = R(4.5 * u); rect(OUT, X - (bw >> 1) - 1, top - ah - 1, 3, ah + 1); rect(OUT, X + (bw >> 1) - 2, top - ah - 1, 3, ah + 1); rect(skin, X - (bw >> 1), top - ah, 1, ah); rect(skin, X + (bw >> 1) - 1, top - ah, 1, ah); }
  else if (fr === 2 && s.clap) { rect(skin, X - 1, top + R(2 * u), 2, Math.max(1, R(u))); }
}

// ---------------- barricades ----------------
/** LED barricade (RAW/SmackDown/Rumble...): waist-high on a wrestler standing on the floor (the ring deck is RING_Z 28 'tall' ≈ 4 ft, so
 *  ~22 ≈ 3.2 ft), padded top rail LEDB_RAIL tall, kick plate LEDB_KICK, top LEDB_T deep. led.barricadeH overrides the height. */
export const LEDB_RAIL = 3.6, LEDB_KICK = 1.4, LEDB_T = 0.32;
export function ledBarricadeH(A) { return (A && A.led && +A.led.barricadeH) || 22; }
export function barricades(r, b, fg, A, R, floorP) {
  const P = r.P.bind(r), style = A.barricadeStyle || 'steel', col = A.barricade || '#2b2f3a', topc = A.barricadeTop || '#c9ccd4'; const r2 = r.ring2;
  R.edges.forEach((e, i) => { if (r2 && (e.n.x - e.n.y) > 0.6) return; let a = floorP[i], c2 = floorP[(i + 1) % floorP.length]; if ((a.x - a.y) > (c2.x - c2.y)) { const t = a; a = c2; c2 = t; }
    const g = e.front ? fg : b; const ledB = !!(A.led && A.led.barricade !== false); const hgt = ledB ? ledBarricadeH(A) : 12; /* LED barricades stand waist-high (owner 2027-01-02: 'read as a thin line') */ const p1 = P(a.x, a.y, hgt), p2 = P(c2.x, c2.y, hgt), p3 = P(c2.x, c2.y, 0), p4 = P(a.x, a.y, 0); const L = Math.hypot(c2.x - a.x, c2.y - a.y);
    g.save(); r.ST(g, (p2.x - p1.x) / 100, (p2.y - p1.y) / 100, 0, 1, p1.x, p1.y);
    const cc = e.front ? shade(col, -0.1) : col;
    if (A.led && A.led.barricade !== false) { // LED barricade (render/led.js): the ribbon face is drawn live; here only the black frame + top cap (front sides leave the face empty so the LED shows through under the front-row fans)
      // a real wall: black frame, padded black top rail (rolled highlight + seam) and a kick plate; the LED face between them is live
      if (!e.front) { g.fillStyle = '#050507'; g.fillRect(0, 0, 100, hgt); } const rail = LEDB_RAIL; g.fillStyle = '#0d0d11'; g.fillRect(0, 0, 100, rail); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, 0.5, 100, 0.9);
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 1.4, 100, 0.9); g.fillStyle = '#000'; g.fillRect(0, rail - 0.5, 100, 0.5); const seg = 100 / Math.max(2, Math.round(L / 2.2)); g.fillStyle = 'rgba(0,0,0,0.5)'; for (let x = seg; x < 100; x += seg) g.fillRect(x, 0, 0.5, rail);
      g.fillStyle = '#0a0a0e'; g.fillRect(0, hgt - LEDB_KICK, 100, LEDB_KICK); g.restore();
      // depth: the padded top seen from above (a slab LEDB_T deep, away from the ring) + its outer edge, so it reads as a wall, not a line
      const d = LEDB_T, n = e.n || { x: 0, y: 0 }; const q1 = P(a.x + n.x * d, a.y + n.y * d, hgt), q2 = P(c2.x + n.x * d, c2.y + n.y * d, hgt);
      g.fillStyle = '#16161b'; g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(q2.x, q2.y); g.lineTo(q1.x, q1.y); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.stroke();
      if (e.front) { const o1 = P(a.x + n.x * d, a.y + n.y * d, hgt - rail), o2 = P(c2.x + n.x * d, c2.y + n.y * d, hgt - rail); g.fillStyle = '#0a0a0d'; g.beginPath(); g.moveTo(q1.x, q1.y); g.lineTo(q2.x, q2.y); g.lineTo(o2.x, o2.y); g.lineTo(o1.x, o1.y); g.closePath(); g.fill(); }
      return; }
    if (style === 'padded') { g.fillStyle = cc; g.fillRect(0, 0, 100, hgt); g.fillStyle = shade(topc, -0.1); g.fillRect(0, 0, 100, 3); g.fillStyle = shade(topc, 0.3); g.fillRect(0, 0, 100, 0.8); g.fillStyle = 'rgba(0,0,0,0.3)'; const seg = 100 / Math.max(2, Math.round(L / 2.2)); for (let x = seg; x < 100; x += seg) g.fillRect(x, 3, 0.5, hgt - 3); 
      if (A.barricadeDetail) { const sx = 100 / (L * 12); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, 1, 100, 0.9); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 3, 100, 0.6); g.fillRect(0, hgt - 2.2, 100, 2.2); /* rounded top roll + a kick strip at the foot */
        g.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = seg; x < 100; x += seg) g.fillRect(x + 0.5, 3.6, Math.max(0.3, sx * 0.8), hgt - 6); /* each pad's edge catches the light */ g.fillStyle = 'rgba(255,255,255,0.045)'; for (let x = seg / 2; x < 100; x += seg) g.fillRect(x - sx * 2, 6.5, sx * 4, 0.5); } } /* velcro strap across each pad */
    else { g.fillStyle = rgba(cc, 0.55); g.fillRect(0, 1.5, 100, hgt - 1.5); g.fillStyle = shade(topc, -0.25); g.fillRect(0, 0, 100, 2); g.fillStyle = shade(topc, 0.35); g.fillRect(0, 0, 100, 0.6); g.fillStyle = shade(topc, -0.35); g.fillRect(0, hgt - 1.6, 100, 1.6);
      const bars = Math.round(L * 2.6); for (let k = 0; k <= bars; k++) { const x = k * 100 / bars; g.fillStyle = shade(topc, -0.45); g.fillRect(x, 2, 0.9 * 100 / (L * 12), hgt - 3.5); }
      const feet = Math.max(2, Math.round(L / 2.5)); g.fillStyle = '#2a2c30'; for (let k = 0; k <= feet; k++) g.fillRect(k * 100 / feet - 1, hgt - 0.6, 2, 0.6); }
    const bl = cachedImg(A.barricadeLogo); if (bl) { const n = Math.max(1, Math.round(L / 5)); const h = hgt - (style === 'padded' ? 4.5 : 4), w = Math.min(100 / n - 4, bl.width / bl.height * h * (100 / (L * 12.3))); g.globalAlpha = 0.95; for (let k = 0; k < n; k++) g.drawImage(bl, (k + 0.5) * 100 / n - w / 2, style === 'padded' ? 3.6 : 2.6, w, h); g.globalAlpha = 1; }
    else if (A.barricadeText) { g.fillStyle = style === 'padded' ? topc : '#e8eaef'; g.font = 'bold 6px sans-serif'; g.textAlign = 'center'; for (let k = 0; k < 3; k++) g.fillText(A.barricadeText, 17 + k * 33, 9, 30); }
    g.restore(); });
}

// ---------------- ring post (pre-rendered pixel sprite) ----------------
// Posts stand at the true corners of the platform (RingGeo.postPos) and the skirt wraps them, so only the part above the
// mat is drawn: a round steel post (with connector bars out to the turnbuckles — the big-promotion look) or a square post
// (indie look). Logo plate / accent band sit on the post between the mat and the bottom turnbuckle, where it shows.
export function postSprite(r, A) {
  const Z = r.ZM, round = A.postStyle !== 'square', w = Math.max(4, Math.round((round ? 4.0 : 4.6) * Z)), h = Math.round((POST_Z + 1) * Z) + 2; const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2; const g = c.getContext('2d');
  const col = A.posts || '#8a9098';
  g.fillStyle = OUT; g.fillRect(0, 1, w + 2, h + 1);
  if (round) { for (let x = 0; x < w; x++) { const t = x / (w - 1); const k = t < 0.14 ? -0.45 : t < 0.32 ? 0.42 : t < 0.5 ? 0.16 : t < 0.8 ? -0.1 : -0.4; g.fillStyle = shade(col, k); g.fillRect(x + 1, 2, 1, h - 1); }
    g.fillStyle = shade(col, 0.5); g.fillRect(2, 0, w - 2, 1); g.fillRect(1, 1, w, Math.max(1, Math.round(Z))); g.fillStyle = OUT; g.fillRect(0, 0, 2, 1); g.fillRect(w, 0, 2, 1); } // rounded cap
  else { const fw = Math.round(w * 0.55); for (let x = 0; x < w; x++) { const lit = x < fw; g.fillStyle = shade(col, lit ? (x === 0 ? 0.32 : 0.12) : (x === w - 1 ? -0.5 : -0.3)); g.fillRect(x + 1, 2, 1, h - 1); }
    g.fillStyle = shade(col, 0.15); g.fillRect(fw + 1, 2, 1, h - 1); // hard corner edge
    g.fillStyle = shade(col, 0.45); g.fillRect(0, 0, w + 2, Math.max(2, Math.round(1.1 * Z))); g.fillStyle = shade(col, -0.25); g.fillRect(0, Math.max(2, Math.round(1.1 * Z)), w + 2, 1); }
  const lg = cachedImg(A.postLogo); const ly = h - Math.round((ROPE_Z[0] - 1.5) * Z), lh = Math.round((ROPE_Z[0] - 3.5) * Z);
  if (A.postAccent) { const bw = Math.max(1, Math.round(0.8 * Z)); g.fillStyle = A.postAccent; g.fillRect(1, ly - bw, w, bw); g.fillRect(1, h - bw, w, bw); }
  if (lg) { const sm = fitImage(lg, w - 2, lh, ''); g.drawImage(sm, 1 + Math.round((w - sm.width) / 2) + 1, ly + Math.round((lh - sm.height) / 2)); }
  c.post = { w: w + 2, h: h + 2 }; return c;
}
/** An image resampled ONCE with smoothing to an exact pixel box (aspect kept), optionally with a 1-px outline in `outline`
 *  colour; drawn 1:1 afterwards so logos stay crisp and readable at any size (no nearest-neighbour shimmer). Cached. */
const fitCache = new Map();
export function fitImage(img, bw, bh, outline) { bw = Math.max(1, Math.round(bw)); bh = Math.max(1, Math.round(bh)); const key = String(img.src || '').slice(-80) + '|' + img.width + 'x' + img.height + '|' + bw + 'x' + bh + '|' + (outline || '');
  const hit = fitCache.get(key); if (hit) return hit; const o = outline ? 1 : 0; const s = Math.min((bw - 2 * o) / img.width, (bh - 2 * o) / img.height); const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
  let src = img, sw = img.width, sh = img.height; while (sw / 2 > w && sh / 2 > h) { const t = document.createElement('canvas'); t.width = Math.round(sw / 2); t.height = Math.round(sh / 2); const tg = t.getContext('2d'); tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'high'; tg.drawImage(src, 0, 0, t.width, t.height); src = t; sw = t.width; sh = t.height; } // halve down for a clean downscale
  const c = document.createElement('canvas'); c.width = w + 2 * o; c.height = h + 2 * o; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (o) { const t = document.createElement('canvas'); t.width = w; t.height = h; const tg = t.getContext('2d'); tg.imageSmoothingEnabled = true; tg.drawImage(src, 0, 0, w, h); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = outline; tg.fillRect(0, 0, w, h);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) g.drawImage(t, o + dx, o + dy); }
  g.drawImage(src, o, o, w, h);
  try { const id = g.getImageData(0, 0, c.width, c.height), d = id.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] < 70 ? 0 : d[i] > 170 ? 255 : d[i]; g.putImageData(id, 0, 0); } catch (e) { } // hard print edge, not blur
  if (fitCache.size > 160) fitCache.clear(); fitCache.set(key, c); return c; }

// ---------------- turnbuckle covers ----------------
/** style: 'felt' (rounded plush felt pads), 'long' (long thick horizontal rectangular pads), 'classic' (sized by rope type: kind).
 *  wpx/hpx = the pad's on-screen size for this corner (a long pad seen end-on in a side corner is narrow). */
export function padSprite(r, kind, color, stitch, logo, style = 'classic', wpx = 0, hpx = 0, outline = '') {
  const key = style + kind + color + (stitch || '') + (logo || '') + wpx + 'x' + hpx + outline; if (r.padCache.has(key)) return r.padCache.get(key);
  const Z = r.ZM; const dims = { big: [7.4, 6.6], mid: [5.6, 4.8], small: [4.4, 3.8] }[kind] || [5, 4.4];
  const w = Math.max(4, wpx || Math.round(dims[0] * Z)), h = Math.max(4, hpx || Math.round(dims[1] * Z)); const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2; const g = c.getContext('2d');
  const rr = style === 'felt' ? Math.max(2, Math.round(Math.min(w, h) * 0.42)) : style === 'long' ? Math.max(1, Math.round(Z * 0.7)) : kind === 'big' ? Math.max(2, Math.round(Z * 1.6)) : Math.max(1, Math.round(Z * 0.8));
  const inRound = (x, y) => { const cx = x < rr ? rr - x : x >= w - rr ? x - (w - rr - 1) : 0, cy = y < rr ? rr - y : y >= h - rr ? y - (h - rr - 1) : 0; return cx * cx + cy * cy <= rr * rr + 0.5; };
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) { const ins = x >= 0 && y >= 0 && x < w && y < h && inRound(x, y); if (!ins) { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < w && Y < h && inRound(X, Y); }); if (nb) { g.fillStyle = OUT; g.fillRect(x + 1, y + 1, 1, 1); } continue; }
    let k = 0;
    if (style === 'felt') { const u = x / Math.max(1, w - 1), v = y / Math.max(1, h - 1); k = 0.22 - (u * 0.3 + v * 0.42); if (y <= 0) k += 0.12; if ((x * 7 + y * 13) % 5 === 0) k += 0.05; } // soft plush light + felt grain
    else if (style === 'long') { if (y <= 0) k = 0.32; else if (y === 1) k = 0.14; else if (y >= h - 2) k = -0.4; else if (x <= 0) k = 0.1; else if (x >= w - 1) k = -0.28; if (y === (h >> 1)) k -= 0.12; } // thick block, centre seam
    else { if (y <= 0 || x <= 0) k = 0.28; else if (y >= h - 2) k = -0.35; else if (x >= w - 2) k = -0.22; if (kind === 'big' && y === 1 && x > rr && x < w - rr) k = 0.45; }
    g.fillStyle = shade(color, k); g.fillRect(x + 1, y + 1, 1, 1); }
  if (w >= 6 && h >= 5) { g.fillStyle = stitch || shade(color, style === 'felt' ? 0.35 : kind === 'big' ? 0.5 : 0.42); const i = Math.max(1, Math.round(Z * (style === 'felt' ? 1.3 : style === 'long' ? 0.7 : kind === 'big' ? 1.1 : 0.8))); // dashed inset seam
    for (let x = i + 1; x < w - i; x += 2) { if (inRound(x, i)) g.fillRect(x + 1, i + 1, 1, 1); if (inRound(x, h - i - 1)) g.fillRect(x + 1, h - i, 1, 1); } for (let y = i + 2; y < h - i; y += 2) { if (inRound(i, y)) g.fillRect(i + 1, y + 1, 1, 1); if (inRound(w - i - 1, y)) g.fillRect(w - i, y + 1, 1, 1); } }
  const img = cachedImg(logo); if (img && w >= 6) { const m = style === 'long' ? 1 : 2; const sm = fitImage(img, w - 2 * m - 1, h - 2 * m - 1, outline); g.drawImage(sm, 1 + Math.round((w - sm.width) / 2), 1 + Math.round((h - sm.height) / 2)); }
  r.padCache.set(key, c); return c;
}

// ---------------- ropes as crisp pixel spans ----------------
/** a,b = canvas-pixel endpoints; sag/wobble in pixels; st = ropeStyle(); colours per rope. */
export function ropeSpan(g, a, b, sag, th, col, tape, st) {
  const dx = b.x - a.x, dy = b.y - a.y, horiz = Math.abs(dx) >= Math.abs(dy); const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  const L = steps; const tapes = st.tapes || 0, tw = Math.max(1, Math.round(st.tapeW * (th / Math.max(1, st.th)) * 1.1));
  const band = Math.max(2, Math.round(th * 1.2)); // taped bullrope: tape-colour bands near each end
  const isTape = d => { if (st.wrap) return (d > band && d <= band * 2) || (d >= L - band * 2 && d < L - band); if (!tapes) return false; for (let j = 0; j < tapes; j++) { const c = (j + 0.5) / tapes * L; if (Math.abs(d - c) <= tw / 2) return true; } return false; };
  const out = new Path2D(), base = new Path2D(), hi = new Path2D(), lo = new Path2D(), tp = new Path2D(), tpHi = new Path2D(), tw2 = new Path2D(), barb = new Path2D();
  const bstep = st.wire ? 6 : 7;
  for (let s = 0; s <= steps; s++) { const u = s / steps; const x = Math.round(a.x + dx * u), y = Math.round(a.y + dy * u + sag * 4 * u * (1 - u)); const t = isTape(s);
    if (horiz) { out.rect(x, y - 1, 1, th + 2); const P = t ? tp : base; P.rect(x, y, 1, th);
      if (!t) { if (st.gloss > 0.4) hi.rect(x, y, 1, 1); else if (th > 2 && (x & 1)) hi.rect(x, y, 1, 1); if (th > 1) lo.rect(x, y + th - 1, 1, 1); if (st.twist && ((x + (th > 2 ? 0 : 1)) % 3 === 0)) tw2.rect(x, y + ((x / 3 | 0) % th), 1, 1); if (st.wrap && th > 2 && (x % 4) === 0) tw2.rect(x, y + 1 + ((x / 4 | 0) % (th - 1)), 1, 1); } else { tpHi.rect(x, y, 1, 1); }
      if (st.barbs && s > 2 && s < steps - 2 && s % bstep === 0) { barb.rect(x - 1, y - 2, 1, 1); barb.rect(x + 1, y - 2, 1, 1); barb.rect(x, y - 1, 1, th + 2); barb.rect(x - 1, y + th + 1, 1, 1); barb.rect(x + 1, y + th + 1, 1, 1); }
      if (st.barbs && !st.wire && s % 3 === 1) barb.rect(x, y + (s / 3 | 0) % Math.max(1, th), 1, 1); }
    else { out.rect(x - 1, y, th + 2, 1); const P = t ? tp : base; P.rect(x, y, th, 1); if (!t) { hi.rect(x, y, 1, 1); if (th > 1) lo.rect(x + th - 1, y, 1, 1); }
      if (st.barbs && s > 2 && s < steps - 2 && s % bstep === 0) { barb.rect(x - 2, y - 1, 1, 1); barb.rect(x - 2, y + 1, 1, 1); barb.rect(x - 1, y, th + 2, 1); barb.rect(x + th + 1, y - 1, 1, 1); barb.rect(x + th + 1, y + 1, 1, 1); } } }
  if (!st.wire) { g.fillStyle = OUT; g.fill(out); }
  g.fillStyle = col; g.fill(base); if (th > 1) { g.fillStyle = shade(col, -0.38); g.fill(lo); } g.fillStyle = shade(col, st.gloss > 0.4 ? 0.62 : 0.22); g.fill(hi);
  if (st.twist || st.wrap) { g.fillStyle = shade(col, -0.25); g.fill(tw2); }
  if (tapes || st.wrap) { g.fillStyle = tape; g.fill(tp); g.fillStyle = shade(tape, 0.35); g.fill(tpHi); }
  if (st.barbs) { g.fillStyle = st.wire ? '#e4e8ee' : '#b8bec8'; g.fill(barb); }
}
/** turnbuckle hardware from post pixel `p` toward pad pixel `q`: thin eyebolt/turnbuckle, or (bar) a round-post connector bar */
export function hardware(g, p, q, Z, hidden, bar) { const dx = q.x - p.x, dy = q.y - p.y, n = Math.max(1, Math.round(Math.hypot(dx, dy))); const t = bar ? Math.max(2, Math.round(Z * 0.9)) : 1;
  for (let s = 0; s <= n; s++) { const x = Math.round(p.x + dx * s / n), y = Math.round(p.y + dy * s / n); g.fillStyle = OUT; g.fillRect(x - 1, y - 1, t + 2, t + 2); }
  for (let s = 0; s <= n; s++) { const x = Math.round(p.x + dx * s / n), y = Math.round(p.y + dy * s / n); if (bar) { g.fillStyle = '#aab2bc'; g.fillRect(x, y, t, t); g.fillStyle = '#e8edf2'; g.fillRect(x, y, t, 1); if (t > 2) { g.fillStyle = '#6a727c'; g.fillRect(x, y + t - 1, t, 1); } } else { g.fillStyle = hidden ? '#26282e' : s % 3 === 0 ? '#eef2f6' : '#9aa2ac'; g.fillRect(x, y, 1, 1); } } if (hidden && !bar) return;
  const r = Math.max(1, Math.round(Z * (bar ? 1.2 : 0.9))); g.fillStyle = bar ? '#7c848e' : '#5c636c'; g.fillRect(Math.round(p.x) - r, Math.round(p.y) - r, r * 2 + 1, r * 2 + 1); g.fillStyle = '#d8dde3'; g.fillRect(Math.round(p.x) - r, Math.round(p.y) - r, r * 2 + 1, 1);
}
/** on-screen size of a turnbuckle pad at corner i: long pads are wide when you face them, narrow seen end-on */
function padDims(R, i, style, kind, Z) { if (style !== 'felt' && style !== 'long') return [0, 0]; const d = R.cornerDir(i); const t = { x: -d.y, y: d.x };
  const faceW = style === 'long' ? 0.95 : 0.56, depth = style === 'long' ? 0.32 : 0.4, hgt = style === 'long' ? 5.2 : 7.4;
  const w = Math.max(Math.abs(t.x - t.y) * KX * faceW, Math.abs(d.x - d.y) * KX * depth, style === 'long' ? 4.2 : 4.6);
  return [Math.round(w * Z), Math.round(hgt * Z)]; }
/** draw posts, hardware, pads and ropes of one ring into g (pixel space). which: 'back' | 'front' | 'all'. X(x,y,z) -> canvas pixel. */
export function ringRopes(r, g, A, R, X, which, ropeFx) {
  const st = ropeStyle(A.ropeType), Z = r.ZM; const ropes = A.ropes || ['#d01c28', '#f4f4f4', '#1f48c8']; const tapes = A.tapes || [A.tape || '#f2f2f2', A.tape || '#f2f2f2', A.tape || '#f2f2f2']; const pads = A.pads || ropes;
  const th = st.wire ? Math.max(1, Math.round(st.th * Z)) : Math.max(2, Math.round(st.th * Z)); const n = R.verts.length; const padStyle = A.padStyle || 'classic', bar = A.postStyle !== 'square';
  const post = r.postSprite; const barbedOpt = r.m && r.m.rules && r.m.rules.barbed && !st.barbs && !st.none;
  // A back/side post stands behind its turnbuckles, so the pads are painted over it. The post nearest the camera stands IN
  // FRONT of its turnbuckles (they're on its inner side, facing the ring), so there the ropes go down first, then the
  // hardware and pads, and the post last, on top — the ropes end at the post's inner side instead of crossing in front of it.
  const drawPost = (i, front) => { const v = R.postPos(i); const t = X(v.x, v.y, RING_Z + POST_Z); const stand = () => { g.drawImage(post, Math.round(t.x - post.post.w / 2), Math.round(t.y) - 1); if (r.led) r.led.drawPost(r, g, R, i, X); }; // LED arenas: the post's LED column
    if (!front) stand(); if (st.none) { if (front) stand(); return; } // posts only
    ROPE_Z.forEach((rz, k) => { const pi = 2 - k; const pp = R.padPos(i); const q = X(pp.x, pp.y, RING_Z + rz); const pc = (A.padColors && A.padColors[i] && A.padColors[i][pi]) || pads[pi] || '#c00';
      hardware(g, X(v.x, v.y, RING_Z + rz), q, Z, !st.connectors && !bar, bar);
      if (st.wire && padStyle === 'classic') return; // bare wire strands: no covers in the classic look
      const [pw, ph] = padDims(R, i, padStyle, st.pad, Z);
      const sp = padSprite(r, st.pad, pc, A.padStitch, pi === 0 || padStyle === 'long' ? ((A.padLogos && A.padLogos[i]) || A.padLogo) : null, padStyle, pw, ph, A.padLogoOutline || ''); g.drawImage(sp, Math.round(q.x - sp.width / 2), Math.round(q.y - sp.height / 2)); }); if (front) stand(); };
  const drawEdge = e => { if (st.none) return; let wob = 0; const fx = ropeFx && ropeFx[e.i]; if (fx) { fx.t += 1 / 60; wob = Math.sin(fx.t * 40) * Math.max(0, 1 - fx.t * 2.5) * 2.2 * st.wobble * (fx.shiver || 1); if (fx.t > 0.6) delete ropeFx[e.i]; }
    const lean = ropeFx && !st.wire && r.ropeLean ? r.ropeLean[e.i] : null; const ia = R.verts.indexOf(e.a), ib = R.verts.indexOf(e.b); const pa = ia >= 0 ? R.padPos(ia, 0.04) : e.a, pb = ib >= 0 ? R.padPos(ib, 0.04) : e.b;
    // Phase 5: a body hitting the ropes stretches them outward at the contact point (u along the edge), then they twang back
    const str = fx && fx.u !== undefined ? Math.max(0, Math.sin(Math.min(1, fx.t * 7) * Math.PI * 0.5)) * Math.exp(-Math.max(0, fx.t - 0.14) * 9) * Math.cos(Math.max(0, fx.t - 0.14) * 38) * 0.42 * (fx.amp || 1) * (st.bounce || 1) : 0;
    ROPE_Z.forEach((rz, k) => { const ri = 2 - k; const a = X(pa.x, pa.y, RING_Z + rz), b = X(pb.x, pb.y, RING_Z + rz); const col = st.wire ? '#9aa2ac' : (ropes[ri] || '#eee');
      if (Math.abs(str) > 0.02) { const kk = [0.75, 1, 0.55][k] || 0.7, u = fx.u; const mx = pa.x + (pb.x - pa.x) * u + e.n.x * str * kk, my = pa.y + (pb.y - pa.y) * u + e.n.y * str * kk; const c = X(mx, my, RING_Z + rz - Math.abs(str) * 3 * kk);
        ropeSpan(g, a, c, st.sag * Z * u, th, col, tapes[ri] || '#eee', st); ropeSpan(g, c, b, st.sag * Z * (1 - u), th, col, tapes[ri] || '#eee', st); }
      else if (lean && lean.amt > 0.01) { const kk = [0.8, 1, 0.6][k] || 0.7, u = lean.u; const d = lean.amt * kk * (st.bounce || 1); const c = X(pa.x + (pb.x - pa.x) * u + e.n.x * d, pa.y + (pb.y - pa.y) * u + e.n.y * d, RING_Z + rz - d * 2.2);
        ropeSpan(g, a, c, st.sag * Z * u, th, col, tapes[ri] || '#eee', st); ropeSpan(g, c, b, st.sag * Z * (1 - u), th, col, tapes[ri] || '#eee', st); } // body weight against the ropes (Renderer.ropeLeans)
      else ropeSpan(g, a, b, (st.sag + Math.abs(wob) * 0.5) * Z, th, col, tapes[ri] || '#eee', st);
      if (barbedOpt) { g.fillStyle = '#c8ccd4'; const nn = 12; for (let s = 1; s < nn; s++) { const px = a.x + (b.x - a.x) * s / nn, py = a.y + (b.y - a.y) * s / nn + st.sag * Z * 4 * (s / nn) * (1 - s / nn); g.fillRect(Math.round(px), Math.round(py) - 2, 1, th + 4); g.fillRect(Math.round(px) - 1, Math.round(py) + (th >> 1), 3, 1); } } }); };
  const isFrontPost = i => R.edges[i].front && R.edges[(i - 1 + n) % n].front;
  if (which !== 'front') { R.edges.forEach(e => { if (!e.front) drawEdge(e); }); R.verts.forEach((v, i) => { if (!isFrontPost(i)) drawPost(i); }); }
  if (which !== 'back') { R.edges.forEach(e => { if (e.front) drawEdge(e); }); R.verts.forEach((v, i) => { if (isFrontPost(i)) drawPost(i, true); }); }
}
export function staticRopes(r, g, A, R, P) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const Z = r.ZM; ringRopes(r, g, A, R, (x, y, z) => { const p = P(x, y, z); return { x: p.x * Z, y: p.y * Z }; }, 'all', null); g.restore(); }

// ---------------- venues (Phase 3 Build-An-Arena) ----------------
const SKY = { day: ['#5aa8ec', '#bfe4ff'], dusk: ['#2a2058', '#f08a4a'], night: ['#05060f', '#141a34'] };
/** Backdrop + floor texture for the arena's venue, painted into the static background layer (b) behind everything. */
export function venueBackdrop(r, b, A, G, LW, LH) { const v = A.venue || 'arena', P = r.P.bind(r); const tod = A.timeOfDay || 'night'; const rng = seeded(777);
  if (EXTRA_VENUES[v]) return EXTRA_VENUES[v].backdrop(r, b, A, G, LW, LH);
  const open = ['stadium', 'backyard', 'beach', 'outdoor'].includes(v);
  if (open) { const sk = SKY[tod] || SKY.night; const gr = b.createLinearGradient(0, 0, 0, LH * 0.55); gr.addColorStop(0, sk[0]); gr.addColorStop(1, sk[1]); b.fillStyle = gr; b.fillRect(0, 0, LW, LH);
    if (tod === 'night') { b.fillStyle = '#e8ecff'; for (let i = 0; i < 90; i++) b.fillRect(Math.round(rng() * LW), Math.round(rng() * LH * 0.45), 1, 1); b.fillStyle = '#f4f0d8'; b.beginPath(); b.arc(LW * 0.82, 50, 10, 0, 7); b.fill(); }
    else { b.fillStyle = tod === 'dusk' ? '#ffb060' : '#fff6c0'; b.beginPath(); b.arc(LW * 0.8, tod === 'dusk' ? 150 : 60, tod === 'dusk' ? 22 : 16, 0, 7); b.fill(); b.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 6; i++) { const x = rng() * LW, y = 30 + rng() * 120; b.fillRect(Math.round(x), Math.round(y), 30 + rng() * 40, 4); b.fillRect(Math.round(x + 8), Math.round(y - 3), 20, 3); } } }
  const floorAll = G.offset(G.apronW + G.floorW + 30);
  if (v === 'beach') { b.fillStyle = '#2a7ac8'; b.fillRect(0, LH * 0.3, LW, LH * 0.12); b.fillStyle = '#5ab0e8'; for (let i = 0; i < 40; i++) b.fillRect(Math.round(rng() * LW), Math.round(LH * 0.3 + rng() * LH * 0.12), 6, 1); b.fillStyle = '#e6cf98'; b.fillRect(0, LH * 0.42, LW, LH); b.fillStyle = '#f4f4f4'; b.fillRect(0, Math.round(LH * 0.418), LW, 2);
    b.fillStyle = 'rgba(160,130,80,0.25)'; for (let i = 0; i < 400; i++) b.fillRect(Math.round(rng() * LW), Math.round(LH * 0.42 + rng() * LH * 0.58), 1, 1);
    for (let i = 0; i < 3; i++) { const x = 60 + i * 140 + rng() * 40, y = LH * 0.46; b.fillStyle = '#7a5530'; b.fillRect(x, y - 40, 3, 40); b.fillStyle = '#3a9a40'; for (let k = 0; k < 5; k++) { b.beginPath(); b.ellipse(x + 1 + Math.cos(k * 1.25) * 12, y - 42 + Math.sin(k * 1.25) * 4, 13, 3, k * 1.25, 0, 7); b.fill(); } } return; }
  if (v === 'backyard') { b.fillStyle = '#4a8a34'; r.poly(b, floorAll, 0); b.fillStyle = 'rgba(30,80,20,0.35)'; for (let i = 0; i < 700; i++) b.fillRect(Math.round(rng() * LW), Math.round(LH * 0.25 + rng() * LH * 0.75), 1, 2);
    // wooden privacy fence across the back + a kiddie pool and a lawn chair
    const y0 = LH * 0.3; b.fillStyle = '#a07a4a'; b.fillRect(0, y0 - 60, LW, 60); b.fillStyle = '#7a5a34'; for (let x = 0; x < LW; x += 9) b.fillRect(x, y0 - 62, 2, 62); b.fillStyle = '#c89a60'; b.fillRect(0, y0 - 44, LW, 3); b.fillRect(0, y0 - 16, LW, 3);
    const kp = P(-8, 9, 0); b.fillStyle = '#3ab0e8'; b.beginPath(); b.ellipse(kp.x, kp.y, 26, 11, 0, 0, 7); b.fill(); b.strokeStyle = '#ff6aa0'; b.lineWidth = 3; b.stroke(); b.fillStyle = 'rgba(255,255,255,0.6)'; b.fillRect(kp.x - 10, kp.y - 3, 8, 1); b.fillRect(kp.x + 4, kp.y + 2, 6, 1);
    const ch = P(9, -9, 0); b.fillStyle = '#e8e8e8'; b.fillRect(ch.x - 6, ch.y - 10, 12, 2); b.fillRect(ch.x - 6, ch.y - 10, 2, 10); b.fillRect(ch.x + 4, ch.y - 6, 2, 6); b.fillStyle = '#3a7ad0'; b.fillRect(ch.x - 5, ch.y - 9, 10, 2); return; }
  if (v === 'stadium') { b.fillStyle = '#3e7a34'; r.poly(b, floorAll, 0); b.fillStyle = 'rgba(255,255,255,0.12)'; for (let k = -40; k < 40; k += 4) { const p = P(k, -40, 0), q = P(k + 2, 40, 0); b.fillRect(0, 0, 0, 0); b.save(); b.beginPath(); b.moveTo(P(k, -40, 0).x, P(k, -40, 0).y); b.lineTo(P(k + 2, -40, 0).x, P(k + 2, -40, 0).y); b.lineTo(P(k + 2, 40, 0).x, P(k + 2, 40, 0).y); b.lineTo(P(k, 40, 0).x, P(k, 40, 0).y); b.closePath(); b.fill(); b.restore(); }
    // light towers
    for (const x of [60, LW - 60]) { b.fillStyle = '#3a3e48'; b.fillRect(x - 2, 20, 4, 120); b.fillStyle = '#20232a'; b.fillRect(x - 16, 14, 32, 14); b.fillStyle = tod === 'day' ? '#c8ccd4' : '#fff8d0'; for (let k = 0; k < 4; k++) b.fillRect(x - 14 + k * 8, 17, 6, 8); } return; }
  if (v === 'roofstadium') { // covered stadium: steel roof ring with white truss and lamp rows, a dark opening over the pitch, red seat tiers; grey pitch covering
    b.fillStyle = '#0a0c16'; b.fillRect(0, 0, LW, LH); const yR = LH * 0.2; b.fillStyle = '#20232c'; b.fillRect(0, 0, LW, yR); b.fillStyle = '#060814'; b.beginPath(); b.ellipse(LW / 2, -LH * 0.06, LW * 0.36, LH * 0.15, 0, 0, Math.PI); b.fill();
    b.strokeStyle = 'rgba(220,224,232,0.55)'; b.lineWidth = 1; for (let k = -8; k <= 8; k++) { b.beginPath(); b.moveTo(LW / 2 + k * LW * 0.045, LH * 0.09); b.lineTo(LW / 2 + k * LW * 0.085, yR); b.stroke(); } for (const y of [yR * 0.62, yR * 0.82, yR]) { b.beginPath(); b.moveTo(0, y); b.lineTo(LW, y); b.stroke(); }
    b.fillStyle = '#fff2c8'; for (let x = 6; x < LW; x += 11) b.fillRect(x, Math.round(yR * 0.86), 2, 1); b.fillStyle = '#ff4a3a'; for (let x = 12; x < LW; x += 34) b.fillRect(x, Math.round(yR * 0.66), 2, 2);
    for (let row = 0; row < 7; row++) { const y = yR + 2 + row * 5; b.fillStyle = row % 2 ? '#8a1a22' : '#a0222a'; b.fillRect(0, y, LW, 4); b.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = (row * 3) % 7; x < LW; x += 7) b.fillRect(x, y, 1, 4); }
    b.fillStyle = '#d8dce4'; b.fillRect(0, yR + 2 + 7 * 5, LW, 1); b.fillStyle = '#2a2c32'; r.poly(b, floorAll, 0); b.fillStyle = 'rgba(255,255,255,0.04)'; for (let k = -40; k < 40; k += 2.2) { const p = P(k, -40, 0), q = P(k, 40, 0); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.lineWidth = 0.6; b.strokeStyle = 'rgba(255,255,255,0.05)'; b.stroke(); } return; }
  if (v === 'outdoor') { b.fillStyle = '#3a6a2c'; r.poly(b, floorAll, 0); b.fillStyle = 'rgba(20,50,15,0.35)'; for (let i = 0; i < 500; i++) b.fillRect(Math.round(rng() * LW), Math.round(LH * 0.3 + rng() * LH * 0.7), 1, 2);
    // band-shell stage canopy at the back
    const c = { x: LW * 0.5, y: LH * 0.2 }; b.fillStyle = '#d8d4cc'; b.beginPath(); b.ellipse(c.x, c.y + 40, 150, 90, 0, Math.PI, 0); b.fill(); b.fillStyle = '#2a2630'; b.beginPath(); b.ellipse(c.x, c.y + 40, 128, 74, 0, Math.PI, 0); b.fill(); b.strokeStyle = '#b8b2a8'; b.lineWidth = 2; for (let k = 1; k < 5; k++) { b.beginPath(); b.ellipse(c.x, c.y + 40, 128 - k * 22, 74 - k * 13, 0, Math.PI, 0); b.stroke(); } b.fillStyle = '#ff8a3c'; for (let k = 0; k < 9; k++) b.fillRect(c.x - 110 + k * 27, c.y + 34, 4, 3); return; }
  if (v === 'bar') { b.fillStyle = '#5a2a1e'; b.fillRect(0, 0, LW, LH * 0.42); b.fillStyle = '#3a1a12'; for (let y = 0; y < LH * 0.42; y += 6) for (let x = (y / 6) % 2 ? 0 : 7; x < LW; x += 14) b.fillRect(x, y, 13, 1); for (let x = 0; x < LW; x += 14) for (let y = 0; y < LH * 0.42; y += 6) b.fillRect(x + ((y / 6) % 2 ? 0 : 7), y, 1, 6);
    b.fillStyle = '#2a1a10'; b.fillRect(0, LH * 0.36, LW, 22); b.fillStyle = '#8a5a30'; b.fillRect(0, LH * 0.36, LW, 4); b.fillStyle = '#d8c070'; for (let x = 30; x < LW; x += 26) { b.fillRect(x, LH * 0.36 - 10, 3, 10); b.fillRect(x + 8, LH * 0.36 - 8, 3, 8); }
    for (const [x, c, t] of [[120, '#ff3c8c', 'OPEN'], [LW - 160, '#3cf0ff', 'BEER'], [LW * 0.5, '#ffd23c', 'LIVE WRESTLING']]) { b.font = 'bold 14px "Arial Black", sans-serif'; b.textAlign = 'center'; b.fillStyle = c; b.shadowColor = c; b.shadowBlur = 8; b.fillText(t, x, 60); b.shadowBlur = 0; }
    b.fillStyle = '#5a3a22'; r.poly(b, floorAll, 0); b.fillStyle = 'rgba(0,0,0,0.18)'; for (let k = -40; k < 40; k += 1.1) { const p = P(k, -40, 0), q = P(k, 40, 0); b.fillRect(0, 0, 0, 0); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.lineWidth = 0.5; b.strokeStyle = 'rgba(0,0,0,0.25)'; b.stroke(); } return; }
  if (v === 'soundstage') { b.fillStyle = '#0a0a0e'; b.fillRect(0, 0, LW, LH); b.fillStyle = '#16141c'; for (let x = 0; x < LW; x += 12) b.fillRect(x, 0, 5, LH * 0.45); // black drapes
    b.fillStyle = '#2a2c34'; b.fillRect(0, 26, LW, 3); for (let x = 20; x < LW; x += 46) { b.fillStyle = '#1a1c22'; b.fillRect(x - 4, 28, 8, 7); b.fillStyle = A.wash || '#ffe9b0'; b.fillRect(x - 2, 34, 4, 1); }
    // camera on a dolly + floor tape marks
    const cam = P(-10, 10, 0); b.fillStyle = '#2a2c34'; b.fillRect(cam.x - 8, cam.y - 22, 16, 10); b.fillRect(cam.x - 1, cam.y - 12, 2, 12); b.fillStyle = '#c03030'; b.fillRect(cam.x + 5, cam.y - 21, 2, 2); }
}
/** ringside-floor detail for venues that have it (baseball infield, ship's teak) — painted over the floor colour, under the mats */
export function venueFloor(r, b, A, G, floorP) { const V = EXTRA_VENUES[A.venue]; if (V && V.floor) V.floor(r, b, A, G, floorP); }
/** Per-frame lighting for the venue: house-light level, colour wash on the ring, strobes on big moments, haze/fog drift. */
export function venueLight(r, g, A, m, cheer, W, H) { { const V = EXTRA_VENUES[A.venue]; if (V && V.light) return V.light(r, g, A, m, cheer, W, H); } const tod = A.timeOfDay || 'night'; const day = tod === 'day' ? 1 : tod === 'dusk' ? 0.5 : 0; g.setTransform(1, 0, 0, 1, 0, 0);
  const dark = Math.max(0, 0.32 * (1 - Math.max(A.houseLights ?? 0.15, day)) - 0.05); if (dark > 0) { g.fillStyle = `rgba(0,0,8,${dark.toFixed(3)})`; g.fillRect(0, 0, W, H); }
  if (A.wash) { const c = r.PX(0, 0, 16); const gr = g.createRadialGradient(c.x, c.y, 10, c.x, c.y, W * 0.45); gr.addColorStop(0, A.wash + '30'); gr.addColorStop(1, A.wash + '00'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  if (A.strobe && cheer && Math.floor(m.time * 14) % 3 === 0) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, 0, W, H); }
  const hz = A.haze || 0; if (hz > 0) { g.globalAlpha = Math.min(0.5, hz * 0.45); const t = m.time * 6; for (let i = 0; i < 7; i++) { const x = ((i * 173 + t * (6 + i)) % (W + 400)) - 200, y = H * (0.25 + (i % 4) * 0.17); const gr = g.createRadialGradient(x, y, 4, x, y, W * 0.22); gr.addColorStop(0, 'rgba(210,214,224,0.55)'); gr.addColorStop(1, 'rgba(210,214,224,0)'); g.fillStyle = gr; g.fillRect(x - W * 0.25, y - W * 0.25, W * 0.5, W * 0.5); } g.globalAlpha = 1; } }
