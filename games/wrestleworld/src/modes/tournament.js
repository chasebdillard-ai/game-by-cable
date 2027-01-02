// Tournament mode UI: hub (saved tournaments), creator (purpose, format, seeding, entrants, per-round match types)
// and the bracket / blocks screen (play, watch CPU vs CPU or sim each match; winners advance). Logic: data/tournament.js.
import { el, pick } from '../engine/util.js';
import { confirmBox, show, back, btn, opt, foot, toast, refresh, root } from './ui.js';
import { DB, wrestler, lockedWrestler, promo, recordOf, tournaments, tournament as getT, saveTournament, deleteTournament, vacateForTournament, completeTournament, trophy as getTrophy } from '../data/store.js';
import * as TZ from '../data/tournament.js';
import { RULE_TYPES, defaultRules } from '../data/data.js';
import { holderCount, localDate, titleTag } from '../data/titles.js';
import { drawBelt, paintBelt, paintBeltLit } from '../render/belt.js';
import { drawTrophy } from '../render/trophy.js';
import { crispPortrait } from '../render/crisp.js';
import { getPose } from '../render/sprite.js';
import { sfx } from '../audio/audio.js';
import { lockedCards } from './dlc-ui.js';
let G = null; export function bindTournament(game) { G = game; }
const nameOf = id => (wrestler(id) || {}).name || id;
const tName = (t, i) => TZ.entrantName(t, i, nameOf);
const TEAM = [[1, 'Singles'], [2, 'Tag teams'], [3, 'Trios']];
const ruleName = type => (RULE_TYPES.find(r => r[0] === type) || [, 'Normal'])[1];
// match types a tournament round can use (WarCage needs teams; Chamber of Elimination / tables are separate matches)
const ROUND_TYPES = RULE_TYPES.filter(([id]) => id !== 'warcage' && id !== 'chamber'); // both need their own side counts
const portrait = (w, cw = 30, ch = 36) => { const c = el('canvas', { width: cw, height: ch }); if (w) crispPortrait(c, w.look, getPose('stance'), 1, 0.92); return c; };
/** entrant rating for seeding by record and for sims: stats average + win % */
export function rating(e) { const ws = e.members.map(wrestler).filter(Boolean); if (!ws.length) return 50; const st = ws.reduce((s, w) => s + Object.values(w.stats || {}).reduce((a, b) => a + b, 0) / Math.max(1, Object.keys(w.stats || {}).length), 0) / ws.length;
  const rec = e.members.map(recordOf); const m = rec.reduce((s, r) => s + r.matches, 0), wv = rec.reduce((s, r) => s + r.w, 0); return st + (m ? (wv / m - 0.5) * 30 : 0); }
export function prizeArt(t, w = 220, h = 120) { const c = el('canvas', { width: w, height: h, class: 'beltc' }); const g = c.getContext('2d');
  if (t.purpose === 'trophy') { const tr = getTrophy(t.trophyId); if (tr) drawTrophy(g, tr, w / 2, h - 2, h - 4); }
  else { const b = DB.titles.find(x => x.id === t.titleId); if (b) paintBeltLit(c, b, w / 2, h / 2, w * 0.95); } return c; }
function purposeLine(t) { const title = DB.titles.find(x => x.id === t.titleId), tr = getTrophy(t.trophyId);
  return t.purpose === 'vacant' ? 'For the vacant ' + (title ? title.name : 'championship') : t.purpose === 'contender' ? '#1 contendership — ' + (title ? title.name : 'title') : t.purpose === 'trophy' ? (tr ? tr.name : 'Trophy') : 'Tournament'; }

