// Crisp pixel sprites. drawWrestler() paints with smooth canvas paths; this module renders a wrestler into a small
// offscreen buffer at the real on-screen pixel size, then (1) hard-thresholds alpha, (2) snaps every pixel to the
// wrestler's own palette (no blended/blurry in-between colours) and (3) adds a 1-pixel dark outline around the
// silhouette. The result is blitted at integer pixel positions, so it stays sharp at any device pixel ratio.
import { drawWrestler, lookTones, TONE_D, TONE_L } from './sprite.js';
import { shade, cachedImg } from '../engine/util.js';
export const OUTLINE = '#140c12';
const FIXED = [OUTLINE, '#ffffff', '#f2f2ee', '#f4f4f4', '#1b1016', '#eef3f8', '#e8eef4', '#b3001b', '#9e0016', '#111111', '#101014', '#e7c14a', '#c8102e', '#6a7078'];
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const palCache = new WeakMap();
function rgbOf(h) { let c = h.slice(1); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function collect(o, out) { if (!o) return; if (typeof o === 'string') { if (HEX.test(o)) out.add(o.toLowerCase()); return; } if (typeof o === 'object') for (const k in o) if (k !== 'decals') collect(o[k], out); }
/** Palette for one look: every colour it uses plus the shades sprite.js derives from them. */
export function paletteOf(look, extra) {
  let p = palCache.get(look); if (p && !extra) return p;
  const set = new Set(FIXED); collect(look, set); if (extra) extra.forEach(c => c && HEX.test(c) && set.add(c.toLowerCase())); lookTones(look).forEach(c => set.add(c));
  for (const c of [...set]) { for (const k of [-0.2, -0.25, -0.35, -0.4, TONE_D, TONE_L]) set.add(shade(c, k)); set.add(shade(shade(c, -0.2), TONE_D)); } // + core shadow of the darker back limbs
  if (look.hair && look.hair.c1 && HEX.test(look.hair.c1)) set.add(shade(look.hair.c1, 0.22)); // hair highlight (sprite.js hairShape)
  const cols = [...set].map(rgbOf); const flat = new Int32Array(cols.length * 3); cols.forEach((c, i) => { flat[i * 3] = c[0]; flat[i * 3 + 1] = c[1]; flat[i * 3 + 2] = c[2]; });
  p = { flat, n: cols.length, map: new Map() }; if (!extra) palCache.set(look, p); return p;
}
function nearest(p, r, g, b) {
  const key = (r << 16) | (g << 8) | b; let v = p.map.get(key); if (v !== undefined) return v;
  let bi = 0, bd = 1e9; const f = p.flat; for (let i = 0; i < p.n; i++) { const dr = f[i * 3] - r, dg = f[i * 3 + 1] - g, db = f[i * 3 + 2] - b; const d = dr * dr * 3 + dg * dg * 4 + db * db * 2; if (d < bd) { bd = d; bi = i; } }
  v = (255 << 24) | (f[bi * 3 + 2] << 16) | (f[bi * 3 + 1] << 8) | f[bi * 3]; if (p.map.size < 20000) p.map.set(key, v); return v;
}
let buf = null, bctx = null;
function ensure(w, h) {
  if (!buf) { buf = document.createElement('canvas'); bctx = buf.getContext('2d', { willReadFrequently: true }); }
  if (buf.width < w || buf.height < h) { buf.width = Math.max(buf.width, w); buf.height = Math.max(buf.height, h); }
  return bctx;
}
const OUTPX = (() => { const [r, g, b] = rgbOf(OUTLINE); return (255 << 24) | (b << 16) | (g << 8) | r; })();
let mask = new Uint8Array(0);
/**
 * Draw one wrestler crisply.
 * @param g       target 2D context (any transform; it is reset to identity while blitting)
 * @param px,py   feet position in target pixels
 * @param pxScale target pixels per sprite unit (sprite scale × camera zoom)
 * @param o       drawWrestler options (blood, tacks, flash, alpha) plus `outline` (default true)
 */
// Phase 5 frame cache (60 Hz on iPhone): the crisp render (getImageData + palette snap + outline) is the costly part, so each
// finished sprite is kept per look, keyed by the pose quantized to 3° / 0.5 px plus face, scale and overlays (blood, tacks,
// flash, robe, hair sway step). Repeating frames (idle breathing, walk/run cycles, holds, lying, the ref) are then a single
// drawImage. LRU across all looks, capped at CACHE_MAX entries (~10–20 MB). Smooth in-between poses still render fresh.
const CACHE_MAX = 700; const fcache = new WeakMap(); let fcount = 0; const fring = [];
const POSE_KEYS = ['x', 'y', 't', 'n', 'fs', 'fe', 'bs', 'be', 'fh', 'fk', 'bh', 'bk', 'r', 'j'];
function poseKey(p) { let k = ''; for (const f of POSE_KEYS) { const v = p[f] || 0; k += (f === 'x' || f === 'y' ? Math.round(v * 2) : Math.round(v / 3)) + ','; } return k; }
export const crispStats = { hit: 0, miss: 0 };
/** HD faces (render/hd-heads.js): every sprite blit of the frame in draw order, so a full-resolution head can be masked by what was drawn over it */
export const blitLog = { on: false, list: [] };
export function spriteSway(px) { return Math.round(Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) / 380 + px * 0.03) * 3) / 3; }
/** soft = HD graphics: keep sprite.js's own shading/anti-aliasing inside the silhouette instead of snapping every pixel to the look's palette */
export const crispMode = { soft: false };
/** how many of a look's picture parts (decals, printed trunks art) have loaded: part of the frame-cache key, so a frame drawn before its
 *  print arrived is never reused after (premium DLC pack 2027-01-02: Cena's entrance tee showed blank when its first frames were cached early) */
