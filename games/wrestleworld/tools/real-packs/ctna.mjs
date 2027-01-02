// Total Nonstop Pack — FREE DLC pack (owner, Chase 2026-12-29; internal id 'ctna', name players see: "Total Nonstop Pack").
// Classic TNA ONLY (owner 2026-12-30): five classic championships (2007-era belts; the current TNA titles are in the base game's TNA pack), the
// iMPACT! Zone (2007) six-sided ring, Team 3D (TNA 2007), Rampage Jackson (TNA 2013) and Abyss (TNA 2005 + TNA 2010, two wrestlers). Available Day 1 (base-game launch, Fri 2027-01-22 5:00 PM ET):
// free to claim on the DLC screen from the first boot of the game (src/data/dlc.js PACKS.ctna, `free: true`); nothing in it is usable before the claim.
// Belts are clean cut-outs of the owner's photos (Hark workspace sources/belts/classic-tna, never committed),
// logos on the ring/screen are cut-outs of the owner's 2007 photos (sources/classic-tna-arena). Wrestler sprites are original
// pixel art matched by eye to the owner's 2007 photos (sources/classic-tna-wrestlers); real 2007 finishers/signatures.
const L = 'data/packs/ctna/logo.png', IMPACT07 = 'data/packs/ctna/ring/impact-2007.png', PAD = 'data/packs/ctna/ring/post-pad.png';
const K = '#141414';
const B = id => ({ photo: `data/packs/ctna/belts/${id}.webp`, photoSmall: `data/packs/ctna/belts/${id}-s.webp` });
const LOG = { aggression: 72, strikes: 60, highfly: 8, submission: 10, weapons: 85, outside: 55, pinEager: 60, finisher: 80, taunt: 55, tag: 55 };

