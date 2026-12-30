// Community Creations — game side (owner, Chase 2026-12-29). Players share their own wrestlers, rings, championships and
// promotions and download other players' creations into their game. Server: online/community.js in the "game" Worker
// (/ww-community/*). Rules shared with the server: src/net/community-core.js.
//
// FEATURE FLAG: src/community.json  { "enabled": true|false, "api": "/ww-community" }. Off = no COMMUNITY entry in Edit, no SHARE
// buttons, no network calls. The flag is read at boot (rebuild after changing it — the service worker caches the file).
// Never mention Community Creations on the landing page / store page (game build only).
//
// Downloads are saved like the player's own creations (same save lists, so they show up in every picker) with fresh ids
// ("cc-<creation id>…") and a `cc: { id, by, type, at }` mark → pickers show "★ by <creator>". Nothing locked can come in:
// the server refuses DLC copies and official belt photos, and install() checks again with this game's own packs.
import * as CC from '../net/community-core.js';
import { DB, saveWrestler, saveArena, saveTitle, savePromo, settings, saveSettings, rebuild, SAVE } from './store.js';
import { normWrestler, normArena, defaultBelt } from './data.js';
import { normLook } from '../render/sprite.js';
import { DEFAULT_SET } from './moves.js';
export { CC };
const CFG = { enabled: false, api: '/ww-community', loaded: false };
export async function loadConfig(url = './community.json') {
  try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) { const o = await r.json(); CFG.enabled = o.enabled === true; if (typeof o.api === 'string' && /^\/[a-z0-9/_-]+$/.test(o.api)) CFG.api = o.api; } } catch (e) { CFG.enabled = false; }
  CFG.loaded = true; return CFG;
}
export const enabled = () => CFG.enabled;
export function setEnabled(v, api) { CFG.enabled = !!v; if (api) CFG.api = api; } // tests

// ---------- device id + creator name (save settings) ----------
export function device() { const s = settings(); if (!/^[a-z0-9]{12,40}$/.test(s.ccDev || '')) { const a = new Uint8Array(16); crypto.getRandomValues(a); s.ccDev = Array.from(a, b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); saveSettings(s); } return s.ccDev; }
export function creatorName() { return settings().ccName || ''; }
export function setCreatorName(n) { const s = settings(); s.ccName = CC.cleanName(n, CC.LIMITS.by); saveSettings(s); }
export function myShares() { return settings().ccMine || []; }

