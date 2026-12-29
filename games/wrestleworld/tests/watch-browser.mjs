// CPU vs CPU = the full match setup (owner, 2026-12-29): Mode Select → CPU vs CPU opens the same setup screen as Exhibition
// with every slot on CPU; promotions, wrestlers, every match type, title, venue, ring and show are honoured; any slot can be
// switched to a player; RANDOM MATCH is an explicit button. Also renders the owner's "nothing locked" examples.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('watch browser: playwright not installed — skipped'); process.exit(0); }
const srv = spawn(process.execPath, ['tools/serve.mjs', String(process.env.WW_PORT || 8097), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
const toMenu = async () => { await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const mm = await import('./modes/menus.js'); WW.play.m = null; WW.mode = 'menu'; ui.show(mm.ModeSelect); }); await pg.waitForTimeout(250); };
const openWatch = async () => { await toMenu(); await pg.click('[data-key="watch"]'); await pg.waitForTimeout(300); };
try {
  await pg.goto(`http://localhost:${process.env.WW_PORT || 8097}/`); await pg.waitForFunction(() => window.WW && window.WW.play); console.log('watch browser tests');
  await openWatch();
  ok(await pg.evaluate(() => /CPU vs CPU/.test(document.querySelector('.hdr').textContent) && !!document.querySelector('[data-key="go"]') && !!document.querySelector('[data-key="random"]') && !!document.querySelector('[data-key="type"]') && !!document.querySelector('[data-key="title"]') && !!document.querySelector('[data-key="venue"]')), 'CPU vs CPU opens the full setup (match type, title, venue, ring, show) with an explicit RANDOM MATCH button — no random jump');
  ok(await pg.evaluate(async () => (await import('./modes/menus.js')).__exh().ctrl.flat().every(c => c === 'cpu')), 'every slot starts on CPU');
  // WarCage 2v2 with TNA wrestlers
  await pg.evaluate(async () => { const mm = await import('./modes/menus.js'); const { DB } = await import('./data/store.js'); const ui = await import('./modes/ui.js'); const S = mm.__exh(); const tna = DB.wrestlers.filter(w => w.promo === 'tna');
    Object.assign(S, { size: 2, sides: 2, teams: [[tna[0].id, tna[1].id], [tna[2].id, tna[3].id]], ctrl: [['cpu', 'cpu'], ['cpu', 'cpu']], arenaId: 'tna-impact-zone', venue: null, entrances: false }); S.rules.type = 'warcage'; S.rules.title = null; ui.refresh(); });
  await pg.waitForTimeout(200); await pg.click('[data-key="go"]'); await pg.waitForTimeout(700);
  ok(await pg.evaluate(() => { const m = WW.play.m; return WW.mode === 'match' && m.rules.warcage && m.ring.multi && m.all.length === 4 && m.all.every(w => w.ctrl === 'cpu' && w.d.promo === 'tna') && m.arena.id === 'tna-impact-zone'; }), 'CPU vs CPU WarCage with TNA wrestlers starts with the chosen settings (two rings, 4 CPUs, TNA ring)');
  // Steel Cage for the AEW World title in the baseball stadium
  await openWatch();
  await pg.evaluate(async () => { const mm = await import('./modes/menus.js'); const { DB } = await import('./data/store.js'); const ui = await import('./modes/ui.js'); const S = mm.__exh(); const aew = DB.wrestlers.filter(w => w.promo === 'aew'); const t = DB.titles.find(x => x.id === 'aew-world');
    const champ = (t.holders || [])[0] || aew[0].id; const chal = aew.find(w => w.id !== champ).id;
    Object.assign(S, { size: 1, sides: 2, teams: [[champ], [chal]], ctrl: [['cpu'], ['cpu']], arenaId: 'aew-dynamite', venue: 'baseball', arenaSize: 'huge', entrances: false }); S.rules.type = 'cage'; S.rules.title = 'aew-world'; ui.refresh(); });
  await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => /AEW World/i.test(document.querySelector('[data-key="title"]').textContent)), 'the AEW World Championship is offered and selected');
  await pg.click('[data-key="go"]'); await pg.waitForTimeout(700);
  ok(await pg.evaluate(() => { const m = WW.play.m; return WW.mode === 'match' && m.rules.cage && m.cfg.rules.title === 'aew-world' && WW.play.title && WW.play.title.id === 'aew-world' && m.arena.venue === 'baseball' && m.arena.crowdRows === 16 && m.arena.id === 'aew-dynamite' && m.all.every(w => w.ctrl === 'cpu'); }), 'CPU vs CPU Steel Cage for the AEW World title in the baseball stadium starts with the chosen settings');
  // any slot can be a player in any match type (Chamber here)
  await openWatch();
  await pg.evaluate(async () => { const mm = await import('./modes/menus.js'); const ui = await import('./modes/ui.js'); const S = mm.__exh(); S.rules.type = 'chamber'; S.rules.title = null; S.venue = null; S.arenaSize = null; S.entrances = false; ui.refresh(); });
  await pg.waitForTimeout(200); await pg.evaluate(() => document.querySelector('.slot .ct').click()); await pg.waitForTimeout(200); await pg.click('[data-key="go"]'); await pg.waitForTimeout(700);
  ok(await pg.evaluate(() => { const m = WW.play.m; return !!m.ch && m.teams.length === 6 && m.all.filter(w => w.ctrl !== 'cpu').length === 1; }), 'a CPU vs CPU setup slot switched to P1 plays in a Chamber of Elimination');
  // explicit random
  await openWatch(); await pg.click('[data-key="random"]'); await pg.waitForTimeout(600); ok(await pg.evaluate(() => WW.mode === 'match' && WW.play.m.all.every(w => w.ctrl === 'cpu')), 'RANDOM MATCH starts a random CPU vs CPU match');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`watch browser: ${n} passed`);
} catch (e) { console.error(e.message || e); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
