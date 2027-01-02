// WWE Pack (hidden DLC): Shawn Michaels (WWE 2008) + Ric Flair (WWE 2008), owner 2027-01-02 — billed sizes, real 2008 movesets, gear,
// entrances (pyro rain kneel, no crotch chop; robe flare), themes (original strut / public-domain Strauss fanfare), Flair's sells
// (flop, flip to the apron, slammed off the top), HBK's battle-royal skin-the-cat edge. node tests/wwe-legends08.mjs
import assert from 'assert/strict'; import fs from 'fs';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
import { MOVES, anim } from '../src/data/moves.js';
import { TRACKS } from '../src/audio/music/tracks.js';
import { catchChance } from '../src/engine/royal.js';
const S = await import('../src/render/sprite.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8'));
const HBK = P.roster.find(w => w.id === 'wwe-shawn-michaels'), RF = P.roster.find(w => w.id === 'wwe-ric-flair');
const idle = () => ({ dx: 0, dy: 0, held: {}, pressed: {} });
const mk = (a, b, rules = {}) => { const m = new Match({ teams: [[normWrestler(a)], [normWrestler(b)]], rules: Object.assign(defaultRules(), rules), arena: defaultArena() }); for (const w of m.all) { w.brain = null; w.ctrl = 'none'; } return m; };
const run = (m, secs, until) => { for (let i = 0; i < secs * 60; i++) { m.step([idle(), idle()]); m.events.length = 0; if (until && until()) return true; } return false; };

t('both in the hidden WWE Pack only, display names, billed 6\'1" (225 lb / 243 lb)', () => {
  assert.ok(P.hidden && P.dlc); assert.equal(HBK.name, 'Shawn Michaels (WWE 2008)'); assert.equal(RF.name, 'Ric Flair (WWE 2008)'); assert.equal(HBK.promo, 'wwe'); assert.equal(RF.promo, 'wwe');
  assert.equal(HBK.heightCm, 185); assert.equal(HBK.weightKg, 102); assert.equal(RF.heightCm, 185); assert.equal(RF.weightKg, 110);
  for (const f of fs.readdirSync('src/data/packs')) { if (f === 'wwe' || !fs.existsSync(`src/data/packs/${f}/pack.json`)) continue; const p = JSON.parse(fs.readFileSync(`src/data/packs/${f}/pack.json`, 'utf8')); assert.ok(!(p.roster || []).some(w => /shawn michaels|\(WWE 2008\)/i.test(w.name)), f); } });
t('Michaels moveset: Sweet Chin Music (tuning up the band → superkick) finisher; elbow drop, flying forearm + kip-up, inverted atomic + Manhattan drop, figure-four, scoop slam, moonsault to the floor, crossbody', () => {
  for (const [k, id] of Object.entries(HBK.moves)) assert.ok(MOVES[id] && anim(id), k + ' ' + id);
  assert.deepEqual(HBK.finMoves, ['tuneKick']); assert.equal(HBK.moves.fin2, 'tuneKick'); assert.equal(MOVES.tuneKick.cat, 'strike'); assert.equal(HBK.moveNames.tuneKick, 'Sweet Chin Music');
  const a = anim('tuneKick'); assert.ok(a.hit > 1.0 && a.frames.filter(f => f.a && f.a.fk === -52).length >= 3, 'stomps before the kick');
  for (const [slot, id, nm] of [['topDown', 'diveElbow', 'Diving Elbow Drop'], ['runA', 'flyForearm', 'Flying Forearm'], ['grC', 'invAtomicDrop', 'Inverted Atomic Drop'], ['grB2', 'manhattanDrop', 'Manhattan Drop'], ['gLegC', 'figureFour', 'Figure-Four Leglock'], ['grB', 'scoopSlam', 'Scoop Slam'], ['outDive', 'outMoonsault', 'Moonsault to the Floor'], ['topStand', 'diveCrossbody', 'Flying Crossbody']]) { assert.equal(HBK.moves[slot], id, slot); assert.equal(HBK.moveNames[id], nm); }
  const ff = anim('flyForearm'); assert.ok(!ff.aDown && ff.frames[ff.frames.length - 1].a === 'stance', 'flying forearm ends on his feet (kip-up)'); assert.equal(HBK.moves.taunt, 'tTuneUp'); assert.ok(HBK.skinCat); });
t('Flair moveset: Figure-Four finisher; chops with "WOOO!", knee drop, back suplex, inverted atomic drop, eye poke, strut; low blow only through the heel-CPU cheat', () => {
  for (const [k, id] of Object.entries(RF.moves)) assert.ok(MOVES[id] && anim(id), k + ' ' + id);
  assert.deepEqual(RF.finMoves, ['figureFour']); assert.equal(RF.moves.gLegC, 'figureFour'); assert.equal(MOVES.wooChop.hitSay, 'WOOO!'); assert.equal(RF.moves.strC, 'wooChop');
  for (const id of ['kneeDropFlair', 'backSuplex', 'invAtomicDrop', 'eyePoke', 'chop']) assert.ok(Object.values(RF.moves).includes(id), id);
  assert.ok(!Object.values(RF.moves).includes('lowBlow'), 'no low blow in his slots'); assert.equal(RF.align, 'face'); assert.equal(RF.moves.taunt, 'tStrut');
  assert.ok(fs.readFileSync('src/engine/match.js', 'utf8').includes("w.d.align === 'heel'") || fs.readFileSync('src/ai/ai.js', 'utf8').includes("w.d.align === 'heel'"), 'heel CPU cheat exists'); });
