// Passport Pack — PAID DLC, $2.25, LATER RELEASE (owner, Chase 2026-12-29; internal id 'passport', name players see: "Passport Pack").
// Five wrestlers from five eras and the AEW ALL IN: London (2026) stadium ring. Locked like One More Run (nothing usable until the
// save owns it); sales are OFF until the owner flips the switch (src/data/dlc.js PACKS.passport + src/store.json "passport").
// Wrestler sprites are original pixel art matched by eye to the owner's photos (Hark workspace sources/paid-dlc-2, never committed);
// billed heights/weights; real finishers/signatures of that era; no company names or logos on their gear (One More Run rule); the
// era tag in a name is the year (+ the promotion where the owner gave it); never the company the owner excludes (AGENTS.md). The ring's logos are cut out of the owner's
// ALL IN: London photos (ring/all-in-london.png, ring/aew-all-elite.png) — never redrawn.
const ALLIN = 'data/packs/passport/ring/all-in-london.png', AEWW = 'data/packs/passport/ring/aew-all-elite.png', AEW = 'data/packs/aew/logo.png';
const K = '#141414';
const base = (o) => Object.assign({ head: 'round', hair: { style: 'short', c1: '#2a1a10', c2: '#2a1a10' }, facial: { style: 'none', c1: '#2a1a10' }, face: { style: 'none' }, top: { style: 'bare', c1: K, c2: K },
  arms: { style: 'bare', c1: K }, gloves: { style: 'none', c1: '#f0f0f0' }, knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: K, c2: '' }, tattoo: { style: 'none', c1: '#203050' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: '#c9ced6' } }, o);
const LOG = { power: { aggression: 78, strikes: 45, highfly: 5, submission: 20, weapons: 15, outside: 30, pinEager: 65, finisher: 80, taunt: 45, tag: 30 },
  fly: { aggression: 60, strikes: 50, highfly: 90, submission: 15, weapons: 25, outside: 60, pinEager: 55, finisher: 70, taunt: 40, tag: 50 },
  brawl: { aggression: 75, strikes: 65, highfly: 15, submission: 25, weapons: 30, outside: 45, pinEager: 55, finisher: 80, taunt: 55, tag: 35 } };

