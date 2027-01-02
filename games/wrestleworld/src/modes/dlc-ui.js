// DLC in the menus. The base game costs nothing. Four DLC packs:
//  - Honor the Legacy Pack (FREE, release Apr 2, 2027; id 'dlc3', name = DLC.DLC3_NAME): shown as "Coming April 2, 2027" (preview, no price, nothing to press) until
//    DLC.released('dlc3'); from then GET IT FREE claims it like Total Nonstop Pack. Never a price, checkout or Square link.
//  - Passport Pack (paid, $2.25, release Feb 14, 2027; id 'passport'): "Coming February 14, 2027" (preview + price, no buy button) until it goes on sale with the
//    store launch; then "PRE-ORDER · $2.25 · Unlocks February 14, 2027" (buy + ENTER CODE). A pre-ordered save shows "Pre-ordered — unlocks February 14, 2027" and
//    stays locked until release (owner 2026-12-30: any PAID pack can be bought before release; it unlocks on release day). Generic: paidState() below.
//  - One More Run (paid, owner 2026-12-29: $2.25): lock tiles + buy button + unlock-code box.
//  - Total Nonstop Pack (FREE, owner 2026-12-29; id 'ctna'): classic TNA belts, the iMPACT! Zone (2007) ring, Team 3D, Rampage Jackson and Abyss (TNA 2005 + TNA 2010).
//    Available Day 1 (base-game launch): locked until the player presses GET IT FREE on the DLC screen (DLC.claimFree; no code, no payment, saved like an unlock).
// The DLC screen (ModeSelect → DLC, also Options → DLC → OPEN DLC SCREEN) lists both packs with a preview of what is inside.
// Ownership logic lives in data/dlc.js; locked items are DB.locked / DB.lockedTitles / DB.lockedArenas (never in the usable lists).
import { el } from '../engine/util.js';
import { confirmBox, btn, toast, root, refresh, show, back, foot } from './ui.js';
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
/** pre-order copy for a paid pack on sale before release: "PRE-ORDER · $2.25 · Unlocks February 14, 2027" */
export const preorderText = P2 => 'PRE-ORDER · ' + P2.price + ' · Unlocks ' + P2.releaseLabel;
/** "Pre-ordered — unlocks February 14, 2027" (a paid code is in the save; the pack opens on release day) */
export const preorderedText = P2 => 'Pre-ordered — unlocks ' + P2.releaseLabel;
/** one paid pack's state for the menus: 'owned' (playable) | 'preordered' (code in the save, not released) | 'preorder' (on sale before release) | 'live' (on sale) | 'soon' (not on sale yet) */
export function paidState(pack) { if (DLC.owned(pack)) return 'owned'; if (DLC.preordered(pack)) return 'preordered'; const st = DLC.packSales(pack); return st === 'live' || st === 'preorder' ? st : 'soon'; }
export function soonButton(pack, attrs = {}) { const P2 = DLC.PACKS[pack]; return btn('🔒 ' + P2.name + ' · ' + P2.price + ' · ' + soonText(P2).toLowerCase(), () => {}, Object.assign({ class: 'btn nav dlcbuy dlcsoon', 'data-key': 'dlc-soon-' + pack, disabled: true, 'aria-disabled': 'true' }, attrs)); }
/** buy button for any paid pack: One More Run keeps its store switch; other paid packs open their own checkout only when packSales() is 'live' */
export function packBuyButton(pack, attrs = {}) { if (pack === 'omr') return buyButton(attrs); const st = DLC.packSales(pack); if (st !== 'live' && st !== 'preorder') return soonButton(pack, attrs); const P2 = DLC.PACKS[pack], url = DLC.packCheckout(pack), pre = st === 'preorder';
  return btn('🔒 ' + (pre ? P2.name + ' · ' + preorderText(P2) : P2.button), () => { const w = window.open(url, '_blank'); if (w) w.opener = null; else location.href = url; /* 'noopener' makes window.open return null, which sent the game itself to checkout too */ toast('After paying, get your unlock code on the purchase page, then tap ENTER CODE.' + (pre ? ' ' + P2.name + ' unlocks ' + P2.releaseLabel + '.' : ''), 4200); }, Object.assign({ class: 'btn nav dlcbuy' + (pre ? ' dlcpre' : ''), 'data-key': 'dlc-buy-' + pack, 'data-sale': st }, attrs)); }