t('looks: HBK red/black 2008 pants (hbk08), black wristbands, black boots, long hair + goatee, HD face; Flair blue trunks/pads/boots with RF, platinum swept hair, HD face; portraits exist', () => {
  assert.equal(HBK.look.bottom.pattern, 'hbk08'); assert.equal(HBK.look.bottom.style, 'tights'); assert.equal(HBK.look.gloves.style, 'wrist'); assert.equal(HBK.look.hair.style, 'long'); assert.equal(HBK.look.facial.style, 'goatee'); assert.equal(HBK.look.face.hd, 'hbk');
  assert.equal(RF.look.bottom.style, 'trunks'); assert.equal(RF.look.knees.style, 'pads'); assert.ok(RF.look.boots.rf); assert.equal(RF.look.hair.style, 'swept'); assert.equal(RF.look.face.hd, 'flair');
  assert.ok(S.PATTERNS.includes('hbk08') && S.TOP_PATTERNS.includes('flairrobe')); for (const w of [HBK, RF]) assert.ok(fs.existsSync('src/' + w.portrait), w.portrait);
  const R = S.robedLook(S.normLook(RF.look)); assert.equal(R.top.pattern, 'flairrobe'); assert.ok(R._hem > 1.5, 'ankle-length robe');
  const V = S.robedLook(S.normLook(HBK.look)); assert.equal(V.top.style, 'vest'); assert.equal(HBK.entrance.look.hat.style, 'cowboy'); });
