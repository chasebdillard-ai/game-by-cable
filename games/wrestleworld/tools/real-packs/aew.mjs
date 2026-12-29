// All Elite Wrestling — pack definition (Phase 4, pack 5/6). Champions = what has AIRED as of 2026-12-28: Worlds End (Dec 19, live PPV),
// Dynamite Holiday Bash (Dec 23, live) and Collision Holiday Bash (taped Dec 23, aired Dec 26 — no title matches). Nothing taped is waiting
// to air: the next show is the live New Year's Smash Dynamite (Jan 1, 2027). Owner files (2026-12-29): AEW logo, AEW Dynamite and AEW
// Collision show logos, a photo of every belt (cut out into data/packs/aew/belts/; photos not committed) and photos of the real Dynamite and
// Collision rings (the two preset rings follow them; photos not committed).
import { photoFallback, sourcesMd } from './_common.mjs';
const GOLD = '#c9a64a', BLK = '#111114';
const L = 'data/packs/aew/logo.png', LM = 'data/packs/aew/logo-mat.png', DYN = 'data/packs/aew/shows/aew-dynamite.png', COL = 'data/packs/aew/shows/aew-collision.png';
const W = 'https://en.wikipedia.org/wiki/List_of_current_champions_in_All_Elite_Wrestling';
const P = {
  name: 'All Elite Wrestling', short: 'AEW', asOf: '2026-12-28', colors: { primary: '#111111', secondary: GOLD }, palette: ['#111111', GOLD, '#f2f2f2', '#2a2a30', '#1f3c9a'],
  shows: [{ name: 'AEW Dynamite', logo: DYN }, { name: 'AEW Collision', logo: COL }],
  events: ['AEW Dynamite', 'AEW Collision', 'Revolution', 'Dynasty', 'Double or Nothing', 'Forbidden Door', 'All In', 'All Out', 'WrestleDream', 'Full Gear', 'Worlds End'],
  sourceLinks: [`Champions (as of December 29, 2026, with win dates/events): ${W} (accessed 2026-12-29)`,
    'Worlds End 2026 results (Dec 19, live PPV): https://www.allelitewrestling.com/news/aew-worlds-end-results-december-19-2026 and https://comicbookclique.com/wrestling-news/aew-worlds-end-2026-results (accessed 2026-12-29)',
    'Dynamite Holiday Bash (Dec 23, live): https://wrestlingnews.co/aew-news/aew-dynamite-results-december-23-2026-holiday-bash-chicago/ (accessed 2026-12-29)',
    'Collision Holiday Bash (taped Dec 23, aired Dec 26; no title matches): https://www.postwrestling.com/2026/12/27/aew-collision-holiday-bash-tbs-title-match-set-for-new-years-smash-new-level-targets-young-bucks and https://solowrestling.com/us/new/151382-aew-collision-december-26-2026-coverage-and-results (accessed 2026-12-29)',
    'Roster factions/teams: https://www.allelitewrestling.com/roster (accessed 2026-12-28)'],
  // preset rings from the owner's ring photos (2026-12-29), in the game's own pixel style with the real logos
  arenas: [
    // Dynamite: light-grey canvas with the AEW logo in dark grey, white ropes, black pads/posts with the white AEW logo, navy LED skirts with
    // orange/red/purple/blue bands and the Dynamite logo, navy barricades with the AEW logo, blue-lit crowd
    { id: 'aew-dynamite', name: 'AEW Dynamite ring', sides: 4, mat: '#d8dadd', matLogo: LM, matLogoSize: 1.15, matText: '', ropes: ['#f2f2f4', '#f2f2f4', '#f2f2f4'], tapes: ['#f2f2f4', '#f2f2f4', '#f2f2f4'], ropeType: 'padded',
      posts: '#18181a', postStyle: 'square', padStyle: 'long', postAccent: '#2a2a30', postLogo: L, pads: [BLK, BLK, BLK], padLogo: L, apron: '#141c4c', apronFx: { kind: 'bands', colors: ['#ff8a1a', '#e8282a', '#b02ad0', '#3a5ae8'] }, apronText: '', apronLogo: DYN, apronSides: null,
      floor: '#16161c', mats: '#121216', barricade: '#141a3e', barricadeTop: '#26306a', barricadeStyle: 'padded', barricadeLogo: L, barricadeText: '', crowd: 0.9, crowdRows: 9,
      crowdColors: ['#2a3a8a', '#3a4ab0', '#1c2458', '#e8e8f0', '#5a3a9a', '#141830'], stage: '#0c0e1a', stageAccent: '#ff8a1a', stageLogo: DYN, stageText: 'AEW', light: 0.85, lightColor: '#eef0ff', venue: 'arena', timeOfDay: 'night', houseLights: 0.1, wash: '#2a46ff', haze: 0.1 },
    // Collision: light-grey canvas with the AEW logo in grey, red ropes, black pads/posts with the white AEW logo, dark navy skirts with red neon
    // lines and the Collision logo, black barricades with the AEW logo, warm-lit crowd
    { id: 'aew-collision', name: 'AEW Collision ring', sides: 4, mat: '#cfd1d4', matLogo: LM, matLogoSize: 1.15, matText: '', ropes: ['#d0202a', '#d0202a', '#d0202a'], tapes: ['#b81a24', '#b81a24', '#b81a24'], ropeType: 'padded',
      posts: '#18181a', postStyle: 'square', padStyle: 'long', postAccent: '#d0202a', postLogo: L, pads: [BLK, BLK, BLK], padLogo: L, apron: '#10142e', apronFx: { kind: 'neon', colors: ['#ff2a2a', '#c8142a'] }, apronText: '', apronLogo: COL, apronSides: null,
      floor: '#141418', mats: '#121216', barricade: '#121214', barricadeTop: '#2a2a2e', barricadeStyle: 'padded', barricadeLogo: L, barricadeText: '', crowd: 0.9, crowdRows: 9,
      crowdColors: ['#1a1a1a', '#e8e8e8', '#8a2a2a', '#3a3a44', '#c8a060', '#2a3a5a'], stage: '#0e0e12', stageAccent: '#ff2a2a', stageLogo: COL, stageText: 'AEW', light: 0.85, lightColor: '#fff0dc', venue: 'arena', timeOfDay: 'night', houseLights: 0.15 },
  ],
  titles: [
    { id: 'aew-world', name: 'AEW World Championship', short: 'World', holders: ['MJF'],
      aired: 'MJF (4th reign): won the vacant title in a ladder match vs Kyle Fletcher at Worlds End (Dec 19, 2026, live PPV). Ospreay relinquished it on Dynamite Dec 2. Defence vs Takeshita set for New Year\'s Smash (Jan 1, 2027) — not yet.', pixel: photoFallback('WORLD', '#18181a', 'gold') },
    { id: 'aew-womens-world', name: "AEW Women's World Championship", short: "Women's World", women: true, holders: ['Mercedes Moné'], photoPlate: 0.45,
      aired: 'Mercedes Moné: beat Willow Nightingale at All In (Aug 30, 2026, live); retained vs Starlight Kid at Worlds End (Dec 19, live).', pixel: photoFallback("WOMEN'S", '#151517', 'gold') },
    { id: 'aew-world-tag', name: 'AEW World Tag Team Championship', short: 'World Tag', teamSize: 2, holders: ['Matt Jackson', 'Nick Jackson'],
      aired: 'The Young Bucks (4th reign): won a three-way ladder match vs Cage and Cope and FTR at All Out (Sep 26, 2026, live); retained vs Motor City Machine Guns at Worlds End (Dec 19, live).', pixel: photoFallback('WORLD TAG', '#151517', 'gold', 2) },
    { id: 'aew-world-trios', name: 'AEW World Trios Championship', short: 'Trios', teamSize: 3, holders: ['Swerve Strickland', 'Kofi', 'Austin Creed'], photoPlate: 0.7,
      aired: 'The Dangerous New Level (2nd reign): beat "Hangman" Adam Page & Brodido in a Texas Death match at Full Gear (Nov 14, 2026, live); defended at Worlds End (Dec 19, live). Swerve is out with an ankle injury (Collision, Dec 26) — still champion.', pixel: photoFallback('TRIOS', '#151517', 'gold', 3) },
    { id: 'aew-continental', name: 'AEW Continental Championship', short: 'Continental', holders: ['Jon Moxley'], photoPlate: 0.55,
      aired: 'Jon Moxley: beat Kazuchika Okada in the 2025 Continental Classic final at Worlds End (Dec 27, 2025, live); retained by winning the 2026 Continental Classic final vs "Hangman" Adam Page at Worlds End (Dec 19, 2026, live).', pixel: photoFallback('CONTINENT', '#1e1a18', 'gold') },
    { id: 'aew-international', name: 'AEW International Championship', short: 'International', holders: ['Kazuchika Okada'], photoPlate: 0.5,
      aired: 'Kazuchika Okada (2nd reign): beat Kyle Fletcher and Konosuke Takeshita in a three-way at All In (Aug 30, 2026, live).', pixel: photoFallback('INTERNAT', '#1a1a1c', 'gold') },
    { id: 'aew-national', name: 'AEW National Championship', short: 'National', holders: ['Ilja Dragunov'], photoPlate: 0.8,
      aired: 'Ilja Dragunov: beat Tommaso Ciampa at Full Gear (Nov 14, 2026, live); retained vs Hechicero at Worlds End (Dec 19) and vs Lee Moriarty on Dynamite (Dec 23, live). Brody King challenges at New Year\'s Smash (Jan 1) — not yet.', pixel: photoFallback('NATIONAL', '#18181a', 'gold') },
    { id: 'aew-tnt', name: 'AEW TNT Championship', short: 'TNT', holders: ['Darby Allin'], photoPlate: 0.36, artFlag: 'photo of a replica belt (maker watermark in the photo)',
      aired: 'Darby Allin (3rd reign): beat Kevin Knight in a Falls Count Anywhere match at All In (Aug 30, 2026, live); retained vs Ricochet on Dynamite (Dec 23, live).', pixel: photoFallback('TNT', '#141416', 'silver') },
    { id: 'aew-tbs', name: 'AEW TBS Championship', short: 'TBS', women: true, holders: ['Queen Aminata'], photoPlate: 0.32,
      aired: 'Queen Aminata: beat Persephone on Fright Night Dynamite (Oct 28, 2026, live); retained vs Lena Kross at Worlds End (Dec 19, live). Megan Bayne challenges at New Year\'s Smash (Jan 1) — not yet.', pixel: photoFallback('TBS', '#141416', 'silver') },
    { id: 'aew-womens-world-tag', name: "AEW Women's World Tag Team Championship", short: "Women's Tag", women: true, teamSize: 2, holders: ['Jamie Hayter', 'Alex Windsor'], photoPlate: 0.5, artFlag: 'photo looks like an AI render (generator mark in the corner)',
      aired: 'The Brawling Birds (2nd reign): beat Wrathlander (Harley Cameron & Kris Statlander) in a Falls Count Anywhere match at Worlds End (Dec 19, 2026, live).', pixel: photoFallback("W. TAG", '#151517', 'gold', 2) },
  ],
  drop: ['Mr. Brodie Lee'], // memorial profile on aew.com (Brodie Lee died in 2020); his son is on the roster as Mr. Brodie Lee Jr
  dropTeams: ['Brawling Birds'], // duplicate of The Brawling Birds
  fix: {
    'MJF': { finisher: 'Heat Seeker (tiger driver), Salt of the Earth (armbar)' },
    'Kazuchika Okada': { finisher: 'Rainmaker (short-arm lariat)', signature: 'dropkick, tombstone' },
    'Jon Moxley': { finisher: 'Paradigm Shift (DDT), Bulldog Choke', styleHint: 'brawler' },
    'Swerve Strickland': { finisher: 'House Call (kick), Swerve Stomp', signature: 'Vertebreaker (piledriver)' },
    'Matt Jackson': { finisher: 'BTE Trigger (knee), superkick', signature: 'Meltzer Driver' },
    'Nick Jackson': { finisher: 'BTE Trigger (knee), superkick', signature: 'Meltzer Driver, 450 splash' },
    'Mercedes Moné': { finisher: 'Moné Maker (sitout facebuster), Statement Maker (crossface)' },
    'Darby Allin': { finisher: 'Coffin Drop (senton), Scorpion Death Lock' },
    'Ilja Dragunov': { finisher: 'D-Bomb (powerbomb), Torpedo Moscow (knee)' },
    'Kofi': { finisher: 'Trouble in Paradise (kick)' },
    'Austin Creed': { finisher: 'Limit Break (sitout powerbomb)' },
    'Queen Aminata': { finisher: 'Off With Her Head (kick)' },
    'Jamie Hayter': { finisher: 'Hayterade (lariat)' },
    'Alex Windsor': { finisher: 'Sharpshooter' },
    'Kenny Omega': { finisher: 'One-Winged Angel (driver), V-Trigger (knee)' },
    'Will Ospreay': { finisher: 'Hidden Blade (elbow), Stormbreaker (driver)' },
    'Kyle Fletcher': { finisher: 'Grimstone (tombstone driver)' },
    'Konosuke Takeshita': { finisher: 'Raging Fire (driver), Power Drive Knee' },
  },
  masked: {
    'Bandido': { c1: '#1a1a1e', c2: '#d0202a', c3: '#c8ced6' },
    'Komander': { c1: '#1f48c8', c2: '#f2f2f2', c3: '#c9a64a' },
    'Místico': { c1: '#e8e8ee', c2: '#1f48c8', c3: '#c9a64a' },
    'Máscara Dorada': { c1: '#d4a020', c2: '#1a1a1a', c3: '#f2f2f2' },
    'Hechicero': { c1: '#1a1a1e', c2: '#6a2a9a', c3: '#c9a64a' },
    'Dralistico': { c1: '#d0202a', c2: '#1a1a1a', c3: '#f2f2f2' },
    'El Clon': { c1: '#1a1a1e', c2: '#c8ced6', c3: '#3a3a40' },
    'The Beast Mortos': { c1: '#8a1a1a', c2: '#1a1a1a', c3: '#e8e8e8' },
    'Hologram': { c1: '#f2f2f2', c2: '#3a8ae8', c3: '#e83a9a' },
  },
  heels: ['MJF', 'Don Callis', 'Kyle Fletcher', 'Kazuchika Okada', 'Konosuke Takeshita', 'Jon Moxley', 'Claudio Castagnoli', 'Wheeler Yuta', 'Marina Shafir', 'PAC', 'Daniel Garcia',
    'Brian Cage', 'El Clon', 'Hechicero', 'Jake Doyle', 'Josh Alexander', 'Kevin Knight', 'Lance Archer', 'Mark Davis', 'Rocky Romero', 'Trent Beretta', 'Wardlow',
    'Ace Austin', 'Austin Gunn', 'Colten Gunn', 'Jay White', 'Juice Robinson', 'Clark Connors', 'David Finlay', 'Gabe Kidd', 'Shane Taylor', 'Anthony Ogogo', 'Lee Moriarty', 'Carlie Bravo', 'Shawn Dean',
    'Ariya Daivari', 'Mark Sterling', 'Tony Nese', 'Lena Kross', 'Megan Bayne', 'Julia Hart', 'Skye Blue', 'Dralistico', 'Rush', 'Sammy Guevara', 'The Beast Mortos', 'James Drake', 'Zack Gibson', 'Ricochet', 'Jack Perry'],
};
P.sources = R => sourcesMd(P, R, '\nChampions as aired (2026-12-28): ' + P.titles.map(t => `${t.name}: ${t.holders.join(' & ')}`).join('; ') + '.\n\n' +
  'Taped but not aired: none. Dynamite and the PPVs are live; the Dec 26 Collision (taped Dec 23) has aired and had no title matches; the next show is the live New Year\'s Smash Dynamite (Jan 1, 2027: MJF vs Takeshita, Queen Aminata vs Megan Bayne, Ilja Dragunov vs Brody King) — not applied.\n\n' +
  'Left out: "Mr. Brodie Lee" (memorial profile on the roster page; his son Mr. Brodie Lee Jr is in). The roster page gives no billed heights/weights, so every build is the default for the division.\n\n' +
  '**Owner files (2026-12-29):** AEW logo (`logo.png`, black background cut out; `logo-mat.png` = the same mark in canvas grey), AEW Dynamite and AEW Collision show logos (`shows/`) — the promotion\'s own marks, used on the owner\'s decision — and one photo per belt cut out (background removed, cropped, straightened) into `belts/*.webp`: Continental from the clean photo A (B carries maker watermarks across the plates), Women\'s World from photo A (already cut out), National from the top belt of the two-belt photo, TNT/TBS with the loose strap ends erased; TNT flagged as a replica photo, Women\'s Tag flagged as a likely AI render. The two preset rings (Dynamite, Collision) follow the owner\'s photos of the real rings. None of the photos are in this repo.\n');
export default P;
