// Over-the-Top-Rope Battle Royal: rules unit tests (over the top vs through the ropes vs the apron / skin the cat,
// no ropes, barbed wire, 6-sided ring, no pins) + CPU-only 3- and 6-man battle royals always finish with a winner.
// node tests/royal.mjs [N]
import assert from 'assert/strict';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena, effectiveRules, RULE_TYPES } from '../src/data/data.js';
import { startToss, tossChance, royalStrikeHit, isNoRopes, ELIM } from '../src/engine/royal.js';
import { titleRules } from '../src/data/titles.js';
import * as TZ from '../src/data/tournament.js';
const N = +process.argv[2] || 8;
let pass = 0; const ok = (c, msg) => { assert.ok(c, msg); pass++; console.log('  ✓ ' + msg); };
const W = (id, o = {}) => normWrestler(Object.assign({ id, name: id }, o));
function mk(n = 3, arena = {}, rules = {}, ws) { const teams = (ws || Array.from({ length: n }, (_, i) => W('R' + i))).map(w => [w]);
  const m = new Match({ teams, rules: Object.assign(defaultRules(), { type: 'royal' }, rules), arena: Object.assign(defaultArena(), arena), ctrl: teams.map(() => ['cpu']) });
  for (const w of m.all) { w.brain = null; w.ctrl = 9; } return m; } // frozen: nobody acts unless the test says so
const run = (m, sec, inp = []) => { for (let i = 0; i < sec * 60 && m.phase === 'fight'; i++) { m.step(inp); m.events.length = 0; } };
/** stand a at the middle, b with his back to the ropes of edge 0 (facing a) */
function atRopes(m, a, b, sd = -0.45) { const R = m.ring, e = R.edges[0]; const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2; b.x = mx - e.n.x * -sd; b.y = my - e.n.y * -sd; a.x = b.x - e.n.x * 0.8; a.y = b.y - e.n.y * 0.8; a.dir = Math.atan2(e.n.y, e.n.x); b.dir = a.dir + Math.PI; a.setState('stand'); b.setState('stand'); return e; }

console.log('battle royal tests');
// ---- rules
{ const r = effectiveRules(Object.assign(defaultRules(), { type: 'royal' }), 6); ok(!r.pins && !r.subs && !r.dq && !r.countout && r.royal, 'rules: no pins, submissions, DQ or count-outs'); }
ok(RULE_TYPES.some(([id, n]) => id === 'royal' && /Battle Royal/.test(n)), 'match type "Battle Royal (Over the Top Rope)" is listed');
ok(/last one left in the ring/.test(titleRules('royal', { sides: 6 }).text), 'title rules: the last one in the ring wins the title');
{ const m = mk(3); ok(m.all.every(w => m.ring.area(w.x, w.y) === 'ring' && w.legal) && m.tornado, 'everyone starts in the ring, every man for himself'); const [a, b] = m.all; b.setState('down', { downT: 5 }); a.x = b.x + 0.5; a.y = b.y; m.startPin(a, b); ok(!m.pins, 'no pinfalls'); }
// ---- over the top rope and the floor = eliminated
{ const m = mk(3); const [a, b] = m.all; atRopes(m, a, b); startToss(m, a, b, 'lift'); b.ry.caught = false; run(m, 4);
  ok(b.out && m.ry.elims.length === 1 && m.ry.elims[0].method === ELIM.top && m.ry.elims[0].byName === a.name, 'thrown over the top, both feet on the floor → eliminated (credited to the thrower)'); ok(m.phase === 'fight', 'the match goes on with 2 left');
  run(m, 6); ok(b.hidden || b.state === 'leaving', 'the eliminated man walks to the back'); }
// ---- through / under the ropes, rolling out: NOT eliminated
{ const m = mk(3); const [a, b] = m.all; atRopes(m, a, b, -0.2); const e = m.ring.edges[0];
  m.startTrans(b, { x: b.x + e.n.x * 0.7, y: b.y + e.n.y * 0.7 }, 0.5, 'apron', 'apron'); run(m, 1); ok(b.state === 'apron' && !b.out && !b.overTop, 'stepping through the ropes to the apron: still in');
  m.startTrans(b, { x: b.x + e.n.x * 1.25, y: b.y + e.n.y * 1.25 }, 0.45, 'drop', 'stand'); run(m, 1.5); ok(b.area === 'floor' && !b.out, 'dropping from the apron to the floor after going THROUGH the ropes: still in');
  m.startTrans(b, { x: b.x - e.n.x * 2.2, y: b.y - e.n.y * 2.2 }, 0.7, 'enter', 'stand'); run(m, 1.5); ok(b.area === 'ring' && !b.out, 'and he can come back in');
  b.setState('down', { downT: 1 }); m.rollIn(a, b); run(m, 2); b.x += e.n.x * 3; b.y += e.n.y * 3; b.z = 0; b.setState('down', { downT: 1 }); run(m, 1); ok(!b.out, 'rolling out under the bottom rope: still in'); }
