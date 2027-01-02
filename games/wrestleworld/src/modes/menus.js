// Title, Mode Select, Exhibition setup, roster picker, Options, Pause and Results screens.
import { musicCredits, listedCredits } from '../audio/music/tracks.js';
import { el, pick, uid } from '../engine/util.js';
import { show, back, btn, opt, foot, toast, refresh, focusFirst, root } from './ui.js';
import { DB, wrestler, promo, settings, saveSettings, lastSetup, saveLastSetup, rebuild as rebuildDB } from '../data/store.js';
import { venueList } from '../data/venues-dlc.js'; // DLC venues (the NXT Arena) only when their pack is owned
import { PACK_RULE_TYPES } from '../data/data.js';
import { RUMBLE_SIZES, RUMBLE_EVERY_OPTS, RUMBLE_CAP_OPTS, RUMBLE_EVERY } from '../engine/rumble.js';
import { defaultRules, RULE_TYPES, CAGE_ESCAPES, CAGE_STYLES, REAPER_ESCAPES, reaperEscape, cageStyleId, LADDER_ITEMS, cageEscapeMode, VENUE_LIST, ARENA_SIZES } from '../data/data.js';
import { holderCount, titleRules, eligibleTitles, titleTag } from '../data/titles.js';
import { Champions, Roster } from './universe.js';
import { TournamentHub } from './tournament.js';
import { drawBelt, paintBelt, paintBeltLit } from '../render/belt.js';
import { EditMenu } from './edit/edit-menu.js';
import { drawWrestler, getPose, normLook } from '../render/sprite.js';
import { REFEREE, REF_CHOICES, refChoice } from '../data/referee.js';
import { crispPortrait, lazyPortrait } from '../render/crisp.js';
import * as input from '../input/input.js';
import { sfx, playTheme, stopMusic, settings as aset, applyVolumes, initAudio, THEMES } from '../audio/audio.js';
import { showTouch, isTouch } from '../input/touch.js';
import { lockedCards, dlcPanel, DlcStore } from './dlc-ui.js';
import { owned as dlcOwned } from '../data/dlc.js';
import { OnlineMenu } from './online.js';
import { ccTag } from '../data/community.js';
import { accountPanel } from './account-ui.js';
import * as ACCT from '../data/accounts.js';
export const VERSION = 'v0.3.5 · Phase 3.5';
let G = null; export function bind(game) { G = game; }

export function portrait(w, cw = 36, ch = 44, pose = 'stance') { if (w && w.portrait) return photoPortrait(w, cw, ch); const c = el('canvas', { width: cw, height: ch }); if (w) lazyPortrait(c, w.look, getPose(pose), 1, 0.92); return c; }
/** select-screen art cut from the owner's own photo (w.portrait, premium DLC pack 2027-01-02: "use cut-outs from my photos if that's the most accurate"):
 *  drawn at 3× for sharp cards on TVs/phones, smooth (not pixelated), the figure's top-centre kept; falls back to the sprite if the file fails */
function photoPortrait(w, cw, ch) { const c = el('canvas', { width: cw * 3, height: ch * 3, style: { width: cw + 'px', height: ch + 'px', imageRendering: 'auto' } }); const im = new Image();
  im.onload = () => { const g = c.getContext('2d'); const k = Math.max(c.width / im.width, c.height / im.height), dw = im.width * k, dh = im.height * k; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, (c.width - dw) / 2, 0, dw, dh); };
  im.onerror = () => { c.width = cw; c.height = ch; c.style.imageRendering = ''; lazyPortrait(c, w.look, getPose('stance'), 1, 0.92); }; im.src = w.portrait; return c; }

/** the official WrestleWorld 2027 logo (owner-supplied art): WebP with a PNG fallback; 'big' = title screen size */
function brandLogo(cls, size) { const f = size === 'big' ? 'wrestleworld-logo' : 'wrestleworld-logo-sm'; return el('picture', { class: cls },
  el('source', { srcset: `./assets/${f}.webp`, type: 'image/webp' }), el('img', { src: `./assets/${f}.png`, alt: 'WrestleWorld 2027 — a GAME by Cable original', draggable: 'false', decoding: 'async' })); }
// ---------------- Title ----------------
/** 'TAP TO START' on touch, 'PRESS Ⓐ / START' (✕ / OPTIONS on PlayStation) with a pad, 'PRESS ENTER' on a keyboard */
export function pressText() { const s = input.source.now; return s === 'touch' ? 'TAP TO START' : s === 'pad' ? 'PRESS ' + input.glyph('ok') + ' / ' + input.glyph('start').toUpperCase() : s === 'mouse' ? 'CLICK TO START' : 'PRESS ENTER'; }
export const Title = { render() { return el('div', { class: 'screen title', onclick: () => Title.onStart() },
  brandLogo('logo', 'big'), el('div', { class: 'kana' }, 'レッスルワールド'), el('div', { class: 'f2p' }, 'FREE TO PLAY'),
  el('div', { class: 'press' }, pressText()), ACCT.user() ? el('div', { class: 'acct-who', 'data-acct-who': ACCT.user().username }, '👤 ' + ACCT.user().username + (ACCT.mode() === 'offline' ? ' · offline' : '')) : null, el('div', { class: 'ver' }, VERSION + ' · © 2026 Game by Cable · original code & pixel art · NTPW, CWF and LLG are fictional; TNA, MLW, NWA, ROH, GCW and AEW packs are fan-made recreations')); },
  onStart() { initAudio(); sfx('select'); playTheme('Arcade Hero'); show(ModeSelect); }, onBack() {}, noBack: true };
