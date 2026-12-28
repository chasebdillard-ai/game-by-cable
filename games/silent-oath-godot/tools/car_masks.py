#!/usr/bin/env python3
"""Bake a clean paint mask for every Mint car body (assets/cars/masks/<model>_mask.png).

The Mint car bodies carry one generated texture whose painted panels are speckled, patchy and cut into
hundreds of small UV islands, so classifying paint per texel in the shader left smears, teal islands and
ragged panel joins. Here each texel of the body is rasterised back to its 3D point on the car, classified
(paint / chrome / glass / other) from the albedo + metal-rough maps, and the class is then decided by a
vote over its 3D neighbourhood (5 cm voxels split by facing, so the inside and outside skin of a panel do
not vote together). Islands that meet across a UV seam therefore agree, and stray texels go with their panel.

Mask channels (linear, 1024 px, dilated into the UV gutters):
  R = paint (recoloured by shaders/car_paint.gdshader)   G = chrome
  B = glass                                              A = soft baked shade of the paint / 1.25
Usage: python3 tools/car_masks.py [assets/cars] [model ...]
Needs numpy + Pillow only.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
N = 1024
VOX = 0.05


def load_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    bin0 = 20 + jl + 8

    def acc(i):
        a = j['accessors'][i]
        bv = j['bufferViews'][a['bufferView']]
        off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
        nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        arr = np.frombuffer(b, dtype=dt, count=a['count'] * nc, offset=off)
        return arr.reshape(a['count'], nc) if nc > 1 else arr

    def img(i):
        im = j['images'][j['textures'][i]['source']]
        bv = j['bufferViews'][im['bufferView']]
        o = bin0 + bv.get('byteOffset', 0)
        return Image.open(io.BytesIO(b[o:o + bv['byteLength']])).convert('RGB')

    mi = next(k for k, m in enumerate(j['meshes']) if m['name'].endswith('_body'))
    p = j['meshes'][mi]['primitives'][0]
    pos = acc(p['attributes']['POSITION']).astype(np.float64)
    uv = acc(p['attributes']['TEXCOORD_0']).astype(np.float64)
    idx = acc(p['indices']).astype(np.int64).reshape(-1, 3)
    # wheel meshes share the body texture (and some carry a chunk of fender / skirt): their triangles too,
    # moved to where the wheel sits
    wheels = []
    for nd in j['nodes']:
        if '_wheel_' not in nd.get('name', '') or 'mesh' not in nd:
            continue
        wp = j['meshes'][nd['mesh']]['primitives'][0]
        q = acc(wp['attributes']['POSITION']).astype(np.float64)
        if 'matrix' in nd:
            M = np.asarray(nd['matrix'], float).reshape(4, 4).T
            q = q @ M[:3, :3].T + M[:3, 3]
        elif 'translation' in nd:
            q = q + np.asarray(nd['translation'], float)
        wheels.append((q, acc(wp['attributes']['TEXCOORD_0']).astype(np.float64),
                       acc(wp['indices']).astype(np.int64).reshape(-1, 3)))
    mat = j['materials'][p['material']]['pbrMetallicRoughness']
    alb = img(mat['baseColorTexture']['index'])
    mr = img(mat['metallicRoughnessTexture']['index']) if 'metallicRoughnessTexture' in mat else None
    return pos, uv, idx, alb, mr, wheels


def rasterise(pos, uv, idx):
    """Per texel: covered flag, 3D position, face normal (glTF uv: v down = image row)."""
    P = np.zeros((N, N, 3)); Nn = np.zeros((N, N, 3)); cov = np.zeros((N, N), bool)
    t = uv[idx] * N - 0.5                                   # (T,3,2) in texel coords
    fn = np.cross(pos[idx[:, 1]] - pos[idx[:, 0]], pos[idx[:, 2]] - pos[idx[:, 0]])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    for k in range(len(idx)):
        a, b_, c = t[k]
        x0, x1 = int(max(0, np.floor(min(a[0], b_[0], c[0])))), int(min(N - 1, np.ceil(max(a[0], b_[0], c[0]))))
        y0, y1 = int(max(0, np.floor(min(a[1], b_[1], c[1])))), int(min(N - 1, np.ceil(max(a[1], b_[1], c[1]))))
        if x1 < x0 or y1 < y0:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        den = (b_[1] - c[1]) * (a[0] - c[0]) + (c[0] - b_[0]) * (a[1] - c[1])
        if abs(den) < 1e-12:
            continue
        w0 = ((b_[1] - c[1]) * (xs - c[0]) + (c[0] - b_[0]) * (ys - c[1])) / den
        w1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / den
        w2 = 1 - w0 - w1
        e = -0.02                                           # a hair of conservative coverage
        m = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not m.any():
            continue
        X, Y = xs[m], ys[m]
        q = pos[idx[k]]
        P[Y, X] = w0[m, None] * q[0] + w1[m, None] * q[1] + w2[m, None] * q[2]
        Nn[Y, X] = fn[k]
        cov[Y, X] = True
    return cov, P, Nn


def lum(c):
    return c[..., 0] * 0.299 + c[..., 1] * 0.587 + c[..., 2] * 0.114


def sat(c):
    mx = c.max(-1); mn = c.min(-1)
    return (mx - mn) / np.maximum(mx, 0.01)


def chroma_d(c, ref):
    l = np.maximum(lum(c), 0.01)[..., None]
    r = np.asarray(ref, float)
    return np.linalg.norm(c / l - r / max(lum(r), 0.02), axis=-1) * 0.5


def classify(alb, mr, m, P, Nn):
    a = np.asarray(alb.resize((N, N), Image.BOX), float) / 255.0
    mra = np.asarray(mr.resize((N, N), Image.BOX), float) / 255.0 if mr else np.zeros((N, N, 3))
    met, rough = mra[..., 2], mra[..., 1]
    L, S = lum(a), sat(a)
    paint = np.zeros((N, N), bool)
    for ref in m['paint_cols']:
        r = np.asarray(ref, float) / 255.0
        lr = lum(r[None])[0]; sr = sat(r[None])[0]
        if sr < 0.15:                                       # grey / cream / black paint: brightness + low sat
            if lr < 0.35:                                   # dark greys / black: every darker texel + lighter patches
                paint |= (S < 0.25) & (L < lr * 2.4)
            else:
                paint |= (S < 0.2) & (np.abs(np.log(np.maximum(L, 0.01) / lr)) < 0.55)
        else:                                               # hue match, and about as saturated as the paint
            paint |= (chroma_d(a, r) < 0.4) & (np.abs(S - sr) < 0.6 * sr + 0.08) \
                & (L > lr * 0.3) & (L < min(1.0, lr * 2.8))
    chrome = (L > 0.5) & (S < 0.14) & (met > 0.45) & (rough < 0.5)
    # glass lives in the greenhouse: above the belt, not the flat roof skin, below the roof line
    b = m['bounds']
    belt = float(m.get('belt', b[1][1] * 0.62))
    gh = (P[..., 1] > belt - 0.05) & (np.abs(Nn[..., 1]) < 0.85) & (P[..., 1] < b[1][1] - 0.04)
    gh &= (P[..., 2] > m['_ghz'][0]) & (P[..., 2] < m['_ghz'][1])   # not beside the bonnet / boot
    glass = gh & (L < 0.16) & (S < 0.45) & (met < 0.5)
    glass |= gh & (L < 0.55) & (S < 0.3) & (rough < 0.25)   # smooth dark-grey panes (most Mint bakes)
    glass |= gh & (L < 0.5) & (S < 0.1) & ~paint            # dull neutral grey panes on a coloured car
    glass |= gh & (L < 0.7) & (S < 0.7) & (rough < 0.22) & (a[..., 2] >= a[..., 0])  # smooth blue-tinted panes
    glass |= gh & (L < 0.85) & (S < 0.12) & (rough < 0.32) & ~paint  # sky-grey panes with a smooth finish
    # models whose bake painted the panes in body colour: windows given as boxes in cars.json
    # "glass_boxes": [[|x|min, ymin, zmin, |x|max, ymax, zmax, nx, ny, nz, min dot(normal, n)], ...]
    for bx in m.get('glass_boxes', []):
        ax = np.abs(P[..., 0])
        inb = (ax >= bx[0]) & (ax <= bx[3]) & (P[..., 1] >= bx[1]) & (P[..., 1] <= bx[4]) \
            & (P[..., 2] >= bx[2]) & (P[..., 2] <= bx[5])
        nd = np.abs(Nn[..., 0]) * abs(bx[6]) + Nn[..., 1] * bx[7] + Nn[..., 2] * bx[8]
        box_glass = inb & (nd >= bx[9]) & ~chrome
        glass |= box_glass
        paint &= ~box_glass
    return a, L, paint, chrome, glass   # paint may overlap chrome: the 3D vote decides (white metallic bakes)


def in_boxes(P, Nn, boxes):
    """Texels inside any box [|x|min, ymin, zmin, |x|max, ymax, zmax, nx, ny, nz, min dot(normal, n)]
    (x mirrored, so one box covers both sides; nd = |Nx|*|nx| + Ny*ny + Nz*nz)."""
    out = np.zeros(P.shape[:2], bool)
    ax = np.abs(P[..., 0])
    for bx in boxes:
        inb = (ax >= bx[0]) & (ax <= bx[3]) & (P[..., 1] >= bx[1]) & (P[..., 1] <= bx[4]) \
            & (P[..., 2] >= bx[2]) & (P[..., 2] <= bx[5])
        nd = np.abs(Nn[..., 0]) * abs(bx[6]) + Nn[..., 1] * bx[7] + Nn[..., 2] * bx[8]
        out |= inb & (nd >= bx[9])
    return out


def vote(cov, P, Nn, cls, bounds, vox=VOX):
    """Smoothed class shares over 3x3x3 voxels of the same facing (6 bins)."""
    lo = np.asarray(bounds[0]) - 0.1
    g = np.floor((P - lo) / vox).astype(int) + 1
    dims = g[cov].max(0) + 2
    ax = np.argmax(np.abs(Nn), -1); sg = np.take_along_axis(Nn, ax[..., None], -1)[..., 0] > 0
    fb = ax * 2 + sg
    K = len(cls)
    H = np.zeros((6, dims[0], dims[1], dims[2], K), np.float32)
    ii = np.nonzero(cov)
    gi = g[ii]; f = fb[ii]
    for k, c in enumerate(cls):
        np.add.at(H, (f, gi[:, 0], gi[:, 1], gi[:, 2], np.full(len(f), k)), c[ii].astype(np.float32))
    Hs = np.zeros_like(H)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                Hs += np.roll(H, (dx, dy, dz), axis=(1, 2, 3))
    cnt = np.zeros((6,) + tuple(dims), np.float32)
    np.add.at(cnt, (f, gi[:, 0], gi[:, 1], gi[:, 2]), 1.0)
    cs = np.zeros_like(cnt)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                cs += np.roll(cnt, (dx, dy, dz), axis=(1, 2, 3))
    out = np.zeros((N, N, K), np.float32)
    out[ii] = Hs[f, gi[:, 0], gi[:, 1], gi[:, 2]] / np.maximum(cs[f, gi[:, 0], gi[:, 1], gi[:, 2]], 1)[:, None]
    return out, (f, gi)


def voxel_mean(cov, val, w, key):
    f, gi = key
    ii = np.nonzero(cov)
    dims = gi.max(0) + 2
    S = np.zeros((6,) + tuple(dims)); C = np.zeros_like(S)
    np.add.at(S, (f, gi[:, 0], gi[:, 1], gi[:, 2]), val[ii] * w[ii])
    np.add.at(C, (f, gi[:, 0], gi[:, 1], gi[:, 2]), w[ii])
    S2 = np.zeros_like(S); C2 = np.zeros_like(C)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                S2 += np.roll(S, (dx, dy, dz), axis=(1, 2, 3)); C2 += np.roll(C, (dx, dy, dz), axis=(1, 2, 3))
    out = np.zeros((N, N))
    out[ii] = S2[f, gi[:, 0], gi[:, 1], gi[:, 2]] / np.maximum(C2[f, gi[:, 0], gi[:, 1], gi[:, 2]], 1e-6)
    return out


def dilate(img, cov, it=24):
    """Fill the UV gutters with the nearest covered value so mipmaps do not bleed black into the edges."""
    img = img.copy(); cov = cov.copy()
    for _ in range(it):
        acc = np.zeros_like(img); n = np.zeros(cov.shape)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            acc += np.roll(img * cov[..., None], (dy, dx), (0, 1)); n += np.roll(cov, (dy, dx), (0, 1))
        new = (~cov) & (n > 0)
        if not new.any():
            break
        img[new] = acc[new] / n[new][:, None]; cov = cov | new
    return img


def greenhouse_z(pos, m):
    """z range of the cabin: where the car's centre line rises well above the belt, plus the screens' slope."""
    b = m['bounds']
    belt = float(m.get('belt', b[1][1] * 0.62))
    c = pos[np.abs(pos[:, 0]) < 0.35]
    zs = np.arange(b[0][2], b[1][2], 0.05)
    hi = [z for z in zs if ((c[:, 2] >= z) & (c[:, 2] < z + 0.05)).any()
          and c[(c[:, 2] >= z) & (c[:, 2] < z + 0.05), 1].max() > belt + 0.55 * (b[1][1] - belt)]
    if not hi:
        return (-99.0, 99.0)
    return (min(hi) - 0.4, max(hi) + 0.45)


def bake(model, m, cars_dir, out_dir):
    pos, uv, idx, alb, mr, wheels = load_glb(os.path.join(cars_dir, model + '.glb'))
    m['_ghz'] = greenhouse_z(pos, m)
    cov, P, Nn = rasterise(pos, uv, idx)
    a, L, paint, chrome, glass = classify(alb, mr, m, P, Nn)
    other = ~(paint | chrome | glass)
    if m.get('metal_paint'):                 # bake marks the (white) paint metallic: only the brightest is chrome
        chrome = chrome & ~(paint & (L < 0.85))
    paint = paint & ~chrome
    other = ~(paint | chrome | glass)
    belt = float(m.get('belt', m['bounds'][1][1] * 0.62))
    sh, key = vote(cov, P, Nn, [paint, chrome, glass, other], m['bounds'])
    sp, sc, sg, so = sh[..., 0], sh[..., 1], sh[..., 2], sh[..., 3]
    up = Nn[..., 1]
    # glass: dark, in the greenhouse (above the belt, not a flat roof skin), and dark around it in 3D
    g = cov & glass & (sg > 0.4) & (P[..., 1] > belt - 0.08) & (np.abs(up) < 0.88)
    g |= cov & (sg > 0.6) & (P[..., 1] > belt - 0.08) & (np.abs(up) < 0.88)
    # chrome is trim, grilles, bumpers: a light metallic patch inside a painted panel is paint
    c = cov & chrome & (sc > 0.18) & (sp < 0.45) & ~g
    # ...and lives low (bumpers, side trim, hub caps) or at the very ends (grille, lamps); light metallic
    # bake patches up on a bonnet or fender of a dark car are paint
    zmax = max(abs(m['bounds'][0][2]), abs(m['bounds'][1][2]))
    c &= (P[..., 1] < 0.72) | (np.abs(P[..., 2]) > zmax - 0.42) | (L > 0.88)
    pnt = cov & (sp > 0.42) & ~c & ~g
    pnt |= cov & chrome & ~c & ~g & (P[..., 1] > 0.3)   # rejected 'chrome' (bonnet/fender bake patches)
    # big light bake blotches (> 15 cm) on a panel: decided on a 45 cm neighbourhood instead
    wide, _ = vote(cov, P, Nn, [paint, other], m['bounds'], vox=0.15)
    blot = (m.get('sec_paint', True)) & cov & ~pnt & ~c & ~g & (L > 0.45) & (sat(a) < 0.22) & (wide[..., 0] > 0.4) & (P[..., 1] > 0.3)
    pnt |= blot
    # the floor pan / underside stays its dark bake (it was voted paint: dark teal reads as teal)
    pnt &= ~((up < -0.6) & (P[..., 1] < 0.55) & (L < 0.32))
    pnt |= cov & paint & (up < -0.3) & (L >= 0.32) & ~c & ~g   # arch lips / skirts seen from a low camera
    # a flat roof/bonnet skin above the belt that the bake left dark is still paint, not glass/other
    pnt |= cov & (up > 0.88) & (P[..., 1] > belt) & (sp + sg > 0.5) & ~c
    # soft baked shade: 3D-averaged paint brightness relative to the car's median paint brightness
    w = pnt.astype(float) + 1e-3
    lm = voxel_mean(cov, L, w, key)
    med = np.median(L[pnt]) if pnt.any() else 0.5
    shade = np.clip(0.8 * lm / med + 0.2 * np.clip(L / med, 0.6, 1.2), 0.72, 1.1)
    # hand-placed overrides (cars.json), for bakes whose colours cannot tell the parts apart:
    #   glass_only_boxes: glass only inside glass_boxes (stray 'glass' on seat tops / trim strips -> paint/other)
    #   chrome_boxes: bumpers / grille the bake left unmetallic (tailfin: painted bumpers, white patches)
    #   keep_boxes: keep the bake (interior: seats, dash, door cards), never paint / chrome / glass
    if m.get('glass_only_boxes') and m.get('glass_boxes'):
        gb = in_boxes(P, Nn, m['glass_boxes'])
        stray = g & ~gb
        g &= gb
        pnt |= stray & (sp > 0.25)
    if m.get('chrome_boxes'):
        cb = cov & in_boxes(P, Nn, m['chrome_boxes'])
        c |= cb; pnt &= ~cb; g &= ~cb
    if m.get('keep_boxes'):
        kb = cov & in_boxes(P, Nn, m['keep_boxes'])
        pnt &= ~kb; c &= ~kb; g &= ~kb
    out = np.zeros((N, N, 4))
    out[..., 0] = pnt; out[..., 1] = c; out[..., 2] = g; out[..., 3] = shade / 1.25
    out[~cov] = 0
    # wheel islands: only body-coloured texels (a fender / skirt chunk riding on the wheel) are paint;
    # tyre, whitewall and hub keep their bake
    wcov = np.zeros((N, N), bool); wP = np.zeros((N, N, 3))
    for q, wuv, widx in wheels:
        c1, p1, _ = rasterise(q, wuv, widx)
        wcov |= c1; wP[c1] = p1[c1]
    wcov &= ~cov
    if wcov.any():
        r = np.asarray(m['prim'], float) / 255.0
        sr = sat(r[None])[0]
        wpaint = wcov & (chroma_d(a, r) < 0.4) & (np.abs(sat(a) - sr) < 0.6 * sr + 0.08) & (sr >= 0.15) \
            & (sat(a) > 0.6 * sr) & (L < 0.85) \
            & (L > lum(r[None])[0] * 0.3)
        out[wcov, 0] = wpaint[wcov]; out[wcov, 1] = 0; out[wcov, 2] = 0; out[wcov, 3] = 1.0 / 1.25
        cov = cov | wcov
        print(f'  wheel islands {wcov.sum()} texels, body-coloured {wpaint.sum()}')
    # majority clean-up of single texels inside islands, then soft 1 px edges
    for ch in range(3):
        im = Image.fromarray((out[..., ch] * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3))
        out[..., ch] = np.asarray(im, float) / 255 * cov
    out = dilate(out, cov)
    img = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    img = Image.merge('RGBA', [ch.filter(ImageFilter.GaussianBlur(0.6)) if i < 3 else ch for i, ch in enumerate(img.split())])
    os.makedirs(out_dir, exist_ok=True)
    img.save(os.path.join(out_dir, model + '_mask.png'), optimize=True)
    tot = cov.sum()
    print(f'{model}: covered {tot} paint {pnt.sum()/tot:.2f} chrome {c.sum()/tot:.3f} glass {g.sum()/tot:.3f}')


def main():
    cars_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'cars')
    only = sys.argv[2:]
    meta = json.load(open(os.path.join(ROOT, 'data', 'cars.json')))
    for model, m in meta.items():
        if m.get('src') != 'mint' or (only and model not in only):
            continue
        m = dict(m)
        m.setdefault('paint_cols', [m['prim']] + ([m['sec']] if m.get('sec_paint', True) else []))
        bake(model, m, cars_dir, os.path.join(cars_dir, 'masks'))


if __name__ == '__main__':
    main()
