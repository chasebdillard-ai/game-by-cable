# AGENTS.md — handoff for any AI or developer working on Game by Cable

Read this first. It is the single source of truth for how this project is organized and what has been decided. Keep it current: when you make a decision or change structure, update this file in the same commit.

## What this is

- **Game by Cable** is a brand and website for original games you play in the web browser. **Owner rule (2026-12-23): never say the game is free** (no "free", "free to play" or pricing claims on the site, store art, promo or in docs meant for players). The owner is Chase ("Cable"), contact officialcable@protonmail.com. The sister brand is Cable, a free streaming site (https://watch.cable-tv.workers.dev, repo `chasebdillard-ai/cable`). That project is on pause; don't change it from here.
- **Silent Oath** is the flagship and, for now, the ONLY game. The owner said: "Don't mess with any of the other games. Just Silent Oath." Don't add, build, or list any other game until the owner asks.
- Silent Oath is an original 3D open-world crime game set in **Porto Vero**, a fictional coastal city loosely based on the 1950s Italian-American mob scene. It is presented as "Silent Oath, a Game by Cable original" and rated Mature 17+ with an age gate.

## Owner's requirements (do not drop any)

- Look and feel: "a perfect mixture of Grand Theft Auto, Red Dead Redemption and Mafia", used as **inspiration only**. Never copy names, assets, missions, characters, music, or UI, and never name those games in player-facing material.
- Graphics "as realistic as possible for what it is": WebGPU first with a WebGL2 fallback, PBR with CC0 scanned-style textures, realistic lighting, reflections, volumetric fog and wet streets, and quality tiers from phone to Ultra.
- Camera: switch any time between first-person POV and third-person behind the character, on foot and in vehicles.
- A full storyline of about **24 hours** to beat, then endless post-story play for years: side missions, many ways to make money, rackets and businesses, heists, turf wars, events, and live ops.
- Combat, driving, stealing (carjacking, hotwiring, burglary, robberies, fencing), police and wanted system, missions and storylines.
- Vehicles: cars that get too damaged **stop driving**; cars **need gas** after driving a while and must stop at **petrol stations**; **chop shops** to steal, strip, sell and **customize** vehicles.
- **Clothing stores** and character customization.
- Full dynamic **weather and seasons**: light and heavy rain, light and heavy snow, blizzards, thunderstorms with lightning and high winds, fog, sunny days, sunsets, and a day/night cycle.
- **Auto-save in the browser** plus **accounts** so players never lose their place.
- "Cover every single aspect of gaming."

## Privacy rule (owner, 2026-12-22)

- **The owner announces; we never do.** Every HTML page carries `<meta name="robots" content="noindex,nofollow">` (site pages and the /play/ build), and `site/robots.txt` disallows everything; keep both until the owner says otherwise. Don't post, announce or share anything anywhere. On 2026-12-23 the owner made the repo public and removed the Cloudflare Access lock so the site is reachable; don't change `wrangler.jsonc` or the Worker settings.
- Because the repo is public: never commit secrets, tokens, `.env` files or personal data.

## Repo layout

```
AGENTS.md                      this file
README.md                      short overview
brand/                         Game by Cable logo (transparent PNG + original upload)
site/                          the public Game by Cable website (static), deployed to Cloudflare
  index.html, 404.html, manifest.json, assets/
wrangler.jsonc                 Cloudflare Worker config for the site (Worker name "game")
games/silent-oath/
  docs/gdd/*.md                Game Design Document v1.0 (master reference, read 01→12 in order)
  docs/gdd/missions.py         source of truth for the 70-mission tables (edit here, then rebuild)
  docs/gdd-build/              build.sh, cover, template and CSS that render the PDF (pandoc + WeasyPrint;
                               paths inside expect src/ and build/ side by side, so adjust when running here)
  docs/Silent-Oath-GDD.pdf     rendered GDD, 76 pages
  docs/Silent-Oath-GDD.md      all chapters in one file (easy to paste into another AI)
  docs/SAVES.md                how saves work now (IndexedDB + localStorage) and the planned D1/R2 cloud saves
  src/                         the game (TypeScript, three.js, Rapier); `npm run build` writes site/play/
  ASSETS.md                    every third-party asset with source and license (audio in AUDIO_ASSETS.md)
  art/                         concept and key art
  (engine code goes in games/silent-oath/ as the build starts; see GDD "Production roadmap")
```

## Hosting and accounts

- **GitHub**: `chasebdillard-ai/game-by-cable` (public since 2026-12-23). Default branch `main`.
- **Cloudflare**: account ID `6b4b77a1384887b1f8d9639169296604`, workers.dev subdomain `cable-tv.workers.dev`. The site is the Worker **`game`**, live at https://game.cable-tv.workers.dev, serving `./site` as static assets. Deploy with `npx wrangler deploy` from the repo root (needs a Cloudflare API token with Workers Scripts Edit in `CLOUDFLARE_API_TOKEN`; never commit tokens).
- Planned backend for Silent Oath (accounts, cloud saves): Cloudflare Workers + D1 (accounts, save metadata) + R2 (save blobs) + KV/Durable Objects as needed. See the GDD's technical architecture section.
- Do NOT touch the Cable project's Workers (`watch`, `cable-counts`) or DNS from this repo.

## Brand

- **Official Silent Oath logo** (from the owner, 2026-12-22): `games/silent-oath/brand/silent-oath-logo-official.jpg`. It's "A GAME BY CABLE ORIGINAL" over a rule, then SILENT OATH in outlined serif capitals filled with the rainy 1950s street scene, on near-black #111. Use it for the title screen, the site hero, and store art. Don't redraw it.

- Logo: `brand/game-by-cable-logo.png` (carbon-fiber "GAME" with "by Cable"). It sits on light backgrounds (#f4f4f2 / white). Silent Oath's own look is dark noir (charcoal, amber, a touch of blood red).
- Name spelling: **Game by Cable** (singular "Game"). The game title is **Silent Oath**; the city is **Porto Vero**. A trademark check on "Silent Oath" is required before any public marketing push.

## Status (keep this updated)

- 2026-12-26 (Phase 3 + Phase 4 — Huge Porto Vero Expansion, Electric Streetcars & Buses, Swimming & Boats, Live Traffic Lights, Police Bicycle Patrols, Combat/Radio/Cutscene Leap):
  - **Phase 3 foundations & QA fixes**: Added tactical cover (`C`, peek-to-aim, `isProtectedFrom`), 12-ga pump shotgun & M1928 Tommy gun (`1`–`6` + scroll wheel, trunk 3D props, waist hip-carry pose), dynamic snow world (`src/snowWorld.ts` — footprints, tire tracks, DPW snowplows with vehicle avoidance, sculpted wind-drifted snowbanks, shovel-out with 30% rival-threat notes), reactive barks (`src/barks.ts`), 3 winter/evening outfits, 6 barber styles, Club Corallo private lounge (fade-to-black only), night alley tonic dealers, store hold-ups, and fixed FP cockpit hood/cowl clipping (hollowed full cabin deck, sculpted gripping hands with fingers, raised gauges), fedora hat fit, semi-transparent reflective shop glazing, instant cutscene HUD hiding, obstacle-clearing cutscene raycast, and removed prohibited `"free"` text from Valli Motors (`game.ts`).
  - **Expanded Porto Vero (`src/worldExpand.ts`)**: Expanded city beyond Little Calabria (`XS=[-110,-40,30,100], ZS=[-100,-30,40,105]`, untouched coordinates!) to `640×540 m` land + `3600×2400 m` harbor ocean: **Garment Mile**, **City Park** (pond, fountain, walkways, trees, benches), neoclassical **Civic Hall** colonnade & copper dome, Art Deco skyline towers, **Pier 10 & Pier 11 Marina** with finger slips, **boat slipway ramp**, **Sandy Cove Beach**, **East Headland Lighthouse** (boulder rip-rap jetty + rotating beacon beam), and **Harbor Island**. Updated minimap & big map (`Porto Vero · 1954`) and `groundHeight()`.
  - **Electric Streetcars & City Buses (`src/transit.ts`)**: Laid twin embedded steel rails + sleepers + traction poles + overhead copper catenary wires (`y = 5.4 m`) + 8 signed tram stop shelters; 3 rideable (`F`) 1950s PCC-style streetcars with trolley poles tracking the overhead wire; 2 drivable (`F`) Art Deco city buses obeying traffic signals.
  - **Ocean Swimming & Drivable Boats (`src/waterWorld.ts`)**: Seamless ocean swimming off piers/slipway/beach/stairs with ripples & splashes; 5 drivable 1950s boats (mahogany runabouts, cabin cruisers, harbor fishing trawler) with wave bobbing, banking, bow spray, foam wakes, and foghorns.
  - **Live Traffic Lights & Ambient Police Patrols (`src/signals.ts`, `src/policePatrol.ts`)**: Synchronized N-S/E-W red-amber-green lights obeyed by AI traffic cars, buses, and crossing pedestrians; 0-star ambient squad cars, **3 vintage diamond-frame police bicycle patrols** with seated uniformed officers, and foot beat cops.
  - **Venues, Gigs, Combat, Radio & Act I Cutscenes**: Added 6 new venues (**Trattoria Da Marco**, **O'Malley's Tavern**, **The Blue Note Jazz Bar**, **Civic Pawn & Fence**, **Iron Saint Boxing Gym**, **Harbor Bait & Charter**) + street kiosks; expanded `src/hustles.ts` (`J` key) with **Taxi Fare Runs**, **Harbor Fishing Charter**, and **3-round Boxing Prizefight** alongside Race/Collection/Tow/Crates/Sink; added **hitstop micro-freezes**, instanced ground blood/scuff decals, fedora pops, and higher PC population density (42–78 peds, phones stay lean); upgraded **4th AM radio station** (`WPVN 1180 AM · Harbor Tarantella`) with mandolin/accordion arpeggios, kick drums & new city DJ bulletins; converted **Missions 6–11** into multi-shot cinemascope cutscenes (all Act I Missions 1–12 now feature cutscenes with verbatim `voices.json` dialogue); added PC controls (`J` gigs, `B` headlights, `N`/`.` radio, scroll-wheel weapons) and touch support for boats/buses; refined TSL skin subsurface, hair sheen & fabric micro-lift shaders.
  - **Verification**: `npm --prefix games/silent-oath run build` passed (`0` TS errors, Vite 1.08s); headless Chrome SwiftShader QA (`qa_phase4.mjs`) passed **0 console/runtime errors** with all 7 PNGs visually verified (`p4_cockpit.png`, `p4_cover_tommy.png`, `p4_snow_plow.png`, `p4_act1_mission.png`, `p4_tram_wires.png`, `p4_ocean_boat.png`, `p4_bus_bikecop.png`).
  - **Next**: Push checkpoint when owner asks; stage royalty-cleared radio tracks (`public/audio/radio/`) & studio voices (`tools/generate-studio-voices.mjs`); encode KTX2/Meshopt textures via `tools/optimize-assets.mjs`; author Acts II–VI missions from `docs/gdd/missions.py` and dedicated enterable interiors for the 6 new venues.
- 2026-12-24 (Phase 2 — WebGPU + TSL Photorealism Engine, Sculpted Architecture & Spatial Audio Leap):
  - **Renderer & Post-FX (`src/render.ts`)**: Migrated core renderer from `WebGLRenderer` + `EffectComposer` to Three.js r188 **`WebGPURenderer` + `RenderPipeline` + TSL** with automatic WebGL 2 fallback (`forceWebGL: false`, iOS/phone safety preserved). Added **`ClusteredLighting`** (Forward+ 128-light capacity on desktop/WebGPU) and TSL post-processing (`GTAONode` contact shadows + boxBlur, selective HDR `BloomNode`, `SMAANode`, subtle optical chromatic aberration, and 1954 Noir Technicolor filmic color grading). Removed legacy `src/postfx.ts`.
  - **Full TSL Shader & Atmosphere Migration (`src/atmosphere.ts`, `src/materials.ts`, `src/environment.ts`, `src/carModel.ts`, `src/characters.ts`, `src/city.ts`, `src/weather.ts`, `src/particles.ts`)**: Replaced every legacy GLSL `onBeforeCompile`, `ShaderMaterial`, and `ShaderChunk` patch with native TSL `NodeMaterial`s so zero legacy GLSL remains: native `scene.fogNode` height fog, `SkyMesh` with volumetric clouds + dusk radiance rolloff + twilight-indigo night base, `CSMShadowNode` (2–3 cascade sun shadows), 64–92 active clustered streetlamps + landmark neon spill lights, wet-street planar Fresnel reflections + animated rain ripples + baked architectural GI (`archGI`) weathering, clearcoat two-tone car paint, subsurface character skin, 4-octave animated harbor water waves, TSL rain streaks, and instanced `SpriteNodeMaterial` snowflakes & particles (avoiding WebGPU's 1px point primitive cap).
  - **KTX2 + Meshopt Asset Pipeline (`src/assetLoader.ts`, `public/libs/basis/`, `tools/optimize-assets.mjs`)**: Bundled Basis Universal transcoder WASM/JS, wired `KTX2Loader` + `MeshoptDecoder` into shared `GLTFLoader` and texture loading (manifest-gated via `public/tex/ktx2-manifest.json` for zero 404 noise), and added `npm run optimize:assets` CLI audit/encoding pipeline.
  - **30-Piece Sculpted 1950s Architectural Kit (`src/archKit.ts`)**: Added GPU-instanced & batched rusticated limestone corner quoins, corbelled roof cornices with baked-AO soffits, floor belt courses, fluted shop pilasters, brass kickplates, sculpted window pediments, wrought-iron Juliet balconies with terracotta planters, arched stone stoops & handrails, hanging storefront blade signs, overhead Edison festoon street garlands across Via Lucella & Piazza Santa Lucella, sidewalk café bistro sets, 1954 red fire-alarm call boxes, *Porto Vero Chronicle* newspaper boxes, Pier Row industrial warehouse buttresses/clerestory windows, and bronze Piazza fountain spouts + water arcs.
  - **Spatial Convolution Audio, AM Radio & Studio Voice Pipeline (`src/audio.ts`, `tools/generate-studio-voices.mjs`)**: Added 4-environment WebAudio `ConvolverNode` spatial reverb (`street` canyon slapback, `harbor` Pier 9 space, `cabin` car interior, `indoor` venue / `church` cathedral), vacuum-tube AM radio saturation, external radio track manifest support (`public/audio/radio/radio.json`), Porto Vero DJ station breaks, and `npm run voices:studio` CLI for batch ElevenLabs/OpenAI Audio `-14 LUFS` voiceover upgrades.
  - **Next for Phase 2 completion & Phase 3**: (1) Encode `public/tex/*.webp` -> `.ktx2` and optimize GLBs with `toktx` + `@gltf-transform/cli` via `tools/optimize-assets.mjs --all`; (2) run `tools/generate-studio-voices.mjs` with an ElevenLabs or OpenAI key to replace Kokoro voices with studio-acted performances and stage royalty-cleared 1950s `.ogg`/`.m4a` tracks in `public/audio/radio/`; (3) author Blender scanned modular hero landmarks & Cycles UV2 lightmaps; (4) begin Phase 3 (2K 52-blendshape hero cast, cover combat, snow tracks/snowplows, Missions 4–25 from `docs/gdd/missions.py`, and Pier Row expansion).
- 2026-12-23 (major gameplay, visuals & cutscene overhaul): Upgraded the playable browser build (`games/silent-oath/` -> `site/play/`) with: breakable street props (`src/props.ts` — shearing street lamps that extinguish & spark, fire hydrants spraying pressurized water geysers, tumbling bins/meters/mailboxes/benches/signs/crates); runtime-sliced hinged car doors & openable trunks (`src/carInterior.ts`) with carpeted trunk bays, spare tire, dome light, and live 3D stashed items (safe from police searches); physical animated car door enter/exit & carjacking with real seated Rocketbox drivers/passengers; detailed 1950s first-person car cockpits (sculpted steel/chrome dash, live canvas analog gauges, steering wheel + Renzo hands, column shifter, AM radio, mirrors, working rain wipers, hollowed cabin glazing); 3D handheld weapons (`.38` revolver with tracers/recoil, bat, brass knuckles) and real-time voice-amplitude lip-sync; urban dressing (`src/cityDetail.ts` — crosswalks, 4-way lit traffic signals, autumn street trees, overhead wires, stone window lintels/shutters, Bijou marquee, barber pole, detailed 1954 troopship, interior pendants/jukeboxes); tuned ACES/bloom/dusk color grading; in-engine cinemascope cutscene director (`src/cutscene.ts`) driving multi-shot Missions 1–3; 1950s chrome-bezel analog speedometer HUD, weapon slot badge (`1`–`4`), de-overlapped map pill labels, and a warm 3-station AM car radio (`WPVR 1340 AM`, `KPVO 980 AM`, `WCLB 1510 AM`). Decision locked: **100% instant-play web browser** (bypassing Unreal Engine 5), scaling visuals via Three.js `WebGPURenderer` + TSL, KTX2/Meshopt scanned assets, and Blender Cycles baked GI — documented in `games/silent-oath/docs/Silent-Oath-Production-Guide.pdf`.
- 2026-12-23 (earlier): Playable early build live at https://game.cable-tv.workers.dev/play/ (Cloudflare Workers Builds deploys every push to `main`). In: Little Calabria open city, mission 1 then free roam, 13 CC0 1950s cars (fuel, wear, breakdowns, Valli Motors), 16 walk-in interiors with shops and venues, law (foot and squad-car police, witnesses, busted at the 12th Precinct), weapons, 9 weather types driving lighting, day/night, Rocketbox people with mocap, voiced dialogue, local auto-save (docs/SAVES.md; also saves when the tab is hidden), WebGPU/WebGL2 quality tiers with phone memory budgets and GPU-crash recovery, deterministic capture mode (`?capture=1`) for promo. Site hero uses the official logo with "Play now (early build)"; all "free" wording removed from the site.
  Branches: `main` = last smoke-tested checkpoint (always playable); `wip/phase1-build` = work in progress. Only fast-forward `main` to smoke-tested commits.
  Next (in order): data-driven missions from `docs/gdd/missions.py`, hustles/odd jobs, living pedestrians with routines, snow footprints/tire tracks and snowplows, story expansion and DLC hooks, wardrobe and barber looks on the Rocketbox characters, accounts + cloud saves.
- 2026-12-22: Repo created. GDD v1.0 complete (6 acts, 70 main missions = 24.0 h, 4 endings; Phase 1 vertical slice = Little Calabria district with ~50 agent-ready tasks in the roadmap section). Game by Cable landing page with a Silent Oath "in development" hero is deployed to the `game` Worker. No game code yet. Next step: the Phase 1 vertical slice per the GDD roadmap.

## Owner backlog (added 2026-12-23; land in order after the current priorities, keep everything already in the GDD/Phase 1)

Current build priorities, in order: (1) build runs clean on desktop + phone; (2) graphics pass; (3) 12+ drivable 1950s-style cars with breakdowns and repair at Valli Motors; (4) seamless enterable interiors; (5) law: wanted levels, police on foot and in cars, busted sequence, witnesses, line-of-sight evasion; (6) docs and site hero. Then, in this order:

- **Realistic audio and movement:** surface-aware footsteps and tire sounds (gravel, dirt, grass, wet asphalt, wood, tile); tire dust/mud/splash particles; tracks on dirt and gravel; better character animation (walk/run/turn blending, car enter/exit). Generated or CC0 audio only, recorded in ASSETS.md.
- **Weather you feel:** keep all 9 weather types, fuel, gas station, day/night. Snow: persistent footprints and tire tracks, NPCs switch to winter coats and hats in cold weather, visible tailpipe exhaust vapor and breath vapor. Weather ambient audio (wind, rain on roofs and cars, muffled snow) and handling (ice, wet traction). Snowplows drive the streets and can bury parked cars in a snowbank; the player shovels the car out (small interaction). Side-story seed: a plowed-in car is sometimes a deliberate threat from a rival.
- **Fully open world:** after mission 1 the whole city is free roam; the main story is optional, at the player's pace.
- **Side missions and hustles that pay cash:** odd jobs (e.g. fix a neighbour's sink, $30), deliveries, races, collections, robberies of stores, diners and fast-food counters (with a wanted level).
- **Shops and venues:** clothing, general/grocery store, gun shop (weapons and ammo), diner, 1950s drive-in fast food (eating restores health), movie theater, gas station, barbershop (hairstyles), car dealership with haggling, buy-here-pay-here junk lot for cheap beaters.
- **Adult content (17+):** street drug dealers selling a temporary buff; street prostitutes as a paid health/morale boost shown fade-to-black only. No nudity, no explicit sex.
- **No children in gameplay.** Children may appear only in non-interactive cutscenes; never hittable, killable, or visible in free play.

## Conventions

- Commit small and often with clear messages. Keep this file and the GDD in sync with decisions.
- No secrets in the repo. All content must be original or properly licensed (CC0 preferred; record every third-party asset's source and license in `games/silent-oath/ASSETS.md` once assets are added).
