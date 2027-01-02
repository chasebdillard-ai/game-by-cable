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
- **Resolution (Phase 2):** `main.js fit()` measures the 16:9 view box in device pixels and calls `fitCanvas()`: the canvas gets `devicePixels / n` pixels (n = whole number, ~640 px wide), and its CSS size is set so the browser scales by exactly n with `image-rendering: pixelated`. No fractional scaling → no blur on desktop or iPhone retina. World drawing is authored in design units (416×234) and scaled by `renderer.ZM`. The HUD canvas covers the same box at full device resolution.
- `crisp.js` — every wrestler/ref is rendered into a small buffer at its real pixel size, alpha is hard-thresholded, each pixel snapped to that wrestler's own palette, and a 1-px outline added; then blitted at integer coordinates.
- `arena-tex.js` — canvas weave pattern, scuffs/wear, fabric skirts (pleats, seam, stitching, printed logos), padded floor mats, steel post sprite, stitched turnbuckle covers + metal hardware, ropes drawn as pixel spans per rope type (padded / cable / twisted) with sag, tape and wobble, pixel fans (idle/bob/cheer frames, signs, varied sizes/hair), steel or padded barricades, stage with truss lights, optional second ring.
- `belt.js` — procedural belts (plate silhouettes incl. custom polygon, engraving layers, side plates, strap textures, gems, or a picture drop-in).
- `sprite.js` — procedural layered pixel wrestlers: a 2D skeleton (hip, torso, head, 2-segment arms/legs) posed by named poses, drawn twice (outline pass + fill pass) with part styles/colours from `look`. Everything in the editor maps to a field here.
- `render.js` — static layers are pre-rendered once per match (crowd ×2 bob frames, floor, ring platform/apron/mat, front barricade, lighting); per frame it draws depth-bucketed entities (back floor → ring platform → back apron → back ropes → in-ring → front ropes → front apron → front floor), the cage, particles, and a crisp high-DPI HUD canvas (names, optional bars, popups, ref counts, banners).

## Modes added in Phase 2
- `modes/entrance.js` — runs before a match while the engine is paused: stage pose with lighting tint + pyro/smoke, ramp walk (walk/strut/run/slow), apron, through the ropes, corner pose; champions raise the belt; tag teams enter together; any button/tap skips. Toggle: Options → Entrances and per match in Exhibition.
- `modes/edit/*` — DOM editors over the game. The ring editor uses the live `Renderer` as its preview (a paused `Match` with `camLock`), so the preview is exactly the in-match look.
- Title matches: Exhibition → Championship sets `rules.title`; `Play.start` puts the title on the ringside podium (`r.podium`; champions never wear it in the match — entrance carry/raise only), `main.recordTitle` applies `titles.applyTitleResult` (no change on DQ/count-out) and stores holders + lineage in `ww27.titleState`.

## Data (`data/`)
- `moves.js` — 170 moves: templates (`STRIKE`, `G` grapples, `GS` ground strikes, `SUB` holds, `DIVES`, `TAUNTS`) + the library table + `SLOTS` (35 moveset slots).
- `data.js` — defaults and normalisers for wrestlers, rules, arenas, belts.
- `store.js` — loads promotion packs (`data/packs/index.json` → `<id>/pack.json`, optional `logo.png`), merges localStorage customs, exports/imports share codes.
- Schemas for all of these are in `/schemas`.

## Promotion packs
A pack is a folder `src/data/packs/<id>/` with `pack.json` (name, colours, arena(s), belts, roster, events) plus optional images (`logo.png`, `events/<slug>.png`, `belts/<id>.png`). Add its id to `index.json` and it appears in every menu.

## Phase 3 additions
- **Save file** (`data/save.js`): one JSON document per slot `{format:'ww27-save', version, slot, rev, updated, data:{wrestlers, arenas, titles, promos, titleState, records, settings, controls, lastSetup}}` behind a backend interface (`LocalBackend` now; a cloud backend implements the same calls). `store.js` and `input.js` read/write only through it. Legacy Phase 1–2 keys migrate into slot 1 once.
- **Universe:** `main.onMatchEnd` → `recordTitle` (`titles.applyTitleResult` + `newHolders`) → `recordResult` (`records.applyRecords`). `modes/universe.js` renders Champions and Roster & Records from the save.
- **Geometry:** `RingGeo` takes a centre; `MultiRing` joins two rings edge to edge (WarCage) with the same API; `PolyGeo` is the outline used for floor, crowd, barricades and the roofed cage. Edges facing the other ring are `inner` (walking through them = `crossOver`).
- **Stipulations in `Match`:** `effectiveRules(rules, sides)` derives dq/countout/escape/multi; cage door (`door`, `startDoorExit`, `pullBack`), WarCage (`wg` queue, `falls` gate, `beyond`), ladder (`item`, `startClimbLadder` two sides, `startGrab` mini-game, `shakeLadder`, `tipLadder`, `startLadderBrawl`), tables (`onTable`, `breakTable`), glass (`shatterTube`, `glassCut`). Multiple referees live in `m.refs` (one per ring).
- **Renderer:** loops `ring.rings` for platforms/ropes, draws the cage/roof/door from the outline, the hanging prize (`drawItem`, real belt art via `beltThumb`), the grab HUD (`drawGrab`), venue backdrop (static layer) and venue lighting (per frame).

