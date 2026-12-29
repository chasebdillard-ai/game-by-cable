# WrestleWorld 2027 — a GAME by Cable original

A browser pro-wrestling game in the spirit of the classic Japanese 2D wrestling sims: fixed isometric 3/4 camera, pixel-art wrestlers, timing-based grapples, deep edit mode. **100% original code and art** — no third-party game assets, fonts, sprites or logos.

- **Play (live):** https://game.cable-tv.workers.dev/wrestleworld/
- **Status:** Phase 2 (edit mode: wrestlers, belts/titles, rings, promotions; entrances; crisp pixel rendering and detailed rings). See `progress.md` and `TODO.md`.
- **Tech:** plain ES modules + Canvas 2D + WebAudio + Gamepad API. No framework, no bundler, no runtime dependencies. Works offline once loaded (service worker).

## Run it

```bash
cd games/wrestleworld
npm run dev        # http://localhost:8080  (zero-dependency static server, serves src/ directly)
npm run build      # copies src/ -> ../../site/wrestleworld/ and generates the offline service worker
npm test           # engine sims + editor/title/rope tests + browser smoke + editor browser test (Playwright, optional)
npm run packs      # regenerate the original fictional promotion packs from tools/build-default-packs.mjs
```

Deploy = commit `site/wrestleworld/` (output of `npm run build`) to `main`; Cloudflare Workers Builds publishes the repo's `site/` folder.

## Controls (defaults, remappable in Options)

| Action | Keyboard P1 | Keyboard P2 | Xbox | PlayStation |
|---|---|---|---|---|
| Move | WASD (arrows also work in 1P) | Arrows | Left stick / D-pad | Left stick / D-pad |
| Weak (A) | J | Num4 / , | X | □ |
| Medium (B) | K | Num5 / . | A | ✕ |
| Strong (C) | L | Num6 / / | B | ○ |
| Run / Irish whip (in grapple + direction) | I | Num8 / ' | Y | △ |
| Pin | U | Num7 / ; | RB | R1 |
| Use (climb turnbuckle, tag, weapons, enter/exit ring, climb cage/ladder) | O | Num9 / [ | LB | L1 |
| Taunt (also pulls thumbtacks) | P | Num0 / ] | RT | R2 |
| Pause | Esc | Backspace | Menu | Options |

Touch: on-screen stick + A/B/C/RUN and PIN/USE/TAUNT/pause buttons on phones.

**Grappling:** walk into your opponent to lock up. In the short timing window after contact press Weak/Medium/Strong (add a direction for the alternate move). Pressing too early locks you out — don't mash. Strong moves on a fresh opponent get reversed; wear them down first. When your name flashes **SPECIAL**, a Strong grapple fires your finisher.

## Folder map

```
src/            the game (this is exactly what ships)
  engine/       match simulation (rules, states, damage, ring geometry, keyframes)
  ai/           CPU logic
  render/       sprite system + arena/match renderer
  modes/        screens: title, mode select, exhibition, online, options, pause, results, match controller
  net/          online Quick Match: protocol, snapshots, connections
  editor/       edit mode (Phase 2)
  data/         move library, data model, local saves, packs/ (promotion packs)
  input/        keyboard, gamepad, touch
  audio/        generated SFX + chiptune
  assets/       icons
tests/          headless engine sims, human-input sim, browser smoke test, online (two-browser) tests
online/         the Worker + Durable Object behind online Quick Match (deployed with the site's Worker)
tools/          build, dev server, pack generator
schemas/        JSON Schemas for packs, wrestlers, arenas, belts
```

Read `ARCHITECTURE.md` for how it fits together and `AGENTS.md` before changing anything.