const imgReady = new WeakMap();
function imgTok(look) { if (imgReady.get(look) === 'all') return ''; const L = [...(look.decals || []).map(d => d && (d.lo || d.src)), look.bottom && look.bottom.art, look.bottom && look.bottom.side, look.knees && look.knees.art, look.knees && look.knees.artFar, look.bottom && look.bottom.thigh].filter(Boolean); // + side-cut trunks print, printed knee pads (premium DLC pack v3) if (!L.length) { imgReady.set(look, 'all'); return ''; }
  let n = 0; for (const s of L) if (cachedImg(s)) n++; if (n === L.length) { imgReady.set(look, 'all'); return ''; } return 'i' + n; }
export function drawCrisp(g, look, pose, px, py, face, pxScale, o = {}) {
  const sway = o.sway ?? Math.round(Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) / 380 + px * 0.03) * 3) / 3;
  const key = imgTok(look) + (crispMode.soft ? 's' : '') + face + '|' + pxScale.toFixed(3) + '|' + (o.flash ? 1 : 0) + (o.robe ? 1 : 0) + (o.outline === false ? 1 : 0) + '|' + Math.round((o.blood || 0) * 10) + '|' + (o.tacks ? (o.tacks.skin > 0 ? 1 : 0) + (o.tacks.soles > 0 ? 2 : 0) : 0) + '|' + sway + (o.expr ? '|' + o.expr : '') + '|' + poseKey(pose);
  let M = fcache.get(look); if (!M) { M = new Map(); fcache.set(look, M); } let E = M.get(key);
  if (E) { crispStats.hit++; } else { crispStats.miss++; E = renderCrisp(look, pose, face, pxScale, Object.assign({}, o, { sway })); if (!E) return; M.set(key, E); fring.push([M, key]); fcount++;
    while (fcount > CACHE_MAX) { const [m0, k0] = fring.shift(); if (m0.delete(k0)) fcount--; else fcount--; } }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  if (o.sqx !== undefined && o.sqx < 0.98) { const k = o.sqx; g.drawImage(E.c, 0, 0, E.c.width, E.c.height, Math.round(px + E.dx * k), Math.round(py) + E.dy, Math.max(1, Math.round(E.c.width * k)), E.c.height); } // mid-turn squash
  else g.drawImage(E.c, Math.round(px) + E.dx, Math.round(py) + E.dy); g.restore();
  if (blitLog.on) { const k = o.sqx !== undefined && o.sqx < 0.98 ? o.sqx : 1; blitLog.list.push({ c: E.c, x: k < 1 ? Math.round(px + E.dx * k) : Math.round(px) + E.dx, y: Math.round(py) + E.dy, w: k < 1 ? Math.max(1, Math.round(E.c.width * k)) : E.c.width, h: E.c.height }); }
}
function renderCrisp(look, pose, face, pxScale, o) {
  const hs = (look.height || 185) / 185; const S = pxScale * hs;
  const R = Math.ceil(60 * S) + 3, size = R * 2; const ctx = ensure(size, size);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, size, size); ctx.imageSmoothingEnabled = false;
  const fy = R + Math.round(20 * S);
  const J = drawWrestler(ctx, look, pose, R, fy, face, Object.assign({}, o, { scale: pxScale, alpha: undefined }));
  // read back only the box around the joints (+ room for limb width, head, hanging hair, hats, robes): ~3-4x fewer pixels than the whole buffer
  let bx0 = size, by0 = size, bx1 = 0, by1 = 0; const fs = face < 0 ? -S : S;
  for (const q of [J.hip, J.sh, J.head, ...J.fa, ...J.ba, ...J.fl, ...J.bl]) { const X = R + fs * q.x, Y = fy - S * q.y; if (X < bx0) bx0 = X; if (X > bx1) bx1 = X; if (Y < by0) by0 = Y; if (Y > by1) by1 = Y; }
  const mg = Math.ceil(20 * S) + 2; bx0 = Math.max(0, Math.floor(bx0 - mg)); by0 = Math.max(0, Math.floor(by0 - mg)); bx1 = Math.min(size, Math.ceil(bx1 + mg)); by1 = Math.min(size, Math.ceil(by1 + mg));
  const bw = bx1 - bx0, bh = by1 - by0; if (bw <= 2 || bh <= 2) return null;
  const img = ctx.getImageData(bx0, by0, bw, bh); const d32 = new Uint32Array(img.data.buffer); const N = bw * bh;
  if (mask.length < N) mask = new Uint8Array(N);
  const pal = paletteOf(look); const dat = img.data;
  let minX = bw, minY = bh, maxX = -1, maxY = -1; let lastRgb = -1, lastV = 0;
  for (let i = 0, j = 0; i < N; i++, j += 4) {
    if (dat[j + 3] < 120) { d32[i] = 0; mask[i] = 0; continue; }
    mask[i] = 1; if (o.flash) d32[i] = 0xffffffff; else if (crispMode.soft) dat[j + 3] = 255; else { const rgb = (dat[j] << 16) | (dat[j + 1] << 8) | dat[j + 2]; if (rgb !== lastRgb) { lastRgb = rgb; lastV = nearest(pal, dat[j], dat[j + 1], dat[j + 2]); } d32[i] = lastV; } // runs of one colour skip the lookup
    const x = i % bw, y = (i / bw) | 0; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (maxX < 0) return null;
  if (o.outline !== false) { // 1px outline around the silhouette (4-neighbour dilation)
    const x0 = Math.max(1, minX - 1), x1 = Math.min(bw - 2, maxX + 1), y0 = Math.max(1, minY - 1), y1 = Math.min(bh - 2, maxY + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * bw + x; if (mask[i]) continue; if (mask[i - 1] || mask[i + 1] || mask[i - bw] || mask[i + bw]) d32[i] = OUTPX; }
    minX = x0; maxX = x1; minY = y0; maxY = y1;
  }
  const w = maxX - minX + 1, h = maxY - minY + 1; const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').putImageData(img, -minX, -minY, minX, minY, w, h);
  return { c, dx: bx0 + minX - R, dy: by0 + minY - fy };
}
/** Portrait/preview canvas helper: crisp wrestler centred in a canvas of w×h pixels. */
export function crispPortrait(canvas, look, pose, face = 1, fill = 0.9) {
  const g = canvas.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); if (!look) return;
  const hs = (look.height || 185) / 185; const s = canvas.height * fill / (50 * hs); drawCrisp(g, look, pose, canvas.width / 2, canvas.height - Math.max(2, canvas.height * 0.04), face, s);
}

/** draw a portrait only once its canvas scrolls into view (rosters now hold 400+ wrestlers) */
let io = null; const pend = new WeakMap();
export function lazyPortrait(c, look, pose, ...rest) { if (typeof IntersectionObserver === 'undefined') return crispPortrait(c, look, pose, ...rest);
  if (!io) io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const f = pend.get(e.target); io.unobserve(e.target); if (f) { pend.delete(e.target); f(); } } }, { rootMargin: '200px' });
  pend.set(c, () => crispPortrait(c, look, pose, ...rest)); io.observe(c); return c; }
