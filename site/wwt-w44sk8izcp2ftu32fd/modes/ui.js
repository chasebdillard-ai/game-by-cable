// Tiny screen + focus navigation framework (keyboard, gamepad, touch, mouse).
import { el } from '../engine/util.js';
import { sfx } from '../audio/audio.js';
export const root = () => document.getElementById('ui');
let stack = []; export let current = null;
export function show(scr, push = false) { if (!push) stack = []; else if (current) stack.push(current); mount(scr); }
export function back() { const prev = stack.pop(); if (prev) { mount(prev); sfx('back'); } }
function mount(scr) { root().innerHTML = ''; current = scr; const node = scr.render(); scr.node = node; root().append(node); node.append(el('div', { class: 'scan' })); addBack(node, scr); requestAnimationFrame(() => focusFirst(node, scr.focus)); }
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
export function navigate(dir) {
  const scope = document.querySelector('.picker') || root(); const navs = [...scope.querySelectorAll('.nav')].filter(visible); if (!navs.length) return;
  let cur = document.activeElement; if (!navs.includes(cur)) { navs[0].focus(); return; }
  if ((dir === 'left' || dir === 'right') && cur.type === 'range') { const st = +cur.step || 1; cur.value = String(+cur.value + (dir === 'left' ? -st : st) * (+cur.max - +cur.min > 40 ? 5 : 1)); cur.dispatchEvent(new Event('input', { bubbles: true })); sfx('menu'); return; }
  if ((dir === 'left' || dir === 'right') && (cur.classList.contains('opt') || cur.classList.contains('cyc'))) { cur.dispatchEvent(new CustomEvent('cycle', { detail: dir === 'left' ? -1 : 1 })); sfx('menu'); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
  for (const n of navs) { if (n === cur) continue; const q = n.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, dx = x - cx, dy = y - cy;
    const ok = dir === 'up' ? dy < -4 : dir === 'down' ? dy > 4 : dir === 'left' ? dx < -4 : dx > 4; if (!ok) continue;
    const main = dir === 'up' || dir === 'down' ? Math.abs(dy) : Math.abs(dx), off = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy); const s = main + off * 2.2; if (s < bs) { bs = s; best = n; } }
  if (!best && (dir === 'up' || dir === 'down')) { const i = navs.indexOf(cur); best = navs[(i + (dir === 'down' ? 1 : -1) + navs.length) % navs.length]; }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); sfx('menu'); }
}
export function handleMenu(ev) {
  if (ev.a === 'up' || ev.a === 'down' || ev.a === 'left' || ev.a === 'right') return navigate(ev.a);
  if (ev.a === 'ok' || ev.a === 'start') { const a = document.activeElement; if (a && a.classList.contains('nav')) { a.click(); } else if (current && current.onStart) current.onStart(); return; }
  if (ev.a === 'back') { const p = document.querySelector('.picker'); if (p) { p.remove(); sfx('back'); focusFirst(root()); return; } if (current && current.onBack) current.onBack(); else back(); }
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
export function foot(...items) { return el('div', { class: 'foot' }, ...items.map(([k, t]) => el('span', {}, el('b', {}, k), t))); }
