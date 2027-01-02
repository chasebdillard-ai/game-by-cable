# Silent Oath store (card sales via Square)

Not under site/ on purpose: everything in site/ is served publicly.

Set up 2026-12-27 for Chase. $10.35 one-time (lowered from $15.99 by Chase on 2026-12-27 7:39 PM ET; the Square link was repriced in place, same URL, and any earlier $15.99 payment still counts as paid), card only (card, Apple Pay, Google Pay; no Cash App, Venmo, crypto, bank).

> **2027-01-01 1:07 AM ET (Chase): DELAYED, pre-orders taken down.** Launch moved Sun Feb 14 -> **Wed Apr 14, 2027 12:00 AM ET**
> (`2027-04-14T04:00:00Z`); early access moved with it to Mon Apr 12, 2027 12:00 AM ET (`2027-04-12T04:00:00Z`), same in cable
> `store/silent-oath.json`. `site/store.json` is `"mode": "off"` with `preorder_opens` cleared, so no button shows and nothing
> switches back on by itself; the landing + /purchase/ carry the static line "Delayed — now launching April 14, 2027" and the
> Oath Keeper Pack block is `hidden`. The Square link ZCZFL4PM2QVK3MKB is still active (no safe toggle in the repo; it is
> just not linked from the site). To reopen: set mode `auto`/`preorder`, restore `preorder_opens` if wanted, un-hide
> `#oath-keeper-pack`, and swap the static wording back. The table below is the original (pre-delay) schedule.

## Schedule (site/store.json, `"mode": "auto"`)
| When (ET) | UTC | Site |
|---|---|---|
| until Thu Dec 31, 2026 11:59 PM | before 2027-01-01T05:00Z | no buy button; pills read **Available for Pre-Order \| 1.1.2027** |
| Fri Jan 1, 2027 12:00 AM | 2027-01-01T05:00Z | **Pre-order · $10.35** button (charged now; downloads unlock at launch; full refund any time before launch) |
| Sun Feb 14, 2027 12:00 AM (launch) | 2027-02-14T05:00Z | **Buy · $10.35**, downloads right after checkout |

No manual step: `site/store.js` switches by the visitor's clock against these UTC times (a page left open flips by itself),
and the Square sync seals download links into buyers' entries only from launch on (first sync after 05:00Z, within ~15 min).
Manual overrides in `mode`: `off` (no buy button, landing copy untouched), `preorder`, `live`.
If launch moves, change `launch` in BOTH site/store.json and chasebdillard-ai/cable store/silent-oath.json.

## Oath Keeper Pack + add-ons (2026-12-27, Chase)
- **Pre-order bonus**: every paid game payment ($10.35; or $15.99 before the price change) made before launch is a pre-order and gets the Oath Keeper Pack:
  48-hour early access (download links sealed from `early_access` = Fri 2027-02-12 05:00Z = 12:00 AM ET; everyone
  else from launch, Sun 2027-02-14 05:00Z), an Oath Keeper redeem code (`OATH-XXXX-XXXX-XXXX`, unlocks the seven in-game
  bonuses), and the digital extras (soundtrack MP3 zip + art book PDF) right away. Paid-only rule unchanged.
- **Add-ons after launch**: each bonus except early access is sold alone for **$1.50**, card only, same Square location
  and statement (`SQ *GBC SILENT OATH`). Nine payment links (cable `store/silent-oath.json` `addons`, item names
  `GAME by Cable | SILENT OATH – <bonus>`): The First Favor, Brancati Black Sedan, Sunday Best Outfit, Noir Mode,
  Engraved .38 Revolver, Hideout Extras, $5,000 Starting Stake, Soundtrack, Digital Art Book. Made by the cable workflow
  mode `create-addon-links`. The site shows them only in live mode (from launch): `store.js` reads the links from
  `addons_url` at that point, so they are not in the page before launch (they are in the public cable config).
