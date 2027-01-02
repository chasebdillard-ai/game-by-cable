// WrestleWorld 2027 — Community Creations: rules shared by the game and the server (a GAME by Cable original).
// Pure ES module, no DOM, no fetch: imported by src/data/community.js (the game) and online/community.js (the "game" Worker).
//
// What it decides (owner, Chase 2026-12-29 — uploads open to everyone, no pre-approval, with guardrails):
//   - inspect(type, payload)  shape + size checks, every string classified: images (data: URLs only, PNG/JPEG/WebP, size-capped),
//                             asset paths (only the shared promotion/show logo library of non-DLC packs; never official belt or
//                             trophy photos, never DLC files, never outside URLs), text (slur/profanity filter on every name/text field)
//   - badText(s)              the slur/profanity filter (names, creator names, any visible text)
//   - dlcHit(type, payload, guard)  a creation built from locked DLC content (One More Run, Total Nonstop Pack, Passport Pack, Honor the Legacy Pack)
//                             — by id, by a copied look / moveset / real-move names, by DLC ring files or names
//   - buildGuard(packs, normLook, defaultSet)  the guard data (tools/community-guard.mjs writes online/community-guard.js with it;
//                             the game builds the same thing from its loaded packs)
export const CC_PROTO = 1;
export const TYPES = ['wrestler', 'arena', 'belt', 'promo'];
export const TYPE_NAMES = { wrestler: 'Wrestler', arena: 'Ring / arena', belt: 'Championship', promo: 'Promotion' };
export const TYPE_PLURAL = { wrestler: 'WRESTLERS', arena: 'RINGS', belt: 'CHAMPIONSHIPS', promo: 'PROMOTIONS' };
/** distinct reporters (one per network address) that hide a creation for everyone until the owner looks at it */
export const REPORT_HIDE = 3;
/** DLC packs whose content must never be shared (paid One More Run + Passport Pack, free-but-locked Total Nonstop Pack) */
export const DLC_PACKS = ['omr', 'ctna', 'passport', 'dlc3']; // + Honor the Legacy Pack (free, Apr 2 2027)
export const LIMITS = {
  payload: { wrestler: 90000, arena: 90000, belt: 90000, promo: 360000 }, // JSON characters (images are small data URLs)
  image: 48000,          // one data URL, characters (~35 KB of image)
  images: 16,            // distinct images per creation
  name: 40, by: 20,      // creation name / creator display name
  str: 600, depth: 8, arr: 400, keys: 220,
  promo: { wrestlers: 30, titles: 12, arenas: 4 },
};
// Promotion / show logos every player already has (the ring editor's LOGOS library) may be referenced by path. Nothing else.
const ASSET_OK = /^(\.\/)?data\/packs\/([a-z0-9]+)\/(logo(-[a-z0-9]+)?\.png|shows\/[a-z0-9._-]+\.png)$/;
const TEXT_KEYS = new Set(['name', 'nick', 'short', 'text', 'events', 'division', 'label', 'matText', 'apronText', 'stageText', 'barricadeText', 'say', 'title', 'desc', 'by']);
const STRIP_KEYS = ['custom', 'cc', 'locked', 'home', 'override', 'pack', 'logoUrl', 'holders', 'history', 'appliedResult'];
const BAD_KEY = new Set(['__proto__', 'constructor', 'prototype']);

