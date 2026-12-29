// National Wrestling Alliance — pack definition (Phase 4, pack 3/6). Champions = what has AIRED on Powerrr as of 2026-12-28: every current
// reign below won on a taped show that has since aired (air dates in each title's `aired` note); no taped-but-unaired change was found.
// Owner files (2026-12-29): NWA logo (logo.png), NWA Powerrr show logo (shows/nwa-powerrr.png) and a photo of every belt, cut out into
// data/packs/nwa/belts/ (photos not committed). artFlag = the photo is of a replica (maker's watermark) or looks like a render.
import { photoFallback, sourcesMd } from './_common.mjs';
const RED = '#c8102e', NAVY = '#1a2a5a', BLK = '#111114';
const L = 'data/packs/nwa/logo.png', POWERRR = 'data/packs/nwa/shows/nwa-powerrr.png';
const REPLICA = 'photo of a replica belt (maker watermark in the photo)';
const W = 'https://en.wikipedia.org/wiki/List_of_current_champions_in_the_National_Wrestling_Alliance';
const P = {
  name: 'National Wrestling Alliance', short: 'NWA', asOf: '2026-12-28', colors: { primary: RED, secondary: '#f2f2f2' }, palette: [RED, '#f2f2f2', NAVY, '#111111', '#c9a64a'],
  shows: [{ name: 'NWA Powerrr', logo: POWERRR }],
  events: ['NWA Powerrr', 'NWA Anniversary Show', 'Crockett Cup', 'Hard Times', 'Samhain'],
  sourceLinks: [`Champions (correct as of 2026-12-28, with tape-delay air dates): ${W} (accessed 2026-12-29)`,
    'Roster teams/factions: https://www.nationalwrestlingalliance.com/roster-main (accessed 2026-12-28)',
    'Women\'s tag title change aired Nov 5: https://www.nationalwrestlingalliance.com/post/nwa-powerrr-november-5th-recap-no-dq-chaos-between-the-slimeballz-and-bft-la-princesa-defends-the (accessed 2026-12-29)',
    'Junior Heavyweight title aired Aug 29: https://www.nationalwrestlingalliance.com/post/copy-of-nwa-powerrr-august-29th-recap-nwa-78-is-officially-underway-in-philly-contract-s-signed-t (accessed 2026-12-29)'],
  // preset ring from the owner's NWA ring photo (ballroom TV taping): plain blue canvas, red skirt with big white NWA letters + white trim line,
  // red / white / blue classic ropes, white square posts with blue rounded turnbuckle pads, steel guard rails, wooden ballroom floor; Powerrr logo on the big screen
  arenas: [{ id: 'nwa-powerrr', name: 'NWA Powerrr studio ring', sides: 4, mat: '#4f86d8', matLogo: '', matLogoSize: 1.0, matText: '', matWear: 0.35, ropes: [RED, '#f2f2f2', '#2a56c0'], tapes: ['#f2f2f2', '#f2f2f2', '#f2f2f2'], ropeType: 'twisted',
    posts: '#e8e8ea', postAccent: '', postLogo: '', pads: ['#2a62d0', '#2a62d0', '#2a62d0'], padLogo: '', postStyle: 'square', padStyle: 'felt', ringHeight: 'tall', apron: '#c41e2a', apronText: 'N W A', apronTextColor: '#f4f4f4', apronLogo: '', apronTrim: ['#c41e2a', '#f4f4f4'], apronSides: null, floor: '#6a4628', mats: '#2a2a30',
    barricade: '#8a9098', barricadeTop: '#c9ccd4', barricadeStyle: 'steel', barricadeLogo: '', barricadeText: '', crowd: 0.7, crowdRows: 4, crowdColors: [RED, '#e8e8e8', NAVY, '#3a3a48', '#111111', '#6a5a4a'], stage: '#0e0e12', stageAccent: RED, stageLogo: POWERRR, stageText: 'NWA',
    light: 0.8, lightColor: '#fff0d8', venue: 'soundstage', timeOfDay: 'night', houseLights: 0.15 }],
  titles: [
    { id: 'nwa-worlds-heavyweight', name: "NWA World's Heavyweight Championship", short: "World's", holders: ['Silas Mason'],
      aired: 'Silas Mason: beat Thom Latimer at NWA 77 (Aug 16, 2025); aired Nov 18, 2025 (Powerrr special).', pixel: photoFallback("WORLD'S", '#1a1a1e', 'gold') },
    { id: 'nwa-national', name: 'NWA National Heavyweight Championship', short: 'National', artFlag: REPLICA, holders: ['Bryan Idol'],
      aired: 'Bryan Idol: beat Mike Mondo at Hard Times 6 (Jun 6, 2026); aired Aug 15, 2026.', pixel: photoFallback('NATIONAL', '#2a2a30', 'gold') },
    { id: 'nwa-world-tv', name: 'NWA World Television Championship', short: 'TV', holders: ['Heath'],
      aired: 'Heath: beat Mzry at Samhain: Part IV (Sep 28, 2026); aired Dec 5, 2026.', pixel: photoFallback('TV', '#1e2430', 'silver') },
    { id: 'nwa-mid-america', name: 'NWA Mid-America Heavyweight Championship', short: 'Mid-America', artFlag: 'photo looks like a replica / render', holders: ['Kerry Morton'],
      aired: 'Kerry Morton: beat Jeremiah Plunkett in Bristol, TN (Sep 18, 2026); highlights aired on Powerrr Dec 4, 2026.', pixel: photoFallback('MID-AMER', '#2a1e14', 'gold') },
    { id: 'nwa-world-junior', name: 'NWA World Junior Heavyweight Championship', short: 'Junior', holders: ['Hayden Backlund'],
      aired: 'Hayden Backlund: won the vacant title in a four-way at NWA 78 (Jul 25, 2026); aired Aug 29, 2026.', pixel: photoFallback('JUNIOR', '#1a1a1e', 'silver') },
    { id: 'nwa-world-tag', name: 'NWA World Tag Team Championship', short: 'World Tag', teamSize: 2, artFlag: REPLICA, holders: ['AJ Cazana', 'KC Cazana'],
      aired: 'The Country Gentlemen: beat The Immortals on Powerrr (Apr 25, 2026); aired May 30, 2026.', pixel: photoFallback('WORLD TAG', '#1a1a1e', 'gold', 2) },
    { id: 'nwa-us-tag', name: 'NWA United States Tag Team Championship', short: 'US Tag', teamSize: 2, artFlag: REPLICA, holders: ['Jack Vaughn', 'Dalton McKenzie'],
      aired: 'The Hardway: beat The Slimeballz at Hard Times 6 (Jun 6, 2026); aired Aug 1, 2026.', pixel: photoFallback('US TAG', '#1a2a5a', 'silver', 2) },
    { id: 'nwa-womens-world', name: "NWA World Women's Championship", short: "Women's", women: true, artFlag: REPLICA, holders: ['Tiffany Nieves'],
      aired: 'Tiffany Nieves: cashed in to beat Natalia Markova at the Crockett Cup (Apr 4, 2026); aired May 16, 2026.', pixel: photoFallback("WOMEN'S", '#2a1a24', 'gold') },
    { id: 'nwa-womens-tv', name: "NWA World Women's Television Championship", short: "Women's TV", women: true, holders: ['Sirena Veil'],
      aired: 'Sirena Veil: beat Gisele Shaw at NWA 78 (Jul 25, 2026); aired Sep 12, 2026.', pixel: photoFallback("W. TV", '#2a1a2a', 'silver') },
    { id: 'nwa-womens-tag', photoNote: 'close-up photo: centre plate with the inner strap (strap ends out of frame)', photoPlate: 0.75, name: "NWA World Women's Tag Team Championship", short: "Women's Tag", women: true, teamSize: 2, artFlag: REPLICA, holders: ['Liviyah', 'Mackenzie Morgan'],
      aired: 'Liviyah & Mackenzie Morgan: beat Pretty Empowered 2–0 on Powerrr (Aug 22, 2026); aired Nov 5, 2026.', pixel: photoFallback("W. TAG", '#2a1a24', 'silver', 2) },
  ],
  teams: [{ name: 'Pretty Empowered', kind: 'tag', members: ['Kenzie Paige', 'Kylie Paige'] }],
  heels: ['Kenzie Paige', 'Kylie Paige', 'Natalia Markova', 'Sage Chantz', 'Tommy Rant'],
};
P.sources = R => sourcesMd(P, R, '\nChampions as aired on TV (2026-12-28): ' + P.titles.map(t => `${t.name}: ${t.holders.join(' & ')}`).join('; ') + '.\n\n' +
  'Taped but not aired: none found — every current reign above has aired (air dates in each title\'s `aired` note).\n\n' +
  '**Owner files (2026-12-29):** NWA logo (`logo.png`) and NWA Powerrr show logo (`shows/nwa-powerrr.png`) — the promotion\'s own marks, used on the owner\'s decision — and one photo per belt, cut out (background removed, cropped, straightened) into `belts/*.webp`; the photos themselves are not in this repo. Belts marked artFlag are photos of replicas (maker watermark) or look like renders. The preset ring is an original approximation of the Powerrr studio ring carrying those logos (no ring photo). The roster page gives few billed heights/weights and no finishers, so most movesets are the generic style templates.\n');
export default P;
