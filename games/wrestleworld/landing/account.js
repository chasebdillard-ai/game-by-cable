// WrestleWorld 2027 landing — accounts + DLC store before launch (owner, Chase 2026-12-30: "Let's allow people to create their accounts and
// purchase any DLC packs now, that way they're able to play as soon as launch happens").
// SAME accounts as the game: the game Worker's /ww-account/* server (online/accounts.js), the same session cookie (ww_sess, Path=/ww-account,
// "Keep me signed in" = 1 year) and the game's own password stretching (acct/account-core.js = src/net/account-core.js, copied at build). This page
// is on the same origin as the game, so whoever signs in here is already signed in when the game opens at /wrestleworld/ on launch day.
// It never loads game code. Buy buttons show for signed-in players only; codes are bound to the account server-side (/redeem); the free
// Total Nonstop Pack is claimed with /claims; Honor the Legacy is refused by the server before its release (and shown as "Free from …" here).
import * as AC from './acct/account-core.js';

const API = '/ww-account';
const LAST = 'ww27.acct.last'; // same key as the game (src/data/accounts.js): username prefill + which account was used on this device
const PENDING = 'ww27.buy.pending'; // { pack, user, at } — set when a Buy button is pressed; the purchase page reads it
const D = JSON.parse((document.getElementById('ww-acct-data') || {}).textContent || '{}');
const $ = id => document.getElementById(id);
const box = $('acct-box');
let me = null, claims = {}, busyRedeem = false;

