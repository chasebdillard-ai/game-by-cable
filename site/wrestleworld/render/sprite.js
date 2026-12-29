// Procedural layered pixel wrestlers. Every part is drawn from data so the editor can swap/recolor it.
import { shade, cachedImg, lerp } from '../engine/util.js';
const D2R = Math.PI / 180;
export const BASE = { x: 0, y: 20, t: 4, n: 0, fs: 10, fe: 16, bs: -8, be: 16, fh: 5, fk: -4, bh: -5, bk: -4, r: 0, j: 0, sp: 0 }; // sp = turn about the vertical axis (deg): drawn as a facing flip + horizontal squash (cos sp)
// Pose library (facing right, y up). Unspecified fields come from BASE.
export const POSES = {
  idle: {}, stance: { y: 19, t: 12, fs: 45, fe: 75, bs: 30, be: 95, fh: 16, fk: -16, bh: -16, bk: -6 },
  lock: { y: 18, t: 34, n: -14, fs: 72, fe: 28, bs: 62, be: 60, fh: 24, fk: -20, bh: -26, bk: -6 }, // collar-and-elbow: leaning in, one hand behind the neck, one on the elbow
  lockD: { y: 18, t: 36, n: -18, fs: 70, fe: 30, bs: 58, be: 62, fh: 20, fk: -18, bh: -28, bk: -4 },
  bentOver: { y: 18, t: 75, n: -30, fs: 10, fe: 10, bs: 0, be: 10, fh: 8, fk: -10, bh: -10, bk: -6 },
  punchWind: { y: 19, t: 6, fs: 30, fe: 110, bs: 50, be: 100, fh: 14, fk: -12, bh: -16 },
  punch: { y: 19, t: 18, fs: 92, fe: 4, bs: 20, be: 100, fh: 20, fk: -10, bh: -20, bk: -4 },
  chopWind: { y: 19, t: -4, fs: 170, fe: 20, bs: 40, be: 80 }, chop: { y: 19, t: 20, fs: 60, fe: -10, bs: 30, be: 90, fh: 18, bh: -18 },
  elbow: { y: 19, t: 20, fs: 110, fe: 120, bs: 30, be: 90, fh: 18, bh: -18 },
  uppercut: { y: 19, t: 6, fs: 160, fe: 10, bs: 20, be: 90, fh: 14, bh: -14 },
  headbutt: { y: 19, t: 34, n: 20, fs: 30, fe: 60, bs: 20, be: 60, fh: 16, bh: -18 },
  kickWind: { y: 20, t: -6, fh: 50, fk: -70, bh: -4, fs: 30, fe: 40, bs: -20, be: 50 },
  kick: { y: 20, t: -16, fh: 88, fk: -4, bh: -4, bk: 0, fs: 20, fe: 30, bs: -40, be: 40 },
  highKick: { y: 19, t: -34, fh: 128, fk: 0, bh: -2, fs: 40, fe: 40, bs: -50, be: 30 },
  lowKick: { y: 19, t: -6, fh: 55, fk: -10, bh: -6, fs: 20, bs: -20 },
  bigBoot: { y: 21, t: -22, fh: 100, fk: 0, bh: 0, fs: 40, fe: 30, bs: -40 },
  knee: { y: 21, t: 10, fh: 100, fk: -130, bh: -8, fs: 70, fe: 40, bs: 60, be: 40 },
  stomp: { y: 20, t: 0, fh: 60, fk: -50, bh: -4, fs: 30, bs: -20 },
  stompDown: { y: 20, t: 8, fh: 30, fk: -10, bh: -6, fs: 20, bs: -20 },
  reel: { y: 19, t: -20, n: -18, fs: -25, fe: 30, bs: -40, be: 30, fh: -8, fk: -6, bh: 10, bk: -10 },
  reelF: { y: 18, t: 45, n: -20, fs: 30, fe: 20, bs: 20, be: 20, fh: 12, fk: -20, bh: -16, bk: -10 },
  dazed: { y: 19, t: 8, n: 12, fs: 6, fe: 6, bs: -4, be: 6, fh: 8, fk: -6, bh: -8, bk: -6 },
  lyingUp: { y: 4, r: -90, t: 0, n: 0, fs: 30, fe: 10, bs: -20, be: 10, fh: 6, fk: -8, bh: -4, bk: -2 },
  lyingDown: { y: 4, r: 90, t: 0, n: -10, fs: 160, fe: 20, bs: 10, be: 20, fh: 0, fk: -4, bh: -4, bk: -10 },
  sitting: { y: 5, t: -6, fh: 84, fk: -8, bh: 80, bk: -14, fs: -24, fe: 20, bs: -34, be: 20 },
  kneel: { y: 10, t: 6, fh: 88, fk: -88, bh: 0, bk: -90, fs: 20, bs: -10 },
  kneelBoth: { y: 10, t: 4, fh: 0, fk: -90, bh: 0, bk: -90, fs: 30, bs: 20 },
  crouch: { y: 12, t: 40, fh: 66, fk: -110, bh: 30, bk: -100, fs: 40, fe: 30, bs: 20, be: 20 },
  getup1: { y: 8, t: 60, n: -10, fh: 80, fk: -130, bh: 10, bk: -100, fs: 60, fe: 0, bs: 40 },
  liftHigh: { y: 19, t: -8, fs: 172, fe: 8, bs: 168, be: 12, fh: 14, fk: -10, bh: -14 },
  liftChest: { y: 19, t: -6, fs: 100, fe: 50, bs: 95, be: 60, fh: 14, fk: -10, bh: -14 },
  carry: { y: 19, t: 4, fs: 150, fe: 60, bs: 130, be: 50, fh: 12, fk: -8, bh: -12 },
  squat: { y: 14, t: 22, fs: 70, fe: 40, bs: 60, be: 50, fh: 60, fk: -100, bh: 20, bk: -80 },
  bridge: { y: 14, r: -120, t: 0, n: -30, fs: 150, fe: 10, bs: 150, be: 10, fh: -40, fk: -60, bh: -40, bk: -60 },
  fallBack: { y: 12, r: -45, t: -10, fs: -30, bs: -40, fh: 20, bh: 0 },
  fallFwd: { y: 12, r: 45, t: 0, fs: 120, bs: 100, fh: -10, bh: -20 },
  airUp: { y: 20, t: -10, fs: 150, fe: 20, bs: 140, be: 20, fh: 30, fk: -60, bh: -20, bk: -40 },
  spread: { y: 20, t: 0, fs: 120, fe: 0, bs: 110, be: 0, fh: 20, fk: 0, bh: -20, bk: 0 },
  tuck: { y: 14, t: 40, fs: 80, fe: 90, bs: 70, be: 90, fh: 110, fk: -140, bh: 100, bk: -140 },
  dropkick: { y: 20, r: -70, t: 0, fs: 30, bs: 20, fh: 95, fk: 0, bh: 90, bk: 0 },
  spear: { y: 12, t: 80, n: -20, fs: 100, fe: 20, bs: 90, be: 20, fh: 30, fk: -40, bh: -50, bk: -10 },
  lariat: { y: 19, t: 16, fs: 95, fe: 0, bs: -30, be: 30, fh: 26, fk: -10, bh: -24 },
  taunt1: { y: 20, t: -6, fs: 170, fe: 10, bs: 165, be: 15 },
  taunt2: { y: 20, t: -2, fs: 100, fe: -90, bs: 100, be: -90, fh: 12, bh: -12 }, // flex
  taunt3: { y: 20, t: -4, n: 10, fs: 135, fe: 0, bs: -10, be: 40 }, // point
  cupEar: { y: 20, t: -6, n: 10, fs: 170, fe: 10, bs: 20, be: 95 }, // entrance: cup the ear / soak it in
  beltPose: { y: 20, t: -2, fs: 100, fe: -40, bs: 100, be: -120, fh: 12, bh: -12 }, // entrance: hands at the waist (belt gesture)
  climb: { y: 22, t: 10, fs: 140, fe: 20, bs: 120, be: 30, fh: 70, fk: -100, bh: -10, bk: -20 },
  perch: { y: 20, t: 10, fs: 60, fe: 30, bs: 40, be: 40, fh: 20, fk: -30, bh: -20, bk: -10 },
  apron: { y: 20, t: -2, fs: 80, fe: -30, bs: 40, be: 40 },
  reach: { y: 19, t: 10, fs: 92, fe: 0, bs: 0, be: 20 },
  pinCover: { y: 7, r: 86, t: 0, n: -6, fs: 70, fe: 40, bs: 50, be: 40, fh: -10, fk: -20, bh: -16, bk: -20 },
  holdWeapon: { y: 19, t: 8, fs: 120, fe: 30, bs: 110, be: 40, fh: 12, bh: -12 },
  swingWind: { y: 19, t: -12, fs: 175, fe: 20, bs: 165, be: 20 },
  swing: { y: 18, t: 26, fs: 80, fe: 0, bs: 75, be: 5, fh: 20, bh: -20 },
  dive: { y: 20, r: 80, t: 0, fs: 170, fe: 0, bs: 170, be: 0, fh: 0, fk: 0, bh: -10, bk: 0 },
  celebrate: { y: 20, t: -10, n: -10, fs: 175, fe: 0, bs: 175, be: 0, fh: 10, bh: -10 },
  // Phase 5 selling: hunched stances clutching the worked-over part, staggered get-ups
  hurtBody: { y: 17, t: 38, n: 14, fs: 30, fe: 115, bs: 20, be: 120, fh: 24, fk: -30, bh: -10, bk: -26 },
  hurtHead: { y: 18, t: 26, n: 20, fs: 150, fe: 120, bs: 20, be: 60, fh: 20, fk: -24, bh: -14, bk: -18 },
  hurtLeg: { y: 17, t: 30, n: 6, fs: 70, fe: 40, bs: 10, be: 30, fh: 40, fk: -50, bh: -8, bk: -8 },
  hurtArm: { y: 18, t: 24, n: 10, fs: -10, fe: 10, bs: 40, be: 110, fh: 18, fk: -20, bh: -14, bk: -14 },
  rollSide: { y: 6, r: -60, t: 30, n: 10, fs: 60, fe: 60, bs: 120, be: 40, fh: 60, fk: -80, bh: 30, bk: -60 },
  getup2: { y: 14, t: 55, n: -14, fh: 60, fk: -70, bh: -10, bk: -30, fs: 50, fe: 60, bs: 30, be: 70 }, // hands on knees, rising
  // aerial / athletic (Phase 5)
  spinKickAir: { y: 22, t: -30, fh: 120, fk: -6, bh: 60, bk: -90, fs: 60, fe: 40, bs: -40, be: 40 },
  cartwheel: { y: 20, r: 0, t: 0, fs: 175, fe: 0, bs: 175, be: 0, fh: 40, fk: 0, bh: -40, bk: 0 },
  handstand: { y: 20, r: 180, t: 0, fs: 175, fe: 0, bs: 175, be: 0, fh: 14, fk: 0, bh: -14, bk: 0 },
  ropeStep: { y: 22, t: 14, fs: 120, fe: 30, bs: 110, be: 30, fh: 80, fk: -90, bh: -20, bk: -20 },
  legDropAir: { y: 14, t: -30, fs: 80, fe: 0, bs: 70, be: 0, fh: 88, fk: -4, bh: 70, bk: -60 },
};
export function getPose(p) { if (!p) return Object.assign({}, BASE); if (typeof p === 'string') return Object.assign({}, BASE, POSES[p] || {}); if (p.$) return Object.assign({}, BASE, POSES[p.$] || {}, p); return Object.assign({}, BASE, p); }
export function mixPose(a, b, k) { const o = {}; for (const key in BASE) o[key] = lerp(a[key] ?? BASE[key], b[key] ?? BASE[key], k); return o; }
export function walkPose(ph, run = 0, base = 'idle', limp = 0) {
  // Phase 5: weight shift — the hips drop on each foot plant and rise at mid-stride, the torso counter-sways, the head settles a beat
  // behind, arms swing opposite the legs; running leans in, drives the knees and bounces harder. limp (0..1) shortens one stride.
  const p = getPose(base), s = Math.sin(ph), c = Math.cos(ph), A = (run ? 44 : 26) * (1 - limp * (s > 0 ? 0.45 : 0.1));
  p.fh = s * A + (run ? 10 : 2); p.bh = -s * A + (run ? 10 : 2);
  p.fk = -Math.max(0, -c) * (run ? 92 : 46) - 4 - (run ? Math.max(0, s) * 18 : 0); p.bk = -Math.max(0, c) * (run ? 92 : 46) - 4 - (run ? Math.max(0, -s) * 18 : 0);
  p.fs = -s * (run ? 54 : 24) + (run ? 34 : 8); p.bs = s * (run ? 54 : 24) + (run ? 30 : 8); p.fe = run ? 84 + c * 8 : 22 + Math.max(0, s) * 10; p.be = run ? 84 - c * 8 : 22 + Math.max(0, -s) * 10;
  const plant = Math.abs(c); // 1 at the passing position (one foot under the hips), 0 at the stride extremes (foot plant)
  p.t = (run ? 22 : 6) + Math.sin(ph * 2) * (run ? 3 : 1.6) + limp * 8; p.n = -Math.sin(ph * 2 - 0.6) * (run ? 4 : 2.2) - (run ? 6 : 0);
  p.y = 20 - (1 - plant) * (run ? 2.6 : 1.2) + (run ? plant * 0.8 : 0) - limp * (s > 0 ? 1.2 : 0); return p;
}
/** idle breathing + weight shift: chest rises, shoulders lift, the hips drift and the knees soften in turn. k > 1 = blowing hard (tired / hurt) */
export function breathe(p, t, k = 1) { const r = 3 * (0.8 + k * 0.35), s = Math.sin(t * r), w = Math.sin(t * 0.9);
  p.y += s * 0.35 * k + w * 0.25; p.t += s * 1.2 * k + w * 1.1; p.n -= s * 1.4 * k; p.fs += s * 2 * k; p.bs += Math.sin(t * r + 1) * 2 * k; p.fk -= Math.max(0, w) * 5; p.bk -= Math.max(0, -w) * 5; p.fh += w * 2; p.bh -= w * 1.5; return p; }
