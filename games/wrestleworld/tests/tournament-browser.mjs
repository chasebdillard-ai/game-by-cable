// Tournament browser test: create in the UI, fill, start, watch a real match (podium + desk draw), sim the rest,
// final presentation, Champions shows the new champion after a reload, no page errors. Skips without Playwright.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('tournament browser: playwright not installed — skipped'); process.exit(0); }
const srv = spawn(process.execPath, ['tools/serve.mjs', String(process.env.WW_PORT || 8098), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); n++; console.log('  ✓', m); };
const mods = "const M=await import('./modes/menus.js'); const U=await import('./modes/ui.js'); const TU=await import('./modes/tournament.js'); const S=await import('./data/store.js'); const TZ=await import('./data/tournament.js'); const V=await import('./modes/universe.js');";
const ev = js => pg.evaluate(new Function('return (async()=>{' + mods + js + '})()'));
const ff = js => pg.evaluate(js => { const f = new Function('m', 'return (' + js + ')'); const m = WW.play.m; const t0 = performance.now(); while (m.phase === 'fight' && !f(m) && performance.now() - t0 < 60000) { m.step([]); m.events.length = 0; } return f(m); }, js);
try {
  await pg.goto(`http://localhost:${process.env.WW_PORT || 8098}/`); await pg.waitForFunction(() => window.WW && WW.play); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
  await ev("const st=S.settings(); st.entrances=false; S.saveSettings(st); WW.applySettings(st); U.show(M.ModeSelect); document.querySelector('[data-key=tourney]').click(); await new Promise(r=>setTimeout(r,150)); document.querySelector('[data-key=new]').click();");
  await pg.waitForTimeout(200); ok(await pg.evaluate(() => !!document.querySelector('[data-key=purpose]')), 'creator opens from Mode Select → Tournaments');
  await ev("const t=S.tournaments()[0]; t.purpose='vacant'; t.titleId='cwf-world'; t.bracketSize=4; S.saveTournament(t); U.refresh(); document.querySelector('[data-key=fill]').click();"); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => document.querySelectorAll('.tz-ent').length === 4), 'fill random adds 4 entrants');
  await ev("document.querySelector('[data-key=start]').click();"); await pg.waitForTimeout(200);
  ok(await ev("const t=S.tournaments()[0]; return t.status==='running' && S.DB.titles.find(x=>x.id==='cwf-world').holders.length===0;"), 'start: bracket built, title vacated');
  await ev("document.querySelector('[data-key=watch]').click();"); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => WW.mode === 'match' && WW.r.podium && WW.r.podium.kind === 'belt' && WW.r.props.length === 2), 'tournament match: belt on the podium by the commentary desk');
  ok(await ff("m.phase!=='fight'"), 'tournament match finishes'); await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 20000 });
  ok(await pg.evaluate(() => !!document.querySelector('[data-key=bracket]')), 'results offer BRACKET ▶');
  await ev("document.querySelector('[data-key=bracket]').click();"); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => document.querySelectorAll('.tz-e.won').length >= 1), 'winner advanced in the bracket');
  await ev("const T=S.tournaments()[0]; let m; while((m=TZ.nextMatch(T)) && m.stage!=='final'){ const r=TZ.quickSim(T,m,TU.rating); TZ.reportResult(T,m.id,r.side,{method:r.method}); } S.saveTournament(T); TU.launch(T, TZ.nextMatch(T), 'watch');"); await pg.waitForTimeout(300);
  ok(await ff("m.phase!=='fight'"), 'final finishes'); await pg.evaluate(() => { WW.play.paused = false; }); await pg.waitForTimeout(800);
  ok(await pg.evaluate(() => WW.r.present && WW.r.present.kind === 'belt' && WW.play.m.all.some(w => w.aloft)), 'final: winner presented the belt and holds it aloft');
  await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 20000 });
  ok(await ev("const T=S.tournaments()[0]; const ti=S.DB.titles.find(x=>x.id==='cwf-world'); return T.status==='done' && ti.holders.length===1 && ti.holders[0]===T.entrants[T.champion].members[0];"), 'vacant title crowned to the tournament winner');
  await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
  const txt = await ev("U.show(M.ModeSelect); U.show(V.Champions,true); document.querySelector('[data-key=\"tab-cwf\"]').click(); await new Promise(r=>setTimeout(r,150)); document.querySelector('[data-key=\"c-cwf-world\"]').click(); await new Promise(r=>setTimeout(r,150)); return document.querySelector('[data-key=\"c-cwf-world\"]').textContent;");
  ok(/Won tournament/.test(txt) && /reign #2/.test(txt), 'Champions shows the tournament champion after a reload');
  await ev("document.querySelector('[data-key=\"tab-tourneys\"]').click();"); await pg.waitForTimeout(150); ok(await pg.evaluate(() => /🏆/.test(document.querySelector('.champs').textContent)), 'tournament history listed');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  console.log(`tournament browser test: PASS (${n})`);
} catch (e) { console.error('tournament browser test: FAIL', e.message, errs); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
