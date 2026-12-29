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