const BUILDS = {
  slim: { arm: 3.2, leg: 4.1, waist: 6.6, chest: 8.4, belly: 0 }, normal: { arm: 3.6, leg: 4.6, waist: 7.4, chest: 9.6, belly: 0 },
  athletic: { arm: 3.9, leg: 4.8, waist: 7.4, chest: 10.6, belly: 0 }, muscle: { arm: 4.7, leg: 5.4, waist: 8.4, chest: 12.2, belly: 0 },
  heavy: { arm: 4.6, leg: 6.0, waist: 11, chest: 12, belly: 2.5 }, super: { arm: 5.3, leg: 6.8, waist: 13.4, chest: 13.6, belly: 4.5 },
};
export const BUILD_NAMES = Object.keys(BUILDS);
export const HAIR_STYLES = ['bald', 'buzz', 'short', 'crew', 'spiky', 'mohawk', 'faux', 'slick', 'curly', 'afro', 'mullet', 'shoulder', 'long', 'ponytail', 'bun', 'topknot', 'dreads', 'braids', 'sidecut', 'bob', 'pigtails', 'wild', 'twists', 'quiff', 'halfshave', 'locs', 'swept', 'medium'];
export const FACIAL = ['none', 'stubble', 'mustache', 'horseshoe', 'goatee', 'beard', 'fullbeard', 'longbeard', 'chinstrap'];
export const FACE = ['none', 'paint', 'halfpaint', 'eyepaint', 'mask', 'halfmask', 'openmask', 'sunglasses', 'visor', 'eyepatch', 'skull', 'luchamask'];
/** headwear worn in the ring/entrance: caps (brim front/back), beanie, headband, bandana, bucket hat, cowboy hat, beret */
export const HATS = ['none', 'cap', 'backcap', 'beanie', 'headband', 'bandana', 'bucket', 'cowboy', 'beret'];
export const TOPS = ['bare', 'tank', 'tee', 'singlet', 'jacket', 'vest', 'rashguard', 'top', 'hoodie', 'gi', 'jersey', 'suit', 'robe'];
// top.pattern (printed gear art on covered tops) and lower-leg wear (hosiery); added for the One More Run legends looks
export const TOP_PATTERNS = ['solid', 'tiedye', 'usa', 'scales', 'skull', 'hem'];
export const LEGWEAR = ['none', 'fishnet'];
export const BOTTOMS = ['briefs', 'trunks', 'shorts', 'tights', 'pants', 'mma', 'jeans', 'kilt', 'skirt'];
export const PATTERNS = ['solid', 'stripe', 'side', 'flame', 'stars', 'split', 'check', 'camo', 'lace', 'cross', 'emblem', 'usa'];
export const ARMS = ['bare', 'elbowpad', 'sleeve', 'tape', 'gauntlet', 'armband', 'longsleeve'];
export const GLOVES = ['none', 'wrist', 'fingerless', 'mma', 'boxing', 'tape'];
export const KNEES = ['none', 'pads', 'bigpads', 'brace', 'legwarmers'];
export const BOOTS = ['short', 'tall', 'kick', 'sneakers', 'bare', 'mma', 'shoes', 'cowboy'];
export const TATTOOS = ['none', 'sleeve', 'tribal', 'forearm', 'chest', 'full', 'back', 'leg'];
/** entrance attire, worn only while the wrestler makes the entrance (drawWrestler option `robe`) */
export const ROBES = ['none', 'robe', 'jacket', 'coat', 'hoodie', 'vest', 'tee'];
export const HEADS = ['round', 'square', 'long', 'wide'];

export function defaultLook() {
  return { height: 185, build: 'normal', body: 'm', skin: '#c99068', head: 'round',
    hair: { style: 'short', c1: '#2a1a10', c2: '#5a3a20' }, facial: { style: 'none', c1: '#2a1a10' },
    face: { style: 'none', c1: '#ffffff', c2: '#c0182a', c3: '#101010' },
    top: { style: 'bare', c1: '#202020', c2: '#e0e0e0', c3: '#c0182a' },
    bottom: { style: 'trunks', c1: '#1840b0', c2: '#ffffff', c3: '#c0182a', pattern: 'stripe' },
    arms: { style: 'bare', c1: '#202020' }, gloves: { style: 'none', c1: '#f0f0f0' },
    knees: { style: 'pads', c1: '#202020', c2: '#ffffff' }, boots: { style: 'tall', c1: '#202020', c2: '' },
    tattoo: { style: 'none', c1: '#203050' }, robe: { style: 'none', c1: '#202020', c2: '#d4af37' }, hat: { style: 'none', c1: '#202020', c2: '#f0f0f0' }, legs: { style: 'none', c1: '#101010' }, decals: [] };
}
export function normLook(l) { const d = defaultLook(); l = l || {}; const o = Object.assign({}, d, l); for (const k of ['hair', 'facial', 'face', 'top', 'bottom', 'arms', 'gloves', 'knees', 'boots', 'tattoo', 'robe', 'hat', 'legs']) o[k] = Object.assign({}, d[k], l[k] || {}); o.decals = (l.decals || []).slice(0, 6); return o; }

