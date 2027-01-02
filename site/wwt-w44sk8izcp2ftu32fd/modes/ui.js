// Tiny screen + focus navigation framework (keyboard, gamepad, touch, mouse).
import { el } from '../engine/util.js';
import { sfx } from '../audio/audio.js';
import { glyph, source } from '../input/input.js';
import { osk, openOsk, textLike } from './osk.js';
export const root = () => document.getElementById('ui');
let stack = []; export let current = null;
export function show(scr, push = false) { if (!push) stack = []; else if (current) stack.push(current); mount(scr); }
export function back() { const prev = stack.pop(); if (prev) { mount(prev); sfx('back'); } }
function mount(scr) { root().innerHTML = ''; current = scr; const node = scr.render(); scr.node = node; root().append(node); node.append(el('div', { class: 'scan' })); addBack(node, scr); requestAnimationFrame(() => { const sc = scope(); if (sc !== root() && sc.contains(document.activeElement)) return; focusFirst(node, scr.focus); }); } // a dialog / keyboard opened before this frame keeps its focus (a slow TV frame used to pull focus under an open yes/no)
/** can this screen go back (on-screen Back button, phone back gesture)? The title screen can't. */
export const canGoBack = () => !!current && !current.noBack && (stack.length > 0 || typeof current.onBack === 'function');
/** one step back: closes an open picker first, then the screen's own onBack (editors, pause → resume, results → menu) or the previous screen */
export function goBack() { handleMenu({ a: 'back' }); }
/** thumb-sized Back button, top-left, on every screen that can go back (touch and mouse; keyboard/pad keep B / Esc) */
function addBack(node, scr) { const on = !scr.noBack && (stack.length > 0 || typeof scr.onBack === 'function'); document.body.classList.toggle('has-back', on); if (!on) return;
  node.append(el('button', { class: 'backbtn', 'data-key': 'backbtn', 'aria-label': 'Back', onclick: e => { e.stopPropagation(); goBack(); } }, '◀ BACK')); }
export function refresh() { if (current) { const f = document.activeElement && document.activeElement.dataset.key; root().innerHTML = ''; const node = current.render(); current.node = node; root().append(node); node.append(el('div', { class: 'scan' })); addBack(node, current); focusFirst(node, f); } }
export function focusFirst(node, key) { const navs = [...node.querySelectorAll('.nav')].filter(visible); const t = (key && navs.find(n => n.dataset.key === key)) || navs[0]; if (t) t.focus({ preventScroll: false }); }
const visible = e => e.offsetParent !== null || e.getClientRects().length;
/** where the d-pad / stick moves focus: the on-screen keyboard, the account screens (sign-in overlay), the topmost picker/dialog, else the screen */
const FOCUSABLE = 'input:not([type=hidden]):not([type=file]),button,a[href],select,textarea,[tabindex]:not([tabindex="-1"])';
export function scope() { const o = document.querySelector('.osk'); if (o) return o; const a = document.getElementById('acct'); if (a && visible(a)) return a; const ps = document.querySelectorAll('.picker'); return ps.length ? ps[ps.length - 1] : root(); }
export function navsIn(sc) { const a = [...sc.querySelectorAll('.nav')].filter(n => visible(n) && !n.disabled); if (a.length || sc === root()) return a; return [...sc.querySelectorAll(FOCUSABLE)].filter(n => visible(n) && !n.disabled); }
let spCache = new Map(); // per navigate() call: parent element → is it a scroll panel
const scrollPanel = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { let v = spCache.get(p); if (v === undefined) { const o = getComputedStyle(p).overflowY; v = (o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 2; spCache.set(p, v); } if (v) return p; } return null; };
/** a control's box where the layout puts it: the focused / hovered button slides 6 px right (style.css translateX), and mid-slide (the transition)
 *  its box is anywhere in between — measured raw, the same press could pick a different neighbour depending on timing (TV 1080p: ▲ from START
 *  MATCH went to either wrestler card). Taking the transform back out makes every move depend on the layout only. */
function navRect(e) { const q = e.getBoundingClientRect(); try { const t = getComputedStyle(e).transform; if (!t || t === 'none') return q; const m = new DOMMatrixReadOnly(t); if (!m.m41 && !m.m42) return q;
  return { left: q.left - m.m41, right: q.right - m.m41, top: q.top - m.m42, bottom: q.bottom - m.m42, width: q.width, height: q.height }; } catch (err) { return q; } }
/** where focus goes when it is outside the screen/dialog: a yes/no box's safe answer (CANCEL), else the first control */
function defaultNav(sc, navs) { const no = sc.querySelector('[data-key=ask-no]'); return (no && navs.includes(no)) ? no : navs[0]; }
/** left/right: skip a control that sits under something else on screen — picker cards scrolled up beneath the sticky promotion tabs share the
 *  tabs' row, so → from a tab used to dive into a hidden card instead of the next tab (only checked when its centre is inside the window) */
