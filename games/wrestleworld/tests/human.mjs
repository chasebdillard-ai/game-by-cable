// Drives Player 1 through the same input interface a keyboard/gamepad uses: walk in, time the grapple, pin.
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
const mk = n => normWrestler({ id: n, name: n });
const r = defaultRules(); r.difficulty = 'easy';
const m = new Match({ teams: [[mk('P1')], [mk('CPU')]], ctrl: [[0], ['cpu']], rules: r, arena: defaultArena() });
const me = m.teams[0][0], cpu = m.teams[1][0]; let wins = 0, locks = 0, n = 0, lastLock = null;
while (m.phase === 'fight' && n < 60 * 60 * 8) { n++;
  const inp = { dx: 0, dy: 0, held: {}, pressed: {} };
  // screen-space direction toward the opponent (world->screen: u = x - y, v = x + y)
  const wx = cpu.x - me.x, wy = cpu.y - me.y, u = wx - wy, v = wx + wy; if (Math.hypot(wx, wy) > 0.5) { inp.dx = Math.abs(u) > Math.abs(v) * 0.4 ? Math.sign(u) : 0; inp.dy = Math.abs(v) > Math.abs(u) * 0.4 ? Math.sign(v) : 0; }
  const L = m.lockups.find(l => l.a === me || l.b === me); if (L && L !== lastLock) { lastLock = L; locks++; } if (L && L.t > 0.16 && L.t < 0.2) inp.pressed[cpu.dmgRatio() > 0.3 ? 'strong' : 'med'] = true;
  if (cpu.state === 'down' && cpu.dmgRatio() > 0.4) inp.pressed.pin = true; else if (cpu.state === 'down' && n % 40 === 0) inp.pressed.weak = true;
  if (m.pins && m.pins.def === me && n % 4 === 0) inp.pressed.weak = true; // mash to kick out
  if (m.subs && m.subs.def === me && n % 4 === 0) inp.pressed.med = true;
  const before = me.stats.grapples; m.step([inp]); if (me.stats.grapples > before) wins++; m.events.length = 0; }
console.log(`human P1: ${locks} lock-ups, ${wins} grapples won, result:`, m.result && `${m.result.method} → team ${m.result.winTeam}`, `(${(n / 60).toFixed(0)}s)`);
process.exitCode = m.result ? 0 : 1;
