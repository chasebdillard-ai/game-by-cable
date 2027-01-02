// Entrance music slots (enhancement sprint, owner 2027-01-02). A wrestler's `music` (or entrance.theme) names a theme; when the name is
// listed here with a file, that recording plays (looped from loopStart to loopEnd; hitAt = the stop-start hit, when the entrance fires
// its pyro); otherwise — or until the file has loaded, or if it fails — the seeded chiptune generator in audio.js plays, as before.
// POLICY (owner 2027-01-02): this is a public game — no real copyrighted entrance themes. A real theme only when it is verified
// royalty-free / CC0 AND the owner supplies an official copy (never ripped from videos), credited below and in Options → About.
// Everything else is an original track written for the game in the wrestler's style (tempo, genre, signature hit), self-made
// (synthesised by /workspace tools, no samples), no melodies, riffs, progressions or arrangements copied.
export const TRACKS = {
  "Allin Uprising": { file: 'audio/music/allin-uprising.mp3', credit: "Allin Uprising \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "grunge skate punk", bpm: 128, hitAt: 1.875, loopStart: 3.75, loopEnd: 18.75 },
  "Athena Run": { file: 'audio/music/athena-run.mp3', credit: "Athena Run \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "nu-metal", bpm: 95, hitAt: 2.526, loopStart: 5.053, loopEnd: 25.263 },
  "Cameron Rooftops": { file: 'audio/music/cameron-rooftops.mp3', credit: "Cameron Rooftops \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "late-90s alt-metal / hard rock instrumental", bpm: 100, hitAt: 2.4, loopStart: 4.8, loopEnd: 28.8 },
  "Five-Star Groove": { file: 'audio/music/five-star-groove.mp3', credit: "Five-Star Groove \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "funk rock", bpm: 104, hitAt: 2.308, loopStart: 4.615, loopEnd: 23.077 },
  "Gage Riot": { file: 'audio/music/gage-riot.mp3', credit: "Gage Riot \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "hardcore punk / d-beat", bpm: 172, hitAt: 1.395, loopStart: 2.791, loopEnd: 16.744 },
  "Latimer Heatwave": { file: 'audio/music/latimer-heatwave.mp3', credit: "Latimer Heatwave \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "glam rock stomp", bpm: 120, hitAt: 2.0, loopStart: 4.0, loopEnd: 20.0 },
  "Riddle Last Call": { file: 'audio/music/riddle-last-call.mp3', credit: "Riddle Last Call \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "stoner rock", bpm: 84, hitAt: 2.857, loopStart: 5.714, loopEnd: 28.571 },
  "Slater Overdrive": { file: 'audio/music/slater-overdrive.mp3', credit: "Slater Overdrive \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "electro rock", bpm: 140, hitAt: 1.714, loopStart: 3.429, loopEnd: 17.143 },
  "Straight Edge Walkout": { file: 'audio/music/straight-edge-walkout.mp3', credit: "Straight Edge Walkout \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "punk metal", bpm: 150, hitAt: 1.6, loopStart: 3.2, loopEnd: 19.2 },
  "Streak Walk": { file: 'audio/music/streak-walk.mp3', credit: "Streak Walk \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', style: "industrial metal stomp", bpm: 92, hitAt: 2.609, loopStart: 5.217, loopEnd: 26.087 },
  // DLC themes (2027-01-02), original tracks in the style of the wrestler's real entrance (their real themes are licensed); `about` = named in
  // Options → About while a wrestler who uses it is in the player's roster
  "Last Salute": { file: 'audio/music/last-salute.mp3', credit: "Last Salute \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', about: true, style: "brassy hip-hop hype", bpm: 90, hitAt: 2.667, loopStart: 5.333, loopEnd: 26.667 },
  "Long Island Loud": { file: 'audio/music/long-island-loud.mp3', credit: "Long Island Loud \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', about: true, style: "pop-punk party rock", bpm: 164, hitAt: 2.927, loopStart: 4.39, loopEnd: 16.098 },
  "Island Warpath": { file: 'audio/music/island-warpath.mp3', credit: "Island Warpath \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', about: true, style: "tribal war drums", bpm: 96, hitAt: 5.0, loopStart: 7.5, loopEnd: 27.5 },
  "Luz Sagrada": { file: 'audio/music/luz-sagrada.mp3', credit: "Luz Sagrada \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', about: true, style: "dramatic Latin orchestral", bpm: 100, hitAt: 4.8, loopStart: 7.2, loopEnd: 26.4 },
  "Main Event Thunder": { file: 'audio/music/main-event-thunder.mp3', credit: "Main Event Thunder \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', about: true, style: "80s/90s arena hard-rock hero anthem", bpm: 126, hitAt: 3.81, loopStart: 5.714, loopEnd: 28.571 },
  "Dream Walk": { file: 'audio/music/dream-walk.mp3', credit: "Dream Walk \u2014 original WrestleWorld theme (a GAME by Cable)", license: 'original', about: true, style: "arena rock anthem with a crowd chant", bpm: 76, hitAt: 3.158, loopStart: 6.316, loopEnd: 31.579 },
  // Charlotte Flair (2026), owner 2027-01-02 ("use the Ric Flair theme ... put our own female spin on it"): the public-domain Strauss
  // "Also sprach Zarathustra" (1896) sunrise fanfare, rendered for the game from the score (no recording used), into an original regal rock/pop section
  "The Queen's Dawn": { file: 'audio/music/the-queens-dawn.mp3', credit: "The Queen's Dawn \u2014 original WrestleWorld theme (a GAME by Cable); opens with Richard Strauss's Also sprach Zarathustra (1896, public domain), rendered for the game", license: 'original', pd: 'Richard Strauss, Also sprach Zarathustra, Op. 30 (1896) \u2014 public-domain composition, self-rendered from the score', about: true, style: "Strauss sunrise fanfare into regal rock/pop", bpm: 120, hitAt: 3.0, loopStart: 10.0, loopEnd: 26.0 },
  // MJF (AEW): his real theme "Dig Deep" by RW Smith is a royalty-free YouTube Audio Library track (2014). The owner supplies the official
  // file (YouTube Studio → Audio Library download); until it is added here (file: 'audio/music/dig-deep.mp3'), the chiptune plays.
  'Dig Deep': { file: null, credit: 'Dig Deep - RW Smith (YouTube Audio Library)', license: 'YouTube Audio Library (royalty-free)', style: 'hard rock', bpm: 0, hitAt: null, pendingFile: true },
};
/** credits lines for Options → About (only tracks that actually ship a file) */
export function musicCredits() { return Object.entries(TRACKS).filter(([, t]) => t.file && t.license !== 'original').map(([, t]) => t.credit); }
/** named credits for original themes flagged `about`, only for themes used by a wrestler the player has (used = Set of theme names) */
export function listedCredits(used) { return Object.entries(TRACKS).filter(([n, t]) => t.file && t.about && used && used.has(n)).map(([, t]) => t.credit); }
