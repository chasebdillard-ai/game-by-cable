// Per-wrestler presentation overrides (enhancement sprint, owner 2027-01-02): music slot + entrance details, applied on top of the pack
// data when the roster loads (store.js), so pack rebuilds never drop them. Keyed by wrestler id. `music` names a theme in
// audio/music/tracks.js; `entrance` fields merge over the pack's entrance (style, pose, light, pyro, theme, beats); `look` fields merge one level
// deep over the pack look (e.g. face: { hd: 'darby' } keeps the pack's face colours and adds the HD-face paint, render/face-hd.js).
// Every look change here was checked by eye against the owner's photos (never auto colour sampling).
export const PRESENTATION = {
  // Entrance details (item 4, 2027-01-02): light colour, pyro, walk, stage/corner gestures and a self-made tron (render/tron.js) for the
  // marquee wrestlers + the Hardys, taken from how they really come out (described, nothing copied: no logos, video or real graphics).
  'tna-leon-slater': { entrance: { style: 'run', light: '#7a5cff', pyro: 'sparks', beats: [{ at: 'stage', taunt: 'tPoint' }, { at: 'corner', taunt: 'tRaise' }], tron: { c1: '#1a0f3a', c2: '#05030f', c3: '#8a6aff', motif: 'rays' } } }, // young high-flyer: sprints out, points to the crowd, up on the buckle
  'mlw-matt-riddle': { entrance: { style: 'strut', light: '#ffb43c', pyro: 'sparks', beats: [{ at: 'stage', taunt: 'tFistPump', say: 'BROOO!' }, { at: 'corner', taunt: 'tRaise' }], tron: { c1: '#2a1a08', c2: '#080604', c3: '#ffb43c', motif: 'sparks' } } }, // barefoot, laid-back bro energy
  'nwa-thom-latimer': { entrance: { style: 'slow', light: '#d8283a', pyro: 'smoke', beats: [{ at: 'corner', taunt: 'tFlex' }], tron: { c1: '#2a0608', c2: '#060202', c3: '#d8283a', motif: 'pulse' } } }, // measured walk, British bruiser
  'roh-athena': { entrance: { light: '#d8389a', pyro: 'both', beats: [{ at: 'stage', taunt: 'tPoint' }, { at: 'corner', taunt: 'tBelt' }], tron: { c1: '#2a0822', c2: '#04101a', c3: '#3ac0d0', motif: 'stars', textC: '#ffd0ec' } } }, // pink/teal, the "Fallen Goddess" pose
  'gcw-nick-gage': { look: { top: { pattern: 'mdkprint' }, bottom: { pattern: 'woodland' } }, // MDK tee (red letters in a white box) + woodland camo cargo pants, by eye vs the owner's GCW photos
    entrance: { style: 'slow', light: '#c8282a', pyro: 'smoke', beats: [{ at: 'stage', taunt: 'tRaise', say: 'MDK!' }, { at: 'corner', taunt: 'tFistPump', say: 'MDK!' }], tron: { c1: '#1a1a18', c2: '#050505', c3: '#c8282a', motif: 'glitch', sub: 'MDK' } } }, // slow swagger out through the crowd noise, fists up
  'aew-mjf': { music: 'Dig Deep', entrance: { theme: 'Dig Deep', style: 'strut', light: '#e0b84a', pyro: 'both', beats: [{ at: 'stage', taunt: 'tStrut', say: '' }, { at: 'corner', taunt: 'tBelt' }], tron: { c1: '#3a0e14', c2: '#0a0204', c3: '#e0b84a', motif: 'stars' } } }, // gold + burgundy, the arrogant strut
  'aew-darby-allin': { look: { face: { hd: 'darby' } }, entrance: { style: 'walk', light: '#d8dce8', pyro: 'smoke', beats: [{ at: 'stage', taunt: 'tPoint' }], tron: { c1: '#101014', c2: '#000000', c3: '#e8e8e8', motif: 'skull' } } }, // dark stage, smoke, black + white
  'omr-cm-punk': { entrance: { tron: { c1: '#1a0404', c2: '#000000', c3: '#ff3c3c', motif: 'pulse' } } },
  'omr-rob-van-dam': { entrance: { tron: { c1: '#0c2a06', c2: '#04080a', c3: '#c8ff3c', motif: 'rays' } } },
  'omr-goldberg': { entrance: { tron: { c1: '#2a0c00', c2: '#060100', c3: '#ff7a1a', motif: 'flames' } } },
  'tna-matt-hardy': { music: 'Cameron Rooftops', entrance: { theme: 'Cameron Rooftops', light: '#6ac0e0', beats: [{ at: 'stage', taunt: 'tPoint' }, { at: 'corner', taunt: 'tRaise' }], tron: { c1: '#06202a', c2: '#020608', c3: '#6ac0e0', motif: 'stripes' } } },
  'tna-jeff-hardy': { music: 'Cameron Rooftops', look: { face: { hd: 'jeff' } }, entrance: { theme: 'Cameron Rooftops', light: '#d83a8a', beats: [{ at: 'stage', taunt: 'tRaise' }, { at: 'corner', taunt: 'tRaise' }], tron: { c1: '#14061a', c2: '#020204', c3: 'rainbow', motif: 'stripes' } } }, // arms up, rainbow colours of his arm sleeves
  'aew-athena': { music: 'Athena Run', entrance: { theme: 'Athena Run' } },
};
export function presentationOf(id) { return PRESENTATION[id] || null; }
