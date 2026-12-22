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
