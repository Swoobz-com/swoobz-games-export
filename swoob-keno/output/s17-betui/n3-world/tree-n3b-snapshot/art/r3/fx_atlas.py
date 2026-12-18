"""Procedural FX (numpy/PIL only). A diffusion model cannot make an alpha shoulder, so none of
this is generated. Palette is THEME-AND-GRAMMAR.md Âsec.3, by name:
  torch orange #ff8a3d  muzzle fire and lantern flame only
  sail cream   #efe3c8  foam, splash, wake
  volt         #00F0FF  the player only
  bronze       #7f8f5c  the shell
Every frame is premultiplied-safe RGBA with a real alpha shoulder (radial falloff, no hard rim),
and every additive FX is capped so that composited at 1.0 over the band it cannot lift a pixel
above the band's own max-L ceiling by more than the named peak.
"""
import sys, os, json, math
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image

ORANGE = np.array([255, 138, 61], np.float32)
CREAM = np.array([239, 227, 200], np.float32)
VOLT = np.array([0, 240, 255], np.float32)
BRONZE = np.array([127, 143, 92], np.float32)
GOLD = np.array([240, 181, 66], np.float32)


def rgba(w, h):
    return np.zeros((h, w, 4), np.float32)


def rr(w, h, cx, cy, sx=1.0, sy=1.0):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return np.sqrt(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2)


def save(a, path):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA").save(path)


def muzzle_flash(n=3, size=192):
    """A directional PLUME along +y (up), not a sparkle. Frame 0 = the detonation (short, hot),
    1 = the bloom (longest reach), 2 = the smoke tail (cool, low alpha). Additive peak luma is
    capped at 190, the sec.4 muzzle row; the cap is applied to the composited-over-black luma so the
    number means the same thing as every other L in this pack."""
    out = []
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    for i in range(n):
        a = rgba(size, size)
        cx, cy = size / 2, size * 0.90              # muzzle sits at the bottom centre
        reach = [0.46, 0.78, 0.62][i] * size        # how far up the plume throws
        width = [0.16, 0.22, 0.30][i] * size        # how wide it spreads at the far end
        amp = [1.00, 0.92, 0.30][i]
        t = np.clip((cy - y) / reach, 0, 1)         # 0 at the muzzle, 1 at the tip
        live = (y <= cy) & (t < 1.0)
        half = width * (0.35 + 0.95 * t)            # a cone: narrow at the muzzle, wide at the tip
        lat = np.abs(x - cx) / np.maximum(half, 1e-3)
        body = np.clip(1 - lat ** 2, 0, 1) * np.clip(1 - t ** 1.6, 0, 1)
        body = np.where(live, body, 0.0) ** 0.75
        hot = np.clip(1 - rr(size, size, cx, cy - reach * 0.16,
                             width * 0.55, reach * 0.26), 0, 1) ** 1.4
        core = np.clip(body + hot * [1.0, 0.8, 0.15][i], 0, 1)
        col = ORANGE[None, None, :] * (0.50 + 0.50 * core[..., None])
        col = col + CREAM[None, None, :] * np.clip(core - 0.70, 0, 1)[..., None] * 2.2
        if i == 2:                                   # the smoke tail is cream-grey, not fire
            col = CREAM[None, None, :] * 0.72 + col * 0.18
        a[..., :3] = np.clip(col, 0, 255)
        a[..., 3] = core * 255 * amp
        lum = (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]) * (a[..., 3] / 255)
        if lum.max() > 190:
            a[..., 3] *= 190.0 / lum.max()
        out.append(a)
    return out


def shell(size=40):
    a = rgba(size, size)
    d = rr(size, size, size / 2, size / 2, size * 0.30, size * 0.30)
    body = np.clip(1.0 - d, 0, 1) ** 0.6
    lit = np.clip(1.0 - rr(size, size, size * 0.40, size * 0.40, size * 0.20, size * 0.20), 0, 1)
    col = BRONZE[None, None, :] * (0.55 + 0.35 * body[..., None]) + GOLD[None, None, :] * lit[..., None] * 0.5
    a[..., :3] = np.clip(col, 0, 255)
    a[..., 3] = (body > 0.02) * np.clip(body * 3.2, 0, 1) * 255
    return [a]


