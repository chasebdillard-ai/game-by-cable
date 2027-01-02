# WrestleWorld 2027 — asset credits

## Official branding (owner-supplied)
- **WrestleWorld 2027 official game logo** — supplied by the owner, Chase ("Cable"), 2026-12-29, as the official game logo ("A GAME by Cable ORIGINAL", flaming WRESTLE, chrome WORLD, 2027 plate, gold wings + ring shield). Original file: 2048×1152 JPEG (kept in the Hark workspace, not in the repo).
  Derived files in `src/assets/` (generated from that file; crops/resizes only, no redraw):
  - `wrestleworld-logo.webp|png` (1400 w, title screen) and `wrestleworld-logo-sm.webp|png` (560 w, menu header) — edges faded to transparent; PNG is a 256-colour fallback.
  - Home Screen / PWA icons: `apple-touch-icon.png` (180), `apple-touch-icon-167|152|120.png`, `icon-192|512.png` (purpose any), `icon-maskable-192|512.png` (lockup inside the 80% safe circle) — the "A GAME by Cable ORIGINAL" line is dropped at icon sizes, the lockup sits on a matching dark background.
  - `favicon.ico` (16/32/48), `favicon-32.png`, `favicon-16.png` — tight crop of the WRESTLE / WORLD / 2027 letters.
  - `og-image.jpg` — 1200×630 social share image.

## Sound effects — recordings (added 2026-12-29)
All recorded sounds are **CC0 1.0 (public domain dedication)** recordings from Freesound (license checked on each sound page 2026-12-29). No TV, broadcast or promotion audio is used anywhere. CC0 needs no attribution; we credit the recordists anyway.
The files in `src/audio/sfx/` are short mono MP3 cuts (trimmed, filtered, level-matched, crowd beds looped) made with `tools/sfx-bank.py` from the Freesound previews; the source recordings are not committed. Everything else (board boom / springs under the bumps, rope creaks, footsteps, whooshes, glass, tacks, wire, menu blips, chiptune themes, and the fallback for every recorded sound) is original WebAudio synthesis in `src/audio/audio.js`.

