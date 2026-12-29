// Ring geometry: 4-sided or 6-sided rings as convex polygons in world units (1 unit ~ 1 m).
export const KX = 11, KY = 5.5;          // isometric projection
// mat height above the floor in screen px. A live binding: Match sets it from the arena's ringHeight ('tall' pro ring = 28,
// 'low' = the old 16) before anything is laid out, and every importer sees the new value (ES module live binding).
export let RING_Z = 28;
export const RING_HEIGHTS_PX = { tall: 28, low: 16 };
export function setRingHeight(h) { RING_Z = RING_HEIGHTS_PX[h] || RING_HEIGHTS_PX.tall; return RING_Z; }
export const ROPE_Z = [9, 17, 25];       // bottom / middle / top rope heights above the mat
export const POST_Z = 31;
export function iso(x, y) { return { x: (x - y) * KX, y: (x + y) * KY }; }

export class RingGeo {
  /** @param sides 4|6  @param cx,cy ring centre in world units (WarCage second ring)  @param base first edge index (unique rope ids across rings) */
  constructor(sides = 4, cx = 0, cy = 0, base = 0, idx = 0) {
    this.sides = sides === 6 ? 6 : 4; this.cx = cx; this.cy = cy; this.idx = idx;
    const v = [];
    if (this.sides === 4) { const H = 6; v.push([-H, -H], [H, -H], [H, H], [-H, H]); }
    else { const R = 7.1; for (let k = 0; k < 6; k++) { const a = (15 + 60 * k) * Math.PI / 180; v.push([Math.cos(a) * R, Math.sin(a) * R]); } }
    this.verts = v.map(([x, y]) => ({ x: x + cx, y: y + cy }));
    this.apronW = 0.95; this.floorW = 4.6;
    this.edges = this.verts.map((a, i) => {
      const b = this.verts[(i + 1) % this.verts.length];
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
      let n = { x: dy / len, y: -dx / len };
      const mx = (a.x + b.x) / 2 - cx, my = (a.y + b.y) / 2 - cy; if (n.x * mx + n.y * my < 0) n = { x: -n.x, y: -n.y };
      return { a, b, n, len, i: i + base, li: i, ring: idx, tx: dx / len, ty: dy / len, front: (n.x + n.y) > 0.05 };
    });
    this.apron = this.offset(this.apronW); this.floor = this.offset(this.floorW);
    // team corners: left-most and right-most on screen
    const sx = this.verts.map(p => p.x - p.y);
    this.apothem = Math.min(...this.edges.map(e => (e.a.x - cx) * e.n.x + (e.a.y - cy) * e.n.y));
    this.cornerA = sx.indexOf(Math.min(...sx)); this.cornerB = sx.indexOf(Math.max(...sx));
  }
  offset(d) { const { cx, cy } = this; return this.verts.map(p => { const X = p.x - cx, Y = p.y - cy, L = Math.hypot(X, Y); const k = (L + d / Math.cos(Math.PI / this.sides)) / L; return { x: cx + X * k, y: cy + Y * k }; }); }
  get rings() { return [this]; }
  ringAt() { return this; }
  /** unit vector from the ring centre toward corner i */
  cornerDir(i) { const v = this.verts[i]; const X = v.x - this.cx, Y = v.y - this.cy, L = Math.hypot(X, Y); return { x: X / L, y: Y / L }; }
  center() { return { x: this.cx, y: this.cy }; }
  /** ring post position: out at the true corner of the platform (just inside the apron corner), not on the rope line */
  postPos(i) { const v = this.verts[i], d = this.cornerDir(i), k = Math.max(0.3, this.apronW - 0.16) / Math.cos(Math.PI / this.sides); return { x: v.x + d.x * k, y: v.y + d.y * k }; }
  /** turnbuckle pad position: where the ropes meet, a little outside the rope corner */
  padPos(i, k = 0.14) { const v = this.verts[i], d = this.cornerDir(i); return { x: v.x + d.x * k, y: v.y + d.y * k }; }
  // signed distance to the rope line (>0 outside the ropes)
  sd(x, y) { let m = -1e9; for (const e of this.edges) { const d = (x - e.a.x) * e.n.x + (y - e.a.y) * e.n.y; if (d > m) m = d; } return m; }
  nearestEdge(x, y) { let best = null, m = -1e9; for (const e of this.edges) { const d = (x - e.a.x) * e.n.x + (y - e.a.y) * e.n.y; if (d > m) { m = d; best = e; } } return best; }
  inRing(x, y, margin = 0) { return this.sd(x, y) <= -margin; }
  area(x, y) { const d = this.sd(x, y); return d <= 0.02 ? 'ring' : d <= this.apronW ? 'apron' : 'floor'; }
  clampTo(x, y, maxSd) { // push point so that sd <= maxSd (iterate edges)
    for (let it = 0; it < 3; it++) for (const e of this.edges) { const d = (x - e.a.x) * e.n.x + (y - e.a.y) * e.n.y; if (d > maxSd) { x -= e.n.x * (d - maxSd); y -= e.n.y * (d - maxSd); } }
    return { x, y };
  }
  floorLimit() { return this.apronW + this.floorW - 0.5; }
  nearestCorner(x, y) { let bi = 0, bd = 1e9; this.verts.forEach((v, i) => { const d = Math.hypot(v.x - x, v.y - y); if (d < bd) { bd = d; bi = i; } }); return { i: bi, d: bd, v: this.verts[bi] }; }
  cornerInside(i, k = 0.75) { const v = this.verts[i], d = this.cornerDir(i); return { x: v.x - d.x * k, y: v.y - d.y * k }; }
  cornerApron(i, k = 0.55) { const v = this.verts[i], d = this.cornerDir(i); return { x: v.x + d.x * k, y: v.y + d.y * k }; }
  // apron spots for tag partners next to a corner
  apronSpots(ci, count) {
    const out = [], v = this.verts[ci], n = this.verts.length;
    const prev = this.verts[(ci - 1 + n) % n], next = this.verts[(ci + 1) % n];
    const eNext = this.edges[ci], ePrev = this.edges[(ci - 1 + n) % n];
    for (let k = 0; k < count; k++) {
      const useNext = k % 2 === 0, step = Math.floor(k / 2), e = useNext ? eNext : ePrev, other = useNext ? next : prev;
      const L = Math.hypot(other.x - v.x, other.y - v.y), along = 0.9 + step * 1.05;
      const px = v.x + (other.x - v.x) * along / L, py = v.y + (other.y - v.y) * along / L;
      out.push({ x: px + e.n.x * this.apronW * 0.6, y: py + e.n.y * this.apronW * 0.6 });
    }
    return out;
  }
  // which point of the floor is nearest the apron (for reaching under the ring)
  isRingside(x, y) { const d = this.sd(x, y); return d > this.apronW && d < this.apronW + 1.1; }
}

