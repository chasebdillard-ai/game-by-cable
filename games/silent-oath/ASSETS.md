# Silent Oath — third-party assets

Every third-party file shipped in the game, with its source and license. Only CC0 (public domain) or properly licensed assets are allowed (see AGENTS.md). Everything not listed here is original to Game by Cable (code, procedural geometry, generated textures, UI, writing).

## Vehicles (`public/cars/`)

Source: Grab3D (https://grab3d.com), each model page states CC0 1.0 (license file shipped with every download: https://grab3d.com/dl/1950s-sedan/LICENSE.txt). Processed with `tools/procars.mjs` (textures resized to WebP, flat normal map dropped, paint mask generated). Renamed to invented, brand-free makes; no real trade names are used in game.

| File | In game as | Source page | License |
|---|---|---|---|
| cars/1950s-sedan.glb, cars/1950s-sedan_mask.webp | Albrecht Regent / Regent Taxi / Albrecht Patrol | https://grab3d.com/models/vehicles/1950s-sedan/ | CC0 1.0 |
| cars/1950s-pickup-truck.glb, cars/1950s-pickup-truck_mask.webp | Vanterpool Hauler | https://grab3d.com/models/vehicles/1950s-pickup-truck/ | CC0 1.0 |
| cars/1950s-roadster.glb, cars/1950s-roadster_mask.webp | Castellane Spyder | https://grab3d.com/models/vehicles/1950s-roadster/ | CC0 1.0 |
| cars/1950s-station-wagon.glb, cars/1950s-station-wagon_mask.webp | Albrecht Homestead | https://grab3d.com/models/vehicles/1950s-station-wagon/ | CC0 1.0 |
| cars/classic-car.glb, cars/classic-car_mask.webp | Fenwick Belle | https://grab3d.com/models/vehicles/classic-car/ | CC0 1.0 |
| cars/coupe.glb, cars/coupe_mask.webp | Fenwick Pippa | https://grab3d.com/models/vehicles/coupe/ | CC0 1.0 |
| cars/vintage-truck.glb, cars/vintage-truck_mask.webp | Vanterpool Stalwart | https://grab3d.com/models/vehicles/vintage-truck/ | CC0 1.0 |
| cars/limousine.glb, cars/limousine_mask.webp | Sterling Grandeur | https://grab3d.com/models/vehicles/limousine/ | CC0 1.0 |
| cars/lowrider.glb, cars/lowrider_mask.webp | Marlowe Ondine | https://grab3d.com/models/vehicles/lowrider/ | CC0 1.0 |
| cars/1960s-convertible.glb, cars/1960s-convertible_mask.webp | Castellane Seabreeze | https://grab3d.com/models/vehicles/1960s-convertible/ | CC0 1.0 |
| cars/delivery-truck.glb, cars/delivery-truck_mask.webp | Dorsey Route Van | https://grab3d.com/models/vehicles/delivery-truck/ | CC0 1.0 |
| cars/armored-truck.glb, cars/armored-truck_mask.webp | Halberd Strongbox | https://grab3d.com/models/vehicles/armored-truck/ | CC0 1.0 |
| cars/1960s-compact-car.glb, cars/1960s-compact-car_mask.webp | Pellini Piccola | https://grab3d.com/models/vehicles/1960s-compact-car/ | CC0 1.0 |

## Characters (`public/models/`)

Source: Quaternius, Ultimate Animated Character Pack (https://quaternius.com/packs/ultimatedanimatedcharacter.html), CC0 1.0, downloaded before the author's 2026-08-28 license change (CC0 grants cannot be withdrawn).

| File | License |
|---|---|
| models/Suit_Male.glb | CC0 1.0 |
| models/OldClassy_Male.glb | CC0 1.0 |
| models/Worker_Male.glb | CC0 1.0 |
| models/Casual_Male.glb | CC0 1.0 |
| models/Suit_Female.glb | CC0 1.0 |
| models/OldClassy_Female.glb | CC0 1.0 |
| models/Casual2_Female.glb | CC0 1.0 |

## Textures (`public/tex/`)

Source: Poly Haven (https://polyhaven.com), CC0 1.0. 1K maps (diffuse, OpenGL normal, ARM) converted to WebP.

| Prefix | Poly Haven set | URL | License |
|---|---|---|---|
| tex/asphalt_*.webp | asphalt_02 | https://polyhaven.com/a/asphalt_02 | CC0 1.0 |
| tex/cobble_*.webp | cobblestone_floor_08 | https://polyhaven.com/a/cobblestone_floor_08 | CC0 1.0 |
| tex/sidewalk_*.webp | concrete_pavement | https://polyhaven.com/a/concrete_pavement | CC0 1.0 |
| tex/brick_*.webp | brick_wall_001 | https://polyhaven.com/a/brick_wall_001 | CC0 1.0 |
| tex/brick2_*.webp | red_brick_plaster_patch_02 | https://polyhaven.com/a/red_brick_plaster_patch_02 | CC0 1.0 |
| tex/plaster_*.webp | plastered_wall_02 | https://polyhaven.com/a/plastered_wall_02 | CC0 1.0 |
| tex/stone_*.webp | stone_wall | https://polyhaven.com/a/stone_wall | CC0 1.0 |
| tex/wood_*.webp | wood_planks | https://polyhaven.com/a/wood_planks | CC0 1.0 |
| tex/shutter_*.webp | painted_metal_shutter | https://polyhaven.com/a/painted_metal_shutter | CC0 1.0 |
| tex/concrete_*.webp | concrete_floor_02 | https://polyhaven.com/a/concrete_floor_02 | CC0 1.0 |
| tex/roof_*.webp | roof_3 | https://polyhaven.com/a/roof_3 | CC0 1.0 |

## UI

| File | Source | License |
|---|---|---|
| ui/logo.webp, ui/icon-*.png, ui/key-art.jpg | Game by Cable (owner-supplied official Silent Oath logo and key art) | Owned by Game by Cable |

## People (realistic characters)

| Files | Source | License |
|---|---|---|
| people/<Avatar>/<Avatar>.glb and *_color/_normal/_rough.webp, opacity.webp: Business_Male_01..05, Business_Female_01/03, Delivery_Male_01, Pilot_Male_01 (period beat cop), Police_Male_03, Male_Adult_02/03/14, Female_Adult_04/09/11 | Microsoft Rocketbox Avatar Library, https://github.com/microsoft/Microsoft-Rocketbox (Assets/Avatars). Converted FBX -> GLB (mesh + Biped skeleton, quantized), textures 2048 TGA -> 1024 WebP, specular -> roughness | MIT License, Copyright (c) 2020 Microsoft |
| people/anims_m.json, anims_f.json (walk, stroll, run, sprint, idles, talk/listen gestures, sit, crouch, look-around) | Microsoft Rocketbox animations (Assets/Animations, motion-extracted and static sets), resampled to 10-30 fps, facial and finger nub tracks dropped | MIT License, Copyright (c) 2020 Microsoft |
| Punch / hit / jump clips | Retargeted at load time from the Quaternius Ultimate Animated Character Pack clips listed above | CC0 1.0 |
| Fedora | Built procedurally in code | Original |

The Quaternius models in models/ are no longer shown in game; Suit_Male.glb stays only as the source of the retargeted action clips.

## Audio

- Character voice lines (`public/audio/voices.json`, `public/audio/v/*.m4a`, Phase 13, 2026-12-27): all 539 spoken lines (story, cutscenes, shops, hustles, pedestrian barks) generated with **ElevenLabs** text-to-speech, model `eleven_multilingual_v2`, on the owner's (Chase's) paid ElevenLabs plan, which grants a commercial licence to the generated audio. Voices are ElevenLabs Voice Library voices chosen for 1950s Italian / Italian-American English (Irish-American cops and tavern keepers use New York voices); loudness-normalised to -16 LUFS and encoded AAC 64 kb/s mono with ffmpeg. Regenerate with `tools/voices/gen.py` (cached by text hash; cast in `tools/voices/cast.json`). The earlier Kokoro voice pack (`ogg/`, `m4a/`) and the Web Speech fallback were removed. Cast:
  - Renzo: "Rocco G. - Italian accent" (ElevenLabs Voice Library id `UEw8Jol3Z7Kb3TdaL0BQ`)
  - Gino: "Antonio - Lively, Engaging and Energetic" (ElevenLabs Voice Library id `iLVmqjzCGGvqtMCk6vVQ`)
  - Rosa: "Silvia - Italian Accent English" (ElevenLabs Voice Library id `NeTWyxKL7qMefrZEowed`)
  - Fausto: "Jerry B. - New York Italian Mobster" (ElevenLabs Voice Library id `QzTKubutNn9TjrB7Xb2Q`)
  - Don Aurelio: "Antonio - Grumpy Grandpa" (ElevenLabs Voice Library id `s2wvuS7SwITYg8dqsJdn`)
  - Narrator: "Lorenzo Prada - Refined Italian accent" (ElevenLabs Voice Library id `yowh82B72eMNrxcxHgBh`)
  - Tavi: "Valentino - English with italian accent" (ElevenLabs Voice Library id `vsxj8mTkgBSaMoGnPGc9`)
  - Nino: "Luke Cala - Realistic and Direct" (ElevenLabs Voice Library id `KlyEVp7Cr4uWil0rM5Lq`)
  - Teddy Silk: "Italian Dandy - Conversational" (ElevenLabs Voice Library id `TL9tDH2LqwMdlYSyAnng`)
  - Rocco Corvo: "Jacob L. - Gritty Mobster & Crime Boss" (ElevenLabs Voice Library id `HL5gV63zyFQqj0CXhajI`)
  - Kid Salerno: "Antonio - Late 20s Italian accent" (ElevenLabs Voice Library id `j06nw9Co1V47P1pQkaG8`)
  - Father Amato: "Chris Basetta - Warm, Deep and Engaging" (ElevenLabs Voice Library id `6ZseIH4NYfWg7mfPFOvh`)
  - Concetta: "Elettra - Mature actress" (ElevenLabs Voice Library id `G0q9AYE8QsarSbMtaIEu`)
  - Sgt. Halloran: "Min Diesel - Tough New Jersey Detective" (ElevenLabs Voice Library id `q3pCVYOxlOb5G3l2O13o`)
  - Moretti: "Tony - Tough, Confident and Cocky (Brooklyn)" (ElevenLabs Voice Library id `ICwKbPHDHAM3eal5tHEZ`)
  - Lou: "Leonard - Authentic New York Accent" (ElevenLabs Voice Library id `CrnAdewtA3fMpomW673f`)
  - Rizzo: "Emanuele Matte - Clear and Serious" (ElevenLabs Voice Library id `qQFoiN2eQXULODjD1SwL`)
  - Signor Greco: "Nonno Ben - Passionate grandfather" (ElevenLabs Voice Library id `w3aQQZqtgGo2o2fsmvQ2`)
  - Totò: "Giovanni - Expressive and animated" (ElevenLabs Voice Library id `HyHGxQiODYfIg9zwQxeO`)
  - Bartender: "Frank Sullivan - Warm & Authentic" (ElevenLabs Voice Library id `bRlp5mUWs01wX4H4oW4X`)
  - Marco: "Enrico - warm Italian accent" (ElevenLabs Voice Library id `V0LAHjueRXU2mdMIlYz5`)
  - Liam: "Gene - Wise, Professional and Direct (NY)" (ElevenLabs Voice Library id `OUMCtiPJh3qF3pL2iWeJ`)
  - Slick: "Kebin - a smooth, deep voice" (ElevenLabs Voice Library id `aG5KXtxFroWfEb1wfBrC`)
  - Sal: "Luca Tocco - Sardinian" (ElevenLabs Voice Library id `LsvQmVhxwlh37wPtFcC2`)
  - Coach Bruno: "Pauly - Brooklyn Wise Guy" (ElevenLabs Voice Library id `OBLxU3DhFiBOh33EeRvi`)
  - Capt. Enzo: "Pap - Warm" (ElevenLabs Voice Library id `EgL698ysMZ8wysqxqSEz`)
  - Attendant: "Leo - Calm & Professional" (ElevenLabs Voice Library id `kVHl2v7Y1yGWEyAY48K9`)
  - Carhop: "Jennifer Ann - Chill (NY)" (ElevenLabs Voice Library id `34F2lEVzztiQXkKfdpRl`)
  - Pearl: "Caty - Calm & whimsical" (ElevenLabs Voice Library id `5DTSWAtuA2BoWMSMFTRP`)
  - Vivian: "Chiara - Husky and Intimate" (ElevenLabs Voice Library id `aSErrNA1YEDI076ZwOX1`)
  - Collector: "Crazy Eddie" (ElevenLabs Voice Library id `OTMqA7lryJHXgAnPIQYt`)
  - Debtor: "Mario - Young & Precise" (ElevenLabs Voice Library id `TdLuijcBD0rt4beD354g`)
  - Beat Cop: "Scott - New Yorker" (ElevenLabs Voice Library id `43fEWpykcgwywpuOvweS`)
  - Kilbride Thug: "Dylan - Brash and Interesting" (ElevenLabs Voice Library id `kWjdIkuzqBCnHbyAOYlF`)
  - Ferrante Soldier: "Jacob L. - Gritty Mobster & Crime Boss" (ElevenLabs Voice Library id `HL5gV63zyFQqj0CXhajI`)
  - Ferrante Foreman: "Livox Resonance - Deep & Warm" (ElevenLabs Voice Library id `em7RVQKNquZP4In6lbBA`)
  - Driver: "Chris Basetta - Institutional" (ElevenLabs Voice Library id `R4Zv8YQNcHyNDZl0ViUG`)
  - Clerk: "Luca - Calm International Narration" (ElevenLabs Voice Library id `wIXSd2QOwnI0ZGOZbVj2`)
  - Passenger: "Luca - Clear Neutral Narration" (ElevenLabs Voice Library id `sp6F311QRVXR53QPGIgK`)
  - ped_man_1: "Chris Basetta - Institutional" (ElevenLabs Voice Library id `R4Zv8YQNcHyNDZl0ViUG`)
  - ped_man_2: "Luca - Calm International Narration" (ElevenLabs Voice Library id `wIXSd2QOwnI0ZGOZbVj2`)
  - ped_man_3: "Marco - Passionate and expressive" (ElevenLabs Voice Library id `fLc0xzaCWvgABhwDGnZI`)
  - ped_man_4: "Matteo - Confident and charismatic" (ElevenLabs Voice Library id `x3ahg1G07UwsY7z9siqh`)
  - ped_man_5: "Luca - Clear Neutral Narration" (ElevenLabs Voice Library id `sp6F311QRVXR53QPGIgK`)
  - ped_woman_1: "Cristina B - soft Italian accent" (ElevenLabs Voice Library id `hPZsPQkqWehjZarI2ncr`)
  - ped_woman_2: "Francesca - Passionate and spirited" (ElevenLabs Voice Library id `S3RXi1qdUT4is6DxRHdi`)
  - ped_woman_3: "Giulia - Animated and Passionate" (ElevenLabs Voice Library id `uC9VI5XrTxXRNlCzGSKR`)
  - ped_woman_4: "Rossana - Warm Italian Conversational" (ElevenLabs Voice Library id `MuTiG4dbrEGYEy3XP4iP`)
  - ped_woman_5: "Clara - Italian accent" (ElevenLabs Voice Library id `ocb5roe7gELIkZqiOElv`)
  - ped_youngwoman_1: "Ginevra - Italian hue" (ElevenLabs Voice Library id `75MqelvgFq5upx0r44WK`)
  - ped_youngwoman_2: "Linda Fiore - Prickly, Cheerful" (ElevenLabs Voice Library id `3DPhHWXDY263XJ1d2EPN`)
  - ped_oldwoman_1: "Lea - Mature" (ElevenLabs Voice Library id `V4hbKpM9VBIJ9lKaWBjM`)
  - ped_oldwoman_2: "Beatrice - Old and Experienced Woman" (ElevenLabs Voice Library id `WBx2xtRDpmU1asfKMKai`)
  - ped_oldman_1: "Giuseppe Galassi" (ElevenLabs Voice Library id `ipT4u0Omn6M1PjJcECNG`)
  - ped_oldman_2: "Criss - Radio Podcast (old-school)" (ElevenLabs Voice Library id `OcIrXHpOMgy1jqfJ2I8o`)
  - ped_greaser_1: "Dyada - Casual, Raspy (NY)" (ElevenLabs Voice Library id `6u6bed4NTCOSBD9afwc7`)
  - ped_greaser_2: "Peter - slight Brooklyn accent" (ElevenLabs Voice Library id `zfpxqh60b0TrMkJHDLsR`)
  - cop_1: "Scott - New Yorker" (ElevenLabs Voice Library id `43fEWpykcgwywpuOvweS`)
  - cop_2: "Fred (NY)" (ElevenLabs Voice Library id `lxYmu2i7jSsbzhvuU6NU`)
  - cop_3: "Paul Durso (NY)" (ElevenLabs Voice Library id `U31VArWzvRFglQR0IbnK`)
  - newsboy_1: "John - Brooklyn native (adult)" (ElevenLabs Voice Library id `Bhv3xHWjiDw4Wlipcg1u`)
  - addict_1: "Tomlinson Barnaby (NY)" (ElevenLabs Voice Library id `pI7p9goUOVAfkfaP1k9Z`)
  - addict_2: "Crazy Eddie" (ElevenLabs Voice Library id `OTMqA7lryJHXgAnPIQYt`)
  - drunk_1: "Uncle Dan (Brooklyn)" (ElevenLabs Voice Library id `v54DUrx2qPTkyzeYbsyW`)
  - drunk_2: "Callum - Husky Trickster" (ElevenLabs Voice Library id `N2lVS1w4EtoT3dr4eOWO`)
  - mob_soldier_1: "Jacob L. - Gritty Mobster" (ElevenLabs Voice Library id `HL5gV63zyFQqj0CXhajI`)
  - mob_soldier_2: "Dylan - Brash (NY)" (ElevenLabs Voice Library id `kWjdIkuzqBCnHbyAOYlF`)
  - vendor_1: "Gianmarco - Roman Italian Male" (ElevenLabs Voice Library id `5Tx1MD6uSVkbnlQz0OkN`)
  - vendor_2: "Peter - Roman Italian male" (ElevenLabs Voice Library id `Lhvb6ub1gbURNYItrKHe`)
  - dockworker_1: "Harry - Fierce Warrior (rough)" (ElevenLabs Voice Library id `SOYHLrjzK2X1ezoPC6cr`)
  - dockworker_2: "Livox Resonance - Deep & Warm" (ElevenLabs Voice Library id `em7RVQKNquZP4In6lbBA`)
- Everything else (engine, horn, siren, rain, wind, thunder, footsteps, gunshots, radio) is synthesized at runtime with the Web Audio API. Any future audio file must be CC0 or properly licensed and listed here.

## Heavy Machinery, Transit, Boats & Landmarks (`public/fleet/`, `public/landmarks/`)

Source: Grab3D (https://grab3d.com), CC0 1.0 Universal (verified via model `LICENSE.txt` files: https://grab3d.com/dl/bulldozer/LICENSE.txt). Textures weathered/recolored to 1954 Porto Vero period palettes and packed as WebP inside `.glb`.

| File | In game as | Source page | License |
|---|---|---|---|
| fleet/bulldozer.glb | Ironhorse D7 Bulldozer | https://grab3d.com/models/vehicles/bulldozer/ | CC0 1.0 |
| fleet/excavator.glb | Ironhorse X20 Excavator | https://grab3d.com/models/vehicles/excavator/ | CC0 1.0 |
| fleet/forklift.glb | Pier 10 Dock Forklift | https://grab3d.com/models/vehicles/forklift/ | CC0 1.0 |
| fleet/dump-truck.glb | Halberd 10-Wheel Dump Truck | https://grab3d.com/models/vehicles/dump-truck/ | CC0 1.0 |
| fleet/tow-truck.glb | Valli Service Tow Truck | https://grab3d.com/models/vehicles/tow-truck/ | CC0 1.0 |
| fleet/motorcycle.glb | Bellini 1954 Cruiser | https://grab3d.com/models/vehicles/motorcycle/ | CC0 1.0 |
| fleet/city-bus.glb | Porto Vero City Bus | https://grab3d.com/models/vehicles/city-bus/ | CC0 1.0 |
| fleet/tram.glb | Electric Streetcar (PCC Loop) | https://grab3d.com/models/vehicles/tram/ | CC0 1.0 |
| fleet/speedboat.glb | Bellini Runabout / Speedster | https://grab3d.com/models/vehicles/speedboat/ | CC0 1.0 |
| fleet/motorboat.glb | Coastal Cruiser / Ferry | https://grab3d.com/models/vehicles/motorboat/ | CC0 1.0 |
| fleet/fishing-boat.glb | Trawler Stella Maris | https://grab3d.com/models/vehicles/fishing-boat/ | CC0 1.0 |
| fleet/tugboat.glb | Harbor Tugboat (Bay) | https://grab3d.com/models/vehicles/tugboat/ | CC0 1.0 |
| fleet/cargo-ship.glb | Harbor Cargo Freighter (Bay) | https://grab3d.com/models/vehicles/cargo-ship/ | CC0 1.0 |
| landmarks/construction-barricade.glb | Ferrante Road Barricade | https://grab3d.com/models/city/construction-barricade/ | CC0 1.0 |
| landmarks/hot-dog-cart.glb | Street Hot Dog Cart | https://grab3d.com/models/props/hot-dog-cart/ | CC0 1.0 |
| landmarks/newsstand-kiosk.glb | Harbor Newsstand & Espresso | https://grab3d.com/models/buildings/newsstand-kiosk/ | CC0 1.0 |
| landmarks/fountain.glb | City Park Stone Fountain | https://grab3d.com/models/city/fountain/ | CC0 1.0 |
| landmarks/lighthouse.glb | Porto Vero Lighthouse | https://grab3d.com/models/buildings/lighthouse/ | CC0 1.0 |
| landmarks/harbor-warehouse.glb | Pier 10 Warehouse | https://grab3d.com/models/buildings/harbor-warehouse/ | CC0 1.0 |
| landmarks/harbor-boathouse.glb | Harbor Island Boathouse | https://grab3d.com/models/buildings/harbor-boathouse/ | CC0 1.0 |
| landmarks/city-hall.glb | Porto Vero Civic Hall | https://grab3d.com/models/buildings/city-hall/ | CC0 1.0 |
| landmarks/art-deco-skyscraper.glb | North Mercantile Art Deco Towers | https://grab3d.com/models/buildings/art-deco-skyscraper/ | CC0 1.0 |

## Additional PBR Maps, Foliage, Props & Pure-Sky HDRIs (`public/tex/`, `public/props/`, `public/env/`)

Source: Poly Haven (https://polyhaven.com), CC0 1.0.

| File | Poly Haven asset | License |
|---|---|---|
| tex/grass_*.webp | grass_ground | CC0 1.0 |
| tex/grass2_*.webp | leafy_grass | CC0 1.0 |
| tex/sand_*.webp | coast_sand_01 | CC0 1.0 |
| tex/bark_*.webp | bark_brown_01 | CC0 1.0 |
| tex/rock_*.webp | coast_land_rocks_01 | CC0 1.0 |
| tex/rust_*.webp | rusty_metal_02 | CC0 1.0 |
| tex/corr_*.webp | rusty_corrugated_iron | CC0 1.0 |
| tex/damage_*.webp | concrete_floor_damaged_01 | CC0 1.0 |
| tex/metal_*.webp | metal_plate_02 | CC0 1.0 |
| tex/mossbrick_*.webp | brick_moss_001 | CC0 1.0 |
| tex/leaf_oak.webp, leaf_olive.webp, leaf_autumn.webp | Derived from island_tree_02 photographed leaf scans | CC0 1.0 |
| props/concrete_road_barrier.glb | concrete_road_barrier | CC0 1.0 |
| props/barrel_03.glb | barrel_03 | CC0 1.0 |
| props/grass_medium_01.glb | grass_medium_01 | CC0 1.0 |
| props/fern_02.glb | fern_02 | CC0 1.0 |
| env/day.hdr | aristea_wreck_puresky | CC0 1.0 |
| env/golden.hdr | evening_road_01_puresky | CC0 1.0 |
| env/sunset.hdr | belfast_sunset_puresky | CC0 1.0 |


## Phase 12 Scanned Interior & Street Props + Interior Surfaces (`public/scan/`, `public/tex/int_*`)

Source: Poly Haven (https://polyhaven.com), CC0 1.0 (public domain; no attribution required, credited anyway).
Models downloaded as 1K glTF, re-encoded with glTF-Transform (Meshopt geometry, 512 px WebP textures, simplified where heavy). Interior surface sets are the 1K JPG maps re-encoded to WebP.

| File | Poly Haven asset | License |
|---|---|---|
| scan/ArmChair_01.glb | [ArmChair_01](https://polyhaven.com/a/ArmChair_01) | CC0 1.0 |
| scan/CashRegister_01.glb | [CashRegister_01](https://polyhaven.com/a/CashRegister_01) | CC0 1.0 |
| scan/Chandelier_01.glb | [Chandelier_01](https://polyhaven.com/a/Chandelier_01) | CC0 1.0 |
| scan/GreenChair_01.glb | [GreenChair_01](https://polyhaven.com/a/GreenChair_01) | CC0 1.0 |
| scan/Lantern_01.glb | [Lantern_01](https://polyhaven.com/a/Lantern_01) | CC0 1.0 |
| scan/Ottoman_01.glb | [Ottoman_01](https://polyhaven.com/a/Ottoman_01) | CC0 1.0 |
| scan/Sofa_01.glb | [Sofa_01](https://polyhaven.com/a/Sofa_01) | CC0 1.0 |
| scan/WoodenTable_01.glb | [WoodenTable_01](https://polyhaven.com/a/WoodenTable_01) | CC0 1.0 |
| scan/bar_chair_round_01.glb | [bar_chair_round_01](https://polyhaven.com/a/bar_chair_round_01) | CC0 1.0 |
| scan/book_encyclopedia_set_01.glb | [book_encyclopedia_set_01](https://polyhaven.com/a/book_encyclopedia_set_01) | CC0 1.0 |
| scan/brass_candleholders.glb | [brass_candleholders](https://polyhaven.com/a/brass_candleholders) | CC0 1.0 |
| scan/brass_pot_01.glb | [brass_pot_01](https://polyhaven.com/a/brass_pot_01) | CC0 1.0 |
| scan/brass_vase_01.glb | [brass_vase_01](https://polyhaven.com/a/brass_vase_01) | CC0 1.0 |
| scan/cardboard_box_01.glb | [cardboard_box_01](https://polyhaven.com/a/cardboard_box_01) | CC0 1.0 |
| scan/ceiling_fan.glb | [ceiling_fan](https://polyhaven.com/a/ceiling_fan) | CC0 1.0 |
| scan/ceramic_vase_01.glb | [ceramic_vase_01](https://polyhaven.com/a/ceramic_vase_01) | CC0 1.0 |
| scan/croissant.glb | [croissant](https://polyhaven.com/a/croissant) | CC0 1.0 |
| scan/dining_chair_02.glb | [dining_chair_02](https://polyhaven.com/a/dining_chair_02) | CC0 1.0 |
| scan/fancy_picture_frame_01.glb | [fancy_picture_frame_01](https://polyhaven.com/a/fancy_picture_frame_01) | CC0 1.0 |
| scan/fire_hydrant.glb | [fire_hydrant](https://polyhaven.com/a/fire_hydrant) | CC0 1.0 |
| scan/food_apple_01.glb | [food_apple_01](https://polyhaven.com/a/food_apple_01) | CC0 1.0 |
| scan/grass_medium_02.glb | [grass_medium_02](https://polyhaven.com/a/grass_medium_02) | CC0 1.0 |
| scan/hanging_industrial_lamp.glb | [hanging_industrial_lamp](https://polyhaven.com/a/hanging_industrial_lamp) | CC0 1.0 |
| scan/industrial_wall_lamp.glb | [industrial_wall_lamp](https://polyhaven.com/a/industrial_wall_lamp) | CC0 1.0 |
| scan/jug_01.glb | [jug_01](https://polyhaven.com/a/jug_01) | CC0 1.0 |
| scan/lemon.glb | [lemon](https://polyhaven.com/a/lemon) | CC0 1.0 |
| scan/mantel_clock_01.glb | [mantel_clock_01](https://polyhaven.com/a/mantel_clock_01) | CC0 1.0 |
| scan/metal_stool_01.glb | [metal_stool_01](https://polyhaven.com/a/metal_stool_01) | CC0 1.0 |
| scan/metal_trash_can.glb | [metal_trash_can](https://polyhaven.com/a/metal_trash_can) | CC0 1.0 |
| scan/nettle_plant.glb | [nettle_plant](https://polyhaven.com/a/nettle_plant) | CC0 1.0 |
| scan/old_tyre.glb | [old_tyre](https://polyhaven.com/a/old_tyre) | CC0 1.0 |
| scan/ornate_mirror_01.glb | [ornate_mirror_01](https://polyhaven.com/a/ornate_mirror_01) | CC0 1.0 |
| scan/outdoor_table_chair_set_01.glb | [outdoor_table_chair_set_01](https://polyhaven.com/a/outdoor_table_chair_set_01) | CC0 1.0 |
| scan/painted_wooden_bench.glb | [painted_wooden_bench](https://polyhaven.com/a/painted_wooden_bench) | CC0 1.0 |
| scan/painted_wooden_cabinet.glb | [painted_wooden_cabinet](https://polyhaven.com/a/painted_wooden_cabinet) | CC0 1.0 |
| scan/painted_wooden_chair_01.glb | [painted_wooden_chair_01](https://polyhaven.com/a/painted_wooden_chair_01) | CC0 1.0 |
| scan/planter_box_01.glb | [planter_box_01](https://polyhaven.com/a/planter_box_01) | CC0 1.0 |
| scan/planter_pot_clay.glb | [planter_pot_clay](https://polyhaven.com/a/planter_pot_clay) | CC0 1.0 |
| scan/pot_enamel_01.glb | [pot_enamel_01](https://polyhaven.com/a/pot_enamel_01) | CC0 1.0 |
| scan/potted_plant_01.glb | [potted_plant_01](https://polyhaven.com/a/potted_plant_01) | CC0 1.0 |
| scan/potted_plant_02.glb | [potted_plant_02](https://polyhaven.com/a/potted_plant_02) | CC0 1.0 |
| scan/round_wooden_table_01.glb | [round_wooden_table_01](https://polyhaven.com/a/round_wooden_table_01) | CC0 1.0 |
| scan/standing_chalkboard_01.glb | [standing_chalkboard_01](https://polyhaven.com/a/standing_chalkboard_01) | CC0 1.0 |
| scan/tea_set_01.glb | [tea_set_01](https://polyhaven.com/a/tea_set_01) | CC0 1.0 |
| scan/trashbag.glb | [trashbag](https://polyhaven.com/a/trashbag) | CC0 1.0 |
| scan/vintage_cabinet_01.glb | [vintage_cabinet_01](https://polyhaven.com/a/vintage_cabinet_01) | CC0 1.0 |
| scan/vintage_grandfather_clock_01.glb | [vintage_grandfather_clock_01](https://polyhaven.com/a/vintage_grandfather_clock_01) | CC0 1.0 |
| scan/vintage_oil_lamp.glb | [vintage_oil_lamp](https://polyhaven.com/a/vintage_oil_lamp) | CC0 1.0 |
| scan/wicker_basket_01.glb | [wicker_basket_01](https://polyhaven.com/a/wicker_basket_01) | CC0 1.0 |
| scan/wine_barrel_01.glb | [wine_barrel_01](https://polyhaven.com/a/wine_barrel_01) | CC0 1.0 |
| scan/wine_bottles_01.glb | [wine_bottles_01](https://polyhaven.com/a/wine_bottles_01) | CC0 1.0 |
| scan/wooden_bookshelf_worn.glb | [wooden_bookshelf_worn](https://polyhaven.com/a/wooden_bookshelf_worn) | CC0 1.0 |
| scan/wooden_bowl_01.glb | [wooden_bowl_01](https://polyhaven.com/a/wooden_bowl_01) | CC0 1.0 |
| scan/wooden_bucket_01.glb | [wooden_bucket_01](https://polyhaven.com/a/wooden_bucket_01) | CC0 1.0 |
| scan/wooden_crate_01.glb | [wooden_crate_01](https://polyhaven.com/a/wooden_crate_01) | CC0 1.0 |
| scan/wooden_crate_02.glb | [wooden_crate_02](https://polyhaven.com/a/wooden_crate_02) | CC0 1.0 |
| scan/wooden_cutting_board.glb | [wooden_cutting_board](https://polyhaven.com/a/wooden_cutting_board) | CC0 1.0 |
| scan/wooden_stool_01.glb | [wooden_stool_01](https://polyhaven.com/a/wooden_stool_01) | CC0 1.0 |
| scan/yellow_onion.glb | [yellow_onion](https://polyhaven.com/a/yellow_onion) | CC0 1.0 |
| tex/int_parquet_{diff,nor,arm}.webp | [herringbone_parquet](https://polyhaven.com/a/herringbone_parquet) | CC0 1.0 |
| tex/int_oldwood_{diff,nor,arm}.webp | [old_wood_floor](https://polyhaven.com/a/old_wood_floor) | CC0 1.0 |
| tex/int_terracotta_{diff,nor,arm}.webp | [terracotta_floor_tiles](https://polyhaven.com/a/terracotta_floor_tiles) | CC0 1.0 |
| tex/int_plaster_{diff,nor,arm}.webp | [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) | CC0 1.0 |
| tex/int_panel_{diff,nor,arm}.webp | [wooden_panels](https://polyhaven.com/a/wooden_panels) | CC0 1.0 |
| tex/int_ceiling_{diff,nor,arm}.webp | [ceiling_interior](https://polyhaven.com/a/ceiling_interior) | CC0 1.0 |
| tex/int_trim_{diff,nor,arm}.webp | [fine_grained_wood](https://polyhaven.com/a/fine_grained_wood) | CC0 1.0 |
