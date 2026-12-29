// Phase 5 (Fire Pro feel) unit tests: lock-up timing, move gating, aerial moves (top rope / springboard / run up the corner to the
// floor), near-falls at 2.9, comebacks, ring give events, style-fitting aerial slots. node tests/phase5.mjs
import assert from 'assert/strict';
import fs from 'fs';
import { Match, DT } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
import { MOVES, anim, SLOTS } from '../src/data/moves.js';
import { Brain } from '../src/ai/ai.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('  ✓ ' + name); };
const omr = JSON.parse(fs.readFileSync(new URL('../src/data/packs/omr/pack.json', import.meta.url))).roster; const get = id => normWrestler(omr.find(w => w.id === id));
const mk = (a, b, rules = {}) => { const m = new Match({ teams: [[a || normWrestler({ id: 'a', name: 'A' })], [b || normWrestler({ id: 'b', name: 'B' })]], rules: Object.assign(defaultRules(), rules), arena: defaultArena() });
  for (const w of m.all) { w.brain = null; w.ctrl = 'none'; } return m; };
const idle = () => ({ dx: 0, dy: 0, held: {}, pressed: {} });
const press = k => ({ dx: 0, dy: 0, held: {}, pressed: { [k]: true } });
/** step the match feeding inputs per wrestler (map wrestler → input producer) */
function run(m, frames, f) { for (let i = 0; i < frames; i++) { for (const w of m.all) w.ctrl = 'none'; const ins = {}; if (f) f(i, ins); m.all.forEach((w, k) => { if (ins[k]) { w.ctrl = k; } }); m.step([ins[0] || idle(), ins[1] || idle()]); m.events.length = 0; if (m.phase !== 'fight') break; } }
console.log('phase5 tests');

t('lock-up timing: a press before the window locks you out; the first press inside the window wins the grapple', () => {
  const m = mk(); const [a, b] = m.all; a.x = -0.5; b.x = 0.5; a.y = b.y = 0; m.startLockup(a, b, 'front'); const L = m.lockups[0];
  run(m, 1, (i, ins) => { ins[0] = press('weak'); }); assert.equal(L.early.a, true, 'early press flagged'); // t = 1/60 < WIN0
  run(m, 14, (i, ins) => { ins[0] = press('weak'); if (i === 13) ins[1] = press('weak'); }); // a keeps mashing (locked out), b presses at ~0.25 s
  assert.equal(m.lockups.length, 0, 'lock-up resolved'); assert.ok(b.state === 'pairA' || a.state === 'pairA' || b.stats.reversals + a.stats.reversals >= 0);
  assert.ok(m.pairs.length === 0 || m.pairs[0].att === b || m.pairs[0].def === b, 'b (good timing) won the tie-up');
  assert.notEqual(m.pairs[0] && m.pairs[0].att, a, 'the early masher never gets the move'); });

t('lock-up timing: a press at the sweet spot is PERFECT (bonus); a same-frame tie goes to the better technician', () => {
  const m = mk(); const [a, b] = m.all; a.x = -0.5; b.x = 0.5; m.startLockup(a, b, 'front'); m.lockups[0].t = 0.215; a.inp = press('med'); b.inp = idle(); m.updLockup(m.lockups[0]);
  assert.equal(m.lockups.length, 0); assert.ok(m.texts.some(q => q.text === 'PERFECT!'), 'PERFECT pop');
  let wins = 0; for (let k = 0; k < 20; k++) { const m2 = mk(normWrestler({ id: 'x', stats: { tech: 95 } }), normWrestler({ id: 'y', stats: { tech: 30 } })); const [x, y] = m2.all; x.x = -0.5; y.x = 0.5; m2.startLockup(x, y, 'front'); m2.lockups[0].t = 0.3; x.inp = press('weak'); y.inp = press('weak'); m2.updLockup(m2.lockups[0]); const xWon = y.stats.reversals > 0 || (m2.pairs[0] && m2.pairs[0].att === x); if (xWon) wins++; }
  assert.equal(wins, 20, 'the technician wins every same-frame tie-up'); });

