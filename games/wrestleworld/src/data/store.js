// Packs + local saves. Packs are folders under data/packs/<id>/ listed in data/packs/index.json.
// User data (custom wrestlers, arenas, titles, promotions, title history, records, settings) lives in the save file —
// see save.js (one versioned JSON document per slot; local now, cloud later). Nothing here touches localStorage.
import { normWrestler, normArena, defaultBelt } from './data.js';
import * as SAVE from './save.js';
import { emptyRecord, applyRecords } from './records.js';
import { applyTitleResult, vacate, localDate } from './titles.js';
import { outcome as tourneyOutcome } from './tournament.js';
import { defaultTrophy } from './trophy.js';
import * as DLC from './dlc.js';
import { presentationOf } from './presentation.js';
export { DLC };
const K = { wrestlers: 'wrestlers', arenas: 'arenas', titles: 'titles', promos: 'promos', titleState: 'titleState', settings: 'settings', last: 'lastSetup', records: 'records' };
export const STORAGE_KEYS = K; export { SAVE };
const ls = { get(k, d) { return SAVE.get(k, d); }, set(k, v) { return SAVE.set(k, v); } };
export const DB = { packs: [], allPacks: [], wrestlers: [], arenas: [], titles: [], promos: [], trophies: [], teams: [], shows: [], logos: [], locked: [], lockedPacks: [], lockedTitles: [], lockedArenas: [] };
export async function loadAll(base = './data/packs/') {
  let ids = [];
  try { ids = (await (await fetch(base + 'index.json')).json()).packs || []; } catch (e) { console.warn('pack index missing', e); }
  const packs = [];
  for (const id of ids) { try { const p = await (await fetch(base + id + '/pack.json')).json(); p.id = p.id || id; p.base = base + id + '/';
    // optional drop-in images: logo.png, events/<slug>.png, belts/<id>.png
    p.logoUrl = p.logo ? p.base + p.logo : await probe(p.base + 'logo.png');
    packs.push(p); } catch (e) { console.warn('pack failed', id, e); } }
  DB.allPacks = packs; rebuild(); return DB;
}
async function probe(url) { try { const r = await fetch(url, { method: 'HEAD' }); return r.ok && /image/.test(r.headers.get('content-type') || '') ? url : null; } catch (e) { return null; } }
/** promotion packs switched off in Options → Promotion packs (settings.packsOff); at least one pack always stays on */
export function packEnabled(id) { return !((ls.get(K.settings, {}) || {}).packsOff || []).includes(id); }
export function setPackEnabled(id, on) { const s = ls.get(K.settings, {}) || {}; const off = new Set(s.packsOff || []); if (on) off.delete(id); else off.add(id);
  if (DB.allPacks.length && DB.allPacks.every(p => off.has(p.id))) return false; s.packsOff = [...off]; ls.set(K.settings, s); rebuild(); return true; }
