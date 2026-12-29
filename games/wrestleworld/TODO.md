# WrestleWorld 2027 — backlog (mirrors progress.md)

## Phase 2 — Edit mode + belts + entrances
- [ ] Wrestler editor: parts list + colour picker + turntable preview (FPWW layout); name/nick/height/weight/style/alignment; layered colours; image/decal upload (tattoos/attire) stored locally; stats; CPU logic sliders; full moveset per slot with animated move preview; entrance editor (walk style, pose, lighting colour, pyro/smoke, music); save to localStorage; export/import JSON share codes.
- [ ] Belt/title editor: plate silhouettes incl. custom polygon, layered engraving, multiple side plates, strap textures, gems, image drop-in; division; assign holders; large render for intros/results.
- [ ] Championship match toggle in exhibition; title change on win + history; belt shown on entrance/results/ladder item.
- [ ] Entrances (~10–15 s): ramp walk, apron/turnbuckle pose, lighting colour, pyro/smoke, theme, nameplate, belt held; skip with any button; tag teams enter together; global + per-match toggle.
- [ ] Ring/arena editor: 4/6-sided, top/middle/bottom rope colours, pads (+logo per pad), posts, apron colour + logo per side, mat colour + centre logo, barricade, ramp/stage, entrance set, crowd density, lighting; save/load; arenas inside packs; double-ring layout.
- [ ] Promotion editor + user image upload for logos/belts/aprons (local); pack export/import.

## Phase 3 — Stipulations & structures polish
- [ ] WarGames structure: two rings side by side under one roofed cage; any team size and rule set; optional staggered timed entries (coin-toss advantage) for 2+ per side; "Match Beyond" starts after all entrants; pins/subs anywhere; weapons; blood; CPU vs CPU.
- [ ] Ladder match AI (fetch, set up under the item, climb, knock rivals off) and item variants (belt/briefcase); ladder bridges.
- [ ] Steel cage door option, cage climbing fights at the top; barbed-wire board / exploding variants (optional).
- [ ] Table spots from the apron, tables on the floor, chair shots to the back, tack-bump animations, glass shards that cut.
- [ ] Balance pass: CPU-vs-CPU singles averaging 10–15 game minutes, submission-only finishes, near-fall drama.

## Phase 4 — Promotion packs (real, owner's call; never WWE)
- [ ] TNA Wrestling, Major League Wrestling, National Wrestling Alliance, Ring of Honor, 1FW, Combat Zone Wrestling.
- [ ] Rosters current as of Dec 2026 (official roster pages, Wikipedia personnel lists, Cagematch), pixel recreations by ring name (gear colours, hair, build), movesets.
- [ ] All current titles by name with accurate pixel belt designs (+ large renders); current champions as holders.
- [ ] Arena/ring looks from 2026 events (TNA 6-sided option, rope/apron/set colours).
- [ ] Event/PPV name lists + drop-in image slots (`events/<slug>.png`) usable on aprons, pads, stage, intros.
- [ ] `SOURCES.md` per pack (URLs + access date) so packs can be refreshed.

## Phase 5 — FPWW feel & polish
- [ ] Taller sprites with more animation frames / 8-direction facing; smoother multi-frame anims.
- [ ] Critical-hit flash, finisher cut-in, camera nudge; crowd chants; minimal HUD by default (done) with optional bars (done).
- [ ] Menu polish (layered panels, transitions), sound polish, iPhone Safari 60 fps profiling, portrait layout.
- [ ] More moves (target 250+), more taunts, more hair/attire parts.
