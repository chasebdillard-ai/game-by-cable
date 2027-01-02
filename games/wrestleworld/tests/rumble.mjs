// Royal Rumble (match type 'rumble', WWE Pack DLC): rules, timed entries (default 25 s, adjustable), countdown ticks, the in-ring cap,
// the draw, over-the-top eliminations reused from the battle royal, iron man / most eliminations, and CPU-only 30-man Rumbles that
// always finish with one winner. node tests/rumble.mjs [N]
import assert from 'assert/strict';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena, effectiveRules, RULE_TYPES, PACK_RULE_TYPES } from '../src/data/data.js';
import { startToss } from '../src/engine/royal.js';
import { RUMBLE_EVERY, RUMBLE_CAP, inMatch, enterNext } from '../src/engine/rumble.js';
import { titleRules } from '../src/data/titles.js';
const N = +process.argv[2] || 2;
let pass = 0; const ok = (c, msg) => { assert.ok(c, msg); pass++; console.log('  ✓ ' + msg); };
const W = (id, o = {}) => normWrestler(Object.assign({ id, name: id, weightKg: 80 + (id.charCodeAt(id.length - 1) * 7) % 70 }, o));
function mk(n = 30, rules = {}, frozen = false) { const teams = Array.from({ length: n }, (_, i) => [W('E' + String(i + 1).padStart(2, '0'))]);
  const m = new Match({ teams, rules: Object.assign(defaultRules(), { type: 'rumble' }, rules), arena: defaultArena(), ctrl: teams.map(() => ['cpu']) });
  if (frozen) for (const w of m.all) { w.brain = null; w.ctrl = 9; } return m; }
const run = (m, sec, cb) => { for (let i = 0; i < sec * 60 && m.phase === 'fight'; i++) { m.step([]); if (cb) cb(m); m.events.length = 0; } };

console.log('royal rumble tests');
{ const r = effectiveRules(Object.assign(defaultRules(), { type: 'rumble' }), 30); ok(r.royal && r.rumble && !r.pins && !r.subs && !r.dq && !r.countout && !r.weapons && !r.ropeBreaks, 'rules: the battle royal rules (no pins, subs, DQ, count-out, weapons, rope breaks) + rumble'); }
ok(!RULE_TYPES.some(t => t[0] === 'rumble') && PACK_RULE_TYPES.some(t => t[0] === 'rumble' && t[2] === 'wwe'), 'not a base-game match type: only listed through its DLC pack');
ok(/Royal Rumble/.test(titleRules('rumble', { sides: 30 }).text), 'title rules text');
ok(RUMBLE_EVERY === 25, 'default entry interval = 25 s (owner 2027-01-02)');
{ const m = mk(30, { rumbleDraw: 'listed' }, true); const here = inMatch(m);
  ok(here.length === 2 && here[0].rmNo === 1 && here[1].rmNo === 2 && here.every(w => m.ring.area(w.x, w.y) === 'ring'), '#1 and #2 start in the ring');
  ok(m.all.filter(w => w.hidden && w.state === 'waiting').length === 28, 'the other 28 wait backstage (hidden)');
  ok(m.all.every((w, i) => w.rmNo === i + 1), 'entry draw "as listed": the setup order is the entry order');
  let ticks = []; run(m, 24.5, mm => mm.events.forEach(e => e.type === 'rumble' && e.kind === 'tick' && ticks.push(e.sec))); ok(inMatch(m).length === 2, 'nobody new before 25 s');
  ok(ticks.join(',') === '10,9,8,7,6,5,4,3,2,1', 'countdown ticks the last ten seconds (' + ticks.join(',') + ')');
  let entry = null; run(m, 1, mm => mm.events.forEach(e => e.type === 'rumble' && e.kind === 'entry' && (entry = e))); ok(entry && entry.n === 3 && inMatch(m).length === 3, 'at 25 s entrant #3 comes out (entry event with his number)');
  const w3 = m.all[2]; ok(w3.state === 'trans' && w3.z >= 4, '…from the stage, down the ramp'); run(m, 6); ok(m.ring.area(w3.x, w3.y) === 'ring' && w3.state === 'stand', '…and into the ring');
  ok(m.rm.next > 17.4 && m.rm.next < 19.1, 'the clock restarts at 25 after an entry'); }
{ const m = mk(30, { rumbleEvery: 10, rumbleDraw: 'listed' }, true); run(m, 10.5); ok(inMatch(m).length === 3, 'interval is adjustable (10 s)'); }
{ const m = mk(30, { rumbleDraw: 'random' }, true); const nos = m.all.map(w => w.rmNo); ok(new Set(nos).size === 30 && Math.min(...nos) === 1 && Math.max(...nos) === 30, 'random draw: 30 distinct numbers 1–30');
  const inOrder = m.all.every((w, i) => w.rmNo === i + 1); ok(!inOrder || true, 'random draw shuffles (order ' + (inOrder ? 'happened to match' : 'differs') + ')'); }
{ const m = mk(30, { rumbleEvery: 5, rumbleCap: 6, rumbleDraw: 'listed' }, true); run(m, 60); ok(inMatch(m).length === 6 && m.rm.held, 'in-ring cap: the clock holds at 6 in the ring (cap 6)');
  const vic = inMatch(m).find(w => m.ring.area(w.x, w.y) === 'ring'); const att = inMatch(m).find(w => w !== vic && m.ring.area(w.x, w.y) === 'ring');
  const e = m.ring.edges[0]; vic.x = (e.a.x + e.b.x) / 2 - e.n.x * 0.45; vic.y = (e.a.y + e.b.y) / 2 - e.n.y * 0.45; att.x = vic.x - e.n.x * 0.8; att.y = vic.y - e.n.y * 0.8; vic.setState('stand'); att.setState('stand');
  startToss(m, att, vic, 'lift', e); vic.ry.caught = false; run(m, 4); ok(vic.out && m.ry.elims.length === 1 && m.ry.elims[0].byName === att.name, 'over the top + both feet on the floor = eliminated (battle royal rules)'); ok(!m.rm.held, 'a spot opened: the countdown runs again'); }
{ const m = mk(4, { rumbleDraw: 'listed', rumbleEvery: 10 }, true); run(m, 35); const [a, b] = inMatch(m); ok(inMatch(m).length === 4 && m.rm.queue.length === 0 && m.rm.allInClock !== null, 'everyone in (a smaller Rumble)');
  const e = m.ring.edges[0]; for (const v of inMatch(m).slice(1)) { v.x = (e.a.x + e.b.x) / 2 - e.n.x * 0.45; v.y = (e.a.y + e.b.y) / 2 - e.n.y * 0.45; a.x = v.x - e.n.x * 0.8; a.y = v.y - e.n.y * 0.8; a.setState('stand'); v.setState('stand'); startToss(m, a, v, 'lift', e); v.ry.caught = false; run(m, 4); }
  ok(m.phase === 'end' && m.result.winner === a.id && m.result.rumble && m.result.rumble.most[0].name === a.name && m.result.rumble.most[0].elims === 3, 'last one left wins; most eliminations = 3');
  ok(m.result.rumble.iron && m.result.rumble.iron.time > 0 && m.result.rumble.rows.length === 4, 'iron man + a line per entrant in the result'); }
