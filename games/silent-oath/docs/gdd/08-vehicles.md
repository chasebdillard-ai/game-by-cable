# Vehicles {.major}

## Design goals

Cars are the soul of the game. Every vehicle is an original 1946 to 1958-style design from an invented maker; shapes take the period's general language (fins, chrome, rounded fenders, whitewalls) but never copy a real model's grille, badge, silhouette or trade dress (section 25). Each car has a cockpit for first person with working gauges.

## Makers (all fictional)

| Maker | Origin and image | Range |
|---|---|---|
| **Albrecht Motor Co.** | Big Porto Vero maker; reliable family cars | Sedans, wagons, taxis, police cars |
| **Duquesne** | Luxury, chrome, long hoods | Limousines, luxury sedans, armored cars |
| **Halcyon** | Sporty, youth market | Coupes, convertibles, hot rods |
| **Vanterpool** | Cheap and cheerful | Compacts, used beaters, pickups |
| **Brennan Trucks** | Workhorse | Box trucks, flatbeds, tankers, buses |
| **Imperatore** | Italian import, rare | Sports cars, a gran turismo |
| **Corsair Cycles** | Motorcycles | Cruisers, police bikes, scooters (Vespetta-style, original) |
| **Stanhope** | British import | Roadster, saloon |

## Roster (launch: 32 vehicles; table shows 24)

| Vehicle | Maker | Class | Top speed (mph) | 0-60 (s) | Tank (gal) | Fuel use (gal per real hour at cruise) | Range (real min of driving) | Body health | Seats | Price |
|---|---|---|---|---|---|---|---|---|---|---|
| Vanterpool Pip | Vanterpool | Compact | 72 | 21 | 10 | 14 | 42 | 600 | 4 | $1,100 |
| Vanterpool Hauler | Vanterpool | Pickup | 74 | 19 | 16 | 22 | 44 | 900 | 3 | $1,400 |
| Albrecht Regent | Albrecht | Family sedan | 88 | 16 | 17 | 22 | 46 | 900 | 6 | $2,100 |
| Albrecht Regent Taxi | Albrecht | Taxi | 86 | 17 | 17 | 22 | 46 | 950 | 5 | Not sold |
| Albrecht Patrol | Albrecht | Police sedan | 102 | 12 | 18 | 26 | 42 | 1,100 | 5 | Not sold (steal) |
| Albrecht Country Wagon | Albrecht | Station wagon | 85 | 17 | 18 | 23 | 47 | 1,000 | 8 | $2,600 |
| Halcyon Comet | Halcyon | Sport coupe | 108 | 10.5 | 16 | 28 | 34 | 750 | 2 | $4,200 |
| Halcyon Starliner | Halcyon | Convertible | 104 | 11 | 17 | 27 | 38 | 700 | 4 | $4,800 |
| Halcyon Hot Rod "Deuce" | Halcyon | Hot rod | 118 | 7.5 | 12 | 34 | 21 | 550 | 2 | $6,500 (custom) |
| Duquesne Sovereign | Duquesne | Luxury sedan | 106 | 11.5 | 21 | 30 | 42 | 1,200 | 6 | $7,800 |
| Duquesne Monarch Limousine | Duquesne | Limousine | 96 | 14 | 24 | 32 | 45 | 1,400 | 8 | $12,000 |
| Duquesne Strongbox | Duquesne | Armored car | 70 | 26 | 30 | 40 | 45 | 3,500 | 4 | Heist only |
| Imperatore Vela GT | Imperatore | Gran turismo | 128 | 7.8 | 18 | 36 | 30 | 650 | 2 | $28,000 |
| Imperatore Strada | Imperatore | Sports roadster | 122 | 8.2 | 14 | 30 | 28 | 600 | 2 | $21,000 |
| Stanhope Roadster | Stanhope | Roadster | 101 | 11 | 11 | 20 | 33 | 550 | 2 | $3,900 |
| Brennan Box 2-Ton | Brennan | Box truck | 62 | 30 | 35 | 40 | 52 | 1,800 | 3 | $3,200 |
| Brennan Flatbed | Brennan | Flatbed / tow | 64 | 28 | 35 | 40 | 52 | 1,800 | 3 | $3,000 |
| Brennan Tanker | Brennan | Fuel tanker | 58 | 34 | 40 | 44 | 55 | 2,000 (explosive cargo) | 2 | Not sold |
| Brennan Coach | Brennan | City bus | 55 | 35 | 50 | 48 | 62 | 2,400 | 40 | Not sold |
| Porto Vero Tram | City | Streetcar | 35 | n/a | Electric | n/a | n/a | 3,000 | 60 | Hijackable on rails |
| Corsair Cruiser | Corsair | Motorcycle | 98 | 8 | 4.5 | 9 | 30 | 300 | 2 | $1,600 |
| Corsair Patrol | Corsair | Police bike | 100 | 8 | 4.5 | 9 | 30 | 320 | 1 | Not sold |
| Corsair Vespetta | Corsair | Scooter | 48 | 22 | 2 | 2.5 | 48 | 180 | 2 | $450 |
| Harbor launch / speedboat | Various | Boats (4 models) | 28 to 52 | n/a | 20 to 60 | 12 to 40 | 40 to 90 | 600 to 1,500 | 2 to 8 | $3,000 to $18,000 |

