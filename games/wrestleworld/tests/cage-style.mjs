// Steel Cage look (owner 2026-12-30): the "Classic Blue Steel Cage" option (rebuilt to the owner's photos: 2 panels per side, 11 x 8 openings;
// door in the panel beside the CORNER post at the left steel steps, every side 11 + 11, out the door = down the steps). Node part: defaults (standard steel cage stays the
// default and unchanged), engine rules, save schema, online setup check, sim parity (look only — same match either way).
// Browser part (skips without Playwright): picker in Exhibition match setup, saved with the last setup across a reload,
// the blue cage draws (and the steel one by default), climbing/escape over the blue cage, WarCage keeps its own cage.
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { CAGE_STYLES, cageStyleId, defaultRules, effectiveRules, normWrestler, defaultArena } from '../src/data/data.js';
import { ONLINE_CAGES, validSetup } from '../src/net/proto.js';
import { Match } from '../src/engine/match.js';
import { BLUE_CAGE, blueCageSide } from '../src/render/blue-cage.js';
import { blueDoorGeo, ringStepsSpot } from '../src/engine/blue-door.js';
import { RingGeo, RING_Z } from '../src/engine/ring.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
console.log('cage style tests');
let failed = false;
try {
  ok(CAGE_STYLES[0][0] === 'steel' && CAGE_STYLES.some(([id, name]) => id === 'blue' && name === 'Classic Blue Steel Cage') && CAGE_STYLES.some(([id, name]) => id === 'reaper' && name === "Reaper's Room"), 'cage styles: ' + CAGE_STYLES.map(s => s[1]).join(' / '));
  ok(defaultRules().cageStyle === 'steel' && cageStyleId(undefined) === 'steel' && cageStyleId('nope') === 'steel' && cageStyleId('blue') === 'blue', 'default = the standard steel cage; unknown/missing values fall back to it (old saves)');
  ok(effectiveRules(Object.assign(defaultRules(), { type: 'cage', cageStyle: 'blue' })).cageStyle === 'blue' && effectiveRules(Object.assign(defaultRules(), { type: 'cage' })).cageStyle === 'steel' && effectiveRules({ type: 'cage' }).cageStyle === 'steel', 'engine rules carry the style for Steel Cage matches');
  ok(effectiveRules(Object.assign(defaultRules(), { type: 'warcage', cageStyle: 'blue' })).cageStyle === 'steel' && effectiveRules(Object.assign(defaultRules(), { type: 'normal', cageStyle: 'blue' })).cageStyle === 'steel', 'other match types ignore it (WarCage keeps its own roofed cage)');
  const sch = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas/save.schema.json'), 'utf8')); const en = sch.$defs.matchRules.properties.cageStyle.enum;
  ok(JSON.stringify(en) === JSON.stringify(CAGE_STYLES.map(s => s[0])), 'save schema lists the cage styles');
  ok(JSON.stringify(ONLINE_CAGES) === JSON.stringify(CAGE_STYLES.map(s => s[0])), 'online cage styles = CAGE_STYLES');
  const has = { wrestler: id => /^ok/.test(id), arena: id => id === 'ring' }; const base = { teams: [['ok1'], ['ok2']], arenaId: 'ring', type: 'cage', venue: 'arena', size: 'small' };
  ok(validSetup(base, has) && validSetup(Object.assign({}, base, { cage: 'blue' }), has) && validSetup(Object.assign({}, base, { cage: 'steel' }), has) && validSetup(Object.assign({}, base, { cage: 'gold' }), has) && cageStyleId('gold') === 'steel' && !validSetup(Object.assign({}, base, { cage: 5 }), has), 'online guest accepts a known cage style or none (older hosts); an unknown style (newer host) plays the standard steel cage; refuses a non-string');
  // the owner's reference photos (rebuilt 2026-12-30): two panels per side, 11 openings across x 8 tall per panel, framed door
  // 4 openings wide with its header at ~78% of the height, built into the panel right beside a CORNER post (photo c)
  ok(BLUE_CAGE.panelsPerSide === 2 && BLUE_CAGE.openingsAcross === 11 && BLUE_CAGE.rows === 8 && BLUE_CAGE.doorOpenings === 4 && Math.abs(BLUE_CAGE.doorTop - 0.78) < 1e-9, 'blue cage spec: 2 panels per side, 11 x 8 openings per panel, door 4 openings wide, header at 78%');
  const sideOk = S => S.panels.length === 2 && S.panels.every(p => p.openings === 11 && p.bars.length === 10) && Math.abs(S.seam - S.L / 2) < 1e-9 && Math.abs((S.panels[0].t1 - S.panels[0].t0) - (S.panels[1].t1 - S.panels[1].t0)) < 1e-9 && S.posts.filter(p => p.kind === 'corner').length === 2 && S.posts.filter(p => p.kind === 'joint').length === 2 && S.posts.filter(p => p.kind === 'centre').length === 1;
  for (const L of [13.8, 8.14]) { ok(sideOk(blueCageSide(L)) && !blueCageSide(L).door, `side of ${L}: 2 equal panels x 11 openings (10 bars), 3-post joint in the middle, corner posts, no door`);
    for (const dc of ['lo', 'hi']) { const D = blueCageSide(L, dc), d = D.door, dp = D.panels[dc === 'lo' ? 0 : 1], s1 = (dp.t1 - dp.t0) / dp.openings;
      ok(sideOk(D) && Math.abs((d.t1 - d.t0) / s1 - 4) < 1e-9 && (dc === 'lo' ? d.t0 === 0 && d.latch === 0 && d.hinge > d.latch : Math.abs(d.t1 - L) < 1e-9 && Math.abs(d.latch - L) < 1e-9 && d.hinge < d.latch) && Math.abs(d.hinge - (dc === 'lo' ? dp.bars[3] : dp.bars[6])) < 1e-9, `door side of ${L} (door at the ${dc === 'lo' ? 'first' : 'last'} corner): still 11 + 11 with the centre joint; door = the 4 openings beside the corner post (latch on the corner post, hinge jamb on the 4th bar)`); } }
  // door at the corner with the (left) steel steps, on the square and the 6-sided ring; out the door = onto the steps
  for (const sides of [4, 6]) { const R = new RingGeo(sides), G = blueDoorGeo(R), st = ringStepsSpot(R, -1); const e = G.e;
    const cv = G.corner === 'a' ? e.a : e.b, other = G.corner === 'a' ? e.b : e.a; const leftmost = R.verts.reduce((p, q) => (q.x - q.y < p.x - p.y ? q : p));
    ok(e === st.e && cv === st.cv && cv === leftmost && e.n.y > 0.5, `${sides}-sided ring: the blue cage door is on the front-left side (the left steps' side), at the screen-left corner where the steps stand`);
    const u = (G.x - cv.x) * st.t.x + (G.y - cv.y) * st.t.y, apC = R.apronW - 0.05; const apOff = apC * Math.tan(Math.PI / sides); // apron corner sits this far before the ring vertex along the side
    ok(Math.abs(u - (G.w / 2 - apOff)) < 1e-6 && Math.abs(R.sd(G.x, G.y)) < 1e-6, `${sides}-sided ring: door centre ${u.toFixed(2)} from the ring corner = half the door width from the corner post (door beside the corner post), on the rope line`);
    const d0 = u - G.w / 2, d1 = u + G.w / 2, s0 = st.u0 - st.W / 2, s1 = st.u0 + st.W / 2; ok(d1 > s0 + 0.3, `${sides}-sided ring: the doorway opens over the steps (door ${d0.toFixed(2)}..${d1.toFixed(2)}, steps ${s0.toFixed(2)}..${s1.toFixed(2)} along the side)`);
    const P = G.exit, last = P[P.length - 1]; const along = q => (q.x - cv.x) * st.t.x + (q.y - cv.y) * st.t.y, out = q => (q.x - cv.x) * e.n.x + (q.y - cv.y) * e.n.y;
    ok(P.length === 5 && P[0].z === RING_Z && P.slice(1, 4).every((q, k) => along(q) >= s0 && along(q) <= s1 && out(q) > R.apronW && out(q) < R.apronW + st.D + 0.05 && Math.abs(q.z - RING_Z * [0.86, 0.58, 0.3][k]) < 1e-9) && last.z === 0 && out(last) > R.apronW + st.D, `${sides}-sided ring: the exit walks out of the doorway onto the 3 treads of the steps and down to the floor`);
    const G2 = blueDoorGeo(R, false); ok(G2.x === G.x && G2.exit.length === 2, `${sides}-sided ring, arena with steps off: same door, straight out to the floor`); }
  const mk = id => normWrestler({ id, name: id });
  const seeded = (seed, f) => { let s = seed; const rnd = Math.random; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647); try { return f(); } finally { Math.random = rnd; } };
  const mkMatch = (style, sides = 4, extra = {}) => new Match({ teams: [[mk('A')], [mk('B')]], rules: Object.assign(defaultRules(), { type: 'cage', cageStyle: style }, extra), arena: Object.assign(defaultArena(), { sides }) });
  // standard steel cage door unchanged: middle of the front side
  for (const sides of [4, 6]) { const m = mkMatch('steel', sides), e = m.door.e; ok(Math.abs(m.door.x - (e.a.x + e.b.x) / 2) < 1e-9 && Math.abs(m.door.y - (e.a.y + e.b.y) / 2) < 1e-9 && !m.door.exit && m.door.w === 1, `${sides}-sided ring: the standard steel cage keeps its door in the middle of the front side`);
    const mb = mkMatch('blue', sides), G = blueDoorGeo(mb.ring); ok(mb.ring.edges.indexOf(mb.door.e) === m.ring.edges.indexOf(e) && Math.abs(mb.door.x - G.x) < 1e-9 && Math.abs(mb.door.y - G.y) < 1e-9 && mb.door.exit && mb.door.side.doorCorner === G.side.doorCorner, `${sides}-sided ring: the blue cage match's door / escape point is the corner door at the steps`); }
  // escape through the corner door: crawl out, down the steps, both feet on the floor = win (square and 6-sided)
  for (const sides of [4, 6]) { const m = mkMatch('blue', sides, { cageEscape: 'door' }); const [a, c] = m.all; const d = m.door; a.x = d.x - d.e.n.x * 0.8; a.y = d.y - d.e.n.y * 0.8; c.setState('down', { downT: 99 }); c.x = 0; c.y = 0;
    ok(m.nearDoor(a) && m.startDoorExit(a), `${sides}-sided ring: a wrestler at the corner door can go for it`); let minZ = 99, onSteps = false; for (let i = 0; i < 60 * 12 && m.phase === 'fight'; i++) { c.setState('down', { downT: 99 }); m.step([]); m.events.length = 0; if (a.state === 'doorExit' && a.z > 2 && a.z < RING_Z - 2) onSteps = true; }
    const last = d.exit[d.exit.length - 1]; ok(m.result && m.result.method === 'Escaped through the Door' && m.result.winTeam === a.team && Math.hypot(a.x - last.x, a.y - last.y) < 0.3 && onSteps, `${sides}-sided ring: Escaped through the Door, going down the steps to the floor at their foot (${m.result && m.result.method})`); }
  // CPU uses the corner door: CPU vs CPU blue cage matches with door-only escapes end through it
  { let viaDoor = 0, done = 0, used = 0; for (const seed of [11, 22, 33, 44, 55, 66]) seeded(seed, () => { const m = mkMatch('blue', seed % 2 ? 6 : 4, { cageEscape: 'door' }); let went = false; for (let i = 0; i < 60 * 600 && m.phase === 'fight'; i++) { m.step([]); m.events.length = 0; if (m.all.some(w => w.state === 'doorExit')) went = true; } if (m.phase !== 'fight') done++; if (went) used++; if (m.result && m.result.method === 'Escaped through the Door') viaDoor++; });
    ok(done === 6 && used >= 2 && viaDoor >= 1, `CPU vs CPU blue cage (door only): all 6 finish; the CPU went for the corner door in ${used}, escaped through it in ${viaDoor}`); }
  const run = style => seeded(12345, () => { const m = mkMatch(style); for (let i = 0; i < 60 * 240 && m.phase === 'fight'; i++) { m.step([]); m.events.length = 0; } return JSON.stringify([m.phase, m.result && m.result.method, m.result && m.result.winner, Math.round(m.time * 60)]); });
  const a = run('steel'); ok(a === run('steel'), 'standard steel cage: seeded CPU match unchanged and repeatable ' + a);
} catch (e) { console.error(e.message); failed = true; }

