// Referee Tony S. (owner 2026-12-30): the game's only referee look, unplayable, credited in Options → ABOUT and on the landing page.
import assert from 'assert/strict'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { REFEREE } from '../src/data/referee.js'; import { normLook, TOP_PATTERNS, bodyDims } from '../src/render/sprite.js';
const D = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(D, '../src'); const rd = p => fs.readFileSync(path.join(SRC, p), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
ok(REFEREE.name === 'Referee Tony S.' && REFEREE.playable === false, 'name + unplayable');
ok(REFEREE.handle === '@RefereeTonyS' && REFEREE.url === 'https://x.com/RefereeTonyS', 'X handle + link');
const L = normLook(REFEREE.look); ok(L.top.pattern === 'referee' && L.top.style === 'tee' && L.bottom.style === 'pants' && L.boots.style === 'sneakers', 'striped ref shirt, slacks, sneakers');
ok(L.build === 'heavy' && L.height === 180 && L.weight === 113 && bodyDims(L).belly > 0, 'stocky build at the estimated 5\'11" / 250 lb');
ok(!TOP_PATTERNS.includes('referee'), 'ref shirt not offered in the creator');
// unplayable: in no pack roster (base, real or DLC)
const idx = JSON.parse(rd('data/packs/index.json')); const ids = (idx.packs || idx).map(p => typeof p === 'string' ? p : p.id);
for (const id of ids) { const f = path.join(SRC, 'data/packs', id, 'pack.json'); if (!fs.existsSync(f)) continue; const P = JSON.parse(fs.readFileSync(f, 'utf8'));
  ok(!(P.roster || []).some(w => w.id === REFEREE.id || /tony s\b/i.test(w.name || '')), `not in pack ${id}`); }
// every referee is drawn with his look at the roster's scale (one draw path for every match type / structure / device)
const R = rd('render/render.js'); ok(/const REF_LOOK = normLook\(REFEREE\.look\)/.test(R), 'render uses his look'); ok(/drawCrisp\(g, REF_LOOK, r\.pose, [^)]*SPRITE_SCALE \* Z/.test(R), 'drawn at SPRITE_SCALE');
ok((R.match(/drawCrisp\(g, REF_LOOK/g) || []).length === 1 && !/REF_LOOK = normLook\(\{/.test(R), 'no other referee look left');
ok(/drawRefPlate/.test(R) && /refIntro/.test(rd('modes/play.js')), 'match-intro referee plate');
const M = rd('modes/menus.js'); ok(/aboutPanel\(\)/.test(M) && /REFEREE\.url/.test(M) && /REFEREE\.handle/.test(M), 'Options → ABOUT credit + link');
const LP = fs.readFileSync(path.join(D, '../landing/index.html'), 'utf8'); ok(/Referee: Tony S\. — follow him on X <a href="https:\/\/x\.com\/RefereeTonyS"/.test(LP), 'landing/About footer credit');
console.log(`referee: ${n} checks passed`);
