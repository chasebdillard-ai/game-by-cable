// WrestleWorld 2027 — player accounts + cloud saves (a GAME by Cable original).
// Lives in the "game" Worker next to online Quick Match and Community Creations: worker.js sends /ww-account/* to ONE Durable
// Object of the existing WWOnline class (name "accounts-v1"), which hands the request to `Accounts` below. Storage = that object's
// own Durable Object storage (SQLite-backed key/value API) — no new binding, no Supabase (the Cable project is restricted).
// A separate WrestleWorld account (owner 2026-12-30): NOT the Cable streaming site's login.
//
//   GET  /ww-account/health                 { ok, proto }
//   POST /ww-account/prelogin   {login}      { ok, csalt }   (the account's client salt; unknown logins get a stable fake one)
//   POST /ww-account/signup     {username, email?, csalt, key, remember}   -> { ok, user, recovery }  + session cookie
//   POST /ww-account/signin     {login, key, remember}                     -> { ok, user }            + session cookie
//   POST /ww-account/recover    {login, recovery, csalt, key, remember}    -> { ok, user, recovery }  new password + new code; other devices signed out
//   POST /ww-account/newcode    {key}                                      -> { ok, recovery }        (needs the current password)
//   GET  /ww-account/me                                                    -> { ok, user } | 401      (refreshes "keep me signed in")
//   POST /ww-account/signout    {all?}                                     -> { ok }                  (all = every device)
//   GET  /ww-account/sync                                                  -> { ok, index, slots:{slot:{ver,updated,size}}, claims }
//   GET  /ww-account/save?slot=slotN                                       -> { ok, ver, doc }
//   POST /ww-account/save       {slot, base, doc}                          -> { ok, ver } | 409 { ok:false, conflict, ver, doc }
//   POST /ww-account/index      {index}                                    -> { ok }                  (slot list + current slot, last write wins)
//   POST /ww-account/delslot    {slot}                                     -> { ok }
//   POST /ww-account/redeem     {code}                                     -> { ok, pack, claim } | { ok:false, code:'taken'|'invalid'|... }
//   POST /ww-account/claims     {items:[{pack, code?, free?}]}             -> { ok, results:[{pack, ok, code?}], claims }
//   POST /ww-account/owner      {code, op: find|newcode, login}             -> owner help desk (lost recovery code); owner code = Community Creations' one
//   POST /ww-account/delete     {key}                                      -> { ok }                  (deletes the account + its saves; needs the password)
//   POST /ww-account/forget     {pack}                                     -> { ok, claims }          (Options → DLC → remove code; owner testing)
//
// Security: passwords arrive already stretched by the game (src/net/account-core.js clientKey, PBKDF2 200k) and are hashed again
// here with a per-account salt (PBKDF2 20k); only that hash is stored. Constant-time compares. Sign-in / sign-up / recovery are
// rate-limited per network (IP kept only in memory as a salted hash) and per account. Session = random token in an HttpOnly,
// Secure, SameSite=Lax cookie scoped to /ww-account; only its SHA-256 is stored. Every write needs the x-ww-acct header and a
// same-origin (or no) Origin header, so other sites can't post forms here.
// Purchases: redeemed DLC codes live on the account (k:<uid>); a PAID code binds to the first account that redeems it (c:<hash>)
// and is refused on any other account. Free claims (Total Nonstop, Honor the Legacy from its release) and the owner's test codes
// are recorded but never exclusive. Saved documents' `dlc` section is rebuilt from the account's claims on every write, so a copied
// save can't carry someone else's purchase into another account.
import * as AC from '../src/net/account-core.js';
import { PACKS, CODES_URL, codeHash, shapeOK, packForCode, released, prettyCode } from '../src/data/dlc.js';

const COOKIE = 'ww_sess';
const RATES = { // [limit, window ms] — in memory (reset if the object restarts)
  signinIp: [20, 15 * 60e3], signinAcct: [8, 15 * 60e3], signupIp: [20, 3600e3], ownerFail: [5, 600e3], recoverIp: [10, 3600e3], recoverAcct: [5, 3600e3],
  preloginIp: [60, 60e3], redeemAcct: [20, 3600e3], writeAcct: [240, 3600e3], readAcct: [600, 3600e3],
};
const SLOT_RE = /^slot[0-9]{1,3}$/, CHUNK = 400000;
/** owner help desk: sha256('ww-cc-owner-v1|' + owner code) — the SAME private owner code as Community Creations' owner tools (never in the repo).
 *  POST /ww-account/owner { code, op: 'find' | 'newcode', login } → find = whether the account exists (+ created date); newcode = a new recovery
 *  code for a player who lost theirs (the owner checks it is really them first). 5 wrong owner codes per network = 10-minute lock-out. */
