// Pixel trophy art (original): a tall two-handled loving cup with a domed lid + finial, banded engraved body,
// short stem and flared pedestal foot — drawn procedurally per pixel row so it stays crisp at any integer size.
// A trophy with `image` set draws that picture instead (swappable art; real named trophies arrive with Phase 4 packs).
import { cachedImg } from '../engine/util.js';
/** start loading trophy photo cut-outs early (pack trophies with `image`) */
export function preloadTrophies(list) { for (const t of list || []) if (t && t.image && !/^data:/.test(t.image)) cachedImg(t.image); }
const PAL = { silver: ['#2c3038', '#545b66', '#8a929e', '#bcc4ce', '#e6ebf0', '#ffffff'], gold: ['#3a2606', '#7a5212', '#b8862a', '#e2b84a', '#f8e08a', '#fffbe0'], bronze: ['#2a160a', '#5e3416', '#94582a', '#c07a42', '#e4a874', '#fff0e0'] };
// profile: [y (0 top .. 1 bottom), radius as a fraction of the height]; linearly interpolated per row
const PROFILES = {
  loving: [[0, 0.02], [0.02, 0.035], [0.05, 0.02], [0.065, 0.04], [0.1, 0.11], [0.15, 0.18], [0.19, 0.215], [0.2, 0.25], [0.225, 0.25], [0.23, 0.225], [0.24, 0.235], [0.3, 0.24], [0.44, 0.245], [0.45, 0.262], [0.47, 0.262], [0.48, 0.24], [0.58, 0.22], [0.66, 0.15], [0.7, 0.08], [0.72, 0.055], [0.75, 0.06], [0.76, 0.08], [0.78, 0.06], [0.82, 0.075], [0.88, 0.2], [0.93, 0.27], [0.95, 0.285], [1, 0.285]],
  open: [[0.1, 0.24], [0.13, 0.26], [0.14, 0.235], [0.3, 0.245], [0.44, 0.245], [0.45, 0.262], [0.47, 0.262], [0.48, 0.24], [0.58, 0.22], [0.66, 0.15], [0.7, 0.08], [0.72, 0.055], [0.76, 0.08], [0.78, 0.06], [0.82, 0.075], [0.88, 0.2], [0.93, 0.27], [0.95, 0.285], [1, 0.285]],
  goblet: [[0.05, 0.2], [0.08, 0.23], [0.3, 0.22], [0.45, 0.19], [0.55, 0.12], [0.6, 0.05], [0.8, 0.045], [0.84, 0.08], [0.92, 0.22], [1, 0.24]] };
