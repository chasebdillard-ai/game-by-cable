// Chamber of Elimination structure (original art, all-black steel): a ROUND wall of black chain-link standing on a raised
// black steel-grate floor that surrounds the ring, a DOMED chain-link roof on black radial ribs meeting at a centre hub
// (hung from rigging), and four ROUNDED pods (semicircular footprint, curved chain-link/clear panels toward the ring,
// rounded top) on the steel floor at the ring corners. Drawn by Renderer (render.js) in world space: the far half of the
// wall/dome before the wrestlers, the near half after (see-through); pods as depth-sorted entities; the grate floor is
// painted into the static floor layer (paintChamberFloor).
import { POD_R, chamberRadius } from '../engine/chamber.js';
const WALL_H = 104, DOME_H = 70, POD_H = 70, CAP_H = 16, GRATE_Z = 3, RIBS = 14, SEG = 28;
const BLACK = '#0d0e11', STEEL = '#1d2026', EDGE = '#3e444e', GLINT = '#6c7480', MESH = '#2a2e35';
const TAU = Math.PI * 2;
/** dome profile: t=0 at the wall top, t=1 at the hub */
const domeR = (Rw, t) => Rw * Math.cos(t * Math.PI / 2) * (1 - 0.06 * t) + 0.9 * t, domeZ = t => WALL_H + DOME_H * Math.sin(t * Math.PI / 2);
const HUB_R = 0.9;
function isFront(r, x, y) { return r.P(x, y, 0).y > r.P(0, 0, 0).y + 0.5; }
function line(g, a, b, col, w) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }

/** static floor layer: the raised black steel-grate deck inside the round wall (under the ring platform) */
export function paintChamberFloor(r, b) { const R = r.m.ring, Rw = chamberRadius(R) + 0.25, P = r.P.bind(r); const n = 48;
  const ring = z => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return P(Math.cos(a) * Rw, Math.sin(a) * Rw, z); });
  // deck side (it is raised a little): the near half of the skirt
  const lo = ring(-1), hi = ring(GRATE_Z - 1); b.fillStyle = '#050608'; b.beginPath(); lo.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.fill();
  b.fillStyle = '#16181c'; b.beginPath(); hi.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.fill();
  // grate: two families of thin bars in world space, clipped to the deck
  b.save(); b.beginPath(); hi.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.clip();
  b.lineWidth = 0.55; for (let k = -Rw; k <= Rw; k += 0.42) { for (const [ax, ay, bx, by] of [[k, -Rw, k, Rw], [-Rw, k, Rw, k]]) { const p0 = P(ax, ay, GRATE_Z - 1), p1 = P(bx, by, GRATE_Z - 1); b.strokeStyle = Math.round(k / 0.42) % 6 === 0 ? '#2c3038' : '#22252b'; b.beginPath(); b.moveTo(p0.x, p0.y); b.lineTo(p1.x, p1.y); b.stroke(); } }
  // support beams every few metres + a faint shine near the ring
  b.lineWidth = 1.1; b.strokeStyle = '#0a0b0d'; for (let k = -Rw; k <= Rw; k += 3.2) { const p0 = P(k, -Rw, GRATE_Z - 1), p1 = P(k, Rw, GRATE_Z - 1); b.beginPath(); b.moveTo(p0.x, p0.y); b.lineTo(p1.x, p1.y); b.stroke(); }
  const c = P(0, 0, 0); const gr = b.createRadialGradient(c.x, c.y, 20, c.x, c.y, Rw * 13); gr.addColorStop(0, 'rgba(140,150,170,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)'); b.fillStyle = gr; b.fillRect(c.x - 400, c.y - 300, 800, 600);
  b.restore();
  // rim
  b.strokeStyle = EDGE; b.lineWidth = 1; b.beginPath(); hi.forEach((p, i) => i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y)); b.closePath(); b.stroke(); }

