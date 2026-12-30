// Accounts + cloud saves (owner 2026-12-30): the REAL server class (online/accounts.js) on in-memory Durable Object storage, driven like the
// game drives it (stretched keys, cookies, x-ww-acct header), plus the save merge rules (src/data/save.js) and the Worker routing.
// Covers: sign up, sign in, wrong password, rate limits, remember-me / session cookies + sliding refresh, CSRF guard, username filter,
// recovery code reset, cloud save across two devices (versions + conflicts), first-sign-in merge rules, DLC codes bound to ONE account,
// free claims + release gates, dlc section rebuilt from the account, sign out (+ everywhere), delete account. Browser side: tests/accounts-browser.mjs.
import assert from 'assert/strict'; import fs from 'fs'; import path from 'path';
import { Accounts } from '../online/accounts.js';
import { memStorage } from './community-fakes.mjs';
import * as AC from '../src/net/account-core.js';
import * as SAVE from '../src/data/save.js';
import { codeHash } from '../src/data/dlc.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
let NOW = Date.parse('2027-01-05T15:00:00Z'); const clock = () => NOW;
const PAID = new Set(); const S = memStorage(); const A = new Accounts(S, {}, { fetchCodes: async () => ({ hashes: [...PAID] }), now: clock });
const TEST_CODE = 'WWOMR-TEST-2345-6789'; // cable repo self-test vector
const PSP_CODE = 'WWPSP-ABCD-EFGH-JKLM';

/** a tiny cookie-keeping "device" */
function device(ip = '10.0.0.1') { const jar = {}; return { jar, ip,
  async call(p, body, method, extraHeaders = {}) { const m = method || (body === undefined ? 'GET' : 'POST'); const h = new Headers(Object.assign({ 'cf-connecting-ip': this.ip }, extraHeaders));
    if (m !== 'GET' && !('x-ww-acct' in extraHeaders)) h.set('x-ww-acct', '1'); const ck = Object.entries(jar).map(([k, v]) => k + '=' + v.v).join('; '); if (ck) h.set('cookie', ck);
    const u = new URL('https://game.cable-tv.workers.dev/ww-account' + p); const r = await A.handle(new Request(u.href, { method: m, headers: h, body: m === 'GET' ? undefined : JSON.stringify(body || {}) }), u);
    const set = r.headers.getSetCookie(); for (const c of set) { const [kv, ...attrs] = c.split(';').map(x => x.trim()); const [k, v] = kv.split('='); const maxAge = attrs.find(a => a.startsWith('Max-Age=')); if (maxAge && maxAge.endsWith('=0')) delete jar[k]; else jar[k] = { v, attrs, session: !maxAge }; }
    let j = null; try { j = await r.json(); } catch (e) { } return { status: r.status, j, set }; },
  closeBrowser() { for (const k of Object.keys(jar)) if (jar[k].session) delete jar[k]; } }; }
const keyFor = (pw, csalt) => AC.clientKey(pw, csalt);
async function signup(d, username, pw, extra = {}) { const csalt = AC.randomId(32); return d.call('/signup', Object.assign({ username, csalt, key: await keyFor(pw, csalt), remember: true }, extra)); }
async function signin(d, login, pw, remember = true) { const pre = await d.call('/prelogin', { login }); return d.call('/signin', { login, key: await keyFor(pw, pre.j.csalt), remember }); }
const doc = (over = {}) => { const d = SAVE.newSave('slot1', 'Save 1'); Object.assign(d.data, over); d.updated = new Date(NOW).toISOString(); return d; };

console.log('accounts tests (server + save merge)');
const phone = device('10.0.0.1'), laptop = device('10.0.0.2');
let recovery = '';
await t('sign up: username + optional email + stretched password → account, HttpOnly/Secure/SameSite=Lax 1-year cookie on /ww-account, one-time recovery code', async () => {
  const r = await signup(phone, 'RingGeneral', 'hunter2hunter2', { email: 'ring@example.com' });
  assert.equal(r.status, 200); assert.equal(r.j.user.username, 'RingGeneral'); assert.ok(AC.recoveryShapeOK(r.j.recovery)); recovery = r.j.recovery;
  const c = r.set[0]; assert.match(c, /^ww_sess=[a-z0-9]{40}; Path=\/ww-account; HttpOnly; SameSite=Lax; Secure; Max-Age=31536000$/);
  const stored = [...S.m.entries()].filter(([k]) => k.startsWith('a:')); assert.equal(stored.length, 1); const a = stored[0][1];
  assert.ok(!JSON.stringify(a).includes('hunter2') && !JSON.stringify([...S.m.values()]).includes(recovery.replace(/-/g, '')), 'no password or recovery code stored in the clear');
  assert.equal(a.hash.length, 64); assert.ok(a.ssalt && a.csalt && a.rhash); assert.ok(![...S.m.keys()].some(k => k.startsWith('s:') && k.includes(phone.jar.ww_sess.v)), 'only the token hash is stored');
  assert.equal((await phone.call('/me')).j.user.username, 'RingGeneral'); });