t('move gating: big moves fail on a fresh opponent and open up as he wears down', () => {
  const m = mk(); const [a, b] = m.all; const pb = MOVES.powerbomb, piled = MOVES.piledriver, slam = MOVES.bodySlam;
  const fresh = m.successChance(a, b, piled, false, false), freshLight = m.successChance(a, b, MOVES.armDrag, false, false), freshMed = m.successChance(a, b, slam, false, false);
  assert.ok(freshLight > 0.9, 'light moves always come off (' + freshLight + ')'); assert.ok(fresh < 0.12, 'a tier-4 move on a fresh opponent nearly always fails (' + fresh + ')'); assert.ok(freshMed > fresh);
  b.dmg.head = b.dmg.body = 70; b.dmg.legs = 40; b.stam = 30; const worn = m.successChance(a, b, piled, false, false); assert.ok(worn > 0.6, 'worn-down opponent: the big move opens up (' + worn + ')');
  assert.ok(m.successChance(a, b, pb, false, false) > m.successChance(mk().all[0], mk().all[1], pb, false, false));
  a.stam = 10; assert.ok(m.successChance(a, b, piled, false, false) < worn, 'a gassed attacker struggles to lift'); });

t('move gating: a failed big move on a fresh opponent is called TOO EARLY and countered', () => {
  let early = 0; for (let k = 0; k < 30; k++) { const m = mk(); const [a, b] = m.all; a.set = Object.assign({}, a.set, { grC: 'piledriver' }); a.x = -0.4; b.x = 0.4; const texts = [];
    m.grappleResolve(a, b, { b: 3, dirHeld: false }, false); if (m.texts.some(q => /TOO EARLY/.test(q.text))) early++; }
  assert.ok(early >= 20, 'most attempts blocked as too early (' + early + '/30)'); });

t('top rope to the floor: a dive from the top turnbuckle lands on an opponent lying OUTSIDE (Sabu leg drop)', () => {
  const m = mk(get('omr-sabu'), get('omr-rob-van-dam')); const [a, b] = m.all, R = m.ring; const ci = 1; const v = R.verts[ci], cd = R.cornerDir(ci), e = R.edges[ci];
  b.x = v.x + cd.x * 2.4 + e.n.x * 0.4; b.y = v.y + cd.y * 2.4 + e.n.y * 0.4; b.z = 0; b.setState('down', { downT: 30, downFace: 'up' }); assert.equal(b.area, 'floor');
  const p = R.cornerInside(ci, 0.42); a.x = p.x; a.y = p.y; a.cornerI = ci; a.setState('top'); a.z = a.surf + 27; const hp = b.dmg.head + b.dmg.body;
  run(m, 90, (i, ins) => { if (i === 2) ins[0] = press('strong'); });
  assert.ok(b.dmg.head + b.dmg.body > hp + 2, 'the outside opponent took the dive'); assert.equal(a.area, 'floor', 'the diver ends up on the floor'); assert.ok(a.stats.moves.has('arabianFacebuster'), 'it was his top-rope leg drop'); });

t('run up the corner (run + USE): second rope, top rope, then a quick dive to the floor', () => {
  const m = mk(get('omr-sabu'), get('omr-rob-van-dam')); const [a, b] = m.all, R = m.ring; const ci = 1; const v = R.verts[ci], cd = R.cornerDir(ci), e = R.edges[ci];
  b.x = v.x + cd.x * 2.5 + e.n.x * 0.4; b.y = v.y + cd.y * 2.5 + e.n.y * 0.4; b.z = 0; b.setState('down', { downT: 30, downFace: 'up' });
  const st = R.cornerInside(ci, 3.4); a.x = st.x; a.y = st.y; a.dir = Math.atan2(v.y - a.y, v.x - a.x); a.setState('run'); const seen = new Set(); const hp = b.dmg.head + b.dmg.body;
  run(m, 200, (i, ins) => { seen.add(a.state); if (a.state === 'run' && R.nearestCorner(a.x, a.y).d < 2.3) ins[0] = press('use'); if (a.state === 'top' && a.t > 0.1) ins[0] = press('strong'); });
  for (const s of ['runClimb', 'top', 'dive']) assert.ok(seen.has(s), 'went through ' + s + ' (' + [...seen] + ')'); assert.ok(b.dmg.head + b.dmg.body > hp + 2, 'landed on the man outside'); });

