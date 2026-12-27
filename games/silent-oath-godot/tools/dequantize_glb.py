#!/usr/bin/env python3
"""Rewrite KHR_mesh_quantization GLBs (Rocketbox people from the browser build) so POSITION/NORMAL/TANGENT are float32.
Godot's glTF importer rejects quantized skinned positions. Usage: dequantize_glb.py in.glb out.glb"""
import json, struct, sys
CT = {5120: ('b', 1, 127.0), 5121: ('B', 1, 255.0), 5122: ('h', 2, 32767.0), 5123: ('H', 2, 65535.0), 5126: ('f', 4, None)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
o = 20 + jl; bl = struct.unpack('<I', b[o:o + 4])[0]; binc = bytearray(b[o + 8:o + 8 + bl])
done = {}
for m in j['meshes']:
    for p in m['primitives']:
        for k, ai in p['attributes'].items():
            if k not in ('POSITION', 'NORMAL', 'TANGENT') or ai in done: continue
            a = j['accessors'][ai]
            if a['componentType'] == 5126: continue
            fmt, sz, norm = CT[a['componentType']]; nc = NC[a['type']]
            bv = j['bufferViews'][a['bufferView']]; stride = bv.get('byteStride', sz * nc)
            base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
            out = bytearray(); mn = [1e30] * nc; mx = [-1e30] * nc
            for i in range(a['count']):
                vals = struct.unpack_from('<' + fmt * nc, binc, base + i * stride)
                if a.get('normalized'): vals = [max(v / norm, -1.0) for v in vals]
                if k == 'NORMAL':
                    l = sum(v * v for v in vals) ** 0.5 or 1.0; vals = [v / l for v in vals]
                for c in range(nc): mn[c] = min(mn[c], vals[c]); mx[c] = max(mx[c], vals[c])
                out += struct.pack('<' + 'f' * nc, *vals)
            while len(binc) % 4: binc.append(0)
            j['bufferViews'].append({'buffer': 0, 'byteOffset': len(binc), 'byteLength': len(out), 'target': 34962})
            binc += out
            a.update({'bufferView': len(j['bufferViews']) - 1, 'byteOffset': 0, 'componentType': 5126})
            a.pop('normalized', None)
            if k == 'POSITION': a['min'], a['max'] = mn, mx
            else: a.pop('min', None); a.pop('max', None)
            done[ai] = 1
for key in ('extensionsUsed', 'extensionsRequired'):
    if key in j:
        j[key] = [e for e in j[key] if e != 'KHR_mesh_quantization']
        if not j[key]: del j[key]
while len(binc) % 4: binc.append(0)
j['buffers'][0]['byteLength'] = len(binc)
js = json.dumps(j, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
total = 12 + 8 + len(js) + 8 + len(binc)
with open(dst, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, total)); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(binc), 0x004E4942)); f.write(binc)
print(dst, len(done), 'accessors')
