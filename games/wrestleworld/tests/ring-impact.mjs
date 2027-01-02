// Enhancement sprint #8 (owner 2027-01-02): ONE ring-impact model. Every impact — slams, bumps, dives, ladder falls, battle-royal
// eliminations, Punjabi Prison falls, corner hits, rope runs, leaning on the ropes — goes through Match.impact / ropeHit / buckleHit:
// a body on the ring always gives a canvas dip + ring bob + rope shiver + the layered 'canvas' sound; a body on the floor the 'floor'
// thud; a rope contact a rope event + the rope sound; a turnbuckle hit the 'buckle' sound + both sides of that corner recoil.
// This test logs every impact over CPU matches of each match type and checks none bypass the model.  node tests/ring-impact.mjs
import assert from 'assert/strict';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('  ✓ ' + name); };
const mk = (id, o = {}) => normWrestler(Object.assign({ id, name: id, logic: { highfly: 70, weapons: 60, submission: 30 } }, o));
const idle = () => ({ dx: 0, dy: 0, held: {}, pressed: {} });
console.log('ring impact tests');

/** run a CPU match, capturing every event the engine emits, frame by frame */
function sim(rules, nTeams = 2, size = 1, secs = 150, arena = {}) {
  const teams = Array.from({ length: nTeams }, (_, k) => Array.from({ length: size }, (_, i) => mk('W' + k + i, { weightKg: 80 + ((k * 37 + i * 53) % 90) })));
  const m = new Match({ teams, rules: Object.assign(defaultRules(), rules), arena: Object.assign(defaultArena(), arena), ctrl: teams.map(() => ['cpu']) });
  const frames = []; for (let s = 0; s < secs * 60 && m.phase === 'fight'; s++) { m.step([]); frames.push(m.events.slice()); m.events.length = 0; }
  return { m, frames };
}
/** per frame: body-on-surface sounds and ring events must come from a logged impact (same frame) */
function audit(label, { m, frames }) {
  const ev = frames.flat(); const sounds = ev.filter(e => e.type === 'sfx');
  const bad = sounds.filter(e => e.name === 'slam' || e.name === 'bigslam'); assert.equal(bad.length, 0, label + ': legacy slam/bigslam sfx bypassing the impact model (' + bad.length + ')');
  const bodies = sounds.filter(e => e.name === 'canvas' || e.name === 'floor').length; const logged = (m.impacts || []).filter(i => i.snd === 'canvas' || i.snd === 'floor').length;
  assert.ok((m.impacts || []).length <= 400 ? bodies === logged : bodies >= logged, label + `: every canvas/floor sound is a logged impact (${bodies} sounds, ${logged} logged)`);
  const ringImp = (m.impacts || []).filter(i => i.dip).length; const ringEv = ev.filter(e => e.type === 'ring' && e.kg).length;
  assert.ok(ringEv >= ringImp, label + `: every ring impact dips the canvas (${ringImp} impacts, ${ringEv} dips)`);
  for (const i of m.impacts || []) { assert.ok(i.v > 0 && i.v <= 2.6, label + ': impact size in range ' + JSON.stringify(i)); }
  const src = {}; for (const i of m.impacts || []) src[i.src] = (src[i.src] || 0) + 1;
  const ropes = ev.filter(e => e.type === 'rope').length;
  console.log(`    ${label}: ${(m.impacts || []).length} impacts ${JSON.stringify(src)}; ${ropes} rope recoils; ${ringEv} dips`);
  return src;
}

t('weight and fall height size the impact (heavier + higher = bigger dip and louder thud)', () => {
  const m = new Match({ teams: [[mk('L', { weightKg: 80 })], [mk('H', { weightKg: 180 })]], rules: defaultRules(), arena: defaultArena() }); const [l, h] = m.all;
  l.x = h.x = 0; l.y = -1; h.y = 1; const v1 = m.impact(l, 1, { h: 0 }), v2 = m.impact(h, 1, { h: 0 }), v3 = m.impact(l, 1, { h: 60 });
  assert.ok(v2 > v1 * 1.2, `heavier body hits harder (${v1} vs ${v2})`); assert.ok(v3 > v1 * 1.3, `a fall from the top rope hits harder (${v1} vs ${v3})`);
  const rings = m.events.filter(e => e.type === 'ring'); assert.equal(rings.length, 3); assert.ok(rings[1].amp > rings[0].amp && rings[1].kg === 180, 'dip sized by the impact and tagged with the weight');
  assert.equal(m.events.filter(e => e.type === 'sfx' && e.name === 'canvas').length, 3, 'same layered canvas sound for every ring impact'); });

