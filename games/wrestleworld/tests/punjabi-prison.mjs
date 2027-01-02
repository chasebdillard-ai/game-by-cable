// Punjabi Prison (match type 'punjabi', owner 2027-01-01): a four-sided bamboo inner cage on the apron (16 ft, a door + referee
// on every side) inside a roofless octagonal bamboo wall on the floor (20 ft, no doors, spiked top). Escape only: out of BOTH cages
// and first with his feet on the arena floor wins. Doors open on request for 60 s, then lock for good.
// Node part: listed + rules, forced four-sided ring, 2–4 wrestlers, asking a ref / 60-second countdown / lock, through a door, climb
// over the inner cage, floor fight kept between the cages, outer climb + spikes + feet on the floor = win, strap speeds the climb,
// pulled down / knocked off / legs yanked / dragged back through a door, CPU vs CPU (1v1 and Triple Threat) always finishes by the
// escape with both the door and the climbing route seen, title rules, kept out of online, save schema, structure spec.
// Browser part (skips without Playwright): Exhibition + CPU vs CPU setup (match type, Wrestlers 2–4, help line), the match starts,
// bamboo drawn (inner walls + octagon layers), door countdown on the HUD, the escape plays through the real renderer, no page errors,
// phone / TV sizes. node tests/punjabi-prison.mjs [N]
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena, effectiveRules, RULE_TYPES } from '../src/data/data.js';
import { PUNJABI, PJ_METHOD, PJ_STATES, pjGeo, pjZone, doorAt } from '../src/engine/punjabi.js';
import { titleRules } from '../src/data/titles.js';
import { ONLINE_TYPES, validSetup } from '../src/net/proto.js';
import { RING_Z } from '../src/engine/ring.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const N = +process.argv[2] || 8;
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
const W = (id, o = {}) => normWrestler(Object.assign({ id, name: id }, o));
const mk = (k = 2, arena = {}) => { const teams = Array.from({ length: k }, (_, i) => [W('S' + i)]);
  const m = new Match({ teams, rules: Object.assign(defaultRules(), { type: 'punjabi' }), arena: Object.assign(defaultArena(), arena), ctrl: teams.map(() => ['cpu']) });
  for (const w of m.all) { w.brain = null; w.ctrl = 9; } return m; };