// ---------------- Mode select ----------------
const MODE_INFO = { champs: ['CHAMPIONS', 'Every championship by promotion: current holders, belt, reign length, defenses and the full lineage. Title changes from any match type land here and stay in your save.'], tourney: ['TOURNAMENTS', 'Single-elimination brackets (4–32) or round-robin blocks for singles, tag teams or trios. Crown a #1 contender, fill a vacant title (the belt waits on a podium at ringside) or award a cup. Play, watch or sim every match.'], roster: ['ROSTER & RECORDS', 'Every wrestler with win/loss/draw record, recent matches and title history in this save.'], online: ['ONLINE', 'Quick Match: get paired with a random player for a live one-on-one match. Pick your wrestler; the venue, ring and match type are random. No chat — players show as their wrestler and an automatic tag.'], exh: ['EXHIBITION', 'Singles, tag and multi-man matches. Pick wrestlers, rules and the ring, then fight — or set every slot to CPU and watch.'], watch: ['CPU vs CPU', 'The full match setup with every slot on CPU: promotions, any wrestlers, every match type, any title, venue, ring and show — then watch. Any slot can still be switched to a player. RANDOM MATCH picks everything for you. Speed 1x/2x/4x, pause and skip from the pause menu.'], dlc: ['DLC', 'Extra packs. Total Nonstop Pack (free): classic TNA belts, the iMPACT! Zone (2007) ring, Team 3D (Brother Ray & Brother Devon), Rampage Jackson, Abyss (TNA 2005) and Abyss (TNA 2010) — get it free here. One More Run: 17 legends (paid DLC). See what is inside before you unlock.'], edit: ['EDIT', 'Create and edit wrestlers, championships, rings and promotions. Export and import everything as JSON.'], opt: ['OPTIONS', 'Controls, gamepads, HUD and sound.'] };
export const ModeSelect = { render() { const info = el('div', { class: 'modeinfo' }, el('div', { class: 'big' }, 'MODE SELECT'), el('div', { id: 'minfo' }, MODE_INFO.exh[1]));
  const mk = (k, f, dis) => { const b = btn(MODE_INFO[k][0], f, { 'data-key': k, disabled: dis || null }); b.addEventListener('focus', () => { const i = document.getElementById('minfo'); if (i) i.textContent = MODE_INFO[k][1]; }); return b; };
  return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, brandLogo('hdrlogo'), el('small', {}, 'MODE SELECT')),
    el('div', { class: 'modes' }, el('div', { class: 'panel' }, el('h3', {}, 'MAIN MENU'), mk('exh', () => openExhibition('exh')), mk('online', () => show(OnlineMenu, true)), mk('watch', () => openExhibition('watch')), mk('tourney', () => show(TournamentHub, true)), mk('champs', () => show(Champions, true)), mk('roster', () => show(Roster, true)), mk('edit', () => show(EditMenu, true)), mk('dlc', () => show(DlcStore, true)), mk('opt', () => show(Options, true))), info),
    foot(['↑↓', 'Select'], ['A/✕/Enter', 'Confirm'], ['B/○/Esc', 'Back'])); }, onBack() { show(Title); } };
/** explicit RANDOM MATCH (CPU vs CPU setup screen): random wrestlers, type and their ring */
function quickWatch() { const ws = DB.wrestlers; const r = defaultRules(); r.type = pick(RULE_TYPES.map(t => t[0])); const sides = r.type === 'chamber' ? 6 : r.type === 'royal' ? 3 + Math.floor(Math.random() * 4) : r.type === 'asylum' ? 2 + Math.floor(Math.random() * 5) : r.type === 'punjabi' ? 2 + Math.floor(Math.random() * 3) : 2; const used = new Set(); const one = () => { let w; do { w = pick(ws); } while (used.has(w.id) && used.size < ws.length); used.add(w.id); return w.id; };
  const teams = Array.from({ length: sides }, () => [one()]); const a = wrestler(teams[0][0]); G.startMatch({ size: 1, sides, teams, ctrl: teams.map(() => ['cpu']), rules: r, arenaId: (DB.arenas.find(x => x.promo === a.promo && !((r.type === 'royal' || r.type === 'asylum' || r.type === 'punjabi') && x.double)) || DB.arenas.find(x => !x.double) || DB.arenas[0]).id, watch: true }); }
// ---------------- Exhibition ----------------
function defaultSetup() { const ws = DB.wrestlers; return { size: 1, sides: 2, teams: [[ws[0].id], [ws[1].id]], ctrl: [[0], ['cpu']], rules: defaultRules(), arenaId: DB.arenas[0].id }; }
let S = null; export function __resetExh() { S = null; } // tests: reload the setup from the save
export function __exh() { return S; } // tests: the live setup
/** Exhibition and CPU vs CPU are the same full setup (owner, 2026-12-29): 'watch' opens it with every slot on CPU; any slot can still be switched to P1/P2 */
let exhMode = 'exh'; export function openExhibition(mode = 'exh') { exhMode = mode; if (!S) S = lastSetup() || defaultSetup(); S.rules = Object.assign(defaultRules(), S.rules); fixSetup(); if (mode === 'watch') S.ctrl = S.ctrl.map(t => t.map(() => 'cpu')); else if (!S.ctrl.flat().some(c => c !== 'cpu')) S.ctrl[0][0] = 0; /* Exhibition after CPU vs CPU: give Player 1 back the first slot so a phone player isn't left watching */ show(Exhibition, true); }
export const CORNER_NAMES = ['RED CORNER', 'BLUE CORNER', 'GREEN CORNER', 'GOLD CORNER', 'PURPLE CORNER', 'ORANGE CORNER'];
export const SIDES = [[2, 'Two sides'], [3, 'Triple Threat (3 sides)'], [4, 'Fatal 4-Way (4 sides)']];
/** Battle Royal: 3–6 wrestlers, every man for himself */
export const ROYAL_SIDES = [[3, '3 wrestlers'], [4, '4 wrestlers'], [5, '5 wrestlers'], [6, '6 wrestlers']];
/** Steel Asylum: 2–6 wrestlers, every man for himself */
export const ASYLUM_SIDES = [[2, '2 wrestlers'], [3, '3 wrestlers'], [4, '4 wrestlers'], [5, '5 wrestlers'], [6, '6 wrestlers']];
/** Punjabi Prison: 2–4 wrestlers, every man for himself (singles, Triple Threat, Fatal 4-Way) */
export const PUNJABI_SIDES = [[2, '2 wrestlers (singles)'], [3, '3 wrestlers (Triple Threat)'], [4, '4 wrestlers (Fatal 4-Way)']];
const ffa = t => t === 'royal' || t === 'rumble' || t === 'asylum' || t === 'punjabi'; // every man for himself, one wrestler per side
/** match types for the setup: the base list + DLC match types whose pack is owned (Royal Rumble) */
export function ruleTypes() { return [...RULE_TYPES, ...PACK_RULE_TYPES.filter(t => dlcOwned(t[2])).map(t => [t[0], t[1]])]; }
const isRumble = () => S && S.rules && S.rules.type === 'rumble';
/** titles that can be on the line for this setup: singles titles for 1-per-side, tag/trios titles when the teams are big enough */
export function titleChoices(size) { return eligibleTitles(DB.titles, size, S && S.rules && S.rules.type); }
function fixSetup() { const ws = DB.wrestlers; S.sides = S.sides || 2; if (!ruleTypes().some(t => t[0] === S.rules.type)) S.rules.type = 'normal'; /* a DLC match type needs its pack */
  if (S.rules.type === 'rumble') { S.size = 1; S.sides = Math.max(6, Math.min(30, S.rumbleN || 30)); S.rumbleN = S.sides; if (!S.rules.rumbleEvery) S.rules.rumbleEvery = RUMBLE_EVERY; if (!S.rules.rumbleDraw) S.rules.rumbleDraw = 'random'; if (S.rules.rumbleCap === undefined) S.rules.rumbleCap = 0; } else if (S.rules.type === 'chamber') { S.sides = 6; if (S.size > 2) S.size = 2; } else if (S.rules.type === 'royal') { S.size = 1; S.sides = Math.max(3, Math.min(6, S.sides || 6)); if (S.sides === 3 && !S.royalSides) S.sides = 6; S.royalSides = S.sides; } else if (S.rules.type === 'asylum') { S.size = 1; S.sides = Math.max(2, Math.min(6, S.sides || 6)); if (!S.asySides) S.sides = 6; S.asySides = S.sides; } else if (S.rules.type === 'punjabi') { S.size = 1; S.sides = Math.max(2, Math.min(4, S.sides || 2)); } else if (S.sides > 4) S.sides = 2; // Chamber of Elimination: always six sides (singles, or teams of two)
  while (S.teams.length < S.sides) { S.teams.push([]); S.ctrl.push([]); } S.teams.length = S.sides; S.ctrl.length = S.sides; if (S.rules.type === 'warcage' && S.sides > 2) S.sides = 2, S.teams.length = 2, S.ctrl.length = 2;
  S.rules.cageEscape = cageEscapeMode(S.rules.cageEscape); S.rules.cageStyle = cageStyleId(S.rules.cageStyle); if (S.rules.title && !titleChoices(S.size).some(t => t.id === S.rules.title)) S.rules.title = null;
  if (S.rules.type === 'rumble') { const used = new Set(); for (let t = 0; t < S.teams.length; t++) { const id = S.teams[t][0]; if (id && wrestler(id) && !used.has(id)) used.add(id); else { const free = ws.filter(w => !used.has(w.id)); const w = free.length ? pick(free) : pick(ws); S.teams[t] = [w.id]; used.add(w.id); } } } // Royal Rumble: 30 different wrestlers
  for (let t = 0; t < S.teams.length; t++) { while (S.teams[t].length < S.size) S.teams[t].push(pick(ws).id); S.teams[t].length = S.size; while (S.ctrl[t].length < S.size) S.ctrl[t].push('cpu'); S.ctrl[t].length = S.size; S.teams[t] = S.teams[t].map(id => wrestler(id) ? id : pick(ws).id); } if (!DB.arenas.find(a => a.id === S.arenaId)) S.arenaId = DB.arenas[0].id; if (ffa(S.rules.type)) { const A = DB.arenas.find(a => a.id === S.arenaId); if (A && A.double) S.arenaId = (DB.arenas.find(a => !a.double) || A).id; } /* battle royal / Steel Asylum: single ring only */ if (S.show && !(DB.shows || []).some(x => x.name === S.show)) S.show = null;
  S.managers = (S.managers || []).slice(0, S.teams.length).map(id => id && wrestler(id) ? id : null); }
