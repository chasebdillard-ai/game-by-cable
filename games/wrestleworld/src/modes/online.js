// WrestleWorld 2027 — ONLINE: Quick Match against a random player (owner 2026-12-29). A GAME by Cable original.
// Flow: Online → pick your wrestler → QUICK MATCH → "Searching for an opponent…" (timer, Cancel; after 45 s "Play the CPU while
// you wait", the search keeps going) → opponent found → VS (random venue, ring, singles-friendly match type) → live 1v1 →
// result → REMATCH / FIND NEW OPPONENT / MENU. The host (who waited longest) runs the real match and streams snapshots;
// the guest sends its controller and draws the host's state (net/snap.js, net/link.js). No chat, no typed names: players
// are their wrestler + an automatic tag ("Player 4821"). Nothing about the player is stored anywhere.
import { el, pick } from '../engine/util.js';
import { show, btn, foot, toast, root, handleMenu, refresh } from './ui.js';
import { DB, settings, saveSettings, promo } from '../data/store.js';
import { normWrestler, normArena, defaultRules, RULE_TYPES, VENUES, ARENA_SIZES } from '../data/data.js';
import { DT } from '../engine/match.js';
import * as input from '../input/input.js';
import { showTouch, isTouch } from '../input/touch.js';
import { sfx, crowd, stopMusic, playTheme, initAudio } from '../audio/audio.js';
import { portrait, ModeSelect } from './menus.js';
import { lockedCards } from './dlc-ui.js';
import { PROTO, SNAP_EVERY, ONLINE_TYPES, ONLINE_CAGES, ONLINE_VENUES, ONLINE_SIZES, SEARCH_CPU_OFFER, encodeInput, decodeInput, validInput, validSetup, randomSid } from '../net/proto.js';
import { SnapWriter, SnapReader } from '../net/snap.js';
import { Queue, Room, searchingNow } from '../net/link.js';

let G = null; export function bindOnline(game) { G = game; }
const TYPE_NAME = t => (RULE_TYPES.find(x => x[0] === t) || [, 'Match'])[1];
const SIZE_NAME = s => (ARENA_SIZES.find(x => x[0] === s) || [, s])[1];
const wantTouch = () => { const st = settings(); return st.touch === 'on' || (st.touch === 'auto' && isTouch()); };
const offerAt = () => (typeof window !== 'undefined' && window.WW_SEARCH_OFFER) || SEARCH_CPU_OFFER; // tests shorten it
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// ---- pack data only (never a player's custom wrestler / ring): both players resolve the same ids from the shipped packs ----
export function packWrestler(id) { for (const p of DB.allPacks) { const w = (p.roster || []).find(x => x.id === id); if (w) return normWrestler(Object.assign({ promo: p.id }, JSON.parse(JSON.stringify(w)))); } return null; }
export function packArenas() { return DB.allPacks.filter(p => !p.dlc).flatMap(p => [p.arena, ...(p.arenas || [])].filter(Boolean).map(a => normArena(Object.assign({ promo: p.id }, JSON.parse(JSON.stringify(a)))))); }
const packArena = id => packArenas().find(a => a.id === id) || null;
/** wrestlers you can take online: shipped pack wrestlers you own (One More Run legends only once unlocked; DB.wrestlers already leaves locked ones out) */
export const onlineRoster = () => DB.wrestlers.filter(w => !w.custom && packWrestler(w.id));

// ---- session state ----
const S = { sid: randomSid(), wid: null, tag: '', queue: null, room: null, info: null, searchT0: 0, cpuWhileWait: false, found: null, lastOpp: '', net: null, setup: null, game: 0, oppRe: false, myRe: false, peerLeft: false, status: '' };
export const __online = () => S; // tests
function myWid() { const r = onlineRoster(); if (S.wid && r.some(w => w.id === S.wid)) return S.wid; const st = settings(); if (st.onlineW && r.some(w => w.id === st.onlineW)) return (S.wid = st.onlineW); return (S.wid = (r[0] || {}).id || null); }
function setWid(id) { S.wid = id; const st = settings(); st.onlineW = id; saveSettings(st); }

