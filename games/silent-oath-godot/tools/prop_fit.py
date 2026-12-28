"""Support surfaces for props that stand on other props (stall counters, crates), so goods sit on them.

For each support model: a height field of its top surfaces (metres, model space, 10 cm grid) from vertical
ray casts against its triangles, ignoring anything above `cap` (awnings/roofs). For each item model: the
lowest point of its mesh (so its origin can be lifted to rest on a surface). Writes data/prop_fit.json, read
by Landmarks.rest_on(). Run from games/silent-oath-godot/.
"""
import json
import os

import numpy as np

from gltf_util import Glb

SUPPORTS = {"wooden-market-stall": 1.35, "wooden_crate_01": 1.2, "wooden_crate_02": 1.2}
ITEMS = ["wicker-fruit-basket", "whole-watermelon", "wicker_basket_01", "wooden_crate_01", "wooden_crate_02"]


def model_path(n):
    for ext in (".glb", ".gltf"):
        p = "assets/models/%s/%s%s" % (n, n, ext)
        if os.path.exists(p):
            return p
    raise FileNotFoundError(n)


def triangles(g):
    tris = []
    for ni, n in enumerate(g.nodes):
        if "mesh" not in n:
            continue
        m = g.world(ni)
        for prim in g.j["meshes"][n["mesh"]]["primitives"]:
            pos = g.acc(prim["attributes"]["POSITION"])
            pw = (m[:3, :3] @ pos.T).T + m[:3, 3]
            if "indices" in prim:
                idx = g.acc(prim["indices"]).reshape(-1).astype(int)
            else:
                idx = np.arange(pw.shape[0])
            tris.append(pw[idx].reshape(-1, 3, 3))
    return np.concatenate(tris)


def heightfield(t, cap, step=0.1):
    lo = t.reshape(-1, 3).min(0)
    hi = t.reshape(-1, 3).max(0)
    xs = np.arange(np.floor(lo[0] / step) * step, hi[0] + step, step)
    zs = np.arange(np.floor(lo[2] / step) * step, hi[2] + step, step)
    a, b, c = t[:, 0], t[:, 1], t[:, 2]
    # barycentric in xz
    v0 = c[:, [0, 2]] - a[:, [0, 2]]
    v1 = b[:, [0, 2]] - a[:, [0, 2]]
    d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1)
    den = d00 * d11 - d01 * d01
    ok = np.abs(den) > 1e-12
    H = np.full((len(zs), len(xs)), -1.0)
    for iz, z in enumerate(zs):
        for ix, x in enumerate(xs):
            v2 = np.array([x, z]) - a[:, [0, 2]]
            d02 = (v0 * v2).sum(1); d12 = (v1 * v2).sum(1)
            with np.errstate(divide="ignore", invalid="ignore"):
                u = (d11 * d02 - d01 * d12) / den
                v = (d00 * d12 - d01 * d02) / den
            inside = ok & (u >= 0) & (v >= 0) & (u + v <= 1)
            if not inside.any():
                continue
            y = a[inside, 1] + u[inside] * (c[inside, 1] - a[inside, 1]) + v[inside] * (b[inside, 1] - a[inside, 1])
            y = y[y <= cap]
            if y.size:
                H[iz, ix] = float(y.max())
    return {"x0": float(xs[0]), "z0": float(zs[0]), "step": step, "nx": len(xs), "nz": len(zs),
            "h": [[round(v, 3) for v in row] for row in H]}


def main():
    out = {"supports": {}, "items": {}}
    for n, cap in SUPPORTS.items():
        t = triangles(Glb(model_path(n)))
        out["supports"][n] = heightfield(t, cap)
        print(n, "bounds", t.reshape(-1, 3).min(0).round(2), t.reshape(-1, 3).max(0).round(2))
    for n in ITEMS:
        t = triangles(Glb(model_path(n)))
        out["items"][n] = {"min_y": round(float(t[:, :, 1].min()), 4), "max_y": round(float(t[:, :, 1].max()), 4)}
        print(n, out["items"][n])
    json.dump(out, open("data/prop_fit.json", "w"), separators=(",", ":"))


if __name__ == "__main__":
    main()
