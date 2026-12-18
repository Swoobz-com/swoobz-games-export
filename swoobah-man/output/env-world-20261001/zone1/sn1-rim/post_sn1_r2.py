# SN1 post r2 (t15, local hot contact edge instead of an even orange outline). Derived from blender-stone/post_sn1.py (r1).
# SN1 post: Blender light passes -> painted stone frames + contact-ring frames (plate scale, straight alpha).
# Colour comes from the PLATE: a fixed shade->colour transfer built from S15's own painted body pixels
# (L*-binned Lab ramp), brush mottle from a plate cobble high-pass (detail pass), warm lava bounce
# multiplicative in linear light (STYLE §1/§5, tint (1,.42,.10)), thin warm edge rim (STYLE §6).
import json, os, sys
import numpy as np, cv2
from PIL import Image

EV = os.path.dirname(os.path.abspath(__file__)) + "/"
WT = "C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/"
PL = np.array(Image.open(WT + "characterpacman/board-plate-XL.png").convert("RGB"))
PASS = EV + "../blender-stone/passes/"
META = json.load(open(PASS + "meta.json"))
SS = 2
CW, CH, OX, OY = 72, 64, 36, 38
P = dict(L_shift=-3.0, det_L=2.0, warm_gain=1.1, warm_cap_L=12.0, zp_lo=0.08, zp_hi=0.50, zp_w=0.55, brk_lo=0.22, brk_hi=0.62, core_min=0.10, s_off=0.35, I_gain=1.5, ambient=0.06,
         rim_rgb=(254, 114, 4), rim_cap=(255, 152, 12), core_rgb=(42, 12, 36), core_a=0.60,
         rim_off=0.8, rim_sig=0.95, rim_a=0.95, glow_a=0.30)
P.update(json.loads(sys.argv[2]) if len(sys.argv) > 2 else {})

def srgb2lin(c): c = c / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin2srgb(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055) * 255
def rgb2lab(rgb8):  # float Lab (L 0..100)
    l = cv2.cvtColor(np.clip(rgb8, 0, 255).astype(np.float32).reshape(-1, 1, 3) / 255.0, cv2.COLOR_RGB2LAB)
    return l.reshape(rgb8.shape)
def lab2rgb(lab):
    r = cv2.cvtColor(lab.astype(np.float32).reshape(-1, 1, 3), cv2.COLOR_LAB2RGB)
    return (np.clip(r, 0, 1) * 255).reshape(lab.shape)

# ---------- S15 ramp (the plate's own painted stone) ----------
def s15_body():
    x0, y0, x1, y1 = 2012, 762, 2056, 800
    c = PL[y0:y1, x0:x1].astype(np.float32)
    m = (c.max(-1) < 158).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab_, st, _ = cv2.connectedComponentsWithStats(m)
    k = 1 + np.argmax(st[1:, 4]); m = lab_ == k
    return c[m]
BODY = s15_body()
BLAB = rgb2lab(BODY.reshape(-1, 1, 3)).reshape(-1, 3)
qs = np.linspace(0, 1, 33)
RAMP_L = np.quantile(BLAB[:, 0], qs)
RAMP_A = np.array([np.median(BLAB[(BLAB[:, 0] >= lo - 1.5) & (BLAB[:, 0] <= hi + 1.5), 1]) for lo, hi in zip(RAMP_L[:-1], RAMP_L[1:])])
RAMP_B = np.array([np.median(BLAB[(BLAB[:, 0] >= lo - 1.5) & (BLAB[:, 0] <= hi + 1.5), 2]) for lo, hi in zip(RAMP_L[:-1], RAMP_L[1:])])
RAMP_MID = 0.5 * (RAMP_L[:-1] + RAMP_L[1:])

def load(f, p): return np.load(PASS + "f%02d_%s.npy" % (f, p))

# fixed shade transfer: quantiles of the REST frame's shade -> S15 L* quantiles (computed once, applied to every frame)
def shade(f):
    k = load(f, "key"); return k[..., :3].mean(-1) + P["ambient"], k[..., 3]
