// Ring geometry: 4-sided or 6-sided rings as convex polygons in world units (1 unit ~ 1 m).
export const KX = 11, KY = 5.5;          // isometric projection
export const RING_Z = 16;                // mat height above the floor in screen px
export const ROPE_Z = [9, 17, 25];       // bottom / middle / top rope heights above the mat
export const POST_Z = 31;
export function iso(x, y) { return { x: (x - y) * KX, y: (x + y) * KY }; }

export class RingGeo {
  constructor(sides = 4) {
    this.sides = sides === 6 ? 6 : 4;
    const v = [];
    if (this.sides === 4) { const H = 6; v.push([-H, -H], [H, -H], [H, H], [-H, H]); }
    else { const R = 7.1; for (let k = 0; k < 6; k++) { const a = (15 + 60 * k) * Math.PI / 180; v.push([Math.cos(a) * R, Math.sin(a) * R]); } }
    this.verts = v.map(([x, y]) => ({ x, y }));
    this.apronW = 0.95; this.floorW = 4.6;
    this.edges = this.verts.map((a, i) => {
      const b = this.verts[(i + 1) % this.verts.length];
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
      let n = { x: dy / len, y: -dx / len };
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (n.x * mx + n.y * my < 0) n = { x: -n.x, y: -n.y };
      return { a, b, n, len, i, tx: dx / len, ty: dy / len, front: (n.x + n.y) > 0.05 };
    });
    this.apron = this.offset(this.apronW); this.floor = this.offset(this.floorW);
    // team corners: left-most and right-most on screen
    const sx = this.verts.map(p => p.x - p.y);
    this.cornerA = sx.indexOf(Math.min(...sx)); this.cornerB = sx.indexOf(Math.max(...sx));
  }
  offset(d) { return this.verts.map(p => { const L = Math.hypot(p.x, p.y); const k = (L + d / Math.cos(Math.PI / this.sides)) / L; return { x: p.x * k, y: p.y * k }; }); }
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
  cornerInside(i, k = 0.75) { const v = this.verts[i]; const L = Math.hypot(v.x, v.y); return { x: v.x * (1 - k / L), y: v.y * (1 - k / L) }; }
  cornerApron(i, k = 0.55) { const v = this.verts[i]; const L = Math.hypot(v.x, v.y); return { x: v.x * (1 + k / L), y: v.y * (1 + k / L) }; }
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
