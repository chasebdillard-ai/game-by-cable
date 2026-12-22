# Camera

Both views are first-class. The toggle is instant (a 0.25-second blend), works on foot, in cover, in vehicles and in most cutscene-free mission beats, and remembers a separate preference for on-foot and in-vehicle play.

| Mode | On foot | In vehicle | Default FOV | Notes |
|---|---|---|---|---|
| **First person (FP)** | Eye camera on the head bone with stabilised head motion; full body visible (look down to see feet and hands) | Cockpit view with working gauges (speedometer, fuel needle, temperature) and mirrors on High and Ultra | 75 deg (slider 60 to 110) | Iron-sight aiming; hands animate lockpicks, hotwiring and pickpocketing |
| **Third person (TP)** | Over the right shoulder (swap shoulder with one key); spring-arm camera with collision | Chase near, chase far, and hood/bumper views | 65 deg (slider 55 to 95) | Aiming pulls in to a tighter shoulder view |
| **Cinematic** (optional) | n/a | Movie-style cuts in long drives (one button, like a passenger's view) | Varies | Off by default; auto-drive to a waypoint in Classic Mode is allowed |

Rules:

- **Toggle:** V (keyboard), R3 click (gamepad), camera button (touch). Hold the toggle for the camera menu (shoulder swap, distance, FOV).
- **Missions** may suggest a view (for example FP inside the Lodge) but never force it outside a scripted cutscene.
- **Comfort:** FP has head-bob off by default on phones, optional on PC; a center dot appears automatically when the player turns quickly (section 24).
- **Collision:** the TP camera never clips through walls; in tight interiors it shortens to 1.2 m and raises 10 cm. If it cannot fit, it switches to FP and back when space allows.
- **Vehicles:** FP cockpit has head-look with the right stick or mouse while driving; it recenters after 1.5 seconds. TP chase camera leans into turns 4 degrees and pulls back 10% at speed.
- **Photo mode:** pause, free camera within 10 m, period filters (Kodachrome, newsprint, noir), share as a "postcard" link that opens the game at that spot (section 36).

# Controls

All bindings are remappable on every device (section 24). Prompts change automatically to the device last used. Mouse and touch never get aim-lock; gamepad and touch get optional aim assist.

## Keyboard and mouse

| Action | On foot | In vehicle |
|---|---|---|
| Move / steer | W A S D | W throttle, S brake/reverse, A D steer |
| Look / aim | Mouse | Mouse look (FP head-look, TP orbit) |
| Sprint / handbrake | Shift (hold) | Space |
| Jump, vault, climb | Space | n/a |
| Crouch / stealth | C (toggle) or Ctrl (hold) | n/a |
| Enter or exit vehicle | F (hold F to carjack forcefully) | F |
| Interact (talk, pick up, buy, lockpick) | E | E (pump gas, pay attendant) |
| Aim / fire | Right mouse / left mouse | Right mouse / left mouse (drive-by with handguns and SMGs) |
| Reload | R | R |
| Take cover | Q | n/a |
| Melee / block | Left mouse (unarmed) / right mouse | n/a |
| Weapon wheel | Tab (hold) or 1 to 6 | Tab |
| Camera FP/TP | V | V |
| Swap shoulder | X | n/a |
| Horn / headlights | n/a | H / L |
| Radio station | n/a | . (next) and , (previous) |
| Look behind | n/a | Middle mouse |
| Map / newspaper | M / N | M / N |
| Pause | Esc | Esc |
| Photo mode | P | P |

## Gamepad (standard mapping, Xbox labels)

| Action | On foot | In vehicle |
|---|---|---|
| Move / look | Left stick / right stick | Left stick steer / right stick look |
| Throttle / brake | n/a | RT / LT |
| Aim / fire | LT / RT | LT aim, RT fire (drive-by) |
| Sprint | A (tap) | A handbrake |
| Jump, vault | X | n/a |
| Crouch | L3 | Horn |
| Enter or exit, carjack | Y (hold) | Y |
| Interact | B | B |
| Cover | RB | n/a |
| Weapon wheel | LB (hold) | LB |
| Reload | B (tap while armed) | X |
| Camera FP/TP | R3 click (hold for menu) | R3 click |
| Radio | D-pad left/right | D-pad left/right |
| Map / newspaper | Back / D-pad down | Back |

Haptics: rumble on gunshots, impacts and engine misfires where the browser supports the Gamepad haptics API; off with one toggle.

## Touch (phones and tablets)

| Zone | Control |
|---|---|
| Left third | Floating virtual stick (move or steer); push to the edge to sprint |
| Right two thirds | Drag to look; double-tap to toggle aim |
| Right cluster | Fire (large), Jump/Vault, Crouch, Reload, context button (Enter, Interact, Pump gas) |
| Top right | Camera FP/TP, map, pause |
| Vehicle layout | Steer by stick or tilt (option), pedals as two large buttons on the right, handbrake, horn, radio swipe on the dashboard |

Touch aim: auto-aim locks to the nearest threat in a 12-degree cone; tap a different enemy to switch; a "precision" toggle turns the lock off. Melee is tap to hit, hold to block, swipe to dodge. Layouts are editable (drag, resize 70 to 140%, opacity). Minimum touch target 44 x 44 points. Gyro aiming is optional on phones with motion sensor permission.

## Aiming model per input

| Input | Aim assist | Recoil | Notes |
|---|---|---|---|
| Mouse | None | Full | Raw mouse input; sensitivity in cm/360 |
| Gamepad | Slowdown near targets (35%), light magnetism (Normal), snap-to-target on aim (Easy only) | 70% | Response curve options: linear, exponential, dynamic |
| Touch | Lock-on cone, tap-to-switch | 50% | Precision mode for players who want it |

## TV remote limited mode (note)

Cable already reaches TVs, but most TV browsers cannot run a 3D open world. TV support is therefore a **limited mode**, not a launch platform:

- **Where:** only Chromium-based TV browsers that pass a WebGL 2 and memory check at start (recent Google TV and Fire TV devices). Older Samsung Tizen, LG webOS and Roku cannot run the game; the Cable TV apps show a QR code that opens the game on a phone or PC instead.
- **What:** with a Bluetooth gamepad paired to the TV, the full game runs at the Low tier and 30 fps. With only a 5-way remote (arrows, OK, Back), the game offers a **Remote Mode**: cards, dice, pool, horse betting, the radio stations, photo-mode postcards from other players, and story "Cinema" chapters (cutscenes and drives with auto-steer, story choices on OK). No free-aim combat on a remote.
- **Why:** a remote has no analog input; a half-working shooter on a remote would hurt the brand.

# Movement, Animation and Combat

## Movement

| Move | Speed | Notes |
|---|---|---|
| Walk | 1.4 m/s | Default indoors; hold Alt (KBM) for a stroll in Classic Mode |
| Jog | 3.6 m/s | Default outdoors |
| Sprint | 6.2 m/s | Uses stamina (100 points; -12/s, regenerates +20/s after 1 s) |
| Crouch walk | 1.2 m/s | Stealth; quieter by 60% |
| Vault | Obstacles 0.5 to 1.1 m | Context automatic at speed |
| Climb | Ledges up to 2.1 m; fire-escape ladders | Rooftops are a traversal layer in Little Calabria and Garment Mile |
| Swim | 1.5 m/s | Can't use weapons; cold water drains health in winter |
| Fall damage | Over 4 m; lethal over 12 m | Awnings and canvas break falls |

**Animation and weight.** Movement favors grounded weight over arcade snappiness: starts take 0.2 s to accelerate, turns at speed plant the foot, stops slide one step. Every interaction is animated in both views: Renzo tips his hat, pays the gas attendant, lights a cigarette, opens doors with his hand. A "Responsive" option shortens starts and stops by 40% for players who prefer it. Motion-matching style locomotion is a stretch goal; the baseline is a blend-tree controller with 60 core clips per character rig, retargeted through one shared skeleton.

## Melee

Boxing-based, built on Renzo's army boxing: jab (fast, 8 damage), cross (slow, 18), hook (24, staggers), body shot (drains enemy stamina), block (reduces damage 70%), dodge (0.3 s window), grapple (throws, slams into walls and car doors), and finishers when the enemy's stamina is empty. Improvised weapons: bottles, chairs, pool cues, wrenches, crowbars. Bladed weapons: switchblade and straight razor (silent takedowns). Brass knuckles add +25% damage.

## Firearms (all original designs and names)

All guns are invented models from invented makers. Shapes follow 1940s and 1950s mechanical principles but copy no real manufacturer's trade dress, markings or names (section 25).

| Weapon | Class | Damage | Rate (rpm) | Magazine | Range | Price | Unlock |
|---|---|---|---|---|---|---|---|
| Sorrento .38 Detective | Snub revolver | 34 | 120 | 6 | Short | $45 | Mission 8 |
| Halvard M10 .45 | Pistol | 40 | 150 | 7 | Medium | $65 | Act I |
| Lupo Pocket .32 | Concealable pistol | 22 | 200 | 8 | Short | $35 | Act I (stealth) |
| Brixton Trench 12 | Pump shotgun | 8 x 12 | 50 | 6 | Short | $120 | Act II |
| Lupara double | Sawed-off double | 9 x 12 | 2 shots | 2 | Very short | $60 | Act I |
| Kessler Drum .45 | Submachine gun (50-round drum) | 26 | 650 | 50 | Medium | $650 | Act II |
| Penny Model 3 | Stamped submachine gun | 24 | 450 | 30 | Medium | $280 | Act III |
| Marlowe .30 Lever | Lever rifle | 60 | 60 | 8 | Long | $110 | Act II |
| Rook M2 Carbine | Semi-auto carbine | 38 | 300 | 15 | Long | $240 | Act IV |
| Vigil .30-06 Scoped | Bolt-action rifle | 95 | 40 | 5 | Very long | $380 | Act IV |
| Harbor flare gun | Utility | Fire | n/a | 1 | Medium | $25 | Act II |
| Molotov / Dynamite / Smoke | Thrown | Fire / 150 area / none | n/a | 3 to 5 carried | Thrown | $8 / $30 / $12 | Acts I to III |

Ammo: $2 to $6 per box. Guns jam at 0.5% per shot when the weapon's condition is under 40% (cleaning kit $5). Silencers ("cans") are rare, illegal and expensive ($300), for pistols and the Penny only.

## Cover and gunplay

- Sticky cover on Q / RB / touch auto-cover near walls; blind fire, peek, vault over, slide to next cover (gamepad: point and press).
- Wood and plaster are penetrable; brick, marble and engine blocks are not. Car doors stop pistol rounds 50% of the time.
- Headshots x2.5 damage; limb shots stagger. Enemies flinch, crawl, surrender (sparing a surrenderer: Honor +2).
- **Difficulty** (section 24): Story, Normal, Hard, Classic (one-shot headshots both ways, no aim assist, limited ammo).

## Stealth

Stealth runs on sight and sound. Enemy view cones: 90 degrees, 25 m by day, 12 m at night outside lamplight. Noise radius: walk 3 m, jog 6 m, sprint 12 m, unsuppressed gunshot 120 m, suppressed 8 m. Tools: shadows, crowds (blend into a group of four or more), disguises (uniforms work until someone who knows the uniform looks closely, about 3 seconds), distractions (thrown bottles, cut the lights at fuse boxes), takedowns from behind (choke = non-lethal, Honor neutral; blade = lethal), bodies that must be hidden. Detection meter fills by distance and light; a half-filled meter gives the guard a "Huh?" investigation rather than an alarm.

## Health, armor, hospital and jail

| System | Rule |
|---|---|
| Health | 200 points. Regenerates to 50% outside combat; above that needs food (diner meals $0.25 to $2), a doctor's kit, or rest |
| Armor | Period protection: a reinforced vest under the suit (absorbs 60% of bullet damage until its 100 points are gone), bought from fences ($150) or made at Tavi's |
| Injuries | Heavy hits can cause bleeding (lose 1 hp/s until bandaged) or a limp (slower sprint) on Hard and Classic only |
| Hospital | When "wasted," Renzo wakes at St. Benedetta's (or the nearest of 3 hospitals): lose 10% of cash on hand (max $2,500), pay a $100 bill, keep weapons. Doc Szabo's back-room clinic (unlock in Act II) costs more but nothing is reported to police |
| Jail | When arrested, Renzo spends a night in the Marrow Street Lockup: bail of $200 x heat level, or pay a lawyer's retainer ($500 a week, keeps weapons and cuts bail 50%). Weapons are confiscated without a lawyer. Captain Duggan's "Paid Precinct" (section 10) can quietly lose the paperwork |
| Mission fail | Restart from the last checkpoint at no cost |

# Police, Heat and Corruption

## How heat starts: witnesses

Crimes are only reported if someone reports them. When a crime happens, nearby NPCs who see or hear it become **witnesses**. A witness runs to the nearest **police call box** (red posts on street corners, about 180 in the city) or payphone; the report takes 8 to 20 seconds. Stop the witness (intimidate, bribe $20 to $100, or worse, with Honor loss for harming civilians) and no heat is generated. Beat cops on foot report instantly by whistle and radio car.

## Heat levels (shown as police badges on the HUD)

| Badges | Trigger examples | Response | Escape |
|---|---|---|---|
| 1 | Pickpocket caught, fistfight, speeding in Classic Mode | Beat cop with whistle on foot; patrol car if nearby | Break line of sight 20 s |
| 2 | Car theft seen, assault, shooting in the air | 2 to 3 patrol cars, revolvers | Break line of sight 35 s |
| 3 | Shooting a person, robbery, killing a civilian | Patrol cars with shotguns, roadblocks at district edges, detectives | 60 s hidden, or change car and outfit |
| 4 | Killing police, heists | Flying Squad (unmarked sedans with SMG crews), bridges closed, the Iron Bridge raised | 90 s hidden, sanctuary, or a bribe through a payphone |
| 5 | Mass violence, story heists | State troopers and FCOR agents, armored trucks, spotter plane | Sanctuary, safehouse, or survive 3 minutes in a safehouse district |

**Description memory.** Police remember a description: outfit color, hat, car model and plate. Changing outfit cuts search effectiveness by 50%, changing cars by 50%, new plates (section 16) clear the car's heat. A district's **Notoriety** (0 to 100) rises with crimes there and decays 5 points a day; high notoriety means more patrols and shopkeepers who recognize Renzo (and raise prices).

**Sanctuary:** entering Santa Lucella church (or any church, after Act III) during heat 1 to 3 clears heat after 30 seconds of sitting in a pew. Not available during heat 4 or 5.

## Corruption

| Option | Cost | Effect |
|---|---|---|
| On-the-spot bribe (when stopped) | $50 x badges^2 (heat 1 = $50, heat 3 = $450) | Clears heat; fails 25% of the time with an honest cop |
| Payphone "fix" | $1,000 x badges, any payphone | Clears heat in 60 s |
| Paid Precinct (after Mission 23) | $2,500 per week per precinct (6 precincts) | 30% slower police response in that precinct; arrests become fines |
| Judge on the payroll | $10,000 per month | Bail halved; confiscated weapons returned |
| Lose the file | $5,000 | Clears district Notoriety to 0 |

Bribes and protection are a money sink (section 14). Honest cops exist (Lt. Kemp's squad, 25% of detectives): bribing one is a crime of its own (+1 badge).

## Classic Mode traffic laws (optional)

Off by default; on for players who want a period-authentic drive. With Classic Mode on:

- Speed limits: 25 mph in the city, 35 on boulevards, 50 on the causeway and country roads. Signs are on the street and the cockpit speedometer has a limit tick.
- Patrol cars stop Renzo for speeding (over the limit by 10 mph), running red lights, driving on sidewalks, or hitting parked cars. The stop is a short scene: pay the ticket ($5 to $25), bribe ($10 to $50), or floor it (heat 1).
- Rewards: +10% mission payouts in Classic Mode and a unique "Sunday Driver" achievement and hat. Timed missions get +25% time in Classic Mode.
- Pedestrians obey crossing signals; trams have right of way.

# Crime and Stealing

| Crime | How | Skill gate | Risk | Typical reward |
|---|---|---|---|---|
| **Carjacking** | Pull a driver out (hold Enter) | None | Witnesses; driver may fight or have a gun (10%) | The car |
| **Stealing parked cars** | Lockpick the door or break the window (noisy), then hotwire | Larceny 1 for lockpick | Alarm-free era, but owners and cops notice broken glass | The car |
| **Lockpicking** | Mini-game: rotate pick (mouse/stick/finger) to find the sweet spot of 3 to 6 pins; tension wrench timing | Larceny 1 to 4 for harder locks | Picks break ($1 each) | Doors, safes, trunks, garages |
| **Hotwiring** | Mini-game: match 3 colored wires under the dash in 6 to 12 seconds; failure sparks and adds 3 s | Driving 1 shortens it | Visible to passers-by | The car |
| **Pickpocketing** | Approach from behind or in a crowd, hold Interact while the mark's attention meter stays low | Larceny 1 to 3 | Caught = heat 1 and a fight | $2 to $80, watches, keys, mission items |
| **Burglary** | Case a house by day (lights, dog, owner schedule), break in at night, take loot by weight (max 25 kg on foot) | Larceny 2 | Owners wake by noise; neighbors call | $150 to $3,000 in goods to fence |
| **Store robbery** | Point a gun at the clerk; fill the bag; leave | None | Heat 2 to 3; some clerks keep a shotgun | $40 to $600 |
| **Armed robbery and heists** | See section 17 | Varies | High | $2,000 to $150,000 |
| **Hijacking trucks** | Force a delivery truck to stop or steal it at a depot; deliver the cargo to a fence | Driving 2 | Heat 2 to 4; armed guards on valuable loads | $500 to $6,000 |
| **Smuggling** | Carry contraband (cigarettes, liquor, furs, appliances) in a car with a hidden compartment | None | Random police stops search cars without a compartment | $300 to $4,000 a run |

## Fencing stolen goods

| Fence | District | Buys | Pays (of street value) | Notes |
|---|---|---|---|---|
| Golden Hour Loans (Lou Castellane) | Little Calabria | Jewelry, watches, small goods | 45% | Story fence; Act I |
| Southfield chop shop (Tavi) | Ironworks | Cars and parts | 30 to 60% | Section 16.6 |
| Pier 4 warehouse | Pier Row | Bulk goods, cigarettes, liquor | 50% | Daily demand list pays +25% on requested items |
| The Furrier (Garment Mile) | Garment Mile | Furs, cloth, suits | 55% | Sabatelli Respect 25+ |
| The Antiquarian | Marble Row | Art, silver, rare items | 60% | Act III; hot items wait 2 days to cool |

Hot goods: items stolen in the last in-game day are "hot" and sell for 50% less; stash them in a safehouse to cool. Fences have a daily cash limit (e.g., $5,000 at Lou's) to stop exploit loops.

# AI

## Pedestrians

Every pedestrian has an **archetype**, a **schedule** and a **memory**.

| Archetype | Examples | Schedule | Reaction to crime |
|---|---|---|---|
| Worker | Dockworker, seamstress, steelworker | Home 06:00, work 07:00 to 16:00, bar or home | Flee; dockworkers may fight |
| Shopkeeper | Baker, barber, grocer | Open 08:00 to 19:00 in their shop | Hide, call police, some keep a shotgun |
| Professional | Clerk, lawyer, banker | Marble Row 09:00 to 17:00, lunch at 12:00 | Flee and call police fast |
| Neighborhood | Housewives, old men at bocce, priests | Market, church, stoops | Witness; may refuse to talk to cops (in friendly turf) |
| Night life | Musicians, dancers, gamblers, drunks | 20:00 to 03:00 in Neon Row | Mixed |
| Street | Newsboys (adult hawkers), shoeshine men, vendors | Fixed posts | Sell papers, shine shoes, give tips for cash |
| Family soldiers | Brancati, Ferrante, Sabatelli, Corvo, Kilbride | Patrol owned turf in pairs | Hostile or friendly by Respect |
| Police | Beat cops, patrol crews | Beats and call boxes | Section 10 |

NPCs remember Renzo for one in-game week if he helped or hurt them (a shopkeeper he saved gives 10% off; one he robbed hits the alarm on sight). Crowds have social behaviors: groups chat, people shelter under awnings in rain, gather around fights and car wrecks, and read newspapers that report the player's last big crime.

## Ambient events (60+ at launch)

Random encounters that happen without the player and can be joined: a purse snatching, a car broken down and out of gas (give a lift or a jerry can: Honor +2), a street fight, a numbers runner being robbed, a drunk who challenges Renzo to arm-wrestle, a funeral procession blocking the road, a wedding with free food, a house fire, a runaway tram, a shoeshine man with a tip, a rival family collection, a fruit-truck crash, a stickball game (non-interactive), Bayline surveyors marking houses (Act III onward). Each district has a weighted event table and a cooldown per event type (at least 20 in-game minutes).

## Police AI

Police patrol fixed beats and respond through a dispatcher that assigns the closest units. They search the last known position in an expanding spiral, use roadblocks at district edges at heat 3, and PIT-style ram cars at heat 4. Accuracy scales with difficulty and range (35% at 20 m on Normal). Police never spawn in the player's view in Normal and above.

## Gang AI

Family soldiers defend their turf. Hostility depends on Respect: -50 or lower = shoot on sight; -49 to 0 = warn, then attack; 1 to 49 = ignore; 50+ = help in fights nearby. In turf wars (section 17), gangs attack your rackets in waves, flank, use cover, throw molotovs and retreat when they lose half their numbers. Every family has a combat style: Brancati use shotguns and close range; Ferrante use SMGs and cars; Sabatelli hire professionals with rifles; Corvo fight from cars; Kilbride use melee and crowds.

## Traffic AI

Cars follow a lane graph with 1950s traffic lights (90 junctions), stop signs and tram tracks. Drivers have personalities (careful, average, aggressive, drunk at night); they honk, swerve, get into fender-benders and react to the player's driving (a cop sees a crash: heat 1 in Classic Mode). Trams run on a timetable (every 4 minutes on Line 1). Parked cars line streets and are stealable. Delivery trucks run real routes (bakery at dawn, milk, newspapers at 05:00) that hijack missions use.
