// Procedural layered pixel wrestlers. Every part is drawn from data so the editor can swap/recolor it.
import { shade, cachedImg, lerp } from '../engine/util.js';
import { drawFaceHD, hairHD } from './face-hd.js';
import { sinCaraMask } from './mask-sincara.js';
import { hbkLegs, flairRobeTorso, flairRobeHem, flairWing, flairCuff, rfBoot } from './legends08.js'; // premium DLC pack: Shawn Michaels + Ric Flair (2008) gear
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
  salute: { t: -3, n: 6, bs: 118, be: 70, fs: 8, fe: 22 }, vestgrab: { t: -6, n: 10, fs: 18, fe: 118, bs: 14, be: 116 }, // premium DLC pack v3: far-hand salute (Cena), both fists gripping the vest lapels (Cardona) — face left clear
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
export const HAIR_STYLES = ['bald', 'buzz', 'short', 'crew', 'spiky', 'mohawk', 'faux', 'slick', 'curly', 'afro', 'mullet', 'shoulder', 'long', 'ponytail', 'bun', 'topknot', 'dreads', 'braids', 'sidecut', 'bob', 'pigtails', 'wild', 'twists', 'quiff', 'halfshave', 'locs', 'swept', 'medium', 'mane', 'fade', 'fadetop', 'buzzfade', 'twistbraids', 'hipony']; // hipony: high ponytail, long tail down the back (DLC 2027-01-02, Charlotte Flair)
export const FACIAL = ['none', 'stubble', 'mustache', 'horseshoe', 'goatee', 'beard', 'fullbeard', 'longbeard', 'chinstrap'];
export const FACE = ['none', 'paint', 'halfpaint', 'eyepaint', 'mask', 'halfmask', 'openmask', 'sunglasses', 'visor', 'eyepatch', 'skull', 'luchamask', 'streakpaint', 'crowpaint', 'stitchmask', 'nosemask', 'tribalpaint', 'sincaramask'];
// stitchmask (Abyss TNA 2005): face mask from the forehead to just under the mouth, stitched mouth panel (c2), sheen (c3), chin + hair left free;
// nosemask (Abyss TNA 2010): mask over the forehead, eyes and nose (c1) with skin showing round the eyes, trim (c2); mouth + jaw free
/** headwear worn in the ring/entrance: caps (brim front/back), beanie, headband, bandana, bucket hat, cowboy hat, beret */
export const HATS = ['none', 'cap', 'backcap', 'beanie', 'headband', 'bandana', 'bucket', 'cowboy', 'beret', 'wrap'];
export const TOPS = ['bare', 'tank', 'tee', 'singlet', 'jacket', 'vest', 'rashguard', 'top', 'hoodie', 'gi', 'jersey', 'suit', 'robe', 'corset'];
// top.pattern (printed gear art on covered tops) and lower-leg wear (hosiery); added for the One More Run legends looks
export const TOP_PATTERNS = ['solid', 'tiedye', 'usa', 'scales', 'skull', 'hem', 'chestprint', 'boxprint', 'vneck', 'abyss10', 'zigzag', 'mdkprint', 'codycoat'];
// vneck (Abyss TNA 2005): shirt open in a deep V to mid-chest (skin) with a lace strip (c2) below it and studs (c3) round the armholes;
// abyss10 (Abyss TNA 2010): white piping (c2) round the V collar + armholes and a small white symbol (c3) on the chest
export const LEGWEAR = ['none', 'fishnet'];
export const BOTTOMS = ['briefs', 'trunks', 'shorts', 'tights', 'pants', 'mma', 'jeans', 'kilt', 'skirt', 'gladiator', 'jorts'];
export const PATTERNS = ['solid', 'stripe', 'side', 'flame', 'stars', 'split', 'check', 'camo', 'lace', 'cross', 'emblem', 'usa', 'trim', 'longflame', 'piping', 'denim', 'woodland', 'cody26']; // piping: thin side-seam stripe in c3 (c2 stays the waistband) — Abyss 2010's leather pants
export const ARMS = ['bare', 'elbowpad', 'sleeve', 'tape', 'gauntlet', 'armband', 'longsleeve', 'cutsleeve', 'onesleeve', 'onearmband'];
export const GLOVES = ['none', 'wrist', 'fingerless', 'mma', 'boxing', 'tape', 'stripes', 'longtape', 'spike'];
// neckwear (Total Nonstop Pack, 2026-12-29: Brother Devon's chain): look.neck = { style, c1 }
export const NECKWEAR = ['none', 'chain', 'bigchain', 'bandana', 'beads'];
export const KNEES = ['none', 'pads', 'bigpads', 'brace', 'legwarmers', 'legsleeve']; // legsleeve: thigh-high printed leg sleeve (DLC 2027-01-02, Charlotte Flair)
export const BOOTS = ['short', 'tall', 'kick', 'sneakers', 'bare', 'mma', 'shoes', 'cowboy'];
export const TATTOOS = ['none', 'sleeve', 'tribal', 'forearm', 'chest', 'full', 'back', 'leg', 'tribalfull', 'tribalarms', 'samoan', 'script'];
/** entrance attire, worn only while the wrestler makes the entrance (drawWrestler option `robe`) */
export const ROBES = ['none', 'robe', 'jacket', 'coat', 'hoodie', 'vest', 'tee', 'mantle'];
export const HEADS = ['round', 'square', 'long', 'wide', 'jaw']; // jaw: rounded skull + square jaw (premium DLC pack 2027-01-02: Cena, Cardona)
/** the head's outline in head-local units (+x = face, +y = up); 'jaw' = rounded cranium and back of the head, flat face, square jaw corner */
export function headPathS(ctx, shape, rx, ry, g = 0) { ctx.beginPath();
  if (shape === 'square') { ctx.rect(-rx - g, -ry - g, (rx + g) * 2, (ry + g) * 2); return; }
  if (shape === 'jaw') { const X = rx + g, Y = ry + g; ctx.moveTo(X, 0.6); ctx.ellipse(0, 0.6, X, Y - 0.6, 0, 0, Math.PI, false); ctx.quadraticCurveTo(-X, -Y * 0.55, -X * 0.42, -Y * 0.86); ctx.lineTo(X * 0.42, -Y); ctx.quadraticCurveTo(X * 0.93, -Y - 0.05, X * 0.97, -Y * 0.72); ctx.lineTo(X, 0.6); ctx.closePath(); return; }
  ctx.ellipse(0, 0, rx + g, ry + g, 0, 0, 7); }

export function defaultLook() {
  return { height: 185, build: 'normal', body: 'm', skin: '#c99068', head: 'round',
    hair: { style: 'short', c1: '#2a1a10', c2: '#5a3a20' }, facial: { style: 'none', c1: '#2a1a10' },
    face: { style: 'none', c1: '#ffffff', c2: '#c0182a', c3: '#101010' },
    top: { style: 'bare', c1: '#202020', c2: '#e0e0e0', c3: '#c0182a' },
    bottom: { style: 'trunks', c1: '#1840b0', c2: '#ffffff', c3: '#c0182a', pattern: 'stripe' },
    arms: { style: 'bare', c1: '#202020' }, gloves: { style: 'none', c1: '#f0f0f0' },
    knees: { style: 'pads', c1: '#202020', c2: '#ffffff' }, boots: { style: 'tall', c1: '#202020', c2: '' },
    tattoo: { style: 'none', c1: '#203050' }, robe: { style: 'none', c1: '#202020', c2: '#d4af37' }, hat: { style: 'none', c1: '#202020', c2: '#f0f0f0' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: '#d4b860' }, decals: [] };
}
export function normLook(l) { const d = defaultLook(); l = l || {}; const o = Object.assign({}, d, l); for (const k of ['hair', 'facial', 'face', 'top', 'bottom', 'arms', 'gloves', 'knees', 'boots', 'tattoo', 'robe', 'hat', 'legs', 'neck']) o[k] = Object.assign({}, d[k], l[k] || {}); o.decals = (l.decals || []).slice(0, 6); return o; }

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
function capPath(ctx, a, b, w) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001, nx = -dy / L * w / 2, ny = dx / L * w / 2;
  ctx.beginPath(); ctx.moveTo(a.x + nx, a.y + ny); ctx.lineTo(b.x + nx, b.y + ny); ctx.arc(b.x, b.y, w / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true); ctx.lineTo(a.x - nx, a.y - ny); ctx.arc(a.x, a.y, w / 2, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, true); ctx.closePath(); }
function cap(ctx, a, b, w) { capPath(ctx, a, b, w); ctx.fill(); }
function quadPath(ctx, a, b, wa, wb) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001, nx = -dy / L, ny = dx / L; ctx.moveTo(a.x + nx * wa / 2, a.y + ny * wa / 2); ctx.lineTo(b.x + nx * wb / 2, b.y + ny * wb / 2); ctx.lineTo(b.x - nx * wb / 2, b.y - ny * wb / 2); ctx.lineTo(a.x - nx * wa / 2, a.y - ny * wa / 2); ctx.closePath(); }
function part(a, b, k) { return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
function quad(ctx, a, b, wa, wb) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001, nx = -dy / L, ny = dx / L;
  ctx.beginPath(); ctx.moveTo(a.x + nx * wa / 2, a.y + ny * wa / 2); ctx.lineTo(b.x + nx * wb / 2, b.y + ny * wb / 2); ctx.lineTo(b.x - nx * wb / 2, b.y - ny * wb / 2); ctx.lineTo(a.x - nx * wa / 2, a.y - ny * wa / 2); ctx.closePath(); ctx.fill(); }

// --- realism helpers (2026-12-29): tapered limbs, cylinder shading, mixed tones (all colours stay in the crisp palette: see lookTones)
function limb(ctx, a, b, wa, wb) { quad(ctx, a, b, wa, wb); ctx.beginPath(); ctx.arc(a.x, a.y, wa / 2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(b.x, b.y, wb / 2, 0, 7); ctx.fill(); }
const LX = 0.5, LY = 0.866; // key light: above and in front of the wrestler (local units: +x = the way he faces, +y = up)
function awayN(a, b) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001; let nx = -dy / L, ny = dx / L; if (nx * LX + ny * LY > 0) { nx = -nx; ny = -ny; } return { x: nx, y: ny }; }
/** cylinder shading over a limb / torso segment already filled: core shadow on the side away from the light, thin highlight on the lit side */
function tone(ctx, a, b, wa, wb, dark, lite) { const n = awayN(a, b);
  if (dark) { ctx.fillStyle = dark; quad(ctx, { x: a.x + n.x * wa * 0.25, y: a.y + n.y * wa * 0.25 }, { x: b.x + n.x * wb * 0.25, y: b.y + n.y * wb * 0.25 }, wa * 0.5, wb * 0.5); }
  if (lite) { ctx.fillStyle = lite; quad(ctx, { x: a.x - n.x * wa * 0.27, y: a.y - n.y * wa * 0.27 }, { x: b.x - n.x * wb * 0.27, y: b.y - n.y * wb * 0.27 }, wa * 0.16, wb * 0.16); } }
export function mixHex(a, b, k) { const A = parseInt((a || '#888888').slice(1), 16), B = parseInt((b || '#888888').slice(1), 16); const ch = s => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join(''); }
export const TONE_D = -0.16, TONE_L = 0.14; // shading steps (crisp.js adds both shades of every look colour to the palette)
const dk = c => shade(c, TONE_D), lt = c => shade(c, TONE_L);
/** colours drawWrestler mixes that are not a plain shade of one look colour (stubble, tattoo ink): crisp.js adds them to the palette */
export function lookTones(look) { const sk = look.skin || '#c99068', out = [];
  if (look.facial && look.facial.c1) out.push(mixHex(sk, look.facial.c1, 0.45));
  if (look.tattoo && look.tattoo.style && look.tattoo.style !== 'none') { out.push(mixHex(sk, look.tattoo.c1, 0.72)); out.push(mixHex(sk, look.tattoo.c1, 0.45)); if (look.tattoo.style === 'tribalarms') { const k = mixHex(sk, look.tattoo.c1, 0.88); out.push(k, shade(k, -0.2)); } }
  return out; }
// body widths: the build's base widths nudged by the billed weight for the billed height (BMI), so two "heavy" wrestlers of different
// size don't look identical; women get a narrower waist and ribcage and fuller hips.
// look.belly (optional, 0..1) scales how far the gut sticks out for a heavy/super build, so a thick powerhouse keeps the build's width
// without a protruding belly (owner 2026-12-30, Abyss: "isn't that fat"); unset = the build's full belly.
const BUILD_BMI = { slim: 23.5, normal: 26.5, athletic: 28, muscle: 30.5, heavy: 34, super: 39 };
const dimCache = new WeakMap();
export function bodyDims(look) { let d = dimCache.get(look); if (d) return d; const b = BUILDS[look.build] || BUILDS.normal, fem = look.body === 'f';
  const hm = (look.height || 185) / 100, bmi = look.weight ? look.weight / (hm * hm) : 0, ref = BUILD_BMI[look.build] || 27;
  const k = bmi ? Math.max(0.91, Math.min(1.12, 1 + (bmi - ref) * 0.016)) : 1;
  d = { arm: b.arm * k * (fem ? 0.9 : 1), leg: b.leg * k * (fem ? 0.97 : 1), waist: b.waist * k * (fem ? 0.86 : 1), chest: b.chest * (1 + (k - 1) * 0.8) * (fem ? 0.84 : 1),
    belly: b.belly ? (b.belly + Math.max(0, bmi - ref) * 0.1) * (typeof look.belly === 'number' ? Math.max(0, Math.min(1, look.belly)) : 1) : 0, hips: fem ? 1.2 : 1, k };
  if (typeof look.bulk === 'number' && look.bulk > 0) { const u = Math.max(0.85, Math.min(1.3, look.bulk)); d.arm *= u; d.chest *= u; d.leg *= 1 + (u - 1) * 0.6; d.waist *= 1 + (u - 1) * 0.25; } // look.bulk: extra muscle on a lean billed weight (Cardona 2026: big chest/shoulders/arms, narrow waist)
  dimCache.set(look, d); return d; }
