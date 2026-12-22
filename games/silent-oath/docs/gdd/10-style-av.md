# Character Customization and Shops {.major}

Renzo is a defined character, so customization is about style: clothes, hats, hair, facial hair, scars and accessories. Clothing has **light perks** that matter but never decide fights, and Notoriety rules make outfits useful (changing clothes cools police descriptions).

## Clothing stores

| Store | District | Style | Price range | Notes |
|---|---|---|---|---|
| Galante & Sons, Tailors | Little Calabria | Tailored suits, alterations | $250 to $900 | Rosa's cousin; story tailor |
| Kessler's Department Store | Marble Row | Off-the-rack suits, coats, workwear, hats, shoes | $8 to $180 | Largest catalog |
| The Gentleman's Quarter | Neon Row | Evening wear, tuxedos, silk ties, two-tone shoes | $120 to $1,200 | Nightlife outfits |
| Bayside Outfitters | Bayside Heights | Bespoke, cashmere, country club | $900 to $2,500 | Required for some disguises |
| Dockside Dry Goods | Pier Row | Work clothes, peacoats, caps, boots | $3 to $60 | Blend in with workers |
| Eastgate Threads | Eastgate | Leather jackets, jeans, T-shirts, greaser style | $5 to $90 | Rockabilly look (Act III+) |
| Uniform Supply Co. | Garment Mile | Uniforms (delivery, police surplus, waiter, mechanic) | $20 to $150 | Disguises; police uniforms are stolen, not sold |

## Outfit system

Slots: hat, coat, jacket, shirt, tie, trousers, shoes, gloves, eyewear, pocket square, watch, ring. 400+ items at launch, 60 to 80 per season after.

| Item family | Perk examples (small) |
|---|---|
| Heavy wool overcoat | Cold resistance; -5% melee damage taken |
| Reinforced bespoke suit (tailor upgrade, $600) | Holds a light armor vest invisibly |
| Workwear | +30% blend-in in Pier Row and Ironworks |
| Evening wear | Entry to high-end clubs; +5% Silver Tongue checks |
| Driving gloves | No fingerprints on stolen cars (Notoriety +50% slower) |
| Soft-soled shoes | Footsteps -20% noise |
| Fedora / trilby / homburg / flat cap / pork-pie | Cosmetic; hat brim shadows the face (police recognition -10%) |

**Tailors:** alter fit (slim, classic, double-breasted), fabric (wool, flannel, sharkskin, silk), pattern (pinstripe, chalk stripe, herringbone, check), color, lining, and add hidden pockets (holster space: carry one extra gun concealed). Bespoke orders take one in-game day.

## Barbers

Three barbershops (Little Calabria, Neon Row, Eastgate). Haircuts: 24 period styles (side part, pompadour, slick back, crew cut, ducktail, flat-top, Caesar), 12 facial hair options, shave, hot towel (heals 10 health, $1), hair color, pomade shine. A new haircut lowers police recognition like an outfit change. The Little Calabria barbershop is also a racket and the setting of Mission 29.

## Other shops

| Shop | Sells |
|---|---|
| Gun shops (2 legal, 3 black market) | Weapons, ammo, cleaning kits; black market adds SMGs, silencers, dynamite |
| Pawnshops (fences) | Buys stolen goods; sells random rare items |
| Grocers, delis and diners | Food (health), cigarettes, coffee |
| Sporting goods (Marble Row) | Fishing rods, hunting rifles and licenses, boxing gear |
| Car dealers (3) | New cars; used car lots (2) |
| Record shop (Neon Row) | Records for the hub phonograph |
| Florists and jewelers | Gifts for Rosa and Vivian (relationship scenes) |
| Hardware store | Toolkits, lockpicks, crowbars, rope, jerry cans |

# Radio, Music and Audio

## Radio stations

Seven original stations play in every car, at the hub and from shop radios. All music is original or newly recorded public-domain compositions (licensing plan below).

