// The save file. EVERY piece of player data goes through this module: creations (wrestlers, belts, rings, promotions),
// the championship universe (title holders + lineage), win/loss records, settings, controls and the last match setup.
//
// Shape (versioned JSON, one document per save slot):
//   { format: 'ww27-save', version: SAVE_VERSION, slot, name, created, updated, rev,
//     data: { wrestlers: [], arenas: [], titles: [], promos: [], titleState: {id:{holders,history}},
//             records: {wrestlerId:{w,l,d,matches,titles:[...],last:[...]}}, settings: {}, controls: null, lastSetup: null,
//             signings: {wrestlerId: promoId} (pack wrestlers moved/signed to another promotion; pack files untouched),
//             dlc: {packId: {code, hash, at, owner|verified, revoked?}} (paid DLC unlock codes, see dlc.js; carried into every slot) } }
//
// Backends: LocalBackend (localStorage, now). A CloudBackend (Phase 3.5: Worker API + D1, see TODO.md "Accounts & cloud
// save") implements the same 3 calls — load(slot) / store(slot, doc) / list() — and merges by `rev` + `updated`.
// The game never touches localStorage directly; it calls get/set/update below. `onChange` listeners fire after
// every write so a sync layer can push the dirty document later.
export const SAVE_VERSION = 3;
export const SAVE_FORMAT = 'ww27-save';
export const SECTIONS = ['wrestlers', 'arenas', 'titles', 'promos', 'titleState', 'records', 'settings', 'controls', 'lastSetup', 'tournaments', 'trophies', 'trophyState', 'contenders', 'signings', 'dlc'];
const DEFAULTS = { wrestlers: [], arenas: [], titles: [], promos: [], titleState: {}, records: {}, settings: {}, controls: null, lastSetup: null, tournaments: [], trophies: [], trophyState: {}, contenders: {}, signings: {}, dlc: {} };
// pre-save-file keys (Phase 1–2) → migrated into the first slot once
const LEGACY = { wrestlers: 'ww27.wrestlers', arenas: 'ww27.arenas', titles: 'ww27.titles', promos: 'ww27.promos', titleState: 'ww27.titleState', settings: 'ww27.settings', lastSetup: 'ww27.lastSetup', controls: 'ww27.controls' };
const INDEX_KEY = 'ww27.saveIndex', SLOT_KEY = s => 'ww27.save.' + s;

export class LocalBackend {
  constructor(store) { this.s = store || (typeof localStorage !== 'undefined' ? localStorage : memStore()); }
  load(slot) { try { const v = this.s.getItem(SLOT_KEY(slot)); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  store(slot, doc) { try { this.s.setItem(SLOT_KEY(slot), JSON.stringify(doc)); return true; } catch (e) { console.warn('save failed', e); return false; } }
  remove(slot) { try { this.s.removeItem(SLOT_KEY(slot)); } catch (e) { } }
  index() { try { return JSON.parse(this.s.getItem(INDEX_KEY) || 'null'); } catch (e) { return null; } }
  setIndex(ix) { try { this.s.setItem(INDEX_KEY, JSON.stringify(ix)); } catch (e) { } }
  legacy(k) { try { const v = this.s.getItem(k); return v ? JSON.parse(v) : undefined; } catch (e) { return undefined; } }
  size(slot) { try { return (this.s.getItem(SLOT_KEY(slot)) || '').length; } catch (e) { return 0; } }
}
/** a localStorage view with every key under `prefix` (accounts: each signed-in account keeps its own copy on the device, 'ww27.u.<id>.') */
export function prefixStore(prefix, base) { const b = base || (typeof localStorage !== 'undefined' ? localStorage : memStore());
  return { prefix, getItem: k => b.getItem(prefix + k), setItem: (k, v) => b.setItem(prefix + k, v), removeItem: k => b.removeItem(prefix + k) }; }
export function memStore() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }

export function newSave(slot = 'slot1', name = 'Save 1') { const now = new Date().toISOString(); return { format: SAVE_FORMAT, version: SAVE_VERSION, slot, name, created: now, updated: now, rev: 0, data: JSON.parse(JSON.stringify(DEFAULTS)) }; }
/** Bring any older/partial document up to the current version (add new sections, keep unknown ones). */
export function migrate(doc) { if (!doc || doc.format !== SAVE_FORMAT) return null; const o = JSON.parse(JSON.stringify(doc)); o.data = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), o.data || {});
  // v0 → v1: nothing to transform. v1 → v2 (2026-12-28): WarGames was renamed WarCage (match-type id 'wargames' → 'warcage'),
  // new sections tournaments / trophies / trophyState / contenders (added empty by DEFAULTS above).
  if ((o.version || 0) < 2) { const fix = s => typeof s === 'string' ? s.replace(/WarGames/g, 'WarCage').replace(/^wargames$/, 'warcage') : s; const D = o.data;
    if (D.lastSetup && D.lastSetup.rules) D.lastSetup.rules.type = fix(D.lastSetup.rules.type);
    for (const r of Object.values(D.records || {})) for (const x of r.last || []) { x.type = fix(x.type); x.method = fix(x.method); }
    for (const st of Object.values(D.titleState || {})) for (const h of st.history || []) { h.event = fix(h.event); h.method = fix(h.method); } }
  // v2 → v3 (2026-12-29): new section dlc (paid DLC unlock codes; added empty by DEFAULTS above).
  o.version = SAVE_VERSION; o.rev = o.rev || 0; return o; }

