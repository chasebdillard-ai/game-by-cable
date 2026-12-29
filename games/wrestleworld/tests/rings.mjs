// Ring overhaul (owner, 2026-12-29): ring defaults + pack defaults, ring height, post/pad/rope options saved with the ring,
// rope physics per rope type (taped / cable / classic / padded / barbed-wire-wrapped / barbed wire in place of ropes / no ropes),
// and "nothing locked": every match type runs in every promotion's ring, in every venue, at every arena size.
// node tests/rings.mjs [stepsPerCombo]
import assert from 'assert/strict'; import fs from 'fs';
import { Match } from '../src/engine/match.js';
import * as RING from '../src/engine/ring.js';
import { normWrestler, defaultRules, defaultArena, normArena, ROPE_TYPES, ropeStyle, RULE_TYPES, VENUES, ARENA_SIZES, matchArena, POST_STYLES, PAD_STYLES, RING_HEIGHTS } from '../src/data/data.js';
const STEPS = +process.argv[2] || 900; let n = 0; const t = (name, f) => { f(); n++; console.log('  ✓ ' + name); };
const W = id => normWrestler({ id, name: id });
const mk = (arena, rules = {}, size = 1, sides = 2) => new Match({ teams: Array.from({ length: sides }, (_, ti) => Array.from({ length: size }, (_, k) => W('W' + ti + k))), rules: Object.assign(defaultRules(), rules), arena: normArena(arena) });
const run = (m, steps) => { for (let s = 0; s < steps && m.phase === 'fight'; s++) { m.step([]); m.events.length = 0; } return m; };
console.log('ring tests');
t('a new ring = round posts + rounded felt pads + taped bullrope, tall ring', () => { const a = defaultArena(); assert.equal(a.postStyle, 'round'); assert.equal(a.padStyle, 'felt'); assert.equal(a.ropeType, 'taped'); assert.equal(a.ringHeight, 'tall'); });
t('real-promotion pack rings default to square posts + long rectangular pads; old saved rings keep their ropes', () => {
  for (const promo of ['tna', 'nwa', 'mlw', 'gcw', 'aew', 'roh']) { const a = normArena({ id: 'x', promo, ropeType: 'cable' }); assert.equal(a.postStyle, 'square', promo); assert.equal(a.padStyle, 'long', promo); }
  assert.equal(normArena({ id: 'y', promo: 'mlw', postStyle: 'round' }).postStyle, 'round', 'a preset that says otherwise (photo) wins');
  assert.equal(normArena({ id: 'z', promo: 'custom' }).postStyle, 'round'); assert.equal(normArena({ id: 'old', sides: 4 }).ropeType, 'padded', 'pre-overhaul saves without ropeType keep the old default'); });
t('editor option lists are complete and generic', () => { assert.deepEqual(POST_STYLES.map(x => x[0]), ['round', 'square']); assert.deepEqual(PAD_STYLES.map(x => x[0]), ['felt', 'long', 'classic']); assert.deepEqual(RING_HEIGHTS.map(x => x[0]), ['tall', 'low']);
  for (const [, l] of [...ROPE_TYPES, ...POST_STYLES, ...PAD_STYLES]) assert.ok(!/WWE|AEW|TNA|WCW|NWA|MLW|ROH|GCW/i.test(l), l); });
t('ring height comes from the ring: tall (28) by default, low (16) for the old look', () => { mk(defaultArena()); assert.equal(RING.RING_Z, 28); const m = mk(Object.assign(defaultArena(), { ringHeight: 'low' })); assert.equal(RING.RING_Z, 16); assert.equal(m.ref.z, 16); mk(defaultArena()); assert.equal(RING.RING_Z, 28); });
t('posts stand at the true corners of the platform (outside the rope line, inside the apron corner)', () => { for (const sides of [4, 6]) { const R = new RING.RingGeo(sides); for (let i = 0; i < R.verts.length; i++) { const p = R.postPos(i); const sd = R.sd(p.x, p.y); assert.ok(sd > R.apronW * 0.6 && sd < R.apronW, `sides ${sides} corner ${i}: post sd ${sd.toFixed(2)}`); } } });
function runInto(ropeType, whipped) { const m = mk(Object.assign(defaultArena(), { ropeType })); const w = m.all[0]; for (const o of m.all.slice(1)) { o.x = -3; o.y = 4; } m.ref.x = -4; m.ref.y = -4;
  w.x = 3.8; w.y = 0; w.dir = 0; w.setState(whipped ? 'whipped' : 'run'); w.rebounds = 0; const states = new Set();
  for (let s = 0; s < 70; s++) { m.step([]); m.events.length = 0; states.add(w.state); } return { m, w, states, dir: w.dir }; }
