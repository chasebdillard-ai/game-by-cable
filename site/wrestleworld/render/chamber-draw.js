// Chamber of Elimination structure (original art): a chamfered steel chain-link wall around the ring floor, a beamed
// roof rising to a centre crown, and four steel-and-glass pods on the floor at the ring corners. Drawn by Renderer
// (render.js) in world space: back walls/roof before the wrestlers, front walls/roof after; pods as sorted entities.
import { POD_HALF, chamberWall } from '../engine/chamber.js';
const WALL_H = 112, ROOF_H = 168, POD_H = 84;
const STEEL = '#3a3f47', STEEL_HI = '#8d96a1', MESH = '#9aa3ad';
function wallEdges(r) { const W = r.m.ch.wall || (r.m.ch.wall = chamberWall(r.m.ring)); const c0 = r.P(0, 0, 0); return W.map((a, i) => { const b = W[(i + 1) % W.length]; const mid = r.P((a.x + b.x) / 2, (a.y + b.y) / 2, 0); return { a, b, front: mid.y > c0.y + 2 }; }); }
/** the outer wall and roof: front=false draws the far half (opaque-ish), front=true the near half (see-through) */
export function drawChamber(r, front) { const g = r.g; g.save(); const E = wallEdges(r); const apex = r.P(0, 0, ROOF_H);
  for (const e of E) { if (e.front !== front) continue; const pa = r.P(e.a.x, e.a.y, 0), pb = r.P(e.b.x, e.b.y, 0), ta = r.P(e.a.x, e.a.y, WALL_H), tb = r.P(e.b.x, e.b.y, WALL_H);
    // chain-link: diamond mesh across the panel
    g.globalAlpha = front ? 0.22 : 0.5; g.strokeStyle = MESH; g.lineWidth = 0.6; const L = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y); const n = Math.max(4, Math.round(L * 2.2));
    for (let k = -n; k <= n; k++) { const u0 = k / n, u1 = (k + n * 0.9) / n; for (const [s0, s1] of [[u0, u1], [u1, u0]]) { const c0 = Math.max(0, Math.min(1, s0)), c1 = Math.max(0, Math.min(1, s1)); if (c0 === c1) continue;
      const h0 = (c0 - s0) / (s1 - s0), h1 = (c1 - s0) / (s1 - s0); g.beginPath(); g.moveTo(pa.x + (pb.x - pa.x) * c0, pa.y + (pb.y - pa.y) * c0 - WALL_H * h0); g.lineTo(pa.x + (pb.x - pa.x) * c1, pa.y + (pb.y - pa.y) * c1 - WALL_H * h1); g.stroke(); } }
    // rails: bottom, chest-high and top, plus the steel uprights
    g.globalAlpha = front ? 0.55 : 0.95; for (const [z, w] of [[2, 2], [WALL_H * 0.42, 1.2], [WALL_H, 2.4]]) { const qa = r.P(e.a.x, e.a.y, z), qb = r.P(e.b.x, e.b.y, z); g.strokeStyle = STEEL; g.lineWidth = w + 1; g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke(); g.strokeStyle = STEEL_HI; g.lineWidth = 0.6; g.beginPath(); g.moveTo(qa.x, qa.y - w / 2); g.lineTo(qb.x, qb.y - w / 2); g.stroke(); }
    for (const p of [[pa, ta], [pb, tb]]) { g.fillStyle = STEEL; g.fillRect(Math.round(p[0].x) - 2, Math.round(p[1].y), 4, Math.round(p[0].y - p[1].y)); g.fillStyle = STEEL_HI; g.fillRect(Math.round(p[0].x) - 1, Math.round(p[1].y), 1, Math.round(p[0].y - p[1].y)); }
    // roof: two beams from this panel's top corners up to the crown, cross-bracing between them
    g.globalAlpha = front ? 0.35 : 0.85; g.strokeStyle = STEEL; g.lineWidth = 2; g.beginPath(); g.moveTo(ta.x, ta.y); g.lineTo(apex.x, apex.y); g.moveTo(tb.x, tb.y); g.lineTo(apex.x, apex.y); g.stroke();
    g.strokeStyle = STEEL_HI; g.lineWidth = 0.6; for (const k of [0.33, 0.66]) { const qa = r.P(e.a.x * (1 - k), e.a.y * (1 - k), WALL_H + (ROOF_H - WALL_H) * k), qb = r.P(e.b.x * (1 - k), e.b.y * (1 - k), WALL_H + (ROOF_H - WALL_H) * k); g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke(); } }
  if (front) { g.globalAlpha = 0.95; g.fillStyle = '#23272d'; g.beginPath(); g.ellipse(apex.x, apex.y, 14, 5, 0, 0, 7); g.fill(); g.fillStyle = '#fff1c4'; for (const k of [-8, 0, 8]) g.fillRect(Math.round(apex.x + k) - 1, Math.round(apex.y) + 3, 3, 1); }
  g.restore(); }
/** pod corners in world space (axis-aligned square) and which face is its door (toward the ring) */
function podGeo(p) { const h = POD_HALF; const c = [{ x: p.x - h, y: p.y - h }, { x: p.x + h, y: p.y - h }, { x: p.x + h, y: p.y + h }, { x: p.x - h, y: p.y + h }];
  const faces = [[0, 1, { x: 0, y: -1 }], [1, 2, { x: 1, y: 0 }], [2, 3, { x: 0, y: 1 }], [3, 0, { x: -1, y: 0 }]]; const toC = { x: -p.x, y: -p.y };
  let door = 0, best = -9; faces.forEach((f, i) => { const d = f[2].x * toC.x + f[2].y * toC.y + (i % 2 === p.id % 2 ? 0.01 : 0); if (d > best) { best = d; door = i; } }); return { c, faces, door }; }
