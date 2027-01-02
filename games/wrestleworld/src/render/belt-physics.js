// Belt physics (owner, Chase 2027-01-02: "all belts move like real belts on TV"). Shared by every photo belt of every promotion.
// The real photo cut-out is cut into vertical slices along a verlet chain: a floppy leather strap (segments with weak bend stiffness
// that sag, swing and dangle at the ends) hinged to heavy rigid plates (the centre plate is one rigid body; each side-plate stretch of
// strap next to it is one rigid segment on a stiffer hinge). Nothing is redrawn — every slice is the photo's own pixels, and the centre
// plate (+ side plates off phones) gets the existing metal light, with the shine band following the plate as it turns.
// Used for: the winner's celebration (podium pick-up → held aloft by the centre plate), the entrance raise (held aloft) and the entrance
// carry (slung over the shoulder, hanging from one end). Still never worn round the waist. The podium stand itself keeps the belt still.
// Cost: ≤ 12 points, 2–4 constraint passes, ≤ 11 drawImage slices per belt; phones (BeltPhys.lite) use fewer slices, 30 Hz steps and
// gloss on the centre plate only. Simulated in belt-width units (W = 1) so it looks the same at every zoom / screen size.
import { glossBelt, photoSrc } from './belt.js';
import { cachedImg } from '../engine/util.js';

export const BeltPhys = { on: true, lite: false, G: 9.5 /* W/s² (~1.1 m belt) */, damp: 0.96 };
const rigs = new Map();
// phones: fewer slices, 30 Hz steps, 2 passes, gloss on the centre plate only (same test main.js uses for 'phone')
try { BeltPhys.lite = typeof window !== 'undefined' && Math.min(innerWidth, innerHeight) < 600 && !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); } catch (e) { }

/** which columns of the photo are rigid metal (centre plate, side plates, keepers) and which are bare leather, measured once per photo:
 *  64 column bins; a bin is metal when ≥ 22% of its opaque pixels are bright metal (gold / silver / chrome), leather otherwise.
 *  Also the strap's vertical centre + thickness per bin (joint fillers sit on the leather, not on the empty photo corners). */
const anaCache = new Map();
export function analysePhoto(img) { const key = img.src || img; if (anaCache.has(key)) return anaCache.get(key); let A = null;
  try { const w = Math.min(256, img.width), h = Math.max(8, Math.round(img.height * w / img.width)); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; const B = 64, metal = new Array(B).fill(0), op = new Array(B).fill(0), top = new Array(B).fill(1), bot = new Array(B).fill(0);
    for (let x = 0; x < w; x++) { const b = Math.min(B - 1, Math.floor(x * B / w)); for (let y = 0; y < h; y++) { const o = (y * w + x) * 4; if (d[o + 3] < 128) continue; op[b]++; const r = d[o], gg = d[o + 1], bb = d[o + 2], mx = Math.max(r, gg, bb);
      if (mx > 120 && (r + gg + bb) / 3 > 95) metal[b]++; top[b] = Math.min(top[b], y / h); bot[b] = Math.max(bot[b], y / h); } }
    A = { B, metal: metal.map((m, i) => op[i] ? m / op[i] : 0), top, bot }; } catch (e) { A = null; }
  anaCache.set(key, A); return A; }

/** chain layout along the belt (0..1). With the photo analysed: every metal block is ONE rigid segment (the block holding the middle is
 *  the centre plate), bare leather between and beyond them is cut into short floppy segments (≤ 6% of the belt), so the belt only bends
 *  where the real one does — in the leather. Without it (node tests, no canvas): centre plate = photoPlate, side-plate stretch, strap. */
