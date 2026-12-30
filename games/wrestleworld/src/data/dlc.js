// Paid DLC packs (owner, Chase 2026-12-29 5:27 AM ET): "Let's make the game free, but the One More Run DLC pack will be $2.25."
// The base game costs nothing. A pack with `dlc: true` in its pack.json (One More Run, id 'omr') stays LOCKED until the save
// holds an accepted unlock code: locked wrestlers are left out of DB.wrestlers (so no picker, random fill, CPU vs CPU,
// battle royal or tournament can use them) and kept in DB.locked for the roster picker's lock tiles (store.rebuild()).
// DOM-free apart from the optional fetch/crypto globals (Node 18+ has both, so tests/dlc.mjs runs it in Node).
//
// Unlock codes look like WWOMR-XXXX-XXXX-XXXX. A code is accepted when sha256('ww-omr-code-v1|' + code without dashes)[:24]
// is either an owner hash below (works offline) or in the paid-only list the Square sync publishes (CODES_URL; the cable
// repo's scripts/wrestleworld_square.py writes it every 15 min: paid, captured, unrefunded payments only). The accepted code
// is stored in the save's `dlc` section ({ omr: { code, hash, at, owner|verified } }), so it survives export/import and is
// carried into other save slots. A code from the online list is re-checked when the list can be read: a refunded code
// (hash gone from the list) locks the pack again. Honest limit: this is a browser game, so it is honor-system.
import * as SAVE from './save.js';

export const CODE_SALT = 'ww-omr-code-v1|';
export const CODE_ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODES_URL = 'https://raw.githubusercontent.com/chasebdillard-ai/cable/main/store/wrestleworld-codes.json';
/** Passport Pack display name (owner 2026-12-29: "Passport Pack"; was the working name "DLC Pack 2"). Rename it HERE — the DLC screen,
 *  Coming soon card, previews, picker lock tiles, Options → DLC and the roster tab all read PACKS.passport.name. */
export const PASSPORT_NAME = 'Passport Pack';
/** DLC pack #3 display name (owner 2026-12-30: "Honor the Legacy Pack"; internal id stays 'dlc3'). Rename it HERE — the DLC screen card, preview,
 *  picker lock tiles + GET IT FREE button, Options → DLC, toasts and the roster tab all read PACKS.dlc3.name (store.rebuild uses it for the promo name). */
export const DLC3_NAME = 'Honor the Legacy Pack';
/** DLC pack #3 price: null = FREE (owner 2026-12-30: free, like Total Nonstop Pack — claimed with GET IT FREE, never a checkout or Square link).
 *  Nothing shows a price while this is null. */
