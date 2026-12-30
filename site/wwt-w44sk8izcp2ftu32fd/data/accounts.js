// WrestleWorld 2027 player accounts + cloud saves — the game side (owner, Chase 2026-12-30: "make it where you create an account to play,
// purchase, etc., so no matter what device they use or where, their progress, saves, purchases follow them").
// A SEPARATE WrestleWorld account (username or email + password), not the Cable site's login. Server: online/accounts.js at /ww-account/*.
//
// Flag: src/accounts.json "enabled". Off = the old local-only game (no sign-in screen, no network calls).
// On: main.js awaits gate() before anything reads the save. Signed in = the save lives under localStorage 'ww27.u.<account id>.'
// (one copy per account on the device, so two people sharing a tablet never mix saves) and syncs with the account:
//   - pull on start / when the app comes back to the front / every few minutes; push a slot a few seconds after it changes
//     (and when the app goes to the background). Server versions per slot; two devices changing the same slot = per-section
//     last-write-wins (SAVE.resolveConflict); DLC unlocks are always a union and the server is the authority on them.
//   - FIRST sign-in on a device that already has local progress (the old un-prefixed save): it is merged into the account
//     (SAVE.mergeProgress: bigger/newer progress, union of creations and unlocks), never wiped; the old copy stays on the device and is
//     marked as merged so it is never added to a second account.
//   - purchases: DLC.redeem asks the account to record the code first (a paid code binds to one account). Free claims and codes
//     already in a merged local save are sent with /claims; codes another account owns are taken off this save with a message.
// Dev / tests: on localhost without an account server (tools/serve.mjs) the game runs local-only, exactly as before.
import * as SAVE from './save.js';
import * as DLC from './dlc.js';
import * as AC from '../net/account-core.js';

