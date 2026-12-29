# Architecture

## Loop
`main.js` runs one `requestAnimationFrame` loop: `input.poll()` → menu events go to `modes/ui.js` (focus navigation) or, during a match, `modes/play.js` steps the `Match` at a **fixed 60 Hz** (`engine/match.js`, `DT = 1/60`) and calls `Renderer.draw()`. Watch-mode speed multiplies the accumulator; *skip to finish* runs steps without rendering until the match ends.

## Engine (`engine/`)
- `ring.js` — `RingGeo`: the ring is a convex polygon (4 or 6 sides) in world units (~1 m). Signed distance to the ropes (`sd`) decides ring / apron / floor, rope rebounds, exits, rope breaks. Isometric projection: `sx = (x - y) * 11`, `sy = (x + y) * 5.5 - z`.
- `match.js` — `Match` owns wrestlers, referee, objects (weapons), decals, rules and win conditions. Each `Wrestler` is a small state machine (`stand, run, whipped, atk, lockup, pairA/pairD, down, getup, pin/pinned, subA/subD, top, dive, apron, trans, climbCage, climbLadder, grab, ...`).
  - **Lock-up:** walking into an opponent starts a lock-up; the timing window is `WIN0..WIN1` seconds after contact; an early press locks that wrestler out. The winner's button + direction picks a moveset slot; `successChance()` decides if it lands (tier vs. opponent damage, tech, stamina, weight class) or gets reversed.
  - **Paired moves** play keyframe timelines from `data/moves.js` (attacker pose, defender pose, defender offset); hits apply part damage at hit times; landing checks tables/thumbtacks.
  - **Damage** is per body part (head/body/arms/legs) plus stamina and spirit. Spirit 100 → `SPECIAL` (finisher) for ~14 s. `dmgRatio()` drives move success, kick-out difficulty, down time.
  - **Pins:** ref must be near; counts every 0.8 s; the defender mashes a kick-out meter whose requirement rises with damage. **Submissions:** tug-of-war meter, rope breaks, crawling to ropes.
  - **Rules** come from `data/data.js effectiveRules()` (normal / no-DQ / submission / falls count anywhere / steel cage / ladder; barbed wire, blood, weapons, DQ, count-out, rope breaks, time limit, tornado).
  - Engine emits `events` (sfx, banners, sparks, crowd reactions) that the renderer and audio consume; the engine never touches the DOM, so it runs in Node for tests.
- `frames.js` — keyframe resolution/interpolation.

## AI (`ai/ai.js`)
`Brain.think()` returns the same input object a human produces (`{wx, wy, pressed, held}`), so CPU and players share every code path. Decisions are shaped by the wrestler's 10 logic sliders and the match difficulty (`DIFF` in match.js: lock-up timing accuracy, reaction, mash rate, kick-out).

## Rendering (`render/`)
- `sprite.js` — procedural layered pixel wrestlers: a 2D skeleton (hip, torso, head, 2-segment arms/legs) posed by named poses, drawn twice (outline pass + fill pass) with part styles/colours from `look`. Everything in the editor maps to a field here.
- `render.js` — static layers are pre-rendered once per match (crowd ×2 bob frames, floor, ring platform/apron/mat, front barricade, lighting); per frame it draws depth-bucketed entities (back floor → ring platform → back apron → back ropes → in-ring → front ropes → front apron → front floor), the cage, particles, and a crisp high-DPI HUD canvas (names, optional bars, popups, ref counts, banners).

## Data (`data/`)
- `moves.js` — 170 moves: templates (`STRIKE`, `G` grapples, `GS` ground strikes, `SUB` holds, `DIVES`, `TAUNTS`) + the library table + `SLOTS` (35 moveset slots).
- `data.js` — defaults and normalisers for wrestlers, rules, arenas, belts.
- `store.js` — loads promotion packs (`data/packs/index.json` → `<id>/pack.json`, optional `logo.png`), merges localStorage customs, exports/imports share codes.
- Schemas for all of these are in `/schemas`.

## Promotion packs
A pack is a folder `src/data/packs/<id>/` with `pack.json` (name, colours, arena(s), belts, roster, events) plus optional images (`logo.png`, `events/<slug>.png`, `belts/<id>.png`). Add its id to `index.json` and it appears in every menu.
