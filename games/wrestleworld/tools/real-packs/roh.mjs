// Ring of Honor — pack definition (Phase 4, pack 6/6).
// Champions = what has AIRED as of 2026-12-28: every current reign below was won on a live broadcast (Final Battle 2026 PPV, Dec 4;
// Death Before Dishonor 2026, Aug 21; CMLL Super Viernes, Jun 26) and the Dec 13 Jacksonville ROH TV taping (airing on HonorClub
// through January) has no title change — so taped spoilers change nothing here. Reasoning per title in each `aired` note.
// Owner files (2026-12-29): ROH logo (logo.png = the mark with its black words turned white for the dark menus; logo-skirt.png /
// logo-mat.png = the mark as printed on the black ROH ring: white "RING OF HONOR", red-outlined ROH (outline thickened on the skirt
// version so it reads at ~10 px), + "WRESTLING" on the canvas), two photos of the real ROH ring
// (preset ring matched to them; photos not committed) and a photo of every belt (World Tag + Pure share one photo, cut out
// separately), cut out into data/packs/roh/belts/. No ROH TV show logo yet: the company logo stands in (TODO).
import fs from 'fs'; import path from 'path';
import { photoFallback, sourcesMd } from './_common.mjs';
const RED = '#c8202a', BLK = '#141416';
const L = 'data/packs/roh/logo.png', LS = 'data/packs/roh/logo-skirt.png', LM = 'data/packs/roh/logo-mat.png';
const REPLICA = 'photo of a replica (maker watermark "ROY BELTS" across the plate)';
const W = 'https://en.wikipedia.org/wiki/List_of_current_champions_in_Ring_of_Honor';