// ---- apron: hang on + skin the cat
{ const m = mk(3); const [a, b] = m.all; atRopes(m, a, b); b.ctrl = 0; startToss(m, a, b, 'clothes'); b.ry.caught = true; run(m, 1.2); ok(b.state === 'hang' && !b.out && b.area !== 'floor', 'goes over the top but catches the rope: hanging on the apron, still in');
  const H = b.hang; H.pos = H.zone.a + H.zone.w / 2; H.v = 0; H.lock = 0; m.step([{ dx: 0, dy: 0, held: {}, pressed: { weak: true } }]); ok(b.state === 'skin', 'press in the gold → skins the cat'); run(m, 1.5); ok(b.area === 'ring' && !b.out && !b.overTop && b.state === 'stand', 'back in the ring after skinning the cat — not eliminated'); }
{ const m = mk(3); const [a, b] = m.all; atRopes(m, a, b); startToss(m, a, b, 'lift'); b.ry.caught = true; run(m, 1.3); ok(b.state === 'hang', 'hanging again');
  const H = b.hang; H.v = 0; H.pos = H.zone.a > 0.5 ? 0.02 : 0.98; H.lock = 0; b.ctrl = 0; m.step([{ held: {}, pressed: { weak: true } }]); run(m, 0.3); m.step([{ held: {}, pressed: { weak: true } }]); run(m, 3); ok(b.out && m.ry.elims[0].method === ELIM.fell, 'two misses on the meter → loses his grip, falls to the floor, eliminated'); }
{ const m = mk(3); const [a, b] = m.all; atRopes(m, a, b); startToss(m, a, b, 'lift'); b.ry.caught = true; run(m, 1.3); b.hang.max = 99; let n = 0; while (!b.out && n++ < 40) { royalStrikeHit(m, a, b, { id: 'x', run: true }, { tier: 3 }); run(m, 3); }
  ok(b.out && m.ry.elims[0].method === ELIM.apron && m.ry.elims[0].byName === a.name, 'hanging on the apron and knocked off to the floor → eliminated'); }
{ const m = mk(3); const [a, b] = m.all; atRopes(m, a, b, -0.2); const e = m.ring.edges[0]; m.startTrans(b, { x: b.x + e.n.x * 0.7, y: b.y + e.n.y * 0.7 }, 0.5, 'apron', 'apron'); run(m, 1);
  ok(royalStrikeHit(m, a, b, { id: 'x' }, { tier: 2 }) === false, 'a man on the apron who came THROUGH the ropes is not eliminated by being knocked off (normal knock-down)'); }
// ---- no ropes, barbed wire, 6 sides, weight
ok(isNoRopes({ ropeType: 'none' }) && isNoRopes({ noRopes: true }) && !isNoRopes(defaultArena()), 'no-ropes rings are detected');
{ const m = mk(3, { ropeType: 'none' }); const [a, b] = m.all; atRopes(m, a, b, -0.2); const e = m.ring.edges[0]; ok(m.ry.noRopes, 'no-ropes battle royal');
  m.startTrans(b, { x: b.x + e.n.x * 0.7, y: b.y + e.n.y * 0.7 }, 0.5, 'apron', 'apron'); run(m, 1); ok(!b.out, 'no ropes: standing on the edge is still in');
  m.startTrans(b, { x: b.x + e.n.x * 1.25, y: b.y + e.n.y * 1.25 }, 0.45, 'drop', 'stand'); run(m, 1.5); ok(b.out && m.ry.elims[0].method === ELIM.edge, 'no ropes: off the ring edge to the floor → eliminated'); }
{ const m = mk(3, {}, { barbed: true, blood: true }); const [a, b] = m.all; atRopes(m, a, b); const d0 = b.dmg.body; startToss(m, a, b, 'lift'); b.ry.caught = false; run(m, 3); ok(b.out && b.dmg.body > d0 + 1.2, 'barbed wire ropes: the toss still works and the wire hurts'); }
{ const m = mk(4, { sides: 6 }); const [a, b] = m.all; ok(m.ring.verts.length === 6, '6-sided ring'); atRopes(m, a, b); startToss(m, a, b, 'lift'); b.ry.caught = false; run(m, 3); ok(b.out, '6-sided ring: over the top eliminates'); }
{ const m = mk(3, {}, {}, [W('jr', { weightKg: 75 }), W('giant', { weightKg: 180, stats: { power: 85 } }), W('c')]); m.clock = 12 * 60; const [jr, gi] = m.all;
  ok(tossChance(m, jr, gi, 'lift') < tossChance(m, gi, jr, 'lift') * 0.5, 'big men are much harder to toss (weight / power based)'); }
