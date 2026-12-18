"""Ship the three boat tiers: solved grade on the idle plate, derived lit state, gates measured on
the SHIPPED files.

Two knobs, both SOLVED by bisection against their own gate, never re-rolled:
  gamma  applied downward to the idle RGB until mean brightest-channel over the hull band <= 148
         (the additive-glow headroom law; a re-roll changes a silhouette, a gamma does not).
  volt   the amplitude of the derived lit light, solved until the LIT plate's hull band also has
         mean brightest channel <= 148 and saturation >= 0.45.
Alpha is never touched by either, so idle-vs-lit silhouette IoU stays 1.0000.
"""
import sys, os, json, math
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
import cut_boats as CB

VOLT = np.array([0, 240, 255], np.float32)
BRIGHT_CAP = 148.0
SAT_FLOOR = 0.45


def hull_mask(al):
    body = al > 127
    ys = np.nonzero(body.any(1))[0]
    m = np.zeros_like(body)
    if len(ys):
        m[ys[0] + int(0.55 * (ys[-1] - ys[0])):ys[-1] + 1] = True
    return m & body


def stats(rgb, m):
    mx, mn = rgb.max(-1), rgb.min(-1)
    S = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    L = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    return float(mx[m].mean()), float(S[m].mean()), float(L[m].mean())


def solve_gamma(rgb, m, cap=BRIGHT_CAP - 10.0):   # target 138, not 148: the lit state
    #   needs room under the cap, and an idle solved exactly ON the cap left volt_amp at 0.0003
    if stats(rgb, m)[0] <= cap:
        return 1.0
    lo, hi = 1.0, 3.2
    for _ in range(24):
        g = (lo + hi) / 2
        t = 255.0 * (np.clip(rgb, 0, 255) / 255.0) ** g
        if stats(t, m)[0] > cap:
            lo = g
        else:
            hi = g
    return round(hi, 4)


def solve_volt(rgb, al, tier, cap=BRIGHT_CAP, floor=SAT_FLOOR):
    m = hull_mask(al)
    lo, hi = 0.0, 1.0
    for _ in range(24):
        amp = (lo + hi) / 2
        t = apply_light(rgb, al, tier, amp)
        b, s, _ = stats(t, m)
        if b > cap or s < floor:
            hi = amp
        else:
            lo = amp
    return math.floor(lo * 10000) / 10000.0   # round DOWN: rounding up put t2 back over its gate


def apply_light(rgb, al, tier, amp):
    """The lit state is a LOCAL lantern, not a hull wash.

    First attempt was a broad wash over the whole hull band. The binding gate then became hull
    saturation >= 0.45 (volt cyan mixed into warm timber desaturates it), and the solver drove the
    amplitude down to 0.07-0.18, i.e. a light nobody would see. A small high-amplitude lantern
    plus a faint bounce satisfies the same two gates on the hull-band MEAN while actually reading
    as a lit boat: the lantern core is allowed to be bright because it is tiny.
    """
    h, w = rgb.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    lx, ly, sg = [(0.30, 0.80, 0.075), (0.78, 0.78, 0.070), (0.86, 0.70, 0.075)][tier]
    core = np.exp(-(((x - w * lx) ** 2) / (2 * (w * sg) ** 2) +
                    ((y - h * ly) ** 2) / (2 * (h * sg) ** 2)))
    halo = np.exp(-(((x - w * lx) ** 2) / (2 * (w * sg * 3.1) ** 2) +
                    ((y - h * ly) ** 2) / (2 * (h * sg * 3.1) ** 2)))
    band = np.clip((y - h * 0.62) / (h * 0.16), 0, 1) * 0.10
    glow = np.clip(core * 1.00 + halo * 0.38 + band, 0, 1) * (al > 16)
    out = rgb + VOLT[None, None, :] * (amp * 2.2 * glow[..., None])
    return np.clip(out, 0, 255)


def shadow(al, blur=9, squash=0.34, alpha=110):
    """The cast shadow as its OWN layer, built from the plate's own silhouette: the alpha channel
    squashed vertically, blurred, tinted with the deep channel's colour. Generated shadows on a
    green screen key badly; this one registers to the boat by construction."""
    from PIL import ImageFilter
    h, w = al.shape
    sil = Image.fromarray((al > 100).astype(np.uint8) * 255, "L")
    sh = sil.resize((w, max(1, int(h * squash))), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
    canvas = Image.new("L", (w, h), 0)
    canvas.paste(sh, (0, h - sh.height))
    a = np.asarray(canvas).astype(np.float32) * (alpha / 255.0)
    rgba = np.zeros((h, w, 4), np.float32)
    rgba[..., :3] = np.array([9, 34, 38], np.float32)   # deep channel #12494f, darkened
    rgba[..., 3] = a
    return Image.fromarray(rgba.astype(np.uint8), "RGBA")


def main(srcdir, outdir):
    os.makedirs(outdir, exist_ok=True)
    rows = []
    for tier, name in enumerate(CB.TIERS):
        a = np.asarray(Image.open(f"{srcdir}/{name}_idle.png").convert("RGBA")).astype(np.float32)
        rgb, al = a[..., :3].copy(), a[..., 3]
        m = hull_mask(al)
        g = solve_gamma(rgb, m)
        rgb = 255.0 * (np.clip(rgb, 0, 255) / 255.0) ** g
        Image.fromarray(np.dstack([rgb, al]).astype(np.uint8), "RGBA").save(f"{outdir}/{name}_idle.png")
        amp = solve_volt(rgb, al, tier)
        lit = apply_light(rgb, al, tier, amp)
        Image.fromarray(np.dstack([lit, al]).astype(np.uint8), "RGBA").save(f"{outdir}/{name}_lit.png")
        shadow(al).save(f"{outdir}/{name}_shadow.png")
        bi, si, li = stats(rgb, m)
        bl, sl, ll = stats(lit, m)
        rows.append(dict(tier=name, gamma=g, volt_amp=amp,
                         idle=dict(bright_mean_hull=round(bi, 1), sat_mean_hull=round(si, 3),
                                   mean_L_hull=round(li, 1)),
                         lit=dict(bright_mean_hull=round(bl, 1), sat_mean_hull=round(sl, 3),
                                  mean_L_hull=round(ll, 1)),
                         headroom_PASS=bool(bi <= BRIGHT_CAP and si >= SAT_FLOOR
                                            and bl <= BRIGHT_CAP and sl >= SAT_FLOOR),
                         ladder_70_110_PASS=bool(70 <= li <= 110),
                         lit_vs_idle_IoU=CB.iou(f"{outdir}/{name}_idle.png",
                                                f"{outdir}/{name}_lit.png"),
                         idle_at_cell=CB.measure(f"{outdir}/{name}_idle.png", (58, 51)),
                         size=[int(a.shape[1]), int(a.shape[0])]))
    json.dump(rows, open(f"{outdir}/measure.json", "w"), indent=1)
    for r in rows:
        print(r["tier"], "gamma", r["gamma"], "volt", r["volt_amp"],
              "idle", r["idle"], "lit", r["lit"],
              "headroom", r["headroom_PASS"], "ladder", r["ladder_70_110_PASS"],
              "IoU", r["lit_vs_idle_IoU"])
    return rows


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
