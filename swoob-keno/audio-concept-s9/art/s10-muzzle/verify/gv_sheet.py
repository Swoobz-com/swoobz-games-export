"""gateotty: look sheet for one shot, orig vs new (FINAL layer frames from gv_run.mjs), barrel-mouth bone (red) and active muzzle
   bone (cyan) marked; plus a gap probe: along the barrel axis, the alpha-visible muzzle-layer pixels nearest the mouth.
   python art/s10-muzzle/verify/gv_sheet.py <case> <shot> [scale]   (cwd = swoob-keno/)"""
import json, sys, numpy as np
from PIL import Image, ImageDraw
CASE, SHOT = sys.argv[1], int(sys.argv[2]); SC = int(sys.argv[3]) if len(sys.argv) > 3 else 2
A = "C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify"
cols = []
import os
for V in os.environ.get("GV_PAIR", "orig,new").split(","):
    r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{CASE}.json")); S = r["series"]; W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]
    n = len(S); F = np.fromfile(f"{A}/{V}/{CASE}.final.frames.bin", np.uint8).reshape(n, H, W, 3)
    roi = r["geo"]["roi"]; fa = [c["fireAt"] for c in r["calls"] if "shot" in c][SHOT]
    act = "ma" if SHOT % 2 == 0 else "mb"
    idx = [i for i, s in enumerate(S) if -18 <= s["t"] - fa <= 210]
    cx, cy = S[idx[0]]["pose"]["mouth"]; cx -= roi["x"]; cy -= roi["y"]
    x0, y0 = int(max(0, cx - 70)), int(max(0, cy - 90)); x1, y1 = int(min(W, cx + 150)), int(min(H, cy + 60))
    tiles = []
    for i in idx:
        s = S[i]; im = Image.fromarray(F[i, y0:y1, x0:x1]).resize(((x1 - x0) * SC, (y1 - y0) * SC), Image.NEAREST); d = ImageDraw.Draw(im)
        for key, colr in (("mouth", (255, 0, 0)), (act, (0, 255, 255))):
            px, py = s["pose"][key]; px = (px - roi["x"] - x0) * SC; py = (py - roi["y"] - y0) * SC; d.ellipse([px - 4, py - 4, px + 4, py + 4], outline=colr, width=2)
        d.rectangle([0, 0, 150, 14], fill=(0, 0, 0)); d.text((2, 1), f"{V} {s['t'] - fa:+.0f}ms", fill=(255, 255, 255))
        tiles.append(im)
    cols.append(tiles)
m = min(len(c) for c in cols); tw, th = cols[0][0].size
per = 7; rows = (m + per - 1) // per
sheet = Image.new("RGB", (per * tw, rows * 2 * th), (0, 0, 0))
for i in range(m):
    rr, cc = divmod(i, per)
    sheet.paste(cols[0][i], (cc * tw, (2 * rr) * th)); sheet.paste(cols[1][i], (cc * tw, (2 * rr + 1) * th))
out = f"art/s10-muzzle/verify/look_{os.environ.get('GV_PAIR', 'orig,new').replace(',', '_vs_')}_{CASE}_shot{SHOT}.png"; sheet.save(out); print(out, sheet.size)
