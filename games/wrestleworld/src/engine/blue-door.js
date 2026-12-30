// Classic Blue Steel Cage door placement (owner 2026-12-30, second correction): the door is built into the panel right beside
// the CORNER post where the steel ring steps stand (the left steps, on the front-left side of the ring as the camera sees it),
// so a wrestler going out the door comes out straight onto the steps. Blue cage only; the standard steel cage keeps its door in
// the middle of the front side. Pure geometry shared by the engine (escape point / approach) and the renderer (door frame).
import { RING_Z } from './ring.js';
export const BLUE_CAGE = { panelsPerSide: 2, openingsAcross: 11, rows: 8, doorOpenings: 4, doorTop: 0.78, jointHalf: 0.36 };
/** the cage wall stands on the apron this far out from the rope line (same inset the cage renderers use) */
export const CAGE_INSET = 0.05;
/** steel ring steps, exactly as render.js placeProps() puts them: pick -1 = the left steps (front-left side, by the screen-left
 * corner), +1 = the right steps (front-right side). Returns the edge, its corner vertex and the steps' centre/size. */
export function ringStepsSpot(R, pick = -1) {
  const d = pick < 0 ? { x: 0, y: 1 } : { x: 1, y: 0 }; let s = R.edges[0]; for (const q of R.edges) if (q.n.x * d.x + q.n.y * d.y > s.n.x * d.x + s.n.y * d.y) s = q;
  const ca = (s.a.x - s.a.y) * pick > (s.b.x - s.b.y) * pick ? s.a : s.b, cb = ca === s.a ? s.b : s.a; const L = Math.hypot(cb.x - ca.x, cb.y - ca.y); const tx = (cb.x - ca.x) / L, ty = (cb.y - ca.y) / L;
  const D = 1.4, u0 = 1.15, off = R.apronW + D / 2 + 0.04;
  return { e: s, corner: ca === s.a ? 'a' : 'b', cv: ca, t: { x: tx, y: ty }, n: s.n, x: ca.x + tx * u0 + s.n.x * off, y: ca.y + ty * u0 + s.n.y * off, u0, W: 1.3, D };
}
/** Layout of one side of the blue cage along its length L (world units along the apron line, t = 0 at the side's first corner post).
 * doorCorner: null (no door), 'lo' (door beside the corner post at t = 0) or 'hi' (beside the one at t = L).
 * Every side is the same: two equal panels of 11 openings, joined in the middle by the 3-post joint (end post, centre post, end post).
 * The door = the four openings of the corner panel nearest that corner post; the corner post is its latch post, a jamb on the
 * other side carries the hinges. Returns { s, L, seam, posts:[{t,kind}], panels:[{t0,t1,openings,bars}], door:{t0,t1,hinge,latch,c,top}|null }. */
export function blueCageSide(L, doorCorner = null) {
  const C = BLUE_CAGE, N = C.openingsAcross, D = C.doorOpenings;
  const s = L / (2 * N + 2 * C.jointHalf), j = C.jointHalf * s, seam = L / 2;
  const panels = [];
  const panel = (t0, t1, n) => { const bars = []; for (let k = 1; k < n; k++) bars.push(t0 + (t1 - t0) * k / n); panels.push({ t0, t1, openings: n, bars }); };
  panel(0, seam - j, N); panel(seam + j, L, N);
  const ps = (seam - j) / N; let door = null;
  if (doorCorner === 'lo') door = { t0: 0, t1: D * ps, latch: 0, hinge: D * ps };
  else if (doorCorner === 'hi') door = { t0: L - D * ps, t1: L, latch: L, hinge: L - D * ps };
  if (door) { door.c = (door.t0 + door.t1) / 2; door.top = C.doorTop; }
  const posts = [{ t: 0, kind: 'corner' }, { t: seam - j, kind: 'joint' }, { t: seam, kind: 'centre' }, { t: seam + j, kind: 'joint' }, { t: L, kind: 'corner' }];
  return { s, L, seam, posts, panels, door };
}
/** The blue cage's door for ring R (single ring): the side and corner of the left steel steps. Returns the match door fields:
 * e (edge), corner ('a'|'b' = which end of e), x,y (door centre on the rope line = escape point / approach), w (door width),
 * side ({ i, L, doorCorner } for the renderer), steps (the steps spot) and exit (the walk down the steps: apron edge in the doorway,
 * then the three treads and the floor at the foot of the steps). */
export function blueDoorGeo(R, stepsOn = true) {
  const st = ringStepsSpot(R, -1), e = st.e, i = R.edges.indexOf(e); const ap = R.offset(R.apronW - CAGE_INSET);
  const a = ap[i], b = ap[(i + 1) % ap.length], L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
  const doorCorner = st.corner === 'a' ? 'lo' : 'hi'; const S = blueCageSide(L, doorCorner), dr = S.door;
  const io = R.apronW - CAGE_INSET; const onRope = t => ({ x: a.x + ux * t - e.n.x * io, y: a.y + uy * t - e.n.y * io });
  const c = onRope(dr.c); const n = e.n;
  // the walk out: through the doorway to the apron edge, then down the steps (each tread at the steps' own heights) to the floor
  const lip = { x: c.x + n.x * R.apronW, y: c.y + n.y * R.apronW };
  let path;
  if (stepsOn) { const tz = [0.86, 0.58, 0.3], D = st.D; path = [{ x: lip.x, y: lip.y, z: RING_Z }];
    // tread k centre (k = 0 nearest the apron) at the steps' u along the side, toward the doorway side of the steps when it overlaps
    const cu = ((c.x - st.cv.x) * st.t.x + (c.y - st.cv.y) * st.t.y); const u = Math.max(st.u0 - st.W / 2 + 0.3, Math.min(st.u0 + st.W / 2 - 0.3, cu));
    for (let k = 0; k < 3; k++) { const v = R.apronW + 0.04 + D * (k + 0.5) / 3; path.push({ x: st.cv.x + st.t.x * u + n.x * v, y: st.cv.y + st.t.y * u + n.y * v, z: RING_Z * tz[k] }); }
    const v = R.apronW + 0.04 + D + 0.45; path.push({ x: st.cv.x + st.t.x * u + n.x * v, y: st.cv.y + st.t.y * u + n.y * v, z: 0 }); }
  else path = [{ x: lip.x, y: lip.y, z: RING_Z }, { x: c.x + n.x * (R.apronW + 0.9), y: c.y + n.y * (R.apronW + 0.9), z: 0 }];
  return { e, corner: st.corner, x: c.x, y: c.y, w: dr.t1 - dr.t0, side: { i, L, doorCorner }, steps: st, exit: path };
}
