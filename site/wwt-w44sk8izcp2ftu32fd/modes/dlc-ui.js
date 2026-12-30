// DLC in the menus. The base game costs nothing. Four DLC packs:
//  - Honor the Legacy Pack (FREE, release Apr 2, 2027; id 'dlc3', name = DLC.DLC3_NAME): shown as "Coming April 2, 2027" (preview, no price, nothing to press) until
//    DLC.released('dlc3'); from then GET IT FREE claims it like Total Nonstop Pack. Never a price, checkout or Square link.
//  - Passport Pack (paid, $2.25, release Feb 14, 2027; id 'passport'): shown as "Coming February 14, 2027" (preview + price, no buy button) until DLC.packSales('passport') is 'live'.
//  - One More Run (paid, owner 2026-12-29: $2.25): lock tiles + buy button + unlock-code box.
//  - Total Nonstop Pack (FREE, owner 2026-12-29; id 'ctna'): classic TNA belts, the iMPACT! Zone (2007) ring and Team 3D.
//    Available Day 1 (base-game launch): locked until the player presses GET IT FREE on the DLC screen (DLC.claimFree; no code, no payment, saved like an unlock).
// The DLC screen (ModeSelect → DLC, also Options → DLC → OPEN DLC SCREEN) lists both packs with a preview of what is inside.
// Ownership logic lives in data/dlc.js; locked items are DB.locked / DB.lockedTitles / DB.lockedArenas (never in the usable lists).
import { el } from '../engine/util.js';
import { btn, toast, root, refresh, show, back, foot } from './ui.js';
import { DB, rebuild, DLC } from '../data/store.js';
import { lazyPortrait } from '../render/crisp.js';
import { getPose } from '../render/sprite.js';
import { paintBelt } from '../render/belt.js';
import { sfx } from '../audio/audio.js';

const P = () => DLC.PACKS.omr;
const packName = id => (DLC.PACKS[id] || { name: id }).name;
/** the "One More Run DLC – $2.25" button: opens the Square payment link (live), shows the launch date (auto, before launch) or "coming soon" (off) */
/** a later-release pack's "Coming soon · $2.25" card button (disabled, never opens a checkout) */
const soonText = P2 => P2.releaseLabel ? 'Coming ' + P2.releaseLabel : 'Coming soon';
export function soonButton(pack, attrs = {}) { const P2 = DLC.PACKS[pack]; return btn('🔒 ' + P2.name + ' · ' + P2.price + ' · ' + soonText(P2).toLowerCase(), () => {}, Object.assign({ class: 'btn nav dlcbuy dlcsoon', 'data-key': 'dlc-soon-' + pack, disabled: true, 'aria-disabled': 'true' }, attrs)); }
/** buy button for any paid pack: One More Run keeps its store switch; other paid packs open their own checkout only when packSales() is 'live' */
export function packBuyButton(pack, attrs = {}) { if (pack === 'omr') return buyButton(attrs); const st = DLC.packSales(pack); if (st !== 'live') return soonButton(pack, attrs); const P2 = DLC.PACKS[pack], url = DLC.packCheckout(pack);
  return btn('🔒 ' + P2.button, () => { const w = window.open(url, '_blank', 'noopener'); if (!w) location.href = url; toast('After paying, get your unlock code on the purchase page, then tap ENTER CODE.', 4200); }, Object.assign({ class: 'btn nav dlcbuy', 'data-key': 'dlc-buy-' + pack }, attrs)); }
export function buyButton(attrs = {}) { const st = DLC.storeState(); const C = DLC.storeConfig();
  if (st === 'live') return btn('🔒 ' + P().button, () => { const w = window.open(C.checkout_url, '_blank', 'noopener'); if (!w) location.href = C.checkout_url; toast('After paying, get your unlock code on the purchase page, then tap ENTER CODE.', 4200); }, Object.assign({ class: 'btn nav dlcbuy', 'data-key': 'dlc-buy' }, attrs));
  const b = btn('🔒 ' + P().button + (st === 'soon' ? ' · ' + (C.launch_label || 'soon') : ' · coming soon'), () => {}, Object.assign({ class: 'btn nav dlcbuy', 'data-key': 'dlc-buy', disabled: true, 'aria-disabled': 'true' }, attrs)); return b; }