const P = {
  dlcPack: true, name: 'Passport Pack', short: 'Passport Pack', label: 'Passport Pack', labelShort: 'PASSPORT', freeAgents: true, asOf: '2026-12-29', paid: true,
  colors: { primary: '#1e3aa8', secondary: '#e8283a' }, logo: null, logoPending: true,
  arenas: [{ id: 'passport-all-in-london-2026', name: 'AEW ALL IN: London (2026)', sides: 4,
    // owner photos (sources/paid-dlc-2/arena-all-in-london-2026): huge covered stadium (roof ring with white truss, red seat tiers), light grey
    // canvas, white ropes, black square posts + black turnbuckles, blue skirts with the red/white/blue glitch print, ALL IN LONDON + ALL ELITE AEW
    // WRESTLING logos on the skirts, blue padded barricades with the AEW logo, grey floor, giant stage of red/orange triangular truss 'A' frames over
    // LED walls, two big side LED towers with the ALL IN London logo, long ramp
    mat: '#d4d6d8', matLogo: '', matText: '', matWeave: true, matWear: 0.25,
    ropes: ['#eceef0', '#eceef0', '#eceef0'], tapes: ['#d8dadc', '#d8dadc', '#d8dadc'], ropeType: 'padded',
    posts: '#141416', postAccent: '', postLogo: '', postStyle: 'square', pads: [K, K, K], padLogo: '', padStyle: 'long', ringHeight: 'tall',
    apron: '#1c2a8e', apronFx: { kind: 'glitch', colors: ['#e8283a', '#f2f2f6', '#3a62ff', '#8a2ad0'] }, apronText: '', apronLogo: ALLIN, apronLogoSide: AEWW, apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#2a2c32', mats: '#1a1c22',
    barricade: '#1e3aa8', barricadeTop: '#2c4ad0', barricadeStyle: 'padded', barricadeLogo: AEWW, barricadeText: '',
    crowd: 0.95, crowdRows: 14, crowdColors: ['#1e2a6a', '#e8e8f0', '#c8282a', '#2a3a8a', '#3a3a44', '#e0b080', '#141830'],
    stage: '#0c0e1a', stageStyle: 'truss', stageAccent: '#ff4a2a', stageLogo: ALLIN, towerLogo: ALLIN, stageText: '', deskLogo: AEWW, stepsLogo: AEWW,
    light: 0.9, lightColor: '#eef0ff', venue: 'roofstadium', timeOfDay: 'night', houseLights: 0.6, wash: '#3a52ff', haze: 0.08 }],
  wrestlers: [
    { name: 'Giant Bernard (NJPW)', nick: 'Giant Bernard', gender: 'm', heightCm: 198, weightKg: 150, align: 'heel', style: 'Powerhouse', music: 'Bernard Driver Stomp',
      logic: Object.assign({}, LOG.power, { aggression: 82 }),
      stats: { power: 93, tech: 66, speed: 46, strike: 76, sub: 50, aerial: 28, tough: 93, stamina: 80, recovery: 76, charisma: 78 },
      finishers: ['Bernard Driver (sitout reverse piledriver)', 'Baldo Bomb (sitout chokebomb)', 'Bernard Bomb (elevated sitout powerbomb)'],
      signatures: ['Big splash', 'Corner splash', 'Bicycle (scissor) kick', 'Train Wreck (gutwrench rack drop)', "Fireman's carry neckbreaker", 'Swinging side slam'],
      // owner photos (giant-bernard-njpw-a/b/c): super-heavyweight, shaved head, dark full short beard, ruddy fair skin, bold black tribal across
      // both pecs/shoulders/upper arms, silver curb chain, plain black trunks, white taped wrists; black kneepads + boots (usual gear, below the frame)
      look: base({ build: 'super', skin: '#dea47e', head: 'round', hair: { style: 'bald', c1: '#2a1e18', c2: '#2a1e18' }, facial: { style: 'beard', c1: '#2a1e16' },
        bottom: { style: 'trunks', c1: '#141416', c2: '#141416', c3: '#141416', pattern: 'solid' }, gloves: { style: 'tape', c1: '#f2f2ee' }, knees: { style: 'pads', c1: K, c2: K }, boots: { style: 'tall', c1: '#121212', c2: '' },
        tattoo: { style: 'tribalfull', c1: '#000000' }, neck: { style: 'chain', c1: '#c9ced6' } }),
      entrance: { style: 'slow', pose: 'taunt2', light: '#ff3a2a', pyro: 'smoke', theme: 'Bernard Driver Stomp', beats: [{ at: 'stage', taunt: 'tRoar' }, { at: 'corner', taunt: 'tFlex' }] },
      moves: { strA: 'forearm', strA2: 'punch', strB: 'headbuttS', strB2: 'chop', strC: 'bigBoot', strC2: 'lariatS', grA: 'gutKnees', grA2: 'headlock', grB: 'bodySlam', grB2: 'sideSlam', grC: 'sitoutBomb', grC2: 'backbreaker', fin: 'kneelDriver', fin2: 'chokeslam',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'atomicDrop', runA: 'shoulderTackle', runB: 'runBoot', runC: 'runLariat', ctrRun: 'catchSlam', cnA: 'cornerPunches', cnC: 'cornerBomb', cnRun: 'cornerSplash', topGr: 'superplex',
        gHeadA: 'elbowDropG', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'stomps', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'bigGuySplash', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tRoar' },
      moveNames: { kneelDriver: 'Bernard Driver', chokeslam: 'Baldo Bomb', sitoutBomb: 'Bernard Bomb', backbreaker: 'Train Wreck', runBoot: 'Bicycle Kick', bigGuySplash: 'Big Splash', cornerSplash: 'Corner Splash' },
      finMoves: ['sitoutBomb'],
      bio: 'Giant Bernard in New Japan (2006-2012; IWGP tag champion with Karl Anderson as Bad Intentions). Finishers: Bernard Driver (sitout reverse piledriver), Baldo Bomb (sitout chokebomb), Bernard Bomb (elevated sitout powerbomb). Signatures: big splash, corner splash, bicycle kick, Train Wreck, fireman\'s carry neckbreaker.' },
    { name: 'Jeff Hardy (2003)', nick: 'The Charismatic Enigma', gender: 'm', heightCm: 185, weightKg: 102, align: 'face', style: 'High-Flyer', music: 'Enigma Spiral',
      logic: Object.assign({}, LOG.fly, { highfly: 95, weapons: 45, outside: 70 }),
      stats: { power: 58, tech: 70, speed: 86, strike: 72, sub: 46, aerial: 95, tough: 84, stamina: 82, recovery: 84, charisma: 92 },
      finishers: ['Swanton Bomb', 'Twist of Fate', 'Whisper in the Wind'],
      signatures: ['Poetry in Motion', 'Leg drop', 'Senton to the floor', 'Mule kick', 'Hurricanrana', 'Jumping DDT', 'Arm-wave "guns" taunt'],
      // owner photos (jeff-hardy-2003-a/b/c/d), 'white pants look' (c, d): dark-brown shoulder-length wet hair with purple streaks, white face
      // paint with bold blue streaks over the eyes, white tank, baggy off-white pants, white arm sleeves with cut-out holes, black boots. No logos.
      look: base({ build: 'athletic', skin: '#e6b28c', head: 'long', hair: { style: 'shoulder', c1: '#3a2418', c2: '#7a4ab0' }, facial: { style: 'none', c1: '#3a2418' },
        face: { style: 'streakpaint', c1: '#eef0f2', c2: '#3a6ad8', c3: '#7a4ab0' }, top: { style: 'tank', c1: '#f0f0ec', c2: '#d8d8d2', c3: '#d8d8d2' },
        bottom: { style: 'pants', c1: '#e6e8da', c2: '#cfd2c2', c3: '#cfd2c2', pattern: 'solid' }, arms: { style: 'cutsleeve', c1: '#f2f2f0' }, boots: { style: 'tall', c1: '#121212', c2: '' } }),
      entrance: { style: 'walk', pose: 'taunt3', light: '#8a4aff', pyro: 'sparks', theme: 'Enigma Spiral', beats: [{ at: 'stage', taunt: 'tPoint' }, { at: 'corner', taunt: 'tCrowd' }] },
      moves: { strA: 'punch', strA2: 'forearm', strB: 'dropkickS', strB2: 'enzuigiri', strC: 'spinKick', strC2: 'jumpSpinKick', grA: 'armDrag', grA2: 'snapmare', grB: 'neckbreaker', grB2: 'frontRana', grC: 'jumpingDDT', grC2: 'jumpNeck', fin: 'cutter', fin2: 'jumpingDDT',
        bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'reverseDDT', runA: 'runElbow', runB: 'runCrossbody', runC: 'runRana', ctrRun: 'catchArmDrag', cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerDropkick', topGr: 'topRana',
        gHeadA: 'legDropG', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'halfCrab', topDown: 'swanton', topStand: 'diveCrossbody', outDive: 'topeCon', spring: 'springLegDrop', taunt: 'tPoint' },
      moveNames: { cutter: 'Twist of Fate', swanton: 'Swanton Bomb', diveCrossbody: 'Whisper in the Wind', cornerDropkick: 'Poetry in Motion', legDropG: 'Leg Drop', topeCon: 'Senton to the Floor' },
      finMoves: ['swanton', 'diveCrossbody'],
      bio: 'Jeff Hardy, 2003 (the white-pants look). Finishers: Swanton Bomb, Twist of Fate, Whisper in the Wind. Signatures: Poetry in Motion, leg drop, sentons to the floor, mule kick, hurricanrana — face paint, arm sleeves and the arm-wave taunt.' },
    { name: 'Ultimo Dragon (2004)', nick: 'The Last Dragon', gender: 'm', heightCm: 173, weightKg: 84, align: 'face', style: 'Luchador', music: 'Last Dragon Rising',
      logic: Object.assign({}, LOG.fly, { highfly: 88, submission: 45, strikes: 62 }),
      stats: { power: 56, tech: 88, speed: 86, strike: 80, sub: 76, aerial: 90, tough: 72, stamina: 80, recovery: 80, charisma: 84 },
      finishers: ['Asai DDT (standing Shiranui)', 'Dragon Sleeper', 'Asai Moonsault', 'La Magistral cradle'],
      signatures: ['Dragon Bomb (running sitout powerbomb)', 'Cancun Tornado (corkscrew moonsault)', 'Spinning heel kick', 'Handspring back elbow', 'Hurricanrana', 'Dragon suplex'],
      // owner photos (ultimo-dragon-2004-a/b): luchador hood in holographic silver-blue with a white/silver dragon crest, matching sequinned shoulder
      // mantle with a V chest plate (entrance), bare chest, holographic silver-blue long tights with a white sash belt, black elbow pad, silver
      // wristbands, silver boots. No company name or logo.
      look: base({ build: 'athletic', skin: '#d29a70', head: 'round', hair: { style: 'bald', c1: '#1a1410', c2: '#1a1410' }, face: { style: 'luchamask', c1: '#8c9cb8', c2: '#e8eef4', c3: '#f4f6f8' },
        bottom: { style: 'tights', c1: '#8ea2c2', c2: '#f0f0f2', c3: '#4a6088', pattern: 'check' }, arms: { style: 'elbowpad', c1: '#141416' }, gloves: { style: 'wrist', c1: '#c8d0dc' }, boots: { style: 'tall', c1: '#c8d0dc', c2: '' },
        robe: { style: 'mantle', c1: '#5a78a6', c2: '#eef2f6' } }),
      entrance: { style: 'walk', pose: 'taunt1', light: '#3ac8ff', pyro: 'sparks', theme: 'Last Dragon Rising', beats: [{ at: 'stage', taunt: 'tRaise' }, { at: 'corner', taunt: 'tRaise' }] },
      moves: { strA: 'chop', strA2: 'palm', strB: 'spinHeelKick', strB2: 'superkick', strC: 'enzuigiri', strC2: 'roundhouse', grA: 'armDrag', grA2: 'snapmare', grB: 'frontRana', grB2: 'suplex', grC: 'sitoutBomb', grC2: 'neckbreaker', fin: 'jumpingDDT', fin2: 'sitoutBomb',
        bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'dragonSuplex', runA: 'handspringElbow', runB: 'runCrossbody', runC: 'runRana', ctrRun: 'catchArmDrag', cnA: 'cornerChops', cnC: 'cornerSuplex', cnRun: 'cornerDropkick', topGr: 'topRana',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'dragonSleeper', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'kneebar', topDown: 'corkscrew', topStand: 'diveCrossbody', outDive: 'outMoonsault', spring: 'springMoonsault', taunt: 'tRaise' },
      moveNames: { jumpingDDT: 'Asai DDT', dragonSleeper: 'Dragon Sleeper', outMoonsault: 'Asai Moonsault', sitoutBomb: 'Dragon Bomb', corkscrew: 'Cancun Tornado', schoolboy: 'La Magistral', handspringElbow: 'Handspring Back Elbow' },
      finMoves: ['dragonSleeper', 'outMoonsault'],
      bio: 'Ultimo Dragon, 2004 (holographic silver-blue gear with the sequinned shoulder mantle). Finishers: Asai DDT, Dragon Sleeper, Asai Moonsault, La Magistral. Signatures: Dragon Bomb, Cancun Tornado, spinning heel kick, handspring back elbow, hurricanrana.' },
    { name: 'DDP (TNA 2005)', nick: 'Diamond Dallas Page', gender: 'm', heightCm: 196, weightKg: 115, align: 'face', style: 'All-Rounder', music: 'Diamond Bang',
      logic: Object.assign({}, LOG.brawl, { taunt: 70 }),
      stats: { power: 74, tech: 76, speed: 66, strike: 76, sub: 56, aerial: 40, tough: 84, stamina: 80, recovery: 80, charisma: 92 },
      finishers: ['Diamond Cutter'],
      signatures: ['Discus clothesline', 'Pancake (flapjack)', 'Spinebuster', 'Belly-to-back suplex', '"Feel the Bang!" diamond hand sign'],
      // owner photos (ddp-tna-2005-a/b/c): dirty-blond short hair, short ginger-blond beard, tanned skin, tattoos on both upper arms/shoulders,
      // black sleeveless compression top, black leather-look pants with blue/white flame designs, black MMA gloves, black elbow pads.
      look: base({ build: 'athletic', skin: '#d8986e', head: 'square', hair: { style: 'short', c1: '#c4a06a', c2: '#d8b880' }, facial: { style: 'beard', c1: '#a8804e' },
        top: { style: 'tank', c1: '#141416', c2: '#141416', c3: '#141416' }, bottom: { style: 'pants', c1: '#18181c', c2: '#4a6ad8', c3: '#e8eef4', pattern: 'flame' },
        arms: { style: 'elbowpad', c1: '#141416' }, gloves: { style: 'mma', c1: '#18181a' }, boots: { style: 'tall', c1: '#121212', c2: '' }, tattoo: { style: 'sleeve', c1: '#2a4a5a' } }),
      entrance: { style: 'strut', pose: 'taunt1', light: '#2a8aff', pyro: 'both', theme: 'Diamond Bang', beats: [{ at: 'stage', taunt: 'tRaise', say: 'FEEL THE BANG!' }, { at: 'corner', taunt: 'tRaise', say: 'BANG!' }] },
      moves: { strA: 'punch', strA2: 'forearm', strB: 'discus', strB2: 'elbowStrike', strC: 'lariatS', strC2: 'bigBoot', grA: 'headlock', grA2: 'snapmare', grB: 'bodySlam', grB2: 'suplex', grC: 'spinebuster', grC2: 'cutter', fin: 'cutter', fin2: 'spinebuster',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'atomicDrop', runA: 'runElbow', runB: 'shoulderTackle', runC: 'runCutter', ctrRun: 'flapjack', cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerLariat', topGr: 'superplex',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveElbow', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tRaise' },
      moveNames: { cutter: 'Diamond Cutter', runCutter: 'Diamond Cutter', discus: 'Discus Clothesline', flapjack: 'Pancake' },
      finMoves: ['runCutter'],
      bio: 'Diamond Dallas Page in TNA, 2005. Finisher: the Diamond Cutter — out of nowhere, from any position. Signatures: discus clothesline, pancake, spinebuster, belly-to-back suplex; "Feel the Bang!" with the diamond hand sign.' },
    { name: 'Awesome Kong (TNA 2008)', nick: 'The Tenth Wonder of the World', gender: 'f', heightCm: 180, weightKg: 123, align: 'heel', style: 'Powerhouse', music: 'Kong Quake',
      logic: Object.assign({}, LOG.power, { aggression: 88, strikes: 60 }),
      stats: { power: 92, tech: 70, speed: 54, strike: 80, sub: 60, aerial: 40, tough: 92, stamina: 80, recovery: 78, charisma: 86 },
      finishers: ['Implant Buster (lifting double underhook facebuster)', 'Awesome Bomb (sitout powerbomb)', 'Awesome Splash (diving splash)'],
      signatures: ['Spinning backfist (uraken)', 'Body avalanche', 'Accordion rack', 'Argentine backbreaker', 'Camel clutch', 'Running crossbody'],
      // owner photos (awesome-kong-tna-2008-a/b/c): dark skin, long black braids, black leather gladiator armour — corset with silver flame motif
      // and studs, shoulder guards, studded leather strip skirt, black MMA gloves, black lace-up boots; thin silver necklace.
      look: base({ body: 'f', build: 'heavy', skin: '#4a2c20', head: 'round', hair: { style: 'braids', c1: '#121010', c2: '#3a2c24' },
        top: { style: 'corset', c1: '#2a2826', c2: '#b8b0a6', c3: '#a02a2a' }, bottom: { style: 'gladiator', c1: '#2a2826', c2: '#b8b0a6', c3: '#8a2a2a', pattern: 'solid' },
        gloves: { style: 'mma', c1: '#18181a' }, boots: { style: 'tall', c1: '#161616', c2: '' }, neck: { style: 'chain', c1: '#c9ced6' } }),
      entrance: { style: 'slow', pose: 'taunt2', light: '#ff2a2a', pyro: 'smoke', theme: 'Kong Quake', beats: [{ at: 'stage', taunt: 'tRoar' }, { at: 'corner', taunt: 'tRoar' }] },
      moves: { strA: 'punch', strA2: 'forearm', strB: 'discus', strB2: 'chop', strC: 'lariatS', strC2: 'headbuttS', grA: 'gutKnees', grA2: 'headlock', grB: 'bodySlam', grB2: 'sideSlam', grC: 'chokeslam', grC2: 'backbreaker', fin: 'underhookBuster', fin2: 'sitoutBomb',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'atomicDrop', runA: 'shoulderTackle', runB: 'runCrossbody', runC: 'runLariat', ctrRun: 'catchSlam', cnA: 'cornerPunches', cnC: 'cornerBomb', cnRun: 'cornerSplash', topGr: 'superplex',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'camelClutch', gLegA: 'stomps', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveSplash', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tRoar' },
      moveNames: { underhookBuster: 'Implant Buster', sitoutBomb: 'Awesome Bomb', diveSplash: 'Awesome Splash', discus: 'Spinning Backfist', cornerSplash: 'Body Avalanche', backbreaker: 'Argentine Backbreaker' },
      finMoves: ['diveSplash'],
      bio: 'Awesome Kong in TNA, 2008 (Knockouts Champion from January 2008). Finishers: Implant Buster, Awesome Bomb, Awesome Splash. Signatures: spinning backfist, body avalanche, accordion rack, Argentine backbreaker, camel clutch.' }
  ],
  teams: [],
  sources: () => `# Passport Pack (paid DLC, later release) — sources

Owner: Chase, 2026-12-29 (working name "DLC Pack 2", named **Passport Pack** by the owner the same day). Price $2.25 one-time; releases
after launch (sales switched off until the owner turns them on). Locked until the save owns it.

## Wrestlers (original pixel sprites set by eye from the owner's photos; photos are not in this repo)
- Giant Bernard (NJPW): giant-bernard-njpw-a/b/c. Billed 198 cm / 150 kg (NJPW-era billing: https://en.wikipedia.org/wiki/Bad_Intentions_(professional_wrestling),
  https://puroresuspirit.wordpress.com/njpw/giant-bernard). Moves: Bernard Driver (sitout reverse piledriver), Baldo Bomb (sitout chokebomb), Bernard Bomb,
  big splash, corner splash, bicycle kick, Train Wreck (https://puroresuspirit.wordpress.com/njpw/giant-bernard, https://www.thesmackdownhotel.com/wrestlers/matt-bloom-albert-tensai-giant-bernard).
- Jeff Hardy (2003), white-pants look: jeff-hardy-2003-a/b/c/d. Billed 6 ft 1 in / 225 lb (https://www.espn.com/wwe/story/_/id/19070223/wwe-profile-page-jeff-hardy).
  Moves: Swanton Bomb, Twist of Fate, Whisper in the Wind, Poetry in Motion, leg drop.
- Ultimo Dragon (2004): ultimo-dragon-2004-a/b. Billed 5 ft 8 in / 185 lb (https://en.wikipedia.org/wiki/%C3%9Altimo_Drag%C3%B3n). Moves: Asai DDT, Dragon Sleeper,
  Asai Moonsault, La Magistral, Dragon Bomb, Cancun Tornado (https://battledetectives.weebly.com/ultimo-dragon.html, https://www.thesmackdownhotel.com/wrestlers/ultimo-dragon).
- DDP (TNA 2005): ddp-tna-2005-a/b/c. Billed 6 ft 5 in / 253 lb (https://www.onlineworldofwrestling.com/profiles_old/d/diamond-dallas-page.html). Finisher: Diamond Cutter.
- Awesome Kong (TNA 2008): awesome-kong-tna-2008-a/b/c. Billed 5 ft 11 in / 272 lb (https://en.wikipedia.org/wiki/Awesome_Kong). Moves: Implant Buster (lifting
  double underhook facebuster), Awesome Bomb (sitout powerbomb), Awesome Splash (https://impact.fandom.com/wiki/Awesome_Kong, https://www.thesmackdownhotel.com/wrestlers/awesome-kong-kharma).
- All accessed 2026-12-29. No company names or logos on their gear. Themes are original generated chiptunes (never their real music).

## AEW ALL IN: London (2026) ring
- Ring, skirts, ropes, posts, barricades, stage, towers and stadium follow the owner's photos (arena-all-in-london-2026/IMG_1882-1886).
- ring/all-in-london.png: "ALL IN" cut out of the owner's ring-skirt photo (IMG_1882, perspective-flattened, white letters kept), "LONDON" cut out of the
  owner's LED-wall photo (IMG_1886, red letters kept; the skirt photo's LONDON is too small to separate) — stacked as on the skirts. Low-resolution sources.
- ring/aew-all-elite.png: the white ALL ELITE AEW WRESTLING logo cut out of the owner's ring-skirt photo (IMG_1882). Skirts, barricades, desk, steps.
- The photos show white ropes on black posts (not black ropes), so the ring uses white ropes + black posts/turnbuckles.
`
};
export default P;