const BANDS = { loving: [[0.195, 0.235], [0.445, 0.48], [0.745, 0.785], [0.93, 0.96]], open: [[0.1, 0.14], [0.445, 0.48], [0.745, 0.785], [0.93, 0.96]], goblet: [[0.05, 0.08], [0.8, 0.84]] };
const ENGRAVED = { loving: [[0.24, 0.44], [0.49, 0.64], [0.83, 0.93], [0.1, 0.19]], open: [[0.15, 0.44], [0.49, 0.64], [0.83, 0.93]], goblet: [[0.09, 0.42]] };
function radiusAt(prof, y) { if (y < prof[0][0]) return 0; for (let i = 1; i < prof.length; i++) { const [y1, r1] = prof[i], [y0, r0] = prof[i - 1]; if (y <= y1) return r0 + (r1 - r0) * (y - y0) / Math.max(1e-6, y1 - y0); } return prof[prof.length - 1][1]; }
const cache = new Map();
/** the cup as a canvas `h` pixels tall (width 0.9h) */
export function trophyCanvas(t, h) { h = Math.max(12, Math.round(h)); const key = [t && t.id, t && t.style, t && t.metal, t && t.engraving, t && t.ribbon, t && (t.image || '').length, h].join(':'); if (cache.has(key)) return cache.get(key);
  const W = Math.round(h * 0.9) | 1, c = typeof document !== 'undefined' ? document.createElement('canvas') : null; if (!c) return null; c.width = W; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const img = t && t.image ? cachedImg(t.image) : null;
  if (img) { const s = Math.min(W / img.width, h / img.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; /* photo cut-out (e.g. a pack's real cup): smooth downscale */ g.drawImage(img, (W - img.width * s) / 2, h - img.height * s, img.width * s, img.height * s); if (img.complete) cache.set(key, c); return c; }
  const style = PROFILES[t && t.style] ? t.style : 'loving'; const prof = PROFILES[style], P = PAL[(t && t.metal) || 'silver'] || PAL.silver; const cx = (W - 1) / 2;
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const inside = (fy, fx) => Math.abs(fx) <= radiusAt(prof, fy) * h;
  // handles first (behind the body edge): an S-scroll from the upper band out and down to the lower body, curled at both ends
  if (style !== 'goblet') { const th = Math.max(1, Math.round(h / 40)); for (const sgn of [-1, 1]) { let last = null;
      for (let k = 0; k <= 160; k++) { const u = k / 160; const y = 0.24 + u * 0.31; const bulge = Math.sin(u * Math.PI) ; const x = 0.25 + bulge * 0.13 + (u < 0.2 ? (0.2 - u) * 0.5 : 0);
        const X = Math.round(cx + sgn * x * h), Y = Math.round(y * h); for (let a = 0; a < th; a++) for (let b = 0; b < th; b++) px(X + sgn * a, Y + b, u < 0.5 ? P[3] : P[2]); px(X + sgn * th, Y, P[1]); last = [X, Y]; }
      // scroll curls at both ends of the handle (partial rings, outer side)
      for (const [x0, y0, rr, a0, a1] of [[0.37, 0.235, 0.026, -0.6, 3.6], [0.275, 0.565, 0.02, -2.6, 1.4]]) { const X = cx + sgn * x0 * h, Y = y0 * h, R = Math.max(1.5, rr * h);
        for (let a = 0; a <= 28; a++) { const an = a0 + (a1 - a0) * a / 28; for (let q = 0; q < th; q++) px(Math.round(X + sgn * Math.cos(an) * (R - q)), Math.round(Y - Math.sin(an) * (R - q)), a < 14 ? P[4] : P[2]); } } } }
  // body rows
  const bands = BANDS[style], eng = ENGRAVED[style]; const inBand = fy => bands.some(([a, b]) => fy >= a && fy <= b); const inEng = fy => eng.some(([a, b]) => fy >= a && fy <= b);
  for (let y = 0; y < h; y++) { const fy = (y + 0.5) / h; const r = radiusAt(prof, fy) * h; if (r < 0.5) continue; const x0 = Math.round(cx - r), x1 = Math.round(cx + r);
    for (let x = x0; x <= x1; x++) { const n = (x - cx) / Math.max(1, r); // -1 left edge .. 1 right edge
      let i = n < -0.82 ? 2 : n < -0.55 ? 4 : n < -0.38 ? 5 : n < -0.1 ? 4 : n < 0.35 ? 3 : n < 0.75 ? 2 : 1;
      if (inBand(fy)) i = Math.min(5, i + (n < 0 ? 1 : 0)); if (x === x0 || x === x1) i = 0;
      // engraved scrollwork: a plain oval cartouche in the middle, dense pattern around it
      if (inEng(fy) && x !== x0 && x !== x1 && (!t || t.engraving !== 'plain')) { const ex = (x - cx) / (h * 0.11), eyc = fy < 0.45 ? 0.34 : fy < 0.66 ? 0.56 : 0.88, ey = (fy - eyc) / 0.06; const cart = ex * ex + ey * ey < 1 && fy < 0.66;
        const pat = Math.sin(x * 1.7 + Math.sin(y * 0.9) * 2.2) + Math.sin(y * 1.3 - x * 0.6) > 0.95; if (cart) { if (Math.abs(ex * ex + ey * ey - 1) < 0.25) i = Math.max(1, i - 2); } else if (pat) i = Math.max(1, i - 2); }
      px(x, y, P[i]); } }
  // a ribbon in the promotion colour tied round the stem (optional)
  if (t && t.ribbon) { const y = Math.round(0.74 * h); g.fillStyle = t.ribbon; g.fillRect(Math.round(cx - 0.07 * h), y, Math.round(0.14 * h) + 1, Math.max(1, Math.round(h / 30))); g.fillRect(Math.round(cx + 0.03 * h), y, Math.max(1, Math.round(h / 40)), Math.round(0.1 * h)); g.fillRect(Math.round(cx + 0.06 * h), y, Math.max(1, Math.round(h / 40)), Math.round(0.08 * h)); }
  cache.set(key, c); return c; }
/** draw centred on cx with its base at baseY, `h` pixels tall (caller's transform; keep h an integer for crisp pixels) */
export function drawTrophy(g, t, cx, baseY, h) { const c = trophyCanvas(t, h); if (!c) return; const old = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(c, Math.round(cx - c.width / 2), Math.round(baseY - c.height)); g.imageSmoothingEnabled = old; }
