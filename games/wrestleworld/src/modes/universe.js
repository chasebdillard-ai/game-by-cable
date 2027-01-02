// The save-file universe: Champions (every title by promotion, holders, belt, reign stats, lineage) and
// Roster & Records (W/L/D, recent matches, title history per wrestler). Data comes from the save via store.js.
import { el, whenImg } from '../engine/util.js';
import { show, back, btn, foot, refresh } from './ui.js';
import { DB, wrestler, promo, recordOf, contenderFor, tournaments, trophiesOf } from '../data/store.js';
import { drawTrophy } from '../render/trophy.js';
import { entrantName } from '../data/tournament.js';
import { localDate } from '../data/titles.js';
import { daysBetween } from '../data/records.js';
import { drawBelt, paintBelt, paintBeltLit } from '../render/belt.js';
import { BW as PBW, BH as PBH, drawPixelBelt } from '../render/belt-pixel.js';
import { crispPortrait, lazyPortrait } from '../render/crisp.js';
import { getPose } from '../render/sprite.js';
const nameOf = id => (wrestler(id) || {}).name || id;
const portrait = (w, cw = 40, ch = 48) => { const c = el('canvas', { width: cw, height: ch }); if (w) lazyPortrait(c, w.look, getPose('stance'), 1, 0.92); return c; };
/** close-up of the belt (Champions screen, when a title is opened): pixel belts at a whole-number zoom, procedural ones at 2× */
function beltZoom(t) { if (t.photo && !t.photoOff && !t.image) { const c = el('canvas', { width: 1024, height: Math.round(1024 / Math.max(1.3, t.photoAspect || 2.2)), class: 'beltzoom photo', 'data-key': 'zoom-' + t.id }); return paintBeltLit(c, t, c.width / 2, c.height / 2, c.width * 0.98, { sweep: true }); }
  if (t.pixel && !t.pixelOff && !t.image) { const z = 5; const c = el('canvas', { width: PBW * z, height: PBH * z, class: 'beltzoom', 'data-key': 'zoom-' + t.id }); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; drawPixelBelt(g, t.pixel, c.width / 2, c.height / 2, c.width); return c; }
  const c = el('canvas', { width: 640, height: 220, class: 'beltzoom', 'data-key': 'zoom-' + t.id }); try { drawBelt(c.getContext('2d'), t, 320, 110, 610); } catch (e) { } return c; }
function beltCanvas(t, w = 300, h = 100) { const c = el('canvas', { width: w, height: h, class: 'beltc' }); return paintBeltLit(c, t, w / 2, h / 2, w * 0.96); }
export function reignStats(t) { const h = (t.history || []); const cur = h[h.length - 1]; const today = localDate(); if (!(t.holders || []).length) return { vacant: true, cur };
  const won = cur && cur.won; return { cur, days: won ? daysBetween(won, today) : null, defenses: cur ? cur.defenses || 0 : 0, reignNo: cur ? cur.reign : 1, times: cur ? cur.timesHeld || 1 : 1, won }; }