// ---------------- hub ----------------
export const TournamentHub = { render() { const list = tournaments().slice().reverse();
  const row = t => el('div', { class: 'tz-row nav', tabindex: 0, 'data-key': 'tz-' + t.id, onclick: () => show(t.status === 'setup' ? Creator(t.id) : Bracket(t.id), true) },
    el('div', { class: 'tz-n' }, t.name, el('small', {}, purposeLine(t) + ' · ' + (t.format === 'blocks' ? 'Round robin' : t.format === 'royal' ? 'Battle royal' : t.bracketSize + '-man bracket') + ' · ' + TEAM.find(x => x[0] === t.teamSize)[1])),
    el('div', { class: 'tz-s ' + t.status }, t.status === 'done' ? '🏆 ' + tName(t, t.champion) : t.status === 'running' ? 'IN PROGRESS' : 'SETUP'));
  return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, 'TOURNAMENTS', el('small', {}, list.length + ' IN THIS SAVE')),
    el('div', { class: 'body col tz-hub' }, el('div', { class: 'row' }, btn('＋ NEW TOURNAMENT', () => { const t = TZ.newTournament({ name: 'Cup ' + new Date().getFullYear(), arenaId: DB.arenas[0].id, trophyId: (DB.trophies[0] || {}).id || null }); TZ.fitRounds(t); saveTournament(t); show(Creator(t.id), true); }, { 'data-key': 'new' })),
      ...list.map(row), list.length ? null : el('div', { class: 'keys' }, 'No tournaments yet. Crown a #1 contender, fill a vacant title or award a cup — single elimination (4–32) or round-robin blocks, singles, tag or trios.')),
    foot(['A', 'Open'], ['B', 'Back'])); }, onBack() { back(); } };