const ls = { get(k, s = localStorage) { try { const v = s.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
  set(k, v, s = localStorage) { try { if (v == null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch (e) { } } };
async function api(path, body) {
  const m = body === undefined ? 'GET' : 'POST';
  try { const r = await fetch(API + path, { method: m, credentials: 'same-origin', cache: 'no-store', headers: m === 'GET' ? {} : { 'content-type': 'application/json', 'x-ww-acct': '1' }, body: m === 'GET' ? undefined : JSON.stringify(body) });
    let j = null; try { j = await r.json(); } catch (e) { } return { status: r.status, j }; }
  catch (e) { return { status: 0, j: null }; }
}
const errOf = (r, d) => (r.j && r.j.error) || (r.status ? d : 'Can’t reach WrestleWorld right now. Check your connection and try again.');
function remembered(u, remember) { // mirror of the game's remembered(): the game reads this for the username box / offline play
  const v = { id: u.id, username: u.username, remember: !!remember };
  if (remember) { ls.set(LAST, v); ls.set(LAST, null, sessionStorage); } else { ls.set(LAST, { username: u.username, remember: false }); ls.set(LAST, v, sessionStorage); } }

// ---------------- views ----------------
function view(v) { box.dataset.view = v; for (const [id, k] of [['acct-loading', 'loading'], ['acct-out', 'out'], ['acct-rc', 'rc'], ['acct-in', 'in'], ['acct-down', 'down']]) $(id).hidden = v !== k;
  const signed = v === 'in'; $('ready-out').hidden = signed; $('ready-in').hidden = !signed; $('acct-redeem').hidden = !signed;
  const nav = $('nav-acct'); if (nav) { nav.textContent = signed ? (me && me.username) || 'Account' : 'Create account'; nav.dataset.acctGo = signed ? '' : 'signup'; nav.classList.toggle('in', signed); }
  for (const e of document.querySelectorAll('[data-acct-name]')) e.textContent = me ? me.username : '';
  const du = document.querySelector('#acct-delete [name=username]'); if (du) du.value = me ? me.username : '';
  renderPacks(); }
function tab(t) { for (const id of ['signup', 'signin', 'forgot']) $('acct-' + id).hidden = id !== t;
  for (const b of document.querySelectorAll('[role=tab][data-acct-tab]')) b.setAttribute('aria-selected', String(b.dataset.acctTab === t || (t === 'forgot' && b.dataset.acctTab === 'signin'))); }
function msg(form, text, good) { const m = form.querySelector('.acct-msg'); if (m) { m.textContent = text || ''; m.classList.toggle('good', !!good); } }
function busy(form, on, label) { const b = form.querySelector('button[type=submit]'); if (!b) return; if (on) { b.dataset.t = b.textContent; b.textContent = label; } else if (b.dataset.t) b.textContent = b.dataset.t; b.disabled = on; for (const i of form.querySelectorAll('input')) i.readOnly = on; }
function go(which) { if (me) { $('account').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; } if (box.dataset.view === 'out') tab(which || 'signup');
  $('account').scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => { const f = $(which === 'signin' ? 'si-login' : 'su-user'); if (f && !f.closest('[hidden]')) try { f.focus({ preventScroll: true }); } catch (e) { } }, 450); }

// ---------------- packs ----------------
const released = (P, now = Date.now()) => !P.releaseAt || now >= Date.parse(P.releaseAt);
function onSale(P, now = Date.now()) { if (P.free || !P.checkout || P.sales === 'off') return false; if (P.sales === 'live') return true; const at = Date.parse(P.opens || ''); return !isNaN(at) && now >= at; }
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); } for (const c of kids) e.append(c); return e; };
function renderPacks() {
  for (const slot of document.querySelectorAll('[data-pack-act]')) {
    const id = slot.dataset.packAct; const P = (D.packs || {})[id]; if (!P) continue; const c = claims[id]; slot.textContent = ''; slot.closest('.pack').dataset.state = '';
    const set = st => { slot.closest('.pack').dataset.state = st; };
    if (me && c) { set('owned'); slot.append(el('span', { class: 'pack-status ok', text: P.free ? '✓ Claimed — on your account' : !released(P) ? '✓ Pre-ordered — unlocks ' + P.releaseLabel : '✓ Owned — on your account' }));
      if (c.code && !c.free) slot.append(el('span', { class: 'pack-code mono', text: c.code })); continue; }
    if (P.free) {
      if (!released(P)) { set('soon'); slot.append(el('button', { type: 'button', class: 'btn sm', disabled: true, 'data-claim': id, text: 'Free from ' + P.releaseLabel })); continue; }
      if (!me) { set('signin'); slot.append(el('a', { class: 'btn sm alt', href: '#account', 'data-acct-go': 'signup', text: 'Create account to claim' })); continue; }
      set('claim'); const b = el('button', { type: 'button', class: 'btn sm', 'data-claim': id, text: 'Claim free' }); b.addEventListener('click', () => claimFree(id, b, slot)); slot.append(b); continue; }
    if (!onSale(P)) { set('soon'); slot.append(el('span', { class: 'pack-status', text: 'Not on sale yet.' })); continue; }
    if (!me) { set('signin'); slot.append(el('a', { class: 'btn sm alt', href: '#account', 'data-acct-go': 'signup', text: 'Create account to buy' })); continue; }
    set('buy'); const label = (released(P) ? 'Buy' : 'Pre-order') + ' · ' + P.price;
    const a = el('a', { class: 'btn sm', href: P.checkout, rel: 'noopener', 'data-buy': id, text: label });
    a.addEventListener('click', () => ls.set(PENDING, { pack: id, user: me.username, at: new Date().toISOString() }));
    slot.append(a, el('span', { class: 'pack-status', text: 'Secure card checkout by Square. Afterwards your code is added to this account on the purchase page.' }));
  }
  for (const a of document.querySelectorAll('.packs [data-acct-go]')) a.onclick = e => { e.preventDefault(); go(a.dataset.acctGo); };
}
async function claimFree(id, b, slot) { b.disabled = true; b.textContent = 'Claiming…';
  const r = await api('/claims', { items: [{ pack: id, free: true }] }); const res = r.j && r.j.results && r.j.results[0];
  if (r.status === 200 && r.j.ok && res && res.ok) { claims = r.j.claims || claims; renderPacks(); return; }
  b.disabled = false; b.textContent = 'Claim free'; slot.append(el('span', { class: 'pack-status err', text: (res && res.error) || errOf(r, 'Couldn’t claim it. Try again.') })); }
