#!/usr/bin/env python3
"""Cap the import size of every texture in the project (Godot `process/size_limit`).

    python3 tools/texture_limits.py 2048 [project_dir]   # desktop (Windows) build: <= 2k
    python3 tools/texture_limits.py 1024 [project_dir]   # Android build: <= 1k (ETC2/ASTC, see project.godot)

Rewrites `process/size_limit=` in every texture .import file (including the textures Godot
extracts from GLB models on the first import), then the caller re-runs `godot --headless --import`.
The CI workflow runs it with 2048 before the Windows export and 1024 before the Android export;
the committed .import files hold the desktop value. A smaller value (e.g. 512) is used by the
sandbox screenshot project, which has no GPU and ~6 GB RAM.
"""
import os, re, sys

limit = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
root = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
changed = 0
for d, dirs, files in os.walk(root):
    dirs[:] = [x for x in dirs if x not in (".godot", "build", ".git")]
    for f in files:
        if not f.endswith(".import"):
            continue
        p = os.path.join(d, f)
        s = open(p, encoding="utf-8").read()
        if 'importer="texture"' not in s:
            continue
        if "process/size_limit=" in s:
            n = re.sub(r"process/size_limit=\d+", "process/size_limit=%d" % limit, s)
        else:
            n = s.replace("[params]\n", "[params]\n\nprocess/size_limit=%d\n" % limit, 1)
        if n != s:
            open(p, "w", encoding="utf-8").write(n)
            changed += 1
print("texture_limits: size_limit=%d on %d files" % (limit, changed))