// ---------- what can be shared ----------
let guardCache = null, guardKey = '';
export function guard() { const k = DB.allPacks.map(p => p.id).join(','); if (!guardCache || k !== guardKey) { guardCache = CC.buildGuard(DB.allPacks, normLook, DEFAULT_SET, normWrestler); guardKey = k; } return guardCache; }
function packIds() { const s = new Set(); for (const p of DB.allPacks) { s.add(p.id); for (const w of p.roster || []) s.add(w.id); for (const a of [p.arena, ...(p.arenas || [])].filter(Boolean)) s.add(a.id); for (const b of p.belts || []) s.add(b.id); for (const t of p.trophies || []) s.add(t.id); } return s; }
const LISTS = { wrestler: () => DB.wrestlers, arena: () => DB.arenas, belt: () => DB.titles, promo: () => DB.promos };
/** the player's own creations of one type (custom, not downloaded, not an edit of an official item) */
export function ownItems(type) { const off = packIds(); return LISTS[type]().filter(x => x.custom && !x.cc && !off.has(x.id) && !x.freeAgents); }
export function findItem(type, id) { return LISTS[type]().find(x => x.id === id) || null; }
/** null when the item can be shared, else the reason (shown to the player) */
export function canShare(type, item) {
  if (!item || !item.id) return 'Save it first';
  if (!findItem(type, item.id)) return 'Save it first';
  if (item.cc) return 'This came from Community Creations — only its creator can share it';
  if (packIds().has(item.id)) return 'That is an official item. SAVE AS NEW makes your own version you can share';
  return null;
}
/** the upload: one item, or a promotion with its own custom wrestlers, championships and rings */
export function payloadFor(type, item) {
  const S = o => CC.stripItem(o);
  if (type === 'wrestler') return { wrestler: S(item) };
  if (type === 'arena') return { arena: S(item) };
  if (type === 'belt') return { belt: S(item) };
  const mine = x => x.custom && !x.cc; const p = S(item); delete p.locked;
  return { promo: p, wrestlers: DB.wrestlers.filter(w => mine(w) && w.promo === item.id).slice(0, CC.LIMITS.promo.wrestlers).map(S),
    titles: DB.titles.filter(t => mine(t) && t.promo === item.id).slice(0, CC.LIMITS.promo.titles).map(S),
    arenas: DB.arenas.filter(a => mine(a) && (a.promo === item.id || a.id === item.arenaId)).slice(0, CC.LIMITS.promo.arenas).map(S) };
}
/** re-encode every uploaded picture small (≤128 px, 64 px for wrestler prints) as WebP or PNG, whichever is smaller */
export async function shrinkImages(payload) {
  const jobs = []; const visit = (o, key, parentKey) => { if (Array.isArray(o)) { o.forEach((v, i) => { if (typeof v === 'string' && v.startsWith('data:')) jobs.push([o, i, 128]); else visit(v, key, key); }); return; }
    if (o && typeof o === 'object') for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string' && v.startsWith('data:')) jobs.push([o, k, parentKey === 'decals' || key === 'decals' ? 64 : 128]); else visit(v, k, key); } };
  visit(payload, '', ''); for (const [o, k, max] of jobs) o[k] = await reencode(o[k], max); return payload;
}
async function reencode(src, max) {
  if (typeof document === 'undefined') return src;
  const img = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); if (!img) return src;
  for (let m = max; m >= 24; m = Math.round(m * 0.75)) { const k = Math.min(1, m / img.width, m / img.height); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const png = c.toDataURL('image/png'); let webp = ''; try { webp = c.toDataURL('image/webp', 0.86); } catch (e) { }
    const best = webp.startsWith('data:image/webp') && webp.length < png.length ? webp : png; if (best.length <= CC.LIMITS.image) return best; }
  return src;
}
/** check locally first (same rules as the server, with this game's packs as the DLC guard) */
export function precheck(type, payload) { return CC.inspect(type, payload, guard()); }

// ---------- network ----------
async function call(path, body, method) {
  if (!CFG.enabled) return { ok: false, code: 'off', error: 'Community Creations is switched off' };
  try { const r = await fetch(CFG.api + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { method: method || 'GET' });
    let o = null; try { o = await r.json(); } catch (e) { } return o || { ok: false, code: 'net', error: 'No answer from the server' }; }
  catch (e) { return { ok: false, code: 'net', error: 'Can\u2019t reach Community Creations — check your connection' }; }
}
export async function share(type, item, by) {
  const why = canShare(type, item); if (why) return { ok: false, code: 'local', error: why };
  const bn = CC.checkName(by, CC.LIMITS.by); if (bn) return { ok: false, code: 'by', error: bn === 'empty' ? 'Pick a creator name first' : bn === 'link' ? 'Creator names can\u2019t contain links or handles' : 'That creator name isn\u2019t allowed (slurs and profanity are blocked)' };
  const payload = await shrinkImages(payloadFor(type, findItem(type, item.id)));
  const pre = precheck(type, payload); if (!pre.ok) return pre;
  setCreatorName(by);
  const r = await call('/share', { type, data: payload, by: CC.cleanName(by, CC.LIMITS.by), dev: device() });
  if (r.ok) { const s = settings(); s.ccMine = [...(s.ccMine || []), { id: r.id, type, name: pre.name, item: item.id, at: Date.now() }].slice(-100); saveSettings(s); }
  return r;
}
export function browse({ type = 'all', sort = 'new', q = '', page = 0 } = {}) { const u = new URLSearchParams({ type, sort, page: String(page) }); if (q) u.set('q', q); return call('/list?' + u.toString()); }
export function report(id) { return call('/report/' + id, { dev: device() }); }
export function owner(code, op, extra = {}) { return call('/owner', Object.assign({ code, op }, extra)); }

