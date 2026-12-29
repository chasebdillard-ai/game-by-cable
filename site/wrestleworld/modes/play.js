// Match controller: fixed-step simulation, rendering, audio events, pause / watch-mode speed / skip.
import { Match, DT } from '../engine/match.js';
import { DB, wrestler } from '../data/store.js';
import { normArena } from '../data/data.js';
import * as input from '../input/input.js';
import { sfx, crowd, stopMusic } from '../audio/audio.js';
import { Entrance } from './entrance.js';
import { settings } from '../data/store.js';
import { titlesOf } from '../data/titles.js';
export class Play {
  constructor(renderer) { this.r = renderer; this.m = null; this.speed = 1; this.paused = false; this.acc = 0; this.skipping = false; }
  start(setup, opts = {}) {
    const teams = setup.teams.map(t => t.map(id => wrestler(id)).filter(Boolean));
    const arena = normArena(DB.arenas.find(a => a.id === setup.arenaId) || DB.arenas[0]);
    this.setup = setup; this.opts = opts; this.speed = 1; this.paused = false; this.acc = 0; this.endT = 0; this.skipping = false;
    this.m = new Match({ teams, ctrl: setup.ctrl, rules: setup.rules, arena, followLegal: true });
    this.r.belt = setup.rules && setup.rules.title ? DB.titles.find(t => t.id === setup.rules.title) || null : null;
    this.r.setMatch(this.m); input.setKb2(setup.ctrl.flat().includes(1)); input.clearPressed();
    this.titleOutcome = null; this.entr = null;
    // champions wear their belt; a title match names the title and who is defending it
    const title = setup.rules && setup.rules.title ? DB.titles.find(t => t.id === setup.rules.title) : null; this.title = title || null; let champTeam = -1;
    for (const w of this.m.all) { const held = titlesOf(DB.titles, w.d.id)[0]; if (held) w.beltShow = { strap: held.strap, plate: (held.plate && held.plate.color) || '#e7c14a' }; if (title && (title.holders || []).includes(w.d.id)) champTeam = w.team; }
    if (!opts.attract) { stopMusic(); crowd(true, 0.3);
      if (title) this.m.events.push({ type: 'banner', text: title.name.toUpperCase(), color: '#ffd23c' });
      const st = settings(); if (st.entrances && setup.entrances !== false && !setup.noEntrance) { this.entr = new Entrance(this, { champTeam, belt: title, promoName: id => (DB.promos.find(p => p.id === id) || {}).name || '' }); this.entr.onDone = () => { stopMusic(); input.clearPressed(); }; } }
    return this.m;
  }
  humanCount() { return this.m ? this.m.all.filter(w => w.ctrl !== 'cpu').length : 0; }
  frame(dt) {
    const m = this.m; if (!m) return;
    if (this.entr && !this.entr.done) { const p0 = input.consume(0), p1 = input.consume(1); const any = o => Object.values(o.pressed || {}).some(Boolean);
      if (any(p0) || any(p1) || this.skipEntrance) { this.skipEntrance = false; this.entr.skip(); } else this.entr.update(Math.min(dt, 0.1) * (this.speed || 1)); this.r.draw(dt); return; }
    if (this.skipping) { const t0 = performance.now(); while (m.phase === 'fight' && performance.now() - t0 < 30) { m.step([]); m.events.length = 0; } if (m.phase !== 'fight') { this.skipping = false; } this.r.draw(dt); return; }
    if (!this.paused) {
      this.acc += Math.min(dt, 0.1) * this.speed; let first = true; const p0 = input.consume(0), p1 = input.consume(1);
      if (!this.opts.attract && (p0.pressed.pause || p1.pressed.pause) && this.humanCount()) { this.onPause && this.onPause(); return; }
      while (this.acc >= DT) { this.acc -= DT; const ins = [first ? p0 : { dx: p0.dx, dy: p0.dy, held: p0.held, pressed: {} }, first ? p1 : { dx: p1.dx, dy: p1.dy, held: p1.held, pressed: {} }]; first = false; m.step(ins); this.events(); }
    }
    this.r.draw(dt);
    if (m.phase === 'end') { this.endT += dt; if (this.endT > (this.opts.attract ? 2.5 : 3.2) && !this.ended) { this.ended = true; this.onEnd && this.onEnd(m); } } else this.ended = false;
  }
  events() { const m = this.m; const quiet = this.opts.attract;
    for (const e of m.events) { if (quiet) continue; if (e.type === 'sfx') sfx(e.name, e.v ?? 1); else if (e.type === 'crowd') sfx(e.kind); }
    if (!quiet) crowd(true, m.heat);
    // renderer consumes events too; keep them for this frame then clear in renderer.draw
    this.r.handleEvents(0); m.events.length = 0; }
  skip() { if (this.entr && !this.entr.done) this.entr.skip(); this.skipping = true; this.paused = false; }
  inEntrance() { return !!(this.entr && !this.entr.done); }
  stop() { this.m = null; crowd(false); }
}
