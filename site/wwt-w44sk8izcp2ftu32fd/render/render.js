// Arena + match renderer: fixed isometric 3/4 camera, crisp pixel canvas, depth-sorted sprites.
//
// Resolution model (Phase 2): the game canvas is sized by main.js to an INTEGER fraction of the device pixels
// (see `fitCanvas`), so the browser scales it by a whole number with image-rendering: pixelated — no blur on
// desktop or iPhone retina. Everything is authored in "design units" (the old 416×234 viewport); `this.ZM`
// converts design units to canvas pixels. Sprites go through render/crisp.js (palette-snapped, hard alpha,
// 1-px outline), ropes/posts/turnbuckles/crowd are drawn as pixel spans, and the big static layers (floor,
// crowd, ring platform) are pre-rendered once per match/arena with the textures in render/arena-tex.js.
import { KX, KY, RING_Z, ROPE_Z, POST_Z, RingGeo } from '../engine/ring.js';
import { LADDER_SIZES } from '../engine/match.js';
import { drawChamber, drawPod, chamberLights, paintChamberFloor } from './chamber-draw.js';
import { getPose, normLook, joints } from './sprite.js';
import { drawCrisp, blitLog, spriteSway } from './crisp.js';
import { drawTron } from './tron.js';
import { hdHeadsAllowed, queueHead, drawHeads, ropeLayer } from './hd-heads.js';
import { shade, cachedImg, whenImg, seeded, clamp, lerp } from '../engine/util.js';
import { ropeStyle, normArena } from '../data/data.js';
import { REFEREE, REFEREES } from '../data/referee.js';
import * as T from './arena-tex.js';
import { LedBoard, ledOn } from './led.js';
import { NxtFx, nxtCam, crewProps, drawCrew } from './nxt-arena.js';
import { Rumble26Fx, rumble26Cam } from './stadium-riyadh.js';
import { Wm24Fx, wm24Cam, WM24_STAGE } from './stadium-orlando.js';
import { EcwFx, ecwCam } from './ecw-arena.js';
import { beltThumb, plateThumb, drawBeltLit, shinePhase, photoBox } from './belt.js';
import { drawBeltPhys, beltRigsGC } from './belt-physics.js'; // belts move like real belts (floppy strap, rigid plates), owner 2027-01-02
import { drawTrophy, trophyCanvas } from './trophy.js';
import { drawBlueCage as drawBlueCageSides } from './blue-cage.js';
import { drawAsylum, asylumCam } from './steel-asylum.js';
import { drawReaper } from './reapers-room.js';
import { drawPunjabiInner, drawPunjabiOuter, pjOutside, punjabiCam, drawPunjabiHud } from './punjabi-prison.js';
// real-world scale (Chase, 2026-12-28): a 185 cm wrestler is ~64 design units tall, so 1 m ≈ 34.6 du.
// A belt's centre plate is ~30 cm (≈10 du), the whole strap ~1.2 m; a cup trophy ~60–70 cm (≈23 du).
export const DU_PER_M = 34.6;
const ANN_LOOKS = [normLook({ build: 'heavy', skin: '#e0b090', hair: { style: 'short', c1: '#5a4a3a' }, top: { style: 'jacket', c1: '#1c2230', c2: '#e8e8e8' }, bottom: { style: 'pants', c1: '#1c2230' }, boots: { style: 'shoes', c1: '#111' }, arms: { style: 'longsleeve' } }), normLook({ build: 'normal', skin: '#b07a52', hair: { style: 'bald', c1: '#222' }, facial: { style: 'goatee', c1: '#222' }, top: { style: 'jacket', c1: '#3a1418', c2: '#f0f0f0' }, bottom: { style: 'pants', c1: '#151515' }, boots: { style: 'shoes', c1: '#111' }, arms: { style: 'longsleeve' } })];
export const DW = 416, DH = 234; // design viewport (world drawing is authored at this size)
export const W = DW, H = DH;     // kept for older imports
const LW = 960, LH = 620, OX = 480, OY = 300; // static layer size / origin of iso(0,0), design units
export const SPRITE_SCALE = 1.22;
// the game's referee is Tony S. (owner 2026-12-30; src/data/referee.js): his own look, drawn at the roster's sprite scale so his height/build read
// true next to the wrestlers (the old generic ref was drawn at 1.0 instead of SPRITE_SCALE, i.e. ~18% small)
const REF_LOOK = normLook(REFEREE.look);
// the referee you picked in match setup (owner 2027-01-02): r.rid names him (engine/match.js setupRefs); Tony S. when unset
const REF_LOOKS = new Map(REFEREES.map(x => [x.id, x.id === REFEREE.id ? REF_LOOK : normLook(x.look)])); const refLook = r => (r && REF_LOOKS.get(r.rid)) || REF_LOOK;
const CAGE_H = 74;
export const TEAM_COLORS = ['#ff4b4b', '#3d9bff', '#3fd06a', '#ffcc33', '#c27bff', '#ff8a3d'];
import { GRIPS as GRIPS_N } from '../engine/match.js';
import { drawRoyalHud } from './royal-hud.js';
import { drawRumbleHud, rumbleEvent } from './rumble-hud.js';
import { BroadcastCam } from './broadcast-cam.js';
/** Choose the canvas size for a CSS box: an integer number of device pixels per canvas pixel, ~640 canvas px wide. */
// Graphics (enhancement sprint 2027-01-02): 'classic' = ~640 px wide pixel art (as before); 'hd' = whole-number scale to at most ~1100 px wide
// (1920 TVs → 960×540, 4K → 960, 2560 → 853), i.e. 1.5–2.25× the detail, with soft-shaded sprites (crisp.js crispMode.soft).
export function fitCanvas(cssW, cssH, dpr, hd = false) {
  const devW = Math.max(1, Math.round(cssW * dpr)), devH = Math.max(1, Math.round(cssH * dpr));
  const n = hd ? Math.max(1, Math.ceil(devW / 1100)) : Math.max(1, Math.round(devW / 640)); const pw = Math.floor(devW / n), ph = Math.floor(devH / n);
  return { n, pw, ph, cssW: pw * n / dpr, cssH: ph * n / dpr };
}
/** where the belt(s) stand on the ringside podium: one belt, or for a tag title with `podiumPair` (owner 2027-01-02) the pair — one
 *  for each partner — leaned on the easel one in front of the other (back belt up and to the left, front belt lower and to the right) */
export function podiumBelts(belt, x, y, w, h) { if (!belt || !belt.podiumPair) return [{ x, y, w, ph: 0 }]; const bw = w * 0.9, bh = h * 0.9;
  return [{ x: x - w * 0.1, y: y - bh * 0.42, w: bw, ph: 0.5 }, { x: x + w * 0.08, y: y + bh * 0.2, w: bw, ph: 0 }]; }
