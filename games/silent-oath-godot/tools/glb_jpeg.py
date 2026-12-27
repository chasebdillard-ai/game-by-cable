#!/usr/bin/env python3
"""Re-encode every PNG image embedded in a GLB as JPEG (keeps the GLB small in git).
python3 tools/glb_jpeg.py file.glb [quality]"""
import json, struct, sys, io
from PIL import Image
fn = sys.argv[1]; q = int(sys.argv[2]) if len(sys.argv) > 2 else 88
d = open(fn, "rb").read()
jl = struct.unpack("<I", d[12:16])[0]
j = json.loads(d[20:20 + jl]); b = d[20 + jl + 8:]
views = j["bufferViews"]
img_views = {im["bufferView"] for im in j.get("images", []) if "bufferView" in im}
out = bytearray(); newviews = []
for i, bv in enumerate(views):
    o = bv.get("byteOffset", 0); raw = b[o:o + bv["byteLength"]]
    if i in img_views:
        im = Image.open(io.BytesIO(raw))
        if im.format != "JPEG":
            buf = io.BytesIO(); im.convert("RGB").save(buf, "JPEG", quality=q, optimize=True); raw = buf.getvalue()
    while len(out) % 4: out.append(0)
    nb = dict(bv); nb["byteOffset"] = len(out); nb["byteLength"] = len(raw); out += raw; newviews.append(nb)
for im in j.get("images", []):
    if "bufferView" in im: im["mimeType"] = "image/jpeg"
j["bufferViews"] = newviews; j["buffers"] = [{"byteLength": len(out)}]
js = json.dumps(j, separators=(",", ":")).encode()
while len(js) % 4: js += b" "
while len(out) % 4: out.append(0)
total = 12 + 8 + len(js) + 8 + len(out)
with open(fn, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, total)); f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack("<II", len(out), 0x004E4942)); f.write(out)