const OWNER_HASH = '550c0a32052c12460176a74ff8d4df05db70995f1c32afa880cfe8ff8267bec5';
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: Object.assign({ 'content-type': 'application/json', 'cache-control': 'no-store' }, h) });
const err = (code, error, s = 400, extra = {}) => json(Object.assign({ ok: false, code, error }, extra), s);
const now = () => Date.now();
function same(a, b) { a = String(a || ''); b = String(b || ''); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }
function cookies(req) { const o = {}; for (const p of (req.headers.get('cookie') || '').split(';')) { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); } return o; }

export class Accounts {
  /** storage = Durable Object storage (get/put/delete/list); opts: { fetchCodes(): Promise<{hashes}>, now(): ms } for tests */
  constructor(storage, env = {}, opts = {}) { this.s = storage; this.env = env; this.opts = opts; this.rl = new Map(); this.codeList = null; this.codeAt = 0; }
  now() { return this.opts.now ? this.opts.now() : now(); }

  // ---------------- plumbing ----------------
  async secret() { if (this._sec) return this._sec; let s = await this.s.get('cfg:secret'); if (!s) { s = AC.randomId(40); await this.s.put('cfg:secret', s); } return (this._sec = s); }
  async ipKey(req) { const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'local'; return (await AC.sha256hex((await this.secret()) + '|ip|' + ip)).slice(0, 20); }
  limited(kind, key) { const [lim, win] = RATES[kind]; const k = kind + ':' + key; const t = this.now(); let r = this.rl.get(k); if (!r || t - r.t > win) { r = { t, n: 0 }; this.rl.set(k, r); } return r.n >= lim ? Math.ceil((r.t + win - t) / 1000) : 0; }
  hit(kind, key) { const [, win] = RATES[kind]; const k = kind + ':' + key; const t = this.now(); let r = this.rl.get(k); if (!r || t - r.t > win) { r = { t, n: 0 }; this.rl.set(k, r); } r.n++; if (this.rl.size > 20000) for (const [kk, v] of this.rl) { if (t - v.t > 3600e3) this.rl.delete(kk); } }
  clear(kind, key) { this.rl.delete(kind + ':' + key); }
  secure(u) { return u.protocol === 'https:'; }
  cookie(u, token, remember) { const base = `${COOKIE}=${token}; Path=/ww-account; HttpOnly; SameSite=Lax${this.secure(u) ? '; Secure' : ''}`; return remember ? base + '; Max-Age=' + (AC.REMEMBER_DAYS * 86400) : base; }
  clearCookie(u) { return `${COOKIE}=; Path=/ww-account; HttpOnly; SameSite=Lax${this.secure(u) ? '; Secure' : ''}; Max-Age=0`; }
  pub(a) { return { id: a.uid, username: a.name, email: a.email || '', created: a.created }; }
  async uidFor(login) { const l = AC.normLogin(login); if (!l) return null; return (await this.s.get((AC.isEmail(l) ? 'e:' : 'u:') + l)) || null; }
  async serverHash(key, ssalt) { return AC.hex(await AC.pbkdf2(AC.unb64(key), ssalt, AC.SERVER_ITER)); }
  keyOK(k) { if (typeof k !== 'string' || k.length !== 44) return false; try { return AC.unb64(k).length === 32; } catch (e) { return false; } }
  async newSession(a, remember, u) { const token = AC.randomId(40); const t = this.now(); const ses = { uid: a.uid, rem: !!remember, at: t, seen: t, exp: t + (remember ? AC.REMEMBER_DAYS * 86400e3 : AC.SHORT_HOURS * 3600e3), gen: a.gen || 0 };
    await this.s.put('s:' + await AC.sha256hex(token), ses); return { 'set-cookie': this.cookie(u, token, remember) }; }
  async session(req) { const tok = cookies(req)[COOKIE]; if (!tok || !/^[a-z0-9]{40}$/.test(tok)) return null; const k = 's:' + await AC.sha256hex(tok); const ses = await this.s.get(k); if (!ses) return null;
    const t = this.now(); if (t > ses.exp) { await this.s.delete(k); return null; } const a = await this.s.get('a:' + ses.uid); if (!a || (a.gen || 0) !== (ses.gen || 0)) { await this.s.delete(k); return null; }
    return { key: k, ses, a, tok }; }
  /** sliding expiry: a remembered session is pushed out to a full year again (written at most once a day); a short one gets 12 h idle */
  async touch(S, u) { const t = this.now(); const ses = S.ses; const day = 86400e3; let h = {};
    if (ses.rem) { if (t - ses.seen > day) { ses.seen = t; ses.exp = t + AC.REMEMBER_DAYS * day; await this.s.put(S.key, ses); h = { 'set-cookie': this.cookie(u, S.tok, true) }; } }
    else if (t - ses.seen > 15 * 60e3) { ses.seen = t; ses.exp = t + AC.SHORT_HOURS * 3600e3; await this.s.put(S.key, ses); }
    return h; }
  async body(req, max = 6 * 1024 * 1024) { const t = await req.text(); if (t.length > max) return null; try { const o = JSON.parse(t); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } }

  async handle(req, u) {
    const p = u.pathname.replace(/^\/ww-account/, '') || '/';
    if (p === '/health') return json({ ok: true, proto: AC.ACCT_PROTO });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
    if (req.method !== 'GET') { // CSRF guard: custom header (forms can't send it) + same-origin Origin when the browser sends one
      if (req.headers.get('x-ww-acct') !== '1') return err('forbidden', 'Missing header.', 403);
      const o = req.headers.get('origin'); if (o && o !== 'null') { try { if (new URL(o).host !== u.host) return err('forbidden', 'Wrong origin.', 403); } catch (e) { return err('forbidden', 'Wrong origin.', 403); } } }
    try {
      switch (p) {
        case '/prelogin': return await this.prelogin(req);
        case '/signup': return await this.signup(req, u);
        case '/signin': return await this.signin(req, u);
        case '/recover': return await this.recover(req, u);
        case '/owner': return await this.owner(req);
      }
      const S = await this.session(req);
      if (!S) return err('signedout', 'Please sign in.', 401, p === '/signout' ? {} : {});
      const h = await this.touch(S, u); const r = await this.authed(p, req, u, S); for (const [k, v] of Object.entries(h)) if (!r.headers.has(k)) r.headers.set(k, v); return r;
    } catch (e) { return err('server', 'Something went wrong. Try again.', 500); }
  }