function sideOK(dir, n, q) { if (dir !== 'left' && dir !== 'right') return true; const x = q.left + q.width / 2, y = q.top + q.height / 2; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true;
  const at = document.elementFromPoint(x, y); return !at || at === n || n.contains(at) || at.contains(n) || (n.tagName === 'INPUT' && at.tagName === 'LABEL' && at.contains(n)); }
export function navigate(dir) {
  const sc = scope(); const navs = navsIn(sc); if (!navs.length) return; spCache = new Map();
  let cur = document.activeElement; if (!navs.includes(cur)) { defaultNav(sc, navs).focus(); return; }
  if ((dir === 'left' || dir === 'right') && cur.type === 'range') { const st = +cur.step || 1; cur.value = String(+cur.value + (dir === 'left' ? -st : st) * (+cur.max - +cur.min > 40 ? 5 : 1)); cur.dispatchEvent(new Event('input', { bubbles: true })); sfx('menu'); return; }
  if ((dir === 'left' || dir === 'right') && (cur.classList.contains('opt') || cur.classList.contains('cyc'))) { cur.dispatchEvent(new CustomEvent('cycle', { detail: dir === 'left' ? -1 : 1 })); sfx('menu'); return; }
  // input audit 2027-01-02: judge directions from where things really are on screen — bring the focused control into view first, and
  // prefer a target in the same scroll panel (side-by-side panels scroll separately, so a control scrolled out of one panel could
  // otherwise "sit" next to a control in the other one and the d-pad would skip whole groups)
  try { cur.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { }
  const sp = scrollPanel(cur); const r = navRect(cur), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
  for (const same of sp ? [true, false] : [null]) { if (best) break;
    if (same === false && (dir === 'up' || dir === 'down')) { // leaving a scroll panel up/down: go to what comes before/after the panel in reading order
      const i = navs.indexOf(cur); if (dir === 'down') best = navs.slice(i + 1).find(n => scrollPanel(n) !== sp) || null; else best = navs.slice(0, i).reverse().find(n => scrollPanel(n) !== sp) || null; if (best) break; }
  for (const n of navs) { if (n === cur) continue; if (same !== null && (scrollPanel(n) === sp) !== same) continue; const q = navRect(n), x = q.left + q.width / 2, y = q.top + q.height / 2, dx = x - cx, dy = y - cy;
    const ok = dir === 'up' ? dy < -4 && q.bottom <= cy : dir === 'down' ? dy > 4 && q.top >= cy : (dir === 'left' ? dx < -4 && q.right <= cx : dx > 4 && q.left >= cx) && q.top < r.bottom && q.bottom > r.top; if (!ok) continue; if (!sideOK(dir, n, q)) continue; // left/right: only on the same row (end of a row → reading order, below) // the target must really lie on that side (a wide row whose centre is a bit left is not 'left')
    const vert = dir === 'up' || dir === 'down'; const main = vert ? Math.abs(dy) : Math.abs(dx); /* sideways gap to the target's box (0 when it spans our centre), so a wide button under a row of cards is found */ const off = vert ? Math.max(0, q.left - r.right, r.left - q.right) : Math.max(0, q.top - r.bottom, r.top - q.bottom); const s = Math.round(main + off * 2.2 + (vert ? Math.abs(dx) : Math.abs(dy)) * 0.1); /* box-to-box gap: a wide row reaches a small button under any part of it */ /* whole-pixel scores: two targets the same distance away (START MATCH under two wrestler cards) are a tie, and a tie always goes to the first in reading order — before, sub-pixel layout noise (TV 1080p) picked either one, so the same press went to different places */ if (s < bs) { bs = s; best = n; } } }
  if (!best) { const i = navs.indexOf(cur); best = navs[(i + (dir === 'down' || dir === 'right' ? 1 : -1) + navs.length) % navs.length]; } // nothing that way: next / previous in reading order, so every control can be reached
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); sfx('menu'); }
}
export function handleMenu(ev) {
  if (ev.a === 'up' || ev.a === 'down' || ev.a === 'left' || ev.a === 'right') return navigate(ev.a);
  if (osk.open) return osk.handle(ev); // on-screen keyboard (gamepad typing) takes every menu event while it is up
  const sc = scope(), inScope = n => n && sc.contains(n) && (n.classList.contains('nav') || sc !== root());
  if (ev.a === 'ok' || ev.a === 'start') { const a = document.activeElement;
    if (inScope(a)) { if (ev.src === 'pad' && textLike(a)) { openOsk(a); return; } if (a.tagName === 'SELECT') { a.selectedIndex = (a.selectedIndex + 1) % a.options.length; a.dispatchEvent(new Event('change', { bubbles: true })); return; } a.click(); return; }
    if (sc !== root()) { const ns = navsIn(sc); if (ns.length) defaultNav(sc, ns).focus(); return; } // a dialog/overlay is up: first press just puts focus in it
    if (current && current.onStart) current.onStart(); return; }
  if (ev.a === 'back') { if (sc === document.getElementById('acct')) return; // sign-in screens: B does nothing (their own links go back)
    const p = document.querySelector('.picker'); if (p) { const ps = document.querySelectorAll('.picker'); const top = ps[ps.length - 1]; if (top._onCancel) top._onCancel(); top.remove(); sfx('back'); focusFirst(document.querySelector('.picker') || root()); return; } if (current && current.onBack) current.onBack(); else back(); }
  if (ev.a === 'prevTab' || ev.a === 'nextTab') { const tabs = [...document.querySelectorAll('.tab')]; const i = tabs.findIndex(t => t.classList.contains('on')); const n = tabs[(i + (ev.a === 'nextTab' ? 1 : -1) + tabs.length) % tabs.length]; if (n) n.click(); }
}
export function btn(label, onClick, attrs = {}) { const b = el('button', Object.assign({ class: 'btn nav', onclick: () => { sfx('select'); onClick(); } }, attrs), label); return b; }
export function opt(label, values, get, set, key) { // values: [[value, label]] or string[]
  const vals = values.map(v => Array.isArray(v) ? v : [v, String(v)]); const b = el('button', { class: 'opt nav', 'data-key': key || label });
  const lab = el('span', {}, label), val = el('span', { class: 'val' }); b.append(lab, val);
  const upd = () => { const i = vals.findIndex(v => v[0] === get()); val.textContent = (vals[i] || vals[0])[1]; };
  const cyc = d => { let i = vals.findIndex(v => v[0] === get()); i = (i + d + vals.length) % vals.length; set(vals[i][0]); upd(); };
  b.addEventListener('click', () => { cyc(1); sfx('menu'); }); b.addEventListener('cycle', e => cyc(e.detail)); upd(); return b;
}
export function toast(t, ms = 2200) { const d = el('div', { class: 'toast' }, t); document.body.append(d); setTimeout(() => d.remove(), ms); }
/** button hint footer; 'A' / 'B' / 'LB/RB' are shown as the controller in use has them (✕ ○ L1/R1 on PlayStation, Enter / Esc on a keyboard);
 *  hidden on touch (body.inp-touch .foot) where everything is a tap */
