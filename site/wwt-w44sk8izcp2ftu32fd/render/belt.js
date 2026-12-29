// Championship belt renderer (original procedural designs). Used by the belt editor, title-match intros,
// entrances and the results screen. drawBelt(ctx, belt, cx, cy, width) draws the whole belt laid flat.
// Coordinates inside the plate are relative to the plate radius R: x,y in -1..1 (y down), r/size as fractions of R.
import { shade, cachedImg, whenImg, seeded } from '../engine/util.js';
import { drawPixelBelt } from './belt-pixel.js';
const D = Math.PI / 180;
export function platePath(g, shape, R, wk = 1, hk = 1, points) {
  const w = R * wk, h = R * hk; g.beginPath();
  const poly = pts => pts.forEach(([x, y], i) => i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h));
  const ngon = (n, rot = 0) => { for (let i = 0; i < n; i++) { const a = (rot + i * 360 / n) * D; const x = Math.cos(a) * w, y = Math.sin(a) * h; i ? g.lineTo(x, y) : g.moveTo(x, y); } };
  switch (shape) {
    case 'round': g.arc(0, 0, Math.min(w, h), 0, 7); break;
    case 'shield': poly([[-0.9, -0.95], [0.9, -0.95], [0.95, 0.1], [0.55, 0.7], [0, 1], [-0.55, 0.7], [-0.95, 0.1]]); break;
    case 'diamond': poly([[0, -1], [1, 0], [0, 1], [-1, 0]]); break;
    case 'hexagon': ngon(6, 0); break;
    case 'octagon': ngon(8, 22.5); break;
    case 'rect': poly([[-1, -0.8], [1, -0.8], [1, 0.8], [-1, 0.8]]); break;
    case 'winged': poly([[-0.55, -0.95], [0.55, -0.95], [1.25, -0.55], [0.95, -0.1], [1.3, 0.25], [0.6, 0.55], [0, 1], [-0.6, 0.55], [-1.3, 0.25], [-0.95, -0.1], [-1.25, -0.55]]); break;
    case 'star': for (let i = 0; i < 10; i++) { const a = (-90 + i * 36) * D, rr = i % 2 ? 0.55 : 1; const x = Math.cos(a) * w * rr, y = Math.sin(a) * h * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } break;
    case 'crest': poly([[-0.75, -1], [0, -0.82], [0.75, -1], [1, -0.35], [0.8, 0.45], [0, 1], [-0.8, 0.45], [-1, -0.35]]); break;
    case 'tombstone': g.moveTo(-w, h); g.lineTo(-w, -h * 0.2); g.ellipse(0, -h * 0.2, w, h * 0.8, 0, Math.PI, 0); g.lineTo(w, h); break;
    case 'custom': if (points && points.length > 2) { poly(points); break; } // falls through
    default: g.ellipse(0, 0, w, h, 0, 0, 7);
  }
  g.closePath();
}
function strapTexture(g, tex, x0, y0, w, h, col, rng) {
  if (tex === 'snake' || tex === 'croc') { const s = tex === 'croc' ? h / 4 : h / 7; g.strokeStyle = shade(col, 0.18); g.lineWidth = Math.max(1, s * 0.12); for (let y = y0 + s / 2; y < y0 + h; y += s) for (let x = x0 + ((y / s) % 2 ? 0 : s / 2); x < x0 + w; x += s) { g.beginPath(); g.ellipse(x, y, s * 0.45, s * 0.38, 0, 0, 7); g.stroke(); } }
  else if (tex === 'studded') { g.fillStyle = '#d8dde3'; for (let x = x0 + h * 0.35; x < x0 + w; x += h * 0.5) { g.beginPath(); g.arc(x, y0 + h * 0.25, h * 0.08, 0, 7); g.arc(x, y0 + h * 0.75, h * 0.08, 0, 7); g.fill(); } }
  else if (tex === 'tooled') { g.strokeStyle = shade(col, 0.22); g.lineWidth = 1; for (let x = x0; x < x0 + w; x += h * 0.7) { g.beginPath(); g.arc(x, y0 + h / 2, h * 0.28, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + h * 0.28, y0 + h / 2); g.lineTo(x + h * 0.42, y0 + h / 2); g.stroke(); } }
  else if (tex === 'velvet') { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x0, y0, w, h * 0.35); }
  else { g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < w * h / 40; i++) g.fillRect(x0 + rng() * w, y0 + rng() * h, 1, 1); }
}
function layer(g, L, R, P) {
  const c = L.color || '#9a7020'; g.save();
  switch (L.kind) {
    case 'ring': g.strokeStyle = c; g.lineWidth = R * 0.06; g.beginPath(); g.arc(0, (L.y || 0) * R, (L.r || 0.8) * R, 0, 7); g.stroke(); g.strokeStyle = shade(c, 0.4); g.lineWidth = R * 0.015; g.beginPath(); g.arc(0, (L.y || 0) * R, (L.r || 0.8) * R - R * 0.03, 0, 7); g.stroke(); break;
    case 'globe': { const r = (L.r || 0.45) * R, y = (L.y || 0) * R; g.fillStyle = c; g.beginPath(); g.arc(0, y, r, 0, 7); g.fill(); g.strokeStyle = shade(c, -0.35); g.lineWidth = Math.max(1, r * 0.06); for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(0, y, r, r * 0.25, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-r * Math.cos(k), y + r * Math.sin(k)); g.lineTo(r * Math.cos(k), y + r * Math.sin(k)); g.stroke(); } g.beginPath(); g.ellipse(0, y, r * 0.4, r, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(-r * 0.35, y - r * 0.35, r * 0.25, 0, 7); g.fill(); break; }
    case 'star': { const r = (L.r || 0.5) * R, y = (L.y || 0) * R; g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (-90 + i * 36) * D, rr = i % 2 ? r * 0.45 : r; i ? g.lineTo(Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); g.strokeStyle = shade(c, -0.35); g.lineWidth = Math.max(1, r * 0.05); g.stroke(); break; }
    case 'eagle': { const r = (L.r || 0.6) * R, y = (L.y || 0) * R - r * 0.2; g.fillStyle = c; g.beginPath(); g.moveTo(0, y - r * 0.35); g.quadraticCurveTo(-r * 0.6, y - r * 0.9, -r * 1.3, y - r * 0.55); g.lineTo(-r * 0.85, y - r * 0.3); g.lineTo(-r * 1.15, y - r * 0.1); g.lineTo(-r * 0.7, y); g.lineTo(-r * 0.9, y + r * 0.25); g.quadraticCurveTo(-r * 0.3, y + r * 0.2, 0, y + r * 0.75); g.quadraticCurveTo(r * 0.3, y + r * 0.2, r * 0.9, y + r * 0.25); g.lineTo(r * 0.7, y); g.lineTo(r * 1.15, y - r * 0.1); g.lineTo(r * 0.85, y - r * 0.3); g.lineTo(r * 1.3, y - r * 0.55); g.quadraticCurveTo(r * 0.6, y - r * 0.9, 0, y - r * 0.35); g.fill(); g.beginPath(); g.arc(0, y - r * 0.45, r * 0.17, 0, 7); g.fill(); g.strokeStyle = shade(c, -0.4); g.lineWidth = Math.max(1, r * 0.03); for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-r * 0.2 * i, y - r * 0.2); g.lineTo(-r * 0.25 * i - r * 0.1, y + r * 0.05); g.moveTo(r * 0.2 * i, y - r * 0.2); g.lineTo(r * 0.25 * i + r * 0.1, y + r * 0.05); g.stroke(); } break; }
    case 'crown': { const r = (L.r || 0.4) * R, y = (L.y || -0.55) * R; g.fillStyle = c; g.beginPath(); g.moveTo(-r, y + r * 0.4); g.lineTo(-r, y - r * 0.3); g.lineTo(-r * 0.5, y + r * 0.05); g.lineTo(0, y - r * 0.5); g.lineTo(r * 0.5, y + r * 0.05); g.lineTo(r, y - r * 0.3); g.lineTo(r, y + r * 0.4); g.closePath(); g.fill(); break; }
    case 'text': { const sz = (L.size || 0.14) * R; g.font = `900 ${sz}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = Math.max(1, sz * 0.12); g.strokeStyle = shade(c, -0.5); g.fillStyle = c; const y = (L.y || 0) * R; const mw = R * 1.7 * (P.wk || 1); g.strokeText(L.text || '', 0, y, mw); g.fillText(L.text || '', 0, y, mw); break; }
    case 'band': { const h = (L.h || 0.16) * R, y = (L.y || 0) * R; g.fillStyle = c; g.fillRect(-R * 1.4, y - h / 2, R * 2.8, h); g.fillStyle = shade(c, 0.35); g.fillRect(-R * 1.4, y - h / 2, R * 2.8, Math.max(1, h * 0.12)); break; }
    case 'dots': { const n = L.count || 12, r = (L.r || 0.88) * R; g.fillStyle = c; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r * (P.hk || 1), R * 0.035, 0, 7); g.fill(); } break; }
    case 'laurel': { const r = (L.r || 0.75) * R; g.fillStyle = c; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = (100 + i * 17) * D; g.save(); g.translate(s * Math.cos(a) * -r, Math.sin(a) * r * 0.9); g.rotate(s * (a - Math.PI / 2)); g.beginPath(); g.ellipse(0, 0, R * 0.05, R * 0.11, 0, 0, 7); g.fill(); g.restore(); } break; }
    case 'bolt': { const r = (L.r || 0.4) * R; g.fillStyle = c; g.beginPath(); g.moveTo(r * 0.15, -r); g.lineTo(-r * 0.45, r * 0.1); g.lineTo(-r * 0.02, r * 0.1); g.lineTo(-r * 0.2, r); g.lineTo(r * 0.45, -r * 0.15); g.lineTo(r * 0.02, -r * 0.15); g.closePath(); g.fill(); break; }
    case 'shape': { g.translate(0, (L.y || 0) * R); g.fillStyle = c; platePath(g, L.shape || 'diamond', (L.r || 0.4) * R, 1, 1); g.fill(); break; }
    case 'image': { const im = cachedImg(L.src); if (im) { const r = (L.r || 0.6) * R; const s = r * 2 / Math.max(im.width, im.height); g.drawImage(im, -im.width * s / 2, (L.y || 0) * R - im.height * s / 2, im.width * s, im.height * s); } break; }
  }
  g.restore();
}
/** photo cut-out source for a belt drawn `w` px wide: the small in-match file for small sizes, the ~512 px one otherwise */
export function photoSrc(b, w = 999) { if (!b || !b.photo || b.photoOff) return null; return w <= 170 && b.photoSmall ? b.photoSmall : b.photo; }
function photoImg(b, w) { const s = photoSrc(b, w); if (!s) return null; const im = cachedImg(s); if (im) return im; const big = cachedImg(b.photo); return big || null; }
/** true when the belt's art is ready to draw (no photo, or the photo has loaded) */
export function beltReady(b, w = 999) { const s = photoSrc(b, w); return !s || !!cachedImg(s); }
/** call cb once the belt's photo (for width w) has loaded; immediately if it has none */
export function whenBelt(b, w, cb) { const s = photoSrc(b, w); if (!s) return; whenImg(s, cb); }
/** draw a belt on its own canvas and repaint it when the photo arrives */
export function paintBelt(c, b, cx, cy, width, opts = {}) { const draw = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); try { drawBelt(g, b, cx, cy, width, Object.assign({ maxH: c.height * 0.98 }, opts)); } catch (e) { } };
  draw(); if (!beltReady(b, width)) whenBelt(b, width, draw); return c; }
/** preload every belt photo (so in-match thumbs are ready) */
export function preloadBelts(list) { for (const b of list || []) if (b && (b.photoSmall || b.photo)) cachedImg(b.photoSmall || b.photo); } // small in-match files only; the ~512 px ones load on demand
/** Draw a belt laid flat, centred at cx,cy, `width` px wide. opts.plateOnly draws just the centre plate. */
export function drawBelt(g, b, cx, cy, width, opts = {}) {
  if (!b) return; const rng = seeded(7); const img = cachedImg(b.image);
  g.save(); g.translate(cx, cy);
  const W = width, H = W * 0.16, pl = b.plate || {}; const R = W * 0.17;
  if (img) { const s = W / img.width; g.drawImage(img, -W / 2, -img.height * s / 2, W, img.height * s); g.restore(); return; }
  // pack belts with a photo cut-out (owner, 2026-12-29): the transparent cut-out of the real belt, fitted inside width × maxH;
  // until it has loaded the pixel/procedural art stands in (callers repaint with paintBelt / whenBelt)
  const ph = photoImg(b, W); if (ph) { let w = W, h = W * ph.height / ph.width; if (opts.maxH && h > opts.maxH) { h = opts.maxH; w = h * ph.width / ph.height; }
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(ph, -w / 2, -h / 2, w, h); g.imageSmoothingEnabled = sm; g.restore(); return; }
  if (b.pixel && !b.pixelOff) { g.restore(); drawPixelBelt(g, b.pixel, cx, cy, width, opts); return; } // pack belts: hand-made pixel art (render/belt-pixel.js)
  if (!opts.plateOnly) {
    // strap
    g.fillStyle = shade(b.strap || '#16110e', -0.4); g.beginPath(); g.roundRect ? g.roundRect(-W / 2 - 1, -H / 2 - 1, W + 2, H + 2, H / 2) : g.rect(-W / 2 - 1, -H / 2 - 1, W + 2, H + 2); g.fill();
    g.fillStyle = b.strap || '#16110e'; g.beginPath(); g.roundRect ? g.roundRect(-W / 2, -H / 2, W, H, H / 2) : g.rect(-W / 2, -H / 2, W, H); g.fill();
    g.save(); g.beginPath(); g.rect(-W / 2, -H / 2, W, H); g.clip(); strapTexture(g, b.strapTex, -W / 2, -H / 2, W, H, b.strap || '#16110e', rng); g.restore();
    g.fillStyle = b.strapEdge || shade(b.strap || '#16110e', 0.25); g.fillRect(-W / 2 + H / 2, -H / 2, W - H, Math.max(1, H * 0.08)); g.fillRect(-W / 2 + H / 2, H / 2 - Math.max(1, H * 0.08), W - H, Math.max(1, H * 0.08));
    g.fillStyle = b.stitch || '#c9a64a'; for (let x = -W / 2 + H / 2; x < W / 2 - H / 2; x += Math.max(3, H * 0.22)) { g.fillRect(x, -H / 2 + H * 0.14, Math.max(1, H * 0.1), Math.max(1, H * 0.04)); g.fillRect(x, H / 2 - H * 0.18, Math.max(1, H * 0.1), Math.max(1, H * 0.04)); }
    // snaps on the ends
    g.fillStyle = '#c8ccd2'; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(s * (W / 2 - H * 0.5 - i * H * 0.42), 0, H * 0.1, 0, 7); g.fill(); }
    // side plates
    const sp = b.sides || {}; const n = Math.max(0, Math.min(8, sp.count | 0)); const per = Math.ceil(n / 2);
    for (let k = 0; k < n; k++) { const side = k < per ? -1 : 1, idx = k < per ? k : k - per; const x = side * (R * (pl.w || 1) + R * 0.55 + idx * R * (0.95 + (sp.gap || 0.1))); const r = R * 0.42;
      g.save(); g.translate(x, 0); g.fillStyle = shade(sp.edge || '#8a6418', -0.2); platePath(g, sp.shape === 'tab' ? 'rect' : sp.shape || 'rect', r * 1.12, sp.shape === 'tab' ? 0.7 : 1, 1); g.fill(); g.fillStyle = sp.color || '#e2b84a'; platePath(g, sp.shape === 'tab' ? 'rect' : sp.shape || 'rect', r, sp.shape === 'tab' ? 0.7 : 1, 1); g.fill();
      g.fillStyle = sp.inner || '#c99a32'; platePath(g, sp.shape === 'tab' ? 'rect' : sp.shape || 'rect', r * 0.62, sp.shape === 'tab' ? 0.7 : 1, 1); g.fill();
      const sl = sp.images && sp.images[k] && cachedImg(sp.images[k]); if (sl) { const s = r * 1.1 / Math.max(sl.width, sl.height); g.drawImage(sl, -sl.width * s / 2, -sl.height * s / 2, sl.width * s, sl.height * s); }
      else if (sp.text) { g.fillStyle = shade(sp.color || '#e2b84a', -0.55); g.font = `900 ${r * 0.42}px "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sp.text, 0, 0, r * 1.5); }
      g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.ellipse(-r * 0.3, -r * 0.4, r * 0.35, r * 0.15, -0.4, 0, 7); g.fill(); g.restore(); }
  }
  // centre plate: drop shadow, edge, face, inner
  const wk = pl.w || 1, hk = pl.h || 1;
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.save(); g.translate(R * 0.04, R * 0.06); platePath(g, pl.shape, R * 1.08, wk, hk, pl.points); g.fill(); g.restore();
  g.fillStyle = pl.edge || '#8a6418'; platePath(g, pl.shape, R * 1.08, wk, hk, pl.points); g.fill();
  const grd = g.createLinearGradient(-R, -R, R, R); grd.addColorStop(0, shade(pl.color || '#e2b84a', 0.35)); grd.addColorStop(0.5, pl.color || '#e2b84a'); grd.addColorStop(1, shade(pl.color || '#e2b84a', -0.25));
  g.fillStyle = grd; platePath(g, pl.shape, R, wk, hk, pl.points); g.fill();
  g.fillStyle = pl.inner || '#f3d37a'; g.globalAlpha = 0.55; platePath(g, pl.shape, R * 0.86, wk, hk, pl.points); g.fill(); g.globalAlpha = 1;
  g.save(); platePath(g, pl.shape, R, wk, hk, pl.points); g.clip();
  for (const L of (b.layers || [])) layer(g, L, R, { wk, hk });
  // gems
  const gm = b.gems || {}; const gn = Math.min(12, gm.count | 0); g.fillStyle = gm.color || '#d01020';
  for (let i = 0; i < gn; i++) { let x, y; if (gm.pattern === 'row') { x = (i - (gn - 1) / 2) * R * 0.22; y = -R * 0.72 * hk; } else if (gm.pattern === 'ring') { const a = i / gn * Math.PI * 2; x = Math.cos(a) * R * 0.86 * wk; y = Math.sin(a) * R * 0.86 * hk; } else { const a = (-150 + (gn > 1 ? i * 120 / (gn - 1) : 60)) * D; x = Math.cos(a) * R * 0.78 * wk; y = Math.sin(a) * R * 0.78 * hk; }
    g.beginPath(); g.moveTo(x, y - R * 0.07); g.lineTo(x + R * 0.06, y); g.lineTo(x, y + R * 0.07); g.lineTo(x - R * 0.06, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x - R * 0.02, y - R * 0.04, R * 0.025, R * 0.025); g.fillStyle = gm.color || '#d01020'; }
  // shine
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(-R * 0.35 * wk, -R * 0.5 * hk, R * 0.6, R * 0.18, -0.5, 0, 7); g.fill();
  g.restore(); g.restore();
}
/** Small pixel belt for HUD/name plates: rendered once at low res then scaled with nearest-neighbour. */
const smallCache = new Map();
export function beltThumb(b, w = 64) { const key = (b && b.id) + ':' + w + ':' + JSON.stringify(b && [b.plate, b.layers, b.strap, b.image, b.pixel, b.pixelOff, b.photo]).length; if (smallCache.has(key)) return smallCache.get(key); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * 0.42); const g = c.getContext('2d'); drawBelt(g, b, w / 2, c.height / 2, w * 0.98, { maxH: c.height }); if (beltReady(b, w)) smallCache.set(key, c); return c; }

