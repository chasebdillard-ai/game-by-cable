// HD faces (enhancement sprint 2027-01-02, item 5): every visible wrestler's / referee's head is drawn again at the screen's full
// resolution on the HUD canvas (which already runs at device pixels), over its pixel-sprite head, so faces, paint, beards and
// bandanas get 2–4× the detail without rendering the rest of the game at a higher resolution.
// Correct layering: the full-resolution head is painted into a small scratch canvas, then everything the game drew OVER that
// head on the pixel canvas is cut out of it (his own front arm, sprites drawn later, the ring platform, ropes/posts, the fg layer),
// then the frame's full-screen light (vignette, venue light, entrance tint, flash) is laid over it, then it is copied to the HUD
// canvas under the HUD text. Skipped (pixel head stays) in cage/structure matches, mid-turn squash, flashes and fades.
// Options → Faces: HD (default) / Classic. Cost: ~0.05–0.15 ms per head (vector face + a few mask blits), no getImageData.
import { drawWrestler, joints, HEAD_K, getPose, hasPrints, hasLegPrints } from './sprite.js';
import { blitLog } from './crisp.js';
import * as T from './arena-tex.js';
import { RING_Z, POST_Z } from '../engine/ring.js';

let sc = null, sg = null;
function scratch(w, h) { if (!sc) { sc = document.createElement('canvas'); sg = sc.getContext('2d'); } if (sc.width < w || sc.height < h) { sc.width = Math.max(sc.width, w); sc.height = Math.max(sc.height, h); } return sg; }
/** a context wrapper whose setTransform is composed with main-pixel → scratch-pixel (scale K, offset -X0,-Y0), so code written for the
 *  pixel canvas (ropes, venue light) draws straight into the scratch at full resolution */
function proxied(g, K, X0, Y0) {
  return new Proxy(g, { get(t, p) { if (p === 'setTransform') return (a, b, c, d, e, f) => t.setTransform(a * K, b * K, c * K, d * K, e * K - X0, f * K - Y0);
    if (p === 'canvas') return t.canvas; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, p, v) { t[p] = v; return true; } });
}
const LIMBS = { torso: 14, neck: 6.2, ua: 7.6, fa: 7.4, th: 10, sh: 10 };

/** should this match use HD heads at all (structures drawn over the wrestlers are not masked) */
export function hdHeadsAllowed(r) { const m = r.m; if (!m || !r.opts.hdHeads) return false; if (m.cage || m.rules.warcage || m.asy || m.pj || m.ch || m.rr || m.item || r.present) return false;
  return r.hud && r.hud.width / r.c.width >= 1.5; }
/** queue a head (called right after its sprite blit) */
export function queueHead(r, look, pose, px, py, face, pxScale, o) {
  if (o.flash || o.alpha !== undefined || (o.sqx !== undefined && o.sqx < 0.98)) return;
  (r.headJobs || (r.headJobs = [])).push({ look, pose: Object.assign({}, pose), px: Math.round(px), py: Math.round(py), face, pxScale, blood: o.blood || 0, robe: !!o.robe, sway: o.sway, expr: o.expr || '', idx: blitLog.list.length, stage: r._stage || 0 });
}