// ================= screens =================
export const OnlineMenu = { render() { const wid = myWid(); const w = wid && packWrestler(wid); const count = el('div', { class: 'onl-count', id: 'onlcount' }, 'Checking who is online…');
    searchingNow().then(n => { const c = document.getElementById('onlcount'); if (c) c.textContent = n == null ? 'Online service unavailable right now — try again in a moment.' : n === 0 ? 'Nobody is searching right now — start a search and the next player gets you.' : n === 1 ? '1 player is searching right now.' : n + ' players are searching right now.'; });
    return el('div', { class: 'screen' }, el('div', { class: 'hdr onl-hdr' }, 'ONLINE', el('small', {}, 'QUICK MATCH')),
      el('div', { class: 'modes onl' }, el('div', { class: 'panel' }, el('h3', {}, 'QUICK MATCH · YOUR WRESTLER'),
        btn('▶ QUICK MATCH', () => startSearch(''), { 'data-key': 'quick', disabled: w ? null : true }),
        el('button', { class: 'card nav onl-me', 'data-key': 'onl-pick', onclick: () => openOnlinePicker() }, w ? portrait(w, 72, 88) : null, el('span', { class: 'onl-mename' }, w ? w.name : 'Pick a wrestler', el('small', {}, w ? ((promo(w.promo) || {}).short || '') + ' · CHANGE' : ''))), count),
        el('div', { class: 'modeinfo' }, el('div', { class: 'big' }, 'QUICK MATCH'), el('div', {}, 'Get paired with a random player for a live one-on-one match. You pick your wrestler; the venue, ring and match type (singles, No DQ, submission, falls count anywhere or steel cage) are picked at random.'),
          el('div', { class: 'onl-note' }, 'No chat and no names: players show as their wrestler and an automatic tag like “Player 4821”. Leaving a match counts as a forfeit.'))),
      foot(['A', 'Select'], ['B', 'Back'])); }, onBack() { show(ModeSelect); } };

function openOnlinePicker() { let tab = 'all'; const box = el('div', { class: 'picker' }); const promos = DB.promos.filter(p => onlineRoster().some(w => w.promo === p.id) || (p.locked && tab));
  const draw = () => { box.innerHTML = ''; const tabs = el('div', { class: 'tabs' }, ...[['all', 'ALL'], ...DB.promos.filter(p => p.pack).map(p => [p.id, p.freeAgents ? 'LEGENDS' : p.short || p.name])].map(([id, n]) => el('button', { class: 'tab nav' + (tab === id ? ' on' : ''), onclick: () => { tab = id; draw(); } }, n)));
    const list = onlineRoster().filter(w => tab === 'all' || w.promo === tab);
    const grid = el('div', { class: 'grid' }, ...list.map(w => el('button', { class: 'card nav', 'data-w': w.id, onclick: () => { setWid(w.id); box.remove(); sfx('select'); refresh(); } }, portrait(w, 72, 88), w.name, el('small', {}, ((promo(w.promo) || {}).short || '') + ' · ' + w.style))), ...lockedCards(tab, () => draw()));
    box.append(el('div', { class: 'hdr' }, 'SELECT WRESTLER', el('small', {}, 'ONLINE · YOUR WRESTLER')), tabs, grid, foot(['A', 'Pick'], ['B', 'Cancel'])); setTimeout(() => (grid.querySelector('.nav') || tabs.querySelector('.nav')).focus(), 0); };
  void promos; draw(); root().append(box); }

