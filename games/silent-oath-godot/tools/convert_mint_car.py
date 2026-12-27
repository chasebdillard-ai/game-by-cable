#!/usr/bin/env python3
"""Turn a single-mesh Mint (mint.gg, CC0) car GLB into the layout car.gd expects.

  python3 tools/convert_mint_car.py SRC.glb OUT_NAME LENGTH_M [--tex 2048] [--squash 0.88] [--narrow 0.9] [--chop 0.8] [--bike|--trike] [--out assets/cars]

Output assets/cars/<OUT_NAME>.glb with nodes <OUT_NAME>_body (material "<OUT_NAME>_body")
and <OUT_NAME>_wheel_fl/fr/rl/rr (origin on the hub, so VehicleWheel3D can spin and steer them),
front facing +Z, ground at y=0. Also prints the data/cars.json entry (bounds, wheels, prim colour).
Needs numpy, trimesh, Pillow.
"""
import json, sys, io
import numpy as np
import trimesh
from PIL import Image

src, name, length = sys.argv[1], sys.argv[2], float(sys.argv[3])
tex = int(sys.argv[sys.argv.index("--tex") + 1]) if "--tex" in sys.argv else 2048
squash = float(sys.argv[sys.argv.index("--squash") + 1]) if "--squash" in sys.argv else 0.88
out_dir = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "assets/cars"

m = trimesh.load(src, force="mesh", process=False)
v = m.vertices.copy()
# Mint cars: front +Z (tail lights at -Z), +Y up, centred. Scale to the real length.
zmin, zmax = v[:, 2].min(), v[:, 2].max()
s = length / (zmax - zmin)
v *= s
v[:, 0] -= (v[:, 0].max() + v[:, 0].min()) * 0.5
v[:, 2] -= (v[:, 2].max() + v[:, 2].min()) * 0.5
v[:, 1] -= v[:, 1].min()
v[:, 0] *= float(sys.argv[sys.argv.index("--narrow") + 1]) if "--narrow" in sys.argv else 0.9   # Mint bodies also run wide
m.vertices = v
F = m.faces
half_w = v[:, 0].max()

wheels = {}
face_wheel = np.full(len(F), -1)
cent = v[F].mean(axis=1)
# wheel layout: car (4 corners), --bike (front + rear on the centre line), --trike (centre front, rear pair)
specs = [("fl", 1, 1), ("fr", -1, 1), ("rl", 1, -1), ("rr", -1, -1)]
if "--bike" in sys.argv:
    specs = [("fl", 0, 1), ("rl", 0, -1)]
elif "--nowheels" in sys.argv:
    specs = []
elif "--trike" in sys.argv:
    specs = [("fl", 0, 1), ("rl", 1, -1), ("rr", -1, -1)]
for k, (wn, sx, sz) in enumerate(specs):
    side = (v[:, 0] * sx > half_w * 0.35) if sx != 0 else (np.abs(v[:, 0]) < half_w * 0.3)
    q = side & (v[:, 2] * sz > length * 0.12)
    low = q & (v[:, 1] < 0.04)
    if low.sum() < 3:
        low = q & (v[:, 1] < np.sort(v[q, 1])[min(20, q.sum() - 1)] + 1e-4)
    zc = float(np.median(v[low, 2]))
    best = None
    rmin, rmax = (0.16, 0.46) if sx == 0 else (0.26, 0.6)
    if "--rmax" in sys.argv:
        rmax = float(sys.argv[sys.argv.index("--rmax") + 1])
        rmin = min(rmin, rmax * 0.6)
    # tyre radius: the circle (centre zc, r) in the z-y plane that most vertices lie on
    for r in np.arange(rmin, rmax, 0.005):
        d = np.hypot(v[q, 2] - zc, v[q, 1] - r)
        score = np.sum(np.abs(d - r) < 0.012)
        if best is None or score > best[0]:
            best = (score, r)
    r = float(best[1])
    fside = (cent[:, 0] * sx > half_w * 0.3) if sx != 0 else (np.abs(cent[:, 0]) < 0.09)
    fq = fside & (cent[:, 2] * sz > length * 0.1)
    allin = np.ones(len(F), bool)
    for c in range(3):
        p = v[F[:, c]]
        allin &= np.hypot(p[:, 2] - zc, p[:, 1] - r) < r * 1.04
    sel = fq & allin & (face_wheel < 0)
    if sx != 0:
        xs = v[F[sel]].reshape(-1, 3)[:, 0] * sx
        x_out = xs.max()
        width = min(0.3, x_out - xs.min())
        sel &= (cent[:, 0] * sx > x_out - max(width, 0.18) - 0.02)
        xc = float(x_out - width * 0.5) * sx
    else:
        width = 0.14
        xc = 0.0
    face_wheel[sel] = k
    wheels[wn] = {"pos": [round(xc, 4), round(r, 4), round(zc, 4)], "r": round(r, 4), "w": round(float(width), 4), "faces": int(sel.sum())}