const CTRL = [[0, 'P1'], [1, 'P2'], ['cpu', 'CPU']];
export const Exhibition = { render() {
  if (!S) S = lastSetup() || defaultSetup(); S.rules = Object.assign(defaultRules(), S.rules); fixSetup();
  const teamCol = t => el('div', { class: 'team t' + t }, el('h4', {}, CORNER_NAMES[t]), ...S.teams[t].map((id, i) => { const w = wrestler(id); const ct = S.ctrl[t][i];
    const s = el('div', { class: 'slot nav', tabindex: 0, 'data-key': `s${t}${i}`, onclick: () => openPicker(t, i) }, portrait(w), el('div', { class: 'nm' }, w.name, el('small', {}, (promo(w.promo)?.short || 'CUSTOM') + (w.nick ? ' · ' + w.nick : '') + ccTag(w))),
      el('span', { class: 'ct ' + (ct === 0 ? 'p1' : ct === 1 ? 'p2' : ''), onclick: e => { e.stopPropagation(); const k = CTRL.findIndex(c => c[0] === ct); S.ctrl[t][i] = CTRL[(k + 1) % 3][0]; refresh(); } }, ct === 0 ? 'P1' : ct === 1 ? 'P2' : 'CPU'));
    s.addEventListener('keydown', e => { if (e.code === 'KeyC' || e.code === 'Tab') { e.preventDefault(); const k = CTRL.findIndex(c => c[0] === S.ctrl[t][i]); S.ctrl[t][i] = CTRL[(k + 1) % 3][0]; refresh(); } }); return s; }));
  const rumbleSlots = () => el('div', { class: 'slots multi rumble', 'data-key': 'rumbleslots' }, ...S.teams.map((tm, t) => { const w = wrestler(tm[0]); const ct = S.ctrl[t][0];
    const s = el('div', { class: 'slot nav rslot', tabindex: 0, 'data-key': `s${t}0`, onclick: () => openPicker(t, 0) }, el('b', { class: 'rno' }, S.rules.rumbleDraw === 'listed' ? '#' + (t + 1) : '?'), portrait(w, 28, 34), el('div', { class: 'nm' }, w.name, el('small', {}, (promo(w.promo)?.short || 'CUSTOM') + ccTag(w))),
      el('span', { class: 'ct ' + (ct === 0 ? 'p1' : ct === 1 ? 'p2' : ''), onclick: e => { e.stopPropagation(); const k = CTRL.findIndex(c => c[0] === ct); S.ctrl[t][0] = CTRL[(k + 1) % 3][0]; refresh(); } }, ct === 0 ? 'P1' : ct === 1 ? 'P2' : 'CPU'));
    s.addEventListener('keydown', e => { if (e.code === 'KeyC' || e.code === 'Tab') { e.preventDefault(); const k = CTRL.findIndex(c => c[0] === S.ctrl[t][0]); S.ctrl[t][0] = CTRL[(k + 1) % 3][0]; refresh(); } }); return s; }));
  /** Royal Rumble: move the P1 entrant to entry number n (draw "as listed") */
  const p1No = () => { const i = S.ctrl.findIndex(c => c[0] === 0); return i < 0 ? null : i + 1; };
  const setP1No = n => { const i = S.ctrl.findIndex(c => c[0] === 0); if (i < 0 || n === i + 1) return; const j = n - 1; [S.teams[i], S.teams[j]] = [S.teams[j], S.teams[i]]; [S.ctrl[i], S.ctrl[j]] = [S.ctrl[j], S.ctrl[i]]; refresh(); };
  const R = S.rules;
  const rulesP = el('div', { class: 'panel', style: { flex: '1 1 300px' } }, el('h3', {}, 'MATCH RULES'),
    R.type === 'rumble' ? opt('Entrants', RUMBLE_SIZES, () => S.sides, v => { S.rumbleN = v; S.sides = v; fixSetup(); refresh(); }, 'sides') : R.type === 'royal' ? opt('Wrestlers', ROYAL_SIDES, () => S.sides, v => { S.sides = v; S.royalSides = v; fixSetup(); refresh(); }, 'sides') : R.type === 'asylum' ? opt('Wrestlers', ASYLUM_SIDES, () => S.sides, v => { S.sides = v; S.asySides = v; fixSetup(); refresh(); }, 'sides') : R.type === 'punjabi' ? opt('Wrestlers', PUNJABI_SIDES, () => S.sides, v => { S.sides = v; fixSetup(); refresh(); }, 'sides') : opt('Team size', (R.type === 'chamber' ? [1, 2] : [1, 2, 3, 4, 5, 6]).map(n => [n, n + ' vs ' + n]), () => S.size, v => { S.size = v; fixSetup(); refresh(); }, 'size'),
    S.size > 1 ? opt('Tag format', [[false, 'Tag (legal man + apron)'], [true, 'Tornado (all in)']], () => R.tornado, v => R.tornado = v) : null,
    R.type === 'chamber' || ffa(R.type) ? null : opt('Sides', SIDES, () => S.sides || 2, v => { S.sides = v; if (v > 2 && R.type === 'warcage') R.type = 'normal'; fixSetup(); refresh(); }, 'sides'),
    opt('Match type', ruleTypes(), () => R.type, v => { const was = R.type; R.type = v; if (ffa(was) && v !== was) { S.sides = 2; S.royalSides = 0; S.asySides = 0; }
      if (v === 'rumble' && was !== 'rumble') { const a = DB.arenas.find(x => x.rumbleDefault); if (a) { S.arenaId = a.id; S.venue = null; } } /* the Royal Rumble 2026 stadium is the default venue (any venue still works) */ fixSetup(); refresh(); }, 'type'),
    R.type === 'rumble' ? el('div', { class: 'keys titlerule', 'data-key': 'rumblehelp' }, 'Two start, a new entrant comes down the ramp every time the clock hits zero. Over the top rope with both feet on the floor and you\'re out — the apron saves you (skin the cat to get back in). Last one left wins. Near the ropes: C (strong) grapple = press over the top · big strike = clothesline over · USE by a downed man = dump him over.') : null,
    R.type === 'rumble' ? opt('Entry interval', RUMBLE_EVERY_OPTS, () => R.rumbleEvery || RUMBLE_EVERY, v => R.rumbleEvery = v, 'rmevery') : null,
    R.type === 'rumble' ? opt('Entry numbers', [['random', 'Random draw'], ['listed', 'As listed (pick your number)']], () => R.rumbleDraw || 'random', v => { R.rumbleDraw = v; refresh(); }, 'rmdraw') : null,
    R.type === 'rumble' && R.rumbleDraw === 'listed' && p1No() ? opt('P1 entry number', Array.from({ length: S.sides }, (_, i) => [i + 1, '#' + (i + 1)]), () => p1No(), v => setP1No(v), 'rmp1') : null,
    R.type === 'rumble' ? opt('Most in the ring', RUMBLE_CAP_OPTS, () => R.rumbleCap || 0, v => R.rumbleCap = v, 'rmcap') : null,
    R.type === 'royal' ? el('div', { class: 'keys titlerule', 'data-key': 'royalhelp' }, 'Every man for himself. Throw them over the top rope — both feet on the floor and they\'re out. Last one in the ring wins. Near the ropes: C (strong) grapple = press over the top · big strike = clothesline over · USE by a downed man = dump him over · hit a man hanging on the apron to knock him off · hanging on: press in the gold to skin the cat.') : null,
    R.type === 'asylum' ? el('div', { class: 'keys titlerule', 'data-key': 'asylumhelp' }, 'Every man for himself in the six-sided red cage with the domed roof. No pinfalls or submissions: the first to climb a wall, cross the inside of the dome hand over hand and climb out through the hole in the middle wins. USE at the ropes = climb (tap USE / RUN to go faster) · USE by a man low on the wall = pull him down · strike a climber in reach = knock him off · USE under a man hanging above = yank his legs · PIN = let go. Hanging wears out your grip.') : null,
    R.type === 'punjabi' ? el('div', { class: 'keys titlerule', 'data-key': 'punjabihelp' }, 'Two bamboo cages: a four-sided inner cage on the apron (16 ft, a door and a referee on every side) inside a roofless octagon of bamboo on the floor (20 ft, no doors, spiked on top). No pinfalls, submissions, count-outs or DQs: get out of BOTH cages and be the first with your feet on the arena floor. USE at a door = ask the ref to open it (it stays open 60 seconds, then it is locked for good) · USE at an open door = go through · USE at the ropes = climb the inner cage (any side) · on the floor between the cages USE at the outer wall = climb it (carrying a strap? you throw it over and climb faster) · USE by a low climber = pull him down · strike a climber in reach = knock him off · USE under a man above you = yank his legs · PIN low on a wall = climb back down. Bamboo sticks and straps lie between the cages.') : null,
    R.type === 'warcage' && S.size > 1 ? opt('WarCage entries', [[true, 'Staggered (coin toss, timed)'], [false, 'Everyone starts']], () => R.staggered !== false, v => { R.staggered = v; refresh(); }, 'stag') : null,
    R.type === 'chamber' ? opt('Pod interval', [[0.5, '0:30'], [1, '1:00'], [2, '2:00'], [3, '3:00'], [5, '5:00']], () => R.entryEvery || 1, v => R.entryEvery = v, 'every') : null,
    R.type === 'warcage' && S.size > 1 && R.staggered !== false ? opt('Entry interval', [[0.5, '0:30'], [1, '1:00'], [2, '2:00'], [3, '3:00']], () => R.entryEvery || 1, v => R.entryEvery = v, 'every') : null,
    R.type === 'ladder' && !R.title ? opt('Hanging item', LADDER_ITEMS, () => R.item || 'briefcase', v => R.item = v, 'item') : null,
    opt('Barbed wire ropes', [[false, 'Off'], [true, 'On']], () => R.barbed, v => R.barbed = v),
    ffa(R.type) ? null : opt('Disqualification', [[true, 'On'], [false, 'Off']], () => R.dq, v => R.dq = v), ffa(R.type) ? null : opt('Count-out', [[true, 'On'], [false, 'Off']], () => R.countout, v => R.countout = v),
    ffa(R.type) ? null : opt('Rope breaks', [[true, 'On'], [false, 'Off']], () => R.ropeBreaks, v => R.ropeBreaks = v), ffa(R.type) ? null : opt('Weapons under ring', [[true, 'On'], [false, 'Off']], () => R.weapons, v => R.weapons = v),
    opt('Blood', [[true, 'On'], [false, 'Off']], () => R.blood, v => R.blood = v), R.type === 'cage' ? (cageStyleId(R.cageStyle) === 'reaper' ? opt('Cage escape', REAPER_ESCAPES, () => reaperEscape(R.cageEscape), v => R.cageEscape = v, 'escape') : opt('Cage escape', CAGE_ESCAPES, () => cageEscapeMode(R.cageEscape), v => R.cageEscape = v, 'escape')) : null,
    R.type === 'cage' ? opt('Cage style', CAGE_STYLES, () => cageStyleId(R.cageStyle), v => { const was = cageStyleId(R.cageStyle); /* Reaper's Room: pin/submission only by default (like the real round cage match); leaving it restores the escape picked before */
      if (v === 'reaper' && was !== 'reaper') { S.escPrev = R.cageEscape; R.cageEscape = 'off'; } else if (v !== 'reaper' && was === 'reaper' && S.escPrev !== undefined) { R.cageEscape = S.escPrev; S.escPrev = undefined; } R.cageStyle = v; refresh(); }, 'cagestyle') : null,
    opt('CPU difficulty', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['expert', 'Expert']], () => R.difficulty, v => R.difficulty = v),
    opt('Referee', REF_CHOICES, () => refChoice(S.referee || settings().referee), v => { S.referee = v; const st = settings(); st.referee = v; saveSettings(st); }, 'referee'), // every match type; remembered in settings (tournaments / random matches use it too)
    opt('Ring', (ffa(R.type) ? DB.arenas.filter(a => !a.double) : DB.arenas).map(a => [a.id, a.name + (R.type === 'punjabi' ? ' (4-sided)' : a.sides === 6 || R.type === 'asylum' ? ' (6-sided)' : '') + (a.ropeType === 'none' || a.noRopes ? ' (no ropes)' : '') + ccTag(a)]), () => S.arenaId, v => { S.arenaId = v; const a = DB.arenas.find(x => x.id === v); if (a && a.extremeDefault && R.type === 'normal') { R.type = 'fca'; R.weapons = true; toast('ECW: Extreme Rules — no DQ, no count-outs, falls count anywhere (change it anytime)'); refresh(); } }), /* ECW (2007) ring: Extreme Rules by default */
    opt('Venue', [[null, "Ring's own venue"], ...venueList()], () => S.venue || null, v => S.venue = v, 'venue'), // nothing locked: any ring in any venue, any match type
    opt('Arena size', [[null, "Ring's own"], ...ARENA_SIZES.map(z => [z[0], z[1]])], () => S.arenaSize || null, v => S.arenaSize = v, 'asize'),
    DB.shows && DB.shows.length ? opt('Show', [[null, 'No show branding'], ...DB.shows.map(x => [x.name, x.name])], () => S.show || null, v => { S.show = v; const sh = DB.shows.find(x => x.name === v); if (sh) { const a = DB.arenas.find(a => a.promo === sh.promo && (a.stageLogo === sh.logo || a.apronLogo === sh.logo)) || DB.arenas.find(a => a.promo === sh.promo); if (a) S.arenaId = a.id; } refresh(); }, 'show') : null,
    opt('Championship', [[null, 'Non-title'], ...((tf => titleChoices(S.size).slice().sort((a, b) => (b.id === tf) - (a.id === tf)))((DB.arenas.find(a => a.id === S.arenaId) || {}).titleFirst)).map(t => /* a ring's own title first (ECW 2007 ring: its world title), so title matches there default to it */ [t.id, t.name + titleTag(t) + ccTag(t)])], () => R.title || null, v => { R.title = v; refresh(); }, 'title'),
    R.title ? el('div', { class: 'keys titlerule', 'data-key': 'trule' }, '🏆 ' + titleRules(R.type, { sides: S.sides, barbed: R.barbed, teamSize: S.size, holders: holderCount(DB.titles.find(t => t.id === R.title) || {}) }).text) : null,
    ...managerOpts(),
    opt('Entrances', [[true, settings().entrances ? 'On' : 'On (off in Options)'], [false, 'Off']], () => S.entrances !== false, v => S.entrances = v, 'ent'));
  const watch = exhMode === 'watch'; return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, watch ? 'CPU vs CPU' : 'EXHIBITION', el('small', {}, watch ? 'MATCH SETUP — WATCH' : 'MATCH SETUP')),
    el('div', { class: 'body' }, el('div', { class: 'panel', style: { flex: '2 1 420px' } }, el('h3', {}, isRumble() ? 'ROYAL RUMBLE ENTRANTS — select a slot to change · tap P1/P2/CPU to switch control' : 'WRESTLERS — select a slot to change · tap P1/P2/CPU to switch control'), isRumble() ? rumbleSlots() : el('div', { class: 'slots' + (S.teams.length > 2 ? ' multi' : '') }, ...S.teams.flatMap((_, t) => t ? [el('div', { class: 'vs' }, 'VS'), teamCol(t)] : [teamCol(0)])),
      el('div', { style: { marginTop: '12px' } }, btn(watch ? '▶  WATCH MATCH' : '▶  START MATCH', () => { saveLastSetup(S); const X = JSON.parse(JSON.stringify(S)); if (X.show && !X.event) X.event = X.show; if (watch) X.watch = true; G.startMatch(X); }, { 'data-key': 'go' }), watch ? btn('🎲 RANDOM MATCH', () => quickWatch(), { 'data-key': 'random' }) : null, btn('RANDOMIZE WRESTLERS', () => { S.teams = S.teams.map(t => t.map(() => pick(DB.wrestlers).id)); if (isRumble()) { S.teams = S.teams.map(() => [null]); fixSetup(); } refresh(); }, { 'data-key': 'rnd' }))), rulesP),
    foot(['A', 'Change / select'], ['C or Tab', 'Toggle P1/P2/CPU on a slot'], ['←→', 'Change rule'], ['B', 'Back'])); }, onBack() { back(); } };
