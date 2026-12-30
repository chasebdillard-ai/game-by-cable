// Classic Blue Steel Cage (cage style 'blue', owner 2026-12-30; rebuilt the same day to his reference photos, which are never committed).
// What the photos show, and what this draws:
//  • every side of the ring = exactly TWO big panels side by side, joined in the middle of the side by a post group
//    (each panel's own end post with a heavier centre post between them); a heavy corner post at each end of a side;
//    post tops stick up a little above the top rail (corners, the two joint posts, a taller chrome-tipped centre post).
//  • each panel = a grid of round blue bars: 11 openings across (10 bars between the panel's end posts) and 8 openings
//    top to bottom (7 rungs between the thick top rail and the bottom rail) — big steel-bar openings, taller than wide.
//  • thick flat top rail (open top), bottom rail standing on the apron outside the ropes, panels straight up.
//  • the door: a framed opening four bar-openings wide cut into a panel right beside that panel's end post, shorter than
//    the cage (its thick header sits just above the 6th rung, ~78% of the height); the panel's bars and top rung carry on
//    above the header; a thick jamb post on the far side carries the hinges and the barred door leaf (thick frame, the
//    same bars and rungs inside) swings OUT around it; the latch is on the post side. Seen from outside the cage the post
//    is on the right of the door and the hinges on the left (photo c is taken from inside the cage, mirrored).
// The game keeps the standard cage's door location (middle of the front side, escape logic untouched), so on the door
// side the panel joint moves over to sit right beside the door: that side's panels are 13 openings (door panel, door =
// its last four) and 9 openings; every other side is 11 + 11.
// Look only: same footprint, height, climbing/escape, collisions and draw passes as the standard steel cage.
import { RING_Z } from '../engine/ring.js';
export const BLUE_CAGE = { panelsPerSide: 2, openingsAcross: 11, rows: 8, doorOpenings: 4, doorTop: 0.78, jointHalf: 0.36 };

/** Layout of one side of the blue cage along its length L (world units, apron line).
 * doorAt: distance along the side of the door centre (or null); latchHi: the post side of the door is toward the far end.
 * Returns { s, posts:[{t,kind}], panels:[{t0,t1,openings,bars:[t..]}], door:{t0,t1,hinge,latch,c,top}|null } (t in world units). */
export function blueCageSide(L, doorAt = null, latchHi = true) {
  const C = BLUE_CAGE, N = C.openingsAcross, D = C.doorOpenings;
  const sStd = L / (2 * N + 2 * C.jointHalf), j = C.jointHalf * sStd;
  let seam = L / 2, door = null;
  const panels = [];
  const panel = (t0, t1, n) => { const bars = []; for (let k = 1; k < n; k++) bars.push(t0 + (t1 - t0) * k / n); panels.push({ t0, t1, openings: n, bars }); };
  if (doorAt == null) { panel(0, seam - j, N); panel(seam + j, L, N); }
  else if (latchHi) { // door = the last D openings of the near panel, its post (the panel's end post) on the far side
    const n1 = N + D / 2, Lp = doorAt * n1 / (n1 - D / 2); seam = Lp + j; const n2 = Math.max(2, 2 * N - n1);
    panel(0, Lp, n1); panel(seam + j, L, n2); const s1 = Lp / n1; door = { t0: Lp - D * s1, t1: Lp, hinge: Lp - D * s1, latch: Lp };
  } else { // mirrored: door = the first D openings of the far panel
    const n1 = N + D / 2, Lp = (L - doorAt) * n1 / (n1 - D / 2); seam = L - Lp - j; const n2 = Math.max(2, 2 * N - n1);
    panel(0, seam - j, n2); panel(L - Lp, L, n1); const s1 = Lp / n1; door = { t0: L - Lp, t1: L - Lp + D * s1, hinge: L - Lp + D * s1, latch: L - Lp };
  }
  if (door) { door.c = (door.t0 + door.t1) / 2; door.top = C.doorTop; }
  const posts = [{ t: 0, kind: 'corner' }, { t: seam - j, kind: 'joint' }, { t: seam, kind: 'centre' }, { t: seam + j, kind: 'joint' }, { t: L, kind: 'corner' }];
  return { s: sStd, L, seam, posts, panels, door };
}