const Searching = { render() { const t = Math.floor((performance.now() - S.searchT0) / 1000); const offer = t >= offerAt();
    return el('div', { class: 'screen onl-search' }, el('div', { class: 'hdr onl-hdr' }, 'ONLINE', el('small', {}, 'QUICK MATCH')),
      el('div', { class: 'onl-mid' }, el('div', { class: 'spin' }), el('div', { class: 'big' }, 'Searching for an opponent…'), el('div', { class: 'onl-timer', id: 'onltimer' }, fmt(t)), el('div', { class: 'onl-tag' }, S.tag ? 'You are ' + S.tag : ''),
        el('div', { class: 'row' }, offer ? btn('PLAY THE CPU WHILE YOU WAIT', () => cpuWhileWaiting(), { 'data-key': 'cpuwait' }) : null, btn('CANCEL', () => cancelSearch(), { 'data-key': 'cancel' })),
        offer ? el('div', { class: 'onl-note' }, 'Not many players online yet. The search keeps going while you play the CPU — you jump into the online match as soon as someone is found.') : null),
      foot(['A', 'Select'], ['B', 'Cancel'])); }, onBack() { cancelSearch(); } };
let timerIv = null;
function startSearch(avoid) { const wid = myWid(); if (!wid) return toast('Pick a wrestler first'); initAudio(); stopSearch(); S.searchT0 = performance.now(); S.tag = ''; S.cpuWhileWait = false; S.peerLeft = false;
  S.queue = new Queue({ onQueued: tag => { S.tag = tag; if (!S.cpuWhileWait && G.mode !== 'online') { const e = document.querySelector('.onl-tag'); if (e) e.textContent = 'You are ' + tag; } },
    onMatch: info => onFound(info), onError: code => { S.queue = null; clearInterval(timerIv); hideWaitBadge(); if (code === 'update') toast('A newer version of WrestleWorld is out — reload the page to play online.', 4200); else toast('Could not reach the online service. Check your connection and try again.', 3600); if (!S.cpuWhileWait) show(OnlineMenu); } });
  S.queue.start(wid, S.sid, typeof avoid === 'string' ? avoid : ''); show(Searching); // avoid = the last opponent, only after FIND NEW OPPONENT
  let offered = false; clearInterval(timerIv); timerIv = setInterval(() => { const t = (performance.now() - S.searchT0) / 1000; const e = document.getElementById('onltimer'); if (e) e.textContent = fmt(t); const b = document.getElementById('onlbadge-t'); if (b) b.textContent = fmt(t);
    if (!offered && t >= offerAt() && !S.cpuWhileWait) { offered = true; const cur = document.querySelector('.onl-search'); if (cur) refresh(); } }, 250); }
function stopSearch() { clearInterval(timerIv); if (S.queue) { S.queue.stop(); S.queue = null; } hideWaitBadge(); }
function cancelSearch() { stopSearch(); sfx('back'); show(OnlineMenu); }

/** CPU match while the search keeps running; a small badge shows the search time and a Cancel */
function cpuWhileWaiting() { S.cpuWhileWait = true; const me = myWid(); const pool = DB.wrestlers.filter(w => w.id !== me); const opp = pick(pool); const r = defaultRules(); r.type = pick(ONLINE_TYPES); if (r.type === 'cage') r.cageStyle = pick(ONLINE_CAGES);
  const ar = pick(packArenas()); G.startMatch({ teams: [[me], [opp.id]], ctrl: [[0], ['cpu']], rules: r, arenaId: ar.id, venue: pick(ONLINE_VENUES), arenaSize: pick(ONLINE_SIZES) }); showWaitBadge(); }
function showWaitBadge() { hideWaitBadge(); const b = el('div', { id: 'onlbadge' }, el('span', { class: 'spin sm' }), el('span', {}, 'Searching online '), el('b', { id: 'onlbadge-t' }, fmt((performance.now() - S.searchT0) / 1000)), el('button', { onclick: e => { e.stopPropagation(); stopSearch(); S.cpuWhileWait = false; toast('Online search cancelled'); } }, '✕'));
  b.addEventListener('pointerdown', e => e.stopPropagation()); document.body.append(b); }
function hideWaitBadge() { const b = document.getElementById('onlbadge'); if (b) b.remove(); }