export function layout(belt, lite, A) { const pf = Math.min(0.62, Math.max(0.24, (belt && belt.photoPlate) || 0.42));
  let xs = [], rigid = [];
  if (A) { const B = A.B, M = A.metal; // leather = little metal, or a clear dip between two plates (the keeper/leather gap a side plate hinges on)
    const isM = M.map((f, i) => { const nb = Math.max(...M.slice(Math.max(0, i - 3), i)), na = Math.max(...M.slice(i + 1, i + 4)); return !(f < 0.3 || (i > 0 && i < B - 1 && f < 0.6 * Math.min(nb, na))); });
    for (let i = 0; i < B; i++) if (Math.abs((i + 0.5) / B - 0.5) < 0.08) isM[i] = true; // the middle of the centre plate is always metal
    const mkRuns = () => { const runs = []; let s0 = 0; for (let i = 1; i <= B; i++) if (i === B || isM[i] !== isM[s0]) { runs.push({ a: s0 / B, b: i / B, m: isM[s0], i0: s0, i1: i }); s0 = i; } return runs; };
    for (const r of mkRuns()) if (r.m && r.i1 - r.i0 < 3 && !(r.a < 0.5 && r.b > 0.5)) for (let i = r.i0; i < r.i1; i++) isM[i] = false; // a 1–2 bin 'plate' inside a leather gap is a keeper: part of the hinge
    const runs = mkRuns();
    const maxL = lite ? 0.09 : 0.06; xs.push(0);
    for (const r of runs) { if (r.m) { xs.push(r.b); rigid.push(true); } else { const n = Math.max(1, Math.ceil((r.b - r.a) / maxL - 1e-6)); for (let k = 1; k <= n; k++) { xs.push(r.a + (r.b - r.a) * k / n); rigid.push(false); } } }
    const pl = xs.findIndex((x, i) => i < xs.length - 1 && x <= 0.5 && xs[i + 1] >= 0.5);
    const n = xs.length; const k = xs.map((x, i) => i === 0 || i === n - 1 ? 0 : (rigid[i - 1] && rigid[i]) ? 0.06 : (rigid[i - 1] || rigid[i]) ? 0.05 : 0.03);
    const lim = xs.map((x, i) => (rigid[i - 1] && rigid[i]) ? 0.32 : (rigid[i - 1] || rigid[i]) ? 0.42 : 0.5);
    return { xs, n, pl, k, pf, rigid, A, lim }; }
  const a = 0.5 - pf / 2, b = 0.5 + pf / 2; const sp = a * 0.5; const m = lite ? 2 : 3;
  for (let i = 0; i <= m; i++) xs.push((a - sp) * i / m); xs.push(a); xs.push(b); xs.push(b + sp); for (let i = 1; i <= m; i++) xs.push(b + sp + (1 - b - sp) * i / m);
  const n = xs.length, pl = m + 1; rigid = xs.slice(1).map((x, i) => i === pl || i === pl - 1 || i === pl + 1);
  const k = xs.map((x, i) => i === 0 || i === n - 1 ? 0 : i === pl || i === pl + 1 ? 0.2 : (i === pl - 1 || i === pl + 2) ? 0.1 : 0.025);
  const lim = xs.map((x, i) => i === pl || i === pl + 1 ? 0.4 : 0.5);
  return { xs, n, pl, k, pf, rigid, A: null, lim }; }