t('taped / cable / classic / padded / barbed-wrapped ropes rebound a runner back into the ring', () => { for (const rt of ['taped', 'cable', 'twisted', 'padded', 'barbwrap']) { const r = runInto(rt, false); assert.ok(Math.cos(r.dir) < 0 || r.states.has('stand'), rt + ': turned back off the ropes'); assert.ok(r.w.area === 'ring', rt); assert.ok(ropeStyle(rt).bounce > 0.8, rt); } });
t('barbed wire (in place of ropes / wrapped round them) cuts: barbed rules on, no DQ, no rebound off bare wire', () => {
  for (const rt of ['barbed', 'barbwrap']) { const m = mk(Object.assign(defaultArena(), { ropeType: rt })); assert.equal(m.rules.barbed, true, rt); assert.equal(m.rules.dq, false, rt); }
  const r = runInto('barbed', true); assert.ok(r.states.has('down'), 'whipped into bare wire = caught + down, not a rebound'); assert.ok(ropeStyle('barbed').noRebound); });
t('no ropes: no rope breaks, no rebounds, a whipped wrestler tumbles out to the floor; a runner pulls up at the edge', () => { const m = mk(Object.assign(defaultArena(), { ropeType: 'none' })); assert.equal(m.rules.ropeBreaks, false);
  const r = runInto('none', true); assert.ok(r.w.area === 'floor' || r.states.has('trans'), 'went out to the floor (area ' + r.w.area + ')');
  const r2 = runInto('none', false); assert.equal(r2.w.area, 'ring'); });
t('match option "barbed wire ropes" still works on any rope type', () => { const m = mk(Object.assign(defaultArena(), { ropeType: 'cable' }), { barbed: true }); assert.equal(m.rules.barbed, true); });
const idx = JSON.parse(fs.readFileSync('src/data/packs/index.json', 'utf8')).packs; const arenas = [];
for (const id of idx) { const p = JSON.parse(fs.readFileSync(`src/data/packs/${id}/pack.json`, 'utf8')); for (const a of [p.arena, ...(p.arenas || [])].filter(Boolean)) arenas.push(normArena(Object.assign({ promo: id }, a))); }
t(`matchArena: any ring in any venue at any size, ring itself untouched (${arenas.length} rings × ${Object.keys(VENUES).length} venues × ${ARENA_SIZES.length} sizes)`, () => {
  const keep = ['mat', 'matLogo', 'ropes', 'ropeType', 'pads', 'posts', 'apron', 'apronLogo', 'postStyle', 'padStyle', 'sides'];
  for (const a of arenas) for (const v of Object.keys(VENUES)) for (const [z, , rows] of ARENA_SIZES) { const o = matchArena(a, v, z); assert.equal(o.venue, v); assert.equal(o.crowdRows, rows); for (const k of keep) assert.deepEqual(o[k], a[k], `${a.id} ${v} ${k}`); } });
const types = RULE_TYPES.map(r => r[0]); const venues = Object.keys(VENUES); let combos = 0;
t(`every match type runs in every promotion ring (${arenas.length}) and every venue (${venues.length}), 4- and 6-sided, every rope type`, () => {
  arenas.forEach((a, ai) => types.forEach((type, ti) => { const v = venues[(ai + ti) % venues.length], sz = ARENA_SIZES[(ai * 3 + ti) % ARENA_SIZES.length][0]; const size = type === 'warcage' ? 2 : 1, sides = type === 'chamber' ? 4 : 2;
    const A = matchArena(Object.assign({}, a, { sides: (ai + ti) % 3 === 0 ? 6 : a.sides, ropeType: ROPE_TYPES[(ai + ti) % ROPE_TYPES.length][0] }), v, sz);
    const m = run(mk(A, { type, entryEvery: 0.5 }, size, sides), STEPS); assert.ok(m.time > 0 && m.all.every(w => Number.isFinite(w.x) && Number.isFinite(w.y)), `${a.id} ${type} ${v}`); combos++; })); });
console.log(`    (${combos} combos × ${STEPS} steps)`);
t('owner examples finish with a winner: TNA ring + baseball stadium + Chamber; WarCage (two rings) on the cruise ship; barbed-wire and no-ropes rings', () => {
  const tna = arenas.find(a => a.id === 'tna-impact-zone'); assert.ok(tna, 'TNA ring'); const fin = m => { run(m, 60 * 60 * 60); assert.ok(m.result && m.result.winTeam >= 0, 'decisive'); return m; };
  const ch = fin(mk(matchArena(tna, 'baseball', 'huge'), { type: 'chamber', entryEvery: 0.5 }, 1, 6)); assert.ok(ch.ch, 'chamber built');
  const wc = mk(matchArena(arenas.find(a => a.promo === 'nwa') || tna, 'cruise', 'small'), { type: 'warcage', entryEvery: 0.5 }, 2); assert.ok(wc.ring.multi && wc.ring.rings.length === 2, 'two rings'); fin(wc);
  fin(mk(Object.assign(defaultArena(), { ropeType: 'barbed' }), { type: 'normal' })); fin(mk(Object.assign(defaultArena(), { ropeType: 'none' }), { type: 'normal' }, 2)); fin(mk(Object.assign(defaultArena(), { ropeType: 'none' }), { type: 'tables' }));
});
console.log(`ring tests: ${n} passed`);
