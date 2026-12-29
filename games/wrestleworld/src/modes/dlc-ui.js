// Paid DLC in the menus (owner 2026-12-29: base game costs nothing, One More Run DLC $2.25). Lock tiles + buy button for the
// roster pickers (Exhibition / CPU vs CPU and tournament entrants), the unlock-code box, and the Options → DLC panel.
// Ownership logic lives in data/dlc.js; locked wrestlers are DB.locked (never in DB.wrestlers).
import { el } from '../engine/util.js';
import { btn, toast, root, refresh } from './ui.js';
import { DB, rebuild, DLC } from '../data/store.js';
import { lazyPortrait } from '../render/crisp.js';
import { getPose } from '../render/sprite.js';
import { sfx } from '../audio/audio.js';

const P = () => DLC.PACKS.omr;
/** the "One More Run DLC – $2.25" button: opens the Square payment link (live), shows the launch date (auto, before launch) or "coming soon" (off) */
export function buyButton(attrs = {}) { const st = DLC.storeState(); const C = DLC.storeConfig();
  if (st === 'live') return btn('🔒 ' + P().button, () => { const w = window.open(C.checkout_url, '_blank', 'noopener'); if (!w) location.href = C.checkout_url; toast('After paying, get your unlock code on the purchase page, then tap ENTER CODE.', 4200); }, Object.assign({ class: 'btn nav dlcbuy', 'data-key': 'dlc-buy' }, attrs));
  const b = btn('🔒 ' + P().button + (st === 'soon' ? ' · ' + (C.launch_label || 'soon') : ' · coming soon'), () => {}, Object.assign({ class: 'btn nav dlcbuy', 'data-key': 'dlc-buy', disabled: true, 'aria-disabled': 'true' }, attrs)); return b; }
/** lock tiles for the picker grid: a header row (buy + enter code) and one locked card per DLC wrestler of the tab. [] when nothing is locked. */
export function lockedCards(tab, onUnlock) {
  const list = (DB.locked || []).filter(w => tab === 'all' || w.promo === tab || w.home === tab); if (!list.length || tab === 'custom') return [];
  const head = el('div', { class: 'dlchead' }, el('div', { class: 'dlct' }, el('b', {}, '🔒 ONE MORE RUN (DLC)'), el('span', {}, `${list.length} legends · ${P().price} one-time · locked until owned`)),
    el('div', { class: 'dlcbtns' }, buyButton(), btn('ENTER CODE', () => openRedeem(onUnlock), { class: 'btn nav mini', 'data-key': 'dlc-code' }), btn('GET MY CODE', () => { const u = DLC.storeConfig().purchase_url || './purchase/'; window.open(u, '_blank', 'noopener'); }, { class: 'btn nav mini', 'data-key': 'dlc-purchase' })));
  const cards = list.map(w => { const c = el('canvas', { width: 72, height: 88 }); lazyPortrait(c, w.look, getPose('stance'), 1, 0.92);
    return el('button', { class: 'card nav locked', 'aria-disabled': 'true', 'data-locked': w.id, title: 'Locked: One More Run DLC', onclick: () => { sfx('back'); toast('🔒 ' + w.name + ' is part of the One More Run DLC (' + P().price + ').'); const b = document.querySelector('.picker [data-key="dlc-buy"]'); b && b.focus(); } },
      el('div', { class: 'lockwrap' }, c, el('span', { class: 'lock' }, '🔒')), w.name, el('small', {}, 'ONE MORE RUN · DLC')); });
  return [head, ...cards];
}
/** unlock-code box (modal like the pickers). onDone() runs after a successful unlock (DB already rebuilt). */
export function openRedeem(onDone) {
  const box = el('div', { class: 'picker dlcbox' }); const inp = el('input', { class: 'nav codein', type: 'text', placeholder: 'WWOMR-XXXX-XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'data-key': 'dlc-input', maxlength: 28 });
  const msg = el('p', { class: 'hint dlcmsg' }, 'Paid for One More Run? Open GET MY CODE, enter your checkout email and Square receipt number, then type the code here. It’s saved in this game save (and kept when you export / import).');
  const go = async () => { const v = inp.value; if (!v.trim()) return; msg.textContent = 'Checking…'; const r = await DLC.redeem(v); msg.textContent = r.message; if (r.ok) { sfx('select'); rebuild(); box.remove(); toast('🔓 ' + r.message, 3000); if (onDone) onDone(); else refresh(); } else sfx('back'); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); if (e.key === 'Escape') box.remove(); });
  box.append(el('div', { class: 'hdr' }, 'ENTER CODE', el('small', {}, 'ONE MORE RUN (DLC)')), el('div', { class: 'body', style: { flexDirection: 'column', maxWidth: '560px' } }, inp, btn('UNLOCK', go, { 'data-key': 'dlc-go' }), msg,
    btn('GET MY CODE (purchase page)', () => window.open(DLC.storeConfig().purchase_url || './purchase/', '_blank', 'noopener'), { class: 'btn nav mini' }), btn('CANCEL', () => box.remove(), { class: 'btn nav mini' })));
  root().append(box); setTimeout(() => inp.focus(), 0); return box;
}
/** Options → DLC panel */
export function dlcPanel() { const owned = DLC.owned('omr'); const code = DLC.ownedCode('omr');
  return el('div', { class: 'panel', style: { flex: '1 1 300px' } }, el('h3', {}, 'DLC'),
    el('p', { class: 'hint' }, 'WrestleWorld 2027 is free to play. ', el('b', {}, 'One More Run'), ' (17 legends) is optional DLC, ' + P().price + ' one-time.'),
    el('p', { class: 'keys', 'data-dlc-status': owned ? 'owned' : 'locked' }, owned ? '🔓 One More Run: OWNED' + (code ? ' · ' + code.slice(0, 6) + '…' + code.slice(-4) : '') : '🔒 One More Run: locked'),
    owned ? null : buyButton(), owned ? null : btn('ENTER CODE', () => openRedeem(() => refresh()), { 'data-key': 'dlc-code-opt' }),
    btn('GET MY CODE (purchase page)', () => window.open(DLC.storeConfig().purchase_url || './purchase/', '_blank', 'noopener')),
    owned ? btn('REMOVE CODE FROM THIS DEVICE', () => { if (!confirm('Remove the One More Run code from every save slot on this device? You can enter it again any time.')) return; DLC.forget('omr'); rebuild(); refresh(); }, { 'data-key': 'dlc-forget' }) : null);
}
