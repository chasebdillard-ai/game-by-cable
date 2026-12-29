// Balance report: runs N CPU-vs-CPU matches per case and prints finish rate, methods and average game minutes.
// Usage: node tools/balance.mjs [N] [caseJSON]
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
const N = +process.argv[2] || 12;
const mk = (n, o = {}) => normWrestler(Object.assign({ id: n, name: n }, o));
const R = () => Math.round(20 + Math.random() * 70);
function one(c) { const size = c.size || 1; const rules = Object.assign(defaultRules(), c.rules || {});
  const teams = (c.teamSizes || [size, size]).map((n, t) => Array.from({ length: n }, (_, i) => mk('W' + t + i, { logic: { highfly: R(), weapons: R(), submission: R(), aggression: R(), pinEager: R() } })));
  const m = new Match({ teams, rules, arena: Object.assign(defaultArena(), { sides: c.sides || 4, double: !!c.double }), title: c.title });
  let steps = 0; const max = 60 * 60 * 15; while (m.phase === 'fight' && steps < max) { m.step([]); m.events.length = 0; steps++; } return m; }
const cases = process.argv[3] ? [JSON.parse(process.argv[3])] : [{}, { rules: { type: 'submission' } }, { rules: { type: 'fca' } }, { rules: { type: 'cage' } }, { rules: { type: 'ladder' } }, { rules: { type: 'nodq', barbed: true } }, { size: 2 }, { teamSizes: [1, 1, 1], rules: { type: 'royal' } }, { teamSizes: [1, 1, 1, 1, 1, 1], rules: { type: 'royal' } }, { size: 2, rules: { type: 'ladder', tornado: true } }, { size: 3, rules: { type: 'warcage' } }, { size: 1, rules: { type: 'warcage' } }];
for (const c of cases) { const meth = {}; let fin = 0, mins = 0, real = 0;
  for (let i = 0; i < N; i++) { const m = one(c); const r = m.result; const k = r ? r.method : 'none'; meth[k] = (meth[k] || 0) + 1; if (r && !/Time|none/.test(k)) { fin++; mins += r.clock / 60; real += m.time; } }
  console.log(JSON.stringify(c).padEnd(48), `finish ${fin}/${N}`, `avg ${(mins / (fin || 1)).toFixed(1)} game-min / ${(real / (fin || 1) / 60).toFixed(1)} real-min`, JSON.stringify(meth)); }
