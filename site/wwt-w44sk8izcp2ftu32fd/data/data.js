// Defaults + data model for wrestlers, rules, arenas, titles.
import { defaultLook, normLook } from '../render/sprite.js';
import { DEFAULT_SET, MOVES, STYLE_AIR } from './moves.js';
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
  o.look = normLook(Object.assign({}, w && w.look, { height: o.heightCm, weight: o.weightKg, body: o.gender === 'f' ? 'f' : 'm' }));
  o.stats = Object.assign({}, d.stats, w && w.stats); o.logic = Object.assign({}, d.logic, w && w.logic);
  o.moves = Object.assign({}, d.moves, w && w.moves); for (const k in o.moves) if (!MOVES[o.moves[k]]) o.moves[k] = d.moves[k];
  { const air = STYLE_AIR[o.style] || {}; for (const k in air) if (!(w && w.moves && w.moves[k] && MOVES[w.moves[k]]) && (k !== 'outDive' || !(w && w.moves && w.moves.outDive))) o.moves[k] = air[k]; } // Phase 5: style-fitting springboard / dive slots
  o.entrance = Object.assign(entranceFor(o), w && w.entrance);
  return o;
}
/** match types that come with a DLC pack: listed (menus.js) only once that pack is owned; never in RANDOM MATCH, tournaments or online.
 *  [id, name, pack id]. Royal Rumble = 30-person timed-entry battle royal (engine/rumble.js). */
// >>> WWE PACK
export const PACK_RULE_TYPES = [['rumble', 'Royal Rumble (30-person)', 'wwe']];
// <<< WWE PACK
export const RULE_TYPES = [['normal', 'Normal'], ['nodq', 'No Disqualification'], ['submission', 'Submission Only'], ['fca', 'Falls Count Anywhere'], ['cage', 'Steel Cage'], ['ladder', 'Ladder Match'], ['warcage', 'WarCage (double ring, roofed cage)'], ['chamber', 'Chamber of Elimination'], ['tables', 'Tables Match'], ['royal', 'Battle Royal (Over the Top Rope)'], ['asylum', 'Steel Asylum'], ['punjabi', 'Punjabi Prison']];
// Cage escape: 'both' = through the door or over the top, 'door', 'top', 'off' (old saves used true/false).
export const CAGE_ESCAPES = [['both', 'Door or over the top'], ['door', 'Door only'], ['top', 'Over the top only'], ['off', 'Off (pin/submission only)']];
export const LADDER_ITEMS = [['briefcase', 'Briefcase'], ['trophy', 'Trophy']];
/** Steel Cage look (owner 2026-12-30): 'steel' = the original grey mesh cage (default, unchanged); 'blue' = Classic Blue Steel Cage —
 * round blue-painted bars in a square-ish grid on the apron, panelled walls, flat open top, door in one side. Look only: climbing,
 * escapes, the door and collisions are the same for every style. Steel Cage matches only (WarCage keeps its own roofed cage). */
export const CAGE_STYLES = [['steel', 'Steel mesh (standard)'], ['blue', 'Classic Blue Steel Cage'], ['reaper', "Reaper's Room"]];
/** Reaper's Room (owner's name, 2026-12-30): a round chain-link wall on the arena floor around the whole ring (engine/reapers-room.js).
 * Not a ring cage: the floor between the apron and the wall is part of the fight, weapons come from under the ring, pins and
 * submissions count anywhere inside the wall. Like the real round cage match it is pinfall/submission only by default; the one
 * escape it can offer is its door. */
export const REAPER_ESCAPES = [['off', 'Off (pin/submission only)'], ['door', 'Door only']];
export function reaperEscape(v) { return v === 'door' ? 'door' : 'off'; } // only an explicit Door only turns it on (default and old values = off)
export function cageStyleId(v) { return CAGE_STYLES.some(s => s[0] === v) ? v : 'steel'; }
export function cageEscapeMode(v) { return v === true || v === undefined ? 'both' : v === false ? 'off' : v; }
export function defaultRules() { return { type: 'normal', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, tornado: false, cageEscape: 'both', cageStyle: 'steel', item: 'briefcase', title: null, difficulty: 'normal',
  staggered: true, entryEvery: 1, weaponSet: { chair: true, tube: true, tacks: true, table: true, ladder: true } }; }
