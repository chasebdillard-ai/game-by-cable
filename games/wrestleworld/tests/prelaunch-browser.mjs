// Pre-launch accounts + DLC store in real headless browsers (owner 2026-12-30: "allow people to create their accounts and purchase any DLC packs
// now, that way they're able to play as soon as launch happens"). One local server = a temp site built BEFORE launch (the landing page at
// /wrestleworld/ + the game at the private owner path) + the REAL account server (tests/acct-server.mjs), so the landing page and the game share
// one origin and one cookie exactly like game.cable-tv.workers.dev.
// iPhone portrait 390x844: create account on the landing page → recovery code → signed in → buy buttons (real Square links) → claim Total
// Nonstop free → Honor the Legacy "Free from April 2, 2027" (disabled) → add a Passport pre-order code → buyer page finds a One More Run code and
// adds it to the account by itself → the GAME (owner path, same origin) opens already signed in with all of it. Browser closed + reopened with
// "Keep me signed in" → still signed in. iPhone landscape 844x390: sign in with the same account. Desktop 1280x800: second account, the same
// code refused, delete account. Signed out: no buy buttons. /wrestleworld/ never serves game code.
// Screenshots: $PRE_SHOTS (default /workspace/work/ww-prelaunch/shots).
import fs from 'fs'; import os from 'os'; import path from 'path'; import crypto from 'crypto'; import { execFileSync } from 'child_process';
import { startAcctServer } from './acct-server.mjs';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('prelaunch browser: playwright not installed — skipped'); process.exit(0); }
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'launch.json'), 'utf8'));
const SHOTS = process.env.PRE_SHOTS || '/workspace/work/ww-prelaunch/shots'; fs.mkdirSync(SHOTS, { recursive: true });
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-preb-')); execFileSync(process.execPath, ['tools/build.mjs'], { cwd: ROOT, env: Object.assign({}, process.env, { WW_SITE: site, WW_MODE: 'prelaunch' }), stdio: 'pipe' });
const sha = s => crypto.createHash('sha256').update(s).digest('hex'); const hashOf = c => sha('ww-omr-code-v1|' + c.replace(/-/g, '')).slice(0, 24);
const OMR = 'WWOMR-TEST-2345-6789', PSP = 'WWPSP-2345-6789-ABCD';
// cable scripts/wrestleworld_square.py selftest vector: Test.Buyer@Example.com + receipt ab-12 → sealed entry with WWOMR-TEST-2345-6789
const PURCHASES = { v: 1, kdf: { alg: 'PBKDF2-SHA256', salt: 'wrestleworld-store-v1', iter: 150000 }, item: 'omr', items: ['omr', 'passport'],
  buyers: { '8b4fbb6599647eddeb51c08b2fac4927': { iv: '/86puUm7dbNuuhVQ', ct: '9ONXf3uX32laAlq7+nlUCFjkdMJXIKY2ow8krRpa4JP2+KXOJleqLg8IaZwC4u36rnojy00Jvw9thsGn1vEy2k/+ENwBydnJqNw/TclvsYQI8ryCc6gIw9qqsBdaQPlV9JmGAiTzC6XWyg8Mx8/BQazQYLUbygTjqD0=' } } };
