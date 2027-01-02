// Over-the-Top-Rope Battle Royal (match type 'royal'): 3–6 wrestlers, every man for himself.
// The ONLY way out is over the top rope with both feet touching the floor. Going through / under the ropes, rolling out,
// or hanging on the apron and climbing back in ("skinning the cat") never eliminates. No pins, submissions, count-outs, DQs.
// Ring without ropes (arena.ropeType 'none' / arena.noRopes): leaving the ring and touching the floor eliminates.
// Barbed wire ropes: tossing still works, the trip over the wire hurts and cuts.
// The Match calls in here from a few hooks (constructor, step, updW, grappleResolve, useAction, strikeHit, ctrlStand pin).
// DOM-free (tests/royal.mjs runs it in Node).
import { clamp, lerp, rnd, chance, dist } from './util.js';
import { RING_Z, ROPE_Z } from './ring.js';
import { rumbleMins, inMatch } from './rumble.js';
export const RM_CROWD = 0.035;
import { getPose, mixPose, walkPose, breathe } from '../render/sprite.js';

/** wrestler states owned by the battle royal (Match.updW routes them to updRoyalW) */
export const ROYAL_STATES = ['tossA', 'tossed', 'hang', 'skin', 'leaving', 'drive'];
export const ROYAL_MIN = 3, ROYAL_MAX = 6;
/** elimination methods (results screen verbs live in modes/menus.js elimBlock) */
export const ELIM = { top: 'Over the top', apron: 'Knocked off the apron', fell: 'Lost his grip', edge: 'Off the edge', self: 'Went over the top' };
const TOP = () => RING_Z + ROPE_Z[2];
/** a ring with no ropes: the ring overhaul's rope type 'none' (or an explicit noRopes flag) */
export const isNoRopes = A => !!A && (A.ropeType === 'none' || A.noRopes === true || A.ropes === false);

export function setupRoyal(m) {
  const R = m.ring; m.ry = { elims: [], feed: [], tries: { lift: 0, clothes: 0, dump: 0 }, oks: { lift: 0, clothes: 0, dump: 0 }, gang: null, gangT: rnd(7, 12), noRopes: isNoRopes(m.arena) };
  // everybody starts inside, spread around the ring facing the middle
  const n = m.all.length, rad = Math.min(...R.verts.map(v => Math.hypot(v.x - (R.cx || 0), v.y - (R.cy || 0)))) * 0.48;
  m.all.forEach((w, i) => { const a = -Math.PI * 0.75 + i / n * Math.PI * 2; w.x = (R.cx || 0) + Math.cos(a) * rad; w.y = (R.cy || 0) + Math.sin(a) * rad; w.z = RING_Z; w.dir = a + Math.PI; w.legal = true; w.overTop = false; w.setState('stand'); });
  if (!m.rules.rumble) m.banner(m.ry.noRopes ? 'BATTLE ROYAL — OFF THE EDGE TO THE FLOOR AND YOU\'RE OUT' : 'OVER THE TOP ROPE BATTLE ROYAL — LAST ONE IN THE RING WINS', '#ffd23c');
}
export const aliveOf = m => m.all.filter(w => !w.out);
const edgeOf = (m, w) => m.ring.nearestEdge(w.x, w.y);

// ---------------- toss chances ----------------
/** gang-up partners (CPU alliance against the biggest man) standing next to the defender */
function helpers(m, att, def) { const G = m.ry.gang; if (!G || G.target !== def || !G.members.includes(att)) return []; return G.members.filter(x => x !== att && !x.out && x.area === 'ring' && dist(x.x, x.y, def.x, def.y) < 1.9 && ['stand', 'atk', 'run', 'tossA'].includes(x.state)); }
/** chance that att gets def over the top. kind: 'lift' (press him over from a lock-up), 'clothes' (clothesline / big strike
 *  at the ropes), 'dump' (pick a downed man up and dump him over). Big men are harder to toss (weight + power + stamina). */
