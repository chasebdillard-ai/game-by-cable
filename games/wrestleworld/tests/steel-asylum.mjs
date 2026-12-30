// Steel Asylum (match type 'asylum', owner 2026-12-30): all-red six-sided cage of square bars with an overhanging domed top and a
// hole in the middle; 2–6 wrestlers, every man for himself, the first one out through the hole wins (no pins, no submissions).
// Node part: listed + rules, forces the six-sided ring, 2–6 wrestlers, climb → dome → hole escape wins, pulled / knocked off the
// wall, knocked off the dome, legs yanked, grip runs out, let go, CPU vs CPU (2 and 6 men) always finishes by the escape, title
// rules, kept out of online Quick Match, save schema, structure spec (16 x 12 openings per wall, 48 dome ribs, 5 rings, hole).
// Browser part (skips without Playwright): Exhibition + CPU vs CPU setup (match type, Wrestlers 2–6, help line), the match starts on
// the six-sided ring, red bars + dome + hole on the canvas, the escape plays through the real renderer, phone / tablet / PC / TV.
// node tests/steel-asylum.mjs [N]
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena, effectiveRules, RULE_TYPES } from '../src/data/data.js';
import { ASYLUM, ASY_METHOD, ASY_STATES, asyGeo, asyUse, asyProgress } from '../src/engine/asylum.js';
import { asyWallLayout, ASYLUM_RED } from '../src/render/steel-asylum.js';
import { titleRules } from '../src/data/titles.js';
import { ONLINE_TYPES, validSetup } from '../src/net/proto.js';
import { RING_Z } from '../src/engine/ring.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const N = +process.argv[2] || 6;
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
const W = (id, o = {}) => normWrestler(Object.assign({ id, name: id }, o));
const mk = (k = 2, arena = {}, ws) => { const teams = (ws || Array.from({ length: k }, (_, i) => W('S' + i))).map(w => [w]);
  const m = new Match({ teams, rules: Object.assign(defaultRules(), { type: 'asylum' }), arena: Object.assign(defaultArena(), arena), ctrl: teams.map(() => ['cpu']) });
  for (const w of m.all) { w.brain = null; w.ctrl = 9; } return m; }; // frozen: nobody acts unless the test says so
