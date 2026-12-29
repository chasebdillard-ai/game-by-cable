// Helpers shared by the real-promotion pack definitions.
/** clearly generic placeholder belt (no reference photo yet): plain plate, a "?" mark, the title's short name */
export function placeholderBelt(label, strap = '#2a2a2e', metal = 'silver', teamSize = 1) {
  return { strap, stitch: '#8a8a90', metal, swell: false, plate: { shape: 'oval', w: 40, h: 30, top: { text: label.slice(0, 9), bg: '#3a3a40', fg: '#e8e8e8' }, mid: { kind: 'text', text: 'TITLE', fg: '#4a4a52', outline: null }, bot: { text: teamSize > 1 ? 'TEAM' : 'BELT', bg: '#3a3a40', fg: '#e8e8e8' } },
    sides: [{ shape: 'tab', w: 11, h: 13, metal }], placeholder: true };
}
/** last-resort fallback spec for a belt that HAS a photo cut-out (only drawn if the photo can't load); not a placeholder */
export function photoFallback(label, strap, metal, teamSize = 1) { const p = placeholderBelt(label, strap, metal, teamSize); delete p.placeholder; return p; }
export function sourcesMd(P, R, extra = '') {
  return `# ${P.name} pack — sources\n\nFan-made recreation for WrestleWorld 2027 (owner's decision). Roster and champions as of ${P.asOf}; champions are what has **aired on TV** (taped results that have not aired are not applied).\n\n` +
    `- Roster: ${R.roster_source_url} (accessed ${R.as_of || P.asOf})\n` + (P.sourceLinks || []).map(s => `- ${s}`).join('\n') +
    `\n\nWrestler sprites are original pixel art generated from the roster data (billed height/weight where published; blank otherwise) with colours sampled from the official roster photos; the photos are not part of this repo. Game ratings and movesets are derived by formula — they are not real statistics.\n\nBelts are cut-outs of owner-supplied belt photos (background removed, cropped; belts/*.webp; the photos themselves are not committed); a belt with no photo yet is a clearly marked generic placeholder. Logos (logo.png, shows/*.png) are the promotion's own marks, used on the owner's decision.\n${extra}`;
}
