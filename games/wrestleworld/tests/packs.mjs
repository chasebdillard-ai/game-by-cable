// Phase 4 promotion packs: every real pack loads, champions exist on the roster with the right team size, belts render as
// pixel art (placeholders/flags marked), preset rings use valid fields and existing logo files, teams resolve, no WWE content.
import assert from 'assert/strict'; import fs from 'fs';
import { pixelBeltBuffer } from '../src/render/belt-pixel.js';
import { normWrestler, normArena, ROPE_TYPES } from '../src/data/data.js';
import { holderCount } from '../src/data/titles.js';
const idx = JSON.parse(fs.readFileSync('src/data/packs/index.json', 'utf8')).packs; let n = 0; const t = (name, f) => { f(); n++; console.log('  ✓ ' + name); };
const real = idx.filter(id => JSON.parse(fs.readFileSync(`src/data/packs/${id}/pack.json`, 'utf8')).real);
console.log(`packs tests: ${real.length} real packs (${real.join(', ')})`);
for (const id of real) { const p = JSON.parse(fs.readFileSync(`src/data/packs/${id}/pack.json`, 'utf8')); const ids = new Set(p.roster.map(w => w.id));
  t(`${id}: ${p.roster.length} wrestlers load, unique ids, sprites normalise`, () => { assert.equal(ids.size, p.roster.length); for (const w of p.roster) { const o = normWrestler(w); assert.ok(o.look && o.look.skin && o.stats.power > 0, w.id); assert.ok(!('heightCm' in w) || w.heightCm > 120, w.id); } });
  t(`${id}: champions are on the roster with the right team size`, () => { for (const b of p.belts) { assert.ok(b.holders.every(h => ids.has(h)), b.id); assert.equal(b.holders.length === 0 ? holderCount(b) : b.holders.length, holderCount(b), b.id); } });
  t(`${id}: every belt is pixel art and renders; placeholders are marked`, () => { for (const b of p.belts) { assert.ok(b.pixel, b.id); const B = pixelBeltBuffer(b.pixel); assert.ok(B.d.filter(Boolean).length > 1500, b.id); if (b.pixel.placeholder) assert.ok(b.placeholder, b.id); } });
  t(`${id}: belts use the photo cut-out (files exist), or are a marked placeholder when there is no photo`, () => { for (const b of p.belts) { if (b.photo) { assert.ok(fs.existsSync('src/' + b.photo) && fs.existsSync('src/' + b.photoSmall), b.id); assert.ok(b.photoAspect > 0.8, b.id); assert.ok(!b.placeholder, b.id); } else assert.ok(b.placeholder, b.id + ' has no photo and is not a placeholder'); } });
  t(`${id}: preset ring(s) valid, logo files exist`, () => { for (const a of [p.arena, ...(p.arenas || [])]) { const A = normArena(a); assert.ok(ROPE_TYPES.some(r => r[0] === A.ropeType)); assert.ok([4, 6].includes(A.sides));
      for (const k of ['matLogo', 'apronLogo', 'padLogo', 'postLogo', 'stageLogo', 'barricadeLogo']) if (A[k]) assert.ok(fs.existsSync('src/' + A[k]), id + ' ' + k + ' ' + A[k]); }
    if (p.logoPending) assert.ok(!p.logo, id + ' logoPending but logo set'); else assert.ok(fs.existsSync(`src/data/packs/${id}/logo.png`)); for (const s of p.shows || []) if (s.logo) assert.ok(fs.existsSync('src/' + s.logo), s.logo); assert.ok(fs.existsSync(`src/data/packs/${id}/SOURCES.md`)); });
  // packs whose owner files have all arrived: real logo, show logos, and every belt is a photo cut-out (no placeholders)
  if (['nwa', 'mlw', 'gcw', 'aew', 'roh'].includes(id)) t(`${id}: owner files in — logo + show logos, no placeholder belts`, () => { assert.ok(!p.logoPending && p.logo && fs.existsSync(`src/data/packs/${id}/logo.png`)); assert.ok((p.shows || []).every(s => s.logo)); for (const b of p.belts) { assert.ok(b.photo && !b.placeholder, b.id); assert.ok(fs.existsSync(`src/data/packs/${id}/belts/${b.id}.json`), b.id); } const a = p.arena; for (const k of ['matLogo', 'apronLogo', 'padLogo', 'barricadeLogo']) assert.ok(a[k], k); });
  t(`${id}: trophy winners are on the roster; trophy photo cut-outs exist`, () => { for (const tr of p.trophies || []) if (tr.image) assert.ok(fs.existsSync('src/' + tr.image), tr.image); for (const tr of p.trophies || []) for (const h of tr.history || []) assert.ok((h.holders || []).every(x => ids.has(x)), tr.id); });
  if (id === 'roh') t('roh: Six-Man title is a trios title (teamSize 3, 3 holders); ROH ring matches the owner photos (black canvas + red border, red skirt end panels, red ropes, logo on canvas/skirts/pads/barricades)', () => { const b = p.belts.find(x => x.id === 'roh-six-man'); assert.equal(b.teamSize, 3); assert.equal(b.holders.length, 3); assert.equal(b.division, 'Trios');
    const a = p.arena; assert.ok(a.matBorder && a.apronEnds && a.ropes.every(c => c === a.ropes[0])); for (const k of ['matLogo', 'apronLogo', 'padLogo', 'barricadeLogo', 'postLogo']) assert.ok(a[k] && fs.existsSync('src/' + a[k]), k); assert.ok(!p.roster.some(w => w.name === 'Jay Briscoe')); });
  t(`${id}: teams resolve to roster wrestlers`, () => { for (const tm of p.teams || []) { assert.ok(tm.members.length >= 2); assert.ok(tm.members.every(m => ids.has(m)), tm.id); } });
  t(`${id}: no WWE names/content`, () => { assert.ok(!/\bWWE\b|\bWWF\b/.test(JSON.stringify(p))); }); }
console.log(`packs tests: ${n} checks PASS`);
