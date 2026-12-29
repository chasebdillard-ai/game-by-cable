// Arena + match renderer: fixed isometric 3/4 camera, pixel canvas, depth-sorted sprites.
import { KX, KY, RING_Z, ROPE_Z, POST_Z, iso } from '../engine/ring.js';
import { drawWrestler, getPose } from './sprite.js';
import { shade, cachedImg, seeded, clamp, lerp } from '../engine/util.js';
import { normLook } from './sprite.js';
export const W = 416, H = 234; // internal resolution
const LW = 960, LH = 620, OX = 480, OY = 300; // static layer size / origin of iso(0,0)
const REF_LOOK = normLook({ build: 'slim', skin: '#d8a27a', hair: { style: 'short', c1: '#333' }, top: { style: 'tee', c1: '#f4f4f4', c2: '#111' }, bottom: { style: 'pants', c1: '#18181c', pattern: 'solid' }, boots: { style: 'shoes', c1: '#111', c2: '' }, knees: { style: 'none' }, arms: { style: 'bare' } });
const CAGE_H = 74;
export class Renderer {
  constructor(canvas, hud) {
    this.c = canvas; this.c.width = W; this.c.height = H; this.g = canvas.getContext('2d'); this.g.imageSmoothingEnabled = false;
    this.hud = hud; this.h = hud.getContext('2d'); this.cam = { x: 0, y: 0, shake: 0 }; this.banners = []; this.sparks = []; this.ropeFx = {}; this.opts = { bars: false, names: true };
  }
  setMatch(m) { this.m = m; this.arena = m.arena; this.buildLayers(); this.decalCount = 0; this.cam.x = 0; this.cam.y = -10; this.sparks = []; this.banners = []; this.ropeFx = {}; }
  P(x, y, z = 0) { return { x: (x - y) * KX + OX, y: (x + y) * KY + OY - z }; }
  buildLayers() {
    const A = this.arena, R = this.m.ring;
    const mk = () => { const c = document.createElement('canvas'); c.width = LW; c.height = LH; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
    // ---- background: floor, crowd, barricade, stage
    const [bg, b] = mk(); this.bg = bg;
    b.fillStyle = '#07070c'; b.fillRect(0, 0, LW, LH);
    const rng = seeded(1234); const crowdCols = A.crowdColors || ['#c44', '#36c', '#dc4', '#4a6', '#ddd'];
    const floorP = R.offset(R.apronW + R.floorW), outer = R.offset(R.apronW + R.floorW + 8);
    // arena floor (dark) under crowd
    b.fillStyle = shade(A.floor || '#2a2630', -0.5); this.poly(b, outer, 0);
    // stage + ramp at the back
    this.stageGeo = { x: -13.5, y: -13.5 };
    if (A.ramp !== false) { const s = this.stageGeo; b.fillStyle = shade(A.stage || '#1c1c28', -0.2); this.poly(b, [{ x: s.x - 3, y: s.y - 3 }, { x: s.x + 3.2, y: s.y - 3 }, { x: s.x + 3.2, y: s.y + 3.2 }, { x: s.x - 3, y: s.y + 3.2 }], 10);
      b.fillStyle = A.stage || '#1c1c28'; const v = R.verts[0]; this.poly(b, [{ x: s.x + 1.2, y: s.y + 2.2 }, { x: s.x + 2.2, y: s.y + 1.2 }, { x: v.x - 4.3, y: v.y - 5.3 }, { x: v.x - 5.3, y: v.y - 4.3 }], 4); }
    // crowd (two bob frames)
    this.crowd = [0, 1].map(fr => { const [cc, cg] = mk(); return [cc, cg]; });
    const seats = []; const dens = A.crowd ?? 0.8;
    for (let ring = 0; ring < 9; ring++) { const poly = R.offset(R.apronW + R.floorW + 1.0 + ring * 0.85); for (let i = 0; i < poly.length; i++) { const a = poly[i], c2 = poly[(i + 1) % poly.length]; const L = Math.hypot(c2.x - a.x, c2.y - a.y); for (let s = 0; s < L; s += 0.62) { if (rng() > dens) continue; const k = s / L; const x = a.x + (c2.x - a.x) * k + rng() * 0.2, y = a.y + (c2.y - a.y) * k + rng() * 0.2; const front = (x + y) > 0 && R.edges[i] && R.edges[i].front; if (this.nearStage(x, y)) continue; seats.push({ x, y, z: ring * 3.5, c: crowdCols[Math.floor(rng() * crowdCols.length)], skin: ['#f0c8a0', '#c99068', '#8a5a3a', '#5a3a22', '#e8b890'][Math.floor(rng() * 5)], h: rng(), front, ph: rng() > 0.5 ? 1 : 0, hair: rng() > 0.4 ? '#221' : '#a86' }); } } }
    seats.sort((p, q) => (p.x + p.y) - (q.x + q.y)); this.seats = seats;
    for (let fr = 0; fr < 2; fr++) { const g = this.crowd[fr][1]; for (const s of seats) { if (s.front) continue; const p = this.P(s.x, s.y, s.z); const bob = (fr ^ s.ph) ? 1 : 0; g.fillStyle = shade(s.c, -0.35); g.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 9 - bob, 6, 8); g.fillStyle = s.skin; g.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 13 - bob, 4, 4); g.fillStyle = s.hair; g.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 14 - bob, 4, 1.5); if (fr && s.h > 0.8) { g.fillStyle = s.skin; g.fillRect(Math.round(p.x) + 2, Math.round(p.y) - 17 - bob, 1.5, 5); } } }
    // floor mats
    b.fillStyle = A.floor || '#2a2630'; this.poly(b, floorP, 0);
    b.fillStyle = A.mats || '#3a3446'; this.poly(b, R.offset(R.apronW + 1.6), 0);
    this.floorDecal = mk(); this.matDecal = mk();
    // ---- ring platform layer
    const [rc, r] = mk(); this.ringL = rc; const ap = R.apron;
    // apron faces (front only)
    R.edges.forEach((e, i) => { if (!e.front) return; let a = ap[i], c2 = ap[(i + 1) % ap.length]; if ((a.x - a.y) > (c2.x - c2.y)) { const t = a; a = c2; c2 = t; } const p1 = this.P(a.x, a.y, RING_Z), p2 = this.P(c2.x, c2.y, RING_Z), p3 = this.P(c2.x, c2.y, 0), p4 = this.P(a.x, a.y, 0);
      const col = (A.apronSides && A.apronSides[i]) || A.apron || '#151820'; r.fillStyle = shade(col, e.n.x > e.n.y ? -0.15 : 0); r.beginPath(); r.moveTo(p1.x, p1.y); r.lineTo(p2.x, p2.y); r.lineTo(p3.x, p3.y); r.lineTo(p4.x, p4.y); r.closePath(); r.fill();
      // apron logo / text on this face (affine to the face plane)
      const dx = (p2.x - p1.x), dy = (p2.y - p1.y); const L = Math.hypot(c2.x - a.x, c2.y - a.y);
      r.save(); r.setTransform(dx / 100, dy / 100, 0, 1, p1.x, p1.y);
      const img = cachedImg((A.apronLogos && A.apronLogos[i]) || A.apronLogo); if (img) { const h = RING_Z - 3, w = Math.min(100, img.width / img.height * h * (100 / (L * 12.3))); r.drawImage(img, 50 - w / 2, 1.5, w, h); }
      else if (A.apronText) { r.fillStyle = A.apronTextColor || '#ffd23c'; r.font = 'bold 9px "Arial Black", Impact, sans-serif'; r.textAlign = 'center'; r.textBaseline = 'middle'; r.scale(0.55, 1); r.fillText(A.apronText, 50 / 0.55, RING_Z / 2 + 0.5, 100 / 0.55 - 6); }
      r.restore(); r.fillStyle = 'rgba(0,0,0,0.35)'; r.fillRect(0, 0, 0, 0); });
    // apron top strip + mat
    r.fillStyle = shade(A.mat || '#e9e4d8', -0.1); this.poly(r, ap, RING_Z);
    r.fillStyle = A.mat || '#e9e4d8'; this.poly(r, R.verts, RING_Z);
    // mat center logo / text via iso transform
    r.save(); r.setTransform(KX, KY, -KX, KY, OX, OY - RING_Z);
    const ml = cachedImg(A.matLogo); if (ml) { const s = 5.5 / Math.max(ml.width, ml.height); r.globalAlpha = 0.9; r.drawImage(ml, -ml.width * s / 2, -ml.height * s / 2, ml.width * s, ml.height * s); r.globalAlpha = 1; }
    else if (A.matText) { r.fillStyle = A.matTextColor || '#b8b2a4'; r.font = 'bold 1.3px "Arial Black", Impact, sans-serif'; r.textAlign = 'center'; r.textBaseline = 'middle'; r.rotate(-Math.PI / 4); r.fillText(A.matText, 0, 0, 9); }
    r.restore();
    // subtle mat edge shading line
    r.strokeStyle = 'rgba(0,0,0,0.18)'; r.lineWidth = 1; r.beginPath(); R.verts.forEach((v, i) => { const p = this.P(v.x, v.y, RING_Z); i ? r.lineTo(p.x, p.y) : r.moveTo(p.x, p.y); }); r.closePath(); r.stroke();
    this.fg = mk(); // front crowd + barricade, drawn last
    const fgc = this.fg[1];
    // barricade: back edges into bg, front edges into fg
    R.edges.forEach((e, i) => { let a = floorP[i], c2 = floorP[(i + 1) % floorP.length]; if ((a.x - a.y) > (c2.x - c2.y)) { const t = a; a = c2; c2 = t; } const g = e.front ? fgc : b; const hgt = 12;
      const p1 = this.P(a.x, a.y, hgt), p2 = this.P(c2.x, c2.y, hgt), p3 = this.P(c2.x, c2.y, 0), p4 = this.P(a.x, a.y, 0);
      g.fillStyle = e.front ? shade(A.barricade || '#2b2f3a', -0.1) : A.barricade || '#2b2f3a'; g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(p3.x, p3.y); g.lineTo(p4.x, p4.y); g.closePath(); g.fill();
      g.strokeStyle = A.barricadeTop || '#c9ccd4'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.stroke();
      if (A.barricadeText) { g.save(); g.setTransform((p2.x - p1.x) / 100, (p2.y - p1.y) / 100, 0, 1, p1.x, p1.y); g.fillStyle = A.barricadeTop || '#ccc'; g.font = 'bold 6px sans-serif'; g.textAlign = 'center'; for (let k = 0; k < 3; k++) g.fillText(A.barricadeText, 17 + k * 33, 8.5, 30); g.restore(); } });
    for (const s of this.seats) { if (!s.front) continue; const p = this.P(s.x, s.y, 0); fgc.fillStyle = shade(s.c, -0.55); fgc.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 6, 6, 8); fgc.fillStyle = shade(s.skin, -0.45); fgc.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 10, 4, 4); }
    // stage backdrop drawn into bg (behind everything)
    if (A.ramp !== false) { const s = this.stageGeo; const p = this.P(s.x - 3, s.y - 3, 10), q = this.P(s.x + 3.2, s.y - 3, 10), q2 = this.P(s.x - 3, s.y + 3.2, 10);
      b.fillStyle = A.stage || '#1c1c28'; b.fillRect(q2.x, p.y - 70, q.x - q2.x, 70); b.fillStyle = A.stageAccent || '#ffd23c'; b.fillRect(q2.x, p.y - 72, q.x - q2.x, 3);
      const sl = cachedImg(A.stageLogo); if (sl) { const h = 40, w = sl.width / sl.height * h; b.drawImage(sl, (q.x + q2.x) / 2 - w / 2, p.y - 60, w, h); } else if (A.stageText) { b.fillStyle = A.stageAccent || '#ffd23c'; b.font = 'bold 14px "Arial Black", Impact, sans-serif'; b.textAlign = 'center'; b.fillText(A.stageText, (q.x + q2.x) / 2, p.y - 32, q.x - q2.x - 10); }
      // screen glow strips
      b.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 6; i++) b.fillRect(q2.x + 6 + i * ((q.x - q2.x - 12) / 6), p.y - 64, (q.x - q2.x - 12) / 6 - 3, 3); }
    // lighting: soft spotlight
    const [lc, l] = mk(); this.light = lc; const cp = this.P(0, 0, RING_Z); const grd = l.createRadialGradient(cp.x, cp.y, 40, cp.x, cp.y, 330);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.06)'); grd.addColorStop(1, `rgba(0,0,0,${0.55 * (A.light ?? 0.85)})`); l.fillStyle = grd; l.fillRect(0, 0, LW, LH);
  }
  nearStage(x, y) { const s = this.stageGeo; if (this.arena.ramp === false) return false; if (Math.abs(x - s.x) < 4 && Math.abs(y - s.y) < 4) return true; const v = this.m.ring.verts[0]; const t = ((x - s.x) * (v.x - s.x) + (y - s.y) * (v.y - s.y)) / ((v.x - s.x) ** 2 + (v.y - s.y) ** 2); if (t > 0 && t < 1) { const px = s.x + (v.x - s.x) * t, py = s.y + (v.y - s.y) * t; if (Math.hypot(x - px, y - py) < 1.4) return true; } return false; }
  poly(g, pts, z) { g.beginPath(); pts.forEach((v, i) => { const p = this.P(v.x, v.y, z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.fill(); }
  // persistent decals painted into the mat / floor layers
  paintDecals() { const m = this.m; while (this.decalCount < m.decals.length) { const d = m.decals[this.decalCount++]; const onMat = d.z > 0; const g = onMat ? this.matDecal[1] : this.floorDecal[1]; const p = this.P(d.x, d.y, d.z);
      if (d.kind === 'blood') { g.fillStyle = `rgba(${140 + Math.floor(d.seed * 40)},0,${10 + Math.floor(d.seed * 10)},0.85)`; const r = 1.2 + d.s * 1.6; g.beginPath(); g.ellipse(p.x, p.y, r * 1.6, r * 0.8, 0, 0, 7); g.fill(); if (d.seed > 0.5) g.fillRect(p.x + r, p.y, 2, 1); }
      else if (d.kind === 'glass') { g.fillStyle = 'rgba(220,245,255,0.9)'; for (let i = 0; i < 4; i++) g.fillRect(Math.round(p.x + (d.seed * 13 * (i + 1)) % 6 - 3), Math.round(p.y + (d.seed * 7 * (i + 2)) % 3 - 1), 1, 1); } } }
  // ---------------- frame ----------------
  draw(dt) {
    const m = this.m, g = this.g, R = m.ring, A = this.arena; if (!m) return;
    this.handleEvents(dt); this.paintDecals();
    // camera follows the action
    const act = m.all.filter(w => (w.legal || m.tornado) && !w.out); let cx = 0, cy = 0, cz = 0; act.forEach(w => { const p = this.P(w.x, w.y, w.z); cx += p.x; cy += p.y; }); cx /= act.length || 1; cy /= act.length || 1;
    const tx = clamp(cx - OX, -230, 230), ty = clamp(cy - 22 - OY, -150, 140); this.cam.x = lerp(this.cam.x, tx, 0.06); this.cam.y = lerp(this.cam.y, ty, 0.06);
    let sx = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake * 2 : 0, sy = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake : 0; this.cam.shake = Math.max(0, this.cam.shake - dt * 12);
    const ox = Math.round(W / 2 - OX - this.cam.x + sx), oy = Math.round(H / 2 - OY - this.cam.y + sy); this.ox = ox; this.oy = oy;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, ox, oy); g.drawImage(this.crowd[(Math.floor(m.time * (2 + m.heat * 8)) % 2)][0], ox, oy); g.drawImage(this.floorDecal[0], ox, oy);
    g.setTransform(1, 0, 0, 1, ox, oy);
    // classify entities
    const ents = [];
    for (const w of m.all) ents.push({ k: 'w', w, x: w.x, y: w.y });
    ents.push({ k: 'ref', x: m.ref.x, y: m.ref.y });
    for (const o of m.objects) if (o.state !== 'held') ents.push({ k: 'o', o, x: o.x, y: o.y });
    const reg = e => { const sd = R.sd(e.x, e.y); if (sd <= 0.05) return 2; const ed = R.nearestEdge(e.x, e.y); const ap = sd <= R.apronW + 0.05; return ed.front ? (ap ? 3 : 4) : (ap ? 1 : 0); };
    const buckets = [[], [], [], [], []]; for (const e of ents) buckets[reg(e)].push(e); for (const bk of buckets) bk.sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.y - b.y);
    for (const e of buckets[0]) this.drawEnt(e);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.ringL, ox, oy); g.drawImage(this.matDecal[0], ox, oy); g.setTransform(1, 0, 0, 1, ox, oy);
    this.drawTacks(); this.drawPostsRopes(false);
    for (const e of buckets[1]) this.drawEnt(e);
    if (m.cage) this.drawCage(false);
    this.drawPostsRopes('back');
    for (const e of buckets[2]) this.drawEnt(e);
    this.drawPostsRopes('front');
    for (const e of buckets[3]) this.drawEnt(e);
    if (m.cage) this.drawCage(true);
    if (m.item && !m.item.taken) this.drawItem();
    for (const e of buckets[4]) this.drawEnt(e);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fg[0], ox, oy); g.drawImage(this.light, ox, oy);
    this.drawSparks(dt);
    this.drawHud(dt);
  }
  handleEvents(dt) { const m = this.m; for (const e of m.events) { if (e.type === 'shake') this.cam.shake = Math.max(this.cam.shake, e.amt); else if (e.type === 'banner') this.banners.push({ text: e.text, c: e.color || '#fff', t: 0 }); else if (e.type === 'spark') this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'spark' }); else if (e.type === 'dust') for (let i = 0; i < 8; i++) this.sparks.push({ x: e.x + (Math.random() - 0.5), y: e.y + (Math.random() - 0.5), z: e.z + 2, t: 0, kind: 'dust', vz: 10 + Math.random() * 14 }); else if (e.type === 'glass') for (let i = 0; i < 18; i++) this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'glass', vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, vz: 20 + Math.random() * 30 }); else if (e.type === 'debris') for (let i = 0; i < 16; i++) this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'wood', vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, vz: 20 + Math.random() * 40 }); else if (e.type === 'rope') this.ropeFx[e.edge] = { t: 0 }; } }
  drawEnt(e) {
    const g = this.g, m = this.m;
    if (e.k === 'w') { const w = e.w; const p = this.P(w.x, w.y, w.z); const gp = this.P(w.x, w.y, w.surf);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(gp.x, gp.y, 9, 3.4, 0, 0, 7); g.fill();
      drawWrestler(g, w.look, w.pose, p.x, p.y, w.face, { scale: 1.14, blood: m.rules.blood ? w.blood : 0, tacks: w.tacks, flash: w.flashT > 0 });
      if (w.held) this.drawObj(w.held, p.x + w.face * 6, p.y - 26, true, w.face);
      if (w.special > 0 && Math.floor(m.time * 8) % 2) { g.fillStyle = 'rgba(255,210,60,0.35)'; g.beginPath(); g.ellipse(gp.x, gp.y, 12, 4.6, 0, 0, 7); g.fill(); }
      return; }
    if (e.k === 'ref') { const r = m.ref; const p = this.P(r.x, r.y, r.z); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(p.x, p.y, 8, 3, 0, 0, 7); g.fill(); drawWrestler(g, REF_LOOK, r.pose, p.x, p.y, r.face, {}); // stripes
      return; }
    if (e.k === 'o') { const o = e.o; const p = this.P(o.x, o.y, o.z); this.drawObj(o, p.x, p.y, false, 1); }
  }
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
  drawPostsRopes(which) {
    if (which === false) return; const g = this.g, R = this.m.ring, A = this.arena, m = this.m;
    const ropes = A.ropes || ['#d01c28', '#f4f4f4', '#1f48c8']; const pads = A.pads || ropes;
    const drawPost = (i) => { const v = R.verts[i]; const p = this.P(v.x, v.y, RING_Z), t = this.P(v.x, v.y, RING_Z + POST_Z), b0 = this.P(v.x, v.y, 0);
      g.fillStyle = shade(A.posts || '#8a9098', -0.3); g.fillRect(Math.round(p.x) - 2, Math.round(t.y), 4, Math.round(b0.y - t.y)); g.fillStyle = A.posts || '#8a9098'; g.fillRect(Math.round(p.x) - 1, Math.round(t.y), 1, Math.round(b0.y - t.y));
      // turnbuckle pads facing in
      ROPE_Z.forEach((rz, k) => { const q = this.P(v.x * 0.97, v.y * 0.97, RING_Z + rz); const pi = 2 - k; g.fillStyle = (A.padColors && A.padColors[i] && A.padColors[i][pi]) || pads[pi] || '#c00'; g.fillRect(Math.round(q.x) - 3, Math.round(q.y) - 3, 6, 5); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(Math.round(q.x) - 2, Math.round(q.y) - 3, 4, 1); });
      const pl = cachedImg((A.padLogos && A.padLogos[i]) || A.padLogo); if (pl) { const q = this.P(v.x * 0.97, v.y * 0.97, RING_Z + ROPE_Z[2]); g.drawImage(pl, Math.round(q.x) - 3, Math.round(q.y) - 3, 6, 5); } };
    const drawEdge = (e) => { const fx = this.ropeFx[e.i]; let wob = 0; if (fx) { fx.t += 1 / 60; wob = Math.sin(fx.t * 40) * Math.max(0, 1 - fx.t * 2.5) * 2.2; if (fx.t > 0.5) delete this.ropeFx[e.i]; }
      ROPE_Z.forEach((rz, k) => { const a = this.P(e.a.x, e.a.y, RING_Z + rz), b = this.P(e.b.x, e.b.y, RING_Z + rz); const mid = this.P((e.a.x + e.b.x) / 2 + e.n.x * wob * 0.08, (e.a.y + e.b.y) / 2 + e.n.y * wob * 0.08, RING_Z + rz - 0.8);
        const col = ropes[2 - k] || '#eee'; g.strokeStyle = shade(col, -0.35); g.lineWidth = 2; g.beginPath(); g.moveTo(a.x, a.y + 0.5); g.quadraticCurveTo(mid.x, mid.y + 1.5, b.x, b.y + 0.5); g.stroke(); g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mid.x, mid.y + 1, b.x, b.y); g.stroke();
        if (m.rules.barbed) { g.fillStyle = '#aab'; const n = 10; for (let s = 1; s < n; s++) { const px = a.x + (b.x - a.x) * s / n, py = a.y + (b.y - a.y) * s / n; g.fillRect(Math.round(px), Math.round(py) - 1, 1, 3); } } }); };
    const n = R.verts.length;
    if (which === 'back') { R.edges.forEach(e => { if (!e.front) drawEdge(e); }); R.verts.forEach((v, i) => { const fr = R.edges[i].front && R.edges[(i - 1 + n) % n].front; if (!fr) drawPost(i); }); }
    else { R.edges.forEach(e => { if (e.front) drawEdge(e); }); R.verts.forEach((v, i) => { const fr = R.edges[i].front && R.edges[(i - 1 + n) % n].front; if (fr) drawPost(i); }); }
  }
  drawCage(front) { const g = this.g, R = this.m.ring; const ap = R.offset(R.apronW - 0.05);
    R.edges.forEach((e, i) => { if (e.front !== front) return; const a = ap[i], b = ap[(i + 1) % ap.length]; const pa = this.P(a.x, a.y, RING_Z), pb = this.P(b.x, b.y, RING_Z);
      g.save(); g.globalAlpha = front ? 0.45 : 0.75; g.strokeStyle = '#7d848c'; g.lineWidth = 1; const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.round(L * 2.4);
      for (let s = 0; s <= n; s++) { const k = s / n; const x = pa.x + (pb.x - pa.x) * k, y = pa.y + (pb.y - pa.y) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - CAGE_H); g.stroke(); }
      for (let h = 0; h <= CAGE_H; h += 6) { g.beginPath(); g.moveTo(pa.x, pa.y - h); g.lineTo(pb.x, pb.y - h); g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = '#b9c0c8'; g.lineWidth = 2; g.beginPath(); g.moveTo(pa.x, pa.y - CAGE_H); g.lineTo(pb.x, pb.y - CAGE_H); g.stroke(); g.fillStyle = '#5a6068'; g.fillRect(Math.round(pa.x) - 1, Math.round(pa.y - CAGE_H), 2, CAGE_H); g.restore(); }); }
  drawItem() { const g = this.g, it = this.m.item; const p = this.P(it.x, it.y, RING_Z + it.z - 30); g.strokeStyle = '#999'; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y - 80); g.lineTo(p.x, p.y - 4); g.stroke();
    if (it.kind === 'belt') { g.fillStyle = '#1a1410'; g.fillRect(p.x - 10, p.y - 4, 20, 4); g.fillStyle = '#e2b84a'; g.beginPath(); g.ellipse(p.x, p.y - 2, 5, 4, 0, 0, 7); g.fill(); g.fillStyle = '#d01020'; g.fillRect(p.x - 1, p.y - 3, 2, 2); }
    else { g.fillStyle = '#3a2a18'; g.fillRect(p.x - 6, p.y - 4, 12, 9); g.fillStyle = '#c9a64a'; g.fillRect(p.x - 2, p.y - 6, 4, 2); g.fillRect(p.x - 6, p.y, 12, 1); } }
  drawSparks(dt) { const g = this.g; g.setTransform(1, 0, 0, 1, this.ox, this.oy);
    for (const s of this.sparks) { s.t += dt; if (s.vx !== undefined) { s.x += s.vx * dt; s.y += s.vy * dt; } if (s.vz !== undefined) { s.z += s.vz * dt; s.vz -= 120 * dt; if (s.z < 0) s.z = 0; } const p = this.P(s.x, s.y, s.z);
      if (s.kind === 'spark') { const r = 2 + s.t * 30; g.strokeStyle = `rgba(255,240,180,${Math.max(0, 1 - s.t * 5)})`; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = i * 1.047; g.beginPath(); g.moveTo(p.x + Math.cos(a) * r * 0.4, p.y + Math.sin(a) * r * 0.4); g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); g.stroke(); } }
      else if (s.kind === 'dust') { g.fillStyle = `rgba(230,225,210,${Math.max(0, 0.6 - s.t)})`; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
      else if (s.kind === 'glass') { g.fillStyle = `rgba(220,250,255,${Math.max(0, 1 - s.t)})`; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
      else if (s.kind === 'wood') { g.fillStyle = '#7a5530'; g.fillRect(Math.round(p.x), Math.round(p.y), 3, 1); } }
    this.sparks = this.sparks.filter(s => s.t < 1.2); g.setTransform(1, 0, 0, 1, 0, 0); }
  // crisp HUD on the high-res overlay canvas
  drawHud(dt) {
    const h = this.h, m = this.m, cv = this.hud; const Wd = cv.width, Hd = cv.height; h.clearRect(0, 0, Wd, Hd); const k = Wd / W; const fs = Math.max(11, Math.round(Hd / 26));
    const toS = (x, y, z) => { const p = this.P(x, y, z); return { x: (p.x + this.ox) * k, y: (p.y + this.oy) * k }; };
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
    const teams = m.teams; const pad = fs * 0.8;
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
