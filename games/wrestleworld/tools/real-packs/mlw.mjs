// Major League Wrestling — pack definition (Phase 4, pack 2/6). Champions = what has AIRED on TV as of 2026-12-28:
// Fusion is still airing the Sept 12 Charleston taping, so Matt Riddle's National Openweight win (taped Nov 8, Cicero) and LaBron Kozone's
// Southern Crown win (taped Oct 3, Atlanta) are NOT applied. Owner files (2026-12-29): MLW logo (logo.png), MLW Fusion show logo
// (shows/mlw-fusion.png), a photo of every belt (cut out into data/packs/mlw/belts/) and the Opera Cup (trophies/mlw-opera-cup.webp); photos not committed.
import { photoFallback, sourcesMd } from './_common.mjs';
const RED = '#d71920', BLK = '#121214';
const L = 'data/packs/mlw/logo.png', FUSION = 'data/packs/mlw/shows/mlw-fusion.png';
const VELVET = 'photo likely of a replica (maker-style velvet backdrop / display stands)';
const P = {
  name: 'Major League Wrestling', short: 'MLW', asOf: '2026-12-28', colors: { primary: RED, secondary: '#f2f2f2' }, palette: [RED, '#f2f2f2', '#111111', '#2a2a30', '#c9a64a'],
  shows: [{ name: 'MLW Fusion', logo: FUSION }],
  events: ['MLW Fusion', 'Saturday Night SuperFight', 'Battle Riot', 'Fightland', 'Lucha de los Muertos'],
  sourceLinks: ['Champions: https://en.wikipedia.org/wiki/List_of_current_champions_in_Major_League_Wrestling (as of 2026-12-23; accessed 2026-12-29) + mlw.com roster champions bar https://mlw.com/roster/ (accessed 2026-12-29)',
    'Aired vs taped: https://prowrestling.net/site/2026/12/18/mlw-fusion-results-12-17-vetters-review-of-shotzi-blackheart-vs-masha-for-the-mlw-featherweight-championship-the-good-brothers-vs-glasgow-boys-on-top-for-the-mlw-tag-team-titles (Fusion 226, streamed Dec 17, taped Sept 12; accessed 2026-12-29)',
    'https://prowrestling.net/site/2026/12/10/mlw-fusion-results-12-10-vetters-review-of-josh-bishop-vs-donovan-dijak-for-the-mlw-championship-joe-coffey-vs-cj-gallows-for-the-mlw-southern-crown-championship (Fusion 225, streamed Dec 10; accessed 2026-12-29)',
    'https://mlw.com/2026/12/03/mlw-fusion-recap-austin-aries-claims-opera-cup-immortality (Opera Cup final aired Dec 3; accessed 2026-12-29)',
    'https://wrestlingnews.com/story/mlw-fusion-taping-results-nov-8-riddle-beats-aries-for-national-title/ (Riddle title win taped Nov 8, not aired; accessed 2026-12-29)',
    'https://www.fightful.com/wrestling-news/mlw-fusion-results-11-26-thanksgiving-special (Joe Coffey wins the Southern Crown on air, Nov 26; accessed 2026-12-29)'],
  // preset ring from the owner's MLW Fusion ring photo: light-grey canvas with the MLW logo, black skirt with the MLW logo (white outline) + MAJOR LEAGUE WRESTLING,
  // thick black taped ropes, long black pads with the MLW logo (white outline), round galvanised steel posts with connector bars, red stage wash + haze
  arenas: [{ id: 'mlw-fusion', name: 'MLW Fusion ring', sides: 4, mat: '#d6d8dc', matLogo: L, matLogoSize: 1.0, matText: '', ropes: ['#17171a', '#17171a', '#17171a'], tapes: ['#2a2a2e', '#2a2a2e', '#2a2a2e'], ropeType: 'taped',
    posts: '#b4b8be', postAccent: '', postLogo: '', pads: [BLK, BLK, BLK], padLogo: L, padLogoOutline: '#f2f2f2', postStyle: 'round', padStyle: 'long', ringHeight: 'tall', apron: BLK, apronText: 'MAJOR|LEAGUE|WRESTLING', apronTextColor: '#f2f2f2', apronLogo: L, apronLogoOutline: '#f2f2f2', apronSides: null, floor: '#18181e', mats: '#121216',
    barricade: '#121214', barricadeTop: RED, barricadeStyle: 'padded', barricadeLogo: FUSION, barricadeText: '', crowd: 0.8, crowdColors: [RED, '#e8e8e8', '#202838', '#3a3a48', '#111111'], stage: '#0e0e12', stageAccent: RED, stageLogo: FUSION, stageText: 'MLW', wash: '#ff1e2e', haze: 0.18,
    light: 0.8, lightColor: '#fff0d8', venue: 'arena', timeOfDay: 'night', houseLights: 0.1 }],
  titles: [
    { id: 'mlw-world-heavyweight', name: 'MLW World Heavyweight Championship', short: 'World', artFlag: VELVET, holders: ['Josh Bishop'],
      aired: 'Josh Bishop (on air): beat Killer Kross at Saturday Night SuperFight (live, Nov 7, 2026); retained vs Donovan Dijak by DQ on Fusion (streamed Dec 10).', pixel: photoFallback('WORLD', '#1a1a1e', 'gold') },
    { id: 'mlw-national-openweight', name: 'MLW National Openweight Championship', short: 'National', holders: ['Austin Aries'],
      aired: 'Austin Aries (on air; mlw.com champions bar; billed as champion in the Opera Cup final that streamed Dec 3). Matt Riddle beat him at the Nov 8 Cicero taping — not aired yet; not applied.', pixel: photoFallback('NATIONAL', '#2a2a30', 'silver') },
    { id: 'mlw-world-middleweight', name: 'MLW World Middleweight Championship', short: 'Middleweight', holders: ['Templario'],
      aired: 'Templario (2nd reign): beat Kushida on CMLL Viernes Espectacular, May 1, 2026 (aired live); mlw.com champions bar agrees.', pixel: photoFallback('MIDDLE', '#1e2430', 'silver') },
    { id: 'mlw-southern-crown', name: 'MLW Southern Crown Championship', short: 'Southern Crown', holders: ['Joe Coffey'],
      aired: 'Joe Coffey (on air): beat Trevor Lee on Fusion (aired Nov 26); retained vs CJ Gallows (streamed Dec 10). LaBron Kozone beat him at the Oct 3 Atlanta taping — not aired yet; not applied.', pixel: photoFallback('S. CROWN', '#2a1e14', 'gold') },
    { id: 'mlw-world-tag', name: 'MLW World Tag Team Championship', short: 'World Tag', teamSize: 2, artFlag: VELVET, holders: ['Doc Gallows', 'Karl Anderson'],
      aired: 'The Good Brothers (on air): won in a Tennessee Tornado match (aired Aug 15); retained vs Glasgow Boys on Top (streamed Dec 17).', pixel: photoFallback('WORLD TAG', '#1a1a1e', 'gold', 2) },
    { id: 'mlw-womens-featherweight', name: "MLW Women's World Championship", short: "Women's World", note: "Renamed from the MLW World Women's Featherweight Championship on Fusion, Jun 6, 2026 (MLW: 'new MLW Women's World Champion'; Fightful). The id stays mlw-womens-featherweight so saves keep their lineage.", women: true, holders: ['Masha'],
      aired: 'Masha (on air): beat Shotzi Blackheart on Fusion (streamed Dec 17, 2026; taped Sept 12).', pixel: photoFallback('FEATHER', '#2a1a24', 'silver') },
  ],
  trophies: [{ id: 'mlw-opera-cup', name: 'Opera Cup', style: 'loving', metal: 'silver', image: 'data/packs/mlw/trophies/mlw-opera-cup.webp', artFlag: 'photo looks like a render',  ribbon: RED, desc: "MLW's annual tournament cup. 2026 winner (aired Dec 3, 2026): Austin Aries.",
    history: [{ holders: ['Austin Aries'], year: 2026, tournament: '2026 Opera Cup', method: 'def. Matt Riddle (final)', date: '2026-12-03' }] }],
  teams: [
    { name: 'The Good Brothers', kind: 'tag', members: ['Doc Gallows', 'Karl Anderson'] },
    { name: 'Glasgow Boys on Top', kind: 'trios', members: ['Joe Coffey', 'Mark Coffey', 'Wolfgang'] },
    { name: 'CONTRA Unit', kind: 'stable', members: ['Big Damo', 'Brick Savage', 'Ikuro Kwon', 'Okumura'] },
    { name: 'The Skyscrapers', kind: 'tag', members: ['Donovan Dijak', 'Josh Bishop'] },
  ],
  // finisher / signature text drives movesets (styleOf/movesOf). Only well-documented moves; the rest keep their style template.
  fix: {
    'Josh Bishop': { signature: 'Exit 187 powerbomb' },
    'Killer Kross': { finisher: 'Kross Jacket (arm-trap choke)', signature: 'Doomsday Saito (suplex)' },
    'Matt Riddle': { finisher: 'Bro to Sleep (knee)', signature: 'Bromission (triangle), German suplex' },
    'Karl Anderson': { finisher: 'Gun Stun (stunner)' },
    'Doc Gallows': { signature: 'big boot, chokeslam' },
    'Austin Aries': { finisher: 'Last Chancery (crossface)', signature: 'brainbuster, 450 splash' },
    'Masha': { finisher: 'package piledriver', signature: 'running penalty kick' },
    'Donovan Dijak': { signature: 'chokeslam, big boot' },
    'Místico': { finisher: 'La Mística (armbar)' },
    'Tessa Blanchard': { finisher: 'Buzzsaw DDT' },
    'Shotzi': { finisher: 'top-rope senton', signature: 'cannonball, missile dropkick' },
    'LaBron Kozone': { finisher: 'Ball Game' },
    'CJ Gallows': { finisher: 'Magic Killer (with Doc Gallows)' },
  },
  masked: {
    'Místico': { c1: '#e8e8ee', c2: '#1f48c8', c3: '#c9a64a' },
    'Templario': { c1: '#1a1a1e', c2: '#c9a64a', c3: '#d71920' },
    'Black Tiger': { c1: '#141414', c2: '#e2b84a', c3: '#e2b84a' },
    'Titán': { c1: '#f2f2f2', c2: '#d4a020', c3: '#1a1a1a' },
  },
  heels: ['Austin Aries', 'Donovan Dijak', 'Masha', 'Joe Coffey', 'Mark Coffey', 'Wolfgang', 'Big Damo', 'Brick Savage', 'Ikuro Kwon', 'Okumura', 'Último Guerrero'],
};
P.sources = R => sourcesMd(P, R, '\nChampions as aired on TV (2026-12-28): ' + P.titles.map(t => `${t.name}: ${t.holders.join(' & ')}`).join('; ') + '. Opera Cup 2026: Austin Aries.\n\n' +
  'Taped but not aired (not applied): MLW National Openweight — Matt Riddle (taped Nov 8, 2026, Cicero); MLW Southern Crown — LaBron Kozone (taped Oct 3, 2026, Atlanta).\n\n' +
  '**Owner files (2026-12-29):** MLW logo (`logo.png`, background cut out) and MLW Fusion show logo (`shows/mlw-fusion.png`) — the promotion\'s own marks, used on the owner\'s decision — one photo per belt cut out into `belts/*.webp`, and the Opera Cup cut out into `trophies/mlw-opera-cup.webp`; the photos themselves are not in this repo. The women\'s title is shown as the **MLW Women\'s World Championship** (renamed from World Women\'s Featherweight on Fusion, Jun 6, 2026: https://www.fightful.com/wrestling/shotzi-blackheart-wins-mlw-womens-world-title-on-mlw-fusion, accessed 2026-12-29; Wikipedia still uses the old name). The preset ring is an original approximation carrying those logos (no ring photo). Teams/factions and heel/face turns are from Fusion reports above; finishers are from those reports and common knowledge (game movesets only).\n');
export default P;