| Call sign | Name | Format | DJ (fictional) | Songs at launch | Available |
|---|---|---|---|---|---|
| WVLV | **The Velvet** | Crooners and big-band ballads | "Sweet" Lou Marino | 20 | Act I |
| WBOP | **Bop Street** | Jazz, bebop, cool jazz | Cassius "Night Owl" Reed | 18 | Act I |
| WLTA | **Radio Tarantella** | Italian-American songs, mandolin, folk standards | Nonna Filomena (in Italian and English) | 16 | Act I |
| WJMP | **The Jump** | Jump blues and early R&B | Big Earl Washington | 18 | Act I |
| WHNK | **Honky Tonk Hour** | Western swing and country | Dusty Callahan | 14 | Act II |
| WRKT | **Rocket 88.5** | Rock and roll and rockabilly | Johnny Fury | 20 (+10 a season) | Act III (rock arrives in 1956) |
| WPVN | **Porto Vero News Radio** | News, weather, talk, crime reports, the hearings, satirical ads | Anchor Walter Breck | Talk only | Act I |

**Content per station:** music, DJ links (about 120 lines each), satirical period ads for fictional products (Duquesne cars, "Miracle Tonic", "Atomic Kitchen" appliances, cigarettes that "doctors prefer", the Bayline Expressway "Highway to Tomorrow"), and **reactive news**: WPVN reports the player's big crimes, heists, turf changes, story events and weather. Satire targets 1950s advertising, politics, the red scare and suburbia, punching up, never at any group.

## Music licensing plan

| Source | Use | Rules |
|---|---|---|
| **Commissioned originals** | About 110 songs at launch (most of the soundtrack) | Work-for-hire contracts with full buyout of composition and master rights, worldwide, all media, perpetual, including streaming and trailers. Budget $300 to $1,500 per track from indie composers and bands specializing in period styles; vocals recorded with period microphones and tape emulation |
| **Public-domain compositions, newly recorded** | Italian folk and Neapolitan standards, early jazz standards | Only compositions that are public domain worldwide: in the US, works published in 1930 or earlier (as of 2026), and for the EU and UK, composers who died more than 70 years ago. Always record new performances; never use old recordings (sound recordings have separate rights). Legal checks each title |
| **Royalty-free libraries** | Ambient underscore, menu music, ads | Only libraries whose license allows commercial games and streaming with no Content ID; keep the license PDFs in the repo's legal folder |
| **Score** | Mission and cinematic score (about 90 minutes) | Commissioned; strings, piano, clarinet, accordion, mandolin, upright bass |

**Streamer-safe:** none of our music is registered with Content ID systems, so streamers and video makers can use the game freely. A "streamer mode" toggle replaces any licensed track (if one is ever added) with commissioned music.

## Audio and SFX

| Area | Plan |
|---|---|
| Engine | Web Audio API with a custom mixer; audio runs on the main thread with an AudioWorklet for engine synthesis |
| Cars | Granular engine sound per car from recorded loops (RPM and load layers), gear shifts, tire squeal by surface, wind noise by speed, damage rattles, misfires, cough when low on fuel, engine fire crackle |
| Guns | Recorded and designed per weapon, with distance tails (near, mid, far, indoor and outdoor reverb), mechanical handling sounds, jams |
| World ambience | District beds (docks: gulls, horns, cranes; Garment Mile: sewing machines from windows; Neon Row: muffled music) plus time-of-day and weather layers (section 6.5) |
| Spatial | HRTF panning for headphones (option), occlusion by raycast to the listener, reverb zones for interiors, tunnels, under bridges |
| Voice | About 18,000 lines: 7,000 story, 4,000 side content, 7,000 ambient barks. Professional VO for the main cast (12 actors), union-friendly contracts; a separate consent and pay clause for any AI-assisted voice work (we do not clone voices without explicit written consent) |
| Mix | Dynamic ducking (dialogue over radio over music over SFX), loudness target -16 LUFS integrated on web, -23 LUFS option for TV |
| Budgets | Max 48 voices; 12 streaming at once; audio memory 64 MB (desktop), 32 MB (phone); Opus files in WebM, 96 kbps music, 64 kbps voice |

# Art Direction

## Direction: maximum browser realism

Silent Oath aims to look **as realistic as a browser game can**: physically based materials, scanned-style textures, cinematic lighting and a period film grade. The reference is the look of the best modern open-world period games, achieved with web-appropriate techniques. Where the browser cannot match a native AAA game (section 33), we choose the techniques that give the most realism per millisecond: baked lighting, smart LOD, instancing and post-processing.

