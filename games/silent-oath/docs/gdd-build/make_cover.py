#!/usr/bin/env python3
"""Cover for the Silent Oath GDD: Cable marble background, charcoal skyline, Cable logo. Writes cover.png (Letter, 200 dpi)."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import random, os
W, H = 1700, 2200
FONTS = '/workspace/work/cable/roku-src/fonts/'
M = Image.open('/workspace/work/cable/beta/marble.jpg').convert('RGB')
sc = max(W / M.width, H / M.height); M = M.resize((int(M.width*sc)+1, int(M.height*sc)+1), Image.LANCZOS)
x0, y0 = (M.width-W)//2, (M.height-H)//2
img = M.crop((x0, y0, x0+W, y0+H)).convert('RGBA')
d = ImageDraw.Draw(img)
CH = (27, 29, 33); GR = (55, 58, 64); CO = (44, 86, 208)
# skyline silhouette (charcoal) on bottom third
sky = Image.new('RGBA', (W, H), (0, 0, 0, 0)); s = ImageDraw.Draw(sky)
random.seed(7); base = 1860; x = 0
while x < W:
    w = random.randint(50, 130); h = random.randint(90, 300)
    if 620 < x < 860: h = random.randint(330, 400)  # tower cluster
    s.rectangle([x, base-h, x+w, H], fill=GR + (255,))
    if random.random() < .35:  # setback top
        s.rectangle([x+w*.25, base-h-60, x+w*.75, base-h], fill=GR + (255,))
    for wy in range(base-h+20, base-10, 34):
        for wx in range(x+10, x+w-14, 22):
            if random.random() < .18: s.rectangle([wx, wy, wx+8, wy+14], fill=(214, 186, 120, 230))
    x += w + random.randint(0, 6)
# church dome and bridge
s.ellipse([1200, base-360, 1330, base-230], fill=GR + (255,)); s.rectangle([1200, base-295, 1330, H], fill=GR + (255,))
s.rectangle([1259, base-420, 1271, base-355], fill=GR + (255,)); s.rectangle([1245, base-405, 1285, base-395], fill=GR + (255,))
s.rectangle([0, base, W, H], fill=CH + (255,))
for i in range(0, W, 140): s.line([i, base+40, i+70, base+5, i+140, base+40], fill=(70, 74, 82, 255), width=6)
s.rectangle([0, base+40, W, base+52], fill=(70, 74, 82, 255))
img = Image.alpha_composite(img, sky)
d = ImageDraw.Draw(img)
# top band text
f = lambda n, z: ImageFont.truetype(FONTS + n, z)
def ctext(y, t, font, fill, track=0):
    if track:
        total = sum(d.textlength(c, font=font) for c in t) + track*(len(t)-1); x = (W-total)/2
        for c in t: d.text((x, y), c, font=font, fill=fill); x += d.textlength(c, font=font) + track
    else:
        d.text(((W-d.textlength(t, font=font))/2, y), t, font=font, fill=fill)
L = Image.open('/workspace/work/cable/cable-logo-marble.png').convert('RGBA'); L = L.crop(L.getbbox())
lw = 360; L = L.resize((lw, int(L.height*lw/L.width)), Image.LANCZOS)
img.alpha_composite(L, ((W-lw)//2, 150)); d = ImageDraw.Draw(img)
ctext(150 + L.height + 30, 'GAME BY CABLE', f('inter-600.ttf', 34), GR, track=10)
d.line([W/2-160, 420, W/2+160, 420], fill=CO, width=4)
ctext(520, 'SILENT', f('cinzel-700.ttf', 210), CH, track=14)
ctext(760, 'OATH', f('cinzel-700.ttf', 210), CH, track=14)
ctext(1010, 'a Game by Cable original', f('serif-400.ttf', 52), GR)
ctext(1110, 'GAME DESIGN DOCUMENT', f('inter-700.ttf', 40), CH, track=8)
ctext(1170, 'Version 1.0   ·   December 2026   ·   Mature 17+', f('inter-400.ttf', 32), GR)
ft = f('inter-400.ttf', 26)
ctext(H-150, 'Porto Vero, 1954.  Family is the first oath.', f('serif-400.ttf', 34), (225, 228, 232))
ctext(H-95, 'CONFIDENTIAL  ·  PRE-PRODUCTION DRAFT', ft, (160, 165, 172), track=4)
img.convert('RGB').save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cover.png'), dpi=(200, 200))
