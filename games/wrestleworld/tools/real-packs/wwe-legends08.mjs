// WWE Pack DLC — Shawn Michaels (WWE 2008) + Ric Flair (WWE 2008) (owner, Chase 2027-01-02: "Shawn Michaels (WWE 2008)" / "Ric Flair (WWE 2008)").
// Own file, like wwe-umaga.mjs. Looks set BY EYE against the owner's photos (Hark workspace sources/wwe-roster/shawn-michaels-wwe2008/ IMG_2210–2212
// and ric-flair-wwe2008/ IMG_2214–2216, never committed; never auto colour sampling). Select-screen portraits = cut-outs of IMG_2210 (Michaels)
// and IMG_2214 (Flair in the robe), as for the rest of the WWE Pack. Billed sizes, their real finishers/signatures of 2008.
// Music: Michaels gets an ORIGINAL 80s-synth strut (his real theme is licensed); Flair gets the public-domain opening fanfare of Richard
// Strauss's "Also sprach Zarathustra" (1896), self-rendered from the score — not the Deodato "2001" recording, no recording used at all.
// Shawn Michaels' crotch chop is left out on purpose (kept tasteful: arms-out + point poses instead).
const K = '#141416';
export const HBK08 = { name: 'Shawn Michaels (WWE 2008)', nick: 'The Heartbreak Kid', gender: 'm', heightCm: 185, weightKg: 102, align: 'face', style: 'Showman', music: 'Heartbreak Strut',
  logic: { aggression: 60, strikes: 62, highfly: 58, submission: 30, weapons: 10, outside: 40, pinEager: 60, finisher: 90, taunt: 62, tag: 40 },
  // "Mr. WrestleMania": speed, technique, toughness, recovery (the comeback + kip-up) and charisma at the top; not a power man
  stats: { power: 66, tech: 95, speed: 86, strike: 84, sub: 60, aerial: 82, tough: 90, stamina: 90, recovery: 94, charisma: 98 },
  finishers: ['Sweet Chin Music (superkick, after "tuning up the band")'],
  signatures: ['Diving elbow drop off the top rope', 'Flying forearm + kip-up', 'Inverted atomic drop', 'Manhattan drop', 'Figure-four leglock', 'Scoop slam', 'Moonsault to the floor', 'Flying crossbody', 'Skinning the cat (battle royals)'],
  skinCat: true, // battle royals: better odds to catch the rope and skin the cat (engine/royal.js catchChance)
  // owner photos: IMG_2210 (WM24, standing: long sandy-blond hair off a high forehead, brown goatee + stubble, lean athletic build, black wrist
  // bands with a small gold crest, red leather pants with a black front panel, silver piping, red studded belt, a white heart outline with a
  // black HBK mark on the hip, black studded shin panels), IMG_2211 (Sweet Chin Music to Flair: the red pants, black studded panels down the
  // shin, silver zip stripe down the outside, black boots), IMG_2212 (diving elbow: hair flying, the same gear).
  look: { build: 'athletic', skin: '#d89a70', head: 'jaw', eyes: '#5a7868', brow: '#8a6a48', hair: { style: 'long', c1: '#a27c4c', c2: '#d6b884' },
    facial: { style: 'goatee', c1: '#7e5e40' }, face: { style: 'none', hd: 'hbk' }, hat: { style: 'none' },
    top: { style: 'bare', c1: K, c2: K }, arms: { style: 'bare', c1: K }, gloves: { style: 'wrist', c1: '#141416', band: true, c2: '#d4a83a' },
    bottom: { style: 'tights', c1: '#c3202c', c2: '#9c1822', c3: '#cdd0d8', c4: '#151517', pattern: 'hbk08', buckle: '#cdd0d8' },
    knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: '#151517', c2: '', sole: '#0c0c0e' },
    tattoo: { style: 'none', c1: K }, legs: { style: 'none', c1: K }, neck: { style: 'none', c1: K }, decals: [],
    // entrance (WM24): red-and-black sparkly vest + a cream cowboy hat (thesportster, see SOURCES) — comes off for the match
    robe: { style: 'vest', c1: '#b01a26', c2: '#141416', c3: '#cdd0d8' } },
  portrait: 'data/packs/wwe/portraits/shawn-michaels-wwe2008.webp',
  // entrance: kneels on the stage while the pyro rains down behind him, springs up arms-out and points to the crowd ("HBK! HBK!"), walks down;
  // in the corner the arms-out + point again (no crotch chop)
  entrance: { style: 'walk', pose: 'taunt1', light: '#ff4a52', pyro: 'none', theme: 'Heartbreak Strut', look: { hat: { style: 'cowboy', c1: '#e6dac0', c2: '#8a6a48' } },
    beats: [{ at: 'stage', taunt: 'tKneelRain', fx: 'rain' }, { at: 'stage', taunt: 'tHbkPoint', say: 'HBK! HBK! HBK!' }, { at: 'corner', taunt: 'tHbkPoint', say: 'HBK! HBK!' }] },
  moves: { strA: 'punch', strA2: 'chop', strB: 'forearm', strB2: 'elbowStrike', strC: 'superkick', strC2: 'dropkickS',
    grA: 'headlock', grA2: 'armDrag', grB: 'scoopSlam', grB2: 'manhattanDrop', grC: 'invAtomicDrop', grC2: 'suplex', fin: 'tuneKick', fin2: 'tuneKick',
    bkA: 'schoolboy', bkB: 'atomicDrop', bkC: 'backSuplex', runA: 'flyForearm', runB: 'runCrossbody', runC: 'runElbow', ctrRun: 'backBodyDrop',
    cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerLariat', topGr: 'superplex',
    gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'figureFour', topDown: 'diveElbow', topStand: 'diveCrossbody', outDive: 'outMoonsault', spring: 'springCrossbody', taunt: 'tTuneUp' },
  moveNames: { tuneKick: 'Sweet Chin Music', superkick: 'Superkick', diveElbow: 'Diving Elbow Drop', flyForearm: 'Flying Forearm', invAtomicDrop: 'Inverted Atomic Drop', manhattanDrop: 'Manhattan Drop',
    scoopSlam: 'Scoop Slam', figureFour: 'Figure-Four Leglock', outMoonsault: 'Moonsault to the Floor', diveCrossbody: 'Flying Crossbody', runCrossbody: 'Flying Crossbody', chop: 'Knife-Edge Chop',
    cornerPunches: 'Mounted Punches', tTuneUp: 'Tuning Up the Band', tHbkPoint: 'Arms Out + Point', tKneelRain: 'Kneeling Pose' },
  finMoves: ['tuneKick'],
  bio: 'Shawn Michaels on RAW, 2008: "The Heartbreak Kid", "Mr. WrestleMania" — billed from San Antonio, Texas at 6 ft 1 in / 225 lb. At WrestleMania XXIV (March 30, 2008, Citrus Bowl, Orlando) he beat Ric Flair in the Career Threatening Match that ended the Nature Boy\'s WWE career — "I\'m sorry, I love you", then Sweet Chin Music. Finisher: Sweet Chin Music, after "tuning up the band". Signatures: diving elbow drop, flying forearm and kip-up, inverted atomic drop, Manhattan drop, figure-four, moonsault to the floor.' };

