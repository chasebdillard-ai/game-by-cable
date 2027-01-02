// WWE Pack DLC — the 2026 NXT Arena (owner 2027-01-02): ring preset 'wwe-nxt-arena-2026' + the DLC venue 'nxt' (the whole set,
// render/nxt-arena.js). Run from tests/wwe.mjs.
import assert from 'assert/strict'; import fs from 'fs';
import { normArena, VENUES, applyVenue } from '../src/data/data.js';
import { ONLINE_VENUES } from '../src/net/proto.js';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8')); const rings = [P.arena, ...(P.arenas || [])];
await t('NXT Arena (2026) ring: in the WWE Pack, valid, self-drawn art files exist, printed skirts all round, no LED anywhere on the ring (photos)', () => { const a = rings.find(x => x.id === 'wwe-nxt-arena-2026'); assert.ok(a); const A = normArena(a);
  assert.equal(A.name, 'WWE NXT Arena (2026)'); assert.equal(A.venue, 'nxt'); for (const k of ['matLogo', 'apronLogo', 'apronLogoSide', 'padLogo', 'deskLogo']) assert.ok(A[k] && fs.existsSync('src/' + A[k]), k);
  assert.ok(!A.led, 'NXT: printed skirt, plain posts + barricade (no LED block)');
  assert.equal(A.postStyle, 'round'); assert.equal(A.padStyle, 'felt'); assert.equal(A.ropeType, 'taped'); assert.ok(A.ropes.every(c => c === '#f2f2f2')); assert.equal(A.stepsLogo, 'none'); assert.equal(A.barricadeStyle, 'padded'); });
await t("venue 'nxt': a DLC venue of the WWE Pack, never online; applying it keeps the ring and loads the whole set", () => { assert.equal(VENUES.nxt.dlc, 'wwe'); assert.ok(!ONLINE_VENUES.includes('nxt'));
  const a = normArena(rings.find(x => x.id === 'wwe-raw-2026')); const o = applyVenue(Object.assign({}, a), 'nxt'); assert.equal(o.venue, 'nxt'); assert.equal(o.apronLogo, a.apronLogo); assert.equal(o.crowdRows, 10); assert.equal(o.barricadeStyle, 'padded'); });
await t('venue art: render/nxt-arena.js inside the WWE PACK markers; stage/ramp/light hooks registered; official NXT logo files + their source in SOURCES', () => { const s = fs.readFileSync('src/render/nxt-arena.js', 'utf8');
  assert.ok(s.startsWith('// >>> WWE PACK') && s.trimEnd().endsWith('// <<< WWE PACK')); assert.match(fs.readFileSync('src/render/venues-extra.js', 'utf8'), /nxt: Object\.assign\(\{ light:/);
  const S = fs.readFileSync('src/data/packs/wwe/SOURCES.md', 'utf8'); assert.match(S, /NXT Arena \(2026\)/); assert.match(S, /commons\.wikimedia\.org\/wiki\/File:WWE_NXT_2024_Logo\.svg/); for (const f of ['nxt-logo', 'nxt-lockup', 'nxt-logo-mat', 'nxt-logo-white']) assert.ok(fs.existsSync(`src/data/packs/wwe/nxt/${f}.png`), f); });
console.log(`wwe NXT arena tests: ${n} checks PASS`);
