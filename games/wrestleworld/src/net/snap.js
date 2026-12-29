// WrestleWorld 2027 — online state snapshots (DOM-free; tests/online.mjs runs it in Node). A GAME by Cable original.
//
// Host: SnapWriter.write(m, events) -> a compact message with only what changed since the last one (wrestlers, referees,
// match fields, weapons/objects, popup texts, new decals, and the engine events of those steps so the guest hears/sees
// the same sounds, banners and sparks). A full keyframe goes out every 2 s and on request.
// Guest: SnapReader.push(msg) buffers decoded states; SnapReader.apply(m, renderTime) writes the state at renderTime into
// the guest's own (never stepped) Match — positions, facing and poses interpolated between the two snapshots around it.
// The generic encoder copies every own primitive field of a wrestler / referee / the match (so new engine fields come
// along without touching this file), nested plain objects one level deep, and references to wrestlers / objects / refs.
import { BASE } from '../render/sprite.js';
import { MOVES } from '../data/moves.js';
const LIB = new Set(Object.values(MOVES)); // move library entries are static data both sides have: never sent
const PK = Object.keys(BASE); // pose keys, sent as a fixed-order array
const SKIP_W = new Set(['m', 'd', 'look', 'S', 'L', 'set', 'brain', 'stats', 'inp', 'pressT', 'ctrl', 'id', 'name', 'team', 'slot', 'wclass', 'maxHP', 'pose']);
const SKIP_R = new Set(['pose']);
const SKIP_M = new Set(['cfg', 'rules', 'arena', 'rope', 'ring', 'diff', 'teams', 'all', 'events', 'corners', 'refs', 'ref', 'ref2', 'managers', 'objects', 'texts', 'decals', 'particles', 'map', 'teamSize', 'tagMode', 'tornado']);
const KEY_EVERY = 40; // snapshots between full keyframes (= 2 s at 20/s)
const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;

function encVal(v, depth, cx) {
  if (v === null) return null; const ty = typeof v;
  if (ty === 'number') return Number.isFinite(v) ? r2(v) : null;
  if (ty === 'string') return v.length > 200 ? v.slice(0, 200) : v;
  if (ty === 'boolean') return v;
  if (ty !== 'object') return undefined; // functions, undefined, symbols
  const wi = cx.wIdx.get(v); if (wi !== undefined) return { $w: wi };
  const oi = cx.oIdx.get(v); if (oi !== undefined) return { $o: oi };
  const ri = cx.rIdx.get(v); if (ri !== undefined) return { $r: ri };
  if (depth >= 3 || v instanceof Set || v instanceof Map || LIB.has(v)) return undefined;
  if (Array.isArray(v)) { if (v.length > 40) return undefined; return v.map(x => { const e = encVal(x, depth + 1, cx); return e === undefined ? null : e; }); }
  const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== null) return undefined; if (Array.isArray(v.frames)) return undefined; // animation timelines (static)
  const o = {}; let n = 0; for (const k in v) { if (k.charCodeAt(0) === 95 /* _ */ || ++n > 40) continue; const e = encVal(v[k], depth + 1, cx); if (e !== undefined) o[k] = e; } return o;
}
function encEntity(obj, skip, cx) { const o = {}; for (const k of Object.keys(obj)) { if (skip.has(k) || k.charCodeAt(0) === 95) continue; const e = encVal(obj[k], 0, cx); if (e !== undefined) o[k] = e; }
  if (obj.pose && skip.has('pose')) o.pose = PK.map(k => r1(obj.pose[k] ?? BASE[k])); return o; }
function ctxOf(m) { const cx = { wIdx: new Map(), oIdx: new Map(), rIdx: new Map() }; m.all.forEach((w, i) => cx.wIdx.set(w, i)); m.objects.forEach((o, i) => cx.oIdx.set(o, i)); (m.refs || [m.ref]).forEach((r, i) => cx.rIdx.set(r, i)); return cx; }
/** changed keys only (+ $x: keys that disappeared) */
function delta(cur, last) { const d = {}; let any = false; for (const k in cur) { const s = JSON.stringify(cur[k]); if (last[k] !== s) { d[k] = cur[k]; last[k] = s; any = true; } }
  const gone = Object.keys(last).filter(k => !(k in cur)); if (gone.length) { d.$x = gone; gone.forEach(k => delete last[k]); any = true; } return any ? d : null; }

