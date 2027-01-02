// Match controller: fixed-step simulation, rendering, audio events, pause / watch-mode speed / skip.
import { Match, DT } from '../engine/match.js';
import { DB, wrestler } from '../data/store.js';
import { venueUsable } from '../data/venues-dlc.js';
import { normArena, matchArena, PACK_RULE_TYPES } from '../data/data.js';
import { owned as dlcOwned } from '../data/dlc.js';
import * as input from '../input/input.js';
import { feelEvent } from '../input/feel.js';
import { sfx, crowd, stopMusic } from '../audio/audio.js';
import { Entrance } from './entrance.js';
import { settings } from '../data/store.js';
import { refereeFor, refChoice } from '../data/referee.js';
import { titlesOf, applyTitleResult, newHolders, holderCount } from '../data/titles.js';
/** a phone-sized touch screen (the Royal Rumble keeps fewer wrestlers in the ring there) */
function phoneish() { try { return matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600; } catch (e) { return false; } }
export class Play {
  constructor(renderer) { this.r = renderer; this.m = null; this.speed = 1; this.paused = false; this.acc = 0; this.skipping = false; }
  start(setup, opts = {}) {
    const get = opts.resolve || wrestler; // online: both players resolve wrestlers + ring from the shipped packs (modes/online.js packWrestler/packArena)
    const teams = setup.teams.map(t => t.map(id => get(id)).filter(Boolean));
    let arena = matchArena(normArena(opts.arena || DB.arenas.find(a => a.id === setup.arenaId) || DB.arenas[0]), venueUsable(setup.venue) ? setup.venue : 'arena', setup.arenaSize); if (!venueUsable(arena.venue)) arena = matchArena(arena, 'arena', setup.arenaSize); // a DLC venue (the NXT Arena) needs its pack // nothing locked: any ring, any venue, any size
    const show = setup.show ? (DB.shows || []).find(x => x.name === setup.show) : null; if (show && show.logo) arena.stageLogo = show.logo; // weekly-show branding on the big screen
    this.setup = setup; this.opts = opts; this.presented = false; this.speed = 1; this.paused = false; this.acc = 0; this.endT = 0; this.skipping = false;
    let rules = setup.rules; { const pk = PACK_RULE_TYPES.find(t => t[0] === (rules && rules.type)); if (pk && !dlcOwned(pk[2])) rules = Object.assign({}, rules, { type: 'royal' }); } // a DLC match type (Royal Rumble) needs its pack
    if (rules && rules.type === 'rumble' && !(+rules.rumbleCap)) rules = Object.assign({}, rules, { rumbleCap: phoneish() ? 8 : 10 }); // Royal Rumble 'Auto' cap: 8 in the ring on phones, 10 elsewhere
    // the referee (match setup → Referee, remembered in settings; tournaments / random matches use the remembered choice). Online and the attract loop: always the default (Tony S.), no easter eggs
    const refPick = opts.online || opts.attract ? 'default' : refChoice(setup.referee || settings().referee); const referee = refereeFor(refPick).id;
    this.m = new Match({ teams, ctrl: setup.ctrl, rules, arena, followLegal: true, referee, noEgg: !!(opts.online || opts.attract), managers: (setup.managers || []).map(id => (id && wrestler(id)) || null) });
    this.r.belt = setup.rules && setup.rules.title ? DB.titles.find(t => t.id === setup.rules.title) || null : null;
    this.r.setMatch(this.m); this.r.bcam.allowReplay = !opts.online && !opts.attract; this.r.replaySfx = (n, v) => sfx(n, v); // broadcast camera instant replays (render/broadcast-cam.js): never online / in the attract loop input.setKb2(setup.ctrl.flat().includes(1)); input.clearPressed();
    this.titleOutcome = null; this.entr = null;
    // tournament prize on the podium by the commentary desk (vacant-title tournaments: the belt; cup tournaments: the trophy)
    const tz = setup.tournament; this.r.present = null; this.r.podium = null;
    if (tz && tz.prize) { if (tz.prize.kind === 'belt') { const b = DB.titles.find(t => t.id === tz.prize.id); if (b) this.r.podium = { kind: 'belt', belt: b }; } else if (tz.prize.kind === 'trophy') { const tr = (DB.trophies || []).find(t => t.id === tz.prize.id); if (tr) this.r.podium = { kind: 'trophy', trophy: tr }; } }
    if (tz && this.m.item && this.m.item.kind === 'trophy' && this.r.podium && this.r.podium.kind === 'trophy') this.m.item.trophy = this.r.podium.trophy;
    // a title match names the title and who is defending it. Champions do NOT wear their belt in matches (owner 2026-12-29 04:26):
    // they carry/raise it in the entrance, it sits on the ringside podium while the match is on, and the winner collects it afterwards.
    const title = setup.rules && setup.rules.title ? DB.titles.find(t => t.id === setup.rules.title) : null; this.title = title || null; let champTeam = -1;
    for (const w of this.m.all) if (title && (title.holders || []).includes(w.d.id)) champTeam = w.team;
    // title on the line (any match type, venue or structure): the belt stands on the podium — except ladder matches, where it hangs above the ring
    if (title && !this.r.podium) this.r.podium = { kind: 'belt', belt: title };
    if (this.m.item) this.r.podium = null; // ladder: the prize hangs from the hook instead
    if (this.r.podium) { const pb = this.r.podium.belt; const pr = DB.promos.find(p => p.id === (pb ? pb.promo : (tz && tz.promo))); if (pr) { this.r.podium.logo = pr.logoUrl || ''; this.r.podium.color = pr.colors && pr.colors.podium || '#16181f'; } } // podium front: the promotion's logo
    this.r.refIntro = opts.attract ? null : 0; // the referee's name plate (Referee Tony S.) shows for a few seconds once the match starts
    if (!opts.attract) { stopMusic(); crowd(true, 0.3);
      if (show && !title) this.m.events.push({ type: 'banner', text: show.name.toUpperCase(), color: '#ffd23c' });
      if (title) this.m.events.push({ type: 'banner', text: title.name.toUpperCase(), color: '#ffd23c' });
      const st = settings(); if (st.entrances && setup.entrances !== false && !setup.noEntrance) { this.entr = new Entrance(this, { champTeam, belt: title, beltOf: id => (titlesOf(DB.titles, id)[0] || null), promoName: id => (DB.promos.find(p => p.id === id) || {}).name || '' }); this.entr.onDone = () => { stopMusic(); input.clearPressed(); }; } }
    return this.m;
  }
  humanCount() { return this.m ? this.m.all.filter(w => w.ctrl !== 'cpu').length : 0; }
  frame(dt) {
    const m = this.m; if (!m) return;
    if (this.entr && !this.entr.done) { const p0 = input.consume(0), p1 = input.consume(1); const any = o => Object.values(o.pressed || {}).some(Boolean);
      if (any(p0) || any(p1) || this.skipEntrance) { this.skipEntrance = false; this.entr.skip(); } else this.entr.update(Math.min(dt, 0.1) * (this.speed || 1)); this.r.draw(dt); return; }
    if (this.r.bcam.replaying && !this.skipping) { const p0 = input.consume(0), p1 = input.consume(1); if ([p0, p1].some(o => Object.values(o.pressed || {}).some(Boolean))) this.r.bcam.skipReplay(); this.r.draw(dt); return; } // finisher replay: play waits, any button skips
    if (this.skipping) { const t0 = performance.now(); while (m.phase === 'fight' && performance.now() - t0 < 30) { m.step([]); m.events.length = 0; } if (m.phase !== 'fight') { this.skipping = false; } this.r.draw(dt); return; }
    if (!this.paused) {
      this.acc += Math.min(dt, 0.1) * this.speed; let first = true; const p0 = input.consume(0), p1 = input.consume(1);
      if (!this.opts.attract && (p0.pressed.pause || p1.pressed.pause) && this.humanCount()) { this.onPause && this.onPause(); return; }
      while (this.acc >= DT) { this.acc -= DT; const ins = [first ? p0 : { dx: p0.dx, dy: p0.dy, held: p0.held, pressed: {} }, first ? p1 : { dx: p1.dx, dy: p1.dy, held: p1.held, pressed: {} }]; first = false; m.step(ins); this.events(); }
    }
    this.r.draw(dt);
    if (m.phase === 'end' && !this.presented) this.presentPrize();
    if (m.phase === 'end') { this.endT += dt; if (this.endT > (this.opts.attract ? 2.5 : this.r.present ? 6.5 : 3.2) && !this.ended) { this.ended = true; this.onEnd && this.onEnd(m); } } else this.ended = false;
  }
  events() { const m = this.m; const quiet = this.opts.attract;
    const who = quiet ? [] : [0, 1].filter(p => m.all.some(w => w.ctrl === p)); // rumble / phone vibration for the local players (input/feel.js)
    for (const e of m.events) { if (quiet) continue; feelEvent(e, who); if (e.type === 'sfx') { sfx(e.name, e.v ?? 1); if (e.name === 'kickout') this.kickPop(); } else if (e.type === 'crowd') sfx(e.kind); else if (e.type === 'count') { this.cnt = e.n; if (e.n === 2) sfx('nearfall'); } else if (e.type === 'rumble' && e.kind === 'tick' && e.sec <= 5) sfx('menu', 0.6); else if (e.type === 'rumble' && e.kind === 'entry') sfx('bells', 0.35); }
    if (!quiet) crowd(true, m.heat);
    // renderer consumes events too; keep them for this frame then clear in renderer.draw
    this.r.handleEvents(0); m.events.length = 0; }
  /** crowd reaction to a kick-out, sized by how close it was: a big pop at two (near-fall), a smaller one at one, a murmur off no count */
  kickPop() { const c = this.cnt || 0; this.cnt = 0; if (c >= 2) sfx('pop', 1.1); else if (c === 1) sfx('pop', 0.5); }
  /** after the bell the winner collects the prize from the podium and holds it aloft — tournament finals (belt / trophy) and every
   *  title match (whoever holds the title after the result: new champions, or champions who retained, even by DQ/count-out) */
  presentPrize() { this.presented = true; const tz = this.setup && this.setup.tournament, m = this.m; if (!m.result || m.result.winTeam < 0) return;
    const pd = this.r.podium;
    if (!(tz && tz.final)) { if (!pd || pd.kind !== 'belt' || !this.title || this.opts.attract) return;
      const t = this.title, r = m.result, ids = ti => m.teams[ti].map(w => w.d.id); const winners = newHolders(t, ids(r.winTeam), r.scorer, holderCount(t));
      const losers = m.teams.flatMap((tm, ti) => ti === r.winTeam ? [] : ids(ti)); let after = winners;
      try { after = applyTitleResult(t, { winners, losers, method: r.method, draw: false }).title.holders || winners; } catch (e) { after = winners; }
      const takers = m.all.filter(w => after.includes(w.d.id)); const got = takers.length ? takers : m.teams[r.winTeam];
      this.r.present = Object.assign({ ids: got.map(w => w.d.id) }, pd); for (const w of got) { w.aloft = true; if (!['down', 'pinned', 'subD'].includes(w.state)) w.setState('celebrate'); } return; }
    const ids = m.teams[m.result.winTeam].map(w => w.d.id); const label = tz.name ? tz.name.toUpperCase() : 'TOURNAMENT';
    if (pd) { this.r.present = Object.assign({ ids }, pd); for (const w of m.teams[m.result.winTeam]) { w.aloft = true; if (!['down', 'pinned', 'subD'].includes(w.state)) w.setState('celebrate'); } }
    m.events.push({ type: 'banner', text: tz.purpose === 'contender' ? 'NEW #1 CONTENDER!' : pd && pd.kind === 'belt' ? 'AND NEW ' + (pd.belt.name || 'CHAMPION').toUpperCase() + '!' : 'WINNER OF THE ' + label + '!', color: '#ffd23c', low: true, hold: 3 }); }
  skip() { if (this.entr && !this.entr.done) this.entr.skip(); this.skipping = true; this.paused = false; }
  inEntrance() { return !!(this.entr && !this.entr.done); }
  stop() { this.m = null; crowd(false); }
}
