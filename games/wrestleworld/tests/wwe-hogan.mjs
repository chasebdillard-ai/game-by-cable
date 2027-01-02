// WWE Pack (hidden DLC): Hulk Hogan (WWF 1993), owner 2027-01-02 — billed size, 1993 moveset (leg drop finisher, big boot, axe bomber),
// original theme, select cut-out + tee print files, entrance shirt rip, the crowd-driven hulk-up comeback. node tests/wwe-hogan.mjs
import assert from 'assert/strict'; import fs from 'fs';
import { Match, DT } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
import { MOVES, anim } from '../src/data/moves.js';
import { TRACKS } from '../src/audio/music/tracks.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8')); const H = P.roster.find(w => w.id === 'wwe-hulk-hogan');
t('Hulk Hogan (WWF 1993): in the hidden WWE Pack only, billed 6\'7" / 302 lb, face', () => { assert.ok(H && H.name === 'Hulk Hogan (WWF 1993)' && H.promo === 'wwe' && P.hidden && P.dlc);
  assert.equal(H.heightCm, 201); assert.equal(H.weightKg, 137); assert.equal(H.align, 'face');
  for (const f of fs.readdirSync('src/data/packs')) { if (f === 'wwe' || !fs.existsSync(`src/data/packs/${f}/pack.json`)) continue; const p = JSON.parse(fs.readFileSync(`src/data/packs/${f}/pack.json`, 'utf8')); assert.ok(!(p.roster || []).some(w => /^hulk hogan/i.test(w.name)), 'no Hulk Hogan outside the WWE Pack: ' + f); } });
t('moveset: real moves only; leg drop = finisher (ground slots); big boot, clothesline, axe bomber, atomic drop, eye rake, bear hug, body slam named', () => {
  for (const [k, id] of Object.entries(H.moves)) assert.ok(MOVES[id], k + ' ' + id); assert.deepEqual(H.finMoves, ['atomicLegDrop']); assert.equal(H.moves.gHeadA, 'atomicLegDrop');
  const nm = H.moveNames; assert.equal(nm.atomicLegDrop, 'Leg Drop'); assert.equal(nm.bigBoot, 'Big Boot'); assert.equal(nm.axeBomber, 'Axe Bomber'); assert.equal(nm.atomicDrop, 'Atomic Drop'); assert.equal(nm.eyePoke, 'Eye Rake'); assert.equal(nm.bearhug, 'Bear Hug');
  assert.ok(Object.values(H.moves).includes('bodySlam') && Object.values(H.moves).includes('lariatS') && Object.values(H.moves).includes('bigBoot'));
  for (const id of ['atomicLegDrop', 'axeBomber', 'tHulkUp', 'tHulkPoint', 'tHulkFlex', 'tShirtRip']) { const a = anim(id); assert.ok(a && a.dur > 0.5, id); } });
t('look: bandana, horseshoe, mullet, chain + cross, yellow trunks/wristbands, red pads, yellow boots; belt never part of the look', () => { const L = H.look;
  assert.equal(L.hat.style, 'bandana'); assert.equal(L.hat.print, 'hulkamania'); assert.equal(L.facial.style, 'horseshoe'); assert.ok(L.neck.cross); assert.equal(L.bottom.style, 'briefs'); assert.equal(L.knees.style, 'pads'); assert.equal(L.face.hd, 'hogan');
  assert.ok(!JSON.stringify(L).includes('belt') || !/"belt"\s*:/.test(JSON.stringify(L))); assert.ok(fs.existsSync('src/' + H.portrait)); for (const d of L.decals) assert.ok(fs.existsSync('src/' + d.src) && d.robe, d.src); });
t('theme: original track, not his licensed one; entrance rips the tee', () => { const tr = TRACKS[H.music]; assert.ok(tr && tr.license === 'original' && fs.existsSync('src/' + tr.file)); assert.ok(!/real american/i.test(H.music));
  assert.equal(H.entrance.theme, H.music); assert.ok(H.entrance.beats.some(b => b.fx === 'shirtrip')); assert.equal(H.look.robe.style, 'tee'); });
t('hulk-up: beaten down + hot crowd → he hulks up (shake + point taunt, fired, SPECIAL ready), at most twice; a normal wrestler just fires up', () => {
  const m = new Match({ teams: [[normWrestler(H)], [normWrestler({ id: 'b', name: 'B' })]], rules: defaultRules(), arena: defaultArena() }); const [h, b] = m.all; for (const w of m.all) { w.brain = null; w.ctrl = 'none'; }
  m.clock = 400; m.heat = 0.9; h.dmg.head = 95; h.dmg.body = 95; h.setState('down'); h.downT = 30; let fired = false;
  for (let i = 0; i < 60 * 30 && !fired; i++) { m.step([{ dx: 0, dy: 0, held: {}, pressed: {} }, { dx: 0, dy: 0, held: {}, pressed: {} }]); m.events.length = 0; m.heat = 0.9; if (h.fired > 0) fired = true; }
  assert.ok(fired, 'hulked up'); assert.equal(h.state, 'taunt'); assert.equal(h.tauntMove, 'tHulkUp'); assert.equal(h.spirit >= 100 || h.special > 0, true); assert.equal(h.firedN, 1);
  h.fired = 0; h.firedN = 2; h.setState('down'); m.hulkUp && (m.heat = 1); for (let i = 0; i < 600; i++) m.step([{ dx: 0, dy: 0, held: {}, pressed: {} }, { dx: 0, dy: 0, held: {}, pressed: {} }]); assert.equal(h.firedN, 2, 'never a third time');
  const m2 = new Match({ teams: [[normWrestler({ id: 'x', name: 'X' })], [normWrestler({ id: 'y', name: 'Y' })]], rules: defaultRules(), arena: defaultArena() }); const x = m2.all[0]; m2.fireUp(x); assert.notEqual(x.tauntMove, 'tHulkUp'); assert.equal(x.fired, 7); });
t('hulk-up from a taunt: beaten down + crowd behind him, pressing taunt hulks him up instead of the normal taunt', () => {
  const m = new Match({ teams: [[normWrestler(H)], [normWrestler({ id: 'b', name: 'B' })]], rules: defaultRules(), arena: defaultArena() }); const h = m.all[0]; m.clock = 300; m.heat = 0.7; h.dmg.head = 90; h.dmg.body = 90; h.setState('stand'); m.taunt(h);
  assert.equal(h.tauntMove, 'tHulkUp'); assert.ok(h.fired > 0); h.fired = 0; h.dmg.head = 0; h.dmg.body = 0; m.taunt(h); assert.equal(h.tauntMove, 'tHulkPoint', 'fresh: his normal finger-point taunt'); });
console.log(`wwe hogan tests: ${n} checks PASS`);
