# Document Control {.unnumbered .major}

| Field | Value |
|---|---|
| Project | Game by Cable: flagship open-world title (**Silent Oath**, a Game by Cable original) |
| Document | Game Design Document (GDD), master reference |
| Version | 1.0, first complete draft |
| Date | 22 December 2026 |
| Owner | Cable (creative director and publisher) |
| Status | Pre-production. Design only; no build approved yet |
| Rating target | Mature 17+, enforced by an age gate |
| Platforms | Web browser (PC first), then phones with touch, gamepad everywhere |
| Engine | three.js (WebGPU renderer with WebGL 2 fallback), Rapier physics, custom ECS |
| Backend | Cloudflare Workers, D1, KV, R2, Durable Objects |

**How to read this document.** Sections 1 to 3 explain what the game is, who it is for and why it is fun. Sections 4 and 5 are the full story and all 70 main missions. Sections 6 to 16 are the world and the game's systems (camera, controls, combat, police, crime, AI, progression, economy, properties, vehicles). Sections 17 to 24 cover side content, live ops and presentation (customization, audio, art, UI, accessibility). Sections 25 to 36 are the legal, technical, business and production plan, including the vertical-slice task list. Every number is a first-pass target to be tuned in playtests.

| Version | Date | Change |
|---|---|---|
| 0.1 | 22 Dec 2026 | Concept captured: open-world 1950s crime game for Game by Cable |
| 1.0 | 22 Dec 2026 | Full GDD: story, 70 missions, systems, economy, tech, production, launch |

# Title, Pitch and Vision {.major}

## Title: Silent Oath

The game is called **Silent Oath**, presented everywhere as *Silent Oath, a Game by Cable original*. The city is **Porto Vero**.

Why it fits: the silent oath is the vow every made man takes in the candlelit ceremony of Mission 24, and the oath Renzo must keep or break in the finale, when he chooses to testify, take the crown, vanish or publish the ledger. The title names the story's central question without borrowing any real-world crime term.

**A trademark check is required before launch:** clearance searches at the USPTO and EUIPO (classes 9, 28 and 41), a web, app-store, Steam and itch.io search for existing games, films and books with the same or a similar name, and domain and social-handle availability, followed by a lawyer's opinion (section 25). "Silent Oath" is a common two-word phrase, so earlier uses are likely; if a conflict turns up, a subtitle (for example *Silent Oath: Porto Vero*) is the first fallback. Until the check is done, nothing public (store pages, trailers, social handles) uses the name.

## Elevator pitch

*Silent Oath, a Game by Cable original. 1954. Renzo Valli comes home from the war to Porto Vero, a marble-white harbor city run from the back rooms of social clubs, and finds his father dead, his brother in debt and his family's garage on a highway map. Over six acts and about 24 hours he rises from bakery deliveryman to capo in a war between three crime families, only to learn that the real boss of the city wears a councilman's sash. Switch at any moment between first-person and over-the-shoulder views, on foot or behind the wheel of a finned sedan that coughs, smokes and runs out of gas, then stay for years: buy rackets, run heists, fight turf wars and watch the city change every season, free in any web browser with no download and nothing to pay to win.*

## Vision statement

Make the best-feeling open-world crime game that runs in a browser tab: a living 1950s city small enough to stream instantly and dense enough to lose a weekend in. It is cinematic, as realistic as a browser allows, and period-true, with a story worth finishing and a world worth staying in.

## Design pillars

The north star: Silent Oath should feel like **a perfect mixture of the three great open-world crime and frontier games of the last two decades**: the systemic sandbox chaos of the genre's biggest city series, the immersive living world and weighty, honor-driven storytelling of the best frontier western, and the period authenticity and family-drama tone of the classic 1930s to 1950s mob series. Those games are inspiration only (section 1.5). We take their best ideas and build something original; we copy no names, assets, characters, missions or music, and we never name them in player-facing marketing.

| Pillar | Means | We say no to |
|---|---|---|
| **1. A living city** | Every district has a family, a sound and a daily schedule. Pedestrians go to work, eat lunch, go to Mass and go home; ambient events happen without the player. Newspapers report your crimes, radio DJs gossip, prices change by turf. | Generic filler blocks, copy-paste streets, people who stand still waiting for the player. |
| **2. A sandbox that answers back** | Systems collide: a carjacking spills into a gang fight, a police chase into a tram crash. Wanted levels, witnesses, rival crews and traffic make every crime a story. Story and free roam switch freely. | Missions that freeze the world; crimes with no reaction. |
| **3. Old iron, real consequences** | Cars burn fuel, break down, smoke and die; guns jam; police remember faces; money has to be laundered; choices change who runs the city. Friction that makes stories, never chores: every friction has a fast fix that costs money. | Infinite fuel, invulnerable cars, instant cash, choices that change one line of dialogue. |
| **4. Family, honor, the oath** | A cinematic, character-driven family drama. Your **Honor of the Oath** and **Respect** with each family shape dialogue, prices, allies, missions and the four endings. | Cartoon villains, a hero with no cost to his choices. |
| **5. Weight and authenticity** | Deliberate, grounded animation; period-true cars, clothes, technology and slang; an optional Classic Mode with speed limits and traffic tickets. | Floaty movement, anachronisms, modern UI metaphors. |
| **6. Two eyes on the world** | First-person and third-person are equal: every system, mission and vehicle works in both. | A "real" camera plus a bolted-on one. |
| **7. One tab, any device** | Playable in under 30 seconds from a link. Mouse, gamepad, touch. Your save follows you. Quality tiers from phone to gaming PC. | Downloads, plugins, pay-to-win, lost saves. |

## Inspirations and what we take from each

These are internal design references. They never appear in the game, store pages, trailers or social posts, and no asset, name, mission, character, logo, music or UI layout is copied from them (section 25).

| Inspiration (internal only) | What we take | How it becomes Silent Oath |
|---|---|---|
| **The big modern-city crime sandbox series** (Grand Theft Auto) | A systemic open world where emergent chaos happens; wanted levels; a huge variety of activities; satire through radio, ads and newspapers; seamless switching between story and free roam | Porto Vero's 12 districts and 40+ activity types (sections 17 to 19); the 5-badge Heat system with witnesses and call boxes (section 10); seven original radio stations with satirical 1950s ads and DJs (section 21); every mission starts from the open world and drops you back into it |
| **The frontier western epic** (Red Dead Redemption) | Immersion and a living world (NPC routines, ambient events); an honor-style morality system; deliberate, weighty animation; a cinematic, character-driven story; a camp-like hub; hunting and fishing | Pedestrian schedules and 60+ ambient events (section 12); **Honor of the Oath** plus per-family Respect (section 13); animation rules that favor weight over speed (section 9); the **Circolo Aurora** social club and Valli Motors as the family hub with crew, upgrades and conversations (section 15.4); fishing on the piers and at Lake Marigold, duck and deer hunting upstate, rooftop pigeon racing (section 17) |
| **The classic period mob series** (Mafia) | Period authenticity; cinematic story missions; realistic driving with speed limits and police who ticket speeding and red lights; consequences; a strong family-drama tone | Period rules in section 6.6; 70 hand-built story missions with set pieces (section 5); optional **Classic Mode** driving with speed limits and tickets (section 10.4); persistent consequences (dead characters stay dead, districts change hands); Renzo, Rosa and Gino at the heart of the story |

What we deliberately do differently: a browser-first engine that runs on phones; an instant first-person / third-person toggle everywhere; fuel and chop-shop systems deeper than any of the three; a free, fair live game with no pay-to-win.

## Unique selling points

1. Full open-world crime game in a browser: no install, opens from a link, shareable at the exact place you stand ("photo mode postcard" links).
2. Instant first-person and third-person toggle everywhere, including the car cockpit.
3. Maximum browser realism: WebGPU-first rendering, scanned-style PBR materials, baked global illumination, volumetric noir fog, wet-street reflections and a 1950s film grade, scaling from Ultra on strong PCs down to phones automatically.
4. A living 1950s city with period systems: payphones and police call boxes instead of a phone, newspapers instead of a minimap feed, full-service gas stations, tram lines, a radio dial.
5. Systems-driven cars: fuel, damage states, chop shops, plates, armor.
6. A 24-hour cinematic family story with four endings, then years of free live content.
7. Fair: free to play, cosmetic-only support, no loot boxes, no pay-to-win.

# Audience, Platforms and Rating

## Target audience

| Segment | Profile | What they want | Share of target |
|---|---|---|---|
| Core | Men and women 18 to 40 who played big open-world crime games on console or PC | Story, driving, shooting, freedom | 45% |
| Browser and Chromebook PC players | Players on school-free work laptops, Chromebooks and older PCs that cannot run AAA games | Something big that runs on what they have | 25% |
| Mobile action players | 18 to 35 on mid-range phones | Short sessions, touch-friendly, saves that sync | 20% |
| Cable viewers | Existing Cable streaming audience who like crime dramas and classic film | A game from a brand they already use | 10% |

Age: **17 and older only**, enforced at the door (section 25). Under-17 players are turned away, and under-13 players are never asked for or sent any personal data.

## Platforms and minimum specs

| Platform | Browsers | Minimum | Recommended | Target |
|---|---|---|---|---|
| Windows / macOS / Linux / ChromeOS | Chrome 120+, Edge 120+, Firefox 125+, Safari 17.4+ | 4-core CPU, 8 GB RAM, Intel UHD 620 / WebGL 2 | 6-core, 16 GB, GTX 1060 / RX 580 / Apple M1 | 1080p 60 fps on recommended; 720p 30 fps on minimum |
| Android phones | Chrome 120+ | Snapdragon 778G or equal, 6 GB RAM | Snapdragon 8 Gen 1+ | 30 fps, dynamic resolution |
| iPhone / iPad | Safari, iOS 17.4+ | iPhone 12 (A14), 4 GB | iPhone 14+ | 30 fps; 60 fps on Pro models |
| Gamepad | Any browser with the Gamepad API | Xbox, PlayStation, Switch Pro and generic XInput pads | n/a | Full play |
| Smart TV (limited mode) | Chromium-based TV browsers with WebGL 2 (Google TV, recent Fire TV Silk) | 3 GB RAM | n/a | See TV mode note in section 8.5 |

