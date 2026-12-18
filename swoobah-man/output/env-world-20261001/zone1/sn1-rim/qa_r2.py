# SN1 r2 rim QA: before/after sheets, perimeter contact-edge profile, wrap 23->0, alpha coverage, body L*, ring-matches-stone,
# halo. Usage: python qa_r2.py <new stone pattern> <new ring pattern>   (defaults: the worktree layers)
import json, os, sys, math
import numpy as np, cv2
from PIL import Image, ImageDraw

D = os.path.dirname(os.path.abspath(__file__)) + "/"
WT = "C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/"
Z1 = WT + "assets/env-world/zone1/"
PL = np.array(Image.open(WT + "characterpacman/board-plate-XL.png").convert("RGB")).astype(np.float32)
OLD = (Z1 + "_prev-sn1/SN1-frames/frame_%02d.png", Z1 + "_prev-sn1/SN1-ring-frames/ring_%02d.png")
NEW = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else (Z1 + "layers/SN1-frames/frame_%02d.png", Z1 + "layers/SN1-ring-frames/ring_%02d.png")
LX, LY, CW, CH, NF = 2048, 314, 72, 64, 24
META = json.load(open(D + "../blender-stone/passes/meta.json"))
tilt = [math.hypot(*META[str(f)]["rig_rot_deg"][:2]) for f in range(NF)]
F_REST, F_TILT = 0, int(np.argmax(tilt))
F_LOW = int(np.argmin([META[str(f)]["rig_loc"][2] for f in range(NF)]))

def rgba(p, f): return np.array(Image.open(p % f)).astype(np.float32)
def comp(set_, f):
    out = PL.copy()
    for im in (rgba(set_[1], f), rgba(set_[0], f)):
        a = im[..., 3:] / 255
        out[LY:LY + CH, LX:LX + CW] = im[..., :3] * a + out[LY:LY + CH, LX:LX + CW] * (1 - a)
    return out
def lab(rgb):
    l = cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8).reshape(-1, 1, 3), cv2.COLOR_RGB2LAB).reshape(-1, 3).astype(float)
    return l[:, 0] * 100 / 255, l[:, 1] - 128, l[:, 2] - 128
def hsvh(rgb):
    return cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8).reshape(-1, 1, 3), cv2.COLOR_RGB2HSV_FULL).reshape(-1, 3)[:, 0].astype(float) * 360 / 256

# ---------- sheets: before / after at x0.49, x1.77, x3, rest + max tilt (+ lowest bob) ----------
def scaled(img, box, s):
    x0, y0, x1, y1 = box; c = Image.fromarray(np.clip(img[y0:y1, x0:x1], 0, 255).astype(np.uint8))
    w, h = max(1, round((x1 - x0) * s)), max(1, round((y1 - y0) * s))
    return c.resize((w, h), Image.BOX if s < 1 else (Image.NEAREST if float(s).is_integer() else Image.LANCZOS))
def label(im, t):
    im = im.copy(); d = ImageDraw.Draw(im); d.rectangle((0, 0, 6 * len(t) + 6, 11), fill=(0, 0, 0)); d.text((2, 0), t, fill=(255, 230, 160)); return im
def grid(rows, pad=4):
    W = max(sum(i.width for i in r) + pad * (len(r) - 1) for r in rows); H = sum(max(i.height for i in r) for r in rows) + pad * (len(rows) - 1)
    out = Image.new("RGB", (W, H), (16, 8, 12)); y = 0
    for r in rows:
        x = 0
        for i in r: out.paste(i, (x, y)); x += i.width + pad
        y += max(i.height for i in r) + pad
    return out
BOX_WIDE = (1950, 250, 2200, 440); BOX_CLOSE = (2050, 316, 2118, 376)
for s, box, tag in ((0.49, BOX_WIDE, "x0.49"), (1.77, BOX_WIDE, "x1.77"), (3, BOX_CLOSE, "x3")):
    rows = []
    for f, nm in ((F_REST, "rest f%02d" % F_REST), (F_TILT, "max tilt f%02d" % F_TILT), (F_LOW, "lowest bob f%02d" % F_LOW)):
        rows.append([label(scaled(comp(OLD, f), box, s), "BEFORE r1 " + nm), label(scaled(comp(NEW, f), box, s), "AFTER r2 " + nm)])
    grid(rows).save(D + "BEFORE_AFTER_%s.png" % tag)