/** ringside manager per corner (wrestlers flagged `manager`, e.g. Ric Flair '11 (Manager) from One More Run) */
function managerOpts() { const M = DB.wrestlers.filter(w => w.manager); if (!M.length || S.rules.type === 'warcage' || S.rules.type === 'chamber' || S.rules.type === 'rumble') return [];
  return S.teams.map((_, t) => opt(CORNER_NAMES[t].replace(' CORNER', '') + ' manager', [[null, 'None'], ...M.map(w => [w.id, w.name])], () => (S.managers || [])[t] || null, v => { S.managers = S.managers || []; S.managers[t] = v; refresh(); }, 'mgr' + t)); }
function openPicker(t, i) {
  let tab = 'all'; const box = el('div', { class: 'picker' });
  const draw = () => { box.innerHTML = ''; const tabs = el('div', { class: 'tabs' }, ...[['all', 'ALL'], ...DB.promos.map(p => [p.id, p.freeAgents ? String(p.name || 'Legends / Free Agents').toUpperCase() : p.short || p.name]), ['custom', 'CUSTOM']].map(([id, n]) => el('button', { class: 'tab nav' + (tab === id ? ' on' : ''), onclick: () => { tab = id; draw(); } }, n)));
    const teams = (DB.teams || []).filter(tm => (tab === 'all' || tm.promo === tab) && S.size > 1 && tm.members.length >= Math.min(S.size, 2) && tm.members.every(id => wrestler(id)));
    const teamRow = teams.length ? el('div', { class: 'teamrow' }, el('h4', {}, 'TEAMS & FACTIONS — fills this corner'), ...teams.map(tm => el('button', { class: 'card nav tcard', 'data-key': 'team-' + tm.id, onclick: () => { const ids = tm.members.slice(0, S.size); for (let k = 0; k < S.size; k++) if (ids[k]) S.teams[t][k] = ids[k]; if (tm.manager && wrestler(tm.manager)) { S.managers = S.managers || []; S.managers[t] = tm.manager; } box.remove(); sfx('select'); refresh(); } }, el('div', { class: 'tpor' }, ...tm.members.slice(0, 3).map(id => portrait(wrestler(id), 40, 50))), tm.name, el('small', {}, (promo(tm.promo)?.short || '') + ' · ' + tm.kind + ' · ' + tm.members.length)))) : null;
    const list = DB.wrestlers.filter(w => tab === 'all' || (tab === 'custom' ? w.custom : w.promo === tab));
    const grid = el('div', { class: 'grid' }, teamRow, ...list.map(w => el('button', { class: 'card nav', onclick: () => { S.teams[t][i] = w.id; box.remove(); sfx('select'); refresh(); } }, portrait(w, 72, 88), w.name, el('small', { class: w.cc ? 'cctag' : '' }, (promo(w.promo)?.short || 'CUSTOM') + ' · ' + (w.cc ? '\u2605 by ' + w.cc.by : w.style)))),
      ...lockedCards(tab, () => draw())); // One More Run (DLC) legends: lock tiles + buy button until the code is entered
    box.append(el('div', { class: 'hdr' }, 'SELECT WRESTLER', el('small', {}, isRumble() ? `ROYAL RUMBLE · ENTRANT ${S.rules.rumbleDraw === 'listed' ? '#' + (t + 1) : t + 1}` : `${CORNER_NAMES[t]} · SLOT ${i + 1}`)), tabs, grid, foot(['A', 'Pick'], ['LB/RB', 'Promotion'], ['B', 'Cancel'])); setTimeout(() => (grid.querySelector('.nav') || tabs.querySelector('.nav')).focus(), 0); };
  draw(); root().append(box);
}
// ---------------- Options ----------------
export const Options = { render() { const st = settings();
  const save = () => { saveSettings(st); aset.sfx = st.sfx; aset.music = st.music; aset.crowd = st.crowd; applyVolumes(); G.applySettings(st); };
  const vol = [0, 0.2, 0.4, 0.6, 0.8, 1].map(v => [v, Math.round(v * 100) + '%']);
  const pads = input.pads.list.map(p => `${p.index}: ${p.id.slice(0, 40)} (${input.padType(p) === 'ps' ? 'PlayStation' : 'Xbox'} layout)`);
  const glyph = p => { const gp = input.pads.list.find(x => x.index === input.pads.assign[p]); const t = gp ? input.padType(gp) : 'xbox'; return input.PAD_GLYPH[t]; };
  const ctrlRows = input.ACTIONS.map(a => el('tr', {}, el('td', {}, input.ACTION_NAMES[a]), ...[0, 1].map(p => el('td', {}, el('button', { class: 'btn nav', style: { padding: '4px 8px', margin: '1px', fontSize: '12px' }, onclick: e => remap(e.target, 'kb', p, a) }, (input.cfg.kb[p][a] || []).map(input.keyName).join(' / ') || '—'))),
    el('td', {}, el('button', { class: 'btn nav', style: { padding: '4px 8px', margin: '1px', fontSize: '12px' }, onclick: e => remap(e.target, 'pad', 0, a) }, glyph(0)[input.cfg.pad[0][a]] ?? ('B' + input.cfg.pad[0][a])))));
  return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, 'OPTIONS'),
    el('div', { class: 'body' }, el('div', { class: 'panel', style: { flex: '1 1 300px' } }, el('h3', {}, 'GAME'),
      opt('Health bars (HUD)', [[false, 'Off (classic)'], [true, 'On']], () => st.bars, v => { st.bars = v; save(); }), opt('Entrances', [[true, 'On'], [false, 'Off']], () => st.entrances, v => { st.entrances = v; save(); }),
      opt('Graphics', [['auto', 'Auto (HD on big screens)'], ['hd', 'HD + lighting'], ['classic', 'Classic pixel']], () => st.gfx || 'auto', v => { st.gfx = v; save(); }),
      opt('Faces', [['auto', 'Auto (HD with HD graphics)'], ['hd', 'HD faces'], ['classic', 'Classic pixel']], () => st.faces || 'auto', v => { st.faces = v; save(); }),
      opt('Camera', [['broadcast', 'Broadcast (zoom + drift)'], ['fixed', 'Fixed (classic)']], () => st.camera || 'broadcast', v => { st.camera = v; save(); }),
      opt('Finisher replays', [[true, 'On'], [false, 'Off']], () => st.replays !== false, v => { st.replays = v; save(); }),
      opt('Name tags over wrestlers', [['name', 'Name + colour'], ['color', 'Colour marker'], ['off', 'Off']], () => st.tags || 'name', v => { st.tags = v; save(); }),
      opt('Touch controls', [['auto', 'Auto'], ['on', 'Always'], ['off', 'Off']], () => st.touch, v => { st.touch = v; save(); }),
      opt('Touch button size', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], () => st.touchSize || 'm', v => { st.touchSize = v; save(); }, 'touch-size'),
      opt('Touch button opacity', [[0.4, '40%'], [0.6, '60%'], [0.8, '80%'], [1, '100%']], () => st.touchOpacity ?? 0.8, v => { st.touchOpacity = v; save(); }, 'touch-opacity'),
      opt('Vibration (phone)', [[true, 'On'], [false, 'Off']], () => st.haptics !== false, v => { st.haptics = v; save(); }, 'haptics'),
      opt('Controller rumble', [[true, 'On'], [false, 'Off']], () => st.rumble !== false, v => { st.rumble = v; save(); }, 'rumble'),
      opt('Stick deadzone', [[0.2, 'Small'], [0.35, 'Medium'], [0.5, 'Large']], () => input.cfg.deadzone, v => { input.cfg.deadzone = v; input.saveCfg(); }, 'deadzone'),
      opt('Sound effects', vol, () => st.sfx, v => { st.sfx = v; save(); }), opt('Music', vol, () => st.music, v => { st.music = v; save(); }), opt('Crowd', vol, () => st.crowd, v => { st.crowd = v; save(); }),
      opt('Default CPU difficulty', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['expert', 'Expert']], () => st.difficulty, v => { st.difficulty = v; save(); }),
      el('h3', { style: { marginTop: '12px' } }, 'PROMOTION PACKS'), el('div', { class: 'keys' }, 'Switch whole promotions on or off (roster, titles, rings, shows). At least one stays on.'),
      ...DB.allPacks.filter(p => !(p.hidden && !dlcOwned(p.id))).map(p => opt((p.dlc ? p.name + ' (DLC · ' + (p.label || 'Legends / Free Agents') + ')' : (p.short || p.name) + (p.real ? '' : ' (original)')) + ' · ' + (p.roster || []).length, [[true, 'On'], [false, 'Off']], () => !(st.packsOff || []).includes(p.id), v => { const off = new Set(st.packsOff || []); if (v) off.delete(p.id); else off.add(p.id); if (DB.allPacks.every(k => off.has(k.id))) { toast('At least one promotion stays on'); return; } st.packsOff = [...off]; save(); rebuildDB(); }, 'pack-' + p.id)),
      accountPanel({ btn, refresh, toast }), dlcPanel(),
      el('h3', { style: { marginTop: '12px' } }, 'GAMEPADS'), el('div', { class: 'keys' }, pads.length ? pads.map(p => el('div', {}, p)) : 'No gamepad detected — press any button on a connected pad.', el('div', {}, `P1 pad: ${input.pads.assign[0] ?? 'none'} · P2 pad: ${input.pads.assign[1] ?? 'none'}`)), aboutPanel()),
      el('div', { class: 'panel', style: { flex: '2 1 420px' } }, el('h3', {}, 'CONTROLS — select an entry, then press the new key / button'), el('table', { class: 'st' }, el('tr', {}, el('th', {}, 'Action'), el('th', {}, 'P1 keyboard'), el('th', {}, 'P2 keyboard'), el('th', {}, 'Gamepad')), ...ctrlRows),
        btn('RESET CONTROLS TO DEFAULT', () => { input.resetCfg(); refresh(); }))), foot(['A', 'Change'], ['B', 'Back'])); }, onBack() { back(); } };
