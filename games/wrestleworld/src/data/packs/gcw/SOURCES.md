# Game Changer Wrestling pack — sources

Fan-made recreation for WrestleWorld 2027 (owner's decision). Roster and champions as of 2026-12-28; champions are what has **aired on TV** (taped results that have not aired are not applied).

- Roster: https://www.thesmackdownhotel.com/roster/?promotion=gcw (accessed 2026-12-28)
- Champions (table "as of December 26, 2026"): https://en.wikipedia.org/wiki/Game_Changer_Wrestling (accessed 2026-12-29)
- GCW World title: Atticus Cogar beat Joseph Sawyer at The Crossroads (Indianapolis); Cogar vs Nick Gage no contest at Deck the Halls With Light Tubes, Dec 12: https://www.fightful.com/wrestling/gcw-deck-the-halls-with-light-tubes-results-12-12 (accessed 2026-12-29)
- Tag titles retained Dec 19 (Highest in the Room 5) + Dec 20 (For All The Dogs) results: https://www.fightful.com/wrestling/gcw-highest-in-the-room-5-results-12-19 and https://www.fightful.com/wrestling/gcw-for-all-the-dogs-results-12-20 (accessed 2026-12-29)
- Heel/face reads from the Dec 19/20 reports: https://prowrestling.net/site/2026/12/24/gcw-highest-in-the-room-5-results-12-19-second-gear-crew-vs-vndl-48-nick-gage-vs-chris-nastyy-bad-dude-tito-vs-dre-marcus-mathers-vs-mr-danger (accessed 2026-12-29)

Wrestler sprites are original pixel art generated from the roster data (billed height/weight where published; blank otherwise) with colours sampled from the official roster photos; the photos are not part of this repo. Game ratings and movesets are derived by formula — they are not real statistics.

Belts are cut-outs of owner-supplied belt photos (background removed, cropped; belts/*.webp; the photos themselves are not committed); a belt with no photo yet is a clearly marked generic placeholder. Logos (logo.png, shows/*.png) are the promotion's own marks, used on the owner's decision.

Champions as of 2026-12-28 (GCW shows stream live, so every result below has aired): GCW World Championship: Atticus Cogar; GCW Ultraviolent Championship: Vipress; GCW World Tag Team Championship: KJ Orso & Sam Stackhouse.

Left out on the owner's decision: JCW World Championship (secondary brand; Gabby Forza).

Roster additions not on the roster page (owner: fill gaps from GCW's own recent cards, 2026-12-29): the champions Atticus Cogar, Sam Stackhouse, Vipress (billed heights/weights from Cagematch/TrillerTV where published) and 16 regulars who worked GCW cards in Nov–Dec 2026 — 1 Called Manders, Thomas Shire (Cowboy Way), Otis Cogar, Christian Napier (VNDL48 with Atticus), Effy, Matthew Justice (Second Gear Crew with Mance Warner), Jeffrey John, Mr. Danger, Nino Extremo, Anakin Murphy, Dr. Redacted (Do Not Resuscitate), Juni Underwood, Charles Mason, Don Freeze, SLADE, Sturdy Sal Mistretta. No billed heights/weights or roster photos for these (division-default builds, promotion-palette gear). Sources (all accessed 2026-12-29):
- Wikipedia GCW roster table: https://en.wikipedia.org/wiki/Game_Changer_Wrestling#Roster
- GCW Dead On Arrival (Nov 6): https://www.fightful.com/wrestling/gcw-dead-on-arrival-results-11-6/
- GCW The Crossroads (Nov 7): https://www.fightful.com/wrestling/gcw-the-crossroads-results-11-7
- GCW Massacre in Missoula (Nov 14): https://prowrestling.net/site/2026/11/15/gcw-massacre-in-missoula-results-11-14-vetters-review-of-1-called-manders-vs-marcus-mathers-alec-price-vs-thomas-shire-cpa-vs-cheeseburger-lineup-changes-caused-by-airline-issues/
- GCW Bedlam in Boise (Nov 15): https://prowrestling.net/site/2026/11/16/gcw-bedlam-in-boise-results-11-15-vetters-review-of-megan-bayne-vs-kj-orso-cowboy-way-vs-alec-price-and-marcus-mathers-nick-gage-vs-cheeseburger/
- GCW Deck the Halls With Light Tubes (Dec 12): https://www.fightful.com/wrestling/gcw-deck-the-halls-with-light-tubes-results-12-12
- GCW Highest in the Room 5 (Dec 19): https://www.fightful.com/wrestling/gcw-highest-in-the-room-5-results-12-19
- GCW For All The Dogs (Dec 20): https://www.fightful.com/wrestling/gcw-for-all-the-dogs-results-12-20 and https://prowrestling.net/site/2026/12/26/gcw-for-all-the-dogs-results-12-20-bear-bronson-and-gabby-forza-vs-vipress-and-nick-gage-marcus-mathers-alec-price-and-jordan-oliver-vs-toxin-latigo-and-rey-horus
gcwrestling.com / Cagematch pages were not used (time cap); the results reports above list the same cards.

**Owner files (2026-12-29):** GCW logo (background cut out; `logo.png` white for dark skirts/pads/barricades/menus, `logo-black.png` black for the white canvas — same mark, recoloured) and one photo per belt cut out (background removed, cropped, straightened) into `belts/*.webp`: World from the clean photo A (photo B has a watermark), World Tag from the frontal photo B, Ultraviolent from the promo graphic (flagged). The photos themselves are not in this repo. No GCW show logo was supplied. The preset ring follows the owner's GCW ring photo (pale-blue canvas, black skirts with the white GCW logo, black ropes/pads/posts, crowd at ringside), in the game's own pixel style with the GCW logo in place of the event-sponsor marks on the real canvas; the photo is not in this repo.
