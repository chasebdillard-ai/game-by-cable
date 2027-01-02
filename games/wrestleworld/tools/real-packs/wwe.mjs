// WWE Pack — DLC (owner, Chase 2027-01-02: the base game stays the six promotions; WWE content ships ONLY as this separate DLC pack,
// his own decision). Working name 'WWE Pack' (WWE_NAME in src/data/dlc.js); price TBD by the owner: unpriced, not on sale,
// hidden from players until owned (owner test code only, kept outside the repo). Internal id 'wwe'.
// Piece 1: the RAW (2026) ring + set. Piece 2: the SmackDown (2026) ring + set.
// Logos: the OFFICIAL WWE logos (owner 2027-01-02: "just use the actual WWE logo, that drawn one looks way off") — shared files in
// logos/ (W mark, RAW, SmackDown, Royal Rumble; NXT in nxt/), made by tools/real-packs/wwe-logos.mjs from the sourced originals; paths +
// a tiny draw helper in src/data/packs/wwe/logos.js. ring/*.png are legacy names, now copies of the official files.
const LG = 'data/packs/wwe/logos/'; // official logos (see logos.js)
const RAW = LG + 'raw-word.png', RAWMAT = LG + 'raw-word.png', RAWLOCK = LG + 'raw.png', WR = LG + 'wwe-w.png', WW = LG + 'wwe-w-white.png';
const SD = LG + 'smackdown-word.png', SDMAT = LG + 'smackdown-white.png', SDLOCK = LG + 'smackdown.png', WSD = LG + 'wwe-w-blue.png';
import { CENA, CARDONA, HOGAN93, CODY, CHARLOTTE, ROSTER_SOURCES } from './wwe-roster.mjs'; // wrestlers live in their own file (wwe-roster.mjs)
import { UMAGA, UMAGA_SOURCES } from './wwe-umaga.mjs'; // Umaga (WWE 2009) — own file (wwe-umaga.mjs)
import { SINCARA, SINCARA_SOURCES } from './wwe-sincara.mjs'; // Sin Cara (WWE 2011) — own file (wwe-sincara.mjs)
import { HBK08, FLAIR08, LEGENDS08_SOURCES } from './wwe-legends08.mjs'; // Shawn Michaels + Ric Flair (WWE 2008) — own file (wwe-legends08.mjs)
// Royal Rumble 2026 (Riyadh): the OFFICIAL event logo (owner 2027-01-02: actual logos), cut into pieces — see SOURCES
const RR = 'data/packs/wwe/rumble26/', RRLOCK = LG + 'royal-rumble.png', RRWORD = RR + 'rr-word.png', RRSKIRT = RR + 'rr-skirt.png', RRW = RR + 'rr-w.png', RRMAT = RR + 'rr-mat.png';
const K = '#101012';
const NXT = 'data/packs/wwe/nxt/nxt-logo.png', NXTMAT = 'data/packs/wwe/nxt/nxt-logo-mat.png', NXTW = 'data/packs/wwe/nxt/nxt-logo-white.png', NXTLOCK = 'data/packs/wwe/nxt/nxt-lockup.png'; // the official 2024 NXT logo (Wikimedia Commons, see SOURCES)
const ECW = 'data/packs/wwe/ecw07/', ECWLOGO = ECW + 'ecw-logo.png', ECWSKIRT = ECW + 'ecw-skirt.png'; // the official barbed-wire ECW logo (Wikipedia, see SOURCES), recoloured as printed
const WM24 = 'data/packs/wwe/wm24/', WMLOGO = WM24 + 'wm24-logo.png', WMSKIRT = WM24 + 'wm24-skirt.png', WMPOST = WM24 + 'wm24-post.png', WMW = WM24 + 'wm24-w.png'; // the OFFICIAL WrestleMania XXIV logo, cut into pieces (see SOURCES)
import BELTS, { beltSources } from './wwe-belts.mjs'; // WWE titles (photo belts) live in their own file