// ---------------- creator ----------------
export function Creator(id) { let T = getT(id); const save = () => { TZ.fitRounds(T); saveTournament(T); };
  const titlesFor = () => DB.titles.filter(x => holderCount(x) === T.teamSize);
  return { render() { T = getT(id) || T; if (!T) return el('div'); TZ.fitRounds(T);
    const needTitle = T.purpose === 'vacant' || T.purpose === 'contender'; if (needTitle && !titlesFor().some(x => x.id === T.titleId)) T.titleId = (titlesFor()[0] || {}).id || null; if (T.purpose === 'trophy' && !getTrophy(T.trophyId)) T.trophyId = (DB.trophies[0] || {}).id || null;
    const nameIn = el('input', { type: 'text', class: 'nav tx', value: T.name, maxlength: 48, 'data-key': 'tname' }); nameIn.addEventListener('input', () => { T.name = nameIn.value; save(); });
    if (T.format === 'royal' && T.teamSize !== 1) { T.teamSize = 1; T.entrants = T.entrants.filter(e => e.members.length === 1); }
    const rounds = T.format === 'royal' ? [el('div', { class: 'keys', 'data-key': 'royalfmt' }, 'Over-the-top-rope battle royal: 3–6 entrants = one battle royal; 7–36 = heats of up to 6, then a final (last two in the ring of each heat with 2–3 heats, heat winners with 4–6). Singles only.')] : T.format === 'single' ? T.rounds.map((r, i) => opt(TZ.roundName(T, i + 1), ROUND_TYPES, () => r.type, v => { r.type = v; save(); }, 'round' + i)) : [opt('Block matches', ROUND_TYPES, () => T.blockType, v => { T.blockType = v; save(); }, 'btype'), opt('Final', ROUND_TYPES, () => T.finalType, v => { T.finalType = v; save(); }, 'ftype')];
    const left = el('div', { class: 'panel', style: { flex: '1 1 300px' } }, el('h3', {}, 'TOURNAMENT'), el('div', { class: 'frow' }, el('label', {}, 'Name'), el('div', { class: 'fctl' }, nameIn)),
      opt('Purpose', TZ.PURPOSES, () => T.purpose, v => { T.purpose = v; save(); refresh(); }, 'purpose'),
      needTitle ? opt('Championship', titlesFor().length ? titlesFor().map(x => [x.id, x.name + titleTag(x)]) : [[null, 'No ' + TEAM.find(x => x[0] === T.teamSize)[1].toLowerCase() + ' titles — create one in Edit']], () => T.titleId, v => { T.titleId = v; save(); refresh(); }, 'title') : null,
      T.purpose === 'vacant' ? el('div', { class: 'keys' }, '🏆 The title is declared vacant when the tournament starts; the winner of the final becomes champion (lineage: "Won tournament"). The belt sits on a podium by the commentary desk during every match.') : null,
      T.purpose === 'contender' ? el('div', { class: 'keys' }, '⭐ The winner gets the #1 Contender tag for this title (Champions screen) and the next title match.') : null,
      T.purpose === 'trophy' ? opt('Trophy', DB.trophies.length ? DB.trophies.map(x => [x.id, x.name]) : [[null, 'No trophies — create one in Edit → Trophies']], () => T.trophyId, v => { T.trophyId = v; save(); refresh(); }, 'trophy') : null,
      T.format === 'royal' ? null : opt('Teams', TEAM, () => T.teamSize, v => { T.teamSize = v; T.entrants = []; save(); refresh(); }, 'tsize'),
      opt('Format', TZ.FORMATS, () => T.format, v => { T.format = v; save(); refresh(); }, 'format'),
      T.format === 'royal' ? null : T.format === 'single' ? opt('Bracket', TZ.BRACKET_SIZES.map(n => [n, n + ' entrants']), () => T.bracketSize, v => { T.bracketSize = v; if (T.entrants.length > v) T.entrants.length = v; save(); refresh(); }, 'bsize') : opt('Blocks', [[1, '1 block (top 2 meet in the final)'], [2, '2 blocks (block winners meet)']], () => T.blocks, v => { T.blocks = v; save(); }, 'blocks'),
      opt('Seeding', TZ.SEEDINGS, () => T.seeding, v => { T.seeding = v; save(); }, 'seeding'),
      opt('Ring', (T.format === 'royal' ? DB.arenas.filter(a => !a.double) : DB.arenas).map(a => [a.id, a.name]), () => T.arenaId || DB.arenas[0].id, v => { T.arenaId = v; save(); }, 'arena'),
      el('h3', { style: { marginTop: '10px' } }, 'MATCH TYPE PER ROUND'), ...rounds,
      el('div', { class: 'keys' }, 'No draws, no time limits: every match ends with a winner. Fewer entrants than the bracket? The top seeds get byes.'));
    const max = T.format === 'single' ? T.bracketSize : T.format === 'royal' ? TZ.ROYAL_MAX : 16;
    const card = (e, i) => el('div', { class: 'tz-ent' }, el('b', {}, '#' + (i + 1)), ...e.members.map(id => portrait(wrestler(id))), el('span', { class: 'nm' }, e.name || e.members.map(nameOf).join(' & ')),
      el('button', { class: 'btn nav mini' + (T.control[e.key] ? ' p1' : ''), 'data-key': 'ctl' + i, onclick: () => { T.control[e.key] = T.control[e.key] ? null : 'p1'; save(); refresh(); } }, T.control[e.key] ? 'P1' : 'CPU'),
      i ? el('button', { class: 'btn nav mini', onclick: () => { [T.entrants[i - 1], T.entrants[i]] = [T.entrants[i], T.entrants[i - 1]]; save(); refresh(); } }, '▲') : null,
      el('button', { class: 'btn nav mini', onclick: () => { T.entrants.splice(i, 1); save(); refresh(); } }, '✕'));
    const right = el('div', { class: 'panel', style: { flex: '2 1 420px' } }, el('h3', {}, `ENTRANTS ${T.entrants.length}/${max}` + (T.teamSize > 1 ? ' — pick ' + T.teamSize + ' wrestlers per team' : '')),
      el('div', { class: 'row' }, btn('＋ ADD', () => addEntrant(T, save), { 'data-key': 'add' }), btn('FILL RANDOM', () => { fillRandom(T, max); save(); refresh(); }, { 'data-key': 'fill' }), btn('CLEAR', () => { T.entrants = []; save(); refresh(); })),
      el('div', { class: 'tz-ents' }, ...T.entrants.map(card)),
      el('div', { class: 'row', style: { marginTop: '10px' } }, btn('▶ START TOURNAMENT', () => start(T), { 'data-key': 'start', disabled: T.entrants.length < (T.format === 'royal' ? 3 : 2) ? true : null }), btn('DELETE', async () => { if (await confirmBox('Delete ' + T.name + '?')) { deleteTournament(T.id); back(); } })));
    return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, 'TOURNAMENT', el('small', {}, 'CREATE · ' + purposeLine(T).toUpperCase())), el('div', { class: 'body' }, left, right), foot(['A', 'Change'], ['←→', 'Option'], ['B', 'Back'])); },
    onBack() { back(); } };
}
function used(T) { return new Set(T.entrants.flatMap(e => e.members)); }
function fillRandom(T, max) { const u = used(T); const pool = DB.wrestlers.filter(w => !u.has(w.id)); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  while (T.entrants.length < max && pool.length >= T.teamSize) { const mem = pool.splice(0, T.teamSize).map(w => w.id); T.entrants.push({ key: 'e' + Date.now().toString(36) + T.entrants.length, members: mem, name: '' }); } }
function addEntrant(T, save) { const members = []; let tab = 'all'; const box = el('div', { class: 'picker' });
  const draw = () => { box.innerHTML = ''; const u = used(T); const tabs = el('div', { class: 'tabs' }, ...[['all', 'ALL'], ...DB.promos.map(p => [p.id, p.short || p.name]), ['custom', 'CUSTOM']].map(([id, n]) => el('button', { class: 'tab nav' + (tab === id ? ' on' : ''), onclick: () => { tab = id; draw(); } }, n)));
    const list = DB.wrestlers.filter(w => !u.has(w.id) && !members.includes(w.id) && (tab === 'all' || (tab === 'custom' ? w.custom : w.promo === tab)));
    const grid = el('div', { class: 'grid' }, ...list.map(w => el('button', { class: 'card nav', onclick: () => { members.push(w.id); sfx('select'); if (members.length >= T.teamSize) { T.entrants.push({ key: 'e' + Date.now().toString(36) + T.entrants.length, members: members.slice(), name: '' }); save(); box.remove(); refresh(); } else draw(); } }, portrait(w, 72, 88), w.name, el('small', {}, (promo(w.promo)?.short || 'CUSTOM') + ' · ' + w.style))),
      ...lockedCards(tab, () => draw()));
    box.append(el('div', { class: 'hdr' }, 'ADD ENTRANT', el('small', {}, T.teamSize > 1 ? `PICK MEMBER ${members.length + 1} OF ${T.teamSize}` + (members.length ? ' · ' + members.map(nameOf).join(' & ') : '') : 'PICK A WRESTLER')), tabs, grid, foot(['A', 'Pick'], ['B', 'Cancel']));
    setTimeout(() => { const f = grid.querySelector('.nav'); f && f.focus(); }, 0); };
  draw(); root().append(box); }