# ---------- perimeter contact-edge profile (36 angle bins, band 0.5-3.5 px outside the stone silhouette) ----------
def profile(set_, f):
    st = rgba(set_[0], f); a = st[..., 3] > 127
    c = comp(set_, f)[LY:LY + CH, LX:LX + CW]; p = PL[LY:LY + CH, LX:LX + CW]
    d = cv2.distanceTransform((~a).astype(np.uint8), cv2.DIST_L2, 5)
    pts = np.array(META[str(f)]["waterline"]); cx, cy = pts[:, 0].mean(), pts[:, 1].mean()
    yy, xx = np.mgrid[:CH, :CW]; ang = (np.degrees(np.arctan2(yy - cy, xx - cx)) + 360) % 360
    band = (d > 0.5) & (d <= 3.5)
    Lc, _, _ = lab(c.reshape(-1, 3)); Lp, _, _ = lab(p.reshape(-1, 3)); Lc = Lc.reshape(CH, CW); Lp = Lp.reshape(CH, CW)
    hc = hsvh(c.reshape(-1, 3)).reshape(CH, CW)
    G = c[..., 1]
    out = []
    for b in range(36):
        m = band & (ang >= b * 10) & (ang < b * 10 + 10)
        if m.sum() == 0: out.append(None); continue
        out.append(dict(deg=b * 10 + 5, dL_vs_lava=float((Lc - Lp)[m].max()), L=float(Lc[m].max()), G_max=float(G[m].max()), hue=float(np.median(hc[m]))))
    return out
prof = {}
for nm, set_ in (("before", OLD), ("after", NEW)):
    for f in (F_REST, F_TILT, F_LOW):
        pr = [x for x in profile(set_, f) if x]
        v = np.array([x["dL_vs_lava"] for x in pr]); g = np.array([x["G_max"] for x in pr])
        prof["%s_f%02d" % (nm, f)] = dict(bins=pr, dL_quartiles=np.percentile(v, [0, 25, 50, 75, 100]).round(2).tolist(),
                                         dL_std=round(float(v.std()), 2), G_quartiles=np.percentile(g, [0, 25, 50, 75, 100]).round(1).tolist(),
                                         share_bins_rim_over_3L=round(float((v > 3).mean()), 2))
# plot: rim dL* vs angle before/after (simple PIL chart)
W, H, M = 760, 300, 40
img = Image.new("RGB", (W, H), (250, 248, 245)); d = ImageDraw.Draw(img)
d.line((M, H - M, W - 10, H - M), fill=(0, 0, 0)); d.line((M, 10, M, H - M), fill=(0, 0, 0))
ymin, ymax = -10, 30
def Y(v): return H - M - (v - ymin) / (ymax - ymin) * (H - M - 10)
def X(deg): return M + deg / 360 * (W - M - 10)
d.line((M, Y(0), W - 10, Y(0)), fill=(180, 180, 180))
for k, col in (("before_f%02d" % F_REST, (200, 120, 0)), ("after_f%02d" % F_REST, (120, 20, 60)), ("after_f%02d" % F_TILT, (40, 90, 200))):
    b = prof[k]["bins"]; d.line([(X(x["deg"]), Y(x["dL_vs_lava"])) for x in b], fill=col, width=2); d.text((X(b[0]["deg"]) + 5, 12 + 12 * list(prof).index(k) % 40), k, fill=col)
for deg, t in ((0, "E"), (90, "S (lava-facing)"), (180, "W"), (270, "N (rises)")):
    d.text((X(deg) + 2, H - M + 4), t, fill=(0, 0, 0))
d.text((2, 2), "max dL* (composite - plate lava) in a 0.5-3.5 px band outside the stone, per 10 deg", fill=(0, 0, 0))
for v in (0, 10, 20): d.text((4, Y(v) - 6), str(v), fill=(0, 0, 0))
img.save(D + "PERIMETER_PROFILE.png")

# ---------- wrap 23 -> 0, ring matches stone, alpha coverage, body L*, halo ----------
def fdiff(set_, i, j, k):
    a = rgba(set_[k], i); b = rgba(set_[k], j)
    pa = a[..., :3] * a[..., 3:] / 255; pb = b[..., :3] * b[..., 3:] / 255
    return float(np.abs(pa - pb).mean()), float(np.abs(a[..., 3] - b[..., 3]).mean())
res = {}
for k, nm in ((0, "stone"), (1, "ring")):
    steps = [fdiff(NEW, f, (f + 1) % NF, k) for f in range(NF)]
    res["wrap_" + nm] = dict(diff_23_to_0=steps[-1], step_mean=[float(np.mean([s[0] for s in steps[:-1]])), float(np.mean([s[1] for s in steps[:-1]]))],
                            step_max=[float(max(s[0] for s in steps[:-1])), float(max(s[1] for s in steps[:-1]))])
