// Pre-launch accounts + DLC sales (owner, Chase 2026-12-30 2:48 PM ET: "Let's allow people to create their accounts and purchase any DLC packs
// now, that way they're able to play as soon as launch happens"). Node side: the built landing page (temp site dir, clock BEFORE launch),
// the store switch, and the REAL account server with its clock before launch. Browser side: tests/prelaunch-browser.mjs.
// Checks: landing has Create account / Sign in / Account on the SAME /ww-account server + cookie as the game (no second login system), password-
// manager form attributes, the 4 pack cards, buy links = the real Square links (One More Run + Passport pre-order) open NOW, game still gated (no
// game code public, owner path only), no WWE / download links; server before launch: sign up, paid code + pre-order code bound to the account,
// free Total Nonstop claim, Honor the Legacy refused until Fri 2027-04-02 12:00 AM ET; wrangler.jsonc routes unchanged.
import assert from 'assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
import { Accounts } from '../online/accounts.js';
import { memStorage } from './community-fakes.mjs';
import * as AC from '../src/net/account-core.js';
import * as DLC from '../src/data/dlc.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'launch.json'), 'utf8'));
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
const PRE = '2026-12-30T20:00:00Z'; // Wed Dec 30, 2026 3:00 PM ET — days before launch
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-pre-')); execFileSync(process.execPath, ['tools/build.mjs'], { cwd: ROOT, env: Object.assign({}, process.env, { WW_SITE: site, WW_MODE: 'auto', WW_NOW: PRE }), stdio: 'pipe' });
const P = path.join(site, 'wrestleworld'); const rd = (...p) => fs.readFileSync(path.join(...p), 'utf8'); const html = rd(P, 'index.html');
const data = JSON.parse(html.match(/<script type="application\/json" id="ww-acct-data">([\s\S]*?)<\/script>/)[1]);
const store = JSON.parse(rd(ROOT, 'src/store.json'));
console.log('pre-launch accounts + DLC sales tests');

await t('landing (before launch): Create account / Sign in / Account section, nav button, "get ready" steps, Keep me signed in checked', async () => {
  for (const id of ['account', 'acct-signup', 'acct-signin', 'acct-forgot', 'acct-in', 'acct-rc', 'acct-redeem', 'nav-acct', 'ready', 'packs']) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /id="su-rem" name="remember" type="checkbox" checked/); assert.match(html, /id="si-rem" name="remember" type="checkbox" checked/);
  assert.match(html, /Make your account/); assert.match(html, /Buy or pre-order packs/); assert.match(html, /Play Fri Jan 22, 2027 · 5:00 PM ET/);
  assert.ok(fs.existsSync(path.join(P, 'account.js')) && fs.existsSync(path.join(P, 'acct/account-core.js')) && fs.existsSync(path.join(P, 'acct/community-core.js')));
  assert.equal(rd(P, 'acct/account-core.js'), rd(ROOT, 'src/net/account-core.js'), 'the landing page uses the game\'s own account rules (same password stretching)'); });
await t('password-manager friendly: real <form method=post> with autocomplete username / email / new-password / current-password + submit buttons', async () => {
  const form = id => html.match(new RegExp(`<form id="${id}"[\\s\\S]*?</form>`))[0];
  const su = form('acct-signup'), si = form('acct-signin'), fg = form('acct-forgot');
  for (const f of [su, si, fg]) { assert.match(f, /method="post"/); assert.match(f, /type="submit"/); assert.match(f, /autocomplete="username"/); }
  assert.match(su, /id="su-user" name="username" type="text" autocomplete="username"/); assert.match(su, /autocomplete="email"/); assert.equal((su.match(/autocomplete="new-password"/g) || []).length, 2);
  assert.match(si, /id="si-pass" name="password" type="password" autocomplete="current-password"/); assert.match(su, /font-size|type="password"/); });
await t('same accounts as the game: /ww-account API, the game\'s session cookie (no cookie of its own), the game\'s "last account" key', async () => {
  const js = rd(P, 'account.js'); const game = rd(ROOT, 'src/data/accounts.js');
  assert.match(js, /const API = '\/ww-account'/); assert.match(game, /export const API = '\/ww-account'/);
  assert.ok(!/document\.cookie/.test(js), 'never sets a cookie itself: the server\'s HttpOnly ww_sess (Path=/ww-account) is shared with the game');
  assert.equal(js.match(/const LAST = '([^']+)'/)[1], game.match(/const LAST = '([^']+)'/)[1]);
  assert.match(js, /credentials: 'same-origin'/); assert.match(js, /'x-ww-acct': '1'/);
  for (const p of ['/signup', '/prelogin', '/signin', '/recover', '/me', '/sync', '/redeem', '/claims', '/signout', '/delete']) assert.ok(js.includes(`'${p}'`), p); });