/** a tournament saved before the One More Run DLC lock (or after its code was removed) may hold locked legends: never run them */
function lockedIn(T, ents) { const ids = (ents || T.entrants).flatMap(e => (e && e.members) || []); const L = ids.map(lockedWrestler).filter(Boolean); if (L.length) toast('🔒 ' + L.map(w => w.name).join(', ') + (L.length > 1 ? ' are' : ' is') + ' One More Run DLC. Enter your code (Options → DLC) or replace ' + (L.length > 1 ? 'them' : 'them') + '.', 4200); return L.length > 0; }
function start(T) { if (lockedIn(T)) return; if (T.entrants.length < 2) return toast('Add at least 2 entrants'); if (T.format === 'royal' && T.entrants.length < 3) return toast('A battle royal needs at least 3 entrants');
  if ((T.purpose === 'vacant' || T.purpose === 'contender') && !T.titleId) return toast('Pick a championship first'); if (T.purpose === 'trophy' && !T.trophyId) return toast('Create a trophy first (Edit → Trophies)');
  TZ.startTournament(T, { rating, date: localDate() }); if (T.purpose === 'vacant') vacateForTournament(T, localDate()); saveTournament(T); sfx('select'); show(Bracket(T.id)); }

// ---------------- bracket / blocks ----------------
/** start one tournament match: play (P1 controls the entrant set to P1), watch (all CPU) or sim (instant) */
export function launch(T, m, mode) { if (lockedIn(T, m.ents ? m.ents.map(i => T.entrants[i]) : [T.entrants[m.a], T.entrants[m.b]])) return; if (m.ents) return launchRoyal(T, m, mode); const A = T.entrants[m.a], B = T.entrants[m.b]; const type = TZ.matchType(T, m); const label = TZ.matchLabel(T, m);
  if (mode === 'sim') { const r = TZ.quickSim(T, m, rating); TZ.reportResult(T, m.id, r.side, { method: r.method, mode: 'sim', date: localDate(), type }); saveTournament(T); return T.status === 'done' ? finish(T) : null; }
  const ctl = e => e.members.map(() => mode === 'play' && T.control[e.key] ? 0 : 'cpu'); const rules = Object.assign(defaultRules(), { type, tornado: false });
  const prize = T.purpose === 'vacant' && T.titleId ? { kind: 'belt', id: T.titleId } : T.purpose === 'trophy' && T.trophyId ? { kind: 'trophy', id: T.trophyId } : null;
  G.startMatch({ size: T.teamSize, sides: 2, teams: [A.members.slice(), B.members.slice()], ctrl: [ctl(A), ctl(B)], rules, arenaId: T.arenaId || DB.arenas[0].id, event: T.name + ' — ' + label,
    tournament: { id: T.id, mid: m.id, final: m.stage === 'final', prize, name: T.name, purpose: T.purpose, label } }); }
