// Ring / arena editor. The live game renderer is the preview (right side), so what you see is exactly what
// matches use: rope type + colours + tape, turnbuckle covers, posts, apron skirts/logos, canvas, mats, barricades,
// crowd, stage, lighting, 4/6 sides and the double-ring layout.
import { el, deepCopy } from '../../engine/util.js';
import { back, btn, toast, refresh, foot } from '../ui.js';
import { DB, saveArena, deleteArena, promo as promoOf } from '../../data/store.js';
import { VENUE_LIST, applyVenue } from '../../data/data.js';
import { defaultArena, normArena, defaultRules, ROPE_TYPES } from '../../data/data.js';
import { Match } from '../../engine/match.js';
import { getPose, breathe } from '../../render/sprite.js';
import { row, color, slider, text, choice, upload, tabs, actions, exportJSON, importDialog, listPicker, newId } from './common.js';
const TABS = [['info', 'RING'], ['venue', 'VENUE & LIGHTS'], ['ropes', 'ROPES'], ['buckles', 'TURNBUCKLES'], ['posts', 'POSTS'], ['apron', 'APRON SKIRT'], ['mat', 'CANVAS'], ['floor', 'FLOOR & BARRICADE'], ['crowd', 'CROWD'], ['stage', 'STAGE & LIGHTS']];
const VIEWS = [['overview', 'Overview'], ['corner', 'Corner close-up'], ['apron', 'Apron & mats'], ['crowd', 'Crowd & stage'], ['ring2', 'Second ring']];
const G = () => window.WW;
export function RingEditor(startId) {
  let A = normArena(startId ? deepCopy(DB.arenas.find(a => a.id === startId)) : Object.assign(defaultArena(), { id: '', name: 'My Ring' })); let tab = 'info', view = 'overview', timer = 0, m = null, raf = 0, sides = 0;
  const frontEdges = () => { const n = A.sides === 6 ? 6 : 4; return Array.from({ length: n }, (_, i) => i); };
  function preview(force) { const g = G(); if (!g) return; const ws = DB.wrestlers; const a = ws.find(w => w.promo === A.promo) || ws[0], b = ws.filter(w => w !== a)[0];
    if (!m || force || sides !== A.sides) { const r = defaultRules(); m = new Match({ teams: [[a], [b]], ctrl: [[0], [1]], rules: r, arena: deepCopy(A) }); m.events.length = 0; sides = A.sides; m.ref.x = m.ring.verts[0].x * 0.35; m.ref.y = m.ring.verts[0].y * 0.35; g.mode = 'ringedit'; g.r.setMatch(m); g.r.hideHud = true; }
    else { m.arena = deepCopy(A); g.r.setMatch(m); } setView(view, true); }
  const rebuild = () => { clearTimeout(timer); timer = setTimeout(() => preview(false), 90); };
  const late = () => { rebuild(); setTimeout(rebuild, 400); }; // uploaded images decode asynchronously
  function setView(v, keep) { view = v; const g = G(); if (!g || !m) return; const R = m.ring; const P = (x, y, z) => g.r.P(x, y, z); const sh = innerWidth > innerHeight ? -Math.min(150, 0.24 * 416) : 0; let c = { x: sh, y: -10 };
    if (v === 'corner') { const i = R.verts.reduce((bi, p, k) => (p.x - p.y) > (R.verts[bi].x - R.verts[bi].y) ? k : bi, 0); const q = P(R.verts[i].x, R.verts[i].y, 30); c = { x: q.x - 480 + sh * 0.7, y: q.y - 300 }; }
    if (v === 'apron') { const q = P(R.verts[2 % R.verts.length].x, R.verts[2 % R.verts.length].y, 0); c = { x: q.x - 480 + sh * 0.7, y: q.y - 300 - 10 }; }
    if (v === 'crowd') c = { x: -150 + sh * 0.5, y: -150 }; if (v === 'ring2') c = { x: A.double ? 290 : 0, y: 0 };
    g.r.camLock = { x: c.x, y: c.y, snap: true }; }
  function anim() { raf = requestAnimationFrame(anim); if (!document.querySelector('.ringed')) { cancelAnimationFrame(raf); return; } if (m) { const t = performance.now() / 1000; m.time = t; for (const w of m.all) { w.pose = breathe(getPose('stance'), t + w.team); w.face = w.team ? -1 : 1; } } }
  const C = (label, key, k) => color(label, () => A[key], v => { A[key] = v; rebuild(); }, k || key);
  const CA = (label, key, i, k) => color(label, () => (A[key] || [])[i], v => { A[key] = (A[key] || []).slice(); A[key][i] = v; rebuild(); }, k);
  function panel() { const P = [];
    if (tab === 'info') P.push(text('Ring name', () => A.name, v => A.name = v, 'name'), choice('Promotion', [['custom', 'Custom'], ...DB.promos.map(p => [p.id, p.name])], () => A.promo || 'custom', v => A.promo = v, 'promo'),
      choice('Sides', [[4, '4-sided (square)'], [6, '6-sided']], () => A.sides, v => { A.sides = v; A.apronSides = null; A.padColors = null; preview(true); }, 'sides'),
      choice('Layout', [[false, 'Single ring'], [true, 'Double ring (two rings side by side)']], () => !!A.double, v => { A.double = v; preview(true); refresh(); }, 'double'),
      el('p', { class: 'hint' }, 'Double ring is the layout used by two-ring structures. In Phase 2 matches use the main ring; the second ring is fully drawn and dressed.'));
    if (tab === 'venue') P.push(choice('Venue', VENUE_LIST, () => A.venue || 'arena', v => { applyVenue(A, v); preview(true); refresh(); }, 'venue'),
      el('p', { class: 'hint' }, 'A venue sets the floor, backdrop, crowd size and lighting; everything stays editable afterwards.'),
      choice('Time of day', [['night', 'Night'], ['dusk', A.venue === 'cruise' ? 'Sunset' : 'Dusk'], ['day', 'Day']], () => A.timeOfDay || 'night', v => { A.timeOfDay = v; preview(true); }, 'tod'),
      A.venue === 'cruise' ? choice('Ship sway', [[false, 'Off'], [true, 'Gentle roll']], () => !!A.sway, v => { A.sway = v; }, 'sway') : null,
      slider('House lights', 0, 1, () => A.houseLights ?? 0.15, v => { A.houseLights = v; }, 0.05, 'house', v => Math.round(v * 100) + '%'),
      color('Colour wash (blank = none)', () => A.wash || '', v => { A.wash = v; }, 'wash'), choice('Strobe / entrance lights on big moments', [[false, 'Off'], [true, 'On']], () => !!A.strobe, v => { A.strobe = v; }, 'strobe'),
      slider('Smoke / haze / fog', 0, 1, () => A.haze || 0, v => { A.haze = v; }, 0.05, 'haze', v => Math.round(v * 100) + '%'),
      slider('Crowd rows', 0, 16, () => A.crowdRows ?? 9, v => { A.crowdRows = Math.round(v); rebuild(); }, 1, 'rows', v => String(Math.round(v))));
    if (tab === 'ropes') P.push(choice('Rope type', ROPE_TYPES, () => A.ropeType || 'padded', v => { A.ropeType = v; rebuild(); }, 'rtype'),
      el('p', { class: 'hint' }, { padded: 'Modern padded: thick matte rubber-sleeved ropes taped in segments, big rounded turnbuckle covers, the bounciest rebounds.', cable: 'Cable: steel cable in a hose sleeve with tape wraps, tight with little sag, metal turnbuckle connectors, quicker and stiffer rebounds.', twisted: 'Classic rope: twisted rope look with exposed hardware and small pads, in between on bounce.' }[A.ropeType || 'padded']),
      CA('Top rope', 'ropes', 0, 'r0'), CA('Middle rope', 'ropes', 1, 'r1'), CA('Bottom rope', 'ropes', 2, 'r2'), el('h4', {}, 'TAPE'), CA('Top rope tape', 'tapes', 0, 't0'), CA('Middle rope tape', 'tapes', 1, 't1'), CA('Bottom rope tape', 'tapes', 2, 't2'),
      row('Quick sets', btn('RED · WHITE · BLUE', () => { A.ropes = ['#d01c28', '#f4f4f4', '#1f48c8']; rebuild(); refresh(); }), btn('BLACK & GOLD', () => { A.ropes = ['#e2b84a', '#141414', '#e2b84a']; A.tapes = ['#141414', '#e2b84a', '#141414']; rebuild(); refresh(); }), btn('ALL WHITE', () => { A.ropes = ['#f4f4f4', '#f4f4f4', '#f4f4f4']; rebuild(); refresh(); }), btn('TEST BOUNCE', () => { const g = G(); if (g && m) m.ring.edges.forEach(e => g.r.ropeFx[e.i] = { t: 0 }); })));
    if (tab === 'buckles') { P.push(CA('Top pad', 'pads', 0, 'p0'), CA('Middle pad', 'pads', 1, 'p1'), CA('Bottom pad', 'pads', 2, 'p2'), C('Stitching (blank = auto)', 'padStitch'), upload('Logo on top pads', () => A.padLogo, v => { A.padLogo = v; late(); }, 48, 'plogo'), el('h4', {}, 'PER-CORNER (optional)'));
      frontEdges().forEach(i => P.push(color(`Corner ${i + 1} top pad`, () => (A.padColors && A.padColors[i] && A.padColors[i][0]) || A.pads[0], v => { A.padColors = A.padColors || frontEdges().map(() => A.pads.slice()); A.padColors[i] = A.padColors[i] || A.pads.slice(); A.padColors[i][0] = v; rebuild(); }, 'pc' + i), upload(`Corner ${i + 1} logo`, () => (A.padLogos || [])[i], v => { A.padLogos = (A.padLogos || []).slice(); A.padLogos[i] = v; late(); }, 48, 'pl' + i))); }
    if (tab === 'posts') P.push(C('Post steel', 'posts'), C('Accent band (blank = none)', 'postAccent'), upload('Post logo', () => A.postLogo, v => { A.postLogo = v; late(); }, 48, 'postlogo'));
    if (tab === 'apron') { P.push(C('Skirt colour', 'apron'), choice('Fabric folds', [[true, 'On'], [false, 'Off (flat)']], () => A.skirtFolds !== false, v => { A.skirtFolds = v; rebuild(); }, 'folds'), C('Corner end panels (blank = none)', 'apronEnds'), text('Printed text', () => A.apronText, v => { A.apronText = v; rebuild(); }, 'atext'), C('Text colour', 'apronTextColor'), upload('Logo (all sides)', () => A.apronLogo, v => { A.apronLogo = v; late(); }, 256, 'alogo'), el('h4', {}, 'PER SIDE (optional)'));
      frontEdges().forEach(i => P.push(color(`Side ${i + 1} colour`, () => (A.apronSides || [])[i] || A.apron, v => { A.apronSides = (A.apronSides || []).slice(); A.apronSides[i] = v; rebuild(); }, 'as' + i), upload(`Side ${i + 1} logo`, () => (A.apronLogos || [])[i], v => { A.apronLogos = (A.apronLogos || []).slice(); A.apronLogos[i] = v; late(); }, 256, 'al' + i))); }
    if (tab === 'mat') P.push(C('Canvas colour', 'mat'), C('Canvas border stripe (blank = none)', 'matBorder'), choice('Canvas weave', [[true, 'On'], [false, 'Off']], () => A.matWeave !== false, v => { A.matWeave = v; rebuild(); }, 'weave'), slider('Scuffs & wear', 0, 1, () => A.matWear ?? 0.5, v => { A.matWear = v; rebuild(); }, 0.05, 'wear', v => Math.round(v * 100) + '%'),
      text('Centre text', () => A.matText, v => { A.matText = v; rebuild(); }, 'mtext'), C('Centre text colour', 'matTextColor'), upload('Centre logo', () => A.matLogo, v => { A.matLogo = v; late(); }, 256, 'mlogo'), slider('Logo size', 0.4, 2, () => A.matLogoSize || 1, v => { A.matLogoSize = v; rebuild(); }, 0.05, 'mls', v => v.toFixed(2) + 'x'));
    if (tab === 'floor') P.push(C('Arena floor', 'floor'), C('Ringside mats', 'mats'), choice('Barricade', [['steel', 'Steel guard rail'], ['padded', 'Padded wall']], () => A.barricadeStyle || 'steel', v => { A.barricadeStyle = v; rebuild(); }, 'bstyle'), C('Barricade body', 'barricade'), C('Barricade top / rail', 'barricadeTop'), text('Barricade text', () => A.barricadeText, v => { A.barricadeText = v; rebuild(); }, 'btext'), upload('Barricade logo', () => A.barricadeLogo, v => { A.barricadeLogo = v; late(); }, 256, 'blogo'));
    if (tab === 'crowd') P.push(slider('Crowd density', 0, 1, () => A.crowd ?? 0.8, v => { A.crowd = v; rebuild(); }, 0.05, 'cd', v => Math.round(v * 100) + '%'), slider('Fans with signs', 0, 0.3, () => A.signs ?? 0.07, v => { A.signs = v; rebuild(); }, 0.01, 'sg', v => Math.round(v * 100) + '%'), ...[0, 1, 2, 3, 4, 5].map(i => CA('Shirt colour ' + (i + 1), 'crowdColors', i, 'cc' + i)));
    if (tab === 'stage') P.push(choice('Stage & ramp', [[true, 'On'], [false, 'Off']], () => A.ramp !== false, v => { A.ramp = v; preview(true); }, 'ramp'), C('Stage', 'stage'), C('Stage accent', 'stageAccent'), text('Stage text', () => A.stageText, v => { A.stageText = v; rebuild(); }, 'stext'), upload('Stage logo / screen image', () => A.stageLogo, v => { A.stageLogo = v; late(); }, 256, 'slogo'), slider('Arena darkness', 0, 1, () => A.light ?? 0.85, v => { A.light = v; rebuild(); }, 0.05, 'light', v => Math.round(v * 100) + '%'), C('Light colour', 'lightColor'));
    return P;
  }
  function save(asNew) { if (asNew || !A.id) A.id = newId(A.promo && A.promo !== 'custom' ? A.promo : 'ring', A.name, id => DB.arenas.some(a => a.id === id)); saveArena(A); A.custom = true; toast('Saved ' + A.name + ' — pick it in Exhibition → Ring'); refresh(); }
  return {
    render() { setTimeout(() => { preview(!m); cancelAnimationFrame(raf); raf = requestAnimationFrame(anim); }, 0);
      const left = el('div', { class: 'panel epanel' }, el('h3', {}, 'RING — ' + (A.name || '').toUpperCase()), tabs(TABS, tab, t => { tab = t; refresh(); }), el('div', { class: 'fields' }, ...panel()),
        choice('Camera', VIEWS.filter(v => v[0] !== 'ring2' || A.double), () => view, v => setView(v), 'view'),
        actions(btn('💾 SAVE', () => save(false), { 'data-key': 'save' }), btn('SAVE AS NEW', () => save(true)), btn('LOAD…', () => listPicker('LOAD RING', DB.arenas.map(a => ({ id: a.id, label: a.name, sub: (promoOf(a.promo)?.short || 'CUSTOM') + ' · ' + (a.sides || 4) + '-sided · ' + (ROPE_TYPES.find(r => r[0] === a.ropeType) || ['', 'Modern padded'])[1] })), it => { A = normArena(deepCopy(DB.arenas.find(a => a.id === it.id))); preview(true); refresh(); }), { 'data-key': 'load' }),
          btn('NEW', () => { A = Object.assign(defaultArena(), { id: '', name: 'My Ring' }); preview(true); refresh(); }), btn('EXPORT JSON', () => exportJSON({ format: 'ww27-arena', version: 1, arena: A }, (A.id || 'ring') + '.json')),
          btn('IMPORT', () => importDialog('ring JSON', o => { const a = o.arena || o; if (!a || !a.ropes) return 'No ring found in that file'; A = normArena(Object.assign({}, a, { id: '' })); preview(true); refresh(); })),
          A.custom ? btn('DELETE', () => { if (confirm('Delete ' + A.name + '?')) { deleteArena(A.id); toast('Deleted'); A = Object.assign(defaultArena(), { id: '', name: 'My Ring' }); preview(true); refresh(); } }) : null));
      return el('div', { class: 'screen editor ringed clear' }, el('div', { class: 'hdr' }, 'EDIT RING', el('small', {}, 'LIVE PREVIEW')), el('div', { class: 'body ebody' }, left), foot(['A', 'Change'], ['←→', 'Adjust'], ['LB/RB', 'Tabs'], ['B', 'Back'])); },
    onBack() { cancelAnimationFrame(raf); const g = G(); if (g) { g.r.camLock = null; g.r.hideHud = false; g.attract(); } back(); }, get A() { return A; }, setTab(t) { tab = t; refresh(); }, setView, preview,
  };
}
