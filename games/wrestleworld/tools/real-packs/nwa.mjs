// National Wrestling Alliance — pack definition (Phase 4, pack 3/6). Champions = what has AIRED on Powerrr as of 2026-12-28: every current
// reign below won on a taped show that has since aired (air dates in each title's `aired` note); no taped-but-unaired change was found.
// No owner belt photos or logo files for NWA yet: every belt is the generic pixel placeholder, no logo.png ships (logoPending), and the
// preset ring uses text instead of logos.
import { placeholderBelt, sourcesMd } from './_common.mjs';
const RED = '#c8102e', NAVY = '#1a2a5a', BLK = '#111114';
const W = 'https://en.wikipedia.org/wiki/List_of_current_champions_in_the_National_Wrestling_Alliance';
const P = {
  name: 'National Wrestling Alliance', short: 'NWA', asOf: '2026-12-28', colors: { primary: RED, secondary: '#f2f2f2' }, palette: [RED, '#f2f2f2', NAVY, '#111111', '#c9a64a'],
  logo: null, logoPending: true,
  shows: [{ name: 'NWA Powerrr' }],
  events: ['NWA Powerrr', 'NWA Anniversary Show', 'Crockett Cup', 'Hard Times', 'Samhain'],
  sourceLinks: [`Champions (correct as of 2026-12-28, with tape-delay air dates): ${W} (accessed 2026-12-29)`,
    'Roster teams/factions: https://www.nationalwrestlingalliance.com/roster-main (accessed 2026-12-28)',
    'Women\'s tag title change aired Nov 5: https://www.nationalwrestlingalliance.com/post/nwa-powerrr-november-5th-recap-no-dq-chaos-between-the-slimeballz-and-bft-la-princesa-defends-the (accessed 2026-12-29)',
    'Junior Heavyweight title aired Aug 29: https://www.nationalwrestlingalliance.com/post/copy-of-nwa-powerrr-august-29th-recap-nwa-78-is-officially-underway-in-philly-contract-s-signed-t (accessed 2026-12-29)'],
  // preset ring: original approximation of the Powerrr studio ring in NWA colours (no owner ring photo or logo file yet)
  arenas: [{ id: 'nwa-powerrr', name: 'NWA Powerrr studio ring', sides: 4, mat: '#ecebe6', matLogo: '', matText: 'NWA', matTextColor: '#cfcac0', ropes: [RED, '#f2f2f2', '#1f3c9a'], tapes: ['#f2f2f2', '#f2f2f2', '#f2f2f2'], ropeType: 'twisted',
    posts: '#1a1a1c', postAccent: RED, pads: [RED, '#f2f2f2', '#1f3c9a'], padLogo: '', apron: BLK, apronText: 'NWA POWERRR', apronTextColor: '#f2f2f2', apronLogo: '', apronSides: null, floor: '#141418', mats: '#121216',
    barricade: '#121214', barricadeTop: RED, barricadeStyle: 'padded', barricadeLogo: '', barricadeText: 'NWA', crowd: 0.55, crowdRows: 3, crowdColors: [RED, '#e8e8e8', NAVY, '#3a3a48', '#111111'], stage: '#0e0e12', stageAccent: RED, stageLogo: '', stageText: 'POWERRR',
    light: 0.8, lightColor: '#fff0d8', venue: 'soundstage', timeOfDay: 'night', houseLights: 0.15 }],
  titles: [
    { id: 'nwa-worlds-heavyweight', name: "NWA World's Heavyweight Championship", short: "World's", holders: ['Silas Mason'], placeholder: true,
      aired: 'Silas Mason: beat Thom Latimer at NWA 77 (Aug 16, 2025); aired Nov 18, 2025 (Powerrr special).', pixel: placeholderBelt("WORLD'S", '#1a1a1e', 'gold') },
    { id: 'nwa-national', name: 'NWA National Heavyweight Championship', short: 'National', holders: ['Bryan Idol'], placeholder: true,
      aired: 'Bryan Idol: beat Mike Mondo at Hard Times 6 (Jun 6, 2026); aired Aug 15, 2026.', pixel: placeholderBelt('NATIONAL', '#2a2a30', 'gold') },
    { id: 'nwa-world-tv', name: 'NWA World Television Championship', short: 'TV', holders: ['Heath'], placeholder: true,
      aired: 'Heath: beat Mzry at Samhain: Part IV (Sep 28, 2026); aired Dec 5, 2026.', pixel: placeholderBelt('TV', '#1e2430', 'silver') },
    { id: 'nwa-mid-america', name: 'NWA Mid-America Heavyweight Championship', short: 'Mid-America', holders: ['Kerry Morton'], placeholder: true,
      aired: 'Kerry Morton: beat Jeremiah Plunkett in Bristol, TN (Sep 18, 2026); highlights aired on Powerrr Dec 4, 2026.', pixel: placeholderBelt('MID-AMER', '#2a1e14', 'gold') },
    { id: 'nwa-world-junior', name: 'NWA World Junior Heavyweight Championship', short: 'Junior', holders: ['Hayden Backlund'], placeholder: true,
      aired: 'Hayden Backlund: won the vacant title in a four-way at NWA 78 (Jul 25, 2026); aired Aug 29, 2026.', pixel: placeholderBelt('JUNIOR', '#1a1a1e', 'silver') },
    { id: 'nwa-world-tag', name: 'NWA World Tag Team Championship', short: 'World Tag', teamSize: 2, holders: ['AJ Cazana', 'KC Cazana'], placeholder: true,
      aired: 'The Country Gentlemen: beat The Immortals on Powerrr (Apr 25, 2026); aired May 30, 2026.', pixel: placeholderBelt('WORLD TAG', '#1a1a1e', 'gold', 2) },
    { id: 'nwa-us-tag', name: 'NWA United States Tag Team Championship', short: 'US Tag', teamSize: 2, holders: ['Jack Vaughn', 'Dalton McKenzie'], placeholder: true,
      aired: 'The Hardway: beat The Slimeballz at Hard Times 6 (Jun 6, 2026); aired Aug 1, 2026.', pixel: placeholderBelt('US TAG', '#1a2a5a', 'silver', 2) },
    { id: 'nwa-womens-world', name: "NWA World Women's Championship", short: "Women's", women: true, holders: ['Tiffany Nieves'], placeholder: true,
      aired: 'Tiffany Nieves: cashed in to beat Natalia Markova at the Crockett Cup (Apr 4, 2026); aired May 16, 2026.', pixel: placeholderBelt("WOMEN'S", '#2a1a24', 'gold') },
    { id: 'nwa-womens-tv', name: "NWA World Women's Television Championship", short: "Women's TV", women: true, holders: ['Sirena Veil'], placeholder: true,
      aired: 'Sirena Veil: beat Gisele Shaw at NWA 78 (Jul 25, 2026); aired Sep 12, 2026.', pixel: placeholderBelt("W. TV", '#2a1a2a', 'silver') },
    { id: 'nwa-womens-tag', name: "NWA World Women's Tag Team Championship", short: "Women's Tag", women: true, teamSize: 2, holders: ['Liviyah', 'Mackenzie Morgan'], placeholder: true,
      aired: 'Liviyah & Mackenzie Morgan: beat Pretty Empowered 2–0 on Powerrr (Aug 22, 2026); aired Nov 5, 2026.', pixel: placeholderBelt("W. TAG", '#2a1a24', 'silver', 2) },
  ],
  teams: [{ name: 'Pretty Empowered', kind: 'tag', members: ['Kenzie Paige', 'Kylie Paige'] }],
  heels: ['Kenzie Paige', 'Kylie Paige', 'Natalia Markova', 'Sage Chantz', 'Tommy Rant'],
};
P.sources = R => sourcesMd(P, R, '\nChampions as aired on TV (2026-12-28): ' + P.titles.map(t => `${t.name}: ${t.holders.join(' & ')}`).join('; ') + '.\n\n' +
  'Taped but not aired: none found — every current reign above has aired (air dates in each title\'s `aired` note).\n\n' +
  '**Pending owner files:** no NWA belt photos and no NWA logo / Powerrr show logo files yet — every NWA belt is the generic pixel placeholder (`placeholder: true`), no `logo.png` ships, and the preset ring is an original approximation using text instead of logos. The roster page gives few billed heights/weights and no finishers, so most movesets are the generic style templates.\n');
export default P;
