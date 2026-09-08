#!/bin/bash
# S38 . everything downstream of the white re-render, in the order the numbers depend on each other.
# Only the WHITE sets are re-posted and re-cut; the family bbox [13,0,499,486] is HELD (S37 pass 7) and
# unions.py is run to prove the new white frames still fit inside it.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
G="--lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7"
GB="13,0,499,486"
python tools/blender-post.py ghost_s37_white D,U,L,R $G
for k in taunt sprint strike spook; do python tools/blender-post.py ghost_white_${k}_s37 D,U,L,R $G; done
python output/s37/unions.py | tee output/cast-s38/unions.txt
python output/cast-s38/anchor-white.py    # the white tails first: S37's ghost-tail ceiling is 1/255 too tight for the new albedo (one fringe pixel)
python output/s37/anchor-copy.py          # BEFORE the sheets: it edits the posted frames they are cut from
bs() { python tools/build-sheets.py "$@"; }
bs --out assets/ghost-white --L ghost_s37_whiteL --U ghost_s37_whiteU --D ghost_s37_whiteD --R ghost_s37_whiteR --every 1 --frames 12 --bbox $GB
bs --out assets/ghost-clips/white/taunt  --L ghost_white_taunt_s37L  --U ghost_white_taunt_s37U  --D ghost_white_taunt_s37D  --R ghost_white_taunt_s37R  --every 1 --frames 30 --bbox $GB
bs --out assets/ghost-clips/white/sprint --L ghost_white_sprint_s37L --U ghost_white_sprint_s37U --D ghost_white_sprint_s37D --R ghost_white_sprint_s37R --every 1 --frames 12 --bbox $GB
bs --out assets/ghost-clips/white/strike --L ghost_white_strike_s37L --U ghost_white_strike_s37U --D ghost_white_strike_s37D --R ghost_white_strike_s37R --every 1 --frames 24 --bbox $GB
bs --out assets/ghost-clips/white/spook  --L ghost_white_spook_s37L  --U ghost_white_spook_s37U  --D ghost_white_spook_s37D  --R ghost_white_spook_s37R  --every 1 --frames 48 --bbox $GB
python tools/build-ghost-small.py
python tools/build-ghost-small.py --clips
python tools/build-ghost-small.py --verify
echo FINISH-WHITE DONE