let promoTab = null, open = null; let G = null; export function bindUniverse(g) { G = g; }
function trophyCanvas(t, w = 90, h = 100) { const c = el('canvas', { width: w, height: h, class: 'trc' }); const draw = () => { try { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); drawTrophy(g, t, w / 2, h - 1, h - 2); } catch (e) { } }; draw(); if (t && t.image) whenImg(t.image, draw); /* photo cup: redraw once it arrives */ return c; }
export const Champions = { render() {
  const promos = [...new Set(DB.titles.map(t => t.promo)), 'trophies', 'tourneys']; if (!promoTab || !promos.includes(promoTab)) promoTab = promos[0];
  const tabs = el('div', { class: 'tabs' }, ...promos.map(p => el('button', { class: 'tab nav' + (p === promoTab ? ' on' : ''), 'data-key': 'tab-' + p, onclick: () => { promoTab = p; open = null; refresh(); } }, (promo(p) || {}).logoUrl ? el('img', { class: 'tablogo', src: promo(p).logoUrl, alt: '' }) : null, p === 'trophies' ? '🏆 TROPHIES' : p === 'tourneys' ? 'TOURNAMENTS' : (promo(p) || {}).short || (promo(p) || {}).name || (p === 'custom' ? 'CUSTOM' : p))));
  const list = DB.titles.filter(t => t.promo === promoTab);
  const card = t => { const st = reignStats(t); const hold = (t.holders || []);
    const who = hold.length ? hold.map(nameOf).join(' & ') : t.legacy ? 'VACANT \u00b7 LEGACY TITLE' : 'VACANT';
    const stat = st.vacant ? (t.legacy ? 'Legacy title' + (t.years ? ' (' + t.years + ')' : '') + (t.legacyNote ? ' \u2014 ' + t.legacyNote : '') + ' \u2014 no current champion; win it in any title match' : 'Vacant — win it in any title match') : [st.won ? `since ${st.won}` : 'champion when this save began', st.days !== null ? `${st.days} day${st.days === 1 ? '' : 's'}` : null, `${st.defenses} defense${st.defenses === 1 ? '' : 's'}`, `reign #${st.reignNo}`, st.times > 1 ? `${st.times}× champion` : null].filter(Boolean).join(' · ');
    const lineage = open === t.id ? el('table', { class: 'st lineage' }, el('tr', {}, el('th', {}, '#'), el('th', {}, 'Champion'), el('th', {}, 'Won'), el('th', {}, 'Lost'), el('th', {}, 'Days'), el('th', {}, 'Def.'), el('th', {}, 'How')),
      ...(t.history || []).slice().reverse().map(r => el('tr', {}, el('td', {}, String(r.reign || '')), el('td', {}, (r.names || []).join(' & ')), el('td', {}, r.won || '—'), el('td', {}, r.lost || (r.holders && r.holders.length ? 'current' : '—')), el('td', {}, r.won ? String(daysBetween(r.won, r.lost || localDate())) : '—'), el('td', {}, String(r.defenses || 0)), el('td', {}, [r.method, r.from && r.from.length ? 'def. ' + r.from.join(' & ') : '', r.event || ''].filter(Boolean).join(' · ')))) ) : null;
    return el('div', { class: 'champ nav', tabindex: 0, 'data-key': 'c-' + t.id, onclick: () => { open = open === t.id ? null : t.id; refresh(); } },
      el('div', { class: 'ch-row' }, beltCanvas(t), el('div', { class: 'ch-info' }, el('div', { class: 'ch-t' }, t.name), el('div', { class: 'ch-d' }, (t.division || 'Singles')),
        el('div', { class: 'ch-h' }, ...hold.map(id => portrait(wrestler(id))), el('span', {}, who)), el('div', { class: 'ch-s' }, stat), contenderLine(t), t.placeholder ? el('div', { class: 'ch-s ph' }, 'Placeholder belt art — no reference photo yet') : null, t.artFlag ? el('div', { class: 'ch-s flag' }, 'Belt art ' + t.artFlag + ' — pending owner check') : null, open === t.id && t.aired ? el('div', { class: 'ch-s dim' }, 'As aired: ' + t.aired) : null,
        el('div', { class: 'ch-s dim' }, open === t.id ? 'Tap to close' : `Lineage: ${(t.history || []).length} reign${(t.history || []).length === 1 ? '' : 's'} — tap for the belt close-up + lineage`))), open === t.id ? beltZoom(t) : null, lineage); };
  if (promoTab === 'trophies' || promoTab === 'tourneys') return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, 'CHAMPIONS', el('small', {}, promoTab === 'trophies' ? 'TROPHIES & CUPS' : 'TOURNAMENT HISTORY')), tabs,
    el('div', { class: 'body col champs' }, ...(promoTab === 'trophies' ? trophyCards() : tourneyRows())), foot(['A', 'History'], ['LB/RB', 'Tab'], ['B', 'Back']));
  return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, 'CHAMPIONS', el('small', {}, 'THIS SAVE · ' + (list.length) + ' TITLES')), tabs,
    el('div', { class: 'body col champs' }, ...list.map(card), list.length ? null : el('div', { class: 'keys' }, 'No titles in this promotion yet — create one in Edit → Championships.')),
    foot(['A', 'Lineage'], ['LB/RB', 'Promotion'], ['B', 'Back'])); }, onBack() { back(); } };