/** Offset of the second ring in a double-ring layout: rings sit edge to edge (aprons touching), second ring to the screen lower-right. */
export function doubleOffset(sides = 4) { const R = new RingGeo(sides); let best = null; for (const e of R.edges) if (!best || e.n.x - Math.abs(e.n.y) * 0.2 > best.n.x - Math.abs(best.n.y) * 0.2) best = e;
  const d = 2 * (R.apothem + R.apronW); return { dx: best.n.x * d, dy: best.n.y * d, n: best.n }; }

/** Generic convex polygon with the RingGeo bits the arena painters need (offset, edges with outward normals, apron/floor widths). Used for the floor/barricades/cage around a double ring. */
export class PolyGeo {
  constructor(verts, apronW = 0.95, floorW = 4.6) { this.verts = verts.map(p => ({ x: p.x, y: p.y })); this.apronW = apronW; this.floorW = floorW;
    const cx = this.verts.reduce((a, p) => a + p.x, 0) / this.verts.length, cy = this.verts.reduce((a, p) => a + p.y, 0) / this.verts.length; this.cx = cx; this.cy = cy;
    this.edges = this.verts.map((a, i) => { const b = this.verts[(i + 1) % this.verts.length]; const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy); let n = { x: dy / len, y: -dx / len };
      if (n.x * ((a.x + b.x) / 2 - cx) + n.y * ((a.y + b.y) / 2 - cy) < 0) n = { x: -n.x, y: -n.y }; return { a, b, n, len, i, tx: dx / len, ty: dy / len, front: (n.x + n.y) > 0.05 }; }); }
  /** miter offset of every edge by d */
  offset(d) { const n = this.edges.length; return this.edges.map((e, i) => { const p = this.edges[(i - 1 + n) % n]; // vertex i is shared by edge i-1 and edge i
      const m = { x: e.n.x + p.n.x, y: e.n.y + p.n.y }; const L = Math.hypot(m.x, m.y) || 1; const k = d / ((m.x / L) * e.n.x + (m.y / L) * e.n.y); return { x: e.a.x + m.x / L * k, y: e.a.y + m.y / L * k }; }); }
  sd(x, y) { let m = -1e9; for (const e of this.edges) { const d = (x - e.a.x) * e.n.x + (y - e.a.y) * e.n.y; if (d > m) m = d; } return m; }
}
export function hull(pts) { const p = pts.map(q => ({ x: q.x, y: q.y })).sort((a, b) => a.x - b.x || a.y - b.y); const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
  up.pop(); lo.pop(); return lo.concat(up); }