/** Rules as the engine reads them. `sides` = number of teams (3+ = triple threat / fatal four-way: everyone legal, no DQ/count-out). */
/** saves from before 2026-12-28 23:45 used the id 'wargames' (renamed WarCage) */
export function migrateRuleType(t) { return t === 'wargames' ? 'warcage' : t; }
export function effectiveRules(r, sides = 2) { if (r && r.type === 'wargames') r = Object.assign({}, r, { type: 'warcage' });
  const o = Object.assign({}, r); const hardcore = ['nodq', 'fca', 'cage', 'ladder', 'warcage', 'chamber', 'tables', 'royal', 'rumble', 'asylum', 'punjabi'].includes(r.type) || r.barbed || sides > 2;
  if (hardcore) o.dq = false; if (['fca', 'cage', 'ladder', 'warcage', 'chamber', 'tables', 'royal', 'rumble', 'asylum', 'punjabi'].includes(r.type) || sides > 2) o.countout = false; if (r.type === 'fca' || r.type === 'warcage') o.ropeBreaks = false;
  o.pins = !['submission', 'ladder', 'tables', 'royal', 'rumble'].includes(r.type); o.subs = !['ladder', 'tables', 'royal', 'rumble'].includes(r.type); o.fca = r.type === 'fca'; o.cage = r.type === 'cage'; o.ladder = r.type === 'ladder'; o.warcage = r.type === 'warcage'; o.chamber = r.type === 'chamber'; o.tables = r.type === 'tables'; o.royal = r.type === 'royal' || r.type === 'rumble'; o.rumble = r.type === 'rumble'; /* Royal Rumble = the battle royal + timed entries (engine/rumble.js) */ if (o.royal) { o.ropeBreaks = false; o.weapons = false; } // Battle Royal: only over the top rope eliminates (engine/royal.js)
  o.escape = o.cage ? cageEscapeMode(r.cageEscape) : 'off'; o.cageStyle = o.cage ? cageStyleId(r.cageStyle) : 'steel'; o.multi = sides > 2;
  if (o.cageStyle === 'reaper') { o.cage = false; o.reaper = true; o.fca = true; o.escape = reaperEscape(r.cageEscape); } // round floor cage: no ring cage, the floor is inside
  // Steel Asylum (engine/asylum.js): enclosed like a cage (nobody leaves the ring) but escape-only — out through the hole in the dome.
  o.asylum = r.type === 'asylum'; if (o.asylum) { o.cage = true; o.escape = 'off'; o.cageStyle = 'steel'; o.pins = false; o.subs = false; o.ropeBreaks = false; o.weapons = false; }
  // Punjabi Prison (engine/punjabi.js): the inner bamboo cage keeps everyone in the ring (no leaving through the ropes) and the
  // outer bamboo wall keeps the floor fight between the cages. Escape only — no pins, submissions, DQ or count-outs; weapons and
  // straps between the cages.
  o.punjabi = r.type === 'punjabi'; if (o.punjabi) { o.cage = true; o.escape = 'off'; o.cageStyle = 'steel'; o.pins = false; o.subs = false; o.ropeBreaks = false; o.dq = false; o.countout = false; o.weapons = true; o.fca = false; }
  return o;
}
export function defaultArena() {
  return { id: 'default', name: 'WrestleWorld Arena', sides: 4, mat: '#e9e4d8', matLogo: '', matText: 'WRESTLEWORLD', matTextColor: '#b8b2a4',
    ropes: ['#d01c28', '#f4f4f4', '#1f48c8'], posts: '#8a9098', pads: ['#c8102e', '#f2f2f2', '#1f48c8'], padLogo: '', padLogos: [], apron: '#141824', apronText: 'WRESTLEWORLD 2027', apronTextColor: '#ffd23c', apronLogos: [], apronLogo: '',
    floor: '#2a2630', mats: '#3a3446', barricade: '#2b2f3a', barricadeTop: '#c9ccd4', barricadeText: '', crowd: 0.8, crowdColors: ['#c84050', '#3a6ad0', '#e0c040', '#40a060', '#e0e0e0', '#a050c0'],
    stage: '#1c1c28', stageAccent: '#ffd23c', stageText: 'WRESTLEWORLD', stageLogo: '', ramp: true, lighting: 'arena', lightColor: '#ffe9b0', light: 0.85,
    // Phase 2 detail fields (all editable in the ring editor)
    ropeType: 'taped', apronFx: null, tapes: ['#f2f2f2', '#f2f2f2', '#f2f2f2'], padColors: null, padStitch: '', postLogo: '', postAccent: '', apronSides: null, apronTextColors: null,
    skirtFolds: true, apronEnds: '', matBorder: '', matWeave: true, matWear: 0.5, matLogoSize: 1, barricadeStyle: 'steel', signs: 0.07, double: false,
    // Phase 3 Build-An-Arena: venue + lighting (saved with the arena in the save file)
    // 2026-12-29 ring overhaul (owner): post / turnbuckle-pad style + ring height; a new ring = round posts + rounded felt pads + taped ropes
    postStyle: 'round', padStyle: 'felt', ringHeight: 'tall', apronLogoSide: '', apronTrim: '', apronLogoOutline: '', padLogoOutline: '',
    venue: 'arena', timeOfDay: 'night', houseLights: 0.15, wash: '', strobe: false, haze: 0, crowdRows: 9, sway: false /* cruise venue: gentle roll */ };
}
// Rope types (ring editor). Labels are generic on purpose — no promotion names in-game.
export const ROPE_TYPES = [['taped', 'Taped bullrope'], ['cable', 'Cable'], ['twisted', 'Classic rope'], ['padded', 'Modern padded'], ['barbwrap', 'Barbed-wire-wrapped ropes'], ['barbed', 'Barbed wire (in place of ropes)'], ['none', 'No ropes (posts only)']];
// th/sag/tapeW in design px; bounce = run speed after a rebound; push = how far the ropes throw you back in; wobble = visual shake.
// wrap = taped end to end (tape-colour bands near the corners); wire = drawn as thin wire strands; barbs = barbs drawn on it;
// hurts = every contact cuts like the barbed-wire match option (and it is No DQ like it); noRebound = nothing to bounce off
// (bare barbed wire snags you, no ropes = nothing there); none = no ropes at all (no rope breaks either).
export const ROPE_STYLE = {
  taped: { th: 2.4, sag: 1.3, tapes: 0, tapeW: 0, wrap: true, gloss: 0.2, pad: 'big', connectors: true, bounce: 1.06, push: 0.52, wobble: 1.2, sfx: 0.55 },
  padded: { th: 2.7, sag: 1.6, tapes: 5, tapeW: 3.2, gloss: 0.12, pad: 'big', connectors: false, bounce: 1.1, push: 0.55, wobble: 1.35, sfx: 0.5 },
  cable: { th: 1.8, sag: 0.5, tapes: 4, tapeW: 2.4, gloss: 0.6, pad: 'mid', connectors: true, bounce: 0.96, push: 0.42, wobble: 0.6, sfx: 0.75 },
  twisted: { th: 2.1, sag: 1.1, tapes: 0, tapeW: 0, gloss: 0.3, twist: true, pad: 'small', connectors: true, bounce: 1.0, push: 0.48, wobble: 1.0, sfx: 0.6 },
  barbwrap: { th: 2.1, sag: 1.1, tapes: 0, tapeW: 0, gloss: 0.3, twist: true, barbs: true, hurts: true, pad: 'small', connectors: true, bounce: 0.9, push: 0.45, wobble: 0.9, sfx: 0.6 },
  barbed: { th: 1, sag: 0.6, tapes: 0, tapeW: 0, gloss: 0.7, wire: true, barbs: true, hurts: true, noRebound: true, pad: 'small', connectors: true, bounce: 0, push: 0.35, wobble: 0.5, sfx: 0.55 },
  none: { th: 0, sag: 0, tapes: 0, tapeW: 0, gloss: 0, none: true, noRebound: true, pad: 'small', connectors: true, bounce: 0, push: 0, wobble: 0, sfx: 0 },
};
export function ropeStyle(t) { return ROPE_STYLE[t] || ROPE_STYLE.padded; }
export const POST_STYLES = [['round', 'Round posts with connector bars'], ['square', 'Square posts']];
export const PAD_STYLES = [['felt', 'Rounded felt pads'], ['long', 'Long rectangular pads'], ['classic', 'Classic (matches the rope type)']];
export const RING_HEIGHTS = [['tall', 'Tall pro ring (high apron)'], ['low', 'Low ring (old look)']];
export const APRON_FX = [['', 'None'], ['bands', 'LED colour bands (slanted, both ends)'], ['neon', 'Neon lines'], ['glitch', 'Glitch print (flag diagonals + paint streaks)']];
/** stage looks: '' = LED screen + truss bar (default), 'truss' = big triangular truss frames over a glitch LED wall with tall side towers (Passport Pack: ALL IN London) */
export const STAGE_STYLES = [['', 'LED screen'], ['truss', 'Triangle truss frames']];
/** Real-promotion packs default to square posts + long rectangular pads unless their preset says otherwise (owner, 2026-12-29). */
export const REAL_PACK_IDS = ['tna', 'mlw', 'nwa', 'roh', 'gcw', 'aew'];
export function normArena(a) { const o = Object.assign(defaultArena(), a || {}); if (a && REAL_PACK_IDS.includes(a.promo) && !a.custom) { if (!a.postStyle) o.postStyle = 'square'; if (!a.padStyle) o.padStyle = 'long'; }
  if (a && !a.ropeType) o.ropeType = 'padded'; /* rings saved before the overhaul keep their old ropes */ return o; }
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