const P = {
  dlcPack: true, hidden: true, name: 'WWE Pack', short: 'WWE Pack', asOf: '2027-01-02', paid: true,
  colors: { primary: '#d4102a', secondary: '#101012' }, logo: 'logo.png', // pack logo = the official W mark (copy of logos/wwe-w.png)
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
    stage: '#08080a', stageAccent: '#e3122c', stageLogo: RAWLOCK, towerLogo: RAWLOCK, stageText: '', deskLogo: WR, stepsLogo: WR,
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
    stage: '#06080e', stageAccent: '#2a8cff', stageLogo: SDLOCK, towerLogo: SDLOCK, stageText: '', deskLogo: WSD, stepsLogo: WSD,
    light: 0.9, lightColor: '#d8ecff', venue: 'arena', timeOfDay: 'night', houseLights: 0.15, wash: '', haze: 0,
    led: { apronSide: 2, posts: true, barricade: true, tron: true, ribbon: true, logo: SD, mark: WSD, markColumn: WW, word: 'SMACKDOWN',
      colors: { bg: '#04060c', main: '#2a6ee8', hi: '#ffffff', dim: '#0a1c48' } } },
  // WWE NXT Arena (2026) — NXT on The CW, WWE Performance Center, Orlando (owner photos IMG_2133-2139, sources/wwe-nxt-2026-arena):
  // light-grey canvas with the NXT mark printed faintly in the middle, black skirts printed chrome NXT between red-swoosh company marks
  // (printed all round — NXT has no LED skirt), white taped ropes, plain black round posts (no LED, IMG_2133-2136), black felt
  // pads with the white mark, plain diamond-plate steel steps. The whole venue (venue 'nxt', render/nxt-arena.js): entrance set with LED
  // walls + the arch of light squares, hanging NXT screens, overhead truss, black bleachers close round the ring, light-grey ringside mats,
  // plain black padded barricade, moody dark house with coloured washes, CO2.
  { id: 'wwe-nxt-arena-2026', name: 'WWE NXT Arena (2026)', sides: 4,
    mat: '#bcbec2', matLogo: NXTMAT, matLogoSize: 1.2, matText: '', matWeave: true, matWear: 0.25,
    ropes: ['#f2f2f2', '#f2f2f2', '#f2f2f2'], tapes: ['#e2e2e6', '#e2e2e6', '#e2e2e6'], ropeType: 'taped',
    posts: '#141416', postAccent: '', postLogo: '', postStyle: 'round', pads: [K, K, K], padLogo: WW, padStyle: 'felt', ringHeight: 'tall',
    apron: '#0b0b0d', apronFx: null, apronText: '', apronLogo: NXT, apronLogoSide: WR, apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#8e9096', mats: '#9a9ca2',
    barricade: '#0b0b0d', barricadeTop: '#3a3c44', barricadeStyle: 'padded', barricadeLogo: '', barricadeText: '',
    // NXT Arena v2 (2027-01-02, gbc 30b5b0c): ~300-fan bleacher crowd (crowd 0.5 over 8 rows, gaps + standing fans), crew table/camera ops,
    // detailed padded barricade — these were first hand-set in pack.json; kept here so a pack rebuild reproduces them exactly.
    crowd: 0.5, crowdRows: 8, signs: 0.05, crowdGap: 0.7, crowdStand: 0.09, crew: true, barricadeDetail: true,
    crowdColors: ['#111114', '#1a1a1f', '#0d0d10', '#2a2a31', '#e4e4ea', '#c9cbd2', '#1f3f8a', '#2d5fc0', '#8c1a24', '#c0262e', '#2f7a3a', '#d8b02a', '#5a2a7a', '#3a3a42', '#7a4a2a', '#e06a9a'],
    stage: '#0a0a0d', stageAccent: '#e8eaf0', stageLogo: NXT, towerLogo: NXT, stageText: '', deskLogo: NXTLOCK, stepsLogo: 'none', stepsColor: '#b9bcc2', stepsPad: '#a9acb2',
    light: 0.95, lightColor: '#f2f2ff', venue: 'nxt', timeOfDay: 'night', houseLights: 0.06, wash: '', strobe: true, haze: 0.12, sway: false },
  { id: 'wwe-royal-rumble-2026', name: 'WWE Royal Rumble 2026 (Riyadh)', sides: 4, rumbleDefault: true,
    // Royal Rumble, Sat Jan 31 2026, Riyadh Season Stadium at KAFD, Riyadh — a purpose-built temporary OUTDOOR stadium, night show (owner photos
    // IMG_2152-2157 + Wikipedia/WWE.com, see SOURCES). Ring: pale blue-white canvas (the real one carries sponsor marks — left off; the official
    // logo printed faintly instead), white taped ropes, round silver posts, black felt pads with the W, black skirts with the official
    // W · ROYAL / RIYADH logo (printed on two sides, LED on the other two), black barricades with an orange LED ribbon, steel steps.
    // The venue 'rumble26' (render/stadium-riyadh.js) draws the stadium bowl, the gold stage set, pillars, LED walls and fireworks.
    mat: '#c9d6e2', matLogo: RRMAT, matLogoSize: 1.2, matText: '', matWeave: true, matWear: 0.15,
    ropes: ['#f4f4f4', '#f4f4f4', '#f4f4f4'], tapes: ['#e8e8e8', '#e8e8e8', '#e8e8e8'], ropeType: 'taped',
    posts: '#c2c6ce', postAccent: '', postLogo: '', postStyle: 'round', pads: [K, K, K], padLogo: WW, padStyle: 'felt', ringHeight: 'tall',
    apron: '#0b0b0d', apronFx: null, apronText: '', apronLogo: RRSKIRT, apronLogoSide: RRSKIRT, apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#17161a', mats: '#0f0f12',
    barricade: '#0a0a0c', barricadeTop: '#2a2a2e', barricadeStyle: 'padded', barricadeLogo: '', barricadeText: '',
    crowd: 0.97, crowdRows: 12, crowdColors: ['#f2f0ea', '#e6e2da', '#c8283a', '#18181c', '#2a2a30', '#dcd8d0', '#3a4a6a', '#b8b4ac', '#101014'],
    stage: '#0a0806', stageAccent: '#f2a01e', stageLogo: RRLOCK, towerLogo: RRLOCK, stageText: '', deskLogo: RRLOCK, stepsLogo: RRW,
    light: 0.9, lightColor: '#fff0d8', venue: 'rumble26', timeOfDay: 'night', houseLights: 0.12, wash: '', haze: 0,
    led: { apronSide: 1, posts: false, barricade: true, tron: false, ribbon: false, logo: RRWORD, mark: RRW, word: 'ROYAL RUMBLE',
      colors: { bg: '#0a0503', main: '#f08a1c', hi: '#ffffff', dim: '#3a1606' } } },
  { id: 'wwe-ecw-2007', name: 'WWE ECW (2007)', sides: 4, extremeDefault: true, extremeProps: true, titleFirst: 'wwe-ecw-world-championship-2006',
    // WWE ECW on Sci Fi (2007) — owner photos IMG_2189-2191 (sources/wwe-ecw-2007) + public-domain ECWset.jpg (May 29 2007 taping), see SOURCES.
    // Light grey canvas (plain), grey ropes, silver round steel posts, plain black pads, black skirts printed with the big red barbed-wire ECW
    // logo (official logo, recoloured as printed: red letters, dark wire, silver edge) + the silver satin streak with the black wire strand,
    // diamond-plate steel steps, black padded barricade, dark ringside mats. No LED anywhere. Venue 'ecw07' (render/ecw-arena.js).
    // titleFirst: the ECW World Championship (2006-2008) heads the Championship picker for this ring (title matches default to it).
    // extremeDefault: picking this ring in Exhibition sets Extreme Rules (Falls Count Anywhere: no DQ, no count-outs) if the match was Normal.
    mat: '#c6cad0', matLogo: '', matText: '', matWeave: true, matWear: 0.3,
    ropes: ['#8e9096', '#8e9096', '#8e9096'], tapes: ['#74767c', '#74767c', '#74767c'], ropeType: 'taped',
    posts: '#c4c8d0', postAccent: '', postLogo: '', postStyle: 'round', pads: [K, K, K], padLogo: '', padStyle: 'felt', ringHeight: 'tall',
    apron: '#0b0b0d', apronFx: null, apronText: '', apronLogo: ECWSKIRT, apronLogoSide: '', apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#121214', mats: '#2a2a2e',
    barricade: '#0b0b0d', barricadeTop: '#1c1c20', barricadeStyle: 'padded', barricadeLogo: '', barricadeText: '',
    crowd: 0.82, crowdRows: 7, signs: 0.06, crowdColors: ['#141416', '#1c1c20', '#0e0e10', '#26262c', '#d8d8dc', '#3a4a66', '#2a3650', '#7a1a1e', '#b02428', '#4a4a52', '#5a4030', '#e0dcd2', '#18181c'],
    stage: '#0a0a0c', stageAccent: '#c8ccd4', stageLogo: ECWLOGO, towerLogo: ECWLOGO, stageText: '', deskLogo: ECWLOGO, stepsLogo: 'none', stepsColor: '#b9bcc2', stepsPad: '#a9acb2',
    light: 0.9, lightColor: '#fff4ea', venue: 'ecw07', timeOfDay: 'night', houseLights: 0.08, wash: '', strobe: false, haze: 0.05, sway: false },
  { id: 'wwe-wrestlemania-24', name: 'WWE WrestleMania XXIV (2008)', sides: 4,
    // WrestleMania XXIV, Sun Mar 30 2008, Florida Citrus Bowl (now Camping World Stadium), Orlando FL — open air, 74,635 (owner photos IMG_2205-2209 +
    // Wikipedia, see SOURCES). Ring (IMG_2208/2209): plain white canvas, red ropes, purple round posts printed WRESTLEMANIA top to bottom, black felt
    // pads with the 2008 scratch W, blue-purple skirts printed with the WrestleMania sunburst wordmark, steel steps, black padded barricade.
    // No LED anywhere (2008). Venue 'wm24' (render/stadium-orlando.js): the stadium at dusk, the white/blue tower set, the canopy over the ring.
    mat: '#e6e8ec', matLogo: '', matText: '', matWeave: true, matWear: 0.12,
    ropes: ['#d8322a', '#d8322a', '#d8322a'], tapes: ['#c42a24', '#c42a24', '#c42a24'], ropeType: 'taped',
    posts: '#5a36a8', postAccent: '', postLogo: WMPOST, postStyle: 'round', pads: [K, K, K], padLogo: WMW, padStyle: 'felt', ringHeight: 'tall',
    apron: '#3446b4', apronFx: null, apronText: '', apronLogo: WMSKIRT, apronLogoSide: WMSKIRT, apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#34343a', mats: '#26262e',
    barricade: '#0b0b0d', barricadeTop: '#1d1d21', barricadeStyle: 'padded', barricadeLogo: '', barricadeText: '',
    crowd: 0.97, crowdRows: 12, signs: 0.08, crowdColors: ['#f2f0ea', '#e6e4de', '#d02a2a', '#1c1c22', '#2a2a32', '#3a62c0', '#f2d24a', '#8a8c94', '#e87a2a', '#1a3a7a', '#3a8a4a'],
    stage: '#18171c', stageAccent: '#ffc23a', stageLogo: WMLOGO, towerLogo: WMLOGO, stageText: '', deskLogo: WMLOGO, stepsLogo: 'none', stepsColor: '#b9bcc2', stepsPad: '#a9acb2',
    light: 0.9, lightColor: '#fff2e0', venue: 'wm24', timeOfDay: 'dusk', houseLights: 0.35, wash: '', strobe: false, haze: 0, sway: false }],
  wrestlers: [CENA, CARDONA, UMAGA, HOGAN93, CODY, CHARLOTTE, SINCARA, HBK08, FLAIR08],
  belts: BELTS, beltSources,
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
## Logos (official; owner decision 2027-01-02: "just use the actual WWE logo, that drawn one looks way off" — WWE Pack only)
The self-drawn vector logos were replaced by the official ones. Nothing is redrawn: tools/real-packs/wwe-logos.mjs crops the originals,
drops their 30 % drop-shadow bitmaps, takes the W-mark group out on its own and makes one-colour prints (fill swap); originals kept in
tools/real-packs/wwe-logo-src/. Logos are trademarks of WWE; the pack is private/unpriced. Accessed 2027-01-02.
- WWE "scratch" W mark (2021+): the vector W group inside the RAW 2025 file below (same mark as https://commons.wikimedia.org/wiki/File:WWE_official_logo.svg,
  from wwe.com) -> logos/wwe-w.svg/.png (white W, red swoosh), wwe-w-white.png (one-colour W, swoosh left off), wwe-w-blue.png (blue swoosh,
  from the SmackDown 2024 file's own W).
- RAW (2025-26): https://commons.wikimedia.org/wiki/File:WWE_RAW_Logo_2025.svg (source WWE.com) -> logos/raw.svg/.png (lockup), raw-word.png (without the W).
- SmackDown (Sept 2024+): https://commons.wikimedia.org/wiki/File:WWE_SmackDown_(2024)_Logo.svg -> logos/smackdown.svg/.png, smackdown-word.png,
  smackdown-white.png (one-colour white print for the blue canvas, plate left off).
- Royal Rumble 2026 (Riyadh): https://www.wwe.com/f/2025/12/Royal_Rumble_Riyadh_Logo_2026.png (WWE event page https://www.wwe.com/event/royal-rumble-riyadh) -> logos/royal-rumble.png.
- Royal Rumble standard logo (2017-26 design): https://en.wikipedia.org/wiki/File:Royal_Rumble_logo_(2022).png (source WWE.com) -> logos/royal-rumble-classic.png.
- NXT (2024+): the official logo in nxt/ (https://commons.wikimedia.org/wiki/File:WWE_NXT_2024_Logo.svg, see the NXT Arena section).
- ring/raw-logo.png, raw-logo-mat.png, wwe-raw.png, wwe-white.png, wwe-sd.png, smackdown-logo.png, smackdown-mat.png: legacy file names, now copies of the official files above.

## WWE NXT Arena (2026) ring + venue (NXT on The CW, WWE Performance Center, Orlando)
- Owner reference photos (Hark workspace sources/wwe-nxt-2026-arena/IMG_2133-2139; not committed): ring at floor level (light-grey canvas,
  black skirts printed with the chrome NXT logo between company marks, white ropes, black posts, silver steps), wide shots from the hard-cam
  side (black padded barricade, fans in black bleachers close round three sides, hanging NXT screens, silver overhead truss), the entrance
  (LED walls either side of the tunnel with the wrestler's own graphic, reflective LED stage floor, the arch of square lights, green LED
  post covers with stacked marks), the 2024-26 chrome NXT wordmark.
- The Performance Center set was rebuilt for NXT's move to The CW and debuted Oct 15, 2024 (https://www.ringsidenews.com/new-wwe-nxt-set-debuts-1015-episode/,
  accessed 2027-01-02): new staging area, more fans. The new logo went from white/gold to black/silver (https://zonawrestling.net/foto-nuovo-network-nuova-grafica-e-nuove-cinture-per-nxt/).
  From the CW premiere the mat is grey (Wikipedia "WWE NXT", search excerpt, accessed 2027-01-02). Shows from the PC into 2026 (pwtorch.com NXT reports, e.g. Sep 1 2026).
- Official NXT logo (owner decision 2027-01-02: the WWE Pack uses the actual official logos): "WWE NXT 2024 Logo.svg", Wikimedia Commons
  https://commons.wikimedia.org/wiki/File:WWE_NXT_2024_Logo.svg (author WWE; logo used since Oct 1, 2024; trademark of WWE), rendered PNG
  https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/WWE_NXT_2024_Logo.svg/1280px-WWE_NXT_2024_Logo.svg.png, downloaded 2027-01-02.
  nxt/nxt-lockup.png = the whole logo (company mark over NXT), nxt/nxt-logo.png = the NXT wordmark cropped from it, nxt/nxt-logo-mat.png = the
  same wordmark as a one-tone grey print (canvas), nxt/nxt-logo-white.png = white one-colour version (LED); resized to 720 px wide, nothing redrawn.
  The company W marks on skirts/pads/posts are the pack's shared mark files (ring/wwe-*.png). The rest of the venue (set, screens, truss,
  bleachers, light, CO2) is drawn in code (src/render/nxt-arena.js); wrestler graphics on the LED walls are generated from each wrestler's
  own name, entrance colour and in-game sprite.
- Left out / simplified: sponsor boards, the real wrestler video packages, the exact truss plot and seat count (the real room seats ~300-1,200).
` + ROSTER_SOURCES + UMAGA_SOURCES + SINCARA_SOURCES + LEGENDS08_SOURCES + `
## WWE Royal Rumble 2026 (Riyadh) ring + venue
- Event: Royal Rumble, Saturday January 31, 2026, Riyadh Season Stadium at King Abdullah Financial District (KAFD), Riyadh, Saudi Arabia —
  a purpose-built temporary outdoor stadium; aired 10:00 p.m. AST; attendance 25,000 (https://en.wikipedia.org/wiki/Royal_Rumble_(2026),
  https://www.wwe.com/article/tickets-for-royal-rumble-2026-in-riyadh-on-sale-now). Accessed 2027-01-02.
- Owner reference photos (Hark workspace sources/wwe-royal-rumble-2026/IMG_2152-2157; not committed): stadium wide shot from ringside (gold
  stage, ROYAL RUMBLE header LED with palms, RIYADH centre wall, four gold lattice LED pillars, truss rigs, open stadium bowl at night), set
  from behind the ring (KAFD towers behind, side LED screens, arch doorway, ramp), ring close-ups (pale canvas, white ropes, silver posts,
  black skirts W ROYAL / RIYADH, LED skirt), the Countdown set (orange Najdi-style towers, green lasers).
- The whole lockup (stage, tower, desk) is the shared logos/royal-rumble.png; turnbuckle pads use the shared logos/wwe-w-white.png.
- rumble26/rr-word.png, rr-skirt.png, rr-w.png, rr-mat.png: cut from the OFFICIAL Royal Rumble Riyadh 2026 logo
  (https://www.wwe.com/f/2025/12/Royal_Rumble_Riyadh_Logo_2026.png, 2412x1000 RGBA, used on WWE's event page
  https://www.wwe.com/event/royal-rumble-riyadh) on the owner's decision (2027-01-02: the WWE Pack uses the actual official logos):
  ROYAL + RUMBLE joined on one line, the W + ROYAL + RIYADH top part, the W mark alone, and a half-transparent lockup
  for the canvas. Nothing redrawn. The stage set, pillars, palms, stadium and fireworks are drawn in code.
## WWE ECW (2007) ring + venue (ECW on Sci Fi, Tuesday nights)
- Show: WWE's ECW on Sci Fi (June 13, 2006 - Feb 16, 2010); the set used from Oct 31, 2006 to Jan 15, 2008 (https://en.wikipedia.org/wiki/WWE_ECW);
  in 2007 it was usually taped before SmackDown at the joint tapings, with its own small entrance tunnel set up beside the SmackDown set
  (https://www.pwtorch.com/artman2/publish/TV_Reports_9/article_17065.shtml); commentary Joey Styles & Tazz; from July 2007 "Extreme Rules"
  meant no DQ, no count-outs and falls count anywhere (https://www.blogofdoom.com/2021/12/12/ecw-on-sci-fi-july-10-2007/); the barbed-wire
  bat as an ECW weapon (https://www.pwtorch.com/artman2/publish/TV_Reports_9/article_18533.shtml). Accessed 2027-01-02.
- Owner reference photos (Hark workspace sources/wwe-ecw-2007/IMG_2189-2191; not committed): the ring at floor level (light grey canvas, black
  skirts with the big red barbed-wire ECW logo and a silver satin streak with a black wire strand, silver round posts, black pads, grey ropes,
  diamond-plate steps) and two TV stills of the entrance (silver box-truss tunnel, stacked horizontal light bars on the side walls and rows
  down the ceiling, the ECW screen on the back wall over a small truss riser, the header screen, black drapes with tiny white lights; lit
  purple for one entrant, red for another).
- Public-domain photo of the May 29, 2007 SmackDown/ECW taping, John Labatt Centre, London, Ontario (Wikimedia Commons File:ECWset.jpg,
  https://commons.wikimedia.org/wiki/File:ECWset.jpg, by Kyle C Haight; viewed only, not committed): the freestanding red-lit tunnel with the
  big ECW sign on top, a short black aisle to the ring corner, a dark house, white search beams sweeping the floor.
- Official logo: "ECW logo 2001.svg", English Wikipedia (https://en.wikipedia.org/wiki/File:ECW_logo_2001.svg; the barbed-wire ECW logo, also used
  by WWE's ECW 2006-08; trademark of WWE). Rendered to PNG and RECOLOURED as WWE printed it on the skirts (red letters, dark wire with a silver
  edge, thin silver outline) — the artwork itself is not redrawn: ecw07/ecw-logo.png (stage sign, screens, desk), ecw07/ecw-logo-flat.png
  (no outline), ecw07/ecw-skirt.png (the logo + the skirt's silver satin streak with its black wire strand, a printed banner graphic drawn by
  Hark's tool /workspace/work/ww-wwe-ecw07/tools/ecw_art.py). The tunnel, light bars, drapes, house, beams and screens are drawn in code
  (src/render/ecw-arena.js). No LED anywhere (2007). Under-ring props in this venue: kendo sticks and barbed-wire bats (engine tube skins).
- Left out / simplified: the real crowd signs and video packages, the SmackDown set beside it, the exact truss plot; the "E-C-DUB!" chant is a
  text callout over the crowd (no chant audio).

## WWE WrestleMania XXIV (2008) ring + venue 'WrestleMania XXIV — Camping World Stadium (2008)'
- Event: WrestleMania XXIV, Sunday March 30, 2008, Florida Citrus Bowl (renamed Camping World Stadium), Orlando, Florida — held outdoors,
  attendance 74,635, tagline "The Biggest WrestleMania Under the Sun"; a steel rig with a tarpaulin roof over the ring carried the lighting and
  video screens; the entrance set at the north end was a steel structure with video screens; pyro ~10x Raw; fireworks launched from boats on a
  nearby lake (https://en.wikipedia.org/wiki/WrestleMania_XXIV; https://en.wikipedia.org/wiki/Camping_World_Stadium). Accessed 2027-01-02.
- Owner reference photos (Hark workspace sources/wwe-wrestlemania-24/IMG_2205-2209; not committed): the set at night (white tower with two
  vertical blue WRESTLEMANIA signs, orange sunburst, name marquee, wing screens, palms), the set by day (white/blue blocks with window grids and
  rounded white roofs, the stairs, palms, purple ramp skirts with palms + sunbursts, WrestleMania banners on the upper deck), the whole stadium
  at night (canopy with palm print + logo on four lit legs, long ramp), Shawn Michaels' moonsault (purple posts, red ropes, skirt), the ring
  from the hard camera (white canvas, red ropes, purple WRESTLEMANIA posts, black pads, blue skirt with the sunburst wordmark).
- wm24/wm24-logo.png (stage screens, canopy roof, desk), wm24-skirt.png (sun + rays + wordmark band, the XXIV plate left out), wm24-word.png
  (wordmark band: fascia banners, ramp, marquee), wm24-w.png (the 2008 scratch W keyed off the logo's sun: turnbuckle pads), wm24-post.png
  (the wordmark band turned to read down the posts): all cut from the OFFICIAL WrestleMania XXIV logo WWE released on Oct 1, 2007 (copy used:
  https://www.thesmackdownhotel.com/images/wrestling/events/wwe/logo/wrestlemania-24.png, 999x707; same artwork as Logopedia's
  https://logos.fandom.com/wiki/WrestleMania — the logo is not on Wikimedia Commons, which has only the neutral wordmark) by Hark's script
  /workspace/work/ww-wwe-wm24/logo/cut.py (crops, the XXIV numerals masked out of the skirt/wordmark pieces, the W keyed off the sun, a 90°
  turn for the posts; nothing redrawn). Trademarks of WWE.
- Drawn in code (src/render/stadium-orlando.js): the dusk sky, tree line, the two-tier bowl + light towers + flags, the set (its stacked
  WRESTLEMANIA sign lettering is set in a plain heavy typeface, not the logo), palms, sunbursts, the ramp, the canopy and its legs, fireworks.
- Left out / simplified: the real video packages, sponsor boards, the exact truss plot, the real seat count; the canopy legs stand at the
  middle of each ring side (the camera looks across the ring corners) and the canopy roof sits high enough to stay out of the in-ring shot.
`
};
export default P;