// ---------------- text filter ----------------
// Word lists are base64 so the source isn't a wall of slurs. STRONG = matched inside any word ("bullsh*t"); WORD = whole words only
// (short words that are parts of innocent words). Leetspeak, accents, stretched letters ("fuuuck") and spaced letters ("f u c k") are folded.
const b64 = s => (typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'));
const STRONG = b64('ZnVjayxtb3RoZXJmdWNrLGN1bnQsbmlnZ2VyLG5pZ2dhLGZhZ2dvdCx3aG9yZSxiaXRjaCxoaXRsZXIsd2V0YmFjayxyYWdoZWFkLHRvd2VsaGVhZCxqaXp6LGRpbGRvLGFzc2hvbGUsYXJzZWhvbGUscG9ybm8sd2Fua2VyLHJldGFyZGVkLGtpa2UsYmVhbmVyLGNoaW5rLGJ1bGxzaGl0LHNoaXRoZWFkLHNoaXRmYWNlLGRpcHNoaXQsaG9yc2VzaGl0').split(',');
const WORD = b64('c2hpdCxzaGl0cyxzaGl0dHksc2hpdHRlcixzaGl0ZSxmYWcsZmFncyxra2ssbmF6aSxuYXppcyxoZWlsLGdvb2ssZ29va3Msc3BpYyxzcGljcyx0cmFubnksZHlrZSxjb29uLGNvb25zLHBha2ksY3VtLHRpdHMsdGl0dHksdGl0dGllcyxwZW5pcyx2YWdpbmEsY29jayxjb2NrcyxwdXNzeSxzbHV0LHNsdXRzLHR3YXQsd2FuayxyYXBlLHJhcGVkLHJhcGlzdCxyZXRhcmQscmV0YXJkcyxwb3JuLG5pZ3MsbmlnLHNleCxib29icyxib29iLGFudXMsY2xpdCxzbXV0LGhvZSxob2VzLGZjayxmayxmdWssZnVxLHN0ZnUsd3RmLG1pbGYsdGhvdA==').split(',');
// "nigger" -> /n+i+g{2,}e+r+/ : stretched letters still match, but a doubled letter must stay doubled (so "Niger" is fine)
const rx = w => w.replace(/(.)\1*/g, m => m[0] + (m.length > 1 ? `{${m.length},}` : '+'));
// "shit" anywhere in a word except before an "a" (Japanese names: Takeshita, Kinoshita, Yamashita)
const STRONG_RE = new RegExp(STRONG.map(rx).join('|') + '|s+h+i+t+(?!a)');
const WORD_RE = new RegExp('^(?:' + WORD.map(rx).join('|') + ')$');
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't', '€': 'e' };
export function words(s) {
  const t = String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[0134578@$!|+€]/g, c => LEET[c] || c);
  const toks = t.split(/[^a-z]+/).filter(Boolean); const out = toks.slice();
  // runs of single letters ("f u c k", "f.u.c.k") are read as one word too
  for (let i = 0; i < toks.length;) { if (toks[i].length !== 1) { i++; continue; } let j = i; while (j < toks.length && toks[j].length === 1) j++; if (j - i > 1) out.push(toks.slice(i, j).join('')); i = j; }
  return out;
}
/** null when clean, else a short reason (never echoes the word back) */
export function badText(s) { if (!s) return null; for (const w of words(s)) { if (STRONG_RE.test(w) || WORD_RE.test(w)) return 'language'; } return null; }
const LINKY = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|gg|io|tv|ly|me|xyz)\b|@[a-z0-9_]{3,}/i;
export function cleanName(s, max = LIMITS.name) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); }
/** creation names and creator display names: required, short, no slurs/profanity, no links / handles */
export function checkName(s, max = LIMITS.name) { const n = cleanName(s, max); if (!n) return 'empty'; if (badText(n)) return 'language'; if (LINKY.test(n)) return 'link'; return null; }
export const normSearch = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// ---------------- fingerprints (sync, same result in the browser and the Worker) ----------------
function fnv(s, seed) { let h = seed >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }
export const hash64 = s => fnv(s, 2166136261) + fnv(s, 0x9e3779b9);
const col = c => String(c || '').toLowerCase();
const LOOK_FP = ['skin', 'build', 'head', ['hair', 'style'], ['hair', 'c1'], ['facial', 'style'], ['face', 'style'], ['face', 'c1'], ['top', 'style'], ['top', 'c1'], ['bottom', 'style'], ['bottom', 'c1'], ['bottom', 'c2'], ['boots', 'style'], ['boots', 'c1'], ['knees', 'style'], ['tattoo', 'style'], ['hat', 'style']];
/** a look's fingerprint: the parts that make a wrestler recognisable (skin, hair, face, gear and their main colours) */
export function lookFp(look) { if (!look || typeof look !== 'object') return ''; return hash64(LOOK_FP.map(k => Array.isArray(k) ? col((look[k[0]] || {})[k[1]]) : col(look[k])).join('|')); }
export function movesFp(moves) { if (!moves || typeof moves !== 'object') return ''; const e = Object.keys(moves).sort().map(k => k + '=' + moves[k]); return e.length >= 8 ? hash64(e.join('|')) : ''; }
export function moveNamesFp(mn) { if (!mn || typeof mn !== 'object') return ''; const e = Object.keys(mn).sort().map(k => k + '=' + normSearch(mn[k])); return e.length ? hash64(e.join('|')) : ''; }
/** guard data from the pack list: ids, fingerprints and ring names of every DLC pack. normLook = render/sprite.js normLook. */
export function buildGuard(packs, normLook, defaultSet, normWrestler) {
  const g = { packs: DLC_PACKS.slice(), ids: [], looks: [], moves: [], moveNames: [], arenaNames: [] }; const dflt = new Set([movesFp(defaultSet), normWrestler ? movesFp(normWrestler({}).moves) : '']);
  for (const p of packs) { if (!p || !(DLC_PACKS.includes(p.id) || p.dlc)) continue; if (!g.packs.includes(p.id)) g.packs.push(p.id); // + any other pack marked dlc (hidden, unannounced pack): guarded server-side by the generated guard
    for (const w of p.roster || []) { g.ids.push(w.id); const lf = lookFp(normLook ? normLook(w.look) : w.look); if (lf) g.looks.push(lf);
      // the raw pack moveset and the one the game actually uses (normWrestler fills empty slots + style dives) — a copy carries the latter
      for (const mv of [w.moves, normWrestler ? normWrestler(Object.assign({}, w)).moves : null]) { const mf = movesFp(mv); if (mf && !dflt.has(mf)) g.moves.push(mf); }
      const nf = moveNamesFp(w.moveNames); if (nf) g.moveNames.push(nf); }
    for (const a of [p.arena, ...(p.arenas || [])].filter(Boolean)) { g.ids.push(a.id); g.arenaNames.push(normSearch(a.name)); }
    for (const b of p.belts || []) g.ids.push(b.id);
    for (const t of p.trophies || []) g.ids.push(t.id);
    for (const t of p.teams || []) g.ids.push(t.id); }
  for (const k of ['ids', 'looks', 'moves', 'moveNames', 'arenaNames']) g[k] = [...new Set(g[k])].sort();
  return g;
}
/** the pieces a payload contains, by kind (a promotion bundles its own wrestlers, titles and rings) */
export function parts(type, p) {
  p = p || {}; const out = { wrestler: [], arena: [], belt: [], promo: [] };
  if (type === 'wrestler' && p.wrestler) out.wrestler.push(p.wrestler);
  if (type === 'arena' && p.arena) out.arena.push(p.arena);
  if (type === 'belt' && p.belt) out.belt.push(p.belt);
  if (type === 'promo') { if (p.promo) out.promo.push(p.promo); for (const w of p.wrestlers || []) out.wrestler.push(w); for (const a of p.arenas || []) out.arena.push(a); for (const b of p.titles || []) out.belt.push(b); }
  return out;
}
/** null when the creation doesn't use locked DLC content, else which DLC pack-ish thing it copies (for the error message) */
export function dlcHit(type, payload, guard) {
  if (!guard) return null; const ids = new Set(guard.ids), looks = new Set(guard.looks), moves = new Set(guard.moves), mn = new Set(guard.moveNames), an = new Set(guard.arenaNames);
  const pk = new RegExp('(^|/)data/packs/(' + (guard.packs || DLC_PACKS).join('|') + ')/');
  const P = parts(type, payload);
  for (const w of P.wrestler) { if (ids.has(w.id) || (w.baseId && ids.has(w.baseId))) return 'wrestler'; if (looks.has(lookFp(w.look))) return 'wrestler-look';
    const mf = movesFp(w.moves); if (mf && moves.has(mf)) return 'wrestler-moves'; const nf = moveNamesFp(w.moveNames); if (nf && mn.has(nf)) return 'wrestler-moves'; }
  for (const a of P.arena) { if (ids.has(a.id) || an.has(normSearch(a.name))) return 'arena'; }
  for (const b of P.belt) if (ids.has(b.id)) return 'belt';
  let hit = null; walk(payload, v => { if (typeof v === 'string' && pk.test(v)) hit = 'files'; }); return hit;
}
function walk(o, f, d = 0) { if (d > 12) return; if (Array.isArray(o)) { for (const v of o) walk(v, f, d + 1); return; } if (o && typeof o === 'object') { for (const k of Object.keys(o)) walk(o[k], f, d + 1); return; } f(o); }

