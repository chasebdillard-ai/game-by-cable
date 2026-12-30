// Reaper's Room drawing (cage style 'reaper'; engine + what the photos show: engine/reapers-room.js).
// The owner's photos (never committed) show: a tall round wall of galvanized chain-link (light silver-grey, fine diamond mesh
// that reads as a pale veil over the crowd) standing on the arena floor; a plain silver pipe along the bottom; 12 silver posts
// (30° bays) with a thin seam upright midway in each bay; a silver-white square box truss (four chords, zig-zag lattice on
// every face, struts) ringing the top edge; thin rigging cables from the truss straight up into the roof; a double door
// (one bay split by a centre stile). Drawn in world space like the Chamber: the far half before everything (render.js draw,
// before the far floor entities), the near half after the near floor entities, mostly see-through so the fight stays visible.
// Both halves are painted once into static layers (rebuilt when the zoom changes); only the door is drawn every frame.
import { REAPER } from '../engine/reapers-room.js';
const TAU = Math.PI * 2, SEG = 72;
const SILVER = '#d9dee4', SILVER_D = '#8e969f', SILVER_L = '#f4f6f8', PIPE = '#c4cad1';
const isFrontA = a => Math.cos(a) + Math.sin(a) > 0; // outward normal toward the camera (+x+y) = the near half
function line(g, a, b, col, w) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
/** diamond chain-link in a wall quad: a0,a1 at the bottom, b0,b1 at the top; nu diamonds across, nv up (two families of
 * parallel diagonals, slope = diamond width / height, clipped to the quad) */
function chain(g, a0, a1, b0, b1, nu, nv) { const at = (u, v) => ({ x: a0.x + (a1.x - a0.x) * u + (b0.x + (b1.x - b0.x) * u - a0.x - (a1.x - a0.x) * u) * v, y: a0.y + (a1.y - a0.y) * u + (b0.y + (b1.y - b0.y) * u - a0.y - (a1.y - a0.y) * u) * v });
  const w = 1 / nu, k = nv / nu; g.beginPath();
  for (const s of [1, -1]) for (let i = s > 0 ? -nv : 0; i <= (s > 0 ? nu : nu + nv); i++) { const c = i * w; // u = c + s * k * v
    let v0 = 0, v1 = 1; const uAt = v => c + s * k * v; // clip to 0 <= u <= 1
    if (s > 0) { v0 = Math.max(v0, -c / k); v1 = Math.min(v1, (1 - c) / k); } else { v0 = Math.max(v0, (c - 1) / k); v1 = Math.min(v1, c / k); }
    if (v1 - v0 < 1e-6) continue; const p = at(uAt(v0), v0), q = at(uAt(v1), v1); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); }
  g.stroke(); }