/** diamond chain-link inside a quad (a0,a1 bottom, b0,b1 top), drawn as two crossing line families */
function mesh(g, a0, a1, b0, b1, n, col, w) { g.strokeStyle = col; g.lineWidth = w; g.beginPath();
  const at = (u, v) => ({ x: a0.x + (a1.x - a0.x) * u + ((b0.x + (b1.x - b0.x) * u) - (a0.x + (a1.x - a0.x) * u)) * v, y: a0.y + (a1.y - a0.y) * u + ((b0.y + (b1.y - b0.y) * u) - (a0.y + (a1.y - a0.y) * u)) * v });
  const m = n * 2; for (let k = -m; k <= m; k++) { for (const s of [1, -1]) { const pts = []; for (let j = 0; j <= 8; j++) { const v = j / 8, u = (k / m) + s * v * (n / m) * 1.0; if (u < 0 || u > 1) continue; pts.push(at(u, v)); } if (pts.length > 1) { g.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) g.lineTo(p.x, p.y); } } } g.stroke(); }

/** the round wall + domed roof: front=false draws the far half, front=true the near half (mostly see-through) */
export function drawChamber(r, front) { const g = r.g, R = r.m.ring, Rw = chamberRadius(R); g.save();
  const W = Array.from({ length: SEG }, (_, i) => { const a = i / SEG * TAU; return { a, x: Math.cos(a) * Rw, y: Math.sin(a) * Rw }; });
  // rigging: cables from the hub and from four ribs up into the dark (far half only, so they sit behind everything)
  if (!front) { const hub = r.P(0, 0, domeZ(1)); g.globalAlpha = 0.8; for (const k of [0, 1, 2, 3]) { const a = Math.PI / 4 + k * Math.PI / 2; const t = 0.55; const q = r.P(Math.cos(a) * domeR(Rw, t), Math.sin(a) * domeR(Rw, t), domeZ(t)); line(g, q, { x: q.x + (q.x - hub.x) * 0.08, y: q.y - 260 }, '#22252b', 0.8); }
    line(g, hub, { x: hub.x, y: hub.y - 260 }, '#2a2e35', 1.4); line(g, { x: hub.x - 3, y: hub.y }, { x: hub.x - 6, y: hub.y - 260 }, '#22252b', 0.8); line(g, { x: hub.x + 3, y: hub.y }, { x: hub.x + 6, y: hub.y - 260 }, '#22252b', 0.8); g.globalAlpha = 1; }
  // wall panels
  for (let i = 0; i < SEG; i++) { const A = W[i], B = W[(i + 1) % SEG]; const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2; if (isFront(r, mx, my) !== front) continue;
    const a0 = r.P(A.x, A.y, GRATE_Z), a1 = r.P(B.x, B.y, GRATE_Z), b0 = r.P(A.x, A.y, WALL_H), b1 = r.P(B.x, B.y, WALL_H);
    g.globalAlpha = front ? 0.32 : 0.78; g.fillStyle = front ? 'rgba(8,9,12,0.10)' : 'rgba(6,7,10,0.38)'; g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(a1.x, a1.y); g.lineTo(b1.x, b1.y); g.lineTo(b0.x, b0.y); g.closePath(); g.fill();
    mesh(g, a0, a1, b0, b1, 5, front ? MESH : '#30353d', 0.55);
    g.globalAlpha = front ? 0.6 : 1; for (const [z, w] of [[GRATE_Z + 1, 2.4], [WALL_H * 0.46, 1.4], [WALL_H, 2.6]]) { const p0 = r.P(A.x, A.y, z), p1 = r.P(B.x, B.y, z); line(g, p0, p1, BLACK, w + 0.8); line(g, { x: p0.x, y: p0.y - w / 2 }, { x: p1.x, y: p1.y - w / 2 }, EDGE, 0.5); }
    // upright at A (black box section with a thin edge glint)
    g.fillStyle = BLACK; g.fillRect(Math.round(a0.x) - 2, Math.round(b0.y), 4, Math.round(a0.y - b0.y)); g.fillStyle = EDGE; g.fillRect(Math.round(a0.x) - 1, Math.round(b0.y), 1, Math.round(a0.y - b0.y)); }
  // dome: chain-link between the ribs, latitude rings, ribs, hub
  const rib = (a, t) => r.P(Math.cos(a) * domeR(Rw, t), Math.sin(a) * domeR(Rw, t), domeZ(t)); const T = [0, 0.18, 0.36, 0.54, 0.72, 0.88, 1];
  for (let k = 0; k < RIBS; k++) { const a0 = k / RIBS * TAU, a1 = (k + 1) / RIBS * TAU, am = (a0 + a1) / 2; if (isFront(r, Math.cos(am), Math.sin(am)) !== front) continue;
    g.globalAlpha = front ? 0.28 : 0.7;
    for (let j = 0; j < T.length - 2; j++) { const p00 = rib(a0, T[j]), p01 = rib(a1, T[j]), p10 = rib(a0, T[j + 1]), p11 = rib(a1, T[j + 1]); g.fillStyle = front ? 'rgba(8,9,12,0.08)' : 'rgba(6,7,10,0.3)'; g.beginPath(); g.moveTo(p00.x, p00.y); g.lineTo(p01.x, p01.y); g.lineTo(p11.x, p11.y); g.lineTo(p10.x, p10.y); g.closePath(); g.fill(); mesh(g, p00, p01, p10, p11, 3, front ? MESH : '#30353d', 0.5); }
    g.globalAlpha = front ? 0.5 : 0.95; for (const t of [0.36, 0.72]) line(g, rib(a0, t), rib(a1, t), BLACK, 1.2);
    // the rib itself (on its own angle a0), from the wall top to the hub
    g.lineCap = 'round'; for (let j = 0; j < T.length - 1; j++) { const p = rib(a0, T[j]), q = rib(a0, T[j + 1]); line(g, p, q, BLACK, 2.4); line(g, { x: p.x, y: p.y - 1 }, { x: q.x, y: q.y - 1 }, EDGE, 0.5); } g.lineCap = 'butt'; }
  if (front) { const h = r.P(0, 0, domeZ(1)); g.globalAlpha = 0.95; g.fillStyle = BLACK; g.beginPath(); g.ellipse(h.x, h.y, HUB_R * 13, HUB_R * 5.5, 0, 0, TAU); g.fill(); g.fillRect(h.x - HUB_R * 13, h.y - 6, HUB_R * 26, 6); g.beginPath(); g.ellipse(h.x, h.y - 6, HUB_R * 13, HUB_R * 5.5, 0, 0, TAU); g.fillStyle = '#16181d'; g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.7; g.stroke();
    g.fillStyle = '#fff1c4'; for (const k of [-7, 0, 7]) g.fillRect(Math.round(h.x + k) - 1, Math.round(h.y) + 2, 3, 1); }
  g.restore(); }

