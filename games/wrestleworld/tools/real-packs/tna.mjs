// TNA Wrestling — pack definition (Phase 4). Champions = what has AIRED (Chase, 2026-12-29): World = Leon Slater, World Tag = The Nemeths
// (Jeff Hardy's and syX's wins were taped Dec 18/19 and have not aired).
import { placeholderBelt, sourcesMd } from './_common.mjs';
const L = 'data/packs/tna/logo.png', IMPACT = 'data/packs/tna/shows/tna-impact.png';
const NAVY = '#16204a', RED = '#d0202a';
const P = {
  name: 'TNA Wrestling', short: 'TNA', asOf: '2026-12-28', colors: { primary: '#d0202a', secondary: '#f0c81e' }, palette: ['#d0202a', '#f0c81e', '#111111', '#f2f2f2', '#16204a'],
  shows: [{ name: 'TNA iMPACT!', logo: IMPACT }, { name: 'TNA Xplosion', logo: 'data/packs/tna/shows/tna-xplosion.png' }],
  sourceLinks: ['Champions: https://en.wikipedia.org/wiki/List_of_current_champions_in_Total_Nonstop_Action_Wrestling + tnawrestling.com champions (accessed 2026-12-28)', 'Divisions: https://en.wikipedia.org/wiki/List_of_Total_Nonstop_Action_Wrestling_personnel (accessed 2026-12-28)'],
  // preset ring from the owner's iMPACT! ring photo: white canvas with the red logo, black skirt with the Thursday Night iMPACT! show logo flanked by TNA logos, red bottom band + yellow trim line, yellow cable ropes, square black posts, long black pads (owner rule for non-WWE rings)
  arenas: [{ id: 'tna-impact-zone', name: 'TNA iMPACT! ring', sides: 4, mat: '#eeede8', matLogo: L, matLogoSize: 1.05, matText: '', ropes: ['#efcd1c', '#efcd1c', '#efcd1c'], tapes: ['#151515', '#151515', '#151515'], ropeType: 'cable',
    posts: '#1a1a1c', postAccent: '#d0202a', postLogo: L, pads: ['#151515', '#151515', '#151515'], padLogo: L, apron: '#111113', apronText: '', apronLogo: IMPACT, apronLogoSide: L, apronTrim: ['#c8102e', '#f0d020'], postStyle: 'square', padStyle: 'long', ringHeight: 'tall', apronSides: null, floor: '#1a1a20', mats: '#121216',
    barricade: '#121214', barricadeTop: '#d0202a', barricadeStyle: 'padded', barricadeLogo: L, barricadeText: '', crowd: 0.85, crowdColors: ['#d0202a', '#f0c81e', '#202838', '#e8e8e8', '#3a3a48'], stage: '#0e0e12', stageAccent: '#d0202a', stageLogo: IMPACT, stageText: 'TNA',
    light: 0.82, lightColor: '#fff2d0', venue: 'arena', timeOfDay: 'night', houseLights: 0.12 }],
  titles: [
    { id: 'tna-world', name: 'TNA World Championship', short: 'World', holders: ['Leon Slater'], photoPlate: 0.5, aired: 'Leon Slater (on air). Jeff Hardy won it at the Dec 18 taping — airs Jan 7, 2027; not applied.',
      pixel: { strap: NAVY, stitch: '#c9a64a', metal: 'gold', plate: { shape: 'wide', w: 50, h: 38, top: { text: 'WORLD', bg: NAVY, fg: '#f4f4f4', arc: 1 }, mid: { kind: 'logo', text: 'TNA', fg: RED, swoosh: '#f4d870', dy: 0 }, bot: { text: 'CHAMPION', bg: NAVY, fg: '#f4f4f4', arc: 1 }, gems: { n: 0 } },
        sides: [{ shape: 'oct', w: 15, h: 18, motif: { kind: 'text', text: 'TNA', fg: RED } }, { shape: 'oct', w: 12, h: 14, motif: { kind: 'globe', r: 4, sea: '#b8862a', land: '#f4d870' } }] } },
    { id: 'tna-world-tag', name: 'TNA World Tag Team Championship', short: 'World Tag', teamSize: 2, holders: ['Nic Nemeth', 'Ryan Nemeth'], photoPlate: 0.78, photoNote: 'low-res owner photo (739×415): side plates turn away at the photo edge, lower strap tip meets the frame — a wider/higher-res photo would improve it', aired: 'The Nemeths (on air). syX won it at the Dec 19 taping — not aired; not applied.',
      pixel: { strap: '#b8101e', stitch: '#e8e8e8', metal: 'silver', plate: { shape: 'wide', w: 50, h: 38, rim: '#c8202c', top: { text: 'WORLD TAG', bg: '#101010', fg: '#f0f0f0', arc: 1 }, mid: { kind: 'logo', text: 'TNA', fg: RED, swoosh: '#e0b040' }, bot: { text: 'CHAMPIONS', bg: '#101010', fg: '#f0f0f0', arc: 1 } },
        sides: [{ shape: 'hex', w: 15, h: 18, motif: { kind: 'text', text: 'TNA', fg: RED } }, { shape: 'tab', w: 11, h: 14, motif: { kind: 'tag', fg: '#5a616c' } }] } },
    { id: 'tna-x-division', name: 'TNA X Division Championship', short: 'X Division', holders: ['Amazing Red'], photoPlate: 0.66,
      pixel: { strap: '#121214', stitch: '#c8202c', metal: 'silver', plate: { shape: 'shield', w: 44, h: 38, face: '#18181c', faceIn: 4, mid: { kind: 'x', fg: '#d8202c', dy: 0 }, mid2: { kind: 'logo', text: 'TNA', fg: '#e8e8e8', outline: '#d0202a', dy: -1 }, bot: { text: 'X DIVISION', bg: '#d0202a', fg: '#ffffff', y: 10 } },
        sides: [{ shape: 'shield', w: 14, h: 17, face: '#18181c', faceIn: 3, motif: { kind: 'x', fg: '#d8202c' } }, { shape: 'tab', w: 10, h: 13, motif: { kind: 'text', text: 'X', fg: '#d8202c' } }] } },
    { id: 'tna-international', name: 'TNA International Championship', short: 'International', holders: ['AJ Francis'],
      pixel: { strap: '#22a4dc', stitch: '#f4f4f4', metal: 'gold', plate: { shape: 'hex', w: 58, h: 38, top: { text: 'INTERNATIONAL', bg: '#7a5414', fg: '#fff6c4' }, mid: { kind: 'globe', r: 9, sea: '#2a8ad8', land: '#f4d870', line: '#1a4a8a' }, mid2: { kind: 'logo', text: 'TNA', fg: RED, outline: '#ffffff' }, bot: { text: 'CHAMPION', bg: '#7a5414', fg: '#fff6c4' } },
        sides: [{ shape: 'oct', w: 13, h: 16, motif: { kind: 'globe', r: 5, sea: '#2a8ad8', land: '#f4d870' } }, { shape: 'oct', w: 11, h: 13, motif: { kind: 'flag', flags: ['us', 'gb'] } }] } },
    { id: 'tna-knockouts-world', name: 'TNA Knockouts World Championship', short: 'Knockouts World', women: true, holders: ['Indi Hartwell'], artFlag: 'photo of a replica belt',
      pixel: { strap: '#f2f0ec', stitch: '#c8a060', metal: 'rose', plate: { shape: 'wide', w: 48, h: 36, top: { text: 'KNOCKOUTS', bg: '#2a1a14', fg: '#fff2e6', arc: 1 }, mid: { kind: 'logo', text: 'TNA', fg: RED, swoosh: '#b8805e' }, bot: { text: 'CHAMPION', bg: '#2a1a14', fg: '#fff2e6', arc: 1 } },
        sides: [{ shape: 'tab', w: 15, h: 17, motif: { kind: 'logo', text: 'KO', scale: 1, fg: RED } }, { shape: 'tab', w: 11, h: 13, motif: { kind: 'heart', fg: RED } }] } },
    { id: 'tna-knockouts-tag', name: 'TNA Knockouts World Tag Team Championship', short: 'Knockouts Tag', women: true, teamSize: 2, holders: ['Zoey Serrano', 'Shayna Baszler'], photoPlate: 0.47, photoNote: 'strap ends run out of the photo frame (cut straight there)',
      pixel: (({ placeholder, ...px }) => px)(placeholderBelt('KO TAG', '#b8101e', 'silver', 2)) }, // photo since 2026-12-29: the generic pixel spec is only the load fallback
    { id: 'tna-knockouts-tv', name: 'TNA Knockouts Television Championship', short: 'Knockouts TV', women: true, holders: ['Elayna Black'],
      pixel: { strap: '#151518', stitch: '#9a6ad0', metal: 'silver', plate: { shape: 'crest', w: 48, h: 38, top: { text: 'KNOCKOUTS', bg: '#18181c', fg: '#e8e8e8' }, mid: { kind: 'logo', text: 'KO TV', fg: '#b080e0', outline: '#2a1a3a', dy: 1 }, bot: { text: 'CHAMPION', bg: '#18181c', fg: '#e8e8e8' } },
        sides: [{ shape: 'tab', w: 15, h: 17, motif: { kind: 'text', text: 'KO', fg: '#9a6ad0' } }, { shape: 'tab', w: 10, h: 13, motif: { kind: 'globe', r: 3, sea: '#5a616c', land: '#e4e8ee' } }] } },
  ],
  heels: ['AJ Francis', 'Bear Bronson', 'Brian Myers', 'Eddie Edwards', 'Cedric Alexander', 'Alisha Edwards', 'Dutch', 'Vincent', 'Xia', 'Mila Moore', 'Taryn Terrell', 'Harley Hudson', 'Nic Nemeth', 'Ryan Nemeth', 'Zoey Serrano', 'Shayna Baszler', 'Joseph Sawyer', 'Samuel Shaw', 'Mr. Elegance', 'Mustafa Ali', 'Elayna Black'],
};
P.sources = R => sourcesMd(P, R, '\nChampions as aired on TV (2026-12-28): ' + P.titles.map(t => `${t.name}: ${t.holders.join(' & ')}`).join('; ') + '.\n\nTaped but not aired (not applied): TNA World — Jeff Hardy (taped Dec 18, airs Jan 7, 2027); TNA World Tag — syX (taped Dec 19).\n');
export default P;
