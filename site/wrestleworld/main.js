// WrestleWorld 2027 — a GAME by Cable original. Entry point: boot, main loop, routing between menus and matches.
import { loadAll, DB, settings, setTitleState } from './data/store.js';
import { applyTitleResult, localDate } from './data/titles.js';
import { Renderer, fitCanvas } from './render/render.js';
import { Play } from './modes/play.js';
import * as ui from './modes/ui.js';
import * as menus from './modes/menus.js';
import * as input from './input/input.js';
import { mountTouch, showTouch, isTouch } from './input/touch.js';
import { initAudio, settings as aset, applyVolumes, stopMusic, playTheme, crowd } from './audio/audio.js';
import { defaultRules } from './data/data.js';
import { pick } from './engine/util.js';

const game = {
  r: null, play: null, mode: 'menu',
  async boot() {
    input.loadCfg(); await loadAll('./data/packs/');
    const canvas = document.getElementById('game'), hud = document.getElementById('hud');
    this.r = new Renderer(canvas, hud); this.play = new Play(this.r); menus.bind(this); mountTouch(); this.applySettings(settings());
    const view = document.getElementById('view');
    // integer pixel scaling: canvas = device pixels / n (see fitCanvas); HUD canvas covers the same box at full device resolution
    const fit = () => { const r = view.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; const f = fitCanvas(r.width, r.height, dpr);
      for (const c of [canvas, hud]) Object.assign(c.style, { width: f.cssW + 'px', height: f.cssH + 'px', left: ((r.width - f.cssW) / 2) + 'px', top: ((r.height - f.cssH) / 2) + 'px' });
      hud.width = f.pw * f.n; hud.height = f.ph * f.n; this.r.resize(f.pw, f.ph); this.pxScale = f.n; };
    fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 120)); this.fit = fit;
    this.play.onEnd = m => this.onMatchEnd(m); this.play.onPause = () => this.pause();
    input.setPadListener((k, gp) => ui.toast(`Gamepad ${k}: ${gp.id.slice(0, 32)}`));
    window.addEventListener('pointerdown', () => initAudio(), { once: true }); window.addEventListener('keydown', () => initAudio(), { once: true });
    this.attract(); ui.show(menus.Title);
    let last = performance.now(); const loop = t => { const dt = Math.min(0.1, (t - last) / 1000); last = t; this.tick(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    window.WW = this; // handy for tests and console debugging
  },
  applySettings(s) { this.settings = s; this.r.opts.bars = s.bars; this.r.opts.tags = s.tags || 'name'; aset.sfx = s.sfx; aset.music = s.music; aset.crowd = s.crowd; applyVolumes(); },
  attract() { const ws = DB.wrestlers; if (ws.length < 2) return; const a = pick(ws), b = pick(ws.filter(x => x !== a)); const r = defaultRules(); r.timeLimit = 10; this.play.start({ teams: [[a.id], [b.id]], ctrl: [['cpu'], ['cpu']], rules: r, arenaId: (DB.arenas.find(x => x.promo === a.promo) || DB.arenas[0]).id }, { attract: true }); this.mode = 'attract'; this.play.onEnd = () => this.attract(); },
  tick(dt) {
    input.poll(dt); const evs = input.drainMenu();
    if (this.mode === 'match') { for (const e of evs) if (e.a === 'start' && this.play.humanCount() === 0) this.pause(); this.play.frame(dt); return; }
    if (this.mode === 'paused') { for (const e of evs) ui.handleMenu(e); this.r.draw(0); return; }
    for (const e of evs) ui.handleMenu(e);
    if (this.mode === 'attract') this.play.frame(dt); else if (this.play.m) this.r.draw(dt);
  },
  startMatch(setup) {
    initAudio(); stopMusic(); this.play.onEnd = m => this.onMatchEnd(m); this.play.start(setup); this.mode = 'match'; ui.root().innerHTML = '';
    const humans = setup.ctrl.flat().some(c => c !== 'cpu'); const st = this.settings; showTouch(humans && (st.touch === 'on' || (st.touch === 'auto' && isTouch())));
    if (!humans) ui.toast('CPU vs CPU — press Start / Esc / tap for speed & pause', 2600);
  },
  // title match bookkeeping: champions retain or a new reign starts (lineage kept in localStorage)
  recordTitle(m) { const t = this.play.title; this.play.titleOutcome = null; if (!t || !m.result) return; const r = m.result; const ids = ti => m.teams[ti].map(w => w.d.id);
    const winners = r.winTeam >= 0 ? ids(r.winTeam) : [], losers = r.winTeam >= 0 ? m.teams.flatMap((tm, ti) => ti === r.winTeam ? [] : ids(ti)) : m.all.map(w => w.d.id);
    const names = Object.fromEntries(m.all.map(w => [w.d.id, w.name])); const out = applyTitleResult(t, { winners, losers, method: r.method, names, draw: r.winTeam < 0, date: localDate() });
    setTitleState(t.id, out.title.holders, out.title.history); this.play.titleOutcome = Object.assign({ belt: DB.titles.find(x => x.id === t.id) || t }, out); },
  pause() { if (this.mode !== 'match') return; this.mode = 'paused'; showTouch(false); ui.show(menus.Pause(this.play)); },
  resume() { ui.root().innerHTML = ''; this.mode = 'match'; const humans = this.play.humanCount(); const st = this.settings; showTouch(humans && (st.touch === 'on' || (st.touch === 'auto' && isTouch()))); input.clearPressed(); },
  onMatchEnd(m) { this.recordTitle(m); this.mode = 'results'; showTouch(false); crowd(false); playTheme('Final Bell'); ui.show(menus.Results(this.play)); },
  quit() { showTouch(false); crowd(false); this.attract(); ui.show(menus.ModeSelect); playTheme('Arcade Hero'); },
};
// Esc / tap on the canvas pauses a CPU-only match
document.addEventListener('keydown', e => { if (game.mode === 'match' && game.play.inEntrance()) { game.play.skipEntrance = true; return; } if (e.code === 'Escape' && game.mode === 'match' && game.play.humanCount() === 0) game.pause(); });
document.addEventListener('pointerdown', e => { if (game.mode === 'match' && game.play.inEntrance()) { game.play.skipEntrance = true; return; } if (game.mode === 'match' && game.play.humanCount() === 0 && !e.target.closest('#touch')) game.pause(); });
game.boot();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