const FOOT_KEY = { A: 'ok', B: 'back', 'LB/RB': 'tabs', 'A/✕/Enter': 'ok', 'B/○/Esc': 'back' };
export function footKey(k) { const a = FOOT_KEY[k]; return a ? glyph(a) : k; }
export function foot(...items) { const f = el('div', { class: 'foot' }, ...items.map(([k, t]) => el('span', {}, el('b', { 'data-fk': k }, footKey(k)), t))); return f; }
/** refresh footer glyphs after the controller changes (pad plugged in / first touch) without re-rendering the screen */
export function refreshFoot() { for (const b of document.querySelectorAll('.foot b[data-fk]')) b.textContent = footKey(b.dataset.fk); }
/** yes/no dialog that works with touch, mouse, keyboard and gamepad (the browser's confirm() can't be answered with a pad) */
export function ask(text, onYes, yes = 'YES', no = 'CANCEL') { const box = el('div', { class: 'picker wwask', role: 'dialog' }); const close = () => { box.remove(); focusFirst(document.querySelector('.picker') || root()); };
  box.append(el('div', { class: 'panel' }, el('p', { class: 'askq' }, text), el('div', { class: 'row' }, btn(yes, () => { close(); onYes(); }, { 'data-key': 'ask-yes' }), btn(no, () => close(), { 'data-key': 'ask-no' }))));
  (root() || document.body).append(box); const fNo = () => { const n = box.querySelector('[data-key=ask-no]'); if (n && box.isConnected && !box.contains(document.activeElement)) n.focus(); }; fNo(); setTimeout(fNo, 0); requestAnimationFrame(fNo); return box; } // CANCEL has focus from the start (safe default), even if a screen's own focus lands a frame later

/** promise version of ask() for code that used the browser's confirm(): resolves true on YES, false on CANCEL / B / Back */
export function confirmBox(text, yes = 'YES', no = 'CANCEL') { return new Promise(res => { let done = false; const box = ask(text, () => { done = true; res(true); }, yes, no); box._onCancel = () => { if (!done) { done = true; res(false); } }; const nb = box.querySelector('[data-key=ask-no]'); if (nb) nb.addEventListener('click', () => { if (!done) { done = true; res(false); } }); }); }