/** Options → ABOUT: game credit + the referee credit (owner 2026-12-30: indie referee Tony S. is the game's referee; link to his X) */
let refPortraitLook = null;
export function aboutPanel() { const c = el('canvas', { width: 128, height: 176, class: 'refportrait', 'aria-hidden': 'true', style: { width: '64px', height: '88px', flex: '0 0 auto', imageRendering: 'pixelated', background: 'rgba(255,255,255,0.06)', borderRadius: '6px' } });
  refPortraitLook = refPortraitLook || normLook(REFEREE.look); setTimeout(() => crispPortrait(c, refPortraitLook, getPose('idle'), 1, 0.92), 0);
  return el('div', { class: 'about', 'data-key': 'about' }, el('h3', { style: { marginTop: '12px' } }, 'ABOUT'),
    el('div', { class: 'keys' }, 'WrestleWorld 2027 — a GAME by Cable original.'),
    el('div', { class: 'keys musiccredits', 'data-key': 'music-credits' }, 'Music: original entrance themes made for WrestleWorld 2027' + ((l => l.length ? ' (incl. ' + l.join(' · ') + ')' : '')(listedCredits(new Set((DB.wrestlers || []).map(w => w.music))))) + (musicCredits().length ? ' · Licensed: ' + musicCredits().join(' · ') : '') + '. Sound effects: CC0 Freesound recordings (see credits file).'),
    el('div', { class: 'refcredit', style: { display: 'flex', gap: '10px', alignItems: 'center', marginTop: '6px' } }, c,
      el('div', {}, el('div', {}, el('b', {}, 'Referee: '), REFEREE.short), el('div', {}, 'Follow him on X ', el('a', { href: REFEREE.url, target: '_blank', rel: 'noopener noreferrer', class: 'nav', 'data-key': 'ref-x', style: { color: '#ffd23c' } }, REFEREE.handle))))); }
