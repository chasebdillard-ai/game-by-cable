# Content Rating, Legal and Original IP {.major}

## Rating and age gate

- **Rating target:** Mature 17+ (Blood, Intense Violence, Strong Language, Use of Alcohol and Tobacco, Simulated Gambling). IARC rating through each storefront when the game ships on one; on our own site, the label and descriptors are shown on the landing page and title screen.
- **Age gate:** a neutral date-of-birth screen before any gameplay or account creation (no hint of the required age; no "I am 17+" checkbox). Under 17: a polite refusal screen and a session cookie plus local flag that blocks re-entry for 24 hours. No data is stored about refused users beyond that flag. Accounts store only a "17+ confirmed" boolean and the confirmation date, not the birth date.
- **COPPA and children's privacy:** the game is not directed to children; anyone who enters an age under 13 gets no account, no analytics and no cookies beyond the refusal flag. If we learn an account belongs to a child, we delete it within 72 hours. GDPR: in the EU/UK, the age of digital consent varies (13 to 16), which our 17+ gate already exceeds.
- **Gambling:** simulated gambling only. No real-money purchase of chips or in-game money, no cash-out, no prizes of monetary value, no loot boxes or paid random rewards anywhere in the game.

## Original IP rules

| Rule | Detail |
|---|---|
| Names | Every person, family, gang, company, product, station, street, district and car is invented. A name-check list is maintained; names are searched against real organized-crime figures, companies and existing games before lock. |
| No real crime families | No real crime family, gangster, politician, police department or federal agency is depicted. The FCOR is fictional. Real historical events inspire plot beats only in general shape. |
| Inspirations | The three internal inspirations (section 1.5) are never named in the game, store pages, trailers, ads, social posts or press materials. We do not say "like [game]" in marketing; press may make comparisons on their own. |
| No copied assets | No ripped models, textures, sounds, music, UI, fonts, logos, maps or layouts. No mission recreations. No lookalike characters. |
| Trademarks to avoid | The titles and terms of well-known crime games and films (for example "Grand Theft Auto", "Mafia", "The Godfather", "Corleone", the fictional cities and protagonists of those works), real car makers and models, real gun makers and model names, real oil, beverage and tobacco brands. |
| Vehicles and guns | Original designs; avoid any real model's distinctive grille, badge, silhouette or trade dress, which car and gun makers actively protect. |
| Music and fonts | Section 21; fonts only under licenses that allow embedding in games (for example the SIL Open Font License) |
| Title | **Silent Oath** needs a full trademark check before launch: USPTO and EUIPO searches (classes 9, 28, 41), common-law and store searches, domain and social handles, and a lawyer's clearance opinion. File an intent-to-use application in the US once cleared. |
| Cultural review | An Italian-American cultural consultant reviews the script, names and depictions; a sensitivity read for every community shown |
| Contributors | Every contractor signs a work-for-hire and IP assignment; AI-generated assets are allowed only for placeholders or where the tool's license grants commercial rights and a human artist reworks them; the asset manifest records tool and license |

## Legal documents needed before beta

Terms of Service, Privacy Policy, Cookie notice (only strictly necessary cookies by default), EULA for the desktop wrapper, Perks terms (section 29), DMCA/takedown contact, and a data-deletion request flow.

# Save System, Accounts and Privacy

Players must never lose their place. Saving is automatic, local first, and synced to the cloud when signed in.

## What is saved

| Data | Notes |
|---|---|
| Story state | Act, mission, checkpoints, choices, Honor, Respect, endings seen |
| Player | Position (safehouse or last checkpoint on load), health, outfit, wardrobe, skills, XP |
| Economy | Dirty and Clean Cash, Favors, Medallions, businesses, safes, properties |
| Vehicles | Garage contents with fuel, damage, mods, plates |
| World | Turf ownership, Notoriety per district, collectibles found, Strangers progress, weather and date |
| Settings | Saved separately per device (graphics) and per account (controls, accessibility) |

**Format:** a versioned schema (`schemaVersion`), serialized with MessagePack, compressed with the browser's CompressionStream (gzip), typically 40 to 150 KB per save. Migrations run on load for older schema versions; saves are never silently discarded.

## Local saves (IndexedDB)

- **Autosave** after every mission, checkpoint, purchase over $1,000 and every 5 real minutes in free roam, rotating across 3 autosave slots.
- **Manual saves:** 5 slots per profile, at safehouses, the hub, or anywhere outside combat and missions (from the pause menu).
- **Quicksave:** 1 slot (F5) outside missions.
- Writes are atomic: write the new record, verify, then swap the "latest" pointer. A crash mid-write never corrupts the previous save.
- Persistent storage is requested (`navigator.storage.persist()`) so the browser doesn't evict saves; a warning shows if denied, recommending sign-in.
- **Export/import** a save file from settings (for guests and backups).