Delivery: a Progressive Web App on its own subdomain (the "Game by Cable" site, proposed `games.` under Cable's domain, currently served at `game.cable-tv.workers.dev` until a custom domain exists). Installable to the home screen. A desktop wrapper (Tauri) for Steam and itch.io is a post-launch option, not a launch requirement.

Note on Cable's TV clients: Cable's existing web app stays plain ES5 for old TV browsers. The game is a **separate codebase** that requires a modern browser and must never be bundled into the Cable TV clients. The Cable app only links to it.

## Content rating

Intended rating: **Mature 17+** with content descriptors Blood, Intense Violence, Strong Language, Use of Alcohol and Tobacco, and Simulated Gambling. Distribution on our own site uses a self-applied label and the age gate; when the game ships on a storefront (Microsoft Store, Google Play as a Trusted Web Activity, Steam via Tauri), we obtain an IARC rating through that store's free questionnaire. No sexual content beyond implied romance (a kiss, a fade to black). No playable violence against children (there are no child NPCs in combat spaces; children appear only in scripted, non-interactive scenes and are never targetable).

# Core Loop and Meta Loops

## Moment-to-moment loop (30 seconds to 2 minutes)

**See an opportunity, act, deal with the heat, cash out.** A parked sedan, a pickpocket mark, a rival's truck, a store with an open register. The player picks how (quiet or loud, first or third person), acts, and then handles the response: witnesses running to call boxes, police, rival gangs, a damaged car, an empty tank.

## Session loop (15 to 60 minutes)

1. Pick up the morning paper (newspaper = quest log and news feed).
2. Choose a goal: a story mission, a racket collection, a heist prep, a race.
3. Travel (drive, tram or taxi fast travel), refuelling and repairing as needed.
4. Do the job; earn Dirty Cash, XP and family Respect.
5. Launder, invest in a business or property, upgrade a car, buy a suit.
6. Save automatically at a safehouse, garage or after a mission.

## Meta loops (days to years)

| Loop | Cycle | Driver | Reward |
|---|---|---|---|
| Story | 24 hours over ~3 to 6 weeks | Six acts, four endings | Ending, epilogue world state |
| Empire | Daily | Rackets and businesses generate income into safes you must collect | Passive income, Respect |
| Turf | Weekly | Rival families retake districts; you defend and expand | Territory, tax income |
| Heists | Weekly | Prep missions plus finale on the heist board | Large payouts, unique cars |
| Garage | Ongoing | Steal, strip, build and collect cars | Prestige, race wins |
| Style | Ongoing | Suits, hats, cars, paint, mansion décor | Self-expression, Notoriety perks |
| Seasons | 12 weeks | Seasonal story chapter, events, weather, cosmetics | Season rewards, new content |
| Mastery | Long term | Skill trees, achievements, collectibles, leaderboards | Titles, cosmetics |

## First-hour flow (onboarding)

| Minute | Beat | Teaches |
|---|---|---|
| 0 to 1 | Age gate, sign-in optional ("Play as guest" default), settings auto-detected | Nothing blocks play |
| 1 to 15 | Mission 1 *Off the Boat* | Walk, camera toggle, enter car, drive, radio |
| 15 to 30 | Mission 2 *Bread and Butter* | Map, newspaper, fuel and the gas station |
| 30 to 46 | Mission 3 *Protection Money* | Melee and health |
| 46 to 60 | Free roam prompt plus Mission 4 | Payphones, money, Respect |
# Story {.major}

## Premise

Porto Vero, 1954. A harbor city on the Atlantic coast, built by Italian stonecutters who brought marble from the old country and faced every bank, church and courthouse with it. By the 1950s the marble is grey with soot and the city is split three ways between old crime families who run the docks, the garment trade and the nightclubs. **Renzo Valli**, a motor-pool sergeant just home from Korea, steps off a troopship to learn that his father Aldo died in a "garage accident," that his younger brother Gino owes money to the wrong people, and that the family garage, Valli Motors, is being squeezed for protection.

To protect his mother and brother, Renzo takes work from his father's oldest friend, **Fausto Ricci**, a capo in the Brancati family. Over four years he rises from errand boy to capo during a war between the families, a botched national sit-down, televised crime hearings and a federal investigation. The war is not an accident. **Harlan J. Whitcombe**, president of the city council and head of the Westside Mercantile Association, is setting the families against each other so the city will welcome his **Bayline Expressway**: a highway and land deal that will bulldoze Little Calabria, Renzo's neighborhood, and make Whitcombe the richest man in the state. Fausto has been Whitcombe's partner from the start, and Aldo Valli died because he refused to sell.

**Theme:** what a man owes his family, his neighborhood and himself, and whether "family" means blood, the Family, or the people on your street. The title is the knot: when Renzo is made he swears a silent oath to the Family, and every later choice tests whether he keeps it. He has to decide whether his family is the one on his street or the one in the back room. The city is faced with marble, but it is run with lead.

**Tone:** grounded crime drama with warmth and dark humor. Violence has weight. Characters are people, not caricatures: no accents played for laughs, no ethnic slurs used as jokes. A cultural consultant reviews all Italian-American material (section 25).

## Setting timeline

| Date | Story event | World change |
|---|---|---|
| Oct 1952 | Aldo Valli dies at Valli Motors; ruled an accident | Backstory |
| Oct 1954 | Renzo returns (Act I) | Autumn; crooner and jazz radio only |
| 1955 | Renzo is made (Act II) | Spring and summer; first TV sets in shop windows |
| 1956 | Rock and roll arrives; the Lodge raid (Act III) | Rockabilly station unlocks; first container crane on Pier Row |
| Winter 1956-57 | Family war (Act IV) | Snow weather; tire chains; frozen causeway |
| 1957 | State Crime Commission hearings (Act V) | Hearings live on radio and TV; Bayline construction sites appear |
| 1958 | Finale (Act VI) | City state set by the ending |
| Jan 1959 onward | Epilogue and live game | Endless play; live seasons advance the calendar (1959, 1960 ...) |

## Protagonist: Renzo Valli

| Attribute | Detail |
|---|---|
| Age | 29 at start (born 1925) |
| Background | Son of Aldo and Rosa Valli. Grew up over the bakery in Little Calabria. Mechanic at his father's garage from age 12. Army motor-pool sergeant in Korea, 1950 to 1953: drives anything, fixes anything, has seen too much. |
| Skills (story reason for systems) | Driving and mechanics (field repairs, hotwiring), boxing in the army (melee), marksman qualification (firearms) |
| Personality | Quiet, dry humor, slow to anger then hard to stop. Protective. Speaks Italian with his mother, English everywhere else. |
| Want | Keep the garage and keep his family safe. |
| Need | Decide what kind of man he is when the two collide. |
| Arc | Loyal soldier, then capo, then the man who chooses the ending. |

Player expression: the player chooses Renzo's clothes, hair, car, path and ending, but Renzo is a defined character with a voice (one VO actor). Two systems track who he becomes (full rules in section 13): **Honor of the Oath**, a visible personal-morality meter from -100 to +100 (starting at +10) that rises when he protects the neighborhood, spares the helpless and keeps his word, and falls when he hurts civilians, betrays friends or deals narcotics; and **Respect** with each family (-100 to +100), which measures how the underworld sees him.

## Factions

| Faction | Leader | Base district | Business | Color | Attitude to Renzo |
|---|---|---|---|---|---|
| **Brancati family** | Don Aurelio Brancati | Pier Row, Little Calabria | Docks, gambling, wire rooms, nightclubs | Deep red | Employer; Renzo is made in Act II |
| **Ferrante family** | Don Lucio Ferrante | Ironworks, Marigold Flats | Protection, hijacking, and a push into narcotics | Bottle green | Enemy for Acts I to IV |
| **Sabatelli family** | Donna Ottavia Sabatelli | Garment Mile | Unions, numbers, trucking, garment loans | Royal blue | Wary ally; a full ally on the Sabatelli path |
| **Corvo Crew** | Rocco "Crow" Corvo | Eastgate | Hot rods, car theft, hijacking, street races | Black and chrome | Rival, then friend |
| **Kilbride Boys** | Seamus Kilbride | Harbor flats of Pier Row | Dock pilferage, muscle for hire | Olive | Hostile; Whitcombe's hired guns in Act VI |
| **Westside Mercantile Association** | Harlan J. Whitcombe | Marble Row, Bayside Heights | Banking, real estate, construction, city contracts | White and gold | Hidden antagonist |
| **Porto Vero Police Department (PVPD)** | Capt. Walter Duggan (13th Precinct) | Citywide | Law, and the envelope | Navy | Wanted system; corruptible |
| **Federal Commission on Organized Racketeering (FCOR)** | Special Agent Marion Thayer | Civic Hall | Federal investigation | Grey | Pressure in Acts IV and V |

All names are original. No faction is modeled on a real crime family, company or agency; the FCOR is a fictional federal body.

## Key characters

| Character | Age | Role | Bio | Motivation |
|---|---|---|---|---|
| **Rosa Valli** | 56 | Mother | Runs Forno Valli bakery; the moral center of Little Calabria. Knows more than she says. | Keep her sons alive and the bakery open |
| **Gino Valli** | 24 | Brother | Charming, reckless, a gambler. Works at the garage, badly. | Be somebody; pay his debts; earn Renzo's respect |
| **Fausto Ricci** | 61 | Mentor, betrayer | Brancati capo, Aldo's best friend since the old country. Warm, funny, patient. Secretly Whitcombe's partner and the reason Aldo died. | Money and safety in old age; believes the old world is ending and wants to be on the winning side |
| **Don Aurelio Brancati** | 70 | Boss | Old-world don with a code: no narcotics, no civilians, no cops' families. Shot in Act III. | Preserve the family and the code |
| **Teodoro "Teddy Silk" Brancati** | 34 | Don's son | Runs Club Alabaster. Flashy, clever, insecure. On the Brancati path he becomes the betrayer in Act V. | Step out of his father's shadow |
| **Don Lucio Ferrante** | 52 | Rival boss | Modern, ruthless, wants the narcotics trade the others refuse. | Rule the city; despises the old code |
| **Nunzio "The Knife" Abbate** | 40 | Ferrante enforcer | Blamed for Aldo's death; actually innocent of it. Boss of Mission 24. | Survive |
| **Donna Ottavia Sabatelli** | 63 | Rival boss, possible ally | Widow who took over when her husband died; runs the garment unions. The smartest player in the city. | Protect her people; outlast the men |
| **Cesare Sabatelli** | 30 | Ottavia's nephew and lawyer | Polished; on the Sabatelli path he is the betrayer in Act V. | Respectability and Whitcombe's money |
| **Rocco "Crow" Corvo** | 26 | Car crew leader | Hot-rodder from Eastgate. Starts as a rival, ends as Renzo's best friend. | Freedom, speed, a crew that answers to nobody |
| **Vivian Hale** | 31 | Reporter, optional romance | Crime reporter at the *Porto Vero Ledger*. Funny, brave, stubborn. | The story that brings the city's real boss down |
| **Ottavio "Tavi" Russo** | 30 | Army buddy, chop-shop owner | Runs the Southfield chop shop and plans heists. | Get rich, stay loyal |
| **Pearl Dumont** | 35 | Singer and information broker | Headliner at Club Alabaster; trades secrets. | Get out of the club and the city with money |
| **Capt. Walter Duggan** | 50 | Corrupt police captain | Takes envelopes from everyone; Whitcombe's cop. Boss of Mission 59. | Pension, power |
| **Lt. Harold Kemp** | 44 | Honest detective | Reopened Aldo's case; nobody let him finish. | Justice, quietly |
| **Special Agent Marion Thayer** | 39 | Federal agent | Pressures Renzo to testify. Tough and fair. | Break the families |
| **Harlan J. Whitcombe** | 58 | Main antagonist | Council president, mayoral candidate, head of the Westside Mercantile Association. Civic smile, ledger soul. | The Bayline Expressway land fortune and the mayor's office |
| **Father Matteo Ianni** | 66 | Priest of Santa Lucella | Hears confessions; offers sanctuary (a place to lose heat). | Save souls, including Renzo's |
| **Seamus Kilbride** | 45 | Dock gang leader | Rival on the piers; hired by Whitcombe. | Get a cut of the waterfront |

## Act structure

| Act | Title | Period | Missions | Hours | Story function |
|---|---|---|---|---|---|
| I | Homecoming | Oct to Dec 1954 | 12 | 3.5 | Setup: the garage, the debts, the first jobs, the first enemy |
| II | Made in Marble | 1955 | 13 | 4.25 | Rise: rackets, the first heist, Renzo is made; first major choice |
| III | The Lodge | 1956 | 12 | 4.0 | Midpoint: the sit-down raid, the Don shot; second major choice sets the path |
| IV | Winter of Knives | Winter 1956-57 | 12 | 4.25 | War: turf, the twist about Fausto, the fall of the Ferrantes; third choice |
| V | The Hearings | 1957 | 11 | 4.0 | Pressure: subpoenas, betrayal, the ledger heist; the ending choice |
| VI | The Reckoning | 1958 | 10 | 4.0 | Finale: Whitcombe brought down; four endings |
| Epilogue | The New Year | Jan 1959 | 3 | 0.75 | Opens the endless game |

### Act I: Homecoming

Renzo comes home on a troopship in the October rain. Gino picks him up in the family tow truck and fills him in: Papa is two years dead, the garage pays the Ferrantes for "protection," and Gino owes a Brancati bookmaker two thousand dollars. When Ferrante collectors rough up the bakery, Renzo throws them into the street, and Fausto Ricci, who carried Aldo's coffin, offers him work. Renzo drives, collects, steals a car to order, picks a pocket on the boardwalk, and learns to shoot when the Ferrantes strafe Fausto's club. The Ferrantes answer by burning Valli Motors with Gino inside. Renzo gets him out, raids the warehouse where the garage deed was taken, and lays it in front of Don Aurelio on Christmas Eve. He is now a Brancati associate.

### Act II: Made in Marble

Renzo learns the rackets: envelopes, wire rooms, the docks. He meets **Vivian Hale**, who trades him information for stories, and **Rocco Corvo**, who loses a pink-slip race to him and decides he likes him. With Tavi he pulls the Duquesne armored-car job. Ottavia Sabatelli borrows him for a burglary and he sees the name Whitcombe for the first time. **Choice 1** comes on Pier 9: a dockworker, Pasquale Ruggeri, has been talking to the Feds. Fausto wants him dead. Renzo can kill him (Brancati Respect +20, Honor -10) or put him on a trawler out of state (Honor +15; Pasquale returns in Act V). Fausto points Renzo at **Nunzio "The Knife" Abbate** as his father's killer; Renzo hunts him on the Lanternland coaster and is made in a candlelit ceremony. The act ends with Ferrante firebombing the Brancati fleet.

### Act III: The Lodge

Rock and roll hits the radio and the city boils. Renzo expands into jukeboxes and the numbers, and Vivian shows him the Bayline Expressway plans: a six-lane highway straight through Little Calabria. The families meet at **Lake Marigold Lodge** upstate to divide the city. State police, tipped off, raid the dinner; Renzo gets Don Aurelio out through the woods. Weeks later the Don is shot on the steps of Santa Lucella during the saint's feast. While the Don lies in St. Benedetta's, the evidence of who leaked the Lodge points to the Sabatellis, and it was planted. **Choice 2**: Teddy Silk orders a hit at a Sabatelli wedding. Renzo can carry it out (**Brancati path**) or warn Ottavia and stage it (**Sabatelli path**). The path changes the Act IV and V mission givers, allies and dialogue; the critical path is the same length on both.

### Act IV: Winter of Knives

Snow, war and turf. Renzo takes territory block by block, armors a truck, hijacks a narcotics convoy on the frozen causeway (keep the drugs for cash at Honor -15, or burn them for Honor +10) and rescues Vivian from a meatpacking plant. Lt. Kemp gives him his father's closed murder file: the case was shut on Fausto's request. Told by Fausto to kill Kemp, Renzo follows Fausto instead and sees him in a steam room with Harlan Whitcombe. **Choice 3**: kill Fausto, or keep him alive and hidden in Father Ianni's church as a witness. The Ferrantes fall in a blizzard siege. Renzo is named capo, and the next morning the Feds arrest Gino for the armored-car job to make Renzo testify.

### Act V: The Hearings

The State Crime Commission's hearings run live on television. Agent Thayer wants Renzo on the stand; Whitcombe wants him on the payroll, offering him a fortune to clear the last holdouts in Little Calabria, his mother's bakery among them. Renzo plays along, saves the neighborhood from a rigged demolition, and with Vivian cracks the Westside Mercantile vault during the Founders' Day parade to take Whitcombe's real ledger. His own side's heir (Teddy on the Brancati path, Cesare on the Sabatelli path) sells out to Whitcombe. Renzo breaks Gino off the Grayrock prison ferry, makes his confession, and takes down Captain Duggan. At midnight he makes **Choice 4**.

### Act VI: The Reckoning

Every path ends Whitcombe's plan: the groundbreaking is wrecked on camera, the docks are won, the Westside Mercantile tower is stormed, and Whitcombe is caught on the runway at Pellham Field. Then come a last Sunday dinner at Rosa's table, a last betrayal in the Vero Stoneworks yard, and the ending-specific finale.

## Major choices

| # | Mission | Choice | Immediate effect | Long-term effect |
|---|---|---|---|---|
| 1 | 21 *A Rat on Pier 9* | Kill Pasquale / smuggle him out | Brancati Respect +20 / Honor +15 | Pasquale testifies in Act V; required for the Ledger ending |
| 2 | 37 *Fork in the Road* | Carry out the wedding hit / warn Ottavia | Brancati path / Sabatelli path | Givers in Acts IV to VI, who holds Garment Mile post-story, the Act V betrayer |
| 3 | 46 *Uncle* | Kill Fausto / hide him | Respect +10 with your path family, Honor -5 / Honor +10 | A living Fausto is required for the Ledger ending |
| 4 | 60 *The Envelope, Please* | Testify / Take the Crown / Vanish / Publish the Ledger | Ending path | The post-story world state |

Smaller choices (about 25) shift Honor and Respect by 2 to 10 points: sparing surrendering enemies, burning or keeping the narcotics, kindness to Rosa and Gino, taking or refusing bribes from Whitcombe.

## Endings

| Ending | Requirement | What happens | Post-story state (January 1959) |
|---|---|---|---|
| **The Don** | Choose "Take the Crown" | Renzo kills Whitcombe and takes the head of his family. Rosa will not speak to him. | Renzo runs his family; max racket income; a Sunday-dinner side story to win Rosa back |
| **The Witness** | Choose "Testify" | Renzo testifies; the families collapse; Whitcombe falls with them. Renzo enters protection out west. | Renzo returns secretly as "Ray Vale"; every district is open turf for him to rebuild with Corvo; police heat decays 25% faster |
| **The Ghost** | Choose "Vanish" | Renzo puts Rosa and Gino on a train with him and disappears; the city goes on without him. | One year later Renzo comes back; families have redrawn the map; new rivals in every district |
| **The Ledger** (secret, true ending) | Honor +60 or higher, Pasquale alive, Fausto alive, the Ledger stolen | Vivian prints the ledger; Pasquale and Fausto testify against Whitcombe; Renzo is neither boss nor rat. The highway is rerouted. | Little Calabria saved; Renzo independent with Corvo, Tavi and Vivian; unique "Front Page" cosmetic set |

About 15% of first playthroughs should reach the Ledger ending without a guide; a chapter-select for Acts V and VI unlocks after the credits so players can see every ending without replaying 24 hours.

## Epilogue: The New Year (January 1959)

Three short missions (about 45 minutes, outside the 24-hour count):

1. **Auld Lang Syne**: a New Year's Eve party at Club Alabaster (or Rosa's, in the Don ending); goodbyes, the free-roam bridge.
2. **Open for Business**: a tutorial on the full empire: properties, rackets, turf, the heist board.
3. **Out-of-Towners**: the **Vesper Syndicate**, an out-of-town outfit from a fictional Midwestern city, buys a hotel on Marble Row. They are the antagonists of the first live seasons.

# Main Mission List {.major}

Rules for the list: every mission has a checkpoint at least every five minutes; lengths are median first-play times including in-mission travel, measured on Normal difficulty. Mission time totals exactly 24.0 hours; with retries, free-roam detours and side content, real completion of the critical path is expected at 24 to 28 hours.
## Act I: Homecoming (Oct to Dec 1954)

12 missions, 210 minutes (3.50 hours).