/** paint one half of the wall (front=false: the far half, its inside face; front=true: the near half, its outside face) */
function paintHalf(r, g, L, front) { const P = r.P.bind(r), Rw = L.Rw, H = REAPER.wallH, TH = REAPER.trussH, tw = REAPER.trussW / 2;
  const pt = (a, rad, z) => P(Math.cos(a) * rad, Math.sin(a) * rad, z);
  const segs = []; for (let i = 0; i < SEG; i++) { const a0 = L.doorA + L.bay / 2 + i / SEG * TAU, a1 = a0 + TAU / SEG; if (isFrontA((a0 + a1) / 2) === front) segs.push([a0, a1]); }
  const inDoor = a => { const d = Math.atan2(Math.sin(a - L.doorA), Math.cos(a - L.doorA)); return Math.abs(d) < L.bay / 2 - 1e-6; };
  g.save(); g.lineCap = 'butt';
  // rigging cables: from the truss straight up into the roof (thin, catching a little light)
  g.globalAlpha = front ? 0.32 : 0.55; for (const a of L.posts) { if (isFrontA(a) !== front) continue; const p = pt(a, Rw, H + TH); line(g, p, { x: p.x, y: -40 }, '#9aa2ac', 0.6); }
  // the mesh: a pale veil + fine diamond chain-link, bay by bay
  for (const [a0, a1] of segs) { if (front && inDoor((a0 + a1) / 2)) continue; const A0 = pt(a0, Rw, 0), A1 = pt(a1, Rw, 0), B0 = pt(a0, Rw, H), B1 = pt(a1, Rw, H);
    g.globalAlpha = 1; g.fillStyle = front ? 'rgba(200,206,214,0.13)' : 'rgba(176,184,194,0.28)'; g.beginPath(); g.moveTo(A0.x, A0.y); g.lineTo(A1.x, A1.y); g.lineTo(B1.x, B1.y); g.lineTo(B0.x, B0.y); g.closePath(); g.fill();
    g.globalAlpha = front ? 0.25 : 0.4; g.strokeStyle = front ? '#cfd5dc' : '#aeb6c0'; g.lineWidth = 0.4; chain(g, A0, A1, B0, B1, 3, 30); }
  // bottom pipe on the floor + a thin rail under the truss
  g.globalAlpha = front ? 0.75 : 0.9; for (const [a0, a1] of segs) { if (front && inDoor((a0 + a1) / 2)) continue; line(g, pt(a0, Rw, 1.4), pt(a1, Rw, 1.4), PIPE, 1.5); line(g, pt(a0, Rw, 0.4), pt(a1, Rw, 0.4), SILVER_D, 0.6); }
  // seam uprights (thin) and the 12 posts (silver tubes, lit edge + shaded edge)
  g.globalAlpha = front ? 0.45 : 0.6; for (const a of L.seams) { if (isFrontA(a) !== front) continue; const p = pt(a, Rw, 0), q = pt(a, Rw, H); g.fillStyle = PIPE; g.fillRect(Math.round(p.x), Math.round(q.y), 1, Math.round(p.y - q.y)); }
  g.globalAlpha = front ? 0.62 : 0.95; for (const a of L.posts) { if (isFrontA(a) !== front) continue; const p = pt(a, Rw, 0), q = pt(a, Rw, H); const x = Math.round(p.x) - 1, y = Math.round(q.y), h = Math.round(p.y - q.y); g.fillStyle = SILVER; g.fillRect(x, y, 2, h); g.fillStyle = SILVER_D; g.fillRect(x + 1, y, 1, h); g.fillStyle = SILVER_L; g.fillRect(x, y, 1, h); }
  // the box truss: 4 chords; lattice on the face we see (inside face for the far half, outside face for the near half) and on top
  const fr = front ? Rw + tw : Rw - tw, ba = front ? Rw - tw : Rw + tw; g.globalAlpha = front ? 0.5 : 1;
  for (const [a0, a1] of segs) { const am = (a0 + a1) / 2;
    // top face lattice (zig-zag between inner and outer top chords) + far chords first so the near face overlaps them
    line(g, pt(a0, ba, H + TH), pt(a1, ba, H + TH), SILVER, 1.4); line(g, pt(a0, ba, H), pt(a1, ba, H), SILVER_D, 1);
    line(g, pt(a0, fr, H + TH), pt(am, ba, H + TH), SILVER, 0.7); line(g, pt(am, ba, H + TH), pt(a1, fr, H + TH), SILVER, 0.7);
    // visible face: struts at the segment ends, zig-zag diagonals, chords
    g.globalAlpha = front ? 0.55 : 1; // near truss crosses over the ring: see-through enough that the wrestlers stay visible
    line(g, pt(a0, fr, H), pt(a0, fr, H + TH), SILVER, 0.9); line(g, pt(a0, fr, H + 0.6), pt(am, fr, H + TH - 0.6), SILVER, 1); line(g, pt(am, fr, H + TH - 0.6), pt(a1, fr, H + 0.6), SILVER, 1);
    line(g, pt(a0, fr, H + TH), pt(a1, fr, H + TH), SILVER_L, 2.4); line(g, pt(a0, fr, H + TH - 1), pt(a1, fr, H + TH - 1), SILVER_D, 0.6); line(g, pt(a0, fr, H), pt(a1, fr, H), SILVER, 2.4); line(g, pt(a0, fr, H - 1.1), pt(a1, fr, H - 1.1), SILVER_D, 0.6); }
  g.restore(); }

function layers(r, L) { const key = r.ZM + '|' + L.Rw + '|' + L.doorA; if (r._rr && r._rr.key === key && r._rr.m === r.m) return r._rr;
  const [bc, bg] = r.mk(), [fc, fg] = r.mk(); paintHalf(r, bg, L, false); paintHalf(r, fg, L, true); r._rr = { key, m: r.m, back: bc, front: fc }; return r._rr; }

