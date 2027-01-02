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
## Logos (official; owner decision 2027-01-02: "just use the actual WWE logo, that drawn one looks way off" — WWE Pack only)
The self-drawn vector logos were replaced by the official ones. Nothing is redrawn: tools/real-packs/wwe-logos.mjs crops the originals,
drops their 30 % drop-shadow bitmaps, takes the W-mark group out on its own and makes one-colour prints (fill swap); originals kept in
tools/real-packs/wwe-logo-src/. Logos are trademarks of WWE; the pack is private/unpriced. Accessed 2027-01-02.
- WWE "scratch" W mark (2021+): the vector W group inside the RAW 2025 file below (same mark as https://commons.wikimedia.org/wiki/File:WWE_official_logo.svg,
  from wwe.com) -> logos/wwe-w.svg/.png (white W, red swoosh), wwe-w-white.png (one-colour W, swoosh left off), wwe-w-blue.png (blue swoosh,
  from the SmackDown 2024 file's own W).
- RAW (2025-26): https://commons.wikimedia.org/wiki/File:WWE_RAW_Logo_2025.svg (source WWE.com) -> logos/raw.svg/.png (lockup), raw-word.png (without the W).
- SmackDown (Sept 2024+): https://commons.wikimedia.org/wiki/File:WWE_SmackDown_(2024)_Logo.svg -> logos/smackdown.svg/.png, smackdown-word.png,
  smackdown-white.png (one-colour white print for the blue canvas, plate left off).
- Royal Rumble 2026 (Riyadh): https://www.wwe.com/f/2025/12/Royal_Rumble_Riyadh_Logo_2026.png (WWE event page https://www.wwe.com/event/royal-rumble-riyadh) -> logos/royal-rumble.png.
- Royal Rumble standard logo (2017-26 design): https://en.wikipedia.org/wiki/File:Royal_Rumble_logo_(2022).png (source WWE.com) -> logos/royal-rumble-classic.png.
- NXT (2024+): the official logo in nxt/ (https://commons.wikimedia.org/wiki/File:WWE_NXT_2024_Logo.svg, see the NXT Arena section).
- ring/raw-logo.png, raw-logo-mat.png, wwe-raw.png, wwe-white.png, wwe-sd.png, smackdown-logo.png, smackdown-mat.png: legacy file names, now copies of the official files above.

## WWE NXT Arena (2026) ring + venue (NXT on The CW, WWE Performance Center, Orlando)
- Owner reference photos (Hark workspace sources/wwe-nxt-2026-arena/IMG_2133-2139; not committed): ring at floor level (light-grey canvas,
  black skirts printed with the chrome NXT logo between company marks, white ropes, black posts, silver steps), wide shots from the hard-cam
  side (black padded barricade, fans in black bleachers close round three sides, hanging NXT screens, silver overhead truss), the entrance
  (LED walls either side of the tunnel with the wrestler's own graphic, reflective LED stage floor, the arch of square lights, green LED
  post covers with stacked marks), the 2024-26 chrome NXT wordmark.
- The Performance Center set was rebuilt for NXT's move to The CW and debuted Oct 15, 2024 (https://www.ringsidenews.com/new-wwe-nxt-set-debuts-1015-episode/,
  accessed 2027-01-02): new staging area, more fans. The new logo went from white/gold to black/silver (https://zonawrestling.net/foto-nuovo-network-nuova-grafica-e-nuove-cinture-per-nxt/).
  From the CW premiere the mat is grey (Wikipedia "WWE NXT", search excerpt, accessed 2027-01-02). Shows from the PC into 2026 (pwtorch.com NXT reports, e.g. Sep 1 2026).
- Official NXT logo (owner decision 2027-01-02: the WWE Pack uses the actual official logos): "WWE NXT 2024 Logo.svg", Wikimedia Commons
  https://commons.wikimedia.org/wiki/File:WWE_NXT_2024_Logo.svg (author WWE; logo used since Oct 1, 2024; trademark of WWE), rendered PNG
  https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/WWE_NXT_2024_Logo.svg/1280px-WWE_NXT_2024_Logo.svg.png, downloaded 2027-01-02.
  nxt/nxt-lockup.png = the whole logo (company mark over NXT), nxt/nxt-logo.png = the NXT wordmark cropped from it, nxt/nxt-logo-mat.png = the
  same wordmark as a one-tone grey print (canvas), nxt/nxt-logo-white.png = white one-colour version (LED); resized to 720 px wide, nothing redrawn.
  The company W marks on skirts/pads/posts are the pack's shared mark files (ring/wwe-*.png). The rest of the venue (set, screens, truss,
  bleachers, light, CO2) is drawn in code (src/render/nxt-arena.js); wrestler graphics on the LED walls are generated from each wrestler's
  own name, entrance colour and in-game sprite.
- Left out / simplified: sponsor boards, the real wrestler video packages, the exact truss plot and seat count (the real room seats ~300-1,200).

## Wrestlers (original pixel sprites set by eye from the owner's photos; printed gear art = cut-outs of the owner's photos)
- John Cena (RR 2025): owner photos sources/wwe-roster/john-cena-rr2025/IMG_2158, IMG_2159, IMG_2161 (Royal Rumble, Lucas Oil Stadium, Indianapolis,
  Feb 1 2025) and IMG_2162 (Dec 13 2025 final match — used only for the sneakers). Entered No. 23, shirt off in the ring, final two with Jey Uso
  (https://www.cagesideseats.com/wwe/2025/2/1/24356573/wwe-royal-rumble-2025-results-live-streaming-match-coverage-john-cena-cm-punk-roman-reigns,
  https://www.pwtorch.com/site/2025/02/01/wwe-royal-rumble-results-2-1-kellers-report-on-cody-rhodes-vs-kevin-owens-mens-rumble-with-cm-punk-and-roman-reigns-womens-rumble-with-charlotte-and-belair/).
  Billed 6 ft 1 in / 251 lb (https://en.wikipedia.org/wiki/John_Cena). Attitude Adjustment + STF (https://www.thesmackdownhotel.com/wrestlers/john-cena);
  Five Moves of Doom = two shoulder blocks, protobomb (spin-out powerbomb), Five Knuckle Shuffle, AA (Wikipedia); top-rope leg drop (cagematch.net ?id=2&nr=691).
  No springboard stunner: Cena said in July 2025 he would not bring it back on the farewell tour
  (https://www.ringsidenews.com/john-cena-names-signature-move-fans-wont-see-during-his-wwe-retirement-tour).
  Shoes for this night (v2): WWE's own Royal Rumble 2025 gallery photo (https://www.wwe.com/f/styles/gallery_img_l/public/all/2025/02/182_RR_02012025RF_28412--ddba67e267c81a761a0ae1640eca94ba.jpg,
  viewed only, not stored): charcoal knit APL TechLoom Pro runners, white soles, royal-blue NEVER GIVE UP crew socks
  (https://www.soleretriever.com/news/articles/john-cena-turns-heel-elimination-chamber-2025-apl-techloom-pro-sneakers-march-2025: "black/white colorway of the APL TechLoom Pro" at the Rumble).
  Select-screen portrait = cut-out of IMG_2158 (portraits/john-cena.webp); gear/cena-tee-print-lo.webp = simplified print for the pixel sprite (drawn for the game).
  Tee print = cut-out of IMG_2159 (gear/cena-tee-print.webp). Theme "Last Salute" is an original brassy hip-hop track (his real theme is licensed).
- Matt Cardona (WWE 2026): owner photos sources/wwe-roster/matt-cardona-2026/IMG_2166, IMG_2168, IMG_2169 (IMG_2165 = older look, not used for the gear).
  Returned to WWE on SmackDown Jan 2 2026, beat Kit Wilson, signed to SmackDown (https://www.fightful.com/wrestling/matt-cardona-joins-wwe-smackdown-roster,
  https://411mania.com/wrestling/matt-cardona-return-wwe-smackdown-1-2-26); finisher called the Rough Ryder in WWE (Radio Silence on the indies)
  (https://wrestlingnewsblog.com/2026/01/03/matt-cardona-is-officially-back-in-wwe-on-the-smackdown-roster/). Billed 6 ft 2 in / 224 lb; signature moves Rough Ryder,
  Broski Boot (https://www.wwe.com/superstars/matt-cardona). Elbro Drop, missile dropkick, double underhook powerbomb
  (https://www.thesmackdownhotel.com/wrestlers/zack-ryder-matt-cardona, https://www.wrestlinginc.com/2066463/wwe-smackdown-zack-ryder-returns-matt-cardona-member-roster).
  Trunks art = cut-outs of IMG_2168 (gear/cardona-trunks-front.webp = centre graphic, HD print; gear/cardona-trunks-art.webp = the fabric). Select-screen portrait = cut-out of IMG_2168 (portraits/matt-cardona.webp). Theme "Long Island Loud" is an original pop-punk party-rock track (his real 2026 theme is licensed).
  v3: gear/cardona-trunks-side.webp = the side view of the trunks for the game's side camera: drawn purple check panel (colours sampled from IMG_2169) +
  gold/silver zigzag + the skull art cropped from gear/cardona-trunks-art.webp (IMG_2168); gear/cardona-pad-ready.webp, cardona-pad-star.webp = cut-outs of
  the two knee pads in IMG_2168 (logo band + ALWAYZ READY / purple star). Vest trim, purple zigzag stitching and the elbow pad follow IMG_2166 (drawn in code).
- Hulk Hogan (WWF 1993): owner photos sources/wwe-roster/hulk-hogan-wwf1993/IMG_2174 (1993 studio portrait), IMG_2175 (1993 interview with Jimmy Hart),
  IMG_2176 + IMG_2177 (vs Yokozuna, 1993). Back in the WWF Feb 1993; won the WWF title from Yokozuna in an impromptu match at WrestleMania IX, Apr 4 1993,
  Caesars Palace (https://en.wikipedia.org/wiki/WrestleMania_IX, https://www.cagematch.net/?id=87&nr=221&page=2: 0:21); lost it to Yokozuna at King of the Ring,
  Jun 13 1993, Nutter Center (https://en.wikipedia.org/wiki/King_of_the_Ring_(1993), https://www.pwtorch.com/artman2/publish/Torch_Today_2/article_78995.shtml);
  WWF until 1993, WCW from Jun 1994 (https://www.thesmackdownhotel.com/wrestlers/hulk-hogan). Billed 6 ft 7 in / 302 lb (https://en.wikipedia.org/wiki/Hulk_Hogan,
  thesmackdownhotel). Finisher running (atomic) leg drop; Axe Bomber crooked-arm lariat (thesmackdownhotel; he used it in Japan, incl. NJPW 1993).
  Select-screen portrait = cut-out of IMG_2174 cropped above the belt (portraits/hulk-hogan-wwf1993.webp). Entrance tee print (gear/hogan-tee-print.webp) is drawn
  for the game (red HULKAMANIA lettering on yellow; no photo of the 1993 shirt was supplied). Theme "Main Event Thunder" is an original 80s/90s arena hard-rock
  anthem with its own riff and melody (his real theme is licensed; nothing from it is used).
- Cody Rhodes (WWE 2026): owner photos sources/wwe-roster/cody-rhodes-wwe2026/IMG_2183-IMG_2188. Default gear = the camo/white eagle tights,
  white boots and the camo/olive entrance coat seen in IMG_2183, 2184 (SummerSlam signage), 2185, 2186 (WrestleMania entrance); IMG_2187/2188 trunks not used.
  Billed 6 ft 2 in / 222 lb, signature moves Cross Rhodes + Cody Cutter, three-time Undisputed WWE Champion (https://www.wwe.com/superstars/cody-rhodes).
  2026 reigns (Aug 3 2025 - Jan 9 2026; Mar 6 - Jun 27 2026) and current champion Sami Zayn (https://www.wwe.com/titlehistory/wwe-championship);
  Cross Rhodes = rolling cutter, Cody Cutter = springboard cutter (https://www.thesmackdownhotel.com/wrestlers/cody-rhodes); Disaster Kick / Bionic Elbow /
  figure-four / Alabama Slam in his offence (https://swnscotland.com/2017/12/02/wrestler-spotlight-cody-rhodes, https://pro-wrestling-record.com/en/wrestlers/3025).
  Select-screen portrait = cut-out of IMG_2183 (portraits/cody-rhodes.webp); eagle thigh print = cut-out of IMG_2184 (gear/cody-eagle-thigh.webp).
  Theme "Dream Walk" is an original arena-rock track with a synthesised crowd "whoa-oh" chant, its own melody (his real theme is licensed).
- Charlotte Flair (WWE 2026): owner photos sources/wwe-roster/charlotte-flair-wwe2026/IMG_2195-IMG_2198. Default gear = IMG_2198 (front) + IMG_2197 (back):
  her neon airbrushed "QUEEN" graffiti gear, debuted Jan 20 2026 (https://nationalenquirer.com/wwe-bombshell-charlotte-flair-flaunts-insane-figure-in-playful-new-ring-gear:
  halter crossover neckline, hearts, crowns, rhinestones, knee-high glitter boots). IMG_2195 / IMG_2196 are other 2026 gear sets, not used. Billed 5 ft 10 in
  (https://en.wikipedia.org/wiki/Charlotte_Flair, citing wwe.com; WWE bills no weight — 65 kg / 143 lb from https://www.thesmackdownhotel.com/wrestlers/charlotte-flair, an estimate).
  Finishers Figure-Eight (bridging figure-four) + Natural Selection (forward somersault cutter) (thesmackdownhotel); big boot, crossbodies on Dec 18 2026
  (https://www.wrestlinginc.com/2351305/wwe-smackdown-charlotte-flair-tatum-paxley-womens-tag-titles-nia-jax-lash-legend); apron moonsault + Natural Selection to win the
  Women's US title on the Jan 1 2027 SmackDown (https://www.wrestlezone.com/news/1682293-charlotte-flair-wwe-womens-us-champion-smackdown-jacy-jayne,
  https://www.f4wonline.com/news/wwe/charlotte-flair-wins-womens-united-states-title-on-wwe-smackdown); also Women's Tag Team champion with Tatum Paxley since Dec 2026.
  Those women's titles are not in the WWE Pack yet, so she is not a champion in the game. Gear prints = cut-outs of the owner's photos: gear/charlotte-top.webp (top, IMG_2198),
  charlotte-trunks-side.webp (back of the briefs with QUEEN from IMG_2197 + front from IMG_2198), charlotte-sleeve-near/-far.webp (the two leg sleeves, IMG_2198,
  straightened), charlotte-gauntlet.webp (IMG_2198); select-screen portrait = cut-out of IMG_2198 (portraits/charlotte-flair.webp).
  Theme "The Queen's Dawn" (owner's call, Jan 2 2027: "use the Ric Flair theme ... put our own female spin on it"): opens with the sunrise fanfare of Richard Strauss's
  "Also sprach Zarathustra", Op. 30 (1896) — public domain (Strauss d. 1949; US publication 1896) — rendered for the game from the score by our own synthesis (no
  recording of any performance used; not the Deodato "2001" arrangement, not WWE's recordings), then an original regal rock/pop section written for the game
  (own progression, melody and arrangement; nothing from "Recognition" or "All Hail the Queen").
- All accessed 2027-01-02.

- Umaga (WWE 2009): owner photos sources/wwe-roster/umaga-wwe2009/IMG_2178–IMG_2182 (IMG_2182 = vs CM Punk, 2009; IMG_2180's red tights are another
  night and not used). Billed 6 ft 4 in / 350 lb, "The Isle of Samoa"; 2009 = SmackDown: returned Jan 30 2009 with a new theme, feud with CM Punk (won at
  Judgment Day May 17, lost the Samoan Strap match at Extreme Rules Jun 7 — his last WWE match); manager Armando Estrada was 2006–07 only, so no manager in
  2009 (https://en.wikipedia.org/wiki/Umaga_(wrestler), https://www.thesmackdownhotel.com/wrestlers/umaga). Finisher Samoan Spike (thumb thrust to the
  throat), Samoan Splash (diving splash) (thesmackdownhotel). Select-screen portrait = cut-out of IMG_2181 (portraits/umaga-wwe2009.webp); the SAMOA
  stomach lettering (gear/umaga-samoa-belly*.webp) is drawn for the game. Theme "Island Warpath" is an original tribal-drum track (his real 2009 theme
  is licensed). Accessed 2027-01-02.

- Sin Cara (WWE 2011): owner photos sources/wwe-roster/sin-cara-wwe2011/IMG_2201–IMG_2204 (the original Sin Cara, 2011; IMG_2203 = entrance
  top with the stand-up collar, IMG_2204 = after the entrance with the stage lit blue). Announced Feb 24 2011 (Mexico City press conference),
  TV debut on RAW Apr 4 2011 (saved Daniel Bryan from Sheamus; springboard entrance off a trampoline at ringside), televised in-ring debut
  Apr 11 2011 (https://en.wikipedia.org/wiki/M%C3%ADstico, https://www.wwe.com/superstars/sin-cara, https://www.wrestlezone.com/news/166697-video-sin-caras-wwe-debut-details-on-his-sheamus-attack,
  https://bleacherreport.com/articles/665012-wwes-sin-cara-experiencing-a-rough-entrance-into-the-big-leagues). Billed 5 ft 7 in / 175 lb in
  2011 ("Who is Sin Cara?", https://www.wwe.com/inside/news/whoissincara/1000; later WWE pages list 198 lb). Finisher La Mística = tilt-a-whirl
  headscissors into a (Fujiwara) armbar (https://bleacherreport.com/articles/648963-wwe-do-they-really-need-a-new-masked-superstar-like-sin-cara,
  https://www.theofficialwrestlingmuseum.com/sin-cara.html). Select-screen portrait = cut-out of IMG_2201 (portraits/sin-cara-wwe2011.webp); the
  mask is drawn for the game. Theme "Luz Sagrada" is an original track (his real theme is licensed). Accessed 2027-01-02.

- Shawn Michaels (WWE 2008): owner photos sources/wwe-roster/shawn-michaels-wwe2008/IMG_2210 (WrestleMania XXIV, standing), IMG_2211 (Sweet Chin Music
  to Ric Flair, WM XXIV), IMG_2212 (diving elbow drop onto Flair, WM XXIV). Billed 6 ft 1 in / 225 lb, San Antonio, Texas (WWE). WM XXIV gear: red-and-
  black leather pants ("Scales", first worn that night) + a red-and-black sparkly entrance top and a cream cowboy hat
  (https://www.thesportster.com/wwe-shawn-michaels-best-wrestlemania-attires-ranked, http://crazytights.ovh/wrestler/3/shawn-michaels). The crotch chop
  is left out on purpose. Theme "Heartbreak Strut" is an original 80s-synth strut (his real theme is licensed). Select-screen portrait = cut-out of IMG_2210.
- Ric Flair (WWE 2008): owner photos sources/wwe-roster/ric-flair-wwe2008/IMG_2214 (the WM XXIV robe), IMG_2215 (in the ring vs Michaels: blue trunks,
  pads, boots), IMG_2216 (close-up). Billed 6 ft 1 in / 243 lb, Charlotte, North Carolina (WWE). 2008 storyline: from November 2007 any loss would end
  his career; he lost the Career Threatening Match to Shawn Michaels at WrestleMania XXIV, Sunday March 30 2008, Florida Citrus Bowl, Orlando
  (https://www.wwe.com/shows/wrestlemania/24/matches/6464438, https://en.wikipedia.org/wiki/WrestleMania_XXIV, https://www.cagematch.net/?id=1&nr=19853:
  20:23). Select-screen portrait = cut-out of IMG_2214. Low blow: only the engine's heel CPU cheat (he is a face in 2008, so only if a player makes him a heel).
- Ric Flair's theme: the opening ("Sonnenaufgang") of Richard Strauss's "Also sprach Zarathustra", Op. 30 (1896; Strauss died 1949 — public domain in the
  US), self-rendered from the score by the game's own synthesis (no recording of any performance is used; nothing from the 1972 Deodato "2001" arrangement).
  The Charlotte Flair theme renders the same public-domain fanfare on its own; no shared file was on main when this landed.
  Accessed 2027-01-02.

## WWE Royal Rumble 2026 (Riyadh) ring + venue
- Event: Royal Rumble, Saturday January 31, 2026, Riyadh Season Stadium at King Abdullah Financial District (KAFD), Riyadh, Saudi Arabia —
  a purpose-built temporary outdoor stadium; aired 10:00 p.m. AST; attendance 25,000 (https://en.wikipedia.org/wiki/Royal_Rumble_(2026),
  https://www.wwe.com/article/tickets-for-royal-rumble-2026-in-riyadh-on-sale-now). Accessed 2027-01-02.
- Owner reference photos (Hark workspace sources/wwe-royal-rumble-2026/IMG_2152-2157; not committed): stadium wide shot from ringside (gold
  stage, ROYAL RUMBLE header LED with palms, RIYADH centre wall, four gold lattice LED pillars, truss rigs, open stadium bowl at night), set
  from behind the ring (KAFD towers behind, side LED screens, arch doorway, ramp), ring close-ups (pale canvas, white ropes, silver posts,
  black skirts W ROYAL / RIYADH, LED skirt), the Countdown set (orange Najdi-style towers, green lasers).
- The whole lockup (stage, tower, desk) is the shared logos/royal-rumble.png; turnbuckle pads use the shared logos/wwe-w-white.png.
- rumble26/rr-word.png, rr-skirt.png, rr-w.png, rr-mat.png: cut from the OFFICIAL Royal Rumble Riyadh 2026 logo
  (https://www.wwe.com/f/2025/12/Royal_Rumble_Riyadh_Logo_2026.png, 2412x1000 RGBA, used on WWE's event page
  https://www.wwe.com/event/royal-rumble-riyadh) on the owner's decision (2027-01-02: the WWE Pack uses the actual official logos):
  ROYAL + RUMBLE joined on one line, the W + ROYAL + RIYADH top part, the W mark alone, and a half-transparent lockup
  for the canvas. Nothing redrawn. The stage set, pillars, palms, stadium and fireworks are drawn in code.
## WWE ECW (2007) ring + venue (ECW on Sci Fi, Tuesday nights)
- Show: WWE's ECW on Sci Fi (June 13, 2006 - Feb 16, 2010); the set used from Oct 31, 2006 to Jan 15, 2008 (https://en.wikipedia.org/wiki/WWE_ECW);
  in 2007 it was usually taped before SmackDown at the joint tapings, with its own small entrance tunnel set up beside the SmackDown set
  (https://www.pwtorch.com/artman2/publish/TV_Reports_9/article_17065.shtml); commentary Joey Styles & Tazz; from July 2007 "Extreme Rules"
  meant no DQ, no count-outs and falls count anywhere (https://www.blogofdoom.com/2021/12/12/ecw-on-sci-fi-july-10-2007/); the barbed-wire
  bat as an ECW weapon (https://www.pwtorch.com/artman2/publish/TV_Reports_9/article_18533.shtml). Accessed 2027-01-02.
- Owner reference photos (Hark workspace sources/wwe-ecw-2007/IMG_2189-2191; not committed): the ring at floor level (light grey canvas, black
  skirts with the big red barbed-wire ECW logo and a silver satin streak with a black wire strand, silver round posts, black pads, grey ropes,
  diamond-plate steps) and two TV stills of the entrance (silver box-truss tunnel, stacked horizontal light bars on the side walls and rows
  down the ceiling, the ECW screen on the back wall over a small truss riser, the header screen, black drapes with tiny white lights; lit
  purple for one entrant, red for another).
- Public-domain photo of the May 29, 2007 SmackDown/ECW taping, John Labatt Centre, London, Ontario (Wikimedia Commons File:ECWset.jpg,
  https://commons.wikimedia.org/wiki/File:ECWset.jpg, by Kyle C Haight; viewed only, not committed): the freestanding red-lit tunnel with the
  big ECW sign on top, a short black aisle to the ring corner, a dark house, white search beams sweeping the floor.
- Official logo: "ECW logo 2001.svg", English Wikipedia (https://en.wikipedia.org/wiki/File:ECW_logo_2001.svg; the barbed-wire ECW logo, also used
  by WWE's ECW 2006-08; trademark of WWE). Rendered to PNG and RECOLOURED as WWE printed it on the skirts (red letters, dark wire with a silver
  edge, thin silver outline) — the artwork itself is not redrawn: ecw07/ecw-logo.png (stage sign, screens, desk), ecw07/ecw-logo-flat.png
  (no outline), ecw07/ecw-skirt.png (the logo + the skirt's silver satin streak with its black wire strand, a printed banner graphic drawn by
  Hark's tool /workspace/work/ww-wwe-ecw07/tools/ecw_art.py). The tunnel, light bars, drapes, house, beams and screens are drawn in code
  (src/render/ecw-arena.js). No LED anywhere (2007). Under-ring props in this venue: kendo sticks and barbed-wire bats (engine tube skins).
- Left out / simplified: the real crowd signs and video packages, the SmackDown set beside it, the exact truss plot; the "E-C-DUB!" chant is a
  text callout over the crowd (no chant audio).

## WWE WrestleMania XXIV (2008) ring + venue 'WrestleMania XXIV — Camping World Stadium (2008)'
- Event: WrestleMania XXIV, Sunday March 30, 2008, Florida Citrus Bowl (renamed Camping World Stadium), Orlando, Florida — held outdoors,
  attendance 74,635, tagline "The Biggest WrestleMania Under the Sun"; a steel rig with a tarpaulin roof over the ring carried the lighting and
  video screens; the entrance set at the north end was a steel structure with video screens; pyro ~10x Raw; fireworks launched from boats on a
  nearby lake (https://en.wikipedia.org/wiki/WrestleMania_XXIV; https://en.wikipedia.org/wiki/Camping_World_Stadium). Accessed 2027-01-02.
- Owner reference photos (Hark workspace sources/wwe-wrestlemania-24/IMG_2205-2209; not committed): the set at night (white tower with two
  vertical blue WRESTLEMANIA signs, orange sunburst, name marquee, wing screens, palms), the set by day (white/blue blocks with window grids and
  rounded white roofs, the stairs, palms, purple ramp skirts with palms + sunbursts, WrestleMania banners on the upper deck), the whole stadium
  at night (canopy with palm print + logo on four lit legs, long ramp), Shawn Michaels' moonsault (purple posts, red ropes, skirt), the ring
  from the hard camera (white canvas, red ropes, purple WRESTLEMANIA posts, black pads, blue skirt with the sunburst wordmark).
- wm24/wm24-logo.png (stage screens, canopy roof, desk), wm24-skirt.png (sun + rays + wordmark band, the XXIV plate left out), wm24-word.png
  (wordmark band: fascia banners, ramp, marquee), wm24-w.png (the 2008 scratch W keyed off the logo's sun: turnbuckle pads), wm24-post.png
  (the wordmark band turned to read down the posts): all cut from the OFFICIAL WrestleMania XXIV logo WWE released on Oct 1, 2007 (copy used:
  https://www.thesmackdownhotel.com/images/wrestling/events/wwe/logo/wrestlemania-24.png, 999x707; same artwork as Logopedia's
  https://logos.fandom.com/wiki/WrestleMania — the logo is not on Wikimedia Commons, which has only the neutral wordmark) by Hark's script
  /workspace/work/ww-wwe-wm24/logo/cut.py (crops, the XXIV numerals masked out of the skirt/wordmark pieces, the W keyed off the sun, a 90°
  turn for the posts; nothing redrawn). Trademarks of WWE.
- Drawn in code (src/render/stadium-orlando.js): the dusk sky, tree line, the two-tier bowl + light towers + flags, the set (its stacked
  WRESTLEMANIA sign lettering is set in a plain heavy typeface, not the logo), palms, sunbursts, the ramp, the canopy and its legs, fireworks.
- Left out / simplified: the real video packages, sponsor boards, the exact truss plot, the real seat count; the canopy legs stand at the
  middle of each ring side (the camera looks across the ring corners) and the canopy roof sits high enough to stay out of the in-ring shot.

## Championships (belts)
Belt art = cut-outs of the owner's photos (Hark workspace sources/wwe-belts/IMG_2140-2151; not committed), made with the WWE belt cut-out
tool (alpha of the clean PNGs; white backdrops flood-filled from the border) + tools/belt-cutout/edgeclean.py. Nothing redrawn.
Champions as AIRED, checked 2027-01-02 (after the Jan 1, 2027 SmackDown). None of them is on the pack roster yet, so every title is
VACANT in the game (pendingChampion names the TV champion):
- Undisputed WWE Championship: Sami Zayn (2nd reign, won Sep 11, 2026, SmackDown, Mexico City) — https://en.wikipedia.org/wiki/List_of_current_champions_in_WWE ,
  https://www.wwe.com/titlehistory/wwe-championship , https://www.wwe.com/shows/smackdown/2027-01-01/results
- World Heavyweight Championship: Roman Reigns (won Apr 19, 2026, WrestleMania 42 Night 2) — https://en.wikipedia.org/wiki/World_Heavyweight_Championship_(WWE) ,
  https://www.wwe.com/classics/titlehistory/world-heavyweight-championship
- NXT Championship: Grayson Waller (won Aug 30, 2026, Heatwave; retained Dec 22, 2026 NXT) — https://www.wwe.com/titlehistory/nxt-championship ,
  https://en.wikipedia.org/wiki/List_of_NXT_Champions
- WWE Tag Team Championship: The MFTs, Tama Tonga & Talla Tonga (won Aug 14, 2026, SmackDown; defend Jan 8, 2027) — https://en.wikipedia.org/wiki/Tag_team_championships_in_WWE ,
  https://www.f4wonline.com/news/wwe/tag-team-title-match-shiloh-hill-kevin-owens-to-team-up-on-next-wwe-smackdown
- World Tag Team Championship: The 946, Carmelo Hayes & Cruz Montana (won Dec 28, 2026, Raw) — https://www.wwe.com/titlehistory/raw-tag-team-championship ,
  https://en.wikipedia.org/wiki/Tag_team_championships_in_WWE
- NXT Tag Team Championship: Ultranueva, Noam Dar & Romeo Moreno (won Dec 12, 2026, NXT TLC; retained Dec 29, 2026) — https://en.wikipedia.org/wiki/NXT_Tag_Team_Championship ,
  https://www.wwe.com/shows/wwenxt/2026-12-29/results
- John Cena Classic Championship (men's): Zilla Fatu, awarded by Club WWE fan vote at The John Cena Classic (Raw special, Dec 14, 2026,
  Kissimmee FL); the women's belt went to Kelani Jordan. Commemorative: John Cena said the belts are never defended and the winners keep them
  — https://www.wwe.com/shows/the-john-cena-classic/2026 , https://en.wikipedia.org/wiki/John_Cena_Classic ,
  https://www.wrestlinginc.com/2350172/wwe-john-cena-classic-confirms-title-not-defended
- WWF World Heavyweight Championship (1988–1998), the 'Winged Eagle' belt (LEGACY, no current champion, vacant in the game): belt art =
  cut-out of the owner's photo IMG_2173. Design introduced Feb 5, 1988 (The Main Event, Hogan vs. André) and retired Mar 30, 1998 (Raw,
  Austin got the new belt); the full name 'World Heavyweight' stayed on the belt until 1998 although the title was often called the WWF
  Championship — https://en.wikipedia.org/wiki/WWE_Championship , https://www.wwe.com/classics/history-wwe-championship
- ECW World Championship (2006–2008) (LEGACY, no current champion, vacant in the game): belt art = cut-out of the owner's photo IMG_2192.
  The WWE-era ECW World Heavyweight Championship belt, used from Jun 13, 2006 (awarded to Rob Van Dam on the ECW on Sci Fi premiere) until
  the new silver design was unveiled Jul 22, 2008. Naming: ECW World Heavyweight Championship (Jun–Jul 2006), ECW World Championship
  (Jul 2006 – Aug 2007), ECW Championship (Aug 2007 – Feb 16, 2010, when the brand ended) — the game uses the owner's label
  'ECW World Championship (2006–2008)' for this belt design — https://en.wikipedia.org/wiki/ECW_World_Heavyweight_Championship ,
  https://www.wwe.com/titlehistory/ecw-championship , https://www.thesportster.com/every-wwe-championship-belt-design-2000s-spinner-intercontinental-ecw/
- ECW Championship (2008 – Unused) (LEGACY, no current champion, vacant in the game): belt art = cut-out of the owner's photo IMG_2193
  (IMG_2194 used for checking only); the 'C.M. PUNK' nameplate is blanked. A silver diamond-plate ECW title made late in CM Punk's ECW
  reign (which ended Jan 22, 2008), shelved in the WWE warehouse and never used on TV; WWE Vault first showed it in Dec 2024. A different
  design debuted Jul 22, 2008 — https://www.wrestleview.com/wwe-news/336875-wwe-reveals-previously-unseen-ecw-championship/ ,
  https://en.wikipedia.org/wiki/ECW_World_Heavyweight_Championship
Accessed 2027-01-02.
