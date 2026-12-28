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
- Look stack (Forward+, scaled by preset in `scripts/settings.gd`): SDFGI bounce light (High+), SSIL (Ultra), SSAO, SSR (High+), volumetric fog with lamp halos (Medium+), Filmic tonemapping (see Polish pass), auto-exposure (CameraAttributesPractical), glow, 4-split sun shadows, soft shadows, physical sky with a CC0 night-sky panorama, wet-street shader with puddles + rain ripples (`shaders/wet_ground.gdshader`), interior reflection probe, TAA/SMAA, FSR 2 when render scale < 1.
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
  car_look.gd     car paint/glass/tyre materials (no autoloads; used by car.gd, traffic_car.gd, tools/car_preview.gd)
  body_rig.gd     SkeletonModifier3D: foot IK, right-arm aim IK, head levelling while aiming
  polish_test.gd  headless pt_hats / pt_anims / pt_walls checks
  pedestrian.gd   locals strolling the sidewalks, giving way to the player
  ui.gd           HUD (health, weapon, minimap, title cards), title, pause, settings, credits, dialogue + voice, touch
  gps.gd          street graph (CityLayout + west ends, quay, piers), A* routes, points of interest, waypoint,
                  mission auto-route, stray recompute, road chevrons while driving
  map_screen.gd   full-screen pause map (printed 1950s city map, street + district names, legend)
  emblems.gd      period map emblems drawn with primitives (map + minimap)
  landmarks.gd, film_look.gd   V1 visual pass: piazza, palazzi, diner, Googie gas station, Torre Bianca; film grade, wallpapers
  missions.gd     mission framework + missions 1-22 (step lists; places from Street/District.places)
  venue.gd        G4 walk-in interiors: Club Corallo (club), The Alabaster Room (jazz), Salerno's Boxing Club (gym ring)
  hideout.gd      G4 hideout at the dead end of Pier Row: roll-up garage (3 stored cars), stairs, run-down apartment
  combat.gd, sfx.gd, story_npc.gd, minimap.gd   weapons/hits, generated sounds, mission characters/hostiles, radar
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

Keyboard/mouse: WASD move, mouse look, Shift run, E talk / start mission / pick up / retry, F enter/exit car, W/S throttle/brake, A/D steer, Space handbrake, L headlights, right mouse aim, left mouse fire/punch, Q or wheel switch weapon, F8 cycle weather, V first/third person, T skip an hour, M map, Esc pause.
Gamepad: left stick move, right stick look, B/L3 run, X talk, Y car, on foot LT aim / RT fire (in a car RT/LT throttle/brake), LB/RB switch weapon, A handbrake, D-pad up lights, D-pad down weather, R3 camera, Select/Back map, Start pause.
Touch (Android phones): left half = move stick, right half = look, on-screen RUN / TALK / CAR / FIRE / AIM / GUN / MAP / pause.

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
- **G4 — missions 20–22 + homes + voices everywhere.** Missions 20–22, the hideout garage (dead end of Pier Row) and the run-down apartment, full voice coverage, then polish passes (foot IK on stairs/curbs, more Rocketbox/Mixamo motion: car enter/exit, sitting, combat), performance tiers for low-end Android, and only then a Steam build (GodotSteam) if the owner asks.

## Hideout + interiors (G4)

- **Hideout**: the "Marine Storage" building that closes the west end of Pier Row (x 10..22, z 70.5..86; `Street._hideout_front`, built by `hideout.gd`). The corrugated roll-up door opens only for Renzo (on foot or driving) and rolls down behind him. Ground floor = garage with three bays: get out of any car inside and it is stored (`SaveGame.data.garage`: model, paint, position); drive one out and leave it outside and it is released; max 3. With the door down the police cannot see Renzo (`World.player_hidden()` → `Police` searches the last-seen spot, heat cools 1.6x faster, no busts). A 24-step stair along the back wall climbs to the apartment: living room (front), kitchen (front right, tiled), hall over the stairwell, bedroom (back right). [E] at the iron bed: sleep 8 hours, full health, heat cleared, game saved (not during a mission). It is not Renzo's family home.
- **Venues**: `Street.VENUES` turns the Club Corallo and The Alabaster Room facades into walk-in fronts (door opening + glass with collision, building collision only above the ground floor); `venue.gd` builds the rooms and a hinged door like the trattoria. The boxing-club quay shed is hollow (wall collision only) with a raised ring. Each venue exposes named spots (`World.venue_spot(name, key)`: range/range_dir/shooter, stage/bar/center, ring/corner, inside_door) and places "<name> (inside)".
- Mission fights moved inside: M8 targets on Club Corallo's sandbagged back wall (the drive-by stays on the street), M10 Kilbride fight inside the Alabaster Room, M17 bout in the gym ring. Still outside: M12 cold-store warehouse, M14 Pier 8.

## Missions (G3)

