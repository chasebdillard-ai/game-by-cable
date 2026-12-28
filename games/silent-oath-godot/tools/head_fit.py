"""Measure every Rocketbox avatar's skull (incl. hair) so hats sit on the head, not above it.

For each assets/people/<Avatar>/<Avatar>.glb: take the vertices skinned mostly to Bip01_Head (or its face
bones), move them to model space at the bind pose and record, in model space (metres, +Y up, the avatar
facing `fwd`):
  top     highest point of skull/hair
  center  x/z centre of the cranium (points within 10 cm of the top)
  width   left-right span of the head 6-12 cm below the top (hat band height)
  depth   front-back span at the same height
  front   most forward point of the forehead at band height (along fwd)
  fwd     +1 if the face looks down +Z, -1 for -Z
Writes data/head_fit.json, read by Person._fit_hat(). Run from games/silent-oath-godot/.
"""
import glob
import json
import os

import numpy as np

from gltf_util import Glb


def measure(path):
    g = Glb(path)
    head = g.by_name["Bip01_Head"]
    head_family = {head}
    for i, n in enumerate(g.nodes):
        p = g.parent.get(i)
        while p is not None:
            if p == head:
                head_family.add(i)
                break
            p = g.parent.get(p)
    pts = []
    for ni, n in enumerate(g.nodes):
        if "mesh" not in n or "skin" not in n:
            continue
        sk = g.j["skins"][n["skin"]]
        joints = sk["joints"]
        ibm = g.acc(sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
        jw = [g.world(jn) @ ibm[k] for k, jn in enumerate(joints)]
        for prim in g.j["meshes"][n["mesh"]]["primitives"]:
            a = prim["attributes"]
            pos = g.acc(a["POSITION"])
            jj = g.acc(a["JOINTS_0"]).astype(int)
            ww = g.acc(a["WEIGHTS_0"])
            for v in range(pos.shape[0]):
                hw = sum(ww[v, k] for k in range(4) if joints[jj[v, k]] in head_family)
                if hw < 0.6:
                    continue
                k = int(np.argmax(ww[v]))
                m = jw[jj[v, k]]
                p = m @ np.array([pos[v, 0], pos[v, 1], pos[v, 2], 1.0])
                pts.append(p[:3])
    pts = np.array(pts)
    top = float(pts[:, 1].max())
    nose = g.world(g.by_name["Bip01_MNose"])[:3, 3] if "Bip01_MNose" in g.by_name else None
    hw_ = g.world(head)[:3, 3]
    fwd = 1.0 if nose is None or nose[2] >= hw_[2] else -1.0
    cap = pts[pts[:, 1] > top - 0.10]
    cx = float((cap[:, 0].min() + cap[:, 0].max()) * 0.5)
    cz = float((cap[:, 2].min() + cap[:, 2].max()) * 0.5)
    band = pts[(pts[:, 1] > top - 0.12) & (pts[:, 1] < top - 0.06)]
    width = float(band[:, 0].max() - band[:, 0].min())
    depth = float(band[:, 2].max() - band[:, 2].min())
    front = float(band[:, 2].max() if fwd > 0 else band[:, 2].min())
    return {"top": [cx, top, cz], "width": round(width, 4), "depth": round(depth, 4), "front": round(front, 4),
            "fwd": fwd, "n": int(pts.shape[0])}


def main():
    out = {}
    for f in sorted(glob.glob("assets/people/*/*.glb")):
        name = os.path.splitext(os.path.basename(f))[0]
        if name != os.path.basename(os.path.dirname(f)):
            continue
        m = measure(f)
        m["top"] = [round(x, 4) for x in m["top"]]
        out[name] = m
        print(name, m)
    json.dump(out, open("data/head_fit.json", "w"), indent=1)


if __name__ == "__main__":
    main()
