// Steel Cage look (owner 2026-12-30): the "Classic Blue Steel Cage" option (rebuilt to the owner's photos: 2 panels per side, 11 x 8 openings, door in the panel beside the joint). Node part: defaults (standard steel cage stays the
// default and unchanged), engine rules, save schema, online setup check, sim parity (look only — same match either way).
// Browser part (skips without Playwright): picker in Exhibition match setup, saved with the last setup across a reload,
// the blue cage draws (and the steel one by default), climbing/escape over the blue cage, WarCage keeps its own cage.
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { CAGE_STYLES, cageStyleId, defaultRules, effectiveRules, normWrestler, defaultArena } from '../src/data/data.js';
import { ONLINE_CAGES, validSetup } from '../src/net/proto.js';
import { Match } from '../src/engine/match.js';
import { BLUE_CAGE, blueCageSide } from '../src/render/blue-cage.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
console.log('cage style tests');
let failed = false;
try {
  ok(CAGE_STYLES[0][0] === 'steel' && CAGE_STYLES.some(([id, name]) => id === 'blue' && name === 'Classic Blue Steel Cage'), 'cage styles: ' + CAGE_STYLES.map(s => s[1]).join(' / '));
  ok(defaultRules().cageStyle === 'steel' && cageStyleId(undefined) === 'steel' && cageStyleId('nope') === 'steel' && cageStyleId('blue') === 'blue', 'default = the standard steel cage; unknown/missing values fall back to it (old saves)');
  ok(effectiveRules(Object.assign(defaultRules(), { type: 'cage', cageStyle: 'blue' })).cageStyle === 'blue' && effectiveRules(Object.assign(defaultRules(), { type: 'cage' })).cageStyle === 'steel' && effectiveRules({ type: 'cage' }).cageStyle === 'steel', 'engine rules carry the style for Steel Cage matches');
  ok(effectiveRules(Object.assign(defaultRules(), { type: 'warcage', cageStyle: 'blue' })).cageStyle === 'steel' && effectiveRules(Object.assign(defaultRules(), { type: 'normal', cageStyle: 'blue' })).cageStyle === 'steel', 'other match types ignore it (WarCage keeps its own roofed cage)');
  const sch = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas/save.schema.json'), 'utf8')); const en = sch.$defs.matchRules.properties.cageStyle.enum;
  ok(JSON.stringify(en) === JSON.stringify(CAGE_STYLES.map(s => s[0])), 'save schema lists the cage styles');
  ok(JSON.stringify(ONLINE_CAGES) === JSON.stringify(CAGE_STYLES.map(s => s[0])), 'online cage styles = CAGE_STYLES');
  const has = { wrestler: id => /^ok/.test(id), arena: id => id === 'ring' }; const base = { teams: [['ok1'], ['ok2']], arenaId: 'ring', type: 'cage', venue: 'arena', size: 'small' };
  ok(validSetup(base, has) && validSetup(Object.assign({}, base, { cage: 'blue' }), has) && validSetup(Object.assign({}, base, { cage: 'steel' }), has) && !validSetup(Object.assign({}, base, { cage: 'gold' }), has) && !validSetup(Object.assign({}, base, { cage: 5 }), has), 'online guest accepts a known cage style or none (older hosts), refuses anything else');
  // the owner's reference photos (rebuilt 2026-12-30): two panels per side, 11 openings across x 8 tall per panel, framed door built
  // into the panel beside the joint post, 4 openings wide, header at ~78% of the height, centred on the standard door gap
  ok(BLUE_CAGE.panelsPerSide === 2 && BLUE_CAGE.openingsAcross === 11 && BLUE_CAGE.rows === 8 && BLUE_CAGE.doorOpenings === 4 && Math.abs(BLUE_CAGE.doorTop - 0.78) < 1e-9, 'blue cage spec: 2 panels per side, 11 x 8 openings per panel, door 4 openings wide, header at 78%');
  for (const L of [13.8, 8.2]) { const S = blueCageSide(L); ok(S.panels.length === 2 && S.panels.every(p => p.openings === 11 && p.bars.length === 10) && Math.abs(S.seam - L / 2) < 1e-9 && S.posts.filter(p => p.kind === 'corner').length === 2 && S.posts.filter(p => p.kind === 'joint').length === 2 && S.posts.filter(p => p.kind === 'centre').length === 1 && !S.door, `side of ${L}: 2 panels x 11 openings (10 bars), joined at the middle (2 end posts + centre post), corner posts, no door`);
    for (const hi of [true, false]) { const D = blueCageSide(L, L / 2, hi), d = D.door, dp = D.panels.find(p => p.t0 <= d.t0 + 1e-9 && p.t1 >= d.t1 - 1e-9), s1 = (dp.t1 - dp.t0) / dp.openings;
      ok(D.panels.length === 2 && D.panels.map(p => p.openings).sort((a, b) => a - b).join() === '9,13' && Math.abs(d.c - L / 2) < 1e-9 && Math.abs((d.t1 - d.t0) / s1 - 4) < 1e-9 && (hi ? Math.abs(d.latch - dp.t1) < 1e-9 && d.hinge < d.latch : Math.abs(d.latch - dp.t0) < 1e-9 && d.hinge > d.latch) && Math.abs(Math.abs(d.latch - D.seam) - BLUE_CAGE.jointHalf * D.s) < 1e-9, `door side of ${L} (${hi ? 'post right' : 'post left'}): door centred on the door gap, 4 openings wide, last openings of its panel beside the joint post; panels 13 + 9`); } }
  // look only: the same seeded match plays out identically in either cage
  const mk = id => normWrestler({ id, name: id });
  const run = style => { let s = 12345; const rnd = Math.random; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647); try { const m = new Match({ teams: [[mk('A')], [mk('B')]], rules: Object.assign(defaultRules(), { type: 'cage', cageStyle: style }), arena: defaultArena() }); for (let i = 0; i < 60 * 240 && m.phase === 'fight'; i++) { m.step([]); m.events.length = 0; } return JSON.stringify([m.phase, m.result && m.result.method, m.result && m.result.winner, Math.round(m.time * 60)]); } finally { Math.random = rnd; } };
  const a = run('steel'), b = run('blue'); ok(a === b, 'blue cage is look only: same seeded CPU cage match result ' + a);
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
    const sides = await pg.evaluate(() => { const m = WW.play.m, R = m.ring, ap = R.offset(R.apronW - 0.05); return (WW.r.blueSides || []).map(o => { const e = R.edges[o.edge], a = ap[o.edge], b = ap[(o.edge + 1) % ap.length], L = Math.hypot(b.x - a.x, b.y - a.y); let gap = null; if (o.S.door) { const d = m.door, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L; gap = (d.x + d.e.n.x * R.apronW - a.x) * ux + (d.y + d.e.n.y * R.apronW - a.y) * uy; } return { panels: o.S.panels.map(p => p.openings), door: o.S.door && o.S.door.c, gap, isDoorEdge: e === m.door.e }; }); });
    ok(sides.length >= 2 && sides.every(s => s.panels.length === 2) && sides.filter(s => s.door != null).length === 1 && sides.every(s => (s.door != null) === s.isDoorEdge) && sides.filter(s => s.door != null).every(s => Math.abs(s.door - s.gap) < 0.01), 'drawn front sides: 2 panels each; the door is drawn on the door side, centred on the door gap (' + JSON.stringify(sides.map(s => s.panels)) + ')');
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