t('the fall height is tracked for every body (a slam from a lift lands harder than a trip)', () => {
  const m = new Match({ teams: [[mk('A')], [mk('B')]], rules: defaultRules(), arena: defaultArena() }); const [a] = m.all; for (const w of m.all) { w.brain = null; w.ctrl = 'none'; }
  a.z = a.surf + 40; m.step([idle(), idle()]); assert.ok(a._fz >= 39, 'lifted 40 px is remembered (' + a._fz + ')'); a.z = a.surf; for (let i = 0; i < 12; i++) m.step([idle(), idle()]);
  assert.ok(a._fz > 25 && a._fz < 40, 'and fades over about a second (' + a._fz + ')'); const v = m.impact(a, 1); assert.equal(a._fz, 0, 'used up by the impact'); assert.ok(v > m.impact(a, 1), 'the same bump with no fall is lighter'); });

t('a body near the ropes makes that side recoil; a big one shakes the camera; the floor is a dead thud with no dip', () => {
  const m = new Match({ teams: [[mk('A', { weightKg: 150 })], [mk('B')]], rules: defaultRules(), arena: defaultArena() }); const [a, b] = m.all; const R = m.ring; const e = R.edges[0];
  const mid = { x: (e.a.x + e.b.x) / 2 - e.n.x * 0.4, y: (e.a.y + e.b.y) / 2 - e.n.y * 0.4 }; a.x = mid.x; a.y = mid.y; m.events.length = 0; m.impact(a, 1.3, { h: 60 });
  assert.ok(m.events.some(x => x.type === 'rope' && x.edge === e.i && x.u > 0.3 && x.u < 0.7), 'rope recoil at the contact point'); assert.ok(m.events.some(x => x.type === 'shake'), 'camera shake');
  m.events.length = 0; const out = { x: (e.a.x + e.b.x) / 2 + e.n.x * (R.apronW + 1.5), y: (e.a.y + e.b.y) / 2 + e.n.y * (R.apronW + 1.5) }; b.x = out.x; b.y = out.y; m.impact(b, 1);
  assert.ok(m.events.some(x => x.type === 'sfx' && x.name === 'floor') && !m.events.some(x => x.type === 'ring'), 'floor: floor thud, no canvas dip'); });

t('rope runs, whips to the corner and leaning on the ropes all go through the rope / buckle model', () => {
  const m = new Match({ teams: [[mk('A')], [mk('B')]], rules: defaultRules(), arena: defaultArena() }); const [a, b] = m.all; const R = m.ring; for (const w of m.all) { w.brain = null; w.ctrl = 'none'; }
  m.events.length = 0; m.rebound(a, R.edges[1]); assert.ok(m.events.some(x => x.type === 'rope' && x.edge === R.edges[1].i) && m.events.some(x => x.type === 'sfx' && /^rope_/.test(x.name)), 'rope run: recoil + rope sound');
  m.events.length = 0; m.buckleHit(b, 2, 1); const rs = m.events.filter(x => x.type === 'rope'); assert.equal(rs.length, 2, 'both sides of the corner recoil'); assert.ok(m.events.some(x => x.type === 'sfx' && x.name === 'buckle'), 'turnbuckle sound');
  m.events.length = 0; const e = R.edges[3]; b.setState('stand'); b.x = (e.a.x + e.b.x) / 2 - e.n.x * 0.3; b.y = (e.a.y + e.b.y) / 2 - e.n.y * 0.3; a.x = -2; a.y = -2; m.step([idle(), idle()]);
  assert.ok(m.events.some(x => x.type === 'rope' && x.edge === e.i), 'leaning on the ropes pushes that side');
  m.events.length = 0; b.x = 0; b.y = 0; m.step([idle(), idle()]); assert.ok(m.events.some(x => x.type === 'rope' && x.edge === e.i), 'and it springs back when he comes off'); });

t('every match type routes its impacts through the model (singles, tag, ladder, tables, battle royal, Punjabi Prison, Steel Asylum)', () => {
  const all = {};
  const cases = [['singles', { type: 'normal' }], ['tag', { type: 'normal' }, 2, 2], ['ladder', { type: 'ladder' }], ['tables', { type: 'tables' }], ['royal', { type: 'royal' }, 6], ['punjabi', { type: 'punjabi' }], ['asylum', { type: 'asylum' }, 3]];
  for (const [label, rules, nT, sz] of cases) { const src = audit(label, sim(rules, nT || 2, sz || 1, 150)); for (const k in src) all[k] = (all[k] || 0) + src[k]; }
  for (const k of ['move', 'lean']) assert.ok(all[k] > 0, 'impact kind seen: ' + k); assert.ok((all['rope-run'] || 0) + (all['whip-ropes'] || 0) > 0, 'rope runs / whips seen');
  assert.ok((all.dive || 0) + (all['dive-miss'] || 0) > 0, 'dives seen'); });

console.log(n + ' ring impact tests passed');
