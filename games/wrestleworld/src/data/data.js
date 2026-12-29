// Defaults + data model for wrestlers, rules, arenas, titles.
import { defaultLook, normLook } from '../render/sprite.js';
import { DEFAULT_SET, MOVES } from './moves.js';
export const STAT_KEYS = ['power', 'tech', 'speed', 'strike', 'sub', 'aerial', 'tough', 'stamina', 'recovery', 'charisma'];
export const STAT_NAMES = { power: 'Power', tech: 'Technique', speed: 'Speed', strike: 'Striking', sub: 'Submission', aerial: 'Aerial', tough: 'Toughness', stamina: 'Stamina', recovery: 'Recovery', charisma: 'Charisma' };
export const LOGIC_KEYS = ['aggression', 'strikes', 'highfly', 'submission', 'weapons', 'outside', 'pinEager', 'finisher', 'taunt', 'tag'];
export const LOGIC_NAMES = { aggression: 'Aggression', strikes: 'Strikes vs Grapples', highfly: 'High-Flying', submission: 'Submission Focus', weapons: 'Weapon Use', outside: 'Brawl Outside', pinEager: 'Pin Eagerness', finisher: 'Finisher Hunting', taunt: 'Showboating', tag: 'Tags Partner Often' };
export const STYLES = ['All-Rounder', 'Powerhouse', 'Technician', 'High-Flyer', 'Striker', 'Brawler', 'Luchador', 'Giant', 'Hardcore', 'Shooter', 'Showman'];
export const WEIGHT_CLASSES = ['Junior', 'Light Heavy', 'Heavyweight', 'Super Heavy'];
export function weightClassOf(kg) { return kg < 85 ? 0 : kg < 100 ? 1 : kg < 130 ? 2 : 3; }
export function defaultWrestler() {
  return { id: '', name: 'New Wrestler', nick: '', promo: 'custom', gender: 'm', heightCm: 185, weightKg: 100, align: 'face', style: 'All-Rounder', music: 'Neon Rush',
    look: defaultLook(), stats: Object.fromEntries(STAT_KEYS.map(k => [k, 60])), moves: Object.assign({}, DEFAULT_SET),
    logic: { aggression: 55, strikes: 50, highfly: 30, submission: 30, weapons: 20, outside: 25, pinEager: 50, finisher: 60, taunt: 30, tag: 40 }, bio: '' };
}
export function defaultEntrance() { return { style: 'walk', pose: 'taunt1', light: '#ffd23c', pyro: 'none', theme: '' }; }
// sensible per-style entrance when a wrestler has none saved (packs can override with an "entrance" object)
export function entranceFor(w) { const e = defaultEntrance(); const st = w.style || '';
  e.style = /Giant|Powerhouse/.test(st) ? 'slow' : /High-Flyer|Luchador/.test(st) ? 'run' : /Showman|Striker/.test(st) ? 'strut' : 'walk';
  e.pose = /Powerhouse|Giant|Brawler/.test(st) ? 'taunt2' : /Showman|Luchador/.test(st) ? 'taunt1' : 'taunt3';
  e.light = (w.look && w.look.bottom && w.look.bottom.c1) || e.light; const lum = c => { const n = parseInt(String(c).slice(1, 7), 16) || 0; return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; }; if (lum(e.light) < 60) e.light = (w.look && w.look.bottom && w.look.bottom.c2) || '#ffd23c';
  e.pyro = /Showman|Luchador|High-Flyer/.test(st) ? 'sparks' : /Hardcore|Giant/.test(st) ? 'smoke' : w.align === 'heel' ? 'smoke' : 'sparks'; return e; }
