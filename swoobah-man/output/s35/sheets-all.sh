#!/bin/bash
# S35 · the keyed frames -> the sheets the engine draws.
#   usage: sheets-all.sh <thiefBBOX> <wardenBBOX> <ghostBBOX>
# Each family builds every one of its sets on ONE bbox (S34's law), so a clip that cuts in cannot
# change the character's size. The boxes come from output/s35/unions.py, re-measured over every
# posted frame of every set after the S35 material pass.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
TB=$1; WB=$2; GB=$3
bs() { python tools/build-sheets.py "$@"; }

bs --out assets/player      --L thiefglb_s35L --U thiefglb_s35U --D thiefglb_s35D --every 1 --frames 12 --box 128 --bbox $TB
bs --out assets/player-clips/idle_break --L thief_idle_breakL --U thief_idle_breakU --D thief_idle_breakD --every 1 --frames 30 --box 128 --bbox $TB
bs --out assets/player-clips/hit        --L thief_hit72L      --U thief_hit72U      --D thief_hit72D      --every 1 --frames 72 --box 128 --bbox $TB
bs --out assets/player-clips/celebrate  --L thief_celebrateL  --U thief_celebrateU  --D thief_celebrateD  --every 1 --frames 30 --box 128 --bbox $TB

bs --out assets/hunter       --L wardenglb_s35L      --U wardenglb_s35U      --D wardenglb_s35D      --every 1 --frames 12 --box 128 --bbox $WB
bs --out assets/hunter-loom  --L wardenglb_s35_loomL --U wardenglb_s35_loomU --D wardenglb_s35_loomD --every 1 --frames 12 --box 128 --bbox $WB
bs --out assets/hunter-clips/search   --L warden_searchL   --U warden_searchU   --D warden_searchD   --every 1 --frames 30 --box 128 --bbox $WB
bs --out assets/hunter-clips/lunge    --L warden_lunge60L  --U warden_lunge60U  --D warden_lunge60D  --every 1 --frames 60 --box 128 --bbox $WB
bs --out assets/hunter-clips/caught   --L warden_caughtL   --U warden_caughtU   --D warden_caughtD   --every 1 --frames 30 --box 128 --bbox $WB
bs --out assets/hunter-clips/withdraw --L warden_withdrawL --U warden_withdrawU --D warden_withdrawD --every 1 --frames 30 --box 128 --bbox $WB

for c in cyan violet pink white; do
  case $c in cyan) wt=ghost;; *) wt=ghost_$c;; esac
  bs --out assets/ghost-$c --L ${wt}L --U ${wt}U --D ${wt}D --every 1 --frames 12 --bbox $GB
  bs --out assets/ghost-clips/$c/taunt  --L ghost_${c}_tauntL  --U ghost_${c}_tauntU  --D ghost_${c}_tauntD  --every 1 --frames 30 --bbox $GB
  bs --out assets/ghost-clips/$c/sprint --L ghost_${c}_sprintL --U ghost_${c}_sprintU --D ghost_${c}_sprintD --every 1 --frames 12 --bbox $GB
  bs --out assets/ghost-clips/$c/strike --L ghost_${c}_strikeL --U ghost_${c}_strikeU --D ghost_${c}_strikeD --every 1 --frames 24 --bbox $GB
  bs --out assets/ghost-clips/$c/spook  --L ghost_${c}_spookL  --U ghost_${c}_spookU  --D ghost_${c}_spookD  --every 1 --frames 48 --bbox $GB
done
python tools/build-ghost-small.py
python tools/build-ghost-small.py --clips
echo SHEETS DONE