// ================= found → VS → match =================
function onFound(info) { clearInterval(timerIv); hideWaitBadge(); S.queue = null; S.info = info; S.lastOpp = info.opp.s || ''; S.game = 0; S.myRe = S.oppRe = false; S.peerLeft = false;
  const ow = packWrestler(info.opp.w); if (!ow) { toast('Your opponent is on a different version of the game — searching again…', 3200); return startSearch(); }
  if (S.cpuWhileWait || G.mode === 'match' || G.mode === 'paused' || G.mode === 'results') { S.cpuWhileWait = false; showTouch(false); crowd(false); if (G.play) G.play.stop(); G.mode = 'menu'; }
  sfx('special'); toast('Opponent found!', 1600);
  S.room = new Room(info, { onReady: () => onRoomReady(), onMsg: o => onRoomMsg(o), onPeerLeft: ns => onPeerLeft(ns), onLost: () => onLost(), onRoute: k => { if (S.net) S.net.route = k; } }, { p2p: !(window.WW_P2P === false) });
  S.room.open(); S.status = 'Connecting to ' + info.opp.tag + '…'; show(Versus); }

const Versus = { render() { const I = S.info; if (!I) return el('div', { class: 'screen' }); const me = packWrestler(myWid()), op = packWrestler(I.opp.w); const st = S.setup;
    const side = (w, who, tag) => el('div', { class: 'onl-side' }, portrait(w, 120, 146), el('div', { class: 'nm' }, w ? w.name : '?'), el('small', {}, who + ' · ' + tag));
    return el('div', { class: 'screen onl-vs' }, el('div', { class: 'hdr onl-hdr' }, 'ONLINE', el('small', {}, 'OPPONENT FOUND')),
      el('div', { class: 'onl-vsrow' }, side(me, 'YOU', S.tag || 'You'), el('div', { class: 'vs' }, 'VS'), side(op, 'OPPONENT', I.opp.tag)),
      el('div', { class: 'onl-setup', id: 'onlsetup' }, st ? setupLine(st) : S.status || 'Setting up the match…'), foot(['B', 'Leave'])); },
  onBack() { leaveRoom(); show(OnlineMenu); } };
function setupLine(st) { const a = packArena(st.arenaId); return `${TYPE_NAME(st.type).toUpperCase()} · ${(VENUES[st.venue] || {}).name || st.venue} · ${a ? a.name : ''} · ${SIZE_NAME(st.size)}`; }

function newSetup() { const I = S.info; const st = { teams: [[myWid()], [I.opp.w]], arenaId: pick(packArenas()).id, type: ONLINE_TYPES.includes(window.WW_ONLINE_TYPE) ? window.WW_ONLINE_TYPE : pick(ONLINE_TYPES), venue: pick(ONLINE_VENUES), size: pick(ONLINE_SIZES) }; if (st.type === 'cage') st.cage = pick(ONLINE_CAGES); return st; }
function onRoomReady() { S.status = 'Connected.'; const e = document.getElementById('onlsetup'); if (e && !S.setup) e.textContent = 'Connected to ' + S.info.opp.tag + ' — setting up…'; if (S.info.host) hostNewGame(); }
function hostNewGame() { S.setup = newSetup(); S.game++; S.myRe = S.oppRe = false; S.room.send({ t: 'setup', g: S.game, s: S.setup }); beginVs(); }
function beginVs() { if (G.mode === 'online' && S.net) endNet(); show(Versus); const e = document.getElementById('onlsetup'); if (e) e.textContent = setupLine(S.setup);
  clearTimeout(S.vsT); S.vsT = setTimeout(() => startNetMatch(), 2600); }

