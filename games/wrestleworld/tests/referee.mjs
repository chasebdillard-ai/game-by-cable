// Referee Tony S. (owner 2026-12-30): the game's only referee look, unplayable, credited in Options → ABOUT and on the landing page.
import assert from 'assert/strict'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { REFEREE, REFEREES, REF_CHOICES, refereeFor, refChoice, HEBNER, ROBINSON } from '../src/data/referee.js'; import { Match } from '../src/engine/match.js'; import { DT } from '../src/engine/match.js'; import { normLook, TOP_PATTERNS, bodyDims } from '../src/render/sprite.js';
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
const R = rd('render/render.js'); ok(/const REF_LOOK = normLook\(REFEREE\.look\)/.test(R) && /REF_LOOKS = new Map\(REFEREES\.map/.test(R), 'render uses the referees\' own looks (Tony S. when unset)'); ok(/const RL = refLook\(r\); drawCrisp\(g, RL, r\.pose, [^)]*SPRITE_SCALE \* Z/.test(R), 'drawn at SPRITE_SCALE');
ok((R.match(/drawCrisp\(g, RL?\b/g) || []).length === 1 && !/REF_LOOK = normLook\(\{/.test(R), 'one referee draw path, no other referee look left');
ok(/drawRefPlate/.test(R) && /refIntro/.test(rd('modes/play.js')), 'match-intro referee plate');
const M = rd('modes/menus.js'); ok(/aboutPanel\(\)/.test(M) && /REFEREE\.url/.test(M) && /REFEREE\.handle/.test(M), 'Options → ABOUT credit + link');
const LP = fs.readFileSync(path.join(D, '../landing/index.html'), 'utf8'); ok(/Referee: Tony S\. — follow him on X <a href="https:\/\/x\.com\/RefereeTonyS"/.test(LP), 'landing/About footer credit');
// ---- selectable referees (owner 2027-01-02): Earl Hebner + Charles Robinson in the BASE game
ok(REFEREES.length === 3 && REFEREES[0].id === REFEREE.id && REFEREES.map(r => r.name).join('|') === 'Referee Tony S.|Earl Hebner|Charles Robinson', 'three referees, Tony S. first');
ok(REFEREES.every(r => r.playable === false && r.style && r.style.count > 0.6 && r.style.count < 1), 'all unplayable, each with a count pace');
ok(new Set(REFEREES.map(r => r.style.count)).size === 3 && new Set(REFEREES.map(r => r.style.idle)).size === 3, 'distinct count pace + idle for each');
ok(REFEREES[0].style.count === 0.8, "Tony S.'s count unchanged");
ok(REF_CHOICES.map(c => c[0]).join(',') === 'default,random,referee-tony-s,referee-earl-hebner,referee-charles-robinson', 'setup choices: Default / Random / each referee');
ok(refereeFor('default') === REFEREES[0] && refereeFor('nope') === REFEREES[0] && refereeFor(HEBNER.id) === HEBNER && refereeFor('random', 0.99) === ROBINSON && refereeFor('random', 0) === REFEREES[0] && refChoice('x') === 'default', 'choice resolving');
for (const r of [HEBNER, ROBINSON]) { const L = normLook(r.look); ok(L.top.pattern === 'referee' && !L.top.flag && !(L.decals || []).length && !/\bWWE\b|\bWWF\b/i.test(JSON.stringify(r)), r.name + ': plain logo-free referee shirt (base game)');
  for (const id of ids) { const f = path.join(SRC, 'data/packs', id, 'pack.json'); if (!fs.existsSync(f)) continue; const P = JSON.parse(fs.readFileSync(f, 'utf8')); ok(!(P.roster || []).some(w => w.id === r.id || w.name === r.name), `${r.name} not in pack ${id}`); } }
ok(normLook(HEBNER.look).top.c1 === '#f2f2f2' && normLook(ROBINSON.look).top.stripes === 'pair' && ROBINSON.look.hair.style === 'swept', 'Hebner black/white stripes · Robinson grey polo with two stripes + Flair hair');
// engine: the chosen referee officiates, extra refs are the others, each counts at his own pace
const D3 = await import('../src/data/data.js'); const ws = Array.from({ length: 4 }, (_, i) => D3.normWrestler({ id: 'W' + i, name: 'W' + i }));
if (ws) {
  const mk = (referee, type = 'normal', extra = {}) => new Match(Object.assign({ teams: [[ws[0]], [ws[1]]], ctrl: [['cpu'], ['cpu']], rules: Object.assign(D3.defaultRules(), { type }), arena: Object.assign(D3.defaultArena(), { sides: 4 }), referee }, extra));
  let m = mk(undefined); ok(m.refD === REFEREES[0] && m.ref.rid === REFEREE.id, 'no choice = Tony S.');
  for (const r of REFEREES) { m = mk(r.id); ok(m.refD === r && m.ref.rid === r.id, r.name + ' officiates');
    const [att, def] = m.all; def.x = 0.6; def.y = 0.2; att.x = 0; att.y = 0.2; m.ref.x = 0.6; m.ref.y = -0.9; def.setState('down', { downT: 60 }); att.setState('stand'); m.lockups.length = 0; m.pairs.length = 0; m.pins = null; m.subs = null; def.stam = 0; for (const k in def.dmg) def.dmg[k] = def.maxHP;
    m.startPin(att, def); const P = m.pins; P.need = 1e9; if (def.brain) def.brain.kickMash = () => 0; const at = []; let c = 0; for (let i = 0; i < 2000 && m.pins; i++) { m.updPin(); m.updRef(m.ref); if (m.pins && m.pins.count > c) { c = m.pins.count; at.push(m.time); } m.time += DT; }
    ok(at.length >= 2 && Math.abs((at[1] - at[0]) - r.style.count) < 0.05, `${r.name} counts at his own pace (${(at[1] - at[0]).toFixed(2)} s)`); }
  m = mk(ROBINSON.id, 'warcage'); ok(m.refs.length === 2 && m.refs[0].rid === ROBINSON.id && m.refs[1].rid !== ROBINSON.id, 'WarCage: second ring gets another referee');
  m = mk(HEBNER.id, 'punjabi'); ok(m.pj && m.pj.doors.every(d => d.ref.rid && d.ref.rid !== undefined) && m.ref.rid === HEBNER.id, 'Punjabi Prison door refs have looks');
  m = mk(HEBNER.id); m.cfg.noEgg = false; let fast = 0; for (let i = 0; i < 4000; i++) { const Q = { count: 2 }; if (m.countGap(m.ref, Q) < 0.5) fast++; } ok(fast > 0 && fast < 60, `Hebner's fast count is rare (${fast}/4000)`);
  m = mk(HEBNER.id, 'normal', { noEgg: true }); ok(Array.from({ length: 3000 }, () => m.countGap(m.ref, { count: 2 })).every(g => g === HEBNER.style.count), 'no easter egg when noEgg (online / attract)');
}
// setup + play wiring
ok(/opt\('Referee', REF_CHOICES, \(\) => refChoice\(S\.referee \|\| settings\(\)\.referee\), v => \{ S\.referee = v; const st = settings\(\); st\.referee = v; saveSettings\(st\); \}, 'referee'\)/.test(M), 'match setup Referee option (every match type), remembered in settings');
const PL = rd('modes/play.js'); ok(/opts\.online \|\| opts\.attract \? 'default' : refChoice\(setup\.referee \|\| settings\(\)\.referee\)/.test(PL) && /referee, noEgg/.test(PL), 'Play.start resolves Default / Random; online + attract = default');
ok(/\(\(this\.m && this\.m\.refD\) \|\| REFEREE\)\.name/.test(R), 'name plate shows the chosen referee');
console.log(`referee: ${n} checks passed`);