async function loadClaims() { const r = await api('/sync'); if (r.status === 200 && r.j && r.j.ok) { claims = r.j.claims || {}; return true; } if (r.status === 401) { signedOutNow(); } return false; }

// ---------------- auth flows ----------------
async function start() {
  view('loading'); const h = await api('/health');
  if (!(h.status === 200 && h.j && h.j.ok)) { view('down'); return; }
  const r = await api('/me');
  if (r.status === 200 && r.j && r.j.ok) { me = r.j.user; await loadClaims(); view('in'); return; }
  if (r.status === 0) { view('down'); return; }
  signedOutNow();
}
function signedOutNow() { me = null; claims = {}; const last = ls.get(LAST) || ls.get(LAST, sessionStorage);
  if (last && last.username) { $('si-login').value = $('si-login').value || last.username; $('rc-login').value = $('rc-login').value || last.username; }
  view('out'); tab(last && last.username ? 'signin' : 'signup'); }
async function afterSignIn(u, remember, recovery) { me = u; remembered(u, remember); for (const f of ['su-pass', 'su-pass2', 'si-pass', 'rc-pass', 'rc-pass2']) $(f).value = '';
  await loadClaims();
  if (recovery) { $('rc-show').textContent = recovery; $('rc-saved').checked = false; $('rc-continue').disabled = true; view('rc'); $('rc-show').scrollIntoView({ block: 'center' }); }
  else view('in'); }

$('acct-signup').addEventListener('submit', async e => { e.preventDefault(); const f = e.currentTarget;
  const username = $('su-user').value.trim(), email = $('su-email').value.trim(), pw = $('su-pass').value, pw2 = $('su-pass2').value, remember = $('su-rem').checked;
  const bad = AC.checkUsername(username) || AC.checkEmail(email) || AC.checkPassword(pw, username) || (pw !== pw2 ? 'Passwords don’t match.' : null);
  if (bad) { msg(f, bad); return; }
  msg(f, ''); busy(f, true, 'Creating…');
  try { const csalt = AC.randomId(32); const key = await AC.clientKey(pw, csalt);
    const r = await api('/signup', { username, email, csalt, key, remember });
    if (r.status === 200 && r.j && r.j.ok) { busy(f, false); await afterSignIn(r.j.user, remember, r.j.recovery); return; }
    msg(f, errOf(r, 'Couldn’t create the account. Try again.')); }
  finally { busy(f, false); } });

$('acct-signin').addEventListener('submit', async e => { e.preventDefault(); const f = e.currentTarget;
  const login = $('si-login').value.trim(), pw = $('si-pass').value, remember = $('si-rem').checked;
  if (!login || !pw) { msg(f, 'Enter your username or email and password.'); return; }
  msg(f, ''); busy(f, true, 'Signing in…');
  try { const pre = await api('/prelogin', { login }); if (!(pre.status === 200 && pre.j && pre.j.csalt)) { msg(f, errOf(pre, 'Couldn’t sign in. Try again.')); return; }
    const r = await api('/signin', { login, key: await AC.clientKey(pw, pre.j.csalt), remember });
    if (r.status === 200 && r.j && r.j.ok) { busy(f, false); await afterSignIn(r.j.user, remember); return; }
    msg(f, errOf(r, 'Couldn’t sign in. Try again.')); }
  finally { busy(f, false); } });

$('acct-forgot').addEventListener('submit', async e => { e.preventDefault(); const f = e.currentTarget;
  const login = $('rc-login').value.trim(), code = $('rc-code').value, pw = $('rc-pass').value, pw2 = $('rc-pass2').value, remember = $('rc-rem').checked;
  if (!login) { msg(f, 'Enter your username or email.'); return; }
  if (!AC.recoveryShapeOK(code)) { msg(f, 'Recovery codes look like XXXXX-XXXXX-XXXXX-XXXXX.'); return; }
  const bad = AC.checkPassword(pw, login) || (pw !== pw2 ? 'Passwords don’t match.' : null); if (bad) { msg(f, bad); return; }
  msg(f, ''); busy(f, true, 'Saving…');
  try { const csalt = AC.randomId(32); const r = await api('/recover', { login, recovery: AC.normRecovery(code), csalt, key: await AC.clientKey(pw, csalt), remember });
    if (r.status === 200 && r.j && r.j.ok) { busy(f, false); $('rc-code').value = ''; await afterSignIn(r.j.user, remember, r.j.recovery); return; }
    msg(f, errOf(r, 'Couldn’t reset the password. Try again.')); }
  finally { busy(f, false); } });

