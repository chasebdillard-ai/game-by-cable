// WrestleWorld 2027 — a GAME by Cable original. Entry point: boot, main loop, routing between menus and matches.
import { loadAll, DB, DLC, rebuild as rebuildDB, lockedWrestler, lockedArena, lockedTitle, settings, setTitleState, recordMatch, contenderFor, setContender } from './data/store.js';
import { applyTitleResult, localDate, holderCount, newHolders, titleRules } from './data/titles.js';
import { RULE_TYPES } from './data/data.js';
const RULE_NAME = t => (RULE_TYPES.find(x => x[0] === t) || [, 'Match'])[1];
import { Renderer, fitCanvas } from './render/render.js';
import { crispMode } from './render/crisp.js';
import { Play } from './modes/play.js';
import * as ui from './modes/ui.js';
import * as menus from './modes/menus.js';
import { bindUniverse } from './modes/universe.js';
import { bindOnline } from './modes/online.js';
import { bindTournament, recordTournamentMatch, TournamentHub, Bracket } from './modes/tournament.js';
import * as input from './input/input.js';
import { mountTouch, showTouch, isTouch, applyCfg as touchApply, releaseAll as touchRelease } from './input/touch.js';
import { initAudio, settings as aset, applyVolumes, stopMusic, playTheme, crowd } from './audio/audio.js';
import { defaultRules } from './data/data.js';
import { pick } from './engine/util.js';
import * as COM from './data/community.js';
import * as ACCT from './data/accounts.js';
import { gate as accountGate, reauth } from './modes/account-ui.js';