| # | Mission | Giver | Objective | Set piece | Type | Reward | Min |
|--|------------|----------|------------------------------|---------------------|---------|-------------|--|
| 1 | **Off the Boat** | Gino Valli | Ride from Pier 9 to Little Calabria, then take the wheel and drive home. | Troopship docks in drizzle; a brass band plays the vets home. | Tutorial / Drive | Valli Motors garage (home base) | 14 |
| 2 | **Bread and Butter** | Rosa Valli | Deliver six dawn bakery orders before 7:00; the van runs dry and you refuel. | First fill-up at a Halo Gasoline full-service pump. | Delivery / Fuel tutorial | $40; fuel system | 15 |
| 3 | **Protection Money** | Rosa Valli | Throw three Ferrante collectors out of the bakery and the alley behind it. | Flour sacks burst into white clouds mid-brawl. | Melee tutorial | Muscle tree unlocked | 16 |
| 4 | **Uncle Fausto** | Fausto Ricci | Meet Fausto at the Pier Row social club; drive him to lean on a late debtor. | Fog-bound bocce court behind the club. | Drive / Dialogue | $150; Brancati +10 | 14 |
| 5 | **Gino's Marker** | Fausto Ricci | Run numbers slips to six drops to pay off Gino's debt while a beat cop gives chase. | Rooftop chase over laundry lines, police whistle on your heels. | Courier / Evade | $300; Heat tutorial | 18 |
| 6 | **Hot Iron** | Tavi Russo | Pick a garage lock in Bayside Heights, hotwire an Albrecht Regent, deliver it. | Sprinklers and a barking dog while you hotwire. | Theft / Stealth | $350; chop shop unlocked | 17 |
| 7 | **Paper Route** | Fausto Ricci | Tail a Ferrante bookkeeper along the boardwalk and lift his ledger key. | Pickpocket at the top of the Lanternland Ferris wheel. | Tail / Pickpocket | $250; Larceny tree | 15 |
| 8 | **The Shooting Gallery** | Fausto Ricci | Learn firearms in the club basement, then repel a drive-by out front. | Two sedans strafe the club; first cover fight. | Gunplay tutorial | $400; Sorrento .38 revolver | 19 |
| 9 | **Rain Check** | Don Aurelio Brancati | Escort the fishing-fleet payout through a storm to the Don's house. | Jump the rising Iron Bridge drawbridge in the rain. | Escort / Chase | $600; Brancati +15 | 20 |
| 10 | **Last Call at the Alabaster** | Teddy Silk | Clear Kilbride Boys out of Club Alabaster without stopping the show. | Bar brawl while the big band keeps playing; meet Pearl and Vivian. | Melee / Social | $500; Club Alabaster hangout | 17 |
| 11 | **Whose Garage?** | Gino Valli | Pull Gino out of the burning Valli Motors and run down the arsonists. | Fuel drums explode; chase through Garment Mile. | Rescue / Chase | Garage rebuild; Ferrante -20 | 22 |
| 12 | **Kiss the Ring** | Don Aurelio Brancati | Take back the stolen garage deed from a Ferrante warehouse and present it. | Shootout among olive-oil crates; Christmas Eve Mass close. | Assault | $1,500; associate rank; rackets | 23 |

## Act II: Made in Marble (1955)

13 missions, 255 minutes (4.25 hours).

| # | Mission | Giver | Objective | Set piece | Type | Reward | Min |
|--|------------|----------|------------------------------|---------------------|---------|-------------|--|
| 13 | **Spring Cleaning** | Fausto Ricci | Collect envelopes from five rackets; bribe or dodge a desk sergeant. | Thaw-day collection run across four districts. | Collection / Open | $800; rackets menu | 17 |
| 14 | **The Wire Room** | Teddy Silk | Hold a betting wire room during a live race call, then move it before the raid. | The radio race call is the raid countdown. | Timed defense | $900; horse betting | 19 |
| 15 | **Night Cargo** | Don Aurelio Brancati | Sneak aboard a freighter and stop a Kilbride hijack of Brancati cargo. | Swinging cargo nets and cranes at night. | Stealth | $1,000; Brancati +10 | 20 |
| 16 | **Ledger Girl** | Vivian Hale | Photograph a Ferrante narcotics transfer at the Southfield rail yard. | Camera mini-game between moving boxcars. | Stealth / Photo | $300 tip; Honor +5 | 18 |
| 17 | **The Fix Is In** | Fausto Ricci | A boxer won't throw his fight, so you take his place for three rounds. | Iron Saint Gym packed to the rafters. | Boxing | $1,200; boxing circuit | 19 |
| 18 | **Armored** | Tavi Russo | Plan and run the Duquesne armored-car heist: crew, getaway car, fuel. | Armored truck tipped across the Marble Row tram tracks. | Heist | $6,000 share; heist board | 26 |
| 19 | **Whitewalls** | Rocco Corvo | Beat the Corvo Crew in a pink-slip drag race at the Eastgate strip. | Night drag under the gasworks flare. | Race | Halcyon Comet (if you win) | 15 |
| 20 | **Union Dues** | Donna Ottavia Sabatelli | Steal back union pension ledgers from a Westside Mercantile office. | Ledge walk 14 floors up in the wind. | Burglary | $1,500; Sabatelli +15 | 20 |
| 21 | **A Rat on Pier 9** | Fausto Ricci | Find the dockworker talking to the Feds. CHOICE 1: kill him or smuggle him out. | Foghorn tail ending on a trawler deck. | Tail / Choice | Brancati +20 or Honor +15 | 18 |
| 22 | **Silk Sheets** | Teddy Silk | Recover cash stolen from Teddy's laundry front and launder it. | Chase through rooftop laundry lines. | Chase / Melee | $1,200; laundering | 18 |
| 23 | **The Envelope** | Capt. Walter Duggan | Pay Duggan, then steal Lt. Kemp's evidence from the precinct. | Walk the precinct in a borrowed uniform. | Disguise / Stealth | Paid Precinct option | 21 |
| 24 | **Made** | Don Aurelio Brancati | Hunt Nunzio Abbate, the man said to have killed your father. | Fight on the Lanternland coaster track. | Chase / Boss | Made Man; $5,000; property buying | 24 |
| 25 | **Smoke on the Water** | Fausto Ricci | Defend the marina from a firebombing and chase the speedboats. | Speedboat chase under the Iron Bridge. | Boat chase | $2,000; boats | 20 |

## Act III: The Lodge (1956)

12 missions, 240 minutes (4.00 hours).

| # | Mission | Giver | Objective | Set piece | Type | Reward | Min |
|--|------------|----------|------------------------------|---------------------|---------|-------------|--|
| 26 | **Rockabilly Summer** | Teddy Silk | Muscle Brancati jukeboxes into six diners on Ferrante routes. | Rock radio arrives; diner brawl to a jukebox hit. | Racket / Open | Jukebox route business | 18 |
| 27 | **Pink Slips** | Rocco Corvo | Win Corvo's Bay Loop checkpoint race, then shake the police. | Night race over the causeway. | Race / Evade | $1,000; Corvo +15 | 17 |
| 28 | **Number Runner** | Donna Ottavia Sabatelli | Take a Garment Mile numbers bank and hold the counting room. | Paper slips blizzard during the firefight. | Defense | Numbers bank business | 19 |
| 29 | **A Dish Served Cold** | Fausto Ricci | Remove a Ferrante capo at his barber shop, quiet or loud. | The barber chair; hot towels and a straight razor. | Assassination | $3,000 | 18 |
| 30 | **Glass Houses** | Vivian Hale | Break into the City Planning archive for the Bayline Expressway plans. | The map shows the highway through Little Calabria. | Burglary | Whitcombe dossier; Honor +5 | 20 |
| 31 | **Pellham Field** | Tavi Russo | Steal a cargo plane's fur shipment and outrun the trucks on the runway. | Truck chase beside a taxiing airliner. | Vehicle heist | $4,500 | 22 |
| 32 | **Guest List** | Don Aurelio Brancati | Drive the Don upstate to the sit-down; plan a rural fuel stop. | Autumn country road; the last gas for 20 miles. | Drive / Dialogue | Lodge access | 18 |
| 33 | **The Lodge** | Don Aurelio Brancati | Sit at the families' dinner; when state police raid, get the Don out. | Forty mobsters scatter through woods and cornfields. | Escape / Stealth | Story | 28 |
| 34 | **Blood on the Marble** | Teddy Silk | The Don is shot on the church steps; chase the shooter's car. | Chase through the Feast of Santa Lucella procession. | Chase | Family war begins | 20 |
| 35 | **Hospital Watch** | Teddy Silk | Guard the Don at St. Benedetta's during a blackout hit. | Gunfight by flashlight in the wards. | Defense | $2,500 | 21 |
| 36 | **Whispers** | Pearl Dumont | Question three suspects (bribe, threaten or charm) about the leak. | Evidence is planted to point at the Sabatellis. | Investigation | Leak dossier | 19 |
| 37 | **Fork in the Road** | Teddy Silk / Ottavia | CHOICE 2: carry out Teddy's hit at a Sabatelli wedding, or warn Ottavia and fake it. | Wedding at the Bayside Pavilion; the orchestra plays on. | Choice / Combat | Path set: Brancati or Sabatelli | 20 |

## Act IV: Winter of Knives (Winter 1956-57)

12 missions, 255 minutes (4.25 hours).

| # | Mission | Giver | Objective | Set piece | Type | Reward | Min |
|--|------------|----------|------------------------------|---------------------|---------|-------------|--|
| 38 | **Snowfall** | Path boss | Take three Ferrante territories in your first turf war. | The first snow over burning storefronts. | Turf war | Territory control unlocked | 24 |
| 39 | **Hunker Down** | Fausto Ricci | Stock three safehouses with guns, food and cash under heat. | Whiteout driving with chains on the tires. | Logistics / Drive | 3 safehouses | 18 |
| 40 | **Cold Iron** | Tavi Russo | Steal a Brennan box truck; armor it, glass it and plate it. | Chop-shop build montage. | Customize / Theft | Armored truck | 16 |
| 41 | **Ice Road** | Rocco Corvo | Hijack a Ferrante narcotics convoy on the frozen Marigold causeway. | Trucks sliding on black ice. | Convoy hijack | $6,000 (Honor -15), or burn it: Honor +10 | 22 |
| 42 | **The Knife's Edge** | Pearl Dumont | Rescue Vivian from a Ferrante cold-storage meatpacking plant. | Hanging carcasses, freezer doors, frost on the lens. | Rescue | Vivian +; Ferrante - | 21 |
| 43 | **Fire Sale** | Path boss | Burn Ferrante's casino barge; path changes the approach. | Burning barge drifting into the ice. | Sabotage | $5,000 | 21 |
| 44 | **Kemp** | Lt. Harold Kemp | Get your father's closed murder file from Kemp; escape Duggan's men. | The file names Fausto as the man who had it closed. | Investigation / Escape | Truth about Aldo | 19 |
| 45 | **Old Friends** | Fausto Ricci | Told to kill Kemp, you tail Fausto instead to a meeting with Whitcombe. | Steam-room meeting at the Marble Row Athletic Club. | Tail / Stealth | The twist | 22 |
| 46 | **Uncle** | Renzo (self) | Confront Fausto at home. CHOICE 3: kill him or hide him as a witness. | Fight through his bodyguards in a snowbound mansion. | Combat / Choice | Fausto dead or hidden | 22 |
| 47 | **Ferrante's Fall** | Path boss + Corvo | Storm Don Lucio Ferrante's estate in a blizzard. | Siege on a frozen estate; Ferrante family ends. | Assault | $15,000; Ferrante turf | 28 |
| 48 | **Thaw** | Don Aurelio Brancati | Accept the rank of capo; then the Feds arrest Gino at the garage. | Spring rain, raid on Valli Motors. | Cinematic / Evade | Capo rank; $10,000 | 20 |
| 49 | **Subpoena** | Agent Marion Thayer | Get through Thayer's interrogation, then escape the courthouse press. | Flashbulbs and a 50-reporter scrum. | Dialogue / Evade | Act V unlocked | 22 |

## Act V: The Hearings (1957)

11 missions, 240 minutes (4.00 hours).

| # | Mission | Giver | Objective | Set piece | Type | Reward | Min |
|--|------------|----------|------------------------------|---------------------|---------|-------------|--|
| 50 | **Lights, Cameras** | Vivian Hale | Slip into the televised Crime Commission hearings at Civic Hall. | Live TV cameras and the gallery. | Disguise / Infiltration | Witness list | 20 |
| 51 | **Silent Witness** | Path boss | Kill or protect a witness (the Pier 9 dockworker, if you spared him). | Escort across town with three hit teams. | Escort / Choice | Respect or Honor | 22 |
| 52 | **Bayline** | Harlan J. Whitcombe | Whitcombe offers a deal; play along inside his demolition company. | Meeting atop an unfinished overpass. | Infiltration | Whitcombe's trust (fake) | 21 |
| 53 | **Wrecking Ball** | Rosa Valli | Defend Little Calabria from a rigged demolition; seize the crane. | Drive a wrecking crane against bulldozers. | Defense / Vehicle | Neighborhood saved (for now) | 23 |
| 54 | **The Ledger** | Vivian Hale | Crack the Westside Mercantile vault for Whitcombe's real ledger. | Bank vault job during the Founders' Day parade. | Heist | The Ledger; $20,000 | 30 |
| 55 | **Cut the Wire** | Tavi Russo | Wreck Whitcombe's wiretap room in the telephone exchange. | Switchboard room of 400 blinking plugs. | Stealth / Sabotage | Families stop being tapped | 18 |
| 56 | **Turncoat** | Path boss | Your own side's heir sells out to Whitcombe; chase him over the bridge. | Storm chase across the Iron Bridge. | Chase | Betrayer exposed | 20 |
| 57 | **Grayrock** | Agent Marion Thayer | Break Gino off the Grayrock prison ferry at night. | Boarding a ferry in a squall. | Assault / Boat | Gino free | 24 |
| 58 | **Confession** | Father Matteo Ianni | Make your confession, then hold the church against Duggan's raid. | Votive candles and stained glass in a firefight. | Dialogue / Defense | Honor check | 18 |
| 59 | **Duggan's Last Shift** | Lt. Harold Kemp | Run Captain Duggan down through the precinct and over the roofs. | Rooftop finish above the Marble Row lights. | Boss chase | Duggan arrested or dead | 20 |
| 60 | **The Envelope, Please** | Renzo (self) | CHOICE 4: Testify, Take the Crown, Vanish, or (secret) Publish the Ledger. | Payphone-to-payphone scramble at midnight. | Choice hub | Ending path locked | 24 |

## Act VI: The Reckoning (1958)

10 missions, 240 minutes (4.00 hours).

| # | Mission | Giver | Objective | Set piece | Type | Reward | Min |
|--|------------|----------|------------------------------|---------------------|---------|-------------|--|
| 61 | **New Faces** | Ending path lead | Recruit your final crew and set up the last play. | Montage at the Alabaster, the garage and the church. | Hub / Recruit | Crew perks | 20 |
| 62 | **Groundbreaking** | Vivian / Corvo | Wreck Whitcombe's expressway groundbreaking for the cameras. | Dynamite under the ceremonial ribbon. | Sabotage | Public turns on Whitcombe | 24 |
| 63 | **Rolling Thunder** | Rocco Corvo | Run a convoy of your custom cars against Whitcombe's trucks. | Tanker truck chase on the Bayline ramps. | Convoy chase | $8,000 | 22 |
| 64 | **Ghosts of Pier 9** | Ending path lead | Win the dock battle against the Kilbride Boys and hired guns. | Fight across the city's first container crane. | Combat | Waterfront secured | 26 |
| 65 | **The Seventh Floor** | Ending path lead | Storm the Westside Mercantile tower floor by floor. | Elevator shaft climb; boardroom shootout. | Assault | Whitcombe flushed out | 28 |
| 66 | **Whitcombe Runs** | Renzo (self) | Catch Whitcombe before his plane leaves Pellham Field. | Car versus taxiing plane on the runway. | Chase | Whitcombe caught | 22 |
| 67 | **Rosa's Table** | Rosa Valli | Family dinner; optional goodbyes around the city. | Sunday dinner, the whole cast at one table. | Narrative | Last calm | 14 |
| 68 | **Last Rites** | Ending path lead | Face your last betrayer in the Vero Stoneworks yard. | Duel among stacked marble blocks. | Boss | The final turn | 28 |
| 69 | **The Reckoning** | Ending path lead | Ending finale: courthouse, coronation, train or printing press. | Four different finales, one per ending. | Finale | Ending | 32 |
| 70 | **Credits on the Radio** | Radio DJs | Drive across the city while the radio recaps your story. | Interactive credits drive at dawn. | Drive / Epilogue | Epilogue unlocked | 24 |