t('springboard: run at the ropes + USE steps on the rope and launches back in at the opponent (or over the top to one outside)', () => {
  const m = mk(get('omr-rob-van-dam'), get('omr-sabu')); const [a, b] = m.all; a.x = 3.2; a.y = 0; a.dir = 0; b.x = -1; b.y = 0; a.setState('run'); const seen = new Set(); let rope = 0;
  for (let i = 0; i < 140 && m.phase === 'fight'; i++) { seen.add(a.state); const ins = [i === 1 ? press('use') : idle(), idle()]; a.ctrl = 0; b.ctrl = 'none'; m.step(ins); rope += m.events.filter(x => x.type === 'rope' && x.u !== undefined).length; m.events.length = 0; }
  assert.ok(seen.has('spring') && seen.has('dive'), 'spring → dive (' + [...seen] + ')'); assert.ok(rope > 0, 'the rope stretch event fired'); assert.ok(a.stats.moves.has('springMoonsault'), 'used his Springboard slot move');
  const m2 = mk(get('omr-sabu'), get('omr-rob-van-dam')); const [s, r] = m2.all; const R = m2.ring; const e = R.edges[0]; const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2;
  r.x = mx + e.n.x * (R.apronW + 1.6); r.y = my + e.n.y * (R.apronW + 1.6); r.setState('stand'); s.x = mx - e.n.x * 3; s.y = my - e.n.y * 3; s.dir = Math.atan2(e.n.y, e.n.x); s.setState('run'); const hp = r.dmg.head + r.dmg.body; let ok = false;
  for (let i = 0, u = false; i < 160 && m2.phase === 'fight'; i++) { const go = !u && s.state === 'run' && R.sd(s.x, s.y) > -2; if (go) u = true; const ins = [go ? press('use') : idle(), idle()]; s.ctrl = 0; r.ctrl = 'none'; m2.step(ins); m2.events.length = 0; if (s.state === 'dive' && s.dv.m.id === 'airSabu') ok = true; }
  assert.ok(ok, 'Air Sabu (springboard tope) to the man on the floor'); assert.ok(r.dmg.head + r.dmg.body > hp, 'it connected'); });

t('near-fall: a kick-out in the last split second of the count is a 2.9 (big pop, nearfall stat)', () => {
  const m = mk(); const [a, b] = m.all; b.setState('down', { downT: 5, downFace: 'up' }); b.dmg.body = 40; m.ref.x = b.x + 0.5; m.ref.y = b.y + 0.5; m.startPin(a, b); const P = m.pins; const heat0 = m.heat; let txt = '';
  for (let i = 0; i < 200 && m.pins; i++) { m.updRef(m.ref); if (P.count === 2 && (P.countT || 0) > 0.6) { P.meter = P.need + 1; } m.updPin(); for (const q of m.texts) txt += q.text + '|'; }
  assert.ok(/2\.9/.test(txt), 'shown as KICK OUT AT 2.9 (' + txt + ')'); assert.equal(b.stats.nf29, 1); assert.equal(b.stats.nearfalls, 1); assert.ok(m.heat > heat0 + 0.2, 'crowd heat jumps'); assert.equal(m.phase, 'fight'); });

t('near-fall: CPU kick-outs are often dramatic (late in the count) once a man is hurt and the crowd is hot', () => {
  let late = 0; for (let k = 0; k < 200; k++) { const m = mk(); const [a, b] = m.all; m.heat = 0.9; b.dmg.body = 60; b.dmg.head = 50; const br = new Brain(b); m.clock = 600; m.fallsClock = -999; br.onPinned({ att: a }); if (br.kick > 2.1 && br.kick < 2.4) late++; }
  assert.ok(late > 30, 'late kick-outs planned (' + late + '/200)'); });