export const API = '/ww-account';
const LAST = 'ww27.acct.last'; // { id, username, remember } of the account last signed in on this device (offline play + username prefill)
const LEGACY_MERGED = 'ww27.acct.legacyMergedTo';
const PUSH_DELAY = 6000, PUSH_GAP = 20000, PULL_EVERY = 180000;
let cfg = { enabled: false }; let state = { mode: 'off', user: null, offline: false }; let hooks = {}; let sync = null;
const LS = () => (typeof localStorage !== 'undefined' ? localStorage : null);
const lsGet = (k, s = LS()) => { try { const v = s && s.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const lsSet = (k, v, s = LS()) => { try { if (s) { if (v == null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } } catch (e) { } };
const sess = () => (typeof sessionStorage !== 'undefined' ? sessionStorage : null);

export async function loadConfig(url = './accounts.json') { try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) cfg = Object.assign({ enabled: false }, await r.json()); } catch (e) { } return cfg; }
export function setConfig(c) { cfg = Object.assign({ enabled: false }, c || {}); }
export const enabled = () => !!cfg.enabled;
export const user = () => state.user;
export const mode = () => state.mode; // 'off' (local only) | 'account' | 'offline' (signed in earlier, server unreachable now)
export function lastAccount() { return lsGet(LAST) || lsGet(LAST, sess()); }
export function setHooks(h) { hooks = Object.assign({}, hooks, h); } // { toast(msg), applied() } from main.js

/** one call to the account server: resolves { status, j } (status 0 = network error) */
export async function api(path, body, method) {
  const m = method || (body === undefined ? 'GET' : 'POST');
  try { const r = await fetch(API + path, { method: m, credentials: 'same-origin', cache: 'no-store', headers: m === 'GET' ? {} : { 'content-type': 'application/json', 'x-ww-acct': '1' }, body: m === 'GET' ? undefined : JSON.stringify(body || {}), keepalive: !!(body && body.__keep) });
    let j = null; try { j = await r.json(); } catch (e) { j = null; } return { status: r.status, j }; }
  catch (e) { return { status: 0, j: null }; }
}
const isLocalDev = () => typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/** decide how the game starts. Resolves { state: 'off' | 'signedin' | 'auth' | 'down', user?, offlineUser? } */
export async function check() {
  if (!cfg.enabled) { state.mode = 'off'; return { state: 'off' }; }
  const h = await api('/health');
  if (!(h.status === 200 && h.j && h.j.ok)) {
    if (isLocalDev() && h.status === 404) { state.mode = 'off'; return { state: 'off', dev: true }; } // tools/serve.mjs: no account server → local-only like before
    const last = lsGet(LAST); return { state: 'down', offlineUser: last && last.remember ? last : null };
  }
  const me = await api('/me');
  if (me.status === 200 && me.j && me.j.ok) return { state: 'signedin', user: me.j.user, remember: me.j.remember };
  if (me.status === 0) { const last = lsGet(LAST); return { state: 'down', offlineUser: last && last.remember ? last : null }; }
  return { state: 'auth', last: lastAccount() };
}

// ---------------- sign up / in / recovery ----------------
const fail = (r, dflt) => ({ ok: false, code: (r.j && r.j.code) || (r.status ? 'server' : 'offline'), error: (r.j && r.j.error) || (r.status ? dflt : 'Can’t reach WrestleWorld right now. Check your connection and try again.') });
export async function signUp({ username, email, password, remember = true }) {
  const bu = AC.checkUsername(username); if (bu) return { ok: false, code: 'username', error: bu };
  const be = AC.checkEmail(email); if (be) return { ok: false, code: 'email', error: be };
  const bp = AC.checkPassword(password, username); if (bp) return { ok: false, code: 'password', error: bp };
  const csalt = AC.randomId(32); const key = await AC.clientKey(password, csalt);
  const r = await api('/signup', { username: String(username).trim(), email: String(email || '').trim(), csalt, key, remember: !!remember });
  if (!(r.status === 200 && r.j && r.j.ok)) return fail(r, 'Couldn’t create the account. Try again.');
  remembered(r.j.user, remember); return { ok: true, user: r.j.user, recovery: r.j.recovery };
}
export async function signIn({ login, password, remember = true }) {
  if (!String(login || '').trim() || !password) return { ok: false, code: 'bad', error: 'Enter your username or email and password.' };
  const pre = await api('/prelogin', { login }); if (!(pre.status === 200 && pre.j && pre.j.csalt)) return fail(pre, 'Couldn’t sign in. Try again.');
  const key = await AC.clientKey(password, pre.j.csalt);
  const r = await api('/signin', { login, key, remember: !!remember }); if (!(r.status === 200 && r.j && r.j.ok)) return fail(r, 'Couldn’t sign in. Try again.');
  remembered(r.j.user, remember); return { ok: true, user: r.j.user };
}
export async function recover({ login, recovery, password, remember = true }) {
  if (!String(login || '').trim()) return { ok: false, code: 'bad', error: 'Enter your username or email.' };
  if (!AC.recoveryShapeOK(recovery)) return { ok: false, code: 'wrongcode', error: 'Recovery codes look like XXXXX-XXXXX-XXXXX-XXXXX.' };
  const bp = AC.checkPassword(password, login); if (bp) return { ok: false, code: 'password', error: bp };
  const csalt = AC.randomId(32); const key = await AC.clientKey(password, csalt);
  const r = await api('/recover', { login, recovery: AC.normRecovery(recovery), csalt, key, remember: !!remember }); if (!(r.status === 200 && r.j && r.j.ok)) return fail(r, 'Couldn’t reset the password. Try again.');
  remembered(r.j.user, remember); return { ok: true, user: r.j.user, recovery: r.j.recovery };
}
export async function newRecoveryCode(password) { const u = state.user; if (!u) return { ok: false, error: 'Not signed in.' };
  const pre = await api('/prelogin', { login: u.username }); if (!(pre.j && pre.j.csalt)) return fail(pre, 'Try again.');
  const r = await api('/newcode', { key: await AC.clientKey(password, pre.j.csalt) }); if (!(r.status === 200 && r.j && r.j.ok)) return fail(r, 'Try again.'); return { ok: true, recovery: r.j.recovery }; }
/** delete the account (needs the password): every save and unlock on the server is removed; this device's copy is removed too */
export async function deleteAccount(password) { const u = state.user; if (!u) return { ok: false, error: 'Not signed in.' };
  const pre = await api('/prelogin', { login: u.username }); if (!(pre.j && pre.j.csalt)) return fail(pre, 'Try again.');
  const r = await api('/delete', { key: await AC.clientKey(password, pre.j.csalt) }); if (!(r.status === 200 && r.j && r.j.ok)) return fail(r, 'Try again.');
  if (sync) { sync.stop(); sync.dropLocalCopy(); } sync = null; lsSet(LAST, null); lsSet(LAST, null, sess()); DLC.setAccountHooks(null, null); state = { mode: 'account', user: null, offline: false }; return { ok: true }; }
function remembered(u, remember) { const v = { id: u.id, username: u.username, remember: !!remember }; if (remember) { lsSet(LAST, v); lsSet(LAST, null, sess()); } else { lsSet(LAST, { username: u.username, remember: false }); lsSet(LAST, v, sess()); } }

/** sign out: send what is not backed up yet, end the session, and remove this account's copy from the device once it is safely in the cloud.
 *  Resolves { ok, unsynced } — unsynced = true when changes couldn't be sent (the caller asks before going on with force). */
export async function signOut({ all = false, force = false } = {}) {
  if (sync && !force) { const ok = await sync.flush(); if (!ok) return { ok: false, unsynced: true }; }
  await api('/signout', { all });
  const u = state.user; if (u && sync && (force ? false : true)) sync.dropLocalCopy();
  if (sync) sync.stop(); sync = null; const last = lastAccount(); lsSet(LAST, last ? { username: last.username, remember: false } : null); lsSet(LAST, null, sess());
  DLC.setAccountHooks(null, null); state = { mode: cfg.enabled ? 'account' : 'off', user: null, offline: false }; return { ok: true };
}

// ---------------- after sign-in: the account's save on this device + sync ----------------
/** call once signed in (or for offline play with the last account). Initialises SAVE with the account's local copy and syncs. Resolves { merged, removed } */
export async function begin(u, { offline = false } = {}) {
  state = { mode: offline ? 'offline' : 'account', user: u, offline };
  sync = new Sync(u); const out = await sync.start(offline);
  DLC.setAccountHooks(code => sync.redeem(code), pack => sync.forget(pack));
  return out;
}
export function status() { return sync ? sync.status() : { mode: state.mode }; }
export async function syncNow() { return sync ? sync.syncNow() : false; }

class Sync {
  constructor(u) { this.u = u; this.prefix = 'ww27.u.' + u.id + '.'; this.store = SAVE.prefixStore(this.prefix); this.backend = new SAVE.LocalBackend(this.store); this.stKey = 'sync';
    this.st = lsGet(this.stKey, this.store) || { slots: {}, ixAt: 0, ixSent: '' }; this.timer = 0; this.lastPush = 0; this.lastPull = 0; this.busy = null; this.offline = false; this.err = ''; this.unsubs = []; }
  save() { lsSet(this.stKey, this.st, this.store); }
  sl(slot) { return this.st.slots[slot] || (this.st.slots[slot] = { ver: 0, dirty: false }); }
  status() { const dirty = Object.values(this.st.slots).some(s => s.dirty) || this.ixDirty(); return { mode: state.mode, user: this.u, dirty, lastSync: this.st.lastSync || null, error: this.err, offline: this.offline }; }
  toast(m, ms) { if (hooks.toast) try { hooks.toast(m, ms); } catch (e) { } }

  async start(offline) {
    const fresh = !this.backend.index(); let merged = false, remote = null;
    if (!offline) { const r = await api('/sync'); if (r.status === 200 && r.j && r.j.ok) remote = r.j; else { this.offline = true; this.err = 'offline'; } } else this.offline = true;
    if (fresh && remote) { // first time this account is used on this device: download it
      for (const [slot, m] of Object.entries(remote.slots || {})) { const g = await api('/save?slot=' + encodeURIComponent(slot)); if (g.j && g.j.ok && g.j.doc) { const d = SAVE.migrate(g.j.doc); if (d) { d.slot = slot; this.backend.store(slot, d); this.sl(slot).ver = g.j.ver; } } }
      const slots = Object.keys(remote.slots || {}).sort();
      let ix = remote.index && remote.index.slots && remote.index.slots.filter(s => slots.includes(s.slot)); if (ix && ix.length) { this.backend.setIndex({ current: slots.includes(remote.index.current) ? remote.index.current : ix[0].slot, slots: ix }); this.st.ixAt = remote.index.at || 0; }
      else if (slots.length) this.backend.setIndex({ current: slots[0], slots: slots.map(s => ({ slot: s, name: (this.backend.load(s) || {}).name || s })) });
    }
    if (fresh) merged = this.mergeLegacy();
    SAVE.initSave(this.backend); // creates the default slot when the account is empty
    this.unsubs.push(SAVE.onChange((doc, sections, meta) => { if (meta && meta.remote) return; this.sl(doc.slot).dirty = true; this.save(); this.schedule(); }));
    this.unsubs.push(SAVE.onIndexChange(() => this.schedule()));
    if (typeof document !== 'undefined') { this.onVis = () => { if (document.visibilityState === 'hidden') this.flush(); else if (Date.now() - this.lastPull > 60000) this.syncNow(); }; document.addEventListener('visibilitychange', this.onVis); }
    if (typeof window !== 'undefined') { this.onOnline = () => this.syncNow(); window.addEventListener('online', this.onOnline); this.onHide = () => this.flush(); window.addEventListener('pagehide', this.onHide); }
    this.pullTimer = setInterval(() => { if (typeof document === 'undefined' || document.visibilityState !== 'hidden') this.syncNow(); }, PULL_EVERY);
    let removed = [];
    if (remote) { removed = await this.reconcile(remote.claims || {}); if (!fresh) await this.pull(remote); await this.push(); this.st.lastSync = new Date().toISOString(); this.lastPull = Date.now(); this.save(); }
    if (merged) this.toast('Your progress on this device was added to your account ✓', 3600);
    return { merged, removed, fresh };
  }
  stop() { clearTimeout(this.timer); clearInterval(this.pullTimer); for (const f of this.unsubs) f(); if (this.onVis) document.removeEventListener('visibilitychange', this.onVis); if (this.onOnline) { window.removeEventListener('online', this.onOnline); window.removeEventListener('pagehide', this.onHide); } }
  /** the progress saved on this device before accounts (un-prefixed keys) joins the FIRST account signed in here */
  mergeLegacy() { const ls = LS(); if (!ls || lsGet(LEGACY_MERGED)) return false; const old = new SAVE.LocalBackend(ls); const oix = old.index();
    let docs = []; if (oix && Array.isArray(oix.slots)) docs = oix.slots.map(s => [s, SAVE.migrate(old.load(s.slot))]).filter(([, d]) => d && SAVE.hasProgress(d));
    if (!docs.length) return false;
    let ix = this.backend.index() || { current: 'slot1', slots: [] };
    for (const [s, d] of docs) { const mine = SAVE.migrate(this.backend.load(s.slot)); const out = mine ? SAVE.mergeProgress(mine, d) : Object.assign(d, { rev: (d.rev || 0) + 1 }); out.slot = s.slot; if (!mine) out.name = s.name || out.name;
      this.backend.store(s.slot, out); this.sl(s.slot).dirty = true; if (!ix.slots.some(x => x.slot === s.slot)) ix.slots.push({ slot: s.slot, name: s.name || out.name }); }
    if (!ix.slots.some(x => x.slot === ix.current)) ix.current = ix.slots[0].slot; if (oix && ix.slots.some(x => x.slot === oix.current) && !this.st.ixAt) ix.current = oix.current;
    this.backend.setIndex(ix); lsSet(LEGACY_MERGED, { id: this.u.id, at: new Date().toISOString() }); this.save(); return true; }
  ixDirty() { const ix = this.backend.index(); return !!ix && JSON.stringify({ c: ix.current, s: ix.slots }) !== this.st.ixSent; }
  schedule() { clearTimeout(this.timer); if (state.mode !== 'account' && !this.offline) return; const wait = Math.max(PUSH_DELAY, PUSH_GAP - (Date.now() - this.lastPush)); this.timer = setTimeout(() => this.syncNow(true), wait); }

  /** unlock codes in the save that the account doesn't have yet (free claims, a merged local save) → /claims; refused ones are removed with a message */
  async reconcile(claims) { const d = SAVE.get('dlc', {}) || {}; const items = [];
    for (const [pack, e] of Object.entries(d)) { if (!e || !e.code || !DLC.PACKS[pack]) continue; const c = claims[pack];
      if (e.free) { if (!c || !c.free) items.push({ pack, free: true }); } else if (!c || c.hash !== e.hash) items.push({ pack, code: e.code }); }
    let removed = [];
    if (items.length) { const r = await api('/claims', { items }); if (r.status === 200 && r.j && r.j.ok) { claims = r.j.claims || claims; removed = (r.j.results || []).filter(x => !x.ok && ['taken', 'invalid', 'soon'].includes(x.code)); } }
    for (const x of removed) SAVE.forgetDlc(x.pack);
    // unlocks the account owns that this device doesn't know yet (redeemed on another device) → into every slot here, right away
    const add = {}; for (const [pack, c] of Object.entries(claims || {})) { if (!c || !DLC.PACKS[pack] || removed.some(x => x.pack === pack)) continue; add[pack] = c.free ? { code: 'FREE', free: true, at: c.at } : Object.assign({ code: c.code, hash: c.hash, at: c.at }, c.owner ? { owner: true } : { verified: true }); }
    let gained = false; for (const s of SAVE.readIndex().slots) { const d = SAVE.readSlot(s.slot); if (!d) continue; const have = d.data.dlc || {}; const nd = Object.assign({}, have); for (const [k, v] of Object.entries(add)) if (!(have[k] && have[k].code)) nd[k] = v; /* never touches an entry the device has (keeps a refund's revoked flag) */ if (JSON.stringify(nd) !== JSON.stringify(d.data.dlc || {})) { d.data.dlc = nd; SAVE.writeSlotRemote(s.slot, d); gained = true; } }
    for (const x of removed) this.toast((DLC.PACKS[x.pack] ? DLC.PACKS[x.pack].name + ': ' : '') + (x.error || 'code removed'), 5200);
    if ((removed.length || gained) && hooks.applied) hooks.applied({ dlc: true }); return removed; }
  /** newer copies from the cloud replace ours; when both changed, per-section newer wins */
  async pull(remote) { let applied = false; const cur = SAVE.current().slot;
    for (const [slot, m] of Object.entries(remote.slots || {})) { const l = this.sl(slot); if (m.ver <= l.ver) continue; const g = await api('/save?slot=' + encodeURIComponent(slot)); if (!(g.j && g.j.ok && g.j.doc)) continue;
      if (l.dirty) { const mine = SAVE.readSlot(slot); const res = SAVE.resolveConflict(mine, g.j.doc); SAVE.writeSlotRemote(slot, res); l.dirty = true; } else { SAVE.writeSlotRemote(slot, g.j.doc); l.dirty = false; }
      l.ver = g.j.ver; if (slot === cur) applied = true; }
    const rix = remote.index; const lix = SAVE.readIndex();
    if (rix && Array.isArray(rix.slots) && (rix.at || 0) > (this.st.ixAt || 0)) { const known = new Set(Object.keys(remote.slots || {}));
      const slots = rix.slots.filter(s => known.has(s.slot) || lix.slots.some(x => x.slot === s.slot)); for (const s of lix.slots) if (!slots.some(x => x.slot === s.slot) && (this.sl(s.slot).dirty || !known.has(s.slot))) slots.push(s);
      if (slots.length) { const before = SAVE.current().slot; SAVE.writeIndexRemote({ current: rix.current, slots }); if (SAVE.current().slot !== before) applied = true; this.st.ixSent = JSON.stringify({ c: SAVE.readIndex().current, s: SAVE.readIndex().slots }); } this.st.ixAt = rix.at || 0; }
    for (const s of SAVE.readIndex().slots) if (!(remote.slots || {})[s.slot] && this.sl(s.slot).ver === 0) this.sl(s.slot).dirty = true; // never uploaded yet
    this.save(); if (applied && hooks.applied) hooks.applied({ save: true }); return applied; }
  async push() { const ix = SAVE.readIndex(); let ok = true;
    for (const s of ix.slots) { const l = this.sl(s.slot); if (!l.dirty) continue; let doc = SAVE.readSlot(s.slot); if (!doc) continue; const rev = doc.rev;
      for (let tries = 0; tries < 3; tries++) {
        const r = await api('/save', { slot: s.slot, base: l.ver, doc });
        if (r.status === 200 && r.j && r.j.ok) { l.ver = r.j.ver; const now = SAVE.readSlot(s.slot); if (now && now.rev === rev) l.dirty = false;
          if (r.j.dlc && now && JSON.stringify(r.j.dlc) !== JSON.stringify(now.data.dlc || {})) { now.data.dlc = r.j.dlc; SAVE.writeSlotRemote(s.slot, now); if (hooks.applied) hooks.applied({ dlc: true }); } break; }
        if (r.status === 409 && r.j && r.j.conflict) { const res = SAVE.resolveConflict(doc, r.j.doc); SAVE.writeSlotRemote(s.slot, res); l.ver = r.j.ver; doc = res; if (s.slot === SAVE.current().slot && hooks.applied) hooks.applied({ save: true }); continue; }
        ok = false; this.err = r.status ? ((r.j && r.j.error) || 'error') : 'offline'; this.offline = !r.status; break; }
      if (!ok) break; }
    if (ok && this.ixDirty()) { const cur = SAVE.readIndex(); const r = await api('/index', { index: { current: cur.current, slots: cur.slots } }); if (r.status === 200) { this.st.ixSent = JSON.stringify({ c: cur.current, s: cur.slots }); this.st.ixAt = Date.now(); } else ok = false; }
    if (ok) { const have = new Set(ix.slots.map(s => s.slot)); for (const slot of Object.keys(this.st.slots)) if (!have.has(slot)) { const r = await api('/delslot', { slot }); if (r.status === 200) delete this.st.slots[slot]; } }
    if (ok) { this.err = ''; this.offline = false; this.st.lastSync = new Date().toISOString(); }
    this.lastPush = Date.now(); this.save(); return ok; }
  /** pull + push now (one at a time) */
  syncNow(pushOnly) { if (this.busy) return this.busy.then(() => this.syncNow(pushOnly)); const run = async () => {
      if (!pushOnly || this.offline) { const r = await api('/sync'); if (r.status === 401) { this.err = 'signedout'; if (hooks.signedOut) hooks.signedOut(); return false; }
        if (!(r.status === 200 && r.j && r.j.ok)) { this.offline = !r.status; this.err = r.status ? 'error' : 'offline'; return false; }
        if (state.mode === 'offline') state.mode = 'account'; await this.reconcile(r.j.claims || {}); await this.pull(r.j); this.lastPull = Date.now(); }
      return this.push(); };
    this.busy = run().finally(() => { this.busy = null; }); return this.busy; }
  /** send everything now; true when nothing is left unsent */
  async flush() { clearTimeout(this.timer); const dirty = Object.values(this.st.slots).some(s => s.dirty) || this.ixDirty(); if (!dirty) return true; if (this.busy) await this.busy; return this.push(); }
  async redeem(code) { const r = await api('/redeem', { code }); if (r.status === 200 && r.j && r.j.ok) return { ok: true, pack: r.j.pack }; if (r.status === 0) return null; return { ok: false, code: r.j && r.j.code, error: r.j && r.j.error }; }
  forget(pack) { api('/forget', { pack }); }
  dropLocalCopy() { const ls = LS(); if (!ls) return; const ks = []; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith(this.prefix)) ks.push(k); } for (const k of ks) ls.removeItem(k); }
}