await t('DLC sales open NOW (store.json mode live; Passport pre-order sales live) with the real Square links; game rules agree before launch', async () => {
  assert.equal(store.mode, 'live'); assert.equal(store.checkout_url, 'https://square.link/u/qEgTH8s5'); assert.equal(store.price, '$2.25');
  assert.equal(store.packs.passport.sales, 'live'); assert.equal(store.packs.passport.checkout_url, 'https://square.link/u/jcXel9Yq'); assert.equal(store.packs.passport.price, '$2.25');
  assert.equal(store.packs.dlc3.sales, 'off'); assert.equal(store.packs.dlc3.checkout_url, '');
  DLC.setStoreConfig(store); const now = Date.parse(PRE);
  assert.equal(DLC.storeState(now), 'live'); assert.equal(DLC.packSales('passport', now), 'preorder'); assert.equal(DLC.packSales('ctna', now), 'off'); assert.equal(DLC.packSales('dlc3', now), 'off');
  assert.deepEqual(Object.keys(data.packs), ['omr', 'passport', 'ctna', 'dlc3']);
  assert.equal(data.packs.omr.checkout, store.checkout_url); assert.equal(data.packs.omr.sales, 'live'); assert.equal(data.packs.passport.checkout, 'https://square.link/u/jcXel9Yq'); assert.equal(data.packs.passport.sales, 'live');
  assert.equal(data.packs.passport.releaseAt, DLC.PACKS.passport.releaseAt); assert.equal(Date.parse(data.packs.passport.releaseAt), Date.parse('2027-02-14T05:00:00Z'), 'Passport unlocks Sun Feb 14, 2027 12:00 AM ET');
  assert.equal(data.packs.ctna.free, true); assert.equal(data.packs.ctna.checkout, ''); assert.equal(data.packs.dlc3.free, true); assert.equal(data.packs.dlc3.checkout, '');
  assert.equal(Date.parse(data.packs.dlc3.releaseAt), Date.parse('2027-04-02T04:00:00Z'), 'Honor the Legacy: Fri Apr 2, 2027 12:00 AM ET');
  assert.equal(data.launch, L.launch);
  for (const id of ['omr', 'passport', 'ctna', 'dlc3']) assert.ok(html.includes(`data-pack="${id}"`), 'pack card ' + id);
  assert.match(html, /PRE-ORDER · \$2\.25/); assert.match(html, /ON SALE NOW · \$2\.25/); assert.match(html, /FREE · FROM APRIL 2, 2027/); assert.match(html, /FREE · CLAIM NOW/);
  const js = rd(P, 'account.js'); assert.match(js, /if \(!me\) \{ set\('signin'\)/, 'buy buttons only for signed-in players'); });
await t('buyer page: account banner, buy buttons only when signed in, code found → added to the signed-in account (POST /ww-account/redeem)', async () => {
  const pp = rd(P, 'purchase/index.html'); assert.equal(pp, rd(ROOT, 'src/purchase/index.html'));
  assert.match(pp, /id="acct"/); assert.match(pp, /acctApi\("\/redeem", \{ code: code \}\)/); assert.match(pp, /if \(live && canBuy\(\)\)/); assert.match(pp, /Sign in to /);
  assert.match(pp, /st && st\.public === "game" \? "\.\.\/" : "\.\.\/#account"/, 'sign-in link: landing page before launch, the game after'); });
await t('game still gated: /wrestleworld/ is the landing (no game code); the game only at the private owner path; no WWE, no download links, no owner path', async () => {
  for (const f of ['main.js', 'engine', 'modes', 'render', 'data', 'audio']) assert.ok(!fs.existsSync(path.join(P, f)), 'no ' + f);
  assert.ok(fs.existsSync(path.join(site, L.owner_path, 'main.js'))); assert.equal(JSON.parse(rd(P, 'status.json')).public, 'landing');
  const pub = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(html|js|json|css|webmanifest)$/.test(f)) pub.push(p); } })(P);
  for (const f of pub) { const s = fs.readFileSync(f, 'utf8'); assert.ok(!/\bWWE\b/i.test(s), 'WWE in ' + f); assert.ok(!s.includes(L.owner_path), 'owner path in ' + f); }
  assert.ok(!/download/i.test(html) && !/\.(apk|zip|ipa|exe|dmg)\b/i.test(html), 'no download links');
  assert.ok(!/Quick Match|Online mode|online play|play online/i.test(html), 'online mode not advertised'); });
