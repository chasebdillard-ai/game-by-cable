// Keyframe sampling for move animations.
import { getPose, mixPose } from '../render/sprite.js';
import { ease } from './util.js';
export function resolve(frames) {
  if (frames._res) return frames._res; let pa = 'stance', pd = 'lockD', dx = 12, dy = 0, ax = 0, ay = 0, af = 1, df = -1;
  const out = frames.map(f => { if (f.a) pa = f.a; if (f.d) pd = f.d; if (f.dx !== undefined) dx = f.dx; if (f.dy !== undefined) dy = f.dy; if (f.ax !== undefined) ax = f.ax; if (f.ay !== undefined) ay = f.ay; if (f.af !== undefined) af = f.af; if (f.df !== undefined) df = f.df;
    return { t: f.t, a: getPose(pa), d: getPose(pd), dx, dy, ax, ay, af, df, dName: typeof pd === 'string' ? pd : pd.$ }; });
  frames._res = out; return out;
}
/** `hits` (pair moves only, enhancement sprint #7 2027-01-02): contact-aware timing instead of one ease-in-out for every segment —
 *  - a segment that ENDS on a hit with the receiver coming down (slams, suplexes, powerbombs, DDTs) accelerates into the mat
 *    (ease-in, like gravity) instead of slowing down just before the impact, so the body, the thud and the ring shake land together;
 *  - a LIFT segment (receiver rising ≥ 14 px: suplex, powerbomb, fireman's carry) hoists first and swings over after (height eases
 *    out, the sideways move eases in late), an arc instead of the receiver sliding diagonally into the carry position. */
export function sample(frames, t, hits) {
  const R = resolve(frames); if (t <= R[0].t) return R[0]; const last = R[R.length - 1]; if (t >= last.t) return last;
  let i = 0; while (i < R.length - 1 && R[i + 1].t < t) i++; const A = R[i], B = R[i + 1]; const u = (t - A.t) / Math.max(1e-4, B.t - A.t); let k = ease(u), kx = k, ky = k;
  if (hits) { const rise = B.dy - A.dy;
    if (rise < -6 && hits.some(h => Math.abs(h - B.t) < 0.02)) { k = kx = ky = u * u; } // falling onto a hit: accelerate into the impact
    else if (rise >= 14) { ky = 1 - (1 - u) * (1 - u); const v = Math.min(1, Math.max(0, (u - 0.15) / 0.85)); kx = v * v * (3 - 2 * v); } } // lift: up first, then over
  return { a: mixPose(A.a, B.a, k), d: mixPose(A.d, B.d, k), dx: A.dx + (B.dx - A.dx) * kx, dy: A.dy + (B.dy - A.dy) * ky, ax: A.ax + (B.ax - A.ax) * kx, ay: A.ay + (B.ay - A.ay) * ky, af: A.af, df: A.df, dName: k > 0.5 ? B.dName : A.dName };
}