S0, A0 = shade(0)
SQ = np.quantile(S0[A0 > 0.5], qs)
SQ = np.maximum.accumulate(SQ + np.arange(len(SQ)) * 1e-6)
FILL_MAX = np.quantile(load(0, "fill")[..., 0][A0 > 0.5], 0.995)

def down(img, a):  # premultiplied box downsample by SS, returns straight rgb + alpha
    h, w = a.shape
    pm = img * a[..., None]
    pm = pm.reshape(h // SS, SS, w // SS, SS, -1).mean((1, 3)); aa = a.reshape(h // SS, SS, w // SS, SS).mean((1, 3))
    rgb = np.where(aa[..., None] > 1e-4, pm / np.maximum(aa[..., None], 1e-4), 0)
    return rgb, aa

def stone_frame(f):
    s, a = shade(f)
    Lt = np.interp(s, SQ, RAMP_L)
    det = load(f, "detail")[..., 0]
    Lt = Lt + (det - 0.5) * P["det_L"] + P["L_shift"]
    at = np.interp(Lt, RAMP_MID, RAMP_A); bt = np.interp(Lt, RAMP_MID, RAMP_B)
    rgb = lab2rgb(np.dstack([Lt, at, bt]))
    lin = srgb2lin(rgb)
    w = np.clip(load(f, "fill")[..., 0] / FILL_MAX, 0, 1)
    # r2: no uniform silhouette-edge rim. Warmth only where the surface is CLOSE to the lava (Blender zprox pass =
    # exp(-z_world/2.5 px)), so the low / dipping side warms and the rising top edge stays the dark stone colour.
    zp = load(f, "zprox")[..., 0]
    near = np.clip((zp - P["zp_lo"]) / (P["zp_hi"] - P["zp_lo"]), 0, 1) ** 1.3 * P["zp_w"]
    w = np.clip(np.maximum(w, near), 0, 1)
    tint = np.array([1.0, 0.42, 0.10])
    warm = lin * (1 + P["warm_gain"] * w[..., None] * tint * 2.2)
    # cap the warm lift at +warm_cap_L L*
    L0 = rgb2lab(rgb)[..., 0]; rgbw = lin2srgb(warm); L1 = rgb2lab(rgbw)[..., 0]
    over = np.clip((L1 - L0) - P["warm_cap_L"], 0, None)
    k = np.where(L1 - L0 > 1e-3, np.clip(1 - over / np.maximum(L1 - L0, 1e-3), 0, 1), 1)
    out = rgb + (rgbw - rgb) * k[..., None]
    return down(out, a)

def smoothstep(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

def rim_intensity(phi, f):
    """Local hot-contact intensity at screen angle phi (rad, y down: +pi/2 = south) for frame f. Pure function of the
    pose of frame f, so every frame stands alone and 23 -> 0 is as seamless as any other step."""
    m = META[str(f)]
    rx, ry = np.radians(m["rig_rot_deg"][0]), np.radians(m["rig_rot_deg"][1]); z = m["rig_loc"][2]
    # lava-facing side = the side the camera sees the meniscus on (south); the north waterline is behind the body
    south = np.clip((np.sin(phi) + P["s_off"]) / (1 + P["s_off"]), 0, 1) ** 1.2
    # dip: world height change of the waterline point in direction phi under this frame's tilt (Euler XYZ, small angle)
    xw, yw = np.cos(phi), -np.sin(phi) / 0.8660254
    nrm = np.hypot(xw, yw); xw, yw = xw / nrm * 16.0, yw / nrm * 16.0
    dz = yw * rx - xw * ry
    dip = np.clip(-dz / (16.0 * np.radians(4.5)), -1, 1)            # +1 = this side pressed into the lava
    sunk = np.clip(-(z - 4.5) / 4.0, -1, 1)                          # whole stone low in its bob = a touch hotter
    # broken, irregular edge: a fixed pattern in the stone's own angle (the stone has no yaw, so screen angle = stone angle)
    n = 0.5 + 0.5 * (0.55 * np.sin(3 * phi + 1.3) + 0.30 * np.sin(5 * phi + 2.1) + 0.15 * np.sin(11 * phi + 0.4))
    brk = smoothstep(P["brk_lo"], P["brk_hi"], n)
    return np.clip(P["I_gain"] * south * (0.72 + 0.50 * dip) * (0.85 + 0.30 * sunk) * brk, 0, 1.2)

def ring_frame(f, stone_alpha_1x):
    # r2 contact ring: dark core (south-weighted, as r1) + a LOCAL hot meniscus edge whose strength, width and colour follow
    # rim_intensity(): hottest on the lava-facing south side where the stone dips, broken by an irregular pattern, absent
    # where the stone rises (the north / top silhouette shows the dark stone straight against the lava).
    pts = np.array(META[str(f)]["waterline"], np.float64)
    H, W = CH * SS, CW * SS
    poly = np.zeros((H, W), np.uint8)
    cv2.fillPoly(poly, [np.round(pts * SS * 8).astype(np.int32)], 255, lineType=cv2.LINE_AA, shift=3)
    sil = load(f, "key")[..., 3]
    foot = np.maximum(poly.astype(np.float32) / 255, sil)
    d_out = cv2.distanceTransform((foot < 0.5).astype(np.uint8), cv2.DIST_L2, 5) / SS
    cx, cy = pts[:, 0].mean(), pts[:, 1].mean()
    yy_px, xx_px = np.mgrid[:H, :W] / SS
    phi = np.arctan2(yy_px - cy, xx_px - cx)
    ys = np.clip((yy_px - cy) / (np.ptp(pts[:, 1]) / 2), -1, 1)
    south = np.clip(0.55 + 0.45 * ys, P["core_min"], 1.0)
    outside = (foot < 0.5)
    core_w = 0.9 + 1.6 * np.clip(ys, 0, 1)
    core = np.where(outside, np.exp(-d_out / core_w), 1.0) * south
    I = rim_intensity(phi, f)
    rim_pos = core_w + 0.45 + 0.45 * I
    sig = 0.55 + 0.45 * np.clip(I, 0, 1)
    rim = np.exp(-((d_out - rim_pos) / sig) ** 2) * outside
    glow = np.exp(-np.maximum(d_out - rim_pos, 0) / 1.1) * (d_out > rim_pos) * P["glow_a"] * np.clip(I, 0, 1)
    a_core = core * P["core_a"]; a_rim = np.clip(rim * np.clip(I, 0, 1) * P["rim_a"] + glow, 0, 1)
    hot = np.array(P["rim_cap"], np.float32); body = np.array(P["rim_rgb"], np.float32)
    rim_rgb = body[None, None] + (hot - body)[None, None] * (np.clip(rim, 0, 1) * np.clip((I - 0.45) / 0.55, 0, 1))[..., None]
    core_rgb = np.array(P["core_rgb"], np.float32)
    a = a_rim + a_core * (1 - a_rim)
    rgb = (rim_rgb * a_rim[..., None] + core_rgb * (a_core * (1 - a_rim))[..., None]) / np.maximum(a[..., None], 1e-4)
    rgb = np.minimum(rgb, hot)
    return down(rgb, a)

def to_rgba8(rgb, a):
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(a * 255, 0, 255)]).round().astype(np.uint8)
    out[out[..., 3] == 0, :3] = 0
    return out

if __name__ == "__main__":
    dst = sys.argv[1] if len(sys.argv) > 1 else EV + "frames_r2/"
    os.makedirs(dst + "stone", exist_ok=True); os.makedirs(dst + "ring", exist_ok=True)
    for fs in sorted(META.keys(), key=int):
        f = int(fs)
        srgb, sa = stone_frame(f)
        rrgb, ra = ring_frame(f, sa)
        Image.fromarray(to_rgba8(srgb, sa)).save(dst + "stone/frame_%02d.png" % f)
        Image.fromarray(to_rgba8(rrgb, ra)).save(dst + "ring/ring_%02d.png" % f)
    json.dump(dict(params=P, ramp_L=RAMP_L.tolist(), shade_q=SQ.tolist()), open(dst + "post_params.json", "w"), indent=1)
    print("post ok ->", dst, len(META), "frames")