## 2026-12-29 additions
- **Chamber of Elimination** (`engine/chamber.js`; redrawn 2026-12-29 as an all-black ROUND structure: `chamberRadius`, 28-sided `chamberWall`, `chamberFloor` widens the ringside floor so barricades/crowd sit outside it, rounded pods with circular collision `POD_R`; art in `render/chamber-draw.js` — `paintChamberFloor` steel-grate deck in the static floor layer, domed chain-link roof on radial ribs + hub + rigging, semicircular pods with a sliding curved door and rounded cap): `setupChamber(m)` builds `m.ch = { pods, queue, next, every, cd, flash, elims, starters, opened }` (`every` = `rules.entryEvery` × 60 s); `updChamber` runs the countdown and opens pods; `chamberElim` is the `endMatch` hook (pinfall/submission eliminates the losing side and returns true while more than one side is left). Drawing in `render/chamber-draw.js`. `result.elims` = `[{team, ids, names, by, byName, method, clock}]` in elimination order.
- **Eliminations (shared):** `Match.updElims` lets eliminated wrestlers lie a moment then leave (`hidden`, state `waiting`) — used by Chamber and Tables tag. The results screen (`elimBlock` in `modes/menus.js`) shows `result.elims` when there are 2+.
- **Tables Match:** `rules.tables` (effectiveRules: no pins/subs/DQ/count-out). Constructor places ringside tables; `checkLand` breaks a set-up table only if `def.onTable` or `onTableTop(T, x, y)`; `breakTable` → `tablesBreak(def, att)` decides whether it counts (opponent's offense only), eliminates, and ends the match when one side is left (`m.tElims` → `result.elims` for tag). Tag uses tornado rules (everyone legal). AI: `Brain.tablesPlan` + table hooks in `wantFloor`.
- **Venues:** `render/venues-extra.js` exports `EXTRA_VENUES = { baseball, cruise }`, each `{ backdrop(r,b,A,G,LW,LH), floor(r,b,A,G,floorP) }`. `arena-tex.venueBackdrop` dispatches to `backdrop` (outside the barricade, painted before the ringside floor); `arena-tex.venueFloor` (called from `Renderer.buildLayers` right after the floor colour, before the mats) paints the ringside floor detail (infield / teak). Far scenery is a screen-space horizon (like the beach/outdoor venues); near detail is world space via `r.P`. `venueSway(A, t)` offsets the camera when `A.venue === 'cruise' && A.sway`.
- **Navigation:** `modes/ui.js` adds the Back button in `mount/refresh` (`addBack`) when `canGoBack()` (screen has `onBack` or a stack, and not `noBack` — the title); `goBack()` = the B/Esc path (closes a picker first, then `onBack`, else `back()`). `main.js` keeps a guard history entry: `popstate` → match: pause, otherwise `ui.goBack()`, then re-arms; on the title it lets the gesture leave. `#mpause` (touch, `body.in-match`) pauses any match.

## Battle Royal (2026-12-29)
`engine/royal.js` owns match type `royal` (3–6 singles, all legal). `setupRoyal` spreads everyone around the ring and builds `m.ry = { elims, feed, gang, noRopes, tries/oks }`. Actions: lock-up won near the ropes with STRONG (or any grapple held toward the ropes) → `startToss('lift')`; MED + direction away from the ropes → `startDrive` (clinch him back into the ropes, left dazed there); a running / medium-strong strike into a man on the ropes → `'clothes'`; USE/PIN by a downed man near the ropes → `'dump'`. `tossed` flies up and over the top rope (barbed wire hurts) and either lands on the floor (`overTop` → `updRoyal` eliminates on the floor touch) or catches the rope (`catchChance`) → `hang` on the apron: a ping-pong needle + gold zone (press in the zone = `skin` back over the top rope; 2 misses or the grip timer = falls; strikes can knock him off, light ones he can hold on through). `updRoyal` also runs the CPU gang-up on the biggest man (`m.ry.gang`, +0.3 toss chance per helper) and walks eliminated wrestlers around the ringside floor to the entrance ramp (`leaving` → hidden). Last side left → `endMatch(team, 'Battle Royal')` + "X WINS THE BATTLE ROYAL!". HUD: `render/royal-hud.js` (left counter, elimination feed, skin-the-cat meter; tap anywhere on touch = press). Tournament format `royal`: one battle royal (≤6) or heats of ≤6 + final (`data/tournament.js`).

## Phase 5 feel (2026-12-29)
- **Ring give:** `Match.ringImpact` events → `Renderer.ringImpact/stepRing` (spring-damped ring bob, canvas dips ≤ 6) and rope stretch FX; audio synthesizes the board boom.
- **Animation:** `walkPose`/`breathe` add weight shift and breathing; `Renderer.smoothPose` eases drawn poses toward the engine pose (snaps on big `r`/`sp` jumps); `crisp.js` caches finished frames (LRU 700) and blits squashed frames for `sp` turns.
- **Strikes:** templates may set `travel`/`tko` (auto-spacing leap) and moves `snap` (snap-back bump reaction).
- **Aerials:** states `runClimb`, `spring`, `top`, `dive` (`startDive`/`updDive`, ballistic arc, ~0.6 s to the floor); `rollOut` puts a downed man on the floor; the CPU's `divePlan`/`plannedDive` follow up with a dive.
- **Grapple flow:** lock-up `WIN0..WIN1` + `SWEET` (PERFECT), `successChance` gating, heat meter, comebacks, near-fall drama; referee kneels upstage of the cover.
- **Entrances:** `modes/entrance.js` walks (stride-matched), beats, `beltCarry`/`beltRaise`; the carried belt is drawn in the world pass by `drawBeltCarry` from the pose joints.

## Online Quick Match (2026-12-29)
`modes/online.js` (screens + `NetMatch` controller; `main.js` routes `mode === 'online'` to `game.net.frame`) · `net/proto.js` (constants, input codec, validation; DOM-free) · `net/snap.js` (`SnapWriter` host → delta snapshots, `SnapReader` guest → buffered, interpolated, written into a never-stepped `Match`; DOM-free) · `net/link.js` (`Queue` + `Room` WebSockets to `/ww-online/*`, WebRTC upgrade, pings) · `online/worker.js` (the `game` Worker's script for `/ww-online/*` only + Durable Object `WWOnline`: queue + rooms).
Host: `m.step([localInput, remoteInput])` → every 3 steps `SnapWriter.write(m, events)` → room/P2P. Guest: `SnapReader.push` → `apply(clock)` (~120 ms behind, eased) → `Play.events()` (sfx/renderer) → `Renderer.draw`. `Play.start(setup, { resolve, arena })` takes pack-only wrestlers/ring for online matches. `Renderer.whoLabel` puts YOU over your own wrestler.

## Graphics modes (enhancement sprint, 2027-01-02)
Options → Graphics (`settings().gfx`): `auto` (default) / `hd` / `classic`. `main.js fit()` picks the canvas: classic = ~640 px wide
(as before); HD = whole-number scale to ≤ ~1100 px wide (`fitCanvas(..., hd)`, 1920 → 960×540) and `crispMode.soft` (crisp.js keeps
sprite.js's shading/anti-aliasing inside the silhouette instead of palette-snapping; outline kept). `auto` = HD on non-phone screens
≥ 1600 device px wide; `main.watchGfx` drops a device to classic resolution for good (`ww27.gfxLow`) if HD averages < 40 fps over 3 s
of a match (choosing HD in Options clears it). Every mode but `classic` gets `Renderer.bakeLight()`: house falloff with distance
from the ring, cool haze over the far crowd and a warm key light on the ring, baked into the static layers (no per-frame cost).

## Entrance music slots (2027-01-02)
`audio/music/tracks.js` maps a theme name to a recording `{file, credit, license, bpm, hitAt, loopStart, loopEnd}`; `playTheme(name)`
plays the file looped (chiptune covers the load and any failure), `themeHitAt(name)` gives the stop-start hit the entrance fires its
pyro on (the stage pose holds until just after it). Per-wrestler overrides (music slot + entrance fields) live in
`data/presentation.js` and are merged over pack data in `store.rebuild()`. Recordings are not pre-cached by the service worker
(cached on first play). Policy: originals only, except verified royalty-free tracks the owner supplies (credited in Options → About).
Originals are synthesised by the sprint tool (`/workspace/work/ww-enhance/music/gen.py` + `tracks.py`, not in the repo).