const OUT = '#140c12';
PATTERNS.push('hbk08'); TOP_PATTERNS.push('flairrobe'); // premium DLC pack (2027-01-02): Shawn Michaels' 2008 pants, Ric Flair's 2008 robe (render/legends08.js)
export const HEAD_K = 1.16;
// pattern fill helper: draws pattern detail over a shape already filled
function patternOver(ctx, kind, a, b, w, c2, c3, t) {
  if (!kind || kind === 'solid') return;
  ctx.fillStyle = c2;
  if (kind === 'stripe') { quad(ctx, part(a, b, 0.0), part(a, b, 0.22), w + 0.2, w + 0.2); }
  else if (kind === 'side') { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; const off = { x: -dy / L * w * 0.32, y: dx / L * w * 0.32 }; cap(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, w * 0.28); }
  else if (kind === 'piping') { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; const off = { x: -dy / L * w * 0.36, y: dx / L * w * 0.36 }; ctx.fillStyle = c3 || c2; cap(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, Math.max(0.55, w * 0.13)); }
  else if (kind === 'flame') { for (let i = 0; i < 3; i++) { const p0 = part(a, b, 0.55 + i * 0.12); ctx.beginPath(); ctx.arc(p0.x, p0.y, w * 0.32, 0, 7); ctx.fill(); } ctx.fillStyle = c3; const p1 = part(a, b, 0.8); ctx.beginPath(); ctx.arc(p1.x, p1.y, w * 0.22, 0, 7); ctx.fill(); }
  else if (kind === 'longflame') { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, n = { x: -dy / L, y: dx / L }; const at = (k, o) => { const q = part(a, b, k); return { x: q.x + n.x * o * w, y: q.y + n.y * o * w }; };
    const tongue = (tip, off, base, half) => { const t = at(tip, off), b0 = at(base, off - half), b1 = at(base, off + half), m0 = at((tip + base) / 2, off - half * 0.2), m1 = at((tip + base) / 2, off + half * 0.75); ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(m1.x, m1.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b0.x, b0.y); ctx.lineTo(m0.x, m0.y); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = c2; tongue(0.08, -0.3, 0.62, 0.26); tongue(0.16, 0.08, 0.62, 0.3); tongue(0.28, 0.4, 0.62, 0.2); const r = at(0.6, 0.6), l = at(0.6, -0.6), r2 = at(0.74, 0.5), l2 = at(0.74, -0.5); ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.lineTo(r2.x, r2.y); ctx.lineTo(l2.x, l2.y); ctx.closePath(); ctx.fill();
    if (c3) { ctx.fillStyle = c3; tongue(0.26, -0.26, 0.64, 0.13); tongue(0.34, 0.16, 0.64, 0.14); } } // flame tongues licking up the whole leg of long tights from a solid lower leg (Eddie Guerrero 2005)
  else if (kind === 'sincara') { // Sin Cara 2011 (IMG_2201/2202): a big gold flame-wing down the outer thigh from the waistband, two points reaching down, a dark-gold inner line; gold tongues rising up the shin from the boot
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, n = { x: -dy / L, y: dx / L }; const at = (k, o) => { const q = part(a, b, k); return { x: q.x + n.x * o * w, y: q.y + n.y * o * w }; };
    const poly = ps => { ctx.beginPath(); ps.forEach(([k, o], i) => { const q = at(k, o); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }); ctx.closePath(); ctx.fill(); };
    poly([[0.02, -0.5], [0.02, 0.5], [0.12, 0.42], [0.3, 0.52], [0.2, 0.18], [0.44, 0.06], [0.27, -0.12], [0.36, -0.46], [0.16, -0.3]]);
    poly([[0.58, -0.46], [0.5, -0.2], [0.6, 0.02], [0.52, 0.3], [0.64, 0.48], [0.7, 0.48], [0.7, -0.46]]);
    if (c3) { ctx.fillStyle = c3; poly([[0.05, -0.1], [0.08, 0.2], [0.2, 0.08], [0.32, 0.02], [0.18, -0.06]]); poly([[0.62, -0.12], [0.6, 0.0], [0.66, 0.2], [0.68, -0.1]]); } }
  else if (kind === 'stars') { for (let i = 0; i < 2; i++) { const p0 = part(a, b, 0.3 + i * 0.35); ctx.fillRect(p0.x - 0.8, p0.y - 0.8, 1.6, 1.6); } }
  else if (kind === 'split') { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; const off = { x: -dy / L * w * 0.25, y: dx / L * w * 0.25 }; quad(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, w * 0.5, w * 0.5); }
  else if (kind === 'check') { for (let i = 0; i < 3; i++) { const p0 = part(a, b, 0.2 + i * 0.3); ctx.fillRect(p0.x - 1, p0.y - 1, 1.4, 1.4); } }
  else if (kind === 'woodland') { // woodland camo (Nick Gage's cargo pants): light base, irregular dark + light blotches and small black spots all down the leg
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, n = { x: -dy / L, y: dx / L }; const at = (k, o) => { const q = part(a, b, k); return { x: q.x + n.x * o * w, y: q.y + n.y * o * w }; };
    const blot = (k, o, rx, ry, c) => { const q = at(k, o); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(q.x, q.y, rx * w, ry * w, Math.atan2(dy, dx), 0, 7); ctx.fill(); };
    blot(0.12, -0.2, 0.34, 0.2, c2); blot(0.34, 0.22, 0.3, 0.22, c2); blot(0.58, -0.18, 0.36, 0.2, c2); blot(0.82, 0.2, 0.3, 0.18, c2);
    blot(0.24, 0.18, 0.2, 0.14, c3 || c2); blot(0.7, 0.05, 0.22, 0.14, c3 || c2); blot(0.46, -0.3, 0.14, 0.1, shade(c2, -0.35)); blot(0.9, -0.22, 0.12, 0.1, shade(c2, -0.35)); }
  else if (kind === 'camo') { ctx.fillStyle = c2; let p0 = part(a, b, 0.3); ctx.beginPath(); ctx.arc(p0.x, p0.y, w * 0.25, 0, 7); ctx.fill(); ctx.fillStyle = c3; p0 = part(a, b, 0.7); ctx.beginPath(); ctx.arc(p0.x + 0.5, p0.y, w * 0.22, 0, 7); ctx.fill(); }
  else if (kind === 'cross') { const m = part(a, b, 0.28); const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; const n = { x: -dy / L, y: dx / L };
    if (c3) { ctx.fillStyle = c3; cap(ctx, part(a, b, 0.08), part(a, b, 0.55), w * 0.42); cap(ctx, { x: m.x - n.x * w * 0.42, y: m.y - n.y * w * 0.42 }, { x: m.x + n.x * w * 0.42, y: m.y + n.y * w * 0.42 }, w * 0.36); ctx.fillStyle = c2; }
    cap(ctx, part(a, b, 0.1), part(a, b, 0.53), w * 0.26); cap(ctx, { x: m.x - n.x * w * 0.36, y: m.y - n.y * w * 0.36 }, { x: m.x + n.x * w * 0.36, y: m.y + n.y * w * 0.36 }, w * 0.22); }
  else if (kind === 'emblem') { const p0 = part(a, b, 0.3); ctx.beginPath(); ctx.arc(p0.x, p0.y, w * 0.46, 0, 7); ctx.fill(); if (c3) { ctx.fillStyle = c3; ctx.beginPath(); ctx.arc(p0.x, p0.y, w * 0.22, 0, 7); ctx.fill(); } }
  else if (kind === 'usa') { for (let i = 0; i < 2; i++) quad(ctx, part(a, b, 0.62 + i * 0.12), part(a, b, 0.67 + i * 0.12), w + 0.2, w + 0.2); if (c3) { ctx.fillStyle = c3; const p0 = part(a, b, 0.3); ctx.fillRect(p0.x - 1, p0.y - 1, 2, 2); } }
  else if (kind === 'lace') { ctx.fillStyle = c2; for (let i = 0; i < 4; i++) { const p0 = part(a, b, 0.15 + i * 0.22); ctx.fillRect(p0.x - 0.3, p0.y - 0.3, 1.1, 0.6); } }
}

// entrance attire: the look with its top swapped for the robe/jacket (cached per look object, no per-frame allocation)
const ROBE_TOP = { robe: 'jacket', jacket: 'jacket', coat: 'jacket', hoodie: 'hoodie', vest: 'vest', tee: 'tee', mantle: 'mantle' }; const robeCache = new WeakMap();
export function robedLook(look) { const r = look && look.robe; if (!r || !ROBE_TOP[r.style]) return look; let l = robeCache.get(look); if (l) return l;
  l = Object.assign({}, look, { top: Object.assign({ style: ROBE_TOP[r.style], c1: r.c1, c2: r.c2 || r.c1, c3: r.c3 || r.c2 || r.c1 }, r.c4 ? { c4: r.c4 } : {}, r.c5 ? { c5: r.c5 } : {}, r.pattern ? { pattern: r.pattern } : {}, r.open ? { open: true, c4: r.c4 || r.c2 } : {}), _robed: true, _hem: r.hem || (r.style === 'robe' ? 1.35 : r.style === 'coat' ? 1.0 : 0) }); robeCache.set(look, l); return l; } // robe.hem: own skirt length (1 = knee, 2 = ankle)
// Draw one wrestler. sx,sy = screen position of the feet; face = +1 right / -1 left. o.robe = wear the entrance attire (look.robe).
export function drawWrestler(ctx, look, pose, sx, sy, face, o = {}) {
  if (o.robe) look = robedLook(look);
  const L0 = BUILDS[look.build] || BUILDS.normal, hs = (look.height || 185) / 185, S = (o.scale || 0.92) * hs;
  const L = { torso: 14, neck: 6.2, ua: 7.6, fa: 7.4, th: 10, sh: 10 };
  const p = Object.assign({}, BASE, pose); const J = joints(p, L);
  ctx.save(); ctx.translate(Math.round(sx), Math.round(sy)); ctx.scale(face * S, -S);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  const skin = look.skin, skinD = shade(skin, -0.25), sk = (o.flash ? '#ffffff' : null);
  const W = bodyDims(look); const top = look.top, bot = look.bottom, fem = look.body === 'f';
  const longLegs = ['tights', 'pants', 'mma', 'jeans'].includes(bot.style), legCol = longLegs ? bot.c1 : skin, legColD = longLegs ? shade(bot.c1, -0.25) : skinD;
  const sleeveFull = ['jacket', 'rashguard', 'hoodie', 'gi', 'jersey', 'suit', 'robe'].includes(top.style) || look.arms.style === 'longsleeve';
  const armColF = sleeveFull ? (look.arms.style === 'longsleeve' && !['jacket', 'rashguard', 'hoodie', 'gi', 'jersey', 'suit', 'robe'].includes(top.style) ? look.arms.c1 : top.c1) : skin;
  const bootH = look.boots.h ?? { short: 0.28, tall: 0.62, kick: 0.85, sneakers: 0.18, bare: 0, mma: 0, shoes: 0.12, cowboy: 0.5 }[look.boots.style] ?? 0.3;
  const drawLimbArm = (A, back, pass) => { // pass 0 outline, 1 fill
    const w = W.arm + (pass ? 0 : 1.6), g0 = pass ? 0 : 1.6, u0 = W.arm * 1.12 + g0, u1 = W.arm * 0.9 + g0, f0 = W.arm * 0.95 + g0, f1 = W.arm * 0.74 + g0; // deltoid -> elbow -> wrist taper
    const fd = { x: (A[2].x - A[1].x) / (Math.hypot(A[2].x - A[1].x, A[2].y - A[1].y) || 1), y: (A[2].y - A[1].y) / (Math.hypot(A[2].x - A[1].x, A[2].y - A[1].y) || 1) }, hEnd = { x: A[2].x + fd.x * 1.5, y: A[2].y + fd.y * 1.5 };
    if (pass === 0) { ctx.fillStyle = OUT; limb(ctx, A[0], A[1], u0, u1); limb(ctx, A[1], A[2], f0, f1); if (look.gloves.style === 'boxing') { ctx.beginPath(); ctx.arc(A[2].x, A[2].y, w * 0.95, 0, 7); ctx.fill(); } else limb(ctx, A[2], hEnd, W.arm * 0.86 + g0, W.arm * 0.74 + g0); return; }
    if (sleeveFull && !sk && top.pattern === 'flairrobe') flairWing(ctx, top, A, back, w); // Ric Flair's robe: silver wing panel under the arm
    const c = back ? shade(armColF, -0.2) : armColF;
    ctx.fillStyle = sk || c; limb(ctx, A[0], A[1], u0, u1); limb(ctx, A[1], A[2], f0, f1);
    if (!sk) { tone(ctx, A[0], A[1], u0, u1, dk(c), back ? null : lt(c)); tone(ctx, A[1], A[2], f0, f1, dk(c), back ? null : lt(c)); }
    if (sleeveFull && top.sc && !sk) { ctx.fillStyle = top.sc; for (const k of (top.style === 'jersey' ? [0.35, 0.62] : [0.5, 0.68])) cap(ctx, part(A[1], A[2], k), part(A[1], A[2], k + (top.style === 'jersey' ? 0.13 : 0.08)), w + 0.25); if (top.style === 'robe') { ctx.fillStyle = top.c2; cap(ctx, part(A[1], A[2], 0.72), part(A[1], A[2], 0.86), w + 1.4); } }
    if (sleeveFull && !sk && top.pattern === 'codycoat') codySleeve(ctx, top, A, back, w);
    if (sleeveFull && !sk && top.pattern === 'flairrobe') flairCuff(ctx, top, A, back, w);
    if (top.style === 'mantle' && !sk) { const sc = back ? shade(top.c1, -0.2) : top.c1, q = part(A[0], A[1], 0.1); ctx.fillStyle = sc; ctx.beginPath(); ctx.ellipse(q.x, q.y + 0.4, u0 * 0.95, u0 * 0.75, 0, 0, 7); ctx.fill(); ctx.fillStyle = top.c2 || top.c1; ctx.beginPath(); ctx.moveTo(q.x - u0 * 0.8, q.y + 0.6); ctx.lineTo(q.x + u0 * 0.9, q.y + 0.9); ctx.lineTo(q.x + u0 * 1.3, q.y + u0 * 1.1); ctx.closePath(); ctx.fill(); } // luchador shoulder armour (entrance mantle)
    if (!sleeveFull && top.style === 'tee') { ctx.fillStyle = sk || (back ? shade(top.c1, -0.2) : top.c1); if (top.pattern === 'referee') { cap(ctx, A[0], part(A[0], A[1], 0.2), w + 0.3); quad(ctx, A[0], part(A[0], A[1], 0.5), w + 0.3, w + 0.3); if (!sk) refSleeve(ctx, top, A, back, w, S); } else cap(ctx, A[0], part(A[0], A[1], 0.5), w + 0.3); }
    if (!sleeveFull && !sk) armInk(ctx, look, A, back, u0, u1, f0, f1);
    if (!back && !sleeveFull && !sk) limbDecals(ctx, look, 'arm', A[0], A[1], A[2], w);
    const a = look.arms;
    if (a.style === 'elbowpad') { ctx.fillStyle = sk || a.c1; cap(ctx, part(A[0], A[1], 0.78), part(A[1], A[2], 0.2), w + 0.8); if (!sk) tone(ctx, part(A[0], A[1], 0.78), part(A[1], A[2], 0.2), w + 0.8, w + 0.8, dk(a.c1), back ? null : lt(a.c1)); }
    else if (a.style === 'onesleeve') { if (!back) { ctx.fillStyle = sk || a.c1; cap(ctx, part(A[0], A[1], 0.1), part(A[1], A[2], 0.9), w + 0.2); if (!sk) tone(ctx, part(A[0], A[1], 0.1), part(A[1], A[2], 0.9), w + 0.2, w + 0.2, dk(a.c1), lt(a.c1)); } } // one arm sleeve (Honor the Legacy Pack: Kal Herro)
    else if (a.style === 'sleeve' && !a.topBand) { ctx.fillStyle = sk || a.c1; cap(ctx, part(A[0], A[1], 0.1), part(A[1], A[2], 0.9), w + 0.2); }
    else if (a.style === 'sleeve') { ctx.fillStyle = sk || (back ? shade(a.c1, -0.2) : a.c1); cap(ctx, part(A[0], A[1], 0.1), part(A[1], A[2], 0.9), w + 0.2); if (!sk) { tone(ctx, part(A[0], A[1], 0.1), part(A[1], A[2], 0.9), w + 0.2, w + 0.2, dk(a.c1), back ? null : lt(a.c1)); ctx.fillStyle = back ? shade(a.topBand, -0.2) : a.topBand; quad(ctx, part(A[0], A[1], 0.08), part(A[0], A[1], 0.24), w + 0.45, w + 0.4); } } // arms.topBand: shaded sleeve with a band round its top (Sin Cara 2011: gold)
    else if (a.style === 'cutsleeve') { ctx.fillStyle = sk || (back ? shade(a.c1, -0.2) : a.c1); cap(ctx, part(A[0], A[1], 0.2), part(A[1], A[2], 0.86), w + 0.3); if (!sk) { ctx.fillStyle = back ? shade(skin, -0.2) : skin; for (const [S0, S1, k, d] of [[A[0], A[1], 0.45, 0.2], [A[0], A[1], 0.75, -0.2], [A[1], A[2], 0.25, 0.22], [A[1], A[2], 0.5, -0.18], [A[1], A[2], 0.72, 0.2]]) { const q = part(S0, S1, k), n = awayN(S0, S1); ctx.fillRect(q.x + n.x * d * w - 0.55, q.y + n.y * d * w - 0.4, 1.1, 0.8); } } } // white arm sleeves with cut-out holes (Jeff Hardy 2003)
    else if (a.style === 'tape') { ctx.fillStyle = sk || '#f2f2ee'; cap(ctx, part(A[1], A[2], 0.55), A[2], w + 0.1); }
    else if (a.style === 'gauntlet') { ctx.fillStyle = sk || a.c1; cap(ctx, part(A[1], A[2], 0.25), part(A[1], A[2], 0.9), w + 0.9); const im = !sk && a.art && cachedImg(a.art); // a.art: printed gauntlet (photo cut-out, Charlotte 2026)
      if (im) { const g0 = part(A[1], A[2], 0.25), g1 = part(A[1], A[2], 0.9), Ln = Math.hypot(g1.x - g0.x, g1.y - g0.y) || 1, d = { x: (g1.x - g0.x) / Ln, y: (g1.y - g0.y) / Ln }, m = part(g0, g1, 0.5); ctx.save(); capPath(ctx, g0, g1, w + 0.9); ctx.clip(); ctx.transform(-d.y, d.x, d.x, d.y, m.x, m.y); ctx.imageSmoothingEnabled = true; ctx.drawImage(im, -(w + 1.2) / 2, -Ln / 2 - 0.5, w + 1.2, Ln + 1); if (back) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-w, -Ln, w * 2, Ln * 2); } ctx.restore(); } }
    else if (a.style === 'onearmband') { if (!back) { ctx.fillStyle = sk || a.c1; quad(ctx, part(A[0], A[1], 0.5), part(A[0], A[1], 0.7), w + 0.45, w + 0.35); if (!sk && a.c2) { ctx.fillStyle = a.c2; quad(ctx, part(A[0], A[1], 0.57), part(A[0], A[1], 0.63), w * 0.75, w * 0.7); } } } // one armband on the near arm (flat band), c2 = printed lettering line
    if (!back && look._robed && look.top.style === 'vest' && look.top.open) { ctx.fillStyle = sk || look.top.c1; quad(ctx, part(A[0], A[1], -0.2), part(A[0], A[1], 0.03), u0 + 0.5, u0 + 0.35); if (!sk) { ctx.fillStyle = look.top.c2; quad(ctx, part(A[0], A[1], 0.03), part(A[0], A[1], 0.1), u0 + 0.55, u0 + 0.4); } } // open vest: leather over the shoulder, gold armhole trim
    if (!back && a.elbow) { ctx.fillStyle = sk || a.elbow; cap(ctx, part(A[0], A[1], 0.84), part(A[1], A[2], 0.16), w + 0.75); if (!sk) tone(ctx, part(A[0], A[1], 0.84), part(A[1], A[2], 0.16), w + 0.75, w + 0.75, dk(a.elbow), lt(a.elbow)); } // arms.elbow: one elbow pad on the near arm (Cardona 2026, IMG_2166)
    if (a.style === 'armband') { ctx.fillStyle = sk || (back ? shade(a.c1, -0.2) : a.c1); if (a.flat) { quad(ctx, part(A[0], A[1], 0.46), part(A[0], A[1], 0.8), w + 0.55, w + 0.45); if (!sk) { ctx.fillStyle = shade(a.c1, 0.2); quad(ctx, part(A[0], A[1], 0.54), part(A[0], A[1], 0.6), w + 0.6, w + 0.55); ctx.fillStyle = shade(a.c1, -0.25); quad(ctx, part(A[0], A[1], 0.74), part(A[0], A[1], 0.8), w + 0.6, w + 0.5); } } else cap(ctx, part(A[0], A[1], 0.55), part(A[0], A[1], 0.75), w + 0.6); } // arms.flat: a flat metallic band with a sheen line (Cardona's gold armbands) instead of the rounded cuff
    const g = look.gloves; let hc = skin;
    if (g.style === 'longtape') { ctx.fillStyle = sk || g.c1 || '#f2f2ee'; cap(ctx, part(A[1], A[2], 0.35), A[2], w + 0.45); if (!sk) { ctx.fillStyle = shade(g.c1 || '#f2f2ee', -0.12); for (const k of [0.55, 0.78]) cap(ctx, part(A[1], A[2], k), part(A[1], A[2], k + 0.03), w + 0.5); } } // taped forearms (wrist to half-way up)
    if (g.style === 'spike') { if (!back) { ctx.fillStyle = sk || g.c1 || '#f2f2ee'; cap(ctx, part(A[1], A[2], 0.45), A[2], w + 0.55); if (!sk) { ctx.fillStyle = shade(g.c1 || '#f2f2ee', -0.14); for (const k of [0.6, 0.8]) cap(ctx, part(A[1], A[2], k), part(A[1], A[2], k + 0.03), w + 0.6); } } else { ctx.fillStyle = sk || g.far || '#161618'; cap(ctx, part(A[1], A[2], 0.42), A[2], w + 0.6); if (!sk) { ctx.fillStyle = shade(g.far || '#161618', 0.35); cap(ctx, part(A[1], A[2], 0.5), part(A[1], A[2], 0.55), w + 0.62); } } } // Umaga: taped right hand + thumb (the Samoan Spike), black tape on the left
    if (g.style === 'wrist' || g.style === 'tape') { ctx.fillStyle = sk || (g.style === 'tape' ? '#f2f2ee' : back && g.far ? g.far : g.c1); if (g.band) cap(ctx, part(A[1], A[2], 0.66), part(A[1], A[2], 0.9), w + 0.25); else cap(ctx, part(A[1], A[2], 0.75), A[2], w + 0.4); } // band: a terry wristband on the wrist with the bare fist past it (Hulk Hogan)
    if (g.style === 'stripes') { ctx.fillStyle = sk || g.c1; cap(ctx, part(A[1], A[2], 0.66), A[2], w + 0.5); if (!sk) { ctx.fillStyle = g.c3 || g.c2 || g.c1; cap(ctx, part(A[1], A[2], 0.66), part(A[1], A[2], 0.74), w + 0.55); ctx.fillStyle = g.c2 || g.c1; cap(ctx, part(A[1], A[2], 0.82), part(A[1], A[2], 0.9), w + 0.55); } } // striped wristbands (top band c3, middle stripe c2 on c1)
    if (g.style === 'fingerless' || g.style === 'mma' || g.style === 'boxing') hc = g.c1;
    const hcol = back ? shade(hc, -0.2) : hc; ctx.fillStyle = sk || hcol; if (g.style === 'boxing') { ctx.beginPath(); ctx.arc(A[2].x, A[2].y, w * 0.95, 0, 7); ctx.fill(); } else { limb(ctx, A[2], hEnd, W.arm * 0.86, W.arm * 0.74); if (!sk) tone(ctx, A[2], hEnd, W.arm * 0.86, W.arm * 0.74, dk(hcol), null); }
    if (g.style === 'spike' && !back) { ctx.fillStyle = sk || g.c1 || '#f2f2ee'; const n = awayN(A[1], A[2]); const t0 = part(A[2], hEnd, 0.15), t1 = part(A[2], hEnd, 0.85); cap(ctx, { x: t0.x - n.x * W.arm * 0.35, y: t0.y - n.y * W.arm * 0.35 }, { x: t1.x - n.x * W.arm * 0.55, y: t1.y - n.y * W.arm * 0.55 }, W.arm * 0.42); cap(ctx, A[2], part(A[2], hEnd, 0.35), W.arm * 0.82); } // taped palm + taped thumb
    if (look.tattoo.style === 'samoan' && !back && !sk && g.style !== 'fingerless' && g.style !== 'mma' && g.style !== 'boxing') { ctx.fillStyle = mixHex(skin, look.tattoo.c1, 0.5); for (const k of [0.35, 0.6, 0.85]) { const q = part(A[2], hEnd, k); ctx.fillRect(q.x - 0.35, q.y - 0.35, 0.7, 0.7); } } // tattooed hand (far hand is the taped one when it faces the camera)
  };
  const drawLeg = (Lg, back, pass, only) => {
    const w = W.leg + (pass ? 0 : 1.6), foot = Lg[2], kn = Lg[1];
    const fwd = { x: Math.cos(-J.tang * 0 + 0), y: 0 }; // boots point along +x in local space (rotated by global r)
    const rr = p.r * D2R; const bx = Math.cos(-rr) , by = Math.sin(-rr);
    const toe = { x: foot.x + bx * 3.6, y: foot.y + by * 3.6 };
    const g0 = pass ? 0 : 1.6, loose = ['pants', 'jeans', 'mma'].includes(bot.style), t0 = W.leg * 1.14 + g0, t1 = W.leg * (loose ? 0.98 : 0.84) + g0, cM = W.leg * 0.96 + g0, a1 = W.leg * (loose ? 0.86 : 0.62) + g0, cm = part(kn, foot, 0.33); // thigh -> knee -> calf -> ankle
    const shinW = k => (k < 0.33 ? lerp(t1, cM, k / 0.33) : lerp(cM, a1, (k - 0.33) / 0.67)) - g0, thW = k => lerp(t0, t1, k) - g0;
    const kp = look.knees, padArt = kp.art && (kp.style === 'pads' || kp.style === 'bigpads');
    const padBox = () => ({ pw: W.leg * 0.86 + (padArt ? 1.4 : kp.style === 'bigpads' ? 2.4 : 1.5), ka: part(Lg[0], kn, padArt ? 0.62 : kp.style === 'bigpads' ? 0.74 : 0.8), kb: part(kn, foot, padArt ? 0.34 : kp.style === 'bigpads' ? 0.3 : 0.24) });
    const drawPadArt = () => { const src = back ? (kp.artFar || kp.art) : kp.art, im = src && cachedImg(src); if (!im) return; const { pw, ka, kb } = padBox(); // printed knee pad (knees.art / artFar = photo cut-outs): logo band + print, upright
      const dx = kb.x - ka.x, dy = kb.y - ka.y, Ln = Math.hypot(dx, dy) || 1, d = { x: dx / Ln, y: dy / Ln }; let n = { x: -d.y, y: d.x }; if (n.x * Math.cos(J.tang) - n.y * Math.sin(J.tang) < 0) n = { x: -n.x, y: -n.y };
      ctx.save(); ctx.beginPath(); quadPath(ctx, ka, kb, pw, pw); ctx.clip(); const m = part(ka, kb, 0.5); ctx.transform(n.x, n.y, d.x, d.y, m.x, m.y); if (face < 0) ctx.scale(-1, 1); // text reads the right way round either facing
      ctx.imageSmoothingEnabled = true; ctx.drawImage(im, -pw / 2, -Ln / 2 - 0.3, pw, Ln + 0.6); if (back) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-pw, -Ln, pw * 2, Ln * 2); } ctx.restore(); };
    const sleeveBox = () => ({ ka: part(Lg[0], kn, kp.top ?? 0.5), kb: part(kn, foot, 1 - bootH + 0.08) }); // thigh-high sleeve: from mid-thigh (knees.top) down over the boot top
    const drawSleeve = (paint, fill) => { const { ka, kb } = sleeveBox(), wA = thW(kp.top ?? 0.5) + 0.9, wB = shinW(1 - bootH + 0.08) + 1.1, c0 = back ? shade(kp.c1, -0.2) : kp.c1; // printed thigh-high sleeve (knees.style 'legsleeve'; art = photo cut-out, c2 = top band)
      if (fill) { ctx.fillStyle = sk || c0; quad(ctx, ka, kn, wA, thW(1) + 0.9); limb(ctx, kn, kb, thW(1) + 0.9, wB); } if (!paint) return;
      const src = back ? (kp.artFar || kp.art) : kp.art, im = src && cachedImg(src);
      if (im) { const dx = kb.x - ka.x, dy = kb.y - ka.y, Ln = Math.hypot(dx, dy) || 1, d = { x: dx / Ln, y: dy / Ln }; let n = { x: -d.y, y: d.x }; if (n.x * Math.cos(J.tang) - n.y * Math.sin(J.tang) < 0) n = { x: -n.x, y: -n.y };
        const m = part(ka, kb, 0.5), ww = Math.max(wA, wB) + 0.6, kw = thW(1) + 0.9;
        for (const clip of [() => quadPath(ctx, ka, kn, wA, kw), () => quadPath(ctx, kn, kb, kw, wB), () => ctx.arc(kn.x, kn.y, kw / 2, 0, 7)]) { // each piece clipped on its own (overlapping sub-paths of opposite winding would cancel)
          ctx.save(); ctx.beginPath(); clip(); ctx.clip(); ctx.transform(n.x, n.y, d.x, d.y, m.x, m.y); if (face < 0) ctx.scale(-1, 1); ctx.imageSmoothingEnabled = true; ctx.drawImage(im, -ww / 2, -Ln / 2, ww, Ln); ctx.restore(); } }
      if (back) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; quad(ctx, ka, kn, wA, thW(1) + 0.9); limb(ctx, kn, kb, thW(1) + 0.9, wB); }
      if (kp.c2) { ctx.fillStyle = back ? shade(kp.c2, -0.2) : kp.c2; quad(ctx, ka, part(ka, kn, 0.16), wA + 0.3, wA + 0.2); quad(ctx, part(kn, kb, 0.9), kb, wB + 0.2, wB + 0.3); } }; // white folded top band + ankle band
    const sideThigh = (fill) => { ctx.save(); ctx.beginPath(); legOpenPath(ctx, J, Lg, kn, thW, back); ctx.clip(); ctx.beginPath(); capPath(ctx, Lg[0], part(Lg[0], kn, 0.42), thW(0) + 0.6); ctx.clip(); // briefs over the top of the thigh, cut on the real leg line
      if (fill) { ctx.fillStyle = sk || (back ? shade(bot.c1, -0.2) : bot.c1); ctx.fillRect(Lg[0].x - 20, Lg[0].y - 20, 40, 40); } if (!sk) { bandArt(ctx, look, J, W.waist); if (back) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Lg[0].x - 20, Lg[0].y - 20, 40, 40); } } ctx.restore(); };
    if (only === 'prints') { if (sideCut(bot)) sideThigh(false); if (padArt) drawPadArt(); if (kp.style === 'legsleeve' && kp.art) drawSleeve(true, false); return; } // HD gear prints of the front leg (render/hd-heads.js)
    if (pass === 0) { ctx.fillStyle = OUT; limb(ctx, Lg[0], kn, t0, t1); limb(ctx, kn, cm, t1, cM); limb(ctx, cm, foot, cM, a1); cap(ctx, foot, toe, 4.2); return; }
    const c = back ? legColD : legCol;
    ctx.fillStyle = sk || c; limb(ctx, Lg[0], kn, t0, t1); limb(ctx, kn, cm, t1, cM); limb(ctx, cm, foot, cM, a1);
    if (!sk) { const L1 = back ? null : lt(c); tone(ctx, Lg[0], kn, t0, t1, dk(c), L1); tone(ctx, kn, cm, t1, cM, dk(c), L1); tone(ctx, cm, foot, cM, a1, dk(c), L1); }
    if (longLegs && bot.len && bot.len < 1) { const e0 = part(kn, foot, bot.len), sc = back ? skinD : skin; ctx.fillStyle = sk || sc; quad(ctx, e0, foot, shinW(bot.len), a1 - g0); ctx.beginPath(); ctx.arc(foot.x, foot.y, (a1 - g0) / 2, 0, 7); ctx.fill(); if (!sk) tone(ctx, e0, foot, shinW(bot.len), a1 - g0, dk(sc), back ? null : lt(sc)); ctx.fillStyle = sk || (back ? shade(bot.c1, -0.25) : bot.c1); quad(ctx, part(kn, foot, bot.len - 0.06), e0, shinW(bot.len - 0.06) + 0.3, shinW(bot.len) + 0.3); } // 3/4-length tights (bottom.len = where they stop down the shin)
    if (longLegs && bot.pattern === 'umaga') { if (!sk && !back) { const n = awayN(Lg[0], kn), L0 = Math.hypot(kn.x - Lg[0].x, kn.y - Lg[0].y) || 1; ctx.fillStyle = OUT; for (let i = 0; i < 5; i++) { const q = part(Lg[0], kn, 0.2 + i * 0.16); ctx.fillRect(q.x + n.x * w * 0.18 - 1.05, q.y + n.y * w * 0.18 - 0.8, 2.1, 1.6); } ctx.fillStyle = bot.c3 || '#c8202a'; for (let i = 0; i < 5; i++) { const q = part(Lg[0], kn, 0.2 + i * 0.16); ctx.fillRect(q.x + n.x * w * 0.18 - 0.75, q.y + n.y * w * 0.18 - 0.5, 1.5, 1.0); } // lettering down the outer thigh (red, black outline)
        ctx.fillStyle = bot.c4 || '#e8e8e4'; const k1 = (bot.len || 1) - 0.08; for (const [k, d, s2] of [[0.08, 0.1, 1.2], [0.2, -0.15, 0.9], [0.3, 0.2, 0.8]]) { if (k > k1) continue; const q = part(kn, foot, k), nn = awayN(kn, foot); ctx.beginPath(); ctx.moveTo(q.x + nn.x * d * w - 0.9 * s2, q.y + nn.y * d * w + 0.6); ctx.lineTo(q.x + nn.x * d * w + 0.9 * s2, q.y + nn.y * d * w + 0.2); ctx.lineTo(q.x + nn.x * d * w + 0.2, q.y + nn.y * d * w - 0.9 * s2); ctx.closePath(); ctx.fill(); } } } // white tribal print on the calf part of the tights
    else if (longLegs) patternOver(ctx, bot.pattern, Lg[0], foot, w, bot.c2, bot.c3);
    if (longLegs && bot.pattern === 'cody26' && !sk) codyLegs(ctx, bot, Lg[0], kn, foot, bx, by, back, thW, shinW, bootH); // DLC: Cody Rhodes (2026) tights
    if (longLegs && bot.pattern === 'hbk08' && !sk) hbkLegs(ctx, bot, Lg[0], kn, foot, bx, by, back, thW, shinW, bootH); // DLC: Shawn Michaels (2008) pants
    if (look.tattoo.style === 'leg' && !longLegs && !sk) { ctx.fillStyle = mixHex(skin, look.tattoo.c1, 0.72); cap(ctx, part(Lg[0], kn, 0.3), part(kn, foot, 0.4), w * 0.55); }
    if (!back && !sk && !longLegs) limbDecals(ctx, look, 'leg', Lg[0], kn, foot, w);
    // trunks over thighs
    const cover = { briefs: 0.18, trunks: 0.34, shorts: 0.55, kilt: 0.7, skirt: 0.5, gladiator: 0.78, jorts: 0.9 }[bot.style];
    // flat-ended trunks + kneepads so the thigh between them shows (rounded caps used to cover it completely)
    if (cover && sideCut(bot)) sideThigh(true);
    else if (cover) { const tc = back ? shade(bot.c1, -0.2) : bot.c1; ctx.fillStyle = sk || tc; cap(ctx, Lg[0], part(Lg[0], kn, Math.min(cover, 0.2)), thW(0) + 0.6); quad(ctx, Lg[0], part(Lg[0], kn, cover), thW(0) + 0.6, thW(cover) + 0.6);
      if (!sk && bot.art) { const im = cachedImg(bot.art); if (im) { const e = part(Lg[0], kn, cover), L2 = Math.hypot(e.x - Lg[0].x, e.y - Lg[0].y) + 1.2, wd = thW(0) + 0.6; ctx.save(); ctx.beginPath(); quadPath(ctx, Lg[0], e, wd, thW(cover) + 0.6); ctx.clip(); ctx.translate((Lg[0].x + e.x) / 2, (Lg[0].y + e.y) / 2); ctx.rotate(Math.atan2(e.y - Lg[0].y, e.x - Lg[0].x) - Math.PI / 2); ctx.scale(back ? -1 : 1, -1); ctx.globalAlpha *= back ? 0.75 : 1; ctx.drawImage(im, im.width * (back ? 0.05 : 0.55), im.height * 0.15, im.width * 0.4, im.height * 0.7, -wd / 2, -L2 / 2, wd, L2); ctx.restore(); } } // printed trunks: the art itself on the leg openings (bottom.art)
      if (!sk) tone(ctx, Lg[0], part(Lg[0], kn, cover), thW(0) + 0.6, thW(cover) + 0.6, dk(tc), back ? null : lt(tc));
      if (!sk && bot.style === 'gladiator') { const dx = kn.x - Lg[0].x, dy = kn.y - Lg[0].y, Ln = Math.hypot(dx, dy) || 1, n = { x: -dy / Ln, y: dx / Ln }; for (const d of [-0.3, 0.05, 0.38]) { ctx.fillStyle = shade(bot.c1, -0.35); const a0 = part(Lg[0], kn, 0.18), a1 = part(Lg[0], kn, cover); cap(ctx, { x: a0.x + n.x * d * w, y: a0.y + n.y * d * w }, { x: a1.x + n.x * d * w, y: a1.y + n.y * d * w }, 0.35); } if (!back) { ctx.fillStyle = bot.c2; const c = part(Lg[0], kn, cover * 0.55); ctx.fillRect(c.x - 0.5, c.y - 1.4, 1.0, 2.8); ctx.fillStyle = lt(bot.c2); for (const k of [0.3, 0.6, 0.92]) { const q = part(Lg[0], kn, cover * k); ctx.fillRect(q.x + n.x * w * 0.36 - 0.3, q.y + n.y * w * 0.36 - 0.3, 0.6, 0.6); } } } // studded leather strip skirt (Awesome Kong 2008)
      if (!sk && !back && bot.pattern && bot.pattern !== 'solid') { const e = part(Lg[0], kn, cover); const dx = kn.x - Lg[0].x, dy = kn.y - Lg[0].y, Ln = Math.hypot(dx, dy) || 1; const n = { x: -dy / Ln * w * 0.25, y: dx / Ln * w * 0.25 };
        if (bot.pattern === 'split') { ctx.fillStyle = bot.c2; quad(ctx, { x: part(Lg[0], kn, cover * 0.45).x - n.x, y: part(Lg[0], kn, cover * 0.45).y - n.y }, { x: e.x - n.x, y: e.y - n.y }, w * 0.5, w * 0.62); }
        else if (bot.pattern === 'denim') { const dx = kn.x - Lg[0].x, dy = kn.y - Lg[0].y, Ln = Math.hypot(dx, dy) || 1, nn = { x: -dy / Ln, y: dx / Ln }; ctx.fillStyle = bot.c3 || lt(bot.c1); const f0 = part(Lg[0], kn, cover * 0.35), f1 = part(Lg[0], kn, cover * 0.86); cap(ctx, { x: f0.x + nn.x * w * 0.18, y: f0.y + nn.y * w * 0.18 }, { x: f1.x + nn.x * w * 0.14, y: f1.y + nn.y * w * 0.14 }, w * 0.42); // faded wash down the front of the thigh
          ctx.fillStyle = shade(bot.c1, -0.3); const s0 = part(Lg[0], kn, 0.12), s1 = part(Lg[0], kn, cover); cap(ctx, { x: s0.x - nn.x * w * 0.4, y: s0.y - nn.y * w * 0.4 }, { x: s1.x - nn.x * w * 0.4, y: s1.y - nn.y * w * 0.4 }, 0.45); ctx.fillStyle = shade(bot.c1, -0.12); quad(ctx, part(Lg[0], kn, cover * 0.95), e, w + 0.8, w + 0.8); } // side seam + rolled/frayed hem
        else if (bot.pattern === 'trim') { ctx.fillStyle = bot.c2; quad(ctx, part(Lg[0], kn, cover * 0.84), e, w + 0.8, w + 0.8); } // contrast band at the leg openings (The Prototype's green trim)
        else if (bot.pattern === 'usa') { ctx.fillStyle = bot.c2; quad(ctx, part(Lg[0], kn, cover * 0.78), part(Lg[0], kn, cover * 0.88), w + 0.8, w + 0.8); ctx.fillStyle = bot.c3 || '#f4f4f4'; quad(ctx, part(Lg[0], kn, cover * 0.88), e, w + 0.8, w + 0.8); const q = part(Lg[0], kn, cover * 0.45); ctx.fillRect(q.x - 0.9, q.y - 0.9, 1.8, 1.8); }
        else if (bot.pattern === 'emblem' || bot.pattern === 'stars') { ctx.fillStyle = bot.c3 || bot.c2; const q = part(Lg[0], kn, cover * 0.5); ctx.fillRect(q.x - 0.9, q.y - 0.9, 1.8, 1.8); } } }
    if (top.style === 'robe') { ctx.fillStyle = sk || (back ? shade(top.c1, -0.2) : top.c1); cap(ctx, Lg[0], part(kn, foot, 0.25), w + 2.2); if (!sk) { ctx.fillStyle = top.c2; cap(ctx, part(kn, foot, 0.12), part(kn, foot, 0.25), w + 2.4); } }
    if (look.legs && look.legs.style === 'fishnet' && !longLegs && !sk) { ctx.fillStyle = look.legs.c1; ctx.globalAlpha *= 0.42; cap(ctx, part(Lg[0], kn, cover || 0.2), kn, w); cap(ctx, kn, part(kn, foot, 1 - bootH), w * 0.92); ctx.globalAlpha = o.alpha ?? 1;
      ctx.fillStyle = shade(look.legs.c1, 0.1); for (let i = 0; i < 4; i++) { const q = part(kn, foot, 0.1 + i * 0.12); ctx.fillRect(q.x - 0.4, q.y - 0.4, 0.8, 0.8); } }
    if (kp.style === 'pads' || kp.style === 'bigpads') { const kc = back ? shade(kp.c1, -0.2) : kp.c1; ctx.fillStyle = sk || kc; { const { pw, ka, kb } = padBox(); quad(ctx, ka, kn, pw, pw); quad(ctx, kn, kb, pw, pw); ctx.beginPath(); ctx.arc(kn.x, kn.y, pw / 2, 0, 7); ctx.fill();
        if (!sk) { tone(ctx, ka, kn, pw, pw, dk(kc), back ? null : lt(kc)); tone(ctx, kn, kb, pw, pw, dk(kc), null); ctx.fillStyle = dk(kc); quad(ctx, part(kn, kb, 0.82), kb, pw, pw); } } if (kp.c2 && kp.style === 'bigpads' && !kp.print) { ctx.fillStyle = kp.c2; const q = part(kn, foot, 0.02); ctx.fillRect(q.x - 0.6, q.y - 0.6, 1.4, 1.4); }
      if (padArt && !sk) drawPadArt();
      else if (kp.print && !sk) { const pw = W.leg * 0.86 + (kp.style === 'bigpads' ? 2.4 : 1.5), ka = part(Lg[0], kn, 0.74), kb = part(kn, foot, 0.3), dx = kb.x - ka.x, dy = kb.y - ka.y, Ln = Math.hypot(dx, dy) || 1, n = { x: -dy / Ln, y: dx / Ln };
        ctx.fillStyle = kp.c3 || '#f2f2f2'; quad(ctx, ka, part(ka, kb, 0.16), pw * 0.5, pw * 0.5); // logo on the top band
        ctx.strokeStyle = back ? 'rgba(210,214,224,0.55)' : 'rgba(225,228,236,0.75)'; ctx.lineWidth = 0.18; ctx.beginPath(); for (const [a, b, c2, d2] of [[0.3, -0.4, 0.95, 0.42], [0.35, 0.45, 0.9, -0.35], [0.55, -0.45, 0.6, 0.45]]) { const p0 = part(ka, kb, a), p1 = part(ka, kb, c2); ctx.moveTo(p0.x + n.x * b * pw, p0.y + n.y * b * pw); ctx.lineTo(p1.x + n.x * d2 * pw, p1.y + n.y * d2 * pw); } ctx.stroke(); // thin white web lines
        const m = part(ka, kb, 0.56); if (!back) { ctx.fillStyle = kp.c2 || '#46b4d8'; ctx.fillRect(m.x - pw * 0.34, m.y - 0.9, pw * 0.68, 1.8); ctx.fillStyle = kp.c4 || '#e8c83a'; ctx.fillRect(m.x - pw * 0.34, m.y - 0.9, pw * 0.68, 0.45); ctx.fillRect(m.x - pw * 0.34, m.y + 0.45, pw * 0.68, 0.45); } // near pad: the ALWAYZ READY splash (cyan lettering, yellow outline)
        else { ctx.fillStyle = kp.c5 || '#e8c83a'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.55 : 1.35, a = i * Math.PI / 5; const X = m.x + Math.cos(a) * r, Y = m.y + Math.sin(a) * r; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.closePath(); ctx.fill(); ctx.fillStyle = kp.c6 || '#7a4cc8'; ctx.beginPath(); ctx.arc(m.x, m.y, 0.55, 0, 7); ctx.fill(); } } } // far pad: the purple star badge
    else if (kp.style === 'brace') { ctx.fillStyle = sk || kp.c1; cap(ctx, part(Lg[0], kn, 0.85), part(kn, foot, 0.15), w + 0.4); }
    else if (kp.style === 'legwarmers') { ctx.fillStyle = sk || kp.c1; if (kp.from) { quad(ctx, part(kn, foot, kp.from), foot, shinW(kp.from) + 0.5, a1 - g0 + 0.5); if (!sk) { ctx.fillStyle = shade(kp.c1, 0.22); quad(ctx, part(kn, foot, kp.from + 0.14), part(kn, foot, kp.from + 0.18), shinW(kp.from + 0.14) + 0.55, shinW(kp.from + 0.18) + 0.55); } } else cap(ctx, part(kn, foot, 0.35), foot, w + 1.2); } // knees.from: where the shin wrap starts (Umaga's black ankle wraps)
    else if (kp.style === 'legsleeve') drawSleeve(!sk, true);
    if (look._hem) { const e = look._hem > 1 ? part(kn, foot, look._hem - 1) : kn; ctx.fillStyle = sk || (back ? shade(look.top.c1, -0.2) : look.top.c1); cap(ctx, Lg[0], e, w + 1.6); if (!sk && look.top.c2 !== look.top.c1) { ctx.fillStyle = look.top.c2; cap(ctx, part(Lg[0], e, 0.88), e, w + 1.7); } } // robe / long coat skirt
    if (look._hem && !sk && look.top.pattern === 'codycoat') { const e = look._hem > 1 ? part(kn, foot, look._hem - 1) : kn; codyHem(ctx, look.top, Lg[0], e, w + 1.6, bx, by, back); }
    if (look._hem && !sk && look.top.pattern === 'flairrobe') { const e = look._hem > 1 ? part(kn, foot, look._hem - 1) : kn; flairRobeHem(ctx, look.top, Lg[0], e, w + 1.6, bx, by, back); } // DLC: Ric Flair (2008) robe
    const bt = back && look.boots.far ? Object.assign({}, look.boots, look.boots.far) : look.boots; const bc = back ? shade(bt.c1, -0.2) : bt.c1; // boots.far = the other boot (mismatched pair)
    if (bt.sock && !sk && bootH < 0.3) { const sc = back ? shade(bt.sock, -0.2) : bt.sock, s0 = part(kn, foot, 0.62); ctx.fillStyle = sc; limb(ctx, s0, foot, shinW(0.62) + 0.35, a1 + 0.35); if (bt.sockBand) { ctx.fillStyle = back ? shade(bt.sockBand, -0.2) : bt.sockBand; quad(ctx, s0, part(kn, foot, 0.68), shinW(0.62) + 0.45, shinW(0.68) + 0.45); } if (bt.sockText && !back) { ctx.fillStyle = bt.sockText; for (const k of [0.76, 0.86]) { const q = part(kn, foot, k); ctx.fillRect(q.x + bx * 0.1 - 0.7, q.y - 0.22, 1.4, 0.44); } } } // crew socks over the ankle (boots.sock / sockBand / sockText: Cena's NEVER GIVE UP socks)
    if (bt.style === 'bare') { ctx.fillStyle = sk || (back ? skinD : skin); cap(ctx, foot, toe, 3.2); }
    else if (bt.style === 'mma') { ctx.fillStyle = sk || bc; limb(ctx, part(kn, foot, 0.7), foot, shinW(0.7) + 0.5, a1 + 0.6); ctx.fillStyle = sk || (back ? skinD : skin); cap(ctx, foot, toe, 3); }
    else { ctx.fillStyle = sk || bc; const bt0 = part(kn, foot, 1 - bootH); if (bootH) limb(ctx, bt0, foot, shinW(1 - bootH) + 0.8, a1 + 1.0); cap(ctx, foot, toe, 4);
      if (!sk) { if (bootH > 0.15) tone(ctx, bt0, foot, shinW(1 - bootH) + 0.8, a1 + 1.0, dk(bc), back ? null : lt(bc)); const dn = { x: by, y: -bx }; ctx.fillStyle = bt.sole || shade(bc, -0.4); cap(ctx, { x: foot.x + dn.x * 1.5, y: foot.y + dn.y * 1.5 }, { x: toe.x + dn.x * 1.5, y: toe.y + dn.y * 1.5 }, bt.sole ? 1.1 : 0.9); // sole (boots.sole = own colour, e.g. white sneaker soles)
        if (bt.pattern === 'knit' && bt.c3) { ctx.fillStyle = back ? shade(bt.c3, -0.2) : bt.c3; for (let i = 0; i < 3; i++) { const q = part(foot, toe, 0.1 + i * 0.28); ctx.beginPath(); ctx.moveTo(q.x - bx * 0.5 + dn.x * 0.6, q.y - by * 0.5 + dn.y * 0.6); ctx.lineTo(q.x + bx * 0.5 - dn.x * 0.9, q.y + by * 0.5 - dn.y * 0.9); ctx.lineTo(q.x + bx * 1.2 + dn.x * 0.6, q.y + by * 1.2 + dn.y * 0.6); ctx.closePath(); ctx.fill(); } } // knit runner: light chevrons down the side (Cena's 2025 APL runners)
        if (bt.logo && bootH > 0.4) { ctx.fillStyle = bt.c3 || (bc === bt.c2 ? '#f2f2f2' : bt.c2 || '#f2f2f2'); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.42; ctx.lineCap = 'round'; const q0 = part(bt0, foot, 0.22), q1 = part(bt0, foot, 0.62); const mx = (q0.x + q1.x) / 2 + bx * 0.35, my = (q0.y + q1.y) / 2 + by * 0.35, hh = Math.hypot(q1.x - q0.x, q1.y - q0.y) / 2, ux = (q0.x - q1.x) / (2 * hh || 1), uy = (q0.y - q1.y) / (2 * hh || 1);
          ctx.beginPath(); const Z = [[-0.9, 1], [0.9, 0.55], [-0.9, 0.1], [0.9, -0.35], [-0.9, -0.8], [0.9, -1]]; Z.forEach(([a, b], i) => { const X = mx + bx * a * 1.1 + ux * b * hh, Y = my + by * a * 1.1 + uy * b * hh; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.stroke(); } // boot logo: bold zigzag monogram down the shin (Cardona's silver / black boots)
        if (bt.pattern === 'glitter') { for (let i = 0; i < 14; i++) { const k = ((i * 37) % 97) / 97, q = part(bt0, foot, k), hw = (shinW(1 - bootH * (1 - k)) + 0.8) * (((i * 53) % 19) / 19 - 0.5) * 0.9; ctx.fillStyle = i % 3 ? (back ? shade(bc, 0.15) : '#ffffff') : shade(bc, -0.3); ctx.fillRect(q.x + bx * hw - 0.3, q.y + by * hw - 0.3, 0.6, 0.6); } } // glitter boots: sparkle specks (Charlotte 2026 silver glitter boots)
        if (!back && bootH > 0.4 && (bt.style === 'tall' || bt.style === 'kick')) { ctx.fillStyle = lt(bc); for (let i = 0; i < 4; i++) { const q = part(bt0, foot, 0.12 + i * 0.2), hw = (shinW(1 - bootH * (1 - (0.12 + i * 0.2))) + 0.8) * 0.36; ctx.fillRect(q.x + bx * hw - 0.45, q.y + by * hw - 0.25, 0.9, 0.5); } } } // laces down the shin
      if (bt.rf && !sk && !back && bootH > 0.4) rfBoot(ctx, bt0, foot, bx, by, bt.rf, shinW); // Ric Flair (2008): white RF on the boot
      if (bt.c2) { ctx.fillStyle = bt.c2; if (bt.style === 'kick') cap(ctx, part(kn, foot, 0.3), part(kn, foot, 0.75), shinW(0.5) * 0.5); else if (bootH > 0.2) quad(ctx, part(kn, foot, 1 - bootH), part(kn, foot, 1 - bootH + 0.09), shinW(1 - bootH) + 0.9, shinW(1 - bootH + 0.09) + 0.9); } }
    if (o.tacks && o.tacks.soles > 0) { ctx.fillStyle = '#e8eef4'; for (let i = 0; i < Math.min(5, o.tacks.soles); i++) ctx.fillRect(foot.x - 1 + i * 1.1, foot.y - 2.4, 0.9, 0.9); }
  };
  const drawTorso = (pass) => {
    const hip = J.hip, sh = J.sh; const ww = W.waist + (pass ? 0 : 1.6), cw = W.chest + (pass ? 0 : 1.6), fx = Math.cos(J.tang), fy = -Math.sin(J.tang);
    const mus = look.build === 'muscle' || look.build === 'athletic' || look.build === 'super', ripped = !fem && (look.build === 'muscle' || look.build === 'athletic');
    const nw = Math.max(2.8, Math.min(5.6, W.chest * 0.4 + (look.build === 'muscle' || look.build === 'super' ? 0.5 : 0))), nTop = part(sh, J.head, 0.72);
    // silhouette: hips -> waist -> ribcage -> shoulders (V-taper; women: fuller hips, narrower waist), rounded deltoids, neck + trapezius
    const bodyPoly = (g, k0 = 0) => { const W0 = W.waist, C0 = W.chest; const sec = (fem ? [[0, W0 * W.hips], [0.42, W0 * 0.94], [0.74, C0], [1, C0 * 0.86]] : [[0, W0], [0.4, W0 + (C0 - W0) * 0.3], [0.76, C0], [1, C0 * 0.9]]).filter(q => q[0] >= k0);
      if (k0 > 0) sec.unshift([k0, sec.length ? sec[0][1] : C0]);
      sec.forEach(([k, wd], i) => { const c = part(hip, sh, k), x = c.x + fx * (wd / 2 + g), y = c.y + fy * (wd / 2 + g); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      for (let i = sec.length - 1; i >= 0; i--) { const [k, wd] = sec[i], c = part(hip, sh, k); ctx.lineTo(c.x - fx * (wd / 2 + g), c.y - fy * (wd / 2 + g)); } ctx.closePath(); };
    const body = (g, neck, k0 = 0) => { const C0 = W.chest;
      ctx.beginPath(); bodyPoly(g, k0); ctx.fill();
      ctx.beginPath(); ctx.arc(sh.x, sh.y, C0 * 0.46 + g, 0, 7); ctx.fill();
      if (neck) limb(ctx, sh, nTop, nw * 1.35 + g * 2, nw + g * 2);
      if (!fem && (look.build === 'muscle' || look.build === 'super') && (neck || g)) { const c1 = part(hip, sh, 0.8); ctx.beginPath(); ctx.arc(c1.x + fx * (C0 / 2 - 1.0), c1.y + fy * (C0 / 2 - 1.0), 1.6 + g, 0, 7); ctx.fill(); } }; // pec / chest
    if (pass === 0) { ctx.fillStyle = OUT; body(0.8, true); ctx.beginPath(); if (sideCut(bot)) bandPath(ctx, J, W.waist, 0.8); else ctx.arc(hip.x, hip.y, W.waist * W.hips / 2 + 0.8, 0, 7); ctx.fill(); if (W.belly) { const m = part(hip, sh, 0.35); ctx.beginPath(); ctx.arc(m.x + Math.cos(J.tang) * W.belly, m.y - Math.sin(J.tang) * W.belly, ww / 2 + 1, 0, 7); ctx.fill(); } return; }
    const covered = ['tank', 'tee', 'singlet', 'jacket', 'rashguard', 'hoodie', 'gi', 'top', 'vest', 'jersey', 'suit', 'robe', 'corset'].includes(top.style) && !(top.style === 'vest' && top.open); // top.open: an open vest (bare chest + abs in front, drawn by openVest)
    ctx.fillStyle = sk || skin; body(0, true); if (!sk) { tone(ctx, sh, nTop, nw * 1.35, nw, dk(skin), null); ctx.fillStyle = dk(skin); const q = part(sh, nTop, 0.75); ctx.beginPath(); ctx.arc(q.x + fx * 0.6, q.y + fy * 0.6, nw * 0.36, 0, 7); ctx.fill(); } // neck in the head's shadow
    if (W.belly) { const m = part(hip, sh, 0.35); ctx.fillStyle = sk || skin; ctx.beginPath(); ctx.arc(m.x + Math.cos(J.tang) * W.belly, m.y - Math.sin(J.tang) * W.belly, ww / 2 + 0.2, 0, 7); ctx.fill(); }
    if (!covered && !sk) { tone(ctx, hip, sh, ww, cw, dk(skin), lt(skin));
      if (W.belly) { const m = part(hip, sh, 0.28); ctx.fillStyle = dk(skin); ctx.beginPath(); ctx.arc(m.x + fx * (W.belly + 0.4), m.y + fy * (W.belly + 0.4) - 0.2, ww / 2 - 1.2, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); } // belly underside
      ctx.fillStyle = shade(skin, mus ? -0.3 : -0.2); const a1 = part(hip, sh, 0.66), b1 = part(hip, sh, 0.72); cap(ctx, { x: a1.x + fx * 0.6, y: a1.y + fy * 0.6 }, { x: b1.x + fx * (cw / 2 + (ripped ? 0.4 : -0.9)), y: b1.y + fy * (cw / 2 + (ripped ? 0.4 : -0.9)) }, 0.75); // lower pec line
      if (ripped && !W.belly) { ctx.fillStyle = shade(skin, -0.25); for (const k of [0.3, 0.41, 0.52]) for (const d of [1.2, 2.7]) { const q = part(hip, sh, k); ctx.fillRect(q.x + fx * (ww / 2 - d) - 0.35, q.y + fy * (ww / 2 - d) - 0.25, 0.75, 0.5); } } // abs
      if (!W.belly) { ctx.fillStyle = shade(skin, -0.3); const q = part(hip, sh, 0.24); ctx.fillRect(q.x + fx * (ww / 2 - 1.3) - 0.3, q.y + fy * (ww / 2 - 1.3) - 0.3, 0.6, 0.6); } // navel
      ctx.fillStyle = lt(skin); const hl = part(hip, sh, 0.84); ctx.fillRect(hl.x + fx * (cw / 2 - 1.2) - 0.5, hl.y + fy * (cw / 2 - 1.2) - 0.5, 1.1, 0.9); } // chest highlight
    if (fem && !sk) { ctx.fillStyle = covered ? top.c1 : skin; const c1 = part(hip, sh, 0.72); ctx.beginPath(); ctx.arc(c1.x + Math.cos(J.tang) * (cw / 2 - 0.4), c1.y - Math.sin(J.tang) * (cw / 2 - 0.4), 2.2, 0, 7); ctx.fill(); if (!covered) { ctx.fillStyle = dk(skin); ctx.beginPath(); ctx.arc(c1.x + fx * (cw / 2 - 0.6), c1.y + fy * (cw / 2 - 0.6) - 0.6, 1.4, Math.PI * 1.1, Math.PI * 1.9); ctx.fill(); } }
    if (!sk && !covered) torsoInk(ctx, look, hip, sh, ww, cw, fx, fy);
    if (!sk && top.style === 'vest' && top.open) { ctx.save(); ctx.beginPath(); bodyPoly(0.15); ctx.moveTo(sh.x + W.chest * 0.46 + 0.15, sh.y); ctx.arc(sh.x, sh.y, W.chest * 0.46 + 0.15, 0, 7); ctx.clip(); openVest(ctx, top, J, ww, cw); ctx.restore(); }
    if (top.style === 'mantle' && !sk) { const a = part(hip, sh, 1.02), m = part(hip, sh, 0.6); ctx.fillStyle = top.c1; ctx.beginPath(); ctx.moveTo(a.x - fx * (cw / 2 + 0.6), a.y - fy * (cw / 2 + 0.6)); ctx.lineTo(a.x + fx * (cw / 2 + 0.8), a.y + fy * (cw / 2 + 0.8)); ctx.lineTo(m.x + fx * (cw / 2 - 1.2), m.y + fy * (cw / 2 - 1.2)); ctx.lineTo(m.x - fx * 0.8, m.y - fy * 0.8); ctx.closePath(); ctx.fill(); ctx.fillStyle = top.c2 || top.c1; const v = part(hip, sh, 0.7); ctx.beginPath(); ctx.moveTo(v.x + fx * (cw / 2 - 3.2), v.y + fy * (cw / 2 - 3.2) + 1.6); ctx.lineTo(v.x + fx * (cw / 2 - 1.6), v.y + fy * (cw / 2 - 1.6) - 0.6); ctx.lineTo(v.x + fx * (cw / 2 + 0.2), v.y + fy * (cw / 2 + 0.2) + 1.6); ctx.lineTo(v.x + fx * (cw / 2 - 1.6), v.y + fy * (cw / 2 - 1.6) + 0.6); ctx.closePath(); ctx.fill(); } // luchador mantle: chest plate with a V crest (Ultimo Dragon entrance)
    if (covered) {
      ctx.fillStyle = sk || top.c1;
      const to = top.style === 'top' ? part(hip, sh, 0.62) : hip;
      body(0.15, false, top.style === 'top' ? 0.6 : 0); if (!sk) tone(ctx, top.style === 'top' ? part(hip, sh, 0.6) : hip, sh, ww, cw, dk(top.c1), lt(top.c1)); ctx.fillStyle = sk || top.c1;
      if (!sk && top.style === 'top' && top.art) { const im = cachedImg(top.art); if (im) { const c1 = part(hip, sh, 0.72), bx0 = c1.x + Math.cos(J.tang) * (cw / 2 - 0.4), by0 = c1.y - Math.sin(J.tang) * (cw / 2 - 0.4); // printed top (top.art = photo cut-out of the fabric; Charlotte 2026)
        ctx.save(); ctx.beginPath(); bodyPoly(0.15, 0.6); ctx.moveTo(bx0 + 2.3, by0); ctx.arc(bx0, by0, 2.3, 0, 7); ctx.clip(); const F = sideFrame(J), a0 = part(hip, sh, 0.58), T = F.T; ctx.transform(F.fx, F.fy, -F.ux, -F.uy, a0.x, a0.y); ctx.imageSmoothingEnabled = true; ctx.globalAlpha *= 0.92; ctx.drawImage(im, -cw / 2 - 1.2, -T * 0.46, cw + 3.2, T * 0.48); ctx.restore(); } }
      if (!sk && top.style === 'top' && top.halter) { ctx.fillStyle = top.halter; const q0 = part(hip, sh, 0.8), n0 = part(sh, J.head, 0.55); cap(ctx, { x: q0.x + fx * (cw / 2 - 0.9), y: q0.y + fy * (cw / 2 - 0.9) }, { x: n0.x + fx * 0.6, y: n0.y + fy * 0.6 }, 0.9); cap(ctx, { x: n0.x - fx * 1.2, y: n0.y - fy * 1.2 }, { x: n0.x + fx * 1.4, y: n0.y + fy * 1.4 }, 1.0); } // halter straps crossing up to a choker-style neck band
      if (W.belly && top.style !== 'top') { const m = part(hip, sh, 0.35); ctx.beginPath(); ctx.arc(m.x + Math.cos(J.tang) * W.belly, m.y - Math.sin(J.tang) * W.belly, ww / 2 + 0.4, 0, 7); ctx.fill(); }
      if (!sk) { ctx.fillStyle = top.c2; if (top.style === 'suit') { const a = part(hip, sh, 0.18), b = part(hip, sh, 0.98); const off = { x: Math.cos(J.tang) * (cw / 2 - 1.3), y: -Math.sin(J.tang) * (cw / 2 - 1.3) }; quad(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, 2.4, 4.4); if (top.c3) { ctx.fillStyle = top.c3; quad(ctx, { x: a.x + off.x * 1.08, y: a.y + off.y * 1.08 }, { x: b.x + off.x * 1.08, y: b.y + off.y * 1.08 }, 0.6, 0.9); } }
        else if (top.style === 'jacket' || top.style === 'vest' || top.style === 'hoodie' || top.style === 'gi' || top.style === 'robe') { const a = part(hip, sh, 0.05), b = part(hip, sh, 0.95); const off = { x: Math.cos(J.tang) * (cw / 2 - 0.6), y: -Math.sin(J.tang) * (cw / 2 - 0.6) }; cap(ctx, { x: a.x + off.x, y: a.y + off.y }, { x: b.x + off.x, y: b.y + off.y }, 1.3); 
          if (look._robed && look.robe && look.robe.collar) { const off2 = { x: Math.cos(J.tang) * (cw / 2 - 2.0), y: -Math.sin(J.tang) * (cw / 2 - 2.0) }, p0 = part(hip, sh, 0.42), p1 = part(hip, sh, 0.9); ctx.fillStyle = top.c2; quad(ctx, { x: p0.x + off2.x, y: p0.y + off2.y }, { x: p1.x + off2.x, y: p1.y + off2.y }, 2.2, 3.6);
            ctx.fillStyle = top.c3 || shade(top.c2, -0.3); quad(ctx, { x: p0.x + off.x * 1.05, y: p0.y + off.y * 1.05 }, { x: b.x + off.x * 1.05, y: b.y + off.y * 1.05 }, 0.35, 0.35); // turquoise chest panels + the front zip
            const c0 = part(sh, nTop, 0.2), c1 = part(sh, nTop, 1.3), bk = { x: -Math.cos(J.tang) * 0.9, y: Math.sin(J.tang) * 0.9 }; ctx.fillStyle = shade(top.c1, -0.22); quad(ctx, { x: c0.x + bk.x, y: c0.y + bk.y }, { x: c1.x + bk.x * 1.5, y: c1.y + bk.y * 1.5 }, nw * 1.5, nw * 2.1); ctx.fillStyle = top.c1; quad(ctx, { x: c0.x + bk.x * 0.4, y: c0.y + bk.y * 0.4 }, { x: c1.x + bk.x * 0.9, y: c1.y + bk.y * 0.9 }, nw * 0.9, nw * 1.3); } } // robe.collar: Sin Cara 2011 entrance top (IMG_2203) — tall stand-up collar behind the head, turquoise panels, zip
        else if (top.style === 'corset') { const ox = fx * (cw / 2 - 2.3), oy = fy * (cw / 2 - 2.3); ctx.fillStyle = top.c2; quad(ctx, part(hip, sh, 0.74), part(hip, sh, 0.79), cw + 0.4, cw + 0.4); const m0 = part(hip, sh, 0.4), m1 = part(hip, sh, 0.7); ctx.beginPath(); ctx.moveTo(m0.x + ox, m0.y + oy - 0.4); ctx.lineTo(m1.x + ox - 1.3, m1.y + oy); ctx.lineTo(m1.x + ox, m1.y + oy + 0.9); ctx.lineTo(m1.x + ox + 1.3, m1.y + oy); ctx.closePath(); ctx.fill(); if (top.c3) { ctx.fillStyle = top.c3; ctx.fillRect(m1.x + ox - 0.4, m1.y + oy - 1.2, 0.8, 1.2); }
          ctx.fillStyle = lt(top.c2); for (const k of [0.2, 0.32]) for (const d of [-1.6, 0.4, 2.4]) { const q = part(hip, sh, k); ctx.fillRect(q.x + fx * (cw / 2 - 2.4 + d) - 0.3, q.y + fy * (cw / 2 - 2.4 + d) - 0.3, 0.6, 0.6); } ctx.fillStyle = top.c1; ctx.beginPath(); ctx.arc(sh.x, sh.y + 0.6, cw * 0.4, 0, 7); ctx.fill(); ctx.fillStyle = top.c2; ctx.fillRect(sh.x - cw * 0.3, sh.y + cw * 0.28, cw * 0.6, 0.6); } // leather gladiator corset: bust seam, centre flame motif, studs, shoulder guard (Awesome Kong 2008)
        else if (top.style === 'singlet' || top.style === 'tank') { const a = part(hip, sh, 0.45); ctx.fillRect(a.x - 1.5, a.y - 1, 3, 2); }
        else if (top.style === 'jersey') { quad(ctx, part(hip, sh, -0.05), part(hip, sh, 0.1), ww + 0.6, ww + 0.6); if (top.c3) { ctx.fillStyle = top.c3; const c0 = part(hip, sh, 0.66); ctx.beginPath(); ctx.arc(c0.x + Math.cos(J.tang) * 2.4, c0.y - Math.sin(J.tang) * 2.4, 2.3, 0, 7); ctx.fill(); ctx.fillStyle = top.c2; ctx.fillRect(c0.x + Math.cos(J.tang) * 2.4 - 0.6, c0.y - Math.sin(J.tang) * 2.4 - 1.6, 1.2, 1); } }
        else if (!top.pattern) patternOver(ctx, bot.pattern === 'solid' ? 'solid' : 'side', hip, sh, cw, top.c2, top.c3);
        if (top.pattern === 'referee') refShirt(ctx, top, hip, sh, cw, fx, fy, skin, S, () => { ctx.beginPath(); bodyPoly(0.15); ctx.moveTo(sh.x + W.chest * 0.46 + 0.15, sh.y); ctx.arc(sh.x, sh.y, W.chest * 0.46 + 0.15, 0, 7); if (W.belly) { const m = part(hip, sh, 0.35), bx = m.x + Math.cos(J.tang) * W.belly, by = m.y - Math.sin(J.tang) * W.belly; ctx.moveTo(bx + ww / 2 + 0.4, by); ctx.arc(bx, by, ww / 2 + 0.4, 0, 7); } ctx.clip(); });
        else if (top.pattern) topPattern(ctx, top, hip, sh, ww, cw, J, skin); }
      if ((top.style === 'tank' || top.style === 'singlet') && !sk) { ctx.fillStyle = skin; const c = part(hip, sh, 0.95); ctx.beginPath(); ctx.arc(c.x + Math.cos(J.tang) * 1.8, c.y - Math.sin(J.tang) * 1.8, 2, 0, 7); ctx.fill(); }
    }
    if (look.neck && look.neck.style === 'bigchain' && !sk) { ctx.fillStyle = look.neck.c1; for (let k = -3; k <= 3; k++) { const t = k / 3, q = part(hip, sh, 0.95 - (1 - t * t) * 0.22); ctx.fillRect(q.x + fx * (cw / 2 - 0.9 - Math.abs(t) * 0.5) + t * 2.6 - 0.9, q.y + fy * (cw / 2 - 0.9) - 0.75, 1.8, 1.5); ctx.fillStyle = shade(look.neck.c1, 0.3); ctx.fillRect(q.x + fx * (cw / 2 - 0.9 - Math.abs(t) * 0.5) + t * 2.6 - 0.5, q.y + fy * (cw / 2 - 0.9) - 0.5, 0.6, 0.5); ctx.fillStyle = look.neck.c1; } ctx.fillStyle = shade(look.neck.c1, -0.35); const q0 = part(hip, sh, 0.73); ctx.fillRect(q0.x + fx * (cw / 2 - 1.4) - 0.3, q0.y + fy * (cw / 2 - 1.4) - 0.3, 0.6, 0.6); } // heavy entrance chain (Rampage Jackson)
    if (look.neck && look.neck.style === 'bandana' && !sk) { const n0 = part(hip, sh, 1.0), n1 = part(hip, sh, 0.66), c2 = look.neck.c2 || '#e8e8e8'; ctx.fillStyle = look.neck.c1; ctx.beginPath(); ctx.moveTo(n0.x + fx * (cw / 2 + 0.3), n0.y + fy * (cw / 2 + 0.3)); ctx.lineTo(n0.x - fx * 1.2, n0.y - fy * 1.2); ctx.lineTo(n1.x + fx * (cw / 2 - 1.4), n1.y + fy * (cw / 2 - 1.4)); ctx.closePath(); ctx.fill(); limb(ctx, part(sh, J.head, 0.05), part(sh, J.head, 0.42), cw * 0.42, cw * 0.36); ctx.fillStyle = c2; for (const [k, d] of [[0.94, 0.6], [0.9, 2.0], [0.84, 1.1], [0.78, 2.2], [0.72, 1.5]]) { const q = part(hip, sh, k); ctx.fillRect(q.x + fx * (cw / 2 - d) - 0.4, q.y + fy * (cw / 2 - d) - 0.4, 0.8, 0.8); } for (const k of [0.12, 0.28]) { const q = part(sh, J.head, k); ctx.fillRect(q.x + fx * (cw * 0.12) - 0.4, q.y + fy * (cw * 0.12) - 0.4, 0.8, 0.8); } } // bandana knotted at the neck, point down the chest (Nick Gage)
    if (look.neck && look.neck.style === 'beads' && !sk) { const c2 = look.neck.c2 || shade(look.neck.c1, -0.5); for (let k = -4; k <= 4; k++) { const t = k / 4, q = part(hip, sh, 0.97 - (1 - t * t) * 0.16), x = q.x + fx * (cw / 2 - 1.0 - Math.abs(t) * 0.6) + t * 2.9, y = q.y + fy * (cw / 2 - 1.0); ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x, y, 0.95, 0, 7); ctx.fill(); ctx.fillStyle = look.neck.c1; ctx.beginPath(); ctx.arc(x, y, 0.75, 0, 7); ctx.fill(); ctx.fillStyle = shade(look.neck.c1, 0.4); ctx.fillRect(x - 0.15, y + 0.15, 0.35, 0.3); } } // big amber bead necklace (Umaga)
    if (look.neck && look.neck.style === 'chain' && !sk) { const c = part(hip, sh, 0.9); ctx.fillStyle = look.neck.c1; for (let k = -2; k <= 2; k++) { const t = k / 2; ctx.fillRect(c.x + fx * (cw / 2 - 1.6 - Math.abs(t) * 0.3) + t * 1.5 - 0.4, c.y + fy * (cw / 2 - 1.6) + Math.abs(t) * 1.4 - 0.35, 0.8, 0.7); }
      if (look.neck.cross) { const q = part(hip, sh, 0.74), px = q.x + fx * (cw / 2 - 1.5), py = q.y + fy * (cw / 2 - 1.5); ctx.fillRect(px - 0.3, py - 1.6, 0.6, 2.4); ctx.fillRect(px - 0.8, py - 1.1, 1.6, 0.55); } } // cross pendant (Hulk Hogan) // chain necklace on the chest
    // trunks / waist
    if (sideCut(bot)) { ctx.fillStyle = sk || bot.c1; ctx.beginPath(); bandPath(ctx, J, ww); ctx.fill(); // briefs as a shaped side band (bottom.cut 'side'): waistband, high-cut leg opening, round over the glute
      if (!sk) { ctx.save(); ctx.beginPath(); bandPath(ctx, J, ww); ctx.clip(); bandArt(ctx, look, J, ww); ctx.fillStyle = bot.c2; quad(ctx, part(hip, sh, BAND_TOP - 0.035), part(hip, sh, BAND_TOP + 0.01), ww + 2, ww + 2); ctx.restore(); } }
    else if (bot.style !== 'kilt' || true) { ctx.fillStyle = sk || bot.c1; const w2 = part(hip, sh, bot.style === 'briefs' ? 0.12 : 0.2); const hr = ww / 2 + (bot.slim ? -0.35 : 0.4); quad(ctx, part(hip, sh, bot.slim ? -0.02 : -0.12), w2, ww + (bot.slim ? 0.5 : 0.8), ww + 0.6); ctx.beginPath(); ctx.arc(hip.x, hip.y, hr, 0, 7); ctx.fill(); // bot.slim: smaller, high-cut briefs (Hulk Hogan's 1993 trunks)
      if (!sk && bot.art) { const im = cachedImg(bot.art); if (im) { const a0 = part(hip, sh, -0.12); ctx.save(); ctx.beginPath(); quadPath(ctx, a0, w2, ww + 0.8, ww + 0.6); ctx.moveTo(hip.x + ww / 2 + 0.4, hip.y); ctx.arc(hip.x, hip.y, ww / 2 + 0.4, 0, 7); ctx.clip(); const m = part(a0, w2, 0.5), hh = Math.hypot(w2.x - a0.x, w2.y - a0.y) + ww * 0.5; ctx.translate(m.x, m.y); ctx.rotate(-J.tang); ctx.scale(1, -1); const sq = Math.max(ww + 1.2, hh + 1.2); ctx.drawImage(im, -sq * 0.62, -sq / 2, sq * 1.24, sq); ctx.restore(); } } // printed trunks art over the whole waist + hip (bottom.art)
      if (!sk) { ctx.fillStyle = bot.c2; quad(ctx, part(hip, sh, bot.style === 'briefs' ? 0.08 : 0.15), w2, ww + 0.9, ww + 0.7);
        if (bot.beltStripes && bot.beltStripes.length) { const bs = bot.beltStripes, k0 = bot.style === 'briefs' ? 0.08 : 0.15, k1 = bot.style === 'briefs' ? 0.12 : 0.2; bs.forEach((c, i) => { ctx.fillStyle = c; quad(ctx, part(hip, sh, k0 + (k1 - k0) * i / bs.length), part(hip, sh, k0 + (k1 - k0) * (i + 1) / bs.length), ww + 0.95, ww + 0.75); }); } // striped belt (bottom.beltStripes, top to bottom)
        if (bot.pattern === 'cardona26') { const f0 = part(hip, sh, -0.1), f1 = part(hip, sh, bot.style === 'briefs' ? 0.08 : 0.15); ctx.fillStyle = bot.c4 || '#6a3aa8'; quad(ctx, { x: f0.x - fx * (ww * 0.28), y: f0.y - fy * (ww * 0.28) }, { x: f1.x - fx * (ww * 0.28), y: f1.y - fy * (ww * 0.28) }, ww * 0.44 + 0.4, ww * 0.44 + 0.4); ctx.fillStyle = shade(bot.c4 || '#6a3aa8', 0.25); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) { const q = part(f0, f1, 0.2 + i * 0.3); ctx.fillRect(q.x - fx * (ww * (0.12 + j * 0.2)) - 0.4, q.y - fy * (ww * (0.12 + j * 0.2)) - 0.4, 0.8, 0.8); } // purple check panel on the back/hip
          ctx.fillStyle = bot.c3 || '#d8b03a'; const z0 = part(hip, sh, -0.08), z1 = part(hip, sh, 0.06); ctx.beginPath(); ctx.moveTo(z0.x + fx * 0.2, z0.y + fy * 0.2); ctx.lineTo(z1.x - fx * 0.6, z1.y - fy * 0.6); ctx.lineTo(part(hip, sh, 0.0).x + fx * 0.9, part(hip, sh, 0.0).y + fy * 0.9); ctx.lineTo(z1.x + fx * 1.0, z1.y + fy * 1.0); ctx.lineTo(z0.x + fx * 1.6, z0.y + fy * 1.6); ctx.closePath(); ctx.fill(); } // gold lightning zig-zag between the check and the front art (Cardona 2026)
        if (bot.buckle) { const q = part(hip, sh, 0.175), o = ww / 2 - 0.5; ctx.fillStyle = bot.buckle; ctx.fillRect(q.x + fx * o - 0.95, q.y + fy * o - 0.7, 1.9, 1.4); ctx.fillStyle = bot.c2; ctx.fillRect(q.x + fx * o - 0.45, q.y + fy * o - 0.25, 0.9, 0.5); } } } // belt buckle (bottom.buckle colour; referee Tony S.)
    if (top.style === 'singlet' && !sk) { ctx.fillStyle = top.c1; quad(ctx, part(hip, sh, -0.1), part(hip, sh, 0.25), ww + 0.9, ww + 0.9); }
    for (const d of (look.decals || [])) { if (!d || !d.src) continue; if (d.robe && !look._robed || d.ring && look._robed) continue; if (d.hdOnly) continue; const im = cachedImg(d.lo || d.src); if (!im) continue; const slot = d.slot || 'chest'; if (slot === 'arm' || slot === 'leg') continue; // d.robe = only on the entrance attire, d.ring = only without it; d.lo = simplified art for the pixel sprite (HD prints use d.src)
      let c = part(hip, sh, d.at ?? (slot === 'waist' ? 0.1 : 0.62)); let off = d.off ?? (slot === 'back' ? -2.5 : slot === 'waist' ? 0 : 2.5); const sz = (d.size || 1) * (slot === 'waist' ? 4 : 6), dw = sz * (d.w || 1), dh = sz * (d.h || 1);
      ctx.save(); ctx.translate(c.x + Math.cos(J.tang) * off, c.y - Math.sin(J.tang) * off); ctx.rotate(-J.tang); ctx.scale(1, -1); ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh); ctx.restore(); }
    if (o.tacks && o.tacks.skin > 0) { ctx.fillStyle = '#eef3f8'; for (let i = 0; i < Math.min(14, o.tacks.skin); i++) { const q = part(hip, sh, 0.15 + ((i * 37) % 80) / 100); const side = (i % 2 ? 1 : -1) * ((i * 13) % 4); ctx.fillRect(q.x + Math.cos(J.tang) * side - 0.4, q.y - Math.sin(J.tang) * side - 0.4, 0.9, 0.9); } }
  };
  const hairSway = o.sway ?? Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) / 380 + sx * 0.09);
  const drawHead = (pass) => {
    const h = J.head; const hr = 4.3; const shape = look.head;
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(-J.ang); ctx.scale(HEAD_K, HEAD_K); // slightly big heads read better at pixel sizes
    const rx = shape === 'wide' ? 4.8 : shape === 'long' ? 3.9 : shape === 'jaw' ? 4.35 : 4.2, ry = shape === 'long' ? 5.2 : shape === 'wide' ? 4.4 : 4.7;
    if (pass === 0) { const oe = o.hd ? (o.hdOut || 0.9) : 0.9; ctx.fillStyle = OUT; if (shape === 'jaw') headPathS(ctx, shape, rx, ry, oe); else { ctx.beginPath(); ctx.ellipse(0, 0, rx + oe, ry + oe, 0, 0, 7); } ctx.fill(); hairShape(ctx, look.hair.style, rx, ry, oe, null, null, look.face.style === 'mask' || look.face.style === 'luchamask', J.ang, hairSway, false, look.hair); hatShape(ctx, look.hat, rx, ry, oe); ctx.restore(); return; }
    ctx.fillStyle = sk || skin; headPathS(ctx, shape, rx, ry); ctx.fill();
    // neck
    if (!sk) {
      const f = look.face, fc = look.facial;
      const hdF = o.hd && drawFaceHD(ctx, look, rx, ry, shape, skin, o.expr); // HD faces: the full-resolution face pass (render/face-hd.js); false = style left to the code below
      if (!hdF) {
      if (!['paint', 'skull', 'mask', 'luchamask', 'crowpaint'].includes(f.style)) { // form shading: shadow crescent on the back / underside of the skull + jaw, cheekbone highlight
        ctx.save(); headPathS(ctx, shape, rx, ry); ctx.clip();
        ctx.fillStyle = dk(skin); ctx.fillRect(-rx - 1, -ry - 1, rx * 2 + 2, ry * 2 + 2); ctx.fillStyle = skin; ctx.beginPath(); if (shape === 'square') ctx.rect(-rx + 0.8, -ry + 0.7, rx * 2, ry * 2); else ctx.ellipse(0.8, 0.65, rx, ry, 0, 0, 7); ctx.fill();
        ctx.fillStyle = lt(skin); ctx.fillRect(2.2, -1.25, 1.5, 0.7); ctx.fillRect(1.4, 2.6, 2.6, 0.6); ctx.restore(); }
      if (f.style === 'paint') { ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(0.5, 0, rx - 0.3, ry - 0.3, 0, 0, 7); ctx.fill(); ctx.fillStyle = f.c2; ctx.fillRect(1.5, 0.2, 3, 1.2); ctx.fillRect(1.6, -2.5, 2.4, 0.9); }
      if (f.style === 'streakpaint') { ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(2.4, 1.0, 2.6, 2.0, 0.2, 0, 7); ctx.fill(); ctx.fillRect(-0.6, 2.2, 3.4, 1.6); ctx.fillStyle = f.c2 || f.c1; ctx.beginPath(); ctx.moveTo(0.4, 4.0); ctx.lineTo(1.6, 4.2); ctx.lineTo(4.6, -1.4); ctx.lineTo(3.4, -1.7); ctx.closePath(); ctx.fill(); ctx.fillRect(-1.6, 1.0, 2.0, 0.7); if (f.c3) { ctx.fillStyle = f.c3; ctx.fillRect(3.0, 2.4, 1.4, 0.6); ctx.fillRect(1.4, -2.0, 1.2, 0.5); } } // Jeff Hardy 2003 face paint: pale patch over the eyes/brow + bold diagonal streaks
      if (f.style === 'crowpaint') { ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(0.5, 0, rx - 0.2, ry - 0.2, 0, 0, 7); ctx.fill(); ctx.fillStyle = f.c2 || '#141414'; ctx.fillRect(1.0, -0.2, rx - 0.6, 2.1); ctx.fillRect(2.5, 1.8, 0.45, ry - 2.1); ctx.fillRect(3.9, 1.6, 0.4, ry - 2.4); ctx.fillRect(1.3, -2.6, 0.4, 2.5); ctx.fillRect(3.6, -2.4, 0.4, 2.3); } // white face paint: black band through the eyes, thin black streaks up the forehead and down the cheeks (Sting)
      if (f.style === 'tribalpaint') { ctx.save(); headPathS(ctx, shape, rx, ry); ctx.clip(); ctx.fillStyle = f.c1 || '#101012'; // Umaga's black Samoan face paint (profile, sprite scale): forehead chevron stripes, band behind the eye curling onto the cheek, nose-bridge stripe, jaw hook
        const Pf = pts => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); };
        Pf([0.6, 3.5, rx + 0.6, 2.45, rx + 0.6, 3.1, 0.6, 4.15]); Pf([0.9, 4.75, rx + 0.6, 3.75, rx + 0.6, 4.35, 0.9, 5.4]); // forehead chevrons
        Pf([0.5, 2.7, 1.35, 2.45, 1.3, 0.1, 2.3, -0.75, 2.0, -1.55, 0.55, -0.85, 0.5, 0.6]); // band behind the eye into the cheek curl
        Pf([rx - 0.2, 2.5, rx + 0.5, 2.5, rx + 0.45, 1.75, rx - 0.2, 1.9]); // top of the nose-bridge stripe (kept clear of the eye at sprite size)
        Pf([1.3, -2.5, 3.1, -3.3, 2.9, -3.95, 1.15, -3.15]); ctx.restore(); } // jaw hook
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
      if (f.style === 'stitchmask') { ctx.save(); headPathS(ctx, shape, rx, ry); ctx.clip(); // Abyss 2005: forehead → under the mouth, chin free
        ctx.fillStyle = f.c1; ctx.beginPath(); ctx.moveTo(-rx - 1, -2.2); ctx.lineTo(1.2, -3.0); ctx.lineTo(rx + 1, -3.5); ctx.lineTo(rx + 1, ry + 1); ctx.lineTo(-rx - 1, ry + 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = f.c3 || lt(f.c1); ctx.fillRect(2.4, -1.0, 2.2, 0.7); ctx.fillRect(0.6, 2.2, 3.0, 0.5); // sheen on the cheek + brow ridge
        ctx.fillStyle = shade(f.c1, -0.4); ctx.fillRect(1.5, -0.15, 2.7, 1.95); // deep eye holes
        ctx.fillStyle = f.c2; ctx.fillRect(1.9, -2.85, 2.6, 1.05); ctx.fillStyle = shade(f.c2, -0.4); for (const x of [2.5, 3.2, 3.9]) ctx.fillRect(x, -2.85, 0.3, 1.05); // stitched red mouth panel
        ctx.fillStyle = shade(f.c1, -0.35); ctx.fillRect(-rx, -2.6, rx + 1.4, 0.5); ctx.restore(); } // strap edge along the jaw
      if (f.style === 'nosemask') { ctx.save(); headPathS(ctx, shape, rx, ry); ctx.clip(); // Abyss 2010: forehead, eyes, nose
        ctx.fillStyle = f.c1; ctx.beginPath(); ctx.moveTo(-rx - 1, -0.6); ctx.lineTo(2.9, -1.2); ctx.lineTo(3.7, -2.15); ctx.lineTo(rx + 1, -1.6); ctx.lineTo(rx + 1, ry + 1); ctx.lineTo(-rx - 1, ry + 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = f.c2 || lt(f.c1); ctx.fillRect(1.45, -0.1, 2.8, 2.15); ctx.fillStyle = skin; ctx.fillRect(1.75, 0.15, 2.25, 1.6); // eye holes: thin trim + skin round the eyes
        ctx.fillStyle = lt(f.c1); ctx.fillRect(3.6, -1.5, 0.9, 1.3); ctx.restore(); } // nose piece highlight
      const masked = f.style === 'mask' || f.style === 'halfmask' || f.style === 'openmask' || f.style === 'luchamask' || f.style === 'stitchmask' || f.style === 'nosemask';
      if (!masked && f.style !== 'paint' && f.style !== 'skull' && f.style !== 'crowpaint') { ctx.fillStyle = dk(skin); ctx.beginPath(); ctx.ellipse(-0.55, 0.15, 0.85, 1.2, 0, 0, 7); ctx.fill(); ctx.fillStyle = shade(skin, -0.3); ctx.fillRect(-0.6, -0.3, 0.5, 0.9); /* ear */
        ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(rx - 0.9, 1.0); ctx.lineTo(rx + 0.7, -0.95); ctx.lineTo(rx - 0.2, -1.45); ctx.lineTo(rx - 0.9, -1.2); ctx.closePath(); ctx.fill(); ctx.fillStyle = dk(skin); ctx.fillRect(rx - 0.55, -1.45, 0.8, 0.45); /* nose + nostril shade */
        ctx.fillRect(1.7, 1.45, 2.3, 0.3); /* brow-ridge shadow over the eye */ }
      if (!masked) { ctx.fillStyle = look.hair.style === 'bald' ? shade(skin, -0.45) : look.hair.c1; ctx.fillRect(1.6, 1.7, 2.4, 0.6); /* brow */ }
      const ownEyes = f.style === 'stitchmask' || f.style === 'nosemask'; // a face mask (Abyss): his own eyes, small and shadowed in the eye holes
      if (ownEyes) { ctx.fillStyle = f.style === 'nosemask' ? dk(skin) : shade(f.c1, -0.4); ctx.fillRect(1.8, 0.55, 2.1, 1.0); ctx.fillStyle = '#f4f4f4'; ctx.fillRect(2.3, 0.6, 1.3, 0.75); }
      else if (f.style !== 'sunglasses' && f.style !== 'visor') { ctx.fillStyle = '#f4f4f4'; ctx.fillRect(1.9, 0.25, 1.9, 1.35); }
      // eye
      ctx.fillStyle = masked && !ownEyes ? '#f4f4f4' : '#1b1016';
      if (ownEyes) ctx.fillRect(2.95, 0.6, 0.7, 0.75); else ctx.fillRect(2.8, 0.25, 1.0, 1.35);
      if (f.style === 'sunglasses') { ctx.fillStyle = f.c1 === '#ffffff' ? '#101014' : f.c1; ctx.fillRect(0.6, 0.0, 4, 1.6); }
      if (f.style === 'visor') { ctx.fillStyle = f.c1; ctx.fillRect(-1, 1.6, 5.4, 1.3); }
      if (f.style === 'eyepatch') { ctx.fillStyle = '#111'; ctx.fillRect(1.8, -0.2, 2.2, 2); ctx.fillRect(-rx, 1.2, rx * 2, 0.6); }
      // mouth line
      if (!['mask', 'luchamask', 'stitchmask'].includes(f.style)) { ctx.fillStyle = shade(skin, -0.4); ctx.fillRect(2.6, -2.6, 1.2, 0.5); }
      if (fc.style !== 'none' && f.style !== 'mask' && f.style !== 'luchamask' && f.style !== 'stitchmask') { ctx.fillStyle = fc.c1;
        const jaw = (x) => { ctx.beginPath(); ctx.moveTo(0.1, 0.9); ctx.lineTo(1.0, 0.9); ctx.lineTo(1.3, -0.9); ctx.lineTo(rx - 0.3, -1.6); ctx.lineTo(rx + 0.1 + x * 0.3, -3.0 - x * 0.3); ctx.lineTo(rx - 0.6, -ry + 0.35 - x); ctx.lineTo(0.8, -ry - x * 0.8); ctx.lineTo(-0.9, -ry * 0.6 - x * 0.3); ctx.lineTo(-0.6, -0.9); ctx.closePath(); ctx.fill(); };
        if (fc.style === 'stubble') { ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.clip(); ctx.fillStyle = mixHex(skin, fc.c1, 0.45); jaw(0); ctx.restore(); ctx.fillStyle = fc.c1; }
        if (fc.style === 'beard' || fc.style === 'fullbeard') { jaw(fc.style === 'fullbeard' ? 1.4 : 0.5); ctx.fillStyle = dk(fc.c1); ctx.fillRect(0.0, -ry - (fc.style === 'fullbeard' ? 1.0 : 0.3), 2.4, 0.6); ctx.fillStyle = lt(fc.c1); ctx.fillRect(1.6, -2.9, 1.0, 0.5); ctx.fillStyle = fc.c1; ctx.fillRect(1.6, -2.0, 3.0, 0.9); }
        if (fc.style === 'mustache' || fc.style === 'horseshoe' || fc.style === 'goatee' || fc.style === 'fullbeard') ctx.fillRect(1.6, -2.0, 3.0, 0.9);
        if (fc.style === 'horseshoe' && !fc.thick) { ctx.fillRect(3.4, -4.2, 0.9, 2.6); }
        if (fc.style === 'horseshoe' && fc.thick) { ctx.beginPath(); ctx.moveTo(1.2, -1.5); ctx.lineTo(rx + 0.5, -1.55); ctx.lineTo(rx + 0.6, -2.6); ctx.lineTo(rx - 0.2, -2.7); ctx.lineTo(rx - 0.25, -ry + 0.5); ctx.lineTo(rx - 1.55, -ry + 0.7); ctx.lineTo(rx - 1.7, -2.55); ctx.lineTo(1.2, -2.45); ctx.closePath(); ctx.fill(); ctx.fillStyle = dk(fc.c1); ctx.fillRect(rx - 1.5, -ry + 0.7, 1.2, 0.4); ctx.fillStyle = fc.c1; } // Hulk Hogan: thick walrus horseshoe hanging to the jaw
        if (fc.style === 'goatee') ctx.fillRect(2.4, -4.6, 1.8, 2.2);
        if (fc.style === 'chinstrap') { ctx.beginPath(); ctx.ellipse(1.0, -2.6, 3.6, fc.style === 'chinstrap' ? 1.6 : 2.5, 0, Math.PI * 0.95, Math.PI * 0.05 + Math.PI * 2, true); ctx.fill(); if (fc.style !== 'chinstrap') ctx.fillRect(-2, -3.6, 6, 2.2); }
        if (fc.style === 'longbeard') { ctx.beginPath(); ctx.moveTo(-1.5, -1.8); ctx.lineTo(4.6, -1.8); ctx.lineTo(3.2, -8.5); ctx.lineTo(0.6, -7.8); ctx.closePath(); ctx.fill(); ctx.fillStyle = dk(fc.c1); ctx.fillRect(1.0, -7.4, 1.0, 4.4); }
        if (fc.c2 && fc.c2 !== fc.c1 && ['beard', 'fullbeard', 'longbeard', 'goatee'].includes(fc.style)) { ctx.fillStyle = fc.c2; const bot = fc.style === 'longbeard' ? -7.6 : -ry - (fc.style === 'fullbeard' ? 1.0 : 0.4); ctx.fillRect(2.2, bot, 1.1, -2.8 - bot); } // facial.c2: a dark centre stripe down the chin (Sting's painted beard)
        if (fc.style !== 'stubble') { ctx.fillStyle = shade(skin, -0.4); ctx.fillRect(2.7, -2.6, 1.1, 0.45); } // mouth stays readable through the beard
      }
      if (f.style === 'sincaramask') sinCaraMask(ctx, f, rx, ry, false); // Sin Cara 2011: the whole hood, drawn over the face (render/mask-sincara.js)
      }
      if (!hdF && o.expr === 'taunt' && f.hd === 'cardona') { ctx.fillStyle = '#2a1014'; ctx.fillRect(2.4, -2.95, 1.6, 0.9); ctx.fillStyle = '#d8707a'; ctx.fillRect(2.75, -4.3, 0.95, 1.9); ctx.fillStyle = '#b04a58'; ctx.fillRect(3.1, -4.1, 0.25, 1.4); ctx.fillStyle = skin; ctx.fillRect(1.9, 0.0, 2.3, 1.85); ctx.fillStyle = '#1b1016'; ctx.fillRect(2.2, 0.7, 1.8, 0.4); } // pixel face: Cardona's tongue-out taunt (mouth open, tongue down over the beard, eyes squeezed)
      hairShape(ctx, look.hair.style, rx, ry, 0, look.hair.c1, look.hair.c2, f.style === 'mask' || f.style === 'luchamask', J.ang, hairSway, !!o.hd, look.hair);
      hatShape(ctx, look.hat, rx, ry, 0);
      if (o.hd) hairHD(ctx, look, rx, ry);
      if (o.blood > 0) { ctx.fillStyle = '#b3001b'; ctx.globalAlpha = Math.min(1, 0.4 + o.blood); ctx.fillRect(0.5, 1.8, 3.6, 1.6); if (o.blood > 0.35) { ctx.fillRect(2.8, -3.5, 1.2, 5); ctx.fillRect(1.0, -4, 0.9, 5); } if (o.blood > 0.7) ctx.fillRect(-1.2, -3, 1, 6); ctx.globalAlpha = o.alpha ?? 1; }
    }
    ctx.restore();
  };
  // HD faces (render.js hdHeads): o.part = 'head' draws only the head (outline + fill) at the overlay's resolution; 'farm' only the front arm (its silhouette masks the head)
  if (o.part === 'head') { if (!o.hd) drawHead(0); drawHead(1); ctx.restore(); return J; } // HD: no outline of its own, the pixel sprite's 1-px outline frames it
  if (o.part === 'farm') { drawLimbArm(J.fa, false, 0); drawLimbArm(J.fa, false, 1); ctx.restore(); return J; }
  if (o.part === 'fleg') { drawLeg(J.fl, false, 0); drawLeg(J.fl, false, 1); ctx.restore(); return J; }
  if (o.part === 'fprints') { drawLeg(J.fl, false, 1, 'prints'); ctx.restore(); return J; } // HD prints on the front leg (side-cut trunks, printed pads), drawn over the 'fleg' cut
  if (o.part === 'prints') { drawPrints(ctx, look, J, W); ctx.restore(); return J; } // HD gear prints (render/hd-heads.js): the printed art (decal kind 'print') at the overlay's resolution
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
// referee shirt (top.pattern 'referee', the game's referee Tony S.): vertical stripes c2 on c1 parallel to the spine, clipped to the
// shirt; black V collar (c3) with the neck showing inside it; stripes stay at least ~1 screen pixel wide at any camera zoom (S = px per unit)
function refShirt(ctx, top, hip, sh, cw, fx, fy, skin, S, clip) { const sw = Math.max(0.95, 1.05 / (S || 1)) * (+top.stripeW || 1), per = sw * 2.1;
  // top.stripes 'pair' (Charles Robinson's polo): only two stripes, down the front of the chest; otherwise stripes all over (top.stripeW = width factor)
  const pair = top.stripes === 'pair', D = pair ? [cw / 2 - 2.2, cw / 2 - 3.9] : null;
  ctx.save(); clip(); ctx.fillStyle = top.c2; const half = cw / 2 + 3; for (let k = 0, d = pair ? D[0] : -half + per * 0.35; pair ? k < 2 : d < half; k++, d = pair ? D[k] : d + per) { const a = part(hip, sh, -0.25), b = part(hip, sh, 1.35); const o = { x: fx * d, y: fy * d }; quad(ctx, { x: a.x + o.x, y: a.y + o.y }, { x: b.x + o.x, y: b.y + o.y }, sw, sw); }
  ctx.restore();
  const t0 = part(hip, sh, 1.0), ap = part(hip, sh, 0.84), F = d => ({ x: fx * d, y: fy * d }); const a = F(cw / 2 + 0.3), b = F(cw / 2 - 3.8), c = F(cw / 2 - 0.9);
  ctx.fillStyle = top.c3 || top.c2; ctx.beginPath(); ctx.moveTo(t0.x + a.x, t0.y + a.y + 0.2); ctx.lineTo(t0.x + b.x - fx * 0.3, t0.y + b.y + 0.2); ctx.lineTo(ap.x + c.x - fx * 0.2, ap.y + c.y - 0.9); ctx.closePath(); ctx.fill(); // black collar band
  const t1 = part(hip, sh, 1.03); cap(ctx, { x: t1.x - fx * (cw / 2 - 0.8), y: t1.y - fy * (cw / 2 - 0.8) }, { x: t1.x + b.x, y: t1.y + b.y }, 0.9); // collar round the back of the neck
  ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(t0.x + F(cw / 2 - 0.3).x, t0.y + 0.45); ctx.lineTo(t0.x + F(cw / 2 - 2.4).x, t0.y + 0.45); ctx.lineTo(ap.x + c.x + fx * 0.1, ap.y + c.y + 1.3); ctx.closePath(); ctx.fill(); } // the neck inside the V
