#!/usr/bin/env python3
"""Rebuild the Rocketbox avatar textures from the original 2048 px TGAs (Microsoft Rocketbox, MIT).

  python3 tools/rocketbox_textures.py SRC_DIR AVATAR [--keep-body-color] [--pattern polka|polka_red|houndstooth|pinstripe] [--variant NAME]

SRC_DIR holds <id>_body_color.tga, _body_normal, _body_specular, _head_color, _head_normal, _head_specular
(download from https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/...).
Writes assets/people/<AVATAR>/{body,head}_{color,normal,rough}.webp: colour and normal at 2048 px,
roughness (from the specular map: rough = 0.95 - 1.29 * spec, as the browser build) at 1024 px.
--pattern prints a period cloth pattern into the clothing (non-skin) texels of the body colour:
polka dots for a swing dress, houndstooth for a sport coat, chalk pinstripes for a suit. Original work.
"""
import sys, glob, os
import numpy as np
from PIL import Image

src, av = sys.argv[1], sys.argv[2]
out = f"assets/people/{av}"
keep = "--keep-body-color" in sys.argv
pattern = sys.argv[sys.argv.index("--pattern") + 1] if "--pattern" in sys.argv else ""
def f(kind):
    c = [p for p in glob.glob(os.path.join(src, f"*_{kind}.tga")) if " " not in os.path.basename(p)]
    return c[0] if c else None

def skin_mask(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1); mn = a.min(-1)
    return (r > 0.25) & (r > g) & (g > b) & ((r - b) > 0.08) & ((mx - mn) / np.maximum(mx, 1e-3) > 0.12) & ((mx - mn) / np.maximum(mx, 1e-3) < 0.6) & (r < 0.98)

def apply_pattern(img, kind):
    a = np.asarray(img).astype(np.float32) / 255.0
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    lum = a @ np.array([0.299, 0.587, 0.114], np.float32)
    # the garment = texels close to the jacket's own colour (sampled in the middle of the atlas, where
    # every Rocketbox body puts the torso); shirts, ties, shoes and skin keep their texture
    cy0, cy1, cx0, cx1 = int(H * 0.25), int(H * 0.6), int(W * 0.38), int(W * 0.62)
    ref = np.median(a[cy0:cy1, cx0:cx1].reshape(-1, 3), axis=0)
    rl = float(ref @ np.array([0.299, 0.587, 0.114]))
    d = np.linalg.norm((a - ref) / max(rl, 0.08), axis=-1)
    cloth = (d < 0.55) & ~(skin_mask(a) & (np.abs(lum - rl) > 0.1))
    if kind in ("polka", "polka_red"):
        # cream dots on a navy (or cherry red) ground; the cloth's own shading (folds, seams) is kept
        ground = np.array([0.1, 0.13, 0.3] if kind == "polka" else [0.55, 0.06, 0.07], np.float32)
        p = 26.0
        cx = (xx % p) - p / 2; cy = ((yy + (np.floor(xx / p) % 2) * p / 2) % p) - p / 2
        dot = np.clip(1.0 - (np.sqrt(cx * cx + cy * cy) - 5.5), 0, 1)
        base = ground[None, None, :] * (1 - dot[..., None]) + np.array([0.94, 0.92, 0.86], np.float32) * dot[..., None]
    elif kind == "houndstooth":
        p = 16
        u = (xx % p) / p; v = (yy % p) / p
        check = ((np.floor(xx / (p / 2)) + np.floor(yy / (p / 2))) % 2) == 0
        tooth = (u + v < 1.0) & (u > 0.25) | (u - v > 0.5)
        dark = np.where(check ^ tooth, 1.0, 0.0)
        base = (np.array([0.62, 0.58, 0.5], np.float32)[None, None, :] * (1 - dark[..., None]) + np.array([0.2, 0.18, 0.16], np.float32) * dark[..., None])
    elif kind == "pinstripe":
        stripe = (np.abs((xx % 22) - 11) < 0.8).astype(np.float32) * 0.5
        base = np.array([0.14, 0.15, 0.18], np.float32)[None, None, :] + stripe[..., None] * 0.5
    else:
        return img
    shade = np.clip(lum / max(rl, 0.04), 0.4, 1.6)[..., None]
    newc = np.clip(base * shade, 0, 1)
    a2 = np.where(cloth[..., None], newc, a)
    return Image.fromarray((a2 * 255).astype(np.uint8))

if "--variant" in sys.argv:
    # clothing variant: only the body colour, in assets/people/<AVATAR>/<variant>/
    vdir = f"{out}/{sys.argv[sys.argv.index('--variant') + 1]}"
    os.makedirs(vdir, exist_ok=True)
    img = apply_pattern(Image.open(f("body_color")).convert("RGB"), pattern)
    img.resize((2048, 2048), Image.LANCZOS).save(f"{vdir}/body_color.webp", quality=88, method=6)
    print(av, "variant", vdir)
    sys.exit(0)
os.makedirs(out, exist_ok=True)
for part in ["body", "head"]:
    col = f(f"{part}_color"); nor = f(f"{part}_normal"); spc = f(f"{part}_specular")
    if col and not (keep and part == "body"):
        img = Image.open(col).convert("RGB")
        if pattern and part == "body":
            img = apply_pattern(img, pattern)
        img.resize((2048, 2048), Image.LANCZOS).save(f"{out}/{part}_color.webp", quality=88, method=6)
    if nor:
        Image.open(nor).convert("RGB").resize((2048, 2048), Image.LANCZOS).save(f"{out}/{part}_normal.webp", quality=90, method=6)
    if spc:
        s = np.asarray(Image.open(spc).convert("L").resize((1024, 1024), Image.LANCZOS), np.float32) / 255.0
        r = np.clip(0.95 - 1.29 * s, 0.25, 1.0)
        Image.fromarray((r * 255).astype(np.uint8)).save(f"{out}/{part}_rough.webp", quality=90, method=6)
print(av, "ok", sorted(os.listdir(out)))
