# WrestleWorld 2027 — progress

_Updated 2026-12-28 (Phase 2)._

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