export class Renderer {
  constructor(canvas, hud) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.hud = hud; this.h = hud ? hud.getContext('2d') : null;
    this.cam = { x: 0, y: 0, shake: 0 }; this.banners = []; this.sparks = []; this.ropeFx = {}; this.opts = { bars: false, names: true, tags: 'name', hdHeads: true };
    this.tint = null; this.camLock = null; this.spot = null; this.resize(DW, DH); this.bcam = new BroadcastCam(this);
  }
  /** HUD-canvas helpers: a pixel-canvas x / y as it shows after the broadcast camera's zoom (render/broadcast-cam.js) */
  vx(x) { const M = this.bcam ? this.bcam.M : null; return M ? x * M.z + M.tx : x; }
  vy(y) { const M = this.bcam ? this.bcam.M : null; return M ? y * M.z + M.ty : y; }
  get vz() { return this.bcam ? this.bcam.M.z : 1; }
  resize(pw, ph) {
    pw = Math.max(64, pw | 0); ph = Math.max(36, ph | 0); if (this.c.width === pw && this.c.height === ph && this.ZM) return;
    this.c.width = pw; this.c.height = ph; this.ZM = pw / DW; this.DHv = ph / this.ZM; this.g = this.c.getContext('2d'); this.g.imageSmoothingEnabled = false;
    if (this.m) this.buildLayers();
  }
  /** logos on the ring (pack files load async): rebuild the static layers once each arrives */
  waitLogos(m) { const A = this.arena; const srcs = [A.matLogo, A.apronLogo, A.apronLogoSide, A.padLogo, A.postLogo, A.stageLogo, A.barricadeLogo, ...(A.apronLogos || []), ...(A.padLogos || [])].filter(s => s && !cachedImg(s));
    for (const s of new Set(srcs)) whenImg(s, () => { if (this.m === m) { clearTimeout(this._lt); this._lt = setTimeout(() => this.m === m && this.buildLayers(), 30); } }); }
  setMatch(m) { this.m = m; this.rmHud = null; this.arena = normArena(m.arena); this.props = this.placeProps(); this.buildLayers(); this.waitLogos(m); this.decalCount = 0; this.cam.x = 0; this.cam.y = -10; if (this.bcam) this.bcam.reset(); this.sparks = []; this.banners = []; this.ropeFx = {}; this.tint = null; this.spot = null; }
  P(x, y, z = 0) { return { x: (x - y) * KX + OX, y: (x + y) * KY + OY - z }; }
  /** canvas-pixel position of a world point for the current frame */
  PX(x, y, z = 0) { const p = this.P(x, y, z); return { x: p.x * this.ZM + this.ox, y: p.y * this.ZM + this.oy }; }
  mk() { const Z = this.ZM; const c = document.createElement('canvas'); c.width = Math.ceil(LW * Z); c.height = Math.ceil(LH * Z); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(Z, 0, 0, Z, 0, 0); return [c, g]; }
  ST(g, a, b, c, d, e, f) { const Z = this.ZM; g.setTransform(a * Z, b * Z, c * Z, d * Z, e * Z, f * Z); }
  poly(g, pts, z, P = this.P.bind(this)) { g.beginPath(); pts.forEach((v, i) => { const p = P(v.x, v.y, z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.fill(); }
  buildLayers() { this.led = ledOn(this.arena) ? (this.led && this.led.A === this.arena ? this.led : new LedBoard(this.arena)) : null; this.buildLayers0(); if (this.light && this.m) this.bakeLight(); }
  buildLayers0() {
    const A = this.arena, R = this.m.ring, Z = this.ZM, P = this.P.bind(this); this.ledRect = null;
    this.postSprite = T.postSprite(this, A); this.padCache = new Map();
    // ---- background: floor, stage, padded mats (+ optional second ring)
    const [bg, b] = this.mk(); this.bg = bg; this.bgG = b;
    b.fillStyle = '#07070c'; b.fillRect(0, 0, LW, LH);
    // WarCage: two rings edge to edge; floor, mats, crowd and barricades follow the outline around both
    const RR = R.multi ? R.rings : [R], G = R.multi ? R.outline : R;
    const floorP = G.offset(R.apronW + R.floorW), outer = G.offset(R.apronW + R.floorW + 8);
    b.fillStyle = shade(A.floor || '#2a2630', -0.5); this.poly(b, outer, 0);
    if (A.venue && A.venue !== 'arena') T.venueBackdrop(this, b, A, G, LW, LH);
    this.stageGeo = A.venue === 'wm24' ? { x: WM24_STAGE.x, y: WM24_STAGE.y } : { x: -13.5, y: -13.5 }; this.rampKeep = A.venue === 'wm24' ? 2.8 : 1.4; // wm24 (render/stadium-orlando.js): the stage stands further back, long wide ramp (no fans on its skirts)
    this.ring2 = A.double && !R.multi ? { R: new RingGeo(R.sides), dx: 14.5, dy: -14.5 } : null;
    if (A.ramp !== false) T.stage(this, b, A, RR[0]);
    b.fillStyle = A.floor || '#2a2630'; this.poly(b, floorP, 0);
    if (A.venue && A.venue !== 'arena') T.venueFloor(this, b, A, G, floorP);
    if (this.ring2) { const r2 = this.ring2; const P2 = (x, y, z) => P(x + r2.dx, y + r2.dy, z); b.fillStyle = A.floor || '#2a2630'; this.poly(b, r2.R.offset(r2.R.apronW + r2.R.floorW), 0, P2); T.floorMats(this, b, A, r2.R, P2); }
    if (R.multi) { b.fillStyle = A.mats || '#3a3446'; this.poly(b, G.offset(R.apronW + 1.6), 0); for (const rg of RR) T.floorMats(this, b, A, rg, P); } else T.floorMats(this, b, A, R, P);
    if (A.ramp !== false && !this.m.ch) T.ramp(this, b, A, RR[0]); // entrance ramp over the floor + mats
    if (this.m.ch) paintChamberFloor(this, b); // Chamber of Elimination: raised black steel-grate deck inside the round wall
    // ---- crowd: three frames (idle, bob, cheer) of readable pixel fans
    const seats = T.seats(this, A, G); this.seats = seats;
    this.crowd = [0, 1, 2].map(fr => { const [cc, cg] = this.mk(); cg.setTransform(1, 0, 0, 1, 0, 0); for (const s of seats) if (!s.front) T.fan(cg, s, fr, Z, P(s.x, s.y, s.z), false); return [cc, cg]; });
    // ---- ring platform layer (apron skirts, canvas, logos)
    const [rc, r] = this.mk(); this.ringL = rc; this.ringG = r;
    for (const rg of RR) T.platform(this, r, A, rg, P);
    if (this.ring2) { const r2 = this.ring2; const P2 = (x, y, z) => P(x + r2.dx, y + r2.dy, z); T.platform(this, b, A, r2.R, P2); T.staticRopes(this, b, A, r2.R, P2); }
    // ---- foreground: front barricade + front-row fans
    const [fc, fgc] = this.mk(); this.fg = [fc, fgc];
    T.barricades(this, b, fgc, A, G, floorP);
    fgc.setTransform(1, 0, 0, 1, 0, 0); for (const s of seats) if (s.front) T.fan(fgc, s, 0, Z, P(s.x, s.y, 0), true);
    fgc.setTransform(Z, 0, 0, Z, 0, 0);
    // lighting vignette (drawn per frame in world space; no extra full-size layer)
    const cp = P(0, 0, RING_Z); const grd = this.g.createRadialGradient(cp.x, cp.y, 40, cp.x, cp.y, 330); this.vigAt = { x: cp.x, y: cp.y, a: 0.55 * (A.light ?? 0.85) }; // hd-heads.js reads the vignette at a head's centre
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.06)'); grd.addColorStop(1, `rgba(0,0,0,${0.55 * (A.light ?? 0.85)})`); this.vignette = grd;
  }
  /** commentary desk (always, unless the arena turns it off) + a podium beside it for tournament prizes.
   *  Placed on the floor along the back-right side of the ring, between the apron and the barricade. */
  placeProps() { const m = this.m, R = m.ring, A = this.arena; const G = R.multi ? R.outline : R; const d = { x: 0.28, y: -0.96 };
    let e = G.edges[0]; for (const q of G.edges) if (q.n.x * d.x + q.n.y * d.y > e.n.x * d.x + e.n.y * d.y) e = q;
    const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2; const off = m.rr ? m.rr.Rw + 1.7 - (R.apothem || 6) : m.pj ? m.pj.deskOff || (R.apronW + 2.5) : R.apronW + 2.5; /* Punjabi Prison: outside the octagon */ /* Reaper's Room: the desk sits outside the round wall */ const t = { x: e.tx, y: e.ty }; const side = (t.x - t.y) > 0 ? 1 : -1; // +1 = towards screen right
    const desk = { k: 'desk', x: mx + e.n.x * off + t.x * side * 1.0, y: my + e.n.y * off + t.y * side * 1.0, n: e.n, t: { x: t.x * side, y: t.y * side }, len: 3.6 };
    // the prize podium (owner 2026-12-29: title/tournament prizes sit at ringside, visible all match, in every venue and structure):
    // on the floor by the FRONT-left side of the ring, towards the left corner, so the ring never hides it (the desk stays back-right)
    const fd = { x: -0.28, y: 0.96 }; let f = G.edges[0]; for (const q of G.edges) if (q.n.x * fd.x + q.n.y * fd.y > f.n.x * fd.x + f.n.y * fd.y) f = q;
    const fx = (f.a.x + f.b.x) / 2, fy = (f.a.y + f.b.y) / 2; const ft = { x: f.tx, y: f.ty }; const fs = (ft.x - ft.y) < 0 ? 1 : -1; // towards screen left
    const fo = m.ch ? R.apronW + 2.2 : m.pj ? m.pj.podOff || (R.apronW + 1.7) : R.apronW + 1.7; const flen = Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y);
    const pod = { k: 'podium', x: fx + f.n.x * fo + ft.x * fs * flen * (A.steps === false || R.multi || m.ch ? 0.28 : 0.04), y: fy + f.n.y * fo + ft.y * fs * flen * (A.steps === false || R.multi || m.ch ? 0.28 : 0.04), n: f.n };
    // steel ring steps (2026-12-29 realism pass): against the apron by the two side corners, on the camera-facing sides (right corner
    // on the front-right side, left corner on the front-left side; the podium stands further along that side). Visual only.
    const steps = [];
    if (!R.multi && !m.ch && !m.pj && A.steps !== false) for (const [dx, dy, pick] of [[1, 0, 1], [0, 1, -1]]) { let s = G.edges[0]; for (const q of G.edges) if (q.n.x * dx + q.n.y * dy > s.n.x * dx + s.n.y * dy) s = q;
      const ca = (s.a.x - s.a.y) * pick > (s.b.x - s.b.y) * pick ? s.a : s.b, cb = ca === s.a ? s.b : s.a; const L = Math.hypot(cb.x - ca.x, cb.y - ca.y); const tx = (cb.x - ca.x) / L, ty = (cb.y - ca.y) / L;
      const D = 1.4, u0 = 1.15, off = R.apronW + D / 2 + 0.04; steps.push({ k: 'steps', x: ca.x + tx * u0 + s.n.x * off, y: ca.y + ty * u0 + s.n.y * off, t: { x: tx, y: ty }, n: s.n, W: 1.3, D }); }
    const crew = A.crew && !R.multi && !m.ch && !m.pj && !m.rr ? crewProps(R, G, A.announce === false ? null : desk) : []; // ringside production crew (NXT Arena venue, render/nxt-arena.js)
    if (m.ch || A.announce === false) return [pod, ...steps, ...crew]; // no announce desk inside the round Chamber, or when the arena turns it off
    return [desk, pod, ...steps, ...crew]; }
  nearStage(x, y) { const s = this.stageGeo; if (this.arena.ramp === false) return false; if (Math.abs(x - s.x) < 4 && Math.abs(y - s.y) < 4) return true; const v = this.m.ring.verts[0]; const t = ((x - s.x) * (v.x - s.x) + (y - s.y) * (v.y - s.y)) / ((v.x - s.x) ** 2 + (v.y - s.y) ** 2); if (t > 0 && t < 1) { const px = s.x + (v.x - s.x) * t, py = s.y + (v.y - s.y) * t; if (Math.hypot(x - px, y - py) < (this.rampKeep || 1.4)) return true; } return false; }
  // persistent decals painted straight into the floor / ring layers
  paintDecals() { const m = this.m; const total = m.decalN || m.decals.length; if (this.decalCount < total - m.decals.length) this.decalCount = total - m.decals.length; while (this.decalCount < total) { const d = m.decals[m.decals.length - (total - this.decalCount++)]; if (!d) continue; const onMat = d.z > 0; const g = onMat ? this.ringG : this.bgG; const p = this.P(d.x, d.y, d.z);
      if (d.kind === 'drip') { g.fillStyle = `rgba(${130 + Math.floor(d.seed * 40)},0,8,0.9)`; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); if (d.seed > 0.6) g.fillRect(Math.round(p.x) + 1, Math.round(p.y), 1, 1); }
      else if (d.kind === 'pool') { g.fillStyle = `rgba(${110 + Math.floor(d.seed * 30)},0,8,0.8)`; const r = 2.2 + d.s * 2.4; g.beginPath(); g.ellipse(p.x, p.y, r * 1.7, r * 0.75, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(200,40,40,0.35)'; g.fillRect(Math.round(p.x - r * 0.6), Math.round(p.y - 1), 2, 1); }
      else if (d.kind === 'blood') { g.fillStyle = `rgba(${140 + Math.floor(d.seed * 40)},0,${10 + Math.floor(d.seed * 10)},0.85)`; const r = 1.2 + d.s * 1.6; g.beginPath(); g.ellipse(p.x, p.y, r * 1.6, r * 0.8, 0, 0, 7); g.fill(); if (d.seed > 0.5) g.fillRect(p.x + r, p.y, 2, 1); }
      else if (d.kind === 'glass') { g.fillStyle = 'rgba(220,245,255,0.9)'; for (let i = 0; i < 4; i++) g.fillRect(Math.round(p.x + (d.seed * 13 * (i + 1)) % 6 - 3), Math.round(p.y + (d.seed * 7 * (i + 2)) % 3 - 1), 1, 1); } } }
  world() { this.g.setTransform(this.ZM, 0, 0, this.ZM, this.ox, this.oy); }
  /** Arena light + depth pass (enhancement sprint 2027-01-02; Options → Graphics Auto/HD, off in Classic). Baked into the static layers when they
   *  are built (zero per-frame cost): the house falls off into darkness with distance from the ring (isometric ellipse = the ring footprint),
   *  a cool atmospheric haze over the far (upper) crowd, and a warm key-light lift on the ring platform. 'source-atop' = only what is painted. */
  setLight(v) { v = !!v; if (this.light === v) return; this.light = v; if (this.m) this.buildLayers(); }
  bakeLight() {
    const R = this.m.ring, Z = this.ZM, A = this.arena || {}; const k = A.venue === 'ecw07' ? 1.25 : A.venue && A.venue !== 'arena' ? 0.55 : 1; /* ECW 2007 arena: a darker, more intimate house */ const rc = this.P(0, 0, 0); const cx = rc.x * Z, cy = rc.y * Z;
    let rr = 0; for (const q of (R && R.verts) || [{ x: 3, y: 3 }]) { const p = this.P(q.x, q.y, 0); rr = Math.max(rr, Math.hypot(p.x - rc.x, (p.y - rc.y) * 2)); } rr *= Z;
    const dark = (g, amt) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; const W = g.canvas.width, H = g.canvas.height;
      g.translate(cx, cy); g.scale(1, 0.5); const d = g.createRadialGradient(0, 0, rr * 1.05, 0, 0, rr * 3.2); d.addColorStop(0, 'rgba(4,5,12,0)'); d.addColorStop(0.45, `rgba(4,5,12,${0.3 * amt * k})`); d.addColorStop(1, `rgba(3,3,8,${0.6 * amt * k})`);
      g.fillStyle = d; g.fillRect(-W * 2, -H * 4, W * 4, H * 8); g.setTransform(1, 0, 0, 1, 0, 0);
      const top = Math.max(1, cy - rr * 0.45); const hz = g.createLinearGradient(0, top - H * 0.45, 0, top); hz.addColorStop(0, `rgba(80,92,125,${0.26 * amt * k * (A.venue === 'nxt' || A.venue === 'ecw07' ? 0 : 1)})`); /* NXT Arena v3 / ECW 2007: no grey haze over the black house */ hz.addColorStop(1, 'rgba(80,92,125,0)'); g.fillStyle = hz; g.fillRect(0, 0, W, top);
      g.restore(); };
    dark(this.bgG, 1); for (const [, cg] of this.crowd) dark(cg, 1); dark(this.fg[1], 0.8);
    const r = this.ringG; r.save(); r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = 'source-atop'; r.translate(cx, cy); r.scale(1, 0.5);
    const kl = r.createRadialGradient(0, -rr * 0.15, 0, 0, 0, rr * 1.25); kl.addColorStop(0, `rgba(255,246,228,${0.13 * k})`); kl.addColorStop(0.75, `rgba(255,240,220,${0.05 * k})`); kl.addColorStop(1, 'rgba(10,10,20,0.12)');
    r.fillStyle = kl; r.fillRect(-rr * 2, -rr * 2, rr * 4, rr * 4); r.restore();
  }
  // ---------------- frame ----------------
  draw(dt) {
    const m = this.m, g = this.g, R = m && m.ring, Z = this.ZM; if (!m) return; const A0 = this.arena;
    const rpl = this.bcam.rp ? this.bcam.apply(dt || 0) : false; // instant replay: recorded state on the real objects for this frame
    this.fdt = Math.min(dt || 0, 0.1); this.podHud = null; beltRigsGC(); this.handleEvents(dt); this.paintDecals(); this.stepRing(dt || 1 / 60); const rb = Math.round((this.ringBob || 0) * Z);
    let act = m.all.filter(w => (w.legal || m.tornado) && !w.out && !w.hidden && w.state !== 'waiting'); if (!act.length) act = m.all.filter(w => !w.hidden); let cx = 0, cy = 0; act.forEach(w => { const p = this.P(w.x, w.y, w.z); cx += p.x; cy += p.y; }); cx /= act.length || 1; cy /= act.length || 1;
    if (this.entFocus) { const f = this.entFocus, p = this.P(f.x, f.y, f.z || 0); cx = p.x; cy = p.y - (f.up || 0); } // entrance camera (modes/entrance.js): follows the entrant from the stage down the ramp, the tron in frame on the stage
    let tx = clamp(cx - OX, -230, 230), ty = clamp(cy - 22 - OY - (m.item && m.all.some(w => w.lad && (w.climbZ || 0) > 20) ? 52 : 0), -210, 140); /* ladder climbs: frame the hanging prize too */ if (m.asy) ty = asylumCam(this, tx, ty, OY).y; /* Steel Asylum: keep climbers on the dome in frame */ if (m.pj) ty = punjabiCam(this, tx, ty, OY).y; /* Punjabi Prison: keep climbers on the bamboo in frame */ if (this.entFocus) { tx = clamp(cx - OX, -300, 300); ty = clamp(cy - 22 - OY, -340, 160); } if (this.camLock) { tx = this.camLock.x; ty = this.camLock.y; } else if (A0.venue === 'rumble26') { const vc = rumble26Cam(this); if (vc) { tx = vc.x; ty = vc.y; if (vc.snap) { this.cam.x = tx; this.cam.y = ty; } } } /* Royal Rumble 2026 stadium: entrance camera */ else if (A0.venue === 'wm24') { const vc = wm24Cam(this); if (vc) { tx = vc.x; ty = vc.y; if (vc.snap) { this.cam.x = tx; this.cam.y = ty; } } } /* Citrus Bowl stadium: entrance camera down the long ramp */ else if (A0.venue === 'ecw07') { const vc = ecwCam(this); if (vc) { tx = vc.x; ty = vc.y; if (vc.snap) { this.cam.x = tx; this.cam.y = ty; } } } /* ECW 2007 arena: entrance camera */ else if (A0.venue === 'nxt') { const vc = nxtCam(this); if (vc) { tx = vc.x; ty = vc.y; if (vc.snap) { this.cam.x = tx; this.cam.y = ty; } } } /* NXT Arena venue: entrance camera (stage shot, then down the ramp) */
    const k = this.camLock && this.camLock.snap ? 1 : this.entFocus ? 1 - Math.pow(1 - 0.09, (this.fdt || 1 / 60) * 60) : 0.06; this.cam.x = lerp(this.cam.x, tx, k); this.cam.y = lerp(this.cam.y, ty, k);
    let sx = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake * 2 : 0, sy = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake : 0; this.cam.shake = Math.max(0, this.cam.shake - dt * 12); const sw = T.venueSway(this.arena, m.time || 0); if (sw) { sx += sw.x; sy += sw.y; }
    this.ox = Math.round((DW / 2 - OX - this.cam.x + sx) * Z); this.oy = Math.round((this.DHv / 2 - OY - this.cam.y + sy) * Z);
    const ox = this.ox, oy = this.oy; this.bcam.update(dt);
    this.headJobs = []; this._hdFrame = (this._hdFrame || 0) + 1; this.hdOn = hdHeadsAllowed(this); blitLog.on = this.hdOn; blitLog.list.length = 0; this._stage = 0; // HD faces (render/hd-heads.js)
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = '#07070c'; g.fillRect(0, 0, this.c.width, this.c.height);
    g.drawImage(this.bg, ox, oy);
    const heat = m.heat || 0, cheer = (this.cheerT || 0) > 0; this.cheerT = Math.max(0, (this.cheerT || 0) - dt);
    const fr = cheer ? (Math.floor(m.time * 8) % 2 ? 2 : 1) : heat > 0.6 ? (Math.floor(m.time * 5) % 2 ? 2 : 0) : (Math.floor(m.time * (2 + heat * 6)) % 2);
    g.drawImage(this.crowd[fr][0], ox, oy);
    const Gl = R.multi ? R.outline : R; if (this.led) { this.led.update(dt, m.time || 0, cheer, this.plate); this.led.drawSet(this, g, Gl); this.led.drawBarricades(this, g, Gl, Gl.offset(R.apronW + R.floorW), 'back'); } // LED arenas (render/led.js): big screen, ribbon boards, back barricades
    if (this.tron && this.ledRect) { this.world(); drawTron(this, g, this.tron, m.time); g.setTransform(1, 0, 0, 1, 0, 0); } // entrance: the entrant's own graphic on the stage screen (render/tron.js)
    if (this.spot) { this.world(); const p = this.P(this.spot.x, this.spot.y, this.spot.z || 0); const gr = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, 22); gr.addColorStop(0, this.spot.c + '88'); gr.addColorStop(1, this.spot.c + '00'); g.fillStyle = gr; g.beginPath(); g.ellipse(p.x, p.y, 24, 10, 0, 0, 7); g.fill();
      const bm = g.createLinearGradient(p.x, p.y - 120, p.x, p.y); bm.addColorStop(0, this.spot.c + '00'); bm.addColorStop(1, this.spot.c + '30'); g.fillStyle = bm; g.beginPath(); g.moveTo(p.x - 6, p.y - 120); g.lineTo(p.x + 6, p.y - 120); g.lineTo(p.x + 20, p.y); g.lineTo(p.x - 20, p.y); g.closePath(); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); }
    if (A0.venue === 'rumble26') { const fx = this.venueFx && this.venueFx.A === A0 ? this.venueFx : (this.venueFx = new Rumble26Fx(A0)); fx.update(this, dt, m.time || 0, cheer); fx.drawSet(this, g, R.multi ? R.outline : R, dt); } else this.venueFx = null; // Royal Rumble 2026 stadium: sky + upper bowl bake, LED set, pillars, fireworks (render/stadium-riyadh.js)
    if (A0.venue === 'wm24') { const fx = this.wm24Fx && this.wm24Fx.A === A0 ? this.wm24Fx : (this.wm24Fx = new Wm24Fx(A0)); fx.update(this, dt, m.time || 0, cheer); fx.drawSet(this, g, R.multi ? R.outline : R, dt); } else this.wm24Fx = null; // Citrus Bowl stadium (2008): dusk sky + bowl bake, white/blue tower set, video screens, canopy over the ring, fireworks (render/stadium-orlando.js)
    if (A0.venue === 'ecw07') { const fx = this.ecwFx && this.ecwFx.A === A0 ? this.ecwFx : (this.ecwFx = new EcwFx(A0)); fx.update(this, dt, m.time || 0, cheer); fx.drawSet(this, g, R.multi ? R.outline : R, dt); } else this.ecwFx = null; // ECW 2007 arena: lit truss tunnel, screens, drape lights, chant (render/ecw-arena.js)
    if (A0.venue === 'nxt') { const fx = this.nxtFx && this.nxtFx.A === A0 ? this.nxtFx : (this.nxtFx = new NxtFx(A0)); fx.update(this, dt, m.time || 0, cheer); fx.drawSet(this, g, R.multi ? R.outline : R, dt); } // NXT Arena venue: live LED walls, arch, screens (render/nxt-arena.js)
    const ents = [];
    for (const w of m.all) if (!w.hidden) ents.push({ k: 'w', w, x: w.x, y: w.y });
    for (const rf of (m.refs || [m.ref])) if (!rf.hidden) ents.push({ k: 'ref', r: rf, x: rf.x, y: rf.y });
    for (const mg of (m.managers || [])) if (!mg.hidden) ents.push({ k: 'mgr', mg, x: mg.x, y: mg.y });
    if (m.pj) for (const d of m.pj.doors) ents.push({ k: 'ref', r: d.ref, x: d.ref.x, y: d.ref.y }); // Punjabi Prison: a referee outside every door
    for (const o of m.objects) if (o.state !== 'held') ents.push({ k: 'o', o, x: o.x, y: o.y });
    for (const pr of this.props || []) if (pr.k === 'desk' || pr.k === 'steps' || pr.k === 'crew' || (pr.k === 'podium' && this.podium)) ents.push(pr);
    if (m.ch) for (const p of m.ch.pods) { ents.push({ k: 'pod', half: 'back', p, x: p.x - 1.2, y: p.y - 1.2 }); ents.push({ k: 'pod', half: 'front', p, x: p.x + 1.2, y: p.y + 1.2 }); }
    const reg = e => { const sd = R.sd(e.x, e.y); if (sd <= 0.05) return 2; const ed = R.nearestEdge(e.x, e.y); const ap = sd <= R.apronW + 0.05; return ed.front ? (ap ? 3 : 4) : (ap ? 1 : 0); };
    const buckets = [[], [], [], [], []]; for (const e of ents) buckets[reg(e)].push(e); for (const bk of buckets) bk.sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.y - b.y);
    this.world(); if (m.ch) { drawChamber(this, false); this.world(); }
    if (m.rr) { const out = buckets[0].filter(e => Math.hypot(e.x, e.y) > m.rr.Rw); for (const e of out) this.drawEnt(e); buckets[0] = buckets[0].filter(e => !out.includes(e)); // Reaper's Room: what stands outside the far wall (the desk) goes behind it,
      this.world(); drawReaper(this, false); this.world(); } // then the far half of the round floor cage
    let pjFront = []; if (m.pj) { const back = []; for (let bi = 0; bi < buckets.length; bi++) buckets[bi] = buckets[bi].filter(e => { const o = pjOutside(m, e.x, e.y); if (o === 'back') back.push(e); else if (o === 'front') pjFront.push(e); return !o; });
      back.sort((a, b) => (a.x + a.y) - (b.x + b.y)); pjFront.sort((a, b) => (a.x + a.y) - (b.x + b.y)); this.world(); for (const e of back) this.drawEnt(e); this.world(); drawPunjabiOuter(this, false); this.world(); } // Punjabi Prison: outside the far outer wall, then the far half of the octagon
    this.world(); for (const e of buckets[0]) this.drawEnt(e);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.ringL, ox, oy + rb); if (this.led) for (const rg of R.rings) this.led.drawApron(this, g, rg, rb); this.world(); this.drawDips();
    this.drawTacks(); this.entBob = this.ringBob || 0;
    if (m.pj) { this.world(); drawPunjabiInner(this, 'back'); this.world(); } // Punjabi Prison: inner cage back walls + doors
    if (m.asy) { this.world(); drawAsylum(this, 'back'); this.world(); } // Steel Asylum back walls: before the back-apron sprites (a man climbing the back wall stands in front of it)
    this._stage = 1; for (const e of buckets[1]) this.drawEnt(e);
    if (m.cage || m.rules.warcage) this.drawCage(false);
    this.drawPostsRopes('back');
    this._stage = 2; this.world(); for (const e of buckets[2]) this.drawEnt(e);
    this.drawPostsRopes('front');
    this._stage = 3; this.world(); for (const e of buckets[3]) this.drawEnt(e);
    if (m.cage || m.rules.warcage) this.drawCage(true);
    if (m.asy) { this.world(); drawAsylum(this, 'front'); this.world(); } // Steel Asylum front walls + dome (see-through)
    if (m.pj) { this.world(); drawPunjabiInner(this, 'front'); this.world(); } // Punjabi Prison: inner cage front walls + doors (see-through)
    if (m.item) this.drawItem();
    this._stage = 4; this.entBob = 0; const rrOut = m.rr ? buckets[4].filter(e => Math.hypot(e.x, e.y) > m.rr.Rw) : []; for (const e of buckets[4]) if (!rrOut.includes(e)) this.drawEnt(e);
    if (m.ch) { this.world(); drawChamber(this, true); this.world(); }
    if (m.pj) { this.world(); drawPunjabiOuter(this, true); this.world(); for (const e of pjFront) this.drawEnt(e); this.world(); } // Punjabi Prison: near half of the octagon (see-through), then anyone outside it
    if (m.rr) { this.world(); drawReaper(this, true); this.world(); for (const e of rrOut) this.drawEnt(e); this.world(); } // Reaper's Room: near half (see-through) in front of the floor fight; anyone already out the door in front of it
    if (this.present) this.drawPresent();
    if (this.led) { const Gl = R.multi ? R.outline : R; this.led.drawBarricades(this, g, Gl, Gl.offset(R.apronW + R.floorW), 'front'); } // LED front barricades: under the fg layer (its front-row fans stand in front)
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fg[0], ox, oy);
    this.world(); g.fillStyle = this.vignette; g.fillRect(-ox / Z, -oy / Z, this.c.width / Z, this.c.height / Z);
    if (A0.venue && A0.venue !== 'arena' || A0.wash || A0.haze || A0.strobe || (A0.houseLights ?? 0.15) !== 0.15) T.venueLight(this, g, A0, m, cheer, this.c.width, this.c.height);
    if (m.ch) chamberLights(this, g, this.c.width, this.c.height);
    this._flashA = this.flashA; if (this.flashA > 0.01) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = this.flashA; g.fillStyle = '#fff'; g.fillRect(0, 0, this.c.width, this.c.height); g.globalAlpha = 1; this.flashA *= Math.pow(0.02, this.fdt || 1 / 60); }
    if (this.tint) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = this.tint.a; g.fillStyle = this.tint.c; g.fillRect(0, 0, this.c.width, this.c.height); g.globalAlpha = 1; }
    this.drawSparks(dt);
    if (this.h) { if (this.hideHud || rpl) { this.h.clearRect(0, 0, this.hud.width, this.hud.height); if (this.hdOn) drawHeads(this, this.h); if (rpl) this.bcam.drawOverlay(this.h, this.hud.width, this.hud.height); } else this.drawHud(dt); }
    if (rpl) this.bcam.unapply(); else this.bcam.record(m);
    blitLog.on = false;
  }
  /** banner text always fits the screen width (1920 px TVs, phone portrait): split at ' · ' / ' — ' onto two lines, then shrink. Cached per banner. */
  fitBanner(h, b, Wd, fs) { if (b.fitW === Wd && b.fitFs === fs) return; const max = Wd * 0.92, f = sz => `900 italic ${Math.round(sz)}px "Arial Black", Impact, sans-serif`;
    let size = fs * 2.1, lines = [b.text]; h.font = f(size);
    if (h.measureText(b.text).width > max) { const m = b.text.match(/^(.*?)\s+[·—–-]\s+(.*)$/); if (m) lines = [m[1], m[2]]; }
    const widest = () => Math.max(...lines.map(l => h.measureText(l).width)); h.font = f(size); let w = widest();
    if (w > max) { size = Math.max(fs * 0.7, size * max / w); h.font = f(size); }
    if (lines.length > 1) size = Math.min(size, fs * 1.3); // two lines stay inside the dark band
    b.size = size; b.font = f(size); b.lines = lines; b.fitW = Wd; b.fitFs = fs; }
  handleEvents(dt) { const m = this.m; for (const e of m.events) { this.bcam.event(e); if (e.type === 'shake') this.cam.shake = Math.max(this.cam.shake, e.amt); else if (e.type === 'banner') { for (const b0 of this.banners) b0.t = Math.max(b0.t, 1.6); this.banners.push({ text: e.text, c: e.color || '#fff', t: 0, low: !!e.low, hold: e.hold || 0 }); } else if (e.type === 'spark') this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'spark' }); else if (e.type === 'dust') for (let i = 0; i < 8; i++) this.sparks.push({ x: e.x + (Math.random() - 0.5), y: e.y + (Math.random() - 0.5), z: e.z + 2, t: 0, kind: 'dust', vz: 10 + Math.random() * 14 }); else if (e.type === 'glass') for (let i = 0; i < 18; i++) this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'glass', vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, vz: 20 + Math.random() * 30 }); else if (e.type === 'debris') for (let i = 0; i < 16; i++) this.sparks.push({ x: e.x, y: e.y, z: e.z, t: 0, kind: 'wood', vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, vz: 20 + Math.random() * 40 }); else if (e.type === 'rope') this.ropeFx[e.edge] = { t: 0, u: e.u, amp: e.amp || 1 }; else if (e.type === 'ring') this.ringImpact(e); else if (e.type === 'flash') this.flashA = Math.max(this.flashA || 0, e.a || 0.2); else if (e.type === 'crowd' && (e.kind === 'pop' || e.kind === 'cheer')) this.cheerT = 1.6; else if (e.type === 'pyro') this.pyro(e.x, e.y, e.z || 0, e.color, e.kind); else if (e.type === 'rumble') { rumbleEvent(this, e); if (this.venueFx && this.venueFx.onRumble) this.venueFx.onRumble(this, e); if (this.wm24Fx) this.wm24Fx.onRumble(this, e); } } } // Royal Rumble: HUD cards + the venue's fireworks
  pyro(x, y, z, c, kind) { const n = kind === 'smoke' ? 26 : 34; for (let i = 0; i < n; i++) this.sparks.push(kind === 'smoke' ? { x: x + (Math.random() - 0.5) * 3, y: y + (Math.random() - 0.5) * 3, z, t: 0, kind: 'smoke', vz: 8 + Math.random() * 12, c: c || '#cfd4dc' } : { x, y, z: z + 10, t: 0, kind: 'pyro', vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, vz: 60 + Math.random() * 70, c: c || '#ffcc33' }); }
  /** Phase 5 ring give: an impact pushes the ring's spring (whole platform, apron, ropes and posts bob ∝ impact × weight) and leaves a
   *  canvas dip that springs back. Pure render state — the engine only emits {type:'ring', x, y, amp}. */
  ringImpact(e) { const a = Math.min(2.4, e.amp || 0); this.ringV = (this.ringV || 0) + a * 34; if (a < 0.25) return; const D = this.dips || (this.dips = []); D.push({ x: e.x, y: e.y, a, kg: e.kg || 100, t: 0 }); if (D.length > 6) D.shift();
    // #8 unified impact: a real bump shakes the whole ring, so every rope of it shivers (a contact stretch already running on a side wins)
    if (a >= 0.45 && this.m && this.m.ring && this.m.ring.edges) for (const ed of this.m.ring.edges) { const f = this.ropeFx[ed.i]; if (f && f.u !== undefined && f.t < 0.4) continue; if (f && f.shiver && f.t < 0.15 && f.shiver >= a * 0.6) continue; this.ropeFx[ed.i] = { t: 0, shiver: Math.min(1.4, a * 0.6) }; } }
  stepRing(dt) { let b = this.ringBob || 0, v = this.ringV || 0; const n = Math.max(1, Math.round(dt / (1 / 120))), h = dt / n; for (let i = 0; i < n; i++) { v += (-900 * b - 18 * v) * h; b += v * h; } this.ringBob = Math.abs(b) < 0.01 && Math.abs(v) < 0.05 ? 0 : clamp(b, -3.5, 3.5); this.ringV = this.ringBob ? v : 0;
    if (this.dips) { for (const d of this.dips) d.t += dt; this.dips = this.dips.filter(d => d.t < 0.6); } }
  /** canvas dips: a soft shadow bowl at the impact point that rebounds into a faint highlight (2 gradients per live dip, ≤ 6 dips) */
  drawDips() { if (!this.dips || !this.dips.length) return; const g = this.g, m = this.m; for (const d of this.dips) { if (m.ring.area(d.x, d.y) === 'floor') continue; const depth = d.a * Math.exp(-d.t * 7) * Math.cos(d.t * 24); const p = this.P(d.x, d.y, RING_Z - (this.ringBob || 0)); const r = 10 + d.a * 7 + clamp((d.kg - 100) / 22, -2, 6); // #8: wider under a heavier body, deeper with the fall
      const gr = g.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, r); const al = Math.min(0.5, Math.abs(depth) * 0.42); if (depth > 0) { gr.addColorStop(0, `rgba(0,0,0,${al})`); gr.addColorStop(0.7, `rgba(0,0,0,${al * 0.35})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); } else { gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, `rgba(255,255,255,${al * 0.5})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
      g.fillStyle = gr; g.beginPath(); g.ellipse(p.x, p.y, r * 1.6, r * 0.75, 0, 0, 7); g.fill(); } }
  /** Phase 5 in-betweens: the drawn pose eases toward the engine pose (half the gap per 60 Hz frame), so state changes
   *  (strike → stance, getup → walk, lock-up → throw) blend over 2–3 frames instead of snapping. Spins and flips snap (r jumps). */
  smoothPose(w) { if (this.bcam.rpOn && w._rpPose) return w._rpPose; const tp = w.pose; let dp = w._dp;
    // enhancement sprint #7: inside a move / lock-up the keyframes are already continuous, so after the 0.12 s blend-in the drawn pose IS
    // the engine pose — no easing lag between the two bodies (hands stay on the receiver, the impact frame lands on the thud)
    if (dp && w.face === w._dpf && (w.state === 'pairA' || w.state === 'pairD' || w.state === 'lockup') && (w.t || 0) > 0.12 && this.fdt !== 0) { for (const key in tp) dp[key] = tp[key]; return dp; } const k = 1 - Math.pow(0.5, (this.fdt || 1 / 60) * 60);
    if (!dp || w.face !== w._dpf || Math.abs((tp.r || 0) - (dp.r || 0)) > 100 || Math.abs((tp.sp || 0) - (dp.sp || 0)) > 100 || this.fdt === 0) { w._dp = Object.assign({}, tp); w._dpf = w.face; return w._dp; }
    for (const key in tp) { const a = dp[key] ?? tp[key]; dp[key] = a + (tp[key] - a) * k; } return dp; }
  drawEnt(e) {
    const g = this.g, m = this.m, Z = this.ZM;
    if (e.k === 'w') { const w = e.w; const eb = w.area === 'floor' ? 0 : (this.entBob || 0); const p = this.P(w.x, w.y, w.z + (w.bz || 0) - eb); const gp = this.P(w.x, w.y, w.surf - eb);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(gp.x, gp.y, 9, 3.4, 0, 0, 7); g.fill();
      if (w.fired > 0) { const a = 0.25 + 0.2 * Math.sin(m.time * 14); g.fillStyle = `rgba(255,120,40,${a})`; g.beginPath(); g.ellipse(gp.x, gp.y, 13, 5, 0, 0, 7); g.fill(); } // fired up
      if (w.special > 0 && Math.floor(m.time * 8) % 2) { g.fillStyle = 'rgba(255,210,60,0.35)'; g.beginPath(); g.ellipse(gp.x, gp.y, 12, 4.6, 0, 0, 7); g.fill(); }
      const dp = this.smoothPose(w); const spc = dp.sp ? Math.cos(dp.sp * Math.PI / 180) : 1; // airborne turns: mirror past 90°, squash toward edge-on
      const bc = w.beltCarry && !w.hidden ? (w.entBelt || (this.plate && this.plate.belt)) : null; if (bc) this.drawBeltCarry(g, w, dp, bc, p.x * Z + this.ox, p.y * Z + this.oy, 0); // strap + plate behind the body
      const wo = { blood: m.rules.blood ? w.blood : 0, tacks: w.tacks, flash: w.flashT > 0, robe: w.state === 'entering' && !w.robeOff, sqx: Math.max(0.3, Math.abs(spc)), sway: spriteSway(p.x * Z + this.ox), expr: w.state === 'taunt' || (w.entTaunt && performance.now() - w.entTaunt < 150) ? 'taunt' : '' }; // expr: HD-face expression (Cardona's tongue-out taunt)
      drawCrisp(g, w.look, dp, p.x * Z + this.ox, p.y * Z + this.oy, spc < 0 ? -w.face : w.face, SPRITE_SCALE * Z, wo); if (this.hdOn) queueHead(this, w.look, dp, p.x * Z + this.ox, p.y * Z + this.oy, spc < 0 ? -w.face : w.face, SPRITE_SCALE * Z, wo);
      if (bc) this.drawBeltCarry(g, w, dp, bc, p.x * Z + this.ox, p.y * Z + this.oy, 1); // the end of the strap over the shoulder, across the chest
      this.world(); if (w.held) this.drawObj(w.held, p.x + w.face * 6, p.y - 26, true, w.face);
      return; }
    if (e.k === 'ref') { const r = e.r || m.ref; const p = this.P(r.x, r.y, r.z - (r.z > 0 ? (this.entBob || 0) : 0)); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(p.x, p.y, 8, 3, 0, 0, 7); g.fill(); const ro = { sway: spriteSway(p.x * Z + this.ox) }; const RL = refLook(r); drawCrisp(g, RL, r.pose, p.x * Z + this.ox, p.y * Z + this.oy, r.face, SPRITE_SCALE * Z, ro); if (this.hdOn) queueHead(this, RL, r.pose, p.x * Z + this.ox, p.y * Z + this.oy, r.face, SPRITE_SCALE * Z, ro); this.world(); return; }
    if (e.k === 'mgr') { const mg = e.mg; const p = this.P(mg.x, mg.y, mg.z || 0); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(p.x, p.y, 8, 3, 0, 0, 7); g.fill(); drawCrisp(g, mg.look, mg.pose, p.x * Z + this.ox, p.y * Z + this.oy, mg.face, SPRITE_SCALE * Z, {}); this.world(); return; }
    if (e.k === 'desk') return this.drawDesk(e);
    if (e.k === 'crew') { drawCrew(this, e, SPRITE_SCALE); return this.world(); }
    if (e.k === 'podium') return this.drawPodium(e);
    if (e.k === 'steps') return this.drawSteps(e);
    if (e.k === 'pod') { drawPod(this, e.p, e.half); return this.world(); }
    if (e.k === 'o') { const o = e.o; const p = this.P(o.x, o.y, o.z); this.drawObj(o, p.x, p.y, false, 1); }
  }
  /** Phase 5: the champion's belt slung over the shoulder on the entrance walk, drawn in the world pass from the pose's own joints so it
   *  moves with the body: layer 0 (before the sprite) = the belt hanging down the back from the near shoulder, plate on the shoulder
   *  blade; layer 1 (after the sprite) = the strap end coming over the shoulder onto the chest. Mirrors with the facing. */
  drawBeltCarry(g, w, pose, belt, px, py, layer) { const Z = this.ZM, hs = (w.look.height || 185) / 185, S = SPRITE_SCALE * Z * hs, f = w.face || 1;
    const J = joints(Object.assign({}, getPose(null), pose), { torso: 14, neck: 6.2, ua: 7.6, fa: 7.4, th: 10, sh: 10 }); const sc = (x, y) => ({ x: px + f * S * x, y: py - S * y });
    const ta = (pose.t || 0) * Math.PI / 180; const T = sc(J.sh.x - 0.6 - Math.sin(ta) * 0.6, J.sh.y + 1.1); // top of the near shoulder
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    if (layer === 0) { const bt = beltThumb(belt, 128); const bw = 0.8 * DU_PER_M * Z, bh = bw * bt.height / bt.width;
      const back = sc(J.sh.x - 6.5 - Math.sin(ta) * 4, J.sh.y - 8.5); const ang = Math.atan2(back.y - T.y, back.x - T.x); // shoulder → down the back
      // slung over the shoulder: hangs from its strap end (physics: swings with the stride and the turns, plate weighs it down the back)
      if (!drawBeltPhys(g, belt, 'carry:' + w.d.id + ':' + belt.id, T.x + Math.cos(ang) * bw * 0.06, T.y + Math.sin(ang) * bw * 0.06 - bh * 0.1, bw, { mode: 'end', ang })) { g.translate(T.x, T.y); g.rotate(ang); g.drawImage(bt, bw * 0.06, -bh * 0.6, bw, bh); } }
    else { const C = sc(J.sh.x + 2.4 + Math.sin(ta) * 3, J.sh.y - 5.2), wd = Math.max(1.5, 2.3 * S); // strap end across the chest
      g.lineCap = 'round'; g.strokeStyle = '#140c12'; g.lineWidth = wd + 2; g.beginPath(); g.moveTo(T.x, T.y); g.lineTo(C.x, C.y); g.stroke();
      g.strokeStyle = '#2b1c14'; g.lineWidth = wd; g.beginPath(); g.moveTo(T.x, T.y); g.lineTo(C.x, C.y); g.stroke();
      g.strokeStyle = '#d9b44a'; g.lineWidth = Math.max(1, wd * 0.22); g.beginPath(); g.moveTo(T.x + f * wd * 0.1, T.y - wd * 0.25); g.lineTo(C.x + f * wd * 0.1, C.y - wd * 0.25); g.stroke(); }
    g.restore(); this.world(); }
  /** commentary desk: two announcers behind a skirted table with monitors + headsets (original art) */
  drawDesk(e) { const g = this.g, Z = this.ZM, A = this.arena; const H = 24, L = e.len / 2, D = 0.5; const t = e.t, n = e.n;
    const c = (u, v, z) => this.P(e.x + t.x * u + n.x * v, e.y + t.y * u + n.y * v, z);
    // announcers behind the desk (further from the ring), facing the ring
    for (const [k, u] of [[0, -0.9], [1, 0.9]]) { const p = c(u, 0.9, 0); const face = (n.x - n.y) > 0 ? -1 : 1; drawCrisp(g, ANN_LOOKS[k], getPose('stance'), Math.round(p.x * Z + this.ox), Math.round(p.y * Z + this.oy), face, SPRITE_SCALE * Z * 0.98, {});
      this.world(); const hp = c(u, 0.9, 60); g.fillStyle = '#111'; g.fillRect(Math.round(hp.x) - 4, Math.round(hp.y) - 1, 8, 1); g.fillRect(Math.round(hp.x) + (face > 0 ? 3 : -4), Math.round(hp.y), 1, 4); g.fillStyle = '#d33'; g.fillRect(Math.round(hp.x) + (face > 0 ? 3 : -5), Math.round(hp.y) + 4, 2, 1); }
    this.world();
    const quad = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.fill(); };
    const top = [c(-L, -D, H), c(L, -D, H), c(L, D, H), c(-L, D, H)]; const front = [c(-L, -D, H), c(L, -D, H), c(L, -D, 0), c(-L, -D, 0)]; const endc = (t.x - t.y) > 0 ? [c(-L, -D, H), c(-L, D, H), c(-L, D, 0), c(-L, -D, 0)] : [c(L, -D, H), c(L, D, H), c(L, D, 0), c(L, -D, 0)];
    quad(endc, '#14161c'); quad(front, '#1d2029'); quad(top, '#2e323d');
    // skirt print + trim
    g.strokeStyle = A.ropes ? (A.ropes[0] || '#e2b84a') : '#e2b84a'; g.lineWidth = 1; g.beginPath(); g.moveTo(front[0].x, front[0].y + 1); g.lineTo(front[1].x, front[1].y + 1); g.stroke();
    const dl = cachedImg(A.deskLogo || A.apronLogo || A.matLogo); // the promotion's logo across the desk front (logos on everything)
    if (dl && dl.width) { const tl = c(-L, -D, H - 3), tr = c(L, -D, H - 3), bl = c(-L, -D, 3); const fw = Math.hypot(tr.x - tl.x, tr.y - tl.y), fh = Math.abs(bl.y - tl.y) || 1; const lh = 0.86, lw = Math.min(0.8, lh * fh / fw * dl.width / dl.height); const lh2 = lw * fw / fh * dl.height / dl.width;
      g.save(); g.transform(tr.x - tl.x, tr.y - tl.y, bl.x - tl.x, bl.y - tl.y, tl.x, tl.y); g.imageSmoothingEnabled = true; g.globalAlpha = 0.95; g.drawImage(dl, (1 - lw) / 2, (1 - lh2) / 2, lw, lh2); g.restore(); g.imageSmoothingEnabled = false; }
    else { const mid = c(0, -D, H * 0.45); g.save(); g.translate(mid.x, mid.y); g.transform(1, (front[1].y - front[0].y) / (front[1].x - front[0].x || 1), 0, 1, 0, 0); g.fillStyle = '#cfd5de'; g.font = '700 5px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(((A.deskText || A.matText || 'WRESTLEWORLD') + '').toUpperCase().slice(0, 18), 0, 0); g.restore(); }
    // monitors + laptops on top
    for (const u of [-1.3, -0.4, 0.5, 1.4]) { const q = c(u, 0.1, H); g.fillStyle = '#0b0d12'; g.fillRect(Math.round(q.x) - 3, Math.round(q.y) - 6, 6, 5); g.fillStyle = u < 0 ? '#3a6fb0' : '#4a8a5a'; g.fillRect(Math.round(q.x) - 2, Math.round(q.y) - 5, 4, 3); }
    const tl = c(0, 0.2, H); g.fillStyle = '#c9c9c9'; g.fillRect(Math.round(tl.x) - 1, Math.round(tl.y) - 3, 2, 3); }
  /** steel ring steps: three treads rising toward the apron, steel sides with a diamond-plate sheen, padded treads in the ring's
   *  skirt colour, and the ring's skirt logo printed on the side the camera sees (logos on everything). Faces facing away are skipped. */
  drawSteps(e) { const g = this.g, A = this.arena; this.world(); const t = e.t, n = e.n, W = e.W / 2, D = e.D;
    const c = (u, v, z) => this.P(e.x + t.x * u + n.x * v, e.y + t.y * u + n.y * v, z);
    const quad = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.fill(); };
    { const s0 = c(0, 0, 0); g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(s0.x, s0.y + 1, 17, 6, 0, 0, 7); g.fill(); } // contact shadow on the mats
    const steel = A.stepsColor || '#8d949e', pad = A.stepsPad || A.apron || '#1a1c22', vis = f => f.x + f.y > 0.02; // face normal toward the camera (+x+y)
    const hz = [0.86, 0.58, 0.3].map(k => RING_Z * k); const tiers = [0, 1, 2].map(k => ({ v0: -D / 2 + k * D / 3, v1: -D / 2 + (k + 1) * D / 3, h: hz[k] }));
    // far-to-near so nearer treads overlap farther ones
    tiers.sort((a, b) => { const da = (n.x + n.y) * (a.v0 + a.v1), db = (n.x + n.y) * (b.v0 + b.v1); return da - db; });
    const sideU = vis(t) ? W : -W; const sn = vis(t) ? t : { x: -t.x, y: -t.y };
    for (const T of tiers) { const { v0, v1, h } = T;
      if (vis(n)) quad([c(-W, v1, h), c(W, v1, h), c(W, v1, 0), c(-W, v1, 0)], shade(steel, -0.18)); else quad([c(-W, v0, h), c(W, v0, h), c(W, v0, 0), c(-W, v0, 0)], shade(steel, -0.18));
      quad([c(sideU, v0, h), c(sideU, v1, h), c(sideU, v1, 0), c(sideU, v0, 0)], shade(steel, (sn.x - sn.y) > 0 ? -0.32 : 0.02));
      quad([c(-W, v0, h), c(W, v0, h), c(W, v1, h), c(-W, v1, h)], shade(pad, 0.1)); // padded tread
      g.fillStyle = shade(pad, 0.4); const a0 = c(-W, vis(n) ? v1 : v0, h), a1 = c(W, vis(n) ? v1 : v0, h); g.fillRect(Math.min(a0.x, a1.x), Math.min(a0.y, a1.y), Math.abs(a1.x - a0.x) || 0.5, 0.5); // nosing highlight
      // diamond plate dots on the riser
      g.fillStyle = 'rgba(255,255,255,0.16)'; for (let i = 1; i < 6; i++) for (let j = 1; j < 3; j++) { const q = c(-W + i * 2 * W / 6, vis(n) ? v1 : v0, h * j / 3); g.fillRect(q.x, q.y, 0.5, 0.5); } }
    // logo across the side profile (clipped to the staircase outline)
    const logo = A.stepsLogo === 'none' ? null : cachedImg(A.stepsLogo || A.apronLogo || A.matLogo); /* 'none' = plain steel steps (NXT Arena) */ if (logo && logo.width) { const prof = [c(sideU, -D / 2, 0), c(sideU, -D / 2, hz[0]), c(sideU, -D / 6, hz[0]), c(sideU, -D / 6, hz[1]), c(sideU, D / 6, hz[1]), c(sideU, D / 6, hz[2]), c(sideU, D / 2, hz[2]), c(sideU, D / 2, 0)];
      g.save(); g.beginPath(); prof.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.clip();
      const tl = c(sideU, -D / 2, hz[0] * 0.62), tr = c(sideU, D / 2, hz[0] * 0.62), bl = c(sideU, -D / 2, hz[0] * 0.08); const fw = Math.hypot(tr.x - tl.x, tr.y - tl.y), fh = Math.abs(bl.y - tl.y) || 1; const lw = Math.min(0.92, fh / fw * logo.width / logo.height * 0.95), lh = lw * fw / fh * logo.height / logo.width;
      g.transform(tr.x - tl.x, tr.y - tl.y, bl.x - tl.x, bl.y - tl.y, tl.x, tl.y); g.imageSmoothingEnabled = true; g.globalAlpha = 0.92; g.drawImage(logo, (1 - lw) / 2, (1 - lh) / 2, lw, lh); g.restore(); g.imageSmoothingEnabled = false; }
  }
  /** prize podium beside the commentary desk: the vacant title's belt or the tournament trophy, until it is presented */
  drawPodium(e) { const g = this.g, Z = this.ZM; const pd = this.podium; if (!pd) return; const A = this.arena; this.podE = e; // drawPresent picks the belt up from here
    // display podium (2026-12-29 realism pass): plinth + velvet column with the promotion's logo on both camera faces, gold trim,
    // a soft spotlight pool on the floor and a beam from the rig; the real belt photo stands on a display easel on top and the
    // metal catches the light (glossBelt: a shine band sweeps the plates every few seconds). Trophies stand on the same podium.
    const H = 26, S = 0.42, SB = 0.54, BH = 3; const c = (u, v, z) => this.P(e.x + u, e.y + v, z);
    const quad = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.fill(); };
    const col = pd.color || '#15171d', trim = '#c9a64a';
    // floor light pool (world space, under everything of the podium)
    const fp = c(0, 0, 0); const pool = g.createRadialGradient(fp.x, fp.y, 1, fp.x, fp.y, 30); pool.addColorStop(0, 'rgba(255,236,180,0.22)'); pool.addColorStop(1, 'rgba(255,236,180,0)'); g.save(); g.translate(fp.x, fp.y); g.scale(1, 0.5); g.translate(-fp.x, -fp.y); g.fillStyle = pool; g.fillRect(fp.x - 30, fp.y - 30, 60, 60); g.restore();
    // plinth
    quad([c(-SB, SB, BH), c(SB, SB, BH), c(SB, SB, 0), c(-SB, SB, 0)], '#0d0e12'); quad([c(SB, -SB, BH), c(SB, SB, BH), c(SB, SB, 0), c(SB, -SB, 0)], '#08090c'); quad([c(-SB, -SB, BH), c(SB, -SB, BH), c(SB, SB, BH), c(-SB, SB, BH)], '#1d2027');
    // column: left face (v=+S), right face (u=+S), top
    quad([c(-S, S, H), c(S, S, H), c(S, S, BH), c(-S, S, BH)], shade(col, -0.05)); quad([c(S, -S, H), c(S, S, H), c(S, S, BH), c(S, -S, BH)], shade(col, -0.35));
    // velvet sheen: light falls from the rig above-left
    { const a = c(-S, S, H), b = c(-S, S, BH); const vg = g.createLinearGradient(a.x, a.y, b.x, b.y); vg.addColorStop(0, 'rgba(255,255,255,0.10)'); vg.addColorStop(0.5, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.25)'); quad([c(-S, S, H), c(S, S, H), c(S, S, BH), c(-S, S, BH)], vg); }
    quad([c(-S, -S, H), c(S, -S, H), c(S, S, H), c(-S, S, H)], shade(col, 0.12));
    // logos on both faces (promotion's logo, else the ring's skirt logo), mapped onto the face with an affine transform
    const logo = cachedImg(pd.logo || A.apronLogo || A.matLogo);
    if (logo && logo.width) for (const f of [[c(-S, S, H - 3), c(S, S, H - 3), c(-S, S, BH + 3)], [c(S, S, H - 3), c(S, -S, H - 3), c(S, S, BH + 3)]]) { const [tl, tr, bl] = f; const fw = Math.hypot(tr.x - tl.x, tr.y - tl.y), fh = bl.y - tl.y; const k = Math.min(0.94, (fh / fw) * logo.width / logo.height * 0.94); const lw = k, lh = k * fw / fh * logo.height / logo.width;
      g.save(); g.transform((tr.x - tl.x), (tr.y - tl.y), (bl.x - tl.x), (bl.y - tl.y), tl.x, tl.y); g.imageSmoothingEnabled = true; g.globalAlpha = f[1].x < f[0].x ? 0.95 : 0.8; g.drawImage(logo, (1 - lw) / 2, (1 - lh) / 2, lw, lh); g.restore(); g.imageSmoothingEnabled = false; }
    // gold trim: top lip + base band + the front edge
    g.fillStyle = trim; for (const z of [H, BH + 0.6]) { const a = c(-S, S, z), b = c(S, S, z), b2 = c(S, -S, z); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b2.x, b2.y); g.lineTo(b2.x, b2.y + 1); g.lineTo(b.x, b.y + 1); g.lineTo(a.x, a.y + 1); g.closePath(); g.fill(); }
    { const a = c(S, S, H), b = c(S, S, BH); g.fillStyle = 'rgba(255,230,160,0.35)'; g.fillRect(a.x - 0.25, a.y, 0.5, b.y - a.y); }
    if (this.present) { this.world(); return; } // already handed to the winner
    if (pd.belt && this.m.all.some(w => w.entBelt && w.entBelt.id === pd.belt.id)) return; // the champion is still carrying it in (entrance): the stand waits empty, no second belt
    const top = c(0, 0, H); const sx = Math.round(top.x * Z + this.ox), sy = Math.round(top.y * Z + this.oy); g.setTransform(1, 0, 0, 1, 0, 0);
    // a light beam onto the prize only in hazy venues (soundstage haze); elsewhere the floor pool + glow carry the spotlight
    if ((A.haze || 0) > 0.1) { const bw = 0.5 * DU_PER_M * Z, h0 = Math.min(sy, 200 * Z); const bg = g.createLinearGradient(sx, sy - h0, sx, sy); bg.addColorStop(0, 'rgba(255,240,200,0)'); bg.addColorStop(1, `rgba(255,240,200,${0.12 * A.haze})`); const op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; g.fillStyle = bg; g.beginPath(); g.moveTo(sx - bw * 0.1, sy - h0); g.lineTo(sx + bw * 0.1, sy - h0); g.lineTo(sx + bw * 0.7, sy); g.lineTo(sx - bw * 0.7, sy); g.closePath(); g.fill(); g.globalCompositeOperation = op; }
    if (pd.kind === 'trophy') drawTrophy(g, pd.trophy, sx, sy + Math.round(Z), Math.round(0.66 * DU_PER_M * Z));
    else if (pd.belt) { // the belt stands upright on a display easel, plate facing the camera (~1.1 m across so it reads from the hard camera)
      const bwid = Math.round(1.1 * DU_PER_M * Z); const ph = photoBox(pd.belt, bwid); const bh = ph ? ph.h : bwid * 0.42; const by = sy - Math.round(4 * Z) - bh / 2;
      // easel: two dark legs + a ledge
      g.fillStyle = '#121318'; g.fillRect(sx - Math.round(bwid * 0.18), sy - Math.round(4 * Z), Math.max(1, Math.round(Z * 0.8)), Math.round(4 * Z)); g.fillRect(sx + Math.round(bwid * 0.18), sy - Math.round(4 * Z), Math.max(1, Math.round(Z * 0.8)), Math.round(4 * Z));
      g.fillStyle = '#2a2d36'; g.fillRect(sx - Math.round(bwid * 0.3), sy - Math.round(4.5 * Z), Math.round(bwid * 0.6), Math.max(1, Math.round(Z * 0.9)));
      const gl = g.createRadialGradient(sx, by, 2, sx, by, bwid * 0.7); gl.addColorStop(0, 'rgba(255,230,150,0.14)'); gl.addColorStop(1, 'rgba(255,230,150,0)'); g.fillStyle = gl; g.fillRect(sx - bwid, by - bwid * 0.7, bwid * 2, bwid * 1.4);
      // nobody standing in front of the podium: the belt is drawn on the full-resolution HUD canvas (crisp real photo, not pixelated);
      // when a wrestler is in front of it, it is drawn here in the world so he covers it
      const front = this.m.all.some(w => !w.hidden && (w.x + w.y) > (e.x + e.y) && Math.abs((w.x - w.y) - (e.x - e.y)) < 2.2 && (w.x + w.y) - (e.x + e.y) < 4);
      if (ph && this.h && !this.hideHud && !front) this.podHud = { belt: pd.belt, x: sx, y: by, w: bwid, h: bh };
      else if (ph) for (const q of podiumBelts(pd.belt, sx, by, bwid, bh)) drawBeltLit(g, pd.belt, q.x, q.y, q.w, { maxH: q.w * 0.5, phase: shinePhase(undefined, 3.6, q.ph), light: 0.08, shine: 0.85 });
      else { const bt = beltThumb(pd.belt, bwid); g.drawImage(bt, sx - Math.round(bt.width / 2), Math.round(by - bt.height / 2)); } }
    this.world(); }
  /** the winner holds the prize above the head in the victory pose */
  drawPresent() { const pr = this.present; if (!pr) return; const g = this.g, Z = this.ZM, m = this.m; g.setTransform(1, 0, 0, 1, 0, 0);
    for (const w of m.all) { if (!pr.ids.includes(w.d.id) || w.hidden) continue; const hs = (w.look.height || 185) / 185; const p = this.P(w.x, w.y, (w.z || 0) + 70 * hs); const sx = Math.round(p.x * Z + this.ox), sy = Math.round(p.y * Z + this.oy);
      if (pr.kind === 'trophy') drawTrophy(g, pr.trophy, sx, sy + Math.round(4 * Z), Math.round(0.66 * DU_PER_M * Z));
      else if (pr.belt) { const bw = Math.round(0.7 * DU_PER_M * Z); const key = 'present:' + w.d.id + ':' + pr.belt.id;
        // podium pick-up (owner 2027-01-02): the belt leaves the stand, swings up into the winner's hands and is held aloft by the centre
        // plate (strap sagging and swinging, pumped up and down); tag titles with a podium pair: each partner takes one of the two belts
        const t = performance.now() / 1000; if (!pr.t0) pr.t0 = t; const u = Math.min(1, (t - pr.t0) / 0.85), e = u * u * (3 - 2 * u); let hx = sx, hy = sy - Math.abs(Math.sin(Math.max(0, t - pr.t0 - 0.85) * 3.2)) * bw * 0.07, hw = bw;
        if (u < 1 && this.podE) { const c0 = this.P(this.podE.x, this.podE.y, 26); const bw0 = Math.round(1.1 * DU_PER_M * Z), bh0 = bw0 * 0.42; const q = podiumBelts(pr.belt, c0.x * Z + this.ox, c0.y * Z + this.oy - 4 * Z - bh0 / 2, bw0, bh0)[Math.min(pr.ids.indexOf(w.d.id), pr.belt.podiumPair ? 1 : 0)] || { x: sx, y: sy, w: bw };
          hx = lerp(q.x, hx, e); hy = lerp(q.y, hy, e) - Math.sin(u * Math.PI) * bw * 0.35; hw = lerp(q.w, bw, e); }
        if (!drawBeltPhys(g, pr.belt, key, hx, hy, hw, { mode: 'centre', phase: shinePhase(undefined, 2.4), shine: 0.9 })) { if (photoBox(pr.belt, bw)) drawBeltLit(g, pr.belt, sx, sy, bw, { maxH: bw * 0.5, phase: shinePhase(undefined, 2.4), shine: 0.9, shadow: false }); else { const bt = beltThumb(pr.belt, bw); g.drawImage(bt, sx - Math.round(bt.width / 2), sy - Math.round(bt.height / 2)); } } }
      if (pr.one) break; }
    this.world(); }
  /** rope tension (2026-12-29 realism pass): a wrestler standing against / leaning on the ropes pushes them out a little where he
   *  touches them (heavier = more), so the ropes give under weight instead of staying ruler-straight. Recomputed once per frame. */
  ropeLeans() { const m = this.m, out = {}; for (const w of m.all) { if (w.hidden || w.out) continue; for (const rg of m.ring.rings) { const sd = rg.sd(w.x, w.y); if (sd < -0.62 || sd > 0.4) continue; const e = rg.nearestEdge(w.x, w.y);
      const u = clamp(((w.x - e.a.x) * e.tx + (w.y - e.a.y) * e.ty) / e.len, 0.06, 0.94); const kg = clamp(((w.d && w.d.weightKg) || 100) / 110, 0.7, 1.5); const amt = clamp((sd + 0.62) / 0.8, 0, 1) * 0.26 * kg;
      if (!out[e.i] || out[e.i].amt < amt) out[e.i] = { u, amt }; } } this.ropeLean = out; }
  drawPostsRopes(which) { if (which === 'back') this.ropeLeans(); const g = this.hdOn && this.headJobs.length ? ropeLayer(this, which) : this.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); for (const rg of this.m.ring.rings) T.ringRopes(this, g, this.arena, rg, (x, y, z) => this.PX(x, y, z - (this.ringBob || 0)), which, this.ropeFx); g.restore();
    if (g !== this.g) { this.g.save(); this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.drawImage(g.canvas, 0, 0); this.g.restore(); } } // HD faces: ropes via a layer the head masks reuse
  drawObj(o, x, y, held, face) {
    const g = this.g; x = Math.round(x); y = Math.round(y);
    if (o.type === 'chair') { g.fillStyle = '#6a7078'; if (held) { g.fillRect(x - 5, y - 6, 10, 8); g.fillStyle = '#9aa2ac'; g.fillRect(x - 4, y - 5, 8, 2); return; } g.fillRect(x - 4, y - 12, 8, 7); g.fillStyle = '#8b939c'; g.fillRect(x - 5, y - 6, 10, 2); g.fillStyle = '#50565e'; g.fillRect(x - 4, y - 4, 1, 4); g.fillRect(x + 3, y - 4, 1, 4); return; }
    if (o.type === 'tube' && o.skin === 'bamboo') { // Punjabi Prison: a bamboo stick (nodes, lit edge)
      g.fillStyle = '#8d7a33'; g.fillRect(x - 10, y - 3, 20, 3); g.fillStyle = '#c9b65a'; g.fillRect(x - 10, y - 3, 20, 2); g.fillStyle = '#eadc8e'; g.fillRect(x - 10, y - 3, 20, 1); g.fillStyle = '#6f6026'; for (const dx of [-6, 0, 6]) g.fillRect(x + dx, y - 3, 1, 3); return; }
    if (o.type === 'tube' && o.skin === 'strap') { // Punjabi Prison: a leather strap (coiled on the floor, hanging when held)
      if (held) { g.fillStyle = '#4a2e1c'; g.fillRect(x - 1, y - 4, 2, 14); g.fillStyle = '#6e4a2c'; g.fillRect(x - 1, y - 4, 1, 14); g.fillStyle = '#c8b27a'; g.fillRect(x - 1.5, y - 5, 3, 2); return; }
      g.strokeStyle = '#4a2e1c'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y - 1, 5, 2, 0, 0, 7); g.stroke(); g.strokeStyle = '#6e4a2c'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x + 1, y - 1.5, 3, 1.2, 0, 0, 7); g.stroke(); g.fillStyle = '#c8b27a'; g.fillRect(x + 4, y - 2, 2, 1.5); return; }
    if (o.type === 'tube' && o.skin === 'kendo') { // ECW (2007) arena: kendo stick (shinai — pale bamboo slats, leather tip + grip, a dark cord along it)
      g.fillStyle = '#b89a52'; g.fillRect(x - 11, y - 3, 22, 2); g.fillStyle = '#e6d08c'; g.fillRect(x - 11, y - 3, 22, 1); g.fillStyle = '#5a3a1c'; g.fillRect(x + (held ? -11 : 8), y - 3.5, 4, 3); g.fillRect(x + (held ? 9 : -12), y - 3.2, 2, 2.4); g.fillStyle = '#2a2420'; g.fillRect(x - 7, y - 3, 14, 0.5); return; }
    if (o.type === 'tube' && o.skin === 'bwbat') { // ECW (2007) arena: baseball bat wrapped in barbed wire
      g.fillStyle = '#8a5a2e'; g.beginPath(); const d = held ? -1 : 1; g.moveTo(x - 10 * d, y - 2); g.lineTo(x + 10 * d, y - 3.5); g.lineTo(x + 10 * d, y + 0.5); g.lineTo(x - 10 * d, y - 0.8); g.closePath(); g.fill(); g.fillStyle = '#b88a4e'; g.fillRect(Math.min(x - 10 * d, x + 10 * d), y - 3, 20, 0.8);
      g.fillStyle = '#c8ccd4'; for (const dx of [-2, 1, 4, 7]) { const xx = x + dx * d; g.fillRect(xx, y - 4.5, 0.7, 5.5); g.fillRect(xx - 1, y - 4, 2.6, 0.6); g.fillRect(xx - 1, y, 2.6, 0.6); } return; }
    if (o.type === 'tube' && o.skin === 'janice') { // Janice (Abyss 2010): a wooden 2x4 studded with nails
      g.fillStyle = '#6e4a26'; g.fillRect(x - 9, y - 3, 18, 3); g.fillStyle = '#9a6c3a'; g.fillRect(x - 9, y - 3, 18, 1); g.fillStyle = '#3e2a16'; g.fillRect(x + (held ? -9 : 6), y - 3, 3, 3);
      g.fillStyle = '#d8dde4'; for (const dx of [-6, -3, 0, 3]) { g.fillRect(x + dx, y - 5, 1, 2); g.fillRect(x + dx + 1, y, 1, 1); } return; }
    if (o.type === 'tube') { g.fillStyle = 'rgba(200,240,255,0.35)'; g.fillRect(x - 9, y - 3, 18, 4); g.fillStyle = '#eaffff'; g.fillRect(x - 8, y - 2, 16, 2); return; }
    if (o.type === 'tacks') { g.fillStyle = '#d8c070'; g.fillRect(x - 3, y - 5, 6, 6); g.fillStyle = '#fff'; g.fillRect(x - 2, y - 4, 2, 1); return; }
    if (o.type === 'table') { if (o.state === 'broken') { // two folded halves with splintered ends, legs sticking up, wood chips
        const p1 = this.P(o.x - 0.55, o.y - 0.2, o.z + 3), p2 = this.P(o.x + 0.55, o.y + 0.2, o.z + 3); g.fillStyle = '#5a3e22'; g.fillRect(Math.round(p1.x) - 8, Math.round(p1.y), 11, 3); g.fillRect(Math.round(p2.x) - 3, Math.round(p2.y), 11, 3);
        g.fillStyle = '#8a6438'; g.fillRect(Math.round(p1.x) - 8, Math.round(p1.y) - 2, 11, 2); g.fillRect(Math.round(p2.x) - 3, Math.round(p2.y) - 3, 11, 2);
        g.fillStyle = '#c8a070'; for (let k = 0; k < 4; k++) { g.fillRect(Math.round(p1.x) + 3, Math.round(p1.y) - 2 + k, 1 + (k % 2), 1); g.fillRect(Math.round(p2.x) - 4, Math.round(p2.y) - 3 + k, 1 + ((k + 1) % 2), 1); }
        g.fillStyle = '#4b3420'; g.fillRect(Math.round(p1.x) - 7, Math.round(p1.y) - 7, 1, 5); g.fillRect(Math.round(p2.x) + 6, Math.round(p2.y) - 8, 1, 5);
        g.fillStyle = '#7a5530'; const rng = seeded(Math.floor(o.x * 97 + o.y * 31) >>> 0); for (let k = 0; k < 9; k++) { const q = this.P(o.x + (rng() - 0.5) * 2.2, o.y + (rng() - 0.5) * 2.2, o.z); g.fillRect(Math.round(q.x), Math.round(q.y), 2, 1); } return; }
      if (o.state === 'setup') { const a = this.P(o.x - 0.9, o.y - 0.45, o.z + 11), b2 = this.P(o.x + 0.9, o.y - 0.45, o.z + 11), c = this.P(o.x + 0.9, o.y + 0.45, o.z + 11), d = this.P(o.x - 0.9, o.y + 0.45, o.z + 11);
        g.fillStyle = '#4b3420'; for (const q of [a, b2, c, d]) g.fillRect(Math.round(q.x), Math.round(q.y), 1, 11); g.fillStyle = '#8a6438'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b2.x, b2.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill(); g.fillStyle = '#6a4a2a'; g.fillRect(Math.min(c.x, d.x), Math.max(c.y, d.y), Math.abs(c.x - d.x) || 2, 2); return; }
      g.fillStyle = '#8a6438'; g.fillRect(x - 10, y - (held ? 4 : 3), 20, 4); g.fillStyle = '#5a3e22'; g.fillRect(x - 10, y + (held ? 0 : 1), 20, 1); return; }
    if (o.type === 'ladder') return this.drawLadder(o, x, y, held, face);
  }
  /** Silver aluminium A-frame step ladder (original pixel art). Standing ('setup'): two splayed frames meeting at a dark top cap,
   *  flat treads on both sides, spreader bars, rubber feet; drawn in world space so it turns with o.dir and leans with its wobble.
   *  Lying ('floor'): folded flat on the mat. Held: carried folded under the arm. Sizes: std (~8 ft) and tall (~12 ft). */
  drawLadder(o, x, y, held, face) { const g = this.g; const tall = o.size === 'tall'; const H = LADDER_SIZES[o.size] || LADDER_SIZES.std;
    const S1 = '#e9edf2', S2 = '#b7bec7', S3 = '#7f8892', CAP = '#2b2f35', FOOT = '#1b1d20';
    const quad = (a, b, w, col) => { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w / 2, ny = dx / L * w / 2; g.fillStyle = col; g.beginPath(); g.moveTo(a.x + nx, a.y + ny); g.lineTo(b.x + nx, b.y + ny); g.lineTo(b.x - nx, b.y - ny); g.lineTo(a.x - nx, a.y - ny); g.closePath(); g.fill(); };
    if (o.state === 'setup') { const P = (u, v, z) => { const c = Math.cos(o.dir + Math.PI / 2), sn = Math.sin(o.dir + Math.PI / 2); return this.P(o.x + c * u - sn * v, o.y + sn * u + c * v, o.z + z); };
      const wob = (o.wobble || 0) * Math.sin(this.m.time * 7) * 0.12; const foot = tall ? 0.85 : 0.68, top = 0.13, half = 0.3, thalf = 0.22;
      const rail = (side, v) => [P(side * foot, v * half, 0), P(side * top + wob, v * thalf, H + 4)];
      // which frame is nearer the camera (larger screen y at the feet) gets drawn last
      const sides = [-1, 1].sort((a, b) => P(a * foot, 0, 0).y - P(b * foot, 0, 0).y);
      for (const sd of sides) { const near = sd === sides[1]; const [a1, b1] = rail(sd, -1), [a2, b2] = rail(sd, 1);
        quad(a1, b1, 1.8, near ? S2 : S3); quad(a2, b2, 1.8, near ? S2 : S3); quad({ x: a1.x - 0.4, y: a1.y }, { x: b1.x - 0.4, y: b1.y }, 0.7, near ? S1 : S2); quad({ x: a2.x - 0.4, y: a2.y }, { x: b2.x - 0.4, y: b2.y }, 0.7, near ? S1 : S2);
        const steps = tall ? 7 : 5; for (let i = 1; i <= steps; i++) { const k = i / (steps + 1); const l = { x: a1.x + (b1.x - a1.x) * k, y: a1.y + (b1.y - a1.y) * k }, r = { x: a2.x + (b2.x - a2.x) * k, y: a2.y + (b2.y - a2.y) * k }; quad(l, r, 2.2, near ? S2 : S3); quad({ x: l.x, y: l.y - 0.8 }, { x: r.x, y: r.y - 0.8 }, 0.7, near ? S1 : S2); }
        g.fillStyle = FOOT; for (const q of [a1, a2]) g.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 3, 2);
        if (!near) { // spreader bars (folding braces) between the frames, a third of the way up
          const sA = P(-foot * 0.62 + wob * 0.3, -half * 0.9, H * 0.36), sB = P(foot * 0.62 + wob * 0.3, -half * 0.9, H * 0.36), sC = P(-foot * 0.62 + wob * 0.3, half * 0.9, H * 0.36), sD = P(foot * 0.62 + wob * 0.3, half * 0.9, H * 0.36);
          quad(sA, sB, 0.9, S3); quad(sC, sD, 0.9, S3); } }
      // top cap (moulded, dark) across the apex
      const c1 = P(-top + wob, -thalf - 0.03, H + 4), c2 = P(top + wob, -thalf - 0.03, H + 4), c3 = P(top + wob, thalf + 0.03, H + 4), c4 = P(-top + wob, thalf + 0.03, H + 4);
      g.fillStyle = CAP; g.beginPath(); g.moveTo(c1.x, c1.y - 2); g.lineTo(c2.x, c2.y - 2); g.lineTo(c3.x, c3.y - 2); g.lineTo(c4.x, c4.y - 2); g.lineTo(c4.x, c4.y + 1); g.lineTo(c1.x, c1.y + 1); g.closePath(); g.fill(); g.fillStyle = '#4a5058'; g.fillRect(Math.round(Math.min(c1.x, c4.x)), Math.round(Math.min(c1.y, c4.y)) - 2, Math.max(2, Math.round(Math.abs(c4.x - c1.x))), 1);
      return; }
    if (held) { const L2 = tall ? 20 : 15; const fx = face || 1; // folded, carried at an angle under the arm
      const a = { x: x - fx * L2, y: y + 5 }, b = { x: x + fx * L2, y: y - 4 }; quad({ x: a.x, y: a.y - 1.5 }, { x: b.x, y: b.y - 1.5 }, 1.6, S2); quad({ x: a.x, y: a.y + 1.5 }, { x: b.x, y: b.y + 1.5 }, 1.6, S3);
      for (let i = 1; i < (tall ? 8 : 6); i++) { const k = i / (tall ? 8 : 6); const q = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; g.fillStyle = S1; g.fillRect(Math.round(q.x), Math.round(q.y) - 2, 1, 4); }
      g.fillStyle = CAP; g.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 3, 3, 5); return; }
    // lying folded on the floor / mat, along its direction
    const Lm = tall ? 1.7 : 1.25, c = Math.cos(o.dir), sn = Math.sin(o.dir), px = -sn * 0.2, py = c * 0.2; const z = o.z + 1;
    const e1 = this.P(o.x - c * Lm + px, o.y - sn * Lm + py, z), e2 = this.P(o.x + c * Lm + px, o.y + sn * Lm + py, z), f1 = this.P(o.x - c * Lm - px, o.y - sn * Lm - py, z), f2 = this.P(o.x + c * Lm - px, o.y + sn * Lm - py, z);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.moveTo(e1.x, e1.y + 1); g.lineTo(e2.x, e2.y + 1); g.lineTo(f2.x, f2.y + 1); g.lineTo(f1.x, f1.y + 1); g.closePath(); g.fill();
    const n = tall ? 9 : 7; for (let i = 1; i < n; i++) { const k = i / n; quad({ x: e1.x + (e2.x - e1.x) * k, y: e1.y + (e2.y - e1.y) * k }, { x: f1.x + (f2.x - f1.x) * k, y: f1.y + (f2.y - f1.y) * k }, 1.3, S2); }
    quad(e1, e2, 1.8, S3); quad(f1, f2, 1.8, S2); quad({ x: f1.x, y: f1.y - 0.7 }, { x: f2.x, y: f2.y - 0.7 }, 0.6, S1);
    g.fillStyle = CAP; const ce = { x: (e2.x + f2.x) / 2, y: (e2.y + f2.y) / 2 }; g.fillRect(Math.round(ce.x) - 2, Math.round(ce.y) - 2, 4, 3); }
  drawTacks() { const g = this.g; for (const t of this.m.tackAreas) { const rng = seeded(Math.floor(t.seed)); const n = Math.min(60, t.n); for (let i = 0; i < n; i++) { const a = rng() * 6.28, r = Math.sqrt(rng()) * t.r; const p = this.P(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, t.z); g.fillStyle = rng() > 0.5 ? '#f2f6fa' : '#b8c0c8'; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); } } }
  /** Steel cage around the ring (cage match) or one giant roofed cage over both rings (WarCage), with a door. */
  drawCage(front) { if (!this.m.rules.warcage && this.m.rules.cageStyle === 'blue') return this.drawBlueCage(front); const g = this.g, m = this.m, R = m.ring; const wg = !!m.rules.warcage; const G = R.multi ? R.outline : R; const ap = G.offset(R.apronW - 0.05); const H = wg ? CAGE_H + 14 : CAGE_H; const d = m.door;
    G.edges.forEach((e, i) => { if (e.front !== front) return; const a = ap[i], b = ap[(i + 1) % ap.length]; const pa = this.P(a.x, a.y, RING_Z), pb = this.P(b.x, b.y, RING_Z);
      g.save(); g.globalAlpha = front ? 0.42 : 0.72; g.strokeStyle = '#7d848c'; g.lineWidth = 1; const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.round(L * 2.4);
      // door gap on this wall?
      let dk0 = -1, dk1 = -1; if (d) { const ex = b.x - a.x, ey = b.y - a.y; const t = ((d.x + d.e.n.x * R.apronW - a.x) * ex + (d.y + d.e.n.y * R.apronW - a.y) * ey) / (L * L); const off = Math.abs((d.x + d.e.n.x * R.apronW - a.x) * ey - (d.y + d.e.n.y * R.apronW - a.y) * ex) / L; if (t > 0 && t < 1 && off < 0.6) { dk0 = t - d.w / 2 / L; dk1 = t + d.w / 2 / L; } }
      for (let s2 = 0; s2 <= n; s2++) { const k = s2 / n; const x = pa.x + (pb.x - pa.x) * k, y = pa.y + (pb.y - pa.y) * k; const inDoor = k > dk0 && k < dk1; g.beginPath(); g.moveTo(x, y - (inDoor ? 26 : 0)); g.lineTo(x, y - H); g.stroke(); }
      for (let h = 0; h <= H; h += 6) { if (dk0 >= 0 && h < 26) { const q0 = { x: pa.x + (pb.x - pa.x) * dk0, y: pa.y + (pb.y - pa.y) * dk0 }, q1 = { x: pa.x + (pb.x - pa.x) * dk1, y: pa.y + (pb.y - pa.y) * dk1 }; g.beginPath(); g.moveTo(pa.x, pa.y - h); g.lineTo(q0.x, q0.y - h); g.moveTo(q1.x, q1.y - h); g.lineTo(pb.x, pb.y - h); g.stroke(); continue; } g.beginPath(); g.moveTo(pa.x, pa.y - h); g.lineTo(pb.x, pb.y - h); g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = '#b9c0c8'; g.lineWidth = 2; g.beginPath(); g.moveTo(pa.x, pa.y - H); g.lineTo(pb.x, pb.y - H); g.stroke(); g.fillStyle = '#5a6068'; g.fillRect(Math.round(pa.x) - 1, Math.round(pa.y - H), 2, H);
      if (dk0 >= 0) { const q0 = { x: pa.x + (pb.x - pa.x) * dk0, y: pa.y + (pb.y - pa.y) * dk0 }, q1 = { x: pa.x + (pb.x - pa.x) * dk1, y: pa.y + (pb.y - pa.y) * dk1 }; // door frame + swinging door panel
        g.fillStyle = '#c9a43a'; g.fillRect(Math.round(q0.x) - 1, Math.round(q0.y - 27), 2, 27); g.fillRect(Math.round(q1.x) - 1, Math.round(q1.y - 27), 2, 27); g.strokeStyle = '#c9a43a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(q0.x, q0.y - 27); g.lineTo(q1.x, q1.y - 27); g.stroke();
        const op = d.open || 0; const swing = op * 1.2; const dx = (q1.x - q0.x), dy = (q1.y - q0.y); const ex2 = q0.x + dx * Math.cos(swing) + 9 * Math.sin(swing), ey2 = q0.y + dy * Math.cos(swing) + 5 * Math.sin(swing);
        g.globalAlpha = 0.85; g.fillStyle = 'rgba(120,128,138,0.35)'; g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(ex2, ey2); g.lineTo(ex2, ey2 - 26); g.lineTo(q0.x, q0.y - 26); g.closePath(); g.fill(); g.strokeStyle = '#9aa2ac'; g.lineWidth = 1; g.stroke();
        for (let k = 1; k < 4; k++) { const u = k / 4; g.beginPath(); g.moveTo(q0.x + (ex2 - q0.x) * u, q0.y + (ey2 - q0.y) * u); g.lineTo(q0.x + (ex2 - q0.x) * u, q0.y + (ey2 - q0.y) * u - 26); g.stroke(); }
        if (op < 0.2) { g.fillStyle = '#e8d070'; g.fillRect(Math.round(ex2) - 2, Math.round(ey2 - 14), 2, 3); } g.globalAlpha = 1; }
      g.restore(); });
    if (wg && front) { // the roof: a steel grid across the top of the whole structure
      g.save(); g.globalAlpha = 0.28; g.strokeStyle = '#8a9098'; g.lineWidth = 1; const xs = ap.map(p => p.x), ys = ap.map(p => p.y); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      g.beginPath(); ap.forEach((v, i) => { const p = this.P(v.x, v.y, RING_Z + H); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.save(); g.clip();
      for (let x = Math.ceil(x0); x <= x1; x += 1.2) { const p = this.P(x, y0, RING_Z + H), q = this.P(x, y1, RING_Z + H); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
      for (let y = Math.ceil(y0); y <= y1; y += 1.2) { const p = this.P(x0, y, RING_Z + H), q = this.P(x1, y, RING_Z + H); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
      g.restore(); g.globalAlpha = 0.9; g.strokeStyle = '#c3c9d0'; g.lineWidth = 2; g.beginPath(); ap.forEach((v, i) => { const p = this.P(v.x, v.y, RING_Z + H); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.closePath(); g.stroke();
      // centre beam + hanging lights
      const c = R.center(); const pb2 = this.P(c.x, c.y, RING_Z + H); g.fillStyle = '#2a2e36'; g.fillRect(Math.round(pb2.x) - 18, Math.round(pb2.y) - 2, 36, 3); g.fillStyle = '#fff4c8'; for (const k of [-12, 0, 12]) g.fillRect(Math.round(pb2.x) + k - 1, Math.round(pb2.y) + 1, 3, 1); g.restore(); }
  }
  /** Classic Blue Steel Cage (Steel Cage match, cage style 'blue'): drawn by render/blue-cage.js to the owner's reference photos —
   * two panels per side, big round-bar openings, the framed door built into the panel beside the joint post. Same footprint, height,
   * door location and draw passes as the standard cage, so climbing, escapes, collisions and the front-post/rope order are untouched. */
  drawBlueCage(front) { this.blueSides = drawBlueCageSides(this, front, CAGE_H).map(o => Object.assign({}, o)); }
  /** Ladder match prize hanging from a hook above the ring centre: the real championship's belt art when a title is on the line, otherwise a briefcase or trophy. */
  drawItem() { const g = this.g, m = this.m, it = m.item; const Z = this.ZM; it.sway = Math.max(0, (it.sway || 0) - 1 / 60); const sw = Math.sin(m.time * 2.2) * 1.2 + Math.sin(m.time * 9) * it.sway * 3;
    const top = this.P(it.x, it.y, RING_Z + 260), hook = this.P(it.x, it.y, RING_Z + it.z - 22); hook.x += sw;
    g.strokeStyle = '#8a9098'; g.lineWidth = 1; g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(hook.x, hook.y); g.stroke(); // cable from the rigging
    g.fillStyle = '#c0c6ce'; g.fillRect(Math.round(hook.x) - 1, Math.round(hook.y), 2, 3); g.strokeStyle = '#c0c6ce'; g.beginPath(); g.arc(hook.x, hook.y + 4, 1.6, 0, Math.PI); g.stroke();
    if (it.taken) { const w = m.all.find(x => x.id === (m.result && m.result.winner)); if (!w) return; hook.x = this.P(w.x, w.y, w.z + 66).x; hook.y = this.P(w.x, w.y, w.z + 66).y - 4; }
    const y = Math.round(hook.y + 6), x = Math.round(hook.x);
    if (it.kind === 'belt' && this.belt) { // real proportion: ~30 cm plate hanging from the hook, strap ends hanging down behind it
      const pw = Math.round(0.32 * DU_PER_M * Z); const bt = plateThumb(this.belt, pw); const bw = bt.width / Z, bh = bt.height / Z; const sl = 0.3 * DU_PER_M; g.fillStyle = this.belt.strap || '#16110e'; g.fillRect(Math.round(x - bw * 0.42), y + 2, 2, Math.round(sl)); g.fillRect(Math.round(x + bw * 0.42) - 2, y + 2, 2, Math.round(sl * 0.92)); g.save(); g.translate(x, y + bh / 2 + 1); g.rotate(Math.sin(m.time * 1.7) * 0.06); g.drawImage(bt, -bw / 2, -bh / 2, bw, bh); g.restore();
      g.strokeStyle = '#2a2018'; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x, y - 4); g.lineTo(x + 6, y); g.stroke(); return; }
    if (it.kind === 'belt') { g.fillStyle = '#1a1410'; g.fillRect(x - 12, y + 2, 24, 5); g.fillStyle = '#e2b84a'; g.beginPath(); g.ellipse(x, y + 4, 6, 5, 0, 0, 7); g.fill(); g.fillStyle = '#d01020'; g.fillRect(x - 1, y + 3, 2, 2); return; }
    if (it.kind === 'trophy') { g.setTransform(1, 0, 0, 1, 0, 0); drawTrophy(g, it.trophy || { id: 'ladder-cup', style: 'loving', metal: 'gold' }, Math.round(x * Z + this.ox), Math.round((y + 0.66 * DU_PER_M) * Z + this.oy), Math.round(0.66 * DU_PER_M * Z)); this.world(); return; }
    if (it.kind === 'trophy-old') { g.fillStyle = '#e2b84a'; g.fillRect(x - 5, y + 2, 10, 6); g.fillRect(x - 2, y + 8, 4, 3); g.fillRect(x - 4, y + 11, 8, 2); g.fillStyle = '#fff3b0'; g.fillRect(x - 4, y + 3, 2, 3); g.strokeStyle = '#c99a32'; g.beginPath(); g.arc(x - 6, y + 4, 2, Math.PI / 2, Math.PI * 1.5); g.arc(x + 6, y + 4, 2, -Math.PI / 2, Math.PI / 2); g.stroke(); return; }
    g.fillStyle = '#3a2a18'; g.fillRect(x - 7, y + 2, 14, 10); g.fillStyle = '#5a4228'; g.fillRect(x - 7, y + 2, 14, 2); g.fillStyle = '#c9a64a'; g.fillRect(x - 2, y, 4, 2); g.fillRect(x - 7, y + 7, 14, 1); g.fillRect(x + 4, y + 5, 2, 2); }
  drawSparks(dt) { const g = this.g; this.world();
    for (const s of this.sparks) { s.t += dt; if (s.vx !== undefined) { s.x += s.vx * dt; s.y += s.vy * dt; } if (s.vz !== undefined) { s.z += s.vz * dt; s.vz -= (s.g ?? 120) * dt; if (s.z < 0) s.z = 0; } const p = this.P(s.x, s.y, s.z);
      if (s.kind === 'spark') { const r = 2 + s.t * 30; g.strokeStyle = `rgba(255,240,180,${Math.max(0, 1 - s.t * 5)})`; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = i * 1.047; g.beginPath(); g.moveTo(p.x + Math.cos(a) * r * 0.4, p.y + Math.sin(a) * r * 0.4); g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); g.stroke(); } }
      else if (s.kind === 'dust') { g.fillStyle = `rgba(230,225,210,${Math.max(0, 0.6 - s.t)})`; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
      else if (s.kind === 'glass') { g.fillStyle = `rgba(220,250,255,${Math.max(0, 1 - s.t)})`; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
      else if (s.kind === 'pyro') { g.fillStyle = s.t < 0.5 ? '#fff6c0' : s.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1.5, 1.5); }
      else if (s.kind === 'smoke') { g.fillStyle = `rgba(210,214,222,${Math.max(0, 0.45 - s.t * 0.3)})`; g.beginPath(); g.arc(p.x, p.y, 2 + s.t * 7, 0, 7); g.fill(); }
      else if (s.kind === 'shirt') { const x = Math.round(p.x), y = Math.round(p.y), f = Math.floor(s.t * 10) % 2; g.fillStyle = s.c; g.fillRect(x - 3, y - 2 + f, 6, 4 - f); g.fillRect(x - 5, y - 2, 2, 2); g.fillRect(x + 3, y - 2 + f, 2, 2); } // entrance shirt thrown into the crowd
      else if (s.kind === 'shred') { const x = Math.round(p.x), y = Math.round(p.y), f = Math.floor(s.t * 12 + s.r) % 3; g.fillStyle = s.c; g.fillRect(x - 1, y - (f === 0 ? 2 : 1), f === 1 ? 3 : 2, f === 0 ? 3 : 2); } // torn shirt shreds (Hulk Hogan's shirt rip)
      else if (s.kind === 'shades') { g.fillStyle = '#0c0c10'; const x = Math.round(p.x), y = Math.round(p.y); g.fillRect(x - 3, y, 2, 1); g.fillRect(x + 1, y, 2, 1); g.fillRect(x - 1, y, 2, 1); }
      else if (s.kind === 'mic') { const x = Math.round(p.x), y = Math.round(p.y); g.fillStyle = '#b8bcc4'; g.fillRect(x, y - 30, 1, 30); g.fillStyle = '#1a1a1e'; g.fillRect(x - 1, y, 3, 4); g.fillStyle = '#9aa0aa'; g.fillRect(x - 1, y - 2, 3, 2); }
      else if (s.kind === 'tramp') { const x = Math.round(p.x), y = Math.round(p.y); g.fillStyle = '#141418'; g.fillRect(x - 6, y - 4, 1, 4); g.fillRect(x + 5, y - 4, 1, 4); g.fillRect(x - 1, y - 3, 1, 3); g.fillStyle = '#26262c'; g.fillRect(x - 7, y - 5, 14, 2); g.fillStyle = '#2b3f9a'; g.fillRect(x - 6, y - 5, 12, 1); } // mini-trampoline at ringside for a springboard ring-in entrance (Sin Cara 2011)
      else if (s.kind === 'wood') { g.fillStyle = '#7a5530'; g.fillRect(Math.round(p.x), Math.round(p.y), 3, 1); } }
    this.sparks = this.sparks.filter(s => s.t < (s.life || (s.kind === 'smoke' ? 1.6 : 1.2))); g.setTransform(1, 0, 0, 1, 0, 0); }
  /** HUD-space box of the hanging ladder prize (hook to the bottom of the belt/briefcase/trophy), so tags and popups can step aside */
  prizeBox(toS) { const m = this.m, it = m.item; if (!it || it.taken) return null; const a = toS(it.x, it.y, RING_Z + it.z - 22), b = toS(it.x, it.y, RING_Z + it.z - 22 - 0.75 * DU_PER_M); const hw = Math.abs(b.y - a.y) * 0.75; return { x0: a.x - hw, x1: a.x + hw, y0: a.y - 6, y1: b.y + 4, cx: a.x }; }
  /** move a label of half-width hw centred at p sideways off the prize box (keeps it readable, keeps the belt visible) */
  dodgePrize(box, p, hw, hh) { if (!box) return; if (p.x + hw < box.x0 || p.x - hw > box.x1 || p.y + hh < box.y0 || p.y - hh > box.y1) return; p.x = p.x <= box.cx ? box.x0 - hw - 4 : box.x1 + hw + 4; }
  // name tag / colour indicator above each wrestler (Options → Name tags: name | colour | off)
  drawTags(h, toS, fs) { const m = this.m, mode = this.opts.tags || 'off'; if (mode === 'off' || this.hideTags || this.plate) return; // entrances: the name plate names them; no tag over the raised / carried belt
    const placed = []; const box = this.prizeBox(toS);
    for (const w of m.all) { if (w.hidden || w.out) continue; if (m.tagMode && !w.legal && mode === 'color') continue;
      const hs = (w.look.height || 185) / 185; const top = ['down', 'pinned', 'subD'].includes(w.state) ? 26 : (this.present && this.present.ids.includes(w.d.id) ? 64 + 0.75 * DU_PER_M : 64) * hs; const p = toS(w.x, w.y, (w.z || 0) + top); const col = TEAM_COLORS[w.team] || '#fff';
      for (let it = 0; it < 4; it++) { const hit = placed.find(q => Math.abs(q.x - p.x) < fs * 4.5 && Math.abs(q.y - p.y) < fs * 1.25); if (!hit) break; p.y = hit.y - fs * 1.3; } placed.push({ x: p.x, y: p.y });
      if (box) { h.font = `900 ${Math.round(fs * 0.62)}px "Arial Black", Impact, sans-serif`; const tw0 = mode === 'name' ? h.measureText(w.name.toUpperCase()).width / 2 + fs * 0.3 : fs * 0.5; const q = { x: p.x, y: p.y - fs * 0.6 }; this.dodgePrize(box, q, tw0, fs * 0.8); p.x = q.x; }
      const who = this.whoLabel ? this.whoLabel(w) : w.ctrl === 0 ? 'P1' : w.ctrl === 1 ? 'P2' : ''; /* online: whoLabel = 'YOU' over your own wrestler (modes/online.js) */ const s = Math.max(6, fs * 0.38);
      h.globalAlpha = (!w.legal && m.tagMode) ? 0.55 : 0.95;
      h.fillStyle = '#000'; h.beginPath(); h.moveTo(p.x - s - 2, p.y - s * 1.1 - 2); h.lineTo(p.x + s + 2, p.y - s * 1.1 - 2); h.lineTo(p.x, p.y + 2); h.closePath(); h.fill();
      h.fillStyle = col; h.beginPath(); h.moveTo(p.x - s, p.y - s * 1.1); h.lineTo(p.x + s, p.y - s * 1.1); h.lineTo(p.x, p.y); h.closePath(); h.fill();
      if (mode === 'name' || who) { const label = (who ? who + ' ' : '') + (mode === 'name' ? w.name.toUpperCase() : ''); h.font = `900 ${Math.round(fs * 0.62)}px "Arial Black", Impact, sans-serif`; h.textAlign = 'center'; h.textBaseline = 'bottom';
        const tw = h.measureText(label.trim()).width + fs * 0.5, y = p.y - s * 1.1 - 3; h.fillStyle = 'rgba(0,0,0,0.72)'; h.fillRect(p.x - tw / 2, y - fs * 0.72, tw, fs * 0.72); h.fillStyle = col; h.fillRect(p.x - tw / 2, y - 2, tw, 2); h.fillStyle = '#fff'; h.fillText(label.trim(), p.x, y - 2); }
      h.globalAlpha = 1; } h.textBaseline = 'middle'; }
  // entrance name plate (lower third) + skip hint
  drawPlate(h, Wd, Hd, fs) { const pl = this.plate; const a = Math.min(1, pl.t * 4); const x0 = -Wd * 0.5 * (1 - a), y = Hd * 0.72, hgt = fs * (pl.nick ? 3.3 : 2.5);
    h.save(); h.globalAlpha = 0.92; h.fillStyle = 'rgba(5,8,18,0.85)'; h.beginPath(); h.moveTo(x0, y); h.lineTo(x0 + Wd * 0.56, y); h.lineTo(x0 + Wd * 0.52, y + hgt); h.lineTo(x0, y + hgt); h.closePath(); h.fill();
    h.fillStyle = pl.color; h.fillRect(x0, y, Wd * 0.56, Math.max(3, fs * 0.18)); h.globalAlpha = 1; h.textAlign = 'left'; h.textBaseline = 'top';
    let tx = x0 + fs * 1.0; if (pl.belt) { const bw = fs * 5.5; const pb = photoBox(pl.belt, bw, hgt * 0.95); if (pb) { h.imageSmoothingEnabled = true; drawBeltLit(h, pl.belt, tx + bw / 2, y + hgt / 2, bw, { maxH: hgt * 0.95, phase: shinePhase(undefined, 2.6, 0.8), shine: 0.85 }); } else { const bt = beltThumb(pl.belt, 128); const bh = bw * bt.height / bt.width; h.drawImage(bt, tx, y + (hgt - bh) / 2, bw, bh); } tx += bw + fs * 0.6; }
    h.font = `900 italic ${Math.round(fs * 1.25)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#fff'; h.strokeStyle = '#000'; h.lineWidth = 4; const nm = pl.names.join(' & ').toUpperCase(); h.strokeText(nm, tx, y + fs * 0.45, Wd * 0.5 - (tx - x0)); h.fillText(nm, tx, y + fs * 0.45, Wd * 0.5 - (tx - x0));
    h.font = `800 ${Math.round(fs * 0.72)}px system-ui, sans-serif`; h.fillStyle = '#ffd23c'; const sub = [pl.nick && '“' + pl.nick + '”', pl.promo, pl.belt && pl.belt.name].filter(Boolean).join(' · '); h.fillText(sub, tx, y + fs * 1.85, Wd * 0.5 - (tx - x0));
    h.textAlign = 'right'; h.font = `800 ${Math.round(fs * 0.7)}px system-ui, sans-serif`; h.fillStyle = 'rgba(255,255,255,0.75)'; h.fillText('ANY BUTTON / TAP — SKIP ENTRANCE', Wd - fs, Hd - fs * 1.6); h.restore(); }
  /** match intro (after the entrances / at the bell): a small lower-third naming the referee, Tony S. (src/data/referee.js) */
  drawRefPlate(h, Wd, Hd, fs, t) { const a = Math.min(1, t * 5, (4.2 - t) * 3); if (a <= 0) return; const rows = Math.ceil(((this.m && this.m.teams) || []).length / 2), y = Hd * 0.8 - Math.max(0, rows - 1) * fs * 1.35, hgt = fs * 1.9, w = Math.min(Wd * 0.46, fs * 15), x0 = -w * (1 - Math.min(1, t * 4));
    h.save(); h.globalAlpha = 0.92 * a; h.fillStyle = 'rgba(5,8,18,0.85)'; h.beginPath(); h.moveTo(x0, y); h.lineTo(x0 + w, y); h.lineTo(x0 + w - fs * 0.6, y + hgt); h.lineTo(x0, y + hgt); h.closePath(); h.fill();
    h.fillStyle = '#e8e8e8'; for (let i = 0; i < 6; i++) h.fillRect(x0 + i * fs * 0.32, y, fs * 0.16, hgt); h.fillStyle = '#ffd23c'; h.fillRect(x0, y, w, Math.max(2, fs * 0.12));
    h.globalAlpha = a; h.textAlign = 'left'; h.textBaseline = 'top'; const tx = x0 + fs * 2.3; h.font = `800 ${Math.round(fs * 0.6)}px system-ui, sans-serif`; h.fillStyle = '#ffd23c'; h.fillText('OFFICIATING', tx, y + fs * 0.2, w - fs * 2.8);
    h.font = `900 italic ${Math.round(fs * 0.9)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#fff'; h.strokeStyle = '#000'; h.lineWidth = 3; const nm = ((this.m && this.m.refD) || REFEREE).name.toUpperCase(); h.strokeText(nm, tx, y + fs * 0.85, w - fs * 2.8); h.fillText(nm, tx, y + fs * 0.85, w - fs * 2.8); h.restore(); }
  /** Ladder grab mini-game (stop the meter): shown for whoever is reaching for the prize; big + hinted for a human player. */
  drawGrab(h, Wd, Hd, fs, toS) { const m = this.m; const gr = m.all.filter(w => w.state === 'grab' && w.grab); const human = m.all.find(w => w.ctrl !== 'cpu' && w.state === 'onLadder' && w.lad && m.ladderUnderItem && m.ladderUnderItem(w.lad));
    if (human) { h.font = `900 ${Math.round(fs * 0.85)}px "Arial Black", Impact, sans-serif`; h.lineWidth = 4; h.strokeStyle = '#000'; const s2 = 'PRESS ANY BUTTON / TAP TO REACH FOR IT!'; h.strokeText(s2, Wd / 2, Hd * 0.2); h.fillStyle = '#ffd23c'; h.fillText(s2, Wd / 2, Hd * 0.2); }
    gr.forEach((w, k) => { const G = w.grab; const big = w.ctrl !== 'cpu'; const bw = Wd * (big ? 0.46 : 0.3), bh = fs * (big ? 1.1 : 0.7); const x = Wd / 2 - bw / 2, y = Hd * (big ? 0.62 : 0.66) - k * bh * 2.8;
      h.fillStyle = 'rgba(0,0,0,0.75)'; h.fillRect(x - 4, y - 4, bw + 8, bh + 8); h.fillStyle = '#2a3250'; h.fillRect(x, y, bw, bh);
      const z = G.zone; h.fillStyle = G.flash > 0 && G.hit === 'good' ? '#fff6b0' : '#ffd23c'; h.fillRect(x + bw * z.a, y, bw * z.w, bh); h.fillStyle = 'rgba(0,0,0,0.25)'; h.fillRect(x + bw * z.a, y + bh * 0.6, bw * z.w, bh * 0.4);
      const nx = x + bw * G.pos; h.fillStyle = G.flash > 0 && G.hit === 'miss' ? '#ff4040' : '#fff'; h.fillRect(nx - 2, y - 5, 4, bh + 10);
      for (let i = 0; i < GRIPS_N; i++) { h.fillStyle = i < G.grips ? '#ffd23c' : 'rgba(255,255,255,0.25)'; h.beginPath(); h.arc(x + bw + fs * 0.7 + i * fs * 0.75, y + bh / 2, fs * 0.28, 0, 7); h.fill(); }
      h.font = `900 ${Math.round(fs * (big ? 0.8 : 0.6))}px "Arial Black", Impact, sans-serif`; h.textAlign = 'center'; h.lineWidth = 3; h.strokeStyle = '#000'; const lab = (big ? 'TAP / PRESS IN THE GOLD! ' : '') + w.name.toUpperCase() + ` · GRIP ${G.grips}/${GRIPS_N}`; h.strokeText(lab, Wd / 2, y + bh + fs * 0.75); h.fillStyle = TEAM_COLORS[w.team] || '#fff'; h.fillText(lab, Wd / 2, y + bh + fs * 0.75);
      const wob = w.lad && w.lad.wobble || 0; if (wob > 0.2) { h.fillStyle = wob > 0.8 ? '#ff4040' : '#ff9a40'; h.fillText(wob > 0.8 ? 'LADDER TIPPING!' : 'LADDER SHAKING', Wd / 2, y - fs * 0.6); } }); }
  // crisp HUD on the high-res overlay canvas
  drawHud(dt) {
    const h = this.h, m = this.m, cv = this.hud; const Wd = cv.width, Hd = cv.height; h.clearRect(0, 0, Wd, Hd); const k = Wd / this.c.width, Z = this.ZM; const fs = Math.max(11, Math.round(Hd / 26));
    if (this.hdOn) drawHeads(this, h); // HD faces under the HUD text
    const toS = (x, y, z) => { const p = this.P(x, y, z); return { x: this.vx(p.x * Z + this.ox) * k, y: this.vy(p.y * Z + this.oy) * k }; }; // through the broadcast camera's zoom
    if (this.podHud) { const P0 = this.podHud; const vz = this.vz; for (const q of podiumBelts(P0.belt, this.vx(P0.x) * k, this.vy(P0.y) * k, P0.w * k * vz, (P0.h || P0.w * 0.42) * k * vz)) drawBeltLit(h, P0.belt, q.x, q.y, q.w, { maxH: q.w * 0.5, phase: shinePhase(undefined, 3.6, q.ph), light: 0.08, shine: 0.85 }); } // ringside podium belt (see drawPodium)
    this.drawTags(h, toS, fs);
    // entrance only: champions raise their belt (stage + corner) or carry it at shoulder height on the walk — never worn in the match
    // Phase 5 (owner 05:16): carried = slung over the shoulder (photo cut-out, tilted, resting behind the neck, bobbing with the stride); raised = held high above the head
    for (const w of m.all) if (w.beltRaise && (w.entBelt || (this.plate && this.plate.belt)) && !w.hidden) { const bt = beltThumb(w.entBelt || this.plate.belt, 96); const hs = (w.look.height || 185) / 185; const fc = w.face || 1;
      if (w.beltRaise) { const p = toS(w.x, w.y, (w.z || 0) + 68 * hs); const bw = 0.78 * DU_PER_M * Z * k, bh = bw * bt.height / bt.width; h.imageSmoothingEnabled = true; const eb = w.entBelt || this.plate.belt; if (drawBeltPhys(h, eb, 'raise:' + w.d.id + ':' + eb.id, p.x, p.y, bw, { mode: 'centre', phase: shinePhase(undefined, 2.2), shine: 0.9 })) { /* physics belt: held aloft by the plate, strap swinging */ } else if (photoBox(eb, bw)) drawBeltLit(h, eb, p.x, p.y, bw, { maxH: bh, phase: shinePhase(undefined, 2.2), shine: 0.9, shadow: false }); else h.drawImage(bt, p.x - bw / 2, p.y - bh / 2, bw, bh); continue; }
      /* carried over the shoulder: drawn in the world pass (drawBeltCarry), layered behind/over the body */ }
    if (this.plate && !this.nxtPlateHold) this.drawPlate(h, Wd, Hd, fs); // NXT Arena: held during the opening wide shot of the set
    else if (this.refIntro !== null && this.refIntro !== undefined && m.phase === 'fight') { this.refIntro += dt; if (this.refIntro < 4.2) this.drawRefPlate(h, Wd, Hd, fs, this.refIntro); else this.refIntro = null; } // match intro: who the referee is
    // popups
    h.textAlign = 'center'; h.textBaseline = 'middle';
    const pbox = this.prizeBox(toS); for (const t of m.texts) { const p = toS(t.x, t.y, t.z); h.globalAlpha = Math.min(1, t.life * 2); h.font = `900 italic ${Math.round(fs * 0.95)}px "Arial Black", Impact, system-ui, sans-serif`; if (pbox) this.dodgePrize(pbox, p, h.measureText(t.text).width / 2 + 4, fs * 0.6); h.lineWidth = Math.max(3, fs / 4); h.strokeStyle = '#000'; h.strokeText(t.text, p.x, p.y); h.fillStyle = t.c; h.fillText(t.text, p.x, p.y); }
    h.globalAlpha = 1;
    // ref count bubble
    const r = m.ref; if (r.sayT > 0 && r.say) { const p = toS(r.x, r.y, r.z + 58 * SPRITE_SCALE * (refLook(r).height || 185) / 185); h.font = `900 ${Math.round(fs * 1.6)}px "Arial Black", Impact, sans-serif`; h.lineWidth = 5; h.strokeStyle = '#000'; h.strokeText(r.say, p.x, p.y); h.fillStyle = '#fff'; h.fillText(r.say, p.x, p.y); }
    if (m.countout > 0.5 && m.rules.countout) { h.font = `900 ${Math.round(fs * 1.1)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#ffd23c'; h.strokeStyle = '#000'; h.lineWidth = 4; const s = 'COUNT ' + Math.floor(m.countout); h.strokeText(s, Wd / 2, Hd * 0.14); h.fillText(s, Wd / 2, Hd * 0.14); }
    // banners (critical / finisher flashes)
    for (const b of this.banners) { b.t += dt; const ht = 1.6 + (b.hold || 0); const a = b.t < 0.15 ? b.t / 0.15 : b.t > ht ? Math.max(0, 1 - (b.t - ht) / 0.4) : 1; h.globalAlpha = a; h.fillStyle = 'rgba(0,0,0,0.55)'; const y = Hd * (b.low ? 0.8 : 0.32); h.fillRect(0, y - fs * 1.4, Wd, fs * 2.8);
      h.fillStyle = b.c; const sx = (1 - Math.min(1, b.t * 5)) * Wd * 0.3; this.fitBanner(h, b, Wd, fs); h.font = b.font;
      if (b.lines.length > 1) { const lh = b.size * 1.05; b.lines.forEach((ln, i) => h.fillText(ln, Wd / 2 + sx, y + (i - (b.lines.length - 1) / 2) * lh)); } else h.fillText(b.text, Wd / 2 + sx, y); }
    h.globalAlpha = 1; this.banners = this.banners.filter(b => b.t < 2.1 + (b.hold || 0));
    // names (FPWW-style minimal HUD) + optional bars
    const teams = this.plate ? [] : m.teams; const pad = fs * 0.8;
    const multi = teams.length > 2; const cols = [[], []]; if (multi) m.all.filter(w => !w.out && !w.hidden && w.state !== 'waiting').forEach((w, i) => cols[i % 2].push(w)); // 3+ sides: everyone still in, split left/right in side colours
    (multi ? cols : teams).forEach((tm, ti) => { const ws = multi ? tm : tm.filter(w => (w.legal || m.tornado) && w.state !== 'waiting'); ws.slice(0, 3).forEach((w, j) => { const left = ti === 0; const x = left ? pad : Wd - pad; const y = Hd - pad - j * fs * (this.opts.bars ? 2.6 : 1.6);
      h.textAlign = left ? 'left' : 'right'; h.font = `900 italic ${fs}px "Arial Black", Impact, sans-serif`; h.lineWidth = 4; h.strokeStyle = '#000'; const nm = w.name.toUpperCase(); h.strokeText(nm, x, y); h.fillStyle = w.special > 0 && Math.floor(m.time * 6) % 2 ? '#ffd23c' : multi ? TEAM_COLORS[w.team % TEAM_COLORS.length] : ti === 0 ? '#ff6b6b' : '#6bb5ff'; h.fillText(nm, x, y);
      if (w.special > 0) { h.font = `900 ${Math.round(fs * 0.7)}px "Arial Black", sans-serif`; h.fillStyle = '#ffd23c'; const tw = h.measureText(nm).width; h.textAlign = left ? 'left' : 'right'; h.strokeText('SPECIAL', left ? x : x, y - fs * 0.95); h.fillText('SPECIAL', x, y - fs * 0.95); }
      if (this.opts.bars) { const bw = Wd * 0.22, bx = left ? x : x - bw, by = y + fs * 0.55; const bar = (v, c, o) => { h.fillStyle = 'rgba(0,0,0,0.6)'; h.fillRect(bx, by + o, bw, fs * 0.28); h.fillStyle = c; h.fillRect(left ? bx : bx + bw * (1 - v), by + o, bw * v, fs * 0.28); };
        bar(1 - w.dmgRatio(), '#e04848', 0); bar(w.stam / 100, '#48a0e0', fs * 0.34); bar(Math.min(1, w.spirit / 100), '#ffd23c', fs * 0.68); } }); });
    h.textAlign = 'center';
    // clock
    if (m.cfg.rules.timeLimit || true) { const c = Math.floor(m.clock); const s = `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; h.font = `900 ${Math.round(fs * 0.9)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#fff'; h.strokeStyle = '#000'; h.lineWidth = 3; h.strokeText(s, Wd / 2, pad * 1.1); h.fillText(s, Wd / 2, pad * 1.1); }
    this.drawGrab(h, Wd, Hd, fs, toS);
    // Phase 5: crowd heat meter (fills with big moves, near-falls, dives; a hot crowd charges SPECIAL faster) under the clock
    if (!this.plate) { const hw = Wd * 0.12, hx = Wd / 2 - hw / 2, hy = pad * 1.1 + fs * 0.55, hv = clamp(m.heat || 0, 0, 1); h.fillStyle = 'rgba(0,0,0,0.55)'; h.fillRect(hx - 2, hy - 2, hw + 4, fs * 0.3 + 4); h.fillStyle = hv > 0.75 ? '#ff5a3c' : hv > 0.45 ? '#ffb43c' : '#8aa0c0'; h.fillRect(hx, hy, hw * hv, fs * 0.3);
      h.font = `800 ${Math.round(fs * 0.42)}px system-ui, sans-serif`; h.fillStyle = '#fff'; h.textAlign = 'center'; h.fillText('CROWD', Wd / 2, hy + fs * 0.62); }
    // Phase 5: lock-up timing meter for human players — press when the needle crosses the gold (sweet spot = PERFECT)
    for (const L of m.lockups) { if (L.a.ctrl === 'cpu' && L.b.ctrl === 'cpu') continue; const hw0 = L.a.ctrl !== 'cpu' ? L.a : L.b; const p = toS((L.a.x + L.b.x) / 2, (L.a.y + L.b.y) / 2, (L.a.z || 0) + 78); const bw = fs * 6, bh = fs * 0.45, x0 = p.x - bw / 2, y0 = p.y;
      const T = 0.85, X = t => x0 + bw * Math.min(1, t / T); h.fillStyle = 'rgba(0,0,0,0.7)'; h.fillRect(x0 - 3, y0 - 3, bw + 6, bh + 6); h.fillStyle = '#3a4260'; h.fillRect(x0, y0, bw, bh); h.fillStyle = '#7a8cff'; h.fillRect(X(0.1), y0, X(0.42) - X(0.1), bh); h.fillStyle = '#ffd23c'; h.fillRect(X(0.165), y0, X(0.275) - X(0.165), bh);
      const early = (L.early.a && hw0 === L.a) || (L.early.b && hw0 === L.b); h.fillStyle = early ? '#ff4040' : '#fff'; h.fillRect(X(L.t) - 2, y0 - 4, 4, bh + 8); }
    if (m.rm) drawRumbleHud(this, h, Wd, Hd, fs, dt); // Royal Rumble: entrant countdown clock, entrance number, all-in card
    if (m.ry) drawRoyalHud(this, h, Wd, Hd, fs, toS); // battle royal: left counter, elimination feed, skin-the-cat meter
    if (m.pj) drawPunjabiHud(this, h, Wd, Hd, fs, toS); // Punjabi Prison: door countdowns, door strip, USE hint
    // WarCage: next-entrant countdown
    if (m.ch && m.ch.queue.length) { const C = m.ch, p = C.pods[C.queue[0]]; const t = Math.max(0, Math.ceil(C.next)); const cd = C.cd; const s2 = cd ? `POD ${p.id + 1} OPENS IN ${t}` : `NEXT POD IN ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; h.font = `900 ${Math.round(fs * (cd ? 1.15 : 0.8))}px "Arial Black", Impact, sans-serif`; h.lineWidth = 3; h.strokeStyle = '#000'; h.strokeText(s2, Wd / 2, pad * (cd ? 3 : 2.4)); h.fillStyle = cd ? (Math.floor(m.time * 7) % 2 ? '#ffd23c' : '#fff') : '#c9ccd4'; h.fillText(s2, Wd / 2, pad * (cd ? 3 : 2.4)); }
    if (m.wg && m.wg.stag && m.wg.queue.length) { const t = Math.max(0, Math.ceil(m.wg.next)); const nx = m.wg.queue[0]; const s2 = `NEXT IN ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} · ${nx.name.toUpperCase()}`; h.font = `900 ${Math.round(fs * 0.8)}px "Arial Black", Impact, sans-serif`; h.lineWidth = 3; h.strokeStyle = '#000'; h.strokeText(s2, Wd / 2, pad * 2.4); h.fillStyle = TEAM_COLORS[nx.team] || '#fff'; h.fillText(s2, Wd / 2, pad * 2.4); }
    else if (m.wg && !m.beyond && m.beyondT > 0) { }
    // pin / submission meters
    if (m.pins) { const P = m.pins; const v = clamp(P.meter / P.need, 0, 1); const bw = Wd * 0.3; h.fillStyle = 'rgba(0,0,0,0.6)'; h.fillRect(Wd / 2 - bw / 2, Hd * 0.82, bw, fs * 0.5); h.fillStyle = '#fff'; h.fillRect(Wd / 2 - bw / 2, Hd * 0.82, bw * v, fs * 0.5); if (P.def.ctrl !== 'cpu') { h.font = `900 ${Math.round(fs * 0.8)}px "Arial Black", sans-serif`; h.fillStyle = '#ffd23c'; h.fillText('MASH TO KICK OUT!', Wd / 2, Hd * 0.78); } }
    if (m.subs) { const S = m.subs; const v = clamp(S.meter / 100, 0, 1); const bw = Wd * 0.3; h.fillStyle = 'rgba(0,0,0,0.6)'; h.fillRect(Wd / 2 - bw / 2, Hd * 0.82, bw, fs * 0.5); h.fillStyle = '#ffd23c'; h.fillRect(Wd / 2 - bw / 2, Hd * 0.82, bw * v, fs * 0.5); h.font = `900 ${Math.round(fs * 0.8)}px "Arial Black", sans-serif`; h.fillStyle = '#fff'; h.fillText(S.def.ctrl !== 'cpu' ? 'MASH TO ESCAPE · HOLD TOWARD THE ROPES' : S.att.ctrl !== 'cpu' ? 'MASH TO CRANK IT!' : '', Wd / 2, Hd * 0.78); }
  }
}