let rosterTab = 'all', sel = null;
const teamsOf = id => (DB.teams || []).filter(t => t.members.includes(id));
export const Roster = { render() {
  const promos = [...new Set(DB.wrestlers.map(w => w.custom ? 'custom' : w.promo))];
  const tabs = el('div', { class: 'tabs' }, ...[['all', 'ALL'], ...promos.map(p => [p, (promo(p) || {}).freeAgents ? String(promo(p).name || 'Legends / Free Agents').toUpperCase() : (promo(p) || {}).short || (p === 'custom' ? 'CUSTOM' : p)])].map(([id, n]) => el('button', { class: 'tab nav' + (rosterTab === id ? ' on' : ''), onclick: () => { rosterTab = id; refresh(); } }, n)));
  const list = DB.wrestlers.filter(w => rosterTab === 'all' || (rosterTab === 'custom' ? w.custom : w.promo === rosterTab && !w.custom));
  const row = w => { const r = recordOf(w.id); const held = DB.titles.filter(t => (t.holders || []).includes(w.id)); const pct = r.matches ? Math.round(r.w / r.matches * 100) : 0;
    const det = sel === w.id ? el('div', { class: 'rs-det' },
      w.bio || w.heightCm || (w.unknown || []).length ? el('div', { class: 'keys' }, [w.unknown && w.unknown.includes('height') ? 'Height: not published' : (w.heightCm ? `${w.heightCm} cm` : ''), w.unknown && w.unknown.includes('weight') ? 'Weight: not published' : (w.weightKg ? `${w.weightKg} kg` : ''), w.bio || ''].filter(Boolean).join(' · ')) : null,
      el('div', { class: 'rs-h' }, 'TITLE HISTORY'), (r.titles || []).length ? el('table', { class: 'st' }, ...(r.titles || []).slice().reverse().map(t => el('tr', {}, el('td', {}, t.name), el('td', {}, (t.won || '—') + ' → ' + (t.lost || 'current')), el('td', {}, t.method || '')))) : el('div', { class: 'keys' }, held.length ? 'Champion since before this save began.' : 'No title reigns in this save yet.'),
      trophiesOf(w.id).length ? el('div', { class: 'rs-h' }, 'TROPHIES') : null, trophiesOf(w.id).length ? el('table', { class: 'st' }, ...trophiesOf(w.id).map(x => el('tr', {}, el('td', {}, '🏆 ' + x.trophy.name), el('td', {}, String(x.entry.year || '')), el('td', {}, x.entry.tournament || '')))) : null,
      el('div', { class: 'rs-h' }, 'RECENT MATCHES'), (r.last || []).length ? el('table', { class: 'st' }, ...(r.last || []).map(m => el('tr', {}, el('td', { class: 'res-' + m.res }, m.res), el('td', {}, 'vs ' + m.opp), el('td', {}, m.method + (m.title ? ' · ' + m.title : '')), el('td', {}, m.date || '')))) : el('div', { class: 'keys' }, 'No matches yet.')) : null;
    return el('div', { class: 'rs nav', tabindex: 0, 'data-key': 'w-' + w.id, onclick: () => { sel = sel === w.id ? null : w.id; refresh(); } },
      el('div', { class: 'rs-row' }, portrait(w), el('div', { class: 'rs-n' }, w.name, el('small', {}, ((promo(w.promo) || {}).short || 'CUSTOM') + ' · ' + w.style + (teamsOf(w.id).length ? ' · ' + teamsOf(w.id).map(t => t.name).join(', ') : ''))), el('div', { class: 'rs-r' }, `${r.w}-${r.l}-${r.d}`, el('small', {}, r.matches ? pct + '% wins' : 'W-L-D')), el('div', { class: 'rs-t' }, ...held.map(t => el('span', { class: 'gold' }, '🏆 ' + t.name)))), det); };
  return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, 'ROSTER & RECORDS', el('small', {}, list.length + ' WRESTLERS')), tabs, el('div', { class: 'body col roster' }, ...list.map(row)), foot(['A', 'Details'], ['LB/RB', 'Promotion'], ['B', 'Back'])); }, onBack() { back(); } };