## Main story totals

| Act | Name | Period | Missions | Minutes | Hours |
|-----|------|--------|---------:|--------:|------:|
| I | Homecoming | Oct to Dec 1954 | 12 | 210 | 3.50 |
| II | Made in Marble | 1955 | 13 | 255 | 4.25 |
| III | The Lodge | 1956 | 12 | 240 | 4.00 |
| IV | Winter of Knives | Winter 1956-57 | 12 | 255 | 4.25 |
| V | The Hearings | 1957 | 11 | 240 | 4.00 |
| VI | The Reckoning | 1958 | 10 | 240 | 4.00 |
| **Total** | | | **70** | **1440** | **24.0** |

## Mission design rules

1. **Start and end in the open world.** Missions begin from a giver in the world (or a payphone call) and end with the player back in free roam, with no loading screen where avoidable.
2. **Checkpoints** at least every 5 minutes and before every set piece; restart costs nothing.
3. **Travel is at most 25% of mission time.** Long drives carry dialogue; the player can skip with a taxi after the first attempt.
4. **Every mission teaches or twists.** Each one introduces a mechanic, a variant of one, or a new place. No two consecutive missions share the same main gameplay type.
5. **Both cameras.** Every mission is tested start to finish in first person and in third person.
6. **Fair fail states.** Clear warnings before failure (the target is getting away, the van is low on fuel). Instant-fail stealth is used at most twice in the story, and always with a checkpoint right before.
7. **Player choice of approach** in at least half of combat missions (quiet, loud, or clever: disguise, bribe, distraction).
8. **Set piece per mission.** One memorable moment (listed in the mission tables), budgeted in advance.
9. **Weather and time** are part of the design: missions lock them only when the drama needs it (section 6.5).
10. **Consequences carry.** Choices, deaths and ownership changes persist; the newspaper and radio report them the next morning.
11. **Difficulty:** Normal targets 1.3 attempts on average per mission; any mission with a median above 2 attempts in playtests is reworked.
12. **Accessibility:** every timed objective respects the slower-timers option; every mini-game has a skip after two failures.

## Dialogue and narrative tools

| Tool | Use |
|---|---|
| **ink** (inkle, MIT license) with the inkjs runtime | All branching dialogue, phone calls, interrogations; variables mirror Honor, Respect, choices and endings |
| Inky editor | Writers author and test branches without the game |
| Mission scripts (TypeScript state machines) | Objectives, triggers, spawns, checkpoints; call ink knots for dialogue |
| Bark system | Ambient lines chosen by context tags (weather, district, heat, outfit, time, Honor) with cooldowns so lines rarely repeat |
| Cutscenes | In-engine, using a timeline (camera tracks, animation clips, facial capture, audio); skippable; letterbox optional |
| Subtitles and localization | Every line has a string id and speaker id; exported to ICU MessageFormat files (section 32) |
| Reactive world text | Newspaper headlines and WPVN news scripts are generated from story flags and recent player actions using templates |
| Narrative QA | A script graph export checks every branch reaches an end, and flags lines with no VO or no translation |
# World and Map Design {.major}

## The city of Porto Vero

Porto Vero sits on a deep bay on the Atlantic coast, a fictional city of about 900,000 people in a fictional state. It was founded in the 1830s as a quarry port; Italian stonecutters arrived in the 1880s, and their marble faces the city's banks, churches and courthouses. A river, the **Vessa**, splits the old city from the industrial south. The **Iron Bridge** (a bascule drawbridge) and the **Causeway** cross the water to Marigold Flats and the airfield.

| Measure | Value |
|---|---|
| Playable area | 3.6 km x 2.8 km of city (about 10 km²) plus a 6 km countryside loop to Lake Marigold |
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

**Snow accumulation and melt.** Snow depth is tracked per streaming cell (0 to 30 cm). Snow builds at 1 cm per in-game hour in light snow, 3 cm in heavy, 5 cm in a blizzard. Plowed main roads clear 6 in-game hours after snowfall ends (plow trucks are real traffic); side streets keep snow and slush longer. Melt runs at 0.5 cm/hour above 0 °C and faster in sun, leaving slush, then wet streets, then puddles. Footprints and tire tracks persist in snow for 10 minutes (High and Ultra) or 2 minutes (Low and Medium).

**Autumn leaves.** Tree foliage color moves through four stages over the season (green, amber, red, bare). Fallen leaves are a GPU particle and decal system: they pile in gutters and corners, scatter when cars drive through, and blow in wind.

### Weather states

| State | Visuals | Audio | Handling and grip | Visibility | NPC behavior | Police and gameplay |
|---|---|---|---|---|---|---|
| **Sunny / clear** | Crisp shadows, saturated Technicolor grade, sun glints on chrome | Birds, open windows, radios from apartments, children's distant voices | Normal | Full (1,200 m draw) | Busiest streets; people sit on stoops and at café tables | Normal patrols; stealth hardest by day |
| **Golden hour** (time window) | Low warm sun, long shadows, lens flare, glowing marble | Evening ambience, church bells at 18:00 | Normal; sun glare when driving west (-15% spot range ahead) | Full | Commuters head home | Photo-mode favorite; some missions schedule for it |
| **Overcast** | Soft shadows, flatter, cooler grade | Muffled city, gulls | Normal | Full | Normal | Normal |
| **Heat haze** (summer, 30 °C+) | Shimmer distortion over asphalt and above engines, bleached highlights | Cicadas, fans, ice-cream truck | Tires overheat in long races (-5% grip after 3 min hard driving) | Slight distortion beyond 200 m | Fewer people at midday; crowds at hydrants, beach and shade | Engine temperature rises 30% faster; overheating cars steam and lose power |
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
- **Breath vapor:** below 5 °C every character breathes small vapor puffs (heavier when sprinting); engines and exhausts steam on cold starts; manholes steam.
- **Characters:** hats, coats and hair get wet (wet shader on clothing), coats and scarves switch on automatically in cold weather unless the player locks an outfit; snow settles on shoulders and hats.

### Vehicles in weather

| Condition | Effect |
|---|---|
| Wet roads | Grip multipliers above; longer braking; aquaplaning in deep puddles at speed |
| Snow | Grip loss; **tire chains** ($15 at any gas station, equip in 5 s) cut the loss by 70% but cap speed at 35 mph |
| Cold start (below -5 °C) | 1 to 3 cranking attempts; choke animation; engine misfires for 30 seconds; fuel use +15% until warm |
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
# Camera {.major}

Both views are first-class. The toggle is instant (a 0.25-second blend), works on foot, in cover, in vehicles and in most cutscene-free mission beats, and remembers a separate preference for on-foot and in-vehicle play.

