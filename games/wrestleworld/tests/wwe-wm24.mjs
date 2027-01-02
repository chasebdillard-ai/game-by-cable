// WWE Pack DLC — WrestleMania XXIV (2008) (owner 2027-01-02): ring preset 'wwe-wrestlemania-24' + the DLC venue 'wm24'
// "WrestleMania XXIV — Camping World Stadium (2008)" (render/stadium-orlando.js): official WM XXIV logo pieces, canopy over the ring, no LED. Run from tests/wwe.mjs.
import assert from 'assert/strict'; import fs from 'fs';
import { normArena, VENUES, VENUE_LIST, applyVenue } from '../src/data/data.js';
import { ONLINE_VENUES } from '../src/net/proto.js';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8')); const rings = [P.arena, ...(P.arenas || [])];
const ring = () => normArena(rings.find(x => x.id === 'wwe-wrestlemania-24'));
await t('WrestleMania XXIV ring: in the WWE Pack, logo files exist, white canvas, red ropes, purple round posts with the wordmark, black pads with the 2008 W, printed blue skirts, no LED', () => { const A = ring();
  assert.equal(A.name, 'WWE WrestleMania XXIV (2008)'); assert.equal(A.venue, 'wm24'); for (const k of ['apronLogo', 'apronLogoSide', 'postLogo', 'padLogo', 'stageLogo', 'deskLogo']) assert.ok(A[k] && fs.existsSync('src/' + A[k]), k);
  assert.ok(!A.led, 'no LED block (2008)'); assert.equal(A.postStyle, 'round'); assert.equal(A.ropes[0], '#d8322a'); assert.equal(A.timeOfDay, 'dusk'); assert.equal(A.barricadeStyle, 'padded'); });
await t('pack.json mirrors tools/real-packs/wwe.mjs for the WrestleMania XXIV ring (hand-edited, not rebuilt)', async () => { const B = (await import('../tools/real-packs/wwe.mjs')).default;
  const a = B.arenas.find(x => x.id === 'wwe-wrestlemania-24'); assert.equal(JSON.stringify(rings.find(x => x.id === a.id)), JSON.stringify(a)); });
await t("venue 'wm24': DLC venue of the WWE Pack, listed by its name, never online; applying it keeps the ring's logos and brings the open-air dusk stadium", () => {
  assert.equal(VENUES.wm24.dlc, 'wwe'); assert.equal(VENUES.wm24.name, 'WrestleMania XXIV — Camping World Stadium (2008)'); assert.ok(VENUE_LIST.some(([k]) => k === 'wm24')); assert.ok(!ONLINE_VENUES.includes('wm24'));
  const a = normArena(rings.find(x => x.id === 'wwe-raw-2026')); const o = applyVenue(Object.assign({}, a), 'wm24'); assert.equal(o.venue, 'wm24'); assert.equal(o.apronLogo, a.apronLogo); assert.equal(o.timeOfDay, 'dusk'); assert.ok(o.crowdRows >= 12);
  assert.ok(JSON.parse(fs.readFileSync('schemas/arena.schema.json', 'utf8')).properties.venue.enum.includes('wm24')); });
await t('venue art: render/stadium-orlando.js inside the WWE PACK markers, no LED board, hooks registered (set, canopy, long ramp, entrance camera, light)', () => { const s = fs.readFileSync('src/render/stadium-orlando.js', 'utf8');
  assert.ok(s.startsWith('// >>> WWE PACK') && s.trimEnd().endsWith('// <<< WWE PACK')); assert.ok(!/LedBoard|led\.js/.test(s)); assert.match(s, /buildCanopy/); assert.match(s, /export const WM24_VENUE = \{ backdrop: stadiumBackdrop, stage: stadiumStage, ramp: stadiumRamp \}/);
  assert.match(fs.readFileSync('src/render/venues-extra.js', 'utf8'), /wm24: Object\.assign\(\{ light:/); const R = fs.readFileSync('src/render/render.js', 'utf8');
  assert.match(R, /new Wm24Fx\(A0\)/); assert.match(R, /wm24Cam\(this\)/); assert.match(R, /A\.venue === 'wm24' \? \{ x: WM24_STAGE\.x/); });
await t('official WrestleMania XXIV logo pieces + their source in SOURCES (nothing redrawn); venue/ring comments keep WWE text inside the pack markers', () => {
  for (const f of ['wm24-logo', 'wm24-skirt', 'wm24-word', 'wm24-w', 'wm24-post']) { const p = `src/data/packs/wwe/wm24/${f}.png`; assert.ok(fs.existsSync(p), f); assert.ok(fs.statSync(p).size < 80000, f + ' stays small'); }
  const S = fs.readFileSync('src/data/packs/wwe/SOURCES.md', 'utf8'); assert.match(S, /## WWE WrestleMania XXIV \(2008\)/); assert.match(S, /wrestlemania-24\.png/); assert.match(S, /74,635/);
  const D = fs.readFileSync('src/data/data.js', 'utf8'); const i = D.indexOf('  wm24: {'); assert.ok(i > 0 && D.lastIndexOf('// >>> WWE PACK', i) > D.lastIndexOf('// <<< WWE PACK', i) && D.indexOf('// <<< WWE PACK', i) > i); });
console.log(`wwe WrestleMania XXIV tests: ${n} checks PASS`);