export class SnapWriter {
  constructor() { this.reset(); }
  reset() { this.n = 0; this.last = null; this.decalN = 0; }
  /** force the next snapshot to be a full keyframe (guest joined late / asked for one) */
  key() { this.last = null; }
  write(m, events) {
    const cx = ctxOf(m); const key = !this.last || this.n % KEY_EVERY === 0; if (key) this.last = { w: m.all.map(() => ({})), r: (m.refs || [m.ref]).map(() => ({})), m: {}, o: '', x: '' };
    const L = this.last; const msg = { t: 's', n: ++this.n, tm: r2(m.time) }; if (key) msg.k = 1;
    const ws = m.all.map((w, i) => delta(encEntity(w, SKIP_W, cx), L.w[i])); if (ws.some(Boolean)) msg.w = ws.map(x => x || 0);
    const rs = (m.refs || [m.ref]).map((r, i) => delta(encEntity(r, SKIP_R, cx), L.r[i] || (L.r[i] = {}))); if (rs.some(Boolean)) msg.r = rs.map(x => x || 0);
    const md = delta(encEntity(m, SKIP_M, cx), L.m); if (md) msg.m = md;
    const os = m.objects.map(o => encEntity(o, SKIP_R, cx)); const osj = JSON.stringify(os); if (osj !== L.o) { msg.o = os; L.o = osj; }
    const xs = m.texts.map(t => ({ x: r2(t.x), y: r2(t.y), z: r1(t.z), text: String(t.text).slice(0, 40), c: t.c, life: r2(t.life) })); const xsj = JSON.stringify(xs); if (xsj !== L.x) { msg.x = xs; L.x = xsj; }
    const total = m.decalN || m.decals.length; if (key) this.decalN = Math.max(0, total - 40); // keyframe: resend the newest decals
    if (total > this.decalN) { msg.dc = m.decals.slice(-Math.min(m.decals.length, total - this.decalN)).map(d => encVal(d, 1, cx)); this.decalN = total; }
    if (events && events.length) { const ev = []; for (const e of events) { const x = encVal(e, 1, cx); if (x) ev.push(x); if (ev.length >= 60) break; } if (ev.length) msg.ev = ev; }
    if (m.phase === 'end') msg.st = m.all.map(w => Object.assign({}, w.stats, { moves: [...(w.stats.moves || [])].slice(0, 80) }));
    return msg;
  }
}

const isNum = v => typeof v === 'number';
function lerpAng(a, b, k) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; }
function patch(dst, d) { if (!d) return; for (const k in d) { if (k === '$x') { for (const g of d.$x) delete dst[g]; continue; } dst[k] = d[k]; } }
const clone = o => JSON.parse(JSON.stringify(o));
// sanity limits so a broken / hostile message can't blow up the guest
const okSnap = (s, m) => s && Number.isFinite(s.tm) && (!s.w || (Array.isArray(s.w) && s.w.length === m.all.length)) && (!s.r || (Array.isArray(s.r) && s.r.length <= 4)) && (!s.o || (Array.isArray(s.o) && s.o.length <= 40)) && (!s.x || (Array.isArray(s.x) && s.x.length <= 30)) && (!s.ev || (Array.isArray(s.ev) && s.ev.length <= 60)) && (!s.dc || (Array.isArray(s.dc) && s.dc.length <= 60));