/** GET IT FREE button for a free pack: unlocks it in this save (all slots keep it), rebuilds the lists, then runs onDone */
export function freeButton(pack, onDone, attrs = {}) { const F = DLC.PACKS[pack];
  if (!DLC.released(pack)) return btn('🔒 ' + F.name + ' · FREE · ' + soonText(F).toLowerCase(), () => {}, Object.assign({ class: 'btn nav dlcbuy dlcsoon', 'data-key': 'dlc-soon-' + pack, disabled: true, 'aria-disabled': 'true' }, attrs)); // later-release free pack: nothing to claim yet
  return btn('🔓 ' + F.name + ' – Get it free', () => { const r = DLC.claimFree(pack); if (!r.ok) { toast(r.message); return; } rebuild(); toast('🔓 ' + r.message + ' Everything in it is ready to use.', 3200); if (onDone) onDone(); else refresh(); },
    Object.assign({ class: 'btn nav dlcbuy dlcfree', 'data-key': 'dlc-free-' + pack }, attrs)); }
/** lock tiles for the picker grid: per locked DLC pack a header row (buy + enter code, or GET IT FREE) and one locked card per wrestler of the tab. [] when nothing is locked. */
export function lockedCards(tab, onUnlock) { if (tab === 'custom') return [];
  const list = (DB.locked || []).filter(w => tab === 'all' || w.promo === tab || w.home === tab); if (!list.length) return [];
  const byPack = new Map(); for (const w of list) { const k = w.home || w.promo; if (!byPack.has(k)) byPack.set(k, []); byPack.get(k).push(w); }
  const out = [];
  for (const [pk, ws] of byPack) { const free = DLC.isFree(pk), soon = !free && pk !== 'omr' && DLC.packSales(pk) !== 'live', PK = DLC.PACKS[pk] || P(), fsoon = free && !DLC.released(pk); // fsoon: free pack before its release date
    out.push(el('div', { class: 'dlchead', 'data-pack': pk }, el('div', { class: 'dlct' }, el('b', {}, '🔒 ' + packName(pk).toUpperCase() + (fsoon ? ' (FREE DLC · ' + soonText(PK).toUpperCase() + ')' : free ? ' (FREE DLC)' : soon ? ' (DLC · ' + soonText(PK).toUpperCase() + ')' : ' (DLC)')), el('span', {}, fsoon ? `${ws.length} wrestlers + belts + a ring · free · ${soonText(PK)}` : free ? `${ws.length} wrestlers + more · free · locked until you get it` : soon ? `${ws.length} wrestlers + a ring · ${PK.price} · ${soonText(PK)}` : `${ws.length} ${pk === 'omr' ? 'legends' : 'wrestlers'} · ${PK.price} one-time · locked until owned`)),
      el('div', { class: 'dlcbtns' }, ...(free ? [freeButton(pk, onUnlock)] : soon ? [soonButton(pk)] : [packBuyButton(pk), btn('ENTER CODE', () => openRedeem(onUnlock), { class: 'btn nav mini', 'data-key': 'dlc-code' }), btn('GET MY CODE', () => { const u = DLC.storeConfig().purchase_url || './purchase/'; window.open(u, '_blank', 'noopener'); }, { class: 'btn nav mini', 'data-key': 'dlc-purchase' })]))));
    for (const w of ws) { const c = el('canvas', { width: 72, height: 88 }); lazyPortrait(c, w.look, getPose('stance'), 1, 0.92);
      out.push(el('button', { class: 'card nav locked', 'aria-disabled': 'true', 'data-locked': w.id, title: 'Locked: ' + packName(pk) + ' DLC', onclick: () => { sfx('back'); toast('🔒 ' + w.name + ' is part of the ' + packName(pk) + (fsoon ? ' (free DLC, ' + soonText(PK) + ')' : free ? ' (free DLC — tap Get it free)' : soon ? ' DLC (' + PK.price + ', ' + soonText(PK) + ')' : ' DLC (' + PK.price + ')') + '.'); const b = document.querySelector('.picker [data-pack="' + pk + '"] .dlcbuy'); b && b.focus(); } },
        el('div', { class: 'lockwrap' }, c, el('span', { class: 'lock' }, '🔒')), w.name, el('small', {}, packName(pk).toUpperCase() + ' · DLC'))); } }
  return out;
}
/** unlock-code box (modal like the pickers). onDone() runs after a successful unlock (DB already rebuilt). */
export function openRedeem(onDone) {
  const box = el('div', { class: 'picker dlcbox' }); const inp = el('input', { class: 'nav codein', type: 'text', placeholder: 'XXXXX-XXXX-XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'data-key': 'dlc-input', maxlength: 28 });
  const msg = el('p', { class: 'hint dlcmsg' }, 'Paid for One More Run? Open GET MY CODE, enter your checkout email and Square receipt number, then type the code here. It’s saved in this game save (and kept when you export / import).');
  const go = async () => { const v = inp.value; if (!v.trim()) return; msg.textContent = 'Checking…'; const r = await DLC.redeem(v); msg.textContent = r.message; if (r.ok) { sfx('select'); rebuild(); box.remove(); toast('🔓 ' + r.message, 3000); if (onDone) onDone(); else refresh(); } else sfx('back'); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); if (e.key === 'Escape') box.remove(); });
  box.append(el('div', { class: 'hdr' }, 'ENTER CODE', el('small', {}, 'DLC UNLOCK CODE')), el('div', { class: 'body', style: { flexDirection: 'column', maxWidth: '560px' } }, inp, btn('UNLOCK', go, { 'data-key': 'dlc-go' }), msg,
    btn('GET MY CODE (purchase page)', () => window.open(DLC.storeConfig().purchase_url || './purchase/', '_blank', 'noopener'), { class: 'btn nav mini' }), btn('CANCEL', () => box.remove(), { class: 'btn nav mini' })));
  root().append(box); setTimeout(() => inp.focus(), 0); return box;
}
/** Options → DLC panel */
export function dlcPanel() { const owned = DLC.owned('omr'); const code = DLC.ownedCode('omr'); const tnp = DLC.owned('ctna'); const psp = DLC.owned('passport'), PS = DLC.PACKS.passport; const htl = DLC.owned('dlc3'), HL = DLC.PACKS.dlc3, hlOut = DLC.released('dlc3');
  return el('div', { class: 'panel', style: { flex: '1 1 300px' } }, el('h3', {}, 'DLC'),
    el('p', { class: 'hint' }, 'WrestleWorld 2027 is free to play. ', el('b', {}, 'Total Nonstop Pack'), ' is free DLC; ', el('b', {}, 'One More Run'), ' (17 legends) is optional DLC, ' + P().price + ' one-time; ', el('b', {}, PS.name), ' is ' + soonText(PS).replace(/^C/, 'c') + '; ', el('b', {}, HL.name), ' is free DLC' + (hlOut ? '' : ', ' + soonText(HL).replace(/^C/, 'c')) + '.'),
    btn('OPEN DLC SCREEN', () => show(DlcStore, true), { 'data-key': 'dlc-open' }),
    el('p', { class: 'keys', 'data-dlc-status-ctna': tnp ? 'owned' : 'locked' }, tnp ? '🔓 Total Nonstop Pack: UNLOCKED (free)' : '🔒 Total Nonstop Pack: locked — free'),
    tnp ? null : freeButton('ctna', () => refresh()),
    el('p', { class: 'keys', 'data-dlc-status': owned ? 'owned' : 'locked' }, owned ? '🔓 One More Run: OWNED' + (code ? ' · ' + code.slice(0, 6) + '…' + code.slice(-4) : '') : '🔒 One More Run: locked'),
    owned ? null : buyButton(), owned ? null : btn('ENTER CODE', () => openRedeem(() => refresh()), { 'data-key': 'dlc-code-opt' }),
    el('p', { class: 'keys', 'data-dlc-status-passport': psp ? 'owned' : DLC.packSales('passport') }, psp ? '🔓 ' + PS.name + ': OWNED' + (DLC.ownedCode('passport') ? ' · ' + DLC.ownedCode('passport').slice(0, 6) + '…' : '') : '🔒 ' + PS.name + ': ' + soonText(PS) + ' · ' + PS.price),
    owned ? btn('ENTER AN UNLOCK CODE', () => openRedeem(() => refresh()), { 'data-key': 'dlc-code-any' }) : null,
    el('p', { class: 'keys', 'data-dlc-status-dlc3': htl ? 'owned' : hlOut ? 'locked' : 'soon' }, htl ? '🔓 ' + HL.name + ': UNLOCKED' + (DLC.ownedCode('dlc3') ? ' (test code)' : ' (free)') : '🔒 ' + HL.name + ': ' + (hlOut ? 'locked — free' : soonText(HL) + ' · free')),
    htl || !hlOut ? null : freeButton('dlc3', () => refresh()),
    htl && DLC.ownedCode('dlc3') ? btn('REMOVE ' + HL.name.toUpperCase() + ' TEST CODE FROM THIS DEVICE', () => { if (!confirm('Remove the ' + HL.name + ' test code from every save slot on this device?')) return; DLC.forget('dlc3'); rebuild(); refresh(); }, { 'data-key': 'dlc-forget-dlc3' }) : null,
    psp ? btn('REMOVE ' + PS.name.toUpperCase() + ' CODE FROM THIS DEVICE', () => { if (!confirm('Remove the ' + PS.name + ' code from every save slot on this device?')) return; DLC.forget('passport'); rebuild(); refresh(); }, { 'data-key': 'dlc-forget-passport' }) : null,
    btn('GET MY CODE (purchase page)', () => window.open(DLC.storeConfig().purchase_url || './purchase/', '_blank', 'noopener')),
    owned ? btn('REMOVE CODE FROM THIS DEVICE', () => { if (!confirm('Remove the One More Run code from every save slot on this device? You can enter it again any time.')) return; DLC.forget('omr'); rebuild(); refresh(); }, { 'data-key': 'dlc-forget' }) : null);
}
// ---------------- DLC screen ----------------
const packOf = id => DB.allPacks.find(p => p.id === id);
function beltTile(b, locked) { const c = el('canvas', { width: 220, height: 120, class: 'dlcbelt' }); paintBelt(c, b, 110, 60, 206, { maxH: 112 });
  return el('div', { class: 'dlcitem' + (locked ? ' prev' : ''), 'data-belt': b.id }, c, el('small', {}, b.name)); }