# Mint bodies run ~15% tall for their length; squash height (and the tyres uniformly in their own plane)
if squash != 1.0:
    v[:, 1] *= squash
    for k, (wn, _sx, _sz) in enumerate(specs):
        idx = np.unique(F[face_wheel == k].ravel())
        p = wheels[wn]["pos"]
        hy = p[1] * squash
        v[idx, 2] = p[2] + (v[idx, 2] - p[2]) * squash
        p[1] = round(hy, 4)
        wheels[wn]["r"] = round(wheels[wn]["r"] * squash, 4)
    m.vertices = v

# --chop F: lower the roof (lead-sled "chopped top"): everything above the belt line squashed by F
if "--chop" in sys.argv:
    f = float(sys.argv[sys.argv.index("--chop") + 1])
    belt = v[:, 1].max() * 0.6
    hi = v[:, 1] > belt
    v[hi, 1] = belt + (v[hi, 1] - belt) * f
    m.vertices = v

# material: downscale textures
mat = m.visual.material
def rs(img, size):
    if img is None:
        return None
    img = img.convert("RGB")
    return img.resize((size, size), Image.LANCZOS) if img.size[0] > size else img
mat.baseColorTexture = rs(mat.baseColorTexture, tex)
mat.metallicRoughnessTexture = rs(mat.metallicRoughnessTexture, max(512, tex // 2))
mat.normalTexture = rs(mat.normalTexture, max(512, tex // 2))
mat.name = name + "_body"

# dominant saturated paint colour (for repaint)
bc = np.asarray(mat.baseColorTexture.resize((128, 128))).reshape(-1, 3) / 255.0
mx, mn = bc.max(1), bc.min(1)
sat = (mx - mn) / np.maximum(mx, 1e-3)
pick = bc[(sat > 0.25) & (mx > 0.2)]
prim = (np.median(pick, axis=0) * 255).astype(int).tolist() if len(pick) > 200 else [int(x) for x in (np.median(bc, 0) * 255)]

scene = trimesh.Scene()
body = m.submesh([np.where(face_wheel < 0)[0]], append=True)
body.visual.material = mat
scene.add_geometry(body, node_name=name + "_body", geom_name=name + "_body")
for k, (wn, _sx, _sz) in enumerate(specs):
    idx = np.where(face_wheel == k)[0]
    if len(idx) == 0:
        continue
    w = m.submesh([idx], append=True)
    p = np.array(wheels[wn]["pos"])
    w.vertices = w.vertices - p
    w.visual.material = mat
    T = np.eye(4); T[:3, 3] = p
    scene.add_geometry(w, node_name=name + "_wheel_" + wn, geom_name=name + "_wheel_" + wn, transform=T)
scene.export(f"{out_dir}/{name}.glb")
entry = {"bounds": [[round(float(v[:, 0].min()), 3), 0, round(float(v[:, 2].min()), 3)], [round(float(v[:, 0].max()), 3), round(float(v[:, 1].max()), 3), round(float(v[:, 2].max()), 3)]],
         "wheels": {k: {kk: vv for kk, vv in d.items() if kk != "faces"} for k, d in wheels.items()}, "prim": prim, "sec": [235, 230, 215], "src": "mint", "layout": "bike" if "--bike" in sys.argv else ("trike" if "--trike" in sys.argv else "car")}
print(json.dumps({name: entry}))
print({k: d["faces"] for k, d in wheels.items()}, file=sys.stderr)
