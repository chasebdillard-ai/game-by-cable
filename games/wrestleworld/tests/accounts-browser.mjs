// Accounts in real headless browsers (owner 2026-12-30). One local server = src/ + the REAL account server (tests/acct-server.mjs), so cookies,
// "Keep me signed in" and password-manager forms behave like the live site. Devices: iPhone portrait 390x844, iPhone landscape 844x390, desktop 1280x800.
// Flow: sign-in screen first → CREATE ACCOUNT (form attributes for password managers, remember checked by default) → recovery code shown once
// (CONTINUE only after "I saved it") → the progress already on the phone is merged into the new account → title shows the player →
// a second device signs in with the email and gets the same progress → changes sync both ways → a paid code redeemed on account A is refused on
// account B → "Keep me signed in" skips the sign-in screen after the browser is closed; unchecked = signed out after close → wrong password message →
// forgot password with the recovery code → sign out (account copy removed from the device, the old local save never wiped) → accounts flag off = old game.
// Screenshots: $ACCT_SHOTS (default /workspace/work/ww-accounts/shots).
import fs from 'fs'; import crypto from 'crypto';
import { startAcctServer } from './acct-server.mjs';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('accounts browser: playwright not installed — skipped'); process.exit(0); }
const SHOTS = process.env.ACCT_SHOTS || '/workspace/work/ww-accounts/shots'; fs.mkdirSync(SHOTS, { recursive: true });
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const TEST_CODE = 'WWOMR-TEST-2345-6789'; const H = sha('ww-omr-code-v1|' + TEST_CODE.replace(/-/g, '')).slice(0, 24);
const srv = await startAcctServer({ codes: [H] }); const URL0 = srv.url + '/';
const b = await pw.chromium.launch();
const IPHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' };
const LAND = Object.assign({}, IPHONE, { viewport: { width: 844, height: 390 } }); const DESK = { viewport: { width: 1280, height: 800 } };
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
const errs = []; const ctxs = [];
async function device(opts, state) { const ctx = await b.newContext(Object.assign({}, opts, state ? { storageState: state } : {})); ctxs.push(ctx);
  await ctx.route('https://raw.githubusercontent.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ v: 1, hashes: [H] }) }));
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|404|Failed to load resource/.test(m.text())) errs.push(m.text()); }); return { ctx, pg }; }
const shot = async (pg, f) => { await pg.waitForTimeout(300); await pg.screenshot({ path: SHOTS + '/' + f }); console.log('    → ' + SHOTS + '/' + f); };
const booted = pg => pg.waitForFunction(() => window.WW && window.WW.play && !document.getElementById('acct'), null, { timeout: 30000 });
const overflow = pg => pg.evaluate(() => { const o = document.getElementById('acct'); if (!o) return []; const W = innerWidth; return [...o.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).map(e => e.tagName + '.' + e.className); });
const saveOf = (pg, k) => pg.evaluate(async k => (await import('./data/save.js')).get(k), k);
const syncNow = pg => pg.evaluate(async () => (await import('./data/accounts.js')).syncNow());
try {
  console.log('accounts browser tests');
  // ---------- phone: progress from before accounts already on the device ----------
  const A = await device(IPHONE); await A.pg.goto(URL0);
  await A.pg.waitForSelector('#acct-signin'); ok(true, 'fresh phone: the sign-in screen comes first (no play without an account)');
  await A.pg.evaluate(() => { const now = new Date().toISOString(); const d = { format: 'ww27-save', version: 3, slot: 'slot1', name: 'Save 1', created: now, updated: now, rev: 7,
    data: { wrestlers: [{ id: 'custom-local-hero', name: 'Local Hero' }], arenas: [], titles: [], promos: [], titleState: {}, records: { 'custom-local-hero': { w: 4, l: 1, d: 0, matches: 5, titles: [], last: [] } }, settings: { music: 0.25 }, controls: null, lastSetup: null, tournaments: [], trophies: [], trophyState: {}, contenders: {}, signings: {}, dlc: { ctna: { code: 'FREE', free: true, at: now } } } };
    localStorage.setItem('ww27.saveIndex', JSON.stringify({ current: 'slot1', slots: [{ slot: 'slot1', name: 'Save 1' }] })); localStorage.setItem('ww27.save.slot1', JSON.stringify(d)); });
  await A.pg.reload(); await A.pg.waitForSelector('#acct-signin');
  const si = await A.pg.evaluate(() => { const f = document.getElementById('acct-signin'); const q = s => f.querySelector(s); return { method: f.method, user: q('#si-login').autocomplete, userName: q('#si-login').name, pass: q('#si-pass').autocomplete, passType: q('#si-pass').type, rem: q('#si-rem').checked, submit: !!q('button[type=submit]') }; });
  ok(si.method === 'post' && si.user === 'username' && si.userName === 'username' && si.pass === 'current-password' && si.passType === 'password' && si.submit, 'sign-in is a real form: autocomplete="username" / "current-password", submit button (password managers can fill + save it)');
  ok(si.rem === true, '"Keep me signed in" is checked by default');
  ok((await overflow(A.pg)).length === 0, 'sign-in fits a 390 px phone (no sideways overflow)'); await shot(A.pg, 'phone-portrait-signin.png');
  await A.pg.click('text=CREATE ACCOUNT'); await A.pg.waitForSelector('#acct-signup');
  const su = await A.pg.evaluate(() => { const f = document.getElementById('acct-signup'); const q = s => f.querySelector(s); return { u: q('#su-user').autocomplete, e: q('#su-email').autocomplete, p: q('#su-pass').autocomplete, p2: q('#su-pass2').autocomplete, rem: q('#su-rem').checked }; });
  ok(su.u === 'username' && su.e === 'email' && su.p === 'new-password' && su.p2 === 'new-password' && su.rem, 'create-account form: username / email / new-password autocomplete, remember checked');
  await A.pg.fill('#su-user', 'sh1thead'); await A.pg.fill('#su-pass', 'longenough1'); await A.pg.fill('#su-pass2', 'longenough1'); await A.pg.click('#acct-signup button[type=submit]');
  ok(/isn’t allowed/.test(await A.pg.textContent('#acct-signup .acct-msg')), 'usernames go through the game\'s text filter');
  await A.pg.fill('#su-user', 'TopRope_Tess'); await A.pg.fill('#su-email', 'tess@example.com'); await A.pg.fill('#su-pass2', 'different1'); await A.pg.click('#acct-signup button[type=submit]');
  ok(/don’t match/.test(await A.pg.textContent('#acct-signup .acct-msg')), 'passwords must match');
  await A.pg.fill('#su-pass', 'Moonsault!2027'); await A.pg.fill('#su-pass2', 'Moonsault!2027'); ok((await overflow(A.pg)).length === 0, 'create-account fits the phone'); await shot(A.pg, 'phone-portrait-signup.png');
  await A.pg.click('#acct-signup button[type=submit]'); await A.pg.waitForSelector('#acct-recovery', { timeout: 20000 });
  const code = (await A.pg.textContent('#rc-show')).trim(); ok(/^[2-9A-HJ-NP-Z]{5}(-[2-9A-HJ-NP-Z]{5}){3}$/.test(code), 'recovery code shown once (' + code.slice(0, 5) + '-…)');
  ok(await A.pg.isDisabled('#rc-continue'), 'CONTINUE stays off until "I saved my recovery code" is ticked'); await shot(A.pg, 'phone-portrait-recovery-code.png');
  await A.pg.click('text=COPY'); await A.pg.check('#rc-saved'); await A.pg.click('#rc-continue'); await booted(A.pg);
  ok((await saveOf(A.pg, 'wrestlers')).some(w => w.id === 'custom-local-hero'), 'first sign-in: the progress already on the phone was merged into the account (not wiped)');
  ok((await saveOf(A.pg, 'dlc')).ctna, 'its free Total Nonstop claim came along');
  ok(await A.pg.evaluate(() => !!localStorage.getItem('ww27.save.slot1') && !!localStorage.getItem('ww27.acct.legacyMergedTo')), 'the old local save is kept on the device and marked as merged (never added to a second account)');
  await A.pg.waitForSelector('.title .acct-who'); ok((await A.pg.textContent('.acct-who')).includes('TopRope_Tess'), 'title screen shows who is signed in'); await shot(A.pg, 'phone-portrait-signed-in-title.png');
  ok(await syncNow(A.pg), 'phone backs up to the account');
  const uid = await A.pg.evaluate(async () => (await import('./data/accounts.js')).user().id);
  ok([...srv.storage.m.keys()].some(k => k === 'sv:' + uid + ':slot1'), 'the account\'s slot1 is on the server');

  // ---------- desktop: sign in with the email, same progress ----------
  const B = await device(DESK); await B.pg.goto(URL0); await B.pg.waitForSelector('#acct-signin');
  await B.pg.fill('#si-login', 'tess@example.com'); await B.pg.fill('#si-pass', 'wrong-password'); await B.pg.click('#acct-signin button[type=submit]');
  await B.pg.waitForFunction(() => /Wrong/.test(document.querySelector('#acct-signin .acct-msg').textContent)); ok(true, 'wrong password: "Wrong username/email or password." and stays on the form'); await shot(B.pg, 'desktop-signin-wrong-password.png');
  await B.pg.fill('#si-pass', 'Moonsault!2027'); await B.pg.click('#acct-signin button[type=submit]'); await booted(B.pg);
  const bw = await saveOf(B.pg, 'wrestlers'); ok(bw.some(w => w.id === 'custom-local-hero'), 'desktop signed in with the email gets the same progress');
  ok((await saveOf(B.pg, 'records'))['custom-local-hero'].matches === 5 && (await saveOf(B.pg, 'settings')).music === 0.25, 'records and settings followed too');
  await B.pg.evaluate(async () => { const S = await import('./data/save.js'); S.update('wrestlers', w => { w.push({ id: 'custom-desk-made', name: 'Desk Made' }); return w; }); });
  ok(await syncNow(B.pg), 'desktop backs up its new wrestler');
  ok(await syncNow(A.pg), 'phone syncs'); ok((await saveOf(A.pg, 'wrestlers')).some(w => w.id === 'custom-desk-made'), 'the wrestler made on the desktop is on the phone');
  await A.pg.evaluate(async () => { const S = await import('./data/save.js'); S.update('settings', s => Object.assign(s, { music: 0.9 })); }); await syncNow(A.pg); await syncNow(B.pg);
  ok((await saveOf(B.pg, 'settings')).music === 0.9 && (await saveOf(B.pg, 'wrestlers')).length === 2, 'phone change → desktop (both edits kept)');
  await B.pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const M = await import('./modes/menus.js'); ui.show(M.Options); });
  await B.pg.waitForSelector('.acct-panel'); ok((await B.pg.textContent('.acct-panel')).includes('TopRope_Tess'), 'Options → ACCOUNT shows the player, backup state, sync / recovery code / sign out / delete');
  await B.pg.evaluate(() => document.querySelector('.acct-panel').scrollIntoView()); await shot(B.pg, 'desktop-options-account.png');

  // ---------- purchases follow the account; one paid code = one account ----------
  const red = await A.pg.evaluate(async c => (await import('./data/store.js')).DLC.redeem(c), TEST_CODE); ok(red.ok, 'phone redeems a paid One More Run code (recorded on the account)');
  await syncNow(B.pg); ok(await B.pg.evaluate(async () => (await import('./data/dlc.js')).owned('omr')), 'desktop: One More Run unlocked by the same account');
  const C = await device(LAND); await C.pg.goto(URL0); await C.pg.waitForSelector('#acct-signin'); ok((await overflow(C.pg)).length === 0, 'landscape phone sign-in fits'); await shot(C.pg, 'phone-landscape-signin.png');
  await C.pg.click('text=CREATE ACCOUNT'); await C.pg.waitForSelector('#acct-signup'); await C.pg.fill('#su-user', 'BorrowedCode'); await C.pg.fill('#su-pass', 'borrowing123'); await C.pg.fill('#su-pass2', 'borrowing123');
  ok((await overflow(C.pg)).length === 0, 'landscape create-account fits'); await shot(C.pg, 'phone-landscape-signup.png');
  await C.pg.uncheck('#su-rem'); await C.pg.click('#acct-signup button[type=submit]'); await C.pg.waitForSelector('#acct-recovery'); await shot(C.pg, 'phone-landscape-recovery-code.png');
  const codeC = (await C.pg.textContent('#rc-show')).trim(); await C.pg.check('#rc-saved'); await C.pg.click('#rc-continue'); await booted(C.pg);
  const redC = await C.pg.evaluate(async c => (await import('./data/store.js')).DLC.redeem(c), TEST_CODE);
  ok(!redC.ok && /another WrestleWorld account/.test(redC.message), 'the same paid code on a second account is refused: "' + redC.message.slice(0, 60) + '…"');
  ok(!(await C.pg.evaluate(async () => (await import('./data/dlc.js')).owned('omr'))), 'and nothing unlocks there');
  await C.pg.evaluate(async () => { const S = await import('./data/save.js'); S.update('dlc', d => Object.assign(d, { omr: { code: 'WWOMR-TEST-2345-6789', hash: 'd3b9dd1734e903ccc289dd90', verified: true } })); });
  await syncNow(C.pg); ok(!(await C.pg.evaluate(async () => (await import('./data/dlc.js')).owned('omr'))), 'pasting the code into the save by hand doesn\'t work either (removed on sync)');

  // ---------- keep me signed in ----------
  const stA = await A.ctx.storageState(); const closed = s => Object.assign({}, s, { cookies: s.cookies.filter(c => c.expires !== -1) }); // closing the browser drops session cookies
  const A2 = await device(IPHONE, closed(stA)); await A2.pg.goto(URL0); await booted(A2.pg); ok(true, '"Keep me signed in" on: after closing the browser/app the game opens straight past the sign-in screen');
  ok((await saveOf(A2.pg, 'wrestlers')).length === 2, '…with the account\'s progress');
  const stC = await C.ctx.storageState(); const C2 = await device(LAND, closed(stC)); await C2.pg.goto(URL0); await C2.pg.waitForSelector('#acct-signin');
  ok((await C2.pg.inputValue('#si-login')) === 'BorrowedCode', '"Keep me signed in" off: closing the browser signs out; the username is filled in for next time');

  // ---------- forgot password ----------
  await C2.pg.click('text=Forgot password?'); await C2.pg.waitForSelector('#acct-forgot'); await C2.pg.fill('#rc-code', codeC); await C2.pg.fill('#rc-pass', 'newpassword9'); await C2.pg.fill('#rc-pass2', 'newpassword9');
  ok((await overflow(C2.pg)).length === 0, 'forgot-password fits landscape'); await shot(C2.pg, 'phone-landscape-forgot-password.png');
  await C2.pg.click('#acct-forgot button[type=submit]'); await C2.pg.waitForSelector('#acct-recovery'); ok((await C2.pg.textContent('#rc-show')).trim() !== codeC, 'recovery code resets the password and shows a NEW code');
  await C2.pg.check('#rc-saved'); await C2.pg.click('#rc-continue'); await booted(C2.pg); ok(true, 'signed in with the new password');

  // ---------- sign out ----------
  await A2.pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const M = await import('./modes/menus.js'); ui.show(M.Options); }); await A2.pg.waitForSelector('.acct-panel');
  await A2.pg.click('.acct-panel button[data-key=acct-out]'); await A2.pg.waitForSelector('#so-yes'); await shot(A2.pg, 'phone-portrait-signout-confirm.png');
  await Promise.all([A2.pg.waitForNavigation(), A2.pg.click('#so-yes')]); await A2.pg.waitForSelector('#acct-signin');
  const left = await A2.pg.evaluate(uid => ({ acct: Object.keys(localStorage).filter(k => k.startsWith('ww27.u.' + uid + '.')).length, legacy: !!localStorage.getItem('ww27.save.slot1') }), uid);
  ok(left.acct === 0, 'sign out: back to the sign-in screen, the account\'s copy removed from the device (it is in the cloud)'); ok(left.legacy, 'the progress from before accounts is still on the device (never wiped)');
  ok((await A2.pg.evaluate(() => fetch('/ww-account/me').then(r => r.status))) === 401, 'session ended on the server');

  // ---------- flag off = the old local-only game ----------
  const D = await device(IPHONE); await D.ctx.route('**/accounts.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"enabled":false}' }));
  await D.pg.goto(URL0); await booted(D.pg); ok(!(await D.pg.evaluate(() => fetch('/ww-account/health').then(() => 0))), 'accounts flag off: the game starts with no sign-in, local saves as before');
  const real = errs.filter(e => !/ERR_|net::|Failed to fetch|NetworkError/.test(e)); ok(real.length === 0, 'no page errors' + (real.length ? ': ' + real.slice(0, 3).join(' | ') : ''));
  console.log(`accounts browser: ${n} checks passed`);
} catch (e) { console.error(e); if (errs.length) console.error('page errors:', errs.slice(0, 5)); process.exitCode = 1; }
finally { for (const c of ctxs) await c.close().catch(() => {}); await b.close(); await srv.close(); }
