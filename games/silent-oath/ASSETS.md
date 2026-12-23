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

- Character voice lines (play/audio/voices.json, ogg/, m4a/): rendered by the Silent Oath audio pipeline (/workspace/work/so-audio, see its AUDIO_ASSETS.md for the voice engine and licence of every line). Lines without a rendered file fall back to the browser's Web Speech API (system voices, nothing shipped).
- Everything else (engine, horn, siren, rain, wind, thunder, footsteps, gunshots, radio) is synthesized at runtime with the Web Audio API. Any future audio file must be CC0 or properly licensed and listed here.
