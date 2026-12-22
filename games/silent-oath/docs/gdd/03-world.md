# World and Map Design

## The city of Porto Vero

Porto Vero sits on a deep bay on the Atlantic coast, a fictional city of about 900,000 people in a fictional state. It was founded in the 1830s as a quarry port; Italian stonecutters arrived in the 1880s, and their marble faces the city's banks, churches and courthouses. A river, the **Vessa**, splits the old city from the industrial south. The **Iron Bridge** (a bascule drawbridge) and the **Causeway** cross the water to Marigold Flats and the airfield.

| Measure | Value |
|---|---|
| Playable area | 3.6 km x 2.8 km of city (about 10 km^2) plus a 6 km countryside loop to Lake Marigold |
| Streaming grid | 256 m x 256 m cells: 14 x 11 city cells plus 18 countryside cells |
| Road network | About 72 km of drivable road, 9 km of tram line, 2 bridges, 1 causeway, 1 tunnel |
| Enterable interiors | 140 at launch (shops, bars, safehouses, mission spaces), 60 more in the first year |
| Pedestrian density | 40 to 120 visible at once (desktop), 15 to 40 (phone) |
| Traffic density | 30 to 70 moving cars (desktop), 12 to 25 (phone) |

## Districts

| # | District | Character | Controlled by (start) | Landmarks | Signature activity | Danger |
|---|---|---|---|---|---|---|
| 1 | **Little Calabria** | Tight brick streets, bakeries, fire escapes, laundry lines, the saint's-day feast | Brancati (soft) | Santa Lucella church, Forno Valli bakery, Valli Motors | Story home; racket collections | Low |
| 2 | **Pier Row** | Docks, union hall, cargo cranes, fish market, fog | Brancati; Kilbride in the harbor flats | Pier 9, the Social Club, the fish market, Brancati marina | Dock heists, smuggling, boat races | Medium |
| 3 | **Garment Mile** | Lofts, sewing shops, delivery trucks, union banners | Sabatelli | Union Hall Local 51, the Textile Exchange | Numbers banks, truck hijacks | Medium |
| 4 | **Marble Row** | Downtown: marble towers, City Hall, banks, trams, neon at dusk | Neutral; Westside Mercantile | Civic Hall, Westside Mercantile Tower, Porto Vero Ledger building, Union Terminal | Bank jobs, burglary, the hearings | High police presence |
| 5 | **Neon Row** | Theaters, nightclubs, hotels, backroom casinos | Brancati and Ferrante split | Club Alabaster, the Orpheum, Hotel Regina | Gambling, nightclub business, boxing | Medium |
| 6 | **Bayside Heights** | Hill mansions, tree-lined drives, country club | Westside Mercantile | Whitcombe estate, Bayside Pavilion, Bayside Country Club | Burglary, luxury car theft | High police presence |
| 7 | **Ironworks** | Steel mills, rail yards, smoke, freight lines | Ferrante | Southfield rail yard, Vessa Steel, the chop shop | Chop shop, rail heists, fight clubs | High |
| 8 | **Eastgate** | Working-class row houses, diners, drag strip, gasworks | Corvo Crew | Eastgate drag strip, Dot's Diner, the gasworks flare | Street racing, car theft | Medium |
| 9 | **Lanternland and Seagull Pier** | Boardwalk, amusement park, arcades, beach | Neutral (Kilbride skims) | Ferris wheel, the Comet roller coaster, shooting gallery | Mini-games, pickpocketing, summer events | Low |
| 10 | **Marigold Flats** | New suburbs, tract homes, the racecourse, airfield | Ferrante (Act I to IV) | Marigold Park Racecourse, Pellham Field, Ferrante estate | Horse betting, air cargo heists, races | Medium |
| 11 | **Grayrock Island** (unlocks Act V) | Prison island in the bay | State | Grayrock Penitentiary, ferry dock | Prison-break story; post-story bounty jobs | Very high |
| 12 | **Lake Marigold** (countryside) | Farms, woods, lodges, one gas station | None | Lake Marigold Lodge, Marigold Covered Bridge | Country races, moonshine runs, hunting-free nature drives | Low |

## Landmarks (top 20)

