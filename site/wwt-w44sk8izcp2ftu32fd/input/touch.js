// On-screen touch controls for phones/tablets (Player 1).
import { setTouch, setTouchBtn } from './input.js';
import { el } from '../engine/util.js';
export function mountTouch() {
  const t = el('div', { id: 'touch' }); const stick = el('div', { class: 'stick' }), knob = el('div', { class: 'knob' }); stick.append(knob);
  const btns = el('div', { class: 'btns' }); const B = [['weak', 'A', '0%', '35%'], ['med', 'B', '35%', '70%'], ['strong', 'C', '70%', '35%'], ['run', 'RUN', '35%', '0%']];
  for (const [a, lab, x, y] of B) { const b = el('div', { class: 'tb', style: { left: x, top: y } }, lab); bindBtn(b, a); btns.append(b); }
  const small = el('div', { class: 'small', style: { right: '3vw' } }); for (const [a, lab] of [['pin', 'PIN'], ['use', 'USE'], ['taunt', 'TAUNT'], ['pause', '❚❚']]) { const b = el('div', { class: 'tb' }, lab); bindBtn(b, a); small.append(b); }
  t.append(stick, btns, small); document.body.append(t);
  let id = null; const move = (x, y) => { const r = stick.getBoundingClientRect(); let dx = (x - r.left - r.width / 2) / (r.width / 2), dy = (y - r.top - r.height / 2) / (r.height / 2); const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; } knob.style.transform = `translate(${dx * 60}%,${dy * 60}%)`; setTouch(L > 0.3 ? dx : 0, L > 0.3 ? dy : 0); };
  stick.addEventListener('touchstart', e => { e.preventDefault(); const tt = e.changedTouches[0]; id = tt.identifier; move(tt.clientX, tt.clientY); }, { passive: false });
  stick.addEventListener('touchmove', e => { e.preventDefault(); for (const tt of e.changedTouches) if (tt.identifier === id) move(tt.clientX, tt.clientY); }, { passive: false });
  const end = e => { for (const tt of e.changedTouches) if (tt.identifier === id) { id = null; knob.style.transform = ''; setTouch(0, 0); } };
  stick.addEventListener('touchend', end); stick.addEventListener('touchcancel', end);
  return t;
}
function bindBtn(b, a) { const on = e => { e.preventDefault(); b.classList.add('on'); setTouchBtn(a, true); }, off = e => { e.preventDefault(); b.classList.remove('on'); setTouchBtn(a, false); };
  b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off, { passive: false }); b.addEventListener('touchcancel', off); b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', off); }
export function showTouch(on) { const t = document.getElementById('touch'); if (t) t.classList.toggle('on', !!on); }
export const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