function remap(b, kind, p, a) { b.textContent = '…press…'; input.captureNext(ev => { if (kind === 'kb' && ev.type === 'key') input.cfg.kb[p][a] = [ev.code]; else if (kind === 'pad' && ev.type === 'pad') input.cfg.pad[0][a] = input.cfg.pad[1][a] = ev.button; else if (ev.type === 'key' && kind === 'pad') { } input.saveCfg(); refresh(); }); }
// ---------------- Pause ----------------
export function Pause(play) { return { render() { const m = play.m; const allCpu = play.humanCount() === 0;
  return el('div', { class: 'screen pause clear' }, el('div', { class: 'panel' }, el('h3', {}, 'PAUSE'), btn('RESUME', () => G.resume()),
    opt('Speed', [[1, '1x'], [2, '2x'], [4, '4x']], () => play.speed, v => play.speed = v, 'speed'),
    opt('Health bars', [[false, 'Off'], [true, 'On']], () => G.r.opts.bars, v => { G.r.opts.bars = v; const s = settings(); s.bars = v; saveSettings(s); }),
    opt('Name tags', [['name', 'Name'], ['color', 'Colour'], ['off', 'Off']], () => G.r.opts.tags || 'name', v => { G.r.opts.tags = v; const s = settings(); s.tags = v; saveSettings(s); }),
    btn('SKIP TO FINISH', () => { G.resume(); play.skip(); }), btn('RESTART MATCH', () => G.startMatch(play.setup)), btn('QUIT TO MENU', () => G.quit()),
    el('div', { class: 'keys ctlhelp', style: { marginTop: '8px' } }, controlHelp()))); }, onBack() { G.resume(); } }; }