await t('sign up refuses: taken username (any case), taken email, bad/offensive/reserved usernames, short password, bad email', async () => {
  const d = device('10.0.0.3');
  assert.equal((await signup(d, 'ringgeneral', 'whatever123')).j.code, 'taken'); assert.equal((await signup(d, 'Other1', 'whatever123', { email: 'RING@example.com' })).j.code, 'emailtaken');
  for (const u of ['ab', 'has space', 'f_u_c_k', 'sh1thead', 'Admin', 'x'.repeat(21), '<script>']) assert.equal((await signup(d, u, 'whatever123')).j.code, 'username', u);
  assert.equal((await signup(d, 'GoodName', 'whatever123', { email: 'not-an-email' })).j.code, 'email');
  assert.ok(AC.checkPassword('short')); assert.ok(AC.checkPassword('GoodName', 'goodname')); assert.equal(AC.checkUsername('Takeshita_99'), null); assert.equal(AC.checkUsername('Niger.Nights'), null); });
await t('sign in with username or email (any case); wrong password → 401 with the same message as an unknown account; prelogin never reveals accounts', async () => {
  assert.equal((await signin(laptop, 'ringgeneral', 'hunter2hunter2')).status, 200); const d2 = device('10.0.0.4'); assert.equal((await signin(d2, 'Ring@Example.com', 'hunter2hunter2')).j.user.username, 'RingGeneral');
  const bad = await signin(device('10.0.0.5'), 'RingGeneral', 'wrongwrong'); assert.equal(bad.status, 401); assert.equal(bad.j.code, 'wrong');
  const none = await signin(device('10.0.0.5'), 'NoSuchPlayer', 'wrongwrong'); assert.equal(none.status, 401); assert.equal(none.j.error, bad.j.error);
  const p1 = await device('10.0.0.6').call('/prelogin', { login: 'NoSuchPlayer' }), p2 = await device('10.0.0.6').call('/prelogin', { login: 'nosuchplayer' }); assert.equal(p1.j.csalt, p2.j.csalt); assert.match(p1.j.csalt, /^[a-f0-9]{32}$/); });
await t('rate limit: 8 wrong passwords lock the account for 15 min (right password refused too), and 20 failures lock a network; both expire', async () => {
  await signup(device('10.1.0.1'), 'Target01', 'correct-horse'); const atk = device('10.1.0.2');
  for (let i = 0; i < 8; i++) assert.equal((await signin(atk, 'Target01', 'guess' + i + 'xxxx')).status, 401);
  const locked = await signin(device('10.1.0.3'), 'Target01', 'correct-horse'); assert.equal(locked.status, 429); assert.match(locked.j.error, /Wait \d+ min/);
  NOW += 16 * 60e3; assert.equal((await signin(device('10.1.0.3'), 'Target01', 'correct-horse')).status, 200, 'unlocked after the window');
  const net = device('10.1.0.9'); for (let i = 0; i < 20; i++) await signin(net, 'Spray' + i, 'nopenopenope'); assert.equal((await signin(net, 'Target01', 'correct-horse')).status, 429, 'network locked');
  NOW += 16 * 60e3; assert.equal((await signin(net, 'Target01', 'correct-horse')).status, 200); });