/** pack wrestler + its presentation override (music slot, entrance details; data/presentation.js) */
function withPresentation(w) { const o = presentationOf(w.id); if (!o) return w; const r = Object.assign({}, w); if (o.music) r.music = o.music; if (o.entrance) r.entrance = Object.assign({}, w.entrance || {}, o.entrance); if (o.look && w.look) { const L = Object.assign({}, w.look); for (const k in o.look) L[k] = o.look[k] && typeof o.look[k] === 'object' && !Array.isArray(o.look[k]) ? Object.assign({}, w.look[k] || {}, o.look[k]) : o.look[k]; r.look = L; } return r; }
export function rebuild() {
  { const off = new Set((ls.get(K.settings, {}) || {}).packsOff || []); const on = DB.allPacks.filter(p => !off.has(p.id)); DB.packs = on.length ? on : DB.allPacks.slice(0, 1); }
  // DLC packs not owned in this save (paid One More Run, free Total Nonstop Pack): nothing from them is usable until unlocked
  DB.lockedPacks = DLC.lockedPackIds(DB.packs); const lockedPack = new Set(DLC.lockedPackIds(DB.allPacks));
  // logo library for the ring editor: every pack logo + weekly-show logo (enabled or not), usable on any ring (locked DLC packs' logos only once unlocked)
  DB.logos = DB.allPacks.filter(p => !lockedPack.has(p.id)).flatMap(p => [p.logoUrl ? { label: (p.short || p.name) + ' logo', url: p.logoUrl, promo: p.id } : null, ...(p.shows || []).filter(s => s.logo).map(s => ({ label: s.name, url: s.logo, promo: p.id }))]).filter(Boolean);
  DB.shows = DB.packs.filter(p => !lockedPack.has(p.id)).flatMap(p => (p.shows || []).map(s => Object.assign({ promo: p.id }, s)));

  const custom = ls.get(K.wrestlers, []); const cIds = new Set(custom.map(w => w.id));
  DB.wrestlers = [...DB.packs.flatMap(p => (p.roster || []).filter(w => !cIds.has(w.id)).map(w => normWrestler(withPresentation(Object.assign({ promo: p.id }, w))))), ...custom.map(w => Object.assign(normWrestler(w), { custom: true }))];
  // signings (save section): a pack wrestler moved/signed to another promotion keeps its pack ('home') and shows under the new one
  const sg = ls.get('signings', {}) || {}; for (const w of DB.wrestlers) { const home = w.promo; w.home = home; if (sg[w.id] && !w.custom) w.promo = sg[w.id]; }
  // paid DLC (owner 2026-12-29: One More Run $2.25): a DLC pack's wrestlers stay out of DB.wrestlers until its code is in the save, so no
  // picker, random fill, CPU vs CPU, battle royal or tournament can use them; DB.locked keeps them for the picker's lock tiles.
  // A custom copy saved over a legend's id is locked too (no back door through the editor).
  const lockedIds = new Set(DB.packs.filter(p => DB.lockedPacks.includes(p.id)).flatMap(p => (p.roster || []).map(w => w.id)));
  DB.locked = DB.wrestlers.filter(w => lockedIds.has(w.id)).map(w => Object.assign(w, { locked: true, promo: w.custom ? w.promo : w.home }));
  if (DB.locked.length) DB.wrestlers = DB.wrestlers.filter(w => !lockedIds.has(w.id));
  DB.teams = DB.packs.flatMap(p => (p.teams || []).map(t => Object.assign({ promo: p.id }, t))).filter(t => !(t.members || []).some(id => lockedIds.has(id)) && !(t.manager && lockedIds.has(t.manager)));
  // free/paid DLC rings + belts (Total Nonstop Pack): kept out of DB.arenas / DB.titles until unlocked (a local override saved over a locked id stays locked too)
  const lockedArenaIds = new Set(DB.packs.filter(p => DB.lockedPacks.includes(p.id)).flatMap(p => [p.arena, ...(p.arenas || [])].filter(Boolean).map(a => a.id)));
  const lockedTitleIds = new Set(DB.packs.filter(p => DB.lockedPacks.includes(p.id)).flatMap(p => (p.belts || []).map(b => b.id)));
  const ca = ls.get(K.arenas, []); DB.arenas = [...DB.packs.filter(p => p.arena).map(p => normArena(Object.assign({ promo: p.id }, p.arena))), ...(DB.packs.flatMap(p => (p.arenas || []).map(a => normArena(Object.assign({ promo: p.id }, a))))), ...ca.map(a => Object.assign(normArena(a), { custom: true }))];
  DB.lockedArenas = DB.arenas.filter(a => lockedArenaIds.has(a.id)).map(a => Object.assign(a, { locked: true })); if (DB.lockedArenas.length) DB.arenas = DB.arenas.filter(a => !lockedArenaIds.has(a.id));
  const ct = ls.get(K.titles, []); const ctIds = new Set(ct.map(t => t.id)); const state = ls.get(K.titleState, {});
  DB.titles = [...DB.packs.flatMap(p => (p.belts || []).filter(b => !ctIds.has(b.id)).map(b => Object.assign(defaultBelt(), { promo: p.id }, b))), ...ct.map(t => Object.assign(defaultBelt(), t, { custom: true }))];
  DB.lockedTitles = DB.titles.filter(t => lockedTitleIds.has(t.id)).map(t => Object.assign(t, { locked: true })); if (DB.lockedTitles.length) DB.titles = DB.titles.filter(t => !lockedTitleIds.has(t.id));
  for (const t of DB.titles) if (state[t.id]) { t.holders = state[t.id].holders; t.history = state[t.id].history || []; }
  // trophies / cups (Phase 3.5): pack trophies + the player's own; winner history lives in trophyState (like titleState)
  const cr = ls.get('trophies', []); const crIds = new Set(cr.map(t => t.id)); const tst = ls.get('trophyState', {});
  DB.trophies = [...DB.packs.filter(p => !DB.lockedPacks.includes(p.id)).flatMap(p => (p.trophies || []).filter(t => !crIds.has(t.id)).map(t => Object.assign(defaultTrophy(), { promo: p.id }, t))), ...cr.map(t => Object.assign(defaultTrophy(), t, { custom: true }))];
  for (const t of DB.trophies) t.history = (tst[t.id] && tst[t.id].history) || t.history || [];
  // promotions: packs first; a local promo with the same id overrides the pack's name/colours/logo (the pack stays untouched)
  const cp = ls.get(K.promos, []); const cpIds = new Map(cp.map(p => [p.id, p]));
  DB.promos = [...DB.packs.filter(p => !(p.hidden && lockedPack.has(p.id))).map(p => { /* hidden DLC (unannounced pack): not listed until owned */ const base = { id: p.id, name: p.freeAgents ? (p.id !== 'omr' && DLC.PACKS[p.id] && DLC.PACKS[p.id].name) || p.label || 'Legends / Free Agents' : p.name, short: p.freeAgents ? p.labelShort || 'LEGENDS' : p.short, freeAgents: !!p.freeAgents, dlc: !!p.dlc, locked: DB.lockedPacks.includes(p.id), packName: p.name, colors: p.colors, logoUrl: p.logoUrl, events: p.events || [], shows: p.shows || [], real: !!p.real, pack: true, arenaId: p.arena && p.arena.id }; const o = cpIds.get(p.id); return o ? Object.assign(base, o, { logoUrl: o.logo || p.logoUrl, pack: true, override: true }) : base; }),
    ...cp.filter(p => !DB.packs.some(k => k.id === p.id)).map(p => Object.assign({}, p, { logoUrl: p.logo || '', custom: true }))];
}
export function wrestler(id) { return DB.wrestlers.find(w => w.id === id); }
/** a DLC wrestler that is locked in this save (not usable anywhere until the pack's code is entered) */
export function lockedWrestler(id) { return DB.locked.find(w => w.id === id) || null; }
/** a DLC ring / championship that is locked in this save (Total Nonstop Pack before GET IT FREE) */
export function lockedArena(id) { return (DB.lockedArenas || []).find(a => a.id === id) || null; }
export function lockedTitle(id) { return (DB.lockedTitles || []).find(t => t.id === id) || null; }
/** the DLC pack a locked wrestler / ring / title belongs to */
export function lockedPackOf(item) { return item ? (item.home || item.promo) : null; }
/** promotions that can sign wrestlers (every promotion except the Legends / Free Agents pool) */
export function companies() { return DB.promos.filter(p => !p.freeAgents && !p.locked); }
/** sign / move any wrestler (pack or custom) to promotion `promoId`; null or the wrestler's own pack = release back home.
 *  Pack wrestlers are recorded in the save's `signings` section (pack files untouched); custom wrestlers save their promo. */