// referee sleeve: a stripe down the short sleeve, black cuff at its end, small US flag patch on the near sleeve
function refSleeve(ctx, top, A, back, w, S) { const c2 = back ? shade(top.c2, -0.2) : top.c2, c3 = top.c3 || top.c2; const sw = Math.max(0.9, 1.0 / (S || 1)), s0 = A[0], s1 = part(A[0], A[1], 0.5);
  ctx.save(); capPath(ctx, s0, part(A[0], A[1], 0.2), w + 0.3); quadPath(ctx, s0, s1, w + 0.3, w + 0.3); ctx.clip(); const dx = s1.x - s0.x, dy = s1.y - s0.y, L = Math.hypot(dx, dy) || 1, n = { x: -dy / L, y: dx / L }, ext = { x: dx / L * (w / 2 + 1), y: dy / L * (w / 2 + 1) };
  ctx.fillStyle = c2; if (top.stripes !== 'pair') for (const d of [-0.3, 0.3]) { const o = { x: n.x * d * w, y: n.y * d * w }; quad(ctx, { x: s0.x - ext.x + o.x, y: s0.y - ext.y + o.y }, { x: s1.x + ext.x + o.x, y: s1.y + ext.y + o.y }, sw, sw); } // stripes down the sleeve
  ctx.fillStyle = c3; quad(ctx, part(A[0], A[1], 0.435), part(A[0], A[1], 0.51), w + 1, w + 1); ctx.restore(); // black cuff (hem of the sleeve)
  if (!back && top.flag) { const q = part(A[0], A[1], 0.2), fl = top.flag; ctx.fillStyle = fl[0]; ctx.fillRect(q.x - 0.9, q.y - 0.7, 1.8, 1.4); ctx.fillStyle = fl[2] || '#f4f4f4'; ctx.fillRect(q.x - 0.9, q.y - 0.12, 1.8, 0.3); ctx.fillStyle = fl[1]; ctx.fillRect(q.x - 0.9, q.y - 0.05, 0.85, 0.75); } }