/** the double door: one bay split by a centre stile; both leaves swing OUT on hinges at the bay's posts (escape: Door only) */
function drawDoor(r, L) { const g = r.g, P = r.P.bind(r), Rw = L.Rw, H = REAPER.wallH, DH = H * 0.8; const d = r.m.door, op = d && d.reaper ? Math.max(0, Math.min(1, d.open || 0)) : 0;
  const pt = (a, rad, z) => P(Math.cos(a) * rad, Math.sin(a) * rad, z), W = (a, rad) => ({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
  const hA = W(L.door.a0, Rw), hB = W(L.door.a1, Rw), c = W(L.doorA, Rw), n = { x: Math.cos(L.doorA), y: Math.sin(L.doorA) };
  g.save(); g.lineCap = 'butt';
  // fixed mesh above the door header, the header, the frame posts
  const A0 = pt(L.door.a0, Rw, DH), A1 = pt(L.door.a1, Rw, DH), B0 = pt(L.door.a0, Rw, H), B1 = pt(L.door.a1, Rw, H);
  g.fillStyle = 'rgba(200,206,214,0.10)'; g.beginPath(); g.moveTo(A0.x, A0.y); g.lineTo(A1.x, A1.y); g.lineTo(B1.x, B1.y); g.lineTo(B0.x, B0.y); g.closePath(); g.fill(); g.globalAlpha = 0.2; g.strokeStyle = '#cfd5dc'; g.lineWidth = 0.4; chain(g, A0, A1, B0, B1, 6, 5);
  g.globalAlpha = 0.85; line(g, A0, A1, SILVER, 1.4); line(g, { x: A0.x, y: A0.y - 0.7 }, { x: A1.x, y: A1.y - 0.7 }, SILVER_L, 0.5);
  // two leaves (hinge at each bay post, meeting at the centre stile), swung out by up to ~100°
  const th = op * 1.75; const leafW = Math.hypot(c.x - hA.x, c.y - hA.y);
  for (const h of [hA, hB]) { const tx = (c.x - h.x) / leafW, ty = (c.y - h.y) / leafW;
    const ex = h.x + (tx * Math.cos(th) + n.x * Math.sin(th)) * leafW, ey = h.y + (ty * Math.cos(th) + n.y * Math.sin(th)) * leafW;
    const p0 = P(h.x, h.y, 1), p1 = P(ex, ey, 1), q0 = P(h.x, h.y, DH - 1.5), q1 = P(ex, ey, DH - 1.5);
    g.globalAlpha = 1; g.fillStyle = 'rgba(200,206,214,0.12)'; g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.lineTo(q1.x, q1.y); g.lineTo(q0.x, q0.y); g.closePath(); g.fill();
    g.globalAlpha = 0.22; g.strokeStyle = '#cfd5dc'; g.lineWidth = 0.4; chain(g, p0, p1, q0, q1, 3, 20);
    g.globalAlpha = 0.9; g.strokeStyle = SILVER; g.lineWidth = 1.1; g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.lineTo(q1.x, q1.y); g.lineTo(q0.x, q0.y); g.closePath(); g.stroke();
    line(g, P(h.x, h.y, DH * 0.5), P(ex, ey, DH * 0.5), SILVER_D, 0.6); }
  // latch on the centre stile + the bay's posts drawn over the leaves' hinge edges
  g.globalAlpha = 0.9; for (const a of [L.door.a0, L.door.a1]) { const p = pt(a, Rw, 0), q = pt(a, Rw, H); const x = Math.round(p.x) - 1, y = Math.round(q.y), hh = Math.round(p.y - q.y); g.fillStyle = SILVER; g.fillRect(x, y, 2, hh); g.fillStyle = SILVER_D; g.fillRect(x + 1, y, 1, hh); }
  if (op < 0.05) { const l = pt(L.doorA, Rw + 0.05, DH * 0.48); g.fillStyle = '#e8ecef'; g.fillRect(Math.round(l.x) - 1, Math.round(l.y), 2, 2); }
  g.restore(); }

/** render.js draw(): front=false before the far floor entities, front=true after the near ones */
export function drawReaper(r, front) { const L = r.m.rr; if (!L) return; const Ls = layers(r, L); const g = r.g;
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(front ? Ls.front : Ls.back, r.ox, r.oy); r.world();
  if (front) { drawDoor(r, L); r.world(); } }
/** for tests: the layers exist and how many posts/seams each half shows */
export function reaperDrawInfo(r) { const L = r.m && r.m.rr; if (!L) return null; return { Rw: L.Rw, posts: L.posts.length, seams: L.seams.length, front: L.posts.filter(isFrontA).length, back: L.posts.filter(a => !isFrontA(a)).length, layers: !!r._rr }; }
