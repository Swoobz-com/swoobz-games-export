#!/bin/sh
# renders every preview / isolation / raw recipe in one go (spine-mcp, one process per recipe)
cd "$(dirname "$0")"
for r in recipes/recipe_raw_cannon.json recipes/recipe_raw_impact.json recipes/recipe_render_impact_preview.json recipes/recipe_render_impact.json recipes/recipe_render_cannon_*.json; do
  [ -f "$r" ] || continue
  echo "== $r"; node tools/drive_spine.mjs "$r" 2>&1 | grep -v "ready" | tail -2
done
echo RENDER_DONE
