// Audio test: iPhone-style autoplay rules (sound only after a user gesture), the recorded sample bank loads and decodes,
// the crowd beds start with a match, and a CPU match plays its sounds with no errors. Skips cleanly without Playwright.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('audio browser: playwright not installed — skipped'); process.exit(0); }
const PORT = process.env.WW_PORT || 8097;
const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
const ctxt = await b.newContext((({ defaultBrowserType, ...d }) => d)(pw.devices['iPhone 13'])); const pg = await ctxt.newPage(); const errs = [];
pg.on('pageerror', e => errs.push(String(e)));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); n++; console.log('  ✓', m); };
try {
  await pg.goto(`http://localhost:${PORT}/`); await pg.waitForFunction(() => window.WW && window.WW.play);
  const A = () => pg.evaluate(async () => (await import('./audio/audio.js')).audioBank());
  ok((await A()).state !== 'running', 'no sound before the first tap (autoplay rules)');
  await pg.touchscreen.tap(200, 300); await pg.waitForTimeout(300);
  let a = await A(); ok(a.state === 'running', 'first tap starts audio (state ' + a.state + ')');
  ok(a.phoneMix === true, 'phone speaker mix on a phone');
  for (let i = 0; i < 80; i++) { const x = await A(); if (x.loaded === x.total) break; await pg.waitForTimeout(250); }
  a = await A(); ok(a.loaded === a.total && a.total >= 30, `all ${a.total} recordings decoded`);
  // every sound name the game uses plays without throwing
  const names = ['hit', 'chop', 'kick', 'slam', 'bigslam', 'whoosh', 'step', 'rope', 'bell', 'bells', 'count', 'kickout', 'chair', 'glass', 'table', 'ladder', 'cage', 'tacks', 'wire', 'canvas', 'step_canvas', 'floor', 'rope_padded', 'rope_cable', 'rope_taped', 'rope_barbwrap', 'rope_barbed', 'rope_twisted', 'buckle', 'steel', 'barricade', 'tableset', 'woodcrack', 'tube', 'pyro', 'sparks', 'menu', 'select', 'back', 'special', 'pop', 'ooh', 'nearfall', 'boo', 'cheer'];
  const bad = await pg.evaluate(async names => { const m = await import('./audio/audio.js'); const bad = []; for (const nm of names) for (const v of [0.3, 1, 2.2]) { try { m.sfx(nm, v); } catch (e) { bad.push(nm + ': ' + e); } } return bad; }, names);
  ok(!bad.length, `${names.length} sound names × 3 weights play` + (bad.length ? ' — ' + bad.join('; ') : ''));
  await pg.evaluate(() => WW.startMatch({ size: 1, teams: [['ntpw-aragami'], ['cwf-vane']], ctrl: [['cpu'], ['cpu']], rules: { type: 'normal', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, timeLimit: 30, tornado: false, cageEscape: true, difficulty: 'normal', weaponSet: {} }, arenaId: 'ntpw-korakuen' }));
  await pg.waitForTimeout(4000);
  ok(!errs.length, 'CPU match runs with sound, no page errors' + (errs.length ? ' — ' + errs.join('; ') : ''));
  console.log(`audio browser: PASS (${n} checks)`);
} catch (e) { console.error('audio browser: FAIL', e.message || e); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
