// No draws, no time limits (Chase, 2026-12-28): every CPU-vs-CPU match in every match type must end with a winner.
// Runs N sims per type (default 20) and asserts 100% decisive finishes, no internal safety-cap hits and a sensible
// median length. node tests/finish.mjs [N]
import assert from 'assert/strict';
import { Match, SAFETY_CAP } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
const N = +process.argv[2] || 20; const ONLY = process.argv[3];
const R = () => Math.round(20 + Math.random() * 70);
export const FINISH_CASES = [
  ['Normal', { type: 'normal' }], ['No DQ', { type: 'nodq' }], ['Submission', { type: 'submission' }], ['Falls Count Anywhere', { type: 'fca' }],
  ['Steel Cage', { type: 'cage' }], ['Ladder', { type: 'ladder' }], ['Barbed wire', { type: 'nodq', barbed: true }], ['WarCage 1v1', { type: 'warcage' }],
  ['Tag', { type: 'normal' }, 2], ['Tornado tag', { type: 'normal', tornado: true }, 2], ['Triple Threat', { type: 'normal' }, 1, 3], ['Fatal 4-Way', { type: 'normal' }, 1, 4],
  ['WarCage 3v3', { type: 'warcage', staggered: true, entryEvery: 0.5 }, 3], ['Ladder tag', { type: 'ladder', tornado: true }, 2],
  ['Chamber of Elimination', { type: 'chamber', entryEvery: 1 }, 1, 6], ['Chamber tag', { type: 'chamber', entryEvery: 1 }, 2, 6], ['Tables', { type: 'tables' }], ['Tables tag', { type: 'tables' }, 2],
  ['Battle Royal 3-man', { type: 'royal' }, 1, 3], ['Battle Royal 6-man', { type: 'royal' }, 1, 6],
  ['Steel Asylum 1v1', { type: 'asylum' }, 1, 2], ['Steel Asylum 6-man', { type: 'asylum' }, 1, 6],
  ['Punjabi Prison 1v1', { type: 'punjabi' }, 1, 2], ['Punjabi Prison Triple Threat', { type: 'punjabi' }, 1, 3],
  ['Royal Rumble 10-man', { type: 'rumble', rumbleEvery: 10 }, 1, 10]];
export function simOne(rules, size = 1, sides = 2) {
  const teams = Array.from({ length: sides }, (_, ti) => Array.from({ length: size }, (_, k) => normWrestler({ id: 'W' + ti + k, name: 'W' + ti + k, logic: { highfly: R(), weapons: R(), submission: R(), aggression: R(), pinEager: R() } })));
  const m = new Match({ teams, rules: Object.assign(defaultRules(), rules), arena: defaultArena() });
  let s = 0; while (m.phase === 'fight' && s < 60 * 60 * 60) { m.step([]); m.events.length = 0; s++; } return m; }
if (process.argv[1] && process.argv[1].endsWith('finish.mjs')) main();
function main() {
{ const m = simOne.__mk ? null : new Match({ teams: [[normWrestler({ id: 'a', name: 'a' })], [normWrestler({ id: 'b', name: 'b' })]], rules: defaultRules(), arena: defaultArena() });
  m.endMatch(-1, 'Double Count-Out', []); assert.equal(m.phase, 'fight', 'a double count-out never ends the match'); assert.equal(m.rules.dq, false); assert.equal(m.rules.countout, false); assert.equal(m.restarts, 1);
  assert.equal('timeLimit' in defaultRules(), false, 'no time-limit setting'); console.log('  ✓ double count-out → the ref restarts it as No DQ / no count-out; no time-limit rule'); }
let fails = 0; console.log(`finish tests: ${N} CPU sims per match type, no draws / no time limits`);
for (const [name, rules, size, sides] of FINISH_CASES) { if (ONLY && !name.toLowerCase().includes(ONLY)) continue; const mins = []; const meth = {}; let bad = 0;
  for (let i = 0; i < N; i++) { const m = simOne(rules, size, sides); const r = m.result; const ok = r && r.winTeam >= 0 && !m.capped && !/draw/i.test(r.method); if (!ok) bad++; meth[r ? r.method : 'none'] = (meth[r ? r.method : 'none'] || 0) + 1; mins.push(r ? r.clock / 60 : 999); }
  mins.sort((a, b) => a - b); const med = mins[mins.length >> 1];
  const good = bad === 0 && med >= 3 && med <= 25; if (!good) fails++;
  console.log(`  ${good ? '✓' : '✗'} ${name.padEnd(22)} ${N - bad}/${N} decisive · median ${med.toFixed(1)} game-min · max ${mins[mins.length - 1].toFixed(1)} · ${JSON.stringify(meth)}`); }
assert.equal(fails, 0, 'some match types did not always finish with a winner (safety cap is ' + SAFETY_CAP + ' game-min)');
console.log('finish tests: PASS');
}