// The official roster photos sit on a red backdrop, so the automatic colour sampling picked up that red for many tops and hair
// (src photo-opaque, hue ~355°). Backdrop-red samples are dropped (gear falls back to the ROH palette); hair uses the known colour
// where one is listed below, else dark brown. Wrestlers' real gear colours are not claimed.
const R0 = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'roh.roster.json'), 'utf8'));
const hx = c => { const n = parseInt(String(c || '#000').slice(1, 7), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const backdropRed = c => { if (!c) return false; const [r, g, b] = hx(c); return r > 140 && r < 215 && g < 70 && b < 75 && r - g > 110; };
const HAIR = { 'Deonna Purrazzo': '#e2c48a', 'Mina Shirakawa': '#e8d4a0', 'Dalton Castle': '#e6d8a8', 'Marshall Von Erich': '#d8c08a', 'Ross Von Erich': '#c8a870', 'Rachael Ellering': '#d8bc88',
  'Mark Davis': '#2a1e18', 'Lee Johnson': '#1a1412', 'Adam Priest': '#3a2a20', 'Red Velvet': '#1e1612', 'Brian Cage': '#1a1412', 'JD Drake': '#3a2a22', 'Mike Bennett': '#4a3424', 'Robyn Renegade': '#1e1612', 'Charlette Renegade': '#1e1612' };
const fixSample = w => { const s = Object.assign({}, w.sample); if (HAIR[w.name]) s.hair = HAIR[w.name]; else if (backdropRed(s.hair)) s.hair = '#241a16';
  if (backdropRed(s.top)) delete s.top; if (backdropRed(s.top2)) delete s.top2; if (backdropRed(s.hair) || HAIR[w.name]) s.beard = Math.min(s.beard || 0, 0.3); return s; };
const MOVES = {
  'Mark Davis': { finisher: 'top-rope splash (Tsunami, Final Battle 2026)', signature: 'piledriver, lariat' },
  'Adam Priest': { finisher: 'brainbuster', signature: 'DDT' },
  'Lee Moriarty': { finisher: 'Border City Stretch (submission)', styleHint: 'technical' },
  'Athena': { finisher: 'O-Face (top-rope stunner)', signature: 'forearm, kick' },
  'Mina Shirakawa': { finisher: 'diving DDT', signature: 'figure-four leg lock' },
  'Deonna Purrazzo': { finisher: 'Venus de Milo (armbar)', signature: 'Gotch-style piledriver' },
  'Lee Johnson': { signature: 'frog splash, DDT' },
  'Bandido': { finisher: '21 Plex (German suplex)', signature: 'moonsault' },
  'Brian Cage': { finisher: 'Drill Claw (piledriver)', signature: 'powerbomb, lariat' },
  'Mark Briscoe': { finisher: 'Jay Driller (piledriver)', signature: 'Froggy Bow (senton)' },
  'Sammy Guevara': { finisher: 'GTH (knee)', signature: 'shooting star press' },
  'AR Fox': { finisher: '450 splash', signature: 'springboard cutter' },
  'Komander': { signature: 'corkscrew, rana' },
  'Shane Taylor': { finisher: 'package piledriver', signature: 'lariat, punch' },
  'Tony Nese': { finisher: 'running knee', signature: '450 splash' },
  'Nick Wayne': { finisher: "Wayne's World (cutter)" },
  'Marina Shafir': { finisher: 'armbar', styleHint: 'MMA' },
  'Mike Bennett': { finisher: 'piledriver' },
  'Red Velvet': { finisher: 'spinning kick' },
  'Dalton Castle': { finisher: 'Bang-a-Rang (fireman\'s carry slam)', signature: 'German suplex' },
  'The Beast Mortos': { signature: 'powerbomb, spear', styleHint: 'lucha' },
};
const fix = {}; for (const w of R0.roster) fix[w.name] = Object.assign({ sample: fixSample(w) }, MOVES[w.name] || {});

const P = {
  name: 'Ring of Honor', short: 'ROH', asOf: '2026-12-28', colors: { primary: RED, secondary: BLK }, palette: [RED, '#f2f2f2', BLK, '#c9a64a', '#3a3a40'],
  logo: 'logo.png',
  shows: [{ name: 'ROH Wrestling', logo: L, logoNote: 'company logo stands in — ROH TV show logo pending from owner' }],
  events: ['ROH Wrestling', 'Final Battle', 'Supercard of Honor', 'Death Before Dishonor', 'Global Wars'],
  sourceLinks: [`Champions (as of 2026-12-29, with reign dates): ${W} (accessed 2026-12-29); ringofhonor.com/roster champions header (accessed 2026-12-29)`,
    'Final Battle 2026 (live PPV, Dec 4, San Antonio — Mark Davis, Adam Priest, Mina Shirakawa win; Athena, El Sky Team, Lethal Twist, Moriarty, Purrazzo retain): https://www.postwrestling.com/2026/12/05/roh-final-battle-2026-results-mark-davis-becomes-roh-world-champion-after-survival-of-the-fittest (accessed 2026-12-29)',
    'https://www.f4wonline.com/news/ring-of-honor/new-champions-crowned-at-roh-final-battle-2026/ (Priest pins ELP; Shirakawa wins the vacant Women\'s TV title after Red Velvet relinquished it; accessed 2026-12-29)',
    'Taped, not yet aired — no title changes: https://www.f4wonline.com/news/ring-of-honor/roh-tv-taping-spoilers-tyler-breeze-calvin-tankman-steve-maclin (Dec 13 Jacksonville taping: Davis, Priest, Moriarty, Purrazzo, Shirakawa, Lethal Twist all retain; accessed 2026-12-29)',
    'Latest aired ROH TV: https://www.fightful.com/wrestling/roh-tv-results-12-24-roh-six-man-title-bout-headlines/ (Dec 24 HonorClub: Lethal Twist retain vs MxM TV; accessed 2026-12-29)'],
  // preset ring matched to the owner's two photos of the real ROH ring: black canvas framed by a red stripe with RING OF HONOR / ROH /
  // WRESTLING in the centre; black skirts with red corner end panels and the big RING OF HONOR + red-outlined ROH; red ropes; black
  // turnbuckle pads and posts; black padded barricades carrying the logo; dark floor mats; red-banner arena with blue/white beams.
  arenas: [{ id: 'roh-ring', name: 'Ring of Honor ring', sides: 4, mat: '#1e1e22', matLogo: LM, matLogoSize: 1.12, matText: '', matBorder: RED, matWear: 0.25,
    ropes: [RED, RED, RED], tapes: ['#1a1a1c', '#1a1a1c', '#1a1a1c'], ropeType: 'padded', posts: '#1a1a1c', postStyle: 'square', padStyle: 'long', postAccent: '', postLogo: LS,
    pads: [BLK, BLK, BLK], padLogo: LS, apron: BLK, apronEnds: RED, apronText: '', apronLogo: LS, apronSides: null,
    floor: '#16161a', mats: '#1a1a1e', barricade: '#141416', barricadeTop: '#202024', barricadeStyle: 'padded', barricadeLogo: LS, barricadeText: '',
    crowd: 0.85, crowdColors: ['#202024', RED, '#3a3a44', '#e8e8e8', '#6a4a8a', '#2a4a8a'], signs: 0.05,
    stage: '#0e0e12', stageAccent: RED, stageLogo: LS, stageText: 'ROH', light: 0.82, lightColor: '#e6eeff', venue: 'arena', timeOfDay: 'night', houseLights: 0.12 }],
  titles: [
    { id: 'roh-world', name: 'ROH World Championship', short: 'World', artFlag: REPLICA, holders: ['Mark Davis'],
      aired: 'Mark Davis: won Survival of the Fittest at Final Battle (live PPV, Dec 4, 2026), last eliminating Bandido; retained vs AR Fox at the Dec 13 taping (not aired yet; no change).', pixel: photoFallback('WORLS', '#262224', 'silver') },
    { id: 'roh-world-tv', name: 'ROH World Television Championship', short: 'TV', photoNote: 'close-up photo: centre plate with one side plate each way (strap ends out of frame)', holders: ['Adam Priest'],
      aired: 'Adam Priest: beat Action Andretti (c) and ELP at Final Battle (live PPV, Dec 4, 2026); retained vs Bryan Keith at the Dec 13 taping (not aired yet; no change).', pixel: photoFallback('TV', '#24243a', 'silver') },
    { id: 'roh-pure', name: 'ROH Pure Championship', short: 'Pure', photoNote: 'cut out of a photo showing both the Pure and World Tag belts; one outer side plate out of frame', holders: ['Lee Moriarty'],
      aired: 'Lee Moriarty: beat Wheeler Yuta at Death Before Dishonor (live, Jul 26, 2024); retained vs Yuta at Final Battle (live, Dec 4, 2026).', pixel: photoFallback('PURE', '#12161e', 'silver') },
    { id: 'roh-world-tag', name: 'ROH World Tag Team Championship', short: 'World Tag', teamSize: 2, photoNote: 'cut out of a photo showing both the Pure and World Tag belts; one outer side plate out of frame', holders: ['Místico', 'Máscara Dorada'],
      aired: 'El Sky Team (Místico & Máscara Dorada): beat Sammy Guevara & The Beast Mortos on CMLL Super Viernes (live, Jun 26, 2026); retained vs Brian Cage & El Clon at Final Battle (live, Dec 4, 2026).', pixel: photoFallback('WORLS TAG', '#12161e', 'silver', 2) },
    { id: 'roh-six-man', name: 'ROH World Six-Man Tag Team Championship', short: 'Six-Man', teamSize: 3, artFlag: 'photo looks like a render / promo image', holders: ['Jay Lethal', 'Blake Christian', 'Lee Johnson'],
      aired: 'The Lethal Twist (Jay Lethal, Blake Christian & Lee Johnson): beat Dalton Castle & The Outrunners at Death Before Dishonor (live, Aug 21, 2026); retained vs The Rascalz at Final Battle (Dec 4) and vs MxM TV on ROH TV (aired Dec 24, 2026).', pixel: photoFallback('SIX-MAN', '#1c1c1e', 'silver', 3) },
    { id: 'roh-womens-world', name: "ROH Women's World Championship", short: "Women's World", women: true, artFlag: 'small source image that looks like a digital render', holders: ['Athena'],
      aired: 'Athena: beat Mercedes Martinez at Final Battle (Dec 10, 2022); retained vs Hyan at Final Battle (live PPV, Dec 4, 2026).', pixel: photoFallback("WOMEN'S", '#121212', 'silver') },
    { id: 'roh-womens-tv', name: "ROH Women's World Television Championship", short: "Women's TV", women: true, photoNote: 'a "RING OF HONOR ROH WRESTLING" graphic covered the lower-left corner of the photo; that corner (outer side plate bottom + strap) was restored from the mirrored right side', holders: ['Mina Shirakawa'],
      aired: 'Mina Shirakawa: beat Zayda Steel in the tournament final for the vacant title at Final Battle (live PPV, Dec 4, 2026) after Red Velvet relinquished it; retained vs Steph De Lander at the Dec 13 taping (not aired yet; no change).', pixel: photoFallback("W. TV", '#1c1a1a', 'silver') },
    { id: 'roh-womens-pure', name: "ROH Women's Pure Championship", short: "Women's Pure", women: true, holders: ['Deonna Purrazzo'],
      aired: 'Deonna Purrazzo: inaugural champion, beat Billie Starkz in the tournament final at Final Battle (live, Dec 5, 2025); retained vs Emi Sakura at Final Battle (live PPV, Dec 4, 2026).', pixel: photoFallback("W. PURE", '#26282c', 'silver') },
  ],
  // champions missing from the roster page (CMLL / AEW-shared talent); no billed height/weight used
  extraRoster: [
    { name: 'Místico', gender: 'm', finisher: 'La Mística (armbar)', signature: 'rana, moonsault', styleHint: 'lucha', team: 'El Sky Team' },
    { name: 'Máscara Dorada', gender: 'm', finisher: 'shooting star press', signature: 'rana', styleHint: 'lucha', team: 'El Sky Team' },
    { name: 'Jay Lethal', gender: 'm', finisher: 'Lethal Injection (cutter)', signature: 'figure-four leg lock, elbow', team: 'The Lethal Twist' },
    { name: 'Blake Christian', gender: 'm', finisher: '450 splash', signature: 'springboard', team: 'The Lethal Twist' },
  ],
  // Jay Briscoe appears on the ROH roster grid as a tribute (he died in January 2023) — not a playable roster entry here
  drop: ['Jay Briscoe'],
  styles: { 'Místico': 'Luchador', 'Máscara Dorada': 'Luchador', 'Bandido': 'Luchador', 'Komander': 'Luchador', 'The Beast Mortos': 'Luchador', 'Serpentico': 'High-Flyer', 'Angelico': 'Luchador',
    'Lee Moriarty': 'Technician', 'Deonna Purrazzo': 'Technician', 'Marina Shafir': 'Shooter', 'Mark Davis': 'Powerhouse', 'Brian Cage': 'Powerhouse', 'Shane Taylor': 'Brawler', 'JD Drake': 'Brawler', 'Athena': 'Striker', 'Sammy Guevara': 'High-Flyer' },
  teams: [
    { name: 'El Sky Team', kind: 'tag', members: ['Místico', 'Máscara Dorada'] },
    { name: 'The Lethal Twist', kind: 'trios', members: ['Jay Lethal', 'Blake Christian', 'Lee Johnson'] },
    { name: 'Shane Taylor Promotions', kind: 'trios', members: ['Shane Taylor', 'Shawn Dean', 'Carlie Bravo'] },
    { name: 'The Infantry', kind: 'tag', members: ['Shawn Dean', 'Carlie Bravo'] },
    { name: 'MxM TV', kind: 'tag', members: ['Mansoor', 'Mason Madden'] },
    { name: 'The Von Erichs', kind: 'tag', members: ['Marshall Von Erich', 'Ross Von Erich'] },
    { name: 'Renegade Twins', kind: 'tag', members: ['Robyn Renegade', 'Charlette Renegade'] },
    { name: 'La Facción Ingobernable', kind: 'tag', members: ['Sammy Guevara', 'The Beast Mortos'] },
    { name: 'Don Callis Family', kind: 'stable', members: ['Mark Davis', 'Brian Cage'] },
    { name: 'Angelico & Serpentico', kind: 'tag', members: ['Angelico', 'Serpentico'] },
  ],
  fix,
  masked: {
    'Místico': { c1: '#eef0f4', c2: '#c9a64a', c3: '#1f48c8' },
    'Máscara Dorada': { c1: '#d4a830', c2: '#f2f2f2', c3: '#1a1a1a' },
    'Bandido': { c1: '#1a1a1e', c2: '#c8ced6', c3: RED },
    'Komander': { c1: '#e8e8ee', c2: RED, c3: '#1f48c8' },
    'Serpentico': { c1: '#3a8a3a', c2: '#141414', c3: '#c4e07c' },
    'The Beast Mortos': { c1: '#141414', c2: '#c9a64a', c3: RED },
  },
  // heels/faces as presented on late-2026 ROH TV (inferred from the reports above: Don Callis Family, La Facción Ingobernable, Premier
  // Athletes, MxM TV, Athena and her "minion", Sparta AI); everyone else is a face by default
  heels: ['Mark Davis', 'Brian Cage', 'Athena', 'Billie Starkz', 'Deonna Purrazzo', 'Sammy Guevara', 'The Beast Mortos', 'Tony Nese', 'Mansoor', 'Mason Madden', 'Marina Shafir', 'Mike Bennett'],
};
P.sources = R => sourcesMd(P, R, '\nChampions as aired on TV (2026-12-28): ' + P.titles.map(t => `${t.name}: ${t.holders.join(' & ')}`).join('; ') + '.\n\n' +
  'Taped but not aired: the Dec 13, 2026 Jacksonville ROH TV taping had no title changes (every champion retained), so nothing is held back.\n\n' +
  '**Owner files (2026-12-29):** ROH logo — the promotion\'s own mark, used on the owner\'s decision: `logo.png` is the supplied mark with its black words turned white so it reads on the game\'s dark menus; `logo-skirt.png` and `logo-mat.png` are the mark as printed on the black ROH ring (white RING OF HONOR, red-outlined ROH — outline thickened on the skirt version so it reads at in-game size; `logo-mat.png` adds the WRESTLING line seen on the canvas, lettering approximated). No ROH TV show logo yet — the company logo stands in. Two photos of the real ROH ring: the preset ring follows them (black canvas with a red border stripe and the logo, black skirts with red corner panels and the logo, red ropes, black pads/posts, black padded barricades with the logo). One photo per belt cut out into `belts/*.webp` (the World Tag and Pure belts were cut out of one shared photo; the Women\'s TV photo had a logo graphic over one corner, restored from the mirrored other side). The photos themselves are not in this repo. artFlag: World = replica (maker watermark), Six-Man and Women\'s World = look like renders.\n\n' +
  'The roster photos sit on a red backdrop, so sampled red tops/hair were discarded (palette gear, listed hair colours). Jay Briscoe appears on the roster grid as a tribute and is not included. Místico, Máscara Dorada, Jay Lethal and Blake Christian are added as champions missing from the roster page (no billed height/weight). Heel/face alignment is inferred from late-2026 TV reports; finishers are from those reports and common knowledge (game movesets only).\n');
export default P;
