#!/bin/bash
# S37 . the keyed frames -> the sheets the engine draws.
#   usage: sheets-all.sh <thiefBBOX> <wardenBBOX> <ghostBBOX>
# R IS A REAL DIRECTION (S37 pass 4): every --R below names a rendered tag, not a mirror of L.
# Each family builds every one of its sets on ONE bbox (S34's law), so a clip that cuts in cannot
# change the character's size. The boxes come from output/s37/unions.py, re-measured over every
# posted frame of every set after the S37 light pass.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
TB=$1; WB=$2; GB=$3
bs() { python tools/build-sheets.py "$@"; }

bs --out assets/player      --L thiefglb_s37L --U thiefglb_s37U --D thiefglb_s37D --R thiefglb_s37R --every 1 --frames 12 --box 128 --bbox $TB
bs --out assets/player-clips/idle_break --L thief_idle_break_s37L --U thief_idle_break_s37U --D thief_idle_break_s37D --R thief_idle_break_s37R --every 1 --frames 30 --box 128 --bbox $TB
bs --out assets/player-clips/hit        --L thief_hit72_s37L      --U thief_hit72_s37U      --D thief_hit72_s37D --R thief_hit72_s37R      --every 1 --frames 72 --box 128 --bbox $TB
bs --out assets/player-clips/celebrate  --L thief_celebrate_s37L  --U thief_celebrate_s37U  --D thief_celebrate_s37D --R thief_celebrate_s37R  --every 1 --frames 30 --box 128 --bbox $TB

bs --out assets/hunter       --L wardenglb_s37L      --U wardenglb_s37U      --D wardenglb_s37D --R wardenglb_s37R      --every 1 --frames 12 --box 128 --bbox $WB
bs --out assets/hunter-loom  --L wardenglb_s37_loomL --U wardenglb_s37_loomU --D wardenglb_s37_loomD --R wardenglb_s37_loomR --every 1 --frames 12 --box 128 --bbox $WB
bs --out assets/hunter-clips/search   --L warden_search_s37L   --U warden_search_s37U   --D warden_search_s37D --R warden_search_s37R   --every 1 --frames 30 --box 128 --bbox $WB
bs --out assets/hunter-clips/lunge    --L warden_lunge60_s37L  --U warden_lunge60_s37U  --D warden_lunge60_s37D --R warden_lunge60_s37R  --every 1 --frames 60 --box 128 --bbox $WB
bs --out assets/hunter-clips/caught   --L warden_caught_s37L   --U warden_caught_s37U   --D warden_caught_s37D --R warden_caught_s37R   --every 1 --frames 30 --box 128 --bbox $WB
bs --out assets/hunter-clips/withdraw --L warden_withdraw_s37L --U warden_withdraw_s37U --D warden_withdraw_s37D --R warden_withdraw_s37R --every 1 --frames 30 --box 128 --bbox $WB

for c in cyan violet pink white; do
  bs --out assets/ghost-$c --L ghost_s37_${c}L --U ghost_s37_${c}U --D ghost_s37_${c}D --R ghost_s37_${c}R --every 1 --frames 12 --bbox $GB
  bs --out assets/ghost-clips/$c/taunt  --L ghost_${c}_taunt_s37L  --U ghost_${c}_taunt_s37U  --D ghost_${c}_taunt_s37D --R ghost_${c}_taunt_s37R  --every 1 --frames 30 --bbox $GB
  bs --out assets/ghost-clips/$c/sprint --L ghost_${c}_sprint_s37L --U ghost_${c}_sprint_s37U --D ghost_${c}_sprint_s37D --R ghost_${c}_sprint_s37R --every 1 --frames 12 --bbox $GB
  bs --out assets/ghost-clips/$c/strike --L ghost_${c}_strike_s37L --U ghost_${c}_strike_s37U --D ghost_${c}_strike_s37D --R ghost_${c}_strike_s37R --every 1 --frames 24 --bbox $GB
  bs --out assets/ghost-clips/$c/spook  --L ghost_${c}_spook_s37L  --U ghost_${c}_spook_s37U  --D ghost_${c}_spook_s37D --R ghost_${c}_spook_s37R  --every 1 --frames 48 --bbox $GB
done
python tools/build-ghost-small.py
python tools/build-ghost-small.py --clips
echo SHEETS DONE
