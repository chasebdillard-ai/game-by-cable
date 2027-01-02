// WWE Pack DLC — wrestlers (owner, Chase 2027-01-02). Each look is set BY EYE against the owner's photos (Hark workspace
// sources/wwe-roster/<wrestler>/, never committed; never auto colour sampling). Owner decision 2027-01-02 ("accuracy first"): printed gear
// art (Cena's farewell-tour tee, Cardona's trunks) is a cut-out of the owner's own photo (data/packs/wwe/gear/*.webp), shown as a look decal;
// everything else is the normal sprite parts. Billed heights/weights; real finishers/signatures of that exact run; themes are ORIGINAL
// tracks in the style of their real (licensed) themes (audio/music/tracks.js), never the real recordings.
const K = '#141416';
const GEAR = f => 'data/packs/wwe/gear/' + f;
const base = (o) => Object.assign({ head: 'square', hair: { style: 'short', c1: '#2a1a10', c2: '#2a1a10' }, facial: { style: 'none', c1: '#2a1a10' }, face: { style: 'none' }, top: { style: 'bare', c1: K, c2: K },
  arms: { style: 'bare', c1: K }, gloves: { style: 'none', c1: '#f0f0f0' }, knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: K, c2: '' }, tattoo: { style: 'none', c1: '#203050' },
  legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: '#c9ced6' }, decals: [] }, o);

export const CENA = { name: 'John Cena (RR 2025)', nick: 'The Greatest of All Time', gender: 'm', heightCm: 185, weightKg: 114, align: 'face', style: 'Powerhouse', music: 'Last Salute',
  logic: { aggression: 66, strikes: 55, highfly: 8, submission: 38, weapons: 10, outside: 30, pinEager: 60, finisher: 86, taunt: 62, tag: 45 },
  // marquee / legend level (17-time world champion, 2025 farewell tour): power + toughness + the comeback (recovery) + charisma at the top
  stats: { power: 92, tech: 74, speed: 64, strike: 78, sub: 76, aerial: 36, tough: 94, stamina: 90, recovery: 93, charisma: 99 },
  finishers: ['Attitude Adjustment (fireman\'s carry takeover slam)', 'STF (stepover toehold facelock)'],
  signatures: ['Five Knuckle Shuffle ("You Can\'t See Me")', 'Flying shoulder blocks', 'Spin-out powerbomb', 'Side slam', 'Top-rope leg drop', 'Clothesline', 'Corner back elbow'],
  // owner photos IMG_2158/2159 (entrance, Lucas Oil Stadium, Feb 1 2025) + IMG_2161 (in the ring that night) + IMG_2162 (shoes/socks only:
  // that photo is his Dec 13 2025 final match, not the Rumble). In the ring: shirt off, very muscular, fair skin with a light tan, short dark-brown
  // hair (short sides, a little longer swept back on top), clean shaven; mid-blue faded denim jorts to just above the knee with a navy/white/red
  // striped belt; white armband on the upper left arm (blue "THE LAST TIME IS NOW" lettering); blue wristband on the right wrist, white on the
  // left; black knee pads; grey sneakers (shoes not visible in the Rumble photos — from the Dec 2025 photo). Entrance: royal-blue tee, the
  // farewell-tour print (photo cut-out).
  // v2 likeness pass (owner 2027-01-02 "keep upgrading them"): skull-and-jaw head ('jaw') with the HD-face likeness face.hd 'cena' (square jaw +
  // chin, heavy brow, big ears, grin); faded back + sides under a short swept-back top ('fade'); shoes confirmed for THIS night from WWE's own
  // Royal Rumble 2025 photo (wwe.com gallery 182_RR_02012025RF_28412): charcoal knit APL runners, white soles, royal-blue NEVER GIVE UP crew
  // socks; tee print bigger, with a simplified pixel version (gear/cena-tee-print-lo) that keeps CENA + the horseshoe readable at sprite size;
  // the HD pass draws the full photo print.
  look: base({ build: 'muscle', skin: '#e0a585', head: 'jaw', eyes: '#4e6a7a', hair: { style: 'buzzfade', c1: '#3a2a1e', c2: '#4e3e32' }, face: { style: 'none', hd: 'cena' },
    bottom: { style: 'jorts', c1: '#56789c', c2: '#1d2f6a', c3: '#8eaac6', pattern: 'denim', beltStripes: ['#1d2f6a', '#f2f2f2', '#c8202e', '#f2f2f2', '#1d2f6a'], buckle: '#9aa0a8' },
    arms: { style: 'onearmband', c1: '#f4f4f2', c2: '#2a4a9a' }, gloves: { style: 'wrist', c1: '#2350b8', far: '#f2f2f0' },
    knees: { style: 'pads', c1: K, c2: K }, boots: { style: 'sneakers', c1: '#4e5258', c2: '', c3: '#8c9098', pattern: 'knit', sole: '#ececea', sock: '#2350b8', sockBand: '#1a2a5e', sockText: '#f2f2f2' },
    robe: { style: 'tee', c1: '#1f50b4', c2: '#1f50b4' },
    decals: [{ src: GEAR('cena-tee-print.webp'), lo: GEAR('cena-tee-print-lo.webp'), slot: 'chest', robe: true, size: 1, w: 1.72, h: 1.72, at: 0.56, off: 1.5, kind: 'print' }] }),
  portrait: 'data/packs/wwe/portraits/john-cena.webp',
  entrance: { style: 'run', pose: 'salute', light: '#2a6cff', pyro: 'none', theme: 'Last Salute',
    beats: [{ at: 'stage', taunt: 'tSalute' }, { at: 'corner', taunt: 'tSalute', fx: 'shirttoss' }, { at: 'corner', taunt: 'tWave' }] },
  moves: { strA: 'punch', strA2: 'jab', strB: 'forearm', strB2: 'elbowStrike', strC: 'lariatS', strC2: 'kneeStrike',
    grA: 'headlock', grA2: 'hiptoss', grB: 'suplex', grB2: 'bodySlam', grC: 'sideSlam', grC2: 'spinoutBomb', fin: 'firemanTakeover', fin2: 'firemanTakeover',
    bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'german', runA: 'shoulderTackle', runB: 'bulldog', runC: 'runLariat', ctrRun: 'backBodyDrop',
    cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerLariat', topGr: 'superplex',
    gHeadA: 'tauntFistDrop', gHeadB: 'liftUp', gHeadC: 'stf', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'stf', topDown: 'diveLegDrop', topStand: 'diveCrossbody', outDive: 'plancha', taunt: 'tWave' },
  moveNames: { firemanTakeover: 'Attitude Adjustment', stf: 'STF', tauntFistDrop: 'Five Knuckle Shuffle', shoulderTackle: 'Flying Shoulder Block', spinoutBomb: 'Spin-Out Powerbomb',
    sideSlam: 'Side Slam', diveLegDrop: 'Top-Rope Leg Drop', runLariat: 'Clothesline', cornerLariat: 'Corner Back Elbow', bulldog: 'One-Handed Bulldog', tWave: "You Can't See Me" },
  finMoves: ['firemanTakeover', 'stf'],
  bio: 'John Cena at the 2025 Royal Rumble (Lucas Oil Stadium, Indianapolis, Feb 1 2025): No. 23 in his last Rumble, in Indianapolis-blue farewell-tour gear; eliminated Braun Strowman, Finn Balor and Logan Paul and was the last man eliminated, by Jey Uso. Finishers: Attitude Adjustment, STF. The "Five Moves of Doom": shoulder blocks, spin-out powerbomb, Five Knuckle Shuffle, AA.' };