/** Draw the blue cage's back (front=false) or front (front=true) sides. r = the Renderer (P, g), m = the match, H = cage height. */
export function drawBlueCage(r, front, H) {
  const g = r.g, m = r.m, R = m.ring, G = R.multi ? R.outline : R, ap = G.offset(R.apronW - 0.05), d = m.door;
  const C = BLUE_CAGE;
  // medium royal blue, slightly glossy (photo a); the far sides a touch darker; front sides see-through enough for the wrestlers
  const BAR = front ? '#2b5cc0' : '#2856ab', LIT = front ? '#8fb1ea' : '#6f93cf', DK = front ? '#173a86' : '#132f6c', CHROME = '#dfe6ee';
  const ringZ = RING_Z;
  out.length = 0;
  G.edges.forEach((e, i) => {
    if (e.front !== front) return;
    const a = ap[i], b = ap[(i + 1) % ap.length], L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    // the door: the standard cage's door gap (middle of the door side) projected onto this side's apron line
    let doorAt = null; if (d && d.e) { const dx0 = d.x + d.e.n.x * R.apronW - a.x, dy0 = d.y + d.e.n.y * R.apronW - a.y; const t = dx0 * ux + dy0 * uy, off = Math.abs(dx0 * uy - dy0 * ux); if (t > 0 && t < L && off < 0.6) doorAt = t; }
    const pa = r.P(a.x, a.y, ringZ), pb = r.P(b.x, b.y, ringZ);
    const latchHi = pb.x >= pa.x; // seen from outside, the door's post is on its right (photo c, mirrored)
    const S = blueCageSide(L, doorAt, latchHi); out.push({ edge: e.li != null ? e.li : i, front, S });
    const W = t => ({ x: a.x + ux * t, y: a.y + uy * t });
    const at = (t, h) => { const p = r.P(a.x + ux * t, a.y + uy * t, ringZ + h); return p; };
    const dr = S.door, DT = dr ? H * dr.top : 0;
    const inDoor = t => dr && t > dr.t0 + 1e-3 && t < dr.t1 - 1e-3;
    const line = (p, q, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); };
    const vbar = (t, h0, h1, w, c, lit) => { const p = at(t, h1), x = Math.round(p.x - w / 2), y0 = Math.round(p.y), hh = Math.round(at(t, h0).y) - y0; g.fillStyle = c; g.fillRect(x, y0, w, hh); if (lit) { g.fillStyle = lit; g.fillRect(x, y0, Math.max(1, Math.floor(w / 2)), hh); } };
    g.save(); g.lineCap = 'butt';
    // 1. bars: rungs (7 per panel, none across the door opening below the header) and verticals (10 per panel)
    g.globalAlpha = front ? 0.86 : 0.9;
    for (const P of S.panels) {
      for (let k = 1; k < C.rows; k++) { const h = H * k / C.rows;
        if (dr && h < DT && dr.t0 >= P.t0 - 1e-6 && dr.t1 <= P.t1 + 1e-6) { if (dr.t0 - P.t0 > 1e-3) line(at(P.t0, h), at(dr.t0, h), 1, BAR); if (P.t1 - dr.t1 > 1e-3) line(at(dr.t1, h), at(P.t1, h), 1, BAR); }
        else line(at(P.t0, h), at(P.t1, h), 1, BAR); }
      for (const t of P.bars) vbar(t, inDoor(t) ? DT : 0, H, 1, BAR);
    }
    // 2. posts: heavy corner posts, the joint (each panel's end post + a heavier centre post), caps above the top rail
    g.globalAlpha = front ? 0.92 : 1;
    for (const p of S.posts) { const cap = p.kind === 'centre' ? 5 : 2.5, w = p.kind === 'joint' ? 1 : 2; const t = p.t;
      vbar(t, 0, H + cap, w, DK, LIT); g.fillStyle = CHROME; const c = at(t, H + cap); g.fillRect(Math.round(c.x - w / 2), Math.round(c.y), w, 1); }
    // 3. rails: thick flat top rail (open top) over the whole side; bottom rail on the apron (not across the door opening)
    g.globalAlpha = 1;
    line(at(0, H), at(L, H), 2.4, BAR); line(at(0, H + 0.9), at(L, H + 0.9), 0.8, LIT);
    g.globalAlpha = front ? 0.9 : 1;
    const bot = (t0, t1) => { line(at(t0, 1), at(t1, 1), 2, BAR); line(at(t0, 0.3), at(t1, 0.3), 0.8, DK); };
    if (dr) { bot(0, dr.t0); bot(dr.t1, L); } else bot(0, L);
    // 4. the door: thick header across the opening, thick hinge jamb (door height), the barred leaf swinging out on its hinges
    if (dr) {
      g.globalAlpha = 1;
      line(at(dr.t0, DT), at(dr.t1, DT), 2, BAR); line(at(dr.t0, DT + 0.8), at(dr.t1, DT + 0.8), 0.7, LIT);
      vbar(dr.hinge, 0, DT, 2, DK, LIT);
      const op = Math.max(0, Math.min(1, d.open || 0)), th = op * 1.75; // closed = flush in the opening; open = swung out ~100°
      const hp = W(dr.hinge), sg = dr.latch > dr.hinge ? 1 : -1, Wd = Math.abs(dr.t1 - dr.t0), n = e.n;
      const lx = (sg * ux * Math.cos(th) + n.x * Math.sin(th)), ly = (sg * uy * Math.cos(th) + n.y * Math.sin(th));
      const LP = (f, h) => r.P(hp.x + lx * Wd * f, hp.y + ly * Wd * f, ringZ + h);
      const top = DT - 1.2;
      g.globalAlpha = front ? 0.85 : 0.95;
      for (let k = 1; k < C.rows; k++) { const h = H * k / C.rows; if (h > top - 1.5) break; line(LP(0, h), LP(1, h), 1, BAR); }
      for (let k = 1; k < C.doorOpenings; k++) { const p0 = LP(k / C.doorOpenings, 0.8), p1 = LP(k / C.doorOpenings, top); g.fillStyle = BAR; g.fillRect(Math.round(p0.x), Math.round(p1.y), 1, Math.round(p0.y - p1.y)); }
      g.globalAlpha = 1; // the leaf's own thick frame
      g.strokeStyle = DK; g.lineWidth = 1.6; g.beginPath(); const f0 = LP(0, 0.8), f1 = LP(1, 0.8), f2 = LP(1, top), f3 = LP(0, top); g.moveTo(f0.x, f0.y); g.lineTo(f1.x, f1.y); g.lineTo(f2.x, f2.y); g.lineTo(f3.x, f3.y); g.closePath(); g.stroke();
      g.strokeStyle = LIT; g.lineWidth = 0.6; g.beginPath(); g.moveTo(f3.x, f3.y - 0.6); g.lineTo(f2.x, f2.y - 0.6); g.stroke();
      // hinges on the jamb, chrome latch on the post side
      g.fillStyle = CHROME; for (const h of [DT * 0.2, DT * 0.75]) { const p = at(dr.hinge, h); g.fillRect(Math.round(p.x) - 1, Math.round(p.y), 2, 2); }
      const lt = LP(1, DT * 0.5); g.fillRect(Math.round(lt.x) - (sg > 0 ? 2 : 0), Math.round(lt.y), 2, 2);
    }
    g.restore();
  });
  return out;
}
const out = [];