  async authed(p, req, u, S) {
    const uid = S.a.uid; const write = req.method !== 'GET';
    if (write) { if (this.limited('writeAcct', uid)) return err('rate', 'Too many changes — slow down a little.', 429); this.hit('writeAcct', uid); }
    else { if (this.limited('readAcct', uid)) return err('rate', 'Too many requests — try again soon.', 429); this.hit('readAcct', uid); }
    switch (p) {
      case '/me': return json({ ok: true, user: this.pub(S.a), remember: !!S.ses.rem });
      case '/signout': { const b = (await this.body(req)) || {}; if (b.all) { S.a.gen = (S.a.gen || 0) + 1; await this.s.put('a:' + uid, S.a); } await this.s.delete(S.key); return json({ ok: true }, 200, { 'set-cookie': this.clearCookie(u) }); }
      case '/newcode': { const b = await this.body(req); if (!b || !this.keyOK(b.key)) return err('bad', 'Enter your password.');
        if (this.limited('recoverAcct', uid)) return err('rate', 'Too many tries. Wait a while and try again.', 429);
        if (!same(await this.serverHash(b.key, S.a.ssalt), S.a.hash)) { this.hit('recoverAcct', uid); return err('password', 'That password isn’t right.', 401); }
        const rc = AC.newRecoveryCode(); S.a.rhash = await AC.sha256hex(S.a.rsalt + '|' + AC.normRecovery(rc)); await this.s.put('a:' + uid, S.a); return json({ ok: true, recovery: rc }); }
      case '/sync': return json({ ok: true, user: this.pub(S.a), index: (await this.s.get('ix:' + uid)) || null, slots: await this.slotMetas(uid), claims: (await this.s.get('k:' + uid)) || {} });
      case '/save': return req.method === 'GET' ? this.getSave(uid, u.searchParams.get('slot')) : this.putSave(uid, await this.body(req));
      case '/index': { const b = await this.body(req, 64e3); const ix = b && b.index; if (!ix || !Array.isArray(ix.slots) || ix.slots.length > AC.MAX_SLOTS || !ix.slots.every(s => s && SLOT_RE.test(s.slot) && typeof s.name === 'string') || !SLOT_RE.test(ix.current || '')) return err('bad', 'Bad slot list.');
        const clean = { current: ix.current, slots: ix.slots.map(s => ({ slot: s.slot, name: String(s.name).slice(0, 40) })), at: this.now() }; await this.s.put('ix:' + uid, clean); return json({ ok: true }); }
      case '/delslot': { const b = await this.body(req, 4e3); if (!b || !SLOT_RE.test(b.slot || '')) return err('bad', 'Bad slot.'); const m = await this.s.get('sv:' + uid + ':' + b.slot); if (m) { for (let i = 0; i < m.n; i++) await this.s.delete('sd:' + uid + ':' + b.slot + ':' + i); await this.s.delete('sv:' + uid + ':' + b.slot); } return json({ ok: true }); }
      case '/redeem': return this.redeem(uid, await this.body(req, 4e3));
      case '/claims': return this.claimMany(uid, await this.body(req, 32e3));
      case '/delete': { const b = await this.body(req, 4e3); if (!b || !this.keyOK(b.key)) return err('bad', 'Enter your password.');
        if (this.limited('recoverAcct', uid)) return err('rate', 'Too many tries. Wait a while and try again.', 429);
        if (!same(await this.serverHash(b.key, S.a.ssalt), S.a.hash)) { this.hit('recoverAcct', uid); return err('password', 'That password isn’t right.', 401); }
        const ks = []; for (const pre of ['sv:' + uid + ':', 'sd:' + uid + ':']) for (const [k] of await this.s.list({ prefix: pre })) ks.push(k);
        const claims = (await this.s.get('k:' + uid)) || {}; for (const c of Object.values(claims)) if (c && c.hash && !c.owner) { const bd = await this.s.get('c:' + c.hash); if (bd && bd.uid === uid) ks.push('c:' + c.hash); } // a deleted account's codes can be redeemed again
        ks.push('ix:' + uid, 'k:' + uid, 'u:' + S.a.name.toLowerCase(), 'a:' + uid, S.key); if (S.a.email) ks.push('e:' + S.a.email.toLowerCase());
        for (const k of ks) await this.s.delete(k); return json({ ok: true }, 200, { 'set-cookie': this.clearCookie(u) }); }
      case '/forget': { const b = await this.body(req, 4e3); if (!b || !PACKS[b.pack]) return err('bad', 'Unknown pack.'); const k = (await this.s.get('k:' + uid)) || {}; delete k[b.pack]; await this.s.put('k:' + uid, k); return json({ ok: true, claims: k }); }
    }
    return err('notfound', 'Not found.', 404);
  }

  // ---------------- sign up / in / recovery ----------------
  async prelogin(req) { const ip = await this.ipKey(req); if (this.limited('preloginIp', ip)) return err('rate', 'Too many tries — wait a minute.', 429); this.hit('preloginIp', ip);
    const b = await this.body(req, 4e3); const l = b && AC.normLogin(b.login); if (!l || l.length > 254) return err('bad', 'Enter your username or email.');
    const uid = await this.uidFor(l); const a = uid && await this.s.get('a:' + uid);
    if (a) return json({ ok: true, csalt: a.csalt });
    return json({ ok: true, csalt: (await AC.sha256hex((await this.secret()) + '|fake|' + l)).slice(0, 32) }); } // unknown login: same-looking stable answer (no account probing)

