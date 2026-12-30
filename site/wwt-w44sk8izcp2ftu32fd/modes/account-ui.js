// WrestleWorld 2027 accounts — the screens (sign in, create account, recovery code, forgot password, can't-reach-server) and the
// Options → ACCOUNT panel. Plain HTML forms with real submit + autocomplete="username" / "current-password" / "new-password" so
// iCloud Keychain, Google Password Manager, 1Password etc. offer to save and fill the login. Logic lives in src/data/accounts.js.
import { el } from '../engine/util.js';
import * as ACCT from '../data/accounts.js';
import * as AC from '../net/account-core.js';

const overlay = () => { let o = document.getElementById('acct'); if (!o) { o = el('div', { id: 'acct', class: 'acct', role: 'dialog', 'aria-modal': 'true' }); document.body.append(o);
  o.addEventListener('keydown', e => e.stopPropagation()); o.addEventListener('keyup', e => e.stopPropagation()); } return o; }
const close = () => { const o = document.getElementById('acct'); if (o) o.remove(); };
const logo = () => el('picture', { class: 'acct-logo' }, el('source', { srcset: './assets/wrestleworld-logo-sm.webp', type: 'image/webp' }), el('img', { src: './assets/wrestleworld-logo-sm.png', alt: 'WrestleWorld 2027 — a GAME by Cable original', draggable: 'false' }));
const field = (label, attrs, extra) => { const id = attrs.id; return el('label', { class: 'acct-field', for: id }, el('span', {}, label), el('input', Object.assign({ autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' }, attrs)), extra || null); };
const pwField = (label, attrs) => { const inp = el('input', Object.assign({ type: 'password', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' }, attrs));
  const t = el('button', { type: 'button', class: 'acct-eye', 'aria-label': 'Show password', onclick: () => { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; t.textContent = show ? 'HIDE' : 'SHOW'; } }, 'SHOW');
  return el('label', { class: 'acct-field', for: attrs.id }, el('span', {}, label), el('div', { class: 'acct-pw' }, inp, t)); };
const remember = id => el('label', { class: 'acct-check', for: id }, el('input', { type: 'checkbox', id, name: 'remember', checked: true }), el('span', {}, 'Keep me signed in'));
const msg = () => { const m = el('p', { class: 'acct-msg', role: 'alert', 'aria-live': 'polite' }); setTimeout(() => { const f = m.closest('form'); if (f) f.addEventListener('input', () => { m.textContent = ''; }); }, 0); return m; };
const privacyLink = () => el('a', { class: 'acct-link', href: './privacy/', target: '_blank', rel: 'noopener' }, 'What we store');
function busy(form, on, label) { const b = form.querySelector('button[type=submit]'); if (!b) return; if (on) { b.dataset.t = b.textContent; b.textContent = label; } else if (b.dataset.t) b.textContent = b.dataset.t; b.disabled = on; for (const i of form.querySelectorAll('input')) i.readOnly = on; }
async function storeCredential(login, password) { try { if (window.PasswordCredential && navigator.credentials && navigator.credentials.store) await navigator.credentials.store(new window.PasswordCredential({ id: login, password, name: login })); } catch (e) { } }

/** the screens shown before the game starts. Resolves with { user, recovery? , offline? } once signed in */
export function authScreens(start = {}) { return new Promise(resolve => {
  const o = overlay(); const last = start.last || ACCT.lastAccount() || {};
  const done = r => { resolve(r); };
  const frame = (tab, ...kids) => { o.innerHTML = ''; o.className = 'acct'; o.append(el('div', { class: 'acct-card' },
    el('div', { class: 'acct-side' }, logo(), el('p', { class: 'acct-tag' }, 'Sign in to play. Your progress, saves and DLC follow you to every device.'),
      tab ? el('div', { class: 'acct-tabs', role: 'tablist' }, el('button', { type: 'button', role: 'tab', class: tab === 'in' ? 'on' : '', 'aria-selected': String(tab === 'in'), onclick: () => signIn() }, 'SIGN IN'), el('button', { type: 'button', role: 'tab', class: tab === 'up' ? 'on' : '', 'aria-selected': String(tab === 'up'), onclick: () => signUp() }, 'CREATE ACCOUNT')) : null,
      el('p', { class: 'acct-small' }, privacyLink())),
    el('div', { class: 'acct-main' }, ...kids))); };

  function signIn(prefill) { const m = msg();
    const f = el('form', { id: 'acct-signin', class: 'acct-form', method: 'post', action: '#', autocomplete: 'on', novalidate: true },
      el('h2', {}, 'SIGN IN'),
      field('Username or email', { id: 'si-login', name: 'username', type: 'text', autocomplete: 'username', required: true, maxlength: 254, value: prefill || last.username || '', inputmode: 'email' }),
      pwField('Password', { id: 'si-pass', name: 'password', autocomplete: 'current-password', required: true, maxlength: AC.PW_MAX }),
      remember('si-rem'), m,
      el('button', { type: 'submit', class: 'acct-go' }, 'SIGN IN'),
      el('div', { class: 'acct-row' }, el('button', { type: 'button', class: 'acct-link', onclick: () => forgot(f.querySelector('#si-login').value) }, 'Forgot password?'), el('button', { type: 'button', class: 'acct-link', onclick: () => signUp() }, 'New here? Create an account')));
    f.addEventListener('submit', async e => { e.preventDefault(); const login = f.querySelector('#si-login').value.trim(), password = f.querySelector('#si-pass').value, rem = f.querySelector('#si-rem').checked;
      m.textContent = ''; busy(f, true, 'SIGNING IN…'); const r = await ACCT.signIn({ login, password, remember: rem }); busy(f, false);
      if (!r.ok) { m.textContent = r.error; (r.code === 'wrong' ? f.querySelector('#si-pass') : f.querySelector('#si-login')).focus(); return; }
      await storeCredential(login, password); done({ user: r.user }); });
    frame('in', f); setTimeout(() => (f.querySelector('#si-login').value ? f.querySelector('#si-pass') : f.querySelector('#si-login')).focus({ preventScroll: true }), 30); }

  function signUp() { const m = msg();
    const f = el('form', { id: 'acct-signup', class: 'acct-form', method: 'post', action: '#', autocomplete: 'on', novalidate: true },
      el('h2', {}, 'CREATE ACCOUNT'),
      el('div', { class: 'acct-grid' },
        field('Username', { id: 'su-user', name: 'username', type: 'text', autocomplete: 'username', required: true, minlength: 3, maxlength: 20, placeholder: '3–20 letters or numbers' }),
        field('Email (optional)', { id: 'su-email', name: 'email', type: 'email', autocomplete: 'email', maxlength: 254, placeholder: 'You can sign in with it too' }),
        pwField('Password', { id: 'su-pass', name: 'new-password', autocomplete: 'new-password', required: true, minlength: AC.PW_MIN, maxlength: AC.PW_MAX, placeholder: 'At least ' + AC.PW_MIN + ' characters' }),
        pwField('Confirm password', { id: 'su-pass2', name: 'confirm-password', autocomplete: 'new-password', required: true, maxlength: AC.PW_MAX })),
      remember('su-rem'), m,
      el('button', { type: 'submit', class: 'acct-go' }, 'CREATE ACCOUNT'),
      el('p', { class: 'acct-small' }, 'No email is sent. You’ll get a one-time recovery code to reset your password if you forget it. ', privacyLink(), '.'),
      el('div', { class: 'acct-row' }, el('button', { type: 'button', class: 'acct-link', onclick: () => signIn() }, 'Have an account? Sign in')));
    f.addEventListener('submit', async e => { e.preventDefault(); const username = f.querySelector('#su-user').value.trim(), email = f.querySelector('#su-email').value.trim(), password = f.querySelector('#su-pass').value, p2 = f.querySelector('#su-pass2').value, rem = f.querySelector('#su-rem').checked;
      m.textContent = ''; const bu = AC.checkUsername(username) || AC.checkEmail(email) || AC.checkPassword(password, username); if (bu) { m.textContent = bu; return; }
      if (password !== p2) { m.textContent = 'The two passwords don’t match.'; f.querySelector('#su-pass2').focus(); return; }
      busy(f, true, 'CREATING…'); const r = await ACCT.signUp({ username, email, password, remember: rem }); busy(f, false);
      if (!r.ok) { m.textContent = r.error; return; }
      await storeCredential(username, password); recoveryScreen(r.recovery, () => done({ user: r.user, recovery: r.recovery, created: true }), true); });
    frame('up', f); setTimeout(() => f.querySelector('#su-user').focus({ preventScroll: true }), 30); }

  function forgot(prefill) { const m = msg();
    const f = el('form', { id: 'acct-forgot', class: 'acct-form', method: 'post', action: '#', autocomplete: 'on', novalidate: true },
      el('h2', {}, 'RESET PASSWORD'), el('p', { class: 'acct-small' }, 'Use the recovery code you saved when you made your account.'),
      el('div', { class: 'acct-grid' },
        field('Username or email', { id: 'rc-login', name: 'username', type: 'text', autocomplete: 'username', required: true, maxlength: 254, value: prefill || last.username || '' }),
        field('Recovery code', { id: 'rc-code', name: 'recovery-code', type: 'text', autocomplete: 'off', required: true, maxlength: 32, placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX', class: 'acct-mono' }),
        pwField('New password', { id: 'rc-pass', name: 'new-password', autocomplete: 'new-password', required: true, minlength: AC.PW_MIN, maxlength: AC.PW_MAX, placeholder: 'At least ' + AC.PW_MIN + ' characters' }),
        pwField('Confirm new password', { id: 'rc-pass2', name: 'confirm-password', autocomplete: 'new-password', required: true, maxlength: AC.PW_MAX })),
      remember('rc-rem'), m,
      el('button', { type: 'submit', class: 'acct-go' }, 'RESET PASSWORD'),
      el('div', { class: 'acct-row' }, el('button', { type: 'button', class: 'acct-link', onclick: () => signIn() }, 'Back to sign in')),
      el('p', { class: 'acct-small' }, 'Lost your recovery code too? Email officialcable@protonmail.com with your username (from the email on your account, if you added one).'));
    f.addEventListener('submit', async e => { e.preventDefault(); const login = f.querySelector('#rc-login').value.trim(), recovery = f.querySelector('#rc-code').value, password = f.querySelector('#rc-pass').value, p2 = f.querySelector('#rc-pass2').value, rem = f.querySelector('#rc-rem').checked;
      m.textContent = ''; if (password !== p2) { m.textContent = 'The two passwords don’t match.'; return; }
      busy(f, true, 'RESETTING…'); const r = await ACCT.recover({ login, recovery, password, remember: rem }); busy(f, false);
      if (!r.ok) { m.textContent = r.error; return; }
      await storeCredential(r.user.username, password); recoveryScreen(r.recovery, () => done({ user: r.user, recovery: r.recovery }), false, 'Password changed. Other devices were signed out. Here is your NEW recovery code — the old one no longer works.'); });
    frame(null, f); setTimeout(() => f.querySelector(prefill || last.username ? '#rc-code' : '#rc-login').focus({ preventScroll: true }), 30); }

  function down() { const off = start.offlineUser; frame(null, el('div', { class: 'acct-form', id: 'acct-down' },
    el('h2', {}, 'CAN’T REACH WRESTLEWORLD'), el('p', { class: 'acct-small' }, 'Your account couldn’t be checked — you may be offline, or the server is busy.'),
    el('button', { type: 'button', class: 'acct-go', onclick: async () => { const r = await ACCT.check(); if (r.state === 'signedin') done({ user: r.user }); else if (r.state === 'auth') signIn(); else if (r.state === 'off') done({ off: true }); else ACCT_toast('Still can’t reach the server.'); } }, 'TRY AGAIN'),
    off ? el('button', { type: 'button', class: 'acct-go alt', onclick: () => done({ user: { id: off.id, username: off.username }, offline: true }) }, 'PLAY OFFLINE AS ' + off.username.toUpperCase()) : null,
    off ? el('p', { class: 'acct-small' }, 'Offline play uses the copy saved on this device and backs it up when you’re online again.') : null)); }
  if (start.state === 'down') down(); else if (start.view === 'up') signUp(); else signIn();
}); }

function ACCT_toast(t) { const d = el('div', { class: 'toast' }, t); document.body.append(d); setTimeout(() => d.remove(), 2400); }

/** the recovery code, shown once: COPY / SAVE AS FILE / "I saved it" before CONTINUE */
export function recoveryScreen(code, onDone, isNew, lead) { const o = overlay(); o.innerHTML = ''; o.className = 'acct';
  const ok = el('button', { type: 'button', class: 'acct-go', id: 'rc-continue', disabled: true, onclick: () => onDone() }, 'CONTINUE');
  const chk = el('input', { type: 'checkbox', id: 'rc-saved', onchange: () => { ok.disabled = !chk.checked; } });
  const copy = el('button', { type: 'button', class: 'acct-go alt', onclick: async () => { let done = false; try { await navigator.clipboard.writeText(code); done = true; } catch (e) { }
    if (!done) { const t = el('textarea', {}, code); document.body.append(t); t.select(); try { done = document.execCommand('copy'); } catch (e) { } t.remove(); } copy.textContent = done ? 'COPIED ✓' : 'SELECT & COPY IT'; } }, 'COPY');
  const file = el('button', { type: 'button', class: 'acct-go alt', onclick: () => { const u = ACCT.user() || {}; const txt = 'WrestleWorld 2027 recovery code\n\nAccount: ' + (u.username || '') + '\nRecovery code: ' + code + '\n\nUse it on the sign-in screen (Forgot password?) to set a new password. Keep it private.\n';
    const a = el('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/plain' })), download: 'wrestleworld-recovery-code.txt' }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); } }, 'SAVE AS FILE');
  o.append(el('div', { class: 'acct-card' }, el('div', { class: 'acct-side' }, logo(), el('p', { class: 'acct-tag' }, lead || (isNew ? 'Account created! One last step.' : 'Your new recovery code.'))),
    el('div', { class: 'acct-main' }, el('div', { class: 'acct-form', id: 'acct-recovery' }, el('h2', {}, 'SAVE YOUR RECOVERY CODE'),
      el('p', { class: 'acct-small' }, 'This code is the only way to reset your password if you forget it. It is shown once — save it in your password manager, notes or a screenshot.'),
      el('div', { class: 'acct-code', id: 'rc-show', tabindex: '0' }, code), el('div', { class: 'acct-row two' }, copy, file),
      el('label', { class: 'acct-check', for: 'rc-saved' }, chk, el('span', {}, 'I saved my recovery code')), ok)))); }

/** small modal used from Options (password prompt, confirmations) */
function modal(title, body, actions) { const o = overlay(); o.innerHTML = ''; o.className = 'acct modal'; o.append(el('div', { class: 'acct-card small' }, el('div', { class: 'acct-main' }, el('div', { class: 'acct-form' }, el('h2', {}, title), ...body, el('div', { class: 'acct-row two' }, ...actions))))); return o; }

const ago = iso => { if (!iso) return 'not yet'; const s = (Date.now() - Date.parse(iso)) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return new Date(iso).toLocaleDateString(); };
/** Options → ACCOUNT panel (only when accounts are on). `ui` = { btn, refresh, toast } from the menus */
export function accountPanel(ui) { if (!ACCT.enabled() || ACCT.mode() === 'off') return null; const st = ACCT.status(); const u = ACCT.user() || {};
  const line = st.offline ? '⚠ Offline — your progress is kept on this device and backs up when you’re online.' : st.error === 'signedout' ? '⚠ Signed out on the server — sign in again to keep backing up.' : st.error ? '⚠ Backup problem: ' + st.error : st.dirty ? '⟳ Changes waiting to back up…' : '☁ Backed up ' + ago(st.lastSync);
  return el('div', { class: 'panel acct-panel', style: { flex: '1 1 300px' } }, el('h3', {}, 'ACCOUNT'),
    el('p', { class: 'keys', 'data-acct-user': u.username || '' }, 'Signed in as ', el('b', {}, u.username || '?'), u.email ? ' · ' + u.email : ''),
    el('p', { class: 'keys', 'data-acct-sync': st.dirty ? 'dirty' : st.offline ? 'offline' : 'ok' }, line),
    ui.btn('SYNC NOW', async () => { const ok = await ACCT.syncNow(); ui.toast(ok ? 'Progress backed up ✓' : 'Couldn’t reach the server — will try again'); ui.refresh(); }, { 'data-key': 'acct-sync' }),
    ui.btn('NEW RECOVERY CODE', () => newCode(ui), { 'data-key': 'acct-code' }),
    ui.btn('SIGN OUT', () => signOutFlow(ui, false), { 'data-key': 'acct-out' }),
    ui.btn('SIGN OUT ON ALL DEVICES', () => signOutFlow(ui, true), { 'data-key': 'acct-out-all' }),
    ui.btn('DELETE ACCOUNT', () => deleteFlow(ui), { 'data-key': 'acct-delete' }),
    el('p', { class: 'keys' }, el('a', { href: './privacy/', target: '_blank', rel: 'noopener', style: { color: 'var(--hi)' } }, 'What we store (privacy)'))); }

function newCode(ui) { const m = msg(); const f = el('form', { class: 'acct-form', method: 'post', action: '#' }, el('input', { type: 'text', name: 'username', autocomplete: 'username', value: (ACCT.user() || {}).username || '', hidden: true, readonly: true }),
    pwField('Your password', { id: 'nc-pass', name: 'password', autocomplete: 'current-password' }), m);
  const go = el('button', { type: 'button', class: 'acct-go', onclick: async () => { go.disabled = true; const r = await ACCT.newRecoveryCode(f.querySelector('#nc-pass').value); go.disabled = false; if (!r.ok) { m.textContent = r.error; return; } recoveryScreen(r.recovery, () => { close(); ui.refresh(); }, false, 'Your old recovery code no longer works.'); } }, 'GET NEW CODE');
  f.addEventListener('submit', e => { e.preventDefault(); go.click(); });
  modal('NEW RECOVERY CODE', [el('p', { class: 'acct-small' }, 'Makes a new recovery code; the old one stops working.'), f], [go, el('button', { type: 'button', class: 'acct-go alt', onclick: () => close() }, 'CANCEL')]); setTimeout(() => f.querySelector('#nc-pass').focus(), 30); }

function deleteFlow(ui) { const m = msg(); const f = el('form', { class: 'acct-form', method: 'post', action: '#' }, pwField('Your password', { id: 'del-pass', name: 'password', autocomplete: 'current-password' }), m);
  const go = el('button', { type: 'button', class: 'acct-go', id: 'del-yes', onclick: async () => { go.disabled = true; const r = await ACCT.deleteAccount(f.querySelector('#del-pass').value); go.disabled = false; if (!r.ok) { m.textContent = r.error; return; } location.reload(); } }, 'DELETE FOREVER');
  f.addEventListener('submit', e => { e.preventDefault(); go.click(); });
  modal('DELETE ACCOUNT?', [el('p', { class: 'acct-small' }, 'Deletes your account, every cloud save and your DLC unlocks for good. This can’t be undone.'), f], [go, el('button', { type: 'button', class: 'acct-go alt', onclick: () => close() }, 'CANCEL')]); setTimeout(() => f.querySelector('#del-pass').focus(), 30); }
async function signOutFlow(ui, all) { const go = async force => { const r = await ACCT.signOut({ all, force }); if (!r.ok && r.unsynced) {
    modal('NOT BACKED UP YET', [el('p', { class: 'acct-small' }, 'Some progress couldn’t be backed up (no connection). If you sign out now it stays on this device and backs up next time you sign in here.')],
      [el('button', { type: 'button', class: 'acct-go', onclick: () => go(true) }, 'SIGN OUT ANYWAY'), el('button', { type: 'button', class: 'acct-go alt', onclick: () => close() }, 'STAY SIGNED IN')]); return; }
    location.reload(); };
  modal(all ? 'SIGN OUT EVERYWHERE?' : 'SIGN OUT?', [el('p', { class: 'acct-small' }, all ? 'Signs this account out on every phone, tablet and computer.' : 'Your progress is backed up to your account. Sign in again on any device to pick up where you left off.')],
    [el('button', { type: 'button', class: 'acct-go', id: 'so-yes', onclick: () => go(false) }, 'SIGN OUT'), el('button', { type: 'button', class: 'acct-go alt', onclick: () => close() }, 'CANCEL')]); }

/** the whole start-up flow: resolves once the game may boot (signed in + the account's save loaded, or accounts off) */
export async function gate(opts = {}) {
  await ACCT.loadConfig(opts.config || './accounts.json'); ACCT.setHooks({ toast: opts.toast });
  if (!ACCT.enabled()) return { off: true };
  const o = overlay(); o.className = 'acct'; o.innerHTML = ''; o.append(el('div', { class: 'acct-card small' }, el('div', { class: 'acct-main' }, logo(), el('p', { class: 'acct-tag', id: 'acct-wait' }, 'Checking your account…'))));
  let c = await ACCT.check(); if (c.state === 'off') { close(); return { off: true, dev: c.dev }; }
  let r; if (c.state === 'signedin') r = { user: c.user }; else r = await authScreens(c);
  if (r.off) { close(); return { off: true }; }
  o.innerHTML = ''; o.append(el('div', { class: 'acct-card small' }, el('div', { class: 'acct-main' }, logo(), el('p', { class: 'acct-tag', id: 'acct-wait' }, 'Loading your progress…'))));
  const out = await ACCT.begin(r.user, { offline: !!r.offline }); close(); return Object.assign({ user: r.user, offline: !!r.offline }, out);
}
/** session ended on the server while playing (password reset elsewhere / signed out everywhere): ask to sign in again */
export async function reauth() { const r = await authScreens({ last: ACCT.lastAccount() }); const was = ACCT.user(); close(); if (!was || r.user.id !== was.id) { location.reload(); return; } ACCT.syncNow(); }