let pw = null; if (!failed) { try { pw = await import('playwright'); } catch (e) { console.log('  (browser part skipped: playwright not installed)'); } }
if (pw) {
  const PORT = Number(process.env.WW_PORT || 8000 + Math.floor(Math.random() * 900) + 100) + 3000;
  const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { stdio: 'ignore', cwd: ROOT }); await new Promise(r => setTimeout(r, 700));
  const br = await pw.chromium.launch(); const pg = await br.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  const RULES = { type: 'cage', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, tornado: false, cageEscape: 'both', difficulty: 'normal', weaponSet: {} };
  const spy = () => pg.evaluate(() => { const r = WW.r; r.__blue = 0; r.__steel = 0; if (!r.__spied) { r.__spied = true; const b = r.drawBlueCage, c = r.drawCage; r.drawBlueCage = function (f) { this.__blue++; return b.call(this, f); }; r.drawCage = function (f) { this.__steel++; return c.call(this, f); }; } });
  try {
    await pg.goto(`http://localhost:${PORT}/`); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
    // picker: hidden for non-cage types, standard steel by default, cycles to the blue cage
    const p = await pg.evaluate(async () => { const M = await import('./modes/menus.js'); const U = await import('./modes/ui.js'); M.__resetExh(); U.show(M.ModeSelect); M.openExhibition('exh'); const S = M.__exh(); const none = !document.querySelector('[data-key=cagestyle]'); S.rules.type = 'cage'; U.refresh(); await new Promise(r => setTimeout(r, 100));
      const b = document.querySelector('[data-key=cagestyle]'); const before = b && b.querySelector('.val').textContent; b.click(); await new Promise(r => setTimeout(r, 50)); return { none, before, after: document.querySelector('[data-key=cagestyle] .val').textContent, val: S.rules.cageStyle }; });
    ok(p.none, 'no cage style choice for a non-cage match'); ok(p.before === 'Steel mesh (standard)', 'Steel Cage setup: Cage style defaults to the standard steel cage'); ok(p.after === 'Classic Blue Steel Cage' && p.val === 'blue', 'Cage style is selectable: Classic Blue Steel Cage');
    await spy(); await pg.evaluate(() => { WW.play && (WW.__go = 1); document.querySelector('[data-key=go]').click(); }); await pg.waitForTimeout(600);
    ok(await pg.evaluate(() => WW.play.m.rules.cage && WW.play.m.rules.cageStyle === 'blue'), 'START MATCH: the match uses the blue cage');
    await pg.evaluate(() => { WW.play.skip && WW.play.entr && WW.play.entr.skip(); }); await pg.waitForFunction(() => WW.r.__blue > 4, null, { timeout: 15000 });
    ok(await pg.evaluate(() => WW.r.__blue > 0 && WW.r.__steel >= WW.r.__blue), 'the Classic Blue Steel Cage is drawn (back + front passes)');
    // the blue bars really are on the canvas: sample the top rail of a front wall
    const px = await pg.evaluate(() => { const r = WW.r, m = WW.play.m, R = m.ring; const ap = R.offset(R.apronW - 0.05); const i = R.edges.findIndex(e => e.front); const a = ap[i], b = ap[(i + 1) % ap.length]; const P = r.PX((a.x + b.x) / 2, (a.y + b.y) / 2, 28 + 74); const c = r.c; const g = c.getContext('2d'); const d = g.getImageData(Math.round(P.x) - 3, Math.round(P.y) - 3, 7, 7).data; let blue = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 2] > d[k] + 50 && d[k + 2] > d[k + 1] + 20) blue++; return blue; });
    ok(px >= 4, 'blue bars on the canvas at the cage top rail (' + px + ' blue px)');
    const sides = await pg.evaluate(() => { const m = WW.play.m, R = m.ring; return (WW.r.blueSides || []).map(o => { const e = R.edges[o.edge]; return { panels: o.S.panels.map(p => p.openings), door: o.S.door && [o.S.door.t0, o.S.door.t1, o.S.L], dc: m.door.side && m.door.side.doorCorner, isDoorEdge: e === m.door.e }; }); });
    ok(sides.length >= 2 && sides.every(s => s.panels.join() === '11,11') && sides.filter(s => s.door != null).length === 1 && sides.every(s => (s.door != null) === s.isDoorEdge) && sides.filter(s => s.door).every(s => s.dc === 'lo' ? s.door[0] === 0 : Math.abs(s.door[1] - s.door[2]) < 1e-9), 'drawn front sides: 11 + 11 each; the door is drawn on the steps side, beside the steps\' corner post (' + JSON.stringify(sides.map(s => s.panels)) + ')');
    const px2 = await pg.evaluate(() => { const r = WW.r, m = WW.play.m, R = m.ring, d = m.door; const P = r.PX(d.x + d.e.n.x * R.apronW, d.y + d.e.n.y * R.apronW, 28 + 74 * 0.78); const g = r.c.getContext('2d'); const q = g.getImageData(Math.round(P.x) - 3, Math.round(P.y) - 3, 7, 7).data; let blue = 0; for (let k = 0; k < q.length; k += 4) if (q[k + 2] > q[k] + 50 && q[k + 2] > q[k + 1] + 20) blue++; return blue; });
    ok(px2 >= 4, 'door header drawn on the canvas over the door gap (' + px2 + ' blue px)');
    // saved with the last setup: survives a reload and reopens on the blue cage
    await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
    const sv = await pg.evaluate(async () => { const St = await import('./data/store.js'); const M = await import('./modes/menus.js'); const U = await import('./modes/ui.js'); M.__resetExh(); U.show(M.ModeSelect); M.openExhibition('exh'); await new Promise(r => setTimeout(r, 100)); const b = document.querySelector('[data-key=cagestyle] .val'); return { saved: (St.lastSetup() || {}).rules?.cageStyle, shown: b && b.textContent }; });
    ok(sv.saved === 'blue' && sv.shown === 'Classic Blue Steel Cage', 'saved: after a reload the setup still has the Classic Blue Steel Cage');
    // climbing + escape over the top of the blue cage works like the standard cage
    await pg.evaluate(R => WW.startMatch({ size: 1, sides: 2, teams: [['ntpw-aragami'], ['ntpw-kaminari']], ctrl: [['cpu'], ['cpu']], rules: Object.assign({}, R, { cageStyle: 'blue', cageEscape: 'top' }), arenaId: 'ntpw-korakuen', noEntrance: true }), RULES); await pg.waitForTimeout(300);
    await pg.evaluate(() => { const m = WW.play.m; const [a, c] = m.all; c.setState('down', { downT: 99 }); const e = m.ring.edges.find(x => !x.front); a.x = (e.a.x + e.b.x) / 2 - e.n.x * 0.3; a.y = (e.a.y + e.b.y) / 2 - e.n.y * 0.3; a.cageE = e; a.cz = 0; a.setState('climbCage'); });
    const esc = await pg.evaluate(() => { const m = WW.play.m; const t0 = performance.now(); while (m.phase === 'fight' && performance.now() - t0 < 20000) { m.all[1].setState('down', { downT: 99 }); m.step([]); m.events.length = 0; } return m.result && m.result.method; });
    ok(esc === 'Escaped over the Cage', 'climbing out over the top of the blue cage wins (' + esc + ')');
    await pg.evaluate(R => WW.startMatch({ size: 1, sides: 2, teams: [['ntpw-aragami'], ['ntpw-kaminari']], ctrl: [['cpu'], ['cpu']], rules: Object.assign({}, R, { cageStyle: 'blue', cageEscape: 'door' }), arenaId: 'llg-arena', noEntrance: true }), RULES); await pg.waitForTimeout(300);
    await pg.evaluate(() => { const m = WW.play.m; m.all[1].setState('down', { downT: 99 }); m.startDoorExit(m.all[0]); }); const dr = await pg.evaluate(() => { const m = WW.play.m; const t0 = performance.now(); while (m.phase === 'fight' && performance.now() - t0 < 20000) { m.step([]); m.events.length = 0; } return m.result && m.result.method; });
    ok(dr === 'Escaped through the Door', 'door escape through the blue cage on the 6-sided ring (' + dr + ')');
    // default unchanged: a Steel Cage match without the field draws the standard cage; WarCage keeps its own
    for (const [type, arena, extra] of [['cage', 'cwf-arena', {}], ['warcage', 'llg-arena', { cageStyle: 'blue' }]]) {
      await pg.evaluate(([R, type, arena, extra]) => { const r = Object.assign({}, R, { type }, extra); delete r.cageStyle; Object.assign(r, extra); WW.startMatch({ size: 1, sides: 2, teams: [['cwf-reed'], ['cwf-vane']], ctrl: [['cpu'], ['cpu']], rules: r, arenaId: arena, noEntrance: true }); }, [RULES, type, arena, extra]); await spy(); await pg.waitForTimeout(500);
      ok(await pg.evaluate(() => WW.r.__steel > 0 && WW.r.__blue === 0), (type === 'cage' ? 'Steel Cage with no style set' : 'WarCage (even with cageStyle blue)') + ': the standard steel cage, unchanged');
    }
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  } catch (e) { console.error(e.message, errs); failed = true; } finally { await br.close(); srv.kill(); }
}
if (failed) { console.log('cage style tests: FAIL'); process.exitCode = 1; } else console.log(`cage style tests: PASS (${n})`);
