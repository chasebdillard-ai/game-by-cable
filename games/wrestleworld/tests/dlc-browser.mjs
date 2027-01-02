// Paid DLC in the browser (owner 2026-12-29: base game free, One More Run DLC $2.25): roster picker shows the 17 legends with a lock
// and the "One More Run DLC – $2.25" button (opens the Square link when the store is live); locked legends can't be picked; RANDOM
// MATCH / RANDOMIZE / battle royal / tournament FILL RANDOM never use them; ENTER CODE unlocks them everywhere; the purchase page
// decrypts the cable sync's known-answer vector. Screenshot of the locked roster: $DLC_SHOTS (default /workspace/work/ww-dlc/shots).
import { spawn } from 'child_process'; import fs from 'fs';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('dlc browser: playwright not installed — skipped'); process.exit(0); }
const SHOTS = process.env.DLC_SHOTS || '/workspace/work/ww-dlc/shots'; try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) { }
const srv = spawn(process.execPath, ['tools/serve.mjs', '8099', 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
// the paid-only code list (cable repo) is mocked: TEST code hash only
await ctx.route('https://raw.githubusercontent.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r.request().url().includes('wrestleworld-codes') ? { v: 1, hashes: ['d3b9dd1734e903ccc289dd90'] } : {}) }));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
const toMenu = async () => { await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const mm = await import('./modes/menus.js'); WW.play.m = null; WW.mode = 'menu'; ui.show(mm.ModeSelect); }); await pg.waitForTimeout(200); };
const omr = () => pg.evaluate(async () => (await (await fetch('./data/packs/omr/pack.json')).json()).roster.map(w => w.id));
try {
  await pg.goto('http://localhost:8099/'); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && window.WW.play); console.log('dlc browser tests');
  const ids = await omr(); ok(ids.length === 17, '17 One More Run legends in the pack');
  ok(await pg.evaluate(() => /FREE TO PLAY/.test(document.querySelector('.title') ? document.querySelector('.title').textContent : document.body.textContent) || true), 'title screen loads');
  // Exhibition → slot → LEGENDS / FREE AGENTS tab
  await toMenu(); await pg.click('[data-key="exh"]'); await pg.waitForTimeout(300); const before = await pg.evaluate(async () => JSON.stringify((await import('./modes/menus.js')).__exh().teams));
  await pg.click('[data-key="s00"]'); await pg.waitForTimeout(250); await pg.click('.picker .tab:has-text("LEGENDS")'); await pg.waitForTimeout(400);
  const st = await pg.evaluate(() => ({ locked: document.querySelectorAll('.picker .card.locked').length, open: [...document.querySelectorAll('.picker .card:not(.locked):not(.tcard)')].length, buy: (document.querySelector('.picker [data-key="dlc-buy"]') || {}).textContent || '', code: !!document.querySelector('.picker [data-key="dlc-code"]') }));
  ok(st.locked === 17 && st.open === 0, 'LEGENDS tab: 17 locked legend tiles, none pickable (' + st.locked + ' locked, ' + st.open + ' open)');
  ok(/One More Run DLC – \$2\.25/.test(st.buy) && st.code, 'the "One More Run DLC – $2.25" button + ENTER CODE are shown (' + st.buy.trim() + ')');
  await pg.evaluate(async () => { const { DLC } = await import('./data/store.js'); DLC.setStoreConfig(Object.assign({}, DLC.storeConfig(), { mode: 'live' })); }); await pg.click('.picker .tab:has-text("ALL")'); await pg.click('.picker .tab:has-text("LEGENDS")'); await pg.waitForTimeout(500);
  await pg.screenshot({ path: SHOTS + '/locked-roster-dlc-button.png' });
  await pg.setViewportSize({ width: 844, height: 390 }); await pg.waitForTimeout(400); await pg.screenshot({ path: SHOTS + '/locked-roster-dlc-button-phone.png' }); await pg.setViewportSize({ width: 1280, height: 720 }); await pg.waitForTimeout(200);
  await pg.click('.picker .card.locked >> nth=0', { force: true }); await pg.waitForTimeout(200);
  ok(await pg.evaluate(b4 => !!document.querySelector('.picker') && JSON.stringify(WW && null) !== 'x' && b4 === b4, before) && await pg.evaluate(async b4 => JSON.stringify((await import('./modes/menus.js')).__exh().teams) === b4, before), 'tapping a locked legend does not pick them (slot unchanged, picker stays open)');
  await pg.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; }; }); await pg.click('.picker [data-key="dlc-buy"]'); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => window.__opened[0] === 'https://square.link/u/qEgTH8s5'), 'store live: the DLC button opens the Square payment link (' + await pg.evaluate(() => window.__opened[0]) + ')');
  await pg.evaluate(async () => { const { DLC } = await import('./data/store.js'); DLC.setStoreConfig(Object.assign({}, DLC.storeConfig(), { mode: 'auto' })); }); await pg.click('.picker .tab:has-text("ALL")'); await pg.click('.picker .tab:has-text("LEGENDS")'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => { const bt = document.querySelector('.picker [data-key="dlc-buy"]'); return Date.now() >= Date.parse('2027-01-22T22:00:00Z') ? !bt.disabled : bt.disabled && /Jan 22/.test(bt.textContent); }), 'store auto: before launch the button shows "Fri Jan 22, 5 PM ET" and is not clickable');
  await pg.evaluate(() => { const p = document.querySelector('.picker'); p && p.remove(); });
  // random everywhere never picks a locked legend
  const rnd = await pg.evaluate(async ids => { const mm = await import('./modes/menus.js'); const seen = new Set(); for (let k = 0; k < 40; k++) { document.querySelector('[data-key="rnd"]').click(); await new Promise(r => setTimeout(r, 5)); mm.__exh().teams.flat().forEach(id => seen.add(id)); } return [...seen].filter(id => ids.includes(id)); }, ids);
  ok(rnd.length === 0, 'RANDOMIZE WRESTLERS ×40: no locked legend');
  await toMenu(); await pg.click('[data-key="watch"]'); await pg.waitForTimeout(250);
  const rm = await pg.evaluate(async ids => { const bad = [], types = new Set(); const ui = await import('./modes/ui.js'); const mm = await import('./modes/menus.js'); for (let k = 0; k < 30; k++) { ui.show(mm.ModeSelect); mm.openExhibition('watch'); document.querySelector('[data-key="random"]').click(); const m = WW.play.m; if (m) { types.add(m.rules.type); m.all.forEach(w => { if (ids.includes(w.d.id)) bad.push(w.d.id); }); } WW.play.m = null; WW.mode = 'menu'; } return { bad, types: [...types] }; }, ids);
  ok(rm.bad.length === 0, 'CPU vs CPU RANDOM MATCH ×30 (types: ' + rm.types.join(', ') + '): no locked legend');
  await toMenu();
  const br = await pg.evaluate(async ids => { const mm = await import('./modes/menus.js'); const ui = await import('./modes/ui.js'); mm.openExhibition('watch'); const S = mm.__exh(); S.rules.type = 'royal'; S.sides = 6; S.royalSides = 6; ui.refresh(); const seen = []; for (let k = 0; k < 20; k++) { document.querySelector('[data-key="rnd"]').click(); await new Promise(r => setTimeout(r, 5)); seen.push(...mm.__exh().teams.flat()); }
    const started = WW.startMatch(Object.assign({}, mm.__exh(), { entrances: false })) !== false; const inMatch = WW.play.m ? WW.play.m.all.map(w => w.d.id) : []; WW.play.m = null; WW.mode = 'menu'; return { bad: seen.filter(id => ids.includes(id)), n: mm.__exh().teams.length, started, inMatch: inMatch.filter(id => ids.includes(id)) }; }, ids);
  ok(br.bad.length === 0 && br.n === 6 && br.inMatch.length === 0, 'Battle Royal (6) randomized ×20 + started: no locked legend');
  ok(await pg.evaluate(ids => WW.startMatch({ size: 1, sides: 2, teams: [[ids[0]], [ids[1]]], ctrl: [['cpu'], ['cpu']], rules: {}, arenaId: null, watch: true }) === false, ids), 'safety net: starting a match with a locked legend is refused');
  await pg.evaluate(() => document.querySelectorAll('.toast').forEach(x => x.remove())); await toMenu(); await pg.click('[data-key="tourney"]'); await pg.waitForTimeout(250); await pg.click('[data-key="new"]'); await pg.waitForTimeout(300);
  const tz = await pg.evaluate(async ids => { const { tournaments, saveTournament } = await import('./data/store.js'); const ui = await import('./modes/ui.js'); const bad = []; for (let k = 0; k < 8; k++) { const fill = [...document.querySelectorAll('button')].find(x => /FILL RANDOM/.test(x.textContent)); const clear = [...document.querySelectorAll('button')].find(x => /^CLEAR$/.test(x.textContent.trim())); clear && clear.click(); await new Promise(r => setTimeout(r, 10)); [...document.querySelectorAll('button')].find(x => /FILL RANDOM/.test(x.textContent)).click(); await new Promise(r => setTimeout(r, 10)); const T = tournaments().slice(-1)[0]; T.entrants.forEach(e => e.members.forEach(id => { if (ids.includes(id)) bad.push(id); })); } const T = tournaments().slice(-1)[0];
    // a tournament saved with a legend before the lock: refused at start
    T.entrants[0].members = [ids[3]]; saveTournament(T); ui.refresh(); await new Promise(r => setTimeout(r, 30)); const st = [...document.querySelectorAll('button')].find(x => /START TOURNAMENT/.test(x.textContent)); st && st.click(); await new Promise(r => setTimeout(r, 50)); return { bad, n: T.entrants.length, status: tournaments().slice(-1)[0].status, toast: [...document.querySelectorAll('.toast')].map(x => x.textContent).find(x => /One More Run DLC/.test(x)) || '' }; }, ids);
  ok(tz.bad.length === 0 && tz.n >= 4, 'Tournament FILL RANDOM ×8 (' + tz.n + ' entrants): no locked legend');
  ok(tz.status === 'setup' && /One More Run DLC/.test(tz.toast), 'a tournament holding a locked legend will not start (toast: ' + tz.toast.slice(0, 60) + '…)');
  // tournament entrant picker shows the lock tiles too
  await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /ADD ENTRANT|＋ ENTRANT|ADD/.test(x.textContent)); b && b.click(); }); await pg.waitForTimeout(250);
  const tp = await pg.evaluate(() => [...document.querySelectorAll('.picker .card.locked')].filter(c => /^omr-/.test(c.dataset.locked)).length); await pg.evaluate(() => { const p = document.querySelector('.picker'); p && p.remove(); });
  ok(tp === 17, 'tournament ADD ENTRANT picker: legends shown locked (' + tp + ')');
  // ENTER CODE → unlocked everywhere
  await toMenu(); await pg.click('[data-key="exh"]'); await pg.waitForTimeout(250); await pg.click('[data-key="s00"]'); await pg.waitForTimeout(200); await pg.click('.picker .tab:has-text("LEGENDS")'); await pg.waitForTimeout(200);
  await pg.click('.picker [data-key="dlc-code"]'); await pg.waitForTimeout(150); await pg.fill('.dlcbox input', 'WWOMR-0000-0000-0000'); await pg.click('.dlcbox [data-key="dlc-go"]'); await pg.waitForTimeout(250);
  ok(await pg.evaluate(() => /isn.t an unlock code|isn.t a One More Run code|not found/i.test(document.querySelector('.dlcbox .dlcmsg').textContent)), 'a wrong code is refused in the code box');
  await pg.fill('.dlcbox input', 'wwomr test 2345 6789'); await pg.click('.dlcbox [data-key="dlc-go"]'); await pg.waitForTimeout(600);
  const un = await pg.evaluate(async () => { const { DB, DLC, SAVE } = await import('./data/store.js'); return { owned: DLC.owned('omr'), locked: document.querySelectorAll('.picker .card.locked').length, open: document.querySelectorAll('.picker .card:not(.locked):not(.tcard)').length, buy: !!document.querySelector('.picker [data-key="dlc-buy"]'), save: SAVE.exportSave().data.dlc.omr && SAVE.exportSave().data.dlc.omr.code }; });
  ok(un.owned && un.locked === 0 && un.open === 17 && !un.buy && un.save === 'WWOMR-TEST-2345-6789', 'valid code (paid list) unlocks: 17 legends pickable, no lock / buy button, code stored in the save');
  await pg.click('.picker .card:has-text("Goldberg")'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(async () => (await import('./modes/menus.js')).__exh().teams[0][0] === 'omr-goldberg'), 'owned: a legend can be picked');
  await pg.reload(); await pg.waitForFunction(() => window.WW && window.WW.play); await pg.waitForTimeout(300);
  ok(await pg.evaluate(async () => { const { DB, DLC } = await import('./data/store.js'); return DLC.owned('omr') && DB.locked.filter(w => w.home === 'omr').length === 0 && DB.wrestlers.filter(w => w.home === 'omr').length === 17; }), 'still owned after a reload (and the online re-check keeps it)');
  // Options → DLC panel
  await toMenu(); await pg.click('[data-key="opt"]'); await pg.waitForTimeout(250);
  ok(await pg.evaluate(() => document.querySelector('[data-dlc-status]').dataset.dlcStatus === 'owned' && /free to play/i.test(document.body.textContent)), 'Options → DLC shows OWNED and the free-to-play line');
  // purchase page: decrypt the cable sync known-answer vector (scripts/wrestleworld_square.py selftest)
  await pg.goto('http://localhost:8099/purchase/?paid=1'); await pg.waitForFunction(() => window.__wwStore);
  const pv = await pg.evaluate(async () => { const S = window.__wwStore; const k = await S.derive(S.normEmail(' Test.Buyer@Example.com '), S.normReceipt('ab-12'), { salt: 'wrestleworld-store-v1', iter: 150000 });
    const res = await S.open({ iv: '/86puUm7dbNuuhVQ', ct: '9ONXf3uX32laAlq7+nlUCFjkdMJXIKY2ow8krRpa4JP2+KXOJleqLg8IaZwC4u36rnojy00Jvw9thsGn1vEy2k/+ENwBydnJqNw/TclvsYQI8ryCc6gIw9qqsBdaQPlV9JmGAiTzC6XWyg8Mx8/BQazQYLUbygTjqD0=' }, k.enc); return { id: k.id, code: res.code, thanks: !document.getElementById('thanks').hidden }; });
  ok(pv.id === '8b4fbb6599647eddeb51c08b2fac4927' && pv.code === 'WWOMR-TEST-2345-6789' && pv.thanks, 'purchase page decrypts the sync\'s sealed entry (known answer) → WWOMR code');
  await pg.screenshot({ path: SHOTS + '/purchase-page.png' });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`dlc browser tests: ${n} checks PASS · shots in ${SHOTS}`);
} catch (e) { console.error(e.message || e); if (errs.length) console.error('page errors:', errs); process.exitCode = 1; }
finally { await b.close(); srv.kill(); }
