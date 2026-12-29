// Match controller: fixed-step simulation, rendering, audio events, pause / watch-mode speed / skip.
import { Match, DT } from '../engine/match.js';
import { DB, wrestler } from '../data/store.js';
import { normArena } from '../data/data.js';
import * as input from '../input/input.js';
import { sfx, crowd, stopMusic } from '../audio/audio.js';
export class Play {
  constructor(renderer) { this.r = renderer; this.m = null; this.speed = 1; this.paused = false; this.acc = 0; this.skipping = false; }
  start(setup, opts = {}) {
    const teams = setup.teams.map(t => t.map(id => wrestler(id)).filter(Boolean));
    const arena = normArena(DB.arenas.find(a => a.id === setup.arenaId) || DB.arenas[0]);
    this.setup = setup; this.opts = opts; this.speed = 1; this.paused = false; this.acc = 0; this.endT = 0; this.skipping = false;
    this.m = new Match({ teams, ctrl: setup.ctrl, rules: setup.rules, arena, followLegal: true });
    this.r.setMatch(this.m); input.setKb2(setup.ctrl.flat().includes(1)); input.clearPressed();
    if (!opts.attract) { stopMusic(); crowd(true, 0.3); }
    return this.m;
  }
  humanCount() { return this.m ? this.m.all.filter(w => w.ctrl !== 'cpu').length : 0; }
  frame(dt) {
    const m = this.m; if (!m) return;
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
  skip() { this.skipping = true; this.paused = false; }
  stop() { this.m = null; crowd(false); }
}