/** just the centre plate (for belts hanging from the ladder hook / held up close): `w` px wide */
const plateCache = new Map();
export function plateThumb(b, w = 24) { w = Math.max(6, Math.round(w)); const key = (b && b.id) + ':p:' + w + ':' + JSON.stringify(b && [b.plate, b.layers, b.image, b.pixel, b.pixelOff, b.photo]).length; if (plateCache.has(key)) return plateCache.get(key); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * 0.9); const g = c.getContext('2d');
  // drawBelt sizes the plate relative to the full belt width, so draw the plate from a belt ~2.6x wider and crop the middle
  const ph = photoImg(b, w * 2.4); if (ph) { // photo: crop the middle of the cut-out (the centre plate, ~b.photoPlate of its width)
    const f = b.photoPlate || 0.42; let sw = ph.width * f, sh = sw * c.height / w; if (sh > ph.height) { sh = ph.height; sw = sh * w / c.height; } g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(ph, (ph.width - sw) / 2, (ph.height - sh) / 2, sw, sh, 0, 0, w, c.height); plateCache.set(key, c); return c; }
  const big = document.createElement('canvas'); big.width = Math.round(w * 2.7); big.height = c.height; drawBelt(big.getContext('2d'), b, big.width / 2, big.height / 2, big.width * 0.98, { plateOnly: true }); g.drawImage(big, Math.round((big.width - w) / 2), 0, w, c.height, 0, 0, w, c.height); if (beltReady(b, w * 2.4)) plateCache.set(key, c); return c; }

