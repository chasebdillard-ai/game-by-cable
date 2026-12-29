// Short wrestler entrances (~4–6 s per side): stage pose with lighting colour + pyro/smoke, walk/strut/run down
// the ramp, step up to the apron, through the ropes and a pose in the corner (belt raised for champions).
// Tag teams enter together. Any button / tap skips. Global toggle in Options, per-match toggle in Exhibition.
// The match engine is paused while this runs; we only move wrestler positions/poses and drive the renderer.
import { RING_Z } from '../engine/ring.js';
import { getPose, walkPose, breathe } from '../render/sprite.js';
import { sfx, playTheme } from '../audio/audio.js';
export const ENTRANCE_STYLES = [['walk', 'Walk'], ['strut', 'Strut'], ['run', 'Run'], ['slow', 'Slow & menacing']];
export const ENTRANCE_POSES = [['taunt1', 'Arms raised'], ['taunt2', 'Flex'], ['taunt3', 'Point'], ['celebrate', 'Victory']];
export const PYRO = [['none', 'None'], ['sparks', 'Pyro burst'], ['smoke', 'Smoke'], ['both', 'Pyro + smoke']];
export { defaultEntrance } from '../data/data.js';
const SPEED = { walk: 3.2, strut: 2.5, run: 6.2, slow: 1.9 };
const lerp = (a, b, k) => a + (b - a) * k;
export class Entrance {
  constructor(play, opts = {}) {
    this.play = play; this.m = play.m; this.r = play.r; this.t = 0; this.done = false; this.opts = opts;
    const m = this.m, R = m.ring;
    this.savedEvents = m.events.splice(0); // bell + FIGHT! banner wait until the entrances finish
    this.final = m.all.map(w => ({ w, x: w.x, y: w.y, dir: w.dir, state: w.state, face: w.face }));
    // order: challengers first, champions last; otherwise blue corner first
    const champTeam = opts.champTeam ?? -1; const order = champTeam === 0 ? [1, 0] : champTeam === 1 ? [0, 1] : [1, 0];
    this.groups = order.map(ti => ({ team: ti, ws: m.teams[ti] })).filter(gp => gp.ws.length);
    this.gi = 0; this.gt = 0; m.all.forEach(w => { w.hidden = true; });
    const s = this.r.stageGeo || { x: -13.5, y: -13.5 }; const v = R.verts[0]; const L = Math.hypot(v.x, v.y);
    this.path = { stage: { x: s.x + 1.7, y: s.y + 1.7, z: 10 }, rampTop: { x: s.x + 2.4, y: s.y + 2.4, z: 10 }, rampEnd: { x: v.x - 4.6, y: v.y - 4.6, z: 4 }, floor: { x: v.x * (1 + 1.7 / L), y: v.y * (1 + 1.7 / L), z: 0 }, apron: { x: v.x * (1 + 0.55 / L), y: v.y * (1 + 0.55 / L), z: RING_Z }, inside: R.cornerInside(0, 1.4) };
    this.startGroup();
  }
  startGroup() {
    const gp = this.groups[this.gi]; if (!gp) return this.finish(); this.gt = 0; const lead = gp.ws[0].d; const e = Object.assign({ style: 'walk', pose: 'taunt1', light: '#ffd23c', pyro: 'none' }, lead.entrance || {});
    gp.e = e; gp.speed = SPEED[e.style] || 3.2; gp.ws.forEach((w, k) => { w.hidden = false; w.state = 'entering'; w.entOff = (k - (gp.ws.length - 1) / 2) * 0.9; this.place(w, this.path.stage, 0); w.pose = getPose(e.pose); });
    this.r.tint = { c: e.light || '#ffd23c', a: 0.16 }; this.r.spot = { x: this.path.stage.x, y: this.path.stage.y, z: 10, c: e.light || '#ffd23c' };
    const champ = this.opts.belt && gp.team === this.opts.champTeam;
    this.r.plate = { names: gp.ws.map(w => w.name), nick: gp.ws.length === 1 ? (lead.nick || '') : '', promo: this.opts.promoName ? this.opts.promoName(lead.promo) : '', color: gp.team ? '#3d9bff' : '#ff4b4b', belt: champ ? this.opts.belt : null, t: 0 };
    playTheme(e.theme || lead.music || 'Neon Rush'); sfx(lead.align === 'heel' ? 'boo' : 'pop', 0.9);
    // legs of the walk, in world units: stage pose 1.1 s, then ramp → floor → apron → inside → own corner spot
    const P = this.path; gp.legs = [[P.stage, P.rampTop], [P.rampTop, P.rampEnd], [P.rampEnd, P.floor], [P.floor, P.apron, 'climb'], [P.apron, { x: P.inside.x, y: P.inside.y, z: RING_Z }, 'through']];
    gp.pyroDone = false;
  }
  place(w, p, side) { const nx = 0.7071, ny = -0.7071; w.x = p.x + nx * (w.entOff || 0); w.y = p.y + ny * (w.entOff || 0); w.z = p.z ?? 0; }
  update(dt) {
    if (this.done) return; this.t += dt; this.gt += dt; const gp = this.groups[this.gi]; const e = gp.e; this.r.plate && (this.r.plate.t += dt);
    if (this.gt < 1.1) { gp.ws.forEach(w => { w.pose = breathe(getPose(e.pose), this.t); w.face = 1; }); if (!gp.pyroDone && this.gt > 0.25) { gp.pyroDone = true; const s = this.path.stage; if (e.pyro === 'sparks' || e.pyro === 'both') { this.r.pyro(s.x - 1.2, s.y + 1.2, 12, e.light); this.r.pyro(s.x + 1.2, s.y - 1.2, 12, e.light); sfx('special', 0.6); } if (e.pyro === 'smoke' || e.pyro === 'both') this.r.pyro(s.x, s.y, 8, '#cfd4dc', 'smoke'); } return; }
    // walk legs
    let tt = (this.gt - 1.1) * gp.speed; let k = 0; for (; k < gp.legs.length; k++) { const [a, b, how] = gp.legs[k]; const len = Math.hypot(b.x - a.x, b.y - a.y) * (how === 'climb' ? 3 : how === 'through' ? 2 : 1); if (tt < len) break; tt -= len; }
    if (k >= gp.legs.length) { // final pose in the corner, then next group
      const ft = tt / gp.speed; gp.ws.forEach(w => { const f = this.final.find(q => q.w === w); w.x = lerp(w.x, f.x, Math.min(1, dt * 4)); w.y = lerp(w.y, f.y, Math.min(1, dt * 4)); w.z = RING_Z; w.face = f.x - f.y < 0 ? 1 : -1; w.pose = breathe(getPose(e.pose === 'celebrate' ? 'celebrate' : 'taunt1'), this.t); w.beltRaise = !!this.r.plate?.belt; });
      this.r.spot = null; this.r.tint = { c: e.light, a: Math.max(0, 0.16 - ft * 0.12) };
      if (ft > 1.3) { gp.ws.forEach(w => { const f = this.final.find(q => q.w === w); w.x = f.x; w.y = f.y; w.beltRaise = false; w.pose = getPose('stance'); }); this.gi++; if (this.gi >= this.groups.length) this.finish(); else this.startGroup(); }
      return; }
    const [a, b, how] = gp.legs[k]; const len = Math.hypot(b.x - a.x, b.y - a.y) * (how === 'climb' ? 3 : how === 'through' ? 2 : 1); const u = Math.min(1, tt / Math.max(0.001, len));
    gp.ws.forEach(w => { const p = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: how === 'climb' ? lerp(a.z, b.z, Math.min(1, u * 1.6)) : lerp(a.z ?? 0, b.z ?? 0, u) }; this.place(w, p);
      const sx = (b.x - b.y) - (a.x - a.y); w.face = sx >= 0 ? 1 : -1; w.walkPh = (w.walkPh || 0) + dt * (gp.e.style === 'run' ? 14 : gp.e.style === 'slow' ? 5 : 8);
      w.pose = how === 'climb' ? getPose(u < 0.6 ? 'climb' : 'stance') : how === 'through' ? getPose(u < 0.5 ? 'crouch' : 'stance') : walkPose(w.walkPh, gp.e.style === 'run' ? 1 : 0, gp.e.style === 'strut' ? 'stance' : 'idle'); });
    this.r.spot = { x: gp.ws[0].x, y: gp.ws[0].y, z: gp.ws[0].z, c: e.light || '#ffd23c' };
  }
  skip() { if (!this.done) this.finish(); }
  finish() {
    this.done = true; const m = this.m; for (const f of this.final) { const w = f.w; w.hidden = false; w.x = f.x; w.y = f.y; w.dir = f.dir; w.face = f.face; w.z = w.surf; w.beltRaise = false; w.state = f.state === 'entering' ? 'stand' : f.state; w.t = 0; w.pose = getPose(f.state === 'apron' ? 'apron' : 'stance'); }
    this.r.tint = null; this.r.spot = null; this.r.plate = null; m.events.push(...this.savedEvents); this.onDone && this.onDone();
  }
}