export const CARDONA = { name: 'Matt Cardona (WWE 2026)', nick: 'Alwayz Ready', gender: 'm', heightCm: 188, weightKg: 102, align: 'face', style: 'All-Rounder', music: 'Long Island Loud',
  logic: { aggression: 62, strikes: 58, highfly: 38, submission: 20, weapons: 25, outside: 45, pinEager: 62, finisher: 78, taunt: 70, tag: 50 },
  stats: { power: 68, tech: 76, speed: 80, strike: 78, sub: 48, aerial: 70, tough: 80, stamina: 84, recovery: 80, charisma: 92 },
  finishers: ['Rough Ryder (jumping leg lariat; "Radio Silence" on the indies)', 'Elbro Drop (diving elbow drop)'],
  signatures: ['Broski Boot (running face wash in the corner)', 'Double underhook powerbomb', 'Missile dropkick', 'Swinging neckbreaker', 'Flapjack', 'Double underhook facebuster', 'Clothesline'],
  // owner photos IMG_2168 + IMG_2169 (2026 WWE studio shots, full body), IMG_2166 (his WWE return, SmackDown Jan 2 2026); IMG_2165 is an older
  // purple/black look and is not used for the gear. Very muscular, deep tan, dark-brown hair short on the sides with a textured top,
  // thick full dark beard; gold armbands on both upper arms; white tape from the wrist half-way up both forearms; trunks with the printed art
  // (blue-grey skull/brick/lightning art with gold zigzags and a purple check panel — photo cut-out); black knee pads with a cyan print;
  // mismatched boots: one silver with black trim, the other black with silver trim; tattoos on the lower leg. Entrance: black leather vest
  // with zigzag stitching and gold trim (return night), left open.
  // v2 likeness pass (owner 2027-01-02): SHORT hair — faded sides with a textured top ('fadetop'), not long; thick full beard; much bigger
  // chest/shoulders/arms with a narrow waist (look.bulk over the lean billed weight, IMG_2168); trunks = the real art as the fabric (bottom.art,
  // cut from IMG_2168: blue-grey skull/brick art, gold + silver zigzags, purple check on one hip, teal check on the other) + the centre graphic
  // as an HD print; black knee pads with white logo band, web lines, the cyan/yellow ALWAYZ READY splash (near) and purple star (far);
  // silver boot + black boot each with the zigzag monogram; HD face 'cardona' (wide grin; tongue out + eyes shut on taunts).
  // v3 (owner 2027-01-02 "looks a lot better, keep going"): trunks drawn as a shaped side band (bottom.cut 'side') printed with the side view
  // of IMG_2169 (purple check hip panel -> silver/gold zigzag -> teal skull art; gear/cardona-trunks-side.webp); knee pads printed with
  // cut-outs of IMG_2168 (logo band + ALWAYZ READY near / purple star far: gear/cardona-pad-ready.webp, cardona-pad-star.webp); open black
  // leather vest with gold trim, tonal zigzag quilting and purple zigzag stitching (IMG_2166); black elbow pad on the near arm (IMG_2166);
  // 'Woo woo woo' taunt pumps the far fist so the tongue-out face stays in view.
  look: base({ build: 'muscle', bulk: 1.15, skin: '#c8875e', head: 'jaw', eyes: '#3a2818', hair: { style: 'fadetop', c1: '#33241a', c2: '#6e5442' }, facial: { style: 'fullbeard', c1: '#24180f' }, face: { style: 'none', hd: 'cardona', pal: ['#d8707a', '#b04a58', '#2a1014'] },
    bottom: { style: 'briefs', cut: 'side', c1: '#5aa6b8', c2: '#1c1f28', c3: '#d8b03a', c4: '#6a3aa8', side: GEAR('cardona-trunks-side.webp'),
      pal: ['#4a2468', '#966abb', '#e2e2e6', '#f0ce60', '#8fd0dc', '#3f8ea0', '#16232c', '#e8983a', '#c7e6ee'] },
    arms: { style: 'armband', c1: '#c9a848', flat: true, elbow: K }, gloves: { style: 'longtape', c1: '#f2f2ee' },
    knees: { style: 'bigpads', c1: K, c2: '#46b4d8', c3: '#f2f2f2', c4: '#e8c83a', c5: '#e8c83a', c6: '#7a4cc8', art: GEAR('cardona-pad-ready.webp'), artFar: GEAR('cardona-pad-star.webp'),
      pal: ['#3ec0e0', '#6a44b0', '#c8ccd6', '#2a2a30'] },
    boots: { style: 'tall', c1: '#c4c8ce', c2: K, c3: '#1a1a1c', logo: 'zv', far: { c1: K, c2: '#c4c8ce', c3: '#f2f2f2' } },
    tattoo: { style: 'leg', c1: '#2a2a2e' },
    robe: { style: 'vest', c1: '#18181b', c2: '#c9a848', c3: '#34343c', c4: '#7a4cc8', open: true },
    decals: [] }),
  portrait: 'data/packs/wwe/portraits/matt-cardona.webp',
  entrance: { style: 'strut', pose: 'vestgrab', light: '#8a5cff', pyro: 'sparks', theme: 'Long Island Loud',
    beats: [{ at: 'stage', taunt: 'tWooWoo' }, { at: 'corner', taunt: 'tTongue' }, { at: 'corner', taunt: 'tWooWoo' }] },
  moves: { strA: 'punch', strA2: 'forearm', strB: 'dropkickS', strB2: 'chop', strC: 'legLariat', strC2: 'enzuigiri',
    grA: 'headlock', grA2: 'armDrag', grB: 'neckbreaker', grB2: 'suplex', grC: 'tigerBomb', grC2: 'underhookBuster', fin: 'tigerBomb', fin2: 'legLariat',
    bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'reverseDDT', runA: 'runLariat', runB: 'runNeck', runC: 'runDropkick', ctrRun: 'flapjack',
    cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerFaceWash', topGr: 'superplex',
    gHeadA: 'elbowDropG', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveElbow', topStand: 'missileDK', outDive: 'plancha', taunt: 'tWooWoo' },
  moveNames: { legLariat: 'Rough Ryder', cornerFaceWash: 'Broski Boot', diveElbow: 'Elbro Drop', tigerBomb: 'Double Underhook Powerbomb', missileDK: 'Missile Dropkick',
    neckbreaker: 'Swinging Neckbreaker', underhookBuster: 'Double Underhook Facebuster', runLariat: 'Clothesline', tWooWoo: 'Woo Woo Woo' },
  finMoves: ['legLariat', 'diveElbow'],
  bio: 'Matt Cardona back in WWE, 2026: returned on SmackDown on Jan 2 2026 in Buffalo (Zack Ryder\'s music hit, then switched to his own), beat Kit Wilson with the Rough Ryder and signed to SmackDown. "Alwayz Ready", "Woo woo woo, you know it!" Finishers: Rough Ryder (jumping leg lariat), Elbro Drop. Signatures: Broski Boot, double underhook powerbomb, missile dropkick.' };

export const HOGAN93 = { name: 'Hulk Hogan (WWF 1993)', nick: 'The Hulkster', gender: 'm', heightCm: 201, weightKg: 137, align: 'face', style: 'Powerhouse', music: 'Main Event Thunder',
  logic: { aggression: 64, strikes: 62, highfly: 2, submission: 12, weapons: 12, outside: 28, pinEager: 58, finisher: 88, taunt: 74, tag: 45 },
  // icon level: power + toughness + the comeback (recovery) + charisma at the top; slow, no aerial game, few holds
  stats: { power: 93, tech: 58, speed: 56, strike: 80, sub: 40, aerial: 18, tough: 95, stamina: 86, recovery: 97, charisma: 100 },
  finishers: ['Leg Drop (running "atomic" leg drop)'],
  signatures: ['Hulking up (shakes off the damage, finger point, no-sells, crowd behind him)', 'Big boot', 'Body slam', 'Clothesline', 'Axe Bomber (crooked-arm lariat)', 'Atomic drop', 'Eye rake', 'Bear hug', 'Big right hands', 'Back rake'],
  // owner photos IMG_2174 (1993 studio portrait: yellow HULKAMANIA bandana with red side stripes, platinum-blond hair hanging straight to the
  // shoulders under it, thick blond horseshoe moustache to the jaw, deep orange tan, gold rope chain with a cross, yellow wristbands with a
  // red/white triangle patch, bright yellow trunks, very big arms/chest but a leaner waist than his 80s build), IMG_2175 (1993 interview with
  // Jimmy Hart: red bandana, same chain + cross), IMG_2176 + IMG_2177 (WrestleMania IX / King of the Ring 1993 vs Yokozuna: yellow trunks,
  // red knee pads worn high over the knee, tall yellow-gold boots with white laces, yellow wristbands). The title belt in IMG_2174 is never
  // worn in the game (belts are carried or on the podium only).
  look: base({ build: 'muscle', bulk: 1.08, skin: '#c8693c', head: 'jaw', eyes: '#5c84a0', brow: '#d8c48e',
    hair: { style: 'mullet', c1: '#efe2b4', c2: '#fff6d6' }, hat: { style: 'bandana', c1: '#f5c20e', c2: '#d4161e', print: 'hulkamania' },
    facial: { style: 'horseshoe', c1: '#e6d29a', thick: true }, face: { style: 'none', hd: 'hogan' },
    neck: { style: 'chain', c1: '#e0b64a', cross: true },
    bottom: { style: 'briefs', c1: '#f4c20c', c2: '#e2ae08', pattern: 'solid', slim: true },
    gloves: { style: 'wrist', c1: '#f5c218', band: true },
    knees: { style: 'pads', c1: '#cf1c22', c2: '#cf1c22', high: true },
    boots: { style: 'tall', c1: '#e8c234', c2: '#e8c234', c3: '#f4f1e6', pattern: 'lace' },
    robe: { style: 'tee', c1: '#f5c20e', c2: '#f5c20e' },
    decals: [{ src: GEAR('hogan-tee-print.webp'), slot: 'chest', robe: true, size: 1, w: 1.6, h: 1.0, at: 0.62, off: 1.5, kind: 'print' }] }),
  portrait: 'data/packs/wwe/portraits/hulk-hogan-wwf1993.webp',
  // entrance (WWF 1993): cups his ear to the crowd and flexes on the stage, walks down fast, then in the corner rips the shirt off, cups the
  // ear again and points out at the fans / his opponent
  entrance: { style: 'walk', pose: 'cupEar', light: '#ffc21a', pyro: 'none', theme: 'Main Event Thunder',
    beats: [{ at: 'stage', taunt: 'tCrowd' }, { at: 'stage', taunt: 'tHulkFlex' }, { at: 'corner', taunt: 'tShirtRip', fx: 'shirtrip' }, { at: 'corner', taunt: 'tCrowd' }, { at: 'corner', taunt: 'tHulkPoint' }] },
  hulkUp: true, // signature comeback: engine/match.js fireUp plays the shake-and-point hulk-up and makes the leg drop ready
  moves: { strA: 'punch', strA2: 'eyePoke', strB: 'forearm', strB2: 'elbowStrike', strC: 'bigBoot', strC2: 'lariatS',
    grA: 'headlock', grA2: 'bearhug', grB: 'bodySlam', grB2: 'suplex', grC: 'backbreaker', grC2: 'scoopSlam', fin: 'bodySlam', fin2: 'bigBoot',
    bkA: 'backRake', bkB: 'atomicDrop', bkC: 'backSuplex', runA: 'shoulderTackle', runB: 'runBoot', runC: 'axeBomber', ctrRun: 'backBodyDrop',
    cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerLariat', topGr: 'superplex',
    gHeadA: 'atomicLegDrop', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'atomicLegDrop', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveElbow', topStand: 'diveCrossbody', outDive: 'plancha', taunt: 'tHulkPoint' },
  moveNames: { atomicLegDrop: 'Leg Drop', bigBoot: 'Big Boot', runBoot: 'Running Big Boot', lariatS: 'Clothesline', axeBomber: 'Axe Bomber', eyePoke: 'Eye Rake',
    bodySlam: 'Body Slam', atomicDrop: 'Atomic Drop', bearhug: 'Bear Hug', punch: 'Big Right Hand', backRake: 'Back Rake', cornerLariat: 'Corner Clothesline', tHulkPoint: 'Finger Point' },
  finMoves: ['atomicLegDrop'],
  bio: 'Hulk Hogan in his last WWF run of the era, 1993: back in February, won the WWF Championship from Yokozuna in an impromptu 21-second match at WrestleMania IX (Caesars Palace, April 4 1993) — big boot/clothesline and the leg drop after Mr. Fuji\'s salt hit Yokozuna — then lost it back to Yokozuna at the first King of the Ring (June 13 1993) after a fireball from a "photographer". He left the WWF that year and signed with WCW in 1994. Finisher: the leg drop, after hulking up (shake it off, finger point, big boot).' };
// Cody Rhodes (WWE 2026) (owner 2027-01-02). Owner photos IMG_2183-2188 (sources/wwe-roster/cody-rhodes-wwe2026/). Four of the six (IMG_2183,
// 2184 [SummerSlam signage], 2185, 2186 [WrestleMania entrance]) show the SAME ring gear, so it is the default: white tights with an eagle head
// on the front of each thigh + gold stars, a camo strip down the outside of the thigh with gold/silver studded trim, white/gold bands round
// the knee, camo from the knee to the boots; tall white boots with black soles; both hands taped white (red/blue print on the tape); bleached
// platinum-blond hair, short on the sides, volume swept up and back on top; tanned; 'Dream' script tattoo on the upper chest. Entrance: the
// ankle-length coat — dark olive leather top with white chevron panels edged in gold, black lapels with gold stripes, gold epaulettes, US
// flag patch on the upper arm, gold stars on the forearm, black cuffs; woodland-camo skirt with a black front edge + white stars, white
// panel with red + gold stripes at the bottom, red satin lining; worn open to the waist. IMG_2187 (navy/white trunks) and IMG_2188
// (white trunks with red flame trim, neck tattoo) are other nights' trunks — not used (no per-wrestler alternate-attire system yet).
// The silver/gold skull helmet in IMG_2186 was a one-night WrestleMania prop — not used. HD face 'cody'. Billed 6'2" / 222 lb (wwe.com).
export const CODY = { name: 'Cody Rhodes (WWE 2026)', nick: 'The American Nightmare', gender: 'm', heightCm: 188, weightKg: 101, align: 'face', style: 'All-Rounder', music: 'Dream Walk',
  logic: { aggression: 60, strikes: 58, highfly: 30, submission: 34, weapons: 12, outside: 38, pinEager: 62, finisher: 86, taunt: 64, tag: 48 },
  // main-event level (three-time Undisputed WWE Champion, 2026 No. 1 contender): technique, toughness, the comeback and charisma at the top
  stats: { power: 78, tech: 88, speed: 76, strike: 80, sub: 70, aerial: 64, tough: 92, stamina: 92, recovery: 94, charisma: 98 },
  finishers: ['Cross Rhodes (rolling cutter)', 'Cody Cutter (cutter off the ropes)'],
  signatures: ['Bionic Elbow', 'Disaster Kick (spinning heel kick)', 'Figure-four leglock', 'Powerslam', 'Alabama Slam (inverted double leg slam)', 'Tope suicida', 'Vertical suplex'],
  look: base({ build: 'muscle', bulk: 1.04, skin: '#d4936a', head: 'jaw', eyes: '#5a8ab0', brow: '#9a7a4e', hair: { style: 'fadetop', c1: '#f1ead2', c2: '#e6dcbc' }, face: { style: 'none', hd: 'cody' },
    bottom: { style: 'tights', c1: '#f4f3ef', c2: '#4f5a34', c3: '#c9a848', c4: '#25251c', c5: '#9c8758', pattern: 'cody26', thigh: GEAR('cody-eagle-thigh.webp'),
      beltStripes: ['#c9a848', '#4f5a34', '#25251c', '#4f5a34', '#c9a848'] },
    arms: { style: 'bare', c1: K }, gloves: { style: 'tape', c1: '#f2f2ee' },
    knees: { style: 'none', c1: K, c2: K }, boots: { style: 'tall', c1: '#f1f1ee', c2: '', sole: '#18181a' },
    tattoo: { style: 'script', c1: '#1c1c24' },
    robe: { style: 'robe', hem: 1.9, c1: '#3b412b', c2: '#141416', c3: '#f0ede4', c4: '#c9a848', c5: '#b3121c', pattern: 'codycoat' } }),
  portrait: 'data/packs/wwe/portraits/cody-rhodes.webp',
  // entrance: pyro on the hit, arms spread wide on the stage while the crowd sings ("WHOA-OH"), a point to the crowd, walk down; in the ring he
  // climbs his corner and sits on the top turnbuckle, arms out, for the crowd sing-along, then hops down (no belt: titles are vacant in game)
  entrance: { style: 'walk', pose: 'taunt1', light: '#e8e2d0', pyro: 'both', theme: 'Dream Walk',
    beats: [{ at: 'stage', taunt: 'tArmsOut', fx: 'pyro' }, { at: 'stage', taunt: 'tPoint', say: 'WHOA-OH-OH!' },
      { at: 'corner', taunt: 'tArmsOut', fx: 'buckle', say: 'WHOA-OH-OH-OH!' }, { at: 'corner', taunt: 'tArmsOut', fx: 'buckleDown' }] },
  moves: { strA: 'punch', strA2: 'jab', strB: 'bionicElbow', strB2: 'elbowStrike', strC: 'spinHeelKick', strC2: 'dropkickS',
    grA: 'headlock', grA2: 'armDrag', grB: 'suplex', grB2: 'powerslam', grC: 'invDoubleLegSlam', grC2: 'rollCutter', fin: 'rollCutter', fin2: 'rollCutter',
    bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'german', runA: 'runLariat', runB: 'runPowerslam', runC: 'runCutter', ctrRun: 'runPowerslam',
    cnA: 'cornerPunches', cnC: 'cornerSuplex', cnRun: 'cornerSplash', topGr: 'superplex',
    gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'figureFour', topDown: 'diveElbow', topStand: 'diveCrossbody', outDive: 'tope', spring: 'springCrossbody', taunt: 'tArmsOut' },
  moveNames: { rollCutter: 'Cross Rhodes', runCutter: 'Cody Cutter', bionicElbow: 'Bionic Elbow', spinHeelKick: 'Disaster Kick', invDoubleLegSlam: 'Alabama Slam', figureFour: 'Figure-Four Leglock',
    powerslam: 'Powerslam', runPowerslam: 'Powerslam', tope: 'Tope Suicida', tArmsOut: 'Arms Out' },
  finMoves: ['rollCutter', 'runCutter'],
  bio: 'Cody Rhodes on SmackDown, 2026: the American Nightmare started the year as Undisputed WWE Champion, lost it to Drew McIntyre in Berlin (Jan 9), won it back (Mar 6) and held it until Sami Zayn pinned him at Night of Champions (Jun 27); he ends 2026 chasing it again. Three-time Undisputed WWE Champion. Finishers: Cross Rhodes (rolling cutter), Cody Cutter. Signatures: Bionic Elbow, Disaster Kick, figure-four, Alabama Slam.' };
export const CHARLOTTE = { name: 'Charlotte Flair (WWE 2026)', nick: 'The Queen', gender: 'f', heightCm: 178, weightKg: 65, align: 'face', style: 'Technician', music: "The Queen's Dawn",
  logic: { aggression: 64, strikes: 56, highfly: 40, submission: 66, weapons: 8, outside: 42, pinEager: 58, finisher: 84, taunt: 66, tag: 52 },
  // record 14-time women's world champion (19 titles in all by Jan 2027), two-time Royal Rumble winner: elite technique, submissions, stamina and charisma
  stats: { power: 76, tech: 90, speed: 80, strike: 80, sub: 90, aerial: 74, tough: 86, stamina: 92, recovery: 86, charisma: 97 },
  finishers: ['Figure-Eight (bridging figure-four leglock)', 'Natural Selection (forward somersault cutter)'],
  signatures: ['Big Boot', 'Spear', 'Moonsault (incl. off the apron to the floor)', 'Knife-edge chops ("WOOO!")', 'Figure-four leglock', 'Flying crossbody', 'Fallaway slam', 'Running knee drop'],
  // owner photos sources/wwe-roster/charlotte-flair-wwe2026/: IMG_2198 (front) + IMG_2197 (back) = the neon airbrushed "QUEEN" graffiti gear she debuted on
  // Jan 20 2026 (National Enquirer/Instagram: halter crossover neckline, hearts + crowns, glitter knee-high boots) — the game's default look, the only 2026 gear
  // with full head-to-toe photos. IMG_2195 (black rhinestone sacred-heart set + fishnets, in the arena) and IMG_2196 (pink rhinestone set) are other 2026
  // looks, not used (no alternate-attire system; each would be its own roster entry). Tall athletic build, tanned, long straight platinum-blonde hair in a
  // high ponytail, pink/violet eyeshadow; cream/white top + briefs covered in neon airbrush art (teal halter straps crossing to a neck band, pink heart on
  // the front, "QUEEN" across the back of the briefs); airbrushed wrist-to-forearm gauntlets; thigh-high printed leg sleeves with a white folded band;
  // silver glitter lace-up boots to mid-shin. No entrance robe in these photos (none shown or reported for this gear), so none is drawn.
  look: base({ build: 'athletic', skin: '#cf9670', head: 'long', eyes: '#5a7e8c', brow: '#8e6e48', hair: { style: 'hipony', c1: '#ecdcb0', c2: '#c8a66e' },
    face: { style: 'none', hd: 'charlotte', pal: ['#cf68c6', '#c8607a', '#f4a6dc'] },
    top: { style: 'top', c1: '#f3e4c4', c2: '#56d0c2', art: GEAR('charlotte-top.webp'), halter: '#5ad0c2' },
    bottom: { style: 'briefs', cut: 'side', c1: '#f2e2c8', c2: '#f4f2ee', pattern: 'solid', side: GEAR('charlotte-trunks-side.webp') },
    arms: { style: 'gauntlet', c1: '#f2ece0', art: GEAR('charlotte-gauntlet.webp') },
    knees: { style: 'legsleeve', c1: '#f4ece0', c2: '#f7f7f4', top: 0.45, art: GEAR('charlotte-sleeve-near.webp'), artFar: GEAR('charlotte-sleeve-far.webp') },
    boots: { style: 'tall', c1: '#c2c5cc', c2: '', c3: '#eeeef2', pattern: 'glitter', h: 0.5, sole: '#d6d6da' },
    robe: { style: 'none', c1: K, c2: K },
    decals: [] }),
  portrait: 'data/packs/wwe/portraits/charlotte-flair.webp',
  entrance: { style: 'strut', pose: 'taunt1', light: '#ff5cc8', pyro: 'both', theme: "The Queen's Dawn",
    beats: [{ at: 'stage', taunt: 'tHairToss' }, { at: 'corner', taunt: 'tQueen', fx: 'pyro' }, { at: 'corner', taunt: 'tStrut' }] },
  moves: { strA: 'chop', strA2: 'punch', strB: 'forearm', strB2: 'elbowStrike', strC: 'bigBoot', strC2: 'kneeStrike',
    grA: 'headlock', grA2: 'chopChain', grB: 'fallaway', grB2: 'suplex', grC: 'naturalSelection', grC2: 'powerbomb', fin: 'naturalSelection', fin2: 'bigBoot',
    bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'german', runA: 'runBoot', runB: 'runCrossbody', runC: 'spear', ctrRun: 'backBodyDrop',
    cnA: 'cornerPunches', cnC: 'cornerChops', cnRun: 'cornerSpear', topGr: 'superplex',
    gHeadA: 'kneeDropFlair', gHeadB: 'liftUp', gHeadC: 'figureEight', gLegA: 'legStomp', gLegB: 'figureFour', gLegC: 'figureEight', topDown: 'moonsault', topStand: 'diveCrossbody', outDive: 'outMoonsault', spring: 'springCrossbody', taunt: 'tQueen' },
  moveNames: { naturalSelection: 'Natural Selection', figureEight: 'Figure-Eight', bigBoot: 'Big Boot', runBoot: 'Running Big Boot', spear: 'Spear', cornerSpear: 'Spear in the Corner', moonsault: 'Moonsault',
    chop: 'Knife-Edge Chop ("WOOO!")', cornerChops: 'Corner Chops ("WOOO!")', figureFour: 'Figure-Four Leglock', diveCrossbody: 'Flying Crossbody', runCrossbody: 'Running Crossbody', fallaway: 'Fallaway Slam',
    outMoonsault: 'Moonsault to the Floor', kneeDropFlair: 'Knee Drop', powerbomb: 'Powerbomb', tQueen: 'WOOO!', tStrut: 'Strut + "WOOO!"' },
  finMoves: ['naturalSelection', 'figureEight'],
  bio: 'Charlotte Flair in 2026, on SmackDown: "The Queen", a record 14-time women\'s world champion and two-time Royal Rumble winner (2020, 2025), a babyface since July 2025. Won the WWE Women\'s Tag Team titles (with Tatum Paxley, taking the injured Alexa Bliss\'s place in Dec 2026) and then the Women\'s United States title from Jacy Jayne on the Jan 1 2027 SmackDown with Natural Selection. Finishers: Figure-Eight, Natural Selection. Default gear: her neon "QUEEN" graffiti set from January 2026.' };

export const ROSTER_SOURCES = `
## Wrestlers (original pixel sprites set by eye from the owner's photos; printed gear art = cut-outs of the owner's photos)
- John Cena (RR 2025): owner photos sources/wwe-roster/john-cena-rr2025/IMG_2158, IMG_2159, IMG_2161 (Royal Rumble, Lucas Oil Stadium, Indianapolis,
  Feb 1 2025) and IMG_2162 (Dec 13 2025 final match — used only for the sneakers). Entered No. 23, shirt off in the ring, final two with Jey Uso
  (https://www.cagesideseats.com/wwe/2025/2/1/24356573/wwe-royal-rumble-2025-results-live-streaming-match-coverage-john-cena-cm-punk-roman-reigns,
  https://www.pwtorch.com/site/2025/02/01/wwe-royal-rumble-results-2-1-kellers-report-on-cody-rhodes-vs-kevin-owens-mens-rumble-with-cm-punk-and-roman-reigns-womens-rumble-with-charlotte-and-belair/).
  Billed 6 ft 1 in / 251 lb (https://en.wikipedia.org/wiki/John_Cena). Attitude Adjustment + STF (https://www.thesmackdownhotel.com/wrestlers/john-cena);
  Five Moves of Doom = two shoulder blocks, protobomb (spin-out powerbomb), Five Knuckle Shuffle, AA (Wikipedia); top-rope leg drop (cagematch.net ?id=2&nr=691).
  No springboard stunner: Cena said in July 2025 he would not bring it back on the farewell tour
  (https://www.ringsidenews.com/john-cena-names-signature-move-fans-wont-see-during-his-wwe-retirement-tour).
  Shoes for this night (v2): WWE's own Royal Rumble 2025 gallery photo (https://www.wwe.com/f/styles/gallery_img_l/public/all/2025/02/182_RR_02012025RF_28412--ddba67e267c81a761a0ae1640eca94ba.jpg,
  viewed only, not stored): charcoal knit APL TechLoom Pro runners, white soles, royal-blue NEVER GIVE UP crew socks
  (https://www.soleretriever.com/news/articles/john-cena-turns-heel-elimination-chamber-2025-apl-techloom-pro-sneakers-march-2025: "black/white colorway of the APL TechLoom Pro" at the Rumble).
  Select-screen portrait = cut-out of IMG_2158 (portraits/john-cena.webp); gear/cena-tee-print-lo.webp = simplified print for the pixel sprite (drawn for the game).
  Tee print = cut-out of IMG_2159 (gear/cena-tee-print.webp). Theme "Last Salute" is an original brassy hip-hop track (his real theme is licensed).
- Matt Cardona (WWE 2026): owner photos sources/wwe-roster/matt-cardona-2026/IMG_2166, IMG_2168, IMG_2169 (IMG_2165 = older look, not used for the gear).
  Returned to WWE on SmackDown Jan 2 2026, beat Kit Wilson, signed to SmackDown (https://www.fightful.com/wrestling/matt-cardona-joins-wwe-smackdown-roster,
  https://411mania.com/wrestling/matt-cardona-return-wwe-smackdown-1-2-26); finisher called the Rough Ryder in WWE (Radio Silence on the indies)
  (https://wrestlingnewsblog.com/2026/01/03/matt-cardona-is-officially-back-in-wwe-on-the-smackdown-roster/). Billed 6 ft 2 in / 224 lb; signature moves Rough Ryder,
  Broski Boot (https://www.wwe.com/superstars/matt-cardona). Elbro Drop, missile dropkick, double underhook powerbomb
  (https://www.thesmackdownhotel.com/wrestlers/zack-ryder-matt-cardona, https://www.wrestlinginc.com/2066463/wwe-smackdown-zack-ryder-returns-matt-cardona-member-roster).
  Trunks art = cut-outs of IMG_2168 (gear/cardona-trunks-front.webp = centre graphic, HD print; gear/cardona-trunks-art.webp = the fabric). Select-screen portrait = cut-out of IMG_2168 (portraits/matt-cardona.webp). Theme "Long Island Loud" is an original pop-punk party-rock track (his real 2026 theme is licensed).
  v3: gear/cardona-trunks-side.webp = the side view of the trunks for the game's side camera: drawn purple check panel (colours sampled from IMG_2169) +
  gold/silver zigzag + the skull art cropped from gear/cardona-trunks-art.webp (IMG_2168); gear/cardona-pad-ready.webp, cardona-pad-star.webp = cut-outs of
  the two knee pads in IMG_2168 (logo band + ALWAYZ READY / purple star). Vest trim, purple zigzag stitching and the elbow pad follow IMG_2166 (drawn in code).
- Hulk Hogan (WWF 1993): owner photos sources/wwe-roster/hulk-hogan-wwf1993/IMG_2174 (1993 studio portrait), IMG_2175 (1993 interview with Jimmy Hart),
  IMG_2176 + IMG_2177 (vs Yokozuna, 1993). Back in the WWF Feb 1993; won the WWF title from Yokozuna in an impromptu match at WrestleMania IX, Apr 4 1993,
  Caesars Palace (https://en.wikipedia.org/wiki/WrestleMania_IX, https://www.cagematch.net/?id=87&nr=221&page=2: 0:21); lost it to Yokozuna at King of the Ring,
  Jun 13 1993, Nutter Center (https://en.wikipedia.org/wiki/King_of_the_Ring_(1993), https://www.pwtorch.com/artman2/publish/Torch_Today_2/article_78995.shtml);
  WWF until 1993, WCW from Jun 1994 (https://www.thesmackdownhotel.com/wrestlers/hulk-hogan). Billed 6 ft 7 in / 302 lb (https://en.wikipedia.org/wiki/Hulk_Hogan,
  thesmackdownhotel). Finisher running (atomic) leg drop; Axe Bomber crooked-arm lariat (thesmackdownhotel; he used it in Japan, incl. NJPW 1993).
  Select-screen portrait = cut-out of IMG_2174 cropped above the belt (portraits/hulk-hogan-wwf1993.webp). Entrance tee print (gear/hogan-tee-print.webp) is drawn
  for the game (red HULKAMANIA lettering on yellow; no photo of the 1993 shirt was supplied). Theme "Main Event Thunder" is an original 80s/90s arena hard-rock
  anthem with its own riff and melody (his real theme is licensed; nothing from it is used).
- Cody Rhodes (WWE 2026): owner photos sources/wwe-roster/cody-rhodes-wwe2026/IMG_2183-IMG_2188. Default gear = the camo/white eagle tights,
  white boots and the camo/olive entrance coat seen in IMG_2183, 2184 (SummerSlam signage), 2185, 2186 (WrestleMania entrance); IMG_2187/2188 trunks not used.
  Billed 6 ft 2 in / 222 lb, signature moves Cross Rhodes + Cody Cutter, three-time Undisputed WWE Champion (https://www.wwe.com/superstars/cody-rhodes).
  2026 reigns (Aug 3 2025 - Jan 9 2026; Mar 6 - Jun 27 2026) and current champion Sami Zayn (https://www.wwe.com/titlehistory/wwe-championship);
  Cross Rhodes = rolling cutter, Cody Cutter = springboard cutter (https://www.thesmackdownhotel.com/wrestlers/cody-rhodes); Disaster Kick / Bionic Elbow /
  figure-four / Alabama Slam in his offence (https://swnscotland.com/2017/12/02/wrestler-spotlight-cody-rhodes, https://pro-wrestling-record.com/en/wrestlers/3025).
  Select-screen portrait = cut-out of IMG_2183 (portraits/cody-rhodes.webp); eagle thigh print = cut-out of IMG_2184 (gear/cody-eagle-thigh.webp).
  Theme "Dream Walk" is an original arena-rock track with a synthesised crowd "whoa-oh" chant, its own melody (his real theme is licensed).
- Charlotte Flair (WWE 2026): owner photos sources/wwe-roster/charlotte-flair-wwe2026/IMG_2195-IMG_2198. Default gear = IMG_2198 (front) + IMG_2197 (back):
  her neon airbrushed "QUEEN" graffiti gear, debuted Jan 20 2026 (https://nationalenquirer.com/wwe-bombshell-charlotte-flair-flaunts-insane-figure-in-playful-new-ring-gear:
  halter crossover neckline, hearts, crowns, rhinestones, knee-high glitter boots). IMG_2195 / IMG_2196 are other 2026 gear sets, not used. Billed 5 ft 10 in
  (https://en.wikipedia.org/wiki/Charlotte_Flair, citing wwe.com; WWE bills no weight — 65 kg / 143 lb from https://www.thesmackdownhotel.com/wrestlers/charlotte-flair, an estimate).
  Finishers Figure-Eight (bridging figure-four) + Natural Selection (forward somersault cutter) (thesmackdownhotel); big boot, crossbodies on Dec 18 2026
  (https://www.wrestlinginc.com/2351305/wwe-smackdown-charlotte-flair-tatum-paxley-womens-tag-titles-nia-jax-lash-legend); apron moonsault + Natural Selection to win the
  Women's US title on the Jan 1 2027 SmackDown (https://www.wrestlezone.com/news/1682293-charlotte-flair-wwe-womens-us-champion-smackdown-jacy-jayne,
  https://www.f4wonline.com/news/wwe/charlotte-flair-wins-womens-united-states-title-on-wwe-smackdown); also Women's Tag Team champion with Tatum Paxley since Dec 2026.
  Those women's titles are not in the WWE Pack yet, so she is not a champion in the game. Gear prints = cut-outs of the owner's photos: gear/charlotte-top.webp (top, IMG_2198),
  charlotte-trunks-side.webp (back of the briefs with QUEEN from IMG_2197 + front from IMG_2198), charlotte-sleeve-near/-far.webp (the two leg sleeves, IMG_2198,
  straightened), charlotte-gauntlet.webp (IMG_2198); select-screen portrait = cut-out of IMG_2198 (portraits/charlotte-flair.webp).
  Theme "The Queen's Dawn" (owner's call, Jan 2 2027: "use the Ric Flair theme ... put our own female spin on it"): opens with the sunrise fanfare of Richard Strauss's
  "Also sprach Zarathustra", Op. 30 (1896) — public domain (Strauss d. 1949; US publication 1896) — rendered for the game from the score by our own synthesis (no
  recording of any performance used; not the Deodato "2001" arrangement, not WWE's recordings), then an original regal rock/pop section written for the game
  (own progression, melody and arrangement; nothing from "Recognition" or "All Hail the Queen").
- All accessed 2027-01-02.
`;
