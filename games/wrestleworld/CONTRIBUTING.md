# Contributing

1. `npm run dev`, play your change, then `npm test` (engine sims must finish without errors; browser smoke must PASS when Playwright is installed: `npm i -D playwright && npx playwright install chromium`).
2. `npm run build` and commit **both** `games/wrestleworld/src/**` and the generated `site/wrestleworld/**` in the same commit (the site folder is what deploys).
3. Small commits, descriptive messages (`WrestleWorld: <area>: <what>`). Update `progress.md` / `TODO.md` when you finish or add work.
4. Code style: plain ES modules, no build step, no runtime dependencies, no CDN links. Keep the engine DOM-free.
5. Art/audio must be original or generated in code. Never add third-party game assets, fonts, sprite rips or logos. Real-promotion packs ship text wordmarks; the owner supplies logo images.
6. Every HTML page keeps `<meta name="robots" content="noindex,nofollow">`. Never describe the game as "free" anywhere.
