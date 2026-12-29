// Real finishers, signature moves and movesets for the six real-promotion packs (owner 2026-12-29 04:26).
// Sources: each wrestler's Cagematch profile ("Signature moves" + "Wrestling style", fetched 2026-12-29), the promotions' own roster
// pages (AEW / GCW finisher text already in <id>.roster.json) and per-pack picks in <id>.moves.mjs (finisher first). Every pack's
// SOURCES.md lists the URLs. Real move NAMES are shown in matches (wrestler.moveNames); the animation is the closest move in our
// own library (src/data/moves.js) — new library entries were added where an important real finisher had no close match.
//
//   resolveMove(text)  → { cls, id } — what kind of move a real move name/description is, and which library move animates it
//   buildMoveset(base, list, opts) → { moves, moveNames, finMoves, finishers, signatures }
//
// cls: grap (front grapple) · back · strike · run (running attack) · top (dive on a downed opponent) · topS (dive on a standing
// opponent) · subH / subL (head / leg submission) · ground (ground strike) · corner · counter · out (dive to the floor) · topG (superplex-type)

// ---- named moves first (a real name whose description isn't in the name), then descriptions ----
const NAMED = [
  [/swanton 450/, 'top', 'swanton450'], [/630|six.?thirty/, 'top', 'sixThirty'], [/rainmaker/, 'grap', 'rainmaker'], [/code red|code kylie|code blue|sunset flip power ?bomb/, 'grap', 'codeRed'],
  [/package piledriver|cosa nostra|awful waffle/, 'grap', 'packageDriver'], [/one.?winged angel|katayoku|electric chair driver|ulster plantation/, 'grap', 'oneWinged'],
  [/go (2|to) sleep|bro to sleep|\bgts\b|\bgth\b|fireman'?s carry (drop )?into knee|rack into knee|feast your eyes/, 'grap', 'gts'], [/curb stomp|bite the curb|silva breaker/, 'ground', 'curbStomp'],
  [/la m[ií]stica|mistica/, 'subH', 'crossface'], [/twist of fate|diamond (cutter|dust)|999|\brko\b|lethal injection|flux capacitor|blade runner|shellshock/, 'grap', 'stunner'],
  [/styles clash|cherry popper|sitdown faceslam/, 'grap', 'facebuster'], [/paradigm shift|death rider|double underhook ddt|head ?& ?shoulders ddt/, 'grap', 'ddt'],
  [/brainbuster|snow plow|russian death device|hardcore drop|captured buster|sheer drop|crash thunder/, 'grap', 'brainbuster'], [/tiger driver|tiger bomb|heat ?seeker|libertine|emerald/, 'grap', 'tigerBomb'],
  [/spirit bomb|sit-?out power ?bomb|sitdown power ?bomb|spinning sitout|base drop|babe with the power ?bomb|gutwrench power ?bomb|beast bomb/, 'grap', 'sitoutBomb'],
  [/gonzo bomb|powerbomb piledriver|cut-?throat driver|jay driller|vertebreaker|spike driver/, 'grap', 'vertebreaker'],
  [/muscle buster|fisherman'?s? (driver|buster)|aoi shoudou|bollywood drop/, 'grap', 'fishermanBuster'], [/death valley|heavy rain|\bdvd\b|detroit valley|kozone driver|ivy league destroyer/, 'grap', 'deathValley'],
  [/panama sunrise/, 'grap', 'frontRana'], [/buckshot lariat|honor roll/, 'run', 'runLariat'], [/hidden blade/, 'run', 'runElbow'], [/kamigoye|v-?trigger|glass jaw|boston knee party|kiss it goodbye|busaiku|knee trembler|marti-?knees|o-?knee|ct knee|knee of glory|running knee|bicycle knee/, 'run', 'runKnee'],
  [/spear|gore|corner spear/, 'run', 'spear'], [/pop-?up clothesline|lights out/, 'run', 'runLariat'], [/pounce|glasgow send-?off/, 'run', 'shoulderTackle'],
  [/coquina|kross jacket|bulldog choke|sleeper|choke(?!slam|bomb|breaker| breaker)|rear naked|kirifuda|vanilla choke|seatbelt|mother'?s milk|hartless|yurikamome|guillotine choke|triangle/, 'subH', 'rearChoke'],
  [/crossface|bank statement|statement maker|brutalizer|tbs lock|lockjaw|stretch plum|border city stretch|walls|liontamer|half crab/, 'subH', 'crossface'],
  [/sharpshooter|dragon ?tamer|scorpion death ?lock|scorpion lock/, 'subL', 'scorpionLock'], [/figure.?four|figure.?4|ranhei|deathlock|death strap|weberknecht/, 'subL', 'figureFour'],
  [/ankle lock|achilles|heel hook|calf crusher|cross heel|kneebar/, 'subL', 'ankleLock'], [/texas cloverleaf|cloverleaf|ito special|ito deluxe|itoh deluxe/, 'subL', 'texasCloverleaf'],
  [/boston crab|no mercy|itoh punish|elevated boston/, 'subL', 'bostonCrab'], [/armbar|armbreaker|arm-?ageddon|fujiwara|salt of the earth|diablo flying|kimura|shankly gates|yuta lock/, 'subH', 'armbar'],
  [/camel clutch|black out \(camel|nikoniko/, 'subH', 'camelClutch'], [/dragon sleeper|roma clutch/, 'subH', 'dragonSleeper'], [/stf\b|stjoe/, 'subH', 'stf'], [/octopus|romero special|trapped in sin|pulpo/, 'subH', 'octopus'],
  [/claw|iron claw|drill claw/, 'grap', 'chokeslam'],
  [/450|foxcatcher|jack attack|wasted youth|scorpio splash|funky flash|leap from swann|standing 450/, 'top', 'fourFifty'],
  [/shooting star|star press|jack arrow|ultima weapon|golden star press|sydal press|red star press|black arrow|red arrow|area 451/, 'top', 'starPress'],
  [/phoenix splash|corkscrew senton|spiral tap|firebird|elia|tumbleweed|lo mein rain/, 'top', 'corkscrew'], [/frog ?splash|no cap splash|final hour|dragon'?s call|colored splash|backwards frogsplash/, 'top', 'frogSplash'],
  [/moonsault|black magic|moonlight drive/, 'top', 'moonsault'], [/swanton|senton|coffin drop|brooke bomb|howling|lunar eclipse|cannonball/, 'top', 'swanton'],
  [/diving headbutt|flying headbutt|torpedo moskau|flying big head/, 'top', 'diveHeadbutt'], [/elbow drop|hail to the king|heat seeking elbow|guillotine leg ?drop|scissor sister|leg ?drop/, 'top', 'diveElbow'],
  [/double foot stomp|double stomp|hood star stomp|swerve stomp|moonstomp|top rope double stomp|meteora/, 'top', 'diveStomp'], [/top rope splash|diving splash|maho shojo|magical girl splash|splash mountain/, 'top', 'diveSplash'],
  [/missile dropkick|bomb'?s away|van-damo-nator/, 'topS', 'missileDK'], [/cross ?body|crossbody|thesz press/, 'topS', 'diveCrossbody'],
  [/tope con giro|somersault plancha|asai|fall from glory/, 'out', 'topeCon'], [/suicide dive|tope|tope suicida/, 'out', 'tope'], [/plancha/, 'out', 'plancha'],
  [/superplex|prodigyplex|21-?plex/, 'topG', 'superplex'],
  [/superkick|thrust kick|sick kick|bse|steelz kick|kick to kill|nitro blast|surprize kick|suprize kick|switchblade kick|scissor kick|pelé|pele kick|yakuza kick|javelin kick|drive-?by|haymaker|left hand of god|orange punch|spirit gun|discus forearm|backfist|uraken|hadouken|penalty kick|\bpk\b|enzuigiri|glamorous sword|lariato|superman punch|right hook|magical girl kick|robinson special/, 'strike', 'superkick'],
  [/discus lariat|black coffey|discus big boot|rolling elbow|discus elbow|pendulum elbow|powerdrive/, 'strike', 'discus'], [/big boot/, 'strike', 'bigBoot'],
  [/lariat|clothesline|gr(ü|u|\?\?)sse aus moskau|close your eyes/, 'run', 'runLariat'],
  [/cutter|clout cutter|encore|final slice|overdrive|face the music|qt cutter|superbad/, 'run', 'runCutter'],
  [/canadian destroyer|essex destroyer|destroyer/, 'grap', 'packageDriver'],
  [/piledriver|tombstone|deadeye|rite of passage|c4 spike|dudebuster|fire thunder|headlock driver|cradle shock|wale driver|michinoku|jersey driver|h-?bomb|d-?bomb|trash driver|leg trap pile|drill-?a-?hole|scorpion death drop|thrill ride|pearl river|mad scientist|doctor bomb|half nelson driver|madman bomb|justice driver|flamingo driver|dh driver|kozone/, 'grap', 'piledriver'],
  [/powerbomb|power bomb|chokebomb|bomb\b|crucifix|tijuana|marcus garvey|protobomb|portal bomb|exit 187|luna landing/, 'grap', 'powerbomb'],
  [/chokeslam|chokebreaker|choke breaker|chokeslam backbreaker/, 'grap', 'chokeslam'], [/spinebuster|shatter machine|spin doctor/, 'grap', 'spinebuster'],
  [/german|tiger suplex|dragon suplex|doomsday saito|saito/, 'back', 'germanHold'], [/full nelson|khallas|cobra clutch slam|one and only|gunn slinger|swinging side slam|into the void/, 'grap', 'sideSlam'],
  [/neckbreaker|zig zag|danger zone|fame ?-?asser|killswitch|unprettier|bankrupt|on tha block|gotcha bustah|jagged edge|kotaro krusher|argentine/, 'grap', 'jumpNeck'],
  [/stunner|stun\b|gun stun|rush hour|cleopatra|the fold|kiwi krusher|f-?10|fu\b|attitude adjustment/, 'grap', 'stunner'],
  [/ddt|mon.?maker|stormbreaker|buzzsaw|tornado ddt|implant|glamorous driver|jumping ddt|cradle ddt|sliced bread|creeddt|the act/, 'grap', 'jumpingDDT'],
  [/facebuster|face ?plant|faceslam|fate'?s descent|grand slam|mark of the beast|o-?face|eclipse|deadly night|destination unknown|the stroke|stroke/, 'grap', 'facebuster'],
  [/uranage|sto\b|reverse sto|golden trident|turn the page|t-?bone|exploder|exploi?der|overkill/, 'grap', 'uranage'], [/black hole slam|powerslam|power slam|big bang catastrophe|supernova|pumphandle|jackhammer|deacon death drop/, 'grap', 'powerslam'],
  [/backbreaker|irish curse|end of heartache|gibson driver|power-?breaker|lung ?blower|unforgiven/, 'grap', 'backbreaker'], [/rana|huracanrana|frankensteiner|heidi-?can-?rana/, 'grap', 'frontRana'],
  [/samoan drop|airplane spin|giant swing|gorilla press|press slam|fallaway|falcon arrow/, 'grap', 'fallaway'], [/belly.?to.?belly|overhead belly/, 'grap', 'bellyToBelly'],
  [/suplex|gutwrench|neutralizer|half and half|bulls on parade|bombe celeste|fisherman'?s suplex/, 'grap', 'suplex'], [/bulldog|calf branding/, 'run', 'bulldog'],
  [/dropkick/, 'strike', 'dropkickS'], [/headbutt/, 'strike', 'headbuttS'], [/chop|machine gun/, 'strike', 'chop'], [/uppercut/, 'strike', 'uppercut'], [/hip attack/, 'run', 'runCrossbody'],
  [/kick/, 'strike', 'highKick'], [/knee/, 'strike', 'kneeStrike'], [/elbow|forearm|palm|punch|slap/, 'strike', 'elbowStrike'],
  [/roll-?up|small package|cradle|clutch|la magistral|magistral|schoolboy|european clutch|backslide/, 'back', 'schoolboy'],
];
// named real moves whose name says nothing about the move (descriptions from the wrestlers' profiles / common knowledge of the move)
const KNOWN = [
  // library moves added by the One More Run legends pack (same session) that fit real finishers better than the generic ones
  [/jackhammer|divine intervention/, 'grap', 'jackhammer'], [/killswitch|unprettier|pulp friction/, 'grap', 'unprettier'], [/sharpshooter|dragon ?tamer/, 'subL', 'sharpshooter'],
  [/crossface chicken ?wing|hook & ladder|chickenwing/, 'subH', 'chickenwing'], [/fujiwara/, 'subH', 'fujiwara'], [/sling ?blade/, 'run', 'slingBlade'], [/gorilla press|press slam|military press/, 'grap', 'pressSlam'],
  [/danger zone|zig zag|russian leg ?sweep/, 'grap', 'russianLegsweep'], [/fisherman'?s neckbreaker|fisherman neckbreaker/, 'grap', 'payOff'], [/overhead belly/, 'grap', 'overheadBelly'], [/handspring (back )?elbow|handspring lariat|upside down/, 'run', 'handspringElbow'],
  [/chickenwing|chancery|horns of aries|bro-?mission|neck crank|red ink|chinlock|redrum|tazmission|queenslayer|gogoplata|hurt lock/, 'subH', 'crossface'],
  [/splash mountain/, 'grap', 'powerbomb'], [/knee drop/, 'ground', 'kneeDropG'], [/venus de milo|cattle mutilation/, 'subH', 'armbar'], [/money clip|cobra clutch(?! slam| neckbreaker)/, 'subH', 'rearChoke'], [/d-?bomb|h-?bomb|falling forearm/, 'ground', 'elbowDropG'], [/strong ?hold|cross crab|\bcrab\b/, 'subL', 'bostonCrab'], [/lasso from el paso/, 'subL', 'scorpionLock'],
  [/heat seeking missile/, 'out', 'tope'], [/sent[oó]n de la muerte/, 'top', 'swanton'], [/magic carpet ride|froggy bow/, 'top', 'frogSplash'],
  [/spanish fly/, 'topG', 'superplex'], [/shining wizard|the boom|running nese|knee party/, 'run', 'runKnee'], [/hayterade/, 'run', 'runLariat'],
  [/stinger splash|corner splash|corner hip attack|running corner hip/, 'cnRun', 'cornerSplash'], [/the dm\b|corner knee|double knees? in the corner/, 'cnRun', 'cornerKnee'], [/bull.?s horns/, 'cnRun', 'cornerDropkick'],
  [/619|t\.i\.p\.|trouble in paradise|tail whip|house call/, 'strike', 'spinKick'], [/codebreaker/, 'strike', 'kneeStrike'], [/coast to coast/, 'topS', 'missileDK'], [/whisper in the wind/, 'topS', 'diveCrossbody'],
  [/glamorous driver|high-angle reverse ddt|scorpion death drop/, 'grap', 'ddt'], [/mone ?maker/, 'grap', 'ddt'], [/side effect/, 'grap', 'sideSlam'], [/\btko\b/, 'grap', 'stunner'], [/flatliner|weapon x|gory special/, 'grap', 'facebuster'], [/pedigree/, 'grap', 'facebuster'],
  [/pulp friction/, 'grap', 'jumpNeck'], [/wayne.?s world/, 'grap', 'jumpingDDT'], [/torture rack/, 'grap', 'backbreaker'], [/bear ?hug/, 'grap', 'bearhug'],
  [/powerboom/, 'grap', 'powerbomb'], [/the dominator/, 'grap', 'powerslam'], [/curtain call|lonestar/, 'back', 'reverseDDT'], [/mousetrap|orange squeeze/, 'back', 'schoolboy'],
  [/beach break/, 'grap', 'piledriver'], [/storm zero|this old thing/, 'grap', 'piledriver'], [/raging fire/, 'grap', 'tigerBomb'], [/friday night fever|big bang theory|stat-?urday night fever/, 'grap', 'piledriver'],
];
export function resolveMove(text) { const t = String(text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim(); if (!t || /\(tag\)/.test(t)) return null;
  for (const [re, cls, id] of KNOWN) if (re.test(t)) return { cls, id }; for (const [re, cls, id] of NAMED) if (re.test(t)) return { cls, id };
  if (/driver/.test(t)) return { cls: 'grap', id: 'piledriver' }; return null; }
/** the name players see: the real move name without the description in brackets ("Hidden Blade (Back Elbow Smash)" → "Hidden Blade") */
export function displayName(text) { const s = String(text || '').replace(/\s+/g, ' ').trim(); const n = s.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+-\s+.*/, '').trim(); return (n || s).slice(0, 40); }

const TIER = { grap: 3, back: 3, top: 3, run: 2, subH: 2, subL: 2, strike: 1, topS: 1, ground: 1, out: 1, topG: 2, corner: 1, counter: 1, cnRun: 1 };
/** split a "Move A, Move B / Move C; Move D" text into move names (keeps "X/Y" alternate names of one move together when they resolve alike) */
export function splitMoves(s) { if (!s) return []; return String(s).split(/\s*(?:;|,(?![^()]*\))|\s\/\/\s)\s*/).flatMap(x => { const parts = x.split(/\s*\/\s*/); if (parts.length > 1 && parts.every(p => resolveMove(p))) { const r0 = resolveMove(parts[0]); if (parts.every(p => resolveMove(p).id === r0.id)) return [x]; return parts; } return [x]; }).map(x => x.trim()).filter(x => x && x.length > 1); }

/**
 * base: the style moveset (slot → id). list: real moves, FINISHER FIRST (then a second finisher if `fin2` given, then signatures).
 * Returns the moveset with the real moves placed in their slots, the real names for the moves used, and which ids are finishers.
 */
export function buildMoveset(base, list, opts = {}) {
  const moves = Object.assign({}, base); const moveNames = {}; const finMoves = []; const finishers = []; const signatures = []; const used = new Set();
  const items = list.map(n => ({ n, r: resolveMove(n) })).filter(x => x.r);
  const put = (slot, id, name) => { moves[slot] = id; if (name && !moveNames[id]) moveNames[id] = displayName(name); used.add(slot); };
  const free = slots => slots.find(s => !used.has(s)); const finSlots = new Set();
  const place = (it, asFin) => { const { cls, id } = it.r; const nm = it.n;
    if (asFin) { finishers.push(displayName(nm));
      if ((cls === 'grap' || cls === 'back') && !used.has('fin')) return put('fin', id, nm);
      if ((cls === 'grap' || cls === 'back' || cls === 'strike') && !used.has('fin2')) { put('fin2', id, nm); if (cls === 'strike' && !used.has('strC2')) put('strC2', id, nm); return; }
      finMoves.push(id); }
    else signatures.push(displayName(nm));
    const S = { grap: ['grC', 'grC2', 'grB2', 'grB'], back: ['bkC', 'bkB'], strike: ['strC2', 'strC', 'strB2'], run: ['runC', 'runB', 'runA'], top: ['topDown'], topS: ['topStand'], subH: ['gHeadC', 'gHeadB'], subL: ['gLegC', 'gLegB'],
      ground: ['gHeadA', 'gLegA'], out: ['outDive'], cnRun: ['cnRun'], topG: ['topGr'], corner: ['cnC', 'cnA'], counter: ['ctrRun'] }[cls] || [];
    const s = free(S); if (s) { put(s, id, nm); if (asFin) finSlots.add(s); } else if (asFin && S[0] && !finSlots.has(S[0])) { put(S[0], id, nm); finSlots.add(S[0]); } };
  // finisher(s)
  const nFin = Math.max(0, opts.finishers ?? 1); items.slice(0, nFin).forEach(it => place(it, true));
  // signatures
  items.slice(nFin).forEach(it => place(it, false));
  // no grapple finisher among the real moves (e.g. a 450 or a submission is the finisher): fin keeps the style's heavy grapple, but if a
  // real grapple signature exists, promote it to the FINISHER slot so SPECIAL still fires a real move
  if (!used.has('fin')) { const g = items.slice(nFin).find(it => it.r.cls === 'grap' || it.r.cls === 'back'); if (g) { moves.fin = g.r.id; moveNames[g.r.id] = moveNames[g.r.id] || displayName(g.n); } }
  // keep only names / finisher flags for moves that ended up in the set (two real moves can compete for one slot)
  const have = new Set(Object.values(moves)); for (const k of Object.keys(moveNames)) if (!have.has(k)) delete moveNames[k];
  return { moves, moveNames, finMoves: [...new Set(finMoves)].filter(k => have.has(k)), finishers, signatures };
}
/** choose the finisher among unordered signature moves (Cagematch lists them alphabetically): named, heavy moves first */
export function rankFinisher(list, style) { const sc = n => { const r = resolveMove(n); if (!r) return -9; const named = /[A-Z]/.test(String(n).replace(/\(.*?\)/g, '').slice(1)) || /\(/.test(n) ? 1 : 0;
    const heavy = ['piledriver', 'tigerBomb', 'sitoutBomb', 'vertebreaker', 'brainbuster', 'packageDriver', 'oneWinged', 'gts', 'rainmaker', 'codeRed', 'deathValley', 'swanton450', 'sixThirty', 'fourFifty', 'starPress', 'corkscrew'].includes(r.id) ? 2 : 0;
    const fly = /High-Flyer|Luchador/.test(style || '') && (r.cls === 'top') ? 1 : 0; const generic = /^(dropkick|lariat|spear|powerslam|big boot|superkick|moonsault|german suplex|piledriver|powerbomb|ddt|suplex|neckbreaker|frog splash|swanton bomb|diving elbow drop)$/i.test(String(n).trim()) ? -1 : 0;
    return (TIER[r.cls] || 0) + named + heavy + fly + generic; };
  return list.slice().sort((a, b) => sc(b) - sc(a)); }
/** game style from Cagematch's "Wrestling style" field (first listed = main) */
export function styleFromCM(s, kg, current) { const t = String(s || '').toLowerCase(); if (!t) return null; const first = t.split(',')[0].trim();
  if (/hardcore|death match/.test(t) && !/high flyer/.test(first)) return 'Hardcore';
  if (first === 'high flyer') return current === 'Luchador' ? 'Luchador' : 'High-Flyer'; if (first === 'powerhouse') return kg >= 140 ? 'Giant' : 'Powerhouse';
  if (first === 'technician') return /martial/.test(t) ? 'Shooter' : 'Technician'; if (first === 'brawler') return 'Brawler'; if (first === 'martial arts') return 'Shooter';
  if (first === 'allrounder') { if (/high flyer/.test(t)) return current === 'Luchador' ? 'Luchador' : 'High-Flyer'; if (/powerhouse/.test(t)) return 'Powerhouse'; if (/brawler/.test(t)) return 'Brawler'; if (/martial/.test(t)) return 'Striker'; if (/technician/.test(t)) return 'Technician'; return 'All-Rounder'; }
  return null; }