// head cache: the full-resolution head (no masks) per look × facing × scale × head angle (3° steps) × hair sway × blood, drawn centred
const hcache = new WeakMap(); let hcount = 0; const hring = []; const HMAX = 140; export const headStats = { hit: 0, miss: 0 };
function cachedHead(look, pose, J, face, scale, hs, o) {
  const ang = Math.round(J.ang * 180 / Math.PI / 3); const key = face + '|' + scale.toFixed(2) + '|' + ang + '|' + (o.sway || 0) + '|' + Math.round((o.blood || 0) * 10) + (o.robe ? 'r' : '') + (o.expr ? '|' + o.expr : '');
  let M = hcache.get(look); if (!M) { M = new Map(); hcache.set(look, M); } let E = M.get(key); if (E) { headStats.hit++; return E; } headStats.miss++;
  const S = scale * hs, R = Math.ceil(15 * S * HEAD_K) + 2, c = document.createElement('canvas'); c.width = c.height = R * 2; const g = c.getContext('2d');
  // place the feet so the head joint lands on the canvas centre; quantized angle = same rotation for every pose sharing this key
  const p = Object.assign({}, pose); const fx = R - face * S * J.head.x, fy = R + S * J.head.y;
  drawWrestler(g, look, p, fx, fy, face, { scale, hd: true, part: 'head', blood: o.blood, robe: o.robe, sway: o.sway, expr: o.expr });
  E = { c, R }; M.set(key, E); hring.push([M, key]); hcount++; while (hcount > HMAX) { const [m0, k0] = hring.shift(); m0.delete(k0); hcount--; }
  return E;
}
/** does any rope line (3 heights per side) or post of this ring pass through the screen box? sampled along each side */
function nearRopes(r, rg, bx, by, bw, bh) { const n = rg.verts.length; const X = (x, y, z) => r.PX(x, y, z - (r.ringBob || 0)); const pad = 4;
  const inBox = q => q.x > bx - pad && q.x < bx + bw + pad && q.y > by - pad && q.y < by + bh + pad;
  for (let i = 0; i < n; i++) { const a = rg.postPos(i), b = rg.postPos((i + 1) % n);
    for (let z = 0; z <= POST_Z; z += 3) if (inBox(X(a.x, a.y, RING_Z + z))) return true; // the post
    for (const rz of [9, 17, 25]) { const p0 = X(a.x, a.y, RING_Z + rz), p1 = X(b.x, b.y, RING_Z + rz); const L = Math.hypot(p1.x - p0.x, p1.y - p0.y), k = Math.max(2, Math.ceil(L / 4));
      for (let s = 0; s <= k; s++) { const t = s / k; if (inBox({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t + 2 })) return true; } } }
  return false; }
/** does the arena's foreground layer (front barricade, front-row fans) cover any of this screen box? coarse 8-px grid built once per layer */
const fgGrid = new WeakMap();
function fgCovers(r, bx, by, bw, bh) { if (!r.fg) return false; const c = r.fg[0]; let G = fgGrid.get(c);
  if (!G) { const C = 8, gw = Math.ceil(c.width / C), gh = Math.ceil(c.height / C); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const cells = new Uint8Array(gw * gh);
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) cells[((y / C) | 0) * gw + ((x / C) | 0)] = 1; G = { C, gw, gh, cells }; fgGrid.set(c, G); }
  const x0 = Math.max(0, ((bx - r.ox) / G.C) | 0), y0 = Math.max(0, ((by - r.oy) / G.C) | 0), x1 = Math.min(G.gw - 1, ((bx + bw - r.ox) / G.C) | 0), y1 = Math.min(G.gh - 1, ((by + bh - r.oy) / G.C) | 0);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (G.cells[y * G.gw + x]) return true; return false; }
/** the frame's full-screen light at one screen point, as solid fills (the light changes slowly across a head): vignette, venue
 *  darkness, ring wash, strobe (render.js draw + arena-tex.js venueLight; the slow-moving haze glow is left out) */
function lightAt(r, x, y, cheer) { const out = [], Z = r.ZM, A = r.arena || {}, m = r.m;
  const v = r.vigAt; if (v) { const d = Math.hypot((x - r.ox) / Z - v.x, (y - r.oy) / Z - v.y); const t = Math.max(0, Math.min(1, (d - 40) / 290)); const a = t < 0.55 ? 0.06 * t / 0.55 : 0.06 + (v.a - 0.06) * (t - 0.55) / 0.45; if (a > 0.004) out.push(['#000000', a]); }
  if (A.venue && A.venue !== 'arena' || A.wash || A.haze || A.strobe || (A.houseLights ?? 0.15) !== 0.15) { const tod = A.timeOfDay || 'night'; const day = tod === 'day' ? 1 : tod === 'dusk' ? 0.5 : 0;
    const dark = Math.max(0, 0.32 * (1 - Math.max(A.houseLights ?? 0.15, day)) - 0.05); if (dark > 0) out.push(['#000008', dark]);
    if (A.wash) { const c = r.PX(0, 0, 16); const d = Math.hypot(x - c.x, y - c.y); const a = 0x30 / 255 * (1 - Math.max(0, Math.min(1, (d - 10) / (r.c.width * 0.45 - 10)))); if (a > 0.004) out.push([A.wash, a]); }
    if (A.strobe && cheer && Math.floor(m.time * 14) % 3 === 0) out.push(['#ffffff', 0.16]); }
  if (r._flashA > 0.01) out.push(['#ffffff', r._flashA]); if (r.tint) out.push([r.tint.c, r.tint.a]);
  return out; }

