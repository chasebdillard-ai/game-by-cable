// Honor the Legacy Pack — FREE DLC, releases Fri April 2, 2027 (owner, Chase 2026-12-30; internal id 'dlc3', name players see:
// "Honor the Legacy Pack" = DLC3_NAME in src/data/dlc.js — rename it THERE; `name/label` here are only the data fallback).
// Six wrestlers from six eras (free agents like One More Run / Passport Pack: signable to any promotion once unlocked, no company of
// their own), three championship belts and the OVW Davis Arena (2026) ring. Locked until it is claimed free on the DLC screen, and it can
// only be claimed from its release date (DLC.released('dlc3')); before that it shows "Coming April 2, 2027". No price, no Square link, ever.
// Wrestler sprites are original pixel art matched by eye to the owner's photos (Hark workspace sources/dlc-3, never committed); billed
// heights/weights; real finishers/signatures of that era; no company names or logos on their gear; the era tag in a name is the promotion +
// year the owner gave (never the company the owner excludes, AGENTS.md). Belts are cut-outs of the owner's photos (never redrawn, never pixel
// art) and are never worn in matches (owner rule: carried to the ring, raised in the entrance, podium). The ring's OVW logo is the owner's file.
const OVW = 'data/packs/dlc3/ring/ovw-logo.png';
const K = '#141414';
const B = id => ({ photo: `data/packs/dlc3/belts/${id}.webp`, photoSmall: `data/packs/dlc3/belts/${id}-s.webp` });
const base = (o) => Object.assign({ head: 'round', hair: { style: 'short', c1: '#2a1a10', c2: '#2a1a10' }, facial: { style: 'none', c1: '#2a1a10' }, face: { style: 'none' }, top: { style: 'bare', c1: K, c2: K },
  arms: { style: 'bare', c1: K }, gloves: { style: 'none', c1: '#f0f0f0' }, knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: K, c2: '' }, tattoo: { style: 'none', c1: '#203050' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: '#c9ced6' } }, o);
const LOG = { power: { aggression: 74, strikes: 50, highfly: 10, submission: 25, weapons: 20, outside: 35, pinEager: 62, finisher: 80, taunt: 50, tag: 35 },
  tech: { aggression: 58, strikes: 52, highfly: 45, submission: 55, weapons: 20, outside: 45, pinEager: 55, finisher: 72, taunt: 45, tag: 50 },
  brawl: { aggression: 78, strikes: 66, highfly: 18, submission: 25, weapons: 55, outside: 55, pinEager: 55, finisher: 80, taunt: 50, tag: 40 } };

