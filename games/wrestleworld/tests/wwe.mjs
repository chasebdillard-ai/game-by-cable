// WWE Pack DLC (owner 2027-01-02): hidden + locked for everyone, unpriced and never on sale; the owner's private test code (not in the
// repo; only its hash) unlocks it. Piece 1 = the WWE RAW (2026) ring with animated LED surfaces (render/led.js).
import assert from 'assert/strict'; import fs from 'fs';
import * as DLC from '../src/data/dlc.js';
import { normArena } from '../src/data/data.js';
import { ledApronSides } from '../src/render/led.js';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8'));
const rings = [P.arena, ...(P.arenas || [])];
await t('pack: DLC, hidden; index lists it', () => { assert.ok(P.dlc && P.hidden && !P.free); assert.ok(JSON.parse(fs.readFileSync('src/data/packs/index.json', 'utf8')).packs.includes('wwe')); });
await t('unpriced + never sold: price null, packSales off in every store mode; no store.json entry; not on the landing page', () => {
  assert.equal(DLC.PACKS.wwe.price, null); for (const mode of ['off', 'auto', 'live']) { DLC.setStoreConfig({ mode, checkout_url: 'https://x', packs: { wwe: { sales: 'live', checkout_url: 'https://x' } } }); assert.equal(DLC.packSales('wwe', Date.parse('2027-06-01')), 'off', mode); }
  assert.ok(!('wwe' in (JSON.parse(fs.readFileSync('src/store.json', 'utf8')).packs || {}))); assert.ok(!/['"]wwe['"]/.test(fs.readFileSync('tools/landing.mjs', 'utf8'))); });
await t('owner test code: only a hash in the repo; a random WWWWE code shape is not an owner code', async () => { assert.equal(DLC.PACKS.wwe.ownerHashes.length, 1); assert.ok(DLC.shapeOK('WWWWE-2345-6789-ABCD', 'wwe'));
  assert.ok(!DLC.PACKS.wwe.ownerHashes.includes(await DLC.codeHash('WWWWE-2345-6789-ABCD'))); });
await t('RAW (2026) ring: valid, logo files exist, LED block (2 opposite LED skirt sides, posts, barricade, tron, ribbon)', () => { const A = normArena(rings.find(a => a.id === 'wwe-raw-2026')); assert.equal(A.name, 'WWE RAW (2026)');
  for (const k of ['matLogo', 'apronLogo', 'apronLogoSide', 'padLogo', 'stageLogo', 'deskLogo', 'stepsLogo']) assert.ok(A[k] && fs.existsSync('src/' + A[k]), k);
  assert.ok(fs.existsSync('src/' + A.led.logo) && fs.existsSync('src/' + A.led.mark)); assert.deepEqual(ledApronSides(A, 4), [2, 0]); assert.deepEqual(ledApronSides(A, 6), [2, 5]);
  assert.ok(A.led.posts && A.led.barricade && A.led.tron && A.led.ribbon); assert.equal(A.postStyle, 'round'); assert.equal(A.padStyle, 'felt'); assert.ok(A.ropes.every(c => c === '#f2f2f2')); });
await t('official WWE logos (owner 2027-01-02): shared logos/ files + helper, sources cited, no self-drawn generator, every ring points at them', async () => {
  assert.ok(!fs.existsSync('tools/real-packs/wwe-art.mjs')); const S = fs.readFileSync('src/data/packs/wwe/SOURCES.md', 'utf8'); assert.match(S, /File:WWE_RAW_Logo_2025\.svg/); assert.match(S, /File:WWE_SmackDown_\(2024\)_Logo\.svg/); assert.match(S, /Royal_Rumble_Riyadh_Logo_2026/);
  const { WWE_LOGO } = await import('../src/data/packs/wwe/logos.js'); for (const [k, f] of Object.entries(WWE_LOGO)) assert.ok(fs.existsSync('src/' + f), k + ' ' + f);
  assert.equal(P.logo, 'logo.png'); assert.ok(fs.readFileSync('src/data/packs/wwe/logo.png').equals(fs.readFileSync('src/data/packs/wwe/logos/wwe-w.png'))); for (const id of ['wwe-raw-2026', 'wwe-smackdown-2026']) { const A = rings.find(a => a.id === id); for (const k of ['matLogo', 'apronLogo', 'apronLogoSide', 'padLogo', 'stageLogo']) assert.match(A[k], /data\/packs\/wwe\/logos\//, id + ' ' + k); assert.match(A.led.logo, /logos\//); }
  assert.ok(fs.readFileSync('src/render/led.js', 'utf8').includes('this.L.lip !== false'), 'black padded lip above LED skirts');
  const AT = await import('../src/render/arena-tex.js').catch(() => null); if (AT) { assert.ok(AT.ledBarricadeH({ led: {} }) >= 20, 'LED barricade waist-high'); assert.ok(AT.LEDB_RAIL > 2 && AT.LEDB_T > 0); } });
// wrestlers (owner 2027-01-02): John Cena (RR 2025), Matt Cardona (WWE 2026) — billed sizes, real finishers, gear cut-outs present, original themes
const { MOVES } = await import('../src/data/moves.js'); const { TRACKS } = await import('../src/audio/music/tracks.js');
await t('wrestlers: Cena (RR 2025) + Cardona (WWE 2026): sizes, movesets point at real moves, finishers named, gear files, original themes', () => {
  const C = P.roster.find(w => w.name === 'John Cena (RR 2025)'), M = P.roster.find(w => w.name === 'Matt Cardona (WWE 2026)'); assert.ok(C && M);
  assert.equal(C.id, 'wwe-john-cena'); assert.equal(C.heightCm, 185); assert.equal(C.weightKg, 114); assert.equal(M.heightCm, 188); assert.equal(M.weightKg, 102);
  for (const w of [C, M]) { for (const [k, id] of Object.entries(w.moves)) assert.ok(MOVES[id], w.name + ' ' + k + ' ' + id); for (const f of w.finMoves) assert.ok(Object.values(w.moves).includes(f) && w.moveNames[f], f);
    const tr = TRACKS[w.music]; assert.ok(tr && tr.file && tr.license === 'original' && fs.existsSync('src/' + tr.file), w.music); assert.equal(w.entrance.theme, w.music);
    for (const d of w.look.decals) assert.ok(fs.existsSync('src/' + d.src), d.src); }
  assert.equal(C.moveNames.firemanTakeover, 'Attitude Adjustment'); assert.equal(C.moveNames.stf, 'STF'); assert.equal(C.moveNames.tauntFistDrop, 'Five Knuckle Shuffle');
  assert.ok(!Object.values(C.moves).some(id => /spring/i.test(id)), 'no springboard stunner on the 2025 farewell tour');
  assert.ok(C.look.robe.style === 'tee' && C.entrance.beats.some(b => b.fx === 'shirttoss') && C.look.decals.every(d => d.robe));
  assert.equal(M.moveNames.legLariat, 'Rough Ryder'); assert.equal(M.moveNames.cornerFaceWash, 'Broski Boot'); assert.equal(M.moveNames.diveElbow, 'Elbro Drop');
  assert.ok(M.look.boots.far && M.look.boots.far.c1 !== M.look.boots.c1, 'mismatched boots'); });
// Umaga (WWE 2009) (owner 2027-01-02): billed 6'4"/350, Samoan Spike finisher, taped thumb, original theme, photo portrait, no text about his passing
await t('wrestler: Umaga (WWE 2009): size, Samoan Spike + Samoan Splash, gear, original theme, portrait, respectful text', () => {
  const U = P.roster.find(w => w.name === 'Umaga (WWE 2009)'); assert.ok(U); assert.equal(U.id, 'wwe-umaga'); assert.equal(U.heightCm, 193); assert.equal(U.weightKg, 159);
  for (const [k, id] of Object.entries(U.moves)) assert.ok(MOVES[id], 'Umaga ' + k + ' ' + id); for (const f of U.finMoves) assert.ok(Object.values(U.moves).includes(f) && U.moveNames[f], f);
  assert.equal(U.moveNames.thumbThrust, 'Samoan Spike'); assert.equal(U.moves.fin, 'thumbThrust'); assert.equal(U.moveNames.diveSplash, 'Samoan Splash'); assert.equal(U.moveNames.samoanDrop, 'Samoan Drop');
  const tr = TRACKS[U.music]; assert.ok(tr && tr.file && tr.license === 'original' && fs.existsSync('src/' + tr.file)); assert.equal(U.entrance.theme, U.music);
  assert.ok(fs.existsSync('src/' + U.portrait)); for (const d of U.look.decals) { assert.ok(fs.existsSync('src/' + d.src), d.src); if (d.lo) assert.ok(fs.existsSync('src/' + d.lo), d.lo); }
  assert.equal(U.look.gloves.style, 'spike'); assert.equal(U.look.face.style, 'tribalpaint'); assert.equal(U.look.face.hd, 'umaga'); assert.equal(U.look.boots.style, 'bare');
  assert.ok(!/(died|death|passed away|\bRIP\b|memoriam|1973|heart attack)/i.test(JSON.stringify(U)), 'no in-game text about his passing'); });
// Charlotte Flair (WWE 2026), owner 2027-01-02: woman (gender 'f'), billed 5'10", Figure-Eight + Natural Selection, photo gear prints, Strauss-into-original theme
await t('wrestler: Charlotte Flair (WWE 2026): gender f, 178 cm, finishers, moves real, gear + portrait files, theme file + PD credit, not a champion', () => {
  const W = P.roster.find(w => w.name === 'Charlotte Flair (WWE 2026)'); assert.ok(W); assert.equal(W.id, 'wwe-charlotte-flair'); assert.equal(W.gender, 'f'); assert.equal(W.heightCm, 178);
  for (const [k, id] of Object.entries(W.moves)) assert.ok(MOVES[id], k + ' ' + id); for (const f of W.finMoves) assert.ok(Object.values(W.moves).includes(f) && W.moveNames[f], f);
  assert.equal(W.moveNames.figureEight, 'Figure-Eight'); assert.equal(W.moveNames.naturalSelection, 'Natural Selection'); assert.equal(W.moves.fin, 'naturalSelection'); assert.equal(W.moves.gLegC, 'figureEight');
  for (const id of ['bigBoot', 'spear', 'moonsault', 'chop', 'figureFour', 'diveCrossbody', 'fallaway']) assert.ok(Object.values(W.moves).includes(id), id);
  const L = W.look; for (const f of [L.top.art, L.bottom.side, L.arms.art, L.knees.art, L.knees.artFar, W.portrait]) assert.ok(f && fs.existsSync('src/' + f), f);
  const tr = TRACKS[W.music]; assert.equal(W.music, "The Queen's Dawn"); assert.ok(tr && tr.file && fs.existsSync('src/' + tr.file) && /Strauss/.test(tr.credit) && /public.domain/.test(tr.pd)); assert.equal(W.entrance.theme, W.music); assert.ok(tr.hitAt <= 3.2);
  assert.ok(!(P.belts || []).some(b => (b.holders || []).includes(W.id)), 'not a champion by default'); });
console.log(`wwe pack tests: ${n} checks PASS`);
await t('SmackDown (2026) ring: blue canvas, white ropes, silver round posts, black felt pads, LED block in the blue palette', () => { const A = normArena(rings.find(a => a.id === 'wwe-smackdown-2026')); assert.equal(A.name, 'WWE SmackDown (2026)');
  for (const k of ['matLogo', 'apronLogo', 'apronLogoSide', 'padLogo', 'stageLogo']) assert.ok(A[k] && fs.existsSync('src/' + A[k]), k); assert.ok(A.ropes.every(c => c === '#f2f2f2')); assert.equal(A.postStyle, 'round'); assert.equal(A.padStyle, 'felt');
  assert.ok(A.led.posts && A.led.barricade && A.led.tron && A.led.ribbon && A.led.word === 'SMACKDOWN'); assert.ok(/^#[0-3]/.test(A.led.colors.main) && parseInt(A.led.colors.main.slice(5, 7), 16) > 0xc0, 'blue LEDs'); });
console.log(`wwe pack tests (incl. SmackDown): ${n} checks PASS`);
await import('./wwe-nxt.mjs'); // the 2026 NXT Arena ring + venue
await import('./wwe-hogan.mjs'); // Hulk Hogan (WWF 1993)
await import('./wwe-cody.mjs'); // Cody Rhodes (WWE 2026)
await import('./wwe-ecw07.mjs'); // the ECW (2007) ring + venue
await import('./wwe-sincara.mjs'); // Sin Cara (WWE 2011)
await import('./wwe-legends08.mjs'); // Shawn Michaels + Ric Flair (WWE 2008)
await import('./wwe-wm24.mjs'); // WrestleMania XXIV (2008) ring + open-air stadium venue