await t('keep me signed in: remembered = 1-year cookie refreshed on use (sliding); not remembered = browser-session cookie that ends with the browser + 12 h idle limit', async () => {
  const d = device('10.2.0.1'); await signin(d, 'RingGeneral', 'hunter2hunter2', true); assert.equal(d.jar.ww_sess.session, false); d.closeBrowser(); assert.equal((await d.call('/me')).status, 200, 'survives closing the browser');
  NOW += 200 * 86400e3; const me = await d.call('/me'); assert.equal(me.status, 200); assert.ok(me.set.some(c => /Max-Age=31536000/.test(c)), 'cookie re-issued for another year'); NOW += 300 * 86400e3; assert.equal((await d.call('/me')).status, 200, 'still in after 500 days of regular use');
  const s = device('10.2.0.2'); await signin(s, 'RingGeneral', 'hunter2hunter2', false); assert.equal(s.jar.ww_sess.session, true); assert.ok(!s.jar.ww_sess.attrs.some(a => a.startsWith('Max-Age')));
  assert.equal((await s.call('/me')).j.remember, false); s.closeBrowser(); assert.equal((await s.call('/me')).status, 401, 'closing the browser ends it');
  const s2 = device('10.2.0.3'); await signin(s2, 'RingGeneral', 'hunter2hunter2', false); NOW += 13 * 3600e3; assert.equal((await s2.call('/me')).status, 401, '12 h idle ends a short session server-side'); });
await t('CSRF guard: writes need the x-ww-acct header and a same-origin Origin', async () => {
  assert.equal((await phone.call('/me')).status, 401, 'an untouched remembered session ends after a year'); await signin(phone, 'RingGeneral', 'hunter2hunter2'); await signin(laptop, 'RingGeneral', 'hunter2hunter2');
  assert.equal((await phone.call('/save', { slot: 'slot1', base: 0, doc: doc() }, 'POST', { 'x-ww-acct': '0' })).status, 403);
  assert.equal((await phone.call('/save', { slot: 'slot1', base: 0, doc: doc() }, 'POST', { origin: 'https://evil.example' })).status, 403);
  assert.equal((await phone.call('/me', undefined, 'GET', { origin: 'https://evil.example' })).status, 200, 'reads are fine'); });
await t('cloud save across two devices: phone uploads, laptop downloads, versions move on; a stale upload gets 409 + the newer copy; per-section newer wins', async () => {
  const d1 = doc({ wrestlers: [{ id: 'custom-a', name: 'Alpha' }], settings: { music: 0.3 } }); d1.secAt = { wrestlers: new Date(NOW).toISOString(), settings: new Date(NOW).toISOString() };
  let r = await phone.call('/save', { slot: 'slot1', base: 0, doc: d1 }); assert.equal(r.j.ver, 1);
  const sy = await laptop.call('/sync'); assert.equal(sy.j.slots.slot1.ver, 1); const g = await laptop.call('/save?slot=slot1'); assert.equal(g.j.doc.data.wrestlers[0].name, 'Alpha');
  NOW += 60e3; const lap = JSON.parse(JSON.stringify(g.j.doc)); lap.data.settings = { music: 0.9 }; lap.secAt.settings = new Date(NOW).toISOString(); lap.updated = new Date(NOW).toISOString();
  r = await laptop.call('/save', { slot: 'slot1', base: 1, doc: lap }); assert.equal(r.j.ver, 2);
  NOW += 60e3; const ph = JSON.parse(JSON.stringify(d1)); ph.data.wrestlers.push({ id: 'custom-b', name: 'Bravo' }); ph.secAt.wrestlers = new Date(NOW).toISOString(); ph.updated = new Date(NOW).toISOString();
  r = await phone.call('/save', { slot: 'slot1', base: 1, doc: ph }); assert.equal(r.status, 409); assert.equal(r.j.ver, 2); assert.equal(r.j.doc.data.settings.music, 0.9);
  const res = SAVE.resolveConflict(ph, r.j.doc); assert.deepEqual(res.data.wrestlers.map(w => w.name), ['Alpha', 'Bravo'], 'phone\'s newer wrestlers'); assert.equal(res.data.settings.music, 0.9, 'laptop\'s newer settings');
  r = await phone.call('/save', { slot: 'slot1', base: 2, doc: res }); assert.equal(r.j.ver, 3);
  assert.equal((await laptop.call('/save?slot=slot1')).j.doc.data.wrestlers.length, 2);
  assert.equal((await laptop.call('/index', { index: { current: 'slot1', slots: [{ slot: 'slot1', name: 'Main' }, { slot: 'slot2', name: 'Fun' }] } })).status, 200);
  assert.equal((await phone.call('/sync')).j.index.slots[1].name, 'Fun');
  const other = device('10.3.0.1'); await signup(other, 'SomeoneElse', 'another-pass'); assert.equal((await other.call('/save?slot=slot1')).j.doc, null, 'accounts never see each other\'s saves'); });
