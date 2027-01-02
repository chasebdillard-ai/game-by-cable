// Animated LED surfaces for rings whose arena has an `led` block (owner, Chase 2027-01-02): LED apron panels on two opposite
// skirt sides (the other two stay printed), an LED column on EVERY ring post, the full barricade ring as an LED ribbon, the
// big screen (tron) and ribbon boards round the upper deck.
//
// Cheap on phones: ONE small shared canvas (the "board", 256x120 texels) is repainted at ~20 fps; every LED surface in the
// arena is a window of that canvas drawn with one affine drawImage.
// v3 (2027-01-02, "the barricade/ribbon text reads soft"): the board is kept at K device pixels per texel (K = 3 on TV/desktop,
// 2 on phones), all content still authored in texels, so text and logos are rasterised at the size they land on screen and drawn
// smoothed; the LED look comes from a cached pixel-pitch mask (one drawImage) instead of blocky nearest-neighbour texels.
// ~12 drawImage calls per frame in total; nothing is allocated per frame. The static layers are untouched (the LED
// surfaces are painted over them at the right moment of the draw order; see render.js / arena-tex.js hooks).
//
// arena.led = { apronSide: 2 (first LED skirt side; its opposite side is LED too, the rest printed), lip: false to drop the black padded lip above the LED skirt (on by default), lipColor, posts: true, barricade: true,
//   tron: true, ribbon: true, logo: <show logo path>, mark: <small mark path>, markColumn: <mark for the post columns (white)>, word: 'SHOW' (post column text fallback),
//   colors: { bg, main, hi, dim } }
// Content cycle (~18 s): logo pulse -> scrolling logos/marks -> racing chevrons -> logo pulse -> occasional full-colour sweep;
// during an entrance (Renderer.plate) the wrestler's name scrolls on every LED surface in his entrance colour; a big pop
// (Renderer.cheerT) flashes the boards.
import { RING_Z, ROPE_Z, POST_Z } from '../engine/ring.js';
import { cachedImg } from '../engine/util.js';
import { ledBarricadeH, LEDB_RAIL, LEDB_KICK, LEDB_T } from './arena-tex.js';

export const LED_W = 256, LED_H = 120;
// regions of the board (texels)
const AP = { x: 0, y: 0, w: 176, h: 30 };      // apron panel
const TR = { x: 176, y: 0, w: 80, h: 46 };     // big screen
const RB = { x: 0, y: 48, w: 256, h: 12 };     // ribbon (barricades + ribbon boards), tiles horizontally
const PO = { x: 0, y: 62, w: 14, h: 58 };      // post column
const FPS = 20;

const PER = 128; // ribbon content repeats every 128 texels (name tiles) — 64-texel logo tiles repeat inside it
export function ledOn(A) { return !!(A && A.led && typeof document !== 'undefined'); }
/** skirt sides that are LED: apronSide and the side opposite it */
export function ledApronSides(A, n) { const L = A.led || {}; if (L.apron === false) return []; const k = ((L.apronSide ?? 2) % n + n) % n; return [k, (k + n / 2) % n]; }