// ---- last one in the ring wins
{ const m = mk(3); const [a, b, c] = m.all; atRopes(m, a, b); startToss(m, a, b, 'lift'); b.ry.caught = false; run(m, 3); atRopes(m, a, c); startToss(m, a, c, 'lift'); c.ry.caught = false; run(m, 3);
  ok(m.phase === 'end' && m.result.winTeam === a.team && m.result.method === 'Battle Royal' && m.result.elims.length === 2 && m.result.elims.map(e => e.names[0]).join() === 'R1,R2', 'last one in the ring wins; result carries the elimination order'); }
// ---- tournament format
{ const t = TZ.newTournament({ format: 'royal' }); for (let i = 0; i < 14; i++) t.entrants.push({ key: 'k' + i, members: ['w' + i] }); TZ.startTournament(t);
  ok(t.matches.filter(m => m.stage === 'heat').length === 3 && t.matches.filter(m => m.stage === 'heat').every(m => m.ents.length >= 3 && m.ents.length <= 6), 'tournament: 14 entrants → 3 battle royal heats of 4–6');
  for (const m of t.matches.filter(m => m.stage === 'heat')) { const r = TZ.quickSimRoyal(t, m, () => 50); TZ.reportRoyal(t, m.id, r.winner, r); }
  const f = t.matches.find(m => m.stage === 'final'); ok(f.ents.length === 6, 'final = last two in the ring from each heat'); const r = TZ.quickSimRoyal(t, f, () => 50); TZ.reportRoyal(t, 'final', r.winner, r); ok(t.status === 'done' && t.champion === r.winner && TZ.outcome(t).runnerUp.length === 1, 'tournament winner crowned');
  const t2 = TZ.newTournament({ format: 'royal' }); for (let i = 0; i < 5; i++) t2.entrants.push({ key: 'k' + i, members: ['w' + i] }); TZ.startTournament(t2); ok(t2.matches.length === 1 && t2.matches[0].ents.length === 5 && TZ.matchType(t2, t2.matches[0]) === 'royal', 'tournament: 5 entrants → one battle royal'); }
// ---- CPU battle royals finish with a winner
for (const n of [3, 6]) { const mins = []; let bad = 0; for (let i = 0; i < N; i++) { const teams = Array.from({ length: n }, (_, k) => [W('C' + k, { weightKg: 70 + Math.round(Math.random() * 90), logic: { aggression: 20 + Math.random() * 70, highfly: 20 + Math.random() * 70 } })]);
    const m = new Match({ teams, rules: Object.assign(defaultRules(), { type: 'royal' }), arena: defaultArena() }); let s = 0; while (m.phase === 'fight' && s < 60 * 60 * 25) { m.step([]); m.events.length = 0; s++; }
    const r = m.result; if (!r || r.winTeam < 0 || m.capped || r.method !== 'Battle Royal' || r.elims.length !== n - 1) bad++; mins.push(r ? r.clock / 60 : 999); }
  mins.sort((a, b) => a - b); const med = mins[mins.length >> 1]; ok(bad === 0 && med >= 3 && med <= 25 && mins[mins.length - 1] < 45, `CPU ${n}-man battle royal: ${N - bad}/${N} won by the last man in · median ${med.toFixed(1)} · max ${mins[mins.length - 1].toFixed(1)} game-min`); }
{ const m = mk(4); const [a, b] = m.all; m.ry.gang = { target: a, members: [b], until: m.time + 5 }; m.ry.gang.members = []; // every ally eliminated mid-alliance
  let err = null; try { run(m, 0.2); } catch (e) { err = e; } ok(!err && !m.ry.gang, 'an alliance whose members were all eliminated just ends (was the rare sim crash: pop() on members[0] of an empty list)'); }
console.log(`battle royal tests: PASS (${pass})`);
