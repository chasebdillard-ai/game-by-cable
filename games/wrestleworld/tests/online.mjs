// ONLINE Quick Match — Node tests (no browser, no network): protocol helpers, host->guest snapshot sync for every online match
// type (full CPU matches), gap/keyframe recovery, hostile snapshots, lock-up lag compensation, and the server
// (online/worker.js WWOnline: queue pairing, version check, malformed + rate limits, room relay, opponent-left, no-show)
// driven through a fake Durable Object context. Also checks wrangler.jsonc wires the Worker only to /ww-online/*.
import fs from 'fs'; import path from 'path';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
import { SnapWriter, SnapReader } from '../src/net/snap.js';
import { PROTO, ACTIONS, ONLINE_TYPES, encodeInput, decodeInput, validInput, parseMsg, validSetup } from '../src/net/proto.js';
import * as worker from '../online/worker.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
console.log('online tests');
try {
  // ---------- protocol ----------
  const inputSrc = fs.readFileSync(path.join(ROOT, 'src/input/input.js'), 'utf8'); const am = /export const ACTIONS = (\[[^\]]+\])/.exec(inputSrc);
  ok(am && JSON.stringify(JSON.parse(am[1].replace(/'/g, '"'))) === JSON.stringify(ACTIONS), 'proto ACTIONS = input.js ACTIONS (same bit order)');
  const p = { dx: -1, dy: 1, held: { weak: true, run: true }, pressed: { strong: true, pin: true } }; const e = encodeInput(p), d = decodeInput(e);
  ok(validInput(e) && d.dx === -1 && d.dy === 1 && d.held.weak && d.held.run && !d.held.med && d.pressed.strong && d.pressed.pin && !d.pressed.weak, 'controller state round-trips through 3 small numbers ' + JSON.stringify(e));
  ok(!validInput({ d: 9, h: 0, p: 0 }) && !validInput({ d: 1, h: -1, p: 0 }) && !validInput({ d: 1, h: 0, p: 5000 }) && !validInput({ d: '1', h: 0, p: 0 }) && !validInput({ d: 1, h: 0, p: 1, c: 'x' }), 'malformed inputs are rejected');
  ok(parseMsg('nope') === null && parseMsg('[1]') === null && parseMsg('{"x":1}') === null && parseMsg('{"t":1}') === null && parseMsg('{bad') === null && parseMsg('{"t":"s"}' + ' '.repeat(40000)) === null && parseMsg('{"t":"s"}').t === 's', 'parseMsg drops junk, arrays, missing type, oversize');
  const has = { wrestler: id => /^ok/.test(id), arena: id => id === 'ring' };
  ok(validSetup({ teams: [['ok1'], ['ok2']], arenaId: 'ring', type: 'normal', venue: 'arena', size: 'small' }, has) && !validSetup({ teams: [['ok1'], ['ok2']], arenaId: 'ring', type: 'royal', venue: 'arena', size: 'small' }, has) && !validSetup({ teams: [['ok1'], ['ok2'], ['ok3']], arenaId: 'ring', type: 'normal', venue: 'arena', size: 'small' }, has) && !validSetup({ teams: [['x'], ['ok2']], arenaId: 'ring', type: 'normal', venue: 'arena', size: 'small' }, has), 'guest only accepts singles setups with known wrestlers/ring and an online match type');
  ok(!ONLINE_TYPES.includes('royal') && !ONLINE_TYPES.includes('chamber') && !ONLINE_TYPES.includes('warcage') && ONLINE_TYPES.includes('normal'), 'online match types: ' + ONLINE_TYPES.join(', ') + ' (no battle royal / multi-man)');

  // ---------- snapshot sync, full CPU matches ----------
  const mk = id => normWrestler({ id, name: id, logic: { highfly: 60, weapons: 60 } });
  for (const type of ONLINE_TYPES) {
    const cfg = () => ({ teams: [[mk('A')], [mk('B')]], rules: Object.assign(defaultRules(), { type }), arena: defaultArena() });
    const H = new Match(cfg()), G = new Match(cfg()); const W = new SnapWriter(), R = new SnapReader(G); let steps = 0, bytes = 0, msgs = 0, maxd = 0, maxh = 0, evSent = 0, evGot = 0, ev = [];
    while (H.phase === 'fight' && steps < 60 * 60 * 12) { H.step([]); ev.push(...H.events); H.events.length = 0; steps++;
      if (steps % 3 === 0) { const s = JSON.stringify(W.write(H, ev)); evSent += ev.length; ev = []; bytes += s.length; msgs++; R.push(JSON.parse(s)); R.apply(H.time + 0.006); evGot += G.events.length; G.events.length = 0;
        for (let i = 0; i < 2; i++) { const a = H.all[i], b = G.all[i]; maxd = Math.max(maxd, Math.hypot(a.x - b.x, a.y - b.y)); for (const k in a.dmg) maxh = Math.max(maxh, Math.abs(a.dmg[k] - b.dmg[k])); if (a.state !== b.state) throw new Error(type + ': state ' + a.state + ' vs ' + b.state); } } }
    for (let k = 0; k < 3; k++) { H.step([]); const s = JSON.stringify(W.write(H, H.events)); H.events.length = 0; R.push(JSON.parse(s)); R.apply(H.time + 0.006); }
    ok(H.result && G.result && H.result.method === G.result.method && H.result.winTeam === G.result.winTeam && maxd < 0.011 && maxh < 0.011 && evGot >= evSent * 0.95 && G.all[0].stats.strikes === H.all[0].stats.strikes,
      `${type}: ${(steps / 3600).toFixed(1)} min match mirrored (${msgs} snapshots, avg ${Math.round(bytes / msgs)} B ≈ ${Math.round(bytes / msgs * 20 / 1024 * 10) / 10} KB/s) — max position diff ${maxd.toFixed(3)} m, damage ${maxh.toFixed(3)}, same finish "${H.result && H.result.method}", events ${evGot}/${evSent}, stats carried`);
  }
  { // a lost snapshot: the guest holds still until the next keyframe (<= 2 s), then follows again
    const cfg = () => ({ teams: [[mk('A')], [mk('B')]], rules: defaultRules(), arena: defaultArena() }); const H = new Match(cfg()), G = new Match(cfg()); const W = new SnapWriter(), R = new SnapReader(G); let dropped = 0, resumedAt = null, n0 = 0;
    for (let s = 1; s <= 60 * 8; s++) { H.step([]); H.events.length = 0; if (s % 3) continue; const msg = JSON.parse(JSON.stringify(W.write(H, []))); n0++; if (n0 === 20) { dropped = msg.n; continue; } const acc = R.push(msg); if (n0 > 20 && acc && resumedAt === null) resumedAt = msg.n; }
    ok(dropped && resumedAt && resumedAt - dropped <= 40 && R.push({ t: 's', n: 1, tm: 0 }) === false, `a lost snapshot (#${dropped}) is recovered at the next keyframe (#${resumedAt}); old/duplicate snapshots are ignored`);
    ok(R.push({ t: 's', n: 99999, k: 1, tm: 1, w: [1, 2, 3] }) === false && R.push({ t: 's', n: 99999, k: 1, tm: 1, o: new Array(500).fill({}) }) === false && R.push({ t: 's', n: 99999, k: 1, tm: 'x' }) === false, 'hostile snapshots (wrong wrestler count, 500 objects, bad time) are rejected');
  }
  { // lock-up timing for the online guest is judged on what they saw (lagT), capped at 0.4 s
    const cfg = () => ({ teams: [[mk('H')], [mk('G')]], ctrl: [[0], [1]], rules: defaultRules(), arena: defaultArena() });
    const tryLock = (lag, at) => { const m = new Match(cfg()); const [a, b] = m.all; a.x = -0.5; b.x = 0.5; a.y = b.y = 0; const L = { a, b, t: at, type: 'front', early: { a: false, b: false } }; a.setState('lockup'); b.setState('lockup'); m.lockups.push(L); b.lagT = lag;
      m.step([{ dx: 0, dy: 0, held: {}, pressed: {} }, { dx: 0, dy: 0, held: { med: true }, pressed: { med: true } }]); return m.lockups.length === 0 && !['lockup'].includes(b.state) && b.state !== 'stun' ? 'won' : m.lockups.length ? 'open' : 'other'; };
    const late = tryLock(0, 0.45), comp = tryLock(0.25, 0.45), capped = tryLock(5, 0.45);
    ok(late === 'open' && comp !== 'open' && capped === 'open', `guest press at host lock-up time 0.45 s: no lag = missed (${late}); seen 0.25 s behind = counts at 0.20 s (${comp}); claimed 5 s = capped at 0.4 s → too soon (${capped})`);
  }

  // ---------- server (online/worker.js) with a fake Durable Object context ----------
  ok(Object.keys(worker).sort().join(',') === 'WWOnline,default', 'worker module exports only the fetch handler + the Durable Object class (Workers refuses other exports)');
  const mkObj = () => { const ctx = { socks: [], alarms: [], acceptWebSocket(ws, tags) { ws._tags = tags; this.socks.push(ws); }, getWebSockets(tag) { return this.socks.filter(s => !s._closed && (!tag || s._tags.includes(tag))); }, storage: { setAlarm: async t => { ctx.alarms.push(t); } } }; return new worker.WWOnline(ctx, {}); };
  const sock = () => ({ out: [], _closed: false, _a: null, send(m) { this.out.push(JSON.parse(m)); }, close(c) { this._closed = true; this.code = c; }, serializeAttachment(a) { this._a = JSON.parse(JSON.stringify(a)); }, deserializeAttachment() { return this._a; } });
  const U = p => new URL('https://game.test' + p);
  { const L = mkObj(); const a = sock(), b = sock(), c = sock(), x = sock();
    L.accept(a, U('/ww-online/q')); L.accept(b, U('/ww-online/q')); L.accept(c, U('/ww-online/q')); L.accept(x, U('/ww-online/q'));
    await L.webSocketMessage(x, JSON.stringify({ t: 'hello', p: PROTO + 7, w: 'tna-moose', s: 'xxxxxxxx' })); ok(x.out[0] && x.out[0].t === 'err' && x.out[0].m === 'update' && x._closed, 'old/new game version: told to update, not paired');
    await L.webSocketMessage(a, '{garbage'); await L.webSocketMessage(a, JSON.stringify({ t: 'hello', p: PROTO, w: 'bad id with spaces <b>', s: 'aaaaaaaa' })); ok(a.out.length === 1 && a.out[0].t === 'err', 'malformed hello (bad wrestler id) refused, garbage ignored');
    a._a.st = 'new'; await L.webSocketMessage(a, JSON.stringify({ t: 'hello', p: PROTO, w: 'tna-moose', s: 'aaaaaaaa' })); await new Promise(r => setTimeout(r, 5));
    await L.webSocketMessage(b, JSON.stringify({ t: 'hello', p: PROTO, w: 'aew-mjf', s: 'bbbbbbbb' }));
    const ma = a.out.find(o => o.t === 'match'), mb = b.out.find(o => o.t === 'match');
    ok(ma && mb && ma.id === mb.id && /^[a-z0-9]{20}$/.test(ma.id) && ma.host === true && mb.host === false && ma.opp.w === 'aew-mjf' && mb.opp.w === 'tna-moose', 'two hellos are paired into one match id; the one who waited longest hosts; each gets the other\'s wrestler');
    ok(/^Player \d{4}$/.test(ma.tag) && ma.opp.tag === mb.tag && Object.keys(ma.opp).sort().join() === 's,tag,w', 'automatic tags ("' + ma.tag + '"); the opponent info is only tag + wrestler + random session id');
    ok(Object.keys(a._a).sort().join() === 'at,s,st,tag,w,x', 'what the server keeps per player (memory only): state, time, wrestler id, random session id, tag, avoid-id — nothing personal');
    // avoid: "find new opponent" isn't paired with the last opponent straight away
    const d1 = sock(), d2 = sock(); L.accept(d1, U('/ww-online/q')); L.accept(d2, U('/ww-online/q'));
    await L.webSocketMessage(d1, JSON.stringify({ t: 'hello', p: PROTO, w: 'tna-moose', s: 'dddddddd1', x: 'eeeeeeee2' })); await L.webSocketMessage(d2, JSON.stringify({ t: 'hello', p: PROTO, w: 'aew-mjf', s: 'eeeeeeee2' }));
    ok(!d1.out.some(o => o.t === 'match'), '"find new opponent": not re-paired with the last opponent at once');
    d1._a.at -= 16000; d2._a.at -= 16000; L.pairUp(); ok(d1.out.some(o => o.t === 'match') && d2.out.some(o => o.t === 'match'), '…but after 15 s with nobody else they get each other again');
    // flood: more than 10 lobby messages a second are dropped; repeated floods close the socket
    const f = sock(); L.accept(f, U('/ww-online/q')); for (let i = 0; i < 300; i++) { await L.webSocketMessage(f, '{"t":"ping","c":1}'); if (i % 40 === 39) L.rate.get(f).t -= 1000; }
    ok(f.out.length <= 80 && f._closed, `lobby flood: ${f.out.length}/300 answered, socket closed`);
    const st = await L.fetch(new Request('https://game.test/ww-online/stats')).then(r => r.json()).catch(() => null); ok(st && st.ok && typeof st.searching === 'number', 'stats endpoint: players searching = ' + (st && st.searching));
  }
  { const R = mkObj(); const h = sock(), g = sock(), z = sock(); R.accept(h, U('/ww-online/m/abcdefghijklmnopqrst?r=h')); ok(R.ctx.alarms.length === 1, 'room: first player in → 20 s no-show alarm');
    R.accept(g, U('/ww-online/m/abcdefghijklmnopqrst?r=g')); ok(h.out[0].t === 'ready' && g.out[0].t === 'ready', 'room: both in → "ready" to both');
    ok(R.accept(z, U('/ww-online/m/abcdefghijklmnopqrst?r=x')) && !z._tags, 'room: unknown role refused');
    await R.webSocketMessage(h, JSON.stringify({ t: 's', n: 1 })); await R.webSocketMessage(g, JSON.stringify({ t: 'i', d: 4, h: 0, p: 0 })); ok(g.out[1].t === 's' && h.out[1].t === 'i', 'room relays host snapshots → guest and guest inputs → host');
    await R.webSocketMessage(g, JSON.stringify({ t: 'i', pad: 'x'.repeat(5000) })); await R.webSocketMessage(g, 'not json'); ok(h.out.length === 2, 'room drops oversize guest messages and non-JSON');
    for (let i = 0; i < 200; i++) await R.webSocketMessage(g, '{"t":"i","d":4,"h":0,"p":0}'); ok(h.out.length < 2 + 80, `room rate limit: ${h.out.length - 2}/200 guest messages in one second relayed`);
    R.rate.clear(); await R.webSocketClose(g, 1001, ''); ok(h.out[h.out.length - 1].t === 'left', 'guest disconnects → host is told "left" (forfeit)');
    const R2 = mkObj(); const h2 = sock(); R2.accept(h2, U('/ww-online/m/bbbbbbbbbbbbbbbbbbbb?r=h')); await R2.alarm(); ok(h2.out.some(o => o.t === 'left' && o.noshow), 'opponent never connects → "left" (no-show) after the alarm'); }

  // ---------- wrangler.jsonc ----------
  const wr = JSON.parse(fs.readFileSync(path.join(ROOT, '../../wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/mg, ''));
  ok(wr.name === 'game' && wr.main === 'games/wrestleworld/online/worker.js' && fs.existsSync(path.join(ROOT, '../..', wr.main)) && wr.assets.directory === './site' && wr.assets.not_found_handling === '404-page' && JSON.stringify(wr.assets.run_worker_first) === '["/ww-online/*","/ww-community/*","/ww-account/*"]',
    'wrangler.jsonc: same Worker "game" + ./site assets; the script runs only for /ww-online/* and /ww-community/* (everything else stays static)');
  ok(wr.durable_objects.bindings[0].name === 'WW_ONLINE' && wr.durable_objects.bindings[0].class_name === 'WWOnline' && wr.migrations[0].new_sqlite_classes[0] === 'WWOnline', 'Durable Object WW_ONLINE → WWOnline (SQLite class: Workers Free plan)');
  const ww = fs.readFileSync(path.join(ROOT, 'online/worker.js'), 'utf8'); ok(new RegExp('const PROTO = ' + PROTO + ';').test(ww), 'server and game speak the same protocol version (' + PROTO + ')');
  console.log(`online: ${n} checks passed`);
} catch (e) { console.error(e.stack || e); process.exitCode = 1; }