/** one pod: half='back' draws its floor plate, far glass and posts; half='front' the near glass, door, posts and roof cap */
export function drawPod(r, p, half) { const g = r.g, m = r.m; const { c, faces, door } = podGeo(p); const cam = r.P(0, 0, 0); g.save();
  const lit = m.ch.flash === p.id && Math.floor(m.time * 7) % 2 === 0; const glass = lit ? 'rgba(255,240,190,0.38)' : 'rgba(150,200,235,0.2)';
  if (half === 'back') { g.fillStyle = '#2a2e34'; g.beginPath(); c.forEach((q, i) => { const s = r.P(q.x, q.y, 0.5); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.closePath(); g.fill(); g.strokeStyle = '#4a5058'; g.lineWidth = 1; g.stroke(); }
  faces.forEach((f, i) => { const a = c[f[0]], b = c[f[1]]; const mid = r.P((a.x + b.x) / 2 + f[2].x, (a.y + b.y) / 2 + f[2].y, 0), mc = r.P(p.x, p.y, 0); const isFront = mid.y > mc.y; if ((half === 'front') !== isFront) return;
    const pa = r.P(a.x, a.y, 0), pb = r.P(b.x, b.y, 0); const op = i === door ? (p.open || 0) : 0; const bot = POD_H * op; // the door slides up into the roof
    g.fillStyle = glass; g.beginPath(); g.moveTo(pa.x, pa.y - bot); g.lineTo(pb.x, pb.y - bot); g.lineTo(pb.x, pb.y - POD_H); g.lineTo(pa.x, pa.y - POD_H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(pa.x + (pb.x - pa.x) * 0.2, pa.y + (pb.y - pa.y) * 0.2 - POD_H * 0.85); g.lineTo(pa.x + (pb.x - pa.x) * 0.4, pa.y + (pb.y - pa.y) * 0.4 - Math.max(bot + 4, POD_H * 0.35)); g.stroke();
    g.strokeStyle = STEEL; g.lineWidth = 1.6; for (const z of [Math.max(1, bot), POD_H * 0.5]) { if (z < bot) continue; g.beginPath(); g.moveTo(pa.x, pa.y - z); g.lineTo(pb.x, pb.y - z); g.stroke(); }
    if (i === door) { g.fillStyle = lit ? '#ffd23c' : '#c9a43a'; g.fillRect(Math.round((pa.x + pb.x) / 2) - 4, Math.round((pa.y + pb.y) / 2 - bot - 3), 8, 2); } });
  // corner posts
  c.forEach(q => { const s = r.P(q.x, q.y, 0); const nearer = s.y > r.P(p.x, p.y, 0).y; if ((half === 'front') !== nearer && !(half === 'back' && Math.abs(s.y - r.P(p.x, p.y, 0).y) < 1)) return; g.fillStyle = STEEL; g.fillRect(Math.round(s.x) - 1.5, Math.round(s.y - POD_H), 3, POD_H); g.fillStyle = STEEL_HI; g.fillRect(Math.round(s.x) - 1, Math.round(s.y - POD_H), 1, POD_H); });
  if (half === 'front') { g.fillStyle = '#2b3036'; g.beginPath(); c.forEach((q, i) => { const s = r.P(q.x, q.y, POD_H); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.closePath(); g.fill(); g.strokeStyle = STEEL_HI; g.lineWidth = 0.8; g.stroke();
    const t = r.P(p.x, p.y, POD_H); g.fillStyle = lit ? '#fff6c8' : '#7d8794'; g.fillRect(Math.round(t.x) - 3, Math.round(t.y) - 1, 6, 2);
    g.font = 'bold 6px sans-serif'; g.textAlign = 'center'; g.fillStyle = lit ? '#ffd23c' : '#c9ccd4'; const df = faces[door]; const a = c[df[0]], b = c[df[1]]; const s = r.P((a.x + b.x) / 2, (a.y + b.y) / 2, POD_H - 6); g.fillText(String(p.id + 1), s.x, s.y); }
  void cam; g.restore(); }
/** countdown lighting: the arena dims and a beam flashes over the pod about to open (screen-space, after the world) */
export function chamberLights(r, g, W, H) { const m = r.m, C = m.ch; if (!C || !C.cd) return; const k = Math.min(1, (10 - Math.max(0, C.next)) / 2); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = `rgba(4,6,16,${0.55 * k})`; g.fillRect(0, 0, W, H);
  const p = C.pods[C.flash]; if (p) { const on = Math.floor(m.time * 7) % 2 === 0; const top = r.PX(p.x, p.y, 230), base = r.PX(p.x, p.y, 0); const Z = r.ZM;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = on ? 0.55 : 0.18; const gr = g.createLinearGradient(top.x, top.y, base.x, base.y); gr.addColorStop(0, 'rgba(255,240,200,0.05)'); gr.addColorStop(1, 'rgba(255,236,170,0.9)'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(top.x - 4 * Z, top.y); g.lineTo(top.x + 4 * Z, top.y); g.lineTo(base.x + 30 * Z, base.y); g.lineTo(base.x - 30 * Z, base.y); g.closePath(); g.fill();
    const rg = g.createRadialGradient(base.x, base.y, 2, base.x, base.y, 40 * Z); rg.addColorStop(0, 'rgba(255,240,190,0.9)'); rg.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = rg; g.beginPath(); g.ellipse(base.x, base.y, 40 * Z, 16 * Z, 0, 0, 7); g.fill(); }
  g.restore(); }