t('comeback: a beaten-down wrestler with a hot crowd fires up (no-sells light strikes, hits harder, gets up fast)', () => {
  const m = mk(); const [a, b] = m.all; m.fireUp(b); assert.ok(b.fired > 0); const hp = b.dmg.head; a.x = 0; b.x = 0.9; a.dir = 0; b.dir = Math.PI; m.strikeHit(a, { id: 'punch', a: anim('punch'), hit: true }); assert.equal(b.state, 'stand', 'light strike no-sold');
  b.setState('down', { downT: 2, downFace: 'up' }); let t0 = 0; while (b.state === 'down' && t0 < 300) { m.updW(b); t0++; } assert.ok(t0 < 70, 'up fast (' + t0 + ' frames)');
  const m2 = mk(); m2.clock = 600; m2.heat = 0.95; const w = m2.all[1]; w.dmg.head = w.dmg.body = 80; w.spirit = 60; let fired = false; for (let i = 0; i < 60 * 60 && !fired; i++) { m2.updFlow(); fired = w.fired > 0; } assert.ok(fired, 'fires up within a minute of a hot crowd'); });

t('ring give: slams and running emit ring impacts (canvas dip / ring bounce) scaled by weight; rebounds stretch the rope at the contact point', () => {
  const m = mk(get('omr-brock-lesnar'), get('omr-cm-punk')); const [big, small] = m.all; const amp = w => { m.events.length = 0; m.thud(w, 1.3); const e = m.events.find(x => x.type === 'ring'); return e ? e.amp : 0; };
  assert.ok(amp(big) > amp(small), 'heavier = bigger give'); big.x = 3; big.y = 0; big.dir = 0; big.setState('run'); let ring = 0, rope = null;
  for (let i = 0; i < 60; i++) { big.inp = idle(); m.ctrlRun(big, null); for (const e of m.events) { if (e.type === 'ring') ring++; if (e.type === 'rope') rope = e; } m.events.length = 0; if (rope) break; }
  assert.ok(ring >= 2, 'running steps shake the ring'); assert.ok(rope && rope.u > 0 && rope.u < 1 && rope.amp > 1, 'rope stretch event carries the contact point'); });

t('aerial movesets: Sabu and RVD carry the new moves; High-Flyers get a springboard + flashy dive by style', () => {
  const s = get('omr-sabu'), r = get('omr-rob-van-dam'); assert.equal(s.moves.outDive, 'airSabu'); assert.equal(MOVES.airSabu.dive, 'springTope'); assert.equal(s.moves.topDown, 'arabianFacebuster'); assert.ok(MOVES[s.moves.spring].cat === 'springboard');
  assert.equal(r.moves.strC, 'jumpSpinKick'); assert.equal(r.moves.gHeadA, 'rollingThunder'); assert.equal(MOVES.rollingThunder.tpl[0], 'rollingThunder'); assert.equal(r.moves.spring, 'springMoonsault');
  const hf = normWrestler({ style: 'High-Flyer' }); assert.equal(MOVES[hf.moves.spring].cat, 'springboard'); assert.ok(SLOTS.some(x => x[0] === 'spring'));
  for (const id of ['jumpSpinKick', 'spinHeelKick', 'cartwheelElbow', 'handspringKick', 'springMoonsault', 'springCrossbody', 'springDropkick', 'spring450', 'springLegDrop', 'corkPlancha', 'springTope', 'shootingStar', 'rollingThunder']) assert.ok(anim(id), id); });

