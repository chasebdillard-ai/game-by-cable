// WWE Pack DLC — WWE ECW (2007) (owner 2027-01-02): ring preset 'wwe-ecw-2007' + the DLC venue 'ecw07' "WWE ECW Arena (2007)"
// (render/ecw-arena.js): official barbed-wire ECW logo, no LED anywhere, Extreme Rules default, kendo sticks + barbed-wire bats. Run from tests/wwe.mjs.
import assert from 'assert/strict'; import fs from 'fs';
import { normArena, normWrestler, VENUES, applyVenue, matchArena, defaultRules } from '../src/data/data.js';
import { ONLINE_VENUES } from '../src/net/proto.js';
import { Match } from '../src/engine/match.js';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8')); const rings = [P.arena, ...(P.arenas || [])];
const ring = () => normArena(rings.find(x => x.id === 'wwe-ecw-2007'));
await t('ECW (2007) ring: in the WWE Pack, logo files exist, grey canvas, grey ropes, silver round posts, black pads, black printed skirts, plain steel steps, no LED', () => { const A = ring();
  assert.equal(A.name, 'WWE ECW (2007)'); assert.equal(A.venue, 'ecw07'); for (const k of ['apronLogo', 'deskLogo', 'stageLogo']) assert.ok(A[k] && fs.existsSync('src/' + A[k]), k);
  assert.ok(!A.led, 'no LED block'); assert.equal(A.postStyle, 'round'); assert.equal(A.padLogo, ''); assert.equal(A.stepsLogo, 'none'); assert.equal(A.barricadeStyle, 'padded'); assert.equal(A.apron, '#0b0b0d');
  assert.ok(A.extremeDefault && A.extremeProps); });
await t('pack.json and tools/real-packs/wwe.mjs agree on every WWE ring (hand-edited pack mirrors the builder)', async () => { const B = (await import('../tools/real-packs/wwe.mjs')).default;
  for (const a of B.arenas) assert.equal(JSON.stringify(rings.find(x => x.id === a.id)), JSON.stringify(a), a.id); });
await t("venue 'ecw07': DLC venue of the WWE Pack, never online; applying it keeps the ring, brings the dark intimate house + the ECW props", () => { assert.equal(VENUES.ecw07.dlc, 'wwe'); assert.equal(VENUES.ecw07.name, 'WWE ECW Arena (2007)'); assert.ok(!ONLINE_VENUES.includes('ecw07'));
  const a = normArena(rings.find(x => x.id === 'wwe-raw-2026')); const o = applyVenue(Object.assign({}, a), 'ecw07'); assert.equal(o.venue, 'ecw07'); assert.equal(o.apronLogo, a.apronLogo); assert.ok(o.extremeProps); assert.ok(o.houseLights <= 0.1); });
await t('kendo sticks + barbed-wire bats come from under the ring in the ECW arena (and never shatter like a light tube); light tubes elsewhere', () => {
  const W = id => normWrestler({ id, name: id }); const mk = arena => new Match({ teams: [[W('a')], [W('b')]], rules: Object.assign(defaultRules(), { type: 'fca' }), arena, ctrl: [['cpu'], ['cpu']] });
  const grab = m => { const w = m.all[0]; const got = {}; for (let i = 0; i < 300; i++) { if (w.held) { const k = w.held.skin || w.held.type; got[k] = (got[k] || 0) + 1; m.objects.splice(m.objects.indexOf(w.held), 1); w.held = null; } m.underRing(w); } return got; };
  const e = grab(mk(matchArena(ring(), null))); assert.ok(e.kendo > 0 && e.bwbat > 0, JSON.stringify(e)); assert.ok(!e.tube, 'no plain light tubes in the ECW arena');
  const b = grab(mk(normArena(rings.find(x => x.id === 'wwe-raw-2026')))); assert.ok(b.tube > 0 && !b.kendo && !b.bwbat, JSON.stringify(b));
  const s = fs.readFileSync('src/engine/match.js', 'utf8'); assert.match(s, /!pjProp\(w\.held\) && !ecwStick\(w\.held\)/); });
await t('title matches in the ECW ring default to the ECW World Championship (2006–2008): titleFirst names a WWE Pack belt and heads the picker', () => { const A = ring(); assert.equal(A.titleFirst, 'wwe-ecw-world-championship-2006');
  assert.ok((P.belts || []).some(b => b.id === A.titleFirst)); assert.match(fs.readFileSync('src/modes/menus.js', 'utf8'), /\.titleFirst\)/); });
await t('Exhibition: picking the ECW ring turns a Normal match into Extreme Rules (Falls Count Anywhere)', () => { assert.match(fs.readFileSync('src/modes/menus.js', 'utf8'), /a\.extremeDefault && R\.type === 'normal'\) \{ R\.type = 'fca'/); });
await t('venue art: render/ecw-arena.js inside the WWE PACK markers, hooks registered, no LED board; official ECW logo + its source in SOURCES', () => { const s = fs.readFileSync('src/render/ecw-arena.js', 'utf8');
  assert.ok(s.startsWith('// >>> WWE PACK') && s.trimEnd().endsWith('// <<< WWE PACK')); assert.ok(!/LedBoard|led\.js/.test(s));
  assert.match(fs.readFileSync('src/render/venues-extra.js', 'utf8'), /ecw07: Object\.assign\(\{ light:/); assert.match(fs.readFileSync('src/render/render.js', 'utf8'), /new EcwFx\(A0\)/);
  const S = fs.readFileSync('src/data/packs/wwe/SOURCES.md', 'utf8'); assert.match(S, /ECW \(2007\)/); assert.match(S, /File:ECW_logo_2001\.svg/); for (const f of ['ecw-logo', 'ecw-logo-flat', 'ecw-skirt']) assert.ok(fs.existsSync(`src/data/packs/wwe/ecw07/${f}.png`), f); });
console.log(`wwe ECW 2007 tests: ${n} checks PASS`);