function onRoomMsg(o) { const N = S.net;
  if (o.t === 'setup' && !S.info.host) { const has = { wrestler: id => !!packWrestler(id), arena: id => !!packArena(id) };
    if (!o.s || !validSetup(o.s, has) || o.s.teams[1][0] !== myWid() || o.s.teams[0][0] !== S.info.opp.w) return; S.setup = o.s; S.game = o.g | 0; S.myRe = S.oppRe = false; beginVs(); return; }
  if (o.t === 'go' && S.info.host) { if (N) N.peerGo = true; else S.peerGoEarly = true; return; }
  if (o.t === 's' && N && !N.host) { N.reader.push(o); return; }
  if (o.t === 'i' && N && N.host) { if (validInput(o)) N.remoteIn(o); return; }
  if (o.t === 'fin' && N && !N.host) { N.finFromHost(o); return; }
  if (o.t === 're') { S.oppRe = true; updResults(); if (S.info.host && S.myRe) hostNewGame(); return; }
  if (o.t === 'bye') { if (S.room) S.room.peerGone(false); return; }
  if (o.t === 'key' && N && N.host) { N.writer.key(); return; } }

function onPeerLeft(noshow) { S.peerLeft = true; const N = S.net;
  if (N && !N.over) { N.forfeit(); return; }
  if (document.querySelector('.onl-res')) { updResults(); return; }
  if (document.querySelector('.onl-vs')) { toast(noshow ? 'Your opponent didn\'t connect — searching again…' : 'Your opponent left — searching again…', 2800); leaveRoom(); startSearch(); } }
function onLost() { const N = S.net; if (N && !N.over) { N.over = true; endNet(); toast('Connection lost — the online match ended.', 3600); show(OnlineMenu); return; } if (document.querySelector('.onl-vs')) { toast('Connection lost.', 2600); show(OnlineMenu); } S.room = null; }
function leaveRoom() { clearTimeout(S.vsT); if (S.room) S.room.leave(); S.room = null; if (S.net) endNet(); S.setup = null; }

// ================= the live match =================
function startNetMatch() { if (!S.room || S.room.closed || !S.setup) return; const st = S.setup, host = S.info.host; const rules = defaultRules(); rules.type = st.type; rules.title = null; if (st.type === 'cage' && ONLINE_CAGES.includes(st.cage)) rules.cageStyle = st.cage;
  const arena = packArena(st.arenaId); const wres = id => packWrestler(id);
  const setup = { teams: st.teams, ctrl: host ? [[0], [1]] : [['cpu'], [0]], rules, arenaId: st.arenaId, venue: st.venue, arenaSize: st.size, noEntrance: true, online: true };
  initAudio(); stopMusic(); G.play.onEnd = null; G.play.start(setup, { online: true, resolve: wres, arena }); input.setKb2(false); input.clearPressed(); ui0();
  S.net = new NetMatch(host, G.play); if (host && S.peerGoEarly) { S.net.peerGo = true; } S.peerGoEarly = false; G.net = S.net; G.mode = 'online';
  showTouch(wantTouch()); mountBar(); if (!host) S.room.send({ t: 'go' }); }
const ui0 = () => { root().innerHTML = ''; document.body.classList.remove('has-back'); };