/** rounded pod geometry: semicircle of radius POD_R around p, its curved face toward the ring, a flat back toward the wall */
function podPts(p, n = 10) { const fx = -Math.cos(p.a), fy = -Math.sin(p.a), tx = -fy, ty = fx; const cx = p.x - fx * 0.45, cy = p.y - fy * 0.45; // centre sits a little toward the wall
  return { fx, fy, tx, ty, cx, cy, arc: Array.from({ length: n + 1 }, (_, i) => { const ph = -Math.PI / 2 + i / n * Math.PI; return { ph, x: cx + (fx * Math.cos(ph) + tx * Math.sin(ph)) * POD_R * 1.25, y: cy + (fy * Math.cos(ph) + ty * Math.sin(ph)) * POD_R * 1.25 }; }) }; }
/** one pod: half='back' draws its floor plate, flat back and the far curve; half='front' the near curve (with the sliding door), uprights and rounded top */
export function drawPod(r, p, half) { const g = r.g, m = r.m; g.save(); const G = podPts(p); const N = G.arc.length - 1;
  const lit = m.ch.flash === p.id && Math.floor(m.time * 7) % 2 === 0; const glass = lit ? 'rgba(255,236,180,0.36)' : 'rgba(120,150,175,0.13)'; const pc = r.P(G.cx, G.cy, 0);
  const z0 = GRATE_Z, op = p.open || 0, doorLo = Math.floor(N * 0.3), doorHi = Math.ceil(N * 0.7);
  if (half === 'back') { // floor plate + flat back wall
    g.fillStyle = '#0b0c0f'; g.beginPath(); G.arc.forEach((q, i) => { const s = r.P(q.x, q.y, z0); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.closePath(); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.7; g.stroke();
    const A = G.arc[0], B = G.arc[N]; const a0 = r.P(A.x, A.y, z0), a1 = r.P(B.x, B.y, z0), b0 = r.P(A.x, A.y, POD_H), b1 = r.P(B.x, B.y, POD_H);
    g.fillStyle = 'rgba(6,7,10,0.65)'; g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(a1.x, a1.y); g.lineTo(b1.x, b1.y); g.lineTo(b0.x, b0.y); g.closePath(); g.fill(); mesh(g, a0, a1, b0, b1, 3, '#2a2e35', 0.5); }
  for (let i = 0; i < N; i++) { const A = G.arc[i], B = G.arc[i + 1]; const mid = r.P((A.x + B.x) / 2, (A.y + B.y) / 2, 0); const near = mid.y > pc.y; if ((half === 'front') !== near) continue;
    const door = i >= doorLo && i < doorHi; const bot = door ? z0 + (POD_H - z0) * op : z0; // the door panels slide up into the cap
    const a0 = r.P(A.x, A.y, bot), a1 = r.P(B.x, B.y, bot), b0 = r.P(A.x, A.y, POD_H), b1 = r.P(B.x, B.y, POD_H);
    if (POD_H - bot > 2) { g.fillStyle = glass; g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(a1.x, a1.y); g.lineTo(b1.x, b1.y); g.lineTo(b0.x, b0.y); g.closePath(); g.fill(); if (!door || i % 2) mesh(g, a0, a1, b0, b1, 2, half === 'front' ? 'rgba(20,22,26,0.55)' : 'rgba(20,22,26,0.8)', 0.45);
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 0.6; if (i % 3 === 1) { g.beginPath(); g.moveTo(a0.x + (a1.x - a0.x) * 0.3, b0.y + (a0.y - b0.y) * 0.15); g.lineTo(a0.x + (a1.x - a0.x) * 0.5, b0.y + (a0.y - b0.y) * 0.55); g.stroke(); } }
    // rails: bottom (or the raised door edge), middle, top
    for (const z of [bot, (POD_H + z0) / 2, POD_H]) { if (z < bot) continue; const p0 = r.P(A.x, A.y, z), p1 = r.P(B.x, B.y, z); line(g, p0, p1, BLACK, z === POD_H ? 2 : 1.3); }
    if (door && i === doorLo) { const s = r.P((A.x + B.x) / 2, (A.y + B.y) / 2, bot + 4); g.fillStyle = lit ? '#ffd23c' : '#8a7a40'; g.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 2); }
    // uprights at every other segment + the ends of the curve
    if (i % 2 === 0) { const s0 = r.P(A.x, A.y, z0), s1 = r.P(A.x, A.y, POD_H); g.fillStyle = BLACK; g.fillRect(Math.round(s0.x) - 1.5, Math.round(s1.y), 3, Math.round(s0.y - s1.y)); g.fillStyle = EDGE; g.fillRect(Math.round(s0.x) - 1, Math.round(s1.y), 1, Math.round(s0.y - s1.y)); } }
  if (half === 'front') { const B = G.arc[N]; const s0 = r.P(B.x, B.y, z0), s1 = r.P(B.x, B.y, POD_H); g.fillStyle = BLACK; g.fillRect(Math.round(s0.x) - 1.5, Math.round(s1.y), 3, Math.round(s0.y - s1.y));
    // rounded top: a half-dome cap built from the rim curve rising to a ridge
    const ridge = k => r.P(G.cx + G.tx * (k - 0.5) * POD_R * 2.2 + G.fx * 0.1, G.cy + G.ty * (k - 0.5) * POD_R * 2.2 + G.fy * 0.1, POD_H + CAP_H);
    g.fillStyle = '#121418'; g.beginPath(); G.arc.forEach((q, i) => { const s = r.P(q.x, q.y, POD_H); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); });
    for (let j = 8; j >= 0; j--) { const ph = -Math.PI / 2 + j / 8 * Math.PI; const k = 0.5 + Math.sin(ph) * 0.5; const q = r.P(G.cx + (G.fx * Math.cos(ph) * 0.35 + G.tx * Math.sin(ph)) * POD_R * 1.1, G.cy + (G.fy * Math.cos(ph) * 0.35 + G.ty * Math.sin(ph)) * POD_R * 1.1, POD_H + CAP_H * (0.75 + 0.25 * Math.cos(ph))); g.lineTo(q.x, q.y); void k; }
    g.closePath(); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 0.7; g.stroke();
    for (let i = 0; i <= N; i += 2) { const q = G.arc[i]; const s = r.P(q.x, q.y, POD_H); const ph = q.ph; const top = r.P(G.cx + (G.fx * Math.cos(ph) * 0.35 + G.tx * Math.sin(ph)) * POD_R * 1.1, G.cy + (G.fy * Math.cos(ph) * 0.35 + G.ty * Math.sin(ph)) * POD_R * 1.1, POD_H + CAP_H * (0.75 + 0.25 * Math.cos(ph))); line(g, s, top, BLACK, 1.4); }
    const t = r.P(G.cx, G.cy, POD_H + CAP_H); g.fillStyle = lit ? '#fff6c8' : '#5d6570'; g.fillRect(Math.round(t.x) - 3, Math.round(t.y) - 1, 6, 2); void ridge;
    g.font = 'bold 6px sans-serif'; g.textAlign = 'center'; g.fillStyle = lit ? '#ffd23c' : '#aab0ba'; const f = G.arc[N >> 1]; const s = r.P(f.x, f.y, POD_H - 7); g.fillText(String(p.id + 1), s.x, s.y); }
  g.restore(); }
