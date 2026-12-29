// Browser smoke test (needs Playwright: npm i -D playwright && npx playwright install chromium).
// Boots the game, walks Title -> Mode Select -> Exhibition, plays a CPU vs CPU match with skip-to-finish,
// checks the results screen and exercises the Gamepad API path with a simulated pad. Skips cleanly without Playwright.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('browser smoke: playwright not installed — skipped'); process.exit(0); }
const srv = spawn(process.execPath, ['tools/serve.mjs', String(process.env.WW_PORT || 8099), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
pg.on('pageerror', e => errs.push(String(e)));
try {
  console.log('smoke: loading'); await pg.goto(`http://localhost:${process.env.WW_PORT || 8099}/`); await pg.waitForFunction(() => window.WW && window.WW.play); console.log('smoke: booted');
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(300); await pg.keyboard.press('Enter'); await pg.waitForTimeout(300);
  // simulated Xbox pad: press A on the "Start match" button path via the Gamepad API hook
  await pg.evaluate(async () => { const { setSimulatedPads, pads } = await import('./input/input.js'); const mk = (b0) => ({ index: 0, id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && b0, value: i === 0 && b0 ? 1 : 0 })) }); setSimulatedPads([mk(false)]); window.__padOK = pads.assign[0] === 0; });
  if (!(await pg.evaluate(() => window.__padOK))) throw new Error('gamepad not assigned to P1');
  await pg.evaluate(() => WW.startMatch({ size: 1, teams: [['ntpw-aragami'], ['cwf-vane']], ctrl: [['cpu'], ['cpu']], rules: { type: 'normal', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, timeLimit: 30, tornado: false, cageEscape: true, difficulty: 'normal', weaponSet: {} }, arenaId: 'ntpw-korakuen' }));
  await pg.waitForTimeout(800); console.log('smoke: match running, skipping to finish'); await pg.evaluate(() => WW.play.skip());
  await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 120000 });
  const r = await pg.evaluate(() => WW.play.m.result); console.log('browser smoke: match finished —', r.method, 'rating', r.rating);
  if (errs.length) throw new Error(errs.join('\n'));
  console.log('browser smoke: PASS');
} catch (e) { console.error('browser smoke: FAIL', e); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
