// Phase 3 browser test: ladder title match (belt hangs + grab HUD), title change shows on the Champions screen and
// survives a reload (save file), WarCage on the double ring, cage door, roster records. Skips without Playwright.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('phase3 browser: playwright not installed — skipped'); process.exit(0); }
const srv = spawn(process.execPath, ['tools/serve.mjs', String(process.env.WW_PORT || 8097), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); n++; console.log('  ✓', m); };
const RULES = { type: 'normal', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, timeLimit: 30, tornado: false, cageEscape: 'both', difficulty: 'normal', weaponSet: {} };
const ff = js => pg.evaluate(js => { const f = new Function('m', 'return (' + js + ')'); const m = WW.play.m; const t0 = performance.now(); while (m.phase === 'fight' && !f(m) && performance.now() - t0 < 60000) { m.step([]); m.events.length = 0; } return f(m); }, js);
try {
  await pg.goto(`http://localhost:${process.env.WW_PORT || 8097}/`); await pg.waitForFunction(() => window.WW && WW.play); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
  // ladder title match: Vane takes the CWF World title from Halloway by retrieving it
  await pg.evaluate(R => WW.startMatch({ size: 1, sides: 2, teams: [['cwf-halloway'], ['cwf-vane']], ctrl: [['cpu'], ['cpu']], rules: Object.assign({}, R, { type: 'ladder', title: 'cwf-world' }), arenaId: 'cwf-arena', noEntrance: true }), RULES); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => WW.play.m.item.kind === 'belt' && WW.r.belt && WW.r.belt.id === 'cwf-world'), 'ladder title match hangs the CWF World belt');
  ok(await pg.evaluate(() => !WW.r.podium), 'ladder title match: no podium (the belt hangs above the ring instead)');
  await pg.evaluate(() => { const m = WW.play.m; const [a, v] = m.all; a.setState('down', { downT: 99 }); const L = m.objects.find(o => o.type === 'ladder'); L.state = 'setup'; L.x = 0.2; L.y = 0; L.z = 16; v.x = 0.2; v.y = 0; m.startClimbLadder(v, L); v.climbZ = 44; });
  ok(await ff("m.all[1].state==='grab'"), 'challenger reaches the grab mini-game'); await pg.waitForTimeout(200); ok(errs.length === 0, 'grab HUD draws without errors');
  ok(await ff("m.phase!=='fight'"), 'retrieval ends the match'); await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 20000 });
  ok(await pg.evaluate(() => WW.play.titleOutcome && WW.play.titleOutcome.outcome === 'new' && WW.play.m.result.method === 'Ladder Retrieval'), 'new champion by ladder retrieval');
  await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
  const champ = await pg.evaluate(async () => { const M = await import('./modes/menus.js'); const U = await import('./modes/ui.js'); const V = await import('./modes/universe.js'); U.show(M.ModeSelect); U.show(V.Champions, true); document.querySelector('[data-key="tab-cwf"]').click(); await new Promise(r => setTimeout(r, 100)); return document.querySelector('[data-key="c-cwf-world"]').textContent; });
  ok(/Victor Vane/.test(champ) && /reign #2/.test(champ), 'Champions screen shows the new champion after a reload (save file)');
  const rec = await pg.evaluate(async () => { const S = await import('./data/store.js'); return [S.recordOf('cwf-vane'), S.recordOf('cwf-halloway')]; }); ok(rec[0].w === 1 && rec[1].l === 1 && rec[0].titles.length === 1, 'W/L records + title history saved');
  // owner 2026-12-29: no belt worn in matches — the title sits on the ringside podium (any match type / structure) and the winner collects it
  for (const [type, teams, arena] of [['normal', [['cwf-vane'], ['cwf-halloway']], 'cwf-arena'], ['chamber', [['cwf-vane'], ['cwf-halloway'], ['cwf-reed'], ['cwf-kincaid']], 'cwf-arena'], ['warcage', [['cwf-vane'], ['cwf-halloway']], 'llg-arena']]) {
    await pg.evaluate(([R, type, teams, arena]) => WW.startMatch({ size: 1, sides: teams.length, teams, ctrl: teams.map(() => ['cpu']), rules: Object.assign({}, R, { type, title: 'cwf-world', entryEvery: 0.5 }), arenaId: arena, noEntrance: true }), [RULES, type, teams, arena]); await pg.waitForTimeout(300);
    ok(await pg.evaluate(() => WW.r.podium && WW.r.podium.kind === 'belt' && WW.r.podium.belt.id === 'cwf-world' && WW.r.props.some(p => p.k === 'podium') && WW.play.m.all.every(w => !w.beltShow && !w.entBelt)), type + ' title match: belt on the ringside podium, nobody wearing it');
    ok(await pg.evaluate(() => { const r = WW.r, m = WW.play.m, pod = r.props.find(p => p.k === 'podium'), desk = r.props.find(p => p.k === 'desk'); const s = r.PX(pod.x, pod.y, 30), c = r.canvas || document.querySelector('canvas');
      return pod.x + pod.y > 0 && pod.x - pod.y < 0 && m.ring.sd(pod.x, pod.y) > m.ring.apronW + 0.5 && (!desk || Math.hypot(pod.x - desk.x, pod.y - desk.y) > desk.len / 2 + 1.2) && (!m.ch || m.ch.pods.every(p => Math.hypot(pod.x - p.x, pod.y - p.y) > 2.6)) && !r.nearStage(pod.x, pod.y) && s.x > 0 && s.x < c.width && s.y > c.height * 0.4 && s.y < c.height; }), type + ' title match: podium on the front-left floor (in front of the ring, lower half of the screen), clear of the desk / pods / ramp');
  }
  await pg.evaluate(() => WW.play.skip()); ok(await ff("m.phase!=='fight'"), 'title match finishes'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => WW.r.present && WW.r.present.kind === 'belt' && WW.r.present.ids.length >= 1), 'the champion after the result collects the belt from the podium');
  // WarCage on the double ring (staggered), then the cage door
  await pg.evaluate(R => WW.startMatch({ size: 2, sides: 2, teams: [['cwf-reed', 'cwf-kincaid'], ['llg-cometa', 'llg-halcon']], ctrl: [['cpu', 'cpu'], ['cpu', 'cpu']], rules: Object.assign({}, R, { type: 'warcage', staggered: true, entryEvery: 0.5 }), arenaId: 'llg-arena', noEntrance: true }), RULES); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => WW.play.m.ring.multi && WW.r.m.ring.rings.length === 2), 'WarCage uses the double ring'); ok(await ff("m.beyond"), 'all entrants in → Lockdown'); ok(await ff("m.phase!=='fight'"), 'WarCage finishes');
  await pg.evaluate(R => WW.startMatch({ size: 1, sides: 2, teams: [['ntpw-aragami'], ['ntpw-kaminari']], ctrl: [['cpu'], ['cpu']], rules: Object.assign({}, R, { type: 'cage', cageEscape: 'door' }), arenaId: 'ntpw-korakuen', noEntrance: true }), RULES); await pg.waitForTimeout(300);
  await pg.evaluate(() => { const m = WW.play.m; m.all[1].setState('down', { downT: 99 }); m.startDoorExit(m.all[0]); }); ok(await ff("m.phase!=='fight'") && await pg.evaluate(() => WW.play.m.result.method === 'Escaped through the Door'), 'cage door escape wins');
  // Chamber of Elimination: the results screen lists the elimination order (5 eliminated + the winner)
  await pg.evaluate(R => WW.startMatch({ size: 1, sides: 6, teams: [['cwf-halloway'], ['cwf-vane'], ['cwf-reed'], ['cwf-kincaid'], ['ntpw-aragami'], ['ntpw-kaminari']], ctrl: Array(6).fill(['cpu']), rules: Object.assign({}, R, { type: 'chamber', entryEvery: 1 }), arenaId: 'cwf-arena', noEntrance: true }), RULES); await pg.waitForTimeout(300);
  ok(await ff("m.phase!=='fight'"), 'chamber finishes'); await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 20000 });
  const el = await pg.evaluate(() => { const b = document.querySelector('[data-key=elims]'); return b ? [...b.querySelectorAll('li')].map(x => x.textContent) : []; });
  ok(el.length === 6 && /winner/.test(el[5]) && /by .+ · \d+:\d\d/.test(el[0]), 'results screen shows the Chamber elimination order: ' + el.join(' / '));
  await pg.waitForTimeout(300); ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  console.log(`phase3 browser test: PASS (${n})`);
} catch (e) { console.error('phase3 browser test: FAIL', e.message, errs); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
