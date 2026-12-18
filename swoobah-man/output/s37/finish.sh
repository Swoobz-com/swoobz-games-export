#!/bin/bash
# S37 · everything downstream of the render, in the order the numbers depend on each other:
#   post   raw 512 RGBA -> keyed frames (per-body lift/gamma/bloom)
#   unions re-measure each family's shared bbox over EVERY posted frame of EVERY set
#   sheets keyed frames -> the sheets the engine draws, every set of a family on ONE bbox
#   small  the 128-box ghost copies the board actually blits
#   qc     art-qc + the anchor laws + the contact sheets
#
# THE BBOX POLICY OF THIS PASS, stated once. A family's bbox sets `side`, `side` sets the engine's
# *_ART_RADIUS_CELLS through the invariant  scale * 2R / BOX = C, and the radius is an ENGINE
# constant. Only the WARDEN is allowed to move one this session (the orchestrator's rule: one
# anchored edit), and he is the one who has to -- his mesh got 45 % wider by design and his clipped
# white rim went away, so his union genuinely changed on both axes.
#   THIEF  keeps the shipped [91,0,415,432]. Re-measured the S37 union is [95,5,417,435]: it moved
#          INWARD on the top and the left and reaches 2 px past the right edge and 3 px past the
#          bottom. Those 2-3 px are the ember rim's BLOOM SKIRT, not body -- alpha under 20/255 --
#          so the box clips them and PLAYER_ART_RADIUS_CELLS does not move.
#   GHOST  keeps the shipped [18,36,494,497]. The S37 union over all twenty ghost sets is inside it
#          once the taunt gains are the ones that fit (output/s37/render-fix.sh).
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
bash output/s37/post-all.sh | tail -3
python output/s37/unions.py | tee output/s37/unions.txt
TB="95,0,417,432"          # SYMMETRIC about 256 so a real R registers against L; side 432 unchanged, so PLAYER_ART_RADIUS_CELLS does not move
GB="18,36,494,497"         # shipped, held
WB=$(python -c "import json;u=json.load(open('output/s37/unions.json'))['warden']['union'];print(','.join(map(str,u)))")
echo "BBOXES thief=$TB (held) warden=$WB (NEW) ghost=$GB (held)"
python output/s37/anchor-copy.py          # BEFORE the sheets: it edits the posted frames they are cut from
bash output/s37/sheets-all.sh "$TB" "$WB" "$GB" | tail -3
python output/s37/anchors.py | tee output/s37/anchors.txt || true
python tools/art-qc.py > output/s37/artqc-AFTER-s37.txt 2>&1 || true
tail -32 output/s37/artqc-AFTER-s37.txt
python output/s37/contact.py
echo FINISH DONE
