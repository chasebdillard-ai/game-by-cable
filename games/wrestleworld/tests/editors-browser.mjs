// Browser test for the Phase 2 editors + entrances + title matches (Playwright; skips cleanly without it).
// Opens every editor, edits values, saves, reloads and checks persistence; switches rope types in the ring editor;
// runs a title match with an entrance (skipped by a key press) and checks the title change is recorded.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('editors browser test: playwright not installed — skipped'); process.exit(0); }
const srv = spawn(process.execPath, ['tools/serve.mjs', String(process.env.WW_PORT || 8098), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
const ok = (c, m) => { if (!c) throw new Error(m); console.log('  ✓', m); };
try {
  await pg.goto(`http://localhost:${process.env.WW_PORT || 8098}/`); await pg.waitForFunction(() => window.WW && WW.play); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play);
  ok(await pg.evaluate(() => { const c = document.getElementById('game'); return Number.isInteger(c.width) && c.width >= 320 && Math.abs(parseFloat(c.style.width) * devicePixelRatio / c.width - Math.round(parseFloat(c.style.width) * devicePixelRatio / c.width)) < 0.02; }), 'game canvas uses whole-number pixel scaling');
  // wrestler editor: new wrestler, change look, upload-free decal, move slot, save, reload, still there
  await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const m = await import('./modes/edit/wrestler-editor.js'); window.__we = m.WrestlerEditor(); ui.show(window.__we, true); });
  await pg.fill('input[data-key=name]', 'Test Titan'); await pg.evaluate(() => { const W = __we.W; W.look.hair.style = 'mohawk'; W.look.hair.c1 = '#00ff00'; W.moves.fin = 'german'; W.entrance.pyro = 'both'; W.stats.power = 99; });
  await pg.click('[data-key=save]'); await pg.waitForTimeout(200);
  await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play);
  const saved = await pg.evaluate(async () => { const { DB } = await import('./data/store.js'); return DB.wrestlers.find(w => w.name === 'Test Titan'); });
  ok(saved && saved.custom && saved.look.hair.style === 'mohawk' && saved.moves.fin === 'german' && saved.entrance.pyro === 'both' && saved.stats.power === 99, 'wrestler saved locally and reloaded (look, moveset, entrance, stats)');
  // move preview + turntable render without errors
  await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const m = await import('./modes/edit/wrestler-editor.js'); window.__we = m.WrestlerEditor(document.title && (await import('./data/store.js')).DB.wrestlers.find(w => w.name === 'Test Titan').id); ui.show(window.__we, true); __we.setMove('powerbomb'); });
  await pg.waitForTimeout(600); ok(await pg.evaluate(() => { const c = document.querySelector('canvas.pview'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 7) if (d[i - 3] < 60 && d[i - 2] < 60) n++; return n > 20; }), 'move preview draws both wrestlers');
  // belt editor: rename, award, save
  await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const m = await import('./modes/edit/belt-editor.js'); window.__be = m.BeltEditor(); ui.show(window.__be, true); const B = __be.B; B.name = 'Test Title'; B.plate.shape = 'winged'; B.layers.push({ kind: 'star', color: '#ff0000', r: 0.4 }); });
  await pg.click('[data-key=save]'); ok(await pg.evaluate(async () => (await import('./data/store.js')).DB.titles.some(t => t.name === 'Test Title' && t.custom)), 'belt saved');
  // ring editor: each rope type renders; save
  await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const m = await import('./modes/edit/ring-editor.js'); window.__re = m.RingEditor(); ui.show(window.__re, true); });
  for (const rt of ['padded', 'cable', 'twisted']) { await pg.evaluate(rt => { __re.A.ropeType = rt; __re.A.sides = rt === 'cable' ? 6 : 4; __re.A.double = rt === 'twisted'; __re.preview(true); }, rt); await pg.waitForTimeout(250); ok(await pg.evaluate(() => WW.mode === 'ringedit' && WW.r.m.ring.sides === WW.r.arena.sides), 'ring editor preview: ' + rt); }
  // Build-An-Arena: the baseball stadium and cruise ship venues draw for every time of day (cruise last, with sway on, then saved)
  for (const [v, tods] of [['baseball', ['day', 'dusk', 'night']], ['cruise', ['night', 'dusk', 'day']]]) for (const tod of tods) {
    await pg.evaluate(async ([v, tod]) => { const D = await import('./data/data.js'); __re.A.sides = 4; __re.A.double = false; D.applyVenue(__re.A, v); __re.A.timeOfDay = tod; if (v === 'cruise') __re.A.sway = true; __re.preview(true); }, [v, tod]); await pg.waitForTimeout(250);
    ok(await pg.evaluate(v => WW.r.arena.venue === v && !!WW.r.bg, v), `venue preview: ${v} (${tod})`); }
  await pg.click('[data-key=save]'); ok(await pg.evaluate(async () => (await import('./data/store.js')).DB.arenas.some(a => a.name === 'My Ring' && a.custom && a.venue === 'cruise' && a.timeOfDay === 'day' && a.sway === true)), 'ring saved (with its venue, time of day and sway)');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); ok(await pg.evaluate(() => WW.mode === 'attract'), 'leaving the ring editor restores the attract match');
  // promotion editor: create + save
  await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const m = await import('./modes/edit/promo-editor.js'); window.__pe = m.PromoEditor(); ui.show(window.__pe, true); __pe.P.name = 'Test Promo'; __pe.P.short = 'TP'; });
  await pg.click('[data-key=save]'); ok(await pg.evaluate(async () => (await import('./data/store.js')).DB.promos.some(p => p.name === 'Test Promo' && p.custom)), 'promotion saved');
  // title match with entrance → skip → finish → lineage recorded
  await pg.evaluate(() => WW.startMatch({ size: 1, teams: [['cwf-reed'], ['cwf-halloway']], ctrl: [['cpu'], ['cpu']], rules: { type: 'normal', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, timeLimit: 30, tornado: false, cageEscape: true, difficulty: 'normal', weaponSet: {}, title: 'cwf-world' }, arenaId: 'cwf-arena', entrances: true }));
  await pg.waitForTimeout(500); ok(await pg.evaluate(() => WW.play.inEntrance()), 'entrance plays before the match');
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(200); ok(await pg.evaluate(() => !WW.play.inEntrance()), 'any button skips the entrance');
  await pg.evaluate(() => WW.play.skip()); await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 120000 });
  const o = await pg.evaluate(() => ({ out: WW.play.titleOutcome && WW.play.titleOutcome.outcome, st: (JSON.parse(localStorage.getItem('ww27.save.' + (JSON.parse(localStorage.getItem('ww27.saveIndex')).current)) || '{}').data.titleState || {})['cwf-world'] }));
  ok(o.out && o.st && o.st.history.length >= 1, `title match recorded (${o.out}, ${o.st.history.length} reign(s) in lineage)`);
  ok(await pg.evaluate(() => !!document.querySelector('.titleres canvas')), 'results show the belt and title outcome');
  if (errs.length) throw new Error(errs.join('\n')); console.log('editors browser test: PASS');
} catch (e) { console.error('editors browser test: FAIL', e, errs); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
