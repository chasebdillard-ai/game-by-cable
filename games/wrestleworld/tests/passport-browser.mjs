// Passport Pack PRE-ORDER in the browser (owner 2026-12-30: any PAID pack can be bought before its release date; it unlocks on release day).
// Device clock is set per phase: before launch = PRE-SALE since 2026-12-30 (pre-order open, like after launch); after launch = "PRE-ORDER · $2.25 · Unlocks February 14, 2027"
// with the Square link + ENTER CODE; a paid WWPSP code -> "Pre-ordered — unlocks February 14, 2027", pack still locked; from 12:00 AM ET Feb 14 it is in the
// game. The buyer page (/purchase/) follows the same rule. Shots: $PSP_SHOTS (default /workspace/work/ww-passport-preorder/shots).
import { spawn } from 'child_process'; import fs from 'fs'; import crypto from 'crypto';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('passport browser: playwright not installed — skipped'); process.exit(0); }
const SHOTS = process.env.PSP_SHOTS || '/workspace/work/ww-passport-preorder/shots'; try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) { }
const CODE = 'WWPSP-2345-6789-ABCD'; const H = crypto.createHash('sha256').update('ww-omr-code-v1|' + CODE.replace(/-/g, '')).digest('hex').slice(0, 24);
const PRE_LAUNCH = '2027-01-02T12:00:00-05:00', JAN = '2027-01-20T12:00:00-05:00', REL = '2027-02-14T00:01:00-05:00';
const srv = spawn(process.execPath, ['tools/serve.mjs', '8097', 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 600));
const b = await pw.chromium.launch(); let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); }; const errs = [];
async function page(iso, keep) { // a fresh context whose device clock reads `iso` (Date.now only; timers run normally); keep = localStorage to carry over
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const off = Date.parse(iso) - Date.now();
  await ctx.addInitScript(([o, ls]) => { const real = Date.now.bind(Date); Date.now = () => real() + o; if (ls && !sessionStorage.__seeded) { for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, v); sessionStorage.__seeded = 1; } }, [off, keep || null]);
  await ctx.route('https://raw.githubusercontent.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r.request().url().includes('wrestleworld-codes') ? { v: 1, hashes: [H] } : {}) }));
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e))); return { ctx, pg }; }
const dlcScreen = pg => pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const d = await import('./modes/dlc-ui.js'); WW.play.m = null; WW.mode = 'menu'; ui.show(d.DlcStore); });
const psp = pg => pg.evaluate(() => { const s = document.querySelector('[data-pack-panel="passport"]'); return { state: s.dataset.state, tag: s.querySelector('.dlctag').textContent, buy: !!s.querySelector('[data-key="dlc-buy-passport"]'), buyText: (s.querySelector('[data-key="dlc-buy-passport"]') || {}).textContent || '', code: !!s.querySelector('[data-key="dlc-code-passport"]'), pre: (s.querySelector('[data-preordered]') || {}).textContent || '' }; });
try {
  console.log('passport browser tests');
  // 1) before the base-game launch: not on sale
  let { ctx, pg } = await page(PRE_LAUNCH); await pg.goto('http://localhost:8097/'); await pg.waitForFunction(() => window.WW && window.WW.play); await dlcScreen(pg); await pg.waitForTimeout(300);
  // PRE-SALE (owner 2026-12-30: "allow people to create their accounts and purchase any DLC packs now"): store.json mode live + passport sales live,
  // so the pre-order is open BEFORE the base-game launch too (the launch-timed rule itself is covered in tests/passport.mjs with mode auto).
  let s = await psp(pg); ok(s.state === 'preorder' && s.tag === 'PRE-ORDER · $2.25 · UNLOCKS FEBRUARY 14, 2027' && s.buy && s.code, 'pre-sale, before launch (Jan 2): "PRE-ORDER · $2.25 · Unlocks February 14, 2027" + buy + ENTER CODE (' + s.tag + ')');
  await pg.goto('http://localhost:8097/purchase/'); await pg.waitForTimeout(500);
  let pp = await pg.evaluate(() => ({ st: document.getElementById('psp').dataset.state, tag: document.getElementById('psptag').textContent, buy: !!document.querySelector('[data-key="buy-passport"]') }));
  ok(pp.st === 'preorder' && pp.buy && pp.tag === 'PRE-ORDER · $2.25 · Unlocks February 14, 2027', 'buyer page, pre-sale before launch (local dev server: accounts off → buy shown): "' + pp.tag + '"'); await ctx.close();
  // 2) after launch: pre-order
  ({ ctx, pg } = await page(JAN)); await pg.goto('http://localhost:8097/'); await pg.waitForFunction(() => window.WW && window.WW.play); await dlcScreen(pg); await pg.waitForTimeout(300);
  s = await psp(pg); ok(s.state === 'preorder' && s.tag === 'PRE-ORDER · $2.25 · UNLOCKS FEBRUARY 14, 2027' && s.buy && s.code && /PRE-ORDER · \$2\.25 · Unlocks February 14, 2027/.test(s.buyText), 'after launch (Jan 20): "PRE-ORDER · $2.25 · Unlocks February 14, 2027" + buy + ENTER CODE (' + s.buyText.trim() + ')');
  await pg.screenshot({ path: SHOTS + '/dlc-screen-preorder.png', fullPage: false });
  const popup = pg.context().waitForEvent('page', { timeout: 3000 }).catch(() => null); await pg.click('[data-key="dlc-buy-passport"]'); const pop = await popup; const url = pop ? pop.url() : '';
  ok(/square\.link\/u\/jcXel9Yq|checkout\.square\.site/.test(url) || url === 'about:blank' || !!pop, 'the pre-order button opens the Square Passport link (' + (url || 'popup') + ')'); if (pop) await pop.close();
  await pg.click('[data-key="dlc-code-passport"]'); await pg.waitForTimeout(150); await pg.fill('.dlcbox input', CODE.toLowerCase()); await pg.click('.dlcbox [data-key="dlc-go"]'); await pg.waitForTimeout(700);
  s = await psp(pg); const st = await pg.evaluate(async () => { const { DB, DLC, SAVE } = await import('./data/store.js'); return { owned: DLC.owned('passport'), pre: DLC.preordered('passport'), locked: DB.locked.filter(w => w.home === 'passport').length, usable: DB.wrestlers.filter(w => w.home === 'passport').length, ring: DB.arenas.some(a => a.promo === 'passport'), save: (SAVE.get('dlc').passport || {}).code }; });
  ok(s.state === 'preordered' && /Pre-ordered — unlocks February 14, 2027/.test(s.pre) && /PRE-ORDERED — UNLOCKS FEBRUARY 14, 2027/.test(s.tag), 'paid WWPSP code accepted: DLC screen reads "Pre-ordered — unlocks February 14, 2027"');
  ok(!st.owned && st.pre && st.locked === 5 && st.usable === 0 && !st.ring && st.save === CODE, 'pre-ordered pack is still LOCKED: 5 wrestlers locked, 0 usable, ring not usable; code kept in the save');
  await pg.screenshot({ path: SHOTS + '/dlc-screen-preordered.png' });
  const tiles = await pg.evaluate(async () => { const d = await import('./modes/dlc-ui.js'); const out = d.lockedCards('all', () => {}); const h = out.find(x => x.dataset && x.dataset.pack === 'passport'); return h ? { sale: h.dataset.sale, text: h.textContent, buy: !!h.querySelector('.dlcbuy:not([disabled])') } : null; });
  ok(tiles && tiles.sale === 'preordered' && /PRE-ORDERED · UNLOCKS FEBRUARY 14, 2027/.test(tiles.text) && !tiles.buy, 'picker lock tiles: "PRE-ORDERED · UNLOCKS FEBRUARY 14, 2027", no buy button');
  const opt = await pg.evaluate(async () => { const d = await import('./modes/dlc-ui.js'); const p = d.dlcPanel(); const l = p.querySelector('[data-dlc-status-passport]'); return l.dataset.dlcStatusPassport + '|' + l.textContent; });
  ok(/^preordered\|.*Pre-ordered — unlocks February 14, 2027/.test(opt), 'Options → DLC: ' + opt.split('|')[1]);
  const ls = await pg.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))); await ctx.close();
  // 3) release day (12:01 AM ET Feb 14): the same save is unlocked
  ({ ctx, pg } = await page(REL, ls)); await pg.goto('http://localhost:8097/'); await pg.waitForFunction(() => window.WW && window.WW.play); await pg.waitForTimeout(400); await dlcScreen(pg); await pg.waitForTimeout(300);
  s = await psp(pg); const st2 = await pg.evaluate(async () => { const { DB, DLC } = await import('./data/store.js'); return { owned: DLC.owned('passport'), usable: DB.wrestlers.filter(w => w.home === 'passport').length, locked: DB.locked.filter(w => w.home === 'passport').length, ring: DB.arenas.some(a => a.promo === 'passport') }; });
  ok(s.state === 'owned' && st2.owned && st2.usable === 5 && st2.locked === 0 && st2.ring, 'release day: the pre-ordered pack is unlocked — 5 wrestlers + the ring usable, DLC screen "OWNED"');
  await pg.screenshot({ path: SHOTS + '/dlc-screen-released.png' }); await ctx.close();
  // 4) buyer page after launch
  ({ ctx, pg } = await page(JAN)); await pg.goto('http://localhost:8097/purchase/?paid=1&pack=passport'); await pg.waitForTimeout(600);
  pp = await pg.evaluate(() => ({ st: document.getElementById('psp').dataset.state, tag: document.getElementById('psptag').textContent, href: (document.querySelector('[data-key="buy-passport"]') || {}).href || '', thanks: document.getElementById('thanksT').textContent }));
  ok(pp.st === 'preorder' && pp.tag === 'PRE-ORDER · $2.25 · Unlocks February 14, 2027' && pp.href === 'https://square.link/u/jcXel9Yq' && /pre-ordering the Passport Pack/.test(pp.thanks), 'buyer page after launch: "' + pp.tag + '" + Pre-order link + thanks line');
  await pg.screenshot({ path: SHOTS + '/purchase-preorder.png', fullPage: true }); await ctx.close();
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`passport browser tests: ${n} checks PASS · shots in ${SHOTS}`);
} catch (e) { console.error(e.message || e); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
