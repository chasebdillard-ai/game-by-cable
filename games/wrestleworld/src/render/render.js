// Arena + match renderer: fixed isometric 3/4 camera, crisp pixel canvas, depth-sorted sprites.
//
// Resolution model (Phase 2): the game canvas is sized by main.js to an INTEGER fraction of the device pixels
// (see `fitCanvas`), so the browser scales it by a whole number with image-rendering: pixelated — no blur on
// desktop or iPhone retina. Everything is authored in "design units" (the old 416×234 viewport); `this.ZM`
// converts design units to canvas pixels. Sprites go through render/crisp.js (palette-snapped, hard alpha,
// 1-px outline), ropes/posts/turnbuckles/crowd are drawn as pixel spans, and the big static layers (floor,
// crowd, ring platform) are pre-rendered once per match/arena with the textures in render/arena-tex.js.
import { KX, KY, RING_Z, ROPE_Z, POST_Z, RingGeo } from '../engine/ring.js';
import { getPose, normLook } from './sprite.js';
import { drawCrisp } from './crisp.js';
import { shade, cachedImg, seeded, clamp, lerp } from '../engine/util.js';
import { ropeStyle, normArena } from '../data/data.js';
import * as T from './arena-tex.js';
import { beltThumb } from './belt.js';
export const DW = 416, DH = 234; // design viewport (world drawing is authored at this size)
export const W = DW, H = DH;     // kept for older imports
const LW = 960, LH = 620, OX = 480, OY = 300; // static layer size / origin of iso(0,0), design units
export const SPRITE_SCALE = 1.22;
const REF_LOOK = normLook({ build: 'slim', skin: '#d8a27a', hair: { style: 'short', c1: '#333' }, top: { style: 'tee', c1: '#f4f4f4', c2: '#111' }, bottom: { style: 'pants', c1: '#18181c', pattern: 'solid' }, boots: { style: 'shoes', c1: '#111', c2: '' }, knees: { style: 'none' }, arms: { style: 'bare' } });
const CAGE_H = 74;
export const TEAM_COLORS = ['#ff4b4b', '#3d9bff', '#3fd06a', '#ffcc33'];
/** Choose the canvas size for a CSS box: an integer number of device pixels per canvas pixel, ~640 canvas px wide. */
export function fitCanvas(cssW, cssH, dpr) {
  const devW = Math.max(1, Math.round(cssW * dpr)), devH = Math.max(1, Math.round(cssH * dpr));
  const n = Math.max(1, Math.round(devW / 640)); const pw = Math.floor(devW / n), ph = Math.floor(devH / n);
  return { n, pw, ph, cssW: pw * n / dpr, cssH: ph * n / dpr };
}
export class Renderer {
  constructor(canvas, hud) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.hud = hud; this.h = hud ? hud.getContext('2d') : null;
    this.cam = { x: 0, y: 0, shake: 0 }; this.banners = []; this.sparks = []; this.ropeFx = {}; this.opts = { bars: false, names: true, tags: 'name' };
    this.tint = null; this.camLock = null; this.spot = null; this.resize(DW, DH);
  }
  resize(pw, ph) {
    pw = Math.max(64, pw | 0); ph = Math.max(36, ph | 0); if (this.c.width === pw && this.c.height === ph && this.ZM) return;
    this.c.width = pw; this.c.height = ph; this.ZM = pw / DW; this.DHv = ph / this.ZM; this.g = this.c.getContext('2d'); this.g.imageSmoothingEnabled = false;
    if (this.m) this.buildLayers();
  }
  setMatch(m) { this.m = m; this.arena = normArena(m.arena); this.buildLayers(); this.decalCount = 0; this.cam.x = 0; this.cam.y = -10; this.sparks = []; this.banners = []; this.ropeFx = {}; this.tint = null; this.spot = null; }
  P(x, y, z = 0) { return { x: (x - y) * KX + OX, y: (x + y) * KY + OY - z }; }
  /** canvas-pixel position of a world point for the current frame */
  PX(x, y, z = 0) { const p = this.P(x, y, z); return { x: p.x * this.ZM + this.ox, y: p.y * this.ZM + this.oy }; }
  mk() { const Z = this.ZM; const c = document.createElement('canvas'); c.width = Math.ceil(LW * Z); c.height = Math.ceil(LH * Z); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(Z, 0, 0, Z, 0, 0); return [c, g]; }
  ST(g, a, b, c, d, e, f) { const Z = this.ZM; g.setTransform(a * Z, b * Z, c * Z, d * Z, e * Z, f * Z); }
  poly(g, pts, z, P = this.P.bind(this)) { g.beginPath(); pts.forEach((v, i) => { const p = P(v.x, v.y, z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.fill(); }
  buildLayers() {
    const A = this.arena, R = this.m.ring, Z = this.ZM, P = this.P.bind(this);
    this.postSprite = T.postSprite(this, A); this.padCache = new Map();
    // ---- background: floor, stage, padded mats (+ optional second ring)
    const [bg, b] = this.mk(); this.bg = bg; this.bgG = b;
    b.fillStyle = '#07070c'; b.fillRect(0, 0, LW, LH);
    const floorP = R.offset(R.apronW + R.floorW), outer = R.offset(R.apronW + R.floorW + 8);
    b.fillStyle = shade(A.floor || '#2a2630', -0.5); this.poly(b, outer, 0);
    this.stageGeo = { x: -13.5, y: -13.5 };
    this.ring2 = A.double ? { R: new RingGeo(R.sides), dx: 14.5, dy: -14.5 } : null;
    if (A.ramp !== false) T.stage(this, b, A, R);
    b.fillStyle = A.floor || '#2a2630'; this.poly(b, floorP, 0);
    if (this.ring2) { const r2 = this.ring2; const P2 = (x, y, z) => P(x + r2.dx, y + r2.dy, z); b.fillStyle = A.floor || '#2a2630'; this.poly(b, r2.R.offset(r2.R.apronW + r2.R.floorW), 0, P2); T.floorMats(this, b, A, r2.R, P2); }
    T.floorMats(this, b, A, R, P);
    // ---- crowd: three frames (idle, bob, cheer) of readable pixel fans
    const seats = T.seats(this, A, R); this.seats = seats;
    this.crowd = [0, 1, 2].map(fr => { const [cc, cg] = this.mk(); cg.setTransform(1, 0, 0, 1, 0, 0); for (const s of seats) if (!s.front) T.fan(cg, s, fr, Z, P(s.x, s.y, s.z), false); return [cc, cg]; });
    // ---- ring platform layer (apron skirts, canvas, logos)
    const [rc, r] = this.mk(); this.ringL = rc; this.ringG = r;
    T.platform(this, r, A, R, P);
    if (this.ring2) { const r2 = this.ring2; const P2 = (x, y, z) => P(x + r2.dx, y + r2.dy, z); T.platform(this, b, A, r2.R, P2); T.staticRopes(this, b, A, r2.R, P2); }
    // ---- foreground: front barricade + front-row fans
    const [fc, fgc] = this.mk(); this.fg = [fc, fgc];
    T.barricades(this, b, fgc, A, R, floorP);
    fgc.setTransform(1, 0, 0, 1, 0, 0); for (const s of seats) if (s.front) T.fan(fgc, s, 0, Z, P(s.x, s.y, 0), true);
    fgc.setTransform(Z, 0, 0, Z, 0, 0);
    // lighting vignette (drawn per frame in world space; no extra full-size layer)
    const cp = P(0, 0, RING_Z); const grd = this.g.createRadialGradient(cp.x, cp.y, 40, cp.x, cp.y, 330);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.06)'); grd.addColorStop(1, `rgba(0,0,0,${0.55 * (A.light ?? 0.85)})`); this.vignette = grd;
  }
  nearStage(x, y) { const s = this.stageGeo; if (this.arena.ramp === false) return false; if (Math.abs(x - s.x) < 4 && Math.abs(y - s.y) < 4) return true; const v = this.m.ring.verts[0]; const t = ((x - s.x) * (v.x - s.x) + (y - s.y) * (v.y - s.y)) / ((v.x - s.x) ** 2 + (v.y - s.y) ** 2); if (t > 0 && t < 1) { const px = s.x + (v.x - s.x) * t, py = s.y + (v.y - s.y) * t; if (Math.hypot(x - px, y - py) < 1.4) return true; } return false; }
  // persistent decals painted straight into the floor / ring layers
  paintDecals() { const m = this.m; while (this.decalCount < m.decals.length) { const d = m.decals[this.decalCount++]; const onMat = d.z > 0; const g = onMat ? this.ringG : this.bgG; const p = this.P(d.x, d.y, d.z);
      if (d.kind === 'blood') { g.fillStyle = `rgba(${140 + Math.floor(d.seed * 40)},0,${10 + Math.floor(d.seed * 10)},0.85)`; const r = 1.2 + d.s * 1.6; g.beginPath(); g.ellipse(p.x, p.y, r * 1.6, r * 0.8, 0, 0, 7); g.fill(); if (d.seed > 0.5) g.fillRect(p.x + r, p.y, 2, 1); }
      else if (d.kind === 'glass') { g.fillStyle = 'rgba(220,245,255,0.9)'; for (let i = 0; i < 4; i++) g.fillRect(Math.round(p.x + (d.seed * 13 * (i + 1)) % 6 - 3), Math.round(p.y + (d.seed * 7 * (i + 2)) % 3 - 1), 1, 1); } } }
  world() { this.g.setTransform(this.ZM, 0, 0, this.ZM, this.ox, this.oy); }
  // ---------------- frame ----------------
  draw(dt) {
    const m = this.m, g = this.g, R = m && m.ring, Z = this.ZM; if (!m) return;
    this.handleEvents(dt); this.paintDecals();
    const act = m.all.filter(w => (w.legal || m.tornado) && !w.out && !w.hidden); let cx = 0, cy = 0; act.forEach(w => { const p = this.P(w.x, w.y, w.z); cx += p.x; cy += p.y; }); cx /= act.length || 1; cy /= act.length || 1;
    let tx = clamp(cx - OX, -230, 230), ty = clamp(cy - 22 - OY, -150, 140); if (this.camLock) { tx = this.camLock.x; ty = this.camLock.y; }
    const k = this.camLock && this.camLock.snap ? 1 : 0.06; this.cam.x = lerp(this.cam.x, tx, k); this.cam.y = lerp(this.cam.y, ty, k);
    let sx = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake * 2 : 0, sy = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake : 0; this.cam.shake = Math.max(0, this.cam.shake - dt * 12);
    this.ox = Math.round((DW / 2 - OX - this.cam.x + sx) * Z); this.oy = Math.round((this.DHv / 2 - OY - this.cam.y + sy) * Z);
    const ox = this.ox, oy = this.oy;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = '#07070c'; g.fillRect(0, 0, this.c.width, this.c.height);
    g.drawImage(this.bg, ox, oy);
    const heat = m.heat || 0, cheer = (this.cheerT || 0) > 0; this.cheerT = Math.max(0, (this.cheerT || 0) - dt);
    const fr = cheer ? (Math.floor(m.time * 8) % 2 ? 2 : 1) : heat > 0.6 ? (Math.floor(m.time * 5) % 2 ? 2 : 0) : (Math.floor(m.time * (2 + heat * 6)) % 2);
    g.drawImage(this.crowd[fr][0], ox, oy);
    if (this.spot) { this.world(); const p = this.P(this.spot.x, this.spot.y, this.spot.z || 0); const gr = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, 22); gr.addColorStop(0, this.spot.c + '88'); gr.addColorStop(1, this.spot.c + '00'); g.fillStyle = gr; g.beginPath(); g.ellipse(p.x, p.y, 24, 10, 0, 0, 7); g.fill();
      const bm = g.createLinearGradient(p.x, p.y - 120, p.x, p.y); bm.addColorStop(0, this.spot.c + '00'); bm.addColorStop(1, this.spot.c + '30'); g.fillStyle = bm; g.beginPath(); g.moveTo(p.x - 6, p.y - 120); g.lineTo(p.x + 6, p.y - 120); g.lineTo(p.x + 20, p.y); g.lineTo(p.x - 20, p.y); g.closePath(); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); }
    const ents = [];
    for (const w of m.all) if (!w.hidden) ents.push({ k: 'w', w, x: w.x, y: w.y });
    if (!m.ref.hidden) ents.push({ k: 'ref', x: m.ref.x, y: m.ref.y });
    for (const o of m.objects) if (o.state !== 'held') ents.push({ k: 'o', o, x: o.x, y: o.y });
    const reg = e => { const sd = R.sd(e.x, e.y); if (sd <= 0.05) return 2; const ed = R.nearestEdge(e.x, e.y); const ap = sd <= R.apronW + 0.05; return ed.front ? (ap ? 3 : 4) : (ap ? 1 : 0); };
    const buckets = [[], [], [], [], []]; for (const e of ents) buckets[reg(e)].push(e); for (const bk of buckets) bk.sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.y - b.y);
    this.world(); for (const e of buckets[0]) this.drawEnt(e);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.ringL, ox, oy); this.world();
    this.drawTacks();
    for (const e of buckets[1]) this.drawEnt(e);
    if (m.cage) this.drawCage(false);
    this.drawPostsRopes('back');
    this.world(); for (const e of buckets[2]) this.drawEnt(e);
    this.drawPostsRopes('front');
    this.world(); for (const e of buckets[3]) this.drawEnt(e);
    if (m.cage) this.drawCage(true);
    if (m.item && !m.item.taken) this.drawItem();
    for (const e of buckets[4]) this.drawEnt(e);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fg[0], ox, oy);
    this.world(); g.fillStyle = this.vignette; g.fillRect(-ox / Z, -oy / Z, this.c.width / Z, this.c.height / Z);
    if (this.tint) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = this.tint.a; g.fillStyle = this.tint.c; g.fillRect(0, 0, this.c.width, this.c.height); g.globalAlpha = 1; }
    this.drawSparks(dt);
    if (this.h) { if (this.hideHud) this.h.clearRect(0, 0, this.hud.width, this.hud.height); else this.drawHud(dt); }
  }
  handleEvents(dt) { const m = this.m; for (const e of m.events) { if (e.type === 'shake') this.cam.shake = Math.max(this.cam.shake, e.amt); else if (e.type === 'banner') this.banners.push({ text: e.text, c: e.color || '#fff', t: 0 }); else if (e.type === 'spark') this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'spark' }); else if (e.type === 'dust') for (let i = 0; i < 8; i++) this.sparks.push({ x: e.x + (Math.random() - 0.5), y: e.y + (Math.random() - 0.5), z: e.z + 2, t: 0, kind: 'dust', vz: 10 + Math.random() * 14 }); else if (e.type === 'glass') for (let i = 0; i < 18; i++) this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'glass', vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, vz: 20 + Math.random() * 30 }); else if (e.type === 'debris') for (let i = 0; i < 16; i++) this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'wood', vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, vz: 20 + Math.random() * 40 }); else if (e.type === 'rope') this.ropeFx[e.edge] = { t: 0 }; else if (e.type === 'crowd' && (e.kind === 'pop' || e.kind === 'cheer')) this.cheerT = 1.6; else if (e.type === 'pyro') this.pyro(e.x, e.y, e.z || 0, e.color, e.kind); } }
  pyro(x, y, z, c, kind) { const n = kind === 'smoke' ? 26 : 34; for (let i = 0; i < n; i++) this.sparks.push(kind === 'smoke' ? { x: x + (Math.random() - 0.5) * 3, y: y + (Math.random() - 0.5) * 3, z, t: 0, kind: 'smoke', vz: 8 + Math.random() * 12, c: c || '#cfd4dc' } : { x, y, z: z + 10, t: 0, kind: 'pyro', vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, vz: 60 + Math.random() * 70, c: c || '#ffcc33' }); }
  drawEnt(e) {
    const g = this.g, m = this.m, Z = this.ZM;
    if (e.k === 'w') { const w = e.w; const p = this.P(w.x, w.y, w.z); const gp = this.P(w.x, w.y, w.surf);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(gp.x, gp.y, 9, 3.4, 0, 0, 7); g.fill();
      if (w.special > 0 && Math.floor(m.time * 8) % 2) { g.fillStyle = 'rgba(255,210,60,0.35)'; g.beginPath(); g.ellipse(gp.x, gp.y, 12, 4.6, 0, 0, 7); g.fill(); }
      drawCrisp(g, w.look, w.pose, p.x * Z + this.ox, p.y * Z + this.oy, w.face, SPRITE_SCALE * Z, { blood: m.rules.blood ? w.blood : 0, tacks: w.tacks, flash: w.flashT > 0, belt: w.beltShow || null });
      this.world(); if (w.held) this.drawObj(w.held, p.x + w.face * 6, p.y - 26, true, w.face);
      return; }
    if (e.k === 'ref') { const r = m.ref; const p = this.P(r.x, r.y, r.z); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(p.x, p.y, 8, 3, 0, 0, 7); g.fill(); drawCrisp(g, REF_LOOK, r.pose, p.x * Z + this.ox, p.y * Z + this.oy, r.face, 1.0 * Z, {}); this.world(); return; }
    if (e.k === 'o') { const o = e.o; const p = this.P(o.x, o.y, o.z); this.drawObj(o, p.x, p.y, false, 1); }
  }
  drawPostsRopes(which) { const g = this.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); T.ringRopes(this, g, this.arena, this.m.ring, (x, y, z) => this.PX(x, y, z), which, this.ropeFx); g.restore(); }
  drawObj(o, x, y, held, face) {
    const g = this.g; x = Math.round(x); y = Math.round(y);
    if (o.type === 'chair') { g.fillStyle = '#6a7078'; if (held) { g.fillRect(x - 5, y - 6, 10, 8); g.fillStyle = '#9aa2ac'; g.fillRect(x - 4, y - 5, 8, 2); return; } g.fillRect(x - 4, y - 12, 8, 7); g.fillStyle = '#8b939c'; g.fillRect(x - 5, y - 6, 10, 2); g.fillStyle = '#50565e'; g.fillRect(x - 4, y - 4, 1, 4); g.fillRect(x + 3, y - 4, 1, 4); return; }
    if (o.type === 'tube') { g.fillStyle = 'rgba(200,240,255,0.35)'; g.fillRect(x - 9, y - 3, 18, 4); g.fillStyle = '#eaffff'; g.fillRect(x - 8, y - 2, 16, 2); return; }
    if (o.type === 'tacks') { g.fillStyle = '#d8c070'; g.fillRect(x - 3, y - 5, 6, 6); g.fillStyle = '#fff'; g.fillRect(x - 2, y - 4, 2, 1); return; }
    if (o.type === 'table') { if (o.state === 'broken') { g.fillStyle = '#6a4a2a'; g.fillRect(x - 8, y - 2, 6, 2); g.fillRect(x + 1, y - 1, 7, 2); g.fillRect(x - 3, y + 1, 5, 2); return; }
      if (o.state === 'setup') { const a = this.P(o.x - 0.9, o.y - 0.45, o.z + 11), b2 = this.P(o.x + 0.9, o.y - 0.45, o.z + 11), c = this.P(o.x + 0.9, o.y + 0.45, o.z + 11), d = this.P(o.x - 0.9, o.y + 0.45, o.z + 11);
        g.fillStyle = '#4b3420'; for (const q of [a, b2, c, d]) g.fillRect(Math.round(q.x), Math.round(q.y), 1, 11); g.fillStyle = '#8a6438'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b2.x, b2.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill(); g.fillStyle = '#6a4a2a'; g.fillRect(Math.min(c.x, d.x), Math.max(c.y, d.y), Math.abs(c.x - d.x) || 2, 2); return; }
      g.fillStyle = '#8a6438'; g.fillRect(x - 10, y - (held ? 4 : 3), 20, 4); g.fillStyle = '#5a3e22'; g.fillRect(x - 10, y + (held ? 0 : 1), 20, 1); return; }
    if (o.type === 'ladder') { g.fillStyle = '#c8b020'; const fx = face || 1;
      if (o.state === 'setup') { const h = 44; g.fillRect(x - 6, y - h, 2, h); g.fillRect(x + 4, y - h, 2, h); g.fillStyle = '#a08a10'; g.fillRect(x - 3, y - h + 2, 2, h - 2); for (let i = 4; i < h; i += 6) { g.fillStyle = '#e0c840'; g.fillRect(x - 5, y - i, 10, 1); } return; }
      g.fillRect(x - 14, y - 3, 28, 2); g.fillRect(x - 14, y + 1, 28, 2); for (let i = -12; i < 14; i += 5) g.fillRect(x + i, y - 2, 1, 4); return; }
  }
  drawTacks() { const g = this.g; for (const t of this.m.tackAreas) { const rng = seeded(Math.floor(t.seed)); const n = Math.min(60, t.n); for (let i = 0; i < n; i++) { const a = rng() * 6.28, r = Math.sqrt(rng()) * t.r; const p = this.P(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, t.z); g.fillStyle = rng() > 0.5 ? '#f2f6fa' : '#b8c0c8'; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); } } }
  drawCage(front) { const g = this.g, R = this.m.ring; const ap = R.offset(R.apronW - 0.05);
    R.edges.forEach((e, i) => { if (e.front !== front) return; const a = ap[i], b = ap[(i + 1) % ap.length]; const pa = this.P(a.x, a.y, RING_Z), pb = this.P(b.x, b.y, RING_Z);
      g.save(); g.globalAlpha = front ? 0.45 : 0.75; g.strokeStyle = '#7d848c'; g.lineWidth = 1; const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.round(L * 2.4);
      for (let s = 0; s <= n; s++) { const k = s / n; const x = pa.x + (pb.x - pa.x) * k, y = pa.y + (pb.y - pa.y) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - CAGE_H); g.stroke(); }
      for (let h = 0; h <= CAGE_H; h += 6) { g.beginPath(); g.moveTo(pa.x, pa.y - h); g.lineTo(pb.x, pb.y - h); g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = '#b9c0c8'; g.lineWidth = 2; g.beginPath(); g.moveTo(pa.x, pa.y - CAGE_H); g.lineTo(pb.x, pb.y - CAGE_H); g.stroke(); g.fillStyle = '#5a6068'; g.fillRect(Math.round(pa.x) - 1, Math.round(pa.y - CAGE_H), 2, CAGE_H); g.restore(); }); }
  drawItem() { const g = this.g, it = this.m.item; const p = this.P(it.x, it.y, RING_Z + it.z - 30); g.strokeStyle = '#999'; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y - 80); g.lineTo(p.x, p.y - 4); g.stroke();
    if (it.kind === 'belt') { g.fillStyle = '#1a1410'; g.fillRect(p.x - 10, p.y - 4, 20, 4); g.fillStyle = '#e2b84a'; g.beginPath(); g.ellipse(p.x, p.y - 2, 5, 4, 0, 0, 7); g.fill(); g.fillStyle = '#d01020'; g.fillRect(p.x - 1, p.y - 3, 2, 2); }
    else { g.fillStyle = '#3a2a18'; g.fillRect(p.x - 6, p.y - 4, 12, 9); g.fillStyle = '#c9a64a'; g.fillRect(p.x - 2, p.y - 6, 4, 2); g.fillRect(p.x - 6, p.y, 12, 1); } }
  drawSparks(dt) { const g = this.g; this.world();
    for (const s of this.sparks) { s.t += dt; if (s.vx !== undefined) { s.x += s.vx * dt; s.y += s.vy * dt; } if (s.vz !== undefined) { s.z += s.vz * dt; s.vz -= 120 * dt; if (s.z < 0) s.z = 0; } const p = this.P(s.x, s.y, s.z);
      if (s.kind === 'spark') { const r = 2 + s.t * 30; g.strokeStyle = `rgba(255,240,180,${Math.max(0, 1 - s.t * 5)})`; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = i * 1.047; g.beginPath(); g.moveTo(p.x + Math.cos(a) * r * 0.4, p.y + Math.sin(a) * r * 0.4); g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); g.stroke(); } }
      else if (s.kind === 'dust') { g.fillStyle = `rgba(230,225,210,${Math.max(0, 0.6 - s.t)})`; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
      else if (s.kind === 'glass') { g.fillStyle = `rgba(220,250,255,${Math.max(0, 1 - s.t)})`; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
      else if (s.kind === 'pyro') { g.fillStyle = s.t < 0.5 ? '#fff6c0' : s.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1.5, 1.5); }
      else if (s.kind === 'smoke') { g.fillStyle = `rgba(210,214,222,${Math.max(0, 0.45 - s.t * 0.3)})`; g.beginPath(); g.arc(p.x, p.y, 2 + s.t * 7, 0, 7); g.fill(); }
      else if (s.kind === 'wood') { g.fillStyle = '#7a5530'; g.fillRect(Math.round(p.x), Math.round(p.y), 3, 1); } }
    this.sparks = this.sparks.filter(s => s.t < (s.kind === 'smoke' ? 1.6 : 1.2)); g.setTransform(1, 0, 0, 1, 0, 0); }
  // name tag / colour indicator above each wrestler (Options → Name tags: name | colour | off)
  drawTags(h, toS, fs) { const m = this.m, mode = this.opts.tags || 'off'; if (mode === 'off' || this.hideTags) return;
    const placed = [];
    for (const w of m.all) { if (w.hidden || w.out) continue; if (m.tagMode && !w.legal && mode === 'color') continue;
      const hs = (w.look.height || 185) / 185; const top = ['down', 'pinned', 'subD'].includes(w.state) ? 26 : 64 * hs; const p = toS(w.x, w.y, (w.z || 0) + top); const col = TEAM_COLORS[w.team] || '#fff';
      for (let it = 0; it < 4; it++) { const hit = placed.find(q => Math.abs(q.x - p.x) < fs * 4.5 && Math.abs(q.y - p.y) < fs * 1.25); if (!hit) break; p.y = hit.y - fs * 1.3; } placed.push({ x: p.x, y: p.y });
      const who = w.ctrl === 0 ? 'P1' : w.ctrl === 1 ? 'P2' : ''; const s = Math.max(6, fs * 0.38);
      h.globalAlpha = (!w.legal && m.tagMode) ? 0.55 : 0.95;
      h.fillStyle = '#000'; h.beginPath(); h.moveTo(p.x - s - 2, p.y - s * 1.1 - 2); h.lineTo(p.x + s + 2, p.y - s * 1.1 - 2); h.lineTo(p.x, p.y + 2); h.closePath(); h.fill();
      h.fillStyle = col; h.beginPath(); h.moveTo(p.x - s, p.y - s * 1.1); h.lineTo(p.x + s, p.y - s * 1.1); h.lineTo(p.x, p.y); h.closePath(); h.fill();
      if (mode === 'name' || who) { const label = (who ? who + ' ' : '') + (mode === 'name' ? w.name.toUpperCase() : ''); h.font = `900 ${Math.round(fs * 0.62)}px "Arial Black", Impact, sans-serif`; h.textAlign = 'center'; h.textBaseline = 'bottom';
        const tw = h.measureText(label.trim()).width + fs * 0.5, y = p.y - s * 1.1 - 3; h.fillStyle = 'rgba(0,0,0,0.72)'; h.fillRect(p.x - tw / 2, y - fs * 0.72, tw, fs * 0.72); h.fillStyle = col; h.fillRect(p.x - tw / 2, y - 2, tw, 2); h.fillStyle = '#fff'; h.fillText(label.trim(), p.x, y - 2); }
      h.globalAlpha = 1; } h.textBaseline = 'middle'; }
  // entrance name plate (lower third) + skip hint
  drawPlate(h, Wd, Hd, fs) { const pl = this.plate; const a = Math.min(1, pl.t * 4); const x0 = -Wd * 0.5 * (1 - a), y = Hd * 0.72, hgt = fs * (pl.nick ? 3.3 : 2.5);
    h.save(); h.globalAlpha = 0.92; h.fillStyle = 'rgba(5,8,18,0.85)'; h.beginPath(); h.moveTo(x0, y); h.lineTo(x0 + Wd * 0.56, y); h.lineTo(x0 + Wd * 0.52, y + hgt); h.lineTo(x0, y + hgt); h.closePath(); h.fill();
    h.fillStyle = pl.color; h.fillRect(x0, y, Wd * 0.56, Math.max(3, fs * 0.18)); h.globalAlpha = 1; h.textAlign = 'left'; h.textBaseline = 'top';
    let tx = x0 + fs * 1.0; if (pl.belt) { const bt = beltThumb(pl.belt, 128); const bw = fs * 5.5, bh = bw * bt.height / bt.width; h.drawImage(bt, tx, y + (hgt - bh) / 2, bw, bh); tx += bw + fs * 0.6; }
    h.font = `900 italic ${Math.round(fs * 1.25)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#fff'; h.strokeStyle = '#000'; h.lineWidth = 4; const nm = pl.names.join(' & ').toUpperCase(); h.strokeText(nm, tx, y + fs * 0.45, Wd * 0.5 - (tx - x0)); h.fillText(nm, tx, y + fs * 0.45, Wd * 0.5 - (tx - x0));
    h.font = `800 ${Math.round(fs * 0.72)}px system-ui, sans-serif`; h.fillStyle = '#ffd23c'; const sub = [pl.nick && '“' + pl.nick + '”', pl.promo, pl.belt && pl.belt.name].filter(Boolean).join(' · '); h.fillText(sub, tx, y + fs * 1.85, Wd * 0.5 - (tx - x0));
    h.textAlign = 'right'; h.font = `800 ${Math.round(fs * 0.7)}px system-ui, sans-serif`; h.fillStyle = 'rgba(255,255,255,0.75)'; h.fillText('ANY BUTTON / TAP — SKIP ENTRANCE', Wd - fs, Hd - fs * 1.6); h.restore(); }
  // crisp HUD on the high-res overlay canvas
  drawHud(dt) {
    const h = this.h, m = this.m, cv = this.hud; const Wd = cv.width, Hd = cv.height; h.clearRect(0, 0, Wd, Hd); const k = Wd / this.c.width, Z = this.ZM; const fs = Math.max(11, Math.round(Hd / 26));
    const toS = (x, y, z) => { const p = this.P(x, y, z); return { x: (p.x * Z + this.ox) * k, y: (p.y * Z + this.oy) * k }; };
    this.drawTags(h, toS, fs);
    for (const w of m.all) if (w.beltRaise && this.plate && this.plate.belt && !w.hidden) { const bt = beltThumb(this.plate.belt, 96); const p = toS(w.x, w.y, (w.z || 0) + 78); const bw = fs * 5.2, bh = bw * bt.height / bt.width; h.imageSmoothingEnabled = true; h.drawImage(bt, p.x - bw / 2, p.y - bh / 2, bw, bh); }
    if (this.plate) this.drawPlate(h, Wd, Hd, fs);
    // popups
    h.textAlign = 'center'; h.textBaseline = 'middle';
    for (const t of m.texts) { const p = toS(t.x, t.y, t.z); h.globalAlpha = Math.min(1, t.life * 2); h.font = `900 italic ${Math.round(fs * 0.95)}px "Arial Black", Impact, system-ui, sans-serif`; h.lineWidth = Math.max(3, fs / 4); h.strokeStyle = '#000'; h.strokeText(t.text, p.x, p.y); h.fillStyle = t.c; h.fillText(t.text, p.x, p.y); }
    h.globalAlpha = 1;
    // ref count bubble
    const r = m.ref; if (r.sayT > 0 && r.say) { const p = toS(r.x, r.y, r.z + 58); h.font = `900 ${Math.round(fs * 1.6)}px "Arial Black", Impact, sans-serif`; h.lineWidth = 5; h.strokeStyle = '#000'; h.strokeText(r.say, p.x, p.y); h.fillStyle = '#fff'; h.fillText(r.say, p.x, p.y); }
    if (m.countout > 0.5 && m.rules.countout) { h.font = `900 ${Math.round(fs * 1.1)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#ffd23c'; h.strokeStyle = '#000'; h.lineWidth = 4; const s = 'COUNT ' + Math.floor(m.countout); h.strokeText(s, Wd / 2, Hd * 0.14); h.fillText(s, Wd / 2, Hd * 0.14); }
    // banners (critical / finisher flashes)
    for (const b of this.banners) { b.t += dt; const a = b.t < 0.15 ? b.t / 0.15 : b.t > 1.6 ? Math.max(0, 1 - (b.t - 1.6) / 0.4) : 1; h.globalAlpha = a; h.fillStyle = 'rgba(0,0,0,0.55)'; const y = Hd * 0.32; h.fillRect(0, y - fs * 1.4, Wd, fs * 2.8);
      h.fillStyle = b.c; h.font = `900 italic ${Math.round(fs * 2.1)}px "Arial Black", Impact, sans-serif`; const sx = (1 - Math.min(1, b.t * 5)) * Wd * 0.3; h.fillText(b.text, Wd / 2 + sx, y); }
    h.globalAlpha = 1; this.banners = this.banners.filter(b => b.t < 2.1);
    // names (FPWW-style minimal HUD) + optional bars
    const teams = this.plate ? [] : m.teams; const pad = fs * 0.8;
    teams.forEach((tm, ti) => { const ws = tm.filter(w => w.legal || m.tornado); ws.slice(0, 3).forEach((w, j) => { const left = ti === 0; const x = left ? pad : Wd - pad; const y = Hd - pad - j * fs * (this.opts.bars ? 2.6 : 1.6);
      h.textAlign = left ? 'left' : 'right'; h.font = `900 italic ${fs}px "Arial Black", Impact, sans-serif`; h.lineWidth = 4; h.strokeStyle = '#000'; const nm = w.name.toUpperCase(); h.strokeText(nm, x, y); h.fillStyle = w.special > 0 && Math.floor(m.time * 6) % 2 ? '#ffd23c' : ti === 0 ? '#ff6b6b' : '#6bb5ff'; h.fillText(nm, x, y);
      if (w.special > 0) { h.font = `900 ${Math.round(fs * 0.7)}px "Arial Black", sans-serif`; h.fillStyle = '#ffd23c'; const tw = h.measureText(nm).width; h.textAlign = left ? 'left' : 'right'; h.strokeText('SPECIAL', left ? x : x, y - fs * 0.95); h.fillText('SPECIAL', x, y - fs * 0.95); }
      if (this.opts.bars) { const bw = Wd * 0.22, bx = left ? x : x - bw, by = y + fs * 0.55; const bar = (v, c, o) => { h.fillStyle = 'rgba(0,0,0,0.6)'; h.fillRect(bx, by + o, bw, fs * 0.28); h.fillStyle = c; h.fillRect(left ? bx : bx + bw * (1 - v), by + o, bw * v, fs * 0.28); };
        bar(1 - w.dmgRatio(), '#e04848', 0); bar(w.stam / 100, '#48a0e0', fs * 0.34); bar(Math.min(1, w.spirit / 100), '#ffd23c', fs * 0.68); } }); });
    h.textAlign = 'center';
    // clock
    if (m.cfg.rules.timeLimit || true) { const c = Math.floor(m.clock); const s = `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; h.font = `900 ${Math.round(fs * 0.9)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#fff'; h.strokeStyle = '#000'; h.lineWidth = 3; h.strokeText(s, Wd / 2, pad * 1.1); h.fillText(s, Wd / 2, pad * 1.1); }
    // pin / submission meters
    if (m.pins) { const P = m.pins; const v = clamp(P.meter / P.need, 0, 1); const bw = Wd * 0.3; h.fillStyle = 'rgba(0,0,0,0.6)'; h.fillRect(Wd / 2 - bw / 2, Hd * 0.82, bw, fs * 0.5); h.fillStyle = '#fff'; h.fillRect(Wd / 2 - bw / 2, Hd * 0.82, bw * v, fs * 0.5); if (P.def.ctrl !== 'cpu') { h.font = `900 ${Math.round(fs * 0.8)}px "Arial Black", sans-serif`; h.fillStyle = '#ffd23c'; h.fillText('MASH TO KICK OUT!', Wd / 2, Hd * 0.78); } }
    if (m.subs) { const S = m.subs; const v = clamp(S.meter / 100, 0, 1); const bw = Wd * 0.3; h.fillStyle = 'rgba(0,0,0,0.6)'; h.fillRect(Wd / 2 - bw / 2, Hd * 0.82, bw, fs * 0.5); h.fillStyle = '#ffd23c'; h.fillRect(Wd / 2 - bw / 2, Hd * 0.82, bw * v, fs * 0.5); h.font = `900 ${Math.round(fs * 0.8)}px "Arial Black", sans-serif`; h.fillStyle = '#fff'; h.fillText(S.def.ctrl !== 'cpu' ? 'MASH TO ESCAPE · HOLD TOWARD THE ROPES' : S.att.ctrl !== 'cpu' ? 'MASH TO CRANK IT!' : '', Wd / 2, Hd * 0.78); }
  }
}