| Landmark | District | Use |
|---|---|---|
| Santa Lucella church | Little Calabria | Story hub; sanctuary to lose heat; confessional dialogue |
| Forno Valli bakery | Little Calabria | Rosa's base; first business |
| Valli Motors | Little Calabria | Player home base, garage, save point |
| The Social Club (Circolo Aurora) | Pier Row | Fausto's hangout; Brancati mission hub |
| Pier 9 | Pier Row | Story; smuggling activities |
| The Iron Bridge | Pier Row / Ironworks | Bascule bridge that rises on a schedule; jumps |
| Club Alabaster | Neon Row | Teddy's club; hangout; nightclub business |
| The Orpheum Theater | Neon Row | Cinema showing original newsreels and cartoons (in-game TV) |
| Westside Mercantile Tower | Marble Row | Act VI assault; 22 floors |
| Civic Hall | Marble Row | Crime Commission hearings |
| Union Terminal | Marble Row | Train station; fast travel; Ghost ending |
| Porto Vero Ledger building | Marble Row | Vivian's office; newspaper presses |
| Iron Saint Gym | Ironworks | Boxing circuit |
| Southfield rail yard | Ironworks | Rail heists, chop shop next door |
| Eastgate drag strip | Eastgate | Drag racing |
| Lanternland | Seagull Pier | Amusement park, Ferris wheel, roller coaster |
| Marigold Park Racecourse | Marigold Flats | Horse betting, fictional race meets |
| Pellham Field | Marigold Flats | Air cargo, the runway finale |
| Grayrock Penitentiary | Grayrock Island | Prison story, post-story jobs |
| Vero Stoneworks | Ironworks waterfront | Marble yard; final duel |

## Interiors

Interiors are separate streamed scenes loaded through doors (a short fade in third person, a door-open animation in first person) so the exterior budget stays small. Key mission interiors are hand-built; everyday interiors are assembled from a kit.

| Interior type | Count at launch | Built from |
|---|---|---|
| Story and mission spaces | 45 | Hand-built |
| Shops (clothing, barber, tailor, guns, pawn, grocery, diner) | 40 | Kit plus unique dressing |
| Bars, clubs and restaurants | 20 | Kit plus unique dressing |
| Safehouses and properties | 18 | Upgradeable kit |
| Burglary homes | 12 layouts, 36 dressings | Kit with random loot |
| Garages and gas stations | 5 | Kit |

## Weather, seasons and the day/night cycle

Weather is a full simulation layer, not a skybox swap. It drives visuals, audio, handling, NPC behavior, police and missions, and every state is authored for both first-person and third-person views.

### Day/night cycle

- **Day length:** 48 real minutes per in-game day (2 real minutes = 1 in-game hour). Sleeping at a safehouse skips to 07:00, 13:00 or 20:00.
- **Sun and moon:** a physically based sky (atmospheric scattering) with the sun's path computed for Porto Vero's latitude (about 41 degrees N) and the in-game date, so winter days are short (sunset 16:40) and summer days long (sunset 20:30). Moon phases follow a 29.5-day cycle; a full moon lifts night exposure by 0.5 stops.
- **Key times:** dawn (blue hour, milk and bread trucks, steam from manholes), morning rush, midday, **golden hour** (the hour before sunset: long shadows, warm grade, marble facades glow), dusk (neon and street lamps switch on in waves district by district), night (sodium and incandescent pools of light, noir fog), late night (bars close at 02:00, streets empty).
- **Schedules:** shops open 08:00 to 19:00; bars to 02:00; trams 05:00 to 01:00; police shift change at 07:00 and 19:00 (response 20% slower for one in-game hour).

### Seasons

In the story, the season follows the act (autumn 1954 to 1958). After the story, the in-game calendar runs alongside the live season: 12 real weeks = one in-game season.

| Season | Look | Systems |
|---|---|---|
| Spring | Fresh green trees, blossoms in Bayside, frequent showers, puddles | Rain most likely; snowmelt leaves wet streets for the first week |
| Summer | Hard light, heat haze over asphalt, open windows, crowds at Lanternland, fire hydrants opened in Eastgate | Heatwaves (event), thunderstorms, golden-hour sunsets; engines overheat faster |
| Autumn | Trees turn amber and red, then drop; leaf piles gather in gutters and blow across streets; long golden hours | Fog and drizzle; leaves on the road cut grip 5% when wet |
| Winter | Bare trees, snow on roofs, icicles, slush, breath vapor, steaming manholes, holiday lights in December | Snow accumulation and melt, black ice, blizzards, cold starts, tire chains |