class Rig { constructor(belt, lite, A) { Object.assign(this, layout(belt, lite, A)); this.p = null; this.o = null; this.th = 0; this.tv = 0; this.last = 0; this.seen = 0; this.ax = null; this.avx = 0; }
  init(ax, ay, mode, ang) { const { xs } = this; const c = Math.cos(ang || 0), s = Math.sin(ang || 0); const x0 = mode === 'end' ? 0 : 0.5;
    this.p = xs.map(x => ({ x: ax + (x - x0) * c, y: ay + (x - x0) * s + (mode === 'end' ? 0 : Math.abs(x - 0.5) * 0.15) })); this.o = this.p.map(q => ({ x: q.x, y: q.y })); this.ax = { x: ax, y: ay }; }
  /** one fixed step. mode 'centre': the plate is held at (ax, ay) with a spring-damped tilt; 'end': the left strap end is pinned at (ax, ay) pointing along ang */
  step(h, ax, ay, mode, ang) { const P = this.p, O = this.o, { xs, n, pl, k } = this; const G = BeltPhys.G, D = BeltPhys.damp;
    // anchor velocity / acceleration → the plate swings against the motion (inertia of the heavy plate)
    const vx = (ax - this.ax.x) / h; const acc = (vx - this.avx) / h; this.avx = vx; this.ax = { x: ax, y: ay };
    for (let i = 0; i < n; i++) { const q = P[i], o = O[i]; let vx = (q.x - o.x) * D, vy = (q.y - o.y) * D; const sp = Math.hypot(vx, vy), mx = 0.03; if (sp > mx) { vx *= mx / sp; vy *= mx / sp; } /* speed cap: no energy blow-ups */ o.x = q.x; o.y = q.y; q.x += vx; q.y += vy + G * h * h; }
    const pin = () => { if (mode === 'end') { P[0].x = ax; P[0].y = ay; const L = xs[1] - xs[0]; P[1].x = ax + Math.cos(ang) * L; P[1].y = ay + Math.sin(ang) * L; return; }
      // centre hold: tilt θ is a damped spring towards 0, kicked by sideways acceleration (heavy plate)
      const half = (xs[pl + 1] - xs[pl]) / 2, c = Math.cos(this.th), s = Math.sin(this.th);
      P[pl].x = ax - c * half; P[pl].y = ay - s * half; P[pl + 1].x = ax + c * half; P[pl + 1].y = ay + s * half; };
    if (mode !== 'end') { this.tv += (-38 * this.th - 5.5 * this.tv - Math.max(-60, Math.min(60, acc)) * 0.9) * h; this.th = Math.max(-0.5, Math.min(0.5, this.th + this.tv * h)); }
    // bend stiffness (once per step): away from the held part, each point is pulled a little towards the straight continuation of the
    // segment before it — strong at the plate hinge (side plates), weak out in the leather, so the strap sags and the ends dangle
    const bend = (i, dir) => { const a = P[i - dir], b = P[i], c = P[i + dir]; const L1 = Math.abs(xs[i] - xs[i - dir]) || 1e-6, L2 = Math.abs(xs[i + dir] - xs[i]);
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || L1; const tx = b.x + dx / d * L2, ty = b.y + dy / d * L2; c.x += (tx - c.x) * k[i]; c.y += (ty - c.y) * k[i]; };
    pin(); if (mode === 'end') for (let i = 1; i < n - 1; i++) bend(i, 1); else { for (let i = pl + 1; i < n - 1; i++) bend(i, 1); for (let i = pl; i > 0; i--) bend(i, -1); }
    const it = BeltPhys.lite ? 3 : 5;
    for (let r = 0; r < it; r++) { pin();
      for (let i = 0; i < n - 1; i++) { const a = P[i], b = P[i + 1], L = xs[i + 1] - xs[i]; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, e = (d - L) / d;
        const fa = mode === 'end' ? i <= 1 : i === pl || i === pl + 1, fb = mode === 'end' ? i + 1 <= 1 : i + 1 === pl || i + 1 === pl + 1;
        const wa = fa ? 0 : fb ? 1 : 0.5, wb = fb ? 0 : fa ? 1 : 0.5; a.x += dx * e * wa; a.y += dy * e * wa; b.x -= dx * e * wb; b.y -= dy * e * wb; }
      // leather only bends so far: each joint's turn is capped (a short leather gap between two plates less than a long strap end)
      const cap = (i, dir) => { const a = P[i - dir], b = P[i], c = P[i + dir]; const A1 = Math.atan2(b.y - a.y, b.x - a.x), A2 = Math.atan2(c.y - b.y, c.x - b.x); let d = A2 - A1; d = Math.atan2(Math.sin(d), Math.cos(d));
        const lim = this.lim[i]; if (Math.abs(d) <= lim) return; const An = A1 + Math.sign(d) * lim, L = Math.abs(xs[i + dir] - xs[i]); c.x = b.x + Math.cos(An) * L; c.y = b.y + Math.sin(An) * L; };
      if (mode === 'end') for (let i = 2; i < n - 1; i++) cap(i, 1); else { for (let i = pl + 1; i < n - 1; i++) cap(i, 1); for (let i = pl; i > 0; i--) cap(i, -1); } }
    pin(); }
  update(ax, ay, mode, ang, now) { if (!this.p || now - this.seen > 0.5) { this.init(ax, ay, mode, ang); this.last = now; }
    this.seen = now; const H = BeltPhys.lite ? 1 / 30 : 1 / 60; let t = Math.min(0.1, now - this.last); if (t < H) return; this.last = now; let s = 0; while (t >= H && s < 4) { this.step(H, ax, ay, mode, ang); t -= H; s++; } } }