  async signup(req, u) { const ip = await this.ipKey(req); const wait = this.limited('signupIp', ip); if (wait) return err('rate', 'Too many new accounts from this network. Try again later.', 429, { wait });
    const b = await this.body(req, 8e3); if (!b) return err('bad', 'Bad request.');
    const name = String(b.username || '').trim(); const bad = AC.checkUsername(name); if (bad) return err('username', bad);
    const email = String(b.email || '').trim(); const be = AC.checkEmail(email); if (be) return err('email', be);
    if (typeof b.csalt !== 'string' || !/^[a-z0-9]{32}$/.test(b.csalt) || !this.keyOK(b.key)) return err('bad', 'Bad request.');
    if (await this.s.get('u:' + name.toLowerCase())) return err('taken', 'That username is taken. Try another.', 409);
    if (email && await this.s.get('e:' + email.toLowerCase())) return err('emailtaken', 'That email already has an account. Sign in instead.', 409);
    this.hit('signupIp', ip);
    const uid = AC.randomId(16); const ssalt = AC.randomId(32); const rsalt = AC.randomId(16); const rc = AC.newRecoveryCode(); const t = this.now();
    const a = { uid, name, email, csalt: b.csalt, ssalt, hash: await this.serverHash(b.key, ssalt), rsalt, rhash: await AC.sha256hex(rsalt + '|' + AC.normRecovery(rc)), created: new Date(t).toISOString(), gen: 0 };
    if (await this.s.get('u:' + name.toLowerCase())) return err('taken', 'That username is taken. Try another.', 409); // (single-threaded object; re-check after the awaits anyway)
    await this.s.put('a:' + uid, a); await this.s.put('u:' + name.toLowerCase(), uid); if (email) await this.s.put('e:' + email.toLowerCase(), uid);
    const h = await this.newSession(a, b.remember !== false, u); return json({ ok: true, user: this.pub(a), recovery: rc }, 200, h); }

  async signin(req, u) { const ip = await this.ipKey(req); let wait = this.limited('signinIp', ip); if (wait) return err('rate', 'Too many sign-in attempts. Wait ' + Math.ceil(wait / 60) + ' min and try again.', 429, { wait });
    const b = await this.body(req, 4e3); if (!b || !this.keyOK(b.key)) return err('bad', 'Enter your username or email and password.');
    const uid = await this.uidFor(b.login); const acctKey = uid || ('x:' + AC.normLogin(b.login));
    wait = this.limited('signinAcct', acctKey); if (wait) return err('rate', 'Too many wrong passwords for this account. Wait ' + Math.ceil(wait / 60) + ' min, or reset it with your recovery code.', 429, { wait });
    const a = uid && await this.s.get('a:' + uid);
    const hash = await this.serverHash(b.key, a ? a.ssalt : 'no-such-account-salt'); // same work either way
    if (!a || !same(hash, a.hash)) { this.hit('signinIp', ip); this.hit('signinAcct', acctKey); return err('wrong', 'Wrong username/email or password.', 401); }
    this.clear('signinAcct', acctKey);
    const h = await this.newSession(a, b.remember !== false, u); return json({ ok: true, user: this.pub(a) }, 200, h); }

  async recover(req, u) { const ip = await this.ipKey(req); let wait = this.limited('recoverIp', ip); if (wait) return err('rate', 'Too many tries. Wait ' + Math.ceil(wait / 60) + ' min and try again.', 429, { wait });
    const b = await this.body(req, 4e3); if (!b || !this.keyOK(b.key) || typeof b.csalt !== 'string' || !/^[a-z0-9]{32}$/.test(b.csalt)) return err('bad', 'Bad request.');
    if (!AC.recoveryShapeOK(b.recovery)) { this.hit('recoverIp', ip); return err('wrongcode', 'That recovery code isn’t right. It looks like XXXXX-XXXXX-XXXXX-XXXXX.', 401); }
    const uid = await this.uidFor(b.login); const acctKey = uid || ('x:' + AC.normLogin(b.login));
    wait = this.limited('recoverAcct', acctKey); if (wait) return err('rate', 'Too many tries for this account. Wait ' + Math.ceil(wait / 60) + ' min.', 429, { wait });
    const a = uid && await this.s.get('a:' + uid);
    if (!a || !same(await AC.sha256hex(a.rsalt + '|' + AC.normRecovery(b.recovery)), a.rhash)) { this.hit('recoverIp', ip); this.hit('recoverAcct', acctKey); return err('wrongcode', 'That username/email and recovery code don’t match.', 401); }
    const rc = AC.newRecoveryCode(); a.csalt = b.csalt; a.ssalt = AC.randomId(32); a.hash = await this.serverHash(b.key, a.ssalt); a.rhash = await AC.sha256hex(a.rsalt + '|' + AC.normRecovery(rc)); a.gen = (a.gen || 0) + 1; a.pwAt = new Date(this.now()).toISOString();
    await this.s.put('a:' + uid, a); this.clear('signinAcct', uid); this.clear('recoverAcct', acctKey);
    const h = await this.newSession(a, b.remember !== false, u); return json({ ok: true, user: this.pub(a), recovery: rc }, 200, h); }