// printed art on a covered top (top.pattern): tie-dye bands, stars & stripes, dark scale print, skull tee, hem stripe
function topPattern(ctx, top, hip, sh, ww, cw, J, skin) { const fx = Math.cos(J.tang), fy = -Math.sin(J.tang); const P = top.pattern;
  if (P === 'tiedye') { ctx.fillStyle = top.c2; quad(ctx, part(hip, sh, 0.55), part(hip, sh, 0.72), cw * 0.9, cw * 0.95); ctx.fillStyle = top.c3 || top.c2; quad(ctx, part(hip, sh, 0.82), part(hip, sh, 1.0), cw * 0.95, cw); ctx.fillStyle = '#1a1424'; const c0 = part(hip, sh, 0.42); ctx.beginPath(); ctx.arc(c0.x + fx * 1.8, c0.y + fy * 1.8, 1.9, 0, 7); ctx.fill(); ctx.fillStyle = '#f2f2f2'; ctx.fillRect(c0.x + fx * 1.8 - 0.4, c0.y + fy * 1.8, 1, 1); }
  else if (P === 'usa') { for (const k of [0.3, 0.46]) { ctx.fillStyle = top.c2; quad(ctx, part(hip, sh, k), part(hip, sh, k + 0.08), ww + 0.6, ww + 0.8); ctx.fillStyle = top.c3 || '#f4f4f4'; quad(ctx, part(hip, sh, k + 0.08), part(hip, sh, k + 0.16), ww + 0.7, ww + 0.9); } }
  else if (P === 'scales') { ctx.fillStyle = top.c2; for (let i = 0; i < 6; i++) { const q = part(hip, sh, 0.25 + i * 0.12); const sd = (i % 2 ? 1.6 : -0.4); ctx.fillRect(q.x + fx * sd - 0.6, q.y + fy * sd - 0.5, 1.4, 1); } }
  else if (P === 'skull') { ctx.fillStyle = top.c3 || '#f0f0f0'; const c0 = part(hip, sh, 0.68); ctx.beginPath(); ctx.arc(c0.x + fx * 2.2, c0.y + fy * 2.2, 1.9, 0, 7); ctx.fill(); ctx.fillStyle = top.c2; ctx.fillRect(c0.x + fx * 2.2 - 0.9, c0.y + fy * 2.2 - 2.6, 1.8, 1); }
  else if (P === 'chestprint') { const c0 = part(hip, sh, 0.66), ox = fx * (cw / 2 - 2.6), oy = fy * (cw / 2 - 2.6); // team-tee chest print: a word line (c2) over a big accent block (c3)
    ctx.fillStyle = top.c2; ctx.fillRect(c0.x + ox - 1.6, c0.y + oy - 2.4, 3.2, 0.9); ctx.fillStyle = top.c3 || top.c2; ctx.fillRect(c0.x + ox - 1.3, c0.y + oy - 1.1, 2.6, 2.2); ctx.fillStyle = top.c2; ctx.fillRect(c0.x + ox - 0.5, c0.y + oy - 0.7, 1, 1.4); }
  else if (P === 'boxprint') { const c0 = part(hip, sh, 0.62), ox = fx * (cw / 2 - 2.4), oy = fy * (cw / 2 - 2.4); // big box-frame chest print (c2 frame + letters, c3 splatter); generic, no words
    ctx.fillStyle = top.c2; ctx.fillRect(c0.x + ox - 2.6, c0.y + oy - 1.9, 5.2, 3.8); ctx.fillStyle = top.c1; ctx.fillRect(c0.x + ox - 2.0, c0.y + oy - 1.3, 4.0, 2.6); ctx.fillStyle = top.c2; for (const dx of [-1.6, -0.3, 1.0]) ctx.fillRect(c0.x + ox + dx - 0.05, c0.y + oy - 1.0, 0.75, 2.0);
    if (top.c3 && top.c3 !== top.c1) { ctx.fillStyle = top.c3; ctx.fillRect(c0.x + ox - 2.6, c0.y + oy + 0.9, 1.0, 0.7); ctx.fillRect(c0.x + ox + 1.7, c0.y + oy - 1.9, 0.9, 0.6); } }
  else if (P === 'mdkprint') { const c0 = part(hip, sh, 0.62), ox = fx * (cw / 2 - 2.4), oy = fy * (cw / 2 - 2.4); // Nick Gage's MDK tee: white box frame, three red block letters (M D K) with white edges
    const X = c0.x + ox, Y = c0.y + oy; ctx.fillStyle = top.c2; ctx.fillRect(X - 2.8, Y - 1.9, 5.6, 3.8); ctx.fillStyle = top.c1; ctx.fillRect(X - 2.25, Y - 1.35, 4.5, 2.7);
    ctx.fillStyle = top.c3 || '#c8282a'; ctx.fillRect(X - 1.95, Y - 1.05, 1.25, 2.1); ctx.fillRect(X - 0.55, Y - 1.05, 1.15, 2.1); ctx.fillRect(X + 0.75, Y - 1.05, 1.1, 2.1);
    ctx.fillStyle = top.c1; ctx.fillRect(X - 1.5, Y - 1.05, 0.35, 1.1); ctx.fillRect(X - 0.2, Y - 0.6, 0.35, 1.2); ctx.fillRect(X + 1.2, Y - 0.2, 0.65, 0.4); } // the letters' counters
  else if (P === 'vneck' || P === 'abyss10') { const t0 = part(hip, sh, 0.99), ap = part(hip, sh, P === 'vneck' ? 0.56 : 0.8), F = d => ({ x: fx * d, y: fy * d });
    const a = F(cw / 2 + 0.2), b = F(cw / 2 - (P === 'vneck' ? 3.6 : 3.0)), c = F(cw / 2 - (P === 'vneck' ? 1.3 : 1.2));
    const vee = (inset) => { ctx.beginPath(); ctx.moveTo(t0.x + a.x, t0.y + a.y); ctx.lineTo(t0.x + b.x, t0.y + b.y + inset); ctx.lineTo(ap.x + c.x, ap.y + c.y + inset * 0.6); ctx.closePath(); ctx.fill(); };
    if (P === 'abyss10') { ctx.fillStyle = top.c2; vee(-0.0); ctx.fillStyle = skin || top.c1; ctx.beginPath(); ctx.moveTo(t0.x + a.x, t0.y + a.y); ctx.lineTo(t0.x + F(cw / 2 - 2.3).x, t0.y + F(cw / 2 - 2.3).y); ctx.lineTo(ap.x + F(cw / 2 - 0.9).x, ap.y + F(cw / 2 - 0.9).y + 0.75); ctx.closePath(); ctx.fill(); // piped V collar
      const m = part(hip, sh, 0.72), o = F(cw / 2 - 3.1); ctx.fillStyle = top.c3 || top.c2; ctx.fillRect(m.x + o.x - 0.9, m.y + o.y - 0.2, 1.8, 0.45); ctx.fillRect(m.x + o.x - 0.2, m.y + o.y - 0.9, 0.45, 1.8); ctx.fillRect(m.x + o.x - 0.75, m.y + o.y - 0.75, 0.4, 0.4); ctx.fillRect(m.x + o.x + 0.35, m.y + o.y + 0.35, 0.4, 0.4); // white symbol on the chest
      const s2 = part(hip, sh, 0.9); ctx.fillStyle = top.c2; ctx.fillRect(s2.x - fx * (cw / 2 - 0.6) - 0.5, s2.y - fy * (cw / 2 - 0.6) - 0.3, 1.0, 0.6); return; } // armhole piping at the back shoulder
    ctx.fillStyle = skin || top.c1; vee(0); ctx.fillStyle = top.c2; const lo = part(hip, sh, 0.1); ctx.beginPath(); ctx.moveTo(ap.x + c.x - 0.35, ap.y + c.y); ctx.lineTo(ap.x + c.x + 0.35, ap.y + c.y); ctx.lineTo(lo.x + c.x + 0.35, lo.y + c.y); ctx.lineTo(lo.x + c.x - 0.35, lo.y + c.y); ctx.closePath(); ctx.fill(); // lace strip down the front
    ctx.fillStyle = top.c3 || top.c2; for (const k of [0.78, 0.86, 0.94]) { const q = part(hip, sh, k); ctx.fillRect(q.x - fx * (cw / 2 - 0.7) - 0.3, q.y - fy * (cw / 2 - 0.7) - 0.3, 0.6, 0.6); } } // studs round the armhole
  else if (P === 'zigzag') { ctx.fillStyle = top.c3 || top.c2; for (const k of [0.8, 0.9]) { const q = part(hip, sh, k); for (let i = 0; i < 4; i++) { const d0 = -cw / 2 + 0.6 + i * (cw - 1.2) / 4, d1 = d0 + (cw - 1.2) / 8; ctx.beginPath(); ctx.moveTo(q.x + fx * d0, q.y + fy * d0); ctx.lineTo(q.x + fx * d1, q.y + fy * d1 + 0.9); ctx.lineTo(q.x + fx * (d1 + (cw - 1.2) / 8), q.y + fy * (d1 + (cw - 1.2) / 8)); ctx.lineTo(q.x + fx * d1, q.y + fy * d1 + 0.35); ctx.closePath(); ctx.fill(); } } } // zigzag stitch bands across the shoulders (leather vest)
  else if (P === 'codycoat') codyCoatTorso(ctx, top, hip, sh, ww, cw, fx, fy, skin);
  else if (P === 'flairrobe') flairRobeTorso(ctx, top, hip, sh, ww, cw, fx, fy);
  else if (P === 'hem') { ctx.fillStyle = top.c2; quad(ctx, part(hip, sh, -0.02), part(hip, sh, 0.12), ww + 0.7, ww + 0.7); } }
