# Multiplayer (Later, Optional)

Silent Oath launches single-player. Multiplayer is a Year 3 option with a go/no-go gate: at least 50,000 monthly active players, server costs under 15% of support revenue, and a stable single-player game.

| Mode | Description | Tech |
|---|---|---|
| Co-op Crews (2 to 4) | Heists and turf wars together; host's world | WebRTC data channels, host-authoritative; Durable Object as signaling and room state |
| Shared leaderboards and ghosts | Race ghosts, heist times | Already in scope at launch (replays in R2) |
| Postcards and photo sharing | Share photo-mode shots and spawn links | Launch feature |
| Persistent open world (MMO-style) | Not planned | Too costly for the browser and the budget |

Design rules for later co-op: no player-versus-player griefing in free roam, cosmetic-only rewards stay fair, and the save model keeps each player's progress in their own world.

# Monetization

**Free to play. No pay-to-win, ever.** Real money buys only cosmetics or supports the creator. Nothing sold affects money, weapons, stats, cars' performance, heat, or story access.

| Option | What players get | Price (guide) | Rules |
|---|---|---|---|
| **Cable Perks tie-in** | Cable Perks members get a monthly cosmetic drop (a Marble car finish, a charcoal three-piece suit, a "Channel C" TV easter egg at the hub), early beta access and a supporter badge on leaderboards | Included with Cable Perks | Linked by redeeming a Perks code in the game account; server-validated, single-use per account |
| Founder's Pack (one-time) | A set of period cosmetics (hat, suit, paint, horn tune), name in the credits | $14.99 | Available until launch +3 months |
| Cosmetic packs | Themed outfits and paint (for example "Neapolitan Summer", "Neon Row Nights") | $2.99 to $7.99 | Direct purchase, shown before buying; no random items |
| Season Supporter | Extra cosmetic track in each season (the free track stays complete) | $4.99 per season | All gameplay content stays free |
| Donations / tip jar | Thanks and a badge | Any amount | Optional |

**Never:** loot boxes or random paid rewards, paid currency, paid cash or XP boosters, paid weapons, paid car performance, energy timers, ads that interrupt play, data selling.

**Payments:** Cable Perks currently runs on manual payments (Cash App, Venmo, PayPal) and an emailed code. The game keeps that path through code redemption (codes stored hashed in D1, one use per account), and adds a payment processor with automatic refunds, sales tax and receipts (Stripe Checkout or a merchant of record such as Paddle or Lemon Squeezy) before cosmetic packs go on sale. All purchases require a signed-in 17+ account.

**Revenue model target (indicative):** 2 to 4% of monthly actives paying an average of $6 per month; cost floor (Cloudflare Workers Paid plan, R2 egress-free storage, D1) stays under $200 per month until 100,000 monthly actives.

# Analytics

Privacy-respecting, first-party telemetry to Cloudflare Analytics Engine. Pseudonymous ids, no third-party trackers, consent prompt where required (EU/UK), and an opt-out in settings.

| Event group | Examples |
|---|---|
| Session | Start, end, device tier, fps percentiles, load times, crashes (error + stack) |
| Funnel | Age gate passed, first mission start and finish, every mission start/fail/complete with time and checkpoint |
| Systems | Camera mode time share, fuel run-outs, car wrecks by cause, heat escapes, deaths by cause |
| Economy | Income by source, spend by sink, net worth at playtime milestones |
| Content | Activity starts and completions, Strangers progress, heist approaches, ending chosen |
| Accessibility | Settings used (aggregated) |

| KPI | Target |
|---|---|
| Age-gate-to-play conversion | 90% |
| Mission 1 completion | 80% of starters |
| Day 1 / 7 / 30 retention | 40% / 18% / 8% |
| Story completion | 25% of players who finish Act I |
| Crash-free sessions | 99.5% |
| Median first-load to playable | Under 20 s on broadband |
| p95 frame time on target tier | Within 10% of budget |

