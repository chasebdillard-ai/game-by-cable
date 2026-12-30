// Real finishers / signatures / movesets / entrances for the real packs — called by tools/build-real-packs.mjs for every wrestler.
// Data: picks.mjs (hand picks for champions + top names), <id>.cm.json (Cagematch profiles: style + signature moves, fetched 2026-12-29),
// <id>.roster.json (promotion roster pages: finisher / signature text). Logic: movesets.mjs.
import fs from 'fs'; import path from 'path';
import { PICKS } from './picks.mjs';
import { buildMoveset, splitMoves, resolveMove, rankFinisher, styleFromCM, displayName } from './movesets.mjs';
const DIR = path.dirname(new URL(import.meta.url).pathname);
const CM = {}; const cmOf = id => CM[id] || (CM[id] = fs.existsSync(path.join(DIR, id + '.cm.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, id + '.cm.json'), 'utf8')) : {});
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const THEME_WORDS = ['Overdrive', 'Uprising', 'Voltage', 'Crown', 'Signal', 'Pulse', 'Run', 'Ascent', 'Rumble', 'Heatwave', 'Storm Front', 'Last Call', 'Daybreak', 'Iron Sky', 'Riot', 'Night Drive'];
const TAUNT_OF = { taunt1: 'tRaise', taunt2: 'tFlex', taunt3: 'tPoint', celebrate: 'tRaise', cupEar: 'tCrowd', beltPose: 'tBelt' };
/** style, moveset, real move names, finishers, entrance and theme for one roster entry */
export function realMoves(id, w, baseStyle, movesOf) {
  const pick = ((PICKS[id] || {})[w.name]) || null; const cm = cmOf(id)[w.name] || null;
  const style = (pick && pick.style) || (cm && styleFromCM(cm.style, w.weightKg || 0, baseStyle)) || baseStyle;
  const base = movesOf(Object.assign({}, w, { finisher: '', signature: '' }), style).moves;
  let list = [], nFin = 1, src = [];
  if (pick && pick.f) { list = [...pick.f, ...(pick.s || [])]; nFin = pick.f.length; src.push('pick'); }
  const rosterFin = splitMoves(w.finisher), rosterSig = splitMoves(w.signature), cmSig = (cm && cm.sig) || [];
  if (!list.length) { if (rosterFin.length) { list = [...rosterFin]; nFin = Math.min(2, rosterFin.length) || 1; src.push('roster'); }
    else if (rosterSig.length) { list = [...rosterSig]; nFin = 1; src.push('roster'); } }
  if (!pick || !pick.s) { const extra = list.length ? cmSig : rankFinisher(cmSig, style); if (extra.length) { if (!list.length) nFin = 1; list = [...list, ...rosterSig.filter(x => !list.includes(x)), ...extra]; src.push('cagematch'); } }
  if (cm) src.push('cagematch');
  // drop duplicates (same library move under two names keeps the first name) and moves we can't place
  // an authored/official finisher we can't animate keeps its name (bio) but never promotes a signature into the finisher list
  const seen = new Set(); const clean = []; const lostFin = []; let nf = nFin; list.forEach((n, i) => { const r = resolveMove(n); const k = displayName(n).toLowerCase(); if (!r || seen.has(k)) { if (i < nFin) { nf--; if (!r && (pick || src.includes('roster'))) lostFin.push(displayName(n)); } return; } seen.add(k); clean.push(n); });
  const ms = buildMoveset(base, clean, { finishers: Math.max(0, nf) });
  const out = { style, moves: ms.moves, moveNames: ms.moveNames, finMoves: ms.finMoves, finishers: [...lostFin, ...ms.finishers.slice(0, Math.max(0, nf))], signatures: ms.signatures, src: [...new Set(src)], cmUrl: cm && cm.url };
  if (!clean.length && !lostFin.length) { out.finishers = []; out.signatures = []; }
  if (pick && pick.ent) { const e = pick.ent; out.entrance = {}; if (e.walk) out.entrance.style = e.walk; if (e.pose) out.entrance.pose = e.pose; if (e.pyro) out.entrance.pyro = e.pyro; if (e.light) out.entrance.light = e.light; if (e.look) out.entrance.look = e.look; if (e.beats) out.entrance.beats = e.beats;
    out.theme = e.theme || (w.name.split(' ').slice(-1)[0] + ' ' + THEME_WORDS[hash(w.name) % THEME_WORDS.length]); if (e.pose && TAUNT_OF[e.pose]) out.moves.taunt = TAUNT_OF[e.pose]; }
  return out; }
/** "Finishers & movesets" section for a pack's SOURCES.md */
export function movesSources(id, roster) { const cm = cmOf(id); const picks = PICKS[id] || {}; const L = ['', '## Finishers, signature moves & movesets (added 2026-12-29)', '',
  'Real move names are shown in matches; each is animated by the closest move in the game\'s own library (new library entries added for Swanton 450, 630 senton, short-arm lariat (Rainmaker), sunset-flip powerbomb (Code Red), package piledriver, electric chair driver (One-Winged Angel), fireman\'s carry knee (GTS family) and curb stomp).',
  'Sources (accessed 2026-12-29): the wrestler\'s Cagematch profile ("Signature moves" + "Wrestling style"), the promotion\'s roster page text already in `tools/real-packs/' + id + '.roster.json`, and for champions/top names (`tools/real-packs/picks.mjs`) December 2026 match reports (promotion results pages, Cageside Seats, Wrestling Inc., F4W, PWMania, Fightful, Slam Wrestling).', '',
  '| Wrestler | Finisher(s) in game | Source |', '|---|---|---|'];
  for (const w of roster) { const c = cm[w.name]; const s = [picks[w.name] ? 'hand pick (match reports)' : '', c ? `[Cagematch](${c.url})` : '', w.finisher || w.signature ? 'roster page' : ''].filter(Boolean).join(' · ') || '— (no source found: style moveset)';
    L.push(`| ${w.name} | ${(w.finishers || []).join(' / ') || '—'} | ${s} |`); }
  return L.join('\n') + '\n'; }
