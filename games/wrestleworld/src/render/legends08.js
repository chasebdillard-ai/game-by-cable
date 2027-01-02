// >>> WWE PACK (this whole file belongs to the separate WWE Pack DLC; tests/dlc3.mjs skips what is between the markers)
// WWE Pack DLC (owner 2027-01-02): sprite gear for Shawn Michaels (WWE 2008) and Ric Flair (WWE 2008), kept in its own file; sprite.js
// calls these from one-line hooks. Same local units as sprite.js (y up, +x = the way he faces). Drawn by eye from the owner's photos
// (IMG_2210–2212 Michaels, IMG_2214–2216 Flair); self-drawn shapes only.
//  - bottom.pattern 'hbk08': Michaels' WrestleMania XXIV leather pants — red, a black panel down the front of the thigh edged in silver
//    piping, a silver zip stripe down the outside of the leg, a white heart outline on the hip, black studded panels on the shins
//  - top.pattern 'flairrobe' (robe): Flair's WM XXIV robe — royal-blue sequins + silver embroidery, a huge white feather trim (collar, front
//    edge, cuffs, hem) and silver lamé wing panels under the arms that open like wings when the arms go out (robe flare)
//  - boots.rf: Flair's white RF letters down the front of the boot shaft
import { shade } from '../engine/util.js';

const part = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
function quad(ctx, a, b, wa, wb) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001, nx = -dy / L, ny = dx / L;
  ctx.beginPath(); ctx.moveTo(a.x + nx * wa / 2, a.y + ny * wa / 2); ctx.lineTo(b.x + nx * wb / 2, b.y + ny * wb / 2); ctx.lineTo(b.x - nx * wb / 2, b.y - ny * wb / 2); ctx.lineTo(a.x - nx * wa / 2, a.y - ny * wa / 2); ctx.closePath(); ctx.fill(); }
function cap(ctx, a, b, w) { quad(ctx, a, b, w, w); ctx.beginPath(); ctx.arc(a.x, a.y, w / 2, 0, 7); ctx.arc(b.x, b.y, w / 2, 0, 7); ctx.fill(); }
const off = (p, n, d) => ({ x: p.x + n.x * d, y: p.y + n.y * d });
function sideN(a, b, bx, by) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; let n = { x: -dy / L, y: dx / L }; if (n.x * bx + n.y * by < 0) n = { x: -n.x, y: -n.y }; return n; }
function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
// a fluffy feather tuft: 4 overlapping puffs (soft grey underneath, white on top) + two wisps, deterministic per index
function fluff(ctx, x, y, r, col, i) { const h = k => (((i * 37 + k * 53) % 29) / 29 - 0.5);
  ctx.fillStyle = shade(col, -0.16); for (let k = 0; k < 3; k++) dot(ctx, x + h(k) * r * 1.2, y + h(k + 3) * r * 1.2 - r * 0.15, r * (0.75 + h(k + 6) * 0.3));
  ctx.fillStyle = col; for (let k = 0; k < 3; k++) dot(ctx, x + h(k + 1) * r + r * 0.12, y + h(k + 4) * r + r * 0.1, r * (0.62 + h(k + 7) * 0.25));
  ctx.strokeStyle = col; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + h(9) * r * 2.6, y + h(10) * r * 2.6); ctx.moveTo(x, y); ctx.lineTo(x - h(11) * r * 2.4, y - Math.abs(h(12)) * r * 2.2); ctx.stroke(); }

