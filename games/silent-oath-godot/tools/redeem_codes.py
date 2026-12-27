#!/usr/bin/env python3
"""Silent Oath redeem codes (Oath Keeper Pack + post-launch add-ons). 2026-12-27.

Codes are derived from a secret seed (env SO_CODE_SEED, 64 hex chars; it lives only in the owner's vault and as the
GitHub Actions secret SO_CODE_SEED of chasebdillard-ai/cable, never in a repo). The game ships only truncated salted
SHA-256 hashes of every code (data/redeem_hashes.json), so it can check a code offline without knowing the seed.

  code(item, i) = PREFIX-XXXX-XXXX-XXXX, X from HMAC-SHA256(seed, "code|<item>|<i>") in a 32-letter alphabet
  hash(code)    = sha256("silent-oath-code-v1|" + normalized code) hex, first 16 chars
  slot(item, payment_id) = HMAC(seed, "idx|<item>|<payment id>") mod pool size   (used by the Square sync)

Honest limit: an offline code can be passed around; the game cannot tell who typed it (honor system).

Usage:  SO_CODE_SEED=... python3 tools/redeem_codes.py hashes   -> writes data/redeem_hashes.json
        SO_CODE_SEED=... python3 tools/redeem_codes.py sample   -> prints code 0 of every pool (for testing)
The same functions are copied into chasebdillard-ai/cable scripts/silent_oath_square.py (keep them in sync).
"""
import hashlib, hmac, json, os, sys

SALT = "silent-oath-code-v1|"
ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"     # no 0/O/1/I
# item id -> (code prefix, pool size). "oath" = the pre-order Oath Keeper Pack (unlocks every in-game bonus).
POOLS = {
    "oath": ("OATH", 4096),
    "first_favor": ("FAVR", 2048),
    "sedan": ("SEDN", 2048),
    "sunday_best": ("SUIT", 2048),
    "noir": ("NOIR", 2048),
    "engraved38": ("ENGR", 2048),
    "hideout": ("HIDE", 2048),
    "stake": ("STAK", 2048),
}


def seed():
    s = os.environ.get("SO_CODE_SEED", "").strip()
    if len(s) < 32: raise SystemExit("SO_CODE_SEED not set")
    return bytes.fromhex(s)


def norm(c): return "".join(ch for ch in str(c).upper() if ch.isalnum())


def code(sd, item, i):
    pre = POOLS[item][0]
    d = hmac.new(sd, ("code|%s|%d" % (item, i)).encode(), hashlib.sha256).digest()
    body = "".join(ALPHA[b % 32] for b in d[:12])
    return "%s-%s-%s-%s" % (pre, body[0:4], body[4:8], body[8:12])


def code_hash(c): return hashlib.sha256((SALT + norm(c)).encode()).hexdigest()[:16]


def slot(sd, item, payment_id):
    d = hmac.new(sd, ("idx|%s|%s" % (item, payment_id)).encode(), hashlib.sha256).digest()
    return int.from_bytes(d[:8], "big") % POOLS[item][1]


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "sample"
    sd = seed()
    if mode == "sample":
        for it in POOLS: print(it, code(sd, it, 0), code_hash(code(sd, it, 0)))
        return
    out = {"v": 1, "note": "Silent Oath redeem-code hashes (tools/redeem_codes.py). sha256(salt + code)[:16]; no codes here.",
           "salt": SALT, "prefix": {k: v[0] for k, v in POOLS.items()},
           "pools": {it: sorted(code_hash(code(sd, it, i)) for i in range(n)) for it, (_, n) in POOLS.items()}}
    p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "redeem_hashes.json")
    with open(p, "w") as f: json.dump(out, f, separators=(",", ":")); f.write("\n")
    print("wrote", p, sum(len(v) for v in out["pools"].values()), "hashes")


if __name__ == "__main__":
    main()