// ---------------- photo belts: metal gloss, light and display (2026-12-29, owner: more realism) ----------------
// The photo stays the photo: these only add light on top of it. A per-photo "metal mask" (gold/silver plate pixels, not the
// leather strap) is measured once from the cut-out; the shine sweep and the top light are clipped to it, so only metal catches the light.
const maskCache = new Map(); let scratch = null;
function metalMask(img) { const key = img.src || img; if (maskCache.has(key)) return maskCache.get(key);
  let c = null; try { const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height; if (!w || !h) return null;
    c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, w, h), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const r = p[i], gg = p[i + 1], b = p[i + 2], a = p[i + 3]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); const v = mx / 255, s = mx ? (mx - mn) / mx : 0;
      let m = 0; if (s < 0.2 && v > 0.5) m = (v - 0.5) / 0.5; // silver / chrome
      else if (r >= gg && gg > b && s > 0.2 && s < 0.85 && v > 0.45 && (r - gg) < (r - b) * 0.75) m = (v - 0.4) / 0.6; // gold
      m = Math.pow(Math.max(0, Math.min(1, m)), 0.6) * a / 255; p[i] = p[i + 1] = p[i + 2] = 255; p[i + 3] = Math.round(m * 255); }
    g.putImageData(d, 0, 0); } catch (e) { c = null; } // (a tainted canvas on a file:// page: no gloss, the photo still draws)
  maskCache.set(key, c); return c; }
