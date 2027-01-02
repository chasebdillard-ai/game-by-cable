// WWE Pack belts (owner, Chase 2027-01-02). Kept in their own file so more WWE titles can be added without touching the ring work in
// wwe.mjs. TO ADD A TITLE (owner sends a front photo):
//   1. cut it out with the Hark workspace tool work/ww-wwe-belts/tools/wwe_belt.py <photo> <id> games/wrestleworld/src/data/packs/wwe/belts
//      [--white for a photo on a white backdrop] — writes <id>.webp (512 px), <id>-s.webp (160 px), <id>.json; check it by eye
//   2. add one entry below (id = 'wwe-' + slug of the title), champion(s) as AIRED with a source in BELT_SOURCES
//   3. npm run packs:real wwe && node tests/wwe-belts.mjs
// Belts are cut-outs of the owner's photos (never redrawn, never pixel art) and are never worn in matches: podium at ringside, carried /
// raised in the entrance, held aloft by the winner. Tag titles carry `podiumPair`: two belts on the podium, one raised by each partner.
// Champions are the real ones as of the date in BELT_SOURCES; while a champion is not on the pack's roster yet the title stays VACANT in
// the game and `pendingChampion` names who holds it on TV (the builder maps it to holders once that wrestler is added).
const B = id => ({ photo: `data/packs/wwe/belts/${id}.webp`, photoSmall: `data/packs/wwe/belts/${id}-s.webp` });
const BELTS = [
  { id: 'wwe-undisputed-wwe-championship', name: 'Undisputed WWE Championship', short: 'Undisputed WWE', brand: 'SmackDown', world: true, photoPlate: 0.44,
    pendingChampion: ['Sami Zayn'], photoNote: 'owner PNG IMG_2141 (clean front cut-out, current design: black strap, gold centre plate, silver W, red swoosh, UNDISPUTED CHAMPION nameplate, red-W round side plates); IMG_2140 used for detail only' },
  { id: 'wwe-world-heavyweight-championship', name: 'World Heavyweight Championship', short: 'World Heavyweight', brand: 'Raw', world: true, photoPlate: 0.46,
    pendingChampion: ['Roman Reigns'], photoNote: 'owner PNG IMG_2143 (clean front cut-out, current design); IMG_2142 used for detail only' },
  { id: 'wwe-nxt-championship', name: 'NXT Championship', short: 'NXT', brand: 'NXT', world: true, photoPlate: 0.46,
    pendingChampion: ['Grayson Waller'], photoNote: 'owner JPEG IMG_2144 on a white backdrop, cut out (backdrop flood-filled from the border); IMG_2145 (3/4 view) used for detail only' },
  { id: 'wwe-tag-team-championship', name: 'WWE Tag Team Championship', short: 'WWE Tag Team', brand: 'SmackDown', teamSize: 2, podiumPair: true, photoPlate: 0.36,
    pendingChampion: ['Tama Tonga', 'Talla Tonga'], pendingTeam: 'The MFTs', photoNote: 'owner JPEG IMG_2146 on a white backdrop, cut out; IMG_2147 used for detail only' },
  { id: 'wwe-world-tag-team-championship', name: 'World Tag Team Championship', short: 'World Tag Team', brand: 'Raw', teamSize: 2, podiumPair: true, photoPlate: 0.4,
    pendingChampion: ['Carmelo Hayes', 'Cruz Montana'], pendingTeam: 'The 946', photoNote: 'owner JPEG IMG_2148 on a white backdrop, cut out; IMG_2149 used for detail only' },
  { id: 'wwe-nxt-tag-team-championship', name: 'NXT Tag Team Championship', short: 'NXT Tag Team', brand: 'NXT', teamSize: 2, podiumPair: true, photoPlate: 0.44,
    pendingChampion: ['Noam Dar', 'Romeo Moreno'], pendingTeam: 'Ultranueva', photoNote: 'owner PNG IMG_2150 (front render; its soft drop shadow removed); IMG_2151 used for detail only' },
  // John Cena Classic (Dec 14, 2026 Raw special): a fan-voted award belt, NOT a defended title (Cena: the winners keep it for good). Not a
  // spinner — the centre plate is fixed (Cena salute, 'Classic' script). Men's belt = Zilla Fatu; the women's version went to Kelani Jordan.
  { id: 'wwe-john-cena-classic-championship', name: 'John Cena Classic Championship', short: 'John Cena Classic', brand: 'Raw', commemorative: true, photoPlate: 0.24,
    pendingChampion: ['Zilla Fatu'], photoNote: 'owner photo IMG_2164 on a white backdrop (full belt incl. long strap ends), cut out; IMG_2163 used for detail only. Commemorative: awarded by Club WWE fan vote, never defended' },
  // LEGACY title (owner, Chase 2027-01-02): the WWF 'Winged Eagle' World Heavyweight Championship, the design used Feb 5, 1988 – Mar 30, 1998.
  // Not an active championship: no TV champion, so no pendingChampion — VACANT / LEGACY in the game, selectable in title matches, tournaments and
  // the Champions screen (a winner holds it in that save only). Name carries the years so it never reads as a current WWE title.
  { id: 'wwe-wwf-world-heavyweight-championship-1988', name: 'WWF World Heavyweight Championship (1988\u20131998)', short: 'WWF World Heavyweight (Winged Eagle)', brand: 'WWF', world: true, legacy: true, years: '1988\u20131998', photoPlate: 0.4,
    aired: 'Winged Eagle design, introduced by Hulk Hogan on The Main Event (Feb 5, 1988), retired on Raw (Mar 30, 1998) \u2014 legacy title, no current champion',
    photoNote: 'owner photo IMG_2173 (Winged Eagle on a grey-blue cloth backdrop): cut out by colour (cloth is blue-grey, strap neutral black) + a hand-read bottom/left edge so the black drop shadow under the strap is removed; nothing redrawn' },
  // LEGACY titles (owner, Chase 2027-01-02): WWE's ECW world title belt as revived in 2006 (design used Jun 2006 – Jul 2008) and the
  // silver 2008 ECW Championship prop that was made but never used on TV. Same rules as the Winged Eagle: no champion, VACANT / LEGACY.
  { id: 'wwe-ecw-world-championship-2006', name: 'ECW World Championship (2006–2008)', short: 'ECW World (2006–2008)', brand: 'ECW', world: true, legacy: true, years: '2006–2008', photoPlate: 0.4,
    aired: "WWE's revived ECW world title belt (gold, red ECW logos, blue globes, 'HARDCORE ECW WRESTLING' side plates), used from the ECW brand's launch (Jun 13, 2006, Rob Van Dam) until the new design of Jul 22, 2008 — legacy title, no current champion",
    photoNote: "owner photo IMG_2192 (dark purple cloth backdrop): cut out by hue (cloth purple, strap leather neutral black) + hand-read straight strap edges; the strap runs off both sides of the photo, so both ends are the photo's own crop; nothing redrawn" },
  { id: 'wwe-ecw-championship-2008-unused', name: 'ECW Championship (2008 – Unused)', short: 'ECW (2008 Unused)', brand: 'ECW', world: true, legacy: true, years: '2008', photoPlate: 0.6,
    legacyNote: 'Unused 2008 redesign — never defended on TV',
    aired: "Silver diamond-plate ECW Championship made late in CM Punk's reign (ended Jan 22, 2008), then shelved in the WWE warehouse — never seen or defended on TV; first shown by WWE Vault in Dec 2024. Legacy title, no current champion",
    photoNote: "owner photo IMG_2193 (lower, near-frontal panel; belt held against a grey shirt): hand-read outline (top snapped to the leather edge), strap ends = the photo's crop; the 'C.M. PUNK' nameplate text blanked with the plate's own clean pixels (vacant legacy title); nothing else redrawn" }
].map(b => Object.assign(b, B(b.id)));
export default BELTS;

export const beltSources = () => `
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
- WWF World Heavyweight Championship (1988\u20131998), the 'Winged Eagle' belt (LEGACY, no current champion, vacant in the game): belt art =
  cut-out of the owner's photo IMG_2173. Design introduced Feb 5, 1988 (The Main Event, Hogan vs. Andr\u00e9) and retired Mar 30, 1998 (Raw,
  Austin got the new belt); the full name 'World Heavyweight' stayed on the belt until 1998 although the title was often called the WWF
  Championship \u2014 https://en.wikipedia.org/wiki/WWE_Championship , https://www.wwe.com/classics/history-wwe-championship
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
`;
