#!/bin/bash
# per tier, both URLs, desktop 1600x900 + phone 390x844@3: unthrottled (as 2026-11-11) with the scene frame for the sheets,
# then the same under the added 4g profile (10 Mbit/s, 40 ms) for time only.
R="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/loadweight-20261113/r1"
cd "$R/tools"
for t in png webp90 webp80 webp70 sd90 sd80; do
  img=$t; [ "$t" = png ] && img=
  node lwcap.mjs --base=http://localhost:5491 --img=$img --tag=$t --out="$R/cap/tier-$t-none.json" --hash --scene --shots="$R/cap/tiers"
done
for t in png webp90 webp80 webp70 sd90 sd80; do
  img=$t; [ "$t" = png ] && img=
  node lwcap.mjs --base=http://localhost:5491 --img=$img --tag=$t --net=4g --out="$R/cap/tier-$t-4g.json"
done
echo ALLDONE