export function signWrestler(id, promoId) { const w = wrestler(id); if (!w) return false; // locked DLC wrestlers are not in DB.wrestlers, so they can't be signed
  if (w.custom) { const c = JSON.parse(JSON.stringify(w)); c.promo = promoId || 'custom'; saveWrestler(c); return true; }
  SAVE.update('signings', sg => { if (!promoId || promoId === w.home) delete sg[id]; else sg[id] = promoId; return sg; }); rebuild(); return true; }
export function signings() { return ls.get('signings', {}) || {}; }
export function promo(id) { return DB.promos.find(p => p.id === id); }
export function saveWrestler(w) { const list = ls.get(K.wrestlers, []); const i = list.findIndex(x => x.id === w.id); const c = JSON.parse(JSON.stringify(w)); delete c.custom; delete c.home; if (i >= 0) list[i] = c; else list.push(c); const ok = ls.set(K.wrestlers, list); rebuild(); return ok; }
export function deleteWrestler(id) { ls.set(K.wrestlers, ls.get(K.wrestlers, []).filter(w => w.id !== id)); rebuild(); }
export function saveArena(a) { a = JSON.parse(JSON.stringify(a)); delete a.custom; const list = ls.get(K.arenas, []); const i = list.findIndex(x => x.id === a.id); if (i >= 0) list[i] = a; else list.push(a); ls.set(K.arenas, list); rebuild(); }
export function deleteArena(id) { ls.set(K.arenas, ls.get(K.arenas, []).filter(a => a.id !== id)); rebuild(); }
export function saveTitle(t) { t = JSON.parse(JSON.stringify(t)); delete t.custom; const list = ls.get(K.titles, []); const i = list.findIndex(x => x.id === t.id); if (i >= 0) list[i] = t; else list.push(t); ls.set(K.titles, list); setTitleState(t.id, t.holders, t.history); rebuild(); }
export function deleteTitle(id) { ls.set(K.titles, ls.get(K.titles, []).filter(a => a.id !== id)); rebuild(); }
export function setTitleState(id, holders, history) { const s = ls.get(K.titleState, {}); s[id] = { holders, history: (history || []).slice(-200) }; ls.set(K.titleState, s); rebuild(); }
export function deletePromo(id) { ls.set(K.promos, ls.get(K.promos, []).filter(a => a.id !== id)); rebuild(); }
export function savePromo(p) { p = JSON.parse(JSON.stringify(p)); for (const k of ['custom', 'pack', 'override', 'logoUrl']) delete p[k]; const list = ls.get(K.promos, []); const i = list.findIndex(x => x.id === p.id); if (i >= 0) list[i] = p; else list.push(p); ls.set(K.promos, list); rebuild(); }
export function settings() { return Object.assign({ bars: false, tags: 'name', entrances: true, gfx: 'auto', camera: 'broadcast', replays: true, sfx: 0.8, music: 0.55, crowd: 0.6, difficulty: 'normal', touch: 'auto' }, ls.get(K.settings, {})); }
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