# QA and Testing

| Layer | Tooling | What |
|---|---|---|
| Unit tests | Vitest | ECS systems, economy math, fuel and damage formulas, save migrations |
| Integration | Vitest plus a headless game harness (no rendering) | Mission scripts run start to finish with bots; economy simulations over 100 hours |
| End-to-end | Playwright (Chromium, Firefox, WebKit) with GPU-enabled runners | Boot, age gate, sign-in, save/load, mission 1 smoke test, screenshot diffs of key views |
| Performance | Scripted benchmark drives (a fixed route through 6 districts in each weather) on a device lab | Fails CI if p95 frame time regresses more than 10% |
| Device matrix | Physical: a mid Windows laptop (Iris Xe), a GTX 1060 PC, M1 MacBook Air, iPhone 12 and 15, a Snapdragon 778G Android, a Galaxy S23; cloud: BrowserStack for browser versions | Every release candidate |
| Save safety | Fuzzed save files, power-cut tests (kill the tab mid-write), conflict scenarios across 2 devices | Zero corrupted saves is a release gate |
| Playtests | Weekly internal; monthly external (Cable Perks members first, under NDA in alpha) | Fun, difficulty, comprehension, motion sickness |
| Accessibility | Checklist per section 24; tests with colorblind and one-handed players | Before beta |
| Backend | Wrangler local tests, Miniflare, load test for 5,000 concurrent saves per minute | Before open beta |

Bug triage: severity S1 (crash, save loss, blocker) to S4 (cosmetic); no S1 or S2 at launch.

# Localization

| Phase | Languages | Scope |
|---|---|---|
| Launch | English | Full VO and text |
| Launch +4 months | Italian, Spanish (Latin America), Portuguese (Brazil), French, German | Subtitles and UI |
| Year 2 | Polish, Turkish, Japanese, Korean, Simplified Chinese | Subtitles and UI, pending data |

Rules: all strings in ICU MessageFormat files keyed by id (`mission.m01.obj.drive_home`), no concatenated strings, room for 35% text expansion, fonts with full Latin Extended (CJK fonts streamed on demand). Story Italian lines (Rosa, Nonna Filomena) stay in Italian with subtitles in every language. A localization QA pass per language checks truncation and context. Radio songs are not translated; DJ links are subtitled.

# Risk Register

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| 1 | **Browser realism ceiling.** Browsers cannot match native AAA open-world games: no hardware ray tracing in WebGPU, lower memory limits (mobile Safari tabs can be killed around 1 to 1.5 GB), limited multithreaded rendering, shader compile hitches, and slower asset streaming | High | High | Be honest in marketing (show real captures only). Get closest with baked GI and lightmaps, light probes, impostors, aggressive LOD and cell streaming, instancing, KTX2, pre-warmed pipelines, dynamic resolution, and tiered quality. Ultra targets strong PCs; phones get the Low tier by design |
| 2 | Scope: an open world plus 24-hour story is large for a small team | High | High | Vertical slice gate; systemic content over hand-made; cut list prepared (Grayrock Island, boats, 2 heists) |
| 3 | Performance on phones (thermal throttling, memory) | High | Medium | Low tier, 30 fps cap, battery saver, smaller cells, early device testing from week 4 |
| 4 | Trademark conflict on "Silent Oath" | Medium | High | Clearance before any public use; subtitle fallback |
| 5 | Too close to inspirations (look, names, missions) | Medium | High | IP rules (section 25), legal review of key art and trailers, originality review of all names |
| 6 | Save loss or sync bugs | Medium | Very high | Atomic writes, revisions, conflict UI, fuzz tests, export |
| 7 | WebGPU fragmentation (browser versions, driver bugs) | Medium | Medium | WebGL 2 fallback path always tested; feature detection; blocklist for bad drivers |
| 8 | Music rights mistakes | Low | High | Commission-only plus verified public domain; license files in repo; no Content ID |
| 9 | Age-gate and privacy compliance | Low | High | Neutral gate, minimal data, legal review before beta |
| 10 | Monetization too weak to fund live ops | Medium | Medium | Low-cost Cloudflare stack, Cable Perks tie-in, cosmetic packs, a desktop release on Steam |
| 11 | Motion sickness in first person | Medium | Medium | Comfort options (section 24) tested in playtests |
| 12 | Depiction of Italian-Americans seen as stereotyping | Medium | Medium | Cultural consultant, warm and specific characters, no slurs, no accents as jokes |
| 13 | Content capacity of an AI-assisted solo creator | High | High | Clear specs (this GDD), small task tickets, automated tests, contract artists and VO for what code cannot do |
| 14 | Cheating on leaderboards | Medium | Low | Server checks and replay review |

