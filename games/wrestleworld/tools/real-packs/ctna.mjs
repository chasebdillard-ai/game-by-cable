// Total Nonstop Pack — FREE DLC pack (owner, Chase 2026-12-29; internal id 'ctna', name players see: "Total Nonstop Pack").
// Classic TNA: eight championships (the 2007-era belts + the 2024-design belts the TNA pack used until 2026-12-29), the
// iMPACT! Zone (2007) six-sided ring, Team 3D (TNA 2007) and Rampage Jackson (TNA 2013). Locked like One More Run until the player unlocks it — for free —
// on the DLC screen (src/data/dlc.js PACKS.ctna, `free: true`); nothing in it is usable before that.
// Belts are clean cut-outs of the owner's photos (Hark workspace sources/belts/classic-tna, never committed; the three 2024-design cut-outs came from the old dlc-staging/classic-tna/ folder, now removed),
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
    { id: 'ctna-legends-2008', name: 'TNA Legends Championship (2008-2010)', short: 'Legends', photoPlate: 0.38 },
    { id: 'ctna-world-2024', name: 'TNA World Championship (2024 design)', short: 'World (2024)', photoPlate: 0.5, photoNote: 'the TNA pack\'s World belt cut-out until 2026-12-29' },
    { id: 'ctna-x-division-2024', name: 'TNA X Division Championship (2024 design)', short: 'X Division (2024)', photoPlate: 0.6, photoNote: 'close-up photo: centre plate + inner side plates (the TNA pack\'s X Division cut-out until 2026-12-29)' },
    { id: 'ctna-world-tag-2024', name: 'TNA World Tag Team Championship (2024 design)', short: 'World Tag (2024)', teamSize: 2, photoPlate: 0.5, photoNote: 'the TNA pack\'s World Tag cut-out until 2026-12-29' }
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
  ],
  teams: [{ name: 'Team 3D (TNA 2007)', kind: 'tag', members: ['Brother Ray (TNA 2007)', 'Brother Devon (TNA 2007)'], finisher: '3D – Dudley Death Drop' }],
  sources: () => `# Total Nonstop Pack (free DLC) — sources

Owner: Chase, 2026-12-29 ("Classic TNA Championship Pack", renamed by the owner to **Total Nonstop Pack** the same day). Free; locked until
the player unlocks it on the DLC screen.

## Championship belts (photo cut-outs; the photos are not in this repo)
- TNA World Heavyweight (2007-2011), X Division (2007-2013), World Tag Team (2007-2017), Knockouts (2007-2017), Legends (2008-2010):
  owner photos sent 2026-12-29, cut out with rembg (isnet) + tools/belt-cutout/edgeclean.py. World Heavyweight: seller watermark and
  the clear acrylic stand removed. Knockouts: small photo with cropped strap ends (left as they are, not invented).
- TNA World / X Division / World Tag Team (2024 design): the TNA pack's cut-outs until the owner's new photos replaced them on
  2026-12-29 (kept in dlc-staging/classic-tna/ until this pack).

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
`
};
export default P;