- `scripts/missions.gd`: each mission is a list of step dictionaries (say, goto, route, fight, pickup, tail, ram, race, boxing, barricades, timer, lose_heat, ...). `say` plays a scene from `data/mission_lines.json` through `GameUI.dialogue`, which holds each subtitle until its .ogg finishes. Start markers (amber ring + giver letter, minimap letter) appear one at a time in story order; objectives show a beam with distance and a minimap dot. Fail (death, wrecked mission car, timer, lost tail, protected character) shows MISSION FAILED and offers [E] Retry for 12 s (retries skip the dialogue). Progress = `flags.m_<id>` + cash in `user://save_0.json` (saved on every pass).
- Places: shop names double as mission places (`world.place(name)`): Forno Valli (Via Lucella), Club Corallo / Valli Motors / Halo Gasoline / The Alabaster Room / 9th Precinct (Via del Porto), Mulberry Court Lofts / Santa Lucella church (Garment Mile), Russo Auto Wrecking / Harbor Bar / Ship Chandler / Pier Row Fish Market (Pier Row); Salerno's Boxing Club and the cold-store warehouse are the quay sheds; Pier 9 x 30..42, Pier 8 x 110..122.
- Adapted vs the browser build: no bulldozer (M13 uses a work truck to smash barricades), no boats (M15 is a timed run along the quay and piers); since G4 the Corallo, Alabaster and gym fights are indoors, the warehouse and Pier 8 fights are still outdoors.
- G4 missions (authored from the GDD table, the browser build never had them): **20 Union Dues** (Ottavia at Union Hall Local 54; top-floor ledge walk on the Bank of Porto Vero facade with wind gusts that shove Renzo toward the street — the GDD's "14 floors" is the bank's top floor here; ledgers; alarm; lose the heat), **21 A Rat on Pier 9** (fog; tail Pasquale Ruggeri from the Harbor Bar to the trawler *Santa Rosalia* at the end of Pier 9; CHOICE 1: shoot him → `flags.choice1 = "kill"`, Brancati Respect +20, Honor -10, or [E] put him aboard → `"spare"`, Honor +15, the trawler sails into the fog), **22 Silk Sheets** (Teddy's Lavanderia on Via Lucella was robbed; raised plank walk with washing lines over that row's roofs; catch the runner, KO him and two pals, then launder the cash at Porto Wire & Telegraph, Cinema Odeon and Hotel Esperia). New steps: `if` (flag gate on any step), `tp` with `fade`, `ledge`, `roofchase`, `choice`, `flag`, `stat`, `sfx` (foghorn / gust / alarm are generated), `tween`, `hide`. Stats live in save flags (`honor`, `respect_brancati`, `sabatelli`).
- Tests: `godot --headless -- --shot mtest --frames 99999` plays all 22 with autoplay (prints `MTEST` trail; must end `22/22`), `--shot ctest` probes combat. Screens: `--shot g3_fight` / `g3_pier`, G4: `g4_aim`, `g4_garage`, `g4_apartment`, `g4_bedroom`, `g4_venue`, `g4_gym`, `g4_roof`.

## Map + GPS (2026-12-27)

- **Full-screen map**: M / Select (Back) / the MAP touch button / Pause > Map. Pauses the game. Named streets, district names, compass, 50 m scale bar, legend. Emblems (enamel badges drawn in `emblems.gd`): next mission giver (initials), active objective, your waypoint, hideout garage, Renzo's room (Pensione Lucia), trattorias, Salerno's gym, clubs/bars, Silver Star Diner, Halo Gasoline, Santa Lucella, 9th Precinct, shops, landmarks.
- **Set a route**: click / tap / A on a spot or on an emblem; the same spot or emblem again clears it (also right click, X, Backspace, "Clear route"). Legend rows route to the nearest emblem of that kind. Pan: drag, WASD, right stick (left stick moves the cursor and pans at the edge); zoom: wheel, +/-, LT/RT, touch buttons; LB/RB or Tab jump between emblems.
- **GPS**: A* over the street graph (`gps.gd`: CityLayout nodes + west end of Via Lucella, Garment Mile / Pier Row stubs, the quay and both piers), snapped from Renzo to the street and from the street to the target. Missions set the route automatically (moving targets are followed); when the objective ends the player's waypoint comes back. Recomputed every 2 s and at once when Renzo strays > 9 m. Shown on the minimap, the map and, while driving, as subtle amber chevrons on the road for the next 70 m (Settings > "GPS arrows on the road").
- Test: `--shot gpstest` (headless, 27 checks incl. the mission-22 roof walk being clear and credits never saying "free"; must print `GPSTEST PASS`).

## Oath Keeper Pack / add-ons (2026-12-27)

- Pre-order bonus (and post-launch $1.50 add-ons, store side in `docs/STORE.md`). Autoload **`Extras`** (`scripts/extras.gd`):
  Extras screen on the title and pause menus (unlocked items + **Redeem code**), offline check against
  `data/redeem_hashes.json` (from `tools/redeem_codes.py`; `OATH-` = all seven items, `FAVR/SEDN/SUIT/NOIR/ENGR/HIDE/STAK` =
  one). Unlocks live in `user://extras.cfg` (survive New Game). Honor system: a code can be shared.
- In-world part `scripts/oath_pack.gd` (built by `World._ready` via `Extras.attach`, rebuilt on redeem): Brancati Black
  Sedan in its own garage spot (`hideout` local 6.35, 7.75; meta `reserved`, never takes a bay; `shaders/brancati_paint.gdshader`
  gold pinstripe + gold side spear on gloss black, `shaders/whitewall.gdshader`), olive weapon locker in the garage's front
  right corner ([E] Engraved .38 = `Combat.WEAPONS.engraved38`, nickel/ivory/gold crest mesh), bedroom wardrobe [E] toggles
  Sunday Best (`assets/people/Business_Male_01/sundaybest/` texture, pearl-gray fedora, silver tie bar + gold watch chain
  on spine bones; flag `outfit`), hall jukebox (Mint model, 9 CC-BY tracks in `assets/audio/music/`) + pool table, living-room
  bar cart ([E] grappa +15 health), Noir Mode overlay (Settings > Noir Mode, `Extras.noir_on`), +$5,000 once per save
  (flag `ok_stake`), gold "G / 1953" marker beside Valli Motors for the bonus mission.