/** Shawn Michaels (2008) pants, over the plain red leg (called per leg from sprite.js drawLeg) */
export function hbkLegs(ctx, bot, hip, kn, foot, bx, by, back, thW, shinW, bootH) {
  const D = back ? -0.22 : 0, blk = shade(bot.c4 || '#151517', D), sil = shade(bot.c3 || '#cdd0d8', D), red = shade(bot.c1, D);
  const nT = sideN(hip, kn, bx, by), nS = sideN(kn, foot, bx, by);
  // black panel down the front of the thigh (crotch → just above the knee), silver piping on its edge
  const p0 = part(hip, kn, 0.02), p1 = part(hip, kn, 0.78);
  ctx.fillStyle = blk; quad(ctx, off(p0, nT, thW(0.02) * 0.2), off(p1, nT, thW(0.78) * 0.26), thW(0.02) * 0.62, thW(0.78) * 0.46);
  ctx.fillStyle = sil; quad(ctx, off(p0, nT, -thW(0.02) * 0.11), off(p1, nT, thW(0.78) * 0.03), 0.34, 0.3);
  // silver zip stripe down the outside seam of the whole leg (hip → boot top)
  const bt = part(kn, foot, Math.max(0.3, 1 - bootH));
  ctx.fillStyle = sil; quad(ctx, off(part(hip, kn, 0.06), nT, -thW(0.06) * 0.3), off(kn, nT, -thW(1) * 0.3), 0.36, 0.34); quad(ctx, off(kn, nS, -shinW(0) * 0.3), off(bt, nS, -shinW(Math.max(0.3, 1 - bootH)) * 0.3), 0.34, 0.32);
  if (!back) { ctx.fillStyle = shade(sil, -0.35); for (let i = 0; i < 7; i++) { const q = off(part(hip, kn, 0.12 + i * 0.12), nT, -thW(0.4) * 0.3); ctx.fillRect(q.x - 0.1, q.y - 0.06, 0.2, 0.12); } } // zip teeth
  // black studded panel on the front of the shin (knee → boot)
  const s0 = part(kn, foot, 0.08), s1 = part(kn, foot, Math.max(0.2, 1 - bootH - 0.02));
  ctx.fillStyle = blk; quad(ctx, off(s0, nS, shinW(0.08) * 0.14), off(s1, nS, shinW(0.5) * 0.14), shinW(0.08) * 0.62, shinW(0.5) * 0.56);
  if (!back) { ctx.fillStyle = sil; for (let i = 0; i < 4; i++) for (const d of [-0.1, 0.34]) { const q = off(part(s0, s1, 0.15 + i * 0.22), nS, shinW(0.3) * d); dot(ctx, q.x, q.y, 0.22); } }
  // red studded belt is the waistband (c2 + buckle in sprite.js); the heart on the hip: white outline, black inside (the HBK mark)
  if (!back) { const h = off(part(hip, kn, 0.14), nT, -thW(0.1) * 0.02), r = Math.max(0.75, thW(0.1) * 0.2), ux = (kn.x - hip.x), uy = (kn.y - hip.y), L = Math.hypot(ux, uy) || 1, d = { x: ux / L, y: uy / L }; // d points down the leg
    const heart = (rr) => { ctx.beginPath(); ctx.arc(h.x - d.x * rr * 0.3 + nT.x * rr * 0.55, h.y - d.y * rr * 0.3 + nT.y * rr * 0.55, rr * 0.6, 0, 7); ctx.arc(h.x - d.x * rr * 0.3 - nT.x * rr * 0.55, h.y - d.y * rr * 0.3 - nT.y * rr * 0.55, rr * 0.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(h.x - d.x * rr * 0.2 + nT.x * rr * 1.12, h.y - d.y * rr * 0.2 + nT.y * rr * 1.12); ctx.lineTo(h.x + d.x * rr * 1.25, h.y + d.y * rr * 1.25); ctx.lineTo(h.x - d.x * rr * 0.2 - nT.x * rr * 1.12, h.y - d.y * rr * 0.2 - nT.y * rr * 1.12); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = '#f2f2f0'; heart(r); ctx.fillStyle = red; heart(r * 0.72); ctx.fillStyle = blk; dot(ctx, h.x, h.y, r * 0.26); }
}

/** Ric Flair (2008) robe torso: sequin sparkle, silver embroidery down the front, white feather collar + front edge */
export function flairRobeTorso(ctx, top, hip, sh, ww, cw, fx, fy) {
  const F = (p, d) => ({ x: p.x + fx * d, y: p.y + fy * d }), sil = top.c4 || '#e8eef8', fea = top.c2 || '#f7f7f3';
  ctx.fillStyle = shade(top.c1, 0.28); for (let i = 0; i < 14; i++) { const k = 0.06 + ((i * 37) % 90) / 100, d = (((i * 53) % 17) / 17 - 0.5) * cw * 0.8; const q = F(part(hip, sh, k), d); ctx.fillRect(q.x - 0.22, q.y - 0.22, 0.44, 0.44); } // sequins
  ctx.fillStyle = sil; for (let i = 0; i < 6; i++) { const q = F(part(hip, sh, 0.1 + i * 0.14), cw / 2 - 2.4); ctx.fillRect(q.x - 0.35, q.y - 0.35, 0.7, 0.7); if (i % 2) { ctx.fillRect(q.x - 0.9, q.y - 0.12, 1.8, 0.24); } } // silver embroidered flowers down the front
  for (let i = 0; i <= 8; i++) { const q = F(part(hip, sh, 0.02 + i * 0.115), cw / 2 - 0.4); fluff(ctx, q.x, q.y, 1.35, fea, i); } // feather front edge
  for (let i = -3; i <= 3; i++) { const q = F(part(hip, sh, 1.0 - Math.abs(i) * 0.03), i * 1.35); fluff(ctx, q.x, q.y + 0.8, 1.85, fea, i + 20); } // big feather collar
}
/** robe skirt: feather hem + the front feather edge down to it (per leg, over sprite.js' robe skirt capsule) */
export function flairRobeHem(ctx, top, a, e, W, bx, by, back) {
  const fea = shade(top.c2 || '#f7f7f3', back ? -0.25 : 0), n = sideN(a, e, bx, by);
  ctx.fillStyle = shade(top.c1, back ? 0.05 : 0.28); for (let i = 0; i < 6; i++) { const q = off(part(a, e, 0.15 + i * 0.13), n, ((i * 7) % 5 / 5 - 0.5) * W * 0.6); ctx.fillRect(q.x - 0.22, q.y - 0.22, 0.44, 0.44); }
  if (!back) { ctx.fillStyle = top.c4 || '#e8eef8'; for (let i = 0; i < 4; i++) { const q = off(part(a, e, 0.2 + i * 0.2), n, W * 0.2); ctx.fillRect(q.x - 0.3, q.y - 0.3, 0.6, 0.6); } }
  for (let i = 0; i <= 4; i++) { const q = off(e, n, (i / 4 - 0.5) * (W + 1)); fluff(ctx, q.x, q.y + 0.3, 1.6, fea, i + 40); } // feather hem
  if (!back) for (let i = 0; i <= 6; i++) { const q = off(part(a, e, i / 6), n, W / 2 + 0.1); fluff(ctx, q.x, q.y, 1.35, fea, i + 50); } // front edge
}
/** sleeve: silver lamé wing panel hanging from the arm (opens wide when the arm is out) + white feather cuff. Drawn before the sleeve. */
export function flairWing(ctx, top, A, back, w) {
  const sil = shade(top.c3 || '#c8ced8', back ? -0.3 : 0), fea = shade(top.c2 || '#f7f7f3', back ? -0.25 : 0);
  const reach = Math.min(1, Math.abs(A[2].x - A[0].x) / 11); // 0 = arm hanging, 1 = arm straight out: the wing opens with it
  const s = A[0], wr = A[2], lo2 = { x: s.x + (wr.x - s.x) * 0.1, y: 3.5 }, lo = { x: wr.x - (wr.x - s.x) * (0.05 + 0.2 * (1 - reach)), y: 3.5 + (1 - reach) * Math.max(0, wr.y - 3.5) * 0.6 + reach * 6 };
  if (reach < 0.35) return; // arm down: the panel folds away inside the robe
  const cp = { x: wr.x + (wr.x - s.x) * 0.25, y: (wr.y + lo.y) / 2 };
  ctx.fillStyle = sil; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(wr.x, wr.y); ctx.quadraticCurveTo(cp.x, cp.y, lo.x, lo.y); ctx.lineTo(lo2.x, lo2.y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = shade(sil, -0.22); ctx.lineWidth = 0.3; ctx.beginPath(); for (let i = 1; i < 5; i++) { const k = i / 5, t = part(s, wr, k), b2 = part(lo2, lo, k); ctx.moveTo(t.x, t.y); ctx.lineTo(b2.x, b2.y); } ctx.stroke(); // pleats
  ctx.strokeStyle = shade(sil, 0.25); ctx.lineWidth = 0.18; ctx.beginPath(); for (let i = 1; i < 5; i++) { const k = i / 5 + 0.08, t = part(s, wr, k), b2 = part(lo2, lo, k); ctx.moveTo(t.x, t.y); ctx.lineTo(b2.x, b2.y); } ctx.stroke(); // shimmer
  for (let i = 0; i <= 9; i++) { const k = i / 9, u = 1 - k, q = { x: u * u * wr.x + 2 * u * k * cp.x + k * k * lo.x, y: u * u * wr.y + 2 * u * k * cp.y + k * k * lo.y }; fluff(ctx, q.x, q.y, 1.5, fea, i + 60); } // feather edge of the wing (along the curve)
  for (let i = 1; i <= 3; i++) { const q = part(lo, lo2, i / 4); fluff(ctx, q.x, q.y, 1.45, fea, i + 80); }
}
export function flairCuff(ctx, top, A, back, w) { const fea = shade(top.c2 || '#f7f7f3', back ? -0.25 : 0); const c = part(A[1], A[2], 0.84); fluff(ctx, c.x, c.y, w * 0.7, fea, back ? 91 : 90); }
/** boots.rf: white R over F down the front of the boot shaft + white lace line */
export function rfBoot(ctx, bt0, foot, bx, by, col, shinW) {
  const n = sideN(bt0, foot, bx, by), dx = foot.x - bt0.x, dy = foot.y - bt0.y, L = Math.hypot(dx, dy) || 1, d = { x: dx / L, y: dy / L }; ctx.fillStyle = col;
  const P = (k, s) => off(part(bt0, foot, k), n, s), R = (q, a, b, w, h) => { const x = q.x + d.x * a + n.x * b, y = q.y + d.y * a + n.y * b; ctx.fillRect(x - w / 2, y - h / 2, w, h); };
  const q1 = P(0.2, 0.15), q2 = P(0.5, 0.15), u = Math.min(1.3, L * 0.13);
  // R: stem + bowl + leg (blocky, reads at pixel size)
  R(q1, 0, -u * 0.5, 0.32, u * 1.6); R(q1, -u * 0.62, 0, u, 0.3); R(q1, 0, 0, u, 0.3); R(q1, -u * 0.3, u * 0.5, 0.3, u * 0.6); R(q1, u * 0.45, u * 0.2, 0.3, u * 0.9);
  // F
  R(q2, 0, -u * 0.5, 0.32, u * 1.6); R(q2, -u * 0.62, 0, u, 0.3); R(q2, 0, -0.05, u * 0.75, 0.28);
}
// <<< WWE PACK