const idle = { dx: 0, dy: 0, held: {}, pressed: {} };
const press = (w, p) => { w.ctrl = 0; return [{ dx: 0, dy: 0, held: {}, pressed: p }]; };
const run = (m, sec, inp = []) => { for (let i = 0; i < sec * 60 && m.phase === 'fight'; i++) { m.step(inp); m.events.length = 0; } };
const until = (m, w, st, sec, inp) => { for (let i = 0; i < sec * 60 && w.state !== st && m.phase === 'fight'; i++) { m.step(inp ? inp(i) : [idle]); m.events.length = 0; } return w.state === st; };
/** stand w inside the ropes at edge i, `along` of the way along it */
const atRopes = (m, w, i, along, back = 0.4) => { const e = m.ring.edges[i]; w.x = e.a.x + (e.b.x - e.a.x) * along - e.n.x * back; w.y = e.a.y + (e.b.y - e.a.y) * along - e.n.y * back; w.z = RING_Z; w.dir = Math.atan2(e.n.y, e.n.x); w.setState('stand'); return e; };
/** put w on the floor between the cages by the outer wall's long side k */
const atOuter = (m, w, k = 0, back = 1.0, along = 0.5) => { const G = pjGeo(m.ring), S = G.sides.filter(s => s.long)[k]; const x = S.a.x + (S.b.x - S.a.x) * along, y = S.a.y + (S.b.y - S.a.y) * along; w.x = x - S.n.x * back; w.y = y - S.n.y * back; w.z = 0; w.pjMid = true; w.setState('stand'); return S; };
let failed = false;
console.log('punjabi prison tests');
try {
  // ---- listed + rules
  ok(RULE_TYPES.some(([id, name]) => id === 'punjabi' && name === 'Punjabi Prison'), 'match type "Punjabi Prison" is listed (Exhibition / CPU vs CPU / tournaments read RULE_TYPES)');
  { const r = effectiveRules(Object.assign(defaultRules(), { type: 'punjabi', weapons: false }), 2); ok(r.punjabi && !r.pins && !r.subs && !r.dq && !r.countout && r.weapons && r.cage && r.escape === 'off', 'rules: escape only — no pinfalls, submissions, DQ or count-outs; weapons between the cages; nobody leaves the ring through the ropes'); }
  { const d = JSON.stringify(RULE_TYPES.find(t => t[0] === 'punjabi')) + titleRules('punjabi').text; ok(!/WWE|WWF|TNA/.test(d), 'no promotion name in the match name / description'); }
  ok(/escape both bamboo cages/.test(titleRules('punjabi', { sides: 3 }).text) && /gets out first/.test(titleRules('punjabi', { sides: 3 }).text), 'title rules: first one out wins the title (Triple Threat: the champion need not be beaten)');
  for (const k of [2, 3, 4]) { const m = mk(k, { sides: 6, double: true }); ok(m.ring.sides === 4 && !m.ring.multi && m.all.length === k && m.tornado && m.all.every(w => m.ring.area(w.x, w.y) === 'ring' && w.legal) && !m.door && !m.cage && m.pj.doors.length === 4, `${k} wrestlers: four-sided ring (a 6-sided / double ring is turned into it), everyone inside, four doors, every man for himself`); }
  { const m = mk(2); const [a, b] = m.all; b.setState('down', { downT: 9 }); a.x = b.x + 0.5; a.y = b.y; m.startPin(a, b); ok(!m.pins, 'no pinfalls'); }
  { const m = mk(2); const [a] = m.all; atRopes(m, a, 0, 0.25); for (let i = 0; i < 120; i++) { m.step([{ dx: 1, dy: 0, held: {}, pressed: {} }]); m.events.length = 0; } ok(m.ring.area(a.x, a.y) === 'ring', 'the inner cage keeps everyone in the ring (no leaving through the ropes)'); }
  // ---- geometry
  { const m = mk(2), G = pjGeo(m.ring); ok(G.sides.length === 8 && G.sides.filter(s => s.long).length === 4 && G.Af > G.Aw + 2 && G.verts.every(v => G.octSd(v.x, v.y) < 1e-6 && m.ring.sd(v.x, v.y) > m.ring.apronW + 1) && m.ring.verts.every((v, i) => G.octSd(m.ring.apron[i].x, m.ring.apron[i].y) < -0.9), `outer wall: octagon (4 long sides along the ring, 4 chamfered corners), ${(G.Af - G.Aw).toFixed(2)} m of floor between the cages, ≥ 0.9 m past every apron corner`);
    ok(PUNJABI.outerH > PUNJABI.innerH && Math.abs(PUNJABI.innerH / PUNJABI.outerH - 16 / 20) < 0.01 && PUNJABI.spikeH > 8 && PUNJABI.doorTime === 60, 'heights: inner 16 ft over the apron, outer 20 ft over the floor (same scale), spiked top, doors open 60 s'); }
  // ---- doors: ask, 60-second countdown, through, lock
  { const m = mk(2); const [a, b] = m.all; b.setState('down', { downT: 999 }); const e = atRopes(m, a, 1, 0.5, 0.6); const d = doorAt(m, a); ok(d && d.i === 1 && d.state === 'closed', 'standing at a door inside the ring: that door (closed)');
    m.step(press(a, { use: true })); m.events.length = 0; ok(a.state === 'pjAsk' && d.state === 'unlocking', 'USE at a closed door → asks the referee to open it');
    run(m, 1.2, [idle]); ok(d.state === 'open' && Math.abs(d.t - 60) < 1, 'the referee unlocks it: open with a 60-second countdown');
    run(m, 5, [idle]); ok(d.state === 'open' && d.t < 56 && d.t > 54, 'the countdown runs');
    a.setState('stand'); atRopes(m, a, 1, 0.5, 0.6); m.step(press(a, { use: true })); m.events.length = 0; ok(a.state === 'pjDoor', 'USE at an open door → goes through it');
    ok(until(m, a, 'stand', 3) && pjZone(m, a) === 'mid' && m.ring.area(a.x, a.y) === 'floor' && a.z < 1 && m.pj.doorUses === 1, 'out through the doorway, down onto the floor between the cages');
    run(m, 60, [idle]); ok(d.state === 'locked' && m.phase === 'fight', 'when the 60 seconds run out the referee shuts and locks it');
    const c = m.all[1]; c.setState('stand'); atRopes(m, c, 1, 0.5, 0.6); m.step([idle, { dx: 0, dy: 0, held: {}, pressed: { use: true } }].map((q, i) => (m.all[i].ctrl = i, q))); ok(d.state === 'locked' && c.state === 'pjIn', 'a locked door stays locked for the rest of the match (USE there climbs instead)'); }
  { const m = mk(2); const [a, b] = m.all; b.setState('down', { downT: 999 }); atRopes(m, a, 2, 0.5, 0.6); m.step(press(a, { use: true })); run(m, 1.2, [idle]); const d = m.pj.doors[2];
    a.setState('stand'); atRopes(m, a, 2, 0.35, 2.2); run(m, 62, [idle]); ok(d.state === 'locked' && !d.through, 'nobody goes through in time → locked for good'); }
  { const m = mk(2); const [a, b] = m.all; const d = m.pj.doors[0]; d.state = 'open'; d.t = 30; atRopes(m, a, 0, 0.5, 0.6); m.step(press(a, { use: true })); m.events.length = 0; ok(a.state === 'pjDoor', 'going through');
    b.x = a.x - m.ring.edges[0].n.x * 1.0; b.y = a.y - m.ring.edges[0].n.y * 1.0; b.setState('stand'); m.step([idle, { dx: 0, dy: 0, held: {}, pressed: { use: true } }].map((q, i) => (m.all[i].ctrl = i, q))); ok(a.state === 'stun' && m.ring.area(a.x, a.y) === 'ring' && pjZone(m, a) === 'in', 'USE by a man behind him → dragged back into the ring through the door'); }
  // ---- climbing the inner cage
  { const m = mk(2); const [a, b] = m.all; b.setState('down', { downT: 999 }); atRopes(m, a, 3, 0.25); m.step(press(a, { use: true })); m.events.length = 0; ok(a.state === 'pjIn', 'USE at the ropes away from the doors and corners → climbs the inner cage');
    ok(until(m, a, 'pjOverIn', 20, i => press(a, i % 8 === 0 ? { use: true } : {})) && a.z > RING_Z + PUNJABI.innerH - PUNJABI.reach, 'climbs to the top of the inner cage');
    ok(until(m, a, 'pjDownIn', 4) && m.ring.sd(a.x, a.y) > m.ring.apronW, 'over the top onto the outside face');
    ok(until(m, a, 'stand', 10) && pjZone(m, a) === 'mid' && a.z < 1 && m.pj.how[a.id] === 'top', 'climbs down the outside to the floor between the cages (out over the top)'); }
  { const m = mk(2); const [a, b] = m.all; atRopes(m, a, 3, 0.25); m.step(press(a, { use: true })); run(m, 0.6, [idle]); const e = m.ring.edges[3]; b.x = a.x - e.n.x * 1.2; b.y = a.y - e.n.y * 1.2; b.setState('stand');
    m.step([idle, { dx: 0, dy: 0, held: {}, pressed: { use: true } }].map((q, i) => (m.all[i].ctrl = i, q))); ok(a.state === 'pjFall', 'USE by a man low on the inner wall → pulled down'); ok(until(m, a, 'down', 2) && m.ring.area(a.x, a.y) === 'ring', 'lands on the mat inside the ring'); }
  { const m = mk(2); const [a, b] = m.all; atRopes(m, a, 3, 0.3); m.step(press(a, { use: true })); run(m, 0.5, []); const e = m.ring.edges[3]; b.x = a.x - e.n.x * 1.0; b.y = a.y - e.n.y * 1.0; b.dir = Math.atan2(e.n.y, e.n.x); b.setState('stand');
    m.strikeHit(b, { id: 'punch', a: { reach: 1.2 } }); ok(a.state === 'pjFall', 'a strike at a man low on the wall knocks him off'); }
  { const m = mk(2); const [a, b] = m.all; atRopes(m, a, 3, 0.3); m.step(press(a, { use: true })); a.z = RING_Z + 60; a.t = 1; atRopes(m, b, 3, 0.33); m.all[1].ctrl = 1; m.step([idle, { dx: 0, dy: 0, held: {}, pressed: { use: true } }]); b.t = 1; b.z = RING_Z + 20;
    m.step([idle, { dx: 0, dy: 0, held: {}, pressed: { use: true } }].map((q, i) => (m.all[i].ctrl = i, q))); ok(a.state === 'pjFall' && a.fallZone === 'in', 'USE from the wall under a man above → yanks his legs, he drops back into the ring'); }
  // ---- between the cages: kept there, outer climb, spikes, feet on the floor = win
  { const m = mk(2); const [a, b] = m.all; b.setState('down', { downT: 999 }); atOuter(m, a, 0, 1.2); const G = pjGeo(m.ring); for (let i = 0; i < 90; i++) { m.step([{ dx: -1, dy: -1, held: {}, pressed: {} }]); m.events.length = 0; }
    ok(m.ring.sd(a.x, a.y) >= m.ring.apronW + 0.55 && G.octSd(a.x, a.y) <= -0.45 && m.ring.area(a.x, a.y) === 'floor', 'the floor fight stays between the cages (no climbing back onto the apron, no walking through the outer wall)'); }
  { const m = mk(2); const [a, b] = m.all; b.setState('down', { downT: 999 }); const S = atOuter(m, a, 1, 1.0); const G = pjGeo(m.ring); m.step(press(a, { use: true })); m.events.length = 0; ok(a.state === 'pjOut', 'USE at the outer wall → climbs it');
    ok(until(m, a, 'pjSpikes', 25, i => press(a, i % 8 === 0 ? { use: true } : {})) && a.z > PUNJABI.outerH - PUNJABI.reach, 'climbs to the spiked top of the outer wall');
    ok(until(m, a, 'pjDownOut', 4) && G.octSd(a.x, a.y) > 0, 'over the spikes onto the outside');
    run(m, 8, [idle]); ok(m.phase === 'end' && m.result.method === PJ_METHOD && m.result.winner === a.id && a.z === 0 && G.octSd(a.x, a.y) > 0.3, 'down the outside, feet on the arena floor: wins — "' + PJ_METHOD + '"'); }
  { const mkT = strap => { const m = mk(2); const [a, b] = m.all; b.setState('down', { downT: 999 }); atOuter(m, a, 2, 1.0); if (strap) { const o = m.objects.find(x => x.skin === 'strap'); o.state = 'held'; o.holder = a; a.held = o; } m.step(press(a, { use: true })); let t = 0; while (a.state === 'pjOut' && t < 60 * 30) { m.step([idle]); m.events.length = 0; t++; } return t; };
    const plain = mkT(false), strap = mkT(true); ok(strap < plain * 0.8, `a strap thrown over the top speeds the outer climb (${(strap / 60).toFixed(1)} s vs ${(plain / 60).toFixed(1)} s)`); }
  { const m = mk(2); const [a, b] = m.all; atOuter(m, a, 0, 1.0); m.step(press(a, { use: true })); run(m, 0.6, [idle]); b.pjMid = true; b.x = a.x; b.y = a.y; const S = pjGeo(m.ring).sides.filter(s => s.long)[0]; b.x -= S.n.x * 1.2; b.y -= S.n.y * 1.2; b.z = 0; b.setState('stand');
    m.step([idle, { dx: 0, dy: 0, held: {}, pressed: { use: true } }].map((q, i) => (m.all[i].ctrl = i, q))); ok(a.state === 'pjFall' && a.fallZone === 'mid', 'USE by a man on the floor under a low outer climber → pulled down between the cages'); ok(until(m, a, 'down', 2) && pjZone(m, a) === 'mid', 'lands on the floor between the cages'); }
  { const m = mk(2); const [a, b] = m.all; const S = atOuter(m, a, 0, 1.0); m.step(press(a, { use: true })); a.t = 1; a.z = 80; atOuter(m, b, 0, 1.0, 0.53); m.step([idle, { dx: 0, dy: 0, held: {}, pressed: { use: true } }].map((q, i) => (m.all[i].ctrl = i, q))); b.t = 1; b.z = 76;
    let hits = 0; while (a.state === 'pjOut' && hits < 30) { a.stunT = 0; m.step([idle, { dx: 0, dy: 0, held: {}, pressed: { strong: true } }].map((q, i) => (m.all[i].ctrl = i, q))); m.events.length = 0; hits++; run(m, 0.05, []); }
    ok(a.state === 'pjFall' && a.fallH > 60, `fighting up on the outer wall: knocked off from up there (${hits} hit${hits > 1 ? 's' : ''})`); }
  // ---- CPU vs CPU always finishes by the escape; both routes out of the inner cage get used
  const allHow = { door: 0, top: 0, other: 0 };
  for (const k of [2, 3]) { const mins = []; let bad = 0; const how = { door: 0, top: 0, other: 0 }; let falls = 0, doorsOpened = 0;
    for (let i = 0; i < N; i++) { const teams = Array.from({ length: k }, (_, j) => [W('C' + j, { logic: { highfly: Math.random() * 100, aggression: Math.random() * 100, weapons: Math.random() * 100 } })]); const m = new Match({ teams, rules: Object.assign(defaultRules(), { type: 'punjabi' }), arena: defaultArena() });
      let s = 0; while (m.phase === 'fight' && s < 60 * 60 * 30) { m.step([]); m.events.length = 0; s++; }
      if (!m.result || m.result.method !== PJ_METHOD || m.capped) bad++; mins.push(m.clock / 60); falls += m.pj.falls; doorsOpened += m.pj.doors.filter(d => d.used).length; for (const v of Object.values(m.pj.how)) how[v]++; }
    mins.sort((a, b) => a - b); const med = mins[mins.length >> 1];
    for (const v in how) allHow[v] += how[v]; ok(bad === 0 && med >= 3 && med <= 25 && mins[mins.length - 1] < 40 && how.door + how.top > 0, `CPU vs CPU ${k}-man: ${N}/${N} won by escaping the prison · median ${med.toFixed(1)} · max ${mins[mins.length - 1].toFixed(1)} game-min · out of the inner cage: ${how.door} by door, ${how.top} over the top, ${how.other} other · ${(doorsOpened / N).toFixed(1)} doors opened/match · ${(falls / N).toFixed(1)} falls/match`); }
  ok(allHow.door > 0 && allHow.top > 0, `CPU vs CPU (1v1 + Triple Threat together): both routes out of the inner cage used — ${allHow.door} by door, ${allHow.top} over the top`);
  // ---- online / save
  ok(!ONLINE_TYPES.includes('punjabi') && !validSetup({ teams: [['ok1'], ['ok2']], arenaId: 'ring', type: 'punjabi', venue: 'arena', size: 'small' }, { wrestler: () => true, arena: () => true }), 'kept out of online Quick Match (singles types only; a host can\'t send it)');
  { const sch = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas/save.schema.json'), 'utf8')); ok(sch.$defs.matchRules.properties.type.enum.includes('punjabi'), 'save schema: match type punjabi'); }
  ok(PJ_STATES.length === 10, 'states');
} catch (e) { failed = true; console.error(e.message); }

// ---------------- browser ----------------
let pw = null; try { pw = await import('playwright'); } catch { console.log('  (playwright not installed — browser part skipped)'); }
if (pw && !failed) {
  const PORT = 30000 + Math.floor(Math.random() * 20000); const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { cwd: ROOT, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
  const b = await pw.chromium.launch();
  try {
    for (const [name, vp] of [['phone', { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['tv', { width: 1920, height: 1080 }]]) {
      const ctx = await b.newContext(Object.assign({ viewport: { width: vp.width, height: vp.height } }, vp.deviceScaleFactor ? { deviceScaleFactor: vp.deviceScaleFactor, isMobile: vp.isMobile, hasTouch: vp.hasTouch } : {}));
      const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
      await pg.goto(`http://localhost:${PORT}/`); await pg.waitForFunction(() => window.WW && WW.play, null, { timeout: 30000 });
      if (name === 'phone') { const menu = await pg.evaluate(async () => { const M = await import('./modes/menus.js'); const D = await import('./data/data.js'); return { sides: M.PUNJABI_SIDES.map(s => s[0]), listed: D.RULE_TYPES.some(t => t[0] === 'punjabi') }; });
        ok(menu.listed && menu.sides.join() === '2,3,4', 'menus: Punjabi Prison in the match types, Wrestlers 2 / 3 (Triple Threat) / 4 (Fatal 4-Way)'); }
      const ids = await pg.evaluate(() => WW.DB ? WW.DB.wrestlers.slice(0, 3).map(w => w.id) : null) || ['tna-aj-francis', 'tna-ash', 'tna-bear-bronson'];
      await pg.evaluate(ids => WW.startMatch({ size: 1, sides: 3, teams: ids.map(i => [i]), ctrl: ids.map(() => ['cpu']), rules: Object.assign({ type: 'punjabi', weapons: true, difficulty: 'normal', weaponSet: {} }), arenaId: 'default', watch: true }), ids);
      await pg.waitForTimeout(600); await pg.evaluate(() => { if (WW.play.entr && !WW.play.entr.done) WW.play.entr.skip(); }); await pg.waitForTimeout(1200);
      const drawn = await pg.evaluate(async () => { const P = await import('./render/punjabi-prison.js'); const m = WW.play.m; m.pj.doors[0].state = 'open'; m.pj.doors[0].t = 42; for (let i = 0; i < 3; i++) WW.r.draw(1 / 60); const info = P.pjDrawInfo(); return { inner: info.inner.length, doors: info.inner.map(x => x.door), outer: info.outer, sides: m.ring.sides }; });
      ok(drawn.sides === 4 && drawn.inner === 4 && drawn.outer && drawn.outer.sides === 8 && drawn.outer.back.poles > 20 && drawn.outer.front.poles > 20, `${name}: bamboo inner cage (4 walls + doors) and the octagon (${drawn.outer && drawn.outer.back.poles + drawn.outer.front.poles} poles) drawn`);
      await pg.evaluate(() => { WW.play.skipping = true; }); await pg.waitForFunction(() => WW.play.m.phase === 'end', null, { timeout: 90000 });
      const res = await pg.evaluate(() => WW.play.m.result.method); ok(res === PJ_METHOD && !errs.length, `${name}: CPU Triple Threat plays through the real renderer to "${res}" with no page errors`);
      await ctx.close(); }
  } catch (e) { failed = true; console.error('FAIL (browser): ' + e.message); } finally { await b.close(); srv.kill(); }
}
if (failed) { console.log('punjabi prison tests: FAIL'); process.exit(1); }
console.log(`punjabi prison tests: PASS (${n} checks)`);
