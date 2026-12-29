# AGENTS.md — WrestleWorld 2027 (for AI collaborators: Antigravity, Claude Code, Copilot, Hark…)

Owner: Chase ("Cable"). Brand line: **WrestleWorld 2027 — a GAME by Cable original**. Repo root rules in `/AGENTS.md` also apply (noindex, never say "free", no secrets).

## Ground rules
- Source of truth is `games/wrestleworld/src/`. `site/wrestleworld/` is **generated** by `npm run build` — never edit it by hand, always rebuild and commit both.
- Plain JS ES modules, Canvas 2D, WebAudio, Gamepad API. No frameworks, bundlers, CDNs or runtime deps. Node ≥ 18 for tools/tests.
- Engine (`src/engine`, `src/ai`, `src/data/moves.js`, `src/data/data.js`) must stay DOM-free so `tests/sim.mjs` runs in Node.
- Look & feel target: classic isometric Japanese wrestling sims (fixed 3/4 camera, pixel sprites, timing grapples, minimal HUD) — but every asset, name, font and line of code is ours.
- Real promotions (TNA, MLW, NWA, ROH, GCW, AEW — owner's decision, never WWE) ship as data packs with text wordmarks and pixel recreations; logo images are dropped in by the owner at `data/packs/<id>/logo.png`. Keep a `SOURCES.md` per real pack (URLs + access date).
- Work in phases; each phase ends with screenshots in `/workspace/work/wrestleworld/phaseN/` (Hark workspace) and an updated `progress.md`.

## Run / test
```
npm run dev | npm run build | npm test | npm run test:engine | node tests/human.mjs
```
`window.WW` is exposed in the browser for debugging/tests (`WW.startMatch(setup)`, `WW.play.m` = current Match, `WW.play.skip()`).

## Where things live
| Need to change… | File |
|---|---|
| a move / add a move | `src/data/moves.js` (`add(...)` line + template) |
| moveset slots | `SLOTS`, `DEFAULT_SET` in `src/data/moves.js` |
| poses / sprite parts | `POSES`, `drawWrestler`, option lists in `src/render/sprite.js` |
| rules / stipulations | `effectiveRules` in `src/data/data.js`, `Match.updRules`, `Match` constructor |
| grapple timing | `WIN0`, `WIN1`, `LOCK_MAX` in `src/engine/match.js` |
| balance (damage, match length) | `DMG`, `CLOCK`, `downTime`, `successChance`, `startPin.need` |
| CPU behaviour | `src/ai/ai.js` |
| ring look | arena objects in packs; drawing in `src/render/render.js` |
| menus | `src/modes/menus.js` (+ `ui.js` for focus navigation) |
| controls | `src/input/input.js` (`DEFAULT_KB`, `DEFAULT_PAD`), touch in `input/touch.js` |
| sound/music | `src/audio/audio.js` |
| save file (slots, versions, export/import, merge) | `src/data/save.js` (+ `schemas/save.schema.json`) |
| W/L records, reign days | `src/data/records.js` |
| Champions / Roster & Records screens | `src/modes/universe.js` |
| title rules per match type, eligible titles | `titleRules`, `eligibleTitles`, `newHolders` in `src/data/titles.js` |
| WarCage double ring geometry | `MultiRing`, `PolyGeo`, `doubleOffset` in `src/engine/ring.js` |
| WarCage entries, cage door, ladder mini-game, tables | `setupWarCage/updWarCage`, `setupDoor/updDoorExit`, `startGrab/updGrab`, `breakTable` in `match.js` |
| venues + lighting | `VENUES` in `data.js`; `venueBackdrop`, `venueLight` in `render/arena-tex.js` |
| canvas resolution / integer pixel scaling | `fitCanvas` in `src/render/render.js` (+ `fit()` in `main.js`) |
| crisp sprites (palette snap, outline) | `src/render/crisp.js` (`drawCrisp`, `crispPortrait`) |
| ring textures, ropes, pads, posts, fans, barricades | `src/render/arena-tex.js` (all colours/logos come from the arena object) |
| rope types + rope physics | `ROPE_TYPES`, `ROPE_STYLE` in `src/data/data.js`; `Match.rebound` uses `m.rope` |
| belt drawing | `src/render/belt.js` (`drawBelt`, `beltThumb`) |
| titles, title changes, lineage | `src/data/titles.js` (pure); recorded by `recordTitle` in `main.js` |
| entrances | `src/modes/entrance.js` (`Entrance`), defaults `entranceFor` in `data.js` |
| editors | `src/modes/edit/` — `edit-menu.js`, `wrestler-editor.js`, `belt-editor.js`, `ring-editor.js`, `promo-editor.js`, shared widgets `common.js` |
| Chamber of Elimination (pods, entries, eliminations) | `src/engine/chamber.js` (+ `render/chamber-draw.js`); `chamberElim` is called from `Match.endMatch` |
| Tables Match (what counts, tables at ringside, CPU) | `tablesBreak`, `onTableTop`, `checkLand`, `breakTable` in `match.js`; `Brain.tablesPlan` in `ai.js` |
| elimination order on the results screen | `result.elims` (Chamber `m.ch.elims`, Tables tag `m.tElims`); `elimBlock` in `modes/menus.js` |
| baseball stadium / cruise ship venues | `VENUES` in `data.js` (presets); `src/render/venues-extra.js` (`EXTRA_VENUES` backdrop + floor painters, `venueSway`) |
| Back button, phone back gesture, in-match pause on touch | `addBack/canGoBack/goBack` in `modes/ui.js`; `popstate` guard + `#mpause` in `main.js`; styles `.backbtn`, `#mpause` in `css/style.css` |
| name tags over wrestlers | `drawTags` in `render.js`, setting `tags` (`name`/`color`/`off`) |

## Phase 3 notes for collaborators
- **Saves:** never touch `localStorage` directly. All player data goes through `src/data/save.js` (`get/set/update`, slots, export/import, `mergeData`, `onChange`). `store.js` wraps it for the DB lists. Bump `SAVE_VERSION` and add a step in `migrate()` when you change the shape; schema in `schemas/save.schema.json`.
- **Rings:** `RingGeo(sides, cx, cy)` can be off-centre; `MultiRing` (WarCage) exposes the same API (`area/sd/nearestEdge/clampTo/corner*`) plus `rings`, `outline` (convex hull, a `PolyGeo`) and `edge.inner` for the ropes between the rings. Renderers loop `ring.rings` for platforms/ropes and use `ring.outline` for floor, crowd, barricades and the cage.
- **Ladder mini-game:** `Match.startGrab/updGrab` (`GRIPS`, `newZone`), contests in `shakeLadder/tipLadder/startLadderBrawl`; CPU timing in `Brain.grabPress`; HUD in `Renderer.drawGrab`. `lateK()` softens contests late in a match so CPU matches finish.
- **Titles:** `titles.titleRules(type, opts)` (text + which finishes change the title), `eligibleTitles(titles, size, type)`, `newHolders(...)`, `holderCount` reads `teamSize` (1/2/3). `main.recordTitle` + `recordResult` write titleState + records.
- **Venues:** `VENUES` / `applyVenue` in `data.js`; painting in `arena-tex.js` (`venueBackdrop`, `venueLight`).
- **Balance:** `npm run balance [N] [caseJSON]` prints finish rate + average length per stipulation; `node tools/trace.mjs '{"rules":{"type":"ladder"}}'` prints wrestler states over time. Run both after touching AI or damage.
- **Sounds:** use `Match.thud(w, impact)` for bodies hitting a surface; rope sounds are `rope_<ropeType>`; every SFX gets ±6% pitch variation in `audio.js`.

## 2026-12-29 notes for collaborators
- **Every screen must be escapable on a phone.** A screen object with `onBack` (or pushed with `show(x, true)`) gets the ◀ BACK button automatically; set `noBack: true` only for the title. Don't hide `.backbtn`/`#mpause`; keep `.hdr` titles clear of it (`body.has-back .hdr` adds left padding). `npm run test:back` checks iPhone portrait + landscape.
- **New match types:** add to `RULE_TYPES`, `effectiveRules`, `titleRules` (titles can be on the line in every type), a `FINISH_CASES` row in `tests/finish.mjs` (no draws, no time limits — every match must end with a winner), and the CPU plan in `ai.js`.
- **Tables:** never break a table on proximity alone — use `onTableTop` / `def.onTable`.
- **New venues:** add a preset to `VENUES`, painters to `EXTRA_VENUES` (original pixel art drawn in code; no image assets, no real venue/brand names), the id to `schemas/arena.schema.json` (`tests/phase3.mjs` checks the enum matches `VENUES`).

## Data schemas
`schemas/*.schema.json` — wrestler, arena, belt, pack, pack index. Wrestler = `{id,name,nick,promo,gender,heightCm,weightKg,align,style,music,look,stats(10),logic(10),moves(slot->moveId)}`.

## Phase 2 notes for collaborators
- **Never** smooth or blur: no `imageSmoothingEnabled = true` on the game canvas, keep `image-rendering: pixelated`, draw sprites through `drawCrisp`, and draw thin details (ropes, pads, fans) in canvas pixels at integer coordinates. World code is authored in design units (416×234 viewport); multiply by `renderer.ZM` for canvas pixels (`renderer.PX(x,y,z)`).
- Static layers (floor, crowd ×3 frames, ring platform, foreground) are rebuilt by `Renderer.buildLayers()` — call it after changing an arena; keep per-frame work light (iPhone).
- Rope labels stay generic: "Modern padded", "Cable", "Classic rope" — no promotion names in-game.
- Editors save through `store.js` into the save file (`save.js`, slot docs `ww27.save.<slot>`); uploaded images are downscaled data URLs (`fileToDataURL`). Pack files are never modified by the editors — editing a pack item saves a local override with the same id.
- JSON formats: `{format:'ww27-wrestler', wrestler}`, `{format:'ww27-belt', belt}`, `{format:'ww27-arena', arena}`, `{format:'ww27-pack', promo, wrestlers, titles, arenas}`; share codes are `WW27:` + base64 JSON.
- Tests: `npm test` = engine sims + `tests/editors.mjs` + `tests/phase3.mjs` (titles, rope physics, models, schemas) + browser smoke + `tests/editors-browser.mjs` (every editor, persistence, entrance skip, title change). Add a case when you add an editor field.
- Phase 4 real packs: ids `tna, mlw, nwa, roh, gcw, aew` (never WWE). Owner-supplied roster links and belt reference photos live in the Hark workspace (`/workspace/work/wrestleworld/sources/`), not in the repo.

## Do / don't
- DO keep the fixed-step engine deterministic-ish and allocation-light (60 Hz on iPhone Safari).
- DO add a test case in `tests/sim.mjs` when you add a stipulation.
- DON'T put copyrighted images, real logos or photos into the repo. DON'T rename files without updating these docs.
