// Phase 4: builds the real-promotion packs (TNA, MLW, NWA, ROH, GCW, AEW — owner's decision, never WWE) into
// src/data/packs/<id>/pack.json from:
//   tools/real-packs/<id>.roster.json — roster facts (names, division, team, hometown, billed height/weight, style/finisher text)
//                                        + colours sampled from the official roster photos (photos are never stored here)
//   tools/real-packs/<id>.mjs         — the promotion: colours, weekly shows, preset ring(s), championships + holders as AIRED on TV,
//                                        hand-authored pixel-art belt specs, extra wrestlers (champions missing from the roster page)
// Wrestler sprites are generated from that data (original pixel sprites: build from height/weight, sampled skin/hair/top colours,
// gear colours from the sampled top or the promotion palette). Game ratings/movesets are derived by formula — not real-world stats.
// node tools/build-real-packs.mjs [id ...]
import fs from 'fs'; import path from 'path';
import { SETS, LOGIC } from './pack-common.mjs';
import { realMoves, movesSources } from './real-packs/apply-moves.mjs'; // real finishers / signatures / entrances (2026-12-29)
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const OUT = path.join(ROOT, 'src/data/packs');
export const REAL = ['tna', 'mlw', 'nwa', 'roh', 'gcw', 'aew', 'omr', 'ctna'];
export const slug = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const pickH = (arr, s, salt = '') => arr[hash(s + salt) % arr.length];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hx = c => { const n = parseInt(String(c || '#000').slice(1, 7), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const lum = c => { const [r, g, b] = hx(c); return r * 0.3 + g * 0.59 + b * 0.11; };
const sat = c => { const [r, g, b] = hx(c); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx ? (mx - mn) / mx : 0; };
/** skin: keep the sampled tone but pull clearly impossible values (lighting, red backdrops) into a plausible range */
function skinTone(c) { if (!c) return null; let [r, g, b] = hx(c); if (r < g) r = g + 10; if (g < b) g = b + 6; const L = lum(toHex(r, g, b)); if (L < 55) { const k = 55 / Math.max(1, L); r *= k; g *= k; b *= k; } if (L > 228) { r -= 18; g -= 22; b -= 26; }
  const s = (r - b) / Math.max(1, r); if (s > 0.62) { b = r * 0.42; g = Math.max(g, r * 0.6); } if (s < 0.18) { g -= 6; b -= 18; } return toHex(r, g, b); }
function hairTone(c) { if (!c) return null; const [r, g, b] = hx(c); if (sat(c) > 0.55 && lum(c) > 60) return c; /* dyed */ return lum(c) > 200 ? toHex(r - 25, g - 25, b - 30) : c; }
function cm(h) { return h; }

/** game style label from the roster's style text / finisher / build */
export function styleOf(w) { const t = ((w.styleHint || '') + ' ' + (w.finisher || '') + ' ' + (w.signature || '')).toLowerCase(); const kg = w.weightKg || (w.gender === 'f' ? 60 : 98);
  if (/lucha/.test(t)) return 'Luchador'; if (/giant/.test(t)) return 'Giant'; if (/mma|sambo|shoot/.test(t)) return 'Shooter'; if (/strong style/.test(t)) return 'Striker';
  if (/powerhouse/.test(t)) return 'Powerhouse'; if (/technic/.test(t)) return 'Technician'; if (/brawl/.test(t)) return 'Brawler'; if (/hybrid/.test(t)) return 'All-Rounder';
  if (/450|moonsault|shooting star|corkscrew|phoenix|springboard|frog splash|swanton|senton|rana|imploding/.test(t)) return 'High-Flyer';
  if (/lock|crossface|clutch|armbar|sharpshooter|figure.four|crab|stretch|submission|cloverleaf|triangle/.test(t)) return 'Technician';
  if (/kick|knee|strike|elbow|lariat|clothesline|punch/.test(t)) return 'Striker'; if (/powerbomb|slam|driver|bomb/.test(t) && kg > 100) return 'Powerhouse';
  if (kg >= 135) return 'Giant'; if (kg >= 115) return 'Powerhouse'; if (kg && kg < 78 && w.gender !== 'f') return 'High-Flyer'; return 'All-Rounder'; }
const STYLE_SET = { Powerhouse: 'power', Giant: 'power', 'High-Flyer': 'junior', Luchador: 'luchador', Technician: 'tech', Shooter: 'tech', Brawler: 'brawl', Hardcore: 'brawl', Striker: 'strong', Showman: 'junior' };
const FIN = [[/450/, { topDown: 'fourFifty' }], [/shooting star|star press/, { topDown: 'starPress' }], [/moonsault/, { topDown: 'moonsault' }], [/frog splash/, { topDown: 'frogSplash' }], [/swanton|senton/, { topDown: 'swanton' }], [/corkscrew/, { topDown: 'corkscrew' }],
  [/tiger.?driver|tiger.?bomb/, { fin: 'tigerBomb' }], [/sit.?out/, { fin: 'sitoutBomb' }], [/powerbomb|power ?bomb/, { fin: 'powerbomb' }], [/piledriver|tombstone|driver/, { fin: 'piledriver' }], [/brainbuster/, { fin: 'brainbuster' }], [/death valley/, { fin: 'deathValley' }],
  [/ddt/, { fin: 'ddt' }], [/stunner/, { fin: 'stunner' }], [/cutter|diamond/, { fin: 'stunner', runC: 'runCutter' }], [/chokeslam/, { fin: 'chokeslam' }], [/spinebuster/, { fin: 'spinebuster' }], [/uranage/, { fin: 'uranage' }], [/german/, { fin: 'germanHold' }], [/dragon suplex/, { fin: 'dragonSuplex' }],
  [/facebuster|face ?plant/, { fin: 'facebuster' }], [/neckbreaker/, { fin: 'neckbreaker' }], [/superkick/, { fin2: 'superkick' }], [/spear/, { runC: 'spear' }], [/lariat|clothesline/, { runC: 'runLariat' }], [/knee/, { runB: 'runKnee', strC: 'kneeStrike' }],
  [/crossface/, { gHeadC: 'crossface' }], [/sharpshooter|scorpion/, { gLegC: 'scorpionLock' }], [/figure.?four/, { gLegC: 'figureFour' }], [/ankle/, { gLegC: 'ankleLock' }], [/armbar/, { gHeadC: 'armbar' }], [/triangle/, { gHeadC: 'triangle' }], [/kimura/, { gHeadC: 'kimura' }],
  [/sleeper|choke|clutch/, { gHeadC: 'rearChoke' }], [/stf/, { gHeadC: 'stf' }], [/crab/, { gLegC: 'bostonCrab' }], [/cloverleaf/, { gLegC: 'texasCloverleaf' }], [/rana/, { grC: 'frontRana' }], [/backfist|discus/, { strC2: 'discus' }]];
export function movesOf(w, style) { const set = STYLE_SET[style] || (w.weightKg > 112 ? 'power' : pickH(['strong', 'tech', 'strong', 'junior'], w.name, 'set')); const m = Object.assign({}, SETS[set]); const t = ((w.finisher || '') + ' ' + (w.signature || '')).toLowerCase();
  const done = new Set(); for (const [re, mv] of FIN) if (re.test(t)) for (const [k, v] of Object.entries(mv)) if (!done.has(k)) { m[k] = v; done.add(k); } return { set, moves: m }; }
/** game ratings (formula from build/style/division; NOT real-world statistics) */
export function statsOf(w, style, champ) { const kg = w.weightKg || (w.gender === 'f' ? 62 : 100), cmH = w.heightCm || (w.gender === 'f' ? 166 : 183); const j = k => (hash(w.name + k) % 9) - 4; const sz = clamp((kg - (w.gender === 'f' ? 60 : 95)) / 50, -1, 1.4);
  const b = { power: 62 + sz * 22, tech: 62, speed: 66 - sz * 18, strike: 63, sub: 58, aerial: 52 - sz * 20, tough: 64 + sz * 10, stamina: 68, recovery: 64, charisma: 66 };
  const add = { Powerhouse: { power: 12, tough: 6, aerial: -10 }, Giant: { power: 16, tough: 10, speed: -14, aerial: -20 }, 'High-Flyer': { speed: 14, aerial: 24, power: -6 }, Luchador: { speed: 12, aerial: 22, tech: 6 }, Technician: { tech: 16, sub: 18 }, Shooter: { sub: 18, strike: 12, tech: 8 },
    Brawler: { strike: 10, tough: 10, power: 4 }, Hardcore: { tough: 16, strike: 6 }, Striker: { strike: 16, speed: 4 }, 'All-Rounder': { tech: 6, strike: 4, aerial: 4 } }[style] || {};
  const bump = champ === 'world' ? 8 : champ ? 4 : 0; const o = {}; for (const k of Object.keys(b)) o[k] = clamp(Math.round(b[k] + (add[k] || 0) + j(k) + bump), 30, 96); return o; }
const BUILD = (w) => { if (!w.weightKg) return w.gender === 'f' ? 'slim' : 'athletic'; const h = (w.heightCm || (w.gender === 'f' ? 166 : 183)) / 100, bmi = w.weightKg / (h * h);
  return bmi < 22 ? 'slim' : bmi < 25.5 ? (w.gender === 'f' ? 'slim' : 'normal') : bmi < 29 ? 'athletic' : bmi < 33 ? 'muscle' : bmi < 39 ? 'heavy' : 'super'; };
/** original pixel sprite look from roster data + sampled colours */
export function lookOf(w, P, mask) { const s = w.sample || {}; const f = w.gender === 'f'; const pal = P.palette || [P.colors.primary, P.colors.secondary, '#202020', '#e8e8e8'];
  const skin = skinTone(s.skin) || pickH(['#f0c8a4', '#e0ac84', '#c99068', '#a8704c', '#7a4a2c', '#5a3420'], w.name, 'skin');
  let hairC = hairTone(s.hair) || '#2a1a10'; const longH = s.longHair || 0; const bald = !!s.bald && !f;
  let hair = bald ? (pickH(['bald', 'bald', 'buzz'], w.name, 'h')) : f ? (longH > 0.25 ? pickH(['long', 'long', 'ponytail', 'shoulder'], w.name, 'h') : pickH(['shoulder', 'bob', 'ponytail', 'long'], w.name, 'h')) : longH > 0.42 ? pickH(['long', 'shoulder', 'wild'], w.name, 'h') : longH > 0.22 ? pickH(['shoulder', 'mullet', 'curly'], w.name, 'h') : pickH(['short', 'crew', 'short', 'slick', 'spiky', 'sidecut'], w.name, 'h');
  if (!f && lum(skin) < 110 && !bald && longH < 0.2) hair = pickH(['short', 'buzz', 'faux', 'crew'], w.name, 'h');
  const beard = f ? 0 : s.beard || 0; const facial = beard > 0.6 ? 'fullbeard' : beard > 0.45 ? 'beard' : beard > 0.3 ? pickH(['goatee', 'stubble'], w.name, 'f') : 'none';
  // gear colours: the sampled top/attire colour when it isn't skin-like, else the promotion palette
  const usable = c => c && Math.abs(lum(c) - lum(skin)) > 22 && !(sat(c) < 0.12 && lum(c) > 120 && lum(c) < 200);
  const g1 = usable(s.top) ? s.top : pickH(pal, w.name, 'g1'); const g2 = usable(s.top2) && s.top2 !== g1 ? s.top2 : pickH(['#f0f0f0', '#d4af37', '#202020', '#c8102e', '#1f48c8'].filter(c => c !== g1), w.name, 'g2');
  const bare = (s.bare ?? 0.8) > 0.62; const kg = w.weightKg || 100;
  const top = f ? { style: pickH(['top', 'top', 'singlet'], w.name, 't'), c1: g1, c2: g2 } : bare ? { style: 'bare', c1: g1, c2: g2 } : s.openTop ? { style: pickH(['vest', 'jacket'], w.name, 't'), c1: g1, c2: g2 } : { style: kg > 125 ? 'singlet' : pickH(['tee', 'tank', 'rashguard', 'singlet'], w.name, 't'), c1: g1, c2: g2 };
  const bottom = f ? { style: pickH(['shorts', 'tights', 'tights', 'skirt'], w.name, 'b'), c1: g1, c2: g2, pattern: pickH(['solid', 'side', 'stripe', 'lace', 'flame'], w.name, 'p') }
    : { style: kg > 125 ? pickH(['tights', 'singlet' === top.style ? 'tights' : 'pants', 'shorts'], w.name, 'b') : pickH(['trunks', 'tights', 'briefs', 'shorts', 'pants', 'tights'], w.name, 'b'), c1: g1, c2: g2, c3: pickH(pal, w.name, 'c3'), pattern: pickH(['solid', 'side', 'stripe', 'split', 'flame', 'stars', 'solid'], w.name, 'p') };
  const L = { build: BUILD(w), skin, head: pickH(['round', 'square', 'long', 'wide'], w.name, 'hd'), hair: { style: hair, c1: hairC, c2: pickH(['#1a1410', hairC], w.name, 'h2') }, facial: { style: facial, c1: hairC },
    face: { style: 'none' }, top, bottom, arms: { style: pickH(['bare', 'bare', 'elbowpad', 'tape', 'armband'], w.name, 'a'), c1: pickH([g1, '#202020', '#f0f0f0'], w.name, 'ac') }, gloves: { style: pickH(['none', 'wrist', 'tape', 'fingerless'], w.name, 'gl'), c1: pickH(['#f0f0f0', '#202020', g1], w.name, 'glc') },
    knees: { style: pickH(['pads', 'pads', 'none', 'bigpads', 'brace'], w.name, 'k'), c1: pickH([g1, '#202020'], w.name, 'kc'), c2: g2 }, boots: { style: pickH(['tall', 'tall', 'kick', 'short', 'mma'], w.name, 'bt'), c1: pickH([g1, '#1a1a1a', '#1a1a1a'], w.name, 'bc'), c2: g2 },
    tattoo: { style: 'none' }, auto: s.src ? 'colours sampled from the official roster photo' : 'no roster photo — promotion palette' };
  if (mask) { L.face = Object.assign({ style: 'mask', c1: g1, c2: g2, c3: '#101010' }, mask); if (L.face.style === 'mask') L.hair.style = 'bald'; L.facial.style = 'none'; }
  return L; }


/** hand-matched looks (owner 2026-12-29: "none of the wrestlers really look like themselves"): tools/real-packs/<id>.looks.json maps a ring
 *  name to a look authored by eye from the wrestler's current official roster photo (photo URLs in SOURCES.md). A hand look replaces the
 *  generated one: unspecified parts fall back to a plain base (no random pads/tape/tattoos), so every part shown is a decision.
 *  Optional `height` (billed cm) fills heightCm when the roster page has none. Keys starting with _ are notes. */
const HAND = {};
export function handLook(gen, h) { if (!h) return gen; const base = { arms: { style: 'bare', c1: '#202020' }, gloves: { style: 'none', c1: '#f0f0f0' }, knees: { style: 'none', c1: '#202020', c2: '' },
    boots: { style: 'tall', c1: '#1a1a1a', c2: '' }, tattoo: { style: 'none', c1: '#203050' }, face: { style: 'none' }, facial: { style: 'none', c1: '#2a1a10' } };
  const o = Object.assign({}, gen, base); for (const [k, v] of Object.entries(h)) { if (k.startsWith('_') || k === 'height') continue; o[k] = v && typeof v === 'object' && !Array.isArray(v) ? Object.assign({}, base[k] || gen[k] || {}, v) : v; }
  if (o.face.style === 'mask' && !h.hair) o.hair = Object.assign({}, o.hair, { style: 'bald' }); o.auto = 'hand-matched to the official roster photo'; return o; }
/** SOURCES.md section listing the photo each hand look was matched to: looks.json top-level "_photos": { ring name: url } (+ optional "_photosAccessed") */
function lookRefs(H) { const ph = H && H._photos; if (!ph) return ''; return `\n## Look references (hand-matched sprites)\n\nEach wrestler's sprite (skin tone, hair, facial hair, build, ring gear, mask, tattoos, entrance attire) was set by eye from this photo${H._photosAccessed ? ' (accessed ' + H._photosAccessed + ')' : ''}; the photos are not part of this repo.\n\n` +
  Object.entries(ph).map(([n, u]) => `- ${n}: ${u}`).join('\n') + '\n' + (H._photosNote ? '\n' + H._photosNote + '\n' : '') + (H._heightsNote ? `\n${H._heightsNote}\n` : '') + (H._heights ? '\nHeights: ' + H._heights + '.\n' : ''); }
const HEEL = /savage|slimeball|demon|death|cogar|graveyard|contra/i;
/** Legends / Free Agents DLC (One More Run): every wrestler is hand-authored in the definition (look from the owner's photos,
 *  real finishers/signatures, billed size, entrance); no roster.json, no promotion, titles, rings or shows. */
function buildLegends(id, P) { const out = P.wrestlers.map(w => { const o = JSON.parse(JSON.stringify(w)); o.id = id + '-' + slug(w.name.replace(/\s'\d\d\b/, '')); o.promo = id; o.legend = true; return o; });
  const idOf = n => (out.find(w => w.name === n) || (() => { throw new Error(id + ': not on roster: ' + n); })()).id;
  const teams = (P.teams || []).map(t => Object.assign({ id: id + '-team-' + slug(t.name), name: t.name, kind: t.kind, members: t.members.map(idOf) }, t.manager ? { manager: idOf(t.manager) } : {}));
  const pack = { schema: 'wrestleworld.pack/1', id, name: P.name, short: P.short, label: P.label, labelShort: P.labelShort, original: false, real: true, legends: true, freeAgents: true, dlc: !!P.dlc, colors: P.colors, logo: P.logo, sources: 'SOURCES.md', asOf: P.asOf,
    shows: [], events: [], belts: [], teams, trophies: [], roster: out };
  fs.mkdirSync(path.join(OUT, id), { recursive: true }); fs.writeFileSync(path.join(OUT, id, 'pack.json'), JSON.stringify(pack, null, 1));
  fs.writeFileSync(path.join(OUT, id, 'SOURCES.md'), P.sources());
  const idx = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')); if (!idx.packs.includes(id)) { idx.packs.push(id); fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(idx, null, 1)); }
  return Object.assign({ arenas: [] }, pack); }
/** Free DLC pack (Total Nonstop Pack, id ctna, owner 2026-12-29): hand-authored belts (photo cut-outs already in data/packs/<id>/belts/),
 *  preset ring(s), wrestlers and teams; `dlc: true, free: true` = locked until the player unlocks it (for free) on the DLC screen. */
function buildDlcPack(id, P) { const base = w => slug(w.name.replace(/\s*\([^)]*\)\s*$/, '')); const dup = n => P.wrestlers.filter(x => base(x) === n).length > 1; // era tag '(TNA 2007)', '(NJPW)', '(2003)' dropped from the id …
  // … except when one pack has two versions of a wrestler (Abyss TNA 2005 + TNA 2010): they keep the year, ctna-abyss-2005 / ctna-abyss-2010
  const out = P.wrestlers.map(w => { const o = JSON.parse(JSON.stringify(w)); const b = base(w), yr = (w.name.match(/\((?:[^)]*\s)?(\d{4})\)\s*$/) || [])[1]; o.id = id + '-' + b + (dup(b) && yr ? '-' + yr : ''); o.promo = id; return o; });
  if (new Set(out.map(o => o.id)).size !== out.length) throw new Error(id + ': two wrestlers with the same id');
  const idOf = n => (out.find(w => w.name === n) || (() => { throw new Error(id + ': not on roster: ' + n); })()).id;
  const teams = (P.teams || []).map(t => Object.assign({ id: id + '-team-' + slug(t.name.replace(/\(TNA 2007\)/, '')), name: t.name, kind: t.kind, members: t.members.map(idOf) }, t.finisher ? { finisher: t.finisher } : {}));
  const belts = (P.belts || []).map(t => { const meta = JSON.parse(fs.readFileSync(path.join(OUT, id, 'belts', t.id + '.json'), 'utf8')); if (!fs.existsSync(path.join(OUT, id, 'belts', t.id + '.webp'))) throw new Error(id + ': missing belt photo ' + t.id);
    const b = { id: t.id, name: t.name, short: t.short || '', division: t.teamSize === 2 ? 'Tag' : 'Singles', teamSize: t.teamSize || 1, women: !!t.women, holders: [], photo: t.photo, photoSmall: t.photoSmall, photoAspect: meta.aspect };
    if (t.photoPlate) b.photoPlate = t.photoPlate; if (t.photoNote) b.photoNote = t.photoNote; if (t.artFlag) b.artFlag = t.artFlag;
    // WWE Pack belts (2027-01-02): brand / world flag, tag-title pair on the podium, and the TV champion(s) — mapped to holders only once every one of them is on this pack's roster, else the title stays VACANT and pendingChampion says who holds it on TV
    for (const k of ['brand', 'world', 'podiumPair', 'pendingTeam', 'commemorative', 'legacy', 'years', 'legacyNote', 'aired']) if (t[k] != null) b[k] = t[k];
    if (t.pendingChampion) { const ids = t.pendingChampion.map(n => (out.find(w => base(w) === slug(n)) || {}).id); if (ids.every(Boolean) && ids.length === b.teamSize) b.holders = ids; else b.pendingChampion = t.pendingChampion; }
    // procedural fallback colours only (no pixel-art belt: owner rule — every belt is the real photo)
    Object.assign(b, { strap: meta.strap, strapTex: 'leather', stitch: '#c9a64a', plate: { shape: 'oval', w: 1.1, h: 1, color: meta.plate, edge: '#5a4a2a', inner: meta.plate }, layers: [], sides: { count: 2, shape: 'rect', color: meta.plate, edge: '#5a4a2a', inner: meta.plate }, gems: { count: 0 } });
    return b; });
  const pack = { schema: 'wrestleworld.pack/1', id, name: P.name, short: P.short, original: false, real: true, dlc: true, free: !!P.free, photoBelts: true, colors: P.colors, logo: P.logo, sources: 'SOURCES.md', asOf: P.asOf,
    ...(P.paid ? { paid: true } : {}), ...(P.freeAgents ? { freeAgents: true, label: P.label, labelShort: P.labelShort } : {}), ...(P.logoPending ? { logoPending: true } : {}), ...(P.hidden ? { hidden: true } : {}), // hidden: not listed anywhere until owned (WWE Pack, unannounced)
    shows: [], events: [], arena: P.arenas[0], arenas: P.arenas.slice(1), belts, teams, trophies: [], roster: out };
  fs.mkdirSync(path.join(OUT, id), { recursive: true }); fs.writeFileSync(path.join(OUT, id, 'pack.json'), JSON.stringify(pack, null, 1));
  fs.writeFileSync(path.join(OUT, id, 'SOURCES.md'), P.sources() + (P.beltSources ? P.beltSources() : '')); // beltSources: WWE Pack belts file
  const idx = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')); if (!idx.packs.includes(id)) { idx.packs.push(id); fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(idx, null, 1)); }
  return pack; }
export function buildPack(id) { const def = (awaitImport(id)); if (def.dlcPack) return buildDlcPack(id, def); if (def.legends) return buildLegends(id, def); const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/real-packs', id + '.roster.json'), 'utf8'));
  const P = def; const roster = [...R.roster.map(w => Object.assign({}, w, (P.fix || {})[w.name] || {})), ...(P.extraRoster || [])].filter(w => !(P.drop || []).includes(w.name)); const ids = new Map(); const out = [];
  const champs = new Map(); for (const t of P.titles) for (const h of (t.holders || [])) champs.set(h, /world/i.test(t.name) && !/tag|trios|six|television|tv/i.test(t.name) ? 'world' : 'yes');
  for (const w of roster) { const wid = id + '-' + slug(w.name); if (ids.has(wid)) continue; ids.set(w.name, wid); ids.set(wid, wid);
    const RM = realMoves(id, w, (P.styles || {})[w.name] || styleOf(w), movesOf); const style = RM.style; const moves = RM.moves; const set = STYLE_SET[style] || 'strong';
    const look = handLook(lookOf(w, P, (P.masked || {})[w.name]), HAND[id] && HAND[id][w.name]); const unknown = [!w.heightCm && 'height', !w.weightKg && 'weight', w.divisionUnknown && 'division'].filter(Boolean);
    const o = { id: wid, name: w.name, nick: w.nick || '', promo: id, gender: w.gender, align: (P.heels || []).includes(w.name) || HEEL.test(w.team || '') ? 'heel' : 'face', style, music: pickH(['Neon Rush', 'Thunder Road', 'Strong Style', 'Highflyer', 'Street Brawl', 'Cold Steel', 'Monster Truck', 'Graveyard Shift', 'Big Man Walk', 'Technician'], w.name, 'm'),
      look, stats: statsOf(w, style, champs.get(w.name)), moves, logic: Object.assign({}, LOGIC[set] || LOGIC.strong, style === 'Hardcore' || P.hardcore ? { weapons: 70, outside: 65 } : {}) };
    // real moves: names shown in matches, which moves count as finishers, entrance + original theme for champions / top names
    if (Object.keys(RM.moveNames).length) o.moveNames = RM.moveNames; if (RM.finMoves.length) o.finMoves = RM.finMoves; if (RM.finishers.length) o.finishers = RM.finishers; if (RM.signatures.length) o.signatures = RM.signatures.slice(0, 8);
    if (RM.entrance) o.entrance = RM.entrance; if (RM.theme) o.music = RM.theme;
    if (w.heightCm) o.heightCm = w.heightCm; if (w.weightKg) o.weightKg = w.weightKg; if (unknown.length) o.unknown = unknown;
    const hl = HAND[id] && HAND[id][w.name]; if (hl && hl.height && !w.heightCm) { o.heightCm = hl.height; if (o.unknown) { o.unknown = o.unknown.filter(u => u !== 'height'); if (!o.unknown.length) delete o.unknown; } } // billed height noted with the hand look
    o.bio = [w.hometown ? 'From ' + w.hometown + '.' : '', RM.finishers.length ? 'Finisher' + (RM.finishers.length > 1 ? 's' : '') + ': ' + RM.finishers.join(', ') + '.' : w.finisher ? 'Finisher: ' + w.finisher + '.' : '', RM.signatures.length ? 'Signature moves: ' + RM.signatures.slice(0, 5).join(', ') + '.' : '', w.styleHint ? 'Style: ' + w.styleHint + '.' : '', w.team ? 'Team/faction: ' + w.team + '.' : ''].filter(Boolean).join(' ');
    if (w.sourceNote) o.sourceNote = w.sourceNote; out.push(o); }
  const idOf = n => ids.get(n) || (() => { throw new Error(id + ': holder/team member not on roster: ' + n); })();
  const teams = [...R.teams, ...(P.teams || [])].filter(t => !(P.dropTeams || []).includes(t.name)).map(t => ({ id: id + '-team-' + slug(t.name), name: t.name, kind: t.kind, members: t.members.filter(m => ids.has(m)).map(idOf) })).filter(t => t.members.length >= 2);
  const seen = new Set(); const T2 = teams.filter(t => !seen.has(t.id) && seen.add(t.id));
  const belts = P.titles.map(t => { const b = { id: t.id, name: t.name, short: t.short || '', division: t.teamSize === 3 ? 'Trios' : t.teamSize === 2 ? 'Tag' : 'Singles', teamSize: t.teamSize || 1, women: !!t.women, holders: (t.holders || []).map(idOf), pixel: t.pixel };
    // photo cut-out of the real belt (owner, 2026-12-29): data/packs/<id>/belts/<title id>.webp (~512 px) + -s.webp (in-match), made by the
    // Hark-workspace tool phase4/tools/beltcut.py from the owner-supplied photos (photos themselves never committed). Pixel art stays as fallback.
    const pf = path.join(OUT, id, 'belts', t.id + '.webp'); if (fs.existsSync(pf) && !t.placeholder) { const meta = JSON.parse(fs.readFileSync(path.join(OUT, id, 'belts', t.id + '.json'), 'utf8'));
      Object.assign(b, { photo: `data/packs/${id}/belts/${t.id}.webp`, photoSmall: `data/packs/${id}/belts/${t.id}-s.webp`, photoAspect: meta.aspect }); if (t.photoPlate) b.photoPlate = t.photoPlate; if (t.photoNote) b.photoNote = t.photoNote; b._strap = meta.strap; b._plate = meta.plate; }
    if (t.placeholder) b.placeholder = true; if (t.artFlag) b.artFlag = t.artFlag; if (t.aired) b.aired = t.aired; if (t.note) b.note = t.note;
    // procedural fallback colours (belt editor / pixel art switched off)
    const M = { gold: '#e2b84a', silver: '#c8ced6', rose: '#dcaa88', black: '#3a3f48', white: '#eef0f4' }[(t.pixel.plate && t.pixel.plate.metal) || t.pixel.metal || 'gold'] || '#e2b84a';
    Object.assign(b, { strap: t.pixel.strap, strapTex: t.pixel.tex === 'croc' ? 'croc' : t.pixel.tex === 'snake' ? 'snake' : 'leather', stitch: t.pixel.stitch || '#c9a64a', plate: { shape: 'oval', w: 1.1, h: 1, color: M, edge: '#5a4a2a', inner: M }, layers: [{ kind: 'text', text: (t.short || t.name).toUpperCase().slice(0, 14), color: '#2a2a2a', y: 0, size: 0.13 }], sides: { count: 2 * ((t.pixel.sides || []).length || 1), shape: 'rect', color: M, edge: '#5a4a2a', inner: M }, gems: { count: 0 } });
    if (b._strap) { b.strap = b._strap; b.plate.color = b._plate; } delete b._strap; delete b._plate; // worn-belt sprite colours sampled from the photo
    return b; });
  const pack = { schema: 'wrestleworld.pack/1', id, name: P.name, short: P.short, original: false, real: true, colors: P.colors, logo: P.logo === null ? null : (P.logo || 'logo.png'), ...(P.logoPending ? { logoPending: true } : {}), sources: 'SOURCES.md', asOf: P.asOf,
    shows: P.shows, events: P.events || P.shows.map(s => s.name), arena: P.arenas[0], arenas: P.arenas.slice(1), belts, teams: T2, trophies: (P.trophies || []).map(tr => Object.assign({}, tr, tr.history ? { history: tr.history.map(h => Object.assign({}, h, { holders: h.holders.map(idOf), names: h.holders.slice() })) } : {})), roster: out };
  fs.mkdirSync(path.join(OUT, id), { recursive: true }); fs.writeFileSync(path.join(OUT, id, 'pack.json'), JSON.stringify(pack, null, 1));
  if (P.sources) fs.writeFileSync(path.join(OUT, id, 'SOURCES.md'), (typeof P.sources === 'function' ? P.sources(R) : P.sources) + lookRefs(HAND[id]));
  { const sp = path.join(OUT, id, 'SOURCES.md'); const cur = fs.existsSync(sp) ? fs.readFileSync(sp, 'utf8').split('\n## Finishers, signature moves & movesets')[0].replace(/\s+$/, '\n') : ''; fs.writeFileSync(sp, cur + movesSources(id, out)); }
  const idx = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')); if (!idx.packs.includes(id)) { idx.packs.push(id); fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(idx, null, 1)); }
  return pack; }
const DEFS = {}; function awaitImport(id) { if (!DEFS[id]) throw new Error('definition not loaded: ' + id); return DEFS[id]; }
export async function loadDefs(ids) { for (const id of ids) { DEFS[id] = (await import(path.join(ROOT, 'tools/real-packs', id + '.mjs'))).default; const hf = path.join(ROOT, 'tools/real-packs', id + '.looks.json'); HAND[id] = fs.existsSync(hf) ? JSON.parse(fs.readFileSync(hf, 'utf8')) : null; } }
if (process.argv[1] && process.argv[1].endsWith('build-real-packs.mjs')) { const want = process.argv.slice(2).length ? process.argv.slice(2) : REAL.filter(id => fs.existsSync(path.join(ROOT, 'tools/real-packs', id + '.mjs')));
  await loadDefs(want); for (const id of want) { const p = buildPack(id); console.log(`${id}: ${p.roster.length} wrestlers, ${p.teams.length} teams, ${p.belts.length} titles (${p.belts.filter(b => b.placeholder).length} placeholder belts), ${1 + p.arenas.length} ring(s), ${p.shows.length} show(s)`); } }