| Area | Approach |
|---|---|
| **Renderer** | three.js **WebGPU renderer first** (node materials, compute shaders), automatic **WebGL 2 fallback** with the same materials compiled for WebGL |
| **Materials** | PBR metal-roughness everywhere; photogrammetry and scanned-style textures for brick, marble, asphalt, cobblestone, wood, cloth and rust; trim sheets and tiling detail maps to save memory; decals for grime, posters, puddles, cracks |
| **Texture sources** | CC0 libraries (Poly Haven, ambientCG) and our own scans (phone photogrammetry with RealityScan or Meshroom), plus purchased assets only under licenses that allow commercial games; every asset has a source and license line in the asset manifest |
| **Lighting** | Dynamic sun and sky (physically based atmosphere), image-based lighting from captured and procedural HDRIs, **baked global illumination lightmaps** for static city geometry and interiors, **light probes** for dynamic objects and characters, cascaded shadow maps (2 to 4 cascades), contact shadows on High+ |
| **Screen-space effects** | Screen-space ambient occlusion (GTAO), screen-space reflections, temporal anti-aliasing, motion blur (optional), depth of field in cutscenes and photo mode |
| **Atmosphere** | **Volumetric fog** for noir nights and harbor fog, light shafts, **wet-street reflections** with puddles, rain and snow systems (section 6.5) |
| **Characters** | Realistic proportions; hero characters (12) at 60,000 to 80,000 triangles at LOD0 with 4 LODs down to 3,000; generic NPCs at 15,000 to 25,000 built from a modular head, body and clothing kit (40 heads x 60 clothing sets x color variation); skin with subsurface approximation, hair cards with anisotropic shading |
| **Faces** | Facial rig on 52 ARKit-style blendshapes; performance capture with an iPhone TrueDepth (Live Link Face or similar) for story scenes; audio-driven lip-sync for side and ambient lines; eye saccades and blinks procedural |
| **Motion capture** | Affordable path: markerless video capture (for example Move AI, Rokoko Vision) plus a rented inertial suit (Rokoko Smartsuit class) for 2 to 3 shoot blocks; cleanup in Blender; a library of 1,500 clips by beta |
| **Vehicles** | Detailed 1950s models at 80,000 to 120,000 triangles LOD0 (hero cars), chrome with real reflections, full interiors for first person, **soft-body-style deformation** via vertex displacement by impact points plus detachable panels, broken glass, burnt and rusted damage materials |
| **Color and film grade** | A **1950s film grade**: daytime leans Technicolor (rich reds, teal skies, warm skin), night leans noir (deep blacks, cyan-green shadows, sodium orange highlights). Subtle film grain, halation on neon, gentle bloom, vignetting, slight chromatic aberration at edges (all toggleable) |
| **Architecture** | 19th-century brick tenements, Beaux-Arts marble civic buildings, Art Deco and Streamline Moderne fronts, steel mills, wooden piers; signs in period typefaces made for the game |

### Color script

| Story beat | Palette | Grade |
|---|---|---|
| Act I autumn homecoming | Amber, rust, soot grey, bakery warm interiors | Soft Technicolor |
| Act II rise | Spring greens, brass, neon reds at night | Bright, confident |
| Act III Lodge and summer | Saturated summer, then cold blue woods | Heat into shock |
| Act IV war | White snow, black coats, blood red accents | Desaturated noir |
| Act V hearings | Grey civic marble, TV-screen blue | Cold, flat |
| Act VI finale | Fire orange and dawn gold | Ending-specific |

### Quality tiers

The game benchmarks the device on first launch (a 10-second GPU test plus device memory and adapter info) and picks a tier; players can override. A dynamic resolution system holds the frame-rate target by scaling render resolution from 50 to 100%.

| Feature | Low (phones, old laptops) | Medium | High | Ultra (strong PCs) |
|---|---|---|---|---|
| API | WebGL 2 | WebGL 2 or WebGPU | WebGPU (WebGL 2 fallback) | WebGPU only |
| Target | 30 fps at 540 to 720p | 30 to 60 fps at 900p to 1080p | 60 fps at 1080p to 1440p | 60+ fps at 1440p to 4K |
| Textures | 512 to 1K, KTX2 compressed | 1K | 2K | 2K to 4K hero assets |
| Shadows | 1 cascade, 1024, sun only | 2 cascades, 2048 | 3 cascades, 2048 plus contact shadows | 4 cascades, 4096, soft shadows |
| GI | Baked lightmaps only | Baked plus probes | Baked plus probes plus SSAO | Baked plus probes plus GTAO plus SSR |
| Reflections | Cubemaps | Cubemaps plus planar puddles near camera | SSR half resolution | SSR full plus planar |
| Fog | Height fog | Low-resolution volumetric | Volumetric | Volumetric with light shafts |
| Draw distance | 400 m plus impostors | 700 m | 1,000 m | 1,400 m |
| NPC and traffic density | 40% | 70% | 100% | 120% |
| Post | FXAA, grade | TAA, grade, bloom | TAA, grade, bloom, grain, DOF in cutscenes | All, plus motion blur option |