function dirv(a) { return { x: Math.sin(a), y: -Math.cos(a) }; }
export function joints(p, L) {
  const hip = { x: p.x, y: p.y }, ta = p.t * D2R;
  const sh = { x: hip.x + Math.sin(ta) * L.torso, y: hip.y + Math.cos(ta) * L.torso };
  const na = (p.t + p.n) * D2R; const head = { x: sh.x + Math.sin(na) * L.neck, y: sh.y + Math.cos(na) * L.neck };
  const arm = (s, e, off) => { const o = { x: sh.x + off, y: sh.y - 0.8 }; const a1 = (s + p.t) * D2R, d1 = dirv(a1); const el = { x: o.x + d1.x * L.ua, y: o.y + d1.y * L.ua }; const d2 = dirv(a1 + e * D2R); return [o, el, { x: el.x + d2.x * L.fa, y: el.y + d2.y * L.fa }]; };
  const leg = (h, k, off) => { const o = { x: hip.x + off, y: hip.y }; const a1 = h * D2R, d1 = dirv(a1); const kn = { x: o.x + d1.x * L.th, y: o.y + d1.y * L.th }; const d2 = dirv(a1 + k * D2R); return [o, kn, { x: kn.x + d2.x * L.sh, y: kn.y + d2.y * L.sh }]; };
  const J = { hip, sh, head, fa: arm(p.fs, p.fe, 0.6), ba: arm(p.bs, p.be, -0.9), fl: leg(p.fh, p.fk, 0.6), bl: leg(p.bh, p.bk, -0.6), ang: (p.t + p.n + p.r) * D2R, tang: (p.t + p.r) * D2R };
  if (p.r) { const c = Math.cos(p.r * D2R), s = Math.sin(p.r * D2R); const rot = q => { const dx = q.x - hip.x, dy = q.y - hip.y; q.x = hip.x + dx * c + dy * s; q.y = hip.y - dx * s + dy * c; };
    [J.sh, J.head, ...J.fa, ...J.ba, ...J.fl, ...J.bl].forEach(rot); }
  return J;
}
function cap(ctx, a, b, w) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001, nx = -dy / L * w / 2, ny = dx / L * w / 2;
  ctx.beginPath(); ctx.moveTo(a.x + nx, a.y + ny); ctx.lineTo(b.x + nx, b.y + ny); ctx.arc(b.x, b.y, w / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true); ctx.lineTo(a.x - nx, a.y - ny); ctx.arc(a.x, a.y, w / 2, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, true); ctx.closePath(); ctx.fill(); }
function part(a, b, k) { return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
function quad(ctx, a, b, wa, wb) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001, nx = -dy / L, ny = dx / L;
  ctx.beginPath(); ctx.moveTo(a.x + nx * wa / 2, a.y + ny * wa / 2); ctx.lineTo(b.x + nx * wb / 2, b.y + ny * wb / 2); ctx.lineTo(b.x - nx * wb / 2, b.y - ny * wb / 2); ctx.lineTo(a.x - nx * wa / 2, a.y - ny * wa / 2); ctx.closePath(); ctx.fill(); }

const OUT = '#140c12';
export const HEAD_K = 1.16;
// pattern fill helper: draws pattern detail over a shape already filled
function patternOver(ctx, kind, a, b, w, c2, c3, t) {
  if (!kind || kind === 'solid') return;
  ctx.fillStyle = c2;
  if (kind === 'stripe') { quad(ctx, part(a, b, 0.0), part(a, b, 0.22), w + 0.2, w + 0.2); }
  else if (kind === 'side') { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; const off = { x: -dy / L * w * 0.32, y: dx / L * w * 0.32 }; cap(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, w * 0.28); }
  else if (kind === 'flame') { for (let i = 0; i < 3; i++) { const p0 = part(a, b, 0.55 + i * 0.12); ctx.beginPath(); ctx.arc(p0.x, p0.y, w * 0.32, 0, 7); ctx.fill(); } ctx.fillStyle = c3; const p1 = part(a, b, 0.8); ctx.beginPath(); ctx.arc(p1.x, p1.y, w * 0.22, 0, 7); ctx.fill(); }
  else if (kind === 'stars') { for (let i = 0; i < 2; i++) { const p0 = part(a, b, 0.3 + i * 0.35); ctx.fillRect(p0.x - 0.8, p0.y - 0.8, 1.6, 1.6); } }
  else if (kind === 'split') { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; const off = { x: -dy / L * w * 0.25, y: dx / L * w * 0.25 }; quad(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, w * 0.5, w * 0.5); }
  else if (kind === 'check') { for (let i = 0; i < 3; i++) { const p0 = part(a, b, 0.2 + i * 0.3); ctx.fillRect(p0.x - 1, p0.y - 1, 1.4, 1.4); } }
  else if (kind === 'camo') { ctx.fillStyle = c2; let p0 = part(a, b, 0.3); ctx.beginPath(); ctx.arc(p0.x, p0.y, w * 0.25, 0, 7); ctx.fill(); ctx.fillStyle = c3; p0 = part(a, b, 0.7); ctx.beginPath(); ctx.arc(p0.x + 0.5, p0.y, w * 0.22, 0, 7); ctx.fill(); }
  else if (kind === 'cross') { const m = part(a, b, 0.28); const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; const n = { x: -dy / L, y: dx / L };
    if (c3) { ctx.fillStyle = c3; cap(ctx, part(a, b, 0.08), part(a, b, 0.55), w * 0.42); cap(ctx, { x: m.x - n.x * w * 0.42, y: m.y - n.y * w * 0.42 }, { x: m.x + n.x * w * 0.42, y: m.y + n.y * w * 0.42 }, w * 0.36); ctx.fillStyle = c2; }
    cap(ctx, part(a, b, 0.1), part(a, b, 0.53), w * 0.26); cap(ctx, { x: m.x - n.x * w * 0.36, y: m.y - n.y * w * 0.36 }, { x: m.x + n.x * w * 0.36, y: m.y + n.y * w * 0.36 }, w * 0.22); }
  else if (kind === 'emblem') { const p0 = part(a, b, 0.3); ctx.beginPath(); ctx.arc(p0.x, p0.y, w * 0.46, 0, 7); ctx.fill(); if (c3) { ctx.fillStyle = c3; ctx.beginPath(); ctx.arc(p0.x, p0.y, w * 0.22, 0, 7); ctx.fill(); } }
  else if (kind === 'usa') { for (let i = 0; i < 2; i++) quad(ctx, part(a, b, 0.62 + i * 0.12), part(a, b, 0.67 + i * 0.12), w + 0.2, w + 0.2); if (c3) { ctx.fillStyle = c3; const p0 = part(a, b, 0.3); ctx.fillRect(p0.x - 1, p0.y - 1, 2, 2); } }
  else if (kind === 'lace') { ctx.fillStyle = c2; for (let i = 0; i < 4; i++) { const p0 = part(a, b, 0.15 + i * 0.22); ctx.fillRect(p0.x - 0.3, p0.y - 0.3, 1.1, 0.6); } }
}

// entrance attire: the look with its top swapped for the robe/jacket (cached per look object, no per-frame allocation)
const ROBE_TOP = { robe: 'jacket', jacket: 'jacket', coat: 'jacket', hoodie: 'hoodie', vest: 'vest', tee: 'tee' }; const robeCache = new WeakMap();
export function robedLook(look) { const r = look && look.robe; if (!r || !ROBE_TOP[r.style]) return look; let l = robeCache.get(look); if (l) return l;
  l = Object.assign({}, look, { top: { style: ROBE_TOP[r.style], c1: r.c1, c2: r.c2 || r.c1, c3: r.c2 || r.c1 }, _hem: r.style === 'robe' ? 1.35 : r.style === 'coat' ? 1.0 : 0 }); robeCache.set(look, l); return l; }
