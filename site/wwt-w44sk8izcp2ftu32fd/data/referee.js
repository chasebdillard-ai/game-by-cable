// The game's referee (owner 2026-12-30): indie referee "Tony S." gave his likeness to be THE referee in WrestleWorld 2027.
// He is an UNPLAYABLE character: he is not in any pack roster, so he never appears in DB.wrestlers, pickers, the creator,
// random fills, tournaments' entrants or online — only where the game draws a referee (every match type, every structure,
// every device), in the match-intro referee plate and in the About credit (Options → ABOUT).
// Look hand-matched to the owner's two reference photos (kept in the Hark workspace, never committed): Black man, shaved head,
// broad round face with a light goatee shadow, stocky build (fuller midsection, broad shoulders, thick arms); classic black-and-white
// vertical-striped V-neck referee shirt with black collar + black sleeve cuffs and a small US flag patch on the left sleeve,
// black belt with a silver buckle, black slacks, black sneakers.
// Height/weight: not billed anywhere; estimated from the photos at ~5'11" (180 cm) and ~250 lb (113 kg).
// DOM-free (the engine imports the name for on-screen text).
export const REFEREE = Object.freeze({
  id: 'referee-tony-s',
  name: 'Referee Tony S.',
  short: 'Tony S.',
  handle: '@RefereeTonyS',
  url: 'https://x.com/RefereeTonyS',
  playable: false,
  heightCm: 180, // estimate (5'11")
  weightKg: 113, // estimate (~250 lb)
  look: {
    height: 180, weight: 113, build: 'heavy', belly: 0.45, body: 'm',
    skin: '#6c432e', head: 'round',
    hair: { style: 'buzz', c1: '#16100c', c2: '#16100c' },
    facial: { style: 'stubble', c1: '#1a120e' },
    // top.pattern 'referee' (sprite.js): vertical black stripes (c2) on light grey-white (c1), black V collar + cuffs (c3), flag patch (flag colours)
    top: { style: 'tee', c1: '#e4e4e8', c2: '#17181d', c3: '#101014', pattern: 'referee', flag: ['#b22234', '#3c3b6e', '#f4f4f4'] },
    bottom: { style: 'pants', c1: '#141417', c2: '#0b0b0d', c3: '#141417', pattern: 'solid', buckle: '#c9ccd2' },
    arms: { style: 'bare', c1: '#202020' }, gloves: { style: 'none', c1: '#f0f0f0' },
    knees: { style: 'none', c1: '#141417' }, boots: { style: 'sneakers', c1: '#18181b', c2: '' },
  },
});

// ---- Referee choice (owner 2027-01-02: "Add Earl Hebner and Charles Robinson right into the base game as Referees to choose from
// when setting up matches"). Match setup → Referee: Default (Tony S.) / Random / one of REFEREES. BASE GAME: plain, logo-free shirts
// (no company marks anywhere on them). Looks by eye from the owner's two reference photos (Hark workspace, never committed).
// style = how he works a match (engine/match.js updRef/updPin read it): count = seconds between slaps (Tony's 0.8 unchanged),
// slap = arm raise (pose fs) at the top of each count, low = how low he gets on the mat, run = speed to a cover, idle = idle pose.
// Earl Hebner (billed 5'7" / 161 lb, Wikipedia + his booking page): famous for a deliberate, emphatic three-count with a big full-arm
// swing; his storyline fast count (Andre/Hogan, The Main Event, Feb 5 1988) is a rare easter egg (fastEgg). Older, short receding
// reddish-grey hair, classic black-and-white vertical stripes, dark slacks, black shoes.
// Charles "Lil' Naitch" Robinson (height/weight not billed; estimated 5'8" / 160 lb from the photo): Ric Flair devotee (bleached
// platinum feathered hair, the strut), high-energy — sprints to every cover (his famous full-length ramp sprint), slides in flat and slaps
// quick and hard. Slim; charcoal-grey referee polo with a black collar + cuffs and two black stripes down the chest, black trousers,
// black shoes.
export const HEBNER = Object.freeze({
  id: 'referee-earl-hebner', name: 'Earl Hebner', short: 'Earl Hebner', playable: false, heightCm: 170, weightKg: 73,
  style: { count: 0.86, slap: 165, low: 0, run: 4.2, idle: 'hebner', fastEgg: 0.004 },
  look: {
    height: 170, weight: 73, build: 'normal', belly: 0.4, body: 'm',
    skin: '#e8a68c', head: 'long',
    hair: { style: 'crew', c1: '#8c6a5a', c2: '#b8a69a', recede: 0.7 },
    facial: { style: 'none', c1: '#a4826e' },
    top: { style: 'tee', c1: '#f2f2f2', c2: '#121216', c3: '#0e0e11', pattern: 'referee', stripeW: 1.25 },
    bottom: { style: 'pants', c1: '#1c1d22', c2: '#111114', c3: '#1c1d22', pattern: 'solid', buckle: '#8e9096' },
    arms: { style: 'bare', c1: '#202020' }, gloves: { style: 'none', c1: '#f0f0f0' },
    knees: { style: 'none', c1: '#1c1d22' }, boots: { style: 'shoes', c1: '#101012', c2: '' },
  },
});
export const ROBINSON = Object.freeze({
  id: 'referee-charles-robinson', name: 'Charles Robinson', short: 'Charles Robinson', playable: false, heightCm: 173, weightKg: 73,
  style: { count: 0.76, slap: 150, low: 1, run: 5.6, idle: 'robinson' },
  look: {
    height: 173, weight: 73, build: 'slim', belly: 0, body: 'm',
    skin: '#dfa585', head: 'long',
    hair: { style: 'swept', c1: '#e9dcb4', c2: '#f8f1da', len: 0.55 },
    facial: { style: 'none', c1: '#cbb98f' },
    top: { style: 'tee', c1: '#4a4f5b', c2: '#0f1013', c3: '#0c0c0e', pattern: 'referee', stripes: 'pair' },
    bottom: { style: 'pants', c1: '#121215', c2: '#0a0a0c', c3: '#121215', pattern: 'solid', buckle: '#5a5c62' },
    arms: { style: 'bare', c1: '#202020' }, gloves: { style: 'none', c1: '#f0f0f0' },
    knees: { style: 'none', c1: '#121215' }, boots: { style: 'sneakers', c1: '#111113', c2: '' },
  },
});
const TONY_STYLE = { count: 0.8, slap: 130, low: 0, run: 4.2, idle: 'idle' };
/** every referee, the game's own first */
export const REFEREES = Object.freeze([Object.freeze(Object.assign({ style: TONY_STYLE }, REFEREE)), HEBNER, ROBINSON]);
/** Match setup → Referee (menus.js opt values) */
export const REF_CHOICES = [['default', 'Default (Tony S.)'], ['random', 'Random'], ...REFEREES.map(r => [r.id, r.short])];
export const refChoice = v => REF_CHOICES.some(c => c[0] === v) ? v : 'default';
/** the referee for a match: 'default' / unknown = Tony S.; 'random' = any of them (rnd = 0..1) */
export function refereeFor(choice, rnd = Math.random()) { if (choice === 'random') return REFEREES[Math.min(REFEREES.length - 1, Math.floor(rnd * REFEREES.length))];
  return REFEREES.find(r => r.id === choice) || REFEREES[0]; }
export const refById = id => REFEREES.find(r => r.id === id) || REFEREES[0];
