# All Elite Wrestling pack — sources

Fan-made recreation for WrestleWorld 2027 (owner's decision). Roster and champions as of 2026-12-28; champions are what has **aired on TV** (taped results that have not aired are not applied).

- Roster: https://www.allelitewrestling.com/roster (accessed 2026-12-28)
- Champions (as of December 29, 2026, with win dates/events): https://en.wikipedia.org/wiki/List_of_current_champions_in_All_Elite_Wrestling (accessed 2026-12-29)
- Worlds End 2026 results (Dec 19, live PPV): https://www.allelitewrestling.com/news/aew-worlds-end-results-december-19-2026 and https://comicbookclique.com/wrestling-news/aew-worlds-end-2026-results (accessed 2026-12-29)
- Dynamite Holiday Bash (Dec 23, live): https://wrestlingnews.co/aew-news/aew-dynamite-results-december-23-2026-holiday-bash-chicago/ (accessed 2026-12-29)
- Collision Holiday Bash (taped Dec 23, aired Dec 26; no title matches): https://www.postwrestling.com/2026/12/27/aew-collision-holiday-bash-tbs-title-match-set-for-new-years-smash-new-level-targets-young-bucks and https://solowrestling.com/us/new/151382-aew-collision-december-26-2026-coverage-and-results (accessed 2026-12-29)
- Roster factions/teams: https://www.allelitewrestling.com/roster (accessed 2026-12-28)

Wrestler sprites are original pixel art generated from the roster data (billed height/weight where published; blank otherwise) with colours sampled from the official roster photos; the photos are not part of this repo. Game ratings and movesets are derived by formula — they are not real statistics.

Belts are cut-outs of owner-supplied belt photos (background removed, cropped; belts/*.webp; the photos themselves are not committed); a belt with no photo yet is a clearly marked generic placeholder. Logos (logo.png, shows/*.png) are the promotion's own marks, used on the owner's decision.

Champions as aired (2026-12-28): AEW World Championship: MJF; AEW Women's World Championship: Mercedes Moné; AEW World Tag Team Championship: Matt Jackson & Nick Jackson; AEW World Trios Championship: Swerve Strickland & Kofi & Austin Creed; AEW Continental Championship: Jon Moxley; AEW International Championship: Kazuchika Okada; AEW National Championship: Ilja Dragunov; AEW TNT Championship: Darby Allin; AEW TBS Championship: Queen Aminata; AEW Women's World Tag Team Championship: Jamie Hayter & Alex Windsor.

Taped but not aired: none. Dynamite and the PPVs are live; the Dec 26 Collision (taped Dec 23) has aired and had no title matches; the next show is the live New Year's Smash Dynamite (Jan 1, 2027: MJF vs Takeshita, Queen Aminata vs Megan Bayne, Ilja Dragunov vs Brody King) — not applied.

Left out: "Mr. Brodie Lee" (memorial profile on the roster page; his son Mr. Brodie Lee Jr is in). The roster page gives no billed heights/weights, so every build is the default for the division.

**Owner files (2026-12-29):** AEW logo (`logo.png`, black background cut out; `logo-mat.png` = the same mark in canvas grey), AEW Dynamite and AEW Collision show logos (`shows/`) — the promotion's own marks, used on the owner's decision — and one photo per belt cut out (background removed, cropped, straightened) into `belts/*.webp`: Continental from the clean photo A (B carries maker watermarks across the plates), Women's World from photo A (already cut out), National from the top belt of the two-belt photo, TNT/TBS with the loose strap ends erased; TNT flagged as a replica photo, Women's Tag flagged as a likely AI render. The two preset rings (Dynamite, Collision) follow the owner's photos of the real rings. None of the photos are in this repo.

## Look references (hand-matched sprites)

Each wrestler's sprite (skin tone, hair, facial hair, build, ring gear, mask, tattoos, entrance attire) was set by eye from this photo (accessed 2026-12-29); the photos are not part of this repo.

- Chris Sabin: https://www.allelitewrestling.com/imgproxy/Q8eE7iLxqZqcw2i2MyD3TdcVvc8BME8pXCbUE4RF4Gw/rs:fit:1200:0:0/g:ce/q:90/aHR0cHM6Ly9zdG9yYWdlLmdvb2dsZWFwaXMuY29tL2FsbGVsaXRld3Jlc3RsaW5nLWNvbS1wcm9kLzIwMjYvMDgvMjEvNTk3ZDliN2YtNjkyMy00YmM5LTg0ODYtM2MxYmU3MmJjMDJhLmpwZw.jpg

AEW roster photos are waist-up portraits: skin tone, hair, facial hair, tattoos, upper gear, masks and entrance attire are matched by eye to each photo (and checked against the wrestler's known appearance); trunks/tights, kneepads and boots follow each wrestler's usual ring gear and are the least certain part of each look.

billed heights from each wrestler's Cagematch profile (cagematch.net) where the roster page has none

## Finishers, signature moves & movesets (added 2026-12-29)

Real move names are shown in matches; each is animated by the closest move in the game's own library (new library entries added for Swanton 450, 630 senton, short-arm lariat (Rainmaker), sunset-flip powerbomb (Code Red), package piledriver, electric chair driver (One-Winged Angel), fireman's carry knee (GTS family) and curb stomp).
Sources (accessed 2026-12-29): the wrestler's Cagematch profile ("Signature moves" + "Wrestling style"), the promotion's roster page text already in `tools/real-packs/aew.roster.json`, and for champions/top names (`tools/real-packs/picks.mjs`) December 2026 match reports (promotion results pages, Cageside Seats, Wrestling Inc., F4W, PWMania, Fightful, Slam Wrestling).

| Wrestler | Finisher(s) in game | Source |
|---|---|---|
| AR Fox | Foxcatcher/450 Splash | [Cagematch](https://www.cagematch.net/?id=2&nr=9160) |
| Aaron Solo | Double Underhook Facebuster | [Cagematch](https://www.cagematch.net/?id=2&nr=9087) |
| Ace Austin | The Fold | [Cagematch](https://www.cagematch.net/?id=2&nr=17405) |
| Action Andretti | Argentine Neckbreaker | [Cagematch](https://www.cagematch.net/?id=2&nr=25588) |
| Adam Cole | Panama Sunrise / The Boom | [Cagematch](https://www.cagematch.net/?id=2&nr=7142) |
| Adam Page | Buckshot Lariat / Deadeye | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=11161) |
| Adam Copeland | Spear / Edgecution | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=932) |
| Alec Price | Guillotine Leg Drop/On the Block Bustah | [Cagematch](https://www.cagematch.net/?id=2&nr=23043) |
| Alex Reynolds | — | [Cagematch](https://www.cagematch.net/?id=2&nr=6215) |
| Alex Shelley | Sliced Bread #2 | [Cagematch](https://www.cagematch.net/?id=2&nr=352) |
| Alex Windsor | Libertine Driver / Sharpshooter | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=12199) |
| Andrade El Idolo | The DM | [Cagematch](https://www.cagematch.net/?id=2&nr=5596) |
| Angelico | Navarro Death Roll | [Cagematch](https://www.cagematch.net/?id=2&nr=8047) |
| Angelo Parker | Jagged Edge | [Cagematch](https://www.cagematch.net/?id=2&nr=2245) |
| Anna Jay | Queenslayer | [Cagematch](https://www.cagematch.net/?id=2&nr=22619) |
| Anthony Bowens | Mollywhop | [Cagematch](https://www.cagematch.net/?id=2&nr=14810) |
| Anthony Ogogo | Haymaker | [Cagematch](https://www.cagematch.net/?id=2&nr=23823) |
| Ariya Daivari | Magic Carpet Ride | [Cagematch](https://www.cagematch.net/?id=2&nr=4836) |
| Athena | O-Face | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=7588) |
| Austin Gunn | 3:10 to Yuma/Colt .45 | [Cagematch](https://www.cagematch.net/?id=2&nr=20024) |
| Austin Creed | Limit Break / Honor Roll Clothesline | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=4955) |
| Bandido | 21-Plex | [Cagematch](https://www.cagematch.net/?id=2&nr=16339) |
| Big Boom AJ | PowerBoom | [Cagematch](https://www.cagematch.net/?id=2&nr=30329) |
| Billy Gunn | Fame-Asser | [Cagematch](https://www.cagematch.net/?id=2&nr=1081) |
| Bishop Kaun | — | [Cagematch](https://www.cagematch.net/?id=2&nr=23470) |
| Blake Christian | Vanilla Choke Zero | [Cagematch](https://www.cagematch.net/?id=2&nr=21633) |
| Bobby Lashley | Spear / Hurt Lock | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=1194) |
| Brandon Cutler | TPK | [Cagematch](https://www.cagematch.net/?id=2&nr=4767) |
| Brian Cage | Drill Claw / Weapon X | [Cagematch](https://www.cagematch.net/?id=2&nr=4823) |
| Britt Baker D.M.D | Lockjaw | — (no source found: style moveset) |
| Brody King | Gonzo Bomb | [Cagematch](https://www.cagematch.net/?id=2&nr=18672) |
| Bryan Keith | Diamond Dust | [Cagematch](https://www.cagematch.net/?id=2&nr=16433) |
| Buddy Matthews | Curb Stomp | [Cagematch](https://www.cagematch.net/?id=2&nr=13088) |
| Carlie Bravo | Scissor Kick | [Cagematch](https://www.cagematch.net/?id=2&nr=23922) |
| Cash Wheeler | Shatter Machine | [Cagematch](https://www.cagematch.net/?id=2&nr=7159) |
| Chris Jericho | Judas Effect / Walls of Jericho | hand pick (match reports) |
| Chris Sabin | Cradle Shock | [Cagematch](https://www.cagematch.net/?id=2&nr=266) |
| Christian Cage | Killswitch | [Cagematch](https://www.cagematch.net/?id=2&nr=820) |
| Chuck Taylor | Awful Waffle | [Cagematch](https://www.cagematch.net/?id=2&nr=3828) |
| Clark Connors | Best Spear in the Biz | [Cagematch](https://www.cagematch.net/?id=2&nr=19930) |
| Claudio Castagnoli | Neutralizer / Giant Swing | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=257) |
| Colt Cabana | Chicago Skyline / Superman | [Cagematch](https://www.cagematch.net/?id=2&nr=994) |
| Colten Gunn | 3:10 to Yuma/Quickdraw | [Cagematch](https://www.cagematch.net/?id=2&nr=23125) |
| Dani Luna | Luna Landing | [Cagematch](https://www.cagematch.net/?id=2&nr=18539) |
| Daniel Garcia | Dragon Tamer | [Cagematch](https://www.cagematch.net/?id=2&nr=20642) |
| Dante Martin | Nose Dive | [Cagematch](https://www.cagematch.net/?id=2&nr=20610) |
| Darby Allin | Coffin Drop / Crucifix Driver | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=18849) |
| Darius Martin | Fly Bye | [Cagematch](https://www.cagematch.net/?id=2&nr=19862) |
| David Finlay | Overkill | [Cagematch](https://www.cagematch.net/?id=2&nr=12790) |
| Dax Harwood | Shatter Machine | [Cagematch](https://www.cagematch.net/?id=2&nr=12068) |
| Deonna Purrazzo | Venus de Milo | [Cagematch](https://www.cagematch.net/?id=2&nr=16263) |
| Dezmond Xavier | Broken Chains / Double-Flip Pelé Kick | [Cagematch](https://www.cagematch.net/?id=2&nr=18284) |
| Diamante | One in the Chamber | [Cagematch](https://www.cagematch.net/?id=2&nr=8526) |
| Don Callis | Callis Claw | [Cagematch](https://www.cagematch.net/?id=2&nr=199) |
| Dralistico | La Mística | [Cagematch](https://www.cagematch.net/?id=2&nr=10125) |
| Drew Kasper | Doomsday Cannonball | [Cagematch](https://www.cagematch.net/?id=2&nr=24302) |
| Dustin Rhodes | Final Reckoning | [Cagematch](https://www.cagematch.net/?id=2&nr=917) |
| Eddie Kingston | Uraken / Stretch Plum | [Cagematch](https://www.cagematch.net/?id=2&nr=902) |
| El Clon | Portal Bomb | [Cagematch](https://www.cagematch.net/?id=2&nr=10861) |
| Emi Sakura | Queen’s Gambit/Magistral Cradle | [Cagematch](https://www.cagematch.net/?id=2&nr=4629) |
| Evil Uno | Something Evil | [Cagematch](https://www.cagematch.net/?id=2&nr=2397) |
| Gabe Kidd | Leg-Trap Piledriver | [Cagematch](https://www.cagematch.net/?id=2&nr=16691) |
| Griff Garrison | Discus Forearm | [Cagematch](https://www.cagematch.net/?id=2&nr=18858) |
| HOOK | REDRUM | [Cagematch](https://www.cagematch.net/?id=2&nr=24607) |
| Harley Cameron | My Finishing Move | [Cagematch](https://www.cagematch.net/?id=2&nr=26957) |
| Hechicero | El Embrujo / Guillotina Tornado | [Cagematch](https://www.cagematch.net/?id=2&nr=9312) |
| Hikaru Shida | Katana / Falcon Arrow | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=9462) |
| Hologram | Portal Bomb | [Cagematch](https://www.cagematch.net/?id=2&nr=16560) |
| Hyan | Face-buster | [Cagematch](https://www.cagematch.net/?id=2&nr=21110) |
| Ilja Dragunov | D-Bomb / Torpedo Moskau | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=13179) |
| Isiah Kassidy | — | [Cagematch](https://www.cagematch.net/?id=2&nr=18653) |
| Jack Perry | Snare Trap / Running Knee | [Cagematch](https://www.cagematch.net/?id=2&nr=18237) |
| Jacob Kasper | Shooting Star Press / Basement Lariat | [Cagematch](https://www.cagematch.net/?id=2&nr=24303) |
| Jake Doyle | Into The Void | [Cagematch](https://www.cagematch.net/?id=2&nr=17694) |
| James Drake | Grit Your Teeth/Head & Shoulders DDT | [Cagematch](https://www.cagematch.net/?id=2&nr=10992) |
| Jamie Hayter | Hayterade / Falcon Arrow Backbreaker | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=18784) |
| Jay Lethal | Lethal Injection | [Cagematch](https://www.cagematch.net/?id=2&nr=61) |
| Jay White | Blade Runner | [Cagematch](https://www.cagematch.net/?id=2&nr=15782) |
| Jeff Jarrett | The Stroke | [Cagematch](https://www.cagematch.net/?id=2&nr=564) |
| John Silver | Spin Doctor | [Cagematch](https://www.cagematch.net/?id=2&nr=6959) |
| Johnny TV | The Superstation | [Cagematch](https://www.cagematch.net/?id=2&nr=1099) |
| Jon Moxley | Paradigm Shift / Bulldog Choke | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=3940) |
| Jordan Oliver | Clout Cutter / WALE Driver | [Cagematch](https://www.cagematch.net/?id=2&nr=20651) |
| Josh Alexander | C4 Spike | [Cagematch](https://www.cagematch.net/?id=2&nr=6021) |
| Josh Woods | Woods Lock / Chaos Theory | [Cagematch](https://www.cagematch.net/?id=2&nr=17750) |
| Juice Robinson | The Juice is Loose / Left Hand of God | [Cagematch](https://www.cagematch.net/?id=2&nr=10592) |
| Julia Hart | Hartless | [Cagematch](https://www.cagematch.net/?id=2&nr=24024) |
| Kamille | The Truth | [Cagematch](https://www.cagematch.net/?id=2&nr=20087) |
| Karen Jarrett | — | [Cagematch](https://www.cagematch.net/?id=2&nr=5451) |
| Katsuyori Shibata | Sleeper / PK | [Cagematch](https://www.cagematch.net/?id=2&nr=1202) |
| Kazuchika Okada | Rainmaker / Tombstone Piledriver | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=4324) |
| Keith Lee | Spirit Bomb | [Cagematch](https://www.cagematch.net/?id=2&nr=13732) |
| Kenny Omega | One-Winged Angel / V-Trigger | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=2906) |
| Kevin Knight | Crash Landing / UFO Splash | [Cagematch](https://www.cagematch.net/?id=2&nr=23592) |
| Kip Sabian | Sliced Bread #2 | [Cagematch](https://www.cagematch.net/?id=2&nr=14266) |
| Kofi | T.I.P. | hand pick (match reports) |
| Komander | Cielito Lindo | [Cagematch](https://www.cagematch.net/?id=2&nr=20089) |
| Konosuke Takeshita | Raging Fire / Driving Knee | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=13073) |
| Kota Ibushi | Kamigoye Knee Strike | [Cagematch](https://www.cagematch.net/?id=2&nr=4588) |
| Kris Statlander | Friday Night Fever / Area 451 | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=20328) |
| Kyle Fletcher | Sheer Drop Brainbuster / Grimstone | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=19255) |
| Kyle O'Reilly | Ankle Lock | [Cagematch](https://www.cagematch.net/?id=2&nr=4006) |
| Lance Archer | Blackout | [Cagematch](https://www.cagematch.net/?id=2&nr=1062) |
| Lee Johnson | Brain Dog | [Cagematch](https://www.cagematch.net/?id=2&nr=22366) |
| Lee Moriarty | Fang! / Border City Stretch | [Cagematch](https://www.cagematch.net/?id=2&nr=19517) |
| Leila Grey | Butterfly Facebuster | [Cagematch](https://www.cagematch.net/?id=2&nr=23927) |
| Lena Kross | Divine Intervention/Jackhammer | [Cagematch](https://www.cagematch.net/?id=2&nr=20330) |
| Lio Rush | Black Thunder | [Cagematch](https://www.cagematch.net/?id=2&nr=16322) |
| Luchasaurus | Extinction / Tar Pit | [Cagematch](https://www.cagematch.net/?id=2&nr=11924) |
| Luther | The Face Lifter | [Cagematch](https://www.cagematch.net/?id=2&nr=171) |
| MJF | Heatseeker / Salt Of The Earth | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=17012) |
| MVP | The Drive-By | [Cagematch](https://www.cagematch.net/?id=2&nr=561) |
| Mansoor | Moonsault | [Cagematch](https://www.cagematch.net/?id=2&nr=19588) |
| Marina Shafir | Mother’s Milk | [Cagematch](https://www.cagematch.net/?id=2&nr=20335) |
| Mark Briscoe | Jay Driller / Froggy Bow | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=110) |
| Mark Davis | Close Your Eyes And Count To Three | [Cagematch](https://www.cagematch.net/?id=2&nr=11545) |
| Mark Sterling | — | [Cagematch](https://www.cagematch.net/?id=2&nr=20745) |
| Marq Quen | — | [Cagematch](https://www.cagematch.net/?id=2&nr=15417) |
| Mason Madden | — | [Cagematch](https://www.cagematch.net/?id=2&nr=17990) |
| Matt Menard | Boston Crab | [Cagematch](https://www.cagematch.net/?id=2&nr=2243) |
| Matt Sydal | Shooting Star Press | [Cagematch](https://www.cagematch.net/?id=2&nr=1065) |
| Matt Jackson | Superkick / Pause And Effect | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=4739) |
| Maya World | Bridging Fall-Away Slam | [Cagematch](https://www.cagematch.net/?id=2&nr=27471) |
| Megan Bayne | Divine Intervention / Fate’s Descent | [Cagematch](https://www.cagematch.net/?id=2&nr=10084) |
| Mercedes Moné | Moné Maker / Statement Maker | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=10962) |
| Michael Nakazawa | Venom Tentacles | [Cagematch](https://www.cagematch.net/?id=2&nr=5475) |
| Mike Bailey | Ultima Weapon / Flamingo Driver | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=12214) |
| Mike Bennett | Death Valley Driver | [Cagematch](https://www.cagematch.net/?id=2&nr=14057) |
| Mina Shirakawa | Glamorous Driver | [Cagematch](https://www.cagematch.net/?id=2&nr=20432) |
| Mother Wayne | — | [Cagematch](https://www.cagematch.net/?id=2&nr=28679) |
| Mr. Brodie Lee Jr | — | [Cagematch](https://www.cagematch.net/?id=2&nr=31920) |
| Mustafa Ali | 450 Splash | [Cagematch](https://www.cagematch.net/?id=2&nr=7145) |
| Myron Reed | No Cap Splash | [Cagematch](https://www.cagematch.net/?id=2&nr=18458) |
| Máscara Dorada | Shooting Star Press | [Cagematch](https://www.cagematch.net/?id=2&nr=26536) |
| Místico | La Mística | [Cagematch](https://www.cagematch.net/?id=2&nr=2736) |
| Nick Jackson | Superkick / 450 Splash | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=4740) |
| Nick Wayne | Wayne’s World / ProdigyPlex | [Cagematch](https://www.cagematch.net/?id=2&nr=23867) |
| Nyla Rose | Beast Bomb | [Cagematch](https://www.cagematch.net/?id=2&nr=17025) |
| Orange Cassidy | Orange Punch / Beach Break | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=2813) |
| Ortiz | Fisherman’s Buster | [Cagematch](https://www.cagematch.net/?id=2&nr=12893) |
| PAC | Black Arrow / Brutalizer | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=3497) |
| Penelope Ford | Superbad Cutter | [Cagematch](https://www.cagematch.net/?id=2&nr=17027) |
| Persephone | Crucifix Powerbomb / Frog Splash | [Cagematch](https://www.cagematch.net/?id=2&nr=23621) |
| Peter Avalon | Marti-Knees | [Cagematch](https://www.cagematch.net/?id=2&nr=8148) |
| Preston Vance | Discus Lariat | [Cagematch](https://www.cagematch.net/?id=2&nr=20399) |
| Prince Nana | High Angle Double-Arm Suplex | [Cagematch](https://www.cagematch.net/?id=2&nr=734) |
| QT Marshall | QT Cutter | [Cagematch](https://www.cagematch.net/?id=2&nr=7870) |
| Queen Aminata | Off With Her Head / Queen's Crown | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=22688) |
| Rebel | — | [Cagematch](https://www.cagematch.net/?id=2&nr=14663) |
| Red Velvet | The Mix/The Final Slice | [Cagematch](https://www.cagematch.net/?id=2&nr=22271) |
| Ricochet | Spirit Gun / 630 Splash | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=3827) |
| Riho | Somato / Ranhei | [Cagematch](https://www.cagematch.net/?id=2&nr=9434) |
| Rocky Romero | Diablo Flying Armbar | [Cagematch](https://www.cagematch.net/?id=2&nr=254) |
| Roderick Strong | End of Heartache | [Cagematch](https://www.cagematch.net/?id=2&nr=31) |
| Ruby Soho | Destination Unknown | [Cagematch](https://www.cagematch.net/?id=2&nr=12698) |
| Rush | Bull’s Horns | [Cagematch](https://www.cagematch.net/?id=2&nr=8677) |
| Sammy Guevara | GTH / 630 | [Cagematch](https://www.cagematch.net/?id=2&nr=15284) |
| Samoa Joe | Coquina Clutch / Muscle Buster | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=676) |
| Satnam Singh | Spinning Crucifix Powerbomb / Chokeslam | [Cagematch](https://www.cagematch.net/?id=2&nr=25702) |
| Scorpio Sky | TKO | [Cagematch](https://www.cagematch.net/?id=2&nr=293) |
| Serena Deeb | Detox | [Cagematch](https://www.cagematch.net/?id=2&nr=3821) |
| Serpentico | Senton Atomico | [Cagematch](https://www.cagematch.net/?id=2&nr=10297) |
| Shane Taylor | Marcus Garvey Driver | [Cagematch](https://www.cagematch.net/?id=2&nr=2912) |
| Shawn Dean | The Deal | [Cagematch](https://www.cagematch.net/?id=2&nr=22365) |
| Shelton Benjamin | T-Bone Suplex | [Cagematch](https://www.cagematch.net/?id=2&nr=823) |
| Skye Blue | Descent Into Madness / Code Blue | [Cagematch](https://www.cagematch.net/?id=2&nr=23406) |
| Sonjay Dutt | Moonstomp | [Cagematch](https://www.cagematch.net/?id=2&nr=569) |
| Steven Borden | Scorpion Death Drop | [Cagematch](https://www.cagematch.net/?id=2&nr=33071) |
| Sting | Scorpion Death Drop / Scorpion Death Lock | [Cagematch](https://www.cagematch.net/?id=2&nr=263) |
| Stokely | Running Neckbreaker | [Cagematch](https://www.cagematch.net/?id=2&nr=16632) |
| Swerve Strickland | House Call / Swerve Stomp | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=12703) |
| The Beast Mortos | Destination Hellhole | — (no source found: style moveset) |
| The Blade | Doctor Bomb | [Cagematch](https://www.cagematch.net/?id=2&nr=4307) |
| The Butcher | Filet Mignon | [Cagematch](https://www.cagematch.net/?id=2&nr=21060) |
| Thekla | death trap / Curb stomp | [Cagematch](https://www.cagematch.net/?id=2&nr=22328) |
| Thunder Rosa | Fire Thunder Driver / Tijuana Bomb | [Cagematch](https://www.cagematch.net/?id=2&nr=16209) |
| Toa Liona | — | [Cagematch](https://www.cagematch.net/?id=2&nr=24794) |
| Tommaso Ciampa | Bicycle Knee/Fairy Tale Ending | [Cagematch](https://www.cagematch.net/?id=2&nr=3593) |
| Toni Storm | Storm Zero / Hip Attack | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=15978) |
| Tony Nese | Running Nese | [Cagematch](https://www.cagematch.net/?id=2&nr=5741) |
| Trent Beretta | Strong Zero/Crunchie / Gogoplata Choke | [Cagematch](https://www.cagematch.net/?id=2&nr=2963) |
| Truth Magnum | Double Biceps / Double Elbows | [Cagematch](https://www.cagematch.net/?id=2&nr=7058) |
| Turbo Floyd | Double Biceps / Double Elbows | [Cagematch](https://www.cagematch.net/?id=2&nr=20116) |
| Wardlow | Powerbomb | [Cagematch](https://www.cagematch.net/?id=2&nr=16006) |
| Wheeler Yuta | Seatbelt / Busaiko Knee | [Cagematch](https://www.cagematch.net/?id=2&nr=19733) |
| Will Ospreay | Hidden Blade / Tiger Driver '91 | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=14028) |
| Willow Nightingale | Babe With The Powerbomb | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=17272) |
| Yuka Sakazaki | Magical Girl Splash | [Cagematch](https://www.cagematch.net/?id=2&nr=16547) |
| Zachary Wentz | Hot Fire Flame / UFO Cutter | [Cagematch](https://www.cagematch.net/?id=2&nr=16824) |
| Zack Gibson | Grit Your Teeth/Shankly Gates | [Cagematch](https://www.cagematch.net/?id=2&nr=9976) |
| Zayda Steel | Unprettier | [Cagematch](https://www.cagematch.net/?id=2&nr=27789) |
