# SN1 QA: composite ring + stone frames over the untouched plate, build the evidence sheets and the numbers.
import json, os, sys, math
import numpy as np, cv2
from PIL import Image, ImageDraw

EV = os.path.dirname(os.path.abspath(__file__)) + "/"
WT = "C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/"
PL = np.array(Image.open(WT + "characterpacman/board-plate-XL.png").convert("RGB")).astype(np.float32)
SRC = sys.argv[1] if len(sys.argv) > 1 else EV + "frames_preview/"
TAG = sys.argv[2] if len(sys.argv) > 2 else "preview"
LX, LY = 2048, 314          # layer top-left in plate px
NF = len([f for f in os.listdir(SRC + "stone") if f.endswith(".png")])

def over(base, rgba, x, y):
    out = base.copy(); h, w = rgba.shape[:2]
    a = rgba[..., 3:4].astype(np.float32) / 255
    out[y:y + h, x:x + w] = rgba[..., :3] * a + out[y:y + h, x:x + w] * (1 - a)
    return out

def comp(f):
    st = np.array(Image.open(SRC + "stone/frame_%02d.png" % f)); rg = np.array(Image.open(SRC + "ring/ring_%02d.png" % f))
    return over(over(PL, rg, LX, LY), st, LX, LY), st, rg

def crop(img, box, s, interp=Image.LANCZOS):
    x0, y0, x1, y1 = box; c = Image.fromarray(np.clip(img[y0:y1, x0:x1], 0, 255).astype(np.uint8))
    if s == 1: return c
    if s < 1: return c.resize((round((x1 - x0) * s), round((y1 - y0) * s)), Image.BOX)
    return c.resize(((x1 - x0) * s, (y1 - y0) * s), Image.NEAREST)

def label(im, t):
    im = im.copy(); d = ImageDraw.Draw(im); d.rectangle((0, 0, 8 + 6 * len(t), 12), fill=(0, 0, 0)); d.text((3, 0), t, fill=(255, 230, 160)); return im

def row(ims, pad=6, bg=(16, 8, 12)):
    h = max(i.height for i in ims); w = sum(i.width for i in ims) + pad * (len(ims) - 1)
    out = Image.new("RGB", (w, h), bg); x = 0
    for i in ims: out.paste(i, (x, 0)); x += i.width + pad
    return out
def col(ims, pad=6, bg=(16, 8, 12)):
    w = max(i.width for i in ims); h = sum(i.height for i in ims) + pad * (len(ims) - 1)
    out = Image.new("RGB", (w, h), bg); y = 0
    for i in ims: out.paste(i, (0, y)); y += i.height + pad
    return out

# frame metrics: stone alpha centroid (bob) and tilt
mets = []
for f in range(NF):
    st = np.array(Image.open(SRC + "stone/frame_%02d.png" % f)).astype(np.float32)
    a = st[..., 3] / 255; ys, xs = np.mgrid[:a.shape[0], :a.shape[1]]
    cx = (a * xs).sum() / a.sum(); cy = (a * ys).sum() / a.sum()
    rg = np.array(Image.open(SRC + "ring/ring_%02d.png" % f)).astype(np.float32); ra = rg[..., 3] / 255
    rcx = (ra * xs).sum() / ra.sum(); rcy = (ra * ys).sum() / ra.sum()
    mets.append(dict(f=f, cx=cx, cy=cy, ring_cx=rcx, ring_cy=rcy, area=float(a.sum())))
cxs = np.array([m["cx"] for m in mets]); cys = np.array([m["cy"] for m in mets])
rest = 0
tilt_f = int(np.argmax(np.hypot(cxs - cxs.mean(), cys - cys.mean())))
meta = json.load(open(EV + "passes/meta.json"))
tilts = [math.hypot(*meta[str(f)]["rig_rot_deg"][:2]) for f in range(NF)]
tilt_f = int(np.argmax(tilts))

# ---------- placement sheet ----------
ZB = (1840, 180, 2240, 470)          # P03 + the thief's standing cell
c0, _, _ = comp(rest); cT, _, _ = comp(tilt_f)
sheet1 = col([
    row([label(crop(PL, ZB, 1), "plate x1"), label(crop(c0, ZB, 1), "SN1 rest x1"), label(crop(cT, ZB, 1), "SN1 max tilt f%02d x1" % tilt_f)]),
    row([label(crop(PL, ZB, 0.55), "plate x0.55"), label(crop(c0, ZB, 0.55), "rest x0.55"), label(crop(cT, ZB, 0.55), "max tilt x0.55")]),
    row([label(crop(c0, (2040, 300, 2130, 390), 3), "rest x3"), label(crop(cT, (2040, 300, 2130, 390), 3), "max tilt x3"),
         label(crop(PL, (2040, 300, 2130, 390), 3), "plate x3 (lava kept)")]),
])
sheet1.save(EV + "PLACEMENT_%s.png" % TAG)

# ---------- side by side with S15 ----------
S15B = (1994, 745, 2074, 815); SN1B = (2044, 310, 2124, 380)
sheet2 = col([
    row([label(crop(PL, S15B, 1), "S15 plate x1"), label(crop(c0, SN1B, 1), "SN1 x1")]),
    row([label(crop(PL, S15B, 0.55), "S15 x.55"), label(crop(c0, SN1B, 0.55), "SN1 x.55"), label(crop(cT, SN1B, 0.55), "SN1 tilt x.55")]),
    row([label(crop(PL, S15B, 3), "S15 x3"), label(crop(c0, SN1B, 3), "SN1 rest x3"), label(crop(cT, SN1B, 3), "SN1 tilt x3")]),
])
sheet2.save(EV + "VS_S15_%s.png" % TAG)

# ---------- all frames strip x3 + ring overlay (ring follows the motion) ----------
tiles = []
for f in range(NF):
    c, st, rg = comp(f)
    tiles.append(crop(c, (2052, 316, 2116, 376), 2))
strip = col([row(tiles[i:i + 8], 2) for i in range(0, NF, 8)], 2)
strip.save(EV + "FRAMES_%s.png" % TAG)

json.dump(dict(metrics=mets, tilt_deg=tilts, max_tilt_frame=tilt_f,
               bob_px_range_y=float(np.ptp(cys)), bob_px_range_x=float(np.ptp(cxs)),
               ring_minus_stone_centroid_dx_range=float(np.ptp([m["ring_cx"] - m["cx"] for m in mets])),
               ring_minus_stone_centroid_dy_range=float(np.ptp([m["ring_cy"] - m["cy"] for m in mets]))),
          open(EV + "motion_%s.json" % TAG, "w"), indent=1)
print("qa sheets ok", TAG, "bob y p-p %.2f x p-p %.2f maxtilt %.2f f%d" % (np.ptp(cys), np.ptp(cxs), max(tilts), tilt_f))
