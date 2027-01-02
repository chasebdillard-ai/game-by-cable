// WWE Pack DLC — Sin Cara (WWE 2011) (owner, Chase 2027-01-02: "original Sin Cara (2011), just in the game as 'Sin Cara (WWE 2011)'").
// The ORIGINAL Sin Cara (the Místico-era luchador who debuted in 2011), not the later wrestler under the same name. Look set BY EYE
// against the owner's photos (Hark workspace sources/wwe-roster/sin-cara-wwe2011/ IMG_2201–2204, never committed; never auto colour
// sampling). Billed size, his real finisher and the high-flying offence of that run; the theme is an ORIGINAL track in the spirit of his
// dramatic Latin/orchestral entrance (his real theme is licensed). Mask drawn for the game (render/mask-sincara.js), no photo textures.
const TQ = '#1d9fd3', TQD = '#136f9a', GOLD = '#d9b65a', GOLDD = '#9c7a2a';
export const SINCARA = { name: 'Sin Cara (WWE 2011)', nick: 'The International Sensation', gender: 'm', heightCm: 170, weightKg: 79, align: 'face', style: 'High-Flyer', music: 'Luz Sagrada',
  logic: { aggression: 58, strikes: 52, highfly: 94, submission: 48, weapons: 6, outside: 72, pinEager: 52, finisher: 86, taunt: 38, tag: 50 },
  // a lightweight luchador built on speed and air: aerial + speed at the top, power low
  stats: { power: 46, tech: 84, speed: 94, strike: 72, sub: 74, aerial: 96, tough: 66, stamina: 86, recovery: 84, charisma: 88 },
  finishers: ['La Mística (tilt-a-whirl headscissors into a Fujiwara armbar)'],
  signatures: ['Senton bomb', 'Moonsault (springboard)', 'Springboard crossbody', 'Handspring back elbow', 'Hurricanrana / headscissors (running, top rope)', 'Tornillo (corkscrew dive to the floor)', 'Arm drags', 'Spinning heel kick'],
  // owner photos: IMG_2201 (studio, upper body: turquoise hood with two white-edged horn points on the crown, gold holographic eye 'wings'
  // swept back from the eyes, gold sunburst lines under the eyes and a gold emblem on the forehead; long turquoise arm sleeves from the
  // deltoid to the wrist with a gold band at the top; gold wristbands with a turquoise centre; bare torso; gold waistband; turquoise
  // tights with big gold flame/wing shapes up the outer thigh), IMG_2202 (on the turnbuckle, full length: tights to the ankle with gold
  // shapes down the shin, knee-high gold glitter boots), IMG_2203 (entrance close-up: gold lamé sleeveless top with a tall stand-up collar,
  // turquoise panels, front zip; the mask's gold/holographic detail), IMG_2204 (in the ring after the entrance: same ring gear from behind,
  // the stage lit blue). Lean, lightweight build, light-brown skin.
  look: { build: 'athletic', skin: '#c48a5e', head: 'round', eyes: '#2a1a10', hair: { style: 'bald', c1: TQ, c2: TQ },
    facial: { style: 'none', c1: '#1a1410' }, face: { style: 'sincaramask', c1: TQ, c2: GOLD, c3: '#f2f4f6', hd: 'sincara' }, hat: { style: 'none' },
    top: { style: 'bare', c1: TQ, c2: GOLD }, arms: { style: 'sleeve', c1: TQ, topBand: GOLD }, gloves: { style: 'stripes', c1: TQ, c2: GOLD, c3: GOLD },
    bottom: { style: 'tights', c1: TQ, c2: GOLD, c3: GOLDD, pattern: 'sincara' },
    knees: { style: 'none', c1: TQ, c2: TQ }, boots: { style: 'tall', c1: GOLD, c2: GOLDD, glitter: 1 },
    tattoo: { style: 'none', c1: '#202020' }, legs: { style: 'none', c1: '#101010' }, neck: { style: 'none', c1: GOLD },
    robe: { style: 'vest', c1: GOLD, c2: TQ, c3: TQD, collar: 1 }, decals: [] },
  portrait: 'data/packs/wwe/portraits/sin-cara-wwe2011.webp',
  // entrance (2011): the arena goes dark, the stage lit deep blue; he poses arms spread on the stage, comes down the ramp, then runs at
  // a mini-trampoline at ringside and springs over the top rope into the ring with a somersault (ringIn 'trampoline')
  entrance: { style: 'walk', pose: 'taunt1', light: '#2a5cff', pyro: 'sparks', theme: 'Luz Sagrada', dark: 1, ringIn: 'trampoline',
    tron: { motif: 'pulse' }, beats: [{ at: 'stage', taunt: 'tRaise' }, { at: 'corner', taunt: 'tRaise' }] },
  moves: { strA: 'chop', strA2: 'forearm', strB: 'spinHeelKick', strB2: 'highKick', strC: 'enzuigiri', strC2: 'dropkickS',
    grA: 'armDrag', grA2: 'snapmare', grB: 'frontRana', grB2: 'hiptoss', grC: 'frontRana', grC2: 'jumpingDDT', fin: 'laMistica', fin2: 'laMistica',
    bkA: 'schoolboy', bkB: 'backSuplex', bkC: 'german', runA: 'handspringElbow', runB: 'runCrossbody', runC: 'runRana', ctrRun: 'catchArmDrag',
    cnA: 'cornerChops', cnC: 'cornerSuplex', cnRun: 'cornerDropkick', topGr: 'topRana',
    gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'fujiwara', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'kneebar',
    topDown: 'swanton', topStand: 'diveCrossbody', outDive: 'corkPlancha', spring: 'springMoonsault', taunt: 'tRaise' },
  moveNames: { laMistica: 'La Mística', swanton: 'Senton Bomb', springMoonsault: 'Springboard Moonsault', handspringElbow: 'Handspring Back Elbow', frontRana: 'Hurricanrana',
    runRana: 'Running Hurricanrana', topRana: 'Top-Rope Hurricanrana', corkPlancha: 'Tornillo', diveCrossbody: 'Diving Crossbody', runCrossbody: 'Running Crossbody',
    catchArmDrag: 'Arm Drag Takeover', fujiwara: 'Fujiwara Armbar', spinHeelKick: 'Spinning Heel Kick', highKick: 'Roundhouse Kick', tRaise: 'Arms Spread' },
  finMoves: ['laMistica', 'swanton'],
  bio: 'Sin Cara, 2011: the lucha libre star signed from Mexico (announced February 2011 in Mexico City), debuting on RAW on April 4, 2011 with a springboard flip into the ring off a trampoline. Billed from Mexico City at 5 ft 7 in; "The International Sensation". Finisher: La Mística, a tilt-a-whirl headscissors into an armbar. Signatures: senton bomb, springboard moonsault and crossbody, handspring back elbow, hurricanranas, the corkscrew dive to the floor.' };