- **The First Favor** (`scripts/first_favor.gd`, id `firstFavor`, not in `Missions.DEFS` so story order is unchanged):
  December 1953, Renzo on leave gets Pop's gold watch back from Slick's crooked card game at the Harbor Bar; 12 voiced
  lines `bonus_ff_*` (scenes `firstFavor_*`), score cue `covert_affair.ogg`. `--shot mtest` plays it after the 22
  story missions (prints `MTEST bonus firstFavor PASS`; the story line stays `22/22`).
- Not verified visually (no sandbox renders): sedan trim/whitewall placement, tie bar / watch chain position on the suit,
  jukebox/pool table/bar cart placement. Check with a CI shot or on hardware.

## City expansion (2026-12-27, branch city-expansion → main)

Owner ask: "A LOT more city to explore." Porto Vero grew from the old core (Little Calabria, Garment Mile, Pier Row, Via del Porto, the quay and piers; about 1.1 km of streets on ~0.06 km²) to **seven new districts plus a ring road and a causeway: 16.4 km of new streets (~17.5 km in all, about 15x), ~1.3 km² of land and hills (~20x)**.

- `scripts/city_plan.gd` (`CityPlan.get_plan()`, pure data, built once in ~0.2 s): street polylines with flags (traffic, surface, hill, bridge, trolley, walk), automatic T-junction / crossing splits, signals on 4-way avenue crossings, districts, blocks (style per block), landmark rects (`specials`), POIs, land / water rects, `ghost_rects` (old-core lots removed to open Via del Porto north and Garment Mile east), `smoke_points()` (one or two per district, used by the tests) and `stats()`.
- Districts: **Corso Vittoria** (downtown: Municipio, Teatro Reale, Banca Commerciale, Grandi Magazzini Vittoria, Grand Hotel; the 22 m Corso with a low kerbed median - tapered noses, collision a low sloped frustum cars ride over - and trolleybus wires), **Duomo Quarter** (Duomo di San Vero, Mercato di San Vero, old-town lanes), **Monte Sereno** (hill terrain up to 36 m, winding Strada del Monte / Salita dei Pini / Strada Panoramica as Catmull-Rom curves through their points in <= 20 m pieces, villas, Belvedere overlook), **Freight Yards** (gasworks, Scalo Merci rail yard with freight cars, Banchina Est with dock gantries, Ponte Levatoio lift bridge over the Canale Nuovo), **Stadium District** (Stadio Vittoria, Palazzo dello Sport, bars), **The Lido** (beach, Lungomare, amusement pier with Ferris wheel and carousel, motels, palms), **Borgo Fiore** (bungalow suburbs, Starlite Drive-In, Googie diners and gas stations) with the **Circonvallazione** ring road and **the Causeway** along the east shore.
- `scripts/city_builder.gd` (`CityBuilder`, extends District so it reuses the Street/District/Landmarks kits) builds it in 160 m cells: an always-loaded **base** (ground, roads, sidewalks, curbs, hill terrain, water, every building as a facade-textured mass with per-building tint and lit windows at night, landmark proxies, all collision) and a streamed **detail** layer (shopfronts, signs, awnings, cornices, lamps, trees and furniture as MultiMeshes, the landmarks' full geometry) built within `LOAD_R` 430 m of the camera, one cell per frame, freed beyond `DROP_R` 700 m. `scripts/fast_batch.gd` = MeshBatch on packed arrays with a per-cell origin (culling + visibility ranges per cell).
- Old core untouched except the three ghost lots (Wool Exchange, Moda Ferraro and one "Barber" facade at the north-east corner, none of them mission places); every mission start and place is identical (mtest `MTEST place` lines diff clean against main). `CityLayout.NODES/EDGES/LIGHTS` now merge the plan (traffic, police and GPS use the whole network; `CityLayout.edge_traffic(e)` says whether traffic uses an edge); `CityLayout.area_at()` names the district + nearest street for the HUD.
- Map / GPS: the map pans and zooms over the whole city (zoom down to 0.32 px/m), new legend kinds (theatre, market, stadium, beach, motel, overlook, rail), 34 new POIs; `Gps.snap` measures in 2D so hill roads snap correctly; chevrons follow the hill height.
- Textures: generated facades `assets/tex/city/*` (`tools/gen_city_facades.py`, over CC0 Poly Haven wall scans), ambientCG CC0 Facade018A/019A/020A for the tall blocks, Poly Haven CC0 sand / grass / gravel / granite / aerial grass-rock; all in ASSETS.md.
- Tests: `--shot gpstest` adds the city checks (graph connected, A* route from Via Lucella to every smoke point on the streets and < 2.2x straight + 250 m, HUD names each district, every new POI on the map); `--shot drivetest` drives an AI car (car.gd `ai_goal`) along GPS routes through all districts with streaming on and prints `DRIVE reached …` per leg, a stuck watchdog (25 s without progress → logged with what is ahead, then teleported to the next route point) and frame times; `DRIVETEST PASS` allows <= 3 teleports; `--dtlegs a-b` drives only smoke points a..b (0 = the Via Lucella start); stuck lines also list what the car body touches, the ground profile ahead and wheel contact. The bot keeps inside parked cars on 5-7 m half-width streets, uses a small offset on right turns and brakes for bends (sharpest route turn in the next ~32 m sets 16 -> 7 m/s, since the polish suspension leans hard in a 60+ km/h corner); a traffic deadlock (bot and a traffic car each waiting for the other) moves that traffic car away after 12 s and is counted as a `traffic clear`, not a teleport; a teleport never lands on traffic; a corner taken early or wide (car already within 12 m of the next stretch) advances the route point. The AI is the simple police driver, so its teleports mean "the police AI could not get round this", not necessarily a blocked road — read the `DRIVE stuck` lines.
- `--shot roadcheck` (2026-12-27 late, ~20 s): scans every new-city carriageway (and the junction squares) with a 0.5 x 1.1 m probe 0.35-1.45 m over the road and a ray down every 2 m x 1.5 m, streaming the detail layer in street by street; prints `ROADCHECK obstacle ...` (solid static collider in the drive area) and `ROADCHECK hole ...` (no ground near the road height; traffic cars and people are ignored), then `ROADCHECK PASS/FAILED`. Run it after any change to city_builder.gd / landmarks placement - it found the department store front block standing 8 m into the Corso, diners / gas stations / police stations 1-3 m into roads, a hill villa plinth in Salita dei Pini and a ground gap under Viale Monte Sereno, none of which the drive bot ever touched.
- City fixes (2026-12-27 late, after the drivetest spots): land slab 6 m thick, top at y 0 (Borgo Fiore car was pushed down through the old 1 m slab); sidewalks collide as sloped-kerb hulls (`_walk_col`); new-city signal posts (node ids `X*`) stand on the approach sidewalk 1.8 m in from the kerb and behind the crossing sidewalk, not on the corner; lamps 0.9 m in from the kerb and >= 12 m from corners; POI buildings (diner, gas, police) placed by `_poi_anchor` behind the sidewalk of the street they face and slid along it until the lot is 2.5 m clear of every other carriageway (the plan's POI points stay as they are for GPS/map); villas skipped where the plinth would touch a road (`_rect_near_road`); parking only on 6-7 m half-width streets and the Corso's outer lanes (never on 5 m streets, where a parked car filled the lane); **sidewalk runs closed at the far end** - the run builder stepped 2 m from s0 and only closed when s landed on s1, so every block of odd length had no pavement, kerb, lamps, parking, furniture or walkers (most of the new city). Street life: Corso cafe tables + umbrellas, newsstand kiosks, planters (`_corso_dress`), quay bollards / cargo stacks / barrels / life rings (`_sp_cranes`), locals 18/12/6, parked 14/10/6, traffic 18/12/6 by preset (High/Medium/Low); trolley overhead built as self-contained spans (poles at both ends) with wires dithering out between 45 and 90 m (3 cm wires aliased into floating dashes); daytime fog colour brighter (0.74, 0.8, 0.9). g6 shots (except aerial) stage the locals / parked-car pools on the sidewalk points and parking spots in the camera's view cone (`CityBuilder.stage_view`, prints `STAGE view: ...`) - the density is the game's, only the placement is staged.
- City still open (2026-12-27 late, from the final2 frames): north-facing facades in shade read almost black at street level (sky ambient too weak against the sun - for the lighting pass); wide views (monte, stadium, aerial) still have a slate / dusky sky and horizon even at noon; one short dark dash still floats in the Corso sky (it converges like a street-long element but not at the wire height - unidentified); the drive bot hugs the kerb on 5 m streets and can ride up into a lamp post (2 teleports left, both that); props are small at shot distance - the Corso / quay still read sparse beside a real 1950s street.
- Screens: `--shot g6_corso | g6_duomo | g6_monte | g6_docks | g6_stadium | g6_lido | g6_borgo | g6_aerial` (`World.CITY_SHOTS`, each with the time of day that puts the sun behind the camera in its comment) and `g6_map` (whole city on the map, `--no3d 1`). On the godot-shots CI runner the wide city views (monte, docks, stadium, aerial) print `SHOT_SAVED` after ~3-4 min but Godot then does not exit (job runs to the 100-min timeout); cancel the run once enough time has passed (~8 min of Render shots) - the artifact upload still runs and carries the PNGs. Final reviewed frames 2026-12-27: `/workspace/work/so-godot/cityshots/final/`, after the city fixes `/workspace/work/so-godot/cityshots/final2/` (owner sandbox; corso at tod 12.5).
- Startup: `CITY plan … ms` and `CITY built … cells … ms` and `STARTUP world ready in … ms` are printed on every start.
- Numbers (2026-12-27, merge to main): plan 163 nodes / 217 edges / 57 blocks (~0.2 s); built 73 cells, 16.4 km of streets, 210,180 m² of road, 320,628 base vertices (~1.4 s); GPS graph 177 nodes / 234 edges / 94 POIs, every district reachable. Headless on merged main (with the polish suspension + anti-roll, 2026-12-27 night): mtest 22/22 + bonus firstFavor PASS, gpstest PASS; drivetest **FAILED, 5 teleports** (limit 3; 15 legs, 9.6 km, 4 traffic clears, frame avg 8.3 ms, max 107 ms). Left for later, from the `DRIVE stuck` lines: (628,-227) Stadium District - car up on a RoadNet static body 1.8 m high; (792,84) Lido - wedged on a parked car + a local; (617,-459) Borgo Fiore - car at y -1.0 with no wheel contact next to a 1.7 m-high block collider (looks like a gap the car drops into: check first); (795,-259) Circonvallazione - nose against a 2 m collider at (794.5,-257); (919,14) Causeway end - no progress toward (800,20). Before the polish suspension it passed with 3. **After the city fixes (2026-12-27 late, rebased on polish 3 08ebcf8): roadcheck PASS (65,172 samples, 0 obstacles, 0 holes); drivetest PASS, 2 teleports (15 legs, 9.4 km, 1 traffic clear, frame avg 8.6 ms, max 88 ms) - both the bot riding up a kerb into a lamp post (Via del Porto (155,-368) new city; old-core Via del Porto (155,74)), i.e. the simple AI hugging the kerb, not a blocked road; gpstest PASS; mtest 22/22 + bonus firstFavor PASS.**
- Fictional brands only: Sartori Sewing Machines (Garment Mile), Porto Wire & Telegraph (Via del Porto; mission 22 laundering stop). Still real in voiced lines (need re-recording, not just text - for later): "Buick" in `bark_chatty_003` (ped_woman_3, `data/voice_lines.json` ambient; audio `assets/audio/voice/bark_chatty_003.ogg`) and "Packard" in `act1_m11_055_renzo` (Renzo, mission `whoseGarage` line 3 in `data/mission_lines.json` + `data/voice_lines.json`; audio `assets/audio/voice/act1_m11_055_renzo.ogg`).

## Textures

Import caps: the committed `.import` files hold `process/size_limit=2048` (desktop). CI re-runs `tools/texture_limits.py 2048` after the first import (textures extracted from GLBs) and `tools/texture_limits.py 1024` + re-import before the Android export (ETC2/ASTC from project.godot). The sandbox shot project uses 256-512.

## Rendering notes (2026-12-27, V1 shots)

- **Memory (the V1 OOM)**: script-loaded textures (Rocketbox people, Poly Haven props, textures extracted from GLBs) were imported as Lossless WebP without mipmaps, so every one sat uncompressed at full size in VRAM/RAM; on lavapipe (VRAM = system RAM) that pushed renders past 6 GB. Fixed by the texture policy below (f2a0497, b3145e8, cce2ba9); CI shots now peak around 1.7 GB of video memory.
- **Texture policy**: every 3D texture VRAM-compressed with mipmaps; normal maps flagged as normal (incl. GLB-extracted ones); desktop caps 2048 (Rocketbox faces 2k, clothing colour 1k, Rocketbox normal/rough <= 1k, prop normal maps 512, prop colour 1k); Android <= 1024 (props <= 512) via `tools/texture_limits.py` in the builds workflow.
- **Mint GLBs have no normals**: the Mint CC0 cars and most props ship POSITION + TEXCOORD_0 only, so Godot imports them without tangents and their normal maps shade from garbage (car bodies black, whitewalls as floating white discs). `Mats.fix_tangents(node)` rebuilds each such mesh once (normals + tangents, cached); it runs in `Car.dress_model` and `World.place_model`. Any new GLB loaded another way must call it too.
- **Laundry/thin cloth**: `Mats.linen()` (double-sided, backlight on desktop) and MeshBatch keys starting `linen`/`rope` are kept out of SDFGI (GI_MODE_DISABLED); as SDFGI occluders the thin sheets self-shadowed into black squares.
- **Fog**: rain/storm fog was cut (exp 0.0012 + rain*0.0022, volumetric 0.003 + rain*0.005, plus fog-state terms) so streets read to the end of the block; only the "fog" weather closes in.
- **Shots workflow** (`.github/workflows/godot-shots.yml`, Actions > Godot shots): one runner per shot (matrix), Xvfb + lavapipe Forward+, ~7 min per shot at High; inputs ref (**use a branch, tag or full 40-char SHA** - a short SHA fails checkout), preset, tex_limit, suffix, shots (`label:shot:tod:rain:frames[:args]`). Each artifact holds the PNG, the log and a memory trace; the log prints `SHOTCAM` (current camera, heading, spring-arm length, vehicle transform) every 5 frames.
- **Known open (2026-12-27)**: chase/GPS sideways camera fixed in ccf96ee (t_pursuit2 renders a proper chase cam). Still broken on CI renders: `t_pursuit` (lower half of frame is an empty void), `t_piazza` (camera inside a wall / empty dark square); too dark to use: `t_guns` (L~16-25, street in shadow), `t_garage`, `t_rain2`, `t_ottavia` (L~33-55). Trailer v2 (site/trailer/silent-oath-trailer-v2.mp4, 45 s) uses the v1 `t_shootout` capture for the gunfight. Edit scripts live in the sandbox (/workspace/work/so-trailer2/assemble2.py), not in the repo.

## Polish pass (2026-12-27 evening): animation, hats, cars, lighting, checks

- **Animation system** (`scripts/person.gd`): every actor is an AnimationTree. Base = Transition `loco` (stride-matched
  synced BlendSpace1D Idle/Walk/Run/Sprint + TimeScale) / `crouch` / `mood` (talk, listen, angry...) / `special`
  (full-body clip: sit, drive, fall, get up); over it an upper-body Blend2 (`upper`: PistolIdle / PistolAim with
  up/down pitch / Guard, filtered to spine+arms+head) and a filtered OneShot (`act`: punches, recoil, hit reacts).
  Combat/crouch/sit/drive/death clips are Quaternius UAL 1+2 (CC0) retargeted by `tools/retarget_ual.py`.
  **The Transition must be given a state at build time** (`transition_request = "loco"`): without it an actor who
  only ever locomoted evaluated nothing and lay in the rig's rest pose (the "floating hat / invisible Renzo /
  gunmen missing" in the first polish CI run). Turning on the spot feeds a short walk cycle so feet step round.
  Protected story characters (`StoryNPC.invulnerable`) still play a hit react when shot.
- **BodyRig** (`scripts/body_rig.gd`, SkeletonModifier3D after the AnimationTree): foot IK onto the real ground,
  right-arm IK for aim/punch, and `_level_head` - while `upper` is aim/pistol/guard the head is pitched back up to
  at most ~8 deg below level (the UAL clips sight with the chin on the chest, so the brim hid the face).
  `BodyRig.level_heads = false` shows the raw clip.
- **Hats**: lathed fedora / patrol cap / flat cap, fitted per avatar from `data/head_fit.json` (`tools/head_fit.py`)
  against the head bone REST pose and parented to a BoneAttachment3D, so they follow every nod.
- **Cars** (`scripts/car_look.gd`, wrapped by `Car.dress_model/meta/wheel_r/glass_mat`): Mint bodies use
  `shaders/car_paint.gdshader` - primary (`prim`) and cream (`sec`) panels are classified on a blurred read
  (mip bias 1.6, so the generated texture's speckle and stray texels go with their panel) and redrawn as one clean
  colour with only soft baked shading, glossy clear coat (roughness 0.2, coat 0.03), smoothed normal map; chrome =
  near-mirror. Glass: smoke tint, premultiplied alpha so the reflection stays (plain alpha read as black holes).
  Armored truck (named materials): black rubber tyres, steel rims, chrome hubs. Brake/tail glow sits 35 cm behind
  the bumper (it lit the car's own wheels red). AI side whiskers ignore other cars (race cars shoved each other
  over). Chase camera: focus 1.55 m above the car, arm 5.9 m growing to 7 m and FOV +12 deg with speed (eased),
  pitch -0.17, follows the direction of travel when moving forward, no high-frequency shake.
- **Anti-roll** (`Car._anti_roll`): roll influence 0.03 (was 0.12), centre of mass at 20% of body height
  (<= 0.34 m Mint, <= 0.45 m trucks), tyre slip 2.7/2.55, plus an anti-roll-bar torque about the long axis
  (k 14 x mass, x (height/1.6)^2 for tall bodies, roll-rate damping) while >= 2 wheels touch and roll < 69 deg.
  Armored truck mass 3800 kg. `pt_roll`: 15 models, full lock at ~70 km/h + handbrake flick + slalom, and a 15 cm
  kerb at 45 km/h / 30 deg on a pad at y = -300; FAIL past 45 deg. Before the fix (`--legacyroll`) all 15 rolled
  (87-90 deg); after: worst 16.6 deg (motocarro), cars ~9-12 deg.
- **Lighting** (`world.gd _environment/_update_sky`, `film_look.gd`): Filmic tonemap (white 6), auto-exposure
  scale 0.32, glow only above HDR 1.35; clear sky turbidity 5.5, rayleigh (0.24, 0.42, 0.74), sky energy 1.22 by day
  (1.0 read as dull slate under auto-exposure), fog sky affect 0.12;
  scene saturation 1.04 and film LUT saturation 0.96 / black lift 0.02 (0.94 x 0.86 before washed daylight grey);
  contrast 1.06. **Stars**: PhysicalSkyMaterial adds `night_sky` at a fixed 0.04 whatever the sun does, which put
  white specks in the daytime sky; the HDRI is only attached while `day < 0.25`.
- **Loose props**: `World.LOOSE_PROPS` (crates, bins, barrels, hydrant, kiosks' small neighbours...) placed through
  `place_model` are ray-snapped onto the real ground on the 3rd frame (`SNAP loose props N, moved M` in the log);
  moves over 35 cm are skipped so stacked crates stay stacked. Stall goods/fruit use measured tops
  (`tools/prop_fit.py` -> `data/prop_fit.json`).
- **World.cinematic**: set by trailer shots; hides mission markers ('G' sign, ring, beam, First Favor marker).
- **Checks** (headless, `--shot <name> --frames 99999`): `mtest` (22/22 missions + bonus firstFavor), `gpstest`,
  `pt_hats` (every avatar x hat: band below skull top, tilt, width), `pt_anims` (clips present, aim hand reach),
  `pt_walls` (23 actors for 40 s: nobody inside static geometry), `pt_roll` (cars do not flip). Visual tools (need Xvfb + lavapipe):
  `tools/pose_preview.gd` (pose sheet; `--clips Idle,up:aim,up:guard --rig 1 --levelhead 0|1`) and
  `tools/car_preview.gd` (car contact sheet under the daylight sky; `--models a,b --tints r,g,b;-`). Both run with
  `--script`, so autoloads (Settings...) are not available to anything they load.
- **Trailer before/after**: CI `Godot shots` with labels `p_t_<shot>` / `q_t_<shot>` and `--tdebug_1` (prints
  `TDBG` actor/camera positions); sandbox `so-polish/compare.py <dir> [prefix] [suffix]` builds BEFORE|AFTER sheets.

## Polish pass 3 (2026-12-27 night): car paint masks, boxing, shaded streets, gunfight staging

- **Car paint = baked masks, not shader guessing.** `tools/car_masks.py` (numpy + Pillow) writes
  `assets/cars/masks/<model>_mask.png` (1024 px, R paint / G chrome / B glass / A soft shade / 1.25) for every Mint
  body. Each texel of the body (and of the wheel meshes, which share the atlas and sometimes carry a fender chunk -
  that was the teal patch on the sedan's rear arch) is rasterised back to its 3D point, classified from the albedo +
  metal-rough maps, then decided by a vote over 5 cm voxels split by facing (inside/outside skins never vote
  together), plus a 45 cm vote for big light bake blotches. Chrome only low / at the ends (bumpers, grille, trim);
  glass only in the greenhouse z-range (auto from the roof line) or in `glass_boxes`; underside stays its dark bake.
  `shaders/car_paint.gdshader` paints R as one colour x A, roof tone above `belt` inside `roof_z`, G as mirror chrome,
  B as lighter reflective glass. **Re-run `python3 tools/car_masks.py` after changing a car model or its cars.json
  colours** (all 16 take ~2 min). cars.json keys used by the bake: `prim` (main paint), `sec`/`sec_paint` (cream
  counts as paint unless false), `metal_paint` (bake marks white paint metallic), `glass_boxes`
  ([|x|min,ymin,zmin,|x|max,ymax,zmax,nx,ny,nz,min dot]), `belt`, `roof`, `roof_z`.
- Visual check: `tools/car_preview.gd -- --tiles 1 --models all --cols 3 --tw 560 --th 340 [--tints ...] [--yaw 2.2 --zoom 0.32]`
  (one SubViewport per model; 6 tiles per run fit the sandbox in ~90 s).
- Known left on cars: luxury coupe and roadster windows stay painted (no glass signal in their bakes); the
  tailfin's seats take the paint colour (pink/cream are indistinguishable in its bake); generated meshes stay
  soft-edged (geometry, not texture).
- Paint clear coat 0.7 / specular 0.5 (at 1.0 a red car in a shaded street mirrored the blue sky and read navy).
- CI check (runs 52213981167 / 52216494709 / 52216725944): t_carclose clean two-tone, no teal patch or smears;
  t_cars clean; t_ring jab/cross with guards up, smaller brims; t_guns no pile-up / red flash; t_race shadow side
  only partly lifted (L 37->57 at 2.2 s, ~42 at 4.8 s - still dark); t_pursuit2 re-render after the clear-coat
  change hung on CI, unverified.
- **Boxing**: `Person.punch()` = jab / cross combinations; the UAL `Melee_Hook` (retargeted as `PunchHook`) is an
  overhead weapon swing and is no longer used. Fedora brim ~5 cm (outer radius 0.162, was 0.184).
- **Shaded streets** (`world.gd _update_sky`): by day ambient 1.32, SDFGI energy 1.45, SSIL 1.15; SSAO 1.35 / power
  1.25 / light_affect 0.
- **t_guns** is staged: `hud_level` drives the HUD stars (a real `police.level` spawns cruisers that drive into
  frame), traffic within 90 m of Club Corallo is disabled, one frozen patrol car with siren lights up the street.

## Polish pass 4 (2026-12-27 late night): bounce fill, car glass/chrome/interior boxes, mask compression

- **Bounce fill** (`world.gd`, `fill`, a DirectionalLight3D "BounceFill"): shaded facades/streets were lit by the blue
  sky alone and read navy/black (t_race shaded facade L~22-40, Corso south side ~8). With SDFGI on, the
  environment ambient term is mostly replaced by SDFGI, so raising `ambient_light_energy` (polish 3) barely
  moved them. The fill is shadowless, warm (1.0, 0.9, 0.78), from the anti-sun azimuth ~35 deg above the horizon,
  energy 1.42 x day (scaled down by cloud/fog), specular 0.15, no volumetric fog. Sun-facing surfaces get N.L ~ 0
  from it, so the sunlit side is unchanged and highlights stay unclipped (p99 ~200-217 in every check shot).
  It has no shadows, so it would shine through walls: `_cam_indoors()` (camera inside the trattoria, any Venue
  box or `hideout.inside`) fades it out. Shots take `--fill <x>` to scale it for A/B renders.
- **Car mask overrides** (`tools/car_masks.py`, keys in `data/cars.json`, boxes as
  `[|x|min, ymin, zmin, |x|max, ymax, zmax, nx, ny, nz, min dot]`, x mirrored):
  `glass_boxes` now also used for the luxury coupe (side glass, windscreen, rear window) and roadster (wrap
  windscreen, front + back faces); `glass_only_boxes: true` = glass only inside the boxes (stray glass on seat
  tops / trim strips goes back to paint/bake); `chrome_boxes` = chrome whatever the bake says (tailfin front/rear
  bumpers + grille, sedan grille); `keep_boxes` = keep the bake, never paint (tailfin cockpit: seats, door cards,
  floor - the seats took the body colour). Tailfin windscreen box reaches the cowl (z 1.06). Check boxes with an
  orthographic splat of the classes before rendering (sandbox `/workspace/work/so-polish4/ortho.py <model>`).
- **Mask compression** (`tools/texture_limits.py`): masks stay 1024 and import as high-quality BPTC/ASTC. Plain
  S3TC/ETC2 fits each 4x4 block to one colour line, so blocks where paint, chrome and bake meet came out
  half-paint and the bake's cream/white showed as specks along seams (red sedan rear quarter, tailfin rear).
  The shader also caps the mask mip at 1 (`car_paint.gdshader`).
- **Shots CI watchdog**: 60 s after `SHOT_SAVED`/`SHOT_DONE` appears in the log and Godot is still running, the
  workflow kills it (it used to hang on exit to the 100-min timeout); the WAV is dropped in that case.
- CI check (runs 52222116733 A/B, 52224285339 fill 1.42, 52226469359 final 37cad14, city stills 52226471836; sandbox
  sheets `/workspace/work/so-polish/compare_*_p4.jpg`, `compare_city_p4.jpg`): t_race mean 57->65 / 42->63, the
  shaded facades read as brick instead of navy, foreground asphalt in shade still ~40-50; t_guns 40->64 / 49->76,
  street and storefronts readable, Renzo's black suit seen from behind stays dark; Corso (g6_corso) south side
  8->41 (camera also moved 3 m by the city pass), aerial 68->72; t_carclose / t_cars: coupe + roadster glass,
  tailfin white seats + chrome bumpers, sedan seam specks mostly gone; t_pursuit2 (52222116733) renders and the
  pursuit convertible reads red, not navy.
- Still open on cars: in game the red sedan's front bumper and grille read red (car_preview shows them chrome -
  probably the mirror chrome reflecting the body / bake through SSR or the paint mask's chrome box not reaching;
  unverified), faint light dashes along the sedan's waist trim at distance, the tailfin rear reads very bright
  (chrome box + sun), generated meshes stay soft-edged.
- Merged main (59e1339 + polish 4, sandbox headless): mtest 22/22 + bonus firstFavor PASS, gpstest PASS, pt_hats /
  pt_anims / pt_walls / pt_roll PASS, drivetest PASS with 3 teleports (limit 3: Freight Yards (310,85) collider
  Cell_1_0/Col, Borgo Fiore (157,-368) nothing ahead, Causeway (893,15) parked car).

## Status

- 2026-12-27 V1 visual pass + map/GPS (prerelease `godot-v1-2026-12-27`): Mint CC0 cars incl. scooter/motocarro/trolleybus with a paint shader and in-car view (V), Piazza Santa Lucella, palazzo facades, Drogheria Ferri, church steps, Torre Bianca, Googie Halo Gasoline, Silver Star Diner, streamline moderne block, Pensione Lucia interior (Renzo's room), run-down hideout apartment, Rocketbox 2k textures + clothing variants, closer camera, film grade, wet streets, chase cam, speedometer; full-screen map + GPS (above). Headless: mtest 22/22, gpstest PASS. Rim light on avatars is Forward+ only (Godot 4.8 Mobile fails to compile rim + normal map; found when trying the Mobile renderer).
  - **Not verified visually**: every sandbox render of this build was OOM-killed (6 GB, software Vulkan). Verbose logs show one Forward+ material shader (`SceneForwardClusteredShaderRD/625ae7…/fa73a0dc…`) missing the shader cache right after the world is built; compiling it grows the process from ~1.3 GB to >6.5 GB in about a minute, even with textures at 256 px, far props/cars/locals not built (`--cull R --cullat x,z`), no 3D drawn (`--no3d`), car paint or avatar SSS/rim disabled, or the Mobile renderer. Not identified yet; the scripts at 8dd84cc still render (5.5 GB peak). Next agent: bisect the V1 materials (landmarks.gd / venue.gd / hideout.gd / mats.gd) with `--verbose` on a machine with more RAM, or render on real hardware. No after-shots exist for V1.
- 2026-12-27 G3a: combat + missions 1-19 playable start to finish (headless autoplay 19/19, combat probe OK); not yet played by a human on hardware. Builds: godot-g2-2026-12-27, godot-g3-2026-12-27-a and -b (latest) prereleases (Windows zip + Android apk). Police avatar retextured to a 1954 navy uniform with a brass badge. Known: when aiming, the hat floats and the gun is not in the hand (player.gd/story_npc.gd read the hand bone before BodyRig IK; move the gun to a BoneAttachment3D and refit the hat after the modifier).
- 2026-12-27 G2: districts, traffic, police/wanted, weather (prerelease godot-g2-2026-12-27).
- 2026-12-27 G1 slice built; see the repo root `AGENTS.md` status block for links and known issues.
- Future work (owner list): a sports arena and a gothic cathedral as landmarks; the Sketchfab CC-BY period cars by Libau Media need a Sketchfab account to download (owner's), credits in ASSETS.md when added.
- Next (G4): missions 20-22 (Union Dues, A Rat on Pier 9, Silk Sheets), hideout roll-up garage with the run-down apartment upstairs, venue interiors for mission fights, boats + bulldozer, voices for every remaining line, hand-play QA of all missions on PC + Android.
- Known rough (G1): no foot IK yet (feet are planted by speed-matched playback on flat ground; curbs are ramps); seated diners not posed; one car model per parking spot, no traffic AI; engine sound is synthesized; sandbox could not verify High/Ultra rendering or run the exports on real hardware.