Each car has 3 to 6 paint palettes from its year, 2 trim levels, and a handling profile: weight, center of mass, drivetrain (all rear-wheel drive except trucks), suspension stiffness, tire grip, steering lock. Handling target: weighty and planted, with body roll; fun at the limit, not a simulator. A "Classic" handling option adds more body roll, longer braking and weaker drum brakes for purists.

## Damage model

Damage has two layers: **visual** (mesh deformation, panels, glass) and **mechanical** (components with health).

| Component | Health | Effect when damaged |
|---|---|---|
| Engine | 0 to 100 | Power loss, smoke, stalls, fire, death (below) |
| Tires (x4) | Intact / punctured / flat / rim | Pulls to one side; flat = -40% grip on that wheel; rim sparks |
| Fuel tank | Intact / leaking | Shot or crushed tank leaks 0.2 gal/s and leaves a trail; a spark can ignite it |
| Radiator | 0 to 100 | Overheating; steam; power drops when hot |
| Body panels | Per panel (doors, hood, trunk, fenders, bumpers) | Deformation, falling-off bumpers and doors, hood flaps up and blocks the view in FP |
| Glass | Windshield, side windows | Cracks, then shatters; bulletproof glass absorbs 6 to 12 hits |
| Lights | Head and tail lights | Broken lights at night reduce visibility and draw police attention |

### Damage states (engine health)

| State | Engine | Visual and audio cues | Driving effect |
|---|---|---|---|
| **Pristine** | 100 to 76 | Clean | Normal |
| **Dented** | 75 to 51 | Dents and scrapes; rattles | Slight steering pull; top speed -5% |
| **Damaged** | 50 to 26 | **White smoke** from the hood; misfire pops | Top speed -20%; acceleration -25% |
| **Critical** | 25 to 1 | **Black smoke**; knocking; warning light in FP cockpit | Top speed -50%; random stalls (restart 2 to 5 s); below 10, a 20% chance per big hit of **engine fire** |
| **On fire** | Burning | Flames from the hood | 8-second countdown to explosion unless the player bails out or uses a fire extinguisher ($20, 1 use) |
| **Disabled (wrecked)** | 0 | Steam, silence, hood up | **Won't start.** Call a tow from a payphone ($40, the car goes to your garage for repair), push it (slow), or abandon it (the car's heat stays) |

Damage scales with impact speed and angle: a 20 mph bump costs about 3 engine points on a sedan, a 50 mph head-on about 45, a gunshot to the engine block 4 to 8. Trucks and armored cars take a third as much. Heavier cars push lighter ones (mass-based).

**Repair:** full repair at Valli Motors, any of the 5 Pay-n-Fix garages, or gas stations with a repair bay ($40 to $600, 15 s); field repair with a toolkit ($25) restores the engine to 30/45/60% with the Wheelman skill; Tavi repairs free after his crew job.

## Fuel system

Cars run on gas, gas runs out, and the player stops at stations. The aim is rhythm (a stop every 30 to 50 minutes of driving, like the old full-service ritual), never a chore.

| Rule | Value |
|---|---|
| Tank size | 2 to 50 gallons by vehicle (table above) |
| Consumption | Per vehicle at cruise (gallons per real hour of driving); full throttle x1.6, idle x0.1, towing or heavy cargo x1.3, cold engine x1.15, stage 3 engine x1.25, Fuel Economy skill x0.9/0.8/0.7 |
| Typical range | 30 to 50 real minutes of mixed driving for most cars; hot rods and exotics 20 to 30 |
| Spawned cars | Parked and traffic cars spawn with 15 to 85% fuel; stolen cars show the gauge on entry |
| Gauge | Analog needle in cockpit and HUD; low-fuel warning at 15% (light plus a cough); reserve at 5% (sputters) |
| Running out | Engine sputters for 5 s, then dies; the car coasts. Options: jerry can, push the car (slow), call "Tow & Fuel" from a payphone ($25 plus fuel, arrives in 90 s), or take another car |
| Jerry cans | 2-gallon ($3) and 5-gallon ($6) cans, stored in the trunk (max 2), refillable at any pump |
| Leaks | A leaking tank (section 16.4) drains fast and can be ignited by gunfire |
| Hidden extras | Siphon fuel from a parked car (Larceny 1, 10 s, 2 gallons, a crime if seen) |
| In missions | Mission cars start full unless the mission is about fuel (Mission 2, 32, 41); timed missions never fail for fuel without a visible warning first |
| Easy option | Accessibility setting "Fuel: Relaxed" doubles range; "Off" removes fuel entirely (section 24) |