/** countdown lighting: the arena dims and a beam flashes over the pod about to open (screen-space, after the world) */
export function chamberLights(r, g, W, H) { const m = r.m, C = m.ch; if (!C || !C.cd) return; const k = Math.min(1, (10 - Math.max(0, C.next)) / 2); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = `rgba(4,6,16,${0.55 * k})`; g.fillRect(0, 0, W, H);
  const p = C.pods[C.flash]; if (p) { const on = Math.floor(m.time * 7) % 2 === 0; const top = r.PX(p.x, p.y, 230), base = r.PX(p.x, p.y, 0); const Z = r.ZM;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = on ? 0.55 : 0.18; const gr = g.createLinearGradient(top.x, top.y, base.x, base.y); gr.addColorStop(0, 'rgba(255,240,200,0.05)'); gr.addColorStop(1, 'rgba(255,236,170,0.9)'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(top.x - 4 * Z, top.y); g.lineTo(top.x + 4 * Z, top.y); g.lineTo(base.x + 30 * Z, base.y); g.lineTo(base.x - 30 * Z, base.y); g.closePath(); g.fill();
    const rg = g.createRadialGradient(base.x, base.y, 2, base.x, base.y, 40 * Z); rg.addColorStop(0, 'rgba(255,240,190,0.9)'); rg.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = rg; g.beginPath(); g.ellipse(base.x, base.y, 40 * Z, 16 * Z, 0, 0, 7); g.fill(); }
  g.restore(); }