const game = {
  r: null, play: null, mode: 'menu',
  async boot() {
    // Accounts (owner 2026-12-30): sign in before anything reads the save — the save then lives in this account's copy on the device and
    // follows the account to every device (src/data/accounts.js; flag src/accounts.json). Local-only when the flag is off.
    // gamepad / keyboard work on the sign-in screens too (the main loop only starts after them): d-pad moves, A types via the on-screen keyboard
    const preLoop = setInterval(() => { try { input.poll(1 / 60); for (const e of input.drainMenu()) ui.handleMenu(e); } catch (e) { } }, 16);
    this.account = await accountGate({ toast: (t, ms) => ui.toast(t, ms) }).catch(e => { console.warn('accounts', e); return { off: true }; });
    ACCT.setHooks({ applied: what => this.cloudApplied(what), signedOut: () => { if (!this.reauthing) { this.reauthing = true; ui.toast('Signed out — sign in again to keep backing up your progress', 3200); reauth().finally(() => { this.reauthing = false; }); } } });
    clearInterval(preLoop); input.loadCfg(); await Promise.all([loadAll('./data/packs/'), DLC.loadStoreConfig('./store.json'), COM.loadConfig('./community.json')]); COM.checkGone().then(n => { if (n) ui.toast(n + ' downloaded community item' + (n > 1 ? 's were' : ' was') + ' removed by moderation', 3500); }).catch(() => {}); /* Community Creations (flag: community.json) */ DLC.recheck().then(ch => { if (ch) rebuildDB(); }); // paid DLC: store switch + re-check online codes (refund = locked again) import('./render/belt.js').then(B => setTimeout(() => B.preloadBelts(DB.titles), 1500)); import('./render/trophy.js').then(T => setTimeout(() => T.preloadTrophies(DB.trophies), 1600)); // belt photo cut-outs, after first paint
    const canvas = document.getElementById('game'), hud = document.getElementById('hud');
    this.r = new Renderer(canvas, hud); this.play = new Play(this.r); menus.bind(this); bindTournament(this); bindUniverse(this); bindOnline(this); mountTouch(); this.applySettings(settings());
    const view = document.getElementById('view');
    // integer pixel scaling: canvas = device pixels / n (see fitCanvas); HUD canvas covers the same box at full device resolution
    // Graphics (Options → Graphics, 2027-01-02): auto = HD on big screens (≥ 1600 device px wide: TVs, PCs, tablets; never phones) unless this device already
    // showed it can't hold ~40 fps in HD (remembered in ww27.gfxLow; watchGfx below), phones stay at classic resolution; every mode but
    // 'classic' gets the arena light + depth pass. classic = exactly the old look.
    const fit = () => { const r = view.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; const gs = (this.settings && this.settings.gfx) || 'auto';
      const phone = Math.min(innerWidth, innerHeight) < 600 && !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); const hd = gs === 'hd' || (gs === 'auto' && !phone && r.width * dpr >= 1600 && !this.gfxLow()); crispMode.soft = hd; this.gfxHD = hd; this.r.opts.hdHeads = this.facesOn(); this.r.setLight(gs !== 'classic'); this.gfxHD = hd; const f = fitCanvas(r.width, r.height, dpr, hd);
      for (const c of [canvas, hud]) Object.assign(c.style, { width: f.cssW + 'px', height: f.cssH + 'px', left: ((r.width - f.cssW) / 2) + 'px', top: ((r.height - f.cssH) / 2) + 'px' });
      hud.width = f.pw * f.n; hud.height = f.ph * f.n; this.r.resize(f.pw, f.ph); this.pxScale = f.n; };
    fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 120)); this.fit = fit;
    this.play.onEnd = m => this.onMatchEnd(m); this.play.onPause = () => this.pause();
    input.setPadListener((k, gp) => { ui.toast(`🎮 ${k === 'connected' ? 'Controller connected' : 'Controller disconnected'}: ${input.padType(gp) === 'ps' ? 'PlayStation' : 'Xbox'} buttons · ${gp.id.replace(/\s*\(.*$/, '').slice(0, 28)}`); if (k === 'connected') input.setSource('pad', gp); ui.refreshFoot(); });
    input.onSource(() => { ui.refreshFoot(); const p = document.querySelector('.title .press'); if (p) p.textContent = menus.pressText(); });
    window.addEventListener('pointerdown', () => initAudio(), { once: true }); window.addEventListener('keydown', () => initAudio(), { once: true });
    this.attract(); ui.show(menus.Title);
    let last = performance.now(); const loop = t => { const dt = Math.min(0.1, (t - last) / 1000); last = t; this.tick(dt); this.watchGfx(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    // menu screens answer the pad/keys between frames too (input.js samples pads every 8 ms): on a TV browser the HD canvas behind a menu can run
    // at 5–10 fps, and menus that only moved on a frame lagged, so presses landed late and the d-pad overshot. Matches still read input per frame.
    setInterval(() => { if (this.mode === 'match' || this.mode === 'online' || !input.menuEvents.length) return; for (const e of input.drainMenu()) ui.handleMenu(e); }, 16);
    window.WW = this; // handy for tests and console debugging
    this.watchReleases();
  },
  // pre-ordered paid packs (owner 2026-12-30: buy before release, unlocks on release day): when a pre-ordered pack's release time passes while the game
  // is open, rebuild the lists so it becomes playable without a reload (checked once a minute; device clock, like the rest of the DLC)
  watchReleases() { const due = () => DLC.pendingReleases(); let wait = due(); if (!wait.length) return;
    const t = setInterval(() => { const now = Date.now(); const out = wait.filter(x => now >= x.at); if (!out.length) return; rebuildDB(); for (const x of out) ui.toast('🔓 ' + DLC.PACKS[x.id].name + ' is out — your pre-order is unlocked!', 3600); if (!['match', 'online', 'paused'].includes(this.mode)) try { ui.refresh(); } catch (e) { } wait = due(); if (!wait.length) clearInterval(t); }, 60000); },
  // a newer copy of the save came from the cloud (another device) or the account's DLC changed: rebuild the lists now, or after the match
  cloudApplied(what) { const run = () => { this.cloudPending = false; input.loadCfg(); rebuildDB(); this.applySettings(settings()); if (!['match', 'online', 'paused'].includes(this.mode)) try { ui.refresh(); } catch (e) { } };
    if (['match', 'online', 'paused'].includes(this.mode)) { if (!this.cloudPending) { this.cloudPending = true; const t = setInterval(() => { if (!['match', 'online', 'paused'].includes(this.mode)) { clearInterval(t); run(); } }, 1000); } return; }
    if (this.r) run(); },
  /** Options → Faces (HD faces, render/hd-heads.js): Auto = on wherever HD graphics runs (TVs/PCs, inside HD's fps watchdog), phones keep
   *  pixel faces unless set to HD (their frame budget stays as it was); HD = always; Classic = never */
  facesOn() { const f = (this.settings && this.settings.faces) || 'auto'; return f === 'hd' || (f === 'auto' && !!this.gfxHD); },
  gfxLow() { try { return localStorage.getItem('ww27.gfxLow') === '1'; } catch (e) { return false; } },
  /** auto graphics: during matches, if HD averages under ~40 fps for 3 s, drop this device to classic resolution for good (Options → Graphics HD forces it back) */
  watchGfx(dt) { if (!this.gfxHD || ((this.settings && this.settings.gfx) || 'auto') !== 'auto' || this.mode !== 'match' || !(dt > 0)) { this.gfxAcc = null; return; }
    const a = this.gfxAcc || (this.gfxAcc = { t: 0, n: 0, skip: 60 }); if (a.skip > 0) { a.skip--; return; } a.t += dt; a.n++;
    if (a.t >= 3) { const fps = a.n / a.t; this.gfxAcc = null; if (fps < 40) { try { localStorage.setItem('ww27.gfxLow', '1'); } catch (e) { } this.fit && this.fit(); } } },
  applySettings(s) { const prevG = this.settings && this.settings.gfx; this.settings = s; if (this.fit && prevG !== undefined && prevG !== s.gfx) { if (s.gfx === 'hd') try { localStorage.removeItem('ww27.gfxLow'); } catch (e) { } this.fit(); } this.r.opts.bars = s.bars; this.r.opts.hdHeads = this.facesOn(); this.r.opts.tags = s.tags || 'name'; this.r.bcam.on = s.camera !== 'fixed'; this.r.bcam.replays = s.replays !== false; aset.sfx = s.sfx; aset.music = s.music; aset.crowd = s.crowd; applyVolumes(); touchApply({ size: s.touchSize || 'm', opacity: s.touchOpacity ?? 0.8, haptics: s.haptics !== false }); input.feel.rumble = s.rumble !== false; },
  attract() { const ws = DB.wrestlers; if (ws.length < 2) return; const a = pick(ws), b = pick(ws.filter(x => x !== a)); const r = defaultRules(); this.play.start({ teams: [[a.id], [b.id]], ctrl: [['cpu'], ['cpu']], rules: r, arenaId: (DB.arenas.find(x => x.promo === a.promo) || DB.arenas[0]).id }, { attract: true }); this.mode = 'attract'; this.play.onEnd = () => this.attract(); },
  tick(dt) {
    input.poll(dt); const evs = input.drainMenu();
    if (this.mode === 'online') { if (this.net) this.net.frame(dt, evs); else this.r.draw(dt); return; } // online match (modes/online.js NetMatch)
    if (this.mode === 'match') { for (const e of evs) if (e.a === 'start' && this.play.humanCount() === 0) this.pause(); this.play.frame(dt); return; }
    if (this.mode === 'paused') { for (const e of evs) ui.handleMenu(e); this.r.draw(0); return; }
    for (const e of evs) ui.handleMenu(e);
    if (this.mode === 'attract') this.play.frame(dt); else if (this.play.m) this.r.draw(dt);
  },
  startMatch(setup) {
    // safety net for paid DLC: a locked One More Run legend never enters a match (pickers / random / tournaments already leave them out)
    { const L = [...(setup.teams || []).flat(), ...(setup.managers || [])].filter(Boolean).map(lockedWrestler).filter(Boolean); if (L.length) { ui.toast('🔒 ' + L.map(w => w.name).join(', ') + ': ' + [...new Set(L.map(w => (DLC.PACKS[w.home || w.promo] || DLC.PACKS.omr).name))].join(' / ') + ' DLC'); return false; } }
    // Total Nonstop Pack (free DLC): its ring and belts are not usable until GET IT FREE on the DLC screen
    { const la = setup.arenaId && lockedArena(setup.arenaId), lt = setup.rules && setup.rules.title && lockedTitle(setup.rules.title); if (la || lt) { ui.toast('🔒 ' + (la || lt).name + ': ' + (DLC.PACKS[(la || lt).promo] || {}).name + ' (free DLC) — unlock it on the DLC screen'); return false; } }
    initAudio(); stopMusic(); this.play.onEnd = m => this.onMatchEnd(m); this.play.start(setup); this.mode = 'match'; ui.root().innerHTML = '';
    const humans = setup.ctrl.flat().some(c => c !== 'cpu'); const st = this.settings; showTouch(humans && (st.touch === 'on' || (st.touch === 'auto' && isTouch())));
    if (!humans) ui.toast(isTouch() ? 'CPU vs CPU — tap ❚❚ (top left) or the ring for speed, pause & quit' : 'CPU vs CPU — press Start / Esc / tap for speed & pause', 2600);
  },
  // title match bookkeeping (any match type): champions retain or a new reign starts; then every participant's W/L record.
  // Both go through the save file (data/save.js) so they persist and will sync with cloud saves.
  recordTitle(m) { const t = this.play.title; this.play.titleOutcome = null; if (!t || !m.result) return null; const r = m.result; const ids = ti => m.teams[ti].map(w => w.d.id);
    const n = holderCount(t); const winTeam = r.winTeam >= 0 ? ids(r.winTeam) : []; const winners = winTeam.length ? newHolders(t, winTeam, r.scorer, n) : [];
    const losers = r.winTeam >= 0 ? m.teams.flatMap((tm, ti) => ti === r.winTeam ? [] : ids(ti)) : m.all.map(w => w.d.id);
    const names = Object.fromEntries(m.all.map(w => [w.d.id, w.name])); const old = (t.holders || []).slice();
    const out = applyTitleResult(t, { winners, losers, method: r.method, names, draw: r.winTeam < 0, date: localDate(), event: (this.play.setup && this.play.setup.event) || RULE_NAME(r.type) });
    setTitleState(t.id, out.title.holders, out.title.history); const cn = contenderFor(t.id); if (cn && cn.ids.some(id => m.all.some(w => w.d.id === id))) setContender(t.id, null); /* the #1 contender got the title shot */ this.play.titleOutcome = Object.assign({ belt: DB.titles.find(x => x.id === t.id) || t, rules: titleRules(r.type, { sides: m.teams.length }) }, out);
    return out.outcome === 'new' || out.outcome === 'vacant-filled' ? { titleId: t.id, titleName: t.name, newHolders: out.title.holders, oldHolders: old } : null; },
  recordResult(m, titleChange) { const r = m.result; if (!r || this.play.opts.attract) return; recordMatch({ date: localDate(), type: r.type, method: r.method, title: this.play.title ? this.play.title.name : null, teams: m.teams.map(tm => tm.map(w => w.d.id)), names: Object.fromEntries(m.all.map(w => [w.d.id, w.name])), winTeam: r.winTeam, titleChange }); },
  pause() { if (this.mode !== 'match') return; this.mode = 'paused'; showTouch(false); touchRelease(); ui.show(menus.Pause(this.play)); },
  resume() { ui.root().innerHTML = ''; this.mode = 'match'; const humans = this.play.humanCount(); const st = this.settings; showTouch(humans && (st.touch === 'on' || (st.touch === 'auto' && isTouch()))); input.clearPressed(); },
  toTournaments() { ui.show(menus.ModeSelect); ui.show(TournamentHub, true); },
  toBracket(id) { this.quit(); ui.show(menus.ModeSelect); ui.show(TournamentHub, true); ui.show(Bracket(id), true); },
  onMatchEnd(m) { const tc = this.recordTitle(m); this.recordResult(m, tc); this.play.tourney = this.play.setup && this.play.setup.tournament && !this.play.opts.attract ? recordTournamentMatch(this.play.setup, m) : null; this.mode = 'results'; showTouch(false); crowd(false); playTheme('Final Bell'); ui.show(menus.Results(this.play)); },
  quit() { showTouch(false); crowd(false); this.attract(); ui.show(menus.ModeSelect); playTheme('Arcade Hero'); },
};
// Esc / tap on the canvas pauses a CPU-only match
document.addEventListener('keydown', e => { if (game.mode === 'match' && game.play.inEntrance()) { game.play.skipEntrance = true; return; } if (e.code === 'Escape' && game.mode === 'match' && game.play.humanCount() === 0) game.pause(); });
document.addEventListener('pointerdown', e => { if (game.mode === 'match' && game.play.inEntrance()) { game.play.skipEntrance = true; return; }
  // ladder mini-game on touch: tapping anywhere on the ring view counts as a grab press for P1
  if (game.mode === 'match' && game.play.m && !e.target.closest('#touch') && game.play.m.all.some(w => w.ctrl === 0 && (w.state === 'grab' || w.state === 'hang' || (w.state === 'onLadder' && w.lad)))) { input.setTouchBtn('use', true); setTimeout(() => input.setTouchBtn('use', false), 70); return; } if (game.mode === 'match' && game.play.humanCount() === 0 && !e.target.closest('#touch')) game.pause(); });