/** battle royal heat / final: every entrant in the match is a side (all singles) */
function launchRoyal(T, m, mode) { const label = TZ.matchLabel(T, m);
  if (mode === 'sim') { const r = TZ.quickSimRoyal(T, m, rating); TZ.reportRoyal(T, m.id, r.winner, { order: r.order, method: r.method, mode: 'sim', date: localDate() }); saveTournament(T); return T.status === 'done' ? finish(T) : null; }
  const E = m.ents.map(i => T.entrants[i]); const ctl = e => e.members.map(() => mode === 'play' && T.control[e.key] ? 0 : 'cpu');
  const prize = T.purpose === 'vacant' && T.titleId ? { kind: 'belt', id: T.titleId } : T.purpose === 'trophy' && T.trophyId ? { kind: 'trophy', id: T.trophyId } : null;
  const ar = DB.arenas.find(a => a.id === T.arenaId && !a.double) || DB.arenas.find(a => !a.double) || DB.arenas[0];
  G.startMatch({ size: 1, sides: E.length, teams: E.map(e => e.members.slice(0, 1)), ctrl: E.map(ctl), rules: Object.assign(defaultRules(), { type: 'royal', tornado: false }), arenaId: ar.id, event: T.name + ' — ' + label,
    tournament: { id: T.id, mid: m.id, final: m.stage === 'final', prize, name: T.name, purpose: T.purpose, label } }); }
/** called by main.onMatchEnd for tournament matches */
export function recordTournamentMatch(setup, m) { const tz = setup.tournament; const T = getT(tz.id); if (!T || !m.result) return null; const M = T.matches.find(x => x.id === tz.mid); if (!M || M.status !== 'pending') return { T };
  if (M.ents) { const order = (m.result.elims || []).map(e => M.ents[e.team]); TZ.reportRoyal(T, M.id, M.ents[m.result.winTeam], { order, method: m.result.method, mode: setup.ctrl.flat().some(c => c !== 'cpu') ? 'play' : 'watch', date: localDate() }); saveTournament(T); const done = T.status === 'done' ? completeTournament(T) : null; return { T, done }; }
  const side = m.result.winTeam === 0 ? 'a' : 'b'; TZ.reportResult(T, M.id, side, { method: m.result.method, mode: setup.ctrl.flat().some(c => c !== 'cpu') ? 'play' : 'watch', date: localDate(), type: m.result.type }); saveTournament(T);
  const done = T.status === 'done' ? completeTournament(T) : null; return { T, done }; }