export function tossChance(m, att, def, kind) { if (m.ry.tries) m.ry.tries[kind]++;
  const dr = def.dmgRatio(); const kgA = att.d.weightKg || 100, kgD = def.d.weightKg || 100;
  let p = { lift: 0.08, clothes: 0.0, dump: 0.1 }[kind] ?? 0.08;
  p += dr * 0.8 + (100 - def.stam) / 280 + ((att.S.power || 60) - 60) / 170 - ((def.S.power || 60) - 60) / 320;
  p -= clamp((kgD - kgA) / 120, -0.22, 0.45);                   // a heavier man is harder to get over
  if (def.wclass - att.wclass >= 2 && (att.S.power || 60) < 85) p *= 0.45; // a junior can't press a super heavyweight alone
  if (att.stam < 20) p *= 0.6;
  p += helpers(m, att, def).length * 0.3;                       // teaming up on the big man
  const mins = m.rm ? rumbleMins(m, def) : m.clock / 60; p += clamp((mins - 7) * 0.03, 0, 0.35) + m.urgency() * 0.25; // Royal Rumble: per entrant (time since HE came in)
  if (m.rm) p += clamp((inMatch(m).length - 5) * RM_CROWD, 0, 0.3); // a crowded Rumble ring: easier to go over
  if (m.ry.noRopes) p += 0.12;                                  // no top rope to clear
  p *= clamp(0.1 + mins / 18, 0.1, 1);                         // everyone is fresh early on: the first minutes are a brawl
  return clamp(p, 0.03, 0.95);
}
/** chance that a man going over catches the rope / lands on the apron (then the skin-the-cat mini-game) */
export function catchChance(m, def, kind, bonus = 0) { const dr = def.dmgRatio();
  let p = 0.36 + (def.S.speed || 60) / 420 + (def.S.tech || 60) / 520 - dr * 0.45 + (def.stam - 50) / 320 + (kind === 'clothes' ? 0.1 : kind === 'dump' ? -0.05 : -0.08) + bonus + (def.d && def.d.skinCat ? 0.12 : 0); // skinCat: a battle-royal specialist (Shawn Michaels)
  if (m.ry.noRopes) p *= 0.7; p *= 1 - m.urgency() * 0.4; return clamp(p, 0.04, 0.85); }

// ---------------- starting a toss ----------------
/** begin throwing def over the top rope at edge e (the edge nearest def unless given) */
export function startToss(m, att, def, kind, e) {
  e = e || edgeOf(m, def); const R = m.ring; if (m.ry.oks) m.ry.oks[kind]++; def.tossedBy = att; def.overTop = false;
  const f = { x: e.n.x, y: e.n.y };
  // attacker squares up to the ropes, the defender goes up (lift/dump) or straight over (clothesline)
  if (kind !== 'clothes') { att.dir = Math.atan2(f.y, f.x); att.setState('tossA', { ry: { def, kind, dur: kind === 'dump' ? 0.75 : 0.6 } }); }
  const sd = R.sd(def.x, def.y); const out = { x: def.x + f.x * (R.apronW + 1.15 - sd + rnd(-0.1, 0.25)), y: def.y + f.y * (R.apronW + 1.15 - sd + rnd(-0.1, 0.25)) };
  const ap = { x: def.x + f.x * (R.apronW * 0.55 - sd), y: def.y + f.y * (R.apronW * 0.55 - sd) };
  def.setState('tossed', { ry: { att, kind, e, out, ap, lift: kind === 'clothes' ? 0 : kind === 'dump' ? 0.75 : 0.6, flight: kind === 'clothes' ? 0.7 : 0.62, x0: def.x, y0: def.y, z0: def.z, caught: null, wire: false, fx: 0, fy: 0, fz: 0 } });
  def.dir = Math.atan2(-f.y, -f.x);
  m.sfx('whoosh', 0.8); m.heat = clamp(m.heat + 0.12, 0, 1); m.emit({ type: 'crowd', kind: 'ooh' }); m.progress();
  const hp = helpers(m, att, def); if (hp.length) { m.pop(att, 'DOUBLE-TEAM!', '#ffd23c'); for (const h of hp) { h.dir = Math.atan2(def.y - h.y, def.x - h.x); h.setState('tossA', { ry: { def, kind, dur: 0.6, helper: true } }); } }
  else m.pop(att, kind === 'clothes' ? (m.ry.noRopes ? 'OFF THE EDGE!' : 'OVER THE TOP!') : kind === 'dump' ? 'DUMPS HIM OVER!' : 'PRESSES HIM OVER!', '#ffd23c');
  att.stats.moves.add(kind === 'clothes' ? 'royalClothesline' : kind === 'dump' ? 'royalDump' : 'royalToss'); att.stam -= kind === 'lift' ? 6 : 3;
}

