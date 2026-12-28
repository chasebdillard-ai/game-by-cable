# Silent Oath store (card sales via Square)

Not under site/ on purpose: everything in site/ is served publicly.

Set up 2026-12-27 for Chase. $10.35 one-time (lowered from $15.99 by Chase on 2026-12-27 7:39 PM ET; the Square link was repriced in place, same URL, and any earlier $15.99 payment still counts as paid), card only (card, Apple Pay, Google Pay; no Cash App, Venmo, crypto, bank).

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
