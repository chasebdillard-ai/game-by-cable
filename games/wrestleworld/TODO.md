# WrestleWorld 2027 — backlog (mirrors progress.md)

## Ring overhaul ✅ (2026-12-29)
- [x] Taller ring (ringHeight tall/low), posts at the true corners, much bigger readable skirt logos (side logos, outline, trim, logo + text).
- [x] Post style round (connector bars) / square; pad shape rounded felt / long rectangular / classic; ropes taped bullrope / cable / classic / padded / barbed-wire-wrapped / barbed wire in place of ropes / no ropes, with physics + sounds.
- [x] New ring defaults round + felt + taped; real packs square + long unless the photo shows otherwise; TNA / NWA / MLW presets from the owner's ring photos; GCW / AEW / ROH posts + pads per their photos.
- [x] Nothing locked: Exhibition Venue + Arena size; any match type in any ring / venue / size (`tests/rings.mjs`). CPU vs CPU uses the full setup (`tests/watch-browser.mjs`).
- [x] Tables tag CPU stall fixed.
- [ ] Ring editor: per-corner post colours; exposed-turnbuckle toggle; WarCage shared middle posts; ropes visibly snagging (wire) animation.

## Looks redone from roster photos (2026-12-29)
- [x] TNA (53), MLW (33), NWA (50) hand-matched looks + billed heights (`tools/real-packs/<id>.looks.json`).
- [x] Headwear (+ beret), luchador masks, skull paint, fishnets, hair twists/locs/quiff/halfshave.
- [ ] Printed gear art (flags, faction tees) on hats and tops; hat brims that read on dark hair.

## Next up (Chase's late Phase 3 asks, 2026-12-28)
- [ ] **Build-An-Arena venues, round 2.** Shipped: 9 venue types (full-size arena, soundstage/TV studio, stadium, bar, backyard, beach, outdoor music venue; baseball stadium + cruise ship top deck added 2026-12-29) with floor, backdrop, crowd rows/density/palette, time of day, house lights, colour wash, strobe on big moments and smoke/haze. Still to do: venue-specific crowd *styles* (seated vs standing, lawn chairs, swimwear sprites), stadium day/night sky with light-tower beams on the ring, beach waves animation, bar tables/stools props, backyard trampoline/pool props usable as weapons, venue-aware camera framing so the backdrop is visible in matches.
- [ ] **Surface SFX, round 2.** Shipped: canvas thud + spring rattle scaled by impact × weight, floor thud, Modern padded / Cable (metallic ring) / Classic rope creaks, padded turnbuckle thump, steel/post clang, barricade crash, wood crack on table breaks, light-tube pop + shatter, ±6% pitch variation. Still to do: exposed-turnbuckle toggle in the ring editor (`exposedBuckles` already switches the sound), per-weapon sounds for kendo stick / trash can when those weapons exist, cage rattle on wrestler-into-cage contact.
- [ ] **Blood, round 2.** Shipped: drip trail while walking, pools while down, smears from hits, transfer on contact, stains on table tops, decal cap 320. Still to do: stains on ladder rungs and cage mesh, visible crimson-mask stages on the sprite face (currently uses the Phase 1 blood overlay).

## Battle Royal follow-ups (shipped 2026-12-29: match type `royal`, Exhibition + Tournament)
- [ ] Dedicated over-the-rope animation frames (press slam overhead, back body drop over the top, dangling skin-the-cat) once 8-direction sprites land.
- [ ] Timed-entry Royal Rumble variant (entrants every N seconds, 10–30 wrestlers); longest-time-in-the-ring stat.
- [ ] Eliminated wrestlers re-entering to attack (heel run-in), CPU heel stalling on the apron/floor.