export const DLC3_PRICE = null;
/** per pack: code prefix, name, price and the owner's private test code hashes (the codes themselves are not in the repo) */
export const PACKS = {
  omr: { id: 'omr', name: 'One More Run', prefix: 'WWOMR', price: '$2.25', button: 'One More Run DLC – $2.25',
    ownerHashes: ['d9291ba6af986125a7e1d987'] },
  // FREE DLC (owner 2026-12-29): classic TNA belts, the iMPACT! Zone (2007) ring and Team 3D. Locked until the player presses
  // GET IT FREE on the DLC screen (claimFree) — no code, no payment. Players see the name "Total Nonstop Pack"; the id stays 'ctna'.
  ctna: { id: 'ctna', name: 'Total Nonstop Pack', free: true, button: 'Total Nonstop Pack – Get it free' },
  // PAID DLC, $2.25, LATER RELEASE (owner 2026-12-29; internal id 'passport'): Giant Bernard, Jeff Hardy (2003), Ultimo Dragon (2004), DDP (TNA 2005),
  // Awesome Kong (TNA 2008) + the AEW ALL IN: London (2026) ring. Locked until owned. SALES ARE OFF ("Coming soon", no buy button, no payment link):
  // see packSales() and the "packs.passport" block of src/store.json for the switch. The owner's private test code (offline hash below) unlocks it now.
  passport: { id: 'passport', get name() { return PASSPORT_NAME; }, prefix: 'WWPSP', price: '$2.25', get button() { return PASSPORT_NAME + ' DLC – $2.25'; }, comingSoon: true,
    release: '2027-02-14', releaseLabel: 'February 14, 2027', // owner 2026-12-30: release date (copy only — sales still follow packSales / store.json)
    ownerHashes: ['1de46b5802ec282452bb8082'] },
  // FREE DLC, LATER RELEASE (owner 2026-12-30; internal id 'dlc3', players see DLC3_NAME): Sting (AEW 2026), Eddie Guerrero (2005), Jay Briscoe (ROH 2014),
  // Kevin Steen (ROH 2014), The Prototype (OVW 2001), Kal Herro (OVW 2026), 3 photo belts (ROH World 2012, OVW Heavyweight Modern + Classic) and the OVW
  // Davis Arena (2026) ring. Locked until claimed free (GET IT FREE, like Total Nonstop Pack) — and claimFree refuses it before `releaseAt`, so until
  // then the DLC screen and lock tiles read "Coming April 2, 2027". No price, no checkout, no Square link, ever. The owner's private test code (prefix
  // WWHTL, offline hash below; the code itself is not in the repo) unlocks it now for testing.
  dlc3: { id: 'dlc3', get name() { return DLC3_NAME; }, free: true, comingSoon: true, prefix: 'WWHTL', get price() { return DLC3_PRICE; },
    get button() { return DLC3_NAME + ' – Get it free'; },
    release: '2027-04-02', releaseLabel: 'April 2, 2027', releaseAt: '2027-04-02T00:00:00-04:00', // Fri Apr 2, 2027, 12:00 AM ET (EDT) — the claim opens then
    ownerHashes: ['ff49ba723cbfc7b8daa60cdb'] }
};
/** true once a pack with a release time (`releaseAt`) is out; packs without one are always released */
export function released(pack, now = Date.now()) { const P = PACKS[pack]; if (!P || !P.releaseAt) return !!P; return now >= Date.parse(P.releaseAt); }
// store switch (src/store.json, like Silent Oath's site/store.json): off | auto | live. Loaded by loadStoreConfig().
export const STORE_DEFAULT = { mode: 'off', launch: '2027-01-04T22:00:00Z', launch_label: 'Mon Jan 4, 5:00 PM ET', checkout_url: '', purchase_url: './purchase/' };
let storeCfg = Object.assign({}, STORE_DEFAULT);
export function setStoreConfig(c) { storeCfg = Object.assign({}, STORE_DEFAULT, c || {}); return storeCfg; }
export function storeConfig() { return storeCfg; }
export async function loadStoreConfig(url = './store.json') { try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) setStoreConfig(await r.json()); } catch (e) { } return storeCfg; }
// >>> SALES SWITCH for later-release packs (Passport Pack). Sales stay OFF until the owner turns them on: nothing here creates a payment link.
// To open sales later: make the Square payment link ($2.25), then in src/store.json set packs.passport = { "sales": "live", "checkout_url": "https://square.link/u/…" }
// (or "sales": "auto" + "release": "<ISO date>" to open at a set time), add the WWPSP code sync to the cable repo's scripts/wrestleworld_square.py so paid
// codes reach CODES_URL, and rebuild (the service worker caches store.json). tests/passport.mjs fails while sales are on, so update it in the same change.
/** sale state of one paid pack: 'live' = buy button opens checkout; 'soon' = "Coming soon" card (price shown, no buy button); 'off' = nothing to buy */
export function packSales(pack, now = Date.now()) { const P = PACKS[pack]; if (!P || P.free) return 'off'; /* free packs (Total Nonstop, Honor the Legacy) are never sold: no checkout, ever */ if (pack === 'omr') return storeState(now);
  const c = (storeCfg.packs || {})[pack] || {}; if (c.checkout_url && (c.sales === 'live' || (c.sales === 'auto' && c.release && now >= Date.parse(c.release)))) return 'live'; return P.comingSoon ? 'soon' : 'off'; }
export function packCheckout(pack) { return pack === 'omr' ? storeCfg.checkout_url : (((storeCfg.packs || {})[pack] || {}).checkout_url || ''); }
/** 'off' = no buy button; 'soon' = auto mode before launch (button shows the launch date, not clickable); 'live' = buy */
export function storeState(now = Date.now()) { const m = storeCfg.mode; if (m === 'live') return storeCfg.checkout_url ? 'live' : 'off';
  if (m === 'auto') { if (!storeCfg.checkout_url) return 'off'; return now >= Date.parse(storeCfg.launch) ? 'live' : 'soon'; } return 'off'; }

export function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
export function packForCode(c) { const n = normCode(c); return Object.values(PACKS).find(p => n.startsWith(p.prefix)) || null; }
export function shapeOK(c, pack = 'omr') { const P = PACKS[pack]; const n = normCode(c); if (!P || !n.startsWith(P.prefix) || n.length !== P.prefix.length + 12) return false; for (const ch of n.slice(P.prefix.length)) if (!CODE_ALPHA.includes(ch)) return false; return true; }
export function prettyCode(c) { const n = normCode(c); const P = packForCode(n); if (!P) return n; const b = n.slice(P.prefix.length); return P.prefix + '-' + b.slice(0, 4) + '-' + b.slice(4, 8) + '-' + b.slice(8, 12); }
export async function codeHash(c) { const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(CODE_SALT + normCode(c)));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('').slice(0, 24); }

