// WrestleWorld 2027 match engine: Fire Pro-style timing grapples, body-part damage, rules & stipulations.
import { clamp, lerp, rnd, chance, pick, angDiff, dist } from './util.js';
import { RingGeo, MultiRing, RING_Z, setRingHeight } from './ring.js';
import { MOVES, anim, PXU, DIVES } from '../data/moves.js';
import { getPose, mixPose, walkPose, breathe } from '../render/sprite.js';
import { sample } from './frames.js';
import { effectiveRules, weightClassOf, ropeStyle } from '../data/data.js';
import { REFEREE, REFEREES, refById } from '../data/referee.js';
import { Brain } from '../ai/ai.js';
import { setupChamber, updChamber, chamberElim } from './chamber.js';
import { blueDoorGeo } from './blue-door.js';
import { setupReaper, updReaper, reaperUse } from './reapers-room.js';
import { setupRoyal, updRoyal, updRoyalW, royalGrapple, royalUse, royalStrikeHit, ROYAL_STATES } from './royal.js';
import { setupRumble, updRumble, rumbleStats, rumbleUrgMins } from './rumble.js'; // Royal Rumble: timed entries on top of the battle royal
import { asylumCfg, setupAsylum, asyUpdW, asyUse, asyStrike, ASY_STATES } from './asylum.js';
import { punjabiCfg, setupPunjabi, updPunjabi, pjUpdW, pjUse, pjStrike, pjZone, pjProp, PJ_STATES } from './punjabi.js';
import { flairFlop, updFlop, flairFlip, flipPose } from './legends08.js'; // premium DLC pack: Ric Flair (2008)'s flop / flip / slammed off the top
const ecwStick = o => !!o && (o.skin === 'kendo' || o.skin === 'bwbat'); // kendo stick / barbed-wire bat (the ECW 2007 arena's under-ring props): solid, never shatter like a light tube

export const DT = 1 / 60;
const LEAN_ST = new Set(['stand', 'stun', 'atk', 'taunt', 'tacks']); // #8 rope leans
const ROPE_BREAKS_SUB = 5;
const TEAM_COL = ['#ff6b6b', '#6bb5ff', '#6be08a', '#ffd23c', '#c27bff', '#ff8a3d'];
export const SAFETY_CAP = 75; // game-minutes; internal bug guard only
const WALK = 2.5, RUN = 5.6, WIN0 = 0.1, WIN1 = 0.42, SWEET = 0.22, LOCK_MAX = 0.85, CLOCK = 3, DMG = 0.22;
const TOP_Z = 27, LADDER_Z = 44, CAGE_TOP = 62, TABLE_Z = 11;
/** step-ladder sizes: climb height in design units (top step) — standard ~8 ft A-frame, tall ~12 ft A-frame */
export const LADDER_SIZES = { std: 60, tall: 78 }; const ladH = L => LADDER_SIZES[L && L.size] || LADDER_Z;
export const GRIPS = 3; // ladder mini-game: successful grips needed to unhook the belt / briefcase
const SLAMMY = new Set(['slam', 'suplex', 'german', 'throwFar', 'powerbomb', 'piledriver', 'ddt', 'neckbreaker', 'facebuster', 'chokeslam', 'spinebuster', 'sideslam', 'backbreaker', 'hiptoss', 'stunner', 'rana', 'giantSwing', 'armDrag', 'snapmare']);
const v2 = a => ({ x: Math.cos(a), y: Math.sin(a) });
export const DIFF = { easy: { timing: 0.32, react: 0.3, mash: 4, kick: 0.85 }, normal: { timing: 0.55, react: 0.5, mash: 6.5, kick: 1 }, hard: { timing: 0.74, react: 0.7, mash: 8.5, kick: 1.12 }, expert: { timing: 0.88, react: 0.85, mash: 10.5, kick: 1.22 } };

export class Wrestler {
  constructor(m, data, team, slot, ctrl) {
    this.m = m; this.d = data; this.look = data.look; this.team = team; this.slot = slot; this.ctrl = ctrl; // 'cpu' | 0 | 1
    this.id = data.id + '#' + team + slot; this.name = data.name;
    this.S = data.stats; this.L = data.logic; this.set = data.moves;
    const wc = weightClassOf(data.weightKg || 100); this.wclass = wc;
    this.maxHP = 100 + (this.S.tough - 50) * 0.8;
    this.dmg = { head: 0, body: 0, arms: 0, legs: 0 }; this.stam = 100; this.spirit = 25 + (this.S.charisma - 50) * 0.2; this.special = 0;
    this.x = 0; this.y = 0; this.z = 0; this.dir = 0; this.vx = 0; this.vy = 0; this.face = 1;
    this.state = 'stand'; this.t = 0; this.pose = getPose('stance'); this.walkPh = rnd(6); this.alt = 0;
    this.legal = true; this.downT = 0; this.downFace = 'up'; this.held = null; this.tacks = { skin: 0, soles: 0 }; this.blood = 0; this.bleeding = false;
    this.exitT = 0; this.rebounds = 0; this.pressT = {}; this.mash = 0; this.brain = ctrl === 'cpu' ? new Brain(this) : null;
    this.stats = { strikes: 0, grapples: 0, finishers: 0, reversals: 0, nearfalls: 0, dealt: 0, taken: 0, weapon: 0, dives: 0, tables: 0, moves: new Set() };
    this.out = false; this.apronSpot = null; this.inp = { dx: 0, dy: 0, held: {}, pressed: {} };
  }
  get area() { return this.m.ring.area(this.x, this.y); }
  get surf() { const a = this.area; return (a === 'floor' ? 0 : RING_Z) + (this.onTable && this.onTable.state === 'setup' ? TABLE_Z : 0); }
  get base() { return this.area === 'floor' ? 0 : RING_Z; }
  dmgRatio() { const d = this.dmg; const t = (d.head * 0.34 + d.body * 0.34 + d.arms * 0.14 + d.legs * 0.18) / this.maxHP; return clamp(t * 1.35 + (100 - this.stam) / 100 * 0.22, 0, 1); }
  fv() { return v2(this.dir); }
  isDown() { return this.state === 'down' || this.state === 'getup'; }
  isStanding() { return ['stand', 'run', 'stun', 'atk', 'taunt', 'whipped', 'cornered', 'tacks'].includes(this.state); }
  busy() { return ['lockup', 'pairA', 'pairD', 'pin', 'pinned', 'subA', 'subD', 'dive', 'trans', 'climbTop', 'climbCage', 'climbLadder', 'onLadder', 'grab', 'reach', 'entering', 'ladderBrawl', 'cageTop', 'doorExit', 'waiting', 'tossA', 'tossed', 'hang', 'skin', 'leaving', 'drive', ...ASY_STATES, ...PJ_STATES, 'runClimb', 'spring'].includes(this.state); }
  setState(s, extra) { this.state = s; this.t = 0; this.snapT = 0; this.thudAt = 0; this.kbx = this.kby = 0; if (extra) Object.assign(this, extra); }
}

/** is (x,y) over a set-up table's top (drawn axis-aligned, ±0.9 x ±0.45)? */
export const onTableTop = (T, x, y) => Math.abs(x - T.x) <= 0.85 && Math.abs(y - T.y) <= 0.42;
export class Match {
  constructor(cfg) {
    cfg = punjabiCfg(asylumCfg(cfg)); // Steel Asylum: always the six-sided ring; Punjabi Prison: always the four-sided ring
    this.cfg = cfg; this.rules = effectiveRules(cfg.rules, cfg.teams.length); this.arena = cfg.arena; this.rope = ropeStyle(cfg.arena && cfg.arena.ropeType); setRingHeight(cfg.arena && cfg.arena.ringHeight);
    // the ring's ropes shape the rules: barbed wire (in place of / wrapped round the ropes) cuts like the barbed-wire option (and is No DQ like it); no ropes = no rope breaks
    if (this.rope.hurts) { this.rules.barbed = true; this.rules.dq = false; } if (this.rope.none) this.rules.ropeBreaks = false;
    this.ring = this.rules.warcage ? new MultiRing(cfg.arena?.sides || 4) : new RingGeo(cfg.arena?.sides || 4);
    this.diff = DIFF[cfg.rules.difficulty || 'normal'] || DIFF.normal;
    this.time = 0; this.clock = 0; this.phase = 'fight'; this.events = []; this.result = null; this.heat = 0.25; this.momentum = 0; this.swings = 0;
    this.objects = []; this.tackAreas = []; this.decals = []; this.texts = []; this.particles = []; this.highSpots = 0; this.lastLeader = -1;
    this.ref = { x: 0, y: 3, dir: -Math.PI / 2, state: 'walk', t: 0, downT: 0, count: 0, countT: 0, pose: getPose('idle'), face: 1, z: RING_Z, ph: 0, say: '', sayT: 0 };
    this.countout = 0; this.pins = null; this.subs = null; this.lockups = []; this.pairs = []; this.tornado = !!cfg.rules.tornado || this.rules.warcage || this.rules.royal || this.rules.asylum || this.rules.punjabi || cfg.teams.length > 2 || (this.rules.tables && cfg.teams.some(t => t.length > 1)); // Tables tag: everyone legal, a team is out when both members went through a table
    this.teams = cfg.teams.map((tm, ti) => tm.map((d, si) => new Wrestler(this, d, ti, si, (cfg.ctrl && cfg.ctrl[ti] && cfg.ctrl[ti][si]) ?? 'cpu')));
    this.all = this.teams.flat();
    this.teamSize = Math.max(...this.teams.map(t => t.length));
    this.tagMode = this.teamSize > 1 && !this.tornado;
    this.falls = true; // pins/submissions can end the match (WarCage: only after every entrant is in — "the Lockdown")
    // starting positions: team 0 / 1 in opposite corners, teams 3-4 (multi-person) in the remaining corners
    const R = this.ring; this.corners = this.teamCorners();
    this.teams.forEach((tm, ti) => {
      const ci = this.corners[ti]; const ip = R.cornerInside(ci, 2.6);
      const spots = R.apronSpots(ci, Math.max(0, tm.length - 1));
      tm.forEach((w, si) => {
        if (!this.tagMode || si === 0) { w.legal = true; const off = this.tornado ? (si - (tm.length - 1) / 2) * 1.1 : 0; const c = R.verts[ci]; const L = Math.hypot(c.x, c.y);
          const cd = R.cornerDir(ci); const px = -cd.y, py = cd.x; w.x = ip.x + px * off; w.y = ip.y + py * off; w.dir = Math.atan2(-cd.y, -cd.x); }
        else { w.legal = false; w.apronSpot = spots[si - 1]; w.x = w.apronSpot.x; w.y = w.apronSpot.y; w.dir = Math.atan2(-w.y, -w.x); w.setState('apron'); }
      });
    });
    this.ref.x = R.verts[0].x * 0.5; this.ref.y = R.verts[0].y * 0.5; this.ref.ring = 0; this.refs = [this.ref];
    if (this.rules.warcage) { const c = R.rings[1]; this.refs.push(Object.assign({}, this.ref, { x: c.cx + c.verts[2].x * 0.0 - (c.verts[2].x - c.cx) * 0.5, y: c.cy - (c.verts[2].y - c.cy) * 0.5, pose: getPose('idle'), ring: 1 })); this.ref2 = this.refs[1]; }
    // ringside managers (One More Run: "Ric Flair '11 (Manager)"; any wrestler flagged manager can accompany a corner). Non-combatants on
    // the floor by their team's corner: they follow the legal man along the apron, cheer, pound the apron on near-falls, strut + "Wooo!"
    this.managers = []; if (!this.rules.warcage && !this.rules.chamber && !this.rules.punjabi) (cfg.managers || []).forEach((d, ti) => { if (!d || ti >= this.teams.length || this.all.some(w => w.d.id === d.id)) return;
      const c = R.verts[this.corners[ti]]; const L = Math.hypot(c.x, c.y) || 1; const k = (L + R.apronW + 1.5) / L; this.managers.push({ d, look: d.look, team: ti, home: { x: c.x * k, y: c.y * k }, x: c.x * k, y: c.y * k, z: 0, face: 1, pose: getPose('stance'), t: 0, act: 0, actPose: null, next: 4 + ti * 2, ph: 0 }); });
    // stipulation props
    if (this.rules.ladder) { const n = Math.max(3, Math.min(5, this.teams.length + 2)); for (let i = 0; i < n; i++) { const e = R.edges[(i * 2 + 1) % R.edges.length]; const k = 0.5 + (Math.floor(i / R.edges.length) ? 0.22 : 0); const mx = e.a.x + (e.b.x - e.a.x) * k, my = e.a.y + (e.b.y - e.a.y) * k; const o = this.addObj('ladder', mx + e.n.x * (R.apronW + 1.6), my + e.n.y * (R.apronW + 1.6)); o.size = i === 1 || i === 4 ? 'tall' : 'std'; } // several ladders at ringside: standard + tall
      this.item = { x: 0, y: 0, z: LADDER_SIZES.std + 108, // hook height: the prize hangs just above a top-step climber's head, so the grab reads as reaching up
      taken: false, kind: cfg.rules.title ? 'belt' : (cfg.rules.item === 'trophy' ? 'trophy' : 'briefcase'), sway: 0 }; }
    if (this.rules.cage && !this.rules.asylum && !this.rules.punjabi) this.cage = true;
    if ((this.rules.cage && !this.rules.asylum && !this.rules.punjabi) || this.rules.warcage) this.setupDoor();
    if (this.rules.reaper) setupReaper(this); // Reaper's Room: round floor cage (engine/reapers-room.js)
    if (this.rules.warcage) this.setupWarCage();
    if (this.rules.chamber) setupChamber(this);
    if (this.rules.royal) setupRoyal(this);
    if (this.rules.rumble) setupRumble(this); // Royal Rumble: #1 and #2 start, the rest wait backstage (engine/rumble.js)
    if (this.rules.asylum) setupAsylum(this);
    if (this.rules.punjabi) setupPunjabi(this); // Punjabi Prison: two bamboo cages (engine/punjabi.js)
    this.setupRefs();
    if (this.rules.tables) { const n = Math.min(6, 2 + Math.floor(this.all.length / 2)); for (let i = 0; i < n; i++) { const e = R.edges[(i * 2) % R.edges.length]; const k = 0.3 + 0.4 * (Math.floor(i / R.edges.length) % 2); const mx = e.a.x + (e.b.x - e.a.x) * k, my = e.a.y + (e.b.y - e.a.y) * k; const o = this.addObj('table', mx + e.n.x * (R.apronW + 1.5), my + e.n.y * (R.apronW + 1.5)); o.dir = Math.atan2(e.b.y - e.a.y, e.b.x - e.a.x); } this.banner('TABLES MATCH — PUT THEM THROUGH A TABLE TO WIN', '#ffd23c'); }
    this.emit({ type: 'sfx', name: 'bell' }); this.banner('FIGHT!');
  }
  /** ringside managers: walk the floor to stay level with the legal teammate, react to pins/near-falls and to their side's momentum */
  updManagers() { const R = this.ring; for (const mg of this.managers) { mg.t += DT; const mates = this.teams[mg.team]; const lead = mates.find(w => w.legal && !w.out) || mates[0]; if (!lead) continue;
    // target: the floor spot outside the edge nearest the teammate (1.5 past the apron), clear of wrestlers on the floor
    const e = R.nearestEdge(lead.x, lead.y); const d = (lead.x - e.a.x) * e.n.x + (lead.y - e.a.y) * e.n.y; const want = R.apronW + 1.5; let tx = lead.x + e.n.x * (want - d), ty = lead.y + e.n.y * (want - d);
    if (lead.area === 'floor' || this.phase !== 'fight') { tx = mg.home.x; ty = mg.home.y; } for (const w of this.all) if (w.area === 'floor' && dist(w.x, w.y, tx, ty) < 1.2) { tx += (tx - w.x) * 0.8; ty += (ty - w.y) * 0.8; }
    const keepOut = (x, y) => { for (let it = 0; it < 3; it++) { const sd = R.sd(x, y); if (sd >= want - 0.3) break; const ed = R.nearestEdge(x, y); x += ed.n.x * (want - 0.3 - sd); y += ed.n.y * (want - 0.3 - sd); } return R.clampTo(x, y, R.floorLimit()); }; ({ x: tx, y: ty } = keepOut(tx, ty));
    const dd = dist(mg.x, mg.y, tx, ty); const moving = dd > 0.35 && mg.act <= 0; if (moving) { const sp = Math.min(dd, 1.7 * DT); mg.x += (tx - mg.x) / dd * sp; mg.y += (ty - mg.y) / dd * sp; mg.ph += DT * 7; }
    ({ x: mg.x, y: mg.y } = keepOut(mg.x, mg.y));
    mg.face = ((lead.x - lead.y) - (mg.x - mg.y)) >= 0 ? 1 : -1;
    // reactions
    const mine = mates.some(w => w.state === 'pin'), theirs = mates.some(w => w.state === 'pinned'); if (mine && mg.act <= 0) { mg.act = 1.2; mg.actPose = 'taunt1'; } else if (theirs && mg.act <= 0) { mg.act = 1.0; mg.actPose = 'apron'; }
    mg.next -= DT; if (mg.next <= 0 && mg.act <= 0 && this.phase === 'fight') { mg.next = 7 + rnd(6); const opp = this.all.filter(w => w.team !== mg.team); const hurt = w => w.dmg ? w.dmg.head + w.dmg.body + w.dmg.arms + w.dmg.legs : 0; const ahead = opp.length && hurt(lead) < Math.min(...opp.map(hurt)) + 5;
      const say = MOVES[mg.d.moves && mg.d.moves.taunt] && MOVES[mg.d.moves.taunt].say; mg.act = 1.6; mg.actPose = ahead ? 'strut' : 'cheer'; if (ahead && say) this.pop(mg, say, '#ffd23c'); if (lead.spirit !== undefined) lead.spirit = Math.min(100, lead.spirit + 4); }
    if (mg.act > 0) { mg.act -= DT; const k = mg.actPose; mg.pose = breathe(k === 'strut' ? walkPose(mg.t * 6, 0, 'stance') : k === 'cheer' ? getPose(Math.floor(mg.t * 4) % 2 ? 'taunt1' : 'stance') : k === 'apron' ? getPose(Math.floor(mg.t * 5) % 2 ? 'reach' : 'stance') : getPose(k), mg.t); if (k === 'strut' && mg.act > 0) { const sp = 0.9 * DT; mg.x += -mg.face * 0.7071 * sp * 0.4; mg.y += mg.face * 0.7071 * sp * 0.4; } }
    else mg.pose = moving ? walkPose(mg.ph, 0) : breathe(getPose('stance'), mg.t); } }
  emit(e) { this.events.push(e); }
  /** the name shown for a move: the wrestler's real name for it (real packs: wrestler.moveNames) or the library name */
  mvName(w, id) { const n = w && w.d && w.d.moveNames && w.d.moveNames[id]; return n || (MOVES[id] && MOVES[id].name) || ''; }
  /** a wrestler's real finisher that sits outside the FINISHER slots (a 450, a running spear, a superkick, a submission): banner + crowd pop,
   *  and it uses up SPECIAL when they have it */
  /** one of his finishers (FINISHER slots or his real finishers) */
  isFin(w, id) { return !!(w && w.set && (w.set.fin === id || w.set.fin2 === id)) || !!(w && w.d && w.d.finMoves && w.d.finMoves.includes(id)); }
  sigFinisher(w, id) { const f = w && w.d && w.d.finMoves; if (!f || !f.includes(id)) return; this.banner(this.mvName(w, id).toUpperCase() + '!!', '#ffd23c'); this.heat = clamp(this.heat + 0.15, 0, 1); this.emit({ type: 'crowd', kind: 'cheer' }); if (w.special > 0) { w.special = 0; w.spirit = 45; w.stats.finishers++; } }
  sfx(n, v) { if (n === 'rope' && this.rope && this.rope.none) return; this.emit({ type: 'sfx', name: n, v }); }
  /** enhancement sprint #8 — THE ring-impact model. Every body meeting a surface (slams, bumps, dives, ladder / cage / bamboo falls,
   *  battle-royal eliminations, tope landings, the cover) goes through here, so the look and the sound are the same for the same hit:
   *  v = k (how hard the move drives him down) × weight (0.7 + kg/330) × fall (0.85 + 0.075·√h, h = how far his body dropped in the last
   *  ~1 s, tracked for every wrestler as w._fz, or o.h when the caller knows it). On the ring: canvas dip at the impact point sized by v
   *  (renderer), ring bob (apron, posts, ropes), rope shiver on every rope of that ring and a real recoil on the nearest side when the
   *  body lands by the ropes, camera shake on big ones, body bounce; the layered sound = recorded bump + board boom + spring/chain rattle
   *  ('canvas'). Outside: the dead floor-mat thud ('floor'). Every impact is logged in m.impacts (tests/ring-impact.mjs). */
  impact(w, k = 1, o = {}) { const kg = o.kg || (w && w.d && w.d.weightKg) || 100; const x = o.x !== undefined ? o.x : w.x, y = o.y !== undefined ? o.y : w.y;
    const h = Math.max(0, o.h !== undefined ? o.h : (w && w._fz) || 0); if (w) w._fz = 0; const fall = clamp(0.85 + 0.075 * Math.sqrt(h) + h / 250, 0.85, 2.4);
    const v = clamp(k * (0.7 + kg / 330) * fall, 0.05, 2.6); const onTable = w && w.onTable && w.onTable.state === 'setup'; const area = o.surf || (onTable ? 'table' : this.ring.area(x, y)); const onRing = area === 'ring' || area === 'apron';
    if (!o.silent) this.sfx(onRing ? 'canvas' : 'floor', area === 'apron' ? v * 1.1 : v);
    if (onRing) { this.ringHit(x, y, area === 'apron' ? v * 0.55 : v, kg); const R = this.ring, rg = R.multi ? R.ringAt(x, y) || R : R, sd = rg.sd(x, y); if (sd > -0.95 && !this.rope.none) { const e = rg.nearestEdge(x, y); this.emit({ type: 'rope', edge: e.i, t: this.time, u: this.edgeU(e, x, y), amp: clamp(v * 0.55 * (1 - Math.max(0, -sd - 0.2) / 0.75), 0.2, 1.3), ring: R.multi ? R.rings.indexOf(rg) : 0 }); }
      if (w) { w.bumpT = 0; w.bumpA = clamp(v * 2.2, 0.8, 4.5); } if (v > 1.25) this.emit({ type: 'shake', amt: Math.min(3.5, (v - 1) * 2.4) }); }
    else { if (w) { w.bumpT = 0; w.bumpA = clamp(v * 0.9, 0.3, 1.6); } if (v > 1.7) this.emit({ type: 'shake', amt: Math.min(2, (v - 1.5) * 2) }); }
    const L = this.impacts || (this.impacts = []); L.push({ t: this.time, src: o.src || 'body', area, kg, h: Math.round(h), v: Math.round(v * 100) / 100, dip: onRing, snd: o.silent ? null : onRing ? 'canvas' : 'floor' }); if (L.length > 400) L.splice(0, 100);
    return v; }
  /** a body hits a surface (older name, kept for every caller): the unified impact model above */
  thud(w, impact = 1, o) { return this.impact(w, impact, o); }
  /** a body hits the ropes (rope runs, Irish whips, springboards, stepping through / over, a battle-royal man hung over the top, leaning in):
   *  the side stretches at the contact point and twangs back (amp ∝ speed × weight), the rope sound of this ring's rope type with the
   *  recorded squeak on top, the ring answers with a light bob. Logged like every impact. */
  ropeHit(w, e, amp = 1, o = {}) { if (!e) return; const kg = (w && w.d && w.d.weightKg) || 100; const a = clamp(amp * (0.7 + kg / 330), 0.15, 1.8); const x = w ? w.x : (e.a.x + e.b.x) / 2, y = w ? w.y : (e.a.y + e.b.y) / 2;
    this.emit({ type: 'rope', edge: e.i, t: this.time, u: o.u !== undefined ? o.u : this.edgeU(e, x, y), amp: a, ring: this.ring.multi ? this.ring.rings.indexOf(this.ring.ringAt(x, y)) : 0 });
    if (!o.silent) this.sfx(this.rope && this.rope.hurts ? 'rope_barbed' : 'rope_' + ((this.arena && this.arena.ropeType) || 'padded'), o.v !== undefined ? o.v : clamp(0.35 + a * 0.45, 0.3, 1.2)); if (!o.noBob) this.ringHit(x, y, 0.1 + a * 0.1);
    const L = this.impacts || (this.impacts = []); L.push({ t: this.time, src: o.src || 'rope', area: 'rope', kg, h: 0, v: Math.round(a * 100) / 100, dip: false, rope: true, snd: o.silent ? null : 'rope' }); if (L.length > 400) L.splice(0, 100); }
  /** #8: leaning on / backed into the ropes (standing, stunned, striking, taunting): the side takes his weight with a quiet squeak when he
   *  settles in, and springs back with a wobble when he comes off it. Hysteresis (on past -0.45, off inside -0.6) + 0.6 s between squeaks. */
  ropeLean(w) { if (this.rope.none || w.area !== 'ring' || !LEAN_ST.has(w.state)) { w._onR = null; return; } const sd = this.ring.sd(w.x, w.y);
    if (!w._onR && sd > -0.45) { w._onR = this.ring.nearestEdge(w.x, w.y); if (this.time - (w._leanT || -9) > 1.2) { w._leanT = this.time; this.ropeHit(w, w._onR, 0.4, { v: 0.22, noBob: true, src: 'lean' }); } }
    else if (w._onR && sd < -0.6) { const e = w._onR; w._onR = null; this.ropeHit(w, e, 0.45, { silent: true, noBob: true, src: 'lean-off' }); } }
  /** a body driven into a turnbuckle (whip to the corner, a corner splash / running knee landing, a back into the buckles): the padded
   *  buckle thump (recorded) + the hardware rattle, both sides of that corner recoil, the ring bobs. Exposed steel = the steel clang. */
  buckleHit(w, ci, amp = 1, o = {}) { const R = this.ring; if (ci === undefined || ci < 0) { const c = R.nearestCorner(w.x, w.y); ci = c.i; } const n = R.edges.length; const kg = (w && w.d && w.d.weightKg) || 100; const a = clamp(amp * (0.7 + kg / 330), 0.2, 1.8);
    for (const e of [R.edges[ci], R.edges[(ci - 1 + n) % n]]) if (e && !this.rope.none) this.emit({ type: 'rope', edge: e.i, t: this.time, u: e.a === R.verts[ci] ? 0.06 : 0.94, amp: a * 0.8 });
    if (!o.silent) this.sfx(this.arena && this.arena.exposedBuckles ? 'steel' : 'buckle', clamp(0.5 + a * 0.35, 0.4, 1.2)); this.ringHit(w.x, w.y, 0.15 + a * 0.2); if (a > 1.2) this.emit({ type: 'shake', amt: 1 });
    const L = this.impacts || (this.impacts = []); L.push({ t: this.time, src: o.src || 'buckle', area: 'buckle', kg, h: 0, v: Math.round(a * 100) / 100, dip: false, rope: true, snd: o.silent ? null : 'buckle' }); if (L.length > 400) L.splice(0, 100); }
  /** 0..1 position of (x,y) along edge e (where a body hits the ropes) */
  edgeU(e, x, y) { const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y; return clamp(((x - e.a.x) * dx + (y - e.a.y) * dy) / (dx * dx + dy * dy || 1), 0.08, 0.92); }
  /** canvas dip + ring bounce at (x,y); amp ~0.1 (a running step) … 2 (a heavyweight off the top). Renderer-only effect (event). */
  ringHit(x, y, amp, kg) { this.emit({ type: 'ring', x, y, amp, kg }); }
  /** footsteps: one per stride half (walk/run phase crosses π); running in the ring thumps the boards and shakes the ring lightly */
  footstep(w, run) { const ph = Math.floor(w.walkPh / Math.PI); if (ph === w.stepPh) return; w.stepPh = ph; const kg = (w.d && w.d.weightKg) || 100; const onRing = w.area !== 'floor';
    const v = (run ? 0.55 : 0.22) * (0.55 + kg / 220); this.sfx(onRing ? 'step_canvas' : 'step', v); if (onRing && run) this.ringHit(w.x, w.y, 0.09 + kg / 1400); }
  banner(t, c) { this.emit({ type: 'banner', text: t, color: c }); }
  /** floating callout over a wrestler. De-duplicated (owner 2027-01-02: "ROPE BREAK!" / "FIGURE-FOUR LEGLOCK" stacked up the screen): the same
   *  text still showing near him is refreshed in place instead of stacked again, and at most 3 callouts stack over one spot (the oldest goes). */
  pop(w, t, c = '#fff') { const here = q => Math.abs(q.x - w.x) < 1.5 && Math.abs(q.y - w.y) < 1.5; const same = this.texts.find(q => q.text === t && here(q) && q.life > 0.2);
    if (same) { same.life = 1.3; same.c = c; same.x = w.x; same.y = w.y; same.z = (w.z || 0) + 52 + (same.slot || 0) * 11; return; }
    let near = this.texts.filter(q => here(q) && q.life > 0.7); if (near.length >= 3) { const old = near.reduce((a, b) => a.life < b.life ? a : b); this.texts.splice(this.texts.indexOf(old), 1); near = near.filter(q => q !== old); }
    const slot = [0, 1, 2].find(k => !near.some(q => q.slot === k)) ?? 0; this.texts.push({ x: w.x, y: w.y, z: (w.z || 0) + 52 + slot * 11, slot, text: t, c, life: 1.3 }); }
  addObj(type, x, y, state = 'floor') { const o = { id: Math.random().toString(36).slice(2), type, x, y, z: 0, state, holder: null, hp: type === 'chair' ? 6 : type === 'table' ? 1 : 1, dir: rnd(6.28), climber: null }; o.z = this.ring.area(x, y) === 'floor' ? 0 : RING_Z; this.objects.push(o); return o; }
  oppsOf(w) { return this.all.filter(o => o.team !== w.team && (o.legal || this.tornado) && !o.out && o.state !== 'waiting'); }
  activeOf(team) { return this.teams[team].filter(o => o.legal && !o.out && o.state !== 'waiting'); }
  nearestOpp(w) { let best = null, bd = 1e9; for (const o of this.oppsOf(w)) { const d = dist(w.x, w.y, o.x, o.y) + (this.asy && ASY_STATES.includes(o.state) && !ASY_STATES.includes(w.state) ? 50 : 0) + (this.pj && (PJ_STATES.includes(o.state) || pjZone(this, o) !== pjZone(this, w)) ? 50 : 0); /* Steel Asylum: men up on the cage are handled by ai/asylum-ai.js */ if (d < bd) { bd = d; best = o; } } return best; }

