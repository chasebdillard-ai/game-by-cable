// Trophies / cups: creatable items like belts (name, look, engraving, optional picture, winner history).
// Pure data (DOM-free). Drawing lives in render/trophy.js; winner history is stored in the save's `trophyState`.
// `image` makes the art swappable: a data URL or a pack file (e.g. packs/mlw/trophies/opera-cup.png in Phase 4) replaces
// the generated pixel cup everywhere it is drawn (podium, victory pose, menus).
export const TROPHY_STYLES = [['loving', 'Loving cup (two handles + lid)'], ['open', 'Open cup (two handles)'], ['goblet', 'Goblet (no handles)']];
export const METALS = [['silver', 'Silver'], ['gold', 'Gold'], ['bronze', 'Bronze']];
export function defaultTrophy() { return { id: '', name: 'New Cup', short: '', promo: 'custom', style: 'loving', metal: 'silver', engraving: 'scroll', ribbon: '', plinth: '#20232a', heightCm: 66, image: null, desc: '', history: [] }; }
export function normTrophy(t) { return Object.assign(defaultTrophy(), t || {}); }