class NetMatch {
  constructor(host, play) { this.host = host; this.play = play; this.m = play.m; this.myTeam = host ? 0 : 1; this.over = false; this.endT = 0; this.route = S.room ? S.room.route : 'relay'; this.menuOpen = false;
    if (host) { this.writer = new SnapWriter(); this.acc = 0; this.steps = 0; this.evBuf = []; this.rin = { dx: 0, dy: 0, held: {}, pressed: {} }; this.peerGo = false; this.waitT = 0; }
    else { this.reader = new SnapReader(this.m); this.clock = null; this.delay = 0.12; this.lastSend = 0; this.lastIn = ''; this.pend = 0; this.gotFin = null; this.lastSnapAt = performance.now(); }
    const mine = this.m.teams[this.myTeam][0]; play.r.whoLabel = w => w === mine ? 'YOU' : '';
    this.m.events.push({ type: 'banner', text: 'ONLINE MATCH — ' + TYPE_NAME(S.setup.type).toUpperCase(), color: '#ffd23c' }); }
  remoteIn(o) { const d = decodeInput(o); const r = this.rin; r.dx = d.dx; r.dy = d.dy; r.held = d.held; for (const k in d.pressed) r.pressed[k] = true;
    if (o.p && typeof o.c === 'number' && Number.isFinite(o.c)) r.lag = Math.max(0, Math.min(0.4, this.m.time - o.c)); } // lock-up timing judged on what the guest saw (engine: Wrestler.lagT)
  frame(dt, evs) {
    if (this.menuOpen) for (const e of evs) handleMenu(e); // in play the menu opens only from the pause action (Esc / Start / ❚❚); J/K are attacks, not menu keys
    if (this.host) this.hostFrame(dt); else this.guestFrame(dt);
    updBar(this); }
  hostFrame(dt) { const P = this.play, m = this.m; let p0 = input.consume(0); if (this.menuOpen) p0 = { dx: 0, dy: 0, held: {}, pressed: {} }; if (p0.pressed.pause) { this.openMenu(); p0.pressed = {}; }
    if (!this.peerGo) { this.waitT += dt; if (this.waitT > 8) this.peerGo = true; P.r.draw(dt); return; } // the guest says when its match is built (8 s cap)
    this.acc += Math.min(dt, 0.1); let first = true;
    while (this.acc >= DT) { this.acc -= DT; const rp = this.rin; const r = first ? { dx: rp.dx, dy: rp.dy, held: rp.held, pressed: rp.pressed } : { dx: rp.dx, dy: rp.dy, held: rp.held, pressed: {} }; if (first) rp.pressed = {};
      const l = first ? p0 : { dx: p0.dx, dy: p0.dy, held: p0.held, pressed: {} }; if (first && Object.keys(r.pressed).length) { const gw = m.all.find(w => w.ctrl === 1); if (gw) gw.lagT = rp.lag || 0; } first = false; m.step([l, r]); for (const e of m.events) this.evBuf.push(e); P.events(); this.steps++;
      if (this.steps % SNAP_EVERY === 0 && !this.over) { S.room && S.room.send(this.writer.write(m, this.evBuf)); this.evBuf = []; } }
    P.r.draw(dt); this.checkEnd(dt); }
  guestFrame(dt) { const P = this.play, m = this.m; const now = performance.now(); let p = input.consume(0); if (this.menuOpen) p = { dx: 0, dy: 0, held: {}, pressed: {} }; if (p.pressed.pause) { this.openMenu(); p.pressed = {}; }
    // controller -> host: on change, any new press, or every 100 ms; at most ~30 per second; presses are never lost (OR-ed until sent)
    const enc = encodeInput(p); if (enc.p && !this.pend) this.pendC = this.clock == null ? null : Math.min(this.clock, this.reader.latest); this.pend |= enc.p; const key = enc.d + ':' + enc.h; if (!this.over && (this.pend || key !== this.lastIn || now - this.lastSend > 100) && now - this.lastSend > 33) { S.room && S.room.send(this.pend && this.pendC != null ? { t: 'i', d: enc.d, h: enc.h, p: this.pend, c: Math.round(this.pendC * 1000) / 1000 } : { t: 'i', d: enc.d, h: enc.h, p: this.pend }); this.pend = 0; this.lastIn = key; this.lastSend = now; }
    const R = this.reader; if (R.lastN !== this.seenN) { this.seenN = R.lastN; this.lastSnapAt = now; }
    if (!this.over && now - this.lastSnapAt > 12000 && S.room) { S.room.peerGone(false); return; } // host stopped sending for 12 s (app closed / frozen): forfeit win
    if (R.latest >= 0) { const target = R.latest - this.delay; if (this.clock == null || Math.abs(this.clock - target) > 0.6) this.clock = target; else this.clock += dt + (target - this.clock) * 0.06; // playback ~120 ms behind the host, eased
      if (R.apply(Math.min(this.clock, R.latest))) P.events(); }
    if (now - this.lastSnapAt > 3000 && now - (this.keyAsk || 0) > 3000 && S.room) { S.room.send({ t: 'key' }); this.keyAsk = now; } // stuck waiting for a keyframe: ask for one
    try { P.r.draw(dt); } catch (e) { window.__wwNetDrawErr = (window.__wwNetDrawErr || 0) + 1; if (window.__wwNetDrawErr < 3) console.warn('online draw', e); } // one odd frame must never freeze the guest's game
    this.checkEnd(dt); }
  checkEnd(dt) { const m = this.m; if (this.over) return; if (m.phase === 'end' && m.result) { this.endT += dt; if (this.endT > 3.6) this.finish(); } }
  finish(forfeit) { if (this.over) return; this.over = true; const m = this.m;
    if (this.host && S.room && !forfeit) { S.room.send(this.writer.write(m, this.evBuf)); S.room.send({ t: 'fin', r: m.result && { winTeam: m.result.winTeam, method: String(m.result.method).slice(0, 60), clock: m.result.clock, rating: m.result.rating } }); }
    endNet(); showResults(forfeit); }
  finFromHost(o) { if (this.over || !o.r || typeof o.r.winTeam !== 'number') return; const m = this.m; if (!m.result) m.result = { winTeam: o.r.winTeam, method: String(o.r.method || 'Pinfall').slice(0, 60), clock: +o.r.clock || m.clock, rating: +o.r.rating || 0, type: S.setup.type }; m.phase = 'end'; setTimeout(() => this.finish(), this.endT > 1 ? 0 : 1500); }
  /** the other player left / dropped: you win by forfeit */
  forfeit() { const m = this.m; if (this.over) return; if (m.phase !== 'end' || !m.result) { const winners = m.teams[this.myTeam], losers = m.teams[1 - this.myTeam];
      if (this.host) { m.endMatch(this.myTeam, 'Forfeit (opponent left)', losers, winners[0]); this.play.events(); }
      else { m.phase = 'end'; m.result = { winTeam: this.myTeam, method: 'Forfeit (opponent left)', clock: m.clock, rating: 0, type: S.setup.type, winner: winners[0].id }; } }
    else if (m.result) { /* the match had already ended: keep that result */ }
    this.finish(true); }
  openMenu() { if (this.menuOpen || this.over) return; this.menuOpen = true; showTouch(false); show(OnlinePause(this)); }
  closeMenu() { this.menuOpen = false; ui0(); input.clearPressed(); showTouch(wantTouch()); }
}
function endNet() { const N = S.net; S.net = null; G.net = null; if (G.r) G.r.whoLabel = null; showTouch(false); crowd(false); unmountBar(); if (N) N.menuOpen = false; if (G.mode === 'online') G.mode = 'results'; }