cov = []; bodyL = {"before": [], "after": []}; match = []
for f in range(NF):
    st = rgba(NEW[0], f); a = st[..., 3]
    inner = cv2.erode((a > 0).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)   # 2 px in from the AA edge
    cov.append(int(a[inner].min()))
    for nm, set_ in (("before", OLD), ("after", NEW)):
        s2 = rgba(set_[0], f); m2 = cv2.erode((s2[..., 3] >= 250).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
        L, _, _ = lab(s2[..., :3][m2]); bodyL[nm].append(float(np.median(L)))
    rg = rgba(NEW[1], f)
    ys, xs = np.mgrid[:CH, :CW]
    sa = a / 255; ra = rg[..., 3] / 255
    match.append(((ra * xs).sum() / ra.sum() - (sa * xs).sum() / sa.sum(), (ra * ys).sum() / ra.sum() - (sa * ys).sum() / sa.sum()))
match = np.array(match)
# mismatch control: ring of frame f under stone of frame f+12 (the opposite pose) must look worse
def gap_px(fs, fr):
    st = rgba(NEW[0], fs)[..., 3] > 127; rg = rgba(NEW[1], fr)[..., 3]
    foot = st | (rg > 120)
    # lava px enclosed between stone and its own dark core = holes in the contact
    ring_core = (rg > 60)
    d = cv2.distanceTransform((~st).astype(np.uint8), cv2.DIST_L2, 5)
    pts = np.array(META[str(fs)]["waterline"]); cy = pts[:, 1].mean()
    southhalf = np.mgrid[:CH, :CW][0] > cy                       # the visible contact side
    return int(((d > 0) & (d < 1.5) & southhalf & ~ring_core).sum())
res["alpha_body_min_2px_inside"] = min(cov)
res["body_median_L"] = dict(before=[round(x, 2) for x in bodyL["before"]], after=[round(x, 2) for x in bodyL["after"]],
                            max_abs_change=round(float(np.max(np.abs(np.array(bodyL["after"]) - np.array(bodyL["before"])))), 2))
res["ring_minus_stone_centroid_range_px (info; r2 rim strength varies with pose so this moves by design)"] = [round(float(np.ptp(match[:, 0])), 3), round(float(np.ptp(match[:, 1])), 3)]
def edge_offset(fs, fr):
    # per column: bottom row of the ring's dark contact core minus bottom row of the stone body; median over columns
    st = rgba(NEW[0], fs)[..., 3] > 127; rg = rgba(NEW[1], fr)
    dark = (rg[..., 3] > 60) & (rg[..., :3].mean(-1) < 70); o = []
    for x in range(CW):
        ys = np.where(st[:, x])[0]; yd = np.where(dark[:, x])[0]
        if len(ys) > 3 and len(yd): o.append(int(yd.max() - ys.max()))
    return float(np.median(o))
same = [edge_offset(f, f) for f in range(NF)]
res["ring_match_south_edge_offset_px"] = dict(same_frame_values=sorted(set(same)), same_frame_range=max(same) - min(same),
    control_mismatched={"stone6_ring18": edge_offset(6, 18), "stone18_ring6": edge_offset(18, 6), "stone3_ring15": edge_offset(3, 15), "stone15_ring3": edge_offset(15, 3)})
halo = []
for f in range(NF):
    c = comp(NEW, f); st = rgba(NEW[0], f)
    foot = np.zeros(PL.shape[:2], np.uint8); foot[LY:LY + CH, LX:LX + CW] = st[..., 3] > 127
    dd = cv2.distanceTransform((1 - foot).astype(np.uint8), cv2.DIST_L2, 5)
    sub = (slice(LY - 10, LY + CH + 10), slice(LX - 10, LX + CW + 10))
    Lc, _, _ = lab(c[sub].reshape(-1, 3)); Lp, _, _ = lab(PL[sub].reshape(-1, 3)); dl = (Lc - Lp).reshape(CH + 20, CW + 20); ds = dd[sub]
    halo.append(dict(f=f, beyond6_absmax=float(np.abs(dl[ds > 6]).max()), band4_6_mean=float(dl[(ds > 4) & (ds <= 6)].mean())))
res["halo"] = dict(beyond6_absmax=max(h["beyond6_absmax"] for h in halo), band4_6_mean_max=max(h["band4_6_mean"] for h in halo))
res["frames"] = dict(rest=F_REST, max_tilt=F_TILT, lowest=F_LOW)
res["profile"] = {k: {kk: vv for kk, vv in v.items() if kk != "bins"} for k, v in prof.items()}
json.dump(dict(summary=res, profile_bins={k: v["bins"] for k, v in prof.items()}), open(D + "NUMBERS_r2.json", "w"), indent=1)
print(json.dumps(res, indent=1))