const dlcData = () => SAVE.get('dlc', {}) || {};
/** true when this save owns the pack (accepted code, not refunded) */
export function owned(pack = 'omr') { const o = dlcData()[pack]; return !!(o && o.code && !o.revoked); }
export function ownedCode(pack = 'omr') { const o = dlcData()[pack]; return o && o.code && !o.free ? prettyCode(o.code) : null; }
/** pack ids that exist as DLC and are not owned */
export function lockedPackIds(packs) { return (packs || []).filter(p => p.dlc && !owned(p.id)).map(p => p.id); }

/** unlock a FREE pack: stored like a paid unlock ({ code: 'FREE', free: true }) so it persists, is carried into new slots and kept on export/import */
export function claimFree(pack, now = Date.now()) { const P = PACKS[pack]; if (!P || !P.free) return { ok: false, message: 'That pack is not free.' };
  if (!released(pack, now)) return { ok: false, soon: true, message: P.name + ' is coming ' + P.releaseLabel + ' — free from then.' }; // later-release free pack (Honor the Legacy): nothing to claim before its date
  SAVE.update('dlc', d => { if (!(d[pack] && d[pack].code)) d[pack] = { code: 'FREE', free: true, at: new Date().toISOString() }; return d; }); return { ok: true, pack, message: P.name + ' unlocked.' }; }
export function isFree(pack) { return !!(PACKS[pack] && PACKS[pack].free); }

async function fetchList(url = CODES_URL) { const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (!j || !Array.isArray(j.hashes)) throw new Error('bad list'); return j; }

/** Try an unlock code. Resolves { ok, pack, message }. On success the code is stored in the save. */
export async function redeem(code, opts = {}) {
  const P = packForCode(code);
  if (!P || !shapeOK(code, P.id)) return { ok: false, message: 'That isn’t an unlock code. Codes look like WWOMR-XXXX-XXXX-XXXX (One More Run).' };
  const h = await codeHash(code); const pretty = prettyCode(code); const at = new Date().toISOString();
  if (P.ownerHashes.includes(h)) { SAVE.update('dlc', d => { d[P.id] = { code: pretty, hash: h, at, owner: true }; return d; }); return { ok: true, pack: P.id, message: P.name + ' unlocked.' }; }
  if (P.free) return { ok: false, message: P.name + ' is free' + (released(P.id) ? ' — tap GET IT FREE on the DLC screen; no code needed.' : ' from ' + P.releaseLabel + ' — no code needed.') }; // free packs never take a bought code
  if (packSales(P.id) !== 'live' && P.id !== 'omr') return { ok: false, message: P.name + ' isn’t on sale yet — it’s coming soon' + (P.releaseLabel ? ' (' + P.releaseLabel + ')' : '') + '.' }; // later-release pack: only the owner's test code works until sales open
  let list; try { list = await fetchList(opts.url); } catch (e) { return { ok: false, message: 'Couldn’t reach the store to check the code. Check your connection and try again.' }; }
  if (!list.hashes.includes(h)) return { ok: false, message: 'Code not found. If you just paid, it can take up to 15 minutes to appear. Check it on the purchase page.' };
  SAVE.update('dlc', d => { d[P.id] = { code: pretty, hash: h, at, verified: true }; return d; });
  return { ok: true, pack: P.id, message: P.name + ' unlocked. Thanks for your support!' };
}
/** Re-check stored online codes against the paid-only list (refund -> locked again; a later valid list unlocks again).
 *  Owner codes are never re-checked. Returns true when something changed. Network errors change nothing. */
export async function recheck(opts = {}) {
  const d = dlcData(); const ids = Object.keys(d).filter(id => d[id] && d[id].code && !d[id].owner && !d[id].free && !(PACKS[id] && PACKS[id].free)); if (!ids.length) return false;
  let list; try { list = await fetchList(opts.url); } catch (e) { return false; }
  let changed = false;
  SAVE.update('dlc', x => { for (const id of ids) { const o = x[id]; if (!o) continue; const ok = list.hashes.includes(o.hash); if (!ok && !o.revoked) { o.revoked = true; changed = true; } else if (ok && o.revoked) { delete o.revoked; changed = true; } } return x; });
  return changed;
}
/** remove a pack's code from every save slot (Options → DLC → Remove code; owner testing) */
export function forget(pack = 'omr') { SAVE.forgetDlc(pack); }