const P = {
  dlcPack: true, name: 'Honor the Legacy Pack', short: 'Honor the Legacy Pack', label: 'Honor the Legacy Pack', labelShort: 'LEGACY', freeAgents: true, asOf: '2026-12-30', free: true,
  colors: { primary: '#1a1c22', secondary: '#c9a24a' }, logo: null, logoPending: true,
  arenas: [{ id: 'dlc3-ovw-davis-arena-2026', name: 'OVW Davis Arena (2026)', sides: 4,
    // owner photos (sources/dlc-3/arena-ovw-davis-2026 a/b): small TV-studio arena in a warehouse (low ceiling, steel roof trusses and a lighting
    // grid, blue/purple wash, a few rows of seats + folding chairs), light grey-white canvas, white ropes, round silver steel posts with black
    // connectors, black turnbuckle pads, black skirts with the chrome OVW logo, black barricade sections with the OVW logo, truss tower stage
    mat: '#dcdedf', matLogo: '', matText: '', matWeave: true, matWear: 0.3,
    ropes: ['#eef0f2', '#eef0f2', '#eef0f2'], tapes: ['#d6d8da', '#d6d8da', '#d6d8da'], ropeType: 'twisted',
    posts: '#b9bdc3', postAccent: '#141416', postLogo: '', postStyle: 'round', pads: [K, K, K], padLogo: '', padStyle: 'felt', ringHeight: 'tall',
    apron: '#111216', apronText: '', apronLogo: OVW, apronLogoSide: OVW, apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#16161c', mats: '#1e1e26',
    barricade: '#16161a', barricadeTop: '#22222a', barricadeStyle: 'padded', barricadeLogo: OVW, barricadeText: '',
    crowd: 0.6, crowdRows: 4, crowdColors: ['#202028', '#2c2c38', '#3a4a8a', '#e8e8ee', '#5a3a6a', '#7a6a58', '#141418'],
    stage: '#0c0c12', stageAccent: '#5a4aff', stageLogo: OVW, stageText: '', deskLogo: OVW, stepsLogo: OVW,
    light: 0.82, lightColor: '#eef0ff', venue: 'soundstage', timeOfDay: 'night', houseLights: 0.08, wash: '#4a3cff', haze: 0.18 }],
  belts: [
    { id: 'dlc3-roh-world-2012', name: 'ROH World Championship (2012)', short: 'ROH World', photoPlate: 0.6, artFlag: 'replica photo',
      photoNote: 'small owner photo (552×343) of what looks like a replica on a white background; cut out as it is, nothing redrawn' },
    { id: 'dlc3-ovw-heavyweight-modern', name: 'OVW Heavyweight Championship (Modern)', short: 'OVW Heavyweight', photoPlate: 0.44 },
    { id: 'dlc3-ovw-heavyweight-classic', name: 'OVW Heavyweight Championship (Classic)', short: 'OVW Heavyweight (Classic)', photoPlate: 0.34,
      photoNote: 'owner photo on a grey blanket: both strap ends run out of the frame, so they end straight (not invented)' }
  ].map(b => Object.assign(b, B(b.id))),
  wrestlers: [
    { name: 'Sting (AEW 2026)', nick: 'The Icon', gender: 'm', heightCm: 188, weightKg: 113, align: 'face', style: 'All-Rounder', music: 'Rafters Crow',
      logic: Object.assign({}, LOG.brawl, { weapons: 40, highfly: 30, taunt: 60 }),
      stats: { power: 76, tech: 76, speed: 58, strike: 76, sub: 76, aerial: 62, tough: 90, stamina: 66, recovery: 74, charisma: 99 },
      finishers: ['Scorpion Death Drop (inverted DDT)', 'Scorpion Deathlock'],
      signatures: ['Stinger Splash', 'Diving splash', 'Diving crossbody', 'Punch combination', 'Pointing the bat to the rafters'],
      // owner photos (sting-aew-2026-a/b): white face paint with a black band through the eyes and thin black streaks up the forehead and down
      // the cheeks, slicked-back grey hair, full white beard + moustache with a black painted centre stripe down the chin, fair skin; in the ring
      // a black tee with a white scorpion print, black jeans, black gloves, black boots, an olive-grey bomber jacket over it (entrance). No logos.
      look: base({ build: 'athletic', skin: '#e2ae8c', head: 'long', hair: { style: 'slick', c1: '#b9b7b2', c2: '#d6d4ce' }, facial: { style: 'longbeard', c1: '#ecebe6', c2: '#161616' },
        face: { style: 'crowpaint', c1: '#f2f2f0', c2: '#141414' }, top: { style: 'tee', c1: '#141416', c2: '#ececea', c3: '#ececea', pattern: 'chestprint' },
        bottom: { style: 'jeans', c1: '#18181c', c2: '#18181c', c3: '#18181c', pattern: 'solid' }, gloves: { style: 'fingerless', c1: '#121214' }, boots: { style: 'tall', c1: '#121212', c2: '' },
        robe: { style: 'jacket', c1: '#3e4338', c2: '#2c3028' } }),
      entrance: { style: 'slow', pose: 'taunt3', light: '#dfe4ff', pyro: 'smoke', theme: 'Rafters Crow', beats: [{ at: 'stage', taunt: 'tPoint' }, { at: 'corner', taunt: 'tPoint', say: "IT'S SHOWTIME!" }] },
      moves: { strA: 'punch', strA2: 'jab', strB: 'forearm', strB2: 'elbowStrike', strC: 'lariatS', strC2: 'bigBoot', grA: 'headlock', grA2: 'snapmare', grB: 'bodySlam', grB2: 'suplex', grC: 'pressSlam', grC2: 'neckbreaker', fin: 'reverseDDT', fin2: 'suplex',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'reverseDDT', runA: 'runElbow', runB: 'shoulderTackle', runC: 'runLariat', ctrRun: 'backBodyDrop', cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerSplash', topGr: 'superplex',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'sharpshooter', topDown: 'diveSplash', topStand: 'diveCrossbody', outDive: 'plancha', taunt: 'tPoint' },
      moveNames: { reverseDDT: 'Scorpion Death Drop', sharpshooter: 'Scorpion Deathlock', cornerSplash: 'Stinger Splash', diveSplash: 'Diving Splash', pressSlam: 'Press Slam' },
      finMoves: ['sharpshooter'],
      bio: 'Sting in AEW (2026 look: the crow face paint, grey hair and painted white beard). Finishers: Scorpion Death Drop, Scorpion Deathlock. Signatures: Stinger Splash, diving splash, diving crossbody — and the bat pointed to the rafters.' },
    { name: 'Eddie Guerrero (2005)', nick: 'Latino Heat', gender: 'm', heightCm: 173, weightKg: 100, align: 'face', style: 'Technician', music: 'El Paso Lowrider',
      logic: Object.assign({}, LOG.tech, { highfly: 70, weapons: 35, taunt: 65 }),
      stats: { power: 66, tech: 94, speed: 84, strike: 74, sub: 80, aerial: 86, tough: 84, stamina: 86, recovery: 82, charisma: 97 },
      finishers: ['Frog Splash', 'Lasso from El Paso (inverted cloverleaf)', 'Three Amigos (three rolling vertical suplexes)'],
      signatures: ['Brainbuster', 'Tornado DDT', 'Hilo (somersault senton)', 'Slingshot senton', 'Dropkick', 'Shimmy taunt'],
      // owner photos (eddie-guerrero-2005-a/b): tanned brown skin, tousled frosted dark-blond hair, dark moustache + goatee, muscular, black tights
      // with teal-to-purple flame panels down both legs, black elbow pads, white taped wrists; black kneepads + boots (his usual gear, below the
      // frame). Entrance: a black tee (the slogan on the photo tee is left off). No company name or logo.
      look: base({ build: 'athletic', skin: '#c88a5e', head: 'square', hair: { style: 'short', c1: '#a4865a', c2: '#ceb07c' }, facial: { style: 'goatee', c1: '#2a1c14' },
        bottom: { style: 'tights', c1: '#121214', c2: '#2aaeb4', c3: '#6a3cb8', pattern: 'longflame' }, arms: { style: 'elbowpad', c1: '#141414' }, gloves: { style: 'tape', c1: '#f2f2ee' },
        knees: { style: 'pads', c1: K, c2: K }, boots: { style: 'tall', c1: '#121212', c2: '' }, robe: { style: 'tee', c1: '#141416', c2: '#141416' } }),
      entrance: { style: 'strut', pose: 'taunt3', light: '#2ab0c8', pyro: 'sparks', theme: 'El Paso Lowrider', beats: [{ at: 'stage', taunt: 'tCrowd', say: 'LATINO HEAT!' }, { at: 'corner', taunt: 'tPoint' }] },
      moves: { strA: 'punch', strA2: 'chop', strB: 'dropkickS', strB2: 'forearm', strC: 'enzuigiri', strC2: 'elbowStrike', grA: 'armDrag', grA2: 'snapmare', grB: 'suplex', grB2: 'hiptoss', grC: 'brainbuster', grC2: 'neckbreaker', fin: 'threeAmigos', fin2: 'brainbuster',
        bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'german', runA: 'runElbow', runB: 'runCrossbody', runC: 'runDDT', ctrRun: 'dropToehold', cnA: 'cornerChops', cnC: 'cornerSuplex', cnRun: 'cornerDropkick', topGr: 'superplex',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'crossface', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'texasCloverleaf', topDown: 'frogSplash', topStand: 'diveCrossbody', outDive: 'topeCon', spring: 'springCrossbody', taunt: 'tCrowd' },
      moveNames: { frogSplash: 'Frog Splash', texasCloverleaf: 'Lasso from El Paso', threeAmigos: 'Three Amigos', brainbuster: 'Brainbuster', runDDT: 'Tornado DDT', topeCon: 'Hilo' },
      finMoves: ['frogSplash', 'texasCloverleaf'],
      bio: 'Eddie Guerrero, 2005 (the black tights with the teal-to-purple flames). Finishers: Frog Splash, Lasso from El Paso, Three Amigos. Signatures: brainbuster, tornado DDT, hilo, slingshot senton — lie, cheat and steal to win.' },
    { name: 'Jay Briscoe (ROH 2014)', nick: 'Dem Boys', gender: 'm', heightCm: 185, weightKg: 105, align: 'face', style: 'Brawler', music: 'Sandy Fork Stomp',
      logic: Object.assign({}, LOG.brawl, { aggression: 82 }),
      stats: { power: 80, tech: 76, speed: 66, strike: 82, sub: 52, aerial: 52, tough: 92, stamina: 84, recovery: 82, charisma: 86 },
      finishers: ['Jay Driller (double underhook piledriver)', 'Death Valley Driver'],
      signatures: ['Neckbreaker', 'Spinebuster', 'Ace Crusher', 'Diving leg drop', 'Cannonball', 'Rolling elbow', 'Lariat'],
      // owner photos (jay-briscoe-roh-2014-a/b): shaved head under a black paisley bandana band, big dark-brown full beard, fair skin, tattoos down
      // both arms (cross on the upper arm, forearm ink) and script across the stomach, black hand wraps, dark woodland-camo pants, black boots.
      look: base({ build: 'athletic', skin: '#e2ad8a', head: 'round', hair: { style: 'bald', c1: '#3a2a20', c2: '#3a2a20' }, hat: { style: 'wrap', c1: '#141416', c2: '#e8e8e8' },
        facial: { style: 'fullbeard', c1: '#3a2618' }, tattoo: { style: 'sleeve', c1: '#2a3040' },
        bottom: { style: 'pants', c1: '#3e4030', c2: '#1c1e16', c3: '#5e5e44', pattern: 'camo' }, gloves: { style: 'fingerless', c1: '#121214' }, boots: { style: 'tall', c1: '#121212', c2: '' } }),
      entrance: { style: 'walk', pose: 'taunt3', light: '#ff3a2a', pyro: 'sparks', theme: 'Sandy Fork Stomp', beats: [{ at: 'stage', taunt: 'tPoint', say: 'MAN UP!' }, { at: 'corner', taunt: 'tRoar' }] },
      moves: { strA: 'punch', strA2: 'forearm', strB: 'rollingElbow', strB2: 'elbowStrike', strC: 'lariatS', strC2: 'bigBoot', grA: 'headlock', grA2: 'gutKnees', grB: 'neckbreaker', grB2: 'suplex', grC: 'spinebuster', grC2: 'cutter', fin: 'underhookDriver', fin2: 'deathValley',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'german', runA: 'runElbow', runB: 'runBoot', runC: 'runLariat', ctrRun: 'catchSpine', cnA: 'cornerPunches', cnC: 'cornerBomb', cnRun: 'cornerSplash', topGr: 'superplex',
        gHeadA: 'stomps', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveLegDrop', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tPoint' },
      moveNames: { underhookDriver: 'Jay Driller', deathValley: 'Death Valley Driver', cutter: 'Ace Crusher', diveLegDrop: 'Diving Leg Drop', cornerSplash: 'Cannonball', lariatS: 'Lariat' },
      finMoves: [],
      bio: 'Jay Briscoe in ROH, 2014 (ROH World Champion again from September 6, 2014). Finishers: Jay Driller, Death Valley Driver. Signatures: neckbreaker, spinebuster, Ace Crusher, diving leg drop, cannonball, rolling elbow. Man up.' },
    { name: 'Kevin Steen (ROH 2014)', nick: 'Mr. Wrestling', gender: 'm', heightCm: 183, weightKg: 109, align: 'face', style: 'Brawler', music: 'Mr. Wrestling Riot',
      logic: Object.assign({}, LOG.brawl, { highfly: 30, submission: 35 }),
      stats: { power: 80, tech: 82, speed: 62, strike: 80, sub: 64, aerial: 56, tough: 90, stamina: 82, recovery: 84, charisma: 92 },
      finishers: ['Package Piledriver', 'F-Cinq (fireman\'s carry spinning facebuster)', 'Sharpshooter'],
      signatures: ['Pop-up powerbomb', 'Cannonball', 'Steenton Bomb (top-rope senton)', 'Fisherman buster', 'Superkick', 'Sleeper suplex'],
      // owner photos (kevin-steen-roh-2014-a/b): stocky, short dark-brown hair, short full beard, fair skin, forearm ink, black sleeveless tee with a
      // red-and-white chest print (the words are left off), long black shorts with a white side stripe, white taped wrists, black kneepads + boots.
      look: base({ build: 'heavy', skin: '#e6b08e', head: 'round', hair: { style: 'short', c1: '#3a2818', c2: '#3a2818' }, facial: { style: 'beard', c1: '#4a3220' },
        top: { style: 'tank', c1: '#141416', c2: '#d42a2a', c3: '#f0f0f0', pattern: 'chestprint' }, bottom: { style: 'shorts', c1: '#141416', c2: '#f0f0f0', c3: '#141416', pattern: 'side' },
        gloves: { style: 'tape', c1: '#f2f2ee' }, knees: { style: 'pads', c1: K, c2: K }, boots: { style: 'tall', c1: '#121212', c2: '' }, tattoo: { style: 'forearm', c1: '#2a3040' } }),
      entrance: { style: 'walk', pose: 'taunt2', light: '#ff2a2a', pyro: 'smoke', theme: 'Mr. Wrestling Riot', beats: [{ at: 'stage', taunt: 'tCrowd' }, { at: 'corner', taunt: 'tRaise' }] },
      moves: { strA: 'punch', strA2: 'chop', strB: 'superkick', strB2: 'forearm', strC: 'enzuigiri', strC2: 'lariatS', grA: 'headlock', grA2: 'snapmare', grB: 'fishermanBuster', grB2: 'suplex', grC: 'powerbomb', grC2: 'neckbreaker', fin: 'packageDriver', fin2: 'f5',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'german', runA: 'runElbow', runB: 'shoulderTackle', runC: 'runLariat', ctrRun: 'catchSlam', cnA: 'cornerChops', cnC: 'cornerBomb', cnRun: 'cornerSplash', topGr: 'superplex',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'crossface', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'sharpshooter', topDown: 'swanton', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tCrowd' },
      moveNames: { packageDriver: 'Package Piledriver', f5: 'F-Cinq', sharpshooter: 'Sharpshooter', powerbomb: 'Pop-up Powerbomb', cornerSplash: 'Cannonball', swanton: 'Steenton Bomb', fishermanBuster: 'Fisherman Buster', superkick: 'Superkick' },
      finMoves: ['sharpshooter'],
      bio: 'Kevin Steen in ROH, 2014 ("Mr. Wrestling", before he left in August 2014). Finishers: Package Piledriver, F-Cinq, Sharpshooter. Signatures: pop-up powerbomb, cannonball, Steenton Bomb, fisherman buster, superkick.' },
    { name: 'The Prototype (OVW 2001)', nick: 'The Prototype of the Perfect Man', gender: 'm', heightCm: 185, weightKg: 109, align: 'heel', style: 'Powerhouse', music: 'Prototype Protocol',
      logic: Object.assign({}, LOG.power, { taunt: 60 }),
      stats: { power: 90, tech: 70, speed: 66, strike: 70, sub: 50, aerial: 40, tough: 86, stamina: 84, recovery: 80, charisma: 82 },
      finishers: ['Protobomb (spin-out powerbomb)'],
      signatures: ['Stalling vertical suplex', 'Spinebuster', 'Running one-handed bulldog', 'The Throwback (running neckbreaker)', 'Running shoulder block', 'Dropkick', 'Fisherman buster'],
      // owner photos (the-prototype-ovw-2001-a/b): bodybuilder physique, bronzed tan, dark hair slicked back on top with the sides shaved, clean
      // shaven, plain black trunks with a green band at the leg openings, black-and-green wristbands; black kneepads + boots (below the frame).
      look: base({ build: 'muscle', skin: '#d8986e', head: 'square', hair: { style: 'sidecut', c1: '#22160e', c2: '#22160e' },
        bottom: { style: 'trunks', c1: '#141414', c2: '#2a9a4a', c3: '#141414', pattern: 'trim' }, gloves: { style: 'stripes', c1: '#141414', c2: '#2a9a4a', c3: '#141414' },
        knees: { style: 'pads', c1: K, c2: K }, boots: { style: 'tall', c1: '#121212', c2: '' } }),
      entrance: { style: 'slow', pose: 'taunt2', light: '#3aff7a', pyro: 'sparks', theme: 'Prototype Protocol', beats: [{ at: 'stage', taunt: 'tFlex' }, { at: 'corner', taunt: 'tFlex' }] },
      moves: { strA: 'punch', strA2: 'forearm', strB: 'dropkickS', strB2: 'elbowStrike', strC: 'lariatS', strC2: 'bigBoot', grA: 'headlock', grA2: 'gutKnees', grB: 'delayedSuplex', grB2: 'bodySlam', grC: 'spinebuster', grC2: 'fishermanBuster', fin: 'spinoutBomb', fin2: 'delayedSuplex',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'atomicDrop', runA: 'shoulderTackle', runB: 'bulldog', runC: 'runNeck', ctrRun: 'catchSpine', cnA: 'cornerShoulders', cnC: 'cornerBomb', cnRun: 'cornerSplash', topGr: 'superplex',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveElbow', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tFlex' },
      moveNames: { spinoutBomb: 'Protobomb', delayedSuplex: 'Stalling Suplex', bulldog: 'One-Handed Bulldog', runNeck: 'The Throwback', shoulderTackle: 'Shoulder Block' },
      finMoves: [],
      bio: 'The Prototype in OVW, 2001 ("50% man, 50% machine"; OVW Southern Tag Team Champion with Rico that summer). Finisher: the Protobomb (spin-out powerbomb). Signatures: stalling suplex, spinebuster, one-handed bulldog, the Throwback, shoulder block.' },
    { name: 'Kal Herro (OVW 2026)', nick: 'The Fanny Pack Kid', gender: 'm', heightCm: 183, weightKg: 91, align: 'face', style: 'Technician', music: 'Grafton Hero',
      logic: Object.assign({}, LOG.tech, { strikes: 62 }),
      stats: { power: 66, tech: 82, speed: 80, strike: 80, sub: 62, aerial: 64, tough: 78, stamina: 84, recovery: 80, charisma: 80 },
      finishers: ['Fanny Pack Knee (running knee)', "Hero's Journey (knee strike)"],
      signatures: ['Superman forearm', 'Arm drag', 'Double DDT', 'Clothesline', 'Body slam', 'Arm work'],
      // owner photos (kal-herro-ovw-2026-a/b): olive skin, long wavy dark-brown hair, short full beard, hairy chest, black low-cut singlet with a
      // beaded front panel, one black arm sleeve, white taped wrists, black kneepads, black boots (the boot lettering is left off).
      look: base({ build: 'athletic', skin: '#cf9a74', head: 'long', hair: { style: 'shoulder', c1: '#1e1510', c2: '#2c2018' }, facial: { style: 'beard', c1: '#2a1c14' },
        top: { style: 'singlet', c1: '#141416', c2: '#34343c', c3: '#141416' }, bottom: { style: 'trunks', c1: '#141416', c2: '#34343c', c3: '#141416', pattern: 'solid' }, arms: { style: 'onesleeve', c1: '#141416' },
        gloves: { style: 'tape', c1: '#f2f2ee' }, knees: { style: 'pads', c1: K, c2: K }, boots: { style: 'tall', c1: '#121212', c2: '' } }),
      entrance: { style: 'walk', pose: 'taunt1', light: '#8a4aff', pyro: 'sparks', theme: 'Grafton Hero', beats: [{ at: 'stage', taunt: 'tRaise' }, { at: 'corner', taunt: 'tPoint' }] },
      moves: { strA: 'punch', strA2: 'chop', strB: 'forearm', strB2: 'dropkickS', strC: 'kneeStrike', strC2: 'enzuigiri', grA: 'armDrag', grA2: 'headlock', grB: 'bodySlam', grB2: 'suplex', grC: 'ddt', grC2: 'neckbreaker', fin: 'ddt', fin2: 'kneeStrike',
        bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'german', runA: 'runElbow', runB: 'runLariat', runC: 'runKnee', ctrRun: 'catchArmDrag', cnA: 'cornerChops', cnC: 'cornerSuplex', cnRun: 'cornerKnee', topGr: 'superplex',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'armbar', topDown: 'diveElbow', topStand: 'diveCrossbody', outDive: 'plancha', taunt: 'tRaise' },
      moveNames: { runKnee: 'Fanny Pack Knee', kneeStrike: "Hero's Journey", runElbow: 'Superman Forearm', runLariat: 'Clothesline' },
      finMoves: ['runKnee', 'kneeStrike'],
      bio: 'Kal Herro in OVW, 2026 (second-generation, OVW Heavyweight Champion in 2025-26). Finishers: Fanny Pack Knee, Hero\'s Journey knee strike. Signatures: Superman forearm, arm drags, double DDT, clotheslines — technical arm work.' }
  ],
  teams: [],
  sources: () => `# Honor the Legacy Pack (free DLC, releases April 2, 2027) — sources

Owner: Chase, 2026-12-30 (working id dlc3; named **Honor the Legacy Pack** by the owner the same day). FREE — no price, no payment link;
locked until claimed on the DLC screen, and it can only be claimed from its release date (Fri April 2, 2027).

## Wrestlers (original pixel sprites set by eye from the owner's photos; photos are not in this repo)
- Sting (AEW 2026): sting-aew-2026-a/b. Billed 6 ft 2 in / 250 lb (https://en.wikipedia.org/wiki/Sting_(wrestler)). Scorpion Death Drop, Scorpion Deathlock, Stinger Splash.
- Eddie Guerrero (2005): eddie-guerrero-2005-a/b. Billed 5 ft 8 in / 220 lb (https://en.wikipedia.org/wiki/Eddie_Guerrero). Frog Splash, Lasso from El Paso, Three Amigos,
  brainbuster, tornado DDT, hilo. Three Amigos is drawn as three rolling vertical suplexes (new move threeAmigos).
- Jay Briscoe (ROH 2014): jay-briscoe-roh-2014-a/b. Billed 6 ft 1 in / 231 lb (https://en.wikipedia.org/wiki/Jay_Briscoe, https://www.thesmackdownhotel.com/wrestlers/jay-briscoe).
  Jay Driller (double underhook piledriver, new move underhookDriver), Death Valley Driver, Crucible, cannonball, diving leg drop (https://www.cagematch.net/?id=2&nr=814).
- Kevin Steen (ROH 2014): kevin-steen-roh-2014-a/b. Billed 6 ft 0 in / 240 lb (ROH roster page, https://web.archive.org/web/20130630000719/http:/www.rohwrestling.com/wrestlers/roster/kevin-steen;
  https://en.wikipedia.org/wiki/Kevin_Owens). Package Piledriver, F-Cinq, Sharpshooter, pop-up powerbomb, cannonball, Steenton Bomb
  (https://www.thesmackdownhotel.com/wrestlers/kevin-owens, 2014 ROH TV/PPV reports on insidepulse.com, cagesideseats.com, wrestleview.com).
- The Prototype (OVW 2001): the-prototype-ovw-2001-a/b. Billed 6 ft 1 in / 240 lb (2002 billing, https://www.thesmackdownhotel.com/wrestlers/john-cena).
  Protobomb = spin-out powerbomb (new move spinoutBomb) (https://www.complex.com/sports/a/kevin-wong/switch-finishing-movies,
  https://web.archive.org/web/20080417201115/http:/www.upw.com/superstars/prototype.htm); stalling suplex, spinebuster, one-handed bulldog, Throwback
  (https://www.onlineworldofwrestling.com/profiles_old/j/john-cena.html).
- Kal Herro (OVW 2026): kal-herro-ovw-2026-a/b. Billed 6 ft 0 in / 200 lb (https://wrestlingprofiles.com/wrestler/kal-herro, https://prowrestling.fandom.com/wiki/Kal_Herro).
  Fanny Pack Knee (https://ovwrestling.com/kalherro), Superman Forearm + Hero's Journey knee strike (https://ovwrestling.com/news/no-rest-for-the-wicked-2025-full-results-amp-breakdown).
- All accessed 2026-12-30. No company names or logos on their gear (photo slogans/lettering left off). Themes are original generated chiptunes (never their real music).

## Championships (cut-outs of the owner's photos — never redrawn, never pixel art; never worn in matches)
- ROH World Championship (2012): belts/roh-world-2012.jpeg (small, 552×343; looks like a replica on a white background — artFlag).
- OVW Heavyweight Championship (Modern): belts/ovw-heavyweight-modern.webp (owner file already transparent).
- OVW Heavyweight Championship (Classic): belts/ovw-heavyweight-classic-b.jpeg (full belt on a grey blanket; -a is a close-up of the same plate, used as a check).

## OVW Davis Arena (2026) ring
- Ring, skirts, ropes, posts, barricades, studio and lighting follow the owner's photos (arena-ovw-davis-2026/a.jpeg, b.jpeg): white ropes, round silver
  posts, black pads, light canvas, black skirts with the chrome OVW logo, black barricades with the logo, warehouse TV studio with a blue/purple wash.
- ring/ovw-logo.png: the owner's OVW logo file (arena-ovw-davis-2026/c.png), trimmed — skirts, barricades, LED screen, desk, steps.
`
};
export default P;
