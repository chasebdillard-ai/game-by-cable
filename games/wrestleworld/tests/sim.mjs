// Headless engine smoke test: CPU vs CPU matches across rule sets, no browser needed.
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
const mk = (n, o = {}) => normWrestler(Object.assign({ id: n, name: n }, o));
export function run(opts = {}) {
  const size = opts.size || 1; const rules = Object.assign(defaultRules(), opts.rules || {});
  const teams = Array.from({ length: opts.n || 2 }, (_, t) => t).map(t => Array.from({ length: size }, (_, i) => mk('W' + t + i, { logic: { highfly: 60, weapons: 60, submission: 40 } })));
  const m = new Match({ teams, rules, arena: Object.assign(defaultArena(), { sides: opts.sides || 4 }) });
  let steps = 0; const max = 60 * 60 * (opts.maxMin || 12);
  while (m.phase === 'fight' && steps < max) { m.step([]); m.events.length = 0; steps++; }
  return { m, steps };
}
const quick = process.argv.includes('--quick');
const cases = quick ? [{ maxMin: 6 }, { size: 2, maxMin: 6 }, { rules: { type: 'cage' }, maxMin: 6 }, { n: 6, rules: { type: 'royal' }, maxMin: 6 }] : process.argv[2] && process.argv[2] !== '--quick' ? [JSON.parse(process.argv[2])] : [{}, { size: 2 }, { rules: { type: 'submission' } }, { rules: { type: 'fca' } }, { rules: { type: 'cage' } }, { rules: { type: 'ladder' } }, { rules: { barbed: true, type: 'nodq' } }, { size: 3, rules: { tornado: true } }, { size: 6 }, { sides: 6 }, { n: 6, rules: { type: 'royal' } }, { n: 3, sides: 6, rules: { type: 'royal', barbed: true } }];
let fail = 0;
for (const c of cases) {
  try { const { m, steps } = run(c); const r = m.result; console.log(JSON.stringify(c), '->', r ? `${r.method} team ${r.winTeam} in ${(r.clock / 60).toFixed(1)} game-min (${(steps / 60).toFixed(0)}s real) rating ${r.rating}★` : 'NO RESULT');
    if (!r && !quick) fail++; if (!r && quick) console.log('  (no finish inside the quick cap — engine ran without errors)'); } catch (e) { console.log(JSON.stringify(c), 'ERROR', e.stack); fail++; }
}
process.exitCode = fail ? 1 : 0;
