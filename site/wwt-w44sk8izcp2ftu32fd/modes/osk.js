// On-screen keyboard for gamepad players (input audit 2027-01-02): a pad has no keys, so pressing A / ✕ on a text box (sign-in,
// unlock codes, editor names, search, tournament name) opens this grid. D-pad / stick moves, A / ✕ types, X / □ = backspace,
// Y / △ = space, B / ○ = close, Start / Options = done. Touch and keyboard users keep their own keyboards (it only opens for pad presses).
import { el } from '../engine/util.js';
import { glyph, PAD_GLYPH, source } from '../input/input.js';
export const textLike = n => !!n && ((n.tagName === 'INPUT' && /^(text|password|email|search|number|tel|url|)$/.test(n.type || '')) || n.tagName === 'TEXTAREA') && !n.readOnly && !n.disabled;
const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM_.@'];
export const osk = { open: false, target: null, box: null, lower: true, handle: () => {} };
const visible = e => e.offsetParent !== null || e.getClientRects().length;
function put(t, ch) { const v = t.value || ''; const max = +t.maxLength > 0 ? +t.maxLength : 1e9; if (ch === '\b') t.value = v.slice(0, -1); else if (v.length < max) t.value = v + ch; t.dispatchEvent(new Event('input', { bubbles: true })); }
function preview() { const t = osk.target, p = osk.box && osk.box.querySelector('.osk-val'); if (!t || !p) return; const v = t.value || ''; p.textContent = (t.type === 'password' ? '•'.repeat(v.length) : v) || (t.placeholder || ' '); p.classList.toggle('ph', !v); }
export function closeOsk(done) { const t = osk.target; if (osk.box) osk.box.remove(); osk.open = false; osk.box = null; osk.target = null;
  if (t) { t.removeAttribute('inputmode'); if (t._oskIm != null) t.setAttribute('inputmode', t._oskIm); t.dispatchEvent(new Event('change', { bubbles: true })); try { t.focus({ preventScroll: true }); } catch (e) { }
    if (done) { const f = t.form; const nextNav = f ? [...f.querySelectorAll('input:not([type=hidden]):not([type=checkbox]),button[type=submit],button:not([type])')].filter(visible) : []; const i = nextNav.indexOf(t); const nx = nextNav[i + 1]; if (nx) nx.focus(); } } }
export function openOsk(t) { if (osk.open) closeOsk(); osk.target = t; osk.open = true; osk.lower = !/characters/.test(t.getAttribute('autocapitalize') || '') && !/code|XXXX/i.test(t.placeholder || '');
  t._oskIm = t.getAttribute('inputmode'); t.setAttribute('inputmode', 'none'); // no phone keyboard on top of ours
  const box = el('div', { class: 'osk', role: 'dialog', 'aria-label': 'On-screen keyboard' }); osk.box = box;
  const key = (lab, ch, cls = '') => el('button', { class: 'nav osk-k ' + cls, type: 'button', 'data-key': 'osk-' + (ch === ' ' ? 'space' : ch === '\b' ? 'bs' : ch === 'char' ? lab : ch), onclick: () => { if (ch === 'shift') { osk.lower = !osk.lower; draw(); return; } if (ch === 'done') { closeOsk(true); return; } put(t, ch === 'char' ? (osk.lower ? lab.toLowerCase() : lab) : ch); preview(); } }, lab);
  const grid = el('div', { class: 'osk-grid' });
  const draw = () => { const f = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.key; grid.innerHTML = '';
    for (const r of ROWS) grid.append(el('div', { class: 'osk-row' }, ...[...r].map(c => key(/[A-Z]/.test(c) && osk.lower ? c.toLowerCase() : c, 'char'))));
    grid.append(el('div', { class: 'osk-row' }, key(osk.lower ? '⇧ ABC' : '⇩ abc', 'shift', 'wide'), key('SPACE', ' ', 'wide2'), key('⌫', '\b', 'wide'), key('DONE', 'done', 'wide go')));
    const n = f && grid.querySelector(`[data-key="${f}"]`); (n || grid.querySelector('.osk-k')).focus(); };
  box.append(el('div', { class: 'osk-card' }, el('div', { class: 'osk-val' }), grid,
    el('div', { class: 'osk-help' }, (G => `${G[0]} type · ${G[2]} delete · ${G[3]} space · ${G[1]} close · ${G[9]} done`)(PAD_GLYPH[source.padType] || PAD_GLYPH.xbox))));
  document.body.append(box); draw(); preview();
  osk.handle = ev => { const navs = [...box.querySelectorAll('.osk-k')]; const cur = document.activeElement; const i = navs.indexOf(cur);
    if (['up', 'down', 'left', 'right'].includes(ev.a)) { if (i < 0) { navs[0].focus(); return; } const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
      for (const n of navs) { if (n === cur) continue; const q = n.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy; const ok = ev.a === 'up' ? dy < -4 : ev.a === 'down' ? dy > 4 : ev.a === 'left' ? dx < -4 : dx > 4; if (!ok) continue; const s = (ev.a === 'up' || ev.a === 'down') ? Math.abs(dy) + Math.abs(dx) * 2 : Math.abs(dx) + Math.abs(dy) * 3; if (s < bs) { bs = s; best = n; } }
      if (!best) { const row = [...cur.parentNode.children]; const j = row.indexOf(cur); if (ev.a === 'left') best = row[(j - 1 + row.length) % row.length]; else if (ev.a === 'right') best = row[(j + 1) % row.length]; }
      if (best) best.focus(); return; }
    if (ev.a === 'ok') { if (i >= 0) cur.click(); else navs[0].focus(); return; }
    if (ev.a === 'x') { put(t, '\b'); preview(); return; } if (ev.a === 'y') { put(t, ' '); preview(); return; }
    if (ev.a === 'back') { closeOsk(false); return; } if (ev.a === 'start') { closeOsk(true); return; }
    if (ev.a === 'prevTab' || ev.a === 'nextTab') { osk.lower = !osk.lower; draw(); } };
}