let backend = null, doc = null, listeners = [];
export function initSave(b) { backend = b || new LocalBackend(); let ix = backend.index();
  if (!ix) { ix = { current: 'slot1', slots: [{ slot: 'slot1', name: 'Save 1' }] }; const d = newSave('slot1', 'Save 1'); let any = false; // one-time migration from the Phase 1–2 keys
    for (const [k, key] of Object.entries(LEGACY)) { const v = backend.legacy(key); if (v !== undefined) { d.data[k] = v; any = true; } } if (any) d.migratedFrom = 'phase2-keys';
    backend.store('slot1', d); backend.setIndex(ix); }
  doc = migrate(backend.load(ix.current)) || newSave(ix.current, (ix.slots.find(s => s.slot === ix.current) || {}).name || ix.current); return doc; }
function ensure() { if (!doc) initSave(); }
export function get(section, dflt) { ensure(); const v = doc.data[section]; return v === undefined || v === null ? (dflt !== undefined ? dflt : DEFAULTS[section]) : v; }
export function set(section, value) { ensure(); doc.data[section] = value; return commit([section]); }
/** read-modify-write one section */
export function update(section, fn) { const v = JSON.parse(JSON.stringify(get(section))); const r = fn(v); return set(section, r === undefined ? v : r); }
function commit(sections) { doc.updated = new Date().toISOString(); doc.rev = (doc.rev || 0) + 1; if (sections && sections.length) { doc.secAt = Object.assign({}, doc.secAt); for (const k of sections) doc.secAt[k] = doc.updated; } /* per-section time: cloud-save conflicts keep the newer section */ const ok = backend.store(doc.slot, doc); for (const f of listeners) try { f(doc, sections); } catch (e) { } return ok; }
export function onChange(f) { listeners.push(f); return () => { listeners = listeners.filter(x => x !== f); }; }
export function current() { ensure(); return doc; }
export function bytes() { ensure(); return backend.size(doc.slot); }
// ---- save slots ----
export function slots() { ensure(); return backend.index().slots.map(s => Object.assign({}, s, { current: s.slot === doc.slot })); }
export function createSlot(name, copyCurrent = false) { ensure(); const ix = backend.index(); let n = ix.slots.length + 1; while (ix.slots.some(s => s.slot === 'slot' + n)) n++; const slot = 'slot' + n;
  const d = copyCurrent ? Object.assign(JSON.parse(JSON.stringify(doc)), { slot, name: name || 'Save ' + n, created: new Date().toISOString(), rev: 0 }) : newSave(slot, name || 'Save ' + n);
  d.data.dlc = carryDlc(doc.data.dlc, d.data.dlc); // a bought DLC belongs to the player, not to one slot
  backend.store(slot, d); ix.slots.push({ slot, name: d.name }); backend.setIndex(ix); ixChanged(); return slot; }
export function switchSlot(slot) { ensure(); const ix = backend.index(); if (!ix.slots.some(s => s.slot === slot)) return false; ix.current = slot; backend.setIndex(ix); ixChanged(); const had = doc && doc.data.dlc; doc = migrate(backend.load(slot)) || newSave(slot); const dl = carryDlc(had, doc.data.dlc); if (JSON.stringify(dl) !== JSON.stringify(doc.data.dlc || {})) { doc.data.dlc = dl; backend.store(doc.slot, doc); } for (const f of listeners) try { f(doc, SECTIONS); } catch (e) { } return true; }
export function renameSlot(slot, name) { const ix = backend.index(); const s = ix.slots.find(x => x.slot === slot); if (!s) return; s.name = name; backend.setIndex(ix); ixChanged(); if (doc.slot === slot) { doc.name = name; commit([]); } }
export function deleteSlot(slot) { const ix = backend.index(); if (ix.slots.length <= 1) return false; ix.slots = ix.slots.filter(s => s.slot !== slot); backend.remove(slot); if (ix.current === slot) ix.current = ix.slots[0].slot; backend.setIndex(ix); ixChanged(); if (doc.slot === slot) switchSlot(ix.current); return true; }
// ---- whole-save export / import (kept when cloud saves arrive) ----
export function exportSave() { ensure(); return JSON.parse(JSON.stringify(doc)); }
/** import a whole save: 'replace' the current slot, or 'merge' (union of creations by id, newer title state wins, records summed) */
export function importSave(d, mode = 'replace') { const m = migrate(d); if (!m) return false; ensure();
  if (mode === 'replace') { m.data.dlc = carryDlc(doc.data.dlc, m.data.dlc); doc.data = m.data; return commit(SECTIONS); } // an older save without the code keeps the DLC
  doc.data = mergeData(doc.data, m.data); return commit(SECTIONS); }