export function buyButton(attrs = {}) { const st = DLC.storeState(); const C = DLC.storeConfig();
  if (st === 'live') return btn('🔒 ' + P().button, () => { const w = window.open(C.checkout_url, '_blank'); if (w) w.opener = null; else location.href = C.checkout_url; toast('After paying, get your unlock code on the purchase page, then tap ENTER CODE.', 4200); }, Object.assign({ class: 'btn nav dlcbuy', 'data-key': 'dlc-buy' }, attrs));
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
  for (const [pk, ws] of byPack) { const free = DLC.isFree(pk), ps = !free && pk !== 'omr' ? paidState(pk) : null, soon = ps === 'soon', pre = ps === 'preorder', pord = ps === 'preordered', PK = DLC.PACKS[pk] || P(), fsoon = free && !DLC.released(pk); // fsoon: free pack before its release date; pre/pord: paid pack on pre-order / pre-ordered in this save
    out.push(el('div', { class: 'dlchead', 'data-pack': pk, 'data-sale': ps || '' }, el('div', { class: 'dlct' }, el('b', {}, '🔒 ' + packName(pk).toUpperCase() + (fsoon ? ' (FREE DLC · ' + soonText(PK).toUpperCase() + ')' : free ? ' (FREE DLC)' : pord ? ' (DLC · PRE-ORDERED · UNLOCKS ' + PK.releaseLabel.toUpperCase() + ')' : pre ? ' (DLC · PRE-ORDER · UNLOCKS ' + PK.releaseLabel.toUpperCase() + ')' : soon ? ' (DLC · ' + soonText(PK).toUpperCase() + ')' : ' (DLC)')), el('span', {}, fsoon ? `${ws.length} wrestlers + belts + a ring · free · ${soonText(PK)}` : free ? `${ws.length} wrestlers + more · free · locked until you get it` : pord ? `${ws.length} wrestlers + a ring · ${preorderedText(PK)}` : pre ? `${ws.length} wrestlers + a ring · ${preorderText(PK)}` : soon ? `${ws.length} wrestlers + a ring · ${PK.price} · ${soonText(PK)}` : `${ws.length} ${pk === 'omr' ? 'legends' : 'wrestlers'} · ${PK.price} one-time · locked until owned`)),
      el('div', { class: 'dlcbtns' }, ...(free ? [freeButton(pk, onUnlock)] : pord ? [el('span', { class: 'keys dlcpreordered', 'data-preordered': pk }, '✓ ' + preorderedText(PK))] : soon ? [soonButton(pk)] : [packBuyButton(pk), btn('ENTER CODE', () => openRedeem(onUnlock), { class: 'btn nav mini', 'data-key': 'dlc-code' }), btn('GET MY CODE', () => { const u = DLC.storeConfig().purchase_url || './purchase/'; window.open(u, '_blank', 'noopener'); }, { class: 'btn nav mini', 'data-key': 'dlc-purchase' })]))));
    for (const w of ws) { const c = el('canvas', { width: 72, height: 88 }); lazyPortrait(c, w.look, getPose('stance'), 1, 0.92);
      out.push(el('button', { class: 'card nav locked', 'aria-disabled': 'true', 'data-locked': w.id, title: 'Locked: ' + packName(pk) + ' DLC', onclick: () => { sfx('back'); toast('🔒 ' + w.name + ' is part of the ' + packName(pk) + (fsoon ? ' (free DLC, ' + soonText(PK) + ')' : free ? ' (free DLC — tap Get it free)' : pord ? ' DLC (' + preorderedText(PK) + ')' : pre ? ' DLC (' + preorderText(PK) + ')' : soon ? ' DLC (' + PK.price + ', ' + soonText(PK) + ')' : ' DLC (' + PK.price + ')') + '.'); const b = document.querySelector('.picker [data-pack="' + pk + '"] .dlcbuy'); b && b.focus(); } },
        el('div', { class: 'lockwrap' }, c, el('span', { class: 'lock' }, '🔒')), w.name, el('small', {}, packName(pk).toUpperCase() + ' · DLC'))); } }
  return out;
}
/** unlock-code box (modal like the pickers). onDone() runs after a successful unlock (DB already rebuilt). */
export function openRedeem(onDone) {
  const box = el('div', { class: 'picker dlcbox' }); const inp = el('input', { class: 'nav codein', type: 'text', placeholder: 'XXXXX-XXXX-XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'data-key': 'dlc-input', maxlength: 28 });
  const msg = el('p', { class: 'hint dlcmsg' }, 'Paid for One More Run or pre-ordered ' + DLC.PACKS.passport.name + '? Open GET MY CODE, enter your checkout email and Square receipt number, then type the code here. It’s saved in this game save (and kept when you export / import).');
  const go = async () => { const v = inp.value; if (!v.trim()) return; msg.textContent = 'Checking…'; const r = await DLC.redeem(v); msg.textContent = r.message; if (r.ok) { sfx('select'); rebuild(); box.remove(); toast('🔓 ' + r.message, 3000); if (onDone) onDone(); else refresh(); } else sfx('back'); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); if (e.key === 'Escape') box.remove(); });
  box.append(el('div', { class: 'hdr' }, 'ENTER CODE', el('small', {}, 'DLC UNLOCK CODE')), el('div', { class: 'body', style: { flexDirection: 'column', maxWidth: '560px' } }, inp, btn('UNLOCK', go, { 'data-key': 'dlc-go' }), msg,
    btn('GET MY CODE (purchase page)', () => window.open(DLC.storeConfig().purchase_url || './purchase/', '_blank', 'noopener'), { class: 'btn nav mini' }), btn('CANCEL', () => box.remove(), { class: 'btn nav mini' })));
  root().append(box); setTimeout(() => inp.focus(), 0); return box;
}
/** Options → DLC panel */
export function dlcPanel() { const owned = DLC.owned('omr'); const code = DLC.ownedCode('omr'); const tnp = DLC.owned('ctna'); const psp = DLC.owned('passport'), PS = DLC.PACKS.passport, pss = paidState('passport'); const htl = DLC.owned('dlc3'), HL = DLC.PACKS.dlc3, hlOut = DLC.released('dlc3');
  return el('div', { class: 'panel', style: { flex: '1 1 300px' } }, el('h3', {}, 'DLC'),
    el('p', { class: 'hint' }, 'WrestleWorld 2027 is free to play. ', el('b', {}, 'Total Nonstop Pack'), ' is free DLC; ', el('b', {}, 'One More Run'), ' (17 legends) is optional DLC, ' + P().price + ' one-time; ', el('b', {}, PS.name), pss === 'preorder' || pss === 'preordered' ? ' is on pre-order, ' + PS.price + ' (unlocks ' + PS.releaseLabel + '); ' : pss === 'live' || psp ? ' is DLC, ' + PS.price + ' one-time; ' : ' is ' + soonText(PS).replace(/^C/, 'c') + '; ', el('b', {}, HL.name), ' is free DLC' + (hlOut ? '' : ', ' + soonText(HL).replace(/^C/, 'c')) + '.'),
    btn('OPEN DLC SCREEN', () => show(DlcStore, true), { 'data-key': 'dlc-open' }),
    el('p', { class: 'keys', 'data-dlc-status-ctna': tnp ? 'owned' : 'locked' }, tnp ? '🔓 Total Nonstop Pack: UNLOCKED (free)' : '🔒 Total Nonstop Pack: locked — free'),
    tnp ? null : freeButton('ctna', () => refresh()),
    el('p', { class: 'keys', 'data-dlc-status': owned ? 'owned' : 'locked' }, owned ? '🔓 One More Run: OWNED' + (code ? ' · ' + code.slice(0, 6) + '…' + code.slice(-4) : '') : '🔒 One More Run: locked'),
    owned ? null : buyButton(), owned ? null : btn('ENTER CODE', () => openRedeem(() => refresh()), { 'data-key': 'dlc-code-opt' }),
    el('p', { class: 'keys', 'data-dlc-status-passport': pss }, psp ? '🔓 ' + PS.name + ': OWNED' + (DLC.ownedCode('passport') ? ' · ' + DLC.ownedCode('passport').slice(0, 6) + '…' : '') : pss === 'preordered' ? '⏳ ' + PS.name + ': ' + preorderedText(PS) : pss === 'preorder' ? '🔒 ' + PS.name + ': ' + preorderText(PS) : pss === 'live' ? '🔒 ' + PS.name + ': locked · ' + PS.price : '🔒 ' + PS.name + ': ' + soonText(PS) + ' · ' + PS.price),
    pss === 'preorder' || pss === 'live' ? packBuyButton('passport') : null,
    owned ? btn('ENTER AN UNLOCK CODE', () => openRedeem(() => refresh()), { 'data-key': 'dlc-code-any' }) : null,
    el('p', { class: 'keys', 'data-dlc-status-dlc3': htl ? 'owned' : hlOut ? 'locked' : 'soon' }, htl ? '🔓 ' + HL.name + ': UNLOCKED' + (DLC.ownedCode('dlc3') ? ' (test code)' : ' (free)') : '🔒 ' + HL.name + ': ' + (hlOut ? 'locked — free' : soonText(HL) + ' · free')),
    htl || !hlOut ? null : freeButton('dlc3', () => refresh()),
    DLC.owned('wwe') ? el('p', { class: 'keys', 'data-dlc-status-wwe': 'owned' }, el('img', { src: 'data/packs/wwe/logos/wwe-w.png', alt: 'WWE', style: { height: '1.3em', verticalAlign: 'middle', marginRight: '0.35em' } }), '🔓 ' + DLC.PACKS.wwe.name + ': UNLOCKED (owner test code) · not announced, not on sale') : null, // hidden pack: nothing shows until owned
    htl && DLC.ownedCode('dlc3') ? btn('REMOVE ' + HL.name.toUpperCase() + ' TEST CODE FROM THIS DEVICE', async () => { if (!await confirmBox('Remove the ' + HL.name + ' test code from every save slot on this device?')) return; DLC.forget('dlc3'); rebuild(); refresh(); }, { 'data-key': 'dlc-forget-dlc3' }) : null,
    DLC.hasCode('passport') ? btn('REMOVE ' + PS.name.toUpperCase() + ' CODE FROM THIS DEVICE', async () => { if (!await confirmBox('Remove the ' + PS.name + ' code from every save slot on this device?')) return; DLC.forget('passport'); rebuild(); refresh(); }, { 'data-key': 'dlc-forget-passport' }) : null,
    btn('GET MY CODE (purchase page)', () => window.open(DLC.storeConfig().purchase_url || './purchase/', '_blank', 'noopener')),
    owned ? btn('REMOVE CODE FROM THIS DEVICE', async () => { if (!await confirmBox('Remove the One More Run code from every save slot on this device? You can enter it again any time.')) return; DLC.forget('omr'); rebuild(); refresh(); }, { 'data-key': 'dlc-forget' }) : null);
}
// ---------------- DLC screen ----------------
const packOf = id => DB.allPacks.find(p => p.id === id);
function beltTile(b, locked) { const c = el('canvas', { width: 220, height: 120, class: 'dlcbelt' }); paintBelt(c, b, 110, 60, 206, { maxH: 112 });
  return el('div', { class: 'dlcitem' + (locked ? ' prev' : ''), 'data-belt': b.id }, c, el('small', {}, b.name)); }