// ---- trophies (creatable items like belts: name, art, winner history) ----
export function trophy(id) { return DB.trophies.find(t => t.id === id); }
export function saveTrophy(t) { t = JSON.parse(JSON.stringify(t)); delete t.custom; const hist = t.history; delete t.history; const list = ls.get('trophies', []); const i = list.findIndex(x => x.id === t.id); if (i >= 0) list[i] = t; else list.push(t); ls.set('trophies', list); if (hist) setTrophyHistory(t.id, hist); rebuild(); }
export function deleteTrophy(id) { ls.set('trophies', ls.get('trophies', []).filter(t => t.id !== id)); rebuild(); }
export function setTrophyHistory(id, history) { const s = ls.get('trophyState', {}); s[id] = { history: (history || []).slice(-200) }; ls.set('trophyState', s); rebuild(); }
// ---- #1 contenders: { titleId: { ids, names, tournament, date } } ----
export function contenders() { return ls.get('contenders', {}); }
export function contenderFor(titleId) { return contenders()[titleId] || null; }
export function setContender(titleId, c) { SAVE.update('contenders', o => { if (c) o[titleId] = c; else delete o[titleId]; return o; }); }
// ---- tournaments ----
export function tournaments() { return ls.get('tournaments', []); }
export function tournament(id) { return tournaments().find(t => t.id === id) || null; }
export function saveTournament(t) { SAVE.update('tournaments', list => { const c = JSON.parse(JSON.stringify(t)); const i = list.findIndex(x => x.id === t.id); if (i >= 0) list[i] = c; else list.push(c); return list; }); }
export function deleteTournament(id) { SAVE.update('tournaments', list => list.filter(t => t.id !== id)); }
/** a VACANT-title tournament vacates the title when it starts (lineage gets a "Vacated" entry) */
export function vacateForTournament(t, date) { const title = DB.titles.find(x => x.id === t.titleId); if (!title || !(title.holders || []).length) return false; const v = vacate(title, date || localDate()); const cur = v.history[v.history.length - 1]; cur.method = 'Vacated for the ' + t.name; setTitleState(title.id, v.holders, v.history); return true; }
/** apply a finished tournament's purpose once: crown the champion, tag the #1 contender or engrave the trophy. Returns what happened. */
export function completeTournament(t) { if (t.applied) return t.appliedResult || null; const nameOf = id => (wrestler(id) || {}).name || id; const o = tourneyOutcome(t, nameOf); if (!o) return null; const date = localDate(); const names = Object.fromEntries(o.members.map(id => [id, nameOf(id)])); let res = { kind: o.purpose, name: o.name, members: o.members };
  if (o.purpose === 'vacant' && o.titleId) { const title = DB.titles.find(x => x.id === o.titleId); if (title) { const r = applyTitleResult(title, { winners: o.members, losers: o.runnerUp, method: 'Won tournament', names, date, event: t.name });
      const rg = r.title.history[r.title.history.length - 1]; rg.method = 'Won tournament'; rg.event = t.name + (o.method ? ' (final: ' + o.method + ')' : ''); setTitleState(title.id, r.title.holders, r.title.history);
      recordMatchTitle(o.members, title, date); res = Object.assign(res, { titleId: title.id, titleName: title.name, reign: rg }); } }
  if (o.purpose === 'contender' && o.titleId) { const title = DB.titles.find(x => x.id === o.titleId); setContender(o.titleId, { ids: o.members, names: o.members.map(nameOf), tournament: t.name, date }); res = Object.assign(res, { titleId: o.titleId, titleName: title ? title.name : o.titleId }); }
  if (o.purpose === 'trophy' && o.trophyId) { const tr = trophy(o.trophyId); const hist = (tr && tr.history || []).slice(); const entry = { year: t.year || +date.slice(0, 4), date, holders: o.members, names: o.members.map(nameOf), tournament: t.name, tid: t.id, method: o.method || '' }; hist.push(entry); setTrophyHistory(o.trophyId, hist); res = Object.assign(res, { trophyId: o.trophyId, trophyName: tr ? tr.name : o.trophyId, entry }); }
  t.applied = true; t.appliedResult = res; t.finished = date; saveTournament(t); return res; }
function recordMatchTitle(ids, title, date) { SAVE.update(K.records, recs => { for (const id of ids) { const r = Object.assign(emptyRecord(), recs[id] || {}); r.titles = [...(r.titles || []), { title: title.id, name: title.name, won: date, lost: null, method: 'Won tournament' }]; recs[id] = r; } return recs; }); }
/** trophies a wrestler has won (scans every trophy's history) */
export function trophiesOf(id) { return DB.trophies.flatMap(t => (t.history || []).filter(h => (h.holders || []).includes(id)).map(h => ({ trophy: t, entry: h }))); }