$('rc-saved').addEventListener('change', () => { $('rc-continue').disabled = !$('rc-saved').checked; });
$('rc-copy').addEventListener('click', () => { const t = $('rc-show').textContent; const done = () => { $('rc-copy').textContent = 'Copied ✓'; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => selectCode()); else selectCode(); });
function selectCode() { const r = document.createRange(); r.selectNodeContents($('rc-show')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
$('rc-continue').addEventListener('click', () => { view('in'); $('account').scrollIntoView({ block: 'start' }); });

async function signOut(all) { await api('/signout', { all: !!all }); const last = ls.get(LAST) || ls.get(LAST, sessionStorage); ls.set(LAST, last ? { username: last.username, remember: false } : null); ls.set(LAST, null, sessionStorage); signedOutNow(); tab('signin'); }
$('acct-signout').addEventListener('click', () => signOut(false));
$('acct-signout-all').addEventListener('click', () => signOut(true));
$('acct-delete').addEventListener('submit', async e => { e.preventDefault(); const f = e.currentTarget; const pw = $('del-pass').value; if (!me) return;
  if (!pw) { msg(f, 'Enter your password to delete your account.'); return; }
  if (!confirm('Delete your WrestleWorld account? Your saves and packs on it are removed for good.')) return;
  busy(f, true, 'Deleting…');
  try { const pre = await api('/prelogin', { login: me.username }); if (!(pre.j && pre.j.csalt)) { msg(f, errOf(pre, 'Try again.')); return; }
    const r = await api('/delete', { key: await AC.clientKey(pw, pre.j.csalt) });
    if (r.status === 200 && r.j && r.j.ok) { $('del-pass').value = ''; ls.set(LAST, null); ls.set(LAST, null, sessionStorage); busy(f, false); signedOutNow(); return; }
    msg(f, errOf(r, 'Try again.')); }
  finally { busy(f, false); } });

$('acct-redeem').addEventListener('submit', async e => { e.preventDefault(); const f = e.currentTarget; if (busyRedeem) return; const code = $('rd-code').value.trim();
  if (!code) { msg(f, 'Enter your code.'); return; }
  busyRedeem = true; busy(f, true, 'Adding…');
  try { const r = await api('/redeem', { code });
    if (r.status === 200 && r.j && r.j.ok) { claims = r.j.claims || claims; $('rd-code').value = ''; const P = D.packs[r.j.pack] || { name: r.j.pack };
      msg(f, P.name + (released(P) ? ' is on your account ✓ — ready when the game opens.' : ' pre-ordered ✓ — it unlocks ' + P.releaseLabel + '.'), true); renderPacks(); }
    else if (r.status === 401) { signedOutNow(); }
    else msg(f, errOf(r, 'That code couldn’t be added. Try again.')); }
  finally { busyRedeem = false; busy(f, false); } });

for (const b of document.querySelectorAll('[data-acct-tab]')) b.addEventListener('click', () => { tab(b.dataset.acctTab); const first = $('acct-' + b.dataset.acctTab).querySelector('input:not([hidden])'); if (first && !first.value) try { first.focus({ preventScroll: true }); } catch (e) { } });
for (const a of document.querySelectorAll('[data-acct-go]')) a.addEventListener('click', e => { if (!a.dataset.acctGo) return; e.preventDefault(); go(a.dataset.acctGo); });
$('acct-retry').addEventListener('click', start);
// coming back to the tab (e.g. from Square checkout or the purchase page): refresh what the account owns
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && me) loadClaims().then(() => renderPacks()); });
window.__wwAcct = { state: () => ({ view: box.dataset.view, user: me, claims }), reload: start }; // tests
start();