function OnlinePause(N) { return { render() { return el('div', { class: 'screen pause clear' }, el('div', { class: 'panel' }, el('h3', {}, 'ONLINE MATCH'),
    el('div', { class: 'onl-note' }, 'The match keeps going while this menu is open.'), btn('RESUME', () => N.closeMenu(), { 'data-key': 'resume' }),
    btn('LEAVE MATCH (FORFEIT)', () => { N.over = true; leaveRoom(); G.mode = 'menu'; G.attract(); toast('You left the match — it counts as a forfeit.', 3000); show(OnlineMenu); }, { 'data-key': 'leave' }))); }, onBack() { N.closeMenu(); } }; }

// ---- connection bar: both players + ping + route ----
function mountBar() { unmountBar(); const I = S.info; const me = packWrestler(myWid()), op = packWrestler(I.opp.w);
  const b = el('div', { id: 'netbar' }, el('span', { class: 'me' }, 'YOU', el('i', { class: 'wn' }, ' · ' + (me ? me.name : ''))), el('span', { class: 'vs' }, 'vs'), el('span', { class: 'op' }, I.opp.tag, el('i', { class: 'wn' }, ' · ' + (op ? op.name : ''))), el('span', { class: 'ping', id: 'netping' }, '…'));
  document.body.append(b); }
