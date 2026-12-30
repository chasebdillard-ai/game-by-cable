# Classic TNA Championship — staging (not shipped, not in the game)

Owner (Chase, 2026-12-29): the belt cut-outs that were replaced by his new photos on 2026-12-29 are kept here for a future
**free "Classic TNA Championship" DLC pack**. Nothing in `src/` references this folder and `tools/build.mjs` only ships `src/`,
so these belts are not usable or selectable in game until that pack is built and unlocked. Don't build the pack from here
without the owner; when it is built, give it its own pack (like One More Run, `dlc: true`) and move these files into it.

| file | was | replaced by |
|---|---|---|
| `belts/tna-world-classic.webp` (+ `-s.webp`, `.json`) | `src/data/packs/tna/belts/tna-world.*` before 2026-12-29 | owner photo tna-world-2026-12-29 |
| `belts/tna-x-division-classic.*` | `tna-x-division.*` (close-up photo: centre plate + inner side plates; photoPlate 0.6) | owner photo tna-xdivision-2026-12-29 |
| `belts/tna-world-tag-classic.*` | `tna-world-tag.*` | owner photo tna-worldtag-2026-12-29 |

The `.json` files are the original meta (aspect + strap/plate colours sampled from the photo). Source photos are never committed.