/** Merge two save `data` objects (used by import-merge now and by the first-sign-in upload later). */
export function mergeData(a, b) { const o = JSON.parse(JSON.stringify(a)); const byId = (x, y) => { const m = new Map((x || []).map(i => [i.id, i])); for (const i of y || []) m.set(i.id, i); return [...m.values()]; };
  for (const k of ['wrestlers', 'arenas', 'titles', 'promos', 'tournaments', 'trophies']) o[k] = byId(o[k], b[k]);
  o.trophyState = Object.assign({}, o.trophyState); for (const [id, st] of Object.entries(b.trophyState || {})) { const mine = o.trophyState[id]; if (!mine || (st.history || []).length >= (mine.history || []).length) o.trophyState[id] = st; }
  o.contenders = Object.assign({}, b.contenders, a.contenders); o.signings = Object.assign({}, b.signings, a.signings); o.dlc = carryDlc(a.dlc, b.dlc);
  o.titleState = Object.assign({}, o.titleState); for (const [id, st] of Object.entries(b.titleState || {})) { const mine = o.titleState[id]; if (!mine || (st.history || []).length >= (mine.history || []).length) o.titleState[id] = st; }
  o.records = Object.assign({}, o.records); for (const [id, r] of Object.entries(b.records || {})) { const m = o.records[id]; o.records[id] = m ? { w: m.w + r.w, l: m.l + r.l, d: m.d + r.d, matches: m.matches + r.matches, titles: [...(m.titles || []), ...(r.titles || [])], last: [...(r.last || []), ...(m.last || [])].slice(0, 10) } : r; }
  o.settings = Object.assign({}, b.settings, a.settings); o.controls = a.controls || b.controls; o.lastSetup = a.lastSetup || b.lastSetup; return o; }
/** union of two `dlc` sections: every pack owned in either stays owned (a non-revoked entry wins over a revoked one) */
export function carryDlc(a, b) { const o = Object.assign({}, a || {}); for (const [k, v] of Object.entries(b || {})) { if (!v || !v.code) continue; const m = o[k]; if (!m || !m.code || (m.revoked && !v.revoked)) o[k] = v; } return JSON.parse(JSON.stringify(o)); }
/** owner testing (Options → DLC → Remove code): drop a pack's code from EVERY slot so the lock can be seen again */
export function forgetDlc(pack) { ensure(); const ix = backend.index(); for (const sl of ix.slots) { const d = sl.slot === doc.slot ? doc : migrate(backend.load(sl.slot)); if (!d || !d.data.dlc || !d.data.dlc[pack]) continue; delete d.data.dlc[pack]; if (d === doc) commit(['dlc']); else backend.store(sl.slot, d); } }

// ---- cloud-save hooks (src/data/accounts.js) ----
// The sync layer reads/writes whole slot documents and the slot index through the same backend, and is told about slot-list changes.
let ixListeners = [];
export function onIndexChange(f) { ixListeners.push(f); return () => { ixListeners = ixListeners.filter(x => x !== f); }; }
function ixChanged() { for (const f of ixListeners) try { f(); } catch (e) { } }
export function backendOf() { return backend; }
export function readSlot(slot) { ensure(); return slot === doc.slot ? JSON.parse(JSON.stringify(doc)) : migrate(backend.load(slot)); }
export function readIndex() { ensure(); return JSON.parse(JSON.stringify(backend.index())); }
/** store a document that came from the cloud (no rev bump, no secAt change); listeners get { remote: true } so it isn't sent back */
export function writeSlotRemote(slot, d) { ensure(); const m = migrate(d); if (!m) return false; m.slot = slot; backend.store(slot, m);
  if (doc && doc.slot === slot) { doc = m; for (const f of listeners) try { f(doc, SECTIONS, { remote: true }); } catch (e) { } } return true; }
