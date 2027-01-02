// WWE Pack — DLC (owner, Chase 2027-01-02: the base game stays the six promotions; WWE content ships ONLY as this separate DLC pack,
// his own decision). Working name 'WWE Pack' (WWE_NAME in src/data/dlc.js); price TBD by the owner: unpriced, not on sale,
// hidden from players until owned (owner test code only, kept outside the repo). Internal id 'wwe'.
// Piece 1: the RAW (2026) ring + set. Piece 2: the SmackDown (2026) ring + set.
// Ring art (ring/*.png) is self-drawn vector art made by tools/real-packs/wwe-art.mjs, matched by eye to the owner's photos
// (Hark workspace sources/wwe-raw-2026-ring, never committed) — no WWE asset files are used.
const RAW = 'data/packs/wwe/ring/raw-logo.png', RAWMAT = 'data/packs/wwe/ring/raw-logo-mat.png', WR = 'data/packs/wwe/ring/wwe-raw.png', WW = 'data/packs/wwe/ring/wwe-white.png';
const SD = 'data/packs/wwe/ring/smackdown-logo.png', SDMAT = 'data/packs/wwe/ring/smackdown-mat.png', WSD = 'data/packs/wwe/ring/wwe-sd.png';
const K = '#101012';

const P = {
  dlcPack: true, hidden: true, name: 'WWE Pack', short: 'WWE Pack', asOf: '2027-01-02', paid: true,
  colors: { primary: '#d4102a', secondary: '#101012' }, logo: null, logoPending: true,
  arenas: [{ id: 'wwe-raw-2026', name: 'WWE RAW (2026)', sides: 4,
    // owner photos IMG_2124-2127 + RAW-on-Netflix coverage (wrestling-online.com 2025-01-07: black mat, white ropes; wrestleview.com
    // 2025-01-06: LED ring posts + LED apron): black canvas with the RAW logo in the middle (the real canvas carries sponsor logos — left
    // off), white taped ropes, round dark-steel posts with black rounded turnbuckle pads carrying the company mark, black skirts printed
    // with big RAW logos between marks on two sides and LED skirt panels on the other two, LED post columns, a full LED barricade ring,
    // steel steps, red/white stage light
    mat: '#141416', matLogo: RAWMAT, matLogoSize: 1.25, matText: '', matWeave: true, matWear: 0.2,
    ropes: ['#f2f2f2', '#f2f2f2', '#f2f2f2'], tapes: ['#e6e6e6', '#e6e6e6', '#e6e6e6'], ropeType: 'taped',
    posts: '#3a3c42', postAccent: '', postLogo: '', postStyle: 'round', pads: [K, K, K], padLogo: WW, padStyle: 'felt', ringHeight: 'tall',
    apron: '#0c0c0e', apronFx: null, apronText: '', apronLogo: RAW, apronLogoSide: WR, apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#1c1c22', mats: '#121216',
    barricade: '#0a0a0c', barricadeTop: '#2a2a30', barricadeStyle: 'padded', barricadeLogo: '', barricadeText: '',
    crowd: 0.95, crowdRows: 14, crowdColors: ['#141418', '#e8e8ec', '#b81828', '#2a2a34', '#3a4a8a', '#e0b080', '#101014'],
    stage: '#08080a', stageAccent: '#e3122c', stageLogo: RAW, towerLogo: RAW, stageText: '', deskLogo: WR, stepsLogo: WR,
    light: 0.9, lightColor: '#ffe6e6', venue: 'arena', timeOfDay: 'night', houseLights: 0.15, wash: '', haze: 0 /* no haze: the haze pass costs ~8 ms/frame in software GL; the LEDs + bake light carry the mood */,
    led: { apronSide: 2, posts: true, barricade: true, tron: true, ribbon: true, logo: RAW, mark: WR, markColumn: WW, word: 'RAW',
      colors: { bg: '#060608', main: '#e3122c', hi: '#ffffff', dim: '#3c0610' } } },
  { id: 'wwe-smackdown-2026', name: 'WWE SmackDown (2026)', sides: 4,
    // owner photos IMG_2128-2132 + coverage (fightful.com 2025-01-04: SmackDown's own blue canvas, white ropes; logo since Sept 2024):
    // bright blue canvas with a big white SmackDown print (the real canvas carries a sponsor logo in the middle — left off), white taped
    // ropes, round silver posts, black rounded turnbuckle pads with the company mark, royal-blue skirts with big SmackDown logos between
    // marks (printed on two sides, LED on the other two), blue LED post columns reading SMACKDOWN, black barricades with a blue LED
    // ribbon all round, blue-cyan stage light, SMACKDOWN ribbon boards
    mat: '#3a7ee2', matLogo: SDMAT, matLogoSize: 1.35, matText: '', matWeave: true, matWear: 0.2,
    ropes: ['#f2f2f2', '#f2f2f2', '#f2f2f2'], tapes: ['#e6e6e6', '#e6e6e6', '#e6e6e6'], ropeType: 'taped',
    posts: '#b9bec8', postAccent: '', postLogo: '', postStyle: 'round', pads: [K, K, K], padLogo: WW, padStyle: 'felt', ringHeight: 'tall',
    apron: '#1a46c0', apronFx: null, apronText: '', apronLogo: SD, apronLogoSide: WW, apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#1c1e26', mats: '#12141a',
    barricade: '#0a0a0e', barricadeTop: '#2a2e3a', barricadeStyle: 'padded', barricadeLogo: '', barricadeText: '',
    crowd: 0.95, crowdRows: 14, crowdColors: ['#141418', '#e8e8ec', '#1f4fc8', '#2a2a34', '#3a6ad8', '#e0b080', '#101014'],
    stage: '#06080e', stageAccent: '#2a8cff', stageLogo: SD, towerLogo: SD, stageText: '', deskLogo: WSD, stepsLogo: WSD,
    light: 0.9, lightColor: '#d8ecff', venue: 'arena', timeOfDay: 'night', houseLights: 0.15, wash: '', haze: 0,
    led: { apronSide: 2, posts: true, barricade: true, tron: true, ribbon: true, logo: SD, mark: WSD, markColumn: WW, word: 'SMACKDOWN',
      colors: { bg: '#04060c', main: '#2a6ee8', hi: '#ffffff', dim: '#0a1c48' } } }],
  wrestlers: [],
  sources: () => `# WWE Pack — sources (DLC; owner decision 2027-01-02)

The base game's six promotions stay WWE-free; WWE content exists only in this separate DLC pack, on the owner's own decision (Jan 2, 2027).

## WWE RAW (2026) ring + set
- Owner reference photos (Hark workspace sources/wwe-raw-2026-ring/IMG_2124-2127; not committed): arena overhead (black RAW/WWE skirts,
  red LED post columns, white ropes, black turnbuckles, LED barricade), ring from the hard-cam side, the 2026 RAW logo.
- RAW moved to Netflix on Jan 6, 2025: black canvas with white ropes (https://www.wrestling-online.com/wwe/raw-ring-mat-now-sporting-sponsors-in-one-of-several-changes),
  LED ring post + LED apron (https://www.wrestleview.com/wwe-raw-results/338179-live-wwe-raw-results-january-6-2025-inglewood). Accessed 2027-01-02.
- The real canvas carries sponsor logos (Fortnite, Netflix, Snickers, Cricket, Real American Beer, Riyadh Season); the game canvas shows only the RAW logo.
## WWE SmackDown (2026) ring + set
- Owner reference photos (sources/wwe-smackdown-2026-ring/IMG_2128-2132; not committed): the 2024-26 SmackDown logo, hard-cam wide shot (blue canvas,
  blue skirts with SmackDown + marks, blue LED post column, LED barricade, SMACKDOWN ribbon boards), in-ring shots (silver posts, black pads with the mark).
- Blue SmackDown-only canvas, white ropes (https://www.fightful.com/wrestling/wwe-smackdown-debuts-new-ring-canvas, 2025-01-04); logo in use since
  Sept 2024 (https://en.wikipedia.org/wiki/WWE_SmackDown). Accessed 2027-01-02. The real canvas's centre sponsor logo is left off.
- ring/raw-logo.png, raw-logo-mat.png, wwe-raw.png, wwe-white.png, wwe-sd.png, smackdown-logo.png, smackdown-mat.png: drawn from scratch as vector shapes by tools/real-packs/wwe-art.mjs
  (block letters/polygons matched by eye to the reference photos). No WWE image files are used.
`
};
export default P;