**Snow accumulation and melt.** Snow depth is tracked per streaming cell (0 to 30 cm). Snow builds at 1 cm per in-game hour in light snow, 3 cm in heavy, 5 cm in a blizzard. Plowed main roads clear 6 in-game hours after snowfall ends (plow trucks are real traffic); side streets keep snow and slush longer. Melt runs at 0.5 cm/hour above 0 deg C and faster in sun, leaving slush, then wet streets, then puddles. Footprints and tire tracks persist in snow for 10 minutes (High and Ultra) or 2 minutes (Low and Medium).

**Autumn leaves.** Tree foliage color moves through four stages over the season (green, amber, red, bare). Fallen leaves are a GPU particle and decal system: they pile in gutters and corners, scatter when cars drive through, and blow in wind.

### Weather states

| State | Visuals | Audio | Handling and grip | Visibility | NPC behavior | Police and gameplay |
|---|---|---|---|---|---|---|
| **Sunny / clear** | Crisp shadows, saturated Technicolor grade, sun glints on chrome | Birds, open windows, radios from apartments, children's distant voices | Normal | Full (1,200 m draw) | Busiest streets; people sit on stoops and at café tables | Normal patrols; stealth hardest by day |
| **Golden hour** (time window) | Low warm sun, long shadows, lens flare, glowing marble | Evening ambience, church bells at 18:00 | Normal; sun glare when driving west (-15% spot range ahead) | Full | Commuters head home | Photo-mode favorite; some missions schedule for it |
| **Overcast** | Soft shadows, flatter, cooler grade | Muffled city, gulls | Normal | Full | Normal | Normal |
| **Heat haze** (summer, 30 deg C+) | Shimmer distortion over asphalt and above engines, bleached highlights | Cicadas, fans, ice-cream truck | Tires overheat in long races (-5% grip after 3 min hard driving) | Slight distortion beyond 200 m | Fewer people at midday; crowds at hydrants, beach and shade | Engine temperature rises 30% faster; overheating cars steam and lose power |
| **Mist** | Low ground mist at dawn in parks and over the Vessa | Dripping, foghorns far off | Normal | 600 m | Normal | Stealth +10% in parks |
| **Harbor fog** | Volumetric fog, halos around lamps, silhouettes, fog banks rolling off the bay | Foghorns, ship bells, muffled traffic | Normal; drivers slow down 20% | 80 to 200 m | Pedestrians walk closer to buildings | Police spotting range -30%; smuggling and dock missions favor fog |
| **Drizzle** (often after storms) | Fine streaks, dark damp surfaces, small puddles, wipers on intermittent | Light patter, tires hiss | -10% grip | 900 m | First umbrellas open; some people hurry | Stealth noise masked 5% |
| **Light rain** | Visible streaks, wet shader on all surfaces, puddles begin to form, rain on windshields with working wipers | Steady rain on awnings, cars and hats | -15% grip; braking distance +15% | 800 m | 50% umbrellas; people walk faster | Noise masked 10%; witnesses report 10% slower |
| **Heavy rain** | Dense streaks, ripples in puddles, splashes from feet and tires, gutters running, water sheeting off roofs | Loud rain, gurgling drains, thunder possible | -25% grip; aquaplaning above 55 mph through deep puddles | 400 m | Pedestrians shelter under awnings, doorways and the tram stops; street vendors pack up | Noise masked 20%; foot patrols fewer, car patrols the same |
| **Downpour** | Near-solid rain curtains, flooded gutters, spray clouds behind cars, rain bouncing off surfaces | Roar of rain, overflowing drains | -35% grip; aquaplaning above 45 mph; stalled engines in flooded underpasses | 150 m | Streets almost empty | Police response 25% slower; stealth noise masked 30% |
| **Thunderstorm** | Heavy rain plus lightning (sheet and forked), lightning flash lighting the whole scene, strong wind | Thunder delayed by distance (speed of sound), wind howl, rattling signs | As heavy rain plus wind push on cars (side force up to 8% on bridges and the causeway) | 300 m; flashes reveal | Shelter; lights flicker; power can fail in one district | Lightning strikes trees, poles and tall metal: a strike within 30 m knocks the player down (10% chance in open ground, never in missions unless scripted); blackouts disable alarms for 2 in-game hours (burglary bonus) |
| **High winds** (with storms or alone) | Trees sway and bend, flags whip, newspapers, leaves, hats and trash fly, rough water with whitecaps and spray in the harbor | Gusts, creaking signs, waves slapping piers | Wind push on cars and boats; boats pitch and roll | Debris occludes briefly | Pedestrians hold hats, lean into wind | Thrown weapons drift; boat missions harder; sniping gets wind drift on Hard |
| **Light snow** | Slow flakes, dusting on roofs and cars, breath vapor | Hushed city, snow crunch underfoot | -20% grip on snow, -40% on ice | 700 m | Coats, scarves, gloves; children's snowball fights (non-interactive) | Footprints visible to police and guards |
| **Heavy snow** | Thick flakes, accumulation on everything, snow on hats and shoulders, wipers struggle | Muffled sound, plows scraping | -35% grip without chains; deep snow slows cars 20% | 300 m | Fewer pedestrians; shoveling, cars stuck | Police response 20% slower; tire tracks lead to you |
| **Blizzard** | Horizontal snow, whiteout gusts, drifts, frost on the camera edge in FP | Roaring wind | -45% grip without chains; drifts can stop cars | 40 to 120 m (whiteout gusts drop to 20 m) | Streets empty; shops close early | Police can't use roadblocks; spotter plane grounded; missions Ferrante's Fall and Hunker Down use it |
| **Black ice** (after freezing rain or melt-freeze nights) | Glossy patches on roads and bridges | Tires squeal less, slide sounds | -60% grip on patches | Full | People slip (animation) | Bridges and the causeway first |