// Draw one wrestler. sx,sy = screen position of the feet; face = +1 right / -1 left. o.robe = wear the entrance attire (look.robe).
export function drawWrestler(ctx, look, pose, sx, sy, face, o = {}) {
  if (o.robe) look = robedLook(look);
  const L0 = BUILDS[look.build] || BUILDS.normal, hs = (look.height || 185) / 185, S = (o.scale || 0.92) * hs;
  const L = { torso: 14, neck: 6.2, ua: 7.6, fa: 7.4, th: 10, sh: 10 };
  const p = Object.assign({}, BASE, pose); const J = joints(p, L);
  ctx.save(); ctx.translate(Math.round(sx), Math.round(sy)); ctx.scale(face * S, -S);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  const skin = look.skin, skinD = shade(skin, -0.25), sk = (o.flash ? '#ffffff' : null);
  const W = L0; const top = look.top, bot = look.bottom, fem = look.body === 'f';
  const longLegs = ['tights', 'pants', 'mma', 'jeans'].includes(bot.style), legCol = longLegs ? bot.c1 : skin, legColD = longLegs ? shade(bot.c1, -0.25) : skinD;
  const sleeveFull = ['jacket', 'rashguard', 'hoodie', 'gi', 'jersey', 'suit', 'robe'].includes(top.style) || look.arms.style === 'longsleeve';
  const armColF = sleeveFull ? (look.arms.style === 'longsleeve' && !['jacket', 'rashguard', 'hoodie', 'gi', 'jersey', 'suit', 'robe'].includes(top.style) ? look.arms.c1 : top.c1) : skin;
  const bootH = { short: 0.28, tall: 0.62, kick: 0.85, sneakers: 0.18, bare: 0, mma: 0, shoes: 0.12, cowboy: 0.5 }[look.boots.style] ?? 0.3;
  const drawLimbArm = (A, back, pass) => { // pass 0 outline, 1 fill
    const w = W.arm + (pass ? 0 : 1.6);
    if (pass === 0) { ctx.fillStyle = OUT; cap(ctx, A[0], A[1], w); cap(ctx, A[1], A[2], w * 0.95); ctx.beginPath(); ctx.arc(A[2].x, A[2].y, w * 0.62, 0, 7); ctx.fill(); return; }
    const c = back ? shade(armColF, -0.2) : armColF;
    ctx.fillStyle = sk || c; cap(ctx, A[0], A[1], w); cap(ctx, A[1], A[2], w * 0.95);
    if (sleeveFull && top.sc && !sk) { ctx.fillStyle = top.sc; for (const k of (top.style === 'jersey' ? [0.35, 0.62] : [0.5, 0.68])) cap(ctx, part(A[1], A[2], k), part(A[1], A[2], k + (top.style === 'jersey' ? 0.13 : 0.08)), w + 0.25); if (top.style === 'robe') { ctx.fillStyle = top.c2; cap(ctx, part(A[1], A[2], 0.72), part(A[1], A[2], 0.86), w + 1.4); } }
    if (!sleeveFull && top.style === 'tee') { ctx.fillStyle = sk || (back ? shade(top.c1, -0.2) : top.c1); cap(ctx, A[0], part(A[0], A[1], 0.5), w + 0.3); }
    if (look.tattoo.style === 'sleeve' || look.tattoo.style === 'full' || (look.tattoo.style === 'forearm' && !back)) { if (!sleeveFull) { ctx.fillStyle = look.tattoo.c1; ctx.globalAlpha *= 0.7; const st = look.tattoo.style === 'forearm' ? 1 : 0; if (!st) cap(ctx, part(A[0], A[1], 0.25), A[1], w * 0.6); cap(ctx, A[1], part(A[1], A[2], 0.75), w * 0.55); ctx.globalAlpha = o.alpha ?? 1; } }
    if (look.tattoo.style === 'tribal' && !back && !sleeveFull) { ctx.fillStyle = look.tattoo.c1; cap(ctx, part(A[0], A[1], 0.3), part(A[0], A[1], 0.6), w * 0.5); }
    if (!back && !sleeveFull && !sk) limbDecals(ctx, look, 'arm', A[0], A[1], A[2], w);
    const a = look.arms;
    if (a.style === 'elbowpad') { ctx.fillStyle = sk || a.c1; cap(ctx, part(A[0], A[1], 0.78), part(A[1], A[2], 0.2), w + 0.8); }
    else if (a.style === 'sleeve') { ctx.fillStyle = sk || a.c1; cap(ctx, part(A[0], A[1], 0.1), part(A[1], A[2], 0.9), w + 0.2); }
    else if (a.style === 'tape') { ctx.fillStyle = sk || '#f2f2ee'; cap(ctx, part(A[1], A[2], 0.55), A[2], w + 0.1); }
    else if (a.style === 'gauntlet') { ctx.fillStyle = sk || a.c1; cap(ctx, part(A[1], A[2], 0.25), part(A[1], A[2], 0.9), w + 0.9); }
    else if (a.style === 'armband') { ctx.fillStyle = sk || a.c1; cap(ctx, part(A[0], A[1], 0.55), part(A[0], A[1], 0.75), w + 0.6); }
    const g = look.gloves; let hc = skin;
    if (g.style === 'wrist' || g.style === 'tape') { ctx.fillStyle = sk || (g.style === 'tape' ? '#f2f2ee' : g.c1); cap(ctx, part(A[1], A[2], 0.75), A[2], w + 0.4); }
    if (g.style === 'fingerless' || g.style === 'mma' || g.style === 'boxing') hc = g.c1;
    ctx.fillStyle = sk || (back ? shade(hc, -0.2) : hc); ctx.beginPath(); ctx.arc(A[2].x, A[2].y, w * (g.style === 'boxing' ? 0.95 : 0.62), 0, 7); ctx.fill();
  };
  const drawLeg = (Lg, back, pass) => {
    const w = W.leg + (pass ? 0 : 1.6), foot = Lg[2], kn = Lg[1];
    const fwd = { x: Math.cos(-J.tang * 0 + 0), y: 0 }; // boots point along +x in local space (rotated by global r)
    const rr = p.r * D2R; const bx = Math.cos(-rr) , by = Math.sin(-rr);
    const toe = { x: foot.x + bx * 3.6, y: foot.y + by * 3.6 };
    if (pass === 0) { ctx.fillStyle = OUT; cap(ctx, Lg[0], kn, w); cap(ctx, kn, foot, w * 0.92); cap(ctx, foot, toe, 4.2); return; }
    const c = back ? legColD : legCol;
    ctx.fillStyle = sk || c; cap(ctx, Lg[0], kn, w); cap(ctx, kn, foot, w * 0.92);
    if (longLegs) patternOver(ctx, bot.pattern, Lg[0], foot, w, bot.c2, bot.c3);
    if (look.tattoo.style === 'leg' && !longLegs) { ctx.fillStyle = look.tattoo.c1; cap(ctx, part(Lg[0], kn, 0.3), part(kn, foot, 0.4), w * 0.55); }
    if (!back && !sk && !longLegs) limbDecals(ctx, look, 'leg', Lg[0], kn, foot, w);
    // trunks over thighs
    const cover = { briefs: 0.18, trunks: 0.34, shorts: 0.55, kilt: 0.7, skirt: 0.5 }[bot.style];
    // flat-ended trunks + kneepads so the thigh between them shows (rounded caps used to cover it completely)
    if (cover) { ctx.fillStyle = sk || (back ? shade(bot.c1, -0.2) : bot.c1); cap(ctx, Lg[0], part(Lg[0], kn, Math.min(cover, 0.2)), w + 0.6); quad(ctx, Lg[0], part(Lg[0], kn, cover), w + 0.6, w + 0.6);
      if (!sk && !back && bot.pattern && bot.pattern !== 'solid') { const e = part(Lg[0], kn, cover); const dx = kn.x - Lg[0].x, dy = kn.y - Lg[0].y, Ln = Math.hypot(dx, dy) || 1; const n = { x: -dy / Ln * w * 0.25, y: dx / Ln * w * 0.25 };
        if (bot.pattern === 'split') { ctx.fillStyle = bot.c2; quad(ctx, { x: part(Lg[0], kn, cover * 0.45).x - n.x, y: part(Lg[0], kn, cover * 0.45).y - n.y }, { x: e.x - n.x, y: e.y - n.y }, w * 0.5, w * 0.62); }
        else if (bot.pattern === 'usa') { ctx.fillStyle = bot.c2; quad(ctx, part(Lg[0], kn, cover * 0.78), part(Lg[0], kn, cover * 0.88), w + 0.8, w + 0.8); ctx.fillStyle = bot.c3 || '#f4f4f4'; quad(ctx, part(Lg[0], kn, cover * 0.88), e, w + 0.8, w + 0.8); const q = part(Lg[0], kn, cover * 0.45); ctx.fillRect(q.x - 0.9, q.y - 0.9, 1.8, 1.8); }
        else if (bot.pattern === 'emblem' || bot.pattern === 'stars') { ctx.fillStyle = bot.c3 || bot.c2; const q = part(Lg[0], kn, cover * 0.5); ctx.fillRect(q.x - 0.9, q.y - 0.9, 1.8, 1.8); } } }
    if (top.style === 'robe') { ctx.fillStyle = sk || (back ? shade(top.c1, -0.2) : top.c1); cap(ctx, Lg[0], part(kn, foot, 0.25), w + 2.2); if (!sk) { ctx.fillStyle = top.c2; cap(ctx, part(kn, foot, 0.12), part(kn, foot, 0.25), w + 2.4); } }
    if (look.legs && look.legs.style === 'fishnet' && !longLegs && !sk) { ctx.fillStyle = look.legs.c1; ctx.globalAlpha *= 0.42; cap(ctx, part(Lg[0], kn, cover || 0.2), kn, w); cap(ctx, kn, part(kn, foot, 1 - bootH), w * 0.92); ctx.globalAlpha = o.alpha ?? 1;
      ctx.fillStyle = shade(look.legs.c1, 0.1); for (let i = 0; i < 4; i++) { const q = part(kn, foot, 0.1 + i * 0.12); ctx.fillRect(q.x - 0.4, q.y - 0.4, 0.8, 0.8); } }
    const kp = look.knees;
    if (kp.style === 'pads' || kp.style === 'bigpads') { ctx.fillStyle = sk || (back ? shade(kp.c1, -0.2) : kp.c1); { const pw = w + (kp.style === 'bigpads' ? 1.8 : 1); quad(ctx, part(Lg[0], kn, kp.style === 'bigpads' ? 0.74 : 0.8), kn, pw, pw); quad(ctx, kn, part(kn, foot, kp.style === 'bigpads' ? 0.3 : 0.24), pw, pw); ctx.beginPath(); ctx.arc(kn.x, kn.y, pw / 2, 0, 7); ctx.fill(); } if (kp.c2 && kp.style === 'bigpads') { ctx.fillStyle = kp.c2; const q = part(kn, foot, 0.02); ctx.fillRect(q.x - 0.6, q.y - 0.6, 1.4, 1.4); } }
    else if (kp.style === 'brace') { ctx.fillStyle = sk || kp.c1; cap(ctx, part(Lg[0], kn, 0.85), part(kn, foot, 0.15), w + 0.4); }
    else if (kp.style === 'legwarmers') { ctx.fillStyle = sk || kp.c1; cap(ctx, part(kn, foot, 0.35), foot, w + 1.2); }
    if (look._hem) { const e = look._hem > 1 ? part(kn, foot, look._hem - 1) : kn; ctx.fillStyle = sk || (back ? shade(look.top.c1, -0.2) : look.top.c1); cap(ctx, Lg[0], e, w + 1.6); if (!sk && look.top.c2 !== look.top.c1) { ctx.fillStyle = look.top.c2; cap(ctx, part(Lg[0], e, 0.88), e, w + 1.7); } } // robe / long coat skirt
    const bt = look.boots; const bc = back ? shade(bt.c1, -0.2) : bt.c1;
    if (bt.style === 'bare') { ctx.fillStyle = sk || (back ? skinD : skin); cap(ctx, foot, toe, 3.2); }
    else if (bt.style === 'mma') { ctx.fillStyle = sk || bc; cap(ctx, part(kn, foot, 0.7), foot, w + 0.4); ctx.fillStyle = sk || (back ? skinD : skin); cap(ctx, foot, toe, 3); }
    else { ctx.fillStyle = sk || bc; if (bootH) cap(ctx, part(kn, foot, 1 - bootH), foot, w + 0.7); cap(ctx, foot, toe, 4); if (bt.c2) { ctx.fillStyle = bt.c2; if (bt.style === 'kick') cap(ctx, part(kn, foot, 0.3), part(kn, foot, 0.75), w * 0.5); else if (bootH > 0.2) quad(ctx, part(kn, foot, 1 - bootH), part(kn, foot, 1 - bootH + 0.09), w + 0.8, w + 0.8); } }
    if (o.tacks && o.tacks.soles > 0) { ctx.fillStyle = '#e8eef4'; for (let i = 0; i < Math.min(5, o.tacks.soles); i++) ctx.fillRect(foot.x - 1 + i * 1.1, foot.y - 2.4, 0.9, 0.9); }
  };
  const drawTorso = (pass) => {
    const hip = J.hip, sh = J.sh; const ww = W.waist + (pass ? 0 : 1.6), cw = W.chest + (pass ? 0 : 1.6);
    if (pass === 0) { ctx.fillStyle = OUT; quad(ctx, hip, sh, ww, cw); ctx.beginPath(); ctx.arc(sh.x, sh.y, cw / 2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(hip.x, hip.y, ww / 2, 0, 7); ctx.fill(); if (W.belly) { const m = part(hip, sh, 0.35); ctx.beginPath(); ctx.arc(m.x + Math.cos(J.tang) * W.belly, m.y - Math.sin(J.tang) * W.belly, ww / 2 + 1, 0, 7); ctx.fill(); } return; }
    const covered = ['tank', 'tee', 'singlet', 'jacket', 'rashguard', 'hoodie', 'gi', 'top', 'vest', 'jersey', 'suit', 'robe'].includes(top.style);
    ctx.fillStyle = sk || skin; quad(ctx, hip, sh, ww, cw); ctx.beginPath(); ctx.arc(sh.x, sh.y, cw / 2, 0, 7); ctx.fill();
    if (W.belly) { const m = part(hip, sh, 0.35); ctx.beginPath(); ctx.arc(m.x + Math.cos(J.tang) * W.belly, m.y - Math.sin(J.tang) * W.belly, ww / 2 + 0.2, 0, 7); ctx.fill(); }
    // muscle shading line
    if (!covered && !sk) { const fx = Math.cos(J.tang), fy = -Math.sin(J.tang); const mus = look.build === 'muscle' || look.build === 'athletic' || look.build === 'super';
      ctx.fillStyle = shade(skin, mus ? -0.3 : -0.2); const a1 = part(hip, sh, 0.7), b1 = part(hip, sh, 0.76); cap(ctx, { x: a1.x + fx * 0.6, y: a1.y + fy * 0.6 }, { x: b1.x + fx * (cw / 2 - 0.9), y: b1.y + fy * (cw / 2 - 0.9) }, 0.75);
      if (!fem && !W.belly) for (const k of [0.36, 0.5]) { const q = part(hip, sh, k); ctx.fillRect(q.x + fx * (ww / 2 - 1.6) - 0.4, q.y + fy * (ww / 2 - 1.6) - 0.4, 0.9, 0.9); }
      ctx.fillStyle = shade(skin, 0.18); const hl = part(hip, sh, 0.86); ctx.fillRect(hl.x + fx * (cw / 2 - 1.4) - 0.5, hl.y + fy * (cw / 2 - 1.4) - 0.5, 1, 1); }
    if (fem && !sk) { ctx.fillStyle = covered ? top.c1 : skin; const c1 = part(hip, sh, 0.72); ctx.beginPath(); ctx.arc(c1.x + Math.cos(J.tang) * (cw / 2 - 0.4), c1.y - Math.sin(J.tang) * (cw / 2 - 0.4), 2.2, 0, 7); ctx.fill(); }
    if (look.tattoo.style === 'chest' || look.tattoo.style === 'full') { ctx.fillStyle = look.tattoo.c1; const c1 = part(hip, sh, 0.75); ctx.globalAlpha *= 0.75; ctx.beginPath(); ctx.arc(c1.x + Math.cos(J.tang) * 2.2, c1.y - Math.sin(J.tang) * 2.2, 2.4, 0, 7); ctx.fill(); ctx.globalAlpha = o.alpha ?? 1; }
    if (look.tattoo.style === 'back' || look.tattoo.style === 'full') { ctx.fillStyle = look.tattoo.c1; const c1 = part(hip, sh, 0.6); ctx.globalAlpha *= 0.75; ctx.beginPath(); ctx.arc(c1.x - Math.cos(J.tang) * 3, c1.y + Math.sin(J.tang) * 3, 2.6, 0, 7); ctx.fill(); ctx.globalAlpha = o.alpha ?? 1; }
    if (covered) {
      ctx.fillStyle = sk || top.c1;
      const to = top.style === 'top' ? part(hip, sh, 0.62) : hip;
      quad(ctx, top.style === 'top' ? part(hip, sh, 0.6) : hip, sh, ww + 0.3, cw + 0.3); ctx.beginPath(); ctx.arc(sh.x, sh.y, cw / 2 + 0.15, 0, 7); ctx.fill();
      if (W.belly && top.style !== 'top') { const m = part(hip, sh, 0.35); ctx.beginPath(); ctx.arc(m.x + Math.cos(J.tang) * W.belly, m.y - Math.sin(J.tang) * W.belly, ww / 2 + 0.4, 0, 7); ctx.fill(); }
      if (!sk) { ctx.fillStyle = top.c2; if (top.style === 'suit') { const a = part(hip, sh, 0.18), b = part(hip, sh, 0.98); const off = { x: Math.cos(J.tang) * (cw / 2 - 1.3), y: -Math.sin(J.tang) * (cw / 2 - 1.3) }; quad(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, 2.4, 4.4); if (top.c3) { ctx.fillStyle = top.c3; quad(ctx, { x: a.x + off.x * 1.08, y: a.y + off.y * 1.08 }, { x: b.x + off.x * 1.08, y: b.y + off.y * 1.08 }, 0.6, 0.9); } }
        else if (top.style === 'jacket' || top.style === 'vest' || top.style === 'hoodie' || top.style === 'gi' || top.style === 'robe') { const a = part(hip, sh, 0.05), b = part(hip, sh, 0.95); const off = { x: Math.cos(J.tang) * (cw / 2 - 0.6), y: -Math.sin(J.tang) * (cw / 2 - 0.6) }; cap(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, 1.3); }
        else if (top.style === 'singlet' || top.style === 'tank') { const a = part(hip, sh, 0.45); ctx.fillRect(a.x - 1.5, a.y - 1, 3, 2); }
        else if (top.style === 'jersey') { quad(ctx, part(hip, sh, -0.05), part(hip, sh, 0.1), ww + 0.6, ww + 0.6); if (top.c3) { ctx.fillStyle = top.c3; const c0 = part(hip, sh, 0.66); ctx.beginPath(); ctx.arc(c0.x + Math.cos(J.tang) * 2.4, c0.y - Math.sin(J.tang) * 2.4, 2.3, 0, 7); ctx.fill(); ctx.fillStyle = top.c2; ctx.fillRect(c0.x + Math.cos(J.tang) * 2.4 - 0.6, c0.y - Math.sin(J.tang) * 2.4 - 1.6, 1.2, 1); } }
        else if (!top.pattern) patternOver(ctx, bot.pattern === 'solid' ? 'solid' : 'side', hip, sh, cw, top.c2, top.c3);
        if (top.pattern) topPattern(ctx, top, hip, sh, ww, cw, J); }
      if ((top.style === 'tank' || top.style === 'singlet') && !sk) { ctx.fillStyle = skin; const c = part(hip, sh, 0.95); ctx.beginPath(); ctx.arc(c.x + Math.cos(J.tang) * 1.8, c.y - Math.sin(J.tang) * 1.8, 2, 0, 7); ctx.fill(); }
    }
    // trunks / waist
    if (bot.style !== 'kilt' || true) { ctx.fillStyle = sk || bot.c1; const w2 = part(hip, sh, bot.style === 'briefs' ? 0.12 : 0.2); quad(ctx, part(hip, sh, -0.12), w2, ww + 0.8, ww + 0.6); ctx.beginPath(); ctx.arc(hip.x, hip.y, ww / 2 + 0.4, 0, 7); ctx.fill();
      if (!sk) { ctx.fillStyle = bot.c2; quad(ctx, part(hip, sh, bot.style === 'briefs' ? 0.08 : 0.15), w2, ww + 0.9, ww + 0.7); } }
    if (top.style === 'singlet' && !sk) { ctx.fillStyle = top.c1; quad(ctx, part(hip, sh, -0.1), part(hip, sh, 0.25), ww + 0.9, ww + 0.9); }
    for (const d of (look.decals || [])) { if (!d || !d.src) continue; const im = cachedImg(d.src); if (!im) continue; const slot = d.slot || 'chest'; if (slot === 'arm' || slot === 'leg') continue;
      let c = part(hip, sh, slot === 'waist' ? 0.1 : 0.62); let off = slot === 'back' ? -2.5 : slot === 'waist' ? 0 : 2.5; const sz = (d.size || 1) * (slot === 'waist' ? 4 : 6);
      ctx.save(); ctx.translate(c.x + Math.cos(J.tang) * off, c.y - Math.sin(J.tang) * off); ctx.rotate(-J.tang); ctx.scale(1, -1); ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz); ctx.restore(); }
    if (o.tacks && o.tacks.skin > 0) { ctx.fillStyle = '#eef3f8'; for (let i = 0; i < Math.min(14, o.tacks.skin); i++) { const q = part(hip, sh, 0.15 + ((i * 37) % 80) / 100); const side = (i % 2 ? 1 : -1) * ((i * 13) % 4); ctx.fillRect(q.x + Math.cos(J.tang) * side - 0.4, q.y - Math.sin(J.tang) * side - 0.4, 0.9, 0.9); } }
  };
  const hairSway = o.sway ?? Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) / 380 + sx * 0.09);
  const drawHead = (pass) => {
    const h = J.head; const hr = 4.3; const shape = look.head;
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(-J.ang); ctx.scale(HEAD_K, HEAD_K); // slightly big heads read better at pixel sizes
    const rx = shape === 'wide' ? 4.8 : shape === 'long' ? 3.9 : 4.2, ry = shape === 'long' ? 5.2 : shape === 'wide' ? 4.4 : 4.7;
    if (pass === 0) { ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(0, 0, rx + 0.9, ry + 0.9, 0, 0, 7); ctx.fill(); hairShape(ctx, look.hair.style, rx, ry, 0.9, null, null, look.face.style === 'mask' || look.face.style === 'luchamask', J.ang, hairSway); hatShape(ctx, look.hat, rx, ry, 0.9); ctx.restore(); return; }
    ctx.fillStyle = sk || skin; ctx.beginPath(); if (shape === 'square') { ctx.rect(-rx, -ry, rx * 2, ry * 2); } else ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill();
    // neck
    if (!sk) {
      const f = look.face, fc = look.facial;
      if (f.style === 'paint') { ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(0.5, 0, rx - 0.3, ry - 0.3, 0, 0, 7); ctx.fill(); ctx.fillStyle = f.c2; ctx.fillRect(1.5, 0.2, 3, 1.2); ctx.fillRect(1.6, -2.5, 2.4, 0.9); }
      if (f.style === 'halfpaint') { ctx.fillStyle = f.c1; ctx.fillRect(0, -1, rx, ry); }
      if (f.style === 'eyepaint') { ctx.fillStyle = f.c1; ctx.fillRect(1.2, 0, 3.4, 2); }
      if (f.style === 'skull') { ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(0.5, 0, rx - 0.2, ry - 0.2, 0, 0, 7); ctx.fill(); ctx.fillStyle = f.c2; ctx.fillRect(1.3, -0.6, 3.2, 2.9); ctx.fillRect(2.2, -3.4, 2.4, 1.3); if (f.c3 && f.c3 !== f.c2) { ctx.fillStyle = f.c3; ctx.fillRect(-0.4, 2.4, 4.6, 0.9); } } // full skull paint: base, eye socket + mouth, forehead accent
      if (f.style === 'mask' || f.style === 'openmask') { ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(0, 0.2, rx + 0.2, ry + 0.2, 0, 0, 7); ctx.fill(); ctx.fillStyle = f.c2; ctx.fillRect(1.2, -0.4, 3.3, 2.4); ctx.fillRect(-rx, 1.2, rx * 2, 0.9);
        if (f.style === 'openmask') { ctx.fillStyle = skin; ctx.fillRect(1.6, -3.6, 2.8, 2.4); } ctx.fillStyle = f.c3 || '#111'; ctx.fillRect(-0.8, ry - 1.2, 1.6, 2.4); }
      if (f.style === 'luchamask') { ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(0, 0.2, rx + 0.25, ry + 0.25, 0, 0, 7); ctx.fill(); // hood
        ctx.fillStyle = f.c2; ctx.beginPath(); ctx.ellipse(2.6, 0.8, 2.5, 1.9, 0.15, 0, 7); ctx.fill(); ctx.fillRect(-rx + 0.3, 0.2, 1.4, 1.8); // eye trim + laces side
        ctx.fillStyle = f.c3 || '#d4af37'; ctx.beginPath(); ctx.moveTo(1.0, 2.5); ctx.lineTo(2.6, ry + 0.2); ctx.lineTo(4.2, 2.3); ctx.closePath(); ctx.fill(); ctx.fillRect(-2.2, ry - 1.0, 4.2, 1.2); // forehead crest + crown stripe
        ctx.fillStyle = skin; ctx.fillRect(2.4, -3.0, 1.6, 1.0); }
      if (f.style === 'halfmask') { ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(0, 1, rx + 0.2, ry - 0.8, 0, Math.PI, 0, true); ctx.fill(); ctx.fillRect(-rx, -0.4, rx * 2 + 0.2, 1.8); ctx.fillStyle = f.c2; ctx.fillRect(1.6, 0.1, 2.8, 1.2); }
      const masked = f.style === 'mask' || f.style === 'halfmask' || f.style === 'openmask' || f.style === 'luchamask';
      if (!masked && f.style !== 'paint' && f.style !== 'skull') { ctx.fillStyle = shade(skin, -0.18); ctx.fillRect(-1.2, -0.8, 1.3, 1.9); /* ear */ ctx.fillRect(rx - 0.5, -1.3, 0.9, 1.3); /* nose */ }
      if (!masked) { ctx.fillStyle = look.hair.style === 'bald' ? shade(skin, -0.45) : look.hair.c1; ctx.fillRect(1.6, 1.7, 2.4, 0.6); /* brow */ }
      if (f.style !== 'sunglasses' && f.style !== 'visor') { ctx.fillStyle = '#f4f4f4'; ctx.fillRect(1.9, 0.25, 1.9, 1.35); }
      // eye
      ctx.fillStyle = masked ? '#f4f4f4' : '#1b1016';
      ctx.fillRect(2.8, 0.25, 1.0, 1.35);
      if (f.style === 'sunglasses') { ctx.fillStyle = f.c1 === '#ffffff' ? '#101014' : f.c1; ctx.fillRect(0.6, 0.0, 4, 1.6); }
      if (f.style === 'visor') { ctx.fillStyle = f.c1; ctx.fillRect(-1, 1.6, 5.4, 1.3); }
      if (f.style === 'eyepatch') { ctx.fillStyle = '#111'; ctx.fillRect(1.8, -0.2, 2.2, 2); ctx.fillRect(-rx, 1.2, rx * 2, 0.6); }
      // mouth line
      if (!['mask', 'luchamask'].includes(f.style)) { ctx.fillStyle = shade(skin, -0.4); ctx.fillRect(2.6, -2.6, 1.2, 0.5); }
      if (fc.style !== 'none' && f.style !== 'mask' && f.style !== 'luchamask') { ctx.fillStyle = fc.c1;
        if (fc.style === 'stubble') { ctx.globalAlpha *= 0.45; ctx.beginPath(); ctx.ellipse(1.2, -2.4, 3.2, 2.2, 0, 0, 7); ctx.fill(); ctx.globalAlpha = o.alpha ?? 1; }
        if (fc.style === 'mustache' || fc.style === 'horseshoe' || fc.style === 'goatee' || fc.style === 'fullbeard') ctx.fillRect(1.6, -2.0, 3.0, 0.9);
        if (fc.style === 'horseshoe') { ctx.fillRect(3.4, -4.2, 0.9, 2.6); }
        if (fc.style === 'goatee') ctx.fillRect(2.4, -4.6, 1.8, 2.2);
        if (fc.style === 'beard' || fc.style === 'fullbeard' || fc.style === 'chinstrap') { ctx.beginPath(); ctx.ellipse(1.0, -2.6, 3.6, fc.style === 'chinstrap' ? 1.6 : 2.5, 0, Math.PI * 0.95, Math.PI * 0.05 + Math.PI * 2, true); ctx.fill(); if (fc.style !== 'chinstrap') ctx.fillRect(-2, -3.6, 6, 2.2); }
        if (fc.style === 'longbeard') { ctx.beginPath(); ctx.moveTo(-1.5, -1.8); ctx.lineTo(4.6, -1.8); ctx.lineTo(3.2, -8.5); ctx.lineTo(0.6, -7.8); ctx.closePath(); ctx.fill(); }
      }
      hairShape(ctx, look.hair.style, rx, ry, 0, look.hair.c1, look.hair.c2, f.style === 'mask' || f.style === 'luchamask', J.ang, hairSway);
      hatShape(ctx, look.hat, rx, ry, 0);
      if (o.blood > 0) { ctx.fillStyle = '#b3001b'; ctx.globalAlpha = Math.min(1, 0.4 + o.blood); ctx.fillRect(0.5, 1.8, 3.6, 1.6); if (o.blood > 0.35) { ctx.fillRect(2.8, -3.5, 1.2, 5); ctx.fillRect(1.0, -4, 0.9, 5); } if (o.blood > 0.7) ctx.fillRect(-1.2, -3, 1, 6); ctx.globalAlpha = o.alpha ?? 1; }
    }
    ctx.restore();
  };
  // shadow-free; order: back arm, back leg, torso, front leg, head, front arm
  for (let pass = 0; pass < 2; pass++) {
    if (pass === 1) { drawLimbArm(J.ba, true, 1); drawLeg(J.bl, true, 1); drawTorso(1); drawLeg(J.fl, false, 1); drawHead(1); drawLimbArm(J.fa, false, 1); }
    else { drawLimbArm(J.ba, true, 0); drawLeg(J.bl, true, 0); drawTorso(0); drawLeg(J.fl, false, 0); drawHead(0); drawLimbArm(J.fa, false, 0); }
  }
  if (o.blood > 0.5 && !o.flash) { const c = part(J.hip, J.sh, 0.8); ctx.fillStyle = '#9e0016'; ctx.globalAlpha = 0.8; ctx.fillRect(c.x + Math.cos(J.tang) * 3.2, c.y - Math.sin(J.tang) * 3.2 - 3, 1.1, 4); ctx.globalAlpha = 1; }
  // no worn belt (owner 2026-12-29 04:26): champions don't wear their belt once the bell rings; it sits on the ringside podium
  ctx.restore();
  return J;
}
// printed art on a covered top (top.pattern): tie-dye bands, stars & stripes, dark scale print, skull tee, hem stripe
function topPattern(ctx, top, hip, sh, ww, cw, J) { const fx = Math.cos(J.tang), fy = -Math.sin(J.tang); const P = top.pattern;
  if (P === 'tiedye') { ctx.fillStyle = top.c2; quad(ctx, part(hip, sh, 0.55), part(hip, sh, 0.72), cw * 0.9, cw * 0.95); ctx.fillStyle = top.c3 || top.c2; quad(ctx, part(hip, sh, 0.82), part(hip, sh, 1.0), cw * 0.95, cw); ctx.fillStyle = '#1a1424'; const c0 = part(hip, sh, 0.42); ctx.beginPath(); ctx.arc(c0.x + fx * 1.8, c0.y + fy * 1.8, 1.9, 0, 7); ctx.fill(); ctx.fillStyle = '#f2f2f2'; ctx.fillRect(c0.x + fx * 1.8 - 0.4, c0.y + fy * 1.8, 1, 1); }
  else if (P === 'usa') { for (const k of [0.3, 0.46]) { ctx.fillStyle = top.c2; quad(ctx, part(hip, sh, k), part(hip, sh, k + 0.08), ww + 0.6, ww + 0.8); ctx.fillStyle = top.c3 || '#f4f4f4'; quad(ctx, part(hip, sh, k + 0.08), part(hip, sh, k + 0.16), ww + 0.7, ww + 0.9); } }
  else if (P === 'scales') { ctx.fillStyle = top.c2; for (let i = 0; i < 6; i++) { const q = part(hip, sh, 0.25 + i * 0.12); const sd = (i % 2 ? 1.6 : -0.4); ctx.fillRect(q.x + fx * sd - 0.6, q.y + fy * sd - 0.5, 1.4, 1); } }
  else if (P === 'skull') { ctx.fillStyle = top.c3 || '#f0f0f0'; const c0 = part(hip, sh, 0.68); ctx.beginPath(); ctx.arc(c0.x + fx * 2.2, c0.y + fy * 2.2, 1.9, 0, 7); ctx.fill(); ctx.fillStyle = top.c2; ctx.fillRect(c0.x + fx * 2.2 - 0.9, c0.y + fy * 2.2 - 2.6, 1.8, 1); }
  else if (P === 'hem') { ctx.fillStyle = top.c2; quad(ctx, part(hip, sh, -0.02), part(hip, sh, 0.12), ww + 0.7, ww + 0.7); } }
