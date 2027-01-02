// Short wrestler entrances (~4–6 s per side): stage pose with lighting colour + pyro/smoke, walk/strut/run down
// the ramp, step up to the apron, through the ropes and a pose in the corner (belt raised for champions).
// Tag teams enter together. Any button / tap skips. Global toggle in Options, per-match toggle in Exhibition.
// The match engine is paused while this runs; we only move wrestler positions/poses and drive the renderer.
import { RING_Z } from '../engine/ring.js';
import { getPose, walkPose, breathe } from '../render/sprite.js';
import { sfx, playTheme, themeHitAt } from '../audio/audio.js';
import { anim } from '../data/moves.js';
import { sample } from '../engine/frames.js';
// Signature entrances (One More Run, 2026-12-29): a wrestler's `entrance` may carry
//   look:  partial look worn only for the walk (robe, leather jacket + shades …), taken off once the corner pose ends
//   beats: [{ at: 'stage' | 'corner', taunt: <taunt move id> | pose: <pose>, say: 'text', fx: 'shades' | 'micdrop' | 'sparks' | 'pyro' | 'shirttoss' | 'shirtrip' | 'buckle' | 'buckleDown' }]
//          each beat holds ~1.4 s (stage beats before the walk, corner beats after it); `say` pops above the wrestler
// Ringside managers (Match.managers) walk out with their team and peel off to their floor spot.
const BEAT = 1.4;
function mergeLook(base, over) { const o = Object.assign({}, base); for (const k in over) o[k] = over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) ? Object.assign({}, base[k], over[k]) : over[k]; return o; }
export const ENTRANCE_STYLES = [['walk', 'Walk'], ['strut', 'Strut'], ['run', 'Run'], ['slow', 'Slow & menacing']];
export const ENTRANCE_POSES = [['taunt1', 'Arms raised'], ['taunt2', 'Flex'], ['taunt3', 'Point'], ['celebrate', 'Victory'], ['cupEar', 'Cup the ear'], ['beltPose', 'Belt gesture']];
export const PYRO = [['none', 'None'], ['sparks', 'Pyro burst'], ['smoke', 'Smoke'], ['both', 'Pyro + smoke']];
export { defaultEntrance } from '../data/data.js';
const SPEED = { walk: 3.2, strut: 2.5, run: 6.2, slow: 1.9 };
const lerp = (a, b, k) => a + (b - a) * k;
export class Entrance {
  constructor(play, opts = {}) {
    this.play = play; this.m = play.m; this.r = play.r; this.t = 0; this.done = false; this.opts = opts;
    const m = this.m, R = m.ring;
    this.savedEvents = m.events.splice(0); // bell + FIGHT! banner wait until the entrances finish
    this.final = m.all.map(w => ({ w, x: w.x, y: w.y, dir: w.dir, state: w.state, face: w.face, hidden: !!w.hidden })); // hidden = waiting backstage (Royal Rumble entrants #3+) — kept hidden after the entrances
    // order: challengers first, champions last; otherwise blue corner first
    const champTeam = opts.champTeam ?? -1; const order = champTeam === 0 ? [1, 0] : champTeam === 1 ? [0, 1] : [1, 0];
    this.groups = order.map(ti => ({ team: ti, ws: m.teams[ti] })).filter(gp => gp.ws.length);
    if (m.rm) this.groups = m.rm.order.slice(0, 2).map(w => ({ team: w.team, ws: [w] })); // Royal Rumble: #1 then #2 come out before the bell; everyone else comes out on the clock
    this.gi = 0; this.gt = 0; m.all.forEach(w => { w.hidden = true; }); (m.managers || []).forEach(mg => { mg.hidden = true; });
    const s = this.r.stageGeo || { x: -13.5, y: -13.5 }; const v = R.verts[0]; const L = Math.hypot(v.x, v.y);
    this.path = { stage: { x: s.x + 1.7, y: s.y + 1.7, z: 10 }, rampTop: { x: s.x + 2.4, y: s.y + 2.4, z: 10 }, rampEnd: { x: v.x - 4.6, y: v.y - 4.6, z: 4 }, floor: { x: v.x * (1 + 1.7 / L), y: v.y * (1 + 1.7 / L), z: 0 }, apron: { x: v.x * (1 + 0.55 / L), y: v.y * (1 + 0.55 / L), z: RING_Z }, inside: R.cornerInside(0, 1.4) };
    this.startGroup();
  }
  startGroup() {
    const gp = this.groups[this.gi]; if (!gp) return this.finish(); this.gt = 0; const lead = gp.ws[0].d; const e = Object.assign({ style: 'walk', pose: 'taunt1', light: '#ffd23c', pyro: 'none' }, lead.entrance || {});
    gp.e = e; gp.speed = SPEED[e.style] || 3.2; gp.ws.forEach((w, k) => { w.hidden = false; w.state = 'entering'; w.entOff = (k - (gp.ws.length - 1) / 2) * 0.9; this.place(w, this.path.stage, 0); w.pose = getPose(e.pose);
      const wl = w.d.entrance && w.d.entrance.look; if (wl) { w._ringLook = w._ringLook || w.look; w.look = mergeLook(w._ringLook, wl); } });
    gp.mgrs = (this.m.managers || []).filter(mg => mg.team === gp.team); gp.mgrs.forEach((mg, k) => { mg.hidden = false; mg.entOff = (gp.ws.length + k) * 0.9 - (gp.ws.length - 1) / 2 * 0.9; this.place(mg, this.path.stage); mg.pose = getPose('stance'); mg.face = 1; });
    gp.stageBeats = (e.beats || []).filter(b => b.at === 'stage'); gp.cornerBeats = (e.beats || []).filter(b => b.at === 'corner'); gp.stageT = 1.1 + gp.stageBeats.length * BEAT; gp.fired = new Set();
    gp.tintA = (this.r.light ? 0.07 : 0.16) * (e.dark ? 2.6 : 1); // e.dark: the house goes dark and the colour wash is heavier (Sin Cara 2011: blue)
    this.r.tint = { c: e.light || '#ffd23c', a: gp.tintA }; /* with the arena light pass the house is already dark: a lighter wash keeps the wrestler readable */ this.r.spot = { x: this.path.stage.x, y: this.path.stage.y, z: 10, c: e.light || '#ffd23c' };
    const champ = this.opts.belt && gp.team === this.opts.champTeam;
    // champions carry their belt down to the ring and raise it on the stage and in the corner (title match: the title on the line;
    // otherwise the first title they hold). It comes off at the bell — the belt is never worn in the match (owner 2026-12-29).
    gp.ws.forEach(w => { w.entBelt = champ && (this.opts.belt.holders || []).includes(w.d.id) ? this.opts.belt : (!this.opts.belt && this.opts.beltOf ? this.opts.beltOf(w.d.id) : null); });
    this.r.plate = { names: gp.ws.map(w => w.name), nick: gp.ws.length === 1 ? (lead.nick || '') : '', promo: this.opts.promoName ? this.opts.promoName(lead.promo) : '', color: gp.team ? '#3d9bff' : '#ff4b4b', belt: champ ? this.opts.belt : (gp.ws.find(w => w.entBelt) || {}).entBelt || null, t: 0 };
    const theme = e.theme || lead.music || 'Neon Rush'; playTheme(theme);
    // a recorded theme's stop-start hit (audio/music/tracks.js hitAt) fires the stage pyro on the beat; the stage pose holds until just after it
    const hit = themeHitAt(theme); gp.hitAt = hit && hit <= 3.2 ? hit : 0.25; gp.s0 = Math.max(1.1, gp.hitAt + 0.45); gp.stageT += gp.s0 - 1.1; sfx(lead.align === 'heel' ? 'boo' : 'pop', 0.9);
    // legs of the walk, in world units: stage pose 1.1 s, then ramp → floor → apron → inside → own corner spot
    // Phase 5: a real walk — strides matched to the ground covered, a pause at the foot of the ramp to play to the crowd, step up onto the apron, duck through the ropes
    const P = this.path; const mid = { x: lerp(P.rampTop.x, P.rampEnd.x, 0.55), y: lerp(P.rampTop.y, P.rampEnd.y, 0.55), z: lerp(P.rampTop.z, P.rampEnd.z, 0.55) };
    gp.legs = [[P.stage, P.rampTop], [P.rampTop, mid], [mid, mid, 'pose'], [mid, P.rampEnd], [P.rampEnd, P.floor], [P.floor, P.apron, 'climb'], [P.apron, { x: P.inside.x, y: P.inside.y, z: RING_Z }, 'through']];
    if (e.ringIn === 'trampoline') { // Sin Cara 2011: runs at a mini-trampoline at ringside and springs over the top rope with a somersault, instead of climbing in
      gp.legs.splice(5, 2, [P.floor, { x: P.inside.x, y: P.inside.y, z: RING_Z }, 'flip']); this.r.sparks = this.r.sparks.filter(q => q.kind !== 'tramp'); this.r.sparks.push({ kind: 'tramp', x: P.floor.x, y: P.floor.y, z: 0, t: 0, life: 600 }); }
    gp.pyroDone = false;
    // his own graphic on the stage screen (render/tron.js; spec in data/presentation.js entrance.tron, else a name card in his light colour)
    this.r.tron = Object.assign({ text: gp.ws.map(w => w.name.replace(/\s+['’]\d{2}$/, '')).join(' & '), light: e.light || '#ffd23c', motif: 'pulse' }, e.tron || {}, { t: 0, hit: gp.hitAt });
    this.r.entFocus = { x: this.path.stage.x, y: this.path.stage.y, z: 10, up: 44 };
  }
  /** entrance camera: on the entrant, framed high on the stage (the tron in shot), settling to the normal framing as he reaches the ring */
  focus(gp) { const w = gp.ws[0]; if (!w) return; const k = Math.max(0, Math.min(1, (w.x - this.path.stage.x) / ((this.path.floor.x - this.path.stage.x) || 1))); this.r.entFocus = { x: w.x, y: w.y, z: w.z || 0, up: 44 * (1 - k) + 18 * k }; if (this.r.tron) this.r.tron.t = this.gt; }
  place(w, p, side) { const nx = 0.7071, ny = -0.7071; w.x = p.x + nx * (w.entOff || 0); w.y = p.y + ny * (w.entOff || 0); w.z = p.z ?? 0; }
  update(dt) {
    if (this.done) return; this.t += dt; this.gt += dt; const gp = this.groups[this.gi]; const e = gp.e; this.r.plate && (this.r.plate.t += dt); this.focus(gp);
    for (const tx of this.m.texts) tx.life -= dt; this.m.texts = this.m.texts.filter(tx => tx.life > 0);
    if (this.gt >= gp.s0 && this.gt < gp.stageT) { const i = Math.floor((this.gt - gp.s0) / BEAT), bt = (this.gt - gp.s0) - i * BEAT, b = gp.stageBeats[i]; this.beat(gp, b, 'stage' + i, bt); gp.mgrs.forEach(mg => { mg.pose = breathe(getPose('stance'), this.t); }); return; }
    if (this.gt < gp.s0) { gp.ws.forEach(w => { w.pose = breathe(getPose(w.entBelt ? 'taunt1' : e.pose), this.t); w.face = 1; w.beltRaise = !!w.entBelt; w.beltCarry = false; }); gp.mgrs.forEach(mg => { mg.pose = breathe(getPose('stance'), this.t); }); if (!gp.pyroDone && this.gt > gp.hitAt) { gp.pyroDone = true; const s = this.path.stage; if (e.pyro === 'sparks' || e.pyro === 'both') { this.r.pyro(s.x - 1.2, s.y + 1.2, 12, e.light); this.r.pyro(s.x + 1.2, s.y - 1.2, 12, e.light); sfx(e.pyro === 'both' ? 'pyro' : 'sparks', 0.8); } if (e.pyro === 'smoke' || e.pyro === 'both') this.r.pyro(s.x, s.y, 8, '#cfd4dc', 'smoke'); } return; }
    // walk legs
    let tt = (this.gt - gp.stageT) * gp.speed; let k = 0; for (; k < gp.legs.length; k++) { const [a, b, how] = gp.legs[k]; const len = how === 'pose' ? (gp.e.style === 'run' ? 0 : 1.0) * gp.speed : Math.hypot(b.x - a.x, b.y - a.y) * (how === 'climb' ? 3 : how === 'through' ? 2 : how === 'flip' ? 1.6 : 1); if (tt < len) break; tt -= len; }
    if (k >= gp.legs.length) { // final pose in the corner, then next group
      const ft = tt / gp.speed; this.mgrsHome(gp, dt); const nb = gp.cornerBeats.length; if (nb && ft > 0.3 && ft < 0.3 + nb * BEAT) { const i = Math.floor((ft - 0.3) / BEAT); gp.ws.forEach(w => { w.x = lerp(w.x, this.final.find(q => q.w === w).x, Math.min(1, dt * 4)); w.y = lerp(w.y, this.final.find(q => q.w === w).y, Math.min(1, dt * 4)); w.z = RING_Z; }); this.beat(gp, gp.cornerBeats[i], 'corner' + i, ft - 0.3 - i * BEAT); return; }
      gp.ws.forEach(w => { const f = this.final.find(q => q.w === w); w.x = lerp(w.x, f.x, Math.min(1, dt * 4)); w.y = lerp(w.y, f.y, Math.min(1, dt * 4)); w.z = RING_Z; w.face = f.x - f.y < 0 ? 1 : -1; w.pose = breathe(getPose(w.entBelt ? 'taunt1' : e.pose), this.t); w.beltRaise = !!w.entBelt; w.beltCarry = false; });
      this.r.spot = null; this.r.tint = { c: e.light, a: Math.max(0, (gp.tintA || (this.r.light ? 0.07 : 0.16)) - ft * 0.12 * (e.dark ? 2.6 : 1)) };
      if (ft > 1.3 + nb * BEAT) { gp.ws.forEach(w => { const f = this.final.find(q => q.w === w); w.x = f.x; w.y = f.y; w.beltRaise = false; w.beltCarry = false; w.entBelt = null; w.pose = getPose('stance'); if (w._ringLook) { w.look = w._ringLook; w._ringLook = null; } }); gp.mgrs.forEach(mg => { mg.x = mg.home.x; mg.y = mg.home.y; mg.pose = getPose('stance'); }); this.gi++; if (this.gi >= this.groups.length) this.finish(); else this.startGroup(); }
      return; }
    const [a, b, how] = gp.legs[k]; const len = how === 'pose' ? gp.speed : Math.hypot(b.x - a.x, b.y - a.y) * (how === 'climb' ? 3 : how === 'through' ? 2 : how === 'flip' ? 1.6 : 1); const u = Math.min(1, tt / Math.max(0.001, len));
    const run = gp.e.style === 'run'; const stride = run ? 2.9 : gp.e.style === 'strut' ? 4.0 : gp.e.style === 'slow' ? 3.6 : 4.4; // phase per world unit walked: feet plant where the body goes (no sliding)
    gp.ws.forEach(w => { const p = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: how === 'climb' ? lerp(a.z, b.z, Math.min(1, u * 1.6)) + Math.abs(Math.sin(u * Math.PI * 3)) * 2.5 * (u < 0.62 ? 1 : 0) : lerp(a.z ?? 0, b.z ?? 0, u) }; this.place(w, p);
      w.beltRaise = false; w.beltCarry = !!w.entBelt && how !== 'climb' && how !== 'through'; const sx = (b.x - b.y) - (a.x - a.y); if (how !== 'pose') w.face = sx >= 0 ? 1 : -1;
      if (how === 'pose') { const bt = Math.min(1, u * 3); w.pose = breathe(getPose(w.entBelt ? 'taunt1' : gp.e.pose === 'taunt1' ? 'taunt3' : gp.e.pose), this.t); if (w.entBelt) { w.beltCarry = false; w.beltRaise = bt > 0.2 && u < 0.9; } return; }
      if (how === 'flip') { let z, pose; // plant on the trampoline (knees bend), airborne somersault over the top rope, land in a crouch
        if (u < 0.22) { z = 0; this.place(w, a); pose = getPose({ $: 'squat', y: 14 - 5 * Math.sin(u / 0.22 * Math.PI) }); }
        else if (u < 0.88) { const k = (u - 0.22) / 0.66; z = lerp(0, RING_Z, k) + Math.sin(k * Math.PI) * 46; this.place(w, { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }); pose = getPose({ $: 'tuck', r: 360 * k }); }
        else { z = RING_Z; this.place(w, b); pose = getPose('squat'); }
        w.z = z; w.pose = pose; if (u > 0.2 && !gp.fired.has('flip')) { gp.fired.add('flip'); sfx('whoosh', 0.7); } return; }
      w.walkPh = (w.walkPh || 0) + gp.speed * dt * stride;
      let pose = how === 'climb' ? getPose(u < 0.6 ? (Math.floor(u * 6) % 2 ? 'climb' : 'ropeStep') : 'stance') : how === 'through' ? getPose(u < 0.5 ? { $: 'crouch', t: 50 } : u < 0.75 ? 'getup2' : 'stance') : walkPose(w.walkPh, run ? 1 : 0, gp.e.style === 'strut' ? 'stance' : 'idle');
      if (gp.e.style === 'strut' && !how) { pose.t -= 8; pose.n -= 6; pose.bs += 20; } if (gp.e.style === 'slow' && !how) { pose.t += 6; pose.n += 8; pose.fs *= 0.5; pose.bs *= 0.5; }
      if (w.beltCarry) { pose.bs = 165; pose.be = -150; } /* back hand up at the shoulder, holding the strap */ w.pose = pose; });
    if (k < 5) gp.mgrs.forEach(mg => { const p = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z ?? 0, b.z ?? 0, u) }; this.place(mg, p); mg.face = gp.ws[0].face; mg.ph = (mg.ph || 0) + dt * (gp.e.style === 'strut' ? 6 : 8); mg.pose = walkPose(mg.ph, 0, gp.e.style === 'strut' ? 'stance' : 'idle'); }); else this.mgrsHome(gp, dt);
    this.r.spot = { x: gp.ws[0].x, y: gp.ws[0].y, z: gp.ws[0].z, c: e.light || '#ffd23c' };
  }
  /** managers peel off at the floor and walk to their ringside spot by the team's corner */
  mgrsHome(gp, dt) { for (const mg of gp.mgrs) { const dx = mg.home.x - mg.x, dy = mg.home.y - mg.y, d = Math.hypot(dx, dy); mg.z = 0; if (d > 0.08) { const sp = Math.min(d, dt * 2.4); mg.x += dx / d * sp; mg.y += dy / d * sp; mg.face = (dx - dy) >= 0 ? 1 : -1; mg.ph = (mg.ph || 0) + dt * 8; mg.pose = walkPose(mg.ph, 0); } else mg.pose = breathe(getPose('stance'), this.t); } }
  /** one signature beat: taunt/pose for BEAT seconds, a line of text, an effect (shades to a fan, mic from the ceiling, sparks) */
  beat(gp, b, key, bt) { if (!b) return; const lead = gp.ws[0]; const first = !gp.fired.has(key); if (first) gp.fired.add(key);
    const a = b.taunt ? anim(b.taunt) : null; gp.ws.forEach(w => { w.pose = a && a.frames ? sample(a.frames, Math.min(bt, a.dur - 0.01)).a : breathe(getPose(b.pose || gp.e.pose), this.t); if (typeof w.pose === 'string' || (w.pose && w.pose.$)) w.pose = getPose(w.pose); if (b.taunt) w.entTaunt = performance.now(); }); // entTaunt: HD-face taunt expression while the beat plays
    if (first && b.say) this.m.pop(lead, b.say, '#ffd23c');
    if (b.fx === 'buckle' || b.fx === 'buckleDown') { // up onto the top turnbuckle of his corner, sit on it arms spread to the crowd ('buckle'), then hop down ('buckleDown') — Cody Rhodes
      const R = this.m.ring, up = b.fx === 'buckle', k = up ? Math.min(1, bt / 0.5) : 1 - Math.max(0, Math.min(1, (bt - (BEAT - 0.45)) / 0.4));
      gp.ws.forEach(w => { const f = this.final.find(q => q.w === w); if (!f) return; const top = R.cornerInside(R.nearestCorner(f.x, f.y).i, 0.42); w.x = lerp(f.x, top.x, k); w.y = lerp(f.y, top.y, k); w.z = RING_Z + 26 * k;
        w.pose = getPose(k < 0.85 ? (Math.floor(k * 6) % 2 ? 'climb' : 'ropeStep') : { $: 'sitting', y: 2, n: 14, fs: 94, fe: 6, bs: 94, be: 6 }); }); }
    const R = this.r; if (b.fx === 'sparks' && first) { const s = this.path.stage; for (let i = 0; i < 4; i++) setTimeout(() => { if (!this.done) { R.pyro(s.x - 1.6 + i * 1.1, s.y + 1.6 - i * 1.1, 10, '#ffb040'); R.pyro(s.x, s.y, 8, '#cfd4dc', 'smoke'); } }, i * 260); sfx('sparks', 0.8); }
    if (b.fx === 'pyro' && first) { const s = this.path.stage; R.pyro(s.x - 1.2, s.y + 1.2, 12, gp.e.light); R.pyro(s.x + 1.2, s.y - 1.2, 12, gp.e.light); R.pyro(s.x, s.y, 8, '#cfd4dc', 'smoke'); sfx('pyro', 0.9); }
    if (b.fx === 'rain' && first) { const s = this.path.stage; for (let i = 0; i < 90; i++) { const u = (Math.random() - 0.5) * 4.6; R.sparks.push({ kind: 'pyro', x: s.x + u + (Math.random() - 0.5) * 0.4, y: s.y - u + (Math.random() - 0.5) * 0.4, z: 58 + Math.random() * 34, vx: 0, vy: 0, vz: -4 - Math.random() * 18, g: 55, t: 0, life: 1.6 + Math.random() * 0.9, c: i % 3 ? '#ffd070' : '#fff2c0' }); } sfx('sparks', 0.9); } // a curtain of sparks raining down over the stage (Shawn Michaels' kneeling pose)
    if (b.fx === 'micdrop' && first) { R.sparks.push({ kind: 'mic', x: lead.x + 0.35, y: lead.y - 0.35, z: (lead.z || 0) + 150, vz: -95, g: 0, t: 0, life: 1.0 }); }
    if (b.fx === 'micdrop' && bt > 1.0) lead.pose = getPose('taunt3');
    if (b.fx === 'shirttoss' && first) { // the entrance shirt comes off and is thrown to a fan at the barricade; he wrestles without it
      const L = Math.hypot(lead.x, lead.y) || 1, out = 5.2; gp.ws.forEach(w => { const rb = (w.look && w.look.robe) || {}; if (!rb.style || rb.style === 'none') return; w.robeOff = true; R.sparks.push({ kind: 'shirt', c: rb.c1 || '#2050b0', x: w.x, y: w.y, z: (w.z || 0) + 50, vx: w.x / L * out, vy: w.y / L * out, vz: 80, t: 0, life: 1.2 }); }); sfx('pop', 0.9); }
    if (b.fx === 'shirtrip' && bt > 0.72 && !gp.fired.has(key + 'rip')) { gp.fired.add(key + 'rip'); // the tee is torn off down the front (Hulk Hogan); shreds fall round him, he wrestles without it
      gp.ws.forEach(w => { const rb = (w.look && w.look.robe) || {}; if (!rb.style || rb.style === 'none') return; w.robeOff = true;
        for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; R.sparks.push({ kind: 'shred', c: i % 3 ? (rb.c1 || '#f5c20e') : '#d4161e', x: w.x, y: w.y, z: (w.z || 0) + 40 + (i % 3) * 6, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6, vz: 40 + (i % 4) * 14, g: 140, r: i, t: 0, life: 1.3 }); } }); sfx('pop', 1.0); sfx('cheer', 0.8); }
    if (b.fx === 'shades' && first) { // the shades come off and go to a fan in the front row (never a child; a fan at the barricade)
      const L = Math.hypot(lead.x, lead.y) || 1; const out = 5.6; R.sparks.push({ kind: 'shades', x: lead.x, y: lead.y, z: (lead.z || 0) + 44, vx: lead.x / L * out, vy: lead.y / L * out, vz: 70, t: 0, life: 1.1 }); sfx('pop', 0.8);
      gp.ws.forEach(w => { if (w.look && w.look.face && w.look.face.style === 'sunglasses') w.look = Object.assign({}, w.look, { face: (w._ringLook || w.look).face.style === 'sunglasses' ? { style: 'none' } : (w._ringLook || w.look).face }); }); }
  }
  skip() { if (!this.done) this.finish(); }
  finish() {
    this.done = true; const m = this.m; for (const f of this.final) { const w = f.w; w.hidden = f.hidden; w.x = f.x; w.y = f.y; w.dir = f.dir; w.face = f.face; w.z = w.surf; w.beltRaise = false; w.beltCarry = false; w.entBelt = null; w.state = f.state === 'entering' ? 'stand' : f.state; w.t = 0; w.pose = getPose(f.state === 'apron' ? 'apron' : 'stance'); }
    this.r.sparks = this.r.sparks.filter(q => q.kind !== 'tramp'); for (const w of m.all) w.robeOff = false; for (const w of m.all) if (w._ringLook) { w.look = w._ringLook; w._ringLook = null; } for (const mg of (m.managers || [])) { mg.hidden = false; mg.x = mg.home.x; mg.y = mg.home.y; mg.z = 0; mg.pose = getPose('stance'); }
    this.r.tint = null; this.r.spot = null; this.r.plate = null; this.r.tron = null; this.r.entFocus = null; m.events.push(...this.savedEvents); this.onDone && this.onDone();
  }
}