export const SINCARA_SOURCES = `
- Sin Cara (WWE 2011): owner photos sources/wwe-roster/sin-cara-wwe2011/IMG_2201–IMG_2204 (the original Sin Cara, 2011; IMG_2203 = entrance
  top with the stand-up collar, IMG_2204 = after the entrance with the stage lit blue). Announced Feb 24 2011 (Mexico City press conference),
  TV debut on RAW Apr 4 2011 (saved Daniel Bryan from Sheamus; springboard entrance off a trampoline at ringside), televised in-ring debut
  Apr 11 2011 (https://en.wikipedia.org/wiki/M%C3%ADstico, https://www.wwe.com/superstars/sin-cara, https://www.wrestlezone.com/news/166697-video-sin-caras-wwe-debut-details-on-his-sheamus-attack,
  https://bleacherreport.com/articles/665012-wwes-sin-cara-experiencing-a-rough-entrance-into-the-big-leagues). Billed 5 ft 7 in / 175 lb in
  2011 ("Who is Sin Cara?", https://www.wwe.com/inside/news/whoissincara/1000; later WWE pages list 198 lb). Finisher La Mística = tilt-a-whirl
  headscissors into a (Fujiwara) armbar (https://bleacherreport.com/articles/648963-wwe-do-they-really-need-a-new-masked-superstar-like-sin-cara,
  https://www.theofficialwrestlingmuseum.com/sin-cara.html). Select-screen portrait = cut-out of IMG_2201 (portraits/sin-cara-wwe2011.webp); the
  mask is drawn for the game. Theme "Luz Sagrada" is an original track (his real theme is licensed). Accessed 2027-01-02.
`;