# Team and Tooling

The realistic setup is **Cable as creative director and producer, AI coding agents for most engineering under clear tickets, and contractors for art, animation, audio and voice**, growing as revenue allows.

| Role | Phase 1 (slice) | Alpha to launch | Source |
|---|---|---|---|
| Creative director / producer | Cable | Cable | In-house |
| Engineering (engine, gameplay, backend) | AI coding agent plus 1 part-time senior web graphics contractor for reviews | Add 1 to 2 gameplay engineers (contract) | Contract |
| Technical artist (pipeline, shaders, lighting bakes) | 1 part-time | 1 full-time | Contract |
| Environment artists | 1 | 3 to 4 | Contract / outsourcing studio |
| Character artist | 1 (Renzo, 3 NPC kits) | 2 | Contract |
| Vehicle artist | 1 (2 cars) | 2 | Contract |
| Animator / mocap cleanup | 1 part-time | 2 | Contract |
| Writer / narrative designer | Cable plus 1 contract writer | 1 to 2 | Contract |
| Composer and music producers | 1 for slice | 4 to 6 commissioned artists | Contract |
| Sound designer | 1 part-time | 1 | Contract |
| VO actors | 3 (Renzo, Rosa, Gino) | 12 main, 40 supporting | Contract |
| QA | Automated plus Cable | 2 testers plus Perks playtesters | Contract |
| Legal (trademark, privacy, contracts) | Trademark search | Ongoing | Firm |
| Cultural consultant | n/a | 1 | Contract |

**Tools:** GitHub (repo, issues, Actions CI), Blender, Substance or open alternatives (Material Maker), RealityScan/Meshroom for scans, Rokoko/Move AI for mocap, iPhone face capture, Reaper for audio, ink/Inky for dialogue, Figma for UI, Cloudflare (Workers, D1, R2, KV), BrowserStack, Sentry-compatible error reporting via Workers.

# Production Roadmap {.major}

## Phases and milestones

| Phase | Weeks (from start) | Goal | Exit criteria |
|---|---|---|---|
| 0. Setup | 1 to 2 | Repo, CI, tooling, budgets | Empty game boots on all target browsers; CI green |
| **1. Vertical slice** | 3 to 18 | One district at final quality with core systems | Slice checklist below passes; 30 testers rate fun 4/5+ |
| 2. Alpha | 19 to 52 | All systems, whole map greyboxed, Acts I to III playable | Feature complete; all 70 missions scripted in greybox |
| 3. Beta | 53 to 78 | Content complete, art pass, VO, localization pipeline | Content complete; perf budgets met on all tiers; no S1 bugs |
| 4. Launch | 79 to 84 | Polish, certification of legal items, marketing | Release candidate; trademark cleared; servers load-tested |
| 5. Live ops | 85+ | Seasons every 12 weeks | Section 19 roadmap |

## Phase 1: Vertical slice scope

