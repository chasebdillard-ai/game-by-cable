"""Tiny glTF 2.0 (.glb) reader for the offline rig tools (head_fit.py, retarget_ual.py).

Reads node TRS, world matrices, skins, accessors and animation samplers with numpy. No external deps
beyond numpy. Quaternions are (x, y, z, w) like glTF.
"""
import json
import struct

import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


class Glb:
    def __init__(self, path):
        if path.endswith(".gltf"):
            import os
            self.j = json.load(open(path))
            uri = self.j["buffers"][0].get("uri", "")
            self.bin = open(os.path.join(os.path.dirname(path), uri), "rb").read() if uri else b""
        else:
            b = open(path, "rb").read()
            jl = struct.unpack("<I", b[12:16])[0]
            self.j = json.loads(b[20:20 + jl])
            off = 20 + jl
            self.bin = b""
            if off < len(b):
                bl = struct.unpack("<I", b[off:off + 4])[0]
                self.bin = b[off + 8:off + 8 + bl]
        self.nodes = self.j["nodes"]
        self.parent = {}
        for i, n in enumerate(self.nodes):
            for c in n.get("children", []):
                self.parent[c] = i
        self.by_name = {n.get("name", ""): i for i, n in enumerate(self.nodes)}

    def acc(self, i):
        a = self.j["accessors"][i]
        bv = self.j["bufferViews"][a["bufferView"]]
        dt = CT[a["componentType"]]
        nc = NC[a["type"]]
        start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = bv.get("byteStride", 0)
        isz = np.dtype(dt).itemsize * nc
        cnt = a["count"]
        if stride and stride != isz:
            raw = np.frombuffer(self.bin, dtype=np.uint8, count=stride * (cnt - 1) + isz, offset=start)
            rows = np.stack([raw[k * stride:k * stride + isz] for k in range(cnt)])
            arr = rows.view(dt).reshape(cnt, nc)
        else:
            arr = np.frombuffer(self.bin, dtype=dt, count=cnt * nc, offset=start).reshape(cnt, nc)
        arr = arr.astype(np.float64) if dt == np.float32 else arr
        if a.get("normalized"):
            arr = arr.astype(np.float64) / float(np.iinfo(dt).max)
        return arr

    def trs(self, i):
        n = self.nodes[i]
        if "matrix" in n:
            m = np.array(n["matrix"], dtype=np.float64).reshape(4, 4).T
            t = m[:3, 3].copy()
            s = np.linalg.norm(m[:3, :3], axis=0)
            q = mat_to_quat(m[:3, :3] / s)
            return t, q, s
        t = np.array(n.get("translation", [0, 0, 0]), dtype=np.float64)
        q = np.array(n.get("rotation", [0, 0, 0, 1]), dtype=np.float64)
        s = np.array(n.get("scale", [1, 1, 1]), dtype=np.float64)
        return t, q, s

    def local(self, i):
        t, q, s = self.trs(i)
        return compose(t, q, s)

    def world(self, i):
        m = self.local(i)
        p = self.parent.get(i)
        while p is not None:
            m = self.local(p) @ m
            p = self.parent.get(p)
        return m

    def chain(self, i):
        out = []
        p = self.parent.get(i)
        while p is not None:
            out.append(p)
            p = self.parent.get(p)
        return out[::-1]


def quat_to_mat(q):
    x, y, z, w = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ])


def mat_to_quat(m):
    tr = m[0, 0] + m[1, 1] + m[2, 2]
    if tr > 0:
        s = np.sqrt(tr + 1.0) * 2
        w = 0.25 * s
        x = (m[2, 1] - m[1, 2]) / s
        y = (m[0, 2] - m[2, 0]) / s
        z = (m[1, 0] - m[0, 1]) / s
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = np.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        w = (m[2, 1] - m[1, 2]) / s
        x = 0.25 * s
        y = (m[0, 1] + m[1, 0]) / s
        z = (m[0, 2] + m[2, 0]) / s
    elif m[1, 1] > m[2, 2]:
        s = np.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        w = (m[0, 2] - m[2, 0]) / s
        x = (m[0, 1] + m[1, 0]) / s
        y = 0.25 * s
        z = (m[1, 2] + m[2, 1]) / s
    else:
        s = np.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        w = (m[1, 0] - m[0, 1]) / s
        x = (m[0, 2] + m[2, 0]) / s
        y = (m[1, 2] + m[2, 1]) / s
        z = 0.25 * s
    q = np.array([x, y, z, w])
    return q / np.linalg.norm(q)


def compose(t, q, s):
    m = np.eye(4)
    m[:3, :3] = quat_to_mat(q) * np.asarray(s)[None, :]
    m[:3, 3] = t
    return m


def rot_between(a, b):
    """Shortest-arc rotation matrix taking unit vector a to unit vector b."""
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    if c < -0.999999:
        axis = np.cross(a, [1, 0, 0])
        if np.linalg.norm(axis) < 1e-6:
            axis = np.cross(a, [0, 1, 0])
        axis /= np.linalg.norm(axis)
        return 2 * np.outer(axis, axis) - np.eye(3)
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx * (1.0 / (1.0 + c))


def orthonormal(m):
    u, _, vt = np.linalg.svd(m)
    r = u @ vt
    if np.linalg.det(r) < 0:
        u[:, -1] *= -1
        r = u @ vt
    return r