export function normWrestler(w) {
  const d = defaultWrestler(); const o = Object.assign({}, d, w || {});
  o.look = normLook(Object.assign({}, w && w.look, { height: o.heightCm, body: o.gender === 'f' ? 'f' : 'm' }));
  o.stats = Object.assign({}, d.stats, w && w.stats); o.logic = Object.assign({}, d.logic, w && w.logic);
  o.moves = Object.assign({}, d.moves, w && w.moves); for (const k in o.moves) if (!MOVES[o.moves[k]]) o.moves[k] = d.moves[k];
  o.entrance = Object.assign(entranceFor(o), w && w.entrance);
  return o;
}
export const RULE_TYPES = [['normal', 'Normal'], ['nodq', 'No Disqualification'], ['submission', 'Submission Only'], ['fca', 'Falls Count Anywhere'], ['cage', 'Steel Cage'], ['ladder', 'Ladder Match']];
export function defaultRules() { return { type: 'normal', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, timeLimit: 30, tornado: false, cageEscape: true, item: 'briefcase', title: null, difficulty: 'normal', weaponSet: { chair: true, tube: true, tacks: true, table: true, ladder: true } }; }
export function effectiveRules(r) {
  const o = Object.assign({}, r); const hardcore = ['nodq', 'fca', 'cage', 'ladder'].includes(r.type) || r.barbed;
  if (hardcore) o.dq = false; if (['fca', 'cage', 'ladder'].includes(r.type)) o.countout = false; if (r.type === 'fca') o.ropeBreaks = false;
  o.pins = !['submission', 'ladder'].includes(r.type); o.subs = r.type !== 'ladder'; o.fca = r.type === 'fca'; o.cage = r.type === 'cage'; o.ladder = r.type === 'ladder';
  return o;
}
export function defaultArena() {
  return { id: 'default', name: 'WrestleWorld Arena', sides: 4, mat: '#e9e4d8', matLogo: '', matText: 'WRESTLEWORLD', matTextColor: '#b8b2a4',
    ropes: ['#d01c28', '#f4f4f4', '#1f48c8'], posts: '#8a9098', pads: ['#c8102e', '#f2f2f2', '#1f48c8'], padLogo: '', padLogos: [], apron: '#141824', apronText: 'WRESTLEWORLD 2027', apronTextColor: '#ffd23c', apronLogos: [], apronLogo: '',
    floor: '#2a2630', mats: '#3a3446', barricade: '#2b2f3a', barricadeTop: '#c9ccd4', barricadeText: '', crowd: 0.8, crowdColors: ['#c84050', '#3a6ad0', '#e0c040', '#40a060', '#e0e0e0', '#a050c0'],
    stage: '#1c1c28', stageAccent: '#ffd23c', stageText: 'WRESTLEWORLD', stageLogo: '', ramp: true, lighting: 'arena', lightColor: '#ffe9b0', light: 0.85,
    // Phase 2 detail fields (all editable in the ring editor)
    ropeType: 'padded', tapes: ['#f2f2f2', '#f2f2f2', '#f2f2f2'], padColors: null, padStitch: '', postLogo: '', postAccent: '', apronSides: null, apronTextColors: null,
    skirtFolds: true, matWeave: true, matWear: 0.5, matLogoSize: 1, barricadeStyle: 'steel', signs: 0.07, double: false };
}
// Rope types (ring editor). Labels are generic on purpose — no promotion names in-game.
export const ROPE_TYPES = [['padded', 'Modern padded'], ['cable', 'Cable'], ['twisted', 'Classic rope']];
// th/sag/tapeW in design px; bounce = run speed after a rebound; push = how far the ropes throw you back in; wobble = visual shake.
export const ROPE_STYLE = {
  padded: { th: 2.7, sag: 1.6, tapes: 5, tapeW: 3.2, gloss: 0.12, pad: 'big', connectors: false, bounce: 1.1, push: 0.55, wobble: 1.35, sfx: 0.5 },
  cable: { th: 1.8, sag: 0.5, tapes: 4, tapeW: 2.4, gloss: 0.6, pad: 'mid', connectors: true, bounce: 0.96, push: 0.42, wobble: 0.6, sfx: 0.75 },
  twisted: { th: 2.1, sag: 1.1, tapes: 0, tapeW: 0, gloss: 0.3, twist: true, pad: 'small', connectors: true, bounce: 1.0, push: 0.48, wobble: 1.0, sfx: 0.6 },
};
export function ropeStyle(t) { return ROPE_STYLE[t] || ROPE_STYLE.padded; }
export function normArena(a) { return Object.assign(defaultArena(), a || {}); }
export function defaultBelt() {
  return { id: '', name: 'New Championship', promo: 'custom', division: 'Singles', short: '', strap: '#16110e', strapTex: 'leather', strapEdge: '#3a2a20', stitch: '#c9a64a',
    plate: { shape: 'oval', w: 1, h: 1, color: '#e2b84a', edge: '#8a6418', inner: '#f3d37a', points: null },
    layers: [{ kind: 'ring', color: '#9a7020', r: 0.78 }, { kind: 'globe', color: '#c99a32', r: 0.42 }, { kind: 'text', text: 'CHAMPION', color: '#5a3c08', y: 0.62, size: 0.16 }],
    sides: { count: 2, shape: 'rect', color: '#e2b84a', edge: '#8a6418', inner: '#c99a32', gap: 0.12 }, gems: { color: '#d01020', count: 3, pattern: 'arc' }, image: '', holders: [], history: [] };
}
export const BELT_SHAPES = ['oval', 'round', 'shield', 'diamond', 'hexagon', 'octagon', 'rect', 'winged', 'star', 'crest', 'tombstone', 'custom'];
export const SIDE_SHAPES = ['rect', 'round', 'shield', 'diamond', 'oval', 'tab'];
export const STRAP_TEX = ['leather', 'snake', 'croc', 'studded', 'stitched', 'tooled', 'velvet'];
export const LAYER_KINDS = ['ring', 'globe', 'star', 'eagle', 'crown', 'text', 'band', 'dots', 'laurel', 'bolt', 'shape', 'image'];