| Area | In the slice |
|---|---|
| World | **Little Calabria** (about 6 cells, 0.4 km²) at final quality, with Santa Lucella, Forno Valli, Valli Motors, Halo Gasoline, 8 enterable interiors, and greybox edges of Pier Row |
| On foot | Walk, jog, sprint, crouch, vault, climb low ledges, enter and exit cars, melee (jab, cross, hook, block, dodge), one pistol |
| Driving | 2 cars (Albrecht Regent, Vanterpool Hauler) plus traffic; damage states; fuel with one station and jerry cans |
| Camera | **First-person and third-person toggle** on foot and in cars, with comfort options |
| World systems | **Day/night cycle** and **weather** (clear, overcast, light and heavy rain, fog, thunderstorm) with wet shaders and puddles; 60 pedestrians with schedules; basic police (heat 1 and 2) with a call box |
| Missions | **3 missions:** *Off the Boat*, *Bread and Butter*, *Protection Money* |
| Save and accounts | IndexedDB autosave and manual slots; guest play; email magic-link and passkey sign-in; cloud sync with conflict UI |
| Platforms | Desktop Chrome, Edge, Firefox, Safari; Android Chrome and iPhone Safari with touch; gamepad |
| Quality | Low, Medium and High tiers (Ultra in Alpha) |
| Audio | Engine sounds for 2 cars, footsteps, punches, gun, 1 radio station with 6 tracks, district ambience, rain |

## Engineering task breakdown (for an AI coding agent)

Each task is one pull request: small, testable, with acceptance criteria. Do them in order within an epic; epics E1 to E3 first, then the rest can overlap.

