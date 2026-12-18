"""LOOK: F2 smoke seat, seat 5 (previous export, control renders in the scratchpad) vs seat 19 (this build), bl + br,
round_normal frames 5-10 (F1 end -> F2), crop 120x120 backdrop px around the mouth, x3. Top row prev, bottom row new."""
import os, sys, math, json
import numpy as np
from PIL import Image
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
import measure_v2 as M
B = M.B
CTL = sys.argv[1]
rows = []
for kind in ("bl", "br"):
    G = M.GEO[kind]
    bg, _v, (x0, y0) = M.desk_bg(kind, 320)
    mx, my = G["mouth"]
    cx, cy = int(round(mx - x0)), int(round(my - y0))
    top, bot = [], []
    for i in range(5, 11):
        new = M.down2(f"{B.RENDER}/_2x/round_normal_{kind}/f_{i:04d}.png")
        nob = M.down2(f"{B.RENDER}/_2x/iso_nobarrel_round_normal_{kind}/f_{i:04d}.png")
        pb = M.down2(f"{CTL}/_2x/iso_barrel_round_normal_{kind}/f_{i:04d}.png")
        pm = M.down2(f"{CTL}/_2x/iso_muzzle_round_normal_{kind}/f_{i:04d}.png")
        # nobarrel iso carries the (new) muzzle too: strip it by using the static+carriage layers = nobarrel minus muzzle
        nm = M.down2(f"{B.RENDER}/_2x/iso_muzzle_round_normal_{kind}/f_{i:04d}.png")
        prev = M.over(M.over(M.over(bg, nob), pb), pm) if nm[..., 3].max() == 0 else None
        if prev is None:   # rebuild prev from layers: bg + (nobarrel without the new muzzle) is not separable; use static+shadow+carriage iso
            st = M.down2(f"{B.RENDER}/_2x/iso_static_round_normal_{kind}/f_{i:04d}.png")
            prev = M.over(M.over(M.over(bg, st), pb), pm)
            newc = M.over(M.over(M.over(bg, st), M.down2(f"{B.RENDER}/_2x/iso_barrel_round_normal_{kind}/f_{i:04d}.png")), nm)
        else:
            newc = M.over(bg, new)
        cr = lambda a: (np.clip(a[cy - 60:cy + 60, cx - 60:cx + 60, :3], 0, 1) * 255).astype(np.uint8)
        top.append(np.asarray(Image.fromarray(cr(prev)).resize((360, 360), Image.NEAREST)))
        bot.append(np.asarray(Image.fromarray(cr(newc)).resize((360, 360), Image.NEAREST)))
    rows.append(np.hstack(top)); rows.append(np.hstack(bot))
    rows.append(np.zeros((8, rows[-1].shape[1], 3), np.uint8) + 255)
Image.fromarray(np.vstack(rows)).save(f"{B.RENDER}/_look_f2_seat_prev5_vs_new19.png")
print("ok")
