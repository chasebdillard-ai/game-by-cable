# AGENTS.md — WrestleWorld 2027 (for AI collaborators: Antigravity, Claude Code, Copilot, Hark…)

Owner: Chase ("Cable"). Brand line: **WrestleWorld 2027 — a GAME by Cable original**. Repo root rules in `/AGENTS.md` also apply (noindex, never say "free", no secrets).

## Ground rules
- Source of truth is `games/wrestleworld/src/`. `site/wrestleworld/` is **generated** by `npm run build` — never edit it by hand, always rebuild and commit both.
- Plain JS ES modules, Canvas 2D, WebAudio, Gamepad API. No frameworks, bundlers, CDNs or runtime deps. Node ≥ 18 for tools/tests.
- Engine (`src/engine`, `src/ai`, `src/data/moves.js`, `src/data/data.js`) must stay DOM-free so `tests/sim.mjs` runs in Node.
- Look & feel target: classic isometric Japanese wrestling sims (fixed 3/4 camera, pixel sprites, timing grapples, minimal HUD) — but every asset, name, font and line of code is ours.
- Real promotions (TNA, MLW, NWA, ROH, 1FW, CZW — owner's decision, never WWE) ship as data packs with text wordmarks and pixel recreations; logo images are dropped in by the owner at `data/packs/<id>/logo.png`. Keep a `SOURCES.md` per real pack (URLs + access date).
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

## Data schemas
`schemas/*.schema.json` — wrestler, arena, belt, pack, pack index. Wrestler = `{id,name,nick,promo,gender,heightCm,weightKg,align,style,music,look,stats(10),logic(10),moves(slot->moveId)}`.

## Do / don't
- DO keep the fixed-step engine deterministic-ish and allocation-light (60 Hz on iPhone Safari).
- DO add a test case in `tests/sim.mjs` when you add a stipulation.
- DON'T put copyrighted images, real logos or photos into the repo. DON'T rename files without updating these docs.