/** "#1 CONTENDER" tag under a title (won in a tournament) + a button that books the title match */
function contenderLine(t) { const c = contenderFor(t.id); if (!c) return null;
  const book = el('button', { class: 'btn nav mini', 'data-key': 'book-' + t.id, onclick: e => { e.stopPropagation(); bookTitleMatch(t, c); } }, 'BOOK TITLE MATCH');
  return el('div', { class: 'ch-s contender' }, el('span', { class: 'gold' }, '⭐ #1 CONTENDER: '), c.names.join(' & '), el('small', {}, ' (won the ' + c.tournament + ')'), (t.holders || []).length ? book : null); }
function bookTitleMatch(t, c) { const n = Math.max(1, c.ids.length); const rules = { type: 'normal', title: t.id, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, tornado: false, barbed: false, cageEscape: 'both', difficulty: 'normal', weaponSet: {} };
  G && G.startMatch({ size: n, sides: 2, teams: [t.holders.slice(0, n), c.ids.slice(0, n)], ctrl: [t.holders.slice(0, n).map(() => 'cpu'), c.ids.slice(0, n).map(() => 'cpu')], rules, arenaId: (DB.arenas.find(a => a.promo === t.promo) || DB.arenas[0]).id, event: '#1 Contender title match' }); }
let openTrophy = null;
function trophyCards() { if (!DB.trophies.length) return [el('div', { class: 'keys' }, 'No trophies yet — create one in Edit → Trophies, then award it in a Tournament.')];
  return DB.trophies.map(tr => { const H = (tr.history || []).slice().reverse(); const last = H[0];
    return el('div', { class: 'champ nav', tabindex: 0, 'data-key': 'tr-' + tr.id, onclick: () => { openTrophy = openTrophy === tr.id ? null : tr.id; refresh(); } },
      el('div', { class: 'ch-row' }, trophyCanvas(tr), el('div', { class: 'ch-info' }, el('div', { class: 'ch-t' }, tr.name), el('div', { class: 'ch-d' }, ((promo(tr.promo) || {}).short || 'CUSTOM') + (tr.desc ? ' · ' + tr.desc : '')),
        el('div', { class: 'ch-h' }, ...(last ? last.holders.map(id => portrait(wrestler(id))) : []), el('span', {}, last ? 'Holder: ' + last.names.join(' & ') + ' (' + last.year + ')' : 'Never won — awaiting its first winner')),
        tr.artFlag ? el('div', { class: 'ch-s flag' }, 'Trophy art ' + tr.artFlag + ' — pending owner check') : null, el('div', { class: 'ch-s dim' }, H.length + ' winner' + (H.length === 1 ? '' : 's') + ' — tap for the roll of honour'))),
      openTrophy === tr.id ? el('table', { class: 'st lineage' }, el('tr', {}, el('th', {}, 'Year'), el('th', {}, 'Winner'), el('th', {}, 'Tournament'), el('th', {}, 'Final'), el('th', {}, 'Date')), ...H.map(h => el('tr', {}, el('td', {}, String(h.year || '')), el('td', {}, h.names.join(' & ')), el('td', {}, h.tournament || ''), el('td', {}, h.method || ''), el('td', {}, h.date || '')))) : null); }); }
function tourneyRows() { const L = tournaments().slice().reverse(); if (!L.length) return [el('div', { class: 'keys' }, 'No tournaments yet — Mode Select → Tournaments.')];
  return L.map(t => { const r = t.appliedResult; const what = t.purpose === 'vacant' ? 'Crowned ' + ((r && r.titleName) || 'champion') : t.purpose === 'contender' ? '#1 contender for ' + ((r && r.titleName) || 'a title') : t.purpose === 'trophy' ? ((r && r.trophyName) || 'Trophy') : 'Tournament';
    return el('div', { class: 'champ' }, el('div', { class: 'ch-row' }, el('div', { class: 'ch-info' }, el('div', { class: 'ch-t' }, t.name), el('div', { class: 'ch-d' }, what + ' · ' + (t.format === 'blocks' ? 'round robin' : t.bracketSize + '-man bracket') + ' · ' + t.entrants.length + ' entrants'),
      el('div', { class: 'ch-s' }, t.status === 'done' ? '🏆 ' + entrantName(t, t.champion, nameOf) + (t.finished ? ' · ' + t.finished : '') : t.status === 'running' ? 'In progress' : 'Being set up')))); }); }