// ---------- downloads ----------
/** every community item in this save, by creation id */
export function installedIds() { const s = new Set(); for (const k of ['wrestlers', 'arenas', 'titles', 'promos']) for (const x of SAVE.get(k, []) || []) if (x && x.cc && x.cc.id) s.add(x.cc.id); return s; }
export const isInstalled = id => installedIds().has(id);
export async function download(id) {
  const r = await call('/get/' + id, { dev: device() }); if (!r.ok) return r;
  return install(r.item);
}
/** save a downloaded creation into this game. Returns { ok, names } or { ok:false, error } */
export function install(item) {
  if (!item || !CC.TYPES.includes(item.type) || !item.data) return { ok: false, error: 'That creation could not be read' };
  const chk = CC.inspect(item.type, item.data, guard()); if (!chk.ok) return { ok: false, code: chk.code, error: chk.code === 'dlc' ? 'That creation uses DLC content, so it can\u2019t be downloaded' : chk.error };
  const cc = { id: item.id, by: CC.cleanName(item.by, CC.LIMITS.by) || 'Player', type: item.type, at: Date.now() }; const base = 'cc-' + item.id; const D = item.data; const names = [];
  const W = (w, id, promo) => { const o = CC.stripItem(w); const n = Object.assign(normWrestler(Object.assign(o, { id, promo })), { entrance: o.entrance, cc }); delete n.locked; saveWrestler(n); names.push(n.name); };
  const A = (a, id, promo) => { const o = Object.assign(normArena(CC.stripItem(a)), { id, promo, cc }); saveArena(o); names.push(o.name); };
  const B = (b, id, promo) => { const o = Object.assign(defaultBelt(), CC.stripItem(b), { id, promo, holders: [], history: [], cc }); delete o.photo; delete o.photoSmall; delete o.pixel; saveTitle(o); names.push(o.name); };
  if (item.type === 'wrestler') W(D.wrestler, base, 'custom');
  else if (item.type === 'arena') A(D.arena, base, 'custom');
  else if (item.type === 'belt') B(D.belt, base, 'custom');
  else { const map = new Map(); (D.arenas || []).forEach((a, i) => map.set(a.id, base + '-a' + i));
    const p = CC.stripItem(D.promo); const home = map.get(p.arenaId) || (DB.arenas.some(a => a.id === p.arenaId) ? p.arenaId : '');
    savePromo(Object.assign(p, { id: base, arenaId: home, cc })); names.push(p.name);
    (D.arenas || []).forEach((a, i) => A(a, base + '-a' + i, base)); (D.titles || []).forEach((t, i) => B(t, base + '-t' + i, base)); (D.wrestlers || []).forEach((w, i) => W(w, base + '-w' + i, base)); }
  rebuild(); return { ok: true, names, id: base };
}
/** creations downloaded earlier that have since been hidden (reports) or removed by the owner disappear from this save */
export async function checkGone() {
  if (!CFG.enabled) return 0; const ids = [...installedIds()]; if (!ids.length) return 0;
  const r = await call('/check', { ids }); if (!r.ok || !Array.isArray(r.gone) || !r.gone.length) return 0; const gone = new Set(r.gone); let n = 0;
  for (const k of ['wrestlers', 'arenas', 'titles', 'promos']) { const list = SAVE.get(k, []) || []; const keep = list.filter(x => !(x && x.cc && gone.has(x.cc.id))); if (keep.length !== list.length) { n += list.length - keep.length; SAVE.set(k, keep); } }
  if (n) rebuild(); return n;
}
/** " · ★ by Name" for pickers / labels (empty for everything that isn't a community download) */
export const ccTag = x => (x && x.cc ? ' · \u2605 by ' + x.cc.by : '');