const press = (w, p) => { w.ctrl = 0; return [{ dx: 0, dy: 0, held: {}, pressed: p }]; };
const run = (m, sec, inp = []) => { for (let i = 0; i < sec * 60 && m.phase === 'fight'; i++) { m.step(inp); m.events.length = 0; } };
/** stand w inside the ropes facing the middle of edge i (clear of the corners) */
const atWall = (m, w, i = 0, along = 0.5) => { const e = m.ring.edges[i]; w.x = e.a.x + (e.b.x - e.a.x) * along - e.n.x * 0.4; w.y = e.a.y + (e.b.y - e.a.y) * along - e.n.y * 0.4; w.dir = Math.atan2(e.n.y, e.n.x); w.setState('stand'); return e; };
const climbTo = (m, w, st, sec = 30) => { for (let i = 0; i < sec * 60 && w.state !== st && m.phase === 'fight'; i++) { m.step(press(w, i % 8 === 0 ? { use: true } : {})); m.events.length = 0; } return w.state === st; };
let failed = false;
console.log('steel asylum tests');
try {
  // ---- listed + rules
  ok(RULE_TYPES.some(([id, name]) => id === 'asylum' && name === 'Steel Asylum'), 'match type "Steel Asylum" is listed (Exhibition / CPU vs CPU / tournaments read RULE_TYPES)');
  { const r = effectiveRules(Object.assign(defaultRules(), { type: 'asylum' }), 6); ok(r.asylum && !r.pins && !r.subs && !r.dq && !r.countout && !r.weapons && r.escape === 'off' && r.cage, 'rules: escape only — no pinfalls, submissions, DQ, count-outs or weapons; enclosed (nobody leaves the ring)'); }
  { const d = JSON.stringify(RULE_TYPES.find(t => t[0] === 'asylum')) + titleRules('asylum').text; ok(!/WWE|TNA/.test(d), 'no promotion name in the match name / description'); }
  ok(/hole in the top of the dome/.test(titleRules('asylum', { sides: 6 }).text) && !/pinned/.test(titleRules('asylum', { sides: 6 }).text), 'title rules: first one out through the dome wins the title');
  // ---- six-sided ring forced, 2–6 wrestlers
  for (const k of [2, 3, 4, 5, 6]) { const m = mk(k, { sides: 4, double: true }); ok(m.ring.sides === 6 && !m.ring.multi && m.arena.sides === 6 && m.all.length === k && m.tornado && m.all.every(w => m.ring.area(w.x, w.y) === 'ring' && w.legal) && !m.door && !m.cage, `${k} wrestlers: the six-sided ring (a 4-sided / double ring is turned into it), everyone in the ring, every man for himself, no door`); }
  { const m = mk(2); const [a, b] = m.all; b.setState('down', { downT: 9 }); a.x = b.x + 0.5; a.y = b.y; m.startPin(a, b); ok(!m.pins, 'no pinfalls'); }
  { const m = mk(2); const [a] = m.all; atWall(m, a, 0); m.step(press(a, { run: true })); for (let i = 0; i < 90; i++) { m.step([{ dx: 1, dy: 1, held: {}, pressed: {} }]); } ok(m.ring.area(a.x, a.y) !== 'floor', 'the cage keeps everyone off the floor'); }
  // ---- climb → dome → hole = win
  { const m = mk(3); const [a, b, c] = m.all; b.setState('down', { downT: 99 }); c.setState('down', { downT: 99 }); atWall(m, a, 2); m.step(press(a, { use: true })); m.events.length = 0;
    ok(a.state === 'asyWall', 'USE at the ropes (not in a corner) → climbs the cage wall');
    const G = asyGeo(m.ring); ok(climbTo(m, a, 'asyDome', 20) && a.z > RING_Z + 20, 'climbs up the wall and goes onto the inside of the dome');
    const r0 = a.asyR; run(m, 1.2, press(a, {})); ok(a.state === 'asyDome' && a.asyR < r0 - 0.15 && Math.abs(a.z - (G.domeZ(a.asyTh, a.asyR) - ASYLUM.reach)) < 2, 'hand over hand across the inside of the dome toward the middle (hanging under the bars)');
    ok(climbTo(m, a, 'asyOut', 30) && a.asyR <= ASYLUM.holeR + 0.2, 'reaches the hole in the middle of the dome');
    run(m, 3, press(a, {})); ok(m.phase === 'end' && m.result.method === ASY_METHOD && m.result.winTeam === a.team && m.result.winner === a.id, 'climbs out through the hole: wins — "' + m.result.method + '"');
    ok(a.state === 'asyTop' && a.asyAbove && a.z > G.top() + ASYLUM.rimLift, 'finish: standing on top of the dome by the hole, arms raised'); }
  // ---- stopped: pulled down from the mat, knocked off with a strike
  { const m = mk(2); const [a, b] = m.all; atWall(m, a, 1); m.step(press(a, { use: true })); run(m, 0.6, [{ dx: 0, dy: 0, held: {}, pressed: {} }]); ok(a.state === 'asyWall', 'climbing');
    const e = m.ring.edges[1]; b.x = a.x - e.n.x * 1.2; b.y = a.y - e.n.y * 1.2; b.setState('stand'); b.ctrl = 1; m.step([{ dx: 0, dy: 0, held: {}, pressed: {} }, { dx: 0, dy: 0, held: {}, pressed: { use: true } }]);
    ok(a.state === 'asyFall', 'USE by a man low on the wall → pulled down'); let wasDown = false; for (let i = 0; i < 90; i++) { m.step([]); m.events.length = 0; if (a.state === 'down') { wasDown = m.ring.area(a.x, a.y) === 'ring' && Math.abs(a.z - RING_Z) < 1; break; } } ok(wasDown && m.phase === 'fight', 'lands on the mat inside the ring, down'); }
  { const m = mk(2); const [a, b] = m.all; atWall(m, a, 1); m.step(press(a, { use: true })); run(m, 0.5, []); const e = m.ring.edges[1]; b.x = a.x - e.n.x * 1.0; b.y = a.y - e.n.y * 1.0; b.dir = Math.atan2(e.n.y, e.n.x); b.setState('stand');
    m.strikeHit(b, { id: 'punch', a: { reach: 1.2 } }); ok(a.state === 'asyFall', 'a strike at a man low on the wall knocks him off'); }
  // ---- up on the dome: knocked off by a man up there, legs yanked from below, grip runs out, let go
  { const m = mk(2); const [a, b] = m.all; const G = asyGeo(m.ring); a.setState('asyDome', { asyTh: 0.3, asyR: 4, asyR0: 6.9, over: 0, grip: 100 }); b.setState('asyDome', { asyTh: 0.3 + 0.15, asyR: 4.1, asyR0: 6.9, over: 0, grip: 100 }); run(m, 0.05, []);
    let hits = 0; while (a.state === 'asyDome' && hits < 20) { m.step([{ dx: 0, dy: 0, held: {}, pressed: {} }, { dx: 0, dy: 0, held: {}, pressed: { strong: true } }].map((p, i) => (m.all[i].ctrl = i, p))); m.events.length = 0; a.stunT = 0; hits++; run(m, 0.1, []); }
    ok(a.state === 'asyFall' || a.state === 'down', `a man hanging next to him on the dome knocks him off with strikes (${hits} hit${hits > 1 ? 's' : ''})`); for (let i = 0; i < 120 && a.state !== 'down'; i++) { m.step([]); m.events.length = 0; } ok(a.state === 'down' && a.dmgRatio() > 0, 'falls from the dome to the mat and is hurt'); }
  { const m = mk(2); const [a, b] = m.all; a.setState('asyDome', { asyTh: 1.0, asyR: 6.1, asyR0: 6.9, over: 0, grip: 100 }); run(m, 0.05, []); const G = asyGeo(m.ring); const p = { x: G.c.x + Math.cos(1.0) * 6.2, y: G.c.y + Math.sin(1.0) * 6.2 };
    b.setState('asyWall', { wx0: p.x, wy0: p.y, wx1: p.x, wy1: p.y, asyE: m.ring.nearestEdge(p.x, p.y), grip: 100 }); b.t = 0.5; b.z = a.z - 30; b.x = p.x; b.y = p.y;
    m.step([{ dx: 0, dy: 0, held: {}, pressed: {} }, { dx: 0, dy: 0, held: {}, pressed: { use: true } }].map((q, i) => (m.all[i].ctrl = i, q))); ok(a.state === 'asyFall', 'USE from the wall under a man hanging above → yanks his legs, he drops'); }
  { const m = mk(2); const [a] = m.all; a.setState('asyDome', { asyTh: 2.0, asyR: 5, asyR0: 6.9, over: 0, grip: 3, stunT: 99 }); run(m, 2, []); ok(a.state === 'asyFall' || a.state === 'down', 'hanging on the dome wears out his grip → he drops'); }
  { const m = mk(2); const [a] = m.all; a.setState('asyDome', { asyTh: 2.0, asyR: 5, asyR0: 6.9, over: 0, grip: 100 }); m.step(press(a, { pin: true })); ok(a.state === 'asyFall', 'PIN on the dome = let go'); }
  { const m = mk(2); const [a, b] = m.all; a.setState('asyOut', { asyTh: 0.5, asyR: ASYLUM.holeR + 0.1 }); b.setState('asyDome', { asyTh: 0.7, asyR: ASYLUM.holeR + 0.6, asyR0: 6.9, over: 0, grip: 100 }); run(m, 0.1, []);
    m.step([{ dx: 0, dy: 0, held: {}, pressed: {} }, { dx: 0, dy: 0, held: {}, pressed: { med: true } }].map((q, i) => (m.all[i].ctrl = i, q))); ok(a.state === 'asyFall' && m.phase === 'fight', 'caught at the hole: dragged back in before he gets out'); }
  ok(asyProgress(mk(2), Object.assign({ state: 'stand' })) === 0, 'progress helper');
  // ---- CPU vs CPU always finishes by the escape
  for (const k of [2, 6]) { const mins = []; let bad = 0, falls = 0, climbs = 0;
    for (let i = 0; i < N; i++) { const teams = Array.from({ length: k }, (_, j) => [W('C' + j, { logic: { highfly: Math.random() * 100, aggression: Math.random() * 100 } })]); const m = new Match({ teams, rules: Object.assign(defaultRules(), { type: 'asylum' }), arena: defaultArena() });
      let s = 0; const up = new Set(); while (m.phase === 'fight' && s < 60 * 60 * 30) { m.step([]); m.events.length = 0; s++; for (const w of m.all) if (w.state === 'asyDome') up.add(w.id); }
      if (!m.result || m.result.method !== ASY_METHOD || m.capped) bad++; mins.push(m.clock / 60); falls += m.asy.falls; climbs += up.size; }
    mins.sort((a, b) => a - b); const med = mins[mins.length >> 1];
    ok(bad === 0 && med >= 3 && med <= 20 && mins[mins.length - 1] < 30 && falls > 0, `CPU vs CPU ${k}-man: ${N}/${N} won by climbing out through the dome · median ${med.toFixed(1)} · max ${mins[mins.length - 1].toFixed(1)} game-min · ${(falls / N).toFixed(1)} falls/match · ${(climbs / N).toFixed(1)} men reached the dome per match`); }
  // ---- online / save / structure spec
  ok(!ONLINE_TYPES.includes('asylum') && !validSetup({ teams: [['ok1'], ['ok2']], arenaId: 'ring', type: 'asylum', venue: 'arena', size: 'small' }, { wrestler: () => true, arena: () => true }), 'kept out of online Quick Match (singles types only; a host can\'t send it)');
  { const sch = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas/save.schema.json'), 'utf8')); ok(sch.$defs.matchRules.properties.type.enum.includes('asylum'), 'save schema: match type asylum'); }
  { const L = asyWallLayout(8.2); ok(ASYLUM.across === 16 && ASYLUM.rows === 12 && L.openings === 16 && L.uprights.length === 15 && L.uprights.filter(u => u.heavy).length === 7, 'wall spec: 16 openings across x 12 tall, square bars, heavy and light uprights alternating'); }
  ok(ASYLUM.majorRibs * (ASYLUM.minorPerSector + 1) === 48 && ASYLUM.rings.length === 5 && ASYLUM.holeR > 0.5 && ASYLUM.overhang > 0.4 && ASYLUM.rise > 20, 'dome spec: 48 ribs (6 heavy hip ribs), 5 rings, overhang past the walls, hole in the middle');
  { const m = mk(2), G = asyGeo(m.ring); let minOv = 1e9; for (let t = 0; t < 360; t += 3) { const th = t * Math.PI / 180; minOv = Math.min(minOv, G.rimR(th) - G.wallR(th)); } ok(minOv >= ASYLUM.overhang - 1e-6 && G.apex() > G.top() + 20, `the dome rim overhangs the walls all the way round (≥ ${minOv.toFixed(2)}) and rises to a crown`); }
  ok(/^#[cdef]/i.test(ASYLUM_RED.bar) && parseInt(ASYLUM_RED.bar.slice(3, 5), 16) < 0x30 && parseInt(ASYLUM_RED.bar.slice(5, 7), 16) < 0x30, 'all-red colour (' + ASYLUM_RED.bar + ')');
} catch (e) { console.error(e.message); failed = true; }

let pw = null; if (!failed) { try { pw = await import('playwright'); } catch (e) { console.log('  (browser part skipped: playwright not installed)'); } }
if (pw) {
  const PORT = 20000 + Math.floor(Math.random() * 20000);
  const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { stdio: 'ignore', cwd: ROOT }); await new Promise(r => setTimeout(r, 700));
  const br = await pw.chromium.launch(); const errs = [];
  const RULES = { type: 'asylum', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, tornado: false, difficulty: 'normal', weaponSet: {} };
  const IDS = ['tna-aj-francis', 'tna-ash', 'tna-bear-bronson', 'tna-cedric-alexander', 'tna-brian-myers', 'tna-amazing-red'];
  try {
    const pg = await br.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto(`http://localhost:${PORT}/`); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
    for (const mode of ['exh', 'watch']) {
      const s = await pg.evaluate(async mode => { const M = await import('./modes/menus.js'); const U = await import('./modes/ui.js'); M.__resetExh(); U.show(M.ModeSelect); M.openExhibition(mode); const S = M.__exh(); S.rules.type = 'asylum'; U.refresh(); await new Promise(r => setTimeout(r, 80));
        const val = k => { const e = document.querySelector(`[data-key=${k}] .val`); return e && e.textContent; }; const seen = new Set(); for (let i = 0; i < 6; i++) { seen.add(S.sides); document.querySelector('[data-key=sides]').click(); await new Promise(r => setTimeout(r, 30)); }
        return { type: val('type'), sides: [...seen].sort(), help: !!document.querySelector('[data-key=asylumhelp]'), dq: !!document.querySelector('[data-key=dq]'), size: !!document.querySelector('[data-key=size]'), teams: S.teams.length, cpu: S.ctrl.flat().every(c => c === 'cpu'), ring: val('ring') || '' }; }, mode);
      ok(s.type === 'Steel Asylum' && JSON.stringify(s.sides) === '[2,3,4,5,6]' && s.help && !s.size && s.teams >= 2 && s.teams <= 6 && !s.dq, `${mode === 'exh' ? 'Exhibition' : 'CPU vs CPU'} setup: match type Steel Asylum, Wrestlers 2–6 (one per corner), rules help shown${mode === 'watch' ? ', every slot CPU' : ''}`);
      if (mode === 'watch') ok(s.cpu, 'CPU vs CPU: every slot is CPU');
    }
    // START: six wrestlers on the six-sided ring
    await pg.evaluate(async () => { const M = await import('./modes/menus.js'); const S = M.__exh(); S.sides = 6; S.asySides = 6; const U = await import('./modes/ui.js'); U.refresh(); await new Promise(r => setTimeout(r, 50)); document.querySelector('[data-key=go]').click(); }); await pg.waitForTimeout(600);
    await pg.evaluate(() => { WW.play.entr && WW.play.entr.skip(); }); await pg.waitForTimeout(1200);
    ok(await pg.evaluate(() => { const m = WW.play.m; return m.rules.asylum && m.ring.sides === 6 && m.all.length === 6; }), 'START: a 6-man Steel Asylum on the six-sided ring');
    // red bars + dome + hole on the canvas
    const px = await pg.evaluate(([H, lift, hole]) => { const r = WW.r, m = WW.play.m, R = m.ring; WW.play.paused = true; for (const w of m.all) w.hidden = true; for (const f of m.refs) f.hidden = true; r.hideHud = true; r.camLock = { x: 0, y: -120, snap: true }; r.draw(1 / 60); r.draw(1 / 60);
      const g = r.c.getContext('2d'); const red = (P, k = 4) => { const d = g.getImageData(Math.round(P.x) - k, Math.round(P.y) - k, 2 * k + 1, 2 * k + 1).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 120 && d[i] > d[i + 1] + 70 && d[i] > d[i + 2] + 60) n++; return n; };
      const ap = R.offset(R.apronW - 0.05); const i = R.edges.findIndex(e => e.front); const a = ap[i], b = ap[(i + 1) % ap.length]; const c = R.center(); const Z = 28 + H;
      return { rail: red(r.PX((a.x + b.x) / 2, (a.y + b.y) / 2, Z)), hole: red(r.PX(c.x + hole, c.y, 28 + H + lift + 30 * (1 - (hole / 7.6) ** 2)), 5), centre: (() => { const P = r.PX(c.x, c.y, 28 + H + lift + 30); const d = g.getImageData(Math.round(P.x) - 1, Math.round(P.y) - 1, 3, 3).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 120 && d[k] > d[k + 1] + 70) n++; return n; })() }; }, [ASYLUM.wallH, ASYLUM.rimLift, ASYLUM.holeR]);
    ok(px.rail >= 6, `red bars on the canvas at a front wall's top rail (${px.rail} red px)`);
    ok(px.hole >= 4, `the dome's hole ring is drawn on the canvas (${px.hole} red px)`);
    const lay = await pg.evaluate(async () => { const S = await import('./render/steel-asylum.js'); const o = S.asyLayout(); return { walls: o.walls.length, open: o.walls.every(w => w.openings === 16 && w.rows === 12), ribs: o.ribs, rings: o.rings, hole: o.hole }; });
    ok(lay.walls === 6 && lay.open && lay.ribs === 48 && lay.rings === 5 && lay.hole, `drawn: 6 walls of 16 x 12 openings, 48 dome ribs, 5 rings, the hole (${JSON.stringify(lay)})`);
    // the escape plays through the real renderer (and the camera follows him up)
    const esc = await pg.evaluate(() => { const m = WW.play.m; for (const w of m.all) w.hidden = false; WW.r.hideHud = false; WW.r.camLock = null; WW.play.paused = false; for (let k = 0; k < 120; k++) WW.r.draw(1 / 60); m.lockups.length = 0; m.pairs.length = 0; m.pins = null; m.subs = null; const [a, ...rest] = m.all; for (const o of rest) { o.setState('down', { downT: 999 }); o.brain = null; o.ctrl = 9; } a.brain = null; a.ctrl = 9;
      const e = m.ring.edges[2]; a.x = (e.a.x + e.b.x) / 2 - e.n.x * 0.4; a.y = (e.a.y + e.b.y) / 2 - e.n.y * 0.4; a.setState('stand'); m.useAction(a); const cams = []; let i = 0, dome = false;
      while (m.phase === 'fight' && i < 60 * 60) { for (const o of rest) o.downT = 999; m.step([{ dx: 0, dy: 0, held: {}, pressed: i % 8 === 0 ? { use: true } : {} }].map(p => (a.ctrl = 0, p))); m.events.length = 0; if (a.state === 'asyDome') dome = true; if (i % 6 === 0) { WW.r.draw(1 / 10); cams.push(WW.r.cam.y); } i++; }
      return { method: m.result && m.result.method, dome, top: a.state, camUp: Math.min(...cams) < cams[0] - 20, dbg: [i, a.state, a.z, cams[0], Math.min(...cams), m.phase] }; });
    ok(esc.method === 'Escaped through the Dome' && esc.dome && esc.top === 'asyTop' && esc.camUp, 'in the browser: up the wall, across the dome, out through the hole — the camera rises with him (' + esc.method + ' ' + JSON.stringify(esc.dbg) + ')');
    await pg.close();
    // phone portrait, tablet, PC, TV: setup screen fits, a 6-man match draws without errors
    for (const [name, vp, mob] of [['phone portrait', { width: 390, height: 844 }, true], ['tablet', { width: 1024, height: 768 }, true], ['PC', { width: 1440, height: 900 }, false], ['TV', { width: 1920, height: 1080 }, false]]) {
      const p2 = await br.newPage({ viewport: vp, isMobile: mob, hasTouch: mob }); p2.on('pageerror', e => errs.push(name + ': ' + String(e)));
      await p2.goto(`http://localhost:${PORT}/`); await p2.waitForFunction(() => window.WW && WW.play && WW.play.m);
      const fit = await p2.evaluate(async () => { const M = await import('./modes/menus.js'); const U = await import('./modes/ui.js'); M.__resetExh(); U.show(M.ModeSelect); M.openExhibition('watch'); M.__exh().rules.type = 'asylum'; U.refresh(); await new Promise(r => setTimeout(r, 80)); const h = document.querySelector('[data-key=asylumhelp]'); const r = h.getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth + 2 && r.right <= innerWidth + 1 && r.left >= -1; });
      await p2.evaluate(ids => WW.startMatch({ size: 1, sides: 6, teams: ids.map(i => [i]), ctrl: ids.map(() => ['cpu']), rules: { type: 'asylum', blood: true, difficulty: 'normal', weaponSet: {} }, arenaId: 'tna-impact-zone', noEntrance: true }), IDS);
      await p2.waitForTimeout(1500); const st = await p2.evaluate(() => { const m = WW.play.m; return m.ring.sides === 6 && m.phase === 'fight' && WW.r.c.width > 0; });
      ok(fit && st, `${name}: setup screen fits, the Steel Asylum match draws`); await p2.close(); }
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  } catch (e) { console.error(e.message, errs); failed = true; } finally { await br.close(); srv.kill(); }
}
if (failed) { console.log('steel asylum tests: FAIL'); process.exitCode = 1; } else console.log(`steel asylum tests: PASS (${n})`);