await t('save limits: bad slot names / non-saves refused; big saves stored in chunks and read back whole', async () => {
  assert.equal((await phone.call('/save', { slot: '../x', base: 0, doc: doc() })).status, 400); assert.equal((await phone.call('/save', { slot: 'slot9', base: 0, doc: { format: 'nope' } })).status, 400);
  const big = doc({ wrestlers: Array.from({ length: 40 }, (_, i) => ({ id: 'w' + i, name: 'W' + i, pic: 'data:image/png;base64,' + 'A'.repeat(30000) })) });
  const r = await phone.call('/save', { slot: 'slot5', base: 0, doc: big }); assert.equal(r.status, 200); assert.ok([...S.m.keys()].filter(k => k.includes(':slot5:')).length >= 3);
  assert.equal((await phone.call('/save?slot=slot5')).j.doc.data.wrestlers.length, 40); assert.equal((await phone.call('/delslot', { slot: 'slot5' })).status, 200); assert.equal((await phone.call('/sync')).j.slots.slot5, undefined); });
await t('first sign-in merge (local progress + cloud): bigger/newer progress kept, creations union, records not double-counted, unlocks union', async () => {
  const cloud = doc({ wrestlers: [{ id: 'c1', name: 'Cloud One' }], records: { a: { w: 5, l: 1, d: 0, matches: 6, titles: [], last: [] }, b: { w: 1, l: 0, d: 0, matches: 1, titles: [], last: [] } }, titleState: { t1: { holders: ['a'], history: [1, 2, 3] } }, dlc: { ctna: { code: 'FREE', free: true } } });
  cloud.updated = '2027-01-05T10:00:00Z';
  const local = doc({ wrestlers: [{ id: 'l1', name: 'Local One' }, { id: 'c1', name: 'Cloud One (edited here later)' }], records: { a: { w: 2, l: 0, d: 0, matches: 2, titles: [], last: [] }, c: { w: 3, l: 3, d: 0, matches: 6, titles: [], last: [] } }, titleState: { t1: { holders: ['b'], history: [1] } }, dlc: { omr: { code: 'WWOMR-X', hash: 'h', verified: true } }, settings: { music: 0.1 } });
  local.updated = '2027-01-05T12:00:00Z';
  const m = SAVE.mergeProgress(cloud, local);
  assert.deepEqual(m.data.wrestlers.map(w => w.name).sort(), ['Cloud One (edited here later)', 'Local One']); assert.equal(m.data.records.a.matches, 6, 'the bigger record, not 6+2'); assert.equal(m.data.records.c.matches, 6); assert.equal(m.data.records.b.matches, 1);
  assert.equal(m.data.titleState.t1.history.length, 3, 'longer lineage'); assert.ok(m.data.dlc.ctna && m.data.dlc.omr, 'unlock union'); assert.equal(m.data.settings.music, 0.1, 'newer settings');
  assert.equal(SAVE.hasProgress(SAVE.newSave()), false); assert.equal(SAVE.hasProgress(local), true); });
await t('purchases follow the account: a paid code binds to the first account; the same code is refused on a second account; re-redeeming on the owner\'s account is fine', async () => {
  const h = await codeHash(TEST_CODE); PAID.add(h);
  let r = await phone.call('/redeem', { code: TEST_CODE }); assert.equal(r.status, 200); assert.equal(r.j.pack, 'omr'); assert.equal(r.j.claims.omr.hash, h);
  r = await laptop.call('/redeem', { code: TEST_CODE.toLowerCase() }); assert.equal(r.status, 200, 'same account, other device');
  const thief = device('10.4.0.1'); await signup(thief, 'CodeBorrower', 'borrow-pass'); r = await thief.call('/redeem', { code: TEST_CODE }); assert.equal(r.status, 409); assert.equal(r.j.code, 'taken'); assert.match(r.j.error, /another WrestleWorld account/);
  assert.equal((await thief.call('/redeem', { code: 'WWOMR-2222-3333-4444' })).j.code, 'notfound'); assert.equal((await thief.call('/redeem', { code: 'hello' })).j.code, 'invalid');
  // a copied save can't carry the purchase: the dlc section is rebuilt from the account
  const copied = doc({ dlc: { omr: { code: TEST_CODE, hash: h, verified: true } } }); r = await thief.call('/save', { slot: 'slot1', base: 0, doc: copied }); assert.deepEqual(r.j.dlc, {}); assert.deepEqual((await thief.call('/save?slot=slot1')).j.doc.data.dlc, {});
  assert.ok((await phone.call('/save?slot=slot1')).j.doc.data.dlc.omr.verified, 'owner account\'s save shows it');
  r = await thief.call('/claims', { items: [{ pack: 'omr', code: TEST_CODE }, { pack: 'ctna', free: true }] }); assert.deepEqual(r.j.results.map(x => x.ok), [false, true]); assert.equal(r.j.results[0].code, 'taken'); });
