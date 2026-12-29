// Debug tracer: prints wrestler states every N seconds for one CPU match. node tools/trace.mjs '{"rules":{"type":"ladder"}}' [everySec] [maxMin]
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
const c = JSON.parse(process.argv[2] || '{}'), every = +process.argv[3] || 5, maxMin = +process.argv[4] || 6;
const size = c.size || 1; const teams = [0, 1].map(t => Array.from({ length: size }, (_, i) => normWrestler({ id: 'W' + t + i, name: 'W' + t + i })));
const m = new Match({ teams, rules: Object.assign(defaultRules(), c.rules || {}), arena: Object.assign(defaultArena(), { sides: c.sides || 4 }) });
const f = n => n.toFixed(1); let s = 0; const ev = new Map();
while (m.phase === 'fight' && s < maxMin * 3600) { m.step([]); for (const e of m.events) if (e.type === 'banner') console.log(f(m.time), 'BANNER', e.text); m.events.length = 0; s++;
  if (s % (every * 60) === 0) console.log(f(m.time), m.all.map(w => `${w.name}:${w.state}@${f(w.x)},${f(w.y)},${f(w.z)} ${w.held ? '[' + w.held.type + ']' : ''}${w.grab ? ' g' + w.grab.grips : ''}`).join(' | '), 'objs', m.objects.map(o => o.type[0] + o.state[0] + '(' + f(o.x) + ',' + f(o.y) + ')').join(' ')); }
console.log('RESULT', JSON.stringify(m.result));
