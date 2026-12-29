// Crisp pixel sprites. drawWrestler() paints with smooth canvas paths; this module renders a wrestler into a small
// offscreen buffer at the real on-screen pixel size, then (1) hard-thresholds alpha, (2) snaps every pixel to the
// wrestler's own palette (no blended/blurry in-between colours) and (3) adds a 1-pixel dark outline around the
// silhouette. The result is blitted at integer pixel positions, so it stays sharp at any device pixel ratio.
import { drawWrestler } from './sprite.js';
import { shade, cachedImg } from '../engine/util.js';
// worn belt from the photo cut-out (owner rule 2026-12-29: no pixel-art belts). The centre of the small photo (plate + inner side plates)
// is resampled once per belt and pixel size into a tiny canvas (smooth downscale), then pasted across the waist band, rotated with the
// torso, never mirrored (the plate text stays readable). One cached drawImage per champion per frame — cheap on iPhone.
const geo = { ok: false, a: null, b: null, w: 0 }; const wornCache = new Map();
function wornBelt(b, tw, th) { const key = b.id + ':' + tw + 'x' + th; let c = wornCache.get(key); if (c) return c; const im = cachedImg(b.photoSmall); if (!im) return null;
  const cw = Math.min(im.width * 0.86, im.height * 2.7); c = document.createElement('canvas'); c.width = tw; c.height = th; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(im, (im.width - cw) / 2, 0, cw, im.height, 0, 0, tw, th); if (wornCache.size > 96) wornCache.delete(wornCache.keys().next().value); wornCache.set(key, c); return c; }
function pasteBelt(g, b, px, py, face, S) { const A = { x: px + face * S * geo.a.x, y: py - S * geo.a.y }, B = { x: px + face * S * geo.b.x, y: py - S * geo.b.y };
  let ux = B.x - A.x, uy = B.y - A.y; const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L; // up the torso, target pixels
  let ex = -uy, ey = ux; if (ex < 0) { ex = -ex; ey = -ey; } const dx = -ux, dy = -uy; // belt reads left→right, top→bottom down the torso
  const im = cachedImg(b.photoSmall); if (!im) return; const cw = Math.min(im.width * 0.86, im.height * 2.7);
  const tw = Math.max(4, Math.round(geo.w * S * 1.2)), th = Math.max(2, Math.round(tw * im.height / cw)); const c = wornBelt(b, tw, th); if (!c) return;
  const cx = (A.x + B.x) / 2, cy = (A.y + B.y) / 2; g.save(); g.imageSmoothingEnabled = false;
  g.setTransform(ex, ey, dx, dy, Math.round(cx - ex * tw / 2 - dx * th / 2), Math.round(cy - ey * tw / 2 - dy * th / 2)); g.drawImage(c, 0, 0); g.restore(); }

export const OUTLINE = '#140c12';
const FIXED = [OUTLINE, '#ffffff', '#f2f2ee', '#f4f4f4', '#1b1016', '#eef3f8', '#e8eef4', '#b3001b', '#9e0016', '#111111', '#101014', '#e7c14a', '#c8102e', '#6a7078'];
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const palCache = new WeakMap();
function rgbOf(h) { let c = h.slice(1); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function collect(o, out) { if (!o) return; if (typeof o === 'string') { if (HEX.test(o)) out.add(o.toLowerCase()); return; } if (typeof o === 'object') for (const k in o) if (k !== 'decals') collect(o[k], out); }
/** Palette for one look: every colour it uses plus the shades sprite.js derives from them. */
export function paletteOf(look, extra) {
  let p = palCache.get(look); if (p && !extra) return p;
  const set = new Set(FIXED); collect(look, set); if (extra) extra.forEach(c => c && HEX.test(c) && set.add(c.toLowerCase()));
  for (const c of [...set]) for (const k of [-0.2, -0.25, -0.35, -0.4]) set.add(shade(c, k));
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
 * @param o       drawWrestler options (blood, tacks, flash, belt, alpha) plus `outline` (default true)
 */
export function drawCrisp(g, look, pose, px, py, face, pxScale, o = {}) {
  const hs = (look.height || 185) / 185; const S = pxScale * hs;
  const R = Math.ceil(60 * S) + 3, size = R * 2; const ctx = ensure(size, size);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, size, size); ctx.imageSmoothingEnabled = false;
  const fy = R + Math.round(20 * S);
  geo.ok = false; drawWrestler(ctx, look, pose, R, fy, face, Object.assign({}, o, { scale: pxScale, alpha: undefined, beltGeo: o.belt && o.belt.photoSmall ? geo : null })); const beltPhoto = geo.ok;
  const img = ctx.getImageData(0, 0, size, size); const d32 = new Uint32Array(img.data.buffer); const N = size * size;
  if (mask.length < N) mask = new Uint8Array(N);
  const pal = paletteOf(look, o.belt ? [o.belt.strap, o.belt.plate] : null); const dat = img.data;
  let minX = size, minY = size, maxX = -1, maxY = -1;
  for (let i = 0, j = 0; i < N; i++, j += 4) {
    if (dat[j + 3] < 120) { d32[i] = 0; mask[i] = 0; continue; }
    mask[i] = 1; d32[i] = o.flash ? 0xffffffff : nearest(pal, dat[j], dat[j + 1], dat[j + 2]);
    const x = i % size, y = (i / size) | 0; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (maxX < 0) return;
  if (o.outline !== false) { // 1px outline around the silhouette (4-neighbour dilation)
    const x0 = Math.max(1, minX - 1), x1 = Math.min(size - 2, maxX + 1), y0 = Math.max(1, minY - 1), y1 = Math.min(size - 2, maxY + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * size + x; if (mask[i]) continue; if (mask[i - 1] || mask[i + 1] || mask[i - size] || mask[i + size]) d32[i] = OUTPX; }
    minX = x0; maxX = x1; minY = y0; maxY = y1;
  }
  ctx.putImageData(img, 0, 0, minX, minY, maxX - minX + 1, maxY - minY + 1);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  const dx = Math.round(px) - R, dy = Math.round(py) - fy;
  g.drawImage(buf, minX, minY, maxX - minX + 1, maxY - minY + 1, dx + minX, dy + minY, maxX - minX + 1, maxY - minY + 1);
  if (beltPhoto && !o.flash) pasteBelt(g, o.belt, px, py, face, S);
  g.restore();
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