t('sprites draw (both, robe/entrance gear on and off) without throwing', () => {
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (typeof k === 'string' && /Style|Width|Alpha|Cap|Join|Smoothing|font/.test(k) ? undefined : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  for (const w of [HBK, RF]) for (const robe of [false, true]) for (const p of ['idle', 'stance', 'highKick', { $: 'idle', fs: 104, bs: -100 }]) S.drawWrestler(ctx, S.normLook(Object.assign({}, w.look, { height: w.heightCm, weight: w.weightKg })), S.getPose(p), 0, 0, 1, { robe }); });
t('entrances: HBK kneels under the pyro rain, arms out + point, "HBK!" (no crotch chop anywhere); Flair robe flare + strut, "WOOOOO!"', () => {
  const b = HBK.entrance.beats; assert.ok(b.some(x => x.at === 'stage' && x.fx === 'rain' && x.taunt === 'tKneelRain')); assert.ok(b.some(x => /HBK/.test(x.say || '')));
  assert.ok(!/crotch|chop/i.test(JSON.stringify(HBK.entrance)) && !Object.keys(MOVES).some(id => /crotch/i.test(id + MOVES[id].name)));
  assert.ok(fs.readFileSync('src/modes/entrance.js', 'utf8').includes("b.fx === 'rain'"));
  const f = RF.entrance.beats; assert.ok(f.some(x => x.taunt === 'tRobeFlare' && x.at === 'stage') && f.some(x => x.taunt === 'tStrut')); assert.equal(RF.entrance.style, 'strut'); assert.equal(MOVES.tRobeFlare.say, 'WOOOOO!'); });
t('themes: HBK original "Heartbreak Strut"; Flair = public-domain Strauss fanfare, self-rendered (not Deodato); files ship; hits ≤ 3.2 s for the pyro', () => {
  const h = TRACKS[HBK.music], f = TRACKS[RF.music]; assert.equal(HBK.entrance.theme, HBK.music); assert.equal(RF.entrance.theme, RF.music);
  assert.ok(h && h.license === 'original' && fs.existsSync('src/' + h.file)); assert.ok(f && f.pd && /public-domain/.test(f.pd) && /Deodato/.test(f.pd) && fs.existsSync('src/' + f.file));
  assert.ok(!/sexy boy/i.test(JSON.stringify(h))); for (const x of [h, f]) assert.ok(x.hitAt > 0 && x.hitAt <= 3.2 && x.loopEnd > x.loopStart); });
t('Flair Flop: a knockdown strike → he staggers toward the man who hit him, then falls flat on his face ("FLAIR FLOP!")', () => {
  const m = mk(HBK, RF); const [h, r] = m.all; r.d = Object.assign({}, r.d, { sells: { flop: 1, flip: 0, slamOff: 0 } }); h.x = 0; h.y = 0; r.x = 1.0; r.y = 0; h.dir = 0; r.dir = Math.PI; h.setState('stand'); r.setState('stand');
  const pops = []; const pop0 = m.pop.bind(m); m.pop = (w, s, c) => { pops.push(s); return pop0(w, s, c); };
  const d0 = Math.hypot(r.x - h.x, r.y - h.y); h.set.strC = 'superkick'; m.startAtk(h, 'strike', 3);
  assert.ok(run(m, 3, () => r.state === 'down' && r.flopT > 0), 'flop started'); assert.equal(r.downFace, 'down'); run(m, 0.6); assert.ok(Math.hypot(r.x - h.x, r.y - h.y) < d0, 'staggers forward toward him');
  run(m, 1.0); assert.ok(pops.includes('FLAIR FLOP!')); assert.ok(!r.flopT); assert.equal(r.downFace, 'down'); });
t('Flair Flip: whipped into the corner → over the top turnbuckle and onto the apron; a normal wrestler just hits the buckles', () => {
  const m = mk(HBK, RF); const [h, r] = m.all; r.d = Object.assign({}, r.d, { sells: { flop: 0, flip: 1, slamOff: 0 } }); const c = m.ring.cornerInside(0, 0.55); r.x = c.x * 0.2; r.y = c.y * 0.2; r.dir = Math.atan2(c.y - r.y, c.x - r.x);
  r.setState('whipped', { whipCorner: 0, whipper: h }); let sawFlip = false; assert.ok(run(m, 4, () => { if (r.state === 'trans' && r.tr && r.tr.kind === 'flairFlip') sawFlip = true; return r.state === 'apron'; }), 'ends on the apron'); assert.ok(sawFlip);
  assert.ok(m.ring.sd(r.x, r.y) > 0, 'outside the ropes');
  const m2 = mk(RF, HBK); const x = m2.all[1]; const c2 = m2.ring.cornerInside(0, 0.55); x.x = c2.x * 0.2; x.y = c2.y * 0.2; x.dir = Math.atan2(c2.y - x.y, c2.x - x.x); x.setState('whipped', { whipCorner: 0, whipper: m2.all[0] });
  assert.ok(run(m2, 4, () => x.state === 'cornered'), 'HBK is cornered, no flip'); });
t('slammed off the top: Flair on the top turnbuckle + the opponent grapples him → slamOffTop (not a superplex); others still get the superplex', () => {
  assert.equal(MOVES.slamOffTop.cat, 'topGrapple'); assert.ok(anim('slamOffTop').dur > 1);
  const tryTop = (A, B, sells) => { const m = mk(A, B); const [h, r] = m.all; if (sells) r.d = Object.assign({}, r.d, { sells }); const c = m.ring.cornerInside(0, 0.42); r.x = c.x; r.y = c.y; r.setState('top'); r.z = r.surf + 27;
    const L = Math.hypot(c.x, c.y) || 1; h.x = c.x - c.x / L * 1.1; h.y = c.y - c.y / L * 1.1; h.dir = Math.atan2(r.y - h.y, r.x - h.x); h.setState('stand'); h.inp = { dx: 0, dy: 0, held: {}, pressed: { med: true } }; m.ctrlStand(h, null); const P = m.pairs[m.pairs.length - 1]; return P && P.id; };
  assert.equal(tryTop(HBK, RF, { flop: 0, flip: 0, slamOff: 1 }), 'slamOffTop'); assert.equal(tryTop(RF, HBK), 'superplex'); });
t("HBK skins the cat more often in battle royals (catchChance bonus)", () => {
  const m = mk(HBK, RF, { type: 'royal' }); const [h, r] = m.all; if (!m.ry) { m.ry = { noRopes: false }; } m.urgency = () => 0; h.stam = r.stam = 60; h.dmg.head = r.dmg.head = 0;
  const a = catchChance(m, h, 'clothes'), d0 = h.d; h.d = Object.assign({}, h.d, { skinCat: false }); const b = catchChance(m, h, 'clothes'); h.d = d0; assert.ok(a > b, `${a} > ${b}`); });
t('CPU sims: Michaels vs Flair singles end cleanly; both show their own offence', () => {
  const used = new Set(); let ends = 0;
  for (let i = 0; i < 4; i++) { const m = new Match({ teams: [[normWrestler(HBK)], [normWrestler(RF)]], rules: defaultRules(), arena: defaultArena() }); let s = 0; while (m.phase === 'fight' && s < 60 * 60 * 30) { m.step([]); m.events.length = 0; s++; } if (m.result) ends++; for (const w of m.all) for (const id of w.stats.moves) used.add(id); }
  assert.ok(ends >= 3, 'matches end: ' + ends); assert.ok([...used].some(id => ['tuneKick', 'superkick', 'flyForearm', 'manhattanDrop', 'invAtomicDrop', 'diveElbow'].includes(id)), [...used].join(',')); assert.ok([...used].some(id => ['wooChop', 'chop', 'kneeDropFlair', 'figureFour', 'backSuplex'].includes(id)), 'Flair offence'); });
console.log(`wwe Michaels + Flair (2008) tests: ${n} checks PASS`);