// Phone / browser back gesture: one screen back instead of leaving the page. A guard history entry is kept armed; each
// popstate goes back one step (match → pause menu, pause → resume, menus → previous screen) and re-arms. On the title
// screen (nothing to go back to) the gesture is let through so the page can be left normally.
history.replaceState({ ww: 'base' }, ''); history.pushState({ ww: 'guard' }, '');
window.addEventListener('popstate', () => {
  if (game.mode === 'online') { if (game.net) game.net.openMenu(); }
  else if (game.mode === 'match') { if (game.play.inEntrance()) game.play.skipEntrance = true; else game.pause(); }
  else if (ui.canGoBack()) ui.goBack();
  else { history.back(); return; }
  history.pushState({ ww: 'guard' }, ''); });
// In-match pause button (touch devices, every match incl. CPU vs CPU): opens Pause → Resume / Quit to menu
{ const b = document.createElement('button'); b.id = 'mpause'; b.setAttribute('aria-label', 'Pause'); b.textContent = '❚❚'; document.body.append(b);
  b.addEventListener('pointerdown', e => { e.stopPropagation(); }); b.addEventListener('click', e => { e.stopPropagation(); if (game.mode === 'match') game.pause(); else if (game.mode === 'online' && game.net) game.net.openMenu(); });
  const tick = () => { document.body.classList.toggle('in-match', ((game.mode === 'match' && !(game.play && game.play.inEntrance && game.play.inEntrance())) || (game.mode === 'online' && game.net && !game.net.menuOpen)) && isTouch()); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
game.boot();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
