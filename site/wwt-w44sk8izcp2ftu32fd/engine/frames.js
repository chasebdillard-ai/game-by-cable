// Keyframe sampling for move animations.
import { getPose, mixPose } from '../render/sprite.js';
import { ease } from './util.js';
export function resolve(frames) {
  if (frames._res) return frames._res; let pa = 'stance', pd = 'lockD', dx = 12, dy = 0, ax = 0, ay = 0, af = 1, df = -1;
  const out = frames.map(f => { if (f.a) pa = f.a; if (f.d) pd = f.d; if (f.dx !== undefined) dx = f.dx; if (f.dy !== undefined) dy = f.dy; if (f.ax !== undefined) ax = f.ax; if (f.ay !== undefined) ay = f.ay; if (f.af !== undefined) af = f.af; if (f.df !== undefined) df = f.df;
    return { t: f.t, a: getPose(pa), d: getPose(pd), dx, dy, ax, ay, af, df, dName: typeof pd === 'string' ? pd : pd.$ }; });
  frames._res = out; return out;
}
export function sample(frames, t) {
  const R = resolve(frames); if (t <= R[0].t) return R[0]; const last = R[R.length - 1]; if (t >= last.t) return last;
  let i = 0; while (i < R.length - 1 && R[i + 1].t < t) i++; const A = R[i], B = R[i + 1]; const k = ease((t - A.t) / Math.max(1e-4, B.t - A.t));
  return { a: mixPose(A.a, B.a, k), d: mixPose(A.d, B.d, k), dx: A.dx + (B.dx - A.dx) * k, dy: A.dy + (B.dy - A.dy) * k, ax: A.ax + (B.ax - A.ax) * k, ay: A.ay + (B.ay - A.ay) * k, af: A.af, df: A.df, dName: k > 0.5 ? B.dName : A.dName };
}
