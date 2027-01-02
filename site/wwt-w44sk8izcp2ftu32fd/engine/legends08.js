// >>> WWE PACK (this whole file belongs to the separate WWE Pack DLC; tests/dlc3.mjs skips what is between the markers)
// WWE Pack DLC (owner 2027-01-02): Ric Flair (WWE 2008)'s trademark sells, kept in their own file (hooks in match.js are one-liners).
// They fire only for a wrestler whose data has `sells` ({ flop, flip, slamOff }), so nobody else's matches change.
//  - flop:    a big strike that knocks him down → he staggers a few steps TOWARD the man who hit him, then falls flat on his face (the Flair Flop)
//  - flip:    whipped hard into the corner → he flips over the top turnbuckle and lands on the apron (the Flair Flip), then carries on from there
//  - slamOff: up on the top turnbuckle, the opponent grabs him → slammed off the top instead of a superplex (handled in match.js' 'top' grapple)
import { clamp, lerp, chance } from './util.js';
import { getPose, mixPose, walkPose } from '../render/sprite.js';

const sells = w => (w && w.d && w.d.sells) || null;

/** strike knockdown → Flair Flop (returns true when it took over the knockdown) */
export function flairFlop(m, tgt, att, tier) {
  const s = sells(tgt); if (!s || !s.flop || tgt.area !== 'ring' || m.ry || !chance(s.flop)) return false;
  const dx = att.x - tgt.x, dy = att.y - tgt.y, L = Math.hypot(dx, dy) || 1;
  tgt.setState('down', { downT: m.downTime(tgt, tier || 2) * 0.8 + 0.4, downFace: 'down', fall: 0, flopT: 0.95, flopAt: m.time, flopV: { x: dx / L, y: dy / L } });
  tgt.dir = Math.atan2(dy, dx); return true;
}
/** runs at the top of updDown; true while the stagger plays */
export function updFlop(m, w, DT) {
  if (!w.flopT) return false;
  if (m.time - (w.flopAt || 0) > w.flopT + 0.1) { w.flopT = 0; return false; } // stale (the stagger was interrupted): never replay it
  if (w.t < w.flopT) { const k = w.t / w.flopT; w.walkPh = (w.walkPh || 0) + DT * 9; const st = walkPose(w.walkPh, 0, 'idle');
    const daze = getPose({ $: 'dazed', t: 14 + k * 26, n: -10 + k * 20, fs: 20 + k * 40, fe: 20, bs: 10 + k * 30, be: 20, y: 19 });
    w.pose = mixPose(daze, st, 0.35); w.pose.t = daze.t; w.pose.n = daze.n; w.pose.y = daze.y;
    const sp = 0.9 * (1 - k * 0.5); w.x += w.flopV.x * sp * DT; w.y += w.flopV.y * sp * DT; m.keepIn(w); if (m.footstep) m.footstep(w, false); return true; }
  w.flopT = 0; w.t = 0; w.fall = 0.3; w.thudAt = 0.28; w.thudK = 0.85; m.pop(w, 'FLAIR FLOP!', '#ffd23c'); m.heat = clamp(m.heat + 0.05, 0, 1); m.emit({ type: 'crowd', kind: 'ooh' }); return false;
}

/** whipped into the corner → Flair Flip over the top turnbuckle onto the apron (returns true when it took over) */
export function flairFlip(m, w) {
  const s = sells(w); if (!s || !s.flip || m.ry || m.rules.cage || m.rules.warcage || m.ring.multi || m.rope.none || m.pj || m.asy || m.tagMode || !chance(s.flip)) return false;
  const R = m.ring, c = w.whipCorner, p = R.cornerInside(c, 0.55), e = R.nearestEdge(p.x, p.y); const sd = R.sd(p.x, p.y);
  const out = { x: p.x + e.n.x * (-sd + R.apronW * 0.55), y: p.y + e.n.y * (-sd + R.apronW * 0.55) };
  m.buckleHit(w, c, 1, { src: 'whip-corner' }); w.whipCorner = undefined;
  m.startTrans(w, out, 0.8, 'flairFlip', 'apron'); m.pop(w, 'FLAIR FLIP!', '#ffd23c'); m.heat = clamp(m.heat + 0.08, 0, 1); m.emit({ type: 'crowd', kind: 'pop' }); m.highSpots += 0.4; return true;
}
/** after the state switch: the flip's own pose + arc (updTrans moves x/y) */
export function flipPose(m, w, RING_Z) {
  if (w.state !== 'trans' || !w.tr || w.tr.kind !== 'flairFlip') return; const k = clamp(w.t / w.tr.dur, 0, 1);
  w.z = RING_Z + Math.sin(k * Math.PI) * 24 + (1 - k) * 4; w.face = w.face || 1;
  w.pose = k < 0.2 ? getPose({ $: 'reel', t: -20, fs: 140, bs: 130 }) : k < 0.8 ? getPose({ $: 'tuck', r: -lerp(40, 330, (k - 0.2) / 0.6) }) : mixPose(getPose({ $: 'squat' }), getPose('stance'), (k - 0.8) / 0.2);
  if (k >= 0.98 && !w.tr.landed) { w.tr.landed = true; m.thud(w, 0.5); }
}
// <<< WWE PACK