/** replace the slot list from the cloud (keeps the current slot when it still exists) */
export function writeIndexRemote(ix) { ensure(); if (!ix || !Array.isArray(ix.slots) || !ix.slots.length) return; const cur = backend.index(); const o = { current: ix.slots.some(s => s.slot === cur.current) ? cur.current : ix.current, slots: ix.slots.map(s => ({ slot: s.slot, name: s.name })) };
  if (!o.slots.some(s => s.slot === o.current)) o.current = o.slots[0].slot; backend.setIndex(o); if (doc.slot !== o.current) { doc = migrate(backend.load(o.current)) || newSave(o.current); for (const f of listeners) try { f(doc, SECTIONS, { remote: true }); } catch (e) { } } }
/** merge used the FIRST time a device that already has progress signs in: keeps the bigger / newer progress, never adds the same matches twice.
 *  Creations: union by id (the newer document's copy wins on the same id). Titles/trophies: the longer lineage. Records: per wrestler the one with
 *  more matches. Tournaments: union by id. Settings/controls/last setup: the newer document. DLC: union (every unlock kept). */
export function mergeProgress(a, b) { const A = migrate(a), B = migrate(b); if (!A) return B; if (!B) return A;
  const newer = Date.parse(B.updated || 0) > Date.parse(A.updated || 0) ? B : A, older = newer === A ? B : A; const o = JSON.parse(JSON.stringify(newer)); const N = newer.data, O = older.data, D = o.data;
  const byId = (x, y) => { const m = new Map((y || []).map(i => [i && i.id, i])); for (const i of x || []) m.set(i && i.id, i); return [...m.values()].filter(Boolean); }; // x = newer wins
  for (const k of ['wrestlers', 'arenas', 'titles', 'promos', 'tournaments', 'trophies']) D[k] = byId(N[k], O[k]);
  for (const k of ['titleState', 'trophyState']) { D[k] = Object.assign({}, O[k], N[k]); for (const [id, st] of Object.entries(O[k] || {})) { const n = (N[k] || {})[id]; if (n && (st.history || []).length > (n.history || []).length) D[k][id] = st; } }
  D.records = Object.assign({}, O.records, N.records); for (const [id, r] of Object.entries(O.records || {})) { const n = (N.records || {})[id]; if (n && (r.matches || 0) > (n.matches || 0)) D.records[id] = r; }
  D.contenders = Object.assign({}, O.contenders, N.contenders); D.signings = Object.assign({}, O.signings, N.signings);
  D.settings = Object.assign({}, O.settings, N.settings); D.controls = N.controls || O.controls; D.lastSetup = N.lastSetup || O.lastSetup; D.dlc = carryDlc(N.dlc, O.dlc);
  for (const k of Object.keys(O)) if (!(k in D)) D[k] = O[k];
  o.rev = Math.max(A.rev || 0, B.rev || 0) + 1; o.updated = new Date().toISOString(); o.secAt = Object.assign({}, older.secAt, newer.secAt); return o; }
/** two copies of the same save changed on two devices since the last sync: last write wins PER SECTION (secAt), DLC unlocks are a union */
export function resolveConflict(local, remote) { const L = migrate(local), R = migrate(remote); if (!L) return R; if (!R) return L; const o = JSON.parse(JSON.stringify(R)); const la = L.secAt || {}, ra = R.secAt || {};
  const t = (m, k, d) => Date.parse(m[k] || d.updated || 0) || 0; o.secAt = Object.assign({}, ra);
  for (const k of new Set([...Object.keys(L.data), ...Object.keys(R.data)])) { if (k === 'dlc') continue; if (t(la, k, L) > t(ra, k, R)) { o.data[k] = L.data[k]; if (la[k]) o.secAt[k] = la[k]; } }
  o.data.dlc = carryDlc(R.data.dlc, L.data.dlc); o.rev = Math.max(L.rev || 0, R.rev || 0) + 1; o.updated = new Date(Math.max(Date.parse(L.updated || 0) || 0, Date.parse(R.updated || 0) || 0, Date.now())).toISOString(); o.name = L.name || R.name; return o; }
/** true when a save holds anything a player made or played (a fresh, untouched save is not worth merging) */
export function hasProgress(d) { const m = migrate(d); if (!m) return false; const D = m.data; return ['wrestlers', 'arenas', 'titles', 'promos', 'tournaments', 'trophies'].some(k => (D[k] || []).length) || Object.keys(D.records || {}).length > 0 || Object.keys(D.titleState || {}).length > 0 || Object.keys(D.dlc || {}).length > 0 || Object.keys(D.settings || {}).length > 0 || !!D.lastSetup; }
