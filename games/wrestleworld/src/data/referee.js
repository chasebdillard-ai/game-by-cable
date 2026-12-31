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
