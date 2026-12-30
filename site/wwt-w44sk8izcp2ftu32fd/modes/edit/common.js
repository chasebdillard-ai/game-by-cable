// Shared editor widgets. Every control is focusable (class "nav") so keyboard, gamepad and touch all work:
// ←/→ on a slider nudges it, ←/→ on a colour cycles a palette, A/Enter opens pickers and uploads.
import { el, fileToDataURL } from '../../engine/util.js';
import { opt, btn, toast, root } from '../ui.js';
import { exportCode, importCode, DB } from '../../data/store.js';
import { sfx } from '../../audio/audio.js';
import * as COM from '../../data/community.js';
export const PALETTE = ['#ffffff', '#d8d8d8', '#8a9098', '#3a3a3a', '#141414', '#c8102e', '#ff4b4b', '#ff8a00', '#ffd23c', '#e2b84a', '#8a6418', '#2aa84a', '#20d0f0', '#1f48c8', '#0d1a3a', '#6a1a8a', '#ff2a8a', '#f0c8a0', '#c99068', '#8a5a3a', '#5a3a22', '#7a1020', '#e9e4d8', '#2a3a8a'];
let rowSeq = 0;
export function row(label, ...ctl) { return el('div', { class: 'frow' }, el('label', {}, label), el('div', { class: 'fctl' }, ...ctl)); }
export function color(label, get, set, key) {
  const k = key || 'c' + (rowSeq++); const inp = el('input', { type: 'color', class: 'nav cyc', 'data-key': k, value: norm(get()) });
  inp.addEventListener('input', () => { set(inp.value); }); inp.addEventListener('change', () => set(inp.value));
  inp.addEventListener('cycle', e => { let i = PALETTE.indexOf(norm(get())); i = (i + e.detail + PALETTE.length) % PALETTE.length; inp.value = PALETTE[i]; set(PALETTE[i]); });
  // ui.navigate sends 'cycle' for ←/→ on .cyc controls (palette step)
  return row(label, inp);
}
function norm(c) { c = String(c || '#000000'); if (/^#[0-9a-f]{3}$/i.test(c)) c = '#' + c.slice(1).split('').map(x => x + x).join(''); return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '#000000'; }
export function slider(label, min, max, get, set, step = 1, key, fmt) {
  const out = el('span', { class: 'sv' }, fmt ? fmt(get()) : String(get())); const r = el('input', { type: 'range', class: 'nav', min, max, step, value: get(), 'data-key': key || 's' + (rowSeq++) });
  r.addEventListener('input', () => { const v = +r.value; set(v); out.textContent = fmt ? fmt(v) : String(v); }); return row(label, r, out);
}
export function text(label, get, set, key, attrs = {}) { const i = el('input', Object.assign({ type: 'text', class: 'nav tx', value: get() || '', 'data-key': key || 't' + (rowSeq++), maxlength: 60 }, attrs)); i.addEventListener('input', () => set(i.value)); return row(label, i); }
export function choice(label, values, get, set, key) { return opt(label, values, get, set, key || 'o' + (rowSeq++)); }
/** Image upload: stores a small PNG data URL (downscaled) — keeps localStorage small. */
export function upload(label, get, set, max = 128, key) {
  const file = el('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
  const prev = el('span', { class: 'thumb' }); const show = () => { prev.innerHTML = ''; const v = get(); if (v) prev.append(el('img', { src: v, alt: '' })); else prev.append('none'); };
  file.addEventListener('change', async () => { const f = file.files[0]; if (!f) return; try { const url = await fileToDataURL(f, max, max); set(url); show(); toast('Image added'); } catch (e) { toast('Could not read that image'); } file.value = ''; });
  const b = el('button', { class: 'btn nav mini', 'data-key': key || 'u' + (rowSeq++), onclick: () => file.click() }, 'UPLOAD'); const clr = el('button', { class: 'btn nav mini', onclick: () => { set(''); show(); } }, 'CLEAR');
  // promotion + weekly-show logos from every pack, usable on any ring surface (stored as the pack's file path, not a data URL)
  const lib = DB.logos && DB.logos.length ? el('button', { class: 'btn nav mini', 'data-key': (key || 'u') + '-lib', onclick: () => listPicker('LOGO LIBRARY', DB.logos.map(l => ({ label: l.label, sub: l.promo.toUpperCase(), url: l.url, canvas: el('img', { src: l.url, alt: '', class: 'liblogo' }) })), it => { set(it.url); show(); toast(it.label + ' added'); }, { grid: true, sub: 'PROMOTION & SHOW LOGOS' }) }, 'LOGOS') : null;
  show(); return row(label, prev, b, lib, clr, file);
}
export function tabs(list, cur, onPick) { return el('div', { class: 'etabs' }, ...list.map(([id, n]) => el('button', { class: 'tab nav' + (cur === id ? ' on' : ''), 'data-key': 'tab-' + id, onclick: () => { sfx('menu'); onPick(id); } }, n))); }
export function actions(...bs) { return el('div', { class: 'eact' }, ...bs.filter(Boolean)); }
export function slug(s) { return String(s || 'item').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'item'; }
export function newId(prefix, name, exists) { let base = prefix + '-' + slug(name), id = base, n = 2; while (exists(id)) id = base + '-' + n++; return id; }
/** Export: download a .json file and copy a WW27: share code to the clipboard. */
export function exportJSON(obj, filename) {
  const json = JSON.stringify(obj, null, 1); try { const a = el('a', { href: URL.createObjectURL(new Blob([json], { type: 'application/json' })), download: filename }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); } catch (e) { }
  const code = exportCode(obj); try { navigator.clipboard && navigator.clipboard.writeText(code); } catch (e) { }
  toast('Exported ' + filename + ' · share code copied'); return code;
}
/** Import: a modal with a paste box (JSON or WW27: code) and a file picker. cb(obj) returns an error string or nothing. */
export function importDialog(title, cb) {
  const ta = el('textarea', { class: 'nav imp', placeholder: 'Paste JSON or a WW27: share code' }); const file = el('input', { type: 'file', accept: '.json,application/json,text/plain', style: { display: 'none' } });
  const box = el('div', { class: 'picker' }); const done = obj => { const err = obj ? cb(obj) : 'That is not valid JSON or a share code'; if (err) toast(err); else { box.remove(); toast('Imported'); } };
  file.addEventListener('change', async () => { const f = file.files[0]; if (f) done(importCode(await f.text())); });
  box.append(el('div', { class: 'hdr' }, 'IMPORT', el('small', {}, title)), el('div', { class: 'body col' }, ta, el('div', { class: 'row' }, btn('IMPORT PASTED', () => done(importCode(ta.value))), btn('CHOOSE FILE…', () => file.click()), btn('CANCEL', () => box.remove())), file));
  root().append(box); setTimeout(() => ta.focus(), 0);
}
/** Simple list picker modal. items: [{id, label, sub, canvas?}] */
export function listPicker(title, items, onPick, opts = {}) {
  const box = el('div', { class: 'picker' }); const grid = el('div', { class: opts.grid ? 'grid' : 'elist' }, ...items.map(it => el('button', { class: (opts.grid ? 'card' : 'eitem') + ' nav', onclick: () => { box.remove(); sfx('select'); onPick(it); } }, it.canvas || null, el('span', {}, it.label), it.sub ? el('small', {}, it.sub) : null)));
  box.append(el('div', { class: 'hdr' }, title, el('small', {}, opts.sub || '')), grid, el('div', { class: 'foot' }, el('span', {}, el('b', {}, 'A'), 'Pick'), el('span', {}, el('b', {}, 'B'), 'Cancel'))); root().append(box); setTimeout(() => { const f = grid.querySelector('.nav'); f && f.focus(); }, 0);
}
/** integer-scaled pixel preview canvas: internal w×h, shown at the largest whole multiple that fits its box */
export function pixelCanvas(w, h, cls = 'pview') { const c = el('canvas', { width: w, height: h, class: cls }); return c; }
/** ⬆ SHARE (Community Creations) for an editor's action row — only when src/community.json has it enabled. Shares the SAVED version. */
export function shareBtn(type, get) { if (!COM.enabled()) return null; return btn('\u2b06 SHARE', () => import('../community.js').then(m => m.shareDialog(type, get())), { 'data-key': 'share' }); }