function nowS() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }
/** drop rigs that were not drawn for a while (called once per frame by the renderer) */
export function beltRigsGC() { const t = nowS(); for (const [k, r] of rigs) if (t - r.seen > 3) rigs.delete(k); }
export function beltRig(key, belt, A) { let r = rigs.get(key); if (!r || r.lite !== BeltPhys.lite || r.belt !== belt || (A && !r.A)) { r = new Rig(belt, BeltPhys.lite, A || null); r.lite = BeltPhys.lite; r.belt = belt; rigs.set(key, r); } return r; }

/**
 * Draw a photo belt with physics. (ax, ay) = screen px of the hold point; width = belt width in px.
 * opts.mode 'centre' (held by the centre plate, raised / celebrating) | 'end' (slung: left strap end pinned, pointing along opts.ang);
 * opts.flip mirrors left/right (carry when facing the other way); opts.phase / shine / light = metal light like drawBeltLit.
 * Returns false when the belt has no photo (the caller keeps its old drawing).
 */
export function drawBeltPhys(g, belt, key, ax, ay, width, opts = {}) { if (!BeltPhys.on || !belt || belt.image) return false; const src = photoSrc(belt, width); const ph = src && cachedImg(src); if (!ph || !ph.width) return false;
  const W = width, mode = opts.mode || 'centre', ang = opts.ang || 0; const A = analysePhoto(ph); const r = beltRig(key, belt, A); const t = opts.now ?? nowS();
  r.update(ax / W, ay / W, mode, ang, t); const P = r.p, { xs, n, pl } = r; const iw = ph.width, ih = ph.height, h = W * ih / iw;
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.save(); if (opts.flip) { g.translate(ax, 0); g.scale(-1, 1); g.translate(-ax, 0); }
  // joint fillers in the strap colour under the slices, so a bent joint never opens a see-through gap on the outside of the bend
  g.fillStyle = typeof belt.strap === 'string' ? belt.strap : '#161412';
  for (let i = 1; i < n - 1; i++) { if (i === pl || i === pl + 1) continue; let cy = 0, rr = h * 0.2;
    if (r.A) { const bi = Math.min(r.A.B - 1, Math.floor(xs[i] * r.A.B)); const t0 = r.A.top[bi], b0 = r.A.bot[bi]; if (b0 <= t0) continue; cy = ((t0 + b0) / 2 - 0.5) * h; rr = Math.min(h * 0.2, (b0 - t0) / 2 * h * 0.8); }
    const a = P[i - 1], b = P[i + 1], A2 = Math.atan2(b.y - a.y, b.x - a.x); g.beginPath(); g.arc(P[i].x * W - Math.sin(A2) * cy, P[i].y * W + Math.cos(A2) * cy, rr, 0, 6.3); g.fill(); }
  const seg = (i) => { const a = P[i], b = P[i + 1]; const A = Math.atan2(b.y - a.y, b.x - a.x); const sx = xs[i] * iw, sw = (xs[i + 1] - xs[i]) * iw, len = (xs[i + 1] - xs[i]) * W, ov = Math.min(2.5, len * 0.08);
    g.save(); g.translate(a.x * W, a.y * W); g.rotate(A); g.drawImage(ph, Math.max(0, sx - ov * iw / W), 0, Math.min(iw - Math.max(0, sx - ov * iw / W), sw + 2 * ov * iw / W), ih, -ov, -h / 2, len + 2 * ov, h);
    const gl = opts.phase !== undefined && (i === pl || (!BeltPhys.lite && r.rigid[i] && xs[i + 1] - xs[i] > 0.05));
    if (gl) { // metal light on the rigid plates; the shine band slides with the plate's turn (metallic glint as it tilts)
      g.beginPath(); g.rect(0, -h / 2, len, h); g.clip(); glossBelt(g, belt, -xs[i] * W, -h / 2, W, h, { phase: opts.phase == null ? null : opts.phase + A * 1.6, shine: opts.shine ?? 0.9, light: opts.light ?? 0.12 }); }
    g.restore(); };
  // paint order: outer strap first, centre plate last (it sits on top of the strap it is fixed to)
  for (let i = 0; i < pl; i++) seg(i); for (let i = n - 2; i > pl; i--) seg(i); seg(pl);
  g.restore(); g.imageSmoothingEnabled = sm; return true; }

/** where the belt currently hangs (for tests / screenshots): the chain in screen px */
export function rigPoints(key, W) { const r = rigs.get(key); return r && r.p ? r.p.map(q => ({ x: q.x * W, y: q.y * W })) : null; }
