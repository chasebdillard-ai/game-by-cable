// Mobile navigation test (iPhone portrait + landscape, touch): every menu / sub-screen has a visible, thumb-sized Back
// button top-left that goes back one screen; the phone/browser back gesture (history popstate) goes back one screen
// instead of leaving the page; in a match a touch Pause button opens Pause → Quit to menu. Skips without Playwright.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('back browser: playwright not installed — skipped'); process.exit(0); }
const srv = spawn(process.execPath, ['tools/serve.mjs', String(process.env.WW_PORT || 8096), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); n++; console.log('  ✓', m); };
const VIEWS = { 'iphone-portrait': { width: 390, height: 844 }, 'iphone-landscape': { width: 844, height: 390 } };
const SHOTS = process.env.WW_SHOTS || ''; // optional folder for screenshots
try {
  for (const [name, viewport] of Object.entries(VIEWS)) {
    const ctx = await b.newContext({ viewport, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto(`http://localhost:${process.env.WW_PORT || 8096}/`); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
    const scr = () => pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const h = document.querySelector('#ui .hdr'); return h ? h.firstChild.textContent.trim() : (document.querySelector('#ui .pause') ? 'PAUSE' : 'TITLE'); });
    const back = async () => { const r = await pg.evaluate(() => { const e = document.querySelector('.backbtn'); if (!e) return null; const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, w: q.width, h: q.height, vis: getComputedStyle(e).display !== 'none' }; }); return r; };
    ok(!(await back()), `${name}: no Back button on the title screen`);
    await pg.tap('#ui'); await pg.waitForTimeout(300); // title → mode select
    let r = await back(); ok(r && r.vis && r.x < 40 && r.y < 50 && r.w >= 44 && r.h >= 44, `${name}: Mode Select shows a thumb-sized Back button top-left (${r && Math.round(r.w)}×${r && Math.round(r.h)} at ${r && Math.round(r.x)},${r && Math.round(r.y)})`);
    for (const [key, label] of [['exh', 'Exhibition'], ['tourney', 'Tournaments'], ['champs', 'Champions'], ['roster', 'Roster'], ['edit', 'Edit'], ['opt', 'Options']]) {
      await pg.tap(`[data-key=${key}]`); await pg.waitForTimeout(250); const s = await scr(); r = await back(); ok(r && r.vis && r.w >= 44 && r.h >= 44, `${name}: ${label} (${s}) has the Back button`);
      if (SHOTS && key === 'exh') await pg.screenshot({ path: `${SHOTS}/30-back-button-exhibition-${name}.png` });
      await pg.tap('.backbtn'); await pg.waitForTimeout(250); ok(await pg.$('[data-key=exh]'), `${name}: Back from ${label} returns to Mode Select`); }
    // phone back gesture: Mode Select → Exhibition, history back → Mode Select, still on the page
    await pg.tap('[data-key=exh]'); await pg.waitForTimeout(250); await pg.goBack({ waitUntil: 'commit' }).catch(() => {}); await pg.waitForTimeout(400);
    ok(await pg.evaluate(() => !!window.WW) && await pg.$('[data-key=exh]'), `${name}: back gesture goes back one screen (Exhibition → Mode Select) without leaving the page`);
    await pg.goBack({ waitUntil: 'commit' }).catch(() => {}); await pg.waitForTimeout(400); ok(await pg.evaluate(() => !!window.WW) && (await scr()) === 'TITLE', `${name}: back gesture again → title screen`);
    // in a match: the touch pause button → Pause → Quit to menu; the back gesture pauses
    await pg.evaluate(() => WW.startMatch({ size: 1, teams: [['ntpw-aragami'], ['cwf-vane']], ctrl: [['cpu'], ['cpu']], rules: { type: 'normal', blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, difficulty: 'normal', weaponSet: {} }, arenaId: 'cwf-arena', noEntrance: true }));
    await pg.waitForTimeout(500); r = await pg.evaluate(() => { const e = document.getElementById('mpause'); const q = e.getBoundingClientRect(); return { vis: getComputedStyle(e).display !== 'none', w: q.width, h: q.height, x: q.left, y: q.top }; });
    ok(r.vis && r.w >= 44 && r.h >= 44 && r.x < 40 && r.y < 50, `${name}: in-match Pause button visible top-left on touch`);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/31-in-match-pause-button-${name}.png` });
    await pg.tap('#mpause'); await pg.waitForTimeout(300); ok(await pg.evaluate(() => WW.mode === 'paused') && await pg.$('text=QUIT TO MENU'), `${name}: tapping it opens Pause with Quit to menu`);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/32-pause-quit-to-menu-${name}.png` });
    await pg.goBack({ waitUntil: 'commit' }).catch(() => {}); await pg.waitForTimeout(300); ok(await pg.evaluate(() => WW.mode === 'match'), `${name}: back gesture on Pause resumes the match`);
    await pg.goBack({ waitUntil: 'commit' }).catch(() => {}); await pg.waitForTimeout(300); ok(await pg.evaluate(() => WW.mode === 'paused'), `${name}: back gesture in a match pauses it`);
    await pg.tap('text=QUIT TO MENU'); await pg.waitForTimeout(400); ok(await pg.$('[data-key=exh]') && await pg.evaluate(() => WW.mode !== 'match' && WW.mode !== 'paused'), `${name}: Quit to menu returns to Mode Select`);
    ok(errs.length === 0, `${name}: no page errors ${errs.join(' | ')}`); await ctx.close(); }
  console.log(`back browser test: PASS (${n})`);
} catch (e) { console.error('back browser test: FAIL', e.message); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
