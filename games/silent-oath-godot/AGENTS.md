# AGENTS.md — Silent Oath, Godot 4 build (`games/silent-oath-godot/`)

Read the repo root `AGENTS.md` first: story, owner rules, privacy and licences all apply here. This file covers the Godot port only. **Do not modify the browser game** (`games/silent-oath/`); it stays the story/design source of truth (GDD in `games/silent-oath/docs/gdd/`, missions in `docs/gdd/missions.py`, city layout in `src/city.ts`). Never touch `wrangler.jsonc` or `games/silent-oath/public/audio/`.

## Why a Godot build

The owner wants a much more realistic look than the three.js browser build ("as close to an Unreal Engine 5 look as possible") on **Windows PC and Android**, with **Steam** possible later. Google TV / onn boxes are **not** a target (dropped by the owner 2026-12-27).

## Owner rules that bind this build

- Never say "free" to players; never name other studios' games in player-facing text; no children in gameplay; the owner announces (nothing public, indexed or linked — releases are prereleases, not linked from the site).
- Only commercially usable licences: CC0, CC-BY (with credits), MIT, SIL OFL, Mixamo (Adobe licence), owner-licensed. **No NonCommercial, no editorial-only.** Log every third-party file in `ASSETS.md` here; the in-game Credits screen is generated from that file.
- Steam-ready from day one: gamepad + keyboard/mouse everywhere, graphics settings menu (presets Low→Ultra, resolution, window/fullscreen, V-Sync, FOV, render scale), 16:9 and ultrawide-safe UI (anchors, `stretch/aspect=expand`), saves in `user://`.
- **Steam later:** needs the GodotSteam plugin (https://godotsteam.com, MIT) plus the owner's own Steamworks partner account and the Steam Direct fee, store page, App ID, depots and achievements. Not done yet; don't start it without the owner.

## Engine and rendering

- Godot **4.8 stable**, Forward+ on PC (Vulkan; D3D12 can be enabled later), Mobile renderer on Android (`rendering_method.mobile="mobile"`).
- Look stack (Forward+, scaled by preset in `scripts/settings.gd`): SDFGI bounce light (High+), SSIL (Ultra), SSAO, SSR (High+), volumetric fog with lamp halos (Medium+), AgX tonemapping, auto-exposure (CameraAttributesPractical), glow, 4-split sun shadows, soft shadows, physical sky with a CC0 night-sky panorama, wet-street shader with puddles + rain ripples (`shaders/wet_ground.gdshader`), interior reflection probe, TAA/SMAA, FSR 2 when render scale < 1.
- Physics: Jolt. Physics interpolation on.

## Layout

```
project.godot, export_presets.cfg      Windows Desktop + Android (arm64) presets
ASSETS.md                              licence log (feeds the Credits screen)
scenes/main.tscn                       root node with scripts/world.gd
scripts/
  world.gd        builds everything; day/night, weather, interactions, screenshot mode
  street.gd       Via Lucella block: cobbles, sidewalks, curbs (+walkable ramps), facades with real
                  window openings, frames, sills, shutters, fake rooms, curtains, shopfronts, signs,
                  awnings, cornices, lamps, props, pedestrian lanes, parking spots
  trattoria.gd    Trattoria Da Marco interior + hinged walk-in door (no loading)
  person.gd       Rocketbox avatar + Rocketbox clips converted from the browser JSON; speed-matched gaits
  player.gd       Renzo: CharacterBody3D, third/first person (V / R3), smooth spring-arm camera
  car.gd          VehicleBody3D sedan: suspension, speed-sensitive steering, lights, synthesized engine
  pedestrian.gd   locals strolling the sidewalks, giving way to the player
  ui.gd           HUD, title, pause, settings, credits (from ASSETS.md), dialogue + voice, touch controls
  settings.gd     autoload: input map (KB/M + gamepad), graphics presets, user://settings.cfg
  save_game.gd    autoload: user://save_0.json, autosave every 60 s + on quit
  mats.gd, mesh_batch.gd   PBR material cache; geometry batching (few draw calls)
shaders/wet_ground.gdshader
assets/  tex (Poly Haven CC0 surfaces), models (Poly Haven CC0 props), hdri, cars (Grab3D CC0),
         people (Rocketbox MIT), fonts (OFL), audio/voice (ElevenLabs, owner licence), ui (owner)
data/voice_lines.json, data/cast.json   dialogue text for every voice id
tools/fetch_polyhaven.py   re-downloads the Poly Haven sets/models/HDRIs
tools/dequantize_glb.py    makes the browser build's quantized Rocketbox GLBs importable in Godot
```

## Controls

Keyboard/mouse: WASD move, mouse look, Shift run, E talk, F enter/exit car, W/S throttle/brake, A/D steer, Space handbrake, L headlights, R rain on/off, V first/third person, T skip an hour, Esc pause.
Gamepad: left stick move, right stick look, B/L3 run, X talk, Y car, RT/LT throttle/brake, A handbrake, D-pad up lights, D-pad down rain on/off, R3 camera, Start pause.
Touch (Android phones): left half = move stick, right half = look, on-screen RUN / TALK / CAR / pause.

## Building (headless, as done for G1)

1. Godot 4.8 + export templates (`Godot_v4.8-stable_export_templates.tpz`; only `windows_release_x86_64.exe`, `android_release.apk`, `android_source.zip`, `version.txt` are needed).
2. Android: JDK 17, Android SDK build-tools 35 + platform-tools; set `export/android/android_sdk_path` and `java_sdk_path` in editor settings. Release keystore is **not** in the repo (keep it with the owner; same key is needed for every update). Pass it with `GODOT_ANDROID_KEYSTORE_RELEASE_PATH/_USER/_PASSWORD`.
3. `godot --headless --path games/silent-oath-godot --export-release "Windows Desktop" build/windows/SilentOath.exe` and `--export-release "Android" build/android/SilentOath.apk`. `build/` is git-ignored; builds go to GitHub Releases (prerelease, never linked publicly).
4. Screenshots: `godot --path . -- --shot ext_trattoria --tod 17.3 --rain 0 --preset 1 --frames 24 --out shot.png` (names in `world.gd` `SHOTS`).

Sandbox note: the build sandbox has no GPU; shots render on Mesa lavapipe (needs an LD_PRELOAD cpuinfo shim on Graviton). The 6 GB RAM limit OOMs at the High/Ultra presets (SDFGI + SSR), so sandbox shots are Medium preset with reduced texture sizes — they understate the real PC look.

## Port plan

- **G1 — vertical slice (this phase).** One Little Calabria block of Porto Vero 1954 (Via Lucella + Via Sant'Anna crossing): cobbles, sidewalks, puddles, period storefronts with real windows/doors, lamps, signs, period cars (one drivable sedan, any parked car can be entered), locals walking with speed-matched gaits, day/night with lamp light and fog, rain toggle, third/first-person Renzo, Trattoria Da Marco walk-in interior, Gino's first lines voiced (dialogue waits for the audio), settings/credits/save, Windows .exe + Android .apk.
- **G2 — city districts + driving/police.** Port the full Little Calabria grid and the other districts from `src/city.ts`/`worldExpand.ts` (streaming by chunk, HLOD), traffic AI and signals, all 12+ period cars with damage that stops a car, fuel + petrol stations, wanted levels, police on foot and in cars, busted sequence, witnesses; weather set (light/heavy rain, snow, blizzard, thunderstorm, fog), seasons.
- **G3 — missions 1–19.** Mission framework (objectives, checkpoints, cutscenes with voiced lines from `data/voice_lines.json`, fail/retry), port missions 1–19 from the GDD/missions.py and the browser `missions.ts`, interiors they need, hustles that pay cash, shops (clothing, barber, diner, gun shop).
- **G4 — missions 20–22 + homes + voices everywhere.** Missions 20–22, the hideout garage (Valli Motors) and the run-down apartment, full voice coverage, then polish passes (foot IK on stairs/curbs, more Rocketbox/Mixamo motion: car enter/exit, sitting, combat), performance tiers for low-end Android, and only then a Steam build (GodotSteam) if the owner asks.

## Status

- 2026-12-27 G1 slice built; see the repo root `AGENTS.md` status block for links and known issues.
- Known rough (G1): no foot IK yet (feet are planted by speed-matched playback on flat ground; curbs are ramps); seated diners not posed; one car model per parking spot, no traffic AI; engine sound is synthesized; sandbox could not verify High/Ultra rendering or run the exports on real hardware.