export class SnapReader {
  constructor(m) { this.m = m; this.cur = null; this.frames = []; this.lastN = 0; this.need = true; this.applied = 0; }
  /** returns false when the message was rejected (out of order / malformed / waiting for a keyframe) */
  push(s) { const m = this.m; if (!okSnap(s, m)) return false; if (s.n <= this.lastN) return false;
    if (s.k) this.cur = { w: m.all.map(() => ({})), r: [], m: {}, o: [], x: [] }; else if (!this.cur || this.need || s.n !== this.lastN + 1) { this.need = true; this.lastN = s.n; return false; } // gap: wait for the next keyframe
    this.need = false; this.lastN = s.n; const C = this.cur;
    if (s.w) s.w.forEach((d, i) => { if (d) patch(C.w[i], d); }); if (s.r) s.r.forEach((d, i) => { if (d) patch(C.r[i] || (C.r[i] = {}), d); }); if (s.m) patch(C.m, s.m); if (s.o) C.o = s.o; if (s.x) C.x = s.x;
    this.frames.push({ n: s.n, tm: s.tm, s: clone(C), ev: s.ev || null, dc: s.dc || null, st: s.st || null, done: false }); if (this.frames.length > 60) this.frames.splice(0, this.frames.length - 60);
    return true; }
  get latest() { return this.frames.length ? this.frames[this.frames.length - 1].tm : -1; }
  get earliest() { return this.frames.length ? this.frames[0].tm : -1; }
  /** write the state at host time `t` into the guest Match; fires the events/decals of every snapshot passed on the way */
  apply(t) { const F = this.frames, m = this.m; if (!F.length) return false;
    let i = 0; while (i + 1 < F.length && F[i + 1].tm <= t) i++;
    for (let j = 0; j <= i; j++) if (!F[j].done) { F[j].done = true; this.fire(F[j]); }
    const a = F[i], b = F[i + 1] && F[i + 1].tm > a.tm ? F[i + 1] : null; const k = b ? Math.max(0, Math.min(1, (t - a.tm) / (b.tm - a.tm))) : 0;
    this.write(a.s, b && b.s, k); if (i > 0) F.splice(0, i); this.applied = a.tm; return true; }
  fire(f) { const m = this.m; if (f.ev) for (const e of f.ev) m.events.push(this.dec(e));
    if (f.dc) for (const d of f.dc) { m.decals.push(this.dec(d)); m.decalN = (m.decalN || 0) + 1; if (m.decals.length > 320) m.decals.shift(); }
    if (f.st) m.all.forEach((w, i) => { const s = f.st[i]; if (s) w.stats = Object.assign({}, s, { moves: new Set(Array.isArray(s.moves) ? s.moves : []) }); }); }
  dec(v) { if (v === null || typeof v !== 'object') return v; const m = this.m;
    if ('$w' in v) return m.all[v.$w] || null; if ('$o' in v) return m.objects[v.$o] || null; if ('$r' in v) return (m.refs || [m.ref])[v.$r] || null;
    if (Array.isArray(v)) return v.map(x => this.dec(x)); const o = {}; for (const k in v) o[k] = this.dec(v[k]); return o; }
  write(A, B, k) { const m = this.m;
    // objects first (wrestlers hold references to them); keep the same JS object per id so the renderer's caches stay valid
    const byId = new Map(m.objects.map(o => [o.id, o])); m.objects.length = 0; for (const od of A.o) { const o = byId.get(od.id) || {}; m.objects.push(o); }
    A.o.forEach((od, i) => { const o = m.objects[i]; for (const kk in od) o[kk] = this.dec(od[kk]); });
    m.all.forEach((w, i) => this.ent(w, A.w[i], B && B.w[i], k));
    const refs = m.refs || [m.ref]; A.r.forEach((rd, i) => { if (refs[i]) this.ent(refs[i], rd, B && B.r[i], k); });
    for (const kk in A.m) m[kk] = this.dec(A.m[kk]);
    m.texts = A.x.map(t => Object.assign({}, t));
  }
  ent(e, a, b, k) { if (!a) return; for (const kk in a) { if (kk === 'pose') continue; e[kk] = this.dec(a[kk]); }
    if (b && k > 0) { for (const kk of ['x', 'y', 'z']) if (isNum(a[kk]) && isNum(b[kk]) && Math.abs(b[kk] - a[kk]) < (kk === 'z' ? 80 : 3)) e[kk] = a[kk] + (b[kk] - a[kk]) * k;
      if (isNum(a.dir) && isNum(b.dir)) e.dir = lerpAng(a.dir, b.dir, k); }
    if (Array.isArray(a.pose)) { const p = e.pose && typeof e.pose === 'object' ? e.pose : (e.pose = {}); const bp = b && k > 0 && Array.isArray(b.pose) && b.state === a.state ? b.pose : null;
      PK.forEach((kk, j) => { const va = a.pose[j]; p[kk] = bp ? va + (bp[j] - va) * k : va; }); for (const kk in p) if (!PK.includes(kk)) delete p[kk]; } }
}
