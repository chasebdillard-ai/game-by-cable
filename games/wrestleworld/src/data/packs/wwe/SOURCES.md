# WWE Pack — sources (DLC; owner decision 2027-01-02)

The base game's six promotions stay WWE-free; WWE content exists only in this separate DLC pack, on the owner's own decision (Jan 2, 2027).

## WWE RAW (2026) ring + set
- Owner reference photos (Hark workspace sources/wwe-raw-2026-ring/IMG_2124-2127; not committed): arena overhead (black RAW/WWE skirts,
  red LED post columns, white ropes, black turnbuckles, LED barricade), ring from the hard-cam side, the 2026 RAW logo.
- RAW moved to Netflix on Jan 6, 2025: black canvas with white ropes (https://www.wrestling-online.com/wwe/raw-ring-mat-now-sporting-sponsors-in-one-of-several-changes),
  LED ring post + LED apron (https://www.wrestleview.com/wwe-raw-results/338179-live-wwe-raw-results-january-6-2025-inglewood). Accessed 2027-01-02.
- The real canvas carries sponsor logos (Fortnite, Netflix, Snickers, Cricket, Real American Beer, Riyadh Season); the game canvas shows only the RAW logo.
## WWE SmackDown (2026) ring + set
- Owner reference photos (sources/wwe-smackdown-2026-ring/IMG_2128-2132; not committed): the 2024-26 SmackDown logo, hard-cam wide shot (blue canvas,
  blue skirts with SmackDown + marks, blue LED post column, LED barricade, SMACKDOWN ribbon boards), in-ring shots (silver posts, black pads with the mark).
- Blue SmackDown-only canvas, white ropes (https://www.fightful.com/wrestling/wwe-smackdown-debuts-new-ring-canvas, 2025-01-04); logo in use since
  Sept 2024 (https://en.wikipedia.org/wiki/WWE_SmackDown). Accessed 2027-01-02. The real canvas's centre sponsor logo is left off.
- ring/raw-logo.png, raw-logo-mat.png, wwe-raw.png, wwe-white.png, wwe-sd.png, smackdown-logo.png, smackdown-mat.png: drawn from scratch as vector shapes by tools/real-packs/wwe-art.mjs
  (block letters/polygons matched by eye to the reference photos). No WWE image files are used.

## WWE NXT Arena (2026) ring + venue (NXT on The CW, WWE Performance Center, Orlando)
- Owner reference photos (Hark workspace sources/wwe-nxt-2026-arena/IMG_2133-2139; not committed): ring at floor level (light-grey canvas,
  black skirts printed with the chrome NXT logo between company marks, white ropes, black posts, silver steps), wide shots from the hard-cam
  side (black padded barricade, fans in black bleachers close round three sides, hanging NXT screens, silver overhead truss), the entrance
  (LED walls either side of the tunnel with the wrestler's own graphic, reflective LED stage floor, the arch of square lights, green LED
  post covers with stacked marks), the 2024-26 chrome NXT wordmark.
- The Performance Center set was rebuilt for NXT's move to The CW and debuted Oct 15, 2024 (https://www.ringsidenews.com/new-wwe-nxt-set-debuts-1015-episode/,
  accessed 2027-01-02): new staging area, more fans. The new logo went from white/gold to black/silver (https://zonawrestling.net/foto-nuovo-network-nuova-grafica-e-nuove-cinture-per-nxt/).
  From the CW premiere the mat is grey (Wikipedia "WWE NXT", search excerpt, accessed 2027-01-02). Shows from the PC into 2026 (pwtorch.com NXT reports, e.g. Sep 1 2026).
- nxt/nxt-logo.png, nxt-logo-mat.png, nxt-logo-white.png: drawn from scratch as vector block letters by tools/real-packs/wwe-nxt-art.mjs. The whole
  venue (set, screens, truss, bleachers, light, CO2) is drawn in code (src/render/nxt-arena.js). Wrestler graphics on the LED walls are generated
  from each wrestler's own name, entrance colour and in-game sprite. No WWE image files are used.
- Left out / simplified: sponsor boards, the real wrestler video packages, the exact truss plot and seat count (the real room seats ~300-1,200).
