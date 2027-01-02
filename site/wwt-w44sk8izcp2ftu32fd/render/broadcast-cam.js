// Broadcast camera + finisher instant replay (enhancement sprint #6, owner 2027-01-02: "slightly upgraded", 2.5D only).
//
// The game world is still drawn exactly as before: one pixel canvas at a fixed scale (sprite/crisp caches keyed by that scale keep
// hitting). The camera's zoom and its slow hard-cam drift are applied to the FINISHED frame as a CSS transform on the game canvas
// (GPU compositor, zero canvas cost — phone frame cost unchanged), snapped to whole device pixels. Everything the HUD canvas draws
// at a world position (HD faces, name tags, popups, meters, podium belts) goes through the same mapping (Renderer.vx/vy), so it stays
// glued to the zoomed picture, while the HUD itself (names, clock, banners) never zooms.
//
// Director (live): slow push-in on lock-ups, grapples, pins and submissions; back out for dives, climbs and fights on the floor;
// a quick punch-in on a finisher; always capped so every legal man stays in shot. Options → Camera: Broadcast / Fixed (classic).
// Instant replay: the last ~3 s of wrestler/referee render state is kept in a ring buffer (a few small objects per frame); when a
// finisher lands (engine event 'finisher'), play stops for a ~3.5 s slow-motion replay from a tighter framing on the impact point,
// with the impact's thud, shake and canvas dip re-fired on the replayed impact frame. Any button skips it. Options → Replays.
// Never online (the guest renders the host's snapshots) and never while skipping.
const WKEYS = ['x', 'y', 'z', 'bz', 'face', 'dir', 'state', 'fired', 'special', 'flashT', 'blood', 'hidden', 'out', 'legal', 'held', 'downFace', 'beltCarry', 'robeOff', 'tacks', 'bumpT', 'bumpA'];
const RKEYS = ['x', 'y', 'z', 'face', 'hidden', 'pose', 'say', 'sayT'];
const NUM = new Set(['x', 'y', 'z', 'bz', 'dir']); // area / surf are getters (from x, y)
const KEEP_S = 3.4, RP_SPEED = 0.42, RP_GAP = 9;
const smooth = (a, b, dt, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
const lerpPose = (A, B, k) => { if (!B || k <= 0) return A; const o = {}; for (const key in A) { const a = A[key], b = B[key]; o[key] = typeof a === 'number' && typeof b === 'number' && Math.abs(b - a) < 90 ? a + (b - a) * k : a; } return o; };

export class BroadcastCam {
  constructor(r) { this.r = r; this.on = true; this.replays = true; this.allowReplay = false; this.reset(); }
  reset() { if (this.r.c && this.r.c.style) { this.r.c.style.transform = ''; } this._zq = null; this.z = 1; this.F = null; this.D = { x: 0, y: 0 }; this.t = 0; this.M = { z: 1, tx: 0, ty: 0 }; this.css = ''; this.buf = []; this.pend = []; this.rp = null; this.rpAt = 0; this.rpEv = null; this.lastRp = -99; this.rpOn = false; }
  get replaying() { return !!this.rp; }
  /** engine events seen live (render.js handleEvents): kept with the next recorded frame so a replay re-fires them */
  event(e) { if (this.rp) return; if (e.type === 'finisher') { const m = this.r.m; if (this.allowReplay && this.replays && m && m.time - this.lastRp > RP_GAP && !this.rpEv) { this.rpEv = e; this.rpAt = m.time + (e.dive ? 0.55 : 0.3); } return; }
    if (e.type === 'ring' || e.type === 'shake' || e.type === 'dust' || (e.type === 'sfx' && /canvas|floor|bigslam|hit|table|chop/.test(e.name || ''))) this.pend.push(e); }
  /** after a live frame was drawn: remember it */
  record(m) { if (!this.allowReplay || !this.replays || m.phase !== 'fight') { this.buf.length = 0; this.pend.length = 0; return; }
    const ws = m.all.map(w => { if (!(w.legal || m.tornado) && !w.pair && w.state !== 'pairA' && w.state !== 'pairD') return null; /* only the men in the action (tag partners on the apron stay live) */ const o = {}; for (const k of WKEYS) o[k] = w[k]; o.pose = Object.assign({}, w._dp || w.pose); return o; });
    const rs = (m.refs || [m.ref]).map(rf => { const o = {}; for (const k of RKEYS) o[k] = rf[k]; o.pose = Object.assign({}, rf.pose); return o; });
    this.buf.push({ t: m.time, ws, rs, ev: this.pend.length ? this.pend.splice(0) : null }); while (this.buf.length && m.time - this.buf[0].t > KEEP_S) this.buf.shift();
    if (this.rpEv && m.time >= this.rpAt) this.startReplay(m); }
  startReplay(m) { const e = this.rpEv; this.rpEv = null; const t0 = e.t0 - 0.2; const frames = this.buf.filter(f => f.t >= t0); if (frames.length < 30) return;
    this.rp = { frames, i: 0, e, T: 0, t0: m.time }; this.lastRp = m.time; this.r.sparks = []; }
  skipReplay() { if (this.rp) this.rp.i = this.rp.frames.length; }
  /** before drawing a replay frame: put the recorded state on the real objects (restored right after the frame by unapply) */
  apply(dt) { const R = this.rp, m = this.r.m; R.T += dt; const prev = Math.floor(R.i); R.i += dt * 60 * RP_SPEED * (R.T < 0.4 ? 1.6 : 1);
    if (R.i >= R.frames.length - 1) { this.rp = null; this.buf.length = 0; this.z = Math.min(this.z, 1.12); return false; }
    const i = Math.floor(R.i), k = R.i - i, A = R.frames[i], B = R.frames[i + 1];
    for (let j = prev + 1; j <= i; j++) { const ev = R.frames[j] && R.frames[j].ev; if (ev) for (const e of ev) { if (e.type === 'sfx') { if (this.r.replaySfx) this.r.replaySfx(e.name, (e.v ?? 1) * 0.85); } else if (e.type === 'shake') this.r.cam.shake = Math.max(this.r.cam.shake, e.amt); else if (e.type === 'ring') this.r.ringImpact(e); else if (e.type === 'dust') for (let q = 0; q < 8; q++) this.r.sparks.push({ x: e.x + (Math.random() - 0.5), y: e.y + (Math.random() - 0.5), z: e.z + 2, t: 0, kind: 'dust', vz: 10 + Math.random() * 14 }); } }
    const save = this.saved = { ws: [], rs: [], time: m.time };
    m.all.forEach((w, n) => { const a = A.ws[n], b = B.ws[n] || a; if (!a) return; const s = {}; for (const key of WKEYS) { s[key] = w[key]; w[key] = NUM.has(key) && typeof a[key] === 'number' && typeof b[key] === 'number' ? a[key] + (b[key] - a[key]) * k : a[key]; } s._rpPose = w._rpPose; w._rpPose = lerpPose(a.pose, b.pose, k); save.ws.push([w, s]); });
    (m.refs || [m.ref]).forEach((rf, n) => { const a = A.rs[n], b = B.rs[n]; if (!a) return; const s = {}; for (const key of RKEYS) { s[key] = rf[key]; rf[key] = a[key]; } rf.x = a.x + (b.x - a.x) * k; rf.y = a.y + (b.y - a.y) * k; rf.pose = lerpPose(a.pose, b.pose, k); save.rs.push([rf, s]); });
    m.time = A.t + (B.t - A.t) * k; this.rpOn = true; return true; }
  unapply() { const s = this.saved, m = this.r.m; if (!s) return; for (const [w, o] of s.ws) { for (const key in o) w[key] = o[key]; } for (const [rf, o] of s.rs) for (const key in o) rf[key] = o[key]; m.time = s.time; this.saved = null; this.rpOn = false; }

  /** zoom / focus / drift for this frame (canvas pixels); called by Renderer.draw after the pan (ox, oy) is known */
  update(dt) {
    const r = this.r, m = r.m, W = r.c.width, H = r.c.height; dt = Math.min(dt || 0, 0.1); this.t += dt;
    let zt = 1, F = { x: W / 2, y: H / 2 }, tauIn = 0.9, fix = false;
    const live = this.on && m && !r.entFocus && !r.camLock && !r.present && !m.asy && !m.pj && !(m.ch) && !(m.item);
    if (this.rp) { const e = this.rp.e, p = r.PX(e.x, e.y, (e.z || 0) + 22); F = p; zt = 1.45; tauIn = 0.18; }
    else if (live) {
      const act = m.all.filter(w => (w.legal || m.tornado) && !w.out && !w.hidden && w.state !== 'waiting');
      if (act.length) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const w of act) { const hs = (w.look && w.look.height || 185) / 185; const a = r.PX(w.x, w.y, w.z || 0), b = r.PX(w.x, w.y, (w.z || 0) + 74 * hs); x0 = Math.min(x0, a.x - 16 * r.ZM, b.x); x1 = Math.max(x1, a.x + 16 * r.ZM, b.x); y0 = Math.min(y0, b.y); y1 = Math.max(y1, a.y + 4 * r.ZM); }
        F = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
        const wide = act.some(w => w.state === 'dive' || w.state === 'climbTop' || w.state === 'spring' || w.state === 'run' || w.area === 'floor' || (w.z || 0) > 60);
        const fin = m.pairs.some(P => P.fin);
        zt = 1.025; // hard-cam rest: a hair tighter than the fixed camera, room for the drift
        if (m.lockups.length) zt = 1.1; if (m.pairs.length) zt = fin ? 1.2 : 1.08; if (m.subs) zt = 1.13; if (m.pins) zt = 1.15;
        if (fin) tauIn = 0.28; if (wide && !fin) zt = 1.0;
        const zfit = Math.min(W * 0.84 / Math.max(1, x1 - x0), H * 0.78 / Math.max(1, y1 - y0)); zt = Math.max(1, Math.min(zt, zfit)); }
    } else fix = true;
    const tau = this.rp ? 0.18 : zt > this.z ? tauIn : 0.5; this.z = fix ? 1 : smooth(this.z, zt, dt, tau);
    this.F = this.F ? { x: smooth(this.F.x, Math.max(0, Math.min(W, F.x)), dt, this.rp ? 0.12 : 0.45), y: smooth(this.F.y, Math.max(0, Math.min(H, F.y)), dt, this.rp ? 0.12 : 0.45) } : F;
    // hard-cam operator drift: two slow sines per axis, only as much as the zoom leaves room for
    const z = this.z; let dx = 0, dy = 0; if (live && !this.rp) { const a = Math.min(1, (z - 1) / 0.025); dx = a * W * 0.006 * (Math.sin(this.t * 0.31) * 0.6 + Math.sin(this.t * 0.73 + 1.3) * 0.4); dy = a * H * 0.005 * (Math.sin(this.t * 0.23 + 0.5) * 0.6 + Math.sin(this.t * 0.61 + 2.1) * 0.4); }
    let tx = this.F.x * (1 - z) + dx, ty = this.F.y * (1 - z) + dy; tx = Math.min(0, Math.max(W * (1 - z), tx)); ty = Math.min(0, Math.max(H * (1 - z), ty)); // never show past the canvas edge
    if (z < 1.0005) { tx = 0; ty = 0; }
    this.M = { z: z < 1.0005 ? 1 : z, tx, ty }; this.applyCss();
  }
  /** the zoom as a CSS transform on the game canvas, snapped to whole device pixels */
  applyCss() { const c = this.r.c, M = this.M; if (!c.style) return; if (M.z === 1) { if (this.css) { this.css = ''; c.style.transform = ''; } return; }
    if (this._cw !== c.width || this._sw !== c.style.width) { this._cw = c.width; this._sw = c.style.width; this._k = (parseFloat(c.style.width) || c.width) / c.width; this._dpr = (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1; }
    const k = this._k, dpr = this._dpr, zq = Math.round(M.z * 2000) / 2000, X = Math.round(M.tx * k * dpr), Y = Math.round(M.ty * k * dpr); // whole device pixels
    if (zq === this._zq && X === this._X && Y === this._Y) return; this._zq = zq; this._X = X; this._Y = Y; const v = `matrix(${zq},0,0,${zq},${X / dpr},${Y / dpr})`; this.css = v; c.style.transformOrigin = '0 0'; c.style.transform = v; }
  /** drawn on the HUD over a replay: letterbox + REPLAY bug */
  drawOverlay(h, Wd, Hd) { const R = this.rp; if (!R) return; const a = Math.min(1, R.T * 4), fs = Math.max(12, Math.round(Hd / 24)); h.save(); h.setTransform(1, 0, 0, 1, 0, 0); h.globalAlpha = a;
    const bar = Math.round(Hd * 0.075); h.fillStyle = '#000'; h.fillRect(0, 0, Wd, bar); h.fillRect(0, Hd - bar, Wd, bar);
    const x = Math.round(Wd * 0.04), y = bar + Math.round(fs * 0.6); h.font = `900 italic ${fs}px "Arial Black", Impact, sans-serif`; const tw = h.measureText('REPLAY').width; h.fillStyle = 'rgba(8,10,20,0.82)'; h.fillRect(x, y, tw + fs * 1.6, fs * 1.5);
    h.fillStyle = '#ffd23c'; h.fillRect(x, y, fs * 0.35, fs * 1.5); if (Math.floor(R.T * 2.5) % 2 === 0) { h.fillStyle = '#ff3b3b'; h.beginPath(); h.arc(x + fs * 0.85, y + fs * 0.75, fs * 0.22, 0, 7); h.fill(); }
    h.fillStyle = '#fff'; h.textAlign = 'left'; h.textBaseline = 'middle'; h.fillText('REPLAY', x + fs * 1.25, y + fs * 0.78);
    h.font = `700 ${Math.round(fs * 0.55)}px system-ui, sans-serif`; h.fillStyle = 'rgba(255,255,255,0.75)'; h.textAlign = 'right'; h.fillText('ANY BUTTON — SKIP', Wd - x, Hd - bar / 2); h.restore(); }
}