// ---------------- hooks from Match ----------------
/** lock-up won near the ropes: STRONG, or any grapple while holding toward the ropes = press him over the top */
export function royalGrapple(m, att, def, r) {
  const R = m.ring; if (att.area !== 'ring' || def.area !== 'ring') return false; const e = edgeOf(m, def), sd = R.sd(def.x, def.y);
  // away from the ropes: MED + a direction drives him backward into the ropes that way (the battle royal clinch)
  if (sd < -1.0 && r.b === 2 && r.dirHeld && r.dir) { startDrive(m, att, def, r.dir); return true; }
  if (sd < -1.55 || R.sd(att.x, att.y) > sd + 0.35) return false; // he must be the one with his back to the ropes
  const toward = r.dir && r.dirHeld && (r.dir.x * e.n.x + r.dir.y * e.n.y) > 0.5;
  if (!(r.b === 3 && !(r.dirHeld && r.dir && (r.dir.x * e.n.x + r.dir.y * e.n.y) < -0.3)) && !(toward && r.b)) return false;
  if (chance(tossChance(m, att, def, 'lift'))) { startToss(m, att, def, 'lift', e); return true; }
  // blocked: he hooks the ropes / plants his feet; sometimes turns it around on the attacker
  def.stats.reversals++; m.pop(def, (def.d.weightKg || 100) - (att.d.weightKg || 100) > 25 ? 'TOO BIG TO LIFT!' : 'BLOCKS IT!', '#7cf'); m.sfx('hit', 0.5);
  if (R.sd(att.x, att.y) > -1.2 && chance(0.3) && chance(tossChance(m, def, att, 'lift'))) { startToss(m, def, att, 'lift'); return true; }
  const f = { x: att.x - def.x, y: att.y - def.y }; const L = Math.hypot(f.x, f.y) || 1; att.setState('stun', { stunT: 0.55, stunPose: 'reelF', vx: f.x / L * 1.4, vy: f.y / L * 1.4 }); def.setState('stand'); m.hurt(att, def, 'body', 2);
  return true;
}
/** USE / PIN next to a downed opponent by the ropes: pick him up and dump him over */
export function royalUse(m, w) {
  if (w.area !== 'ring' || w.held) return false; const R = m.ring; let best = null, bd = 1.7;
  for (const o of m.oppsOf(w)) { if (o.state !== 'down' || o.area !== 'ring') continue; const d = dist(w.x, w.y, o.x, o.y); if (d < bd && R.sd(o.x, o.y) > -1.7) { bd = d; best = o; } }
  if (!best) return false;
  if (chance(tossChance(m, w, best, 'dump'))) { startToss(m, w, best, 'dump'); return true; }
  m.pop(w, 'CAN\'T GET HIM UP!', '#cdd'); w.setState('stun', { stunT: 0.45, stunPose: 'bentOver' }); w.stam -= 3; best.downT = Math.min(best.downT, 0.6); return true;
}
/** a strike landed: knock a man off the apron, or clothesline someone on the ropes over the top. true = reaction handled */
export function royalStrikeHit(m, w, tgt, k, mv) {
  const R = m.ring;
  if (tgt.state === 'hang') { // a big shot knocks him off; a light one he can hold on through (the meter keeps running)
    const pk = clamp(0.3 + ((mv && mv.tier) || 1) * 0.14 + (k.run ? 0.2 : 0) + tgt.dmgRatio() * 0.35 + m.urgency() * 0.3 - (tgt.stam - 50) / 300, 0.15, 0.95);
    if (chance(pk)) { fallOff(m, tgt, w, ELIM.apron); return true; } m.pop(tgt, 'HOLDS ON!', '#fff'); tgt.hang.t += 0.35; m.emit({ type: 'crowd', kind: 'ooh' }); return true; }
  if (tgt.state === 'apron') { tgt.tossedBy = w; if (tgt.overTop) { fallOff(m, tgt, w, ELIM.apron); return true; } return false; } // through the ropes: knocked to the floor but still in
  if (tgt.area !== 'ring' || w.area !== 'ring') return false;
  if (!['stand', 'stun', 'atk', 'taunt', 'run', 'whipped', 'cornered'].includes(tgt.state)) return false;
  const e = edgeOf(m, tgt), sd = R.sd(tgt.x, tgt.y); if (sd < -0.95) return false; const f = w.fv(); if (f.x * e.n.x + f.y * e.n.y < 0.35) return false;
  const big = k.run || (mv && (mv.tier || 1) >= 2) || k.id === '_swing' || tgt.state === 'whipped' || tgt.state === 'run';
  if (!big) return false;
  if (chance(tossChance(m, w, tgt, 'clothes') * (k.run ? 1.25 : 1))) { startToss(m, w, tgt, 'clothes', e); return true; }
  return false;
}

