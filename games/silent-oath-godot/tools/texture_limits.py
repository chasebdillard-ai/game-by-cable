#!/usr/bin/env python3
"""Texture import policy for the whole project (Godot texture .import files).

    python3 tools/texture_limits.py 2048 [project_dir]            # desktop (Windows) build
    python3 tools/texture_limits.py 1024 [project_dir] --android  # Android build (ETC2/ASTC)

1. Size cap (`process/size_limit`): the given limit, with per-folder caps on top
   (desktop: Rocketbox body colour/normal/roughness maps (faces keep 2k), car normal + metal/rough maps <= 1k, prop normal/ARM/roughness <= 512;
   Android: props in assets/models <= 512,
   Rocketbox roughness <= 512). Scanned street surfaces, cars and Rocketbox colour maps keep the limit.
2. VRAM compression + mipmaps for every 3D texture (`compress/mode=2`, `mipmaps/generate=true`),
   normal maps flagged as normal maps (RGTC on desktop, RG ETC2 on Android). Textures that are only
   loaded from scripts (Mats.tex, Rocketbox people, GLB-extracted props) are never "detected" as 3D by a
   headless import, so without this they stayed Lossless WebP with no mipmaps: ~210 MB of the V1 APK,
   uncompressed in video memory and shimmering at a distance.
   UI images, fonts and the sky HDRI are left as they are. Car paint masks (assets/cars/masks) stay 1024 and
   use high-quality BPTC/ASTC (plain S3TC smeared paint/chrome/bake boundaries into specks).

Rewrites the .import files (including the ones Godot writes for textures it extracts from GLB models on
the first import); the caller re-runs `godot --headless --import`. The sandbox shot project uses 256-512.
"""
import json, os, re, struct, sys

args = [a for a in sys.argv[1:] if not a.startswith("--")]
android = "--android" in sys.argv
limit = int(args[0]) if args else 2048
root = args[1] if len(args) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
root = os.path.abspath(root)

KEEP = ("assets/ui/", "assets/fonts/", "assets/hdri/")
NORMAL_RE = re.compile(r"(_nor(_gl|_dx)?(_\d+k)?\.|_normal\.|normal)", re.I)


def glb_images(path, slot):
    """File names Godot gives to the images it extracts from a GLB for one material slot
    ("normalTexture", or "metallicRoughnessTexture" inside pbrMetallicRoughness)."""
    out = set()
    try:
        with open(path, "rb") as f:
            head = f.read(20)
            if head[:4] != b"glTF":
                return out
            ln = struct.unpack("<I", head[12:16])[0]
            js = json.loads(f.read(ln))
    except Exception:
        return out
    stem = os.path.splitext(os.path.basename(path))[0]
    tex = js.get("textures", [])
    imgs = js.get("images", [])
    for m in js.get("materials", []):
        nt = m.get(slot) or m.get("pbrMetallicRoughness", {}).get(slot)
        if not nt or nt.get("index", -1) >= len(tex):
            continue
        src = tex[nt["index"]].get("source")
        if src is None or src >= len(imgs):
            continue
        out.add("%s_%d" % (stem, src))
        if imgs[src].get("name"):
            out.add(imgs[src]["name"])
    return out


glb_normals = {}
glb_mr = {}
for d, dirs, files in os.walk(root):
    dirs[:] = [x for x in dirs if x not in (".godot", "build", ".git")]
    for f in files:
        if f.lower().endswith(".glb"):
            glb_normals.setdefault(d, set()).update(glb_images(os.path.join(d, f), "normalTexture"))
            glb_mr.setdefault(d, set()).update(glb_images(os.path.join(d, f), "metallicRoughnessTexture"))


def cap_for(rel, name, is_normal, is_mr=False):
    c = limit
    if rel.startswith("assets/cars/") and (is_normal or is_mr):
        c = min(c, 1024)       # car colour maps keep 2k on desktop; normal + metal/rough maps 1k
    if rel.startswith("assets/people/"):
        if name.startswith("body_color"):
            c = min(c, 1024)   # clothing 1k; faces (head_color) keep the full limit
        elif "_rough" in name:
            c = min(c, 512 if android else 1024)
        elif is_normal:
            c = min(c, 1024)
    elif rel.startswith("assets/models/"):
        # props: colour maps 1k on desktop, their normal / ARM / roughness maps 512 (all 512 on Android)
        c = min(c, 512 if android or is_normal or "_arm" in name or "_rough" in name else 1024)
    return c


def setp(s, key, val):
    if re.search(r"^%s=" % re.escape(key), s, re.M):
        return re.sub(r"^%s=.*$" % re.escape(key), "%s=%s" % (key, val), s, flags=re.M)
    return s.replace("[params]\n", "[params]\n\n%s=%s\n" % (key, val), 1)


changed = 0
vram = 0
for d, dirs, files in os.walk(root):
    dirs[:] = [x for x in dirs if x not in (".godot", "build", ".git")]
    for f in files:
        if not f.endswith(".import"):
            continue
        p = os.path.join(d, f)
        s = open(p, encoding="utf-8").read()
        if 'importer="texture"' not in s:
            continue
        rel = os.path.relpath(p, root).replace(os.sep, "/")
        src = f[: -len(".import")]
        stem = os.path.splitext(src)[0]
        n = s
        if not rel.startswith(KEEP):
            is_normal = bool(NORMAL_RE.search(src)) or stem in glb_normals.get(d, set())
            is_mr = stem in glb_mr.get(d, set()) or "metallic" in src.lower()
            n = setp(n, "process/size_limit", cap_for(rel, src.lower(), is_normal, is_mr))
            if "compress/mode=2" not in n:
                vram += 1
            n = setp(n, "compress/mode", 2)
            n = setp(n, "mipmaps/generate", "true")
            if is_normal:
                n = setp(n, "compress/normal_map", 1)
            if rel.startswith("assets/cars/masks/"):
                # car paint masks (R paint / G chrome / B glass / A shade, tools/car_masks.py): full 1024 and
                # high-quality BPTC / ASTC. Plain S3TC/ETC2 fit each 4x4 block to one colour line, so blocks
                # where paint, chrome and bake meet came out half-paint: white specks along panel seams.
                n = setp(n, "process/size_limit", 1024)
                n = setp(n, "compress/high_quality", "true")
        else:
            n = setp(n, "process/size_limit", limit)
        if n != s:
            open(p, "w", encoding="utf-8").write(n)
            changed += 1
print("texture_limits: limit=%d%s, %d files rewritten (%d switched to VRAM compression)"
      % (limit, " android" if android else "", changed, vram))