| ID | Task | Acceptance criteria |
|----|----------------------------|--------------------|
| **E0** | **Repo and tooling** | |
| E0.1 | Create the pnpm workspace under `games/silent-oath/` (structure below), TypeScript strict, ESLint, Prettier, Vitest, Playwright | `pnpm i && pnpm test && pnpm build` pass in CI |
| E0.2 | GitHub Actions: lint, typecheck, unit, build, Playwright smoke on Chromium | PRs blocked on red CI |
| E0.3 | Vite app with COOP/COEP headers in dev and in `wrangler.toml` | `crossOriginIsolated === true` in the browser |
| E0.4 | Deploy preview per branch to Cloudflare (Workers static assets) | Each PR posts a preview URL |
| **E1** | **Engine core** | |
| E1.1 | Renderer bootstrap: `WebGPURenderer` with WebGL 2 fallback, feature detection, resize, device pixel ratio cap | Renders a test scene on WebGPU and forced WebGL 2 |
| E1.2 | Fixed-timestep game loop (60 Hz logic, interpolated render) | Logic tick stable within 1% under 30 to 144 Hz displays |
| E1.3 | bitECS world, component registry, system scheduler with the fixed order in section 27 | Unit tests for scheduling order |
| E1.4 | Input layer: keyboard/mouse (pointer lock), Gamepad API, touch (virtual stick, buttons), action map with remapping | Same action events from all devices; remap persists |
| E1.5 | Quality tier benchmark and settings store (Low/Med/High) with dynamic resolution | Tier auto-selected; resolution scales to hold target |
| E1.6 | Debug overlay: fps, frame time, draw calls, triangles, memory, cell id | Toggle with F3 |
| **E2** | **Physics and characters** | |
| E2.1 | Rapier in a worker; SharedArrayBuffer transform sync; fallback to postMessage | 500 bodies at 60 Hz with under 2 ms main-thread cost |
| E2.2 | Kinematic character controller: walk/jog/sprint/crouch, slopes, steps, stamina | Speeds match section 9 table |
| E2.3 | Vault and ledge climb (up to 2.1 m) with animation hooks | Works on tagged geometry |
| E2.4 | Animation: glTF skeleton, blend tree for locomotion, IK feet, retargeting for NPCs | No foot sliding over 5 cm in tests |
| E2.5 | Melee combat (jab, cross, hook, block, dodge, stamina, finisher) and 1 pistol with recoil and aim assist per device | Fight 3 enemies in Mission 3 |
| **E3** | **Camera** | |
| E3.1 | Third-person spring-arm camera with collision, shoulder swap, aim zoom | No wall clipping in the slice interiors |
| E3.2 | First-person camera with full body, head stabilisation, FOV slider | Toggle in under 0.25 s; feet visible |
| E3.3 | Vehicle cameras: cockpit (gauges), chase near/far, hood; head-look recentering | All work in both cars |
| E3.4 | Comfort settings: head-bob, shake, vignette, center dot | Settings apply live |
| **E4** | **Vehicles** | |
| E4.1 | Rapier ray-cast vehicle with handling profiles (JSON) for 2 cars | Top speed and 0-60 within 5% of section 16 table |
| E4.2 | Enter/exit, carjack, lockpick and hotwire mini-games | Steal a parked car start to finish |
| E4.3 | Damage model: component health, states (smoke white/black, fire, disabled), panel deformation by vertex displacement | States trigger at section 16 thresholds |
| E4.4 | Fuel: tank, consumption formula, gauge, sputter and stall, jerry cans, gas station pump interaction with attendant | Car stalls at 0; refuel restores |
| E4.5 | Engine audio (RPM/load loops), tire, impact, misfire sounds | Pitch tracks RPM smoothly |
| **E5** | **World and streaming** | |
| E5.1 | Cell format (glTF + meshopt + KTX2 + manifest) and the `gltf-transform` pipeline script | One command builds all cells; budgets enforced |
| E5.2 | Streaming worker: predictive cell loading, LOD switching, impostors | No hitch over 50 ms while driving the loop |
| E5.3 | Little Calabria art integration with baked lightmaps and probes | Meets High tier budget |
| E5.4 | Interiors with door streaming (8 interiors) | Enter without a loading screen over 1 s |
| E5.5 | Traffic lane graph, traffic lights, 20 AI cars | No car stuck for 60 s in a 30-minute soak test |
| **E6** | **Time and weather** | |
| E6.1 | Sky and sun (physically based), time-of-day controller, street lights switching on at dusk | 48-minute day; lights on at dusk |
| E6.2 | Weather state machine (Markov, section 6.5) and blending | Transitions take 3 to 6 minutes, no pops |
| E6.3 | Rain particles, wet shader, puddle mask with fill and dry, splashes, wipers | Puddles form and dry over in-game hours |
| E6.4 | Fog (height and volumetric by tier), thunder and lightning | Fog cuts spotting range |
| E6.5 | Weather effects on grip and NPCs (umbrellas, shelter) | Grip multipliers as specified |
| **E7** | **AI** | |
| E7.1 | Navmesh per cell (recast) and pedestrian schedules (4 archetypes) | 60 pedestrians follow schedules for an in-game day |
| E7.2 | Witness and call-box reporting; heat levels 1 and 2; police on foot and in cars | Stopping the witness prevents heat |
| E7.3 | Enemy melee AI (3 collectors) | Mission 3 fight is beatable on all difficulties |
| **E8** | **Missions and narrative** | |
| E8.1 | Mission scripting framework (TypeScript state machines with objectives, checkpoints, fail states) | Restart from checkpoint works |
| E8.2 | ink dialogue runtime with subtitles and Honor/Respect variables | Branch test passes |
| E8.3 | Missions 1 to 3 implemented with VO placeholders | Each completable on keyboard, gamepad and touch |
| E8.4 | Newspaper (quest log) and payphone UI | Start missions from the newspaper |
| **E9** | **Save and accounts** | |
| E9.1 | Save schema v1, MessagePack + gzip, IndexedDB atomic writes, autosave triggers, 3 autosaves + 5 manual + quicksave | Killing the tab mid-save never corrupts the last save |
| E9.2 | Worker API (Hono): auth (magic link, passkeys), sessions, Turnstile | Sign-in works on desktop and phones |
| E9.3 | D1 schema (accounts, profiles, saves, entitlements) with migrations; R2 save blobs | Migrations run in CI |
| E9.4 | Sync with optimistic concurrency in a per-account Durable Object; conflict UI | Two-device conflict test passes |
| E9.5 | Age gate, privacy settings, data export and delete | Under-17 blocked; delete removes all rows and blobs |
| **E10** | **UI, audio, polish** | |
| E10.1 | HUD (health, heat, minimap, money, fuel dial), pause menu, settings with accessibility options | All options in section 24 that apply to the slice |
| E10.2 | Radio station (6 tracks, DJ lines), ambience, mixer with ducking | Ducking under dialogue |
| E10.3 | Performance pass to hit Low/Med/High budgets on the device matrix | p95 within budget |