  async owner(req) { const ip = await this.ipKey(req); if (this.limited('ownerFail', ip)) return err('rate', 'Locked for 10 minutes.', 429);
    const b = await this.body(req, 4e3); if (!b || typeof b.code !== 'string' || !same(await AC.sha256hex('ww-cc-owner-v1|' + b.code), this.opts.ownerHash || OWNER_HASH)) { this.hit('ownerFail', ip); return err('forbidden', 'Wrong owner code.', 403); }
    const uid = await this.uidFor(b.login); const a = uid && await this.s.get('a:' + uid); if (!a) return json({ ok: true, found: false });
    if (b.op === 'newcode') { const rc = AC.newRecoveryCode(); a.rhash = await AC.sha256hex(a.rsalt + '|' + AC.normRecovery(rc)); await this.s.put('a:' + uid, a); return json({ ok: true, found: true, username: a.name, recovery: rc }); }
    return json({ ok: true, found: true, username: a.name, email: a.email || '', created: a.created }); }

  // ---------------- cloud saves ----------------
  async slotMetas(uid) { const out = {}; const m = await this.s.list({ prefix: 'sv:' + uid + ':' }); for (const [k, v] of m) out[k.split(':')[2]] = { ver: v.ver, updated: v.updated, size: v.size }; return out; }
  async getSave(uid, slot) { if (!SLOT_RE.test(slot || '')) return err('bad', 'Bad slot.'); const m = await this.s.get('sv:' + uid + ':' + slot); if (!m) return json({ ok: true, ver: 0, doc: null });
    let t = ''; for (let i = 0; i < m.n; i++) t += (await this.s.get('sd:' + uid + ':' + slot + ':' + i)) || ''; let doc = null; try { doc = JSON.parse(t); } catch (e) { }
    if (doc && doc.data) doc.data.dlc = this.dlcFromClaims((await this.s.get('k:' + uid)) || {}, doc.data.dlc); return json({ ok: true, ver: m.ver, doc }); }
  async putSave(uid, b) {
    if (!b || !SLOT_RE.test(b.slot || '') || !b.doc || typeof b.doc !== 'object' || b.doc.format !== 'ww27-save' || !b.doc.data || typeof b.doc.data !== 'object') return err('bad', 'Bad save.');
    const key = 'sv:' + uid + ':' + b.slot; const m = await this.s.get(key); const ver = m ? m.ver : 0;
    if ((b.base | 0) !== ver) { const cur = await this.getSave(uid, b.slot); const j = await cur.json(); return json({ ok: false, conflict: true, ver: j.ver, doc: j.doc }, 409); }
    const claims = (await this.s.get('k:' + uid)) || {}; const doc = b.doc; doc.slot = b.slot; doc.data.dlc = this.dlcFromClaims(claims, doc.data.dlc);
    const text = JSON.stringify(doc); if (text.length > AC.MAX_DOC) return err('toobig', 'This save is too big to back up (over 4.5 MB). Remove some uploaded pictures.', 413);
    const metas = await this.slotMetas(uid); const others = Object.entries(metas).filter(([s]) => s !== b.slot); if (!m && others.length >= AC.MAX_SLOTS) return err('slots', 'Too many save slots.', 400);
    if (others.reduce((n, [, x]) => n + (x.size || 0), 0) + text.length > AC.MAX_ACCOUNT_BYTES) return err('toobig', 'Your saves are over the 16 MB account limit.', 413);
    const n = Math.max(1, Math.ceil(text.length / CHUNK)); for (let i = 0; i < n; i++) await this.s.put('sd:' + uid + ':' + b.slot + ':' + i, text.slice(i * CHUNK, (i + 1) * CHUNK));
    if (m) for (let i = n; i < m.n; i++) await this.s.delete('sd:' + uid + ':' + b.slot + ':' + i);
    const meta = { ver: ver + 1, updated: String(doc.updated || new Date(this.now()).toISOString()).slice(0, 40), size: text.length, n, at: this.now() }; await this.s.put(key, meta);
    return json({ ok: true, ver: meta.ver, dlc: doc.data.dlc }); }
  /** the save's dlc section, rebuilt from what the account really owns (keeps the device's refund flag for paid codes) */
  dlcFromClaims(claims, have) { const o = {}; have = have && typeof have === 'object' ? have : {};
    for (const [pack, c] of Object.entries(claims)) { if (!PACKS[pack] || !c) continue;
      if (c.free) o[pack] = { code: 'FREE', free: true, at: c.at };
      else o[pack] = Object.assign({ code: c.code, hash: c.hash, at: c.at }, c.owner ? { owner: true } : { verified: true }, (have[pack] && have[pack].revoked && have[pack].hash === c.hash) ? { revoked: true } : {}); }
    return o; }

