// Packs + local saves. Packs are folders under data/packs/<id>/ listed in data/packs/index.json.
// User data (custom wrestlers, arenas, titles, promotions, title history, records, settings) lives in the save file —
// see save.js (one versioned JSON document per slot; local now, cloud later). Nothing here touches localStorage.
import { normWrestler, normArena, defaultBelt } from './data.js';
import * as SAVE from './save.js';
import { emptyRecord, applyRecords } from './records.js';
const K = { wrestlers: 'wrestlers', arenas: 'arenas', titles: 'titles', promos: 'promos', titleState: 'titleState', settings: 'settings', last: 'lastSetup', records: 'records' };
export const STORAGE_KEYS = K; export { SAVE };
const ls = { get(k, d) { return SAVE.get(k, d); }, set(k, v) { return SAVE.set(k, v); } };
export const DB = { packs: [], wrestlers: [], arenas: [], titles: [], promos: [] };
export async function loadAll(base = './data/packs/') {
  let ids = [];
  try { ids = (await (await fetch(base + 'index.json')).json()).packs || []; } catch (e) { console.warn('pack index missing', e); }
  const packs = [];
  for (const id of ids) { try { const p = await (await fetch(base + id + '/pack.json')).json(); p.id = p.id || id; p.base = base + id + '/';
    // optional drop-in images: logo.png, events/<slug>.png, belts/<id>.png
    p.logoUrl = p.logo ? p.base + p.logo : await probe(p.base + 'logo.png');
    packs.push(p); } catch (e) { console.warn('pack failed', id, e); } }
  DB.packs = packs; rebuild(); return DB;
}
async function probe(url) { try { const r = await fetch(url, { method: 'HEAD' }); return r.ok && /image/.test(r.headers.get('content-type') || '') ? url : null; } catch (e) { return null; } }
export function rebuild() {
  const custom = ls.get(K.wrestlers, []); const cIds = new Set(custom.map(w => w.id));
  DB.wrestlers = [...DB.packs.flatMap(p => (p.roster || []).filter(w => !cIds.has(w.id)).map(w => normWrestler(Object.assign({ promo: p.id }, w)))), ...custom.map(w => Object.assign(normWrestler(w), { custom: true }))];
  const ca = ls.get(K.arenas, []); DB.arenas = [...DB.packs.filter(p => p.arena).map(p => normArena(Object.assign({ promo: p.id }, p.arena))), ...(DB.packs.flatMap(p => (p.arenas || []).map(a => normArena(Object.assign({ promo: p.id }, a))))), ...ca.map(a => Object.assign(normArena(a), { custom: true }))];
  const ct = ls.get(K.titles, []); const ctIds = new Set(ct.map(t => t.id)); const state = ls.get(K.titleState, {});
  DB.titles = [...DB.packs.flatMap(p => (p.belts || []).filter(b => !ctIds.has(b.id)).map(b => Object.assign(defaultBelt(), { promo: p.id }, b))), ...ct.map(t => Object.assign(defaultBelt(), t, { custom: true }))];
  for (const t of DB.titles) if (state[t.id]) { t.holders = state[t.id].holders; t.history = state[t.id].history || []; }
  // promotions: packs first; a local promo with the same id overrides the pack's name/colours/logo (the pack stays untouched)
  const cp = ls.get(K.promos, []); const cpIds = new Map(cp.map(p => [p.id, p]));
  DB.promos = [...DB.packs.map(p => { const base = { id: p.id, name: p.name, short: p.short, colors: p.colors, logoUrl: p.logoUrl, events: p.events || [], pack: true, arenaId: p.arena && p.arena.id }; const o = cpIds.get(p.id); return o ? Object.assign(base, o, { logoUrl: o.logo || p.logoUrl, pack: true, override: true }) : base; }),
    ...cp.filter(p => !DB.packs.some(k => k.id === p.id)).map(p => Object.assign({}, p, { logoUrl: p.logo || '', custom: true }))];
}
export function wrestler(id) { return DB.wrestlers.find(w => w.id === id); }
export function promo(id) { return DB.promos.find(p => p.id === id); }
export function saveWrestler(w) { const list = ls.get(K.wrestlers, []); const i = list.findIndex(x => x.id === w.id); const c = JSON.parse(JSON.stringify(w)); delete c.custom; if (i >= 0) list[i] = c; else list.push(c); const ok = ls.set(K.wrestlers, list); rebuild(); return ok; }
export function deleteWrestler(id) { ls.set(K.wrestlers, ls.get(K.wrestlers, []).filter(w => w.id !== id)); rebuild(); }
export function saveArena(a) { a = JSON.parse(JSON.stringify(a)); delete a.custom; const list = ls.get(K.arenas, []); const i = list.findIndex(x => x.id === a.id); if (i >= 0) list[i] = a; else list.push(a); ls.set(K.arenas, list); rebuild(); }
export function deleteArena(id) { ls.set(K.arenas, ls.get(K.arenas, []).filter(a => a.id !== id)); rebuild(); }
export function saveTitle(t) { t = JSON.parse(JSON.stringify(t)); delete t.custom; const list = ls.get(K.titles, []); const i = list.findIndex(x => x.id === t.id); if (i >= 0) list[i] = t; else list.push(t); ls.set(K.titles, list); setTitleState(t.id, t.holders, t.history); rebuild(); }
export function deleteTitle(id) { ls.set(K.titles, ls.get(K.titles, []).filter(a => a.id !== id)); rebuild(); }
export function setTitleState(id, holders, history) { const s = ls.get(K.titleState, {}); s[id] = { holders, history: (history || []).slice(-200) }; ls.set(K.titleState, s); rebuild(); }
export function deletePromo(id) { ls.set(K.promos, ls.get(K.promos, []).filter(a => a.id !== id)); rebuild(); }
export function savePromo(p) { p = JSON.parse(JSON.stringify(p)); for (const k of ['custom', 'pack', 'override', 'logoUrl']) delete p[k]; const list = ls.get(K.promos, []); const i = list.findIndex(x => x.id === p.id); if (i >= 0) list[i] = p; else list.push(p); ls.set(K.promos, list); rebuild(); }
export function settings() { return Object.assign({ bars: false, tags: 'name', entrances: true, sfx: 0.8, music: 0.55, crowd: 0.6, difficulty: 'normal', touch: 'auto' }, ls.get(K.settings, {})); }
export function saveSettings(s) { ls.set(K.settings, s); }
export function lastSetup() { return ls.get(K.last, null); }
export function saveLastSetup(s) { ls.set(K.last, s); }
export function exportCode(obj) { return 'WW27:' + btoa(unescape(encodeURIComponent(JSON.stringify(obj)))); }
export function importCode(code) { code = (code || '').trim(); if (code.startsWith('WW27:')) code = code.slice(5); try { return JSON.parse(decodeURIComponent(escape(atob(code)))); } catch (e) { try { return JSON.parse(code); } catch (e2) { return null; } } }
/** Bytes used by WrestleWorld's local saves (images are stored as small data URLs). */
export function storageUsed() { return SAVE.bytes(); }
// ---- universe: per-wrestler records ----
export function records() { return ls.get(K.records, {}); }
export function recordOf(id) { return Object.assign(emptyRecord(), records()[id] || {}); }
/** store a finished match in every participant's record (see records.js) */
export function recordMatch(entry) { SAVE.update(K.records, r => applyRecords(r, entry)); }
/** after a slot switch / import: reload derived DB lists */
SAVE.onChange((d, sections) => { if (sections.length > 1) try { rebuild(); } catch (e) { } });