// ---- DLC wrestler Cody Rhodes (2026) gear, by eye from the owner's photos (IMG_2183-2186): white tights with the eagle-head print on the
// thigh (photo cut-out, bottom.thigh), a camo strip down the outside of the thigh with gold trim, white/gold bands at the knee, camo from the
// knee to the white boots, a gold star on the shin; entrance coat = dark olive leather top with white chevron panels, black lapels with
// gold stripes, gold epaulettes, US flag patch, open to the waist; ankle-length camo skirt with a black front edge + gold stars, white/red/gold
// striped lower panel and red satin lining.
function star5(ctx, x, y, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y - Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
function sideN(a, b, bx, by) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; let n = { x: -dy / L, y: dx / L }; if (n.x * bx + n.y * by < 0) n = { x: -n.x, y: -n.y }; return n; } // unit normal pointing to the front
const cOff = (p, n, d) => ({ x: p.x + n.x * d, y: p.y + n.y * d });
function camoSpots(ctx, a, b, wd, n, cols, count, seed) { for (let i = 0; i < count; i++) { const k = ((i * 37 + seed * 11) % 97) / 97, d = ((((i * 53 + seed * 7) % 89) / 89) - 0.5) * wd * 0.62; const q = cOff(part(a, b, k), n, d); ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.ellipse(q.x, q.y, 0.55 + (i % 3) * 0.22, 0.38 + (i % 2) * 0.2, (i * 0.7) % 3, 0, 7); ctx.fill(); } }
function codyLegs(ctx, bot, hipP, kn, foot, bx, by, back, thW, shinW, bootH) {
  const D = back ? -0.2 : 0, gold = shade(bot.c3 || '#c9a848', D), olive = shade(bot.c2 || '#4f5a34', D), dark = shade(bot.c4 || '#24241c', D), tan = shade(bot.c5 || '#9c8758', D), white = shade(bot.c1, D), cam = [dark, tan, dark, shade(olive, -0.15)];
  const nT = sideN(hipP, kn, bx, by), nS = sideN(kn, foot, bx, by), cm = part(kn, foot, 0.33), bt = part(kn, foot, Math.max(0.36, 1 - bootH + 0.03));
  if (!back && bot.thigh) { const im = cachedImg(bot.thigh); if (im) { const e = part(hipP, kn, 0.86), L2 = Math.hypot(e.x - hipP.x, e.y - hipP.y), wd = thW(0.3); ctx.save(); ctx.beginPath(); quadPath(ctx, part(hipP, kn, 0.04), e, thW(0.04), thW(0.86)); ctx.clip(); const m = part(hipP, e, 0.5); ctx.translate(m.x, m.y); ctx.rotate(Math.atan2(e.y - hipP.y, e.x - hipP.x) - Math.PI / 2); ctx.scale(nT.x * by - nT.y * bx > 0 ? 1 : -1, -1); ctx.drawImage(im, -wd / 2, -L2 / 2, wd, L2); ctx.restore(); } } // eagle-head print on the thigh (photo cut-out)
  // camo strip down the outside/back of the thigh with a gold studded edge on its front side
  const s0 = cOff(part(hipP, kn, 0.02), nT, -thW(0.02) * 0.34), s1 = cOff(part(hipP, kn, 0.86), nT, -thW(0.86) * 0.34);
  ctx.fillStyle = olive; quad(ctx, s0, s1, thW(0.02) * 0.3, thW(0.86) * 0.3); camoSpots(ctx, s0, s1, thW(0.4) * 0.3, nT, cam, 4, 1);
  ctx.fillStyle = gold; quad(ctx, cOff(s0, nT, thW(0.02) * 0.16), cOff(s1, nT, thW(0.86) * 0.16), 0.38, 0.38); ctx.fillStyle = shade(gold, 0.35); for (const k of [0.2, 0.45, 0.7]) { const q = cOff(part(s0, s1, k), nT, thW(0.5) * 0.16); ctx.fillRect(q.x - 0.15, q.y - 0.15, 0.3, 0.3); } // studs
  // camo from just above the knee to the boot tops, with white/gold bands round the knee
  ctx.fillStyle = olive; quad(ctx, part(hipP, kn, 0.86), kn, thW(0.86) + 0.15, thW(1) + 0.15); quad(ctx, kn, cm, shinW(0) + 0.15, shinW(0.33) + 0.15); quad(ctx, cm, bt, shinW(0.33) + 0.15, shinW(Math.max(0.36, 1 - bootH + 0.03)) + 0.15);
  camoSpots(ctx, part(hipP, kn, 0.86), bt, shinW(0.2), nS, cam, 9, 3);
  const band = (a, b, k0, k1, W0) => { ctx.fillStyle = white; quad(ctx, part(a, b, k0), part(a, b, k1), W0, W0); ctx.fillStyle = gold; quad(ctx, part(a, b, k0), part(a, b, k0 + 0.02), W0 + 0.1, W0 + 0.1); quad(ctx, part(a, b, k1 - 0.02), part(a, b, k1), W0 + 0.1, W0 + 0.1); };
  band(hipP, kn, 0.86, 0.95, thW(0.9) + 0.3); band(kn, foot, 0.06, 0.14, shinW(0.1) + 0.3);
  if (!back) { ctx.fillStyle = gold; const q = cOff(part(kn, foot, 0.25), nS, shinW(0.25) * 0.12); star5(ctx, q.x, q.y, 0.95); } } // gold star on the shin