- Each paid add-on payment gets its own sealed entry (same email + that payment's receipt number) holding a per-item
  code (`FAVR`/`SEDN`/`SUIT`/`NOIR`/`ENGR`/`HIDE`/`STAK`) or, for the soundtrack / art book, its download link.
- **Codes**: `games/silent-oath-godot/tools/redeem_codes.py` (same functions in cable `scripts/silent_oath_square.py`).
  Code = HMAC of a secret seed; the game ships only truncated salted SHA-256 hashes (`data/redeem_hashes.json`, 4096
  Oath Keeper + 2048 per item) and checks offline (Extras > Redeem code). The seed is in the owner's Hark vault
  ("Silent Oath redeem-code seed") and **must be added as the Actions secret `SO_CODE_SEED` in chasebdillard-ai/cable**
  (Settings > Secrets and variables > Actions); until then entries show "code pending" (they fill in on the next sync).
  Never change the seed after builds ship, or old codes stop matching.
- **Extras files**: game-by-cable prerelease `so-extras-2026-12-27` (uploaded by `.github/workflows/so-extras-upload.yml`
  from the `so-extras` branch); URLs in cable config `extras_files`.
- **Honest limits**: offline codes can be shared (honor system): the game cannot tell who typed a code. The extras and the
  builds are public-repo release assets (see below). Making builds/extras private (option 1 below) fixes the files;
  codes would need an online check to stop sharing.

## Square (lives in chasebdillard-ai/cable, where the SQUARE_ACCESS_TOKEN secret is)
- Script `scripts/silent_oath_square.py`, workflow `.github/workflows/silent-oath-square.yml` (manual modes diagnose /
  create-location / create-link / sync; sync every 15 min), config `store/silent-oath.json`, output
  `store/silent-oath-purchases.json` (read by /purchase/ from raw.githubusercontent.com).
- Square location `L4EA384DBRWAY` "Game by Cable", business name `GbC SILENT OATH` (separate from Cable+'s
  `LS259Q4EWA3ER`, so Cable+ statements are unchanged). Card statement: `SQ *GBC SILENT OATH`.
- Payment link `ZCZFL4PM2QVK3MKB` https://square.link/u/U8clghi9 — line item `GAME by Cable | SILENT OATH`, $10.35 USD.
  A payment link always takes payments; the site only hides the button.
- Only PAID payments unlock (status COMPLETED + card CAPTURED + not fully refunded); a full refund removes access next sync.

## Buyer flow
Checkout -> redirect to /purchase/?paid=1 -> buyer enters checkout email + Square receipt number -> the page derives a
PBKDF2 key, finds the buyer's sealed entry and decrypts it (pre-order notice with countdown, or download buttons).
No emails or download URLs appear in the site code or the purchases file in the clear.

## Honest limits
The downloads are GitHub release assets of this **public** repo (godot-* prereleases), and the game's source is public
here too. Anyone who browses the repo's Releases page can download the builds without paying. The purchase page only
keeps the URLs off the site. Real protection needs one of:
1. **Private builds repo** (recommended, no Cloudflare token needed for step a): a) the godot-builds workflow uploads to
   a private repo instead of public prereleases; b) a small delivery Worker (needs a Cloudflare Workers token or Workers
   Builds hookup, plus a fine-grained GitHub token as a Worker secret) checks the buyer's key and answers with a
   302 to the short-lived signed asset URL GitHub issues for private releases.
2. **R2 bucket** behind the same Worker (needs Cloudflare token + R2 enabled; 600 MB builds fit R2's free egress).
3. Make game-by-cable private (also hides the source; Cloudflare Workers Builds works with private repos).
Until one of these is done, old public prereleases should be deleted before launch.

---

# WrestleWorld 2027 — One More Run (DLC) store (2026-12-29, Chase)

> **2026-12-30 PRE-SALE (Chase: "allow people to create their accounts and purchase any DLC packs now"):** `games/wrestleworld/src/store.json`
> `mode: live` + `packs.passport.sales: live` — One More Run and the Passport Pack pre-order are on sale BEFORE launch, from the landing page's
> Account & DLC section and the buyer page, for signed-in WrestleWorld accounts only; the buyer page adds the code to the signed-in account
> (`/ww-account/redeem`). Cable `wrestleworld-square.yml` is also started at the end of every Cable+ Square sync (`perks-square.yml`, ~5 min; cable 0e8395b). See
> games/wrestleworld/AGENTS.md "Pre-launch accounts + DLC pre-sale".

Owner, 5:27 AM ET: "Let's make the game free, but the One More Run DLC pack will be $2.25." The base game is free to play
(nothing asks for payment for it); the **One More Run** legends pack (17 entries: 16 legends + Ric Flair as a manager) is
**$2.25 USD one-time**, card only (card, Apple Pay, Google Pay; no Cash App, Afterpay, bank or crypto). Silent Oath's link,
prices and files above are unchanged.

## Square
- Payment link `LX6DTLB2UASMS3ZM` **https://square.link/u/qEgTH8s5** — line item `GAME by Cable | WRESTLEWORLD – One More Run (DLC)`,
  $2.25, reference `GBC-WW-OMR`, payment note `GbC WRESTLEWORLD OMR`; redirect after paying:
  https://game.cable-tv.workers.dev/wrestleworld/purchase/?paid=1. Created + verified (order total 225 USD, location
  L54J763CR93ER) by cable workflow run 52505763149 on 2026-12-29.
- Location: its own Square location `L54J763CR93ER` "Game by Cable - WrestleWorld '27", business name **`GbC WrestleWorld '27`**
  (Chase approved the name 2026-12-29 5:54 AM ET; created by cable workflow mode `create-location`, run 52505659980). The checkout
  page header reads "GbC WrestleWorld '27"; card statements use that business name (Square adds `SQ *` and may uppercase or
  shorten it; the Locations API has no separate statement-descriptor field, so nothing else can be set).
- The first link `NJA3FKAU7IN5PTHJ` (https://square.link/u/fiTqzYpH, on the shared Silent Oath location `L4EA384DBRWAY`, header
  "GbC SILENT OATH") was replaced and **deleted** (cable mode `delete-old-links`, run 52505895174; Square cancelled its order
  template, the link now 404s). It never took a payment; sync still reads `L4EA384DBRWAY` for WrestleWorld payments anyway
  (cable `store/wrestleworld.json` `old_links`). Silent Oath's location and links are untouched (`delete-old-links` refuses any
  id in `store/silent-oath.json`).