## Cloud accounts

| Sign-in option | Notes |
|---|---|
| Play as guest | Default; local only; "link account" later moves all saves to the cloud |
| Email magic link | No password to remember |
| Passkeys (WebAuthn) | Recommended; works on phone and PC |
| Google, Apple, Discord sign-in | OAuth; Apple required if ever shipped on iOS as an app |

Every account has 3 **profiles** (separate playthroughs), each with the slots above. Cloud keeps the last **10 revisions** per slot for 30 days.

## Sync and conflict handling

1. Each save carries `deviceId`, `revision` (incremented per save), `playtimeSeconds`, `parentRevision` and a content hash.
2. On launch and every autosave while online, the client pushes saves; the server accepts a save only if its `parentRevision` matches the cloud's latest (optimistic concurrency, enforced in a Durable Object per account to serialize writes).
3. **Conflict** (two devices played offline from the same parent): the game shows both versions side by side with a screenshot thumbnail, last mission, money, playtime and device name, and the player chooses. The other version is kept as a backup revision for 30 days. Never auto-delete.
4. **Session lock:** only one device plays a profile online at a time; opening a second device offers "Take over here" (the first device pauses and saves).
5. Offline play always works; sync resumes when online.

## Anti-cheat basics

Silent Oath is single-player, so cheating mostly hurts no one. We protect only what touches other players or live rewards:

- **Leaderboards** (races, heists): the server accepts runs with a signed run summary (checkpoint times, vehicle, inputs digest) and rejects impossible values (speed above the car's maximum, times below physical limits); top-100 entries store replays for spot checks.
- **Live rewards** (season Medallions, Perks items): granted by the server from server-tracked challenge events, rate-limited per hour.
- **Economy sanity:** cloud saves with impossible deltas (for example +$10,000,000 in 5 minutes) are flagged and excluded from leaderboards, not deleted.
- **Bots and abuse:** Cloudflare Turnstile on sign-in and account creation; rate limits per IP and account on the API.
- Players can mod or cheat in their own offline save; a "modified save" flag simply keeps them off leaderboards.

## Privacy

Minimal data: account id, sign-in method, email (if used), 17+ flag, saves, settings, purchases, and pseudonymous gameplay analytics (section 30). No ad trackers, no selling data, no third-party ad SDKs. Players can download all their data and delete their account in settings; deletion clears D1 rows and R2 objects within 30 days (backups roll off in 30 days).

# Technical Architecture and Performance

## Stack

| Layer | Choice | Why |
|---|---|---|
| Language and build | TypeScript (strict), Vite, pnpm workspaces | Fast dev server, code splitting, tree shaking |
| Renderer | three.js `WebGPURenderer` with TSL node materials; automatic WebGL 2 backend | One material system for both APIs |
| Physics | **Rapier** (`@dimforge/rapier3d-compat`, WASM) in a Web Worker | Fast, deterministic, has a ray-cast vehicle controller and character controller |
| ECS | bitECS (data-oriented, typed arrays) | Thousands of entities with low GC pressure |
| Navigation | recast-navigation-js (navmesh per cell), lane graph for traffic | Pedestrians, police and gangs |
| Dialogue | ink (inkjs runtime) | Branching dialogue with variables (Honor, Respect) |
| Audio | Web Audio API, AudioWorklet engine synth | Low latency, spatial audio |
| UI | Lightweight DOM UI (Preact) over the canvas for menus; HUD in WebGL | Accessible menus, fast HUD |
| Assets | glTF 2.0 with meshopt compression and KTX2 (Basis Universal) textures; Opus audio | Small downloads, GPU-ready textures |
| Workers | Physics worker, streaming/decoding worker, AI worker (pathfinding), save worker | Keep the main thread for rendering and input |
| Storage | IndexedDB (saves), Cache API and OPFS (asset cache) | Instant second launch, offline play |
| Backend | Cloudflare Workers (Hono router), D1, R2, KV, Durable Objects, Turnstile, Analytics Engine | Cable already runs on Cloudflare |
| Hosting | Cloudflare (static assets on Workers or Pages), custom domain under the Game by Cable site | One platform, global CDN |

**Cross-origin isolation:** COOP and COEP headers are set so SharedArrayBuffer is available for zero-copy transforms between the physics worker and the renderer. If isolation is unavailable, the game falls back to message passing.

## Runtime architecture

```
Main thread:   input -> game loop (fixed 60 Hz logic, variable render) -> ECS systems
               -> render (three.js) -> HUD/UI
Physics worker: Rapier world, vehicles, character controllers; shares transforms via SAB
Stream worker:  fetch cells, decode meshopt/KTX2, build GPU-ready buffers
AI worker:      navmesh queries, traffic lane planning, police dispatcher
Save worker:    serialize, compress, IndexedDB writes, cloud sync
```

ECS systems run in a fixed order each tick: Input, Camera, PlayerControl, Vehicle, Weapons, AI decision, Animation, Physics sync, Weather, Audio, Streaming, Mission scripting, UI.

## World streaming

- The city is split into **256 m cells**; each cell has 3 versions: full (LOD0/1 meshes, collision, navmesh, props), proxy (merged LOD2 meshes), and impostor (billboard atlas for skyline).
- Load radius: full within 1 cell (desktop) of the player; proxy to 3 cells; impostors beyond. At driving speed the radius biases in the direction of travel (predictive loading using velocity x 6 seconds).
- Interiors load on approach to doors (prefetch at 30 m).
- Each cell has a budget: under 3 MB compressed download, under 6,000 draws of instanced props merged into under 120 draw calls.
- First playable download: under 25 MB (engine, Little Calabria, Renzo, first car). Full city cached on disk: about 600 to 900 MB, fetched as needed.

## Performance budgets per quality tier

| Budget | Low | Medium | High | Ultra |
|---|---|---|---|---|
| Frame time target | 33.3 ms (30 fps) | 33.3 / 16.7 ms | 16.7 ms (60 fps) | 16.7 ms or less |
| Draw calls (scene) | 250 | 600 | 1,200 | 2,000 |
| Visible triangles | 400,000 | 1.2 M | 3 M | 6 M |
| GPU texture memory | 256 MB | 512 MB | 1 GB | 1.5 to 2 GB |
| JS heap | 300 MB | 450 MB | 700 MB | 900 MB |
| WASM physics memory | 64 MB | 96 MB | 128 MB | 160 MB |
| Active rigid bodies | 150 | 300 | 500 | 800 |
| Animated characters (full rig) | 25 | 50 | 90 | 140 |
| Characters as impostors / crowd LOD | 30 | 60 | 120 | 200 |
| Active vehicles | 15 | 30 | 55 | 75 |
| Shadow casters | Sun only | Sun + 2 | Sun + 4 | Sun + 8 |
| Streaming radius (full detail) | 1 cell | 1 cell | 2 cells | 2 cells |
| Main-thread CPU per frame | 10 ms | 9 ms | 8 ms | 8 ms |

Techniques to hit the budgets: GPU instancing for all repeated props and crowds, merged static meshes per cell, LOD with screen-size switching, octahedral impostors for distant buildings and trees, baked lighting for static geometry, texture arrays and trim sheets, frustum and occlusion culling (cell portals plus a coarse GPU occlusion pass on WebGPU), animation LOD (update far characters at 15 Hz or less), and dynamic resolution scaling.

## Asset pipeline

1. Author in Blender (models), Substance or Material Maker / Quixel-style scanned workflows (materials), with CC0 and owned scans.
2. Export glTF; a Node pipeline (`gltf-transform`) runs: dedupe, weld, meshopt simplification for LODs, meshopt compression, KTX2 (UASTC for normals, ETC1S for color) and writes a per-cell bundle.
3. Lightmaps baked in Blender (Cycles) per cell and interior; probes exported as spherical harmonics.
4. A manifest (JSON) lists every asset with hash, size, license and source; content-hashed filenames on R2 allow infinite CDN caching.
5. CI fails a build if any cell or asset breaks its budget.

## Backend on Cloudflare

| Service | Use |
|---|---|
| Workers (Hono) | REST API: `/auth/*`, `/saves/*`, `/profile`, `/leaderboards/*`, `/liveops/config`, `/perks/redeem`, `/telemetry` |
| D1 | Accounts, profiles, save metadata (revision, hash, playtime), entitlements (Perks cosmetics), leaderboard entries, challenge progress |
| R2 | Save blobs (`saves/{account}/{profile}/{slot}/{revision}.bin`), replays, game assets (CDN) |
| KV | Live-ops config: weekly calendar, double-pay events, Wishlists, weather seed, feature flags, economy multipliers |
| Durable Objects | One per account: serializes save writes and the session lock; later, multiplayer rooms (section 28) |
| Turnstile | Bot protection on sign-in |
| Analytics Engine | Telemetry events (section 30) |
| Cron Triggers | Weekly rotations, leaderboard resets, data-retention cleanup |

API rules: JSON over HTTPS, JWT session tokens (short-lived) with refresh tokens in HttpOnly cookies, per-route rate limits, schema validation (zod) on every request, idempotency keys on writes.
