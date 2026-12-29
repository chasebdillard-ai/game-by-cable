# ROH World cut-out: lift the translucent red "ROYAL BELTS" seller watermark that crosses the belt.
# Model: observed = (1-a)*L + a*W (W = watermark red, L = the neutral silver/black underneath, a per pixel).
# a comes from the red cast (R-G); L = recovered grey. The genuine red ROH letters on the plate are left alone.
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
W = np.array([255., 99., 83.])
def fix(im, sx=1.0):
    a = np.asarray(im.convert('RGBA')).astype(float); R, G, B = a[..., 0], a[..., 1], a[..., 2]
    H, Wd = R.shape; k = Wd / 512
    band = np.zeros(R.shape, bool); band[int(78*k):int(120*k), int(135*k):int(372*k)] = True
    box = np.zeros(R.shape, bool); box[int(84*k):int(122*k), int(212*k):int(300*k)] = True
    genuine = box & ~(G > 110)   # big red ROH letters: keep
    al = np.clip((R - G) / (W[0] - W[1]), 0, 0.8); al[~band | genuine | (a[..., 3] == 0)] = 0
    al[(R - G) < 8] = 0
    al = np.minimum(al, nd.uniform_filter(al, 3) * 1.6)   # soften isolated hits
    L = np.clip((G - al * W[1]) / (1 - al), 0, 255)
    Lb = np.clip((B - al * W[2]) / (1 - al), 0, 255); Lg = (L + Lb) / 2
    out = a.copy(); s = al > 0
    for c in range(3): out[..., c][s] = Lg[s] + (a[..., c][s] - a[..., c][s])  # neutral grey underneath
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
if __name__ == '__main__':
    fix(Image.open(sys.argv[1])).save(sys.argv[2], 'WEBP', quality=90, method=6)