// ---------------- payload inspection ----------------
const IMG_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const PATHY = /^(https?:|\/\/|blob:|javascript:|file:|about:|filesystem:)|(^|\/)data\/packs\/|\.(png|jpe?g|webp|gif|svg|avif|bmp)(\?|#|$)/i;
const COLOR = /^#[0-9a-f]{3,8}$/i;
const DLC_PATH = new RegExp('(^|/)data/packs/(' + DLC_PACKS.join('|') + ')/');
/** strip runtime-only fields (champions, lineage, save flags) from a copy of one item */
export function stripItem(o) { o = JSON.parse(JSON.stringify(o || {})); for (const k of STRIP_KEYS) delete o[k]; return o; }
/** a copy of the payload with runtime-only fields stripped from every item (the server does this to whatever it receives) */
export function sanitize(type, p) { if (!p || typeof p !== 'object' || Array.isArray(p)) return p; const o = {};
  if (type === 'promo') { o.promo = p.promo && typeof p.promo === 'object' ? stripItem(p.promo) : p.promo; for (const k of ['wrestlers', 'titles', 'arenas']) if (p[k] !== undefined) o[k] = Array.isArray(p[k]) ? p[k].map(x => x && typeof x === 'object' ? stripItem(x) : x) : p[k]; }
  else o[type] = p[type] && typeof p[type] === 'object' && !Array.isArray(p[type]) ? stripItem(p[type]) : p[type];
  return o; }
/**
 * Check a creation before it is stored (server) or sent (game). Returns
 *   { ok: true, name, images: [data URLs], preview }  or  { ok: false, code, error }
 * code: 'type' | 'size' | 'shape' | 'name' | 'language' | 'link' | 'image' | 'asset' | 'official' | 'dlc'
 */
export function inspect(type, payload, guard) {
  const fail = (code, error) => ({ ok: false, code, error });
  if (!TYPES.includes(type)) return fail('type', 'Unknown creation type');
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return fail('shape', 'Nothing to share');
  let json; try { json = JSON.stringify(payload); } catch (e) { return fail('shape', 'That creation could not be read'); }
  if (json.length > LIMITS.payload[type]) return fail('size', `Too big to share (${Math.round(json.length / 1024)} KB, limit ${Math.round(LIMITS.payload[type] / 1024)} KB) — use fewer or smaller images`);
  const main = payload[type]; if (!main || typeof main !== 'object' || Array.isArray(main)) return fail('shape', 'That creation is empty');
  const nm = checkName(main.name); if (nm === 'empty') return fail('name', 'Give it a name first'); if (nm === 'language') return fail('language', 'That name isn\u2019t allowed (slurs and profanity are blocked)'); if (nm === 'link') return fail('link', 'Names can\u2019t contain links or handles');
  if (type === 'wrestler' && (!main.look || typeof main.look !== 'object')) return fail('shape', 'That wrestler has no look');
  if (type === 'belt' && (!main.plate || typeof main.plate !== 'object')) return fail('shape', 'That championship has no belt design');
  if (type === 'promo') { const L = LIMITS.promo; for (const k of ['wrestlers', 'titles', 'arenas']) if (payload[k] !== undefined && !Array.isArray(payload[k])) return fail('shape', 'Bad promotion bundle');
    if ((payload.wrestlers || []).length > L.wrestlers || (payload.titles || []).length > L.titles || (payload.arenas || []).length > L.arenas) return fail('size', `A shared promotion holds up to ${L.wrestlers} wrestlers, ${L.titles} titles and ${L.arenas} rings`);
    for (const k of ['wrestlers', 'titles', 'arenas']) for (const it of payload[k] || []) { const n2 = checkName(it && it.name); if (!it || typeof it !== 'object' || n2 === 'empty') return fail('shape', 'Every item in the promotion needs a name'); if (n2) return fail(n2, n2 === 'link' ? 'Names can\u2019t contain links or handles' : 'A name in that promotion isn\u2019t allowed (slurs and profanity are blocked)'); }
    for (const w of payload.wrestlers || []) if (!w.look || typeof w.look !== 'object') return fail('shape', 'A wrestler in that promotion has no look'); }
  // official belt / trophy photo cut-outs are the owner's photos: they stay official and can't be shared as anyone's creation
  for (const b of parts(type, payload).belt) if (b.photo || b.photoSmall || b.pixel) return fail('official', 'Official championship belts can\u2019t be shared — design your own belt or use your own picture');
  const images = new Set(); let err = null;
  const visit = (v, key, depth) => {
    if (err) return; if (depth > LIMITS.depth) { err = fail('shape', 'That creation is nested too deeply'); return; }
    if (Array.isArray(v)) { if (v.length > LIMITS.arr) { err = fail('size', 'Too many entries'); return; } for (const x of v) visit(x, key, depth + 1); return; }
    if (v && typeof v === 'object') { const ks = Object.keys(v); if (ks.length > LIMITS.keys) { err = fail('size', 'Too many fields'); return; }
      for (const k of ks) { if (BAD_KEY.has(k) || !/^[A-Za-z0-9_$-]{1,40}$/.test(k)) { err = fail('shape', 'Bad field name'); return; } visit(v[k], k, depth + 1); } return; }
    if (typeof v === 'number') { if (!isFinite(v)) err = fail('shape', 'Bad number'); return; }
    if (typeof v !== 'string') return;
    if (v.startsWith('data:')) { const m = IMG_RE.exec(v); if (!m) { err = fail('image', 'Only PNG, JPEG or WebP pictures can be shared'); return; } if (v.length > LIMITS.image) { err = fail('image', 'A picture is too big — re-upload it smaller'); return; } if (!magicOk(m[1], m[2])) { err = fail('image', 'A picture is damaged'); return; } images.add(v); return; }
    if (v.length > LIMITS.str) { err = fail('size', 'A text field is too long'); return; }
    if (COLOR.test(v)) return;
    if (PATHY.test(v)) { if (DLC_PATH.test(v)) { err = fail('dlc', dlcMsg('files')); return; } const a = ASSET_OK.exec(v); if (!a) { err = fail(/(^|\/)data\/packs\/[a-z0-9]+\/(belts|trophies)\//.test(v) ? 'official' : 'asset', /(belts|trophies)\//.test(v) ? 'Official belt and trophy photos stay official — they can\u2019t be shared' : 'Pictures must be uploaded into the creation (no outside links)'); return; } if (DLC_PACKS.includes(a[2])) { err = fail('dlc', dlcMsg('files')); return; } return; }
    if (TEXT_KEYS.has(key) || badStrong(v)) { const b = badText(v); if (b) { err = fail('language', 'Some text in that creation isn\u2019t allowed (slurs and profanity are blocked)'); return; } }
  };
  visit(payload, '', 0); if (err) return err;
  if (images.size > LIMITS.images) return fail('image', `Up to ${LIMITS.images} pictures per creation`);
  const dh = dlcHit(type, payload, guard); if (dh) return fail('dlc', dlcMsg(dh));
  return { ok: true, name: cleanName(main.name), images: [...images], preview: preview(type, payload) };
}
function badStrong(v) { for (const w of words(v)) if (STRONG_RE.test(w)) return true; return false; }
export function dlcMsg(kind) { return kind === 'files' ? 'That uses files from a DLC pack — DLC content can\u2019t be shared' : 'That is built from DLC content (One More Run, Total Nonstop Pack, Passport Pack or Honor the Legacy Pack) — DLC content can\u2019t be shared'; }
function magicOk(kind, b) { const head = b.slice(0, 24); let bin; try { bin = typeof atob === 'function' ? atob(head) : Buffer.from(head, 'base64').toString('binary'); } catch (e) { return false; }
  if (kind === 'png') return bin.startsWith('\x89PNG'); if (kind === 'jpeg') return bin.startsWith('\xff\xd8'); if (kind === 'webp') return bin.startsWith('RIFF') && bin.slice(8, 12) === 'WEBP'; return false; }
/** small picture-free preview for browse cards (drawn by the game from colours/shapes; uploaded pictures only on download) */
export function preview(type, payload) {
  const noImg = o => JSON.parse(JSON.stringify(o || {}, (k, v) => (typeof v === 'string' && v.startsWith('data:')) ? undefined : v));
  const P = parts(type, payload); let pv;
  if (type === 'wrestler') { const w = P.wrestler[0]; const look = noImg(w.look); delete look.decals; pv = { look, gender: w.gender, heightCm: w.heightCm, style: w.style, nick: cleanName(w.nick, 30) }; }
  else if (type === 'belt') { const b = noImg(P.belt[0]); b.layers = (b.layers || []).filter(l => l.kind !== 'image'); pv = { belt: stripItem(Object.assign(b, { image: '' })) }; }
  else if (type === 'arena') { const a = noImg(P.arena[0]); pv = { arena: { sides: a.sides, mat: a.mat, apron: a.apron, ropes: a.ropes, posts: a.posts, pads: a.pads, floor: a.floor, barricade: a.barricade, apronText: cleanName(a.apronText, 30), apronTextColor: a.apronTextColor, ropeType: a.ropeType, double: !!a.double } }; }
  else { const p = P.promo[0]; pv = { promo: { short: cleanName(p.short, 8), colors: (p.colors || []).slice(0, 2) }, counts: { wrestlers: P.wrestler.length, titles: P.belt.length, arenas: P.arena.length } }; }
  const s = JSON.stringify(pv); return s.length <= 6000 ? pv : null;
}
/** the item's display name for the server index */
export const mainName = (type, payload) => cleanName(payload && payload[type] && payload[type].name);