/** Venue presets (Build-An-Arena). Picking a venue in the ring editor applies `set` to the arena; the renderer paints
 *  the backdrop/floor texture from `paint` and the crowd size from crowdRows/crowd. Everything stays editable after. */
export const VENUES = {
  arena: { name: 'Full-size arena', set: { crowdRows: 9, crowd: 0.85, ramp: true, barricadeStyle: 'steel', timeOfDay: 'night', houseLights: 0.15 } },
  soundstage: { name: 'Soundstage / TV studio', set: { crowdRows: 3, crowd: 0.55, ramp: true, floor: '#141418', mats: '#26262e', barricadeStyle: 'padded', barricade: '#1c1c24', timeOfDay: 'night', houseLights: 0.05, wash: '#5a3cff', haze: 0.25 } },
  stadium: { name: 'Stadium (open sky)', set: { crowdRows: 14, crowd: 0.95, ramp: true, floor: '#3e7a34', mats: '#3a3446', barricadeStyle: 'steel', timeOfDay: 'night', houseLights: 0.4 } },
  bar: { name: 'Bar', set: { crowdRows: 2, crowd: 0.6, ramp: false, floor: '#5a3a22', mats: '#3a2a20', barricadeStyle: 'padded', barricade: '#2a1c14', barricadeTop: '#8a5a30', timeOfDay: 'night', houseLights: 0.3, wash: '#ff3c8c', haze: 0.35, crowdColors: ['#3a3a3a', '#5a2a2a', '#2a3a5a', '#7a6a50', '#d0c0a0', '#202020'] } },
  backyard: { name: 'Backyard', set: { crowdRows: 1, crowd: 0.35, ramp: false, floor: '#4a8a34', mats: '#4a8a34', barricadeStyle: 'padded', barricade: '#a07a4a', barricadeTop: '#c89a60', timeOfDay: 'day', houseLights: 1, wash: '', haze: 0, crowdColors: ['#f05050', '#50a0f0', '#f0d040', '#ffffff', '#70c060', '#f090c0'] } },
  beach: { name: 'Beach', set: { crowdRows: 3, crowd: 0.5, ramp: false, floor: '#e6cf98', mats: '#e6cf98', barricadeStyle: 'padded', barricade: '#2a8ac0', barricadeTop: '#f0f0f0', timeOfDay: 'day', houseLights: 1, haze: 0, crowdColors: ['#ff5a5a', '#ffd23c', '#40c0e0', '#ff90c0', '#ffffff', '#60e090'] } },
  baseball: { name: 'Baseball stadium', set: { crowdRows: 3, crowd: 0.8, ramp: false, floor: '#4f8f3a', mats: '#2a3a5a', barricadeStyle: 'padded', barricade: '#1f3f7a', barricadeTop: '#e8e8e8', timeOfDay: 'night', houseLights: 0.5, wash: '', strobe: false, haze: 0, crowdColors: ['#e04848', '#f0f0f0', '#3a6ad0', '#1f3f7a', '#f0c040', '#40a060', '#202020'] } },
  cruise: { name: 'Cruise ship (top deck)', set: { crowdRows: 2, crowd: 0.6, ramp: false, floor: '#b07a46', mats: '#1d3f78', barricadeStyle: 'padded', barricade: '#f2f4f6', barricadeTop: '#1d3f78', timeOfDay: 'day', houseLights: 1, wash: '', strobe: false, haze: 0, sway: false, crowdColors: ['#ffffff', '#ff6a6a', '#40c0e0', '#ffd23c', '#ff90c0', '#60d090', '#1d3f78'] } },
  roofstadium: { name: 'Covered stadium (roof)', set: { crowdRows: 14, crowd: 0.95, ramp: true, floor: '#2a2c32', mats: '#1a1c22', barricadeStyle: 'padded', timeOfDay: 'night', houseLights: 0.35, haze: 0.1 } },
  // >>> WWE PACK
  // WWE Pack (DLC, owner 2027-01-02): the 2026 NXT Arena at the WWE Performance Center — the whole set (entrance walls + arch, hanging
  // screens, overhead truss, black bleachers close round the ring, grey ringside mats, moody coloured light, CO2). Listed only when the
  // pack is owned (data/venues-dlc.js); never online. Art: render/nxt-arena.js.
  nxt: { name: 'WWE NXT Arena (2026)', dlc: 'wwe', set: { crowdRows: 8, crowd: 0.5, crowdGap: 0.7, crowdStand: 0.09, crew: true, barricadeDetail: true, ramp: true, floor: '#8e9096', mats: '#9a9ca2', barricadeStyle: 'padded', barricade: '#0b0b0d', barricadeTop: '#3a3c44', barricadeLogo: '', barricadeText: '', timeOfDay: 'night', houseLights: 0.06, wash: '', strobe: true, haze: 0.12, sway: false,
    signs: 0.05, crowdColors: ['#111114', '#1a1a1f', '#0d0d10', '#2a2a31', '#e4e4ea', '#c9cbd2', '#1f3f8a', '#2d5fc0', '#8c1a24', '#c0262e', '#2f7a3a', '#d8b02a', '#5a2a7a', '#3a3a42', '#7a4a2a', '#e06a9a'] } }, // v2 (owner 2027-01-02): the ~300-fan bleacher room — thinner, more colour, some standing, black bleachers show
  // Royal Rumble 2026 (Riyadh Season Stadium at KAFD, Jan 31 2026): the open-air night stadium — sky, KAFD towers, the bowl, the gold stage
  // set with four lattice LED pillars, LED walls, fireworks. DLC like nxt (data/venues-dlc.js); never online. Art: render/stadium-riyadh.js.
  rumble26: { name: 'WWE Royal Rumble 2026 Stadium (Riyadh)', dlc: 'wwe', set: { crowdRows: 12, crowd: 0.97, ramp: true, floor: '#17161a', mats: '#0f0f12', barricadeStyle: 'padded', barricade: '#0a0a0c', barricadeTop: '#2a2a2e', barricadeLogo: '', barricadeText: '', timeOfDay: 'night', houseLights: 0.12, wash: '', strobe: false, haze: 0, sway: false,
    crowdColors: ['#f2f0ea', '#e6e2da', '#c8283a', '#18181c', '#2a2a30', '#dcd8d0', '#3a4a6a', '#b8b4ac', '#101014'] } },
  // WWE ECW on Sci Fi (2007; set used Oct 31 2006 - Jan 15 2008): ECW's own small truss-tunnel entrance with rows of light bars, black
  // drapes with tiny white lights, the red ECW sign, a short black aisle, a darker, more intimate arena with white search beams. No LED.
  // DLC like nxt (data/venues-dlc.js); never online. extremeProps: kendo sticks + barbed-wire bats under the ring. Art: render/ecw-arena.js.
  ecw07: { name: 'WWE ECW Arena (2007)', dlc: 'wwe', set: { crowdRows: 7, crowd: 0.82, ramp: true, floor: '#121214', mats: '#2a2a2e', barricadeStyle: 'padded', barricade: '#0b0b0d', barricadeTop: '#1c1c20', barricadeLogo: '', barricadeText: '', timeOfDay: 'night', houseLights: 0.08, wash: '', strobe: false, haze: 0.05, sway: false, extremeProps: true,
    signs: 0.06, crowdColors: ['#141416', '#1c1c20', '#0e0e10', '#26262c', '#d8d8dc', '#3a4a66', '#2a3650', '#7a1a1e', '#b02428', '#4a4a52', '#5a4030', '#e0dcd2', '#18181c'] } },
  // WrestleMania XXIV (Florida Citrus Bowl, now Camping World Stadium, Orlando, Mar 30 2008): the open-air stadium at dusk — the white/blue
  // tower set with the vertical WRESTLEMANIA signs + sunburst, palms, the long purple ramp, the canopy over the ring, fireworks. No LED (2008).
  // DLC like nxt (data/venues-dlc.js); never online. Art: render/stadium-orlando.js.
  wm24: { name: 'WrestleMania XXIV — Camping World Stadium (2008)', dlc: 'wwe', set: { crowdRows: 12, crowd: 0.97, ramp: true, floor: '#34343a', mats: '#26262e', barricadeStyle: 'padded', barricade: '#0b0b0d', barricadeTop: '#1d1d21', barricadeLogo: '', barricadeText: '', timeOfDay: 'dusk', houseLights: 0.35, wash: '', strobe: false, haze: 0, sway: false,
    crowdColors: ['#f2f0ea', '#e6e4de', '#d02a2a', '#1c1c22', '#2a2a32', '#3a62c0', '#f2d24a', '#8a8c94', '#e87a2a', '#1a3a7a', '#3a8a4a'] } },
  // <<< WWE PACK
  outdoor: { name: 'Outdoor music venue', set: { crowdRows: 7, crowd: 0.8, ramp: true, floor: '#3a6a2c', mats: '#3a3446', barricadeStyle: 'steel', timeOfDay: 'dusk', houseLights: 0.5, wash: '#ff8a3c', haze: 0.2 } },
};
export const VENUE_LIST = Object.entries(VENUES).map(([k, v]) => [k, v.name]);
/** Exhibition "Arena size": crowd rows + density laid over any ring/venue (nothing locked: any size with any ring and match type). */
export const ARENA_SIZES = [['tiny', 'Tiny (a few fans)', 1, 0.45], ['small', 'Small', 3, 0.6], ['medium', 'Medium', 6, 0.75], ['large', 'Large', 10, 0.85], ['huge', 'Huge (stadium)', 16, 0.95]];
/** The arena a match actually uses: the ring as built, optionally moved to another venue and/or resized. The ring itself
 *  (canvas, skirts, ropes, pads, posts, logos, sides) is never touched; only the surroundings change. */
export function matchArena(a, venue, size) { const o = Object.assign({}, a); if (venue && VENUES[venue] && venue !== a.venue) applyVenue(o, venue); const z = ARENA_SIZES.find(x => x[0] === size); if (z) { o.crowdRows = z[2]; o.crowd = z[3]; } return o; }
export function applyVenue(a, v) { const V = VENUES[v] || VENUES.arena; return Object.assign(a, JSON.parse(JSON.stringify(V.set)), { venue: v in VENUES ? v : 'arena' }); }
