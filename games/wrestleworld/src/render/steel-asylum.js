// Steel Asylum (match type 'asylum', owner 2026-12-30) — drawn to the owner's reference photos (never committed).
// What the photos show, and what this draws:
//  • an ALL-RED structure (bright fire-engine red, glossy: highlights on the lit faces, darker red in shadow) — no other colour.
//  • six walls standing on the edge of the apron all round the six-sided ring, square steel tubes in a grid with BIG openings
//    (not mesh): 16 openings across each wall and 12 tall, the openings a little taller than wide; the uprights alternate heavy
//    and lighter; heavy corner posts; a thick top rail and a bottom rail on the apron. No door — the only way out is the dome.
//  • the dome sits on top of the walls: its thick rim rides just above the top rail and reaches OUT past the walls on every side
//    (the overhang), a rounded hexagon; short struts tie the rim to the top rail. From the rim the dome rises as a low cap:
//    6 heavy hip ribs from the corners, 7 lighter ribs in each section (48 at the rim; most stop short so the cells stay big),
//    5 rings, and a thick ring round the open HOLE in the middle.
//  • diagonal brace legs from the cage corners down to the floor, and rigging chains holding the dome from above.
// Draw passes: 'back' = back walls + the back-facing strip of the dome rim, painted right after the ring platform (before the
// back-apron sprites, so a man climbing the back wall stands in front of it and the back ropes still cross in front of him);
// 'front' = front walls + the whole visible dome cap (the camera looks down onto it, so men hanging inside are seen through the
// bars) + front braces + chains, painted where the steel cage's front pass goes (after the front ropes/posts/apron sprites —
// the front-post order from ec6aa3f is untouched). Front walls and the dome stay see-through.
import { RING_Z, KY } from '../engine/ring.js';
import { ASYLUM, asyGeo, ASY_STATES } from '../engine/asylum.js';

export const ASYLUM_RED = { bar: '#c8141c', lit: '#ff5a55', hi: '#ffb0a8', dk: '#7c0810', mid: '#a80f17' };
const out = { walls: [], ribs: 0, rings: 0, hole: false };
/** last drawn layout (tests read it through Renderer.asyDrawn) */
export function asyLayout() { return out; }

/** the opening layout of one wall of length L: positions (world units along the wall) of every upright and whether it is heavy */
export function asyWallLayout(L) { const N = ASYLUM.across, ups = []; for (let k = 1; k < N; k++) ups.push({ t: L * k / N, heavy: k % 2 === 0 }); return { L, openings: N, rows: ASYLUM.rows, uprights: ups }; }