await t('pre-order code (Passport Pack) binds the same way; free claims: Total Nonstop any time, Honor the Legacy refused before Fri 2027-04-02 12:00 AM ET (server clock)', async () => {
  PAID.add(await codeHash(PSP_CODE)); assert.equal((await phone.call('/redeem', { code: PSP_CODE })).j.pack, 'passport'); assert.equal((await laptop.call('/redeem', { code: ['WWHTL', 'ABCD', 'EFGH', 'JKLM'].join('-') })).j.code, 'invalid');
  const save = NOW; NOW = Date.parse('2027-04-02T03:59:00Z'); let r = await phone.call('/claims', { items: [{ pack: 'dlc3', free: true }] }); assert.equal(r.j.results[0].code, 'soon');
  NOW = Date.parse('2027-04-02T04:00:00Z'); r = await phone.call('/claims', { items: [{ pack: 'dlc3', free: true }] }); assert.equal(r.j.results[0].ok, true); assert.ok(r.j.claims.dlc3.free); NOW = save;
  const unpaid = await phone.call('/claims', { items: [{ pack: 'omr', code: 'WWOMR-ZZZZ-ZZZZ-ZZZZ' }] }); assert.equal(unpaid.j.results[0].code, 'notfound', 'an unpaid code is never bound'); });
await t('recovery code: wrong code refused (rate-limited); right code sets a new password, issues a NEW code, signs other devices out; old password and old code stop working', async () => {
  const d = device('10.5.0.1'); const csalt = AC.randomId(32); const key = await keyFor('brand-new-pass', csalt);
  assert.equal((await d.call('/recover', { login: 'RingGeneral', recovery: 'AAAAA-BBBBB-CCCCC-DDDDD', csalt, key })).status, 401);
  const r = await d.call('/recover', { login: 'ring@example.com', recovery: recovery.toLowerCase(), csalt, key }); assert.equal(r.status, 200); assert.notEqual(r.j.recovery, recovery);
  assert.equal((await phone.call('/me')).status, 401, 'phone signed out by the reset'); assert.equal((await signin(device('10.5.0.2'), 'RingGeneral', 'hunter2hunter2')).status, 401);
  assert.equal((await signin(phone, 'RingGeneral', 'brand-new-pass')).status, 200); assert.equal((await device('10.5.0.3').call('/recover', { login: 'RingGeneral', recovery, csalt, key })).status, 401, 'old code dead');
  const nc = await phone.call('/newcode', { key: await keyFor('brand-new-pass', csalt) }); assert.ok(AC.recoveryShapeOK(nc.j.recovery)); recovery = nc.j.recovery;
  assert.equal((await phone.call('/sync')).j.claims.omr.hash, await codeHash(TEST_CODE), 'purchases kept'); });
await t('owner help desk (lost recovery code): wrong owner code refused + locked out after 5; right code finds the account and issues a new recovery code', async () => {
  const crypto = await import('crypto'); const O = new Accounts(S, {}, { now: clock, ownerHash: crypto.createHash('sha256').update('ww-cc-owner-v1|TEST-OWNER').digest('hex') });
  const call = async (b, ip = '10.7.0.1') => { const u = new URL('https://x/ww-account/owner'); const r = await O.handle(new Request(u, { method: 'POST', headers: { 'x-ww-acct': '1', 'cf-connecting-ip': ip }, body: JSON.stringify(b) }), u); return { status: r.status, j: await r.json() }; };
  assert.equal((await call({ code: 'nope', op: 'find', login: 'RingGeneral' })).status, 403); for (let i = 0; i < 5; i++) await call({ code: 'nope' }, '10.7.0.2'); assert.equal((await call({ code: 'TEST-OWNER', op: 'find', login: 'x' }, '10.7.0.2')).status, 429);
  assert.equal((await call({ code: 'TEST-OWNER', op: 'find', login: 'ring@example.com' })).j.username, 'RingGeneral'); const nc = await call({ code: 'TEST-OWNER', op: 'newcode', login: 'RingGeneral' }); assert.ok(AC.recoveryShapeOK(nc.j.recovery)); recovery = nc.j.recovery;
  assert.equal((await call({ code: 'TEST-OWNER', op: 'find', login: 'ghost' })).j.found, false); });
