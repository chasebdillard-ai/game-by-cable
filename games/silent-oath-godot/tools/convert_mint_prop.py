#!/usr/bin/env python3
"""Mint (mint.gg, CC0) prop GLB -> assets/models/<name>/<name>.glb at real-world size.

  python3 tools/convert_mint_prop.py SRC.glb NAME SIZE_M [--axis y|max|z|x] [--tex 1024] [--yaw DEG]

SIZE_M is the real height (--axis y, default) or largest extent (--axis max). Origin at the base
centre, +Y up. Textures downscaled (default 1024) and stored as JPEG. World.place_model() loads it.
"""
import sys, os, subprocess
import numpy as np
import trimesh
from PIL import Image

src, name, size = sys.argv[1], sys.argv[2], float(sys.argv[3])
axis = sys.argv[sys.argv.index("--axis") + 1] if "--axis" in sys.argv else "y"
tex = int(sys.argv[sys.argv.index("--tex") + 1]) if "--tex" in sys.argv else 1024
yaw = float(sys.argv[sys.argv.index("--yaw") + 1]) if "--yaw" in sys.argv else 0.0
root = sys.argv[sys.argv.index("--root") + 1] if "--root" in sys.argv else "assets/models"

m = trimesh.load(src, force="mesh", process=False)
v = m.vertices.copy()
ext = v.max(0) - v.min(0)
ref = {"y": ext[1], "x": ext[0], "z": ext[2], "max": ext.max()}[axis]
v *= size / ref
v[:, 0] -= (v[:, 0].max() + v[:, 0].min()) * 0.5
v[:, 2] -= (v[:, 2].max() + v[:, 2].min()) * 0.5
v[:, 1] -= v[:, 1].min()
if yaw:
    a = np.radians(yaw); c, s = np.cos(a), np.sin(a)
    v = v @ np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
m.vertices = v
mat = m.visual.material
def rs(img, sz):
    if img is None:
        return None
    img = img.convert("RGB")
    return img.resize((sz, sz), Image.LANCZOS) if img.size[0] > sz else img
for attr, sz in [("baseColorTexture", tex), ("metallicRoughnessTexture", max(256, tex // 2)), ("normalTexture", max(256, tex // 2))]:
    if getattr(mat, attr, None) is not None:
        setattr(mat, attr, rs(getattr(mat, attr), sz))
mat.name = name
os.makedirs(f"{root}/{name}", exist_ok=True)
out = f"{root}/{name}/{name}.glb"
sc = trimesh.Scene(); sc.add_geometry(m, node_name=name, geom_name=name)
sc.export(out)
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), "glb_jpeg.py"), out, "85"], check=True)
e = v.max(0) - v.min(0)
print(f"{name}: {e[0]:.2f} x {e[1]:.2f} x {e[2]:.2f} m, {len(m.faces)} tris, {os.path.getsize(out)//1024} KB")