const srv = await startAcctServer({ dir: site, codes: [hashOf(OMR), hashOf(PSP)] }); const LAND = srv.url + '/wrestleworld/', GAME = srv.url + '/' + L.owner_path + '/';
const b = await pw.chromium.launch();
const IPHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' };
const IPHONE_L = Object.assign({}, IPHONE, { viewport: { width: 844, height: 390 } }); const DESK = { viewport: { width: 1280, height: 800 } };
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
const errs = [];
async function device(opts, state) { const ctx = await b.newContext(Object.assign({}, opts, state ? { storageState: state } : {}));
  await ctx.route('https://raw.githubusercontent.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r.request().url().includes('purchases') ? PURCHASES : { v: 1, hashes: [hashOf(OMR), hashOf(PSP)] }) }));
  await ctx.route('https://square.link/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>Square checkout (test stub)</title><p>stub</p>' }));
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|404|401|Failed to load resource/.test(m.text())) errs.push(m.text()); }); return { ctx, pg }; }
const shot = async (pg, f, full) => { await pg.waitForTimeout(250); await pg.screenshot({ path: SHOTS + '/' + f, fullPage: !!full }); console.log('    → ' + SHOTS + '/' + f); };
const view = pg => pg.evaluate(() => document.getElementById('acct-box').dataset.view);
const waitView = (pg, v) => pg.waitForFunction(v => document.getElementById('acct-box').dataset.view === v, v, { timeout: 30000 });
const overflow = pg => pg.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('#account *, #ready *, .top *')].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.links')) return false; return r.right > W + 1 || r.left < -1; }).map(e => e.tagName + '#' + e.id + '.' + e.className).slice(0, 6); });
const packs = pg => pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('.pack')].map(p => { const a = p.querySelector('[data-buy]'), c = p.querySelector('[data-claim]'); return [p.dataset.pack, { state: p.dataset.state, buy: a ? a.href : '', buyText: a ? a.textContent : '', claim: c ? { text: c.textContent, disabled: c.disabled } : null, text: p.querySelector('.pack-act').textContent }]; })));
try {
  console.log('pre-launch accounts browser tests');
  // ---------- iPhone portrait: brand-new visitor ----------
  const A = await device(IPHONE); await A.pg.goto(LAND); await waitView(A.pg, 'out');
  ok(true, 'landing page (before launch) checks the account server and shows Create account');
  ok(await A.pg.evaluate(() => !document.getElementById('acct-signup').hidden && document.getElementById('nav-acct').textContent === 'Create account' && !document.getElementById('ready-out').hidden), 'signed out: Create account form first, nav button "Create account", hero "Get ready now" buttons');
  let pk = await packs(A.pg); ok(!pk.omr.buy && !pk.passport.buy && /Create account to buy/.test(pk.omr.text) && /Create account to claim/.test(pk.ctna.text), 'signed out: no buy buttons — "Create account to buy / claim"');
  ok(pk.dlc3.claim && pk.dlc3.claim.disabled && pk.dlc3.claim.text === 'Free from April 2, 2027', 'Honor the Legacy: "Free from April 2, 2027", disabled');
  ok((await overflow(A.pg)).length === 0, 'fits a 390 px phone (no sideways overflow): ' + (await overflow(A.pg)).join(','));
  await shot(A.pg, 'phone-portrait-landing-top.png');
  await A.pg.click('#ready-out [data-acct-go="signup"]'); await A.pg.waitForTimeout(700);
  ok(await A.pg.evaluate(() => document.activeElement && document.activeElement.id === 'su-user'), '"Create your account" jumps to the form and focuses Username');
  await shot(A.pg, 'phone-portrait-create-account.png');
  await A.pg.fill('#su-user', 'EarlyBird_27'); await A.pg.fill('#su-email', 'early@example.com'); await A.pg.fill('#su-pass', 'Ladder-Match-2027'); await A.pg.fill('#su-pass2', 'nope'); await A.pg.click('#acct-signup button[type=submit]');
  ok(/don’t match/.test(await A.pg.textContent('#acct-signup .acct-msg')), 'passwords must match (checked before anything is sent)');
  await A.pg.fill('#su-pass2', 'Ladder-Match-2027'); await A.pg.click('#acct-signup button[type=submit]'); await waitView(A.pg, 'rc');
  const rc = (await A.pg.textContent('#rc-show')).trim(); ok(/^[2-9A-HJ-NP-Z]{5}(-[2-9A-HJ-NP-Z]{5}){3}$/.test(rc), 'account created → recovery code shown once (' + rc.slice(0, 5) + '-…)');
  ok(await A.pg.isDisabled('#rc-continue'), 'Continue stays off until "I saved my recovery code" is ticked'); await shot(A.pg, 'phone-portrait-recovery-code.png');
  await A.pg.check('#rc-saved'); await A.pg.click('#rc-continue'); await waitView(A.pg, 'in');
  ok(await A.pg.evaluate(() => document.querySelector('#acct-in [data-acct-name]').textContent === 'EarlyBird_27' && document.getElementById('nav-acct').textContent === 'EarlyBird_27' && !document.getElementById('ready-in').hidden), 'signed in: "Signed in as EarlyBird_27 ✓", nav shows the username, hero says signed in');
  const ck = (await A.ctx.cookies()).find(c => c.name === 'ww_sess'); ok(ck && ck.path === '/ww-account' && ck.httpOnly && ck.expires > Date.now() / 1000 + 360 * 86400, 'the game\'s own session cookie (ww_sess, Path=/ww-account, HttpOnly) with Keep me signed in = 1 year');
  ok(await A.pg.evaluate(() => JSON.parse(localStorage.getItem('ww27.acct.last')).username === 'EarlyBird_27'), 'the device remembers the account the way the game does (ww27.acct.last)');
  pk = await packs(A.pg);
  ok(pk.omr.state === 'buy' && pk.omr.buy === 'https://square.link/u/qEgTH8s5' && pk.omr.buyText === 'Buy · $2.25', 'One More Run: "Buy · $2.25" → the real Square link (on sale now, before launch)');
  ok(pk.passport.state === 'buy' && pk.passport.buy === 'https://square.link/u/jcXel9Yq' && pk.passport.buyText === 'Pre-order · $2.25', 'Passport Pack: "Pre-order · $2.25" → https://square.link/u/jcXel9Yq');
  ok(pk.ctna.claim && !pk.ctna.claim.disabled && pk.ctna.claim.text === 'Claim free', 'Total Nonstop Pack: "Claim free"'); ok(pk.dlc3.claim.disabled, 'Honor the Legacy still not claimable');
  await A.pg.click('[data-claim="ctna"]'); await A.pg.waitForFunction(() => document.querySelector('.pack[data-pack="ctna"]').dataset.state === 'owned');
  ok(/Claimed — on your account/.test((await packs(A.pg)).ctna.text), 'Total Nonstop claimed → "✓ Claimed — on your account"');
  const forced = await A.pg.evaluate(async () => (await (await fetch('/ww-account/claims', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-ww-acct': '1' }, body: JSON.stringify({ items: [{ pack: 'dlc3', free: true }] }) })).json()).results[0]);
  ok(!forced.ok && forced.code === 'soon', 'Honor the Legacy forced through the API anyway → refused by the server ("' + forced.error + '")');
  await A.pg.fill('#rd-code', PSP.toLowerCase()); await A.pg.click('#acct-redeem button[type=submit]'); await A.pg.waitForFunction(() => /pre-ordered/.test(document.querySelector('#acct-redeem .acct-msg').textContent));
  pk = await packs(A.pg); ok(pk.passport.state === 'owned' && /Pre-ordered — unlocks February 14, 2027/.test(pk.passport.text), 'Passport code added → "✓ Pre-ordered — unlocks February 14, 2027"');
  await A.pg.evaluate(() => document.getElementById('packs').scrollIntoView()); await shot(A.pg, 'phone-portrait-packs-signed-in.png');
  ok((await overflow(A.pg)).length === 0, 'signed-in account + packs fit the phone');
  // buy button: goes to Square in the same tab (stubbed here; no real payment) and leaves a note for the buyer page
  await A.pg.click('[data-buy="omr"]'); await A.pg.waitForURL(/square\.link/); ok(true, 'Buy opens the Square checkout (test stub — no payment made)');
  // Square sends the buyer back to the buyer page
  await A.pg.goto(LAND + 'purchase/?paid=1'); await A.pg.waitForFunction(() => window.__wwStore && window.__wwStore.acct && window.__wwStore.acct.state !== 'checking');
  ok(await A.pg.evaluate(() => JSON.parse(localStorage.getItem('ww27.buy.pending')).pack === 'omr'), 'the Buy press was noted for the buyer page (ww27.buy.pending)');
  ok(await A.pg.evaluate(() => /Signed in as EarlyBird_27/.test(document.getElementById('acct').textContent) && document.getElementById('em').value === 'early@example.com'), 'buyer page: "Signed in as EarlyBird_27 ✓ — codes are added automatically", checkout email pre-filled from the account');
  ok(await A.pg.evaluate(() => !!document.querySelector('#buyslot a[href="https://square.link/u/qEgTH8s5"]') && !!document.querySelector('[data-key="buy-passport"]')), 'buyer page: buy buttons live for a signed-in player before launch');
  await A.pg.fill('#em', ' Test.Buyer@Example.com '); await A.pg.fill('#rc', 'ab-12'); await A.pg.click('#go'); await A.pg.waitForSelector('[data-added="1"]', { timeout: 30000 });
  ok((await A.pg.textContent('#code')).trim() === OMR, 'buyer page finds the paid code (email + Square receipt number)');
  ok(/Added to your account \(EarlyBird_27\)/.test(await A.pg.textContent('#addslot')), '… and adds it to the signed-in account by itself (bound server-side)'); await shot(A.pg, 'phone-portrait-purchase-added.png', true);
  await A.pg.goto(LAND + '#account'); await waitView(A.pg, 'in'); pk = await packs(A.pg); ok(pk.omr.state === 'owned' && /Owned — on your account/.test(pk.omr.text), 'back on the landing page: One More Run "✓ Owned — on your account"');
  // ---------- launch: the game on the same origin opens already signed in ----------
  const G = await A.ctx.newPage(); G.on('pageerror', e => errs.push(String(e))); await G.goto(GAME);
  await G.waitForFunction(() => window.WW && window.WW.play && !document.getElementById('acct'), null, { timeout: 40000 });
  const g = await G.evaluate(async () => { const a = await import('./data/accounts.js'); const { DLC, SAVE } = await import('./data/store.js'); await new Promise(r => setTimeout(r, 400)); const d = SAVE.get('dlc', {}) || {}; return { user: (a.user() || {}).username, omr: DLC.owned('omr'), ctna: DLC.owned('ctna'), pspPre: DLC.preordered('passport'), pspOwned: DLC.owned('passport'), dlc3: !!d.dlc3 }; });
  ok(g.user === 'EarlyBird_27', 'the GAME (same origin, launch-day build) opens ALREADY SIGNED IN as EarlyBird_27 — no sign-in screen');
  ok(g.omr && g.ctna && g.pspPre && !g.pspOwned && !g.dlc3, 'in the game: One More Run + Total Nonstop unlocked, Passport pre-ordered (locked until Feb 14, 2027), no Honor the Legacy');
  await G.close();
  // ---------- browser closed and opened again (Keep me signed in) ----------
  const state = await A.ctx.storageState(); await A.ctx.close();
  const A2 = await device(IPHONE, { cookies: state.cookies.filter(c => c.expires > 0), origins: state.origins }); await A2.pg.goto(LAND); await waitView(A2.pg, 'in');
  ok((await A2.pg.textContent('#acct-in [data-acct-name]')) === 'EarlyBird_27', 'browser closed + reopened: still signed in (Keep me signed in)'); await shot(A2.pg, 'phone-portrait-reopened-signed-in.png'); await A2.ctx.close();
  // ---------- iPhone landscape: sign in on another device ----------
  const B = await device(IPHONE_L); await B.pg.goto(LAND); await waitView(B.pg, 'out'); await shot(B.pg, 'phone-landscape-landing-top.png');
  await B.pg.click('#tab-signin'); await B.pg.fill('#si-login', 'early@example.com'); await B.pg.fill('#si-pass', 'Ladder-Match-2027'); await B.pg.click('#acct-signin button[type=submit]'); await waitView(B.pg, 'in');
  pk = await packs(B.pg); ok(pk.omr.state === 'owned' && pk.passport.state === 'owned' && pk.ctna.state === 'owned', 'landscape phone: sign in with the email → the same packs are on the account');
  ok((await overflow(B.pg)).length === 0, 'fits 844x390 landscape'); await B.pg.evaluate(() => document.getElementById('account').scrollIntoView()); await shot(B.pg, 'phone-landscape-account.png');
  await B.ctx.close();
  // ---------- desktop: second account, same code refused, delete ----------
  const C = await device(DESK); await C.pg.goto(LAND); await waitView(C.pg, 'out'); await shot(C.pg, 'desktop-landing-top.png');
  await C.pg.evaluate(() => document.getElementById('account').scrollIntoView()); await shot(C.pg, 'desktop-account-signed-out.png');
  await C.pg.fill('#su-user', 'DeskTester'); await C.pg.fill('#su-pass', 'desk-pass-2027'); await C.pg.fill('#su-pass2', 'desk-pass-2027'); await C.pg.uncheck('#su-rem'); await C.pg.click('#acct-signup button[type=submit]'); await waitView(C.pg, 'rc');
  await C.pg.check('#rc-saved'); await C.pg.click('#rc-continue'); await waitView(C.pg, 'in');
  ok(!((await C.ctx.cookies()).find(c => c.name === 'ww_sess').expires > 0), 'Keep me signed in unticked → a browser-session cookie');
  await C.pg.fill('#rd-code', OMR); await C.pg.click('#acct-redeem button[type=submit]'); await C.pg.waitForFunction(() => /another WrestleWorld account/.test(document.querySelector('#acct-redeem .acct-msg').textContent));
  ok(true, 'the same paid code on a second account → "already used on another WrestleWorld account"');
  await C.pg.evaluate(() => document.getElementById('account').scrollIntoView()); await shot(C.pg, 'desktop-account-signed-in.png');
  await C.pg.click('.acct-manage summary'); await C.pg.fill('#del-pass', 'desk-pass-2027'); C.pg.once('dialog', d => d.accept()); await C.pg.click('#acct-delete button[type=submit]'); await waitView(C.pg, 'out');
  ok(![...srv.storage.m.keys()].some(k => k === 'u:desktester'), 'delete account from the landing page removes it from the server'); await C.ctx.close();
  // ---------- gate ----------
  const D = await device(DESK); const r = await D.pg.goto(LAND + 'main.js'); ok(r.status() === 404, '/wrestleworld/main.js → 404: the game is still not public');
  const scripts = await (await D.pg.goto(LAND)).text(); ok(!/main\.js/.test(scripts) && !scripts.includes(L.owner_path), 'landing loads no game code and never names the owner path'); await D.ctx.close();
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`pre-launch accounts browser tests: ${n} checks PASS · shots in ${SHOTS}`);
} catch (e) { console.error(e.message || e); process.exitCode = 1; } finally { await b.close(); await srv.close(); fs.rmSync(site, { recursive: true, force: true }); }