await t('sign out ends this session only; sign out everywhere ends every session; delete account removes everything and frees its codes', async () => {
  await signin(laptop, 'RingGeneral', 'brand-new-pass'); const r = await laptop.call('/signout', {}); assert.equal(r.status, 200); assert.ok(r.set[0].includes('Max-Age=0'));
  assert.equal((await laptop.call('/me')).status, 401); assert.equal((await phone.call('/me')).status, 200);
  await signin(laptop, 'RingGeneral', 'brand-new-pass'); await phone.call('/signout', { all: true }); assert.equal((await laptop.call('/me')).status, 401, 'other device out too');
  const thief = device('10.4.0.1'); await signin(thief, 'CodeBorrower', 'borrow-pass'); const pre = await thief.call('/prelogin', { login: 'CodeBorrower' });
  assert.equal((await thief.call('/delete', { key: await keyFor('nope-nope-nope', pre.j.csalt) })).status, 401);
  await signin(phone, 'RingGeneral', 'brand-new-pass'); const pre2 = await phone.call('/prelogin', { login: 'RingGeneral' });
  assert.equal((await phone.call('/delete', { key: await keyFor('brand-new-pass', pre2.j.csalt) })).status, 200);
  assert.equal((await phone.call('/me')).status, 401); assert.equal((await signin(device('10.6.0.1'), 'RingGeneral', 'brand-new-pass')).status, 401);
  const gone = [...S.m.keys()].filter(k => /^(a|u|e|k|ix):/.test(k) && (k.includes('ringgeneral') || k.includes('ring@example.com'))); assert.deepEqual(gone, []); assert.equal(await S.get('c:' + await codeHash(TEST_CODE)), undefined, 'code free again');
  assert.equal((await thief.call('/redeem', { code: TEST_CODE })).status, 200, 'and can be used by another account after the delete'); });
await t('Worker routes /ww-account/* to one object "accounts-v1"; wrangler.jsonc adds only the route (no new binding); flag file + privacy page + game wiring', async () => {
  const ww = fs.readFileSync(path.join(ROOT, 'online/worker.js'), 'utf8'); assert.match(ww, /idFromName\('accounts-v1'\)/); assert.match(ww, /new Accounts\(this\.ctx\.storage, this\.env\)/);
  assert.ok(!/^export (const|let|function)/m.test(ww), 'worker module exports only the handler + the DO class');
  const wr = JSON.parse(fs.readFileSync(path.join(ROOT, '../../wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/mg, '')); assert.deepEqual(wr.assets.run_worker_first, ['/ww-online/*', '/ww-community/*', '/ww-account/*']); assert.equal(wr.durable_objects.bindings.length, 1); assert.ok(!wr.d1_databases && !wr.kv_namespaces);
  const W = (await import('../online/worker.js')).default; let named = ''; const env = { WW_ONLINE: { idFromName: n => (named = n), get: () => ({ fetch: async () => new Response('{"ok":true}') }) } };
  assert.equal((await W.fetch(new Request('https://x/ww-account/me'), env)).status, 200); assert.equal(named, 'accounts-v1'); assert.equal((await (await W.fetch(new Request('https://x/ww-account/health'), {})).json()).ok, true);
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/accounts.json'), 'utf8')); assert.equal(typeof cfg.enabled, 'boolean');
  const pv = fs.readFileSync(path.join(ROOT, 'src/privacy/index.html'), 'utf8'); assert.match(pv, /noindex,nofollow/); assert.match(pv, /password is never stored/i);
  const ui = fs.readFileSync(path.join(ROOT, 'src/modes/account-ui.js'), 'utf8'); for (const a of ['autocomplete: \'username\'', 'autocomplete: \'current-password\'', 'autocomplete: \'new-password\'', "type: 'submit'", 'Keep me signed in']) assert.ok(ui.includes(a), a);
  const main = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8'); assert.ok(main.indexOf('accountGate(') < main.indexOf('input.loadCfg()'), 'sign-in happens before anything reads the save');  });
console.log(`accounts: ${n} checks passed`);