function codyHem(ctx, top, a, e, W, bx, by, back) { // the long coat's skirt (one capsule per leg)
  const D = back ? -0.2 : 0, gold = shade(top.c4 || '#c9a848', D), blk = shade(top.c2 || '#141416', D), white = shade(top.c3 || '#f0ede4', D), red = shade(top.c5 || '#b3121c', D), n = sideN(a, e, bx, by);
  camoSpots(ctx, part(a, e, 0.12), part(a, e, 0.62), W, n, ['#1c1c16', '#8c7448', '#5f6a34', '#2a2a1c', '#a08a58'], 14, back ? 5 : 2); camoSpots(ctx, part(a, e, 0.2), part(a, e, 0.6), W * 0.8, n, ['#6b5a36', '#1c1c16'], 8, back ? 9 : 7); // woodland camo (green / brown / black / tan)
  ctx.fillStyle = white; quad(ctx, part(a, e, 0.62), e, W, W); ctx.fillStyle = red; for (const k of [0.7, 0.82]) quad(ctx, part(a, e, k), part(a, e, k + 0.06), W, W); ctx.fillStyle = gold; for (const k of [0.62, 0.675, 0.775, 0.88, 0.94]) quad(ctx, part(a, e, k), part(a, e, k + 0.015), W, W); // white panel with red + gold stripes at the bottom
  ctx.fillStyle = gold; quad(ctx, part(a, e, 0.995), e, W + 0.1, W + 0.1);
  if (!back) { ctx.fillStyle = blk; quad(ctx, cOff(part(a, e, 0.1), n, W / 2 - 0.5), cOff(e, n, W / 2 - 0.5), 1.0, 1.0); ctx.fillStyle = gold; quad(ctx, cOff(part(a, e, 0.1), n, W / 2 - 1.05), cOff(e, n, W / 2 - 1.05), 0.28, 0.28); ctx.fillStyle = '#ece6d2'; for (const k of [0.3, 0.55, 0.8]) { const q = cOff(part(a, e, k), n, W / 2 - 0.5); star5(ctx, q.x, q.y, 0.42); } // black front edge, gold line, stars
    ctx.fillStyle = red; quad(ctx, cOff(part(a, e, 0.35), n, -W / 2 + 0.3), cOff(part(a, e, 0.98), n, -W / 2 + 0.3), 0.55, 0.9); } } // red satin lining at the back edge