/** shine sweep phase for "now": a soft band crosses the metal every ~3.6 s (0..1 while crossing, <0 or >1 = resting) */
export function shinePhase(t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000, period = 3.6, offset = 0) { const u = ((t + offset) % period) / period; return u * 1.8 - 0.4; }
/** light the metal of a photo belt already drawn at x,y (top-left) w×h: a gentle top light + an optional moving specular band.
 *  Cheap: one small scratch canvas per call (in-match belts are ~100–200 px wide). */
export function glossBelt(g, b, x, y, w, h, opts = {}) { const ph = photoImg(b, w); if (!ph) return; const mk = metalMask(ph); if (!mk) return; w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  if (!scratch) scratch = document.createElement('canvas'); if (scratch.width < w) scratch.width = w; if (scratch.height < h) scratch.height = h; const s = scratch.getContext('2d');
  s.setTransform(1, 0, 0, 1, 0, 0); s.imageSmoothingEnabled = true;
  const top = opts.light ?? 0.16; const op = g.globalCompositeOperation; const blit = () => { g.globalCompositeOperation = 'lighter'; g.drawImage(scratch, 0, 0, w, h, x, y, w, h); g.globalCompositeOperation = op; };
  const masked = paint => { s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, w, h); s.drawImage(mk, 0, 0, w, h); s.globalCompositeOperation = 'source-in'; paint(); blit(); };
  if (top > 0) masked(() => { const gr = s.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `rgba(255,250,235,${top})`); gr.addColorStop(0.45, `rgba(255,250,235,${top * 0.35})`); gr.addColorStop(1, 'rgba(255,250,235,0)'); s.fillStyle = gr; s.fillRect(0, 0, w, h); });
  const ph2 = opts.phase; if (ph2 != null && ph2 > -0.3 && ph2 < 1.3) masked(() => { const cx = ph2 * (w + h) - h * 0.5, bw = Math.max(6, w * 0.09); const sg = s.createLinearGradient(cx - bw, 0, cx + bw, -bw * 0.5);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,255,248,${opts.shine ?? 0.8})`); sg.addColorStop(1, 'rgba(255,255,255,0)'); s.fillStyle = sg; s.fillRect(0, 0, w, h); }); }
/** a photo belt with light: soft contact shadow, the photo, top light + shine. Centred at cx,cy, fitted in width × opts.maxH.
 *  Returns the drawn box {x,y,w,h} (null when the belt has no photo yet — it falls back to drawBelt). */
export function drawBeltLit(g, b, cx, cy, width, opts = {}) { const ph = photoImg(b, width); if (!ph || b.image) { drawBelt(g, b, cx, cy, width, opts); return null; }
  let w = width, h = width * ph.height / ph.width; if (opts.maxH && h > opts.maxH) { h = opts.maxH; w = h * ph.width / ph.height; } const x = cx - w / 2, y = cy - h / 2;
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (opts.shadow !== false) { g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = Math.max(2, h * 0.08); g.shadowOffsetY = Math.max(1, h * 0.05); g.drawImage(ph, x, y, w, h); g.restore(); }
  else g.drawImage(ph, x, y, w, h);
  glossBelt(g, b, x, y, w, h, opts); g.imageSmoothingEnabled = sm; return { x, y, w, h }; }
/** paintBelt with light (static: top light, no moving band) for menu canvases (Champions, results, tournaments) */
export function paintBeltLit(c, b, cx, cy, width, opts = {}) { const draw = phase => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); try { drawBeltLit(g, b, cx, cy, width * (opts.shadow === false ? 1 : 0.97), Object.assign({ maxH: c.height * (opts.shadow === false ? 0.98 : 0.9) }, opts, { phase })); } catch (e) { } };
  // opts.sweep: a shine band crosses the metal once when it appears, then every ~7 s while the canvas is on screen (rAF only during a pass)
  const sweep = () => { if (!opts.sweep || typeof requestAnimationFrame === 'undefined' || !photoBox(b, width)) return; const t0 = performance.now(), dur = 1300;
    const step = () => { if (!c.isConnected && performance.now() - t0 > 400) return; const u = (performance.now() - t0) / dur; draw(u * 1.7 - 0.35); if (u < 1) requestAnimationFrame(step); else { draw(null); setTimeout(() => { if (c.isConnected) sweep(); }, 7000); } }; requestAnimationFrame(step); };
  draw(null); if (!beltReady(b, width)) whenBelt(b, width, () => { draw(null); sweep(); }); else setTimeout(sweep, 250); return c; }
/** the size a photo belt draws at for width w (and maxH = w/2), or null while its photo is not loaded */
export function photoBox(b, w, maxH = w * 0.5) { const ph = photoImg(b, w); if (!ph || b.image) return null; let ww = w, h = w * ph.height / ph.width; if (h > maxH) { h = maxH; ww = h * ph.width / ph.height; } return { w: ww, h }; }