/** the in-match controls, written with the buttons of the controller in use (touch labels, Xbox ABXY, PlayStation ✕○□△ or keys) */
export function controlHelp(src = input.source.now) { const g = a => input.glyph(a, 0, src); const mv = src === 'touch' ? 'Stick (left thumb, anywhere on the left)' : src === 'pad' ? 'Left stick / d-pad' : 'WASD';
  return `Move: ${mv} · Strikes: ${g('weak')} weak · ${g('med')} medium · ${g('strong')} strong (hold a direction for the other set) · Walk into him to lock up, then ${g('weak')}/${g('med')}/${g('strong')} with good timing = grapple (${g('strong')} = big move; with SPECIAL = finisher) · ${g('run')}: run · Irish whip from a lock-up · ${g('pin')}: cover a downed man · ${g('use')}: climb the buckle / cage / ladder, tag, pick up & use weapons, roll in / out, the cage door, pull a man off the apron · ${g('taunt')}: taunt (fills SPECIAL) · Mash any button to kick out or escape a hold (hold toward the ropes) · Timing bars: ${src === 'touch' ? 'tap anywhere' : 'press any button'} in the gold · ${src === 'touch' ? '❚❚ top left' : g('pause')}: pause`; }
export const CONTROL_HELP = 'Move: WASD / stick · Weak J/□/X · Medium K/✕/A · Strong L/○/B · Run I/△/Y · Pin U/R1 · Use (climb, tag, weapon) O/L1 · Taunt P/R2 · Walk into the opponent to lock up, then press a button with good timing.';
// ---------------- Results ----------------
function tourneyBlock(play) { const { T, done } = play.tourney; if (!T) return null; const tz = play.setup.tournament;
  if (!done) return el('div', { class: 'titleres' }, el('div', { class: 'tr-h' }, (T.name || 'TOURNAMENT').toUpperCase() + ' · ' + (tz.label || '').toUpperCase()), el('div', { class: 'tr-s' }, T.status === 'done' ? 'Tournament complete' : 'Advances in the bracket'));
  const c = el('canvas', { width: 420, height: 160, class: 'beltc' }); const g = c.getContext('2d');
  if (done.trophyId) { import('../render/trophy.js').then(M => { const tr = DB.trophies.find(x => x.id === done.trophyId); if (tr) M.drawTrophy(g, tr, 210, 158, 150); }); } else if (done.titleId) { const b = DB.titles.find(x => x.id === done.titleId); if (b) paintBeltLit(c, b, 210, 80, 400, { sweep: true }); }
  const head = done.kind === 'vacant' ? 'AND NEW ' + (done.titleName || '').toUpperCase() : done.kind === 'contender' ? 'NEW #1 CONTENDER — ' + (done.titleName || '').toUpperCase() : done.kind === 'trophy' ? (done.trophyName || 'CUP').toUpperCase() + ' WINNER' : (T.name || '').toUpperCase() + ' WINNER';
  return el('div', { class: 'titleres' }, c, el('div', { class: 'tr-h' }, head), el('div', { class: 'tr-s' }, done.name + ' wins the ' + T.name + (done.entry ? ' · ' + done.entry.year : '') + (done.reign ? ' · reign #' + done.reign.reign : ''))); }