function codySleeve(ctx, top, A, back, w) { const D = back ? -0.2 : 0, gold = shade(top.c4 || '#c9a848', D), blk = shade(top.c2 || '#141416', D);
  ctx.fillStyle = blk; cap(ctx, part(A[1], A[2], 0.8), part(A[1], A[2], 0.93), w + 0.5); ctx.fillStyle = gold; cap(ctx, part(A[1], A[2], 0.8), part(A[1], A[2], 0.83), w + 0.6); // black cuff, gold edge
  if (back) return; ctx.fillStyle = gold; const s = part(A[1], A[2], 0.55); star5(ctx, s.x, s.y, 0.75); // gold star on the forearm
  const q = part(A[0], A[1], 0.35); ctx.fillStyle = '#c8202e'; ctx.fillRect(q.x - 0.85, q.y - 0.6, 1.7, 1.2); ctx.fillStyle = '#f4f4f0'; for (const dy of [-0.3, 0.18]) ctx.fillRect(q.x - 0.85, q.y + dy, 1.7, 0.22); ctx.fillStyle = '#1d2f6a'; ctx.fillRect(q.x - 0.85, q.y, 0.8, 0.6); } // US flag patch on the upper arm
function codyCoatTorso(ctx, top, hip, sh, ww, cw, fx, fy, skin) { const gold = top.c4 || '#c9a848', blk = top.c2 || '#141416', white = top.c3 || '#f0ede4', F = (p, d) => ({ x: p.x + fx * d, y: p.y + fy * d });
  const t0 = part(hip, sh, 0.97), b0 = part(hip, sh, 0.1);
  ctx.fillStyle = white; quad(ctx, F(part(hip, sh, 0.42), -cw * 0.02), F(part(hip, sh, 0.92), cw * 0.02), cw * 0.3, cw * 0.38); ctx.fillStyle = gold; quad(ctx, F(part(hip, sh, 0.42), -cw * 0.17), F(part(hip, sh, 0.92), -cw * 0.17), 0.32, 0.32); quad(ctx, F(part(hip, sh, 0.42), cw * 0.13), F(part(hip, sh, 0.92), cw * 0.19), 0.32, 0.32); // white chevron panel, gold edges
  ctx.fillStyle = skin; ctx.beginPath(); const p0 = F(t0, cw / 2 + 0.1), p1 = F(t0, cw / 2 - 2.6), p2 = F(b0, cw / 2 - 1.2), p3 = F(b0, cw / 2 + 0.1); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath(); ctx.fill(); // open to the waist: chest + abs show
  ctx.fillStyle = shade(skin, -0.22); for (const k of [0.3, 0.42, 0.54]) { const q = F(part(hip, sh, k), cw / 2 - 0.5); ctx.fillRect(q.x - 0.3, q.y - 0.2, 0.6, 0.4); } const pc = F(part(hip, sh, 0.7), cw / 2 - 0.9); ctx.fillRect(pc.x - 0.6, pc.y - 0.2, 1.2, 0.4); // abs + pec line
  ctx.fillStyle = blk; quad(ctx, F(part(hip, sh, 0.98), cw / 2 - 2.9), F(part(hip, sh, 0.12), cw / 2 - 1.5), 1.2, 0.8); ctx.fillStyle = gold; quad(ctx, F(part(hip, sh, 0.98), cw / 2 - 3.3), F(part(hip, sh, 0.12), cw / 2 - 1.85), 0.26, 0.22); // black lapel with a gold stripe
  ctx.fillStyle = gold; const ep = F(part(hip, sh, 1.0), -cw * 0.05); ctx.beginPath(); ctx.ellipse(ep.x, ep.y, cw * 0.28, 0.8, 0, 0, 7); ctx.fill(); ctx.fillStyle = shade(gold, 0.35); for (const d of [-1.2, 0, 1.2]) ctx.fillRect(ep.x + d - 0.2, ep.y + 0.5, 0.4, 0.55); } // gold epaulette
// tattoo ink (look.tattoo): a solid mix of skin + ink colour (no alpha, so the crisp palette keeps it clean) with lighter linework breaking it
// up, so a sleeve reads as artwork rather than a stocking. sleeve/full = both arms shoulder to wrist; forearm = front forearm; tribal = band.
function armInk(ctx, look, A, back, u0, u1, f0, f1) { const t = look.tattoo, st = t && t.style; if (!st || st === 'none' || st === 'chest' || st === 'back' || st === 'leg') return;
  const ink = mixHex(look.skin, t.c1, 0.72), mid = mixHex(look.skin, t.c1, 0.45), inkB = back ? shade(ink, -0.2) : ink;
  if (st === 'samoan') { // Umaga: tribal swirl over the shoulder cap + upper arm, a full Samoan band sleeve on the forearm (banded rows), a portrait piece on the forearm
    const sk0 = back ? shade(look.skin, -0.2) : look.skin, n = awayN(A[0], A[1]), n2 = awayN(A[1], A[2]); ctx.fillStyle = inkB;
    limb(ctx, part(A[0], A[1], 0.0), part(A[0], A[1], 0.62), u0 * 0.96, lerp(u0, u1, 0.62) * 0.9); ctx.fillStyle = sk0; for (const [k, s2] of [[0.22, 0.35], [0.4, -0.3], [0.55, 0.32]]) { const q = part(A[0], A[1], k); ctx.beginPath(); ctx.arc(q.x + n.x * s2 * u0, q.y + n.y * s2 * u0, u0 * 0.32, 0, 7); ctx.fill(); }
    ctx.fillStyle = inkB; limb(ctx, part(A[1], A[2], 0.08), part(A[1], A[2], back ? 0.42 : 0.44), f0 * 0.95, lerp(f0, f1, 0.45) * 0.95); ctx.fillStyle = mid; for (const k of [0.16, 0.26, 0.36]) cap(ctx, part(A[1], A[2], k), part(A[1], A[2], k + 0.025), f0 * 0.98); return; }
  if (st === 'tribalfull') { const a = part(A[0], A[1], 0.04), e2 = part(A[0], A[1], 0.9); ctx.fillStyle = inkB; limb(ctx, a, e2, u0 * 0.94, lerp(u0, u1, 0.9) * 0.94); ctx.fillStyle = back ? shade(look.skin, -0.2) : look.skin; for (const [k, s] of [[0.28, 0.3], [0.48, -0.25], [0.66, 0.3], [0.82, -0.2]]) { const q = part(A[0], A[1], k), n = awayN(A[0], A[1]); quad(ctx, { x: q.x + n.x * s * u0 - 0.6, y: q.y + n.y * s * u0 }, { x: q.x + n.x * s * u0 + 0.9, y: q.y + n.y * s * u0 - 1.1 }, 0.7, 0.3); } return; } // bold black tribal: shoulder to elbow with skin points cut through it (Giant Bernard)
  if (st === 'tribalarms') { // black tribal on both arms (Abyss): two spiked blades down the upper arm from the shoulder cap + one on the forearm, skin between
    const k = mixHex(look.skin, t.c1, 0.88), kB = back ? shade(k, -0.2) : k; ctx.fillStyle = kB; const n = awayN(A[0], A[1]), n2 = awayN(A[1], A[2]);
    const blade = (P0, P1, k0, k1, s0, s1, w0, nn, ww) => { const a = part(P0, P1, k0), b = part(P0, P1, k1); ctx.beginPath(); ctx.moveTo(a.x + nn.x * (s0 - w0) * ww, a.y + nn.y * (s0 - w0) * ww); ctx.lineTo(a.x + nn.x * (s0 + w0) * ww, a.y + nn.y * (s0 + w0) * ww); ctx.lineTo(b.x + nn.x * s1 * ww, b.y + nn.y * s1 * ww); ctx.closePath(); ctx.fill(); };
    blade(A[0], A[1], 0.02, 0.74, 0.12, 0.42, 0.42, n, u0); blade(A[0], A[1], 0.1, 0.6, -0.2, -0.46, 0.3, n, u0); blade(A[1], A[2], 0.18, 0.7, 0.05, 0.38, 0.34, n2, f0); return; }
  const up = st === 'sleeve' || st === 'full', fore = up || (st === 'forearm' && !back);
  if (up) { const a = part(A[0], A[1], 0.14); ctx.fillStyle = inkB; limb(ctx, a, A[1], lerp(u0, u1, 0.14) * 0.94, u1 * 0.94); tone(ctx, a, A[1], u0 * 0.94, u1 * 0.94, dk(inkB), null);
    if (!back) { ctx.fillStyle = mid; for (const [k, s] of [[0.32, 0.22], [0.55, -0.18], [0.78, 0.2]]) { const q = part(A[0], A[1], k); const n = awayN(A[0], A[1]); ctx.fillRect(q.x + n.x * s * u0 - 0.45, q.y + n.y * s * u0 - 0.35, 0.9, 0.7); } } }
  if (fore) { const b = part(A[1], A[2], 0.8); ctx.fillStyle = inkB; limb(ctx, up ? A[1] : part(A[1], A[2], 0.12), b, f0 * 0.92, lerp(f0, f1, 0.8) * 0.92); tone(ctx, A[1], b, f0 * 0.92, f1 * 0.92, dk(inkB), null);
    if (!back) { ctx.fillStyle = mid; for (const [k, s] of [[0.3, -0.2], [0.55, 0.2]]) { const q = part(A[1], A[2], k); const n = awayN(A[1], A[2]); ctx.fillRect(q.x + n.x * s * f0 - 0.45, q.y + n.y * s * f0 - 0.35, 0.9, 0.7); } } }
  if (st === 'tribal' && !back) { ctx.fillStyle = ink; const a = part(A[0], A[1], 0.3), b = part(A[0], A[1], 0.6); quad(ctx, a, b, u0 * 0.96, lerp(u0, u1, 0.6) * 0.96); const n = awayN(A[0], A[1]); ctx.fillStyle = mid; ctx.fillRect(a.x - n.x * u0 * 0.2 - 0.4, a.y - n.y * u0 * 0.2 - 0.6, 0.8, 0.8); } }