/** HD faces on: render.js draws the ropes + posts + pads (front / back half) into these pixel-canvas-sized layers and blits them, so the
 *  exact rope pixels that went over a head are at hand for its mask at no extra drawing cost */
const rmask = { front: null, back: null, fid: -1, done: {} };
export function ropeLayer(r, which) { let c = rmask[which]; if (!c || c.width !== r.c.width || c.height !== r.c.height) { c = rmask[which] = document.createElement('canvas'); c.width = r.c.width; c.height = r.c.height; }
  rmask.done[which] = r._hdFrame; const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); return g; }
function ropeMask(r, which) { return rmask.done[which] === r._hdFrame ? rmask[which] : null; }
export function drawHeads(r, h) {
  const jobs = r.headJobs; if (!jobs || !jobs.length) return; const KH = r.hud.width / r.c.width, K = Math.min(KH, 3), m = r.m; const cheer = (r.cheerT || 0) > 0;
  for (const j of jobs) {
    const hs = (j.look.height || 185) / 185, S = j.pxScale * hs; const J = joints(Object.assign({}, getPose(null), j.pose), LIMBS);
    const hx = j.px + j.face * S * J.head.x, hy = j.py - S * J.head.y; const E = cachedHead(j.look, j.pose, J, j.face, j.pxScale * K, hs, j);
    const Rm = E.R / K; let bx = Math.floor(hx - Rm), by = Math.floor(hy - Rm), bw = Math.ceil(Rm * 2) + 1, bh = bw;
    // HD gear prints (premium DLC pack 2027-01-02: Cena's tee print, Cardona's trunks art): the box grows to take in the torso (hip → shoulders ± chest)
    const pr = hasPrints(j.look); if (pr) { const tr = 11 * S; const x0 = Math.min(bx, Math.floor(j.px + j.face * S * J.hip.x - tr), Math.floor(j.px + j.face * S * J.sh.x - tr)), y0 = Math.min(by, Math.floor(j.py - S * J.sh.y - tr), Math.floor(j.py - S * J.hip.y - tr)); const x1 = Math.max(bx + bw, Math.ceil(j.px + j.face * S * J.hip.x + tr), Math.ceil(j.px + j.face * S * J.sh.x + tr)), y1 = Math.max(by + bh, Math.ceil(j.py - S * J.hip.y + tr), Math.ceil(j.py - S * J.sh.y + tr)); bx = x0; by = y0; bw = x1 - x0; bh = y1 - y0;
      if (hasLegPrints(j.look)) { const ky = Math.ceil(j.py - S * Math.min(J.fl[1].y, J.bl[1].y) + 8 * S); if (ky > by + bh) bh = ky - by; const kx0 = Math.floor(j.px + j.face * S * J.fl[1].x - 8 * S), kx1 = Math.ceil(j.px + j.face * S * J.fl[1].x + 8 * S); if (kx0 < bx) { bw += bx - kx0; bx = kx0; } if (kx1 > bx + bw) bw = kx1 - bx; } } // + the knee pads
    if (bx > r.c.width || by > r.c.height || bx + bw < 0 || by + bh < 0) continue;
    // what was drawn over this head on the pixel canvas
    const fa = J.fa; let ax0 = 1e9, ay0 = 1e9, ax1 = -1e9, ay1 = -1e9; for (const q of fa) { const X = j.px + j.face * S * q.x, Y = j.py - S * q.y; if (X < ax0) ax0 = X; if (X > ax1) ax1 = X; if (Y < ay0) ay0 = Y; if (Y > ay1) ay1 = Y; }
    const aw = 4 * S, arm = pr || !(ax1 + aw < hx - 6 * S || ax0 - aw > hx + 6 * S || ay1 + aw < hy - 6 * S || ay0 - aw > hy + 6 * S);
    const L = blitLog.list, later = []; for (let i = j.idx; i < L.length; i++) { const b = L[i]; if (b.x > bx + bw || b.y > by + bh || b.x + b.w < bx || b.y + b.h < by) continue; later.push(b); }
    const ropes = j.stage <= 2 && m.ring ? m.ring.rings.filter(rg => nearRopes(r, rg, bx, by, bw, bh)) : [];
    const ring = j.stage === 0 && r.ringL, fg = r.fgAt ? r.fgAt(bx, by, bw, bh) : !!r.fg; const light = lightAt(r, hx, hy, cheer);
    const X0 = bx * K, Y0 = by * K, W = bw * K, H = bh * K; const g = scratch(W, H); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    if (pr) drawWrestler(g, j.look, j.pose, j.px * K - X0, j.py * K - Y0, j.face, { scale: j.pxScale * K, part: 'prints', robe: j.robe }); // the print, under his head
    g.drawImage(E.c, Math.round(hx * K - X0 - E.R), Math.round(hy * K - Y0 - E.R));
    g.globalCompositeOperation = 'destination-out';
    if (arm) drawWrestler(g, j.look, j.pose, j.px * K - X0, j.py * K - Y0, j.face, { scale: j.pxScale * K, part: 'farm', sway: j.sway, robe: j.robe }); // his own front arm over his head (and over his print)
    if (pr) drawWrestler(g, j.look, j.pose, j.px * K - X0, j.py * K - Y0, j.face, { scale: j.pxScale * K, part: 'fleg', robe: j.robe }); // front leg over a trunks print
    if (pr && hasLegPrints(j.look)) { g.globalCompositeOperation = 'source-over'; drawWrestler(g, j.look, j.pose, j.px * K - X0, j.py * K - Y0, j.face, { scale: j.pxScale * K, part: 'fprints', robe: j.robe }); // the front leg's own prints (side-cut trunks, printed pad) at full resolution
      g.globalCompositeOperation = 'destination-out'; if (arm) drawWrestler(g, j.look, j.pose, j.px * K - X0, j.py * K - Y0, j.face, { scale: j.pxScale * K, part: 'farm', sway: j.sway, robe: j.robe }); }
    g.setTransform(K, 0, 0, K, -X0, -Y0); g.imageSmoothingEnabled = false;
    for (const b of later) g.drawImage(b.c, b.x, b.y, b.w, b.h); // sprites drawn after him
    const sub = (img, ix, iy) => { const sx = bx - ix, sy = by - iy; const x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(img.width, sx + bw), y1 = Math.min(img.height, sy + bh); if (x1 > x0 && y1 > y0) g.drawImage(img, x0, y0, x1 - x0, y1 - y0, ix + x0, iy + y0, x1 - x0, y1 - y0); };
    if (ring) sub(r.ringL, r.ox, r.oy + Math.round((r.ringBob || 0) * r.ZM)); // ring platform in front of a man on the far floor
    if (ropes.length) { g.setTransform(K, 0, 0, K, -X0, -Y0); const fm = ropeMask(r, 'front'); if (fm) sub(fm, 0, 0); const bm = j.stage <= 1 && ropeMask(r, 'back'); if (bm) sub(bm, 0, 0); }
    if (fg) { g.setTransform(K, 0, 0, K, -X0, -Y0); sub(r.fg[0], r.ox, r.oy); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (light.length) { let R = 0, G = 0, B = 0, A = 0; for (const [c, a0] of light) { const a = Math.min(1, a0), n = parseInt(c.slice(1, 7), 16); const A2 = a + A * (1 - a); if (A2 <= 0) continue; R = (((n >> 16) & 255) * a + R * A * (1 - a)) / A2; G = (((n >> 8) & 255) * a + G * A * (1 - a)) / A2; B = ((n & 255) * a + B * A * (1 - a)) / A2; A = A2; } // all the over-fills composed into one
      if (A > 0.003) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = A; g.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } }
    g.globalCompositeOperation = 'source-over';
    h.save(); h.setTransform(1, 0, 0, 1, 0, 0); h.imageSmoothingEnabled = true; const vz = r.vz; h.drawImage(sc, 0, 0, W, H, r.vx(bx) * KH, r.vy(by) * KH, bw * KH * vz, bh * KH * vz); h.restore(); // through the broadcast camera's zoom
  }
}
