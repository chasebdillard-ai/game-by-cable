// WWE Pack DLC — Umaga (WWE 2009) (owner, Chase 2027-01-02: "Finally, Umaga (WWE 2009)."). Look set BY EYE against the owner's photos
// (Hark workspace sources/wwe-roster/umaga-wwe2009/ IMG_2178–2182, never committed; never auto colour sampling). Select-screen portrait =
// cut-out of IMG_2181 (owner's "accuracy first" rule, as for Cena/Cardona). The SAMOA stomach lettering is drawn for the game (not a photo).
// Billed size, his real finisher and signature moves of that run; the theme is an ORIGINAL track in the spirit of his tribal-drum entrance
// (his real 2009 theme is licensed). Respectful portrayal: no in-game text about his passing.
const GEAR = f => 'data/packs/wwe/gear/' + f;
const K = '#141416';
export const UMAGA = { name: 'Umaga (WWE 2009)', nick: 'The Samoan Bulldozer', gender: 'm', heightCm: 193, weightKg: 159, align: 'heel', style: 'Powerhouse', music: 'Island Warpath',
  logic: { aggression: 84, strikes: 62, highfly: 10, submission: 18, weapons: 20, outside: 40, pinEager: 60, finisher: 88, taunt: 56, tag: 35 },
  // a 350 lb wrecking ball who moved fast for his size: power + toughness at the top, little technique or high-flying
  stats: { power: 90, tech: 52, speed: 54, strike: 80, sub: 42, aerial: 32, tough: 92, stamina: 74, recovery: 78, charisma: 82 },
  finishers: ['Samoan Spike (taped-thumb thrust to the throat)', 'Samoan Splash (diving splash)'],
  signatures: ['Running hip attack in the corner ("Samoan Wrecking Ball")', 'Running hip attack', 'Samoan drop', 'Headbutts', 'Savate kick', 'Superkick', 'Running crossbody', 'Nerve hold'],
  // owner photos: IMG_2181 (studio, full upper body — face paint, tattoos, tape, tights top), IMG_2178 (in the ring: tights with white lettering,
  // black forearm band), IMG_2179 + IMG_2180 (entrance: SAMOA across the stomach; IMG_2180's red tights are a different night), IMG_2182 (vs
  // CM Punk, 2009: bare feet, black shin/ankle wraps, tights to below the knee with a white tribal print on the calf). Very heavy build with a big
  // belly, warm tan skin; long black twisted braids from a parted scalp; black Samoan face paint (forehead chevrons, a band down over each eye
  // curling onto the cheeks, nose-bridge stripes, hooks on the jaw), thin moustache + chin strip; big amber bead necklace; tribal on the shoulders
  // and upper chest, a red/black centre-chest piece, SAMOA on the stomach, banded Samoan sleeves on the forearms, a portrait on one forearm,
  // tattooed hands; right hand taped white wrist→mid forearm with the THUMB taped (the Samoan Spike); black tape on the left wrist/forearm;
  // black tights (red lettering in IMG_2181, white in IMG_2178) down the thigh.
  look: { build: 'super', belly: 1, skin: '#bf8459', head: 'wide', eyes: '#2a1a10', hair: { style: 'twistbraids', c1: '#121012', c2: '#2e2826' },
    facial: { style: 'goatee', c1: '#151214' }, face: { style: 'tribalpaint', c1: '#0f0f11', hd: 'umaga' }, hat: { style: 'none' },
    top: { style: 'bare', c1: K, c2: K }, arms: { style: 'bare', c1: K }, gloves: { style: 'spike', c1: '#f0eee8', far: '#141416' },
    bottom: { style: 'tights', c1: '#121214', c2: '#121214', c3: '#c4202a', c4: '#e6e6e2', pattern: 'umaga', len: 0.3 },
    knees: { style: 'legwarmers', c1: '#141416', c2: K, from: 0.58 }, boots: { style: 'bare', c1: K, c2: '' },
    tattoo: { style: 'samoan', c1: '#141418', c2: '#8a2020' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'beads', c1: '#d0661c', c2: '#2a140a' },
    decals: [{ src: GEAR('umaga-samoa-belly.webp'), lo: GEAR('umaga-samoa-belly-lo.webp'), slot: 'chest', size: 1, w: 1.35, h: 0.34, at: 0.34, off: 2.9, kind: 'print' }] },
  portrait: 'data/packs/wwe/portraits/umaga-wwe2009.webp',
  entrance: { style: 'slow', pose: 'taunt2', light: '#c8281c', pyro: 'smoke', theme: 'Island Warpath',
    beats: [{ at: 'stage', taunt: 'tStompShake' }, { at: 'corner', taunt: 'tThumbUp' }, { at: 'corner', taunt: 'tStompShake' }] },
  moves: { strA: 'headbuttS', strA2: 'punch', strB: 'superkick', strB2: 'roundhouse', strC: 'lariatS', strC2: 'kneeStrike',
    grA: 'headlock', grA2: 'gutKnees', grB: 'samoanDrop', grB2: 'bodySlam', grC: 'samoanDrop', grC2: 'powerslam', fin: 'thumbThrust', fin2: 'thumbThrust',
    bkA: 'backRake', bkB: 'atomicDrop', bkC: 'sleeperS', runA: 'runHipAttack', runB: 'runCrossbody', runC: 'shoulderTackle', ctrRun: 'catchSlam',
    cnA: 'cornerShoulders', cnC: 'cornerSuplex', cnRun: 'cornerHipAttack', topGr: 'superplex',
    gHeadA: 'stomps', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'splashG', gLegB: 'liftUp', gLegC: 'legStomp', topDown: 'diveSplash', topStand: 'diveCrossbody', outDive: 'plancha', taunt: 'tThumbUp' },
  moveNames: { thumbThrust: 'Samoan Spike', diveSplash: 'Samoan Splash', cornerHipAttack: 'Samoan Wrecking Ball', runHipAttack: 'Running Hip Attack', samoanDrop: 'Samoan Drop',
    roundhouse: 'Savate Kick', superkick: 'Superkick', headbuttS: 'Headbutt', runCrossbody: 'Running Crossbody', sleeperS: 'Nerve Hold', sleeperG: 'Nerve Hold', splashG: 'Body Splash',
    tThumbUp: 'Raised Thumb', tStompShake: 'Stomp + Head Shakes' },
  finMoves: ['thumbThrust', 'diveSplash'],
  bio: 'Umaga on SmackDown, 2009: back from a knee injury in January with a new entrance theme, then a spring feud with CM Punk — beat him at Judgment Day, lost a Samoan Strap match at Extreme Rules. "The Samoan Bulldozer", billed from the Isle of Samoa at 6 ft 4 in / 350 lb; two-time Intercontinental Champion. Finisher: the Samoan Spike. Signatures: the running hip attack in the corner, Samoan drop, superkick, savate kick, diving splash.' };

export const UMAGA_SOURCES = `
- Umaga (WWE 2009): owner photos sources/wwe-roster/umaga-wwe2009/IMG_2178–IMG_2182 (IMG_2182 = vs CM Punk, 2009; IMG_2180's red tights are another
  night and not used). Billed 6 ft 4 in / 350 lb, "The Isle of Samoa"; 2009 = SmackDown: returned Jan 30 2009 with a new theme, feud with CM Punk (won at
  Judgment Day May 17, lost the Samoan Strap match at Extreme Rules Jun 7 — his last WWE match); manager Armando Estrada was 2006–07 only, so no manager in
  2009 (https://en.wikipedia.org/wiki/Umaga_(wrestler), https://www.thesmackdownhotel.com/wrestlers/umaga). Finisher Samoan Spike (thumb thrust to the
  throat), Samoan Splash (diving splash) (thesmackdownhotel). Select-screen portrait = cut-out of IMG_2181 (portraits/umaga-wwe2009.webp); the SAMOA
  stomach lettering (gear/umaga-samoa-belly*.webp) is drawn for the game. Theme "Island Warpath" is an original tribal-drum track (his real 2009 theme
  is licensed). Accessed 2027-01-02.
`;
