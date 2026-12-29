// Game Changer Wrestling — pack definition (Phase 4, pack 4/6). GCW events stream live (MyAEW / TrillerTV), so "aired" = the live stream.
// Champions as of 2026-12-28. Owner rule: only three GCW titles in the pack (World, Ultraviolent, World Tag Team) — the JCW World
// Championship (secondary brand) is left out. Owner files (2026-12-29): GCW logo (background cut out; shipped white as logo.png for dark
// surfaces/menus and black as logo-black.png for the white canvas) and one photo per belt cut out into data/packs/gcw/belts/ (photos not committed).
import { photoFallback, sourcesMd } from './_common.mjs';
const RED = '#d0202a', BLK = '#111114';
const L = 'data/packs/gcw/logo.png', LB = 'data/packs/gcw/logo-black.png';
const W = 'https://en.wikipedia.org/wiki/Game_Changer_Wrestling';
const P = {
  name: 'Game Changer Wrestling', short: 'GCW', asOf: '2026-12-28', colors: { primary: '#111111', secondary: '#f2f2f2' }, palette: ['#111111', '#f2f2f2', RED, '#3a3a40', '#c9a64a'],
  hardcore: true, // deathmatch promotion: CPU logic reaches for weapons and fights outside more
  shows: [], events: ['GCW Spring Break', 'Tournament of Survival', 'Nick Gage Invitational', 'Homecoming', 'The Wrld on GCW', 'Bloodsport', 'Backyard Wrestling'],
  sourceLinks: [`Champions (table "as of December 26, 2026"): ${W} (accessed 2026-12-29)`,
    'GCW World title: Atticus Cogar beat Joseph Sawyer at The Crossroads (Indianapolis); Cogar vs Nick Gage no contest at Deck the Halls With Light Tubes, Dec 12: https://www.fightful.com/wrestling/gcw-deck-the-halls-with-light-tubes-results-12-12 (accessed 2026-12-29)',
    'Tag titles retained Dec 19 (Highest in the Room 5) + Dec 20 (For All The Dogs) results: https://www.fightful.com/wrestling/gcw-highest-in-the-room-5-results-12-19 and https://www.fightful.com/wrestling/gcw-for-all-the-dogs-results-12-20 (accessed 2026-12-29)',
    'Heel/face reads from the Dec 19/20 reports: https://prowrestling.net/site/2026/12/24/gcw-highest-in-the-room-5-results-12-19-second-gear-crew-vs-vndl-48-nick-gage-vs-chris-nastyy-bad-dude-tito-vs-dre-marcus-mathers-vs-mr-danger (accessed 2026-12-29)'],
  // preset ring from the owner's GCW ring photo (Spring Break, 2026-12-29): pale-blue canvas (the real one carries event-sponsor marks;
  // here the black GCW logo), black skirts with the white GCW logo, black ropes, black pads and posts, crowd seated right at ringside on a
  // bare concrete floor behind a low black rail, big LED screen on the stage
  arenas: [{ id: 'gcw-ring', name: 'GCW ring', sides: 4, mat: '#a9c6dc', matLogo: LB, matLogoSize: 0.95, matText: '', matWear: 0.8, ropes: ['#1c1c20', '#1c1c20', '#1c1c20'], tapes: ['#1c1c20', '#1c1c20', '#1c1c20'], ropeType: 'twisted',
    posts: '#18181a', postAccent: '#2a2a2e', postLogo: L, pads: [BLK, BLK, BLK], padLogo: L, apron: '#141416', apronText: '', apronLogo: L, apronSides: null, floor: '#5e574d', mats: '#5e574d',
    barricade: '#18181a', barricadeTop: '#2a2a2e', barricadeStyle: 'padded', barricadeLogo: L, barricadeText: '', crowd: 0.95, crowdRows: 6, crowdColors: ['#1a1a1a', '#2a2a30', '#3a3a44', '#e8e8e8', RED, '#6a4a8a'], stage: '#0e0e14', stageAccent: '#ff3cc8', stageLogo: L, stageText: 'GCW',
    light: 0.8, lightColor: '#f4ecff', venue: 'arena', timeOfDay: 'night', houseLights: 0.2, wash: '#6a3cff', haze: 0.15 }],
  titles: [
    { id: 'gcw-world', name: 'GCW World Championship', short: 'World', holders: ['Atticus Cogar'], photoPlate: 0.42,
      aired: 'Atticus Cogar (2nd reign): beat Joseph Sawyer at GCW The Crossroads, Indianapolis (streamed live); Wikipedia lists the win as Nov 7, 2026 (one passage says Aug 15). Dec 12 defence vs Nick Gage streamed live (no contest, title stays).', pixel: photoFallback('WORLD', '#1e2022', 'silver') },
    { id: 'gcw-ultraviolent', name: 'GCW Ultraviolent Championship', short: 'Ultraviolent', holders: ['Vipress'], photoPlate: 0.42, artFlag: 'photo is a promotional graphic (blood-splatter backdrop)',
      aired: 'Vipress: beat Otis Cogar at No Signal in the Hills Pt. 5, Los Angeles (Sep 12, 2026; streamed live); retained vs Dr. Redacted (Dec 12, streamed live).', pixel: photoFallback('ULTRAVIO', '#141416', 'gold') },
    { id: 'gcw-world-tag', name: 'GCW World Tag Team Championship', short: 'World Tag', teamSize: 2, holders: ['KJ Orso', 'Sam Stackhouse'], photoPlate: 0.55,
      note: 'Wikipedia calls it the GCW Tag Team Championship; the belt reads "World Tag Team Champions" and results sites use both.',
      aired: 'KJ Orso & Sam Stackhouse: beat Bustah and the Brain at Homecoming Weekend Night 1, Atlantic City (Aug 15, 2026; streamed live); retained vs Nino Extremo & Vipress (Dec 19, streamed live).', pixel: photoFallback('WORLD TAG', '#1c1f3e', 'silver', 2) },
  ],
  teams: [{ name: 'KJ Orso & Sam Stackhouse', kind: 'tag', members: ['KJ Orso', 'Sam Stackhouse'] },
    { name: 'Janelasus', kind: 'tag', members: ['Joey Janela', 'Megan Bayne'] }],
  dropTeams: ['Deathmatch Royalty'], // Mance Warner is with Second Gear Crew now (Dec 19 report); Steph De Lander not billed with him lately — kept off to avoid a stale pairing
  fix: {
    'Vipress': { signature: 'moonsault, brainbuster, German suplex, shotgun dropkick' },
    'Sam Stackhouse': { signature: 'rolling cannonball, overhand chops', styleHint: 'powerhouse' },
    'Atticus Cogar': { signature: 'deathmatch brawler' },
  },
  masked: {
    'Gringo Loco': { c1: '#1a1a1e', c2: '#d0202a', c3: '#f2f2f2' },
    'Rey Horus': { c1: '#f2f2f2', c2: '#c9a64a', c3: '#1f48c8' },
  },
  styles: { 'Nick Gage': 'Hardcore', 'Atticus Cogar': 'Hardcore', 'Mance Warner': 'Hardcore', 'Vipress': 'Hardcore', 'Steph De Lander': 'Hardcore' },
  heels: ['Atticus Cogar', 'KJ Orso', 'Sam Stackhouse', 'Joseph Sawyer', 'Bear Bronson', 'Gabby Forza', 'Joey Janela', 'Megan Bayne'],
};
P.sources = R => sourcesMd(P, R, '\nChampions as of 2026-12-28 (GCW shows stream live, so every result below has aired): ' + P.titles.map(t => `${t.name}: ${t.holders.join(' & ')}`).join('; ') + '.\n\n' +
  'Left out on the owner\'s decision: JCW World Championship (secondary brand; Gabby Forza).\n\n' +
  'Roster additions not on the roster page: Atticus Cogar, Sam Stackhouse, Vipress (current champions; billed heights/weights from Cagematch/TrillerTV where published).\n\n' +
  '**Owner files (2026-12-29):** GCW logo (background cut out; `logo.png` white for dark skirts/pads/barricades/menus, `logo-black.png` black for the white canvas — same mark, recoloured) and one photo per belt cut out (background removed, cropped, straightened) into `belts/*.webp`: World from the clean photo A (photo B has a watermark), World Tag from the frontal photo B, Ultraviolent from the promo graphic (flagged). The photos themselves are not in this repo. No GCW show logo was supplied. The preset ring follows the owner\'s GCW ring photo (pale-blue canvas, black skirts with the white GCW logo, black ropes/pads/posts, crowd at ringside), in the game\'s own pixel style with the GCW logo in place of the event-sponsor marks on the real canvas; the photo is not in this repo.\n');
export default P;