/** clinch and drive the opponent backward (dir = unit vector) until his back hits the ropes; he is left dazed there */
export function startDrive(m, att, def, dir) { const L = Math.hypot(dir.x, dir.y) || 1; const d = { x: dir.x / L, y: dir.y / L };
  att.dir = Math.atan2(d.y, d.x); def.dir = att.dir + Math.PI; att.setState('drive', { ry: { o: def, d, lead: true } }); def.setState('drive', { ry: { o: att, d, lead: false } }); m.sfx('hit', 0.4); m.pop(att, 'DRIVES HIM TO THE ROPES!', '#cdd'); att.stats.moves.add('royalDrive'); att.stam -= 2; }
// ---------------- per-frame ----------------
export function updRoyalW(m, w) { const s = w.state, T = w.ry, R = m.ring; const DTs = 1 / 60;
  if (s === 'tossA') { const k = clamp(w.t / T.dur, 0, 1); w.pose = T.kind === 'dump' && k < 0.4 ? getPose('liftChest') : k < 0.75 ? getPose('liftHigh') : mixPose(getPose('liftHigh'), getPose('punch'), (k - 0.75) * 4); w.z = w.surf; if (w.t >= T.dur + 0.15) w.setState('stand'); return; }
  if (s === 'tossed') { const t = w.t;
    if (t < T.lift) { const k = t / T.lift; const a = T.att; const f = a.fv(); w.x = lerp(T.x0, a.x + f.x * 0.2, k); w.y = lerp(T.y0, a.y + f.y * 0.2, k); w.z = lerp(T.z0, a.z + (T.kind === 'dump' ? 26 : 36), k); w.pose = getPose({ $: 'lyingUp', y: 10 }); w.dir = a.dir + Math.PI / 2; return; }
    if (T.caught === null) { T.caught = chance(catchChance(m, w, T.kind, w.ctrl !== 'cpu' && (w.inp.held && (w.inp.held.weak || w.inp.held.med || w.inp.held.strong || w.inp.held.use)) ? 0.15 : 0)); T.fx = w.x; T.fy = w.y; T.fz = w.z; }
    const ft = clamp((t - T.lift) / T.flight, 0, 1); const to = T.caught ? T.ap : T.out; const zEnd = T.caught ? RING_Z : 0; const peak = m.ry.noRopes ? RING_Z + 12 : TOP() + (T.kind === 'clothes' ? 9 : 6);
    w.x = lerp(T.fx, to.x, ft); w.y = lerp(T.fy, to.y, ft);
    // arc: up and over the top rope (peak near the rope line), then down to the apron or the floor
    const k1 = 0.45; w.z = ft < k1 ? lerp(T.fz, Math.max(peak, T.fz), Math.sin(ft / k1 * Math.PI / 2)) : lerp(Math.max(peak, T.fz), zEnd, Math.pow((ft - k1) / (1 - k1), 1.6));
    const spin = T.kind === 'clothes' ? 200 * ft : 120 * ft; w.pose = T.caught && ft > 0.7 ? getPose('reach') : getPose({ $: 'fallBack', r: -45 - spin });
    if (!T.roped && ft > 0.38 && !m.ry.noRopes) { T.roped = true; m.ropeHit(w, edgeOf(m, w), 1.0, { v: 0.5, src: 'royal-over' }); } // #8: the top rope takes his weight as he goes over
    if (!T.wire && ft > 0.4 && m.rules.barbed && !m.ry.noRopes) { T.wire = true; m.hurt(w, null, 'body', 8); m.sfx('wire'); m.pop(w, 'BARBED WIRE!', '#f66'); if (m.rules.blood && chance(0.55)) m.bleed(w); }
    if (ft >= 1) { if (T.caught) startHang(m, w); else { w.z = 0; w.setState('down', { downT: 2.6, downFace: 'up', fall: 0.3 }); m.impact(w, 1.3, { src: 'royal-over-top' }); m.emit({ type: 'shake', amt: 2.5 }); w.overTop = true; } }
    return; }
  if (s === 'drive') { if (!T.lead) { w.pose = getPose('lockD'); if (T.o.state !== 'drive' || w.t > 2) w.setState('stun', { stunT: 0.5, stunPose: 'reel' }); return; } const o = T.o; w.pose = getPose('lock'); const sp = 2.7 * DTs; w.x += T.d.x * sp; w.y += T.d.y * sp; o.x = w.x + T.d.x * 0.42; o.y = w.y + T.d.y * 0.42; o.z = w.z = RING_Z; w.walkPh += DTs * 10;
    const hit = R.sd(o.x, o.y) > -0.42 || R.sd(w.x, w.y) > -0.5; if (o.state !== 'drive' || hit || w.t > 1.4) { if (o.state === 'drive') { const p = R.clampTo(o.x, o.y, -0.4); o.x = p.x; o.y = p.y; o.setState('stun', { stunT: 1.0 + o.dmgRatio(), stunPose: 'reel' }); if (hit) { m.ropeHit(o, R.nearestEdge(o.x, o.y), 1.1, { src: 'royal-drive' }); if (m.rules.barbed && !m.ry.noRopes) { m.hurt(o, w, 'body', 3); m.sfx('wire'); if (m.rules.blood && chance(0.3)) m.bleed(o); } } } const q = R.clampTo(w.x, w.y, -0.5); w.x = q.x; w.y = q.y; w.setState('stand'); } return; }
  if (s === 'hang') { const H = w.hang; H.t += DTs; H.flash = Math.max(0, H.flash - DTs); w.z = RING_Z; w.stam = Math.max(0, w.stam - DTs * 3);
    const e = edgeOf(m, w); w.dir = Math.atan2(-e.n.y, -e.n.x); w.pose = breathe(getPose({ $: 'reach', fs: 150, fe: 10, bs: 140, be: 10, t: -6 }), m.time * 3);
    H.pos += H.v * H.sgn * DTs; if (H.pos > 1) { H.pos = 2 - H.pos; H.sgn = -1; } else if (H.pos < 0) { H.pos = -H.pos; H.sgn = 1; }
    if (m.rules.barbed && !m.ry.noRopes) { H.wireT = (H.wireT || 0) + DTs; if (H.wireT > 1) { H.wireT = 0; m.hurt(w, null, 'arms', 1.5); if (m.rules.blood && chance(0.2)) m.bleed(w); } }
    const p = w.inp && w.inp.pressed || {}; const press = w.brain ? w.brain.hangPress(H) : !!(p.weak || p.med || p.strong || p.use || p.pin || p.run);
    if (press && H.lock <= 0) { const z = H.zone; if (H.pos >= z.a && H.pos <= z.a + z.w) { H.hit = 'good'; H.flash = 0.25; return startSkin(m, w); }
      H.misses++; H.hit = 'miss'; H.flash = 0.3; H.lock = 0.25; m.ropeHit(w, edgeOf(m, w), 0.5, { v: 0.35, noBob: true, src: 'royal-hang' }); z.w = Math.max(0.09, z.w * 0.72); z.a = rnd(0.08, 0.92 - z.w); if (H.misses >= 2) return fallOff(m, w, w.tossedBy, ELIM.fell); }
    H.lock -= DTs; if (H.t > H.max) return fallOff(m, w, w.tossedBy, ELIM.fell);
    return; }
  if (s === 'skin') { const S = w.skin, k = clamp(w.t / S.dur, 0, 1); w.x = lerp(S.x0, S.x1, k); w.y = lerp(S.y0, S.y1, k); w.z = RING_Z + Math.sin(k * Math.PI) * (m.ry.noRopes ? 6 : ROPE_Z[2] + 6); w.pose = k < 0.5 ? getPose('climb') : mixPose(getPose('tuck'), getPose('stance'), (k - 0.5) * 2);
    if (k >= 1) { w.overTop = false; w.z = RING_Z; w.setState('stand'); } return; }
  if (s === 'leaving') { const L = w.leave; if (!L || !L.pts.length) { w.hidden = true; w.setState('waiting'); w.x = 0; w.y = 40; return; } const P = L.pts[0]; const d = dist(w.x, w.y, P.x, P.y); const sp = 2.1 * DTs;
    if (d <= sp) { w.x = P.x; w.y = P.y; L.pts.shift(); } else { w.x += (P.x - w.x) / d * sp; w.y += (P.y - w.y) / d * sp; w.dir = Math.atan2(P.y - w.y, P.x - w.x); }
    w.z = 0; w.walkPh = (w.walkPh || 0) + DTs * 7; w.pose = getPose({ ...walkPose(w.walkPh), t: 18 }); const c = Math.cos(w.dir) - Math.sin(w.dir); if (Math.abs(c) > 0.2) w.face = c > 0 ? 1 : -1; return; }
}
function startHang(m, w) { const dr = w.dmgRatio(); w.overTop = true; // over the top (or past the edge) and still off the floor
  w.setState('hang'); w.hang = { t: 0, max: clamp(3.3 - dr * 1.2 - m.urgency() * 0.6, 1.6, 3.3), pos: rnd(0, 1), v: 1.15 + dr * 0.6 + m.urgency() * 0.3, sgn: chance(0.5) ? 1 : -1, zone: { a: rnd(0.15, 0.6), w: clamp(0.27 - dr * 0.08, 0.14, 0.27) }, misses: 0, flash: 0, hit: '', lock: 0.15 };
  if (w.brain) w.brain.onHang && w.brain.onHang(w.hang);
  m.pop(w, m.ry.noRopes ? 'TEETERING ON THE EDGE!' : 'HANGS ON!', '#fff'); m.heat = clamp(m.heat + 0.08, 0, 1); m.emit({ type: 'crowd', kind: 'ooh' }); }
