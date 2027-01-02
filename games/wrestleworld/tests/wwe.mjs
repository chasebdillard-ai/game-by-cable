// WWE Pack DLC (owner 2027-01-02): hidden + locked for everyone, unpriced and never on sale; the owner's private test code (not in the
// repo; only its hash) unlocks it. Piece 1 = the WWE RAW (2026) ring with animated LED surfaces (render/led.js).
import assert from 'assert/strict'; import fs from 'fs';
import * as DLC from '../src/data/dlc.js';
import { normArena } from '../src/data/data.js';
import { ledApronSides } from '../src/render/led.js';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8'));
const rings = [P.arena, ...(P.arenas || [])];
await t('pack: DLC, hidden, no roster/titles; index lists it', () => { assert.ok(P.dlc && P.hidden && !P.free); assert.equal(P.roster.length, 0); assert.ok(JSON.parse(fs.readFileSync('src/data/packs/index.json', 'utf8')).packs.includes('wwe')); });
await t('unpriced + never sold: price null, packSales off in every store mode; no store.json entry; not on the landing page', () => {
  assert.equal(DLC.PACKS.wwe.price, null); for (const mode of ['off', 'auto', 'live']) { DLC.setStoreConfig({ mode, checkout_url: 'https://x', packs: { wwe: { sales: 'live', checkout_url: 'https://x' } } }); assert.equal(DLC.packSales('wwe', Date.parse('2027-06-01')), 'off', mode); }
  assert.ok(!('wwe' in (JSON.parse(fs.readFileSync('src/store.json', 'utf8')).packs || {}))); assert.ok(!/['"]wwe['"]/.test(fs.readFileSync('tools/landing.mjs', 'utf8'))); });
await t('owner test code: only a hash in the repo; a random WWWWE code shape is not an owner code', async () => { assert.equal(DLC.PACKS.wwe.ownerHashes.length, 1); assert.ok(DLC.shapeOK('WWWWE-2345-6789-ABCD', 'wwe'));
  assert.ok(!DLC.PACKS.wwe.ownerHashes.includes(await DLC.codeHash('WWWWE-2345-6789-ABCD'))); });
await t('RAW (2026) ring: valid, logo files exist, LED block (2 opposite LED skirt sides, posts, barricade, tron, ribbon)', () => { const A = normArena(rings.find(a => a.id === 'wwe-raw-2026')); assert.equal(A.name, 'WWE RAW (2026)');
  for (const k of ['matLogo', 'apronLogo', 'apronLogoSide', 'padLogo', 'stageLogo', 'deskLogo', 'stepsLogo']) assert.ok(A[k] && fs.existsSync('src/' + A[k]), k);
  assert.ok(fs.existsSync('src/' + A.led.logo) && fs.existsSync('src/' + A.led.mark)); assert.deepEqual(ledApronSides(A, 4), [2, 0]); assert.deepEqual(ledApronSides(A, 6), [2, 5]);
  assert.ok(A.led.posts && A.led.barricade && A.led.tron && A.led.ribbon); assert.equal(A.postStyle, 'round'); assert.equal(A.padStyle, 'felt'); assert.ok(A.ropes.every(c => c === '#f2f2f2')); });
await t('ring art is self-drawn (generator present), SOURCES say so', () => { assert.ok(fs.existsSync('tools/real-packs/wwe-art.mjs')); assert.match(fs.readFileSync('src/data/packs/wwe/SOURCES.md', 'utf8'), /drawn from scratch/); });
console.log(`wwe pack tests: ${n} checks PASS`);
await t('SmackDown (2026) ring: blue canvas, white ropes, silver round posts, black felt pads, LED block in the blue palette', () => { const A = normArena(rings.find(a => a.id === 'wwe-smackdown-2026')); assert.equal(A.name, 'WWE SmackDown (2026)');
  for (const k of ['matLogo', 'apronLogo', 'apronLogoSide', 'padLogo', 'stageLogo']) assert.ok(A[k] && fs.existsSync('src/' + A[k]), k); assert.ok(A.ropes.every(c => c === '#f2f2f2')); assert.equal(A.postStyle, 'round'); assert.equal(A.padStyle, 'felt');
  assert.ok(A.led.posts && A.led.barricade && A.led.tron && A.led.ribbon && A.led.word === 'SMACKDOWN'); assert.ok(/^#[0-3]/.test(A.led.colors.main) && parseInt(A.led.colors.main.slice(5, 7), 16) > 0xc0, 'blue LEDs'); });
console.log(`wwe pack tests (incl. SmackDown): ${n} checks PASS`);
await import('./wwe-nxt.mjs'); // the 2026 NXT Arena ring + venue
