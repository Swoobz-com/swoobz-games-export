# SN1 numbers: palette / luminance vs S15 + P03 stones + P03 bank; gloss; halo over lava; ring-follows-motion.
# Measured on composites of the SHIPPED frames over the untouched plate, at x1 and at x0.55 (box).
import json, os, sys, math
import numpy as np, cv2
from PIL import Image

EV = os.path.dirname(os.path.abspath(__file__)) + "/"
WT = "C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/"
Z1 = WT + "assets/env-world/zone1/"
SRC_S = sys.argv[1] if len(sys.argv) > 1 else Z1 + "layers/SN1-frames/frame_%02d.png"
SRC_R = sys.argv[2] if len(sys.argv) > 2 else Z1 + "layers/SN1-ring-frames/ring_%02d.png"
PL = np.array(Image.open(WT + "characterpacman/board-plate-XL.png").convert("RGB")).astype(np.float32)
LX, LY, NF = 2048, 314, 24

def lab(rgb):
    l = cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8).reshape(-1, 1, 3), cv2.COLOR_RGB2LAB).reshape(-1, 3).astype(float)
    return l[:, 0] * 100 / 255, l[:, 1] - 128, l[:, 2] - 128
def circ_med(deg):
    r = np.radians(deg); return float(np.degrees(np.arctan2(np.median(np.sin(r)), np.median(np.cos(r)))) % 360)
def stats(rgb, name):
    L, a, b = lab(rgb); hab = np.degrees(np.arctan2(b, a)) % 360; C = np.hypot(a, b)
    h = cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8).reshape(-1, 1, 3), cv2.COLOR_RGB2HSV_FULL).reshape(-1, 3)[:, 0].astype(float) * 360 / 256
    med = np.median(L); lit = L >= med
    r = dict(name=name, n=int(len(L)), L_med=med, L_lit=np.median(L[lit]), L_shadow=np.median(L[~lit]),
             hue_hsv_lit=circ_med(h[lit]), hue_hsv_shadow=circ_med(h[~lit]), hue_ab_lit=circ_med(hab[lit]), hue_ab_shadow=circ_med(hab[~lit]),
             C_lit=np.median(C[lit]), C_shadow=np.median(C[~lit]), L_p10=np.percentile(L, 10), L_p90=np.percentile(L, 90), L_max=L.max())
    return {k: (round(float(v), 1) if not isinstance(v, str) else v) for k, v in r.items()}
def body_mask(img, box, thr=158):
    x0, y0, x1, y1 = box; c = img[y0:y1, x0:x1]
    m = (c.max(-1) < thr).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab_, st, _ = cv2.connectedComponentsWithStats(m); k = 1 + np.argmax(st[1:, 4]); return c[lab_ == k]

def comp(f, scale=1.0):
    st = np.array(Image.open(SRC_S % f)).astype(np.float32); rg = np.array(Image.open(SRC_R % f)).astype(np.float32)
    out = PL.copy()
    for im in (rg, st):
        a = im[..., 3:] / 255; h, w = a.shape[:2]
        out[LY:LY + h, LX:LX + w] = im[..., :3] * a + out[LY:LY + h, LX:LX + w] * (1 - a)
    return out, st, rg

refs = [stats(body_mask(PL, (2012, 762, 2056, 800)), "S15 (painted, plate)"),
        stats(body_mask(PL, (2030, 295, 2068, 325)), "P03 stone N (painted)"),
        stats(body_mask(PL, (2078, 388, 2122, 406)), "P03 stone S (painted)"),
        stats(body_mask(PL, (1950, 280, 1980, 300)), "P03 stone NW (painted)")]
a = np.array(Image.open(Z1 + "masks/P03.png")) > 128
full = np.zeros(PL.shape[:2], bool); full[233:233 + a.shape[0], 1863:1863 + a.shape[1]] = a
d = cv2.distanceTransform((~full).astype(np.uint8), cv2.DIST_L2, 5)
band = (d > 8) & (d < 40); band[:, :1840] = False; band[:, 2230:] = False; band[:150] = False; band[440:] = False
px = PL[band]; refs.append(stats(px[px.max(-1) < 158], "P03 bank stones (painted)"))

res = dict(refs=refs, sn1=[], sn1_x055=[])
for f in (0, 3, 9, 15, 21):
    c, st, rg = comp(f)
    m = st[..., 3] >= 250
    res["sn1"].append(stats(st[m][:, :3], "SN1 f%02d opaque px x1" % f))