function titleBlock(o) { const c = el('canvas', { width: 520, height: 170, class: 'beltc' }); paintBeltLit(c, o.belt, 260, 85, 500, { sweep: true });
  const head = o.outcome === 'new' ? 'AND NEW ' + (o.belt.name || 'CHAMPION').toUpperCase() : o.outcome === 'vacant-filled' ? 'NEW ' + (o.belt.name || 'CHAMPION').toUpperCase() : 'AND STILL ' + (o.belt.name || 'CHAMPION').toUpperCase();
  const sub = o.outcome === 'retain' ? (o.note || `Successful defense #${o.reign ? o.reign.defenses : 1}`) : `Reign #${o.reign.reign} · ${o.reign.names.join(' & ')}${o.reign.from && o.reign.from.length ? ' · defeated ' + o.reign.from.join(' & ') : ''}`;
  return el('div', { class: 'titleres' }, c, el('div', { class: 'tr-h' }, head), el('div', { class: 'tr-s' }, sub), o.rules ? el('div', { class: 'tr-s', style: { opacity: 0.7, fontSize: '.8em' } }, o.rules.text) : null); }
/** elimination order (Chamber of Elimination, Tables tag): who went out, in order, how, by whom and when; the winner last */
function elimBlock(m, r) { const E = r.elims; if (!E || E.length < 2) return null; const ts = c => { c = Math.floor(c); return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; };
  const verb = { Pinfall: 'pinned by', Submission: 'made to submit by', Tables: 'put through a table by', 'Over the top': 'thrown over the top rope by', 'Knocked off the apron': 'knocked off the apron by', 'Lost his grip': 'lost his grip on the apron · last hit by', 'Off the edge': 'sent off the edge by', 'Went over the top': 'went over the top ·' };
  const royal = r.type === 'royal' || r.type === 'rumble';
  return el('div', { class: 'elims', 'data-key': 'elims' }, el('div', { class: 'el-h' }, 'ELIMINATION ORDER'),
    el('ol', {}, ...E.map((e, i) => el('li', {}, el('span', { class: 'el-n' }, (e.names || []).join(' & ')), el('span', { class: 'el-s' }, ` — ${verb[e.method] || e.method + ' ·'} ${e.byName || '—'} · ${ts(e.clock)}`))),
      el('li', { class: 'el-w' }, el('span', { class: 'el-n' }, m.teams[r.winTeam].map(w => w.name).join(' & ')), el('span', { class: 'el-s' }, royal ? ' — last one in the ring · winner' : ' — last one left · winner')))); }
/** Royal Rumble results: winner's number, iron man, most eliminations, and every entrant's line (number, time in, eliminations) */
function rumbleBlock(r) { const Q = r.rumble; if (!Q) return null; const ts = c => { c = Math.floor(c); return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; };
  const win = Q.rows.find(x => x.winner); const card = (h, v, sub) => el('div', { class: 'rm-card' }, el('div', { class: 'rm-h' }, h), el('div', { class: 'rm-v' }, v), el('div', { class: 'rm-s' }, sub));
  return el('div', { class: 'rumbleres', 'data-key': 'rumblestats' }, el('div', { class: 'rm-cards' },
      win ? card('WINNER', '#' + win.n + ' ' + win.name, 'entered at #' + win.n + ' · ' + win.elims + ' eliminated · ' + ts(win.time) + ' in the match') : null,
      Q.iron ? card('IRON MAN', '#' + Q.iron.n + ' ' + Q.iron.name, ts(Q.iron.time) + ' in the match') : null,
      card('MOST ELIMINATIONS', Q.most.length ? Q.most.map(x => '#' + x.n + ' ' + x.name).join(' · ') : '—', Q.most.length ? Q.most[0].elims + ' eliminated' : 'nobody threw anyone out')),
    el('table', { class: 'st rm-t' }, el('tr', {}, el('th', {}, '#'), el('th', {}, 'ENTRANT'), el('th', {}, 'TIME'), el('th', {}, 'ELIMS')),
      ...Q.rows.filter(x => x.entered).map(x => el('tr', { class: x.winner ? 'rm-win' : '' }, el('td', {}, String(x.n)), el('td', {}, x.name), el('td', {}, ts(x.time)), el('td', {}, String(x.elims)))))); }
export function Results(play) { return { render() {
  const m = play.m, r = m.result; const names = t => m.teams[t].map(w => w.name).join(' & ');
  const winTxt = r.winTeam < 0 ? 'DRAW' : names(r.winTeam); const stars = r.rating; const full = Math.floor(stars), part = stars - full;
  const starEl = el('div', { class: 'stars' }, el('span', { class: 'starbar' }, el('span', { class: 'off' }, '★★★★★'), el('span', { class: 'on', style: { width: (stars / 5 * 100) + '%' } }, '★★★★★')), el('span', { style: { fontSize: '.45em', marginLeft: '10px' } }, stars.toFixed(2)));
  const c = Math.floor(r.clock); const tStr = `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`;
  const rows = [['Moves used', w => w.stats.moves.size], ['Strikes', w => w.stats.strikes], ['Grapples', w => w.stats.grapples], ['Finishers', w => w.stats.finishers], ['Reversals', w => w.stats.reversals], ['Near falls survived', w => w.stats.nearfalls], ['Dives', w => w.stats.dives], ['Weapon shots', w => w.stats.weapon], ['Damage dealt', w => Math.round(w.stats.dealt)]];
  const ws = r.rumble ? m.all.slice().sort((a, b) => (b.stats.elims || 0) - (a.stats.elims || 0)).slice(0, 6) : m.all.slice(0, 6); // Royal Rumble: the six with the most eliminations
  return el('div', { class: 'screen res' }, el('div', { class: 'hdr', style: { alignSelf: 'stretch' } }, 'MATCH RESULT'),
    el('div', { style: { flex: 1, overflow: 'auto', width: '100%', padding: '10px 20px 70px', textAlign: 'center' } },
      el('div', { class: 'win' }, r.winTeam < 0 ? 'DRAW' : 'WINNER: ' + winTxt),
      play.titleOutcome ? titleBlock(play.titleOutcome) : null, play.tourney ? tourneyBlock(play) : null, el('div', { class: 'how' }, `${r.method.toUpperCase()} · ${tStr}`), rumbleBlock(r), elimBlock(m, r), el('div', { class: 'how', style: { color: '#cdd' } }, 'MATCH RATING'), starEl,
      el('table', { class: 'st' }, el('tr', {}, el('th', {}, ''), ...ws.map(w => el('th', {}, w.name))), ...rows.map(([n, f]) => el('tr', {}, el('td', {}, n), ...ws.map(w => el('td', {}, String(f(w))))))),
      play.tourney && play.tourney.T ? el('div', { class: 'row' }, btn('▶ BRACKET', () => G.toBracket(play.tourney.T.id), { 'data-key': 'bracket' }), btn('MAIN MENU', () => G.quit())) : el('div', { class: 'row' }, btn('REMATCH', () => G.startMatch(play.setup), { 'data-key': 're' }), btn('MATCH SETUP', () => { G.quit(); show(ModeSelect); show(Exhibition, true); }), btn('CHAMPIONS', () => { G.quit(); show(ModeSelect); show(Champions, true); }), btn('MAIN MENU', () => G.quit()))),
    foot(['A', 'Select'])); }, onBack() { G.quit(); } }; }