## Accounts & cloud save ✅ (shipped 2026-12-30 — see AGENTS.md "Accounts + cloud saves"; built on Durable Object storage instead of D1, account REQUIRED to play per the owner, no guest play)
Everything a player keeps already lives in ONE versioned save document per slot (`src/data/save.js`, schema `schemas/save.schema.json`):
creations (wrestlers, belts, promotions), Build-An-Arena rings, the championship universe (holders + lineage), W/L records, settings, controls, last setup.
- [ ] **API:** a Cloudflare Worker route on the same deployment (`game.cable-tv.workers.dev`, worker name `game`, see repo `wrangler.jsonc`), e.g. `/api/ww27/*`, added as `main` script next to the existing static `assets` binding (`run_worker_first` for `/api/*`).
- [ ] **Storage:** D1 database `ww27` (tables `users(id, email UNIQUE, pw_hash, pw_salt, created)`, `sessions(id, user_id, expires)`, `saves(user_id, slot, name, doc JSON, rev, updated, PRIMARY KEY(user_id, slot))`). KV is an option for sessions only. Bindings to add in `wrangler.jsonc`: `d1_databases: [{ binding: "DB", database_name: "ww27", database_id: … }]`.
- [ ] **Auth:** email + password sign-up / sign-in; hash with a strong KDF (PBKDF2-SHA256 ≥ 210k iterations via WebCrypto in Workers, or scrypt/argon2 via WASM), per-user salt; constant-time compare; rate-limit sign-in attempts; httpOnly + Secure + SameSite=Lax session cookie; sign-out deletes the session; password reset by email later.
- [ ] **Client:** `CloudBackend` implementing the same calls as `LocalBackend` (`load(slot)`, `store(slot, doc)`, index/slots). Writes stay local first; a sync loop uploads the dirty doc (`onChange` hook already fires on every write) and resolves conflicts by `rev` + `updated` (newer wins per section; `mergeData()` for creations/records).
- [ ] **Guest play:** no account needed; local saves keep working. On first sign-in, offer to upload the guest save into a slot or merge it into the cloud save (`SAVE.mergeData`).
- [ ] **Save slots:** create / rename / delete / switch already exist locally (`SAVE.createSlot`, `switchSlot`, …) — add the UI (Options → Save slots) and mirror slots in D1.
- [ ] **Export / import kept:** whole-save JSON export/import (`SAVE.exportSave`, `importSave(doc, 'replace'|'merge')`) plus the existing per-item share codes.
- [ ] Tests: KDF + session unit tests, Worker integration test with Miniflare/`wrangler dev`, merge conflict cases.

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

## Phase 3 — Stipulations, structures, title universe ✅ (shipped 2026-12-28)
- [x] Championship on the line in ANY match type (normal, No DQ, submission, FCA, cage, ladder, barbed wire, WarCage, tag/tornado, triple threat, fatal 4-way); per-type title rules shown in Exhibition + results (`titles.titleRules`).
- [x] Ladder match: real belt art (or briefcase/trophy) hanging from a hook above the ring; stop-the-meter grab mini-game (3 grips), shake/tip the ladder, climb the other side → brawl on top; tap-anywhere on touch; CPU fetches, sets up, climbs, grabs and interrupts.
- [x] WarCage on the double ring under one roofed cage, any team size (1v1 included), optional staggered timed entries (coin toss), Lockdown, climbing between rings, second referee.
- [x] Steel cage door (door / over the top / both / off), drag-back, cage climbing + perch on top when escape is off.
- [x] Tables: lay an opponent on a set-up table, splash/slams break it into halves + splinters; light tubes pop and leave shards that cut.
- [x] Balance: CPU singles ~10–14 game-min, submission matches finish (5 rope breaks each), cage/ladder/WarCage finish (tools/balance.mjs).
- [x] Champions screen (by promotion, holders, belt, reign days/defenses, lineage) + Roster & Records (W/L/D, recent matches, title history); one save file (local now, cloud-ready).
### Phase 3 follow-ups
- [ ] Ladder bridges, ladder as a see-saw, ladders leaning in corners.
- [ ] WarCage: CPU spreads the fight across both rings more; weapons thrown in by entrants; 4-team WarCage.
- [ ] Entrances for WarCage end at the waiting spot outside the cage (currently they walk to the ring then reset).
- [ ] Cage: wrestlers fighting on top of the cage wall; dives off the WarCage roof.
- [ ] Triple threat / fatal 4-way: CPU breaks up pins more often; 3-4 team tag (Exhibition only offers up to 4 sides).
- [ ] Ring editor logo picker listing pack logos (`packs/<id>/logo.png`) for skirts, canvas, pads, posts and barricades (Phase 4, needs the logo files).