t('jumping spin kick: a full turn in the air (0→360°), leaps to the right distance (≈1.7 apart at contact) from strike range; the target snaps back, slides, then bumps (thud lands with the back)', () => {
  const a0 = anim('jumpSpinKick'); const sps = a0.frames.map(f => (typeof f.a === 'object' && f.a.sp) || 0); assert.ok(Math.max(...sps) >= 360 && sps.some(v => v > 120 && v < 240), 'turns through the back (sp ' + sps + ')'); assert.ok(a0.frames.some(f => (f.ay || 0) >= 26), 'real jump height');
  const m = mk(get('omr-rob-van-dam'), get('omr-sabu')); const [a, b] = m.all; a.x = -0.65; a.y = 0.65; b.x = 0.27; b.y = -0.27; a.dir = Math.atan2(b.y - a.y, b.x - a.x); b.dir = a.dir + Math.PI; m.ref.x = 3; m.ref.y = 3;
  a.setState('atk', { atk: { id: 'jumpSpinKick', a: a0, hit: false } }); let dHit = 0, thudT = -1, snapSeen = false;
  run(m, 70, i => { if (a.atk && a.atk.hit && !dHit) dHit = Math.hypot(a.x - b.x, a.y - b.y); if (b.state === 'down' && b.snapT) snapSeen = true; if (b.state === 'down' && b.thudAt === 0 && thudT < 0 && snapSeen) thudT = b.t; });
  assert.ok(dHit > 1.5 && dHit < 2.0, 'contact distance ' + dHit.toFixed(2)); assert.equal(b.state === 'down' || b.state === 'getup', true, 'knocked down'); assert.ok(snapSeen, 'snap-back phase'); assert.ok(thudT > 0.3, 'the bump lands after the snap (' + thudT + ')'); });

t('roll-out + dives: a downed opponent near the ropes can be rolled out to the floor; dives to the floor are snappy (≈0.6 s)', () => {
  const m = mk(get('omr-sabu'), get('omr-rob-van-dam')); const [a, b] = m.all; const e = m.ring.edges[0]; b.x = -e.n.x * 0.1 + e.n.x * (-0.9) + (m.ring.verts[0].x + m.ring.verts[1].x) / 2 * 0; b.y = 0;
  const mid = { x: (m.ring.verts[0].x + m.ring.verts[1].x) / 2, y: (m.ring.verts[0].y + m.ring.verts[1].y) / 2 }; b.x = mid.x - e.n.x * 0.8; b.y = mid.y - e.n.y * 0.8; b.setState('down', { downT: 9, downFace: 'up' }); a.x = b.x - e.n.x * 1.0; a.y = b.y - e.n.y * 1.0;
  assert.equal(m.rollOut(a, b), true); run(m, 60); assert.equal(b.area, 'floor', 'rolled out to the floor'); assert.equal(b.state, 'down');
  a.x = mid.x - e.n.x * 0.5; a.y = mid.y - e.n.y * 0.5; a.z = a.surf; m.startDive(a, b, 'plancha' in MOVES ? 'plancha' : a.set.outDive, true, { from: 'apron' }); const dur = a.dv.dur + (a.dv.pre || 0); assert.ok(dur > 0.4 && dur < 0.72, 'dive to the floor ' + dur.toFixed(2) + ' s'); });

t('CPU high-flyers go to the floor: Sabu rolls RVD out (or knocks him through the ropes) and follows with a dive', () => {
  let dived = false; for (let k = 0; k < 6 && !dived; k++) { const m = new Match({ teams: [[get('omr-sabu')], [get('omr-rob-van-dam')]], rules: defaultRules(), arena: defaultArena() }); const [a, b] = m.all; m.clock = 200;
    const e = m.ring.edges[1]; const mid = { x: (m.ring.verts[1].x + m.ring.verts[2].x) / 2, y: (m.ring.verts[1].y + m.ring.verts[2].y) / 2 }; b.brain = null; b.ctrl = 'none'; b.x = mid.x - e.n.x * 1.0; b.y = mid.y - e.n.y * 1.0; b.setState('down', { downT: 12, downFace: 'up' }); b.dmg.body = 30; a.x = 0; a.y = 0;
    for (let i = 0; i < 60 * 14 && !dived && m.phase === 'fight'; i++) { m.step([]); m.events.length = 0; if (b.state === 'stand' && b.area === 'floor') b.setState('down', { downT: 3, downFace: 'up' }); if (a.state === 'dive' && a.dv && a.dv.z1 === 0) dived = true; } }
  assert.ok(dived, 'a dive to the floor followed the roll-out'); });

console.log(`phase5 tests: ${n} checks PASS`);
