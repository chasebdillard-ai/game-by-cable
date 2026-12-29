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
    posts: '#18181a', postStyle: 'square', padStyle: 'long', postAccent: '#2a2a2e', postLogo: L, pads: [BLK, BLK, BLK], padLogo: L, apron: '#141416', apronText: '', apronLogo: L, apronSides: null, floor: '#5e574d', mats: '#5e574d',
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
  // regulars missing from the fan-site roster page (owner, 2026-12-29: fill gaps from GCW's own recent cards/results)
  extraRoster: [
    { name: '1 Called Manders', gender: 'm', team: 'Cowboy Way', signature: 'clothesline', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Thomas Shire', gender: 'm', team: 'Cowboy Way', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Otis Cogar', gender: 'm', team: 'VNDL48', signature: 'assisted powerbomb', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Christian Napier', gender: 'm', team: 'VNDL48', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Effy', gender: 'm', team: 'Second Gear Crew', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Matthew Justice', gender: 'm', team: 'Second Gear Crew', sourceNote: "worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Jeffrey John', gender: 'm', signature: 'bulldog, backbreaker, discus clothesline, running stunner', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Mr. Danger', gender: 'm', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Nino Extremo', gender: 'm', signature: 'spin kick, huracanrana, handspring back elbow', sourceNote: "worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Anakin Murphy', gender: 'm', team: 'Do Not Resuscitate', signature: 'Trust Fall (coffin drop)', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Dr. Redacted', gender: 'm', team: 'Do Not Resuscitate', signature: 'top-rope double stomp, clothesline', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Juni Underwood', gender: 'm', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Charles Mason', gender: 'm', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Don Freeze', gender: 'm', signature: 'dropkick, handspring back elbow', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'SLADE', gender: 'm', sourceNote: "On Wikipedia's GCW roster list; worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
    { name: 'Sturdy Sal Mistretta', gender: 'm', signature: 'bulldog', sourceNote: "worked GCW cards Nov–Dec 2026 (see SOURCES.md); not on the roster page. No billed height/weight used." },
  ],
  teams: [{ name: 'KJ Orso & Sam Stackhouse', kind: 'tag', members: ['KJ Orso', 'Sam Stackhouse'] },
    { name: 'Janelasus', kind: 'tag', members: ['Joey Janela', 'Megan Bayne'] },
    { name: 'Cowboy Way', kind: 'tag', members: ['1 Called Manders', 'Thomas Shire'] },
    { name: 'VNDL48', kind: 'trios', members: ['Atticus Cogar', 'Otis Cogar', 'Christian Napier'] },
    { name: 'Second Gear Crew', kind: 'trios', members: ['Effy', 'Mance Warner', 'Matthew Justice'] },
    { name: 'Do Not Resuscitate', kind: 'tag', members: ['Anakin Murphy', 'Dr. Redacted'] }],
  dropTeams: ['Deathmatch Royalty'], // Mance Warner is with Second Gear Crew now (Dec 19 report); Steph De Lander not billed with him lately — kept off to avoid a stale pairing
  fix: {
    'Vipress': { signature: 'moonsault, brainbuster, German suplex, shotgun dropkick' },
    'Sam Stackhouse': { signature: 'rolling cannonball, overhand chops', styleHint: 'powerhouse' },
    'Atticus Cogar': { finisher: 'Brain Hemorrhage (snapmare driver)', signature: 'deathmatch brawler' },
  },
  masked: {
    'Gringo Loco': { c1: '#1a1a1e', c2: '#d0202a', c3: '#f2f2f2' },
    'Rey Horus': { c1: '#f2f2f2', c2: '#c9a64a', c3: '#1f48c8' },
  },
  styles: { 'Nick Gage': 'Hardcore', 'Atticus Cogar': 'Hardcore', 'Mance Warner': 'Hardcore', 'Vipress': 'Hardcore', 'Steph De Lander': 'Hardcore', 'Otis Cogar': 'Hardcore', 'Christian Napier': 'Hardcore', 'Matthew Justice': 'Hardcore', 'Dr. Redacted': 'Hardcore', 'Anakin Murphy': 'Hardcore', 'SLADE': 'Hardcore', 'Mr. Danger': 'Hardcore', 'Juni Underwood': 'Hardcore' },
  heels: ['Atticus Cogar', 'Otis Cogar', 'Christian Napier', 'KJ Orso', 'Sam Stackhouse', 'Joseph Sawyer', 'Bear Bronson', 'Gabby Forza', 'Joey Janela', 'Megan Bayne'],
};
P.sources = R => sourcesMd(P, R, '\nChampions as of 2026-12-28 (GCW shows stream live, so every result below has aired): ' + P.titles.map(t => `${t.name}: ${t.holders.join(' & ')}`).join('; ') + '.\n\n' +
  'Left out on the owner\'s decision: JCW World Championship (secondary brand; Gabby Forza).\n\n' +
  'Roster additions not on the roster page (owner: fill gaps from GCW\'s own recent cards, 2026-12-29): the champions Atticus Cogar, Sam Stackhouse, Vipress (billed heights/weights from Cagematch/TrillerTV where published) and 16 regulars who worked GCW cards in Nov–Dec 2026 — 1 Called Manders, Thomas Shire (Cowboy Way), Otis Cogar, Christian Napier (VNDL48 with Atticus), Effy, Matthew Justice (Second Gear Crew with Mance Warner), Jeffrey John, Mr. Danger, Nino Extremo, Anakin Murphy, Dr. Redacted (Do Not Resuscitate), Juni Underwood, Charles Mason, Don Freeze, SLADE, Sturdy Sal Mistretta. No billed heights/weights or roster photos for these (division-default builds, promotion-palette gear). Sources (all accessed 2026-12-29):\n' +
  '- Wikipedia GCW roster table: https://en.wikipedia.org/wiki/Game_Changer_Wrestling#Roster\n' +
  '- GCW Dead On Arrival (Nov 6): https://www.fightful.com/wrestling/gcw-dead-on-arrival-results-11-6/\n' +
  '- GCW The Crossroads (Nov 7): https://www.fightful.com/wrestling/gcw-the-crossroads-results-11-7\n' +
  '- GCW Massacre in Missoula (Nov 14): https://prowrestling.net/site/2026/11/15/gcw-massacre-in-missoula-results-11-14-vetters-review-of-1-called-manders-vs-marcus-mathers-alec-price-vs-thomas-shire-cpa-vs-cheeseburger-lineup-changes-caused-by-airline-issues/\n' +
  '- GCW Bedlam in Boise (Nov 15): https://prowrestling.net/site/2026/11/16/gcw-bedlam-in-boise-results-11-15-vetters-review-of-megan-bayne-vs-kj-orso-cowboy-way-vs-alec-price-and-marcus-mathers-nick-gage-vs-cheeseburger/\n' +
  '- GCW Deck the Halls With Light Tubes (Dec 12): https://www.fightful.com/wrestling/gcw-deck-the-halls-with-light-tubes-results-12-12\n' +
  '- GCW Highest in the Room 5 (Dec 19): https://www.fightful.com/wrestling/gcw-highest-in-the-room-5-results-12-19\n' +
  '- GCW For All The Dogs (Dec 20): https://www.fightful.com/wrestling/gcw-for-all-the-dogs-results-12-20 and https://prowrestling.net/site/2026/12/26/gcw-for-all-the-dogs-results-12-20-bear-bronson-and-gabby-forza-vs-vipress-and-nick-gage-marcus-mathers-alec-price-and-jordan-oliver-vs-toxin-latigo-and-rey-horus\n' +
  'gcwrestling.com / Cagematch pages were not used (time cap); the results reports above list the same cards.\n\n' +
  '**Owner files (2026-12-29):** GCW logo (background cut out; `logo.png` white for dark skirts/pads/barricades/menus, `logo-black.png` black for the white canvas — same mark, recoloured) and one photo per belt cut out (background removed, cropped, straightened) into `belts/*.webp`: World from the clean photo A (photo B has a watermark), World Tag from the frontal photo B, Ultraviolent from the promo graphic (flagged). The photos themselves are not in this repo. No GCW show logo was supplied. The preset ring follows the owner\'s GCW ring photo (pale-blue canvas, black skirts with the white GCW logo, black ropes/pads/posts, crowd at ringside), in the game\'s own pixel style with the GCW logo in place of the event-sponsor marks on the real canvas; the photo is not in this repo.\n');
export default P;