# x0.55 (box) of the composite, stone interior only
for f in (0, 3):
    c, st, rg = comp(f)
    s = 0.55078125
    bx = (2040, 300, 2128, 388)
    cc = np.array(Image.fromarray(c[bx[1]:bx[3], bx[0]:bx[2]].astype(np.uint8)).resize((round(88 * s), round(88 * s)), Image.BOX)).astype(np.float32)
    al = np.zeros((88, 88), np.float32); al[LY - bx[1]:LY - bx[1] + 64, LX - bx[0]:LX - bx[0] + 72] = st[..., 3] / 255
    al = np.array(Image.fromarray((al * 255).astype(np.uint8)).resize(cc.shape[1::-1], Image.BOX)) / 255
    m = cv2.erode((al > 0.98).astype(np.uint8), np.ones((2, 2), np.uint8)).astype(bool)
    res["sn1_x055"].append(stats(cc[m], "SN1 f%02d x0.55 interior" % f))
    pc = np.array(Image.fromarray(PL[767:807, 2014:2054].astype(np.uint8)).resize((22, 22), Image.BOX)).astype(np.float32)
res["s15_x055"] = stats(body_mask(np.array(Image.fromarray(PL.astype(np.uint8)).resize((round(2752 * 0.55078125), round(1536 * 0.55078125)), Image.BOX)).astype(np.float32),
                                  (round(2012 * .5508), round(762 * .5508), round(2056 * .5508), round(800 * .5508))), "S15 x0.55")

# range check: SN1 medians inside [min,max] of the painted references (+-1.0 L*, +-3 deg hue tolerance for measurement noise)
def in_range(key, tol):
    lo = min(r[key] for r in refs); hi = max(r[key] for r in refs)
    vals = [s[key] for s in res["sn1"]]
    if key.startswith("hue"):
        # unwrap around 0/360 against the reference centre
        ctr = circ_med(np.array([r[key] for r in refs]))
        f = lambda v: ((v - ctr + 180) % 360) - 180
        lo2 = min(f(r[key]) for r in refs); hi2 = max(f(r[key]) for r in refs)
        ok = all(lo2 - tol <= f(v) <= hi2 + tol for v in vals)
        return dict(key=key, ref_range=[round(lo, 1), round(hi, 1)], sn1=vals, inside=ok)
    return dict(key=key, ref_range=[lo, hi], sn1=vals, inside=all(lo - tol <= v <= hi + tol for v in vals))
res["range_checks"] = [in_range(k, t) for k, t in (("L_med", 1.0), ("L_lit", 1.0), ("L_shadow", 1.0), ("hue_hsv_lit", 3), ("hue_hsv_shadow", 3), ("hue_ab_lit", 3), ("hue_ab_shadow", 3))]

# gloss: brightest stone px vs the brightest painted stone px; no px above S15's own max
res["gloss"] = dict(sn1_L_max=max(s["L_max"] for s in res["sn1"]), s15_L_max=refs[0]["L_max"], refs_L_max=max(r["L_max"] for r in refs))

# halo over lava: composite vs plate in bands just outside the ring (d = distance from layer footprint, plate px)
halo = []
for f in range(NF):
    c, st, rg = comp(f)
    ua = np.maximum(st[..., 3], rg[..., 3]) / 255
    foot = np.zeros(PL.shape[:2], np.uint8); foot[LY:LY + 64, LX:LX + 72] = (st[..., 3] > 127)
    dd = cv2.distanceTransform((1 - foot).astype(np.uint8), cv2.DIST_L2, 5)
    Lc, _, _ = lab(c[LY - 10:LY + 74, LX - 10:LX + 82].reshape(-1, 3)); Lp, _, _ = lab(PL[LY - 10:LY + 74, LX - 10:LX + 82].reshape(-1, 3))
    dl = (Lc - Lp).reshape(84, 92); dsub = dd[LY - 10:LY + 74, LX - 10:LX + 82]
    row = dict(f=f)
    for lo, hi in ((0.5, 2), (2, 4), (4, 6), (6, 9)):
        m = (dsub > lo) & (dsub <= hi); row["dL_%g-%g" % (lo, hi)] = round(float(dl[m].mean()), 2)
    m = dsub > 6; row["absdL_beyond6_max"] = round(float(np.abs(dl[m]).max()), 2)
    halo.append(row)
res["halo"] = dict(per_frame_first4=halo[:4], worst={k: (max if k.startswith("abs") else (lambda x: max(x, key=abs)))([h[k] for h in halo]) for k in halo[0] if k != "f"})
# ring colour cap
rmax = 0
for f in range(NF):
    rg = np.array(Image.open(SRC_R % f)); m = rg[..., 3] > 0
    rmax = max(rmax, int(rg[..., 1][m].max()))
res["ring_G_max (cap 152 = #ff980c)"] = rmax
json.dump(res, open(EV + "NUMBERS.json", "w"), indent=1)
for r in refs + res["sn1"] + res["sn1_x055"] + [res["s15_x055"]]: print(r)
for r in res["range_checks"]: print(r)
print("gloss", res["gloss"]); print("halo worst", res["halo"]["worst"]); print("ring G max", rmax)