function finish(T) { const res = completeTournament(T); toast(res ? '🏆 ' + res.name + ' wins the ' + T.name + '!' : 'Tournament complete', 3500); return res; }
export function Bracket(id) { let sel = null;
  return { render() { const T = getT(id); if (!T) return el('div');
    const ent = (i, m) => { if (i === undefined) return el('div', { class: 'tz-e tbd' }, 'TBD'); if (i === null) return el('div', { class: 'tz-e bye' }, 'BYE'); const e = T.entrants[i]; const won = m.status !== 'pending' && m.winner === i, lost = m.status === 'done' && m.winner !== i;
      return el('div', { class: 'tz-e' + (won ? ' won' : '') + (lost ? ' lost' : '') }, el('small', {}, String(e.seed)), portrait(wrestler(e.members[0]), 20, 24), el('span', {}, tName(T, i)), T.control[e.key] ? el('em', {}, 'P1') : null); };
    const mcard = m => el('div', { class: 'tz-m nav' + (sel === m.id ? ' sel' : '') + (m.stage === 'final' ? ' fin' : ''), tabindex: 0, 'data-key': 'm-' + m.id, onclick: () => { sel = m.id; refresh(); } }, ent(m.a, m), ent(m.b, m), el('div', { class: 'tz-meth' }, m.status === 'done' ? m.method + (m.mode === 'sim' ? '' : '') : m.status === 'bye' ? 'bye' : ruleName(TZ.matchType(T, m))));
    const rcard = m => el('div', { class: 'tz-m nav' + (sel === m.id ? ' sel' : '') + (m.stage === 'final' ? ' fin' : ''), tabindex: 0, 'data-key': 'm-' + m.id, onclick: () => { sel = m.id; refresh(); } }, el('div', { class: 'tz-meth' }, TZ.matchLabel(T, m).toUpperCase()),
      ...(m.ents ? (m.status === 'done' ? [...m.order, m.winner] : m.ents).map(i => { const e = T.entrants[i]; const won = m.status === 'done' && m.winner === i, q = m.status === 'done' && !won && m.order.indexOf(i) >= 0 ? m.order.length - m.order.indexOf(i) + 1 : 0;
        return el('div', { class: 'tz-e' + (won ? ' won' : '') + (m.status === 'done' && !won ? ' lost' : '') }, el('small', {}, m.status === 'done' ? (won ? '1' : String(q)) : String(e.seed)), portrait(wrestler(e.members[0]), 20, 24), el('span', {}, tName(T, i)), T.control[e.key] ? el('em', {}, 'P1') : null); }) : [el('div', { class: 'tz-e tbd' }, 'TBD — heat qualifiers')]),
      el('div', { class: 'tz-meth' }, m.status === 'done' ? m.method : 'Over the top rope · last one in wins'));
    let body;
    if (T.format === 'royal') { body = el('div', { class: 'tz-bracket' }, ...[['heat', 'HEATS'], ['final', T.matches.length > 1 ? 'FINAL' : 'BATTLE ROYAL']].filter(([st]) => T.matches.some(m => m.stage === st)).map(([st, h]) => el('div', { class: 'tz-round' }, el('h4', {}, h), el('div', { class: 'tz-col' }, ...T.matches.filter(m => m.stage === st).map(rcard))))); }
    else if (T.format === 'blocks') { const blocks = Array.from({ length: T.blocks }, (_, k) => k);
      body = el('div', { class: 'tz-blocks' }, ...blocks.map(k => el('div', { class: 'panel tz-block' }, el('h3', {}, TZ.blockName(k)), el('table', { class: 'st' }, el('tr', {}, el('th', {}, ''), el('th', {}, 'Pts'), el('th', {}, 'W-L')), ...TZ.standings(T, k).map(r => el('tr', {}, el('td', {}, tName(T, r.i)), el('td', {}, String(r.pts)), el('td', {}, r.w + '-' + r.l)))),
        el('div', { class: 'tz-col' }, ...T.matches.filter(m => m.stage === 'block' && m.block === k).map(mcard)))), el('div', { class: 'panel tz-block' }, el('h3', {}, 'FINAL'), ...T.matches.filter(m => m.stage === 'final').map(mcard)));
    } else { const R = TZ.roundCount(T); body = el('div', { class: 'tz-bracket' }, ...Array.from({ length: R }, (_, r) => el('div', { class: 'tz-round' }, el('h4', {}, TZ.roundName(T, r + 1).toUpperCase() + ' · ' + ruleName((T.rounds[r] || {}).type)), el('div', { class: 'tz-col' }, ...T.matches.filter(m => m.round === r + 1).map(mcard))))); }
    const S = T.matches.find(m => m.id === sel && m.status === 'pending' && m.a != null && m.b != null) || TZ.nextMatch(T);
    const anyP1 = S && (S.ents || [S.a, S.b]).some(i => T.control[T.entrants[i].key]);
    const bar = T.status === 'done' ? el('div', { class: 'tz-champ' }, prizeArt(T), el('div', {}, el('div', { class: 'tr-h' }, (T.purpose === 'contender' ? '#1 CONTENDER: ' : T.purpose === 'vacant' ? 'NEW CHAMPION: ' : 'WINNER: ') + tName(T, T.champion)), el('div', { class: 'tr-s' }, purposeLine(T) + (T.appliedResult && T.appliedResult.entry ? ' · ' + T.appliedResult.entry.year : '')), el('div', { class: 'row' }, btn('CHAMPIONS', async () => { const V = await import('./universe.js'); show(V.Champions, true); }, { 'data-key': 'champs' }))))
      : el('div', { class: 'tz-bar' }, S ? el('div', { class: 'tz-next' }, el('b', {}, TZ.matchLabel(T, S).toUpperCase() + ': '), (S.ents ? S.ents.map(i => tName(T, i)).join(', ') : tName(T, S.a) + ' vs ' + tName(T, S.b)), el('small', {}, ' · ' + ruleName(TZ.matchType(T, S)))) : null,
        S && anyP1 ? btn('▶ PLAY', () => launch(T, S, 'play'), { 'data-key': 'play' }) : null, S ? btn('👁 WATCH', () => launch(T, S, 'watch'), { 'data-key': 'watch' }) : null, S ? btn('⏩ SIM', () => { launch(T, S, 'sim'); sel = null; refresh(); }, { 'data-key': 'sim' }) : null,
        btn('SIM ROUND', () => { const r = S ? S.round : 1; for (const m of T.matches.filter(q => q.round === r && q.status === 'pending' && q.a != null && q.b != null && (!q.stage || q.stage === S.stage))) launch(T, m, 'sim'); refresh(); }, { 'data-key': 'simround' }),
        btn('SIM ALL', () => { let n = 0, m; while ((m = TZ.nextMatch(T)) && n++ < 200) launch(T, m, 'sim'); refresh(); }, { 'data-key': 'simall' }));
    return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, T.name.toUpperCase(), el('small', {}, purposeLine(T).toUpperCase() + ' · ' + (T.format === 'blocks' ? 'ROUND ROBIN' : T.format === 'royal' ? 'BATTLE ROYAL · ' + T.entrants.length + ' ENTRANTS' : T.bracketSize + '-MAN BRACKET'))),
      bar, el('div', { class: 'body col tz-body' }, prizeOnTop(T), body), foot(['A', 'Select match'], ['B', 'Back'])); },
    onBack() { G.toTournaments(); } };
}
function prizeOnTop(T) { return T.status === 'done' ? null : (T.purpose === 'vacant' || T.purpose === 'trophy') ? el('div', { class: 'tz-prize' }, prizeArt(T, 160, 70), el('span', {}, T.purpose === 'vacant' ? 'VACANT — on the line in the final' : 'On the podium at ringside')) : null; }
