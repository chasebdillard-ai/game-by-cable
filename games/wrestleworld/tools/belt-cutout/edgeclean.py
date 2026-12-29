# Edge clean-up for belt photo cut-outs (keeps the real photo pixels; only the cut edge changes).
#  - drops stray specks (alpha islands smaller than 0.4% of the belt), fills pin holes inside the belt
#  - smooths jagged mask steps (light blur + re-contrast of alpha), trims a ~1 px halo
#  - colour decontamination: edge pixels take their colour from the nearest solid interior pixel,
#    so background tints (green wall, white sheet, cyan backdrop) stop fringing the outline
# usage: python3 edgeclean.py in.webp out.webp [--small out-s.webp]
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd

KNOCK = { # per-belt background tints left inside the old mask near the edge (never part of the belt)
    'aew-continental': lambda r, g, b: (g > r + 6) & (g > b + 6),
}
def clean(im, erode=0.8, blur=0.9, name=''):
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3] / 255.0
    solid = al > 0.5
    k = KNOCK.get(name)
    if k:
        near = nd.distance_transform_edt(solid) < 14
        bad = near & k(rgb[..., 0], rgb[..., 1], rgb[..., 2])
        bad = nd.binary_opening(bad, iterations=1)
        solid = solid & ~nd.binary_dilation(bad, iterations=1)
    # thin spikes / stray slivers (a few px wide) poking out of the outline
    disk = np.array([[0,1,1,1,0],[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1],[0,1,1,1,0]], bool)
    solid = nd.binary_opening(solid, structure=disk)
    lab, n = nd.label(solid)
    if n > 1:
        sizes = nd.sum(solid, lab, range(1, n + 1)); keep = np.zeros(n + 1, bool); keep[1:] = sizes >= max(30, solid.sum() * 0.004)
        solid = keep[lab]
    solid = nd.binary_fill_holes(solid) if True else solid
    # holes the belt really has (gaps between strap and plate) are big; only fill small pin holes
    holes = solid & ~(al > 0.5); hl, hn = nd.label(holes)
    if hn:
        hs = nd.sum(holes, hl, range(1, hn + 1)); big = np.zeros(hn + 1, bool); big[1:] = hs > 60; solid = solid & ~big[hl]
    # signed distance to the edge -> smooth alpha ramp ~1.6 px wide, pulled in by `erode`
    din = nd.distance_transform_edt(solid); dout = nd.distance_transform_edt(~solid)
    sd = np.where(solid, din - 0.5, -(dout - 0.5)) - erode
    sd = nd.gaussian_filter(sd, blur)
    na = np.clip(sd / 1.6 + 0.5, 0, 1)
    na = np.minimum(na, np.clip(al * 1.6, 0, 1) if False else na)
    # colour decontamination: pixels within 2.5 px of the edge copy the nearest interior (dist>=2.5) pixel's colour, blended
    core = din >= 2.5
    if core.any():
        _, (iy, ix) = nd.distance_transform_edt(~core, return_indices=True)
        src = rgb[iy, ix]; w = np.clip((2.5 - din) / 2.5, 0, 1)[..., None]; w = np.where(solid[..., None] | (na[..., None] > 0), w, 1)
        rgb = rgb * (1 - w * 0.85) + src * (w * 0.85)
    out = np.dstack([np.clip(rgb, 0, 255), na * 255]).astype(np.uint8)
    out[na == 0, :3] = 0
    return Image.fromarray(out, 'RGBA')

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    im = Image.open(src); import os; c = clean(im, name=os.path.basename(src).replace('.webp','')); c.save(dst, 'WEBP', quality=90, method=6)
    if '--small' in sys.argv:
        s = sys.argv[sys.argv.index('--small') + 1]; w = 160; h = round(c.height * w / c.width)
        # downscale with premultiplied alpha so edges don't darken
        a = np.asarray(c).astype(np.float32); a[..., :3] *= a[..., 3:] / 255
        pm = Image.fromarray(a.astype(np.uint8), 'RGBA').resize((w, h), Image.LANCZOS); b = np.asarray(pm).astype(np.float32)
        al = np.maximum(b[..., 3:], 1); b[..., :3] = np.clip(b[..., :3] * 255 / al, 0, 255); b[b[..., 3] == 0, :3] = 0
        Image.fromarray(b.astype(np.uint8), 'RGBA').save(s, 'WEBP', quality=90, method=6)