function wrestlerTile(w, locked) { const c = el('canvas', { width: 88, height: 108 }); lazyPortrait(c, w.look, getPose('stance'), 1, 0.92);
  return el('div', { class: 'dlcitem wr' + (locked ? ' prev' : ''), 'data-w': w.id }, c, el('small', {}, w.name)); }
/** preview + unlock for the free Total Nonstop Pack (belts, ring, Team 3D); usable everywhere once unlocked */
function tnpSection() { const p = packOf('ctna'); if (!p) return null; const owned = DLC.owned('ctna'); const A = p.arena || {};
  return el('div', { class: 'panel dlcpack', 'data-pack-panel': 'ctna', 'data-state': owned ? 'owned' : 'locked' },
    el('div', { class: 'dlcph' }, p.logoUrl ? el('img', { src: p.logoUrl, alt: '', class: 'dlclogo' }) : null, el('div', {}, el('h3', {}, 'TOTAL NONSTOP PACK'), el('div', { class: 'dlctag' }, owned ? '🔓 UNLOCKED · FREE' : 'FREE DLC · 🔒 PREVIEW'))),
    el('p', { class: 'hint' }, 'Classic TNA: ' + (p.belts || []).length + ' championship belts, the iMPACT! Zone (2007) six-sided ring, Team 3D (TNA 2007) and Rampage Jackson (TNA 2013). ' + (owned ? 'Everything is in your game: Exhibition, CPU vs CPU, tournaments, Champions and the editors.' : 'Nothing in it can be used until you get it — it costs nothing.')),
    owned ? el('div', { class: 'keys dlcok' }, '✓ In your game') : freeButton('ctna', () => refresh(), { 'data-key': 'dlc-free-main' }),
    el('h4', {}, 'CHAMPIONSHIPS'), el('div', { class: 'dlcgrid' }, ...(p.belts || []).map(b => beltTile(b, !owned))),
    el('h4', {}, 'RING'), el('div', { class: 'dlcring' + (owned ? '' : ' prev') }, el('img', { src: p.base + 'ring/preview.webp', alt: A.name || 'ring preview', class: 'dlcringimg', onerror: e => { e.target.style.display = 'none'; } }), el('small', {}, (A.name || '') + ' · six-sided ring, red ropes, steel barricades')),
    el('h4', {}, 'WRESTLERS'), el('div', { class: 'dlcgrid' }, ...(p.roster || []).map(w => wrestlerTile(w, !owned)), ...(p.teams || []).map(t => el('div', { class: 'dlcitem team' }, el('b', {}, t.name), el('small', {}, 'Tag team' + (t.finisher ? ' · ' + t.finisher : ''))))));
}
function omrSection() { const p = packOf('omr'); if (!p) return null; const owned = DLC.owned('omr');
  return el('div', { class: 'panel dlcpack', 'data-pack-panel': 'omr', 'data-state': owned ? 'owned' : 'locked' },
    el('div', { class: 'dlcph' }, p.logoUrl ? el('img', { src: p.logoUrl, alt: '', class: 'dlclogo' }) : null, el('div', {}, el('h3', {}, 'ONE MORE RUN'), el('div', { class: 'dlctag' }, owned ? '🔓 OWNED' : 'DLC · ' + P().price + ' one-time'))),
    el('p', { class: 'hint' }, (p.roster || []).length + ' legends / free agents, usable in any promotion.'),
    owned ? el('div', { class: 'keys dlcok' }, '✓ In your game') : el('div', { class: 'row' }, buyButton(), btn('ENTER CODE', () => openRedeem(() => refresh()), { class: 'btn nav mini', 'data-key': 'dlc-code-store' })),
    el('div', { class: 'dlcgrid' }, ...(p.roster || []).slice(0, 8).map(w => wrestlerTile(w, !owned))));
}
/** preview for the paid, later-release Passport Pack: "Coming soon" + price, no buy button while sales are off; the ring preview + wrestlers */
function passportSection() { const p = packOf('passport'); if (!p) return null; const PS = DLC.PACKS.passport, owned = DLC.owned('passport'), st = DLC.packSales('passport'); const A = p.arena || {};
  return el('div', { class: 'panel dlcpack', 'data-pack-panel': 'passport', 'data-state': owned ? 'owned' : st === 'live' ? 'locked' : 'soon' },
    el('div', { class: 'dlcph' }, el('div', {}, el('h3', {}, PS.name.toUpperCase()), el('div', { class: 'dlctag' }, owned ? '🔓 OWNED' : st === 'live' ? 'DLC · ' + PS.price + ' one-time' : soonText(PS).toUpperCase() + ' · ' + PS.price))),
    el('p', { class: 'hint' }, (p.roster || []).length + ' wrestlers from around the world and the ' + (A.name || 'stadium') + ' ring. ' + (owned ? 'Everything is in your game.' : st === 'live' ? 'Nothing in it can be used until you own it.' : soonText(PS) + ' — not on sale yet. Nothing in it can be used until it is released and owned.')),
    owned ? el('div', { class: 'keys dlcok' }, '✓ In your game') : st === 'live' ? el('div', { class: 'row' }, packBuyButton('passport'), btn('ENTER CODE', () => openRedeem(() => refresh()), { class: 'btn nav mini', 'data-key': 'dlc-code-passport' })) : el('div', { class: 'keys dlcsoontag', 'data-soon': 'passport' }, '⏳ ' + soonText(PS) + ' · ' + PS.price),
    el('h4', {}, 'RING'), el('div', { class: 'dlcring' + (owned ? '' : ' prev') }, el('img', { src: p.base + 'ring/preview.webp', alt: A.name || 'ring preview', class: 'dlcringimg', onerror: e => { e.target.style.display = 'none'; } }), el('small', {}, (A.name || '') + ' · stadium, glitch-print skirts, truss stage')),
    el('h4', {}, 'WRESTLERS'), el('div', { class: 'dlcgrid' }, ...(p.roster || []).map(w => wrestlerTile(w, !owned))));
}
/** preview + (from its release date) GET IT FREE for the free, later-release Honor the Legacy Pack: belts, the OVW Davis Arena ring, six wrestlers */
function legacySection() { const p = packOf('dlc3'); if (!p) return null; const HL = DLC.PACKS.dlc3, owned = DLC.owned('dlc3'), out = DLC.released('dlc3'); const A = p.arena || {};
  return el('div', { class: 'panel dlcpack', 'data-pack-panel': 'dlc3', 'data-state': owned ? 'owned' : out ? 'locked' : 'soon' },
    el('div', { class: 'dlcph' }, el('div', {}, el('h3', {}, HL.name.toUpperCase()), el('div', { class: 'dlctag' }, owned ? '🔓 UNLOCKED · FREE' : out ? 'FREE DLC · 🔒 PREVIEW' : 'FREE DLC · ' + soonText(HL).toUpperCase()))),
    el('p', { class: 'hint' }, (p.roster || []).length + ' wrestlers from six eras, ' + (p.belts || []).length + ' championship belts and the ' + (A.name || 'arena') + ' ring. ' + (owned ? 'Everything is in your game.' : out ? 'Nothing in it can be used until you get it — it costs nothing.' : soonText(HL) + ' — free from then. Nothing in it can be used before.')),
    owned ? el('div', { class: 'keys dlcok' }, '✓ In your game') : out ? freeButton('dlc3', () => refresh(), { 'data-key': 'dlc-free-dlc3-main' }) : el('div', { class: 'keys dlcsoontag', 'data-soon': 'dlc3' }, '⏳ ' + soonText(HL) + ' · FREE'),
    el('h4', {}, 'CHAMPIONSHIPS'), el('div', { class: 'dlcgrid' }, ...(p.belts || []).map(b => beltTile(b, !owned))),
    el('h4', {}, 'RING'), el('div', { class: 'dlcring' + (owned ? '' : ' prev') }, el('img', { src: p.base + 'ring/preview.webp', alt: A.name || 'ring preview', class: 'dlcringimg', onerror: e => { e.target.style.display = 'none'; } }), el('small', {}, (A.name || '') + ' · TV-studio arena, white ropes, round steel posts')),
    el('h4', {}, 'WRESTLERS'), el('div', { class: 'dlcgrid' }, ...(p.roster || []).map(w => wrestlerTile(w, !owned))));
}
export const DlcStore = { render() {
  return el('div', { class: 'screen dlcstore' }, el('div', { class: 'hdr' }, 'DLC', el('small', {}, 'WrestleWorld 2027 is free to play')),
    el('div', { class: 'body col dlcbody' }, tnpSection(), omrSection(), passportSection(), legacySection()), foot(['A', 'Select'], ['B', 'Back'])); }, onBack() { back(); } };