| Game file(s) | Used for | Source recording | Recordist | License |
|---|---|---|---|---|
| `ring1–ring6` | real wrestling-ring bumps (body slams, back bumps, ref slap body, turnbuckle thump) | [thud impact wrestling ring heavy wrestler fall on mat +breath exhale.flac](https://freesound.org/people/kyles/sounds/454221/) (#454221) | kyles | CC0 1.0 |
| `floor1` | body on the floor mats | [Body fall.wav](https://freesound.org/people/DylanTheFish/sounds/417994/) (#417994) | DylanTheFish | CC0 1.0 |
| `floor2, floor3` | body on the floor mats | [Body falling to floor.wav](https://freesound.org/people/jmdh/sounds/181177/) (#181177) | jmdh | CC0 1.0 |
| `punch1` | punches | [Face/Body Being Punched](https://freesound.org/people/elynch0901/sounds/464492/) (#464492) | elynch0901 | CC0 1.0 |
| `punch2–punch4` | punches, kicks (pitched down) | [Face Punch, Body Impact, 4x](https://freesound.org/people/Kinoton/sounds/503277/) (#503277) | Kinoton | CC0 1.0 |
| `chop1` | knife-edge chops, ref hand on the mat | [slap01.wav](https://freesound.org/people/rockwehrmann/sounds/72490/) (#72490) | rockwehrmann | CC0 1.0 |
| `chop2` | chops, ref hand on the mat | [slap02.wav](https://freesound.org/people/rockwehrmann/sounds/72491/) (#72491) | rockwehrmann | CC0 1.0 |
| `steel1` | steel chair shot, ladder (pitched down) | [metalhit4.wav](https://freesound.org/people/Flamiffer/sounds/467606/) (#467606) | Flamiffer | CC0 1.0 |
| `post1` | ring post / exposed steel | [Metal Pole Hit](https://freesound.org/people/Ev-Dawg/sounds/336000/) (#336000) | Ev-Dawg | CC0 1.0 |
| `chair1` | folding-chair clatter under a chair shot | [Folding chair](https://freesound.org/people/randbsoundbites/sounds/852927/) (#852927) | randbsoundbites | CC0 1.0 |
| `cage1, cage2` | steel cage / chain-link hits | [Chain fence hit_sequence-01.R.wav](https://freesound.org/people/Hupguy/sounds/138250/) (#138250) | Hupguy | CC0 1.0 |
| `barricade1` | guard-rail / barricade hits | [MetalFences.wav](https://freesound.org/people/sadc0415/sounds/236970/) (#236970) | sadc0415 | CC0 1.0 |
| `table1` | table breaking | [Breaking wooden table](https://freesound.org/people/Mateusz_Chenc/sounds/512218/) (#512218) | Mateusz_Chenc | CC0 1.0 |
| `table2` | table breaking | [Table Smash](https://freesound.org/people/NeoSpica/sounds/434146/) (#434146) | NeoSpica | CC0 1.0 |
| `bell` | ring bell (single ring; the finish rings it three times) | [Boxing Bell Signals](https://freesound.org/people/Mateusz_Chenc/sounds/520998/) (#520998) | Mateusz_Chenc | CC0 1.0 |
| `pyro_launch` | entrance pyro / spark fountains | [Firework Launch (2)](https://freesound.org/people/LukaCafuka/sounds/750685/) (#750685) | LukaCafuka | CC0 1.0 |
| `pyro_boom` | entrance pyro bang | [fireworks close.WAV](https://freesound.org/people/cupido-1/sounds/456314/) (#456314) | cupido-1 | CC0 1.0 |
| `cheer, pop` | finisher cheer, kick-out / entrance pops | [CRWDCheer_Cheering, Whistling, No Clapping_ShaneVincent_GSC24_BIN-AmbeoVR.wav](https://freesound.org/people/ShangusBurger/sounds/763946/) (#763946) | ShangusBurger | CC0 1.0 |
| `boo` | heel boos | [CRWDAngr_Booing, Angry_ShaneVincent_GSC24_BIN-AmbeoVR.wav](https://freesound.org/people/ShangusBurger/sounds/763924/) (#763924) | ShangusBurger | CC0 1.0 |
| `gasp` | crowd "ooh" on big spots / tables | [CRWDReac_Crowd Gasping In Surprise, Voiced 01_ShaneVincent_GSC24_XY-AKG214-96k.wav](https://freesound.org/people/ShangusBurger/sounds/763875/) (#763875) | ShangusBurger | CC0 1.0 |
| `nearfall` | rising crowd "ohhh" on a two-count | [CRWDReac_Excitement Build Up, Let Down, Some Words_ShaneVincent_GSC24_XY-AKG214-96k.wav](https://freesound.org/people/ShangusBurger/sounds/763884/) (#763884) | ShangusBurger | CC0 1.0 |
| `bed_low` | crowd bed: murmur (low heat) | [Crowd Talking Quietly Stadium.mp3](https://freesound.org/people/FunWithSound/sounds/381373/) (#381373) | FunWithSound | CC0 1.0 |
| `bed_mid` | crowd bed: reacting crowd (mid heat) | [R02-08-Applause and Cheering.wav](https://freesound.org/people/craigsmith/sounds/480684/) (#480684) | craigsmith | CC0 1.0 |
| `bed_hot` | crowd bed: hot crowd (high heat, near-falls) | [applause cheer ext medium crowd enthusiastic whistling for outdoor show nice if take out close claps.flac](https://freesound.org/people/kyles/sounds/455659/) (#455659) | kyles | CC0 1.0 |
| `buckle1, buckle2` | padded turnbuckle hit (a body whipped into / driven into the corner pad) | [punch on a heavy bag 2 edit](https://freesound.org/people/Luisa_Sanchez/sounds/816825/) (#816825) | Luisa_Sanchez | CC0 1.0 |
| `buckle3` | padded turnbuckle hit | [11) Punching bag.WAV](https://freesound.org/people/16FPanskaLipovska_Katerina/sounds/497918/) (#497918) | 16FPanskaLipovska_Katerina | CC0 1.0 |
| `springs1` | ring spring / turnbuckle-chain rattle under every ring bump and corner hit | [metal thing scaffolding spring open rattle ext.flac](https://freesound.org/people/kyles/sounds/637681/) (#637681) | kyles | CC0 1.0 |
| `springs2` | ring spring rattle under every ring bump | [Official Bedspring Test O.O](https://freesound.org/people/DeqstersLab/sounds/767354/) (#767354) | DeqstersLab | CC0 1.0 |
| `squeak1, squeak2` | rope squeak on rope runs, whips, springboards, leans | [Rubber squeeze 7.wav](https://freesound.org/people/deleted_user_2104797/sounds/330248/) (#330248) | deleted_user_2104797 | CC0 1.0 |
| `squeak3` | rope friction creak on rope contacts | [26.07.04- Creaky Playground Swing - Rope Friction 1](https://freesound.org/people/Valerie-Vivegnis/sounds/862995/) (#862995) | Valerie-Vivegnis | CC0 1.0 |
| `squeak4` | padded rope / turnbuckle cover creak | [Leather - Creak, soft](https://freesound.org/people/Vrymaa/sounds/734598/) (#734598) | Vrymaa | CC0 1.0 |

## Entrance music (2027-01-02)
`src/audio/music/*.mp3` — original entrance themes written and synthesised for WrestleWorld 2027 (no samples, no copied melodies,
riffs, progressions or arrangements): Cameron Rooftops (the Hardys), Streak Walk, Five-Star Groove, Straight Edge Walkout, Gage Riot,
Allin Uprising, Slater Overdrive, Riddle Last Call, Latimer Heatwave, Athena Run. © a GAME by Cable. MJF's slot "Dig Deep" (RW Smith,
YouTube Audio Library, royalty-free) waits for the owner's official file; credit "Dig Deep - RW Smith (YouTube Audio Library)".

DLC themes (2027-01-02): Last Salute (brassy hip-hop hype) and Long Island Loud (pop-punk party rock) — original tracks made for the game in the
style of two DLC wrestlers' real (licensed) themes, own melodies, synthesised with the same self-made tools (no samples, nothing copied).
Printed gear art of DLC wrestlers (data/packs/<pack>/gear/*.webp) is cut out of the owner's own reference photos on his decision (2027-01-02).
Island Warpath (tribal war drums, 2027-01-02) — original track for a DLC wrestler's slot, own melody, synthesised with the same self-made tools (no samples,
nothing copied). The DLC stomach lettering gear/umaga-samoa-belly*.webp is drawn for the game; portraits/umaga-wwe2009.webp is a cut-out of the owner's photo.
Main Event Thunder (2027-01-02, Hulk Hogan WWF 1993): original 80s/90s arena hard-rock hero anthem, E, 126 bpm, own riff + lead melody, same self-made
synth tools (no samples; nothing from his licensed theme). gear/hogan-tee-print.webp (red HULKAMANIA lettering) is drawn for the game (FreeSans Bold Oblique, GPL font, rendered to an image).
Dream Walk (WWE Pack, Cody Rhodes (WWE 2026) slot, 2027-01-02): original arena-rock track with a synthesised crowd "whoa-oh" chant, own melody, self-synthesised (no samples); audio/music/dream-walk.mp3. Cody's select portrait (data/packs/wwe/portraits/cody-rhodes.webp) and eagle thigh print (data/packs/wwe/gear/cody-eagle-thigh.webp) are cut-outs of the owner's photos (see data/packs/wwe/SOURCES.md).

The Queen's Dawn (Charlotte Flair, WWE Pack, 2027-01-02, owner's call): opens with the sunrise fanfare of Richard Strauss's "Also sprach Zarathustra" (1896) —
a public-domain composition — rendered for the game from the score with the same self-made synthesis (no recording of any performance, not the
Deodato arrangement, not WWE's), then an original regal rock/pop section (own progression, melody and arrangement). Generator: Hark workspace
ww-wwe-charlotte26/music/gen_charlotte.py.
Luz Sagrada (dramatic Latin orchestral, 2027-01-02) — original track for a DLC wrestler's slot, own melody, synthesised with the same self-made tools
(no samples, nothing copied). portraits/sin-cara-wwe2011.webp is a cut-out of the owner's photo; the mask is drawn in code (render/mask-sincara.js).
Heartbreak Strut (WWE Pack, Shawn Michaels (WWE 2008) slot, 2027-01-02): original 80s synth-pop strut (E minor, 100 bpm, own hook, FM bell lead, gated snare), self-synthesised (no samples; nothing from his licensed theme); audio/music/heartbreak-strut.mp3. Also sprach Zarathustra fanfare (Ric Flair (WWE 2008) slot): the opening of Richard Strauss's Op. 30 (1896, public-domain composition) rendered from the score by our own synthesis — no recording used, not the Deodato arrangement; audio/music/zarathustra-fanfare.mp3. Select portraits data/packs/wwe/portraits/shawn-michaels-wwe2008.webp and ric-flair-wwe2008.webp are cut-outs of the owner's photos (see data/packs/wwe/SOURCES.md).