export class LedBoard {
  constructor(A) { this.A = A; this.L = A.led; this.c = document.createElement('canvas'); this.K = 0; this.wantK = 3; this.size(); this.mask = null;
    this.t = -1; this.acc = 1; this.col = Object.assign({ bg: '#060608', main: '#e3122c', hi: '#ffffff', dim: '#3a0610' }, this.L.colors || {}); }
  /** (re)allocate the board at K px per texel; drawSet() picks K from the game canvas size (phones 2, everything else 3) */
  size() { const K = this.wantK; if (K === this.K) return; this.K = K; this.c.width = LED_W * K; this.c.height = LED_H * K; this.g = this.c.getContext('2d'); this.g.imageSmoothingEnabled = true; this.mask = null; this.t = -1; this.acc = 1; }
  /** the LED pixel-pitch mask for the whole board (built once per K): a dark gap between texel rows + a fainter one between columns */
  pitch() { if (this.mask) return this.mask; const K = this.K, c = document.createElement('canvas'); c.width = this.c.width; c.height = this.c.height; const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0.30)'; for (let y = K - 1; y < c.height; y += K) g.fillRect(0, y, c.width, 1); if (K >= 3) { g.fillStyle = 'rgba(0,0,0,0.14)'; for (let x = K - 1; x < c.width; x += K) g.fillRect(x, 0, 1, c.height); }
    return (this.mask = c); }
  /** repaint the board when its ~20 fps tick is due; cheer = big crowd pop; plate = entrance name plate (or null) */
  update(dt, time, cheer, plate) { this.acc += dt || 0; if (this.acc < 1 / FPS && this.t >= 0) return; this.acc = 0; this.t = time || 0;
    const g = this.g, C = this.col, T = this.t; const logo = cachedImg(this.L.logo), mark = cachedImg(this.L.mark);
    const name = plate && plate.names && plate.names.length ? plate.names.join(' & ').toUpperCase() : '';
    const cyc = T % 18, mode = name ? 'name' : cheer && Math.floor(T * 6) % 2 ? 'flash' : cyc < 5 ? 'logo' : cyc < 9.5 ? 'scroll' : cyc < 13 ? 'chevron' : cyc < 16.4 ? 'logo' : 'sweep';
    const ec = name ? (plate.color || C.main) : C.main;
    this.size(); const K = this.K; g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = C.bg; g.fillRect(0, 0, LED_W, LED_H);
    // ---- apron panel + big screen (same scene, different window)
    for (const R of [AP, TR]) { g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip(); g.translate(R.x, R.y); this.scene(g, R.w, R.h, mode, T, logo, mark, name, ec, R === TR); g.restore(); }
    // ---- ribbon: logo + mark repeating, scrolling left (name during an entrance)
    g.save(); g.beginPath(); g.rect(RB.x, RB.y, RB.w, RB.h); g.clip(); g.translate(RB.x, RB.y); this.ribbon(g, RB.w, RB.h, mode, T, logo, mark, name, ec); g.restore();
    // ---- post column: mark on top, show word / logo running vertically
    g.save(); g.beginPath(); g.rect(PO.x, PO.y, PO.w, PO.h); g.clip(); g.translate(PO.x, PO.y); this.column(g, PO.w, PO.h, mode, T, logo, mark, name, ec); g.restore();
    // LED pixel pitch — one cached mask over the whole board
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.pitch(), 0, 0); }

  chevrons(g, w, h, T, col, speed = 60, gap = 14, a = 0.9) { g.fillStyle = col; g.globalAlpha = a; const off = (T * speed) % gap; for (let x = -gap * 2 + off; x < w + gap; x += gap) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 4, 0); g.lineTo(x + 4 + h * 0.45, h / 2); g.lineTo(x + 4, h); g.lineTo(x, h); g.lineTo(x + h * 0.45, h / 2); g.closePath(); g.fill(); } g.globalAlpha = 1; }
  put(g, img, cx, cy, maxW, maxH, a = 1) { if (!img) return 0; const s = Math.min(maxW / img.width, maxH / img.height); const w = img.width * s, h = img.height * s; g.globalAlpha = a; g.drawImage(img, cx - w / 2, cy - h / 2, w, h); g.globalAlpha = 1; return w; }
  text(g, t, x, y, h, col, align = 'center', maxW) { g.fillStyle = col; g.font = `900 ${h}px "Arial Black", Impact, "Helvetica Neue", sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; if (maxW) g.fillText(t, x, y, maxW); else g.fillText(t, x, y); }
  sweep(g, w, h, T) { const u = ((T % 18) - 16.4) / 1.6; const gr = g.createLinearGradient(0, 0, w, 0); const hues = [0, 45, 120, 190, 260, 320]; hues.forEach((hu, i) => gr.addColorStop(i / (hues.length - 1), `hsl(${(hu + T * 120) % 360},100%,55%)`));
    g.fillStyle = gr; const x = -w + u * w * 2.2; g.fillRect(x, 0, w * 1.2, h); }
  scene(g, w, h, mode, T, logo, mark, name, ec, tron) { const C = this.col;
    if (mode === 'name') { this.chevrons(g, w, h, T, ec, 40, 18, 0.35); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, h * 0.2, w, h * 0.6); const fs = Math.round(h * (tron ? 0.26 : 0.52)); g.font = `900 ${fs}px "Arial Black", Impact, sans-serif`;
      const tw = g.measureText(name).width; if (tw < w - 8) this.text(g, name, w / 2, h / 2, fs, C.hi); else { const L = tw + 40, x = w - ((T * 45) % (L + w)); this.text(g, name, x, h / 2, fs, C.hi, 'left'); }
      if (tron) this.put(g, logo, w / 2, h * 0.16, w * 0.4, h * 0.22); return; }
    if (mode === 'flash') { g.fillStyle = Math.floor(T * 12) % 2 ? C.hi : C.main; g.fillRect(0, 0, w, h); this.put(g, logo, w / 2, h / 2, w * 0.7, h * 0.8); return; }
    if (mode === 'chevron') { g.fillStyle = C.dim; g.fillRect(0, 0, w, h); this.chevrons(g, w, h, T, C.main, 90, 16, 0.95); this.chevrons(g, w, h, T + 0.1, C.hi, 90, 48, 0.55);
      const k = (T * 2) % 1; g.fillStyle = `rgba(255,255,255,${(0.35 * (1 - k)).toFixed(2)})`; g.fillRect(0, 0, w, h); this.put(g, logo, w / 2, h / 2, w * 0.5, h * 0.72); return; }
    if (mode === 'scroll') { const step = tron ? w * 0.75 : h * 3.4; const off = (T * 38) % (step * 2); for (let x = -step * 2 + off, k = 0; x < w + step; x += step, k++) { const im = k % 2 ? mark : logo; this.put(g, im, x, h / 2, step * 0.8, h * (im === mark ? 0.7 : 0.62)); }
      g.fillStyle = C.main; g.fillRect(0, 0, w, 1.5); g.fillRect(0, h - 1.5, w, 1.5); return; }
    // logo (pulse) + sweep
    this.chevrons(g, w * 0.32, h, T, C.dim, 12, 10, 1); g.save(); g.translate(w, 0); g.scale(-1, 1); this.chevrons(g, w * 0.32, h, T, C.dim, 12, 10, 1); g.restore();
    const pulse = 0.78 + 0.22 * Math.sin(T * 3.2); this.put(g, logo, w / 2, h / 2, w * 0.56, h * (tron ? 0.62 : 0.86), pulse);
    if (!tron) { this.put(g, mark, w * 0.1, h / 2, h * 0.9, h * 0.78); this.put(g, mark, w * 0.9, h / 2, h * 0.9, h * 0.78); }
    if (mode === 'sweep') { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.85; this.sweep(g, w, h, T); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } }
  ribbon(g, w, h, mode, T, logo, mark, name, ec) { const C = this.col;
    if (mode === 'flash') { g.fillStyle = Math.floor(T * 12) % 2 ? C.hi : C.main; g.fillRect(0, 0, w, h); return; }
    if (mode === 'name') { g.fillStyle = ec; g.fillRect(0, 0, w, h); for (let x = 64; x < w + 128; x += 128) this.text(g, name, x, h / 2 + 0.5, h * 0.78, C.hi, 'center', 120); return; }
    if (mode === 'chevron') { g.fillStyle = C.dim; g.fillRect(0, 0, w, h); this.chevrons(g, w, h, T, C.main, 70, 10, 1); return; }
    // tiles of 64 texels (logo + mark); the scrolling is the window offset in the draw (mod 64), so the ribbon runs seamlessly
    for (let x = 0; x < w; x += 64) { g.fillStyle = C.main; g.fillRect(x, 0, 64, 1.5); g.fillRect(x, h - 1.5, 64, 1.5); g.fillStyle = C.dim; g.fillRect(x + 40, 1.5, 22, h - 3); this.put(g, logo, x + 20, h / 2, 38, h - 2, 0.85 + 0.15 * Math.sin(T * 3 + x)); this.put(g, mark, x + 51, h / 2, 16, h - 2); }
    if (mode === 'sweep') { g.globalCompositeOperation = 'lighter'; this.sweep(g, w, h, T); g.globalCompositeOperation = 'source-over'; } }
  column(g, w, h, mode, T, logo, mark, name, ec) { const C = this.col;
    if (mode === 'flash') { g.fillStyle = Math.floor(T * 12) % 2 ? C.hi : C.main; g.fillRect(0, 0, w, h); return; }
    // like the real post pads: a solid brand-colour column with white lettering (pulsing), dark with racing chevrons in the chevron phase
    g.fillStyle = mode === 'name' ? ec : C.main; g.fillRect(0, 0, w, h); if (mode === 'chevron' || mode === 'scroll') { g.fillStyle = C.bg; g.fillRect(1.5, 1.5, w - 3, h - 3); } else { g.fillStyle = `rgba(0,0,0,${(0.12 + 0.12 * Math.sin(T * 3.2)).toFixed(2)})`; g.fillRect(0, 0, w, h); }
    if (mode === 'chevron') { g.save(); g.translate(w, 0); g.rotate(Math.PI / 2); this.chevrons(g, h, w, T, C.main, 60, 9, 0.9); g.restore(); }
    this.put(g, cachedImg(this.L.markColumn) || mark, w / 2, 7, w - 3, 11);
    const word = mode === 'name' ? name : (this.L.word || ''); g.save(); g.translate(w / 2, h * 0.58); g.rotate(Math.PI / 2); const fs = w * 0.72; g.font = `900 ${fs}px "Arial Black", Impact, sans-serif`; const tw = g.measureText(word).width; const room = h - 18;
    if (tw > room) { /* too long to fit (a name, SMACKDOWN): runs along the column like a marquee instead of being squashed */ const L = tw + 20, x = room / 2 - ((T * 30) % (L + room)); this.text(g, word, x, 0.5, fs, C.hi, 'left'); } else this.text(g, word, 0, 0.5, fs, C.hi, 'center', room);
    g.restore(); if (mode === 'sweep') { g.globalCompositeOperation = 'lighter'; g.save(); g.translate(w, 0); g.rotate(Math.PI / 2); this.sweep(g, h, w, T); g.restore(); g.globalCompositeOperation = 'source-over'; } }

  // ---------------- drawing the board onto the arena surfaces ----------------
  /** map board window (sx,sy,sw,sh) onto the parallelogram p1 (top-left), p2 (top-right), p4 (bottom-left), canvas-pixel points */
  quad(g, sx, sy, sw, sh, p1, p2, p4, a = 1) { const K = this.K, sm = g.imageSmoothingEnabled; g.setTransform((p2.x - p1.x) / sw, (p2.y - p1.y) / sw, (p4.x - p1.x) / sh, (p4.y - p1.y) / sh, p1.x, p1.y); g.globalAlpha = a; g.imageSmoothingEnabled = true;
    g.drawImage(this.c, sx * K, sy * K, sw * K, sh * K, 0, 0, sw, sh); g.globalAlpha = 1; g.imageSmoothingEnabled = sm; }
  /** LED skirt panels (the visible one of the two LED sides). dy = ring bob in canvas px */
  drawApron(r, g, R, dy = 0) { if (this.L.apron === false) return; const ap = R.apron, n = R.edges.length; const X = (x, y, z) => { const p = r.PX(x, y, z); p.y += dy; return p; };
    for (const i of ledApronSides(this.A, n)) { const e = R.edges[i]; if (!e || !e.front) continue; let a = ap[i], c2 = ap[(i + 1) % ap.length]; if ((a.x - a.y) > (c2.x - c2.y)) { const t = a; a = c2; c2 = t; }
      const lip = this.L.lip !== false, zt = RING_Z - (lip ? 4.2 : 2.4), zb = 0.6;
      // black padded lip along the ring edge, between the canvas and the LED board (owner 2027-01-02, ref: Royal Rumble 2026 photo) —
      // only on LED skirt sides (a ring with no LED apron, e.g. NXT, never gets it); 3 flat fills, no board/drawImage cost
      if (lip) { g.setTransform(1, 0, 0, 1, 0, 0); const band = (z0, z1, col) => { const u1 = X(a.x, a.y, z0), u2 = X(c2.x, c2.y, z0), v2 = X(c2.x, c2.y, z1), v1 = X(a.x, a.y, z1);
          g.fillStyle = col; g.beginPath(); g.moveTo(u1.x, u1.y); g.lineTo(u2.x, u2.y); g.lineTo(v2.x, v2.y); g.lineTo(v1.x, v1.y); g.closePath(); g.fill(); };
        band(RING_Z, zt - 0.15, this.L.lipColor || '#0c0c0e'); band(RING_Z - 0.3, RING_Z - 1.1, 'rgba(255,255,255,0.14)'); band(RING_Z - 1.1, RING_Z - 1.6, 'rgba(255,255,255,0.05)'); band(zt + 0.6, zt - 0.15, 'rgba(0,0,0,0.6)'); }
      this.quad(g, AP.x, AP.y, AP.w, AP.h, X(a.x, a.y, zt), X(c2.x, c2.y, zt), X(a.x, a.y, zb));
      // glow lip along the panel's top and bottom edges
      g.setTransform(1, 0, 0, 1, 0, 0); const p1 = X(a.x, a.y, zt), p2 = X(c2.x, c2.y, zt), q1 = X(a.x, a.y, zb), q2 = X(c2.x, c2.y, zb); g.strokeStyle = this.col.main; g.globalAlpha = 0.55; g.lineWidth = Math.max(1, r.ZM * 0.8);
      g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.moveTo(q1.x, q1.y); g.lineTo(q2.x, q2.y); g.stroke(); g.globalAlpha = 1; } }
  /** LED column on post i (called by ringRopes right after the post sprite). X(x,y,z) -> canvas px */
  drawPost(r, g, R, i, X) { if (this.L.posts === false) return; const n = R.verts.length; const visLow = R.edges[i].front || R.edges[(i - 1 + n) % n].front; const v = R.postPos(i);
    const zb = visLow ? 0.5 : RING_Z + 0.5, zt = RING_Z + ROPE_Z[1] + 2; const top = X(v.x, v.y, zt), bot = X(v.x, v.y, zb); const w = Math.max(3, 6.4 * r.ZM);
    this.quad(g, PO.x, PO.y, PO.w, PO.h, { x: top.x - w / 2, y: top.y }, { x: top.x + w / 2, y: top.y }, { x: bot.x - w / 2, y: bot.y }); g.setTransform(1, 0, 0, 1, 0, 0); }
  /** LED ribbon along each barricade side: which = 'back' (non-front sides) | 'front' */
  drawBarricades(r, g, G, floorP, which) { if (this.L.barricade === false) return; let u = 0; const sc = 11; // texels per world unit
    G.edges.forEach((e, i) => { let a = floorP[i], c2 = floorP[(i + 1) % floorP.length]; const L = Math.hypot(c2.x - a.x, c2.y - a.y); const u0 = u; u += L;
      if ((which === 'front') !== !!e.front) return; if ((a.x - a.y) > (c2.x - c2.y)) { const t = a; a = c2; c2 = t; }
      const H = ledBarricadeH(this.A), zt = H - LEDB_RAIL, zb = LEDB_KICK; const sw = Math.min(RB.w - PER, L * sc); /* the LED face between the padded top rail and the kick plate (same one window of the board) */ const sx = (u0 * sc + this.t * 14) % PER;
      this.quad(g, RB.x + sx, RB.y, sw, RB.h, r.PX(a.x, a.y, zt), r.PX(c2.x, c2.y, zt), r.PX(a.x, a.y, zb));
      if (which === 'back') { // padded black top rail + its top, live over the crowd layer (the first rows stand right behind the wall and would cover a baked rail); 4 flat fills, no board cost
        g.setTransform(1, 0, 0, 1, 0, 0); const n = e.n || { x: 0, y: 0 }, d = LEDB_T; const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fill(); };
        const t1 = r.PX(a.x, a.y, H), t2 = r.PX(c2.x, c2.y, H), k1 = r.PX(a.x, a.y, zt), k2 = r.PX(c2.x, c2.y, zt), o1 = r.PX(a.x + n.x * d, a.y + n.y * d, H), o2 = r.PX(c2.x + n.x * d, c2.y + n.y * d, H);
        poly([o1, o2, t2, t1], '#17171c'); poly([t1, t2, k2, k1], '#0d0d11'); const h1 = r.PX(a.x, a.y, H - 0.5), h2 = r.PX(c2.x, c2.y, H - 0.5), h3 = r.PX(c2.x, c2.y, H - 1.4), h4 = r.PX(a.x, a.y, H - 1.4); poly([h1, h2, h3, h4], 'rgba(255,255,255,0.14)');
        g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = Math.max(1, r.ZM * 0.5); g.beginPath(); g.moveTo(t1.x, t1.y); g.lineTo(t2.x, t2.y); g.stroke(); } }); g.setTransform(1, 0, 0, 1, 0, 0); }
  /** big screen over the stage + ribbon boards along the far upper deck */
  drawSet(r, g, G) { const Z = r.ZM, ox = r.ox, oy = r.oy; const s = r.stageScreen; this.wantK = r.c.width < 800 ? 2 : 3;
    if (s && this.L.tron !== false) { const p1 = { x: s.X0 * Z + ox, y: s.Y0 * Z + oy }; this.quad(g, TR.x, TR.y, TR.w, TR.h, p1, { x: s.X1 * Z + ox, y: p1.y }, { x: p1.x, y: s.Y1 * Z + oy }); }
    if (this.L.ribbon !== false && (!this.A.venue || this.A.venue === 'arena')) { const rows = Math.max(0, Math.min(16, this.A.crowdRows ?? 9)); if (rows >= 4) { const off = G.offset((G.apronW || 0.95) + (G.floorW || 4.6) + 1.6 + rows * 0.85); const z0 = rows * 3.5 + 8, z1 = z0 + 4.5; let u = 0;
      G.edges.forEach((e, i) => { if (e.front) return; let a = off[i], c2 = off[(i + 1) % off.length]; // start 35 % along from the back corner (the stage sits there)
        const back = G.verts ? G.verts.indexOf(G.verts.reduce((m, v) => (v.x + v.y) < (m.x + m.y) ? v : m)) : 0; if (i === back) { a = { x: a.x + (c2.x - a.x) * 0.35, y: a.y + (c2.y - a.y) * 0.35 }; } else { c2 = { x: c2.x + (a.x - c2.x) * 0.35, y: c2.y + (a.y - c2.y) * 0.35 }; }
        if ((a.x - a.y) > (c2.x - c2.y)) { const t = a; a = c2; c2 = t; } const L = Math.hypot(c2.x - a.x, c2.y - a.y), sw = Math.min(RB.w - PER, L * 9); const sx = (u * 9 + this.t * 10) % PER; u += L;
        const p1 = r.PX(a.x, a.y, z1), p2 = r.PX(c2.x, c2.y, z1), p4 = r.PX(a.x, a.y, z0); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050507'; g.beginPath(); g.moveTo(p1.x, p1.y - 2); g.lineTo(p2.x, p2.y - 2); g.lineTo(p2.x, p2.y + (p4.y - p1.y) + 2); g.lineTo(p4.x, p4.y + 2); g.closePath(); g.fill();
        this.quad(g, RB.x + sx, RB.y, sw, RB.h, p1, p2, p4, 0.95); }); } }
    g.setTransform(1, 0, 0, 1, 0, 0); }
}