const P = {
  dlcPack: true, name: 'Total Nonstop Pack', short: 'Total Nonstop Pack', asOf: '2026-12-29', free: true,
  colors: { primary: '#d0202a', secondary: '#d8b45a' }, logo: 'logo.png',
  arenas: [{ id: 'ctna-impact-zone-2007', name: 'iMPACT! Zone (2007)', sides: 6,
    // owner's 2007 iMPACT! Zone photos: six-sided ring, light grey canvas, red ropes, black posts carrying the vertical TNAWRESTLING.COM
    // pads, black skirts with the classic gold/red TNA logo, steel barricades, dark studio with truss lights and the iMPACT! LED screen
    mat: '#c9cac6', matLogo: '', matText: '', matWeave: true, matWear: 0.35,
    ropes: ['#c8202a', '#c8202a', '#c8202a'], tapes: ['#1a1a1a', '#1a1a1a', '#1a1a1a'], ropeType: 'twisted',
    posts: '#121214', postAccent: '', postLogo: PAD, postStyle: 'square',
    pads: ['#141414', '#141414', '#141414'], padLogo: '', padStyle: 'long', ringHeight: 'tall',
    apron: '#0e0e10', apronText: '', apronLogo: L, apronLogoSide: L, apronTrim: '', apronSides: null, skirtFolds: true,
    floor: '#16161a', mats: '#1c1c22',
    barricade: '#8e939a', barricadeTop: '#b8bcc2', barricadeStyle: 'steel', barricadeLogo: '', barricadeText: '',
    crowd: 0.8, crowdColors: ['#202028', '#2c2c36', '#d0202a', '#e8e8e8', '#3a3a48', '#5a4a3a'],
    stage: '#0c0c10', stageAccent: '#d0202a', stageLogo: IMPACT07, stageText: '', deskLogo: L, stepsLogo: L,
    light: 0.78, lightColor: '#eaf0ff', venue: 'soundstage', timeOfDay: 'night', houseLights: 0.05, wash: '#3a46c8', haze: 0.22 }],
  belts: [
    { id: 'ctna-world-heavyweight-2007', name: 'TNA World Heavyweight Championship (2007-2011)', short: 'World Heavyweight', photoPlate: 0.62,
      photoNote: 'owner photo: watermark and clear acrylic stand removed (the stand legs crossed the strap; that strap was filled from the strap beside it)' },
    { id: 'ctna-x-division-2007', name: 'TNA X Division Championship (2007-2013)', short: 'X Division', photoPlate: 0.46 },
    { id: 'ctna-world-tag-2007', name: 'TNA World Tag Team Championship (2007-2017)', short: 'World Tag', teamSize: 2, photoPlate: 0.36,
      photoNote: 'owner photo: both strap ends run out of the frame, so they end straight' },
    { id: 'ctna-knockouts-2007', name: 'TNA Knockouts Championship (2007-2017)', short: 'Knockouts', women: true, photoPlate: 0.5,
      photoNote: 'small owner photo (335×200, black background): strap ends cropped by the frame are left as they are (not invented); a 1-strap-wide stub at the left frame edge was trimmed' },
    { id: 'ctna-legends-2008', name: 'TNA Legends Championship (2008-2010)', short: 'Legends', photoPlate: 0.38 }
  ].map(b => Object.assign(b, B(b.id))),
  wrestlers: [
    { name: 'Brother Ray (TNA 2007)', nick: 'Team 3D', gender: 'm', heightCm: 193, weightKg: 125, align: 'heel', style: 'Brawler', music: 'Get The Tables',
      logic: Object.assign({}, LOG, { aggression: 80, taunt: 65 }), favWeapon: 'table', tableCall: 'DEVON… GET THE TABLES!',
      stats: { power: 84, tech: 70, speed: 54, strike: 78, sub: 50, aerial: 38, tough: 88, stamina: 76, recovery: 78, charisma: 90 },
      finishers: ['Bubba Bomb (full nelson bomb)', '3D – Dudley Death Drop (with Brother Devon)', 'Bubba Cutter'],
      signatures: ['Powerbomb through a table', 'Punch combination + bionic elbow', 'Senton', 'Side slam', 'Big boot', 'German suplex', 'Body slam'],
      // owner photo: heavyset, very short dark hair (shaved sides, short on top), dark goatee/short beard, black 'Team 3D' tee with a
      // white/red print, black-white-red-white striped wristbands. Lower half not in the photo: black pants + black boots (his 2007 ring gear).
      look: { build: 'heavy', skin: '#e4ac8c', head: 'square', hair: { style: 'faux', c1: '#3a2c22', c2: '#3a2c22' }, facial: { style: 'beard', c1: '#3e2e22' }, face: { style: 'none' },
        top: { style: 'tee', c1: K, c2: '#f0f0ee', c3: '#c81e28', pattern: 'chestprint' }, bottom: { style: 'pants', c1: '#18181a', c2: '#18181a', c3: '#18181a', pattern: 'solid' },
        arms: { style: 'bare', c1: K }, gloves: { style: 'stripes', c1: '#f2f2ee', c2: '#c81e28', c3: K }, knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: '#121212', c2: '' },
        tattoo: { style: 'none', c1: '#203050' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: '#d4b860' } },
      entrance: { style: 'walk', pose: 'taunt2', light: '#ff2a2a', pyro: 'sparks', theme: 'Get The Tables',
        beats: [{ at: 'stage', taunt: 'tCrowd', say: 'TEAM 3D!' }, { at: 'corner', taunt: 'tPoint', say: 'DEVON… GET THE TABLES!' }] },
      moves: { strA: 'jab', strA2: 'punch', strB: 'elbowStrike', strB2: 'forearm', strC: 'bigBoot', strC2: 'lariatS', grA: 'headlock', grA2: 'gutKnees', grB: 'bodySlam', grB2: 'sideSlam', grC: 'powerbomb', grC2: 'german', fin: 'highBomb', fin2: 'powerbomb',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'atomicDrop', runA: 'runElbow', runB: 'shoulderTackle', runC: 'runCutter', ctrRun: 'catchSlam', cnA: 'cornerPunches', cnC: 'cornerBomb', cnRun: 'cornerSplash', topGr: 'superplex',
        gHeadA: 'groundPunch', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'stomps', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveSplash', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tCrowd' },
      moveNames: { highBomb: 'Bubba Bomb', runCutter: 'Bubba Cutter', powerbomb: 'Powerbomb', elbowStrike: 'Bionic Elbow', diveSplash: 'Senton' },
      finMoves: ['runCutter'],
      bio: 'Brother Ray of Team 3D, TNA 2007 (NWA World Tag Team Champions with Brother Devon from Lockdown, April 15 2007). Finishers: Bubba Bomb, the 3D (Dudley Death Drop) with Devon, Bubba Cutter. Signatures: powerbomb through a table ("Devon… get the tables!"), punch combination with a bionic elbow, senton, side slam, big boot.' },
    { name: 'Brother Devon (TNA 2007)', nick: 'Team 3D', gender: 'm', heightCm: 188, weightKg: 122, align: 'heel', style: 'Brawler', music: 'Get The Tables',
      logic: Object.assign({}, LOG, { strikes: 66, tag: 60 }), favWeapon: 'table', tableCall: 'GET THE TABLES!',
      stats: { power: 80, tech: 70, speed: 62, strike: 76, sub: 48, aerial: 44, tough: 84, stamina: 80, recovery: 78, charisma: 84 },
      finishers: ['3D – Dudley Death Drop (with Brother Ray)', 'Saving Grace (inverted DDT)', 'Spinebuster'],
      signatures: ['"Wassup!" diving headbutt', 'Spinning back elbow', 'Leaping shoulder block', 'Powerslam', 'Flapjack (the 3D set-up)', 'Getting the tables'],
      // owner photo: muscular, bald, goatee, gold chain necklace, black sleeveless 'Team 3D' tank (yellow/white print), black pants,
      // white tape on both forearms/wrists, tattoo on the upper arm.
      look: { build: 'muscle', skin: '#5e3c2a', head: 'round', hair: { style: 'bald', c1: '#1a1410', c2: '#1a1410' }, facial: { style: 'goatee', c1: '#16110e' }, face: { style: 'none' },
        top: { style: 'tank', c1: K, c2: '#f2cc3a', c3: '#f2f2ee', pattern: 'chestprint' }, bottom: { style: 'pants', c1: '#151517', c2: '#151517', c3: '#151517', pattern: 'solid' },
        arms: { style: 'tape', c1: '#f2f2ee' }, gloves: { style: 'tape', c1: '#f2f2ee' }, knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: '#121212', c2: '' },
        tattoo: { style: 'tribal', c1: '#101418' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'chain', c1: '#d8be66' } },
      entrance: { style: 'walk', pose: 'taunt1', light: '#ff2a2a', pyro: 'sparks', theme: 'Get The Tables',
        beats: [{ at: 'stage', taunt: 'tPoint', say: 'WASSUP!' }, { at: 'corner', taunt: 'tFlex', say: 'TEAM 3D!' }] },
      moves: { strA: 'jab', strA2: 'punch', strB: 'rollingElbow', strB2: 'forearm', strC: 'headbuttS', strC2: 'uppercut', grA: 'headlock', grA2: 'snapmare', grB: 'scoopSlam', grB2: 'suplex', grC: 'spinebuster', grC2: 'neckbreaker', fin: 'reverseDDT', fin2: 'spinebuster',
        bkA: 'backRake', bkB: 'backSuplex', bkC: 'reverseDDT', runA: 'shoulderTackle', runB: 'runElbow', runC: 'runPowerslam', ctrRun: 'flapjack', cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerShoulders', topGr: 'superplex',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveHeadbutt', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tPoint' },
      moveNames: { reverseDDT: 'Saving Grace', diveHeadbutt: '"Wassup!" Diving Headbutt', rollingElbow: 'Spinning Back Elbow', shoulderTackle: 'Leaping Shoulder Block', flapjack: 'Flapjack (3D set-up)' },
      finMoves: ['diveHeadbutt'],
      bio: 'Brother Devon of Team 3D, TNA 2007 (NWA World Tag Team Champions with Brother Ray from Lockdown, April 15 2007). Finishers: the 3D (Dudley Death Drop) with Ray, Saving Grace, spinebuster. Signatures: the "Wassup!" diving headbutt, spinning back elbow, leaping shoulder block, powerslam — and getting the tables.' }
    ,
    { name: 'Rampage Jackson (TNA 2013)', nick: 'Rampage', gender: 'm', heightCm: 185, weightKg: 120, align: 'face', style: 'Shooter', music: 'Rampage Howl',
      logic: { aggression: 82, strikes: 80, highfly: 2, submission: 30, weapons: 10, outside: 35, pinEager: 62, finisher: 82, taunt: 55, tag: 40 },
      stats: { power: 88, tech: 62, speed: 64, strike: 90, sub: 66, aerial: 22, tough: 90, stamina: 78, recovery: 76, charisma: 86 },
      finishers: ['Powerbomb (his trademark slam)', 'Ground and pound'],
      signatures: ['Hooks / uppercut combinations', 'Knee strikes', 'Body slam', 'Belly-to-belly slam', 'Double-leg takedown', 'Spinebuster', 'Rear naked choke', 'Howl to the crowd'],
      // owner photos (TNA 2013 debut card + ringside): very muscular heavyweight, short buzzed hair, short beard, tattoos on both upper
      // arms and forearms, black sleeveless tee with the camo-trimmed white logo print, camo cargo pants, black boots. The big silver
      // chain is worn only for the entrance (entrance.look) — never in the match, never a weapon or a belt.
      look: { build: 'muscle', skin: '#6a4430', head: 'square', hair: { style: 'buzz', c1: '#16110e', c2: '#16110e' }, facial: { style: 'beard', c1: '#16110e' }, face: { style: 'none' },
        top: { style: 'tank', c1: K, c2: '#ecece6', c3: '#5c6a44', pattern: 'chestprint' }, bottom: { style: 'pants', c1: '#6e6a4c', c2: '#3c4430', c3: '#9a8e6c', pattern: 'camo' },
        arms: { style: 'bare', c1: K }, gloves: { style: 'none', c1: '#f2f2ee' }, knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: '#141414', c2: '' },
        tattoo: { style: 'sleeve', c1: '#14181c' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: '#c9ced6' } },
      entrance: { style: 'slow', pose: 'taunt2', light: '#3a7aff', pyro: 'smoke', theme: 'Rampage Howl', look: { neck: { style: 'bigchain', c1: '#c9ced6' } },
        beats: [{ at: 'stage', taunt: 'tRoar', say: 'AWOOOOO!' }, { at: 'corner', taunt: 'tRoar', say: 'AWOOOOO!' }] },
      moves: { strA: 'jab', strA2: 'punch', strB: 'uppercut', strB2: 'kneeStrike', strC: 'roundhouse', strC2: 'lowKick', grA: 'gutKnees', grA2: 'headlock', grB: 'bodySlam', grB2: 'bellyToBelly', grC: 'spinebuster', grC2: 'powerslam', fin: 'powerbomb', fin2: 'highBomb',
        bkA: 'backRake', bkB: 'german', bkC: 'backSuplex', runA: 'shoulderTackle', runB: 'runKnee', runC: 'spear', ctrRun: 'catchSlam', cnA: 'cornerPunches', cnC: 'cornerBomb', cnRun: 'cornerKnee', topGr: 'superplex',
        gHeadA: 'groundPunch', gHeadB: 'liftUp', gHeadC: 'rearChoke', gLegA: 'soccerKick', gLegB: 'liftUp', gLegC: 'kimura', topDown: 'diveSplash', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tRoar' },
      moveNames: { powerbomb: 'Rampage Powerbomb', highBomb: 'Rampage Slam', groundPunch: 'Ground and Pound', spear: 'Double-Leg Takedown', rearChoke: 'Rear Naked Choke' },
      finMoves: ['groundPunch'],
      bio: 'Quinton "Rampage" Jackson, TNA 2013 (debuted on iMPACT! in June 2013). MMA brawler: hooks, uppercuts and knees, big slams, takedowns and ground-and-pound; the powerbomb is his trademark slam. Comes out howling with his big chain (entrance only).' }
    ,
    // Abyss — two separate wrestlers (owner, Chase 2026-12-30), looks set by eye from the owner's photos (Hark workspace
    // ww-abyss/sources/abyss-tna-2005 (2) + abyss-tna-2010 (1), never committed). Billed 6 ft 8 in / 350 lb.
    { name: 'Abyss (TNA 2005)', nick: 'The Monster', gender: 'm', heightCm: 203, weightKg: 159, align: 'heel', style: 'Hardcore', music: 'Black Hole Dirge',
      logic: Object.assign({}, LOG, { aggression: 88, strikes: 62, highfly: 6, submission: 12, weapons: 92, outside: 62, pinEager: 58, finisher: 84, taunt: 40, tag: 40 }), favWeapon: 'tacks', weaponCall: 'THUMBTACKS!',
      stats: { power: 92, tech: 50, speed: 44, strike: 74, sub: 38, aerial: 30, tough: 97, stamina: 80, recovery: 84, charisma: 80 },
      finishers: ['Black Hole Slam (spinning side slam)', 'Shock Treatment (sitout Argentine backbreaker rack drop)'],
      signatures: ['Chokeslam', 'Running corner body avalanche', 'Gorilla press drop', 'Overhead belly-to-belly suplex', 'Sidewalk slam', 'Big boot', 'Spear', 'Bear hug', 'Diving splash', 'Twisting chinlock', 'Thumbtacks (his weapon of choice)'],
      // owner photos (TNA 2005, a: entrance with chains, b: arms crossed at ringside): huge curly brown mane past the shoulders, black face
      // mask from the forehead to under the mouth with a red stitched mouth panel (chin free), black sleeveless shirt open in a deep V with
      // a grey lace strip down the front and studs round the armholes, tribal tattoos on both upper arms + a forearm, fair skin, big heavy frame.
      // Lower half not in the photos: black pants + black boots (his 2005 ring gear). The steel chains are an entrance-only prop.
      look: { build: 'heavy', belly: 0.2, skin: '#e2ae8c', head: 'square', hair: { style: 'mane', c1: '#4a2e1c', c2: '#7a5234' }, facial: { style: 'none', c1: '#4a2e1c' },
        face: { style: 'stitchmask', c1: '#17191a', c2: '#b8202a', c3: '#33403a' },
        top: { style: 'vest', c1: '#121212', c2: '#55585c', c3: '#9a9ea4', pattern: 'vneck' }, bottom: { style: 'pants', c1: '#141416', c2: '#141416', c3: '#141416', pattern: 'solid' },
        arms: { style: 'bare', c1: K }, gloves: { style: 'none', c1: K }, knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: '#101010', c2: '' },
        tattoo: { style: 'tribalarms', c1: '#16181c' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: '#c4c8ce' } },
      entrance: { style: 'slow', pose: 'taunt2', light: '#c8141e', pyro: 'smoke', theme: 'Black Hole Dirge', look: { neck: { style: 'bigchain', c1: '#c4c8ce' } },
        beats: [{ at: 'stage', taunt: 'tRoar' }, { at: 'corner', taunt: 'tRoar' }] },
      moves: { strA: 'punch', strA2: 'headbuttS', strB: 'forearm', strB2: 'eyePoke', strC: 'bigBoot', strC2: 'lariatS', grA: 'headlock', grA2: 'bearhug', grB: 'sideSlam', grB2: 'bodySlam', grC: 'chokeslam', grC2: 'pressSlam', fin: 'blackHoleSlam', fin2: 'shockTreatment',
        bkA: 'backRake', bkB: 'atomicDrop', bkC: 'backSuplex', runA: 'shoulderTackle', runB: 'runLariat', runC: 'spear', ctrRun: 'catchSpinSlam', cnA: 'cornerPunches', cnC: 'cornerBomb', cnRun: 'cornerSplash', topGr: 'avalancheBomb',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'halfCrab', topDown: 'diveSplash', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tRoar' },
      moveNames: { blackHoleSlam: 'Black Hole Slam', shockTreatment: 'Shock Treatment', catchSpinSlam: 'Black Hole Slam (on the run)', sideSlam: 'Sidewalk Slam', pressSlam: 'Gorilla Press Drop', cornerSplash: 'Corner Body Avalanche', runLariat: 'Leaping Clothesline', sleeperG: 'Twisting Chinlock', avalancheBomb: 'Top-Rope Powerbomb' },
      finMoves: ['shockTreatment'],
      bio: 'Abyss, "The Monster", TNA 2005 (beat Jeff Hardy in Full Metal Mayhem at Against All Odds for a title contract; managed by James Mitchell from June; Monster\'s Ball II at Bound for Glory; the Barbed Wire Massacre with Sabu in December). Finishers: the Black Hole Slam and Shock Treatment. Signatures: chokeslam, corner body avalanche, gorilla press drop, big boot, spear, diving splash — and a bag of thumbtacks from under the ring. Walks out slowly with his steel chains.' },
    { name: 'Abyss (TNA 2010)', nick: 'The Monster', gender: 'm', heightCm: 203, weightKg: 159, align: 'heel', style: 'Hardcore', music: 'Monster Unchained',
      logic: Object.assign({}, LOG, { aggression: 86, strikes: 62, highfly: 5, submission: 10, weapons: 92, outside: 60, pinEager: 60, finisher: 84, taunt: 45, tag: 40 }), favWeapon: 'tube', weaponSkin: 'janice', weaponCall: 'JANICE!',
      stats: { power: 93, tech: 50, speed: 42, strike: 74, sub: 36, aerial: 26, tough: 97, stamina: 78, recovery: 84, charisma: 84 },
      finishers: ['Black Hole Slam (spinning side slam)', 'Shock Treatment (sitout Argentine backbreaker rack drop)'],
      signatures: ['Chokeslam', 'Running corner body avalanche', 'Gorilla press drop', 'Sidewalk slam', 'Big boot', 'Spear', 'Bear hug', 'Diving splash', 'Twisting chinlock', 'Janice (his nail-studded board, named July 2010)'],
      // owner photo (TNA 2010, walking out): long straight dark-brown hair past the shoulders, black mask over the forehead, eyes and nose
      // (skin showing round the eyes), mouth + jaw free with a reddish-brown goatee, black sleeveless shirt with white piping round the V
      // collar and armholes and his white symbol on the left chest, black leather pants with a blue/white stripe down the side, tribal
      // tattoos on both arms (upper arm + forearm), fair skin, heavy build with a big belly.
      look: { build: 'super', belly: 0.25, skin: '#e4b192', head: 'square', hair: { style: 'long', c1: '#241912', c2: '#4a3626' }, facial: { style: 'goatee', c1: '#6a4630' },
        face: { style: 'nosemask', c1: '#141414', c2: '#2a2a2a', c3: '#141414' },
        top: { style: 'tank', c1: '#141414', c2: '#ecece8', c3: '#ecece8', pattern: 'abyss10' }, bottom: { style: 'pants', c1: '#18181a', c2: '#18181a', c3: '#3a4682', pattern: 'piping' },
        arms: { style: 'bare', c1: K }, gloves: { style: 'none', c1: K }, knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: '#101010', c2: '' },
        tattoo: { style: 'tribalarms', c1: '#16181c' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: '#c4c8ce' } },
      entrance: { style: 'slow', pose: 'taunt2', light: '#c8141e', pyro: 'both', theme: 'Monster Unchained',
        beats: [{ at: 'stage', taunt: 'tRoar' }, { at: 'corner', taunt: 'tPoint', say: 'YOU!' }] },
      moves: { strA: 'punch', strA2: 'headbuttS', strB: 'forearm', strB2: 'eyePoke', strC: 'bigBoot', strC2: 'lariatS', grA: 'headlock', grA2: 'bearhug', grB: 'sideSlam', grB2: 'bodySlam', grC: 'chokeslam', grC2: 'pressSlam', fin: 'blackHoleSlam', fin2: 'shockTreatment',
        bkA: 'backRake', bkB: 'atomicDrop', bkC: 'backSuplex', runA: 'shoulderTackle', runB: 'runLariat', runC: 'spear', ctrRun: 'catchSpinSlam', cnA: 'cornerPunches', cnC: 'cornerBomb', cnRun: 'cornerSplash', topGr: 'avalancheBomb',
        gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'halfCrab', topDown: 'diveSplash', topStand: 'axeHandle', outDive: 'plancha', taunt: 'tPoint' },
      moveNames: { blackHoleSlam: 'Black Hole Slam', shockTreatment: 'Shock Treatment', catchSpinSlam: 'Black Hole Slam (on the run)', sideSlam: 'Sidewalk Slam', pressSlam: 'Gorilla Press Drop', cornerSplash: 'Corner Body Avalanche', runLariat: 'Leaping Clothesline', sleeperG: 'Twisting Chinlock', avalancheBomb: 'Top-Rope Powerbomb' },
      finMoves: ['shockTreatment'],
      bio: 'Abyss, "The Monster", TNA 2010 (former NWA World Heavyweight Champion, 2006-07; the Stairway to Janice match with Rob Van Dam, August 2010; joined Immortal at Bound for Glory 2010). Finishers: the Black Hole Slam and Shock Treatment. Signatures: chokeslam, corner body avalanche, gorilla press drop, big boot, spear — and Janice, the nail-studded board he named in July 2010.' }
  ],
  teams: [{ name: 'Team 3D (TNA 2007)', kind: 'tag', members: ['Brother Ray (TNA 2007)', 'Brother Devon (TNA 2007)'], finisher: '3D – Dudley Death Drop' }],
  sources: () => `# Total Nonstop Pack (free DLC) — sources

Owner: Chase, 2026-12-29 ("Classic TNA Championship Pack", renamed by the owner to **Total Nonstop Pack** the same day). Free; available Day 1
(base-game launch): the player claims it on the DLC screen (GET IT FREE).

## Championship belts (photo cut-outs; the photos are not in this repo)
- TNA World Heavyweight (2007-2011), X Division (2007-2013), World Tag Team (2007-2017), Knockouts (2007-2017), Legends (2008-2010):
  owner photos sent 2026-12-29, cut out with rembg (isnet) + tools/belt-cutout/edgeclean.py. World Heavyweight: seller watermark and
  the clear acrylic stand removed. Knockouts: small photo with cropped strap ends (left as they are, not invented).
- Classic belts only (owner 2026-12-30): the current TNA titles (World, X Division, World Tag Team, Knockouts World Tag, ...) are in the
  base game's TNA pack, not here.

## iMPACT! Zone (2007)
- Ring, posts, pads, skirts, barricades, screen and lighting follow the owner's 2007 iMPACT! Zone photos (IMG_1850, IMG_1852, IMG_1853).
- logo.png = the classic TOTAL NONSTOP ACTION / TNA / WRESTLING logo, cut out of the owner's IMG_1856 (white background removed).
- ring/impact-2007.png = the 2007 TNA iMPACT! show logo, cut out of the owner's IMG_1857 (black background removed). On the stage LED screen.
- ring/post-pad.png = the vertical TNAWRESTLING.COM corner-post pad, cropped from the owner's IMG_1853 (front face of the near post).

## Team 3D (TNA 2007)
- Looks: original pixel sprites set by eye from the owner's photos (brother-ray-tna-2007.jpeg, brother-devon-tna-2007.webp).
- Billed size: Brother Ray 6 ft 4 in / 276 lb (Online World of Wrestling TNA-era profile https://www.onlineworldofwrestling.com/profiles_old/b/brother-ray.html);
  Brother Devon 6 ft 2 in / 269 lb (https://en.wikipedia.org/wiki/D-Von_Dudley). Accessed 2026-12-29.
- Moves: 3D / Dudley Death Drop (flapjack + cutter), Bubba Bomb, Bubba Cutter, Saving Grace, "Wassup!" headbutt, spinning back elbow,
  leaping shoulder block, tables: https://impact.fandom.com/wiki/Team_3D, https://www.onlineworldofwrestling.com/profiles_old/b/brother-devon.html,
  https://www.thesmackdownhotel.com/wrestlers/bubba-ray-dudley-bully-ray (accessed 2026-12-29). Titles: NWA World Tag Team Champions from TNA Lockdown, April 15 2007.
- Theme "Get The Tables" is an original generated chiptune (never their real music).

## Rampage Jackson (TNA 2013)
- Look: original pixel sprite set by eye from the owner's photos (rampage-jackson-tna-2013-a.jpeg, -b.jpeg): buzzed hair, short beard, tattoos on both arms,
  black sleeveless logo tee with camo trim, camo cargo pants; the big silver chain is an entrance-only prop.
- Size 6 ft 1 in / 265 lb (https://en.wikipedia.org/wiki/Rampage_Jackson infobox, accessed 2026-12-29; no TNA-billed figure found). TNA debut June 2013.
- Style: MMA brawler — strikes, slams, takedowns, ground-and-pound; the powerbomb slam is his trademark. Theme "Rampage Howl" is an original chiptune.

## Abyss (TNA 2005) and Abyss (TNA 2010) — two separate wrestlers (owner, 2026-12-30)
- Looks: original pixel sprites set by eye from the owner's photos (abyss-tna-2005: IMG_1953 entrance with chains + IMG_1954 arms crossed
  at ringside; abyss-tna-2010: IMG_1952 walking out). The photos are not in this repo.
  - 2005: huge curly brown mane past the shoulders (new hair style "mane"); black face mask from the forehead to under the mouth with a
    red stitched mouth panel, chin free (new face style "stitchmask"); black sleeveless shirt open in a deep V with a grey lace strip and
    studs round the armholes (top pattern "vneck"); tribal tattoos on both arms (tattoo "tribalarms"). Lower half not in the photos:
    black pants + boots (his 2005 ring gear). The steel chains are an entrance-only prop (entrance look).
  - 2010: long straight dark-brown hair; black mask over the forehead, eyes and nose with skin round the eyes, mouth + jaw free, reddish
    goatee (face style "nosemask"); black sleeveless shirt with white piping round the V collar and his white symbol on the chest (top
    pattern "abyss10"); black leather pants with a blue side stripe (pattern "piping"); heavier build.
- Size 6 ft 8 in / 350 lb as billed by TNA (https://en.wikipedia.org/wiki/Abyss_(wrestler) infobox; https://impact.fandom.com/wiki/Abyss,
  accessed 2026-12-30).
- Moves (https://impact.fandom.com/wiki/Abyss, https://www.thesmackdownhotel.com/wrestlers/abyss-chris-parks, accessed 2026-12-30):
  finishers Black Hole Slam (spinning side slam; new move "blackHoleSlam" + the catch on a running opponent "catchSpinSlam") and Shock
  Treatment (sitout Argentine backbreaker rack drop; new move "shockTreatment") — both used from 2003 on, so in both versions;
  signatures chokeslam, running corner body avalanche, gorilla press drop, sidewalk slam, big boot, spear, bear hug, diving splash,
  twisting chinlock, top-rope powerbomb.
- Weapons: thumbtacks for 2005 (favWeapon tacks); Janice for 2010 — the nail-studded 2x4 he named in July 2010
  (https://wrestlelore.com/wrestlers/abyss/ — named July 2010, Stairway to Janice match August 12 2010 — accessed 2026-12-30; the game's under-ring "tube" drawn as Janice, weaponSkin janice).
  The owner called it a barbed-wire bat; Janice is a nail board, drawn that way.
- Themes "Black Hole Dirge" (2005) and "Monster Unchained" (2010) are original chiptunes (never his real music).
`
};
export default P;