await t('pre-launch service worker caches the account page files too (network first), never game files', async () => {
  const sw = rd(P, 'sw.js'); assert.match(sw, /PRE-LAUNCH/); assert.match(sw, /account\\\.js\|acct\\\//); assert.ok(!/addAll/.test(sw)); });
await t('wrangler.jsonc: still only the account route on run_worker_first (no new binding, no site-path change needed)', async () => {
  const w = fs.readFileSync(path.join(ROOT, '../../wrangler.jsonc'), 'utf8'); assert.match(w, /"run_worker_first": \["\/ww-online\/\*", "\/ww-community\/\*", "\/ww-account\/\*"\]/);
  assert.equal((w.match(/"binding"/g) || []).length, 2, 'ASSETS + AI only'); });

// ---------------- the real account server, clock BEFORE launch ----------------
let NOW = Date.parse(PRE); const PAID = new Set(); const S = memStorage(); const A = new Accounts(S, {}, { fetchCodes: async () => ({ hashes: [...PAID] }), now: () => NOW });
function device(ip) { const jar = {}; return { async call(p, body) { const m = body === undefined ? 'GET' : 'POST'; const h = new Headers({ 'cf-connecting-ip': ip, origin: 'https://game.cable-tv.workers.dev' }); if (m !== 'GET') h.set('x-ww-acct', '1');
  const ck = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); if (ck) h.set('cookie', ck); const u = new URL('https://game.cable-tv.workers.dev/ww-account' + p);
  const r = await A.handle(new Request(u.href, { method: m, headers: h, body: m === 'GET' ? undefined : JSON.stringify(body) }), u);
  for (const c of r.headers.getSetCookie()) { const [kv, ...at] = c.split(';').map(x => x.trim()); const [k, v] = kv.split('='); if (at.includes('Max-Age=0')) delete jar[k]; else jar[k] = v; this.cookie = c; }
  let j = null; try { j = await r.json(); } catch (e) { } return { status: r.status, j }; } }; }
const OMR = 'WWOMR-TEST-2345-6789', PSP = 'WWPSP-2345-6789-ABCD';
const fan = device('10.1.0.1'), other = device('10.1.0.2');
await t('server before launch: sign up on the landing page (stretched key) → session cookie Path=/ww-account, HttpOnly, Secure, 1-year Keep me signed in', async () => {
  const csalt = AC.randomId(32); const r = await fan.call('/signup', { username: 'EarlyBird_27', email: 'early@example.com', csalt, key: await AC.clientKey('Ladder-Match-2027', csalt), remember: true });
  assert.equal(r.status, 200); assert.ok(AC.recoveryShapeOK(r.j.recovery)); assert.match(fan.cookie, /^ww_sess=[a-z0-9]{40}; Path=\/ww-account; HttpOnly; SameSite=Lax; Secure; Max-Age=31536000$/);
  assert.equal((await fan.call('/me')).j.user.username, 'EarlyBird_27'); });
await t('redeem pre-launch: a paid One More Run code + a Passport pre-order code bind to the account; the same code is refused on another account', async () => {
  PAID.add(await DLC.codeHash(OMR)); PAID.add(await DLC.codeHash(PSP));
  let r = await fan.call('/redeem', { code: OMR }); assert.equal(r.status, 200); assert.equal(r.j.pack, 'omr');
  r = await fan.call('/redeem', { code: PSP.toLowerCase() }); assert.equal(r.status, 200); assert.equal(r.j.pack, 'passport'); assert.ok(!DLC.released('passport', NOW), 'still a pre-order (unlocks Feb 14, 2027)');
  const csalt = AC.randomId(32); await other.call('/signup', { username: 'LateComer', csalt, key: await AC.clientKey('another-pass-1', csalt), remember: true });
  r = await other.call('/redeem', { code: OMR }); assert.equal(r.status, 409); assert.equal(r.j.code, 'taken');
  r = await fan.call('/redeem', { code: 'WWOMR-2222-3333-4444' }); assert.equal(r.j.code, 'notfound'); assert.match(r.j.error, /15 minutes/); });
await t('free claims pre-launch: Total Nonstop Pack claimed now; Honor the Legacy refused ("coming April 2, 2027") until Fri 2027-04-02 12:00 AM ET', async () => {
  let r = await fan.call('/claims', { items: [{ pack: 'ctna', free: true }] }); assert.equal(r.j.results[0].ok, true); assert.ok(r.j.claims.ctna.free);
  r = await fan.call('/claims', { items: [{ pack: 'dlc3', free: true }] }); assert.equal(r.j.results[0].ok, false); assert.equal(r.j.results[0].code, 'soon'); assert.match(r.j.results[0].error, /April 2, 2027/);
  const keep = NOW; NOW = Date.parse('2027-04-02T03:59:59Z'); r = await fan.call('/claims', { items: [{ pack: 'dlc3', free: true }] }); assert.equal(r.j.results[0].code, 'soon', '11:59:59 PM ET Apr 1 still refused');
  NOW = keep; const sync = await fan.call('/sync'); assert.deepEqual(Object.keys(sync.j.claims).sort(), ['ctna', 'omr', 'passport']); });
await t('launch day: the account the fan made before launch is what the game reads — its save gets every claim (dlc section rebuilt from the account)', async () => {
  NOW = Date.parse('2027-01-22T22:00:01Z'); const g = await fan.call('/sync'); assert.equal(g.status, 200);
  const SAVE = await import('../src/data/save.js'); const d = SAVE.newSave('slot1', 'Save 1'); d.updated = new Date(NOW).toISOString();
  const r = await fan.call('/save', { slot: 'slot1', base: 0, doc: d }); assert.equal(r.status, 200); assert.ok(r.j.dlc.omr.verified && r.j.dlc.passport.verified && r.j.dlc.ctna.free && !r.j.dlc.dlc3); });

fs.rmSync(site, { recursive: true, force: true });
console.log(`pre-launch accounts + DLC sales tests: ${n} passed`);
