# AGENTS.md — WrestleWorld 2027 (for AI collaborators: Antigravity, Claude Code, Copilot, Hark…)

Owner: Chase ("Cable"). Brand line: **WrestleWorld 2027 — a GAME by Cable original**. Repo root rules in `/AGENTS.md` also apply (noindex, never say "free", no secrets).

## Ground rules
- Source of truth is `games/wrestleworld/src/`. `site/wrestleworld/` is **generated** by `npm run build` — never edit it by hand, always rebuild and commit both.
- Plain JS ES modules, Canvas 2D, WebAudio, Gamepad API. No frameworks, bundlers, CDNs or runtime deps. Node ≥ 18 for tools/tests.
- Engine (`src/engine`, `src/ai`, `src/data/moves.js`, `src/data/data.js`) must stay DOM-free so `tests/sim.mjs` runs in Node.
- Look & feel target: classic isometric Japanese wrestling sims (fixed 3/4 camera, pixel sprites, timing grapples, minimal HUD) — but every asset, name, font and line of code is ours.
- Real promotions (TNA, MLW, NWA, ROH, 1FW, CZW, AEW — owner's decision, never WWE) ship as data packs with text wordmarks and pixel recreations; logo images are dropped in by the owner at `data/packs/<id>/logo.png`. Keep a `SOURCES.md` per real pack (URLs + access date).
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
| canvas resolution / integer pixel scaling | `fitCanvas` in `src/render/render.js` (+ `fit()` in `main.js`) |
| crisp sprites (palette snap, outline) | `src/render/crisp.js` (`drawCrisp`, `crispPortrait`) |
| ring textures, ropes, pads, posts, fans, barricades | `src/render/arena-tex.js` (all colours/logos come from the arena object) |
| rope types + rope physics | `ROPE_TYPES`, `ROPE_STYLE` in `src/data/data.js`; `Match.rebound` uses `m.rope` |
| belt drawing | `src/render/belt.js` (`drawBelt`, `beltThumb`) |
| titles, title changes, lineage | `src/data/titles.js` (pure); recorded by `recordTitle` in `main.js` |
| entrances | `src/modes/entrance.js` (`Entrance`), defaults `entranceFor` in `data.js` |
| editors | `src/modes/edit/` — `edit-menu.js`, `wrestler-editor.js`, `belt-editor.js`, `ring-editor.js`, `promo-editor.js`, shared widgets `common.js` |
| name tags over wrestlers | `drawTags` in `render.js`, setting `tags` (`name`/`color`/`off`) |

## Data schemas
`schemas/*.schema.json` — wrestler, arena, belt, pack, pack index. Wrestler = `{id,name,nick,promo,gender,heightCm,weightKg,align,style,music,look,stats(10),logic(10),moves(slot->moveId)}`.

## Phase 2 notes for collaborators
- **Never** smooth or blur: no `imageSmoothingEnabled = true` on the game canvas, keep `image-rendering: pixelated`, draw sprites through `drawCrisp`, and draw thin details (ropes, pads, fans) in canvas pixels at integer coordinates. World code is authored in design units (416×234 viewport); multiply by `renderer.ZM` for canvas pixels (`renderer.PX(x,y,z)`).
- Static layers (floor, crowd ×3 frames, ring platform, foreground) are rebuilt by `Renderer.buildLayers()` — call it after changing an arena; keep per-frame work light (iPhone).
- Rope labels stay generic: "Modern padded", "Cable", "Classic rope" — no promotion names in-game.
- Editors save to localStorage (`store.js` keys `ww27.*`); uploaded images are downscaled data URLs (`fileToDataURL`). Pack files are never modified by the editors — editing a pack item saves a local override with the same id.
- JSON formats: `{format:'ww27-wrestler', wrestler}`, `{format:'ww27-belt', belt}`, `{format:'ww27-arena', arena}`, `{format:'ww27-pack', promo, wrestlers, titles, arenas}`; share codes are `WW27:` + base64 JSON.
- Tests: `npm test` = engine sims + `tests/editors.mjs` (titles, rope physics, models, schemas) + browser smoke + `tests/editors-browser.mjs` (every editor, persistence, entrance skip, title change). Add a case when you add an editor field.
- Phase 4 real packs: ids `tna, mlw, nwa, roh, 1fw, czw, aew` (never WWE). Owner-supplied roster links and belt reference photos live in the Hark workspace (`/workspace/work/wrestleworld/sources/`), not in the repo.

## Do / don't
- DO keep the fixed-step engine deterministic-ish and allocation-light (60 Hz on iPhone Safari).
- DO add a test case in `tests/sim.mjs` when you add a stipulation.
- DON'T put copyrighted images, real logos or photos into the repo. DON'T rename files without updating these docs.