## Recommended repository structure

The game lives in the private monorepo `chasebdillard-ai/game-by-cable` under `games/silent-oath/` (other Game by Cable titles sit beside it under `games/`). Inside that folder:

```
games/silent-oath/
  apps/
    game/                 # Vite + TypeScript client
      src/
        main.ts
        core/             # loop, ecs, scheduler, events, settings
        render/           # renderer bootstrap, materials (TSL), post, sky, weather fx
        input/            # devices, action map, remapping, touch UI
        camera/           # fp, tp, vehicle cams, comfort
        physics/          # worker bridge, rapier world, character, vehicle
        gameplay/         # combat, stealth, crime, heat, fuel, damage, economy
        ai/               # pedestrians, police, gangs, traffic, navmesh
        world/            # streaming, cells, interiors, time of day, weather sim
        missions/         # mission framework + m01..m70 scripts
        narrative/        # ink runtime glue, stories/*.ink
        audio/            # mixer, engine synth, radio
        ui/               # Preact menus, HUD, newspaper, ledger, map
        save/             # schema, migrations, indexeddb, sync client
        net/              # api client, auth
        workers/          # physics.worker.ts, stream.worker.ts, ai.worker.ts, save.worker.ts
      public/
      index.html
      vite.config.ts
  services/
    api/                  # Cloudflare Worker (Hono): auth, saves, leaderboards, liveops
      src/
      migrations/         # D1 SQL migrations
      wrangler.toml
  packages/
    shared/               # types, save schema (zod), constants shared by client and API
    data/                 # vehicles.json, weapons.json, economy.json, weather.json, missions.json
  tools/
    asset-pipeline/       # gltf-transform scripts, KTX2, LOD, budgets check
    bake/                 # Blender lightmap/probe bake scripts
  assets-src/             # source art (Git LFS) and the asset manifest with licenses
  docs/
    gdd/                  # this GDD: markdown sources (src/), build script, PDF
    adr/                  # architecture decision records
  .github/workflows/
```

## Coding conventions

- **TypeScript strict** everywhere (`strict`, `noUncheckedIndexedAccess`); no `any` without a comment explaining why.
- **Data-driven design:** tunable numbers (vehicle stats, prices, weather probabilities, damage thresholds) live in `packages/data/*.json` validated by zod schemas, never hard-coded in systems; the GDD tables are the source for the first values.
- **ECS discipline:** components are plain data (typed arrays); systems are pure functions over queries; no gameplay logic in rendering code.
- **No allocations in hot loops:** reuse vectors and matrices; pool particles, projectiles and NPCs.
- **Workers:** anything over 2 ms that does not touch the GPU goes to a worker.
- **Naming:** `camelCase` variables and functions, `PascalCase` types and components, `kebab-case` file names, mission ids `m01` to `m70`, string ids `domain.area.key`.
- **Tests:** every system with math (fuel, damage, economy, heat) has unit tests; every mission has a headless completion test.
- **Commits and PRs:** Conventional Commits (`feat:`, `fix:`, `perf:`, `docs:`); one task id per PR (`E4.4`); PR description includes acceptance criteria and a screen capture for visual changes.
- **Performance budgets in CI:** asset and cell budgets fail the build; the benchmark drive fails on regressions over 10%.
- **Docs:** decisions go in `docs/adr/` (one page each); the GDD in `games/silent-oath/docs/gdd/` is updated in the same PR when a design number changes.
- **Licenses:** every third-party asset or library is listed with its license in `assets-src/manifest.json` or `THIRD_PARTY.md`.

