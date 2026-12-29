# Ring of Honor pack — sources

Fan-made recreation for WrestleWorld 2027 (owner's decision). Roster and champions as of 2026-12-28; champions are what has **aired on TV** (taped results that have not aired are not applied).

- Roster: https://www.ringofhonor.com/roster (accessed 2026-12-28)
- Champions (as of 2026-12-29, with reign dates): https://en.wikipedia.org/wiki/List_of_current_champions_in_Ring_of_Honor (accessed 2026-12-29); ringofhonor.com/roster champions header (accessed 2026-12-29)
- Final Battle 2026 (live PPV, Dec 4, San Antonio — Mark Davis, Adam Priest, Mina Shirakawa win; Athena, El Sky Team, Lethal Twist, Moriarty, Purrazzo retain): https://www.postwrestling.com/2026/12/05/roh-final-battle-2026-results-mark-davis-becomes-roh-world-champion-after-survival-of-the-fittest (accessed 2026-12-29)
- https://www.f4wonline.com/news/ring-of-honor/new-champions-crowned-at-roh-final-battle-2026/ (Priest pins ELP; Shirakawa wins the vacant Women's TV title after Red Velvet relinquished it; accessed 2026-12-29)
- Taped, not yet aired — no title changes: https://www.f4wonline.com/news/ring-of-honor/roh-tv-taping-spoilers-tyler-breeze-calvin-tankman-steve-maclin (Dec 13 Jacksonville taping: Davis, Priest, Moriarty, Purrazzo, Shirakawa, Lethal Twist all retain; accessed 2026-12-29)
- Latest aired ROH TV: https://www.fightful.com/wrestling/roh-tv-results-12-24-roh-six-man-title-bout-headlines/ (Dec 24 HonorClub: Lethal Twist retain vs MxM TV; accessed 2026-12-29)

Wrestler sprites are original pixel art generated from the roster data (billed height/weight where published; blank otherwise) with colours sampled from the official roster photos; the photos are not part of this repo. Game ratings and movesets are derived by formula — they are not real statistics.

Belts are cut-outs of owner-supplied belt photos (background removed, cropped; belts/*.webp; the photos themselves are not committed); a belt with no photo yet is a clearly marked generic placeholder. Logos (logo.png, shows/*.png) are the promotion's own marks, used on the owner's decision.

Champions as aired on TV (2026-12-28): ROH World Championship: Mark Davis; ROH World Television Championship: Adam Priest; ROH Pure Championship: Lee Moriarty; ROH World Tag Team Championship: Místico & Máscara Dorada; ROH World Six-Man Tag Team Championship: Jay Lethal & Blake Christian & Lee Johnson; ROH Women's World Championship: Athena; ROH Women's World Television Championship: Mina Shirakawa; ROH Women's Pure Championship: Deonna Purrazzo.

Taped but not aired: the Dec 13, 2026 Jacksonville ROH TV taping had no title changes (every champion retained), so nothing is held back.

**Owner files (2026-12-29):** ROH logo — the promotion's own mark, used on the owner's decision: `logo.png` is the supplied mark with its black words turned white so it reads on the game's dark menus; `logo-skirt.png` and `logo-mat.png` are the mark as printed on the black ROH ring (white RING OF HONOR, red-outlined ROH — outline thickened on the skirt version so it reads at in-game size; `logo-mat.png` adds the WRESTLING line seen on the canvas, lettering approximated). No ROH TV show logo yet — the company logo stands in. Two photos of the real ROH ring: the preset ring follows them (black canvas with a red border stripe and the logo, black skirts with red corner panels and the logo, red ropes, black pads/posts, black padded barricades with the logo). One photo per belt cut out into `belts/*.webp` (the World Tag and Pure belts were cut out of one shared photo; the Women's TV photo had a logo graphic over one corner, restored from the mirrored other side). The photos themselves are not in this repo. artFlag: World = replica (maker watermark), Six-Man and Women's World = look like renders.

The roster photos sit on a red backdrop, so sampled red tops/hair were discarded (palette gear, listed hair colours). Jay Briscoe appears on the roster grid as a tribute and is not included. Místico, Máscara Dorada, Jay Lethal and Blake Christian are added as champions missing from the roster page (no billed height/weight). Heel/face alignment is inferred from late-2026 TV reports; finishers are from those reports and common knowledge (game movesets only).

## Look references (hand-matched sprites)

Each wrestler's sprite (skin tone, hair, facial hair, build, ring gear, mask, tattoos, entrance attire) was set by eye from this photo (accessed 2026-12-29); the photos are not part of this repo.

- Adam Priest: https://static.wixstatic.com/media/815952_54dead09135b49f8b5a86135496ec971~mv2.jpg
- Athena: https://static.wixstatic.com/media/815952_4e1991baafa049d2a0a32a13bbd74bd3~mv2.jpg
- Brian Cage: https://static.wixstatic.com/media/815952_5778adab78924dc8a49388cd40adbeb6~mv2.jpg
- Dalton Castle: https://static.wixstatic.com/media/815952_6da0307ab54c455bb76301567d1e13b5~mv2.jpg
- JD Drake: https://static.wixstatic.com/media/815952_837dee189c0448a298c82f8bc9182d73~mv2.jpg
- Lee Johnson: https://static.wixstatic.com/media/815952_0c6403c7967c42dc9d5dc52cb89e5fbf~mv2.jpg
- Mark Briscoe: https://static.wixstatic.com/media/815952_1ab1e902379d4a9382daad70ffcae581~mv2.jpg
- Mike Bennett: https://static.wixstatic.com/media/815952_d265b07655df45f68812248fa81b5791~mv2.jpg
- Red Velvet: https://static.wixstatic.com/media/815952_cbd7d4cd428b44298c83dd756f263f9f~mv2.jpg
- Serpentico: https://static.wixstatic.com/media/815952_5bac1aa91ab341f7b1cf618ed59671fa~mv2.jpg
- Tony Nese: https://static.wixstatic.com/media/815952_c7cb915aa5a648f280af8ec0c918698c~mv2.jpg
- Angelico: https://static.wixstatic.com/media/815952_7fbb97d8ecf347b8ad7fe9cacf4b1d95~mv2.jpg
- Bandido: https://static.wixstatic.com/media/815952_584b0838352f48658a390473d60ba5c3~mv2.jpg
- Carlie Bravo: https://static.wixstatic.com/media/815952_990adcf426e347f3bccb865d40bf8106~mv2.jpg
- Deonna Purrazzo: https://static.wixstatic.com/media/815952_3d8b9154e83140d0b9af288b59cadade~mv2.jpg
- Jacked Jameson: https://static.wixstatic.com/media/815952_58a77699eef648dea5d814e6cfef086f~mv2.jpg
- Lee Moriarty: https://static.wixstatic.com/media/815952_162349466eb04ed2885ebca461b63021~mv2.jpg
- Mark Davis: https://static.wixstatic.com/media/815952_a60a3263fd3f4c34a3fa15198eae887c~mv2.jpg
- Mina Shirakawa: https://static.wixstatic.com/media/815952_50208cd9c176427390e97609a0582a5b~mv2.jpg
- Robyn Renegade: https://static.wixstatic.com/media/815952_5698ed090a254c65a62fd0cc4ad46aa8~mv2.jpg
- Shane Taylor: https://static.wixstatic.com/media/815952_074836b6e1bb425f90fb56b54fe7f1e6~mv2.jpg
- Trish Adora: https://static.wixstatic.com/media/815952_c51b373094b04681bdb7e81de695a2d6~mv2.jpg
- Anthony Henry: https://static.wixstatic.com/media/815952_112af80a2e854a7c81d25fcdf45662d5~mv2.jpg
- Billie Starkz: https://static.wixstatic.com/media/815952_faecb29ccd1b4d2e8789786312d7f17a~mv2.jpg
- Charlette Renegade: https://static.wixstatic.com/media/815952_2e8c185a52204727a8fed0de859aeb3c~mv2.jpg
- Diamante: https://static.wixstatic.com/media/815952_41b0084ed1a449b9a49cb6803fcf4c5e~mv2.jpg
- Mansoor: https://static.wixstatic.com/media/815952_663bc8e3cebc48858ddf56995a791b18~mv2.jpg
- Marshall Von Erich: https://static.wixstatic.com/media/815952_3616b2dff90c47d0ae8cdde972fdf1e4~mv2.jpg
- Nick Wayne: https://static.wixstatic.com/media/815952_646c9578b224484e9b5a35beada0f383~mv2.jpg
- Ross Von Erich: https://static.wixstatic.com/media/815952_5ef1d9da0aa5433b937e6f92eecf290b~mv2.jpg
- Shawn Dean: https://static.wixstatic.com/media/815952_2d35cfd7461a46c3a6c42b39583f9a9d~mv2.jpg
- AR Fox: https://static.wixstatic.com/media/815952_5203d7b7adf24557ae9a5968b6f5e491~mv2.jpg
- Christyan XO: https://static.wixstatic.com/media/815952_e4c290278b4042a782c95cef43daaa1a~mv2.jpg
- Griff Garrison: https://static.wixstatic.com/media/815952_0fb26c9b83bf43dc8a6c5336464d6186~mv2.jpg
- Komander: https://static.wixstatic.com/media/815952_940fd1c1eb7744699e7937c15da6812b~mv2.jpg
- Marina Shafir: https://static.wixstatic.com/media/815952_dcfe10104533451dbe5338aae6f6f321~mv2.jpg
- Mason Madden: https://static.wixstatic.com/media/815952_2f8ea7d827be499f9df6c7994a1174c7~mv2.jpg
- Rachael Ellering: https://static.wixstatic.com/media/815952_2ee1ebf4fc3a41d28da848f3e41c4363~mv2.jpg
- Sammy Guevara: https://static.wixstatic.com/media/815952_6b2eeb68635c43a7bf444af9dcf9920e~mv2.jpg
- The Beast Mortos: https://static.wixstatic.com/media/815952_4012aa1d052345df9bd5f63f06fec455~mv2.jpg
- Místico: https://www.allelitewrestling.com/imgproxy/0Ali-5UD5Jyli4BOyfF_3LyMOgogL53VVpJE-nhhghg/rs:fit:1200:0:0/g:ce/q:90/aHR0cHM6Ly9zdG9yYWdlLmdvb2dsZWFwaXMuY29tL2FsbGVsaXRld3Jlc3RsaW5nLWNvbS1wcm9kLzIwMjYvMDgvMjEvMTU0YWE4N2YtOWFiZC00N2Q0LWIwMWMtZmMzNTI2MmI1ZTIwLmpwZw.jpg
- Máscara Dorada: https://www.allelitewrestling.com/imgproxy/ml5AvneC_du97I3rDdbQXpf2KsRRY75WSJ_J5rc2_h4/rs:fit:1200:0:0/g:ce/q:90/aHR0cHM6Ly9zdG9yYWdlLmdvb2dsZWFwaXMuY29tL2FsbGVsaXRld3Jlc3RsaW5nLWNvbS1wcm9kLzIwMjYvMDgvMjEvNTBhODkwMTEtYmYzZC00NDhkLTgyMzEtNGJjZTZhODBlYTE3LmpwZw.jpg
- Jay Lethal: https://www.allelitewrestling.com/imgproxy/3_XOvsN6NCk6ZXxNnqwC1PSVm1eof_8ifUmuuYra3hM/rs:fit:1200:0:0/g:ce/q:90/aHR0cHM6Ly9zdG9yYWdlLmdvb2dsZWFwaXMuY29tL2FsbGVsaXRld3Jlc3RsaW5nLWNvbS1wcm9kLzIwMjYvMTEvMTkvMzc3ZTVmNTctZTQyNi00YzE1LWI2NDMtY2MwMzYxZGQyOWEyLmpwZw.jpg
- Blake Christian: https://www.allelitewrestling.com/imgproxy/d2DVYTq1C1430CNtgFtTtjUQvLfZT06JloM5p3JuI9M/rs:fit:1200:0:0/g:ce/q:90/aHR0cHM6Ly9zdG9yYWdlLmdvb2dsZWFwaXMuY29tL2FsbGVsaXRld3Jlc3RsaW5nLWNvbS1wcm9kLzIwMjYvMTEvMTkvMmI3NmZkYTUtYjg5NS00MTFlLTlmMjItMzc3OGVlMGI0NmQ5LmpwZw.jpg

The ROH roster photos are waist-up portraits on a red backdrop: skin tones were judged from the faces (not the red-lit background); hair, facial hair, tattoos, upper gear, masks and entrance attire follow the photos, while trunks/tights, kneepads and boots follow each wrestler's usual ring gear (not visible in the portraits) and are the least certain part of each look. Místico, Máscara Dorada, Jay Lethal and Blake Christian are matched to their AEW roster photos.

billed heights from each wrestler's Cagematch profile (cagematch.net) where the roster page has none

## Finishers, signature moves & movesets (added 2026-12-29)

Real move names are shown in matches; each is animated by the closest move in the game's own library (new library entries added for Swanton 450, 630 senton, short-arm lariat (Rainmaker), sunset-flip powerbomb (Code Red), package piledriver, electric chair driver (One-Winged Angel), fireman's carry knee (GTS family) and curb stomp).
Sources (accessed 2026-12-29): the wrestler's Cagematch profile ("Signature moves" + "Wrestling style"), the promotion's roster page text already in `tools/real-packs/roh.roster.json`, and for champions/top names (`tools/real-packs/picks.mjs`) December 2026 match reports (promotion results pages, Cageside Seats, Wrestling Inc., F4W, PWMania, Fightful, Slam Wrestling).

| Wrestler | Finisher(s) in game | Source |
|---|---|---|
| Adam Priest | Brainbuster / Elevated Boston Crab | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=22995) |
| Athena | O-Face | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=7588) |
| Brian Cage | Drill Claw / Weapon X | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=4823) |
| Dalton Castle | Bang-A-Rang | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=11852) |
| JD Drake | Running Senton | [Cagematch](https://www.cagematch.net/?id=2&nr=18677) |
| Lee Johnson | Blue Thunder Bomb / Frog Splash | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=22366) |
| Mark Briscoe | Cut-Throat Driver / Froggy Bow | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=110) |
| Mike Bennett | piledriver | [Cagematch](https://www.cagematch.net/?id=2&nr=14057) |
| Red Velvet | spinning kick | [Cagematch](https://www.cagematch.net/?id=2&nr=22271) |
| Serpentico | — | [Cagematch](https://www.cagematch.net/?id=2&nr=10297) |
| Tony Nese | running knee | [Cagematch](https://www.cagematch.net/?id=2&nr=5741) |
| Angelico | Superman Senton | [Cagematch](https://www.cagematch.net/?id=2&nr=8047) |
| Bandido | 21-Plex / X-Knee | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=16339) |
| Carlie Bravo | — | [Cagematch](https://www.cagematch.net/?id=2&nr=23922) |
| Deonna Purrazzo | Cosa Nostra / Venus de Milo | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=16263) |
| Jacked Jameson | — | [Cagematch](https://www.cagematch.net/?id=2&nr=24234) |
| Lee Moriarty | Border City Stretch / Fang! | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=19517) |
| Mark Davis | Doctor Driver / Tsunami | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=11545) |
| Mina Shirakawa | Glamorous Driver MINA / Glamorous Collection MINA | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=20432) |
| Robyn Renegade | — | [Cagematch](https://www.cagematch.net/?id=2&nr=25357) |
| Shane Taylor | Marcus Garvey Driver | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=2912) |
| Trish Adora | Bridging Double Chickenwing | [Cagematch](https://www.cagematch.net/?id=2&nr=20105) |
| Anthony Henry | Frog Splash | [Cagematch](https://www.cagematch.net/?id=2&nr=8745) |
| Billie Starkz | Gory Bomb | [Cagematch](https://www.cagematch.net/?id=2&nr=21403) |
| Charlette Renegade | — | [Cagematch](https://www.cagematch.net/?id=2&nr=25753) |
| Diamante | Code Red Powerbomb | [Cagematch](https://www.cagematch.net/?id=2&nr=8526) |
| Mansoor | Moonsault | [Cagematch](https://www.cagematch.net/?id=2&nr=19588) |
| Marshall Von Erich | Iron Claw | [Cagematch](https://www.cagematch.net/?id=2&nr=12083) |
| Nick Wayne | Wayne's World | [Cagematch](https://www.cagematch.net/?id=2&nr=23867) |
| Ross Von Erich | Iron Claw | [Cagematch](https://www.cagematch.net/?id=2&nr=11997) |
| Shawn Dean | — | [Cagematch](https://www.cagematch.net/?id=2&nr=22365) |
| AR Fox | 450 splash | [Cagematch](https://www.cagematch.net/?id=2&nr=9160) |
| Christyan XO | — | [Cagematch](https://www.cagematch.net/?id=2&nr=31345) |
| Griff Garrison | Ivy League Destroyer | [Cagematch](https://www.cagematch.net/?id=2&nr=18858) |
| Komander | Cielito Lindo | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=20089) |
| Marina Shafir | armbar | [Cagematch](https://www.cagematch.net/?id=2&nr=20335) |
| Mason Madden | — | [Cagematch](https://www.cagematch.net/?id=2&nr=17990) |
| Rachael Ellering | STO | [Cagematch](https://www.cagematch.net/?id=2&nr=17514) |
| Sammy Guevara | GTH / 630 Splash | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=15284) |
| The Beast Mortos | powerbomb | — (no source found: style moveset) |
| Místico | La Mística / Shooting Star Press | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=2736) |
| Máscara Dorada | Shooting Star Press | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=26536) |
| Jay Lethal | Lethal Injection / Hail To The King | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=61) |
| Blake Christian | Elia / Golden Trident | hand pick (match reports) · [Cagematch](https://www.cagematch.net/?id=2&nr=21633) |