function unmountBar() { const b = document.getElementById('netbar'); if (b) b.remove(); }
let barT = 0; function updBar(N) { const now = performance.now(); if (now - barT < 500) return; barT = now; const e = document.getElementById('netping'); if (!e || !S.room) return; const r = S.room.rtt;
  e.textContent = (r == null ? '…' : Math.round(r) + ' ms') + ' · ' + (S.room.route === 'p2p' ? 'P2P' : 'RELAY'); e.className = 'ping ' + (r == null ? '' : r < 90 ? 'good' : r < 180 ? 'ok' : 'bad'); }

// ---- results ----
function showResults(forfeit) { G.mode = 'results'; playTheme('Final Bell'); show(OnlineResults(forfeit)); }
function updResults() { const s = document.getElementById('onlre'); if (!s) return; s.textContent = S.peerLeft ? S.info.opp.tag + ' left.' : S.oppRe && S.myRe ? 'Starting the rematch…' : S.oppRe ? S.info.opp.tag + ' wants a rematch!' : S.myRe ? 'Waiting for ' + S.info.opp.tag + '…' : '';
  const b = document.querySelector('[data-key="rematch"]'); if (b && S.peerLeft) b.disabled = true; }
function OnlineResults(forfeit) { return { render() { const m = G.play.m, r = (m && m.result) || { winTeam: -1, method: '' }; const myTeam = S.info && S.info.host ? 0 : 1; const won = r.winTeam === myTeam;
    const names = t => m ? m.teams[t].map(w => w.name).join(' & ') : ''; const c = Math.floor(r.clock || 0);
    return el('div', { class: 'screen res onl-res' }, el('div', { class: 'hdr onl-hdr', style: { alignSelf: 'stretch' } }, 'ONLINE MATCH RESULT'),
      el('div', { style: { flex: 1, overflow: 'auto', width: '100%', padding: '10px 20px 70px', textAlign: 'center' } },
        el('div', { class: 'win ' + (won ? 'onl-win' : 'onl-loss') }, won ? 'YOU WIN!' : 'YOU LOSE'),
        el('div', { class: 'how' }, (forfeit ? 'OPPONENT LEFT — WIN BY FORFEIT' : `WINNER: ${names(r.winTeam)} · ${String(r.method || '').toUpperCase()} · ${fmt(c)}`)),
        el('div', { class: 'how', style: { color: '#cdd' } }, `You (${S.tag || 'you'}) vs ${S.info ? S.info.opp.tag : ''}`),
        el('div', { class: 'onl-re', id: 'onlre' }, ''),
        el('div', { class: 'row' }, btn('REMATCH', () => { if (S.peerLeft || !S.room) return toast('Your opponent has left.'); S.myRe = true; S.room.send({ t: 're' }); updResults(); if (S.info.host && S.oppRe) hostNewGame(); }, { 'data-key': 'rematch', disabled: S.peerLeft || forfeit ? true : null }),
          btn('FIND NEW OPPONENT', () => { const last = S.lastOpp; leaveRoom(); G.attract(); startSearch(last); }, { 'data-key': 'newopp' }), btn('MAIN MENU', () => { leaveRoom(); G.quit(); }, { 'data-key': 'menu' }))),
      foot(['A', 'Select'])); }, onBack() { leaveRoom(); G.quit(); } }; }
// The game can't run while the app is in the background (iPhone suspends it), so leaving the app for more than 6 s during an
// online match ends it as a forfeit for the one who left — the same rule for host and guest.
let hidT = null, leftWhileHidden = false;
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (S.net && !S.net.over) { clearTimeout(hidT); hidT = setTimeout(() => { if (document.hidden && S.net && !S.net.over) { S.net.over = true; leftWhileHidden = true; leaveRoom(); G.mode = 'menu'; } }, 6000); } }
  else { clearTimeout(hidT); if (leftWhileHidden) { leftWhileHidden = false; G.attract(); show(OnlineMenu); toast('The online match ended while WrestleWorld was in the background — it counts as a forfeit.', 4200); } } });
export const __test = { NetMatch, newSetup, packArena };
void PROTO;