## Milestone dates (if work starts in January 2027)

| Milestone | Target |
|---|---|
| Phase 0 done | Mid-January 2027 |
| Vertical slice | End of April 2027 |
| Alpha | End of December 2027 |
| Beta (closed for Cable Perks, then open) | June 2028 |
| Launch | August 2028 |

Dates assume the team in section 34 and should be reset after the vertical slice, when real velocity is known.

# Launch and Marketing Plan

## Positioning

**Silent Oath, a Game by Cable original:** a free 1950s open-world crime saga that runs in your browser, on PC and phone. Marketing never names other games; it shows the city, the cars, the camera toggle and the story.

## Using Cable's reach

| Channel | Plan |
|---|---|
| Cable apps (web, TV, Roku, Android) | A "Game by Cable" tile and banner; on TVs, a QR code that opens the game on a phone or PC |
| A Cable channel | A 24/7 "Silent Oath TV" channel: trailers, devlogs, soundtrack radio stream, and a classic crime-film night using public-domain 1940s and 1950s films (each title's public-domain status verified before airing) |
| Cable Perks | Closed beta access, monthly cosmetics, founder badge |
| Cable's X account and posters | Marble-and-charcoal key art, weekly devlog clips, "Postcards from Porto Vero" (in-game photos) |
| Soundtrack | Radio stations streamed on Cable and as playlists (we own the masters) |

## Beats

| When | Beat |
|---|---|
| After trademark clearance | Announce with a teaser (city at golden hour, the oath ceremony candle), landing page with email sign-up and the age gate |
| Vertical slice | Devlog series begins (every 2 weeks): driving, fuel, weather, camera toggle |
| Alpha | Gameplay trailer (captured in-engine on the High tier), creator preview program |
| Beta | Cable Perks closed beta, then open beta with save carry-over |
| Launch week | Launch trailer, Cable takeover (tile, channel, posters), streamer kit (streamer-safe music, overlays), press kit |
| Launch +1 to 3 months | Weekly events, Season 1 chapter, photo contests, Steam/itch wrapper at +8 months |

## Creator and community

Streamer-safe soundtrack, a creator code program for cosmetic packs (revenue share), a Discord server with mod tools and a 17+ rule, monthly community spotlights, and public roadmap updates.

## Launch KPIs

| KPI | 30-day target |
|---|---|
| Players passing the age gate | 150,000 |
| Signed-in accounts | 35% of players |
| Day 7 retention | 18% |
| Cable cross-traffic | 20% of new players from Cable surfaces |
| Paying supporters | 2% of monthly actives |

# Appendix: Glossary {.unnumbered}

| Term | Meaning |
|---|---|
| Badges | Heat levels (1 to 5) shown as police badges |
| Call box | Street police telephone used by witnesses to report crimes |
| Cell | 256 m x 256 m streaming tile of the world |
| Clean / Dirty Cash | Laundered vs. criminal money |
| FCOR | Federal Commission on Organized Racketeering (fictional) |
| Honor of the Oath | Visible morality meter, -100 to +100 |
| Hub | Valli Motors and the Circolo Aurora, the family's home base |
| Ledger Book | Business management screen |
| Notoriety | How recognized Renzo is in a district |
| Respect | Standing with each family, -100 to +100 |
| Tier | Graphics quality preset: Low, Medium, High, Ultra |
| Wishlist | Daily chop-shop steal-to-order list |
