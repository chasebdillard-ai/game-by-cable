# ASSETS.md — Silent Oath (Godot build)

Every third-party file shipped in the Godot build, with its source and licence. Only commercially usable licences are allowed (CC0, CC-BY with credit, MIT, SIL OFL, owner-licensed); no NonCommercial, no editorial-only. The in-game Credits screen is generated from this file. Everything not listed is original to Game by Cable (code, procedural geometry such as facades, windows, awnings, the trattoria shell and the fedora, generated awning textures, UI, writing).

## Surfaces (assets/tex/)

Poly Haven (https://polyhaven.com) scanned PBR sets, CC0 1.0. Diffuse, OpenGL normal and ARM maps, 1K/2K JPG as downloaded by tools/fetch_polyhaven.py.

| Asset | Source | Licence |
|---|---|---|
| tex/cobblestone_floor_08/ (2k) | https://polyhaven.com/a/cobblestone_floor_08 | CC0 1.0 |
| tex/asphalt_02/ (2k) | https://polyhaven.com/a/asphalt_02 | CC0 1.0 |
| tex/concrete_pavement/ (2k) | https://polyhaven.com/a/concrete_pavement | CC0 1.0 |
| tex/brick_wall_001/ (2k) | https://polyhaven.com/a/brick_wall_001 | CC0 1.0 |
| tex/red_brick_plaster_patch_02/ (1k) | https://polyhaven.com/a/red_brick_plaster_patch_02 | CC0 1.0 |
| tex/plastered_wall_04/ (1k) | https://polyhaven.com/a/plastered_wall_04 | CC0 1.0 |
| tex/plaster_stone_wall_01/ (1k) | https://polyhaven.com/a/plaster_stone_wall_01 | CC0 1.0 |
| tex/stone_wall/ (1k) | https://polyhaven.com/a/stone_wall | CC0 1.0 |
| tex/painted_metal_shutter/ (1k) | https://polyhaven.com/a/painted_metal_shutter | CC0 1.0 |
| tex/terracotta_floor_tiles/ (1k) | https://polyhaven.com/a/terracotta_floor_tiles | CC0 1.0 |
| tex/old_wood_floor/ (1k) | https://polyhaven.com/a/old_wood_floor | CC0 1.0 |
| tex/gingham_check/ (1k) | https://polyhaven.com/a/gingham_check | CC0 1.0 |
| tex/wood_planks/ (1k) | https://polyhaven.com/a/wood_planks | CC0 1.0 |
| tex/concrete_floor_02/ (1k) | https://polyhaven.com/a/concrete_floor_02 | CC0 1.0 |
| tex/roof_3/ (1k) | https://polyhaven.com/a/roof_3 | CC0 1.0 |
| tex/worn_plaster_wall/ (1k) | https://polyhaven.com/a/worn_plaster_wall | CC0 1.0 |
| tex/factory_brick/ (1k) — Garment Mile lofts | https://polyhaven.com/a/factory_brick | CC0 1.0 |
| tex/dark_brick_wall/ (1k) — Garment Mile lofts | https://polyhaven.com/a/dark_brick_wall | CC0 1.0 |
| tex/corrugated_iron/ (1k) — Pier Row sheds | https://polyhaven.com/a/corrugated_iron | CC0 1.0 |
| tex/weathered_planks/ (1k) — pier decks | https://polyhaven.com/a/weathered_planks | CC0 1.0 |
| tex/coast_sand_01/ (1k) — Lido beach (city expansion) | https://polyhaven.com/a/coast_sand_01 | CC0 1.0 |
| tex/aerial_grass_rock/ (1k) — Monte Sereno hillsides | https://polyhaven.com/a/aerial_grass_rock | CC0 1.0 |
| tex/leafy_grass/ (1k) — lawns, parks, Borgo Fiore gardens | https://polyhaven.com/a/leafy_grass | CC0 1.0 |
| tex/gravel/ (1k) — rail ballast, freight yards | https://polyhaven.com/a/gravel | CC0 1.0 |
| tex/granite_tile/ (1k) — piazza and civic paving | https://polyhaven.com/a/granite_tile | CC0 1.0 |

ambientCG (https://ambientcg.com) facade sets, CC0 1.0, 1K JPG (colour, OpenGL normal, AO/roughness/metal packed to ARM, emission), used for the tall downtown blocks of the city expansion:

| Asset | Source | Licence |
|---|---|---|
| tex/city/tower_brick_* (Facade018A) | https://ambientcg.com/view?id=Facade018A | CC0 1.0 |
| tex/city/tower_stone_* (Facade019A) | https://ambientcg.com/view?id=Facade019A | CC0 1.0 |
| tex/city/tower_pier_* (Facade020A) | https://ambientcg.com/view?id=Facade020A | CC0 1.0 |

Generated city facades (original work, tools/gen_city_facades.py): tex/city/{palazzo, oldtown, tenement, warehouse, stucco, villa, shops}_{diff, nor, arm, emit}.png — windows, frames, shutters, balconies and shopfronts drawn over the CC0 Poly Haven wall scans listed above (plastered_wall_04, worn_plaster_wall, brick_wall_001, factory_brick, plaster_stone_wall_01).

## Scanned props (assets/models/)

Poly Haven models, CC0 1.0, 1K glTF.

| Asset | Source | Licence |
|---|---|---|
| models/street_lamp_01/ | https://polyhaven.com/a/street_lamp_01 | CC0 1.0 |
| models/old_bed_frame/ | https://polyhaven.com/a/old_bed_frame | CC0 1.0 |
| models/Sofa_01/ | https://polyhaven.com/a/Sofa_01 | CC0 1.0 |
| models/ArmChair_01/ | https://polyhaven.com/a/ArmChair_01 | CC0 1.0 |
| models/WoodenTable_01/ | https://polyhaven.com/a/WoodenTable_01 | CC0 1.0 |
| models/electric_stove/ | https://polyhaven.com/a/electric_stove | CC0 1.0 |
| models/pot_enamel_01/ | https://polyhaven.com/a/pot_enamel_01 | CC0 1.0 |
| models/tool_cart/ | https://polyhaven.com/a/tool_cart | CC0 1.0 |
| models/lifebuoy/ | https://polyhaven.com/a/lifebuoy | CC0 1.0 |
| models/wicker_basket_01/ | https://polyhaven.com/a/wicker_basket_01 | CC0 1.0 |
| models/metal_jerrycan/ | https://polyhaven.com/a/metal_jerrycan | CC0 1.0 |
| models/street_lamp_02/ | https://polyhaven.com/a/street_lamp_02 | CC0 1.0 |
| models/fire_hydrant/ | https://polyhaven.com/a/fire_hydrant | CC0 1.0 |
| models/metal_trash_can/ | https://polyhaven.com/a/metal_trash_can | CC0 1.0 |
| models/wooden_crate_01/ | https://polyhaven.com/a/wooden_crate_01 | CC0 1.0 |
| models/wooden_barrels_01/ | https://polyhaven.com/a/wooden_barrels_01 | CC0 1.0 |
| models/painted_wooden_bench/ | https://polyhaven.com/a/painted_wooden_bench | CC0 1.0 |
| models/water_manhole_cover/ | https://polyhaven.com/a/water_manhole_cover | CC0 1.0 |
| models/round_wooden_table_01/ | https://polyhaven.com/a/round_wooden_table_01 | CC0 1.0 |
| models/dining_chair_02/ | https://polyhaven.com/a/dining_chair_02 | CC0 1.0 |
| models/wine_bottles_01/ | https://polyhaven.com/a/wine_bottles_01 | CC0 1.0 |
| models/wine_barrel_01/ | https://polyhaven.com/a/wine_barrel_01 | CC0 1.0 |
| models/CashRegister_01/ | https://polyhaven.com/a/CashRegister_01 | CC0 1.0 |
| models/hanging_industrial_lamp/ | https://polyhaven.com/a/hanging_industrial_lamp | CC0 1.0 |
| models/standing_chalkboard_01/ | https://polyhaven.com/a/standing_chalkboard_01 | CC0 1.0 |
| models/potted_plant_02/ | https://polyhaven.com/a/potted_plant_02 | CC0 1.0 |
| models/wall_clock/ | https://polyhaven.com/a/wall_clock | CC0 1.0 |
| models/fancy_picture_frame_01/ | https://polyhaven.com/a/fancy_picture_frame_01 | CC0 1.0 |
| models/bar_chair_round_01/ | https://polyhaven.com/a/bar_chair_round_01 | CC0 1.0 |
| models/ceiling_fan/ | https://polyhaven.com/a/ceiling_fan | CC0 1.0 |
| models/modular_fire_escape/ | https://polyhaven.com/a/modular_fire_escape | CC0 1.0 |
| models/planter_box_01/ | https://polyhaven.com/a/planter_box_01 | CC0 1.0 |
| models/industrial_wall_lamp/ | https://polyhaven.com/a/industrial_wall_lamp | CC0 1.0 |
| models/wooden_display_shelves_01/ | https://polyhaven.com/a/wooden_display_shelves_01 | CC0 1.0 |
| models/outdoor_table_chair_set_01/ | https://polyhaven.com/a/outdoor_table_chair_set_01 | CC0 1.0 |
| models/barrel_03/ | https://polyhaven.com/a/barrel_03 | CC0 1.0 |
| models/wooden_crate_02/ | https://polyhaven.com/a/wooden_crate_02 | CC0 1.0 |
| models/old_tyre/ | https://polyhaven.com/a/old_tyre | CC0 1.0 |
| models/cardboard_box_01/ | https://polyhaven.com/a/cardboard_box_01 | CC0 1.0 |
| models/trashbag/ | https://polyhaven.com/a/trashbag | CC0 1.0 |
| models/modular_electricity_poles/ | https://polyhaven.com/a/modular_electricity_poles | CC0 1.0 |

## Mint props (assets/models/<name>/<name>.glb)

V1 (2026-12-27): Mint (https://mint.gg), CC0 1.0, no account. Rescaled to real sizes and textures reduced to 1K JPEG by tools/convert_mint_prop.py.

| Asset | Source | Licence |
|---|---|---|
| models/wooden-water-tower/ | https://mint.gg/free-3d-models/wooden-water-tower | CC0 1.0 |
| models/telephone-kiosk/ | https://mint.gg/free-3d-models/telephone-kiosk | CC0 1.0 |
| models/newspaper-vending-box/ | https://mint.gg/free-3d-models/newspaper-vending-box | CC0 1.0 |
| models/street-newsstand-kiosk/ | https://mint.gg/free-3d-models/street-newsstand-kiosk | CC0 1.0 |
| models/curbside-collection-mailbox/ | https://mint.gg/free-3d-models/curbside-collection-mailbox | CC0 1.0 |
| models/fire-alarm-call-box/ | https://mint.gg/free-3d-models/fire-alarm-call-box | CC0 1.0 |
| models/coin-parking-meter/ | https://mint.gg/free-3d-models/coin-parking-meter | CC0 1.0 |
| models/metal-garbage-can/ | https://mint.gg/free-3d-models/metal-garbage-can | CC0 1.0 |
| models/retro-jukebox/ | https://mint.gg/free-3d-models/retro-jukebox | CC0 1.0 |
| models/vintage-wooden-radio/ | https://mint.gg/free-3d-models/vintage-wooden-radio | CC0 1.0 |
| models/vintage-rotary-telephone/ | https://mint.gg/free-3d-models/vintage-rotary-telephone | CC0 1.0 |
| models/mid-century-modern-sofa/ | https://mint.gg/free-3d-models/mid-century-modern-sofa | CC0 1.0 |
| models/mid-century-lounge-chair/ | https://mint.gg/free-3d-models/mid-century-lounge-chair | CC0 1.0 |
| models/globe-ceiling-lamp/ | https://mint.gg/free-3d-models/globe-ceiling-lamp | CC0 1.0 |
| models/stemmed-wine-glass/ | https://mint.gg/free-3d-models/stemmed-wine-glass | CC0 1.0 |
| models/glass-of-red-wine/ | https://mint.gg/free-3d-models/glass-of-red-wine | CC0 1.0 |
| models/green-wine-bottle/ | https://mint.gg/free-3d-models/green-wine-bottle | CC0 1.0 |
| models/white-porcelain-dinner-plate/ | https://mint.gg/free-3d-models/white-porcelain-dinner-plate | CC0 1.0 |
| models/crusty-bread-loaf/ | https://mint.gg/free-3d-models/crusty-bread-loaf | CC0 1.0 |
| models/metal-bar-stool/ | https://mint.gg/free-3d-models/metal-bar-stool | CC0 1.0 |
| models/counter-height-stool/ | https://mint.gg/free-3d-models/counter-height-stool | CC0 1.0 |
| models/vintage-crt-television/ | https://mint.gg/free-3d-models/vintage-crt-television | CC0 1.0 |
| models/retro-typewriter/ | https://mint.gg/free-3d-models/retro-typewriter | CC0 1.0 |
| models/vintage-wooden-sideboard/ | https://mint.gg/free-3d-models/vintage-wooden-sideboard | CC0 1.0 |
| models/mattress/ | https://mint.gg/free-3d-models/mattress | CC0 1.0 |
| models/stone-garden-fountain/ | https://mint.gg/free-3d-models/stone-garden-fountain | CC0 1.0 |
| models/classical-marble-statue/ | https://mint.gg/free-3d-models/classical-marble-statue | CC0 1.0 |
| models/wooden-market-stall/ | https://mint.gg/free-3d-models/wooden-market-stall | CC0 1.0 |
| models/wicker-fruit-basket/ | https://mint.gg/free-3d-models/wicker-fruit-basket | CC0 1.0 |
| models/whole-watermelon/ | https://mint.gg/free-3d-models/whole-watermelon | CC0 1.0 |
| models/cafe-bistro-table/ | https://mint.gg/free-3d-models/cafe-bistro-table | CC0 1.0 |
| models/stackable-cafe-chair/ | https://mint.gg/free-3d-models/stackable-cafe-chair | CC0 1.0 |
| models/patio-umbrella/ | https://mint.gg/free-3d-models/patio-umbrella | CC0 1.0 |
| models/house-balcony/ | https://mint.gg/free-3d-models/house-balcony | CC0 1.0 |
| models/brass-chandelier/ | https://mint.gg/free-3d-models/brass-chandelier | CC0 1.0 |
| models/area-rug/ | https://mint.gg/free-3d-models/area-rug | CC0 1.0 |
| models/wall-mounted-garden-fountain/ | https://mint.gg/free-3d-models/wall-mounted-garden-fountain | CC0 1.0 |
| models/mid-century-sofa-green/ | recoloured copy of mid-century-modern-sofa (fabric hue changed) | CC0 1.0 |

## Sky (assets/hdri/)

| Asset | Source | Licence |
|---|---|---|
| hdri/kloppenheim_02_puresky_2k.hdr (night sky) | https://polyhaven.com/a/kloppenheim_02_puresky | CC0 1.0 |

## Vehicles (assets/cars/)

V1 (2026-12-27): Mint (https://mint.gg), CC0 1.0, downloaded without an account. Converted by tools/convert_mint_car.py (rescaled to real lengths, height/width corrected, wheels cut out as separate spinning/steering nodes, textures re-encoded as JPEG). Shown in game under invented, unbranded names. Paint, chrome and two-tone are shaded by shaders/car_paint.gdshader (original).

| Asset | In game as | Source | Licence |
|---|---|---|---|
| cars/1950s-sedan.glb | Albrecht Regent (two-tone 4-door, '57-style) | https://mint.gg/free-3d-models/1950s-classic-sedan | CC0 1.0 |
| cars/tailfin-convertible.glb | Albrecht Regent convertible | https://mint.gg/free-3d-models/1950s-tailfin-convertible | CC0 1.0 |
| cars/two-tone-hardtop.glb | Monarch Starliner (two-tone hardtop, '58-style) | https://mint.gg/free-3d-models/candy-red-lowrider | CC0 1.0 |
| cars/lead-sled.glb | the "lead sled" (chopped-top custom; roof lowered by tools/convert_mint_car.py --chop) | https://mint.gg/free-3d-models/1940s-classic-sedan | CC0 1.0 |
| cars/classic-car.glb | Fenwick Belle (1940s fastback) | https://mint.gg/free-3d-models/1940s-classic-sedan | CC0 1.0 |
| cars/luxury-coupe.glb | Fenwick Imperial (finned luxury coupe) | https://mint.gg/free-3d-models/1950s-luxury-coupe | CC0 1.0 |
| cars/forties-convertible.glb | Fenwick Belle convertible | https://mint.gg/free-3d-models/1940s-convertible-coupe | CC0 1.0 |
| cars/1950s-roadster.glb | Corsa Hotshot (small roadster) | https://mint.gg/free-3d-models/1950s-european-sports-car | CC0 1.0 |
| cars/1950s-station-wagon.glb | traffic | https://mint.gg/free-3d-models/1950s-classic-station-wagon | CC0 1.0 |
| cars/1950s-pickup-truck.glb | Vanterpool Hauler | https://mint.gg/free-3d-models/beige-vintage-pickup-truck | CC0 1.0 |
| cars/delivery-truck.glb | panel van | https://mint.gg/free-3d-models/blue-vintage-panel-van | CC0 1.0 |
| cars/limousine.glb | story limousine | https://mint.gg/free-3d-models/1930s-luxury-limousine | CC0 1.0 |
| cars/cinquina.glb | Ardi Cinquina (small Italian city car) | https://mint.gg/free-3d-models/classic-mini-city-car | CC0 1.0 |
| cars/scooter.glb | Vela scooter (drivable) | https://mint.gg/free-3d-models/mint-green-retro-scooter | CC0 1.0 |
| cars/motocarro.glb | three-wheel motocarro (drivable) | https://mint.gg/free-3d-models/cargo-motor-tricycle | CC0 1.0 |
| cars/trolleybus.glb | city trolleybus (traffic; poles original) | https://mint.gg/free-3d-models/vintage-rounded-bus | CC0 1.0 |
| cars/armored-truck.glb | the payroll truck | https://grab3d.com/models/vehicles/armored-truck/ (Grab3D) | CC0 1.0 |
| data/cars.json | wheel positions/sizes, bounds, paint colours per model | original |

## People (assets/people/)

Microsoft Rocketbox Avatar Library (https://github.com/microsoft/Microsoft-Rocketbox), MIT License, Copyright (c) 2020 Microsoft. Full-body rigged avatars (body modelled under the clothing). Converted FBX to GLB for the browser build, then de-quantized to float GLB for Godot by tools/dequantize_glb.py. V1 (2026-12-27): colour/normal maps rebuilt at 2048 px and roughness from the original specular maps (tools/rocketbox_textures.py, from the repository's Textures/*.tga). Clothing variants (derivatives of the MIT textures, original patterns): Business_Female_03/polka and polka_red (polka-dot suit-dress), Business_Male_03/pinstripe, Business_Male_02/houndstooth. Motion clips anims_m.json / anims_f.json are Rocketbox animations (MIT) resampled by the browser build and converted to Godot animations at load.

| Asset | Used as | Licence |
|---|---|---|
| people/Business_Male_01 | Renzo Valli | MIT (Microsoft Rocketbox) |
| people/Male_Adult_02 | Gino, bar regular | MIT (Microsoft Rocketbox) |
| people/Business_Male_02 | Marco (trattoria owner), locals | MIT (Microsoft Rocketbox) |
| people/Female_Adult_04, people/Business_Female_01 | locals, diners | MIT (Microsoft Rocketbox) |
| people/Police_Male_03 | Porto Vero patrolmen. Retextured for 1954 (2026-12-27): modern "POLICE" back panel, name patch and reflective stripes painted out, cloth tinted dark navy, brass shield badge added (derivative of the MIT texture) | MIT (Microsoft Rocketbox) |
| people/Business_Female_03 | Rosa | MIT (Microsoft Rocketbox) |
| people/Business_Male_03 | Fausto | MIT (Microsoft Rocketbox) |
| people/Male_Adult_03 | Don Aurelio, the bookkeeper | MIT (Microsoft Rocketbox) |
| people/Business_Male_05 | Teddy Silk | MIT (Microsoft Rocketbox) |
| people/Female_Adult_09 | Donna Ottavia Sabatelli (G4) | MIT (Microsoft Rocketbox) |
| people/Male_Adult_14 | Tavi | MIT (Microsoft Rocketbox) |
| people/Business_Male_04 | Nino | MIT (Microsoft Rocketbox) |
| people/Delivery_Male_01 | dock workers, drivers | MIT (Microsoft Rocketbox) |
| people/anims_m.json, anims_f.json | walk, run, idle, talk, listen, look clips | MIT (Microsoft Rocketbox) |

## Generated (original, no third-party data)

1950s film grade LUT, vignette/grain, mid-century "atomic" wallpaper, run-down striped wallpaper, cement floor tiles, blue checked tablecloth, the patterned rug, the diner checker floor (scripts/film_look.gd, venue.gd, landmarks.gd); landmark geometry: Piazza Santa Lucella and its fountain basin, palazzo ornament, streamline moderne corner block, Silver Star Diner, Halo Gasoline canopy/pumps/starburst sign, the Torre Bianca bell tower, the in-car chrome dashboard, trolleybus poles, laundry lines.

## Fonts (assets/fonts/)

| Asset | Source | Licence |
|---|---|---|
| fonts/PlayfairDisplay.ttf | Playfair Display, Claus Eggers Sørensen, https://github.com/google/fonts/tree/main/ofl/playfairdisplay | SIL Open Font License 1.1 (OFL-PlayfairDisplay.txt) |
| fonts/Oswald.ttf | Oswald, Vernon Adams et al., https://github.com/google/fonts/tree/main/ofl/oswald | SIL Open Font License 1.1 (OFL-Oswald.txt) |

## Voices (assets/audio/voice/)

539 dialogue lines generated with ElevenLabs (model eleven_multilingual_v2) under the commercial licence of the owner's paid plan; the same takes as the browser build (games/silent-oath/public/audio/voice_manifest.json), re-encoded from the original MP3 masters to Ogg Vorbis (-16 LUFS, 0.18 s tail). Cast in data/cast.json.

43 more lines for missions 20-22 (G4, 2026-12-27, files g4_m2x_*.ogg) generated the same way (ElevenLabs eleven_multilingual_v2, owner's commercial plan, same voices for Renzo, Fausto, Teddy Silk and the Kilbride Thug; new cast: Ottavia = "Tosca", Pasquale = "Luigi" from the ElevenLabs voice library), Ogg Vorbis -16 LUFS.

## Music (assets/audio/music/)

Oath Keeper Pack (2026-12-27). Period-style pieces by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/). Re-encoded to mono Ogg Vorbis; not modified otherwise. No 1950s commercial recordings are used. The same tracks (192 kbps MP3, with CREDITS.txt) are the Oath Keeper soundtrack download.

| Asset | Source | Used as | Licence |
|---|---|---|---|
| audio/music/in_your_arms.ogg | "In Your Arms" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/In%20Your%20Arms.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/hard_boiled.ogg | "Hard Boiled" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Hard%20Boiled.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/bushwick_tarantella.ogg | "Bushwick Tarantella" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Bushwick%20Tarantella.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/night_in_venice.ogg | "Night in Venice" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Night%20in%20Venice.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/spy_glass.ogg | "Spy Glass" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Spy%20Glass.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/vivacity.ogg | "Vivacity" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Vivacity.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/sidewalk_shade.ogg | "Sidewalk Shade" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Sidewalk%20Shade.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/happy_bee.ogg | "Happy Bee" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Happy%20Bee.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/dances_and_dames.ogg | "Dances and Dames" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Dances%20and%20Dames.mp3 | hideout jukebox | CC BY 4.0 |
| audio/music/covert_affair.ogg | "Covert Affair" Kevin MacLeod (incompetech.com), https://incompetech.com/music/royalty-free/mp3-royaltyfree/Covert%20Affair.mp3 | The First Favor mission score | CC BY 4.0 |

## Oath Keeper Pack (pre-order bonus / add-ons, 2026-12-27)

| Asset | Source | Licence |
|---|---|---|
| people/Business_Male_01/sundaybest/body_color.webp | Sunday Best outfit: Renzo's Rocketbox suit texture recoloured to charcoal with an original pinstripe and a burgundy tie (derivative of the MIT texture) | MIT (Microsoft Rocketbox) |
| audio/voice/bonus_ff_*.ogg | 12 lines for the bonus mission The First Favor, ElevenLabs eleven_multilingual_v2 under the owner's commercial plan, cast voices from data/cast.json (Narrator, Gino, Renzo, Slick) | Owner licence (ElevenLabs paid plan) |
| Brancati Black Sedan, Engraved .38, locker, pool table, bar cart, Noir Mode | Original: Mint CC0 sedan body (listed under Vehicles) with shaders/brancati_paint.gdshader + shaders/whitewall.gdshader; procedural meshes and shader | Original |
| jukebox | Mint CC0 retro-jukebox (listed under Mint props) | CC0 1.0 |

## Brand (assets/ui/)

| Asset | Source | Licence |
|---|---|---|
| ui/logo.jpg, ui/icon.png | Official Silent Oath logo and icon supplied by the owner | Owned by Game by Cable |

## Animation (assets/people/anims_ual_m.json, anims_ual_f.json)

Retargeted onto the Rocketbox rigs by `tools/retarget_ual.py` (2026-12-27): pistol idle/aim (up/down)/shoot/reload, jab/cross/hook, hit reactions, knock-back, fall, get up, crouch idle/walk, sitting, driving, jog/sprint/formal walk, talking, folded arms, nod/shake.

| Asset | Source | Licence |
|---|---|---|
| Universal Animation Library (Standard), UAL1_Standard_RM.glb, 32 clips | Quaternius, https://quaternius.itch.io/universal-animation-library (zip sha256 cc73fc4e…a537724) | CC0 1.0 |
| Universal Animation Library 2 (Standard), UAL2_Standard_RM.glb, 10 clips | Quaternius, https://quaternius.itch.io/universal-animation-library-2 (zip sha256 4008ea20…68e95f2a68) | CC0 1.0 |

## Engine

Built with Godot Engine 4.8 (https://godotengine.org), MIT License, Copyright (c) 2014-present Godot Engine contributors; Juan Linietsky, Ariel Manzur. Physics: Jolt Physics, MIT License. Third-party engine notices: https://godotengine.org/license.

## Trailer (site trailer video, not shipped in the game)

Launch trailer v2 (site/trailer/silent-oath-trailer-v2.mp4, 45 s, 2026-12-27; replaces the 30 s v1): gameplay captured from this build with Godot Movie Maker on the CI runner (scripts/trailer.gd, `--shot t_*`, godot-shots workflow movie mode); in-game sound effects from the same capture (engine, siren, gunshots, punches); rain, thunder, restaurant and city-night ambience from the game's own CC0 library (games/silent-oath/public/audio/sfx: weather/rain_heavy_city by conleec, weather/thunder_rolling and weather/thunder_clap by craigsmith, ambience/italian_restaurant by magnesium1, ambience/city_night by leonelmail — all CC0 1.0; sources logged in sfx.json); impact/riser effects synthesized for the edit.

| Asset | Source | Licence |
|---|---|---|
| Music: "Five Armies" (whole trailer v2) | Kevin MacLeod, https://incompetech.com | Creative Commons Attribution 4.0 (CC BY 4.0) — "Five Armies" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0 License, http://creativecommons.org/licenses/by/4.0/ |
| Character lines (v2) | The game's own ElevenLabs voice files (Gino, Don Aurelio, Ottavia, Pasquale, Renzo x2) | Owner's paid ElevenLabs plan (commercial use) |
| Voice-over: Narrator ("Lorenzo Prada") and Renzo ("Rocco G.") | ElevenLabs eleven_multilingual_v2, voice ids in games/silent-oath/tools/voices/cast.json | Owner's paid ElevenLabs plan (commercial use) |
| Title/end cards | Silent Oath logo and GAME by Cable logo (owner), Oswald + Playfair Display (OFL) | Owned by Game by Cable / SIL OFL 1.1 |