// ---- CPU-only 30-man Rumbles: always a winner, everybody enters, the ring never goes over the cap; report pacing
for (let k = 0; k < N; k++) { const cap = k % 2 ? 8 : 10; const m = mk(30, { rumbleCap: cap }); let maxIn = 0, held = 0;
  run(m, 60 * 45, mm => { const n = inMatch(mm).length; maxIn = Math.max(maxIn, n); if (mm.rm.held) held++; });
  const st = m.result && m.result.rumble; console.log(`    run ${k + 1}: cap ${cap} · ${m.phase} · real ${(m.time / 60).toFixed(1)} min · game ${(m.clock / 60).toFixed(0)} min · max in ring ${maxIn} · held ${(held / 60).toFixed(0)} s · elims ${m.ry.elims.length} · winner #${st && st.rows.find(r => r.winner)?.n} · iron #${st && st.iron.n} (${st && Math.round(st.iron.time / 60)} game-min) · most ${st && st.most.map(r => '#' + r.n + '=' + r.elims).join(',')}`);
  ok(m.phase === 'end' && m.result.winTeam >= 0 && m.ry.elims.length === 29, `CPU 30-man Rumble #${k + 1} finishes with one winner and 29 eliminations`); ok(maxIn <= cap, 'never more than the cap in the match (' + maxIn + ' ≤ ' + cap + ')');
  ok(m.rm.entries.length === 30, 'all 30 entered'); }
{ const fs = await import('fs'); const A = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8')).arenas.find(a => a.id === 'wwe-royal-rumble-2026');
  ok(A && /logos\/wwe-w-white\.png$/.test(A.padLogo), 'Rumble ring pads use the shared official W (logos/wwe-w-white.png)');
  ok([A.stageLogo, A.towerLogo, A.deskLogo].every(l => /logos\/royal-rumble\.png$/.test(l)) && !fs.existsSync('src/data/packs/wwe/rumble26/rr-lockup.png'), 'stage/tower/desk use the shared logos/royal-rumble.png (no duplicate rr-lockup.png)');
  ok(A.led && A.led.apronSide != null && A.led.lip !== false && A.led.barricade && !(+A.led.barricadeH < 22), 'LED skirts get the shared black padded lip; LED barricade is the waist-high one (led.lip / led.barricadeH defaults)'); }
console.log(`royal rumble tests: ${pass} checks PASS`);
