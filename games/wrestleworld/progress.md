# WrestleWorld 2027 — progress

_Updated 2026-12-29 (Phase 4 packs 2/6 MLW + 3/6 NWA + 4/6 GCW; NWA + MLW + GCW owner logos, belt photos and the Opera Cup in)._

## Phase 4 — real promotion packs (in progress)
- **Owner rule (2026-12-29 03:23): no pixel-art belts anywhere.** The belt champions wear around the waist in matches is now the photo cut-out itself (centre of the small photo pasted across the waist band, rotated with the torso, cached per belt + pixel size; one drawImage per champion per frame). Photo-less belts (e.g. TNA KO Tag) keep the plain placeholder band and the marked placeholder art until a photo arrives. Shoulder carry not done yet.
- **Pack 1/6 TNA Wrestling** ✅ (commit bdba8a4; belts as photo cut-outs since f62b044).
- **Pack 2/6 Major League Wrestling (`mlw`)** ✅ — 33 wrestlers from mlw.com (original sprites from roster data + photo-sampled colours; masks for Místico, Templario, Black Tiger, Titán), 4 teams/factions (The Good Brothers, Glasgow Boys on Top, CONTRA Unit, The Skyscrapers), 6 championships **as aired** (World Heavyweight: Josh Bishop · National Openweight: Austin Aries · World Middleweight: Templario · Southern Crown: Joe Coffey · World Tag: The Good Brothers · World Women's Featherweight: Masha), Opera Cup trophy (2026: Austin Aries), "MLW Fusion ring" preset (text, no logos), MLW Fusion show. Taped-not-aired results NOT applied: Matt Riddle (National Openweight, taped Nov 8) and LaBron Kozone (Southern Crown, taped Oct 3) — reasoning in each title's `aired` note and in `SOURCES.md`.
- Builder: `logo: null` + `logoPending: true` = a pack with no logo file yet (store probes `logo.png` and falls back to the wordmark); pack trophies can carry winner history by ring name (`history[].holders` → ids + `names`). `tests/packs.mjs`: logo file required unless `logoPending`; trophy winners must be on the roster.

- **Pack 3/6 National Wrestling Alliance (`nwa`)** ✅ — 50 wrestlers from the NWA roster page (original sprites from roster data + photo-sampled colours), 5 teams (The Country Gentlemen, Hardway, The Slimeballz, Liviyah & Mackenzie Morgan, Pretty Empowered), 10 championships **as aired** (World's Heavyweight: Silas Mason · National: Bryan Idol · World TV: Heath · Mid-America: Kerry Morton · World Junior: Hayden Backlund · World Tag: The Country Gentlemen · US Tag: The Hardway · World Women's: Tiffany Nieves · Women's TV: Sirena Veil · Women's Tag: Liviyah & Mackenzie Morgan) — every reign has aired on Powerrr (air dates in each `aired` note); no taped-unaired change found. "NWA Powerrr studio ring" preset (soundstage venue, red/white/blue classic ropes, text, no logos), NWA Powerrr show.

- **Pack 4/6 Game Changer Wrestling (`gcw`)** ✅ — 36 wrestlers (33 from the roster page + the champions Atticus Cogar, Sam Stackhouse, Vipress), 5 teams (Bustah & The Brain, The Savage Gnomes, The Singh Brothers, KJ Orso & Sam Stackhouse, Janelasus), **3 championships only (owner: JCW World left out)**, as streamed live (GCW shows stream live, so aired = streamed): World: Atticus Cogar · Ultraviolent: Vipress · World Tag Team: KJ Orso & Sam Stackhouse. Hardcore CPU logic (weapons/outside), Hardcore style for Gage, Cogar, Warner, Vipress, De Lander; masks for Gringo Loco and Rey Horus.
  - **Owner files:** GCW logo (white background cut out; shipped white as `logo.png` for the dark skirts/pads/posts/barricades/menus and black as `logo-black.png` for the canvas — same mark recoloured); all 3 belts are photo cut-outs, 0 placeholders: World from the clean photo A (B has a watermark), World Tag from the frontal photo B, Ultraviolent from the promo graphic (black strap on the black backdrop restored by a hand mask; artFlag "promotional graphic"). No GCW show logo was supplied (no show; events list only).
  - **GCW ring** follows the owner's ring photo (Spring Break): pale-blue canvas with the black GCW logo (the real canvas carries event-sponsor marks), black skirts with the white GCW logo, black ropes/pads/posts, crowd right at ringside on a concrete floor, purple house wash.

### NWA owner files ✅ (2026-12-29)
- **Logos:** NWA logo (black background cut out) → `data/packs/nwa/logo.png`; NWA Powerrr show logo (white background cut out) → `shows/nwa-powerrr.png`. `logoPending` removed. The **NWA Powerrr studio ring** now carries them: NWA logo on the canvas, turnbuckle pads, posts and barricades; Powerrr logo on the skirts and the big screen (the Powerrr show brands entrances/intros like TNA's shows). Both are in the ring editor's LOGOS list and the promotion editor; the Champions screen tabs now show each pack's logo.
- **Belts:** all 10 NWA titles are photo cut-outs (`belts/<title id>.webp` 512 px + `-s.webp` 160 px + `.json`), 0 placeholders. Cut with a rembg (u2net / isnet) + background-colour tool in the Hark sandbox (not committed): two-belt photos cropped to one belt, maker watermarks cropped/erased, display-stand legs removed. Women's Tag uses the close-up photo (cleaner than the two-belt one); its strap ends are out of frame (`photoPlate` 0.75). artFlag (photo of a replica — maker watermark) on National, World Tag, US Tag, Women's, Women's Tag; Mid-America flagged as replica/render.
- **Weak cut-outs:** Women's Tag teal strap edge is a little ragged; strap ends of most belts are cut straight where the photo frame cut them. No ring photo yet (the preset ring is still an approximation).
- `tests/packs.mjs`: packs with all owner files in (NWA) must have a logo, show logos, ring logos and no placeholder belts.

### MLW owner files ✅ (2026-12-29)
- **Logos:** MLW logo (grey background cut out) → `data/packs/mlw/logo.png`; MLW Fusion show logo → `shows/mlw-fusion.png`; `logoPending` removed. **MLW Fusion ring:** MLW logo on the white canvas; Fusion logo on the black skirts, pads, posts, barricades and big screen (the black MLW letters would vanish on black). Fusion brands show intros like TNA's shows; both logos are in the ring editor LOGOS list, promotion editor and Champions tab.
- **Belts:** all 6 MLW titles are photo cut-outs, 0 placeholders. Southern Crown uses photo b (clean white background; photo a was a crowd shot). World Heavyweight needed a blue-velvet colour key (display stands split the strap). artFlag (likely replica: velvet backdrop / display stands) on World Heavyweight and World Tag.
- **Women's title renamed:** shown as **MLW Women's World Championship** (renamed from World Women's Featherweight on Fusion, Jun 6, 2026 — MLW's own post + Fightful); id stays `mlw-womens-featherweight` so saves keep their lineage. The photo's plate still carries a faint "Featherweight" script.
- **Opera Cup:** the cup photo is cut out (`trophies/mlw-opera-cup.webp`, 400 px tall) and set as the trophy's `image`, so it draws everywhere the trophy does (Champions → Trophies, tournament podium/bracket, ladder hook, results); photo cut-outs are drawn smoothed and redraw when they load (`preloadTrophies`). Flagged "looks like a render".
- **Weak cut-outs:** World Heavyweight comes from a small (471 px) photo and keeps faint acrylic-stand bits under the strap; strap ends are cut straight where the photos end.

### Known rough edges (MLW)
- Most MLW roster entries have no billed height/weight or finisher on mlw.com, so many movesets are the generic style template (only well-documented finishers are mapped).
- Heel/face and teams are from late-2026 Fusion reports; The Skyscrapers are a former team (Bishop and Dijak are feuding on air).

## 2026-12-29 — Chamber, Tables, new venues, mobile navigation ✅
- **Chamber of Elimination** (`engine/chamber.js`, art `render/chamber-draw.js`): original pod-cage structure (chamfered chain-link wall, beamed roof, 4 steel-and-glass pods), 2 start + 4 timed pod entries (`rules.entryEvery` minutes, arena dims + the next pod's light flashes for the countdown), eliminations by pinfall/submission, last side left wins, titles on the line, tag variant (6 teams of 2). The **results screen lists the elimination order** (who, how, by whom, when; winner last) from `result.elims`.
- **Tables Match** (`type: 'tables'`): 2–6 tables wait at ringside (more from under the ring), no pins/submissions/DQ/count-out. A table only breaks when the opponent was **laid on it** or **driven onto its top** (`onTableTop`: body centre over the 1.8×0.9 m top) — a slam next to a table leaves it standing. Only a break caused by an opponent's offense counts; a missed dive, a break with no attacker or one caused by a partner shows "DOESN'T COUNT!". Tag: everyone is legal and a team is out when both members went through a table (elimination order on the results screen). CPU plan `Brain.tablesPlan` (fetch/carry/stand up a table near the opponent, lay them on it, break it). New table-break and table-set-up sounds. Titles can be on the line.
- **Build-An-Arena venues:** **Baseball stadium** (ring on the infield: grass checkerboard + dirt base paths, bases, home plate + batter's boxes, foul lines + yellow foul poles, padded outfield wall with distance markers, two-deck stands, scoreboard, light towers that glow at night; day / dusk / night) and **Cruise ship top deck** (teak deck planks inside and outside the barricade, pool with chrome ladder, sun loungers, rail with the ocean beyond, superstructure with window rows + lifeboats, red/white/black funnel with smoke; day / sunset / night, optional gentle **sway**). Original pixel art drawn in code (`render/venues-extra.js`), same lighting/crowd options as every venue, saved with the arena.
- **Mobile navigation:** thumb-sized **◀ BACK** button top-left on every menu/sub-screen (not the title); a **❚❚** pause button top-left in every match on touch (CPU vs CPU too) → Pause → Resume / Quit to menu; the phone/browser **back gesture** goes back one screen (match → pause, pause → resume, menus → previous screen) instead of leaving the page — on the title screen it leaves normally.
- **Fixes:** Chamber final-two stall (two wrestlers stacked on the exact same spot whiffing forever) — `Match.separate` now splits them; a side that is already eliminated can't be eliminated twice.
- Tests: `tests/chamber.mjs` (16 checks incl. Tables), `tests/finish.mjs` (Tables + Tables tag cases), `tests/phase3.mjs` (venues), `tests/editors-browser.mjs` (venue previews + saved with the arena), `tests/phase3-browser.mjs` (Chamber elimination order on the results screen), new `tests/back-browser.mjs` (iPhone portrait + landscape: Back on every screen, back gesture, in-match pause → quit) — all in `npm test`.

### Known rough edges (2026-12-29)
- Venue scenery (scoreboard, light towers, foul poles, funnel, pool) is laid out around the ring; the match camera frames the ring, so most of it shows at the top/edges and comes fully into view as the camera follows action to the floor. Bases at 1st/3rd and home sit near the floor corners, mostly off the default framing.
- Ship sway is a gentle camera bob (the horizon doesn't tilt).
- Tables: CPUs can stack several set-up tables in one spot. **Tables tag (CPU only) still very occasionally (~1 in 40 in `tests/finish.mjs`) brawls with chairs/ladders until the 75-min safety cap** — fixes so far: tables must be on the floor when the opponent is, roll a downed opponent in when the only tables are in the ring, put down chairs/ladders, cap under-ring tables. `node tests/finish.mjs 40 tables` reproduces it.

## Phase 3 — Stipulations, structures, title universe ✅
- **Title on the line in any match type.** Exhibition → Championship works with Normal, No DQ, Submission, FCA, Steel Cage, Ladder, WarCage, barbed wire, tag/tornado and the new multi-person sides (Triple Threat, Fatal 4-Way). The menu and the results screen show the rule for that type: no change on DQ/count-out where those exist; ladder = only retrieving the belt; cage = pin, submission or escape; multi-person = the champion doesn't have to be pinned. Titles carry a team size (singles / tag / trios) and a women's flag; the picker offers titles matching the team size (WarCage also allows smaller titles — the fall scorer + partners become champions).
- **Ladder match.** The actual championship's belt art hangs from a hook over the ring centre (briefcase or trophy for non-title matches). Climb, then a stop-the-meter mini-game: press (or tap anywhere on iPhone) while the needle is in the gold, 3 grips to unhook it. Misses shake the ladder; opponents can strike the climber, shake or tip the ladder, or climb the other side for a slugfest on top. CPU vs CPU ladder matches now finish (fetch/set up/climb/grab/interrupt AI).
- **WarCage.** Two rings edge to edge under one roofed cage, any team size including 1v1, optional staggered entries (coin toss, interval 0:30–3:00, entrants come through the cage door), "The Lockdown" once everyone is in, climbing over the ropes between rings, a referee per ring.
- **Steel cage door.** Escape through the door, over the top, either, or off; opponents drag you back in; with escape off you perch on top and can dive.
- **Tables & glass.** Lay a downed opponent on a set-up table; splashes and slams break it into two halves with splinters. Light tubes pop and shatter; shards on the mat cut whoever lands on them.
- **Balance.** CPU singles ≈ 10–14 game-min, submission matches finish (5 rope breaks each), cage/ladder/WarCage finish (`npm run balance`).
- **Save-file universe.** One versioned save per slot (`src/data/save.js`): creations, rings, champions + lineage, W/L records, settings, controls. Champions screen (by promotion: holders, belt, days, defenses, reign #, full lineage) and Roster & Records (W-L-D, recent matches, title history). Old Phase 1–2 local saves migrate automatically.
- **Build-An-Arena venues.** Arena, soundstage/TV studio, stadium, bar, backyard, beach, outdoor music venue + time of day, house lights, colour wash, strobe and haze (Ring editor → VENUE & LIGHTS).
- **Sound + blood.** Surface sounds (canvas, floor, three rope types, turnbuckle, steel, barricade, wood crack, light tube) with pitch variation; bleeding wrestlers leave drip trails and pools and smear opponents.
- Tests: `tests/phase3.mjs` (20 checks) + `tests/phase3-browser.mjs` (12 checks) in `npm test`.

### Known rough edges (Phase 3)
- WarCage CPUs tend to brawl in one ring; entrances in WarCage walk to the ring before resetting outside the door.
- Ladder: no ladder bridges yet; the hanging belt is drawn above the climber's hands rather than in them until retrieved.
- Venue backdrops are mostly visible at the top of the screen; the match camera doesn't reframe for them.
- Name tags stack up in 6-person matches.


## Phase 2 — Edit mode, belts, entrances, ring detail ✅
- **Crisp, recognizable wrestlers:** the game canvas now scales by whole device pixels (sharp on desktop and iPhone retina), sprites are palette-snapped with a 1-px outline, heads are slightly larger with eyes/brows/ears/nose, and a Phase 1 bug that drew hair over faces is fixed. Optional name tag / colour marker above each wrestler (Options and Pause → Name tags).
- **Ring detail:** woven canvas with scuffs and centre wear, fabric apron skirts (pleats, header seam, stitching, printed logo or text), padded ringside mats with seams, steel posts with logo/accent band, stitched turnbuckle covers and metal hardware, readable pixel fans (hair, shirts, sizes, signs, idle/bob/cheer frames that react to the match), steel or padded barricades, stage truss lights.
- **Rope types:** Modern padded (thick, taped, big covers, bounciest), Cable (hose-sleeved cable with tape wraps, tight, metal connectors, stiffer rebounds), Classic rope (twisted). Per-rope and tape colours.
- **Edit Mode:** wrestler editor (profile, body, head/face, attire, gear, image + tattoo uploads, stats, CPU logic, all 35 move slots with animated previews, entrance; turntable preview; save/load/export/import), championship builder (plate shapes incl. custom outline, engraving layers, side plates, strap, gems, picture drop-in, champions, lineage), live ring editor (4/6 sides, every colour/logo, rope type, crowd, stage, double-ring layout), promotion editor (logo upload, colours, events, roster, pack export/import).
- **Titles:** Exhibition → Championship; champions wear their belt; title changes are recorded with lineage (DQ/count-out never change a title); results show the belt and the outcome.
- **Entrances:** short entrances with lighting colour, pyro/smoke, walk styles and corner pose; tag teams enter together; any button/tap skips; global and per-match toggles.
- Tests: `tests/editors.mjs` (17 checks) + `tests/editors-browser.mjs` (14 checks) added to `npm test`.

### Known rough edges (Phase 2)
- The turntable rotates the side-view sprite (no true front/back art yet).
- Double ring is drawn in the ring editor/matches but matches still use the main ring (WarCage in Phase 3); no barricade around the second ring.
- Move previews for chain/whip moves show a static pair.
- Ring editor camera pans but doesn't zoom.

## Phase 1 — playable singles end-to-end ✅
- Title screen ("WrestleWorld 2027 — a GAME by Cable original") with a live CPU-vs-CPU attract match behind it.
- Mode select (Exhibition / CPU vs CPU / Edit [Phase 2] / Options), layered retro panels, keyboard + gamepad + touch + mouse navigation.
- Exhibition setup: team size 1v1…6v6, per-slot P1/P2/CPU (mixed teams OK), tag vs tornado, match type (Normal, No DQ, Submission, Falls Count Anywhere, Steel Cage, Ladder), barbed wire ropes, time limit, DQ, count-out, rope breaks, weapons, blood, CPU difficulty, ring.
- Match engine: isometric ring (4- and 6-sided), Fire Pro-style lock-up timing window with early-press lockout, weak/medium/strong + direction variants, finishers on SPECIAL, reversals, Irish whips (ropes & corners), running moves and counters, corner moves, turnbuckle climbing + dives, dives to the floor, ring exits/apron/floor, ground strikes and submissions (rope breaks, crawling), pins with mash kick-outs and referee counts, count-outs, DQ on weapon shots, ref bumps, time limit.
- 170-move original library across 16 categories, 35 moveset slots.
- Weapons (chair, light tube, thumbtacks, table, ladder) from under the ring; tables break, tacks stick in skin/boots, blood + mat decals; steel cage climb-to-escape; ladder match (climb + grab).
- Tag teams (legal man + apron partners, tags, partner saves) and tornado for up to 6v6 — engine-complete, CPU-tested.
- CPU AI driven by 10 logic sliders + 4 difficulty levels; CPU vs CPU watch mode with pause, 1x/2x/4x, skip to finish.
- Results screen with match rating (stars) and per-wrestler stats.
- WebAudio SFX (strikes, chops, slams, bell, counts, crowd pops/boos, glass, table, chair, cage, tacks) + generated chiptune themes (24).
- Controls: keyboard (2 players), Gamepad API (Xbox/PlayStation layouts, hot-plug, 2 pads), touch controls, remapping in Options.
- Offline service worker, PWA manifest, noindex.
- 3 original fictional promotions (NTPW, CWF, LLG — 16 wrestlers, 5 belts defined, 3 arenas incl. a 6-sided ring).
- Docs for AI collaborators, JSON schemas, headless tests (`npm test`).

## Known rough edges (Phase 1)
- Ladder matches and submission-only matches between CPUs often reach the time limit (AI ladder planning needs work).
- Sprites are a side-view skeleton; FPWW-style 8-direction sprites with more frames are on the backlog.
- Entrances, belts, editor and packs for real promotions are not built yet.

See `TODO.md` for the full backlog.