## Phase 4 — Promotion packs (real, owner's call; never WWE)
- [x] Pack 1/6 TNA (bdba8a4) · [x] Pack 2/6 MLW (`mlw`, 33 wrestlers, 6 titles as aired, Opera Cup) · [x] Pack 3/6 NWA (`nwa`, 50 wrestlers, 10 titles as aired) · [x] Pack 6/6 ROH (`roh`, 44 wrestlers, 8 titles as aired, all 8 belt photos, ring matched to the owner's 2 ring photos) · [x] Pack 4/6 GCW (`gcw`, 52 wrestlers, 3 titles as streamed — JCW World left out on owner's call; logo + 3 belt photos + ring from the owner's photo) · [x] Pack 5/6 AEW (`aew`, 191 wrestlers, 10 titles as aired incl. Trios, logo + Dynamite/Collision logos, 10 belt photos, Dynamite + Collision rings from the owner's photos)
- **OWNER RULE (Chase, 2026-12-29 03:23): no pixel-art belts anywhere.** Every belt comes from a real belt photo cut-out. Belts without a photo keep a clearly marked placeholder until a photo arrives.
- [x] **Owner 2026-12-29 04:26: no belts worn in matches** (worn-belt code removed). Title on the line → belt on a ringside podium in every venue/match type (Chamber floor, WarCage, no-desk arenas; ladder still hangs it); winner/retaining champion collects it after the bell; champions carry + raise the belt in entrances.
- [x] Real finishers, signatures + movesets for all six real packs (Cagematch + roster pages + Dec 2026 match reports; picks for champions/top names; 7 new library moves). [ ] Wrestlers still on style movesets (no source found / unresolvable names) — see the per-pack SOURCES.md tables. [ ] Proper over-the-shoulder carry pose (the entrance carry is drawn beside the shoulder on the HUD layer).
- [x] **NWA owner files:** 10 belt photo cut-outs, NWA logo + Powerrr show logo on the Powerrr ring (2026-12-29). [ ] NWA ring photo (preset is still an approximation).
- [ ] AEW: owner check of the TNT (replica) and Women's Tag (AI render) flags; `apronFx` skirt graphics editable in the ring editor; billed heights/weights for AEW (roster page has none).
- [ ] GCW: owner check of the Ultraviolent belt photo (promo graphic flag); a GCW show/event logo if wanted for the big screen.
- [x] **MLW owner files:** 6 belt photo cut-outs, MLW logo + Fusion show logo on the Fusion ring, Opera Cup photo (2026-12-29). [ ] MLW ring photo (preset is still an approximation). [ ] Owner check: World Heavyweight / World Tag replica flags, Opera Cup render flag.
- [x] **ROH owner files:** ROH logo (+ ring-print variants), 8 belt photo cut-outs, ROH ring preset matched to the owner's 2 ring photos (2026-12-29). [ ] **ROH TV show logo pending from owner** (the ROH Wrestling show uses the company logo for now). [ ] Owner check: World replica flag (watermark on the plate), Six-Man / Women's World render flags, Women's TV mirrored corner.
- [ ] TNA Wrestling, Major League Wrestling, National Wrestling Alliance, Ring of Honor, Game Changer Wrestling (GCW — replaced CZW, Chase 2026-12-29), All Elite Wrestling (AEW — added by Chase 2026-12-28). Pack ids: `tna, mlw, nwa, roh, gcw, aew`.
- [ ] Use the owner's official roster links + belt reference photos (kept in the Hark workspace `sources/`, not committed) as the starting source list; record every URL + access date in each pack's `SOURCES.md`.
- [ ] Rosters current as of Dec 2026 (official roster pages, Wikipedia personnel lists, Cagematch), pixel recreations by ring name (gear colours, hair, build), movesets.
- [ ] All current titles by name with accurate pixel belt designs (+ large renders); current champions as holders.
- [ ] Arena/ring looks from 2026 events (TNA 6-sided option, rope/apron/set colours). Each pack ships a preset ring matching Chase's photos (`/workspace/work/wrestleworld/sources/rings/`).
- [ ] Promotion logos from Chase (`/workspace/work/wrestleworld/sources/logos/{tna,mlw,nwa,roh,gcw,aew}-logo.png`; the JPEG-sourced ones need the background cut out) → `packs/<id>/logo.png`, usable in the ring editor for skirts, canvas, turnbuckle pads, posts and barricades. Not committed until Phase 4.
- [ ] Trios titles in the packs (AEW World Trios, ROH World Six-Man Tag Team) use `teamSize: 3` (tests already cover the fictional examples).
- [ ] Event/PPV name lists + drop-in image slots (`events/<slug>.png`) usable on aprons, pads, stage, intros.
- [ ] `SOURCES.md` per pack (URLs + access date) so packs can be refreshed.