  // ---------------- main step ----------------
  step(inputs) {
    if (this.phase !== 'fight') { this.time += DT; this.updFx(); if (this.managers.length) this.updManagers(); return; }
    this.time += DT; this.clock += DT * CLOCK;
    if (this.managers.length) this.updManagers();
    for (const w of this.all) {
      if (this.rm && w.hidden && w.state === 'waiting') { w.inp = { dx: 0, dy: 0, held: {}, pressed: {} }; continue; } // Royal Rumble: not entered yet / gone to the back — nothing to think about
      if (w.ctrl === 'cpu') w.inp = w.brain.think(DT); else w.inp = inputs[w.ctrl] || { dx: 0, dy: 0, held: {}, pressed: {} };
      for (const k in w.inp.pressed) if (w.inp.pressed[k]) w.pressT[k] = this.time;
    }
    for (const L of this.lockups.slice()) this.updLockup(L);
    for (const P of this.pairs.slice()) this.updPair(P);
    if (this.pins) this.updPin(); if (this.subs) this.updSub();
    for (const w of this.all) if (!(this.rm && w.hidden && w.state === 'waiting')) { const hz0 = w.z - w.surf; this.updW(w); this.ropeLean(w); const hz = Math.max(hz0, w.z - w.surf); w._fz = hz > (w._fz || 0) ? hz : Math.max(0, (w._fz || 0) - DT * 45); } // #8: how far each body has dropped lately (impact model)
    this.separate(); for (const rf of this.refs) this.updRef(rf); this.updObjects(); this.updDoor(); this.updWarCage(); updChamber(this); updReaper(this); updPunjabi(this); if (this.ry) updRoyal(this); if (this.rm) updRumble(this); this.updElims(); this.updRules(); this.updFx();
    this.heat = clamp(this.heat - DT * 0.012, 0.12, 1);
    this.updFlow();
    for (const w of this.all) { if (w.special > 0) { w.special -= DT; if (w.special <= 0) w.spirit = 70; } else if (w.spirit >= 100) { w.special = 14; this.sfx('special'); this.pop(w, 'SPECIAL!', '#ffd23c'); this.heat = clamp(this.heat + 0.15, 0, 1); } }
    for (const k of this.all) if (k.inp) k.inp.pressed = {};
  }
  /** Phase 5 match flow — the comeback: a beaten-down wrestler with a hot crowd behind him fires up (hulk-up) for ~7 s: no-sells light
   *  strikes, hits harder, gets up fast, big moves come off easier. At most twice a match each, never in the first 3 game-min. */
  updFlow() { for (const w of this.all) { if (w.fired > 0) { w.fired -= DT; if (w.fired <= 0) { w.fired = 0; } continue; }
      if ((w.firedN || 0) >= 2 || this.clock < 180 || w.out || !['stand', 'getup', 'stun'].includes(w.state)) continue; const dr = w.dmgRatio();
      if (this.heat > 0.5 && dr > 0.45 && w.spirit > 35 && chance(DT * (0.025 + this.heat * 0.06) * (w.d.align === 'heel' ? 0.6 : 1) * (0.6 + w.S.charisma / 120))) this.fireUp(w); }
    // DLC: Hulk Hogan's hulk-up (w.d.hulkUp) — crowd-driven: when he is beaten down (also while lying there) and the crowd is behind him
    for (const w of this.all) { if (!w.d.hulkUp || w.fired > 0 || (w.firedN || 0) >= 2 || this.clock < 120 || w.out || !['down', 'getup', 'stun'].includes(w.state)) continue;
      if (this.heat > 0.4 && w.dmgRatio() > 0.5 && chance(DT * (0.05 + this.heat * 0.12))) this.fireUp(w); } }
  fireUp(w) { if (w.d.hulkUp) return this.hulkUp(w); w.fired = 7; w.firedN = (w.firedN || 0) + 1; w.spirit = Math.min(100, w.spirit + 25); w.stam = Math.min(100, w.stam + 30); if (w.state !== 'stand') w.setState('stand');
    this.pop(w, w.d.align === 'heel' ? 'HULKING UP!' : 'FIRED UP!', '#ffd23c'); this.banner(w.name.toUpperCase() + (w.d.align === 'heel' ? ' WON\'T STAY DOWN!' : ' IS FIRED UP!'), '#ffd23c'); this.heat = clamp(this.heat + 0.15, 0, 1); this.emit({ type: 'crowd', kind: 'cheer' }); this.sfx('special', 0.7); this.progress(); }
  /** DLC, Hulk Hogan (1993): the hulk-up — he gets up shaking, no-sells (fired), points at the opponent, then the big boot + leg
   *  drop are there for him (spirit to 100 = SPECIAL). Longer than a normal fire-up (9 s); taunting when beaten down with a hot crowd starts it too. */
  hulkUp(w) { w.fired = 9; w.firedN = (w.firedN || 0) + 1; w.spirit = 100; w.stam = Math.min(100, w.stam + 40); w.dmg.head = Math.max(0, w.dmg.head * 0.85); w.dmg.body = Math.max(0, w.dmg.body * 0.85);
    const o = this.all.find(q => q.team !== w.team && !q.out && !q.hidden); if (o) w.dir = Math.atan2(o.y - w.y, o.x - w.x);
    w.tauntMove = 'tHulkUp'; w.tauntDone = false; w.setState('taunt'); this.pop(w, 'HULKING UP!', '#ffd23c'); this.banner('HULK UP!', '#ffd23c');
    this.heat = clamp(this.heat + 0.25, 0, 1); this.emit({ type: 'crowd', kind: 'cheer' }); this.sfx('special', 0.8); this.sfx('cheer', 1.0); this.progress(); }
  /** Phase 5 heel tactics behind the referee's back: eye rake / low blow (stuns), the ref only warns if he sees it */
  cheat(w, o) { const r = this.refs.find(q => q.state !== 'down' && dist(q.x, q.y, w.x, w.y) < 3.2); const kind = chance(0.5) ? 'LOW BLOW!' : 'EYE RAKE!'; w.setState('atk', { atk: { id: kind === 'LOW BLOW!' ? 'lowBlow' : 'eyePoke', a: anim(kind === 'LOW BLOW!' ? 'lowBlow' : 'eyePoke'), hit: true } }); w.dir = Math.atan2(o.y - w.y, o.x - w.x);
    if (r && chance(0.6)) { this.pop(w, kind, '#f88'); r.say = 'HEY!'; r.sayT = 1.2; this.sfx('boo', 0.7); return false; }
    this.hurt(o, w, kind === 'LOW BLOW!' ? 'body' : 'head', 7); o.setState('stun', { stunT: 1.3, stunPose: kind === 'LOW BLOW!' ? 'hurtBody' : 'hurtHead' }); this.pop(w, kind, '#f66'); this.sfx('hit', 0.8); this.sfx('boo', 0.9); this.heat = clamp(this.heat + 0.06, 0, 1); w.stats.moves.add('cheat'); return true; }
  // ---------------- per-wrestler ----------------
  updW(w) {
    w.t += DT; const inp = w.inp, R = this.ring;
    if (w.stam < 100 && !['run', 'pairA', 'pairD'].includes(w.state)) w.stam = Math.min(100, w.stam + DT * (1.2 + w.S.recovery / 40) * (w.isDown() ? 1.6 : 1));
    if (w.bleeding && this.rules.blood) { w.blood = Math.min(1, w.blood + DT * 0.012); w.dmg.head += DT * 0.12; w.bleedT = (w.bleedT || 0) + DT;
      // drip trail while moving (every ~0.45 m), pools while lying down; heavier as the crimson mask builds
      const mv = Math.hypot(w.x - (w.lastDx ?? w.x), w.y - (w.lastDy ?? w.y)); w.dripD = (w.dripD || 0) + mv; w.lastDx = w.x; w.lastDy = w.y;
      if (w.dripD > 0.45 / (0.6 + w.blood)) { w.dripD = 0; this.decal('drip', w.x + rnd(-0.15, 0.15), w.y + rnd(-0.15, 0.15), w.z); }
      if (w.bleedT > (w.isDown() ? 0.9 : 2.2) / (0.6 + w.blood)) { w.bleedT = 0; this.decal(w.isDown() ? 'pool' : 'blood', w.x + rnd(-0.25, 0.25), w.y + rnd(-0.25, 0.25), w.z); } }
    if (w.tacks.skin > 0) { w.tackT = (w.tackT || 0) + DT; if (w.tackT > 2.5) { w.tackT = 0; w.dmg.body += 0.4; } }
    const wv = this.inputVec(w);
    switch (w.state) {
      case 'stand': this.ctrlStand(w, wv); break;
      case 'run': this.ctrlRun(w, wv); break;
      case 'whipped': this.ctrlWhipped(w); break;
      case 'atk': this.updAtk(w); break;
      case 'stun': w.pose = mixPose(getPose(w.stunPose || 'reel'), getPose('stance'), clamp(w.t / w.stunT, 0, 1) ** 1.6); if (Math.hypot(w.vx || 0, w.vy || 0) > 0.4) { w.walkPh += DT * 10; const sp = walkPose(-w.walkPh, 0); w.pose.fh = sp.fh * 0.6; w.pose.bh = sp.bh * 0.6; w.pose.fk = sp.fk; w.pose.bk = sp.bk; this.footstep(w, false); } /* staggering back */ if (w.t >= w.stunT) w.setState('stand'); if (w.vx || w.vy) { w.x += w.vx * DT; w.y += w.vy * DT; w.vx *= 0.9; w.vy *= 0.9; this.keepIn(w); } break;
      case 'cornered': w.pose = getPose({ $: 'reel', t: -14, fs: 140, fe: -20, bs: 130, be: -20, y: 18 }); if (w.t > w.stunT) w.setState('stand'); break;
      case 'down': this.updDown(w); break;
      case 'getup': { if (w.onTable && w.t < DT * 1.5) { w.onTable = null; } if (w.t < DT * 1.5) w.getupD = (w.fired > 0 ? 0.45 : 0.65 + clamp(w.dmgRatio() - 0.35, 0, 0.6) * 1.1); // selling: hurt men get up slowly, in stages
        const k = clamp(w.t / (w.getupD || 0.65), 0, 1), lie = getPose(w.downFace === 'down' ? 'lyingDown' : w.downFace === 'sit' ? 'sitting' : 'lyingUp'), slow = (w.getupD || 0.65) > 0.9;
        w.pose = !slow ? (k < 0.5 ? mixPose(lie, getPose('getup1'), k * 2) : mixPose(getPose('getup1'), getPose('stance'), (k - 0.5) * 2))
          : k < 0.25 ? mixPose(lie, getPose(w.downFace === 'up' ? 'rollSide' : 'getup1'), k / 0.25) : k < 0.5 ? mixPose(getPose(w.downFace === 'up' ? 'rollSide' : 'getup1'), getPose('getup1'), (k - 0.25) / 0.25) : k < 0.78 ? mixPose(getPose('getup1'), getPose('getup2'), (k - 0.5) / 0.28) : mixPose(getPose('getup2'), this.idlePose(w), (k - 0.78) / 0.22);
        if (k >= 1) w.setState('stand'); break; }
      case 'taunt': { const a = anim(w.tauntMove || 'tRaise'); w.pose = sample(a.frames, w.t).a; if (w.t > 0.5 && !w.tauntDone && MOVES[w.tauntMove] && MOVES[w.tauntMove].say) this.pop(w, MOVES[w.tauntMove].say, '#ffd23c'); if (w.t > 0.5 && !w.tauntDone) { w.tauntDone = true; w.spirit = Math.min(100, w.spirit + 9 + w.S.charisma / 10); this.heat = clamp(this.heat + 0.05 + w.S.charisma / 1200, 0, 1); this.sfx(w.d.align === 'heel' ? 'boo' : 'cheer', 0.6); } if (w.t >= a.dur) w.setState('stand'); break; }
      case 'tacks': w.pose = getPose({ $: 'bentOver', t: 40, fs: 60, fe: 60 }); if (w.t > 1.2) { w.tacks.skin = Math.max(0, w.tacks.skin - 6); w.tacks.soles = 0; this.pop(w, 'PULLS TACKS', '#cde'); w.setState('stand'); } break;
      case 'trans': this.updTrans(w); break;
      case 'apron': this.updApron(w); break;
      case 'climbTop': { const k = clamp(w.t / 0.7, 0, 1); w.x = lerp(w.tx0, w.tx1, k); w.y = lerp(w.ty0, w.ty1, k); w.z = RING_Z + TOP_Z * k; w.pose = getPose('climb'); if (k >= 1) w.setState('top'); break; }
      case 'top': this.ctrlTop(w, wv); break;
      case 'dive': this.updDive(w); break;
      case 'runClimb': this.updRunClimb(w); break;
      case 'spring': this.updSpring(w); break;
      case 'climbCage': this.updCage(w); break;
      case 'climbLadder': case 'onLadder': case 'grab': case 'ladderBrawl': this.updLadder(w); break;
      case 'cageTop': this.ctrlCageTop(w); break;
      case 'doorExit': this.updDoorExit(w); break;
      case 'waiting': { w.pose = breathe(getPose(Math.floor(this.time / 2 + w.slot) % 3 === 0 ? 'taunt3' : 'stance'), this.time + w.slot); const c = this.ring.center(); w.dir = Math.atan2(c.y - w.y, c.x - w.x); w.z = 0; break; }
      case 'reach': w.pose = getPose({ $: 'crouch', fs: 100, fe: 0 }); if (w.t > 0.8) { this.underRing(w); w.setState('stand'); } break;
      case 'lockup': case 'pairA': case 'pairD': case 'pin': case 'pinned': case 'subA': case 'subD': break;
      case 'entering': w.pose = walkPose(w.walkPh += DT * 8); break;
      case 'celebrate': w.pose = breathe(getPose(w.aloft || w.t % 2 < 1 ? 'celebrate' : 'taunt1'), w.t); break;
      case 'sideline': w.pose = getPose('dazed'); break;
      case 'tossA': case 'tossed': case 'hang': case 'skin': case 'leaving': case 'drive': updRoyalW(this, w); break;
      case 'asyWall': case 'asyDome': case 'asyOut': case 'asyFall': case 'asyTop': asyUpdW(this, w); break; // Steel Asylum (engine/asylum.js)
      case 'pjAsk': case 'pjDoor': case 'pjIn': case 'pjOverIn': case 'pjDownIn': case 'pjOut': case 'pjSpikes': case 'pjDownOut': case 'pjFall': case 'pjWin': pjUpdW(this, w); break; // Punjabi Prison (engine/punjabi.js)
    }
    if (w.state === 'trans' && w.tr && w.tr.kind === 'flairFlip') flipPose(this, w, RING_Z); // Flair Flip arc (engine/legends08.js)
    if (!['climbTop', 'top', 'dive', 'runClimb', 'spring', 'climbCage', 'climbLadder', 'onLadder', 'grab', 'ladderBrawl', 'cageTop', 'doorExit', 'waiting', 'trans', 'pairA', 'pairD', 'atk', ...ROYAL_STATES, ...ASY_STATES, ...PJ_STATES].includes(w.state)) w.z = lerp(w.z, w.surf, 0.35);
    if (w.bumpA) { w.bumpT += DT; const k = w.bumpT; w.bz = w.bumpA * Math.abs(Math.sin(k * 11)) * Math.exp(-k * 7); if (k > 0.7) { w.bumpA = 0; w.bz = 0; } }
    const s = Math.cos(w.dir) - Math.sin(w.dir); if (Math.abs(s) > 0.2) w.face = s > 0 ? 1 : -1;
    // tacks on floor
    if (w.isStanding() && this.tackAreas.length) for (const ta of this.tackAreas) if (ta.n > 0 && dist(w.x, w.y, ta.x, ta.y) < ta.r && w.z < w.surf + 3) { w.soleT = (w.soleT || 0) + DT; if (w.soleT > 0.6 && w.tacks.soles < 8 && w.d.look.boots.style !== 'bare') { w.soleT = 0; w.tacks.soles++; ta.n--; } }
  }
  inputVec(w) { const i = w.inp; if (i.wx !== undefined) { const L = Math.hypot(i.wx, i.wy); return L > 0.1 ? { x: i.wx / L, y: i.wy / L } : null; } if (!i.dx && !i.dy) return null; const x = i.dx + i.dy, y = i.dy - i.dx; const L = Math.hypot(x, y); return { x: x / L, y: y / L }; }
  btn(w) { const p = w.inp.pressed; return p.strong ? 3 : p.med ? 2 : p.weak ? 1 : 0; }
  dirHeld(w) { return !!(w.inp.dx || w.inp.dy || (w.inp.wx !== undefined && w.inp.dirFlag)); }
  ctrlStand(w, wv) {
    const R = this.ring, inp = w.inp;
    // movement
    if (wv) { const sp = WALK * (0.8 + w.S.speed / 250) * (w.held ? 0.85 : 1) * (w.stam < 20 ? 0.75 : 1); w.x += wv.x * sp * DT; w.y += wv.y * sp * DT; w.dir = Math.atan2(wv.y, wv.x); w.walkPh += DT * 9; this.footstep(w, false);
      const limp = clamp(w.dmg.legs / w.maxHP * 2.2 - 0.35, 0, 0.8); w.pose = w.held ? Object.assign(walkPose(w.walkPh, 0, 'idle', limp), { fs: 120, fe: 30, bs: 110, be: 40 }) : walkPose(w.walkPh, 0, 'idle', limp); }
    else { const o = this.nearestOpp(w); if (o && dist(w.x, w.y, o.x, o.y) < 6) { const a = Math.atan2(o.y - w.y, o.x - w.x); w.dir += angDiff(w.dir, a) * 0.12; } w.pose = w.held ? breathe(getPose('holdWeapon'), this.time + w.slot) : this.idlePose(w); }
    // ring edges
    const area = w.area;
    if (area === 'ring') {
      const e = R.nearestEdge(w.x, w.y), sd = R.sd(w.x, w.y);
      if (wv && sd > -0.5 && wv.x * e.n.x + wv.y * e.n.y > 0.55) { w.exitT += DT;
        if (e.inner && w.exitT > 0.38) { w.exitT = 0; return this.crossOver(w, e); }
        if (w.exitT > 0.38 && !this.rules.cage && !this.rules.warcage && !(this.tagMode && !w.legal)) { w.exitT = 0; const p = { x: w.x + e.n.x * (R.apronW * 0.55 - sd), y: w.y + e.n.y * (R.apronW * 0.55 - sd) }; return this.startTrans(w, p, 0.5, 'apron', 'stand'); } } else w.exitT = 0;
      this.keepIn(w);
    } else if (area === 'apron') { w.setState('apron'); return; }
    else { // floor
      const sd = R.sd(w.x, w.y), e = R.nearestEdge(w.x, w.y);
      if (wv && !this.pj && sd < R.apronW + 0.75 && -(wv.x * e.n.x + wv.y * e.n.y) > 0.55) { w.exitT += DT; if (w.exitT > 0.3) { w.exitT = 0; const p = { x: w.x - e.n.x * (sd - R.apronW * 0.55), y: w.y - e.n.y * (sd - R.apronW * 0.55) }; return this.startTrans(w, p, 0.55, 'climb', 'apron'); } } else w.exitT = 0;
      this.keepIn(w);
    }
    // buttons
    const b = this.btn(w), p = inp.pressed;
    if (p.taunt) { if ((w.tacks.skin > 2 || w.tacks.soles > 2) && !this.oppNear(w, 2.2)) return w.setState('tacks'); const lad = this.objNear(w, 'ladder', 1.0, 'setup'); if (lad && !lad.climber) { lad.state = 'held'; lad.holder = w; w.held = lad; this.sfx('ladder', 0.5); return; } return this.taunt(w); }
    if (p.use) return this.useAction(w, wv);
    if (p.run) { if (w.held && w.held.type !== 'chair' && w.held.type !== 'tube') { this.dropHeld(w); } w.rebounds = 0; const d = wv || w.fv(); w.dir = Math.atan2(d.y, d.x); w.stam -= 1.5; return w.setState('run'); }
    if (p.pin) { if (this.ry && royalUse(this, w)) return; const o = this.downOppNear(w, 1.8); if (o) return this.startPin(w, o); }
    if (b) {
      if (w.held && ['chair', 'tube', 'ladder'].includes(w.held.type)) return this.startAtk(w, 'swing', b);
      if (w.held && w.held.type === 'tacks') return this.spillTacks(w);
      if (w.held && w.held.type === 'table') return this.setupObj(w);
      const tgt = this.targetFor(w);
      if (tgt) {
        const o = tgt.o;
        if (tgt.kind === 'ground' && o.onTable && o.onTable.state === 'setup' && b >= 2) { this.banner('SPLASH THROUGH THE TABLE!', '#ffd23c'); return this.startDive(w, o, 'diveSplash' in MOVES ? 'diveSplash' : w.set.topDown, false); }
        if (tgt.kind === 'ground') return this.groundMove(w, o, b);
        if (tgt.kind === 'corner') { const id = b === 3 ? w.set.cnC : b === 2 ? w.set.cnC : w.set.cnA; return this.startPair(w, o, id, { corner: true }); }
        if (tgt.kind === 'top' && b >= 2 && o.d && o.d.sells && o.d.sells.slamOff && chance(o.d.sells.slamOff)) return this.startPair(w, o, 'slamOffTop', {}); // Ric Flair (2008) gets slammed off the top
        if (tgt.kind === 'top') { if (b >= 2) return this.startPair(w, o, w.set.topGr, { fromTop: true }); }
        if (tgt.kind === 'back' && b) return this.startLockup(w, o, 'back');
      }
      return this.startAtk(w, 'strike', b);
    }
    // auto lock-up on contact
    if (wv) for (const o of this.oppsOf(w)) {
      if (o.area !== w.area && !(o.area !== 'floor' && w.area !== 'floor')) continue; if (!['stand', 'run'].includes(o.state) || o.state === 'run') continue;
      const d = dist(w.x, w.y, o.x, o.y); if (d < 0.95 && (wv.x * (o.x - w.x) + wv.y * (o.y - w.y)) / d > 0.6 && !w.held && !o.held && Math.abs(w.z - o.z) < 8) {
        const back = Math.abs(angDiff(o.dir, Math.atan2(w.y - o.y, w.x - o.x))) > 2.0; return this.startLockup(w, o, back ? 'back' : 'front'); }
    }
  }
  /** Phase 5 selling: the standing pose leans toward a hunched 'clutching the worked-over part' pose as damage builds, and breathing
   *  gets heavier with low stamina; fired-up wrestlers stand tall and bounce */
  idlePose(w) { const dr = w.dmgRatio(), d = w.dmg; const tired = clamp((45 - w.stam) / 45, 0, 1);
    if (w.fired > 0) return breathe(getPose({ $: 'stance', t: 4, fs: 60, fe: 100, bs: 50, be: 110 }), this.time * 1.8 + w.slot, 1.6);
    const k = clamp((dr - 0.32) * 1.7 + tired * 0.35, 0, 0.85); let p = getPose('stance');
    if (k > 0.02) { const part = d.head >= d.body && d.head >= d.legs && d.head >= d.arms ? 'hurtHead' : d.legs > d.body && d.legs >= d.arms ? 'hurtLeg' : d.arms > d.body ? 'hurtArm' : 'hurtBody'; p = mixPose(p, getPose(part), k); }
    return breathe(p, this.time + w.slot, 1 + tired * 1.4 + k * 0.6); }
  oppNear(w, r) { return this.oppsOf(w).some(o => dist(w.x, w.y, o.x, o.y) < r && !o.isDown()); }
  downOppNear(w, r, any) { let best = null, bd = r; for (const o of this.oppsOf(w)) { if (o.state !== 'down') continue; if (o.area === 'floor' && !this.rules.fca && !any) continue; if (w.area !== o.area && !(w.area !== 'floor' && o.area !== 'floor')) continue; const d = dist(w.x, w.y, o.x, o.y); if (d < bd) { bd = d; best = o; } } return best; }
  objNear(w, type, r, state) { let best = null, bd = r; for (const o of this.objects) { if (type && o.type !== type) continue; if (state && o.state !== state) continue; if (!state && !['floor', 'setup'].includes(o.state)) continue; const d = dist(w.x, w.y, o.x, o.y); if (d < bd && Math.abs((o.z || 0) - w.surf) < 6) { bd = d; best = o; } } return best; }
  targetFor(w) { // what the wrestler would hit/grab in front
    const f = w.fv(); let best = null, bs = 1e9;
    for (const o of this.oppsOf(w)) {
      const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy); if (d > 1.9) continue; const fwd = (dx * f.x + dy * f.y) / (d || 1);
      if (o.state === 'down' && d < 1.7 && (o.area === w.area || (o.area !== 'floor' && w.area !== 'floor'))) { if (d < bs) { bs = d; best = { kind: 'ground', o }; } continue; }
      if (fwd < 0.35) continue;
      if (o.state === 'cornered' && d < 1.4) { if (d < bs) { bs = d; best = { kind: 'corner', o }; } continue; }
      if (o.state === 'top' && d < 1.5) { if (d < bs) { bs = d; best = { kind: 'top', o }; } continue; }
      if (['stand', 'stun', 'atk', 'taunt', 'tacks'].includes(o.state) && d < 1.05 && Math.abs(angDiff(o.dir, Math.atan2(w.y - o.y, w.x - o.x))) > 2.0) { if (d < bs) { bs = d; best = { kind: 'back', o }; } }
    }
    return best;
  }
  keepIn(w) { const R = this.ring, a = w.area; let p;
    if (a === 'ring' && !['trans'].includes(w.state)) p = R.clampTo(w.x, w.y, -0.32); else if (a === 'floor') { p = R.clampTo(w.x, w.y, R.floorLimit()); const sd = R.sd(p.x, p.y); if (sd < R.apronW + 0.28) { const e = R.nearestEdge(p.x, p.y); p.x += e.n.x * (R.apronW + 0.28 - sd); p.y += e.n.y * (R.apronW + 0.28 - sd); } } else return;
    w.x = p.x; w.y = p.y; }
  startTrans(w, p, dur, kind, endState) { w.setState('trans', { tr: { x0: w.x, y0: w.y, z0: w.z, x1: p.x, y1: p.y, dur, kind, end: endState } }); w.dir = Math.atan2(p.y - w.y, p.x - w.x); }
  /** roll a downed opponent from the floor back under the bottom rope (CPU uses it once a match needs a pinfall in the ring) */
  rollIn(att, def) { if (def.area !== 'floor' || def.state !== 'down') return false; const e = this.ring.nearestEdge(def.x, def.y); const sd = this.ring.sd(def.x, def.y); const p = { x: def.x - e.n.x * (sd + 1.0), y: def.y - e.n.y * (sd + 1.0) };
    this.startTrans(def, p, 0.8, 'roll', 'down'); def.tr.after = () => { def.downT = 1.4; def.downFace = 'up'; }; this.pop(att, 'ROLLS HIM IN', '#cdd'); return true; }
  /** Phase 5: roll / shove a downed opponent out under the bottom rope to the floor (high-flyers set up their dives this way) */
  rollOut(att, def) { const R = this.ring; if (def.area !== 'ring' || def.state !== 'down' || this.pinsInvolve(def) || R.multi) return false; const e = R.nearestEdge(def.x, def.y), sd = R.sd(def.x, def.y); if (sd < -2.0) return false;
    const p = { x: def.x + e.n.x * (-sd + R.apronW + 0.85), y: def.y + e.n.y * (-sd + R.apronW + 0.85) }; this.startTrans(def, p, 0.75, 'rollOut', 'down');
    def.tr.after = () => { def.downT = 2.8 + def.dmgRatio(); def.downFace = 'up'; this.thud(def, 0.8); }; this.pop(att, chance(0.5) ? 'ROLLS HIM OUT!' : 'TO THE FLOOR!', '#cdd'); this.heat = clamp(this.heat + 0.04, 0, 1); return true; }
  /** multi-leg walk (WarCage entrants): each leg {x,y,z,dur,pose} is walked in a straight line; the state ends after the last leg */
  updWalkLegs(w) { const tr = w.tr; let L = tr.legs[tr.i]; tr.lt = (tr.lt || 0) + DT; const k = clamp(tr.lt / L.dur, 0, 1); w.x = lerp(L.x0, L.x, k); w.y = lerp(L.y0, L.y, k); w.z = lerp(L.z0, L.z, k) + (L.step ? Math.sin(k * Math.PI) * 3 : 0);
    w.dir = Math.atan2(L.y - L.y0, L.x - L.x0); w.face = Math.cos(w.dir) >= 0 ? 1 : -1; w.walkPh = (w.walkPh || 0) + DT * 9; w.pose = L.pose === 'duck' ? getPose({ $: 'crouch', t: 45 }) : walkPose(w.walkPh);
    if (k >= 1) { tr.i++; tr.lt = 0; if (tr.i >= tr.legs.length) { w.setState(tr.end); return; } const N = tr.legs[tr.i]; N.x0 = w.x; N.y0 = w.y; N.z0 = w.z; } }
  updTrans(w) { if (w.tr && w.tr.legs) return this.updWalkLegs(w); const tr = w.tr, k = clamp(w.t / tr.dur, 0, 1); w.x = lerp(tr.x0, tr.x1, k); w.y = lerp(tr.y0, tr.y1, k); if (tr.kind === 'rollOut') { // roll under the bottom rope across the apron, then drop to the floor mats
      const q = Math.max(0, (k - 0.62) / 0.38); w.z = q > 0 ? tr.z0 * (1 - q * q) : tr.z0; w.pose = getPose({ $: 'rollSide', r: -60 - 320 * Math.min(1, k / 0.62) }); if (k >= 1) { w.setState(tr.end); if (tr.after) tr.after(); } return; } const zt = this.ring.area(tr.x1, tr.y1) === 'floor' ? 0 : RING_Z; w.z = lerp(tr.z0, zt, k) + Math.sin(k * Math.PI) * (tr.kind === 'climb' ? 6 : 4);
    w.pose = tr.kind === 'climb' ? getPose('climb') : getPose({ $: 'crouch', t: 50 }); if (k >= 1) { w.setState(tr.end); if (tr.end === 'apron') { w.z = RING_Z; } if (tr.after) tr.after(); } }
  updApron(w) {
    const R = this.ring, wv = this.inputVec(w); w.z = RING_Z;
    if (this.tagMode && !w.legal) { // tag partner waiting
      const lg = this.activeOf(w.team)[0]; const reach = lg && lg.area === 'ring' && dist(lg.x, lg.y, w.x, w.y) < 2.2; w.pose = reach ? getPose('apron') : breathe(getPose({ $: 'idle', fs: 30, bs: -10 }), this.time + w.slot);
      if (lg) w.dir = Math.atan2(lg.y - w.y, lg.x - w.x); return; }
    w.pose = breathe(getPose('stance'), this.time);
    const e = R.nearestEdge(w.x, w.y);
    if (wv) { const d = wv.x * e.n.x + wv.y * e.n.y; w.exitT += DT;
      if (w.exitT > 0.25) { w.exitT = 0; if (d > 0.4) { const p = { x: w.x + e.n.x * 1.25, y: w.y + e.n.y * 1.25 }; return this.startTrans(w, p, 0.45, 'drop', 'stand'); } if (d < -0.4) { const p = { x: w.x - e.n.x * 1.4, y: w.y - e.n.y * 1.4 }; return this.startTrans(w, p, 0.6, 'enter', 'stand'); } } }
    if (w.inp.pressed.use) { const p = { x: w.x - e.n.x * 1.4, y: w.y - e.n.y * 1.4 }; return this.startTrans(w, p, 0.6, 'enter', 'stand'); }
    // Phase 5: off the apron — dive onto a man on the floor (STRONG/MED), or springboard / slingshot back in at a man in the ring (STRONG)
    const b = this.btn(w); if (b >= 2 && !this.ry && !this.rules.cage && !this.rules.warcage) { let fo = null, fd = 5.5, ri = null, rd = 6; for (const o of this.oppsOf(w)) { const d = dist(w.x, w.y, o.x, o.y); if (o.area === 'floor' && d < fd && !o.busy()) { fd = d; fo = o; } else if (o.area === 'ring' && d < rd && !o.busy()) { rd = d; ri = o; } }
      if (fo) { const id = MOVES[w.set.outDive] && !MOVES[w.set.outDive].spring ? w.set.outDive : 'plancha'; w.stats.moves.add('apronDive'); return this.startDive(w, fo, id, true, { from: 'apron' }); }
      if (ri && b === 3 && !this.rope.none) return this.startSpring(w, e, ri, true); }
  }
  /** Sabu-style run up the ropes: second rope, top rope, perched and ready to fly (two strides, ~0.36 s) */
  startRunClimb(w, ci) { const R = this.ring; const p1 = R.cornerInside(ci, 0.95), p2 = R.cornerInside(ci, 0.42); w.setState('runClimb', { rc: { ci, x0: w.x, y0: w.y, p1, p2 } }); w.cornerI = ci; w.dir = Math.atan2(p2.y - w.y, p2.x - w.x); this.sfx('rope', 0.5); w.stats.moves.add('runClimb'); this.heat = clamp(this.heat + 0.04, 0, 1); }
  updRunClimb(w) { const C = w.rc, R = this.ring; const t = w.t; const A = 0.17, B = 0.36;
    if (t < A) { const k = t / A; w.x = lerp(C.x0, C.p1.x, k); w.y = lerp(C.y0, C.p1.y, k); w.z = RING_Z + Math.sin(k * Math.PI * 0.5) * 12; w.pose = getPose('ropeStep'); }
    else { const k = clamp((t - A) / (B - A), 0, 1); if (!C.s2) { C.s2 = true; for (const e of [R.edges[C.ci], R.edges[(C.ci - 1 + R.edges.length) % R.edges.length]]) if (e) this.ropeHit(w, e, 0.55, { u: e.a === R.verts[C.ci] ? 0.1 : 0.9, silent: e !== R.edges[C.ci], src: 'run-climb' }); }
      w.x = lerp(C.p1.x, C.p2.x, k); w.y = lerp(C.p1.y, C.p2.y, k); w.z = RING_Z + 12 + (TOP_Z - 12) * k + Math.sin(k * Math.PI) * 4; w.pose = mixPose(getPose('ropeStep'), getPose('perch'), k); }
    if (t >= B) { w.z = RING_Z + TOP_Z; const o = this.nearestOpp(w); if (o) w.dir = Math.atan2(o.y - w.y, o.x - w.x); w.setState('top', { quick: true }); } }
  /** springboard: step onto the ropes (they sag under him), then launch — over the top to a man on the floor (outside dive) or back
   *  into the ring at the nearest opponent (Springboard slot). From the apron (fromApron) it is a slingshot into the ring. */
  startSpring(w, e, tgt, fromApron) { const sd = this.ring.sd(w.x, w.y); w.setState('spring', { sp: { e, tgt, fromApron, x0: w.x, y0: w.y, z0: w.z, x1: w.x + e.n.x * (-0.12 - sd), y1: w.y + e.n.y * (-0.12 - sd) } }); w.dir = Math.atan2(e.n.y, e.n.x); w.stats.moves.add('springboard');
    this.ropeHit(w, e, 1.15, { v: 0.75, src: 'springboard' }); this.heat = clamp(this.heat + 0.05, 0, 1); }
  updSpring(w) { const S = w.sp, k = clamp(w.t / 0.24, 0, 1); w.x = lerp(S.x0, S.x1, k); w.y = lerp(S.y0, S.y1, k); w.z = lerp(S.z0, RING_Z + 17, Math.sin(k * Math.PI * 0.5)) - Math.sin(k * Math.PI) * 3; w.pose = mixPose(getPose('squat'), getPose('ropeStep'), k);
    if (k < 1) return; const e = S.e, R = this.ring; let tgt = S.tgt; let id;
    const out = !S.fromApron && (tgt && tgt.area === 'floor' || (!tgt && this.oppsOf(w).some(o => o.area === 'floor' && ((o.x - w.x) * e.n.x + (o.y - w.y) * e.n.y) > 0.4 && dist(o.x, o.y, w.x, w.y) < 6.5)));
    if (out) { tgt = tgt || this.oppsOf(w).filter(o => o.area === 'floor').sort((a, b) => dist(a.x, a.y, w.x, w.y) - dist(b.x, b.y, w.x, w.y))[0]; id = MOVES[w.set.outDive] && MOVES[w.set.outDive].cat === 'outsideDive' ? w.set.outDive : 'springTope'; if (!MOVES[id].spring && !['outMoon', 'corkPlancha'].includes(MOVES[id].dive)) id = 'springTope'; }
    else { if (!tgt || tgt.area === 'floor') { let bd = 7; tgt = null; for (const o of this.oppsOf(w)) { const d = dist(w.x, w.y, o.x, o.y); if (o.area === 'ring' && d < bd && !o.busy()) { bd = d; tgt = o; } } } id = MOVES[w.set.spring] ? w.set.spring : 'springCrossbody'; }
    this.startDive(w, tgt, id, true, { from: 'spring' }); }
  /** WarCage: climb over the ropes between the two rings */
  crossOver(w, e) { const R = this.ring, sd = R.sd(w.x, w.y); const d = 2 * R.apronW - sd + 0.75; const p = { x: w.x + e.n.x * d, y: w.y + e.n.y * d }; this.startTrans(w, p, 0.85, 'climb', 'stand'); w.tr.cross = true; this.ropeHit(w, e, 0.35, { v: 0.4, noBob: true, src: 'cross-over' }); }
  useAction(w, wv) {
    const R = this.ring;
    if (this.ry && royalUse(this, w)) return; // battle royal: dump a downed man over the top
    if (this.asy && asyUse(this, w)) return; // Steel Asylum: pull a climber off the wall, or climb the cage
    if (this.pj && pjUse(this, w, wv)) return; // Punjabi Prison: ask a ref to open a door, go through it, climb a cage, pull a climber down
    // contest a ladder someone else is climbing: tip it over (power + how much it already wobbles) or shake it
    if (!w.held) { const tl = this.objects.find(o => o.type === 'ladder' && o.state === 'setup' && (o.climber || o.climber2) && o.climber !== w && o.climber2 !== w && dist(w.x, w.y, o.x, o.y) < 1.4 && Math.abs(o.z - w.surf) < 6);
      if (tl) { w.setState('atk', { atk: { id: '_shove', a: shoveAnim(), hit: true } }); w.dir = Math.atan2(tl.y - w.y, tl.x - w.x); if (chance((0.1 + w.S.power / 500 + (tl.wobble || 0) * 0.35) * this.lateK())) this.tipLadder(tl, w); else this.shakeLadder(tl, w, 0.4); return; } }
    // stop an escape: drag them back in
    if (!w.held) { const esc = this.oppsOf(w).find(o => (o.state === 'doorExit' || (o.state === 'climbCage' && o.cz < CAGE_TOP - 14)) && dist(w.x, w.y, o.x, o.y) < 1.5); if (esc) { w.stats.moves.add('pullBack'); return this.pullBack(esc, w); } }
    // lay a downed opponent on a set-up table
    if (!w.held) { const o = this.downOppNear(w, 1.8, true); const T = o && this.objects.find(t => t.type === 'table' && t.state === 'setup' && dist(t.x, t.y, o.x, o.y) < this.tableReach() && Math.abs(t.z - o.base) < (this.urgency() > 0.5 ? 20 : 6) /* late: lift them up onto a table on the apron / in the ring */ && !this.all.some(x => x.onTable === t));
      if (o && T) { const dT = this.rules.tables ? 0.7 + o.dmgRatio() * 3.4 + this.urgency() * 2 : 2.6; /* Tables Match: a fresh opponent rolls straight off */ o.onTable = T; o.x = T.x; o.y = T.y; o.downT = Math.max(o.downT, dT); o.downFace = 'up'; o.setState('down', { downT: Math.max(o.downT, dT), downFace: 'up', fall: 0.3 }); o.onTable = T; this.pop(w, 'ON THE TABLE!', '#ffd23c'); this.sfx('tableset', 0.8); this.heat = clamp(this.heat + 0.1, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); return; } }
    if (reaperUse(this, w)) return; // Reaper's Room: out through the door in the round wall (escape: Door only)
    if (w.held) { const h = w.held;
      if (w.area === 'floor' && R.sd(w.x, w.y) < R.apronW + 1.2 && (wv ? (() => { const e = R.nearestEdge(w.x, w.y); return -(wv.x * e.n.x + wv.y * e.n.y) > 0.3; })() : false)) { const e = R.nearestEdge(w.x, w.y); h.state = 'floor'; h.holder = null; w.held = null; const sd = R.sd(w.x, w.y); h.x = w.x - e.n.x * (sd + 1.2); h.y = w.y - e.n.y * (sd + 1.2); h.z = RING_Z; this.sfx(h.type === 'ladder' ? 'ladder' : 'chair', 0.5); return; }
      if (h.type === 'table' || h.type === 'ladder') return this.setupObj(w);
      if (h.type === 'tacks') return this.spillTacks(w);
      return this.dropHeld(w); }
    const lad = this.objNear(w, 'ladder', 1.1, 'setup'); if (lad && (!lad.climber || !lad.climber2) && w.area !== 'floor' && (!this.rules.ladder || this.ladderUnderItem(lad) || lad.climber || lad.climber2) && this.startClimbLadder(w, lad)) return;
    const o = this.objNear(w, null, 1.0); if (o && (o.state === 'floor' || (o.type === 'ladder' && o.state === 'setup' && !o.climber && !o.climber2 && (w.area === 'floor' || (this.rules.ladder && !this.ladderUnderItem(o)))) || (o.type === 'table' && o.state === 'setup' && this.rules.tables && !this.all.some(x => x.onTable === o)))) { o.state = 'held'; o.wobble = 0; /* a ladder stood up in the wrong spot folds back up when picked up */ o.holder = w; w.held = o; this.sfx('menu', 0.4); return; }
    if (this.tagMode && w.legal && w.area === 'ring') { const ci = w.team === 0 ? R.cornerA : R.cornerB; const v = R.verts[ci]; if (dist(w.x, w.y, v.x, v.y) < 1.9) { const mate = this.teams[w.team].filter(m => !m.legal && m.state === 'apron' && !m.out).sort((a, b) => dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y))[0]; if (mate) return this.tag(w, mate); } }
    // blue cage corner door: right beside the turnbuckle, so pushing toward the door side (or facing it) goes for the door, toward the corner climbs the buckle
    if (w.area === 'ring' && this.rules.cage && this.door && this.door.exit && ['both', 'door'].includes(this.rules.escape) && this.nearDoor(w, 1.0) && this.cornerDoorPick(w, wv) && this.startDoorExit(w)) return;
    if (w.area === 'ring') { const c = R.nearestCorner(w.x, w.y); if (c.d < 1.5) { const p0 = R.cornerInside(c.i, 0.42); w.tx0 = w.x; w.ty0 = w.y; w.tx1 = p0.x; w.ty1 = p0.y; w.dir = Math.atan2(-p0.y, -p0.x); w.cornerI = c.i; return w.setState('climbTop'); }
      if (this.rules.cage && ['both', 'door'].includes(this.rules.escape) && this.nearDoor(w) && R.sd(w.x, w.y) > -0.9 && this.startDoorExit(w)) return;
      if ((this.rules.cage || this.rules.warcage) && !this.pj && R.sd(w.x, w.y) > -0.7) { const e = R.nearestEdge(w.x, w.y); if (e.inner) return this.crossOver(w, e); w.cageE = e; w.dir = Math.atan2(e.n.y, e.n.x); w.cz = 0; return w.setState('climbCage'); }
      const e = R.nearestEdge(w.x, w.y), sd = R.sd(w.x, w.y); if (sd > -0.6 && !this.rules.cage && !this.rules.warcage && !(this.tagMode && !w.legal)) { const p = { x: w.x + e.n.x * (R.apronW * 0.55 - sd), y: w.y + e.n.y * (R.apronW * 0.55 - sd) }; return this.startTrans(w, p, 0.5, 'apron', 'apron'); } }
    if (w.area === 'floor' && R.isRingside(w.x, w.y) && (this.rules.weapons || this.rules.ladder || this.rules.tables)) { const e = R.nearestEdge(w.x, w.y); w.dir = Math.atan2(-e.n.y, -e.n.x); return w.setState('reach'); }
  }
  underRing(w) { const ws = this.cfg.rules.weaponSet || {}; const types = ['chair', 'tube', 'tacks', 'table', 'ladder'].filter(t => ws[t] !== false && !(this.pj && t === 'ladder')); /* Punjabi Prison: no ladders to climb out with */ if (this.rules.ladder && !types.includes('ladder')) types.push('ladder'); if (!types.length) return; const t = this.rules.tables && chance(0.75) && (this.objects.filter(o => o.type === 'table' && o.state !== 'broken').length < 10 || !this.objects.some(o => o.type === 'table' && (o.state === 'floor' || o.state === 'setup') && this.ring.area(o.x, o.y) === 'floor')) ? 'table' : (w.d && w.d.favWeapon && types.includes(w.d.favWeapon) && chance(0.8)) ? w.d.favWeapon : pick(types); /* Tables Match: mostly tables, but don't pile up dozens; a wrestler's signature weapon (Team 3D: tables) most of the time */ const o = this.addObj(t, w.x, w.y, 'held'); if (t === 'ladder') o.size = chance(0.3) ? 'tall' : 'std'; const fav = !!(w.d && w.d.favWeapon === t); if (fav && w.d.weaponSkin) o.skin = w.d.weaponSkin; /* Abyss 2010: his tube is Janice, the nail board */ else if (t === 'tube' && this.arena && this.arena.extremeProps) o.skin = chance(0.6) ? 'kendo' : 'bwbat'; /* ECW (2007) arena (extremeProps): kendo sticks + barbed-wire bats instead of light tubes */ o.holder = w; w.held = o; this.pop(w, t === 'table' && w.d && w.d.tableCall ? w.d.tableCall : fav && w.d.weaponCall ? w.d.weaponCall : o.skin === 'kendo' ? 'KENDO STICK!' : o.skin === 'bwbat' ? 'BARBED WIRE BAT!' : t.toUpperCase() + '!', '#ffd23c'); if (t === 'table' && w.d && w.d.tableCall) this.heat = clamp(this.heat + 0.08, 0, 1); this.heat = clamp(this.heat + 0.06, 0, 1); this.sfx(t === 'ladder' ? 'ladder' : t === 'tacks' ? 'tacks' : 'chair', 0.5); }
  dropHeld(w) { const h = w.held; if (!h) return; h.state = 'floor'; h.holder = null; const f = w.fv(); h.x = w.x + f.x * 0.6; h.y = w.y + f.y * 0.6; h.z = w.surf; w.held = null; }
  setupObj(w) { const h = w.held; const f = w.fv(); h.state = 'setup'; h.holder = null; h.x = w.x + f.x * 0.95; h.y = w.y + f.y * 0.95; h.z = this.ring.area(h.x, h.y) === 'floor' ? 0 : RING_Z; h.dir = w.dir; w.held = null; if (h.z === 0) { const q = this.ring.clampTo(h.x, h.y, this.ring.floorLimit() - 0.4); h.x = q.x; h.y = q.y; } /* never stood up out past the barricade */ this.sfx(h.type === 'ladder' ? 'ladder' : 'tableset', 0.6); if (this.ring.area(h.x, h.y) === 'apron') { const e = this.ring.nearestEdge(h.x, h.y); h.x -= e.n.x * 1.2; h.y -= e.n.y * 1.2; h.z = RING_Z; } }
  spillTacks(w) { const h = w.held; const f = w.fv(); const x = w.x + f.x * 1.2, y = w.y + f.y * 1.2; this.tackAreas.push({ x, y, r: 0.85, n: 60, seed: Math.random() * 1000, z: this.ring.area(x, y) === 'floor' ? 0 : RING_Z }); this.objects.splice(this.objects.indexOf(h), 1); w.held = null; this.sfx('tacks'); this.pop(w, 'THUMBTACKS!', '#e8eef4'); this.heat = clamp(this.heat + 0.12, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); }
  taunt(w) { if (w.d.hulkUp && !(w.fired > 0) && (w.firedN || 0) < 2 && this.heat > 0.4 && w.dmgRatio() > 0.45 && this.clock >= 60) return this.hulkUp(w); // Hogan: a taunt while beaten down with the crowd hot = hulk up
    const id = w.set.taunt || 'tRaise'; w.tauntMove = MOVES[id] ? id : 'tRaise'; w.tauntDone = false; w.setState('taunt'); }
  tag(w, mate) {
    const R = this.ring, ci = w.team === 0 ? R.cornerA : R.cornerB; const spot = mate.apronSpot; mate.apronSpot = null;
    mate.legal = true; w.legal = false; w.apronSpot = spot; this.pop(w, 'TAG!', '#7cf');
    if (mate.ctrl === 'cpu' && w.ctrl !== 'cpu' && this.cfg.followLegal !== false) { mate.ctrl = w.ctrl; mate.brain = null; w.ctrl = 'cpu'; w.brain = new (w.brainClass || Brain)(w); }
    else if (w.ctrl !== 'cpu' && mate.ctrl === 'cpu' && !mate.brain) mate.brain = new Brain(mate);
    const ip = R.cornerInside(ci, 1.2); this.startTrans(mate, ip, 0.7, 'enter', 'stand');
    this.startTrans(w, spot, 0.8, 'apron', 'apron'); this.ropeHit(w, this.ring.nearestEdge(w.x, w.y), 0.35, { v: 0.4, noBob: true, src: 'to-apron' }); this.heat = clamp(this.heat + 0.05, 0, 1);
  }
  // ---------------- running / whips ----------------
  ctrlRun(w, wv) {
    const R = this.ring; const f = w.fv(); const sp = RUN * (0.82 + w.S.speed / 300) * (w.rebounds ? (w.ropeK || 1) : 1);
    if (wv) { const dd = wv.x * f.x + wv.y * f.y; if (dd < -0.55) { w.setState('stand'); return; } w.dir += clamp(angDiff(w.dir, Math.atan2(wv.y, wv.x)), -2.2 * DT, 2.2 * DT); }
    w.x += f.x * sp * DT; w.y += f.y * sp * DT; w.walkPh += DT * 14; w.pose = walkPose(w.walkPh, 1); w.stam -= DT * 2.2; this.footstep(w, true);
    if (w.area === 'ring') { const e = R.nearestEdge(w.x, w.y), sd = R.sd(w.x, w.y);
      if (sd > -0.42 && f.x * e.n.x + f.y * e.n.y > 0) { // at ropes
        const outT = this.oppsOf(w).find(o => o.area === 'floor' && R.sd(o.x, o.y) < R.apronW + 4.5 && dist(w.x, w.y, o.x, o.y) < 5.6 && ((o.x - w.x) * e.n.x + (o.y - w.y) * e.n.y) > 0.5);
        if (outT && !this.ry && (w.inp.pressed.strong || w.inp.pressed.med || (this.time - (w.pressT.strong || -9) < 0.3))) return MOVES[w.set.outDive] && MOVES[w.set.outDive].spring ? this.startSpring(w, e, outT) : this.startDive(w, outT, w.set.outDive, true);
        if (w.springQ && !this.rope.noRebound) { w.springQ = false; return this.startSpring(w, e, outT || null); }
        this.rebound(w, e); if (w.state !== 'run') return; }
      this.keepIn(w);
    } else this.keepIn(w);
    if (w.stam < 4 || w.rebounds > 4) return w.setState('stand');
    if (w.inp.pressed.use && w.area === 'ring' && !this.ry && !this.rules.cage && !this.rules.warcage && !(this.tagMode && !w.legal)) { // Phase 5 aerial: USE while running
      const c = R.nearestCorner(w.x, w.y); const cd = R.cornerDir(c.i); const toC = (c.v.x - w.x) * f.x + (c.v.y - w.y) * f.y; if (c.d < 2.6 && toC > 0.5 * c.d && !this.objects.some(o => o.state === 'setup' && dist(o.x, o.y, c.v.x, c.v.y) < 1.2)) return this.startRunClimb(w, c.i); // Sabu-style: up the ropes in two strides
      const e = R.nearestEdge(w.x, w.y); if (R.sd(w.x, w.y) > -2.6 && f.x * e.n.x + f.y * e.n.y > 0.5 && !this.rope.none) { w.springQ = true; } else return w.setState('stand'); }
    if (w.inp.pressed.pin) return w.setState('stand');
    this.checkRunContact(w, false);
  }
  /** running / whipped into a side with nothing to bounce off: barbed wire snags and cuts you; no ropes = you pull up at
   *  the edge when running, or get sent tumbling out to the floor when whipped (inside a cage/structure you crash at the edge) */
  ropeless(w, e) { const rs = this.rope, R = this.ring, whipped = w.state === 'whipped'; const sd = R.sd(w.x, w.y); w.x -= e.n.x * (sd + 0.35); w.y -= e.n.y * (sd + 0.35); w.rebounds = 0;
    if (rs.hurts) { this.ropeHit(w, e, 0.8, { v: 0.9, src: 'barbed-rope' }); this.sfx('wire'); this.hurt(w, null, 'body', whipped ? 6 : 4); this.bleedMaybe(w, whipped ? 0.4 : 0.25); this.pop(w, 'CAUGHT IN THE WIRE!', '#f66'); this.heat = clamp(this.heat + 0.06, 0, 1);
      if (whipped) w.setState('down', { downT: 1.5, downFace: 'up', fall: 0.3 }); else w.setState('stun', { stunT: 0.7, stunPose: 'reel' }); return; }
    const boxed = this.cage || this.asy || this.rules.warcage || this.ch || (e.inner && R.multi);
    if (!whipped || boxed) { if (whipped) { this.hurt(w, null, 'body', 3); this.thud(w, 0.8); w.setState('down', { downT: 1.2, downFace: 'down', fall: 0.3 }); } else w.setState('stun', { stunT: 0.35, stunPose: 'reel' }); return; }
    const out = R.apronW + 0.95; const p = { x: w.x + e.n.x * (out - R.sd(w.x, w.y)), y: w.y + e.n.y * (out - R.sd(w.x, w.y)) }; this.startTrans(w, p, 0.55, 'roll', 'down');
    w.tr.after = () => { w.downT = 1.8; w.downFace = 'up'; this.hurt(w, null, 'body', 5); this.thud(w, 1.4); this.emit({ type: 'shake', amt: 2 }); };
    this.pop(w, 'OUT TO THE FLOOR!', '#ffd23c'); this.emit({ type: 'crowd', kind: 'ooh' }); this.heat = clamp(this.heat + 0.05, 0, 1); }
  rebound(w, e) { if (this.rope.noRebound) return this.ropeless(w, e); const f = w.fv(); const d = f.x * e.n.x + f.y * e.n.y; const rx = f.x - 2 * d * e.n.x, ry = f.y - 2 * d * e.n.y; w.dir = Math.atan2(ry, rx); w.rebounds++; const rs = this.rope; w.ropeK = rs.bounce; this.ropeHit(w, e, w.state === 'whipped' ? 1.5 : 1.35, { v: rs.sfx + 0.2, src: w.state === 'whipped' ? 'whip-ropes' : 'rope-run' }); if (this.cage || this.asy) this.sfx('cage', 0.4);
    const sd = this.ring.sd(w.x, w.y); w.x -= e.n.x * (sd + rs.push); w.y -= e.n.y * (sd + rs.push);
    if (this.rules.barbed) { this.hurt(w, null, 'body', 4); this.sfx(this.rope.hurts ? 'rope_barbwrap' : 'wire'); if (this.rules.blood && chance(0.25)) this.bleed(w); this.pop(w, 'BARBED WIRE!', '#f66'); this.heat = clamp(this.heat + 0.04, 0, 1); } }
  ctrlWhipped(w) {
    const R = this.ring, f = w.fv(), sp = RUN * 0.95 * (w.rebounds ? (w.ropeK || 1) : 1); w.x += f.x * sp * DT; w.y += f.y * sp * DT; w.walkPh += DT * 14; w.pose = walkPose(w.walkPh, 1); this.footstep(w, true);
    if (w.whipCorner !== undefined) { const p = R.cornerInside(w.whipCorner, 0.55); if (dist(w.x, w.y, p.x, p.y) < 0.35 || R.sd(w.x, w.y) > -0.3) { if (w.d && w.d.sells && flairFlip(this, w)) return; w.x = p.x; w.y = p.y; w.dir = Math.atan2(-p.y, -p.x); w.setState('cornered', { stunT: 2.2 - w.S.recovery / 100 }); this.buckleHit(w, w.whipCorner, 1, { src: 'whip-corner' }); if (this.rules.barbed) { this.hurt(w, null, 'body', 4); this.bleedMaybe(w, 0.2); } return; } }
    else if (R.sd(w.x, w.y) > -0.42) { const e = R.nearestEdge(w.x, w.y); if (f.x * e.n.x + f.y * e.n.y > 0) { this.rebound(w, e); if (w.state !== 'whipped') return; if (w.rebounds > 1) return w.setState('stand'); } }
    if (w.t > 3.5) return w.setState('stand');
    this.keepIn(w); this.checkRunContact(w, true);
  }
  checkRunContact(w, whipped) {
    const f = w.fv();
    for (const o of this.oppsOf(w)) {
      if (o.area !== w.area && !(o.area !== 'floor' && w.area !== 'floor')) continue;
      const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy); if (d > 1.25 || (dx * f.x + dy * f.y) / (d || 1) < 0.3) continue;
      if (o.state === 'down' || o.busy()) continue;
      const now = this.time, rp = Math.max(now - (w.pressT.weak ?? -9) < 0.3 ? 1 : 0, now - (w.pressT.med ?? -9) < 0.3 ? 2 : 0, now - (w.pressT.strong ?? -9) < 0.3 ? 3 : 0);
      const op = Math.max(now - (o.pressT.weak ?? -9) < 0.3 ? 1 : 0, now - (o.pressT.med ?? -9) < 0.3 ? 2 : 0, now - (o.pressT.strong ?? -9) < 0.3 ? 3 : 0);
      if (o.state === 'cornered') { if (rp) { const id = w.set.cnRun; this.runMove(w, o, id); } else { w.setState('stun', { stunT: 0.4, stunPose: 'reel' }); } return; }
      const oFacing = Math.abs(angDiff(o.dir, Math.atan2(w.y - o.y, w.x - o.x))) < 1.2;
      const ot = Math.max(o.pressT.weak ?? -9, o.pressT.med ?? -9, o.pressT.strong ?? -9), wt = Math.max(w.pressT.weak ?? -9, w.pressT.med ?? -9, w.pressT.strong ?? -9);
      if (op && oFacing && o.state !== 'run' && (!rp || ot < wt)) { o.dir = Math.atan2(w.y - o.y, w.x - o.x); this.startPair(o, w, o.set.ctrRun, { counter: true }); o.stats.reversals++; return; }
      if (rp) { const id = rp === 3 ? w.set.runC : rp === 2 ? w.set.runB : w.set.runA; return this.runMove(w, o, id); }
      if (o.state === 'run' || o.state === 'whipped') { w.setState('down', { downT: 0.8, downFace: 'up' }); o.setState('down', { downT: 0.8, downFace: 'up' }); this.impact(w, 0.55, { kg: ((w.d && w.d.weightKg) || 100) + ((o.d && o.d.weightKg) || 100), x: (w.x + o.x) / 2, y: (w.y + o.y) / 2, src: 'collide' }); return; }
      // bump
      w.setState('stun', { stunT: 0.45, stunPose: 'reel' }); o.setState('stun', { stunT: 0.55, stunPose: 'reel', vx: f.x * 2, vy: f.y * 2 }); this.sfx('hit', 0.5); return;
    }
    // ref bump
    const r = this.ref; if (r.state !== 'down' && dist(w.x, w.y, r.x, r.y) < 0.45 && chance(0.15)) { r.state = 'down'; r.downT = 6; this.pop(r, 'REF DOWN!', '#ff8'); this.impact(r, 0.6, { h: 0, kg: 113, src: 'ref' }); this.heat = clamp(this.heat + 0.06, 0, 1); }
  }
  runMove(w, o, id) { const m = MOVES[id]; if (!m) return; const a = anim(id); if (a.kind === 'strike') { w.setState('atk', { atk: { id, a, hit: false, run: true } }); w.dir = Math.atan2(o.y - w.y, o.x - w.x); } else this.startPair(w, o, id, { running: true }); }
  // ---------------- strikes ----------------
  startAtk(w, kind, b) {
    let id; if (kind === 'swing') id = '_swing';
    else { const d = this.dirHeld(w); id = b === 3 ? (w.special > 0 && d && MOVES[w.set.fin2]?.cat === 'strike' ? w.set.fin2 : d ? w.set.strC2 : w.set.strC) : b === 2 ? (d ? w.set.strB2 : w.set.strB) : (d ? w.set.strA2 : w.set.strA); }
    const a = id === '_swing' ? { kind: 'strike', ...anim('jab'), ...swingAnim() } : anim(id); if (!a || a.kind !== 'strike') return;
    const o = this.nearestOpp(w); if (o && dist(w.x, w.y, o.x, o.y) < 2.5) w.dir = Math.atan2(o.y - w.y, o.x - w.x);
    w.setState('atk', { atk: { id, a, hit: false, fin: b === 3 && w.special > 0 && id === w.set.fin2 } }); w.stam -= 0.8 + (MOVES[id]?.tier || 1) * 0.5; this.sfx('whoosh', 0.35);
  }
  updAtk(w) {
    const k = w.atk, a = k.a; const s = sample(a.frames, w.t); w.pose = s.a; w.z = w.surf + (s.ay || 0);
    if (k.run && w.t < a.hit) { const f = w.fv(); w.x += f.x * RUN * 0.7 * DT; w.y += f.y * RUN * 0.7 * DT; this.keepIn(w); }
    // Phase 5 travel strikes (jumping spin kick): at takeoff, square up to the nearest opponent in front and set the leap so the
    // extended leg meets them at a.travel apart (jumps in when they are far, hops back a touch when they are crowding)
    if (a.travel && k.trv === undefined && w.t >= (a.tko || 0)) { const f = w.fv(); let best = null, bd = a.reach + 0.9;
      for (const o of this.oppsOf(w)) { const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy); if (d < bd && (dx * f.x + dy * f.y) / (d || 1) > 0.3 && o.area === w.area) { bd = d; best = o; } }
      if (best) { w.dir = Math.atan2(best.y - w.y, best.x - w.x); k.trv = clamp(bd - a.travel, -0.45, 0.6); } else k.trv = 0.25; k.trvT = Math.max(0.05, a.hit - w.t); }
    if (k.trv && w.t < a.hit) { const f = w.fv(), v = k.trv / k.trvT; w.x += f.x * v * DT; w.y += f.y * v * DT; this.keepIn(w); }
    if (!k.hit && w.t >= a.hit) { k.hit = true; this.strikeHit(w, k); }
    if (w.t >= a.dur) { if (a.aDown) { w.setState('down', { downT: a.aDown, downFace: s.a.r > 30 ? 'down' : 'up' }); } else w.setState('stand'); }
  }
  strikeHit(w, k) {
    if (this.asy && asyStrike(this, w, k)) return; // Steel Asylum: knock a man off the bottom of the wall
    if (this.pj && pjStrike(this, w, k)) return; // Punjabi Prison: knock a low climber off, knock a man in a doorway back in
    const f = w.fv(); const reach = k.a.reach || 1.2; const m = MOVES[k.id] || { tier: 2, dmg: 6, part: 'head', name: 'Weapon Shot' }; const isW = k.id === '_swing';
    let tgt = null, bd = reach + 0.25;
    for (const o of this.oppsOf(w)) { if (o.area !== w.area && !(o.area !== 'floor' && w.area !== 'floor')) continue; const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy); if (d > bd || (dx * f.x + dy * f.y) / (d || 1) < 0.45) continue;
      if (!['stand', 'run', 'stun', 'atk', 'taunt', 'whipped', 'cornered', 'tacks', 'top', 'climbCage', 'climbLadder', 'onLadder', 'grab', 'ladderBrawl', 'cageTop', 'doorExit', 'apron', 'reach', 'pin', 'subA', 'hang'].includes(o.state)) continue; bd = d; tgt = o; }
    // hit the referee by accident
    if (!tgt) { const r = this.ref; if (r.state !== 'down' && dist(w.x, w.y, r.x, r.y) < reach && chance(0.25)) { r.state = 'down'; r.downT = 5; this.pop(r, 'REF DOWN!', '#ff8'); this.sfx('hit'); } return; }
    let dmg = m.dmg; if (isW) { const t = w.held?.type; dmg = t === 'ladder' ? 13 : t === 'tube' ? 11 : 10; }
    if (w.tacks.soles > 0 && /kick|boot|knee/i.test(m.name || '')) dmg += 3;
    if (k.run) dmg *= 1.15; if (w.fired > 0) dmg *= 1.25;
    if (k.fin) { w.special = 0; w.spirit = 45; w.stats.finishers++; dmg *= 1.35; this.banner(this.mvName(w, k.id).toUpperCase() + '!!', '#ffd23c'); this.heat = clamp(this.heat + 0.2, 0, 1); this.emit({ type: 'crowd', kind: 'cheer' }); } else if (!isW) this.sigFinisher(w, k.id);
    if (m.hitSay && !isW) this.pop(w, m.hitSay, '#ffd23c'); // a line that pops as the strike lands (Ric Flair's chop: "WOOO!")
    this.hurt(tgt, w, m.part || 'head', dmg * (0.75 + (w.S.strike || 50) / 200));
    w.stats.strikes++; w.stats.moves.add(k.id); this.momentumTo(w.team, dmg);
    this.sfx(isW ? (w.held?.type === 'tube' ? (w.held.skin === 'kendo' ? 'chop' : 'hit') : w.held?.type === 'ladder' ? 'ladder' : 'chair') : /chop/i.test(m.name || '') ? 'chop' : /kick|boot|knee/i.test(m.name || '') ? 'kick' : 'hit', 0.9);
    this.emit({ type: 'spark', x: tgt.x, y: tgt.y, z: tgt.z + 34 });
    if (isW) { w.stats.weapon++; this.weaponHit(w, tgt); }
    // reactions
    if (tgt.state === 'pin' || tgt.state === 'subA') { if (this.pins && this.pins.att === tgt) this.breakPin(false); else if (this.subs && this.subs.att === tgt) this.endSub(); tgt.setState('stun', { stunT: 0.5, stunPose: 'reel' }); this.pop(w, 'BREAKS IT UP!', '#7cf'); this.heat = clamp(this.heat + 0.1, 0, 1); this.emit({ type: 'crowd', kind: 'pop' }); return; }
    if (this.ry && royalStrikeHit(this, w, tgt, k, m)) return;
    if (tgt.fired > 0 && !k.fin && (m.tier || 1) <= 2 && !isW && tgt.isStanding()) { this.pop(tgt, 'NO-SELL!', '#ffd23c'); this.heat = clamp(this.heat + 0.03, 0, 1); tgt.dir = Math.atan2(w.y - tgt.y, w.x - tgt.x); return; } // fired up: shakes off the light stuff
    if (tgt.state === 'doorExit') return this.pullBack(tgt, w);
    if (tgt.lad && ['climbLadder', 'onLadder', 'grab', 'ladderBrawl'].includes(tgt.state)) { if (tgt.state === 'climbLadder' && (tgt.climbZ || 0) < 14) { this.leaveLadder(tgt); tgt.z = tgt.base; tgt.setState('stun', { stunT: 0.6, stunPose: 'reel' }); return; } if (this.shakeLadder(tgt.lad, w, 0.35 * this.lateK())) return; if (chance(0.45 * this.lateK())) { this.leaveLadder(tgt); return this.knockOff(tgt); } this.pop(tgt, 'HANGS ON!', '#fff'); return; }
    if (['top', 'climbCage', 'cageTop'].includes(tgt.state)) return this.knockOff(tgt);
    if (tgt.state === 'apron') { const R = this.ring, e = R.nearestEdge(tgt.x, tgt.y); tgt.setState('down', { downT: 2, downFace: 'up' }); tgt.x += e.n.x * 1.3; tgt.y += e.n.y * 1.3; tgt.z = 0; this.keepIn(tgt); this.impact(tgt, 0.9, { h: RING_Z, src: 'apron-knock' }); return; }
    if (tgt.state === 'cornered') this.buckleHit(tgt, undefined, k.run ? 1.1 : 0.5, { src: k.run ? 'corner-run' : 'corner-strike' }); // #8: driven into the buckles
    else if (tgt.area === 'ring' && !this.rope.none && this.ring.sd(tgt.x, tgt.y) > -0.5) this.ropeHit(tgt, this.ring.nearestEdge(tgt.x, tgt.y), 0.55, { v: 0.35, noBob: true, src: 'strike-ropes' }); // knocked back into the ropes
    const knock = m.knock || isW || k.run || tgt.state === 'run' || tgt.state === 'whipped' || chance(tgt.dmgRatio() * 0.35 + (m.tier >= 3 ? 0.2 : 0));
    tgt.dir = Math.atan2(w.y - tgt.y, w.x - tgt.x);
    if (knock && !isW && tgt.area === 'ring' && w.area === 'ring' && !this.ry && !this.rules.cage && !this.rules.warcage && !this.ring.multi && w.brain && w.brain.flyer && w.brain.flyer() && this.ring.sd(tgt.x, tgt.y) > -0.95 && chance(0.55)) { const e = this.ring.nearestEdge(tgt.x, tgt.y);
      if (f.x * e.n.x + f.y * e.n.y > 0.35) { tgt.setState('down', { downT: 1 }); this.thud(tgt, 0.5); this.rollOut(w, tgt); this.pop(tgt, 'THROUGH THE ROPES!', '#ffd23c'); if (w.brain) w.brain.divePlan = { until: this.time + 7 }; return; } }
    if (knock && !isW && tgt.d && tgt.d.sells && flairFlop(this, tgt, w, m.tier)) return; // Ric Flair (2008): the Flair Flop (engine/legends08.js)
    if (knock && m.snap && tgt.area === w.area) { // head snaps back, a stagger step away from the boot, then a flat back bump (thud lands with the back)
      tgt.setState('down', { downT: this.downTime(tgt, m.tier || 2) * 0.8 + 0.25, downFace: 'up', fall: 0.42, snapT: 0.16, vx: f.x * 3.2, vy: f.y * 3.2, thudAt: 0.5, thudK: 0.85 }); this.checkLand(tgt, w); }
    else if (knock) { tgt.setState('down', { downT: this.downTime(tgt, m.tier || 2) * 0.8, downFace: 'up', fall: 0.35 }); this.thud(tgt, 0.7); this.checkLand(tgt, w); }
    else { tgt.setState('stun', { stunT: 0.42 + (m.tier || 1) * 0.08, stunPose: m.part === 'body' ? 'reelF' : 'reel', vx: f.x * 1.2, vy: f.y * 1.2 }); }
    if (k.id === '_swing' && w.held && w.held.type === 'tube' && !pjProp(w.held) && !ecwStick(w.held)) { this.shatterTube(w.held, tgt.x, tgt.y, tgt.z + 30, tgt.base); this.pop(tgt, 'LIGHT TUBE SHATTERS!', '#bfefff'); }
    else if (k.id === '_swing' && w.held && w.held.type === 'chair') { w.held.hp--; if (w.held.hp <= 0) { this.pop(w, 'CHAIR BENT!', '#ccc'); } }
  }
  weaponHit(w, t) {
    this.highSpots += 0.3; this.heat = clamp(this.heat + 0.08, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' });
    if (this.rules.dq && this.refSees()) { this.endMatch(1 - w.team, 'Disqualification', [w]); return; }
    const ty = w.held?.type; this.bleedMaybe(t, ty === 'tube' ? (pjProp(w.held) ? 0.3 : w.held.skin === 'kendo' ? 0.2 : 0.7) : ty === 'chair' ? 0.22 : 0.15);
  }
  refSees() { return this.ref.state !== 'down'; }
  knockOff(t) { if (t.lad) this.leaveLadder(t); t.grab = null; if (t.brawl) { const B = t.brawl; const o = B.a === t ? B.b : B.a; if (o) { o.brawl = null; if (o.state === 'ladderBrawl') o.setState('onLadder'); } t.brawl = null; if (this.brawl === B) this.brawl = null; } const zt = t.surf; t.setState('down', { downT: 2.4, downFace: 'up', fall: 0.4 }); t.z = Math.max(t.z, zt); this.hurt(t, null, 'body', 6); this.thud(t, 1.5); this.heat = clamp(this.heat + 0.1, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); this.highSpots += 0.5; }
  // ---------------- lockups ----------------
  startLockup(a, b, type) {
    const L = { a, b, t: 0, type, early: { a: false, b: false }, win: null }; this.lockups.push(L);
    a.setState('lockup'); b.setState('lockup'); const ang = Math.atan2(b.y - a.y, b.x - a.x); a.dir = ang; b.dir = type === 'back' ? ang : ang + Math.PI;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; const sep = type === 'back' ? 0.4 : 0.56; /* collar-and-elbow: hips apart, heads in (no sprite pile-up) */ const a0 = { x: a.x, y: a.y }, b0 = { x: b.x, y: b.y }; a.x = mx - Math.cos(ang) * sep; a.y = my - Math.sin(ang) * sep; b.x = mx + Math.cos(ang) * sep; b.y = my + Math.sin(ang) * sep;
    if (Math.hypot(a0.x - a.x, a0.y - a.y) < 1.2 && Math.hypot(b0.x - b.x, b0.y - b.y) < 1.2) L.bl = { a: { x: a.x, y: a.y, ox: a0.x - a.x, oy: a0.y - a.y }, b: { x: b.x, y: b.y, ox: b0.x - b.x, oy: b0.y - b.y } }; // sprint #7: step into the tie-up (0.15 s) instead of a snap
    a.pressT = {}; b.pressT = {}; this.sfx('hit', 0.3);
    if (a.brain) a.brain.onLockup(L, 'a'); if (b.brain) b.brain.onLockup(L, 'b');
  }
  updLockup(L) {
    L.t += DT; const { a, b } = L; a.pose = getPose('lock'); b.pose = L.type === 'back' ? getPose({ $: 'dazed', t: 14 }) : getPose('lockD');
    const sway = Math.sin(L.t * 9) * 1.2; a.pose.t += sway; b.pose.t -= sway;
    if (L.bl) { const u = Math.min(1, L.t / 0.15), e = 1 - u * u * (3 - 2 * u); for (const [w, o] of [[a, L.bl.a], [b, L.bl.b]]) { w.x = o.x + o.ox * e; w.y = o.y + o.oy * e; } if (u >= 1) L.bl = null; }
    const check = (w, key) => { const p = w.inp.pressed; const b3 = p.strong ? 3 : p.med ? 2 : p.weak ? 1 : 0; const whip = p.run;
      // online guest: lagT = how far behind the host the guest was seeing the match when they pressed (modes/online.js; capped 0.4 s), so the timing is judged on what they saw
      const lt = w.lagT > 0 ? L.t - Math.min(w.lagT, 0.4) : L.t;
      if (!b3 && !whip) return null; if (lt < WIN0) { if (!L.early[key]) { L.early[key] = true; if (w.ctrl !== 'cpu') this.pop(w, 'TOO SOON!', '#f88'); } return null; } if (L.early[key] || lt > WIN1) return null;
      return { b: b3, whip, dir: this.inputVec(w), dirHeld: this.dirHeld(w), at: lt, perfect: Math.abs(lt - SWEET) < 0.055 }; };
    const ra = check(a, 'a'), rb = L.type === 'back' ? null : check(b, 'b'); const rbBack = L.type === 'back' ? check(b, 'b') : null;
    let win = null; // Phase 5: the timing decides it — first good press wins; same frame: closer to the sweet spot (tech breaks a tie)
    if (ra && rb) { const da = Math.abs(ra.at - SWEET) - a.S.tech / 4000, db = Math.abs(rb.at - SWEET) - b.S.tech / 4000; win = da <= db ? ['a', ra] : ['b', rb]; } else if (ra) win = ['a', ra]; else if (rb) win = ['b', rb];
    if (win && win[1].perfect) { const ww = win[0] === 'a' ? a : b; this.pop(ww, 'PERFECT!', '#7cf'); ww.spirit = Math.min(100, ww.spirit + 3); }
    if (L.type === 'back' && rbBack && chance(0.3 + b.S.tech / 300)) { this.endLockup(L); a.setState('stun', { stunT: 0.6, stunPose: 'reelF' }); b.setState('stand'); this.hurt(a, b, 'head', 4); this.sfx('hit'); this.pop(b, 'REVERSAL', '#7cf'); b.stats.reversals++; return; }
    if (win) { this.endLockup(L); const [k, r] = win; const att = k === 'a' ? a : b, def = k === 'a' ? b : a; this.grappleResolve(att, def, r, L.type === 'back' && k === 'a'); return; }
    if (L.t > LOCK_MAX) { this.endLockup(L); const pa = a.S.power + rnd(40), pb = b.S.power + rnd(40); const loser = pa > pb ? b : a, winner = loser === a ? b : a; const f = v2(Math.atan2(loser.y - winner.y, loser.x - winner.x));
      winner.setState('stand'); loser.setState('stun', { stunT: 0.5, stunPose: 'reel', vx: f.x * 2.2, vy: f.y * 2.2 }); }
  }
  endLockup(L) { this.lockups.splice(this.lockups.indexOf(L), 1); }
  grappleResolve(att, def, r, back) {
    if (this.ry && !back && royalGrapple(this, att, def, r)) return;
    if (r.whip && !r.b) return this.whip(att, def, r.dir);
    let slot; const sp = att.special > 0 && r.b === 3;
    if (back) slot = sp && MOVES[att.set.fin]?.cat === 'back' ? 'fin' : sp && MOVES[att.set.fin2]?.cat === 'back' ? 'fin2' : ['bkA', 'bkB', 'bkC'][r.b - 1];
    else if (sp) slot = r.dirHeld && MOVES[att.set.fin2]?.cat === 'grapple' ? 'fin2' : MOVES[att.set.fin]?.cat === 'grapple' ? 'fin' : 'grC';
    else slot = (['grA', 'grB', 'grC'][r.b - 1]) + (r.dirHeld ? '2' : '');
    const id = att.set[slot]; const m = MOVES[id]; if (!m) return;
    const fin = slot.startsWith('fin');
    let p = this.successChance(att, def, m, fin, back) + (r.perfect ? 0.12 : 0);
    if (chance(p)) { if (fin) { att.special = 0; att.spirit = 45; att.stats.finishers++; this.banner(this.mvName(att, id).toUpperCase() + '!!', '#ffd23c'); this.heat = clamp(this.heat + 0.2, 0, 1); this.emit({ type: 'crowd', kind: 'cheer' }); } this.startPair(att, def, id, { fin }); }
    else { // reversal
      // Fire Pro gating: a big move on a fresh opponent is too early — he blocks it and counters with something stronger
      const early = !fin && m.tier >= 3 && def.dmgRatio() < (m.tier >= 4 ? 0.4 : 0.2); def.stats.reversals++; this.pop(def, early ? 'TOO EARLY — BLOCKED!' : 'REVERSAL!', '#7cf'); this.heat = clamp(this.heat + 0.05, 0, 1);
      if (chance(early ? 0.7 : 0.55)) { const rid = def.set[early ? (chance(0.5) ? 'grB' : 'grA2') : chance(0.5) ? 'grA' : 'grA2']; def.dir = Math.atan2(att.y - def.y, att.x - def.x); this.startPair(def, att, rid, {}); }
      else { const f = v2(Math.atan2(att.y - def.y, att.x - def.x)); att.setState('stun', { stunT: 0.6, stunPose: 'reelF', vx: f.x * 1.4, vy: f.y * 1.4 }); def.setState('stand'); this.hurt(att, def, 'body', 3); this.sfx('hit'); }
    }
  }
  successChance(att, def, m, fin, back) {
    const dr = def.dmgRatio(); let p = [0, 0.97, 0.58 + dr * 1.1, 0.2 + dr * 1.3, dr * 1.35 - 0.05][m.tier] ?? 0.5;
    if (fin) p = Math.max(p, 0.72 + dr * 0.4);
    if (back) p += 0.18;
    p += (att.S.tech - def.S.tech) / 320 + (att.stam - def.stam) / 260; if (att.stam < 22 && m.tier >= 3) p *= 0.7; // gassed: the big lifts don't come off
    if (att.fired > 0) p += 0.15;
    const lift = ['slam', 'suplex', 'powerbomb', 'piledriver', 'throwFar', 'chokeslam', 'facebuster', 'giantSwing'].includes(Array.isArray(m.tpl) ? m.tpl[0] : '');
    if (lift && def.wclass - att.wclass >= 2 && att.S.power < 85) p *= 0.35; else if (lift) p += (att.S.power - def.S.power) / 300;
    return clamp(p, 0.04, 0.98);
  }
  whip(att, def, dir) {
    const R = this.ring; let d = dir || v2(Math.atan2(def.y - att.y, def.x - att.x)); if (!dir) d = v2(Math.atan2(def.y - att.y, def.x - att.x));
    if (def.area !== 'ring' || att.area !== 'ring') { // throw into barricade / ring post outside
      def.setState('stun', { stunT: 0.9, stunPose: 'reelF', vx: d.x * 4, vy: d.y * 4 }); att.setState('stand'); this.hurt(def, att, 'body', 5); this.sfx(this.ring.sd(def.x, def.y) > this.ring.apronW + 2.5 ? 'barricade' : 'steel', 0.8); return; }
    def.dir = Math.atan2(d.y, d.x); def.rebounds = 0;
    // corner?
    let wc; R.verts.forEach((v, i) => { const vx = v.x - def.x, vy = v.y - def.y, L = Math.hypot(vx, vy); if ((vx * d.x + vy * d.y) / L > 0.94) wc = i; });
    def.setState('whipped', { whipCorner: wc, whipper: att }); att.setState('stand'); def.pressT = {}; this.sfx('whoosh', 0.6);
    if (att.brain) att.brain.onWhip(def); if (def.brain) def.brain.onWhipped(att);
  }
  // ---------------- paired moves ----------------
  startPair(att, def, id, opt = {}) {
    const m = MOVES[id]; if (!m) return; let a = anim(id); if (!a) return;
    if (a.kind === 'liftUp') { def.setState('stun', { stunT: 0.6, stunPose: 'dazed' }); def.dir = Math.atan2(att.y - def.y, att.x - def.x); att.setState('stand'); def.z = def.surf; return; }
    if (a.kind === 'rollOver') { def.downFace = def.downFace === 'down' ? 'up' : 'down'; att.setState('stand'); return; }
    if (a.kind === 'strike') { att.setState('atk', { atk: { id, a, hit: false } }); att.dir = Math.atan2(def.y - att.y, def.x - att.x); return; }
    if (a.kind === 'sub') return this.startSub(att, def, id);
    if (a.kind === 'dive') return this.startDive(att, def, id);
    if (!opt.fin) this.sigFinisher(att, id);
    if (a.kind === 'taunt') return this.taunt(att);
    const ground = !!a.ground; let dir = att.dir; if (!ground && def.onTable) def.onTable = null;
    const ax0 = att.x, ay0 = att.y; // where the attacker really stood (ground moves re-place him): blended away in updPair
    if (ground) { // position attacker next to the downed opponent
      const hd = this.headDir(def); const side = ((att.x - def.x) * hd.x + (att.y - def.y) * hd.y) > 0 ? 1 : -1; const off = (a.frames[0].dx || 10) / PXU;
      const px = def.x + hd.x * side * 0.25, py = def.y + hd.y * side * 0.25; const ang = Math.atan2(def.y - att.y, def.x - att.x); dir = ang;
      att.x = px - Math.cos(ang) * off; att.y = py - Math.sin(ang) * off; }
    else if (!opt.counter) dir = Math.atan2(def.y - att.y, def.x - att.x);
    else dir = att.dir;
    att.dir = dir;
    const P = { att, def, id, m, a, t: 0, x0: att.x, y0: att.y, dir, hits: 0, ground, opt, area: att.area, defDir0: def.dir, defFace: def.downFace, surf0: att.surf, defSurf: def.surf, defZ0: def.z };
    if (opt.fromTop) { P.surf0 = def.z; }
    // enhancement sprint #7 (2027-01-02): blend-in instead of a snap — both men start the move from where they actually stood and
    // ease onto the move's own contact positions over the first 0.15 s (the receiver is pulled into the hold, never teleported)
    { const s0 = sample(a.frames, 0), f0 = v2(dir); const bl = { ax: ax0 - (P.x0 + f0.x * (s0.ax || 0) / PXU), ay: ay0 - (P.y0 + f0.y * (s0.ax || 0) / PXU), dx: ground ? 0 : def.x - (P.x0 + f0.x * s0.dx / PXU), dy: ground ? 0 : def.y - (P.y0 + f0.y * s0.dx / PXU) };
      if (Math.hypot(bl.ax, bl.ay) < 1.5 && Math.hypot(bl.dx, bl.dy) < 1.5 && (bl.ax || bl.ay || bl.dx || bl.dy)) P.bl = bl; }
    P.fin = !!opt.fin || this.isFin(att, id);
    this.pairs.push(P); att.setState('pairA'); def.setState('pairD'); att.stats.grapples++; att.stats.moves.add(id); att.stam -= 1 + m.tier * 1.3;
  }
  groundMove(w, o, b) {
    const hd = this.headDir(o); const head = ((w.x - o.x) * hd.x + (w.y - o.y) * hd.y) > 0;
    const slot = (head ? 'gHead' : 'gLeg') + ['A', 'B', 'C'][b - 1]; let id = w.set[slot];
    const m = MOVES[id]; if (!m) return; if (m.cat === 'sub' && !this.rules.subs) id = w.set[head ? 'gHeadA' : 'gLegA'];
    if (this.tagMode && MOVES[id].cat === 'sub' && (!w.legal || !o.legal)) id = w.set[head ? 'gHeadA' : 'gLegA'];
    o.lastBig = false; this.startPair(w, o, id, { ground: true });
  }
  headDir(w) { const f = w.fv(); return w.downFace === 'down' ? f : { x: -f.x, y: -f.y }; }
  updPair(P) {
    P.t += DT; const { att, def, a, m } = P; const s = sample(a.frames, P.t, a.hits || [a.dur * 0.6]); const f = v2(P.dir);
    att.pose = s.a; att.x = P.x0 + f.x * (s.ax || 0) / PXU; att.y = P.y0 + f.y * (s.ax || 0) / PXU; att.z = P.surf0 + (s.ay || 0); att.dir = s.af === -1 ? P.dir + Math.PI : P.dir;
    if (P.ground) { def.pose = getPose(def.downFace === 'down' ? 'lyingDown' : def.downFace === 'sit' ? 'sitting' : 'lyingUp'); def.dir = P.defDir0; def.z = def.surf; }
    else { def.pose = s.d; def.x = P.x0 + f.x * s.dx / PXU; def.y = P.y0 + f.y * s.dx / PXU; def.z = (P.opt.fromTop ? P.surf0 : P.surf0) + s.dy; def.dir = s.df === 1 ? P.dir : P.dir + Math.PI;
      if (P.opt.fromTop) { const k = clamp(P.t / a.dur, 0, 1); def.z = lerp(P.surf0, def.surf, Math.min(1, k * 1.2)) + s.dy; att.z = lerp(P.surf0 - 8, att.surf, Math.min(1, k * 1.4)) + (s.ay || 0); } }
    if (P.bl && P.t < 0.15) { const u = P.t / 0.15, e = 1 - u * u * (3 - 2 * u); att.x += P.bl.ax * e; att.y += P.bl.ay * e; if (!P.ground) { def.x += P.bl.dx * e; def.y += P.bl.dy * e; } }
    const hits = a.hits || [a.dur * 0.6];
    while (P.hits < hits.length && P.t >= hits[P.hits]) { P.hits++; const last = P.hits === hits.length;
      let dmg = m.dmg / hits.length; if (P.opt.fin) dmg *= 1.3; if (P.opt.fromTop) dmg *= 1.25;
      const stat = ['powerbomb', 'slam', 'chokeslam', 'spinebuster', 'backbreaker', 'giantSwing'].includes(m.tpl[0]) ? att.S.power : att.S.tech;
      this.hurt(def, att, m.part, dmg * (0.75 + stat / 200)); this.momentumTo(att.team, dmg);
      const slammy = SLAMMY.has(m.tpl[0]) && last;
      if (P.opt.corner && def.area === 'ring') this.buckleHit(def, undefined, last ? 0.8 : 0.45, { src: 'corner-move', silent: !last && P.hits > 1 }); // #8: corner moves rattle the buckles
      if (slammy) this.impact(def, m.tier >= 3 ? 1.2 : 0.85, { kg: ((def.d && def.d.weightKg) || 100) + (a.aEnd === 'down' || a.aDown ? ((att.d && att.d.weightKg) || 100) * 0.45 : 0), h: Math.max(def._fz || 0, P.opt.fromTop ? 40 : 0), src: 'move' }); else this.sfx(m.tpl[0] === 'whipChain' ? 'chop' : 'hit', 1); if (slammy) { this.emit({ type: 'shake', amt: m.tier >= 3 ? 3 : 1.5 }); this.emit({ type: 'dust', x: def.x, y: def.y, z: def.surf }); }
      if (m.tier >= 3 && last) { this.heat = clamp(this.heat + 0.03 * m.tier, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); }
      if (last && slammy) this.checkLand(def, att, true);
      if (m.part === 'head' && m.tier >= 3 && last) this.bleedMaybe(def, 0.06 + def.dmg.head / this.maxH(def) * 0.25);
      if (last && P.opt.fromTop) { this.highSpots += 1; this.hurt(att, null, 'body', 3); }
    }
    if (P.t >= a.dur) {
      this.pairs.splice(this.pairs.indexOf(P), 1); if (this.phase !== 'fight') return;
      if (P.fin && !P.ground) this.emit({ type: 'finisher', x: def.x, y: def.y, z: def.surf, t0: this.time - a.dur, id: P.id }); // broadcast camera: instant replay (render-only)
      const endDef = a.dEnd || 'up'; const dT = this.downTime(def, m.tier) * (P.opt.fin ? 1.4 : 1);
      if (P.ground && def.onTable && def.onTable.state === 'setup' && m.tier >= 2) this.breakTable(def.onTable, def, att);
      if (P.ground) { def.setState('down', { downT: Math.max(def.downT || 0, 1.2 + m.tier * 0.4 + def.dmgRatio() * 2), downFace: def.downFace }); }
      else if (endDef === 'stun') def.setState('stun', { stunT: 0.5 + m.tier * 0.15, stunPose: 'reelF' });
      else if (endDef === 'sit') def.setState('down', { downT: 0.9 + def.dmgRatio() * 1.5, downFace: 'sit' });
      else def.setState('down', { downT: dT, downFace: endDef === 'down' ? 'down' : 'up' });
      if (!P.ground && s.dName) { /* keep */ }
      if (a.aEnd === 'down' || a.aDown) att.setState('down', { downT: a.aDown || 0.6, downFace: s.a.r > 30 ? 'down' : 'up' }); else if (a.aEnd === 'sit') att.setState('down', { downT: 0.4, downFace: 'sit' }); else att.setState('stand');
      // keep inside legal space
      for (const w of [att, def]) { if (P.area === 'ring' && !this.rules.fca) { const p = this.ring.clampTo(w.x, w.y, -0.35); w.x = p.x; w.y = p.y; } else this.keepIn(w); }
      if (m.pin && this.rules.pins && (def.area === 'ring' || this.rules.fca)) { att.setState('stand'); this.startPin(att, def, true); }
      else if (m.thenSub && (def.area === 'ring' || this.rules.fca)) { att.setState('stand'); if (this.rules.subs) this.startSub(att, def, m.thenSub, P.id); else if (this.rules.pins) this.startPin(att, def, true); } // the move rolls straight into a hold (Sin Cara's La Mística → armbar); pin if submissions are off
    }
  }
  maxH(w) { return w.maxHP; }
  downTime(w, tier) { return clamp(1.1 + tier * 0.55 + w.dmgRatio() * 3.2 - w.S.recovery / 120, 0.9, 7); }
  updDown(w) {
    if (w.flopT && updFlop(this, w, DT)) return; // Flair Flop stagger (engine/legends08.js)
    if (w.snapT && w.t < w.snapT + (w.fall || 0)) { // snap-back bump: whiplash (head + arms fling) → slide back off the strike → fall flat
      const k1 = clamp(w.t / w.snapT, 0, 1), f1 = clamp((w.t - w.snapT) / (w.fall || 0.4), 0, 1); const snap = getPose({ $: 'reel', t: -26 - 10 * k1, n: -34 * Math.sin(k1 * Math.PI * 0.5), fs: -60, fe: 20, bs: -80, be: 30, fh: 14, bh: -22 });
      w.pose = f1 > 0 ? mixPose(snap, f1 < 0.55 ? getPose('fallBack') : getPose('lyingUp'), f1 < 0.55 ? f1 / 0.55 : 1) : snap; if (f1 >= 0.55 && f1 < 1) w.pose = mixPose(getPose('fallBack'), getPose('lyingUp'), (f1 - 0.55) / 0.45);
      if (w.vx || w.vy) { w.x += w.vx * DT; w.y += w.vy * DT; w.vx *= 0.88; w.vy *= 0.88; this.keepIn(w); }
      if (w.thudAt && w.t >= w.thudAt) { this.thud(w, w.thudK || 0.8); w.thudAt = 0; } return; }
    if (w.thudAt) { this.thud(w, w.thudK || 0.8); w.thudAt = 0; } if (w.snapT) { w.snapT = 0; w.vx = w.vy = 0; }
    if (w.kbx || w.kby) { w.x += w.kbx * DT; w.y += w.kby * DT; w.kbx *= 0.86; w.kby *= 0.86; if (Math.hypot(w.kbx, w.kby) < 0.05) w.kbx = w.kby = 0; this.keepIn(w); }
    const f = w.fall ? clamp(w.t / w.fall, 0, 1) : 1; const target = getPose(w.downFace === 'down' ? 'lyingDown' : w.downFace === 'sit' ? 'sitting' : 'lyingUp');
    w.pose = f < 1 ? mixPose(getPose(w.downFace === 'down' ? 'fallFwd' : 'fallBack'), target, f) : target;
    if (w.downFace !== 'sit' && f >= 1) w.pose.fs += Math.sin(this.time * 2 + w.slot) * 6;
    const mash = w.inp.pressed; if (mash.weak || mash.med || mash.strong || mash.run) w.downT -= 0.12;
    w.downT -= DT * (0.85 + w.S.recovery / 220) * (w.fired > 0 ? 2.5 : 1);
    if (w.downT <= 0 && !this.pinsInvolve(w)) { w.fall = 0; w.setState('getup'); }
  }
  pinsInvolve(w) { return (this.pins && (this.pins.att === w || this.pins.def === w)) || (this.subs && (this.subs.att === w || this.subs.def === w)); }
  checkLand(def, att, slam) { // tables, tacks, glass
    // a table only breaks when they were laid on it, or the landing drives their body onto the table top itself
    // (centre over the drawn top, 1.8 x 0.9 m) — a slam right next to a table leaves it standing and never counts
    const T = (def.onTable && def.onTable.state === 'setup') ? def.onTable : this.objects.find(o => o.type === 'table' && o.state === 'setup' && onTableTop(o, def.x, def.y) && Math.abs(o.z - def.base) < 6);
    if (T) this.breakTable(T, def, att);
    const tube = this.objects.find(o => o.type === 'tube' && !pjProp(o) && !ecwStick(o) && o.state === 'floor' && dist(o.x, o.y, def.x, def.y) < 0.9 && Math.abs(o.z - def.base) < 6); if (tube && slam !== false) { this.shatterTube(tube, def.x, def.y, def.base + 4); this.hurt(def, null, 'body', 6); this.pop(def, 'ONTO THE LIGHT TUBE!', '#bfefff'); this.bleedMaybe(def, 0.45); this.heat = clamp(this.heat + 0.15, 0, 1); }
    this.glassCut(def);
    for (const ta of this.tackAreas) if (ta.n > 0 && dist(ta.x, ta.y, def.x, def.y) < ta.r + 0.3 && Math.abs(ta.z - def.base) < 6) { const n = Math.min(ta.n, 6 + Math.floor(rnd(8))); ta.n -= n; def.tacks.skin += n; this.hurt(def, null, 'body', 5); this.sfx('tacks'); this.pop(def, 'INTO THE TACKS!', '#e8eef4'); this.heat = clamp(this.heat + 0.18, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); this.highSpots += 1; this.bleedMaybe(def, 0.3); }
  }
  /** a table gives way: two halves + splinters stay on the floor, big pop, extra down time */
  breakTable(T, def, att) { T.state = 'broken'; T.breakT = this.time; T.dir = Math.atan2(def.y - (att ? att.y : def.y + 1), def.x - (att ? att.x : def.x)); if (def.onTable === T) def.onTable = null; for (const w of this.all) if (w.onTable === T) w.onTable = null;
    this.hurt(def, null, 'body', 11); this.sfx('table'); this.emit({ type: 'shake', amt: 3 }); this.emit({ type: 'debris', x: T.x, y: T.y, z: T.z + 10 }); this.banner('THROUGH THE TABLE!', '#ffd23c'); this.heat = clamp(this.heat + 0.25, 0, 1); this.emit({ type: 'crowd', kind: 'cheer' }); this.highSpots += 1.5; if (att) att.stats.tables++; def.downT = (def.downT || 2) + 1.5; this.bleedMaybe(def, 0.12); if (this.rules.tables) this.tablesBreak(def, att); }
  /** Tables Match: only a break caused by an opponent's offense counts (a missed dive or a partner's mistake does not).
   *  The wrestler put through is eliminated; the side with someone left standing wins (tag: both partners must go through). */
  tablesBreak(def, att) { if (this.phase !== 'fight' || def.out) return; if (!att || att.team === def.team) { this.pop(def, "DOESN'T COUNT!", '#f88'); this.ref.say = 'NO!'; this.ref.sayT = 1; return; }
    def.out = true; def.tabled = true; if (this.teams.some(t => t.length > 1)) (this.tElims || (this.tElims = [])).push({ team: def.team, ids: [def.d.id], names: [def.name], by: att.d.id, byName: att.name, method: 'Tables', clock: this.clock }); this.progress(); const left = this.teams.map((_, i) => i).filter(i => this.teams[i].some(x => !x.out));
    if (left.length <= 1) return this.endMatch(att.team, 'Tables', this.all.filter(x => x.team !== att.team), att);
    def.elimT = 3; this.pins = null; this.subs = null; this.banner(def.name.toUpperCase() + ' IS OUT — THROUGH THE TABLE!', '#ff6b6b'); }
  /** eliminated wrestlers (Chamber, Tables tag) lie there a moment, then leave */
  updElims() { for (const w of this.all) if (w.out && !w.hidden && w.elimT !== undefined) { w.elimT -= DT; if (w.elimT <= 0) { w.hidden = true; w.onTable = null; w.setState('waiting'); w.x = 0; w.y = 40; } } }
  /** light-tube / glass shards on the mat cut whoever is slammed onto them */
  glassCut(w) { if ((w.glassT || -9) > this.time - 3) return; const n = this.decals.filter(d => d.kind === 'glass' && Math.abs(d.z - w.base) < 6 && dist(d.x, d.y, w.x, w.y) < 0.9).length; if (n < 2) return;
    w.glassT = this.time; this.hurt(w, null, 'body', 3 + Math.min(4, n * 0.5)); this.pop(w, 'CUT BY THE GLASS!', '#bfefff'); this.sfx('glass', 0.4); this.bleedMaybe(w, 0.35); this.heat = clamp(this.heat + 0.06, 0, 1); }
  /** shatter a light tube on someone (swing or slam): particles, flash, shards left on the mat */
  shatterTube(h, x, y, z, base) { const i = this.objects.indexOf(h); if (i >= 0) this.objects.splice(i, 1); if (h.holder) h.holder.held = null; this.emit({ type: 'glass', x, y, z }); this.emit({ type: 'flash', a: 0.35 }); for (let k = 0; k < 9; k++) this.decal('glass', x + rnd(-0.7, 0.7), y + rnd(-0.7, 0.7)); this.sfx('tube'); }
  // ---------------- dives ----------------
  ctrlTop(w, wv) {
    const R = this.ring; w.pose = breathe(getPose('perch'), this.time); w.z = RING_Z + TOP_Z;
    const o = this.nearestOpp(w); if (o) w.dir = Math.atan2(o.y - w.y, o.x - w.x);
    if (w.inp.pressed.use || (wv && w.t > 0.4 && (() => { const c = R.cornerDir(w.cornerI); return wv.x * c.x + wv.y * c.y > 0.6; })())) { w.z = RING_Z; const p = R.cornerInside(w.cornerI, 1.1); w.x = p.x; w.y = p.y; return w.setState('stand'); }
    if (w.inp.pressed.taunt) { w.spirit = Math.min(100, w.spirit + 8); this.heat = clamp(this.heat + 0.05, 0, 1); this.sfx('cheer', 0.5); }
    const b = this.btn(w); if (!b) return;
    let tgt = null, bd = 8.5; for (const op of this.oppsOf(w)) { const d = dist(w.x, w.y, op.x, op.y); if (d < bd && (op.area === 'ring' || d < 7.2)) { bd = d; tgt = op; } } // Phase 5: off the top to the floor (Sabu leg drop, moonsault, plancha…)
    const id = tgt && tgt.state !== 'down' ? w.set.topStand : w.set.topDown; this.startDive(w, tgt, id, false, { from: 'top' });
  }
  startDive(w, tgt, id, fromRun, opt = {}) {
    const m = MOVES[id] || MOVES.diveElbow; const dv = DIVES[m.dive] || DIVES.elbowDrop; let tx, ty;
    if (tgt) { tx = tgt.x; ty = tgt.y; } else { const f = w.fv(); tx = w.x + f.x * 3; ty = w.y + f.y * 3; }
    const d = dist(w.x, w.y, tx, ty); const off = Math.min(0.5, d * 0.5); const ang = Math.atan2(ty - w.y, tx - w.x);
    if (!dv.standing && tgt && tgt.state !== 'down') { /* will probably miss */ }
    // Phase 5 arcs: a takeoff crouch off the top / apron, apex height and hang time grow with the distance covered (a dive to the floor
    // from the top rope hangs ~0.9 s), low topes skim the ropes; the landing spot tracks the target until the last third of the flight
    const z1 = tgt && tgt.onTable ? tgt.surf : this.ring.area(tx, ty) === 'floor' ? 0 : RING_Z; const drop = Math.max(0, w.z - z1);
    const pre = opt.from === 'top' ? 0.14 : opt.from === 'apron' ? 0.1 : 0; const peak = dv.low ? 6 : clamp(8 + d * 2.6, 12, 26) * (opt.from === 'spring' ? 1.15 : 1);
    w.dir = ang; w.setState('dive', { dv: { m, dv, x0: w.x, y0: w.y, z0: w.z, x1: tx - Math.cos(ang) * off * 0.2, y1: ty - Math.sin(ang) * off * 0.2, z1, dur: clamp(0.34 + d * 0.042 + Math.sqrt(drop) * 0.02, 0.4, 0.78), /* Phase 5: snappier (~0.6 s to the floor) */ pre, peak, tgt, fromRun, from: opt.from, done: false } });
    this.sfx('whoosh', 0.8); this.heat = clamp(this.heat + 0.06, 0, 1); w.stats.dives++; w.stats.moves.add(m.id); w.stam -= 4; w.quick = false; if (tgt) this.sigFinisher(w, m.id);
    if (tgt && tgt.brain) tgt.brain.onDive(w);
  }
  updDive(w) {
    const D = w.dv; if (w.t < (D.pre || 0)) { w.pose = mixPose(getPose(D.from === 'top' ? 'perch' : 'stance'), getPose('squat'), w.t / D.pre); return; }
    const k = clamp((w.t - (D.pre || 0)) / D.dur, 0, 1); const t = D.tgt; if (t && k < 0.66 && !['pairA', 'pairD', 'dive', 'trans'].includes(t.state)) { D.x1 = lerp(D.x1, t.x, 0.08); D.y1 = lerp(D.y1, t.y, 0.08); }
    w.x = lerp(D.x0, D.x1, k); w.y = lerp(D.y0, D.y1, k); const peak = D.peak || (D.dv.low ? 6 : 22);
    w.z = lerp(D.z0, D.z1 + 4, k * k * 0.55 + k * 0.45) + 4 * peak * k * (1 - k); const p = mixPose(getPose(D.dv.pose[0]), getPose(D.dv.pose[1]), clamp(k * 1.3 - 0.2, 0, 1)); p.r += (D.dv.spin || 0) * (k * 0.35 + 0.65 * k * k * (3 - 2 * k)); /* the flip starts off the launch */ w.pose = p; // ballistic: rises off the launch, falls faster
    if (k >= 1 && !D.done) { D.done = true; const t = D.tgt; const m = D.m;
      const hit = t && dist(w.x, w.y, t.x, t.y) < 1.25 && !['pairA', 'pairD', 'dive', 'trans'].includes(t.state) && (D.dv.standing && !D.dv.any ? t.state !== 'down' || D.fromRun : true);
      if (hit && this.isFin(w, m.id)) this.emit({ type: 'finisher', x: t.x, y: t.y, z: t.surf, t0: this.time - (D.pre || 0) - D.dur - 0.15, id: m.id, dive: true }); // broadcast camera: instant replay
      if (hit) { this.hurt(t, w, m.part, m.dmg * (0.75 + w.S.aerial / 200) * (this.ring.area(t.x, t.y) === 'floor' ? 1.1 : 1)); this.impact(t, 1.05, { h: Math.max(w._fz || 0, t._fz || 0), kg: ((t.d && t.d.weightKg) || 100) + ((w.d && w.d.weightKg) || 100) * 0.45, src: 'dive' }); w._fz = 0; this.emit({ type: 'shake', amt: 2.5 }); this.heat = clamp(this.heat + 0.15, 0, 1); this.emit({ type: 'crowd', kind: 'cheer' }); this.highSpots += 1; this.momentumTo(w.team, m.dmg);
        if (t.state !== 'down') { t.setState('down', { downT: this.downTime(t, 3), downFace: 'up', fall: 0.3 }); } else t.downT += 1.2; this.checkLand(t, w);
        if (D.dv.selfDmg) this.hurt(w, null, 'head', D.dv.selfDmg); }
      else { this.hurt(w, null, 'body', 7); this.impact(w, 1.0, { src: 'dive-miss' }); this.pop(w, 'MISSED!', '#f88'); this.heat = clamp(this.heat + 0.08, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); this.checkLand(w, null); }
      const ad = hit ? (D.dv.aDown || 0) : 2.2; w.z = D.z1; this.keepIn(w);
      if (ad > 0) w.setState('down', { downT: ad, downFace: (w.pose.r % 360 + 360) % 360 > 180 ? 'up' : 'down' }); else w.setState('stand'); }
  }
  // ---------------- pins ----------------
  startPin(att, def, quick) {
    if (!this.rules.pins || this.pins || this.subs || !this.falls) return; if (def.area === 'floor' && !this.rules.fca) return; if (this.tagMode && (!att.legal || !def.legal)) return;
    // late in a match (or after a stall) the attacker drags the opponent away from the ropes before covering — no endless rope breaks
    if (this.rules.ropeBreaks && def.area === 'ring' && this.ring.sd(def.x, def.y) > -1.0 && this.urgency() > 0.15) { const c = (this.ring.ringAt ? this.ring.ringAt(def.x, def.y) : this.ring).center(); const dx = c.x - def.x, dy = c.y - def.y, L = Math.hypot(dx, dy) || 1; def.x += dx / L * 1.6; def.y += dy / L * 1.6; this.pop(att, 'DRAGS TO THE MIDDLE', '#cdd'); }
    const hd = this.headDir(def); const sidev = { x: -hd.y, y: hd.x }; att.x = def.x + sidev.x * 0.35; att.y = def.y + sidev.y * 0.35; att.dir = Math.atan2(def.y - att.y, def.x - att.x) ; att.z = def.surf;
    this.pins = { att, def, t: 0, count: 0, nextT: 0.7, meter: 0, need: 0, quick, ropeChecked: false };
    const dr = def.dmgRatio(); this.pins.need = (18 + dr * dr * 130 + (att.special > 0 ? 10 : 0)) * (1 - this.urgency() * 0.45); this.progress();
    if (att.d.align === 'heel' && att.ctrl === 'cpu' && def.area === 'ring' && this.ring.sd(def.x, def.y) > -1.4 && chance(0.35 + att.L.aggression / 300)) { this.pins.feet = true; this.pins.need *= 1.35; this.pop(att, 'FEET ON THE ROPES!', '#f88'); this.sfx('boo', 0.6); } // heel leverage
    if (def.brain) def.brain.onPinned(this.pins);
    att.setState('pin'); def.setState('pinned'); def.downFace = 'up'; this.impact(att, 0.32, { h: 0, kg: ((att.d && att.d.weightKg) || 100) * 0.8, x: (att.x + def.x) / 2, y: (att.y + def.y) / 2, src: 'cover' });
  }
  updPin() {
    const P = this.pins, { att, def } = P; P.t += DT; att.pose = getPose(P.quick ? 'bridge' : 'pinCover'); def.pose = getPose({ $: 'lyingUp', fs: 40, bs: -40 }); def.z = def.surf;
    if (P.quick) att.pose = getPose({ $: 'pinCover' });
    const ref = this.refs.find(r => r.state !== 'down' && dist(r.x, r.y, def.x, def.y) < 1.8) || this.ref; const near = ref.state !== 'down' && dist(ref.x, ref.y, def.x, def.y) < 1.8;
    // kickout attempts
    const p = def.inp.pressed; if (p.weak || p.med || p.strong || p.pin || p.run) P.meter += 9 + def.S.tough / 12 + (def.spirit > 80 ? 4 : 0);
    P.meter = Math.max(0, P.meter - DT * 18);
    if (def.ctrl === 'cpu' && def.brain) P.meter += def.brain.kickMash(P) * DT;
    if (near) { P.countT = (P.countT || 0) + DT; if (P.countT >= this.countGap(ref, P)) { P.countT = 0; // check rope break before each count (the gap is the referee's own count pace)
        if (this.rules.ropeBreaks && def.area === 'ring' && this.ring.sd(def.x, def.y) > -0.8) { this.pop(def, 'ROPE BREAK!', '#8cf'); ref.say = 'ROPES!'; ref.sayT = 1; return this.breakPin(); }
        if (P.feet && P.count === 1 && chance(0.35)) { this.pop(att, 'REF SEES THE FEET!', '#8cf'); ref.say = 'NO!'; ref.sayT = 1; this.sfx('cheer', 0.5); return this.breakPin(); }
        P.count++; if (P.count >= 2) this.progress(); this.emit({ type: 'count', n: P.count }); this.sfx('count'); ref.say = String(P.count); ref.sayT = 0.7; P.ref = ref;
        if (P.count >= 3) { this.pins = null; return this.endMatch(att.team, 'Pinfall', [def], att); } } }
    if (P.meter >= P.need && P.t > 0.4) { const nf = P.count >= 2, n29 = nf && (P.countT || 0) > 0.5; // Phase 5: the dramatic kick-out — the shoulder comes up a split second before the three
      this.pop(def, n29 ? 'KICK OUT AT 2.9!!' : nf ? 'KICK OUT AT 2!' : 'KICK OUT!', n29 ? '#ffd23c' : '#fff'); if (nf) { def.stats.nearfalls++; this.heat = clamp(this.heat + (n29 ? 0.28 : 0.18), 0, 1); this.emit({ type: 'crowd', kind: 'pop' }); this.nearfalls = (this.nearfalls || 0) + 1; }
      if (n29) { this.banner('2.9!! ' + def.name.toUpperCase() + ' KICKS OUT!', '#ffd23c'); this.emit({ type: 'shake', amt: 1.5 }); this.emit({ type: 'flash', a: 0.18 }); this.emit({ type: 'crowd', kind: 'cheer' }); (P.ref || this.ref).say = ''; (P.ref || this.ref).sayT = 0; /* the banner + pop carry it (a ref bubble on top garbled the text) */ def.stats.nf29 = (def.stats.nf29 || 0) + 1; } this.sfx('kickout'); def.spirit = Math.min(100, def.spirit + (nf ? 14 : 5)); return this.breakPin(true); }
  }
  breakPin(kick) { const P = this.pins; if (!P) return; this.pins = null; const kd = v2(Math.atan2(P.att.y - P.def.y, P.att.x - P.def.x)); P.att.setState(kick ? 'down' : 'stand', kick ? { downT: 0.45, downFace: 'sit', kbx: kd.x * 3.6, kby: kd.y * 3.6 } : null); /* kicked off: thrown back onto the seat */ P.def.setState('down', { downT: 0.6 + P.def.dmgRatio(), downFace: 'up' }); }
  // ---------------- submissions ----------------
  startSub(att, def, id, fromId) { // fromId: the move that rolled into this hold (its name is called)
    if (!this.rules.subs || this.subs || this.pins || !this.falls) return att.setState('stand'); if (this.tagMode && (!att.legal || !def.legal)) return att.setState('stand');
    if (this.rules.ropeBreaks && def.area === 'ring' && this.ring.sd(def.x, def.y) > -0.7 && this.ropeBreakLeft(def)) { this.ref.say = 'ROPES!'; this.ref.sayT = 0.8; return att.setState('stand'); } // already in the ropes: the referee won't let it be applied (stops the apply -> instant rope break -> re-apply loop)
    const a = anim(id), m = MOVES[id]; const hd = this.headDir(def); const ang = Math.atan2(def.y - att.y, def.x - att.x);
    att.x = def.x - Math.cos(ang) * a.dx / PXU; att.y = def.y - Math.sin(ang) * a.dx / PXU; att.dir = ang;
    this.subs = { att, def, id, a, m, t: 0, meter: 45, ang }; att.setState('subA'); def.setState('subD'); att.stats.grapples++; att.stats.moves.add(id);
    this.pop(att, this.mvName(att, fromId || id).toUpperCase(), '#ffd23c'); this.sfx('hit', 0.4); if (def.brain) def.brain.onSub(this.subs); if (!fromId) this.sigFinisher(att, id); // a chained hold: the move's own banner already played
  }
  updSub() {
    const S = this.subs, { att, def, a, m } = S; S.t += DT; const wig = Math.sin(S.t * 8) * 3;
    att.pose = getPose(a.a); att.pose.t += wig * 0.5; def.pose = getPose(a.d); def.pose.fs += wig; att.z = att.surf + (a.ay || 0); def.z = def.surf;
    def.dir = a.df === 1 ? S.ang : S.ang + Math.PI; att.dir = S.ang;
    const part = m.part; const pd = def.dmg[part] / def.maxHP; const press = (att.S.sub / 100 * (0.7 + pd * 2.2) + att.stam / 300) * (this.cfg.rules.type === 'submission' ? 0.72 + Math.min(0.45, this.clock / 60 / 25) : 1);
    const pa = att.inp.pressed, pdd = def.inp.pressed;
    if (pa.weak || pa.med || pa.strong) S.meter += 2.2 * press;
    const noRopes = !this.rules.ropeBreaks; const esc = (0.6 + def.S.tough / 120 + def.stam / 250) * (noRopes ? 1.3 : 1) * (1 - Math.min(0.2, pd * 0.3)) * (1 + Math.max(0, 0.35 - this.clock / 60 / 30));
    if (pdd.weak || pdd.med || pdd.strong || pdd.run) S.meter -= 2.6 * esc;
    if (att.brain) S.meter += att.brain.subMash() * DT * 2.2 * press; if (def.brain) S.meter -= def.brain.subMash() * DT * 2.6 * esc;
    S.meter += DT * (press * 9 - 6); def.dmg[part] += DT * m.dmg * 0.3; def.stam = Math.max(0, def.stam - DT * 2.5);
    // crawl toward ropes
    const wv = this.inputVec(def); if (wv && this.rules.ropeBreaks && def.area === 'ring') { const e = this.ring.nearestEdge(def.x, def.y); if (wv.x * e.n.x + wv.y * e.n.y > 0.4) { const sp = 0.2 * DT; def.x += e.n.x * sp; def.y += e.n.y * sp; att.x += e.n.x * sp; att.y += e.n.y * sp; } }
    if (this.rules.ropeBreaks && def.area === 'ring' && this.ring.sd(def.x, def.y) > -0.7 && this.ropeBreakLeft(def)) { def.ropeBreaks = (def.ropeBreaks || 0) + 1; this.pop(def, this.cfg.rules.type === 'submission' ? `ROPE BREAK ${def.ropeBreaks}/${ROPE_BREAKS_SUB}` : 'ROPE BREAK!', '#8cf'); this.ref.say = 'BREAK!'; this.ref.sayT = 1; return this.endSub(); }
    if (S.meter >= 100) { if (this.refs.every(r => r.state === 'down')) { S.meter = 95; return; } this.subs = null; this.pop(def, 'TAPS OUT!', '#ffd23c'); return this.endMatch(att.team, 'Submission', [def], att); }
    if (S.meter <= 0) { this.pop(def, 'ESCAPES!', '#fff'); def.stats.reversals++; return this.endSub(); }
    if (S.t > 1.5 && S.t % 1 < DT) this.heat = clamp(this.heat + 0.02, 0, 1);
  }
  /** Submission-only matches: each wrestler gets ROPE_BREAKS_SUB rope breaks, then the ropes no longer save them. */
  ropeBreakLeft(w) { return this.cfg.rules.type !== 'submission' || (w.ropeBreaks || 0) < ROPE_BREAKS_SUB; }
  endSub() { const S = this.subs; this.subs = null; S.att.setState('stand'); S.def.setState('down', { downT: 0.8, downFace: S.def.downFace }); }
  // ---------------- corners, WarCage, cage door ----------------
  /** starting corner (vertex index) per team: A/B opposite; 3rd/4th teams take the remaining corners (multi-person). */
  teamCorners() { const R = this.ring; const out = [R.cornerA, R.cornerB]; const rest = R.verts.map((_, i) => i).filter(i => !out.includes(i) && (!R.multi || R.vRing[i] === 0));
    rest.sort((i, j) => (R.verts[i].x + R.verts[i].y) - (R.verts[j].x + R.verts[j].y)); for (let t = 2; t < this.teams.length; t++) out.push(rest[(t - 2) % rest.length] ?? out[t % 2]); return out; }
  /** cage door: middle of the front edge that faces the camera most (ring A in WarCage) */
  setupDoor() { const R = this.ring; const edges = R.multi ? R.rings[0].edges : R.edges; let e = edges.filter(x => !x.inner).sort((p, q) => (q.n.y - Math.abs(q.n.x) * 0.5) - (p.n.y - Math.abs(p.n.x) * 0.5))[0];
    const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2; this.door = { e, x: mx, y: my, open: 0, user: null, w: 1.0 };
    // Classic Blue Steel Cage: the door sits in the panel beside the corner post at the left steel steps; out the door = down the steps
    if (this.rules.cage && !this.rules.warcage && !R.multi && this.rules.cageStyle === 'blue') Object.assign(this.door, blueDoorGeo(R, !(this.arena && this.arena.steps === false))); }
  cornerDoorPick(w, wv) { const d = this.door, v = wv && (wv.x || wv.y) ? wv : { x: Math.cos(w.dir), y: Math.sin(w.dir) }, cv = d.corner === 'a' ? d.e.a : d.e.b, c = this.ring.center(), L = Math.hypot(cv.x - c.x, cv.y - c.y) || 1;
    return v.x * d.e.n.x + v.y * d.e.n.y >= v.x * (cv.x - c.x) / L + v.y * (cv.y - c.y) / L; }
  nearDoor(w, r = 1.15) { const d = this.door; return d && dist(w.x, w.y, d.x, d.y) < r; }
  /** WarCage: one wrestler per team starts, the rest wait outside the cage door; coin toss decides who sends the next entrant; entries alternate. */
  setupWarCage() { const R = this.ring, r = this.cfg.rules; const stag = r.staggered !== false && this.teamSize > 1; this.wg = { stag, adv: Math.random() < 0.5 ? 0 : 1, queue: [], next: 0, every: Math.max(0.25, +r.entryEvery || 1) * 60, n: 0, total: this.all.length };
    // non-staggered: team 0 starts in ring A, team 1 in ring B
    this.teams.forEach((tm, ti) => tm.forEach((w, si) => { if (stag && si > 0) { w.setState('waiting'); w.legal = true; } }));
    if (stag) { const q = []; const a = this.wg.adv, b = 1 - a; const ta = this.teams[a].slice(1), tb = this.teams[b].slice(1); while (ta.length || tb.length) { if (ta.length) q.push(ta.shift()); if (tb.length) q.push(tb.shift()); } this.wg.queue = q; this.wg.next = this.wg.every; this.falls = false;
      q.forEach((w, k) => { const p = this.waitSpot(k); w.x = p.x; w.y = p.y; w.z = 0; w.dir = -Math.PI / 2; });
      this.emit({ type: 'banner', text: 'COIN TOSS: ' + (this.teams[a][0].name.toUpperCase()) + "'S TEAM HAS THE ADVANTAGE", color: '#7cf' }); }
    this.beyond = !stag; }
  waitSpot(k) { const d = this.door; const e = d.e; const out = this.ring.apronW + 2.3 + Math.floor(k / 2) * 0.95; const side = (k % 2 ? 1 : -1) * 1.05; /* two lines back from the door, leaving the doorway clear */ return { x: d.x + e.n.x * out + e.tx * side, y: d.y + e.n.y * out + e.ty * side }; }
  updWarCage() { const W = this.wg; if (!W) return; if (W.stag && W.queue.length) { W.next -= DT * CLOCK;
      if (W.next <= 0) { const w = W.queue.shift(); W.n++; W.next = W.every; this.banner('ENTRANT #' + (this.wg.total - W.queue.length) + ': ' + w.name.toUpperCase(), TEAM_COL[w.team] || '#fff'); this.sfx('cage', 0.8); this.heat = clamp(this.heat + 0.12, 0, 1); this.emit({ type: 'crowd', kind: 'pop' });
        const d = this.door, n = d.e.n, A = this.ring.apronW; // walk straight in: to the door, step up through it onto the apron, duck through the ropes
        const out = { x: d.x + n.x * (A + 0.7), y: d.y + n.y * (A + 0.7), z: 0 }, thru = { x: d.x + n.x * (A - 0.45), y: d.y + n.y * (A - 0.45), z: RING_Z }, ip = { x: d.x - n.x * 1.3, y: d.y - n.y * 1.3, z: RING_Z };
        const legs = [Object.assign(out, { dur: Math.max(0.35, dist(w.x, w.y, out.x, out.y) / 2.6) }), Object.assign(thru, { dur: 0.55, step: true }), Object.assign(ip, { dur: 0.75, pose: 'duck' })]; Object.assign(legs[0], { x0: w.x, y0: w.y, z0: 0 });
        d.open = Math.max(d.open, 0.01); d.hold = legs[0].dur + 1.6; w.setState('trans', { tr: { legs, i: 0, lt: 0, kind: 'enter', end: 'stand', x0: w.x, y0: w.y, x1: ip.x, y1: ip.y, dur: 9 } });
        W.queue.forEach((q, k) => { const p = this.waitSpot(k); q.x = p.x; q.y = p.y; });
        if (!W.queue.length) { this.beyondT = 1.5; } } }
    if (this.beyondT > 0) { this.beyondT -= DT; if (this.beyondT <= 0) { this.beyond = true; this.falls = true; this.fallsClock = this.clock; this.banner('LOCKDOWN — EVERYONE IS IN!', '#ffd23c'); this.sfx('bells'); this.heat = clamp(this.heat + 0.2, 0, 1); } } }
  updDoor() { const d = this.door; if (!d) return; if (d.hold > 0) d.hold -= DT; const want = (d.user && d.user.state === 'doorExit') || d.hold > 0 ? 1 : 0; d.open = clamp(d.open + (want ? DT * 2.2 : -DT * 1.2), 0, 1); if (d.user && d.user.state !== 'doorExit') d.user = null; }
  startDoorExit(w) { const d = this.door; if (d.user && d.user !== w) return false; d.user = w; w.setState('doorExit', { dx0: w.x, dy0: w.y }); w.dir = Math.atan2(d.e.n.y, d.e.n.x); this.sfx('cage', 0.7); this.pop(w, 'GOING FOR THE DOOR!', '#ffd23c'); this.heat = clamp(this.heat + 0.08, 0, 1); return true; }
  updDoorExit(w) { const d = this.door, e = d.e; // 0-0.7 s open the door, then crawl through (1.6 s): both feet on the floor = escape
    if (w.t < 0.7) { w.pose = getPose({ $: 'crouch', fs: 110, fe: 10 }); const k = clamp(w.t / 0.7, 0, 1); w.x = lerp(w.dx0, d.x - e.n.x * 0.35, k); w.y = lerp(w.dy0, d.y - e.n.y * 0.35, k); return; }
    const k = clamp((w.t - 0.7) / (1.6 - w.S.speed / 400), 0, 1); const sx = d.x - e.n.x * 0.35, sy = d.y - e.n.y * 0.35, out = this.ring.apronW + 0.9;
    if (d.exit) { const P = [{ x: sx, y: sy, z: d.z0 ?? RING_Z }, ...d.exit], f = k * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), u = f - i; w.x = lerp(P[i].x, P[i + 1].x, u); w.y = lerp(P[i].y, P[i + 1].y, u); w.z = lerp(P[i].z, P[i + 1].z, Math.min(1, u * 2)); } // blue cage: through the doorway, down the steps
    else { w.x = sx + e.n.x * out * k; w.y = sy + e.n.y * out * k; w.z = k < 0.6 ? RING_Z : lerp(RING_Z, 0, (k - 0.6) / 0.4); } w.pose = getPose(k < 0.6 ? { $: 'kneelBoth', t: 30 } : 'getup1'); w.walkPh += DT * 6;
    if (k >= 1) { this.highSpots += 1; this.sfx('cage'); return this.endMatch(w.team, 'Escaped through the Door', this.oppsOf(w), w); } }
  pullBack(t, by) { // stop an escape (door, cage climb) — dragged back in
    if (t.state === 'doorExit') { const d = this.door; t.x = d.x - d.e.n.x * 0.8; t.y = d.y - d.e.n.y * 0.8; t.z = d.z0 ?? RING_Z; }
    t.z = Math.min(t.z, RING_Z + 6); t.setState('down', { downT: 1.2, downFace: 'down', fall: 0.3 }); this.hurt(t, by, 'body', 3); this.pop(t, 'PULLED BACK IN!', '#ffd23c'); this.impact(t, 0.9, { src: 'pulled-back' }); this.heat = clamp(this.heat + 0.1, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); }
  // ---------------- cage climbing ----------------
  updCage(w) {
    const e = w.cageE; w.pose = getPose({ $: 'climb', t: 0 }); w.dir = Math.atan2(e.n.y, e.n.x); const rg = this.ring.ringAt(w.x, w.y); const sd = rg.sd(w.x, w.y); w.x += e.n.x * (-0.25 - sd); w.y += e.n.y * (-0.25 - sd);
    const sp = 6 + (w.inp.pressed.use || w.inp.pressed.run ? 9 : 0) + (w.brain ? w.brain.climbBoost() : 0); w.cz += sp * DT * (0.6 + w.stam / 200) * 1.6; w.z = RING_Z + w.cz; w.pose.y += Math.sin(w.t * 10);
    const esc = this.rules.escape === 'both' || this.rules.escape === 'top'; const top = this.rules.warcage ? CAGE_TOP - 14 : CAGE_TOP - 8;
    if (w.cz >= top && esc && !w.overT) { w.overT = 0.01; }
    else if (w.cz >= top && !esc) { w.cz = top; w.z = RING_Z + top; return w.setState('cageTop'); }
    if (w.overT) { w.overT += DT; w.pose = getPose({ $: 'perch', r: 20 }); if (w.overT > 0.8) { const R = this.ring; w.x += e.n.x * (R.apronW + 1.3); w.y += e.n.y * (R.apronW + 1.3); w.z = 0; this.highSpots += 1.5; this.sfx('cage'); return this.endMatch(w.team, 'Escaped over the Cage', this.oppsOf(w), w); } }
    if ((w.inp.pressed.pin || w.inp.pressed.strong) && w.cz < 10) { w.z = RING_Z; w.setState('stand'); }
  }
  /** perched high on the cage wall (WarCage roof, or escape off): dive onto someone, or climb back down */
  ctrlCageTop(w) { w.pose = breathe(getPose({ $: 'perch', r: 10 }), this.time); w.z = RING_Z + w.cz; const o = this.nearestOpp(w); if (o) w.dir = Math.atan2(o.y - w.y, o.x - w.x);
    if (w.inp.pressed.pin || w.inp.pressed.use || w.t > 6) { w.z = RING_Z; const p = this.ring.clampTo(w.x, w.y, -0.6); w.x = p.x; w.y = p.y; return w.setState('stand'); }
    const b = this.btn(w); if (b) { let tgt = null, bd = 7; for (const op of this.oppsOf(w)) { const d = dist(w.x, w.y, op.x, op.y); if (d < bd && op.area === 'ring') { bd = d; tgt = op; } }
      this.banner('OFF THE TOP OF THE CAGE!', '#ffd23c'); this.highSpots += 1.5; this.startDive(w, tgt, tgt && tgt.state !== 'down' ? w.set.topStand : w.set.topDown, false); } }
  // ---------------- ladders: climb, the grab mini-game, contests, tipping ----------------
  /** late in a match, contests get less effective so CPU matches build to a finish (1 → 0.45 between 10 and 25 game-min) */
  lateK() { const mins = this.clock / 60; return clamp(1 - (mins - 8) / 20, 0.35, 1) * (1 - this.urgency() * 0.3); }
  ladderUnderItem(L) { const it = this.item; return it && !it.taken && L && dist(L.x, L.y, it.x, it.y) < 1.5; }
  startClimbLadder(w, lad) { if (!lad.climber) { lad.climber = w; w.ladSide = 0; } else if (!lad.climber2 && lad.climber !== w) { lad.climber2 = w; w.ladSide = 1; this.pop(w, 'CLIMBS THE OTHER SIDE!', '#ffd23c'); this.heat = clamp(this.heat + 0.08, 0, 1); } else return false;
    w.lad = lad; w.held = null; w.setState('climbLadder'); this.sfx('ladder', 0.4); return true; }
  leaveLadder(w) { const L = w.lad; if (L) { if (L.climber === w) L.climber = null; if (L.climber2 === w) L.climber2 = null; } w.lad = null; w.grab = null; }
  ladderSpot(w) { const L = w.lad, s = w.ladSide ? 1 : -1, c = Math.cos(L.dir + Math.PI / 2), d = Math.sin(L.dir + Math.PI / 2); return { x: L.x + c * 0.28 * s, y: L.y + d * 0.28 * s }; }
  updLadder(w) {
    const L = w.lad; if (!L || L.state !== 'setup') { this.leaveLadder(w); return this.knockOff(w); }
    const sp0 = this.ladderSpot(w); w.x = sp0.x; w.y = sp0.y;
    const other = L.climber === w ? L.climber2 : L.climber;
    if (w.state === 'climbLadder') { w.pose = getPose('climb'); w.pose.fh = 70 + Math.sin(w.t * 9) * 25; w.climbZ = Math.min(ladH(L), (w.climbZ || 0) + DT * 22 * (0.6 + w.S.speed / 150)); w.z = L.z + w.climbZ; if (w.climbZ >= ladH(L)) { w.climbZ = 0; w.setState('onLadder'); } if (w.inp.pressed.pin) { this.leaveLadder(w); w.z = L.z; w.climbZ = 0; w.setState('stand'); } return; }
    w.z = L.z + ladH(L) + Math.sin(this.time * 7) * (L.wobble || 0) * 2; w.face = w.ladSide ? -1 : 1;
    // both at the top: brawl on top of the ladder
    if (other && ['onLadder', 'grab'].includes(other.state) && w.state !== 'ladderBrawl') { this.startLadderBrawl(w, other); return; }
    if (w.state === 'ladderBrawl') return this.updLadderBrawl(w);
    if (w.state === 'onLadder') { w.pose = breathe(getPose('perch'), this.time);
      if (this.ladderUnderItem(L)) { const p = w.inp.pressed; if (p.use || p.strong || p.med || p.weak || (w.brain && w.t > 0.25)) this.startGrab(w); }
      else { const b = this.btn(w); if (b) { let tgt = this.nearestOpp(w); this.leaveLadder(w); this.banner('OFF THE LADDER!', '#ffd23c'); this.highSpots += 1; return this.startDive(w, tgt, tgt && tgt.state !== 'down' ? w.set.topStand : w.set.topDown, false); } }
      if (w.inp.pressed.pin) { this.leaveLadder(w); w.z = L.z; w.setState('stand'); } return; }
    if (w.state === 'grab') return this.updGrab(w);
  }
  /** Grab mini-game (stop the meter): a needle sweeps a bar; press any button (or tap) while it is inside the gold zone.
   *  GRIPS good presses unhook the item. A miss shakes the ladder; enough shaking tips you off. Opponents can knock the
   *  ladder, tip it over, or climb the other side to fight on top. */
  startGrab(w) { w.setState('grab'); const kept = this.urgency() > 0.3 ? Math.min(GRIPS - 1, w.bestGrips || 0) : 0; w.grab = { pos: 0, dir: 1, zone: this.newZone(kept), grips: kept, cool: 0, speed: 1.05, misses: 0 }; if (w.brain) w.brain.onGrab(w.grab); if (!w.grabbedOnce) { w.grabbedOnce = true; this.pop(w, 'REACHING!', '#ffd23c'); this.heat = clamp(this.heat + 0.12, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); } }
  newZone(g) { const wdt = 0.24 - g * 0.04 + this.urgency() * 0.22; const c = 0.2 + Math.random() * 0.6; return { a: clamp(c - wdt / 2, 0.02, 0.98 - wdt), b: 0 , w: wdt }; }
  updGrab(w) { const G = w.grab, L = w.lad; w.pose = getPose({ $: 'liftHigh', y: 20 }); w.pose.fs += Math.sin(this.time * 12) * 4;
    G.pos += G.dir * DT * G.speed * (1 + G.grips * 0.28); if (G.pos >= 1) { G.pos = 1; G.dir = -1; } if (G.pos <= 0) { G.pos = 0; G.dir = 1; } G.cool -= DT; G.flash = Math.max(0, (G.flash || 0) - DT);
    const p = w.inp.pressed; let press = !!(p.use || p.weak || p.med || p.strong || p.run); if (w.brain) press = w.brain.grabPress(G) || false;
    if (press && G.cool <= 0) { G.cool = 0.22; const z = G.zone; const inZ = G.pos >= z.a && G.pos <= z.a + z.w;
      if (inZ) { G.grips++; w.bestGrips = Math.max(w.bestGrips || 0, G.grips); this.progress(); G.flash = 0.25; G.hit = 'good'; this.sfx('chair', 0.35); this.pop(w, G.grips >= GRIPS ? 'GOT IT!' : 'GRIP ' + G.grips + '/' + GRIPS, '#ffd23c'); this.item.sway = 1; G.zone = this.newZone(G.grips); this.heat = clamp(this.heat + 0.05, 0, 1);
        if (G.grips >= GRIPS) { const it = this.item; it.taken = true; it.holder = w; this.highSpots += 2; this.emit({ type: 'crowd', kind: 'cheer' }); this.banner(it.kind === 'belt' ? 'THE CHAMPIONSHIP IS RETRIEVED!' : it.kind === 'trophy' ? 'THE TROPHY IS RETRIEVED!' : 'THE BRIEFCASE IS RETRIEVED!', '#ffd23c'); return this.endMatch(w.team, 'Ladder Retrieval', this.oppsOf(w), w); } }
      else { G.misses++; G.hit = 'miss'; G.flash = 0.25; L.wobble = Math.min(1.2, (L.wobble || 0) + 0.3); this.sfx('ladder', 0.3); this.pop(w, 'SLIPS!', '#f88'); G.grips = Math.max(0, G.grips - (G.misses % 3 === 0 ? 1 : 0)); } }
    L.wobble = Math.max(0, (L.wobble || 0) - DT * 0.35); if (L.wobble >= 1.15) this.tipLadder(L, null); }
  /** shake (strike on a climber) — returns true if the climber fell */
  shakeLadder(L, by, amt = 0.45) { L.wobble = Math.min(1.3, (L.wobble || 0) + amt); this.sfx('ladder', 0.6); for (const c of [L.climber, L.climber2]) if (c && c.grab) { c.grab.grips = Math.max(0, c.grab.grips - 1); c.grab.zone = this.newZone(c.grab.grips); } if (L.wobble >= 1.15) { this.tipLadder(L, by); return true; } return false; }
  tipLadder(L, by) { const cl = [L.climber, L.climber2].filter(Boolean); L.climber = null; L.climber2 = null; L.state = 'floor'; L.wobble = 0; L.tipT = 0.6; this.sfx('ladder', 0.9); this.impact(null, 0.9, { x: L.x, y: L.y, kg: 60, h: 40, src: 'ladder' }); this.emit({ type: 'shake', amt: 3 });
    if (by) { by.stats.moves.add('ladderTip'); this.pop(by, 'TIPS THE LADDER!', '#ffd23c'); }
    for (const c of cl) { c.lad = null; c.grab = null; c.z = Math.max(c.z, RING_Z + 20); this.knockOff(c); c.downT += 1.6 + c.dmgRatio() * 2.5; this.hurt(c, by, 'body', 6); this.checkLand(c, by, true); }
    this.banner(cl.length ? 'THE LADDER GOES OVER!' : 'LADDER KNOCKED DOWN!', '#ffd23c'); this.heat = clamp(this.heat + 0.15 * (cl.length ? 1 : 0.3), 0, 1); this.highSpots += cl.length ? 1.2 : 0; }
  startLadderBrawl(w, o) { for (const x of [w, o]) { x.grab = null; x.setState('ladderBrawl'); } this.brawl = { a: w, b: o, bal: 0, t: 0 }; w.brawl = o.brawl = this.brawl; this.banner('SLUGFEST ON TOP OF THE LADDER!', '#ffd23c'); this.heat = clamp(this.heat + 0.2, 0, 1); this.emit({ type: 'crowd', kind: 'ooh' }); }
  updLadderBrawl(w) { const B = w.brawl; if (!B || !w.lad) { w.setState('onLadder'); return; } const me = B.a === w ? 1 : -1; const o = B.a === w ? B.b : B.a;
    if (o.state !== 'ladderBrawl' || o.lad !== w.lad) { w.brawl = null; return w.setState('onLadder'); }
    if (me === 1) B.t += DT; w.pose = getPose(Math.floor((this.time + (me > 0 ? 0 : 0.25)) * 4) % 2 ? 'punch' : 'punchWind'); w.dir = Math.atan2(o.y - w.y, o.x - w.x);
    const p = w.inp.pressed; let hits = (p.weak || p.med || p.strong) ? 1 : 0; if (w.brain) hits += w.brain.brawlPunch(); if (hits) { B.bal += me * (6 + w.S.strike / 20 + w.stam / 40) * hits; this.sfx('hit', 0.5); this.hurt(o, w, 'head', 1.2 * hits); }
    if (me === 1) { B.bal *= 1 - DT * 0.05; if (Math.abs(B.bal) >= 100 || B.t > 9) { const loser = B.bal > 0 ? B.b : B.bal < 0 ? B.a : (Math.random() < 0.5 ? B.a : B.b); const win = loser === B.a ? B.b : B.a; this.brawl = null; B.a.brawl = B.b.brawl = null;
      this.leaveLadder(loser); loser.z = Math.max(loser.z, RING_Z + 30); this.knockOff(loser); loser.downT += 1.5; this.banner(loser.name.toUpperCase() + ' FALLS!', '#ffd23c'); win.setState('onLadder'); } } }
  // ---------------- damage ----------------
  hurt(t, src, part, amt) {
    if (!t || amt <= 0) return; part = part || 'body'; let k = 1; if (t.tacks.skin > 0) k *= 1 + 0.035 * Math.min(15, t.tacks.skin);
    k *= (1.15 - (t.S.tough - 50) / 300) * DMG * this.lateDmg(); const a = amt * k;
    t.dmg[part] = (t.dmg[part] || 0) + a; for (const o of ['head', 'body', 'arms', 'legs']) if (o !== part) t.dmg[o] += a * 0.12;
    t.stam = Math.max(0, t.stam - a * 1.3); t.spirit = Math.max(0, t.spirit - a * 0.6); t.stats.taken += a;
    if (src) { src.spirit = Math.min(100, src.spirit + (a * 1.7 + src.S.charisma / 60) * (0.8 + this.heat * 0.7)); src.stats.dealt += a; } // a hot crowd fills SPECIAL faster
    if (part === 'head' && this.rules.blood && t.dmg.head > t.maxHP * 0.55 && a > 8) this.bleedMaybe(t, 0.12);
    if (src) this.smear(src, t); if (t.bleeding && amt > 6) this.decal('blood', t.x + rnd(-0.4, 0.4), t.y + rnd(-0.4, 0.4), t.z);
    this.emit({ type: 'hit', id: t.id });
  }
  bleedMaybe(t, p) { if (this.rules.blood && !t.bleeding && chance(p)) this.bleed(t); }
  bleed(t) { if (!this.rules.blood || t.bleeding) return; t.bleeding = true; t.blood = Math.max(t.blood, 0.2); this.pop(t, 'BUSTED OPEN!', '#f33'); this.heat = clamp(this.heat + 0.1, 0, 1); this.decal('blood', t.x, t.y); }
  /** persistent stains (painted into the floor/ring layers by the renderer). z: surface height (table top, apron, floor). Capped for iPhone. */
  decal(kind, x, y, z) { const base = this.ring.area(x, y) === 'floor' ? 0 : RING_Z; const zz = z !== undefined && z > base + 4 && z < base + 14 ? base + TABLE_Z : base; this.decals.push({ kind, x, y, s: rnd(0.6, 1.3), z: zz, seed: Math.random() }); this.decalN = (this.decalN || 0) + 1; if (this.decals.length > 320) this.decals.shift(); this.emit({ type: 'decal' }); }
  /** blood transfers on contact: a bleeding wrestler smears the opponent (and the weapon) */
  smear(a, b) { if (!this.rules.blood) return; if (a.bleeding && b) b.blood = Math.min(1, Math.max(b.blood, 0.08) + 0.02); if (b && b.bleeding && a) a.blood = Math.min(1, Math.max(a.blood, 0.08) + 0.015); }
  momentumTo(team, amt) { this.momentum = clamp(this.momentum + (team === 0 ? 1 : -1) * amt, -60, 60); const lead = this.momentum > 15 ? 0 : this.momentum < -15 ? 1 : this.lastLeader; if (lead !== this.lastLeader && this.lastLeader !== -1) this.swings++; this.lastLeader = lead; }
  // ---------------- separation, ref, objects ----------------
  separate() {
    const ws = this.all.filter(w => !w.hidden && ['stand', 'run', 'stun', 'taunt', 'tacks', 'getup', 'atk'].includes(w.state));
    for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) { const a = ws[i], b = ws[j]; if (a.area !== b.area) continue; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d <= 0.001) { const t = (a.dir || 0) + Math.PI / 2 + (a.team - b.team) * 0.7; dx = Math.cos(t) * 0.01; dy = Math.sin(t) * 0.01; d = 0.01; } /* stacked on the exact same spot (strikes whiff forever): split them */ if (d < 0.55 && d > 0.001) { const p = (0.55 - d) / 2; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; } }
  }
  /** referees (owner 2027-01-02): cfg.referee = the chosen one's id (data/referee.js; Play.start resolves Default / Random). Extra referees
   *  (WarCage's second ring, the Punjabi Prison door refs) are the other referees in turn. r.rid = whose look + style (copied online). */
  setupRefs() { this.refD = refById(this.cfg.referee); const others = REFEREES.filter(x => x !== this.refD); let k = 0; const nx = () => others.length ? others[k++ % others.length].id : this.refD.id;
    this.ref.rid = this.refD.id; for (const r of this.refs) if (r !== this.ref) r.rid = nx(); if (this.pj) for (const d of this.pj.doors) if (d.ref) d.ref.rid = nx(); }
  /** seconds between the slaps: the referee's pace. Earl Hebner's rare easter egg: a storyline fast count on the three (never online / in title matches) */
  countGap(ref, P) { const st = refById(ref.rid).style; if (P.count === 2 && P.fast === undefined) P.fast = !!st.fastEgg && !this.cfg.noEgg && !this.cfg.rules.title && chance(st.fastEgg);
    if (P.fast && P.count === 2) { if (!P.fastSaid) { P.fastSaid = true; ref.say = 'FAST!'; ref.sayT = 0.4; } return st.count * 0.3; } return st.count; }
  /** the count: arm up, then the slap (Tony S.: as before · Earl Hebner: a big full-arm swing from straight up · Charles Robinson: down flat on the mat) */
  countPose(st, t) { const slap = t < 0.25 * st.count / 0.8; if (st.low) return getPose({ $: 'kneel', y: 7.5, t: 62, n: -14, fs: slap ? 40 : st.slap, fe: slap ? 0 : 20, bs: 60, be: 30 });
    if (st.slap > 140) return getPose({ $: 'kneel', t: 34, fs: slap ? 12 : st.slap, fe: slap ? 0 : 6 }); return getPose({ $: 'kneel', fs: slap ? 20 : st.slap, t: 30 }); }
  /** idle stance between the action (Hebner: leaning in, hands together at the belt · Robinson: light on his toes) */
  refIdle(st) { const p = breathe(getPose('idle'), this.time); if (st.idle === 'hebner') Object.assign(p, { t: p.t + 9, n: p.n - 4, fs: 34, fe: 78, bs: 30, be: 82 }); else if (st.idle === 'robinson') { const b = Math.max(0, Math.sin(this.time * 7)); p.y += b * 0.7; p.fk -= b * 8; p.bk -= b * 8; p.fs = 24; p.bs = 18; p.fe = 40; p.be = 44; } return p; }
  /** Robinson's strut: every ~9 s of quiet a 2.4 s walk a metre and a half sideways, chest out, arms swinging — then back to work */
  refStrut(r) { r.strutN = (r.strutN ?? 6) - DT; if (r.strutN > 0) return null; if (r.strutN < -2.4) { r.strutN = 8 + (r.t % 3); return null; }
    if (!r.strutP) r.strutP = { x: r.x, y: r.y, a: r.dir + Math.PI / 2 }; const a = r.strutP.a; const k = r.strutN > -1.2 ? 1 : -1; const RG = this.ring.rings[r.ring || 0]; const p = RG.clampTo(r.strutP.x + Math.cos(a) * 1.5 * k, r.strutP.y + Math.sin(a) * 1.5 * k, -0.8); if (r.strutN < -2.35) r.strutP = null; return p; }
  updRef(r = this.ref) {
    const R = this.ring, RG = R.rings[r.ring || 0]; r.t += DT; if (r.sayT > 0) r.sayT -= DT;
    if (r.state === 'down') { r.downT -= DT; r.pose = getPose('lyingUp'); if (r.downT <= 0) { r.state = 'walk'; } return; }
    let tx, ty; let P = this.pins || this.subs; if (P && R.multi && R.ringAt(P.def.x, P.def.y) !== RG) P = null;
    if (P) { const hd = this.headDir(P.def); const c1 = { x: P.def.x + hd.x * 1.05 - hd.y * 0.6, y: P.def.y + hd.y * 1.05 + hd.x * 0.6 }, c2 = { x: P.def.x + hd.x * 1.05 + hd.y * 0.6, y: P.def.y + hd.y * 1.05 - hd.x * 0.6 };
      const c = (c1.x + c1.y) <= (c2.x + c2.y) ? c1 : c2; tx = c.x; ty = c.y; } // Phase 5: kneel by the head on the far side (upstage), so the ref never stands over the cover
    else { let act = this.all.filter(w => (w.legal || this.tornado) && !w.out && w.state !== 'waiting'); if (R.multi) act = act.filter(w => R.ringAt(w.x, w.y) === RG); let cx = 0, cy = 0; act.forEach(w => { cx += w.x; cy += w.y; }); if (act.length) { cx /= act.length; cy /= act.length; } else { cx = RG.cx; cy = RG.cy; }
      const a = Math.atan2(cy - RG.cy, cx - RG.cx) + Math.PI * 0.75; tx = RG.cx + (cx - RG.cx) * 0.6 + Math.cos(a) * 2.6; ty = RG.cy + (cy - RG.cy) * 0.6 + Math.sin(a) * 2.6; }
    // falls count anywhere: the referee follows the cover to the apron / floor (otherwise he stays inside the ropes)
    const outPin = P && this.ring.area(P.def.x, P.def.y) !== 'ring'; const p = outPin ? { x: tx, y: ty } : RG.clampTo(tx, ty, -0.6); tx = p.x; ty = p.y;
    const st = refById(r.rid).style; const strut = !P && st.idle === 'robinson' ? this.refStrut(r) : null; if (strut) { tx = strut.x; ty = strut.y; } // Charles Robinson: a Flair strut now and then
    const d = dist(r.x, r.y, tx, ty); const sp = P ? st.run : strut ? 1.5 : 2.0, sprint = P && st.run > 4.5 && d > 0.6; // Robinson sprints to every cover
    if (d > 0.15) { r.x += (tx - r.x) / d * Math.min(d, sp * DT); r.y += (ty - r.y) / d * Math.min(d, sp * DT); r.dir = Math.atan2(ty - r.y, tx - r.x); r.ph += DT * (sprint ? 13 : 9); r.pose = walkPose(r.ph, sprint ? 1 : 0); if (strut) Object.assign(r.pose, { t: -10, n: -12, fs: 60 + Math.sin(r.ph) * 45, bs: 60 - Math.sin(r.ph) * 45, fe: 70, be: 70 }); }
    else { r.pose = P && this.pins ? this.countPose(st, this.pins.countT || 0) : this.refIdle(st); const o = this.all.find(w => w.legal && w.state !== 'waiting'); if (o) r.dir = Math.atan2(o.y - r.y, o.x - r.x); }
    const s = Math.cos(r.dir) - Math.sin(r.dir); if (Math.abs(s) > 0.2) r.face = s > 0 ? 1 : -1; r.z = this.ring.area(r.x, r.y) === 'floor' ? 0 : RING_Z;
  }
  updObjects() { for (const o of this.objects) if (o.state === 'held' && o.holder) { const w = o.holder; const f = w.fv(); o.x = w.x + f.x * 0.2; o.y = w.y + f.y * 0.2; o.z = w.z + 22; o.dir = w.dir; } }
  updFx() { for (const t of this.texts) { t.life -= DT; t.z += DT * 10; } this.texts = this.texts.filter(t => t.life > 0); }
  // ---------------- rules / win conditions ----------------
  updRules() {
    if (this.phase !== 'fight') return;
    // countout
    if (this.rules.countout) {
      const legal = this.all.filter(w => (w.legal || this.tornado) && !w.out); const outside = legal.filter(w => w.area !== 'ring' && !['trans', 'pairA', 'pairD', 'dive'].includes(w.state));
      if (outside.length && this.ref.state !== 'down') { const prev = Math.floor(this.countout); this.countout += DT * 1.35; const n = Math.floor(this.countout); if (n > prev && n > 0) { this.emit({ type: 'countout', n }); this.ref.say = n + '!'; this.ref.sayT = 0.6; }
        if (this.countout >= 20) { const teamsOut = new Set(outside.map(w => w.team)); if (teamsOut.size >= this.teams.length) return this.restartMatch('Double Count-Out'); return this.endMatch(1 - outside[0].team, 'Count-Out', outside); } }
      else if (!outside.length) this.countout = 0;
    }
    // No time limits and no draws (Chase, 2026-12-28): matches escalate instead (see urgency / lateDmg) and CPUs commit to
    // their win condition. SAFETY_CAP is only a bug guard — tests treat reaching it as a failure; it is never shown as a draw.
    // last escalation (30 game-min): the referee rules that falls now count anywhere, so a brawl on the floor still ends in a pin
    if (!this.anywhere && this.clock >= 30 * 60 && this.rules.pins && !this.rules.fca && !this.rules.ladder) { this.anywhere = true; this.rules.fca = true; this.rules.countout = false; this.banner('FALLS NOW COUNT ANYWHERE!', '#ffd23c'); this.ref.say = 'ANYWHERE!'; this.ref.sayT = 1.5; }
    if (this.clock >= (SAFETY_CAP + (this.rm ? this.rm.total * this.rm.every * CLOCK / 60 : 0)) * 60) { this.capped = true; /* Royal Rumble: + the time it takes everyone to come out */ if (typeof console !== 'undefined') console.warn('WW27 safety cap reached', this.cfg.rules.type); const t = this.leaderTeam(); return this.endMatch(t, 'Referee Stoppage', this.all.filter(w => w.team !== t)); }
    // AI partner saves
    if (this.pins && this.tagMode && this.pins.count >= 1 && !this.saving) { const tm = this.pins.def.team; const mate = this.teams[tm].find(m => !m.legal && m.state === 'apron' && m.ctrl === 'cpu'); if (mate && chance(0.012 * (1 + mate.L.aggression / 50))) { this.saving = true; this.save(mate); } }
  }
  save(mate) { const P = this.pins; if (!P) { this.saving = false; return; } const att = P.att; const p = { x: att.x, y: att.y }; const q = this.ring.clampTo(mate.x, mate.y, -0.5);
    mate.saveFrom = mate.apronSpot; this.startTrans(mate, q, 0.4, 'enter', 'stand');
    mate.tr.after = () => { mate.saving = true; mate.brain = mate.brain || new Brain(mate); mate.brain.saveTarget = att; };
  }
  /** Escalation 0..1: grows after 12 game-min and when nobody has made progress (pin counts, submissions, big moves) for 3 game-min. */
  /** how far a downed opponent can be dragged onto a set-up table: 2.4 m, growing to 4.4 m as a match drags on (Tables: CPUs could
   *  keep standing tables up just out of reach of an opponent lying by the barricade until the safety cap) */
  tableReach() { return 2.4 + this.urgency() * 2 + Math.max(0, this.clock / 60 - 25) * 0.6; } // past 25 game-min: drag them across the ring if that's where the table is
  urgency() { const mins = this.rm ? rumbleUrgMins(this) : this.clock / 60; /* Royal Rumble: the urgency clock starts once everyone is in */ const stall = (this.clock - (this.progressClock || 0)) / 60; return clamp(Math.max((mins - 12) / 10, (stall - 3) / 3), 0, 1); }
  /** damage multiplier that rises as the match goes on, so finishers and pins land more late in a match */
  lateDmg() { const mins = this.clock / 60; return 1 + clamp((mins - 8) * 0.05, 0, 1.5) + this.urgency() * 0.5; }
  progress() { this.progressClock = this.clock; }
  /** the team that has dealt the most damage (only used by the internal safety cap) */
  leaderTeam() { let best = 0, bv = -1; this.teams.forEach((tm, ti) => { const v = tm.reduce((s, w) => s + w.stats.dealt, 0); if (v > bv) { bv = v; best = ti; } }); return best; }
  /** No draws: a double count-out (or any finish without a winner) makes the referee restart the match as No DQ / no count-out. */
  restartMatch(why) { this.restarts = (this.restarts || 0) + 1; this.rules.dq = false; this.rules.countout = false; this.cfg.rules = Object.assign({}, this.cfg.rules, { restarted: true }); this.countout = 0; this.progress();
    this.banner((this.refD || REFEREE).name.toUpperCase() + ' ORDERS IT RESTARTED — NO DQ, NO COUNT-OUT!', '#ffd23c'); this.emit({ type: 'crowd', kind: 'pop' }); this.ref.say = 'RESTART!'; this.ref.sayT = 1.5; this.restartNote = why; }
  endMatch(winTeam, method, losers, winner) {
    if (this.phase !== 'fight') return;
    if (this.ch && winTeam >= 0) { if (chamberElim(this, winTeam, method, losers, winner)) return; losers = this.all.filter(w => w.team !== winTeam); }
    if (!(winTeam >= 0)) return this.restartMatch(method); this.phase = 'end'; this.pins = null; this.subs = null; this.sfx('bells'); this.emit({ type: 'crowd', kind: 'cheer' });
    this.result = { winTeam, method, losers: losers.map(l => l.id), winner: winner ? winner.id : null, scorer: winner ? winner.d.id : null, loserIds: losers.map(l => l.d.id), clock: this.clock, time: this.time, type: this.cfg.rules.type, rumble: this.rm ? rumbleStats(this) : undefined, elims: this.ry ? this.ry.elims : this.ch ? this.ch.elims : this.tElims && this.tElims.length ? this.tElims : undefined };
    for (const w of this.all) { if (winTeam >= 0 && w.team === winTeam && !['down', 'pinned', 'subD'].includes(w.state)) w.setState('celebrate'); }
    this.result.rating = this.rate(); this.banner(winTeam < 0 ? 'DRAW' : method.toUpperCase() + '!', '#ffd23c');
  }
  rate() {
    const mins = this.clock / 60; let s = Math.min(1.3, mins / 9);
    const uniq = new Set(); let rev = 0, fin = 0, nf = 0, dealt = [0, 0];
    for (const w of this.all) { w.stats.moves.forEach(m => uniq.add(m)); rev += w.stats.reversals; fin += w.stats.finishers; nf += w.stats.nearfalls; dealt[w.team] = (dealt[w.team] || 0) + w.stats.dealt; }
    s += Math.min(1.2, uniq.size / 14) + Math.min(1.1, nf * 0.38) + Math.min(0.5, rev * 0.06) + Math.min(0.6, fin * 0.22) + Math.min(0.8, this.highSpots * 0.12) + Math.min(0.5, this.swings * 0.12) + this.heat * 0.4;
    const m = this.result.method; if (/Count|Disq/.test(m)) s -= 0.75; if (/Draw/.test(m) && !/Time/.test(m)) s -= 0.5; if (mins < 3) s -= 1;
    const hi = Math.max(...dealt), lo = Math.min(...dealt); if (lo > 0 && hi / lo > 4) s -= 0.6;
    return clamp(Math.round(s * 4) / 4, 0, 5);
  }
}
function shoveAnim() { return { dur: 0.5, hit: 0.25, reach: 1.2, frames: [{ t: 0, a: 'punchWind' }, { t: 0.2, a: 'punch' }, { t: 0.5, a: 'stance' }] }; }
function swingAnim() { return { dur: 0.62, hit: 0.32, reach: 1.45, frames: [{ t: 0, a: 'holdWeapon' }, { t: 0.18, a: 'swingWind' }, { t: 0.32, a: 'swing' }, { t: 0.62, a: 'holdWeapon' }] }; }
