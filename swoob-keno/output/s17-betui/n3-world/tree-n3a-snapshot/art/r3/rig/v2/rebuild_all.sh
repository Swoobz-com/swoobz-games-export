#!/bin/sh
# full v2 pipeline: plates -> skeletons -> atlas -> render-only copies -> renders (then run measure_v2.py / .mjs)
cd "$(dirname "$0")"
set -e
python build_v2.py plates | tail -2
python build_v2.py recipes
for k in cannon_bl cannon_br cannon_phone impact; do node tools/drive_spine.mjs recipes/recipe_$k.json 2>&1 | tail -1; done
python build_v2.py atlas
rm -rf render/_2x render/_raw
python build_v2.py preview
./render_all.sh