# UI, HUD and the Period "Phone"

## Principles

There are no mobile phones in 1954, so the UI uses period objects as metaphors: **the newspaper** (quest log and news), **payphones** (calling contacts), **the notebook** (Renzo's map and notes), **the Ledger Book** (business screen), and a **radio dial**. The HUD is minimal and fades when not needed.

| HUD element | Design | Shows when |
|---|---|---|
| Health and armor | Thin arc around a pocket-watch face (bottom left) | Damaged or in combat |
| Heat | Police badges (1 to 5) top right with a flashing search radius | Wanted |
| Minimap | Folded street-map circle (bottom left); off option; compass strip option instead | Always (toggleable) |
| Money | Dirty / Clean split bar | On change |
| Weapon and ammo | Bottom right, line-art icon | Armed |
| Vehicle | Speedometer and **fuel needle** in a small chrome dial; damage-state icon | In vehicle (hidden in FP cockpit view, where the real gauges show) |
| Honor and Respect | Medallion and family colors flash on change | On change |
| Prompts | Context buttons per device | Near interactables |

## The newspaper (quest log)

The **Porto Vero Ledger** arrives every morning at the safehouse and is sold at newsstands. Its pages: front page (story missions and your crimes), city page (side jobs, Strangers), sports (races, boxing, horse odds), classifieds (businesses for sale, cars, bounties), weather box (section 6.5), and the society page (seasonal events). Selecting a story sets a waypoint.

## Payphones and contacts

Payphones (10 cents) are on most corners; safehouses and the hub have rotary phones. From any phone: call contacts (Fausto, Tavi, Rocco, Vivian, Pearl, the Bondsman, a lawyer), order a car delivery from your garage ($20), call a tow ($25 to $40), fix heat (section 10), start heists, and accept jobs. Contacts can call **you** only at a phone you are near: a phone rings in the street and an icon pulses; answer or ignore. The notebook stores messages ("Fausto called: come to the club after dark").

## Map

A full-screen period city map, hand-drawn style, with districts in family colors, fog-of-war that clears as you explore, landmarks, gas stations, garages, shops, and the player's notes. Waypoints and a GPS-style route line on the road (period-styled as chalk arrows on the minimap; optional).

## Menus

Pause menu styled as a dossier folder: Map, Newspaper, Ledger Book, Notebook, Wardrobe (at safehouses), Skills, Collection, Settings, Save, Account. Settings are reachable from the title screen in one tap.

# Accessibility

| Area | Options |
|---|---|
| Subtitles | On by default; size (4 steps), background opacity, speaker names and colors, sound captions ("[engine sputters]", "[sirens far away]") |
| Color | Colorblind presets (protanopia, deuteranopia, tritanopia) for HUD, map, family colors; heat badges use shape and number, not only color |
| Remapping | Every action on keyboard, gamepad and touch; hold or toggle for sprint, aim, crouch; one-handed presets |
| Difficulty | Story, Normal, Hard, Classic; separate sliders for enemy accuracy, damage taken, aim assist strength, chase speed, mini-game timing; a "skip mini-game" after 2 failures (lockpick, hotwire, boxing) |
| Motion sickness (FP and TP) | FOV slider (60 to 110), head-bob off, camera shake slider (0 to 100%), motion blur off, vignette while moving fast, permanent center dot, reduced camera lean in cars, a "comfort" FP vehicle view with a fixed horizon |
| Driving | Auto-brake assist, steering assist, auto-drive to waypoint (cinematic camera) |
| Systems | Fuel: Normal, Relaxed (2x range), Off; car damage: Normal, Tough (half), Off for disabling; Classic Mode traffic laws optional |
| Cognitive | Objective reminders, quest-log summaries "Previously on...", slower timers option (+50%) |
| Audio | Separate volume sliders, mono audio, visual cues for off-screen gunfire and sirens |
| Photosensitivity | Lightning flashes and muzzle flash brightness reduced option; no strobing UI |
| Text | UI scale 80 to 150%, dyslexia-friendly font option, high-contrast UI |
| Touch | Large-button layout, auto-fire option, drag-to-aim with lock-on |