| Mode | On foot | In vehicle | Default FOV | Notes |
|---|---|---|---|---|
| **First person (FP)** | Eye camera on the head bone with stabilised head motion; full body visible (look down to see feet and hands) | Cockpit view with working gauges (speedometer, fuel needle, temperature) and mirrors on High and Ultra | 75° (slider 60 to 110) | Iron-sight aiming; hands animate lockpicks, hotwiring and pickpocketing |
| **Third person (TP)** | Over the right shoulder (swap shoulder with one key); spring-arm camera with collision | Chase near, chase far, and hood/bumper views | 65° (slider 55 to 95) | Aiming pulls in to a tighter shoulder view |
| **Cinematic** (optional) | n/a | Movie-style cuts in long drives (one button, like a passenger's view) | Varies | Off by default; auto-drive to a waypoint in Classic Mode is allowed |

Rules:

- **Toggle:** V (keyboard), R3 click (gamepad), camera button (touch). Hold the toggle for the camera menu (shoulder swap, distance, FOV).
- **Missions** may suggest a view (for example FP inside the Lodge) but never force it outside a scripted cutscene.
- **Comfort:** FP has head-bob off by default on phones, optional on PC; a center dot appears automatically when the player turns quickly (section 24).
- **Collision:** the TP camera never clips through walls; in tight interiors it shortens to 1.2 m and raises 10 cm. If it cannot fit, it switches to FP and back when space allows.
- **Vehicles:** FP cockpit has head-look with the right stick or mouse while driving; it recenters after 1.5 seconds. TP chase camera leans into turns 4° and pulls back 10% at speed.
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
# Progression: Skills, Honor and Respect {.major}

## Reputation level (XP)

Renzo has a **Reputation** level from 1 to 50 during the story and **Prestige** ranks (Bronze, Silver, Gold, Marble) after 50. XP comes from missions (300 to 2,500), activities (50 to 600), crimes (10 to 200) and discoveries (25). Level curve: XP to next level = 800 + 220 x level. Story completion lands at about level 38; level 50 takes about 70 hours in total. Each level grants one skill point.

## Skill trees (5 trees, 8 skills each, 3 ranks each = 120 ranks; 49 points available by level 50, so players specialise until Prestige)

| Tree | Example skills (rank 1 / 2 / 3) |
|---|---|
| **Muscle** | Iron Jaw (+10/20/30% melee damage taken reduction), Heavy Hands (+15/30/45% melee damage), Second Wind (stamina regen +20/40/60%), Bruiser (finisher earlier), Intimidation (stop witnesses and shop clerks without violence) |
| **Marksman** | Steady Hands (sway -20/40/60%), Quick Reload (+15/30/45%), Gun Care (jams halved, then gone), Dead Eye Lite (one slowed-time aim of 3/5/7 s per fight; off in Classic difficulty), Drive-by Master |
| **Wheelman** | Field Mechanic (repair a car to 30/45/60% engine with a toolkit), Hotwire (-30/50/70% time), Fuel Economy (+10/20/30% range), Evasive Driver (police lose you faster), Bootlegger Turn |
| **Larceny** | Light Fingers (pickpocket meter -25/50/75% speed), Locksmith (lock levels 2/3/4), Cat Burglar (quieter footsteps), Safecracker, Fence's Friend (+5/10/15% sale prices) |
| **Silver Tongue** | Smooth Talker (bribe -15/30/45%), Haggler (shop prices -5/10/15%), Fixer (heat clears 20/40/60% faster), Charm (extra dialogue options), Godfather's Ear (racket income +5/10/15%) |

Respec: $5,000 at the Iron Saint Gym (Muscle, Marksman), Valli Motors (Wheelman), Lou's (Larceny) or Club Alabaster (Silver Tongue).

## Honor of the Oath

A visible meter from -100 to +100, shown as a small rosary medallion that turns from bright silver (high Honor) to tarnished black (low Honor).

| Gains Honor | Loses Honor |
|---|---|
| Sparing surrendering enemies (+2) | Killing civilians (-5) or police (-8) |
| Helping strangers in ambient events (+2 to +5) | Robbing small shopkeepers in friendly turf (-3) |
| Keeping your word in dialogue (+3 to +10) | Dealing narcotics (-15 per deal) |
| Protecting Little Calabria (+5 to +15) | Betraying a friend in a choice (-10 to -20) |
| Paying debts and tithes at Santa Lucella (+1 per $100, max +10 a week) | Breaking a promise to Rosa (-5) |

| Honor band | Effect |
|---|---|
| +60 to +100 (**Man of Honor**) | Neighbors hide Renzo from police (witness reports -50%); shop discounts 10%; the Ledger ending is possible |
| +20 to +59 | Small discounts; extra kind dialogue |
| -19 to +19 | Neutral |
| -20 to -59 | Shopkeepers nervous (prices +10%), but intimidation is easier |
| -60 to -100 (**Oathbreaker**) | Civilians flee on sight; police patrol your safehouse districts more; fear-based racket income +15% |

## Respect with the families

Each faction has a Respect value from -100 to +100.

| Tier | Respect | Effect |
|---|---|---|
| Enemy | -100 to -50 | Soldiers attack on sight; their businesses refuse you; they attack your rackets |
| Hostile | -49 to -10 | Warnings, then violence in their turf |
| Neutral | -9 to +24 | Business as usual |
| Friendly | +25 to +49 | Their fences pay +10%; jobs from their givers |
| Trusted | +50 to +79 | Their soldiers help nearby; their shops give 15% off; their heists open |
| Family | +80 to +100 | Their safehouses become yours; unique car and suit; their turf won't attack you in turf wars |

## Unlock schedule (story)

| Unlock | When |
|---|---|
| Fuel, melee, driving, radio | Act I, missions 1 to 3 |
| Heat, chop shop, pickpocketing, guns | Act I, missions 5 to 8 |
| Rackets, horse betting, boxing, heists, laundering, Paid Precinct | Act II |
| Properties, boats | End of Act II |
| Jukebox and numbers businesses, Rockabilly radio | Act III |
| Turf wars, safehouses, armor and bulletproof glass | Act IV |
| Grayrock Island, Civic Hall interiors | Act V |
| Full empire, Vesper Syndicate, live seasons | Epilogue |

# Economy

## Currencies

| Currency | Earned by | Spent on | Notes |
|---|---|---|---|
| **Dirty Cash** | Crime: robberies, heists, fencing, hijacks, racket collections | Guns, black-market goods, bribes, fences, chop-shop work | Can't buy property or legal businesses until laundered |
| **Clean Cash** | Laundering, legal businesses, races, boxing purses, horse betting wins, mission payments | Everything, including property and legitimate businesses | Both are shown on the HUD as one figure with a split bar |
| **Favors** | Completing jobs for a family (1 to 3 per job, max 10 held per family) | Calling in help: a crew for a turf fight, a heat fix, a rare car, a lower heist split | Non-tradeable; capped to prevent hoarding |
| **Medallions** (cosmetic only) | Achievements, seasonal challenges, collectibles | Cosmetic items in the season catalog | Cannot be bought with real money; not convertible to cash |

There is **no premium currency**. Real-money support (section 29) unlocks cosmetics directly and never touches the cash economy.

## Laundering

| Method | Fee | Limit | Unlock |
|---|---|---|---|
| Teddy's laundromats | 30% | $5,000 a day | Mission 22 |
| Your own businesses | 15% | Each business launders up to 3x its daily legal income | Owning a business |
| Club Alabaster | 20% | $15,000 a day | Brancati Trusted |
| Racecourse "winning tickets" | 10% | $25,000 a week | Act III |
| Westside banks (post-story, risky) | 5% | $100,000 a week, with a 5% weekly audit chance that freezes funds | Ledger or Don ending |

## Income sources and balance

Earn-rate targets in Clean Cash per real hour of play, after expenses, for a competent player:

| Source | Type | Early (Act I to II) | Mid (Act III to IV) | Late / post-story | Repeat limits |
|---|---|---|---|---|---|
| Story missions | Active | $1,500/h | $4,000/h | n/a | Once |
| Odd jobs (taxi, deliveries, tow truck, gas attendant) | Active, legal | $600/h | $800/h | $900/h | None (low pay) |
| Racket collections | Active route | $1,000/h | $4,500/h | $9,000/h | Once per in-game day per racket |
| Store robberies | Active crime | $1,200/h | $1,500/h | $1,500/h | Store restocks after 2 in-game days |
| Burglary and fencing | Active crime | $1,500/h | $3,000/h | $4,500/h | Fence daily cash limits |
| Car theft to order (chop shop Wishlist) | Active | $1,800/h | $3,500/h | $5,500/h | Wishlist refreshes daily (6 cars) |
| Truck hijacks and smuggling | Active | n/a | $5,000/h | $8,000/h | Cooldowns per route |
| Street races | Active skill | $800/h | $2,500/h | $6,000/h (pink slips) | Entry fees |
| Boxing circuit | Active skill | $1,000/h | $2,000/h | $3,000/h | One card per in-game night |
| Bounties | Active | n/a | $3,000/h | $6,500/h | Board refreshes daily |
| Heists | Active, planned | $3,000/h | $8,000/h | $15,000 to $25,000/h | Cooldown 1 real day per heist after first clear |
| Gambling (cards, dice, horses) | Chance | Negative expected value (house edge 2 to 15%) | same | same | Table limits |
| Businesses (passive) | Passive | n/a | $2,000 per real hour across all | up to $12,000 per real hour | Safe caps (below) |
| Turf tax | Passive | n/a | $500/h | $3,000/h | Scales with districts held |

Design target: a story-only player ends the story with about $180,000 net worth; a heavy post-story player reaches $1,000,000 at about 60 to 80 hours and $5,000,000 (all properties and cars) at about 200 hours.

## Price tables

**Everyday (period-true flavor):** coffee $0.10, newspaper $0.05, payphone $0.10, tram $0.15, diner meal $0.50 to $2, haircut $1.50, shoe shine $0.25, cigarettes $0.25, movie ticket $0.75, gasoline $0.24 to $0.38 per gallon.

**Big items (scaled for play):**

| Item | Price range |
|---|---|
| Hat | $8 to $60 |
| Suit (off the rack / tailored / bespoke) | $65 / $250 / $900 to $2,500 |
| Shoes | $12 to $180 |
| Haircut and shave styles | $1.50 to $25 |
| Pistols and revolvers | $35 to $65 |
| Shotguns and rifles | $60 to $380 |
| Submachine guns | $280 to $650 |
| Used cars | $400 to $2,500 |
| New cars (dealer) | $1,800 to $9,500 |
| Luxury and exotic cars | $12,000 to $45,000 |
| Car repair (full) | $40 to $600 |
| Respray / new plates | $100 / $150 |
| Engine upgrades (stage 1 / 2 / 3) | $400 / $1,200 / $3,500 |
| Armor plating (1 / 2 / 3) | $1,500 / $4,000 / $9,000 |
| Bulletproof glass | $6,000 |
| Safehouse apartments | $6,000 to $25,000 |
| Businesses | $8,000 to $250,000 |
| Mansion (Bayside Heights) | $400,000 |

## Sinks

| Sink | Typical spend |
|---|---|
| Fuel, repairs, tickets, tolls | $50 to $400 per real hour of driving |
| Bribes, Paid Precinct, judges | $2,500 to $15,000 per week |
| Laundering fees | 5 to 30% of dirty income |
| Business upkeep (wages, rent, protection to the family that holds the turf) | 20 to 35% of gross |
| Hospital and bail | $100 to $2,600 per incident |
| Weapons, ammo, armor | $200 to $2,000 per week |
| Car building, cosmetics, suits, property upgrades | Open-ended prestige |
| Tribute ("the envelope") to your family boss | 10% of racket income until you lead a family |
| Tithes to Santa Lucella (Honor) | Optional |

## Anti-inflation measures

1. **Safe caps:** passive income piles up in each business safe, capped at 8 real hours of income. Players must visit (or send a crew for a 10% fee) to collect.
2. **Laundering friction:** dirty cash is plentiful; clean cash is what buys property, so fees and daily limits gate the late game.
3. **Diminishing returns:** repeat activities pay 100% / 80% / 60% / 50% for the 1st to 4th run inside one in-game day.
4. **Turf pressure:** rival families and live-season antagonists raid businesses; protection, upgrades and defenses cost money.
5. **Upkeep scales with empire size:** each additional business adds 2% upkeep to all others (max +30%).
6. **Prestige sinks** with no cap: bespoke suits, rare paint, mansion décor, car collections, charity at Santa Lucella.
7. **Fixed prices**, not dynamic: no in-game market for players to speculate on (no trading in single-player).
8. **Telemetry guardrails** (section 30): alert if median net worth at a given playtime drifts more than 25% from the design curve; tune payouts in live config (KV) without a client update.

# Properties, Rackets and the Family Hub

## Safehouses and properties

| Property | District | Price | Features |
|---|---|---|---|
| Rooms over Forno Valli | Little Calabria | Free (story) | Save, wardrobe, bed |
| Valli Motors | Little Calabria | Free (story) | 4-car garage, repair bay, hub (section 15.4) |
| Pier Row walk-up | Pier Row | $6,000 | Save, wardrobe, 1 garage |
| Eastgate row house | Eastgate | $9,000 | Save, 2 garages |
| Neon Row apartment | Neon Row | $18,000 | Save, wardrobe, gun locker, phone |
| Garment Mile loft | Garment Mile | $22,000 | Save, 4-car freight elevator garage |
| Marigold ranch house | Marigold Flats | $25,000 | Save, 3 garages, pool |
| Lake Marigold cabin | Countryside | $30,000 | Save, boat dock, fishing |
| Bayside Heights mansion | Bayside Heights | $400,000 | 10-car garage, crew quarters, office, upgrades |

## Rackets and businesses

Rackets are illegal income tied to turf; businesses are legal fronts that launder and earn clean income. Each has upgrades (security, staff, stock), a safe, and a risk of raids.

| Business | Type | Price | Base income per in-game day | Upgrades | Unlock |
|---|---|---|---|---|---|
| Forno Valli (Rosa's) | Legal | Story | $40 | Delivery van | Act I |
| Newsstand protection (x6) | Racket | Takeover | $60 each | n/a | Act II |
| Wire room (bookmaking) | Racket | $12,000 | $600 | Lookouts, extra phones | Act II |
| Jukebox route | Racket | Story | $350 | More diners | Act III |
| Numbers bank | Racket | Story | $800 | Runners, counting room | Act III |
| Gas station (x9) | Legal | $15,000 to $35,000 | $150 to $400 | Repair bay, diner counter | Act II |
| Diner | Legal | $14,000 | $200 | Jukebox, late hours | Act II |
| Barbershop | Legal | $8,000 | $120 | Backroom card game | Act II |
| Laundromat | Legal front | $10,000 | $100 | Launders x5 | Act II |
| Trucking company | Legal / smuggling | $60,000 | $900 | Hidden compartments | Act III |
| Club Alabaster share / your own club | Legal + gambling | $120,000 | $2,000 | Casino backroom, headliners | Act IV / post-story |
| Car dealership | Legal + chop shop | $90,000 | $1,200 | Sells your stolen cars re-plated | Post-story |
| Speakeasy-style after-hours bar | Racket | $40,000 | $700 | Card room | Act III |
| Construction company | Legal + bid rigging | $250,000 | $3,000 | City contracts | Post-story, Ledger or Don ending |
| Racehorse stable | Legal + fixing | $150,000 | Race winnings | Jockeys, trainers | Post-story |

Raids: each racket has a weekly raid chance (police or rivals) from 5% to 30% based on Notoriety and turf. Defending a raid is a 2 to 5-minute combat activity; ignoring it loses the safe and closes the business for an in-game day. Paid Precinct and guards reduce raids.

## Laundering and accounting screen

The **Ledger Book** (the in-game business screen) shows each business's income, upkeep, safe contents, laundering capacity and raid risk. Players can set a "skim" (take more, risk an audit from your boss) or "pay tribute" settings that move Respect.

## The family hub

**Valli Motors** (Acts I to III) and the **Circolo Aurora** social club (Act II onward, then the mansion after the story) work as the family's camp: a home base where the crew lives between missions.

- **Crew:** Gino, Tavi, Rocco and up to six recruited soldiers hang out, play cards, fix cars and talk; 300+ lines of ambient hub dialogue change with story progress, season and the player's Honor.
- **Kitty:** the player donates to a shared pot that pays for hub upgrades: a better kitchen (meals refill health), a gun rack, a radio, a pool table, a map room (heist planning), a lookout (warns of raids). Crew morale rises when the kitty is fed and falls when friends die or Renzo ignores them.
- **Crew jobs:** crew members offer small hub missions (help Tavi strip a car, take Gino fishing, drive Rocco to a race) that unlock their perks: Tavi repairs cars for free, Rocco sends a getaway car, Gino gives racing tips.
- **Sunday dinner** with Rosa once a week (in-game) restores full health and gives Honor +2 when attended.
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
# Side Content and Endless Play {.major}

The story is 24 hours; the city should last years. Post-story content is built from **systemic activities** (replayable with variation) plus **authored content** delivered in live seasons (section 19).

## Strangers and side missions

At launch: **24 Strangers** (named characters with 3 to 6-mission side stories, about 12 hours in total) and **80 one-off side missions**. Strangers appear as a hat icon on the map once their trigger is met.

| Stranger | Where | Story (missions) | Reward |
|---|---|---|---|
| Doc Benny Szabo | Pier Row back room | A struck-off surgeon patching up mobsters; get his license back (4) | Back-room clinic, cheaper healing |
| Pearl Dumont | Club Alabaster | Her escape fund and an old flame from Chicago-style syndicate days (5) | Headliner for your club, intel discounts |
| Mrs. Esposito | Little Calabria | A widow's lost wedding ring leads into a pawnshop fraud (3) | Honor +10, a family recipe (health meal) |
| The Professor | Lanternland | An old con man teaches card cheating and the shell game (4) | Card-cheat perk in poker |
| Sgt. Hollis | Eastgate | Renzo's army buddy with shell shock; fishing trips and a rescue (4) | Hollis as a crew sniper |
| Father Ianni's Orphans' Fund | Santa Lucella | Raise money for the parish; collections, a charity boxing night (3) | Sanctuary everywhere; Honor +15 |
| Mickey Dunn, the Photographer | Neon Row | Crime-scene photos for the papers; reach scenes before the cops (5) | Camera upgrade, photo-mode filters |
| Bayline Holdouts | Little Calabria and Eastgate | Help families threatened by surveyors (6) | Neighborhood Respect, Honor |
| The Pigeon Fancier, Signor Lotti | Little Calabria rooftops | Rooftop pigeon racing (4) | Your own coop and racing birds |
| Moonshine Brothers | Lake Marigold | Country moonshine runs with police on back roads (5) | Moonshine business |
| (14 more in the content plan) | | | |

## Repeatable activities

| Activity | Description | Pay or reward | Unlock |
|---|---|---|---|
| Taxi driver | Albrecht taxi fares; tips for speed and smooth driving | $5 to $40 a fare | Act I |
| Tow truck | Tow broken-down and illegally parked cars | $20 to $60 | Act I |
| Gas attendant | Short shifts pumping gas at your stations | $10 a shift + tips | Own a station |
| Delivery runs | Bakery, newspapers, milk, laundry routes at dawn | $15 to $50 | Act I |
| Racket collections | Visit every racket, collect, settle trouble | Racket safes | Act II |
| Smuggling runs | Cigarettes, liquor, furs between fences; fog bonus | $300 to $4,000 | Act II |
| Truck hijacks | Intercept trucks on routes | $500 to $6,000 | Act II |
| Car Wishlist | Steal to order for chop shops | $500 to $15,000 | Act I |
| Burglary nights | Case and rob homes | $150 to $3,000 | Act I |
| Fishing | Pier fishing at Seagull Pier and Pier Row; boat and lake fishing at Lake Marigold; 18 species (striped bass, bluefish, flounder, lake trout, perch, a legendary "Old Bishop" sturgeon); sell to the fish market or cook at the hub | $1 to $400 a fish; legendary catches are collectibles | Act I (rod $8) |
| Hunting (upstate) | Duck hunting in the Lake Marigold marshes and deer in the woods with a hunting license ($5) in season; poaching out of season is a crime; pelts and meat sell at the general store | $5 to $120 | Act III |
| Pigeon racing | Train and race homing pigeons from your rooftop coop; bet on races | Purses $50 to $2,000 | Stranger |
| Boxing circuit | Fight cards at the Iron Saint Gym and the Orpheum; throw fights for bigger money | $200 to $5,000 | Act II |
| Street races | Sprint, circuit, drag, checkpoint and country-road races; pink slips | $100 to cars | Act II |
| Bounties | Bail bondsman's board (skips), family contracts, and FCOR wanted men (post-story) | $500 to $12,000 | Act III |
| Turf wars | Take and hold districts | Territory and tax | Act IV |
| Heists | Prep plus finale (below) | $10,000 to $150,000 | Act II |
| Assassination contracts | Pearl's contracts with style bonuses (quiet, accident, public) | $2,000 to $15,000 | Act III |
| Boat races and harbor runs | Speedboat races; rum-run style escapes from the harbor patrol | $200 to $3,000 | Act II |
| Dynamic world events | Below | Varies | Post-story |

## Heists

Heists use a board at the hub: choose the approach, recruit a crew (driver, gunman, safecracker, inside man; each has a cut from 5 to 20% and a skill rating), do 2 to 4 prep missions (steal the getaway car, buy uniforms, case the building, bribe the guard), then the finale.

| Heist | Location | Approaches | Prep missions | Take (before crew cut) | Unlock |
|---|---|---|---|---|---|
| The Duquesne Armored Car | Marble Row | Tram crash / roadblock | 2 | $12,000 | Act II (story) |
| The Textile Exchange Payroll | Garment Mile | Stealth night / loud lunch-hour | 3 | $25,000 | Act III |
| Marigold Park Race Day | Racecourse | Fix a race / rob the counting room | 3 | $40,000 | Act III |
| Pellham Field Air Cargo | Airfield | Hijack the truck / board the plane | 3 | $55,000 | Act IV |
| Hotel Regina Jewel Ball | Neon Row | Disguise as waiters / roof drop | 4 | $70,000 | Post-story |
| The Porto Vero Mint Train | Rail line | Derail / board moving train | 4 | $110,000 | Post-story |
| Grayrock Payroll Ferry | Bay | Pirate the ferry / inside man | 3 | $85,000 | Post-story |
| Westside Mercantile Vault (replay) | Marble Row | Tunnel / parade cover | 4 | $150,000 | Post-story |
| Seasonal heists | Varies | Varies | 2 to 4 | $40,000 to $120,000 | Live seasons |

Heist rules: replayable with a 1 real-day cooldown; elite challenges (no alarms, under time, no kills) pay +25%; crew members can be wounded or arrested, which costs Favors to fix.

## Territory control and turf wars

The city has **48 blocks** grouped into the 12 districts. Each block has an owner (a family, the player's family, or neutral), a racket list and a defense rating.

- **Taking a block:** start trouble (rob, intimidate, or destroy a rival racket), win the street fight against 2 to 4 waves of defenders, and hold the block's key building for 60 seconds. The block flips to you; its rackets pay you.
- **Holding:** rivals counterattack on a weekly cycle; a war map shows threat levels; you defend in person (2 to 5 minutes) or assign soldiers (Favors and money) with a success chance from defense upgrades.
- **Turf tax:** each owned block pays $40 to $200 per in-game day into the Ledger Book.
- **Story end states:** the endings set which family holds what in January 1959 (section 4.8).
- **Family Feud** monthly live event: all rivals push at once for a weekend; holding everything earns seasonal cosmetics.

## Races

| Race type | Count at launch | Notes |
|---|---|---|
| City sprint | 10 | Point to point through traffic |
| Circuit | 6 | Laps around districts; closed streets |
| Drag | 4 | Eastgate strip; clutch and shift timing |
| Checkpoint (Bay Loop) | 4 | Choose your route |
| Country road | 5 | Lake Marigold hills and the covered bridge |
| Boat | 4 | Harbor and lake |
| Pink-slip | Any of the above | Win their car, lose yours |

Weather variants for all races; weekly leaderboard per race (section 19).

## Bounties

The **Bail Bondsman** in Marble Row posts 5 bounties daily (skips, alive pays double), families post contracts on rivals, and post-story the FCOR posts "Most Wanted" outlaws from the Vesper Syndicate. Targets have hideouts, bodyguards, schedules (find them through tips from shoeshine men, bartenders and newsboys) and escape behavior (cars, rooftops, boats).

## Dynamic world events (post-story)

| Event | Frequency | What happens |
|---|---|---|
| Armored car on the move | Daily | A Duquesne Strongbox runs a route; hit it for $3,000 to $8,000 |
| Rival collection | Daily | A rival collector does his rounds in your turf; rob him |
| Gang war spillover | Every 2 to 3 days | Two rival crews fight; join either side for Respect |
| Police raid on your racket | Weekly | Defend or bribe |
| Mob funeral | Weekly | Procession; snipers; a chance for revenge or a truce |
| Bank holiday | Monthly | Banks closed; fences pay double for cash |
| Blackout | During thunderstorms | A district goes dark; alarms off |
| Ship in harbor | Weekly | A freighter with valuable cargo docks for an in-game day |
| Gas war | Monthly | Station prices crash; hijack a tanker for profit |
| The Feast of Santa Lucella | Yearly (late summer) | Procession, food stalls, carnival games, a festival race |

# Mini-games, Collectibles and Achievements

## Mini-games

All gambling is **simulated**: played only with in-game money, which can never be bought with real money or cashed out. No chips or currency are for sale (section 25).

| Mini-game | Where | Rules | Stakes |
|---|---|---|---|
| Five-card draw poker | Backroom games in Neon Row, the hub, barbershops | AI opponents with tells and personalities; 2 to 5 players | $5 to $5,000 buy-ins |
| Blackjack | Club backroom casinos | Standard rules, dealer stands on 17 | $5 to $1,000 |
| Scopa | Social clubs, Little Calabria | Traditional Italian card game (public domain rules) | $1 to $200 |
| Craps | Alleys and backrooms | Street craps and table craps | $1 to $2,000 |
| Morra | Social clubs | Italian hand game of guessing totals | $1 to $100 |
| Bocce | Circolo Aurora court, parks | 1 v 1 or teams | $5 to $500 |
| Pool | Bars and the hub | 8-ball and straight pool; physics-based | $5 to $1,000 |
| Boxing | Iron Saint Gym, the Orpheum | Rhythm of jab, block and dodge; 3 to 10 rounds | Purses and side bets |
| Horse betting | **Marigold Park Racecourse** (flat racing), **Sea Lantern Downs** (harness racing upstate), and illegal wire rooms | 120 fictional horses with form, jockeys and odds; win/place/show, exacta, daily double | $2 to $10,000 |
| Arm-wrestling | Bars | Tap timing | $5 to $200 |
| Darts | Irish bars in Pier Row | 301 | $5 to $200 |
| Pinball and shooting gallery | Lanternland | Score attack | Tickets for prizes |
| Fishing and pigeon racing | Section 17 | | |

## Collectibles

| Set | Count | Where | Reward |
|---|---|---|---|
| Ledger front pages | 60 | Newsstands, bins, offices | Each reveals world lore; full set: "Ink-Stained" fedora |
| 78 rpm records | 40 | Jukeboxes, shops, homes | Unlock songs on the in-car radio "Your Records" station |
| Matchbooks | 75 | Every bar, club, hotel and diner | Full set: Club Alabaster VIP membership |
| Saint medallions | 30 | Churches, shrines, rooftops | Honor +1 each; full set: health +10% |
| Wanted posters | 25 | Police stations, post offices | Unlock special bounties |
| Hidden stashes | 20 | Behind loose bricks, under piers | $500 to $5,000 each |
| Hubcaps (rare models) | 25 | Junkyards, crashed cars | Unique wheel styles |
| Legendary fish | 10 | Waters around the city | Trophy room items |
| Postcards (scenic spots) | 30 | Photograph landmarks in photo mode | Photo filters |

## Achievements (in-game, 60 at launch; selection)

| Achievement | Requirement |
|---|---|
| Welcome Home | Finish Mission 1 |
| Full Service | Refuel at all 9 stations |
| Running on Fumes | Reach a gas station with less than 1% fuel |
| Smoke Signals | Drive a black-smoking car 1 mile without it dying |
| Two Faces | Switch camera views 100 times |
| Silent Oath | Complete Mission 24 (be made) |
| Man of Honor | Reach Honor +100 |
| Oathbreaker | Reach Honor -100 |
| The Ledger | See the secret ending |
| Every Ending | See all four endings |
| Sunday Driver | Finish an act in Classic Mode |
| Chop Chop | Complete 50 Wishlist cars |
| Hot Plates | Change plates to lose heat 10 times |
| Untouchable | Escape 5-badge heat |
| Paid in Full | Bribe 100 cops |
| Clean Money | Launder $1,000,000 |
| Kingpin | Own every business |
| Turf King | Hold all 48 blocks at once |
| Old Bishop | Catch the legendary sturgeon |
| Knockout Artist | Win 20 boxing matches by knockout |
| Photo Finish | Win a race by under 0.1 s |
| Snowbound | Win a race in a blizzard |
| Feast Day | Attend the Feast of Santa Lucella |
| Completionist | 100% collectibles |

If the game later ships on Steam or consoles, the same list maps to platform achievements.

# Live Operations

## Weekly content calendar

| Day (real) | Beat |
|---|---|
| Monday | New chop-shop Wishlist "specials"; weekly challenges reset (5 challenges, Medallion rewards) |
| Tuesday | Double pay on one activity type (rotates: races, heists, bounties, collections) |
| Wednesday | Featured race with a weekly leaderboard |
| Thursday | "The Wire": a special bounty from the FCOR or a family |
| Friday | Fight Night card at the Iron Saint Gym |
| Saturday | Big Race Day at Marigold Park (special horses, boosted purses) |
| Sunday | Sunday dinner bonus at the hub; Santa Lucella charity event |

Weekly content is configuration (KV), not code: new combinations of existing systems, new Wishlists, new leaderboards and new challenge text can ship without a client release.

## Seasons (12 weeks each)

Each season has: a 6 to 10-mission story chapter, a new heist, 2 new Strangers, 4 to 6 new cars, a cosmetic catalog (Medallions, free), a seasonal event, a weather theme and a radio update (new DJ segments and 10 new commissioned songs).

| Season | Real timing | Theme | Content highlights |
|---|---|---|---|
| S1 "Out-of-Towners" | Launch +0 | The Vesper Syndicate arrives | Hotel Regina heist; Vesper turf war; 4 cars |
| S2 "Boardwalk Summer" | +12 weeks | Lanternland and the beach | Boat races, Feast of Santa Lucella, heatwave events |
| S3 "Harvest of Knives" | +24 weeks | Upstate moonshine and the racetrack | Country races, Sea Lantern Downs heist, hunting season |
| S4 "Snowbound" | +36 weeks | Winter and the holidays | Blizzard heist, holiday events, snow races |
| Year 2 | +1 year | 1960: a new decade, new cars, a mayoral election you can rig | New district **Isola Verde** (island resort and casino), Election heist |
| Year 3 | +2 years | 1961: the space-age look arrives | Optional co-op "Crews" (section 28), Pellham Field expansion |

## Live-ops roadmap (first 24 months after launch)

| Month | Release | Notes |
|---|---|---|
| 0 | Launch (S1) | Story complete, 24 Strangers, 8 heists |
| 1 | Patch 1.1 | Fixes, tuning from telemetry, photo-mode postcards sharing |
| 3 | S2 | Summer |
| 4 | Patch 1.2 | Additional languages (section 32), new difficulty options |
| 6 | S3 | Autumn |
| 8 | Desktop wrapper | Steam and itch.io release (Tauri) |
| 9 | S4 | Winter and holidays |
| 12 | Year 2 launch | Isola Verde district, 1960 cars |
| 15 to 21 | S6 to S7 | Election chapter, new heists |
| 24 | Year 3 | Co-op Crews beta (if the multiplayer gate in section 28 is met) |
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
# Content Rating, Legal and Original IP {.major}

## Rating and age gate

- **Rating target:** Mature 17+ (Blood, Intense Violence, Strong Language, Use of Alcohol and Tobacco, Simulated Gambling). IARC rating through each storefront when the game ships on one; on our own site, the label and descriptors are shown on the landing page and title screen.
- **Age gate:** a neutral date-of-birth screen before any gameplay or account creation (no hint of the required age; no "I am 17+" checkbox). Under 17: a polite refusal screen and a session cookie plus local flag that blocks re-entry for 24 hours. No data is stored about refused users beyond that flag. Accounts store only a "17+ confirmed" boolean and the confirmation date, not the birth date.
- **COPPA and children's privacy:** the game is not directed to children; anyone who enters an age under 13 gets no account, no analytics and no cookies beyond the refusal flag. If we learn an account belongs to a child, we delete it within 72 hours. GDPR: in the EU/UK, the age of digital consent varies (13 to 16), which our 17+ gate already exceeds.
- **Gambling:** simulated gambling only. No real-money purchase of chips or in-game money, no cash-out, no prizes of monetary value, no loot boxes or paid random rewards anywhere in the game.

## Original IP rules

| Rule | Detail |
|---|---|
| Names | Every person, family, gang, company, product, station, street, district and car is invented. A name-check list is maintained; names are searched against real organized-crime figures, companies and existing games before lock. |
| No real crime families | No real crime family, gangster, politician, police department or federal agency is depicted. The FCOR is fictional. Real historical events inspire plot beats only in general shape. |
| Inspirations | The three internal inspirations (section 1.5) are never named in the game, store pages, trailers, ads, social posts or press materials. We do not say "like [game]" in marketing; press may make comparisons on their own. |
| No copied assets | No ripped models, textures, sounds, music, UI, fonts, logos, maps or layouts. No mission recreations. No lookalike characters. |
| Trademarks to avoid | The titles and terms of well-known crime games and films (for example "Grand Theft Auto", "Mafia", "The Godfather", "Corleone", the fictional cities and protagonists of those works), real car makers and models, real gun makers and model names, real oil, beverage and tobacco brands. |
| Vehicles and guns | Original designs; avoid any real model's distinctive grille, badge, silhouette or trade dress, which car and gun makers actively protect. |
| Music and fonts | Section 21; fonts only under licenses that allow embedding in games (for example the SIL Open Font License) |
| Title | **Silent Oath** needs a full trademark check before launch: USPTO and EUIPO searches (classes 9, 28, 41), common-law and store searches, domain and social handles, and a lawyer's clearance opinion. File an intent-to-use application in the US once cleared. |
| Cultural review | An Italian-American cultural consultant reviews the script, names and depictions; a sensitivity read for every community shown |
| Contributors | Every contractor signs a work-for-hire and IP assignment; AI-generated assets are allowed only for placeholders or where the tool's license grants commercial rights and a human artist reworks them; the asset manifest records tool and license |

## Legal documents needed before beta

Terms of Service, Privacy Policy, Cookie notice (only strictly necessary cookies by default), EULA for the desktop wrapper, Perks terms (section 29), DMCA/takedown contact, and a data-deletion request flow.

# Save System, Accounts and Privacy

Players must never lose their place. Saving is automatic, local first, and synced to the cloud when signed in.

## What is saved

| Data | Notes |
|---|---|
| Story state | Act, mission, checkpoints, choices, Honor, Respect, endings seen |
| Player | Position (safehouse or last checkpoint on load), health, outfit, wardrobe, skills, XP |
| Economy | Dirty and Clean Cash, Favors, Medallions, businesses, safes, properties |
| Vehicles | Garage contents with fuel, damage, mods, plates |
| World | Turf ownership, Notoriety per district, collectibles found, Strangers progress, weather and date |
| Settings | Saved separately per device (graphics) and per account (controls, accessibility) |

**Format:** a versioned schema (`schemaVersion`), serialized with MessagePack, compressed with the browser's CompressionStream (gzip), typically 40 to 150 KB per save. Migrations run on load for older schema versions; saves are never silently discarded.

## Local saves (IndexedDB)

- **Autosave** after every mission, checkpoint, purchase over $1,000 and every 5 real minutes in free roam, rotating across 3 autosave slots.
- **Manual saves:** 5 slots per profile, at safehouses, the hub, or anywhere outside combat and missions (from the pause menu).
- **Quicksave:** 1 slot (F5) outside missions.
- Writes are atomic: write the new record, verify, then swap the "latest" pointer. A crash mid-write never corrupts the previous save.
- Persistent storage is requested (`navigator.storage.persist()`) so the browser doesn't evict saves; a warning shows if denied, recommending sign-in.
- **Export/import** a save file from settings (for guests and backups).

## Cloud accounts

| Sign-in option | Notes |
|---|---|
| Play as guest | Default; local only; "link account" later moves all saves to the cloud |
| Email magic link | No password to remember |
| Passkeys (WebAuthn) | Recommended; works on phone and PC |
| Google, Apple, Discord sign-in | OAuth; Apple required if ever shipped on iOS as an app |

Every account has 3 **profiles** (separate playthroughs), each with the slots above. Cloud keeps the last **10 revisions** per slot for 30 days.

## Sync and conflict handling

1. Each save carries `deviceId`, `revision` (incremented per save), `playtimeSeconds`, `parentRevision` and a content hash.
2. On launch and every autosave while online, the client pushes saves; the server accepts a save only if its `parentRevision` matches the cloud's latest (optimistic concurrency, enforced in a Durable Object per account to serialize writes).
3. **Conflict** (two devices played offline from the same parent): the game shows both versions side by side with a screenshot thumbnail, last mission, money, playtime and device name, and the player chooses. The other version is kept as a backup revision for 30 days. Never auto-delete.
4. **Session lock:** only one device plays a profile online at a time; opening a second device offers "Take over here" (the first device pauses and saves).
5. Offline play always works; sync resumes when online.

## Anti-cheat basics

Silent Oath is single-player, so cheating mostly hurts no one. We protect only what touches other players or live rewards:

- **Leaderboards** (races, heists): the server accepts runs with a signed run summary (checkpoint times, vehicle, inputs digest) and rejects impossible values (speed above the car's maximum, times below physical limits); top-100 entries store replays for spot checks.
- **Live rewards** (season Medallions, Perks items): granted by the server from server-tracked challenge events, rate-limited per hour.
- **Economy sanity:** cloud saves with impossible deltas (for example +$10,000,000 in 5 minutes) are flagged and excluded from leaderboards, not deleted.
- **Bots and abuse:** Cloudflare Turnstile on sign-in and account creation; rate limits per IP and account on the API.
- Players can mod or cheat in their own offline save; a "modified save" flag simply keeps them off leaderboards.

## Privacy

Minimal data: account id, sign-in method, email (if used), 17+ flag, saves, settings, purchases, and pseudonymous gameplay analytics (section 30). No ad trackers, no selling data, no third-party ad SDKs. Players can download all their data and delete their account in settings; deletion clears D1 rows and R2 objects within 30 days (backups roll off in 30 days).

# Technical Architecture and Performance

## Stack

| Layer | Choice | Why |
|---|---|---|
| Language and build | TypeScript (strict), Vite, pnpm workspaces | Fast dev server, code splitting, tree shaking |
| Renderer | three.js `WebGPURenderer` with TSL node materials; automatic WebGL 2 backend | One material system for both APIs |
| Physics | **Rapier** (`@dimforge/rapier3d-compat`, WASM) in a Web Worker | Fast, deterministic, has a ray-cast vehicle controller and character controller |
| ECS | bitECS (data-oriented, typed arrays) | Thousands of entities with low GC pressure |
| Navigation | recast-navigation-js (navmesh per cell), lane graph for traffic | Pedestrians, police and gangs |
| Dialogue | ink (inkjs runtime) | Branching dialogue with variables (Honor, Respect) |
| Audio | Web Audio API, AudioWorklet engine synth | Low latency, spatial audio |
| UI | Lightweight DOM UI (Preact) over the canvas for menus; HUD in WebGL | Accessible menus, fast HUD |
| Assets | glTF 2.0 with meshopt compression and KTX2 (Basis Universal) textures; Opus audio | Small downloads, GPU-ready textures |
| Workers | Physics worker, streaming/decoding worker, AI worker (pathfinding), save worker | Keep the main thread for rendering and input |
| Storage | IndexedDB (saves), Cache API and OPFS (asset cache) | Instant second launch, offline play |
| Backend | Cloudflare Workers (Hono router), D1, R2, KV, Durable Objects, Turnstile, Analytics Engine | Cable already runs on Cloudflare |
| Hosting | Cloudflare (static assets on Workers or Pages), custom domain under the Game by Cable site | One platform, global CDN |

**Cross-origin isolation:** COOP and COEP headers are set so SharedArrayBuffer is available for zero-copy transforms between the physics worker and the renderer. If isolation is unavailable, the game falls back to message passing.

## Runtime architecture

```
Main thread:   input -> game loop (fixed 60 Hz logic, variable render) -> ECS systems
               -> render (three.js) -> HUD/UI
Physics worker: Rapier world, vehicles, character controllers; shares transforms via SAB
Stream worker:  fetch cells, decode meshopt/KTX2, build GPU-ready buffers
AI worker:      navmesh queries, traffic lane planning, police dispatcher
Save worker:    serialize, compress, IndexedDB writes, cloud sync
```

ECS systems run in a fixed order each tick: Input, Camera, PlayerControl, Vehicle, Weapons, AI decision, Animation, Physics sync, Weather, Audio, Streaming, Mission scripting, UI.

## World streaming

- The city is split into **256 m cells**; each cell has 3 versions: full (LOD0/1 meshes, collision, navmesh, props), proxy (merged LOD2 meshes), and impostor (billboard atlas for skyline).
- Load radius: full within 1 cell (desktop) of the player; proxy to 3 cells; impostors beyond. At driving speed the radius biases in the direction of travel (predictive loading using velocity x 6 seconds).
- Interiors load on approach to doors (prefetch at 30 m).
- Each cell has a budget: under 3 MB compressed download, under 6,000 draws of instanced props merged into under 120 draw calls.
- First playable download: under 25 MB (engine, Little Calabria, Renzo, first car). Full city cached on disk: about 600 to 900 MB, fetched as needed.

## Performance budgets per quality tier

| Budget | Low | Medium | High | Ultra |
|---|---|---|---|---|
| Frame time target | 33.3 ms (30 fps) | 33.3 / 16.7 ms | 16.7 ms (60 fps) | 16.7 ms or less |
| Draw calls (scene) | 250 | 600 | 1,200 | 2,000 |
| Visible triangles | 400,000 | 1.2 M | 3 M | 6 M |
| GPU texture memory | 256 MB | 512 MB | 1 GB | 1.5 to 2 GB |
| JS heap | 300 MB | 450 MB | 700 MB | 900 MB |
| WASM physics memory | 64 MB | 96 MB | 128 MB | 160 MB |
| Active rigid bodies | 150 | 300 | 500 | 800 |
| Animated characters (full rig) | 25 | 50 | 90 | 140 |
| Characters as impostors / crowd LOD | 30 | 60 | 120 | 200 |
| Active vehicles | 15 | 30 | 55 | 75 |
| Shadow casters | Sun only | Sun + 2 | Sun + 4 | Sun + 8 |
| Streaming radius (full detail) | 1 cell | 1 cell | 2 cells | 2 cells |
| Main-thread CPU per frame | 10 ms | 9 ms | 8 ms | 8 ms |

Techniques to hit the budgets: GPU instancing for all repeated props and crowds, merged static meshes per cell, LOD with screen-size switching, octahedral impostors for distant buildings and trees, baked lighting for static geometry, texture arrays and trim sheets, frustum and occlusion culling (cell portals plus a coarse GPU occlusion pass on WebGPU), animation LOD (update far characters at 15 Hz or less), and dynamic resolution scaling.

## Asset pipeline

1. Author in Blender (models), Substance or Material Maker / Quixel-style scanned workflows (materials), with CC0 and owned scans.
2. Export glTF; a Node pipeline (`gltf-transform`) runs: dedupe, weld, meshopt simplification for LODs, meshopt compression, KTX2 (UASTC for normals, ETC1S for color) and writes a per-cell bundle.
3. Lightmaps baked in Blender (Cycles) per cell and interior; probes exported as spherical harmonics.
4. A manifest (JSON) lists every asset with hash, size, license and source; content-hashed filenames on R2 allow infinite CDN caching.
5. CI fails a build if any cell or asset breaks its budget.

## Backend on Cloudflare

| Service | Use |
|---|---|
| Workers (Hono) | REST API: `/auth/*`, `/saves/*`, `/profile`, `/leaderboards/*`, `/liveops/config`, `/perks/redeem`, `/telemetry` |
| D1 | Accounts, profiles, save metadata (revision, hash, playtime), entitlements (Perks cosmetics), leaderboard entries, challenge progress |
| R2 | Save blobs (`saves/{account}/{profile}/{slot}/{revision}.bin`), replays, game assets (CDN) |
| KV | Live-ops config: weekly calendar, double-pay events, Wishlists, weather seed, feature flags, economy multipliers |
| Durable Objects | One per account: serializes save writes and the session lock; later, multiplayer rooms (section 28) |
| Turnstile | Bot protection on sign-in |
| Analytics Engine | Telemetry events (section 30) |
| Cron Triggers | Weekly rotations, leaderboard resets, data-retention cleanup |

API rules: JSON over HTTPS, JWT session tokens (short-lived) with refresh tokens in HttpOnly cookies, per-route rate limits, schema validation (zod) on every request, idempotency keys on writes.
# Multiplayer (Later, Optional)

Silent Oath launches single-player. Multiplayer is a Year 3 option with a go/no-go gate: at least 50,000 monthly active players, server costs under 15% of support revenue, and a stable single-player game.

| Mode | Description | Tech |
|---|---|---|
| Co-op Crews (2 to 4) | Heists and turf wars together; host's world | WebRTC data channels, host-authoritative; Durable Object as signaling and room state |
| Shared leaderboards and ghosts | Race ghosts, heist times | Already in scope at launch (replays in R2) |
| Postcards and photo sharing | Share photo-mode shots and spawn links | Launch feature |
| Persistent open world (MMO-style) | Not planned | Too costly for the browser and the budget |

Design rules for later co-op: no player-versus-player griefing in free roam, cosmetic-only rewards stay fair, and the save model keeps each player's progress in their own world.

# Monetization

**Free to play. No pay-to-win, ever.** Real money buys only cosmetics or supports the creator. Nothing sold affects money, weapons, stats, cars' performance, heat, or story access.

| Option | What players get | Price (guide) | Rules |
|---|---|---|---|
| **Cable Perks tie-in** | Cable Perks members get a monthly cosmetic drop (a Marble car finish, a charcoal three-piece suit, a "Channel C" TV easter egg at the hub), early beta access and a supporter badge on leaderboards | Included with Cable Perks | Linked by redeeming a Perks code in the game account; server-validated, single-use per account |
| Founder's Pack (one-time) | A set of period cosmetics (hat, suit, paint, horn tune), name in the credits | $14.99 | Available until launch +3 months |
| Cosmetic packs | Themed outfits and paint (for example "Neapolitan Summer", "Neon Row Nights") | $2.99 to $7.99 | Direct purchase, shown before buying; no random items |
| Season Supporter | Extra cosmetic track in each season (the free track stays complete) | $4.99 per season | All gameplay content stays free |
| Donations / tip jar | Thanks and a badge | Any amount | Optional |

**Never:** loot boxes or random paid rewards, paid currency, paid cash or XP boosters, paid weapons, paid car performance, energy timers, ads that interrupt play, data selling.

**Payments:** Cable Perks currently runs on manual payments (Cash App, Venmo, PayPal) and an emailed code. The game keeps that path through code redemption (codes stored hashed in D1, one use per account), and adds a payment processor with automatic refunds, sales tax and receipts (Stripe Checkout or a merchant of record such as Paddle or Lemon Squeezy) before cosmetic packs go on sale. All purchases require a signed-in 17+ account.

**Revenue model target (indicative):** 2 to 4% of monthly actives paying an average of $6 per month; cost floor (Cloudflare Workers Paid plan, R2 egress-free storage, D1) stays under $200 per month until 100,000 monthly actives.

# Analytics

Privacy-respecting, first-party telemetry to Cloudflare Analytics Engine. Pseudonymous ids, no third-party trackers, consent prompt where required (EU/UK), and an opt-out in settings.

| Event group | Examples |
|---|---|
| Session | Start, end, device tier, fps percentiles, load times, crashes (error + stack) |
| Funnel | Age gate passed, first mission start and finish, every mission start/fail/complete with time and checkpoint |
| Systems | Camera mode time share, fuel run-outs, car wrecks by cause, heat escapes, deaths by cause |
| Economy | Income by source, spend by sink, net worth at playtime milestones |
| Content | Activity starts and completions, Strangers progress, heist approaches, ending chosen |
| Accessibility | Settings used (aggregated) |

| KPI | Target |
|---|---|
| Age-gate-to-play conversion | 90% |
| Mission 1 completion | 80% of starters |
| Day 1 / 7 / 30 retention | 40% / 18% / 8% |
| Story completion | 25% of players who finish Act I |
| Crash-free sessions | 99.5% |
| Median first-load to playable | Under 20 s on broadband |
| p95 frame time on target tier | Within 10% of budget |

# QA and Testing

| Layer | Tooling | What |
|---|---|---|
| Unit tests | Vitest | ECS systems, economy math, fuel and damage formulas, save migrations |
| Integration | Vitest plus a headless game harness (no rendering) | Mission scripts run start to finish with bots; economy simulations over 100 hours |
| End-to-end | Playwright (Chromium, Firefox, WebKit) with GPU-enabled runners | Boot, age gate, sign-in, save/load, mission 1 smoke test, screenshot diffs of key views |
| Performance | Scripted benchmark drives (a fixed route through 6 districts in each weather) on a device lab | Fails CI if p95 frame time regresses more than 10% |
| Device matrix | Physical: a mid Windows laptop (Iris Xe), a GTX 1060 PC, M1 MacBook Air, iPhone 12 and 15, a Snapdragon 778G Android, a Galaxy S23; cloud: BrowserStack for browser versions | Every release candidate |
| Save safety | Fuzzed save files, power-cut tests (kill the tab mid-write), conflict scenarios across 2 devices | Zero corrupted saves is a release gate |
| Playtests | Weekly internal; monthly external (Cable Perks members first, under NDA in alpha) | Fun, difficulty, comprehension, motion sickness |
| Accessibility | Checklist per section 24; tests with colorblind and one-handed players | Before beta |
| Backend | Wrangler local tests, Miniflare, load test for 5,000 concurrent saves per minute | Before open beta |

Bug triage: severity S1 (crash, save loss, blocker) to S4 (cosmetic); no S1 or S2 at launch.

# Localization

| Phase | Languages | Scope |
|---|---|---|
| Launch | English | Full VO and text |
| Launch +4 months | Italian, Spanish (Latin America), Portuguese (Brazil), French, German | Subtitles and UI |
| Year 2 | Polish, Turkish, Japanese, Korean, Simplified Chinese | Subtitles and UI, pending data |

Rules: all strings in ICU MessageFormat files keyed by id (`mission.m01.obj.drive_home`), no concatenated strings, room for 35% text expansion, fonts with full Latin Extended (CJK fonts streamed on demand). Story Italian lines (Rosa, Nonna Filomena) stay in Italian with subtitles in every language. A localization QA pass per language checks truncation and context. Radio songs are not translated; DJ links are subtitled.

# Risk Register

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| 1 | **Browser realism ceiling.** Browsers cannot match native AAA open-world games: no hardware ray tracing in WebGPU, lower memory limits (mobile Safari tabs can be killed around 1 to 1.5 GB), limited multithreaded rendering, shader compile hitches, and slower asset streaming | High | High | Be honest in marketing (show real captures only). Get closest with baked GI and lightmaps, light probes, impostors, aggressive LOD and cell streaming, instancing, KTX2, pre-warmed pipelines, dynamic resolution, and tiered quality. Ultra targets strong PCs; phones get the Low tier by design |
| 2 | Scope: an open world plus 24-hour story is large for a small team | High | High | Vertical slice gate; systemic content over hand-made; cut list prepared (Grayrock Island, boats, 2 heists) |
| 3 | Performance on phones (thermal throttling, memory) | High | Medium | Low tier, 30 fps cap, battery saver, smaller cells, early device testing from week 4 |
| 4 | Trademark conflict on "Silent Oath" | Medium | High | Clearance before any public use; subtitle fallback |
| 5 | Too close to inspirations (look, names, missions) | Medium | High | IP rules (section 25), legal review of key art and trailers, originality review of all names |
| 6 | Save loss or sync bugs | Medium | Very high | Atomic writes, revisions, conflict UI, fuzz tests, export |
| 7 | WebGPU fragmentation (browser versions, driver bugs) | Medium | Medium | WebGL 2 fallback path always tested; feature detection; blocklist for bad drivers |
| 8 | Music rights mistakes | Low | High | Commission-only plus verified public domain; license files in repo; no Content ID |
| 9 | Age-gate and privacy compliance | Low | High | Neutral gate, minimal data, legal review before beta |
| 10 | Monetization too weak to fund live ops | Medium | Medium | Low-cost Cloudflare stack, Cable Perks tie-in, cosmetic packs, a desktop release on Steam |
| 11 | Motion sickness in first person | Medium | Medium | Comfort options (section 24) tested in playtests |
| 12 | Depiction of Italian-Americans seen as stereotyping | Medium | Medium | Cultural consultant, warm and specific characters, no slurs, no accents as jokes |
| 13 | Content capacity of an AI-assisted solo creator | High | High | Clear specs (this GDD), small task tickets, automated tests, contract artists and VO for what code cannot do |
| 14 | Cheating on leaderboards | Medium | Low | Server checks and replay review |

# Team and Tooling

The realistic setup is **Cable as creative director and producer, AI coding agents for most engineering under clear tickets, and contractors for art, animation, audio and voice**, growing as revenue allows.

| Role | Phase 1 (slice) | Alpha to launch | Source |
|---|---|---|---|
| Creative director / producer | Cable | Cable | In-house |
| Engineering (engine, gameplay, backend) | AI coding agent plus 1 part-time senior web graphics contractor for reviews | Add 1 to 2 gameplay engineers (contract) | Contract |
| Technical artist (pipeline, shaders, lighting bakes) | 1 part-time | 1 full-time | Contract |
| Environment artists | 1 | 3 to 4 | Contract / outsourcing studio |
| Character artist | 1 (Renzo, 3 NPC kits) | 2 | Contract |
| Vehicle artist | 1 (2 cars) | 2 | Contract |
| Animator / mocap cleanup | 1 part-time | 2 | Contract |
| Writer / narrative designer | Cable plus 1 contract writer | 1 to 2 | Contract |
| Composer and music producers | 1 for slice | 4 to 6 commissioned artists | Contract |
| Sound designer | 1 part-time | 1 | Contract |
| VO actors | 3 (Renzo, Rosa, Gino) | 12 main, 40 supporting | Contract |
| QA | Automated plus Cable | 2 testers plus Perks playtesters | Contract |
| Legal (trademark, privacy, contracts) | Trademark search | Ongoing | Firm |
| Cultural consultant | n/a | 1 | Contract |

**Tools:** GitHub (repo, issues, Actions CI), Blender, Substance or open alternatives (Material Maker), RealityScan/Meshroom for scans, Rokoko/Move AI for mocap, iPhone face capture, Reaper for audio, ink/Inky for dialogue, Figma for UI, Cloudflare (Workers, D1, R2, KV), BrowserStack, Sentry-compatible error reporting via Workers.

# Production Roadmap {.major}

## Phases and milestones

| Phase | Weeks (from start) | Goal | Exit criteria |
|---|---|---|---|
| 0. Setup | 1 to 2 | Repo, CI, tooling, budgets | Empty game boots on all target browsers; CI green |
| **1. Vertical slice** | 3 to 18 | One district at final quality with core systems | Slice checklist below passes; 30 testers rate fun 4/5+ |
| 2. Alpha | 19 to 52 | All systems, whole map greyboxed, Acts I to III playable | Feature complete; all 70 missions scripted in greybox |
| 3. Beta | 53 to 78 | Content complete, art pass, VO, localization pipeline | Content complete; perf budgets met on all tiers; no S1 bugs |
| 4. Launch | 79 to 84 | Polish, certification of legal items, marketing | Release candidate; trademark cleared; servers load-tested |
| 5. Live ops | 85+ | Seasons every 12 weeks | Section 19 roadmap |

## Phase 1: Vertical slice scope

| Area | In the slice |
|---|---|
| World | **Little Calabria** (about 6 cells, 0.4 km²) at final quality, with Santa Lucella, Forno Valli, Valli Motors, Halo Gasoline, 8 enterable interiors, and greybox edges of Pier Row |
| On foot | Walk, jog, sprint, crouch, vault, climb low ledges, enter and exit cars, melee (jab, cross, hook, block, dodge), one pistol |
| Driving | 2 cars (Albrecht Regent, Vanterpool Hauler) plus traffic; damage states; fuel with one station and jerry cans |
| Camera | **First-person and third-person toggle** on foot and in cars, with comfort options |
| World systems | **Day/night cycle** and **weather** (clear, overcast, light and heavy rain, fog, thunderstorm) with wet shaders and puddles; 60 pedestrians with schedules; basic police (heat 1 and 2) with a call box |
| Missions | **3 missions:** *Off the Boat*, *Bread and Butter*, *Protection Money* |
| Save and accounts | IndexedDB autosave and manual slots; guest play; email magic-link and passkey sign-in; cloud sync with conflict UI |
| Platforms | Desktop Chrome, Edge, Firefox, Safari; Android Chrome and iPhone Safari with touch; gamepad |
| Quality | Low, Medium and High tiers (Ultra in Alpha) |
| Audio | Engine sounds for 2 cars, footsteps, punches, gun, 1 radio station with 6 tracks, district ambience, rain |

## Engineering task breakdown (for an AI coding agent)

Each task is one pull request: small, testable, with acceptance criteria. Do them in order within an epic; epics E1 to E3 first, then the rest can overlap.

| ID | Task | Acceptance criteria |
|----|----------------------------|--------------------|
| **E0** | **Repo and tooling** | |
| E0.1 | Create the pnpm workspace under `games/silent-oath/` (structure below), TypeScript strict, ESLint, Prettier, Vitest, Playwright | `pnpm i && pnpm test && pnpm build` pass in CI |
| E0.2 | GitHub Actions: lint, typecheck, unit, build, Playwright smoke on Chromium | PRs blocked on red CI |
| E0.3 | Vite app with COOP/COEP headers in dev and in `wrangler.toml` | `crossOriginIsolated === true` in the browser |
| E0.4 | Deploy preview per branch to Cloudflare (Workers static assets) | Each PR posts a preview URL |
| **E1** | **Engine core** | |
| E1.1 | Renderer bootstrap: `WebGPURenderer` with WebGL 2 fallback, feature detection, resize, device pixel ratio cap | Renders a test scene on WebGPU and forced WebGL 2 |
| E1.2 | Fixed-timestep game loop (60 Hz logic, interpolated render) | Logic tick stable within 1% under 30 to 144 Hz displays |
| E1.3 | bitECS world, component registry, system scheduler with the fixed order in section 27 | Unit tests for scheduling order |
| E1.4 | Input layer: keyboard/mouse (pointer lock), Gamepad API, touch (virtual stick, buttons), action map with remapping | Same action events from all devices; remap persists |
| E1.5 | Quality tier benchmark and settings store (Low/Med/High) with dynamic resolution | Tier auto-selected; resolution scales to hold target |
| E1.6 | Debug overlay: fps, frame time, draw calls, triangles, memory, cell id | Toggle with F3 |
| **E2** | **Physics and characters** | |
| E2.1 | Rapier in a worker; SharedArrayBuffer transform sync; fallback to postMessage | 500 bodies at 60 Hz with under 2 ms main-thread cost |
| E2.2 | Kinematic character controller: walk/jog/sprint/crouch, slopes, steps, stamina | Speeds match section 9 table |
| E2.3 | Vault and ledge climb (up to 2.1 m) with animation hooks | Works on tagged geometry |
| E2.4 | Animation: glTF skeleton, blend tree for locomotion, IK feet, retargeting for NPCs | No foot sliding over 5 cm in tests |
| E2.5 | Melee combat (jab, cross, hook, block, dodge, stamina, finisher) and 1 pistol with recoil and aim assist per device | Fight 3 enemies in Mission 3 |
| **E3** | **Camera** | |
| E3.1 | Third-person spring-arm camera with collision, shoulder swap, aim zoom | No wall clipping in the slice interiors |
| E3.2 | First-person camera with full body, head stabilisation, FOV slider | Toggle in under 0.25 s; feet visible |
| E3.3 | Vehicle cameras: cockpit (gauges), chase near/far, hood; head-look recentering | All work in both cars |
| E3.4 | Comfort settings: head-bob, shake, vignette, center dot | Settings apply live |
| **E4** | **Vehicles** | |
| E4.1 | Rapier ray-cast vehicle with handling profiles (JSON) for 2 cars | Top speed and 0-60 within 5% of section 16 table |
| E4.2 | Enter/exit, carjack, lockpick and hotwire mini-games | Steal a parked car start to finish |
| E4.3 | Damage model: component health, states (smoke white/black, fire, disabled), panel deformation by vertex displacement | States trigger at section 16 thresholds |
| E4.4 | Fuel: tank, consumption formula, gauge, sputter and stall, jerry cans, gas station pump interaction with attendant | Car stalls at 0; refuel restores |
| E4.5 | Engine audio (RPM/load loops), tire, impact, misfire sounds | Pitch tracks RPM smoothly |
| **E5** | **World and streaming** | |
| E5.1 | Cell format (glTF + meshopt + KTX2 + manifest) and the `gltf-transform` pipeline script | One command builds all cells; budgets enforced |
| E5.2 | Streaming worker: predictive cell loading, LOD switching, impostors | No hitch over 50 ms while driving the loop |
| E5.3 | Little Calabria art integration with baked lightmaps and probes | Meets High tier budget |
| E5.4 | Interiors with door streaming (8 interiors) | Enter without a loading screen over 1 s |
| E5.5 | Traffic lane graph, traffic lights, 20 AI cars | No car stuck for 60 s in a 30-minute soak test |
| **E6** | **Time and weather** | |
| E6.1 | Sky and sun (physically based), time-of-day controller, street lights switching on at dusk | 48-minute day; lights on at dusk |
| E6.2 | Weather state machine (Markov, section 6.5) and blending | Transitions take 3 to 6 minutes, no pops |
| E6.3 | Rain particles, wet shader, puddle mask with fill and dry, splashes, wipers | Puddles form and dry over in-game hours |
| E6.4 | Fog (height and volumetric by tier), thunder and lightning | Fog cuts spotting range |
| E6.5 | Weather effects on grip and NPCs (umbrellas, shelter) | Grip multipliers as specified |
| **E7** | **AI** | |
| E7.1 | Navmesh per cell (recast) and pedestrian schedules (4 archetypes) | 60 pedestrians follow schedules for an in-game day |
| E7.2 | Witness and call-box reporting; heat levels 1 and 2; police on foot and in cars | Stopping the witness prevents heat |
| E7.3 | Enemy melee AI (3 collectors) | Mission 3 fight is beatable on all difficulties |
| **E8** | **Missions and narrative** | |
| E8.1 | Mission scripting framework (TypeScript state machines with objectives, checkpoints, fail states) | Restart from checkpoint works |
| E8.2 | ink dialogue runtime with subtitles and Honor/Respect variables | Branch test passes |
| E8.3 | Missions 1 to 3 implemented with VO placeholders | Each completable on keyboard, gamepad and touch |
| E8.4 | Newspaper (quest log) and payphone UI | Start missions from the newspaper |
| **E9** | **Save and accounts** | |
| E9.1 | Save schema v1, MessagePack + gzip, IndexedDB atomic writes, autosave triggers, 3 autosaves + 5 manual + quicksave | Killing the tab mid-save never corrupts the last save |
| E9.2 | Worker API (Hono): auth (magic link, passkeys), sessions, Turnstile | Sign-in works on desktop and phones |
| E9.3 | D1 schema (accounts, profiles, saves, entitlements) with migrations; R2 save blobs | Migrations run in CI |
| E9.4 | Sync with optimistic concurrency in a per-account Durable Object; conflict UI | Two-device conflict test passes |
| E9.5 | Age gate, privacy settings, data export and delete | Under-17 blocked; delete removes all rows and blobs |
| **E10** | **UI, audio, polish** | |
| E10.1 | HUD (health, heat, minimap, money, fuel dial), pause menu, settings with accessibility options | All options in section 24 that apply to the slice |
| E10.2 | Radio station (6 tracks, DJ lines), ambience, mixer with ducking | Ducking under dialogue |
| E10.3 | Performance pass to hit Low/Med/High budgets on the device matrix | p95 within budget |

## Recommended repository structure

The game lives in the private monorepo `chasebdillard-ai/game-by-cable` under `games/silent-oath/` (other Game by Cable titles sit beside it under `games/`). Inside that folder:

```
games/silent-oath/
  apps/
    game/                 # Vite + TypeScript client
      src/
        main.ts
        core/             # loop, ecs, scheduler, events, settings
        render/           # renderer bootstrap, materials (TSL), post, sky, weather fx
        input/            # devices, action map, remapping, touch UI
        camera/           # fp, tp, vehicle cams, comfort
        physics/          # worker bridge, rapier world, character, vehicle
        gameplay/         # combat, stealth, crime, heat, fuel, damage, economy
        ai/               # pedestrians, police, gangs, traffic, navmesh
        world/            # streaming, cells, interiors, time of day, weather sim
        missions/         # mission framework + m01..m70 scripts
        narrative/        # ink runtime glue, stories/*.ink
        audio/            # mixer, engine synth, radio
        ui/               # Preact menus, HUD, newspaper, ledger, map
        save/             # schema, migrations, indexeddb, sync client
        net/              # api client, auth
        workers/          # physics.worker.ts, stream.worker.ts, ai.worker.ts, save.worker.ts
      public/
      index.html
      vite.config.ts
  services/
    api/                  # Cloudflare Worker (Hono): auth, saves, leaderboards, liveops
      src/
      migrations/         # D1 SQL migrations
      wrangler.toml
  packages/
    shared/               # types, save schema (zod), constants shared by client and API
    data/                 # vehicles.json, weapons.json, economy.json, weather.json, missions.json
  tools/
    asset-pipeline/       # gltf-transform scripts, KTX2, LOD, budgets check
    bake/                 # Blender lightmap/probe bake scripts
  assets-src/             # source art (Git LFS) and the asset manifest with licenses
  docs/
    gdd/                  # this GDD: markdown sources (src/), build script, PDF
    adr/                  # architecture decision records
  .github/workflows/
```

## Coding conventions

- **TypeScript strict** everywhere (`strict`, `noUncheckedIndexedAccess`); no `any` without a comment explaining why.
- **Data-driven design:** tunable numbers (vehicle stats, prices, weather probabilities, damage thresholds) live in `packages/data/*.json` validated by zod schemas, never hard-coded in systems; the GDD tables are the source for the first values.
- **ECS discipline:** components are plain data (typed arrays); systems are pure functions over queries; no gameplay logic in rendering code.
- **No allocations in hot loops:** reuse vectors and matrices; pool particles, projectiles and NPCs.
- **Workers:** anything over 2 ms that does not touch the GPU goes to a worker.
- **Naming:** `camelCase` variables and functions, `PascalCase` types and components, `kebab-case` file names, mission ids `m01` to `m70`, string ids `domain.area.key`.
- **Tests:** every system with math (fuel, damage, economy, heat) has unit tests; every mission has a headless completion test.
- **Commits and PRs:** Conventional Commits (`feat:`, `fix:`, `perf:`, `docs:`); one task id per PR (`E4.4`); PR description includes acceptance criteria and a screen capture for visual changes.
- **Performance budgets in CI:** asset and cell budgets fail the build; the benchmark drive fails on regressions over 10%.
- **Docs:** decisions go in `docs/adr/` (one page each); the GDD in `games/silent-oath/docs/gdd/` is updated in the same PR when a design number changes.
- **Licenses:** every third-party asset or library is listed with its license in `assets-src/manifest.json` or `THIRD_PARTY.md`.

## Milestone dates (if work starts in January 2027)

| Milestone | Target |
|---|---|
| Phase 0 done | Mid-January 2027 |
| Vertical slice | End of April 2027 |
| Alpha | End of December 2027 |
| Beta (closed for Cable Perks, then open) | June 2028 |
| Launch | August 2028 |

Dates assume the team in section 34 and should be reset after the vertical slice, when real velocity is known.

# Launch and Marketing Plan

## Positioning

**Silent Oath, a Game by Cable original:** a free 1950s open-world crime saga that runs in your browser, on PC and phone. Marketing never names other games; it shows the city, the cars, the camera toggle and the story.

## Using Cable's reach

| Channel | Plan |
|---|---|
| Cable apps (web, TV, Roku, Android) | A "Game by Cable" tile and banner; on TVs, a QR code that opens the game on a phone or PC |
| A Cable channel | A 24/7 "Silent Oath TV" channel: trailers, devlogs, soundtrack radio stream, and a classic crime-film night using public-domain 1940s and 1950s films (each title's public-domain status verified before airing) |
| Cable Perks | Closed beta access, monthly cosmetics, founder badge |
| Cable's X account and posters | Marble-and-charcoal key art, weekly devlog clips, "Postcards from Porto Vero" (in-game photos) |
| Soundtrack | Radio stations streamed on Cable and as playlists (we own the masters) |

## Beats

| When | Beat |
|---|---|
| After trademark clearance | Announce with a teaser (city at golden hour, the oath ceremony candle), landing page with email sign-up and the age gate |
| Vertical slice | Devlog series begins (every 2 weeks): driving, fuel, weather, camera toggle |
| Alpha | Gameplay trailer (captured in-engine on the High tier), creator preview program |
| Beta | Cable Perks closed beta, then open beta with save carry-over |
| Launch week | Launch trailer, Cable takeover (tile, channel, posters), streamer kit (streamer-safe music, overlays), press kit |
| Launch +1 to 3 months | Weekly events, Season 1 chapter, photo contests, Steam/itch wrapper at +8 months |

## Creator and community

Streamer-safe soundtrack, a creator code program for cosmetic packs (revenue share), a Discord server with mod tools and a 17+ rule, monthly community spotlights, and public roadmap updates.

## Launch KPIs

| KPI | 30-day target |
|---|---|
| Players passing the age gate | 150,000 |
| Signed-in accounts | 35% of players |
| Day 7 retention | 18% |
| Cable cross-traffic | 20% of new players from Cable surfaces |
| Paying supporters | 2% of monthly actives |

# Appendix: Glossary {.unnumbered}

| Term | Meaning |
|---|---|
| Badges | Heat levels (1 to 5) shown as police badges |
| Call box | Street police telephone used by witnesses to report crimes |
| Cell | 256 m x 256 m streaming tile of the world |
| Clean / Dirty Cash | Laundered vs. criminal money |
| FCOR | Federal Commission on Organized Racketeering (fictional) |
| Honor of the Oath | Visible morality meter, -100 to +100 |
| Hub | Valli Motors and the Circolo Aurora, the family's home base |
| Ledger Book | Business management screen |
| Notoriety | How recognized Renzo is in a district |
| Respect | Standing with each family, -100 to +100 |
| Tier | Graphics quality preset: Low, Medium, High, Ultra |
| Wishlist | Daily chop-shop steal-to-order list |