- Lives in chasebdillard-ai/cable: `scripts/wrestleworld_square.py` (reuses `silent_oath_square.py` helpers, which are not
  modified), tests `scripts/test_wrestleworld_square.py`, workflow `.github/workflows/wrestleworld-square.yml`
  (modes diagnose / create-link / create-location / delete-old-links / sync; **sync every 15 min**), config `store/wrestleworld.json`. Same `SQUARE_ACCESS_TOKEN`
  secret; no extra secret needed.
- **Paid-only**: a payment counts only when COMPLETED + card CAPTURED + not fully refunded + $2.25 USD + matched by note,
  order reference or line-item name. A full refund drops the buyer's entry and code hash on the next sync.

## Unlock flow
1. Buyer pays through the link (in-game button "One More Run DLC – $2.25", in every roster picker's LEGENDS tab and Options → DLC).
2. Within ~15 min the sync writes `store/wrestleworld-purchases.json` (buyer id = PBKDF2(email|receipt, salt
   `wrestleworld-store-v1`, 150k) → AES-GCM sealed `{code: WWOMR-XXXX-XXXX-XXXX}`) and `store/wrestleworld-codes.json`
   (truncated salted SHA-256 hashes of paid codes). No emails or plain codes are public.
3. Buyer opens `/wrestleworld/purchase/` (button GET MY CODE), enters checkout email + Square receipt number → sees the code.
4. In the game: ENTER CODE → the game hashes it and checks the paid list (or an owner hash) → stored in the save's `dlc`
   section (kept in exports/imports and new slots). All 17 legends unlock everywhere. Online codes are re-checked at boot
   (refund → locked again).
- Codes stay the same across syncs (the sync re-opens the buyer's old entry); a new buyer's code is an HMAC of the payment id.
- Honest limit: it's a browser game, so a determined player can edit their save; the code is honor-system like Silent Oath's.

## Switch (`games/wrestleworld/src/store.json`, rebuild after changing)
`mode`: `off` = no buy button (legends stay locked; codes still work) · `auto` (set) = the button shows
"Fri Jan 22, 5 PM ET" and isn't clickable until **Fri Jan 22, 2027 5:00 PM ET (2027-01-22T22:00:00Z)**, then opens the
payment link · `live` = buy now. The payment link itself always takes payments; the switch only hides the button.

## Paid packs on PRE-ORDER — Passport Pack (2026-12-30, Chase)
Owner rule: "any PAID DLC pack can be purchased before its release date; it just unlocks for the buyer on release day." General,
config-driven (free packs — Total Nonstop Pack, Honor the Legacy Pack — are never sold and are unaffected).
- **Passport Pack**: payment link `BGIMBFGR5BPNO5XW` **https://square.link/u/jcXel9Yq** — line item
  `GAME by Cable | WRESTLEWORLD – Passport Pack (DLC, unlocks Feb 14, 2027)`, $2.25, reference `GBC-WW-PSP`, note `GbC WRESTLEWORLD PSP`,
  location `L54J763CR93ER` (GbC WrestleWorld '27), redirect `/wrestleworld/purchase/?paid=1&pack=passport`. Created + verified (225 USD)
  by cable workflow run 52693458543 (mode create-link, pack=passport) on 2026-12-30.
- On sale as a **PRE-ORDER** from base-game launch (Fri Jan 22, 2027 5:00 PM ET, same moment as One More Run's button): game
  `src/store.json` `packs.passport` `sales: auto` (no `opens` = store `launch`). Copy: "PRE-ORDER · $2.25 · Unlocks February 14, 2027".
- Codes `WWPSP-XXXX-XXXX-XXXX`: the same cable sync (`store/wrestleworld.json` `packs.passport`) issues them for PAID payments only
  (COMPLETED + CAPTURED + not refunded, Dec 27 rule) into the same purchases/codes files (box `item: "passport"`, `preorder`, release date).
- The game accepts the code any time it is on sale and shows "Pre-ordered — unlocks February 14, 2027"; the pack becomes playable
  at `PACKS.passport.releaseAt` = **Sun Feb 14, 2027 12:00 AM ET** (device clock, like all DLC). From then it sells as a normal buy.
- Next paid pack: `releaseAt` in `PACKS`, `packs.<id>` in game `store.json` and cable `store/wrestleworld.json`, create its link with
  workflow input `pack=<id>`. Private Passport owner test code (unlocks at once): Hark workspace only, never in the repo.

## Owner testing
A private owner code unlocks the pack offline on any device (Options → DLC → ENTER CODE). The code is **not** in this public
repo (only its hash, `PACKS.omr.ownerHashes` in `games/wrestleworld/src/data/dlc.js`); Chase has it from Hark.
Options → DLC → REMOVE CODE FROM THIS DEVICE locks the pack again to see the locked roster. To rotate it, put a new hash in
`ownerHashes` (sha256('ww-omr-code-v1|' + code without dashes, upper)[:24]) and rebuild.
