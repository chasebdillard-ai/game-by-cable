// WWE Pack — DLC (owner, Chase 2027-01-02: the base game stays the six promotions; WWE content ships ONLY as this separate DLC pack,
// his own decision). Working name 'WWE Pack' (WWE_NAME in src/data/dlc.js); price TBD by the owner: unpriced, not on sale,
// hidden from players until owned (owner test code only, kept outside the repo). Internal id 'wwe'.
// Piece 1: the RAW (2026) ring + set. Piece 2 (next): SmackDown (2026).
// Ring art (ring/*.png) is self-drawn vector art made by tools/real-packs/wwe-art.mjs, matched by eye to the owner's photos
// (Hark workspace sources/wwe-raw-2026-ring, never committed) — no WWE asset files are used.
const RAW = 'data/packs/wwe/ring/raw-logo.png', RAWMAT = 'data/packs/wwe/ring/raw-logo-mat.png', WR = 'data/packs/wwe/ring/wwe-raw.png', WW = 'data/packs/wwe/ring/wwe-white.png';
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
    led: { apronSide: 2, posts: true, barricade: true, tron: true, ribbon: true, logo: RAW, mark: WR, word: 'RAW',
      colors: { bg: '#060608', main: '#e3122c', hi: '#ffffff', dim: '#3c0610' } } }],
  wrestlers: [],
  sources: () => `# WWE Pack — sources (DLC; owner decision 2027-01-02)

The base game's six promotions stay WWE-free; WWE content exists only in this separate DLC pack, on the owner's own decision (Jan 2, 2027).

## WWE RAW (2026) ring + set
- Owner reference photos (Hark workspace sources/wwe-raw-2026-ring/IMG_2124-2127; not committed): arena overhead (black RAW/WWE skirts,
  red LED post columns, white ropes, black turnbuckles, LED barricade), ring from the hard-cam side, the 2026 RAW logo.
- RAW moved to Netflix on Jan 6, 2025: black canvas with white ropes (https://www.wrestling-online.com/wwe/raw-ring-mat-now-sporting-sponsors-in-one-of-several-changes),
  LED ring post + LED apron (https://www.wrestleview.com/wwe-raw-results/338179-live-wwe-raw-results-january-6-2025-inglewood). Accessed 2027-01-02.
- The real canvas carries sponsor logos (Fortnite, Netflix, Snickers, Cricket, Real American Beer, Riyadh Season); the game canvas shows only the RAW logo.
- ring/raw-logo.png, raw-logo-mat.png, wwe-raw.png, wwe-white.png: drawn from scratch as vector shapes by tools/real-packs/wwe-art.mjs
  (block letters/polygons matched by eye to the reference photos). No WWE image files are used.
`
};
export default P;
