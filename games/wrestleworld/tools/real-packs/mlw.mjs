// Major League Wrestling — pack definition (Phase 4, pack 2/6). Champions = what has AIRED on TV as of 2026-12-28:
// Fusion is still airing the Sept 12 Charleston taping, so Matt Riddle's National Openweight win (taped Nov 8, Cicero) and LaBron Kozone's
// Southern Crown win (taped Oct 3, Atlanta) are NOT applied. No owner belt photos or logo files for MLW yet: every belt is the generic
// pixel placeholder, no logo.png ships (logoPending), and the preset ring uses text instead of logos.
import { placeholderBelt, sourcesMd } from './_common.mjs';
const RED = '#d71920', BLK = '#121214';
const P = {
  name: 'Major League Wrestling', short: 'MLW', asOf: '2026-12-28', colors: { primary: RED, secondary: '#f2f2f2' }, palette: [RED, '#f2f2f2', '#111111', '#2a2a30', '#c9a64a'],
  logo: null, logoPending: true,
  shows: [{ name: 'MLW Fusion' }],
  events: ['MLW Fusion', 'Saturday Night SuperFight', 'Battle Riot', 'Fightland', 'Lucha de los Muertos'],
  sourceLinks: ['Champions: https://en.wikipedia.org/wiki/List_of_current_champions_in_Major_League_Wrestling (as of 2026-12-23; accessed 2026-12-29) + mlw.com roster champions bar https://mlw.com/roster/ (accessed 2026-12-29)',
    'Aired vs taped: https://prowrestling.net/site/2026/12/18/mlw-fusion-results-12-17-vetters-review-of-shotzi-blackheart-vs-masha-for-the-mlw-featherweight-championship-the-good-brothers-vs-glasgow-boys-on-top-for-the-mlw-tag-team-titles (Fusion 226, streamed Dec 17, taped Sept 12; accessed 2026-12-29)',
    'https://prowrestling.net/site/2026/12/10/mlw-fusion-results-12-10-vetters-review-of-josh-bishop-vs-donovan-dijak-for-the-mlw-championship-joe-coffey-vs-cj-gallows-for-the-mlw-southern-crown-championship (Fusion 225, streamed Dec 10; accessed 2026-12-29)',
    'https://mlw.com/2026/12/03/mlw-fusion-recap-austin-aries-claims-opera-cup-immortality (Opera Cup final aired Dec 3; accessed 2026-12-29)',
    'https://wrestlingnews.com/story/mlw-fusion-taping-results-nov-8-riddle-beats-aries-for-national-title/ (Riddle title win taped Nov 8, not aired; accessed 2026-12-29)',
    'https://www.fightful.com/wrestling-news/mlw-fusion-results-11-26-thanksgiving-special (Joe Coffey wins the Southern Crown on air, Nov 26; accessed 2026-12-29)'],
  // preset ring: original approximation in MLW colours (no owner ring photo or logo file yet) — black skirt + red trim, white canvas, red/white/black ropes
  arenas: [{ id: 'mlw-fusion', name: 'MLW Fusion ring', sides: 4, mat: '#ecebe6', matLogo: '', matText: 'MLW', matTextColor: '#cfcac0', ropes: [RED, '#f2f2f2', '#18181a'], tapes: ['#18181a', '#18181a', '#18181a'], ropeType: 'padded',
    posts: '#1a1a1c', postAccent: RED, pads: [BLK, BLK, BLK], padLogo: '', apron: BLK, apronText: 'MAJOR LEAGUE WRESTLING', apronTextColor: '#f2f2f2', apronLogo: '', apronSides: null, floor: '#18181e', mats: '#121216',
    barricade: '#121214', barricadeTop: RED, barricadeStyle: 'padded', barricadeLogo: '', barricadeText: 'MLW', crowd: 0.8, crowdColors: [RED, '#e8e8e8', '#202838', '#3a3a48', '#111111'], stage: '#0e0e12', stageAccent: RED, stageLogo: '', stageText: 'MLW FUSION',
    light: 0.8, lightColor: '#fff0d8', venue: 'arena', timeOfDay: 'night', houseLights: 0.1 }],
  titles: [
    { id: 'mlw-world-heavyweight', name: 'MLW World Heavyweight Championship', short: 'World', holders: ['Josh Bishop'], placeholder: true,
      aired: 'Josh Bishop (on air): beat Killer Kross at Saturday Night SuperFight (live, Nov 7, 2026); retained vs Donovan Dijak by DQ on Fusion (streamed Dec 10).', pixel: placeholderBelt('WORLD', '#1a1a1e', 'gold') },
    { id: 'mlw-national-openweight', name: 'MLW National Openweight Championship', short: 'National', holders: ['Austin Aries'], placeholder: true,
      aired: 'Austin Aries (on air; mlw.com champions bar; billed as champion in the Opera Cup final that streamed Dec 3). Matt Riddle beat him at the Nov 8 Cicero taping — not aired yet; not applied.', pixel: placeholderBelt('NATIONAL', '#2a2a30', 'silver') },
    { id: 'mlw-world-middleweight', name: 'MLW World Middleweight Championship', short: 'Middleweight', holders: ['Templario'], placeholder: true,
      aired: 'Templario (2nd reign): beat Kushida on CMLL Viernes Espectacular, May 1, 2026 (aired live); mlw.com champions bar agrees.', pixel: placeholderBelt('MIDDLE', '#1e2430', 'silver') },
    { id: 'mlw-southern-crown', name: 'MLW Southern Crown Championship', short: 'Southern Crown', holders: ['Joe Coffey'], placeholder: true,
      aired: 'Joe Coffey (on air): beat Trevor Lee on Fusion (aired Nov 26); retained vs CJ Gallows (streamed Dec 10). LaBron Kozone beat him at the Oct 3 Atlanta taping — not aired yet; not applied.', pixel: placeholderBelt('S. CROWN', '#2a1e14', 'gold') },
    { id: 'mlw-world-tag', name: 'MLW World Tag Team Championship', short: 'World Tag', teamSize: 2, holders: ['Doc Gallows', 'Karl Anderson'], placeholder: true,
      aired: 'The Good Brothers (on air): won in a Tennessee Tornado match (aired Aug 15); retained vs Glasgow Boys on Top (streamed Dec 17).', pixel: placeholderBelt('WORLD TAG', '#1a1a1e', 'gold', 2) },
    { id: 'mlw-womens-featherweight', name: "MLW World Women's Featherweight Championship", short: 'Featherweight', women: true, holders: ['Masha'], placeholder: true,
      aired: 'Masha (on air): beat Shotzi Blackheart on Fusion (streamed Dec 17, 2026; taped Sept 12).', pixel: placeholderBelt('FEATHER', '#2a1a24', 'silver') },
  ],
  trophies: [{ id: 'mlw-opera-cup', name: 'Opera Cup', style: 'loving', metal: 'gold', ribbon: RED, desc: "MLW's annual tournament cup. 2026 winner (aired Dec 3, 2026): Austin Aries.",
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
  '**Pending owner files:** no MLW belt photos and no MLW logo / show logo files yet — every MLW belt is the generic pixel placeholder (`placeholder: true`), no `logo.png` ships, and the preset ring is an original approximation using text instead of logos. Teams/factions and heel/face turns are from Fusion reports above; finishers are from those reports and common knowledge (game movesets only).\n');
export default P;
