# Silent Oath — saves

How the game keeps a player's place, today and after accounts land. Code: `src/save.ts` (providers), `src/game.ts` (`makeSave`, `loadSave`, `saveGame`), `src/main.ts` (title Continue, pause Save/Load).

## What is live now (local saves)

- **Where**: IndexedDB database `silent-oath`, object store `saves`, keyed by slot. Every write is mirrored to `localStorage` under `so-save-<slot>` (written through a `-tmp` key first so an interrupted write never corrupts the last good save). Reads try IndexedDB, then localStorage.
- **Slots**: `auto` and `manual`. Continue and Load pick whichever is newer.
- **When it saves**
  - Auto-save every 60 s while playing, skipped while wanted (any stars) or dead.
  - At mission start and mission steps (`missions.ts`).
  - Manual: pause menu Save, the Valli Motors garage, the car menu, and sleeping in your flat (sleep also heals).
  - On tab hide / page close and before a GPU-crash restart (`game.ts`, so a WebGL context loss resumes from a fresh autosave at a lower graphics tier).
- **What is in a save** (`SaveData`, `version: 1`): playtime, cash, health, position and heading, time of day, weather, outfit and owned outfits, finished missions and the current mission step, the parked/driven car (model, paint, fuel, engine, condition, flat tyres, position), stats, and `ext` — a free-form bag for systems added after v1 (garage, inventory, story flags, DLC entitlements). New systems put their state in `ext` so old saves keep loading.
- **Validation**: a save loads only if `version === 1` and `pos` is an array; anything else is ignored rather than crashing the title screen.
- **Other local keys**: `so-settings` (graphics/audio/controls), `so-age-ok` (17+ gate), `so-alive` / `so-gpu-note` (crash detection that drops a graphics tier on the next load).

Limits: local saves live in one browser on one device. Clearing site data, private/incognito windows and iOS storage eviction (Safari can purge site data after ~7 days without a visit unless the site is added to the Home Screen) can lose them. The pause screen shows the last save time.

## Planned (Phase 2): accounts and cloud saves

`CloudSaveProvider` in `save.ts` already speaks the API below; it is not wired up yet.

- **Backend**: a Cloudflare Worker (separate from the static `game` site Worker) with **D1** for accounts and save metadata, **R2** for save blobs (JSON, gzip), and KV or a Durable Object for sessions/rate limits.
- **Sign-in**: email magic link or passkey; the Worker issues a short-lived bearer token. No passwords stored in the repo or client.
- **API** (all with `Authorization: Bearer <token>`):
  - `GET /saves` → `[{ slot, savedAt }]`
  - `GET /saves/:slot` → `SaveData`
  - `PUT /saves/:slot` with `If-Match: <savedAt of the copy the client started from>` → 409 if the cloud copy is newer (conflict)
  - `DELETE /saves/:slot`
- **Sync rule**: local stays the primary write (instant, offline). When signed in, every save is also pushed to the cloud; on load the newer of local and cloud wins, and on a 409 the player picks ("This device: 2 h ago / Cloud: 10 min ago").
- **D1 tables** (sketch): `users(id, email, created_at)`, `saves(user_id, slot, saved_at, playtime, r2_key, size)`; R2 key `saves/<user_id>/<slot>.json.gz`.
- **Migration**: on first sign-in, the existing local `auto` and `manual` slots upload as the account's first saves.

## Rules for anyone changing saves

- Never break old saves: add fields as optional or under `ext`; bump `version` only with a migration in `validate()`.
- Never store secrets, tokens or personal data in `SaveData`.
- Keep auto-save off while wanted so players can't save-scum a chase.
