// WarCage (two rings, one roofed cage): the CPU uses BOTH rings. Measures wrestler-time per ring and how often both rings
// have a fight going at once (after everyone is in). node tests/warcage.mjs [N]
import assert from 'assert/strict';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
const N = +process.argv[2] || 6; console.log('warcage tests');
for (const size of [3, 4]) { const tot = [0, 0]; let both = 0, after = 0, fin = 0;
  for (let i = 0; i < N; i++) { const teams = [0, 1].map(t => Array.from({ length: size }, (_, k) => normWrestler({ id: 'W' + t + k, name: 'W' + t + k })));
    const m = new Match({ teams, rules: Object.assign(defaultRules(), { type: 'warcage', staggered: true, entryEvery: 0.5 }), arena: defaultArena() }); const R = m.ring; let s = 0;
    while (m.phase === 'fight' && s < 60 * 60 * 40) { m.step([]); m.events.length = 0; s++; const per = [0, 0]; for (const w of m.all) { if (w.out || w.state === 'waiting' || w.hidden) continue; per[R.rings.indexOf(R.ringAt(w.x, w.y))]++; } tot[0] += per[0]; tot[1] += per[1]; if (m.beyond) { after++; if (per[0] >= 2 && per[1] >= 2) both++; } }
    if (m.result && m.result.winTeam >= 0) fin++; }
  const a = tot[0] / (tot[0] + tot[1]), b = 1 - a, bothP = both / Math.max(1, after);
  console.log(`  ${size}v${size}: ring A ${(a * 100).toFixed(0)}% · ring B ${(b * 100).toFixed(0)}% of wrestler-time · fights in both rings at once ${(bothP * 100).toFixed(0)}% of the time after the lockdown · ${fin}/${N} finished`);
  assert.ok(a >= 0.25 && b >= 0.25, 'each ring gets at least 25% of wrestler-time'); assert.ok(bothP >= 0.25, 'separate fights in both rings'); assert.equal(fin, N); }
console.log('warcage tests: PASS');