function startSkin(m, w) { const e = edgeOf(m, w), sd = m.ring.sd(w.x, w.y); w.setState('skin'); w.skin = { x0: w.x, y0: w.y, x1: w.x - e.n.x * (sd + 0.75), y1: w.y - e.n.y * (sd + 0.75), dur: 0.85 };
  m.pop(w, m.ry.noRopes ? 'BACK IN!' : 'SKINS THE CAT!', '#ffd23c'); m.heat = clamp(m.heat + 0.15, 0, 1); m.emit({ type: 'crowd', kind: 'pop' }); m.ropeHit(w, edgeOf(m, w), 0.8, { v: 0.6, src: 'royal-skin-cat' }); m.highSpots += 0.8; m.progress(); w.stats.reversals++; }
/** from the apron (or a lost grip) down to the floor: the floor touch eliminates him (updRoyal) */
function fallOff(m, w, by, how) { const e = edgeOf(m, w); w.tossedBy = by || w.tossedBy; w.overTop = true; w.ryHow = how; w.x += e.n.x * 1.0; w.y += e.n.y * 1.0; w.z = 0; w.setState('down', { downT: 2.6, downFace: 'up', fall: 0.3 }); m.impact(w, 1.15, { h: Math.max(w._fz || 0, 30), src: 'royal-elim' }); if (by) m.pop(by, how === ELIM.apron ? 'KNOCKS HIM OFF!' : 'GONE!', '#ffd23c'); }