// uploaded images on limbs (tattoos / arm & leg prints): drawn along the limb, mid upper-arm / thigh
function limbDecals(ctx, look, slot, a, b, c, w) { for (const d of (look.decals || [])) { if (!d || !d.src || d.slot !== slot) continue; const im = cachedImg(d.src); if (!im) continue;
  const m = part(a, b, slot === 'leg' ? 0.55 : 0.5), ang = Math.atan2(b.y - a.y, b.x - a.x); const sz = (d.size || 1) * (slot === 'leg' ? 5 : 4.2);
  ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(ang + Math.PI / 2); ctx.scale(1, -1); ctx.globalAlpha *= d.kind === 'tattoo' ? 0.85 : 1; ctx.drawImage(im, -sz * 0.4, -sz / 2, sz * 0.8, sz); ctx.restore(); } }
// headwear over the hair, in head-local units (+x = face side, +y up); e > 0 = outline pass (shape grown by e, outline colour)
function hatShape(ctx, h, rx, ry, e) { const st = h && h.style; if (!st || st === 'none') return; const c1 = e ? OUT : h.c1, c2 = e ? OUT : (h.c2 || h.c1);
  const crown = (y0, k = 0) => { ctx.beginPath(); ctx.ellipse(-0.3, y0, rx + 0.5 + e + k, ry - y0 + 0.7 + e, 0, 0, Math.PI); ctx.fill(); };
  ctx.fillStyle = c1;
  switch (st) {
    case 'cap': crown(2.3); ctx.fillStyle = c2; ctx.fillRect(rx - 1.0 - e, 2.0 - e, 4.0 + e * 2, 1.0 + e * 2); break;
    case 'backcap': crown(2.3); ctx.fillStyle = c2; ctx.fillRect(-rx - 2.6 - e, 2.2 - e, 3.4 + e * 2, 1.0 + e * 2); break;
    case 'beanie': crown(2.0, 0.1); ctx.fillStyle = c2; ctx.fillRect(-rx - 0.6 - e, 2.0 - e, rx * 2 + 1.2 + e * 2, 1.2 + e * 2); break;
    case 'headband': ctx.fillRect(-rx - 0.4 - e, 2.5 - e, rx * 2 + 0.8 + e * 2, 1.2 + e * 2); if (!e && h.c2 && h.c2 !== h.c1) { ctx.fillStyle = h.c2; ctx.fillRect(-rx - 0.4, 2.9, rx * 2 + 0.8, 0.45); } break;
    case 'bandana': crown(2.4); ctx.fillRect(-rx - 2.2 - e, 1.4 - e, 2.2 + e * 2, 1.6 + e * 2); if (!e) { ctx.fillStyle = c2; for (let i = 0; i < 3; i++) ctx.fillRect(-2.6 + i * 2.2, 3.4 + (i % 2) * 0.8, 0.8, 0.8); } break;
    case 'bucket': crown(2.6, -0.6); ctx.fillStyle = c2; ctx.fillRect(-rx - 1.6 - e, 2.1 - e, rx * 2 + 3.4 + e * 2, 0.9 + e * 2); break;
    case 'cowboy': ctx.beginPath(); ctx.ellipse(-0.2, 3.0, 3.2 + e, 2.9 + e, 0, 0, Math.PI); ctx.fill(); ctx.fillRect(-3.6 - e, 2.6 - e, 6.8 + e * 2, 1.4 + e); // crown
      ctx.fillStyle = c1; ctx.fillRect(-rx - 2.8 - e, 2.4 - e, rx * 2 + 5.6 + e * 2, 1.0 + e * 2); ctx.fillRect(-rx - 2.8 - e, 2.4 - e, 1.0 + e * 2, 2.0 + e * 2); ctx.fillRect(rx + 1.8 - e, 2.4 - e, 1.0 + e * 2, 2.0 + e * 2); // brim, curled tips
      if (!e && h.c2 && h.c2 !== h.c1) { ctx.fillStyle = h.c2; ctx.fillRect(-3.4, 3.4, 6.4, 0.6); } break; // hat band
    case 'beret': ctx.beginPath(); ctx.ellipse(-0.9, 3.3, rx + 1.3 + e, 1.5 + e, -0.14, 0, Math.PI * 2); ctx.fill(); crown(2.6, -0.3); // soft flat crown slouched to the back
      ctx.fillStyle = c2; ctx.fillRect(-rx - 0.2 - e, 2.3 - e, rx * 2 + 0.4 + e * 2, 0.7 + e * 2); ctx.fillStyle = c1; ctx.fillRect(-0.8 - e, 4.6 - e, 0.9 + e * 2, 0.9 + e * 2); break; // band, top tab
  }
}
// Hair, in head-local units (+x = face side, +y up; head ellipse rx × ry; ear at x -1.2..0.1, y -0.8..1.1; brow y 1.7..2.3).
// e > 0 = outline pass (same shapes filled + stroked in the outline colour, grown by e). ang = head angle (rad): hanging hair
// (long, shoulder, ponytail tail, locs…) is counter-rotated so it hangs with gravity; sw = sway (-1..1) for tails and long hair.
// Short / medium styles leave a forehead under the hairline, a sideburn and the ear showing (no skull-cap); long styles add
// volume on top, a side lock over the ear and a mass hanging past the neck with darker strands and a c2 highlight.
export const HAIR_HANG = ['long', 'shoulder', 'halfshave', 'wild', 'dreads', 'braids', 'locs'];
function hairShape(ctx, st, rx, ry, e, c1, c2, masked, ang = 0, sw = 0) {
  if (!st || st === 'bald') return;
  const out = e > 0, hangOk = st === 'ponytail' || st === 'mohawk' || HAIR_HANG.includes(st) || st === 'mullet' || st === 'swept' || st === 'medium';
  if (masked && !['ponytail', 'long', 'mohawk', 'shoulder', 'dreads', 'braids', 'locs', 'halfshave', 'wild'].includes(st)) return;
  const dark = out ? OUT : shade(c1, -0.25), hi = out ? null : c2 && c2 !== c1 ? c2 : shade(c1, 0.22); // c2 = highlight; same as c1 → a lighter tone (crisp.js adds it to the palette)
  ctx.fillStyle = out ? OUT : c1; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const fin = () => { ctx.fill(); if (out) { ctx.lineWidth = e * 2; ctx.stroke(); } };
  const poly = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); fin(); };
  const line = (col, w, pts) => { if (out) return; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); ctx.restore(); };
  const grav = (k = 0.75) => Math.max(-1.3, Math.min(1.3, ang * k)) + sw * 0.07; // hang with gravity + a little sway
  // hair on top of the head with a real hairline: forehead skin between brow and hairline, sideburn in front of the ear,
  // hair behind the ear down to the nape. vol = height above the skull, hl = front hairline y, back = nape y, sb = sideburn bottom y
  const top = (vol = 0.4, hl = 3.35, back = -3.0, sb = -0.5, ear = true) => {
    if (masked) return;
    const ax = rx + 0.3 + vol * 0.3, ay = ry + vol - 0.25;
    const a0 = Math.asin(Math.min(0.95, (hl + 0.1 - 0.25) / ay)); ctx.beginPath(); ctx.moveTo(1.9, hl - 0.25); ctx.lineTo(-0.25 + ax * Math.cos(a0) - 0.4, hl); ctx.ellipse(-0.25, 0.25, ax, ay, 0, a0, Math.PI + 0.78, false);
    if (ear) { ctx.lineTo(-rx + 0.7, back); ctx.lineTo(-1.35, back + 0.5); ctx.lineTo(-1.35, 1.35); ctx.lineTo(-0.5, 1.85); ctx.lineTo(0.25, 1.55); ctx.lineTo(0.3, sb); ctx.lineTo(0.95, sb); ctx.lineTo(1.05, 2.35); }
    else { ctx.lineTo(-rx + 0.5, back); ctx.lineTo(1.0, back); ctx.lineTo(1.05, 2.35); }
    ctx.closePath(); fin();
    if (!out) { // strands swept back over the crown + highlight
      line(dark, 0.45, [1.6, hl + vol * 0.6 + 0.6, -0.6, ry + vol * 0.5 - 0.2, -2.6, ry * 0.55]);
      if (hi) line(hi, 0.6, [2.4, hl + vol * 0.5 + 0.35, 0.2, ry + vol - 0.5, -1.8, ry + vol * 0.4 - 0.6]); }
  };
  // hair hanging from the back of the head: anchored behind the crown, hangs with gravity; len = drop below the anchor
  const hang = (len, wTop, wBot, flick = 0) => {
    ctx.save(); ctx.translate(-rx + 1.0, 1.0); ctx.rotate(grav());
    const L = -len, z = [];
    for (let i = 0; i <= 4; i++) z.push(1.9 - (1.9 + wBot) * (i / 4), L + (i % 2 ? 0.9 : 0) - (i === 4 ? flick : 0)); // ragged ends, inner → outer
    poly([2.2, 0.6, 2.15, -len * 0.35, ...z, -wBot, L + 1.2, -wTop - 0.3, -len * 0.35, -wTop, 0.9]);
    if (!out) { for (let i = 0; i < 3; i++) { const x = 1.3 - i * (1.2 + wBot * 0.25); line(dark, 0.4, [x + 0.3, -0.6, x, L * 0.55, x - 0.2, L + 1.6]); }
      if (hi) line(hi, 0.55, [-wTop * 0.4 + 0.4, 0.2, -wTop * 0.5 + 0.2, L * 0.45]); }
    ctx.restore();
  };
  const sideLock = (bot = -3.8) => poly([1.15, 2.6, 1.25, bot + 0.4, 0.4, bot, -1.7, bot + 0.5, -1.7, 1.9]); // falls over the ear to the jaw
  switch (st) {
    case 'buzz': if (!out) { ctx.globalAlpha *= 0.7; top(0, 3.45, -2.8, 0.2); ctx.globalAlpha /= 0.7; } break;
    case 'crew': top(0.2, 3.45, -2.9, -0.2); break;
    case 'short': top(0.45, 3.35, -3.0, -0.5); break;
    case 'slick': top(0.25, 3.50, -3.2, -0.3); if (!out) line(hi || dark, 0.5, [2.6, 3.6, -0.5, 4.0, -3.3, 2.0]); break;
    case 'spiky': top(0.3, 3.35, -2.9, -0.3); for (let i = 0; i < 4; i++) poly([-3 + i * 2, ry - 0.3, -1.6 + i * 2.1, ry + 2.6 - (i === 0 ? 0.6 : 0), -0.8 + i * 2, ry - 0.4]); break;
    case 'quiff': top(0.4, 3.45, -2.9, -0.3); ctx.beginPath(); ctx.ellipse(1.4, ry + 0.4, 3.4, 1.9, -0.2, 0, 7); fin(); if (!out && hi) line(hi, 0.55, [3.4, ry + 0.9, 0.4, ry + 1.6]); break;
    case 'twists': top(0.1, 3.45, -2.6, 0.2); for (let i = 0; i < 4; i++) poly([-2.6 + i * 1.6, ry - 0.6, -2.6 + i * 1.6, ry + 1.8 - (i % 2) * 0.6, -1.4 + i * 1.6, ry + 1.8 - (i % 2) * 0.6, -1.4 + i * 1.6, ry - 0.6]); break;
    case 'faux': if (!masked) { ctx.globalAlpha *= out ? 1 : 0.55; top(0, 3.45, -2.6, 0.4); ctx.globalAlpha /= out ? 1 : 0.55; } poly([-2.8, ry - 0.8, -2.0, ry + 1.8, 2.4, ry + 1.6, 2.9, ry - 0.6]); break;
    case 'mohawk': poly([-3.4, ry - 1.2, -2.6, ry + 2.9, 2.2, ry + 3.3, 3.2, ry - 0.8]); if (!out && hi) line(hi, 0.6, [-2.2, ry + 2.2, 2.0, ry + 2.6]); break;
    case 'sidecut': ctx.beginPath(); ctx.ellipse(0.8, ry - 0.5, rx - 0.5, 2.3, 0, 0, 7); fin(); if (!out && hi) line(hi, 0.5, [-2.2, ry + 0.9, 3.2, ry + 0.8]); break;
    case 'curly': case 'afro': { const R = st === 'afro' ? 2.4 : 1.3; ctx.beginPath(); ctx.moveTo(rx * 0.7, 2.9); ctx.ellipse(-0.6, 1.2, rx + R, ry + R * 0.8, 0, 0.55, Math.PI + 0.85, false); ctx.lineTo(-1.35, -1.2); ctx.lineTo(-1.35, 1.4); ctx.lineTo(0.3, 1.6); ctx.lineTo(0.4, -0.3); ctx.lineTo(1.0, -0.3); ctx.lineTo(1.1, 2.4); ctx.closePath(); fin();
      if (!out) for (let i = 0; i < 6; i++) { const a = 0.9 + i * 0.42; ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(-0.6 + Math.cos(a) * (rx + R - 1.1), 1.2 + Math.sin(a) * (ry + R * 0.8 - 1.1), 0.45, 0, 7); ctx.fill(); } break; }
    case 'medium': hang(6.4, 1.0, 1.4, 0.5); top(0.55, 3.35, -3.1, -0.6); break; // collar length, ears showing
    case 'swept': hang(6.6, 1.3, 1.9, 0.9); top(1.05, 3.40, -3.1, -0.4); if (!masked) { ctx.beginPath(); ctx.ellipse(1.0, ry + 0.5, 3.2, 1.5, -0.12, 0, 7); fin(); if (!out) { line(dark, 0.45, [3.4, ry + 0.8, 0.6, ry + 1.6, -2.4, ry + 0.6]); if (hi) line(hi, 0.65, [3.0, ry + 1.15, 0.2, ry + 1.75, -2.0, ry + 1.0]); } } break; // feathered, swept back with volume, ends at the collar (Ric Flair)
    case 'mullet': hang(7.4, 0.9, 1.3, 0.6); top(0.4, 3.35, -3.0, -0.5); break;
    case 'shoulder': hang(9.2, 1.2, 1.8, 0.6); top(0.6, 3.25, -3.2, -0.5, false); if (!masked) sideLock(-3.6); break;
    case 'long': case 'halfshave': case 'wild': hang(12.4, 1.4, 2.4, 0.8); top(st === 'wild' ? 1.0 : 0.75, 2.85, -3.2, -0.5, false); if (!masked) { if (st !== 'halfshave') sideLock(-4.4); else if (!out) { ctx.fillStyle = shade(c1, -0.2); ctx.globalAlpha *= 0.5; ctx.fillRect(-1.3, -1.6, 2.6, 3.2); ctx.globalAlpha /= 0.5; } }
      if (st === 'wild' && !masked) for (let i = 0; i < 6; i++) { const a = 1.35 + i * 0.36; ctx.beginPath(); ctx.arc(-0.4 + Math.cos(a) * (rx + 0.9), 0.4 + Math.sin(a) * (ry + 0.7), 1.25, 0, 7); fin(); } break; // big untamed mane: curly bumps round the crown and back
    case 'ponytail': { top(0.25, 3.45, -2.6, -0.3); // tied back: hair slicked to a band behind the crown, tail hangs and sways
      ctx.save(); ctx.translate(-rx - 0.1, 1.5); ctx.rotate(grav(0.85) - 0.45 - sw * 0.14); // tail angles out behind the head, then hangs
      poly([0.9, 0.6, -1.1, 0.8, -1.9, -2.6, -1.8, -6.4, -1.0, -9.2, -0.3, -7.6, 0.4, -4.4, 1.0, -1.4]);
      if (!out) { line(dark, 0.4, [-0.2, -0.8, -1.0, -4.4, -0.8, -7.6]); if (hi) line(hi, 0.5, [-1.2, -1.0, -1.4, -4.0]); ctx.fillStyle = shade(c1, -0.4); ctx.fillRect(-1.2, -0.6, 2.1, 0.9); } // tie band
      ctx.restore(); break; }
    case 'bun': case 'topknot': top(0.2, 3.45, -2.6, -0.3); ctx.beginPath(); ctx.arc(st === 'bun' ? -rx + 0.2 : -1.2, st === 'bun' ? 2.2 : ry + 1.1, 1.9, 0, 7); fin(); if (!out) { ctx.fillStyle = shade(c1, -0.4); if (st === 'bun') ctx.fillRect(-rx + 1.0, 1.4, 0.7, 1.6); else ctx.fillRect(-2.2, ry - 0.5, 2.0, 0.6); } break; // man-bun / top knot with tie
    case 'dreads': case 'braids': case 'locs': { top(0.35, 3.35, -2.9, -0.4, st !== 'locs'); const n = st === 'locs' ? 5 : 4, len = st === 'braids' ? 12.5 : st === 'dreads' ? 10 : 8.6;
      ctx.save(); ctx.translate(-rx + 1.2, 1.4); ctx.rotate(grav());
      for (let i = 0; i < n; i++) { const x = 1.6 - i * 1.25; poly([x + 0.55, 0.4, x - 0.55, 0.4, x - 0.6 - (i % 2) * 0.2, -len + (i % 2) * 1.2, x + 0.5, -len + (i % 2) * 1.2]); if (!out && st === 'braids') for (let k = 1; k < 6; k++) line(dark, 0.35, [x - 0.5, -k * len / 6, x + 0.45, -k * len / 6 - 0.6]); }
      ctx.restore(); if (st === 'locs' && !masked) for (let i = 0; i < 3; i++) poly([-1.5 + i * 1.6, ry - 0.4, -1.5 + i * 1.6, ry + 1.4, -0.4 + i * 1.6, ry + 1.4, -0.4 + i * 1.6, ry - 0.4]); break; }
    case 'bob': top(0.55, 3.25, -3.0, -0.5, false); poly([-rx - 0.6, 1.5, -rx - 0.7, -3.6, 1.2, -3.4, 1.3, 2.6]); if (!out) line(dark, 0.4, [-1.0, 1.0, -1.2, -3.0]); break;
    case 'pigtails': top(0.3, 3.35, -2.8, -0.4); for (const [x, y] of [[-rx - 1, -1], [-rx + 0.6, -4.2]]) { ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); fin(); } break;
    default: top(0.4, 3.35, -3.0, -0.5);
  }
}