export function drawAsylum(r, pass) {
  const g = r.g, m = r.m, R = m.ring, G = asyGeo(R), A = ASYLUM, C = ASYLUM_RED, front = pass === 'front';
  const ap = R.offset(R.apronW - 0.05), H = A.wallH, top = G.top(), rimZ = top + A.rimLift;
  const P = (x, y, z) => r.P(x, y, z);
  const line = (p, q, w, c, a) => { if (a != null) g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); };
  const vbar = (p0, p1, w, c, lit) => { const x = p1.x - w / 2, y0 = Math.min(p0.y, p1.y), hh = Math.abs(p0.y - p1.y); g.fillStyle = c; g.fillRect(x, y0, w, hh); if (lit) { g.fillStyle = lit; g.fillRect(x, y0, Math.max(0.45, w * 0.4), hh); } };
  if (pass === 'back') { out.walls = []; out.ribs = 0; out.rings = 0; out.hole = false; }
  g.save(); g.lineCap = 'butt'; g.lineJoin = 'round';
  // ---- braces: from each cage corner at apron level out and down to the floor
  R.verts.forEach((v, i) => { const d = R.cornerDir(i), a = ap[i]; const isFront = d.x + d.y > 0.05; if (isFront !== front) return;
    const f = { x: a.x + d.x * 1.75, y: a.y + d.y * 1.75 }; g.globalAlpha = 1; line(P(a.x, a.y, RING_Z + 14), P(f.x, f.y, 0), 1.6, C.mid); line(P(a.x, a.y, RING_Z + 14), P(f.x, f.y, 0), 0.5, C.lit);
    g.fillStyle = C.dk; const fp = P(f.x, f.y, 0); g.fillRect(fp.x - 1.5, fp.y - 0.5, 3, 1.2); });
  // ---- walls
  R.edges.forEach((e, i) => { if (e.front !== front) return; const a = ap[i], b = ap[(i + 1) % ap.length], L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    const at = (t, h) => P(a.x + ux * t, a.y + uy * t, RING_Z + h); const lay = asyWallLayout(L); out.walls.push({ edge: i, front, openings: lay.openings, rows: lay.rows, heavy: lay.uprights.filter(u => u.heavy).length });
    const alpha = front ? 0.62 : 0.95;
    // rungs (11 between the bottom rail and the top rail)
    for (let k = 1; k < A.rows; k++) { const h = H * k / A.rows; line(at(0, h), at(L, h), 0.95, C.bar, alpha); }
    // uprights: heavy / light alternating
    for (const u of lay.uprights) { g.globalAlpha = alpha; vbar(at(u.t, 0), at(u.t, H), u.heavy ? 1.45 : 1.0, C.bar, u.heavy ? C.lit : null); }
    // corner posts (heavier), top rail, bottom rail
    g.globalAlpha = front ? 0.8 : 1; vbar(at(0, 0), at(0, H + 1), 2, C.dk, C.lit); vbar(at(L, 0), at(L, H + 1), 2, C.dk, C.lit);
    line(at(0, H), at(L, H), 2.2, C.bar, front ? 0.85 : 1); line(at(0, H + 0.9), at(L, H + 0.9), 0.6, C.lit);
    line(at(0, 0.8), at(L, 0.8), 1.6, C.bar, front ? 0.8 : 1); line(at(0, 0.2), at(L, 0.2), 0.6, C.dk);
    // struts from the top rail up/out to the overhanging rim, at every heavy upright and the corners
    g.globalAlpha = front ? 0.75 : 0.95; const th0 = Math.atan2(e.n.y, e.n.x);
    for (const t of [0, ...lay.uprights.filter(u => u.heavy).map(u => u.t), L]) { const x = a.x + ux * t, y = a.y + uy * t, th = Math.atan2(y - G.c.y, x - G.c.x), rr = G.rimR(th); line(P(x, y, top + 0.5), P(G.c.x + Math.cos(th) * rr, G.c.y + Math.sin(th) * rr, rimZ), 0.9, C.mid); }
  });
  // ---- dome: ribs, rings, rim and the hole, split into back/front by which way each piece faces the camera
  const faceDot = (th, rr) => { const R0 = G.rimR(th), s = 2 * A.rise * rr / (R0 * R0); return s * (Math.cos(th) + Math.sin(th)) + 2 * KY; };
  const isFrontSeg = (th, rr, rim) => rim ? (Math.cos(th) + Math.sin(th)) > -0.02 || faceDot(th, rr) > 0 : faceDot(th, rr) >= 0;
  const domeP = (th, rr) => P(G.c.x + Math.cos(th) * rr, G.c.y + Math.sin(th) * rr, G.domeZ(th, rr));
  const shade = (th, rr) => { const k = faceDot(th, rr) / (2 * KY + 8); return k > 1.05 ? C.lit : k > 0.75 ? C.bar : C.mid; };
  const aDome = front ? 0.86 : 0.95;
  // ribs: radial, from the rim inward to the ring where each stops
  const verts = R.verts.map(v => Math.atan2(v.y - G.c.y, v.x - G.c.x)); const nS = A.minorPerSector + 1;
  const span = Math.PI * 2 / verts.length; const ribs = []; for (let s = 0; s < verts.length; s++) { const a0 = verts[s];
    for (let k = 0; k < nS; k++) { const th = a0 + span * k / nS; const kind = k === 0 ? 'major' : k === nS / 2 ? 'long' : k % 2 === 0 ? 'mid' : 'short'; ribs.push({ th, kind }); } }
  for (const rb of ribs) { const R0 = G.rimR(rb.th); const stopU = rb.kind === 'major' || rb.kind === 'long' ? A.holeR / R0 : rb.kind === 'mid' ? A.rings[3] : A.rings[2];
    const w = rb.kind === 'major' ? 2.1 : 1.2, n = 10; for (let j = 0; j < n; j++) { const u0 = 1 - (1 - stopU) * j / n, u1 = 1 - (1 - stopU) * (j + 1) / n, r0 = u0 * R0, r1 = u1 * R0, rm = (r0 + r1) / 2;
      if (isFrontSeg(rb.th, rm, false) !== front) continue; g.globalAlpha = aDome; line(domeP(rb.th, r0), domeP(rb.th, r1), w, rb.kind === 'major' ? C.bar : shade(rb.th, rm));
      if (rb.kind === 'major') line(domeP(rb.th, r0), domeP(rb.th, r1), 0.45, C.hi, aDome * 0.8); }
    if (front) out.ribs++; }
  // rings (rounded-hexagon loops at fixed fractions of the rim radius) and the rim itself
  const loop = (fr, w, col, rim, hiCol) => { const n = 120; for (let j = 0; j < n; j++) { const t0 = j / n * Math.PI * 2, t1 = (j + 1) / n * Math.PI * 2, tm = (t0 + t1) / 2; const r0 = G.rimR(t0) * fr, r1 = G.rimR(t1) * fr, rm = G.rimR(tm) * fr;
      if (isFrontSeg(tm, rm, rim) !== front) continue; const p0 = domeP(t0, r0), p1 = domeP(t1, r1); g.globalAlpha = rim ? (front ? 0.92 : 1) : aDome; line(p0, p1, w, col || shade(tm, rm)); if (hiCol) line({ x: p0.x, y: p0.y - w * 0.35 }, { x: p1.x, y: p1.y - w * 0.35 }, 0.5, hiCol); } };
  for (const fr of A.rings) { loop(fr, 1.2, null, false); if (front) out.rings++; }
  loop(0.999, 2.9, C.bar, true, C.lit);
  // the hole: a thick ring, open in the middle
  if (front) { const n = 48; for (let j = 0; j < n; j++) { const t0 = j / n * Math.PI * 2, t1 = (j + 1) / n * Math.PI * 2; const p0 = domeP(t0, A.holeR), p1 = domeP(t1, A.holeR); g.globalAlpha = 1; line(p0, p1, 2.5, Math.sin((t0 + t1) / 2) < 0 ? C.mid : C.bar); }
    const hp = domeP(-Math.PI * 0.75, A.holeR); line(hp, { x: hp.x + 6, y: hp.y - 1 }, 0.6, C.hi, 0.9); out.hole = true;
    // rigging chains from the hip ribs up into the lights
    g.globalAlpha = 0.85; for (const th of verts) { const p = domeP(th, G.rimR(th) * 0.5), q = { x: p.x, y: p.y - 260 }; line(p, q, 0.8, '#3c3c44'); g.fillStyle = '#6c6c76'; for (let y = p.y - 3; y > q.y; y -= 3) g.fillRect(p.x - 0.5, y, 1, 1); }
    // a man coming out through the hole / standing on top: the part of him above the dome surface is drawn again over the bars
    // (the rest of him, still inside, was drawn with the ring sprites and shows through the dome)
    g.globalAlpha = 1; for (const w of m.all) { if (w.hidden || (w.state !== 'asyOut' && w.state !== 'asyTop')) continue; const s = domeP(w.asyTh, Math.max(A.holeR, Math.hypot(w.x - G.c.x, w.y - G.c.y)));
      g.save(); g.beginPath(); g.rect(s.x - 80, s.y - 200, 160, 200 + (w.state === 'asyTop' ? 2 : 0.5)); g.clip(); r.drawEnt({ k: 'w', w, x: w.x, y: w.y }); g.restore(); r.world(); } }
  g.restore();
}

/** camera for the Steel Asylum: frame a little higher than usual so the dome shows; when someone is up on the dome (or at the
 *  hole / out on top) centre on him so he and the dome are in shot; a man high on a wall keeps his head on screen */
export function asylumCam(r, tx, ty, OY) { const m = r.m; let y = ty - 16;
  const up = m.all.filter(w => !w.hidden && (w.state === 'asyDome' || w.state === 'asyOut' || w.state === 'asyTop'));
  if (up.length) { let Y = Infinity; for (const w of up) Y = Math.min(Y, r.P(w.x, w.y, w.z + 30).y); y = Math.min(y, Y - OY + 26); }
  const hi = m.all.filter(w => !w.hidden && w.state === 'asyWall' && w.z > RING_Z + 24);
  if (hi.length) { let Y = Infinity; for (const w of hi) Y = Math.min(Y, r.P(w.x, w.y, w.z + 60).y); y = Math.min(y, Y - OY + r.DHv / 2 - 20); }
  return { x: tx, y: Math.max(-300, y) }; }
