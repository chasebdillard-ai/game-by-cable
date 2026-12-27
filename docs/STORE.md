# Silent Oath store (card sales via Square)

Not under site/ on purpose: everything in site/ is served publicly.

Set up 2026-12-27 for Chase. $15.99 one-time, card only (card, Apple Pay, Google Pay; no Cash App, Venmo, crypto, bank).

## Schedule (site/store.json, `"mode": "auto"`)
| When (ET) | UTC | Site |
|---|---|---|
| until Thu Dec 31, 2026 11:59 PM | before 2027-01-01T05:00Z | no buy button; pills read **Available for Pre-Order \| 1.1.2027** |
| Fri Jan 1, 2027 12:00 AM | 2027-01-01T05:00Z | **Pre-order · $15.99** button (charged now; downloads unlock at launch; full refund any time before launch) |
| Sun Feb 14, 2027 12:00 AM (launch) | 2027-02-14T05:00Z | **Buy · $15.99**, downloads right after checkout |

No manual step: `site/store.js` switches by the visitor's clock against these UTC times (a page left open flips by itself),
and the Square sync seals download links into buyers' entries only from launch on (first sync after 05:00Z, within ~15 min).
Manual overrides in `mode`: `off` (no buy button, landing copy untouched), `preorder`, `live`.
If launch moves, change `launch` in BOTH site/store.json and chasebdillard-ai/cable store/silent-oath.json.

## Square (lives in chasebdillard-ai/cable, where the SQUARE_ACCESS_TOKEN secret is)
- Script `scripts/silent_oath_square.py`, workflow `.github/workflows/silent-oath-square.yml` (manual modes diagnose /
  create-location / create-link / sync; sync every 15 min), config `store/silent-oath.json`, output
  `store/silent-oath-purchases.json` (read by /purchase/ from raw.githubusercontent.com).
- Square location `L4EA384DBRWAY` "Game by Cable", business name `GbC SILENT OATH` (separate from Cable+'s
  `LS259Q4EWA3ER`, so Cable+ statements are unchanged). Card statement: `SQ *GBC SILENT OATH`.
- Payment link `ZCZFL4PM2QVK3MKB` https://square.link/u/U8clghi9 — line item `GAME by Cable | SILENT OATH`, $15.99 USD.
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
