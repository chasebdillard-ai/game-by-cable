#!/usr/bin/env python3
"""Generate the tiling facade textures for the city expansion (assets/tex/city/).

Each style is one repeating tile of 4 bays x 4 floors (1024 px; 256 px per bay = 3.0 m, per floor = 3.3 m)
painted over a CC0 Poly Haven wall scan from assets/tex (so the plaster/brick is real), with windows,
frames, shutters, sills, lintels and balconies drawn on top. Outputs per style:
  <style>_diff.png (albedo, neutral so the game tints per building), <style>_nor.png (OpenGL normal from a
  height map: recessed windows, raised frames/sills), <style>_arm.png (AO / roughness / metal),
  <style>_emit.png (lit windows at night: a random set of warm rooms, some with drawn curtains).
The shop strip (shops_*) is one ground floor (4.4 m) with four different shopfronts.
Original work generated for Silent Oath (owner licence); the wall scans underneath are CC0 (Poly Haven).

    python3 tools/gen_city_facades.py
"""
import os, random, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
TEX = os.path.join(ROOT, "assets", "tex")
OUT = os.path.join(TEX, "city")
S = 1024
BAY = S // 4
FL = S // 4

def wall(set_name, tint=(1, 1, 1), size=(S, S), scale=1.0, bright=1.0):
    im = Image.open(os.path.join(TEX, set_name, set_name + "_diff.jpg")).convert("RGB")
    # wall scans cover ~2-2.5 m; a 3 m bay = 256 px -> resample so the scale reads right
    w = int(im.width * scale)
    im = im.resize((w, w), Image.LANCZOS)
    big = Image.new("RGB", size)
    for y in range(0, size[1], w):
        for x in range(0, size[0], w):
            big.paste(im, (x, y))
    a = np.asarray(big).astype(np.float32) / 255.0
    # neutralise: desaturate a little so the in-game tint decides the colour, keep the detail
    g = a.mean(axis=2, keepdims=True)
    a = g + (a - g) * 0.55
    a = a / max(1e-3, a.mean()) * 0.62 * bright
    a *= np.array(tint, dtype=np.float32)
    return np.clip(a, 0, 1)