**Refueling:** pull up to a pump and honk or press Interact; an attendant fills the tank, checks the oil and cleans the windshield (a 6-second animation that can be skipped with a tip of $0.25 for a "fast fill"). Self-serve option at country stations. Payment comes from cash on hand. Fill-ups also refill the radiator and can buy tire chains, maps and jerry cans. Gas stations can be robbed (heat 2, $40 to $250) or bought as businesses (section 15).

### Gas stations

| # | Station (fictional brand) | Location | Price per gallon | Extras |
|---|---|---|---|---|
| 1 | Halo Gasoline | Little Calabria, Mulberry and 4th | $0.29 | Repair bay (Valli Motors next door) |
| 2 | Redwing Oil | Pier Row, Harbor Road | $0.27 | Diesel for trucks and boats; marine pump |
| 3 | Trident Petroleum | Garment Mile, Loom Street | $0.30 | Car wash |
| 4 | Halo Gasoline | Marble Row, Civic Circle | $0.34 | Premium fuel (+5% power, $0.38) |
| 5 | Bluebird Service | Bayside Heights, Crest Drive | $0.36 | Detailing, luxury tires |
| 6 | Redwing Oil | Ironworks, Foundry Road | $0.25 | Cheapest; truck stop with diner |
| 7 | Trident Petroleum | Eastgate, Gasworks Ave | $0.28 | Racing fuel for drag strip ($0.45) |
| 8 | Bluebird Service | Marigold Flats, Pellham Road | $0.31 | Big lot; motel next door |
| 9 | Lakeview Pumps (independent) | Lake Marigold road | $0.38 | Only station upstate; self-serve; jerry cans |

Prices vary by district plus or minus 10% with live events ("gas war" week: -30% at Redwing). Owning a station sets its price.

## Chop shops

| Chop shop | District | Owner | Specialty |
|---|---|---|---|
| Southfield chop shop | Ironworks | Tavi Russo | Story shop; all services |
| Corvo's Garage | Eastgate | Rocco Corvo | Performance tuning, racing parts, cheaper engines |
| Pier 4 Body & Paint | Pier Row | Kilbride front (hostile until Respect 0) | Fast resprays, cheap plates |
| Marigold Motor Works | Marigold Flats | Ferrante front (post-story: yours) | Luxury cars, export orders by ship |

**Services:**

1. **Steal to order:** the daily **Wishlist** has 6 cars with a condition target (e.g., "Duquesne Sovereign, black, 80%+ body"). Pays 120 to 200% of street value. Rare requests (Imperatore Vela GT) pay $15,000.
2. **Strip for parts:** dismantle a stolen car in a 20-second animation for a parts haul (engines, tires, chrome, radios) sold or used as a discount on your own upgrades.
3. **Sell whole:** 30 to 60% of value depending on condition and heat; police cars can't be sold.
4. **Re-VIN and plates:** make a stolen car legally yours ($300 plus new plates); it can then be stored in your garages.
5. **Customize** (next section).

## Customization

| Category | Options | Price |
|---|---|---|
| Paint | 60 period colors, two-tone, metallics, pinstripes, flames (hot rods), matte primer | $100 to $1,200 |
| Wheels and tires | Whitewalls (thin, wide), racing slicks, chrome or painted hubcaps, puncture-resistant run-flats | $40 to $900 |
| Engine | Stage 1 / 2 / 3 (+8 / +18 / +30% power; stage 3 uses more fuel) | $400 / $1,200 / $3,500 |
| Brakes and suspension | Heavy-duty drums, lowered, stiffened, raised (trucks) | $200 to $1,500 |
| Fuel tank | Long-range tank (+40% capacity) | $600 |
| Armor plating | Level 1 / 2 / 3 (body damage -25 / -45 / -65%; weight +6 / +12 / +20%, top speed -3 / -7 / -12%) | $1,500 / $4,000 / $9,000 |
| Bulletproof glass | Stops 6 to 12 rounds per pane | $6,000 |
| Reinforced bumpers | Ram damage +40%, own damage -30% on frontal hits | $800 |
| Plates | New plates clear the car's heat and description | $150 |
| Hidden compartment | Holds contraband; police searches find it only 10% of the time | $1,000 |
| Interior and extras | Seat covers, dash radio upgrade (all stations), horn tunes, fuzzy dice, spotlight | $20 to $400 |

## Garages and storage

| Garage | Capacity | Notes |
|---|---|---|
| Valli Motors | 4 | Free; repair bay |
| Safehouse garages | 1 to 4 each | With property |
| Bayside mansion | 10 | Display hall |
| Rented lock-up garages (x8 around the city) | 1 each | $50 a week; quick access |
| Impound (police) | n/a | Cars left with heat get impounded; retrieve for $150 or steal back |

Stored cars keep fuel, damage and mods. Lost cars (destroyed or sunk) return to their home garage for an insurance fee of 10% of value (Albrecht Mutual insurance, $200 a month covers all cars).
