import * as THREE from 'three';

export type V3 = [number, number, number];

/** Accumulates triangles with world-space UVs and vertex colours, then emits one BufferGeometry. */
export class Batch {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];
  constructor(public uvScale = 3) {}

  quad(a: V3, b: V3, c: V3, d: V3, color: THREE.Color = WHITE, uvScale = this.uvScale, uvs?: [number, number][]) {
    const base = this.pos.length / 3;
    const e1 = sub(b, a), e2 = sub(d, a);
    const n = norm(cross(e1, e2));
    const right = norm(e1), up = norm(e2);
    for (const [i, p] of [a, b, c, d].entries()) {
      this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
      if (uvs) this.uv.push(uvs[i][0], uvs[i][1]);
      else this.uv.push(dot(p, right) / uvScale, dot(p, up) / uvScale);
      this.col.push(color.r, color.g, color.b);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** Axis box rotated about Y. skip: faces to omit ('px','nx','py','ny','pz','nz'). */
  box(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, rot = 0, color: THREE.Color = WHITE, skip = '', uvScale = this.uvScale) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const P = (x: number, y: number, z: number): V3 => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
    if (!skip.includes('pz')) this.quad(P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz), color, uvScale);
    if (!skip.includes('nz')) this.quad(P(hx, -hy, -hz), P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz), color, uvScale);
    if (!skip.includes('px')) this.quad(P(hx, -hy, hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(hx, hy, hz), color, uvScale);
    if (!skip.includes('nx')) this.quad(P(-hx, -hy, -hz), P(-hx, -hy, hz), P(-hx, hy, hz), P(-hx, hy, -hz), color, uvScale);
    if (!skip.includes('py')) this.quad(P(-hx, hy, hz), P(hx, hy, hz), P(hx, hy, -hz), P(-hx, hy, -hz), color, uvScale);
    if (!skip.includes('ny')) this.quad(P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, -hy, hz), P(-hx, -hy, hz), color, uvScale);
  }

  /** Box from min/max corners (axis aligned). */
  aabb(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: THREE.Color = WHITE, skip = '', uvScale = this.uvScale) {
    this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, 0, color, skip, uvScale);
  }

  get empty() { return this.idx.length === 0; }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx.length > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

export const WHITE = new THREE.Color(1, 1, 1);
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next: f, range: (lo: number, hi: number) => lo + (hi - lo) * f(), int: (lo: number, hi: number) => Math.floor(lo + (hi - lo + 1) * f()), pick: <T>(arr: T[]) => arr[Math.floor(f() * arr.length)], chance: (p: number) => f() < p };
}