/** every step: floor touches after going over the top, the gang-up AI, eliminated men walking to the back */
export function updRoyal(m) { const Y = m.ry; if (!Y || m.phase !== 'fight') return; const R = m.ring;
  for (const w of m.all) { if (w.out) { if (!w.hidden && w.state === 'down' && (w.ryOutT = (w.ryOutT || 0) + 1 / 60) > 1.3) startLeave(m, w); continue; }
    const a = w.area;
    if (Y.noRopes && a !== 'ring' && !['tossed', 'hang', 'skin'].includes(w.state)) w.overTop = true; // no ropes: past the edge counts as "over"
    if (w.state === 'dive' && a === 'floor') w.overTop = true;                                       // a dive from the top to the floor went over the top rope
    if (a === 'ring' && w.overTop && !['tossed', 'hang', 'skin'].includes(w.state)) w.overTop = false;
    if (w.overTop && a === 'floor' && w.z < 3 && !['tossed', 'trans', 'dive', 'skin'].includes(w.state)) eliminate(m, w, w.tossedBy, w.ryHow || (Y.noRopes ? ELIM.edge : w.tossedBy ? ELIM.top : ELIM.self));
    if (m.phase !== 'fight') return; }
  // CPU alliance: every so often the others team up on the biggest man left for a few seconds
  Y.gangT -= 1 / 60; if (Y.gang && (m.time > Y.gang.until || Y.gang.target.out || Y.gang.members.length < 2)) { /* members drop out as they are eliminated (line below); an alliance of 0-1 is over — popping on members[0] of an empty list was the rare battle royal sim crash */ if (!Y.gang.target.out && chance(0.5)) m.pop(Y.gang.members[0] || Y.gang.target, 'ALLIANCE OVER!', '#cdd'); Y.gang = null; Y.gangT = rnd(9, 16); }
  if (!Y.gang && Y.gangT <= 0) { Y.gangT = rnd(6, 10); const al = aliveOf(m).filter(w => w.area === 'ring'); if (al.length >= 3) {
    const size = w => (w.d.weightKg || 100) * (1.15 - w.dmgRatio()); const big = al.slice().sort((p, q) => size(q) - size(p))[0]; const others = al.filter(w => w !== big);
    const avg = others.reduce((s, w) => s + size(w), 0) / others.length; const mem = others.filter(w => w.brain).sort((p, q) => dist(p.x, p.y, big.x, big.y) - dist(q.x, q.y, big.x, big.y)).slice(0, Math.min(3, others.length));
    if (mem.length >= 2 && size(big) > avg * 1.1) { Y.gang = { target: big, members: mem, until: m.time + rnd(6, 9) }; m.pop(big, 'EVERYONE ON THE BIG MAN!', '#ff9a40'); m.emit({ type: 'crowd', kind: 'ooh' }); } } }
  for (const f of Y.feed) f.age += 1 / 60;
}
export function eliminate(m, w, by, how) { const Y = m.ry; if (w.out || m.phase !== 'fight') return; if (by && (by === w || by.team === w.team)) by = null;
  w.out = true; w.overTop = false; w.ryOutT = 0; if (w.state !== 'down') w.setState('down', { downT: 9, downFace: 'up' }); else w.downT = 9;
  const e = { team: w.team, ids: [w.d.id], names: [w.name], by: by ? by.d.id : null, byName: by ? by.name : '', method: how || ELIM.top, clock: m.clock, n: Y.elims.length + 1 }; Y.elims.push(e); Y.feed.push({ e, age: 0 });
  if (by) by.stats.elims = (by.stats.elims || 0) + 1;
  m.progress(); if (m.ry.gang && m.ry.gang.members.includes(w)) m.ry.gang.members = m.ry.gang.members.filter(x => x !== w);
  m.sfx('bell', 0.45); m.heat = clamp(m.heat + 0.18, 0, 1); m.emit({ type: 'crowd', kind: 'cheer' }); m.highSpots += 1;
  const left = m.teams.map((_, i) => i).filter(i => m.teams[i].some(x => !x.out));
  if (left.length <= 1) { const wt = left.length ? left[0] : (by ? by.team : -1); const win = wt >= 0 ? m.teams[wt].find(x => !x.out) || m.teams[wt][0] : null;
    m.endMatch(wt, m.rm ? 'Royal Rumble' : 'Battle Royal', m.all.filter(x => x.team !== wt), win); if (win) m.banner(win.name.toUpperCase() + (m.rm ? ' WINS THE ROYAL RUMBLE!' : ' WINS THE BATTLE ROYAL!'), '#ffd23c'); if (m.rm) m.emit({ type: 'rumble', kind: 'win', name: win ? win.name : '' }); return; }
  e.left = m.rm ? m.all.filter(x => !x.out).length : left.length; if (m.rm) e.no = w.rmNo; // the HUD shows a compact ELIMINATED plate from the feed (render/royal-hud.js elimPlate) — the old full-width banner ran off 1920 px screens
}
/** eliminated: get up and walk around the ringside floor to the entrance ramp at the back (corner 0 side), then gone */
function startLeave(m, w) { const R = m.ring, cx = R.cx || 0, cy = R.cy || 0; const v = R.verts[0]; const rr = Math.max(...R.verts.map(q => Math.hypot(q.x - cx, q.y - cy))) + 1.7;
  const a0 = Math.atan2(w.y - cy, w.x - cx), a1 = Math.atan2(v.y - cy, v.x - cx); let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
  const pts = []; const n = Math.max(1, Math.ceil(Math.abs(da) / 0.45)); const r0 = Math.max(rr, Math.hypot(w.x - cx, w.y - cy)); for (let i = 1; i <= n; i++) { const a = a0 + da * i / n; pts.push({ x: cx + Math.cos(a) * r0, y: cy + Math.sin(a) * r0 }); }
  const L = Math.hypot(v.x - cx, v.y - cy) || 1; const ux = (v.x - cx) / L, uy = (v.y - cy) / L; pts.push({ x: cx + ux * (L + 4.5), y: cy + uy * (L + 4.5) }, { x: cx + ux * (L + 8), y: cy + uy * (L + 8) });
  w.setState('leaving'); w.leave = { pts }; w.onTable = null; }