### Surface and effect details

- **Wet shader:** surfaces darken and gain roughness-mapped wetness by material (asphalt darkens fast, marble glazes, cloth soaks). Wetness ramps up over 2 in-game minutes and dries over 30 to 90 in-game minutes depending on sun and wind.
- **Puddles:** a puddle mask per material (height-map driven) fills with rain intensity and dries in sun; puddles have screen-space or planar reflections (by tier), ripples from rain, and splashes from feet and tires. Driving through deep puddles throws spray and briefly blurs the windshield in FP.
- **Rain on glass:** windshield droplets and streaks with working wipers (two speeds), fogged windows in cold that clear with the defroster.
- **Splashes and particles:** GPU particles for rain, snow, leaves and debris; budgets per tier below.
- **Snow shader:** snow accumulates on upward-facing surfaces by world normal and per-cell depth; deformable snow on roads and sidewalks (High and Ultra) records tire tracks and footprints into a render target that fades with new snowfall.
- **Breath vapor:** below 5 deg C every character breathes small vapor puffs (heavier when sprinting); engines and exhausts steam on cold starts; manholes steam.
- **Characters:** hats, coats and hair get wet (wet shader on clothing), coats and scarves switch on automatically in cold weather unless the player locks an outfit; snow settles on shoulders and hats.

### Vehicles in weather

| Condition | Effect |
|---|---|
| Wet roads | Grip multipliers above; longer braking; aquaplaning in deep puddles at speed |
| Snow | Grip loss; **tire chains** ($15 at any gas station, equip in 5 s) cut the loss by 70% but cap speed at 35 mph |
| Cold start (below -5 deg C) | 1 to 3 cranking attempts; choke animation; engine misfires for 30 seconds; fuel use +15% until warm |
| Heat | Engine temperature gauge rises; overheating steams, then limits power; refill the radiator at gas stations ($0.25) |
| Flooding | Water deeper than 40 cm stalls engines (restart after 10 s once out) |
| Wind | Side force on high-sided trucks and on bridges; boats roll |

### Weather and missions

