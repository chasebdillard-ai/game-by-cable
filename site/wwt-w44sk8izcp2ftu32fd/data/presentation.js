// Per-wrestler presentation overrides (enhancement sprint, owner 2027-01-02): music slot + entrance details, applied on top of the pack
// data when the roster loads (store.js), so pack rebuilds never drop them. Keyed by wrestler id. `music` names a theme in
// audio/music/tracks.js; `entrance` fields merge over the pack's entrance (style, pose, light, pyro, theme, beats).
export const PRESENTATION = {
  'tna-matt-hardy': { music: 'Cameron Rooftops', entrance: { theme: 'Cameron Rooftops' } },
  'tna-jeff-hardy': { music: 'Cameron Rooftops', entrance: { theme: 'Cameron Rooftops' } },
  'aew-mjf': { music: 'Dig Deep', entrance: { theme: 'Dig Deep' } },
  'aew-athena': { music: 'Athena Run', entrance: { theme: 'Athena Run' } },
};
export function presentationOf(id) { return PRESENTATION[id] || null; }