// chest / back / full-body pieces on a bare torso (front = +f side, back = -f side)
function torsoInk(ctx, look, hip, sh, ww, cw, fx, fy) { const t = look.tattoo, st = t && t.style; if (!st || !['chest', 'back', 'full', 'tribalfull', 'samoan', 'script'].includes(st)) return;
  if (st === 'script') { const c = part(hip, sh, 0.8), x0 = c.x + fx * (cw / 2 - 3.2), y0 = c.y + fy * (cw / 2 - 3.2); ctx.strokeStyle = mixHex(look.skin, t.c1, 0.7); ctx.lineWidth = 0.32; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0 + 0.5); ctx.lineTo(x0 + 0.5, y0 - 0.2); ctx.lineTo(x0 + 0.9, y0 + 0.3); ctx.lineTo(x0 + 1.4, y0 - 0.1); ctx.lineTo(x0 + 1.9, y0 + 0.25); ctx.lineTo(x0 + 2.4, y0 - 0.05); ctx.stroke(); return; } // one-word script across the upper pec (Cody Rhodes' 'Dream')
  if (st === 'samoan') { const ink = mixHex(look.skin, t.c1, 0.72), mid = mixHex(look.skin, t.c1, 0.42); // Umaga: tribal over the shoulders/upper chest, a red + black centre-chest piece, ink on the upper back
    ctx.fillStyle = ink; for (const sd of [1, -1]) { const a = part(hip, sh, 1.0), m = part(hip, sh, 0.7); ctx.beginPath(); ctx.moveTo(a.x + sd * fx * (cw / 2 + 0.3), a.y + sd * fy * (cw / 2 + 0.3)); ctx.lineTo(a.x + sd * fx * 0.2, a.y + sd * fy * 0.2); ctx.lineTo(m.x + sd * fx * (cw / 2 - 1.6), m.y + sd * fy * (cw / 2 - 1.6)); ctx.lineTo(m.x + sd * fx * (cw / 2 + 0.3), m.y + sd * fy * (cw / 2 + 0.3)); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = mid; for (const [k, d] of [[0.92, 1.2], [0.82, 2.2], [0.76, 0.9]]) { const q = part(hip, sh, k); ctx.fillRect(q.x + fx * (cw / 2 - d) - 0.6, q.y + fy * (cw / 2 - d) - 0.3, 1.2, 0.6); }
    const c = part(hip, sh, 0.86); ctx.fillStyle = t.c2 || '#8a1c1c'; ctx.fillRect(c.x + fx * (cw / 2 - 0.6) - 0.35, c.y + fy * (cw / 2 - 0.6) - 1.4, 0.7, 2.6); return; }
  if (st === 'tribalfull') { const ink = mixHex(look.skin, t.c1, 0.72); ctx.fillStyle = ink; for (const sd of [1, -1]) { const a = part(hip, sh, 0.98), m = part(hip, sh, 0.62); ctx.beginPath(); ctx.moveTo(a.x + sd * fx * (cw / 2 + 0.2), a.y + sd * fy * (cw / 2 + 0.2)); ctx.lineTo(a.x + sd * fx * 0.6, a.y + sd * fy * 0.6); ctx.lineTo(m.x + sd * fx * (cw / 2 - 1.0), m.y + sd * fy * (cw / 2 - 1.0)); ctx.lineTo(m.x + sd * fx * (cw / 2 + 0.2), m.y + sd * fy * (cw / 2 + 0.2)); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = look.skin; for (const [k, d] of [[0.9, 1.4], [0.8, 2.6], [0.7, 1.2]]) { const q = part(hip, sh, k); ctx.fillRect(q.x + fx * (cw / 2 - d) - 0.7, q.y + fy * (cw / 2 - d) - 0.3, 1.4, 0.6); } return; } // tribal across both pecs + shoulders (Giant Bernard)
  const ink = mixHex(look.skin, t.c1, 0.72), mid = mixHex(look.skin, t.c1, 0.45);
  if (st === 'chest' || st === 'full') { const c = part(hip, sh, 0.76); ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(c.x + fx * (cw / 2 - 2.2), c.y + fy * (cw / 2 - 2.2), 2.2, 1.7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = mid; ctx.fillRect(c.x + fx * (cw / 2 - 2.0) - 0.5, c.y + fy * (cw / 2 - 2.0) - 0.4, 1, 0.8);
    if (st === 'full') { const d = part(hip, sh, 0.45); ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(d.x + fx * (ww / 2 - 2.4), d.y + fy * (ww / 2 - 2.4), 1.7, 2.6, 0, 0, 7); ctx.fill(); } }
  if (st === 'back' || st === 'full') { const c = part(hip, sh, 0.62); ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(c.x - fx * (cw / 2 - 2.0), c.y - fy * (cw / 2 - 2.0), 1.9, 3.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = mid; ctx.fillRect(c.x - fx * (cw / 2 - 2.0) - 0.4, c.y - fy * (cw / 2 - 2.0) - 0.5, 0.8, 1); } }
// ---- premium DLC pack v3 (owner 2027-01-02, Matt Cardona): briefs as a shaped side band with the side-view print, open leather vest
const BAND_TOP = 0.17; // waistband height above the hip joint, in torso lengths
export function sideCut(bot) { return !!(bot && bot.cut === 'side' && bot.side && (bot.style === 'briefs' || bot.style === 'trunks')); }
function sideFrame(J) { const hip = J.hip, sh = J.sh, T = Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1; return { hip, T, ux: (sh.x - hip.x) / T, uy: (sh.y - hip.y) / T, fx: Math.cos(J.tang), fy: -Math.sin(J.tang) }; }
/** the briefs seen from the side, in the torso's frame (a = forward, b = up from the hip): flat waistband, front down to the crotch,
 *  high-cut leg opening over the hip bone, round over the glute. e = outline growth */
function bandPath(ctx, J, ww, e = 0) { const F = sideFrame(J), hw = ww / 2, top = BAND_TOP * F.T + e;
  [[-hw - 0.4 - e, top], [hw + 0.3 + e, top], [hw + 0.25 + e, -0.2 * hw], [hw * 0.62 + e * 0.7, -0.8 * hw - e], [hw * 0.22, -0.66 * hw - e * 0.6], [-hw * 0.08, -0.34 * hw - e * 0.3], [-hw * 0.5, -0.74 * hw - e], [-hw * 0.92 - e, -0.5 * hw - e * 0.5], [-hw - 0.5 - e, -0.08 * hw]]
    .forEach(([a, b], i) => { const x = F.hip.x + F.fx * a + F.ux * b, y = F.hip.y + F.fy * a + F.uy * b; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); }
/** the side-view print (bottom.side: purple check on the hip → gold/silver zigzag → the skull art in front), laid over the band in the torso's
 *  frame so the thigh covers (legOpenPath) continue it without a seam */
function bandArt(ctx, look, J, ww) { const im = cachedImg(look.bottom.side); if (!im) return; const F = sideFrame(J), hw = ww / 2, top = BAND_TOP * F.T + 0.6;
  ctx.save(); ctx.transform(F.fx, F.fy, -F.ux, -F.uy, F.hip.x, F.hip.y); ctx.drawImage(im, -hw - 0.8, -top, ww + 1.6, top + hw * 0.95); ctx.restore(); }
/** region of a thigh the briefs cover: V-shaped leg line (low at the crotch in front, high over the hip bone, lower again at the glute), up to the waistband */
function legOpenPath(ctx, J, Lg, kn, thW, far) { const F = sideFrame(J), dx = kn.x - Lg[0].x, dy = kn.y - Lg[0].y, L = Math.hypot(dx, dy) || 1; let nx = -dy / L, ny = dx / L; if (nx * F.fx + ny * F.fy < 0) { nx = -nx; ny = -ny; }
  const at = (k, s) => { const q = part(Lg[0], kn, k), h = thW(Math.max(0, k)) / 2 + 0.8; return { x: q.x + nx * h * s, y: q.y + ny * h * s }; };
  const bk = at(0.26, -1.3), md = at(far ? 0.2 : 0.05, 0), fr = at(0.36, 1.3), top = BAND_TOP * F.T; const up = q => { const k = top - ((q.x - F.hip.x) * F.ux + (q.y - F.hip.y) * F.uy); return { x: q.x + F.ux * k, y: q.y + F.uy * k }; };
  const C = up(fr), D = up(bk); ctx.moveTo(bk.x, bk.y); ctx.lineTo(md.x, md.y); ctx.lineTo(fr.x, fr.y); ctx.lineTo(C.x, C.y); ctx.lineTo(D.x, D.y); ctx.closePath(); }
/** open leather vest seen from the side (top.open; clipped to the torso by the caller): leather over the back and side, the front left open
 *  on the chest and abs; c2 = gold trim on the front edge + hem, c3 = tonal zigzag quilting, c4 = purple zigzag stitching across the yoke */
function openVest(ctx, top, J, ww, cw) { const F = sideFrame(J), T = F.T, P = (a, b) => ({ x: F.hip.x + F.fx * a + F.ux * b, y: F.hip.y + F.fy * a + F.uy * b });
  const hem = (BAND_TOP + 0.02) * T, edge = k => 0.1 * cw + 0.14 * cw * k; // the front edge: a little behind centre at the hem, further forward at the shoulder (lapel)
  const poly = pts => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); ctx.fill(); };
  ctx.fillStyle = top.c1; poly([P(-cw, hem), P(edge(0), hem), P(edge(0.5), T * 0.55), P(edge(1), T * 1.02), P(edge(1), T * 1.4), P(-cw, T * 1.4)]);
  ctx.fillStyle = shade(top.c1, -0.35); poly([P(-cw, hem), P(-cw * 0.38, hem), P(-cw * 0.34, T * 1.4), P(-cw, T * 1.4)]); // back in shadow
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const zig = (b, amp, a0, a1, n) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const q = P(a0 + (a1 - a0) * i / n, b + (i % 2 ? amp : -amp)); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); } ctx.stroke(); };
  ctx.strokeStyle = top.c3 || shade(top.c1, 0.25); ctx.lineWidth = 0.42; for (const k of [0.6, 0.72]) zig(T * k, 0.55, -cw * 0.5, edge(k) - 0.3, 6); // tonal zigzag quilting
  ctx.strokeStyle = top.c4 || '#7a4cc8'; ctx.lineWidth = 0.55; zig(T * 0.85, 0.6, -cw * 0.5, edge(0.85) - 0.2, 6); // purple zigzag stitching across the yoke
  ctx.fillStyle = '#b8bcc4'; const z0 = P(edge(0.25) - 1.6, T * 0.2), z1 = P(edge(0.4) - 1.6, T * 0.42); cap(ctx, z0, z1, 0.3); // zip pocket
  ctx.fillStyle = top.c2; cap(ctx, P(edge(0), hem), P(edge(0.5), T * 0.55), 0.8); cap(ctx, P(edge(0.5), T * 0.55), P(edge(1), T * 1.02), 0.8); cap(ctx, P(-cw, hem + 0.3), P(edge(0), hem + 0.3), 0.7); } // gold trim
/** HD gear prints: the chest/waist print decals (kind 'print') alone, placed exactly like the sprite's own decal pass, from the full art (d.src) */
export function hasPrints(look) { return !!(look && ((look.decals && look.decals.some(d => d && d.src && d.kind === 'print' && d.slot !== 'arm' && d.slot !== 'leg')) || hasLegPrints(look))); }
/** HD prints on the legs: side-cut printed trunks (bottom.cut 'side' + bottom.side art) or printed knee pads (knees.art) */
export function hasLegPrints(look) { return !!(look && (sideCut(look.bottom) || (look.knees && look.knees.art))); }
function drawPrints(ctx, look, J, W) { const hip = J.hip, sh = J.sh;
  if (W && sideCut(look.bottom)) { ctx.save(); ctx.beginPath(); bandPath(ctx, J, W.waist); ctx.clip(); ctx.imageSmoothingEnabled = true; bandArt(ctx, look, J, W.waist); ctx.fillStyle = look.bottom.c2; quad(ctx, part(hip, sh, BAND_TOP - 0.035), part(hip, sh, BAND_TOP + 0.01), W.waist + 2, W.waist + 2); ctx.restore(); }
  for (const d of (look.decals || [])) { if (!d || !d.src || d.kind !== 'print') continue; if (d.robe && !look._robed || d.ring && look._robed) continue; const slot = d.slot || 'chest'; if (slot === 'arm' || slot === 'leg') continue; const im = cachedImg(d.src); if (!im) continue;
    const c = part(hip, sh, d.at ?? (slot === 'waist' ? 0.1 : 0.62)), off = d.off ?? (slot === 'back' ? -2.5 : slot === 'waist' ? 0 : 2.5), sz = (d.size || 1) * (slot === 'waist' ? 4 : 6), dw = sz * (d.w || 1), dh = sz * (d.h || 1);
    ctx.save(); ctx.translate(c.x + Math.cos(J.tang) * off, c.y - Math.sin(J.tang) * off); ctx.rotate(-J.tang); ctx.scale(1, -1); ctx.imageSmoothingEnabled = true; ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh); ctx.restore(); } }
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
    case 'bandana': crown(h.print === 'hulkamania' ? 2.0 : 2.4); ctx.fillRect(-rx - 2.2 - e, 1.4 - e, 2.2 + e * 2, 1.6 + e * 2);
      if (!e && h.print === 'hulkamania') { ctx.fillStyle = c2; for (let i = 0; i < 4; i++) { const x = -rx + 0.4 + i * 1.3; ctx.beginPath(); ctx.moveTo(x, 2.2); ctx.lineTo(x + 0.55, 2.2); ctx.lineTo(x + 1.7, ry + 0.2); ctx.lineTo(x + 1.15, ry + 0.2); ctx.closePath(); ctx.fill(); } ctx.fillRect(1.3, 2.55, rx - 0.9, 0.7); } // Hulk Hogan's HULKAMANIA bandana: red diagonal side stripes, red lettering band on the front (HD pass writes the word)
      else if (!e) { ctx.fillStyle = c2; for (let i = 0; i < 3; i++) ctx.fillRect(-2.6 + i * 2.2, 3.4 + (i % 2) * 0.8, 0.8, 0.8); } break;
    case 'wrap': ctx.fillRect(-rx - 0.5 - e, 1.7 - e, rx * 2 + 1.0 + e * 2, 2.5 + e * 2); ctx.fillRect(-rx - 1.3 - e, 1.9 - e, 1.2 + e * 2, 1.6 + e * 2); ctx.fillRect(-rx - 1.7 - e, 0.9 - e, 0.9 + e * 2, 1.2 + e * 2); if (!e) { ctx.fillStyle = c2; for (let i = 0; i < 4; i++) ctx.fillRect(-2.9 + i * 2.1, 2.3 + (i % 2) * 0.9, 0.7, 0.7); } break; // wide bandana wrap (bald crown above it)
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
export const HAIR_HANG = ['long', 'shoulder', 'halfshave', 'wild', 'dreads', 'braids', 'locs', 'mane', 'twistbraids'];
function hairShape(ctx, st, rx, ry, e, c1, c2, masked, ang = 0, sw = 0, hd = false, hx = null) { // hx = the hair object: hair.recede = receding hairline (the front hairline sits that much higher), hair.len = length factor for 'swept' (referees Earl Hebner / Charles Robinson)
  const rec = (hx && +hx.recede) || 0, hlen = (hx && +hx.len) || 1;
  if (!st || st === 'bald') return;
  const out = e > 0, hangOk = st === 'ponytail' || st === 'hipony' || st === 'mohawk' || HAIR_HANG.includes(st) || st === 'mullet' || st === 'swept' || st === 'medium';
  if (masked && !['ponytail', 'hipony', 'long', 'mohawk', 'shoulder', 'dreads', 'braids', 'locs', 'halfshave', 'wild', 'mane'].includes(st)) return;
  const dark = out ? OUT : shade(c1, -0.25), hi = out ? null : c2 && c2 !== c1 ? c2 : shade(c1, 0.22); // c2 = highlight; same as c1 → a lighter tone (crisp.js adds it to the palette)
  ctx.fillStyle = out ? OUT : c1; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const fin = () => { ctx.fill(); if (out) { ctx.lineWidth = e * 2; ctx.stroke(); } };
  const poly = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); fin(); };
  const line = (col, w, pts) => { if (out) return; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); ctx.restore(); };
  const grav = (k = 0.75) => Math.max(-1.3, Math.min(1.3, ang * k)) + sw * 0.07; // hang with gravity + a little sway
  // hair on top of the head with a real hairline: forehead skin between brow and hairline, sideburn in front of the ear,
  // hair behind the ear down to the nape. vol = height above the skull, hl = front hairline y, back = nape y, sb = sideburn bottom y
  const top = (vol = 0.4, hl = 3.35, back = -3.0, sb = -0.5, ear = true, plain = false) => {
    if (masked) return;
    const ax = rx + 0.3 + vol * 0.3, ay = ry + vol - 0.25;
    const a0 = Math.asin(Math.min(0.95, (hl + 0.1 - 0.25) / ay)); ctx.beginPath(); ctx.moveTo(1.9, hl - 0.25); ctx.lineTo(-0.25 + ax * Math.cos(a0) - 0.4, hl); ctx.ellipse(-0.25, 0.25, ax, ay, 0, a0, Math.PI + 0.78, false);
    if (ear) { ctx.lineTo(-rx + 0.7, back); ctx.lineTo(-1.35, back + 0.5); ctx.lineTo(-1.35, 1.35); ctx.lineTo(-0.5, 1.85); ctx.lineTo(0.25, 1.55); ctx.lineTo(0.3, sb); ctx.lineTo(0.95, sb); ctx.lineTo(1.05, 2.35); }
    else { ctx.lineTo(-rx + 0.5, back); ctx.lineTo(1.0, back); ctx.lineTo(1.05, 2.35); }
    ctx.closePath(); fin();
    if (!out && !plain) { // strands swept back over the crown + highlight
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
    case 'crew': top(0.2, 3.45 + rec, -2.9, -0.2); break;
    case 'fade': case 'fadetop': case 'buzzfade': { // short faded back + sides (c2 = the faded tone) under longer hair on top (c1): John Cena 2025 ('fade', swept back), Matt Cardona 2026 ('fadetop', textured messy top)
      const tall = st === 'fadetop', tight = st === 'buzzfade', vol = tall ? 0.7 : tight ? 0.06 : 0.3; if (out) { top(vol, 3.45, -2.9, -0.2); if (tall) poly([-2.6, ry + 0.1, -1.9, ry + 1.35, -0.6, ry + 1.1, 0.4, ry + 1.55, 1.6, ry + 1.2, 2.6, ry + 1.25, 2.9, ry - 0.3]); break; }
      if (!hd) { ctx.fillStyle = c2 && c2 !== c1 ? c2 : shade(c1, 0.3); top(vol, 3.45, -2.9, -0.2, true, true); } // HD: face-hd.js hairHD paints a soft clipper fade instead of the flat tone
      ctx.save(); ctx.beginPath(); ctx.moveTo(-rx - 3, tall ? 1.3 : tight ? 0.9 : 1.7); ctx.lineTo(rx + 3, tall ? 2.6 : tight ? 2.3 : 2.8); ctx.lineTo(rx + 3, ry + 4); ctx.lineTo(-rx - 3, ry + 4); ctx.closePath(); ctx.clip();
      ctx.fillStyle = c1; top(vol, 3.45, -2.9, -0.2, true, true); ctx.restore();
      if (tall) { ctx.fillStyle = c1; poly([-2.6, ry + 0.1, -1.9, ry + 1.35, -0.6, ry + 1.1, 0.4, ry + 1.55, 1.6, ry + 1.2, 2.6, ry + 1.25, 2.9, ry - 0.3]); }
      line(dark, 0.4, [2.4, ry + (tall ? 0.9 : 0.35), 0.2, ry + (tall ? 1.3 : 0.5), -2.4, ry * 0.62]); if (hi) line(hi, 0.5, [2.8, ry + (tall ? 1.2 : 0.55), 0.6, ry + (tall ? 1.55 : 0.75), -1.6, ry * 0.8 + 0.4]);
      break; }
    case 'short': top(0.45, 3.35 + rec, -3.0, -0.5); break;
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
    case 'swept': hang(6.6 * hlen, 1.3, 1.9, 0.9 * hlen); top(1.05, 3.40, -3.1, -0.4); if (!masked) { ctx.beginPath(); ctx.ellipse(1.0, ry + 0.5, 3.2, 1.5, -0.12, 0, 7); fin(); if (!out) { line(dark, 0.45, [3.4, ry + 0.8, 0.6, ry + 1.6, -2.4, ry + 0.6]); if (hi) line(hi, 0.65, [3.0, ry + 1.15, 0.2, ry + 1.75, -2.0, ry + 1.0]); } } break; // feathered, swept back with volume, ends at the collar (Ric Flair)
    case 'mullet': hang(7.4, 0.9, 1.3, 0.6); top(0.4, 3.35, -3.0, -0.5); break;
    case 'shoulder': hang(9.2, 1.2, 1.8, 0.6); top(0.6, 3.25, -3.2, -0.5, false); if (!masked) sideLock(-3.6); break;
    case 'long': case 'halfshave': case 'wild': hang(12.4, 1.4, 2.4, 0.8); top(st === 'wild' ? 1.0 : 0.75, 2.85, -3.2, -0.5, false); if (!masked) { if (st !== 'halfshave') sideLock(-4.4); else if (!out) { ctx.fillStyle = shade(c1, -0.2); ctx.globalAlpha *= 0.5; ctx.fillRect(-1.3, -1.6, 2.6, 3.2); ctx.globalAlpha /= 0.5; } }
      if (st === 'wild' && !masked) for (let i = 0; i < 6; i++) { const a = 1.35 + i * 0.36; ctx.beginPath(); ctx.arc(-0.4 + Math.cos(a) * (rx + 0.9), 0.4 + Math.sin(a) * (ry + 0.7), 1.25, 0, 7); fin(); } break; // big untamed mane: curly bumps round the crown and back
    case 'mane': { // huge curly mane past the shoulders, framing the face (Abyss 2005): wide curly mass behind, big crown, thick curls down over the ear to the chest
      hang(11.6, 2.4, 3.6, 1.0); top(1.6, 2.7, -3.2, -0.5, false);
      if (!masked) { poly([0.7, 2.8, 0.9, -1.4, 0.8, -6.2, -0.6, -7.4, -2.6, -6.6, -2.4, 2.4]); // front curtain over the ear down past the jaw
        for (let i = 0; i < 9; i++) { const a = 0.95 + i * 0.3; ctx.beginPath(); ctx.arc(-0.5 + Math.cos(a) * (rx + 1.5), 0.6 + Math.sin(a) * (ry + 1.2), 1.45, 0, 7); fin(); } // curly bumps round the crown + back
        for (const [x, y] of [[0.7, -2.4], [0.6, -4.8], [0.0, -6.8], [-2.0, -6.9], [-4.4, -6.0], [-5.6, -3.0], [-6.0, 0.2]]) { ctx.beginPath(); ctx.arc(x, y, 1.25, 0, 7); fin(); } } // bumpy outline down the front + back
      if (!out) { ctx.fillStyle = dark; for (const [x, y] of [[0.2, 3.6], [-2.4, 4.4], [-4.2, 2.2], [0.6, -1.6], [-0.8, -4.4], [-3.4, -3.2], [-5.0, -0.6], [-1.6, 1.0], [0.4, -5.8], [-3.0, -6.2]]) { ctx.beginPath(); ctx.arc(x, y, 0.55, 0, 7); ctx.fill(); } // curl shadows
        if (hi) { ctx.fillStyle = hi; for (const [x, y] of [[1.0, 4.4], [-1.4, 5.0], [-3.6, 3.6], [1.2, -0.4], [-0.2, -3.2], [-2.6, -1.8], [-4.6, -4.4]]) ctx.fillRect(x - 0.4, y - 0.3, 0.8, 0.6); } }
      break; }
    case 'hipony': { top(0.45, 3.5, -2.2, -0.4, true); if (!masked) { ctx.beginPath(); ctx.ellipse(-0.9, ry + 0.55, 2.1, 1.05, -0.15, 0, 7); fin(); } // high ponytail: slicked up to a bump on the crown, the tail falls from there down to the shoulder blades
      ctx.save(); ctx.translate(-2.0, ry + 0.5); ctx.rotate(grav(0.8) - sw * 0.1);
      poly([1.2, 0.5, -0.6, 1.2, -2.6, 0.2, -3.6, -2.6, -3.5, -7.0, -3.0, -11.0, -2.4, -14.2, -1.7, -15.0, -1.3, -13.4, -1.2, -9.0, -1.3, -4.6, -0.6, -1.6, 0.6, -0.2]);
      if (!out) { line(dark, 0.35, [-1.4, 0.2, -2.6, -3.0, -2.5, -8.0, -2.0, -13.0]); line(dark, 0.3, [-2.2, -0.6, -3.0, -5.0, -2.8, -11.0]); if (hi) line(hi, 0.55, [-0.8, 0.6, -2.0, -1.6, -2.0, -6.0]); ctx.fillStyle = shade(c1, -0.35); ctx.fillRect(-0.9, -0.3, 1.9, 0.7); } // strands + tie
      ctx.restore(); break; }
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
    case 'twistbraids': { top(0.12, 4.05, -2.9, -0.4, true); // Umaga: hair pulled tight off a high forehead in parted rows, long thin twisted braids hanging behind and over the shoulders
      if (!out && !masked) for (const k of [0.35, 0.7]) line(shade(c2 || '#333333', 0.25), 0.2, [2.0 - k * 0.6, 4.05 + k * 0.4, -0.4, ry + 0.05 - k * 0.2, -2.8, ry * 0.5 - k]); // scalp partings
      ctx.save(); ctx.translate(-rx + 1.0, 1.6); ctx.rotate(grav()); const len = 13.5;
      for (let i = 0; i < 6; i++) { const x = 2.2 - i * 0.78, L2 = len - (i % 3) * 1.4; poly([x + 0.34, 0.5, x - 0.34, 0.5, x - 0.36 - (i % 2) * 0.25, -L2, x + 0.3 - (i % 2) * 0.25, -L2]); if (!out) for (let k = 1; k < 10; k++) line(dark, 0.22, [x - 0.32, -k * L2 / 10, x + 0.3, -k * L2 / 10 - 0.45]); }
      ctx.restore(); break; }
    case 'bob': top(0.55, 3.25, -3.0, -0.5, false); poly([-rx - 0.6, 1.5, -rx - 0.7, -3.6, 1.2, -3.4, 1.3, 2.6]); if (!out) line(dark, 0.4, [-1.0, 1.0, -1.2, -3.0]); break;
    case 'pigtails': top(0.3, 3.35, -2.8, -0.4); for (const [x, y] of [[-rx - 1, -1], [-rx + 0.6, -4.2]]) { ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); fin(); } break;
    default: top(0.4, 3.35, -3.0, -0.5);
  }
}
