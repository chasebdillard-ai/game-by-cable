// WWE Pack (hidden DLC): Sin Cara (WWE 2011), owner 2027-01-02 — the ORIGINAL Sin Cara: billed size, La Mística (tilt-a-whirl headscissors
// that rolls straight into an armbar) + high-flying moveset, original theme, select cut-out, mask look + HD mask, dark blue entrance with the
// trampoline ring-in. node tests/wwe-sincara.mjs
import assert from 'assert/strict'; import fs from 'fs';
import { Match } from '../src/engine/match.js';
import { normWrestler, defaultRules, defaultArena } from '../src/data/data.js';
import { MOVES, anim } from '../src/data/moves.js';
import { TRACKS } from '../src/audio/music/tracks.js';
import { FACE } from '../src/render/sprite.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8')); const S = P.roster.find(w => w.id === 'wwe-sin-cara');
t('Sin Cara (WWE 2011): in the hidden WWE Pack only, billed 5\'7" / 175 lb (2011), face, high-flyer', () => { assert.ok(S && S.name === 'Sin Cara (WWE 2011)' && S.promo === 'wwe' && P.hidden && P.dlc);
  assert.equal(S.heightCm, 170); assert.equal(S.weightKg, 79); assert.equal(S.align, 'face'); assert.equal(S.style, 'High-Flyer');
  for (const f of fs.readdirSync('src/data/packs')) { if (f === 'wwe' || !fs.existsSync(`src/data/packs/${f}/pack.json`)) continue; const p = JSON.parse(fs.readFileSync(`src/data/packs/${f}/pack.json`, 'utf8')); assert.ok(!(p.roster || []).some(w => /^sin cara/i.test(w.name)), 'no Sin Cara outside the WWE Pack: ' + f); } });
t('moveset: real moves only; La Mística = finisher (rolls into the Fujiwara armbar); senton bomb, springboard moonsault, handspring elbow, hurricanranas, tornillo', () => {
  for (const [k, id] of Object.entries(S.moves)) assert.ok(MOVES[id], k + ' ' + id); for (const f of S.finMoves) assert.ok(Object.values(S.moves).includes(f) && S.moveNames[f], f);
  assert.equal(S.moves.fin, 'laMistica'); assert.equal(S.moveNames.laMistica, 'La Mística'); assert.equal(MOVES.laMistica.thenSub, 'fujiwara'); assert.equal(MOVES.fujiwara.cat, 'sub');
  const nm = S.moveNames; assert.equal(nm.swanton, 'Senton Bomb'); assert.equal(nm.springMoonsault, 'Springboard Moonsault'); assert.equal(nm.handspringElbow, 'Handspring Back Elbow'); assert.equal(nm.corkPlancha, 'Tornillo');
  assert.equal(S.moves.topDown, 'swanton'); assert.equal(S.moves.spring, 'springMoonsault'); assert.equal(S.moves.runA, 'handspringElbow'); assert.equal(S.moves.topGr, 'topRana'); assert.equal(S.moves.outDive, 'corkPlancha');
  const a = anim('laMistica'); assert.ok(a && a.kind === 'pair' && a.dur > 1.2 && a.dEnd === 'up'); });
t('La Mística in a match: the tilt-a-whirl plays, then the armbar is applied at once (submission); with submissions off it goes to a pin', () => {
  for (const subs of [true, false]) {
    const m = new Match({ teams: [[normWrestler(S)], [normWrestler({ id: 'b', name: 'B' })]], rules: defaultRules(), arena: defaultArena() }); m.rules.subs = subs; const [s, b] = m.all; for (const w of m.all) { w.brain = null; w.ctrl = 'none'; }
    s.x = 0; s.y = 0; b.x = 1; b.y = 0; s.setState('stand'); b.setState('stand'); m.startPair(s, b, 'laMistica', { fin: true }); assert.equal(s.state, 'pairA');
    for (let i = 0; i < 60 * 2.2 && !m.subs && !m.pins; i++) m.step([{ dx: 0, dy: 0, held: {}, pressed: {} }, { dx: 0, dy: 0, held: {}, pressed: {} }]);
    if (subs) { assert.ok(m.subs, 'armbar applied'); assert.equal(m.subs.id, 'fujiwara'); assert.equal(s.state, 'subA'); assert.equal(b.state, 'subD'); }
    else { assert.ok(!m.subs); assert.ok(m.pins, 'pin when submissions are off'); } } });
t('look: turquoise hood (sincaramask + HD mask), gold eye wing, turquoise sleeves with gold band, wristbands, turquoise/gold tights, gold boots; collared gold entrance top', () => { const L = S.look;
  assert.ok(FACE.includes('sincaramask')); assert.equal(L.face.style, 'sincaramask'); assert.equal(L.face.hd, 'sincara'); assert.equal(L.arms.style, 'sleeve'); assert.ok(L.arms.topBand);
  assert.equal(L.bottom.style, 'tights'); assert.equal(L.bottom.pattern, 'sincara'); assert.equal(L.boots.style, 'tall'); assert.equal(L.top.style, 'bare'); assert.equal(L.robe.style, 'vest'); assert.ok(L.robe.collar);
  assert.ok(fs.existsSync('src/' + S.portrait)); assert.equal(S.portrait, 'data/packs/wwe/portraits/sin-cara-wwe2011.webp'); });
t('theme: original track (his real theme is licensed); entrance dark + blue light + trampoline ring-in', () => { const tr = TRACKS[S.music]; assert.ok(tr && tr.license === 'original' && fs.existsSync('src/' + tr.file)); assert.ok(!/ancient spirit/i.test(S.music));
  assert.equal(S.entrance.theme, S.music); assert.ok(S.entrance.dark); assert.equal(S.entrance.ringIn, 'trampoline'); assert.ok(/^#[0-4][0-9a-f][4-9a-f][0-9a-f][c-f][0-9a-f]$/i.test(S.entrance.light), 'blue light ' + S.entrance.light);
  const src = fs.readFileSync('src/modes/entrance.js', 'utf8'); assert.ok(src.includes("e.ringIn === 'trampoline'") && src.includes("how === 'flip'")); });
console.log(`wwe sin cara tests: ${n} checks PASS`);