## One More Run (DLC) follow-ups
- [x] Legends / Free Agents pack (17), real finishers, signature entrances, ringside managers, signings (2026-12-29).
- [ ] Chair-assisted versions of Van Daminator / Van Terminator / Arabian Facebuster / Air Sabu when a chair is in the ring.
- [ ] Manager interference options (distract the referee, trip, hand a weapon) behind an Exhibition toggle.
- [ ] Robe colour/photo check for Ric Flair '11 with the owner; optional black-singlet alt for Kurt Angle '16.
- [ ] Entrance camera: let the camera follow up the ramp so stage beats are fully framed.

## Phase 5 — FPWW feel & polish
### Done (2026-12-29)
- [x] Ring give + sound (board boom, rope stretch/twang, canvas dip, ring bounce ∝ impact × weight, footsteps, camera nudge).
- [x] Livelier animation: weight shift, limp, breathing, selling, slow get-ups, stagger steps, pose in-betweens, crisp frame cache.
- [x] Aerial + athletic moves (run up the corner, springboards, apron/top-rope dives to the floor, ballistic arcs, new move set); Sabu/RVD movesets.
- [x] Fire Pro grapple flow (lock-up sweet spot + meter, TOO EARLY gating, gassed lifts, crowd heat, comebacks, 2.9 near-falls, heel cheating, CPU styles).
- [x] Entrance walks (stride-matched, strut, ramp pause, apron step, through the ropes) + champions carry/raise the real belt.
- [x] RVD Jumping Spin Kick: real jump, full visible turn (sp axis: mirror + squash), extended leg, auto-spacing to the contact distance, snap-back + slide + back bump.
- [x] Collar-and-elbow lock-up spacing; ref kneels upstage of a cover; kick-out throws the attacker off; 2.9 text no longer garbled.
- [x] Snappier dives (~0.6 s to the floor; flips start off the launch).
- [x] CPU high-flyers/hardcore roll or knock opponents to the floor and follow with dives (Sabu vs RVD ~9/10 matches), finish times unchanged.
- [x] Entrance belt over the shoulder drawn in the world pass with per-facing layering (behind the back + strap across the chest).
### Left
- [ ] Taller sprites with more animation frames / true 8-direction facing (the spin uses mirror + squash of the side view).
- [ ] Lock-ups still overlap a little at the same depth (Fire Pro-style interlock is fine, but a dedicated tie-up pose pair would read better).
- [ ] Springboard moonsault onto a standing opponent lands as a hit with no catch/counter; dive-catch reversals and a defender bump bounce on impact.
- [ ] Camera framing for dives behind the ring (back edge) — the ring/barricade occludes part of the dive.
- [ ] Critical-hit flash, finisher cut-in; crowd chants.
- [ ] Menu polish (layered panels, transitions), iPhone Safari 60 fps profiling with the new world-pass belt + squash blits, portrait layout.
- [ ] More moves (target 250+), more taunts, more hair/attire parts.
