# WrestleWorld 2027 — progress

_Updated 2026-12-28 (Phase 1)._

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