export const FLAIR08 = { name: 'Ric Flair (WWE 2008)', nick: 'The Nature Boy', gender: 'm', heightCm: 185, weightKg: 110, align: 'face', style: 'Technician', music: 'Also sprach Zarathustra (Strauss)',
  logic: { aggression: 55, strikes: 66, highfly: 24, submission: 62, weapons: 10, outside: 30, pinEager: 55, finisher: 82, taunt: 80, tag: 40 },
  // a 16-time world champion at 59: technique, toughness and charisma off the charts, speed and power on the way down
  stats: { power: 60, tech: 88, speed: 50, strike: 72, sub: 84, aerial: 24, tough: 86, stamina: 72, recovery: 70, charisma: 99 },
  finishers: ['Figure-Four Leglock'],
  signatures: ['Knife-edge chops ("WOOO!")', 'Knee drop', 'Back suplex', 'Inverted atomic drop', 'Eye poke', 'Low blow (only as a heel, behind the referee\'s back — CPU)', 'Flair Flop', 'Flair Flip (over the turnbuckle to the apron)', 'Climbing the top rope — and getting slammed off', 'The Strut'],
  // his sells (engine/legends08.js): chance per knockdown / corner whip / grab on the top turnbuckle
  sells: { flop: 0.5, flip: 0.65, slamOff: 0.75 },
  // owner photos: IMG_2214 (the WM24 robe: royal-blue sequins with silver embroidery + rhinestones down the front, a huge white feather trim
  // round the collar, front edges and hem, silver lamé wing panels between the sleeves and the body — arms out it opens like wings; platinum
  // hair; blue boots), IMG_2215 (in the ring: royal-blue trunks, blue knee pads, tall blue sequined boots with white laces + white RF letters,
  // tanned), IMG_2216 (close-up: platinum swept hair, the face, a small emblem on the trunks front).
  look: { build: 'normal', skin: '#e3a17a', head: 'jaw', eyes: '#4e6a88', brow: '#e2d6b8', hair: { style: 'swept', c1: '#f1ead6', c2: '#fffaf0' },
    facial: { style: 'none', c1: '#e2d6b8' }, face: { style: 'none', hd: 'flair' }, hat: { style: 'none' },
    top: { style: 'bare', c1: K, c2: K }, arms: { style: 'bare', c1: K }, gloves: { style: 'none', c1: K },
    bottom: { style: 'trunks', c1: '#2a58de', c2: '#2a58de', c3: '#e8ecf6', pattern: 'solid' },
    knees: { style: 'pads', c1: '#2a58de', c2: '#2a58de' }, boots: { style: 'tall', c1: '#2450d4', c2: '', sole: '#dfe2ea', rf: '#f4f4f6' },
    tattoo: { style: 'none', c1: K }, legs: { style: 'none', c1: K }, neck: { style: 'none', c1: K }, decals: [],
    robe: { style: 'robe', hem: 1.9, c1: '#1f40c4', c2: '#f7f7f3', c3: '#c8ced8', c4: '#e8eef8', pattern: 'flairrobe' } },
  portrait: 'data/packs/wwe/portraits/ric-flair-wwe2008.webp',
  // entrance: the fanfare, the robe flared open like wings on the stage ("WOOOOO!"), the strut down the aisle, the robe flare again in the ring
  entrance: { style: 'strut', pose: 'taunt1', light: '#3a62ff', pyro: 'sparks', theme: 'Also sprach Zarathustra (Strauss)',
    beats: [{ at: 'stage', taunt: 'tRobeFlare', say: 'WOOOOO!' }, { at: 'stage', taunt: 'tStrut' }, { at: 'corner', taunt: 'tRobeFlare', say: 'WOOOOO!' }] },
  moves: { strA: 'chop', strA2: 'eyePoke', strB: 'punch', strB2: 'forearm', strC: 'wooChop', strC2: 'kneeStrike',
    grA: 'headlock', grA2: 'chopChain', grB: 'suplex', grB2: 'invAtomicDrop', grC: 'delayedSuplex', grC2: 'hiptoss', fin: 'figureFour', fin2: 'figureFour',
    bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'atomicDrop', runA: 'shoulderTackle', runB: 'runElbow', runC: 'runKnee', ctrRun: 'backBodyDrop',
    cnA: 'cornerChops', cnC: 'cornerFlairFlip', cnRun: 'cornerLariat', topGr: 'superplex',
    gHeadA: 'kneeDropFlair', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'figureFour', topDown: 'diveKnee', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tStrut' },
  moveNames: { figureFour: 'Figure-Four Leglock', wooChop: 'Knife-Edge Chop', chop: 'Knife-Edge Chop', eyePoke: 'Eye Poke', kneeDropFlair: 'Knee Drop', backSuplex: 'Back Suplex',
    invAtomicDrop: 'Inverted Atomic Drop', atomicDrop: 'Atomic Drop', delayedSuplex: 'Delayed Vertical Suplex', suplex: 'Vertical Suplex', cornerFlairFlip: 'Corner Whip', cornerChops: 'Corner Chops',
    tStrut: 'The Strut + "WOOO!"', tRobeFlare: 'Robe Flare' },
  finMoves: ['figureFour'],
  bio: 'Ric Flair in 2008: "The Nature Boy", sixteen-time world champion, billed from Charlotte, North Carolina at 6 ft 1 in / 243 lb. Told in November 2007 that his next loss would end his career, he won match after match until WrestleMania XXIV (March 30, 2008, Citrus Bowl, Orlando), where Shawn Michaels beat him in the Career Threatening Match — his farewell to WWE in-ring competition. Inducted into the WWE Hall of Fame the night before. Finisher: the Figure-Four Leglock. Signatures: knife-edge chops and the "WOOO!", knee drop, back suplex, the Flair Flop, the Flair Flip, the strut.' };

export const LEGENDS08_SOURCES = `
- Shawn Michaels (WWE 2008): owner photos sources/wwe-roster/shawn-michaels-wwe2008/IMG_2210 (WrestleMania XXIV, standing), IMG_2211 (Sweet Chin Music
  to Ric Flair, WM XXIV), IMG_2212 (diving elbow drop onto Flair, WM XXIV). Billed 6 ft 1 in / 225 lb, San Antonio, Texas (WWE). WM XXIV gear: red-and-
  black leather pants ("Scales", first worn that night) + a red-and-black sparkly entrance top and a cream cowboy hat
  (https://www.thesportster.com/wwe-shawn-michaels-best-wrestlemania-attires-ranked, http://crazytights.ovh/wrestler/3/shawn-michaels). The crotch chop
  is left out on purpose. Theme "Heartbreak Strut" is an original 80s-synth strut (his real theme is licensed). Select-screen portrait = cut-out of IMG_2210.
- Ric Flair (WWE 2008): owner photos sources/wwe-roster/ric-flair-wwe2008/IMG_2214 (the WM XXIV robe), IMG_2215 (in the ring vs Michaels: blue trunks,
  pads, boots), IMG_2216 (close-up). Billed 6 ft 1 in / 243 lb, Charlotte, North Carolina (WWE). 2008 storyline: from November 2007 any loss would end
  his career; he lost the Career Threatening Match to Shawn Michaels at WrestleMania XXIV, Sunday March 30 2008, Florida Citrus Bowl, Orlando
  (https://www.wwe.com/shows/wrestlemania/24/matches/6464438, https://en.wikipedia.org/wiki/WrestleMania_XXIV, https://www.cagematch.net/?id=1&nr=19853:
  20:23). Select-screen portrait = cut-out of IMG_2214. Low blow: only the engine's heel CPU cheat (he is a face in 2008, so only if a player makes him a heel).
- Ric Flair's theme: the opening ("Sonnenaufgang") of Richard Strauss's "Also sprach Zarathustra", Op. 30 (1896; Strauss died 1949 — public domain in the
  US), self-rendered from the score by the game's own synthesis (no recording of any performance is used; nothing from the 1972 Deodato "2001" arrangement).
  The Charlotte Flair theme renders the same public-domain fanfare on its own; no shared file was on main when this landed.
  Accessed 2027-01-02.
`;
