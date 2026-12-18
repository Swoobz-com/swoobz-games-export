"""Ship a solved backdrop: crop the raw plate to the VIEW aspect at the solved offset, resample
once, save, then measure the band on the SHIPPED file (never on the raw plate).

Desktop ships at 2304x1440 = 1.6x the 1440x900 CSS view: a DOWN-sample of the 2752x1536 plate, so
no pixel is invented. Phone ships at 1082x2402 = the device frame itself.
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
import geom as G
import measure_backdrop as MB

OUT = dict(desktop=(2304, 1440), phone=(1082, 2402))


def ship(src, dst, key, ox, oy, zoom=1.0):
    view = G.DESKTOP_VIEW if key == "desktop" else G.PHONE_VIEW
    va = view[0] / view[1]
    im = Image.open(src).convert("RGB")
    W, H = im.size
    if W / H > va:
        ww0, wh0 = int(round(H * va)), H
    else:
        ww0, wh0 = W, int(round(W / va))
    ww, wh = min(W, int(round(ww0 / zoom))), min(H, int(round(wh0 / zoom)))
    ox = max(0, min(W - ww, int(ox)))
    oy = max(0, min(H - wh, int(oy)))
    im = im.crop((ox, oy, ox + ww, oy + wh)).resize(OUT[key], Image.LANCZOS)
    im.save(dst)
    meta = dict(src=src, dst=dst, key=key, plate=(W, H), window=(ww, wh), offset=(ox, oy),
                zoom=zoom, shipped=OUT[key],
                engine="background-size: cover on a %dx%d view; this file already IS the view "
                       "aspect so cover introduces no further crop" % view)
    r = MB.band_report(dst, key, verbose=False)
    return meta, r


if __name__ == "__main__":
    src, dst, key, ox, oy = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
    z = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
    meta, r = ship(src, dst, key, ox, oy, z)
    print(json.dumps(meta, indent=1))
    print(json.dumps({k: v for k, v in r.items() if k != "per_cell_object_pct"}, indent=1))
    json.dump(dict(meta=meta, band=r), open(f"_qa/shipped_{key}.json", "w"), indent=1)
