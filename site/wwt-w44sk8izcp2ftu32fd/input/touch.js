// On-screen touch controls for phones/tablets (input audit, owner 2027-01-02: "completely played mobile with no controller").
// Multi-touch with Pointer Events: a floating stick on the left (touch anywhere in the left zone; the stick jumps under the thumb),
// a face-button diamond on the right (A weak · B medium · C strong · RUN) with PIN / USE / TAUNT in an arc beside it, all in thumb reach.
// Sliding a thumb from one button to another switches buttons (no lift needed) and the nearest button within reach counts, so the
// hit areas are bigger than the drawn circles. Every button ≥ 48 CSS px (Apple's 44 pt minimum). Options → Touch: size, opacity, haptics.
// The overlay hides itself while a gamepad is being used and comes back on the next touch. Pause = the ❚❚ button top-left (#mpause, main.js).
import { setTouch, setTouchBtn, source, onSource, touchPlayer } from './input.js';
import { el } from '../engine/util.js';
export const TOUCH_BUTTONS = [ // action, label, role
  ['weak', 'A', 'face'], ['med', 'B', 'face'], ['strong', 'C', 'face'], ['run', 'RUN', 'face'], ['pin', 'PIN', 'arc'], ['use', 'USE', 'arc'], ['taunt', 'TAUNT', 'arc']];
export const touchCfg = { size: 'm', opacity: 0.8, haptics: true };
const SIZES = { s: 0.85, m: 1, l: 1.2 };
let root = null, wanted = false; const state = { btns: [], stick: null, ptr: new Map(), held: {} };
const buzz = ms => { if (touchCfg.haptics && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };
export function mountTouch() {
  const t = el('div', { id: 'touch' }); root = t;
  const left = el('div', { class: 'tzone tleft' }), stick = el('div', { class: 'stick' }), knob = el('div', { class: 'knob' }); stick.append(knob); left.append(stick);
  const right = el('div', { class: 'tzone tright' }); const cluster = el('div', { class: 'cluster' });
  for (const [a, lab, role] of TOUCH_BUTTONS) { const b = el('div', { class: 'tb tb-' + a + ' ' + role, 'data-a': a, role: 'button', 'aria-label': lab }, lab); cluster.append(b); state.btns.push({ a, b }); }
  right.append(cluster); t.append(left, right); document.body.append(t); state.stick = { stick, knob, left, id: null, cx: 0, cy: 0, home: true };
  // ---- stick (floating) ----
  const S = state.stick;
  const place = (x, y) => { const z = left.getBoundingClientRect(), r = stick.getBoundingClientRect(); S.cx = x; S.cy = y; stick.style.left = (x - z.left - r.width / 2) + 'px'; stick.style.top = (y - z.top - r.height / 2) + 'px'; stick.style.bottom = 'auto'; S.home = false; };
  const home = () => { stick.style.left = ''; stick.style.top = ''; stick.style.bottom = ''; S.home = true; knob.style.transform = ''; };
  const move = (x, y) => { const r = stick.getBoundingClientRect(); const R = r.width / 2; let dx = (x - S.cx) / R, dy = (y - S.cy) / R; const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; }
    knob.style.transform = `translate(${dx * 60}%,${dy * 60}%)`; const on = L > 0.28; setTouchDir(on ? dx : 0, on ? dy : 0); };
  left.addEventListener('pointerdown', e => { if (S.id !== null) return; e.preventDefault(); S.id = e.pointerId; try { left.setPointerCapture(e.pointerId); } catch (_) { }
    const r = stick.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (Math.hypot(e.clientX - cx, e.clientY - cy) > r.width * 0.5) place(e.clientX, e.clientY); else { S.cx = cx; S.cy = cy; } move(e.clientX, e.clientY); });
  left.addEventListener('pointermove', e => { if (e.pointerId === S.id) { e.preventDefault(); move(e.clientX, e.clientY); } });
  const lend = e => { if (e.pointerId !== S.id) return; S.id = null; setTouchDir(0, 0); home(); };
  left.addEventListener('pointerup', lend); left.addEventListener('pointercancel', lend); left.addEventListener('lostpointercapture', lend);
  // ---- buttons (slide between them; nearest within reach) ----
  const hit = (x, y) => { let best = null, bd = 1e9; for (const o of state.btns) { const q = o.b.getBoundingClientRect(); const cx = q.left + q.width / 2, cy = q.top + q.height / 2; const d = Math.hypot(x - cx, y - cy) / (q.width / 2); if (d < bd) { bd = d; best = o.a; } } return bd <= 1.3 ? best : null; };
  const apply = () => { const now = {}; for (const a of state.ptr.values()) if (a) now[a] = true;
    for (const o of state.btns) { const on = !!now[o.a]; if (on !== !!state.held[o.a]) { o.b.classList.toggle('on', on); setTouchBtn(o.a, on); if (on) buzz(o.a === 'strong' || o.a === 'run' ? 14 : 9); } }
    state.held = now; };
  right.addEventListener('pointerdown', e => { e.preventDefault(); try { right.setPointerCapture(e.pointerId); } catch (_) { } state.ptr.set(e.pointerId, hit(e.clientX, e.clientY)); apply(); });
  right.addEventListener('pointermove', e => { if (!state.ptr.has(e.pointerId)) return; e.preventDefault(); const a = hit(e.clientX, e.clientY); if (a !== state.ptr.get(e.pointerId)) { state.ptr.set(e.pointerId, a); apply(); } });
  const rend = e => { if (!state.ptr.has(e.pointerId)) return; state.ptr.delete(e.pointerId); apply(); };
  right.addEventListener('pointerup', rend); right.addEventListener('pointercancel', rend); right.addEventListener('lostpointercapture', rend);
  // mouse on a laptop with a touch screen setting 'Always': clicks work too (pointer events cover mouse)
  for (const z of [left, right]) { z.addEventListener('contextmenu', e => e.preventDefault()); z.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); }
  addEventListener('blur', releaseAll); document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
  onSource(() => sync()); applyCfg(); return t;
}
function setTouchDir(dx, dy) { setTouch(dx, dy); }
/** lift every finger (leaving the match, pause, app switch) so nothing stays held */
export function releaseAll() { state.ptr.clear(); for (const o of state.btns) { o.b.classList.remove('on'); setTouchBtn(o.a, false); } state.held = {}; setTouch(0, 0); const S = state.stick; if (S) { S.id = null; S.knob.style.transform = ''; S.stick.style.left = S.stick.style.top = S.stick.style.bottom = ''; } }
export function applyCfg(c) { if (c) Object.assign(touchCfg, c); if (!root) return; root.style.setProperty('--tscale', String(SIZES[touchCfg.size] || 1)); root.style.setProperty('--top', String(Math.max(0.3, Math.min(1, +touchCfg.opacity || 0.8)))); }
function sync() { if (!root) return; const on = wanted && source.now !== 'pad'; root.classList.toggle('on', on); root.classList.toggle('p2', touchPlayer() === 1); if (!on) releaseAll(); }
export function showTouch(on) { wanted = !!on; sync(); }
export const touchWanted = () => wanted;
export const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