Story missions lock weather where the drama needs it (rain for Rain Check, fog for A Rat on Pier 9, blizzard for Ferrante's Fall). Open-world jobs and many story missions have **weather variants**: heists get "storm cover" (alarms fail in blackouts, -20% heat), races have wet and snow versions with separate leaderboards, smuggling runs pay +25% in fog, and bounty targets stay indoors in downpours (find them in bars).

### Transition model

Weather is a Markov chain evaluated every 30 in-game minutes per city (one weather for the whole map, with local overrides: fog over water, mist in parks, snow upstate starting earlier). Each state has a minimum duration (1 to 3 in-game hours) and allowed next states; storms build through overcast, then drizzle, then heavy rain, then thunderstorm, and decay through drizzle (the "after-storm drizzle"). Visual transitions blend over 3 to 6 real minutes (clouds, light, wetness, particle rate); puddles and snow change over in-game hours, not seconds. A server-seeded daily weather plan (from KV live config) keeps all players on the same weather on the same real day for live events, with a local fallback when offline.

### Weather probability by season (share of in-game hours)

| State | Spring | Summer | Autumn | Winter |
|---|---|---|---|---|
| Sunny / clear | 30% | 42% | 28% | 22% |
| Overcast | 18% | 10% | 20% | 22% |
| Mist and harbor fog | 8% | 4% | 12% | 6% |
| Drizzle | 10% | 5% | 12% | 4% |
| Light rain | 14% | 8% | 12% | 4% |
| Heavy rain and downpour | 10% | 8% | 8% | 2% |
| Thunderstorm (with high winds) | 6% | 10% | 4% | 0% |
| Heat haze (hot clear days) | 0% | 10% | 0% | 0% |
| High winds (dry) | 4% | 3% | 4% | 4% |
| Light snow | 0% | 0% | 0% (late Nov 1%) | 20% |
| Heavy snow | 0% | 0% | 0% | 12% |
| Blizzard | 0% | 0% | 0% | 4% |
| **Total** | 100% | 100% | 100% | 100% |

Golden hour and black ice are time and temperature windows rather than states: golden hour happens every clear or partly cloudy evening; black ice forms on freezing nights after rain or melt.

### Forecasts in the world

- **Newspaper:** every morning edition of the *Porto Vero Ledger* has a weather box ("Fog on the bay by evening; snow likely Thursday") that is accurate 85% of the time.
- **Radio:** news station WPVN reads a forecast at the top of every in-game hour; DJs on other stations mention storms ("better get those chains on, folks").
- **Barometer** at safehouses and the hub shows rising or falling pressure (a 3 in-game-hour lead on storms).
- Players can plan heists and races around the forecast.

### Weather performance budgets per quality tier

| Item | Low | Medium | High | Ultra |
|---|---|---|---|---|
| Rain/snow particles on screen | 3,000 | 8,000 | 20,000 | 50,000 (GPU compute, WebGPU) |
| Leaves and debris particles | 200 | 800 | 2,000 | 5,000 |
| Puddle reflections | None (darkened puddle tint) | Cubemap | Screen-space reflections at half resolution | SSR full resolution plus planar for large puddles |
| Volumetric fog | Height fog only | Froxel fog 64 x 36 x 32 | 128 x 72 x 64 | 160 x 90 x 128 with light shafts |
| Snow accumulation | Shader dusting by normal | Plus per-cell depth | Plus deformable tracks (512 render target) | Tracks at 2048 with displacement |
| Rain on glass | Static texture | Animated | Animated with wiper occlusion | Per-drop simulation |
| Lightning | Flash only | Flash plus bolt mesh | Plus shadowed flash | Plus volumetric illumination |
| Wind on vegetation | Off (static trees) | Vertex sway | Vertex sway plus debris | Full hierarchy sway plus flags cloth |
| GPU time budget for weather | 1.0 ms | 1.5 ms | 2.5 ms | 3.5 ms |

## 1950s period detail

The game is set in an invented city, but the period is real. Rules for period detail:

- **Technology:** no mobile phones, no pagers, no TV remote controls in homes. Payphones (10 cents), police call boxes, telegrams, rotary phones in safehouses, newspapers, radio, early TV in shop windows and bars. Cars have AM radios, no seat belts, manual chokes on older models.
- **Money:** a coffee is 10 cents, a hamburger 25 cents, a gallon of gas about 29 cents, a good suit $65 to $150. Game prices for big items are scaled up for play (section 14), but everyday prices stay period-true for flavor.
- **Look:** chrome, fins (getting bigger each year from 1955), whitewall tires, hats on almost every man outdoors, gloves, stockings, neon signs, Art Deco and Moderne fronts beside 19th-century brick.
- **Events of the decade**, fictionalized: televised crime hearings, the arrival of rock and roll (1956 in game), suburbs and highways, union battles, the first container ship (1956), a mob sit-down raided by police.
- **Representation:** Porto Vero is diverse as real 1950s port cities were: Italian, Irish, Black, Puerto Rican, Jewish, Polish and Chinese neighborhoods and businesses. Period prejudice can exist in the story where it matters; the game never endorses it, never uses slurs, and never makes any group the butt of the joke.
