# WrestleWorld 2027 — progress

_Updated 2026-12-28 (Phase 3)._

## Phase 3 — Stipulations, structures, title universe ✅
- **Title on the line in any match type.** Exhibition → Championship works with Normal, No DQ, Submission, FCA, Steel Cage, Ladder, WarGames, barbed wire, tag/tornado and the new multi-person sides (Triple Threat, Fatal 4-Way). The menu and the results screen show the rule for that type: no change on DQ/count-out where those exist; ladder = only retrieving the belt; cage = pin, submission or escape; multi-person = the champion doesn't have to be pinned. Titles carry a team size (singles / tag / trios) and a women's flag; the picker offers titles matching the team size (WarGames also allows smaller titles — the fall scorer + partners become champions).
- **Ladder match.** The actual championship's belt art hangs from a hook over the ring centre (briefcase or trophy for non-title matches). Climb, then a stop-the-meter mini-game: press (or tap anywhere on iPhone) while the needle is in the gold, 3 grips to unhook it. Misses shake the ladder; opponents can strike the climber, shake or tip the ladder, or climb the other side for a slugfest on top. CPU vs CPU ladder matches now finish (fetch/set up/climb/grab/interrupt AI).
- **WarGames.** Two rings edge to edge under one roofed cage, any team size including 1v1, optional staggered entries (coin toss, interval 0:30–3:00, entrants come through the cage door), "The Match Beyond" once everyone is in, climbing over the ropes between rings, a referee per ring.
- **Steel cage door.** Escape through the door, over the top, either, or off; opponents drag you back in; with escape off you perch on top and can dive.
- **Tables & glass.** Lay a downed opponent on a set-up table; splashes and slams break it into two halves with splinters. Light tubes pop and shatter; shards on the mat cut whoever lands on them.
- **Balance.** CPU singles ≈ 10–14 game-min, submission matches finish (5 rope breaks each), cage/ladder/WarGames finish (`npm run balance`).
- **Save-file universe.** One versioned save per slot (`src/data/save.js`): creations, rings, champions + lineage, W/L records, settings, controls. Champions screen (by promotion: holders, belt, days, defenses, reign #, full lineage) and Roster & Records (W-L-D, recent matches, title history). Old Phase 1–2 local saves migrate automatically.
- **Build-An-Arena venues.** Arena, soundstage/TV studio, stadium, bar, backyard, beach, outdoor music venue + time of day, house lights, colour wash, strobe and haze (Ring editor → VENUE & LIGHTS).
- **Sound + blood.** Surface sounds (canvas, floor, three rope types, turnbuckle, steel, barricade, wood crack, light tube) with pitch variation; bleeding wrestlers leave drip trails and pools and smear opponents.
- Tests: `tests/phase3.mjs` (20 checks) + `tests/phase3-browser.mjs` (12 checks) in `npm test`.

### Known rough edges (Phase 3)
- WarGames CPUs tend to brawl in one ring; entrances in WarGames walk to the ring before resetting outside the door.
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
- Double ring is drawn in the ring editor/matches but matches still use the main ring (WarGames in Phase 3); no barricade around the second ring.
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
