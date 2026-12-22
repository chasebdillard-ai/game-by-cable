#!/usr/bin/env bash
# Build the Silent Oath GDD (PDF + combined markdown) from docs sources.
# Needs: pandoc, python3 with Pillow and weasyprint (pip install weasyprint).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/../src"
OUT="$HERE/.."
python3 "$SRC/missions.py" >/dev/null          # regenerates 02b-missions.md from mission data
python3 "$HERE/make_cover.py"                    # regenerates cover.png
FILES=$(ls "$SRC"/[0-9][0-9]-*.md | sort)
pandoc $FILES -f markdown --metadata title="Silent Oath - Game Design Document" -t html5 -s -N --toc --toc-depth=1 --section-divs \
  --template="$HERE/template.html" -o "$HERE/gdd.html"
python3 -c "import weasyprint,sys; weasyprint.HTML(sys.argv[1]).write_pdf(sys.argv[2])" "$HERE/gdd.html" "$OUT/Silent_Oath_GDD.pdf"
cat $FILES > "$OUT/Silent_Oath_GDD.md"
echo "built $OUT/Silent_Oath_GDD.pdf"
