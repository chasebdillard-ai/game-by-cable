// Battle Royal browser test: Exhibition offers it (3–6 wrestlers, help line, no team size / DQ rows), a 6-man title battle
// royal runs to a winner who gets the belt, the results screen lists the elimination order; a battle royal tournament
// (7 entrants → 2 heats + final) plays a heat and sims to a champion; no page errors. Skips without Playwright.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('royal browser: playwright not installed — skipped'); process.exit(0); }
const srv = spawn(process.execPath, ['tools/serve.mjs', String(process.env.WW_PORT || 8097), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); n++; console.log('  ✓', m); };
const mods = "const M=await import('./modes/menus.js'); const U=await import('./modes/ui.js'); const TU=await import('./modes/tournament.js'); const S=await import('./data/store.js'); const TZ=await import('./data/tournament.js');";
const ev = js => pg.evaluate(new Function('return (async()=>{' + mods + js + '})()'));
const ff = js => pg.evaluate(js => { const f = new Function('m', 'return (' + js + ')'); const m = WW.play.m; const t0 = performance.now(); while (m.phase === 'fight' && !f(m) && performance.now() - t0 < 60000) { m.step([]); m.events.length = 0; } return f(m); }, js);
try {
  await pg.goto(`http://localhost:${process.env.WW_PORT || 8097}/`); await pg.waitForFunction(() => window.WW && WW.play); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
  await ev("const st=S.settings(); st.entrances=false; S.saveSettings(st); WW.applySettings(st); const ws=S.DB.wrestlers; S.saveLastSetup({ size: 1, sides: 6, royalSides: 6, teams: ws.slice(0,6).map(w=>[w.id]), ctrl: ws.slice(0,6).map(()=>['cpu']), rules: { type: 'royal', title: 'cwf-world' }, arenaId: S.DB.arenas[0].id, entrances: false }); M.__resetExh(); U.show(M.ModeSelect); U.show(M.Exhibition, true);");
  await pg.waitForFunction(() => document.querySelectorAll('.slot').length === 6 && document.querySelector('[data-key=royalhelp]'), null, { timeout: 8000 }).catch(() => {});
  ok(await pg.evaluate(() => !!document.querySelector('[data-key=royalhelp]') && document.querySelectorAll('.slot').length === 6 && !document.querySelector('[data-key=size]')), 'Exhibition: Battle Royal with 6 wrestlers, rules help shown, no team-size row');
  ok(await pg.evaluate(() => /last one left in the ring/.test((document.querySelector('[data-key=trule]') || {}).textContent || '')), 'Exhibition: title battle royal explains the title rule');
  await ev("document.querySelector('[data-key=go]').click();"); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => WW.mode === 'match' && WW.play.m.ry && WW.play.m.all.length === 6 && !WW.play.m.rules.pins), '6-man battle royal starts (no pins)');
  ok(await ff("m.phase!=='fight'"), 'CPU battle royal finishes'); await pg.evaluate(() => { WW.play.paused = false; }); await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 30000 });
  ok(await pg.evaluate(() => document.querySelectorAll('[data-key=elims] li').length === 6 && /last one in the ring/.test(document.querySelector('[data-key=elims]').textContent)), 'results: elimination order (5 out + the winner) with times');
  ok(await ev("const m=WW.play.m; const win=m.teams[m.result.winTeam][0].d.id; return S.DB.titles.find(x=>x.id==='cwf-world').holders[0]===win;"), 'title battle royal: the winner holds the belt');
  // tournament: 7 entrants → 2 heats + final
  await ev("U.show(M.ModeSelect); document.querySelector('[data-key=tourney]').click(); await new Promise(r=>setTimeout(r,150)); document.querySelector('[data-key=new]').click(); await new Promise(r=>setTimeout(r,150)); const t=S.tournaments().slice(-1)[0]; t.format='royal'; t.purpose='none'; S.saveTournament(t); U.refresh(); await new Promise(r=>setTimeout(r,100)); for (let i=0;i<7;i++){ const ws=S.DB.wrestlers.filter(w=>!t.entrants.some(e=>e.members[0]===w.id)); t.entrants.push({key:'e'+i, members:[ws[i*3].id], name:''}); } S.saveTournament(t); U.refresh();");
  await pg.waitForTimeout(200); ok(await pg.evaluate(() => !!document.querySelector('[data-key=royalfmt]') && !document.querySelector('[data-key=tsize]')), 'tournament creator: Battle Royal format (singles, heats + final)');
  await ev("document.querySelector('[data-key=start]').click();"); await pg.waitForTimeout(250);
  ok(await ev("const t=S.tournaments().slice(-1)[0]; return t.status==='running' && t.matches.filter(m=>m.stage==='heat').length===2 && document.querySelectorAll('.tz-m').length===3;"), 'tournament: 2 battle royal heats + final on the bracket screen');
  await ev("document.querySelector('[data-key=watch]').click();"); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => WW.mode === 'match' && WW.play.m.ry && WW.play.m.all.length >= 3), 'tournament heat plays as a battle royal'); ok(await ff("m.phase!=='fight'"), 'heat finishes');
  await pg.evaluate(() => { WW.play.paused = false; }); await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 30000 }); await ev("document.querySelector('[data-key=bracket]').click();"); await pg.waitForTimeout(200);
  ok(await ev("const t=S.tournaments().slice(-1)[0]; const h=t.matches.find(m=>m.id==='h0'); return h.status==='done' && h.order.length===h.ents.length-1;"), 'heat result recorded with its elimination order');
  await ev("document.querySelector('[data-key=simall]').click();"); await pg.waitForTimeout(300);
  ok(await ev("const t=S.tournaments().slice(-1)[0]; const f=t.matches.find(m=>m.stage==='final'); return t.status==='done' && f.ents.length===4 && t.champion===f.winner;"), 'final (last two of each heat) decided, champion crowned');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`royal browser: ${n} passed`);
} catch (e) { console.error(e.message); if (errs.length) console.error(errs.join('\n')); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