/**
 * Two rings side by side (WarCage). Same interface as RingGeo for the engine: area/sd/nearestEdge/clampTo use the ring
 * the point belongs to; verts/edges are the concatenation (vertex and edge indices are global). Edges that face the
 * other ring are flagged `inner` — walking through them climbs over into the other ring.
 */
export class MultiRing {
  constructor(sides = 4) { const o = doubleOffset(sides); this.off = o; this.sides = sides === 6 ? 6 : 4; this.multi = true;
    const A = new RingGeo(sides, 0, 0, 0, 0); const B = new RingGeo(sides, o.dx, o.dy, A.edges.length, 1); this.list = [A, B];
    this.verts = [...A.verts, ...B.verts]; this.vRing = [...A.verts.map(() => 0), ...B.verts.map(() => 1)]; this.vLocal = [...A.verts.map((_, i) => i), ...B.verts.map((_, i) => i)];
    this.edges = [...A.edges, ...B.edges]; for (const e of this.edges) { const other = this.list[1 - e.ring]; const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2; e.inner = other.sd(mx + e.n.x * (2 * A.apronW + 1), my + e.n.y * (2 * A.apronW + 1)) < 0; }
    this.apronW = A.apronW; this.floorW = A.floorW; this.apothem = A.apothem;
    const sx = this.verts.map(p => p.x - p.y); this.cornerA = sx.indexOf(Math.min(...sx)); this.cornerB = sx.indexOf(Math.max(...sx));
    this.outline = new PolyGeo(hull(this.verts)); this.apron = this.outline.offset(this.apronW); this.floor = this.outline.offset(this.apronW + this.floorW);
    this.cx = o.dx / 2; this.cy = o.dy / 2; }
  get rings() { return this.list; }
  ringAt(x, y) { return this.list[0].sd(x, y) <= this.list[1].sd(x, y) ? this.list[0] : this.list[1]; }
  sd(x, y) { return Math.min(this.list[0].sd(x, y), this.list[1].sd(x, y)); }
  nearestEdge(x, y) { return this.ringAt(x, y).nearestEdge(x, y); }
  inRing(x, y, margin = 0) { return this.sd(x, y) <= -margin; }
  area(x, y) { const d = this.sd(x, y); return d <= 0.02 ? 'ring' : d <= this.apronW ? 'apron' : 'floor'; }
  clampTo(x, y, maxSd) { return this.ringAt(x, y).clampTo(x, y, maxSd); }
  floorLimit() { return this.apronW + this.floorW - 0.5; }
  sub(i) { return { R: this.list[this.vRing[i]], li: this.vLocal[i] }; }
  nearestCorner(x, y) { let bi = 0, bd = 1e9; this.verts.forEach((v, i) => { const d = Math.hypot(v.x - x, v.y - y); if (d < bd) { bd = d; bi = i; } }); return { i: bi, d: bd, v: this.verts[bi] }; }
  cornerDir(i) { const s = this.sub(i); return s.R.cornerDir(s.li); }
  cornerInside(i, k) { const s = this.sub(i); return s.R.cornerInside(s.li, k); }
  cornerApron(i, k) { const s = this.sub(i); return s.R.cornerApron(s.li, k); }
  apronSpots(ci, count) { const s = this.sub(ci); return s.R.apronSpots(s.li, count); }
  isRingside(x, y) { const d = this.sd(x, y); return d > this.apronW && d < this.apronW + 1.1; }
  postPos(i) { const s = this.sub(i); return s.R.postPos(s.li); }
  padPos(i, k) { const s = this.sub(i); return s.R.padPos(s.li, k); }
  offset(d) { return this.outline.offset(d); }
  center() { return { x: this.cx, y: this.cy }; }
}