class Canvas:
    def __init__(self, base, h=None):
        self.alb = Image.fromarray((base * 255).astype(np.uint8))
        self.H = Image.new("L", self.alb.size, 128)        # height
        self.R = Image.new("L", self.alb.size, 225)        # roughness
        self.E = Image.new("RGB", self.alb.size, (0, 0, 0))  # emission
        self.da = ImageDraw.Draw(self.alb)
        self.dh = ImageDraw.Draw(self.H)
        self.dr = ImageDraw.Draw(self.R)
        self.de = ImageDraw.Draw(self.E)

    def rect(self, box, col=None, h=None, r=None, e=None):
        box = [int(round(v)) for v in box]
        if col is not None: self.da.rectangle(box, fill=tuple(int(c) for c in col))
        if h is not None: self.dh.rectangle(box, fill=int(h))
        if r is not None: self.dr.rectangle(box, fill=int(r))
        if e is not None: self.de.rectangle(box, fill=tuple(int(c) for c in e))

    def poly(self, pts, col=None, h=None, r=None, e=None):
        if col is not None: self.da.polygon(pts, fill=tuple(int(c) for c in col))
        if h is not None: self.dh.polygon(pts, fill=int(h))
        if r is not None: self.dr.polygon(pts, fill=int(r))
        if e is not None: self.de.polygon(pts, fill=tuple(int(c) for c in e))

    def ellipse(self, box, col=None, h=None, r=None, e=None):
        if col is not None: self.da.ellipse(box, fill=tuple(int(c) for c in col))
        if h is not None: self.dh.ellipse(box, fill=int(h))
        if r is not None: self.dr.ellipse(box, fill=int(r))
        if e is not None: self.de.ellipse(box, fill=tuple(int(c) for c in e))

    def save(self, name, emit_size=512):
        os.makedirs(OUT, exist_ok=True)
        # grime: darken the bottom of each floor band a touch and soften
        a = np.asarray(self.alb).astype(np.float32)
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(OUT, name + "_diff.png"), optimize=True)
        h = np.asarray(self.H.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255.0
        gy, gx = np.gradient(h)
        k = 6.0
        nx, ny, nz = -gx * k, gy * k, np.ones_like(h)   # OpenGL (green up)
        l = np.sqrt(nx * nx + ny * ny + nz * nz)
        n = np.stack([nx / l, ny / l, nz / l], axis=2) * 0.5 + 0.5
        Image.fromarray((n * 255).astype(np.uint8)).save(os.path.join(OUT, name + "_nor.png"), optimize=True)
        ao = np.clip(1.0 - np.maximum(0, 0.5 - h) * 1.2, 0.35, 1.0)
        ao_img = Image.fromarray((ao * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
        arm = Image.merge("RGB", (ao_img, self.R, Image.new("L", self.R.size, 0)))
        arm.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, name + "_arm.png"), optimize=True)
        self.E.resize((emit_size, emit_size if self.E.size[0] == self.E.size[1] else int(emit_size * self.E.size[1] / self.E.size[0])), Image.LANCZOS).save(os.path.join(OUT, name + "_emit.png"), optimize=True)

GLASS = [(38, 44, 50), (46, 54, 60), (30, 34, 40)]
WARM = [(255, 196, 120), (255, 214, 150), (250, 180, 110), (255, 228, 180), (220, 200, 160)]

def glass_pane(c, box, rng, lit_p=0.35, curtain=True):
    x0, y0, x1, y1 = box
    g = rng.choice(GLASS)
    c.rect(box, g, h=40, r=18)
    # sky reflection: lighter top-left gradient strip
    for k in range(6):
        t = k / 6
        c.rect((x0, y0 + (y1 - y0) * t * 0.5, x1, y0 + (y1 - y0) * (t + 0.17) * 0.5),
               tuple(min(255, v + 26 - k * 4) for v in g))
    if rng.random() < lit_p:
        w = rng.choice(WARM)
        c.rect(box, e=tuple(int(v * rng.uniform(0.55, 1.0)) for v in w))
        if curtain and rng.random() < 0.5:
            cw = (x1 - x0) * rng.uniform(0.2, 0.35)
            cc = rng.choice([(140, 40, 30), (200, 180, 140), (90, 110, 80), (160, 140, 110)])
            c.rect((x0, y0, x0 + cw, y1), e=tuple(int(v * 0.5) for v in cc))
            c.rect((x1 - cw, y0, x1, y1), e=tuple(int(v * 0.5) for v in cc))

def window(c, cx, top, w, h, rng, frame=(222, 214, 196), mull=2, arch=False, lit_p=0.35, sill=True, lintel=None, depth=10):
    x0, x1 = cx - w / 2, cx + w / 2
    y0, y1 = top, top + h
    # reveal (shadowed recess)
    c.rect((x0 - 4, y0 - 4, x1 + 4, y1 + 2), (40, 36, 32), h=60)
    if arch:
        c.ellipse((x0 - 4, y0 - w / 2 - 4, x1 + 4, y0 + w / 2), (40, 36, 32), h=60)
    glass_pane(c, (x0 + 4, y0 + 4, x1 - 4, y1 - 4), rng, lit_p)
    if arch:
        c.ellipse((x0 + 4, y0 - w / 2 + 4, x1 - 4, y0 + w / 2 - 4), rng.choice(GLASS), h=40, r=18)
    # frame + mullions
    fc = frame
    for bx in [(x0, y0, x0 + 5, y1), (x1 - 5, y0, x1, y1), (x0, y0, x1, y0 + 5), (x0, y1 - 5, x1, y1)]:
        c.rect(bx, fc, h=150, r=120)
    c.rect((cx - 2, y0, cx + 2, y1), fc, h=150)
    for k in range(1, mull + 1):
        yy = y0 + h * k / (mull + 1)
        c.rect((x0, yy - 2, x1, yy + 2), fc, h=150)
    if sill:
        c.rect((x0 - 10, y1, x1 + 10, y1 + 9), (205, 200, 188), h=200, r=200)
        c.rect((x0 - 10, y1 + 9, x1 + 10, y1 + 13), (90, 86, 80), h=90)
    if lintel:
        c.rect((x0 - 8, y0 - 18, x1 + 8, y0 - 4), lintel, h=180, r=210)

def shutters(c, cx, top, w, h, col, open_=True):
    sw = w / 2
    if open_:
        xs = [(cx - w / 2 - sw - 6, cx - w / 2 - 6), (cx + w / 2 + 6, cx + w / 2 + sw + 6)]
    else:
        xs = [(cx - w / 2, cx), (cx, cx + w / 2)]
    for a, b in xs:
        c.rect((a, top, b, top + h), col, h=170, r=150)
        for y in range(int(top + 6), int(top + h - 4), 9):
            c.rect((a + 3, y, b - 3, y + 3), tuple(max(0, v - 28) for v in col), h=150)

def balcony(c, cx, y, w):
    c.rect((cx - w / 2, y, cx + w / 2, y + 7), (60, 58, 56), h=210)
    c.rect((cx - w / 2, y - 46, cx + w / 2, y - 42), (30, 30, 30), h=200)
    for x in range(int(cx - w / 2), int(cx + w / 2) + 1, 9):
        c.rect((x, y - 46, x + 2, y), (30, 30, 30), h=190)

def string_course(c, y, col=(214, 208, 192), th=10):
    c.rect((0, y, S, y + th), col, h=190, r=210)
    c.rect((0, y + th, S, y + th + 3), (80, 76, 70), h=110)

def style_palazzo(rng):
    c = Canvas(wall("plastered_wall_04", scale=0.5, bright=1.25))
    for f in range(4):
        y = f * FL
        string_course(c, y + 4, th=12)
        for b in range(4):
            cx = b * BAY + BAY / 2
            w, h = 98, 150
            top = y + 52
            sh = rng.random() < 0.7
            if sh:
                shutters(c, cx, top, w, h, (52, 84, 60), open_=rng.random() < 0.6)
            window(c, cx, top, w, h, rng, frame=(226, 220, 204), lintel=None)
            if f % 2 == 0:
                c.poly([(cx - 66, top - 8), (cx + 66, top - 8), (cx, top - 40)], (220, 214, 198), h=200)
            else:
                c.rect((cx - 64, top - 22, cx + 64, top - 8), (220, 214, 198), h=200)
            if f == 1 and b % 2 == 1:
                balcony(c, cx, top + h + 14, 150)
    for b in range(5):
        x = b * BAY
        c.rect((x - 6, 0, x + 6, S), (220, 214, 200), h=170)   # pilaster strips between bays
    c.save("palazzo")

def style_oldtown(rng):
    c = Canvas(wall("worn_plaster_wall", scale=0.35, bright=1.2))
    for f in range(4):
        y = f * FL
        for b in range(4):
            cx = b * BAY + BAY / 2 + rng.uniform(-10, 10)
            w, h = 84, 136
            top = y + 64
            col = rng.choice([(46, 78, 54), (98, 62, 38), (60, 80, 96), (46, 78, 54)])
            shutters(c, cx, top, w, h, col, open_=rng.random() < 0.65)
            window(c, cx, top, w, h, rng, frame=(200, 190, 170), sill=True)
            if rng.random() < 0.3:
                balcony(c, cx, top + h + 12, 120)
        c.rect((0, y + 2, S, y + 8), (170, 160, 140), h=150)
    c.save("oldtown")

def style_tenement(rng):
    c = Canvas(wall("brick_wall_001", scale=0.28, bright=1.05))
    for f in range(4):
        y = f * FL
        for b in range(4):
            cx = b * BAY + BAY / 2
            window(c, cx, y + 58, 96, 150, rng, frame=(214, 206, 188), mull=1, lintel=(196, 188, 170))
        c.rect((0, y + 2, S, y + 6), (120, 70, 60), h=150)
    c.save("tenement")

def style_warehouse(rng):
    c = Canvas(wall("factory_brick", scale=0.3, bright=1.0))
    for f in range(4):
        y = f * FL
        for b in range(4):
            cx = b * BAY + BAY / 2
            x0, x1, top, bot = cx - 80, cx + 80, y + 70, y + 220
            c.rect((x0 - 6, top - 6, x1 + 6, bot + 4), (50, 42, 36), h=60)
            c.ellipse((x0 - 6, top - 50, x1 + 6, top + 50), (50, 42, 36), h=60)
            glass_pane(c, (x0, top, x1, bot), rng, lit_p=0.15, curtain=False)
            c.ellipse((x0, top - 44, x1, top + 44), (44, 50, 54), h=40)
            for gx in range(int(x0), int(x1) + 1, 20):
                c.rect((gx - 1, top - 40, gx + 1, bot), (70, 74, 72), h=150)
            for gy in range(int(top - 30), int(bot) + 1, 22):
                c.rect((x0, gy - 1, x1, gy + 1), (70, 74, 72), h=150)
            # brick arch voussoirs
            c.rect((x0 - 6, bot, x1 + 6, bot + 10), (150, 140, 128), h=200)
        c.rect((0, y, S, y + 10), (110, 60, 50), h=170)
    for b in range(5):
        c.rect((b * BAY - 14, 0, b * BAY + 14, S), (120, 64, 52), h=180)
    c.save("warehouse")

def style_stucco(rng):
    c = Canvas(wall("plastered_wall_04", scale=0.5, bright=1.35))
    for f in range(4):
        y = f * FL
        for b in range(4):
            cx = b * BAY + BAY / 2
            # wide 1950s picture window with thin aluminium frame + awning band
            x0, x1, top, bot = cx - 100, cx + 100, y + 80, y + 200
            c.rect((x0 - 3, top - 3, x1 + 3, bot + 3), (60, 60, 60), h=70)
            glass_pane(c, (x0, top, x1, bot), rng, lit_p=0.4)
            for xx in (x0, x1 - 4, cx - 2):
                c.rect((xx, top, xx + 4, bot), (190, 194, 196), h=150, r=60)
            c.rect((x0 - 14, top - 26, x1 + 14, top - 12), (176, 70, 60) if b % 2 else (60, 120, 130), h=210)
            c.rect((x0 - 6, bot, x1 + 6, bot + 8), (210, 206, 196), h=190)
    c.save("stucco")

def style_villa(rng):
    c = Canvas(wall("plastered_wall_04", scale=0.5, bright=1.45))
    for f in range(4):
        y = f * FL
        for b in range(4):
            cx = b * BAY + BAY / 2
            shutters(c, cx, y + 80, 90, 140, (40, 70, 50), open_=True)
            window(c, cx, y + 80, 90, 140, rng, frame=(240, 236, 226), arch=True, mull=1)
        c.rect((0, y + 4, S, y + 14), (226, 214, 190), h=190)
    c.save("villa")

def style_shops(rng):
    H = 384
    c = Canvas(wall("plaster_stone_wall_01", size=(S, H), scale=0.5, bright=1.15))
    paints = [(40, 70, 52), (110, 36, 30), (40, 52, 84), (70, 56, 40)]
    for b in range(4):
        x0 = b * BAY
        p = paints[b]
        # stone pilasters, fascia (sign band left plain for the 3D sign), display window, recessed door
        c.rect((x0, 0, x0 + 16, H), (206, 198, 182), h=200)
        c.rect((x0 + BAY - 16, 0, x0 + BAY, H), (206, 198, 182), h=200)
        c.rect((x0 + 16, 40, x0 + BAY - 16, 100), p, h=190, r=120)
        c.rect((x0 + 16, 100, x0 + BAY - 16, 108), (200, 190, 160), h=200)
        dw0, dw1 = x0 + 24, x0 + BAY - 96
        c.rect((dw0, 116, dw1, 320), p, h=150)
        c.rect((dw0 + 8, 124, dw1 - 8, 300), (30, 30, 30), h=50, r=20)
        # warm interior with shelves/goods glimpsed behind the glass
        for k in range(3):
            yy = 160 + k * 46
            c.rect((dw0 + 12, yy, dw1 - 12, yy + 6), (120, 96, 70), h=60)
            for gx in range(int(dw0 + 16), int(dw1 - 16), 18):
                cc = rng.choice([(180, 150, 100), (150, 60, 50), (200, 190, 150), (90, 110, 80), (220, 200, 170)])
                c.rect((gx, yy - rng.randint(10, 26), gx + 12, yy), cc, h=70)
        c.rect((dw0 + 8, 124, dw1 - 8, 300), e=(150, 115, 70))
        c.rect((dw0, 300, dw1, 336), p, h=170)   # stallriser
        dx0, dx1 = x0 + BAY - 88, x0 + BAY - 24
        c.rect((dx0, 116, dx1, 360), (34, 30, 26), h=40)
        c.rect((dx0 + 6, 120, dx1 - 6, 356), p, h=120)
        c.rect((dx0 + 14, 132, dx1 - 14, 250), (40, 46, 52), h=90, r=20, e=(120, 90, 55))
        c.rect((dx0, 104, dx1, 116), (220, 214, 196), h=180)
    c.rect((0, 0, S, 36), (200, 192, 176), h=210)
    c.rect((0, 336, S, H), (150, 144, 134), h=180)
    c.save("shops", emit_size=512)

if __name__ == "__main__":
    for i, f in enumerate([style_palazzo, style_oldtown, style_tenement, style_warehouse, style_stucco, style_villa, style_shops]):
        f(random.Random(1954 + i))
    print("ok", sorted(os.listdir(OUT)))