  // ---------------- purchases / claims ----------------
  async paidList() { const t = this.now(); if (this.codeList && t - this.codeAt < 60e3) return this.codeList;
    const get = this.opts.fetchCodes || (async () => { const r = await fetch(CODES_URL + '?t=' + t, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    const j = await get(); if (!j || !Array.isArray(j.hashes)) throw new Error('bad list'); this.codeList = new Set(j.hashes); this.codeAt = t; return this.codeList; }
  /** bind one item to the account; returns { ok, pack, claim? , code?, error? } (no storage write of k: here — callers batch it) */
  async bindOne(uid, claims, item) {
    if (item && item.free) { const P = PACKS[item.pack]; if (!P || !P.free) return { ok: false, pack: item.pack, code: 'invalid', error: 'That pack isn’t free.' };
      if (!released(P.id, this.now())) return { ok: false, pack: P.id, code: 'soon', error: P.name + ' is coming ' + P.releaseLabel + '.' };
      if (!claims[P.id]) claims[P.id] = { free: true, at: new Date(this.now()).toISOString() }; return { ok: true, pack: P.id, claim: claims[P.id] }; }
    const code = item && item.code; const P = packForCode(code); if (!P || !shapeOK(code, P.id)) return { ok: false, pack: item && item.pack, code: 'invalid', error: 'That isn’t an unlock code.' };
    const h = await codeHash(code); const pretty = prettyCode(code); const at = new Date(this.now()).toISOString();
    if ((P.ownerHashes || []).includes(h)) { claims[P.id] = { code: pretty, hash: h, at, owner: true }; return { ok: true, pack: P.id, claim: claims[P.id] }; } // owner test codes: any account, never exclusive
    if (P.free) return { ok: false, pack: P.id, code: 'invalid', error: P.name + ' is free — no code needed.' };
    const bound = await this.s.get('c:' + h);
    if (bound && bound.uid !== uid) return { ok: false, pack: P.id, code: 'taken', error: 'That code is already used on another WrestleWorld account. Each purchase unlocks one account.' };
    if (!bound) { let list; try { list = await this.paidList(); } catch (e) { return { ok: false, pack: P.id, code: 'offline', error: 'Couldn’t reach the store to check the code. Try again in a minute.' }; }
      if (!list.has(h)) return { ok: false, pack: P.id, code: 'notfound', error: 'Code not found. If you just paid, it can take up to 15 minutes to appear.' };
      await this.s.put('c:' + h, { uid, pack: P.id, at }); }
    claims[P.id] = { code: pretty, hash: h, at: (claims[P.id] && claims[P.id].hash === h && claims[P.id].at) || at }; return { ok: true, pack: P.id, claim: claims[P.id] }; }
  async redeem(uid, b) { if (this.limited('redeemAcct', uid)) return err('rate', 'Too many code tries. Wait a while and try again.', 429); this.hit('redeemAcct', uid);
    if (!b || typeof b.code !== 'string') return err('bad', 'Enter a code.'); const claims = (await this.s.get('k:' + uid)) || {};
    const r = await this.bindOne(uid, claims, { code: b.code }); if (!r.ok) return err(r.code, r.error, r.code === 'taken' ? 409 : 400, { pack: r.pack });
    await this.s.put('k:' + uid, claims); return json({ ok: true, pack: r.pack, claim: r.claim, claims }); }
  async claimMany(uid, b) { if (!b || !Array.isArray(b.items) || b.items.length > 12) return err('bad', 'Bad request.'); if (this.limited('redeemAcct', uid)) return err('rate', 'Too many code tries. Wait a while and try again.', 429); this.hit('redeemAcct', uid);
    const claims = (await this.s.get('k:' + uid)) || {}; const results = []; for (const it of b.items) results.push(await this.bindOne(uid, claims, it));
    await this.s.put('k:' + uid, claims); return json({ ok: true, results: results.map(r => ({ ok: r.ok, pack: r.pack, code: r.code, error: r.error })), claims }); }
}
