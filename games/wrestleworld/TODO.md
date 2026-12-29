# WrestleWorld 2027 — backlog (mirrors progress.md)

## Phase 2 — Edit mode + belts + entrances ✅ (shipped 2026-12-28)
- [x] Crisp pixel rendering: integer device-pixel scaling, palette-snapped sprites, 1-px outlines, faces/brows/ears, name tag / colour marker option.
- [x] Ring detail: canvas weave + wear, fabric skirts with logos, padded mats, steel posts, stitched covers + hardware, pixel fans with signs/cheers, steel or padded barricades.
- [x] Rope types: Modern padded / Cable / Classic rope with per-rope + tape colours and rebound physics.
- [x] Wrestler editor (parts, colours, uploads + tattoos, turntable, stats, CPU logic, 35-slot moveset with previews, entrance), save/load/export/import.
- [x] Belt builder + champions + lineage; title matches; DQ/count-out keep the title.
- [x] Entrances with global + per-match toggle and skip.
- [x] Ring editor: 4/6 sides, rope/tape/pad/post/apron/mat/floor/crowd/stage options, logos, double-ring layout (drawn; playable in Phase 3).
- [x] Promotion editor with logo upload, roster, pack export/import (drop-in `packs/<id>/logo.png` kept).
### Phase 2 follow-ups
- [ ] Entrance: per-wrestler custom pose timeline, ramp-side pyro positions, entrance on the second ring.
- [ ] Turntable is a faux rotation of the side-view sprite; real front/back sprite views arrive with the 8-direction sprites (Phase 5).
- [ ] Ring editor camera zoom (close-ups currently pan only); per-pad logos for middle/bottom pads; barricade around the second ring.
- [ ] Belt editor: drag-to-edit custom plate outline (currently typed x,y pairs); per-layer image scaling handles.
- [ ] Move preview for chain/whip moves (shown as a static pair).

## Phase 3 — Stipulations & structures polish
- [ ] WarGames structure: two rings side by side under one roofed cage; any team size and rule set; optional staggered timed entries (coin-toss advantage) for 2+ per side; "Match Beyond" starts after all entrants; pins/subs anywhere; weapons; blood; CPU vs CPU.
- [ ] Ladder match AI (fetch, set up under the item, climb, knock rivals off) and item variants (belt/briefcase); ladder bridges.
- [ ] Steel cage door option, cage climbing fights at the top; barbed-wire board / exploding variants (optional).
- [ ] Table spots from the apron, tables on the floor, chair shots to the back, tack-bump animations, glass shards that cut.
- [ ] Balance pass: CPU-vs-CPU singles averaging 10–15 game minutes, submission-only finishes, near-fall drama.

## Phase 4 — Promotion packs (real, owner's call; never WWE)
- [ ] TNA Wrestling, Major League Wrestling, National Wrestling Alliance, Ring of Honor, 1FW, Combat Zone Wrestling, All Elite Wrestling (AEW — added by Chase 2026-12-28). Pack ids: `tna, mlw, nwa, roh, 1fw, czw, aew`.
- [ ] Use the owner's official roster links + belt reference photos (kept in the Hark workspace `sources/`, not committed) as the starting source list; record every URL + access date in each pack's `SOURCES.md`.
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