def splash_ring(n=4, size=160, colour=CREAM):
    """An expanding foam ring with a real alpha shoulder: a gaussian annulus, widening and fading."""
    out = []
    for i in range(n):
        t = (i + 1) / n
        w = h = size
        a = rgba(w, h)
        R = size * (0.10 + 0.34 * t)
        sig = size * (0.030 + 0.035 * t)
        d = rr(w, h, w / 2, h / 2, 1, 0.52)      # squashed = seen from the game's camera
        ring = np.exp(-((d - R) ** 2) / (2 * sig ** 2))
        a[..., :3] = colour[None, None, :]
        a[..., 3] = ring * 255 * (1.0 - 0.72 * t)
        out.append(a)
    return out


def wake(n=2, size=128):
    out = []
    for i in range(n):
        w = h = size
        a = rgba(w, h)
        y, x = np.mgrid[0:h, 0:w].astype(np.float32)
        phase = i * math.pi
        v = np.exp(-((y - h * 0.55) ** 2) / (2 * (h * 0.10) ** 2))
        ripple = 0.5 + 0.5 * np.cos((x / w) * 6 * math.pi + phase)
        a[..., :3] = CREAM[None, None, :]
        a[..., 3] = v * ripple * 120
        out.append(a)
    return out


def dolphin_splash(n=4, size=192):
    """Same construction as the splash ring but taller and with droplets, cream only, because it
    lives in the OUTER frame where Âsec.4's ceiling does not apply."""
    rng = np.random.default_rng(7)
    drops = rng.uniform(0, 1, (26, 3))
    out = []
    for i in range(n):
        t = (i + 1) / n
        w = h = size
        a = rgba(w, h)
        R = size * (0.08 + 0.30 * t)
        sig = size * (0.028 + 0.030 * t)
        d = rr(w, h, w / 2, h * 0.70, 1, 0.45)
        ring = np.exp(-((d - R) ** 2) / (2 * sig ** 2))
        crown = np.zeros((h, w), np.float32)
        for k, (u, vv, s) in enumerate(drops):
            ang = math.pi * (0.10 + 0.80 * u)
            rad = size * (0.10 + 0.34 * t) * (0.6 + 0.8 * vv)
            cx = w / 2 + math.cos(ang) * rad
            cy = h * 0.70 - math.sin(ang) * rad * 0.9
            rr2 = rr(w, h, cx, cy, size * 0.012 * (0.5 + s), size * 0.012 * (0.5 + s))
            crown += np.clip(1 - rr2, 0, 1) ** 2
        a[..., :3] = CREAM[None, None, :]
        a[..., 3] = np.clip(ring + crown * 0.9, 0, 1) * 255 * (1.0 - 0.55 * t)
        out.append(a)
    return out


def build(outdir="fx"):
    os.makedirs(outdir, exist_ok=True)
    man = {}
    sets = dict(muzzle=muzzle_flash(), shell=shell(), splash=splash_ring(),
                wake=wake(), dolphin_splash=dolphin_splash())
    for name, frames in sets.items():
        man[name] = []
        for i, f in enumerate(frames):
            p = f"{outdir}/{name}_{i}.png"
            save(f, p)
            al = f[..., 3]
            lum = (0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]) * (al / 255)
            man[name].append(dict(file=p, size=[f.shape[1], f.shape[0]],
                                  alpha_max=round(float(al.max()), 1),
                                  shoulder_px=int(((al > 2) & (al < 250)).sum()),
                                  additive_peak_L=round(float(lum.max()), 1)))
    json.dump(man, open(f"{outdir}/manifest.json", "w"), indent=1)
    return man


if __name__ == "__main__":
    m = build(sys.argv[1] if len(sys.argv) > 1 else "fx")
    for k, v in m.items():
        print(k, [(f["additive_peak_L"], f["shoulder_px"]) for f in v])