function wrestlerTile(w, locked) { const c = el('canvas', { width: 88, height: 108 }); lazyPortrait(c, w.look, getPose('stance'), 1, 0.92);
  return el('div', { class: 'dlcitem wr' + (locked ? ' prev' : ''), 'data-w': w.id }, c, el('small', {}, w.name)); }
/** preview + unlock for the free Total Nonstop Pack (belts, ring, Team 3D, Rampage Jackson, both Abysses); usable everywhere once unlocked */
function tnpSection() { const p = packOf('ctna'); if (!p) return null; const owned = DLC.owned('ctna'); const A = p.arena || {};
  return el('div', { class: 'panel dlcpack', 'data-pack-panel': 'ctna', 'data-state': owned ? 'owned' : 'locked' },
    el('div', { class: 'dlcph' }, p.logoUrl ? el('img', { src: p.logoUrl, alt: '', class: 'dlclogo' }) : null, el('div', {}, el('h3', {}, 'TOTAL NONSTOP PACK'), el('div', { class: 'dlctag' }, owned ? '🔓 UNLOCKED · FREE' : 'FREE DLC · 🔒 PREVIEW'))),
    el('p', { class: 'hint' }, 'Classic TNA: ' + (p.belts || []).length + ' championship belts, the iMPACT! Zone (2007) six-sided ring, Team 3D (Brother Ray & Brother Devon, TNA 2007), Rampage Jackson (TNA 2013), Abyss (TNA 2005) and Abyss (TNA 2010). ' + (owned ? 'Everything is in your game: Exhibition, CPU vs CPU, tournaments, Champions and the editors.' : 'Nothing in it can be used until you get it — it costs nothing.')),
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
/** preview for the paid, later-release Passport Pack: "Coming February 14, 2027" before sales open; "PRE-ORDER · $2.25 · Unlocks February 14, 2027" + buy + ENTER CODE
 *  once on sale; "Pre-ordered — unlocks February 14, 2027" when this save holds a paid code before release; the ring preview + wrestlers */
function passportSection() { const p = packOf('passport'); if (!p) return null; const PS = DLC.PACKS.passport, st = paidState('passport'), owned = st === 'owned'; const A = p.arena || {};
  const tag = { owned: '🔓 OWNED', preordered: '⏳ ' + preorderedText(PS).toUpperCase(), preorder: preorderText(PS).toUpperCase(), live: 'DLC · ' + PS.price + ' one-time', soon: soonText(PS).toUpperCase() + ' · ' + PS.price }[st];
  const txt = { owned: 'Everything is in your game.', preordered: preorderedText(PS) + ' — thanks! Everything in it opens in your game on release day.', preorder: 'Pre-order it now: your code is accepted straight away and the pack unlocks on ' + PS.releaseLabel + '. Nothing in it can be used before then.', live: 'Nothing in it can be used until you own it.', soon: soonText(PS) + ' — not on sale yet. Nothing in it can be used until it is released and owned.' }[st];
  return el('div', { class: 'panel dlcpack', 'data-pack-panel': 'passport', 'data-state': owned ? 'owned' : st === 'live' ? 'locked' : st },
    el('div', { class: 'dlcph' }, el('div', {}, el('h3', {}, PS.name.toUpperCase()), el('div', { class: 'dlctag' }, tag))),
    el('p', { class: 'hint' }, (p.roster || []).length + ' wrestlers from around the world and the ' + (A.name || 'stadium') + ' ring. ' + txt),
    owned ? el('div', { class: 'keys dlcok' }, '✓ In your game') : st === 'preordered' ? el('div', { class: 'keys dlcpreordered', 'data-preordered': 'passport' }, '✓ ' + preorderedText(PS)) : st === 'live' || st === 'preorder' ? el('div', { class: 'row' }, packBuyButton('passport'), btn('ENTER CODE', () => openRedeem(() => refresh()), { class: 'btn nav mini', 'data-key': 'dlc-code-passport' })) : el('div', { class: 'keys dlcsoontag', 'data-soon': 'passport' }, '⏳ ' + soonText(PS) + ' · ' + PS.price),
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
